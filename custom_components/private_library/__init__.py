"""A private book inventory served by Home Assistant."""
import asyncio
import base64
import json
import logging
import re
import time
from datetime import datetime, timezone
from collections import OrderedDict
from difflib import SequenceMatcher
from pathlib import Path

import voluptuous as vol

from aiohttp import ClientError, web
from homeassistant.components import panel_custom
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store

from .backup import BACKUP_LIMIT, StagedRestoreView
from .planner import PlannerView, is_german
from .purchases import apply_purchase_change, currency, iso_day, normalize_purchases, price

DOMAIN = "private_library"
ROOT = "/api/private_library"
_LOGGER = logging.getLogger(__name__)

CONFIG_SCHEMA = vol.Schema({
    vol.Optional(DOMAIN): vol.Schema({
        
    }),
}, extra=vol.ALLOW_EXTRA)


def valid_book_purchase(book):
    try:
        price(book.get("purchase_price", ""))
        price(book.get("sale_price", ""))
        currency(book, "purchase_currency")
        currency(book, "sale_currency")
        for key in ("purchase_date", "disposition_date"):
            if book.get(key):
                iso_day(book[key])
        disposition = book.get("disposition", "")
        return disposition in ("", "sold", "gifted") and (not book.get("sale_price") or disposition == "sold")
    except ValueError:
        return False


def valid_book(book):
    """Validate persisted records, including inline image types."""
    return (
        isinstance(book, dict)
        and isinstance(book.get("id"), str)
        and isinstance(book.get("title"), str)
        and bool(book["title"].strip())
        and all(isinstance(value, str) for value in book.values())
        and valid_book_purchase(book)
        and all(
            not book.get(key)
            or re.fullmatch(r"data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+", book[key])
            for key in ("cover", "spine_image", "edge_image")
        )
    )


def inventory_book_count(books):
    return sum(book.get("status") != "Wunschliste" and book.get("disposition") not in ("sold", "gifted")
               for book in books)


def normalize_book(book):
    """Normalize legacy status and clear the location of books that left the collection."""
    if str(book.get("status") or "").strip().casefold() in ("", "sub", "-", "–", "—"):
        book = {**book, "status": "Ungelesen"}
    location_fields = ("room", "bookcase", "shelf")
    if book.get("disposition") in ("sold", "gifted") and any(book.get(key) for key in location_fields):
        book = {**book, **dict.fromkeys(location_fields, "")}
    return book


def normalize_books(books):
    """Return normalized books and whether any persisted record changed."""
    cleaned = [normalize_book(book) for book in books]
    return cleaned, any(a is not b for a, b in zip(books, cleaned))


def valid_pair(value, ids):
    """Accept only canonical pairs of existing inventory IDs."""
    if not isinstance(value, str):
        return False
    try:
        pair = json.loads(value)
    except ValueError:
        return False
    return (
        isinstance(pair, list) and len(pair) == 2
        and all(isinstance(item, str) and item in ids for item in pair)
        and pair[0] < pair[1]
        and value == json.dumps(pair, separators=(",", ":"), ensure_ascii=False)
    )


async def async_setup(hass, config):
    """Keep existing YAML installations enabled."""
    if DOMAIN in config:
        return await async_setup_library(hass)
    return True


async def async_setup_entry(hass, entry):
    """Enable the library from the integration settings."""
    if DOMAIN not in hass.data:
        return await async_setup_library(hass)
    return True


