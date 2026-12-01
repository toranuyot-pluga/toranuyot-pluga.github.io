// Display (23.11, built 1.12): light or dark, text size and text weight. A personal choice, saved on this device,
// and the same on every screen. The editor changes it in "הגדרות"; a soldier in "⚙ הגדרות" on the link. Loaded in <head>, before the page draws.
(function () {
  const TH = "duty-theme", TX = "duty-text", root = document.documentElement;
  const read = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  let theme = read(TH, "light"), text = { z: 100, w: 4 };
  try { Object.assign(text, JSON.parse(read(TX, "{}"))); } catch (e) {}

  const css = `
html.dark{
  --bg:#12181b; --fg:#eef2f4; --muted:#ccd6db; --line:#3a4950; --soft:#1f292e; --head:#0b0f11; --accent:#4f8fe8; --bad:#ffb4b4;
  /* the sheet colours, darkened so the names stay readable; ש.ג deep blue and מחפה plum, clearly different (23.11) */
  --sg:#1d4e94; --mh:#6b2f66; --date:#2f5fae; --day:#2b5a1e; --weekend:#3f5236; --green:#3f6b2f; --pink:#86386a; --kt:#7a4a1c; --hit:#7a6410; --next:#2e2a12;
  --d-pt:#7a3b3b; --d-cs:#1d4e94; --d-ks:#5b4a8c; --d-kk:#7a4a1c; --d-tc:#4a4f53; --d-none:#2c3338;
  --neg-bg:#3d1d1f; --neg:#ffc2c2; --pos-bg:#183223; --pos:#b4f5c6; --ok-bg:#183223; --ok:#b4f5c6;
  --vac:#3d1d1f; --vac-fg:#ffc2c2; --req:#3a2c14; --req-fg:#ffe08f; --pin:#1c2f4a; --pin-fg:#bcd5ff; --warn:#3a2c14; --warn-fg:#ffe08f;
  color-scheme:dark;
}
html.dark body{background:var(--bg);color:var(--fg)}
html.dark ::placeholder{color:#a9b7be}
html.dark .tab[aria-pressed="true"]{background:#eef2f4;color:#12181b;border-color:#eef2f4}
html.dark thead th{background:#0b0f11;color:#eef2f4}
/* coloured text in boxes and tags: lighter in dark, each keeping its own colour (23.11) */
html.dark .msg.ok,html.dark [style*="#e0f2e3"]{background:#183223!important;color:#b4f5c6!important}
html.dark .msg.bad,html.dark [style*="#fde3e3"]{background:#3d1d1f!important;color:#ffc2c2!important}
html.dark .msg.warn,html.dark .tag,html.dark [style*="#fff1cc"],html.dark [style*="#fff8ec"],html.dark .note{background:#3a2c14!important;color:#ffe08f!important;border-color:#8a6a2a!important}
html.dark [style*="#e3ecfd"]{background:#1c2f4a!important;color:#bcd5ff!important}
html.dark [style*="#eef1f4"]{background:#1f292e!important;color:#eef2f4!important}
html.dark [style*="#f8fafc"],html.dark [style*="background:#fff;"],html.dark [style*="#fffef7"]{background:#1a2226!important;color:var(--fg)!important}
html.dark .card{background:transparent}
html.dark td.c.no{background:#1a2226!important}
html.dark .sync.ok{background:#183223;color:#b4f5c6} html.dark .sync.bad{background:#3d1d1f;color:#ffc2c2} html.dark .sync.busy{background:#1f292e;color:#ccd6db}
html.dark td.c button.q,html.dark td.c button.n,html.dark .sw{color:#fff!important}
html.dark td.c.ng input{background:#12181b;color:#eef2f4;border-color:#6b8f6b}
html.dark td.c.ng input.empty{background:#3a2c14;border-color:#d9a440}
html.dark .ngpick label:has(input:checked){background:#183223;border-color:#4caf50}
html.dark a{color:#8cc0ff}
html.dark img{opacity:.95}
/* weight (23.11): regular, bold, and a third, heavier level */
html.w6 body,html.w6 body *{font-weight:700!important}
html.w7 body,html.w7 body *{font-weight:800!important;-webkit-text-stroke:.35px currentColor}
`;
  const st = document.createElement("style"); st.id = "display-css"; st.textContent = css; (document.head || root).appendChild(st);

  function apply() {
    if (![90, 100, 120].includes(+text.z)) text.z = 100; if (![4, 6, 7].includes(+text.w)) text.w = 4;
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("w6", +text.w === 6); root.classList.toggle("w7", +text.w === 7);
    const z = () => { if (document.body) document.body.style.zoom = text.z / 100; };
    if (document.body) z(); else document.addEventListener("DOMContentLoaded", z, { once: true });
  }
  apply();

  // used by the settings screen and by the soldiers' "⚙ הגדרות"
  window.Display = {
    get: () => ({ theme, z: +text.z, w: +text.w }),
    set(o) {
      if (o.theme) theme = o.theme; if (o.z) text.z = o.z; if (o.w) text.w = o.w;
      try { localStorage.setItem(TH, theme); localStorage.setItem(TX, JSON.stringify(text)); } catch (e) {}
      apply();
    },
    // a small control block. labels: { dark: "שחור" | "תצוגה כהה", heavy: "שמן" | "מודגש מאוד" }
    controls(host, labels) {
      const L = Object.assign({ light: "☀ בהירה", dark: "☾ שחור", heavy: "שמן" }, labels || {});
      const seg = (name, items) => `<div class="dsp-row"><span>${name}</span>${items.map(([k, v, t]) => `<button type="button" class="dsp-b" data-${k}="${v}">${t}</button>`).join("")}</div>`;
      host.innerHTML = seg("תצוגה", [["th", "light", L.light], ["th", "dark", L.dark]]) + seg("גודל טקסט", [["z", 90, "קטן"], ["z", 100, "רגיל"], ["z", 120, "גדול"]])
        + seg("עובי טקסט", [["w", 4, "רגיל"], ["w", 6, "מודגש"], ["w", 7, L.heavy]]);
      const mark = () => { const s = Display.get(); host.querySelectorAll("[data-th]").forEach(b => b.setAttribute("aria-pressed", b.dataset.th === s.theme));
        host.querySelectorAll("[data-z]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.z === s.z)); host.querySelectorAll("[data-w]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.w === s.w)); };
      host.onclick = e => { const b = e.target.closest(".dsp-b"); if (!b) return; Display.set({ theme: b.dataset.th, z: +b.dataset.z || 0, w: +b.dataset.w || 0 }); mark(); };
      mark();
    }
  };
  const ctl = document.createElement("style");
  ctl.textContent = `.dsp-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0}.dsp-row>span{min-width:86px;font-size:.85rem;color:var(--muted);font-weight:600}
.dsp-b{font:inherit;font-size:.9rem;font-weight:700;border:1px solid var(--line);background:var(--soft);color:var(--fg);border-radius:99px;padding:5px 14px;min-height:34px;cursor:pointer}
.dsp-b[aria-pressed="true"]{background:var(--fg);color:var(--bg);border-color:var(--fg)}`;
  (document.head || root).appendChild(ctl);
})();
