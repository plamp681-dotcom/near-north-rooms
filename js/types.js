// Meeting Guide type codes → labels, grouped for filters.
// Formats each get an L-line colour so they read like train lines.

export const FORMATS = [
  { code: "SP",   label: "Speaker",          line: "var(--l-red)" , icon: `<rect x="6" y="1.5" width="4" height="7.5" rx="2"/><path d="M3.8 7.5a4.2 4.2 0 0 0 8.4 0M8 11.7v2.8M5.5 14.5h5"/>` },
  { code: "D",    label: "Discussion",       line: "var(--l-blue)" , icon: `<path d="M1.8 3.2h7.6v5H5.2L3 10V8.2H1.8z"/><path d="M11.4 6h2.8v5h-1.2v1.8l-2.2-1.8H6.6V10"/>` },
  { code: "B",    label: "Big Book",         line: "var(--l-brown)" , icon: `<path d="M3 2.2h9.2v11.6H4.2A1.2 1.2 0 0 1 3 12.6z"/><path d="M3 12.6a1.2 1.2 0 0 1 1.2-1.2h8M6 5h4"/>` },
  { code: "ST",   label: "Step Study",       line: "var(--l-green)" , icon: `<path d="M1.8 14h3.4v-3.2h3.2V7.6h3.2V4.4h2.6"/><path d="M1.8 14h12.4"/>` },
  { code: "TR",   label: "Tradition Study",  line: "var(--l-orange)" , icon: `<circle cx="8" cy="3.6" r="1.8"/><circle cx="3.6" cy="11.6" r="1.8"/><circle cx="12.4" cy="11.6" r="1.8"/><path d="M7 5.2 4.6 10M9 5.2l2.4 4.8M5.4 11.6h5.2"/>` },
  { code: "12x12",label: "12 & 12",          line: "var(--l-green)" , icon: `<path d="M2.5 4.5h7.5v9H2.5zM6 4.5V2.2h7.5v9H10"/><path d="M4.5 7.5h3.5"/>` },
  { code: "LIT",  label: "Literature",       line: "var(--l-purple)" , icon: `<path d="M8 4.2C6.6 3 4.4 2.6 1.8 3v9.6c2.6-.4 4.8 0 6.2 1.2 1.4-1.2 3.6-1.6 6.2-1.2V3C11.6 2.6 9.4 3 8 4.2zM8 4.2v9.6"/>` },
  { code: "BE",   label: "Newcomer",         line: "var(--l-yellow)" , icon: `<path d="M8 14.2V7.5"/><path d="M8 9.2C8 6 5.8 4.4 2.6 4.6 2.6 7.6 4.6 9.4 8 9.2zM8 7.5c0-2.6 1.8-4.6 5.2-4.6 0 3-2 4.8-5.2 4.6z"/>` },
  { code: "MED",  label: "Meditation",       line: "var(--l-pink)" , icon: `<path d="M8 3.2c1.6 1.4 2.2 3.4 2.2 5.2 0 2-1 3.4-2.2 4.4-1.2-1-2.2-2.4-2.2-4.4 0-1.8.6-3.8 2.2-5.2z"/><path d="M5.8 7.4C3.8 7 2.2 7.6 1.4 8.6c1 1.8 3.4 3.4 6.6 4.2M10.2 7.4c2-.4 3.6.2 4.4 1.2-1 1.8-3.4 3.4-6.6 4.2"/>` },
  { code: "GR",   label: "Grapevine",        line: "var(--l-purple)" , icon: `<circle cx="6" cy="6.4" r="1.7"/><circle cx="10" cy="6.4" r="1.7"/><circle cx="8" cy="9.6" r="1.7"/><circle cx="8" cy="12.8" r="1.4"/><path d="M8 4.6V1.8l2.4-.6"/>` },
  { code: "DR",   label: "Daily Reflections",line: "var(--l-purple)" , icon: `<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/>` },
  { code: "ABSI", label: "As Bill Sees It",  line: "var(--l-purple)" , icon: `<path d="M2.5 9.5c0-3 1.4-4.8 3.6-5.4M2.5 9.5h3v3.5h-3zM9 9.5c0-3 1.4-4.8 3.6-5.4M9 9.5h3v3.5H9z"/>` },
  { code: "CAN",  label: "Candlelight",      line: "var(--l-orange)" , icon: `<rect x="5.6" y="7" width="4.8" height="7.2" rx=".6"/><path d="M8 7V5.6"/><path d="M8 1.6c1.2 1.4 1.4 2.4.8 3.2a1 1 0 0 1-1.6 0c-.6-.8-.4-1.8.8-3.2z"/>` },
  { code: "H",    label: "Birthday",         line: "var(--l-pink)" , icon: `<path d="M2.4 14h11.2M3.4 14V9.2h9.2V14M3.4 11.4c1.5.9 3 .9 4.6 0s3.1-.9 4.6 0M8 9.2V6.8"/><path d="M8 3.2c.8.9.9 1.6.5 2.1a.7.7 0 0 1-1 0c-.4-.5-.3-1.2.5-2.1z"/>` },
  { code: "ASL",  label: "ASL interpreted",  line: "var(--l-blue)" , icon: `<path d="M5 14.2V6.5a1 1 0 0 1 2 0V3a1 1 0 0 1 2 0v4.5V3.8a1 1 0 0 1 2 0v4.2-2.2a1 1 0 0 1 2 0v3.6c0 2.8-1.8 4.8-4.6 4.8H8.2c-1.4 0-2.4-.6-3.2-1.8L2.8 9.6a1 1 0 0 1 1.6-1.2L5 9.3"/>` },
];

