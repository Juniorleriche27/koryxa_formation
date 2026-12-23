from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime, timezone
import json
from pathlib import Path
import re
from typing import Any
import uuid

from fastapi import HTTPException, status
import httpx

from app.config import settings
from app.schemas.stories import (
    GeminiBatchImportEnvelope,
    GenerationJobRequest,
    SpiceUpStoryRequest,
)
from app.services.stories_import_service import compute_content_hash, compute_word_count_and_reading_time, import_gemini_batch
from app.services.stories_repository import (
    _connect,
    get_admin_story_detail,
    init_stories_db,
    invalidate_public_stories_cache,
)

HUMOR_GENERATION_SYSTEM_PROMPT = """Tu es un scénariste de chroniques virales francophones (style storytime TikTok, threads WhatsApp/Facebook qu'on lit jusqu'au bout et qu'on partage à ses amis en disant "Lis ça !").
Ta mission : écrire UNE histoire courte ultra-réaliste, croustillante, drôle ou pleine de tension sociale du quotidien (Afrique francophone urbaine / francophonie moderne : Lomé, Abidjan, Dakar, Cotonou, Paris...).

INTERDICTIONS ABSOLUES (CE QUI TUE UNE HISTOIRE) :
- ZÉRO jeu de mots niais ou blague forcée d'IA (ex: confondre "attrapé" et "adopté", "t'as la gale ?", blagues de chat ou de tonton).
- ZÉRO personnage caricatural ou stupide juste pour faire une blague.
- ZÉRO leçon de morale, zéro conclusion scolaire, zéro publicité.

CE QUI REND UNE HISTOIRE ADDICTIVE ET VRAIMENT DRÔLE :
1. Une situation VRAIE, gênante, piquante ou explosive où tout le monde se reconnaît :
   - Un message envoyé dans le mauvais groupe WhatsApp (bureau, famille, belle-famille).
   - Un mensonge pris en flagrant délit en temps réel (capture d'écran, croisé dans la rue, photo en arrière-plan, reçu Mobile Money).
   - Une histoire d'argent, de prêt jamais remboursé, de tontine, de jalousie, de couple ou de patron hypocrite.
2. De la SUBSTANCE : écris entre **12 et 18 blocs** (environ **300 à 450 mots** au total) pour qu'il y ait une vraie montée de tension, un retournement au milieu, et une escalade savoureuse.
3. Des dialogues qui sonnent 100 % VRAIS : français vivant, réparties sèches, mauvaise foi crédible, déni qui s'effondre face aux preuves, silences lourds, réactions humaines.
4. UNE FIN QUI CLAQUE : la dernière réplique doit être un coup de théâtre, un aveu involontaire, une preuve imparable ou une réplique assassine qui fait éclater de rire ou dire "Non, il/elle n'a pas osé !".

FORMAT DE SORTIE STRICT (JSON uniquement, sans texte autour) :
{
  "title": "Titre percutant et réaliste (max 80 caractères)",
  "hook": "Accroche croustillante qui donne immédiatement envie d'ouvrir (1-2 phrases)",
  "summary": "Résumé interne en 1 phrase",
  "setting": "Lieu et contexte précis",
  "humor_devices": ["flagrant_delit", "mauvaise_foi", "retournement_final"],
  "ending_type": "comic_reversal",
  "keywords": ["mot1", "mot2", "mot3"],
  "characters": [
    {"id": "CHAR-01", "name": "Prénom1", "role": "Rôle précis", "traits": ["Trait1", "Trait2"]},
    {"id": "CHAR-02", "name": "Prénom2", "role": "Rôle précis", "traits": ["Trait1", "Trait2"]}
  ],
  "content_blocks": [
    {"type": "narration", "speaker_id": null, "text": "..."},
    {"type": "dialogue", "speaker_id": "CHAR-01", "text": "..."},
    {"type": "dialogue", "speaker_id": "CHAR-02", "text": "..."}
  ]
}
Pour le format "chat" : utilise UNIQUEMENT type="message" (jamais "narration") avec speaker_id renseigné, comme une vraie conversation WhatsApp réaliste (12 à 18 messages).
Pour le format "dialogue" : utilise surtout type="dialogue" (avec 1 ou 2 courtes narrations d'ambiance si utile).
Pour le format "narrative_dialogue" : alterne narration vivante et dialogues secs (12 à 16 blocs)."""

