"""
Checkout leads & attribution store (Supabase + automatic SQLite fallback).
Tracks every checkout attempt with customer phone/name/email, Meta _fbp/_fbc, IP,
User-Agent, and 90-day UTM attribution so:
1. Server-side Meta CAPI Purchase events achieve high Event Match Quality (EMQ)
   even when KORYXA Pay webhooks do not echo browser cookies/IP/phone.
2. Unfinished checkouts ("initiated") are preserved for 1-click WhatsApp recovery.
"""
from __future__ import annotations

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.database import get_service_supabase


def _sqlite_path() -> Path:
    custom = os.getenv("CHECKOUT_LEADS_SQLITE_PATH")
    if custom:
        return Path(custom)
    return Path(__file__).resolve().parents[2] / "data" / "checkout_leads.sqlite3"


def _get_sqlite() -> sqlite3.Connection:
    path = _sqlite_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS checkout_leads (
            purchase_attempt_id TEXT PRIMARY KEY,
            learner_email TEXT,
            customer_name TEXT,
            customer_phone TEXT,
            identity_user_id TEXT,
            item_type TEXT NOT NULL,
            item_slug TEXT NOT NULL,
            product_title TEXT,
            amount INTEGER NOT NULL DEFAULT 0,
            currency TEXT NOT NULL DEFAULT 'XOF',
            status TEXT NOT NULL DEFAULT 'initiated',
            transaction_id TEXT,
            meta_fbp TEXT,
            meta_fbc TEXT,
            fbclid TEXT,
            client_ip TEXT,
            client_user_agent TEXT,
            event_source_url TEXT,
            utm_source TEXT,
            utm_medium TEXT,
            utm_campaign TEXT,
            utm_content TEXT,
            utm_term TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_leads_email_slug ON checkout_leads (lower(learner_email), item_slug)"
    )
    conn.commit()
    return conn


def record_checkout_lead(
    *,
    purchase_attempt_id: str,
    learner_email: str | None,
    customer_name: str | None,
    customer_phone: str | None,
    identity_user_id: str | None,
    item_type: str,
    item_slug: str,
    product_title: str | None,
    amount: int | float,
    currency: str = "XOF",
    meta_fbp: str | None = None,
    meta_fbc: str | None = None,
    fbclid: str | None = None,
    client_ip: str | None = None,
    client_user_agent: str | None = None,
    event_source_url: str | None = None,
    utm_source: str | None = None,
    utm_medium: str | None = None,
    utm_campaign: str | None = None,
    utm_content: str | None = None,
    utm_term: str | None = None,
) -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    clean_email = (learner_email or "").strip().lower() or None
    row = {
        "purchase_attempt_id": purchase_attempt_id.strip(),
        "learner_email": clean_email,
        "customer_name": (customer_name or "").strip() or None,
        "customer_phone": (customer_phone or "").strip() or None,
        "identity_user_id": (identity_user_id or "").strip() or None,
        "item_type": item_type,
        "item_slug": item_slug,
        "product_title": (product_title or "").strip() or None,
        "amount": int(round(float(amount or 0))),
        "currency": (currency or "XOF").upper(),
        "status": "initiated",
        "meta_fbp": (meta_fbp or "").strip() or None,
        "meta_fbc": (meta_fbc or "").strip() or None,
        "fbclid": (fbclid or "").strip() or None,
        "client_ip": (client_ip or "").strip() or None,
        "client_user_agent": (client_user_agent or "").strip()[:512] or None,
        "event_source_url": (event_source_url or "").strip()[:1000] or None,
        "utm_source": (utm_source or "").strip()[:120] or None,
        "utm_medium": (utm_medium or "").strip()[:120] or None,
        "utm_campaign": (utm_campaign or "").strip()[:180] or None,
        "utm_content": (utm_content or "").strip()[:180] or None,
        "utm_term": (utm_term or "").strip()[:180] or None,
        "created_at": now_iso,
        "updated_at": now_iso,
    }

    # 1. Always write local SQLite (fast, resilient even if Supabase table not yet migrated)
    conn = _get_sqlite()
    try:
        cols = list(row.keys())
        placeholders = ", ".join("?" for _ in cols)
        update_cols = [c for c in cols if c not in ("purchase_attempt_id", "created_at")]
        update_clause = ", ".join(f"{c} = COALESCE(excluded.{c}, checkout_leads.{c})" for c in update_cols)
        conn.execute(
            f"INSERT INTO checkout_leads ({', '.join(cols)}) VALUES ({placeholders}) "
            f"ON CONFLICT(purchase_attempt_id) DO UPDATE SET {update_clause}",
            [row[c] for c in cols],
        )
        conn.commit()
    except Exception:
        pass
    finally:
        conn.close()

    # 2. Best-effort mirror to Supabase checkout_leads (when table exists)
    try:
        db = get_service_supabase()
        db.table("checkout_leads").upsert(row, on_conflict="purchase_attempt_id").execute()
    except Exception:
        pass

    return row


