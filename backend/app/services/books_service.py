"""
Service for KORYXA Digital Books (distinct from courses).
Handles server-side launch pricing window, locked orders, entitlements,
limited public previews, and protected PDF / Interactive HTML delivery.
"""
from __future__ import annotations

import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import HTTPException

from app.database import get_service_supabase

DEFAULT_BOOK_SLUG = "statistique-appliquee-entreprise"
ASSETS_BASE_DIR = Path(__file__).resolve().parents[2] / "assets" / "books"

DEFAULT_PRODUCTS: dict[str, dict[str, Any]] = {
    DEFAULT_BOOK_SLUG: {
        "slug": DEFAULT_BOOK_SLUG,
        "title": "La statistique appliquée à l’entreprise",
        "author": "KORYXA",
        "short_description": (
            "20 chapitres expliqués simplement, des applications concrètes et des "
            "exercices corrigés pour comprendre et utiliser la statistique dans l’entreprise."
        ),
        "cover_url": "/assets/books/statistique-entreprise-cover.png",
        "launch_price_amount": 2000,
        "regular_price_amount": 7500,
        "currency": "XOF",
        "launch_starts_at": os.getenv("BOOK_LAUNCH_STARTS_AT", "2026-12-24T00:00:00+00:00"),
        "launch_ends_at": os.getenv("BOOK_LAUNCH_ENDS_AT", "2027-01-07T23:59:59+00:00"),
        "is_active": True,
        "pdf_filename": "La_statistique_appliquee_a_l_entreprise_KORYXA.pdf",
        "interactive_filename": "edition_interactive.html",
        "pages_count": 80,
        "chapters_count": 20,
        "parts_count": 5,
        "category": "Statistiques & Data",
        "badge": "PDF + Édition interactive",
        "announcement": "Prix de lancement : 2 000 FCFA pendant deux semaines. Ensuite : 7 500 FCFA.",
        "formats": [
            {
                "id": "pdf",
                "label": "PDF téléchargeable",
                "description": "80 pages mises en page, 20 chapitres, graphiques vectoriels, exercices et corrigés.",
            },
            {
                "id": "interactive",
                "label": "Édition interactive dans la plateforme",
                "description": "Lecture web confortable, 4 simulateurs interactifs, étapes progressives et corrigés masquables.",
            },
        ],
    }
}

