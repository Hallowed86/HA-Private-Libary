"""Shared reading progress, release calendar and Companion reminders."""
import asyncio
from datetime import date, datetime, time, timedelta, timezone
import logging
import re
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from homeassistant.components.http import HomeAssistantView
from homeassistant.core import callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store

from .purchases import ORDER_STATUSES, choice, currency, identifier, price

_LOGGER = logging.getLogger(__name__)
PEOPLE = ("1", "2")


def is_german(hass):
    language = getattr(hass.config, "language", "de")
    return re.split("[-_]", language.lower(), maxsplit=1)[0] == "de"


def text(value, limit=200, required=False):
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise ValueError("Bitte die Eingaben prüfen.")
    return value.strip()


def loan_cover(value):
    cover = text(value, 85000)
    if cover and not re.fullmatch(r"data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}", cover):
        raise ValueError("Bitte eine gültige Bilddatei auswählen.")
    return cover


def number(value, maximum, minimum=0):
    if type(value) is not int or not minimum <= value <= maximum:
        raise ValueError("Der Wert liegt außerhalb des erlaubten Bereichs.")
    return value


def day(value):
    return date.fromisoformat(text(value, 10, True)).isoformat()


def delivery(event):
    start, end = event["delivery_start"], event["delivery_end"]
    if end and (not start or end < start):
        raise ValueError("Das Lieferende darf nicht vor dem Lieferbeginn liegen.")


def calendar_event(value):
    kind = value["kind"]
    if kind not in ("release", "box"):
        raise ValueError("Unbekannte Terminart.")
    recipients = value["recipients"]
    if recipients not in ("1", "2", "both"):
        raise ValueError("Bitte Empfänger auswählen.")
    link = text(value.get("link", ""), 2000) if kind == "box" else ""
    if link:
        url = urlsplit(link)
        if url.scheme not in ("https", "http") or not url.hostname or url.username or url.password:
            raise ValueError("Bitte einen gültigen Weblink angeben.")
    ordered = value.get("ordered") is True
    start = day(value["date"]) if value.get("date") or kind != "box" or not ordered else ""
    clock = time.fromisoformat(text(value["time"], 5, True)).strftime("%H:%M") if kind == "box" and start else ""
    result = {
        "id": text(value["id"], 80, True), "kind": kind, "title": text(value["title"], required=True),
        "date": start, "time": clock, "recipients": recipients, "ordered": value.get("ordered") is True,
        "link": link, "delivery_start": "", "delivery_end": "", "arrived_on": "",
    }
    if kind == "box":
        status = choice(value, "order_status", ORDER_STATUSES) if value.get("order_status") else "ordered"
        result.update(
            order_status=status, price=price(text(value.get("price", ""), 12)),
            currency=currency(value), notes=text(value.get("notes", ""), 4000),
            issues=text(value.get("issues", ""), 4000),
            order_id=identifier(value["order_id"]) if value.get("order_id") else "",
            ordered_on=day(value["ordered_on"]) if value.get("ordered_on") else "",
            early_access=day(value["early_access"]) if value.get("early_access") else "",
        )
    if result["ordered"] and value.get("arrived_on"):
        result["arrived_on"] = day(value["arrived_on"])
    if kind == "box" and result["ordered"]:
        for key in ("delivery_start", "delivery_end"):
            if value.get(key):
                result[key] = day(value[key])
        delivery(result)
        if result["arrived_on"]:
            result["order_status"] = "delivered"
    return result


def finished(entry):
    limit = entry["duration"] or entry["pages"]
    return bool(entry.get("completed") or (limit and entry["position"] == limit))


def record_progress(entry, position, date_key, log_id, limit):
    pages = entry["pages"]
    increment = round(position * pages / limit) - round(entry["position"] * pages / limit)
    log = entry["log"] | {log_id: {"date": date_key, "pages": increment, "position": position}}
    return entry | {"position": position, "log": log}


