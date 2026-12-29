import hmac
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from app.config import settings
from app.middleware.auth import get_current_user
from app.database import get_service_supabase
from app.schemas.commerce import (
    CreateOrderSchema,
    ConfirmPaymentSchema,
    InitiateKoryxaPaySchema,
    InternalInitiateKoryxaPaySchema,
    KoryxaPayStatusCallbackSchema,
    KoryxaPayWebhookSchema,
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
from app.services.books_service import create_or_get_book_order, get_book_catalog_item
from app.services.koryxa_pay_service import create_koryxa_pay_checkout, get_koryxa_pay_payment

router = APIRouter()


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
def initiate_koryxa_pay(payload: InitiateKoryxaPaySchema, user=Depends(get_current_user)):
    return _initiate_koryxa_pay(payload, str(user.id) or (user.email or "client"))


@router.post("/internal/koryxa-pay/initiate")
def initiate_koryxa_pay_internal(
    payload: InternalInitiateKoryxaPaySchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return _initiate_koryxa_pay(payload, payload.customer_id)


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


def _initiate_koryxa_pay(payload: InitiateKoryxaPaySchema, customer_id: str):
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
        },
    )
    return checkout_res