LIMITED_PREVIEWS_BY_SLUG: dict[str, dict[str, Any]] = {
    DEFAULT_BOOK_SLUG: {
        "slug": DEFAULT_BOOK_SLUG,
        "title": "La statistique appliquée à l’entreprise",
        "author": "KORYXA",
        "cover_url": "/assets/books/statistique-entreprise-cover.png",
        "toc_parts": [
            {
                "part": "PARTIE I : COMPRENDRE LES DONNÉES",
                "chapters": [
                    "Chapitre 1 : À quoi sert la statistique dans une entreprise ?",
                    "Chapitre 2 : Quelles informations peut-on étudier ?",
                    "Chapitre 3 : Comment recueillir des données fiables ?",
                    "Chapitre 4 : Comment ranger et présenter les données ?",
                ],
            },
            {
                "part": "PARTIE II : COMPRENDRE LES CHIFFRES",
                "chapters": [
                    "Chapitre 5 : Les proportions et les pourcentages",
                    "Chapitre 6 : La moyenne, la médiane et la valeur la plus fréquente",
                    "Chapitre 7 : Pourquoi les chiffres sont-ils parfois très différents ?",
                    "Chapitre 8 : Comment comparer des groupes et suivre une évolution ?",
                ],
            },
            {
                "part": "PARTIE III : COMPRENDRE LE HASARD",
                "chapters": [
                    "Chapitre 9 : Les probabilités : quelles chances qu’un événement arrive ?",
                    "Chapitre 10 : Les lois de probabilité : comprendre les situations qui se répètent",
                    "Chapitre 11 : Étudier une partie des clients pour mieux connaître l’ensemble",
                    "Chapitre 12 : Donner une estimation et montrer sa marge d’incertitude",
                ],
            },
            {
                "part": "PARTIE IV : RÉPONDRE À DES QUESTIONS",
                "chapters": [
                    "Chapitre 13 : Une différence est-elle due au hasard ?",
                    "Chapitre 14 : Comment comparer plusieurs groupes ?",
                    "Chapitre 15 : Deux choses évoluent-elles ensemble ?",
                    "Chapitre 16 : Comment estimer une valeur à partir d’une autre ?",
                ],
            },
            {
                "part": "PARTIE V : APPLIQUER EN ENTREPRISE",
                "chapters": [
                    "Chapitre 17 : Comprendre les ventes au fil du temps et faire des prévisions",
                    "Chapitre 18 : Étudier les clients et leurs réponses à une enquête",
                    "Chapitre 19 : Surveiller la qualité et repérer les résultats inhabituels",
                    "Chapitre 20 : Une étude complète d’entreprise, expliquée pas à pas",
                ],
            },
        ],
        "excerpt": {
            "heading": "Extrait — Avant-propos & Chapitre 1",
            "paragraphs": [
                "Beaucoup d’étudiants et de professionnels connaissent des formules de statistique sans toujours savoir à quoi elles servent dans la réalité. Ce livre part des situations concrètes de l’entreprise : ventes, retards de livraison, satisfaction client, stocks et qualité.",
                "Chapitre 1 — À quoi sert la statistique dans une entreprise ? Chaque jour, une entreprise produit des chiffres : nombre d’articles vendus, délais de livraison, taux de retour, montants de commandes. Pris un par un, ces chiffres se ressemblent ou se contredisent. La statistique permet de les organiser, de les résumer fidèlement et d’en tirer des décisions mesurées.",
                "Exemple du Chapitre 1 (Boutique d’Amina) : sur une semaine, Amina vend 80 cahiers, 120 stylos et 10 sacs. La statistique descriptive aide à visualiser immédiatement la part de chaque famille d’articles et à préparer le réapprovisionnement sans se fier à une simple impression.",
            ],
            "notice": "Aperçu limité avant achat. L’achat débloque le livre complet (80 pages PDF téléchargeable + édition interactive avec simulateurs, graphiques et corrigés).",
        },
    }
}

LIMITED_PREVIEW_DATA: dict[str, Any] = LIMITED_PREVIEWS_BY_SLUG[DEFAULT_BOOK_SLUG]


def _local_db_path() -> Path:
    custom = os.getenv("BOOKS_LOCAL_DB_PATH")
    if custom:
        return Path(custom)
    return Path(__file__).resolve().parents[2] / "data" / "books_local.sqlite3"