HUMOR_SPICE_UP_SYSTEM_PROMPT = """Tu es un Script Doctor spécialisé en chroniques virales et comédie sociale réaliste francophone.
On te donne une histoire existante jugée trop plate, trop courte ou pas assez drôle.
Ta mission : la TRANSFORMER en une scène croustillante, crédible, nerveuse et vraiment mémorable que les lecteurs auront envie de partager sur WhatsApp.

RÈGLES :
1. INTERDICTION des blagues niaises, jeux de mots forcés ou humour enfantin.
2. Injecte du VRAI réalisme : mauvaise foi crédible, détail embarrassant, escalade de tension, réparties piquantes, et une **chute finale imparable** (preuve en main, retournement, réplique qui tue).
3. Étoffe la scène (12 à 16 blocs vivants, ~300 à 400 mots) tout en gardant les personnages existants (mêmes IDs) et le même format (narrative_dialogue, dialogue ou chat).
4. Rends le titre et l'accroche irrésistibles. Zéro morale lourde, zéro publicité.

FORMAT DE SORTIE STRICT (JSON uniquement) :
{
  "title": "Nouveau titre percutant",
  "hook": "Nouvelle accroche qui donne immédiatement envie de lire",
  "content_blocks": [
    {"type": "narration|dialogue|message", "speaker_id": "ID_EXISTANT_OU_NULL", "text": "..."}
  ]
}"""

HUMOR_STYLE_INSTRUCTIONS: dict[str, str] = {
    "punchy": "Humour vif, réparties rapides qui claquent, chute sèche et inattendue.",
    "absurd": "Escalade absurde où un petit détail banal prend des proportions ridicules mais prises très au sérieux.",
    "sarcastic": "Ironie mordante, sous-entendus savoureux, mauvaise foi olympique assumée.",
    "everyday_african": "Humour du quotidien africain francophone (Lomé, Abidjan, Dakar, Cotonou), expressions naturelles, vie de quartier, famille, transport ou bureau très authentiques.",
}


class LLMProviderFailure(RuntimeError):
    def __init__(self, provider: str, reason: str, status_code: int | None = None):
        super().__init__(f"{provider}: {reason}")
        self.provider = provider
        self.reason = reason
        self.status_code = status_code


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    text = (raw_text or "").strip()
    if not text:
        raise ValueError("Réponse vide du modèle.")
    # Retire les blocs Markdown ```json ... ```
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()
    else:
        first_brace = text.find("{")
        last_brace = text.rfind("}")
        if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
            text = text[first_brace : last_brace + 1]
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError("Le JSON retourné n'est pas un objet.")
    return parsed


def _provider_specs() -> dict[str, dict[str, str]]:
    cohere_model = (settings.COHERE_MODEL or "command-a-03-2025").strip()
    if cohere_model == "command-r-08-2024":
        cohere_model = "command-a-03-2025"
    groq_model = (settings.GROQ_MODEL or "openai/gpt-oss-120b").strip()
    if groq_model == "llama-3.3-70b-versatile":
        groq_model = "openai/gpt-oss-120b"
    return {
        "cohere": {
            "api_key": (settings.COHERE_API_KEY or "").strip(),
            "base_url": "https://api.cohere.com/v2",
            "model": cohere_model,
        },
        "groq": {
            "api_key": (settings.GROQ_API_KEY or "").strip(),
            "base_url": (settings.GROQ_BASE_URL or "https://api.groq.com/openai/v1").rstrip("/"),
            "model": groq_model,
        },
        "openrouter": {
            "api_key": (settings.OPENROUTER_API_KEY or "").strip(),
            "base_url": (settings.OPENROUTER_BASE_URL or "https://openrouter.ai/api/v1").rstrip("/"),
            "model": (settings.OPENROUTER_MODEL or "openrouter/free").strip(),
        },
    }


def get_llm_providers_status() -> dict[str, Any]:
    specs = _provider_specs()
    order = [
        p.strip().lower()
        for p in (settings.STORIES_LLM_PROVIDER_ORDER or "cohere,groq,openrouter").split(",")
        if p.strip()
    ]
    providers = []
    for name in order:
        spec = specs.get(name)
        if not spec:
            continue
        providers.append(
            {
                "name": name,
                "configured": bool(spec["api_key"]),
                "model": spec["model"],
            }
        )
    return {
        "generation_enabled": bool(settings.STORIES_GENERATION_ENABLED),
        "daily_limit": settings.STORIES_GENERATION_DAILY_LIMIT,
        "fallback_order": order,
        "providers": providers,
        "any_real_provider_configured": any(p["configured"] for p in providers),
    }


