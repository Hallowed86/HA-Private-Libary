"""Local tests with synthetic records and a minimal HA HTTP adapter."""
import importlib.util
import json
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import patch

COMPONENT = Path(__file__).resolve().parents[1] / "custom_components" / "private_library"


def load(name):
    spec = importlib.util.spec_from_file_location(name, COMPONENT / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


purchases = load("purchases")
http = ModuleType("homeassistant.components.http")


class View:
    def json(self, body, status=200):
        return status, body


http.HomeAssistantView = View
with patch.dict(sys.modules, {"homeassistant.components.http": http}):
    backup = load("backup")


class PurchaseTests(unittest.TestCase):
    def setUp(self):
        self.order = {"id":"o1", "title":"Synthetische Vorbestellung", "status":"ordered",
                      "price":"20.50", "ordered":"2026-02-20", "early_access":"2026-02-18",
                      "delivery_from":"2026-03-01", "delivery_to":"2026-03-31"}
        self.subscription = {"id":"s1", "title":"Synthetisches Abo", "status":"waiting",
                             "price":"15.00", "skip_limit":"3", "consecutive_limit":"2"}

    def change(self, prior, kind, record, **kwargs):
        return purchases.apply_purchase_change(prior, {"kind":kind, "record":record, **kwargs}, [])

    def test_orders_track_initial_status_and_only_status_changes(self):
        state = self.change({}, "orders", self.order)
        edited = self.change(state, "orders", self.order | {"notes":"Beispielnotiz"})
        self.assertEqual(len(edited["orders"]["o1"]["history"]), 1)
        shipped = self.change(edited, "orders", self.order | {"status":"shipped"})
        self.assertEqual([x["status"] for x in shipped["orders"]["o1"]["history"]], ["ordered", "shipped"])
        self.assertEqual(state["orders"]["o1"]["status"], "ordered")

    def test_edits_and_cancellation_keep_subscription_history(self):
        state = self.change({}, "subscriptions", self.subscription)
        self.assertEqual(state["subscriptions"]["s1"]["status"], "waiting")
        state = self.change(state, "subscriptions", self.subscription | {"status":"active"})
        self.assertEqual(state["subscriptions"]["s1"]["status"], "active")
        state = self.change(state, "subscriptions", {"id":"s1"}, month="2026-01",
                            monthly={"decision":"sold", "price":"15.00", "paid":"2026-01-31"})
        state = self.change(state, "subscriptions", self.subscription | {"status":"cancelled"})
        self.assertEqual(state["subscriptions"]["s1"]["months"]["2026-01"]["decision"], "sold")
        self.assertEqual(state["subscriptions"]["s1"]["status"], "cancelled")

    def test_restore_validation_and_roundtrip(self):
        state = self.change({}, "orders", self.order)
        state = self.change(state, "subscriptions", self.subscription)
        serialized = json.loads(json.dumps(state))
        self.assertEqual(purchases.normalize_purchases(serialized), state)
        serialized["orders"]["invalid"] = serialized["orders"].pop("o1")
        with self.assertRaises(ValueError):
            purchases.normalize_purchases(serialized)

    def test_waitlist_dates_and_monthly_decision_guard(self):
        record = self.subscription | {"joined":"2026-12-06", "expected_invitation":"2027-03"}
        state = self.change({}, "subscriptions", record)
        self.assertEqual(state["subscriptions"]["s1"]["joined"], "2026-12-06")
        self.assertEqual(state["subscriptions"]["s1"]["expected_invitation"], "2027-03")
        for invalid in [{"joined":"2026-02-29"}, {"expected_invitation":"2027-03-01"}]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                self.change({}, "subscriptions", record | invalid)
        with self.assertRaises(ValueError):
            self.change(state, "subscriptions", {"id":"s1"}, month="2026-12", monthly={"decision":"skip"})
        state = self.change(state, "subscriptions", {"id":"s1", "status":"active"})
        self.assertEqual(state["subscriptions"]["s1"]["joined"], "2026-12-06")

    def test_wishlist_add_edit_remove_and_backup(self):
        item = {"id":"w1", "title":"Synthetischer Buchwunsch", "author":"Beispiel", "notes":"Test"}
        state = self.change({}, "wishlist", item)
        backup_state = {"orders":{}, "subscriptions":{}, **state}
        self.assertEqual(purchases.normalize_purchases(backup_state), backup_state)
        updated = self.change(state, "wishlist", item | {"title":"Bearbeitet"})
        self.assertEqual(updated["wishlist"]["w1"]["title"], "Bearbeitet")
        self.assertEqual(self.change(updated,"wishlist",{"id":"w1"},remove=True)["wishlist"], {})

    def test_delivery_months_and_legacy_day_values(self):
        item = purchases.normalized_purchase(self.order | {"delivery_from":"2026-03", "delivery_to":"2026-03-31"}, "orders")
        self.assertEqual(item["delivery_from"], "2026-03")
        self.assertEqual(item["delivery_to"], "2026-03-31")
        self.assertEqual(item["early_access"], "2026-02-18")
        with self.assertRaises(ValueError):
            purchases.normalized_purchase(self.order | {"delivery_from":"2026-13"}, "orders")

    def test_invalid_money_dates_and_linked_deletes(self):
        for invalid in [{"price":"20.005"}, {"ordered":"2026-02-29"}, {"delivery_to":"2026-02-01"}]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                self.change({}, "orders", self.order | invalid)
        state = self.change({}, "orders", self.order)
        with self.assertRaises(ValueError):
            purchases.apply_purchase_change(state, {"kind":"orders","record":{"id":"o1"},"remove":True},
                                            [{"purchase_source":"order:o1"}])


class Request(dict):
    def __init__(self, value, user="synthetic-user"):
        super().__init__(hass_user=SimpleNamespace(id=user))
        self.content = self
        self.value = value

    async def iter_chunked(self, size):
        encoded = json.dumps(self.value).encode()
        for start in range(0, len(encoded), size):
            yield encoded[start:start + size]


class RestoreTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.restored = []
        self.inventory = SimpleNamespace(state={"revision":4}, restore=self.restore)
        self.view = backup.StagedRestoreView(self.inventory)
        self.addCleanup(self.view.clear)

    async def restore(self, value):
        self.restored.append(value)
        return (200, {"revision":5})

    async def post(self, index, fragment, final=False, user="synthetic-user"):
        return await self.view.post(Request({"id":"synthetic-backup", "index":index, "revision":4,
                                             "fragment":fragment, "final":final}, user))

    async def test_old_schema_and_large_chunks_are_committed_only_at_completion(self):
        value = {"revision":4, "books":[{"id":"b1", "title":"Synthetisch 🪻", "notes":"a" * 550_000}], "ignored":[]}
        encoded = json.dumps(value, ensure_ascii=False)
        self.assertEqual(await self.post(0, encoded[:250_000]), (200, {"next":1}))
        self.assertEqual(await self.post(1, encoded[250_000:500_000]), (200, {"next":2}))
        self.assertEqual(self.restored, [])
        self.assertEqual(await self.post(2, encoded[500_000:], True), (200, {"revision":5}))
        self.assertEqual(self.restored, [value])

    async def test_other_user_and_conflicting_revisions_cannot_commit(self):
        self.assertEqual((await self.post(0, "{"))[0], 200)
        self.assertEqual((await self.post(1, "}", True, "other"))[0], 409)
        self.inventory.state["revision"] = 5
        self.assertEqual((await self.post(1, "}", True))[0], 409)
        self.assertEqual(self.restored, [])


if __name__ == "__main__":
    unittest.main()
