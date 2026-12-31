"""
Automatic Course Content Synchronization Service for KORYXA Formation.

Reads versioned JSON curriculum packs from `backend/data/course_packs/<course_slug>/*.json`
and idempotently upserts enriched lessons, exercises, theory resources, and balanced
quiz questions into Supabase — eliminating manual SQL copy-paste in Supabase SQL Editor.
"""
from __future__ import annotations

import json
import logging
import threading
import time
from pathlib import Path
from typing import Any

from supabase import create_client

from app.config import settings

logger = logging.getLogger(__name__)

PACKS_ROOT = Path(__file__).resolve().parents[2] / "data" / "course_packs"

_sync_lock = threading.Lock()
_sync_state: dict[str, Any] = {
    "synced": False,
    "courses": {},
    "error": None,
}


def get_courses_content_sync_status() -> dict[str, Any]:
    return {
        "synced": bool(_sync_state.get("synced")),
        "courses": dict(_sync_state.get("courses") or {}),
        "error": _sync_state.get("error"),
    }


def _new_dedicated_supabase_client():
    """Creates an isolated Supabase client to avoid httpx pool contention across threads."""
    key = settings.SUPABASE_SERVICE_ROLE_KEY or settings.SUPABASE_KEY
    return create_client(settings.SUPABASE_URL, key)


def _execute_with_retry(fn, retries: int = 3, base_delay: float = 1.0):
    last_exc: Exception | None = None
    for attempt in range(retries):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            if attempt < retries - 1:
                time.sleep(base_delay * (attempt + 1))
    raise last_exc  # type: ignore[misc]


def _chunked(items: list[dict[str, Any]], size: int) -> list[list[dict[str, Any]]]:
    return [items[i : i + size] for i in range(0, len(items), size)]


