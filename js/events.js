// Fellowship & Events and Service Opportunities: loading, list rows, detail view, map pins.
import { CONFIG, publicHeaders } from "./config.js?v=36";
import { chicagoNow, dateAhead, isoDate, fmtTime } from "./time.js?v=36";
import { esc } from "./ui.js?v=36";

export const EVENT_CATEGORIES = ["Dance", "Picnic / BBQ", "Potluck", "Speaker jam", "Anniversary / Birthday night", "Holiday gathering", "Retreat / Workshop", "Sports / Outing", "Other"];
export const SERVICE_CATEGORIES = ["Coffee & setup", "Greeter", "Literature", "Secretary / Treasurer", "H&I (hospitals & institutions)", "Phone line / Answering service", "Intergroup / Central office", "Sponsorship", "Other"];

export const SECTIONS = {
  meetings: { title: "Meetings", short: "Meetings" },
  events: { title: "Fellowship & Events", short: "Events", ask: "Know of an event not on the list?", sub: "Dances, picnics, potlucks, speaker jams…", noun: "event" },
  service: { title: "Service Opportunities", short: "Service", ask: "Know of a service need not on the list?", sub: "Coffee, greeting, H&I, phone shifts…", noun: "service opportunity" },
};

// ── Loading ──────────────────────────────────────────────────────────────
const COLS = "id,kind,title,starts_on,ends_on,start_time,end_time,attendance,latitude,longitude,location,address,location_notes,conference_url,host,category,cost,link,description,how_to_help";

function norm(r, demo = false) {
  return {
    id: `e${r.id}`, kind: r.kind || "event", title: r.title, date: r.starts_on || null, endDate: r.ends_on || null,
    time: r.start_time || "", endTime: r.end_time || "", attendance: r.attendance || "in_person",
    lat: r.latitude != null ? +r.latitude : null, lng: r.longitude != null ? +r.longitude : null,
    location: r.location || "", address: r.address || "", locationNotes: r.location_notes || "",
    url: r.conference_url || "", host: r.host || "", category: r.category || "", cost: r.cost || "",
    link: r.link || "", description: r.description || "", howToHelp: r.how_to_help || "", demo,
  };
}

