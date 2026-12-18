// Moving graphics: a Chicago skyline whose windows twinkle, an L train that glides
// along the header, waves on the lake, and slowly floating Chicago stars.
// Everything is drawn here (no image files) and stays still for reduced motion.

import { chicagoNow } from "./time.js?v=63";

const reduce = document.documentElement.classList.contains("calm");   // device setting or the menu switch
let gradSeq = 0;
// Preview another time of day: add ?sky=HH:MM to the address (e.g. ?sky=19:30).
// The skyline shows a bright day by default. ?sky=HH:MM previews another time; ?sky=live follows the real clock.
const FORCE_MIN = (() => {
  const q = new URLSearchParams(location.search).get("sky");
  if (q === "live") return null;
  const m = q?.match(/^(\d{1,2}):(\d{2})$/);
  return m ? +m[1] * 60 + +m[2] : 21 * 60 + 30;   // a lit-up city at night by default
})();
const NS = "http://www.w3.org/2000/svg";

// Seeded random so the skyline looks the same on every visit.
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

// ── Skyline ──────────────────────────────────────────────────────────────
// Stylised, left to right: Water Tower, Tribune Tower, Wrigley Building, Trump Tower,
// Marina City, John Hancock Center, Aon Center, Willis Tower, Board of Trade.
const W = 1200, H = 80, G = 80;
function skylineShapes() {
  const s = [];
  const box = (x, w, h) => s.push({ d: `M${x} ${G}V${G - h}H${x + w}V${G}Z`, x, w, h });
  const r = rng(1871);
  // background fillers across the whole width
  for (let x = 0; x < W; ) { const w = 14 + r() * 26, h = 14 + r() * 26; box(x, w, h); x += w + 2 + r() * 6; }
  // Water Tower (castle)
  s.push({ d: `M60 ${G}V52h6v-6h4v-8h4v8h4v6h6V${G}Z`, x: 60, w: 24, h: 28, lm: true });
  // Tribune Tower: gothic crown
  s.push({ d: `M130 ${G}V40h4l2-6 2 6h4l2-8 2 8h4l2-6 2 6h4V${G}Z`, x: 130, w: 26, h: 40, lm: true });
  // Wrigley Building + clock tower
  s.push({ d: `M176 ${G}V52h14V30l4-6 4 6v22h14V${G}Z`, x: 176, w: 36, h: 50, lm: true });
  // Trump Tower: setbacks and spire
  s.push({ d: `M286 ${G}V30h4V22h4V14h4V4h1V14h4v8h4v8h4V${G}Z`, x: 286, w: 24, h: 66, lm: true });
  // Marina City corncobs
  for (const x of [336, 358]) s.push({ d: `M${x} ${G}V40q9-8 18 0V${G}Z`, x, w: 18, h: 40, corn: true, lm: true });
  // John Hancock Center: tapered with X bracing and two antennas
  s.push({ d: `M430 ${G}L436 16H460L466 ${G}Z M441 16V2h1.5v14 M454 16V2h1.5v14`, x: 430, w: 36, h: 64, lm: true, hancock: true });
  // Aon Center
  box(560, 28, 62); s[s.length - 1].lm = true;
  // Willis Tower: stepped tubes + antennas
  s.push({ d: `M700 ${G}V34h8V22h8V12h12v10h8v12h8V${G}Z M716 12V0h1.5v12 M726 12V0h1.5v12`, x: 700, w: 44, h: 68, lm: true });
  // Chicago Board of Trade: pyramid roof
  s.push({ d: `M820 ${G}V40h8l8-12 8 12h8V${G}Z M836 28v-6h1v6`, x: 820, w: 32, h: 52, lm: true });
  // a few more mid-rises to the east
  for (const [x, w, h] of [[880, 22, 46], [906, 18, 38], [930, 26, 54], [962, 20, 34], [1010, 24, 48], [1040, 16, 30], [1090, 28, 44], [1130, 20, 36]]) box(x, w, h);
  return s;
}

