from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.services.stories_repository import _connect, _public_story_card, init_stories_db

RECOMMENDATION_VERSION = "rules-v1.0"


def _freshness_bonus(published_at: str | None) -> float:
    if not published_at:
        return 0.0
    try:
        dt = datetime.fromisoformat(published_at.replace("Z", "+00:00"))
        age_days = max(0.0, (datetime.now(timezone.utc) - dt).total_seconds() / 86400.0)
        return max(0.0, 2.0 - (age_days / 15.0))
    except Exception:
        return 0.0


def recommend_stories(
    session_id: str | None = None,
    current_story_id: str | None = None,
    limit: int = 6,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """
    Moteur de recommandation explicable SANS appel IA génératif.
    Séparé de l'affichage pour permettre une évolution ultérieure.
    """
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        pub_rows = conn.execute(
            """
            SELECT * FROM stories
            WHERE editorial_status = 'published'
            ORDER BY is_featured DESC, featured_rank ASC, published_at DESC
            """
        ).fetchall()

        history_rows = []
        if session_id:
            history_rows = conn.execute(
                """
                SELECT h.story_id, h.series_id, h.episode_number, h.completed, h.max_progress_pct,
                       s.primary_theme, s.primary_tone, s.narrative_format, s.reading_time_minutes
                FROM story_reading_history h
                JOIN stories s ON s.id = h.story_id
                WHERE h.session_id = ?
                ORDER BY h.last_read_at DESC
                """,
                (session_id,),
            ).fetchall()
    finally:
        conn.close()

    candidates = [r for r in pub_rows if r["id"] != current_story_id]
    if not candidates:
        return {
            "recommendation_version": RECOMMENDATION_VERSION,
            "visitor_profile": "returning" if history_rows else "new",
            "items": [],
        }

    read_ids = {h["story_id"] for h in history_rows}
    completed_ids = {h["story_id"] for h in history_rows if h["completed"]}

    # Séries en cours : trouver l'épisode suivant non lu
    next_series_episode_ids: set[str] = set()
    if history_rows:
        highest_ep_by_series: dict[str, int] = {}
        for h in history_rows:
            if h["series_id"] and h["episode_number"] is not None:
                prev = highest_ep_by_series.get(h["series_id"], 0)
                if h["completed"]:
                    highest_ep_by_series[h["series_id"]] = max(prev, int(h["episode_number"]))
        for r in candidates:
            if r["series_id"] in highest_ep_by_series and r["episode_number"] is not None:
                if int(r["episode_number"]) == highest_ep_by_series[r["series_id"]] + 1 and r["id"] not in completed_ids:
                    next_series_episode_ids.add(r["id"])

    # Préférences implicites observées (uniquement sur lectures passées réelles)
    theme_prefs = Counter(h["primary_theme"] for h in history_rows)
    tone_prefs = Counter(h["primary_tone"] for h in history_rows)
    format_prefs = Counter(h["narrative_format"] for h in history_rows)
    recent_themes = [h["primary_theme"] for h in history_rows[:2]]

    scored: list[tuple[float, str, dict[str, Any]]] = []
    is_returning = bool(history_rows)

    for row in candidates:
        score = 0.0
        reasons: list[str] = []

        if row["id"] in next_series_episode_ids:
            score += 10.0
            reasons.append("Suite de votre série en cours")

        if row["is_featured"]:
            score += 3.0
            reasons.append("Sélection éditoriale")

        fresh = _freshness_bonus(row["published_at"])
        score += fresh
        if fresh >= 1.2:
            reasons.append("Publication récente")

        if is_returning:
            if row["id"] not in read_ids:
                score += 4.0
                reasons.append("Nouveau pour vous")
            elif row["id"] not in completed_ids:
                score += 2.0
                reasons.append("Lecture à reprendre")
            else:
                score -= 5.0

            if theme_prefs.get(row["primary_theme"], 0) > 0:
                score += min(2.5, theme_prefs[row["primary_theme"]] * 1.0)
                reasons.append("Thème apprécié")
            if tone_prefs.get(row["primary_tone"], 0) > 0:
                score += 1.0
            if format_prefs.get(row["narrative_format"], 0) > 0:
                score += 0.8

            # Évite la répétition excessive du tout dernier thème lu
            if len(recent_themes) >= 2 and recent_themes[0] == recent_themes[1] == row["primary_theme"]:
                score -= 2.0

        card = _public_story_card(row)
        card["recommendation_reason"] = reasons[0] if reasons else "Découverte du catalogue"
        scored.append((score, row["primary_theme"], card))

    scored.sort(key=lambda item: item[0], reverse=True)

    # Diversité : au maximum 2 histoires du même thème dans la sélection, + 1 part de découverte
    selected: list[dict[str, Any]] = []
    theme_counts: Counter[str] = Counter()
    deferred: list[dict[str, Any]] = []

    for _score, theme, card in scored:
        if len(selected) >= limit:
            break
        if theme_counts[theme] < 2:
            selected.append(card)
            theme_counts[theme] += 1
        else:
            deferred.append(card)

    # Complète si besoin avec les éléments différés
    for card in deferred:
        if len(selected) >= limit:
            break
        selected.append(card)

    return {
        "recommendation_version": RECOMMENDATION_VERSION,
        "visitor_profile": "returning" if is_returning else "new",
        "items": selected,
    }


def discover_one_story(session_id: str | None = None, db_path: Path | None = None) -> dict[str, Any] | None:
    rec = recommend_stories(session_id=session_id, limit=1, db_path=db_path)
    return rec["items"][0] if rec["items"] else None
