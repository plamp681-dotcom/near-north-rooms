// Near North Rooms — main app.
import { CONFIG } from "./config.js?v=66";
import { loadMeetings, loadMA, groupByPlace, isNew, tzCity } from "./data.js?v=66";
import {
  chicagoNow, occurrence, toMin, fmtTime, fmtHourShort, dayLabel, DAY_NAMES, DAY_SHORT,
  dateAhead, isoDate, daysUntilDate, skyColors,
} from "./time.js?v=66";
import { FORMATS, GROUPS, LANGUAGES, ACCESS, EXTRA_FORMATS, EXTRA_GROUPS, EXTRA_LANGUAGES, EXTRA_ACCESS, LABEL, OPENNESS_HELP, OPENNESS_HELP_MA, primaryLine, legendHTML, DOOR, formatIcon } from "./types.js?v=66";
import { openPanel, closePanel, toast, esc, wireCloseButtons } from "./ui.js?v=66";
import { renderMenu } from "./extras.js?v=66";
import { openSuggest } from "./suggest.js?v=66";
import { addToCalendarLinks } from "./calendar.js?v=66";
import { makeSkyline, makeTrain, floatingStars, addLakeWaves, livingSky, makePlanes, addLakeGlow, addLandmarks, addNeighborhoods, addTraffic, addLakeSparkles } from "./scenery.js?v=66";
import { loadEvents, itemsFor, listHTML, renderPins, clearPins, detailHTML, calendarLinks, SECTIONS } from "./events.js?v=66";
import { openSuggestEvent } from "./suggest-event.js?v=66";
import { startWeather } from "./weather.js?v=66";
import { startQuotes } from "./quotes.js?v=66";
import { addBasemap } from "./basemap.js?v=66";
import { loadCards, cardsHTML, openCardForm, openReachOut, setCardRole, SPONSOR_SECTION } from "./sponsors.js?v=66";
import { openTenth } from "./tenth.js?v=66";

const $ = s => document.querySelector(s);
const reduceMotion = document.documentElement.classList.contains("calm");   // see the script in index.html
const isDesktop = () => matchMedia("(min-width: 900px)").matches;

// ── State ────────────────────────────────────────────────────────────────
const DEFAULT_FILTERS = () => ({
  when: "today", date: "", days: new Set(), from: 0, to: 24,
  attend: new Set(), open: "any",
  formats: new Set(), groups: new Set(), langs: new Set(), access: new Set(),
  favs: false, community: false, fresh: false, q: "",
});
const S = {
  all: [], places: new Map(), demo: false, meta: null,
  f: DEFAULT_FILTERS(),
  favs: new Set(JSON.parse(localStorage.getItem("nnr.favs") || "[]")),
  now: chicagoNow(),
  view: { kind: "board" },        // board | place | meeting | event
  section: "meetings",            // meetings | events | service | sponsors | ma
  aaData: { all: [], places: new Map() },   // AA (CASO) meetings
  maData: { all: [], places: new Map(), meta: null },   // Marijuana Anonymous meetings
  fBySection: {},                 // each meeting list keeps its own filters
  events: [],
  cards: [],
  me: null,
  results: [],
  lastEta: new Map(),
};
const saveFavs = () => localStorage.setItem("nnr.favs", JSON.stringify([...S.favs]));
const isMA = () => S.section === "ma";
const meetingish = (sec = S.section) => sec === "meetings" || sec === "ma";   // sections that show a meeting list

// Marijuana Anonymous: World Services' line (call or text), and its own phone and chat-room meetings.
const MA = {
  tel: "+18007666779", display: "(800) 766-6779",
  finder: "https://marijuana-anonymous.org/meetings/",
  phone: "https://ma-phone.org/", chat: "https://ma-online.org/",
};

// The filter choices for the list on screen. MA lists only the codes its meetings actually use.
function lists() {
  if (!isMA()) return { formats: FORMATS, groups: GROUPS, langs: LANGUAGES, access: ACCESS };
  const used = new Set(S.all.flatMap(m => m.types));
  const only = arr => arr.filter(t => used.has(t.code));
  return { formats: only([...FORMATS, ...EXTRA_FORMATS]), groups: only([...GROUPS, ...EXTRA_GROUPS]),
           langs: only([...LANGUAGES, ...EXTRA_LANGUAGES]), access: only([...ACCESS, ...EXTRA_ACCESS]) };
}
const openHelp = () => isMA() ? OPENNESS_HELP_MA : OPENNESS_HELP;
const JOIN = [["video", "Video"], ["phone", "Phone"], ["text", "Text chat"]];
/** "Video + phone", "Text chat"… for an MA online meeting. */
const joinText = m => JOIN.filter(([k]) => m.join?.[k]).map(([, l]) => l).join(" + ").replace(/^(.)(.*)$/, (_, a, b) => a + b.toLowerCase());

// ── Filtering ────────────────────────────────────────────────────────────
// The time row, in order: soon → today → each of the next 6 days → all week.
// Day chips are named for the actual day ("Fri", "Sat"…), so there's no date picker to fiddle with.
function whenChoices() {
  const out = [
    { id: "soon", label: "Soon", pulse: true, group: "a" },
    { id: "today", label: "Today", group: "a" },
  ];
  for (let n = 1; n <= 6; n++) out.push({ id: `d${n}`, label: (S.whenShort ? DAY_SHORT : DAY_NAMES)[(S.now.day + n) % 7], group: "b" });
  out.push({ id: "week", label: "All week", group: "c" });
  return out;
}
const dayN = id => /^d\d$/.test(id) ? +id.slice(1) : null;

function matchWhen(m, o) {
  const f = S.f, start = toMin(m.time);
  const inRange = () => start >= f.from * 60 && start <= f.to * 60;
  switch (f.when) {
    // Starting in the next 2 hours, or started in the last 10 minutes (still fine to walk in).
    case "soon": return o.live ? (o.dur - o.endsIn) <= 10 : o.until <= 120;
    case "tonight":
      return (o.daysAhead === 0 && (start >= 17 * 60 || o.live && start >= 15 * 60)) ||
             (o.daysAhead === 1 && start < 3 * 60);
    case "today": return o.daysAhead <= 0 && inRange();
    case "week": return (f.days.size === 0 || f.days.has(m.day)) && inRange();
    default: {
      const n = dayN(f.when);
      return n != null && o.daysAhead === n && inRange();
    }
  }
}

function matches(m, o, allowOnline = false) {
  const f = S.f;
  if (!matchWhen(m, o)) return false;
  // Online-only meetings are hidden until someone picks "Online" under How to attend
  // (there are far more of them than in-person rooms, and they'd bury the neighborhood list).
  if (!f.attend.size && m.attendance === "online" && !allowOnline && !m.ma) return false;
  if (f.attend.size && m.ma) {
    const ok = (f.attend.has("in_person") && m.attendance !== "online") || JOIN.some(([k]) => f.attend.has(k) && m.join[k]);
    if (!ok) return false;
  } else if (f.attend.size) {
    const a = m.attendance;
    const ok = (f.attend.has("in_person") && (a === "in_person" || a === "hybrid")) ||
               (f.attend.has("online") && (a === "online" || a === "hybrid")) ||
               (f.attend.has("hybrid") && a === "hybrid");
    if (!ok) return false;
  }
  if (f.open !== "any" && !m.types.includes(f.open)) return false;
  if (f.formats.size && !m.types.some(t => f.formats.has(t))) return false;
  if (f.groups.size && !m.types.some(t => f.groups.has(t))) return false;
  if (f.langs.size) {
    const langCodes = lists().langs.map(l => l.code);
    const has = m.types.some(t => f.langs.has(t)) ||
      (f.langs.has("EN") && !m.types.some(t => langCodes.includes(t) && t !== "EN"));
    if (!has) return false;
  }
  for (const a of f.access) if (!m.types.includes(a)) return false;
  if (f.favs && !S.favs.has(m.id)) return false;
  if (f.community && !m.community) return false;
  if (f.fresh && !isNew(m)) return false;
  if (f.q) {
    const hay = `${m.name} ${m.location} ${m.address} ${m.notes} ${m.region} ${m.types.map(t => LABEL[t] || "").join(" ")}`.toLowerCase();
    if (!f.q.toLowerCase().split(/\s+/).every(w => hay.includes(w))) return false;
  }
  return true;
}

function activeFilterCount() {
  const f = S.f;
  return (f.from > 0 || f.to < 24 ? 1 : 0) + f.attend.size + (f.open !== "any" ? 1 : 0) + f.formats.size +
    f.groups.size + f.langs.size + f.access.size + (f.favs ? 1 : 0) + (f.community ? 1 : 0) +
    (f.when === "week" ? f.days.size : 0) + (f.fresh ? 1 : 0);
}

