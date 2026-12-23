from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
from typing import Any
import uuid

from app.schemas.stories import GeminiBatchImportEnvelope, StoryImportInput
from app.services.stories_repository import _connect, init_stories_db, invalidate_public_stories_cache


def compute_word_count_and_reading_time(story: StoryImportInput) -> tuple[int, int]:
    all_text = " ".join([story.title, story.hook, *(b.text for b in story.content_blocks)])
    words = len(re.findall(r"\S+", all_text))
    minutes = max(1, round(words / 200))
    return words, minutes


def compute_content_hash(story: StoryImportInput) -> str:
    canonical = {
        "title": story.title.strip(),
        "hook": story.hook.strip(),
        "story_type": story.story_type,
        "narrative_format": story.narrative_format,
        "primary_theme": story.primary_theme,
        "primary_tone": story.primary_tone,
        "blocks": [
            {"type": b.type, "speaker_id": b.speaker_id, "text": b.text.strip()}
            for b in story.content_blocks
        ],
    }
    encoded = json.dumps(canonical, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _serialize_plot_signature(sig: str | dict[str, Any]) -> str:
    if isinstance(sig, dict):
        return json.dumps(sig, sort_keys=True, ensure_ascii=False)
    return str(sig or "")


def _tokenize(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-zA-ZÀ-ÿ0-9]{4,}", text.lower())}


def _jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def import_gemini_batch(
    envelope: GeminiBatchImportEnvelope,
    dry_run: bool = False,
    allow_version_upgrade: bool = False,
    imported_by: str = "admin",
    is_demo: bool = False,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_stories_db(db_path)
    now = datetime.now(timezone.utc).isoformat()

    report: dict[str, Any] = {
        "batch_id": envelope.batch_id,
        "schema_version": envelope.schema_version,
        "dry_run": dry_run,
        "series_count": len(envelope.series),
        "stories_total": len(envelope.stories),
        "to_create": [],
        "to_upgrade": [],
        "skipped_identical": [],
        "conflicts": [],
        "rejected": [],
        "similarity_warnings": [],
        "errors": [],
    }

    # Vérification des doublons d'identifiants dans le même lot
    seen_ids: set[str] = set()
    for story in envelope.stories:
        if story.id in seen_ids:
            report["errors"].append(f"Doublon d'identifiant dans le lot : {story.id}")
        seen_ids.add(story.id)

    conn = _connect(db_path)
    try:
        existing_rows = conn.execute(
            """
            SELECT s.id, s.version, s.title, s.content_hash, s.keywords_json, m.plot_signature
            FROM stories s
            LEFT JOIN story_internal_metadata m ON m.story_id = s.id
            """
        ).fetchall()
        existing_by_id = {r["id"]: dict(r) for r in existing_rows}
        existing_by_hash = {r["content_hash"]: r["id"] for r in existing_rows}
        existing_tokens = {
            r["id"]: _tokenize(f"{r['title']} {r['keywords_json']} {r['plot_signature'] or ''}")
            for r in existing_rows
        }

        actions: list[tuple[str, StoryImportInput, str, int, int, list[dict[str, Any]]]] = []

        for story in envelope.stories:
            words, minutes = compute_word_count_and_reading_time(story)
            content_hash = compute_content_hash(story)
            story_warnings: list[dict[str, Any]] = []

            # Détection de contenu identique sous un autre ID
            same_hash_id = existing_by_hash.get(content_hash)
            if same_hash_id and same_hash_id != story.id:
                story_warnings.append(
                    {
                        "type": "duplicate_content_hash",
                        "other_story_id": same_hash_id,
                        "message": f"Contenu identique détecté avec {same_hash_id}",
                    }
                )

            # Signalement des ressemblances potentielles (tokens titre + keywords + plot_signature)
            sig_text = _serialize_plot_signature(story.plot_signature)
            tokens = _tokenize(f"{story.title} {' '.join(story.keywords)} {sig_text}")
            for other_id, other_toks in existing_tokens.items():
                if other_id == story.id:
                    continue
                sim = _jaccard(tokens, other_toks)
                if sim >= 0.45:
                    story_warnings.append(
                        {
                            "type": "potential_similarity",
                            "other_story_id": other_id,
                            "score": round(sim, 2),
                            "message": f"Ressemblance potentielle ({int(sim * 100)}%) avec {other_id}",
                        }
                    )

            if story_warnings:
                report["similarity_warnings"].append({"story_id": story.id, "warnings": story_warnings})

            existing = existing_by_id.get(story.id)
            if existing:
                old_ver = int(existing["version"])
                old_hash = existing["content_hash"]

                if story.version == old_ver and content_hash == old_hash:
                    report["skipped_identical"].append(
                        {"id": story.id, "version": story.version, "title": story.title}
                    )
                    continue
                if story.version == old_ver and content_hash != old_hash:
                    report["conflicts"].append(
                        {
                            "id": story.id,
                            "reason": "same_version_different_content",
                            "message": f"{story.id} v{story.version} existe déjà avec un contenu différent.",
                        }
                    )
                    continue
                if story.version < old_ver:
                    report["rejected"].append(
                        {
                            "id": story.id,
                            "reason": "lower_version",
                            "message": f"{story.id} v{story.version} refusée (version actuelle: v{old_ver}).",
                        }
                    )
                    continue
                # story.version > old_ver
                if not allow_version_upgrade:
                    report["conflicts"].append(
                        {
                            "id": story.id,
                            "reason": "upgrade_requires_confirmation",
                            "message": f"{story.id} passe de v{old_ver} à v{story.version} : cochez 'Autoriser la mise à jour de version' pour confirmer.",
                        }
                    )
                    continue
                report["to_upgrade"].append(
                    {
                        "id": story.id,
                        "from_version": old_ver,
                        "to_version": story.version,
                        "title": story.title,
                        "word_count": words,
                        "reading_time_minutes": minutes,
                    }
                )
                actions.append(("upgrade", story, content_hash, words, minutes, story_warnings))
            else:
                report["to_create"].append(
                    {
                        "id": story.id,
                        "version": story.version,
                        "title": story.title,
                        "word_count": words,
                        "reading_time_minutes": minutes,
                    }
                )
                actions.append(("create", story, content_hash, words, minutes, story_warnings))

        has_blocking_issues = bool(report["errors"] or report["conflicts"] or report["rejected"])
        status_label = "preview" if dry_run else ("conflict" if has_blocking_issues else "imported")

        if dry_run or has_blocking_issues:
            # Enregistre le rapport d'audit même en cas de conflit/rejet si ce n'est pas un dry_run
            if not dry_run:
                conn.execute(
                    """
                    INSERT INTO story_import_batches (id, batch_id, schema_version, status, manifest_json, report_json, imported_by, is_demo, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        envelope.batch_id,
                        envelope.schema_version,
                        status_label,
                        json.dumps(envelope.batch_manifest, ensure_ascii=False),
                        json.dumps(report, ensure_ascii=False),
                        imported_by,
                        1 if is_demo else 0,
                        now,
                    ),
                )
                conn.commit()
            return {"success": not has_blocking_issues, "status": status_label, "report": report}

        # Transaction atomique pour tout le lot
        with conn:
            # 1. Séries
            for ser in envelope.series:
                existing_ser = conn.execute("SELECT id, editorial_status FROM story_series WHERE id = ?", (ser.id,)).fetchone()
                if existing_ser:
                    conn.execute(
                        """
                        UPDATE story_series
                        SET title = ?, premise = ?, setting = ?, characters_json = ?,
                            relationship_notes_internal = ?, continuity_facts_internal = ?,
                            episode_outline_json = ?, updated_at = ?
                        WHERE id = ?
                        """,
                        (
                            ser.title,
                            ser.premise,
                            ser.setting,
                            json.dumps([c.model_dump() for c in ser.characters], ensure_ascii=False),
                            json.dumps(ser.relationship_notes, ensure_ascii=False),
                            json.dumps(ser.continuity_facts, ensure_ascii=False),
                            json.dumps([e.model_dump() for e in ser.episode_outline], ensure_ascii=False),
                            now,
                            ser.id,
                        ),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO story_series (
                            id, title, premise, setting, characters_json,
                            relationship_notes_internal, continuity_facts_internal,
                            episode_outline_json, editorial_status, is_demo, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)
                        """,
                        (
                            ser.id,
                            ser.title,
                            ser.premise,
                            ser.setting,
                            json.dumps([c.model_dump() for c in ser.characters], ensure_ascii=False),
                            json.dumps(ser.relationship_notes, ensure_ascii=False),
                            json.dumps(ser.continuity_facts, ensure_ascii=False),
                            json.dumps([e.model_dump() for e in ser.episode_outline], ensure_ascii=False),
                            1 if is_demo else 0,
                            now,
                            now,
                        ),
                    )

            # 2. Histoires (toujours en brouillon 'draft' à l'import jusqu'à publication autorisée)
            for action_kind, story, content_hash, words, minutes, story_warnings in actions:
                provenance_payload = {
                    **story.provenance,
                    "batch_id": envelope.batch_id,
                    "schema_version": envelope.schema_version,
                    "imported_by": imported_by,
                }
                if action_kind == "create":
                    conn.execute(
                        """
                        INSERT INTO stories (
                            id, version, language, title, hook, story_type, narrative_format,
                            primary_theme, secondary_themes_json, primary_tone, humor_devices_json,
                            setting, series_id, episode_number, previous_episode_id, next_episode_id,
                            ending_type, keywords_json, content_warnings_json, editorial_status,
                            is_featured, featured_rank, word_count, reading_time_minutes, content_hash,
                            provenance_json, imported_at, published_at, is_demo, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 0, 0, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
                        """,
                        (
                            story.id,
                            story.version,
                            story.language,
                            story.title,
                            story.hook,
                            story.story_type,
                            story.narrative_format,
                            story.primary_theme,
                            json.dumps(story.secondary_themes, ensure_ascii=False),
                            story.primary_tone,
                            json.dumps(story.humor_devices, ensure_ascii=False),
                            story.setting,
                            story.series_id,
                            story.episode_number,
                            story.previous_episode_id,
                            story.next_episode_id,
                            story.ending_type,
                            json.dumps(story.keywords, ensure_ascii=False),
                            json.dumps(story.content_warnings, ensure_ascii=False),
                            words,
                            minutes,
                            content_hash,
                            json.dumps(provenance_payload, ensure_ascii=False),
                            now,
                            1 if is_demo else 0,
                            now,
                            now,
                        ),
                    )
                else:
                    conn.execute(
                        """
                        UPDATE stories
                        SET version = ?, language = ?, title = ?, hook = ?, story_type = ?,
                            narrative_format = ?, primary_theme = ?, secondary_themes_json = ?,
                            primary_tone = ?, humor_devices_json = ?, setting = ?, series_id = ?,
                            episode_number = ?, previous_episode_id = ?, next_episode_id = ?,
                            ending_type = ?, keywords_json = ?, content_warnings_json = ?,
                            editorial_status = 'draft', word_count = ?, reading_time_minutes = ?,
                            content_hash = ?, provenance_json = ?, imported_at = ?, updated_at = ?
                        WHERE id = ?
                        """,
                        (
                            story.version,
                            story.language,
                            story.title,
                            story.hook,
                            story.story_type,
                            story.narrative_format,
                            story.primary_theme,
                            json.dumps(story.secondary_themes, ensure_ascii=False),
                            story.primary_tone,
                            json.dumps(story.humor_devices, ensure_ascii=False),
                            story.setting,
                            story.series_id,
                            story.episode_number,
                            story.previous_episode_id,
                            story.next_episode_id,
                            story.ending_type,
                            json.dumps(story.keywords, ensure_ascii=False),
                            json.dumps(story.content_warnings, ensure_ascii=False),
                            words,
                            minutes,
                            content_hash,
                            json.dumps(provenance_payload, ensure_ascii=False),
                            now,
                            now,
                            story.id,
                        ),
                    )
                    conn.execute("DELETE FROM story_characters WHERE story_id = ?", (story.id,))
                    conn.execute("DELETE FROM story_blocks WHERE story_id = ?", (story.id,))

                for idx, ch in enumerate(story.characters):
                    conn.execute(
                        "INSERT INTO story_characters (story_id, id, name, role, traits_json, order_index) VALUES (?, ?, ?, ?, ?, ?)",
                        (story.id, ch.id, ch.name, ch.role, json.dumps(ch.traits, ensure_ascii=False), idx),
                    )

                for idx, blk in enumerate(story.content_blocks):
                    conn.execute(
                        "INSERT INTO story_blocks (id, story_id, order_index, block_type, speaker_id, text) VALUES (?, ?, ?, ?, ?, ?)",
                        (str(uuid.uuid4()), story.id, idx, blk.type, blk.speaker_id, blk.text),
                    )

                # Métadonnées internes séparées
                conn.execute(
                    """
                    INSERT INTO story_internal_metadata (story_id, internal_summary, plot_signature, source_batch_id, similarity_warnings_json, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(story_id) DO UPDATE SET
                        internal_summary = excluded.internal_summary,
                        plot_signature = excluded.plot_signature,
                        source_batch_id = excluded.source_batch_id,
                        similarity_warnings_json = excluded.similarity_warnings_json,
                        updated_at = excluded.updated_at
                    """,
                    (
                        story.id,
                        story.summary,
                        _serialize_plot_signature(story.plot_signature),
                        envelope.batch_id,
                        json.dumps(story_warnings, ensure_ascii=False),
                        now,
                    ),
                )

            # 3. Journalisation du lot d'import
            conn.execute(
                """
                INSERT INTO story_import_batches (id, batch_id, schema_version, status, manifest_json, report_json, imported_by, is_demo, created_at)
                VALUES (?, ?, ?, 'imported', ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    envelope.batch_id,
                    envelope.schema_version,
                    json.dumps(envelope.batch_manifest, ensure_ascii=False),
                    json.dumps(report, ensure_ascii=False),
                    imported_by,
                    1 if is_demo else 0,
                    now,
                ),
            )
    finally:
        conn.close()

    invalidate_public_stories_cache()
    from app.services.stories_supabase_sync import is_supabase_stories_enabled, push_story_to_supabase
    if is_supabase_stories_enabled():
        for action, story, *_rest in actions:
            if action in ("create", "upgrade"):
                push_story_to_supabase(_connect, story.id, db_path)
    return {"success": True, "status": "imported", "report": report}