def _get_sqlite_conn() -> sqlite3.Connection:
    db_path = _local_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS digital_products (
            slug TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            short_description TEXT NOT NULL,
            cover_url TEXT NOT NULL,
            launch_price_amount INTEGER NOT NULL,
            regular_price_amount INTEGER NOT NULL,
            currency TEXT NOT NULL,
            launch_starts_at TEXT NOT NULL,
            launch_ends_at TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS digital_product_orders (
            id TEXT PRIMARY KEY,
            product_slug TEXT NOT NULL,
            identity_user_id TEXT,
            learner_email TEXT NOT NULL,
            purchase_attempt_id TEXT NOT NULL UNIQUE,
            quoted_amount INTEGER NOT NULL,
            currency TEXT NOT NULL,
            pricing_tier TEXT NOT NULL,
            status TEXT NOT NULL,
            payment_transaction_id TEXT,
            paid_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS digital_product_entitlements (
            id TEXT PRIMARY KEY,
            product_slug TEXT NOT NULL,
            identity_user_id TEXT,
            learner_email TEXT NOT NULL,
            order_id TEXT,
            status TEXT NOT NULL DEFAULT 'active',
            access_source TEXT NOT NULL DEFAULT 'purchase',
            granted_at TEXT NOT NULL,
            revoked_at TEXT
        );
        CREATE UNIQUE INDEX IF NOT EXISTS uq_local_entitlement_slug_email
            ON digital_product_entitlements (product_slug, learner_email);
        """
    )
    # Ensure default product exists in sqlite fallback
    for slug, prod in DEFAULT_PRODUCTS.items():
        conn.execute(
            """
            INSERT OR IGNORE INTO digital_products
            (slug, title, author, short_description, cover_url, launch_price_amount, regular_price_amount, currency, launch_starts_at, launch_ends_at, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                prod["slug"],
                prod["title"],
                prod["author"],
                prod["short_description"],
                prod["cover_url"],
                prod["launch_price_amount"],
                prod["regular_price_amount"],
                prod["currency"],
                prod["launch_starts_at"],
                prod["launch_ends_at"],
                1 if prod["is_active"] else 0,
            ),
        )
    conn.commit()
    return conn


def _parse_iso(ts: str | datetime) -> datetime:
    if isinstance(ts, datetime):
        return ts.astimezone(timezone.utc) if ts.tzinfo else ts.replace(tzinfo=timezone.utc)
    cleaned = str(ts).strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _use_supabase_books() -> bool:
    if os.getenv("BOOKS_FORCE_SQLITE", "").strip().lower() in ("1", "true", "yes"):
        return False
    return True


def _merge_product_meta(row: dict[str, Any]) -> dict[str, Any]:
    slug = str(row.get("slug") or "")
    meta = DEFAULT_PRODUCTS.get(slug, {})
    merged = dict(row)
    merged.setdefault("pdf_filename", meta.get("pdf_filename"))
    merged.setdefault("interactive_filename", meta.get("interactive_filename"))
    merged.setdefault("pages_count", meta.get("pages_count", 80))
    merged.setdefault("chapters_count", meta.get("chapters_count", 12))
    merged.setdefault("parts_count", meta.get("parts_count", 3))
    merged.setdefault("category", meta.get("category", "Éditions KORYXA"))
    merged.setdefault("badge", meta.get("badge", "PDF téléchargeable"))
    if "announcement" not in merged and meta.get("announcement"):
        merged["announcement"] = meta["announcement"]
    if "formats" not in merged and meta.get("formats"):
        merged["formats"] = meta["formats"]
    return merged


def _get_product_row(slug: str) -> dict[str, Any]:
    if _use_supabase_books():
        try:
            db = get_service_supabase()
            res = db.table("digital_products").select("*").eq("slug", slug).limit(1).execute()
            if res.data:
                return _merge_product_meta(dict(res.data[0]))
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        row = conn.execute("SELECT * FROM digital_products WHERE slug = ?", (slug,)).fetchone()
        if row:
            d = dict(row)
            d["is_active"] = bool(d.get("is_active", 1))
            return _merge_product_meta(d)
    finally:
        conn.close()

    if slug in DEFAULT_PRODUCTS:
        return dict(DEFAULT_PRODUCTS[slug])

    raise HTTPException(status_code=404, detail=f"Livre introuvable : {slug}")


def _list_all_product_slugs() -> list[str]:
    slugs: list[str] = list(DEFAULT_PRODUCTS.keys())
    if _use_supabase_books():
        try:
            db = get_service_supabase()
            res = db.table("digital_products").select("slug,is_active").execute()
            for row in res.data or []:
                s = str(row.get("slug") or "").strip()
                if s and row.get("is_active", True) and s not in slugs:
                    slugs.append(s)
        except Exception:
            pass
    return slugs


def _format_fcfa(amount: int) -> str:
    return f"{int(amount):,}".replace(",", " ")


def compute_book_pricing(product: dict[str, Any], now: datetime | None = None) -> dict[str, Any]:
    current_dt = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    launch_start = _parse_iso(product["launch_starts_at"])
    launch_end = _parse_iso(product["launch_ends_at"])
    launch_price = int(product["launch_price_amount"])
    regular_price = int(product["regular_price_amount"])

    is_launch = launch_start <= current_dt <= launch_end
    current_price = launch_price if is_launch else regular_price
    pricing_tier = "launch" if is_launch else "regular"
    default_announcement = (
        f"Prix de lancement : {_format_fcfa(launch_price)} FCFA. Tarif normal : {_format_fcfa(regular_price)} FCFA."
        if is_launch and launch_price < regular_price
        else f"Tarif officiel : {_format_fcfa(current_price)} FCFA."
    )

    return {
        "current_price": current_price,
        "launch_price": launch_price,
        "regular_price": regular_price,
        "currency": product.get("currency", "XOF"),
        "is_launch_active": is_launch,
        "pricing_tier": pricing_tier,
        "launch_starts_at": launch_start.isoformat(),
        "launch_ends_at": launch_end.isoformat(),
        "announcement": product.get("announcement") or default_announcement,
    }


def get_book_catalog_item(slug: str, now: datetime | None = None) -> dict[str, Any]:
    product = _get_product_row(slug)
    pricing = compute_book_pricing(product, now=now)
    pages_count = int(product.get("pages_count", 80))
    chapters_count = int(product.get("chapters_count", 12))
    has_interactive = bool(product.get("interactive_filename"))
    default_formats = [
        {
            "id": "pdf",
            "label": "PDF téléchargeable",
            "description": f"{pages_count} pages mises en page, {chapters_count} chapitres, applications pratiques et corrigés.",
        }
    ]
    if has_interactive:
        default_formats.append(
            {
                "id": "interactive",
                "label": "Édition interactive dans la plateforme",
                "description": "Lecture web confortable directement dans votre espace KORYXA.",
            }
        )
    return {
        "slug": product["slug"],
        "title": product["title"],
        "author": product["author"],
        "short_description": product["short_description"],
        "cover_url": product["cover_url"],
        "category": product.get("category", "Éditions KORYXA"),
        "badge": product.get("badge", "PDF + Édition interactive" if has_interactive else "PDF téléchargeable"),
        "has_interactive": has_interactive,
        "pages_count": pages_count,
        "chapters_count": chapters_count,
        "parts_count": int(product.get("parts_count", 3)),
        "formats": product.get("formats") or default_formats,
        "pricing": pricing,
    }


def list_books_catalog(now: datetime | None = None) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for slug in _list_all_product_slugs():
        try:
            product = _get_product_row(slug)
            if not product.get("is_active", True):
                continue
            items.append(get_book_catalog_item(slug, now=now))
        except Exception:
            continue
    return items


def get_book_preview(slug: str) -> dict[str, Any]:
    preview = LIMITED_PREVIEWS_BY_SLUG.get(slug)
    if preview:
        return preview
    product = _get_product_row(slug)
    return {
        "slug": product["slug"],
        "title": product["title"],
        "author": product["author"],
        "cover_url": product["cover_url"],
        "toc_parts": [],
        "excerpt": {
            "heading": "Présentation de l’ouvrage",
            "paragraphs": [product["short_description"]],
            "notice": "L’achat débloque immédiatement l’ouvrage complet dans votre espace KORYXA.",
        },
    }


def create_or_get_book_order(
    product_slug: str,
    purchase_attempt_id: str,
    learner_email: str,
    identity_user_id: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """
    Create or return a locked book order for a given purchase_attempt_id.
    The quoted_amount is calculated strictly server-side and locked for this attempt
    so a purchase started during launch stays coherent when payment validates.
    """
    product = _get_product_row(product_slug)
    pricing = compute_book_pricing(product, now=now)
    clean_email = learner_email.strip().lower()
    clean_identity = (identity_user_id or "").strip() or None
    now_iso = (now or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            existing = (
                db.table("digital_product_orders")
                .select("*")
                .eq("purchase_attempt_id", purchase_attempt_id)
                .limit(1)
                .execute()
            )
            if existing.data:
                return dict(existing.data[0])
            created = (
                db.table("digital_product_orders")
                .insert(
                    {
                        "product_slug": product_slug,
                        "identity_user_id": clean_identity,
                        "learner_email": clean_email,
                        "purchase_attempt_id": purchase_attempt_id,
                        "quoted_amount": pricing["current_price"],
                        "currency": pricing["currency"],
                        "pricing_tier": pricing["pricing_tier"],
                        "status": "pending",
                        "created_at": now_iso,
                        "updated_at": now_iso,
                    }
                )
                .execute()
            )
            return dict(created.data[0])
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        existing = conn.execute(
            "SELECT * FROM digital_product_orders WHERE purchase_attempt_id = ?",
            (purchase_attempt_id,),
        ).fetchone()
        if existing:
            return dict(existing)
        order_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO digital_product_orders
            (id, product_slug, identity_user_id, learner_email, purchase_attempt_id, quoted_amount, currency, pricing_tier, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
            """,
            (
                order_id,
                product_slug,
                clean_identity,
                clean_email,
                purchase_attempt_id,
                pricing["current_price"],
                pricing["currency"],
                pricing["pricing_tier"],
                now_iso,
                now_iso,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM digital_product_orders WHERE id = ?", (order_id,)).fetchone()
        return dict(row)
    finally:
        conn.close()


def mark_book_order_failed(
    product_slug: str,
    transaction_id: str,
    purchase_attempt_id: str | None = None,
) -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    if _use_supabase_books():
        try:
            db = get_service_supabase()
            if purchase_attempt_id:
                db.table("digital_product_orders").update(
                    {"status": "failed", "payment_transaction_id": transaction_id, "updated_at": now_iso}
                ).eq("purchase_attempt_id", purchase_attempt_id).execute()
            return {"success": True, "status": "failed", "transaction_id": transaction_id, "entitlement_granted": False}
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        if purchase_attempt_id:
            conn.execute(
                "UPDATE digital_product_orders SET status = 'failed', payment_transaction_id = ?, updated_at = ? WHERE purchase_attempt_id = ?",
                (transaction_id, now_iso, purchase_attempt_id),
            )
            conn.commit()
        return {"success": True, "status": "failed", "transaction_id": transaction_id, "entitlement_granted": False}
    finally:
        conn.close()


def confirm_book_payment(
    product_slug: str,
    learner_email: str,
    transaction_id: str,
    amount_paid: int | float,
    identity_user_id: str | None = None,
    purchase_attempt_id: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """
    Verify amount coherence against locked order (if present) or valid server price,
    mark order paid, and grant permanent entitlement.
    """
    product = _get_product_row(product_slug)
    pricing = compute_book_pricing(product, now=now)
    clean_email = learner_email.strip().lower()
    clean_identity = (identity_user_id or "").strip() or None
    now_iso = (now or datetime.now(timezone.utc)).astimezone(timezone.utc).isoformat()
    paid_int = int(round(float(amount_paid)))

    # Validate paid amount against locked order or valid server price
    expected_amount: int | None = None
    order_id: str | None = None

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            if purchase_attempt_id:
                o_res = (
                    db.table("digital_product_orders")
                    .select("*")
                    .eq("purchase_attempt_id", purchase_attempt_id)
                    .limit(1)
                    .execute()
                )
                if o_res.data:
                    order = o_res.data[0]
                    order_id = str(order["id"])
                    expected_amount = int(order["quoted_amount"])
            if expected_amount is None:
                expected_amount = pricing["current_price"]
            if paid_int < expected_amount:
                raise HTTPException(
                    status_code=409,
                    detail=f"Montant payé ({paid_int} XOF) inférieur au montant attendu ({expected_amount} XOF)",
                )
            if order_id:
                db.table("digital_product_orders").update(
                    {
                        "status": "paid",
                        "payment_transaction_id": transaction_id,
                        "paid_at": now_iso,
                        "updated_at": now_iso,
                    }
                ).eq("id", order_id).execute()
            else:
                created_order = (
                    db.table("digital_product_orders")
                    .insert(
                        {
                            "product_slug": product_slug,
                            "identity_user_id": clean_identity,
                            "learner_email": clean_email,
                            "purchase_attempt_id": purchase_attempt_id or f"tx-{transaction_id}",
                            "quoted_amount": paid_int,
                            "currency": pricing["currency"],
                            "pricing_tier": pricing["pricing_tier"],
                            "status": "paid",
                            "payment_transaction_id": transaction_id,
                            "paid_at": now_iso,
                            "created_at": now_iso,
                            "updated_at": now_iso,
                        }
                    )
                    .execute()
                )
                order_id = str(created_order.data[0]["id"])

            # Upsert entitlement
            existing_ent = (
                db.table("digital_product_entitlements")
                .select("*")
                .eq("product_slug", product_slug)
                .ilike("learner_email", clean_email)
                .limit(1)
                .execute()
            )
            if existing_ent.data:
                db.table("digital_product_entitlements").update(
                    {
                        "status": "active",
                        "identity_user_id": clean_identity or existing_ent.data[0].get("identity_user_id"),
                        "order_id": order_id,
                        "access_source": "purchase",
                        "revoked_at": None,
                    }
                ).eq("id", existing_ent.data[0]["id"]).execute()
            else:
                db.table("digital_product_entitlements").insert(
                    {
                        "product_slug": product_slug,
                        "identity_user_id": clean_identity,
                        "learner_email": clean_email,
                        "order_id": order_id,
                        "status": "active",
                        "access_source": "purchase",
                        "granted_at": now_iso,
                    }
                ).execute()
            return {
                "success": True,
                "item_type": "book",
                "item_slug": product_slug,
                "learner_email": clean_email,
                "transaction_id": transaction_id,
                "amount_verified": paid_int,
                "entitlement_active": True,
            }
        except HTTPException:
            raise
        except Exception:
            pass

    # SQLite local fallback
    conn = _get_sqlite_conn()
    try:
        if purchase_attempt_id:
            row = conn.execute(
                "SELECT * FROM digital_product_orders WHERE purchase_attempt_id = ?",
                (purchase_attempt_id,),
            ).fetchone()
            if row:
                order_id = row["id"]
                expected_amount = int(row["quoted_amount"])
        if expected_amount is None:
            expected_amount = pricing["current_price"]
        if paid_int < expected_amount:
            raise HTTPException(
                status_code=409,
                detail=f"Montant payé ({paid_int} XOF) inférieur au montant attendu ({expected_amount} XOF)",
            )
        if order_id:
            conn.execute(
                "UPDATE digital_product_orders SET status = 'paid', payment_transaction_id = ?, paid_at = ?, updated_at = ? WHERE id = ?",
                (transaction_id, now_iso, now_iso, order_id),
            )
        else:
            order_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO digital_product_orders
                (id, product_slug, identity_user_id, learner_email, purchase_attempt_id, quoted_amount, currency, pricing_tier, status, payment_transaction_id, paid_at, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?)
                """,
                (
                    order_id,
                    product_slug,
                    clean_identity,
                    clean_email,
                    purchase_attempt_id or f"tx-{transaction_id}",
                    paid_int,
                    pricing["currency"],
                    pricing["pricing_tier"],
                    transaction_id,
                    now_iso,
                    now_iso,
                    now_iso,
                ),
            )
        existing_ent = conn.execute(
            "SELECT * FROM digital_product_entitlements WHERE product_slug = ? AND lower(learner_email) = ?",
            (product_slug, clean_email),
        ).fetchone()
        if existing_ent:
            conn.execute(
                "UPDATE digital_product_entitlements SET status = 'active', identity_user_id = COALESCE(?, identity_user_id), order_id = ?, access_source = 'purchase', revoked_at = NULL WHERE id = ?",
                (clean_identity, order_id, existing_ent["id"]),
            )
        else:
            conn.execute(
                """
                INSERT INTO digital_product_entitlements
                (id, product_slug, identity_user_id, learner_email, order_id, status, access_source, granted_at)
                VALUES (?, ?, ?, ?, ?, 'active', 'purchase', ?)
                """,
                (str(uuid.uuid4()), product_slug, clean_identity, clean_email, order_id, now_iso),
            )
        conn.commit()
        return {
            "success": True,
            "item_type": "book",
            "item_slug": product_slug,
            "learner_email": clean_email,
            "transaction_id": transaction_id,
            "amount_verified": paid_int,
            "entitlement_active": True,
        }
    finally:
        conn.close()


def grant_book_access_admin(
    product_slug: str,
    learner_email: str,
    identity_user_id: str | None = None,
) -> dict[str, Any]:
    _get_product_row(product_slug)
    clean_email = learner_email.strip().lower()
    clean_identity = (identity_user_id or "").strip() or None
    now_iso = datetime.now(timezone.utc).isoformat()

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            existing = (
                db.table("digital_product_entitlements")
                .select("*")
                .eq("product_slug", product_slug)
                .ilike("learner_email", clean_email)
                .limit(1)
                .execute()
            )
            if existing.data:
                db.table("digital_product_entitlements").update(
                    {"status": "active", "access_source": "admin_grant", "revoked_at": None}
                ).eq("id", existing.data[0]["id"]).execute()
            else:
                db.table("digital_product_entitlements").insert(
                    {
                        "product_slug": product_slug,
                        "identity_user_id": clean_identity,
                        "learner_email": clean_email,
                        "status": "active",
                        "access_source": "admin_grant",
                        "granted_at": now_iso,
                    }
                ).execute()
            return {"success": True, "product_slug": product_slug, "learner_email": clean_email, "status": "active"}
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        existing = conn.execute(
            "SELECT * FROM digital_product_entitlements WHERE product_slug = ? AND lower(learner_email) = ?",
            (product_slug, clean_email),
        ).fetchone()
        if existing:
            conn.execute(
                "UPDATE digital_product_entitlements SET status = 'active', access_source = 'admin_grant', revoked_at = NULL WHERE id = ?",
                (existing["id"],),
            )
        else:
            conn.execute(
                """
                INSERT INTO digital_product_entitlements
                (id, product_slug, identity_user_id, learner_email, status, access_source, granted_at)
                VALUES (?, ?, ?, ?, 'active', 'admin_grant', ?)
                """,
                (str(uuid.uuid4()), product_slug, clean_identity, clean_email, now_iso),
            )
        conn.commit()
        return {"success": True, "product_slug": product_slug, "learner_email": clean_email, "status": "active"}
    finally:
        conn.close()


def update_book_pricing_admin(
    product_slug: str,
    launch_starts_at: str | None = None,
    launch_ends_at: str | None = None,
    launch_price_amount: int | None = None,
    regular_price_amount: int | None = None,
) -> dict[str, Any]:
    current = _get_product_row(product_slug)
    updates: dict[str, Any] = {}
    if launch_starts_at is not None:
        updates["launch_starts_at"] = _parse_iso(launch_starts_at).isoformat()
    if launch_ends_at is not None:
        updates["launch_ends_at"] = _parse_iso(launch_ends_at).isoformat()
    if launch_price_amount is not None:
        updates["launch_price_amount"] = int(launch_price_amount)
    if regular_price_amount is not None:
        updates["regular_price_amount"] = int(regular_price_amount)

    if not updates:
        return get_book_catalog_item(product_slug)

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            updates["updated_at"] = datetime.now(timezone.utc).isoformat()
            db.table("digital_products").update(updates).eq("slug", product_slug).execute()
            return get_book_catalog_item(product_slug)
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        cols = [k for k in updates.keys() if k != "updated_at"]
        set_clause = ", ".join(f"{c} = ?" for c in cols)
        vals = [updates[c] for c in cols] + [product_slug]
        conn.execute(f"UPDATE digital_products SET {set_clause} WHERE slug = ?", vals)
        conn.commit()
    finally:
        conn.close()
    return get_book_catalog_item(product_slug)


def has_book_access(
    product_slug: str,
    identity_user_id: str | None = None,
    email: str | None = None,
) -> bool:
    clean_identity = (identity_user_id or "").strip()
    clean_email = (email or "").strip().lower()
    if not clean_identity and not clean_email:
        return False

    if _use_supabase_books():
        try:
            db = get_service_supabase()
            if clean_email:
                res = (
                    db.table("digital_product_entitlements")
                    .select("id")
                    .eq("product_slug", product_slug)
                    .eq("status", "active")
                    .ilike("learner_email", clean_email)
                    .limit(1)
                    .execute()
                )
                if res.data:
                    return True
            if clean_identity:
                res = (
                    db.table("digital_product_entitlements")
                    .select("id")
                    .eq("product_slug", product_slug)
                    .eq("status", "active")
                    .eq("identity_user_id", clean_identity)
                    .limit(1)
                    .execute()
                )
                if res.data:
                    return True
            return False
        except Exception:
            pass

    conn = _get_sqlite_conn()
    try:
        if clean_email:
            row = conn.execute(
                "SELECT id FROM digital_product_entitlements WHERE product_slug = ? AND status = 'active' AND lower(learner_email) = ? LIMIT 1",
                (product_slug, clean_email),
            ).fetchone()
            if row:
                return True
        if clean_identity:
            row = conn.execute(
                "SELECT id FROM digital_product_entitlements WHERE product_slug = ? AND status = 'active' AND identity_user_id = ? LIMIT 1",
                (product_slug, clean_identity),
            ).fetchone()
            if row:
                return True
        return False
    finally:
        conn.close()


def list_user_books(
    identity_user_id: str | None = None,
    email: str | None = None,
) -> list[dict[str, Any]]:
    books: list[dict[str, Any]] = []
    for slug in _list_all_product_slugs():
        if has_book_access(slug, identity_user_id=identity_user_id, email=email):
            item = get_book_catalog_item(slug)
            books.append(
                {
                    "slug": item["slug"],
                    "title": item["title"],
                    "author": item["author"],
                    "short_description": item["short_description"],
                    "cover_url": item["cover_url"],
                    "pages_count": item["pages_count"],
                    "chapters_count": item["chapters_count"],
                    "has_interactive": item.get("has_interactive", True),
                }
            )
    return books


def get_protected_pdf_path(product_slug: str) -> Path:
    product = _get_product_row(product_slug)
    pdf_name = product.get("pdf_filename")
    if not pdf_name:
        raise HTTPException(status_code=404, detail="Fichier PDF introuvable")
    path = ASSETS_BASE_DIR / product_slug / pdf_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Fichier PDF indisponible sur le serveur")
    return path


def get_protected_interactive_html(product_slug: str) -> str:
    product = _get_product_row(product_slug)
    html_name = product.get("interactive_filename")
    if not html_name:
        raise HTTPException(status_code=404, detail="Édition interactive introuvable")
    path = ASSETS_BASE_DIR / product_slug / html_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Édition interactive indisponible sur le serveur")
    return path.read_text(encoding="utf-8")
