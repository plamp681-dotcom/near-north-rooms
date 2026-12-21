// 10th Step buddy: a private nightly review, spot checks and "inside weather" check-ins,
// kept company by Ollie, a night owl. Everything stays on this device (localStorage),
// optionally encrypted with a PIN (AES-GCM, key derived with PBKDF2). Nothing is ever sent anywhere.
import { CONFIG } from "./config.js?v=66";
import { chicagoNow, isoDate, DAY_NAMES } from "./time.js?v=66";
import { esc, toast, openPanel, closePanel } from "./ui.js?v=66";

const KEY = "nnr.tenth";
const BUDDY = "Ollie";
let data = null;          // { v, entries: [...], settings: {...} } once loaded / unlocked
let cryptoKey = null, salt = null;   // set when a PIN lock is on and unlocked
let ctx = { soon: () => [], open: () => {} };
let view = "home", viewArg = null;
const body = () => document.getElementById("tenthBody");

// ── Storage (plain, or encrypted with a PIN) ─────────────────────────────
const te = new TextEncoder(), td = new TextDecoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const raw = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
const isLocked = () => !!raw()?.enc;
const blank = () => ({ v: 1, entries: [], settings: { remindAt: "21:30" } });

async function deriveKey(pin, s) {
  const base = await crypto.subtle.importKey("raw", te.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: s, iterations: 250000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function save() {
  if (cryptoKey) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cryptoKey, te.encode(JSON.stringify(data)));
    localStorage.setItem(KEY, JSON.stringify({ enc: 1, salt: b64(salt), iv: b64(iv), data: b64(ct) }));
  } else localStorage.setItem(KEY, JSON.stringify(data));
}
async function unlock(pin) {
  const r = raw();
  const s = unb64(r.salt), k = await deriveKey(pin, s);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(r.iv) }, k, unb64(r.data));   // throws on a wrong PIN
  data = JSON.parse(td.decode(pt)); cryptoKey = k; salt = s;
}
function load() {
  if (data) return true;
  const r = raw();
  if (r?.enc) return false;                       // needs the PIN
  data = r && Array.isArray(r.entries) ? r : blank();
  data.settings = { remindAt: "21:30", ...(data.settings || {}) };
  return true;
}

// ── Days ─────────────────────────────────────────────────────────────────
// A day's review can be written until 4 AM, so a 1 AM review still counts for "tonight".
const dayKey = (t = Date.now()) => isoDate(chicagoNow(new Date(t - 4 * 3600e3)));
const shiftDay = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const dayName = iso => {
  const today = dayKey();
  if (iso === today) return "Today";
  if (iso === shiftDay(today, -1)) return "Yesterday";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
};
const timeOf = at => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: CONFIG.timeZone });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const of = (type, day) => data.entries.filter(e => e.type === type && (!day || e.day === day));
const tonight = () => of("night", dayKey())[0] || null;

/** Nights in a row with a review, counting back from tonight (or last night, if tonight isn't done yet). */
function streak() {
  const days = new Set(of("night").map(e => e.day));
  let d = dayKey(), n = 0;
  if (!days.has(d)) d = shiftDay(d, -1);
  while (days.has(d)) { n++; d = shiftDay(d, -1); }
  return n;
}
const nightsThisMonth = () => { const m = dayKey().slice(0, 7); return new Set(of("night").filter(e => e.day.startsWith(m)).map(e => e.day)).size; };
const openApologies = () => of("night").filter(e => e.apology?.yes && e.apology.text && !e.apology.done && e.day >= shiftDay(dayKey(), -30))
  .sort((a, b) => a.day < b.day ? 1 : -1);

/** One line for the menu card. */
export function tenthStatus() {
  if (isLocked() && !data) return "Locked with your PIN.";
  if (!load() || !data.entries.length) return "A private nightly review, spot checks and check-ins. Everything stays on this phone.";
  const s = streak();
  if (tonight()) return `Tonight's review is done${s > 1 ? ` · ${s} nights in a row` : ""}.`;
  return s ? `Tonight's review is waiting · ${s} night${s === 1 ? "" : "s"} in a row so far.` : "Tonight's review is waiting when you are.";
}

