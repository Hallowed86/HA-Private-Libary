import {shrinkCover} from "./covers.js?v=1.3.6";
import {calendarEventsForOrders, orderStatuses} from "./purchases.js?v=1.3.6";
import {audioPagePosition, pagesPerDay, readingStreaks, yearToDateAverage} from "./reading-summary.js?v=1.3.6";
import {tr, ui as localizeHtml, markup, uiLocale} from "./i18n.js?v=1.3.6";
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[char]);
const localDay = (zone, date = new Date()) => new Intl.DateTimeFormat("sv-SE", {
  timeZone:zone, year:"numeric", month:"2-digit", day:"2-digit"
}).format(date);
const dateLabel = day => new Date(day + "T12:00:00Z").toLocaleDateString(uiLocale(), {
  timeZone:"UTC", dateStyle:"medium"
});
const iso = date => date.toISOString().slice(0,10);
const asTime = seconds => [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
  .map(part => String(part).padStart(2,"0")).join(":");
const newId = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const option = (value, label, selected, translate = true) => localizeHtml`<option value="${esc(value)}" ${value===selected?"selected":""}>${esc(translate?tr(label):label)}</option>`;

const coverField = () => localizeHtml`<label>Cover auswählen<input type="file" name="cover" accept="image/*"></label>`;

async function readLoanCover(field) {
  const file = field?.files[0];
  if (!file) return "";
  if (file.size > 20 * 1024 * 1024) throw new Error(tr("Die Bilddatei ist zu groß (maximal 20 MB)."));
  return shrinkCover(file);
}

function seconds(value) {
  if (!/^\d{1,4}:[0-5]\d:[0-5]\d$/.test(value)) throw new Error(tr("Bitte die Zeit als Stunden:Minuten:Sekunden eingeben."));
  return value.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

async function plannerDialog(library, title, draw, initial) {
  let state = await library.request("GET","/planner");
  const dialog = library.modal(title, markup('<section class="library-planner"></section>'));
  const root = dialog.querySelector(".library-planner");
  let pending = false;
  const render = () => {
    root.innerHTML = markup('<p class="planner-error" role="alert"></p>');
    draw(root,state,render,save,initial);
  };
  const save = async (operation, saved = () => {}, feedback) => {
    if (pending) return;
    if (operation.action==="settings" && !state.reminder_profiles) {
      feedback?.("Home Assistant verwendet noch die ältere Version der Erinnerungseinstellungen. Bitte Home Assistant vollständig neu starten.",true);
      return;
    }
    if (["entry_status","remove_entry"].includes(operation.action) && !state.tracker_actions) {
      root.querySelector(".planner-error").textContent =
        tr("Home Assistant verwendet noch die ältere Tracker-Version. Bitte Home Assistant vollständig neu starten.");
      return;
    }
    pending = true;
    feedback?.(tr("Wird gespeichert …"));
    try {
      state = await library.request("POST","/planner",operation);
      if (["event","remove_event"].includes(operation.action)) {
        library.calendarOrders = Object.values(state.events).filter(event => event.kind === "box" && event.ordered);
        void library.refreshPurchaseCards?.();
      }
      saved(state);
      if (root.isConnected) {
        render();
        feedback?.(tr("Erinnerungseinstellungen gespeichert."));
      }
    } catch (error) {
      const message = error?.body?.message || error?.message;
      const description = typeof message==="string" && message ? message : "Speichern fehlgeschlagen.";
      if (feedback) feedback(tr(description), true);
      else root.querySelector(".planner-error").textContent = tr(description);
    } finally {pending = false;}
  };
  render();
}

const isFinished = entry => Boolean(entry.completed ||
  ((entry.duration||entry.pages) && entry.position===(entry.duration||entry.pages)));
const isActive = entry => !isFinished(entry) && !entry.abandoned;
const isPinned = entry => isActive(entry) && Boolean(entry.favorite);
const loanDates = (entry={}) => localizeHtml`<div class="planner-loan-dates">
  <label>Zurückgegeben am:<input name="returned_on" type="date" value="${esc(entry.returned_on)}"></label>
  <label>Rückgabe bis zum<input name="return_due" type="date" value="${esc(entry.return_due)}"></label>
</div>`;

const trackerDisplayKey = "private_library_tracker_expand_cards";
function expandTrackerCards() {
  try {return localStorage.getItem(trackerDisplayKey)==="true";}
  catch {return false;}
}

export function showTrackerDisplaySettings(library) {
  const dialog=library.modal(tr("Lesetracker-Darstellung"),localizeHtml`
    <label class="check-row"><input type="checkbox" data-expand-tracker ${expandTrackerCards()?"checked":""}>
    Titelkarten beim Öffnen des Lesetrackers ausklappen</label>
    <p class="muted">Diese Einstellung gilt in diesem Browser.</p>
    <p data-tracker-display-status role="status"></p>`);
  dialog.querySelector("[data-expand-tracker]").onchange=event=>{
    const status=dialog.querySelector("[data-tracker-display-status]");
    try {
      localStorage.setItem(trackerDisplayKey,String(event.target.checked));
      status.textContent="Gespeichert.";
    } catch {
      status.textContent=tr("Die Einstellung konnte nicht gespeichert werden.");
    }
  };
}

export function showReadingTracker(library, renderCover) {
  const ui = {source:"owned", adding:false, showFinished:false, loanNotice:"", expanded:new Map(), expandedByDefault:expandTrackerCards()};
  return plannerDialog(library,tr("Lesetracker"),(root,state,render,save)=>{
    const wishlistIds = new Set(library.wishlistBooks().map(book => book.id));
    const sourceEntries = Object.values(state.entries).filter(entry=>
      entry.source===ui.source && !(entry.source==="borrowed" && entry.returned_on) &&
      !(entry.source==="owned" && wishlistIds.has(entry.book_id)));
    const entries = sourceEntries.filter(entry=>isFinished(entry)===ui.showFinished)
      .sort((a,b)=>Number(isPinned(b))-Number(isPinned(a)));
    const owned = ui.source==="owned";
    const books = library.inventoryBooks().sort((a,b)=>a.title.localeCompare(b.title,"de"));
    const booksById = new Map(books.map(book=>[book.id,book]));
    root.insertAdjacentHTML("beforeend",localizeHtml`
      <div class="planner-actions"><button data-source="owned" aria-pressed="${owned}">Eigener Bestand</button>
      <button data-source="borrowed" aria-pressed="${!owned}">Ausgeliehen</button>
      <button class="primary" data-add type="button">${owned?tr("Buch aus Bestand hinzufügen"):tr("Ausgeliehenes Buch hinzufügen")}</button>
      ${ui.showFinished || sourceEntries.some(isFinished)?localizeHtml`<button data-toggle-finished type="button">${ui.showFinished?tr("Offene anzeigen"):tr("Abgeschlossene anzeigen")}</button>`:""}</div>
      <p class="muted tracker-loan-notice" role="status">${esc(ui.loanNotice)}</p>
      <form class="planner-fields" data-add-form ${ui.adding?"":"hidden"}>
        ${owned?localizeHtml`<label>Buch<select name="book_id" required><option value="">Bitte wählen</option>
          ${books.map(b=>option(b.id,[b.title,b.author,tr(b.format)].filter(Boolean).join(" · "),undefined,false)).join("")}</select></label>`
          :localizeHtml`<label>Titel<input name="title" maxlength="200" required></label><label>Leihquelle<input name="library" maxlength="200" placeholder="z. B. Stadtbibliothek"></label>${loanDates()}${coverField()}`}
        <label>Fortschritt erfassen als<select name="mode"><option value="read">Lesen</option><option value="audio">Hören</option></select></label>
        <label>Gesamtseiten der Buchausgabe<input name="pages" type="number" min="1" max="100000" required></label>
        <label data-duration hidden>Gesamtlaufzeit (h:mm:ss)<input name="duration" placeholder="10:00:00" inputmode="text"></label>
        <label><span data-position-label>Aktuelle Seite</span><input name="position" inputmode="numeric" placeholder="0"></label>
        <div class="planner-actions"><button class="primary" type="submit">Hinzufügen</button><button type="button" data-cancel>Abbrechen</button></div>
      </form>
      <div class="planner-tracker-grid">${entries.map(entry=>{
        const audio = entry.mode==="audio";
        const book = owned ? booksById.get(entry.book_id) : null;
        const format = book?.format || (audio?"Hörbuch":"Buch");
        const cover = book ? renderCover(book) : !owned && !entry.returned_on ? renderCover(entry) : "";
        const max = entry.duration || entry.pages;
        const finished = isFinished(entry);
        const ready = Boolean(entry.pages && (!audio || entry.duration));
        const displayedPosition = finished ? max : entry.position;
        const percent = finished ? 100 : ready ? Math.min(100, Math.floor(entry.position*100/max)) : null;
        const abandoned = Boolean(entry.abandoned);
        const star = isActive(entry);
        return localizeHtml`<article class="tracker-entry-shell${star?" has-favorite":""}">
          <details class="planner-panel tracker-entry" data-tracker-entry="${esc(entry.id)}" ${(ui.expanded.get(entry.id)??ui.expandedByDefault)?"open":""}>
          <summary class="tracker-entry-summary"><div>
          <div class="tracker-entry-heading">${cover?localizeHtml`<span class="tracker-entry-cover">${cover}</span>`:""}<div>
          <h3>${esc(entry.title)}</h3><p class="muted">${esc(tr(format))}${owned?"":" · Ausgeliehen"+(entry.library?" · "+esc(entry.library):"")}${finished?" · Abgeschlossen":abandoned?" · Abgebrochen":""}</p>
          </div></div>
          ${ready?localizeHtml`<progress value="${displayedPosition}" max="${max}" aria-label="Fortschritt"></progress>
          <p>${audio?asTime(displayedPosition)+" / "+asTime(max):`${displayedPosition} / ${max} Seiten`} · ${percent} %</p>
          ${audio ? localizeHtml`<p class="muted">≈ ${audioPagePosition(displayedPosition, max, entry.pages).toLocaleString(uiLocale())} / ${entry.pages.toLocaleString(uiLocale())} Seiten</p>` : ""}`
          :finished?markup('<p>100 %</p>'):""}
          </div></summary><div class="tracker-entry-body">
          ${owned?"":localizeHtml`<form data-loan-dates="${esc(entry.id)}" class="planner-fields">${loanDates(entry)}
            <button class="primary" type="submit">Rückgabedaten speichern</button>
            <p class="muted">Fortschritt kann leer bleiben.</p></form>`}
          ${!owned && !entry.returned_on ? localizeHtml`<form data-loan-cover="${esc(entry.id)}" class="planner-fields">
            ${coverField()}<div class="planner-actions"><button type="submit">Cover speichern</button>
            ${entry.cover ? localizeHtml`<button type="button" data-remove-cover>Cover entfernen</button>` : ""}</div></form>` : ""}
          ${finished||abandoned||ready?"":localizeHtml`<form data-configure="${esc(entry.id)}" class="planner-fields">
            <label>Fortschritt erfassen als<select name="mode">${option("read","Lesen",entry.mode)}${option("audio","Hören",entry.mode)}</select></label>
            <label>Gesamtseiten der Buchausgabe<input name="pages" type="number" min="1" max="100000" value="${entry.pages||""}" required></label>
            <label data-duration ${audio?"":"hidden"}>Gesamtlaufzeit (h:mm:ss)<input name="duration" placeholder="10:00:00" ${audio?"required":""}></label>
            <button type="submit">Angaben speichern</button>
          </form>`}
          ${finished||abandoned||!ready||entry.position>=max?"":localizeHtml`<form data-progress="${esc(entry.id)}" class="planner-fields">
            <label>${audio?tr("Wiedergabeposition (h:mm:ss)"):tr("Neue Seite")}
              <input name="position" ${audio?'placeholder="1:23:45"':`type="number" min="${entry.position+1}" max="${max}"`} required></label>
            <label>Datum<input name="date" type="date" value="${localDay(state.zone)}" required></label>
            <button type="submit">Fortschritt speichern</button>
          </form>`}
          <div class="planner-actions">
            ${finished||abandoned?"":localizeHtml`<button type="button" data-complete="${esc(entry.id)}">Als abgeschlossen markieren</button>`}
            ${finished?"":localizeHtml`<button type="button" data-entry-status="${esc(entry.id)}">${abandoned?tr("Fortsetzen"):tr("Als abgebrochen markieren")}</button>`}
            <button type="button" class="danger" data-remove-entry="${esc(entry.id)}">Trackereintrag löschen</button>
          </div>
          </div>
          </details>
          ${star?localizeHtml`<button type="button" class="tracker-favorite" data-favorite="${esc(entry.id)}"
            aria-pressed="${Boolean(entry.favorite)}" aria-label="Favorit: ${esc(entry.title)}"
            title="${entry.favorite?"Aus Favoriten entfernen":"Als Favorit markieren"}">${entry.favorite?"★":"☆"}</button>`:""}
        </article>`;
      }).join("") || localizeHtml`<p class="muted">${ui.showFinished?tr("Keine abgeschlossenen Titel."):tr("Keine offenen Titel.")}</p>`}</div>
      `);
    root.querySelectorAll("[data-source]").forEach(button=>button.onclick=()=>{
      ui.source=button.dataset.source;ui.adding=false;ui.loanNotice="";render();
    });
    const finishedToggle=root.querySelector("[data-toggle-finished]");
    if(finishedToggle)finishedToggle.onclick=()=>{
      ui.showFinished=!ui.showFinished;render();
      root.querySelector("[data-toggle-finished]")?.focus({preventScroll:true});
    };
    root.querySelectorAll("[data-tracker-entry]").forEach(card=>card.addEventListener("toggle",()=>{
      if(card.isConnected)ui.expanded.set(card.dataset.trackerEntry,card.open);
    }));
    root.querySelectorAll("[data-favorite]").forEach(button=>button.onclick=()=>{
      const entry=state.entries[button.dataset.favorite];
      root.querySelectorAll("[data-tracker-entry]").forEach(card=>ui.expanded.set(card.dataset.trackerEntry,card.open));
      save({action:"favorite",id:entry.id,favorite:!entry.favorite});
    });
    root.querySelector("[data-add]").onclick=()=>{ui.adding=true;render();root.querySelector("[data-add-form] input:not([hidden]),[data-add-form] select")?.focus();};
    const refreshInventory=()=>{void library.run(()=>library.refresh());};
    root.querySelectorAll("[data-loan-dates]").forEach(form=>form.onsubmit=event=>{
      event.preventDefault();
      const id=form.dataset.loanDates;
      const returnedOn=form.elements.returned_on.value;
      save({action:"loan_dates",id,returned_on:returnedOn,return_due:form.elements.return_due.value},()=>{
        const title=state.entries[id].title;
        ui.loanNotice=returnedOn
          ? `„${title}“ wurde als zurückgegeben gespeichert.`
          : `Rückgabedaten für „${title}“ gespeichert.`;
        const content=root.closest(".dialog-content");
        if (content) content.scrollTop=0;
      });
    });
    root.querySelectorAll("[data-loan-cover]").forEach(form=>{
      const id = form.dataset.loanCover;
      form.onsubmit = async event => {
        event.preventDefault();
        const submit = event.submitter || form.querySelector('[type="submit"]');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          const cover = await readLoanCover(form.elements.cover);
          if (cover && form.isConnected) await save({action:"loan_cover", id, cover});
        } catch (error) {
          root.querySelector(".planner-error").textContent = error.message;
        } finally {
          submit.disabled = false;
        }
      };
      const remove = form.querySelector("[data-remove-cover]");
      if (remove) remove.onclick = () => save({action:"loan_cover", id, cover:""});
    });
    root.querySelectorAll("[data-configure]").forEach(form=>{
      const fields=form.elements;
      fields.mode.onchange=()=>{
        const audio=fields.mode.value==="audio";
        fields.duration.required=audio;
        form.querySelector("[data-duration]").hidden=!audio;
      };
      form.onsubmit=event=>{
        event.preventDefault();
        try {
          save({action:"configure",id:form.dataset.configure,mode:fields.mode.value,
            pages:Number(fields.pages.value),duration:fields.mode.value==="audio"?seconds(fields.duration.value):0});
        } catch(error) {root.querySelector(".planner-error").textContent=error.message;}
      };
    });
    root.querySelectorAll("[data-complete]").forEach(button=>button.onclick=()=>{
      const entry=state.entries[button.dataset.complete];
      save({action:"complete",id:entry.id,date:localDay(state.zone)},entry.source==="owned"?refreshInventory:undefined);
    });
    root.querySelectorAll("[data-entry-status]").forEach(button=>button.onclick=()=>{
      const entry=state.entries[button.dataset.entryStatus];
      save({action:"entry_status",id:entry.id,abandoned:!entry.abandoned},entry.abandoned&&owned?refreshInventory:undefined);
    });
    root.querySelectorAll("[data-remove-entry]").forEach(button=>button.onclick=()=>{
      if(window.confirm(tr("Trackereintrag und aufgezeichnete Fortschritte löschen? Ein vorhandenes Buch bleibt in der Bibliothek."))) {
        save({action:"remove_entry",id:button.dataset.removeEntry});
      }
    });
    const form=root.querySelector("[data-add-form]");
    form.querySelector("[data-cancel]").onclick=()=>{ui.adding=false;render();};
    const fields=form.elements;
    const toggle=()=>{
      const audio=fields.mode.value==="audio";
      form.querySelector("[data-duration]").hidden=!audio;
      fields.duration.required=audio;
      form.querySelector("[data-position-label]").textContent=audio?tr("Wiedergabeposition (h:mm:ss)"):tr("Aktuelle Seite");
      fields.position.inputMode=audio?"text":"numeric";
      fields.position.placeholder=audio?"0:00:00":"0";
      fields.position.value="";
    };
    fields.mode.onchange=toggle;
    if (owned) fields.book_id.onchange=()=>{
      const book=books.find(book=>book.id===fields.book_id.value);
      fields.pages.value=Number(book?.pages)||"";
      fields.mode.value=book?.format==="Hörbuch"?"audio":"read";
      toggle();
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      const submit = event.submitter || form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        const audio=fields.mode.value==="audio";
        const cover = fields.returned_on?.value ? "" : await readLoanCover(fields.cover);
        if (!form.isConnected) return;
        await save({action:"add",cover,id:newId(),source:ui.source,mode:fields.mode.value,
          book_id:fields.book_id?.value||"",title:fields.title?.value||"",library:fields.library?.value||"",
          returned_on:fields.returned_on?.value||"",return_due:fields.return_due?.value||"",
          pages:Number(fields.pages.value),duration:audio?seconds(fields.duration.value):0,
          position:fields.position.value?(audio?seconds(fields.position.value):Number(fields.position.value)):0
        },()=>{ui.adding=false;ui.showFinished=false;if(owned)refreshInventory();});
      } catch(error) {root.querySelector(".planner-error").textContent=error.message;}
      finally {submit.disabled = false;}
    };
    root.querySelectorAll("[data-progress]").forEach(form=>form.onsubmit=event=>{
      event.preventDefault();
      try {
        const entry=state.entries[form.dataset.progress];
        const value=form.elements.position.value;
        const day=form.elements.date.value;
        save({action:"progress",id:entry.id,log_id:newId(),position:entry.mode==="audio"?seconds(value):Number(value),date:day},owned?refreshInventory:undefined);
      } catch(error) {root.querySelector(".planner-error").textContent=error.message;}
    });
  });
}