function windowsFor(b, r) {
  const out = [];
  const cols = Math.max(1, Math.floor((b.w - 4) / 5)), rows = Math.max(1, Math.floor((b.h - 8) / 6));
  for (let c = 0; c < cols; c++) for (let k = 0; k < rows; k++) {
    if (r() > (b.lm ? 0.86 : 0.7)) continue;          // most windows lit
    const x = b.x + 3 + c * 5, y = G - 6 - k * 6;
    if (y < G - b.h + 6) continue;
    out.push([x, y]);
  }
  return out;
}

export function makeSkyline({ cls = "skyline", maxWindows = 420 } = {}) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMax slice");
  svg.setAttribute("class", cls);
  svg.setAttribute("aria-hidden", "true");
  const r = rng(60611);
  let html = "";
  // a few stars in the sky above the city
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y = 3 + r() * 30, rr = .6 + r() * .8;
    html += `<circle class="sky-star" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(2)}" style="--t:${(2 + r() * 4).toFixed(2)}s;--dl:-${(r() * 6).toFixed(2)}s"/>`;
  }
  // City glow on the horizon and two deco searchlights sweeping behind the buildings
  html += `<defs><linearGradient id="haze${gradSeq + 1}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a3c" stop-opacity="0"/><stop offset="1" stop-color="#ffb347" stop-opacity=".38"/></linearGradient>
    <linearGradient id="beam${gradSeq + 1}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3cf" stop-opacity=".35"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></linearGradient></defs>
    <rect class="haze" x="0" y="${G - 40}" width="${W}" height="40" fill="url(#haze${gradSeq + 1})"/>
    <path class="beam beam--a" d="M300 ${G} L270 0 L330 0 Z" fill="url(#beam${gradSeq + 1})"/>
    <path class="beam beam--b" d="M760 ${G} L730 0 L790 0 Z" fill="url(#beam${gradSeq + 1})"/>`;
  const shapes = skylineShapes();
  // Volume: each building is lit from one side and shaded on the other, with a darker base.
  const gid = `bg${++gradSeq}`;
  html += `<defs>
    <linearGradient id="${gid}a" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#0c0906"/><stop offset=".62" stop-color="#1d170e"/><stop offset=".64" stop-color="#2c2314"/><stop offset="1" stop-color="#3a2e1a"/></linearGradient>
    <linearGradient id="${gid}b" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#120e08"/><stop offset=".55" stop-color="#2a2114"/><stop offset=".57" stop-color="#3b2f1b"/><stop offset="1" stop-color="#57452a"/></linearGradient>
    <linearGradient id="${gid}h" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
  </defs>`;
  html += shapes.map(b => `<path class="bldg${b.lm ? " bldg--lm" : ""}" d="${b.d}" fill="url(#${gid}${b.lm ? "b" : "a"})"/>`).join("");
  html += `<rect x="0" y="${G - 22}" width="${W}" height="22" fill="url(#${gid}h)" pointer-events="none"/>`;
  // Sunlight sweeping across the glass: a bright band clipped to the buildings' shapes.
  html += `<defs><clipPath id="${gid}c">${shapes.map(b => `<path d="${b.d}"/>`).join("")}</clipPath>
    <linearGradient id="${gid}s" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff6d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <g clip-path="url(#${gid}c)"><rect class="glass-sweep" x="-180" y="0" width="160" height="${H}" fill="url(#${gid}s)"/>
    <rect class="glass-sweep glass-sweep--2" x="-180" y="0" width="90" height="${H}" fill="url(#${gid}s)"/>
    <rect class="glass-sweep glass-sweep--3" x="-180" y="0" width="120" height="${H}" fill="url(#${gid}s)"/></g>`;
  // Sun flares: four-point glints flashing off rooftops and antennas.
  const tops = shapes.filter(b => b.lm).map(b => [b.x + b.w / 2, G - b.h + 2]);
  for (let i = 0; i < 18; i++) {
    const [x, y] = i < tops.length ? tops[i] : [r() * W, G - 10 - r() * 30];
    const sz = 3 + r() * 4;
    html += `<path class="flare" d="M${x} ${y - sz}L${x + sz * .22} ${y}L${x} ${y + sz}L${x - sz * .22} ${y}Z M${x - sz} ${y}L${x} ${y + sz * .22}L${x + sz} ${y}L${x} ${y - sz * .22}Z" style="--t:${(2.5 + r() * 4).toFixed(2)}s;--dl:-${(r() * 6).toFixed(2)}s"/>`;
  }
  const hancock = shapes.find(b => b.hancock);
  if (hancock) html += `<path class="bldg-x" d="M436 22L460 40M460 22L436 40M437 40L461 58M461 40L437 58M438 58L462 76M462 58L438 76"/>`;
  let wins = [];
  for (const b of shapes) wins.push(...windowsFor(b, r));
  wins = wins.sort(() => r() - 0.5).slice(0, maxWindows);
  // Most windows glow steadily (cheap); about one in eight twinkles. Warm gold with some cool white.
  const WIN = ["#ffd98a", "#ffe7a8", "#f6c76a", "#fff4d6", "#cfe6ff"];
  html += wins.map(([x, y]) => {
    const tw = r() < 0.12;
    return `<rect class="win${tw ? " tw" : ""}" x="${x}" y="${y}" width="2" height="2.6" fill="${WIN[Math.floor(r() * WIN.length)]}" style="--o:${(.6 + r() * .4).toFixed(2)}${tw ? `;--t:${(3 + r() * 7).toFixed(2)}s;--dl:-${(r() * 10).toFixed(2)}s` : ""}"/>`;
  }).join("");
  // Rooftop glows on the landmarks
  html += shapes.filter(b => b.lm).map(b => `<ellipse class="crown" cx="${b.x + b.w / 2}" cy="${G - b.h + 1}" rx="${b.w * .7}" ry="5"/>`).join("");
  // antenna beacons
  html += `<circle class="beacon" cx="441.7" cy="2.5" r="1.4"/><circle class="beacon" cx="454.7" cy="2.5" r="1.4" style="animation-delay:-.7s"/>
           <circle class="beacon" cx="716.7" cy="1" r="1.4" style="animation-delay:-.3s"/><circle class="beacon" cx="726.7" cy="1" r="1.4" style="animation-delay:-1.1s"/>`;
  svg.innerHTML = html;
  return svg;
}

