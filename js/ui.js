// Small shared UI helpers: panels, toast, escaping.

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let openId = null, opener = null;
const scrim = () => document.getElementById("scrim");

export function openPanel(id, from) {
  if (openId && openId !== id) closePanel(true);
  const el = document.getElementById(id);
  el.hidden = false; el.classList.remove("closing");
  scrim().hidden = false;
  openId = id; opener = from || document.activeElement;
  if (from) from.setAttribute("aria-expanded", "true");
  // Focus the panel itself (not its first field) so phones don't pop up a keyboard or date picker.
  el.tabIndex = -1;
  requestAnimationFrame(() => el.focus({ preventScroll: true }));
}

export function closePanel(instant = false) {
  if (!openId) return;
  const el = document.getElementById(openId);
  const done = () => { el.hidden = true; el.classList.remove("closing"); };
  scrim().hidden = true;
  if (opener?.setAttribute) opener.setAttribute("aria-expanded", "false");
  if (instant || matchMedia("(prefers-reduced-motion: reduce)").matches) done();
  else { el.classList.add("closing"); setTimeout(done, 280); }
  opener?.focus?.({ preventScroll: true });
  openId = null;
}

export function wireCloseButtons() {
  document.addEventListener("click", e => { if (e.target.closest("[data-close]")) closePanel(); });
  scrim().addEventListener("click", () => closePanel());
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
}

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}
