from __future__ import annotations

from datetime import datetime, timedelta, timezone
import json
import logging
import random
from typing import Any

from fastapi import HTTPException, status

from app.config import settings
from app.database import get_service_supabase

logger = logging.getLogger(__name__)

COACH_MESSAGES: dict[str, list[dict[str, str]]] = {
    "morning": [
        {
            "title": "Bonjour ! ☀️ Comment tu vas ?",
            "body": "10 minutes de pratique sur KORYXA ce matin pour démarrer la journée en force 💪",
            "url": "/dashboard",
        },
        {
            "title": "Coucou ! 🌅 Bien dormi ?",
            "body": "Ton futur toi te remerciera : viens faire un petit exercice Data & IA aujourd'hui.",
            "url": "/dashboard",
        },
        {
            "title": "Salut champion(ne) ! ☕",
            "body": "Comment tu te sens aujourd'hui ? Un petit pas de plus vers ton certificat KORYXA !",
            "url": "/dashboard",
        },
    ],
    "afternoon": [
        {
            "title": "Ta formation t'attend 👀",
            "body": "Tu as avancé sur tes cours aujourd'hui ? 1 module = un grand pas pour ta carrière !",
            "url": "/dashboard",
        },
        {
            "title": "Petit coucou de ton Coach KORYXA 🎯",
            "body": "Même 10 minutes comptent. Reviens continuer ton parcours maintenant !",
            "url": "/dashboard",
        },
        {
            "title": "On ne lâche rien 🔥",
            "body": "Les meilleurs profils Data pratiquent un peu chaque jour. À toi de jouer !",
            "url": "/dashboard",
        },
    ],
    "reengage": [
        {
            "title": "Tu nous manques sur KORYXA 🥺",
            "body": "Ça fait quelques jours qu'on ne t'a pas vu… Tout va bien ? Reviens faire juste 5 minutes !",
            "url": "/dashboard",
        },
        {
            "title": "Coucou ! Tes données s'ennuient sans toi 📊",
            "body": "Reprends exactement là où tu t'es arrêté(e), en 1 clic.",
            "url": "/dashboard",
        },
    ],
    "evening": [
        {
            "title": "Bonne nuit 🌙✨",
            "body": "Repose-toi bien ! On remet ça demain sur KORYXA pour continuer à progresser.",
            "url": "/dashboard",
        },
        {
            "title": "Douce soirée et bonne nuit 🌌",
            "body": "Bravo pour ton engagement aujourd'hui. Demain, nouvelle victoire sur KORYXA !",
            "url": "/dashboard",
        },
    ],
    "share": [
        {
            "title": "Tu kiffes KORYXA ? Parle-en autour de toi 🚀",
            "body": "Partage la formation gratuite Data & Python à un ami ou collègue aujourd'hui !",
            "url": "/formation-gratuite",
        },
        {
            "title": "Aide un proche à monter en compétence 💡",
            "body": "Invite un ami à tester gratuitement KORYXA Formation (0 FCFA, sans CB).",
            "url": "/formation-gratuite",
        },
    ],
}

ALLOWED_SLOTS_BY_MODE: dict[str, set[str]] = {
    "duolingo": {"morning", "afternoon", "evening", "reengage", "share"},
    "balanced": {"afternoon", "reengage", "share"},
    "off": set(),
}


def is_push_configured() -> bool:
    return bool(settings.VAPID_PUBLIC_KEY.strip() and settings.VAPID_PRIVATE_KEY.strip())


def send_web_push(
    subscription: dict[str, Any],
    title: str,
    body: str,
    url: str = "/dashboard",
    tag: str = "koryxa-coach",
) -> tuple[bool, bool]:
    """
    Envoie une notification Web Push.
    Retourne (sent_ok, should_deactivate_endpoint).
    """
    if not is_push_configured():
        logger.warning("VAPID keys missing — skipping push send")
        return False, False

    try:
        from pywebpush import WebPushException, webpush
    except ImportError:
        logger.error("pywebpush is not installed")
        return False, False

    payload = json.dumps(
        {
            "title": title,
            "body": body,
            "url": url,
            "tag": tag,
            "icon": "/icons/icon-192.png",
            "badge": "/icons/icon-192.png",
        },
        ensure_ascii=False,
    )

    sub_info = {
        "endpoint": subscription["endpoint"],
        "keys": {
            "p256dh": subscription["p256dh"],
            "auth": subscription["auth"],
        },
    }

    try:
        webpush(
            subscription_info=sub_info,
            data=payload,
            vapid_private_key=settings.VAPID_PRIVATE_KEY.strip(),
            vapid_claims={"sub": settings.VAPID_SUBJECT.strip() or "mailto:contact@koryxa.fr"},
            ttl=3600,
        )
        return True, False
    except WebPushException as exc:
        status_code = getattr(getattr(exc, "response", None), "status_code", None)
        if status_code in {404, 410}:
            return False, True
        logger.warning("WebPushException (%s) for endpoint: %s", status_code, exc)
        return False, False
    except Exception as exc:
        logger.warning("Unexpected webpush error: %s", exc)
        return False, False


