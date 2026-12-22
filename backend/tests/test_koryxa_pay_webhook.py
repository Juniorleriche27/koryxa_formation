import os
import sys
import types
import uuid
from decimal import Decimal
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

from app.schemas.commerce import KoryxaPayWebhookSchema
from app.services.commerce_service import CAREER_PACKS, process_koryxa_pay_webhook

ALLOWED_ACCESS_SOURCES = {
    "purchase",
    "partner_benefit",
    "admin_grant",
    "promotion",
    "scholarship",
    "migration",
}


class _QueryBuilder:
    def __init__(self, db, table_name):
        self.db = db
        self.table_name = table_name
        self._op = "select"
        self._filters = []
        self._payload = None

    def select(self, _cols="*"):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = dict(payload)
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = dict(payload)
        return self

    def eq(self, col, val):
        self._filters.append(("eq", col, val))
        return self

    def in_(self, col, vals):
        self._filters.append(("in", col, list(vals)))
        return self

    def order(self, _col, desc=False):
        return self

    def limit(self, _n):
        return self

    def _matches(self, row):
        for kind, col, val in self._filters:
            if kind == "eq" and row.get(col) != val:
                return False
            if kind == "in" and row.get(col) not in val:
                return False
        return True

    def execute(self):
        rows = self.db.tables[self.table_name]
        if self._op == "select":
            return SimpleNamespace(data=[dict(r) for r in rows if self._matches(r)])

        if self._op == "insert":
            row = dict(self._payload)
            row.setdefault("id", str(uuid.uuid4()))

            if self.table_name == "formation_orders":
                # Vérifie UUID valide + contraintes UNIQUE SQL
                uuid.UUID(str(row["learner_user_id"]))
                ref = row.get("payment_reference")
                if ref is not None:
                    for existing in rows:
                        if existing.get("payment_reference") == ref:
                            raise RuntimeError(f"duplicate key value violates unique constraint uq_formation_orders_payment_reference: {ref}")
                if row.get("status") in {"pending", "payment_submitted", "paid"}:
                    for existing in rows:
                        if (
                            existing.get("learner_user_id") == row["learner_user_id"]
                            and existing.get("course_id") == row["course_id"]
                            and existing.get("status") in {"pending", "payment_submitted", "paid"}
                        ):
                            raise RuntimeError("duplicate key value violates unique constraint uq_formation_orders_open_per_course")

            if self.table_name == "formation_enrollments":
                uuid.UUID(str(row["learner_user_id"]))
                if row.get("access_source") not in ALLOWED_ACCESS_SOURCES:
                    raise RuntimeError(f"CHECK constraint violation on access_source: {row.get('access_source')}")
                for existing in rows:
                    if (
                        existing.get("learner_user_id") == row["learner_user_id"]
                        and existing.get("course_id") == row["course_id"]
                    ):
                        raise RuntimeError("duplicate key value violates unique constraint (learner_user_id, course_id)")

            rows.append(row)
            return SimpleNamespace(data=[dict(row)])

        if self._op == "update":
            updated = []
            for row in rows:
                if self._matches(row):
                    if self.table_name == "formation_enrollments":
                        src = self._payload.get("access_source")
                        if src is not None and src not in ALLOWED_ACCESS_SOURCES:
                            raise RuntimeError(f"CHECK constraint violation on access_source: {src}")
                    row.update(self._payload)
                    updated.append(dict(row))
            return SimpleNamespace(data=updated)

        raise AssertionError(f"Unsupported op {self._op}")


class _FakeSupabaseWithSqlConstraints:
    def __init__(self):
        self.tables = {
            "courses": [
                {"id": str(uuid.uuid4()), "slug": slug, "title": slug, "price_amount": 8000}
                for slug in CAREER_PACKS["data-ultimate-all-access"]["courses"]
            ],
            "formation_orders": [],
            "formation_enrollments": [],
        }

    def table(self, name):
        return _QueryBuilder(self, name)