function trackerPeriod(entries, year, month, day) {
  const count=month ? new Date(Date.UTC(year,Number(month),0)).getUTCDate() : 12;
  const bars=Array(day?1:count).fill(0);
  const totals={owned:{read:0,audio:0},borrowed:{read:0,audio:0}};
  for (const entry of entries) {
    for (const log of Object.values(entry.log)) {
      const [y,m,d]=log.date.split("-");
      if (Number(y)!==year || (month && m!==month) || (day && Number(d)!==day)) continue;
      bars[day?0:Number(month?d:m)-1]+=log.pages;
      totals[entry.source][entry.mode]+=log.pages;
    }
  }
  return {bars, totals};
}

function streakList(entries, today, hidden) {
  const {current, longest, past} = readingStreaks(entries, today);
  const label = run => run ? `${run.days} ${tr(run.days === 1 ? "Tag" : "Tage")} · ${dateLabel(run.start)}${run.end === run.start ? "" : " – " + dateLabel(run.end)}` : `0 ${tr("Tage")}`;
  return localizeHtml`<section class="reading-pixels" data-statistics-section="streak" ${hidden ? "hidden" : ""}>
    <h3>🔥 Lese-Streak</h3>
    <p><strong>Aktuelle Serie</strong> · ${esc(label(current))}</p>
    <p><strong>Längste Serie</strong> · ${esc(label(longest))}</p>
    ${past.length ? localizeHtml`<details><summary>Vergangene Serien</summary>
      <ul>${past.map(run => `<li>${esc(label(run))}</li>`).join("")}</ul></details>` : ""}
    </section>`;
}