export async function loadEvents(includeDemo) {
  let rows = [];
  if (CONFIG.supabaseUrl && CONFIG.supabaseAnonKey) {
    try {
      const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/events?select=${COLS}&order=starts_on.asc.nullsfirst`, { headers: publicHeaders() });
      if (r.ok) rows = (await r.json()).map(x => norm(x));
    } catch { /* offline: no events */ }
  }
  if (includeDemo) rows = rows.concat(demoEvents());
  return rows;
}

// Clearly-labelled demo items, dated relative to today so they never go stale.
function demoEvents() {
  const now = chicagoNow(), d = n => isoDate(dateAhead(now, n));
  const raw = [
    { id: "d1", kind: "event", title: "Demo · Winter Fellowship Dance", starts_on: d(3), start_time: "19:30", end_time: "23:00", latitude: 41.8996, longitude: -87.6312, location: "Demo Parish Hall", address: "Demo location — Gold Coast", host: "Demo Group", category: "Dance", cost: "$10 at the door", description: "Music, coffee and dessert. Everyone welcome. (Demo — not a real event.)" },
    { id: "d2", kind: "event", title: "Demo · Potluck & Speaker", starts_on: d(6), start_time: "18:00", end_time: "21:00", latitude: 41.9118, longitude: -87.6440, location: "Demo Community Room", address: "Demo location — Old Town", host: "Demo Sunday Group", category: "Potluck", cost: "Free — bring a dish", description: "Dinner at 6, speaker at 7:30. (Demo — not a real event.)" },
    { id: "d3", kind: "event", title: "Demo · Lakefront Picnic", starts_on: d(10), start_time: "12:00", end_time: "16:00", latitude: 41.9135, longitude: -87.6262, location: "Demo spot near North Ave Beach", address: "Demo location — lakefront", host: "Demo Young People's Group", category: "Picnic / BBQ", cost: "Free", description: "Games, grill and fellowship by the lake. (Demo — not a real event.)" },
    { id: "d4", kind: "service", title: "Demo · Coffee maker needed", latitude: 41.8930, longitude: -87.6345, location: "Demo Library Room #15", address: "Demo location — River North", host: "Demo Men's Stag", category: "Coffee & setup", how_to_help: "Arrive 20 minutes early on Wednesdays. Ask for the group secretary after the meeting.", description: "A great first commitment. (Demo — not a real opening.)" },
    { id: "d5", kind: "service", title: "Demo · H&I panel speakers", attendance: "in_person", latitude: 41.8865, longitude: -87.6480, location: "Demo facility", address: "Demo location — Fulton Market", host: "Demo H&I Committee", category: "H&I (hospitals & institutions)", how_to_help: "Come to the H&I committee meeting, first Tuesday of the month, to sign up.", description: "Carry the message into treatment centers. (Demo — not a real opening.)" },
    { id: "d6", kind: "service", title: "Demo · Answering service volunteers", attendance: "online", host: "Demo Central Office", category: "Phone line / Answering service", how_to_help: "Evening and overnight shifts from home. Training provided.", description: "Help answer the 24-hour line. (Demo — not a real opening.)" },
  ];
  return raw.map(r => norm(r, true));
}

// ── Helpers ──────────────────────────────────────────────────────────────
const todayIso = () => isoDate(dateAhead(chicagoNow(), 0));
const fmtDate = (iso, opts = { weekday: "short", month: "short", day: "numeric" }) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
};
export function whenText(ev) {
  if (!ev.date) return ev.time ? `Ongoing · ${fmtTime(ev.time)}` : "Ongoing";
  const t = ev.time ? ` · ${fmtTime(ev.time)}${ev.endTime ? `–${fmtTime(ev.endTime)}` : ""}` : "";
  const range = ev.endDate && ev.endDate !== ev.date ? ` – ${fmtDate(ev.endDate)}` : "";
  return `${fmtDate(ev.date)}${range}${t}`;
}
function relDay(iso) {
  const [y, m, d] = iso.split("-").map(Number), [ty, tm, td] = todayIso().split("-").map(Number);
  const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 864e5);
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n < 7 ? fmtDate(iso, { weekday: "long" }) : fmtDate(iso, { weekday: "long", month: "long", day: "numeric" });
}

/** Items for a section, upcoming only, soonest first (ongoing service roles first). */
export function itemsFor(all, section, q = "") {
  const kind = section === "service" ? "service" : "event";
  const today = todayIso();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter(e => e.kind === kind)
    .filter(e => !e.date || (e.endDate || e.date) >= today)
    .filter(e => !words.length || words.every(w => `${e.title} ${e.host} ${e.location} ${e.category} ${e.description} ${e.howToHelp}`.toLowerCase().includes(w)))
    .sort((a, b) => (a.date || "") .localeCompare(b.date || "") || (a.time || "").localeCompare(b.time || "") || a.title.localeCompare(b.title));
}

// ── List ─────────────────────────────────────────────────────────────────
const ICON = {
  event: `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.4 5.6 6.1.6-4.6 4 1.4 6-5.3-3.2-5.3 3.2 1.4-6-4.6-4 6.1-.6z"/></svg>`,
  service: `<svg viewBox="0 0 24 24"><path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V10V4a1.5 1.5 0 0 1 3 0v6-4.5a1.5 1.5 0 0 1 3 0V11v-2a1.5 1.5 0 0 1 3 0v5c0 4-2.7 7-6.5 7h-1c-2 0-3.4-.9-4.6-2.5L4 14.6a1.6 1.6 0 0 1 2.4-2z"/></svg>`,
};

export function listHTML(items, section) {
  if (!items.length) return "";
  let html = "", last = null;
  items.forEach((e, i) => {
    const g = e.date ? relDay(e.date) : "Ongoing — help any week";
    if (g !== last) { html += `<li class="board__day">${esc(g)}</li>`; last = g; }
    const tile = e.date
      ? `<span class="ev-tile"><b>${esc(fmtDate(e.date, { month: "short" }))}</b><i>${+e.date.slice(8)}</i></span>`
      : `<span class="ev-tile ev-tile--icon">${ICON.service}</span>`;
    const where = e.attendance === "online" ? "Online" : e.location || e.address;
    html += `<li class="row row--ev" tabindex="0" data-ev="${esc(e.id)}" style="--d:${Math.min(i * 30, 500)}ms">
      ${tile}
      <div class="row__main">
        <div class="row__name">${esc(e.title)}</div>
        <div class="row__sub">${esc([e.time ? fmtTime(e.time) : "", where].filter(Boolean).join(" · "))}</div>
        <div class="row__tags">${e.category ? `<span class="tag tag--gold">${esc(e.category)}</span>` : ""}${e.cost ? `<span class="tag">${esc(e.cost)}</span>` : ""}${e.host ? `<span class="tag">${esc(e.host)}</span>` : ""}</div>
      </div>
      <span class="row__chev" aria-hidden="true">›</span>
    </li>`;
  });
  return html;
}

// ── Map pins ─────────────────────────────────────────────────────────────
let layer = null;
export function renderPins(map, L, items, onOpen, selectedId) {
  if (!layer) layer = L.layerGroup().addTo(map);
  layer.clearLayers();
  for (const e of items) {
    if (e.lat == null || e.attendance === "online") continue;
    const html = `<div class="ev-pin ev-pin--${e.kind}${e.id === selectedId ? " ev-pin--sel" : ""}">${ICON[e.kind]}</div>`;
    const mk = L.marker([e.lat, e.lng], { icon: L.divIcon({ className: "ev-pin-icon", html, iconSize: [30, 30], iconAnchor: [15, 15] }), title: e.title, riseOnHover: true });
    mk.bindTooltip(`${esc(e.title)}${e.date ? ` · ${esc(fmtDate(e.date))}` : ""}`, { className: "stn-tip", direction: "top", offset: [0, -14] });
    mk.on("click", () => onOpen(e.id));
    mk.addTo(layer);
  }
}
export function clearPins() { if (layer) layer.clearLayers(); }

// ── Calendar (one-time) ──────────────────────────────────────────────────
const pad = n => String(n).padStart(2, "0");
function stamp(iso, t) { return `${iso.replace(/-/g, "")}T${t ? t.replace(":", "") : "1200"}00`; }
export function calendarLinks(e) {
  if (!e.date) return "";
  const start = stamp(e.date, e.time || "12:00");
  let end;
  if (e.endTime) end = stamp(e.endDate || e.date, e.endTime);
  else { const [h, m] = (e.time || "12:00").split(":").map(Number); end = stamp(e.endDate || e.date, `${pad(Math.min(23, h + 2))}:${pad(m)}`); }
  const where = e.attendance === "online" ? (e.url || "Online") : [e.location, e.address].filter(Boolean).join(", ");
  const details = [e.description, e.link && `More: ${e.link}`, "Saved from Near North Rooms"].filter(Boolean).join("\n");
  const x = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Near North Rooms//EN", "BEGIN:VEVENT",
    `UID:${e.id}@nearnorthrooms`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=${CONFIG.timeZone}:${start}`, `DTEND;TZID=${CONFIG.timeZone}:${end}`,
    `SUMMARY:${x(e.title)}`, `LOCATION:${x(where)}`, `DESCRIPTION:${x(details)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const g = new URL("https://calendar.google.com/calendar/render");
  g.searchParams.set("action", "TEMPLATE"); g.searchParams.set("text", e.title); g.searchParams.set("dates", `${start}/${end}`);
  g.searchParams.set("ctz", CONFIG.timeZone); g.searchParams.set("location", where); g.searchParams.set("details", details);
  return `<a class="act" href="data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}" download="event.ics">Apple / Outlook<br><span class="small">.ics file</span></a>
          <a class="act" href="${esc(g.toString())}" target="_blank" rel="noopener">Google<br><span class="small">Calendar</span></a>`;
}

// ── Detail ───────────────────────────────────────────────────────────────
const safe = u => /^https?:\/\//i.test(u) ? u : "#";
export function detailHTML(e, { backIcon, directionsBtn, icons }) {
  const isService = e.kind === "service";
  return `<div class="detail">
    <div class="detail__top"><button class="btn-back" data-back>${backIcon} ${isService ? "All service" : "All events"}</button></div>
    <div class="plate" style="--lc:var(--gold)">
      <div class="plate__when"><span>${esc(e.category || (isService ? "Service" : "Event"))}</span><span class="plate__eta">${esc(e.date ? relDay(e.date) : "Ongoing")}</span></div>
      <h2 class="plate__name">${esc(e.title)}</h2>
      <div class="plate__place">${esc(e.attendance === "online" ? "Online" : e.location || e.address)}</div>
    </div>
    <div class="actions">
      ${e.lat != null && e.attendance !== "online" ? directionsBtn(e.lat, e.lng) : ""}
      ${e.url ? `<a class="act act--red" href="${esc(safe(e.url))}" target="_blank" rel="noopener">${icons.video}Join online</a>` : ""}
      ${e.date ? `<button class="act" id="evCalBtn">${icons.cal}Add to calendar</button>` : ""}
      ${e.link ? `<a class="act" href="${esc(safe(e.link))}" target="_blank" rel="noopener">${icons.link}More info</a>` : ""}
      <button class="act" id="evShareBtn">${icons.share}Share</button>
    </div>
    <div class="actions" id="evCal" hidden style="padding-top:0"></div>
    <dl class="facts">
      <div class="fact"><dt>When</dt><dd>${esc(whenText(e))}</dd></div>
      ${e.attendance !== "online" ? `<div class="fact"><dt>Where</dt><dd><b>${esc(e.location)}</b>${e.address ? `<br>${esc(e.address)}` : ""}${e.locationNotes ? `<br><span class="small">${esc(e.locationNotes)}</span>` : ""}</dd></div>` : ""}
      ${e.host ? `<div class="fact"><dt>Hosted by</dt><dd>${esc(e.host)}</dd></div>` : ""}
      ${e.cost ? `<div class="fact"><dt>Cost</dt><dd>${esc(e.cost)}</dd></div>` : ""}
      ${e.howToHelp ? `<div class="fact"><dt>How to help</dt><dd>${esc(e.howToHelp)}</dd></div>` : ""}
      ${e.description ? `<div class="fact"><dt>About</dt><dd>${esc(e.description)}</dd></div>` : ""}
      <div class="fact"><dt>Source</dt><dd class="small">${e.demo ? "Demo data — not real." : "Added by the community and approved."}</dd></div>
    </dl>
  </div>`;
}
