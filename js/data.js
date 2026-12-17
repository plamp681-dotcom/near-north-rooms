// Loads meetings (Meeting Guide JSON format) and normalises them.
import { CONFIG, publicHeaders } from "./config.js?v=48";

// A meeting counts as NEW for this many days after it first appears in the app.
export const NEW_DAYS = 30;
const DEMO_NEW = new Set(["demo-7", "demo-23", "demo-60"]);   // a few demo meetings shown as new, for previewing
export const isNew = m => !!m.addedAt && (Date.now() - new Date(m.addedAt).getTime()) < NEW_DAYS * 864e5;

const inArea = (lat, lng) => {
  const a = CONFIG.area, pad = 0.004;
  return lat <= a.north + pad && lat >= a.south - pad && lng >= a.west - pad && lng <= a.east + pad;
};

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
  if (attendance !== "online" && !hasPlace) return out;   // in person, but outside the area
  for (const d of days) {
    const day = +d;
    if (!(day >= 0 && day <= 6) || !raw.time) continue;
    out.push({
      id: `${source}:${raw.slug || raw.id || raw.name}:${day}:${raw.time}`,
      slug: raw.slug || "",
      name: (raw.name || "Meeting").trim(),
      day,
      time: String(raw.time).slice(0, 5),
      end_time: raw.end_time ? String(raw.end_time).slice(0, 5) : "",
      types,
      notes: raw.notes || "",
      location: raw.location || "",
      address: raw.formatted_address || raw.address || "",
      locationNotes: raw.location_notes || "",
      region: raw.region || raw.sub_region || "",
      lat: hasPlace && attendance !== "online" ? lat : null,
      lng: hasPlace && attendance !== "online" ? lng : null,
      attendance,
      conferenceUrl: raw.conference_url || "",
      conferenceNotes: raw.conference_url_notes || "",
      conferencePhone: raw.conference_phone || "",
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

/** Group in-person meetings by building so each gets one map station. */
export function groupByPlace(meetings) {
  const places = new Map();
  for (const m of meetings) {
    if (m.lat == null) continue;
    const key = `${m.lat.toFixed(4)},${m.lng.toFixed(4)}`;
    let p = places.get(key);
    if (!p) places.set(key, p = { key, lat: m.lat, lng: m.lng, location: m.location, address: m.address, meetings: [] });
    p.meetings.push(m);
    m.placeKey = key;
  }
  return places;
}