function compute() {
  S.now = chicagoNow();
  const res = [];
  let hidden = 0;
  for (const m of S.all) {
    const o = occurrence(m, S.now);
    m.o = o;
    if (matches(m, o)) res.push(m);
    else if (m.attendance === "online" && !S.f.attend.size && matches(m, o, true)) hidden++;
  }
  S.hiddenOnline = hidden;
  res.sort((a, b) => a.o.until - b.o.until || a.name.localeCompare(b.name));
  S.results = res;
}

// ── Map ──────────────────────────────────────────────────────────────────
let map, tiles, markers = new Map(), meMarker = null, routeLine = null, firstMarkers = true;

// OpenStreetMap's own tiles; the night look is a CSS filter (see .tiles in app.css).
// If traffic grows a lot, move to a hosted tile provider (OSM's servers are for light use).
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function initMap() {
  const a = CONFIG.area;
  const bounds = L.latLngBounds([a.south, a.west], [a.north, a.east]);
  map = L.map("map", {
    zoomControl: false, attributionControl: true, minZoom: 12, maxZoom: 19,
    maxBoundsViscosity: 1, zoomSnap: 0, zoomDelta: 0.5, wheelPxPerZoomLevel: 120, tap: true,
  });
  map.setView(bounds.getCenter(), 14);
  window.nnrMap = map;   // handy for debugging in the console
  // Vector map (recoloured to match the app); OpenStreetMap picture tiles if that isn't available.
  tiles = L.tileLayer(TILE_URL, {
    maxZoom: 19, className: "tiles",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
  addBasemap(map, L).then(ok => { if (!ok) tiles.addTo(map); });

  // No box, line or dimming around the service area: the map is framed so the area fills the
  // panel, and anything just past the edges is simply more city, not a marked-off zone.

  addLakeWaves(map, L, a.east);
  addLakeSparkles(map, L, a.east);      // (traffic is drawn on the real roads in basemap.js)
  addNeighborhoods(map, L);
  addLandmarks(map, L);

  // Long-press (touch) or right-click (desktop) to add a meeting right there.
  map.on("contextmenu", e => startPinMode(e.latlng));
  map.on("click", () => { if (S.view.kind !== "board" && !isDesktop()) setSheet("peek"); });
}

function placeStatus(list) {
  let best = null;
  for (const m of list) if (!best || m.o.until < best.o.until) best = m;
  const o = best.o;
  if (o.live) return "live";
  if (o.until <= 120) return "soon";      // starts within 2 hours: blinks on the map
  if (o.daysAhead === 0) return "today";
  return "later";
}

function renderMarkers() {
  if (S.section === "sponsors") { for (const mk of markers.values()) mk.remove(); clearPins(); return; }   // never on the map
  if (!meetingish()) {
    for (const mk of markers.values()) mk.remove();
    renderPins(map, L, sectionItems(), openEvent, S.view.kind === "event" ? S.view.id : null);
    return;
  }
  clearPins();
  for (const [k, mk] of markers) if (!S.places.has(k)) mk.remove();   // a station from the other meeting list
  const byPlace = new Map();
  for (const m of S.results) {
    if (!m.placeKey) continue;
    (byPlace.get(m.placeKey) || byPlace.set(m.placeKey, []).get(m.placeKey)).push(m);
  }
  const sel = S.view.placeKey;
  let i = 0;
  for (const [key, p] of S.places) {
    const list = byPlace.get(key);
    let mk = markers.get(key);
    if (!list) { if (mk) mk.remove(); continue; }
    const status = placeStatus(list);
    const community = list.some(m => m.community);
    const fresh = list.some(isNew);
    const sig = `${status}|${list.length}|${community}|${fresh}|${key === sel}`;
    const delay = firstMarkers && !reduceMotion ? Math.min(i++ * 12, 900) : 0;
    const html = `<div class="stn stn--${status}${community ? " stn--community" : ""}${key === sel ? " stn--sel" : ""}" style="--d:${delay}ms">
        <span class="stn__ring"></span><span class="stn__ring"></span><span class="stn__dot"></span>
        ${list.length > 1 ? `<b class="stn__n">${list.length}</b>` : ""}${fresh ? `<i class="stn__new">NEW</i>` : ""}</div>`;
    const size = status === "live" ? 30 : 26;
    const icon = L.divIcon({ className: "stn-icon", html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
    if (!mk) {
      mk = L.marker([p.lat, p.lng], { icon, riseOnHover: true, keyboard: true, title: p.location || "Meeting place" });
      mk.on("click", () => openPlace(key));
      mk.bindTooltip("", { className: "stn-tip", direction: "top", offset: [0, -12] });
      markers.set(key, mk);
    } else if (mk._sig !== sig) {
      mk.setIcon(icon);
    }
    mk._sig = sig;
    const next = list[0];
    mk.setTooltipContent(`${esc(p.location || next.name)} · ${esc(etaText(next).main)}`);
    mk.setZIndexOffset(status === "live" ? 1000 : status === "soon" ? 500 : 0);
    if (!map.hasLayer(mk)) mk.addTo(map);
  }
  firstMarkers = false;
}

const PEEK_FRACTION = 0.50;   // the phone list's resting height, as a share of the map (keep in sync with .sheet in app.css)

/*
 * The map always FILLS the screen with the neighborhood, edge to edge, and can't be
 * zoomed out or panned past it, so nothing outside the area ever shows.
 * On phones the list covers the bottom, so the map may scroll that much further south
 * for the southern edge (Madison St) to come up above the list.
 */
function frameArea(fit = true) {
  // Show the WHOLE service area in one view. At that zoom the map can't be dragged or zoomed out;
  // zoom in and you can move around, but never beyond this frame.
  const a = CONFIG.area;
  const area = L.latLngBounds([a.south, a.west], [a.north, a.east]);
  map.invalidateSize();
  map.setMaxBounds(null);
  map.setMinZoom(10);
  const covered = isDesktop() || $("#app").classList.contains("mapfull") ? 0 : map.getSize().y * PEEK_FRACTION;          // the phone list covers the bottom
  // Exact (fractional) zoom with almost no padding, so the area meets the panel's edges.
  const opts = { paddingTopLeft: [0, 0], paddingBottomRight: [0, covered], animate: false };
  const z = map.getBoundsZoom(area, false, L.point(0, covered));
  if (fit) map.fitBounds(area, opts);
  const center = fit ? map.getCenter() : map.getCenter();
  // The frame = what's visible at the fitted zoom (the area plus the margins around it).
  const frame = fit ? map.getBounds() : (map._nnrFrame || map.getBounds());
  map._nnrFrame = frame;
  map.setMinZoom(z);
  map.setMaxBounds(frame.pad(0.001));
  return { z, frame, center };
}

function fitArea(animate = true) {
  frameArea(true);
}

// ── ETA text (CTA arrival board style) ───────────────────────────────────
function etaText(m) {
  const o = m.o;
  if (o.live) return { main: "Live", cls: "live", sub: `ends ${fmtTime((toMin(m.time) + o.dur) % 1440)}` };
  if (o.until <= 1) return { main: "Due", cls: "due", sub: fmtTime(m.time) };
  if (o.until < 90) return { main: `${o.until}`, unit: "min", cls: o.until <= 30 ? "soon" : "", sub: fmtTime(m.time) };
  return { main: fmtTime(m.time), cls: "", sub: o.daysAhead === 0 ? "Today" : o.daysAhead === 1 ? "Tomorrow" : DAY_SHORT[m.day] };
}
const etaHTML = (e, flip) =>
  `<span class="eta${e.cls ? " eta--" + e.cls : ""}${flip ? " flip" : ""}">${esc(e.main)}${e.unit ? `<small>${e.unit}</small>` : ""}</span><span class="eta__sub">${esc(e.sub)}</span>`;

function tagsHTML(m, max = 5) {
  const t = [];
  if (m.o?.live) t.push(`<span class="tag tag--live">Live now</span>`);
  if (m.types.includes("O")) t.push(`<span class="tag tag--open" title="Open: anyone welcome">${DOOR.O}Open</span>`);
  else if (m.types.includes("C")) t.push(`<span class="tag tag--closed" title="Closed: for anyone who wants to stop ${m.ma ? "using marijuana" : "drinking"}">${DOOR.C}Closed</span>`);
  if (m.attendance === "online" && m.ma) for (const [k, l] of JOIN) { if (m.join[k]) t.push(`<span class="tag tag--online">${l}</span>`); }
  else if (m.attendance === "online") t.push(`<span class="tag tag--online">Online</span>`);
  if (m.attendance === "hybrid") t.push(`<span class="tag tag--online">Hybrid</span>`);
  if (isNew(m)) t.unshift(`<span class="tag tag--new" title="Added in the last 30 days">New</span>`);
  if (m.community) t.push(`<span class="tag tag--community">Community-added</span>`);
  for (const code of m.types) {
    if (["O", "C", "ONL", "X"].includes(code) || (m.ma && code === "EN") || !LABEL[code]) continue;
    t.push(`<span class="tag">${formatIcon(code)}${esc(LABEL[code])}</span>`);
  }
  if (m.types.includes("X")) t.push(`<span class="tag" title="Wheelchair access" aria-label="Wheelchair access"><svg class="wheel-ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="2.6" r="1.3"/><path d="M8 4.8v4.4h3.6l1.6 3.6M8 7h3"/><path d="M5.6 7.4a4 4 0 1 0 5.6 4.6"/></svg></span>`);
  return t.slice(0, max).join("");
}

function rowHTML(m, i, tick) {
  const e = etaText(m);
  const key = e.main + (e.unit || "");
  const flip = tick && S.lastEta.has(m.id) && S.lastEta.get(m.id) !== key;
  S.lastEta.set(m.id, key);
  const where = m.attendance === "online" ? (m.ma ? `${joinText(m) || "Online"} meeting` : "Online meeting")
    : [m.location, m.region].filter(Boolean).join(" · ");
  const state = m.o.live ? " row--live" : m.o.until <= 120 ? " row--soon" : "";
  return `<li class="row${state}" tabindex="0" data-id="${esc(m.id)}" style="--lc:${primaryLine(m.types)};${tick ? "animation:none" : `--d:${Math.min(i * 28, 600)}ms`}">
    <span class="row__line"></span>
    <div class="row__main">
      <div class="row__name">${esc(m.name)}${S.favs.has(m.id) ? `<span class="row__fav" aria-label="Saved">★</span>` : ""}</div>
      <div class="row__sub">${esc(where)}</div>
      <div class="row__tags">${tagsHTML(m)}</div>
    </div>
    <div class="row__eta">${etaHTML(e, flip)}</div>
  </li>`;
}

// ── Board ────────────────────────────────────────────────────────────────
const LIMIT = 250;
function renderBoard(tick = false) {
  const board = $("#board");
  if (S.section === "sponsors") return renderSponsorsBoard();
  if (!meetingish()) return renderEventsBoard();
  const list = S.results;
  const titles = { soon: "Starting soon", tonight: "Tonight", today: "Today", week: "This week" };
  for (let n = 1; n <= 6; n++) titles[`d${n}`] = DAY_NAMES[(S.now.day + n) % 7];
  $("#boardTitle").textContent = titles[S.f.when] || "Next up";
  $("#boardEmpty").hidden = list.length > 0;
  board.hidden = list.length === 0 && !isMA();
  const scroll = board.scrollTop;
  const empty = $("#boardEmpty");
  empty.querySelector(".board__empty-title").textContent = isMA() ? "No MA meetings match." : "No meetings match.";
  empty.querySelector(".board__empty-title + p").textContent = "Try a wider time window, or clear a filter.";
  empty.querySelector(".board__empty-cta").textContent = isMA() ? "MA's own phone line and chat room are open every day." : "Know of a meeting not on the list?";
  empty.querySelector("[data-action]").textContent = isMA() ? "See MA's full meeting list" : "Tell us about it";
  let html = isMA() ? maNoteHTML() : "";
  html += list.length ? `<li class="board__cols" aria-hidden="true"><span></span><span>Time</span><span>Meeting</span><span>Where</span><span>Type &amp; format</span></li>` : "";
  let lastGroup = null;
  list.slice(0, LIMIT).forEach((m, i) => {
    const g = m.o.live ? "Happening now" : dayLabel(m.o.daysAhead, m.day);
    if (g !== lastGroup) { html += `<li class="board__day"><span>${esc(g)}</span></li>`; lastGroup = g; }
    html += rowHTML(m, i, tick);
  });
  if (list.length > LIMIT) html += `<li class="board__day">+ ${list.length - LIMIT} more — narrow the filters to see them</li>`;
  board.innerHTML = html;
  if (tick) board.scrollTop = scroll;

  const inPerson = new Set(list.filter(m => m.placeKey).map(m => m.placeKey)).size;
  const online = list.filter(m => m.attendance === "online").length;
  const hid = S.hiddenOnline || 0;
  const rooms = list.length - online;
  $("#hudCount").innerHTML = `<b>${list.length}</b> meeting${list.length === 1 ? "" : "s"}<span class="hud-extra"> · ${isMA() ? `<b>${rooms}</b> in person` : `<b>${inPerson}</b> place${inPerson === 1 ? "" : "s"}`}${online ? ` · <span class="online">${online} online</span>` : ""}${hid ? ` · <button type="button" class="show-online" data-show-online>+ ${hid} online</button>` : ""}</span>`;
}

// A short note at the top of the MA list: what's in it, and MA's always-there lines.
function maNoteHTML() {
  const inPerson = S.all.filter(m => m.attendance !== "online").length;
  return `<li class="board__note">
    <p><b>Marijuana Anonymous</b> · ${inPerson} in-person meeting${inPerson === 1 ? "" : "s"} a week in Chicago, plus online, phone and text-chat meetings worldwide. Times are Chicago time.</p>
    <p class="board__note-links">
      <a href="tel:${MA.tel}">Call or text MA: ${MA.display}</a>
      <a href="${MA.phone}" target="_blank" rel="noopener">All phone meetings ↗</a>
      <a href="${MA.chat}" target="_blank" rel="noopener">MA chat room ↗</a>
      <a href="${MA.finder}" target="_blank" rel="noopener">MA Meeting Finder ↗</a>
    </p>
  </li>`;
}

// ── Fellowship & Events / Service ────────────────────────────────────────
const sectionItems = () => itemsFor(S.events, S.section, S.f.q);
function renderEventsBoard() {
  const board = $("#board"), sec = SECTIONS[S.section], items = sectionItems();
  $("#boardTitle").textContent = sec.title;
  board.innerHTML = listHTML(items, S.section);
  board.hidden = !items.length;
  const empty = $("#boardEmpty");
  empty.hidden = items.length > 0;
  empty.querySelector(".board__empty-title").textContent = S.section === "service" ? "No service opportunities listed yet." : "No upcoming events listed yet.";
  empty.querySelector(".board__empty-title + p").textContent = "This is brand new, so the list is just getting started.";
  empty.querySelector(".board__empty-cta").textContent = `Know of one not on the list? Tell us.`;
  const mapped = items.filter(e => e.lat != null && e.attendance !== "online").length;
  $("#hudCount").innerHTML = `<b>${items.length}</b> ${S.section === "service" ? "opening" : "event"}${items.length === 1 ? "" : "s"}<span class="hud-extra"> · <b>${mapped}</b> on the map</span>`;
}
function renderSponsorsBoard() {
  const board = $("#board");
  $("#boardTitle").textContent = SPONSOR_SECTION.title;
  board.hidden = false; $("#boardEmpty").hidden = true;
  board.innerHTML = cardsHTML(S.cards, S.f.q);
  const n = S.cards.length;
  $("#hudCount").innerHTML = `<b>${n}</b> card${n === 1 ? "" : "s"}`;
}
$("#board").addEventListener("click", e => {
  const r = e.target.closest("[data-role]");
  if (r) { setCardRole(r.dataset.role); renderSponsorsBoard(); return; }
  const reach = e.target.closest("[data-reach]");
  if (reach) { e.stopPropagation(); const c = S.cards.find(x => String(x.id) === reach.dataset.reach); if (c) openReachOut(c); }
}, true);

function setSection(sec) {
  // The AA and MA lists each keep their own filters (their options differ); the time window and search carry over.
  if (meetingish(S.section) && meetingish(sec) && sec !== S.section) {
    S.fBySection[S.section] = S.f;
    S.f = { ...(S.fBySection[sec] || DEFAULT_FILTERS()), when: S.f.when, q: S.f.q };
  }
  if (meetingish(sec)) { const d = sec === "ma" ? S.maData : S.aaData; S.all = d.all; S.places = d.places; }
  S.section = sec;
  $("#app").dataset.section = sec;
  document.querySelectorAll(".sections [data-section]").forEach(b => b.setAttribute("aria-selected", b.dataset.section === sec));
  const s = sec === "sponsors" ? SPONSOR_SECTION : sec === "ma" ? MA_SECTION : SECTIONS[sec];
  $("#missingAsk").textContent = s.ask || "Know of a meeting not on the list?";
  $("#missingSub").textContent = s.sub || "Lots of rooms aren't on any list yet.";
  $("#missingCta").textContent = sec === "sponsors" ? "Post a card" : sec === "ma" ? "Call or text" : "Tell us";
  $("#addBtn span:last-child").textContent = sec === "meetings" ? "Know of a meeting not on the list?" : sec === "events" ? "Know of an event not on the list?" : "Know of a service need not on the list?";
  $("#search").placeholder = meetingish(sec) ? "Search name, place, notes" : "Search title, group, place";
  showBoard(); refresh();
  if (meetingish(sec)) renderWhen();
}
const MA_SECTION = { title: "Marijuana Anonymous", ask: "Want to talk to someone in MA?", sub: `MA World Services · ${MA.display}` };
document.querySelector(".sections").addEventListener("click", e => {
  const b = e.target.closest("[data-section]");
  if (b && b.dataset.section !== S.section) setSection(b.dataset.section);
});

function openEvent(id) {
  const e = S.events.find(x => x.id === id);
  if (!e) return;
  S.view = { kind: "event", id };
  $("#boardView").hidden = true; detail.hidden = false;
  detail.innerHTML = detailHTML(e, { backIcon, directionsBtn, icons: ICON });
  detail.querySelector("#evCalBtn")?.addEventListener("click", () => {
    const box = detail.querySelector("#evCal"); box.hidden = !box.hidden; if (!box.hidden) box.innerHTML = calendarLinks(e);
  });
  detail.querySelector("#evShareBtn").addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#e=${encodeURIComponent(e.id)}`;
    try { if (navigator.share) await navigator.share({ title: e.title, url }); else { await navigator.clipboard.writeText(url); toast("Link copied"); } } catch { /* cancelled */ }
  });
  history.replaceState(null, "", `#e=${encodeURIComponent(e.id)}`);
  renderMarkers();
  if (e.lat != null && e.attendance !== "online") focusPlace({ lat: e.lat, lng: e.lng }); else clearRoute();
  if (!isDesktop()) setSheet("half");
}

// Two "at a glance" cards either side of the ask strip (wide screens): next meeting, and what's on right now.
function fmtIn(min) {
  if (min < 1) return "starting now";
  const h = Math.floor(min / 60), m = min % 60;
  return `in ${h ? `${h} hr ` : ""}${m ? `${m} min` : ""}`.trim();
}
function renderGlances() {
  const next = $("#glanceNext"), soon = $("#glanceSoon");
  if (!meetingish()) { next.hidden = soon.hidden = true; return; }
  const upcoming = S.all.filter(m => !m.o?.live).sort((a, b) => a.o.until - b.o.until)[0];
  const live = S.all.filter(m => m.o?.live).length;
  const within = S.all.filter(m => !m.o?.live && m.o?.until <= 120).length;
  next.hidden = !upcoming;
  if (upcoming) {
    next.dataset.id = upcoming.id;
    next.innerHTML = `<span class="glance__k">Next meeting</span><b class="glance__v">${esc(fmtTime(upcoming.time))}</b>
      <span class="glance__n">${esc(upcoming.name)}</span><span class="glance__s">${esc(fmtIn(upcoming.o.until))}</span>`;
  }
  soon.hidden = false;
  soon.innerHTML = `<span class="glance__k">Right now</span><b class="glance__v">${live}<small> live</small></b>
    <span class="glance__n">${within} more within 2 hrs</span><span class="glance__s">See what's starting soon ›</span>`;
}
$("#glanceNext").addEventListener("click", e => { const id = e.currentTarget.dataset.id; if (id) openMeeting(id); });
// "+ N online" in the list header: turns on online meetings (same as picking Online in Filters).
document.addEventListener("click", e => {
  if (!e.target.closest("[data-show-online]")) return;
  S.f.attend = new Set(["in_person", "online"]);
  renderFilters(); refresh();
  toast("Showing online meetings too. Turn them off under Filters → How to attend.");
});
$("#glanceSoon").addEventListener("click", () => { S.f.when = "soon"; renderWhen(); refresh(); showBoard(); });

function refresh({ tick = false } = {}) {
  compute();
  renderBoard(tick);
  renderMarkers();
  $("#boardStats").innerHTML = $("#hudCount").innerHTML;      // same summary, centred over the list
  renderGlances();
  const n = activeFilterCount();
  const badge = $("#filterCount");
  badge.hidden = n === 0; badge.textContent = n;
  if (S.view.kind === "meeting" && tick) {
    const m = S.all.find(x => x.id === S.view.id);
    const el = document.querySelector(".plate__eta");
    if (m && el) { const e = etaText(m); el.textContent = e.main === "Live" ? `Live · ${e.sub}` : e.unit ? `in ${e.main} ${e.unit}` : `${e.sub} ${e.main}`; }
  }
}

// ── When chips ───────────────────────────────────────────────────────────
// Draw the time buttons with full day names; if they don't all fit on one line, use short
// names (Sat, Sun…) so the row never has to scroll and push Soon/Today out of sight.
function renderWhen() {
  S.whenShort = false;
  const row = $("#whenChips");
  row.classList.remove("wrap");
  drawWhen();
  if (row.scrollWidth > row.clientWidth + 1) { S.whenShort = true; drawWhen(); }
  // Still too wide (small laptop): two neat rows instead of a sideways-scrolling strip.
  if (isDesktop() && row.scrollWidth > row.clientWidth + 1) { row.classList.add("wrap"); S.whenShort = false; drawWhen(); }
}
function drawWhen() {
  const wrap = $("#whenChips");
  let prev = null;
  wrap.innerHTML = whenChoices().map(w => {
    const brk = w.id === "d3" && wrap.classList.contains("wrap") ? `<span class="when__break" aria-hidden="true"></span>` : "";
    const sep = brk || (prev && prev !== w.group ? `<span class="when__sep" aria-hidden="true"></span>` : "");
    prev = w.group;
    return `${sep}<button class="chip${w.id === "soon" ? " chip--now" : ""}" role="radio" aria-checked="${S.f.when === w.id}" data-when="${w.id}">
      ${w.pulse ? `<span class="pulse" aria-hidden="true"></span>` : ""}${esc(w.label)}</button>`;
  }).join("");
}

let whenFitT = 0;
addEventListener("resize", () => { clearTimeout(whenFitT); whenFitT = setTimeout(renderWhen, 150); });
document.fonts?.ready.then(() => { if (S.now) renderWhen(); });   // re-measure once the display font has loaded
$("#whenChips").addEventListener("click", e => {
  const b = e.target.closest("[data-when]");
  if (!b) return;
  S.f.when = b.dataset.when;
  renderWhen(); refresh(); showBoard();
  // Scroll only the chip row (scrollIntoView could shift the whole page sideways).
  const row = $("#whenChips"), nb = row.querySelector(`[data-when="${S.f.when}"]`);
  const r = nb.getBoundingClientRect(), rr = row.getBoundingClientRect();
  if (r.left < rr.left || r.right > rr.right) row.scrollBy({ left: r.left - rr.left - 12, behavior: reduceMotion ? "auto" : "smooth" });
});

// ── Filters panel ────────────────────────────────────────────────────────
function chipSet(name, items, set, withLine) {
  return `<div class="chips">${items.map(t =>
    `<button class="chip" data-set="${name}" data-code="${t.code}" aria-pressed="${set.has(t.code)}">${withLine ? (formatIcon(t.code) || `<i class="lc" style="--lc:${t.line}"></i>`) : ""}${esc(t.label)}</button>`).join("")}</div>`;
}

function renderFilters() {
  const f = S.f;
  const whenSeg = whenChoices().map(w => `<button class="chip${w.id === "soon" ? " chip--now" : ""}" role="radio" aria-checked="${f.when === w.id}" data-fwhen="${w.id}">${esc(w.label)}</button>`).join("");
  const timeDisabled = f.when === "soon" || f.when === "tonight";
  const ls = lists(), ma = isMA(), help = openHelp();
  const attendChoices = ma ? [["in_person", "In person"], ...JOIN] : [["in_person", "In person"], ["online", "Online"], ["hybrid", "Hybrid"]];
  $("#filterBody").innerHTML = `
    <section class="fgroup">
      <h3>When</h3>
      <div class="chips" role="radiogroup">${whenSeg}</div>
      ${f.when === "week" ? `<div class="days">${DAY_SHORT.map((d, i) => `<button class="chip" data-day="${i}" aria-pressed="${f.days.has(i)}">${d[0]}${d[1]}</button>`).join("")}</div>` : ""}
    </section>
    <section class="fgroup" ${timeDisabled ? 'style="opacity:.45;pointer-events:none"' : ""}>
      <h3>Starts between <output id="fRangeOut">${fmtRange(f.from, f.to)}</output></h3>
      <div class="range" id="fRange">
        <div class="range__track"></div><div class="range__fill" id="fFill"></div>
        <input type="range" min="0" max="24" step="1" value="${f.from}" id="fFrom" aria-label="Earliest start">
        <input type="range" min="0" max="24" step="1" value="${f.to}" id="fTo" aria-label="Latest start">
      </div>
      <div class="range__ticks"><span>12a</span><span>6a</span><span>12p</span><span>6p</span><span>12a</span></div>
      <div class="chips">
        <button class="chip" data-preset="5,12">Morning</button>
        <button class="chip" data-preset="11,14">Lunch</button>
        <button class="chip" data-preset="12,17">Afternoon</button>
        <button class="chip" data-preset="17,21">Evening</button>
        <button class="chip" data-preset="21,24">Late night</button>
      </div>
    </section>
    <section class="fgroup">
      <h3>How to attend</h3>
      ${ma ? `<p class="fhint">In-person meetings are in Chicago. Video, phone and text-chat meetings are worldwide.</p>`
        : f.attend.size ? "" : `<p class="fhint">Online-only meetings are hidden. Pick <b>Online</b> to see them.</p>`}
      <div class="chips">
        ${attendChoices.map(([c, l]) => `<button class="chip" data-set="attend" data-code="${c}" aria-pressed="${f.attend.has(c)}">${l}</button>`).join("")}
      </div>
    </section>
    <section class="fgroup">
      <h3>Open or closed</h3>
      <div class="seg">
        ${[["any", "Any"], ["O", "Open"], ["C", "Closed"]].map(([c, l]) => `<button data-open="${c}" aria-pressed="${f.open === c}">${DOOR[c] || ""}${l}</button>`).join("")}
      </div>
      <p class="small">${esc(help.O)} ${esc(help.C)}</p>
    </section>
    <section class="fgroup"><h3>Format</h3>${chipSet("formats", ls.formats, f.formats, true)}</section>
    <section class="fgroup"><h3>Group</h3>${chipSet("groups", ls.groups, f.groups)}</section>
    <section class="fgroup"><h3>Language</h3>${chipSet("langs", ls.langs, f.langs)}</section>
    <section class="fgroup"><h3>Accessibility</h3>${chipSet("access", ls.access, f.access)}</section>
    <section class="fgroup">
      <h3>More</h3>
      <label class="toggle">Only my saved meetings <input type="checkbox" id="fFavs" ${f.favs ? "checked" : ""}></label>
      <label class="toggle">Only new meetings (last 30 days) <input type="checkbox" id="fNew" ${f.fresh ? "checked" : ""}></label>
      ${ma ? "" : `<label class="toggle">Only community-added <input type="checkbox" id="fComm" ${f.community ? "checked" : ""}></label>`}
    </section>`;
  paintRange();
  updateApplyLabel();
}

const fmtRange = (a, b) => (a === 0 && b === 24) ? "Any time" : `${fmtHourShort(a)} – ${fmtHourShort(b)}`;
function paintRange() {
  const fill = $("#fFill");
  if (!fill) return;
  fill.style.left = `${S.f.from / 24 * 100}%`;
  fill.style.width = `${(S.f.to - S.f.from) / 24 * 100}%`;
  $("#fRangeOut").textContent = fmtRange(S.f.from, S.f.to);
}
function updateApplyLabel() {
  compute();
  const n = S.results.length;
  $("#filterApply").textContent = n ? `Show ${n} meeting${n === 1 ? "" : "s"}` : "No matches — loosen a filter";
}

const filterBody = $("#filterBody");
filterBody.addEventListener("click", e => {
  const f = S.f;
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.fwhen) { f.when = t.dataset.fwhen; renderFilters(); renderWhen(); refresh(); return; }
  if (t.dataset.day != null) { const d = +t.dataset.day; f.days.has(d) ? f.days.delete(d) : f.days.add(d); t.setAttribute("aria-pressed", f.days.has(d)); }
  else if (t.dataset.preset) { [f.from, f.to] = t.dataset.preset.split(",").map(Number); $("#fFrom").value = f.from; $("#fTo").value = f.to; paintRange(); }
  else if (t.dataset.open) { f.open = t.dataset.open; t.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === t)); }
  else if (t.dataset.set) { const s = f[t.dataset.set], c = t.dataset.code; s.has(c) ? s.delete(c) : s.add(c); t.setAttribute("aria-pressed", s.has(c)); }
  else return;
  refresh(); updateApplyLabel();
});
filterBody.addEventListener("input", e => {
  const f = S.f;
  if (e.target.id === "fFrom" || e.target.id === "fTo") {
    let a = +$("#fFrom").value, b = +$("#fTo").value;
    if (a > b) { if (e.target.id === "fFrom") b = a; else a = b; $("#fFrom").value = a; $("#fTo").value = b; }
    f.from = a; f.to = b; paintRange();
  }
  else if (e.target.id === "fFavs") f.favs = e.target.checked;
  else if (e.target.id === "fComm") f.community = e.target.checked;
  else if (e.target.id === "fNew") f.fresh = e.target.checked;
  else return;
  refresh(); updateApplyLabel();
});
$("#filterReset").addEventListener("click", () => { const q = S.f.q; S.f = DEFAULT_FILTERS(); S.f.q = q; renderFilters(); renderWhen(); refresh(); });

