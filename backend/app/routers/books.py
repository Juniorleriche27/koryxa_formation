"""
FastAPI router for KORYXA Digital Books.
Public catalog + limited preview, strictly protected PDF download & interactive HTML reader.
"""
from __future__ import annotations

import hmac
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field

from app.config import settings
from app.middleware.auth import get_current_user
from app.services.books_service import (
    get_book_catalog_item,
    get_book_preview,
    get_protected_interactive_html,
    get_protected_pdf_path,
    grant_book_access_admin,
    has_book_access,
    list_books_catalog,
    list_user_books,
    sync_default_books_to_supabase,
    update_book_pricing_admin,
    verify_book_download_token,
)

router = APIRouter()


def _require_internal_bridge(x_koryxa_bridge_key: str | None) -> None:
    expected = settings.KORYXA_IDENTITY_BRIDGE_KEY
    if not expected or not x_koryxa_bridge_key or not hmac.compare_digest(expected, x_koryxa_bridge_key):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Accès interne refusé")


class AdminBookPricingUpdate(BaseModel):
    launch_starts_at: str | None = None
    launch_ends_at: str | None = None
    launch_price_amount: int | None = Field(default=None, ge=0)
    regular_price_amount: int | None = Field(default=None, ge=0)


class AdminBookGrantRequest(BaseModel):
    learner_email: str = Field(min_length=3, max_length=255)
    identity_user_id: str | None = None
    send_meta_purchase: bool = False
    amount_paid: int | None = Field(default=None, ge=0)
    customer_phone: str | None = None
    customer_name: str | None = None


@router.get("")
@router.get("/")
def list_books():
    return {"books": list_books_catalog()}


@router.get("/internal/my-library")
def get_internal_my_library(
    identity_user_id: str | None = Query(default=None),
    email: str | None = Query(default=None),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return {"books": list_user_books(identity_user_id=identity_user_id, email=email)}


@router.get("/my-library")
def get_my_library(user=Depends(get_current_user)):
    return {"books": list_user_books(identity_user_id=str(user.id), email=getattr(user, "email", None))}


@router.get("/{slug}")
def get_book_detail(slug: str):
    return get_book_catalog_item(slug)


@router.get("/{slug}/preview")
def get_book_limited_preview(slug: str):
    return get_book_preview(slug)


@router.get("/{slug}/access")
def check_book_access(slug: str, user=Depends(get_current_user)):
    allowed = has_book_access(slug, identity_user_id=str(user.id), email=getattr(user, "email", None))
    return {"slug": slug, "has_access": allowed}


@router.get("/internal/{slug}/access")
def check_internal_book_access(
    slug: str,
    identity_user_id: str | None = Query(default=None),
    email: str | None = Query(default=None),
    dl_token: str | None = Query(default=None),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    allowed = has_book_access(slug, identity_user_id=identity_user_id, email=email) or (
        verify_book_download_token(dl_token, slug) is not None
    )
    return {"slug": slug, "has_access": allowed}


@router.get("/{slug}/download-pdf")
def download_book_pdf(
    slug: str,
    file: str | None = Query(default=None),
    user=Depends(get_current_user),
):
    if not has_book_access(slug, identity_user_id=str(user.id), email=getattr(user, "email", None)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux acheteurs du livre. Veuillez finaliser votre achat pour télécharger les fichiers.",
        )
    file_path, media_type = get_protected_pdf_path(slug, file_id=file)
    return FileResponse(
        path=str(file_path),
        media_type=media_type,
        filename=file_path.name,
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/internal/{slug}/download-pdf")
def download_internal_book_pdf(
    slug: str,
    file: str | None = Query(default=None),
    identity_user_id: str | None = Query(default=None),
    email: str | None = Query(default=None),
    dl_token: str | None = Query(default=None),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    allowed = has_book_access(slug, identity_user_id=identity_user_id, email=email) or (
        verify_book_download_token(dl_token, slug) is not None
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux acheteurs du livre.",
        )
    file_path, media_type = get_protected_pdf_path(slug, file_id=file)
    return FileResponse(
        path=str(file_path),
        media_type=media_type,
        filename=file_path.name,
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/{slug}/interactive", response_class=HTMLResponse)
def read_book_interactive(slug: str, user=Depends(get_current_user)):
    if not has_book_access(slug, identity_user_id=str(user.id), email=getattr(user, "email", None)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux acheteurs du livre.",
        )
    html = get_protected_interactive_html(slug)
    return HTMLResponse(content=html, headers={"Cache-Control": "private, no-store"})


@router.get("/internal/{slug}/interactive", response_class=HTMLResponse)
def read_internal_book_interactive(
    slug: str,
    identity_user_id: str | None = Query(default=None),
    email: str | None = Query(default=None),
    dl_token: str | None = Query(default=None),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    allowed = has_book_access(slug, identity_user_id=identity_user_id, email=email) or (
        verify_book_download_token(dl_token, slug) is not None
    )
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé aux acheteurs du livre.",
        )
    html = get_protected_interactive_html(slug)
    return HTMLResponse(content=html, headers={"Cache-Control": "private, no-store"})


@router.patch("/internal/admin/{slug}/pricing")
def admin_update_pricing(
    slug: str,
    payload: AdminBookPricingUpdate,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return update_book_pricing_admin(
        product_slug=slug,
        launch_starts_at=payload.launch_starts_at,
        launch_ends_at=payload.launch_ends_at,
        launch_price_amount=payload.launch_price_amount,
        regular_price_amount=payload.regular_price_amount,
    )


@router.post("/internal/admin/sync")
def admin_sync_books(
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    return sync_default_books_to_supabase(force=True)


@router.post("/internal/admin/{slug}/grant")
def admin_grant_book(
    slug: str,
    payload: AdminBookGrantRequest,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_internal_bridge(x_koryxa_bridge_key)
    res = grant_book_access_admin(
        product_slug=slug,
        learner_email=payload.learner_email,
        identity_user_id=payload.identity_user_id,
    )
    if payload.send_meta_purchase:
        from app.services.meta_capi_service import send_purchase_capi
        import time

        item = get_book_catalog_item(slug)
        amount = payload.amount_paid if payload.amount_paid is not None else item["pricing"]["current_price"]
        res["meta_capi"] = send_purchase_capi(
            transaction_id=f"manual_book_{slug}_{int(time.time())}",
            item_slug=slug,
            item_type="book",
            content_name=item["title"],
            amount=amount,
            currency=item["pricing"].get("currency", "XOF"),
            email=payload.learner_email,
            phone=payload.customer_phone,
            full_name=payload.customer_name,
            external_id=payload.identity_user_id or payload.learner_email,
            async_mode=False,
        )
    return res
