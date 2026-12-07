export const fields = {
  title:"Titel", subtitle:"Untertitel", author:"Autor:in", series:"Reihe", volume:"Band",
  isbn:"ISBN", published:"Erscheinungsdatum", pages:"Seiten", asin:"ASIN (Kindle)", publisher:"Verlag", language:"Sprache", format:"Format", edition:"Ausgabe",
  work:"Gemeinsames Werk", collection:"Sammlung", tags:"Tags", room:"Zimmer", bookcase:"Regal", shelf:"Fach",
  status:"Lesestatus", read_started:"Lesen begonnen am", read_at:"Gelesen am", rating:"Bewertung", notes:"Notizen", borrower:"Verliehen an", due:"Rückgabe am",
  purchase_price:"Kaufpreis", purchase_currency:"Währung", purchase_date:"Kaufdatum", purchase_source:"Kaufzuordnung",
  spine_url:"Buchrücken-Bild (HTTPS)", edge_url:"Farbschnitt-Bild (HTTPS)",
  created_at:"Hinzugefügt am", updated_at:"Geändert am", cover_url:"Cover-URL", cover:"Eigenes Cover"
};

export function canonicalIsbn(value) {
  const code = (value || "").toUpperCase().replace(/[^0-9X]/g, "");
  if (/^\d{9}[\dX]$/.test(code)) {
    const base = "978" + code.slice(0, 9);
    return base + ((10 - [...base].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10) % 10);
  }
  return code;
}

export function pairKey(a, b) {
  return JSON.stringify([a.id, b.id].sort());
}

export function duplicatePairs(books, ignored) {
  const groups = new Map();
  for (const book of books) {
    const isbn = canonicalIsbn(book.isbn);
    if (!isbn) continue;
    if (!groups.has(isbn)) groups.set(isbn, []);
    groups.get(isbn).push(book);
  }
  return [...groups.values()].flatMap(group =>
    group.flatMap((book, index) => group.slice(index + 1).map(other => [book, other]))
  ).filter(([a, b]) => !ignored.includes(pairKey(a, b)));
}

export function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, "");
  const first = source.match(/^(?:"(?:[^"]|"")*"|[^"\r\n])*/)?.[0] || "";
  const separators = first.replace(/"(?:[^"]|"")*"/g, "").match(/[,;\t]/g) || [];
  const delimiter = [",", ";", "\t"].sort((a,b) =>
    separators.filter(c => c === b).length - separators.filter(c => c === a).length
  )[0];
  let row = [], field = "", quoted = false;
  const rows = [];
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") {
      quoted = true;
    } else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\r" || c === "\n") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (quoted) throw new Error("Die CSV enthält ein nicht geschlossenes Anführungszeichen.");
  row.push(field);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

export function exportCsv(books) {
  const keys = Object.keys(fields).filter(key => key !== "cover");
  const quote = value => {
    const text = String(value ?? "");
    const safe = /^[\t\r\n]|^\s*[=+\-@]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return "\uFEFF" + [keys, ...books.map(book => keys.map(key => book[key]))]
    .map(row => row.map(quote).join(",")).join("\r\n");
}


// Identify likely duplicates conservatively: never conflate distinct Special Editions.
export function importConflicts(existing, incoming) {
  const key = b => [b.title,b.author,b.collection,b.edition,b.format]
    .map(value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim()).join("|");
  const knownIsbns = new Set(existing.map(b => canonicalIsbn(b.isbn)).filter(Boolean));
  const knownRecords = new Set(existing.map(key));
  return incoming.map((book, index) => ({index, book, conflict:
    Boolean((book.isbn && knownIsbns.has(canonicalIsbn(book.isbn))) || knownRecords.has(key(book)))}));
}
