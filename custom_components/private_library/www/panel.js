import {completedInPeriod} from "./reading-summary.js?v=1.3.6";
import {purchaseSources, purchaseStatisticDates, purchaseStatistics, showPurchases, showWishlist, formatPurchasePrice, ordersWithCalendar, purchaseSourceLabel} from "./purchases.js?v=1.3.6";
import {shelfGroups, shelfFace} from "./shelf.js?v=1.3.6";
import {tr, ui as localizeHtml, markup, setLanguage, uiLocale} from "./i18n.js?v=1.3.6";
import {showBookCalendar, showReadingTracker, showReminderSettings, showTrackerDisplaySettings, renderTrackerStatistics} from "./planner.js?v=1.3.6";
import {fields, canonicalIsbn, duplicatePairs, pairKey, parseCsv, exportCsv, importConflicts} from "./data.js?v=1.3.6";
import {frame, scanBarcode, detectCover, cropCover} from "./camera.js?v=1.3.6";
import {shrinkCover, remoteCover, decodeCoverImage} from "./covers.js?v=1.3.6";

const bookViews = {grid:"Cover-Galerie",list:"Listenansicht",shelf:"Regalansicht · Cover",spine:"Buchrücken",edge:"Farbschnitt"};

const statisticsSections = {
  overview:"Kennzahlen", collections:"Bücher pro Sammlung", reading:"Leseverlauf",
  finished:"Gelesene Bücher im Zeitraum", spending:"Buchausgaben und Abo-Entscheidungen",
  tracker:"Lesetracker · Seiten pro Tag", streak:"Lese-Streak", pixels:"Lesen in Pixeln"
};

const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const image = book => {
  const src = book.cover || book.cover_url || "";
  return /^(data:image\/(jpeg|png|webp);base64,|https:\/\/)/i.test(src)
    ? localizeHtml`<img loading="lazy" src="${esc(src)}" alt="" referrerpolicy="no-referrer">` : "";
};
const stars = value => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  const rounded = Math.max(0,Math.min(5,Math.round(n)));
  return localizeHtml`<span class="rating-display" aria-label="Bewertung: ${esc(n)} von 5 Sternen">${"★".repeat(rounded)}${"☆".repeat(5-rounded)}</span>`;
};
// Shared, consistent 24px outline icons used by desktop, tablet and mobile.
const uiIcon = (name, size=22) => {
  const shapes={
    calendar:markup('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>'),
    tracker:markup('<path d="M4 20V4h11v16zM7 8h5m-5 4h5m4 5 2 2 4-5"/>'),
    home:markup('<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'),
    books:markup('<path d="M12 7c-2-2-5-3-9-3v15c4 0 7 1 9 3 2-2 5-3 9-3V4c-4 0-7 1-9 3z"/><path d="M12 7v15"/>'),
    box:markup('<path d="M3 9h18v12H3zM2 5h20v4H2zm7 8h6"/>'),
    package:markup('<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10m-5-16 9 4"/>'),
    repeat:markup('<path d="M20 7H7a4 4 0 0 0-4 4m13-8 4 4-4 4M4 17h13a4 4 0 0 0 4-4M8 13l-4 4 4 4"/>'),
    layers:markup('<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>'),
    chart:markup('<path d="M4 21V12h4v9M10 21V3h4v18M16 21v-12h4v12"/>'),
    settings:markup('<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l-1.7 1.7a1.7 1.7 0 0 0-1.9-.3l-1.1.5-.4 2.2H9.4L9 18.8l-1.1-.5a1.7 1.7 0 0 0-1.9.3l-1.7-1.7a1.7 1.7 0 0 0 .3-1.9l-.5-1.1L2 13.5v-3l2.1-.4.5-1.1a1.7 1.7 0 0 0-.3-1.9L6 5.4a1.7 1.7 0 0 0 1.9.3L9 5.2 9.4 3h5.2l.4 2.2 1.1.5a1.7 1.7 0 0 0 1.9-.3l1.7 1.7a1.7 1.7 0 0 0-.3 1.9l.5 1.1 2.1.4v3l-2.1.4z"/>'),
    pin:markup('<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>'),
    star:markup('<path d="m12 2 3.1 6.3 7 1-5 4.9 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5-4.9 7-1z"/>'),
    check:markup('<path d="M20 6 9 17l-5-5"/>'),
    circle:markup('<circle cx="12" cy="12" r="9"/>'),
    clock:markup('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    dice:markup('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r=".8"/><circle cx="16" cy="16" r=".8"/><circle cx="12" cy="12" r=".8"/>'),
    image:markup('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'),
    tag:markup('<path d="M20 12 12 20 3 11V3h8z"/><circle cx="7.5" cy="7.5" r="1"/>'),
    more:markup('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>')
  };
  return localizeHtml`<svg class="library-outline-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes[name]||shapes.books}</svg>`;
};
const libraryMilestones = [1,5,10,25,50,100,250,500,1000];
const libraryLevels = ["Der Anfang","Erste Geschichten","Kleines Bücherregal","Gemütliche Leseecke","Das Bücherzimmer","Ein voller Regalflügel","Die kleine Bibliothek","Der große Lesesaal","Die magische Bibliothek"];
const libraryStage = count => libraryMilestones.filter(n => count >= n).length;
// Deterministic decorative spines; actual library data and covers are never modified.
// An illustration assembled from independently counted SVG book spines.
// One rendered rect.growth-book represents exactly one book; never approximate.
// Illustrated room (approved artwork) with individually counted foreground books.
// Every <g class="growth-book"> is one physical entry, drawn left-to-right.
const approvedColors=['#253f53','#3e6870','#584064','#7d4a4b','#9a6b45','#496b59','#62485c','#235b69','#8c764f','#4e4676','#755335','#395e66','#a36a63','#4d3848'];
const rect=(x,y,w,h,fill,rx=0,extra='')=>localizeHtml`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
function approvedGrowthDraw(n,motion){const st=libraryStage(n),goal=libraryMilestones.find(x=>x>n)||1000,height=750;let out=localizeHtml`<defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b88953"/><stop offset=".16" stop-color="#6a3b28"/><stop offset=".55" stop-color="#241827"/><stop offset=".9" stop-color="#593323"/><stop offset="1" stop-color="#bd8c54"/></linearGradient><linearGradient id="polish" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e9c789"/><stop offset=".16" stop-color="#a37042"/><stop offset=".38" stop-color="#45261d"/><stop offset=".73" stop-color="#643e29"/><stop offset="1" stop-color="#140d14"/></linearGradient><linearGradient id="spineLight" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#000" stop-opacity=".46"/></linearGradient><radialGradient id="light"><stop stop-color="#ffe5a4" stop-opacity=".55"/><stop offset=".5" stop-color="#eab463" stop-opacity=".16"/><stop offset="1" stop-color="#eab463" stop-opacity="0"/></radialGradient><linearGradient id="alcove" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#20131d"/><stop offset=".55" stop-color="#322123"/><stop offset="1" stop-color="#100e16"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="6"/></filter><filter id="shade"><feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000" flood-opacity=".7"/></filter></defs>`;
// The illustrated window, foliage and furniture are preserved on the left.
// An ornate architectural frame replaces only the pre-illustrated static bookcases on the right.
const x=677,y=54,w=790,h=647;
out+=localizeHtml`<g filter="url(#shade)">${rect(x,y,w,h,'#1b151c',24,'stroke="#bf8d55" stroke-width="11"')}${rect(x+16,y+17,w-32,h-35,'url(#alcove)',15,'stroke="#5b3727" stroke-width="14"')}<path d="M${x} ${y+53} Q${x+48} ${y-35} ${x+143} ${y-29} L${x+w-150} ${y-29} Q${x+w-48} ${y-35} ${x+w} ${y+53}" fill="none" stroke="#513121" stroke-width="33"/><path d="M${x} ${y+53} Q${x+48} ${y-35} ${x+143} ${y-29} L${x+w-150} ${y-29} Q${x+w-48} ${y-35} ${x+w} ${y+53}" fill="none" stroke="#d0a16a" stroke-width="7"/></g>`;
// 10 rows of 100 positions: 2 bays x 5 tiers. At lower stages, more spacious books and fewer rows.
const rows=st<=1?1:st<=3?2:st<=4?3:st<=5?4:st<=6?5:st<=7?7:10;
const cap=st<=1?5:st===2?10:st===3?15:st===4?25:st===5?30:st===6?35:st===7?50:st===8?100:100;
const usedRows=Math.max(rows,Math.ceil(n/cap));const countPerRow=st>=8?100:cap;
const segments=st>=8?2:1;const bayWidth=(w-78)/segments;
for(let r=0;r<Math.max(10,usedRows);r++){
 const bay=st>=8?Math.floor(r/5):0,level=st>=8?r%5:r;
 const shelfY= y+h-49-level*(st>=8?114:Math.min(115,550/Math.max(5,usedRows)));
 if(shelfY<y+62)continue;
 const x0=x+37+bay*bayWidth, shelfW=bayWidth-16;
 // The scenic shelf back is opaque: no baked-in books can peek through.
 out+=rect(x0-8,shelfY-90,shelfW+16,94,'#241720',2,'stroke="#6b4836" stroke-width="2"');
 out+=localizeHtml`<path d="M${x0} ${shelfY-86}h${shelfW}" stroke="#ad784f" opacity=".3" stroke-width="3"/>`;
 const amount=Math.max(0,Math.min(countPerRow,n-r*countPerRow));
 const bw=Math.min(18,(shelfW-8)/countPerRow),step=(shelfW-8)/countPerRow;
 for(let i=0;i<amount;i++){
  const k=r*countPerRow+i,h=61+(k*17%20),xx=x0+3+i*step,yy=shelfY-h;
  const c=approvedColors[(k*11+Math.floor(k/19))%approvedColors.length]; const stripe=(k%9===0)?'#efc984':(k%7===0?'#cfa08e':'#ab895d');
  out+=localizeHtml`<g class="book" data-book="${k+1}" style="--delay:${motion==='fantasy'?Math.min(600,k*2):0}ms">${rect(xx.toFixed(2),yy.toFixed(2),(bw-.7).toFixed(2),h,c,Math.min(2,bw/4))}${rect((xx+.9).toFixed(2),(yy+2).toFixed(2),(bw-2.2).toFixed(2),h-4,'url(#spineLight)',1)}<path d="M${xx+1} ${yy+8}h${Math.max(0,bw-2)}M${xx+1} ${shelfY-9}h${Math.max(0,bw-2)}" stroke="${stripe}" stroke-width="${bw<=5?.65:1.1}" opacity=".9"/>${bw>7?localizeHtml`<path d="M${xx+bw/2} ${yy+21}v${h-43}" stroke="#f6cf87" stroke-width=".8" opacity=".38"/>`:''}</g>`;
 }
 out+=localizeHtml`<path d="M${x0-14} ${shelfY+2}h${shelfW+28}v14h-${shelfW+28}z" fill="url(#polish)" stroke="#bd8b53" stroke-width="2"/><path d="M${x0-11} ${shelfY+4}h${shelfW+22}" stroke="#fae1a2" stroke-width="1.2" opacity=".62"/>`;
}
const center=x+w/2;
out+=localizeHtml`<g><path d="M${center} ${y-45}c-16 22-39 28-54 34 22 5 36 15 54 26 18-11 32-21 54-26-15-6-38-12-54-34z" fill="#553220" stroke="#eac786" stroke-width="3"/><path d="M${center-30} ${y-17}q30-19 30 0q30-19 60 0" transform="translate(-30 0)" fill="none" stroke="#ffe4a4" stroke-width="4"/><circle cx="${center}" cy="${y-32}" r="5" fill="#ffdea5"/></g>`;
for(let bx of [x+16,x+w-16,x+w/2])out+=localizeHtml`<path d="M${bx} ${y+47}v${h-59}" stroke="#734829" stroke-width="21"/><path d="M${bx-4} ${y+47}v${h-59}" stroke="#d5a36b" stroke-width="3" opacity=".85"/>`;
out+=rect(x-12,y+h-31,w+24,43,'url(#polish)',6,'stroke="#daa970" stroke-width="4"');
// Fireplace-like warm lanterns and ivy add a believable room ambience.
if(st>=4){out+=localizeHtml`<path d="M${x+10} ${y-33}Q${x+60} ${y+15} ${x+44} ${y+97}M${x+w-10} ${y-33}Q${x+w-78} ${y+15} ${x+w-44} ${y+97}" fill="none" stroke="#315540" stroke-width="8"/>`;for(let i=0;i<20;i++){let a=i<10?x+17+i*5:x+w-17-(i-10)*5;let yy=y-20+(i%10)*12;out+=localizeHtml`<ellipse cx="${a}" cy="${yy}" rx="${11+i%3*3}" ry="6" transform="rotate(${i%2?-25:35} ${a} ${yy})" fill="${i%3===0?'#527c49':'#304f3a'}" stroke="#80945a" stroke-width=".8"/>`;}}
if(st>=5){for(let lx of [x+68,x+w-68]){out+=localizeHtml`<circle cx="${lx}" cy="${y+140}" r="110" fill="url(#light)"/><path d="M${lx} ${y+13}v68" stroke="#bd8f57" stroke-width="5"/><path d="M${lx-17} ${y+80}h34l-6 52h-22z" fill="#9c6538" stroke="#f9d69b" stroke-width="4"/><path d="M${lx-9} ${y+91}h18v30h-18z" fill="#ffe2a0" opacity=".95"/>`;}}
if(st>=8){let lx=x+w-62;out+=localizeHtml`<g stroke="#aa7044" stroke-width="10" stroke-linecap="round"><path d="M${lx-64} ${y+h+12}l65 -${h-140}M${lx-26} ${y+h+12}l66 -${h-140}"/>${Array.from({length:9},(_,i)=>localizeHtml`<path d="M${lx-58+i*7} ${y+h-35-i*48}h40" stroke="#ecc184" stroke-width="5"/>`).join('')}</g>`;}
if(st>=6)out+=localizeHtml`<g><ellipse cx="${x+125}" cy="${y+h-45}" rx="55" ry="10" fill="#0008"/><circle cx="${x+125}" cy="${y+h-107}" r="43" fill="#1a4352" stroke="#d7af6a" stroke-width="5"/><ellipse cx="${x+125}" cy="${y+h-107}" rx="18" ry="43" fill="none" stroke="#d4a766" stroke-width="2"/><path d="M${x+82} ${y+h-107}h86M${x+125} ${y+h-64}v22" stroke="#d4a766" stroke-width="3"/></g>`;
if(st>=9)out+=localizeHtml`<g><circle cx="${x+330}" cy="${y+h-77}" r="26" fill="#a491ec" opacity=".65"/><circle cx="${x+322}" cy="${y+h-85}" r="9" fill="#ffffff" opacity=".5"/></g>`;
for(let i=0;i<32;i++){let xx=540+(i*131)%939,yy=42+(i*73)%620;out+=localizeHtml`<circle class="spark" cx="${xx}" cy="${yy}" r="${i%5===0?2.4:1.3}" fill="#f7d69f" style="animation-delay:${i%7*.45}s" opacity=".38"/>`;}
return localizeHtml`<svg class="growth-scene growth-illustrated-scene ${motion==='off'?'motion-off':motion==='subtle'?'motion-subtle':'motion-fantasy'}" viewBox="0 0 1522 750" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fantasy-Bibliothek mit ${n} einzeln dargestellten Büchern">${out}</svg>`;
}
const libraryBookshelf=(count,animated=false,motion="fantasy")=>approvedGrowthDraw(Math.max(0,Math.floor(Number(count)||0)),animated?motion:"off");

const workKey = book => book.work || [book.title,book.author].filter(Boolean).join(" · ");
const tags = value => (value || "").split(/[;,]/).map(tag => tag.trim()).filter(Boolean);
const authorNames = value => String(value || "").split(/[;|]/).map(name => name.trim()).filter(Boolean);
const statuses = new Map([
  ["completed","Gelesen"], ["finished","Gelesen"], ["read","Gelesen"], ["abgeschlossen","Gelesen"],
  ["abgebrochen","Abgebrochen"], ["abandoned","Abgebrochen"], ["dnf","Abgebrochen"], ["did not finish","Abgebrochen"],
  ["reading","Lese ich"], ["currently reading","Lese ich"], ["currently-reading","Lese ich"],
  ["sub","Ungelesen"], ["unread","Ungelesen"], ["to read","Ungelesen"], ["to-read","Ungelesen"]
]);
const norm = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const compactSearch = value => norm(value).replace(/\s+/g, "");
const isRead = book => ["gelesen","completed","finished","read","abgeschlossen"].includes(norm(book.status));
const isReading = book => ["lese ich","reading","currently reading"].includes(norm(book.status));
const isDisposed = book => ["sold","gifted"].includes(book.disposition);
const isUnread = book => ["sub","ungelesen","unread","to read","to-read"].includes(norm(book.status));
const workTitle = value => norm(value).replace(/^(?:a|an|the|der|die|das|ein|eine|einer)\s+/, "");
const errorMessage = error => {
  const raw = error?.body ?? error;
  const candidates = [raw?.message, raw?.error, raw?.detail, error?.message];
  for (const item of candidates) if (typeof item === "string" && item.trim() && item !== "[object Object]") return tr(item);
  if (typeof raw === "string" && raw.trim() && raw !== "[object Object]") return raw;
  return "Keine genaue Fehlermeldung verfügbar; Home-Assistant-Protokoll prüfen.";
};
const statusText = details => Object.entries(details || {}).map(([source,state]) =>
  `${source}: ${state.status === "error" ? "Fehler (" + state.detail + ")" : state.status === "paused" ? "Pausiert (" + state.detail + "; erneut in " + Math.ceil((state.retry_after_seconds || 0)/60) + " Min.)" : state.status === "found" ? state.count + " Treffer" : state.status === "not_configured" ? "Nicht konfiguriert (API-Token fehlt)" : "kein Treffer"}`).join(" · ");
const uid = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map(value => value.toString(16).padStart(2,"0")).join("");
};

function publicationLabel(value){
  const text=String(value||"").trim();
  const match=text.match(/^(\d{4})(?:-(\d{1,2}))?$/);
  if(!match)return text;
  if(!match[2])return match[1];
  const month=Number(match[2]);
  if(month<1||month>12)return text;
  return new Intl.DateTimeFormat("de-DE",{month:"long"}).format(new Date(Date.UTC(2020,month-1,1)))+" "+match[1];
}

