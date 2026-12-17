// Weather bug in the header: current temperature + a small drawn icon for downtown Chicago.
// Uses Open-Meteo (free, no key). It's asked about a fixed downtown point, never the visitor's location.
import { CONFIG } from "./config.js?v=36";
import { esc } from "./ui.js?v=36";

const URL_ = `https://api.open-meteo.com/v1/forecast?latitude=${CONFIG.center[0]}&longitude=${CONFIG.center[1]}` +
  `&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FChicago`;
const KEY = "nnr.weather";

const P = {   // 24×24 line icons
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>`,
  moon: `<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>`,
  cloud: `<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 11 3.75 3.75 0 0 0 7 18.5z"/>`,
  partSun: `<path d="M8 4.5v1.5M3.6 6.3l1.1 1.1M2.5 10.5H4M11.4 7.4l1.1-1.1"/><path d="M5.6 12.2a3.5 3.5 0 0 1 5.9-3.3"/><path d="M8.5 19.5h9a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 8.8 13 3.25 3.25 0 0 0 8.5 19.5z"/>`,
  partMoon: `<path d="M11.5 8.6A4 4 0 0 1 6.2 3.8a4 4 0 1 0 5.3 4.8z"/><path d="M8.5 19.5h9a3.5 3.5 0 0 0 .5-6.96A4.8 4.8 0 0 0 8.8 13 3.25 3.25 0 0 0 8.5 19.5z"/>`,
  rain: `<path d="M7 15.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 8 3.75 3.75 0 0 0 7 15.5z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>`,
  snow: `<path d="M7 14.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 7 3.75 3.75 0 0 0 7 14.5z"/><path d="M8.5 18v.01M12 19.5v.01M15.5 18v.01M10.3 21.5v.01M13.8 21.5v.01"/>`,
  storm: `<path d="M7 14.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 7 3.75 3.75 0 0 0 7 14.5z"/><path d="M12.5 15.5l-2 3.5h3l-2 3.5"/>`,
  fog: `<path d="M4 9h16M6 13h12M4 17h16"/>`,
};
function describe(code, day) {
  if (code === 0) return [day ? P.sun : P.moon, "Clear"];
  if (code <= 2) return [day ? P.partSun : P.partMoon, "Partly cloudy"];
  if (code === 3) return [P.cloud, "Cloudy"];
  if (code <= 48) return [P.fog, "Fog"];
  if (code <= 67 || (code >= 80 && code <= 82)) return [P.rain, code <= 57 ? "Drizzle" : "Rain"];
  if (code <= 77 || code === 85 || code === 86) return [P.snow, "Snow"];
  if (code >= 95) return [P.storm, "Thunderstorms"];
  return [P.cloud, "Cloudy"];
}

function paint(el, w) {
  const [icon, label] = describe(w.weather_code, w.is_day);
  const t = Math.round(w.temperature_2m), feels = Math.round(w.apparent_temperature);
  el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span>${t}°</span>`;
  const tip = `${label}, ${t}°F in Chicago${Math.abs(feels - t) >= 3 ? ` (feels like ${feels}°)` : ""}`;
  el.title = tip;
  el.setAttribute("aria-label", tip);
  el.hidden = false;
  el.dataset.kind = label.toLowerCase().replace(/\s+/g, "-");
}

export function startWeather(el) {
  const cached = JSON.parse(localStorage.getItem(KEY) || "null");
  if (cached?.w) paint(el, cached.w);              // show the last reading straight away (and offline)
  const load = async () => {
    try {
      const r = await fetch(URL_);
      if (!r.ok) return;
      const w = (await r.json()).current;
      if (!w) return;
      localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), w }));
      paint(el, w);
    } catch { /* offline: keep the last reading */ }
  };
  if (!cached || Date.now() - cached.at > 10 * 60e3) load();
  setInterval(load, 15 * 60e3);
}
