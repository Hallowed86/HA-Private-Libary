"""Stage large JSON backups across proxy-sized authenticated requests."""
import asyncio
import json

from homeassistant.components.http import HomeAssistantView

BACKUP_LIMIT = 100 * 1024**2
CHUNK_LIMIT = 320_000


class StagedRestoreView(HomeAssistantView):
    url = "/api/private_library/restore"
    name = "api:private_library:restore"
    requires_auth = True

    def __init__(self, inventory):
        self.inventory = inventory
        self.lock = asyncio.Lock()
        self.pending = None
        self.expiry = None

    def clear(self):
        self.pending = None
        if self.expiry:
            self.expiry.cancel()
            self.expiry = None

    async def post(self, request):
        user = request.get("hass_user")
        if user is None:
            return self.json({}, 401)
        body = bytearray()
        async for part in request.content.iter_chunked(65536):
            body.extend(part)
            if len(body) > CHUNK_LIMIT:
                return self.json({}, 413)
        try:
            chunk = json.loads(body)
            token, index, fragment = chunk["id"], chunk["index"], chunk["fragment"]
            if (not isinstance(token, str) or not 1 <= len(token) <= 80
                or type(index) is not int or not 0 <= index < 4096
                or not isinstance(fragment, str) or not fragment):
                raise ValueError
            size = len(fragment.encode("utf-8"))
        except (KeyError, TypeError, ValueError):
            return self.json({}, 400)
        async with self.lock:
            owner = (user.id, token)
            pending = self.pending
            if index == 0:
                revision = chunk.get("revision")
                if revision != self.inventory.state["revision"]:
                    return self.json({}, 409)
                if pending and pending["owner"][0] != user.id:
                    return self.json({}, 409)
                self.clear()
                pending = self.pending = {"owner": owner, "revision": revision, "parts": [], "size": 0}
            if not pending or pending["owner"] != owner or index != len(pending["parts"]):
                return self.json({}, 409)
            if pending["revision"] != self.inventory.state["revision"]:
                self.clear()
                return self.json({}, 409)
            pending["size"] += size
            if pending["size"] > BACKUP_LIMIT:
                self.clear()
                return self.json({}, 413)
            pending["parts"].append(fragment)
            if self.expiry:
                self.expiry.cancel()
            self.expiry = asyncio.get_running_loop().call_later(120, self.clear)
            if chunk.get("final") is not True:
                return self.json({"next": index + 1})
            self.clear()
            try:
                payload = json.loads("".join(pending["parts"]))
                if payload["revision"] != pending["revision"]:
                    raise ValueError
            except (KeyError, TypeError, ValueError):
                return self.json({}, 400)
            return await self.inventory.restore(payload)