function openFilters() { renderFilters(); openPanel("filters", $("#filterBtn")); }
$("#filterBtn").addEventListener("click", openFilters);
$("#filterApply").addEventListener("click", () => { showBoard(); if (!isDesktop()) setSheet("half"); });

// Color key
$("#keyBtn").addEventListener("click", e => {
  const lg = $("#legend"), open = lg.hidden;
  if (open) lg.innerHTML = legendHTML(isMA());
  lg.hidden = !open;
  e.currentTarget.setAttribute("aria-expanded", open);
  e.currentTarget.textContent = open ? "Close key" : "Key";
  if (open && !isDesktop() && sheet.dataset.state === "peek") setSheet("half");
});

// Search
let qTimer;
$("#search").addEventListener("input", e => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { S.f.q = e.target.value.trim(); refresh(); }, 120);
});
$("#search").addEventListener("focus", () => { if (!isDesktop()) setSheet("full"); });

// ── Bottom sheet ─────────────────────────────────────────────────────────
const sheet = $("#sheet");
function setSheet(state) { sheet.dataset.state = state; $("#sheetGrip").setAttribute("aria-label", state === "full" ? "Collapse list" : "Expand list"); }
(() => {
  const grip = $("#sheetGrip");
  let y0 = null, t0 = 0, base = 0, dy = 0;
  grip.addEventListener("pointerdown", e => {
    if (isDesktop()) return;
    y0 = e.clientY; t0 = performance.now(); dy = 0; base = sheet.getBoundingClientRect().height;
    sheet.classList.add("dragging"); grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener("pointermove", e => {
    if (y0 == null) return;
    dy = e.clientY - y0;
    const max = sheet.parentElement.getBoundingClientRect().height - 8;
    sheet.style.height = `${Math.min(max, Math.max(120, base - dy))}px`;
  });
  const end = () => {
    if (y0 == null) return;
    sheet.classList.remove("dragging"); sheet.style.height = "";
    const v = dy / Math.max(1, performance.now() - t0);
    const order = ["full", "half", "peek"];
    let idx = order.indexOf(sheet.dataset.state);
    if (Math.abs(dy) < 6) idx = idx === 0 ? 2 : idx - 1;                 // tap: step up (or collapse from full)
    else if (v > 0.5 || dy > 80) idx = Math.min(2, idx + (dy > 260 ? 2 : 1));
    else if (v < -0.5 || dy < -80) idx = Math.max(0, idx - (dy < -260 ? 2 : 1));
    setSheet(order[idx]);
    y0 = null;
  };
  grip.addEventListener("pointerup", end);
  grip.addEventListener("pointercancel", end);
})();

// ── Views: board / place / meeting ───────────────────────────────────────
const detail = $("#detailView");
function showBoard() {
  S.view = { kind: "board" };
  $("#boardView").hidden = false; detail.hidden = true;
  clearRoute(); renderMarkers();
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}

function openPlace(key) {
  const p = S.places.get(key);
  if (!p) return;
  const list = S.results.filter(m => m.placeKey === key);
  if (list.length === 1) return openMeeting(list[0].id);
  S.view = { kind: "place", placeKey: key };
  const all = p.meetings.map(m => (m.o = occurrence(m, S.now), m)).sort((a, b) => a.o.until - b.o.until);
  const shown = list.length ? list : all;
  $("#boardView").hidden = true; detail.hidden = false;
  detail.innerHTML = `<div class="detail">
    <div class="detail__top"><button class="btn-back" data-back>${backIcon} All meetings</button></div>
    <div class="plate" style="--lc:var(--blue)">
      <div class="plate__when"><span>${shown.length} meeting${shown.length === 1 ? "" : "s"} here${list.length ? " match" : ""}</span></div>
      <h2 class="plate__name">${esc(p.location || "Meeting place")}</h2>
      <div class="plate__place">${esc(p.address)}</div>
    </div>
    <div class="actions">${directionsBtn(p.lat, p.lng)}</div>
    <ol class="board" style="padding-bottom:20px">${shown.map((m, i) => rowHTML(m, i)).join("")}</ol>
    ${list.length && list.length < all.length ? `<p class="report">${all.length - list.length} more meeting(s) here are hidden by your filters.</p>` : ""}
  </div>`;
  focusPlace(p);
  if (!isDesktop()) setSheet("half");
}

const backIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;
const ICON = {
  dir: `<svg viewBox="0 0 24 24"><path d="M12 2 3 21l9-4 9 4z"/></svg>`,
  video: `<svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg>`,
  phone: `<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>`,
  cal: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>`,
  share: `<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>`,
  link: `<svg viewBox="0 0 24 24"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/></svg>`,
  star: `<svg viewBox="0 0 24 24" width="24" height="24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>`,
};

function directionsBtn(lat, lng) {
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && "ontouchend" in document;
  const href = apple ? `https://maps.apple.com/?daddr=${lat},${lng}` : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  return `<a class="act act--primary" href="${href}" target="_blank" rel="noopener">${ICON.dir}Directions</a>`;
}

function openMeeting(id, { fromHash = false } = {}) {
  if (id.startsWith("ma:") !== isMA() && !fromHash) return;
  if (fromHash && id.startsWith("ma:") && !isMA()) setSection("ma");
  const m = S.all.find(x => x.id === id);
  if (!m) return;
  m.o = occurrence(m, S.now);
  S.view = { kind: "meeting", id, placeKey: m.placeKey };
  const p = m.placeKey ? S.places.get(m.placeKey) : null;
  const e = etaText(m);
  const start = toMin(m.time), end = (start + m.o.dur) % 1440;
  const fav = S.favs.has(m.id);
  const fmtList = [...FORMATS, ...EXTRA_FORMATS];
  const formats = m.types.filter(t => fmtList.some(f => f.code === t));
  const groups = m.types.filter(t => [...GROUPS, ...EXTRA_GROUPS].some(f => f.code === t));
  const langs = m.types.filter(t => [...LANGUAGES, ...EXTRA_LANGUAGES].some(f => f.code === t));
  const access = m.types.filter(t => [...ACCESS, ...EXTRA_ACCESS].some(f => f.code === t));
  const spot = p || (m.offMap ? { lat: m.lat, lng: m.lng } : null);   // MA rooms elsewhere in Chicago have no map station
  const help = m.ma ? OPENNESS_HELP_MA : OPENNESS_HELP;
  const city = m.ma ? tzCity(m.tz) : "";
  const openness = m.types.includes("O") ? "O" : m.types.includes("C") ? "C" : null;
  const walk = S.me && spot ? walking(S.me, spot) : null;
  const others = p ? p.meetings.filter(x => x.id !== m.id).map(x => (x.o = occurrence(x, S.now), x)).sort((a, b) => a.o.until - b.o.until).slice(0, 6) : [];
  const source = m.ma ? "Marijuana Anonymous World Services meeting list (marijuana-anonymous.org)." : m.community ? "Added by the community and approved." : S.demo ? "Demo data — not a real meeting." : "Chicago Area Service Office (CASO) meeting list.";
  const etaLine = e.main === "Live" ? `Live · ${e.sub}` : e.unit ? `in ${e.main} ${e.unit}` : `${e.sub} ${e.main}`;

  $("#boardView").hidden = true; detail.hidden = false;
  detail.innerHTML = `<div class="detail">
    <div class="detail__top">
      <button class="btn-back" data-back>${backIcon} ${S.view.placeKey && (S.results.filter(x => x.placeKey === m.placeKey).length > 1) ? "Back" : "All meetings"}</button>
      <button class="btn-icon detail__fav${fav ? " on" : ""}" id="favBtn" aria-pressed="${fav}" aria-label="${fav ? "Remove from saved" : "Save this meeting"}">${ICON.star}</button>
    </div>
    <div class="plate" style="--lc:${primaryLine(m.types)}">
      <div class="plate__when"><span>${esc(dayLabel(m.o.daysAhead, m.day))} · ${fmtTime(start)}</span><span class="plate__eta${m.o.live ? " live" : ""}">${esc(etaLine)}</span></div>
      ${isNew(m) ? `<span class="plate__new">New · added ${esc(new Date(m.addedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }))}</span>` : ""}
      <h2 class="plate__name">${esc(m.name)}</h2>
      <div class="plate__place">${esc(m.attendance === "online" ? (m.ma && joinText(m) ? `${joinText(m)} meeting` : "Online meeting") : m.location || m.address)}</div>
    </div>
    <div class="actions">
      ${spot ? directionsBtn(spot.lat, spot.lng) : ""}
      ${m.conferenceUrl ? `<a class="act act--red" href="${esc(safeUrl(m.conferenceUrl))}" target="_blank" rel="noopener">${ICON.video}${m.join?.text ? "Open text chat" : "Join online"}</a>` : ""}
      ${m.conferencePhone ? `<a class="act" href="tel:${esc(m.conferencePhone.replace(/[^\d+,#*]/g, ""))}">${ICON.phone}Call in</a>` : ""}
      <button class="act" id="calBtn" aria-expanded="false">${ICON.cal}Add to calendar</button>
      <button class="act" id="shareBtn">${ICON.share}Share</button>
    </div>
    <div class="actions" id="calChoices" hidden style="padding-top:0"></div>
    <dl class="facts">
      <div class="fact"><dt>When</dt><dd>Every ${DAY_NAMES[m.day]}, ${fmtTime(start)} – ${fmtTime(end)}${city ? ` Chicago time<br><span class="small">${DAY_NAMES[m.localDay]} ${fmtTime(m.localTime)} ${esc(city)} time</span>` : ""}</dd></div>
      ${m.attendance !== "online" ? `<div class="fact"><dt>Where</dt><dd><b>${esc(m.location)}</b><br>${esc(m.address)}${m.region ? `<br><span class="small">${esc(m.region)}</span>` : ""}${m.locationNotes ? `<br><span class="small">${esc(m.locationNotes)}</span>` : ""}${walk ? `<br><span class="walk">${walk}</span>` : ""}</dd></div>` : ""}
      ${m.attendance !== "in_person" ? `<div class="fact"><dt>${m.attendance === "hybrid" ? "Also online" : m.ma ? "How to join" : "Online"}</dt><dd>${m.conferenceUrl ? `<a href="${esc(safeUrl(m.conferenceUrl))}" target="_blank" rel="noopener">${esc(hostOf(m.conferenceUrl))} link</a>` : m.ma && m.conferencePhone ? "" : "Link not listed"}${m.conferenceNotes ? `<br><span class="small">${esc(m.conferenceNotes)}</span>` : ""}${m.conferencePhone ? `${m.conferenceUrl ? "<br>" : ""}Phone: ${esc(m.conferencePhone)}` : ""}${m.conferencePhoneNotes ? `<br><span class="small">${esc(m.conferencePhoneNotes)}</span>` : ""}</dd></div>` : ""}
      ${openness ? `<div class="fact"><dt>Type</dt><dd><b class="type-line ${openness === "O" ? "tag--open" : "tag--closed"}">${DOOR[openness]}${LABEL[openness]}</b><br><span class="small">${esc(help[openness])}</span></dd></div>` : ""}
      ${formats.length ? `<div class="fact"><dt>Format</dt><dd class="tags">${formats.map(c => `<span class="line-tag" style="--lc:${fmtList.find(f => f.code === c).line}">${formatIcon(c, "ficon ficon--lg")}${esc(LABEL[c])}</span>`).join("")}</dd></div>` : ""}
      ${groups.length ? `<div class="fact"><dt>Group</dt><dd class="tags">${groups.map(c => `<span class="tag">${esc(LABEL[c])}</span>`).join("")}</dd></div>` : ""}
      ${langs.length ? `<div class="fact"><dt>Language</dt><dd>${langs.map(c => esc(LABEL[c])).join(", ")}</dd></div>` : ""}
      ${access.length ? `<div class="fact"><dt>Access</dt><dd>${access.map(c => esc(LABEL[c])).join(", ")}</dd></div>` : ""}
      ${m.notes ? `<div class="fact"><dt>Notes</dt><dd>${esc(m.notes)}</dd></div>` : ""}
      <div class="fact"><dt>Source</dt><dd class="small">${esc(source)}</dd></div>
    </dl>
    ${others.length ? `<div class="also"><h3>Also at this place</h3><ol class="board">${others.map((x, i) => rowHTML(x, i)).join("")}</ol></div>` : ""}
    ${m.ma ? `<p class="report">Something wrong or out of date? <a href="${esc(safeUrl(m.url))}" target="_blank" rel="noopener">Tell MA on its meeting page ↗</a></p>`
      : `<p class="report">Something wrong or out of date? <button data-fix>Suggest a fix</button></p>`}
  </div>`;

  $("#favBtn").addEventListener("click", ev => {
    const b = ev.currentTarget;
    S.favs.has(m.id) ? S.favs.delete(m.id) : S.favs.add(m.id);
    saveFavs();
    const on = S.favs.has(m.id);
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    toast(on ? "Saved on this device" : "Removed from saved");
    renderBoard(true);
  });
  $("#calBtn").addEventListener("click", ev => {
    const box = $("#calChoices");
    box.hidden = !box.hidden; ev.currentTarget.setAttribute("aria-expanded", !box.hidden);
    if (!box.hidden) box.innerHTML = addToCalendarLinks(m, S.now, p);
  });
  $("#shareBtn").addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#m=${encodeURIComponent(m.id)}`;
    const text = `${m.name} — ${DAY_NAMES[m.day]}s at ${fmtTime(start)}`;
    try {
      if (navigator.share) await navigator.share({ title: m.name, text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); toast("Link copied"); }
    } catch { /* cancelled */ }
  });
  detail.querySelector("[data-fix]")?.addEventListener("click", () => openSuggest({ correction: m, place: p }));

  if (!fromHash) history.replaceState(null, "", `#m=${encodeURIComponent(m.id)}`);
  if (p) focusPlace(p); else { clearRoute(); renderMarkers(); }
  if (!isDesktop()) setSheet("half");
}

