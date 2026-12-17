// "Add to calendar": a weekly repeating event, Chicago time.
// The title is the meeting's own name only (no "AA"), to keep calendars discreet.
import { CONFIG } from "./config.js?v=39";
import { toMin, dateAhead } from "./time.js?v=39";
import { esc } from "./ui.js?v=39";

const pad = n => String(n).padStart(2, "0");
function stamp(now, daysAhead, minutes) {
  const extra = Math.floor(minutes / 1440);
  const { y, mo, d } = dateAhead(now, daysAhead + extra);
  const m = minutes % 1440;
  return `${y}${pad(mo)}${pad(d)}T${pad(Math.floor(m / 60))}${pad(m % 60)}00`;
}
const icsEsc = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

export function addToCalendarLinks(m, now, place) {
  const days = Math.max(0, m.o.daysAhead);
  const s = toMin(m.time);
  const start = stamp(now, days, s), end = stamp(now, days, s + m.o.dur);
  const where = m.attendance === "online" ? (m.conferenceUrl || "Online") : [m.location, m.address].filter(Boolean).join(", ");
  const details = [m.notes, m.locationNotes, m.conferenceUrl && `Join: ${m.conferenceUrl}`, m.conferencePhone && `Phone: ${m.conferencePhone}`,
    "Saved from Near North Rooms"].filter(Boolean).join("\n");

  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Near North Rooms//EN", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${m.id.replace(/[^\w-]/g, "")}@nearnorthrooms`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=${CONFIG.timeZone}:${start}`,
    `DTEND;TZID=${CONFIG.timeZone}:${end}`,
    "RRULE:FREQ=WEEKLY",
    `SUMMARY:${icsEsc(m.name)}`,
    `LOCATION:${icsEsc(where)}`,
    `DESCRIPTION:${icsEsc(details)}`,
    place ? `GEO:${place.lat};${place.lng}` : "",
    "END:VEVENT", "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
  const icsHref = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
  const file = `${m.name.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "meeting"}.ics`;

  const g = new URL("https://calendar.google.com/calendar/render");
  g.searchParams.set("action", "TEMPLATE");
  g.searchParams.set("text", m.name);
  g.searchParams.set("dates", `${start}/${end}`);
  g.searchParams.set("ctz", CONFIG.timeZone);
  g.searchParams.set("recur", "RRULE:FREQ=WEEKLY");
  g.searchParams.set("location", where);
  g.searchParams.set("details", details);

  return `
    <a class="act" href="${icsHref}" download="${esc(file)}">Apple / Outlook<br><span class="small">.ics file</span></a>
    <a class="act" href="${esc(g.toString())}" target="_blank" rel="noopener">Google<br><span class="small">Calendar</span></a>`;
}
