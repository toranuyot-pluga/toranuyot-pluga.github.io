// ⚠ Pages import the shared files with a version (?v=…). After changing a file in js/, bump the version in every page, so no page mixes a new screen with an old cached file.
// חיבור ל-Supabase. המפתח כאן הוא המפתח הציבורי (publishable): מותר שיופיע בקוד,
// וההגנה על הנתונים היא בהרשאות (RLS) בצד של Supabase. אין כאן מפתחות סודיים.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_URL = "https://rctjwuzcdyplzjcwyswi.supabase.co";
export const SUPABASE_KEY = "sb_publishable_JOTvMX7lsxmBMvwfQhuD1g_-Of6QwHE";

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" }
});

// מחזיר {email, editor} או null אם לא מחובר
export async function whoAmI() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return null;
  const { data, error } = await sb.rpc("is_editor");
  return { email: session.user.email, editor: !error && data === true };
}

// דף שמיועד לעורכים בלבד: אם לא מחובר או לא עורך, חוזרים לדף הכניסה
export async function requireEditor() {
  const me = await whoAmI();
  if (!me || !me.editor) { location.replace("./?from=" + encodeURIComponent(location.pathname.split("/").pop())); return null; }
  return me;
}

// הגדרות המערכת (1.12): סבבי סגירות וכמה חודשים לפני שחרור. אם עוד לא נשמרו, ברירת המחדל שהייתה בקוד.
export const DEFAULT_SETTINGS = {
  rounds: { "1/3": { period: 21, anchor: { "1": "2026-11-26", "2": "2026-12-03", "3": "2026-12-10" } },
            "11/3": { period: 14, anchor: { "א": "2026-12-03", "ב": "2026-11-26" } } },
  honorMonths: 2,
  vac: { out: "12:00", back: "12:00", backHarig: "15:00" },  // default vacation hours (1.6): out the day before, back the day after
  mount: { day: "13:30", thu: "08:30" }                     // עליית משמר (16.11; editable from 20.12, a new brigade order)
};
export async function getSettings() {
  const { data } = await sb.from("settings").select("value").eq("key", "main").maybeSingle();
  const v = (data && data.value) || {}; return Object.assign({}, DEFAULT_SETTINGS, v, { vac: Object.assign({}, DEFAULT_SETTINGS.vac, v.vac || {}), mount: Object.assign({}, DEFAULT_SETTINGS.mount, v.mount || {}) });
}