export const GROUPS = [
  { code: "M",     label: "Men" },
  { code: "W",     label: "Women" },
  { code: "LGBTQ", label: "LGBTQ+" },
  { code: "T",     label: "Transgender" },
  { code: "YP",    label: "Young People" },
  { code: "SEN",   label: "Seniors" },
  { code: "POC",   label: "People of Color" },
  { code: "A",     label: "Secular" },
  { code: "N",     label: "Native American" },
];

export const LANGUAGES = [
  { code: "EN",  label: "English" },
  { code: "S",   label: "Español" },
  { code: "POL", label: "Polski" },
  { code: "FR",  label: "Français" },
  { code: "ASL", label: "ASL" },
];

export const ACCESS = [
  { code: "X",  label: "Wheelchair access" },
  { code: "BA", label: "Babysitting" },
  { code: "CF", label: "Child-friendly" },
  { code: "FF", label: "Fragrance-free" },
];

// Codes only Marijuana Anonymous meetings use (shown in the MA section's filters).
const H_ICON = FORMATS.find(f => f.code === "H").icon;
export const EXTRA_FORMATS = [{ code: "CHIP", label: "Chip meeting", line: "var(--l-pink)", icon: H_ICON }];
export const EXTRA_GROUPS = [{ code: "NB", label: "Non-binary" }];
export const EXTRA_LANGUAGES = [
  { code: "DE", label: "Deutsch" }, { code: "DA", label: "Dansk" }, { code: "NL", label: "Nederlands" },
  { code: "PT", label: "Português" }, { code: "FI", label: "Suomi" }, { code: "FA", label: "فارسی (Persian)" },
  { code: "HE", label: "עברית (Hebrew)" }, { code: "JA", label: "日本語 (Japanese)" }, { code: "IS", label: "Íslenska" }, { code: "HI", label: "हिन्दी (Hindi)" },
];
export const EXTRA_ACCESS = [{ code: "CCAP", label: "Closed captions" }, { code: "OUT", label: "Outdoors" }];

export const OPENNESS = { O: "Open", C: "Closed" };

// Door icons: an open door (anyone welcome) and a shut door (members / anyone who wants to stop drinking).
export const DOOR = {
  O: `<svg class="door" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 14.5h11"/><path d="M3.5 14.5V2h9v12.5"/><path d="M3.5 2l5 1.6v12.2l-5-1.3z" class="door__leaf"/><circle cx="7" cy="9" r=".7" class="door__knob"/></svg>`,
  C: `<svg class="door" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 14.5h11"/><rect x="3.5" y="2" width="9" height="12.5" rx=".5" class="door__leaf"/><circle cx="10.3" cy="8.6" r=".8" class="door__knob"/></svg>`,
};
export const OPENNESS_HELP = {
  O: "Open meetings: anyone is welcome, including family, friends and the curious.",
  C: "Closed meetings: for anyone who has a desire to stop drinking.",
};
export const OPENNESS_HELP_MA = {
  O: "Open meetings: anyone is welcome, including family, friends and the curious.",
  C: "Closed meetings: for anyone who has a desire to stop using marijuana.",
};