// ── L train ──────────────────────────────────────────────────────────────
export function makeTrain(cls = "train") {
  const el = document.createElement("div");
  el.className = cls;
  el.setAttribute("aria-hidden", "true");
  const car = x => `<g transform="translate(${x} 0)"><rect x="0" y="2" width="30" height="10" rx="2" class="car"/>
    <rect x="3" y="4.5" width="24" height="3" class="car-win"/><circle cx="6" cy="13" r="1.4" class="wheel"/><circle cx="24" cy="13" r="1.4" class="wheel"/></g>`;
  el.innerHTML = `<svg viewBox="0 0 100 16" width="100" height="16">
    ${car(0)}${car(32)}${car(64)}
    <rect x="93" y="6" width="2" height="2" class="headlight"/><path d="M95 7 L100 4 L100 10 Z" class="beam"/>
  </svg>`;
  return el;
}

// ── Floating stars (canvas) ──────────────────────────────────────────────
function starPath(ctx, x, y, R, rot) {
  ctx.beginPath();
  for (let k = 0; k < 12; k++) {
    const a = rot + k * Math.PI / 6, rr = k % 2 ? R * .5 : R;
    ctx.lineTo(x + rr * Math.sin(a), y - rr * Math.cos(a));
  }
  ctx.closePath();
}

