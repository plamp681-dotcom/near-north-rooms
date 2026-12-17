// Meeting Guide type codes → labels, grouped for filters.
// Formats each get an L-line colour so they read like train lines.

export const FORMATS = [
  { code: "SP",   label: "Speaker",          line: "var(--l-red)" },
  { code: "D",    label: "Discussion",       line: "var(--l-blue)" },
  { code: "B",    label: "Big Book",         line: "var(--l-brown)" },
  { code: "ST",   label: "Step Study",       line: "var(--l-green)" },
  { code: "TR",   label: "Tradition Study",  line: "var(--l-orange)" },
  { code: "12x12",label: "12 & 12",          line: "var(--l-green)" },
  { code: "LIT",  label: "Literature",       line: "var(--l-purple)" },
  { code: "BE",   label: "Newcomer",         line: "var(--l-yellow)" },
  { code: "MED",  label: "Meditation",       line: "var(--l-pink)" },
  { code: "GR",   label: "Grapevine",        line: "var(--l-purple)" },
  { code: "DR",   label: "Daily Reflections",line: "var(--l-purple)" },
  { code: "ABSI", label: "As Bill Sees It",  line: "var(--l-purple)" },
  { code: "CAN",  label: "Candlelight",      line: "var(--l-orange)" },
  { code: "H",    label: "Birthday",         line: "var(--l-pink)" },
  { code: "ASL",  label: "ASL interpreted",  line: "var(--l-blue)" },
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

export const OPENNESS = { O: "Open", C: "Closed" };
export const OPENNESS_HELP = {
  O: "Open meetings: anyone is welcome, including family, friends and the curious.",
  C: "Closed meetings: for anyone who has a desire to stop drinking.",
};

const ALL = [...FORMATS, ...GROUPS, ...LANGUAGES, ...ACCESS];
export const LABEL = Object.fromEntries(ALL.map(t => [t.code, t.label]));
LABEL.O = "Open"; LABEL.C = "Closed"; LABEL.ONL = "Online"; LABEL.TC = "Temporarily closed";

export const LINE = Object.fromEntries(FORMATS.map(t => [t.code, t.line]));

export function primaryLine(types) {
  for (const t of types) if (LINE[t]) return LINE[t];
  return "var(--line-2)";
}

const LINE_NAMES = {
  "var(--l-red)": "Red", "var(--l-blue)": "Blue", "var(--l-brown)": "Brown", "var(--l-green)": "Green",
  "var(--l-orange)": "Orange", "var(--l-purple)": "Purple", "var(--l-yellow)": "Yellow", "var(--l-pink)": "Pink",
};

/** "What the colors mean": the format bars on the list and the dots on the map. */
export function legendHTML() {
  const byLine = new Map();
  for (const f of FORMATS) (byLine.get(f.line) || byLine.set(f.line, []).get(f.line)).push(f.label);
  const bars = [...byLine].map(([line, labels]) =>
    `<li><i class="lg-bar" style="--lc:${line}"></i><span><b>${LINE_NAMES[line] || ""}</b> ${labels.join(", ")}</span></li>`).join("");
  return `
    <h3>Colored bar on each meeting = its format</h3>
    <p class="small">Like the L lines: each format has its own color.</p>
    <ul class="lg-list">${bars}<li><i class="lg-bar" style="--lc:var(--line-2)"></i><span><b>Gray</b> Format not listed</span></li></ul>
    <h3>Dots on the map = when the next meeting there starts</h3>
    <ul class="lg-list">
      <li><i class="lg-dot lg-dot--red"></i><span><b>Red, pulsing</b> Happening now or starting within the hour</span></li>
      <li><i class="lg-dot lg-dot--blue"></i><span><b>Blue</b> Later today</span></li>
      <li><i class="lg-dot lg-dot--gray"></i><span><b>Gray</b> Another day</span></li>
      <li><i class="lg-dot lg-dot--gold"></i><span><b>Gold ring</b> Added by the community</span></li>
      <li><i class="lg-num">3</i><span><b>Number</b> How many meetings meet at that place</span></li>
    </ul>
    <h3>Countdown on the right</h3>
    <ul class="lg-list">
      <li><i class="lg-txt" style="color:var(--red)">Live</i><span>In progress now</span></li>
      <li><i class="lg-txt" style="color:var(--amber)">12 min</i><span>Starts within 30 minutes</span></li>
      <li><i class="lg-txt">7 PM</i><span>Later, with the day underneath</span></li>
    </ul>`;
}
