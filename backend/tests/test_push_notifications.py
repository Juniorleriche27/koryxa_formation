import os
import sys
import types
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
import unittest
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

from app.services import push_service


class _FakeTable:
    def __init__(self, rows):
        self.rows = rows
        self._op = "select"
        self._filters = []
        self._payload = None

    def select(self, _cols="*"):
        self._op = "select"
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = dict(payload)
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def execute(self):
        matched = [r for r in self.rows if all(r.get(c) == v for c, v in self._filters)]
        if self._op == "select":
            return SimpleNamespace(data=[dict(r) for r in matched])
        if self._op == "update":
            for r in matched:
                r.update(self._payload)
            return SimpleNamespace(data=[dict(r) for r in matched])
        return SimpleNamespace(data=[])


class _FakeDB:
    def __init__(self, subs):
        self.subs = subs

    def table(self, _name):
        return _FakeTable(self.subs)


class PushNotificationsTests(unittest.TestCase):
    def test_dispatch_respects_modes_reengages_inactive_and_deactivates_expired(self):
        now = datetime.now(timezone.utc)
        subs = [
            {
                "id": "sub-duolingo",
                "endpoint": "https://push.example/1",
                "p256dh": "key1",
                "auth": "auth1",
                "mode": "duolingo",
                "is_active": True,
                "last_seen_at": now.isoformat(),
            },
            {
                "id": "sub-balanced-inactive",
                "endpoint": "https://push.example/2",
                "p256dh": "key2",
                "auth": "auth2",
                "mode": "balanced",
                "is_active": True,
                "last_seen_at": (now - timedelta(days=3)).isoformat(),
            },
            {
                "id": "sub-expired",
                "endpoint": "https://push.example/3",
                "p256dh": "key3",
                "auth": "auth3",
                "mode": "duolingo",
                "is_active": True,
                "last_seen_at": now.isoformat(),
            },
        ]
        db = _FakeDB(subs)
        sent_tags = []

        def fake_send(sub, title, body, url="/dashboard", tag="koryxa-coach"):
            sent_tags.append((sub["id"], tag))
            if sub["id"] == "sub-expired":
                return False, True
            return True, False

        with (
            patch.object(push_service, "get_service_supabase", return_value=db),
            patch.object(push_service, "is_push_configured", return_value=True),
            patch.object(push_service, "send_web_push", side_effect=fake_send),
        ):
            # 1. Matin : seuls les modes 'duolingo' reçoivent 'morning' (balanced est skippé)
            morning_res = push_service.dispatch_coach_notifications("morning")
            self.assertEqual(morning_res["sent"], 1)
            self.assertEqual(morning_res["skipped"], 1)
            self.assertEqual(morning_res["deactivated"], 1)
            self.assertFalse(subs[2]["is_active"])

            # 2. Après-midi : le user inactif depuis 3 jours reçoit automatiquement 'reengage'
            sent_tags.clear()
            afternoon_res = push_service.dispatch_coach_notifications("afternoon")
            self.assertEqual(afternoon_res["sent"], 2)
            self.assertIn(("sub-duolingo", "koryxa-afternoon"), sent_tags)
            self.assertIn(("sub-balanced-inactive", "koryxa-reengage"), sent_tags)


if __name__ == "__main__":
    unittest.main()
