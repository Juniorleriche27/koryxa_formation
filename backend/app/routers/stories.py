from __future__ import annotations

import hmac
from fastapi import APIRouter, Header, HTTPException, Query, Request, status

from app.config import settings
from app.schemas.stories import (
    GenerationJobRequest,
    ImportBatchRequest,
    MAX_IMPORT_PAYLOAD_BYTES,
    ManualStoryCreateSchema,
    SpiceUpStoryRequest,
    StoryEventInput,
    StoryStatusUpdateSchema,
    StoryUpdateAdminSchema,
)
from app.services.stories_analytics_service import get_analytics_dashboard, record_story_event
from app.services.stories_generation_service import (
    get_llm_providers_status,
    list_generation_jobs,
    run_generation_job,
    spice_up_existing_story,
)
from app.services.stories_import_service import import_gemini_batch
from app.services.stories_recommendation_service import discover_one_story, recommend_stories
from app.services.stories_repository import (
    bulk_update_stories_status,
    create_manual_story_admin,
    delete_story_admin,
    get_admin_story_detail,
    get_published_series_detail,
    get_published_story_detail,
    is_authorized_story_admin_email,
    list_admin_series,
    list_admin_stories,
    list_import_batches,
    list_published_series,
    list_published_stories,
    reset_all_stories_admin,
    update_story_content_admin,
    update_story_status,
)

router = APIRouter()


def _require_stories_admin(
    x_koryxa_bridge_key: str | None,
    x_koryxa_admin_email: str | None = None,
) -> None:
    expected = (settings.KORYXA_IDENTITY_BRIDGE_KEY or "").strip()
    if not expected or not x_koryxa_bridge_key or not hmac.compare_digest(expected, x_koryxa_bridge_key.strip()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Accès administration Histoires refusé.",
        )
    if x_koryxa_admin_email is not None:
        if not is_authorized_story_admin_email(x_koryxa_admin_email):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cet email n'est pas déclaré dans la base de données des administrateurs Histoires.",
            )


# ============================================================
# ROUTES PUBLIQUES (sans connexion, zéro appel IA, zéro brouillon)
# ============================================================


@router.get("")
def get_public_stories(
    theme: str | None = Query(default=None),
    tone: str | None = Query(default=None),
    length: str | None = Query(default=None, pattern="^(short|medium|long)$"),
    narrative_format: str | None = Query(default=None, pattern="^(narrative_dialogue|dialogue|chat)$"),
    q: str | None = Query(default=None, max_length=120),
    featured: bool = Query(default=False),
    page: int = Query(default=1, ge=1, le=500),
    page_size: int = Query(default=12, ge=1, le=48),
):
    return list_published_stories(
        theme=theme,
        tone=tone,
        length=length,
        narrative_format=narrative_format,
        query=q,
        featured_only=featured,
        page=page,
        page_size=page_size,
    )


@router.get("/discover")
def get_discover_story(session_id: str | None = Query(default=None, max_length=120)):
    story = discover_one_story(session_id=session_id)
    if not story:
        raise HTTPException(status_code=404, detail="Aucune histoire publiée disponible pour le moment.")
    return story


@router.get("/recommendations")
def get_story_recommendations(
    session_id: str | None = Query(default=None, max_length=120),
    current_story_id: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=6, ge=1, le=12),
):
    return recommend_stories(session_id=session_id, current_story_id=current_story_id, limit=limit)


@router.get("/series")
def get_public_series():
    return {"items": list_published_series()}