class KoryxaPayWebhookTests(unittest.TestCase):
    def test_ultimate_pack_enrolls_all_8_courses_and_is_idempotent(self):
        fake_db = _FakeSupabaseWithSqlConstraints()
        provisioned_uuid = str(uuid.uuid4())

        payload = KoryxaPayWebhookSchema(
            event="payment.success",
            transaction_id="KP-TX-2026-001",
            learner_email="Client@Example.com",
            clerk_user_id="user_2abcXYZ",
            item_type="pack",
            item_slug="data-ultimate-all-access",
            amount=Decimal("35000"),
            currency="XOF",
            payment_method="leekpay",
            payment_reference="REF-PACK-999",
        )

        with (
            patch("app.services.commerce_service.get_service_supabase", return_value=fake_db),
            patch(
                "app.services.commerce_service.get_or_create_identity_profile",
                return_value={"id": provisioned_uuid, "email": "client@example.com"},
            ) as mock_profile,
        ):
            res1 = process_koryxa_pay_webhook(payload)
            # Rejoue le webhook (idempotence / retry)
            res2 = process_koryxa_pay_webhook(payload)

        self.assertEqual(mock_profile.call_count, 2)
        self.assertTrue(res1["success"])
        self.assertEqual(len(res1["enrolled_courses"]), 8)
        self.assertEqual(res1["orders_count"], 8)
        self.assertEqual(len(fake_db.tables["formation_orders"]), 8)
        self.assertEqual(len(fake_db.tables["formation_enrollments"]), 8)

        # Vérifie que toutes les références sont uniques et que tous les enrollments sont actifs + 'purchase'
        refs = [o["payment_reference"] for o in fake_db.tables["formation_orders"]]
        self.assertEqual(len(set(refs)), 8)
        self.assertTrue(all(e["status"] == "active" and e["access_source"] == "purchase" for e in fake_db.tables["formation_enrollments"]))
        self.assertTrue(all(e["learner_user_id"] == provisioned_uuid for e in fake_db.tables["formation_enrollments"]))

        # Le replay ne doit pas créer de doublons
        self.assertTrue(res2["success"])
        self.assertEqual(len(fake_db.tables["formation_orders"]), 8)
        self.assertEqual(len(fake_db.tables["formation_enrollments"]), 8)

    def test_single_course_accepts_mobile_money_method_and_upgrades_pending_order(self):
        fake_db = _FakeSupabaseWithSqlConstraints()
        provisioned_uuid = str(uuid.uuid4())
        excel_course = next(c for c in fake_db.tables["courses"] if c["slug"] == "excel-data-analyst")

        # Commande en attente déjà existante
        fake_db.tables["formation_orders"].append({
            "id": str(uuid.uuid4()),
            "learner_user_id": provisioned_uuid,
            "learner_email": "alice@example.com",
            "course_id": excel_course["id"],
            "amount": 5000.0,
            "currency": "XOF",
            "status": "pending",
            "payment_reference": None,
        })

        payload = KoryxaPayWebhookSchema(
            event="payment.success",
            transaction_id="KP-TX-2026-002",
            learner_email="alice@example.com",
            clerk_user_id="user_2alice",
            item_type="course",
            item_slug="excel-data-analyst",
            amount=Decimal("5000"),
            currency="XOF",
            payment_method="orange_money",
        )

        with (
            patch("app.services.commerce_service.get_service_supabase", return_value=fake_db),
            patch(
                "app.services.commerce_service.get_or_create_identity_profile",
                return_value={"id": provisioned_uuid, "email": "alice@example.com"},
            ),
        ):
            res = process_koryxa_pay_webhook(payload)

        self.assertTrue(res["success"])
        self.assertEqual(res["enrolled_courses"], ["excel-data-analyst"])
        self.assertEqual(len(fake_db.tables["formation_orders"]), 1)
        self.assertEqual(fake_db.tables["formation_orders"][0]["status"], "paid")
        self.assertEqual(fake_db.tables["formation_enrollments"][0]["access_source"], "purchase")


if __name__ == "__main__":
    unittest.main()
