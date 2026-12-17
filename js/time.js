// Time in Chicago, whatever the phone's own time zone is.
import { CONFIG } from "./config.js?v=53";

const WEEK = 7 * 1440;
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: CONFIG.timeZone, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

/** Current Chicago clock: { y, mo, d, day (0=Sun), min (minutes since midnight), sec, week (minutes since Sun 00:00) } */
export function chicagoNow(date = new Date()) {
  const p = Object.fromEntries(fmt.formatToParts(date).map(x => [x.type, x.value]));
  const day = WD[p.weekday];
  const min = (+p.hour % 24) * 60 + +p.minute;
  return { y: +p.year, mo: +p.month, d: +p.day, day, min, sec: +p.second, week: day * 1440 + min };
}

export const toMin = t => {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

export function durationOf(m) {
  const s = toMin(m.time), e = toMin(m.end_time);
  if (e == null) return 60;
  let d = e - s;
  if (d <= 0) d += 1440;
  return Math.min(d, 240);
}

/**
 * Where a weekly meeting sits relative to now.
 * until: minutes until next start (negative while it's in progress)
 * live:  true while in progress
 * daysAhead: 0 = today (Chicago), 1 = tomorrow…
 */
export function occurrence(m, now) {
  const start = m.day * 1440 + toMin(m.time);
  const dur = durationOf(m);
  let d = ((start - now.week) % WEEK + WEEK) % WEEK;
  const since = d === 0 ? 0 : WEEK - d;
  const live = since < dur;
  const until = live ? -since : d;
  const absStart = now.week + until;               // minutes from this Sunday 00:00 (may exceed a week)
  const daysAhead = Math.floor(absStart / 1440) - now.day;
  return { until, live, dur, daysAhead, endsIn: live ? dur - since : null };
}

export function fmtTime(t) {
  const mins = typeof t === "number" ? t : toMin(t);
  let h = Math.floor(mins / 60) % 24, m = mins % 60;
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return m ? `${h}:${String(m).padStart(2, "0")} ${ap}` : `${h} ${ap}`;
}

export function fmtHourShort(h) {
  if (h === 0 || h === 24) return "12a";
  if (h === 12) return "12p";
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

export function dayLabel(daysAhead, day) {
  if (daysAhead === 0) return "Today";
  if (daysAhead === 1) return "Tomorrow";
  return DAY_NAMES[day];
}

/** The calendar date (Chicago) `daysAhead` days from now, as {y,mo,d}. */
export function dateAhead(now, daysAhead) {
  const t = new Date(Date.UTC(now.y, now.mo - 1, now.d + daysAhead));
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export const isoDate = ({ y, mo, d }) => `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Days from Chicago-today to an ISO date (yyyy-mm-dd). */
export function daysUntilDate(now, iso) {
  const [y, mo, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(now.y, now.mo - 1, now.d)) / 864e5);
}

/** Time-of-day palette for the "lake light" band. */
export function skyColors(min) {
  const h = min / 60;
  if (h < 5)  return ["#0b1a33", "#1c3a6b"];
  if (h < 7.5) return ["#f08a5d", "#41b6e6"];
  if (h < 16.5) return ["#41b6e6", "#b3ddf2"];
  if (h < 19.5) return ["#e8263a", "#ffb547"];
  if (h < 21) return ["#6a3db8", "#e8263a"];
  return ["#0b1a33", "#1c3a6b"];
}
