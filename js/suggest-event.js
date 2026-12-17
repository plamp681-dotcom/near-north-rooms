// "Add an event" / "Add a service opportunity" form. Goes to the approval queue (events table).
import { CONFIG, publicHeaders } from "./config.js?v=39";
import { chicagoNow, dateAhead, isoDate } from "./time.js?v=39";
import { openPanel, closePanel, esc, toast } from "./ui.js?v=39";
import { EVENT_CATEGORIES, SERVICE_CATEGORIES } from "./events.js?v=39";

let D = null;
const blank = kind => ({
  kind, title: "", date: "", endDate: "", time: "", endTime: "", ongoing: kind === "service",
  attendance: "in_person", lat: null, lng: null, location: "", address: "", locationNotes: "",
  url: "", host: "", category: "", cost: "", link: "", description: "", howToHelp: "", email: "", openedAt: Date.now(),
});
const body = () => document.getElementById("suggestBody");

export function openSuggestEvent({ kind = "event", latlng, online } = {}) {
  if (!D || D.submitted || D.kind !== kind) D = blank(kind);
  if (online) { D.attendance = "online"; D.lat = D.lng = null; }
  if (latlng) {
    D.lat = +latlng.lat.toFixed(6); D.lng = +latlng.lng.toFixed(6);
    if (D.attendance === "online") D.attendance = "in_person";
    if (D.auto) { if (D.address === D.auto.address) D.address = ""; if (D.location === D.auto.location) D.location = ""; }
    reverseGeocode(D.lat, D.lng);
  }
  document.querySelector("#suggest .panel__head h2").textContent = kind === "service" ? "Tell us about a service need" : "Tell us about an event";
  render();
  openPanel("suggest");
}

async function reverseGeocode(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, { headers: { "Accept-Language": "en" } });
    const j = await r.json(), a = j.address || {};
    const addr = [[a.house_number, a.road].filter(Boolean).join(" "), a.city || "Chicago", ["IL", a.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    D.auto = { address: addr, location: j.name || "" };
    if (!D.address) D.address = addr;
    if (!D.location && j.name) D.location = j.name;
    const ai = document.getElementById("eAddress"), li = document.getElementById("eLocation");
    if (ai && !ai.value) ai.value = D.address;
    if (li && !li.value) li.value = D.location;
  } catch { /* they can type it */ }
}

