// The fairness table as published with the link (5.3, 18.11): scores and open debts, the swaps of the month, and for each
// soldier the lines of their explanation. The editors' free notes (🔒) are never included (23.11).
const TYPE = { g: "שמירות", k: "מטבחים" }, ONE = { g: "שמירה", k: "מטבח" };
const dm = s => { const [, m, d] = String(s).slice(0, 10).split("-"); return `${+d}.${+m}`; };
export const dutyTxt = key => { const [k, d, p, h] = String(key).split("|"); return k === "g" ? `${p} ${dm(d)} ${String(h).padStart(2, "0")}:00` : `מטבח ${dm(d)}`; };
// one public line for an event (debt, swap, return, conversion, a soldier who left, a change of the fairness table)
// gen(id) = "f" / "m" / "" for the verb's form (2.12: "אריקה החליפה שמירה אחת", not "החליף/ה 1 שמירה")
export function eventLine(e, name, gen = () => "") {
  const a = name(e.soldier_id) || e.who, b = name(e.other_id) || e.other_who, D = e.data || {}, gb = gen(e.other_id);
  const q = n => n === 1 ? `${ONE[e.type]} ${e.type === "g" ? "אחת" : "אחד"}` : `${n} ${TYPE[e.type]}`;
  const verb = D.edit ? (gb === "f" ? "החליפה" : gb === "m" ? "החליף" : "החליף/ה") : (gb === "f" ? "כיסתה" : gb === "m" ? "כיסה" : "כיסה/תה");
  const sh = (D.sh || []).length ? ` · ${D.sh.map(dutyTxt).join(", ")}` : "";
  if (e.kind === "debt") return `${b} ${verb} ${q(e.amount)} של ${a}${sh}`;
  if (e.kind === "debt_closed") return `נסגר חוב: ${a} ← ${b}, ${q(e.amount)}`;
  if (e.kind === "convert") return `${a} ← ${b}: הומר מטבח ל-3 שמירות`;
  if (e.kind === "left_debt") return e.closed_note || "";
  if (e.kind === "edit") return D.line || "";
  if (e.kind === "close") return `${D.title || "סגירת לוח"}: הציונים עודכנו לפי השיבוץ`;
  return "";
}
export async function fairnessSnapshot(sb) {
  const since = new Date(Date.now() - 60 * 864e5).toISOString();
  const [s, f, ev] = await Promise.all([sb.from("soldiers").select("id,data"), sb.from("fairness").select("*"),
    sb.from("fairness_events").select("*").gte("at", since).order("at")]);
  const S = Object.fromEntries((s.data || []).map(x => [x.id, x.data])), name = id => (S[id] || {}).n;
  const open = (ev.data || []).filter(e => e.kind === "debt" && !e.closed_at);
  // open debts can be older than 60 days
  const { data: old } = await sb.from("fairness_events").select("*").eq("kind", "debt").is("closed_at", null).lt("at", since);
  const debts = open.concat(old || []).map(e => ({ from: name(e.soldier_id) || e.who, to: name(e.other_id) || e.other_who, type: e.type, amount: e.amount }));
  const swaps = (ev.data || []).filter(e => (e.kind === "debt" && !(e.data || {}).manual) || (e.kind === "edit" && ["debt", "settle", "conv"].includes((e.data || {}).k)) || e.kind === "convert")
    .map(e => ({ at: e.at, kind: e.kind === "edit" ? e.data.k : e.kind === "convert" ? "conv" : "debt", a: name(e.soldier_id) || e.who, b: name(e.other_id) || e.other_who, type: e.type, n: e.amount,
      sh: ((e.data || {}).sh || []).map(dutyTxt), why: e.kind === "debt" ? e.note || "" : (e.data || {}).why || "" }));
  const notes = {};
  for (const e of ev.data || []) { if (e.kind === "debt" && (e.data || {}).manual) continue; const t = eventLine(e, name, id => (S[id] || {}).g); if (!t) continue;
    for (const id of [e.soldier_id, e.other_id]) if (id && S[id]) (notes[S[id].n] ||= []).push(`${dm(e.at)} · ${t}`); }
  const rows = (f.data || []).filter(x => S[x.soldier_id] && !S[x.soldier_id].off).map(x => { const d = S[x.soldier_id];
    return { n: d.n, d: d.d, ex: !!d.exK, exG: !!d.exG, g: x.bal_g, k: x.bal_k, under_g: x.under_g, under_k: x.under_k, cancelled_mh: x.cancelled_mh, extra_k: x.extra_k,
      tmp: (d.tmp || []).filter(t => t.k === "exK" || t.k === "exG").map(t => ({ k: t.k, from: t.from, to: t.to })) }; });
  // everyone, also those who do not do duties, with male/female: for the compliment in the search box (19.11)
  const people = Object.values(S).map(d => ({ n: d.n, g: d.g === "f" ? "f" : d.g === "m" ? "m" : "" }));
  return { rows, debts, swaps, notes, people };
}