/** Fills `host` (position:relative/absolute/fixed) with drifting six-pointed stars. Returns stop(). */
export function floatingStars(host, { count = 40, colors = ["#d9b36c", "#f4ead4", "#e0303f"], maxSize = 7, speed = 1 } = {}) {
  const cv = document.createElement("canvas");
  cv.className = "stars-canvas";
  cv.setAttribute("aria-hidden", "true");
  host.prepend(cv);
  const ctx = cv.getContext("2d");
  const r = rng(1833);
  let w = 0, h = 0, raf = 0, last = performance.now();
  const dpr = Math.min(2, devicePixelRatio || 1);
  let stars = [];
  const size = () => {
    const wasEmpty = !w || !h;
    w = host.clientWidth; h = host.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (wasEmpty && w && h) for (const st of stars) { st.x = Math.random() * w; st.y = Math.random() * h; }   // first real size: spread them out
  };
  size();
  stars = Array.from({ length: count }, () => ({
    x: r() * w, y: r() * h, s: 1.2 + r() * (maxSize - 1.2), vy: -(4 + r() * 10) * speed, vx: (r() - .5) * 4 * speed,
    rot: r() * Math.PI, vr: (r() - .5) * .4, c: colors[Math.floor(r() * colors.length)], a: .15 + r() * .55, ph: r() * 6,
  }));
  const draw = (t) => {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    for (const st of stars) {
      st.y += st.vy * dt; st.x += st.vx * dt; st.rot += st.vr * dt;
      if (st.y < -10) { st.y = h + 10; st.x = Math.random() * w; }
      if (st.x < -10) st.x = w + 10; else if (st.x > w + 10) st.x = -10;
      ctx.globalAlpha = st.a * (.65 + .35 * Math.sin(t / 900 + st.ph));
      ctx.fillStyle = st.c;
      starPath(ctx, st.x, st.y, st.s, st.rot);
      ctx.fill();
    }
    if (!reduce) raf = requestAnimationFrame(draw);
  };
  const ro = new ResizeObserver(size); ro.observe(host);
  raf = requestAnimationFrame(draw);
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduce) { last = performance.now(); raf = requestAnimationFrame(draw); } };
  document.addEventListener("visibilitychange", vis);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", vis); cv.remove(); };
}

// ── Lake waves on the map ────────────────────────────────────────────────
// Approximate shoreline (lat, lng) from Fullerton down to Madison.
const SHORE = [
  [41.9265, -87.6292], [41.9200, -87.6268], [41.9150, -87.6256], [41.9110, -87.6247], [41.9050, -87.6240],
  [41.9010, -87.6230], [41.8990, -87.6203], [41.8965, -87.6162], [41.8930, -87.6128], [41.8900, -87.6122],
  [41.8880, -87.6132], [41.8860, -87.6148], [41.8840, -87.6162], [41.8805, -87.6170],
];
function shoreLng(lat) {
  for (let i = 0; i < SHORE.length - 1; i++) {
    const [a, la] = SHORE[i], [b, lb] = SHORE[i + 1];
    if (lat <= a && lat >= b) return la + (lb - la) * (a - lat) / (a - b);
  }
  return SHORE[SHORE.length - 1][1];
}

export function addLakeWaves(map, L, east = -87.6080) {
  // Short, scattered swells rather than full rows, kept a little offshore, so the water reads as
  // moving lake and never as a block with straight edges.
  const group = L.layerGroup();
  const r = rng(7171);
  let row = 0;
  for (let lat = 41.9235; lat > 41.8835; lat -= 0.0021, row++) {
    if (lat > 41.8895 && lat < 41.8935) continue;                 // Navy Pier
    const shore = shoreLng(lat) + 0.0024, edge = east - 0.0012;
    let lng = shore + r() * 0.004;
    while (lng < edge - 0.002) {
      const len = 0.0025 + r() * 0.0045;
      const end = Math.min(lng + len, edge), phase = r() * 6.3, jitter = (r() - .5) * 0.0006;
      const pts = [];
      for (let x = lng; x <= end; x += 0.00045) pts.push([lat + jitter + Math.sin(x * 2600 + phase) * 0.00011, x]);
      if (pts.length >= 3) L.polyline(pts, { className: `wave wave--${(row + pts.length) % 3}`, weight: 1.3, interactive: false, smoothFactor: 0 }).addTo(group);
      lng = end + 0.002 + r() * 0.005;
    }
  }
  group.addTo(map);
  return group;
}


