import json
import os
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("SUPABASE_URL", "")
os.environ.setdefault("SUPABASE_KEY", "")
os.environ.setdefault("SUPABASE_JWT_SECRET", "")

fake_database = types.ModuleType("app.database")
fake_database.supabase = None
fake_database.get_service_supabase = lambda: None
sys.modules.setdefault("app.database", fake_database)

from app.routers import access


class KoryxaIdentityCallbackTests(unittest.TestCase):
    def test_identity_callback_recovers_gracefully_when_supabase_sync_fails(self):
        secret = "test-bridge-secret-key"
        now = int(access.utc_now().timestamp())
        payload = {
            "v": 1,
            "project": "koryxa-formation",
            "purpose": "learner_identity",
            "clerk_user_id": "user_2abc123",
            "email": "test@koryxa.fr",
            "name": "Test Apprenant",
            "iat": now,
            "exp": now + 120,
            "redirect": "/checkout?challenge=challenge-ia-donnees-rentabilite",
        }
        ctx = access.b64url_encode(json.dumps(payload).encode())
        sig = access.sign(ctx, secret)

        with patch.object(access.settings, "KORYXA_IDENTITY_BRIDGE_KEY", secret), patch.object(
            access.settings, "FRONTEND_URL", "https://formation.koryxa.fr"
        ), patch.object(
            access.settings, "FORMATION_COOKIE_DOMAIN", ""
        ), patch.object(
            access, "get_or_create_identity_profile", side_effect=RuntimeError("Supabase RLS error")
        ):
            response = access.koryxa_identity_callback(ctx=ctx, sig=sig)

        self.assertEqual(response.status_code, 307)
        self.assertEqual(
            response.headers["location"],
            "https://formation.koryxa.fr/checkout?challenge=challenge-ia-donnees-rentabilite",
        )
        set_cookie = response.headers.get("set-cookie", "")
        self.assertIn("koryxa_formation_access=v1.", set_cookie)


if __name__ == "__main__":
    unittest.main()
