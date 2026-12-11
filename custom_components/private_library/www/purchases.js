import {tr, ui, uiLocale} from "./i18n.js?v=1.3.6";

const escape = value => String(value ?? "").replace(/[&<>"']/g, char =>
  ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[char]);
const currency = (cents, code = "EUR") => new Intl.NumberFormat(uiLocale(), {style:"currency", currency:code}).format(cents / 100);
const currencies = {EUR:"EUR (€)", USD:"USD ($)"};
const spendingDate = order => order.ordered || order.calendarDate;
const dateLabel = value => value ? new Date(value).toLocaleDateString(uiLocale(), {timeZone:"UTC"}) : "–";
const monthKey = (year, month) => `${year}-${String(month).padStart(2, "0")}`;
const monthLabel = month => new Date(month + "-01").toLocaleDateString(uiLocale(),
  {month:"long", year:"numeric", timeZone:"UTC"});

export const orderStatuses = {
  ordered:"Bestellt", processing:"In Bearbeitung", shipped:"Versandt",
  delivered:"Angekommen", cancelled:"Storniert"
};
const subscriptionStatus = {active:"Aktive Abos", waiting:"Wartelisten", cancelled:"Gekündigte Abos"};
const subscriptionIntervals = {monthly:"Monatlich", bimonthly:"Alle 2 Monate", quarterly:"Quartalsweise"};
const decisions = {skip:"Skip", keep:"Behalten", sold:"Verkauft"};
const orderDates = {ordered:"Bestelldatum", early_access:"Early Access"};
const deliveryDates = {delivery_from:"Voraussichtliche Lieferung ab", delivery_to:"Voraussichtliche Lieferung bis"};
const waitlistDates = {joined:"Eintragung in die Warteliste", expected_invitation:"Erwartete Einladung"};
const preciseDateLabel = value => value ? new Date(value).toLocaleDateString(uiLocale(),
  {day:"2-digit", month:"2-digit", year:"numeric", timeZone:"UTC"}) : "–";
const monthAttributes = 'min="0001-01" max="9999-12" pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="YYYY-MM"';
const deliveryLabel = value => value ? monthLabel(value.slice(0, 7)) : "–";

function options(labels, selected) {
  return Object.entries(labels).sort(([a], [b]) => Number(Boolean(a)) - Number(Boolean(b))).map(([key, label]) =>
    `<option value="${escape(key)}" ${selected === key ? "selected" : ""}>${escape(tr(label))}</option>`).join("");
}

function input(name, label, value, type = "text", attributes = "") {
  return `<label>${escape(tr(label))}<input name="${name}" type="${type}" value="${escape(value)}" ${attributes}></label>`;
}

function select(name, label, labels, selected) {
  return `<label>${escape(tr(label))}<select name="${name}" data-native-select>${options(labels, selected)}</select></label>`;
}

function subscriptionStart(value, currentYear) {
  const [year = "", month = ""] = (value || "").split("-");
  const months = {"":"–"};
  const formatter = new Intl.DateTimeFormat(uiLocale(), {month:"long", timeZone:"UTC"});
  for (let index = 0; index < 12; index++) {
    months[String(index + 1).padStart(2, "0")] = formatter.format(Date.UTC(2000, index, 1));
  }
  const years = {"":"–"};
  for (let yearOption = currentYear - 30; yearOption <= currentYear + 10; yearOption++) {
    years[String(yearOption)] = String(yearOption);
  }
  if (year) years[year] = year;
  return ui`<fieldset class="subscription-start"><legend>Abo-Beginn</legend>
    ${select("startedMonth", "Monat", months, month)}
    ${select("startedYear", "Jahr", years, year)}
  </fieldset>`;
}

function textarea(name, label, value) {
  return `<label>${escape(tr(label))}<textarea name="${name}" maxlength="4000">${escape(value)}</textarea></label>`;
}

function priceInput(value, code, label = "Kosten") {
  return input("price", label, value, "number", 'min="0" max="9999999.99" step="0.01"') +
    select("currency", "Währung", currencies, code || "EUR");
}

function detail(label, value) {
  return `<div><dt>${escape(tr(label))}</dt><dd>${escape(value || "–")}</dd></div>`;
}

function cents(value) {
  if (!/^[0-9]{1,7}(?:\.[0-9]{1,2})?$/.test(value || "")) return 0;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export const formatPurchasePrice = (value, code) => currency(cents(value), code || "EUR");

export function purchasingTotals(books, purchases, year, code = "EUR") {
  const months = Array.from({length:12}, () => ({books:0, orders:0, subscriptions:0, revenue:0, skip:0, keep:0, sold:0}));
  const index = value => {
    const match = /^(\d{4})-(0[1-9]|1[0-2])-\d{2}$/.exec(value || "");
    return match && Number(match[1]) === Number(year) ? Number(match[2]) - 1 : -1;
  };
  const add = (kind, date, amount, recordedCurrency) => {
    const month = index(date);
    if (month >= 0 && (recordedCurrency || "EUR") === code) months[month][kind] += cents(amount);
  };
  for (const book of books) {
    if (!book.purchase_source) add("books", book.purchase_date, book.purchase_price, book.purchase_currency);
    if (book.disposition === "sold") add("revenue", book.disposition_date, book.sale_price, book.sale_currency);
  }
  for (const order of Object.values(purchases?.orders || {})) {
    if (order.status !== "cancelled") add("orders", spendingDate(order), order.price, order.currency);
  }
  for (const subscription of Object.values(purchases?.subscriptions || {})) {
    if (subscription.status === "waiting") continue;
    for (const [month, payment] of Object.entries(subscription.months)) {
      const decisionMonth = index(month + "-01");
      if (decisionMonth >= 0) months[decisionMonth][payment.decision]++;
      if (payment.decision !== "skip") add("subscriptions", payment.paid, payment.price, payment.currency);
    }
  }
  return months;
}

export function ordersWithCalendar(orders = {}, events = []) {
  const titleKey = title => title.trim().normalize("NFKC").replace(/\s+/g," ").toLowerCase();
  const byTitle = records => {
    const index = new Map();
    for (const record of records) {
      const key = titleKey(record.title);
      index.set(key, [...(index.get(key) || []), record]);
    }
    return index;
  };
  const existing = Object.values(orders);
  const native = byTitle(existing);
  const calendarEvents = events.filter(event => event.kind === "box" && event.ordered);
  const calendar = byTitle(calendarEvents);
  const explicitOrderIds = new Set(calendarEvents.map(event => event.order_id).filter(Boolean));
  const result = {...orders};
  for (const event of calendarEvents) {
    const title = titleKey(event.title);
    const matches = native.get(title);
    const claimed = explicitOrderIds.has(matches?.[0]?.id);
    const order = event.order_id ? orders[event.order_id] :
      !claimed && matches?.length === 1 && calendar.get(title).length === 1 ? matches[0] : null;
    const id = order?.id || "calendar:" + event.id;
    const calendarFields = !order || Boolean(event.order_id);
    const status = calendarFields ? event.order_status || (event.arrived_on ? "delivered" : "ordered") :
      event.arrived_on && order.status !== "cancelled" ? "delivered" : order.status;
    result[id] = {
      ...order, id, status, title:calendarFields ? event.title : order.title,
      ordered:calendarFields ? event.ordered_on : order.ordered,
      early_access:calendarFields ? event.early_access : order.early_access,
      price:calendarFields ? event.price || "" : order.price || event.price || "",
      currency:calendarFields || !order.price ? event.currency : order.currency,
      notes:calendarFields ? event.notes : order.notes,
      issues:calendarFields ? event.issues : order.issues,
      history:[...(order?.history || []), ...(event.order_history || [])],
      delivery_from:calendarFields ? event.delivery_start : order.delivery_from || event.delivery_start,
      delivery_to:calendarFields ? event.delivery_end : order.delivery_to || event.delivery_end,
      calendarEventId:event.id, calendarDate:event.date, arrivedOn:event.arrived_on,
      calendarOnly:!order
    };
  }
  return result;
}

function deliveryDay(value, end = false) {
  if (value?.length !== 7) return value || "";
  if (!end) return value + "-01";
  const [year, month] = value.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${value}-${last}`;
}

export function calendarEventsForOrders(orders, events) {
  const combined = {...events};
  for (const order of Object.values(ordersWithCalendar(orders, Object.values(events)))) {
    const event = events[order.calendarEventId];
    if (event?.order_id || order.calendarOnly) continue;
    const id = event?.id || "purchase:" + order.id;
    combined[id] = {
      ...event, id, kind:"box", title:order.title, ordered:true, order_id:order.id,
      date:event?.date || "",
      time:event?.time || "19:00", recipients:event?.recipients || "both",
      price:order.price, currency:order.currency, notes:order.notes, issues:order.issues,
      ordered_on:order.ordered, early_access:order.early_access, order_status:order.status,
      delivery_start:deliveryDay(order.delivery_from || order.delivery_to),
      delivery_end:deliveryDay(order.delivery_to || (order.delivery_from?.length === 7 ? order.delivery_from : ""), true),
      arrived_on:order.arrivedOn
    };
  }
  return combined;
}

export function sortOrders(orders, sort) {
  return [...orders].sort((a, b) => {
    const key = sort === "delivery" ? "delivery_from" : sort === "order" ? "ordered" : "";
    if (key) {
      const first = a[key], second = b[key];
      if (Boolean(first) !== Boolean(second)) return first ? -1 : 1;
      if (first && second && first !== second) {
        return sort === "order" ? second.localeCompare(first) : first.localeCompare(second);
      }
    }
    return a.title.localeCompare(b.title, uiLocale());
  });
}

export function purchaseSourceLabel(purchases, source) {
  const [kind, id, month] = (source || "").split(":");
  if (kind === "order") {
    const order = purchases?.orders?.[source.slice(6)] || (source.startsWith("order:calendar:") &&
      Object.values(purchases?.orders || {}).find(item => item.calendarEventId === source.slice(15)));
    if (order) return tr("Vorbestellung") + " · " + order.title;
  }
  const subscription = purchases?.subscriptions?.[id];
  if (kind === "subscription" && subscription && /^\d{4}-\d{2}$/.test(month || "")) {
    return subscription.title + " · " + monthLabel(month);
  }
  return source ? tr("Gespeicherte Kaufverknüpfung") : "";
}

export function purchaseSources(purchases, selected) {
  const labels = {"":"Einzelkauf / kein Bezug"};
  for (const order of Object.values(purchases?.orders || {})) {
    if (order.status !== "cancelled" || selected === "order:" + order.id) {
      labels["order:" + order.id] = tr("Vorbestellung") + " · " + order.title;
    }
  }
  for (const subscription of Object.values(purchases?.subscriptions || {})) {
    if (subscription.status === "waiting") continue;
    for (const [month, payment] of Object.entries(subscription.months).sort(([a],[b]) => b.localeCompare(a))) {
      if (payment.decision !== "skip") {
        labels[`subscription:${subscription.id}:${month}`] = subscription.title + " · " + monthLabel(month);
      }
    }
  }
  if (selected && !Object.hasOwn(labels, selected)) labels[selected] = purchaseSourceLabel(purchases, selected);
  return options(labels, selected);
}

export function purchaseStatisticDates(books, purchases) {
  const dates = [];
  for (const book of books) {
    if (!book.purchase_source && cents(book.purchase_price)) dates.push(book.purchase_date);
    if (book.disposition === "sold" && cents(book.sale_price)) dates.push(book.disposition_date);
  }
  for (const order of Object.values(purchases?.orders || {})) {
    if (order.status !== "cancelled" && cents(order.price)) dates.push(spendingDate(order));
  }
  for (const subscription of Object.values(purchases?.subscriptions || {})) {
    if (subscription.status === "waiting") continue;
    for (const [month, payment] of Object.entries(subscription.months)) {
      dates.push(month + "-01");
      if (payment.decision !== "skip" && cents(payment.price)) dates.push(payment.paid);
    }
  }
  return dates;
}

export function purchaseStatistics(books, purchases, year, code = "EUR") {
  const labels = {books:"Einzelkäufe", orders:"Vorbestellungen", subscriptions:"Buch-Abos",
    revenue:"Verkaufserlöse", ...decisions};
  const keys = Object.keys(labels);
  const rows = purchasingTotals(books, purchases, year, code);
  const sums = Object.fromEntries(keys.map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)]));
  const formatted = row => keys.map((key, i) => `<td>${i < 4 ? currency(row[key], code) : row[key]}</td>`).join("");
  const money = row => {
    const gross = row.books + row.orders + row.subscriptions;
    return `<td>${currency(gross, code)}</td><td>${currency(gross - row.revenue, code)}</td>`;
  };
  return ui`<section class="analytics-section purchase-section"><h3>Buchausgaben und Abo-Entscheidungen</h3>
    ${select("statisticsCurrency", "Währung", currencies, code)}
    <p class="muted">Einzelkäufe zählen nach Kaufdatum, Vorbestellungen nach Bestelldatum und Abos nach Zahlungsdatum. Verkaufserlöse mindern die Nettoausgaben im Verkaufsmonat.</p>
    <div class="purchase-table" tabindex="0" role="region" aria-label="Monats- und Jahresübersicht"><table>
    <thead><tr><th scope="col">Monat</th>${Object.values(labels).map(label => `<th scope="col">${escape(tr(label))}</th>`).join("")}
    <th scope="col">Ausgaben</th><th scope="col">Nettoausgaben</th></tr></thead>
    <tbody>${rows.map((row, i) => `<tr><th scope="row">${escape(new Date(year, i, 1).toLocaleDateString(uiLocale(), {month:"long"}))}</th>${formatted(row)}${money(row)}</tr>`).join("")}</tbody>
    <tfoot><tr><th scope="row">${year}</th>${formatted(sums)}${money(sums)}</tr></tfoot>
    </table></div></section>`;
}

export function skipUsage(months, month) {
  const position = value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1;
  const current = position(month);
  const skipped = new Set(Object.entries(months || {}).filter(([key, value]) =>
    key !== month && value.decision === "skip").map(([key]) => position(key)));
  // Check every 12-month window that would contain the new skip, including
  // already logged months after a historical decision.
  let annual = 0;
  let inWindow = 0;
  for (let month = current - 11; month <= current + 11; month++) {
    inWindow += Number(skipped.has(month)) - Number(skipped.has(month - 12) && month - 12 >= current - 11);
    annual = Math.max(annual, inWindow);
  }
  let consecutive = 0;
  for (let index = current - 1; skipped.has(index); index--) consecutive++;
  for (let index = current + 1; skipped.has(index); index++) consecutive++;
  return {annual, consecutive};
}

export function usedSkips(months, month) {
  const skips = Object.entries(months || {}).filter(([, value]) => value.decision === "skip");
  const [year, selected] = month.split("-").map(Number);
  const position = year * 12 + selected - 1;
  const skipped = new Set(skips.map(([value]) => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1));
  const annual = [...skipped].filter(index => index >= position - 11 && index <= position).length;
  let consecutive = 0;
  let index = Object.hasOwn(months || {}, month) ? position : position - 1;
  while (skipped.has(index)) {
    consecutive++;
    index--;
  }
  return {annual, consecutive};
}

export function showPurchases(library, kind, initialGroup, calendarEventId) {
  const orders = kind === "orders";
  const statuses = orders ? orderStatuses : subscriptionStatus;
  const title = orders ? "Vorbestellungen" : initialGroup === "waiting" ? "Wartelisten" : "Buch-Abos";
  const records = () => Object.values(library.purchaseData()[kind] || {});
  const now = new Date();
  const currentMonth = monthKey(now.getFullYear(), now.getMonth() + 1);
  let sort = "title";
  let group = initialGroup || (orders ? "all" : "active");
  const used = record => {
    const {annual, consecutive} = usedSkips(record.months, currentMonth);
    return [
      ["Verbrauchte Skips in den letzten 12 Monaten", annual, record.skip_limit],
      ["Verbrauchte Skips in Folge", consecutive, record.consecutive_limit]
    ].map(([label, count, limit]) => detail(label, limit ? `${count} / ${limit}` : String(count))).join("");
  };
  const open = body => {
    const dialog = library.modal(title, `<div class="purchase-section">${body}</div>`);
    dialog.dataset.kind = "purchases";
    return dialog;
  };
  const save = async change => {
    await library.savePurchase({kind, ...change});
  };
  const backButton = () => ui`<button type="button" data-purchase-back>Zur Übersicht</button>`;
  const wireBack = dialog => {dialog.querySelector("[data-purchase-back]").onclick = () => overview();};

  function overview(calendarFailed = false) {
    const filtered = records().filter(record => group === "all" || record.status === group);
    const entries = orders ? sortOrders(filtered, sort) : filtered.sort((a, b) => a.title.localeCompare(b.title));
    const filters = orders ? {all:"Alle", ...statuses} : statuses;
    const dialog = open(ui`<div class="purchase-toolbar">
      ${select("group", "Status", filters, group)}
      ${orders ? select("sort", "Sortieren nach", {title:"Alphabetisch", delivery:"Lieferdatum", order:"Bestelldatum"}, sort) : ""}
      <button type="button" class="primary" data-purchase-add>${escape(tr(orders ? "Vorbestellung hinzufügen" : group === "waiting" ? "Wartelistenplatz hinzufügen" : "Abo hinzufügen"))}</button>
      </div>${calendarFailed ? ui`<p role="status">Kalender-Vorbestellungen konnten nicht geladen werden.</p>` : ""}<div class="purchase-list">${entries.map((record, i) => ui`<button type="button" data-purchase-index="${i}">
        <strong>${escape(record.title)}</strong><small>${escape(tr(statuses[record.status]))}
        ${orders && record.delivery_from ? " · " + deliveryLabel(record.delivery_from) : ""}
        ${record.status === "waiting" && record.expected_invitation ? " · " + deliveryLabel(record.expected_invitation) : ""}
        ${record.status !== "waiting" && record.price ? " · " + formatPurchasePrice(record.price, record.currency) : ""}</small>
      </button>`).join("") || ui`<p class="muted">Keine Einträge in dieser Auswahl.</p>`}</div>`);
    dialog.querySelector("[name=group]").onchange = e => {group = e.target.value; overview(calendarFailed);};
    if (orders) dialog.querySelector("[name=sort]").onchange = e => {sort = e.target.value; overview(calendarFailed);};
    dialog.querySelector("[data-purchase-add]").onclick = orders
      ? library.localAction(dialog, () => library.openCalendarOrder({create:true, cancel:() => overview(calendarFailed)}))
      : () => editor({status:group});
    dialog.querySelectorAll("[data-purchase-index]").forEach(button => {
      button.onclick = () => details(entries[Number(button.dataset.purchaseIndex)]);
    });
  }

  const subscriptionPriceLabel = record => record.interval && record.interval !== "monthly"
    ? "Richtpreis pro Ausgabe" : "Monatlicher Richtpreis";

  function details(record) {
    const waiting = !orders && record.status === "waiting";
    const orderDetails = () => ui`<dl class="purchase-details">${Object.entries(orderDates).map(([key, label]) =>
      detail(label, dateLabel(record[key]))).join("")}
      ${record.calendarDate ? detail("Vorbestellungstermin",dateLabel(record.calendarDate)) : ""}${Object.entries(deliveryDates).map(([key, label]) =>
      detail(label, deliveryLabel(record[key]))).join("")}${record.arrivedOn ? detail("Ankunftsdatum", dateLabel(record.arrivedOn)) : ""}${detail("Probleme", record.issues)}</dl>
      ${record.history.length ? ui`<h3>Statusverlauf</h3><ol class="purchase-history">${[...record.history].reverse().map(entry =>
        `<li><time datetime="${escape(entry.at)}">${escape(new Date(entry.at).toLocaleString(uiLocale()))}</time> · ${escape(tr(statuses[entry.status]))}</li>`).join("")}</ol>` : ""}`;
    const subscriptionDetails = () => ui`<dl class="purchase-details">
      ${detail("Abo-Beginn", deliveryLabel(record.started))}
      ${detail("Abo-Rhythmus", tr(subscriptionIntervals[record.interval || "monthly"]))}${used(record)}
      ${detail("Skip-Frist (Tag im Monat)", record.deadline)}</dl>
      <h3>Entscheidungen nach Monat</h3>
      <button type="button" data-month="">Monat erfassen</button>
      <div class="purchase-list">${Object.entries(record.months).sort(([a], [b]) => b.localeCompare(a))
        .map(([month, payment]) => ui`<button type="button" data-month="${escape(month)}">
        <strong>${escape(monthLabel(month))}</strong><small>${escape(tr(decisions[payment.decision]))}
        ${payment.price !== "" ? " · " + formatPurchasePrice(payment.price, payment.currency) : ""}
        ${payment.paid ? " · " + dateLabel(payment.paid) : ""}</small></button>`).join("")}</div>`;
    const dialog = open(ui`<h3>${escape(record.title)}</h3><dl class="purchase-details">
      ${detail(orders ? "Versandstatus" : "Status", tr(statuses[record.status]))}
      ${waiting
        ? detail(waitlistDates.joined, preciseDateLabel(record.joined)) + detail(waitlistDates.expected_invitation, deliveryLabel(record.expected_invitation))
        : detail(orders ? "Kosten" : subscriptionPriceLabel(record), record.price ? formatPurchasePrice(record.price, record.currency) : "")}
      ${detail("Notizen", record.notes)}</dl>
      ${orders ? orderDetails() : waiting ? "" : subscriptionDetails()}
      <div class="editor-toolbar">${backButton()}
      <button type="button" class="primary" data-purchase-edit>Bearbeiten</button>
      ${orders && record.status === "delivered" ? library.orderBookActions(record) : ""}</div>`);
    wireBack(dialog);
    const edit = dialog.querySelector("[data-purchase-edit]");
    edit.onclick = orders
      ? library.localAction(dialog, () => library.openCalendarOrder({id:record.calendarEventId || "purchase:" + record.id, cancel:() => details(record)}))
      : () => editor(record);
    if (orders) library.bindOrderBookActions(dialog, record);
    dialog.querySelectorAll("[data-month]").forEach(button => {
      button.onclick = () => monthlyEditor(record, button.dataset.month);
    });
  }

  function editor(record) {
    const dialog = open(ui`<form class="purchase-form">
      ${input("title", "Abo-Name", record.title, "text", 'maxlength="200" required')}
      ${select("status", "Status", statuses, record.status)}
      ${ui`
        <div class="purchase-fields" data-subscription-fields>
          ${subscriptionStart(record.started, now.getFullYear())}
          ${select("interval", "Abo-Rhythmus", subscriptionIntervals, record.interval || "monthly")}
          ${priceInput(record.price, record.currency, "Richtpreis pro Ausgabe")}
          ${input("skip_limit", "Maximale Skips in 12 Monaten", record.skip_limit, "number", 'min="0" max="12"')}
          ${input("consecutive_limit", "Maximale Skips in Folge", record.consecutive_limit, "number", 'min="0" max="12"')}
          ${input("deadline", "Skip-Frist (Tag im Monat)", record.deadline, "number", 'min="1" max="31"')}
          ${record.id ? `<dl class="purchase-details purchase-used">${used(record)}</dl>` : ""}
        </div><div class="purchase-fields" data-waitlist-fields>
          ${input("joined", waitlistDates.joined, record.joined, "date")}
          ${input("expected_invitation", waitlistDates.expected_invitation, record.expected_invitation, "month", monthAttributes)}
        </div>`}
      ${textarea("notes", "Notizen", record.notes)}
      <div class="editor-toolbar">${backButton()}<button class="primary">Speichern</button>
      ${record.id ? ui`<button type="button" class="danger" data-purchase-delete>Eintrag löschen</button>` : ""}</div></form>`);
    wireBack(dialog);
    const form = dialog.querySelector("form");
    if (!orders) {
      const status = form.elements.status;
      const syncFields = () => {
        const waiting = status.value === "waiting";
        for (const [selector, visible] of [["[data-waitlist-fields]", waiting], ["[data-subscription-fields]", !waiting]]) {
          const fields = form.querySelector(selector);
          fields.hidden = !visible;
          fields.querySelectorAll("input,select").forEach(field => {field.disabled = !visible;});
        }
      };
      status.onchange = syncFields;
      syncFields();
    }
    form.onsubmit = event => {
      event.preventDefault();
      library.localAction(dialog, async () => {
        const values = Object.fromEntries(new FormData(form));
        if ("startedMonth" in values) {
          const {startedMonth, startedYear} = values;
          if (Boolean(startedMonth) !== Boolean(startedYear)) {
            throw new Error(tr("Bitte wähle für den Abo-Beginn Monat und Jahr."));
          }
          values.started = startedMonth ? `${startedYear}-${startedMonth}` : "";
          delete values.startedMonth;
          delete values.startedYear;
        }
        if (values.price) values.price = form.elements.price.valueAsNumber.toFixed(2);
        const id = record.id || globalThis.crypto?.randomUUID?.() || `purchase-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        await save({record:{...values, id}});
        const updated = records().find(item => item.id === id);
        group = updated.status;
        details(updated);
      })();
    };
    const remove = dialog.querySelector("[data-purchase-delete]");
    if (remove) remove.onclick = library.localAction(dialog, async () => {
      if (!await library.confirmStyled("Diesen Kauf samt Verlauf löschen?", {accept:"Eintrag löschen", cancel:"Abbrechen"})) return;
      await save({record:{id:record.id}, remove:true});
      overview();
    });
  }

  function monthlyEditor(record, existingMonth) {
    const month = existingMonth || currentMonth;
    const payment = record.months[month];
    const dialog = open(ui`<h3>${escape(record.title)}</h3><form class="purchase-form">
      ${input("month", "Monat", month, "month", 'required min="0001-01" max="9999-12" pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="YYYY-MM"')}
      ${select("decision", "Entscheidung", decisions, payment?.decision || "keep")}
      ${priceInput(payment?.price ?? record.price, payment ? payment.currency || "EUR" : record.currency)}${input("paid", "Zahlungsdatum", payment?.paid, "date")}
      <p class="purchase-hint muted" data-skip-hint role="status"></p><div class="editor-toolbar">
        <button type="button" data-month-back>Zurück</button><button class="primary">Speichern</button>
      </div></form><section data-month-books></section>`);
    dialog.querySelector("[data-month-back]").onclick = () => details(record);
    const form = dialog.querySelector("form");
    const {elements} = form;
    elements.month.readOnly = Boolean(existingMonth);
    const renderBooks = () => {
      const related = library.state.books.filter(book =>
        book.purchase_source === `subscription:${record.id}:${elements.month.value}`);
      dialog.querySelector("[data-month-books]").innerHTML = ui`<h3>Zugeordnete Bücher</h3>
        ${related.length ? `<ul class="purchase-linked-books">${related.map(book => `<li>
          <div class="finished-cover">${library.purchaseBookCover(book) || '<span aria-hidden="true">▤</span>'}</div>
          <div><strong>${escape(book.title)}</strong><small>${escape(book.author)}</small></div>
        </li>`).join("")}</ul>` : ui`<p class="muted">Keine Bücher zugeordnet.</p>`}`;
    };
    const warning = () => {
      const selectedMonth = elements.month.value;
      const isSkip = elements.decision.value === "skip";
      elements.price.disabled = elements.paid.disabled = isSkip;
      if (!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)) {
        dialog.querySelector("[data-skip-hint]").textContent = "";
        return "";
      }
      const {annual, consecutive} = skipUsage(record.months, selectedMonth);
      const maximumReached = (record.skip_limit !== "" && annual >= Number(record.skip_limit)) ||
        (record.consecutive_limit !== "" && consecutive >= Number(record.consecutive_limit));
      const [year, selected] = selectedMonth.split("-").map(Number);
      const days = new Date(year, selected, 0).getDate();
      const lastDay = Math.min(days, Number(record.deadline));
      const late = selectedMonth < currentMonth || (selectedMonth === currentMonth && now.getDate() > lastDay);
      const messages = [];
      if (isSkip && maximumReached) messages.push(tr("Dieser Skip überschreitet eine hinterlegte Skip-Grenze."));
      if (isSkip && record.deadline && late) messages.push(tr("Die hinterlegte Skip-Frist ist abgelaufen."));
      dialog.querySelector("[data-skip-hint]").textContent = messages.join(" ");
      return messages.join("\n");
    };
    elements.month.onchange = () => {
      const stored = record.months[elements.month.value];
      elements.decision.value = stored?.decision || "keep";
      elements.price.value = stored?.price ?? record.price;
      elements.paid.value = stored?.paid || "";
      elements.currency.value = stored ? stored.currency || "EUR" : record.currency || "EUR";
      warning();
      renderBooks();
    };
    elements.decision.onchange = warning;
    warning();
    renderBooks();
    form.onsubmit = event => {
      event.preventDefault();
      library.localAction(dialog, async () => {
        const message = warning();
        if (message && !await library.confirmStyled(message, {accept:"Trotzdem erfassen", cancel:"Abbrechen", danger:false})) return;
        const {month: selected, decision, price = "", paid = "", currency} = Object.fromEntries(new FormData(form));
        await save({record:{id:record.id}, month:selected, monthly:{
          decision, price:price ? Number(price).toFixed(2) : "", paid, currency
        }});
        details(records().find(item => item.id === record.id));
      })();
    };
  }

  const linked = calendarEventId && records().find(record => record.calendarEventId === calendarEventId || record.id === calendarEventId);
  if (linked) {
    details(linked);
  } else if (orders) {
    const dialog = open(ui`<p data-calendar-loading role="status">Lade Vorbestellungen …</p>`);
    const loading = dialog.querySelector("[data-calendar-loading]");
    void (async () => {
      let loaded = await (library.purchaseCardsPending || library.refreshPurchaseCards());
      while (library.purchaseCardsPending) loaded = await library.purchaseCardsPending;
      if (dialog.open && loading.isConnected) overview(!loaded);
    })();
  } else {
    overview();
  }
}