async def async_setup_library(hass):
    """Register the shared inventory and the sidebar panel."""
    store = Store(hass, 1, DOMAIN, private=True)
    state = await store.async_load() or {"revision": 0, "books": [], "ignored": []}
    # Idempotently clean up legacy reading statuses and former locations.
    # Keep IDs, covers, timestamps, duplicate links and all other fields intact.
    normalized_books, migrated = normalize_books(state["books"])
    if migrated:
        state = {**state, "revision": state["revision"] + 1, "books": normalized_books}
        await store.async_save(state)
    inventory = InventoryView(hass, store, state)
    hass.http.register_view(inventory)
    hass.http.register_view(InventoryPatchView(inventory))
    hass.http.register_view(PurchaseSummaryView(inventory))
    hass.http.register_view(StagedRestoreView(inventory))
    inventory.planner = await PlannerView.setup(hass, inventory)
    source_store = Store(hass, 1, DOMAIN + "_sources", private=True)
    settings = await source_store.async_load() or {"open_library": True, "google_books": False, "google_key": ""}
    hass.http.register_view(SourcesView(source_store, settings))
    location_store = Store(hass, 1, DOMAIN + "_locations", private=True)
    location_presets = await location_store.async_load() or {"room": [], "bookcase": [], "shelf": [], "tags": []}
    hass.http.register_view(LocationPresetsView(location_store, location_presets))
    theme_store = Store(hass, 1, DOMAIN + "_user_themes", private=True)
    user_themes = await theme_store.async_load() or {}
    hass.http.register_view(UserThemesView(theme_store, user_themes))
    hass.http.register_view(CoverFetchView(async_get_clientsession(hass)))
    hass.http.register_view(LookupView(async_get_clientsession(hass), settings))
    await hass.http.async_register_static_paths([
        StaticPathConfig(f"{ROOT}/assets", str(Path(__file__).parent / "www"), False)
    ])
    await panel_custom.async_register_panel(
        hass,
        webcomponent_name="ha-private-library",
        frontend_url_path="private-library",
        sidebar_title="Bibliothek" if is_german(hass) else "Library",
        sidebar_icon="mdi:bookshelf",
        module_url=f"{ROOT}/assets/panel.js?v=1.3.6",
        require_admin=False,
        config={},
        config_panel_domain=DOMAIN,
    )
    hass.states.async_set(
        "sensor.private_library_books", inventory_book_count(state["books"]),
        {"friendly_name": "Bibliothek – Bücher", "icon": "mdi:bookshelf"},
    )
    hass.data[DOMAIN] = inventory
    return True


class InventoryView(HomeAssistantView):
    """Inventory API protected by Home Assistant authentication."""
    url = ROOT
    name = "api:private_library"
    requires_auth = True

    def __init__(self, hass, store, state):
        self.hass = hass
        self.store = store
        self.state = state
        self.lock = asyncio.Lock()
        self.planner = None

    async def sync_planner(self):
        if self.planner:
            try:
                await self.planner.sync_reading()
            except Exception:
                _LOGGER.exception("Lesetracker konnte nicht mit dem Bestand abgeglichen werden")

    async def get(self, request):
        return self.json(self.state)

    async def post(self, request):
        chunks = bytearray()
        async for chunk in request.content.iter_chunked(65536):
            chunks.extend(chunk)
            if len(chunks) > BACKUP_LIMIT:
                return self.json({"message": "Datei zu groß (max. 100 MiB)."}, 413)
        try:
            payload = json.loads(chunks)
        except ValueError:
            return self.json({"message": "Ungültige Bibliotheksdaten."}, 400)
        return await self.restore(payload)

    async def restore(self, payload):
        """Validate and atomically replace an inventory from a complete backup."""
        try:
            books = payload["books"]
            ignored = payload["ignored"]
            if (
                not isinstance(books, list)
                or not all(valid_book(book) for book in books)
                or len({book["id"] for book in books}) != len(books)
                or not isinstance(ignored, list)
            ):
                raise ValueError
            purchases = normalize_purchases(payload["purchases"]) if "purchases" in payload else None
            ids = {book["id"] for book in books}
            if not all(valid_pair(pair, ids) for pair in ignored):
                raise ValueError
        except (AttributeError, KeyError, TypeError, ValueError):
            return self.json({"message": "Ungültige Bibliotheksdaten."}, 400)
        # Clean up legacy reading statuses and former locations after restoration.
        books, _ = normalize_books(books)
        async with self.lock:
            if payload.get("revision") != self.state["revision"]:
                return self.json({"message": "Der Bestand wurde auf einem anderen Gerät geändert. Bitte aktualisieren und erneut speichern."}, 409)
            next_state = {**self.state, "revision": self.state["revision"] + 1, "books": books, "ignored": ignored}
            if purchases is not None:
                existing = self.state.get("purchases", {})
                next_state["purchases"] = {**existing, **purchases}
            await self.store.async_save(next_state)
            self.state = next_state
        self.hass.states.async_set(
            "sensor.private_library_books", inventory_book_count(books),
            {"friendly_name": "Bibliothek – Bücher", "icon": "mdi:bookshelf"},
        )
        await self.sync_planner()
        return self.json({"revision": next_state["revision"]})


class PurchaseSummaryView(HomeAssistantView):
    """Power the purchase cards without transferring the full book collection."""
    url = ROOT + "/purchases"
    name = "api:private_library:purchases"
    requires_auth = True

    def __init__(self, inventory):
        self.inventory = inventory

    async def get(self, request):
        planner = self.inventory.planner
        events = planner.state["events"] if planner else {}
        return self.json({
            "purchases": self.inventory.state.get("purchases", {}),
            "events": [event for event in events.values() if event["kind"] == "box" and event["ordered"]],
        })


