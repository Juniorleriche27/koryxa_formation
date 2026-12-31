import hmac
import re
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from urllib.parse import quote
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from app.config import settings
from app.middleware.auth import get_current_user
from app.database import get_service_supabase
from app.schemas.commerce import (
    AdminManualGrantSchema,
    CreateOrderSchema,
    ConfirmPaymentSchema,
    InitiateKoryxaPaySchema,
    InternalInitiateKoryxaPaySchema,
    KoryxaPayStatusCallbackSchema,
    KoryxaPayWebhookSchema,
    ManualMetaPurchaseSchema,
    MetaCapiBrowserEventSchema,
)
from app.services.checkout_leads_service import (
    list_checkout_leads,
    mark_checkout_lead_status,
    record_checkout_lead,
)
from app.services.commerce_service import (
    CAREER_PACKS,
    confirm_payment_and_enroll,
    get_or_create_order,
    list_active_course_slugs_for_identity,
    list_enrollments,
    list_orders,
    process_koryxa_pay_webhook,
)
from app.services.books_service import (
    create_book_download_token,
    create_or_get_book_order,
    get_book_catalog_item,
    grant_book_access_admin,
    is_books_catalog_synced,
    list_books_catalog,
)
from app.services.course_content_sync import (
    get_courses_content_sync_status,
    sync_course_content_packs_to_supabase,
)
from app.services.koryxa_pay_service import create_koryxa_pay_checkout, get_koryxa_pay_payment
from app.services.meta_capi_service import (
    ALLOWED_BROWSER_RELAY_EVENTS,
    build_user_data,
    is_meta_capi_configured,
    send_meta_capi_event,
    send_meta_capi_event_async,
    send_purchase_capi,
)

router = APIRouter()


def _extract_client_ip(request: Request | None, fallback: str | None = None) -> str | None:
    if fallback and fallback.strip():
        return fallback.strip().split(",")[0].strip()
    if not request:
        return None
    fwd = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


def _require_internal_bridge(x_koryxa_bridge_key: str | None) -> None:
    expected = settings.KORYXA_IDENTITY_BRIDGE_KEY
    if not expected or not x_koryxa_bridge_key or not hmac.compare_digest(expected, x_koryxa_bridge_key):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Accès interne refusé")


@router.post("/orders")
def create_order(payload: CreateOrderSchema, user=Depends(get_current_user)):
    return get_or_create_order(user, payload.course_slug, payload.partner_code)


@router.get("/orders")
def get_orders(user=Depends(get_current_user)):
    return list_orders(user)


@router.get("/enrollments")
def get_enrollments(user=Depends(get_current_user)):
    return list_enrollments(user)