// ── Living sky: colours, sun/moon and drifting clouds that follow the time in Chicago ──
const KEYS = [   // minute of day → sky top, sky bottom, cloud light, cloud shade
  [0,    "#04060d", "#121a2e", "#3a4460", "#0b0f1c"],
  [330,  "#0a0d1e", "#2b2442", "#55506e", "#1a1728"],
  [390,  "#2d2a52", "#f2925f", "#ffc79a", "#6c4d68"],
  [470,  "#4f8fc4", "#f6d7a8", "#fff3e0", "#9aa7bd"],
  [720,  "#3f86c6", "#a9d6ee", "#ffffff", "#b8c6d6"],
  [1010, "#4a86bd", "#d9c79c", "#fff4df", "#a9a7b3"],
  [1095, "#3a2f5a", "#f07b45", "#ffb27a", "#6a3c4a"],
  [1150, "#1c1838", "#a8476a", "#c9708a", "#2c1f36"],
  [1230, "#070a16", "#1b2035", "#404a66", "#0d1120"],
  [1440, "#04060d", "#121a2e", "#3a4460", "#0b0f1c"],
];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`; };
function palette(min) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= min) i++;
  const [m0, ...a] = KEYS[i], [m1, ...b] = KEYS[i + 1], t = (min - m0) / (m1 - m0);
  return a.map((c, k) => mix(c, b[k], t));
}
export function daypart(min) {
  if (min < 330 || min >= 1230) return "night";
  if (min < 470) return "dawn";
  if (min < 1095) return "day";
  return "dusk";
}

function cloudSprite(w, h, light, shade, r) {
  // Padding around the cloud so the soft blur never gets cut off into a square edge.
  const blur = Math.max(1.5, h / 22), pad = Math.ceil(blur * 3);
  const c = document.createElement("canvas"); c.width = w + pad * 2; c.height = h + pad * 2;
  const g = c.getContext("2d");
  g.translate(pad, pad);
  g.filter = `blur(${blur}px)`;     // soft, cottony edges
  const puffs = 10 + Math.floor(r() * 8);
  for (let k = 0; k < puffs; k++) {
    const px = w * (.15 + .7 * (k / (puffs - 1))) + (r() - .5) * w * .08;
    const pr = h * (.28 + r() * .26);
    const py = h * .62 - pr * (.3 + r() * .5);
    const grad = g.createRadialGradient(px - pr * .25, py - pr * .35, pr * .1, px, py, pr);
    grad.addColorStop(0, light); grad.addColorStop(.6, mix2(light, shade, .45)); grad.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = .55 + r() * .3;
    g.fillStyle = grad; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
  }
  return c;
}
function mix2(a, b, t) {   // mix two rgb()/hex colours
  const p = c => c.startsWith("#") ? hex(c) : c.match(/\d+/g).map(Number);
  const x = p(a), y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
}

/** Paints a moving sky into `host` (behind its other children). Returns stop(). */
export function livingSky(host, { clouds = 7, cloudScale = 1, minute = null } = {}) {
  const cv = document.createElement("canvas");
  cv.className = "sky-canvas";
  cv.setAttribute("aria-hidden", "true");
  host.prepend(cv);
  const ctx = cv.getContext("2d");
  const dpr = Math.min(2, devicePixelRatio || 1);
  const r = rng(77);
  let w = 0, h = 0, raf = 0, last = performance.now(), pal = null, palMin = -99, sprites = [];
  const cl = Array.from({ length: clouds }, (_, i) => ({ x: r(), y: .08 + r() * .5, s: .6 + r() * .8, v: .004 + r() * .01, seed: i }));
  const size = () => { w = host.clientWidth; h = host.clientHeight; cv.width = Math.max(1, w * dpr); cv.height = Math.max(1, h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); sprites = []; };
  size();
  // With reduced motion the sky is painted once (no animation loop), so repaint it whenever it resizes.
  const ro = new ResizeObserver(() => { size(); if (reduce) requestAnimationFrame(draw); }); ro.observe(host);

  const draw = t => {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    const now = chicagoNow();
    const min = minute != null ? minute : FORCE_MIN != null ? FORCE_MIN : now.min + now.sec / 60;
    if (Math.abs(min - palMin) > 2 || !pal) {          // refresh colours every couple of minutes
      pal = palette(min); palMin = min; sprites = [];
      host.dataset.daypart = daypart(min);
    }
    const [top, bottom, light, shade] = pal;
    if (!sprites.length && w && h) {
      const rr = rng(3);
      sprites = cl.map(c => cloudSprite(Math.round(220 * c.s * cloudScale), Math.round(90 * c.s * cloudScale), light, shade, rr));
    }
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    // Sun by day, moon by night, travelling in an arc across the sky.
    const day = min >= 390 && min <= 1110;
    const f = day ? (min - 390) / 720 : ((min >= 1110 ? min - 1110 : min + 330) / 720);
    const bx = w * (.06 + .88 * f), by = h * (.95 - .75 * Math.sin(Math.PI * f));
    const body = day ? 1 : .9;
    const R = Math.max(6, Math.min(26, h * .16));
    const glow = ctx.createRadialGradient(bx, by, R * .2, bx, by, R * (day ? 6 : 4));
    glow.addColorStop(0, day ? "rgba(255,236,190,.85)" : "rgba(220,225,255,.35)");
    glow.addColorStop(1, "rgba(255,236,190,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(bx, by, R * (day ? 6 : 4), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = body; ctx.fillStyle = day ? "#fff4d6" : "#e9ecf5";
    ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.fill();
    if (!day) { ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.beginPath(); ctx.arc(bx - R * .3, by - R * .2, R * .28, 0, 7); ctx.arc(bx + R * .35, by + R * .25, R * .18, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;

    // Drifting clouds, lit by the current sky.
    cl.forEach((c, i) => {
      const sp = sprites[i]; if (!sp) return;
      c.x += c.v * dt * (reduce ? 0 : 1);
      const span = w + sp.width;
      const x = ((c.x * span) % span) - sp.width, y = c.y * h - sp.height / 2;
      ctx.globalAlpha = day ? .95 : .7;
      ctx.drawImage(sp, x, y);
    });
    ctx.globalAlpha = 1;
    if (!reduce) raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(draw); } };
  document.addEventListener("visibilitychange", vis);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", vis); cv.remove(); };
}

// ── Planes on approach, with blinking navigation lights ─────────────────
export function makePlanes(cls = "planes") {
  const el = document.createElement("div");
  el.className = cls;
  el.setAttribute("aria-hidden", "true");
  const plane = `<svg viewBox="0 0 48 16" width="48" height="16">
      <path class="pl-body" d="M2 8.6c0-.9 1-1.6 2.4-1.6h30l6.8-4.6h2.6l-3.4 4.6h3.2c1.6 0 3 .7 3 1.6s-1.4 1.4-3 1.4H4.4C3 10 2 9.5 2 8.6z"/>
      <path class="pl-wing" d="M18 9.2l9.5 5.6h3l-4.8-5.6z"/>
      <path class="pl-wing" d="M20 7.2l6-4.2h2.4l-2.8 4.2z" opacity=".7"/>
      <circle class="pl-red" cx="28.5" cy="14.2" r="1"/><circle class="pl-strobe" cx="44.6" cy="3" r="1"/>
    </svg>`;
  el.innerHTML = `<i class="plane plane--a">${plane}</i><i class="plane plane--b">${plane}</i>`;
  return el;
}


// ── Map decorations: lake glow, landmarks, neighbourhood names ───────────
export function addLakeGlow(map, L, east) {
  // Kept well off the shore (and clear of Navy Pier's base and the water plant) so it only lights open water.
  const poly = [
    [41.9270, east + 0.01], [41.9265, -87.6255], [41.9150, -87.6222], [41.9050, -87.6203], [41.8990, -87.6160],
    [41.8988, -87.6032], [41.8882, -87.6032], [41.8882, -87.6128], [41.8800, -87.6142], [41.8800, east + 0.01],
  ];
  L.polygon(poly, { stroke: false, fillColor: "#3fb6c9", fillOpacity: 1, className: "lake-glow", interactive: false }).addTo(map);
  L.polygon(poly, { stroke: false, fillColor: "#f1d08f", fillOpacity: 1, className: "lake-glint", interactive: false }).addTo(map);
}

const LANDMARKS = [
  { name: "Navy Pier", lat: 41.8917, lng: -87.6051, icon: "wheel" },
  { name: "Water Tower", lat: 41.8972, lng: -87.6245, icon: "tower" },
  { name: "Hancock", lat: 41.8988, lng: -87.6229, icon: "hancock", dx: 14 },
  { name: "Wrigley Bldg", lat: 41.8892, lng: -87.6247, icon: "clock" },
  { name: "Merchandise Mart", lat: 41.8885, lng: -87.6354, icon: "mart" },
  { name: "Lincoln Park Zoo", lat: 41.9211, lng: -87.6340, icon: "tree" },
];
const LM_SVG = {
  wheel: `<g class="lm-wheel"><circle cx="12" cy="11" r="8"/>${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<path d="M12 11L${(12 + 8 * Math.cos(a)).toFixed(1)} ${(11 + 8 * Math.sin(a)).toFixed(1)}"/><circle class="lm-car" cx="${(12 + 8 * Math.cos(a)).toFixed(1)}" cy="${(11 + 8 * Math.sin(a)).toFixed(1)}" r="1.3"/>`; }).join("")}</g><path d="M8 23l4-12 4 12"/>`,
  tower: `<path d="M9 23V12l1-2V6l2-3 2 3v4l1 2v11zM7 23h10M12 3V1"/>`,
  hancock: `<path d="M8 23L9.5 5h5L16 23zM10.5 5V1M13.5 5V1M9 9l6 4M15 9l-6 4M8.7 14l6.6 4M15.3 14l-6.6 4"/>`,
  clock: `<path d="M5 23V13h4V7l3-3 3 3v6h4v10zM12 11v0"/><circle cx="12" cy="10" r="1.6"/>`,
  mart: `<path d="M3 23V9h18v14M3 13h18M3 17h18M7 9V6h10v3"/>`,
  tree: `<path d="M12 23v-6M12 17c-4 0-6-2.5-6-5.5S8.5 6 12 3c3.5 3 6 5.5 6 8.5S16 17 12 17z"/>`,
};
export function addLandmarks(map, L) {
  for (const l of LANDMARKS) {
    const html = `<div class="lm"><svg viewBox="0 0 24 24" aria-hidden="true">${LM_SVG[l.icon]}</svg><span>${l.name}</span></div>`;
    L.marker([l.lat, l.lng], { icon: L.divIcon({ className: "lm-icon", html, iconSize: [24, 24], iconAnchor: [12, 22] }), interactive: false, keyboard: false, zIndexOffset: -500 }).addTo(map);
  }
}