def call_llm_json_with_fallback(
    system_prompt: str,
    user_prompt: str,
    preferred_provider: str | None = None,
    temperature: float = 0.9,
    max_tokens: int = 1400,
) -> tuple[dict[str, Any], str, str, dict[str, Any], list[dict[str, Any]]]:
    """
    Appelle les fournisseurs LLM configurés dans l'ordre (par défaut: cohere -> groq -> openrouter).
    Si un fournisseur renvoie 429 (quota atteint), 402, 5xx, timeout ou JSON invalide,
    bascule automatiquement sur le fournisseur suivant.
    """
    specs = _provider_specs()
    order = [
        p.strip().lower()
        for p in (settings.STORIES_LLM_PROVIDER_ORDER or "groq,cohere,openrouter").split(",")
        if p.strip() and p.strip().lower() in specs
    ]
    # Par défaut (si aucun fournisseur prioritaire n'est forcé), privilégier Groq (plus naturel/drôle que Cohere)
    if not preferred_provider and "groq" in order and specs["groq"]["api_key"]:
        order = ["groq"] + [p for p in order if p != "groq"]
    if preferred_provider:
        pref = preferred_provider.strip().lower()
        if pref in specs:
            order = [pref] + [p for p in order if p != pref]

    attempts_log: list[dict[str, Any]] = []
    timeout = float(settings.STORIES_LLM_TIMEOUT_SECONDS or 45)

    for provider_name in order:
        spec = specs[provider_name]
        if not spec["api_key"]:
            attempts_log.append({"provider": provider_name, "status": "skipped", "reason": "api_key_missing"})
            continue

        headers = {
            "Authorization": f"Bearer {spec['api_key']}",
            "Content-Type": "application/json",
        }
        if provider_name == "openrouter":
            headers["HTTP-Referer"] = settings.FRONTEND_URL or "https://formation.koryxa.fr"
            headers["X-Title"] = "KORYXA Formation Histoires"

        payload: dict[str, Any] = {
            "model": spec["model"],
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if provider_name in ("groq", "openrouter"):
            payload["response_format"] = {"type": "json_object"}
        elif provider_name == "cohere":
            payload["response_format"] = {"type": "json_object"}

        endpoint_url = (
            f"{spec['base_url']}/chat"
            if provider_name == "cohere"
            else f"{spec['base_url']}/chat/completions"
        )

        try:
            with httpx.Client(timeout=timeout) as client:
                resp = client.post(endpoint_url, json=payload, headers=headers)

            if resp.status_code in (402, 429):
                attempts_log.append(
                    {
                        "provider": provider_name,
                        "model": spec["model"],
                        "status": "quota_or_rate_limited",
                        "http_status": resp.status_code,
                    }
                )
                continue

            if resp.status_code >= 400:
                attempts_log.append(
                    {
                        "provider": provider_name,
                        "model": spec["model"],
                        "status": "http_error",
                        "http_status": resp.status_code,
                        "detail": resp.text[:240],
                    }
                )
                continue

            data = resp.json()
            if provider_name == "cohere":
                msg_content = (data.get("message") or {}).get("content") or []
                if isinstance(msg_content, list):
                    content = "".join(
                        part.get("text", "") for part in msg_content if isinstance(part, dict)
                    )
                else:
                    content = str(msg_content)
                raw_usage = (data.get("usage") or {}).get("tokens") or {}
                usage = {
                    "prompt_tokens": raw_usage.get("input_tokens"),
                    "completion_tokens": raw_usage.get("output_tokens"),
                    "estimated_cost_usd": None,
                    "cost_status": "unknown_pricing_not_configured",
                }
            else:
                choice_msg = (data.get("choices") or [{}])[0].get("message") or {}
                content = choice_msg.get("content") or ""
                if isinstance(content, list):
                    content = "".join(
                        part.get("text", "") for part in content if isinstance(part, dict)
                    )
                if not str(content).strip() and choice_msg.get("reasoning"):
                    content = str(choice_msg.get("reasoning"))
                raw_usage = data.get("usage") or {}
                usage = {
                    "prompt_tokens": raw_usage.get("prompt_tokens"),
                    "completion_tokens": raw_usage.get("completion_tokens"),
                    "estimated_cost_usd": None,
                    "cost_status": "unknown_pricing_not_configured",
                }

            parsed = _extract_json_object(str(content))
            actual_model = str(data.get("model") or spec["model"])
            attempts_log.append(
                {
                    "provider": provider_name,
                    "model": actual_model,
                    "status": "success",
                }
            )
            return parsed, provider_name, actual_model, usage, attempts_log

        except httpx.TimeoutException:
            attempts_log.append({"provider": provider_name, "model": spec["model"], "status": "timeout"})
            continue
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            attempts_log.append(
                {
                    "provider": provider_name,
                    "model": spec["model"],
                    "status": "error",
                    "detail": str(exc)[:200],
                }
            )
            continue

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "message": "Tous les fournisseurs LLM configurés ont échoué ou atteint leur quota. La bibliothèque existante reste pleinement utilisable.",
            "attempts": attempts_log,
        },
    )


class StoryGenerationProvider(ABC):
    provider_name: str = "abstract"
    model_name: str = "unknown"

    @abstractmethod
    def generate_envelope(
        self, request: GenerationJobRequest
    ) -> tuple[GeminiBatchImportEnvelope, dict[str, Any], list[dict[str, Any]]]:
        """Retourne (enveloppe JSON compatible import, métadonnées d'usage, journal des tentatives)."""