// ── Inside weather & the owl ──────────────────────────────────────────────
export const WEATHER = [
  { k: "storm", label: "Stormy", hint: "Really struggling" },
  { k: "rain", label: "Rainy", hint: "Heavy, low" },
  { k: "cloudy", label: "Cloudy", hint: "Unsettled" },
  { k: "breezy", label: "Breezy", hint: "Doing okay" },
  { k: "clear", label: "Clear", hint: "Good, at peace" },
];
const WX_ICON = {
  storm: `<path d="M7 15a4 4 0 0 1 .6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17.5 15z"/><path d="m12.5 14-2 4h3l-2 4"/>`,
  rain: `<path d="M7 14a4 4 0 0 1 .6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17.5 14z"/><path d="M9 17l-1 3M13 17l-1 3M17 17l-1 3"/>`,
  cloudy: `<path d="M7 18a4 4 0 0 1 .6-8 5.5 5.5 0 0 1 10.6 1.5A3.3 3.3 0 0 1 17.5 18z"/>`,
  breezy: `<circle cx="9" cy="8" r="3.2"/><path d="M9 2.5v1M3.5 8h1M5 4l.7.7M13 4l-.7.7"/><path d="M4 14h11a2.5 2.5 0 1 0-2.4-3.2M4 18h14a2.5 2.5 0 1 1-2.4 3.2"/>`,
  clear: `<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>`,
};
const wxIcon = k => `<svg class="t-wx t-wx--${k}" viewBox="0 0 24 24" aria-hidden="true">${WX_ICON[k] || ""}</svg>`;

/** Ollie, drawn in the app's gold line style. His eyes follow the inside weather. */
export function owlSVG(mood = "breezy", cls = "owl") {
  const lids = {
    clear: `<path class="owl__lid" d="M18.5 29.5q5.5-5 11 0M34.5 29.5q5.5-5 11 0"/>`,
    breezy: `<circle class="owl__pupil" cx="24" cy="30" r="2.8"/><circle class="owl__pupil" cx="40" cy="30" r="2.8"/>`,
    cloudy: `<circle class="owl__pupil" cx="24" cy="31" r="2.6"/><circle class="owl__pupil" cx="40" cy="31" r="2.6"/><path class="owl__lid" d="M18 28h12M34 28h12"/>`,
    rain: `<circle class="owl__pupil" cx="24" cy="31.5" r="2.6"/><circle class="owl__pupil" cx="40" cy="31.5" r="2.6"/><path class="owl__brow" d="M19 22.5l9 2.5M45 22.5l-9 2.5"/>`,
    storm: `<circle class="owl__pupil" cx="24" cy="30.5" r="3"/><circle class="owl__pupil" cx="40" cy="30.5" r="3"/><path class="owl__brow" d="M19 25l9-2.5M45 25l-9-2.5"/>`,
  }[mood] || "";
  return `<svg class="${cls} owl--${mood}" viewBox="0 0 64 64" aria-hidden="true">
    <path class="owl__body" d="M13 31c0-13 8.5-20 19-20s19 7 19 20v10c0 10-8.5 17-19 17S13 51 13 41z"/>
    <path class="owl__tuft" d="M16 18 13 8l9 6M48 18l3-10-9 6"/>
    <circle class="owl__eye" cx="24" cy="30" r="6.5"/><circle class="owl__eye" cx="40" cy="30" r="6.5"/>${lids}
    <path class="owl__beak" d="M29.5 37 32 41.5l2.5-4.5z"/>
    <path class="owl__belly" d="M25 47l3.5 2 3.5-2 3.5 2 3.5-2M27 52l2.5 1.5L32 52l2.5 1.5L37 52"/>
    <path class="owl__branch" d="M6 59h52M22 58v3M42 58v3"/>
  </svg>`;
}