const HOODS = [
  ["Lincoln Park", 41.9225, -87.6455], ["Old Town", 41.9110, -87.6380], ["Gold Coast", 41.9045, -87.6290],
  ["Streeterville", 41.8935, -87.6185], ["River North", 41.8920, -87.6335], ["Goose Island", 41.9035, -87.6555],
  ["West Town", 41.8960, -87.6700], ["Wicker Park", 41.9095, -87.6745], ["Fulton Market", 41.8868, -87.6505],
  ["West Loop", 41.8830, -87.6600], ["The Loop", 41.8830, -87.6295], ["Lake Michigan", 41.9080, -87.6120],
];
export function addNeighborhoods(map, L) {
  const layer = L.layerGroup().addTo(map);
  for (const [name, lat, lng] of HOODS) {
    L.marker([lat, lng], { icon: L.divIcon({ className: `hood${name === "Lake Michigan" ? " hood--lake" : ""}`, html: `<span>${name}</span>`, iconSize: [160, 20], iconAnchor: [80, 10] }), interactive: false, keyboard: false, zIndexOffset: -1000 }).addTo(layer);
  }
  const fit = () => { const z = map.getZoom(); map.getContainer().classList.toggle("hoods-off", z >= 16.5); };
  map.on("zoomend", fit); fit();
}