def _load_course_packs(course_slug_filter: str | None = None) -> dict[str, list[dict[str, Any]]]:
    packs_by_course: dict[str, list[dict[str, Any]]] = {}
    if not PACKS_ROOT.exists():
        return packs_by_course

    for course_dir in sorted(PACKS_ROOT.iterdir()):
        if not course_dir.is_dir():
            continue
        slug = course_dir.name.strip()
        if course_slug_filter and slug != course_slug_filter:
            continue
        files = sorted(course_dir.glob("*.json"))
        if not files:
            continue
        loaded: list[dict[str, Any]] = []
        for path in files:
            try:
                raw = json.loads(path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    loaded.append(raw)
            except Exception as exc:
                logger.warning("Failed to parse course pack %s: %s", path, exc)
        if loaded:
            packs_by_course[slug] = loaded
    return packs_by_course


def _sync_single_course(db, course_slug: str, packs: list[dict[str, Any]]) -> dict[str, Any]:
    course_res = _execute_with_retry(
        lambda: db.table("courses").select("id,slug").eq("slug", course_slug).limit(1).execute()
    )
    if not course_res.data:
        return {"synced": False, "reason": "course_not_found"}

    course_id = course_res.data[0]["id"]
    modules_res = _execute_with_retry(
        lambda: db.table("modules").select("id,order_index").eq("course_id", course_id).execute()
    )
    module_map: dict[int, str] = {
        int(row["order_index"]): row["id"] for row in (modules_res.data or [])
    }

    lesson_rows: list[dict[str, Any]] = []
    exercise_rows: list[dict[str, Any]] = []
    resource_rows: list[dict[str, Any]] = []
    quiz_rows: list[dict[str, Any]] = []
    seen_modules: set[int] = set()

    for pack in packs:
        for mod in pack.get("modules") or []:
            mod_order = int(mod["order_index"])
            module_id = module_map.get(mod_order)
            if not module_id:
                logger.warning("Module order_index=%s not found for %s", mod_order, course_slug)
                continue
            seen_modules.add(mod_order)

            # Optional module metadata refresh (preserves is_published = True)
            mod_patch: dict[str, Any] = {}
            for field in ("title", "description", "duration", "milestone", "exercise_brief"):
                if mod.get(field) is not None:
                    mod_patch[field] = mod[field]
            if mod_patch:
                _execute_with_retry(
                    lambda mid=module_id, patch=mod_patch: db.table("modules").update(patch).eq("id", mid).execute()
                )

            for lesson in mod.get("lessons") or []:
                lesson_rows.append({
                    "module_id": module_id,
                    "slug": lesson["slug"],
                    "title": lesson["title"],
                    "summary": lesson["summary"],
                    "order_index": int(lesson["order_index"]),
                    "lesson_type": lesson.get("lesson_type", "lesson"),
                    "estimated_minutes": int(lesson.get("estimated_minutes", 45)),
                    "objectives": lesson.get("objectives") or [],
                    "content_md": lesson["content_md"],
                    "validation_prompt": lesson.get("validation_prompt"),
                    "is_published": True,
                })

            for ex in mod.get("exercises") or []:
                row: dict[str, Any] = {
                    "course_id": course_id,
                    "module_id": module_id,
                    "slug": ex["slug"],
                    "title": ex["title"],
                    "exercise_type": ex.get("exercise_type", "guided"),
                    "brief_md": ex["brief_md"],
                    "expected_result_md": ex["expected_result_md"],
                    "hints": ex.get("hints") or [],
                    "solution_md": ex["solution_md"],
                    "order_index": int(ex.get("order_index", 0)),
                    "estimated_minutes": int(ex.get("estimated_minutes", 45)),
                    "is_published": True,
                }
                if ex.get("starter_files") is not None:
                    row["starter_files"] = ex["starter_files"]
                exercise_rows.append(row)

            for res_item in mod.get("resources") or []:
                resource_rows.append({
                    "course_id": course_id,
                    "module_id": module_id,
                    "slug": res_item["slug"],
                    "title": res_item["title"],
                    "summary": res_item["summary"],
                    "content_md": res_item["content_md"],
                    "resource_type": res_item.get("resource_type", "reference"),
                    "order_index": int(res_item.get("order_index", mod_order)),
                    "is_published": True,
                })

            for q in mod.get("quizzes") or []:
                quiz_rows.append({
                    "module_id": module_id,
                    "order_index": int(q["order_index"]),
                    "question_type": q.get("question_type", "qcm"),
                    "question": q["question"],
                    "options": q["options"],
                    "answer": str(q["answer"]).strip().upper(),
                    "difficulty": q.get("difficulty", "intermediaire"),
                    "skill": q.get("skill", ""),
                    "explanation": q["explanation"],
                    "is_active": True,
                    "is_final_test": False,
                })

    # Batched upserts with retries (fast, small payloads, resilient on Render free tier)
    for batch in _chunked(lesson_rows, 4):
        _execute_with_retry(
            lambda b=batch: db.table("lessons").upsert(b, on_conflict="module_id,slug").execute()
        )
    for batch in _chunked(exercise_rows, 6):
        _execute_with_retry(
            lambda b=batch: db.table("exercises").upsert(b, on_conflict="course_id,slug").execute()
        )
    for batch in _chunked(resource_rows, 6):
        _execute_with_retry(
            lambda b=batch: db.table("theory_resources").upsert(b, on_conflict="course_id,slug").execute()
        )
    for batch in _chunked(quiz_rows, 24):
        _execute_with_retry(
            lambda b=batch: db.table("quiz_questions").upsert(b, on_conflict="module_id,order_index").execute()
        )

    # Désactive d'éventuelles anciennes questions hors plage (order_index > max synchronisé, hors test final)
    max_order_by_module: dict[str, int] = {}
    for q in quiz_rows:
        mid = q["module_id"]
        oi = int(q["order_index"])
        if oi > max_order_by_module.get(mid, 0):
            max_order_by_module[mid] = oi
    for mid, max_oi in max_order_by_module.items():
        try:
            _execute_with_retry(
                lambda m=mid, mx=max_oi: db.table("quiz_questions")
                .update({"is_active": False})
                .eq("module_id", m)
                .eq("is_final_test", False)
                .gt("order_index", mx)
                .execute()
            )
        except Exception:
            pass

    return {
        "synced": True,
        "modules": len(seen_modules),
        "lessons": len(lesson_rows),
        "exercises": len(exercise_rows),
        "resources": len(resource_rows),
        "quizzes": len(quiz_rows),
    }


def sync_course_content_packs_to_supabase(
    course_slug: str | None = None,
    force: bool = False,
) -> dict[str, Any]:
    with _sync_lock:
        if _sync_state.get("synced") and not force and not course_slug:
            return get_courses_content_sync_status()

        packs_by_course = _load_course_packs(course_slug_filter=course_slug)
        if not packs_by_course:
            _sync_state["synced"] = True
            _sync_state["error"] = None
            return get_courses_content_sync_status()

        try:
            db = _new_dedicated_supabase_client()
            results: dict[str, Any] = dict(_sync_state.get("courses") or {})
            for slug, packs in packs_by_course.items():
                try:
                    results[slug] = _sync_single_course(db, slug, packs)
                except Exception as course_exc:
                    logger.warning("Course sync failed for %s: %s", slug, course_exc)
                    results[slug] = {"synced": False, "error": str(course_exc)}

            all_ok = all(v.get("synced") for v in results.values()) if results else True
            _sync_state["courses"] = results
            _sync_state["synced"] = all_ok
            _sync_state["error"] = None if all_ok else "partial_sync_failure"
            return get_courses_content_sync_status()
        except Exception as exc:
            logger.warning("Global course content sync failed: %s", exc)
            _sync_state["synced"] = False
            _sync_state["error"] = str(exc)
            return get_courses_content_sync_status()


def sync_course_content_packs_in_background() -> None:
    """Non-blocking startup sync using a dedicated client after server bind settles."""
    def _runner():
        time.sleep(2.0)
        sync_course_content_packs_to_supabase(force=True)

    t = threading.Thread(target=_runner, daemon=True)
    t.start()