function readingPixels(totals, year, today) {
  const levels = ["0","1–100","101–200","201–300","301–400","401+"];
  const days = Array.from({length:31}, (_, i) => i + 1);
  return localizeHtml`<section class="reading-pixels"><h3>Lesen in Pixeln</h3>
    <div class="reading-pixels-scroll" role="region" aria-label="Lesekalender nach Seitenzahl" tabindex="0">
      <table><thead><tr><th scope="col">Monat</th>${days.map(n => `<th scope="col">${n}</th>`).join("")}</tr></thead>
      <tbody>${Array.from({length:12}, (_, month) => {
        const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
        const label = new Date(Date.UTC(year, month, 1)).toLocaleDateString(uiLocale(), {month:"short", timeZone:"UTC"});
        return `<tr><th scope="row">${esc(label)}</th>${days.map(day => {
          if (day > last) return '<td class="pixel-empty"></td>';
          const date = iso(new Date(Date.UTC(year, month, day)));
          if (date > today) return '<td class="pixel-future"></td>';
          const pages = totals.get(date) || 0;
          const level = Math.min(5, Math.ceil(pages / 100));
          const title = dateLabel(date) + " · " + pages.toLocaleString(uiLocale()) + " " + tr("Seiten");
          return `<td data-level="${level}" title="${esc(title)}" aria-label="${esc(title)}"></td>`;
        }).join("")}</tr>`;
      }).join("")}</tbody></table>
    </div><div class="reading-pixels-legend" aria-label="Seiten je Tag">${levels.map((label,level) => `<span><i data-level="${level}"></i>${label}</span>`).join("")}</div></section>`;
}

