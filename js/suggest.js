// "Add a meeting" / "Suggest a fix" form. Goes to the approval queue in Supabase.
import { CONFIG, publicHeaders } from "./config.js?v=37";
import { FORMATS, GROUPS, LANGUAGES } from "./types.js?v=37";
import { DAY_SHORT, DAY_NAMES } from "./time.js?v=37";
import { openPanel, closePanel, esc, toast } from "./ui.js?v=37";

const blank = () => ({
  kind: "new", refId: "", refName: "",
  name: "", days: new Set(), time: "", endTime: "",
  attendance: "in_person", lat: null, lng: null, address: "", location: "", locationNotes: "",
  url: "", phone: "", open: "", formats: new Set(), groups: new Set(), langs: new Set(), wheelchair: false,
  notes: "", email: "", openedAt: Date.now(),
});
let D = blank();

const body = () => document.getElementById("suggestBody");

export function openSuggest({ latlng, online, correction, place } = {}) {
  if (correction) {
    const m = correction;
    D = blank();
    Object.assign(D, {
      kind: "correction", refId: m.id, refName: m.name, name: m.name, days: new Set([m.day]), time: m.time,
      endTime: m.end_time, attendance: m.attendance, lat: m.lat, lng: m.lng, address: m.address, location: m.location,
      locationNotes: m.locationNotes, url: m.conferenceUrl, phone: m.conferencePhone,
      open: m.types.includes("O") ? "O" : m.types.includes("C") ? "C" : "",
      formats: new Set(m.types.filter(t => FORMATS.some(f => f.code === t))),
      groups: new Set(m.types.filter(t => GROUPS.some(f => f.code === t))),
      langs: new Set(m.types.filter(t => LANGUAGES.some(f => f.code === t))),
      wheelchair: m.types.includes("X"),
    });
  } else if (D.submitted) D = blank();
  if (online) { D.attendance = "online"; D.lat = D.lng = null; }
  if (latlng) {
    D.lat = +latlng.lat.toFixed(6); D.lng = +latlng.lng.toFixed(6);
    if (D.attendance === "online") D.attendance = "in_person";
    // Pin moved: drop the address we filled in automatically last time (keep anything typed).
    if (D.auto) { if (D.address === D.auto.address) D.address = ""; if (D.location === D.auto.location) D.location = ""; }
    reverseGeocode(D.lat, D.lng);
  }
  D.openedAt = D.openedAt || Date.now();
  document.querySelector("#suggest .panel__head h2").textContent = D.kind === "correction" ? "Suggest a fix" : "Tell us about a meeting";
  render();
  openPanel("suggest");
}

async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { headers: { "Accept-Language": "en" } });
    const j = await r.json();
    const a = j.address || {};
    const street = [a.house_number, a.road].filter(Boolean).join(" ");
    const addr = [street, a.city || a.town || "Chicago", [a.state === "Illinois" ? "IL" : a.state, a.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    D.auto = { address: addr, location: j.name || "" };
    if (!D.address && addr) D.address = addr;
    if (!D.location && j.name) D.location = j.name;
    const ai = document.getElementById("sAddress"), li = document.getElementById("sLocation");
    if (ai && !ai.value) ai.value = D.address;
    if (li && !li.value) li.value = D.location;
  } catch { /* offline: they can type it */ }
}

function chipRow(name, items, set) {
  return `<div class="chips">${items.map(t => `<button type="button" class="chip" data-s="${name}" data-code="${t.code}" aria-pressed="${set.has(t.code)}">${esc(t.label)}</button>`).join("")}</div>`;
}

