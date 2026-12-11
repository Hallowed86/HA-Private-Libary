"""Local tests with synthetic records and a minimal HA HTTP adapter."""
import importlib.util
import json
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch

COMPONENT = Path(__file__).resolve().parents[1] / "custom_components" / "private_library"


def load(name):
    spec = importlib.util.spec_from_file_location(f"private_library_test.{name}", COMPONENT / f"{name}.py")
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


core = ModuleType("homeassistant.core")
core.callback = lambda function: function
events = ModuleType("homeassistant.helpers.event")
events.async_track_time_interval = lambda *args: None
storage = ModuleType("homeassistant.helpers.storage")
storage.Store = object
with patch.dict(sys.modules, {"private_library_test.purchases": purchases,
                              "homeassistant.components.http":http, "homeassistant.core":core,
                              "homeassistant.helpers.event":events, "homeassistant.helpers.storage":storage}):
    planner = load("planner")


class CalendarOrderTests(unittest.TestCase):
    def test_calendar_preorder_preserves_price_and_status_history_without_launch_date(self):
        inventory = SimpleNamespace(state={"books": [], "purchases": {"orders": {"legacy": {}}}})
        view = planner.PlannerView(None, None, {"events": {}}, inventory)
        value = {"action": "event", "id": "event", "kind": "box", "title": "Atlas",
                 "recipients": "both", "ordered": True, "order_id": "legacy", "price": "27.50",
                 "currency": "USD", "ordered_on": "2026-02-01", "delivery_start": "2026-03-01"}
        view.state = view.apply(value)
        event = view.state["events"]["event"]
        self.assertEqual((event["date"], event["ordered_on"], event["price"], event["currency"]),
                         ("", "2026-02-01", "27.50", "USD"))
        with self.assertRaises(ValueError):
            view.apply(value | {"id": "duplicate"})
        event = view.apply(value | {"order_status": "delivered", "arrived_on": "2026-03-17"})["events"]["event"]
        self.assertEqual(event["arrived_on"], "2026-03-17")
        self.assertEqual([item["status"] for item in event["order_history"]], ["ordered", "delivered"])


class LoanCoverTests(unittest.TestCase):
    def test_return_removes_the_cover_and_retains_progress(self):
        view = planner.PlannerView(None, None, {"entries": {}}, None)
        image = "data:image/png;base64,AAAA"
        view.state = view.apply({"action":"add", "id":"a", "source":"borrowed", "mode":"read",
                                 "title":"Testbuch", "pages":200, "position":10, "cover":image})
        self.assertEqual(view.state["entries"]["a"]["cover"], image)
        view.state = view.apply({"action":"progress", "id":"a", "log_id":"p",
                                 "position":30, "date":"2026-12-10"})
        view.state = view.apply({"action":"loan_dates", "id":"a", "returned_on":"2026-12-10"})
        entry = view.state["entries"]["a"]
        self.assertNotIn("cover", entry)
        self.assertEqual(entry["log"]["p"]["pages"], 20)
        with self.assertRaises(ValueError):
            view.apply({"action":"loan_cover", "id":"a", "cover":image})


class CompletionTests(unittest.TestCase):
    def test_completion_and_legacy_backfill_record_only_the_remaining_pages(self):
        entry = {"mode":"read", "pages":264, "duration":0, "position":189,
                 "log":{"previous":{"date":"2026-12-09", "pages":30, "position":189}}}
        finishing = {"action":"complete", "id":"a", "date":"2026-12-10"}
        view = planner.PlannerView(None, None, {"entries":{"a":entry}}, None)
        view.state = view.apply(finishing)
        completed = view.state["entries"]["a"]
        self.assertEqual(completed["log"]["completion:2026-12-10"],
                         {"date":"2026-12-10", "pages":75, "position":264})
        self.assertEqual(completed["log"]["previous"], entry["log"]["previous"])
        self.assertEqual(view.apply(finishing | {"date":"2026-12-11"}), view.state)
        self.assertEqual(planner.record_completion(entry | {"completed":True, "completed_on":"2026-12-10"}), completed)

    def test_completion_preserves_fully_logged_and_converts_audio(self):
        entry = {"mode":"audio", "pages":300, "duration":1200, "position":900,
                 "completed":True, "completed_on":"2026-12-10", "log":{}}
        self.assertEqual(planner.record_completion(entry)["log"]["completion:2026-12-10"]["pages"], 75)
        self.assertEqual(planner.record_completion(entry | {"position":1200})["log"], {})


