from __future__ import annotations

from collections import deque
from datetime import datetime, timezone
from pathlib import Path
import json
import threading
import time
from typing import Any

from fastapi import HTTPException, status

from app.schemas.stories import StoryEventInput
from app.services.stories_repository import _connect, init_stories_db

_RATE_LOCK = threading.Lock()
_SESSION_BUCKETS: dict[str, deque[float]] = {}
MAX_EVENTS_PER_MINUTE = 120

UNFINISHED_ESTIMATION_RULE = (
    "Une lecture commencée (reading_started) sans événement reading_completed "
    "est comptée comme non terminée à date ; l'absence de fin de lecture ne prouve pas un abandon."
)


def _check_rate_limit(session_id: str) -> None:
    now = time.monotonic()
    with _RATE_LOCK:
        bucket = _SESSION_BUCKETS.setdefault(session_id, deque())
        while bucket and now - bucket[0] > 60.0:
            bucket.popleft()
        if len(bucket) >= MAX_EVENTS_PER_MINUTE:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Trop d'événements envoyés pour cette session.",
            )
        bucket.append(now)


def record_story_event(
    event: StoryEventInput,
    user_ref: str | None = None,
    enforce_rate_limit: bool = True,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_stories_db(db_path)
    if enforce_rate_limit:
        _check_rate_limit(event.session_id)

    now_iso = datetime.now(timezone.utc).isoformat()
    conn = _connect(db_path)
    try:
        # Vérification que story_id / series_id existent s'ils sont renseignés
        story_row = None
        if event.story_id:
            story_row = conn.execute(
                "SELECT id, series_id, episode_number FROM stories WHERE id = ?",
                (event.story_id,),
            ).fetchone()
            if not story_row:
                raise HTTPException(status_code=404, detail="Histoire introuvable pour cet événement")

        cur = conn.execute(
            """
            INSERT OR IGNORE INTO story_events (
                event_id, event_name, occurred_at, session_id, user_ref,
                story_id, series_id, navigation_source, suggestion_slot,
                recommendation_version, progress_milestone, active_reading_seconds,
                is_admin_traffic, metadata_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event.event_id,
                event.event_name,
                event.timestamp,
                event.session_id,
                user_ref,
                event.story_id,
                event.series_id or (story_row["series_id"] if story_row else None),
                event.navigation_source,
                event.suggestion_slot,
                event.recommendation_version,
                event.progress_milestone,
                event.active_reading_seconds,
                1 if event.is_admin_traffic else 0,
                json.dumps(event.metadata, ensure_ascii=False),
                now_iso,
            ),
        )
        deduplicated = cur.rowcount == 0

        # Mise à jour de l'historique de lecture (uniquement hors trafic admin)
        if not deduplicated and not event.is_admin_traffic and story_row is not None:
            if event.event_name in {
                "reading_started",
                "reading_progress",
                "reading_completed",
                "active_reading_heartbeat",
            }:
                existing = conn.execute(
                    "SELECT * FROM story_reading_history WHERE session_id = ? AND story_id = ?",
                    (event.session_id, event.story_id),
                ).fetchone()
                pct = event.progress_milestone or (100 if event.event_name == "reading_completed" else 0)
                add_sec = event.active_reading_seconds or 0
                blk_idx = event.last_block_index or 0
                is_done = 1 if event.event_name == "reading_completed" else 0

                if existing:
                    new_pct = max(int(existing["max_progress_pct"]), pct)
                    new_done = 1 if (existing["completed"] or is_done) else 0
                    new_sec = int(existing["active_reading_seconds"]) + add_sec
                    new_blk = max(int(existing["last_block_index"]), blk_idx)
                    completed_at = existing["completed_at"] or (now_iso if new_done else None)
                    conn.execute(
                        """
                        UPDATE story_reading_history
                        SET max_progress_pct = ?, completed = ?, active_reading_seconds = ?,
                            last_block_index = ?, completed_at = ?, last_read_at = ?
                        WHERE session_id = ? AND story_id = ?
                        """,
                        (new_pct, new_done, new_sec, new_blk, completed_at, now_iso, event.session_id, event.story_id),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO story_reading_history (
                            session_id, story_id, series_id, episode_number,
                            max_progress_pct, completed, active_reading_seconds,
                            last_block_index, started_at, completed_at, last_read_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            event.session_id,
                            event.story_id,
                            story_row["series_id"],
                            story_row["episode_number"],
                            pct,
                            is_done,
                            add_sec,
                            blk_idx,
                            now_iso,
                            now_iso if is_done else None,
                            now_iso,
                        ),
                    )
        conn.commit()
    finally:
        conn.close()

    # Persister l'événement dans Supabase en production (pour survivre aux redéploiements Render)
    if not deduplicated:
        try:
            from app.services.stories_supabase_sync import is_supabase_stories_enabled, _get_client

            if is_supabase_stories_enabled():
                _get_client().table("story_events").upsert(
                    {
                        "event_id": event.event_id,
                        "event_name": event.event_name,
                        "occurred_at": event.timestamp,
                        "session_id": event.session_id,
                        "user_ref": user_ref,
                        "story_id": event.story_id,
                        "series_id": event.series_id or (story_row["series_id"] if story_row else None),
                        "navigation_source": event.navigation_source,
                        "suggestion_slot": event.suggestion_slot,
                        "recommendation_version": event.recommendation_version,
                        "progress_milestone": event.progress_milestone,
                        "active_reading_seconds": event.active_reading_seconds,
                        "is_admin_traffic": bool(event.is_admin_traffic),
                        "metadata": event.metadata,
                        "created_at": now_iso,
                    },
                    on_conflict="event_id",
                ).execute()
        except Exception:
            pass

    return {"accepted": True, "deduplicated": deduplicated, "event_id": event.event_id}


def _safe_rate(num: int, den: int) -> dict[str, Any]:
    return {
        "numerator": num,
        "denominator": den,
        "rate": round((num / den) * 100, 1) if den > 0 else None,
    }


def _length_bucket(minutes: int) -> str:
    if minutes <= 2:
        return "short"
    if minutes <= 5:
        return "medium"
    return "long"


def get_analytics_dashboard(include_demo: bool = False, db_path: Path | None = None) -> dict[str, Any]:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        demo_filter = "" if include_demo else "AND COALESCE(s.is_demo, 0) = 0"
        stories = conn.execute(
            f"SELECT id, title, primary_theme, narrative_format, reading_time_minutes, editorial_status, is_demo FROM stories s WHERE 1=1 {demo_filter}"
        ).fetchall()
        allowed_story_ids = {s["id"] for s in stories}

        events = conn.execute(
            "SELECT * FROM story_events WHERE is_admin_traffic = 0"
        ).fetchall()
        # Filtrer les événements liés à des histoires démo si include_demo=False
        filtered_events = [
            e for e in events
            if (e["story_id"] is None or e["story_id"] in allowed_story_ids)
        ]
    finally:
        conn.close()

    sessions = {e["session_id"] for e in filtered_events}
    sessions_days: dict[str, set[str]] = {}
    for e in filtered_events:
        day = str(e["occurred_at"])[:10]
        sessions_days.setdefault(e["session_id"], set()).add(day)
    returning_sessions = sum(1 for days in sessions_days.values() if len(days) >= 2)

    opens = sum(1 for e in filtered_events if e["event_name"] == "story_clicked")
    starts = sum(1 for e in filtered_events if e["event_name"] == "reading_started")
    completions = sum(1 for e in filtered_events if e["event_name"] == "reading_completed")
    active_seconds = sum(int(e["active_reading_seconds"] or 0) for e in filtered_events)
    shares_initiated = sum(1 for e in filtered_events if e["event_name"] == "share_initiated")
    links_copied = sum(1 for e in filtered_events if e["event_name"] == "link_copied")
    suggestion_clicks = sum(1 for e in filtered_events if e["event_name"] == "suggestion_opened")
    next_episode_clicks = sum(1 for e in filtered_events if e["event_name"] == "next_episode_clicked")
    next_episode_requests = sum(1 for e in filtered_events if e["event_name"] == "next_episode_requested")
    likes = sum(1 for e in filtered_events if e["event_name"] == "story_liked")
    dislikes = sum(1 for e in filtered_events if e["event_name"] == "story_disliked")
    app_installations = len({str(e["session_id"]) for e in filtered_events if e["event_name"] == "app_installed" and e.get("session_id")})
    free_course_clicks = sum(1 for e in filtered_events if e["event_name"] == "free_course_clicked")
    free_course_starts = sum(1 for e in filtered_events if e["event_name"] == "free_course_started")

    # Entonnoir de progression (paliers 25 / 50 / 75 / 100 %)
    funnel_p25 = sum(1 for e in filtered_events if e["event_name"] == "reading_progress" and int(e["progress_milestone"] or 0) == 25)
    funnel_p50 = sum(1 for e in filtered_events if e["event_name"] == "reading_progress" and int(e["progress_milestone"] or 0) == 50)
    funnel_p75 = sum(1 for e in filtered_events if e["event_name"] == "reading_progress" and int(e["progress_milestone"] or 0) == 75)

    # Sources de trafic sur reading_started
    by_source_counts: dict[str, int] = {}
    for e in filtered_events:
        if e["event_name"] == "reading_started":
            src = str(e["navigation_source"] or "direct").strip() or "direct"
            by_source_counts[src] = by_source_counts.get(src, 0) + 1

    # Abonnés Push actifs (Supabase)
    push_subscribers_active: int | None = None
    try:
        from app.database import get_service_supabase
        sub_res = get_service_supabase().table("push_subscriptions").select("id", count="exact").eq("is_active", True).execute()
        push_subscribers_active = int(sub_res.count) if sub_res.count is not None else len(sub_res.data or [])
    except Exception:
        push_subscribers_active = None

    by_story: dict[str, dict[str, Any]] = {
        s["id"]: {
            "story_id": s["id"],
            "title": s["title"],
            "primary_theme": s["primary_theme"],
            "narrative_format": s["narrative_format"],
            "length_bucket": _length_bucket(int(s["reading_time_minutes"] or 1)),
            "editorial_status": s["editorial_status"],
            "is_demo": bool(s["is_demo"]),
            "opens": 0,
            "starts": 0,
            "completions": 0,
            "active_reading_seconds": 0,
            "likes": 0,
            "dislikes": 0,
            "next_episode_requests": 0,
            "shares_initiated": 0,
            "links_copied": 0,
            "free_course_clicks": 0,
        }
        for s in stories
    }

    for e in filtered_events:
        sid = e["story_id"]
        if not sid or sid not in by_story:
            continue
        row = by_story[sid]
        name = e["event_name"]
        if name == "story_clicked":
            row["opens"] += 1
        elif name == "reading_started":
            row["starts"] += 1
        elif name == "reading_completed":
            row["completions"] += 1
        elif name == "story_liked":
            row["likes"] += 1
        elif name == "story_disliked":
            row["dislikes"] += 1
        elif name == "next_episode_requested":
            row["next_episode_requests"] += 1
        elif name == "share_initiated":
            row["shares_initiated"] += 1
        elif name == "link_copied":
            row["links_copied"] += 1
        elif name == "free_course_clicked":
            row["free_course_clicks"] += 1
        row["active_reading_seconds"] += int(e["active_reading_seconds"] or 0)

    story_rows = []
    by_theme: dict[str, dict[str, int]] = {}
    by_format: dict[str, dict[str, int]] = {}
    by_length: dict[str, dict[str, int]] = {}

    for row in by_story.values():
        # Les ouvertures directes via WhatsApp déclenchent reading_started sans story_clicked
        row["opens"] = max(row["opens"], row["starts"])
        row["completion_rate"] = _safe_rate(row["completions"], row["starts"])
        row["avg_reading_seconds"] = round(row["active_reading_seconds"] / row["starts"], 1) if row["starts"] > 0 else None
        story_rows.append(row)

        for agg_map, key in [
            (by_theme, row["primary_theme"]),
            (by_format, row["narrative_format"]),
            (by_length, row["length_bucket"]),
        ]:
            bucket = agg_map.setdefault(key, {"starts": 0, "completions": 0, "shares_initiated": 0, "stories_count": 0})
            bucket["stories_count"] += 1
            bucket["starts"] += row["starts"]
            bucket["completions"] += row["completions"]
            bucket["shares_initiated"] += row["shares_initiated"]

    def _format_breakdown(agg: dict[str, dict[str, int]]) -> list[dict[str, Any]]:
        return [
            {
                "key": k,
                "stories_count": v["stories_count"],
                "starts": v["starts"],
                "completions": v["completions"],
                "shares_initiated": v["shares_initiated"],
                "completion_rate": _safe_rate(v["completions"], v["starts"]),
            }
            for k, v in sorted(agg.items())
        ]

    return {
        "include_demo": include_demo,
        "definitions": {
            "sessions": "Nombre de session_id distincts hors trafic d'administration.",
            "returning_sessions": "Sessions actives sur au moins 2 jours calendaires distincts.",
            "share_initiated": "Clic sur le bouton de partage WhatsApp (partage initié, non garanti envoyé).",
            "unfinished_reads_rule": UNFINISHED_ESTIMATION_RULE,
            "missing_vs_zero": "Un taux vaut null lorsque son dénominateur est 0 (donnée absente).",
        },
        "summary": {
            "sessions_count": len(sessions),
            "returning_sessions_count": returning_sessions,
            "stories_opened": max(opens, starts),
            "readings_started": starts,
            "readings_completed": completions,
            "completion_rate": _safe_rate(completions, starts),
            "active_reading_seconds_total": active_seconds,
            "avg_active_reading_seconds": round(active_seconds / starts, 1) if starts > 0 else None,
            "likes": likes,
            "dislikes": dislikes,
            "like_rate": _safe_rate(likes, likes + dislikes),
            "next_episode_requests": next_episode_requests,
            "next_episode_clicks": next_episode_clicks,
            "push_subscribers_active": push_subscribers_active,
            "app_installations": app_installations,
            "shares_initiated": shares_initiated,
            "links_copied": links_copied,
            "suggestion_clicks": suggestion_clicks,
            "free_course_clicks": free_course_clicks,
            "free_course_starts": free_course_starts,
            "free_course_click_rate": _safe_rate(free_course_clicks, starts),
        },
        "funnel": {
            "started": starts,
            "p25": funnel_p25,
            "p50": funnel_p50,
            "p75": funnel_p75,
            "completed": completions,
        },
        "by_source": [
            {"source": k, "starts": v}
            for k, v in sorted(by_source_counts.items(), key=lambda item: item[1], reverse=True)
        ],
        "by_story": sorted(story_rows, key=lambda r: (r["starts"], r["opens"]), reverse=True),
        "by_theme": _format_breakdown(by_theme),
        "by_format": _format_breakdown(by_format),
        "by_length": _format_breakdown(by_length),
    }
