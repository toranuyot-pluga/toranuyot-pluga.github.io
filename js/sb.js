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