// ── Traffic: headlights and taillights moving along the main streets ─────
const TN = 41.9254, TS = 41.8820, TW = -87.6775;   // area edges for the street lines
const STREETS = [
  // north–south
  [[TS, -87.6245], [41.9002, -87.6245]],                       // Michigan Ave
  [[TS, -87.6278], [41.9045, -87.6278]],                       // State St
  [[TS, -87.6313], [41.9110, -87.6318], [TN, -87.6400]],        // Clark St
  [[TS, -87.6326], [41.9105, -87.6326]],                       // LaSalle
  [[TS, -87.6340], [41.9105, -87.6340]],                       // Wells
  [[TS, -87.6365], [41.9040, -87.6365]],                       // Orleans
  [[TS, -87.6477], [TN, -87.6477]],                             // Halsted
  [[41.8925, -87.6430], [TN, -87.6430]],                       // Larrabee
  [[TS, -87.6667], [TN, -87.6667]],                             // Ashland
  [[TS, -87.6765], [TN, -87.6765]],                             // Damen
  // east–west
  [[TS, TW], [TS, -87.6245]],                                    // Madison
  [[41.8846, TW], [41.8846, -87.6200]],                        // Randolph
  [[41.8892, TW], [41.8892, -87.6200]],                        // Kinzie
  [[41.8917, TW], [41.8917, -87.6180]],                        // Grand
  [[41.8927, TW], [41.8927, -87.6140]],                        // Ohio
  [[41.8966, TW], [41.8966, -87.6215]],                        // Chicago Ave
  [[41.9036, TW], [41.9036, -87.6260]],                        // Division
  [[41.9107, TW], [41.9107, -87.6290]],                        // North Ave
  [[41.9180, TW], [41.9180, -87.6385]],                        // Armitage
  [[TN, TW], [TN, -87.6340]],                                    // Fullerton
  [[41.8855, -87.6448], [41.9105, -87.6772]],                 // Milwaukee Ave
];
export function addTraffic(map, L) {
  const group = L.layerGroup();
  STREETS.forEach((pts, i) => {
    const ns = Math.abs(pts[0][1] - pts[pts.length - 1][1]) < Math.abs(pts[0][0] - pts[pts.length - 1][0]);
    const off = ns ? [0, 0.00006] : [0.00005, 0];
    const fwd = pts.map(([a, b]) => [a + off[0], b + off[1]]);
    const back = pts.slice().reverse().map(([a, b]) => [a - off[0], b - off[1]]);
    L.polyline(fwd, { className: `traffic traffic--head t${i % 4}`, weight: 2.6, interactive: false, smoothFactor: 0 }).addTo(group);
    L.polyline(back, { className: `traffic traffic--tail t${(i + 2) % 4}`, weight: 2.6, interactive: false, smoothFactor: 0 }).addTo(group);
  });
  // Lake Shore Drive, just inland of the shore
  const lsd = SHORE.map(([a, b]) => [a, b - 0.0012]);
  L.polyline(lsd, { className: "traffic traffic--head t1", weight: 3, interactive: false }).addTo(group);
  L.polyline(lsd.slice().reverse().map(([a, b]) => [a, b - 0.0001]), { className: "traffic traffic--tail t3", weight: 3, interactive: false }).addTo(group);
  group.addTo(map);
  const fit = () => map.getContainer().classList.toggle("traffic-off", map.getZoom() < 13.25);
  map.on("zoomend", fit); fit();
}

// ── Lake sparkles: glints of sunlight twinkling on the water ─────────────
export function addLakeSparkles(map, L, east, count = 45) {
  const r = rng(4242);
  for (let i = 0; i < count; i++) {
    const lat = TS + 0.0008 + r() * (TN - TS - 0.001);
    const minLng = shoreLng(lat) + 0.0016;
    if (minLng >= east) continue;
    if (lat > 41.8895 && lat < 41.8975 && r() < .8) continue;   // fewer over Navy Pier / the water plant
    const lng = minLng + r() * (east - minLng);
    const size = 4 + Math.round(r() * 5);
    L.marker([lat, lng], {
      icon: L.divIcon({ className: "sparkle-icon", html: `<i class="sparkle" style="--s:${size}px;--t:${(2.2 + r() * 3.5).toFixed(2)}s;--dl:-${(r() * 6).toFixed(2)}s"></i>`, iconSize: [size, size] }),
      interactive: false, keyboard: false, zIndexOffset: -900,
    }).addTo(map);
  }
}