detail.addEventListener("click", e => {
  if (e.target.closest("[data-back]")) {
    if (S.view.kind === "event") { showBoard(); return; }
    if (S.view.kind === "meeting" && S.view.placeKey && S.results.filter(x => x.placeKey === S.view.placeKey).length > 1) openPlace(S.view.placeKey);
    else showBoard();
    return;
  }
  const row = e.target.closest(".row");
  if (row) openMeeting(row.dataset.id);
});
const openRow = r => r.dataset.ev ? openEvent(r.dataset.ev) : openMeeting(r.dataset.id);
$("#board").addEventListener("click", e => { const r = e.target.closest(".row"); if (r) openRow(r); });
$("#board").addEventListener("keydown", e => { if (e.key === "Enter") { const r = e.target.closest(".row"); if (r) openRow(r); } });
detail.addEventListener("keydown", e => { if (e.key === "Enter") { const r = e.target.closest(".row"); if (r) openMeeting(r.dataset.id); } });

function focusPlace(p) {
  renderMarkers();
  const z = Math.max(map.getZoom(), 16);
  if (isDesktop()) map.flyTo([p.lat, p.lng], z, { duration: reduceMotion ? 0 : 0.7 });
  else {
    // keep the station above the half-open sheet
    const pt = map.project([p.lat, p.lng], z).add([0, map.getSize().y * 0.37]);   // middle of the strip above a 74% sheet
    map.flyTo(map.unproject(pt, z), z, { duration: reduceMotion ? 0 : 0.7 });
  }
  drawRoute(p);
}

