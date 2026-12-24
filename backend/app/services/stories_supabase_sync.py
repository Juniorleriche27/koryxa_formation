from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from app.config import settings

logger = logging.getLogger("koryxa.stories.supabase_sync")

_HYDRATED_PATHS: set[str] = set()


def is_supabase_stories_enabled() -> bool:
    return (settings.STORIES_STORAGE_BACKEND or "sqlite").strip().lower() == "supabase"


def _get_client():
    from app.database import get_service_supabase
    return get_service_supabase()


def _fetch_all_rows(client: Any, table: str, page_size: int = 1000) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    start = 0
    while True:
        res = client.table(table).select("*").range(start, start + page_size - 1).execute()
        batch = res.data or []
        rows.extend(batch)
        if len(batch) < page_size:
            break
        start += page_size
    return rows


def _jdump(val: Any) -> str:
    if isinstance(val, str):
        return val
    return json.dumps(val if val is not None else [], ensure_ascii=False)


def _jload(val: Any, default: Any) -> Any:
    if val is None:
        return default
    if isinstance(val, (dict, list)):
        return val
    try:
        return json.loads(val)
    except Exception:
        return default


def ensure_hydrated_from_supabase(conn_factory: Any, db_path: Path | None = None, force: bool = False) -> dict[str, Any]:
    """
    Lorsque STORIES_STORAGE_BACKEND=supabase (production Render), hydrate le moteur SQLite local
    au démarrage depuis les tables Supabase persistantes.
    """
    if not is_supabase_stories_enabled():
        return {"hydrated": False, "reason": "sqlite_mode"}

    key = str(db_path or settings.STORIES_SQLITE_PATH)
    if not force and key in _HYDRATED_PATHS:
        return {"hydrated": True, "cached": True}

    try:
        client = _get_client()
        series_rows = _fetch_all_rows(client, "story_series")
        stories_rows = _fetch_all_rows(client, "stories")
        chars_rows = _fetch_all_rows(client, "story_characters")
        blocks_rows = _fetch_all_rows(client, "story_blocks")
        meta_rows = _fetch_all_rows(client, "story_internal_metadata")
        jobs_rows = _fetch_all_rows(client, "story_generation_jobs")
        try:
            events_rows = _fetch_all_rows(client, "story_events")
        except Exception:
            events_rows = []
    except Exception as exc:
        logger.warning("Hydratation Supabase Histoires impossible (tables non migrées ou réseau) : %s", exc)
        return {"hydrated": False, "error": str(exc)}

    conn = conn_factory(db_path)
    try:
        with conn:
            for r in series_rows:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO story_series (
                        id, title, premise, setting, characters_json,
                        relationship_notes_internal, continuity_facts_internal,
                        episode_outline_json, editorial_status, is_demo, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["id"],
                        r["title"],
                        r.get("premise") or "",
                        r.get("setting") or "",
                        _jdump(r.get("characters")),
                        _jdump(r.get("relationship_notes_internal")),
                        _jdump(r.get("continuity_facts_internal")),
                        _jdump(r.get("episode_outline")),
                        r.get("editorial_status") or "draft",
                        1 if r.get("is_demo") else 0,
                        r.get("created_at") or "",
                        r.get("updated_at") or "",
                    ),
                )

            for r in stories_rows:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO stories (
                        id, version, language, title, hook, story_type, narrative_format,
                        primary_theme, secondary_themes_json, primary_tone, humor_devices_json,
                        setting, series_id, episode_number, previous_episode_id, next_episode_id,
                        ending_type, keywords_json, content_warnings_json, editorial_status,
                        is_featured, featured_rank, word_count, reading_time_minutes,
                        content_hash, provenance_json, imported_at, published_at, is_demo,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["id"],
                        int(r.get("version") or 1),
                        r.get("language") or "fr",
                        r["title"],
                        r["hook"],
                        r["story_type"],
                        r["narrative_format"],
                        r["primary_theme"],
                        _jdump(r.get("secondary_themes")),
                        r["primary_tone"],
                        _jdump(r.get("humor_devices")),
                        r.get("setting") or "",
                        r.get("series_id"),
                        r.get("episode_number"),
                        r.get("previous_episode_id"),
                        r.get("next_episode_id"),
                        r["ending_type"],
                        _jdump(r.get("keywords")),
                        _jdump(r.get("content_warnings")),
                        r.get("editorial_status") or "draft",
                        1 if r.get("is_featured") else 0,
                        int(r.get("featured_rank") or 0),
                        int(r.get("word_count") or 0),
                        int(r.get("reading_time_minutes") or 1),
                        r.get("content_hash") or "",
                        _jdump(r.get("provenance") or {}),
                        r.get("imported_at") or "",
                        r.get("published_at"),
                        1 if r.get("is_demo") else 0,
                        r.get("created_at") or "",
                        r.get("updated_at") or "",
                    ),
                )

            for r in chars_rows:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO story_characters (id, story_id, name, role, traits_json, order_index)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["id"],
                        r["story_id"],
                        r["name"],
                        r.get("role") or "",
                        _jdump(r.get("traits")),
                        int(r.get("order_index") or 0),
                    ),
                )

            for r in blocks_rows:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO story_blocks (id, story_id, order_index, block_type, speaker_id, text)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(r["id"]),
                        r["story_id"],
                        int(r["order_index"]),
                        r["block_type"],
                        r.get("speaker_id"),
                        r["text"],
                    ),
                )

            for r in meta_rows:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO story_internal_metadata (
                        story_id, internal_summary, plot_signature, source_batch_id, similarity_warnings_json, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        r["story_id"],
                        r.get("internal_summary") or "",
                        r.get("plot_signature") or "",
                        r.get("source_batch_id"),
                        _jdump(r.get("similarity_warnings")),
                        r.get("updated_at") or "",
                    ),
                )

            for r in events_rows:
                try:
                    conn.execute(
                        """
                        INSERT OR IGNORE INTO story_events (
                            event_id, event_name, occurred_at, session_id, user_ref,
                            story_id, series_id, navigation_source, suggestion_slot,
                            recommendation_version, progress_milestone, active_reading_seconds,
                            is_admin_traffic, metadata_json, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            str(r["event_id"]),
                            r["event_name"],
                            r.get("occurred_at") or r.get("created_at") or "",
                            r["session_id"],
                            r.get("user_ref"),
                            r.get("story_id"),
                            r.get("series_id"),
                            r.get("navigation_source"),
                            r.get("suggestion_slot"),
                            r.get("recommendation_version"),
                            r.get("progress_milestone"),
                            r.get("active_reading_seconds"),
                            1 if r.get("is_admin_traffic") else 0,
                            _jdump(r.get("metadata") if "metadata" in r else r.get("metadata_json")),
                            r.get("created_at") or "",
                        ),
                    )
                except Exception:
                    pass

            for r in jobs_rows:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO story_generation_jobs (
                        id, idempotency_key, request_theme, request_tone, request_format,
                        status, provider_name, model_name, attempts, max_attempts,
                        prompt_tokens, completion_tokens, estimated_cost_usd, cost_status,
                        generated_story_id, error_message, created_by, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(r["id"]),
                        r["idempotency_key"],
                        r["request_theme"],
                        r["request_tone"],
                        r["request_format"],
                        r["status"],
                        r.get("provider_name"),
                        r.get("model_name"),
                        int(r.get("attempts") or 0),
                        int(r.get("max_attempts") or 2),
                        r.get("prompt_tokens"),
                        r.get("completion_tokens"),
                        r.get("estimated_cost_usd"),
                        r.get("cost_status") or "unknown",
                        r.get("generated_story_id"),
                        r.get("error_message"),
                        r.get("created_by"),
                        r.get("created_at") or "",
                        r.get("updated_at") or "",
                    ),
                )
    finally:
        conn.close()

    _HYDRATED_PATHS.add(key)
    return {
        "hydrated": True,
        "series": len(series_rows),
        "stories": len(stories_rows),
        "blocks": len(blocks_rows),
        "jobs": len(jobs_rows),
    }


def push_story_to_supabase(conn_factory: Any, story_id: str, db_path: Path | None = None) -> None:
    """Écrit en write-through une histoire (et ses personnages/blocs/méta internes) dans Supabase."""
    if not is_supabase_stories_enabled():
        return
    conn = conn_factory(db_path)
    try:
        story = conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone()
        if not story:
            return
        s = dict(story)
        chars = [dict(r) for r in conn.execute("SELECT * FROM story_characters WHERE story_id = ? ORDER BY order_index", (story_id,)).fetchall()]
        blocks = [dict(r) for r in conn.execute("SELECT * FROM story_blocks WHERE story_id = ? ORDER BY order_index", (story_id,)).fetchall()]
        meta = conn.execute("SELECT * FROM story_internal_metadata WHERE story_id = ?", (story_id,)).fetchone()
    finally:
        conn.close()

    try:
        client = _get_client()
        client.table("stories").upsert(
            {
                "id": s["id"],
                "version": s["version"],
                "language": s["language"],
                "title": s["title"],
                "hook": s["hook"],
                "story_type": s["story_type"],
                "narrative_format": s["narrative_format"],
                "primary_theme": s["primary_theme"],
                "secondary_themes": _jload(s["secondary_themes_json"], []),
                "primary_tone": s["primary_tone"],
                "humor_devices": _jload(s["humor_devices_json"], []),
                "setting": s["setting"],
                "series_id": s["series_id"],
                "episode_number": s["episode_number"],
                "previous_episode_id": s["previous_episode_id"],
                "next_episode_id": s["next_episode_id"],
                "ending_type": s["ending_type"],
                "keywords": _jload(s["keywords_json"], []),
                "content_warnings": _jload(s["content_warnings_json"], []),
                "editorial_status": s["editorial_status"],
                "is_featured": bool(s["is_featured"]),
                "featured_rank": s["featured_rank"],
                "word_count": s["word_count"],
                "reading_time_minutes": s["reading_time_minutes"],
                "content_hash": s["content_hash"],
                "provenance": _jload(s["provenance_json"], {}),
                "imported_at": s["imported_at"],
                "published_at": s["published_at"],
                "is_demo": bool(s["is_demo"]),
                "created_at": s["created_at"],
                "updated_at": s["updated_at"],
            }
        ).execute()

        client.table("story_characters").delete().eq("story_id", story_id).execute()
        if chars:
            client.table("story_characters").insert(
                [
                    {
                        "id": c["id"],
                        "story_id": c["story_id"],
                        "name": c["name"],
                        "role": c["role"],
                        "traits": _jload(c["traits_json"], []),
                        "order_index": c["order_index"],
                    }
                    for c in chars
                ]
            ).execute()

        client.table("story_blocks").delete().eq("story_id", story_id).execute()
        if blocks:
            client.table("story_blocks").insert(
                [
                    {
                        "id": b["id"],
                        "story_id": b["story_id"],
                        "order_index": b["order_index"],
                        "block_type": b["block_type"],
                        "speaker_id": b["speaker_id"],
                        "text": b["text"],
                    }
                    for b in blocks
                ]
            ).execute()

        if meta:
            m = dict(meta)
            client.table("story_internal_metadata").upsert(
                {
                    "story_id": m["story_id"],
                    "internal_summary": m["internal_summary"],
                    "plot_signature": m["plot_signature"],
                    "source_batch_id": m["source_batch_id"],
                    "similarity_warnings": _jload(m["similarity_warnings_json"], []),
                    "updated_at": m["updated_at"],
                }
            ).execute()
    except Exception as exc:
        logger.warning("Write-through Supabase échoué pour l'histoire %s : %s", story_id, exc)


def push_generation_job_to_supabase(job: dict[str, Any]) -> None:
    if not is_supabase_stories_enabled():
        return
    try:
        client = _get_client()
        client.table("story_generation_jobs").upsert(
            {
                "id": job["id"],
                "idempotency_key": job["idempotency_key"],
                "request_theme": job["request_theme"],
                "request_tone": job["request_tone"],
                "request_format": job["request_format"],
                "status": job["status"],
                "provider_name": job.get("provider_name"),
                "model_name": job.get("model_name"),
                "attempts": job.get("attempts") or 0,
                "max_attempts": job.get("max_attempts") or 3,
                "prompt_tokens": job.get("prompt_tokens"),
                "completion_tokens": job.get("completion_tokens"),
                "estimated_cost_usd": job.get("estimated_cost_usd"),
                "cost_status": job.get("cost_status") or "unknown",
                "generated_story_id": job.get("generated_story_id"),
                "error_message": job.get("error_message"),
                "created_by": job.get("created_by"),
                "created_at": job["created_at"],
                "updated_at": job["updated_at"],
            }
        ).execute()
    except Exception as exc:
        logger.warning("Write-through Supabase échoué pour le job %s : %s", job.get("id"), exc)