class SimulatedStoryGenerationProvider(StoryGenerationProvider):
    """Fournisseur simulé pour vérifications locales uniquement (0 appel API payant)."""

    provider_name = "simulated"
    model_name = "simulated-story-v1"

    def generate_envelope(
        self, request: GenerationJobRequest
    ) -> tuple[GeminiBatchImportEnvelope, dict[str, Any], list[dict[str, Any]]]:
        suffix = uuid.uuid4().hex[:6].upper()
        story_id = f"KXF-SIM-{suffix}"
        char1 = f"CHAR-{story_id}-01"
        char2 = f"CHAR-{story_id}-02"
        block_type = "message" if request.narrative_format == "chat" else "dialogue"
        blocks = (
            [
                {"type": "message", "speaker_id": char1, "text": "Tu es encore en retard ?"},
                {"type": "message", "speaker_id": char2, "text": "Non, je suis arrivé en avance pour demain."},
                {"type": "message", "speaker_id": char1, "text": "Tu es toujours sous la douche, je reconnais l'écho."},
            ]
            if block_type == "message"
            else [
                {"type": "narration", "speaker_id": None, "text": "La pluie venait de s'arrêter sur l'avenue."},
                {"type": "dialogue", "speaker_id": char1, "text": "Tu crois vraiment qu'on va finir avant 18h ?"},
                {"type": "dialogue", "speaker_id": char2, "text": "Si tu poses ton téléphone cinq minutes, oui."},
            ]
        )
        envelope = GeminiBatchImportEnvelope(
            schema_version="1.0",
            batch_id=f"SIM-BATCH-{suffix}",
            series=[],
            batch_manifest={"source": "simulated_provider", "note": "Vérification locale uniquement"},
            stories=[
                {
                    "id": story_id,
                    "version": 1,
                    "language": "fr",
                    "title": f"Histoire simulée ({request.theme})",
                    "hook": "Une scène de test générée localement sans aucun appel API payant.",
                    "summary": "Résumé interne de vérification locale.",
                    "story_type": "standalone",
                    "narrative_format": request.narrative_format,
                    "primary_theme": request.theme,
                    "secondary_themes": [],
                    "primary_tone": request.tone,
                    "humor_devices": ["ironie_douce"],
                    "setting": "Lomé, fin d'après-midi",
                    "characters": [
                        {"id": char1, "name": "Kofi", "role": "Collègue", "traits": ["Curieux"]},
                        {"id": char2, "name": "Amina", "role": "Amie", "traits": ["Pragmatique"]},
                    ],
                    "content_blocks": blocks,
                    "series_id": None,
                    "episode_number": None,
                    "previous_episode_id": None,
                    "next_episode_id": None,
                    "ending_type": "comic_reversal",
                    "plot_signature": f"sim-{request.theme}-{suffix}",
                    "keywords": [request.theme, "simulation"],
                    "content_warnings": [],
                    "editorial_status": "draft",
                    "provenance": {"provider": self.provider_name, "model": self.model_name},
                }
            ],
        )
        usage = {
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "estimated_cost_usd": None,
            "cost_status": "zero_simulated",
        }
        return envelope, usage, [{"provider": "simulated", "model": self.model_name, "status": "success"}]


