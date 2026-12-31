import hmac
import re
import time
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
    create_or_get_book_order,
    get_book_catalog_item,
    grant_book_access_admin,
    is_books_catalog_synced,
    list_books_catalog,
)
from app.services.course_content_sync import sync_course_content_packs_to_supabase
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
    """Tableau de bord consolidé pour Admin Formation (KPIs, ventes, accès actifs, leads, livres)."""
    _require_internal_bridge(x_koryxa_bridge_key)
    db = get_service_supabase()

    course_orders: list[dict] = []
    book_orders: list[dict] = []
    course_enrollments: list[dict] = []
    book_entitlements: list[dict] = []

    try:
        res = (
            db.table("formation_orders")
            .select("id,learner_email,amount,currency,status,payment_method,payment_reference,paid_at,created_at,courses(slug,title)")
            .order("created_at", desc=True)
            .limit(120)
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

    try:
        res = (
            db.table("digital_product_orders")
            .select("id,product_slug,learner_email,quoted_amount,currency,pricing_tier,status,payment_transaction_id,paid_at,created_at")
            .order("created_at", desc=True)
            .limit(120)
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

    try:
        res = (
            db.table("formation_enrollments")
            .select("id,status,access_source,activated_at,courses(slug,title),profiles(email,full_name)")
            .eq("status", "active")
            .order("activated_at", desc=True)
            .limit(150)
            .execute()
        )
        for row in res.data or []:
            c = row.get("courses") or {}
            p = row.get("profiles") or {}
            course_enrollments.append({
                "id": row.get("id"),
                "item_type": "course",
                "item_slug": c.get("slug", ""),
                "item_title": c.get("title") or c.get("slug") or "Formation",
                "email": p.get("email") or "",
                "name": p.get("full_name") or "",
                "access_source": row.get("access_source") or "purchase",
                "granted_at": row.get("activated_at"),
            })
    except Exception:
        pass

    try:
        res = (
            db.table("digital_product_entitlements")
            .select("id,product_slug,learner_email,status,access_source,granted_at")
            .eq("status", "active")
            .order("granted_at", desc=True)
            .limit(150)
            .execute()
        )
        for row in res.data or []:
            book_entitlements.append({
                "id": row.get("id"),
                "item_type": "book",
                "item_slug": row.get("product_slug", ""),
                "item_title": row.get("product_slug", ""),
                "email": row.get("learner_email") or "",
                "name": "",
                "access_source": row.get("access_source") or "purchase",
                "granted_at": row.get("granted_at"),
            })
    except Exception:
        pass

    all_orders = sorted(
        course_orders + book_orders,
        key=lambda x: str(x.get("paid_at") or x.get("created_at") or ""),
        reverse=True,
    )
    paid_orders = [o for o in all_orders if o.get("status") == "paid"]
    total_revenue_xof = int(sum(float(o.get("amount") or 0) for o in paid_orders))

    leads = list_checkout_leads(limit=150)
    enriched_leads = []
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

    abandoned_count = sum(1 for l in enriched_leads if l.get("status") == "initiated")
    books_catalog = list_books_catalog()
    book_titles = {b["slug"]: b["title"] for b in books_catalog}
    for o in all_orders:
        if o.get("item_type") == "book" and o.get("item_slug") in book_titles:
            o["item_title"] = book_titles[o["item_slug"]]
    for e in book_entitlements:
        if e.get("item_slug") in book_titles:
            e["item_title"] = book_titles[e["item_slug"]]

    active_accesses = sorted(
        course_enrollments + book_entitlements,
        key=lambda x: str(x.get("granted_at") or ""),
        reverse=True,
    )

    return {
        "kpis": {
            "total_revenue_xof": total_revenue_xof,
            "paid_orders_count": len(paid_orders),
            "active_course_enrollments": len(course_enrollments),
            "active_book_entitlements": len(book_entitlements),
            "abandoned_leads_count": abandoned_count,
            "meta_capi_configured": is_meta_capi_configured(),
            "meta_pixel_id": settings.META_PIXEL_ID,
            "books_synced": is_books_catalog_synced(),
        },
        "orders": all_orders[:120],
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
    if payment.get("payment_status") != "succeeded" or payment.get("order_id") != payload.order_id:
        raise HTTPException(status_code=409, detail="Paiement non confirmé")
    metadata = payment.get("metadata") or {}
    customer_id = str(payment.get("customer_id") or "")
    learner_email = metadata.get("learner_email") or (customer_id if "@" in customer_id else None)
    verified = KoryxaPayWebhookSchema(
        event="payment.success",
        transaction_id=payload.payment_id,
        learner_email=learner_email,
        clerk_user_id=customer_id,
        item_type=metadata.get("item_type", "course"),
        item_slug=payment.get("product_code"),
        amount=payment.get("amount_minor", 0),
        currency=payment.get("currency", "XOF"),
        payment_method="other",
        purchase_attempt_id=metadata.get("purchase_attempt_id"),
    )
    return process_koryxa_pay_webhook(verified)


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
            "item_type": payload.item_type,
            "purchase_attempt_id": payload.purchase_attempt_id,
            "partner_code": payload.partner_code,
            "utm_source": payload.utm_source,
            "utm_campaign": payload.utm_campaign,
        },
    )
    return checkout_res
