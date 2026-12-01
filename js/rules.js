// The availability rules of the engine (1.4, 1.6, 3), for screens that check or fix an assignment in the browser.
// Same rules as engine/fromdb.js + edits.html: home on a weekend not closed, approved vacation, exemptions, last months
// before release, 7 hours between guards, one duty a day with a kitchen. makeRules({ SOL, CON, SET, FAIR }) → functions.
const DAY = 864e5, HR = 36e5, DAYN = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const dt = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)), iso = t => new Date(t).toISOString().slice(0, 10);
const addDays = (s, n) => iso(dt(s) + n * DAY), dow = s => new Date(dt(s)).getUTCDay();
const dm = s => { const [, m, d] = s.split("-"); return `${+d}.${+m}`; };
const hh = h => String(h).padStart(2, "0");
const parseHM = v => { v = (v || "").trim(); if (!v) return null; const m = v.match(/^(\d{1,2})(?::?(\d\d))?$/); return m ? +m[1] + (m[2] ? +m[2] / 60 : 0) : null; };
export const span = a => a.k === "g" ? (() => { const s = dt(a.date) + (a.h < 8 ? DAY : 0) + a.h * HR; return [s, s + 4 * HR]; })() : [dt(a.d1) + 7 * HR, dt(a.d2 || a.d1) + 23 * HR];
export const daysOf = a => { if (a.k === "g") return [iso(span(a)[0])]; const o = []; for (let d = dt(a.d1); d <= dt(a.d2 || a.d1); d += DAY) o.push(iso(d)); return o; };
export const slotPlain = a => a.k === "g" ? `${a.pos} ${DAYN[dow(a.date)]} ${dm(a.date)} ${hh(a.h)}:00–${hh((a.h + 4) % 24)}:00${a.h < 8 ? " (הלילה שאחרי)" : ""}` : `מטבח ${a.d2 && a.d2 !== a.d1 ? `שישי–שבת ${dm(a.d1)}–${dm(a.d2)}` : `${DAYN[dow(a.d1)]} ${dm(a.d1)}`}`;
export const sameSlot = (a, b) => a.k === b.k && (a.k === "g" ? a.date === b.date && a.pos === b.pos && a.h === b.h : a.d1 === b.d1);
// reasons that are physically impossible or break a hard rule, against reasons that are only a warning (22.11, 24.11)
export const isHard = w => !!w && !/^פחות מ-7 שעות|^כבר יש/.test(w);

export function makeRules({ SOL, CON, SET, FAIR }) {
  const ROUNDS = SET.rounds;
  const closes = (s, thu) => {
    for (const t of (s.tmp || []).filter(t => t.k === "rot")) { if (t.instF && thu >= t.instF && thu <= (t.instT || t.instF)) return true; if (t.from && thu >= t.from && thu <= (t.to || t.from)) return false; }
    const r = ROUNDS[s.rt]; if (!r || !r.anchor[s.rr]) return false; const k = Math.round((dt(thu) - dt(r.anchor[s.rr])) / DAY); return ((k % r.period) + r.period) % r.period === 0;
  };
  const thuOf = d => [0, 1, 2, 3, 4, 5, 6].map(i => addDays(d, -i)).find(x => dow(x) === 4);
  function away(x, s, e, strict) {
    const d0 = iso(s); for (const t of [thuOf(d0), thuOf(addDays(d0, -3))]) { if (!t || closes(x, t)) continue;
      const out = dt(t) + (strict ? 0 : (x.harig ? 10 : 12) * HR), back = dt(t) + 3 * DAY + (strict ? (x.harig ? 20 : 16) : (x.harig ? 15 : 12)) * HR;
      if (s < back && e > out) return "בבית בסופ\"ש"; }
    for (const c of CON.filter(c => c.soldier_id === x.id && c.kind === "vac")) {
      const out = dt(addDays(c.d1, -1)) + (parseHM(c.leave_hm) ?? parseHM(SET.vac.out)) * HR, back = dt(addDays(c.d2, 1)) + (parseHM(c.return_hm) ?? parseHM(x.harig ? SET.vac.backHarig : SET.vac.back)) * HR;
      if (strict ? (s < back + (x.harig ? 5 : 4) * HR && e > out - 12 * HR) : (s < back && e > out)) return "בחופשה מאושרת"; }
    return "";
  }
  function why(x, a, assign, self) {
    if (!x) return "לא ברשימת החיילים";
    if (x.off) return "לא עולה לתורנויות";
    if (a.k === "k" && x.exK) return "פטור מטבח";
    if (a.k === "g" && x.exG) return "פטור משמירות";
    for (const t of x.tmp || []) if ((t.k === "exK" && a.k === "k") || (t.k === "exG" && a.k === "g")) if (t.from && daysOf(a).some(d => d >= t.from && (!t.to || d <= t.to))) return "פטור זמני";
    if (x.leave) { const h = new Date(x.leave + "T00:00:00Z"); h.setUTCMonth(h.getUTCMonth() - SET.honorMonths); if (daysOf(a).some(d => d >= iso(h))) return `ב-${SET.honorMonths} החודשים לפני שחרור`; }
    const [s, e] = span(a); const w = away(x, s, e, true); if (w) return w;
    for (const b of assign.filter(b => b.who === x.n && b !== self)) {
      const [bs, be] = span(b);
      if (a.k === "g" && b.k === "g") { if (s < be && bs < e) return `באותו זמן: ${slotPlain(b)}`; if (s < be + 7 * HR && bs < e + 7 * HR) return `פחות מ-7 שעות מ${slotPlain(b)}`; }
      else if (s < be && bs < e) return `באותו זמן: ${slotPlain(b)}`;
      else if (daysOf(a).some(d => daysOf(b).includes(d))) return `כבר יש ${x.g === "f" ? "לה" : "לו"} ${b.k === "k" ? "מטבח" : "שמירה"} באותו יום`;
    }
    return "";
  }
  // a request (1.6) that the duty falls on
  const request = (x, a) => CON.find(c => c.soldier_id === x.id && c.kind === "req" && daysOf(a).some(d => d >= c.d1 && d <= c.d2));
  // free soldiers for duty a, fairest first (21.11: real deficit, then fewer duties in the 4 days around, then fewer this table)
  function candidates(a, assign, skip) {
    const t = a.k === "g" ? "bal_g" : "bal_k", [s] = span(a);
    return SOL.filter(x => !x.off && x.n !== skip).map(x => {
      const w = why(x, a, assign), mine = assign.filter(b => b.who === x.n);
      return { x, w, bal: (FAIR[x.id] || {})[t] || 0, near: mine.filter(b => Math.abs(span(b)[0] - s) <= 4 * DAY).length, total: mine.length };
    }).sort((p, q) => (p.w ? 1 : 0) - (q.w ? 1 : 0) || p.bal - q.bal || p.near - q.near || p.total - q.total);
  }
  return { away, why, request, candidates };
}
