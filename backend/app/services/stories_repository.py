from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import threading
import time
from typing import Any
import uuid

from app.config import settings

_LOCK = threading.RLock()
_PUBLIC_CACHE: dict[str, tuple[float, Any]] = {}
_CACHE_TTL_SECONDS = 30.0


def invalidate_public_stories_cache() -> None:
    with _LOCK:
        _PUBLIC_CACHE.clear()


def _cache_get(key: str) -> Any | None:
    with _LOCK:
        entry = _PUBLIC_CACHE.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if time.monotonic() > expires_at:
            _PUBLIC_CACHE.pop(key, None)
            return None
        return value


def _cache_set(key: str, value: Any) -> None:
    with _LOCK:
        _PUBLIC_CACHE[key] = (time.monotonic() + _CACHE_TTL_SECONDS, value)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_sqlite_path() -> Path:
    raw = (settings.STORIES_SQLITE_PATH or "./data/stories_local.db").strip()
    path = Path(raw)
    if not path.is_absolute():
        backend_root = Path(__file__).resolve().parents[2]
        path = (backend_root / path).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect(db_path: Path | None = None) -> sqlite3.Connection:
    target = db_path or get_sqlite_path()
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_stories_db(db_path: Path | None = None) -> None:
    with _LOCK:
        conn = _connect(db_path)
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS story_series (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    premise TEXT NOT NULL DEFAULT '',
                    setting TEXT NOT NULL DEFAULT '',
                    characters_json TEXT NOT NULL DEFAULT '[]',
                    relationship_notes_internal TEXT NOT NULL DEFAULT '[]',
                    continuity_facts_internal TEXT NOT NULL DEFAULT '[]',
                    episode_outline_json TEXT NOT NULL DEFAULT '[]',
                    editorial_status TEXT NOT NULL DEFAULT 'draft',
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS stories (
                    id TEXT PRIMARY KEY,
                    version INTEGER NOT NULL DEFAULT 1,
                    language TEXT NOT NULL DEFAULT 'fr',
                    title TEXT NOT NULL,
                    hook TEXT NOT NULL,
                    story_type TEXT NOT NULL,
                    narrative_format TEXT NOT NULL,
                    primary_theme TEXT NOT NULL,
                    secondary_themes_json TEXT NOT NULL DEFAULT '[]',
                    primary_tone TEXT NOT NULL,
                    humor_devices_json TEXT NOT NULL DEFAULT '[]',
                    setting TEXT NOT NULL DEFAULT '',
                    series_id TEXT REFERENCES story_series(id) ON DELETE SET NULL,
                    episode_number INTEGER,
                    previous_episode_id TEXT,
                    next_episode_id TEXT,
                    ending_type TEXT NOT NULL,
                    keywords_json TEXT NOT NULL DEFAULT '[]',
                    content_warnings_json TEXT NOT NULL DEFAULT '[]',
                    editorial_status TEXT NOT NULL DEFAULT 'draft',
                    is_featured INTEGER NOT NULL DEFAULT 0,
                    featured_rank INTEGER NOT NULL DEFAULT 0,
                    word_count INTEGER NOT NULL DEFAULT 0,
                    reading_time_minutes INTEGER NOT NULL DEFAULT 1,
                    content_hash TEXT NOT NULL,
                    provenance_json TEXT NOT NULL DEFAULT '{}',
                    imported_at TEXT NOT NULL,
                    published_at TEXT,
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS story_characters (
                    story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
                    id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    role TEXT NOT NULL DEFAULT '',
                    traits_json TEXT NOT NULL DEFAULT '[]',
                    order_index INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (story_id, id)
                );

                CREATE TABLE IF NOT EXISTS story_blocks (
                    id TEXT PRIMARY KEY,
                    story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
                    order_index INTEGER NOT NULL,
                    block_type TEXT NOT NULL,
                    speaker_id TEXT,
                    text TEXT NOT NULL,
                    UNIQUE (story_id, order_index)
                );

                CREATE TABLE IF NOT EXISTS story_internal_metadata (
                    story_id TEXT PRIMARY KEY REFERENCES stories(id) ON DELETE CASCADE,
                    internal_summary TEXT NOT NULL DEFAULT '',
                    plot_signature TEXT NOT NULL DEFAULT '',
                    source_batch_id TEXT,
                    similarity_warnings_json TEXT NOT NULL DEFAULT '[]',
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS story_import_batches (
                    id TEXT PRIMARY KEY,
                    batch_id TEXT NOT NULL,
                    schema_version TEXT NOT NULL,
                    status TEXT NOT NULL,
                    manifest_json TEXT NOT NULL DEFAULT '{}',
                    report_json TEXT NOT NULL DEFAULT '{}',
                    imported_by TEXT,
                    is_demo INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS story_events (
                    event_id TEXT PRIMARY KEY,
                    event_name TEXT NOT NULL,
                    occurred_at TEXT NOT NULL,
                    session_id TEXT NOT NULL,
                    user_ref TEXT,
                    story_id TEXT REFERENCES stories(id) ON DELETE SET NULL,
                    series_id TEXT REFERENCES story_series(id) ON DELETE SET NULL,
                    navigation_source TEXT NOT NULL DEFAULT 'direct',
                    suggestion_slot TEXT,
                    recommendation_version TEXT,
                    progress_milestone INTEGER,
                    active_reading_seconds INTEGER,
                    is_admin_traffic INTEGER NOT NULL DEFAULT 0,
                    metadata_json TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS story_reading_history (
                    session_id TEXT NOT NULL,
                    story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
                    series_id TEXT REFERENCES story_series(id) ON DELETE SET NULL,
                    episode_number INTEGER,
                    max_progress_pct INTEGER NOT NULL DEFAULT 0,
                    completed INTEGER NOT NULL DEFAULT 0,
                    active_reading_seconds INTEGER NOT NULL DEFAULT 0,
                    last_block_index INTEGER NOT NULL DEFAULT 0,
                    started_at TEXT NOT NULL,
                    completed_at TEXT,
                    last_read_at TEXT NOT NULL,
                    PRIMARY KEY (session_id, story_id)
                );

                CREATE TABLE IF NOT EXISTS story_generation_jobs (
                    id TEXT PRIMARY KEY,
                    idempotency_key TEXT NOT NULL UNIQUE,
                    request_theme TEXT NOT NULL,
                    request_tone TEXT NOT NULL,
                    request_format TEXT NOT NULL,
                    status TEXT NOT NULL,
                    provider_name TEXT NOT NULL DEFAULT 'disabled',
                    model_name TEXT,
                    attempts INTEGER NOT NULL DEFAULT 0,
                    max_attempts INTEGER NOT NULL DEFAULT 2,
                    prompt_tokens INTEGER,
                    completion_tokens INTEGER,
                    estimated_cost_usd REAL,
                    cost_status TEXT NOT NULL DEFAULT 'unknown',
                    generated_story_id TEXT REFERENCES stories(id) ON DELETE SET NULL,
                    error_message TEXT,
                    created_by TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_stories_public ON stories(editorial_status, is_featured, published_at);
                CREATE INDEX IF NOT EXISTS idx_stories_theme_tone ON stories(editorial_status, primary_theme, primary_tone);
                CREATE INDEX IF NOT EXISTS idx_stories_series_ep ON stories(series_id, episode_number);
                CREATE INDEX IF NOT EXISTS idx_stories_hash ON stories(content_hash);
                CREATE INDEX IF NOT EXISTS idx_events_story ON story_events(story_id, event_name);
                CREATE INDEX IF NOT EXISTS idx_events_session ON story_events(session_id, occurred_at);
                CREATE INDEX IF NOT EXISTS idx_history_session ON story_reading_history(session_id, last_read_at);

                CREATE TABLE IF NOT EXISTS story_admin_emails (
                    email TEXT PRIMARY KEY,
                    role TEXT NOT NULL DEFAULT 'admin',
                    is_active INTEGER NOT NULL DEFAULT 1,
                    notes TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL
                );
                """
            )
            conn.commit()
        finally:
            conn.close()
        from app.services.stories_supabase_sync import ensure_hydrated_from_supabase
        ensure_hydrated_from_supabase(_connect, db_path)


def _loads(raw: str | None, fallback: Any) -> Any:
    if not raw:
        return fallback
    try:
        return json.loads(raw)
    except Exception:
        return fallback


def _public_story_card(row: sqlite3.Row) -> dict[str, Any]:
    """Projection publique stricte : JAMAIS de plot_signature ni de summary interne."""
    return {
        "id": row["id"],
        "version": row["version"],
        "language": row["language"],
        "title": row["title"],
        "hook": row["hook"],
        "story_type": row["story_type"],
        "narrative_format": row["narrative_format"],
        "primary_theme": row["primary_theme"],
        "secondary_themes": _loads(row["secondary_themes_json"], []),
        "primary_tone": row["primary_tone"],
        "setting": row["setting"],
        "series_id": row["series_id"],
        "episode_number": row["episode_number"],
        "ending_type": row["ending_type"],
        "keywords": _loads(row["keywords_json"], []),
        "content_warnings": _loads(row["content_warnings_json"], []),
        "is_featured": bool(row["is_featured"]),
        "word_count": row["word_count"],
        "reading_time_minutes": row["reading_time_minutes"],
        "published_at": row["published_at"],
        "is_demo": bool(row["is_demo"]),
    }


def list_published_stories(
    theme: str | None = None,
    tone: str | None = None,
    length: str | None = None,
    narrative_format: str | None = None,
    query: str | None = None,
    featured_only: bool = False,
    page: int = 1,
    page_size: int = 12,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_stories_db(db_path)
    cache_key = f"pub_list:{db_path}:{theme}:{tone}:{length}:{narrative_format}:{query}:{featured_only}:{page}:{page_size}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    clauses = ["editorial_status = 'published'"]
    params: list[Any] = []

    if theme:
        clauses.append("(primary_theme = ? OR secondary_themes_json LIKE ?)")
        params.extend([theme, f'%"{theme}"%'])
    if tone:
        clauses.append("primary_tone = ?")
        params.append(tone)
    if narrative_format:
        clauses.append("narrative_format = ?")
        params.append(narrative_format)
    if featured_only:
        clauses.append("is_featured = 1")
    if length == "short":
        clauses.append("reading_time_minutes <= 2")
    elif length == "medium":
        clauses.append("reading_time_minutes BETWEEN 3 AND 5")
    elif length == "long":
        clauses.append("reading_time_minutes >= 6")
    if query and query.strip():
        q = f"%{query.strip().lower()}%"
        clauses.append("(LOWER(title) LIKE ? OR LOWER(hook) LIKE ? OR LOWER(keywords_json) LIKE ?)")
        params.extend([q, q, q])

    where_sql = " AND ".join(clauses)
    offset = max(0, (page - 1) * page_size)

    conn = _connect(db_path)
    try:
        total = conn.execute(f"SELECT COUNT(*) FROM stories WHERE {where_sql}", params).fetchone()[0]
        rows = conn.execute(
            f"""
            SELECT * FROM stories
            WHERE {where_sql}
            ORDER BY is_featured DESC, featured_rank ASC, published_at DESC, created_at DESC
            LIMIT ? OFFSET ?
            """,
            [*params, page_size, offset],
        ).fetchall()
    finally:
        conn.close()

    result = {
        "items": [_public_story_card(r) for r in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
        "has_more": offset + len(rows) < total,
    }
    _cache_set(cache_key, result)
    return result


def get_published_story_detail(story_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    init_stories_db(db_path)
    cache_key = f"pub_story:{db_path}:{story_id}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    conn = _connect(db_path)
    try:
        row = conn.execute(
            "SELECT * FROM stories WHERE id = ? AND editorial_status = 'published'",
            (story_id,),
        ).fetchone()
        if not row:
            return None

        chars = conn.execute(
            "SELECT id, name, role, traits_json FROM story_characters WHERE story_id = ? ORDER BY order_index ASC",
            (story_id,),
        ).fetchall()
        blocks = conn.execute(
            "SELECT order_index, block_type, speaker_id, text FROM story_blocks WHERE story_id = ? ORDER BY order_index ASC",
            (story_id,),
        ).fetchall()

        # Résolution sécurisée des épisodes précédent/suivant : uniquement si PUBLIÉS !
        prev_ep = None
        next_ep = None
        series_meta = None
        if row["series_id"]:
            s_row = conn.execute(
                "SELECT id, title, premise FROM story_series WHERE id = ? AND editorial_status = 'published'",
                (row["series_id"],),
            ).fetchone()
            if s_row:
                series_meta = {"id": s_row["id"], "title": s_row["title"], "premise": s_row["premise"]}

            published_eps = conn.execute(
                """
                SELECT id, title, episode_number FROM stories
                WHERE series_id = ? AND editorial_status = 'published'
                ORDER BY episode_number ASC
                """,
                (row["series_id"],),
            ).fetchall()
            ep_list = [dict(e) for e in published_eps]
            for idx, ep in enumerate(ep_list):
                if ep["id"] == story_id:
                    if idx > 0:
                        prev_ep = ep_list[idx - 1]
                    if idx + 1 < len(ep_list):
                        next_ep = ep_list[idx + 1]
                    break
    finally:
        conn.close()

    detail = {
        **_public_story_card(row),
        "characters": [
            {"id": c["id"], "name": c["name"], "role": c["role"], "traits": _loads(c["traits_json"], [])}
            for c in chars
        ],
        "content_blocks": [
            {"order_index": b["order_index"], "type": b["block_type"], "speaker_id": b["speaker_id"], "text": b["text"]}
            for b in blocks
        ],
        "series": series_meta,
        "previous_episode": prev_ep,
        "next_episode": next_ep,
    }
    _cache_set(cache_key, detail)
    return detail


def list_published_series(db_path: Path | None = None) -> list[dict[str, Any]]:
    init_stories_db(db_path)
    cache_key = f"pub_series_list:{db_path}"
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    conn = _connect(db_path)
    try:
        series_rows = conn.execute(
            "SELECT * FROM story_series WHERE editorial_status = 'published' ORDER BY updated_at DESC"
        ).fetchall()
        items: list[dict[str, Any]] = []
        for s in series_rows:
            eps = conn.execute(
                """
                SELECT id, title, hook, episode_number, reading_time_minutes, narrative_format, primary_theme, primary_tone, published_at
                FROM stories
                WHERE series_id = ? AND editorial_status = 'published'
                ORDER BY episode_number ASC
                """,
                (s["id"],),
            ).fetchall()
            if not eps:
                continue
            items.append(
                {
                    "id": s["id"],
                    "title": s["title"],
                    "premise": s["premise"],
                    "setting": s["setting"],
                    "published_episodes_count": len(eps),
                    "first_episode_id": eps[0]["id"],
                    "is_demo": bool(s["is_demo"]),
                }
            )
    finally:
        conn.close()

    _cache_set(cache_key, items)
    return items


def get_published_series_detail(
    series_id: str,
    session_id: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        s = conn.execute(
            "SELECT * FROM story_series WHERE id = ? AND editorial_status = 'published'",
            (series_id,),
        ).fetchone()
        if not s:
            return None

        eps = conn.execute(
            """
            SELECT * FROM stories
            WHERE series_id = ? AND editorial_status = 'published'
            ORDER BY episode_number ASC
            """,
            (series_id,),
        ).fetchall()
        if not eps:
            return None

        resume_story_id = eps[0]["id"]
        history_map: dict[str, dict[str, Any]] = {}
        if session_id:
            h_rows = conn.execute(
                "SELECT story_id, completed, max_progress_pct, last_read_at FROM story_reading_history WHERE session_id = ? AND series_id = ?",
                (session_id, series_id),
            ).fetchall()
            for hr in h_rows:
                history_map[hr["story_id"]] = dict(hr)
            # Reprise : premier épisode non terminé dans l'ordre
            for ep in eps:
                h = history_map.get(ep["id"])
                if not h or not h["completed"]:
                    resume_story_id = ep["id"]
                    break
    finally:
        conn.close()

    return {
        "id": s["id"],
        "title": s["title"],
        "premise": s["premise"],
        "setting": s["setting"],
        "characters": _loads(s["characters_json"], []),
        "is_demo": bool(s["is_demo"]),
        "resume_story_id": resume_story_id,
        "episodes": [
            {
                **_public_story_card(ep),
                "reader_progress_pct": history_map.get(ep["id"], {}).get("max_progress_pct", 0),
                "reader_completed": bool(history_map.get(ep["id"], {}).get("completed", 0)),
            }
            for ep in eps
        ],
    }


def list_admin_stories(db_path: Path | None = None) -> list[dict[str, Any]]:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        rows = conn.execute(
            """
            SELECT s.*, m.internal_summary, m.plot_signature, m.source_batch_id, m.similarity_warnings_json
            FROM stories s
            LEFT JOIN story_internal_metadata m ON m.story_id = s.id
            ORDER BY s.updated_at DESC
            """
        ).fetchall()
    finally:
        conn.close()

    return [
        {
            **_public_story_card(r),
            "editorial_status": r["editorial_status"],
            "featured_rank": r["featured_rank"],
            "content_hash": r["content_hash"],
            "provenance": _loads(r["provenance_json"], {}),
            "imported_at": r["imported_at"],
            "internal_summary": r["internal_summary"] or "",
            "plot_signature": r["plot_signature"] or "",
            "source_batch_id": r["source_batch_id"],
            "similarity_warnings": _loads(r["similarity_warnings_json"], []),
        }
        for r in rows
    ]


def get_admin_story_detail(story_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        row = conn.execute(
            """
            SELECT s.*, m.internal_summary, m.plot_signature, m.source_batch_id, m.similarity_warnings_json
            FROM stories s
            LEFT JOIN story_internal_metadata m ON m.story_id = s.id
            WHERE s.id = ?
            """,
            (story_id,),
        ).fetchone()
        if not row:
            return None
        chars = conn.execute(
            "SELECT id, name, role, traits_json FROM story_characters WHERE story_id = ? ORDER BY order_index ASC",
            (story_id,),
        ).fetchall()
        blocks = conn.execute(
            "SELECT order_index, block_type, speaker_id, text FROM story_blocks WHERE story_id = ? ORDER BY order_index ASC",
            (story_id,),
        ).fetchall()
    finally:
        conn.close()

    return {
        **_public_story_card(row),
        "editorial_status": row["editorial_status"],
        "featured_rank": row["featured_rank"],
        "content_hash": row["content_hash"],
        "provenance": _loads(row["provenance_json"], {}),
        "imported_at": row["imported_at"],
        "internal_summary": row["internal_summary"] or "",
        "plot_signature": row["plot_signature"] or "",
        "source_batch_id": row["source_batch_id"],
        "similarity_warnings": _loads(row["similarity_warnings_json"], []),
        "characters": [
            {"id": c["id"], "name": c["name"], "role": c["role"], "traits": _loads(c["traits_json"], [])}
            for c in chars
        ],
        "content_blocks": [
            {"order_index": b["order_index"], "type": b["block_type"], "speaker_id": b["speaker_id"], "text": b["text"]}
            for b in blocks
        ],
    }


def delete_story_admin(story_id: str, db_path: Path | None = None) -> bool:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        cur = conn.execute("DELETE FROM stories WHERE id = ?", (story_id,))
        conn.commit()
        deleted = cur.rowcount > 0
    finally:
        conn.close()

    if deleted:
        invalidate_public_stories_cache()
        from app.services.stories_supabase_sync import is_supabase_stories_enabled

        if is_supabase_stories_enabled():
            try:
                from app.database import get_service_supabase

                get_service_supabase().table("stories").delete().eq("id", story_id).execute()
            except Exception:
                pass
    return deleted


def reset_all_stories_admin(db_path: Path | None = None) -> dict[str, Any]:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        count = conn.execute("SELECT COUNT(*) FROM stories").fetchone()[0]
        with conn:
            conn.execute("DELETE FROM story_blocks")
            conn.execute("DELETE FROM story_characters")
            conn.execute("DELETE FROM story_internal_metadata")
            conn.execute("DELETE FROM story_reading_history")
            conn.execute("DELETE FROM story_events")
            conn.execute("DELETE FROM stories")
            conn.execute("DELETE FROM story_series")
            conn.execute("DELETE FROM story_import_batches")
    finally:
        conn.close()

    invalidate_public_stories_cache()

    from app.services.stories_supabase_sync import is_supabase_stories_enabled

    if is_supabase_stories_enabled():
        try:
            from app.database import get_service_supabase

            client = get_service_supabase()
            client.table("stories").delete().neq("id", "").execute()
            client.table("story_series").delete().neq("id", "").execute()
            client.table("story_import_batches").delete().neq("batch_id", "").execute()
        except Exception:
            pass

    return {"deleted_count": int(count)}


def list_admin_series(db_path: Path | None = None) -> list[dict[str, Any]]:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        rows = conn.execute(
            """
            SELECT s.id, s.title, s.premise, s.editorial_status,
                   COUNT(st.id) AS episodes_count,
                   COALESCE(MAX(st.episode_number), 0) AS max_episode_number
            FROM story_series s
            LEFT JOIN stories st ON st.series_id = s.id
            GROUP BY s.id
            ORDER BY s.updated_at DESC
            """
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def create_manual_story_admin(
    title: str,
    body_text: str,
    primary_theme: str = "couple",
    primary_tone: str = "humor",
    writing_style: str = "linear",
    hook: str | None = None,
    setting: str = "",
    publish_now: bool = False,
    is_series_episode: bool = False,
    series_id: str | None = None,
    new_series_title: str | None = None,
    new_series_premise: str = "",
    episode_number: int | None = None,
    created_by: str = "admin",
    db_path: Path | None = None,
) -> dict[str, Any]:
    import hashlib
    import re

    init_stories_db(db_path)
    now = _utc_now_iso()
    story_id = f"KXF-M-{uuid.uuid4().hex[:6].upper()}"

    raw_paragraphs = [p.strip() for p in re.split(r"\n\s*\n|\r\n\s*\r\n", body_text.strip()) if p.strip()]
    if len(raw_paragraphs) == 1 and "\n" in raw_paragraphs[0]:
        raw_paragraphs = [line.strip() for line in raw_paragraphs[0].splitlines() if line.strip()]

    characters: list[dict[str, Any]] = []
    char_by_name: dict[str, str] = {}
    blocks: list[dict[str, Any]] = []

    if writing_style == "linear":
        narrative_format = "narrative_dialogue"
        for p in raw_paragraphs:
            blocks.append({"type": "narration", "speaker_id": None, "text": p})
    else:
        narrative_format = "chat" if writing_style == "chat" else "narrative_dialogue"
        for p in raw_paragraphs:
            m = re.match(r"^([A-Za-zÀ-ÿ0-9 _-]{2,28})\s*[:\-]\s+(.+)$", p)
            if m:
                sp_name = m.group(1).strip()
                sp_text = m.group(2).strip()
                key = sp_name.lower()
                if key not in char_by_name:
                    cid = f"CHAR-{story_id}-{len(characters) + 1:02d}"
                    char_by_name[key] = cid
                    characters.append({"id": cid, "name": sp_name, "role": "Personnage", "traits": []})
                btype = "message" if writing_style == "chat" else "dialogue"
                blocks.append({"type": btype, "speaker_id": char_by_name[key], "text": sp_text})
            else:
                if writing_style == "chat":
                    if not characters:
                        cid = f"CHAR-{story_id}-01"
                        char_by_name["narrateur"] = cid
                        characters.append({"id": cid, "name": "Narrateur", "role": "Personnage", "traits": []})
                    blocks.append({"type": "message", "speaker_id": characters[0]["id"], "text": p})
                else:
                    blocks.append({"type": "narration", "speaker_id": None, "text": p})

    clean_hook = (hook or "").strip()
    if not clean_hook and blocks:
        first_txt = blocks[0]["text"]
        clean_hook = first_txt[:180].rstrip() + ("…" if len(first_txt) > 180 else "")

    all_text = " ".join([title.strip(), clean_hook, *(b["text"] for b in blocks)])
    words = len(re.findall(r"\S+", all_text))
    minutes = max(1, round(words / 200))
    content_hash = hashlib.sha256(all_text.encode("utf-8")).hexdigest()
    editorial_status = "published" if publish_now else "draft"
    published_at = now if publish_now else None

    provenance = {"source": "manual_editor", "created_by": created_by, "writing_style": writing_style}

    resolved_series_id: str | None = None
    resolved_ep_num: int | None = None
    prev_ep_id: str | None = None
    story_type = "standalone"
    series_row_for_sync: dict[str, Any] | None = None

    conn = _connect(db_path)
    try:
        with conn:
            if is_series_episode:
                story_type = "series_episode"
                if series_id and series_id.strip():
                    existing_ser = conn.execute(
                        "SELECT * FROM story_series WHERE id = ?", (series_id.strip(),)
                    ).fetchone()
                    if existing_ser:
                        resolved_series_id = existing_ser["id"]
                        if publish_now and existing_ser["editorial_status"] == "draft":
                            conn.execute(
                                "UPDATE story_series SET editorial_status = 'published', updated_at = ? WHERE id = ?",
                                (now, resolved_series_id),
                            )
                if not resolved_series_id:
                    resolved_series_id = f"KXF-SER-{uuid.uuid4().hex[:6].upper()}"
                    ser_title = (new_series_title or "").strip() or title.strip()
                    ser_premise = (new_series_premise or "").strip() or clean_hook
                    ser_status = "published" if publish_now else "draft"
                    conn.execute(
                        """
                        INSERT INTO story_series (
                            id, title, premise, setting, characters_json,
                            relationship_notes_internal, continuity_facts_internal,
                            episode_outline_json, editorial_status, is_demo, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, '[]', '[]', '[]', '[]', ?, 0, ?, ?)
                        """,
                        (resolved_series_id, ser_title, ser_premise, setting.strip(), ser_status, now, now),
                    )
                    series_row_for_sync = {
                        "id": resolved_series_id,
                        "title": ser_title,
                        "premise": ser_premise,
                        "setting": setting.strip(),
                        "characters": [],
                        "relationship_notes_internal": [],
                        "continuity_facts_internal": [],
                        "episode_outline": [],
                        "editorial_status": ser_status,
                        "is_demo": False,
                        "created_at": now,
                        "updated_at": now,
                    }

                max_ep_row = conn.execute(
                    "SELECT id, episode_number FROM stories WHERE series_id = ? ORDER BY episode_number DESC LIMIT 1",
                    (resolved_series_id,),
                ).fetchone()
                resolved_ep_num = episode_number or ((int(max_ep_row["episode_number"]) + 1) if max_ep_row and max_ep_row["episode_number"] else 1)
                if max_ep_row:
                    prev_ep_id = max_ep_row["id"]
                    conn.execute(
                        "UPDATE stories SET next_episode_id = ?, updated_at = ? WHERE id = ?",
                        (story_id, now, prev_ep_id),
                    )

            conn.execute(
                """
                INSERT INTO stories (
                    id, version, language, title, hook, story_type, narrative_format,
                    primary_theme, secondary_themes_json, primary_tone, humor_devices_json,
                    setting, series_id, episode_number, previous_episode_id, next_episode_id,
                    ending_type, keywords_json, content_warnings_json, editorial_status,
                    is_featured, featured_rank, word_count, reading_time_minutes,
                    content_hash, provenance_json, imported_at, published_at, is_demo,
                    created_at, updated_at
                ) VALUES (?, 1, 'fr', ?, ?, ?, ?, ?, '[]', ?, '[]', ?, ?, ?, ?, NULL, 'cliffhanger', '[]', '[]', ?, 0, 0, ?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (
                    story_id,
                    title.strip(),
                    clean_hook,
                    story_type,
                    narrative_format,
                    primary_theme,
                    primary_tone,
                    setting.strip(),
                    resolved_series_id,
                    resolved_ep_num,
                    prev_ep_id,
                    editorial_status,
                    words,
                    minutes,
                    content_hash,
                    json.dumps(provenance, ensure_ascii=False),
                    now,
                    published_at,
                    now,
                    now,
                ),
            )
            for idx, ch in enumerate(characters):
                conn.execute(
                    "INSERT INTO story_characters (story_id, id, name, role, traits_json, order_index) VALUES (?, ?, ?, ?, '[]', ?)",
                    (story_id, ch["id"], ch["name"], ch["role"], idx),
                )
            for idx, blk in enumerate(blocks):
                conn.execute(
                    "INSERT INTO story_blocks (id, story_id, order_index, block_type, speaker_id, text) VALUES (?, ?, ?, ?, ?, ?)",
                    (str(uuid.uuid4()), story_id, idx, blk["type"], blk["speaker_id"], blk["text"]),
                )
            conn.execute(
                "INSERT INTO story_internal_metadata (story_id, internal_summary, plot_signature, source_batch_id, similarity_warnings_json, updated_at) VALUES (?, '', ?, 'MANUAL', '[]', ?)",
                (story_id, f"manual-{story_id}", now),
            )
    finally:
        conn.close()

    invalidate_public_stories_cache()
    from app.services.stories_supabase_sync import is_supabase_stories_enabled, push_story_to_supabase

    if is_supabase_stories_enabled():
        if series_row_for_sync:
            try:
                from app.database import get_service_supabase

                get_service_supabase().table("story_series").upsert(series_row_for_sync).execute()
            except Exception:
                pass
        push_story_to_supabase(_connect, story_id, db_path)
        if prev_ep_id:
            push_story_to_supabase(_connect, prev_ep_id, db_path)
    return get_admin_story_detail(story_id, db_path) or {"id": story_id}


def bulk_update_stories_status(
    editorial_status: str,
    from_status: str | None = "draft",
    include_demo: bool = False,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_stories_db(db_path)
    now = _utc_now_iso()
    conn = _connect(db_path)
    try:
        where = ["1 = 1"]
        params: list[Any] = []
        if from_status:
            where.append("editorial_status = ?")
            params.append(from_status)
        if not include_demo:
            where.append("is_demo = 0")

        rows = conn.execute(
            f"SELECT id, series_id, published_at FROM stories WHERE {' AND '.join(where)}",
            params,
        ).fetchall()
        ids = [r["id"] for r in rows]
        if ids:
            with conn:
                if editorial_status == "published":
                    conn.execute(
                        f"UPDATE stories SET editorial_status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE {' AND '.join(where)}",
                        [now, now, *params],
                    )
                else:
                    conn.execute(
                        f"UPDATE stories SET editorial_status = ?, updated_at = ? WHERE {' AND '.join(where)}",
                        [editorial_status, now, *params],
                    )
    finally:
        conn.close()

    invalidate_public_stories_cache()

    if ids:
        from app.services.stories_supabase_sync import is_supabase_stories_enabled

        if is_supabase_stories_enabled():
            try:
                from app.database import get_service_supabase

                client = get_service_supabase()
                chunk_size = 200
                for start in range(0, len(ids), chunk_size):
                    chunk = ids[start : start + chunk_size]
                    patch_data: dict[str, Any] = {
                        "editorial_status": editorial_status,
                        "updated_at": now,
                    }
                    if editorial_status == "published":
                        patch_data["published_at"] = now
                    client.table("stories").update(patch_data).in_("id", chunk).execute()
            except Exception:
                pass

    return {"updated_count": len(ids), "editorial_status": editorial_status}


def update_story_status(story_id: str, editorial_status: str, db_path: Path | None = None) -> dict[str, Any] | None:
    init_stories_db(db_path)
    now = _utc_now_iso()
    conn = _connect(db_path)
    try:
        row = conn.execute("SELECT id, series_id, published_at FROM stories WHERE id = ?", (story_id,)).fetchone()
        if not row:
            return None
        published_at = row["published_at"]
        if editorial_status == "published" and not published_at:
            published_at = now
        conn.execute(
            "UPDATE stories SET editorial_status = ?, published_at = ?, updated_at = ? WHERE id = ?",
            (editorial_status, published_at, now, story_id),
        )
        # Si on publie un épisode d'une série encore en brouillon, on publie la série automatiquement
        if editorial_status == "published" and row["series_id"]:
            conn.execute(
                "UPDATE story_series SET editorial_status = 'published', updated_at = ? WHERE id = ? AND editorial_status = 'draft'",
                (now, row["series_id"]),
            )
        conn.commit()
    finally:
        conn.close()
    invalidate_public_stories_cache()
    from app.services.stories_supabase_sync import push_story_to_supabase
    push_story_to_supabase(_connect, story_id, db_path)
    return get_admin_story_detail(story_id, db_path)


def update_story_content_admin(story_id: str, updates: dict[str, Any], db_path: Path | None = None) -> dict[str, Any] | None:
    init_stories_db(db_path)
    now = _utc_now_iso()
    conn = _connect(db_path)
    try:
        row = conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone()
        if not row:
            return None

        fields: list[str] = []
        values: list[Any] = []
        simple_map = {
            "title": "title",
            "hook": "hook",
            "primary_theme": "primary_theme",
            "primary_tone": "primary_tone",
            "setting": "setting",
            "featured_rank": "featured_rank",
        }
        for key, col in simple_map.items():
            if updates.get(key) is not None:
                fields.append(f"{col} = ?")
                values.append(updates[key])
        if updates.get("is_featured") is not None:
            fields.append("is_featured = ?")
            values.append(1 if updates["is_featured"] else 0)
        for jkey, jcol in [
            ("secondary_themes", "secondary_themes_json"),
            ("keywords", "keywords_json"),
            ("content_warnings", "content_warnings_json"),
        ]:
            if updates.get(jkey) is not None:
                fields.append(f"{jcol} = ?")
                values.append(json.dumps(updates[jkey], ensure_ascii=False))

        if updates.get("characters") is not None:
            conn.execute("DELETE FROM story_characters WHERE story_id = ?", (story_id,))
            for idx, ch in enumerate(updates["characters"]):
                conn.execute(
                    "INSERT INTO story_characters (story_id, id, name, role, traits_json, order_index) VALUES (?, ?, ?, ?, ?, ?)",
                    (story_id, ch["id"], ch["name"], ch.get("role", ""), json.dumps(ch.get("traits", []), ensure_ascii=False), idx),
                )

        if updates.get("content_blocks") is not None:
            conn.execute("DELETE FROM story_blocks WHERE story_id = ?", (story_id,))
            words = 0
            for idx, blk in enumerate(updates["content_blocks"]):
                text = blk["text"].strip()
                words += len(text.split())
                conn.execute(
                    "INSERT INTO story_blocks (id, story_id, order_index, block_type, speaker_id, text) VALUES (?, ?, ?, ?, ?, ?)",
                    (str(uuid.uuid4()), story_id, idx, blk["type"], blk.get("speaker_id"), text),
                )
            fields.append("word_count = ?")
            values.append(words)
            fields.append("reading_time_minutes = ?")
            values.append(max(1, round(words / 200)))

        fields.append("updated_at = ?")
        values.append(now)
        values.append(story_id)
        conn.execute(f"UPDATE stories SET {', '.join(fields)} WHERE id = ?", values)
        conn.commit()
    finally:
        conn.close()

    invalidate_public_stories_cache()
    from app.services.stories_supabase_sync import push_story_to_supabase
    push_story_to_supabase(_connect, story_id, db_path)
    return get_admin_story_detail(story_id, db_path)


def is_authorized_story_admin_email(email: str | None, db_path: Path | None = None) -> bool:
    """
    Vérifie si l'email est explicitement déclaré et actif dans la table story_admin_emails.
    En mode production (STORIES_STORAGE_BACKEND=supabase), lit directement Supabase en temps réel.
    """
    normalized = (email or "").strip().lower()
    if not normalized or "@" not in normalized:
        return False

    from app.services.stories_supabase_sync import is_supabase_stories_enabled

    if is_supabase_stories_enabled():
        try:
            from app.database import get_service_supabase

            client = get_service_supabase()
            res = (
                client.table("story_admin_emails")
                .select("email,is_active")
                .eq("email", normalized)
                .eq("is_active", True)
                .limit(1)
                .execute()
            )
            return bool(res.data)
        except Exception:
            return False

    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        row = conn.execute(
            "SELECT email FROM story_admin_emails WHERE lower(email) = ? AND is_active = 1",
            (normalized,),
        ).fetchone()
        return row is not None
    finally:
        conn.close()


def add_story_admin_email(email: str, role: str = "admin", notes: str = "", db_path: Path | None = None) -> dict[str, Any]:
    normalized = email.strip().lower()
    now = _utc_now_iso()
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        conn.execute(
            """
            INSERT INTO story_admin_emails (email, role, is_active, notes, created_at)
            VALUES (?, ?, 1, ?, ?)
            ON CONFLICT(email) DO UPDATE SET is_active = 1, role = excluded.role, notes = excluded.notes
            """,
            (normalized, role, notes, now),
        )
        conn.commit()
    finally:
        conn.close()
    return {"email": normalized, "role": role, "is_active": True}


def list_import_batches(limit: int = 30, db_path: Path | None = None) -> list[dict[str, Any]]:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        rows = conn.execute(
            "SELECT * FROM story_import_batches ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    finally:
        conn.close()
    return [
        {
            "id": r["id"],
            "batch_id": r["batch_id"],
            "schema_version": r["schema_version"],
            "status": r["status"],
            "manifest": _loads(r["manifest_json"], {}),
            "report": _loads(r["report_json"], {}),
            "imported_by": r["imported_by"],
            "is_demo": bool(r["is_demo"]),
            "created_at": r["created_at"],
        }
        for r in rows
    ]