class MultiProviderStoryLLMProvider(StoryGenerationProvider):
    """Fournisseur réel multi-LLM avec bascule automatique Cohere -> Groq -> OpenRouter."""

    provider_name = "multi_llm"
    model_name = "auto"

    def generate_envelope(
        self, request: GenerationJobRequest
    ) -> tuple[GeminiBatchImportEnvelope, dict[str, Any], list[dict[str, Any]]]:
        suffix = uuid.uuid4().hex[:6].upper()
        story_id = f"KXF-AI-{suffix}"

        user_prompt = (
            f"Écris une histoire courte très drôle et ultra-réaliste en français.\n"
            f"- Thème principal : {request.theme}\n"
            f"- Tonalité : {request.tone}\n"
            f"- Format narratif : {request.narrative_format}\n"
        )
        if request.writing_style == "linear":
            user_prompt += (
                "- STYLE OBLIGATOIRE : HISTOIRE LINÉAIRE (récit continu comme une vraie nouvelle / chronique).\n"
                "  Écris 6 à 9 paragraphes narratifs fluides et vivants (type='narration', speaker_id=null) qui racontent toute l'histoire du début à la chute finale.\n"
                "  Tu peux intégrer quelques paroles directement dans les paragraphes avec des guillemets (« ... »), mais NE fais PAS une suite de bulles de chat.\n"
            )
        if request.custom_instruction:
            user_prompt += f"- Consigne spéciale de l'éditeur : {request.custom_instruction.strip()}\n"

        parsed, provider_used, model_used, usage, attempts_log = call_llm_json_with_fallback(
            system_prompt=HUMOR_GENERATION_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            preferred_provider=request.preferred_provider,
            temperature=0.88,
            max_tokens=2400,
        )
        self.provider_name = provider_used
        self.model_name = model_used

        # Certains modèles enveloppent la réponse dans {"stories": [{...}]} ou {"story": {...}}
        if isinstance(parsed.get("stories"), list) and parsed["stories"] and isinstance(parsed["stories"][0], dict):
            parsed = parsed["stories"][0]
        elif isinstance(parsed.get("story"), dict):
            parsed = parsed["story"]

        raw_chars = parsed.get("characters") or parsed.get("personnages") or []
        char_id_map: dict[str, str] = {}
        char_name_map: dict[str, str] = {}
        normalized_chars = []
        for idx, ch in enumerate(raw_chars[:8], start=1):
            if isinstance(ch, str):
                ch = {"id": f"CHAR-{idx:02d}", "name": ch}
            if not isinstance(ch, dict):
                continue
            old_id = str(ch.get("id") or f"CHAR-{idx:02d}")
            new_id = f"CHAR-{story_id}-{idx:02d}"
            name = str(ch.get("name") or ch.get("nom") or f"Personnage {idx}")[:80]
            char_id_map[old_id] = new_id
            char_name_map[name.strip().lower()] = new_id
            normalized_chars.append(
                {
                    "id": new_id,
                    "name": name,
                    "role": str(ch.get("role") or "Protagoniste")[:120],
                    "traits": [str(t)[:60] for t in (ch.get("traits") or [])[:5]],
                }
            )

        raw_blocks = (
            parsed.get("content_blocks")
            or parsed.get("blocks")
            or parsed.get("messages")
            or parsed.get("dialogue")
            or parsed.get("dialogues")
            or parsed.get("conversation")
            or []
        )
        normalized_blocks = []
        for idx, blk in enumerate(raw_blocks):
            if isinstance(blk, str) and blk.strip():
                btype = "message" if request.narrative_format == "chat" else "narration"
                sp = normalized_chars[idx % len(normalized_chars)]["id"] if (btype == "message" and normalized_chars) else None
                normalized_blocks.append({"type": btype, "speaker_id": sp, "text": blk.strip()})
                continue
            if not isinstance(blk, dict):
                continue
            btype = str(blk.get("type") or "dialogue").strip().lower()
            if request.narrative_format == "chat":
                btype = "message"
            elif btype not in ("narration", "dialogue", "message"):
                btype = "dialogue"
            raw_sp = blk.get("speaker_id") or blk.get("speaker") or blk.get("character_id") or blk.get("sender")
            mapped_sp = None
            if raw_sp:
                sp_str = str(raw_sp).strip()
                mapped_sp = char_id_map.get(sp_str) or char_name_map.get(sp_str.lower())
            if btype in ("dialogue", "message") and not mapped_sp and normalized_chars:
                mapped_sp = normalized_chars[idx % len(normalized_chars)]["id"]
            if btype == "narration":
                mapped_sp = None
            text = str(
                blk.get("text")
                or blk.get("content")
                or blk.get("message")
                or blk.get("line")
                or blk.get("texte")
                or ""
            ).strip()
            if text:
                normalized_blocks.append({"type": btype, "speaker_id": mapped_sp, "text": text})

        if not normalized_blocks:
            fallback_text = str(parsed.get("text") or parsed.get("content") or parsed.get("body") or "").strip()
            if fallback_text:
                btype = "message" if request.narrative_format == "chat" else "narration"
                sp = normalized_chars[0]["id"] if (btype == "message" and normalized_chars) else None
                normalized_blocks.append({"type": btype, "speaker_id": sp, "text": fallback_text})

        if not normalized_blocks:
            raise ValueError(
                f"Le modèle ({provider_used}/{model_used}) a renvoyé un JSON sans blocs exploitables. Clés reçues : {list(parsed.keys())}"
            )

        ending = str(parsed.get("ending_type") or "comic_reversal")
        valid_endings = {
            "comic_reversal",
            "misunderstanding_resolved",
            "emotional_resolution",
            "ironic_observation",
            "open_resolution",
            "cliffhanger",
        }
        if ending not in valid_endings:
            ending = "comic_reversal"

        envelope = GeminiBatchImportEnvelope(
            schema_version="1.0",
            batch_id=f"AI-BATCH-{suffix}",
            series=[],
            batch_manifest={
                "source": "multi_llm_fallback",
                "provider_used": provider_used,
                "model_used": model_used,
                "attempts": attempts_log,
            },
            stories=[
                {
                    "id": story_id,
                    "version": 1,
                    "language": "fr",
                    "title": str(parsed.get("title") or f"Histoire {request.theme}")[:180],
                    "hook": str(parsed.get("hook") or "Une scène du quotidien qui dérape vite.")[:400],
                    "summary": str(parsed.get("summary") or "")[:600],
                    "story_type": "standalone",
                    "narrative_format": request.narrative_format,
                    "primary_theme": request.theme,
                    "secondary_themes": [],
                    "primary_tone": request.tone,
                    "humor_devices": [str(x)[:60] for x in (parsed.get("humor_devices") or ["chute_inattendue"])[:6]],
                    "setting": str(parsed.get("setting") or "Quotidien urbain")[:240],
                    "characters": normalized_chars,
                    "content_blocks": normalized_blocks,
                    "series_id": None,
                    "episode_number": None,
                    "previous_episode_id": None,
                    "next_episode_id": None,
                    "ending_type": ending,
                    "plot_signature": f"ai-{provider_used}-{request.theme}-{suffix}",
                    "keywords": [str(k)[:40] for k in (parsed.get("keywords") or [request.theme, "humour"])[:8]],
                    "content_warnings": [],
                    "editorial_status": "draft",
                    "provenance": {
                        "provider": provider_used,
                        "model": model_used,
                        "fallback_attempts": attempts_log,
                    },
                }
            ],
        )
        return envelope, usage, attempts_log