const safeUrl = u => /^https?:\/\//i.test(u) ? u : "#";
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Meeting"; } };

// ── Where am I / walking ─────────────────────────────────────────────────
function miles(a, b) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function walking(me, p) {
  const d = miles(me, p) * 1.25;               // city grid is longer than a straight line
  const mins = Math.max(1, Math.round(d / 3 * 60));
  return `${d < 0.1 ? "Right here" : `${d.toFixed(1)} mi`} · about ${mins} min walk`;
}
function drawRoute(p) {
  clearRoute();
  if (!S.me) return;
  routeLine = L.polyline([[S.me.lat, S.me.lng], [p.lat, p.lng]], { color: "#d9b36c", weight: 4, opacity: .9, className: "route-line", interactive: false }).addTo(map);
}
function clearRoute() { if (routeLine) { routeLine.remove(); routeLine = null; } }

$("#locateBtn").addEventListener("click", () => {
  if (!navigator.geolocation) return toast("Location isn't available on this device");
  const btn = $("#locateBtn");
  btn.classList.add("on");
  navigator.geolocation.getCurrentPosition(pos => {
    S.me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const a = CONFIG.area;
    if (!meMarker) meMarker = L.marker([S.me.lat, S.me.lng], { icon: L.divIcon({ className: "", html: '<div class="me-dot"></div>', iconSize: [18, 18] }), interactive: false, zIndexOffset: 2000 }).addTo(map);
    else meMarker.setLatLng([S.me.lat, S.me.lng]);
    const inside = S.me.lat <= a.north + .01 && S.me.lat >= a.south - .01 && S.me.lng >= a.west - .01 && S.me.lng <= a.east + .01;
    if (inside) map.flyTo([S.me.lat, S.me.lng], 16, { duration: reduceMotion ? 0 : 0.8 });
    else { toast("You're outside the Near North area. Showing the whole map."); fitArea(); }
    if (S.view.kind === "meeting" || S.view.kind === "place") { const p = S.places.get(S.view.placeKey); if (p) drawRoute(p); }
  }, () => { btn.classList.remove("on"); toast("Couldn't get your location. That's okay, the map still works."); },
  { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
});
let userMoved = false;   // set once the person drags or zooms the map themselves
// Full-screen map: hides the list so the map takes the whole window; press again (or Esc) to go back.
function setMapFull(on) {
  const app = $("#app"), btn = $("#fitBtn");
  app.classList.toggle("mapfull", on);
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.setAttribute("aria-label", on ? "Exit full-screen map" : "Full-screen map");
  btn.title = btn.getAttribute("aria-label");
  setTimeout(() => { userMoved = false; frameArea(true); }, 50);
}
$("#fitBtn").addEventListener("click", () => setMapFull(!$("#app").classList.contains("mapfull")));
document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#app").classList.contains("mapfull")) setMapFull(false); });

// ── Add a meeting: pin mode ──────────────────────────────────────────────
let addType = "meeting";
function startPinMode(latlng, type) {
  if (isMA() && !type) return;
  addType = type || (S.section === "meetings" ? "meeting" : S.section === "events" ? "event" : "service");
  closePanel();
  $("#app").classList.add("pinning");
  $("#pinMode").hidden = false;
  if (latlng) map.flyTo(latlng, Math.max(map.getZoom(), 17), { duration: reduceMotion ? 0 : 0.6 });
  else map.setZoom(Math.max(map.getZoom(), 15));
}
function endPinMode() { $("#app").classList.remove("pinning"); $("#pinMode").hidden = true; }
function pinCenter() {
  // The star marks 45% down the map, not the exact centre.
  const size = map.getSize();
  return map.containerPointToLatLng([size.x / 2, size.y * 0.45]);
}
$("#addBtn").addEventListener("click", () => startPinMode());
document.addEventListener("click", e => {
  if (!e.target.closest('[data-action="add"]')) return;
  if (S.section === "sponsors") openCardForm();
  else if (isMA()) { if (e.target.closest("#missingBar")) location.href = `tel:${MA.tel}`; else window.open(MA.finder, "_blank", "noopener"); }
  else startPinMode();
});
$("#pinCancel").addEventListener("click", endPinMode);
$("#pinOnline").addEventListener("click", () => { endPinMode(); addType === "meeting" ? openSuggest({ online: true }) : openSuggestEvent({ kind: addType, online: true }); });
$("#pinConfirm").addEventListener("click", () => { const c = pinCenter(); endPinMode(); addType === "meeting" ? openSuggest({ latlng: c }) : openSuggestEvent({ kind: addType, latlng: c }); });

// ── Clock, sky, ticking ──────────────────────────────────────────────────
/* "Live" badge next to the title. It only says Live when it's true:
   real meeting data, loaded while online. Demo data says Demo; no
   connection says Offline (the list is the copy saved on the device). */
function startOnAir() {
  const el = $("#onAir");
  if (!el) return;
  const loadedAt = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });
  const paint = () => {
    const state = !navigator.onLine ? "offline" : S.demo ? "demo" : "live";
    el.dataset.state = state;
    el.querySelector("b").textContent = state === "live" ? "Live" : state === "demo" ? "Demo" : "Offline";
    el.title = state === "live" ? `Up to date — meeting list loaded ${loadedAt}`
      : state === "demo" ? "Showing demo meetings until the real list is connected"
      : "No connection — showing the list saved on this device";
    el.setAttribute("aria-label", el.title);
    el.hidden = false;
  };
  paint();
  addEventListener("online", paint);
  addEventListener("offline", paint);
}