def record_completion(entry):
    completed_on = entry.get("completed_on")
    if not entry.get("completed") or not completed_on or entry.get("completion_recorded"):
        return entry
    limit = entry["duration"] if entry.get("mode") == "audio" else entry["pages"]
    if not limit or not entry["pages"]:
        return entry
    if entry["position"] < limit:
        entry = record_progress(entry, limit, completed_on, "completion:" + completed_on, limit)
    return entry | {"completion_recorded": True}


def book_pages(book):
    try:
        return number(int(book.get("pages") or 0), 100000)
    except (ValueError, TypeError):
        return 0


def sync_entry_pages(entry, pages):
    """Keep reading logs intact when the linked edition's length changes."""
    if not pages or (
        pages == entry.get("inventory_pages")
        and (entry.get("mode") == "audio" or pages == entry["pages"])
    ):
        return entry
    updated = entry | {"pages": pages, "inventory_pages": pages}
    if finished(entry):
        updated["completed"] = True
    return updated


def reminder_devices(pref):
    return pref.get("devices", [pref["device"]] if pref.get("device") else [])


def reminder_jobs(events, settings, zone, now):
    """Yield due reminders in UTC. Ignore box alerts after the sale starts."""
    for event in events:
        box = event["kind"] == "box"
        if event["ordered"]:
            continue
        event_day = date.fromisoformat(event["date"])
        for person in PEOPLE if event["recipients"] == "both" else (event["recipients"],):
            pref = settings.get(person, {})
            devices = reminder_devices(pref)
            if not devices:
                continue
            if box:
                starts = datetime.combine(event_day, time.fromisoformat(event["time"]), zone).astimezone(timezone.utc)
                if now >= starts:
                    continue
                times = [(str(n), starts - timedelta(minutes=n)) for n in (30, 5)]
            else:
                date_to_notify = event_day - timedelta(days=pref["days"])
                due = datetime.combine(date_to_notify, time.fromisoformat(pref["time"]), zone)
                times = [("release", due.astimezone(timezone.utc))]
            for kind, due in times:
                if timedelta(0) <= now - due < timedelta(minutes=2):
                    for device in devices:
                        key = f'{event["id"]}:{device}:{kind}:{due.isoformat()}'
                        legacy_key = f'{event["id"]}:{person}:{kind}:{due.isoformat()}'
                        yield key, legacy_key, event, device, kind


