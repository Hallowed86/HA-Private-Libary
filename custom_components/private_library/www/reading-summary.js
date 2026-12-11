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

export function pagesPerDay(entries, includeAudio = false) {
  const totals = new Map();
  for (const entry of entries) {
    if (entry.mode !== "read" && !(includeAudio && entry.mode === "audio")) continue;
    for (const {date, pages} of Object.values(entry.log || {})) {
      totals.set(date, (totals.get(date) || 0) + pages);
    }
  }
  return totals;
}

export function readingStreaks(entries, today) {
  const days = [...new Set(entries.flatMap(entry => Object.values(entry.log || {})
    .filter(log => log.date <= today && (log.pages > 0 || log.position > 0))
    .map(log => log.date)))].sort();
  const runs = [];
  for (const date of days) {
    const last = runs.at(-1);
    if (last && Date.parse(date) - Date.parse(last.end) === dayLength) {
      last.end = date;
      last.days++;
    } else {
      runs.push({start:date, end:date, days:1});
    }
  }
  const last = runs.at(-1);
  const current = last && Date.parse(today) - Date.parse(last.end) <= dayLength ? last : null;
  const longest = runs.reduce((best, run) => !best || run.days >= best.days ? run : best, null);
  return {current, longest, past:runs.filter(run => run !== current).reverse()};
}

export function audioPagePosition(position, duration, pages) {
  const scaled = Math.min(position, duration) * pages;
  const whole = Math.floor(scaled / duration);
  const remainder = scaled % duration;
  // Match Python round() at exact half-page boundaries.
  return whole + Number(2 * remainder > duration || (2 * remainder === duration && whole % 2 === 1));
}