class InventoryPatchView(HomeAssistantView):
    """Save only changed records to stay below proxy request size limits."""
    url = ROOT + "/patch"
    name = "api:private_library:patch"
    requires_auth = True

    def __init__(self, inventory):
        self.inventory = inventory

    async def post(self, request):
        try:
            chunks = bytearray()
            async for chunk in request.content.iter_chunked(65536):
                chunks.extend(chunk)
                if len(chunks) > 512_000:
                    return self.json({"message": "Änderungspaket zu groß (max. 500 KiB)."}, 413)
            payload = json.loads(chunks)
            updated = payload.get("upserts", [])
            deleted = payload.get("deleted", [])
            touch_ids = payload.get("touch_ids", [])
            if (not isinstance(updated, list) or not all(valid_book(book) for book in updated)
                or len({book["id"] for book in updated}) != len(updated)
                or not isinstance(deleted, list) or not all(isinstance(value,str) for value in deleted)
                or len(set(deleted)) != len(deleted)
                or set(deleted) & {book["id"] for book in updated}
                or not isinstance(touch_ids,list) or len(set(touch_ids)) != len(touch_ids)
                or not all(isinstance(item,str) and item in {book["id"] for book in updated} for item in touch_ids)):
                raise ValueError
        except (KeyError, TypeError, ValueError, json.JSONDecodeError):
            return self.json({"message": "Ungültige Änderungsdaten."}, 400)
        inventory = self.inventory
        async with inventory.lock:
            if payload.get("revision") != inventory.state["revision"]:
                return self.json({"message": "Die Bibliothek wurde zwischenzeitlich geändert. Bitte aktualisieren."}, 409)
            books = {book["id"]: book for book in inventory.state["books"]}
            for book in updated:
                book = normalize_book(book)
                prior = books.get(book["id"])
                # Patch submissions contain only modified/new books. Stamp on
                # the server even if a client omitted the legacy touch_ids flag.
                # Never replace the original creation date of an existing book.
                stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
                if prior is None:
                    book = {**book, "created_at": book.get("created_at") or stamp,
                            "updated_at": stamp}
                else:
                    book = {**book, "created_at": prior.get("created_at") or book.get("created_at", ""),
                            "updated_at": stamp}
                books[book["id"]] = book
            for book_id in deleted:
                books.pop(book_id,None)
            ignored = payload.get("ignored", inventory.state["ignored"])
            ids = set(books)
            if not isinstance(ignored,list) or not all(valid_pair(pair,ids) for pair in ignored):
                return self.json({"message": "Ungültige Duplikatverknüpfung."}, 400)
            next_state = {**inventory.state, "revision": inventory.state["revision"] + 1,
                          "books": list(books.values()), "ignored": ignored}
            if "purchase_change" in payload:
                try:
                    next_state["purchases"] = apply_purchase_change(
                        inventory.state.get("purchases", {}), payload["purchase_change"], books.values()
                    )
                except (AttributeError, KeyError, TypeError, ValueError):
                    message = ("Ungültiger oder mit einem Buch verknüpfter Kauf."
                               if is_german(inventory.hass) else "Invalid purchase or linked to a book.")
                    return self.json({"message": message}, 400)
            await inventory.store.async_save(next_state)
            inventory.state = next_state
        inventory.hass.states.async_set(
            "sensor.private_library_books", inventory_book_count(books.values()),
            {"friendly_name": "Bibliothek – Bücher", "icon": "mdi:bookshelf"},
        )
        if updated or deleted:
            await inventory.sync_planner()
        return self.json({"revision": next_state["revision"],
                          **({"purchases": next_state["purchases"]} if "purchase_change" in payload else {})})


