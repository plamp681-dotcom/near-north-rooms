// Menu: helpline, thought for the day, sobriety counter, install, links, privacy.
import { CONFIG, LINKS, publicHeaders } from "./config.js?v=66";
import { esc, toast } from "./ui.js?v=66";
import { legendHTML } from "./types.js?v=66";
import { tenthStatus, owlSVG } from "./tenth.js?v=66";

// Common fellowship slogans (short, widely used phrases).
const THOUGHTS = [
  "One day at a time.", "Easy does it.", "First things first.", "Live and let live.",
  "Keep it simple.", "This too shall pass.", "Progress, not perfection.", "Keep coming back.",
  "Just for today.", "You are not alone.", "Do the next right thing.", "Stick with the winners.",
  "Meeting makers make it.", "Think the drink through.", "Act as if.", "Let go.",
  "HALT: don't get too hungry, angry, lonely or tired.", "Show up. Sit down. Listen.",
  "Nothing is so bad that a drink won't make it worse.", "Attitude of gratitude.",
  "Principles before personalities.", "Pass it on.",
];

// Comments, feedback & suggestions: sent privately to the site's admins (supabase/feedback.sql), never posted.
const TOPICS = [["idea", "An idea"], ["problem", "Something's not working"], ["meeting", "A meeting is wrong"], ["thanks", "Just saying thanks"], ["other", "Something else"]];
let fbTopic = "idea";

function feedbackHTML() {
  return `
    <h3>Comments, feedback &amp; suggestions</h3>
    <p>What would make this better? What isn't working? Your note goes <b>privately</b> to the volunteer who runs Near North Rooms. It's never posted on the site.</p>
    <form id="fbForm" novalidate>
      <div class="chips" role="radiogroup" aria-label="What's it about?">${TOPICS.map(([c, l]) =>
        `<button type="button" class="chip" role="radio" data-topic="${c}" aria-checked="${fbTopic === c}" aria-pressed="${fbTopic === c}">${l}</button>`).join("")}</div>
      <label class="field"><span>Your message <em>*</em></span><textarea id="fbMsg" maxlength="2000" required placeholder="Say as much or as little as you like."></textarea></label>
      <label class="field"><span>Email, only if you'd like a reply</span><input type="email" id="fbEmail" maxlength="200" autocomplete="email" placeholder="Optional"></label>
      <label class="hp" aria-hidden="true">Leave this empty<input type="text" id="fbWebsite" tabindex="-1" autocomplete="off"></label>
      <p class="small" id="fbErr" role="alert" style="color:var(--red-hi);font-weight:700;margin:0 0 8px"></p>
      <button class="btn red" type="submit">Send privately</button>
      <p class="small" style="margin-top:8px">Please don't include anyone's full name. For help right now, call ${esc(CONFIG.helpline.display)}.</p>
    </form>`;
}