// What Ollie says. Picked by the day, so it doesn't change every time the screen redraws.
const SAY = {
  first: ["Hi, I'm Ollie. I keep you company while you look back at your day. Everything you write stays on this phone."],
  morning: ["Morning. How's the weather inside today?", "New day. Want to check in before it gets going?"],
  day: ["Something bothering you? A quick spot check beats carrying it till tonight.", "How's it going in there right now?"],
  evening: ["Evening. Ready to look back at today, honestly and kindly?", "Let's take a look at the day. No grades, just honesty.", "Sit down a minute. How did today go?"],
  done: ["That's today's review done. Rest easy.", "Done for tonight. Tomorrow's a fresh page.", "Good work tonight. Showing up is the whole thing."],
  storm: ["That sounds heavy. You don't have to carry it alone tonight.", "Stormy days pass. Who could you call right now?"],
  rain: ["A low day. Be gentle with yourself, and reach out if you can.", "Rainy inside. A meeting or a call often helps."],
  clear: ["Clear skies. Worth noticing what helped.", "Good to hear. Hold on to what's working."],
  spot: ["Pause. Let's look at it before it grows.", "Name it, look at it, then decide the next right thing."],
};
const pick = arr => arr[(+dayKey().replace(/-/g, "") + data.entries.length) % arr.length];
function line() {
  if (!data.entries.length) return SAY.first[0];
  if (tonight()) return pick(SAY.done);
  const last = of("check", dayKey()).at(-1);
  if (last && (last.weather === "storm" || last.weather === "rain" || last.weather === "clear")) return pick(SAY[last.weather]);
  const h = chicagoNow().min / 60;
  return pick(h < 4 || h >= 17 ? SAY.evening : h < 11 ? SAY.morning : SAY.day);
}
const mood = () => of("check", dayKey()).at(-1)?.weather || (tonight() ? "clear" : "breezy");
const buddy = (text, m = mood()) => `<div class="t-buddy">${owlSVG(m)}<p class="t-say" role="status">${esc(text)}</p></div>`;

// ── The nightly review: the questions from the review on page 86 of "Alcoholics Anonymous", in our own words ──
const NIGHT_Q = [
  { k: "resentful", q: "Was I resentful today?", more: "At whom, or about what?" },
  { k: "selfish", q: "Was I selfish?", more: "Where did it show up?" },
  { k: "dishonest", q: "Was I dishonest?", more: "With whom, or about what?" },
  { k: "afraid", q: "Was I afraid?", more: "Of what?" },
  { k: "apology", q: "Do I owe anyone an apology?", more: "Who, and for what? It stays on your list until you check it off." },
  { k: "secret", q: "Am I keeping something to myself that I should talk over with someone?", more: "What is it, and who could I tell?" },
];
const KIND = [["yes", "Yes"], ["mostly", "Mostly"], ["no", "Not really"]];
const FOCUS = [["me", "Mostly myself"], ["both", "Some of both"], ["others", "Others"]];
const FEELINGS = ["Angry", "Hurt", "Afraid", "Anxious", "Ashamed", "Jealous", "Lonely", "Restless", "Sad", "Craving"];
const NEXT = [["pause", "Pause and breathe"], ["pray", "Pray or meditate"], ["call", "Call someone"], ["amends", "Make it right now"], ["meeting", "Go to a meeting"], ["letgo", "Let it go for now"]];

const choice = (name, opts, val) => `<div class="t-choices" role="radiogroup">${opts.map(([v, l]) =>
  `<label class="chip"><input type="radio" name="${name}" value="${v}"${val === v ? " checked" : ""}>${esc(l)}</label>`).join("")}</div>`;
const area = (name, label, val = "", ph = "") => `<label class="field"><span>${label}</span><textarea name="${name}" maxlength="2000" placeholder="${esc(ph)}">${esc(val)}</textarea></label>`;

// ── Views ────────────────────────────────────────────────────────────────
function go(v, arg = null) { view = v; viewArg = arg; render(); body().scrollTop = 0; }

function render() {
  const el = body(); if (!el) return;
  if (!load()) { el.innerHTML = lockedView(); return; }
  el.innerHTML = ({ home: homeView, night: nightView, spot: spotView, check: checkView, after: afterView,
    history: historyView, entry: entryView, settings: settingsView }[view] || homeView)();
}