class UserThemesView(HomeAssistantView):
    """Store each user's color preferences without touching the shared inventory."""
    url = ROOT + "/user-theme"
    name = "api:private_library:user_theme"
    requires_auth = True

    def __init__(self, store, themes):
        self.store = store
        self.themes = themes if isinstance(themes, dict) else {}
        self.lock = asyncio.Lock()

    @staticmethod
    def user_id(request):
        user = request.get("hass_user")
        return str(user.id) if user and getattr(user, "id", None) else None

    async def get(self, request):
        uid = self.user_id(request)
        if uid is None:
            return self.json({"message": "Benutzer nicht angemeldet."}, 401)
        saved = self.themes.get(uid, {})
        return self.json({"accent": saved.get("accent", "#16746a"), "mode": saved.get("mode", "system"), "library_title": saved.get("library_title", "")})

    async def post(self, request):
        uid = self.user_id(request)
        if uid is None:
            return self.json({"message": "Benutzer nicht angemeldet."}, 401)
        try:
            payload = await request.json()
            if not isinstance(payload, dict):
                raise ValueError
            if "accent" in payload and (not isinstance(payload["accent"], str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", payload["accent"])):
                raise ValueError
            if "mode" in payload and payload["mode"] not in ("system", "light", "dark"):
                raise ValueError
            if "library_title" in payload and (not isinstance(payload["library_title"], str) or len(payload["library_title"]) > 60):
                raise ValueError
        except (ValueError, TypeError, AttributeError):
            return self.json({"message": "Ungültige Anzeigeeinstellungen."}, 400)
        async with self.lock:
            current = self.themes.get(uid, {})
            saved = {**current,
                     "accent": payload.get("accent", current.get("accent", "#16746a")).lower(),
                     "mode": payload.get("mode", current.get("mode", "system")),
                     "library_title": payload.get("library_title", current.get("library_title", "")).strip()}
            next_themes = {**self.themes, uid: saved}
            await self.store.async_save(next_themes)
            self.themes = next_themes
        return self.json(saved)


class LocationPresetsView(HomeAssistantView):
    """Reusable location values, shared by all Home Assistant clients."""
    url = ROOT + "/location-presets"
    name = "api:private_library:location_presets"
    requires_auth = True

    def __init__(self, store, presets):
        self.store = store
        self.presets = presets
        self.lock = asyncio.Lock()

    async def get(self, request):
        return self.json({key: self.presets.get(key, []) for key in ("room", "bookcase", "shelf", "tags")})

    async def post(self, request):
        try:
            data = await request.json()
            if not isinstance(data, dict):
                raise ValueError
            clean = {}
            for key in ("room", "bookcase", "shelf", "tags"):
                values = data.get(key, [])
                if not isinstance(values, list) or len(values) > 300 or not all(isinstance(v, str) and 0 < len(v.strip()) <= 100 for v in values):
                    raise ValueError
                clean[key] = list(dict.fromkeys(v.strip() for v in values))
        except (ValueError, TypeError):
            return self.json({"message": "Ungültige Standort- oder Tagvorlagen."}, 400)
        async with self.lock:
            await self.store.async_save(clean)
            self.presets.clear()
            self.presets.update(clean)
        return self.json(clean)


def _compress_catalog_cover(raw: bytes, content_type: str) -> tuple[str, bytes]:
    """Make small, browser-independent inline covers in a worker thread.

    Avoid Safari decoding/re-encoding third-party originals. Keep encoded data
    below ~85 KiB (including base64) for the existing JSON storage design.
    """
    from io import BytesIO
    from PIL import Image, UnidentifiedImageError

    if not raw:
        raise ValueError("Bildserver hat eine leere Datei geliefert")
    try:
        with Image.open(BytesIO(raw)) as picture:
            if picture.width * picture.height > 24_000_000:
                raise ValueError("Coverbild hat zu viele Pixel")
            picture.load()
            if len(raw) <= 62_000 and content_type in ("image/jpeg", "image/png", "image/webp"):
                return content_type, raw
            if picture.mode in ("RGBA", "LA") or (picture.mode == "P" and "transparency" in picture.info):
                transparent = picture.convert("RGBA")
                background = Image.new("RGBA", transparent.size, (255, 255, 255, 255))
                background.alpha_composite(transparent)
                picture = background.convert("RGB")
            else:
                picture = picture.convert("RGB")
            for limit in (400, 340, 280, 220, 170, 130, 100, 72):
                copy = picture.copy()
                copy.thumbnail((limit, int(limit * 2.5)), Image.Resampling.LANCZOS)
                for quality in (85, 72, 58, 45, 30, 20):
                    stream = BytesIO()
                    copy.save(stream, format="JPEG", quality=quality, optimize=True)
                    if stream.tell() <= 62_000:
                        return "image/jpeg", stream.getvalue()
        raise ValueError("Cover überschreitet auch nach Verkleinerung das Speicherbudget")
    except (UnidentifiedImageError, OSError) as exc:
        raise ValueError("Coverdatei ist beschädigt oder kein lesbares Bild") from exc


class CoverFetchView(HomeAssistantView):
    """Fetch images from a tight allow-list; never fetch arbitrary user URLs."""
    url = ROOT + "/cover-fetch"
    name = "api:private_library:cover_fetch"
    requires_auth = True

    def __init__(self, session):
        self.session = session

    async def get(self, request):
        from urllib.parse import urlsplit
        target = request.query.get("url", "")
        parsed = urlsplit(target)
        allowed = {"covers.openlibrary.org", "books.google.com", "books.googleusercontent.com", "books.google.de"}
        if parsed.scheme != "https" or parsed.hostname not in allowed or parsed.username or parsed.password or parsed.port not in (None, 443):
            return self.json({"message": "Diese Cover-Adresse ist nicht freigegeben."}, 400)
        def safe_image_url(value):
            uri = urlsplit(value)
            host = (uri.hostname or "").lower()
            archive_image = re.fullmatch(r"ia[0-9]+(?:\.[a-z0-9-]+)?\.archive\.org", host)
            archive_download = host in ("archive.org", "www.archive.org") and uri.path.startswith(("/download/", "/services/img/"))
            # Only image hosts or narrowly scoped Archive download paths are allowed.
            return (uri.scheme == "https" and uri.port in (None, 443)
                    and not uri.username and not uri.password
                    and (host in allowed or archive_image is not None or archive_download))

        try:
            # Cover services may redirect to the Internet Archive image servers.
            # Follow only individually verified HTTPS redirects; never follow arbitrary URLs.
            current = target
            for hop in range(8):
                if not safe_image_url(current):
                    return self.json({"message": f"Cover-Weiterleitung auf nicht freigegebenen Host: {(urlsplit(current).hostname or 'unbekannt')[:100]}."}, 502)
                async with self.session.get(current, timeout=18, allow_redirects=False) as res:
                    if res.status in (301, 302, 303, 307, 308):
                        from urllib.parse import urljoin
                        location = res.headers.get("Location", "")
                        current = urljoin(current, location)
                        continue
                    if res.status != 200:
                        return self.json({"message": f"Bildserver meldet HTTP {res.status}."}, 502)
                    image_type = res.headers.get("Content-Type", "").split(";", 1)[0].lower()
                    if image_type not in ("image/jpeg", "image/png", "image/webp"):
                        return self.json({"message": "Der Bildserver liefert keine unterstützte Bilddatei."}, 502)
                    size = 0
                    chunks = []
                    async for part in res.content.iter_chunked(65536):
                        size += len(part)
                        if size > 8 * 1024 * 1024:
                            return self.json({"message": "Cover ist zu groß."}, 413)
                        chunks.append(part)
                    try:
                        optimized_type, optimized_data = await asyncio.to_thread(
                            _compress_catalog_cover, b"".join(chunks), image_type
                        )
                    except ImportError:
                        return self.json({"message": "Bildverarbeitung (Pillow) ist in Home Assistant nicht verfügbar."}, 503)
                    except ValueError as exc:
                        return self.json({"message": str(exc)}, 422)
                    return self.json({
                        "data": f"data:{optimized_type};base64," + base64.b64encode(optimized_data).decode("ascii"),
                        "optimized": True,
                        "original_bytes": size,
                        "stored_bytes": len(optimized_data),
                    })
            return self.json({"message": "Zu viele Weiterleitungen beim Coverdownload."}, 502)
        except (ClientError, asyncio.TimeoutError, ValueError) as exc:
            return self.json({"message": f"Coverdownload fehlgeschlagen ({type(exc).__name__}: {str(exc)[:180]})."}, 502)


class SourcesView(HomeAssistantView):
    """Admin-only catalogue provider configuration; never return the raw key."""
    url = ROOT + "/sources"
    name = "api:private_library:sources"
    requires_auth = True

    def __init__(self, store, settings):
        self.store = store
        self.settings = settings
        self.lock = asyncio.Lock()

    @staticmethod
    def is_admin(request):
        user = request.get("hass_user")
        return bool(user and user.is_admin)

    async def get(self, request):
        return self.json({"can_edit": self.is_admin(request),
            "open_library": bool(self.settings.get("open_library", True)),
            "google_books": bool(self.settings.get("google_books", False)),
            "google_key_set": bool(self.settings.get("google_key"))})

    async def post(self, request):
        if not self.is_admin(request):
            return self.json({"message": "Nur Administratoren dürfen Quellen verwalten."}, 403)
        try:
            body = await request.json()
            if not isinstance(body.get("open_library"), bool) or not isinstance(body.get("google_books"), bool):
                raise ValueError
            key = body.get("google_key", "")
            if not isinstance(key, str) or len(key) > 400:
                raise ValueError
            clear = body.get("clear_key", False)
            if not isinstance(clear, bool):
                raise ValueError
        except (ValueError, TypeError):
            return self.json({"message": "Ungültige Datenquellen-Konfiguration."}, 400)
        async with self.lock:
            current = dict(self.settings)
            current["open_library"] = body["open_library"]
            current["google_books"] = body["google_books"]
            if key.strip():
                current["google_key"] = key.strip()
            if clear:
                current["google_key"] = ""
            if current["google_books"] and not current.get("google_key"):
                return self.json({"message": "Für Google Books fehlt ein API-Schlüssel."}, 400)
            await self.store.async_save(current)
            self.settings.clear()
            self.settings.update(current)
        return self.json({"success": True})


class CatalogHTTPError(Exception):
    def __init__(self, status, retry_after=None):
        self.status = status
        self.retry_after = retry_after
        super().__init__(f"HTTP {status}")


class LookupView(HomeAssistantView):
    """Independent catalog requests; exact ISBN takes precedence over title guesses."""
    url = f"{ROOT}/lookup"
    name = "api:private_library:lookup"
    requires_auth = True
    SOURCES = ("Open Library", "Google Books")
    # No retries against servers that have explicitly declined requests.
    COOLDOWNS = {"Open Library": 120, "Google Books": 900}
    CACHE_TTL = 600
    CACHE_MAX = 96

    def __init__(self, session, settings):
        self.session = session
        self.settings = settings
        self._cooldowns = {}
        self._cache = OrderedDict()
        self._locks = {source: asyncio.Lock() for source in self.SOURCES}
        self._last_request = {source: 0.0 for source in self.SOURCES}

    async def fetch(self, url, params=None, xml=False):
        headers = {"User-Agent": "HomeAssistant-PrivateLibrary/0.3.3 (personal catalogue lookup)",
                   "Accept": "application/xml, text/xml" if xml else "application/json"}
        async with self.session.get(url, params=params, timeout=12, headers=headers) as response:
            if response.status >= 400:
                raise CatalogHTTPError(response.status, response.headers.get("Retry-After"))
            if xml:
                return await response.text()
            return await response.json(content_type=None)

    def _cached(self, source, key):
        record = self._cache.get((source, key))
        if not record:
            return None
        expires, result = record
        if time.monotonic() >= expires:
            del self._cache[(source, key)]
            return None
        self._cache.move_to_end((source, key))
        return result

    def _remember(self, source, key, result):
        self._cache[(source, key)] = (time.monotonic() + self.CACHE_TTL, result)
        self._cache.move_to_end((source, key))
        while len(self._cache) > self.CACHE_MAX:
            self._cache.popitem(last=False)

    async def query_source(self, source, lookup, key):
        now = time.monotonic()
        cached = self._cached(source, key)
        if cached is not None:
            return {"status": "found" if cached else "no_match", "count": len(cached), "cached": True}, cached
        async with self._locks[source]:
            cached = self._cached(source, key)
            if cached is not None:
                return {"status": "found" if cached else "no_match", "count": len(cached), "cached": True}, cached
            until, reason = self._cooldowns.get(source, (0, ""))
            remaining = max(0, int(until - time.monotonic() + 0.999))
            if remaining:
                return {"status": "paused", "detail": reason, "retry_after_seconds": remaining}, []
            # Space calls to a provider, never run concurrent requests to it.
            minimum = 0.7
            delay = minimum - (time.monotonic() - self._last_request[source])
            if delay > 0:
                await asyncio.sleep(delay)
            self._last_request[source] = time.monotonic()
            try:
                result = await lookup()
            except CatalogHTTPError as error:
                if error.status in (403, 429):
                    seconds = self.COOLDOWNS[source]
                    if error.status == 429 and error.retry_after and error.retry_after.isdigit():
                        seconds = min(3600, max(seconds, int(error.retry_after)))
                    self._cooldowns[source] = (time.monotonic() + seconds, str(error))
                detail = str(error)
                return {"status": "error", "detail": detail}, []
            except (asyncio.TimeoutError, ClientError, ValueError, TypeError) as error:
                detail = "Zeitüberschreitung" if isinstance(error, asyncio.TimeoutError) else type(error).__name__
                return {"status": "error", "detail": detail}, []
            except Exception as error:
                return {"status": "error", "detail": type(error).__name__}, []
            self._remember(source, key, result)
            return {"status": "found" if result else "no_match", "count": len(result)}, result

    @staticmethod
    def normalize(text):
        return re.sub(r"[^\w]+", " ", str(text or "").casefold()).strip()

    @classmethod
    def score(cls, entry, isbn, title, author):
        if isbn and entry.get("isbn") == isbn:
            return 100
        if isbn:
            return 0  # A guessed edition is never an exact ISBN result.
        a = cls.normalize(title)
        b = cls.normalize(entry.get("title"))
        title_score = SequenceMatcher(None, a, b).ratio() if a and b else 0
        author_score = SequenceMatcher(None, cls.normalize(author), cls.normalize(entry.get("author"))).ratio() if author else 0
        return round(100 * (title_score * (0.75 if author else 1) + author_score * (0.25 if author else 0)))

    async def open_library(self, isbn, title, author):
        if isbn:
            data = await self.fetch("https://openlibrary.org/api/books", {
                "bibkeys": f"ISBN:{isbn}", "jscmd": "data", "format": "json"})
            item = (data or {}).get(f"ISBN:{isbn}")
            if not item:
                return []
            return [{"title": item.get("title", ""), "subtitle": item.get("subtitle", ""),
                "author": ", ".join(x.get("name", "") for x in item.get("authors", [])),
                "publisher": ", ".join(x.get("name", "") for x in item.get("publishers", [])),
                "isbn": isbn, "published": str(item.get("publish_date", "")),
                "pages": str(item.get("number_of_pages", "")),
                "cover_url": (item.get("cover") or {}).get("large", "") or
                (item.get("cover") or {}).get("medium", "")}]
        params = {"limit": 6, "fields": "title,author_name,publisher,cover_i,isbn,language,edition_key,first_publish_year"}
        if title: params["title"] = title
        if author: params["author"] = author
        data = await self.fetch("https://openlibrary.org/search.json", params)
        # Search returns grouped WORK records. Resolve up to three edition records
        # per search rather than assigning a random grouped ISBN.
        result = []
        edition_fetches = 0
        for book in (data or {}).get("docs", [])[:6]:
            base = {"title": book.get("title", ""),
                    "author": ", ".join((book.get("author_name") or [])[:3]),
                    "publisher": next(iter(book.get("publisher") or []), ""),
                    "cover_url": f"https://covers.openlibrary.org/b/id/{book['cover_i']}-M.jpg" if book.get("cover_i") else "",
                    "note": "Werk gefunden – Ausgabe prüfen"}
            ids = (book.get("edition_key") or [])[:1] if edition_fetches < 4 else []
            for edition_id in ids:
                edition_fetches += 1
                if not re.fullmatch(r"OL[0-9]+M", str(edition_id)):
                    continue
                try:
                    edition = await self.fetch(f"https://openlibrary.org/books/{edition_id}.json")
                except (ClientError, asyncio.TimeoutError, CatalogHTTPError, ValueError, TypeError):
                    continue
                if not isinstance(edition, dict):
                    continue
                isbn_list = edition.get("isbn_13") or edition.get("isbn_10") or []
                publish = edition.get("publish_date") or ""
                covers = edition.get("covers") or []
                result.append({**base,
                    "title": edition.get("title") or base["title"],
                    "subtitle": edition.get("subtitle") or "",
                    "isbn": str(isbn_list[0]) if isbn_list else "",
                    "publisher": ", ".join(edition.get("publishers") or []) or base["publisher"],
                    "published": str(publish),
                    "pages": str(edition.get("number_of_pages") or ""),
                    "cover_url": f"https://covers.openlibrary.org/b/id/{covers[0]}-M.jpg" if covers else base["cover_url"],
                    "note": f"Open-Library-Ausgabe {edition_id} – Ausgabe prüfen"})
            if not ids or not any(x.get("note", "").startswith("Open-Library-Ausgabe") and x.get("title") == base["title"] for x in result):
                result.append({**base, "isbn": ""})
        return result[:12]

    async def google_books(self, isbn, title, author):
        key = self.settings.get("google_key")
        if not key:
            return []
        query = ("isbn:" + isbn) if isbn else " ".join(["intitle:" + title if title else "", "inauthor:" + author if author else ""]).strip()
        data = await self.fetch("https://www.googleapis.com/books/v1/volumes", {"q": query, "key": key, "maxResults": 10})
        entries = []
        for item in data.get("items", []) if isinstance(data, dict) else []:
            volume = item.get("volumeInfo") or {}
            identifiers = volume.get("industryIdentifiers") or []
            values = [re.sub(r"[^0-9X]", "", val.get("identifier", "").upper()) for val in identifiers]
            if isbn and isbn not in values:
                continue
            images = volume.get("imageLinks") or {}
            cover = images.get("thumbnail") or images.get("smallThumbnail") or ""
            if cover.startswith("http://"):
                cover = "https://" + cover[7:]
            entries.append({"title": volume.get("title", ""),
                "subtitle": volume.get("subtitle", ""),
                "author": ", ".join(volume.get("authors") or []),
                "publisher": volume.get("publisher", ""),
                "isbn": isbn if isbn else next((identifier for identifier in values if len(identifier) in (10,13)), ""),
                "published": str(volume.get("publishedDate", "")),
                "pages": str(volume.get("pageCount", "")) if volume.get("pageCount") else "",
                "language": str(volume.get("language", "")),
                "cover_url": cover})
        return entries

    async def get(self, request):
        isbn = re.sub(r"[^0-9X]", "", request.query.get("isbn", "").upper())[:20]
        title = request.query.get("title", "").strip()[:250]
        author = request.query.get("author", "").strip()[:250]
        if isbn and len(isbn) not in (10, 13):
            return self.json({"results": [], "source_status": {"input": "ISBN muss 10 oder 13 Zeichen enthalten"}})
        if not isbn and not title and not author:
            return self.json({"results": [], "source_status": {}})
        key = (isbn, self.normalize(title), self.normalize(author))
        # Every enabled source is checked, even if another source has a match.
        sources = []
        lookups = {}
        if self.settings.get("open_library", True):
            sources.append("Open Library")
            lookups["Open Library"] = lambda: self.open_library(isbn, title, author)
        if self.settings.get("google_books") and self.settings.get("google_key"):
            sources.append("Google Books")
            lookups["Google Books"] = lambda: self.google_books(isbn, title, author)
        if not sources:
            return self.json({"results": [], "work_candidates": [], "source_status": {},
                "failed_sources": [], "unavailable": True})
        responses = await asyncio.gather(*(self.query_source(provider, lookups[provider], (key, self.settings.get("google_key") if provider == "Google Books" else "")) for provider in sources))
        statuses = {}
        results = []
        failed = []
        for source, (status, matches) in zip(sources, responses):
            statuses[source] = status
            if status["status"] in ("error", "paused"):
                failed.append(source)
            for item in matches:
                item = {**item, "source": source}
                item["score"] = self.score(item, isbn, title, author)
                item["match_kind"] = ("exact_isbn" if isbn and item.get("isbn") == isbn
                                      else "edition_candidate" if item.get("isbn")
                                      else "work_candidate")
                # ISBN-only searches must never return a different edition.
                if isbn and item["match_kind"] != "exact_isbn":
                    continue
                results.append(item)
        results.sort(key=lambda item: (item["score"], bool(item.get("cover_url"))), reverse=True)
        # Only if an ISBN scan had no exact match AND a title is available:
        # look for the underlying WORK, never silently assign its ISBN/cover.
        work_candidates = []
        if isbn and title and not results:
            title_key = ("", self.normalize(title), self.normalize(author))
            candidate_sources = [("Open Library",lambda: self.open_library("", title, author))] if "Open Library" in sources else []
            if "Google Books" in sources:
                candidate_sources.append(("Google Books", lambda: self.google_books("", title, author)))
            for provider, lookup in candidate_sources:
                status, matches = await self.query_source(provider, lookup, (title_key, self.settings.get("google_key") if provider == "Google Books" else ""))
                statuses[f"{provider} (Titelsuche)"] = status
                for entry in matches:
                    candidate = {**entry, "source": provider,
                                 "score": self.score(entry, "", title, author),
                                 "match_kind": "work_candidate",
                                 "isbn": "",  # no edition certainty from a work search
                                 "note": "Werk gefunden, gescannte ISBN nicht bestätigt"}
                    if candidate["score"] >= 55:
                        work_candidates.append(candidate)
            work_candidates.sort(key=lambda item: item["score"], reverse=True)
        return self.json({"results": results[:20], "work_candidates": work_candidates[:8],
            "source_status": statuses, "failed_sources": failed,
            "unavailable": len(failed) == len(sources),
            "source": results[0]["source"] if results else None})