def upsert_subscription(
    endpoint: str,
    p256dh: str,
    auth: str,
    mode: str = "duolingo",
    timezone_offset_minutes: int = 0,
    user_email: str | None = None,
    clerk_user_id: str | None = None,
    send_welcome: bool = True,
) -> dict[str, Any]:
    db = get_service_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()
    clean_mode = mode if mode in ALLOWED_SLOTS_BY_MODE else "duolingo"

    payload = {
        "endpoint": endpoint.strip(),
        "p256dh": p256dh.strip(),
        "auth": auth.strip(),
        "mode": clean_mode,
        "timezone_offset_minutes": int(timezone_offset_minutes),
        "user_email": user_email.strip().lower() if user_email else None,
        "clerk_user_id": clerk_user_id.strip() if clerk_user_id else None,
        "is_active": clean_mode != "off",
        "last_seen_at": now_iso,
    }

    res = (
        db.table("push_subscriptions")
        .upsert(payload, on_conflict="endpoint")
        .execute()
    )
    row = (res.data or [payload])[0]

    welcome_sent = False
    if send_welcome and clean_mode != "off" and is_push_configured():
        welcome_sent, _ = send_web_push(
            row,
            title="Coach KORYXA activé 🔔🔥",
            body="Coucou ! Je vais t'aider à garder le rythme avec des rappels sympas (Bonjour, cours, bonne nuit).",
            url="/dashboard",
            tag="koryxa-welcome",
        )

    return {"success": True, "mode": clean_mode, "welcome_sent": welcome_sent}


def deactivate_subscription(endpoint: str) -> dict[str, Any]:
    db = get_service_supabase()
    db.table("push_subscriptions").update({"is_active": False, "mode": "off"}).eq("endpoint", endpoint.strip()).execute()
    return {"success": True}


def send_test_notification(endpoint: str) -> dict[str, Any]:
    if not is_push_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Les clés VAPID ne sont pas encore configurées sur le serveur.",
        )
    db = get_service_supabase()
    res = db.table("push_subscriptions").select("*").eq("endpoint", endpoint.strip()).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Abonnement notification introuvable")
    sub = res.data[0]
    sent, expired = send_web_push(
        sub,
        title="Coucou de KORYXA ! 👋🔥",
        body="Tes notifications fonctionnent parfaitement ! Prêt(e) à avancer sur ta formation aujourd'hui ?",
        url="/dashboard",
        tag="koryxa-test",
    )
    if expired:
        deactivate_subscription(endpoint)
        raise HTTPException(status_code=410, detail="Abonnement expiré, réactive les notifications.")
    if not sent:
        raise HTTPException(status_code=502, detail="Impossible d'envoyer la notification test.")
    return {"success": True, "sent": True}


def pick_message(slot: str, day_seed: int | None = None) -> dict[str, str]:
    choices = COACH_MESSAGES.get(slot) or COACH_MESSAGES["afternoon"]
    if day_seed is not None:
        return choices[day_seed % len(choices)]
    return random.choice(choices)


def dispatch_coach_notifications(slot: str = "afternoon") -> dict[str, Any]:
    if slot not in COACH_MESSAGES:
        raise HTTPException(status_code=400, detail=f"Slot inconnu : {slot}")
    if not is_push_configured():
        return {"success": False, "reason": "vapid_not_configured", "sent": 0, "deactivated": 0}

    db = get_service_supabase()
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    inactivity_cutoff = (now - timedelta(days=2)).isoformat()

    subs_res = db.table("push_subscriptions").select("*").eq("is_active", True).execute()
    subs = subs_res.data or []

    sent_count = 0
    deactivated_count = 0
    skipped_count = 0
    day_seed = now.timetuple().tm_yday

    for sub in subs:
        mode = sub.get("mode") or "duolingo"
        allowed_slots = ALLOWED_SLOTS_BY_MODE.get(mode, set())

        effective_slot = slot
        # Si l'utilisateur est inactif depuis > 2 jours sur le créneau afternoon, on passe en relance douce
        last_seen = str(sub.get("last_seen_at") or "")
        if slot == "afternoon" and last_seen and last_seen < inactivity_cutoff:
            effective_slot = "reengage"

        if effective_slot not in allowed_slots:
            skipped_count += 1
            continue

        msg = pick_message(effective_slot, day_seed=day_seed)
        sent, expired = send_web_push(
            sub,
            title=msg["title"],
            body=msg["body"],
            url=msg["url"],
            tag=f"koryxa-{effective_slot}",
        )

        if sent:
            sent_count += 1
            db.table("push_subscriptions").update({"last_notified_at": now_iso}).eq("id", sub["id"]).execute()
        elif expired:
            deactivated_count += 1
            db.table("push_subscriptions").update({"is_active": False}).eq("id", sub["id"]).execute()

    return {
        "success": True,
        "slot": slot,
        "total_active": len(subs),
        "sent": sent_count,
        "skipped": skipped_count,
        "deactivated": deactivated_count,
    }


def broadcast_custom_notification(title: str, body: str, url: str = "/") -> dict[str, Any]:
    if not is_push_configured():
        raise HTTPException(status_code=503, detail="Clés VAPID non configurées")
    db = get_service_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()
    subs_res = db.table("push_subscriptions").select("*").eq("is_active", True).execute()
    subs = subs_res.data or []

    sent_count = 0
    deactivated_count = 0
    for sub in subs:
        sent, expired = send_web_push(sub, title=title, body=body, url=url, tag="koryxa-broadcast")
        if sent:
            sent_count += 1
            db.table("push_subscriptions").update({"last_notified_at": now_iso}).eq("id", sub["id"]).execute()
        elif expired:
            deactivated_count += 1
            db.table("push_subscriptions").update({"is_active": False}).eq("id", sub["id"]).execute()

    return {"success": True, "sent": sent_count, "deactivated": deactivated_count, "total": len(subs)}