export async function renderTrackerStatistics(library, target) {
  try {
    const state=await library.request("GET","/planner");
    if (!target.isConnected) return;
    const entries=Object.values(state.entries);
    const today=localDay(state.zone);
    const currentYear=Number(today.slice(0,4));
    const daily=pagesPerDay(entries);
    const pixelDaily=pagesPerDay(entries, true);
    const average=yearToDateAverage([...daily].map(([date,pages]) => ({date,pages})), today);
    const years=[...new Set(entries.flatMap(entry=>
      Object.values(entry.log).map(log=>Number(log.date.slice(0,4)))))].sort((a,b)=>b-a);
    const selectedYear=years.includes(currentYear) ? currentYear : years[0] ?? currentYear;
    const yearControl=localizeHtml`<label class="tracker-year">Jahr<select data-statistics-select name="tracker-year" ${years.length <= 1 ? "disabled" : ""}>
      ${years.length ? years.map(year=>option(String(year),year,String(selectedYear))).join("") : option("","Keine Lesedaten","")}
      </select></label>`;
    target.innerHTML=localizeHtml`<div data-statistics-section="tracker" ${library.statisticsSections?.tracker === false ? "hidden" : ""}><h3>Lesetracker · Seiten pro Tag</h3>
      <p class="reading-average"><strong>${average.average.toLocaleString(uiLocale(), {maximumFractionDigits:1})}</strong> Ø gelesene Seiten pro Tag (dieses Jahr)
      <small>${average.pages.toLocaleString(uiLocale())} / ${average.elapsedDays.toLocaleString(uiLocale())} Kalendertage</small></p></div>
      ${streakList(entries, today, library.statisticsSections?.streak === false)}
      <div class="read-period" ${library.statisticsSections?.tracker === false && library.statisticsSections?.pixels === false ? "hidden" : ""}>${yearControl}
      <label data-statistics-section="tracker" ${library.statisticsSections?.tracker === false ? "hidden" : ""}>Monat<select data-statistics-select name="tracker-month"><option value="">Alle Monate</option>
      ${Array.from({length:12},(_,i)=>option(String(i+1).padStart(2,"0"),
        new Date(2020,i,1).toLocaleDateString(uiLocale(),{month:"long"}))).join("")}</select></label>
      <label data-statistics-section="tracker" ${library.statisticsSections?.tracker === false ? "hidden" : ""}>Tag<select data-statistics-select name="tracker-day" disabled><option value="">Alle Tage</option></select></label></div>
      <div class="tracker-period-result" aria-live="polite"></div>`;
    const yearField=target.querySelector('[name="tracker-year"]');
    const monthField=target.querySelector('[name="tracker-month"]');
    const dayField=target.querySelector('[name="tracker-day"]');
    const result=target.querySelector(".tracker-period-result");
    const format=value=>value.toLocaleString(uiLocale());
    const render=()=>{
      const year=Number(yearField.value) || selectedYear;
      const month=monthField.value;
      const selectedDay=dayField.value;
      const days=month?new Date(Date.UTC(year,Number(month),0)).getUTCDate():0;
      dayField.disabled=!month;
      dayField.innerHTML=markup('<option value="">Alle Tage</option>')+
        Array.from({length:days},(_,i)=>option(String(i+1),i+1,selectedDay)).join("");
      const day=Number(dayField.value);
      const {bars,totals}=trackerPeriod(entries,year,month,day);
      const pages=bars.reduce((sum,n)=>sum+n,0);
      const max=Math.max(1,...bars);
      const title=day?"Seiten am gewählten Tag":month?"Seiten je Tag":"Seiten je Monat";
      result.innerHTML=localizeHtml`<div data-statistics-section="tracker" ${library.statisticsSections?.tracker === false ? "hidden" : ""}><div class="read-comparison"><strong>${format(pages)} Seiten</strong>
        <span>${format(totals.owned.read+totals.borrowed.read)} gelesen · ${format(totals.owned.audio+totals.borrowed.audio)} gehört</span></div>
        <div class="read-bars tracker-bars" data-scale="${day?"day":month?"month":"year"}" style="--tracker-columns:${bars.length}" role="group" aria-label="${title}">
        ${bars.map((n,i)=>localizeHtml`<div class="read-bar" aria-label="${day||i+1}: ${format(n)} Seiten"><span>${format(n)}</span>
        <div style="height:${Math.max(2,n/max*80)}px"></div><small>${day||i+1}</small></div>`).join("")}</div>
        <div class="planner-tracker-grid">${[["owned","Eigener Bestand"],["borrowed","Ausgeliehen"]].map(([source,label])=>{
          const group=entries.filter(entry=>entry.source===source);
          const counts=totals[source];
          const finished=group.filter(isFinished).length;
          const abandoned=group.filter(entry=>entry.abandoned).length;
          const inPeriod = date => date.startsWith(String(year)) &&
            (!month || date.slice(5,7) === month) && (!day || Number(date.slice(8,10)) === day);
          const covers = source === "borrowed" ? group.filter(entry =>
            entry.cover && !entry.returned_on && (inPeriod(today) ||
              Object.values(entry.log).some(log => inPeriod(log.date)))) : [];
          return localizeHtml`<div><h4>${label}</h4>
            <p>${format(counts.read)} Seiten gelesen · ${format(counts.audio)} gehört</p>
            <p class="muted text-small">${group.length} Titel insgesamt · ${finished} abgeschlossen · ${abandoned} abgebrochen</p>
            ${covers.length ? markup('<ul class="purchase-linked-books">') + covers.map(entry =>
              `<li><div class="finished-cover">${library.purchaseBookCover(entry)}</div><span>${esc(entry.title)}</span></li>`).join("") + "</ul>" : ""}</div>`;
        }).join("")}</div></div>
        <div data-statistics-section="pixels" ${library.statisticsSections?.pixels === false ? "hidden" : ""}>${readingPixels(pixelDaily, year, today)}</div>`;
    };
    if (yearField) yearField.onchange=render;
    monthField.onchange=dayField.onchange=render;
    render();
  } catch {
    target.textContent=tr("Die Lesetracker-Statistik konnte nicht geladen werden.");
  }
}

