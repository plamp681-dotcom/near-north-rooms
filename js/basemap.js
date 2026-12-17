// The map itself, drawn from vector data (OpenFreeMap, free, no key) so every road, park and body of water
// can be coloured and sized to match the app: deep blue water, green parks, warm streets and
// slim muted-gold highways. Falls back to OpenStreetMap picture tiles if WebGL or the style isn't available.

const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";

const C = {
  // midnight navy land, bright blue water, green parks, gold highways
  bg: "#0a1120", resid: "#0c1426", water: "#13477a", waterway: "#1d5f99", park: "#16402c", wood: "#174532",
  building: "#131d33", bOutline: "#1d2a45", path: "#1a2640", minor: "#25324f",
  majCase: "#18223a", majIn: "#5a6584", mwCase: "#18223a", mwIn: "#b8964f", rail: "#3a4560",
  label: "#ece3cc", labelDim: "#a9b0c2", halo: "#070c18", waterLabel: "#8fd0f0",
};

/** Multiply the widths in a MapLibre width value (number or zoom-interpolate expression). */
function scaleWidth(v, f) {
  if (typeof v === "number") return v * f;
  if (Array.isArray(v) && v[0] === "interpolate") {
    const out = v.slice();
    for (let i = 4; i < out.length; i += 2) if (typeof out[i] === "number") out[i] = out[i] * f;
    return out;
  }
  return v;
}

function recolor(style) {
  for (const l of style.layers) {
    const id = l.id, p = (l.paint = l.paint || {});
    const set = (k, v) => { p[k] = v; };
    if (l.type === "background") set("background-color", C.bg);
    else if (id === "water" || (l.type === "fill" && /water/.test(id))) set("fill-color", C.water);
    else if (/waterway/.test(id) && l.type === "line") set("line-color", C.waterway);
    else if (l.type === "fill" && /park|grass|garden|recreation|cemetery|pitch/.test(id)) set("fill-color", C.park);
    else if (l.type === "fill" && /wood|forest/.test(id)) set("fill-color", C.wood);
    else if (l.type === "fill" && /residential|landuse/.test(id)) set("fill-color", C.resid);
    else if (l.type === "fill" && /building/.test(id)) { set("fill-color", C.building); set("fill-outline-color", C.bOutline); }
    else if (l.type === "line" && /motorway/.test(id)) {
      // Highways: muted gold and about half as thick, so they read as major roads without shouting.
      const casing = /casing/.test(id);
      set("line-color", casing ? C.mwCase : /subtle/.test(id) ? C.majCase : C.mwIn);
      if (p["line-width"] != null) set("line-width", scaleWidth(p["line-width"], casing ? 0.45 : 0.5));
    }
    else if (l.type === "line" && /major|trunk|primary|secondary|tertiary/.test(id)) {
      const casing = /casing/.test(id);
      set("line-color", casing ? C.majCase : /subtle/.test(id) ? C.majCase : C.majIn);
      if (p["line-width"] != null) set("line-width", scaleWidth(p["line-width"], 0.75));
    }
    else if (l.type === "line" && /minor|service|street/.test(id)) set("line-color", C.minor);
    else if (l.type === "line" && /path|track|pedestrian|footway/.test(id)) set("line-color", C.path);
    else if (l.type === "line" && /rail/.test(id)) set("line-color", C.rail);
    else if (l.type === "fill" && /pier/.test(id)) set("fill-color", C.building);
    else if (l.type === "line" && /pier/.test(id)) { set("line-color", C.path); set("line-opacity", .6); }
    else if (l.type === "symbol") {
      // The app draws its own gold neighborhood names, so the map's place names would only double up.
      if (/^place_|oneway/.test(id)) { (l.layout = l.layout || {}).visibility = "none"; continue; }
      // Street names only once zoomed in, so the overview isn't a pile of overlapping words.
      if (/^highway_name/.test(id)) l.minzoom = Math.max(l.minzoom || 0, 14.6);
      if (/water/.test(id)) { set("text-color", C.waterLabel); set("text-halo-color", C.halo); }
      else if (/highway|road|street/.test(id)) { set("text-color", C.labelDim); set("text-halo-color", C.halo); set("text-halo-width", 1.2); }
      else { set("text-color", C.label); set("text-halo-color", C.halo); set("text-halo-width", 1.2); }
    }
  }
  return style;
}

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch { return false; }
}

/** Adds the vector basemap; resolves false (so the caller can use picture tiles) if it can't. */
export async function addBasemap(map, L) {
  if (!window.maplibregl || !L.maplibreGL || !webglOK()) return false;
  try {
    const r = await fetch(STYLE_URL);
    if (!r.ok) return false;
    const style = recolor(await r.json());
    const layer = L.maplibreGL({
      style, interactive: false,
      attribution: '&copy; <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }).addTo(map);
    if (!document.documentElement.classList.contains("calm")) {
      const gl = layer.getMaplibreMap();
      gl.once("load", () => addTraffic(gl));
    }
    return true;
  } catch (e) {
    console.warn("Vector map unavailable, using picture tiles.", e);
    return false;
  }
}


// ── Traffic: moving headlights / taillights drawn on the real main roads ──
// MapLibre can't offset a dash pattern, so we step through a sequence of patterns (the
// standard "animated line" technique) at a modest frame rate to keep it light on laptops.
const STEPS = [
  [0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0],
  [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5],
];
function addTraffic(gl) {
  const src = Object.keys(gl.getStyle().sources).find(k => gl.getStyle().sources[k].type === "vector");
  if (!src) return;
  const before = gl.getStyle().layers.find(l => l.type === "symbol")?.id;
  // Only the expressways and Lake Shore Drive: on every street it looked like confetti.
  const roads = ["match", ["get", "class"], ["motorway", "trunk"], true, false];
  const base = { type: "line", source: src, "source-layer": "transportation", filter: roads, minzoom: 12,
    layout: { "line-cap": "round", "line-join": "round" } };
  gl.addLayer({ ...base, id: "nnr-traffic-head", paint: { "line-color": "#fff2c8", "line-opacity": .8,
    "line-width": ["interpolate", ["linear"], ["zoom"], 12, .8, 16, 2.2], "line-dasharray": STEPS[0] } }, before);
  gl.addLayer({ ...base, id: "nnr-traffic-tail", paint: { "line-color": "#ff4a4a", "line-opacity": .75,
    "line-width": ["interpolate", ["linear"], ["zoom"], 12, .8, 16, 2.2], "line-dasharray": STEPS[7] } }, before);
  let i = 0, last = 0;
  const tick = t => {
    if (t - last > 90) {               // about 11 steps a second
      last = t; i = (i + 1) % STEPS.length;
      gl.setPaintProperty("nnr-traffic-head", "line-dasharray", STEPS[i]);
      gl.setPaintProperty("nnr-traffic-tail", "line-dasharray", STEPS[(STEPS.length - i) % STEPS.length]);
    }
    if (!document.hidden) requestAnimationFrame(tick); else document.addEventListener("visibilitychange", () => requestAnimationFrame(tick), { once: true });
  };
  requestAnimationFrame(tick);
}