function homeView() {
  const t = tonight(), s = streak(), apol = openApologies();
  const checks = of("check", dayKey()), spots = of("spot", dayKey());
  return `${buddy(line())}
    <div class="card t-card">
      <h3>How's the weather inside?</h3>
      <div class="t-wxrow">${WEATHER.map(w => `<button class="t-wxbtn" data-check="${w.k}" title="${esc(w.hint)}">${wxIcon(w.k)}<span>${w.label}</span></button>`).join("")}</div>
      ${checks.length ? `<p class="small t-today">Today: ${checks.map(c => `<span>${wxIcon(c.weather)} ${esc(timeOf(c.at))}</span>`).join("")}</p>` : `<p class="small">Tap one to check in. Do it as often as you like.</p>`}
    </div>
    <div class="t-actions">
      <button class="btn red wide" data-go="night">${t ? "Edit tonight's review" : "Tonight's review"}</button>
      <button class="btn ghost wide" data-go="spot">Something's bothering me</button>
    </div>
    ${spots.length ? `<p class="small t-center">${spots.length} spot check${spots.length === 1 ? "" : "s"} today. They'll be in tonight's review.</p>` : ""}
    ${apol.length ? `<div class="card t-card"><h3>Making it right</h3>${apol.map(e => `<label class="t-todo"><input type="checkbox" data-amend="${e.id}"><span>${esc(e.apology.text)}<small>${esc(dayName(e.day))}</small></span></label>`).join("")}</div>` : ""}
    <div class="t-stats">
      <div><b>${s}</b><span>night${s === 1 ? "" : "s"} in a row</span></div>
      <div><b>${nightsThisMonth()}</b><span>this month</span></div>
      <div><b>${of("spot").length}</b><span>spot checks</span></div>
    </div>
    <div class="t-links"><button class="btn-text" data-go="history">History</button><button class="btn-text" data-go="settings">Lock, reminder &amp; backup</button></div>
    <p class="small t-center">Private: everything stays on this phone${isLocked() ? ", locked with your PIN" : ""}. Nothing is sent anywhere.</p>`;
}

function nightView() {
  const e = tonight() || {};
  const spots = of("spot", dayKey()), checks = of("check", dayKey());
  return `${buddy(e.id ? "Here's tonight's review. Change anything you like." : "Let's look at today. Answer what fits, skip what doesn't.")}
    <form id="tForm" data-kind="night">
      ${spots.length || checks.length ? `<div class="card t-card"><h3>Earlier today</h3>
        ${checks.map(c => `<p class="small">${wxIcon(c.weather)} ${esc(WEATHER.find(w => w.k === c.weather)?.label || "")} at ${esc(timeOf(c.at))}${c.note ? `: ${esc(c.note)}` : ""}</p>`).join("")}
        ${spots.map(sp => `<p class="small"><b>Spot check, ${esc(timeOf(sp.at))}:</b> ${esc([sp.feelings?.join(", "), sp.what].filter(Boolean).join(". "))}</p>`).join("")}</div>` : ""}
      ${NIGHT_Q.map(q => {
        const a = q.k === "apology" ? e.apology : e[q.k];
        return `<div class="t-q"><p class="t-q__q">${esc(q.q)}</p>${choice(q.k, [["yes", "Yes"], ["no", "No"]], a?.yes === true ? "yes" : a?.yes === false ? "no" : "")}
          <div class="t-more"><textarea name="${q.k}_note" maxlength="1000" placeholder="${esc(q.more)}">${esc(a?.text || "")}</textarea></div></div>`;
      }).join("")}
      <div class="t-q"><p class="t-q__q">Was I kind and loving toward everyone?</p>${choice("kind", KIND, e.kind?.v)}
        <div class="t-more t-more--always"><textarea name="kind_note" maxlength="1000" placeholder="Anyone in particular? (optional)">${esc(e.kind?.text || "")}</textarea></div></div>
      ${area("better", "What could I have done better?", e.better)}
      <div class="t-q"><p class="t-q__q">Was I thinking mostly of myself, or of what I could do for others?</p>${choice("focus", FOCUS, e.focus)}</div>
      ${area("well", "What went well today?", e.well)}
      <fieldset class="field"><legend>Grateful for</legend>
        ${[0, 1, 2].map(i => `<input type="text" name="grateful" maxlength="200" value="${esc(e.grateful?.[i] || "")}" placeholder="${["One thing", "Another", "And one more"][i]}">`).join("")}</fieldset>
      <label class="field"><span>Today in one line</span><input type="text" name="summary" maxlength="300" value="${esc(e.summary || "")}" placeholder="Optional"></label>
      <p class="small">The questions come from the nightly review on page 86 of <i>Alcoholics Anonymous</i>. Talk over anything big with your sponsor.</p>
      <div class="t-actions"><button class="btn red wide" type="submit">Save tonight's review</button><button class="btn ghost wide" type="button" data-go="home">Back</button></div>
    </form>`;
}