const personName = (settings, person) => settings[person]?.name || "Person "+person;
const savedDevices = pref => pref?.devices ?? (pref?.device?[pref.device]:[]);
const deviceLabel = id => id.replace(/^mobile_app_/,"").split("_").filter(Boolean).map(word=>{
  const branded={iphone:"iPhone",ipad:"iPad",macbook:"MacBook",ios:"iOS"};
  return branded[word] || (word==="von"?"von":word[0].toLocaleUpperCase("de")+word.slice(1));
}).join(" ");

function reminderSettings(state) {
  const prefs=state.settings;
  const deviceOptions=person=>{
    const checked=savedDevices(prefs[person]);
    const options=[...new Set([...state.devices,...checked])];
    return options.map(id=>localizeHtml`<label class="check-row reminder-device"><input type="checkbox" name="devices${person}" value="${esc(id)}" ${checked.includes(id)?"checked":""}>
      <span>${esc(deviceLabel(id))}${state.devices.includes(id)?"":tr(" (nicht verfügbar)")}</span></label>`).join("") ||
      markup('<p class="muted">Keine Companion-Geräte verfügbar.</p>');
  };
  return localizeHtml`<form data-prefs class="planner-fields reminder-settings">
    <div class="reminder-profiles">${["1","2"].map(n=>localizeHtml`<fieldset class="reminder-profile"><legend>${esc(personName(prefs,n))}</legend>
      <label>Name<input name="name${n}" maxlength="60" placeholder="Person ${n}" value="${esc(prefs[n]?.name)}"></label>
      <fieldset class="reminder-devices"><legend>Zielgeräte</legend>${deviceOptions(n)}</fieldset>
      <div class="reminder-timing">
        <label>Tage vor Erscheinen<input type="number" name="days${n}" min="0" max="365" value="${prefs[n]?.days??0}" required></label>
        <label>Uhrzeit<input type="time" name="time${n}" value="${esc(prefs[n]?.time||"09:00")}" required></label>
      </div>
    </fieldset>`).join("")}</div>
    <p class="muted">Erinnerungen für SE Pre-Orders kommen 30 und 5 Minuten vor dem Start.</p>
    <button type="submit" class="primary">Erinnerungseinstellungen speichern</button>
    <p data-prefs-status role="status" aria-atomic="true"></p>
  </form>`;
}