function wireFeedback(card, S) {
  const form = card.querySelector("#fbForm");
  if (!form) return;
  form.addEventListener("click", e => {
    const b = e.target.closest("[data-topic]"); if (!b) return;
    fbTopic = b.dataset.topic;
    form.querySelectorAll("[data-topic]").forEach(x => { const on = x === b; x.setAttribute("aria-checked", on); x.setAttribute("aria-pressed", on); });
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const err = card.querySelector("#fbErr"), btn = form.querySelector("[type=submit]");
    const message = card.querySelector("#fbMsg").value.trim(), email = card.querySelector("#fbEmail").value.trim();
    err.textContent = "";
    if (card.querySelector("#fbWebsite").value) return showSent(card);           // a bot filled the hidden field
    if (message.length < 3) { err.textContent = "Write a few words first."; return; }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = "That email doesn't look right. Leave it empty if you don't want a reply."; return; }
    const recent = JSON.parse(localStorage.getItem("nnr.fbSent") || "[]").filter(t => Date.now() - t < 3600e3);
    if (recent.length >= 5) { err.textContent = "Thanks for all the notes! Please try again in a little while."; return; }
    if (!CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey) { err.textContent = "Feedback isn't switched on yet. Please try again soon."; return; }
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/feedback`, {
        method: "POST",
        headers: { ...publicHeaders(), "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ topic: fbTopic, message, contact_email: email || null, page: S.section || null }),
      });
      if (!r.ok) throw new Error(await r.text());
      recent.push(Date.now());
      localStorage.setItem("nnr.fbSent", JSON.stringify(recent));
      showSent(card);
    } catch (ex) {
      console.error(ex);
      btn.disabled = false; btn.textContent = "Try again";
      err.textContent = navigator.onLine ? "Couldn't send it just now. Please try again in a minute." : "You're offline. Try again when you have signal.";
    }
  });
}

function showSent(card) {
  fbTopic = "idea";
  card.innerHTML = `<h3>Thank you.</h3>
    <p>Your note went privately to the volunteer who runs the site.</p>
    <button class="btn ghost" id="fbAgain">Send another</button>`;
  card.querySelector("#fbAgain").addEventListener("click", () => { card.innerHTML = feedbackHTML(); wireFeedback(card, card._S); });
  toast("Sent privately. Thank you!");
}

let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; });

function dayOfYear(d = new Date()) {
  return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
}

function soberParts(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (start > today) return null;
  const totalDays = Math.round((today - start) / 864e5);
  let yrs = today.getFullYear() - y, mos = today.getMonth() - (m - 1), days = today.getDate() - d;
  if (days < 0) { mos -= 1; days += new Date(today.getFullYear(), today.getMonth(), 0).getDate(); }
  if (mos < 0) { yrs -= 1; mos += 12; }
  // Next milestone
  const marks = [[1, "24 hours"], [30, "30 days"], [60, "60 days"], [90, "90 days"]];
  let next = marks.find(([n]) => n > totalDays);
  if (!next) {
    const add = (months) => { const t = new Date(start); t.setMonth(t.getMonth() + months); return Math.round((t - start) / 864e5); };
    const later = [[add(6), "6 months"], [add(9), "9 months"]];
    for (let k = 1; k <= 60; k++) later.push([add(12 * k), k === 1 ? "1 year" : `${k} years`]);
    next = later.find(([n]) => n > totalDays);
  }
  return { yrs, mos, days, totalDays, next: next && { label: next[1], inDays: next[0] - totalDays } };
}

function soberHTML() {
  const iso = localStorage.getItem("nnr.sober");
  const p = iso && soberParts(iso);
  if (!p) return `
    <p>Keep your date here. It stays on this phone only.</p>
    <div class="field"><span>My sobriety date</span><input type="date" id="soberDate" max="${new Date().toISOString().slice(0, 10)}" style="height:42px;padding:0 12px;background:var(--ink-2);border:1px solid var(--line-2);border-radius:var(--r);color-scheme:dark light"></div>`;
  return `
    <div class="sober">
      <div class="sober__cell"><b>${p.yrs}</b><span>Years</span></div>
      <div class="sober__cell"><b>${p.mos}</b><span>Months</span></div>
      <div class="sober__cell"><b>${p.days}</b><span>Days</span></div>
    </div>
    <div class="sober__days"><b>${p.totalDays.toLocaleString()}</b> days${p.next ? ` · ${esc(p.next.label)} in ${p.next.inDays} day${p.next.inDays === 1 ? "" : "s"}` : ""}</div>
    <button class="btn ghost" id="soberClear" style="height:34px;font-size:13px">Change or remove date</button>`;
}

export function renderMenu(el, S) {
  const thought = THOUGHTS[dayOfYear() % THOUGHTS.length];
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const updated = S.meta?.updated ? new Date(S.meta.updated).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null;

  el.innerHTML = `
    <div class="card card--help">
      <h3>Need to talk to someone now?</h3>
      <a class="big" href="tel:${esc(CONFIG.helpline.tel)}">${esc(CONFIG.helpline.display)}</a>
      <p style="color:#c8d2de;margin:0">${esc(CONFIG.helpline.label)}, answered day and night.</p>
    </div>

    <div class="card card--tenth">
      ${owlSVG("breezy", "owl owl--card")}
      <div><h3>10th Step buddy</h3>
      <p>${esc(tenthStatus())}</p>
      <button class="btn red" id="tenthOpen">Open</button></div>
    </div>

    <div class="card">
      <h3>Thought for today</h3>
      <p class="thought">${esc(thought)}</p>
      <a href="https://www.aa.org/daily-reflection" target="_blank" rel="noopener">Read today's Daily Reflection on aa.org ↗</a>
    </div>

    <div class="card" id="soberCard">
      <h3>Sobriety counter</h3>
      ${soberHTML()}
    </div>

    ${!standalone ? `<div class="card">
      <h3>Put it on your home screen</h3>
      ${deferredInstall ? `<p>Install Near North Rooms like an app. It works offline with the last schedule it loaded.</p><button class="btn blue" id="installBtn">Install</button>`
        : ios ? `<p>In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. It works offline with the last schedule it loaded.</p>`
        : `<p>In your browser's menu, choose <b>Install app</b> or <b>Add to Home screen</b>. It works offline with the last schedule it loaded.</p>`}
    </div>` : ""}

    <div class="card">
      <h3>Animations</h3>
      <div class="seg" id="motionSeg">
        <button data-motion="full" aria-pressed="${!document.documentElement.classList.contains("calm")}">On</button>
        <button data-motion="calm" aria-pressed="${document.documentElement.classList.contains("calm")}">Calm</button>
      </div>
      <p class="small">${localStorage.getItem("nnr.motion") ? "Saved on this device." : matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "This device asks for less motion, so animations start in Calm. Tap On to see the skyline, train, clouds and stars move."
        : "Calm turns off the moving skyline, train, clouds, stars and blinking lights."}</p>
    </div>

    <div class="card legend legend--card">${legendHTML()}</div>

    <div class="card">
      <h3>Step work</h3>
      <p>A plain-language guide to writing your 4th Step inventory, and a worksheet to fill in. Work it with your sponsor.</p>
      <ul class="linklist">
        <li><a href="resources/fourth-step-guide.html" target="_blank" rel="noopener">4th Step guide (read or print)</a></li>
        <li><a href="resources/fourth-step-worksheet.xlsx" download>4th Step worksheet (Excel / Google Sheets)</a></li>
      </ul>
      <p class="small">The worksheet saves to your own device. Nothing you write is sent anywhere.</p>
    </div>

    <div class="card">
      <h3>Reading</h3>
      <ul class="linklist">${LINKS.map(l => `<li><a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join("")}</ul>
    </div>

    <div class="card">
      <h3>Know of a meeting not on the list?</h3>
      <p>Lots of rooms in the neighborhood aren't on any list yet. Tell us about one in about a minute — no account needed — and a volunteer adds it to the map for everyone.</p>
      <button class="btn red" data-action="add" data-close>Tell us about it</button>
    </div>

    <div class="card" id="fbCard">${feedbackHTML()}</div>

    <div class="card">
      <h3>Privacy</h3>
      <p class="small">No accounts and no tracking of who you are. Your saved meetings, sobriety date and 10th Step entries stay on this phone and are never sent anywhere. We count visits without cookies or personal data, just to know how many people the app helps.</p>
      <p class="small">Meeting data: ${S.demo ? "<b>demo data for testing</b>" : `Chicago Area Service Office list${updated ? `, updated ${esc(updated)}` : ""}`}, plus meetings added by the community. Marijuana Anonymous meetings come from MA World Services' Meeting Finder (marijuana-anonymous.org). Near North Rooms is an independent volunteer project, not affiliated with Alcoholics Anonymous World Services, CASO or Marijuana Anonymous World Services.</p>
    </div>`;

  el.querySelector("#motionSeg").addEventListener("click", e => {
    const b = e.target.closest("[data-motion]"); if (!b) return;
    localStorage.setItem("nnr.motion", b.dataset.motion);
    sessionStorage.removeItem("nnr.intro");
    location.reload();
  });
  el.querySelector("#soberDate")?.addEventListener("change", e => {
    if (!e.target.value) return;
    localStorage.setItem("nnr.sober", e.target.value);
    el.querySelector("#soberCard").innerHTML = `<h3>Sobriety counter</h3>${soberHTML()}`;
    wireSober(el, S);
    toast("Saved on this phone only");
  });
  wireSober(el, S);
  el.querySelector("#tenthOpen").addEventListener("click", () => window.dispatchEvent(new CustomEvent("nnr:tenth")));
  const fb = el.querySelector("#fbCard"); fb._S = S; wireFeedback(fb, S);
  el.querySelector("#installBtn")?.addEventListener("click", async () => {
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    renderMenu(el, S);
  });
}

function wireSober(el, S) {
  el.querySelector("#soberClear")?.addEventListener("click", () => {
    localStorage.removeItem("nnr.sober");
    renderMenu(el, S);
  });
}