function spotView() {
  return `${buddy(pick(SAY.spot), "cloudy")}
    <form id="tForm" data-kind="spot">
      <fieldset class="field"><legend>What am I feeling?</legend><div class="t-choices">${FEELINGS.map(f =>
        `<label class="chip"><input type="checkbox" name="feelings" value="${f}">${f}</label>`).join("")}</div></fieldset>
      ${area("what", "What happened?")}
      ${area("story", "The story I'm telling myself", "", "What my mind says about it")}
      ${area("facts", "What I actually know", "", "Just the facts")}
      ${area("part", "My part, if any", "", "Was I selfish, dishonest, resentful or afraid?")}
      <fieldset class="field"><legend>Next right thing</legend>${choice("next", NEXT, "")}</fieldset>
      <div class="t-actions"><button class="btn red wide" type="submit">Save spot check</button><button class="btn ghost wide" type="button" data-go="home">Back</button></div>
    </form>`;
}

function checkView() {
  const w = viewArg || "breezy";
  return `${buddy(w === "storm" || w === "rain" ? pick(SAY[w]) : w === "clear" ? pick(SAY.clear) : "Thanks for checking in. Anything to add?", w)}
    <form id="tForm" data-kind="check">
      <fieldset class="field"><legend>Inside weather</legend>${choice("weather", WEATHER.map(x => [x.k, x.label]), w)}</fieldset>
      ${area("note", "What's going on? (optional)")}
      <div class="t-actions"><button class="btn red wide" type="submit">Save check-in</button><button class="btn ghost wide" type="button" data-go="home">Back</button></div>
    </form>`;
}

/** Shown right after saving: helpful next steps, including meetings starting soon. */
function afterView() {
  const e = data.entries.find(x => x.id === viewArg) || {};
  const heavy = e.type === "check" && (e.weather === "storm" || e.weather === "rain");
  const wantsMeeting = heavy || (e.type === "spot" && e.next === "meeting");
  const wantsCall = heavy || (e.type === "spot" && (e.next === "call" || e.next === "amends"));
  const text = e.type === "night" ? pick(SAY.done) : heavy ? pick(SAY[e.weather]) : e.type === "spot" ? "Saved. You looked at it instead of carrying it. That's the step." : "Checked in. Thanks for showing up.";
  const soon = wantsMeeting ? ctx.soon() : [];
  return `${buddy(text, e.type === "check" ? e.weather : e.type === "night" ? "clear" : "breezy")}
    ${wantsMeeting ? `<div class="card t-card"><h3>Meetings starting soon</h3>${soon.length ? `<ul class="t-soon">${soon.map(m =>
      `<li><button data-meeting="${esc(m.id)}"><b>${esc(m.name)}</b><span>${esc(m.when)} · ${esc(m.where)}</span></button></li>`).join("")}</ul>` : `<p class="small">Nothing in the next few hours on this list. Online meetings run around the clock: try All week with Online in Filters.</p>`}</div>` : ""}
    ${wantsCall ? `<div class="card t-card"><h3>Talk to someone</h3><p>Call your sponsor or someone from your group. Or the ${esc(CONFIG.helpline.label)}:</p>
      <a class="btn blue" href="tel:${esc(CONFIG.helpline.tel)}">Call ${esc(CONFIG.helpline.display)}</a>
      <p class="small" style="margin-top:8px">If you might hurt yourself, call or text 988 any time.</p></div>` : ""}
    <div class="t-actions">${e.type === "night" ? `<button class="btn ghost wide" data-share="${esc(e.id)}">Send to my sponsor</button>` : ""}
      <button class="btn red wide" data-go="home">Done</button></div>`;
}

function historyView() {
  const byDay = new Map();
  for (const e of [...data.entries].sort((a, b) => a.at < b.at ? 1 : -1)) (byDay.get(e.day) || byDay.set(e.day, []).get(e.day)).push(e);
  return `<div class="detail__top"><button class="btn-back" data-go="home">${BACK} ${BUDDY}</button></div>
    <h3 class="t-h">History</h3>
    ${byDay.size ? [...byDay].map(([day, list]) => `<div class="t-day"><h4>${esc(dayName(day))}</h4>${list.map(e =>
      `<button class="t-row" data-entry="${e.id}">${e.type === "check" ? wxIcon(e.weather) : e.type === "night" ? owlSVG("clear", "owl owl--mini") : `<span class="t-dot"></span>`}
        <span><b>${e.type === "night" ? "Nightly review" : e.type === "spot" ? "Spot check" : `${esc(WEATHER.find(w => w.k === e.weather)?.label || "")} check-in`}</b>
        <small>${esc(timeOf(e.at))}${entryTeaser(e) ? ` · ${esc(entryTeaser(e))}` : ""}</small></span></button>`).join("")}</div>`).join("")
      : `<p class="small">Nothing yet. Your check-ins, spot checks and nightly reviews will show up here, by day.</p>`}`;
}
const entryTeaser = e => (e.type === "night" ? e.summary || e.well : e.type === "spot" ? [e.feelings?.join(", "), e.what].filter(Boolean).join(": ") : e.note || "").slice(0, 70);

