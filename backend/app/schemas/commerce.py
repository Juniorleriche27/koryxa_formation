from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field


PaymentMethod = Literal["tmoney", "moov_money", "wave", "card", "western_union", "ria", "moneygram", "bank_transfer", "other"]


class CreateOrderSchema(BaseModel):
    course_slug: str = Field(min_length=2, max_length=120)
    partner_code: str | None = Field(default=None, max_length=120)


class SubmitPaymentSchema(BaseModel):
    payment_method: PaymentMethod
    payment_reference: str = Field(min_length=3, max_length=180)


class ConfirmPaymentSchema(BaseModel):
    order_id: str
    status: Literal["paid", "failed"]


class InitiateKoryxaPaySchema(BaseModel):
    product_code: str = Field(min_length=2, max_length=120)
    item_type: Literal["course", "pack", "challenge", "book"] = "course"
    partner_code: str | None = Field(default=None, max_length=120)
    customer_name: str = Field(min_length=2, max_length=120)
    customer_phone: str = Field(min_length=8, max_length=24)
    purchase_attempt_id: str = Field(min_length=8, max_length=80)
    meta_fbp: str | None = Field(default=None, max_length=255)
    meta_fbc: str | None = Field(default=None, max_length=255)
    fbclid: str | None = Field(default=None, max_length=255)
    event_source_url: str | None = Field(default=None, max_length=1000)
    client_ip: str | None = Field(default=None, max_length=120)
    client_user_agent: str | None = Field(default=None, max_length=512)
    utm_source: str | None = Field(default=None, max_length=120)
    utm_medium: str | None = Field(default=None, max_length=120)
    utm_campaign: str | None = Field(default=None, max_length=180)
    utm_content: str | None = Field(default=None, max_length=180)
    utm_term: str | None = Field(default=None, max_length=180)


class MetaCapiBrowserEventSchema(BaseModel):
    event_name: str = Field(min_length=2, max_length=60)
    event_id: str = Field(min_length=4, max_length=180)
    event_source_url: str | None = Field(default=None, max_length=1000)
    fbp: str | None = Field(default=None, max_length=255)
    fbc: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=40)
    full_name: str | None = Field(default=None, max_length=120)
    external_id: str | None = Field(default=None, max_length=180)
    custom_data: dict | None = None


class ManualMetaPurchaseSchema(BaseModel):
    transaction_id: str = Field(min_length=3, max_length=180)
    item_slug: str = Field(min_length=2, max_length=120)
    item_type: Literal["course", "pack", "challenge", "book"] = "course"
    content_name: str | None = Field(default=None, max_length=255)
    amount: float = Field(ge=0)
    currency: str = "XOF"
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=40)
    full_name: str | None = Field(default=None, max_length=120)
    test_event_code: str | None = Field(default=None, max_length=60)


class AdminManualGrantSchema(BaseModel):
    learner_email: str = Field(min_length=3, max_length=255)
    item_type: Literal["course", "pack", "book"] = "course"
    item_slug: str = Field(min_length=2, max_length=120)
    amount_paid: float = Field(default=0, ge=0)
    currency: str = "XOF"
    customer_name: str | None = Field(default=None, max_length=120)
    customer_phone: str | None = Field(default=None, max_length=40)
    send_meta_purchase: bool = True
    note: str | None = Field(default=None, max_length=255)


class InternalInitiateKoryxaPaySchema(InitiateKoryxaPaySchema):
    customer_id: str = Field(min_length=2, max_length=255)
    customer_email: str = Field(min_length=3, max_length=255)


class KoryxaPayStatusCallbackSchema(BaseModel):
    event: str
    payment_id: str
    order_id: str
    status: str


class KoryxaPayWebhookSchema(BaseModel):
    event: Literal["payment.success", "payment.failed", "order.created"]
    transaction_id: str = Field(min_length=3, max_length=180)
    learner_email: str = Field(min_length=3, max_length=255)
    clerk_user_id: str | None = Field(default=None, max_length=120)
    item_type: Literal["course", "pack", "challenge", "book"] = "course"
    item_slug: str = Field(min_length=2, max_length=120)
    amount: Decimal = Field(default=Decimal(0))
    currency: str = "XOF"
    payment_method: str = "other"
    payment_reference: str | None = None
    partner_code: str | None = None
    purchase_attempt_id: str | None = None


class OrderResponse(BaseModel):
    id: str
    course_slug: str
    amount: Decimal
    currency: str
    status: str
    payment_method: str | None = None
    payment_reference: str | None = None
    partner_code: str | None = None
    paid_at: str | None = None


class EnrollmentResponse(BaseModel):
    id: str
    course_slug: str
    status: str
    access_source: str
    activated_at: str
    access_until: str | None = None