function paintClock() {
  const n = chicagoNow();
  $("#clock").textContent = `${DAY_SHORT[n.day].toUpperCase()} ${fmtTime(n.min).replace(" ", "")} CHI`;
  const [a, b] = skyColors(n.min);
  const sky = $("#sky");
  sky.style.setProperty("--sky-a", a); sky.style.setProperty("--sky-b", b);
}

// ── Menu ─────────────────────────────────────────────────────────────────
let menuStars = null;
$("#menuBtn").addEventListener("click", () => {
  renderMenu($("#menuBody"), S); openPanel("menu", $("#menuBtn"));
  if (!menuStars) menuStars = floatingStars($("#menu"), { count: 22, maxSize: 6, speed: .5, colors: ["#d9b36c", "#f4ead4"] });
});

// ── Boot ─────────────────────────────────────────────────────────────────
async function boot() {
  const introStart = performance.now();
  const seen = sessionStorage.getItem("nnr.intro");
  const helpline = $("#helpline");
  helpline.href = `tel:${CONFIG.helpline.tel}`;
  helpline.title = `${CONFIG.helpline.label}: ${CONFIG.helpline.display}`;

  // Scenery: skyline + L train in the header; skyline, train and floating stars on the intro.
  const intro = $("#intro");
  const stopIntroSky = livingSky(intro, { clouds: 7, cloudScale: 1.4, minute: 21 * 60 + 30 });   // the opening is a night scene, so the gold title glows
  const stopIntroStars = floatingStars(intro, { count: 70, maxSize: 8 });
  intro.append(makePlanes("planes planes--intro"), makeSkyline({ cls: "skyline skyline--intro", maxWindows: 520 }), makeTrain("train train--intro"));
  const headerSkyline = makeSkyline();
  $(".sign").prepend(makePlanes(), headerSkyline);
  livingSky($(".sign"), { clouds: 6, cloudScale: .55 });
  $(".stripes").append(makeTrain());
  floatingStars($("#boardEmpty"), { count: 14, maxSize: 6, speed: .6 });

  startWeather($("#weather"));
  startQuotes($("#quote"), reduceMotion);
  initMap();
  wireCloseButtons();
  paintClock();
  renderWhen();

  try {
    const { meetings, demo, meta } = await loadMeetings();
    S.all = meetings; S.demo = demo; S.meta = meta;
    S.places = groupByPlace(meetings);
    S.aaData = { all: S.all, places: S.places };
    S.maReady = loadMA().then(({ meetings: ma, meta: maMeta }) => {
      S.maData = { all: ma, places: groupByPlace(ma), meta: maMeta };
      if (isMA()) { S.all = S.maData.all; S.places = S.maData.places; refresh(); }
    });
    loadEvents(demo).then(ev => { S.events = ev; if (S.section !== "meetings") refresh(); openFromHash(); });
    loadCards(demo).then(cards => { S.cards = cards; if (S.section === "sponsors") refresh(); });
    $("#demoBanner").hidden = !demo;
    if (demo) map.invalidateSize();
    startOnAir();
  } catch (err) {
    console.error(err);
    toast("Couldn't load meetings. Check your connection.");
  }

  // If nothing is left today (late night), start on "All week" so the board isn't empty.
  compute();
  if (!S.results.length) { S.f.when = "week"; renderWhen(); }

  const minIntro = seen || reduceMotion ? 0 : 2900;   // time for the cursive title to write itself out
  const wait = Math.max(0, minIntro - (performance.now() - introStart));
  setTimeout(() => {
    $("#intro").classList.add("done");
    setTimeout(() => { stopIntroStars(); stopIntroSky(); }, 900);
    if (reduceMotion && !localStorage.getItem("nnr.motion") && !localStorage.getItem("nnr.motionNote")) {
      localStorage.setItem("nnr.motionNote", "1");
      setTimeout(() => toast("Animations are paused because this device asks for less motion. Turn them on in the menu ☰.", 7000), 1200);
    }
    sessionStorage.setItem("nnr.intro", "1");
    fitArea(false);
    refresh();
    openFromHash();
  }, wait);

  setInterval(() => { paintClock(); refresh({ tick: true }); }, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { paintClock(); refresh({ tick: true }); } });
  // Refit whenever the map's box changes size (layout settling, rotating a phone, resizing a window),
  // unless the person has already moved the map themselves.
  userMoved = false;
  map.on("dragstart", () => { userMoved = true; });
  map.getContainer().addEventListener("wheel", () => { userMoved = true; }, { passive: true });
  map.getContainer().addEventListener("touchstart", e => { if (e.touches.length > 1) userMoved = true; }, { passive: true });
  new ResizeObserver(() => {
    if (!userMoved && S.view.kind === "board") frameArea(true);
    else { frameArea(false); map.panInsideBounds(map._nnrFrame, { animate: false }); }
  }).observe(map.getContainer());

  if (CONFIG.goatcounter) {
    const s = document.createElement("script");
    s.async = true; s.src = "https://gc.zgo.at/count.js";
    s.dataset.goatcounter = `https://${CONFIG.goatcounter}.goatcounter.com/count`;
    document.head.append(s);
  }

  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if ("serviceWorker" in navigator && (!local || new URLSearchParams(location.search).has("sw"))) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