function entryView() {
  const e = data.entries.find(x => x.id === viewArg);
  if (!e) return historyView();
  return `<div class="detail__top"><button class="btn-back" data-go="history">${BACK} History</button></div>
    <h3 class="t-h">${e.type === "night" ? "Nightly review" : e.type === "spot" ? "Spot check" : "Check-in"} · ${esc(dayName(e.day))}, ${esc(timeOf(e.at))}</h3>
    <dl class="facts">${factsOf(e).map(([k, v]) => `<div class="fact"><dt>${esc(k)}</dt><dd style="white-space:pre-wrap">${esc(v)}</dd></div>`).join("")}</dl>
    <div class="t-actions">
      ${e.type === "night" && e.day === dayKey() ? `<button class="btn ghost wide" data-go="night">Edit</button>` : ""}
      ${e.type === "night" ? `<button class="btn ghost wide" data-share="${e.id}">Send to my sponsor</button>` : ""}
      <button class="btn ghost wide" data-del="${e.id}">Delete</button></div>`;
}

/** An entry as [label, text] pairs, for reading back and for sharing. */
function factsOf(e) {
  const out = [];
  const yn = x => x?.yes === true ? `Yes${x.text ? `: ${x.text}` : ""}` : x?.yes === false ? "No" : null;
  if (e.type === "check") { out.push(["Inside weather", WEATHER.find(w => w.k === e.weather)?.label || ""]); if (e.note) out.push(["Note", e.note]); }
  if (e.type === "spot") {
    if (e.feelings?.length) out.push(["Feeling", e.feelings.join(", ")]);
    for (const [k, l] of [["what", "What happened"], ["story", "The story"], ["facts", "The facts"], ["part", "My part"]]) if (e[k]) out.push([l, e[k]]);
    if (e.next) out.push(["Next right thing", NEXT.find(n => n[0] === e.next)?.[1] || ""]);
  }
  if (e.type === "night") {
    for (const q of NIGHT_Q) { const v = yn(q.k === "apology" ? e.apology : e[q.k]); if (v) out.push([q.q, v + (q.k === "apology" && e.apology?.done ? " (made right)" : "")]); }
    if (e.kind?.v) out.push(["Kind and loving?", KIND.find(k => k[0] === e.kind.v)[1] + (e.kind.text ? `: ${e.kind.text}` : "")]);
    if (e.better) out.push(["Could have done better", e.better]);
    if (e.focus) out.push(["Thinking of", FOCUS.find(f => f[0] === e.focus)[1]]);
    if (e.well) out.push(["Went well", e.well]);
    if (e.grateful?.length) out.push(["Grateful for", e.grateful.join("\n")]);
    if (e.summary) out.push(["Today in one line", e.summary]);
  }
  return out;
}

function settingsView() {
  const locked = !!cryptoKey;
  return `<div class="detail__top"><button class="btn-back" data-go="home">${BACK} ${BUDDY}</button></div>
    <div class="card t-card"><h3>PIN lock</h3>
      ${locked ? `<p>Your entries are encrypted on this phone. You'll need your PIN each time you open the app.</p>
        <button class="btn ghost" data-act="relock">Lock now</button> <button class="btn ghost" data-act="unpin">Turn off PIN</button>`
      : `<p>Encrypt your entries with a PIN, so someone else using this phone can't read them. <b>If you forget the PIN, they can't be recovered.</b></p>
        <form id="pinForm"><label class="field"><span>Choose a PIN (4 or more digits or letters)</span><input type="password" name="pin" minlength="4" maxlength="40" autocomplete="new-password" required></label>
        <label class="field"><span>Type it again</span><input type="password" name="pin2" minlength="4" maxlength="40" autocomplete="new-password" required></label>
        <button class="btn red" type="submit">Lock with PIN</button></form>`}</div>
    <div class="card t-card"><h3>Nightly reminder</h3>
      <p>Adds a quiet daily reminder to your phone's calendar. It's titled "Evening reflection" and links back here.</p>
      <label class="field"><span>Remind me at</span><input type="time" id="tRemind" value="${esc(data.settings.remindAt)}"></label>
      <button class="btn ghost" data-act="remind">Add to my calendar</button></div>
    <div class="card t-card"><h3>Backup</h3>
      <p>Save a copy of everything to a file, for a new phone or for safekeeping. The file isn't encrypted, so keep it somewhere private.</p>
      <button class="btn ghost" data-act="export">Save a backup file</button>
      <label class="btn ghost t-file">Restore from a file<input type="file" accept=".json,application/json" id="tImport"></label></div>
    <div class="card t-card"><h3>Start over</h3><p>Delete every check-in, spot check and review on this phone.</p>
      <button class="btn ghost" data-act="wipe">Delete everything</button></div>`;
}