const ALL = [...FORMATS, ...GROUPS, ...LANGUAGES, ...ACCESS, ...EXTRA_FORMATS, ...EXTRA_GROUPS, ...EXTRA_LANGUAGES, ...EXTRA_ACCESS];
export const LABEL = Object.fromEntries(ALL.map(t => [t.code, t.label]));
LABEL.O = "Open"; LABEL.C = "Closed"; LABEL.ONL = "Online"; LABEL.TC = "Temporarily closed";

export const LINE = Object.fromEntries([...FORMATS, ...EXTRA_FORMATS].map(t => [t.code, t.line]));
const FORMAT_BY = Object.fromEntries([...FORMATS, ...EXTRA_FORMATS].map(t => [t.code, t]));

/** Small line icon for a format code, tinted with its L-line colour. Empty string if none. */
export function formatIcon(code, cls = "ficon") {
  const f = FORMAT_BY[code];
  return f?.icon ? `<svg class="${cls}" viewBox="0 0 16 16" style="--lc:${f.line}" aria-hidden="true">${f.icon}</svg>` : "";
}

export function primaryLine(types) {
  for (const t of types) if (LINE[t]) return LINE[t];
  return "var(--line-2)";
}

const LINE_NAMES = {
  "var(--l-red)": "Red", "var(--l-blue)": "Blue", "var(--l-brown)": "Brown", "var(--l-green)": "Green",
  "var(--l-orange)": "Orange", "var(--l-purple)": "Purple", "var(--l-yellow)": "Yellow", "var(--l-pink)": "Pink",
};

/** "What the colors mean": the format bars on the list and the dots on the map. */
export function legendHTML(ma = false) {
  const byLine = new Map();
  for (const f of FORMATS) (byLine.get(f.line) || byLine.set(f.line, []).get(f.line)).push(f.label);
  const bars = [...byLine].map(([line, labels]) =>
    `<li><i class="lg-bar" style="--lc:${line}"></i><span><b>${LINE_NAMES[line] || ""}</b> ${labels.join(", ")}</span></li>`).join("");
  const icons = FORMATS.map(f => `<li><span class="lg-ico">${formatIcon(f.code)}</span><span>${f.label}</span></li>`).join("");
  return `
    <h3>Colored bar on each meeting = its format</h3>
    <p class="small">Like the L lines: each format has its own color.</p>
    <ul class="lg-list">${bars}<li><i class="lg-bar" style="--lc:var(--line-2)"></i><span><b>Gray</b> Format not listed</span></li></ul>
    <h3>Format icons</h3>
    <ul class="lg-list lg-list--2">${icons}</ul>
    <h3>Open or closed</h3>
    <ul class="lg-list">
      <li><span class="tag tag--open lg-tag">${DOOR.O}Open</span><span>Anyone is welcome: family, friends, the curious</span></li>
      <li><span class="tag tag--closed lg-tag">${DOOR.C}Closed</span><span>For anyone who has a desire to stop ${ma ? "using marijuana" : "drinking"}</span></li>
    </ul>
    <h3>Dots on the map = when the next meeting there starts</h3>
    <ul class="lg-list">
      <li><i class="lg-dot lg-dot--live"></i><span><b>Red with rings</b> Happening right now</span></li>
      <li><i class="lg-dot lg-dot--red"></i><span><b>Red, blinking</b> Starts within the next 2 hours</span></li>
      <li><i class="lg-dot lg-dot--blue"></i><span><b>Gold</b> Later today</span></li>
      <li><i class="lg-dot lg-dot--gray"></i><span><b>Gray</b> Another day</span></li>
      <li><i class="lg-dot lg-dot--gold"></i><span><b>Green ring</b> Added by the community</span></li>
      <li><i class="lg-num">3</i><span><b>Number</b> How many meetings meet at that place</span></li>
      <li><span class="tag tag--new lg-tag">New</span><span>Added in the last 30 days</span></li>
    </ul>
    <h3>Countdown on the right</h3>
    <ul class="lg-list">
      <li><i class="lg-txt" style="color:var(--red)">Live</i><span>In progress now</span></li>
      <li><i class="lg-txt" style="color:var(--amber)">12 min</i><span>Starts within 30 minutes</span></li>
      <li><i class="lg-txt">7 PM</i><span>Later, with the day underneath</span></li>
    </ul>`;
}