function render() {
  const live = !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
  const needsPlace = D.attendance !== "online";
  const needsLink = D.attendance !== "in_person";
  body().innerHTML = `
    ${D.kind === "correction"
      ? `<p class="form-intro">Fix anything that's wrong with <b>${esc(D.refName)}</b>. A volunteer checks every change before it goes live.</p>`
      : `<p class="form-intro">Know of a meeting that's not on the list? Tell us about it and it gets listed on the map for everyone. Only the starred fields are needed, and a volunteer checks it before it goes live. (This doesn't add anything to your own schedule. To save a meeting for yourself, tap the ★ on it.)</p>`}
    ${live ? "" : `<p class="card small" style="margin:12px 0">Submissions open soon. You can fill this in, but it can't be sent yet.</p>`}
    <div class="steps" aria-hidden="true"><i class="on"></i><i id="st2"></i><i id="st3"></i></div>
    <form id="sForm" novalidate>
      <label class="field"><span>Meeting name <em>*</em></span>
        <input type="text" id="sName" maxlength="120" required value="${esc(D.name)}" placeholder="e.g. Tuesday Night Big Book"></label>

      <fieldset class="field"><legend>Day(s) <em>*</em></legend>
        <div class="days">${DAY_SHORT.map((d, i) => `<button type="button" class="chip" data-day="${i}" aria-pressed="${D.days.has(i)}" aria-label="${DAY_NAMES[i]}">${d}</button>`).join("")}</div>
      </fieldset>
      <div class="two">
        <label class="field"><span>Starts <em>*</em></span><input type="time" id="sTime" required value="${esc(D.time)}"></label>
        <label class="field"><span>Ends</span><input type="time" id="sEnd" value="${esc(D.endTime)}"></label>
      </div>

      <fieldset class="field"><legend>How to attend</legend>
        <div class="seg">${[["in_person", "In person"], ["hybrid", "Hybrid"], ["online", "Online only"]].map(([c, l]) => `<button type="button" data-att="${c}" aria-pressed="${D.attendance === c}">${l}</button>`).join("")}</div>
      </fieldset>

      ${needsPlace ? `
        <div class="field"><span>Location <em>*</em></span>
          ${D.lat != null
            ? `<div class="pinned"><svg viewBox="-50 -50 100 100"><use href="#star"/></svg><span>Pinned on the map</span><button type="button" class="btn-text" id="sMovePin" style="margin-left:auto">Move pin</button></div>`
            : `<button type="button" class="btn ghost" id="sMovePin">Drop a pin on the map</button>`}
        </div>
        <label class="field"><span>Building or place name</span><input type="text" id="sLocation" maxlength="120" value="${esc(D.location)}" placeholder="e.g. St. Something Church"></label>
        <label class="field"><span>Street address</span><input type="text" id="sAddress" maxlength="200" value="${esc(D.address)}" placeholder="e.g. 1234 N Clark St"></label>
        <label class="field"><span>How to find the room</span><input type="text" id="sLocNotes" maxlength="200" value="${esc(D.locationNotes)}" placeholder="e.g. Side door on Elm, basement"></label>` : ""}
      ${needsLink ? `
        <label class="field"><span>Meeting link ${D.attendance === "online" ? "<em>*</em>" : ""}</span><input type="url" id="sUrl" maxlength="300" value="${esc(D.url)}" placeholder="https://zoom.us/j/…"></label>
        <label class="field"><span>Dial-in phone</span><input type="tel" id="sPhone" maxlength="60" value="${esc(D.phone)}"></label>` : ""}

      <fieldset class="field"><legend>Open or closed</legend>
        <div class="seg">${[["", "Not sure"], ["O", "Open"], ["C", "Closed"]].map(([c, l]) => `<button type="button" data-open="${c}" aria-pressed="${D.open === c}">${l}</button>`).join("")}</div>
      </fieldset>
      <fieldset class="field"><legend>Format</legend>${chipRow("formats", FORMATS, D.formats)}</fieldset>
      <fieldset class="field"><legend>Group</legend>${chipRow("groups", GROUPS, D.groups)}</fieldset>
      <fieldset class="field"><legend>Language</legend>${chipRow("langs", LANGUAGES, D.langs)}</fieldset>
      <label class="toggle">Wheelchair accessible <input type="checkbox" id="sX" ${D.wheelchair ? "checked" : ""}></label>
      <label class="field"><span>${D.kind === "correction" ? "What's wrong? What changed?" : "Anything else people should know"}</span>
        <textarea id="sNotes" maxlength="1000" placeholder="${D.kind === "correction" ? "e.g. It moved to 7:30 PM in March" : "e.g. Coffee from 6:45, chips on the last Friday"}">${esc(D.notes)}</textarea></label>
      <label class="field"><span>Your email (optional)</span>
        <input type="email" id="sEmail" maxlength="200" value="${esc(D.email)}" placeholder="Only to tell you when it's live">
        <span class="small" style="text-transform:none;letter-spacing:0;font-weight:500">Never shown or shared. Leave blank to stay anonymous.</span></label>
      <label class="hp" aria-hidden="true">Website <input type="text" id="sWebsite" tabindex="-1" autocomplete="off"></label>
      <p class="small" id="sError" role="alert" style="color:var(--red-hi);font-weight:700"></p>
      <button class="btn red wide" type="submit" ${live ? "" : "disabled"}>${D.kind === "correction" ? "Send the fix" : "Send for approval"}</button>
    </form>`;
  wire();
  progress();
}

function readInputs() {
  const v = id => document.getElementById(id)?.value.trim();
  D.name = v("sName") ?? D.name; D.time = v("sTime") ?? D.time; D.endTime = v("sEnd") ?? D.endTime;
  if (document.getElementById("sLocation")) { D.location = v("sLocation"); D.address = v("sAddress"); D.locationNotes = v("sLocNotes"); }
  if (document.getElementById("sUrl")) { D.url = v("sUrl"); D.phone = v("sPhone"); }
  D.notes = v("sNotes") ?? D.notes; D.email = v("sEmail") ?? D.email;
  D.wheelchair = document.getElementById("sX")?.checked ?? D.wheelchair;
}

function progress() {
  const basics = D.name.length > 1 && D.days.size && D.time;
  const where = D.attendance === "online" ? !!(D.url || D.phone) : D.lat != null;
  document.getElementById("st2")?.classList.toggle("on", !!basics);
  document.getElementById("st3")?.classList.toggle("on", !!(basics && where));
}

function wire() {
  const form = document.getElementById("sForm");
  form.addEventListener("input", () => { readInputs(); progress(); });
  form.addEventListener("click", e => {
    const b = e.target.closest("button[type=button]");
    if (!b) return;
    readInputs();
    if (b.dataset.day != null) { const d = +b.dataset.day; D.days.has(d) ? D.days.delete(d) : D.days.add(d); b.setAttribute("aria-pressed", D.days.has(d)); }
    else if (b.dataset.att) { D.attendance = b.dataset.att; render(); return; }
    else if (b.dataset.open != null) { D.open = b.dataset.open; b.parentElement.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); }
    else if (b.dataset.s) { const s = D[b.dataset.s], c = b.dataset.code; s.has(c) ? s.delete(c) : s.add(c); b.setAttribute("aria-pressed", s.has(c)); }
    else if (b.id === "sMovePin") {
      closePanel(true);
      window.dispatchEvent(new CustomEvent("nnr:pin", { detail: D.lat != null ? { lat: D.lat, lng: D.lng } : null }));
      return;
    }
    progress();
  });
  form.addEventListener("submit", submit);
}

function validate() {
  if (D.name.length < 2) return "Add the meeting's name.";
  if (!D.days.size) return "Pick at least one day.";
  if (!/^\d{2}:\d{2}$/.test(D.time)) return "Add a start time.";
  if (D.attendance !== "online" && D.lat == null) return "Drop a pin on the map for where it meets.";
  if (D.attendance === "online" && !D.url && !D.phone) return "Add a link or phone number for the online meeting.";
  if (D.url && !/^https?:\/\/\S+\.\S+/.test(D.url)) return "The meeting link should start with https://";
  if (D.email && !/^\S+@\S+\.\S+$/.test(D.email)) return "That email doesn't look right (or leave it blank).";
  return "";
}

async function submit(e) {
  e.preventDefault();
  readInputs();
  const err = validate();
  const errEl = document.getElementById("sError");
  errEl.textContent = err;
  if (err) return;

  // Spam guards: hidden field, too-fast submit, and a per-device hourly cap.
  const hp = document.getElementById("sWebsite").value;
  const tooFast = Date.now() - D.openedAt < 4000;
  const recent = JSON.parse(localStorage.getItem("nnr.sent") || "[]").filter(t => Date.now() - t < 3600e3);
  if (recent.length >= 5) { errEl.textContent = "Thanks! That's a lot of meetings in an hour. Please try again a bit later."; return; }
  if (hp || tooFast) { done(); return; }

  const types = [D.open, ...D.formats, ...D.groups, ...D.langs, D.wheelchair ? "X" : "", D.attendance === "online" ? "ONL" : ""].filter(Boolean);
  const payload = {
    kind: D.kind, ref_id: D.refId || null,
    name: D.name, days: [...D.days].sort(), time: D.time, end_time: D.endTime || null,
    attendance: D.attendance,
    latitude: D.attendance === "online" ? null : D.lat, longitude: D.attendance === "online" ? null : D.lng,
    location: D.location || null, address: D.address || null, location_notes: D.locationNotes || null,
    conference_url: D.url || null, conference_phone: D.phone || null,
    types, notes: D.notes || null, contact_email: D.email || null,
  };
  const btn = e.submitter || document.querySelector("#sForm [type=submit]");
  btn.disabled = true; btn.textContent = "Sending…";
  try {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/suggestions`, {
      method: "POST",
      headers: { ...publicHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error(await r.text());
    recent.push(Date.now());
    localStorage.setItem("nnr.sent", JSON.stringify(recent));
    done();
  } catch (ex) {
    console.error(ex);
    btn.disabled = false; btn.textContent = "Try again";
    errEl.textContent = navigator.onLine ? "Couldn't send it just now. Please try again in a minute." : "You're offline. Try again when you have signal.";
  }
}

function done() {
  D.submitted = true;
  body().innerHTML = `<div class="done-card">
    <svg viewBox="-50 -50 100 100"><use href="#star"/></svg>
    <h3>Thank you.</h3>
    <p>${D.kind === "correction" ? "Your fix is in the queue." : "Your meeting is in the queue."} A volunteer will check it and it'll show up on the map, usually within a day or two.</p>
    <p class="small">It also helps to tell the Chicago Area Service Office about it, so it reaches their list too: <a href="https://www.chicagoaa.org/" target="_blank" rel="noopener">chicagoaa.org ↗</a></p>
    <button class="btn ghost" data-close>Back to the map</button>
    <button class="btn red" id="sAnother" style="margin-left:6px">Tell us about another</button>
  </div>`;
  document.getElementById("sAnother").addEventListener("click", () => { D = blank(); closePanel(true); window.dispatchEvent(new CustomEvent("nnr:pin", { detail: null })); });
  toast("Sent. Thank you!");
}
