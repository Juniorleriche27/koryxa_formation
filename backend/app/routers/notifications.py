import hmac
from typing import Literal
from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.config import settings
from app.services.push_service import (
    broadcast_custom_notification,
    deactivate_subscription,
    dispatch_coach_notifications,
    is_push_configured,
    send_test_notification,
    upsert_subscription,
)

router = APIRouter()


def _require_internal_bridge(x_koryxa_bridge_key: str | None) -> None:
    expected = settings.KORYXA_IDENTITY_BRIDGE_KEY
    if not expected or not x_koryxa_bridge_key or not hmac.compare_digest(expected, x_koryxa_bridge_key):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Accès interne refusé")


class PushKeysSchema(BaseModel):
    p256dh: str = Field(min_length=10, max_length=512)
    auth: str = Field(min_length=5, max_length=256)


class PushSubscribeSchema(BaseModel):
    endpoint: str = Field(min_length=10, max_length=2000)
    keys: PushKeysSchema
    mode: Literal["duolingo", "balanced", "off"] = "duolingo"
    timezone_offset_minutes: int = 0
    user_email: str | None = None
    clerk_user_id: str | None = None
    send_welcome: bool = True


class PushEndpointSchema(BaseModel):
    endpoint: str = Field(min_length=10, max_length=2000)


class DispatchCoachSchema(BaseModel):
    slot: Literal["morning", "afternoon", "evening", "reengage", "share"] = "afternoon"


class BroadcastPushSchema(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    body: str = Field(min_length=4, max_length=300)
    url: str = Field(default="/", max_length=300)


@router.get("/vapid-public-key")
def get_vapid_public_key():
    return {
        "configured": is_push_configured(),
        "public_key": settings.VAPID_PUBLIC_KEY.strip(),
    }


@router.post("/subscribe")
def subscribe_push(payload: PushSubscribeSchema):
    return upsert_subscription(
        endpoint=payload.endpoint,
        p256dh=payload.keys.p256dh,
        auth=payload.keys.auth,
        mode=payload.mode,
        timezone_offset_minutes=payload.timezone_offset_minutes,
        user_email=payload.user_email,
        clerk_user_id=payload.clerk_user_id,
        send_welcome=payload.send_welcome,
    )


@router.post("/unsubscribe")
def unsubscribe_push(payload: PushEndpointSchema):
    return deactivate_subscription(payload.endpoint)


@router.post("/test")
def test_push(payload: PushEndpointSchema):
    return send_test_notification(payload.endpoint)


@router.post("/internal/dispatch")
def dispatch_push(
    payload: DispatchCoachSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return dispatch_coach_notifications(slot=payload.slot)


@router.post("/internal/broadcast")
def broadcast_push(
    payload: BroadcastPushSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return broadcast_custom_notification(title=payload.title, body=payload.body, url=payload.url)