class PlannerView(HomeAssistantView):
    url = "/api/private_library/planner"
    name = "api:private_library:planner"
    requires_auth = True

    def __init__(self, hass, store, state, inventory):
        self.hass = hass
        self.store = store
        self.state = state
        self.inventory = inventory
        self.lock = asyncio.Lock()

    @classmethod
    async def setup(cls, hass, inventory):
        store = Store(hass, 1, "private_library_planner", private=True)
        state = await store.async_load() or {"events": {}, "entries": {}, "settings": {}, "sent": {}}
        view = cls(hass, store, state, inventory)
        await view.sync_reading()
        hass.http.register_view(view)
        unsubscribe = async_track_time_interval(hass, view.check_reminders, timedelta(seconds=15))

        @callback
        def stop(_event):
            unsubscribe()

        hass.bus.async_listen_once("homeassistant_stop", stop)
        return view

    def devices(self):
        return sorted(name for name in self.hass.services.async_services().get("notify", {})
                      if re.fullmatch(r"mobile_app_[a-z0-9_]+", name))

    def payload(self):
        return {key: self.state[key] for key in ("events", "entries", "settings")} | {
            "devices": self.devices(), "zone": self.hass.config.time_zone,
            "tracker_actions": True,
            "reminder_profiles": True,
        }

    async def sync_reading(self):
        async with self.lock:
            self.state = await self.save_synced(self.state)

    async def save_synced(self, state):
        books = {book["id"]:book for book in self.inventory.state["books"]}
        reading = {key:book for key, book in books.items() if book.get("status") == "Lese ich"}
        entries = state["entries"].copy()
        for entry_id, entry in entries.items():
            book = books.get(entry["book_id"]) if entry["source"] == "owned" else None
            entry = record_completion(entry)
            entries[entry_id] = sync_entry_pages(entry, book_pages(book)) if book else entry
        excluded = set(state.get("excluded_reading", [])) & reading.keys()
        tracked = {e["book_id"] for e in entries.values() if e["source"] == "owned"}
        for book_id in reading.keys() - excluded - tracked:
            book = reading[book_id]
            entry_id = "inventory:" + book_id
            entries[entry_id] = dict(id=entry_id, book_id=book_id, source="owned", title=book["title"],
                                     mode="audio" if book.get("format") == "Hörbuch" else "read",
                                     pages=book_pages(book), inventory_pages=book_pages(book), duration=0, position=0, log={})
        updated = state | {"entries": entries, "excluded_reading": sorted(excluded)}
        if updated != self.state:
            await self.store.async_save(updated)
        return updated

    async def get(self, request):
        await self.sync_reading()
        return self.json(self.payload())

    async def update_inventory_book(self, entry, status, finished_day=None):
        if entry["source"] != "owned":
            return
        inventory = self.inventory
        async with inventory.lock:
            books = inventory.state["books"]
            book = next((book for book in books if book["id"] == entry["book_id"]), None)
            if book is None or book.get("status") in (status, "Wunschliste"):
                return
            updated = book | {"status":status, "updated_at":datetime.now(timezone.utc).isoformat(timespec="seconds")}
            if finished_day and not book.get("read_at"):
                updated["read_at"] = finished_day
            state = inventory.state | {"revision":inventory.state["revision"]+1,
                                       "books":[updated if item["id"]==book["id"] else item for item in books]}
            await inventory.store.async_save(state)
            inventory.state = state

    async def post(self, request):
        try:
            value = await request.json()
            async with self.lock:
                changed = self.apply(value)
                if value["action"] in ("add", "progress", "complete"):
                    entry = changed["entries"][value["id"]]
                    if finished(entry):
                        finished_day = entry.get("completed_on") or (day(value["date"]) if value.get("date") else datetime.now(
                            ZoneInfo(self.hass.config.time_zone)).date().isoformat())
                        await self.update_inventory_book(entry, "Gelesen", finished_day)
                    elif value["action"] == "add" or not entry.get("abandoned"):
                        await self.update_inventory_book(entry, "Lese ich")
                elif value["action"] == "entry_status" and value.get("abandoned") is False:
                    await self.update_inventory_book(changed["entries"][value["id"]], "Lese ich")
                if changed is not self.state:
                    self.state = await self.save_synced(changed)
                return self.json(self.payload())
        except (ValueError, KeyError, TypeError, OverflowError) as error:
            message = str(error) if isinstance(error, ValueError) and str(error).endswith(".") else "Ungültige Eingabe."
            return self.json_message(message, status_code=400)

    def apply(self, value):
        action = value["action"]
        if action in ("event", "remove_event"):
            events = self.state["events"].copy()
            event_id = identifier(value["id"])
            prior = events.get(event_id, {})
            sources = {"order:calendar:" + event_id}
            if prior.get("order_id"):
                sources.add("order:" + prior["order_id"])
            linked = any(book.get("purchase_source") in sources
                         for book in self.inventory.state.get("books", []))
            if action == "event":
                event = calendar_event(value)
                order_id = event.get("order_id")
                if prior.get("order_id") and (order_id != prior["order_id"] or not event["ordered"]):
                    raise ValueError("Eine übernommene Vorbestellung kann storniert werden.")
                if order_id:
                    orders = self.inventory.state.get("purchases", {}).get("orders", {})
                    if order_id not in orders or any(item.get("order_id") == order_id and key != event_id
                                                     for key, item in events.items()):
                        raise ValueError("Die Vorbestellung wurde bereits übernommen oder gelöscht.")
                if linked and (event["kind"] != "box" or not event["ordered"]):
                    raise ValueError("Diese Vorbestellung ist mit einer Buchkarte verknüpft.")
                if event["kind"] == "box" and event["ordered"]:
                    history = prior.get("order_history", [])
                    if (not prior.get("ordered") or
                            (prior.get("order_status") or ("delivered" if prior.get("arrived_on") else "ordered"))
                            != event["order_status"]):
                        history = history[-199:] + [{"at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                                                     "status": event["order_status"]}]
                    event["order_history"] = history
                events[event_id] = event
            else:
                if linked or prior.get("order_id"):
                    raise ValueError("Diese Vorbestellung kann storniert werden.")
                events.pop(event_id, None)
            return self.state | {"events": events}
        if action == "settings":
            settings = {}
            devices = self.devices()
            for person in PEOPLE:
                pref = value["settings"][person]
                selected = reminder_devices(pref)
                if not isinstance(selected, list) or len(selected) > 100:
                    raise ValueError("Bitte die Zielgeräte prüfen.")
                selected = list(dict.fromkeys(text(item, required=True) for item in selected))
                allowed = set(devices) | set(reminder_devices(self.state["settings"].get(person, {})))
                if any(device not in allowed for device in selected):
                    raise ValueError("Dieses Zielgerät ist nicht verfügbar.")
                settings[person] = {
                    "name": text(pref.get("name", ""), 60), "devices": selected,
                    "days": number(pref["days"], 365),
                    "time": time.fromisoformat(text(pref["time"], 5, True)).strftime("%H:%M"),
                }
            return self.state | {"settings": settings}
        entries = self.state["entries"].copy()
        entry_id = text(value["id"], 256, True)
        if action == "add":
            if entry_id in entries:
                return self.state
            source, mode = value["source"], value["mode"]
            if source not in ("owned", "borrowed") or mode not in ("read", "audio"):
                raise ValueError("Bitte Herkunft und Format auswählen.")
            book_id = text(value.get("book_id", ""), 160)
            title = text(value["title"], required=source == "borrowed")
            if source == "owned":
                book = next((b for b in self.inventory.state["books"] if b["id"] == book_id), None)
                if not book or book.get("status") == "Wunschliste":
                    raise ValueError("Das Buch ist nicht mehr im Bestand.")
                title = book["title"]
                if any(e["source"]=="owned" and e["book_id"]==book_id and not finished(e) for e in entries.values()):
                    raise ValueError("Dieses Buch ist bereits im Lesetracker.")
            pages = number(value["pages"], 100000, 1)
            duration = number(value["duration"], 3600000, 1) if mode == "audio" else 0
            position = number(value["position"], duration or pages)
            entries[entry_id] = dict(id=entry_id, source=source, mode=mode, title=title,
                                     book_id=book_id if source=="owned" else "",
                                     library=text(value.get("library", "")) if source=="borrowed" else "",
                                     pages=pages, duration=duration, position=position, log={},
                                     **(self.loan_dates(value) if source=="borrowed" else {"inventory_pages":book_pages(book)}))
            if source == "borrowed" and not entries[entry_id]["returned_on"] and value.get("cover"):
                entries[entry_id]["cover"] = loan_cover(value["cover"])
        elif action == "remove_entry":
            removed = entries.pop(entry_id, None)
            if removed and removed["source"] == "owned":
                excluded = set(self.state.get("excluded_reading", [])) | {removed["book_id"]}
                return self.state | {"entries":entries, "excluded_reading":sorted(excluded)}
        elif action == "loan_dates":
            entry = entries[entry_id]
            if entry["source"] != "borrowed":
                raise ValueError("Rückgabedaten sind nur für ausgeliehene Titel verfügbar.")
            updated = entry | self.loan_dates(value)
            if updated["returned_on"]:
                updated.pop("cover", None)
            entries[entry_id] = updated
        elif action == "loan_cover":
            entry = entries[entry_id]
            if entry["source"] != "borrowed" or entry.get("returned_on"):
                raise ValueError("Cover sind nur für offene Ausleihen verfügbar.")
            updated = entry.copy()
            cover = loan_cover(value["cover"])
            if cover:
                updated["cover"] = cover
            else:
                updated.pop("cover", None)
            entries[entry_id] = updated
        elif action == "configure":
            entry = entries[entry_id]
            if entry["position"] or entry["log"] or entry.get("completed"):
                raise ValueError("Die Maßeinheit kann nach dem ersten Fortschritt nicht geändert werden.")
            mode = value["mode"]
            if mode not in ("read","audio"):
                raise ValueError("Bitte Lesen oder Hören auswählen.")
            entries[entry_id] = entry | {"mode":mode, "pages":number(value["pages"],100000,1),
                "duration":number(value["duration"],3600000,1) if mode=="audio" else 0}
        elif action == "complete":
            entry = entries[entry_id]
            if entry.get("abandoned"):
                raise ValueError("Bitte den Titel zuerst fortsetzen.")
            completed_on = entry.get("completed_on") or day(value["date"])
            entries[entry_id] = record_completion(entry | {"completed":True, "completed_on":completed_on})
        elif action == "favorite":
            entry = entries[entry_id]
            if finished(entry) or entry.get("abandoned"):
                raise ValueError("Nur laufende Titel lassen sich favorisieren.")
            entries[entry_id] = entry | {"favorite": value.get("favorite") is True}
        elif action == "entry_status":
            entry = entries[entry_id]
            if finished(entry):
                raise ValueError("Der Titel ist bereits abgeschlossen.")
            entries[entry_id] = entry | {"abandoned": value.get("abandoned") is True}
        elif action == "progress":
            entry = entries[entry_id]
            if entry.get("abandoned"):
                raise ValueError("Bitte den Titel zuerst fortsetzen.")
            log_id = text(value["log_id"], 80, True)
            if log_id in entry["log"]:
                return self.state
            limit = entry["duration"] if entry["mode"] == "audio" else entry["pages"]
            if not limit or not entry["pages"] or entry.get("completed"):
                raise ValueError("Bitte zuerst die Angaben zum Fortschritt ergänzen.")
            position = number(value["position"], limit)
            if position <= entry["position"]:
                raise ValueError("Der neue Fortschritt muss über dem zuletzt gespeicherten Wert liegen.")
            entries[entry_id] = record_progress(entry, position, day(value["date"]), log_id, limit)
        else:
            raise ValueError("Unbekannte Aktion.")
        return self.state | {"entries": entries}

    @staticmethod
    def loan_dates(value):
        return {key:day(value[key]) if value.get(key) else "" for key in ("returned_on","return_due")}

    async def check_reminders(self, now):
        async with self.lock:
            sent = {key: stamp for key, stamp in self.state["sent"].items() if now.timestamp()-stamp < 172800}
            zone = ZoneInfo(self.hass.config.time_zone)
            devices = self.devices()
            german = is_german(self.hass)
            for key, legacy_key, event, service, kind in reminder_jobs(self.state["events"].values(), self.state["settings"], zone, now):
                if key in sent or legacy_key in sent or service not in devices:
                    continue
                url = event["link"] or "/private-library"
                data = {"url": url, "clickAction": url}
                if event["link"]:
                    data["actions"] = [{"action": "URI", "title": "Zur Bestellung" if german else "Order page", "uri": url}]
                if kind == "release":
                    title = "Bucherscheinung" if german else "Book release"
                    message = (f'„{event["title"]}“ erscheint am {event["date"]}.' if german
                               else f'“{event["title"]}” is released on {event["date"]}.')
                else:
                    title = "SE Pre-Order"
                    message = (f'Die Vorbestellung für „{event["title"]}“ startet um {event["time"]} Uhr.' if german
                               else f'Pre-orders for “{event["title"]}” open at {event["time"]}.')
                try:
                    await self.hass.services.async_call("notify", service, {
                        "title": title,
                        "message": message, "data": data,
                    }, blocking=True)
                except Exception:
                    _LOGGER.exception("Bibliothekserinnerung konnte nicht gesendet werden")
                    continue
                sent[key] = now.timestamp()
            if sent != self.state["sent"]:
                updated = self.state | {"sent": sent}
                await self.store.async_save(updated)
                self.state = updated
