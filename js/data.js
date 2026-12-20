// Loads meetings (Meeting Guide JSON format) and normalises them.
import { CONFIG, publicHeaders } from "./config.js?v=65";

// A meeting counts as NEW for this many days after it first appears in the app.
export const NEW_DAYS = 30;
const DEMO_NEW = new Set(["demo-7", "demo-23", "demo-60"]);   // a few demo meetings shown as new, for previewing
export const isNew = m => !!m.addedAt && (Date.now() - new Date(m.addedAt).getTime()) < NEW_DAYS * 864e5;

const inArea = (lat, lng) => {
  const a = CONFIG.area, pad = 0.004;
  return lat <= a.north + pad && lat >= a.south - pad && lng >= a.west - pad && lng <= a.east + pad;
};

// ── Time zones (MA's online meetings are listed in each group's own time) ──
const tzFmt = new Map();
function partsIn(tz, date) {
  let f = tzFmt.get(tz);
  if (!f) tzFmt.set(tz, f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
    weekday: "short", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }));
  const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute,
           day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}
/** The moment (ms) of the next `day` at `time`, local time in `tz`. */
function nextInstant(day, time, tz) {
  const now = partsIn(tz, new Date());
  const ahead = (day - now.day + 7) % 7;
  const [h, mi] = time.split(":").map(Number);
  const wall = Date.UTC(now.y, now.mo - 1, now.d + ahead, h, mi);
  let t = wall;
  for (let i = 0; i < 2; i++) {            // wall clock minus that zone's offset at that moment
    const p = partsIn(tz, new Date(t));
    t += wall - Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
  }
  return t;
}
const pad2 = n => String(n).padStart(2, "0");
/** A weekly day/time in another time zone, as Chicago day/time. */
export function toChicago(day, time, tz) {
  if (!tz || tz === CONFIG.timeZone || !time) return { day, time };
  try {
    const c = partsIn(CONFIG.timeZone, new Date(nextInstant(day, time, tz)));
    return { day: c.day, time: `${pad2(c.h)}:${pad2(c.mi)}` };
  } catch { return { day, time }; }
}
// Short names for the time zones MA lists, for "8:00 PM New York time".
export function tzCity(tz) {
  const city = String(tz || "").split("/").pop().replace(/_/g, " ");
  return city === "Chicago" ? "" : city;
}

function normalise(raw, source) {
  const out = [];
  const days = Array.isArray(raw.day) ? raw.day : [raw.day];
  const types = Array.isArray(raw.types) ? raw.types.map(String) : [];
  if (types.includes("TC")) return out;                   // temporarily closed
  const lat = raw.latitude != null && raw.latitude !== "" ? +raw.latitude : null;
  const lng = raw.longitude != null && raw.longitude !== "" ? +raw.longitude : null;
  const hasPlace = lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng) && inArea(lat, lng);
  let attendance = raw.attendance_option;
  if (!attendance) {
    const online = types.includes("ONL") || !!raw.conference_url || !!raw.conference_phone;
    attendance = online && hasPlace ? "hybrid" : online ? "online" : "in_person";
  }
  if (attendance === "inactive") return out;
  // MA meetings elsewhere in Chicago are listed (with how far away they are) but not mapped.
  const nearby = source === "ma" && !!raw.nnr_nearby && lat != null && lng != null;
  if (attendance !== "online" && !hasPlace && !nearby) return out;   // in person, but outside the area
  const join = Array.isArray(raw.nnr_join) ? raw.nnr_join : [];
  for (const d of days) {
    const day0 = +d;
    if (!(day0 >= 0 && day0 <= 6) || !raw.time) continue;
    const tz = raw.timezone || CONFIG.timeZone;
    const { day, time } = toChicago(day0, String(raw.time).slice(0, 5), tz);
    const end = raw.end_time ? toChicago(day0, String(raw.end_time).slice(0, 5), tz).time : "";
    out.push({
      id: `${source}:${raw.slug || raw.id || raw.name}:${day0}:${raw.time}`,
      slug: raw.slug || "",
      name: (raw.name || "Meeting").trim(),
      day,
      time,
      end_time: end,
      tz, localDay: day0, localTime: String(raw.time).slice(0, 5),
      join: { video: join.includes("video"), phone: join.includes("phone"), text: join.includes("text") },
      ma: source === "ma",
      offMap: nearby && !hasPlace,
      types,
      notes: raw.notes || "",
      location: raw.location || "",
      address: raw.formatted_address || raw.address || "",
      locationNotes: raw.location_notes || "",
      region: raw.region || raw.sub_region || "",
      lat: (hasPlace || nearby) && attendance !== "online" ? lat : null,
      lng: (hasPlace || nearby) && attendance !== "online" ? lng : null,
      attendance,
      conferenceUrl: raw.conference_url || "",
      conferenceNotes: raw.conference_url_notes || "",
      conferencePhone: raw.conference_phone || "",
      conferencePhoneNotes: raw.conference_phone_notes || "",
      community: source === "community",
      url: raw.url || "",
      // When it first appeared in the app: approval date for community meetings, first nightly sighting for CASO ones.
      addedAt: raw.nnr_added || (source === "community" ? raw.created_at : null) ||
               (source === "demo" && DEMO_NEW.has(raw.slug) ? new Date(Date.now() - 3 * 864e5).toISOString() : null),
    });
  }
  return out;
}

async function getJSON(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

async function loadCommunity() {
  if (!CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey) return [];
  try {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/community_meetings?select=*`, {
      headers: publicHeaders(),
    });
    if (!r.ok) return [];
    const rows = await r.json();
    return rows.map(row => ({ ...row, day: row.days, slug: `c${row.id}` }));
  } catch { return []; }
}

export async function loadMeetings() {
  let main = [], demo = false, meta = null;
  try { main = await getJSON("data/meetings.json"); } catch { main = []; }
  try { meta = await getJSON("data/meta.json"); } catch { meta = null; }
  if (!Array.isArray(main) || main.length === 0) {
    main = await getJSON("data/demo-meetings.json");
    demo = true;
  }
  const community = await loadCommunity();
  const meetings = [
    ...main.flatMap(m => normalise(m, demo ? "demo" : "caso")),
    ...community.flatMap(m => normalise(m, "community")),
  ];
  return { meetings, demo, meta };
}

/** Marijuana Anonymous meetings (scripts/build_ma_meetings.py). Empty list if not built yet. */
export async function loadMA() {
  let raw = [], meta = null;
  try { raw = await getJSON("data/ma-meetings.json"); } catch { raw = []; }
  try { meta = await getJSON("data/ma-meta.json"); } catch { meta = null; }
  return { meetings: (Array.isArray(raw) ? raw : []).flatMap(m => normalise(m, "ma")), meta };
}

/** Group in-person meetings by building so each gets one map station. */
export function groupByPlace(meetings) {
  const places = new Map();
  for (const m of meetings) {
    if (m.lat == null || m.offMap) continue;
    const key = `${m.lat.toFixed(4)},${m.lng.toFixed(4)}`;
    let p = places.get(key);
    if (!p) places.set(key, p = { key, lat: m.lat, lng: m.lng, location: m.location, address: m.address, meetings: [] });
    p.meetings.push(m);
    m.placeKey = key;
  }
  return places;
}
