// Moving graphics: a Chicago skyline whose windows twinkle, an L train that glides
// along the header, waves on the lake, and slowly floating Chicago stars.
// Everything is drawn here (no image files) and stays still for reduced motion.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    if (r() > (b.lm ? 0.42 : 0.28)) continue;
    const x = b.x + 3 + c * 5, y = G - 6 - k * 6;
    if (y < G - b.h + 6) continue;
    out.push([x, y]);
  }
  return out;
}

export function makeSkyline({ cls = "skyline", maxWindows = 220 } = {}) {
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
  const shapes = skylineShapes();
  html += shapes.map(b => `<path class="bldg${b.lm ? " bldg--lm" : ""}" d="${b.d}"/>`).join("");
  const hancock = shapes.find(b => b.hancock);
  if (hancock) html += `<path class="bldg-x" d="M436 22L460 40M460 22L436 40M437 40L461 58M461 40L437 58M438 58L462 76M462 58L438 76"/>`;
  let wins = [];
  for (const b of shapes) wins.push(...windowsFor(b, r));
  wins = wins.sort(() => r() - 0.5).slice(0, maxWindows);
  html += wins.map(([x, y]) => `<rect class="win" x="${x}" y="${y}" width="2" height="2.6" style="--t:${(3 + r() * 7).toFixed(2)}s;--dl:-${(r() * 10).toFixed(2)}s;--o:${(.45 + r() * .55).toFixed(2)}"/>`).join("");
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
  const group = L.layerGroup();
  let row = 0;
  for (let lat = 41.9250; lat > 41.8820; lat -= 0.0016, row++) {
    if (lat > 41.8907 && lat < 41.8924) continue;                 // Navy Pier
    const start = shoreLng(lat) + 0.0011;
    if (start > east - 0.001) continue;
    const pts = [];
    const phase = row * 1.7;
    for (let lng = start; lng <= east; lng += 0.00045) {
      pts.push([lat + Math.sin((lng * 2600) + phase) * 0.00012, lng]);
    }
    if (pts.length < 3) continue;
    L.polyline(pts, { className: `wave wave--${row % 3}`, weight: 1.4, interactive: false, smoothFactor: 0 }).addTo(group);
  }
  group.addTo(map);
  return group;
}