def find_checkout_lead(
    *,
    purchase_attempt_id: str | None = None,
    learner_email: str | None = None,
    item_slug: str | None = None,
) -> dict[str, Any] | None:
    clean_attempt = (purchase_attempt_id or "").strip()
    clean_email = (learner_email or "").strip().lower()
    clean_slug = (item_slug or "").strip()

    # 1. Check Supabase first
    try:
        db = get_service_supabase()
        if clean_attempt:
            res = (
                db.table("checkout_leads")
                .select("*")
                .eq("purchase_attempt_id", clean_attempt)
                .limit(1)
                .execute()
            )
            if res.data:
                return dict(res.data[0])
        if clean_email and clean_slug:
            res = (
                db.table("checkout_leads")
                .select("*")
                .ilike("learner_email", clean_email)
                .eq("item_slug", clean_slug)
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if res.data:
                return dict(res.data[0])
    except Exception:
        pass

    # 2. Fallback to SQLite
    conn = _get_sqlite()
    try:
        if clean_attempt:
            r = conn.execute(
                "SELECT * FROM checkout_leads WHERE purchase_attempt_id = ? LIMIT 1",
                (clean_attempt,),
            ).fetchone()
            if r:
                return dict(r)
        if clean_email and clean_slug:
            r = conn.execute(
                "SELECT * FROM checkout_leads WHERE lower(learner_email) = ? AND item_slug = ? ORDER BY created_at DESC LIMIT 1",
                (clean_email, clean_slug),
            ).fetchone()
            if r:
                return dict(r)
    except Exception:
        pass
    finally:
        conn.close()

    return None


def mark_checkout_lead_status(
    *,
    status_value: str,
    transaction_id: str | None = None,
    purchase_attempt_id: str | None = None,
    learner_email: str | None = None,
    item_slug: str | None = None,
) -> dict[str, Any] | None:
    lead = find_checkout_lead(
        purchase_attempt_id=purchase_attempt_id,
        learner_email=learner_email,
        item_slug=item_slug,
    )
    if not lead:
        return None
    attempt_id = lead["purchase_attempt_id"]
    now_iso = datetime.now(timezone.utc).isoformat()

    conn = _get_sqlite()
    try:
        conn.execute(
            "UPDATE checkout_leads SET status = ?, transaction_id = COALESCE(?, transaction_id), updated_at = ? WHERE purchase_attempt_id = ?",
            (status_value, transaction_id, now_iso, attempt_id),
        )
        conn.commit()
    except Exception:
        pass
    finally:
        conn.close()

    try:
        db = get_service_supabase()
        update_data: dict[str, Any] = {"status": status_value, "updated_at": now_iso}
        if transaction_id:
            update_data["transaction_id"] = transaction_id
        db.table("checkout_leads").update(update_data).eq("purchase_attempt_id", attempt_id).execute()
    except Exception:
        pass

    lead["status"] = status_value
    if transaction_id:
        lead["transaction_id"] = transaction_id
    return lead


def list_checkout_leads(status_filter: str | None = None, limit: int = 100) -> list[dict[str, Any]]:
    capped = max(1, min(int(limit or 100), 500))
    try:
        db = get_service_supabase()
        q = db.table("checkout_leads").select("*").order("created_at", desc=True).limit(capped)
        if status_filter:
            q = q.eq("status", status_filter)
        res = q.execute()
        if res.data is not None:
            return [dict(r) for r in res.data]
    except Exception:
        pass

    conn = _get_sqlite()
    try:
        if status_filter:
            rows = conn.execute(
                "SELECT * FROM checkout_leads WHERE status = ? ORDER BY created_at DESC LIMIT ?",
                (status_filter, capped),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM checkout_leads ORDER BY created_at DESC LIMIT ?",
                (capped,),
            ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()