window.addEventListener("nnr:data-changed", () => refresh());

// ── 10th Step buddy ──────────────────────────────────────────────────────
// It can suggest meetings starting soon (from whichever list is on screen) and open one.
const buddyCtx = {
  soon() {
    const list = meetingish() ? S.all : S.aaData.all, now = chicagoNow();
    return list.map(m => ({ m, o: occurrence(m, now) }))
      .filter(({ o }) => o.live ? (o.dur - o.endsIn) <= 10 : o.until <= 180)
      .sort((a, b) => a.o.until - b.o.until).slice(0, 5)
      .map(({ m, o }) => ({ id: m.id, name: m.name, when: o.live ? "Just started" : fmtIn(o.until).replace(/^./, c => c.toUpperCase()),
        where: m.attendance === "online" ? (m.ma ? `${joinText(m) || "Online"} meeting` : "Online") : m.location || m.address }));
  },
  open(id) {
    const ma = id.startsWith("ma:");
    if (ma && !isMA()) setSection("ma"); else if (!ma && S.section !== "meetings") setSection("meetings");
    openMeeting(id);
  },
};
window.addEventListener("nnr:tenth", () => openTenth(buddyCtx, $("#menuBtn")));
let hashDone = false;
function openFromHash() {
  if (hashDone) return;
  const m = location.hash.match(/^#m=(.+)$/), ev = location.hash.match(/^#e=(.+)$/);
  if (location.hash === "#tenth") { hashDone = true; history.replaceState(null, "", location.pathname + location.search); openTenth(buddyCtx); return; }
  if (m && decodeURIComponent(m[1]).startsWith("ma:")) { hashDone = true; S.maReady?.then(() => openMeeting(decodeURIComponent(m[1]), { fromHash: true })); }
  else if (m) { hashDone = true; openMeeting(decodeURIComponent(m[1]), { fromHash: true }); }
  else if (ev) {
    const id = decodeURIComponent(ev[1]), e = S.events.find(x => x.id === id);
    if (e) { hashDone = true; setSection(e.kind === "service" ? "service" : "events"); openEvent(id); }
  } else hashDone = true;
}
window.addEventListener("nnr:pin", e => {
  const d = e.detail || {};
  const ll = d.latlng || (d.lat != null ? d : null);
  startPinMode(ll ? L.latLng(ll.lat, ll.lng) : null, d.type || "meeting");
});
boot();
