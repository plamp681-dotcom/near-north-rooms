// Admin: approve or reject suggestions, and manage published community meetings.
import { CONFIG } from "./config.js?v=65";
import { esc, toast } from "./ui.js?v=65";
import { DAY_SHORT, DAY_NAMES, fmtTime } from "./time.js?v=65";
import { LABEL } from "./types.js?v=65";

const main = document.getElementById("main");
const KEY = "nnr.admin.session";
let session = JSON.parse(sessionStorage.getItem(KEY) || "null");
let tab = "queue";

const configured = CONFIG.supabaseUrl && CONFIG.supabaseAnonKey;

// ── Auth ────────────────────────────────────────────────────────────────
async function auth(grant, body) {
  const r = await fetch(`${CONFIG.supabaseUrl}/auth/v1/token?grant_type=${grant}`, {
    method: "POST", headers: { apikey: CONFIG.supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.msg || "Sign-in failed");
  session = { token: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000 };
  sessionStorage.setItem(KEY, JSON.stringify(session));
}
async function token() {
  if (!session) throw new Error("signed out");
  if (Date.now() > session.exp - 60e3) await auth("refresh_token", { refresh_token: session.refresh });
  return session.token;
}
function signOut() { session = null; sessionStorage.removeItem(KEY); render(); }
document.getElementById("signOut").addEventListener("click", signOut);

async function api(path, { method = "GET", body, prefer } = {}) {
  const headers = { apikey: CONFIG.supabaseAnonKey, Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" };
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) { signOut(); throw new Error("Session expired. Sign in again."); }
  const text = await r.text();                     // writes with return=minimal come back empty
  if (!r.ok) throw new Error(text || `Request failed (${r.status})`);
  return text ? JSON.parse(text) : null;
}

// ── Views ───────────────────────────────────────────────────────────────
function render() {
  document.getElementById("signOut").hidden = !session;
  if (!configured) {
    main.innerHTML = `<div class="login card"><h1>Not connected yet</h1>
      <p>Add your Supabase project URL and anon key to <code>js/config.js</code>, and run <code>supabase/schema.sql</code>. The README walks through it.</p></div>`;
    return;
  }
  if (!session) return renderLogin();
  renderTabs();
}

function renderLogin() {
  main.innerHTML = `<form class="login card" id="login">
    <h1>Admin sign-in</h1>
    <p class="small">Only accounts in the admins table can approve meetings.</p>
    <label class="field"><span>Email</span><input type="email" id="lEmail" autocomplete="username" required></label>
    <label class="field"><span>Password</span><input type="password" id="lPass" autocomplete="current-password" required></label>
    <p class="small" id="lErr" style="color:var(--red-hi);font-weight:700"></p>
    <button class="btn red wide">Sign in</button></form>`;
  const pass = document.getElementById("lPass");
  document.getElementById("login").addEventListener("submit", async e => {
    e.preventDefault();
    try { await auth("password", { email: document.getElementById("lEmail").value.trim(), password: pass.value }); render(); }
    catch (ex) { document.getElementById("lErr").textContent = ex.message; }
  });
}

async function renderTabs() {
  main.innerHTML = `<h1>Near North Rooms admin</h1>
    <div class="tabs" id="tabs">
      <button class="chip" data-tab="queue" aria-pressed="${tab === "queue"}">Waiting <b id="qCount"></b></button>
      <button class="chip" data-tab="published" aria-pressed="${tab === "published"}">Published</button>
      <button class="chip" data-tab="history" aria-pressed="${tab === "history"}">Reviewed</button>
      <button class="chip" data-tab="new" aria-pressed="${tab === "new"}">+ Add directly</button>
      <button class="chip" data-tab="events" aria-pressed="${tab === "events"}">Events &amp; service</button>
      <button class="chip" data-tab="sponsors" aria-pressed="${tab === "sponsors"}">Sponsorship</button>
      <button class="chip" data-tab="feedback" aria-pressed="${tab === "feedback"}">Feedback <b id="fbCount"></b></button>
    </div><div id="list"><p class="small">Loading…</p></div>`;
  document.getElementById("tabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; renderTabs(); } });
  const list = document.getElementById("list");
  try {
    countNewFeedback();
    if (tab === "sponsors") { await renderSponsorsAdmin(list); return; }
    if (tab === "feedback") { await renderFeedbackAdmin(list); return; }
    if (tab === "events") {
      const rows = await api("events?select=*&order=status.desc,starts_on.asc.nullsfirst");
      list.innerHTML = rows.length ? "" : empty("No events or service opportunities yet.");
      list.prepend(newEventButton());
      for (const r of rows.filter(r => r.status !== "rejected")) list.append(eventCard(r));
      return;
    }
    if (tab === "queue") {
      const rows = await api("suggestions?status=eq.pending&order=created_at.asc");
      document.getElementById("qCount").textContent = rows.length || "";
      list.innerHTML = rows.length ? "" : empty("Nothing waiting. Nice.");
      rows.forEach(s => list.append(suggestionCard(s)));
    } else if (tab === "history") {
      const rows = await api("suggestions?status=neq.pending&order=reviewed_at.desc.nullslast&limit=60");
      list.innerHTML = rows.length ? "" : empty("Nothing reviewed yet.");
      rows.forEach(s => list.append(suggestionCard(s, true)));
    } else if (tab === "published") {
      const rows = await api("community_meetings?order=name.asc");
      list.innerHTML = rows.length ? "" : empty("No community meetings published yet.");
      rows.forEach(m => list.append(publishedCard(m)));
    } else {
      list.innerHTML = "";
      list.append(editor({ days: [], types: [], attendance_option: "in_person" }, async data => {
        await api("community_meetings", { method: "POST", body: data, prefer: "return=minimal" });
        toast("Published"); tab = "published"; renderTabs();
      }, "Publish"));
    }
  } catch (ex) { list.innerHTML = `<p class="card">${esc(ex.message)}</p>`; }
}

const empty = msg => `<div class="empty-q"><svg viewBox="-50 -50 100 100"><use href="#star"/></svg><p>${esc(msg)}</p></div>`;
const daysText = days => (days || []).map(d => DAY_SHORT[d]).join(", ");
const when = ts => ts ? new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";

function suggestionCard(s, readOnly = false) {
  const el = document.createElement("article");
  el.className = "q";
  el.innerHTML = `<div class="q__head" tabindex="0">
      <span class="q__line" style="--lc:${s.kind === "correction" ? "var(--amber)" : "var(--red)"}"></span>
      <div><div class="q__title">${esc(s.name)}</div>
        <div class="q__meta">${s.kind === "correction" ? "Fix · " : ""}${esc(daysText(s.days))} · ${fmtTime(s.time)} · ${esc(s.attendance === "online" ? "Online" : s.location || s.address || "Pinned on map")}</div></div>
      <div class="q__when">${readOnly ? `<span class="tag ${s.status === "approved" ? "tag--open" : ""}">${esc(s.status)}</span><br>` : ""}${esc(when(s.created_at))}</div>
    </div><div class="q__body" hidden></div>`;
  const body = el.querySelector(".q__body");
  el.querySelector(".q__head").addEventListener("click", () => {
    body.hidden = !body.hidden;
    if (body.hidden || body.childElementCount) return;
    if (s.kind === "correction") body.insertAdjacentHTML("beforeend", `<div class="ref">Fix for: <b>${esc(s.ref_id || "")}</b><br>${esc(s.notes || "")}<br><span class="small">${/^community:c\d+:/.test(s.ref_id || "") ? "Publishing will update that community meeting." : "This is a CASO meeting: publishing adds a corrected community copy. Consider telling CASO too."}</span></div>`);
    if (s.contact_email) body.insertAdjacentHTML("beforeend", `<p class="small">Contact (private): <a href="mailto:${esc(s.contact_email)}">${esc(s.contact_email)}</a></p>`);
    if (readOnly) { body.insertAdjacentHTML("beforeend", details(s)); return; }
    const draft = {
      name: s.name, days: s.days, time: s.time, end_time: s.end_time, attendance_option: s.attendance,
      latitude: s.latitude, longitude: s.longitude, location: s.location, formatted_address: s.address,
      location_notes: s.location_notes, conference_url: s.conference_url, conference_phone: s.conference_phone,
      types: s.types, notes: s.kind === "correction" ? "" : s.notes, region: "",
    };
    const ref = (s.ref_id || "").match(/^community:c(\d+):/);
    body.append(editor(draft, async data => {
      if (s.kind === "correction" && ref) await api(`community_meetings?id=eq.${ref[1]}`, { method: "PATCH", body: data, prefer: "return=minimal" });
      else await api("community_meetings", { method: "POST", body: { ...data, suggestion_id: s.id }, prefer: "return=minimal" });
      await api(`suggestions?id=eq.${s.id}`, { method: "PATCH", body: { status: "approved", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" });
      toast("Approved and published"); el.remove();
    }, s.kind === "correction" ? "Approve fix" : "Approve & publish", async () => {
      await api(`suggestions?id=eq.${s.id}`, { method: "PATCH", body: { status: "rejected", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" });
      toast("Rejected"); el.remove();
    }));
  });
  return el;
}

function details(s) {
  return `<p class="small">${esc(s.formatted_address || s.address || "")} ${s.conference_url ? `· ${esc(s.conference_url)}` : ""}<br>${esc((s.types || []).map(t => LABEL[t] || t).join(", "))}<br>${esc(s.notes || "")}</p>`;
}

function publishedCard(m) {
  const el = document.createElement("article");
  el.className = "q";
  el.innerHTML = `<div class="q__head" tabindex="0"><span class="q__line" style="--lc:#ffd36b"></span>
      <div><div class="q__title">${esc(m.name)}</div><div class="q__meta">${esc(daysText(m.days))} · ${fmtTime(m.time)} · ${esc(m.location || (m.attendance_option === "online" ? "Online" : ""))}</div></div>
      <div class="q__when">updated<br>${esc(when(m.updated_at))}</div></div><div class="q__body" hidden></div>`;
  const body = el.querySelector(".q__body");
  el.querySelector(".q__head").addEventListener("click", () => {
    body.hidden = !body.hidden;
    if (body.hidden || body.childElementCount) return;
    body.append(editor(m, async data => {
      await api(`community_meetings?id=eq.${m.id}`, { method: "PATCH", body: data, prefer: "return=minimal" });
      toast("Saved"); renderTabs();
    }, "Save changes", async () => {
      if (!confirm(`Remove "${m.name}" from the map? This can't be undone.`)) return;
      await api(`community_meetings?id=eq.${m.id}`, { method: "DELETE" });
      toast("Removed"); el.remove();
    }, "Remove from map"));
  });
  return el;
}

// ── Editor ──────────────────────────────────────────────────────────────
function editor(m, onSave, saveLabel, onReject, rejectLabel = "Reject") {
  const f = document.createElement("form");
  const days = new Set(m.days || []);
  f.innerHTML = `
    <label class="field"><span>Name</span><input type="text" name="name" value="${esc(m.name || "")}" required maxlength="120"></label>
    <div class="field"><span>Days</span><div class="days">${DAY_SHORT.map((d, i) => `<button type="button" class="chip" data-day="${i}" aria-pressed="${days.has(i)}" aria-label="${DAY_NAMES[i]}">${d}</button>`).join("")}</div></div>
    <div class="two"><label class="field"><span>Starts</span><input type="time" name="time" value="${esc(m.time || "")}" required></label>
      <label class="field"><span>Ends</span><input type="time" name="end_time" value="${esc(m.end_time || "")}"></label></div>
    <label class="field"><span>Attendance</span><select name="attendance_option">${["in_person", "hybrid", "online"].map(a => `<option value="${a}" ${m.attendance_option === a ? "selected" : ""}>${a.replace("_", " ")}</option>`).join("")}</select></label>
    <label class="field"><span>Building / place</span><input type="text" name="location" value="${esc(m.location || "")}"></label>
    <label class="field"><span>Address</span><input type="text" name="formatted_address" value="${esc(m.formatted_address || "")}"></label>
    <label class="field"><span>How to find the room</span><input type="text" name="location_notes" value="${esc(m.location_notes || "")}"></label>
    <label class="field"><span>Neighborhood</span><input type="text" name="region" value="${esc(m.region || "")}" placeholder="e.g. Old Town"></label>
    <div class="q__map" ${m.latitude == null ? "hidden" : ""}></div>
    <div class="two"><label class="field"><span>Latitude</span><input type="number" step="any" name="latitude" value="${m.latitude ?? ""}"></label>
      <label class="field"><span>Longitude</span><input type="number" step="any" name="longitude" value="${m.longitude ?? ""}"></label></div>
    <label class="field"><span>Online link</span><input type="url" name="conference_url" value="${esc(m.conference_url || "")}"></label>
    <label class="field"><span>Dial-in</span><input type="text" name="conference_phone" value="${esc(m.conference_phone || "")}"></label>
    <label class="field"><span>Type codes (comma-separated)</span><input class="types-input" type="text" name="types" value="${esc((m.types || []).join(", "))}"></label>
    <p class="small">${esc((m.types || []).map(t => `${t} = ${LABEL[t] || "?"}`).join(" · "))}</p>
    <label class="field"><span>Notes (shown publicly)</span><textarea name="notes" maxlength="1000">${esc(m.notes || "")}</textarea></label>
    <p class="small err" style="color:var(--red-hi);font-weight:700"></p>
    <div class="q__actions"><button class="btn red">${esc(saveLabel)}</button>${onReject ? `<button type="button" class="btn ghost" data-reject>${esc(rejectLabel)}</button>` : ""}</div>`;
  f.addEventListener("click", e => {
    const b = e.target.closest("[data-day]");
    if (b) { const d = +b.dataset.day; days.has(d) ? days.delete(d) : days.add(d); b.setAttribute("aria-pressed", days.has(d)); }
    if (e.target.closest("[data-reject]")) onReject().catch(ex => toast(ex.message));
  });
  // Draggable pin to fine-tune the location
  requestAnimationFrame(() => {
    const box = f.querySelector(".q__map");
    if (box.hidden) return;
    const mp = L.map(box, { zoomControl: false, attributionControl: false }).setView([m.latitude, m.longitude], 17);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { className: "tiles", maxZoom: 19 }).addTo(mp);
    const mk = L.marker([m.latitude, m.longitude], { draggable: true }).addTo(mp);
    mk.on("dragend", () => { const p = mk.getLatLng(); f.elements.latitude.value = p.lat.toFixed(6); f.elements.longitude.value = p.lng.toFixed(6); });
  });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const v = n => f.elements[n].value.trim();
    const data = {
      name: v("name"), days: [...days].sort(), time: v("time"), end_time: v("end_time") || null,
      attendance_option: v("attendance_option"), location: v("location") || null, formatted_address: v("formatted_address") || null,
      location_notes: v("location_notes") || null, region: v("region") || null,
      latitude: v("latitude") ? +v("latitude") : null, longitude: v("longitude") ? +v("longitude") : null,
      conference_url: v("conference_url") || null, conference_phone: v("conference_phone") || null,
      types: v("types").split(/[\s,]+/).filter(Boolean), notes: v("notes") || null,
    };
    const err = f.querySelector(".err");
    if (!data.days.length) return err.textContent = "Pick at least one day.";
    if (data.attendance_option !== "online" && (data.latitude == null || data.longitude == null)) return err.textContent = "In-person meetings need a location.";
    try { await onSave(data); } catch (ex) { err.textContent = ex.message; }
  });
  return f;
}

// ── Events & service opportunities ──────────────────────────────────────
function newEventButton() {
  const b = document.createElement("button");
  b.className = "btn ghost"; b.style.margin = "0 0 12px"; b.textContent = "+ Add an event or service opportunity";
  b.addEventListener("click", () => {
    b.replaceWith(eventEditor({ kind: "event", attendance: "in_person" }, async data => {
      await api("events", { method: "POST", body: { ...data, status: "approved", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" });
      toast("Published"); renderTabs();
    }, "Publish"));
  });
  return b;
}

function eventCard(r) {
  const el = document.createElement("article");
  el.className = "q";
  const pending = r.status === "pending";
  el.innerHTML = `<div class="q__head" tabindex="0"><span class="q__line" style="--lc:${pending ? "var(--red)" : "var(--gold)"}"></span>
      <div><div class="q__title">${esc(r.title)}</div>
        <div class="q__meta">${r.kind === "service" ? "Service" : "Event"} · ${esc(r.starts_on || "Ongoing")}${r.start_time ? ` · ${fmtTime(r.start_time)}` : ""} · ${esc(r.attendance === "online" ? "Online" : r.location || r.address || "Pinned")}</div></div>
      <div class="q__when"><span class="tag ${pending ? "" : "tag--open"}">${pending ? "waiting" : "live"}</span></div></div>
    <div class="q__body" hidden></div>`;
  const body = el.querySelector(".q__body");
  el.querySelector(".q__head").addEventListener("click", () => {
    body.hidden = !body.hidden;
    if (body.hidden || body.childElementCount) return;
    if (r.contact_email) body.insertAdjacentHTML("beforeend", `<p class="small">Contact (private): <a href="mailto:${esc(r.contact_email)}">${esc(r.contact_email)}</a></p>`);
    body.append(eventEditor(r, async data => {
      await api(`events?id=eq.${r.id}`, { method: "PATCH", body: { ...data, status: "approved", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" });
      toast(pending ? "Approved and published" : "Saved"); renderTabs();
    }, pending ? "Approve & publish" : "Save changes", async () => {
      if (pending) await api(`events?id=eq.${r.id}`, { method: "PATCH", body: { status: "rejected", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" });
      else { if (!confirm(`Remove "${r.title}" from the app? This can't be undone.`)) return; await api(`events?id=eq.${r.id}`, { method: "DELETE" }); }
      toast(pending ? "Rejected" : "Removed"); el.remove();
    }, pending ? "Reject" : "Remove"));
  });
  return el;
}

function eventEditor(r, onSave, saveLabel, onReject, rejectLabel = "Reject") {
  const f = document.createElement("form");
  const v = x => esc(x ?? "");
  f.innerHTML = `
    <label class="field"><span>Type</span><select name="kind"><option value="event" ${r.kind !== "service" ? "selected" : ""}>Event</option><option value="service" ${r.kind === "service" ? "selected" : ""}>Service opportunity</option></select></label>
    <label class="field"><span>Title</span><input type="text" name="title" value="${v(r.title)}" maxlength="120" required></label>
    <label class="field"><span>Kind / category</span><input type="text" name="category" value="${v(r.category)}" maxlength="40"></label>
    <div class="two"><label class="field"><span>Date (blank = ongoing service)</span><input type="date" name="starts_on" value="${v(r.starts_on)}"></label>
      <label class="field"><span>End date</span><input type="date" name="ends_on" value="${v(r.ends_on)}"></label></div>
    <div class="two"><label class="field"><span>Starts</span><input type="time" name="start_time" value="${v(r.start_time)}"></label>
      <label class="field"><span>Ends</span><input type="time" name="end_time" value="${v(r.end_time)}"></label></div>
    <label class="field"><span>Attendance</span><select name="attendance">${["in_person", "hybrid", "online"].map(a => `<option value="${a}" ${r.attendance === a ? "selected" : ""}>${a.replace("_", " ")}</option>`).join("")}</select></label>
    <label class="field"><span>Place name</span><input type="text" name="location" value="${v(r.location)}"></label>
    <label class="field"><span>Address</span><input type="text" name="address" value="${v(r.address)}"></label>
    <label class="field"><span>How to find it</span><input type="text" name="location_notes" value="${v(r.location_notes)}"></label>
    <div class="q__map" ${r.latitude == null ? "hidden" : ""}></div>
    <div class="two"><label class="field"><span>Latitude</span><input type="number" step="any" name="latitude" value="${r.latitude ?? ""}"></label>
      <label class="field"><span>Longitude</span><input type="number" step="any" name="longitude" value="${r.longitude ?? ""}"></label></div>
    <label class="field"><span>Online link</span><input type="url" name="conference_url" value="${v(r.conference_url)}"></label>
    <label class="field"><span>Hosted by</span><input type="text" name="host" value="${v(r.host)}"></label>
    <label class="field"><span>Cost</span><input type="text" name="cost" value="${v(r.cost)}"></label>
    <label class="field"><span>How to help (service)</span><textarea name="how_to_help" maxlength="500">${v(r.how_to_help)}</textarea></label>
    <label class="field"><span>Details (public)</span><textarea name="description" maxlength="2000">${v(r.description)}</textarea></label>
    <label class="field"><span>Link</span><input type="url" name="link" value="${v(r.link)}"></label>
    <p class="small err" style="color:var(--red-hi);font-weight:700"></p>
    <div class="q__actions"><button class="btn red">${esc(saveLabel)}</button>${onReject ? `<button type="button" class="btn ghost" data-reject>${esc(rejectLabel)}</button>` : ""}</div>`;
  f.addEventListener("click", e => { if (e.target.closest("[data-reject]")) onReject().catch(ex => toast(ex.message)); });
  requestAnimationFrame(() => {
    const box = f.querySelector(".q__map");
    if (box.hidden) return;
    const mp = L.map(box, { zoomControl: false, attributionControl: false }).setView([r.latitude, r.longitude], 17);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { className: "tiles", maxZoom: 19 }).addTo(mp);
    const mk = L.marker([r.latitude, r.longitude], { draggable: true }).addTo(mp);
    mk.on("dragend", () => { const p = mk.getLatLng(); f.elements.latitude.value = p.lat.toFixed(6); f.elements.longitude.value = p.lng.toFixed(6); });
  });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const g = n => f.elements[n].value.trim() || null;
    const data = {};
    for (const n of ["kind", "title", "category", "starts_on", "ends_on", "start_time", "end_time", "attendance", "location", "address", "location_notes", "conference_url", "host", "cost", "how_to_help", "description", "link"]) data[n] = g(n);
    data.latitude = g("latitude") != null ? +g("latitude") : null;
    data.longitude = g("longitude") != null ? +g("longitude") : null;
    const err = f.querySelector(".err");
    if (!data.title) return err.textContent = "Add a title.";
    if (data.kind === "event" && (!data.starts_on || !data.start_time)) return err.textContent = "Events need a date and start time.";
    if (data.attendance !== "online" && (data.latitude == null || data.longitude == null)) return err.textContent = "In-person items need a location.";
    try { await onSave(data); } catch (ex) { err.textContent = ex.message; }
  });
  return f;
}

// ── Sponsorship: cards to approve + private notes to pass on ─────────────
// ── Feedback from the menu (supabase/feedback.sql) ──────────────────────
const TOPIC = { idea: "Idea", problem: "Something's not working", meeting: "A meeting is wrong", thanks: "Thanks", other: "Something else" };
const PAGE = { meetings: "Meetings", ma: "Marijuana Anonymous", events: "Events", service: "Service", sponsors: "Sponsors" };

async function countNewFeedback() {
  try {
    const rows = await api("feedback?select=id&status=eq.new");
    const b = document.getElementById("fbCount"); if (b) b.textContent = rows.length || "";
  } catch { /* feedback.sql not run yet */ }
}

async function renderFeedbackAdmin(list) {
  let rows;
  try { rows = await api("feedback?select=*&order=status.desc,created_at.desc&limit=200"); }
  catch (ex) {
    list.innerHTML = `<p class="card">Feedback isn't set up yet. In Supabase → SQL Editor, paste all of <code>supabase/feedback.sql</code> and run it.<br><span class="small">${esc(ex.message)}</span></p>`;
    return;
  }
  const fresh = rows.filter(r => r.status === "new");
  list.innerHTML = `<p class="small">Notes people sent from the menu. Only admins can see them; nothing here is ever shown on the site.</p>`;
  if (!rows.length) { list.insertAdjacentHTML("beforeend", empty("No feedback yet.")); return; }
  list.insertAdjacentHTML("beforeend", `<h2 class="adm-h">New <b>${fresh.length || ""}</b></h2><div id="fbNew"></div><h2 class="adm-h">Done</h2><div id="fbDone"></div>`);
  const nBox = list.querySelector("#fbNew"), dBox = list.querySelector("#fbDone");
  if (!fresh.length) nBox.innerHTML = empty("All caught up.");
  for (const r of rows) {
    const isNew = r.status === "new";
    const el = document.createElement("article");
    el.className = "q";
    el.innerHTML = `<div class="q__head"><span class="q__line" style="--lc:${isNew ? "var(--red)" : "var(--gold)"}"></span>
        <div><div class="q__title">${esc(TOPIC[r.topic] || r.topic)}</div><div class="q__meta">${esc(when(r.created_at))}${r.page ? ` · from ${esc(PAGE[r.page] || r.page)}` : ""}</div></div>
        <div class="q__when"><span class="tag ${isNew ? "" : "tag--open"}">${isNew ? "new" : "done"}</span></div></div>
      <div class="q__body">
        <p style="white-space:pre-wrap">${esc(r.message)}</p>
        <p class="small">${r.contact_email ? `Wants a reply: <a href="mailto:${esc(r.contact_email)}?subject=${encodeURIComponent("Your note to Near North Rooms")}">${esc(r.contact_email)}</a>` : "No email left (no reply wanted)."}</p>
        <div class="q__actions">${isNew ? `<button class="btn red" data-fb-done>Mark done</button>` : `<button class="btn ghost" data-fb-new>Mark new again</button>`}<button class="btn ghost" data-fb-del>Delete</button></div></div>`;
    el.addEventListener("click", async e => {
      try {
        if (e.target.closest("[data-fb-done]") || e.target.closest("[data-fb-new]")) {
          await api(`feedback?id=eq.${r.id}`, { method: "PATCH", body: { status: e.target.closest("[data-fb-done]") ? "done" : "new" }, prefer: "return=minimal" });
          renderTabs();
        } else if (e.target.closest("[data-fb-del]")) {
          if (!confirm("Delete this note for good? This can't be undone.")) return;
          await api(`feedback?id=eq.${r.id}`, { method: "DELETE" }); toast("Deleted"); el.remove();
        }
      } catch (ex) { toast(ex.message); }
    });
    (isNew ? nBox : dBox).append(el);
  }
  if (rows.length === fresh.length) dBox.innerHTML = empty("Nothing marked done yet.");
}

async function renderSponsorsAdmin(list) {
  const [cards, notes] = await Promise.all([
    api("sponsor_cards?select=*&status=neq.rejected&order=status.desc,created_at.desc"),
    api("sponsor_messages?select=*,sponsor_cards(name,role,contact)&status=eq.new&order=created_at.asc"),
  ]);
  list.innerHTML = `
    <h2 class="adm-h">Notes to pass on <b>${notes.length || ""}</b></h2>
    <p class="small">Each note is for the person on a card. Contact them privately, share the note and how to reach the sender, then mark it passed on.</p>
    <div id="notes"></div>
    <h2 class="adm-h">Cards</h2><div id="cards"></div>`;
  const nBox = list.querySelector("#notes"), cBox = list.querySelector("#cards");
  if (!notes.length) nBox.innerHTML = empty("No notes waiting.");
  for (const n of notes) {
    const el = document.createElement("article");
    el.className = "q";
    const c = n.sponsor_cards || {};
    el.innerHTML = `<div class="q__body">
      <p><b>To:</b> ${esc(c.name || "?")} (${c.role === "sponsor" ? "willing to sponsor" : "looking for a sponsor"}) · reach them at <b>${esc(c.contact || "?")}</b></p>
      <p><b>From:</b> ${esc(n.from_name)} · reach them at <b>${esc(n.contact)}</b></p>
      ${n.message ? `<p class="ref">${esc(n.message)}</p>` : ""}
      <p class="small">${esc(when(n.created_at))}</p>
      <div class="q__actions"><button class="btn red" data-done>Mark passed on</button><button class="btn ghost" data-close-note>Close without passing on</button></div></div>`;
    el.addEventListener("click", async e => {
      const st = e.target.closest("[data-done]") ? "passed_on" : e.target.closest("[data-close-note]") ? "closed" : null;
      if (!st) return;
      try { await api(`sponsor_messages?id=eq.${n.id}`, { method: "PATCH", body: { status: st }, prefer: "return=minimal" }); toast(st === "passed_on" ? "Marked passed on" : "Closed"); el.remove(); }
      catch (ex) { toast(ex.message); }
    });
    nBox.append(el);
  }
  if (!cards.length) cBox.innerHTML = empty("No sponsorship cards yet.");
  for (const c of cards) {
    const pending = c.status === "pending";
    const el = document.createElement("article");
    el.className = "q";
    el.innerHTML = `<div class="q__head"><span class="q__line" style="--lc:${pending ? "var(--red)" : "var(--gold)"}"></span>
        <div><div class="q__title">${esc(c.name)}</div><div class="q__meta">${c.role === "sponsor" ? "Willing to sponsor" : "Looking for a sponsor"}${c.sobriety ? ` · ${esc(c.sobriety)}` : ""} · expires ${esc(c.expires_on)}</div></div>
        <div class="q__when"><span class="tag ${pending ? "" : "tag--open"}">${pending ? "waiting" : "live"}</span></div></div>
      <div class="q__body">
        ${c.home_group ? `<p><b>Home group:</b> ${esc(c.home_group)}</p>` : ""}${c.meetings ? `<p><b>Usually at:</b> ${esc(c.meetings)}</p>` : ""}
        ${c.about ? `<p>${esc(c.about)}</p>` : ""}<p class="small">Private contact: ${esc(c.contact)}</p>
        <p class="small">Check it shows a first name or nickname only, and nothing that identifies someone.</p>
        <div class="q__actions">${pending ? `<button class="btn red" data-ok>Approve</button><button class="btn ghost" data-no>Reject</button>` : `<button class="btn ghost" data-renew>Keep up 90 more days</button><button class="btn ghost" data-del>Take down</button>`}</div></div>`;
    el.addEventListener("click", async e => {
      try {
        if (e.target.closest("[data-ok]")) { await api(`sponsor_cards?id=eq.${c.id}`, { method: "PATCH", body: { status: "approved", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" }); toast("Approved"); renderTabs(); }
        else if (e.target.closest("[data-no]")) { await api(`sponsor_cards?id=eq.${c.id}`, { method: "PATCH", body: { status: "rejected", reviewed_at: new Date().toISOString() }, prefer: "return=minimal" }); toast("Rejected"); el.remove(); }
        else if (e.target.closest("[data-renew]")) { const d = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10); await api(`sponsor_cards?id=eq.${c.id}`, { method: "PATCH", body: { expires_on: d }, prefer: "return=minimal" }); toast("Extended 90 days"); renderTabs(); }
        else if (e.target.closest("[data-del]")) { if (!confirm(`Take down ${c.name}'s card? Any notes to them are deleted too.`)) return; await api(`sponsor_cards?id=eq.${c.id}`, { method: "DELETE" }); toast("Taken down"); el.remove(); }
      } catch (ex) { toast(ex.message); }
    });
    cBox.append(el);
  }
}

render();