class PrivateLibrary extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this.shadowRoot.addEventListener("keydown", event => {
      if (event.key !== "Tab" || this.shadowRoot.querySelector("dialog[open]")) return;
      this.shadowRoot.querySelectorAll(".book-tile[data-pointer-focus]").forEach(card => {
        delete card.dataset.pointerFocus;
      });
    });
    this.selected = new Set();
    this.booksSelectionMode = false;
    this.query = "";
    this.searchField = "";
    this.filter = "";
    this.locationFilter = {room:"",bookcase:"",shelf:""};
    this.formatFilter = "";
    this.locationPresets = {room:[],bookcase:[],shelf:[],tags:[]};
    this.sort = "title";
    this.sortDirection = "asc";
    this.layout = "grid";
    // Mobile cover density is a display preference, never part of the book data.
    this.mobileGridColumns = 3;
    this.mobileStatColumns = 2;
    try {const value=Number(localStorage.getItem("private_library_mobile_stat_columns"));if([2,3,4].includes(value))this.mobileStatColumns=value;}catch{}
    try { const value = Number(localStorage.getItem("private_library_mobile_grid_columns")); if ([2,3,4].includes(value)) this.mobileGridColumns = value; } catch {}
    this.randomBookId = null;
    this.randomIds = null;
    this.randomCount = 5;
    try { const n=Number(localStorage.getItem("private_library_random_count"));if([1,5,10].includes(n))this.randomCount=n; } catch {}
    this.readRangeEnabled = false;
    try {this.readRangeEnabled = localStorage.getItem("private_library_read_range") === "true";} catch {}
    this.statsProfile = "desktop";
    this.statsVisible = {};
    this.statsEditing = false;
    this.statsOrder = [];
    this.statisticsSections = {};
    this.statisticsCurrency = "EUR";
    try {
      const stored = JSON.parse(localStorage.getItem("private_library_statistics_sections"));
      if (stored && typeof stored === "object" && !Array.isArray(stored)) this.statisticsSections = stored;
    } catch {}
    this.readPeriod = {year:new Date().getFullYear(), month:"",endMonth:"",day:""};
    this.readStatsOpen = false;
    this.statisticsPage = false;
    this.dialogScrollRestore = null;
    this.cameraSettings = this.loadCameraSettings();
    this.deleted = null;
    this.editor = null;
    this.themeAccent = "#16746a";
    this.themeMode = "system";
    this.themeUserId = null;
    this.libraryTitle = "Meine Bibliothek";
    this.motionMode = "fantasy";
    try { const mode = localStorage.getItem("private_library_motion_mode"); if (["off","subtle","fantasy"].includes(mode)) this.motionMode = mode; } catch {}
  }

  set hass(value) {
    this.api = value;
    if (!this.started) setLanguage(value?.config?.language || value?.language || value?.locale?.language);
    this.toggleAttribute("data-dark", this.themeMode === "dark" || (this.themeMode === "system" && Boolean(value?.themes?.darkMode)));
    this.applyAccent(this.themeAccent);
    const uid=value?.user?.id;
    if (this.started && uid && uid !== this.themeUserId) {
      this.themeUserId = uid;
      this.applyAccent("#16746a");
      this.run(() => this.loadUserTheme());
    }
    if (!this.started && this.isConnected) this.start();
  }

  connectedCallback() {
    this.setAttribute("data-motion", this.motionMode);
    this.startDialogViewport();
    if (this.api && !this.started) this.start();
  }

  disconnectedCallback() {
    this.stopShelfRendering?.();
    this.stopDialogViewport();
    this.stopCamera();
    this.unlockScroll();
    if(this._optionsOutside)document.removeEventListener("pointerdown",this._optionsOutside);
    if(this._optionsEscape)this.shadowRoot.removeEventListener("keydown",this._optionsEscape);
    if(this._noticeTimeout)clearTimeout(this._noticeTimeout);
  }

  // The keyboard accessory bar is not a full keyboard. Use the actual
  // visible viewport, never a fixed keyboard height or focus alone.
  startDialogViewport() {
    if (this._dialogViewportUpdate) return;
    const update = () => {
      if (this._dialogViewportFrame != null) return;
      this._dialogViewportFrame = requestAnimationFrame(() => {
        this._dialogViewportFrame = null;
        const vv = window.visualViewport;
        const layoutHeight = document.documentElement.clientHeight || window.innerHeight;
        const height = vv?.height || window.innerHeight;
        const top = Math.max(0, vv?.offsetTop || 0);
        // Do not fight the user's pinch zoom. Normal layout is unchanged.
        const constrained = (!vv || Math.abs(vv.scale - 1) < .02) &&
          (height < layoutHeight - 2 || top > 2);
        if (constrained) {
          this.style.setProperty('--dialog-visible-top', `${top}px`);
          this.style.setProperty('--dialog-visible-height', `${height}px`);
          this.setAttribute('data-dialog-viewport', 'constrained');
        } else {
          this.removeAttribute('data-dialog-viewport');
          this.style.removeProperty('--dialog-visible-top');
          this.style.removeProperty('--dialog-visible-height');
        }
        // Scroll only the inner form, not the HA page or the visual viewport.
        const field = this.shadowRoot.activeElement;
        const scanner = field?.id === 'manualIsbn' && field.closest('dialog#camera[open]');
        if (scanner) {
          const box = scanner.getBoundingClientRect();
          const rect = field.getBoundingClientRect();
          const scrollTop = box.top + scanner.clientTop;
          const visibleTop = scrollTop + 8;
          const visibleBottom = scrollTop + scanner.clientHeight - 8;
          // Focus and viewport events also reach this path while the field is empty.
          if (rect.bottom > visibleBottom) scanner.scrollTop += rect.bottom - visibleBottom;
          else if (rect.top < visibleTop) scanner.scrollTop -= visibleTop - rect.top;
        }
        const content = field?.closest('.dialog-content');
        if (constrained && content && field.matches('input,textarea,select') &&
            content.closest('dialog')?.open) {
          const box = content.getBoundingClientRect();
          const rect = field.getBoundingClientRect();
          if (rect.bottom > box.bottom - 8) content.scrollTop += rect.bottom - box.bottom + 8;
          else if (rect.top < box.top + 8) content.scrollTop -= box.top + 8 - rect.top;
        }
      });
    };
    const isIPad = /iPad/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const resume = () => {
      if (!document.hidden) {
        // WebKit may resume without emitting a viewport resize.
        update();
        return;
      }
      if (!isIPad) return;
      // Release the keyboard or native picker before iPadOS restores the web view.
      const field = this.shadowRoot.activeElement;
      if (field?.id === 'query' || field?.matches('select') ||
          (field?.matches('input[type="text"], input:not([type]), input[type="number"], textarea') &&
           field.closest('dialog[data-kind="book-editor"][open]'))) {
        field.blur();
      }
    };
    this._dialogViewportResume = resume;
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    window.addEventListener('focus', resume);
    this._dialogViewportUpdate = update;
    this._dialogViewportSource = window.visualViewport;
    window.addEventListener('resize', update);
    this._dialogViewportSource?.addEventListener('resize', update);
    this._dialogViewportSource?.addEventListener('scroll', update);
    this.shadowRoot.addEventListener('focusin', update);
    this.shadowRoot.addEventListener('focusout', update);
    update();
  }
  stopDialogViewport() {
    const update = this._dialogViewportUpdate;
    if (!update) return;
    document.removeEventListener('visibilitychange', this._dialogViewportResume);
    window.removeEventListener('pageshow', this._dialogViewportResume);
    window.removeEventListener('focus', this._dialogViewportResume);
    this._dialogViewportResume = null;
    window.removeEventListener('resize', update);
    this._dialogViewportSource?.removeEventListener('resize', update);
    this._dialogViewportSource?.removeEventListener('scroll', update);
    this.shadowRoot.removeEventListener('focusin', update);
    this.shadowRoot.removeEventListener('focusout', update);
    if (this._dialogViewportFrame != null) cancelAnimationFrame(this._dialogViewportFrame);
    this._dialogViewportFrame = null;
    this._dialogViewportUpdate = null;
    this._dialogViewportSource = null;
    this.removeAttribute('data-dialog-viewport');
    this.style.removeProperty('--dialog-visible-top');
    this.style.removeProperty('--dialog-visible-height');
  }

  async start() {
    this.started = true;
    this.lang = uiLocale();
    this.libraryTitle = tr("Meine Bibliothek");
    this.shadowRoot.innerHTML = localizeHtml`<link rel="stylesheet" href="/api/private_library/assets/style.css?v=1.3.6">
      <main class="library-shell"><header class="hero"><div class="hero-title"><div class="eyebrow">PRIVATE BIBLIOTHEK</div><h1><span id="libraryTitle">Meine Bibliothek</span><button id="growthOpen" type="button" class="growth-secret-book" aria-label="Geheime Bibliothek öffnen" title="Ein kleines Geheimnis" aria-haspopup="dialog"><svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5c-2.5-2-6.4-2.2-9-1.2v12c3-1 6.5-.7 9 1.3 2.5-2 6-2.3 9-1.3v-12c-2.6-1-6.5-.8-9 1.2Z"/><path d="M12 6.5v12.1"/><path d="m19.5 2 .7 1.7 1.8.7-1.8.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7Z"/></svg></button></h1><div class="hero-subtitle-row"><p class="subtitle">Deine persönliche Büchersammlung.</p><span class="happy-reading happy-reading-mobile">Happy Reading</span></div></div><div class="hero-actions"><button id="add" class="primary add-button">＋ Buch hinzufügen</button><span class="happy-reading happy-reading-wide">Happy Reading</span><div class="options-anchor" hidden><button id="options" class="icon-button" title="Optionen und Einstellungen" aria-label="Optionen und Einstellungen" aria-haspopup="menu" aria-expanded="false" aria-controls="optionsMenu">⚙</button><div id="optionsMenu" class="options-dropdown" role="menu" hidden><button type="button" role="menuitem" data-menu="sources">⚙ Datenquellen</button><button type="button" role="menuitem" data-menu="locations">⌖ Standorte &amp; Tags</button><button type="button" role="menuitem" data-menu="transfer">⇅ Import &amp; Export</button><button type="button" role="menuitem" data-menu="stats">▦ Dashboard-Kacheln</button><button type="button" role="menuitem" data-menu="random">⚄ Zufallsauswahl</button><button type="button" role="menuitem" data-menu="reading">◷ Lesedatum &amp; Zeitraum</button><button type="button" role="menuitem" data-menu="details">▤ Buchdetails anpassen</button><button type="button" role="menuitem" data-menu="camera">📷 Coverkamera</button><button type="button" role="menuitem" data-menu="theme">🎨 Farben &amp; Themes</button></div></div></div></header>
      <section class="stats" id="stats" aria-label="Bibliotheksübersicht"></section><div class="stats-edit-actions"><button type="button" id="cycleBookView" aria-controls="list" aria-label="Ansicht wechseln">${uiIcon("repeat",17)}<span>Ansicht wechseln</span></button><button type="button" id="editStats" aria-pressed="false">⚙ Karten anpassen</button></div><section class="read-statistics" id="readStatistics" hidden></section>
      <section class="toolbar"><div class="searchbox"><span aria-hidden="true">⌕</span><input id="query" type="text" placeholder="Titel, Autor:in, ISBN, Reihe, Tags oder Standort" aria-label="Bestand durchsuchen"><button id="clearQuery" class="search-clear" type="button" aria-label="Suche löschen" title="Suche löschen">✕</button></div>
      <div class="mobile-controls"><div class="filter-sort-toggles"><button id="toggleFilters" type="button" aria-expanded="false" aria-controls="filterSection"><span>☷ Filter <span id="filterCount"></span></span><small id="activeFilters">Keine aktiv</small></button><button id="toggleSort" type="button" aria-expanded="false" aria-controls="sortSection"><span>⇅ Sortieren</span><small id="activeSort">Titel · A–Z</small></button></div><div class="mobile-view"><button id="mobileGridView" type="button" aria-label="Cover-Galerie" title="Cover-Galerie">▦</button><button id="mobileListView" type="button" aria-label="Listenansicht" title="Listenansicht">☷</button></div></div>
      <div id="filterSection" class="filters"><label>Bestand<select id="filter" aria-label="Bestandsfilter"><option value="">Alle Bücher</option><option value="special">Sonderausgaben</option><option value="rated">Bewertet</option><option value="read">Gelesen</option><option value="unread">Ungelesen</option><option value="reading">Lese ich</option><option value="noisbn">ISBN fehlt</option><option value="loan">Verliehen</option><option value="disposed">Verkauft oder verschenkt</option></select></label><label>Format<select id="formatFilter" aria-label="Buchformat filtern"></select></label><section id="locationSection" class="location-filters" aria-label="Standortfilter"><span>⌖ Standort:</span><label>Zimmer <select id="roomFilter"></select></label><label>Regal <select id="bookcaseFilter"></select></label><label>Fach <select id="shelfFilter"></select></label></section><button id="locationClear" type="button" title="Suchbegriff und sämtliche Filter zurücksetzen">Zurücksetzen</button><button id="gridView" class="icon-button" aria-label="Cover-Galerie" title="Cover-Galerie">▦</button><button id="listView" class="icon-button" aria-label="Listenansicht" title="Listenansicht">☷</button></div>
      <div id="sortSection" class="sort-panel" aria-label="Sortieroptionen"><label>Sortieren nach<select id="sort" aria-label="Sortierkriterium"><option value="title">Titel</option><option value="author">Autor</option><option value="series">Reihe</option><option value="rating">Bewertung</option><option value="created_at">Zuletzt hinzugefügt</option><option value="published">Erscheinungsdatum</option><option value="collection" hidden>Sammlung</option></select></label><fieldset class="sort-direction"><legend>Reihenfolge</legend><label><input name="sortDirection" type="radio" value="asc" checked><span id="sortAscText">A–Z</span></label><label><input name="sortDirection" type="radio" value="desc"><span id="sortDescText">Z–A</span></label></fieldset></div></section>
      <div class="library-heading"><div><h2>Meine Bücher</h2><p id="count" class="muted"></p></div><button id="scanQuick" class="scan-button" hidden>▣ ISBN scannen</button></div>
      <nav class="utility" hidden><button id="transfer">⇅ Import &amp; Export</button><button id="dupes">Duplikate</button><button id="refresh">↻ Aktualisieren</button></nav>
      <p id="notice" role="status"></p>
      <div class="selection-toolbar"><div class="selection-heading"><button id="toggleBookSelection" type="button" aria-pressed="false">☑ Bücher auswählen</button></div><div class="selection-controls" hidden><button id="select">Alle auswählen</button><button id="clear">Auswahl aufheben</button><button id="bulk">Auswahl bearbeiten</button></div></div>
      <p id="libraryLoading" class="library-loading muted" role="status">Lade Sammlung …</p>
      <section id="list" class="cover-grid" aria-label="Bücher"></section>
      <nav class="library-bottom-nav" aria-label="Bibliotheksnavigation">
        <button type="button" data-view="home" aria-current="page"><span aria-hidden="true">${uiIcon("home")}</span><span class="planner-nav-label mobile-single-line">Home</span></button>
        <button type="button" data-view="books"><span aria-hidden="true">${uiIcon("books")}</span><span class="planner-nav-label mobile-single-line">Bücher</span></button>
        <button type="button" id="bookCalendar"><span aria-hidden="true">${uiIcon("calendar")}</span><span class="planner-nav-label desktop-nav-label">Buchkalender</span><span class="planner-nav-label mobile-nav-label">Kalender</span></button>
        <button type="button" id="addNav" class="nav-add" aria-label="Buch hinzufügen" title="Buch hinzufügen"><svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>
        <button type="button" id="readingTracker"><span aria-hidden="true">${uiIcon("tracker")}</span><span class="planner-nav-label desktop-nav-label">Lesetracker</span><span class="planner-nav-label mobile-nav-label">Tracker</span></button>
        <button type="button" data-view="statistics"><span aria-hidden="true">${uiIcon("chart")}</span><span class="planner-nav-label mobile-single-line">Statistik</span></button>
        <button type="button" data-view="options"><span aria-hidden="true">${uiIcon("settings")}</span><span class="planner-nav-label mobile-single-line">Optionen</span></button>
      </nav><button type="button" id="addMobile" class="primary add-mobile">＋ Buch hinzufügen</button></main><dialog id="dialog"></dialog><dialog id="camera"></dialog>`;
    const stylesheet = this.shadowRoot.querySelector('link[rel="stylesheet"]');
    const stylesReady = new Promise(resolve => {
      stylesheet.addEventListener("load", resolve, {once:true});
      stylesheet.addEventListener("error", resolve, {once:true});
    });
    this.$("bookCalendar").onclick = () => this.run(() => showBookCalendar(this));
    this.$("readingTracker").onclick = () => this.run(() => showReadingTracker(this, image));
    this.attachThemeSelects();
    this.$("dialog").addEventListener("close", () => {this.closeSelectMenu?.();this.editor = null;this.unlockScroll();});
    this.$("camera").addEventListener("close", () => this.stopCamera());
    this.$("add").onclick = () => this.showEditor({});
    this.$("growthOpen").onclick = () => this.showGrowingLibrary();
    this.$("addMobile").onclick = () => this.showEditor({});
    this.$("addNav").onclick = () => this.showEditor({});
    this.$("cycleBookView").onclick = () => {
      const views = Object.keys(bookViews);
      this.layout = views[(views.indexOf(this.layout) + 1) % views.length];
      this.renderList();
    };
    this.$("editStats").onclick = () => this.toggleStatsEditing();
    this.$("toggleBookSelection").onclick = () => {
      this.booksSelectionMode = !this.booksSelectionMode;
      if (!this.booksSelectionMode) this.selected.clear();
      this.$("toggleBookSelection").textContent=this.booksSelectionMode ? "✓ Fertig" : tr("☑ Bücher auswählen");
      this.$("toggleBookSelection").setAttribute("aria-pressed",String(this.booksSelectionMode));
      this.shadowRoot.querySelector(".selection-controls").hidden=!this.booksSelectionMode;
      const list=this.$("list");
      list.classList.toggle("books-selecting",this.booksSelectionMode);
      list.querySelectorAll(".book-tile").forEach(card=>card.classList.toggle("books-selecting",this.booksSelectionMode));
      this.updateSelectionState();
    };
    this.shadowRoot.querySelectorAll(".library-bottom-nav [data-view]").forEach(button => {
      button.onclick=()=>{
        const view=button.dataset.view;
        if(view==="options"){this.showOptions();return;}
        if(view==="statistics"){this.showStatisticsDialog();return;}
        (view==="books"?this.$("list"):this.shadowRoot.querySelector(".hero")).scrollIntoView({behavior:"smooth",block:"start"});
        this.shadowRoot.querySelectorAll(".library-bottom-nav [data-view]").forEach(item=>{
          if(item===button)item.setAttribute("aria-current","page");else item.removeAttribute("aria-current");
        });
      };
    });
    this.$("dupes").onclick = () => this.showDuplicates();
    this.$("options").onclick = () => this.toggleOptionsMenu();
    const menu=this.$("optionsMenu");
    const menus={sources:()=>this.run(()=>this.showSettings()),locations:()=>this.showLocations(),transfer:()=>this.showTransfer(),stats:()=>this.showStatsSettings(),random:()=>this.showRandomOptions(),reading:()=>this.showReadOptions(),details:()=>this.showDetailSettings(),camera:()=>this.showCameraSettings(),theme:()=>this.showThemeSettings()};
    menu.querySelectorAll("[data-menu]").forEach(button=>button.onclick=()=>{this.closeOptionsMenu();menus[button.dataset.menu]?.();});
    this._optionsOutside = event => {if(!this.shadowRoot.querySelector(".options-anchor")?.contains(event.target) && !event.composedPath().some(node=>node===this.$("options")||node===menu))this.closeOptionsMenu();};
    this._optionsEscape = event => {if(event.key==="Escape" && !menu.hidden){this.closeOptionsMenu();this.$("options").focus();event.preventDefault();}};
    document.addEventListener("pointerdown",this._optionsOutside);
    this.shadowRoot.addEventListener("keydown",this._optionsEscape);
    for(const key of ["room","bookcase","shelf"]) this.$(key+"Filter").onchange = event => {this.locationFilter[key]=event.target.value;this.randomIds=null;this.renderList();};
    this.$("formatFilter").onchange = event => {this.formatFilter=event.target.value;this.randomIds=null;this.renderList();};
    this.$("locationClear").onclick = () => this.clearAllFilters();
    this.$("scanQuick").onclick = () => this.showEditor({},true);
    this.$("gridView").onclick = () => {this.layout="grid";this.renderList();};
    this.$("listView").onclick = () => {this.layout="list";this.renderList();};
    this.$("mobileGridView").onclick = () => {this.layout="grid";this.renderList();};
    this.$("mobileListView").onclick = () => {this.layout="list";this.renderList();};
    this.$("toggleFilters").onclick = () => {
      const open=this.$("toggleFilters").getAttribute("aria-expanded")!=="true";
      this.$("toggleFilters").setAttribute("aria-expanded",String(open));
      const shell=this.shadowRoot.querySelector("main.library-shell");
      shell.classList.toggle("filters-expanded",open);
    };
    this.$("toggleSort").onclick = () => {
      const open=this.$("toggleSort").getAttribute("aria-expanded")!=="true";
      this.$("toggleSort").setAttribute("aria-expanded",String(open));
      const shell=this.shadowRoot.querySelector("main.library-shell");
      shell.classList.toggle("sort-expanded",open);
    };
    this.$("transfer").onclick = () => this.showTransfer();
    this.$("refresh").onclick = () => this.run(() => this.refresh());
    this.$("query").oninput = event => {this.query = event.target.value; this.randomIds=null;this.updateSearchClear(); this.renderList();};
    this.attachSuggestions(this.$("query"),()=>this.searchField === "location" ? ["room","bookcase","shelf"] : this.searchField ? [this.searchField] : ["title","author","series","publisher","tags","room","bookcase","shelf","isbn","asin"],
      item=>{this.query=item.value;this.randomIds=null;this.updateSearchClear();this.renderList();},
      {labels:{title:"Titel",author:"Autor:in",series:"Reihe",publisher:"Verlag",tags:"Tag",room:"Zimmer",bookcase:"Regal",shelf:"Fach",isbn:"ISBN",asin:"ASIN"},limit:9,container:this.$("query").parentElement});
    this.$("clearQuery").onclick = () => {this.$("query").value = ""; this.query = "";this.randomIds=null;this.updateSearchClear();this.renderList();this.$("query").focus();};
    this.updateSearchClear();
    

    this.$("filter").onchange = event => {this.filter = event.target.value; this.randomIds=null; this.renderList();};
    this.$("sort").onchange = event => {
      this.sort=event.target.value;
      this.sortDirection=["title","author","series"].includes(this.sort)?"asc":"desc";
      this.renderList();
    };
    this.shadowRoot.querySelectorAll('input[name="sortDirection"]').forEach(input=>input.onchange=event=>{
      if(event.target.checked){this.sortDirection=event.target.value;this.renderList();}
    });
    this.$("select").onclick = () => {this.visible().forEach(book => this.selected.add(book.id)); this.updateSelectionState();};
    this.$("clear").onclick = () => {this.selected.clear(); this.updateSelectionState();};
    this.$("bulk").onclick = () => this.showBulk();
    this.statsProfile = this.detectStatsProfile();
    this.loadStatsPreferences();
    window.addEventListener("resize", () => {const profile=this.detectStatsProfile();if(profile!==this.statsProfile){this.statsProfile=profile;this.loadStatsPreferences();this.renderList();}});
    this.themeUserId = this.api?.user?.id || null;
    this.renderDashboardCards();
    await Promise.all([
      stylesReady,
      this.run(() => this.loadUserTheme()),
      this.loadLocationPresets()
    ]);
    // Let the browser paint the styled shell before requesting the inventory.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (this.isConnected) await this.run(() => this.refresh());
  }

  // Browser-native suggestions are unreliable in iOS Safari. Reuse one accessible,
  // local-only suggestion control for the dashboard and editor text fields.
  suggestionValues(keys) {
    const collected=new Map();
    for (const book of (this.state?.books || [])) {
      for (const key of keys) {
        const raw=book[key];
        const values=key === "tags" ? tags(raw) : key === "author" ? authorNames(raw) : [raw];
        for (const candidate of values) {
          const value=String(candidate ?? "").trim();
          const id=norm(value);
          if (!id || id.length>180) continue;
          const entry=collected.get(key+":"+id);
          if(entry) entry.frequency++;
          else collected.set(key+":"+id,{value,key,frequency:1});
        }
      }
    }
    return [...collected.values()];
  }

  attachSuggestions(input, keys, onPick, options={}) {
    if (!input || input.dataset.suggestionsAttached) return;
    input.dataset.suggestionsAttached="true";
    input.setAttribute("autocomplete","off");
    input.setAttribute("aria-autocomplete","list");
    const parent=options.container || input.parentElement;
    parent.classList.add("suggestion-anchor");
    const list=document.createElement("div");
    list.className="library-suggestions";
    list.setAttribute("role","listbox");
    list.hidden=true;
    const listId="suggestions-"+uid();
    list.id=listId;
    input.setAttribute("aria-controls",listId);
    input.setAttribute("aria-expanded","false");
    parent.append(list);
    let shown=[],active=-1;
    const close=()=>{list.hidden=true;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");active=-1;};
    const choose=item=>{
      input.value=options.pickValue ? options.pickValue(input.value,item.value) : item.value;
      onPick(item);close();
    };
    const show=()=>{
      const term=norm(options.searchValue ? options.searchValue(input.value) : input.value);
      if(!term){close();return;}
      const entries=this.suggestionValues(typeof keys==="function"?keys():keys);
      shown=entries.filter(item=>norm(item.value).includes(term))
        .sort((a,b)=>{
          const ap=norm(a.value).startsWith(term),bp=norm(b.value).startsWith(term);
          return Number(bp)-Number(ap)||b.frequency-a.frequency||a.value.localeCompare(b.value,"de",{numeric:true});
        }).slice(0,options.limit||8);
      list.replaceChildren(); active=-1;
      if(!shown.length){close();return;}
      shown.forEach((item,index)=>{
        const button=document.createElement("button");button.type="button";
        button.className="library-suggestion";button.id=listId+"-"+index;
        button.setAttribute("role","option");button.setAttribute("aria-selected","false");
        const label=document.createElement("span");label.textContent=item.value;button.append(label);
        if(options.labels){const small=document.createElement("small");small.textContent=options.labels[item.key]||item.key;button.append(small);}
        // Avoid stealing focus before click on Safari/iOS.
        button.addEventListener("pointerdown",event=>event.preventDefault());
        button.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();choose(item);});
        list.append(button);
      });
      list.hidden=false;input.setAttribute("aria-expanded","true");
    };
    input.addEventListener("input",show);
    input.addEventListener("focus",show);
    input.addEventListener("keydown",event=>{
      if(event.key==="Escape"){if(!list.hidden){event.stopPropagation();event.preventDefault();close();}return;}
      if(event.key!=="ArrowDown" && event.key!=="ArrowUp" && event.key!=="Enter")return;
      if(list.hidden){if(event.key==="ArrowDown")show();else return;}
      if(list.hidden)return;
      if(event.key==="Enter" && active<0)return;
      event.preventDefault();event.stopPropagation();
      if(event.key==="Enter"){choose(shown[active]);return;}
      active=(active+(event.key==="ArrowDown"?1:-1)+shown.length)%shown.length;
      [...list.children].forEach((row,i)=>row.setAttribute("aria-selected",String(i===active)));
      input.setAttribute("aria-activedescendant",list.children[active].id);
      list.children[active].scrollIntoView({block:"nearest"});
    });
    input.addEventListener("blur",()=>{setTimeout(()=>{if(!parent.contains(this.shadowRoot.activeElement))close();},100);});
  }

  // Enter/Done in a one-line editor input dismisses the soft keyboard.
  // It must never trigger implicit form submission. Textareas retain newlines,
  // and keyboard selection of an autocomplete suggestion still works.
  attachEditorEnterDismiss(form) {
    if (!form || form.dataset.enterDismissAttached) return;
    form.dataset.enterDismissAttached = "true";
    form.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
      const field = event.target;
      if (!(field instanceof HTMLInputElement)) return;
      if (["hidden", "submit", "button", "checkbox", "radio", "file"].includes(field.type)) return;
      event.preventDefault(); // Never submit the whole book by pressing Enter.
      // Run after the current key event, allowing an active suggestion to be chosen.
      queueMicrotask(() => { if (field.isConnected) field.blur(); });
    }, true);
  }

  $(id) {return this.shadowRoot.getElementById(id);}
  updateSearchClear() {const btn=this.$("clearQuery");if(btn)btn.hidden=!this.$("query").value;}
  request(method, suffix = "", payload) {return this.api.callApi(method, "private_library" + suffix, payload);}
  say(message, {persistent=false}={}) {
    const node=this.$("notice");
    if(!node)return;
    if(this._noticeTimeout)clearTimeout(this._noticeTimeout);
    node.textContent=String(message||"");
    // Errors must remain visible until explicitly dismissed; success/info messages auto-dismiss.
    const error=/fehler|fehlgeschlagen|konnte nicht|nicht verfügbar|nicht erreichbar|ungültig/i.test(String(message||""));
    if(!persistent && !error && node.textContent){
      this._noticeTimeout=setTimeout(()=>{if(node.textContent===String(message))node.textContent="";this._noticeTimeout=null;},4000);
    }
  }
  showError(message) {
    const root = this.shadowRoot;
    if (!root) return;
    let popup = root.getElementById("errorPopup");
    if (!popup) {
      popup = document.createElement("div");
      popup.id = "errorPopup";
      popup.className = "library-error-popup";
      popup.setAttribute("role", "alertdialog");
      popup.setAttribute("aria-label", "Fehlermeldung");
      popup.innerHTML = markup('<div class="library-error-copy"><strong>Aktion fehlgeschlagen</strong><p id="errorPopupMessage"></p></div><button type="button" id="errorPopupClose" aria-label="Fehlermeldung schließen">Schließen</button>');
      root.append(popup);
      popup.querySelector("#errorPopupClose").onclick = () => popup.remove();
    }
    // Native <dialog> elements live in the browser top layer. Put the popup
    // inside the open dialog so that it is visible above the editor on iOS.
    const activeDialog = [...root.querySelectorAll("dialog")].find(el => el.open);
    const container = activeDialog || root;
    if (popup.parentNode !== container) container.append(popup);
    popup.querySelector("#errorPopupMessage").textContent = String(message || "Unbekannter Fehler");
    root.querySelectorAll("[data-error]").forEach(el=>el.textContent="");
    if(this.$("notice"))this.$("notice").textContent="";
    popup.hidden = false;
  }
  confirmStyled(message, {cancel="Weiter bearbeiten", accept="Änderungen verwerfen", danger=true}={}) {
    return new Promise(resolve => {
      const box=document.createElement('dialog');box.className='library-confirm-dialog';
      box.innerHTML=localizeHtml`<div class="confirm-content"><h3>Bestätigung</h3><p></p></div><footer><button type="button" data-no>${esc(cancel)}</button><button type="button" class="${danger?'danger':'primary'}" data-yes>${esc(accept)}</button></footer>`;
      box.querySelector('p').textContent=message;
      const host=this.$('dialog')?.open?this.$('dialog'):this.shadowRoot;
      host.append(box);
      let settled=false;
      const done=value=>{if(settled)return;settled=true;box.close();box.remove();resolve(value);};
      box.querySelector('[data-no]').onclick=()=>done(false);
      box.querySelector('[data-yes]').onclick=()=>done(true);
      box.addEventListener('cancel',event=>{event.preventDefault();done(false);});
      box.showModal();
    });
  }

  // Keep the native select's values/events, replace only its OS-specific open menu.
  attachThemeSelects(root=this.shadowRoot) {
    if (!root || root.dataset?.selectsBound==='true')return;
    if(root.dataset)root.dataset.selectsBound='true';
    const usesThemedMenu = select => select && !select.disabled && !select.hasAttribute("data-native-select")
      && !window.matchMedia('(pointer: coarse)').matches
      && (select.hasAttribute("data-statistics-select") || window.innerWidth > 800);
    root.addEventListener('pointerdown',event=>{
      const select=event.target.closest?.('select');
      if(!usesThemedMenu(select) || event.button!==0)return;
      // A native picker must own touch screens: opening our popover as well
      // caused overlapping menus on iOS/Android.
      if(event.pointerType==='touch' || event.pointerType==='pen')return;
      // Native iOS picker remains available for touch and accessibility.
      event.preventDefault();this.openSelectMenu(select);
    },true);
    root.addEventListener('keydown',event=>{
      const select=event.target.closest?.('select');
      if(usesThemedMenu(select) && ["Enter"," ","ArrowDown","ArrowUp"].includes(event.key)){
        event.preventDefault();this.openSelectMenu(select, true);
      }
    },true);
  }
  openSelectMenu(select, keyboard = false) {
    this.closeSelectMenu?.();
    const menu=document.createElement('div');menu.className='library-select-menu';
    menu.setAttribute('role','listbox');menu.setAttribute('aria-label',select.getAttribute('aria-label')||select.closest('label')?.firstChild?.textContent?.trim()||'Auswahl');
    const options=[...select.options].filter(o=>!o.disabled && !o.hidden && !(o.value==='' && /wählen|choose|select/i.test(o.textContent)));
    options.forEach(option=>{
      const button=document.createElement('button');button.type='button';button.setAttribute('role','option');
      button.setAttribute('aria-selected',String(option.value===select.value));button.textContent=option.textContent;
      button.onclick=()=>{
        const restoreFocus = keyboard || button.matches(":focus-visible");
        close();
        if (select.value !== option.value) {
          select.value=option.value;
          select.dispatchEvent(new Event('change',{bubbles:true}));
        }
        if (restoreFocus) focusField();
      };
      menu.append(button);
    });
    const rect=select.getBoundingClientRect();
    const holder=this.$('dialog')?.open?this.$('dialog'):this.shadowRoot;
    holder.append(menu);
    const inDialog=holder!==this.shadowRoot;
    const parent=inDialog?holder.getBoundingClientRect():{top:0,left:0,right:window.innerWidth,bottom:window.innerHeight};
    const originTop=parent.top+(inDialog?holder.clientTop:0);
    const originLeft=parent.left+(inDialog?holder.clientLeft:0);
    const topLimit=Math.max(0,originTop)+6;
    const bottomLimit=Math.min(window.innerHeight,parent.bottom)-6;
    const leftLimit=Math.max(0,originLeft)+6;
    const rightLimit=Math.min(window.innerWidth,parent.right)-6;
    const width=Math.min(Math.max(175,rect.width),rightLimit-leftLimit);
    const left=Math.max(leftLimit,Math.min(rect.left,rightLimit-width));
    if(!inDialog)menu.style.position="fixed";
    menu.style.width=`${width}px`;
    const below=Math.max(0,bottomLimit-rect.bottom-5);
    const above=Math.max(0,rect.top-topLimit-5);
    const desired=Math.min(menu.scrollHeight+2,300);
    const openAbove=below<desired && above>below;
    const height=Math.min(desired,openAbove?above:below);
    const top=openAbove?rect.top-5-height:rect.bottom+5;
    menu.style.top=`${top-originTop}px`;
    menu.style.left=`${left-originLeft}px`;
    menu.style.maxHeight=`${height}px`;
    const focusField=()=>{
      const replacement = select.id ? this.$(select.id) :
        select.name ? this.shadowRoot.querySelector(`select[name="${CSS.escape(select.name)}"]`) : null;
      (select.isConnected ? select : replacement)?.focus({preventScroll:true});
    };
    const close=()=>{
      menu.remove();
      this.shadowRoot.removeEventListener('pointerdown',stop,true);
      this.shadowRoot.removeEventListener('keydown',handleKey,true);
      if (this.closeSelectMenu === close) this.closeSelectMenu = null;
    };
    const stop=event=>{if(!menu.contains(event.target)&&event.target!==select)close();};
    const buttons=[...menu.children];
    const handleKey=event=>{
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        if (keyboard || menu.contains(event.target)) focusField();
      } else if (event.key === "Tab") {
        close();
        focusField();
      } else if (menu.contains(event.target) && ["ArrowDown","ArrowUp","Home","End"].includes(event.key)) {
        event.preventDefault();
        const index=buttons.indexOf(event.target);
        const next={Home:0,End:buttons.length-1,ArrowDown:Math.min(index+1,buttons.length-1),ArrowUp:Math.max(index-1,0)};
        buttons[next[event.key]]?.focus();
      }
    };
    this.closeSelectMenu=close;
    this.shadowRoot.addEventListener('pointerdown',stop,true);
    this.shadowRoot.addEventListener('keydown',handleKey,true);
    const selected=menu.querySelector('[aria-selected="true"]');
    if (keyboard) (selected || buttons[0])?.focus();
    else if(selected)menu.scrollTop=Math.max(0,selected.offsetTop+selected.offsetHeight-menu.clientHeight+6);
  }

  async run(action, errorTarget) {
    try {await action();}
    catch (error) {
      const message = errorMessage(error);
      if (errorTarget?.isConnected) errorTarget.textContent = "";
      this.showError(message);
    }
  }
  async loadLocationPresets() {
    try {const data=await this.request("GET","/location-presets");for(const key of ["room","bookcase","shelf","tags"]) this.locationPresets[key]=Array.isArray(data[key])?data[key]:[];}
    catch(error){this.say(tr("Standortvorlagen konnten nicht geladen werden: ") + (error?.message||"HTTP-Fehler"));}
    this.renderList();
  }
  clearAllFilters() {
    this.query="";
    this.searchField="";
    this.filter="";
    this.locationFilter={room:"",bookcase:"",shelf:""};
    this.formatFilter="";
    this.randomIds=null;
    this.$("query").value="";
    this.$("filter").value="";
    this.updateSearchClear();
    this.renderList(); // Sort criterion and direction deliberately stay unchanged.
  }

  async refresh() {
    const loading = this.$("libraryLoading");
    if (!this.state) loading.hidden = false;
    try {
      this.state = await this.request("GET");
      this.renderList();
    } finally {
      loading.hidden = true;
    }
    this.say("");
    void this.refreshPurchaseCards();
  }

  purchaseData() {
    const purchases = this.state?.purchases || {};
    return {...purchases, orders:ordersWithCalendar(purchases.orders, this.calendarOrders)};
  }

  purchaseBookCover(book) {
    return image(book);
  }

  openCalendarOrder(id) {
    return showBookCalendar(this, id);
  }

  purchaseCardCounts(purchases) {
    const subscriptions = Object.values(purchases.subscriptions || {});
    return {
      "Buch-Abos":subscriptions.filter(item => item.status === "active").length,
      "Vorbestellungen":Object.values(purchases.orders).filter(item => ["ordered","processing","shipped"].includes(item.status)).length,
      "Wartelisten":subscriptions.filter(item => item.status === "waiting").length,
      "Wunschliste":Object.keys(purchases.wishlist || {}).length + this.wishlistBooks().length
    };
  }

  renderPurchaseCardCounts() {
    for (const [label, count] of Object.entries(this.purchaseCardCounts(this.purchaseData()))) {
      const element = this.$("stats").querySelector(`[data-stat-name="${label}"] .stat-number`);
      if (element) element.textContent = count;
    }
  }

  openCalendarPurchase(event) {
    if (!event.id.startsWith("purchase:") && !event.order_id) {
      this.calendarOrders = [...(this.calendarOrders || []).filter(item => item.id !== event.id), event];
      this.renderPurchaseCardCounts();
    }
    showPurchases(this, "orders", undefined, event.order_id || event.id);
  }

  orderBookLinks(order) {
    const sources = new Set(["order:" + order.id]);
    if (order.calendarEventId) sources.add("order:calendar:" + order.calendarEventId);
    return this.state.books.filter(book => sources.has(book.purchase_source));
  }

  orderBookActions(order) {
    const linked = this.orderBookLinks(order);
    return linked.length
      ? linked.map(book => localizeHtml`<button type="button" data-order-book="${esc(book.id)}">Buchkarte öffnen · ${esc(book.title)}</button>`).join("")
      : localizeHtml`<button type="button" data-order-new>Buchkarte anlegen</button>
        <button type="button" data-order-link>Vorhandene Buchkarte verknüpfen</button>`;
  }

  bindOrderBookActions(root, order) {
    root.querySelectorAll("[data-order-book]").forEach(button => {
      button.onclick = () => this.showDetail(button.dataset.orderBook);
    });
    const create = root.querySelector("[data-order-new]");
    if (create) create.onclick = () => this.showEditor({
      title:order.title, purchase_date:order.ordered || "", purchase_source:"order:" + order.id
    }, false, "", order);
    const link = root.querySelector("[data-order-link]");
    if (link) link.onclick = () => this.linkOrderBook(order);
  }

  linkOrderBook(order) {
    const candidates = this.state.books.filter(book => !isDisposed(book) && !book.purchase_source)
      .sort((a,b) => a.title.localeCompare(b.title, uiLocale()));
    const dialog = this.modal("Vorhandene Buchkarte verknüpfen", candidates.length ? localizeHtml`
      <form class="purchase-form" data-link-book>
        <label>Buch suchen<input type="search" name="search" value=""></label>
        <label>Buchkarte<select name="book" required></select></label>
        <div class="editor-toolbar"><button class="primary" type="submit">Verknüpfen</button>
          <button type="button" data-editor-close>Abbrechen</button></div>
      </form>` : localizeHtml`<p>Keine Buchkarte ohne Kaufverknüpfung vorhanden.</p>`);
    const form = dialog.querySelector("[data-link-book]");
    if (!form) return;
    const {book, search} = form.elements;
    const render = () => {
      const term = search.value.trim().toLocaleLowerCase(uiLocale());
      const matches = candidates.filter(item =>
        [item.title,item.author].some(value => value?.toLocaleLowerCase(uiLocale()).includes(term)));
      book.innerHTML = localizeHtml`<option value="">Bitte wählen</option>` + matches.map(item =>
        `<option value="${esc(item.id)}">${esc([item.title,item.author,item.format].filter(Boolean).join(" · "))}</option>`).join("");
    };
    search.oninput = render;
    render();
    form.onsubmit = event => {
      event.preventDefault();
      void this.localAction(dialog, async () => {
        const selected = this.state.books.find(item => item.id === book.value && !item.purchase_source);
        if (!selected || this.orderBookLinks(order).length) throw new Error(tr("Diese Buchkarte oder Vorbestellung ist bereits verknüpft."));
        await this.save(this.state.books.map(item => item === selected
          ? {...item, purchase_source:"order:" + order.id} : item));
        this.showDetail(selected.id);
      })();
    };
  }

  refreshPurchaseCards() {
    const pending = this.loadPurchaseCards().finally(() => {
      if (this.purchaseCardsPending === pending) this.purchaseCardsPending = null;
    });
    this.purchaseCardsPending = pending;
    return pending;
  }

  async loadPurchaseCards() {
    const request = this.purchaseCardsRequest = (this.purchaseCardsRequest || 0) + 1;
    const state = this.state;
    try {
      let data;
      try {
        data = await this.request("GET", "/purchases");
        if (!Array.isArray(data?.events)) throw new Error("Missing calendar events");
      } catch {
        const planner = await this.request("GET", "/planner");
        data = {events:Object.values(planner.events || {}).filter(event => event.kind === "box" && event.ordered)};
      }
      if (request !== this.purchaseCardsRequest) return;
      this.calendarOrders = data.events || [];
      if (data.purchases && state && this.state === state) this.state.purchases = data.purchases;
      this.renderPurchaseCardCounts();
      return true;
    } catch (error) {
      // The current inventory already contains the manually recorded purchases.
      if (request === this.purchaseCardsRequest) this.say(tr("Kalender-Vorbestellungen konnten nicht geladen werden."));
      return false;
    }
  }

  async save(books, ignored = this.state.ignored, touchIds = []) {
    if (this.saving) throw new Error(tr("Es wird bereits gespeichert."));
    this.saving = true;
    try {
      // Only transmit changes, never 800+ books and their inline covers.
      // nginx/Home Assistant may reject a complete inventory as HTTP 413.
      const previous = new Map(this.state.books.map(item => [item.id,item]));
      const target = new Map(books.map(item => [item.id,item]));
      const changes = books.filter(item => touchIds.includes(item.id) || !previous.has(item.id) ||
        JSON.stringify(item) !== JSON.stringify(previous.get(item.id)));
      const removed = this.state.books.filter(item => !target.has(item.id)).map(item => item.id);
      let revision = this.state.revision;
      const sendPatch = async (upserts, deleted, changedIgnored) => {
        const result = await this.request("POST", "/patch", {revision,upserts,deleted,touch_ids:upserts.map(b=>b.id).filter(id=>touchIds.includes(id)),...(changedIgnored ? {ignored} : {})});
        revision = result.revision;
      };
      const ignoredChanged = JSON.stringify(ignored) !== JSON.stringify(this.state.ignored);
      // Reserve room for request headers and future fields under nginx's common 1 MiB limit.
      const maxPayload = 240000;
      let batch = [], size = 0;
      try {
        for(const item of changes){
          const bytes = new TextEncoder().encode(JSON.stringify(item)).length;
          if (bytes > maxPayload) throw new Error(`Das Cover von „${item.title}“ ist zu groß. Bitte eine kleinere Bilddatei verwenden.`);
          if(batch.length && size + bytes > maxPayload){await sendPatch(batch,[],false);batch=[];size=0;}
          batch.push(item);size += bytes;
        }
        if(batch.length) await sendPatch(batch,[],false);
        if(removed.length || ignoredChanged) await sendPatch([],removed,ignoredChanged);
      } catch(error) {
        // An earlier small batch may already be saved; resynchronise to avoid overwrites.
        try {this.state=await this.request("GET");this.renderList();} catch {}
        throw error;
      }
      this.state = touchIds.length ? await this.request("GET") : {...this.state, revision, books, ignored};
      const ids = new Set(books.map(book => book.id));
      this.selected = new Set([...this.selected].filter(id => ids.has(id)));
      this.renderList();
      this.say("Gespeichert.");
    } finally {this.saving = false;}
  }

  async savePurchase(purchase_change) {
    if (this.saving) throw new Error(tr("Es wird bereits gespeichert."));
    this.saving = true;
    try {
      const result = await this.request("POST", "/patch", {revision:this.state.revision, purchase_change});
      this.state = {...this.state, ...result};
      this.renderPurchaseCardCounts();
      this.say(tr("Gespeichert."));
    } finally {this.saving = false;}
  }

  inventoryBooks() {
    return this.nonWishlistBooks().filter(book => !isDisposed(book));
  }

  nonWishlistBooks() {
    return (this.state?.books || []).filter(book => book.status !== "Wunschliste");
  }

  wishlistBooks() {
    return (this.state?.books || []).filter(book => book.status === "Wunschliste");
  }

  visible() {
    const query = compactSearch(this.query.trim());
    const candidates = this.filter === "disposed" ? this.nonWishlistBooks().filter(isDisposed) : this.inventoryBooks();
    return candidates.filter(book =>
      (this.filter !== "noisbn" || !book.isbn?.trim()) &&
      (this.filter !== "loan" || book.borrower?.trim()) &&
      (this.filter !== "special" || /fairyloot|smut|special|exclusive|locked library|page & wick|everheart/i.test([book.collection,book.edition].join(" "))) &&
      (this.filter !== "rated" || Number(book.rating) > 0) &&
      (this.filter !== "unread" || isUnread(book)) &&
      (this.filter !== "reading" || isReading(book)) &&
      (!this.formatFilter || norm(book.format)===norm(this.formatFilter)) &&
      ["room","bookcase","shelf"].every(key=>!this.locationFilter[key] || norm(book[key])===norm(this.locationFilter[key])) &&
      (this.filter !== "read" || ["gelesen","completed","finished","read","abgeschlossen"].includes(norm(book.status))) &&
      (!query || (this.searchField === "location"
        ? [book.room,book.bookcase,book.shelf].some(value=>compactSearch(value).includes(query))
        : (this.searchField ? [this.searchField] : Object.keys(fields).filter(key=>!key.startsWith("cover"))).some(key => compactSearch(book[key]).includes(query))))
    ).filter(book => !this.randomIds || this.randomIds.has(book.id)).sort((a,b) => {
      const key=this.sort;
      const direction=this.sortDirection==="desc"?-1:1;
      const compare=(x,y)=>String(x??"").localeCompare(String(y??""),"de",{numeric:true,sensitivity:"base"});
      const dateValue=value=>{
        const raw=String(value??"").trim();
        if(!raw)return "";
        if(key==="created_at")return raw;
        const iso=raw.match(/^(\d{4})(?:-(\d{1,2}))?/);
        if(iso)return `${iso[1]}-${String(iso[2]||"00").padStart(2,"0")}`;
        return "";
      };
      const value=book=>key==="work"?workKey(book):["created_at","published"].includes(key)?dateValue(book[key]):book[key];
      const x=value(a),y=value(b);
      if(key==="rating") {
        const ratedA=Number(a.rating)>0, ratedB=Number(b.rating)>0;
        if(ratedA!==ratedB)return ratedA?-1:1;
      }
      // Missing values always follow populated records, regardless of direction.
      if(!String(x??"").trim() || !String(y??"").trim()){
        if(!String(x??"").trim() && String(y??"").trim())return 1;
        if(String(x??"").trim() && !String(y??"").trim())return -1;
      }
      const primary=key==="rating"?(Number(a.rating||0)-Number(b.rating||0)):compare(x,y);
      if(primary)return primary*direction;
      if(key==="series"){
        const volume=compare(a.volume,b.volume);
        if(volume)return volume*direction;
      }
      return compare(a.title,b.title) || compare(a.id,b.id);
    });
  }

  renderLocationFilters() {
    // Only show formats actually present in the user's collection.
    const formatControl=this.$("formatFilter");
    const formats=new Map();
    for (const book of this.state.books) {
      const value=String(book.format || "").trim();
      if (value && !formats.has(norm(value))) formats.set(norm(value),value);
    }
    formatControl.replaceChildren();
    const allFormats=document.createElement("option");
    allFormats.value="";allFormats.textContent=tr("Alle Formate");formatControl.append(allFormats);
    [...formats.values()].sort((a,b)=>a.localeCompare(b,"de",{numeric:true})).forEach(value=>{
      const option=document.createElement("option");option.value=value;option.textContent=value;formatControl.append(option);
    });
    if(this.formatFilter && ![...formatControl.options].some(option=>norm(option.value)===norm(this.formatFilter))){
      const option=document.createElement("option");option.value=this.formatFilter;option.textContent=this.formatFilter;formatControl.append(option);
    }
    formatControl.value=this.formatFilter;
    const keys=["room","bookcase","shelf"];
    for(const key of keys) {
      const control=this.$(key+"Filter");
      const values=new Map();
      for(const value of this.locationPresets[key]||[]) if(String(value).trim()) values.set(norm(value),String(value).trim());
      for(const book of this.inventoryBooks()) {
        // Narrow the next dropdown to the selected room and/or bookcase.
        if(key!=="room" && this.locationFilter.room && norm(book.room)!==norm(this.locationFilter.room)) continue;
        if(key==="shelf" && this.locationFilter.bookcase && norm(book.bookcase)!==norm(this.locationFilter.bookcase)) continue;
        if(book[key]?.trim()) values.set(norm(book[key]),book[key].trim());
      }
      const selected=this.locationFilter[key];
      control.replaceChildren();
      const empty=document.createElement("option");empty.value="";empty.textContent="Alle "+({room:"Zimmer",bookcase:"Regale",shelf:"Fächer"}[key]);control.append(empty);
      [...values.values()].sort((a,b)=>a.localeCompare(b,"de",{numeric:true})).forEach(value=>{const option=document.createElement("option");option.value=value;option.textContent=value;control.append(option);});
      if(selected && ![...control.options].some(option=>option.value===selected)){const option=document.createElement("option");option.value=selected;option.textContent=selected;control.append(option);}
      control.value=selected;
    }
  }

  detectStatsProfile() {
    const width=window.innerWidth;
    return width<650 ? "phone" : width<1100 ? "tablet" : "desktop";
  }
  loadStatsPreferences() {
    try { const saved=JSON.parse(localStorage.getItem("private_library_stats_"+this.statsProfile)||"null");
      this.statsVisible=saved && typeof saved==="object" ? saved : {};
    } catch {this.statsVisible={};}
    const defaults=["Bücher","Bewertet","Sonderausgaben","Gelesen","Ungelesen","Lese ich","Dieses Jahr gelesen","Zufall","Buch-Abos","Vorbestellungen","Wartelisten","Wunschliste"];
    try {const savedOrder=JSON.parse(localStorage.getItem("private_library_stats_order_"+this.statsProfile)||"[]");this.statsOrder=[...savedOrder.filter(name=>defaults.includes(name)),...defaults.filter(name=>!savedOrder.includes(name))];}
    catch {this.statsOrder=defaults;}
  }
  saveStatsPreferences() {
    try {localStorage.setItem("private_library_stats_"+this.statsProfile,JSON.stringify(this.statsVisible));}
    catch(error){this.say("Anzeigepräferenzen konnten auf diesem Gerät nicht gespeichert werden: "+errorMessage(error));}
  }
  saveStatsOrder() {
    try {localStorage.setItem("private_library_stats_order_"+this.statsProfile,JSON.stringify(this.statsOrder));}
    catch(error){this.say("Kartenreihenfolge konnte nicht gespeichert werden: "+errorMessage(error));}
  }
  toggleStatsEditing() {
    this.statsEditing=!this.statsEditing;
    this.renderDashboardCards();
    if (this.statsEditing) this.$("stats")?.scrollIntoView({block:"nearest",behavior:"smooth"});
  }
  showStatsSettings() {
    // Die akzeptierte Dashboard-Konfiguration liegt INLINE, nicht in einem Modal.
    if (!this.statsEditing) this.toggleStatsEditing();
    this.$("stats")?.scrollIntoView({block:"nearest",behavior:"smooth"});
  }
  bindStatsEditing() {
    const area=this.$("stats");
    const cards=[...area.querySelectorAll(".stat[data-stat-name]")];
    cards.forEach(card=>{
      const checkbox=card.querySelector(".stat-visibility");
      if(checkbox) checkbox.onchange=e=>{
        this.statsVisible[card.dataset.statName]=e.target.checked;
        this.saveStatsPreferences();this.renderDashboardCards();
      };
      if(!this.statsEditing)return;
      card.draggable=true;
      card.addEventListener("dragstart",event=>{
        event.dataTransfer?.setData("text/plain",card.dataset.statName);
        event.dataTransfer.effectAllowed="move";card.classList.add("is-dragging");
      });
      card.addEventListener("dragend",()=>card.classList.remove("is-dragging"));
      card.addEventListener("dragover",event=>{event.preventDefault();event.dataTransfer.dropEffect="move";});
      card.addEventListener("drop",event=>{
        event.preventDefault();const moving=event.dataTransfer.getData("text/plain");
        const target=card.dataset.statName;
        if(!moving||moving===target)return;
        const order=[...this.statsOrder];const from=order.indexOf(moving),to=order.indexOf(target);
        if(from<0||to<0)return;
        order.splice(from,1);order.splice(to,0,moving);this.statsOrder=order;
        this.saveStatsOrder();this.renderDashboardCards();
      });
      // Tap anywhere to select a card. Hold briefly, then drag with a
      // floating preview to reorder it. No tiny checkbox target required.
      card.addEventListener("click",event=>{
        if(event.target.closest("input") || this._statDragJustFinished)return;
        const key=card.dataset.statName;
        this.statsVisible[key]=this.statsVisible[key]===false;
        this.saveStatsPreferences();this.renderDashboardCards();
      });
      card.addEventListener("pointerdown",event=>{
        if(event.pointerType==="mouse"||event.target.closest("input")||event.button!==0)return;
        const key=card.dataset.statName;
        const x=event.clientX,y=event.clientY;
        let active=false,preview=null,dropTarget=null,finished=false;
        const findTarget=(px,py)=>cards.find(other=>other!==card&&(()=>{const r=other.getBoundingClientRect();return px>=r.left&&px<=r.right&&py>=r.top&&py<=r.bottom;})());
        const movePreview=e=>{
          if(!active||!preview)return;
          preview.style.left=`${e.clientX}px`;preview.style.top=`${e.clientY}px`;
          if(dropTarget)dropTarget.classList.remove("stat-drop-target");
          dropTarget=findTarget(e.clientX,e.clientY)||null;
          dropTarget?.classList.add("stat-drop-target");
          e.preventDefault();
        };
        const begin=()=>{
          if(finished)return;
          active=true;
          card.classList.add("is-dragging");
          preview=card.cloneNode(true);
          preview.classList.add("stat-drag-preview");
          preview.querySelector("input")?.remove();
          preview.style.left=`${x}px`;preview.style.top=`${y}px`;
          area.append(preview);
        };
        const timer=setTimeout(begin,300);
        const move=e=>{
          if(!active&&Math.hypot(e.clientX-x,e.clientY-y)>12){clearTimeout(timer);return;}
          movePreview(e);
        };
        const end=e=>{
          finished=true;clearTimeout(timer);
          window.removeEventListener("pointermove",move,true);
          window.removeEventListener("pointerup",end,true);
          window.removeEventListener("pointercancel",cancel,true);
          card.classList.remove("is-dragging");preview?.remove();dropTarget?.classList.remove("stat-drop-target");
          if(!active)return;
          this._statDragJustFinished=true;
          setTimeout(()=>{this._statDragJustFinished=false;},250);
          if(e.type==="pointercancel")return;
          const dest=dropTarget||findTarget(e.clientX,e.clientY);
          if(!dest)return;
          const order=[...this.statsOrder],from=order.indexOf(key),to=order.indexOf(dest.dataset.statName);
          if(from<0||to<0)return;
          order.splice(from,1);order.splice(to,0,key);
          this.statsOrder=order;this.saveStatsOrder();this.renderDashboardCards();
        };
        const cancel=e=>end(e);
        window.addEventListener("pointermove",move,true);
        window.addEventListener("pointerup",end,true);
        window.addEventListener("pointercancel",cancel,true);
      });
    });
  }

  resetStatisticsPeriod() {
    const [year, month] = new Intl.DateTimeFormat("sv-SE", {
      timeZone:this.api?.config?.time_zone, year:"numeric", month:"2-digit"
    }).format(new Date()).split("-");
    this.readPeriod = {year:Number(year), month, endMonth:"", day:""};
  }

  showStatisticsDialog() {
    this.resetStatisticsPeriod();
    const dlg=this.modal(tr('Statistik'),localizeHtml`<div id="statisticsModalBody" class="statistics-modal-body"></div><div class="editor-toolbar"><button type="button" data-editor-close>Schließen</button></div>`);
    dlg.dataset.kind='statistics';
    dlg.querySelector('[data-close]')?.remove();
    const target = dlg.querySelector('#statisticsModalBody');
    this.renderStatisticsInto(target);
    if (this.purchaseCardsPending) {
      void this.purchaseCardsPending.then(loaded => {
        if (loaded && target.isConnected && dlg.open) this.renderStatisticsInto(target);
      });
    }
    dlg.querySelector('[data-editor-close]').onclick=()=>dlg.requestClose();
  }
  renderStatisticsInto(target) {
    // Use the one existing calculations/rendering implementation.
    const original=this.$('readStatistics');
    this.statisticsPage=true;
    this.renderReadStatistics();
    target.replaceChildren(...original.childNodes);
    original.hidden=true;
    this.statisticsPage=false;
    // Replace period handlers to re-render within the current modal.
    const rerender=()=>this.renderStatisticsInto(target);
    const back=target.querySelector('#analyticsBack');
    back?.remove();
    this.bindReadingPeriod(target, rerender);
    this.bindStatisticsSettings(target);
  }

  bindStatisticsSettings(target) {
    const applyVisibility = () => {
      for (const section of target.querySelectorAll("[data-statistics-section]")) {
        section.hidden = this.statisticsSections[section.dataset.statisticsSection] === false;
      }
      const period = target.querySelector(".statistics-period");
      if (period) {
        const showReadingPeriod = this.statisticsSections.reading !== false || this.statisticsSections.finished !== false;
        period.hidden = !showReadingPeriod && this.statisticsSections.spending === false;
        for (const field of period.querySelectorAll("[data-reading-period-field]")) {
          field.hidden = !showReadingPeriod;
        }
      }
      const tracker = target.querySelector(".planner-statistics");
      if (tracker) {
        tracker.hidden = this.statisticsSections.tracker === false && this.statisticsSections.pixels === false && this.statisticsSections.streak === false;
        const period = tracker.querySelector(".read-period");
        if (period) period.hidden = this.statisticsSections.tracker === false && this.statisticsSections.pixels === false;
      }
    };
    for (const field of target.querySelectorAll("[data-statistics-setting]")) {
      field.onchange = () => {
        this.statisticsSections[field.dataset.statisticsSetting] = field.checked;
        try { localStorage.setItem("private_library_statistics_sections", JSON.stringify(this.statisticsSections)); } catch {}
        applyVisibility();
      };
    }
    const currency = target.querySelector('[name="statisticsCurrency"]');
    if (currency) currency.onchange = () => {
      this.statisticsCurrency = currency.value;
      const section = target.querySelector('[data-statistics-section="spending"]');
      section.innerHTML = purchaseStatistics(this.nonWishlistBooks(), this.purchaseData(), this.readPeriod.year, this.statisticsCurrency);
      this.bindStatisticsSettings(target);
      section.querySelector('[name="statisticsCurrency"]')?.focus();
    };
    applyVisibility();
  }

  bindReadingPeriod(target, rerender) {
    for (const [id, key] of Object.entries({readYear:"year", readMonth:"month", readEndMonth:"endMonth", readDay:"day"})) {
      target.querySelector("#" + id).onchange = ({target:field}) => {
        this.readPeriod[key] = key === "year"
          ? Number(field.value)
          : field.value;
        if (key === "month") {
          this.readPeriod.day = "";
          if (!field.value || this.readPeriod.endMonth < field.value) this.readPeriod.endMonth = "";
        }
        if (key === "endMonth") this.readPeriod.day = "";
        if (key === "year" && Number(this.readPeriod.day) > new Date(this.readPeriod.year, Number(this.readPeriod.month), 0).getDate()) {
          this.readPeriod.day = "";
        }
        rerender();
      };
    }
  }

  openStatisticsPage() {
    this.resetStatisticsPeriod();
    this.statisticsPage=true;
    this.readStatsOpen=true;
    this.shadowRoot.querySelector('.library-shell')?.classList.add('statistics-route');
    this.renderReadStatistics();
    this.$('readStatistics')?.scrollIntoView({behavior:'instant',block:'start'});
  }
  closeStatisticsPage() {
    this.statisticsPage=false;
    this.readStatsOpen=false;
    this.shadowRoot.querySelector('.library-shell')?.classList.remove('statistics-route');
    this.renderReadStatistics();
  }
  showReadStatistics() {
    if(this.statisticsPage)this.closeStatisticsPage();
    else this.openStatisticsPage();
  }
  renderReadStatistics() {
    const box=this.$('readStatistics');
    if(!box)return;
    box.hidden=!this.statisticsPage;
    if(!this.statisticsPage)return;
    const books=this.inventoryBooks();
    const total=books.length;
    const rated=books.filter(b=>Number(b.rating)>0).length;
    const read=books.filter(isRead).length;
    const percent=total?Math.round(read/total*100):0;
    const pages=books.map(b=>Number(b.pages)).filter(n=>Number.isFinite(n)&&n>0);
    const average=pages.length?Math.round(pages.reduce((a,b)=>a+b,0)/pages.length):null;
    const countByCollection=new Map();
    books.forEach(book=>{
      const name=String(book.collection||'').trim()||'Ohne Sammlung';
      countByCollection.set(name,(countByCollection.get(name)||0)+1);
    });
    const groups=[...countByCollection].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'de'));
    const major=groups.slice(0,5);
    const rest=groups.slice(5).reduce((sum,[,n])=>sum+n,0);
    if(rest)major.push(['Sonstige',rest]);
    const colors=['#9476ef','#12b7ce','#ffb34d','#f16c82','#84a6b8','#45d5a6'];
    let point=0;
    const segments=major.map(([name,n],i)=>{
      const from=point;point+=total?n/total*100:0;
      return {name,n,color:colors[i%colors.length],from,to:point};
    });
    const background=segments.length?`conic-gradient(${segments.map(part=>`${part.color} ${part.from.toFixed(3)}% ${part.to.toFixed(3)}%`).join(',')})`:'conic-gradient(#52636e 0 100%)';
    const format=n=>Number(n).toLocaleString(uiLocale());
    const statTile=(icon,n,label,more='')=>localizeHtml`<div class="analytics-kpi"><span class="analytics-kpi-icon" aria-hidden="true">${icon}</span><div><strong>${n}</strong><span>${tr(label)}</span>${more?localizeHtml`<small>${more}</small>`:''}</div></div>`;
    const recordedBooks = this.nonWishlistBooks();
    const dates=recordedBooks.filter(book=>isRead(book)&&/^\d{4}-\d{2}-\d{2}$/.test(book.read_at||''));
    const datedActivity = [...dates.map(book => book.read_at), ...purchaseStatisticDates(recordedBooks, this.purchaseData())];
    const years = [...new Set(datedActivity.filter(date => /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(date || ""))
      .map(date => Number(date.slice(0, 4))))].sort((a, b) => b - a);
    if (years.length && !years.includes(this.readPeriod.year)) {
      this.readPeriod = {year:years[0], month:"", endMonth:"", day:""};
    }
    const {year:y, month, endMonth, day} = this.readPeriod;
    const finished = completedInPeriod(dates, this.readPeriod);
    const current = finished.length;
    const previous = completedInPeriod(dates, {...this.readPeriod, year:y-1}).length;
    const yearOptions = years.map(year =>
      `<option value="${year}" ${year === y ? "selected" : ""}>${year}</option>`).join("")
      || localizeHtml`<option value="">Keine Jahresdaten</option>`;
    const monthOptions = (selected, minimum = "") => Array.from({length:12}, (_, i) => {
      const key = String(i + 1).padStart(2, "0");
      return key < minimum ? "" : `<option value="${key}" ${key === selected ? "selected" : ""}>${new Date(2020,i,1).toLocaleDateString(uiLocale(), {month:"long"})}</option>`;
    }).join("");
    const monthly=Array.from({length:12},(_,i)=>dates.filter(book=>book.read_at.startsWith(y+'-'+String(i+1).padStart(2,'0'))).length);
    const max=Math.max(1,...monthly),best=monthly.indexOf(Math.max(...monthly));
    box.innerHTML=localizeHtml`<div class="analytics-panel">
      <header class="analytics-heading"><button type="button" id="analyticsBack" aria-label="Zur Bibliothek zurück" title="Zur Bibliothek zurück">←</button><h2>Statistik</h2></header>
      <details class="statistics-section-settings"><summary>Statistik anpassen</summary>
        <div class="settings-checkbox-grid">${Object.entries(statisticsSections).map(([key,label]) =>
          `<label><input type="checkbox" data-statistics-setting="${key}" ${this.statisticsSections[key] !== false ? "checked" : ""}><span>${esc(tr(label))}</span></label>`
        ).join("")}</div></details>
      <section class="analytics-kpis" aria-label="Kennzahlen" data-statistics-section="overview">
        ${statTile('▤',format(total),'Bücher')}
        ${statTile('☆',format(rated),'Bewertet')}
        ${statTile('◉',percent+' %','Gelesen','Anteil am Gesamtbestand')}
        ${statTile('▤',average===null?'–':format(average),'Seiten (Ø)',`${format(pages.length)} Bücher mit Seitenzahl`)}
      </section>
      <div class="analytics-section statistics-period"><div class="read-period"><label>Jahr <select data-statistics-select id="readYear" ${years.length ? "" : "disabled"}>${yearOptions}</select></label>
        <label data-reading-period-field>Monat ab <select data-statistics-select id="readMonth" ${years.length ? "" : "disabled"}><option value="">Alle Monate</option>${monthOptions(month)}</select></label>
        <label data-reading-period-field>Monat bis <select data-statistics-select id="readEndMonth" ${month ? "" : "disabled"}><option value="">Einzelner Monat</option>${monthOptions(endMonth, month)}</select></label>
        <label data-reading-period-field>Tag <select data-statistics-select id="readDay" ${month && (!endMonth || endMonth===month) ? "" : "disabled"}><option value="">Alle Tage</option>${Array.from({length:month ? new Date(y,Number(month),0).getDate() : 0},(_,i)=>localizeHtml`<option value="${String(i+1).padStart(2,'0')}" ${day===String(i+1).padStart(2,'0')?'selected':''}>${i+1}</option>`).join('')}</select></label></div>
      </div>
      <section class="analytics-section" aria-labelledby="collectionTitle" data-statistics-section="collections"><h3 id="collectionTitle">Bücher pro Sammlung</h3>
        <div class="analytics-collection-body">
          <div class="analytics-donut" role="img" aria-label="Verteilung von ${format(total)} Büchern auf ${groups.length} Sammlungsgruppen" style="--donut-fill:${background}"><div class="analytics-donut-inner"><strong>${format(total)}</strong><span>Gesamt</span></div></div>
          <div class="analytics-legend">${segments.length?segments.map(part=>localizeHtml`<div class="analytics-legend-row"><span class="analytics-legend-label"><i style="background:${part.color}"></i><span title="${esc(part.name)}">${esc(part.name)}</span></span><strong>${format(part.n)} <small>(${Math.round(part.n/total*100)} %)</small></strong></div>`).join(''):markup('<p>Noch keine Bücher vorhanden.</p>')}</div>
        </div>
        ${groups.length>5?markup('<p class="analytics-footnote">Die fünf größten Sammlungsgruppen werden einzeln angezeigt; weitere sind unter „Sonstige“ zusammengefasst.</p>'):''}
      </section>
      <section class="analytics-section analytics-reading" aria-labelledby="readingTitle" data-statistics-section="reading"><h3 id="readingTitle">Leseverlauf</h3>
        <div class="read-comparison"><strong>${current} gelesen</strong><span>Vorjahr: ${previous} · ${current-previous>=0?'+':''}${current-previous} Bücher</span></div>
        <div class="read-bars" aria-label="Gelesene Bücher je Monat">${monthly.map((n,i)=>localizeHtml`<div class="read-bar"><span>${n}</span><div style="height:${Math.max(2,n/max*80)}px"></div><small>${i+1}</small></div>`).join('')}</div>
        <p class="analytics-footnote">${monthly.some(Boolean)?tr('Lesestärkster Monat: ')+new Date(y,best,1).toLocaleDateString(uiLocale(),{month:'long'})+' ('+monthly[best]+' Bücher).':tr('Für dieses Jahr sind noch keine abgeschlossenen Lesedaten erfasst.')} ${dates.length} Bücher insgesamt mit Lesedatum. Bücher ohne Lesedatum können nicht zeitlich zugeordnet werden.</p>
      </section>
    </div>`;
    box.querySelector('#analyticsBack').onclick=()=>{
      this.closeStatisticsPage();
      this.shadowRoot.querySelectorAll('.library-bottom-nav [data-view]').forEach(item=>{if(item.dataset.view==='home')item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');});
    };
    box.insertAdjacentHTML("beforeend", localizeHtml`<section class="analytics-section finished-books" data-statistics-section="finished">
      <h3>Gelesene Bücher im Zeitraum</h3>
      ${finished.length ? `<ul>${finished.map(book => {
        const series = [book.series, book.volume ? tr("Band") + " " + book.volume : ""].filter(Boolean).join(" · ");
        const finishedDate = new Date(book.read_at + "T00:00:00Z").toLocaleDateString(uiLocale(), {timeZone:"UTC"});
        return localizeHtml`<li><div class="finished-cover">${image(book) || markup('<span aria-hidden="true">▤</span>')}</div>
          <div><strong>${esc(book.title)}</strong><span>${esc(book.author)}</span>
          ${series ? `<span>${esc(series)}</span>` : ""}<time datetime="${esc(book.read_at)}">${esc(finishedDate)}</time></div></li>`;
      }).join("")}</ul>` : markup('<p class="muted">Keine abgeschlossenen Bücher in diesem Zeitraum.</p>')}
    </section>`);
    const trackerStats=document.createElement("section");
    trackerStats.className="analytics-section analytics-reading planner-statistics";
    trackerStats.textContent=tr("Lesetracker-Statistik wird geladen …");
    box.insertAdjacentHTML("beforeend", `<div data-statistics-section="spending">${purchaseStatistics(recordedBooks, this.purchaseData(), y, this.statisticsCurrency)}</div>`);
    box.append(trackerStats);
    void renderTrackerStatistics(this,trackerStats);
    this.bindReadingPeriod(box, () => this.renderReadStatistics());
    this.bindStatisticsSettings(box);
  }

  rollRandom() {
    // Respect the current search / location filters, but discard the previous roll.
    this.randomIds=null;
    const pool=this.visible().slice(), chosen=[];
    for(let i=0;i<this.randomCount && pool.length;i++){
      const weights=pool.map(book=>isRead(book)?1:4);
      let pick=Math.random()*weights.reduce((a,b)=>a+b,0), index=0;
      for(;index<weights.length-1;index++){pick-=weights[index];if(pick<0)break;}
      chosen.push(pool.splice(index,1)[0]);
    }
    this.randomIds=new Set(chosen.map(book=>book.id));
    this.renderList();
    this.$("list").scrollIntoView({behavior:"smooth",block:"start"});
  }
  showRandomOptions() {
    const dialog=this.modal("Zufallsauswahl",localizeHtml`<p class="muted">Die Zufallskachel zeigt ausgewählte Bücher unten in der Sammlung. Ungelesene Bücher werden bevorzugt.</p>
      <fieldset class="random-choice"><legend>Anzahl je Zufallsauswahl</legend><div class="random-choice-cards">${[1,5,10].map(n=>localizeHtml`<label class="random-choice-card"><input type="radio" name="randomCount" value="${n}" ${this.randomCount===n?"checked":""}><span>${n} ${n===1?tr("Buch"):tr("Bücher")}</span></label>`).join("")}</div></fieldset>
      <div class="editor-toolbar"><button type="button" id="randomApply" class="primary">Einstellung speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    dialog.querySelector("#randomApply").onclick=()=>{
      this.randomCount=Number(dialog.querySelector('[name="randomCount"]:checked')?.value||5);
      try {localStorage.setItem("private_library_random_count",String(this.randomCount));} catch {}
      dialog.close();this.renderList();
    };
    dialog.querySelector("[data-editor-close]").onclick=()=>dialog.requestClose();
  }
  toggleOptionsMenu() {
    const menu=this.$("optionsMenu");
    const open=menu.hidden;
    menu.hidden=!open;
    this.$("options").setAttribute("aria-expanded",String(open));
    if(open)menu.querySelector("button")?.focus();
  }
  closeOptionsMenu(){const menu=this.$("optionsMenu");if(menu){menu.hidden=true;this.$("options")?.setAttribute("aria-expanded","false");}}
  showMotionSettings() {
    const selected=this.motionMode;
    const dialog=this.modal("Animationen",localizeHtml`<p class="muted">Wähle, wie lebendig deine Bibliothek wirken soll. Die Bottom Bar bleibt in jeder Stufe an ihrem Platz. Die Systemeinstellung für reduzierte Bewegung hat Vorrang.</p>
      <div class="motion-settings-options" role="radiogroup" aria-label="Animationsstärke">
      ${[["off","Aus","Keine Animationen"],["subtle","Dezent","Sanfte Übergänge und Hover-Effekte"],["fantasy","Fantasy","Zusätzlich Glanz, Cover-Tiefe und Einblendungen"]].map(([value,title,desc])=>localizeHtml`<label><input type="radio" name="motionMode" value="${value}" ${selected===value?'checked':''}><span><strong>${tr(title)}</strong><small>${tr(desc)}</small></span></label>`).join("")}</div>
      <div class="editor-toolbar"><button type="button" class="primary" id="saveMotion">Animationen speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    dialog.dataset.kind="motion";
    dialog.querySelector("#saveMotion").onclick=()=>{
      const mode=dialog.querySelector('input[name="motionMode"]:checked')?.value || selected;
      if (!["off","subtle","fantasy"].includes(mode)) return;
      this.motionMode=mode;
      this.setAttribute("data-motion",mode);
      try{localStorage.setItem("private_library_motion_mode",mode);}catch{}
      dialog.close();
    };
  }

  showOptions() {
    const tiles=[
      ['visibility','eye','Feldsichtbarkeit','Angezeigte Felder und Reihenfolge konfigurieren'],
      ['general','settings','Allgemein','Standorte, Tags und Zufallsauswahl'],
      ['appearance','image','Darstellung (App)','Farbmodus, Akzentfarbe und Animationen'],
      ['scanner','image','Scanner & Cover','Kamera und Coveraufnahme konfigurieren'],
      ['statistics','chart','Statistik','Lesezeitraum, Darstellung und Auswertung'],
      ['data','layers','Daten & Sicherheit','Datenquellen, Import, Backup und Duplikate']
    ];
    const actions={
      visibility:[['fields','Sichtbare Editorfelder'],['details','Buchinformationen anpassen']],
      general:[['libraryTitle','Bibliotheksname'],['locations','Standorte & Tags'],['random','Zufallsauswahl'],['reminders','Kalendererinnerungen']],
      appearance:[['mobileColumns','Bücher pro Reihe (Smartphone)'],['mobileStats','Kennzahlenkarten pro Reihe (Smartphone)'],['theme','Farbmodus & Akzentfarbe'],['trackerDisplay','Lesetracker-Darstellung'],['motion','Animationen'],['details','Buchdetails konfigurieren']],
      scanner:[['camera','Kameraeinstellungen']],
      statistics:[['reading','Lesezeitraum']],
      data:[['sources','Datenquellen'],['transfer','Import & Backup'],['dupes','Duplikate prüfen']]
    };
    const dialog=this.modal(tr('Einstellungen'),localizeHtml`<div class="settings-hub">
      <div class="settings-categories">${tiles.map(([key,icon,title,desc])=>localizeHtml`<button type="button" data-settings-tab="${key}" aria-current="${key==='visibility'?'true':'false'}"><span class="settings-tile-icon">${uiIcon(icon,23)}</span><span><strong>${tr(title)}</strong><small>${tr(desc)}</small></span><span class="settings-arrow">›</span></button>`).join('')}</div>
      <section class="settings-hub-content" id="settingsHubContent"></section>
    </div><div class="editor-toolbar"><button class="primary" id="settingsSave" type="button">Einstellungen speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    dialog.dataset.kind='settings-hub';dialog.querySelector('[data-close]')?.remove();
    const content=dialog.querySelector('#settingsHubContent');
    let section='visibility', activeAction=null;
    let saved={};try{saved=JSON.parse(localStorage.getItem('private_library_editor_field_visibility')||'{}')}catch{}
    const prefs={...saved};
    let pendingLibraryTitle=this.libraryTitle;
    let pendingMobileGridColumns=this.mobileGridColumns;
    let pendingMobileStatColumns=this.mobileStatColumns;
    const renderFields=target=>{
      const all=['Untertitel','Reihe','Band','ISBN','Erscheinungsdatum','Seiten','Ausgabe','Standort','Tags','Bewertung'];
      target.innerHTML=localizeHtml`<p class="muted">Wähle die Felder, die bei der Buchbearbeitung eingeblendet werden.</p><div class="settings-checkbox-grid">${all.map(label=>localizeHtml`<label><input type="checkbox" data-visible-field="${esc(label)}" ${prefs[label]!==false?'checked':''}><span>${esc(tr(label))}</span></label>`).join('')}</div>`;
      target.querySelectorAll('[data-visible-field]').forEach(input=>input.onchange=()=>{prefs[input.dataset.visibleField]=input.checked;});
    };
    const invoke={
      locations:()=>this.showLocations(),random:()=>this.showRandomOptions(),reminders:()=>showReminderSettings(this),
      theme:()=>this.showThemeSettings(),trackerDisplay:()=>showTrackerDisplaySettings(this),motion:()=>this.showMotionSettings(),details:()=>this.showDetailSettings(),
      camera:()=>this.showCameraSettings(),reading:()=>this.showReadOptions(),
      sources:()=>this.showSettings(),transfer:()=>this.showTransfer(),dupes:()=>this.showDuplicates()
    };
    const expand=async(action,button,panel)=>{
      // Only one expanded subcategory at a time.
      if(activeAction===action){activeAction=null;panel.hidden=true;panel.replaceChildren();button.setAttribute('aria-expanded','false');return;}
      content.querySelectorAll('.settings-accordion-panel').forEach(el=>{el.hidden=true;el.replaceChildren();});
      content.querySelectorAll('[data-settings-action]').forEach(el=>el.setAttribute('aria-expanded','false'));
      activeAction=action;panel.hidden=false;this._settingsActivePanel=panel;button.setAttribute('aria-expanded','true');
      if(action==='fields'){renderFields(panel);return;}
      if(action==='libraryTitle'){
        panel.innerHTML=localizeHtml`<label>Bibliotheksname<input id="libraryTitleInput" type="text" maxlength="60" value="${esc(pendingLibraryTitle)}" placeholder="Meine Bibliothek"></label><p class="muted">Gilt für dein Home-Assistant-Konto auf allen Geräten.</p>`;
        const input=panel.querySelector('input');input.oninput=()=>{pendingLibraryTitle=input.value;};input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};return;
      }
      if(action==='mobileStats'){
        panel.innerHTML=localizeHtml`<p class="muted">Wie viele Kennzahlenkarten sollen in der Smartphone-Ansicht pro Reihe erscheinen? Tablet und Desktop bleiben unverändert.</p><div class="mobile-columns-options" role="radiogroup" aria-label="Kennzahlenkarten pro Reihe auf Smartphones">${[2,3,4].map(n=>localizeHtml`<label><input type="radio" name="mobileStatColumns" value="${n}" ${pendingMobileStatColumns===n?'checked':''}><span>${n} Karten</span></label>`).join('')}</div><p class="muted">Bei vier Karten werden Symbole und Beschriftungen kompakter. Zum Übernehmen unten „Einstellungen speichern“ wählen.</p>`;
        panel.querySelectorAll('input[name="mobileStatColumns"]').forEach(input=>input.onchange=()=>{pendingMobileStatColumns=Number(input.value);});
        return;
      }
      if(action==='mobileColumns'){
        panel.innerHTML=localizeHtml`<p class="muted">Wie viele Cover sollen auf Smartphones nebeneinander angezeigt werden? Die Listenansicht sowie Tablet und Desktop bleiben unverändert.</p><div class="mobile-columns-options" role="radiogroup" aria-label="Bücher pro Reihe auf Smartphones">${[2,3,4].map(n=>localizeHtml`<label><input type="radio" name="mobileGridColumns" value="${n}" ${pendingMobileGridColumns===n?'checked':''}><span>${n} Cover</span></label>`).join('')}</div><p class="muted">Empfehlung: 3 Cover. Bei 4 Covern werden Zusatzinformationen unter den Bildern ausgeblendet. Zum Übernehmen unten „Einstellungen speichern“ wählen.</p>`;
        panel.querySelectorAll('input[name="mobileGridColumns"]').forEach(input=>input.onchange=()=>{pendingMobileGridColumns=Number(input.value);});
        return;
      }
      panel.innerHTML=markup('<p class="muted" role="status">Einstellungen werden geladen …</p>');
      try{
        this._settingsEmbedTarget=panel;
        const result=invoke[action]?.();
        if(result && typeof result.then==='function')await result;
        if(!panel.querySelector('.settings-embedded')){
          panel.innerHTML=markup('<p class="muted">Für diesen Bereich sind derzeit keine Optionen verfügbar.</p>');
        }
      }catch(error){panel.innerHTML=localizeHtml`<p class="settings-inline-error" role="alert">${esc(errorMessage(error))}</p>`;}
      finally{this._settingsEmbedTarget=null;}
    };
    const choose=key=>{
      section=key;activeAction=null;this._settingsActivePanel=null;
      dialog.querySelectorAll('[data-settings-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.settingsTab===key)));
      content.innerHTML=localizeHtml`<h3>${esc(tr(tiles.find(t=>t[0]===key)?.[2]||'Einstellungen'))}</h3><div class="settings-action-list">${(actions[key]||[]).map(([action,label])=>localizeHtml`<div class="settings-accordion-item"><button type="button" data-settings-action="${action}" aria-expanded="false">${esc(label)} <span class="settings-accordion-chevron">›</span></button><div class="settings-accordion-panel" hidden></div></div>`).join('')}</div>`;
      content.querySelectorAll('[data-settings-action]').forEach(button=>button.onclick=()=>{
        const panel=button.nextElementSibling;
        expand(button.dataset.settingsAction,button,panel);
      });
    };
    dialog.querySelectorAll('[data-settings-tab]').forEach(button=>button.onclick=()=>choose(button.dataset.settingsTab));
    choose('visibility');
    dialog.querySelector('#settingsSave').onclick=async()=>{
      const saveButton=dialog.querySelector('#settingsSave');
      const name=pendingLibraryTitle.trim()||'Meine Bibliothek';
      if(name!==this.libraryTitle){
        saveButton.disabled=true;
        try{const result=await this.request('POST','/user-theme',{library_title:name});this.applyLibraryTitle(result.library_title);}
        catch(error){this.showError(tr('Bibliotheksname konnte nicht gespeichert werden: ')+errorMessage(error));return;}
        finally{saveButton.disabled=false;}
      }
      try{
        localStorage.setItem('private_library_editor_field_visibility',JSON.stringify(prefs));
        localStorage.setItem('private_library_mobile_grid_columns',String(pendingMobileGridColumns));
        localStorage.setItem('private_library_mobile_stat_columns',String(pendingMobileStatColumns));
      } catch(error){this.showError('Anzeigeeinstellungen konnten nicht gespeichert werden: '+errorMessage(error));return;}
      this.editorVisibility={...prefs};
      this.mobileGridColumns=pendingMobileGridColumns;
      this.mobileStatColumns=pendingMobileStatColumns;
      this.setAttribute("data-mobile-stat-columns",String(this.mobileStatColumns));
      this.setAttribute('data-mobile-columns',String(this.mobileGridColumns));
      dialog.close();this.say(tr('Einstellungen gespeichert.'));
    };
    dialog.querySelector('[data-editor-close]').onclick=()=>dialog.requestClose();
    dialog.addEventListener('close',()=>{this._settingsEmbedTarget=null;this._settingsActivePanel=null;},{once:true});
  }

  // WCAG contrast calculation; only the accent is personalized. Warning/error colors stay semantic.
  static colorChannels(hex) {
    return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  }
  static contrast(a,b) {
    const luminance=hex=>{
      const v=PrivateLibrary.colorChannels(hex).map(c=>{const s=c/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
      return .2126*v[0]+.7152*v[1]+.0722*v[2];
    };
    const x=luminance(a),y=luminance(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  static safeAccent(requested, dark=false) {
    if(!/^#[0-9a-f]{6}$/i.test(requested||""))requested="#16746a";
    // On both modes buttons use white text; dark mode gets a brighter foreground accent separately.
    let rgb=PrivateLibrary.colorChannels(requested);
    let accent=requested.toLowerCase();
    for(let i=0;i<60 && PrivateLibrary.contrast(accent,"#ffffff")<4.5;i++){
      rgb=rgb.map(v=>Math.max(0,Math.round(v*.92)));
      accent="#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join("");
    }
    return accent;
  }
  applyAccent(color) {
    if(!/^#[0-9a-f]{6}$/i.test(color||""))color="#16746a";
    const buttonAccent=color.toLowerCase();
    const dark=this.hasAttribute("data-dark");
    const rgb=PrivateLibrary.colorChannels(buttonAccent);
    const soft=dark?`rgba(${rgb.join(",")},.24)`:`rgba(${rgb.join(",")},.13)`;
    const readable=PrivateLibrary.contrast(buttonAccent,"#ffffff")>=4.5?"#ffffff":"#151c20";
    let textAccent=buttonAccent;
    const surface=dark?"#21272c":"#ffffff";
    // Distinguish foreground contrast (links, icons) from actual accent background.
    let channels=[...rgb];
    for(let i=0;i<65 && PrivateLibrary.contrast(textAccent,surface)<4.5;i++){
      channels=channels.map(v=>dark?Math.min(255,Math.round(v+(255-v)*.08)):Math.max(0,Math.round(v*.92)));
      textAccent="#"+channels.map(v=>v.toString(16).padStart(2,"0")).join("");
    }
    this.style.setProperty("--user-accent-text",textAccent);
    this.style.setProperty("--user-accent",buttonAccent);
    this.style.setProperty("--user-accent-soft",soft);
    this.style.setProperty("--user-focus",textAccent);
    this.style.setProperty("--user-accent-contrast",readable);
    this.themeAccent=buttonAccent;
  }
  applyLibraryTitle(name) {
    this.libraryTitle=typeof name==='string' && name.trim()?name.trim():tr('Meine Bibliothek');
    this.$("libraryTitle").textContent=this.libraryTitle;
  }
  async loadUserTheme() {
    const uid=this.api?.user?.id;
    if(!uid)return;
    const result=await this.request("GET","/user-theme");
    // Do not apply an asynchronous response from the previous logged-in user.
    if(this.api?.user?.id!==uid)return;
    this.themeMode = ["system","light","dark"].includes(result.mode) ? result.mode : "system";
    this.toggleAttribute("data-dark", this.themeMode === "dark" || (this.themeMode === "system" && Boolean(this.api?.themes?.darkMode)));
    this.applyAccent(result.accent || "#16746a");
    this.applyLibraryTitle(result.library_title);
  }
  showThemeSettings() {
    const presets=[["#16746a","Smaragd"],["#285fbb","Ozean"],["#7850aa","Amethyst"],["#ae611b","Bernstein"],["#a74668","Rosenholz"]];
    const previous=this.themeAccent;
    const initial=presets.some(([hex])=>hex===previous)?previous:"custom";
    const currentMode=this.themeMode;
    const dialog=this.modal("Farben & Themes",localizeHtml`<p class="dialog-intro">Wähle deine persönliche Akzentfarbe und den Anzeigemodus. Die Einstellungen gelten für dein Home-Assistant-Konto auf allen Geräten.</p>
      <fieldset class="theme-palette"><legend>Akzentfarbe</legend>${[...presets,[previous,"Eigene Farbe"]].map(([hex,name],index)=>localizeHtml`<label class="theme-swatch"><input type="radio" name="themeChoice" value="${index===5?"custom":hex}" ${initial===(index===5?"custom":hex)?"checked":""}><span class="theme-dot" style="--swatch:${hex}"></span><span class="theme-swatch-name">${name}</span><span class="theme-swatch-check" aria-hidden="true">✓</span></label>`).join("")}</fieldset>
      <label class="theme-custom-label">Eigene Farbe <input type="color" id="themeCustom" value="${esc(previous)}"></label>
      <div class="theme-mode-group"><span class="theme-mode-label">Darstellung</span><div class="theme-mode-toggle" role="radiogroup" aria-label="Darstellung">${[["system","System"],["light","Hell"],["dark","Dunkel"]].map(([key,label])=>localizeHtml`<label class="theme-mode-option"><input name="themeMode" type="radio" value="${key}" ${key===currentMode?"checked":""}><span>${tr(label)}</span></label>`).join("")}</div></div>
      <div class="theme-preview" aria-label="Theme-Vorschau"><div class="theme-preview-head"><div><strong>Meine Bibliothek</strong><small>Deine persönliche Sammlung</small></div><span class="theme-preview-symbol" aria-hidden="true">▤</span></div><nav class="theme-preview-tabs" aria-label="Vorschau-Navigation"><span class="is-active">Bücher</span><span>Sammlungen</span><span>Statistik</span></nav><div class="theme-preview-shelf" aria-label="Beispielhafte Bücherregal-Vorschau"><div class="theme-preview-book-card theme-book-a"><span>17</span><small>Rose Snow</small></div><div class="theme-preview-book-card theme-book-b"><span>The<br>Strength<br>of the Few</span></div><div class="theme-preview-book-card theme-book-c"><span>Fantasy</span></div><div class="theme-preview-book-card theme-book-d"><span>Library</span></div></div></div>
      <p class="theme-hint muted">Warnungen und Fehler bleiben unabhängig von der Akzentfarbe erkennbar.</p>
      <div class="editor-toolbar dialog-actions"><button id="themeSave" class="primary" type="button">Theme speichern</button><button data-editor-close type="button">Abbrechen</button></div>`);
    dialog.dataset.kind="theme";
    const colorInput=dialog.querySelector("#themeCustom");
    const getColor=()=>{const choice=dialog.querySelector('[name="themeChoice"]:checked')?.value||previous;return choice==="custom"?colorInput.value:choice;};
    const getMode=()=>dialog.querySelector('[name="themeMode"]:checked')?.value||"system";
    const update=()=>{
      const selected=getColor();
      const readable=PrivateLibrary.contrast(selected,"#ffffff")>=4.5?"#ffffff":"#151c20";
      const preview=dialog.querySelector(".theme-preview");
      preview.style.setProperty("--preview-accent",selected);
      dialog.style.setProperty("--theme-selected-accent",selected);
      dialog.style.setProperty("--theme-selected-on-accent",readable);
      preview.style.setProperty("--preview-on-accent",readable);
      dialog.querySelector(".theme-demo-save")?.style.setProperty("background-color",selected,"important");
      dialog.querySelector(".theme-demo-save")?.style.setProperty("color",readable,"important");
      dialog.querySelector(".theme-preview-symbol")?.style.setProperty("background-color",selected,"important");
      dialog.querySelector(".theme-preview-symbol")?.style.setProperty("color",readable,"important");
      dialog.querySelector("#themeSave")?.style.setProperty("background-color",selected);
      dialog.querySelector("#themeSave")?.style.setProperty("border-color",selected);
      dialog.querySelector("#themeSave")?.style.setProperty("color",readable);
      preview.classList.toggle("theme-preview-dark",getMode()==="dark" || (getMode()==="system" && this.hasAttribute("data-dark")));
      dialog.querySelectorAll(".theme-swatch").forEach(label=>{if(label.querySelector('input').value==="custom")label.style.setProperty("--swatch",colorInput.value);});
    };
    dialog.querySelectorAll('[name="themeChoice"],[name="themeMode"]').forEach(r=>r.onchange=update);
    colorInput.oninput=()=>{dialog.querySelector('[name="themeChoice"][value="custom"]').checked=true;update();};
    update();
    dialog.querySelector("#themeSave").onclick=()=>this.run(async()=>{
      const result=await this.request("POST","/user-theme",{accent:getColor(),mode:getMode()});
      this.themeMode=result.mode||"system";
      this.toggleAttribute("data-dark",this.themeMode==="dark"||(this.themeMode==="system"&&Boolean(this.api?.themes?.darkMode)));
      this.applyAccent(result.accent);
      dialog.close();this.say(tr("Dein persönliches Theme wurde gespeichert."));
    },dialog.querySelector("[data-error]"));
    dialog.querySelector("[data-editor-close]").onclick=()=>dialog.requestClose();
  }

  showReadOptions() {
    const dialog=this.modal("Lesezeitraum",localizeHtml`<p class="muted">Der Lesestatus wird bei jedem Buch gepflegt. Für abgeschlossene Bücher kann „Gelesen am“ gespeichert werden. Optional ist zusätzlich ein Startdatum möglich.</p><label class="read-range-setting"><input type="checkbox" id="readRangeToggle" ${this.readRangeEnabled?"checked":""}> Startdatum („Lesen begonnen am“) zusätzlich anzeigen</label><div class="editor-toolbar"><button type="button" class="primary" id="readRangeSave">Speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    dialog.querySelector("#readRangeSave").onclick=()=>{this.readRangeEnabled=dialog.querySelector("#readRangeToggle").checked;try{localStorage.setItem("private_library_read_range",String(this.readRangeEnabled));}catch{}dialog.close();this.say(tr("Lesezeitraum-Einstellung gespeichert."));};
    dialog.querySelector("[data-editor-close]").onclick=()=>dialog.requestClose();
  }

  showLocations() {
    const dialog=this.modal("Standorte & Tags",localizeHtml`<p class="muted">Vorhandene Standorte aus der Bibliothek stehen als Vorschlag bereit. Eigene Vorgaben mit <strong>Hinzufügen</strong> übernehmen und danach <strong>Vorlagen speichern</strong> wählen.</p>
      <form class="settings-form" id="locationSettings">${[["room","Zimmer"],["bookcase","Regal"],["shelf","Fach"],["tags","Tag"]].map(([key,label])=>localizeHtml`<div class="preset-section"><label for="preset-input-${key}">${label} hinzufügen</label><div class="preset-entry"><input id="preset-input-${key}" name="${key}" placeholder="Neue Vorgabe, z. B. ${key==="room"?"Lesezimmer":key==="bookcase"?"Regal 4":key==="shelf"?"3":"Signiert"}"><button type="button" data-add-preset="${key}" class="primary" aria-label="${label} hinzufügen">＋ Hinzufügen</button></div><div id="preset-${key}" class="preset-chips"></div></div>`).join("")}
      <div class="dialog-actions editor-toolbar"><button type="submit" class="primary">Vorlagen speichern</button><button type="button" id="presetCancel">Abbrechen</button></div></form>`);
    dialog.dataset.kind="locations";
    const form=dialog.querySelector("#locationSettings");
    const presets=Object.fromEntries(["room","bookcase","shelf","tags"].map(key=>[key,[...(this.locationPresets[key]||[])]]));
    const addValue=key=>{const input=dialog.querySelector("#preset-input-"+key);const value=input.value.trim();if(!value)return;
      if(!presets[key].some(v=>norm(v)===norm(value)))presets[key].push(value);
      input.value="";paint();input.focus();};
    const paint=()=>{for(const key of Object.keys(presets)){
      const node=dialog.querySelector("#preset-"+key);node.replaceChildren();
      const seen=new Map();
      for(const book of this.state?.books||[]){for(const value of key==="tags"?tags(book.tags):[String(book[key]||"").trim()])if(value)seen.set(norm(value),value);}
      for(const value of presets[key])seen.set(norm(value),value);
      const values=[...seen.values()].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
      if(!values.length){const empty=document.createElement("p");empty.className="muted";empty.textContent=tr("Noch keine Werte vorhanden.");node.append(empty);}
      for(const value of values){
        const explicit=presets[key].some(v=>norm(v)===norm(value));
        const chip=document.createElement("button");chip.type="button";chip.className="preset-chip";
        chip.textContent=value+(explicit?" ×":" · aus Bibliothek");
        chip.title=explicit?tr("Gespeicherte Vorgabe entfernen"):tr("Als feste Vorlage übernehmen");
        chip.onclick=()=>{if(explicit)presets[key]=presets[key].filter(v=>norm(v)!==norm(value));else presets[key].push(value);paint();};
        node.append(chip);
      }
    }};
    paint();
    for(const key of Object.keys(presets)){
      dialog.querySelector(`[data-add-preset="${key}"]`).onclick=()=>addValue(key);
      dialog.querySelector("#preset-input-"+key).onkeydown=event=>{if(event.key==="Enter"){event.preventDefault();event.stopPropagation();addValue(key);}};
    }
    dialog.querySelector("#presetCancel").onclick=()=>dialog.requestClose();
    form.onsubmit=event=>{event.preventDefault();this.run(async()=>{
      for(const key of Object.keys(presets)){const value=form.elements[key].value.trim();if(value && !presets[key].some(v=>norm(v)===norm(value)))presets[key].push(value);}
      const result=await this.request("POST","/location-presets",presets);
      this.locationPresets=result;dialog.close();this.renderList();this.say(tr("Standortvorlagen gespeichert."));
    },dialog.querySelector("[data-error]"));};
  }

  showGrowingLibrary() {
    const realCount=this.inventoryBooks().length;
    const dialog=this.modal(tr("Meine wachsende Bibliothek"), localizeHtml`<div class="growth-intro"><p>Mit jedem Meilenstein wächst dein magisches Bücherzimmer. Die Vorschau verändert <strong>keine</strong> Einträge.</p><span class="growth-live-count">Aktueller Bestand: <strong>${realCount.toLocaleString(uiLocale())}</strong> Bücher</span></div><div id="growthStage" class="growth-stage"></div><div class="growth-explore"><p>Ausbaustufen ansehen</p><div class="growth-milestones" role="group" aria-label="Meilenstein-Vorschau">${libraryMilestones.map(n=>localizeHtml`<button type="button" data-growth-preview="${n}" aria-label="${n} Bücher anzeigen">${n.toLocaleString(uiLocale())}</button>`).join("")}</div><button type="button" id="growthReal" class="growth-reset">↺ Deinen aktuellen Stand anzeigen</button></div>`);
    dialog.dataset.kind="growing-library";
    const paint=(count)=>{
      const stage=libraryStage(count);
      const next=libraryMilestones.find(n=>n>count);
      const previous=libraryMilestones[stage-1]||0;
      const fraction=next?Math.max(0,Math.min(100,((count-previous)/(next-previous))*100)):100;
      const label=stage?libraryLevels[stage-1]:"Der leere Raum";
      const target=dialog.querySelector("#growthStage");
      target.innerHTML=localizeHtml`<div class="growth-stage-heading"><span class="growth-stage-label">Stufe ${stage} von 9 · ${esc(label)}</span><strong>${count.toLocaleString(uiLocale())} Bücher</strong></div><div class="growth-room-illustrated">${libraryBookshelf(count,true,this.motionMode)}</div><div class="growth-progress-label">${next?`Nächster Ausbau bei ${next.toLocaleString(uiLocale())} Büchern`:tr('Alle Meilensteine erreicht')}</div><div class="growth-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(fraction)}" aria-label="Fortschritt zum nächsten Ausbau"><span style="width:${fraction}%"></span></div>`;
      dialog.querySelectorAll("[data-growth-preview]").forEach(button=>{button.setAttribute("aria-pressed",String(Number(button.dataset.growthPreview)===count));});
    };
    dialog.querySelectorAll("[data-growth-preview]").forEach(button=>button.onclick=()=>paint(Number(button.dataset.growthPreview)));
    dialog.querySelector("#growthReal").onclick=()=>paint(this.inventoryBooks().length);
    paint(realCount);
  }

  // Update selection without rebuilding 801 book cards or replaying transitions.
  updateSelectionState() {
    const list=this.$("list");
    if (!list) return;
    for (const card of list.querySelectorAll(".book-tile")) {
      const input=card.querySelector(".select-check input");
      if(input?.dataset.bookId) input.checked=this.selected.has(input.dataset.bookId);
    }
    this.$("bulk").textContent=`Auswahl bearbeiten (${this.selected.size})`;
    this.$("bulk").disabled=!this.selected.size;
  }

  renderDashboardCards(inventory = this.inventoryBooks()) {
    const loading = !this.state;
    const total = inventory.length;
    const rated = inventory.filter(b => Number(b.rating)>0).length;
    const special = inventory.filter(b => /fairyloot|smut|special|exclusive|locked library|page & wick|everheart/i.test([b.collection,b.edition].join(" "))).length;
    const read = inventory.filter(b => ["gelesen","completed","finished","read","abgeschlossen"].includes(norm(b.status))).length;
    const unread=inventory.filter(isUnread).length;
    const reading=inventory.filter(isReading).length;
    const thisYear=this.nonWishlistBooks().filter(b=>isRead(b)&&String(b.read_at||"").startsWith(String(new Date().getFullYear())+"-")).length;
    const counts = this.purchaseCardCounts(this.purchaseData());
    const purchaseView = (kind, initialGroup) => showPurchases(this, kind, initialGroup);
    const stats = [
      {value:total, label:"Bücher", icon:"layers", filter:""},
      {value:rated, label:"Bewertet", icon:"star", filter:"rated"},
      {value:special, label:"Sonderausgaben", icon:"star", filter:"special"},
      {value:read, label:"Gelesen", icon:"check", filter:"read"},
      {value:unread, label:"Ungelesen", icon:"circle", filter:"unread"},
      {value:reading, label:"Lese ich", icon:"books", filter:"reading"},
      {value:thisYear, label:"Dieses Jahr gelesen", icon:"clock", open:() => this.showStatisticsDialog()},
      {value:this.randomCount, label:"Zufall", icon:"dice", open:() => this.rollRandom()},
      {value:counts["Buch-Abos"], label:"Buch-Abos", icon:"box",
        open:() => purchaseView("subscriptions")},
      {value:counts["Vorbestellungen"], label:"Vorbestellungen", icon:"package", open:() => purchaseView("orders")},
      {value:counts["Wartelisten"], label:"Wartelisten", icon:"clock",
        open:() => purchaseView("subscriptions", "waiting")},
      {value:counts["Wunschliste"],label:"Wunschliste",icon:"star",
        open:() => showWishlist(this)},
    ];
    const cards = stats.sort((a,b) => this.statsOrder.indexOf(a.label) - this.statsOrder.indexOf(b.label));
    const visibleCards = this.statsEditing ? cards : cards.filter(({label}) => this.statsVisible[label] !== false);
    const active = ({filter}) => filter === this.filter;
    const pressed = card => this.statsEditing ? this.statsVisible[card.label] !== false : active(card);
    const hasPressed = ({filter}) => this.statsEditing || filter !== undefined;
    const statArea = this.$("stats");
    statArea.classList.toggle("stats-is-editing", this.statsEditing);
    statArea.style.setProperty("--stat-desktop-columns", Math.max(1,
      visibleCards.length > 8 ? Math.ceil(visibleCards.length / 2) : visibleCards.length));
    this.$("editStats").textContent = this.statsEditing ? tr("✓ Fertig") : tr("⚙ Karten anpassen");
    this.$("editStats").setAttribute("aria-pressed", String(this.statsEditing));
    const existing = [...statArea.querySelectorAll(".stat[data-stat-name]")];
    const sameCards = !this.statsEditing && !statArea.querySelector(".stat-checkbox") &&
      existing.length === visibleCards.length && existing.every((node, index) => node.dataset.statName === visibleCards[index].label);
    if (sameCards) {
      visibleCards.forEach((card, index) => {
        const node = existing[index];
        const number = node.querySelector(".stat-number");
        if (number) number.textContent = loading ? "–" : card.value;
        node.classList.toggle("active", active(card));
        if (hasPressed(card)) node.querySelector(".stat-hit").setAttribute("aria-pressed", String(pressed(card)));
      });
    } else {
      statArea.innerHTML = visibleCards.map(card => {
        const {value, label, icon, filter} = card;
        const translated = esc(tr(label));
        return localizeHtml`<div class="stat stat-action ${active(card)?"active":""} ${this.statsVisible[label]===false?"stat-disabled":""}" data-stat-name="${esc(label)}" data-stat-filter="${filter ?? ""}" role="group" aria-label="${translated}">
          ${this.statsEditing ? localizeHtml`<span class="stat-checkbox" aria-hidden="true"><span class="stat-visibility-indicator">${pressed(card)?"✓":""}</span></span>` : ""}
          <button class="stat-hit" type="button" ${hasPressed(card) ? `aria-pressed="${pressed(card)}"` : ""}>
            <span class="stat-icon" aria-hidden="true">${uiIcon(icon)}</span>
            ${value === undefined ? "" : `<span class="stat-number">${loading ? "–" : value}</span>`}<span class="stat-label">${translated}</span>
          </button></div>`;
      }).join("");
      this.bindStatsEditing();
      statArea.dataset.rendered = "true";
    }
    if (!this.statsEditing) {
      statArea.querySelectorAll(".stat-hit").forEach((button, index) => {
        const {open, filter} = visibleCards[index];
        button.disabled = loading;
        button.onclick = open || (() => {
          this.randomIds = null;
          this.filter = filter;
          this.$("filter").value = filter;
          this.renderList();
        });
      });
    }
  }

  renderList() {
    if (!this.state) return;
    const books = this.visible();
    const inventory = this.inventoryBooks();
    const total = inventory.length;
    this.renderDashboardCards(inventory);
    this.renderReadStatistics();
    this.renderLocationFilters();
    const countLabel = uiLocale() === "de-DE" ? `${books.length} von ${total} Büchern` : `${books.length} of ${total} books`;
    this.$("count").textContent = (this.filter === "disposed"
      ? `${books.length} · ${tr("Verkauft oder verschenkt")}`
      : countLabel) + (this.randomIds ? " · " + tr("Zufallsauswahl (ungelesen bevorzugt)") : "");
    const filterTotal=[this.query,this.searchField,this.filter,...Object.values(this.locationFilter),this.formatFilter].filter(Boolean).length;
    this.$("filterCount").textContent=filterTotal?`(${filterTotal})`:"";
    const filterLabels=[];
    if(this.query)filterLabels.push(`Suche: ${this.query}`);
    
    if(this.filter)filterLabels.push(this.$("filter").selectedOptions[0]?.textContent||this.filter);
    for(const [key,label] of [["room","Zimmer"],["bookcase","Regal"],["shelf","Fach"]]){
      if(this.locationFilter[key])filterLabels.push(`${label}: ${this.locationFilter[key]}`);
    }
    if(this.formatFilter)filterLabels.push(`Format: ${this.formatFilter}`);
    this.$("activeFilters").textContent=filterLabels.length?filterLabels.join(" · "):tr("Keine aktiv");
    const sorts={title:"Titel",author:"Autor",series:"Reihe",rating:"Bewertung",created_at:"Zuletzt hinzugefügt",published:"Erscheinungsdatum",collection:"Sammlung",work:"Werk"};
    const alpha=["title","author","series","collection","work"].includes(this.sort);
    const directionLabel=alpha?(this.sortDirection==="asc"?"A–Z":"Z–A"):(this.sortDirection==="asc"?"Aufsteigend":"Absteigend");
    this.$("activeSort").textContent=`${tr(sorts[this.sort]||this.sort)} · ${directionLabel}`;
    this.$("sort").value=this.sort;
    this.$("sortAscText").textContent=alpha?"A–Z":"Aufsteigend";
    this.$("sortDescText").textContent=alpha?"Z–A":"Absteigend";
    for(const radio of this.shadowRoot.querySelectorAll('input[name="sortDirection"]'))radio.checked=radio.value===this.sortDirection;
    this.$("toggleBookSelection").textContent = this.booksSelectionMode ? "✓ Fertig" : tr("☑ Bücher auswählen");
    this.$("toggleBookSelection").setAttribute("aria-pressed",String(this.booksSelectionMode));
    this.shadowRoot.querySelector(".selection-controls").hidden = !this.booksSelectionMode;
    this.$("bulk").textContent = `Auswahl bearbeiten (${this.selected.size})`;
    this.$("bulk").disabled = !this.selected.size;
    this.$("dupes").textContent = `Duplikate (${duplicatePairs(this.state.books,this.state.ignored).length})`;
    this.$("gridView").setAttribute("aria-pressed",String(this.layout==="grid"));
    this.$("listView").setAttribute("aria-pressed",String(this.layout==="list"));
    this.$("mobileGridView").setAttribute("aria-pressed",String(this.layout==="grid"));
    this.$("mobileListView").setAttribute("aria-pressed",String(this.layout==="list"));
    const viewLabel = [tr("Ansicht wechseln"),tr(bookViews[this.layout])].join(" · ");
    this.$("cycleBookView").title = viewLabel;
    this.$("cycleBookView").setAttribute("aria-label",viewLabel);
    this.setAttribute("data-mobile-columns",String(this.mobileGridColumns));
    this.setAttribute("data-mobile-stat-columns",String(this.mobileStatColumns));
    const list = this.$("list");
    const shelf = ["shelf","spine","edge"].includes(this.layout);
    const shelfMode = this.layout === "shelf" ? "cover" : this.layout;
    list.className = (shelf ? "alternative-shelf" : this.layout === "grid" ? "cover-grid" : "book-list") + (this.booksSelectionMode ? " books-selecting" : "");
    this.stopShelfRendering?.();
    list.replaceChildren();
    if (!books.length) {list.innerHTML = markup('<p class="empty">Hier sind noch keine passenden Bücher. Passe deine Suche oder Filter an.</p>');return;}
    const purchaseData = this.purchaseData();
    let group;
    const appendBook = (target, book) => {
      const work = workKey(book);
      if (!shelf && this.sort === "work" && group !== work) {
        group = work;
        const heading = document.createElement("h3");heading.className="group-title";heading.textContent=work;list.append(heading);
      }
      const card = document.createElement("article");card.className="book-tile";
      card.classList.toggle("books-selecting",this.booksSelectionMode);
      const source = purchaseSourceLabel(purchaseData, book.purchase_source);
      card.innerHTML = localizeHtml`<label class="select-check"><input type="checkbox" data-book-id="${esc(book.id)}" aria-label="${esc(book.title)} auswählen" ${this.selected.has(book.id)?"checked":""}></label>
        <button class="book-cover" aria-label="${esc(book.title)} ansehen">${shelf && shelfMode !== "cover" ? "" : image(book) || markup('<span class="cover-placeholder">▤<small>Kein Cover</small></span>')}</button>
        ${shelf && shelfMode !== "cover" ? "" : localizeHtml`<div class="book-meta"><button class="book-title">${esc(book.title)}</button><p>${esc(book.author || "Unbekannte Autor:in")}</p>
        ${[book.series, book.volume !== undefined && book.volume !== null && String(book.volume).trim() !== "" ? `Band ${book.volume}` : ""].filter(value => String(value || "").trim()).length ? localizeHtml`<div class="book-series-line">${[book.series, book.volume !== undefined && book.volume !== null && String(book.volume).trim() !== "" ? `Band ${book.volume}` : ""].filter(value => String(value || "").trim()).map(esc).join(" · ")}</div>` : ""}
        <div class="book-extras">${book.collection ? localizeHtml`<span class="collection-pill">${esc(book.collection)}</span>` : ""}${book.room ? localizeHtml`<span class="location-tag">⌖ ${esc(book.room)}</span>` : ""}</div>
        ${stars(book.rating)}${source ? `<small class="book-purchase-source">${esc(source)}</small>` : ""}</div>
        <dl class="list-location" aria-label="Standort"><div><dt>Zimmer</dt><dd>${esc(book.room || "–")}</dd></div><div><dt>Regal</dt><dd>${esc(book.bookcase || "–")}</dd></div><div><dt>Fach</dt><dd>${esc(book.shelf || "–")}</dd></div></dl>`}`;
      if (shelf && shelfMode !== "cover") {
        const face = shelfFace(book, shelfMode, image);
        face.querySelector("img")?.addEventListener("error", event => event.target.remove(), {once:true});
        card.querySelector(".book-cover").replaceChildren(face);
      }
      const activateBook = () => {
        if (this.booksSelectionMode) {
          if (this.selected.has(book.id)) this.selected.delete(book.id); else this.selected.add(book.id);
          this.updateSelectionState();
        } else this.showDetail(book.id);
      };
      card.tabIndex=0;
      card.setAttribute("role","button");
      card.setAttribute("aria-label",`${book.title} öffnen`);
      card.addEventListener("pointerdown",()=>{card.dataset.pointerFocus="";});
      card.addEventListener("click",event=>{
        if(event.target.closest(".select-check"))return;
        if(event.detail)card.dataset.pointerFocus="";
        activateBook();
      });
      card.addEventListener("keydown",event=>{
        delete card.dataset.pointerFocus;
        if(event.target!==card)return;
        if(event.key==="Enter"||event.key===" "){event.preventDefault();activateBook();}
      });
      card.querySelector("input").onchange = event => {if(event.target.checked)this.selected.add(book.id);else this.selected.delete(book.id);this.updateSelectionState();};
      target.append(card);
    };
    if (shelf) {
      this.renderShelfRows(list, [...shelfGroups(books)].flatMap(entry => entry.books), shelfMode, appendBook);
    } else {
      books.forEach(book => appendBook(list, book));
    }
  }

  renderShelfRows(list, books, face, appendBook) {
    let columns = 0;
    let offset = 0;
    let frame;
    const loading = document.createElement("p");
    loading.className = "shelf-loading";
    loading.setAttribute("role","status");
    loading.textContent = tr("Lade Bücher …");

    const appendRows = () => {
      const fragment = document.createDocumentFragment();
      const batchEnd = Math.min(books.length, offset + columns * Math.max(1, Math.floor(72 / columns)));
      while (offset < batchEnd) {
        const row = document.createElement("section");
        row.className = "shelf-row";
        row.dataset.face = face;
        const end = Math.min(books.length, offset + columns);
        for (; offset < end; offset++) appendBook(row, books[offset]);
        fragment.append(row);
      }
      list.insertBefore(fragment, loading);
      if (offset < books.length) frame = requestAnimationFrame(appendRows);
      else {
        loading.remove();
        list.removeAttribute("aria-busy");
      }
    };
    const layout = () => {
      const width = face === "cover" ? 118 : Math.max(54, Math.min(76, window.innerWidth * 0.12));
      const next = Math.max(1, Math.floor((list.clientWidth - 4) / (width + 4)));
      if (next === columns) return;
      columns = next;
      offset = 0;
      cancelAnimationFrame(frame);
      list.replaceChildren(loading);
      list.setAttribute("aria-busy","true");
      appendRows();
    };
    const resize = new ResizeObserver(layout);
    resize.observe(list);
    this.stopShelfRendering = () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      list.removeAttribute("aria-busy");
      this.stopShelfRendering = null;
    };
    layout();
  }

  languageLabel(value) {
    const codes={DE:'🇩🇪 Deutsch',EN:'🇬🇧 Englisch',JP:'🇯🇵 Japanisch'};
    return codes[String(value||'').toUpperCase()]||String(value||'');
  }
  loadCameraSettings() {
    try {
      const data=JSON.parse(localStorage.getItem("private_library_camera_settings")||"{}");
      return {auto:data.auto!==false,tolerance:["strict","normal","relaxed"].includes(data.tolerance)?data.tolerance:"relaxed",seconds:[1,2,3,4,5].includes(Number(data.seconds))?Number(data.seconds):2};
    } catch {return {auto:true,tolerance:"relaxed",seconds:2};}
  }
  showCameraSettings() {
    const settings=this.loadCameraSettings();
    const dialog=this.modal(tr("Coverkamera einstellen"),localizeHtml`<p class="detail-setting-intro">Diese Einstellungen gelten für die Coverkamera in diesem Browser. Während der Aufnahme wird nur der Countdown und der manuelle Auslöser angezeigt.</p>
      <form id="cameraSettingsForm" class="settings-form" style="margin:18px 22px">
        <label class="camera-setting-inline"><input type="checkbox" name="auto" ${settings.auto?"checked":""}> Selbstauslöser aktivieren</label>
        <label>Bewegungstoleranz<select name="tolerance"><option value="strict">Streng – Stativ</option><option value="normal">Normal</option><option value="relaxed">Entspannt – freihändig</option></select></label>
        <label>Stillhaltezeit<select name="seconds">${[1,2,3,4,5].map(n=>localizeHtml`<option value="${n}">${n} ${n===1?"Sekunde":"Sekunden"}</option>`).join("")}</select></label>
      </form><div class="editor-toolbar"><button type="button" class="primary" id="saveCameraSettings">Speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    dialog.dataset.kind="compact";
    const form=dialog.querySelector("#cameraSettingsForm");
    form.elements.tolerance.value=settings.tolerance;
    form.elements.seconds.value=String(settings.seconds);
    dialog.querySelector("#saveCameraSettings").onclick=()=>{
      this.cameraSettings={auto:form.elements.auto.checked,tolerance:form.elements.tolerance.value,seconds:Number(form.elements.seconds.value)};
      try {localStorage.setItem("private_library_camera_settings",JSON.stringify(this.cameraSettings));}
      catch(e){this.say("Kameraeinstellungen konnten nicht gespeichert werden: "+errorMessage(e));}
      dialog.close();
    };
    dialog.querySelector("[data-editor-close]").onclick=()=>dialog.requestClose();
  }
  detailGroups() {
    // Historische Gruppen-IDs bleiben absichtlich erhalten, um alte Profile zu respektieren.
    return [
      {id:"location",label:"Standort",keys:["room","bookcase","shelf"]},
      {id:"reading",label:"Lesedaten",keys:[]},
      {id:"edition",label:"Identifikatoren",keys:[]},
      {id:"publication",label:"Veröffentlichung & Identifikatoren",keys:["publisher","language","published","pages","isbn","asin"]},
      {id:"other",label:"Weitere Angaben",keys:["subtitle","series","volume","tags","work","notes","borrower","due","read_started","read_at","purchase_price","purchase_date","purchase_source"]}
    ];
  }
  detailOrder() {
    const ids=this.detailGroups().map(g=>g.id);
    try {
      const saved=JSON.parse(localStorage.getItem("private_library_detail_order_"+this.statsProfile)||"[]");
      return [...saved.filter(id=>ids.includes(id)),...ids.filter(id=>!saved.includes(id))];
    } catch {return ids;}
  }
  detailVisibility() {
    try {return JSON.parse(localStorage.getItem("private_library_detail_fields_"+this.statsProfile)||"{}")||{};}
    catch {return {};}
  }
  showDetailSettings() {
    const visibility=this.detailVisibility();
    const groups=this.detailGroups();
    const order=this.detailOrder();
    const choices=Object.entries(fields).filter(([key])=>!['title','author','cover','cover_url','created_at','updated_at'].includes(key));
    const dialog=this.modal(tr("Buchdetails anpassen"),localizeHtml`<p class="detail-setting-intro">Ziehe die Gruppen am Griff in die gewünschte Reihenfolge. Du kannst Gruppen auch ein- oder ausblenden. Titel, Autor:in und Cover bleiben sichtbar. Diese Einstellung gilt für ${this.statsProfile==='phone'?'Handy':this.statsProfile==='tablet'?'Tablet':'Desktop'} in diesem Browser.</p>
      <div id="detailOrderList" class="detail-order-list" aria-label="Reihenfolge der Informationsgruppen"></div>
      <details class="detail-field-options"><summary>Einzelne Angaben ein- oder ausblenden</summary><div class="detail-setting-choices">${choices.map(([key,label])=>localizeHtml`<label class="detail-setting-check"><input type="checkbox" data-detail-field="${esc(key)}" ${visibility[key]!==false?'checked':''}><span>${esc(tr(label))}</span></label>`).join('')}</div></details>
      <div class="editor-toolbar"><button type="button" class="primary" id="detailSettingsSave">Speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    const list=dialog.querySelector('#detailOrderList');
    for(const id of order){
      const group=groups.find(item=>item.id===id);
      const row=document.createElement('div');row.className='detail-order-item';row.dataset.groupId=id;
      const checked=visibility['group_'+id]!==false;
      row.innerHTML=localizeHtml`<label class="detail-group-toggle"><input type="checkbox" data-group-visible="${id}" ${checked?'checked':''}><span>${esc(group.label)}</span></label><button type="button" class="detail-drag-handle" aria-label="${esc(group.label)} verschieben" title="Ziehen zum Sortieren">⠿</button>`;
      list.append(row);
    }
    let dragging=null;
    const clear=()=>{list.querySelectorAll('.detail-order-item').forEach(row=>row.classList.remove('dragging'));dragging=null;};
    list.querySelectorAll('.detail-drag-handle').forEach(handle=>{
      handle.addEventListener('pointerdown',event=>{
        if(event.button!==0)return;
        event.preventDefault();
        dragging=handle.closest('.detail-order-item');dragging.classList.add('dragging');
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove',event=>{
        if(!dragging)return;
        const el=this.shadowRoot.elementFromPoint?.(event.clientX,event.clientY)||document.elementFromPoint(event.clientX,event.clientY);
        const row=el?.closest?.('.detail-order-item');
        if(row && row!==dragging && row.parentElement===list){
          const rect=row.getBoundingClientRect();
          list.insertBefore(dragging,event.clientY<rect.top+rect.height/2?row:row.nextSibling);
        }
      });
      handle.addEventListener('pointerup',clear);
      handle.addEventListener('pointercancel',clear);
    });
    dialog.querySelector('#detailSettingsSave').onclick=()=>{
      const next={};dialog.querySelectorAll('[data-detail-field]').forEach(input=>next[input.dataset.detailField]=input.checked);
      dialog.querySelectorAll('[data-group-visible]').forEach(input=>next['group_'+input.dataset.groupVisible]=input.checked);
      const newOrder=[...list.querySelectorAll('[data-group-id]')].map(row=>row.dataset.groupId);
      try {
        localStorage.setItem('private_library_detail_fields_'+this.statsProfile,JSON.stringify(next));
        localStorage.setItem('private_library_detail_order_'+this.statsProfile,JSON.stringify(newOrder));
      }catch(e){this.say('Ansichtseinstellungen konnten nicht gespeichert werden: '+errorMessage(e));}
      dialog.close();
    };
    dialog.querySelector('[data-editor-close]').onclick=()=>dialog.requestClose();
  }
  showDetail(id) {
    const book=this.state?.books.find(item=>item.id===id);
    if(!book){this.say(tr("Der Eintrag existiert nicht mehr."));return;}
    // `book` is already read from the current server-synchronized state.
    const visibility=this.detailVisibility();
    const groups=this.detailGroups();
    const ordered=this.detailOrder().map(key=>groups.find(group=>group.id===key)).filter(Boolean);
    const icons={location:"pin",reading:"books",edition:"layers",publication:"clock",other:"tag"};
    const purchaseData = this.purchaseData();
    const displayedValue=(key,value)=>key==="purchase_source"?purchaseSourceLabel(purchaseData, value):key==="purchase_price"?formatPurchasePrice(value, book.purchase_currency):key==="published"?publicationLabel(value):key==="language"?this.languageLabel(value):key==="rating"?`${value} von 5 Sternen`:String(value);
    const groupHtml=ordered.filter(group=>visibility["group_"+group.id]!==false).map(group=>{
      const items=group.keys.filter(key=>book[key]!==undefined&&book[key]!==null&&String(book[key]).trim()!==""&&visibility[key]!==false);
      if(!items.length)return "";
      return localizeHtml`<section class="detail-info-group detail-group-${group.id}"><h3><span class="detail-group-icon" aria-hidden="true">${uiIcon(icons[group.id]||"books",21)}</span>${esc(group.label)}</h3><dl class="detail-fields ${group.id==="location"?"detail-location-fields":""}">${items.map(key=>localizeHtml`<div class="detail-field-${esc(key)}"><dt>${esc(tr(key==="bookcase"?"Regal":key==="shelf"?"Fach":fields[key]||key))}</dt><dd>${key==="tags"?localizeHtml`<span class="detail-tag-list">${tags(book[key]).map(tag=>localizeHtml`<span class="detail-tag-chip">${esc(tag)}</span>`).join("")}</span>`:esc(displayedValue(key,book[key]))}</dd></div>`).join("")}</dl></section>`;
    }).join("");
    const disposition = {sold:"Verkauft",gifted:"Verschenkt"}[book.disposition];
    const chips=[book.collection,book.edition,book.format, disposition && tr(disposition)].filter(Boolean).filter((value,index,all)=>all.indexOf(value)===index).map(value=>localizeHtml`<span class="detail-chip">${esc(value)}</span>`).join("");
    const timestampLabel=value=>{
      if(!value||!/^\d{4}-\d{2}-\d{2}/.test(value))return "";
      const date=new Date(value);
      return Number.isNaN(date.getTime())?"":new Intl.DateTimeFormat("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}).format(date);
    };
    const timestamps=[["Hinzugefügt am",book.created_at],["Zuletzt geändert",book.updated_at]].map(([label,value])=>{
      const date=timestampLabel(value);
      return localizeHtml`<span>${label}: ${date?esc(date):tr("Nicht bekannt")}</span>`;
    }).filter(Boolean).join("");
    const status=book.status?localizeHtml`<span class="detail-read-pill ${isRead(book)?"status-read":isUnread(book)?"status-unread":"status-other"}">${esc(tr(book.status))}</span>`:"";
    const dialog=this.modal("Buchinformationen",localizeHtml`<div class="detail-page">
      <section class="detail-hero"><div class="detail-cover-wrap"><div class="detail-cover">${image(book)||markup('<span class="cover-placeholder">▤<small>Kein Cover</small></span>')}</div>${status}</div>
      <div class="detail-hero-copy"><div class="detail-hero-main"><div class="detail-eyebrow">${book.status === "Wunschliste" ? tr("Wunschliste") : tr("DEINE BIBLIOTHEK")}</div><h3 class="detail-book-title">${esc(book.title||"Ohne Titel")}</h3><p class="detail-author">${esc(book.author||"")}</p>${stars(book.rating)}<div class="detail-tags">${chips}</div></div><div class="detail-timestamps">${timestamps}</div></div></section>
      <div class="detail-information">${groupHtml}
        ${disposition ? localizeHtml`<section class="detail-info-group"><h3>${tr(disposition)}</h3><dl class="detail-fields">
          <div><dt>Datum</dt><dd>${esc(timestampLabel(book.disposition_date))}</dd></div>
          ${book.disposition === "sold" && book.sale_price ? localizeHtml`<div><dt>Verkaufspreis</dt><dd>${formatPurchasePrice(book.sale_price, book.sale_currency)}</dd></div>` : ""}
        </dl></section>` : ""}</div></div>
      <div class="editor-toolbar detail-sticky detail-disposition-actions"><button id="detailEdit" class="primary">▣ &nbsp;Bearbeiten</button><button type="button" data-detail-close>Schließen</button><button type="button" id="detailDisposition">Verkauft/Verschenkt</button><button id="detailDelete" class="danger">Buch löschen</button></div>`);
    dialog.dataset.kind="book-detail";
    dialog.querySelector("[data-close]")?.remove();
    dialog.querySelector("[data-detail-close]").onclick=()=>dialog.requestClose();
    dialog.querySelector("#detailEdit").onclick=()=>this.showEditor(book);
    dialog.querySelector("#detailDisposition").onclick=()=>this.showBookDisposition(book);
    dialog.querySelector("#detailDelete").onclick=()=>this.deleteBook(book.id);
  }

  currencyOptions(value) {
    return [["EUR","€"],["USD","$"]].map(([code, symbol]) =>
      `<option value="${code}" ${(value || "EUR") === code ? "selected" : ""}>${code} (${symbol})</option>`).join("");
  }

  showBookDisposition(book) {
    const status = book.disposition || "sold";
    const today = new Intl.DateTimeFormat("sv-SE", {timeZone:this.api?.config?.time_zone}).format(new Date());
    const dialog = this.modal("Verkauft/Verschenkt", localizeHtml`<div class="purchase-section">
      <h3>${esc(book.title)}</h3><form class="purchase-form">
        <label>Status<select name="disposition">${Object.entries({sold:"Verkauft",gifted:"Verschenkt","":"Im Bestand"}).map(([key,label]) =>
          `<option value="${key}" ${key === status ? "selected" : ""}>${esc(tr(label))}</option>`).join("")}</select></label>
        <label>Datum<input name="disposition_date" type="date" value="${esc(book.disposition_date || today)}"></label>
        <label>Verkaufspreis<input name="sale_price" type="number" min="0" max="9999999.99" step="0.01" value="${esc(book.sale_price)}"></label>
        <label>Währung<select name="sale_currency" data-native-select>${this.currencyOptions(book.sale_currency)}</select></label>
        <div class="editor-toolbar"><button class="primary">Speichern</button><button type="button" data-disposition-back>Zurück</button></div>
      </form></div>`);
    const form = dialog.querySelector("form");
    const {disposition, disposition_date:date, sale_price:price, sale_currency:currency} = form.elements;
    const sync = () => {
      date.closest("label").hidden = date.disabled = !disposition.value;
      date.required = Boolean(disposition.value);
      price.closest("label").hidden = currency.closest("label").hidden = price.disabled = currency.disabled = disposition.value !== "sold";
    };
    sync();
    disposition.onchange=sync;
    dialog.querySelector("[data-disposition-back]").onclick=()=>this.showDetail(book.id);
    form.onsubmit=event=>{
      event.preventDefault();
      this.localAction(dialog, async () => {
        const updated = {...book, disposition:disposition.value, disposition_date:date.disabled ? "" : date.value,
          sale_price:price.disabled || !price.value ? "" : price.valueAsNumber.toFixed(2),
          sale_currency:currency.disabled ? "" : currency.value,
          ...(disposition.value ? {room:"", bookcase:"", shelf:""} : {})};
        await this.save(this.state.books.map(item => item.id === book.id ? updated : item),this.state.ignored,[book.id]);
        this.showDetail(book.id);
      })();
    };
  }

  async deleteBook(id) {
    const book = this.state.books.find(b => b.id === id);
    if (!book || !await this.confirmStyled(`„${book.title}“ (${book.edition || book.collection || book.format || "Ausgabe nicht angegeben"}) wirklich aus der Bibliothek entfernen?`,{cancel:"Abbrechen",accept:"Buch löschen"})) return;
    this.deleted = {...book};
    const ignored = this.state.ignored.filter(pair=>!JSON.parse(pair).includes(id));
    await this.save(this.state.books.filter(b=>b.id!==id),ignored);
    this.$("dialog").close();
    const notice = this.$("notice");notice.replaceChildren();
    notice.append(`„${book.title}“ gelöscht. `);
    const undo = document.createElement("button");undo.textContent=tr("Rückgängig");
    undo.onclick = () => this.run(async()=>{if(!this.deleted)return;const original=this.deleted;this.deleted=null;await this.save([...this.state.books,original]);this.say(tr("Löschen rückgängig gemacht."));});
    notice.append(undo);
  }

  lockScroll() {
    if (this.preventOutsideScroll) return;
    // Keep the host's scroll containers and scrollbar geometry intact.
    this.preventOutsideScroll = event => {
      const dialog = this.$("dialog");
      if (dialog?.open && !event.composedPath().includes(dialog)) event.preventDefault();
    };
    document.addEventListener("wheel",this.preventOutsideScroll,{capture:true,passive:false});
    document.addEventListener("touchmove",this.preventOutsideScroll,{capture:true,passive:false});
  }
  unlockScroll() {
    this.releaseBackgroundScroll?.();
    this.releaseBackgroundScroll = null;
    if (!this.preventOutsideScroll) return;
    document.removeEventListener("wheel",this.preventOutsideScroll,true);
    document.removeEventListener("touchmove",this.preventOutsideScroll,true);
    this.preventOutsideScroll = null;
  }
  preserveBackgroundScroll(dialog) {
    const containers = new Set([document.scrollingElement,document.documentElement,document.body]);
    // A Home Assistant panel can sit inside a slot in another shadow root.
    for (let node=this; node; node=node.assignedSlot || node.parentElement || node.getRootNode()?.host) {
      if (node.scrollHeight>node.clientHeight || node.scrollWidth>node.clientWidth) containers.add(node);
    }
    const positions = [...containers].filter(Boolean).map(node=>[node,node.scrollTop,node.scrollLeft]);
    const windowY=window.scrollY,windowX=window.scrollX;
    const restore=()=>{
      for (const [node,y,x] of positions) {
        if (node.isConnected && (node.scrollTop!==y || node.scrollLeft!==x))
          node.scrollTo({top:y,left:x,behavior:"instant"});
      }
      if (window.scrollX!==windowX || window.scrollY!==windowY)
        window.scrollTo({top:windowY,left:windowX,behavior:"instant"});
    };
    const keepPosition=()=>{if(dialog.open)restore();};
    for (const [node] of positions) node.addEventListener("scroll",keepPosition);
    window.addEventListener("scroll",keepPosition);
    this.releaseBackgroundScroll=()=>{
      for (const [node] of positions) node.removeEventListener("scroll",keepPosition);
      window.removeEventListener("scroll",keepPosition);
    };
    return restore;
  }
  modal(title, body) {
    const inlineTarget=this._settingsEmbedTarget || (this.$("dialog")?.open && this.$("dialog")?.dataset.kind==="settings-hub" ? this._settingsActivePanel : null);
    if(inlineTarget){
      const embedded=document.createElement('div');
      embedded.className='settings-embedded';
      embedded.dataset.kind='inline-settings';
      embedded.innerHTML=localizeHtml`<p data-error role="status"></p>${body}`;
      const footer=document.createElement('div');footer.className='settings-embedded-footer';
      for(const node of [...embedded.children]){
        if(node.matches?.('.editor-toolbar,.dialog-actions,footer.bulk-actions'))footer.append(node);
      }
      if(footer.children.length)embedded.append(footer);
      embedded.close=()=>{
        if(embedded.isConnected){embedded.replaceChildren();embedded.remove();}
        inlineTarget.hidden=true;
        const trigger=inlineTarget.previousElementSibling;
        if(trigger){trigger.setAttribute('aria-expanded','false');}
      };
      embedded.requestClose=()=>embedded.close();
      inlineTarget.replaceChildren(embedded);
      return embedded;
    }
    const dialog = this.$("dialog");
    delete dialog.dataset.kind;
    dialog.innerHTML = localizeHtml`<header class="dialog-topbar"><h2>${esc(tr(title))}</h2><button data-close aria-label="Schließen">✕</button></header>
      <p data-error role="status"></p>${body}`;
    dialog.onpointerdown = event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) {
        dialog.dataset.outsidePointer = "1";
      }
    };
    dialog.onpointerup = event => {
      const outside = dialog.dataset.outsidePointer === "1";
      delete dialog.dataset.outsidePointer;
      if (outside && event.target === dialog && !(dialog.dataset.kind === "book-editor" && window.innerWidth < 650)) dialog.requestClose();
    };
    dialog.oncancel = null;
    dialog.querySelector("[data-close]").onclick = () => dialog.requestClose();
    // A single layout contract for all dialogs: fixed header, scrollable content,
    // and a permanently visible footer if the dialog has an action toolbar.
    const content=document.createElement("div");
    content.className="dialog-content";
    const actions=document.createElement("div");
    actions.className="dialog-footer";
    for(const node of [...dialog.children]){
      if(node.matches("header.dialog-topbar")) continue;
      if(node.matches(".editor-toolbar, .dialog-actions, footer.bulk-actions")) actions.append(node);
      else content.append(node);
    }
    dialog.append(content);
    if(actions.children.length) dialog.append(actions);
    if (!dialog.open) {
      this.lockScroll();
      const restore = this.preserveBackgroundScroll(dialog);
      try {
        dialog.showModal();
      } catch (error) {
        this.unlockScroll();
        throw error;
      }
      restore();
      const openFrame = requestAnimationFrame(()=>{if(dialog.open)restore();});
      dialog.addEventListener("close",()=>{
        cancelAnimationFrame(openFrame);
        if (!dialog.open) restore();
      },{once:true});
    }
    return dialog;
  }

  localAction(dialog, action) {
    return () => this.run(action, dialog.querySelector("[data-error]"));
  }

  showEditor(book, scanImmediately = false, lookupIsbn = "", arrivedOrder = null) {
    if (!this.state) return;
    const draft = {...book};
    if(!["Ungelesen","Lese ich","Gelesen","Abgebrochen","Wunschliste"].includes(draft.status)) draft.status="Ungelesen";
    this.editor = draft;
    let deliberatelySeparate = false;
    let scannedIsbn = "";
    let activeScanToken = 0;
    let scanDecisionPending = false;
    const editorFields = {...fields, ...(fields.asin ? {} : {asin:"ASIN (eBook)"})};
    const rows = Object.entries(editorFields).filter(([key]) => !["cover","created_at","updated_at"].includes(key)).map(([key,label]) => {
      const value = esc(draft[key]);
      const options = {
        status:["Ungelesen","Lese ich","Gelesen","Abgebrochen","Wunschliste"],
        format:["","Hardcover","Paperback","Taschenbuch","eBook","Hörbuch","Sonstiges"]
      }[key];
      const emptyOptionLabel = {status:"—", format:"—"}[key] || "Bitte wählen";
      let input;
      if (options) {
        if (draft[key] && !options.includes(draft[key])) options.push(draft[key]);
        input = localizeHtml`<select name="${key}">${options.map(option => {
          const label = option || emptyOptionLabel;
          return localizeHtml`<option value="${esc(option)}" ${option === (draft[key] || "") ? "selected" : ""}>${esc(tr(label))}</option>`;
        }).join("")}</select>`;
      } else if (key === "collection") {
        const common=["Reguläre Printausgabe","eBook","Hörbuch","Special Edition"];
        const stored=[...new Set([...common,...(this.state?.books||[]).map(b=>b.collection).filter(Boolean),...((draft.collection)?[draft.collection]:[])])];
        input=localizeHtml`<select name="collection" aria-label="Sammlung auswählen"><option value="">Sammlung wählen</option>${stored.map(item=>localizeHtml`<option value="${esc(item)}" ${item===draft.collection?'selected':''}>${esc(item)}</option>`).join('')}<option value="__new__">＋ Neue Sammlung …</option></select><input type="text" id="newCollection" placeholder="Neue Sammlung eingeben" aria-label="Neue Sammlung" hidden>`;
      } else if(key === "language") {
        const valueRaw=String(draft[key]||'');
        const known={DE:'🇩🇪 Deutsch',EN:'🇬🇧 Englisch',JP:'🇯🇵 Japanisch'};
        const code=valueRaw.toUpperCase();
        const options=Object.entries(known).map(([id,label])=>localizeHtml`<option value="${id}" ${code===id?'selected':''}>${tr(label)}</option>`).join('');
        input=localizeHtml`<select name="language"><option value="">Sprache wählen</option>${options}${code && !known[code]?localizeHtml`<option value="${esc(valueRaw)}" selected>${esc(valueRaw)}</option>`:''}</select>`;
      } else if (key === "published") {
        const match=String(draft.published||"").match(/^(\d{4})(?:-(\d{1,2}))?/);
        const year=match?.[1]||"";
        const month=match?.[2]?match[2].padStart(2,"0"):"";
        const months=["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
        const currentYear=new Date().getFullYear();
        const yearOptions=[...new Set([year,...Array.from({length:currentYear-1400+2},(_,i)=>String(currentYear+1-i))])].filter(Boolean);
        input=localizeHtml`<span class="publication-picker"><select name="published_month" aria-label="Erscheinungsmonat"><option value="">Monat</option>${months.map((m,i)=>localizeHtml`<option value="${String(i+1).padStart(2,"0")}" ${month===String(i+1).padStart(2,"0")?"selected":""}>${m}</option>`).join("")}</select><select name="published_year" aria-label="Erscheinungsjahr"><option value="">Jahr</option>${yearOptions.map(y=>localizeHtml`<option value="${y}" ${y===year?"selected":""}>${y}</option>`).join("")}</select></span>`;
      } else if (key === "rating") {
        input = localizeHtml`<div class="rating-picker" role="group" aria-label="Bewertung auswählen">
          <input type="hidden" name="rating" value="${value}">
          ${[1,2,3,4,5].map(n => localizeHtml`<button type="button" class="rating-star" data-rating="${n}" aria-label="${n} ${n===1?'Stern':'Sterne'}" aria-pressed="false">☆</button>`).join("")}
          <button type="button" class="rating-clear" aria-label="Bewertung entfernen">✕</button>
        </div>`;
      } else if (key === "purchase_source") {
        input = localizeHtml`<select name="purchase_source">${purchaseSources(this.purchaseData(), draft.purchase_source)}</select>`;
      } else if (key === "purchase_currency") {
        input = localizeHtml`<select name="purchase_currency" data-native-select>${this.currencyOptions(draft.purchase_currency)}</select>`;
      } else if (key === "purchase_price") {
        input = localizeHtml`<input name="purchase_price" type="number" min="0" max="9999999.99" step="0.01" value="${value}">`;
      } else if (["spine_url","edge_url"].includes(key)) {
        input = localizeHtml`<input name="${key}" type="url" pattern="https://.+" value="${value}" placeholder="https://…">`;
      } else if (key === "notes") input = localizeHtml`<textarea name="${key}">${value}</textarea>`;
      else if (key === "tags") input = localizeHtml`<input name="tags" value="${value}" placeholder="Tags mit Komma trennen"><div class="tag-suggestion-buttons" id="tagSuggestions"></div>`;
      else if (key === "author") return localizeHtml`<label>Autor:innen<input name="author" value="${value}" aria-describedby="authorHint"><small id="authorHint">Mehrere Namen mit einem Semikolon trennen.</small></label>`;
      else input = localizeHtml`<input name="${key}" value="${value}" ${key === "title" ? "required" : ""}
        ${["due","read_at","read_started","purchase_date"].includes(key) ? 'type="date"' : ""} ${key === "rating" ? 'type="number" min="0" max="5" step=".25"' : ""}>`;
      return localizeHtml`<label ${key==="read_started"?'data-reading-start-row':key==="read_at"?'data-reading-end-row':""}>${esc(tr(label))}${input}</label>`;
    }).join("");
    const dialog = this.modal(book.id ? tr("Buch bearbeiten") : tr("Buch hinzufügen"), localizeHtml`
      <div class="filters"><button id="isbnScan">ISBN scannen</button><button id="lookup">Online suchen</button></div>
      <section id="scanMatches" aria-live="polite"></section><div id="found"></div><form id="edit" class="grid">${rows}
      <div id="coverPreview">${image(draft)}</div><div class="filters">
      <button type="button" id="coverScan" title="Mit der Kamera ein eigenes Buchcover fotografieren">Foto aufnehmen</button><label class="file">Foto wählen<input type="file" accept="image/*" id="coverFile"></label>
      <button type="button" id="coverRemove">Eigenes Cover entfernen</button></div>
      </form><div class="editor-toolbar"><button class="primary" type="submit" form="edit" id="saveBook">Speichern</button><button type="button" data-editor-close>Abbrechen</button>${book.id ? markup('<button type="button" class="danger" id="deleteBook">Buch löschen</button>') : ""}</div>`);
    dialog.dataset.kind="book-editor";
    dialog.querySelector("[data-close]")?.remove();
    const removeCover=dialog.querySelector("#coverRemove");
    if(removeCover) removeCover.hidden=!Boolean(draft.cover);

    // Group existing fields without changing their names or the save/import code paths.
    const formSections=dialog.querySelector("#edit");
    const groups=[
      ["general","Buchinformationen","Titel, Autor:innen und Reihe",["title","subtitle","author","series","volume"]],
      ["location","Standort","Zimmer, Regal und Fach – bestehende Werte auswählen oder eigene eingeben",["room","bookcase","shelf"]],
      ["edition","Ausgabe & Identifikatoren","Format, Sonderausgabe und Katalogdaten",["format","edition","collection","isbn","asin","publisher","published","pages","language"]],
      ["reading","Lesestatus & Bewertung","Lesestatus, Lesedatum und Sterne",["status","read_started","read_at","rating"]],
      ["purchase","Kauf","Kaufpreis, Datum und Zuordnung",["purchase_price","purchase_currency","purchase_date","purchase_source"]],
      ["additional","Weitere Angaben","Tags, Notizen und Ausleihdaten",["tags","notes","borrower","due","cover_url","work"]]
    ];
    const sections=new Map();
    for(const [key,title,description] of groups){
      const section=document.createElement("section");section.className="editor-section";section.dataset.editorSection=key;
      const head=document.createElement("div");head.className="editor-section-head";
      const h=document.createElement("h3");h.textContent=tr(title);
      const p=document.createElement("p");p.textContent=tr(description);
      head.append(h,p);section.append(head);
      const contents=document.createElement("div");contents.className="editor-section-fields";section.append(contents);
      sections.set(key,contents);formSections.append(section);
    }
    for(const label of [...formSections.querySelectorAll(":scope > label")]){
      const name=label.querySelector("[name]")?.name === "published_month" ? "published" : label.querySelector("[name]")?.name;
      const section=groups.find(([, , ,keys])=>keys.includes(name));
      if(section)sections.get(section[0]).append(label);
    }
    const purchaseSource = formSections.elements.purchase_source;
    const purchasePrice = formSections.elements.purchase_price;
    const purchaseDate = formSections.elements.purchase_date;
    const showPurchaseFields = () => {
      purchasePrice.disabled = purchaseDate.disabled = formSections.elements.purchase_currency.disabled = Boolean(purchaseSource.value);
    };
    purchaseSource.onchange = showPurchaseFields;
    showPurchaseFields();
    // Stored editor visibility is display-only and never deletes book metadata.
    let editorVisibility=this.editorVisibility||{};if(!this.editorVisibility)try{editorVisibility=JSON.parse(localStorage.getItem('private_library_editor_field_visibility')||'{}')}catch{}
    const visibilityNames={'Untertitel':'subtitle','Reihe':'series','Band':'volume','ISBN':'isbn','Erscheinungsdatum':'published','Seiten':'pages','Ausgabe':'edition','Standort':'room','Tags':'tags','Bewertung':'rating'};
    Object.entries(visibilityNames).forEach(([label,key])=>{if(editorVisibility[label]===false){
      const field=formSections.querySelector(`[name="${key}"]`);if(field)field.closest('label')?.setAttribute('hidden','');
    }});
    // Show edition metadata in three meaningful groups without changing input names.
    const editionContents=sections.get("edition");
    const editionGroups=[
      ["Ausgabe",["format","collection","edition"]],
      ["Identifikatoren",["isbn","asin"]],
      ["Veröffentlichung",["publisher","language","published","pages"]]
    ];
    for(const [title,names] of editionGroups){
      const block=document.createElement("div");block.className="edition-field-group";
      const heading=document.createElement("h4");heading.textContent=title;
      const grid=document.createElement("div");grid.className="edition-field-grid";
      for(const name of names){
        const label=[...editionContents.children].find(el=>el.querySelector("[name]")?.name===name);
        if(label)grid.append(label);
      }
      block.append(heading,grid);editionContents.append(block);
    }
    const coverSection=document.createElement("section");coverSection.className="editor-section editor-cover-section";
    coverSection.dataset.editorSection="cover";
    coverSection.innerHTML=markup('<div class="editor-section-head"><h3>Cover</h3><p>Cover online suchen, fotografieren oder als Bilddatei auswählen</p></div>');
    const coverFields=document.createElement("div");coverFields.className="editor-cover-fields";
    const coverPreview=formSections.querySelector("#coverPreview");
    if(coverPreview){coverPreview.setAttribute("aria-label",tr("Gespeichertes Cover"));coverFields.append(coverPreview);}
    const coverControls=formSections.querySelector("#coverScan")?.parentElement;
    if(coverControls){
      coverControls.classList.add("cover-actions");
      const onlineButton=document.createElement("button");
      onlineButton.id="coverLookup";onlineButton.type="button";
      onlineButton.textContent=tr("Online suchen");
      onlineButton.title=tr("Online nach einem Cover suchen");
      coverControls.prepend(onlineButton);

      const fileLabel=coverControls.querySelector("label.file");
      if(fileLabel){
        fileLabel.classList.add("cover-file-button");
        fileLabel.innerHTML=markup('<span class="cover-file-title">Bilddatei auswählen</span><span class="cover-file-note">JPG, PNG oder WebP</span><input type="file" accept="image/*" id="coverFile">');
      }
      const removeBtn=coverControls.querySelector("#coverRemove");
      if(removeBtn)removeBtn.classList.add("cover-remove");
    }
    const coverWorkspace=document.createElement("div");
    coverWorkspace.className="cover-workspace";
    const coverResults=document.createElement("div");
    coverResults.className="cover-results-pane";
    coverResults.setAttribute("aria-label",tr("Suchergebnisse und neue Covervorschau"));
    if(coverControls)coverWorkspace.append(coverControls);
    coverWorkspace.append(coverResults);
    coverFields.append(coverWorkspace);
    const candidate=document.createElement("div");
    candidate.id="coverCandidate";
    candidate.className="cover-candidate";
    candidate.hidden=true;
    candidate.innerHTML=markup('<strong>Neues Cover – Vorschau</strong><div id="coverCandidateImage" class="cover-candidate-image"></div><div class="cover-candidate-actions"><button type="button" id="coverCandidateApply" class="primary">Cover übernehmen</button><button type="button" id="coverCandidateDiscard">Verwerfen</button></div>');
    // Keep the cover confirmation across the full editor width so button labels never wrap.
    coverFields.append(candidate);
    const shelfImages = document.createElement("div");
    shelfImages.className = "editor-shelf-images";
    shelfImages.innerHTML = [["spine","Buchrücken"],["edge","Farbschnitt"]].map(([mode, label]) => localizeHtml`
      <details data-shelf-image="${mode}">
        <summary>${esc(tr(label))}</summary>
        <div class="editor-shelf-image-body">
          <div class="editor-shelf-preview" aria-hidden="true"></div>
          <div class="cover-actions">
            <label class="file">${esc(tr(mode === "spine" ? "Buchrücken-Bilddatei auswählen" : "Farbschnitt-Bilddatei auswählen"))}<input type="file" accept="image/*"></label>
            <button type="button" data-shelf-photo>${esc(tr(mode === "spine" ? "Buchrücken fotografieren" : "Farbschnitt fotografieren"))}</button>
            <button type="button" data-shelf-remove>Eigenes Bild entfernen</button>
          </div>
        </div>
      </details>`).join("");
    for (const section of shelfImages.children) {
      const field = formSections.elements[section.dataset.shelfImage + "_url"];
      section.append(field.closest("label"));
    }
    shelfImages.addEventListener("invalid", event => {
      const area = event.target.closest("details");
      if (area) area.open = true;
    }, true);
    coverSection.append(coverFields, shelfImages);formSections.prepend(coverSection);
    formSections.classList.add("editor-form");
    // Location fields have an existing dropdown plus free-text input.
    // Do not attach native or custom autocomplete to them.
    for(const fieldName of ["room","bookcase","shelf"]){
      const field=formSections.elements[fieldName];
      if(!field)continue;
      const values=[...new Set([...(this.locationPresets[fieldName]||[]),...this.state.books.map(item=>item[fieldName]).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
      const row=document.createElement("div");row.className="location-edit-row";
      const chooser=document.createElement("select");chooser.className="location-chooser";chooser.setAttribute("aria-label",`${fields[fieldName]} aus vorhandenen auswählen`);
      chooser.innerHTML=markup('<option value="">Vorhandenen Wert wählen …</option>');
      for(const value of values){const option=document.createElement("option");option.value=value;option.textContent=value;chooser.append(option);}
      chooser.value=values.includes(field.value)?field.value:"";
      chooser.onchange=()=>{if(chooser.value){field.value=chooser.value;field.dispatchEvent(new Event("input",{bubbles:true}));}};
      field.addEventListener("input",()=>{chooser.value=values.includes(field.value)?field.value:"";});
      field.placeholder=tr("Oder eigenen Wert eingeben");
      field.removeAttribute("list");
      field.parentElement.insertBefore(row,field);row.append(chooser,field);
    }
    // Shared autocomplete for existing metadata; new values remain freely writable.
    for (const key of ["publisher","author","series"]) {
      const field=formSections.elements[key];
      if(!field || field.tagName!=="INPUT")continue;
      this.attachSuggestions(field,[key],()=>{
        field.dispatchEvent(new Event("input",{bubbles:true}));
      },{limit:7,...(key==="author" && {
        searchValue:value=>value.split(/[;|]/).at(-1),
        pickValue:(value,name)=>[...authorNames(value.split(/[;|]/).slice(0,-1).join(";")),name].join("; ")
      })});
    }
    const nav=document.createElement("nav");nav.className="editor-jumps";nav.setAttribute("aria-label",tr("Zu Buchbereich springen"));
    for(const [id,title] of [["cover","▧ Cover"],["general","▤ Buch"],["location","⌖ Standort"],["edition","◇ Ausgabe"],["reading","◷ Lesen"],["purchase","◇ Kauf"],["additional","⋯ Weitere"]]){
      const btn=document.createElement("button");btn.type="button";const icon={cover:"image",general:"books",location:"pin",edition:"layers",reading:"chart",purchase:"tag",additional:"more"}[id];btn.innerHTML=uiIcon(icon,19)+localizeHtml`<span>${esc(tr(title.replace(/^[^ ]+ /,"")))}</span>`;
      btn.dataset.jump=id;
      btn.onclick=()=>{dialog.querySelectorAll(".editor-jumps button").forEach(item=>item.setAttribute("aria-current",String(item===btn)));dialog.querySelector(`[data-editor-section="${id}"]`)?.scrollIntoView({behavior:"smooth",block:"start"});};
      if(id==="cover")btn.setAttribute("aria-current","true");nav.append(btn);
    }
    // The modal helper wraps the body in .dialog-content. The navigation must
    // be inserted next to scanMatches, not as a direct child of <dialog>.
    // insertBefore on the dialog previously threw NotFoundError and prevented
    // ALL remaining editor actions (ISBN, camera, lookup, saving) from binding.
    dialog.querySelector(".dialog-topbar")?.after(nav);
    const imageKeys = ["cover","spine_image","edge_image"];
    const originalImages = imageKeys.map(key => draft[key] || "");
    // Compare each concrete field, not form.elements[name]: radio groups share
    // a name and return a RadioNodeList whose value is not each radio's value.
    // That previously caused a false discard warning on untouched new books.
    const originalValues = [...dialog.querySelector("#edit").querySelectorAll("[name]")]
      .map(input => [input, input.value, input.checked]);
    const hasUnsavedChanges = () => imageKeys.some((key, index) => (draft[key] || "") !== originalImages[index]) ||
      originalValues.some(([input,value,checked]) =>
        input.isConnected && (input.value !== value ||
          ((input.type === "checkbox" || input.type === "radio") && input.checked !== checked)));
    dialog.oncancel = event => {
      if (!hasUnsavedChanges())return;
      event.preventDefault();
      this.confirmStyled('Ungespeicherte Änderungen verwerfen?').then(confirmed=>{
        if(confirmed){dialog.oncancel=null;dialog.close();}
      });
    };
    dialog.querySelector("[data-editor-close]").onclick = () => dialog.requestClose();
    if (book.id) dialog.querySelector("#deleteBook").onclick = this.localAction(dialog, async () => {
      if (!await this.confirmStyled(`„${book.title || "Dieses Buch"}“ wirklich löschen? Das lässt sich nur mit einem Backup rückgängig machen.`,{cancel:"Abbrechen",accept:"Buch löschen"})) return;
      const books = this.state.books.filter(item => item.id !== book.id);
      const ignored = this.state.ignored.filter(pair => !JSON.parse(pair).includes(book.id));
      await this.save(books, ignored);
      this.selected.delete(book.id);
      dialog.close();
    });
    const form = dialog.querySelector("form");
    this.attachEditorEnterDismiss(form);
    const collectionSelect=form.elements.collection;
    const newCollection=form.querySelector("#newCollection");
    if(collectionSelect&&newCollection){
      const toggleCollection=()=>{newCollection.hidden=collectionSelect.value!=="__new__";if(!newCollection.hidden)newCollection.focus();};
      collectionSelect.addEventListener("change",toggleCollection);
      toggleCollection();
    }
    const tagChoices=new Map();
    for(const t of this.locationPresets.tags||[])if(t)tagChoices.set(norm(t),t);
    for(const item of this.state.books)for(const t of tags(item.tags))tagChoices.set(norm(t),t);
    const tagContainer=form.querySelector("#tagSuggestions");
    if(tagContainer){for(const tag of [...tagChoices.values()].sort((a,b)=>a.localeCompare(b,"de")).slice(0,200)){
      const button=document.createElement("button");button.type="button";button.className="tag-choice";button.textContent="+ "+tag;
      button.onclick=()=>{const field=form.elements.tags;const current=tags(field.value);if(!current.some(t=>norm(t)===norm(tag)))current.push(tag);field.value=current.join(", ");field.dispatchEvent(new Event("change",{bubbles:true}));};tagContainer.append(button);
    }}
    const updateReadFields=()=>{
      const status=form.elements.status?.value||"";
      const read= ["gelesen","completed","finished","read","abgeschlossen"].includes(norm(status));
      const end=form.querySelector("[data-reading-end-row]"),start=form.querySelector("[data-reading-start-row]");
      if(end)end.hidden=!read;
      if(start)start.hidden=!(read&&this.readRangeEnabled);
    };
    form.elements.status?.addEventListener("change",updateReadFields);updateReadFields();
    const ratingPicker = form.querySelector(".rating-picker");
    const ratingInput = form.elements.rating;
    const renderRating = () => {
      const selected = Number(ratingInput.value) || 0;
      ratingPicker.querySelectorAll("[data-rating]").forEach(button => {
        const n = Number(button.dataset.rating);
        button.textContent = n <= selected ? "★" : "☆";
        button.classList.toggle("active",n <= selected);
        button.setAttribute("aria-pressed",String(n === selected));
      });
    };
    ratingPicker.querySelectorAll("[data-rating]").forEach(button => {
      button.onclick = () => {
        const n = Number(button.dataset.rating);
        ratingInput.value = Number(ratingInput.value) === n ? "" : String(n);
        renderRating();
      };
    });
    ratingPicker.querySelector(".rating-clear").onclick = () => {ratingInput.value="";renderRating();};
    renderRating();
    const query = id => dialog.querySelector("#"+id);
    const showCover = () => {
      const current=draft.cover || form.elements.cover_url.value;
      query("coverPreview").innerHTML = current ? image({...draft,cover_url:form.elements.cover_url.value}) : markup('<div class="cover-empty-preview"><span aria-hidden="true">▤</span><small>Kein Cover hinterlegt</small></div>');
    };
    let stagedCover="";
    let pendingCatalogDecision=null;
    const previewCover = stored => {
      stagedCover=stored;
      const candidate=query("coverCandidate");
      candidate.hidden=false;
      query("coverCandidateImage").innerHTML=image({cover:stored});
      candidate.scrollIntoView({behavior:"smooth",block:"nearest"});
    };
    const discardCandidate = () => {stagedCover="";query("coverCandidate").hidden=true;query("coverCandidateImage").replaceChildren();};
    query("coverCandidateApply").onclick = () => {
      if (!stagedCover) return;
      draft.cover=stagedCover;
      if (pendingCatalogDecision) pendingCatalogDecision.status="accepted";
      pendingCatalogDecision=null;
      discardCandidate();
      showCover();
    };
    query("coverCandidateDiscard").onclick=() => {
      if (pendingCatalogDecision) pendingCatalogDecision.status="rejected";
      pendingCatalogDecision=null;
      discardCandidate();
    };
    form.elements.cover_url.onchange = showCover;
    const onCover = async photo => {previewCover(await shrinkCover(photo));};
    showCover();
    query("coverRemove").onclick = () => {draft.cover = "";discardCandidate();showCover();};
    query("coverScan").onclick = () => {this.say(tr("Coverkamera wird gestartet …"));this.run(() => this.camera("cover",onCover),dialog.querySelector("[data-error]"));};
    query("coverFile").onchange = this.localAction(dialog, async () => {
      const file = query("coverFile").files[0];
      if (!file) return;
      if (file.size > 20 * 1024 * 1024) throw new Error(tr("Die Bilddatei ist zu groß (maximal 20 MB)."));
      let pic;
      try {
        pic = await decodeCoverImage(file);
        const canvas = frame(pic);
        const corners = detectCover(pic);
        this.coverReview(canvas, corners, onCover);
      } catch(error) {
        throw new Error("Eigenes Cover konnte nicht geöffnet werden: " + errorMessage(error));
      } finally {
        if (pic && typeof pic.close === "function") pic.close();
        query("coverFile").value="";
      }
    });
    let pendingShelfImages = 0;
    for (const section of shelfImages.children) {
      const mode = section.dataset.shelfImage;
      const key = mode + "_image";
      const field = form.elements[mode + "_url"];
      const file = section.querySelector("input[type=file]");
      const photo = section.querySelector("[data-shelf-photo]");
      const remove = section.querySelector("[data-shelf-remove]");
      const preview = section.querySelector(".editor-shelf-preview");
      const showImage = () => {
        const face = shelfFace({...draft, title:form.elements.title.value || tr("Ohne Titel"),
          [mode + "_url"]:field.value}, mode, image);
        face.querySelector("img")?.addEventListener("error", event => event.target.remove(), {once:true});
        preview.replaceChildren(face);
        remove.hidden = !draft[key];
      };
      const useImage = async source => {
        // Keep a book with all three local images below the patch size limit.
        const save = query("saveBook");
        const controls = [file, photo, remove];
        pendingShelfImages++;
        save.disabled = true;
        controls.forEach(control => {control.disabled = true;});
        try {
          draft[key] = await shrinkCover(source, 65_000);
          showImage();
        } finally {
          controls.forEach(control => {control.disabled = false;});
          pendingShelfImages--;
          save.disabled = pendingShelfImages > 0;
        }
      };
      file.onchange = this.localAction(dialog, async () => {
        const selected = file.files[0];
        if (!selected) return;
        try {
          if (selected.size > 20 * 1024 * 1024) throw new Error(tr("Die Bilddatei ist zu groß (maximal 20 MB)."));
          await useImage(selected);
        } finally {
          file.value = "";
        }
      });
      photo.onclick = this.localAction(dialog, () => this.camera("cover", useImage,
        mode === "spine" ? "Buchrücken fotografieren" : "Farbschnitt fotografieren"));
      remove.onclick = () => {draft[key] = "";showImage();};
      field.onchange = showImage;
      form.elements.title.addEventListener("change", showImage);
      showImage();
    }
    const persistCatalogCover = async (url, {preview=true}={}) => {
      if (!/^https:\/\//i.test(url)) throw new Error(tr("Keine gültige HTTPS-Coveradresse vorhanden."));
      let stored = "";
      let backendProblem = "";
      try {
        const fetched = await this.request("GET", "/cover-fetch?" + new URLSearchParams({url}));
        if (fetched?.optimized && /^data:image\/(?:jpeg|png|webp);base64,/i.test(fetched.data || "") && fetched.data.length <= 85_000) {
          // Backend already resized and checked this image. Avoid a second
          // potentially failing Safari decode() on iOS and macOS.
          stored = fetched.data;
        } else if (fetched?.data) {
          stored = await shrinkCover(fetched.data);
        } else {
          backendProblem = "Der Bildserver lieferte keine Bilddaten.";
        }
      } catch (error) {backendProblem = errorMessage(error);}
      if (!stored) {
        try {stored = await remoteCover(url);} catch (error) {
          backendProblem += " Browser-Fallback: " + errorMessage(error);
        }
      }
      if (!stored) throw new Error(tr("Cover konnte nicht übernommen werden. ") + (backendProblem ||
        "Der Browser konnte das Bild nicht direkt abrufen. Bitte die Bilddatei speichern und unter ‚Datei auswählen‘ hinzufügen."));
      if (preview) previewCover(stored);
      return stored;
    };
    const showExistingMatches = (isbn, catalogResults = [], phase = "complete") => {
      const container = query("scanMatches");
      if (!container) return 0;
      container.replaceChildren();
      const scanned = canonicalIsbn(isbn);
      if (!scanned || deliberatelySeparate) return 0;
      // A scan may match the exact edition, or a book without an ISBN by title/author.
      // Do not match only an author, or a generic substring of a title.
      const matches = [];
      const seen = new Set();
      const candidates = (catalogResults || []).filter(match => match?.title);
      const draftTitle = form.elements.title.value.trim();
      const draftAuthor = form.elements.author.value.trim();
      if (draftTitle) candidates.push({title:draftTitle, author:draftAuthor});
      for (const existing of this.state.books) {
        if (existing.id === book.id) continue;
        const exactIsbn = canonicalIsbn(existing.isbn) === scanned;
        let sameWork = false;
        for (const item of candidates) {
          const titleMatches = workTitle(item.title) && workTitle(item.title) === workTitle(existing.title);
          const authorMatches = !!(norm(item.author) && norm(existing.author) &&
            (norm(item.author) === norm(existing.author) ||
             norm(item.author).split(" ").at(-1) === norm(existing.author).split(" ").at(-1) &&
             norm(item.author).split(" ").length > 1 && norm(existing.author).split(" ").length > 1));
          if (titleMatches && authorMatches) {sameWork=true;break;}
        }
        if ((exactIsbn || sameWork) && !seen.has(existing.id)) {
          seen.add(existing.id);
          matches.push({existing,exactIsbn});
        }
      }
      if (!matches.length) {
        const title = document.createElement("h3");
        title.textContent = phase === "pending" ? tr("ISBN erkannt – Bestand wird geprüft") :
          tr("Keine eindeutige Übereinstimmung im Bestand");
        const message = document.createElement("p");
        message.textContent = phase === "pending" ?
          `ISBN ${scanned} erkannt. Wir prüfen zuerst eure Bibliothek und die Katalogdaten. Bitte kurz warten – noch nichts speichern.` :
          phase === "failed" ?
          "Der Online-Katalog ist nicht erreichbar. Ohne passende gespeicherte ISBN kann ein vorhandenes Buch deshalb nicht sicher erkannt werden. Bitte den Bestand vor dem Anlegen manuell prüfen." :
          "Für diese ISBN wurde kein vorhandenes Buch eindeutig gefunden. Bücher ohne gespeicherte ISBN lassen sich nur zuordnen, wenn der Katalog passende Angaben zu Titel und Autor liefert.";
        container.append(title,message);
        if (phase !== "pending") {
          const proceed = document.createElement("button");
          proceed.type = "button";
          proceed.textContent = tr("Als neue Ausgabe fortfahren");
          proceed.onclick = () => {
            scanDecisionPending = false;
            deliberatelySeparate = true;
            container.replaceChildren();
            const notice = document.createElement("p");
            notice.className = "catalog-success";
            notice.textContent = "Neue Ausgabe ausgewählt. Bitte vor dem Speichern die Buchdaten prüfen.";
            container.append(notice);
          };
          container.append(proceed);
        }
        dialog.scrollTop = 0;
        return 0;
      }
      const title = document.createElement("h3");
      title.textContent = tr("Dieses Buch könnte bereits vorhanden sein");
      const explain = document.createElement("p");
      explain.textContent = "Bitte prüfe vor dem Anlegen, ob einer dieser Einträge dein gescanntes Buch ist. Auch Sonderausgaben und eBooks können denselben Titel tragen.";
      container.append(title,explain);
      for (const {existing,exactIsbn} of matches) {
        const row = document.createElement("article");
        row.className = "scan-existing-card";
        const info = document.createElement("div");
        const bookTitle = document.createElement("strong");
        bookTitle.textContent = existing.title || tr("Buch ohne Titel");
        const attributes = document.createElement("p");
        attributes.textContent = [existing.author,existing.collection,existing.edition,existing.format,
          existing.isbn ? `ISBN ${existing.isbn}` : "ISBN fehlt",
          [existing.room,existing.bookcase,existing.shelf].filter(Boolean).join(" / ")].filter(Boolean).join(" · ");
        const reason = document.createElement("span");
        reason.className = exactIsbn ? "catalog-exact" : "catalog-warning";
        reason.textContent = exactIsbn ? tr("Gleiche ISBN") : tr("Gleicher Titel und Autor – Ausgabe prüfen");
        info.append(bookTitle,attributes,reason);
        const update = document.createElement("button");
        update.type = "button";
        update.className = "primary";
        update.textContent = tr("Diesen Datensatz aktualisieren");
        update.onclick = () => {
          activeScanToken++;
          scanDecisionPending = false;
          // Keep ratings, location, special-edition data and covers unchanged.
          // A conflicting existing ISBN is never silently overwritten.
          this.showEditor({...existing, isbn:existing.isbn || scanned}, false, scanned);
          this.say("Vorhandenen Eintrag geöffnet. ISBN und Katalogdaten prüfen, dann speichern.");
        };
        row.append(info,update);
        container.append(row);
      }
      const actions = document.createElement("div");
      actions.className = "scan-existing-actions";
      const separate = document.createElement("button");
      separate.type = "button";
      separate.textContent = tr("Nein, weitere Ausgabe separat anlegen");
      separate.onclick = () => {
        scanDecisionPending = false;
        deliberatelySeparate = true;
        container.replaceChildren();
        const notice = document.createElement("p");
        notice.className = "catalog-success";
        notice.textContent = "Neue Ausgabe ausgewählt. Bestehende Einträge bleiben unverändert. Daten prüfen und anschließend speichern.";
        container.append(notice);
      };
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = tr("Abbrechen");
      close.onclick = () => dialog.close();
      actions.append(separate,close);
      container.append(actions);
      dialog.scrollTop = 0;
      return matches.length;
    };
    const onScannedIsbn = async isbn => {
      // Never silently create a record after a scan: the decision is shown first.
      const scanToken = ++activeScanToken;
      const normalized = canonicalIsbn(isbn);
      if (!/^(978|979)\d{10}$/.test(normalized)) throw new Error(tr("Keine gültige ISBN erkannt."));
      scannedIsbn = normalized;
      deliberatelySeparate = false;
      scanDecisionPending = true;
      form.elements.isbn.value = normalized;
      const exact = showExistingMatches(normalized, [], "pending");
      if (exact) {
        // Display local ISBN duplicates immediately, even if the catalogue is offline.
        showExistingMatches(normalized, [], "complete");
      }
      try {
        const matches = await lookup(normalized);
        if (scanToken === activeScanToken && !deliberatelySeparate) {
          showExistingMatches(normalized, matches, "complete");
        }
      } catch (error) {
        if (scanToken === activeScanToken && !deliberatelySeparate) {
          showExistingMatches(normalized, [], "failed");
        }
        // The local decision remains visible; catalogue errors are displayed there.
      }
    };
    const lookup = async (isbn, coverOnly = false) => {
      const found = query("found");
      if(coverOnly) coverResults.append(found);
      else query("scanMatches").after(found);
      found.textContent = tr("Katalogsuche läuft …");
      if(coverOnly) found.scrollIntoView({behavior:"smooth",block:"nearest"});
      const params = new URLSearchParams();
      if (isbn) params.set("isbn", isbn);
      if (form.elements.title.value.trim()) params.set("title",form.elements.title.value.trim());
      const [firstAuthor] = authorNames(form.elements.author.value);
      if (firstAuthor) params.set("author",firstAuthor);
      const result = await this.request("GET", "/lookup?" + params);
      found.replaceChildren();
      const summary = document.createElement("p");
      summary.className = "catalog-summary";
      summary.textContent = statusText(result.source_status) || tr("Keine Datenquelle aktiviert");
      found.append(summary);
      const matches = [...(result.results || []), ...(result.work_candidates || [])].filter(x => !coverOnly || x.cover_url);
      if (!matches.length) {
        const noResults = document.createElement("p");
        noResults.className = "catalog-empty";
        noResults.textContent = result.unavailable ? tr("Katalogquellen nicht erreichbar. Status oben prüfen.") :
          coverOnly ? tr("Kein Cover gefunden. Du kannst ein eigenes Bild hochladen.") :
          tr("Kein passender Katalogtreffer. Buchdaten können manuell ergänzt werden.");
        found.append(noResults);
      }
      if(coverOnly) found.scrollIntoView({behavior:"smooth",block:"nearest"});
      for (const match of matches) {
        const card = document.createElement("article");
        card.className = "catalog-card";
        const head = document.createElement("div");
        head.className = "catalog-card-head";
        if (match.cover_url && /^https:\/\//.test(match.cover_url)) {
          const thumbnail = document.createElement("img");
          thumbnail.src = match.cover_url;
          thumbnail.alt = "Vorgeschlagenes Cover – Ausgabe prüfen";
          thumbnail.referrerPolicy = "no-referrer";
          head.append(thumbnail);
        }
        const description = document.createElement("div");
        const label = document.createElement("strong");
        label.textContent = match.title || tr("Unbenanntes Buch");
        const sub = document.createElement("p");
        sub.textContent = [match.author,match.publisher,match.source].filter(Boolean).join(" · ");
        const reliability = document.createElement("span");
        reliability.className = match.match_kind === "exact_isbn" ? "catalog-exact" : "catalog-warning";
        reliability.textContent = match.match_kind === "exact_isbn" ? tr("ISBN exakt übereinstimmend") :
          match.match_kind === "edition_candidate" ? tr("Konkrete Katalogausgabe – bitte abgleichen") :
          tr("Werk ähnlich – Ausgabe nicht bestätigt");
        description.append(label, sub, reliability);
        head.append(description);
        const options = document.createElement("div");
        options.className = "catalog-choices";
        const choices = [];
        for (const [key, value] of Object.entries(match)) {
          if (!Object.hasOwn(fields,key) || key === "cover" || !value || !form.elements[key]) continue;
          if (coverOnly) continue;
          const field = document.createElement("label");
          field.className = "catalog-choice";
          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = key === "isbn" || (key !== "cover_url" && !form.elements[key].value);
          const content = document.createElement("span");
          const fieldName = document.createElement("strong");
          fieldName.textContent = key === "cover_url" ? tr("Cover herunterladen (lokal, komprimiert)") : fields[key];
          const fieldValue = document.createElement("small");
          fieldValue.textContent = key === "cover_url" ? tr("Dieses Bild lokal als WebP speichern") : String(value);
          content.append(fieldName,fieldValue);
          if (key === "isbn" && match.match_kind !== "exact_isbn") {
            const caution = document.createElement("em");
            caution.textContent = "ISBN dieser Ausgabe prüfen, nicht automatisch bestätigt";
            content.append(caution);
          }
          field.append(input,content);
          options.append(field);
          choices.push([key, value, input]);
        }
        const show = document.createElement("button");
        show.type = "button";
        show.className = "catalog-show";
        show.textContent = tr("Gefundene Felder auswählen");
        show.onclick = () => {options.hidden = !options.hidden;show.textContent = options.hidden ? tr("Gefundene Felder auswählen") : tr("Felder einklappen");};
        options.hidden = true;
        // Show the cover independently from the expandable metadata checklist.
        const directCover = match.cover_url && /^https:\/\//i.test(match.cover_url) ? document.createElement("button") : null;
        // The direct cover action is a complete choice, not merely a preview.
        // Keep that choice per result so applying metadata never asks again.
        const coverDecision = {status: "unselected"};
        if (directCover) {
          directCover.type = "button";
          directCover.className = "catalog-cover-apply";
          directCover.textContent = tr("Dieses Cover übernehmen");
          directCover.onclick = this.localAction(dialog, async () => {
            directCover.disabled = true;
            directCover.textContent = tr("Cover wird heruntergeladen …");
            try {
              const stored = await persistCatalogCover(match.cover_url, {preview:false});
              draft.cover = stored;
              // The direct action is final; no second preview confirmation.
              showCover();
              coverDecision.status = "accepted";
              directCover.textContent = tr("✓ Cover übernommen");
              directCover.classList.add("done");
              const coverCheck = choices.find(([key]) => key === "cover_url");
              if (coverCheck) coverCheck[2].checked = false;
            } catch (err) {
              directCover.textContent = tr("Dieses Cover übernehmen");
              throw err;
            } finally {directCover.disabled = false;}
          });
        }
        const apply = document.createElement("button");
        apply.type = "button";
        apply.className = "primary";
        apply.textContent = tr("Ausgewählte Daten übernehmen");
        apply.onclick = this.localAction(dialog, async () => {
          const selected = choices.filter(([, ,input]) => input.checked);
          if (!selected.length) throw new Error(tr("Bitte zunächst mindestens ein Feld auswählen."));
          const proposedIsbn = selected.find(([key]) => key === "isbn");
          if (proposedIsbn && canonicalIsbn(form.elements.isbn.value) &&
              canonicalIsbn(form.elements.isbn.value) !== canonicalIsbn(proposedIsbn[1]) &&
              !await this.confirmStyled("Die vorgeschlagene ISBN unterscheidet sich von der gespeicherten. Bist du sicher, dass es dieselbe Ausgabe ist?",{cancel:"Nicht übernehmen",accept:"Trotzdem übernehmen",danger:false})) return;
          apply.disabled = true;
          apply.textContent = tr("Übernahme läuft …");
          try {
            // Download BEFORE applying any metadata; avoid half-finished form changes on failure.
            const chosenCover = selected.find(([key]) => key === "cover_url");
            // An already accepted cover must neither be fetched nor confirmed again.
            // A previously discarded choice remains discarded for this result.
            const fetchCover = chosenCover && coverDecision.status === "unselected";
            if (fetchCover) {
              await persistCatalogCover(chosenCover[1]);
              coverDecision.status = "preview";
              pendingCatalogDecision = coverDecision;
            }
            for (const [key,value] of selected) {
              // cover_url is handled by the separate cover workflow. Never
              // overwrite it with the remote URL when applying metadata.
              if (key !== "cover_url") form.elements[key].value = String(value);
            }
            showCover();
            found.replaceChildren();
            const msg = document.createElement("p");
            msg.className = "catalog-success";
            msg.textContent = tr("Daten übernommen") + (fetchCover ? ", Cover zur Bestätigung in Vorschau" : "") + ". Bitte jetzt das Buch speichern.";
            found.append(msg);
          } finally {apply.disabled = false;apply.textContent = tr("Ausgewählte Daten übernehmen");}
        });
        options.append(apply);
        card.append(head);
        if (directCover) card.append(directCover);
        if (!coverOnly) card.append(show,options);
        else if (!directCover) card.append(options);

        found.append(card);
      }
      return matches;
    };
    query("lookup").onclick = this.localAction(dialog, () => lookup(form.elements.isbn.value.trim()));
    query("coverLookup").onclick = this.localAction(dialog, () => lookup(form.elements.isbn.value.trim(), true));
    form.elements.isbn.addEventListener("change", () => {
      const isbn = form.elements.isbn.value.trim();
      if (isbn && isbn !== (book.isbn || "")) this.run(() => onScannedIsbn(isbn), dialog.querySelector("[data-error]"));
    });
    query("isbnScan").onclick = () => {this.say(tr("ISBN-Scanner wird gestartet …"));this.run(() => this.camera("isbn", isbn =>
      this.run(() => onScannedIsbn(isbn), dialog.querySelector("[data-error]"))),dialog.querySelector("[data-error]"));};
    if (scanImmediately) this.run(() => this.camera("isbn", isbn =>
      this.run(() => onScannedIsbn(isbn),dialog.querySelector("[data-error]"))));
    if (lookupIsbn) this.run(() => lookup(lookupIsbn), dialog.querySelector("[data-error]"));
    form.onsubmit = event => {
      event.preventDefault();
      if (pendingShelfImages) return;
      return this.run(async () => {
        const values=Object.fromEntries(new FormData(form));
        values.author=authorNames(values.author).join("; ");
        if (values.purchase_price) values.purchase_price = purchasePrice.valueAsNumber.toFixed(2);
        const publicationYear=values.published_year||"",publicationMonth=values.published_month||"";
        if(publicationMonth&&!publicationYear)throw new Error(tr("Bitte für den Erscheinungsmonat auch ein Jahr wählen."));
        delete values.published_year;delete values.published_month;
        const record = {...draft, ...values, published:publicationYear+(publicationMonth?`-${publicationMonth}`:"") || (String(draft.published||"").match(/^\d{4}(?:-\d{1,2})?$/)?"":draft.published||""), id:draft.id || uid()};
        if(record.collection==="__new__"){
          record.collection=(newCollection?.value||"").trim();
          if(!record.collection)throw new Error(tr("Bitte die neue Sammlung eingeben."));
        }
        if (!draft.id && scannedIsbn && scanDecisionPending) {
          throw new Error("Bitte zuerst den Bestandsabgleich oberhalb der Buchfelder bestätigen: vorhandenes Buch auswählen oder ausdrücklich als neue Ausgabe fortfahren.");
        }
        if (!draft.id && scannedIsbn && !deliberatelySeparate) {
          const catalogIsbn = canonicalIsbn(record.isbn);
          if (catalogIsbn && catalogIsbn === scannedIsbn && query("scanMatches")?.querySelector(".scan-existing-card")) {
            throw new Error("Bitte zuerst den möglichen Bestandstreffer auswählen oder ausdrücklich 'weitere Ausgabe separat anlegen' wählen.");
          }
        }
        if (!draft.id && !deliberatelySeparate) {
          const duplicates = this.state.books.filter(b => (record.isbn && canonicalIsbn(b.isbn) === canonicalIsbn(record.isbn)) ||
            (norm(b.title) === norm(record.title) && (!record.author || !b.author || norm(b.author) === norm(record.author))));
          if (duplicates.length) {
            const existing = duplicates[0];
            const sameMedium = !record.format || !existing.format || norm(record.format) === norm(existing.format);
            const decision = await this.confirmStyled(`Möglicher Bestandstreffer: „${existing.title}“ (${existing.format || "Format unbekannt"}).\n\nOK: Prüfen und nur fehlende ISBN/ASIN ergänzen.\nAbbrechen: Weiteres Exemplar separat anlegen.`,{cancel:"Weiteres Exemplar anlegen",accept:"Bestand prüfen",danger:false});
            if (decision) {
              if (!sameMedium || (existing.isbn && record.isbn && canonicalIsbn(existing.isbn) !== canonicalIsbn(record.isbn))) {
                throw new Error("Abweichendes Format oder abweichende ISBN: Bitte bestehendes Buch manuell prüfen. Nichts gespeichert.");
              }
              const updated = {...existing};
              for (const key of ["isbn","asin"]) if (!updated[key] && record[key]) updated[key] = record[key];
              await this.save(this.state.books.map(b => b.id === existing.id ? updated : b),this.state.ignored,[existing.id]);
              dialog.close();
              return;
            }
          }
        }
        record.title = record.title.trim();
        if (!record.title) throw new Error(tr("Bitte einen Titel eingeben."));
        if (arrivedOrder && record.purchase_source === "order:" + arrivedOrder.id && this.orderBookLinks(arrivedOrder).length) {
          throw new Error(tr("Diese Buchkarte oder Vorbestellung ist bereits verknüpft."));
        }
        const books = [...this.state.books];
        const index = books.findIndex(item => item.id === record.id);
        if (index < 0) books.push(record);
        else books[index] = record;
        const ignored = this.state.ignored.filter(key => index < 0 ||
          canonicalIsbn(this.state.books[index].isbn) === canonicalIsbn(record.isbn) || !JSON.parse(key).includes(record.id));
        await this.save(books, ignored, [record.id]);
        dialog.close();
      }, dialog.querySelector("[data-error]"));
    };
  }

  async showSettings() {
    let state;
    try {state = await this.request("GET","/sources");}
    catch (error) {throw new Error("Datenquellen konnten nicht geladen werden. Bitte die Version der Integration prüfen und Home Assistant neu starten. " + (error?.body?.message || error?.message || "HTTP-Fehler"));}
    const dialog = this.modal("Datenquellen", localizeHtml`<p>Bei jeder Suche werden alle aktivierten Quellen abgefragt. Google Books bleibt ohne API-Schlüssel ausgeschaltet. Zugangsdaten werden nicht im Bibliotheks-Export gespeichert.</p><form id="sourcesForm" class="settings-form">
      <label class="check-row"><input type="checkbox" name="open_library" ${state.open_library ? "checked":""}><span>Open Library – ohne Anmeldung</span></label>
      <label class="check-row"><input type="checkbox" name="google_books" ${state.google_books ? "checked":""}><span>Google Books – optional</span></label>
      <label>Google-Books-API-Schlüssel<input type="password" name="google_key" autocomplete="off" placeholder="${state.google_key_set?"Schlüssel gespeichert – leer lassen zum Behalten":"Optionalen API-Schlüssel eintragen"}"></label>
      <label class="check-row"><input type="checkbox" name="clear_key"><span>Gespeicherten Google-Schlüssel entfernen</span></label>
      <p class="muted">Die Datenquellen werden unabhängig voneinander geprüft. Ein Fehler stoppt andere Quellen nicht.</p>
      <p class="muted">${state.can_edit ? tr("Einstellungen können gespeichert werden.") : "Änderungen an API-Schlüsseln sind nur für Home-Assistant-Administratoren möglich. Bitte als Administrator anmelden."}</p>
      </form><div class="editor-toolbar dialog-actions"><button class="primary" type="submit" form="sourcesForm" ${state.can_edit ? "" : "disabled"}>Einstellungen speichern</button><button type="button" data-editor-close>Abbrechen</button></div>`);
    dialog.querySelector("[data-editor-close]").onclick=()=>dialog.requestClose();
    dialog.querySelector("form").onsubmit = event=>{event.preventDefault();this.run(async()=>{
      const form=dialog.querySelector("form");
      await this.request("POST","/sources",{open_library:form.elements.open_library.checked,google_books:form.elements.google_books.checked,google_key:form.elements.google_key.value,clear_key:form.elements.clear_key.checked});
      dialog.close();this.say(tr("Datenquellen gespeichert."));
    },dialog.querySelector("[data-error]"));};
  }

  showDuplicates() {
    if (!this.state) return;
    const pairs = duplicatePairs(this.state.books,this.state.ignored);
    const dialog = this.modal(tr("Mögliche Duplikate"), pairs.length ? markup('<div id="pairs"></div>') :
      markup('<p>Keine offenen Paare mit gleicher ISBN.</p>'));
    const list = dialog.querySelector("#pairs");
    for (const [a,b] of pairs) {
      const row = document.createElement("article");
      row.innerHTML = localizeHtml`<div><strong>${esc(a.title)}</strong> und <strong>${esc(b.title)}</strong>
        <p>${esc([a.edition,b.edition,a.isbn || b.isbn].filter(Boolean).join(" · "))}</p></div>
        <button>Prüfen</button><button>Beide behalten</button>`;
      const [review,keep] = row.querySelectorAll("button");
      review.onclick = () => this.showMerge(a,b);
      keep.onclick = this.localAction(dialog, async () => {
        await this.save(this.state.books, [...this.state.ignored,pairKey(a,b)]);
        this.showDuplicates();
      });
      list.append(row);
    }
  }

  showMerge(a,b) {
    const dialog = this.modal(tr("Datensätze vergleichen"), localizeHtml`
      <div class="filters"><div>${image(a)}${esc(a.title)}</div><div>${image(b)}${esc(b.title)}</div></div>
      <form><label>Datensatz behalten<select name="target"><option value="a">Links</option><option value="b">Rechts</option></select></label>
      <div id="compare"></div><div class="filters"><button type="button" id="back">Zurück</button>
      <button class="primary" type="submit">Zusammenführen prüfen</button></div></form>`);
    const form = dialog.querySelector("form"), compare = dialog.querySelector("#compare");
    const changed = Object.keys(fields).filter(key => (a[key] || "") !== (b[key] || ""));
    const short = (book,key) => key === "cover" ? (book[key] ? "Eigenes Bild" : "Kein eigenes Bild") : (book[key] || "Leer");
    function options() {
      compare.innerHTML = changed.map(key => localizeHtml`<label>${fields[key]}
        <select name="${key}"><option value="a">Links · ${esc(short(a,key))}</option>
        <option value="b">Rechts · ${esc(short(b,key))}</option>${key === "tags" ? markup('<option value="both">Tags kombinieren</option>') : ""}</select></label>`).join("");
      changed.forEach(key => form.elements[key].value = form.elements.target.value);
    }
    options();
    form.elements.target.onchange = options;
    dialog.querySelector("#back").onclick = () => this.showDuplicates();
    const revision = this.state.revision;
    form.onsubmit = event => {
      event.preventDefault();
      const keep = form.elements.target.value === "a" ? a : b;
      const remove = keep === a ? b : a;
      const result = {...keep};
      for (const key of changed) {
        const choice = form.elements[key].value;
        result[key] = choice === "both" ? [...new Set([...tags(a[key]),...tags(b[key])])].join("; ") :
          (choice === "a" ? a[key] : b[key]) || "";
      }
      const confirm = this.modal(tr("Zusammenführung bestätigen"), localizeHtml`
        <p>Aus den beiden Datensätzen wird ein Buch.</p>${image(result)}
        <dl>${Object.entries(fields).filter(([key]) => key !== "cover" && result[key]).map(([key,label]) =>
          localizeHtml`<dt>${tr(label)}</dt><dd>${esc(result[key])}</dd>`).join("")}</dl>
        <button id="reconsider">Zurück</button><button id="apply" class="primary">Zusammenführen</button>`);
      confirm.querySelector("#reconsider").onclick = () => this.showMerge(a,b);
      confirm.querySelector("#apply").onclick = this.localAction(confirm, async () => {
        if (revision !== this.state.revision) throw new Error("Bestand geändert. Bitte das Paar erneut öffnen.");
        await this.save(this.state.books.filter(book => book.id !== remove.id)
          .map(book => book.id === keep.id ? result : book),
          this.state.ignored.filter(key => !JSON.parse(key).some(id => id === remove.id || id === keep.id)));
        this.showDuplicates();
      });
    };
  }

  showBulk() {
    if (!this.selected.size) return;
    const ids = new Set(this.selected);
    const selectedBooks = this.state.books.filter(book => ids.has(book.id));
    const valuesFor = key => [...new Set([
      ...(this.locationPresets?.[key] || []),
      ...this.state.books.map(book => book[key]).filter(value => typeof value === "string" && value.trim())
    ])].sort((a,b) => a.localeCompare(b,"de",{numeric:true}));
    const formatChoices = ["Hardcover","Paperback","Taschenbuch","eBook","Hörbuch","Sonstiges"];
    const choicesFor = key => key === "format" ? [...new Set([...formatChoices,...valuesFor("format")])] : valuesFor(key);
    const bulkField = (key,label) => {
      const entries = choicesFor(key);
      return localizeHtml`<div class="bulk-field"><label for="bulk-${key}">${esc(tr(label))}</label>
        <select id="bulk-choice-${key}" data-bulk-pick="${key}" aria-label="Vorhandenen Wert für ${esc(label)} wählen">
          <option value="">— Keine Änderung —</option>
          ${entries.map(value => localizeHtml`<option value="${esc(value)}">${esc(value)}</option>`).join("")}
        </select>
        <input id="bulk-${key}" name="${key}" type="text" value="" placeholder="Leer lassen = nicht ändern" autocomplete="off">
      </div>`;
    };
    const bulkStatusOptions = ["Ungelesen","Lese ich","Gelesen","Abgebrochen"];
    const statusChoices = [...new Set([...bulkStatusOptions,...this.state.books.map(book => book.status).filter(value => typeof value === "string" && value.trim() && norm(value) !== "sub")])];
    const bulkStatusField = localizeHtml`<div class="bulk-field"><label for="bulk-status">Lesestatus</label>
      <select id="bulk-status" name="status" aria-label="Lesestatus für ausgewählte Bücher">
        <option value="">— Keine Änderung —</option>
        ${statusChoices.map(value => localizeHtml`<option value="${esc(value)}">${esc(value)}</option>`).join("")}
      </select></div>`;
    const tagsAvailable = [...new Set([
      ...(this.locationPresets?.tags || []),
      ...this.state.books.flatMap(book => tags(book.tags))
    ])].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
    const tagPicker = key => localizeHtml`<select data-bulk-tag="${key}" aria-label="Vorhandenen Tag zum ${key === "add" ? "Hinzufügen" : "Entfernen"} auswählen">
        <option value="">— Kein Tag —</option>
        ${tagsAvailable.map(value=>localizeHtml`<option value="${esc(value)}">${esc(value)}</option>`).join("")}
      </select>`;
    const dialog = this.modal(`${ids.size} Bücher bearbeiten`, localizeHtml`<form id="bulkEdit" class="bulk-form">
      <p class="muted bulk-intro">Nur Felder mit einem eingetragenen Wert werden bei den ausgewählten Büchern geändert. Leere Felder bleiben unverändert.</p>
      <section class="bulk-section"><h3>Ausgabe</h3><p class="muted">Format und Ausgabe nur ändern, wenn alle markierten Bücher wirklich dieselbe Angabe erhalten sollen.</p>
        <div class="bulk-grid">${bulkField("format","Format")}${bulkField("edition","Ausgabe / Edition")}</div></section>
      <section class="bulk-section"><h3>Lesestatus</h3><p class="muted">Nur ändern, wenn alle ${ids.size} ausgewählten Bücher denselben Lesestatus erhalten sollen.</p>
        <div class="bulk-grid">${bulkStatusField}</div></section>
      <section class="bulk-section"><h3>Standort</h3><p class="muted">Zimmer, Regal und Fach unabhängig voneinander ändern.</p>
        <div class="bulk-grid">${bulkField("room","Zimmer")}${bulkField("bookcase","Regal")}${bulkField("shelf","Fach")}</div></section>
      <section class="bulk-section"><h3>Tags</h3><p class="muted">Tags werden ergänzt bzw. entfernt, andere Tags bleiben erhalten.</p>
        <div class="bulk-grid">
          <div class="bulk-field"><label for="bulk-add">Tags hinzufügen</label>${tagPicker("add")}<input id="bulk-add" name="add" placeholder="Tags mit Semikolon trennen"></div>
          <div class="bulk-field"><label for="bulk-remove">Tags entfernen</label>${tagPicker("remove")}<input id="bulk-remove" name="remove" placeholder="Tags mit Semikolon trennen"></div>
        </div></section>
      <footer class="bulk-actions"><button class="primary" type="submit">Auf ${ids.size} Bücher anwenden</button><button type="button" data-bulk-cancel>Abbrechen</button></footer></form>`);
    const form = dialog.querySelector("#bulkEdit");
    this.attachEditorEnterDismiss(form);
    dialog.querySelector("[data-bulk-cancel]").onclick = () => dialog.requestClose();
    form.querySelectorAll("[data-bulk-pick]").forEach(select => {
      select.onchange = () => {
        if (!select.value) return;
        const field = form.elements[select.dataset.bulkPick];
        field.value = select.value;
        field.dispatchEvent(new Event("input",{bubbles:true}));
      };
    });
    form.querySelectorAll("[data-bulk-tag]").forEach(select => {
      select.onchange = () => {
        if (!select.value) return;
        const field = form.elements[select.dataset.bulkTag];
        field.value = [...new Set([...tags(field.value),select.value])].join("; ");
        select.value = "";
      };
    });
    form.onsubmit = event => {
      event.preventDefault();
      return this.run(async () => {
        const update = Object.fromEntries(new FormData(form));
        const changed = ["status","format","edition","room","bookcase","shelf"].filter(key => typeof update[key] === "string" && update[key].trim());
        const additions = tags(update.add), removals = tags(update.remove).map(tag => tag.toLocaleLowerCase());
        if (!changed.length && !additions.length && !removals.length) throw new Error("Bitte mindestens ein Feld ändern oder einen Tag angeben.");
        const summary = [
          ...changed.map(key => `${fields[key] || key}: ${update[key].trim()}`),
          ...(additions.length ? [`Tags hinzufügen: ${additions.join(", ")}`] : []),
          ...(removals.length ? [`Tags entfernen: ${removals.join(", ")}`] : [])
        ].join("\n");
        if (!await this.confirmStyled(`Die folgenden Änderungen auf ${ids.size} Bücher anwenden?\n\n${summary}\n\nBestehende Angaben in den geänderten Feldern werden ersetzt.`,{cancel:"Zurück",accept:"Änderungen anwenden",danger:false})) return;
        const books = this.state.books.map(book => {
          if (!ids.has(book.id)) return book;
          const next = {...book};
          for (const key of changed) next[key] = update[key].trim();
          if (additions.length || removals.length) {
            const remaining = [...tags(book.tags),...additions].filter(tag => !removals.includes(tag.toLocaleLowerCase()));
            next.tags = [...new Map(remaining.map(tag => [tag.toLocaleLowerCase(),tag])).values()].join("; ");
          }
          return next;
        });
        await this.save(books,this.state.ignored,[...ids]);
        dialog.close();
      }, dialog.querySelector("[data-error]"));
    };
  }

  download(name,content,mime) {
    const url = URL.createObjectURL(new Blob([content],{type:mime}));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    this.shadowRoot.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url),60000);
  }

  backupJson() {
    const {books, ignored, purchases} = this.state;
    return JSON.stringify({format:"private_library", version:1, books, ignored,
      ...(purchases ? {purchases:{orders:{}, subscriptions:{}, wishlist:{}, ...purchases}} : {})});
  }

  async restoreBackup(backup) {
    if (this.saving) throw new Error(tr("Es wird bereits gespeichert."));
    this.saving = true;
    try {
      const revision = this.state.revision;
      const payload = {revision, books:backup.books, ignored:backup.ignored};
      if (Object.hasOwn(backup, "purchases")) payload.purchases = backup.purchases;
      const source = JSON.stringify(payload);
      if (source.length < 48_000) {
        await this.request("POST", "", payload);
      } else {
        const id = uid();
        let index = 0;
        for (let offset = 0; offset < source.length; index++) {
          let end = Math.min(offset + 48_000, source.length);
          // Keep supplementary Unicode characters together across JSON chunks.
          const code = source.charCodeAt(end - 1);
          if (end < source.length && code >= 0xD800 && code <= 0xDBFF) end--;
          await this.request("POST", "/restore", {
            id, index, revision, fragment:source.slice(offset, end), final:end === source.length
          });
          offset = end;
        }
      }
      this.selected.clear();
      await this.refresh();
    } finally {this.saving = false;}
  }

  showTransfer() {
    if (!this.state) return;
    const dialog = this.modal("Import & Backup", localizeHtml`<div class="transfer-layout">
      <section class="transfer-panel"><h3>Importieren</h3>
        <label class="file">CSV-Datei öffnen<input id="import" type="file" accept=".csv,.tsv,text/csv"></label>
        <label class="file">JSON-Backup öffnen<input id="restore" type="file" accept=".json,application/json"></label>
      </section><section class="transfer-panel"><h3>Exportieren & Sichern</h3>
        <button id="csv" type="button">CSV exportieren</button>
        <button id="backup" class="primary" type="button">JSON-Backup speichern</button>
      </section></div><p class="muted transfer-note">JSON-Backups enthalten auch eigene Cover. Der CSV-Export enthält die Buchfelder.</p>`);
    dialog.querySelector("#csv").onclick = () => this.download("bibliothek.csv",exportCsv(this.state.books),"text/csv;charset=utf-8");
    dialog.querySelector("#backup").onclick = () => this.download("bibliothek-backup.json",
      this.backupJson(),"application/json");
    dialog.querySelector("#import").onchange = this.localAction(dialog, async () => {
      const file = dialog.querySelector("#import").files[0];
      if (file) this.showImport(parseCsv(await file.text()));
    });
    dialog.querySelector("#restore").onchange = this.localAction(dialog, async () => {
      const file = dialog.querySelector("#restore").files[0];
      if (!file) return;
      const backup = JSON.parse(await file.text());
      if (backup.format !== "private_library" || backup.version !== 1 ||
        !Array.isArray(backup.books) || !Array.isArray(backup.ignored)) throw new Error(tr("Dieses Backup-Format wird nicht erkannt."));
      const restore = this.modal(tr("Backup wiederherstellen"), localizeHtml`<p>${backup.books.length} ${tr("Bücher im Backup.")} ${tr("Die Wiederherstellung ersetzt den aktuellen Buchbestand.")}</p>
        <p>${tr(Object.hasOwn(backup, "purchases") ? "Dieses Backup ersetzt auch Buch-Abos und Vorbestellungen." :
          "Dieses Backup stellt den Buchbestand wieder her. Buch-Abos und Vorbestellungen bleiben erhalten.")}</p>
        <button id="safe">Aktuellen Bestand zuerst sichern</button><button class="primary" id="apply">Bestand ersetzen</button>`);
      restore.querySelector("#safe").onclick = () => this.download("bibliothek-vor-wiederherstellung.json",
        this.backupJson(),"application/json");
      restore.querySelector("#apply").onclick = this.localAction(restore, async () => {
        await this.restoreBackup(backup);
        restore.close();
      });
    });
  }

  // READO read-history CSV: update existing records only, never import new copies.
  showReadingDatesImport(parsed) {
    const [headers, ...rows] = parsed;
    const headerKey = value => String(value || "").replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const column = key => headers.findIndex(value => headerKey(value) === headerKey(key));
    const indexes = Object.fromEntries(["title","authors","primaryLookupId","finishedOn","status"].map(key => [key,column(key)]));
    if (["title","primaryLookupId","finishedOn"].some(key => indexes[key] < 0))
      throw new Error("Die READO-Datei benötigt Titel, Kennung und Lesedatum (finishedOn).");
    const field = (row,key) => String(row[indexes[key]] || "").trim();
    const normText = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase().replace(/&/g," und ").replace(/[^a-z0-9]+/g, " ").trim();
    const normId = value => String(value || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    const isbnId = value => /^(?:\d{10}|\d{13}|\d{9}X)$/.test(normId(value)) ? canonicalIsbn(value) : "";
    const authorKeys = value => authorNames(value).map(normText).filter(Boolean);
    const byIdentifier = new Map(), byTitle = new Map();
    for(const book of this.state.books) {
      for(const id of [isbnId(book.isbn),normId(book.asin)].filter(Boolean)) {
        if(!byIdentifier.has(id))byIdentifier.set(id,[]);
        if(!byIdentifier.get(id).includes(book))byIdentifier.get(id).push(book);
      }
      const title=normText(book.title);
      if(title){if(!byTitle.has(title))byTitle.set(title,[]);byTitle.get(title).push(book);}
    }
    const parsedRows=rows.map((row,sourceIndex)=>{
      const title=field(row,"title"), author=field(row,"authors"), rawId=field(row,"primaryLookupId"), date=field(row,"finishedOn");
      const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date+"T12:00:00Z")) &&
        new Date(date+"T12:00:00Z").toISOString().slice(0,10)===date;
      if(!date)return {title,author,date,sourceIndex,kind:"no-date"};
      if(!validDate)return {title,author,date,sourceIndex,kind:"invalid-date"};
      const ids=[isbnId(rawId),normId(rawId)].filter(Boolean);
      let candidates=[...new Set(ids.flatMap(id=>byIdentifier.get(id)||[]))];
      let matchMethod="ISBN/ASIN";
      if(!candidates.length){
        candidates=byTitle.get(normText(title)) || [];
        const authors=authorKeys(author);
        if(authors.length){
          const verified=candidates.filter(book=>authorKeys(book.author).some(name=>authors.includes(name)));
          if(verified.length){candidates=verified;matchMethod="Titel + Autor:in";}
          else candidates=candidates.filter(book=>!String(book.author||"").trim());
        }
        if(matchMethod==="ISBN/ASIN")matchMethod="Eindeutiger Titel";
      }
      return {title,author,date,sourceIndex,rawId,matchMethod,
        candidateIds:candidates.map(book=>book.id),assignedId:candidates.length===1?candidates[0].id:null,
        manuallyAssigned:false,kind:candidates.length>1?"ambiguous":candidates.length===0?"missing":"match"};
    });
    const booksById=new Map(this.state.books.map(book=>[String(book.id),book]));
    // Re-check on every manual assignment; two source rows must never silently update one book.
    const recalculate=()=>{
      const assignments=new Map();
      for(const row of parsedRows){
        if(row.kind==="no-date" || row.kind==="invalid-date")continue;
        const book=booksById.get(String(row.assignedId));
        row.bookId=book?.id || null;
        row.bookTitle=book?.title || "";
        row.previousDate=book?.read_at || "";
        row.matchMethod=row.manuallyAssigned?"Manuell zugeordnet":row.matchMethod;
        if(!book)row.kind=row.candidateIds.length?"ambiguous":"missing";
        else {
          row.kind=book.read_at && book.read_at!==row.date?"conflict":book.read_at===row.date?"already":"match";
          const key=String(book.id);
          assignments.set(key,(assignments.get(key)||0)+1);
        }
      }
      for(const row of parsedRows)if(row.bookId && assignments.get(String(row.bookId))>1)row.kind="duplicate";
    };
    recalculate();
    const count=kind=>parsedRows.filter(row=>row.kind===kind).length;
    const applicable=()=>parsedRows.filter(row=>row.kind==="match" || (row.kind==="conflict" && overwrite.checked));
    const dialog=this.modal(tr("READO-Lesedaten importieren"),localizeHtml`<div class="read-dates-import">
      <p>Vorhandene Bücher aktualisieren. <strong>Keine neuen Einträge.</strong> Cover, ISBN, Bewertung, Standort und Ausgabe bleiben unverändert.</p>
      <div class="read-dates-summary" id="readDatesSummary"></div>
      <label class="read-dates-choice"><input id="readDatesSetStatus" type="checkbox" checked> Zugeordnete Bücher als „Gelesen“ kennzeichnen</label>
      <label class="read-dates-choice"><input id="readDatesOverwrite" type="checkbox"> Bestehende abweichende Lesedaten überschreiben</label>
      <details id="readDatesResolve" open><summary><strong>Unklare Zuordnungen prüfen und manuell auswählen</strong></summary>
        <p class="muted">Suche nach Titel, Autor:in oder ISBN im vorhandenen Bestand. Bei mehreren Exemplaren die richtige Ausgabe auswählen. Nicht bestätigte Zuordnungen bleiben unangetastet.</p>
        <div id="readDatesUnresolved" class="read-dates-unresolved"></div></details>
      <details><summary>Alle Importzeilen und Ergebnisse ansehen</summary><div id="readDatesRows" class="read-dates-rows"></div></details>
      <div class="editor-toolbar"><button type="button" id="readDatesBackup">JSON-Backup herunterladen</button>
      <button type="button" id="readDatesSkipped">Nicht zugeordnete Titel als CSV</button>
      <button class="primary" type="button" id="readDatesCommit">Lesedaten übernehmen</button>
      <button type="button" data-editor-close>Abbrechen</button></div></div>`);
    const summary=dialog.querySelector("#readDatesSummary"), detail=dialog.querySelector("#readDatesRows");
    const unresolved=dialog.querySelector("#readDatesUnresolved"), commit=dialog.querySelector("#readDatesCommit");
    const overwrite=dialog.querySelector("#readDatesOverwrite"), setStatus=dialog.querySelector("#readDatesSetStatus");
    const unresolvedRows=()=>parsedRows.filter(row=>["ambiguous","missing","duplicate"].includes(row.kind));
    const showPreview=()=>{
      recalculate();
      summary.innerHTML=localizeHtml`<div><strong>${count("match")}</strong><span>Neue Enddaten</span></div>
        <div><strong>${count("conflict")}</strong><span class="read-dates-discrepancy">Datums&shy;abweichung${count("conflict")===1?"":"en"}</span></div>
        <div><strong>${count("already")}</strong><span>Bereits identisch</span></div>
        <div><strong>${unresolvedRows().length}</strong><span>Manuell prüfen</span></div>
        <div><strong>${count("no-date")+count("invalid-date")}</strong><span>Ohne gültiges Enddatum</span></div>`;
      commit.disabled=!applicable().length;
      commit.textContent=`${applicable().length} Lesedaten übernehmen`;
      detail.innerHTML=parsedRows.map(row=>localizeHtml`<p class="read-dates-row"><b>${esc(row.title)}</b> · ${esc(row.date||"Ohne Enddatum")}<br>
        <small>${esc(({match:"Treffer",conflict:"Datumskonflikt",already:"Bereits vorhanden",missing:"Nicht gefunden",ambiguous:"Mehrdeutig",duplicate:"Doppelte Zielzuordnung",'no-date':"Ohne Datum",'invalid-date':"Ungültiges Datum"})[row.kind])}
        ${row.bookTitle?` · ${esc(row.matchMethod)} → ${esc(row.bookTitle)}`:""}${row.previousDate?` · bisher: ${esc(row.previousDate)}`:""}</small></p>`).join("");
      renderUnresolved();
    };
    const searchMatches=(query,row)=>{
      const needle=normText(query);
      if(!needle)return row.candidateIds.map(id=>booksById.get(String(id))).filter(Boolean).slice(0,25);
      const tokens=needle.split(" ").filter(Boolean);
      return this.state.books.filter(book=>{
        const hay=normText([book.title,book.author,book.isbn,book.asin,book.series].filter(Boolean).join(" "));
        return tokens.every(token=>hay.includes(token));
      }).slice(0,40);
    };
    const renderUnresolved=()=>{
      unresolved.replaceChildren();
      const rowsToResolve=unresolvedRows();
      if(!rowsToResolve.length){const p=document.createElement("p");p.className="muted";p.textContent=tr("Keine offenen Zuordnungen.");unresolved.append(p);return;}
      for(const row of rowsToResolve){
        const panel=document.createElement("section");panel.className="read-dates-resolve-card";
        const title=document.createElement("strong");title.textContent=`${row.title} — ${row.author||"Autor:in unbekannt"}`;
        const meta=document.createElement("small");meta.textContent=`Enddatum: ${row.date} · ${row.kind==="duplicate"?"Mehrere CSV-Zeilen zeigen auf dasselbe Buch":row.kind==="ambiguous"?"Mehrere mögliche Bücher":"Kein eindeutiger Treffer"}`;
        const search=document.createElement("input");search.type="search";search.placeholder="Titel, Autor:in oder ISBN suchen";
        search.setAttribute("aria-label",`Bestandsbuch suchen für ${row.title}`);
        const select=document.createElement("select");select.setAttribute("aria-label",`Buch zuordnen: ${row.title}`);
        const updateOptions=()=>{
          const options=searchMatches(search.value,row);
          select.replaceChildren();
          const blank=document.createElement("option");blank.value="";blank.textContent=options.length?tr("Buch auswählen / nicht zuordnen"):tr("Keine passenden Bücher gefunden");select.append(blank);
          for(const book of options){const opt=document.createElement("option");opt.value=String(book.id);
            opt.textContent=[book.title,book.author,book.isbn||book.asin,book.edition||book.collection].filter(Boolean).join(" · ");
            if(String(row.assignedId)===String(book.id))opt.selected=true;select.append(opt);}
        };
        search.oninput=updateOptions;
        select.onchange=()=>{
          row.assignedId=select.value||null;row.manuallyAssigned=!!row.assignedId;
          if(!row.manuallyAssigned)row.matchMethod="Nicht zugeordnet";
          showPreview();
        };
        const fields=document.createElement("div");fields.className="read-dates-resolve-controls";
        fields.append(search,select);panel.append(title,meta,fields);
        unresolved.append(panel);updateOptions();
      }
    };
    overwrite.onchange=showPreview;setStatus.onchange=showPreview;showPreview();
    dialog.querySelector("#readDatesBackup").onclick=()=>this.download("bibliothek-vor-lesedaten-import.json",
      this.backupJson(),"application/json");
    dialog.querySelector("#readDatesSkipped").onclick=()=>{
      recalculate();
      const missed=parsedRows.filter(row=>["missing","ambiguous","duplicate"].includes(row.kind));
      const quote=x=>'"'+String(x??"").replace(/"/g,'""')+'"';
      const csv=["Titel;Autor;Enddatum;Grund",...missed.map(row=>[row.title,row.author,row.date,row.kind].map(quote).join(";"))].join("\r\n");
      this.download("lesedaten-nicht-zugeordnet.csv","\uFEFF"+csv,"text/csv;charset=utf-8");
    };
    commit.onclick=()=>this.run(async()=>{
      recalculate();
      const selected=applicable();
      if(!selected.length)return;
      const changes=new Map(selected.map(row=>[row.bookId,row.date]));
      if(!await this.confirmStyled(`${changes.size} vorhandene Bücher mit Lesedaten aktualisieren?\n\nNur das Lesedatum${setStatus.checked?' und der Lesestatus':''} wird geändert.\nVorher ein JSON-Backup herunterladen.`,
        {cancel:"Abbrechen",accept:"Lesedaten übernehmen",danger:false}))return;
      const updated=this.state.books.map(book=>{
        if(!changes.has(book.id))return book;
        return {...book,read_at:changes.get(book.id),...(setStatus.checked?{status:"Gelesen"}:{})};
      });
      await this.save(updated);
      dialog.close();
      this.say(`${changes.size} Lesedaten übernommen. ${unresolvedRows().length} Zuordnungen offen geblieben.`);
    },dialog.querySelector("[data-error]"));
  }

  showImport(parsed) {
    const headerNames=(parsed[0]||[]).map(value=>String(value||"").replace(/^\uFEFF/,"").toLowerCase().replace(/[^a-z0-9]/g,""));
    if(["finishedon","primarylookupid","title"].every(key=>headerNames.includes(key)))
      return this.showReadingDatesImport(parsed);
    if (parsed.length < 2) throw new Error("Die CSV benötigt eine Kopfzeile und mindestens einen Bucheintrag.");
    const [headers,...rows] = parsed;
    const normalize = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
    const aliases = {
      title:["book title","name","buchtitel"], author:["authors","autor","autoren","author name"], isbn:["isbn13","isbn10","isbn-13"],
      volume:["series number","number in the series","bandnummer","volume number"], series:["series name","reihenname"],
      status:["reading status","read status","readStatus","shelf status","lesestand","exclusive shelf"],
      rating:["my rating","user rating","stars"], room:["location","physical location","standort","ort"],
      cover_url:["cover","cover image URL","image url","coverUrl"], due:["return date","due date"]
    };
    const inputs = Object.entries(fields).filter(([key]) => !["cover","created_at","updated_at"].includes(key)).map(([key,label]) => {
      const candidates = [key,label,...(aliases[key] || [])].map(normalize);
      const selected = headers.findIndex(header => candidates.includes(normalize(header)));
      return localizeHtml`<label>${tr(label)}<select name="${key}"><option value="-1">Nicht übernehmen</option>
        ${headers.map((name,i) => localizeHtml`<option value="${i}" ${i === selected ? "selected" : ""}>${esc(name || `Spalte ${i+1}`)}</option>`).join("")}</select></label>`;
    }).join("");
    const dialog = this.modal(tr("CSV-Import prüfen"), localizeHtml`<form class="grid"><section class="import-mode">
      <strong>Importmodus</strong>
      <label><input type="radio" name="importMode" value="replace" checked> Bestehenden Bestand vollständig ersetzen (für euren Neuimport)</label>
      <label><input type="radio" name="importMode" value="append"> Nur neue Bücher ergänzen; mögliche Dubletten überspringen</label>
      <p>Vor dem Ersetzen bitte unter „Import & Backup“ ein JSON-Backup herunterladen.</p>
      <button type="button" id="backupBeforeImport">Aktuellen Bestand als JSON sichern</button>
      </section>${inputs}
      <section id="preview"></section><footer><button class="primary" id="commit">Importieren</button></footer></form>`);
    const form = dialog.querySelector("form"), preview = dialog.querySelector("#preview");
    dialog.querySelector("#backupBeforeImport").onclick = () => this.download("bibliothek-vor-neuimport.json",
      this.backupJson(),"application/json");
    const records = () => {
      const mapping = [...new FormData(form)].filter(([,index]) => Number(index) >= 0);
      return rows.map(row => {
        const book = Object.fromEntries(mapping.map(([key,index]) => [key,(row[index] || "").trim()]));
        if (book.status) book.status = statuses.get(book.status.toLocaleLowerCase()) || book.status;
        return book;
      });
    };
    const update = () => {
      const all = records();
      const valid = all.filter(book => book.title);
      const conflicts = importConflicts(this.state.books, valid).filter(row => row.conflict).length;
      const skipped = all.flatMap((book,i) => book.title ? [] : [i+2]);
      preview.innerHTML = localizeHtml`<p>${valid.length} von ${rows.length} Datensätzen können übernommen werden.
        ${form.elements.importMode.value === "append" ? `${conflicts} mögliche Dubletten würden übersprungen.` : `Der bisherige Bestand mit ${this.state.books.length} Einträgen wird ersetzt.`}
        ${skipped.length ? `Ohne Titel: Zeile ${skipped.join(", ")}.` : ""}</p>
        <details open><summary>Einträge ansehen</summary><ol class="preview">${valid.map(book =>
          localizeHtml`<li>${esc([book.title,book.author,book.isbn,book.status].filter(Boolean).join(" · "))}</li>`).join("")}</ol></details>`;
      dialog.querySelector("#commit").disabled = !valid.length;
    };
    form.onchange = update;
    update();
    form.onsubmit = event => {
      event.preventDefault();
      return this.run(async () => {
        const imported = records().filter(book => book.title).map(book => ({...book,id:uid()}));
        if (!imported.length) return;
        const mode = form.elements.importMode.value;
        const current = this.state.books;
        if (mode === "replace") {
          if (!await this.confirmStyled(`Den bisherigen Bestand mit ${current.length} Büchern durch ${imported.length} CSV-Einträge ersetzen?\n\nVorher unbedingt das JSON-Backup herunterladen. Nicht in der CSV enthaltene Änderungen und Cover gehen beim Ersetzen verloren.`,{cancel:"Abbrechen",accept:"Bestand ersetzen"})) return;
          await this.save(imported, []);
          dialog.close();
          this.say(`${imported.length} Bücher neu importiert. Alter Bestand ersetzt.`);
        } else {
          const conflicts = importConflicts(current, imported);
          const clean = conflicts.filter(row => !row.conflict).map(row => row.book);
          const skipped = conflicts.length - clean.length;
          if (!clean.length) throw new Error(`${skipped} mögliche Dubletten gefunden. Kein Eintrag übernommen.`);
          if (!await this.confirmStyled(`${clean.length} Bücher hinzufügen und ${skipped} mögliche Dubletten überspringen?\n\nSonderausgaben mit abweichender Sammlung oder Ausgabe bleiben eigenständig.`,{cancel:"Abbrechen",accept:"Bücher hinzufügen",danger:false})) return;
          await this.save([...current, ...clean]);
          dialog.close();
          this.say(`${clean.length} Bücher hinzugefügt; ${skipped} mögliche Dubletten ausgelassen.`);
        }
      },dialog.querySelector("[data-error]"));
    };
  }

  stopCamera() {
    clearInterval(this.timer);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
  }

  async camera(mode, receive, imageTitle = "") {
    const dialog = this.$("camera");
    if (!dialog) throw new Error(tr("Das Kamerafenster fehlt. Bitte die Bibliothek neu laden."));
    if (dialog.open) { dialog.focus(); return; }
    // Open the dialog synchronously before awaiting media permissions. This ensures
    // an immediate visible response on iOS and exposes permission failures.
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(tr("Kamera nicht verfügbar: HTTPS oder Kameraberechtigung prüfen."));
    }
    dialog.innerHTML = localizeHtml`<header><h2>${mode === "cover" ? tr(imageTitle || "Cover fotografieren") : tr("ISBN scannen")}</h2><button id="cancel">Schließen</button></header>
      <div class="viewfinder"><video autoplay playsinline muted></video><canvas></canvas>${mode === "isbn" ? markup('<div class="isbn-scan-guide" aria-hidden="true"></div>') : ""}</div>
      <p class="camera-guidance">${mode === "cover" ? tr(imageTitle ? "Das Motiv mit etwas Rand ins Bild nehmen." : "Das ganze Cover mit etwas Rand ins Bild nehmen.") : tr("Barcode waagerecht mittig ausrichten.")}</p>
      ${mode === "cover" ? markup('<div class="cover-camera-controls"><p id="captureStatus" role="status" aria-live="polite">Kamera startet …</p><button id="capture" class="primary" type="button">Jetzt aufnehmen</button></div>') : localizeHtml`<div class="isbn-camera-tools"><div class="isbn-camera-buttons"><span class="camera-tool-disabled" title="Blitz abhängig vom Gerät">ϟ</span><button type="button" class="camera-shutter" id="isbnShutter" aria-label="Barcode jetzt prüfen">▣</button></div><p id="isbnCameraStatus" role="status" aria-live="polite">Barcode waagerecht mittig im Kamerabild ausrichten.</p><label>ISBN alternativ eintippen<input id="manualIsbn" inputmode="numeric" pattern="[0-9Xx\- ]{10,20}" placeholder="ISBN-13"></label><button id="manualApply" class="primary">ISBN übernehmen</button></div>`}`;
    dialog.querySelector("#cancel").onclick = () => dialog.close();
    dialog.showModal();
    this.say(mode === "isbn" ? tr("ISBN-Kamera wird geöffnet …") : tr("Coverkamera wird geöffnet …"));
    const video = dialog.querySelector("video");
    let stream;
    try {stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1280}},audio:false});}
    catch (error) {dialog.close(); throw new Error("Kamerazugriff fehlgeschlagen (" + (error?.name || "unbekannt") + "). Bitte Berechtigung und HTTPS prüfen.");}
    if (!dialog.open || !video.isConnected) {stream.getTracks().forEach(track => track.stop()); return;}
    this.stream = stream;
    video.srcObject = stream;
    try {await video.play();}
    catch (error) {this.stopCamera(); dialog.close(); throw new Error("Kameravorschau fehlgeschlagen (" + (error?.name || "unbekannt") + ").");}
    if (mode === "isbn") {
      const finish = isbn => {
        this.stopCamera(); dialog.close(); receive(isbn);
      };
      dialog.querySelector("#manualApply").onclick = () => {
        const isbn = canonicalIsbn(dialog.querySelector("#manualIsbn").value);
        if (!/^(978|979)\d{10}$/.test(isbn) ||
          [...isbn].reduce((sum,digit,i) => sum + Number(digit) * (i % 2 ? 3 : 1),0) % 10 !== 0) {
          this.say(tr("Bitte eine gültige ISBN eingeben.")); return;
        }
        finish(isbn);
      };
      const message=dialog.querySelector("#isbnCameraStatus");
      dialog.querySelector("#isbnShutter").onclick=()=>{
        if(!video.videoWidth){message.textContent=tr("Kamera startet noch …");return;}
        const isbn=scanBarcode(frame(video));
        if(isbn){finish(isbn);}else{message.textContent=tr("Noch kein gültiger Barcode erkannt – bitte ISBN mittig ausrichten.");}
      };
      const detector = "BarcodeDetector" in window ? (() => {
        try {return new BarcodeDetector({formats:["ean_13"]});} catch {return null;}
      })() : null;
      let busy = false;
      this.timer = setInterval(async () => {
        if (!video.videoWidth || busy || !dialog.open) return;
        busy = true;
        try {
          let isbn = "";
          if (detector) {
            const found = await detector.detect(video);
            isbn = found.map(item => item.rawValue).find(value => /^(978|979)\d{10}$/.test(value)) || "";
          }
          if (!isbn) isbn = scanBarcode(frame(video));
          if (isbn && dialog.open) finish(isbn);
        } catch (_error) {
          // Keep the canvas decoder operational when native detection is unavailable.
          const isbn = scanBarcode(frame(video));
          if (isbn && dialog.open) finish(isbn);
        } finally {busy = false;}
      },250);
      return;
    }
    const overlay = dialog.querySelector("canvas"), context = overlay.getContext("2d");
    const status = dialog.querySelector("#captureStatus");
    const cameraOptions=this.loadCameraSettings();
    const autoEnabled=cameraOptions.auto && !imageTitle;
    const motionThreshold={strict:4.5,normal:8,relaxed:13}[cameraOptions.tolerance];
    let points;
    let lastSample = null;
    let stillSince = null;
    let captured = false;
    const HOLD_MS = cameraOptions.seconds*1000;
    let motionPauseUntil=0;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 64;
    sampleCanvas.height = 48;
    const sampleContext = sampleCanvas.getContext("2d", {willReadFrequently:true});
    const capture = () => {
      if (!video.videoWidth || captured || !dialog.open) return;
      captured = true;
      const photo = frame(video);
      this.stopCamera();
      this.coverReview(photo, points, receive, Boolean(imageTitle));
    };
    dialog.querySelector("#capture").onclick = capture;
    status.textContent=autoEnabled?tr('Bitte Cover ruhig halten.'):tr('Manuell aufnehmen.');
    this.timer = setInterval(() => {
      if (!video.videoWidth || !dialog.open || captured) return;
      points = imageTitle ? null : detectCover(video);
      overlay.width = video.videoWidth;
      overlay.height = video.videoHeight;
      if (points) {
        context.beginPath();
        points.forEach(([x,y],index) => context[index ? "lineTo" : "moveTo"](x*overlay.width,y*overlay.height));
        context.closePath();
        context.lineWidth = 4;
        context.strokeStyle = "#32aaff";
        context.stroke();
        context.fillStyle = "#32aaff26";
        context.fill();
      }
      if (!autoEnabled) return;
      // Tiny luminance samples for efficient mobile stillness detection.
      // Correct for average brightness changes from automatic exposure.
      sampleContext.drawImage(video,0,0,64,48);
      const pixels = sampleContext.getImageData(0,0,64,48).data;
      const sample = new Float32Array(64*48);
      let total=0;
      for(let i=0;i<sample.length;i++){
        const j=i*4;
        sample[i]=(pixels[j]*77+pixels[j+1]*150+pixels[j+2]*29)/256;
        total+=sample[i];
      }
      const mean=total/sample.length;
      let delta=0;
      if(lastSample){
        for(let i=0;i<sample.length;i++)delta+=Math.abs((sample[i]-mean)-lastSample[i]);
        delta/=sample.length;
      }
      for(let i=0;i<sample.length;i++)sample[i]-=mean;
      const firstSample=!lastSample;
      lastSample=sample;
      const now=performance.now();
      if(firstSample){stillSince=now;return;}
      if(delta>motionThreshold*2.2){
        stillSince=now;
        motionPauseUntil=now+350;
        status.textContent=tr("Bild bewegt – Countdown startet neu …");
        return;
      }
      // Minor hand motion pauses the clock briefly rather than resetting it.
      if(delta>motionThreshold){
        stillSince=(stillSince??now)+250;
        motionPauseUntil=now+250;
        status.textContent=tr("Leichte Bewegung – kurz warten …");
        return;
      }
      if(now<motionPauseUntil)return;
      if(stillSince===null)stillSince=now;
      const remaining=Math.max(0,(HOLD_MS-(performance.now()-stillSince))/1000);
      status.textContent=remaining>0 ? `Ruhig halten … ${remaining.toFixed(1).replace(".",",")} s` : "Aufnahme …";
      if(remaining===0)capture();
    },250);
  }

  coverReview(photo, detected, receive, isShelfImage = false) {
    const dialog = this.$("camera");
    const points = detected || (isShelfImage ? [[0,0],[1,0],[1,1],[0,1]] : [[.08,.08],[.92,.08],[.92,.92],[.08,.92]]);
    dialog.innerHTML = localizeHtml`<header><h2>${esc(tr(isShelfImage ? "Bild zuschneiden" : "Cover zuschneiden"))}</h2><button id="cancel">Schließen</button></header>
      <canvas id="crop"></canvas><div class="crop-magnifier" popover="manual" aria-hidden="true"><canvas width="240" height="240"></canvas></div><p>Ziehe die vier Eckpunkte an die Buchkanten.</p>
      <p data-error role="status"></p><button id="confirm" class="primary">Vorschau</button>`;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("#cancel").onclick = () => dialog.close();
    const canvas = dialog.querySelector("#crop");
    canvas.width = photo.width;
    canvas.height = photo.height;
    const ctx = canvas.getContext("2d");
    let corner = -1;
    const lens = dialog.querySelector(".crop-magnifier");
    const lensCanvas = lens.querySelector("canvas");
    const lensCtx = lensCanvas.getContext("2d");
    // Zoom the original image, not the corner markers drawn on the editing canvas.
    const updateLens = event => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const [nx,ny] = points[corner];
      const zoom = 3;
      const scaleX = photo.width / rect.width;
      const scaleY = photo.height / rect.height;
      const srcW = lensCanvas.width / zoom * scaleX / 2;
      const srcH = lensCanvas.height / zoom * scaleY / 2;
      const cx = nx * photo.width;
      const cy = ny * photo.height;
      lensCtx.clearRect(0,0,lensCanvas.width,lensCanvas.height);
      lensCtx.fillStyle = "#f4f2ed";
      lensCtx.fillRect(0,0,lensCanvas.width,lensCanvas.height);
      // Preserve image alignment even at the edges, with background outside the photo.
      const sx = Math.max(0,cx-srcW/2), sy = Math.max(0,cy-srcH/2);
      const ex = Math.min(photo.width,cx+srcW/2), ey = Math.min(photo.height,cy+srcH/2);
      if (ex>sx && ey>sy) lensCtx.drawImage(photo,sx,sy,ex-sx,ey-sy,
        (sx-(cx-srcW/2))/srcW*lensCanvas.width,(sy-(cy-srcH/2))/srcH*lensCanvas.height,
        (ex-sx)/srcW*lensCanvas.width,(ey-sy)/srcH*lensCanvas.height);
      const mid = lensCanvas.width/2;
      lensCtx.beginPath();
      lensCtx.moveTo(mid,mid-23);lensCtx.lineTo(mid,mid+23);
      lensCtx.moveTo(mid-23,mid);lensCtx.lineTo(mid+23,mid);
      lensCtx.lineWidth=5;lensCtx.strokeStyle="rgba(0,0,0,.75)";lensCtx.stroke();
      lensCtx.lineWidth=2.5;lensCtx.strokeStyle="#fff";lensCtx.stroke();
      lensCtx.beginPath();lensCtx.arc(mid,mid,5,0,Math.PI*2);
      lensCtx.fillStyle="#39acff";lensCtx.fill();
      // The lens is ALWAYS centered directly above the actual pointer.
      // Never shift it sideways or move it below the finger, even at an edge.
      // A manual popover enters the browser's top layer: the scrolling camera
      // dialog cannot clip it, including when it extends above the dialog.
      // Use concrete pixel coordinates instead of translateX(-50%):
      // hover/active styles and iOS popover layout must not shift the lens.
      const lensWidth = 120;
      lens.style.left = `${event.clientX - lensWidth / 2}px`;
      lens.style.top = `${event.clientY - 198}px`;
      if (!lens.matches(":popover-open")) lens.showPopover();
    };
    const hideLens = () => {
      if (lens.matches(":popover-open")) lens.hidePopover();
    };
    dialog.addEventListener("close", hideLens, {once:true});
    const draw = () => {
      ctx.drawImage(photo,0,0);
      ctx.beginPath();
      const pixels = points.map(([x,y]) => [x*canvas.width,y*canvas.height]);
      pixels.forEach(([x,y],i) => ctx[i ? "lineTo" : "moveTo"](x,y));
      ctx.closePath();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#39acff";
      ctx.stroke();
      for (const [x,y] of pixels) {
        ctx.beginPath();
        ctx.arc(x,y,Math.max(8,canvas.width*.018),0,Math.PI*2);
        ctx.fillStyle = "#39acff";
        ctx.fill();
      }
    };
    const point = event => {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX-box.left)/box.width,(event.clientY-box.top)/box.height].map(n => Math.max(0,Math.min(1,n)));
    };
    canvas.onpointerdown = event => {
      const [x,y] = point(event);
      corner = points.reduce((best,p,i) =>
        Math.hypot(x-p[0],y-p[1]) < Math.hypot(x-points[best][0],y-points[best][1]) ? i : best,0);
      canvas.setPointerCapture(event.pointerId);
      updateLens(event);
    };
    canvas.onpointermove = event => {if (corner >= 0) {points[corner]=point(event); draw(); updateLens(event);}};
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = () => {corner=-1;hideLens();};
    draw();
    dialog.querySelector("#confirm").onclick = this.localAction(dialog, () => {
      const cover = cropCover(photo,points);
      dialog.innerHTML = localizeHtml`<header><h2>${esc(tr(isShelfImage ? "Bildvorschau" : "Cover-Vorschau"))}</h2></header><img class="finalCover" alt="${esc(tr(isShelfImage ? "Zugeschnittenes Bild" : "Zugeschnittenes Cover"))}" src="${cover}">
        <button id="back">Ecken korrigieren</button> <button id="save" class="primary">${esc(tr(isShelfImage ? "Bild übernehmen" : "Cover übernehmen"))}</button>`;
      dialog.querySelector("#back").onclick = () => this.coverReview(photo,points,receive,isShelfImage);
      dialog.querySelector("#save").onclick = async () => {
        const save = dialog.querySelector("#save");
        save.disabled = true;
        try {
          await receive(cover);
          dialog.close();
        } catch(error) {
          save.disabled = false;
          const message = tr("Bild konnte nicht übernommen werden.") + " " + errorMessage(error);
          const info = document.createElement("p");
          info.setAttribute("role","alert");
          info.style.color = "#e37979";
          info.textContent = message;
          dialog.querySelector("[role=alert]")?.remove();
          dialog.append(info);
        }
      };
    });
  }
}

if (!customElements.get("ha-private-library")) customElements.define("ha-private-library",PrivateLibrary);
