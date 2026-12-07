"""Validation and inventory mutations for subscriptions and preorders."""
import re
from datetime import date, datetime, timezone

ORDER_STATUSES = {"ordered", "processing", "shipped", "delivered", "cancelled"}
SUBSCRIPTION_STATUSES = {"active", "waiting", "cancelled"}
DECISIONS = {"skip", "keep", "sold"}
SUBSCRIPTION_INTERVALS = {"monthly", "bimonthly", "quarterly"}


def iso_day(value):
    normalized = date.fromisoformat(value).isoformat()
    if normalized != value:
        raise ValueError("date")
    return normalized


def field(record, key, limit=200):
    value = record.get(key, "")
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError(key)
    return value.strip()


def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", value):
        raise ValueError("id")
    return value


def price(value):
    if value and not re.fullmatch(r"[0-9]{1,7}(?:\.[0-9]{1,2})?", value):
        raise ValueError("price")
    return value


def currency(record, key="currency"):
    return choice(record, key, {"EUR", "USD"}) if record.get(key) else "EUR"


def month_field(record, key):
    value = field(record, key)
    if value:
        if not re.fullmatch(r"[0-9]{4}-[0-9]{2}", value):
            raise ValueError(key)
        iso_day(value + "-01")
    return value


def choice(record, key, choices):
    value = field(record, key)
    if value not in choices:
        raise ValueError(key)
    return value


def dates(record, *keys):
    result = {}
    for key in keys:
        value = field(record, key)
        result[key] = iso_day(value) if value else ""
    return result


def normalized_purchase(record, kind):
    if kind == "wishlist":
        item = {"id":identifier(record["id"]), "title":field(record,"title"),
                "author":field(record,"author"), "isbn":field(record,"isbn",32),
                "asin":field(record,"asin",32), "notes":field(record,"notes",4000)}
        if not item["title"]:
            raise ValueError("title")
        return item
    item = {
        "id": identifier(record["id"]),
        "title": field(record, "title"),
        "status": choice(record, "status", ORDER_STATUSES if kind == "orders" else SUBSCRIPTION_STATUSES),
        "price": price(field(record, "price")),
        "currency": currency(record),
        "notes": field(record, "notes", 4000),
    }
    if not item["title"]:
        raise ValueError("title")
    if kind == "orders":
        item.update(dates(record, "ordered", "early_access"))
        for key in ("delivery_from", "delivery_to"):
            value = field(record, key)
            if re.fullmatch(r"[0-9]{4}-[0-9]{2}", value):
                iso_day(value + "-01")
            elif value:
                iso_day(value)
            item[key] = value
        if item["delivery_to"] and item["delivery_from"][:7] > item["delivery_to"][:7]:
            raise ValueError("delivery")
        item["issues"] = field(record, "issues", 4000)
        history = record.get("history", [])
        if not isinstance(history, list) or len(history) > 200:
            raise ValueError("history")
        item["history"] = [
            {"at": datetime.fromisoformat(entry["at"]).isoformat(),
             "status": choice(entry, "status", ORDER_STATUSES)} for entry in history
        ]
    else:
        item.update(dates(record, "joined"))
        item["expected_invitation"] = month_field(record, "expected_invitation")
        item["started"] = month_field(record, "started")
        item["interval"] = choice(record, "interval", SUBSCRIPTION_INTERVALS) if "interval" in record else "monthly"
        for key, maximum in (("skip_limit", 12), ("consecutive_limit", 12), ("deadline", 31)):
            raw = field(record, key)
            minimum = 1 if key == "deadline" else 0
            if raw and (not re.fullmatch(r"[0-9]{1,2}", raw) or not minimum <= int(raw) <= maximum):
                raise ValueError(key)
            item[key] = raw
        months = record.get("months", {})
        if not isinstance(months, dict):
            raise ValueError("months")
        item["months"] = {}
        for month, decision in months.items():
            if not re.fullmatch(r"[0-9]{4}-[0-9]{2}", month):
                raise ValueError("month")
            iso_day(month + "-01")
            item["months"][month] = {
                "decision": choice(decision, "decision", DECISIONS),
                "price": price(field(decision, "price")),
                "currency": currency(decision),
                **dates(decision, "paid"),
            }
    return item


def normalize_purchases(value):
    result = {}
    for kind in ("orders", "subscriptions", "wishlist"):
        if kind == "wishlist" and kind not in value:
            continue
        records = value[kind]
        if not isinstance(records, dict):
            raise ValueError(kind)
        result[kind] = {}
        for key, item in records.items():
            normalized = normalized_purchase(item, kind)
            if normalized["id"] != key:
                raise ValueError("id")
            result[kind][key] = normalized
    return result


def apply_purchase_change(purchases, change, books):
    kind = choice(change, "kind", {"orders", "subscriptions", "wishlist"})
    records = purchases.get(kind, {}).copy()
    record = change["record"]
    item_id = identifier(record["id"])
    prior = records.get(item_id)
    if change.get("remove") is True:
        prefix = {"orders":"order:", "subscriptions":"subscription:", "wishlist":"wishlist:"}[kind] + item_id
        if any(book.get("purchase_source") == prefix or book.get("purchase_source", "").startswith(prefix + ":")
               for book in books):
            raise ValueError("linked purchase")
        records.pop(item_id, None)
    else:
        if kind == "orders":
            record = {**record, "history": (prior or {}).get("history", [])}
        elif kind == "subscriptions" and "month" in change:
            if prior is None or prior["status"] == "waiting":
                raise ValueError("subscription")
            record = {**prior, "months": {**prior["months"], change["month"]: change["monthly"]}}
        elif kind == "subscriptions":
            # The editor submits only fields applicable to the selected status.
            record = {**(prior or {}), **record, "months": (prior or {}).get("months", {})}
        item = normalized_purchase(record, kind)
        if kind == "orders" and (prior is None or prior["status"] != item["status"]):
            item["history"] = item["history"][-199:] + [
                {"at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "status": item["status"]}
            ]
        records[item_id] = item
    return {**purchases, kind: records}