function bindReminderSettings(root,save) {
  const form=root.querySelector("[data-prefs]");
  form.onsubmit=event=>{
    event.preventDefault();
    const f=form.elements;
    const values=new FormData(form);
    const settings=Object.fromEntries(["1","2"].map(n=>[n,{name:f["name"+n].value,
      devices:values.getAll("devices"+n),days:Number(f["days"+n].value),time:f["time"+n].value}]));
    save({action:"settings",settings},undefined,(message,failed)=>{
      const status=root.querySelector("[data-prefs-status]");
      if (!status) return;
      status.textContent=message;
      status.classList.toggle("planner-error",Boolean(failed));
    });
  };
}

export function showReminderSettings(library) {
  return plannerDialog(library,tr("Erinnerungseinstellungen"),(root,state,render,save)=>{
    root.insertAdjacentHTML("beforeend",reminderSettings(state));
    bindReminderSettings(root,save);
  });
}

function loanCalendarItems(entries, day) {
  return entries.filter(entry=>entry.source==="borrowed").flatMap(entry=>
    [["return_due","loan-due","Rückgabefrist"],["returned_on","loan-return","Zurückgegeben"]]
      .filter(([field])=>entry[field]===day)
      .map(([,kind,caption])=>({entry,kind,label:entry.title,caption})));
}

