// Reading a רס"ר board from a photo (1.12): finds the coloured table area, divides it into columns (hours) and rows (dates),
// and tells each cell's colour. Pink = "קשר" (ours), green = some "נגד" (the editor ticks which are "נגד קשר").
// Pure functions over an RGB(A) pixel buffer, so the same code runs in the browser and in a node test. Nothing is sent anywhere.

const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx / 255]; };

// colour classes, measured on the December photos
export function classify([h, s, v]) {
  if (v < 0.22) return "black";
  // white cells look bluish in a photo of a screen; real טנ"א is far more saturated. Other hues (a light משאן) are not touched.
  if (h >= 175 && h <= 240 && s < 0.3) return v > 0.7 ? "white" : "gray";
  if (s < 0.16) return v > 0.8 ? "white" : "gray";
  if (h >= 275 && h <= 345) return "pink";                    // קשר
  if (h >= 55 && h <= 125) return "green";                    // נגד ...
  if (h >= 160 && h <= 215) return "cyan";                    // טנ"א
  if (h > 215 && h < 275) return "blue";                      // לוג
  if (h < 12 || h > 345) return s > 0.55 ? "red" : "salmon";  // רפואה / משאן
  if (h < 45) return "salmon";
  return "other";                                             // headers (light yellow)
}
const COLOUR = new Set(["pink", "green", "cyan", "blue", "red", "salmon"]), STRONG = new Set([...COLOUR, "black"]);

function classes(px, W, H, ch, target) {
  const f = Math.max(1, Math.round(W / target)), w = Math.floor(W / f), h = Math.floor(H / f), out = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < f; dy++) { let i = ((y * f + dy) * W + x * f) * ch; for (let dx = 0; dx < f; dx++, i += ch) { r += px[i]; g += px[i + 1]; b += px[i + 2]; } }
    const n = f * f; out[y * w + x] = classify(hsv(r / n, g / n, b / n)); }
  return { c: out, w, h, f };
}