class TrackerTests(unittest.TestCase):
    def test_book_correction_keeps_reading_progress_and_logs(self):
        entry = {"pages":373,"duration":0,"position":155,"log":{"a":{"pages":155}}}
        changed = planner.sync_entry_pages(entry, 325)
        self.assertEqual(changed["pages"], 325)
        self.assertEqual(changed["position"], 155)
        self.assertEqual(changed["log"], entry["log"])
        self.assertEqual(planner.sync_entry_pages(changed, 0), changed)
        completed = planner.sync_entry_pages(entry | {"position":373}, 410)
        self.assertTrue(planner.finished(completed))


    def test_book_correction_repairs_mismatched_tracker_total(self):
        entry = {"mode":"read", "pages":373, "inventory_pages":399, "duration":0,
                 "position":155, "log":{"a":{"pages":155}}}
        changed = planner.sync_entry_pages(entry, 399)
        self.assertEqual(changed, entry | {"pages":399})
        self.assertIs(planner.sync_entry_pages(changed, 399), changed)
        audio = entry | {"mode":"audio", "duration":36000}
        self.assertIs(planner.sync_entry_pages(audio, 399), audio)


class TrackerApiTests(unittest.IsolatedAsyncioTestCase):
    async def test_opening_tracker_repairs_old_total_without_losing_progress(self):
        entry = {"id":"tracker-1", "source":"owned", "book_id":"book-1", "mode":"read",
                 "pages":373, "inventory_pages":340, "duration":0, "position":155,
                 "log":{"first":{"date":"2026-12-07", "pages":155}}}
        inventory = SimpleNamespace(state={"books":[
            {"id":"book-1", "title":"Testbuch", "status":"Lese ich", "pages":"340"}
        ]})
        hass = SimpleNamespace(config=SimpleNamespace(time_zone="Europe/Berlin"),
                               services=SimpleNamespace(async_services=lambda: {}))
        store = SimpleNamespace(async_save=AsyncMock())
        view = planner.PlannerView(hass, store, {"events":{}, "entries":{entry["id"]:entry},
                                                "settings":{}, "excluded_reading":[]}, inventory)
        status, payload = await view.get(None)
        self.assertEqual(status, 200)
        self.assertEqual(payload["entries"][entry["id"]], entry | {"pages":340})
        store.async_save.assert_awaited_once_with(view.state)
        await view.get(None)
        store.async_save.assert_awaited_once()


class PurchaseTests(unittest.TestCase):
    def setUp(self):
        self.order = {"id":"o1", "title":"Synthetische Vorbestellung", "status":"ordered",
                      "price":"20.50", "ordered":"2026-02-20", "early_access":"2026-02-18",
                      "delivery_from":"2026-03-01", "delivery_to":"2026-03-31"}
        self.subscription = {"id":"s1", "title":"Synthetisches Abo", "status":"waiting",
                             "price":"15.00", "skip_limit":"3", "consecutive_limit":"2"}

    def change(self, prior, kind, record, **kwargs):
        return purchases.apply_purchase_change(prior, {"kind":kind, "record":record, **kwargs}, [])

    def test_subscription_interval_defaults_and_survives_month_updates(self):
        record = self.subscription | {"status":"active"}
        state = self.change({}, "subscriptions", record)
        self.assertEqual(state["subscriptions"]["s1"]["interval"], "monthly")
        for interval in ("bimonthly", "quarterly"):
            state = self.change(state, "subscriptions", record | {"interval":interval})
            state = self.change(state, "subscriptions", {"id":"s1"}, month="2026-01",
                                monthly={"decision":"keep"})
            restored = purchases.normalize_purchases({"orders":{}, **state})
            self.assertEqual(restored["subscriptions"]["s1"]["interval"], interval)
        with self.assertRaises(ValueError):
            self.change(state, "subscriptions", record | {"interval":"weekly"})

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
        item = {"id":"w1", "title":"Synthetischer Buchwunsch", "author":"Beispiel", "notes":"Test", "isbn":"978-0-00-000000-1", "asin":"B000TEST01"}
        state = self.change({}, "wishlist", item)
        backup_state = {"orders":{}, "subscriptions":{}, **state}
        self.assertEqual(purchases.normalize_purchases(backup_state), backup_state)
        updated = self.change(state, "wishlist", item | {"title":"Bearbeitet"})
        self.assertEqual(updated["wishlist"]["w1"]["title"], "Bearbeitet")
        self.assertEqual(self.change(updated,"wishlist",{"id":"w1"},remove=True)["wishlist"], {})

    def test_start_month_and_currency_are_persisted_without_repricing_history(self):
        record = self.subscription | {"status":"active","started":"2026-10","currency":"USD"}
        state = self.change({}, "subscriptions", record)
        state = self.change(state, "subscriptions", {"id":"s1"}, month="2026-10",
                            monthly={"decision":"keep","price":"11.10","paid":"2026-10-10","currency":"USD"})
        state = self.change(state, "subscriptions", {"id":"s1","currency":"EUR"})
        saved = state["subscriptions"]["s1"]
        self.assertEqual(saved["started"], "2026-10")
        self.assertEqual(saved["months"]["2026-10"]["currency"], "USD")
        with self.assertRaises(ValueError):
            self.change(state,"subscriptions",{"id":"s1","started":"2026-13"})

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