function render() {
  const live = !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
  const svc = D.kind === "service";
  const cats = svc ? SERVICE_CATEGORIES : EVENT_CATEGORIES;
  const minDate = isoDate(dateAhead(chicagoNow(), 0));
  const needsPlace = D.attendance !== "online";
  body().innerHTML = `
    <p class="form-intro">${svc
      ? "Know a group that needs a coffee maker, a greeter, H&I speakers or phone volunteers? Tell us here and it gets listed for everyone. A volunteer checks it before it goes live."
      : "Dances, picnics, potlucks, speaker jams, anniversary nights… Tell us here and it gets listed for everyone. A volunteer checks it before it goes on the map."}</p>
    <div class="seg" style="margin-top:12px">
      <button type="button" data-kind="event" aria-pressed="${!svc}">Event</button>
      <button type="button" data-kind="service" aria-pressed="${svc}">Service opportunity</button>
    </div>
    <form id="eForm" novalidate>
      <label class="field"><span>${svc ? "What's needed" : "Event name"} <em>*</em></span>
        <input type="text" id="eTitle" maxlength="120" value="${esc(D.title)}" placeholder="${svc ? "e.g. Coffee maker for Tuesday night" : "e.g. Winter Fellowship Dance"}"></label>
      <label class="field"><span>Kind</span><select id="eCat"><option value="">Choose…</option>${cats.map(c => `<option ${D.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      ${svc ? `<label class="toggle">Ongoing — no particular date <input type="checkbox" id="eOngoing" ${D.ongoing ? "checked" : ""}></label>` : ""}
      ${!svc || !D.ongoing ? `
        <div class="two">
          <label class="field"><span>Date <em>*</em></span><input type="date" id="eDate" min="${minDate}" value="${esc(D.date)}"></label>
          <label class="field"><span>Ends (if more than a day)</span><input type="date" id="eEndDate" min="${minDate}" value="${esc(D.endDate)}"></label>
        </div>` : ""}
      <div class="two">
        <label class="field"><span>Starts ${!svc ? "<em>*</em>" : ""}</span><input type="time" id="eTime" value="${esc(D.time)}"></label>
        <label class="field"><span>Ends</span><input type="time" id="eEnd" value="${esc(D.endTime)}"></label>
      </div>
      <fieldset class="field"><legend>Where</legend>
        <div class="seg">${[["in_person", "In person"], ["hybrid", "Hybrid"], ["online", "Online / phone"]].map(([c, l]) => `<button type="button" data-att="${c}" aria-pressed="${D.attendance === c}">${l}</button>`).join("")}</div>
      </fieldset>
      ${needsPlace ? `
        <div class="field"><span>Location <em>*</em></span>
          ${D.lat != null
            ? `<div class="pinned"><svg viewBox="-50 -50 100 100"><use href="#star"/></svg><span>Pinned on the map</span><button type="button" class="btn-text" id="eMovePin" style="margin-left:auto">Move pin</button></div>`
            : `<button type="button" class="btn ghost" id="eMovePin">Drop a pin on the map</button>`}
        </div>
        <label class="field"><span>Place name</span><input type="text" id="eLocation" maxlength="120" value="${esc(D.location)}"></label>
        <label class="field"><span>Street address</span><input type="text" id="eAddress" maxlength="200" value="${esc(D.address)}"></label>
        <label class="field"><span>How to find it</span><input type="text" id="eLocNotes" maxlength="200" value="${esc(D.locationNotes)}"></label>` : ""}
      ${D.attendance !== "in_person" ? `<label class="field"><span>Online link</span><input type="url" id="eUrl" maxlength="300" value="${esc(D.url)}" placeholder="https://…"></label>` : ""}
      <label class="field"><span>Hosted by (group or committee)</span><input type="text" id="eHost" maxlength="120" value="${esc(D.host)}"></label>
      ${svc
        ? `<label class="field"><span>How to help / sign up <em>*</em></span><textarea id="eHow" maxlength="500" placeholder="e.g. Talk to the secretary after the Tuesday 7 PM meeting">${esc(D.howToHelp)}</textarea>
             <span class="small" style="text-transform:none;letter-spacing:0;font-weight:500">Shown publicly. Please don't list anyone's full name or personal phone number.</span></label>`
        : `<label class="field"><span>Cost</span><input type="text" id="eCost" maxlength="60" value="${esc(D.cost)}" placeholder="e.g. Free, $10 at the door"></label>`}
      <label class="field"><span>Details</span><textarea id="eDesc" maxlength="2000">${esc(D.description)}</textarea></label>
      <label class="field"><span>Link for more info</span><input type="url" id="eLink" maxlength="300" value="${esc(D.link)}" placeholder="https://… (flyer, website)"></label>
      <label class="field"><span>Your email (optional)</span><input type="email" id="eEmail" maxlength="200" value="${esc(D.email)}" placeholder="Only to tell you when it's live">
        <span class="small" style="text-transform:none;letter-spacing:0;font-weight:500">Never shown or shared.</span></label>
      <label class="hp" aria-hidden="true">Website <input type="text" id="eWebsite" tabindex="-1" autocomplete="off"></label>
      <p class="small" id="eError" role="alert" style="color:var(--red-hi);font-weight:700"></p>
      <button class="btn red wide" type="submit" ${live ? "" : "disabled"}>Send for approval</button>
    </form>`;
  wire();
}

function read() {
  const v = id => document.getElementById(id)?.value.trim();
  for (const [k, id] of [["title", "eTitle"], ["category", "eCat"], ["date", "eDate"], ["endDate", "eEndDate"], ["time", "eTime"], ["endTime", "eEnd"],
    ["location", "eLocation"], ["address", "eAddress"], ["locationNotes", "eLocNotes"], ["url", "eUrl"], ["host", "eHost"], ["howToHelp", "eHow"],
    ["cost", "eCost"], ["description", "eDesc"], ["link", "eLink"], ["email", "eEmail"]]) {
    const x = v(id); if (x !== undefined) D[k] = x;
  }
  const og = document.getElementById("eOngoing"); if (og) D.ongoing = og.checked;
}

function wire() {
  body().querySelector(".seg").addEventListener("click", e => {
    const b = e.target.closest("[data-kind]"); if (!b) return;
    read(); const keep = { ...D }; D = blank(b.dataset.kind);
    Object.assign(D, { title: keep.title, lat: keep.lat, lng: keep.lng, location: keep.location, address: keep.address, host: keep.host, description: keep.description, email: keep.email, link: keep.link });
    document.querySelector("#suggest .panel__head h2").textContent = D.kind === "service" ? "Tell us about a service need" : "Tell us about an event";
    render();
  });
  const f = document.getElementById("eForm");
  f.addEventListener("change", e => { if (e.target.id === "eOngoing") { read(); render(); } });
  f.addEventListener("click", e => {
    const b = e.target.closest("button[type=button]"); if (!b) return;
    read();
    if (b.dataset.att) { D.attendance = b.dataset.att; render(); }
    else if (b.id === "eMovePin") {
      closePanel(true);
      window.dispatchEvent(new CustomEvent("nnr:pin", { detail: { latlng: D.lat != null ? { lat: D.lat, lng: D.lng } : null, type: D.kind } }));
    }
  });
  f.addEventListener("submit", submit);
}

function validate() {
  const svc = D.kind === "service";
  if (D.title.length < 2) return svc ? "Say what's needed." : "Add the event's name.";
  if ((!svc || !D.ongoing) && !D.date) return "Pick a date.";
  if (!svc && !/^\d{2}:\d{2}$/.test(D.time)) return "Add a start time.";
  if (D.endDate && D.date && D.endDate < D.date) return "The end date is before the start date.";
  if (D.attendance !== "online" && D.lat == null) return "Drop a pin on the map for where it is.";
  if (svc && D.howToHelp.length < 5) return "Say how someone can help or sign up.";
  for (const u of [D.url, D.link]) if (u && !/^https?:\/\/\S+\.\S+/.test(u)) return "Links should start with https://";
  if (D.email && !/^\S+@\S+\.\S+$/.test(D.email)) return "That email doesn't look right (or leave it blank).";
  return "";
}

async function submit(e) {
  e.preventDefault();
  read();
  const err = document.getElementById("eError");
  err.textContent = validate();
  if (err.textContent) return;
  const recent = JSON.parse(localStorage.getItem("nnr.sent") || "[]").filter(t => Date.now() - t < 3600e3);
  if (recent.length >= 5) { err.textContent = "Thanks! That's a lot in an hour. Please try again a bit later."; return; }
  if (document.getElementById("eWebsite").value || Date.now() - D.openedAt < 4000) { done(); return; }
  const svc = D.kind === "service", dated = !svc || !D.ongoing, online = D.attendance === "online";
  const payload = {
    kind: D.kind, title: D.title, category: D.category || null,
    starts_on: dated ? D.date : null, ends_on: dated && D.endDate ? D.endDate : null,
    start_time: D.time || null, end_time: D.endTime || null, attendance: D.attendance,
    latitude: online ? null : D.lat, longitude: online ? null : D.lng,
    location: online ? null : D.location || null, address: online ? null : D.address || null, location_notes: online ? null : D.locationNotes || null,
    conference_url: D.url || null, host: D.host || null, cost: svc ? null : D.cost || null, how_to_help: svc ? D.howToHelp : null,
    description: D.description || null, link: D.link || null, contact_email: D.email || null,
  };
  const btn = e.submitter || document.querySelector("#eForm [type=submit]");
  btn.disabled = true; btn.textContent = "Sending…";
  try {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/events`, {
      method: "POST", headers: { ...publicHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(payload),
    });
    if (!r.ok) throw new Error(await r.text());
    recent.push(Date.now()); localStorage.setItem("nnr.sent", JSON.stringify(recent));
    done();
  } catch (ex) {
    console.error(ex);
    btn.disabled = false; btn.textContent = "Try again";
    err.textContent = navigator.onLine ? "Couldn't send it just now. Please try again in a minute." : "You're offline. Try again when you have signal.";
  }
}

function done() {
  D.submitted = true;
  body().innerHTML = `<div class="done-card">
    <svg viewBox="-50 -50 100 100"><use href="#star"/></svg>
    <h3>Thank you.</h3>
    <p>It's in the queue. A volunteer will check it and it'll show up in the app, usually within a day or two.</p>
    <button class="btn ghost" data-close>Back to the map</button>
  </div>`;
  toast("Sent. Thank you!");
}
