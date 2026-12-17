// Near North Rooms — settings you can change.
// Nothing in here is secret: the Supabase "anon" key is designed to be public;
// the database rules in supabase/schema.sql decide what it may do.

export const CONFIG = {
  // Supabase project (for "Add a meeting" suggestions and approved community meetings).
  // Leave empty until the project is set up; the app then says submissions open soon.
  supabaseUrl: "https://brrcqurljpyvaxzhcoot.supabase.co",
  supabaseAnonKey: "sb_publishable_GY0BO94TpxwTqF-aJy9EgA_8n_VRZJq",

  // Cookieless visit counts. Set to your GoatCounter code, e.g. "nearnorthrooms"
  // (counts go to https://nearnorthrooms.goatcounter.com). Empty = no counting.
  goatcounter: "",

  // 24-hour helpline: Chicago Area Service Office. VERIFY before launch.
  helpline: { label: "Chicago AA 24-hour line", tel: "+13123461475", display: "(312) 346-1475" },

  timeZone: "America/Chicago",

  // Service area: Fullerton (N) – Madison (S), Damen (W) – the lake (E).
  area: { north: 41.9255, south: 41.8815, west: -87.6775, east: -87.6005 },   // east edge reaches Navy Pier
  center: [41.9035, -87.6415],
};

// Links shown in the menu.
export const LINKS = [
  { label: "Today's Daily Reflection (aa.org)", href: "https://www.aa.org/daily-reflection" },
  { label: "Read "Alcoholics Anonymous" free (aa.org)", href: "https://www.aa.org/the-big-book" },
  { label: "Twelve Steps and Twelve Traditions (aa.org)", href: "https://www.aa.org/twelve-steps-and-twelve-traditions" },
  { label: "Chicago Area Service Office", href: "https://www.chicagoaa.org/" },
];

// Headers for public (not signed-in) database requests. Supabase's newer
// "publishable" keys go in the apikey header only; older JWT "anon" keys also as Bearer.
export function publicHeaders() {
  const k = CONFIG.supabaseAnonKey;
  return k.startsWith("eyJ") ? { apikey: k, Authorization: `Bearer ${k}` } : { apikey: k };
}