@router.get("/internal/enrollments")
def get_internal_enrollments(
    identity_user_id: str | None = Query(default=None),
    email: str | None = Query(default=None),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    slugs = list_active_course_slugs_for_identity(identity_user_id=identity_user_id, email=email)
    return {"active_course_slugs": slugs}


@router.post("/internal/payments/confirm")
def confirm_payment(
    payload: ConfirmPaymentSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return confirm_payment_and_enroll(payload.order_id, payload.status)


@router.post("/internal/webhook/koryxa-pay")
def koryxa_pay_webhook(
    payload: KoryxaPayWebhookSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return process_koryxa_pay_webhook(payload)


@router.post("/koryxa-pay/initiate")
def initiate_koryxa_pay(
    payload: InitiateKoryxaPaySchema,
    request: Request,
    user=Depends(get_current_user),
):
    return _initiate_koryxa_pay(payload, str(user.id) or (user.email or "client"), request=request)


@router.post("/internal/koryxa-pay/initiate")
def initiate_koryxa_pay_internal(
    payload: InternalInitiateKoryxaPaySchema,
    request: Request,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return _initiate_koryxa_pay(payload, payload.customer_id, request=request)


@router.post("/meta-capi/event")
def relay_meta_capi_event(payload: MetaCapiBrowserEventSchema, request: Request):
    """
    Relai serveur léger pour dédupliquer (même event_id) les événements du tunnel
    navigateur (PageView, ViewContent, Lead, InitiateCheckout, AddPaymentInfo,
    Contact, CompleteRegistration). Purchase est strictement réservé au serveur.
    """
    if payload.event_name not in ALLOWED_BROWSER_RELAY_EVENTS:
        raise HTTPException(status_code=400, detail="Événement non autorisé sur ce relai")
    if not is_meta_capi_configured():
        return {"queued": False, "configured": False}

    client_ip = _extract_client_ip(request)
    client_ua = request.headers.get("user-agent")
    user_data = build_user_data(
        email=payload.email,
        phone=payload.phone,
        full_name=payload.full_name,
        external_id=payload.external_id,
        client_ip=client_ip,
        client_user_agent=client_ua,
        fbp=payload.fbp,
        fbc=payload.fbc,
    )
    send_meta_capi_event_async(
        event_name=payload.event_name,
        event_id=payload.event_id,
        event_source_url=payload.event_source_url,
        user_data=user_data,
        custom_data=payload.custom_data,
    )
    return {"queued": True, "configured": True, "event_id": payload.event_id}


@router.post("/internal/meta-capi/manual-purchase")
def send_manual_meta_purchase(
    payload: ManualMetaPurchaseSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    """Permet de remonter à Meta CAPI une vente validée manuellement (WhatsApp / Europe)."""
    _require_internal_bridge(x_koryxa_bridge_key)
    user_data = build_user_data(
        email=payload.email,
        phone=payload.phone,
        full_name=payload.full_name,
        external_id=payload.email,
    )
    custom_data = {
        "currency": (payload.currency or "XOF").upper(),
        "value": float(payload.amount or 0),
        "content_name": payload.content_name or payload.item_slug,
        "content_ids": [payload.item_slug],
        "content_category": payload.item_type,
        "content_type": "product",
        "num_items": 1,
        "order_id": payload.transaction_id,
    }
    return send_meta_capi_event(
        event_name="Purchase",
        event_id=payload.transaction_id,
        event_source_url=f"https://formation.koryxa.fr/checkout?{payload.item_type}={payload.item_slug}",
        user_data=user_data,
        custom_data=custom_data,
        test_event_code=payload.test_event_code,
    )


@router.get("/internal/checkout-leads")
def get_internal_checkout_leads(
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    """Liste les tentatives de paiement (?status=initiated pour paniers abandonnés) avec lien WhatsApp 1 clic."""
    _require_internal_bridge(x_koryxa_bridge_key)
    leads = list_checkout_leads(status_filter=status_filter, limit=limit)
    enriched = []
    for lead in leads:
        digits = re.sub(r"\D+", "", str(lead.get("customer_phone") or ""))
        name = (lead.get("customer_name") or "").strip()
        title = (lead.get("product_title") or lead.get("item_slug") or "votre commande KORYXA").strip()
        amount = int(lead.get("amount") or 0)
        msg = (
            f"Bonjour {name}, c'est l'équipe KORYXA ! "
            f"Nous avons vu que votre commande pour « {title} » ({amount:,} FCFA) n'a pas encore été finalisée. "
            f"Avez-vous eu un souci avec Mobile Money ? Je peux vous aider à l'activer tout de suite."
        ).replace(",", " ")
        whatsapp_url = f"https://wa.me/{digits}?text={quote(msg)}" if len(digits) >= 8 else None
        enriched.append({**lead, "whatsapp_recovery_url": whatsapp_url})
    return {"count": len(enriched), "leads": enriched}


@router.get("/internal/admin/overview")
def get_admin_formation_overview(
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    """Tableau de bord exécutif consolidé : finance, tunnel Meta/UTM, pédagogie, apprenants et catalogue."""
    _require_internal_bridge(x_koryxa_bridge_key)
    db = get_service_supabase()
    now = datetime.now(timezone.utc)
    cutoff_7d = (now - timedelta(days=7)).isoformat()
    cutoff_30d = (now - timedelta(days=30)).isoformat()

    course_orders: list[dict] = []
    book_orders: list[dict] = []
    course_enrollments: list[dict] = []
    book_entitlements: list[dict] = []
    profiles_list: list[dict] = []
    quiz_attempts_all: list[dict] = []
    validated_modules_count = 0
    certificates_count = 0
    projects_submitted_count = 0
    push_subscribers_count = 0
    learner_stats_map: dict[str, dict] = {}

    # 1. Profils inscrits
    try:
        res = (
            db.table("profiles")
            .select("id,email,full_name,role,created_at")
            .order("created_at", desc=True)
            .limit(500)
            .execute()
        )
        profiles_list = res.data or []
        for p in profiles_list:
            em = (p.get("email") or "").strip().lower()
            if em:
                learner_stats_map[em] = {
                    "email": em,
                    "name": (p.get("full_name") or "").strip(),
                    "joined_at": p.get("created_at"),
                    "courses_count": 0,
                    "books_count": 0,
                    "courses": [],
                    "modules_validated": 0,
                    "quiz_attempts": 0,
                    "quiz_avg_score": None,
                    "quiz_scores": [],
                    "total_spent_xof": 0,
                    "last_activity": p.get("created_at"),
                }
    except Exception:
        pass

    # 2. Commandes formations
    try:
        res = (
            db.table("formation_orders")
            .select("id,learner_email,amount,currency,status,payment_method,payment_reference,paid_at,created_at,courses(slug,title)")
            .order("created_at", desc=True)
            .limit(300)
            .execute()
        )
        for row in res.data or []:
            c = row.pop("courses", None) or {}
            course_orders.append({
                **row,
                "item_type": "course",
                "item_slug": c.get("slug", ""),
                "item_title": c.get("title") or c.get("slug") or "Formation",
            })
    except Exception:
        pass

    # 3. Commandes livres
    try:
        res = (
            db.table("digital_product_orders")
            .select("id,product_slug,learner_email,quoted_amount,currency,pricing_tier,status,payment_transaction_id,paid_at,created_at")
            .order("created_at", desc=True)
            .limit(300)
            .execute()
        )
        for row in res.data or []:
            book_orders.append({
                "id": row.get("id"),
                "learner_email": row.get("learner_email"),
                "amount": row.get("quoted_amount", 0),
                "currency": row.get("currency", "XOF"),
                "status": row.get("status"),
                "payment_method": "koryxa_pay",
                "payment_reference": row.get("payment_transaction_id"),
                "paid_at": row.get("paid_at"),
                "created_at": row.get("created_at"),
                "item_type": "book",
                "item_slug": row.get("product_slug", ""),
                "item_title": row.get("product_slug", ""),
            })
    except Exception:
        pass

    # 4. Inscriptions formations actives
    try:
        res = (
            db.table("formation_enrollments")
            .select("id,status,access_source,activated_at,courses(slug,title),profiles(email,full_name)")
            .eq("status", "active")
            .order("activated_at", desc=True)
            .limit(300)
            .execute()
        )
        for row in res.data or []:
            c = row.get("courses") or {}
            p = row.get("profiles") or {}
            em = (p.get("email") or "").strip().lower()
            title = c.get("title") or c.get("slug") or "Formation"
            course_enrollments.append({
                "id": row.get("id"),
                "item_type": "course",
                "item_slug": c.get("slug", ""),
                "item_title": title,
                "email": em,
                "name": p.get("full_name") or "",
                "access_source": row.get("access_source") or "purchase",
                "granted_at": row.get("activated_at"),
            })
            if em:
                entry = learner_stats_map.setdefault(em, {
                    "email": em, "name": p.get("full_name") or "", "joined_at": row.get("activated_at"),
                    "courses_count": 0, "books_count": 0, "courses": [], "modules_validated": 0,
                    "quiz_attempts": 0, "quiz_avg_score": None, "quiz_scores": [],
                    "total_spent_xof": 0, "last_activity": row.get("activated_at"),
                })
                entry["courses_count"] += 1
                if title not in entry["courses"]:
                    entry["courses"].append(title)
    except Exception:
        pass

    # 5. Accès livres actifs
    try:
        res = (
            db.table("digital_product_entitlements")
            .select("id,product_slug,learner_email,status,access_source,granted_at")
            .eq("status", "active")
            .order("granted_at", desc=True)
            .limit(300)
            .execute()
        )
        for row in res.data or []:
            em = (row.get("learner_email") or "").strip().lower()
            book_entitlements.append({
                "id": row.get("id"),
                "item_type": "book",
                "item_slug": row.get("product_slug", ""),
                "item_title": row.get("product_slug", ""),
                "email": em,
                "name": "",
                "access_source": row.get("access_source") or "purchase",
                "granted_at": row.get("granted_at"),
            })
            if em:
                entry = learner_stats_map.setdefault(em, {
                    "email": em, "name": "", "joined_at": row.get("granted_at"),
                    "courses_count": 0, "books_count": 0, "courses": [], "modules_validated": 0,
                    "quiz_attempts": 0, "quiz_avg_score": None, "quiz_scores": [],
                    "total_spent_xof": 0, "last_activity": row.get("granted_at"),
                })
                entry["books_count"] += 1
    except Exception:
        pass

    # 6. Pédagogie : progression modules, QCM, certificats, projets, push
    try:
        fmp = (
            db.table("formation_module_progress")
            .select("status,quiz_best_score,validated_at,last_seen_at,formation_access_codes(student_email,student_name)")
            .limit(500)
            .execute()
        )
        for row in fmp.data or []:
            if row.get("status") == "validated":
                validated_modules_count += 1
            ac = row.get("formation_access_codes") or {}
            em = (ac.get("student_email") or "").strip().lower()
            if em and em in learner_stats_map:
                if row.get("status") == "validated":
                    learner_stats_map[em]["modules_validated"] += 1
                seen = row.get("last_seen_at") or row.get("validated_at")
                if seen and str(seen) > str(learner_stats_map[em].get("last_activity") or ""):
                    learner_stats_map[em]["last_activity"] = seen
    except Exception:
        pass

    try:
        fqa = (
            db.table("formation_quiz_attempts")
            .select("score,passed,attempted_at,formation_access_codes(student_email)")
            .order("attempted_at", desc=True)
            .limit(500)
            .execute()
        )
        for row in fqa.data or []:
            quiz_attempts_all.append({"score": float(row.get("score") or 0), "passed": bool(row.get("passed"))})
            em = ((row.get("formation_access_codes") or {}).get("student_email") or "").strip().lower()
            if em and em in learner_stats_map:
                learner_stats_map[em]["quiz_attempts"] += 1
                learner_stats_map[em]["quiz_scores"].append(float(row.get("score") or 0))
    except Exception:
        pass

    try:
        qa = (
            db.table("quiz_attempts")
            .select("score,passed,attempted_at")
            .order("attempted_at", desc=True)
            .limit(300)
            .execute()
        )
        for row in qa.data or []:
            quiz_attempts_all.append({"score": float(row.get("score") or 0), "passed": bool(row.get("passed"))})
    except Exception:
        pass

    try:
        fc = db.table("formation_certificates").select("id").limit(500).execute()
        certificates_count += len(fc.data or [])
    except Exception:
        pass
    try:
        lc = db.table("certificates").select("id").limit(500).execute()
        certificates_count += len(lc.data or [])
    except Exception:
        pass
    try:
        fp = (
            db.table("formation_final_projects")
            .select("id,status")
            .neq("status", "not_started")
            .limit(500)
            .execute()
        )
        projects_submitted_count = len(fp.data or [])
    except Exception:
        pass
    try:
        ps = db.table("push_subscriptions").select("id").eq("is_active", True).limit(500).execute()
        push_subscribers_count = len(ps.data or [])
    except Exception:
        pass

    # 7. Enrichissement livres & commandes
    books_catalog = list_books_catalog()
    book_titles = {b["slug"]: b["title"] for b in books_catalog}
    for o in book_orders:
        if o.get("item_slug") in book_titles:
            o["item_title"] = book_titles[o["item_slug"]]
    for e in book_entitlements:
        if e.get("item_slug") in book_titles:
            e["item_title"] = book_titles[e["item_slug"]]

    all_orders = sorted(
        course_orders + book_orders,
        key=lambda x: str(x.get("paid_at") or x.get("created_at") or ""),
        reverse=True,
    )
    paid_orders = [o for o in all_orders if o.get("status") == "paid"]
    total_revenue_xof = int(sum(float(o.get("amount") or 0) for o in paid_orders))
    courses_revenue_xof = int(sum(float(o.get("amount") or 0) for o in paid_orders if o.get("item_type") == "course"))
    books_revenue_xof = int(sum(float(o.get("amount") or 0) for o in paid_orders if o.get("item_type") == "book"))
    revenue_7d_xof = int(
        sum(float(o.get("amount") or 0) for o in paid_orders if str(o.get("paid_at") or o.get("created_at") or "") >= cutoff_7d)
    )
    revenue_30d_xof = int(
        sum(float(o.get("amount") or 0) for o in paid_orders if str(o.get("paid_at") or o.get("created_at") or "") >= cutoff_30d)
    )
    avg_order_value_xof = int(round(total_revenue_xof / len(paid_orders))) if paid_orders else 0

    for o in paid_orders:
        em = (o.get("learner_email") or "").strip().lower()
        if em and em in learner_stats_map:
            learner_stats_map[em]["total_spent_xof"] += int(float(o.get("amount") or 0))

    # 8. Leads & Tunnel Meta / UTM
    leads = list_checkout_leads(limit=300)
    enriched_leads = []
    source_stats: dict[str, dict] = {}
    for lead in leads:
        digits = re.sub(r"\D+", "", str(lead.get("customer_phone") or ""))
        name = (lead.get("customer_name") or "").strip()
        title = (lead.get("product_title") or lead.get("item_slug") or "votre commande KORYXA").strip()
        amount = int(lead.get("amount") or 0)
        msg = (
            f"Bonjour {name}, c'est l'équipe KORYXA ! "
            f"Nous avons vu que votre commande pour « {title} » ({amount:,} FCFA) n'a pas encore été finalisée. "
            f"Avez-vous eu un souci avec Mobile Money ? Je peux vous aider à l'activer tout de suite."
        ).replace(",", " ")
        whatsapp_url = f"https://wa.me/{digits}?text={quote(msg)}" if len(digits) >= 8 else None
        enriched_leads.append({**lead, "whatsapp_recovery_url": whatsapp_url})

        src_key = (lead.get("utm_source") or ("Meta Ads (fbclid)" if lead.get("fbclid") else "Direct / Organique")).strip()
        camp_key = (lead.get("utm_campaign") or "—").strip()
        bucket_key = f"{src_key}||{camp_key}"
        st = source_stats.setdefault(bucket_key, {
            "source": src_key,
            "campaign": camp_key,
            "leads_count": 0,
            "paid_count": 0,
            "abandoned_count": 0,
            "revenue_xof": 0,
            "recoverable_xof": 0,
        })
        st["leads_count"] += 1
        if lead.get("status") == "paid":
            st["paid_count"] += 1
            st["revenue_xof"] += amount
        elif lead.get("status") == "initiated":
            st["abandoned_count"] += 1
            st["recoverable_xof"] += amount

    acquisition_sources = sorted(
        [
            {
                **v,
                "conversion_rate_pct": round((v["paid_count"] / v["leads_count"]) * 100, 1) if v["leads_count"] else 0.0,
            }
            for v in source_stats.values()
        ],
        key=lambda x: (x["revenue_xof"], x["leads_count"]),
        reverse=True,
    )

    abandoned_leads = [l for l in enriched_leads if l.get("status") == "initiated"]
    paid_leads = [l for l in enriched_leads if l.get("status") == "paid"]
    recoverable_revenue_xof = int(sum(int(l.get("amount") or 0) for l in abandoned_leads))
    checkout_conversion_pct = (
        round((len(paid_leads) / len(enriched_leads)) * 100, 1) if enriched_leads else 0.0
    )

    # 9. Série temporelle 14 derniers jours (revenus + tentatives + inscrits)
    daily_map: dict[str, dict] = {}
    for offset in range(13, -1, -1):
        d = (now - timedelta(days=offset)).strftime("%Y-%m-%d")
        daily_map[d] = {"date": d, "label": (now - timedelta(days=offset)).strftime("%d/%m"), "revenue_xof": 0, "orders": 0, "leads": 0, "signups": 0}
    for o in paid_orders:
        day = str(o.get("paid_at") or o.get("created_at") or "")[:10]
        if day in daily_map:
            daily_map[day]["revenue_xof"] += int(float(o.get("amount") or 0))
            daily_map[day]["orders"] += 1
    for l in enriched_leads:
        day = str(l.get("created_at") or "")[:10]
        if day in daily_map:
            daily_map[day]["leads"] += 1
    for p in profiles_list:
        day = str(p.get("created_at") or "")[:10]
        if day in daily_map:
            daily_map[day]["signups"] += 1
    daily_series = list(daily_map.values())

    # 10. Performance par produit (Formations + Livres)
    product_perf: dict[str, dict] = {}
    for o in paid_orders:
        k = f"{o.get('item_type')}:{o.get('item_slug')}"
        item = product_perf.setdefault(k, {
            "item_type": o.get("item_type"),
            "item_slug": o.get("item_slug"),
            "item_title": o.get("item_title") or o.get("item_slug"),
            "paid_sales": 0,
            "revenue_xof": 0,
            "active_accesses": 0,
            "abandoned_leads": 0,
        })
        item["paid_sales"] += 1
        item["revenue_xof"] += int(float(o.get("amount") or 0))
    for acc in course_enrollments + book_entitlements:
        k = f"{acc.get('item_type')}:{acc.get('item_slug')}"
        item = product_perf.setdefault(k, {
            "item_type": acc.get("item_type"),
            "item_slug": acc.get("item_slug"),
            "item_title": acc.get("item_title") or acc.get("item_slug"),
            "paid_sales": 0,
            "revenue_xof": 0,
            "active_accesses": 0,
            "abandoned_leads": 0,
        })
        item["active_accesses"] += 1
    for l in abandoned_leads:
        k = f"{l.get('item_type')}:{l.get('item_slug')}"
        item = product_perf.setdefault(k, {
            "item_type": l.get("item_type"),
            "item_slug": l.get("item_slug"),
            "item_title": l.get("product_title") or l.get("item_slug"),
            "paid_sales": 0,
            "revenue_xof": 0,
            "active_accesses": 0,
            "abandoned_leads": 0,
        })
        item["abandoned_leads"] += 1
    product_breakdown = sorted(
        product_perf.values(),
        key=lambda x: (x["revenue_xof"], x["active_accesses"], x["abandoned_leads"]),
        reverse=True,
    )

    # 11. Suivi apprenants consolidé
    learners_table = []
    for item in learner_stats_map.values():
        scores = item.pop("quiz_scores", [])
        item["quiz_avg_score"] = round(sum(scores) / len(scores), 1) if scores else None
        learners_table.append(item)
    learners_table.sort(
        key=lambda x: (x["total_spent_xof"], x["courses_count"] + x["books_count"], x["modules_validated"], str(x.get("last_activity") or "")),
        reverse=True,
    )

    quiz_avg_global = (
        round(sum(q["score"] for q in quiz_attempts_all) / len(quiz_attempts_all), 1)
        if quiz_attempts_all
        else 0.0
    )
    quiz_pass_rate_pct = (
        round((sum(1 for q in quiz_attempts_all if q["passed"]) / len(quiz_attempts_all)) * 100, 1)
        if quiz_attempts_all
        else 0.0
    )
    new_users_7d = sum(1 for p in profiles_list if str(p.get("created_at") or "") >= cutoff_7d)
    new_users_30d = sum(1 for p in profiles_list if str(p.get("created_at") or "") >= cutoff_30d)
    manual_grants_count = sum(1 for a in (course_enrollments + book_entitlements) if a.get("access_source") == "admin_grant")

    active_accesses = sorted(
        course_enrollments + book_entitlements,
        key=lambda x: str(x.get("granted_at") or ""),
        reverse=True,
    )

    return {
        "kpis": {
            "total_revenue_xof": total_revenue_xof,
            "revenue_7d_xof": revenue_7d_xof,
            "revenue_30d_xof": revenue_30d_xof,
            "courses_revenue_xof": courses_revenue_xof,
            "books_revenue_xof": books_revenue_xof,
            "avg_order_value_xof": avg_order_value_xof,
            "paid_orders_count": len(paid_orders),
            "total_users_count": len(profiles_list),
            "new_users_7d": new_users_7d,
            "new_users_30d": new_users_30d,
            "active_course_enrollments": len(course_enrollments),
            "active_book_entitlements": len(book_entitlements),
            "manual_grants_count": manual_grants_count,
            "abandoned_leads_count": len(abandoned_leads),
            "total_leads_count": len(enriched_leads),
            "recoverable_revenue_xof": recoverable_revenue_xof,
            "checkout_conversion_pct": checkout_conversion_pct,
            "validated_modules_count": validated_modules_count,
            "quiz_attempts_count": len(quiz_attempts_all),
            "quiz_avg_score": quiz_avg_global,
            "quiz_pass_rate_pct": quiz_pass_rate_pct,
            "certificates_count": certificates_count,
            "projects_submitted_count": projects_submitted_count,
            "push_subscribers_count": push_subscribers_count,
            "meta_capi_configured": is_meta_capi_configured(),
            "meta_pixel_id": settings.META_PIXEL_ID,
            "books_synced": is_books_catalog_synced(),
            "courses_sync": get_courses_content_sync_status(),
        },
        "daily_series": daily_series,
        "acquisition_sources": acquisition_sources,
        "product_breakdown": product_breakdown,
        "learners": learners_table[:150],
        "orders": all_orders[:150],
        "active_accesses": active_accesses[:150],
        "leads": enriched_leads,
        "books": books_catalog,
    }


@router.post("/internal/admin/sync-courses")
def admin_sync_courses_content(
    course_slug: str | None = Query(default=None),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    """Synchronise les packs de contenus enrichis (leçons, exercices, QCM) vers Supabase."""
    _require_internal_bridge(x_koryxa_bridge_key)
    return sync_course_content_packs_to_supabase(course_slug=course_slug, force=True)


@router.post("/internal/admin/grant")
def admin_manual_grant(
    payload: AdminManualGrantSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    """Activation manuelle unifiée (Formation, Pack ou Livre) avec remontée Meta CAPI optionnelle."""
    _require_internal_bridge(x_koryxa_bridge_key)
    clean_email = payload.learner_email.strip().lower()
    tx_id = f"manual_{payload.item_type}_{payload.item_slug}_{int(time.time())}"
    capi_result: dict = {"sent": False, "skipped": not payload.send_meta_purchase}

    matched_lead = mark_checkout_lead_status(
        status_value="paid",
        transaction_id=tx_id,
        learner_email=clean_email,
        item_slug=payload.item_slug,
    )

    if payload.item_type == "book":
        grant_res = grant_book_access_admin(
            product_slug=payload.item_slug,
            learner_email=clean_email,
        )
        book_item = get_book_catalog_item(payload.item_slug)
        content_name = book_item["title"]
        effective_amount = (
            float(payload.amount_paid)
            if payload.amount_paid > 0
            else float(book_item["pricing"]["current_price"])
        )
        if payload.send_meta_purchase:
            capi_result = send_purchase_capi(
                transaction_id=tx_id,
                item_slug=payload.item_slug,
                item_type="book",
                content_name=content_name,
                amount=effective_amount,
                currency=payload.currency,
                email=clean_email,
                phone=payload.customer_phone or (matched_lead or {}).get("customer_phone"),
                full_name=payload.customer_name or (matched_lead or {}).get("customer_name"),
                external_id=(matched_lead or {}).get("identity_user_id") or clean_email,
                client_ip=(matched_lead or {}).get("client_ip"),
                client_user_agent=(matched_lead or {}).get("client_user_agent"),
                fbp=(matched_lead or {}).get("meta_fbp"),
                fbc=(matched_lead or {}).get("meta_fbc"),
                event_source_url=(matched_lead or {}).get("event_source_url"),
                async_mode=False,
            )
        return {
            "success": True,
            "item_type": "book",
            "item_slug": payload.item_slug,
            "content_name": content_name,
            "learner_email": clean_email,
            "amount_paid": effective_amount,
            "grant": grant_res,
            "meta_capi": capi_result,
        }

    # Formation ou Pack
    webhook_payload = KoryxaPayWebhookSchema(
        event="payment.success",
        transaction_id=tx_id,
        learner_email=clean_email,
        clerk_user_id=None,
        item_type=payload.item_type,
        item_slug=payload.item_slug,
        amount=Decimal(str(payload.amount_paid)),
        currency=payload.currency or "XOF",
        payment_method="other",
        payment_reference=tx_id,
    )
    res = process_koryxa_pay_webhook(webhook_payload, send_capi=False)
    content_name = (
        CAREER_PACKS.get(payload.item_slug, {}).get("title")
        if payload.item_type == "pack"
        else payload.item_slug.replace("-", " ").title()
    )
    if payload.send_meta_purchase:
        capi_result = send_purchase_capi(
            transaction_id=tx_id,
            item_slug=payload.item_slug,
            item_type=payload.item_type,
            content_name=content_name or payload.item_slug,
            amount=float(payload.amount_paid),
            currency=payload.currency or "XOF",
            email=clean_email,
            phone=payload.customer_phone or (matched_lead or {}).get("customer_phone"),
            full_name=payload.customer_name or (matched_lead or {}).get("customer_name"),
            external_id=(matched_lead or {}).get("identity_user_id") or clean_email,
            client_ip=(matched_lead or {}).get("client_ip"),
            client_user_agent=(matched_lead or {}).get("client_user_agent"),
            fbp=(matched_lead or {}).get("meta_fbp"),
            fbc=(matched_lead or {}).get("meta_fbc"),
            event_source_url=(matched_lead or {}).get("event_source_url"),
            async_mode=False,
        )
    return {
        **res,
        "content_name": content_name,
        "amount_paid": float(payload.amount_paid),
        "meta_capi": capi_result,
    }


@router.post("/koryxa-pay/callback")
def koryxa_pay_callback(payload: KoryxaPayStatusCallbackSchema):
    payment = get_koryxa_pay_payment(payload.payment_id)
    pay_status = str(payment.get("payment_status") or "").strip().lower()
    if pay_status not in {"succeeded", "paid", "completed", "success"} or payment.get("order_id") != payload.order_id:
        raise HTTPException(status_code=409, detail="Paiement non confirmé")
    metadata = payment.get("metadata") or {}
    customer_id = str(payment.get("customer_id") or "").strip()
    learner_email = (
        metadata.get("learner_email")
        or (customer_id if "@" in customer_id else None)
        or (f"{customer_id}@koryxa.local" if customer_id else "client@koryxa.local")
    )
    amount_minor = payment.get("amount_minor", 0)
    verified = KoryxaPayWebhookSchema(
        event="payment.success",
        transaction_id=payload.payment_id,
        learner_email=learner_email,
        clerk_user_id=customer_id,
        item_type=metadata.get("item_type", "course"),
        item_slug=payment.get("product_code"),
        amount=amount_minor,
        currency=payment.get("currency", "XOF"),
        payment_method="other",
        purchase_attempt_id=metadata.get("purchase_attempt_id"),
    )
    result = process_koryxa_pay_webhook(verified)
    if isinstance(result, dict):
        result.setdefault("amount_verified", int(round(float(amount_minor or 0))))
        result.setdefault("item_type", verified.item_type)
        result.setdefault("item_slug", verified.item_slug)
        result.setdefault("buyer_email", verified.learner_email)
        if verified.item_type == "book" and result.get("success"):
            dl_token = create_book_download_token(
                product_slug=verified.item_slug,
                learner_email=verified.learner_email,
                transaction_id=payload.payment_id,
            )
            if dl_token:
                result["download_token"] = dl_token
    return result


def _initiate_koryxa_pay(
    payload: InitiateKoryxaPaySchema,
    customer_id: str,
    request: Request | None = None,
):
    db = get_service_supabase()

    pack_prices = {
        "full-stack-data-analyst": 15000,
        "data-scientist-ai-engineer": 25000,
        "data-ultimate-all-access": 35000,
    }

    challenge_prices = {
        "challenge-ia-donnees-rentabilite": 5000,
    }

    course_prices = {
        "excel-data-analyst": 5000,
        "sql-data-analyst": 5000,
        "python-data-analyst": 8000,
        "power-bi-data-analyst": 8000,
        "statistics-data-science-python": 8000,
        "machine-learning-python": 12000,
        "data-engineering-python-sql": 12000,
        "llm-rag": 12000,
    }

    product_title = payload.product_code.replace("-", " ").title()
    if payload.item_type == "book":
        learner_email = getattr(payload, "customer_email", None) or (customer_id if "@" in customer_id else f"{customer_id}@koryxa.local")
        order = create_or_get_book_order(
            product_slug=payload.product_code,
            purchase_attempt_id=payload.purchase_attempt_id,
            learner_email=learner_email,
            identity_user_id=customer_id,
        )
        amount = int(order["quoted_amount"])
        try:
            book_meta = get_book_catalog_item(payload.product_code)
            product_title = f"Livre KORYXA — {book_meta['title']}"
        except Exception:
            product_title = f"Livre KORYXA — {product_title}"
    elif payload.item_type == "pack":
        amount = pack_prices.get(payload.product_code, 15000)
        product_title = CAREER_PACKS.get(payload.product_code, {}).get("title", product_title)
    elif payload.item_type == "challenge":
        amount = challenge_prices.get(payload.product_code, 5000)
        product_title = "Challenge KORYXA — IA, Données & Rentabilité"
    elif payload.product_code in course_prices:
        amount = course_prices[payload.product_code]
    else:
        course_res = db.table("courses").select("price_amount").eq("slug", payload.product_code).limit(1).execute()
        if not course_res.data or course_res.data[0].get("price_amount") is None:
            amount = 8000
        else:
            amount = int(course_res.data[0]["price_amount"])

    client_ip = _extract_client_ip(request, fallback=payload.client_ip)
    client_ua = payload.client_user_agent or (request.headers.get("user-agent") if request else None)
    learner_email_value = getattr(payload, "customer_email", None) or (
        customer_id if "@" in customer_id else None
    )

    # Enregistre la tentative de paiement (attribution 90j + relance panier abandonné + EMQ CAPI)
    record_checkout_lead(
        purchase_attempt_id=payload.purchase_attempt_id,
        learner_email=learner_email_value,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        identity_user_id=customer_id,
        item_type=payload.item_type,
        item_slug=payload.product_code,
        product_title=product_title,
        amount=amount,
        currency="XOF",
        meta_fbp=payload.meta_fbp,
        meta_fbc=payload.meta_fbc,
        fbclid=payload.fbclid,
        client_ip=client_ip,
        client_user_agent=client_ua,
        event_source_url=payload.event_source_url,
        utm_source=payload.utm_source,
        utm_medium=payload.utm_medium,
        utm_campaign=payload.utm_campaign,
        utm_content=payload.utm_content,
        utm_term=payload.utm_term,
    )

    idempotency_key = f"{payload.product_code}-{payload.purchase_attempt_id}"
    checkout_res = create_koryxa_pay_checkout(
        product_code=payload.product_code,
        customer_id=customer_id,
        amount=amount,
        currency="XOF",
        idempotency_key=idempotency_key,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        customer_email=getattr(payload, "customer_email", None),
        product_title=product_title,
        metadata={
            "learner_email": getattr(payload, "customer_email", customer_id),
            "customer_name": payload.customer_name,
            "item_type": payload.item_type,
            "purchase_attempt_id": payload.purchase_attempt_id,
            "partner_code": payload.partner_code,
            "utm_source": payload.utm_source,
            "utm_campaign": payload.utm_campaign,
        },
    )
    return checkout_res