// nDays = rows expected (the board's days). Returns the tables found, each with its columns and the class of every cell.
export function readBoard(px, W, H, ch, nDays) {
  const { c, w, h, f } = classes(px, W, H, ch, 1000), at = (x, y) => c[y * w + x];
  // 1. column bands: x positions where many pixels are strongly coloured
  const cov = new Float32Array(w); for (let x = 0; x < w; x++) { let n = 0; for (let y = 0; y < h; y++) if (COLOUR.has(at(x, y))) n++; cov[x] = n; }
  const sm = cov.map((_, x) => { let s = 0, n = 0; for (let d = -2; d <= 2; d++) if (cov[x + d] != null) { s += cov[x + d]; n++; } return s / n; });
  const thr = Math.max(...sm) * 0.4; let bands = [], cur = null;
  for (let x = 0; x < w; x++) { if (sm[x] >= thr) { if (!cur) cur = { x0: x, x1: x }; cur.x1 = x; } else if (cur) { bands.push(cur); cur = null; } } if (cur) bands.push(cur);
  // a whole column of gray cells (like ביקורת) leaves a narrow gap inside a table: close gaps narrower than ~a column
  bands = bands.filter(b => b.x1 - b.x0 > w * 0.03);
  const merged = []; for (const b of bands) { const l = merged[merged.length - 1]; if (l && b.x0 - l.x1 < w * 0.09 && b.x0 - l.x1 < (l.x1 - l.x0) * 0.4) l.x1 = b.x1; else merged.push({ ...b }); }
  bands = merged.filter(b => b.x1 - b.x0 > w * 0.08);
  const kind = bands.length >= 2 ? "guards" : bands.length === 1 ? "kitchens" : null;
  if (!kind) return { kind, tables: [], w, h, f };
  const nCols = kind === "guards" ? 6 : 3, inRun = k => STRONG.has(k);
  const tables = bands.slice(0, kind === "guards" ? 2 : 1).map(b => {
    const cw = (b.x1 - b.x0 + 1) / nCols, cols = [];
    // 2. each column's vertical extent: the longest run of cell pixels down its centre (short gaps for lines and text allowed)
    const runs = [];
    for (let i = 0; i < nCols; i++) {
      const cx = Math.round(b.x0 + cw * (i + 0.5));
      const ok = y => { let n = 0; for (let d = -2; d <= 2; d++) if (inRun(at(Math.min(w - 1, Math.max(0, cx + d)), y))) n++; return n >= 3; };
      let best = [0, -1], s = -1, gap = 0, maxGap = Math.max(3, Math.round(h * 0.012));
      for (let y = 0; y < h; y++) { if (ok(y)) { if (s < 0) s = y; gap = 0; if (y - s > best[1] - best[0]) best = [s, y]; } else if (s >= 0 && ++gap > maxGap) { s = -1; gap = 0; } }
      runs.push({ cx, top: best[0], bot: best[1] });
    }
    // the table's top and bottom: a straight line through the columns whose run is (nearly) full, so a column with
    // a gray or broken run still gets the right rows, and a slightly tilted photo is followed
    const longest = Math.max(...runs.map(r => r.bot - r.top)), good = runs.filter(r => r.bot - r.top >= longest * 0.93);
    const fit = key => { const n = good.length, mx = good.reduce((p, r) => p + r.cx, 0) / n, my = good.reduce((p, r) => p + r[key], 0) / n;
      const sxx = good.reduce((p, r) => p + (r.cx - mx) ** 2, 0), k = n > 1 && sxx ? good.reduce((p, r) => p + (r.cx - mx) * (r[key] - my), 0) / sxx : 0; return x => my + k * (x - mx); };
    const T = fit("top"), B = fit("bot");
    for (const r of runs) {
      const cx = r.cx, top = T(cx), bot = B(cx), rh = (bot - top + 1) / nDays, cells = [];
      // 3. each cell: the most common class in its middle (text pixels are a minority)
      for (let i = 0; i < nDays; i++) { const cnt = {};
        const y0 = Math.round(top + rh * (i + 0.3)), y1 = Math.round(top + rh * (i + 0.7)), x0 = Math.round(cx - cw * 0.3), x1 = Math.round(cx + cw * 0.3);
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = at(x, y); if (k !== "other" && k !== "black") cnt[k] = (cnt[k] || 0) + 1; }
        // ours ("קשר") or a "נגד" only when it clearly fills the cell: a cell that is half another colour is not
        const all = Object.values(cnt).reduce((a, b) => a + b, 0), es = Object.entries(cnt).sort((p, q) => q[1] - p[1]);
        let k = es[0]; if (k && (k[0] === "pink" || k[0] === "green") && k[1] < all * 0.55) k = es[1] || null;
        // unclear (4.2: a cell that is unclear in the scan is an exception for the editor): pink or green fills between 30% and 55% of it
        const pk = (cnt.pink || 0) / (all || 1), gr = (cnt.green || 0) / (all || 1), amb = (pk >= 0.3 && pk < 0.55) || (gr >= 0.3 && gr < 0.55);
        cells.push({ k: k ? k[0] : "black", amb, ambOf: pk >= gr ? "pink" : "green", box: [Math.round((cx - cw / 2) * f), Math.round((top + rh * i) * f), Math.round(cw * f), Math.round(rh * f)] }); }
      cols.push({ cx: cx * f, top: Math.round(top * f), bot: Math.round(bot * f), rowH: rh * f, cells });
    }
    return { x0: b.x0 * f, x1: b.x1 * f, cols };
  });
  return { kind, tables, w, h, f };
}

// to the board layout. Guards: ש.ג is the table on the left, מחפה on the right; hour columns from left to right are
// 08–12 … 04–08, as in the רס"ר file. Kitchens: the number of pink cells in each row.
export function toLayout(res, days) {
  const out = { kind: res.kind, g: {}, k: {}, green: [], amb: [], warn: [] }, HOURS = [8, 12, 16, 20, 0, 4], POS = ["ש.ג", "מחפה"];
  if (!res.kind) { out.warn.push("לא זוהתה טבלה בתמונה"); return out; }
  if (res.kind === "guards") res.tables.forEach((t, ti) => t.cols.forEach((col, ci) => col.cells.forEach((c, r) => { const d = days[r], hr = HOURS[ci];
    if (c.k === "pink") ((out.g[d] ||= {})[POS[ti]] ||= []).push(hr);
    if (c.k === "green") out.green.push({ d, pos: POS[ti], h: hr, box: c.box });
    if (c.amb) out.amb.push({ k: "g", d, pos: POS[ti], h: hr, box: c.box, of: c.ambOf }); })));
  else res.tables[0].cols.forEach((col, ci) => col.cells.forEach((c, r) => { if (c.k === "pink") out.k[days[r]] = (out.k[days[r]] || 0) + 1;
    if (c.amb) out.amb.push({ k: "k", d: days[r], col: ci + 1, box: c.box, of: c.ambOf }); }));
  return out;
}