export function showWishlist(library) {
  function overview() {
    const entries = [
      ...Object.values(library.purchaseData().wishlist || {}).map(entry => ({entry, fullBook:false})),
      ...library.wishlistBooks().map(entry => ({entry, fullBook:true}))
    ].sort((a,b) => a.entry.title.localeCompare(b.entry.title, uiLocale()));
    const dialog = library.modal("Wunschliste", ui`<div class="purchase-section">
      <button type="button" class="primary" data-wish-new>Buchwunsch hinzufügen</button>
      <div class="purchase-list">${entries.map(({entry}, i) => ui`<button type="button" data-wish-index="${i}">
        <strong>${escape(entry.title)}</strong><small>${[entry.author, entry.isbn && "ISBN " + entry.isbn, entry.asin && "ASIN " + entry.asin].filter(Boolean).map(escape).join(" · ")}</small></button>`).join("") ||
        ui`<p class="muted">Die Wunschliste ist leer.</p>`}</div></div>`);
    dialog.querySelector("[data-wish-new]").onclick = () => editor({});
    dialog.querySelectorAll("[data-wish-index]").forEach(button => {
      button.onclick = () => {
        const {entry, fullBook} = entries[Number(button.dataset.wishIndex)];
        if (fullBook) library.showDetail(entry.id);
        else editor(entry);
      };
    });
  }

  function editor(entry) {
    const dialog = library.modal("Wunschliste", ui`<div class="purchase-section"><form class="purchase-form">
      ${input("title", "Titel", entry.title, "text", 'maxlength="200" required')}
      ${input("author", "Autor:innen", entry.author, "text", 'maxlength="200"')}
      ${input("isbn", "ISBN", entry.isbn, "text", 'maxlength="32"')}
      ${input("asin", "ASIN", entry.asin, "text", 'maxlength="32" autocapitalize="characters"')}
      ${textarea("notes", "Notizen", entry.notes)}
      <div class="editor-toolbar"><button type="button" data-wish-back>Zur Übersicht</button><button class="primary">Speichern</button>
      ${entry.id ? ui`<button type="button" class="danger" data-wish-remove>Eintrag löschen</button>` : ""}</div></form></div>`);
    const form = dialog.querySelector("form");
    dialog.querySelector("[data-wish-back]").onclick = overview;
    form.onsubmit = event => {
      event.preventDefault();
      library.localAction(dialog, async () => {
        const id = entry.id || globalThis.crypto?.randomUUID?.() || `wish-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        await library.savePurchase({kind:"wishlist",record:{...Object.fromEntries(new FormData(form)),id}});
        overview();
      })();
    };
    const remove = dialog.querySelector("[data-wish-remove]");
    if (remove) remove.onclick = library.localAction(dialog, async () => {
      if (!await library.confirmStyled("Diesen Buchwunsch löschen?", {accept:"Eintrag löschen", cancel:"Abbrechen"})) return;
      await library.savePurchase({kind:"wishlist",record:{id:entry.id},remove:true});
      overview();
    });
  }

  overview();
}
