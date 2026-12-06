const dayLength = 86_400_000;

export function completedInPeriod(books, {year, month, endMonth, day}) {
  return books.filter(book => {
    const date = book.read_at;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || Number(date.slice(0,4)) !== year) return false;
    const finishedMonth = date.slice(5,7);
    return (!month || (finishedMonth >= month && finishedMonth <= (endMonth || month))) &&
      (!day || date.slice(8,10) === day);
  }).sort((a,b) => b.read_at.localeCompare(a.read_at) || a.title.localeCompare(b.title));
}

export function yearToDateAverage(entries, today) {
  const year = today.slice(0,4);
  const elapsedDays = (Date.parse(today) - Date.parse(year + "-01-01")) / dayLength + 1;
  const pages = entries.reduce((sum, entry) =>
    entry.date.startsWith(year + "-") && entry.date <= today ? sum + entry.pages : sum, 0);
  return {pages, elapsedDays, average:pages / elapsedDays};
}

export function pagesPerDay(entries) {
  const totals = new Map();
  for (const entry of entries) {
    if (entry.mode !== "read") continue;
    for (const {date, pages} of Object.values(entry.log || {})) {
      totals.set(date, (totals.get(date) || 0) + pages);
    }
  }
  return totals;
}
