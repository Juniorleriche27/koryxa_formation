import copy
import json
import os
from pathlib import Path
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("SUPABASE_URL", "")
os.environ.setdefault("SUPABASE_KEY", "")
os.environ.setdefault("SUPABASE_JWT_SECRET", "")

fake_database = types.ModuleType("app.database")
fake_database.supabase = None
fake_database.get_service_supabase = lambda: None
sys.modules.setdefault("app.database", fake_database)

from app.routers import stories as stories_router
from app.schemas.stories import GeminiBatchImportEnvelope, GenerationJobRequest, StoryEventInput
from app.services.stories_analytics_service import get_analytics_dashboard, record_story_event
from app.services.stories_generation_service import run_generation_job
from app.services.stories_import_service import import_gemini_batch
from app.services.stories_recommendation_service import recommend_stories
from app.services.stories_repository import (
    get_published_series_detail,
    get_published_story_detail,
    invalidate_public_stories_cache,
    list_published_stories,
    update_story_status,
)


class StoriesModuleVerificationTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmpdir.name) / "test_stories.db"
        invalidate_public_stories_cache()
        demo_path = ROOT / "backend" / "data" / "demo_stories_batch.json"
        self.demo_raw = json.loads(demo_path.read_text(encoding="utf-8"))

    def tearDown(self):
        invalidate_public_stories_cache()
        self.tmpdir.cleanup()

    def test_01_valid_import_draft_isolation_and_no_reimport_duplicates(self):
        envelope = GeminiBatchImportEnvelope.model_validate(self.demo_raw)
        # Dry run d'abord
        preview = import_gemini_batch(envelope, dry_run=True, is_demo=True, db_path=self.db_path)
        self.assertTrue(preview["success"])
        self.assertEqual(len(preview["report"]["to_create"]), 4)
        self.assertEqual(list_published_stories(db_path=self.db_path)["total"], 0)

        # Import réel
        res = import_gemini_batch(envelope, dry_run=False, is_demo=True, db_path=self.db_path)
        self.assertTrue(res["success"])
        self.assertEqual(res["status"], "imported")
        self.assertEqual(len(res["report"]["to_create"]), 4)

        # Brouillons inaccessibles publiquement
        self.assertEqual(list_published_stories(db_path=self.db_path)["total"], 0)
        self.assertIsNone(get_published_story_detail("KXF-DEMO-H-0001", db_path=self.db_path))
        self.assertIsNone(get_published_series_detail("KXF-SER-DEMO-01", db_path=self.db_path))

        # Réimport identique : 0 doublon, tout ignoré proprement
        res2 = import_gemini_batch(envelope, dry_run=False, is_demo=True, db_path=self.db_path)
        self.assertTrue(res2["success"])
        self.assertEqual(len(res2["report"]["to_create"]), 0)
        self.assertEqual(len(res2["report"]["skipped_identical"]), 4)

    def test_02_invalid_schema_rejected(self):
        bad_version = copy.deepcopy(self.demo_raw)
        bad_version["schema_version"] = "9.9"
        with self.assertRaises(ValidationError):
            GeminiBatchImportEnvelope.model_validate(bad_version)

        bad_standalone = copy.deepcopy(self.demo_raw)
        bad_standalone["stories"][0]["series_id"] = "KXF-SER-DEMO-01"
        with self.assertRaises(ValidationError):
            GeminiBatchImportEnvelope.model_validate(bad_standalone)

    def test_03_version_conflict_upgrade_and_downgrade_rules(self):
        envelope = GeminiBatchImportEnvelope.model_validate(self.demo_raw)
        import_gemini_batch(envelope, dry_run=False, is_demo=True, db_path=self.db_path)

        # Même version, contenu différent -> conflit
        modified_same_ver = copy.deepcopy(self.demo_raw)
        modified_same_ver["stories"][0]["title"] = "Titre modifié sans changer de version"
        res_conflict = import_gemini_batch(
            GeminiBatchImportEnvelope.model_validate(modified_same_ver),
            dry_run=False,
            db_path=self.db_path,
        )
        self.assertFalse(res_conflict["success"])
        self.assertEqual(res_conflict["report"]["conflicts"][0]["reason"], "same_version_different_content")

        # Version supérieure sans confirmation -> demande confirmation explicite
        v2_data = copy.deepcopy(self.demo_raw)
        v2_data["stories"][0]["version"] = 2
        v2_data["stories"][0]["title"] = "Version 2 améliorée"
        res_need_confirm = import_gemini_batch(
            GeminiBatchImportEnvelope.model_validate(v2_data),
            dry_run=False,
            allow_version_upgrade=False,
            db_path=self.db_path,
        )
        self.assertFalse(res_need_confirm["success"])
        self.assertEqual(res_need_confirm["report"]["conflicts"][0]["reason"], "upgrade_requires_confirmation")

        # Version supérieure AVEC confirmation -> mise à jour réussie
        res_upgraded = import_gemini_batch(
            GeminiBatchImportEnvelope.model_validate(v2_data),
            dry_run=False,
            allow_version_upgrade=True,
            db_path=self.db_path,
        )
        self.assertTrue(res_upgraded["success"])
        self.assertEqual(len(res_upgraded["report"]["to_upgrade"]), 1)

        # Version inférieure (v1 sur v2) -> refusée
        v1_again = copy.deepcopy(self.demo_raw)
        res_downgrade = import_gemini_batch(
            GeminiBatchImportEnvelope.model_validate(v1_again),
            dry_run=False,
            allow_version_upgrade=True,
            db_path=self.db_path,
        )
        self.assertFalse(res_downgrade["success"])
        self.assertEqual(res_downgrade["report"]["rejected"][0]["reason"], "lower_version")

    def test_04_publication_episode_order_no_broken_future_link_and_no_internal_leak(self):
        envelope = GeminiBatchImportEnvelope.model_validate(self.demo_raw)
        import_gemini_batch(envelope, dry_run=False, is_demo=True, db_path=self.db_path)

        for sid in ["KXF-DEMO-H-0001", "KXF-DEMO-H-0002", "KXF-DEMO-SER-01", "KXF-DEMO-SER-02"]:
            update_story_status(sid, "published", db_path=self.db_path)

        # Vérifie l'absence de fuite des métadonnées internes
        pub_detail = get_published_story_detail("KXF-DEMO-H-0001", db_path=self.db_path)
        self.assertIsNotNone(pub_detail)
        self.assertNotIn("plot_signature", pub_detail)
        self.assertNotIn("internal_summary", pub_detail)
        self.assertNotIn("summary", pub_detail)

        # Vérifie l'ordre des épisodes et l'absence de lien cassé vers l'épisode futur KXF-DEMO-SER-03
        ep1 = get_published_story_detail("KXF-DEMO-SER-01", db_path=self.db_path)
        ep2 = get_published_story_detail("KXF-DEMO-SER-02", db_path=self.db_path)
        self.assertEqual(ep1["next_episode"]["id"], "KXF-DEMO-SER-02")
        self.assertEqual(ep2["previous_episode"]["id"], "KXF-DEMO-SER-01")
        self.assertIsNone(ep2["next_episode"])

        # Dépublication retire immédiatement du public (invalidation cache)
        update_story_status("KXF-DEMO-H-0001", "draft", db_path=self.db_path)
        self.assertIsNone(get_published_story_detail("KXF-DEMO-H-0001", db_path=self.db_path))

    def test_05_telemetry_deduplication_admin_exclusion_and_recommendations_without_ai(self):
        envelope = GeminiBatchImportEnvelope.model_validate(self.demo_raw)
        import_gemini_batch(envelope, dry_run=False, is_demo=True, db_path=self.db_path)
        for sid in ["KXF-DEMO-H-0001", "KXF-DEMO-H-0002", "KXF-DEMO-SER-01", "KXF-DEMO-SER-02"]:
            update_story_status(sid, "published", db_path=self.db_path)

        # Nouveau visiteur -> sélection diversifiée sans IA
        rec_new = recommend_stories(session_id="sess_brand_new", limit=3, db_path=self.db_path)
        self.assertEqual(rec_new["visitor_profile"], "new")
        self.assertEqual(len(rec_new["items"]), 3)

        # Enregistrement événement + déduplication
        ev1 = StoryEventInput(
            event_id="evt-unique-001",
            event_name="reading_started",
            timestamp="2026-12-23T14:00:00Z",
            session_id="sess_reader_1",
            story_id="KXF-DEMO-SER-01",
            navigation_source="discovery",
        )
        r1 = record_story_event(ev1, db_path=self.db_path)
        r2 = record_story_event(ev1, db_path=self.db_path)
        self.assertFalse(r1["deduplicated"])
        self.assertTrue(r2["deduplicated"])

        # Fin de lecture épisode 1 -> la recommandation doit prioriser l'épisode 2 !
        record_story_event(
            StoryEventInput(
                event_id="evt-unique-002",
                event_name="reading_completed",
                timestamp="2026-12-23T14:02:00Z",
                session_id="sess_reader_1",
                story_id="KXF-DEMO-SER-01",
                progress_milestone=100,
                active_reading_seconds=95,
            ),
            db_path=self.db_path,
        )
        # Trafic admin doit être exclu des stats publiques
        record_story_event(
            StoryEventInput(
                event_id="evt-admin-001",
                event_name="reading_started",
                timestamp="2026-12-23T14:03:00Z",
                session_id="sess_admin_preview",
                story_id="KXF-DEMO-H-0001",
                is_admin_traffic=True,
            ),
            db_path=self.db_path,
        )

        rec_returning = recommend_stories(session_id="sess_reader_1", current_story_id="KXF-DEMO-SER-01", limit=3, db_path=self.db_path)
        self.assertEqual(rec_returning["visitor_profile"], "returning")
        self.assertEqual(rec_returning["items"][0]["id"], "KXF-DEMO-SER-02")

        # Tableau de pilotage : sans démo -> 0/0 => rate=None (distinction absence vs 0)
        dash_prod = get_analytics_dashboard(include_demo=False, db_path=self.db_path)
        self.assertIsNone(dash_prod["summary"]["completion_rate"]["rate"])
        self.assertEqual(dash_prod["summary"]["readings_started"], 0)

        # Avec démo -> 1 start, 1 completion, trafic admin bien exclu
        dash_demo = get_analytics_dashboard(include_demo=True, db_path=self.db_path)
        self.assertEqual(dash_demo["summary"]["readings_started"], 1)
        self.assertEqual(dash_demo["summary"]["readings_completed"], 1)
        self.assertEqual(dash_demo["summary"]["completion_rate"]["rate"], 100.0)

    def test_06_admin_route_protection_and_simulated_generation_interface(self):
        with patch.object(stories_router.settings, "KORYXA_IDENTITY_BRIDGE_KEY", "secret-bridge-key"):
            with self.assertRaises(HTTPException) as ctx:
                stories_router._require_stories_admin("wrong-key")
            self.assertEqual(ctx.exception.status_code, 401)

        # Génération désactivée par défaut si non simulée
        with self.assertRaises(HTTPException) as ctx2:
            run_generation_job(
                GenerationJobRequest(theme="work", tone="humor", idempotency_key="job-disabled-1", use_simulated_provider=False),
                db_path=self.db_path,
            )
        self.assertEqual(ctx2.exception.status_code, 503)

        # Fournisseur simulé : crée un brouillon validé + idempotence
        sim1 = run_generation_job(
            GenerationJobRequest(theme="work", tone="humor", idempotency_key="job-sim-1", use_simulated_provider=True),
            db_path=self.db_path,
        )
        self.assertFalse(sim1["deduplicated"])
        self.assertEqual(sim1["job"]["status"], "draft_saved")
        self.assertEqual(sim1["job"]["cost_status"], "zero_simulated")
        # Le brouillon généré n'est pas public
        self.assertIsNone(get_published_story_detail(sim1["job"]["generated_story_id"], db_path=self.db_path))

        # Rejeu concurrent / idempotent -> pas de 2e génération
        sim2 = run_generation_job(
            GenerationJobRequest(theme="work", tone="humor", idempotency_key="job-sim-1", use_simulated_provider=True),
            db_path=self.db_path,
        )
        self.assertTrue(sim2["deduplicated"])

    def test_07_llm_failover_cohere_quota_to_groq_and_spice_up(self):
        from app.schemas.stories import SpiceUpStoryRequest
        from app.services import stories_generation_service as gen_svc

        # Importer une histoire de démo pour tester le pimentage
        env = GeminiBatchImportEnvelope.model_validate(self.demo_raw)
        import_gemini_batch(env, dry_run=False, is_demo=True, db_path=self.db_path)

        # Simuler Cohere en 429 (quota atteint) -> bascule automatique sur Groq -> succès
        fake_groq_json = json.dumps(
            {
                "title": "Le taxi-moto négocié à la Banque Mondiale",
                "hook": "Tonton Koffi a sorti Excel pour négocier 200 FCFA.",
                "content_blocks": [
                    {"type": "narration", "speaker_id": None, "text": "Au carrefour, tout le monde retenait son souffle."},
                    {"type": "dialogue", "speaker_id": "CHAR-DEMO-01-A", "text": "Chef, 500 FCFA pour deux virages, c'est un vol qualifié !"},
                    {"type": "dialogue", "speaker_id": "CHAR-DEMO-01-B", "text": "Alors descends, tes chaussures sont gratuites."},
                ],
            },
            ensure_ascii=False,
        )

        class _FakeResp:
            def __init__(self, status_code: int, payload: dict):
                self.status_code = status_code
                self._payload = payload
                self.text = json.dumps(payload)

            def json(self):
                return self._payload

        called_urls: list[str] = []

        class _FakeClient:
            def __init__(self, *args, **kwargs):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def post(self, url, json=None, headers=None):
                called_urls.append(url)
                if "cohere" in url:
                    return _FakeResp(429, {"error": "quota exceeded"})
                if "groq" in url:
                    return _FakeResp(
                        200,
                        {
                            "model": "openai/gpt-oss-120b",
                            "choices": [{"message": {"content": fake_groq_json}}],
                            "usage": {"prompt_tokens": 120, "completion_tokens": 95},
                        },
                    )
                return _FakeResp(500, {"error": "unexpected"})

        with patch.object(gen_svc.settings, "STORIES_GENERATION_ENABLED", True), \
             patch.object(gen_svc.settings, "STORIES_LLM_PROVIDER_ORDER", "cohere,groq,openrouter"), \
             patch.object(gen_svc.settings, "COHERE_API_KEY", "test-cohere"), \
             patch.object(gen_svc.settings, "GROQ_API_KEY", "test-groq"), \
             patch.object(gen_svc.settings, "OPENROUTER_API_KEY", "test-openrouter"), \
             patch.object(gen_svc.httpx, "Client", _FakeClient):
            res = gen_svc.spice_up_existing_story(
                story_id=env.stories[0].id,
                request=SpiceUpStoryRequest(humor_style="everyday_african", preferred_provider="cohere"),
                created_by="admin@koryxa.fr",
                db_path=self.db_path,
            )

        self.assertEqual(res["provider_used"], "groq")
        self.assertEqual(res["model_used"], "openai/gpt-oss-120b")
        self.assertEqual(res["story"]["version"], 2)
        self.assertEqual(res["story"]["editorial_status"], "draft")
        self.assertEqual(res["attempts"][0]["provider"], "cohere")
        self.assertEqual(res["attempts"][0]["status"], "quota_or_rate_limited")
        self.assertEqual(res["attempts"][1]["provider"], "groq")
        self.assertEqual(res["attempts"][1]["status"], "success")
        self.assertEqual(len(called_urls), 2)

    def test_08_db_admin_email_allowlist(self):
        from app.services.stories_repository import add_story_admin_email, is_authorized_story_admin_email

        self.assertFalse(is_authorized_story_admin_email("intrus@example.com", db_path=self.db_path))
        add_story_admin_email("Fondateur@Koryxa.fr", notes="Admin principal", db_path=self.db_path)
        self.assertTrue(is_authorized_story_admin_email("fondateur@koryxa.fr", db_path=self.db_path))
        self.assertFalse(is_authorized_story_admin_email("autre@koryxa.fr", db_path=self.db_path))


if __name__ == "__main__":
    unittest.main()
