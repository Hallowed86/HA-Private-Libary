import english from "./i18n-en.js?v=1.3.6";

let language = "de";

export function setLanguage(setting) {
  language = String(setting || "de").toLowerCase().split(/[-_]/)[0] === "de" ? "de" : "en";
}

export function uiLocale() {
  return language === "de" ? "de-DE" : "en-GB";
}

export function tr(text) {
  if (language === "de" || typeof text !== "string") return text;
  const key = text.trim().replaceAll("&amp;", "&");
  if (!Object.hasOwn(english, key)) return text;
  return text.replace(text.trim(), () => english[key]);
}

// Translate authored labels only. Values supplied by the library, including
// titles, location names, links and persisted option values, stay as provided.
export function markup(html) {
  if (language === "de") return html;
  return html.replace(/<[^<>]+>|[^<>]+/g, part => part.startsWith("<")
    ? part.replace(/\b(aria-label|title|placeholder)="([^"]*)"/g, (_, attr, value) =>
      `${attr}="${tr(value).replaceAll('"', "&quot;")}"`)
    : part.split(/(\u0001\d+\u0002)/).map(tr).join(""));
}

export function ui(strings, ...values) {
  if (language === "de") return String.raw({raw:strings}, ...values);
  const authored = strings.reduce((text, part, index) =>
    text + (index ? "\u0001" + (index - 1) + "\u0002" : "") + part, "");
  return markup(authored).replace(/\u0001(\d+)\u0002/g, (_, index) => String(values[index]));
}