export function showBookCalendar(library, selectedEventId) {
  const ui={month:null,date:null,event:null,settings:false};
  let initial = selectedEventId;
  const cancel = selectedEventId?.cancel;
  return plannerDialog(library,tr("Buchkalender"),(root,state,render,save)=>{
    const calendar = calendarEventsForOrders(library.state?.purchases?.orders, state.events);
    const openEditor = Boolean(initial);
    if (initial) {
      const selected = initial.create
        ? {id:newId(), kind:"box", ordered:true, ordered_on:localDay(state.zone), recipients:"both"}
        : calendar[initial.id || initial];
      if (selected) {
        ui.event = selected;
        ui.date = selected.date || selected.delivery_start || selected.ordered_on;
      }
      initial = null;
    }
    ui.date ||= localDay(state.zone);
    ui.month ??= ui.date.slice(0,7);
    const events=Object.values(calendar);
    const entries=Object.values(state.entries);
    const first=new Date(ui.month+"-01T00:00:00Z");
    const start=(first.getUTCDay()+6)%7;
    const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    const onDay=day=>[...events.flatMap(event=>{
      const markers=event.date===day?[{event,label:event.time ? event.time+" · "+event.title : event.title,kind:event.kind}]:[];
      if(event.arrived_on === day) markers.push({event,label:event.title,kind:"arrived"});
      if(event.order_status !== "cancelled" && event.order_status !== "delivered" && !event.arrived_on && event.delivery_start && day>=event.delivery_start && day<=(event.delivery_end||event.delivery_start))
        markers.push({event,label:event.title,kind:"delivery"});
      return markers;
    }),...loanCalendarItems(entries,day)];
    const selection=onDay(ui.date);
    const event=ui.event;
    const persisted = event && Boolean(calendar[event.id]);
    const order = event && (event.order_id || persisted) ? {
      id:event.order_id || "calendar:" + event.id, title:event.title, ordered:event.ordered_on, calendarEventId:event.id
    } : null;
    root.insertAdjacentHTML("beforeend",localizeHtml`
      <div class="planner-actions"><button data-shift="-1" aria-label="Vorheriger Monat">‹</button>
      <h3>${first.toLocaleDateString(uiLocale(),{timeZone:"UTC",month:"long",year:"numeric"})}</h3>
      <button data-shift="1" aria-label="Nächster Monat">›</button>
      <button data-settings aria-expanded="${ui.settings}">Erinnerungseinstellungen</button></div>
      ${ui.settings?reminderSettings(state):""}
      <div class="planner-month" aria-label="Monatskalender">
      ${["Mo","Di","Mi","Do","Fr","Sa","So"].map(day=>localizeHtml`<span>${day}</span>`).join("")}
      ${markup("<span></span>").repeat(start)}
      ${Array.from({length:count},(_,i)=>{
        const day=ui.month+"-"+String(i+1).padStart(2,"0");
        const items=onDay(day);
        const groups = new Map();
        for (const {kind,label} of items) {
          if (!groups.has(kind)) groups.set(kind, []);
          groups.get(kind).push(label);
        }
        const markers = [...groups].map(([kind,labels]) =>
          `<span class="planner-marker" data-kind="${kind}" title="${esc(labels.join(" · "))}">
            ${labels.length > 1 ? `<span class="planner-marker-count">${labels.length}</span>` : ""}
            <span class="planner-marker-name">${esc(labels[0])}</span></span>`).join("");
        return localizeHtml`<button data-day="${day}" aria-pressed="${day===ui.date}" aria-label="${dateLabel(day)}, ${items.length} ${tr("Einträge")}">
        <span>${i+1}</span><span class="planner-marker-list" aria-hidden="true">${markers}</span></button>`;
      }).join("")}</div>
      <div class="planner-actions planner-legend"><span>● Erscheinung</span><span>◆ SE Pre-Order</span><span>■ Lieferung</span><span>▲ Rückgabefrist</span><span>✓ Zurückgegeben</span><span>✓ Angekommen</span></div>
      <section class="planner-panel"><div class="planner-actions"><h3>${dateLabel(ui.date)}</h3><button data-new class="primary">Termin hinzufügen</button></div>
      ${selection.map(({event,kind,entry,caption})=>entry?localizeHtml`<div><strong>${caption} · ${esc(entry.title)}</strong>
        <p class="muted">Ausgeliehen${entry.library?" · "+esc(entry.library):""}${kind==="loan-due"&&entry.returned_on?tr(" · Zurückgegeben am ")+dateLabel(entry.returned_on):""}</p></div>`:localizeHtml`<div class="planner-actions"><button data-edit="${esc(event.id)}">${kind==="arrived"?tr("Angekommen")+" · ":kind==="delivery"?tr("Lieferung")+" · ":event.time?esc(event.time)+" Uhr · ":""}${esc(event.title)}</button>
        ${kind==="box"&&event.link?localizeHtml`<a href="${esc(event.link)}" target="_blank" rel="noopener noreferrer">Zur Bestellung ↗</a>`:""}
        ${event.ordered?localizeHtml`<span class="muted">${event.arrived_on ? tr("Angekommen")+" · "+dateLabel(event.arrived_on)
          : event.kind==="box" ? tr(orderStatuses[event.order_status || "ordered"]) : tr("Vorbestellt · Erinnerung aus")}</span>`:""}</div>`).join("") || markup('<p class="muted">Keine Termine an diesem Tag.</p>')}
      </section>
      ${event?localizeHtml`<form data-event class="planner-panel planner-fields">
        <h3>${persisted?tr("Termin bearbeiten"):tr("Neuer Termin")}</h3>
        <label>Titel<input name="title" value="${esc(event.title)}" maxlength="200" required></label>
        <label>Terminart<select name="kind" ${event.ordered && persisted && event.kind === "box" ? "disabled" : ""}>${option("release","Bucherscheinung",event.kind)}${option("box","SE Pre-Order",event.kind)}</select></label>
        <label><span data-event-date-label>Datum</span><input name="date" type="date" value="${esc(event.date)}"></label>
        <label data-box>Startzeit<input name="time" type="time" value="${esc(event.time||"19:00")}"></label>
        <label data-event-reminder>Erinnern an<select name="recipients">${["1","2","both"].map(n=>option(n,n==="both"?tr("Beide"):personName(state.settings,n),event.recipients,false)).join("")}</select></label>
        <label data-box>Bestelllink<input name="link" type="url" value="${esc(event.link)}" placeholder="https://…" maxlength="2000"></label>
        <label data-box>Preis<input name="price" type="number" min="0" max="9999999.99" step="0.01" inputmode="decimal" value="${esc(event.price)}"></label>
        <label data-box>Währung<select name="currency">${option("EUR","EUR (€)",event.currency || "EUR")}${option("USD","USD ($)",event.currency)}</select></label>
        <label class="planner-order-switch"><input name="ordered" type="checkbox" role="switch" ${event.ordered?"checked":""} ${event.order_id ? "disabled" : ""}>
          <span><span data-ordered-label></span><small data-order-state></small></span></label>
        <label data-delivery>Versandstatus<select name="order_status">${Object.entries(orderStatuses).map(([value,label])=>option(value,label,event.order_status || (event.arrived_on ? "delivered" : "ordered"))).join("")}</select></label>
        <label data-delivery>Bestelldatum<input name="ordered_on" type="date" value="${esc(event.ordered_on)}"></label>
        <label data-box>Early Access<input name="early_access" type="date" value="${esc(event.early_access)}"></label>
        <label data-delivery>Erwartete Lieferung / Von<input name="delivery_start" type="date" value="${esc(event.delivery_start)}"></label>
        <label data-delivery>Bis (optional)<input name="delivery_end" type="date" value="${esc(event.delivery_end)}"></label>
        <label data-release-arrival class="planner-check"><input name="arrived" type="checkbox" ${event.arrived_on?"checked":""}><span>Angekommen</span></label>
        <label data-arrival-date>Ankunftsdatum<input name="arrived_on" type="date" value="${esc(event.arrived_on)}"></label>
        <label data-box>Notizen<textarea name="notes" maxlength="4000">${esc(event.notes)}</textarea></label>
        <label data-delivery>Probleme<textarea name="issues" maxlength="4000">${esc(event.issues)}</textarea></label>
        <p class="muted" data-reminders></p>
        <div class="planner-actions"><button type="submit" class="primary">Speichern</button><button type="button" data-cancel>Abbrechen</button>
          ${persisted && event.kind === "box" && event.ordered ? localizeHtml`<button type="button" data-open-purchase>Vorbestellung öffnen</button>` : ""}
          ${persisted && !event.order_id ? markup('<button type="button" data-delete>Termin löschen</button>'):""}
          ${order && (event.arrived_on || event.order_status === "delivered") ? library.orderBookActions(order) : ""}</div>
      </form>`:""}`);
    root.querySelectorAll("[data-shift]").forEach(button=>button.onclick=()=>{
      first.setUTCMonth(first.getUTCMonth()+Number(button.dataset.shift));
      ui.date=iso(first);ui.month=ui.date.slice(0,7);ui.event=null;render();
    });
    root.querySelectorAll("[data-day]").forEach(button=>button.onclick=()=>{
      ui.date=button.dataset.day;ui.event=null;render();
      root.querySelector(`[data-day="${ui.date}"]`)?.focus();
    });
    root.querySelector("[data-settings]").onclick=()=>{ui.settings=!ui.settings;render();};
    if (ui.settings) bindReminderSettings(root,save);
    root.querySelector("[data-new]").onclick=()=>{
      ui.event={id:newId(),kind:"release",date:ui.date,recipients:"both"};render();
      root.querySelector("[data-event] [name=title]").focus();
    };
    root.querySelectorAll("[data-edit]").forEach(button=>button.onclick=()=>{
      ui.event=calendar[button.dataset.edit];render();
      root.querySelector("[data-event] [name=title]").focus();
    });
    const editor=root.querySelector("[data-event]");
    if(!editor)return;
    if (openEditor) editor.scrollIntoView({block:"start"});
    const fields=editor.elements;
    let returnToPurchase = openEditor && Boolean(cancel);
    const toggle=()=>{
      const box = fields.kind.value === "box";
      const ordered = fields.ordered.checked;
      const arrivalDate = ordered && (box ? fields.order_status.value === "delivered" : fields.arrived.checked);
      editor.querySelectorAll("[data-box]").forEach(node=>{node.hidden=!box;});
      editor.querySelectorAll("[data-delivery]").forEach(node=>{node.hidden=!box||!ordered;});
      editor.querySelector("[data-release-arrival]").hidden = box || !ordered;
      editor.querySelector("[data-arrival-date]").hidden = !arrivalDate;
      fields.arrived_on.required = arrivalDate && !box;
      fields.arrived_on.disabled = !arrivalDate;
      editor.querySelector("[data-event-date-label]").textContent = tr(box ? "Vorbestellungstermin" : "Datum");
      fields.date.required = !box || !ordered;
      fields.time.required = box && Boolean(fields.date.value);
      fields.delivery_end.min = fields.delivery_start.value;
      editor.querySelector("[data-ordered-label]").textContent=tr(box ? "Bestellstatus" : "Vorbestellt");
      editor.querySelector("[data-order-state]").textContent=tr(ordered ? "Bestellt" : "Noch nicht bestellt");
      editor.querySelector("[data-event-reminder]").hidden = ordered;
      editor.querySelector("[data-reminders]").textContent=ordered?tr("Erinnerungen aus"):
        box?tr("Erinnerungen 30 und 5 Minuten vor dem Start"):tr("Erinnerung nach den persönlichen Einstellungen");
    };
    for (const name of ["kind","date","ordered","delivery_start","arrived","order_status"]) {
      fields[name].onchange = () => {
        if (name === "ordered" && fields.ordered.checked && fields.kind.value === "box") {
          fields.ordered_on.value ||= localDay(state.zone);
        }
        if ((name === "order_status" && fields.order_status.value === "delivered") ||
            (name === "arrived" && fields.arrived.checked)) {
          fields.arrived_on.value ||= localDay(state.zone);
        }
        toggle();
      };
    }
    toggle();
    editor.onsubmit=ev=>{
      ev.preventDefault();
      const values=Object.fromEntries(new FormData(editor));
      if (values.price) values.price = fields.price.valueAsNumber.toFixed(2);
      const id = event.id.startsWith("purchase:") ? newId() : event.id;
      save({...values, kind:fields.kind.value, action:"event", id, order_id:event.order_id || "", ordered:fields.ordered.checked}, savedState=>{
        ui.date=values.date || values.delivery_start || values.ordered_on || ui.date;
        ui.month=ui.date.slice(0,7);
        const savedEvent = savedState.events[id];
        ui.event = savedEvent?.ordered && savedEvent.order_status === "delivered" ? savedEvent : null;
      });
    };
    editor.querySelector("[data-cancel]").onclick=()=>{
      if (returnToPurchase) {
        returnToPurchase = false;
        cancel();
      } else {
        ui.event=null;
        render();
      }
    };
    const purchase=editor.querySelector("[data-open-purchase]");
    if(purchase)purchase.onclick=()=>library.openCalendarPurchase(event);
    if (order) library.bindOrderBookActions(editor, order);
    const remove=editor.querySelector("[data-delete]");
    if(remove)remove.onclick=()=>{
      if(window.confirm(tr("Diesen Termin löschen?")))save({action:"remove_event",id:event.id},()=>{ui.event=null;});
    };
  });
}