function lockedView() {
  return `${buddy("Welcome back. Your entries are locked with your PIN.", "breezy")}
    <form id="unlockForm"><label class="field"><span>PIN</span><input type="password" name="pin" autocomplete="current-password" required></label>
      <p class="small" id="tPinErr" style="color:var(--red-hi);font-weight:700"></p>
      <button class="btn red wide" type="submit">Unlock</button></form>
    <p class="small t-center">Forgot it? The entries can't be recovered, but you can <button class="btn-text" data-act="forgot">start fresh</button>.</p>`;
}
const BACK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>`;

// ── Saving forms ─────────────────────────────────────────────────────────
async function submit(form) {
  const f = new FormData(form), kind = form.dataset.kind, now = new Date().toISOString();
  const txt = k => (f.get(k) || "").toString().trim();
  let e;
  if (kind === "night") {
    const prev = tonight();
    e = { ...(prev || {}), id: prev?.id || uid(), type: "night", day: dayKey(), at: prev?.at || now, edited: prev ? now : undefined };
    for (const q of NIGHT_Q) {
      const v = f.get(q.k), obj = { yes: v === "yes" ? true : v === "no" ? false : null, text: v === "yes" ? txt(`${q.k}_note`) : "" };
      if (q.k === "apology") obj.done = prev?.apology?.done && obj.text === prev.apology.text ? true : false;
      e[q.k] = obj;
    }
    e.kind = { v: f.get("kind") || "", text: txt("kind_note") };
    e.focus = f.get("focus") || "";
    Object.assign(e, { better: txt("better"), well: txt("well"), summary: txt("summary"), grateful: f.getAll("grateful").map(s => s.toString().trim()).filter(Boolean) });
    if (!prev) data.entries.push(e);
    else data.entries[data.entries.indexOf(prev)] = e;
  } else if (kind === "spot") {
    e = { id: uid(), type: "spot", day: dayKey(), at: now, feelings: f.getAll("feelings").map(String),
      what: txt("what"), story: txt("story"), facts: txt("facts"), part: txt("part"), next: f.get("next") || "" };
    if (!e.feelings.length && !e.what && !e.story && !e.facts && !e.part) { toast("Write a little first, or pick a feeling."); return; }
    data.entries.push(e);
  } else {
    e = { id: uid(), type: "check", day: dayKey(), at: now, weather: f.get("weather") || "breezy", note: txt("note") };
    data.entries.push(e);
  }
  await save();
  toast("Saved on this phone");
  go("after", e.id);
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function reminderICS(hhmm) {
  const [h, m] = hhmm.split(":").map(Number), n = chicagoNow();
  const d = `${n.y}${String(n.mo).padStart(2, "0")}${String(n.d).padStart(2, "0")}`;
  const url = `${location.origin}${location.pathname}#tenth`;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Near North Rooms//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    "UID:evening-reflection@nearnorthrooms", `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=${CONFIG.timeZone}:${d}T${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`, "DURATION:PT15M", "RRULE:FREQ=DAILY",
    "SUMMARY:Evening reflection", `DESCRIPTION:A few minutes to look back at the day.\\n${url}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Evening reflection", "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}

function shareText(e) {
  return `My nightly review, ${dayName(e.day).toLowerCase() === "today" ? "tonight" : dayName(e.day)}\n\n` +
    factsOf(e).map(([k, v]) => `${k}\n${v}`).join("\n\n");
}

// ── Events ───────────────────────────────────────────────────────────────
function wire() {
  const el = body();
  el.addEventListener("click", async ev => {
    const t = ev.target.closest("button, [data-amend]");
    if (!t) return;
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.check) return go("check", t.dataset.check);
    if (t.dataset.entry) return go("entry", t.dataset.entry);
    if (t.dataset.meeting) { closePanel(true); ctx.open(t.dataset.meeting); return; }
    if (t.dataset.share) {
      const e = data.entries.find(x => x.id === t.dataset.share); if (!e) return;
      if (!confirm("Share this review? Only send it to someone you trust, like your sponsor.")) return;
      const text = shareText(e);
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Copied. Paste it into a message to your sponsor."); } } catch { /* cancelled */ }
      return;
    }
    if (t.dataset.del) {
      if (!confirm("Delete this entry for good?")) return;
      data.entries = data.entries.filter(x => x.id !== t.dataset.del); await save(); toast("Deleted"); return go("history");
    }
    const act = t.dataset.act;
    if (act === "remind") {
      const v = document.getElementById("tRemind").value || "21:30";
      data.settings.remindAt = v; await save();
      download("evening-reflection.ics", reminderICS(v), "text/calendar");
      toast("Open the file to add the reminder to your calendar", 4000);
    } else if (act === "export") {
      download(`tenth-step-backup-${dayKey()}.json`, JSON.stringify(data, null, 1), "application/json");
    } else if (act === "wipe") {
      if (!confirm("Delete every entry on this phone? This can't be undone.")) return;
      data = blank(); cryptoKey = null; salt = null; localStorage.removeItem(KEY); toast("Deleted"); go("home");
    } else if (act === "relock") {
      data = null; cryptoKey = null; salt = null; go("home");
    } else if (act === "unpin") {
      if (!confirm("Turn off the PIN? Your entries will be stored without encryption on this phone.")) return;
      cryptoKey = null; salt = null; await save(); toast("PIN turned off"); go("settings");
    } else if (act === "forgot") {
      if (!confirm("Start fresh? Your locked entries will be deleted for good.")) return;
      localStorage.removeItem(KEY); data = null; go("home");
    }
  });
  el.addEventListener("change", async ev => {
    const a = ev.target.closest("[data-amend]");
    if (a) {
      const e = data.entries.find(x => x.id === a.dataset.amend);
      if (e?.apology) { e.apology.done = true; await save(); toast("Made right. Well done."); setTimeout(render, 500); }
      return;
    }
    if (ev.target.id === "tImport") {
      const file = ev.target.files?.[0]; if (!file) return;
      try {
        const got = JSON.parse(await file.text());
        if (!Array.isArray(got.entries)) throw new Error("not a backup");
        if (data.entries.length && !confirm(`Replace the ${data.entries.length} entries on this phone with the ${got.entries.length} in the file?`)) return;
        data = { ...blank(), ...got, settings: { ...blank().settings, ...(got.settings || {}) } };
        await save(); toast(`Restored ${data.entries.length} entries`); go("home");
      } catch { toast("That file isn't a 10th Step backup."); }
    }
  });
  el.addEventListener("submit", async ev => {
    ev.preventDefault();
    const form = ev.target;
    if (form.id === "tForm") return submit(form);
    if (form.id === "pinForm") {
      const f = new FormData(form), p = String(f.get("pin")), p2 = String(f.get("pin2"));
      if (p.length < 4) return toast("Use at least 4 characters.");
      if (p !== p2) return toast("The two PINs don't match.");
      salt = crypto.getRandomValues(new Uint8Array(16)); cryptoKey = await deriveKey(p, salt);
      await save(); toast("Locked with your PIN"); return go("settings");
    }
    if (form.id === "unlockForm") {
      const btn = form.querySelector("button"); btn.disabled = true; btn.textContent = "Unlocking…";
      try { await unlock(String(new FormData(form).get("pin"))); go("home"); }
      catch { btn.disabled = false; btn.textContent = "Unlock"; document.getElementById("tPinErr").textContent = "That PIN didn't work. Try again."; }
    }
  });
}

let wired = false;
/** Open the buddy. `c.soon()` lists meetings starting soon; `c.open(id)` shows one. */
export function openTenth(c, from) {
  if (c) ctx = c;
  if (!wired) { wire(); wired = true; }
  view = "home"; viewArg = null;
  render();
  openPanel("tenth", from);
}
