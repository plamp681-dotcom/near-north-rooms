// Sponsorship matching: "Willing to sponsor" and "Looking for a sponsor" cards, plus private "Reach out" notes.
// Privacy: cards show only a first name or nickname; contact details are private (admins only) and every
// note goes to the admin, who passes it on. Nothing here is shown on the map.
import { CONFIG, publicHeaders } from "./config.js?v=48";
import { openPanel, closePanel, esc, toast } from "./ui.js?v=48";

export let cardRole = "sponsor";            // which list is showing
export const setCardRole = r => { cardRole = r; };

const COLS = "id,role,name,identity,sobriety,home_group,meetings,about,expires_on";
const live = () => !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);

export async function loadCards(includeDemo) {
  let rows = [];
  if (live()) {
    try {
      const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/sponsor_cards?select=${COLS}&order=id.desc`, { headers: publicHeaders() });
      if (r.ok) rows = await r.json();
    } catch { /* offline */ }
  }
  if (includeDemo) rows = rows.concat([
    { id: "demo1", role: "sponsor", name: "Demo · Mike T.", identity: "Man", sobriety: "12 years", home_group: "Demo Men's Stag", meetings: "Wednesday 10 PM Men's Stag; Saturday 9:30 AM Big Book", about: "I take guys through the book Alcoholics Anonymous, one step at a time. Patient, available evenings. (Demo — not a real person.)", demo: true },
    { id: "demo2", role: "sponsor", name: "Demo · Rosa", identity: "Woman", sobriety: "6 years", home_group: "Demo Women in Recovery", meetings: "Tuesday 7 PM Women in Recovery; Sunday noon", about: "Happy to sponsor women new to the program. (Demo — not a real person.)", demo: true },
    { id: "demo3", role: "seeking", name: "Demo · J.", identity: "", sobriety: "45 days", home_group: "", meetings: "Daily noon meeting in River North", about: "Looking for someone who works the steps and has time for a weekly call. (Demo — not a real person.)", demo: true },
  ]);
  return rows;
}

export const SPONSOR_SECTION = { title: "Sponsorship", short: "Sponsors", ask: "Willing to sponsor, or looking for a sponsor?", sub: "Post a card. First name only; your contact stays private." };

export function cardsHTML(cards, q = "") {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = cards.filter(c => c.role === cardRole)
    .filter(c => !words.length || words.every(w => `${c.name} ${c.home_group} ${c.meetings} ${c.about} ${c.identity}`.toLowerCase().includes(w)));
  const head = `
    <li class="sp-head">
      <div class="seg sp-seg" role="tablist">
        <button data-role="sponsor" aria-pressed="${cardRole === "sponsor"}">Willing to sponsor</button>
        <button data-role="seeking" aria-pressed="${cardRole === "seeking"}">Looking for a sponsor</button>
      </div>
      <p class="sp-note">${cardRole === "sponsor"
        ? "These members have offered to sponsor. Tap <b>Reach out</b> to send a private note; it's passed on to them, and no phone numbers or emails are ever shown here. Their usual meetings are listed too, so you can also just say hello in person after one."
        : "These members are looking for a sponsor. If you're willing, tap <b>Reach out</b>. Your note is passed on privately."}</p>
    </li>`;
  if (!list.length) return head + `<li class="sp-empty">No cards here yet. ${cardRole === "sponsor" ? "Willing to sponsor? Post a card." : "Looking for a sponsor? Post a card."}</li>`;
  return head + list.map((c, i) => `
    <li class="sp-card" style="--d:${Math.min(i * 40, 400)}ms">
      <div class="sp-card__top">
        <span class="sp-avatar" aria-hidden="true">${esc((c.name.replace(/^Demo · /, "")[0] || "?").toUpperCase())}</span>
        <div class="sp-card__who"><b>${esc(c.name)}</b>
          <span>${esc([c.sobriety && (c.role === "sponsor" ? `${c.sobriety} sober` : `${c.sobriety}`), c.identity].filter(Boolean).join(" · "))}</span></div>
        <button class="btn red sp-reach" data-reach="${esc(c.id)}">Reach out</button>
      </div>
      ${c.home_group ? `<p class="sp-line"><span>Home group</span>${esc(c.home_group)}</p>` : ""}
      ${c.meetings ? `<p class="sp-line"><span>Usually at</span>${esc(c.meetings)}</p>` : ""}
      ${c.about ? `<p class="sp-about">${esc(c.about)}</p>` : ""}
    </li>`).join("");
}

// ── Forms ────────────────────────────────────────────────────────────────
const body = () => document.getElementById("suggestBody");
const title = t => { document.querySelector("#suggest .panel__head h2").textContent = t; };
let openedAt = 0;
function guard(errEl) {
  const recent = JSON.parse(localStorage.getItem("nnr.sent") || "[]").filter(t => Date.now() - t < 3600e3);
  if (recent.length >= 5) { errEl.textContent = "Thanks! That's a lot in an hour. Please try again a bit later."; return null; }
  return recent;
}
async function post(table, payload) {
  const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${table}`, {
    method: "POST", headers: { ...publicHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error(await r.text());
}
function thanks(msg) {
  body().innerHTML = `<div class="done-card"><svg viewBox="-50 -50 100 100"><use href="#star"/></svg><h3>Thank you.</h3><p>${msg}</p>
    <button class="btn ghost" data-close>Back</button></div>`;
  toast("Sent. Thank you!");
}

export function openCardForm() {
  openedAt = Date.now();
  title("Post a sponsorship card");
  body().innerHTML = `
    <p class="form-intro">Your card shows only what you write below. <b>Use a first name or nickname.</b> Your contact details stay private. When someone reaches out, a volunteer passes their note to you. Cards are checked before they go up and come down after 90 days.</p>
    <form id="cForm" novalidate>
      <div class="seg" style="margin-top:12px">
        <button type="button" data-crole="sponsor" aria-pressed="${cardRole === "sponsor"}">I'm willing to sponsor</button>
        <button type="button" data-crole="seeking" aria-pressed="${cardRole === "seeking"}">I'm looking for a sponsor</button>
      </div>
      <label class="field"><span>First name or nickname <em>*</em></span><input type="text" id="cName" maxlength="40" placeholder="e.g. Mike T."></label>
      <div class="two">
        <label class="field"><span>Sober time</span><input type="text" id="cSob" maxlength="40" placeholder="e.g. 3 years, 60 days"></label>
        <label class="field"><span>I'm a… (optional)</span><select id="cId"><option value="">Prefer not to say</option><option>Man</option><option>Woman</option><option>Nonbinary</option></select></label>
      </div>
      <label class="field"><span>Home group</span><input type="text" id="cHome" maxlength="120"></label>
      <label class="field"><span>Meetings you usually go to</span><input type="text" id="cMeet" maxlength="300" placeholder="So people can meet you in person, e.g. Tues 7 PM Big Book"></label>
      <label class="field"><span>A little about you</span><textarea id="cAbout" maxlength="600" placeholder="How you like to work the steps, when you're available…"></textarea></label>
      <label class="field"><span>How we reach you (private) <em>*</em></span><input type="text" id="cContact" maxlength="200" placeholder="Email or phone. Never shown on the app.">
        <span class="small" style="text-transform:none;letter-spacing:0;font-weight:500">Only the volunteer who passes on notes can see this.</span></label>
      <label class="hp" aria-hidden="true">Website <input type="text" id="cWebsite" tabindex="-1" autocomplete="off"></label>
      <p class="small" id="cErr" role="alert" style="color:var(--red-hi);font-weight:700"></p>
      <button class="btn red wide" type="submit" ${live() ? "" : "disabled"}>Send for approval</button>
    </form>`;
  const f = document.getElementById("cForm");
  let role = cardRole;
  f.addEventListener("click", e => {
    const b = e.target.closest("[data-crole]"); if (!b) return;
    role = b.dataset.crole; f.querySelectorAll("[data-crole]").forEach(x => x.setAttribute("aria-pressed", x === b));
  });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const v = id => document.getElementById(id).value.trim();
    const err = document.getElementById("cErr");
    if (!v("cName")) return err.textContent = "Add a first name or nickname.";
    if (v("cContact").length < 3) return err.textContent = "Add an email or phone so a volunteer can pass notes to you. It stays private.";
    const recent = guard(err); if (!recent) return;
    if (v("cWebsite") || Date.now() - openedAt < 4000) return thanks("Your card is in the queue.");
    const btn = e.submitter; btn.disabled = true; btn.textContent = "Sending…";
    try {
      await post("sponsor_cards", { role, name: v("cName"), sobriety: v("cSob") || null, identity: v("cId") || null, home_group: v("cHome") || null,
        meetings: v("cMeet") || null, about: v("cAbout") || null, contact: v("cContact") });
      recent.push(Date.now()); localStorage.setItem("nnr.sent", JSON.stringify(recent));
      thanks("Your card is in the queue. A volunteer checks it, usually within a day or two, and it'll come down by itself after 90 days.");
    } catch (ex) { console.error(ex); btn.disabled = false; btn.textContent = "Try again"; err.textContent = "Couldn't send it just now. Please try again in a minute."; }
  });
  openPanel("suggest");
}

export function openReachOut(card) {
  openedAt = Date.now();
  title(`Reach out to ${card.name.replace(/^Demo · /, "")}`);
  body().innerHTML = `
    <p class="form-intro">Write a short note. A volunteer passes it to ${esc(card.name.replace(/^Demo · /, ""))} privately, along with how to reach you, and nothing is shown publicly.${card.meetings ? ` You can also just look for them at: <b>${esc(card.meetings)}</b>.` : ""}</p>
    <form id="rForm" novalidate>
      <label class="field"><span>Your first name or nickname <em>*</em></span><input type="text" id="rName" maxlength="40"></label>
      <label class="field"><span>How they can reach you (private) <em>*</em></span><input type="text" id="rContact" maxlength="200" placeholder="Email or phone"></label>
      <label class="field"><span>Your note</span><textarea id="rMsg" maxlength="1000" placeholder="${card.role === "sponsor" ? "e.g. I'm 30 days sober and would like to talk about working the steps." : "e.g. I've been sober 8 years and would be glad to talk."}"></textarea></label>
      <label class="hp" aria-hidden="true">Website <input type="text" id="rWebsite" tabindex="-1" autocomplete="off"></label>
      <p class="small" id="rErr" role="alert" style="color:var(--red-hi);font-weight:700"></p>
      <button class="btn red wide" type="submit" ${live() && !card.demo ? "" : "disabled"}>${card.demo ? "Demo card — can't send" : "Send privately"}</button>
    </form>`;
  document.getElementById("rForm").addEventListener("submit", async e => {
    e.preventDefault();
    const v = id => document.getElementById(id).value.trim();
    const err = document.getElementById("rErr");
    if (!v("rName")) return err.textContent = "Add your first name or a nickname.";
    if (v("rContact").length < 3) return err.textContent = "Add an email or phone so they can reach you. It stays private.";
    const recent = guard(err); if (!recent) return;
    if (v("rWebsite") || Date.now() - openedAt < 3000) return thanks("Your note is on its way.");
    const btn = e.submitter; btn.disabled = true; btn.textContent = "Sending…";
    try {
      await post("sponsor_messages", { card_id: card.id, from_name: v("rName"), contact: v("rContact"), message: v("rMsg") || null });
      recent.push(Date.now()); localStorage.setItem("nnr.sent", JSON.stringify(recent));
      thanks(`Your note is on its way. A volunteer will pass it to ${esc(card.name)}, usually within a day or two.${card.meetings ? ` Meanwhile, you might catch them at ${esc(card.meetings)}.` : ""}`);
    } catch (ex) { console.error(ex); btn.disabled = false; btn.textContent = "Try again"; err.textContent = "Couldn't send it just now. Please try again in a minute."; }
  });
  openPanel("suggest");
}
