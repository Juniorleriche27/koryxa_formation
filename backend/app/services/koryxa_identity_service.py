from __future__ import annotations

import logging
import secrets
from types import SimpleNamespace
from typing import Any

from fastapi import HTTPException, status

from app.database import get_service_supabase

logger = logging.getLogger(__name__)


def _profile_by_identity_id(identity_user_id: str) -> dict[str, Any] | None:
    try:
        client = get_service_supabase()
        result = (
            client.table("profiles")
            .select("id,email,full_name,koryxa_identity_user_id,auth_provider")
            .eq("koryxa_identity_user_id", identity_user_id)
            .limit(1)
            .execute()
        )
        return (result.data or [None])[0]
    except Exception as exc:
        logger.warning("Lookup profile by identity_id failed: %s", exc)
        return None


def _profile_by_email(email: str) -> dict[str, Any] | None:
    try:
        client = get_service_supabase()
        result = (
            client.table("profiles")
            .select("id,email,full_name,koryxa_identity_user_id,auth_provider")
            .eq("email", email)
            .limit(1)
            .execute()
        )
        found = (result.data or [None])[0]
        if found:
            return found
        # Recherche insensible à la casse pour les comptes créés avant normalisation
        ci_result = (
            client.table("profiles")
            .select("id,email,full_name,koryxa_identity_user_id,auth_provider")
            .ilike("email", email)
            .limit(1)
            .execute()
        )
        return (ci_result.data or [None])[0]
    except Exception as exc:
        logger.warning("Lookup profile by email failed: %s", exc)
        return None


def _is_synthetic_identity_id(identity_user_id: str | None) -> bool:
    raw = (identity_user_id or "").strip().lower()
    return not raw or raw.startswith("email:") or "@" in raw


def _link_profile(
    profile_id: str,
    identity_user_id: str,
    name: str,
    email: str,
    existing_profile: dict[str, Any] | None = None,
) -> dict[str, Any]:
    existing_name = str((existing_profile or {}).get("full_name") or "").strip()
    existing_identity = str((existing_profile or {}).get("koryxa_identity_user_id") or "").strip()

    # Ne jamais écraser un vrai nom complet par une adresse email
    if existing_name and "@" not in existing_name and (not name or "@" in name):
        safe_name = existing_name
    else:
        safe_name = name or existing_name or "Apprenant KORYXA"

    # Ne jamais écraser un vrai identifiant Clerk existant par un identifiant invité email:...
    if _is_synthetic_identity_id(identity_user_id) and existing_identity and not _is_synthetic_identity_id(existing_identity):
        effective_identity = existing_identity
    else:
        effective_identity = identity_user_id

    payload = {
        "full_name": safe_name,
        "email": email,
        "koryxa_identity_user_id": effective_identity,
        "auth_provider": "koryxa_identity",
    }
    try:
        client = get_service_supabase()
        result = client.table("profiles").update(payload).eq("id", profile_id).execute()
        return (result.data or [{"id": profile_id, **payload}])[0]
    except Exception as exc:
        logger.warning("Primary profile link update failed, trying fallback: %s", exc)
        try:
            client = get_service_supabase()
            fallback = (
                client.table("profiles")
                .update({"full_name": safe_name, "email": email})
                .eq("id", profile_id)
                .execute()
            )
            return (fallback.data or [{"id": profile_id, "full_name": safe_name, "email": email}])[0]
        except Exception as fallback_exc:
            logger.warning("Fallback profile link update failed: %s", fallback_exc)
            return {"id": profile_id, "full_name": safe_name, "email": email}


def get_or_create_identity_profile(identity_user_id: str, email: str, name: str | None = None) -> dict[str, Any]:
    normalized_email = email.strip().lower()
    normalized_name = (name or "").strip() or normalized_email
    if not identity_user_id or not normalized_email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Identité KORYXA incomplète")

    existing = _profile_by_identity_id(identity_user_id)
    if existing:
        return _link_profile(str(existing["id"]), identity_user_id, normalized_name, normalized_email, existing)

    existing = _profile_by_email(normalized_email)
    if existing:
        return _link_profile(str(existing["id"]), identity_user_id, normalized_name, normalized_email, existing)

    try:
        client = get_service_supabase()
        created = client.auth.admin.create_user(
            {
                "email": normalized_email,
                "password": secrets.token_urlsafe(48),
                "email_confirm": True,
                "user_metadata": {
                    "full_name": normalized_name,
                    "koryxa_identity_user_id": identity_user_id,
                    "auth_provider": "koryxa_identity",
                },
            }
        )
        user = created.user
    except Exception as exc:
        logger.warning("Supabase admin create_user failed for %s: %s", normalized_email, exc)
        existing = _profile_by_email(normalized_email)
        if existing:
            return _link_profile(str(existing["id"]), identity_user_id, normalized_name, normalized_email)
        raise HTTPException(status_code=502, detail="Impossible de créer le profil apprenant KORYXA") from exc

    if not user:
        raise HTTPException(status_code=502, detail="Profil apprenant KORYXA non créé")

    profile = _profile_by_email(normalized_email)
    if not profile:
        try:
            inserted = (
                client.table("profiles")
                .upsert(
                    {"id": str(user.id), "email": normalized_email, "full_name": normalized_name},
                    on_conflict="id",
                )
                .execute()
            )
            profile = (inserted.data or [None])[0]
        except Exception as insert_exc:
            logger.warning("Defensive profile upsert failed for %s: %s", normalized_email, insert_exc)
            profile = {"id": str(user.id), "email": normalized_email, "full_name": normalized_name}

    if not profile:
        profile = {"id": str(user.id), "email": normalized_email, "full_name": normalized_name}

    return _link_profile(str(profile["id"]), identity_user_id, normalized_name, normalized_email)


def profile_as_user(profile: dict[str, Any]):
    return SimpleNamespace(
        id=str(profile["id"]),
        email=profile.get("email") or "",
        user_metadata={"full_name": profile.get("full_name") or "Apprenant KORYXA"},
    )
