import {uiLocale} from "./i18n.js?v=1.1.0";

const normalize = value => String(value || "").trim().toLocaleLowerCase(uiLocale());

export function shelfGroups(books) {
  const groups = new Map();
  books.forEach((book, index) => {
    const series = book.series?.trim();
    const key = series ? JSON.stringify([normalize(series), normalize(book.author)]) : index;
    if (!groups.has(key)) groups.set(key, {title:series, books:[]});
    groups.get(key).books.push(book);
  });
  const volume = new Intl.Collator(uiLocale(), {numeric:true});
  for (const {title, books} of groups.values()) {
    if (title) books.sort((a, b) => {
      if (!a.volume || !b.volume) return Number(!a.volume) - Number(!b.volume);
      return volume.compare(a.volume, b.volume);
    });
  }
  return groups.values();
}

export function shelfFace(book, mode, image) {
  if (mode === "cover") return image(book);
  const src = book[mode + "_image"] || book[mode + "_url"];
  const visual = document.createElement("span");
  visual.className = "shelf-face " + mode;
  let hue = 0;
  for (const char of book.title) hue = (hue * 31 + char.codePointAt(0)) % 360;
  visual.style.setProperty("--shelf-hue", hue);
  if (src) visual.innerHTML = image({cover_url:src});
  const title = document.createElement("span");
  title.textContent = book.title;
  visual.append(title);
  return visual;
}
