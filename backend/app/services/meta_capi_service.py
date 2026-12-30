"""
Meta Conversions API (CAPI) server-side dispatch for KORYXA.
Implements SHA-256 Advanced Matching normalization, event_id deduplication with the
browser Meta Pixel, and non-blocking dispatch so checkout/webhooks never fail.
"""
from __future__ import annotations

import hashlib
import json
import logging
import re
import threading
import time
import urllib.error
import urllib.request
from typing import Any

from app.config import settings

logger = logging.getLogger(__name__)

ALLOWED_BROWSER_RELAY_EVENTS = {
    "PageView",
    "ViewContent",
    "Lead",
    "InitiateCheckout",
    "AddPaymentInfo",
    "Contact",
    "CompleteRegistration",
}

_SENT_PURCHASE_LOCK = threading.Lock()
_SENT_PURCHASE_IDS: set[str] = set()


def is_meta_capi_configured() -> bool:
    return bool((settings.META_PIXEL_ID or "").strip() and (settings.META_CAPI_ACCESS_TOKEN or "").strip())


def _sha256_normalized(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = value.strip().lower()
    if not cleaned:
        return None
    return hashlib.sha256(cleaned.encode("utf-8")).hexdigest()


def _normalize_phone_digits(phone: str | None) -> str | None:
    if not phone:
        return None
    digits = re.sub(r"\D+", "", str(phone))
    if digits.startswith("00"):
        digits = digits[2:]
    if len(digits) < 7:
        return None
    return digits


def _split_name(full_name: str | None) -> tuple[str | None, str | None]:
    if not full_name:
        return None, None
    parts = [p for p in re.split(r"\s+", full_name.strip()) if p]
    if not parts:
        return None, None
    if len(parts) == 1:
        return parts[0], None
    return parts[0], " ".join(parts[1:])


def build_user_data(
    *,
    email: str | None = None,
    phone: str | None = None,
    full_name: str | None = None,
    external_id: str | None = None,
    client_ip: str | None = None,
    client_user_agent: str | None = None,
    fbp: str | None = None,
    fbc: str | None = None,
) -> dict[str, Any]:
    user_data: dict[str, Any] = {}

    em_hash = _sha256_normalized(email)
    if em_hash:
        user_data["em"] = [em_hash]

    ph_digits = _normalize_phone_digits(phone)
    ph_hash = _sha256_normalized(ph_digits)
    if ph_hash:
        user_data["ph"] = [ph_hash]

    first_name, last_name = _split_name(full_name)
    fn_hash = _sha256_normalized(first_name)
    if fn_hash:
        user_data["fn"] = [fn_hash]
    ln_hash = _sha256_normalized(last_name)
    if ln_hash:
        user_data["ln"] = [ln_hash]

    ext_hash = _sha256_normalized(external_id or email)
    if ext_hash:
        user_data["external_id"] = [ext_hash]

    if client_ip and client_ip.strip():
        user_data["client_ip_address"] = client_ip.strip().split(",")[0].strip()
    if client_user_agent and client_user_agent.strip():
        user_data["client_user_agent"] = client_user_agent.strip()[:512]
    if fbp and fbp.strip():
        user_data["fbp"] = fbp.strip()[:255]
    if fbc and fbc.strip():
        user_data["fbc"] = fbc.strip()[:255]

    return user_data


def send_meta_capi_event(
    *,
    event_name: str,
    event_id: str,
    event_source_url: str | None = None,
    action_source: str = "website",
    user_data: dict[str, Any] | None = None,
    custom_data: dict[str, Any] | None = None,
    event_time: int | None = None,
    test_event_code: str | None = None,
) -> dict[str, Any]:
    pixel_id = (settings.META_PIXEL_ID or "").strip()
    access_token = (settings.META_CAPI_ACCESS_TOKEN or "").strip()
    api_version = (settings.META_CAPI_API_VERSION or "v21.0").strip()

    if not pixel_id or not access_token:
        return {"sent": False, "reason": "not_configured"}

    event_payload: dict[str, Any] = {
        "event_name": event_name,
        "event_time": int(event_time or time.time()),
        "event_id": str(event_id).strip()[:180],
        "action_source": action_source,
        "user_data": user_data or {},
    }
    if event_source_url:
        event_payload["event_source_url"] = event_source_url[:1000]
    if custom_data:
        cleaned_custom = {k: v for k, v in custom_data.items() if v is not None}
        if cleaned_custom:
            event_payload["custom_data"] = cleaned_custom

    body: dict[str, Any] = {"data": [event_payload]}
    effective_test_code = (test_event_code or settings.META_CAPI_TEST_EVENT_CODE or "").strip()
    if effective_test_code:
        body["test_event_code"] = effective_test_code

    url = f"https://graph.facebook.com/{api_version}/{pixel_id}/events?access_token={access_token}"
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            raw = resp.read().decode("utf-8", errors="ignore")
            parsed = json.loads(raw) if raw else {}
            return {"sent": True, "status": resp.status, "response": parsed}
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")
        logger.warning("Meta CAPI HTTP error (%s) for %s: %s", exc.code, event_name, err_body[:300])
        return {"sent": False, "status": exc.code, "error": err_body[:300]}
    except Exception as exc:
        logger.warning("Meta CAPI dispatch failed for %s: %s", event_name, str(exc)[:200])
        return {"sent": False, "error": str(exc)[:200]}


def send_meta_capi_event_async(**kwargs: Any) -> None:
    if not is_meta_capi_configured():
        return

    def _runner():
        send_meta_capi_event(**kwargs)

    threading.Thread(target=_runner, daemon=True).start()


def send_purchase_capi(
    *,
    transaction_id: str,
    item_slug: str,
    item_type: str,
    content_name: str,
    amount: float | int,
    currency: str = "XOF",
    email: str | None = None,
    phone: str | None = None,
    full_name: str | None = None,
    external_id: str | None = None,
    client_ip: str | None = None,
    client_user_agent: str | None = None,
    fbp: str | None = None,
    fbc: str | None = None,
    event_source_url: str | None = None,
    async_mode: bool = True,
) -> dict[str, Any]:
    tx_key = str(transaction_id or "").strip()
    if not tx_key:
        return {"sent": False, "reason": "missing_transaction_id"}

    with _SENT_PURCHASE_LOCK:
        if tx_key in _SENT_PURCHASE_IDS:
            return {"sent": False, "reason": "already_sent"}
        _SENT_PURCHASE_IDS.add(tx_key)
        if len(_SENT_PURCHASE_IDS) > 5000:
            _SENT_PURCHASE_IDS.clear()
            _SENT_PURCHASE_IDS.add(tx_key)

    user_data = build_user_data(
        email=email,
        phone=phone,
        full_name=full_name,
        external_id=external_id,
        client_ip=client_ip,
        client_user_agent=client_user_agent,
        fbp=fbp,
        fbc=fbc,
    )
    custom_data = {
        "currency": (currency or "XOF").upper(),
        "value": float(amount or 0),
        "content_name": content_name or item_slug,
        "content_ids": [item_slug],
        "content_category": item_type or "course",
        "content_type": "product",
        "num_items": 1,
        "order_id": tx_key,
    }
    source_url = event_source_url or f"https://formation.koryxa.fr/checkout?{item_type}={item_slug}"

    if async_mode:
        send_meta_capi_event_async(
            event_name="Purchase",
            event_id=tx_key,
            event_source_url=source_url,
            user_data=user_data,
            custom_data=custom_data,
        )
        return {"sent": True, "queued": True, "event_id": tx_key}

    return send_meta_capi_event(
        event_name="Purchase",
        event_id=tx_key,
        event_source_url=source_url,
        user_data=user_data,
        custom_data=custom_data,
    )