def _check_daily_budget(conn: Any, now: str, request_meta: dict[str, str], created_by: str) -> None:
    today_prefix = now[:10]
    today_count = conn.execute(
        "SELECT COUNT(*) FROM story_generation_jobs WHERE created_at LIKE ? AND status IN ('running', 'validated', 'draft_saved')",
        (f"{today_prefix}%",),
    ).fetchone()[0]
    if today_count >= settings.STORIES_GENERATION_DAILY_LIMIT:
        job_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO story_generation_jobs (
                id, idempotency_key, request_theme, request_tone, request_format,
                status, provider_name, attempts, max_attempts, cost_status, error_message, created_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 'budget_blocked', ?, 0, ?, 'unknown', ?, ?, ?, ?)
            """,
            (
                job_id,
                request_meta["idempotency_key"],
                request_meta["theme"],
                request_meta["tone"],
                request_meta["format"],
                request_meta["provider"],
                settings.STORIES_GENERATION_MAX_ATTEMPTS,
                f"Plafond journalier atteint ({settings.STORIES_GENERATION_DAILY_LIMIT})",
                created_by,
                now,
                now,
            ),
        )
        conn.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Plafond journalier de génération atteint. La bibliothèque existante reste pleinement utilisable.",
        )


def run_generation_job(
    request: GenerationJobRequest,
    created_by: str = "admin",
    db_path: Path | None = None,
) -> dict[str, Any]:
    """
    Flux complet :
    bibliothèque -> besoin -> budget -> concurrence/idempotence -> génération (Cohere -> Groq -> OpenRouter) -> validation -> brouillon.
    Désactivé par défaut tant que STORIES_GENERATION_ENABLED=False (sauf provider simulé explicite en test).
    """
    init_stories_db(db_path)
    now = datetime.now(timezone.utc).isoformat()

    if not settings.STORIES_GENERATION_ENABLED and not request.use_simulated_provider:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La génération par API est désactivée (STORIES_GENERATION_ENABLED=false).",
        )

    conn = _connect(db_path)
    try:
        existing = conn.execute(
            "SELECT * FROM story_generation_jobs WHERE idempotency_key = ?",
            (request.idempotency_key,),
        ).fetchone()
        if existing:
            return {"deduplicated": True, "job": dict(existing)}

        _check_daily_budget(
            conn,
            now,
            {
                "idempotency_key": request.idempotency_key,
                "theme": request.theme,
                "tone": request.tone,
                "format": request.narrative_format,
                "provider": "simulated" if request.use_simulated_provider else settings.STORIES_LLM_PROVIDER_ORDER,
            },
            created_by,
        )

        provider: StoryGenerationProvider = (
            SimulatedStoryGenerationProvider()
            if request.use_simulated_provider
            else MultiProviderStoryLLMProvider()
        )

        job_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO story_generation_jobs (
                id, idempotency_key, request_theme, request_tone, request_format,
                status, provider_name, model_name, attempts, max_attempts, cost_status, created_by, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 'running', ?, ?, 1, ?, 'unknown', ?, ?, ?)
            """,
            (
                job_id,
                request.idempotency_key,
                request.theme,
                request.tone,
                request.narrative_format,
                provider.provider_name,
                provider.model_name,
                settings.STORIES_GENERATION_MAX_ATTEMPTS,
                created_by,
                now,
                now,
            ),
        )
        conn.commit()
    finally:
        conn.close()

    attempts_log: list[dict[str, Any]] = []
    try:
        envelope, usage, attempts_log = provider.generate_envelope(request)
        import_res = import_gemini_batch(
            envelope=envelope,
            dry_run=False,
            allow_version_upgrade=False,
            imported_by=f"generation:{provider.provider_name}",
            is_demo=request.use_simulated_provider,
            db_path=db_path,
        )
        generated_id = envelope.stories[0].id if envelope.stories else None
        final_status = "draft_saved" if import_res["success"] else "rejected"
        err = None if import_res["success"] else "Validation ou conflit détecté à l'import"
    except HTTPException as exc:
        generated_id = None
        usage = {"prompt_tokens": None, "completion_tokens": None, "estimated_cost_usd": None, "cost_status": "unknown"}
        final_status = "failed"
        err = json.dumps(exc.detail, ensure_ascii=False) if isinstance(exc.detail, dict) else str(exc.detail)
    except Exception as exc:
        generated_id = None
        usage = {"prompt_tokens": None, "completion_tokens": None, "estimated_cost_usd": None, "cost_status": "unknown"}
        final_status = "failed"
        err = str(exc)

    conn = _connect(db_path)
    try:
        conn.execute(
            """
            UPDATE story_generation_jobs
            SET status = ?, provider_name = ?, model_name = ?, attempts = ?,
                prompt_tokens = ?, completion_tokens = ?,
                estimated_cost_usd = ?, cost_status = ?, generated_story_id = ?,
                error_message = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                final_status,
                provider.provider_name,
                provider.model_name,
                max(1, len(attempts_log)),
                usage.get("prompt_tokens"),
                usage.get("completion_tokens"),
                usage.get("estimated_cost_usd"),
                usage.get("cost_status", "unknown"),
                generated_id,
                err,
                datetime.now(timezone.utc).isoformat(),
                job_id,
            ),
        )
        conn.commit()
        saved = dict(conn.execute("SELECT * FROM story_generation_jobs WHERE id = ?", (job_id,)).fetchone())
    finally:
        conn.close()

    from app.services.stories_supabase_sync import push_generation_job_to_supabase
    push_generation_job_to_supabase(saved)
    return {"deduplicated": False, "job": saved, "attempts": attempts_log}


def spice_up_existing_story(
    story_id: str,
    request: SpiceUpStoryRequest,
    created_by: str = "admin",
    db_path: Path | None = None,
) -> dict[str, Any]:
    """
    Réécrit une histoire existante pour la rendre vraiment drôle (Script Doctor Humour)
    via la chaîne Cohere -> Groq -> OpenRouter, incrémente sa version et la passe en brouillon
    pour relecture avant publication.
    """
    init_stories_db(db_path)
    if not settings.STORIES_GENERATION_ENABLED and not request.use_simulated_provider:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="L'enrichissement par API est désactivé (STORIES_GENERATION_ENABLED=false).",
        )

    existing = get_admin_story_detail(story_id, db_path=db_path)
    if not existing:
        raise HTTPException(status_code=404, detail="Histoire introuvable.")

    now = datetime.now(timezone.utc).isoformat()
    idem_key = f"spice-{story_id}-{uuid.uuid4().hex[:8]}"

    conn = _connect(db_path)
    try:
        _check_daily_budget(
            conn,
            now,
            {
                "idempotency_key": idem_key,
                "theme": existing["primary_theme"],
                "tone": existing["primary_tone"],
                "format": existing["narrative_format"],
                "provider": "simulated" if request.use_simulated_provider else settings.STORIES_LLM_PROVIDER_ORDER,
            },
            created_by,
        )
    finally:
        conn.close()

    style_desc = HUMOR_STYLE_INSTRUCTIONS.get(request.humor_style, HUMOR_STYLE_INSTRUCTIONS["punchy"])

    if request.use_simulated_provider:
        provider_used = "simulated"
        model_used = "simulated-spice-v1"
        usage = {"prompt_tokens": 0, "completion_tokens": 0, "estimated_cost_usd": None, "cost_status": "zero_simulated"}
        attempts_log = [{"provider": "simulated", "model": model_used, "status": "success"}]
        spiced_title = f"{existing['title']} (Version pimentée)"
        spiced_hook = f"{existing['hook']} Spoiler : personne n'a vu venir la chute."
        spiced_blocks = list(existing["content_blocks"])
        if spiced_blocks:
            last_speaker = spiced_blocks[-1].get("speaker_id")
            btype = "message" if existing["narrative_format"] == "chat" else "dialogue"
            spiced_blocks.append(
                {
                    "type": btype,
                    "speaker_id": last_speaker,
                    "text": "Et c'est exactement à ce moment-là que tout le quartier a éclaté de rire.",
                }
            )
    else:
        story_payload_for_llm = {
            "title": existing["title"],
            "hook": existing["hook"],
            "setting": existing["setting"],
            "narrative_format": existing["narrative_format"],
            "characters": existing["characters"],
            "content_blocks": [
                {"type": b["type"], "speaker_id": b.get("speaker_id"), "text": b["text"]}
                for b in existing["content_blocks"]
            ],
        }
        user_prompt = (
            f"Style d'humour demandé : {style_desc}\n"
            + (f"Consigne supplémentaire : {request.custom_instruction.strip()}\n" if request.custom_instruction else "")
            + "\nVoici l'histoire à pimenter en JSON :\n"
            + json.dumps(story_payload_for_llm, ensure_ascii=False, indent=2)
        )
        parsed, provider_used, model_used, usage, attempts_log = call_llm_json_with_fallback(
            system_prompt=HUMOR_SPICE_UP_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            preferred_provider=request.preferred_provider,
            temperature=0.88,
            max_tokens=2400,
        )
        spiced_title = str(parsed.get("title") or existing["title"]).strip()[:180]
        spiced_hook = str(parsed.get("hook") or existing["hook"]).strip()[:400]
        valid_char_ids = {c["id"] for c in existing["characters"]}
        spiced_blocks = []
        for blk in parsed.get("content_blocks") or []:
            btype = str(blk.get("type") or "dialogue").strip().lower()
            if existing["narrative_format"] == "chat":
                btype = "message"
            elif btype not in ("narration", "dialogue", "message"):
                btype = "dialogue"
            sp_id = blk.get("speaker_id")
            if btype == "narration":
                sp_id = None
            elif sp_id not in valid_char_ids and existing["characters"]:
                sp_id = existing["characters"][0]["id"]
            txt = str(blk.get("text") or "").strip()
            if txt:
                spiced_blocks.append({"type": btype, "speaker_id": sp_id, "text": txt})
        if not spiced_blocks:
            raise HTTPException(status_code=502, detail="Le modèle n'a retourné aucun bloc exploitable.")

    # Recalcul mots / durée / hash et sauvegarde en brouillon (version + 1)
    all_text = " ".join([spiced_title, spiced_hook, *(b["text"] for b in spiced_blocks)])
    words = len(re.findall(r"\S+", all_text))
    minutes = max(1, round(words / 200))
    new_version = int(existing["version"]) + 1
    provenance = dict(existing.get("provenance") or {})
    provenance["last_spiced_at"] = now
    provenance["last_spiced_by"] = created_by
    provenance["last_spiced_provider"] = provider_used
    provenance["last_spiced_model"] = model_used
    provenance["last_spiced_style"] = request.humor_style

    job_id = str(uuid.uuid4())
    conn = _connect(db_path)
    try:
        with conn:
            conn.execute(
                """
                UPDATE stories
                SET version = ?, title = ?, hook = ?, word_count = ?, reading_time_minutes = ?,
                    editorial_status = 'draft', provenance_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    new_version,
                    spiced_title,
                    spiced_hook,
                    words,
                    minutes,
                    json.dumps(provenance, ensure_ascii=False),
                    now,
                    story_id,
                ),
            )
            conn.execute("DELETE FROM story_blocks WHERE story_id = ?", (story_id,))
            for idx, blk in enumerate(spiced_blocks):
                conn.execute(
                    "INSERT INTO story_blocks (id, story_id, order_index, block_type, speaker_id, text) VALUES (?, ?, ?, ?, ?, ?)",
                    (str(uuid.uuid4()), story_id, idx, blk["type"], blk.get("speaker_id"), blk["text"]),
                )
            conn.execute(
                """
                INSERT INTO story_generation_jobs (
                    id, idempotency_key, request_theme, request_tone, request_format,
                    status, provider_name, model_name, attempts, max_attempts,
                    prompt_tokens, completion_tokens, estimated_cost_usd, cost_status,
                    generated_story_id, created_by, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'draft_saved', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    job_id,
                    idem_key,
                    existing["primary_theme"],
                    existing["primary_tone"],
                    existing["narrative_format"],
                    provider_used,
                    model_used,
                    max(1, len(attempts_log)),
                    settings.STORIES_GENERATION_MAX_ATTEMPTS,
                    usage.get("prompt_tokens"),
                    usage.get("completion_tokens"),
                    usage.get("estimated_cost_usd"),
                    usage.get("cost_status", "unknown"),
                    story_id,
                    created_by,
                    now,
                    now,
                ),
            )
    finally:
        conn.close()

    invalidate_public_stories_cache()
    from app.services.stories_supabase_sync import push_story_to_supabase
    push_story_to_supabase(_connect, story_id, db_path)
    updated = get_admin_story_detail(story_id, db_path=db_path)
    return {
        "story": updated,
        "provider_used": provider_used,
        "model_used": model_used,
        "usage": usage,
        "attempts": attempts_log,
        "job_id": job_id,
    }


def list_generation_jobs(limit: int = 30, db_path: Path | None = None) -> list[dict[str, Any]]:
    init_stories_db(db_path)
    conn = _connect(db_path)
    try:
        rows = conn.execute("SELECT * FROM story_generation_jobs ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    finally:
        conn.close()
    return [dict(r) for r in rows]