@router.get("/series/{series_id}")
def get_public_series_by_id(
    series_id: str,
    session_id: str | None = Query(default=None, max_length=120),
):
    detail = get_published_series_detail(series_id=series_id, session_id=session_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Série introuvable ou non publiée.")
    return detail


@router.post("/events")
def post_story_event(payload: StoryEventInput):
    return record_story_event(payload)


# ============================================================
# ROUTES D'ADMINISTRATION (protégées)
# ============================================================


@router.post("/admin/auth/verify")
def admin_verify_story_email(
    payload: dict,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    email = str((payload or {}).get("email") or "").strip().lower()
    authorized = is_authorized_story_admin_email(email)
    return {"authorized": authorized, "email": email}


@router.post("/admin/import")
async def admin_import_batch(
    request: Request,
    payload: ImportBatchRequest,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > MAX_IMPORT_PAYLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Fichier trop volumineux (limite : {MAX_IMPORT_PAYLOAD_BYTES // 1_000_000} Mo).",
        )
    return import_gemini_batch(
        envelope=payload.envelope,
        dry_run=payload.dry_run,
        allow_version_upgrade=payload.allow_version_upgrade,
        imported_by=(x_koryxa_admin_email or "admin").strip(),
        is_demo=payload.is_demo,
    )


@router.get("/admin/import-batches")
def admin_list_import_batches(x_koryxa_bridge_key: str | None = Header(default=None)):
    _require_stories_admin(x_koryxa_bridge_key)
    return {"items": list_import_batches()}


@router.get("/admin/stories")
def admin_list_stories(x_koryxa_bridge_key: str | None = Header(default=None)):
    _require_stories_admin(x_koryxa_bridge_key)
    return {"items": list_admin_stories()}


@router.get("/admin/stories/{story_id}")
def admin_get_story(story_id: str, x_koryxa_bridge_key: str | None = Header(default=None)):
    _require_stories_admin(x_koryxa_bridge_key)
    detail = get_admin_story_detail(story_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Histoire introuvable.")
    return detail


@router.patch("/admin/stories/{story_id}")
def admin_update_story(
    story_id: str,
    payload: StoryUpdateAdminSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    updated = update_story_content_admin(story_id, payload.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail="Histoire introuvable.")
    return updated


@router.get("/admin/series")
def admin_list_series(
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key, x_koryxa_admin_email)
    return {"items": list_admin_series()}


@router.post("/admin/stories/create-manual")
def admin_create_manual_story(
    payload: ManualStoryCreateSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key, x_koryxa_admin_email)
    return create_manual_story_admin(
        title=payload.title,
        hook=payload.hook,
        body_text=payload.body_text,
        primary_theme=payload.primary_theme,
        primary_tone=payload.primary_tone,
        writing_style=payload.writing_style,
        setting=payload.setting,
        publish_now=payload.publish_now,
        is_series_episode=payload.is_series_episode,
        series_id=payload.series_id,
        new_series_title=payload.new_series_title,
        new_series_premise=payload.new_series_premise,
        episode_number=payload.episode_number,
        created_by=(x_koryxa_admin_email or "admin").strip(),
    )


@router.post("/admin/stories/reset")
def admin_reset_all_stories(
    payload: dict,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key, x_koryxa_admin_email)
    if not (payload or {}).get("confirm"):
        raise HTTPException(status_code=400, detail="Confirmation requise pour remettre le catalogue à zéro.")
    return reset_all_stories_admin()


@router.delete("/admin/stories/{story_id}")
def admin_delete_story(
    story_id: str,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key, x_koryxa_admin_email)
    deleted = delete_story_admin(story_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Histoire introuvable.")
    return {"deleted": True, "story_id": story_id}


@router.post("/admin/stories/bulk-status")
def admin_bulk_update_stories_status(
    payload: dict,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key, x_koryxa_admin_email)
    editorial_status = str((payload or {}).get("editorial_status") or "published").strip().lower()
    if editorial_status not in ("draft", "published", "archived"):
        raise HTTPException(status_code=400, detail="Statut éditorial invalide.")
    from_status = (payload or {}).get("from_status")
    if from_status is not None:
        from_status = str(from_status).strip().lower() or None
    include_demo = bool((payload or {}).get("include_demo", False))
    return bulk_update_stories_status(
        editorial_status=editorial_status,
        from_status=from_status,
        include_demo=include_demo,
    )


@router.patch("/admin/stories/{story_id}/status")
def admin_update_story_status(
    story_id: str,
    payload: StoryStatusUpdateSchema,
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    updated = update_story_status(story_id, payload.editorial_status)
    if not updated:
        raise HTTPException(status_code=404, detail="Histoire introuvable.")
    return updated


@router.get("/admin/analytics")
def admin_get_analytics(
    include_demo: bool = Query(default=False),
    x_koryxa_bridge_key: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    return get_analytics_dashboard(include_demo=include_demo)


@router.post("/admin/generation-jobs")
def admin_create_generation_job(
    payload: GenerationJobRequest,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    return run_generation_job(payload, created_by=(x_koryxa_admin_email or "admin").strip())


@router.get("/admin/generation-jobs")
def admin_list_generation_jobs(x_koryxa_bridge_key: str | None = Header(default=None)):
    _require_stories_admin(x_koryxa_bridge_key)
    return {"items": list_generation_jobs()}


@router.get("/admin/generation-providers")
def admin_generation_providers_status(x_koryxa_bridge_key: str | None = Header(default=None)):
    _require_stories_admin(x_koryxa_bridge_key)
    return get_llm_providers_status()


@router.post("/admin/stories/{story_id}/spice-up")
def admin_spice_up_story(
    story_id: str,
    payload: SpiceUpStoryRequest,
    x_koryxa_bridge_key: str | None = Header(default=None),
    x_koryxa_admin_email: str | None = Header(default=None),
):
    _require_stories_admin(x_koryxa_bridge_key)
    return spice_up_existing_story(
        story_id=story_id,
        request=payload,
        created_by=(x_koryxa_admin_email or "admin").strip(),
    )


# IMPORTANT : la route dynamique /{story_id} reste en dernier pour ne pas capturer /series, /discover, /admin...
@router.get("/{story_id}")
def get_public_story_by_id(story_id: str):
    detail = get_published_story_detail(story_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Histoire introuvable ou non publiée.")
    return detail
