"""
Build the corrected, hardened Interactive HTML edition of
« La statistique appliquée à l'entreprise » (KORYXA)
from the preserved original HTML file.
"""
from pathlib import Path
import re

ORIG_HTML = Path(
    r"C:\Users\JUNIORLERICHE\.gemini\antigravity\brain\e1687b24-c26e-4780-955e-2e5851007b8a\scratch\book_originals\la_statistique_appliqu_e_l_entreprise_koryxa_dition_interactive.html"
)
OUT_HTML = Path(
    r"C:\koryxa_formation\backend\assets\books\statistique-appliquee-entreprise\edition_interactive.html"
)

EXTRA_CSS = """
  /* VALIDATION, WARNINGS & MATH TYPOGRAPHY */
  .sim-field input[type="number"].invalid,
  .sim-field input[type="text"].invalid {
    border-color: #B91C1C;
    background: #FEF2F2;
    color: #7F1D1D;
  }
  .sim-error {
    background: #FEF2F2;
    border: 1px solid #FECACA;
    border-left: 4px solid #B91C1C;
    color: #991B1B;
    padding: 10px 14px;
    border-radius: 0 6px 6px 0;
    font-size: 13.5px;
    margin: 10px 0;
    line-height: 1.45;
  }
  .sim-warn {
    background: #FFFBEB;
    border: 1px solid #FDE68A;
    border-left: 4px solid #B45309;
    color: #92400E;
    padding: 10px 14px;
    border-radius: 0 6px 6px 0;
    font-size: 13.5px;
    margin-top: 10px;
    line-height: 1.45;
  }
  .sim-note-ok {
    background: #F0FDF4;
    border: 1px solid #BBF7D0;
    border-left: 4px solid #15803D;
    color: #166534;
    padding: 8px 14px;
    border-radius: 0 6px 6px 0;
    font-size: 13px;
    margin-top: 8px;
    line-height: 1.45;
  }
  .sim-range-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .sim-range-row input[type="number"] {
    width: 82px;
  }
  .math-expr {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    vertical-align: middle;
  }
  .math-frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    vertical-align: middle;
    font-size: 0.92em;
    line-height: 1.15;
    margin: 0 3px;
  }
  .math-frac .num {
    border-bottom: 1.4px solid currentColor;
    padding: 0 4px 1px;
  }
  .math-frac .den {
    padding: 1px 4px 0;
  }
  .math-sqrt {
    display: inline-flex;
    align-items: center;
    vertical-align: middle;
  }
  .math-sqrt-rad {
    font-size: 1.15em;
    line-height: 1;
    margin-right: 1px;
  }
  .math-sqrt-body {
    border-top: 1.4px solid currentColor;
    padding: 1px 4px 0 3px;
  }
  .svg-chart-mount {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  .svg-chart-mount svg {
    min-width: 300px;
  }
  @media (max-width: 600px) {
    .sim-field input[type="number"] { width: 96px; font-size: 15px; }
    .sim-field input[type="range"] { width: 100%; max-width: 240px; }
    .sim-kpi-val { font-size: 17px; }
  }
"""

NEW_SCRIPT = r"""<script>
(function() {
  "use strict";
  const INK = "#1C2430", TEAL = "#2D5F6D", OCHRE = "#C2652E", SLATE = "#4A5A6B", GRID = "#E5E0D8";
  const MAX_SIM_VALUE = 1000000000;
  const tip = document.getElementById("chart-tooltip");

  function fmt(n, dec) {
    const d = dec || 0;
    if (!Number.isFinite(Number(n))) return "—";
    return Number(n).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function validateNumberField(raw, opts) {
    const label = (opts && opts.label) || "ce champ";
    const min = (opts && opts.min !== undefined) ? opts.min : 0;
    const max = (opts && opts.max !== undefined) ? opts.max : MAX_SIM_VALUE;
    const integerOnly = Boolean(opts && opts.integerOnly);
    const trimmed = String(raw === undefined || raw === null ? "" : raw).trim().replace(",", ".");
    if (trimmed === "") {
      return { valid: false, error: `${label} : champ vide. Saisissez un nombre entre ${fmt(min, 0)} et ${fmt(max, 0)}.` };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { valid: false, error: `${label} : valeur non valide (« ${trimmed} »). Saisissez uniquement des chiffres.` };
    }
    if (num < min) {
      return {
        valid: false,
        error: min === 0
          ? `${label} : valeur négative interdite (${fmt(num, 2)}). Saisissez un nombre supérieur ou égal à 0.`
          : `${label} : la valeur doit être supérieure ou égale à ${fmt(min, 0)}.`
      };
    }
    if (num > max) {
      return { valid: false, error: `${label} : nombre trop grand (maximum autorisé : ${fmt(max, 0)}).` };
    }
    if (integerOnly && !Number.isInteger(num)) {
      return { valid: false, error: `${label} : saisissez un nombre entier.` };
    }
    return { valid: true, value: num };
  }

  function showTip(ev, text) {
    if (!tip) return;
    tip.textContent = text;
    tip.classList.add("show");
    const x = (ev.touches ? ev.touches[0].clientX : ev.clientX) || 120;
    const y = (ev.touches ? ev.touches[0].clientY : ev.clientY) || 120;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - 250, x + 12)) + "px";
    tip.style.top = Math.max(10, y - 40) + "px";
  }
  function hideTip() { if (tip) tip.classList.remove("show"); }

  function bindTip(el, text) {
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", text);
    el.classList.add("svg-interactive");
    el.addEventListener("mouseenter", e => showTip(e, text));
    el.addEventListener("mousemove", e => showTip(e, text));
    el.addEventListener("mouseleave", hideTip);
    el.addEventListener("touchstart", e => { showTip(e, text); }, { passive: true });
    el.addEventListener("focus", () => {
      const r = el.getBoundingClientRect();
      showTip({ clientX: r.left + r.width / 2, clientY: r.top }, text);
    });
    el.addEventListener("blur", hideTip);
  }

  function svgEl(tag, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function addHatchDefs(svg, prefix) {
    const pfx = prefix || "h";
    const defs = svgEl("defs");
    const p1 = svgEl("pattern", { id: pfx + "-diag", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" });
    p1.appendChild(svgEl("rect", { width: 8, height: 8, fill: OCHRE }));
    p1.appendChild(svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 8, stroke: INK, "stroke-width": 1.6, opacity: "0.38" }));
    defs.appendChild(p1);
    const p2 = svgEl("pattern", { id: pfx + "-dots", width: 8, height: 8, patternUnits: "userSpaceOnUse" });
    p2.appendChild(svgEl("rect", { width: 8, height: 8, fill: SLATE }));
    p2.appendChild(svgEl("circle", { cx: 4, cy: 4, r: 1.4, fill: "#fff", opacity: "0.45" }));
    defs.appendChild(p2);
    svg.appendChild(defs);
  }

  /* === GENERIC BAR CHART (ZERO-BASED, SAFE FOR ALL-ZERO SERIES) === */
  function drawBarChart(mountId, title, cats, vals, fills, yLabel, suffix, maxY) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    mount.innerHTML = "";
    const safeVals = vals.map(v => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0));
    const maxVal = safeVals.length ? Math.max(...safeVals) : 0;
    const allZero = maxVal === 0;
    const mY = (maxY && maxY > 0) ? maxY : (maxVal > 0 ? Math.ceil(maxVal * 1.22) : 10);

    const W = 640, H = 264, pad = { t: 38, r: 24, b: 48, l: 72 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": title });
    const pfx = "pat-" + mountId;
    addHatchDefs(svg, pfx);
    const resolvedFills = fills.map(f => {
      if (f === "url(#hatch-diag)") return `url(#${pfx}-diag)`;
      if (f === "url(#hatch-dots)") return `url(#${pfx}-dots)`;
      return f;
    });

    svg.appendChild(svgEl("text", { x: W / 2, y: 22, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, title));
    const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;

    for (let i = 0; i <= 4; i++) {
      const v = (mY * i) / 4;
      const y = pad.t + plotH - (v / mY) * plotH;
      svg.appendChild(svgEl("line", { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: GRID, "stroke-width": 1 }));
      svg.appendChild(svgEl("text", { x: pad.l - 8, y: y + 4, "text-anchor": "end", "font-size": 11, fill: SLATE }, fmt(v, 0)));
    }
    svg.appendChild(svgEl("line", { x1: pad.l, y1: pad.t, x2: pad.l, y2: pad.t + plotH, stroke: "#B5BEC7" }));
    svg.appendChild(svgEl("line", { x1: pad.l, y1: pad.t + plotH, x2: W - pad.r, y2: pad.t + plotH, stroke: "#B5BEC7" }));
    if (yLabel) {
      svg.appendChild(svgEl("text", { x: 16, y: pad.t + plotH / 2, "text-anchor": "middle", "font-size": 11, fill: SLATE, transform: `rotate(-90 16 ${pad.t + plotH / 2})` }, yLabel));
    }

    const step = plotW / Math.max(1, cats.length), bw = Math.min(72, step * 0.56);
    cats.forEach((c, i) => {
      const v = safeVals[i] || 0;
      const x = pad.l + i * step + (step - bw) / 2;
      const h = Math.max(0, (v / mY) * plotH);
      const y = pad.t + plotH - h;
      const dec = (suffix === " %" && v % 1 !== 0) ? 1 : 0;
      const rect = svgEl("rect", {
        x, y: h > 0 ? y : pad.t + plotH - 2,
        width: bw, height: h > 0 ? h : 2,
        fill: resolvedFills[i] || TEAL, stroke: INK, "stroke-width": 0.9, rx: 2,
        opacity: h > 0 ? "1" : "0.45"
      });
      bindTip(rect, `${c} : ${fmt(v, dec)}${suffix || ""}`);
      svg.appendChild(rect);
      svg.appendChild(svgEl("text", { x: x + bw / 2, y: (h > 0 ? y : pad.t + plotH) - 7, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: INK }, fmt(v, dec) + (suffix || "")));
      svg.appendChild(svgEl("text", { x: x + bw / 2, y: pad.t + plotH + 20, "text-anchor": "middle", "font-size": 11.5, fill: SLATE }, c));
    });

    if (allZero) {
      svg.appendChild(svgEl("text", {
        x: pad.l + plotW / 2, y: pad.t + plotH / 2,
        "text-anchor": "middle", "font-size": 12, "font-weight": 600, fill: SLATE
      }, "Toutes les valeurs sont nulles (échelle de référence 0 à " + fmt(mY, 0) + ")"));
    }
    mount.appendChild(svg);
  }

  /* === GENERIC LINE CHART WITH LEGEND TOGGLES (ZERO-SAFE) === */
  function drawMultiLine(mountId, title, labels, series, yLabel, maxY) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const active = series.map(() => true);
    const allNums = [];
    series.forEach(s => s.values.forEach(v => { if (Number.isFinite(v)) allNums.push(v); }));
    const maxData = allNums.length ? Math.max(...allNums) : 0;
    const safeMaxY = (maxY && maxY > 0) ? maxY : (maxData > 0 ? Math.ceil(maxData * 1.2) : 10);

    function render() {
      mount.innerHTML = "";
      const W = 640, H = 265, pad = { t: 38, r: 24, b: 42, l: 56 };
      const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": title });
      svg.appendChild(svgEl("text", { x: W / 2, y: 22, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, title));
      const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
      for (let i = 0; i <= 4; i++) {
        const v = (safeMaxY * i) / 4;
        const y = pad.t + plotH - (v / safeMaxY) * plotH;
        svg.appendChild(svgEl("line", { x1: pad.l, y1: y, x2: W - pad.r, y2: y, stroke: GRID }));
        svg.appendChild(svgEl("text", { x: pad.l - 8, y: y + 4, "text-anchor": "end", "font-size": 11, fill: SLATE }, fmt(v, 0)));
      }
      svg.appendChild(svgEl("line", { x1: pad.l, y1: pad.t + plotH, x2: W - pad.r, y2: pad.t + plotH, stroke: "#B5BEC7" }));
      svg.appendChild(svgEl("text", { x: 15, y: pad.t + plotH / 2, "text-anchor": "middle", "font-size": 11, fill: SLATE, transform: `rotate(-90 15 ${pad.t + plotH / 2})` }, yLabel));
      const xPos = idx => pad.l + (labels.length === 1 ? plotW / 2 : (idx / (labels.length - 1)) * plotW);
      const yPos = v => pad.t + plotH - (v / safeMaxY) * plotH;
      labels.forEach((lbl, i) => {
        svg.appendChild(svgEl("text", { x: xPos(i), y: pad.t + plotH + 20, "text-anchor": "middle", "font-size": 11, fill: SLATE }, lbl));
      });
      series.forEach((s, si) => {
        if (!active[si]) return;
        const pts = [];
        s.values.forEach((v, i) => { if (v !== null && v !== undefined && Number.isFinite(v)) pts.push(`${xPos(i)},${yPos(v)}`); });
        if (pts.length > 1) {
          svg.appendChild(svgEl("polyline", {
            points: pts.join(" "), fill: "none", stroke: s.color, "stroke-width": 2.4,
            "stroke-dasharray": s.dash || "none"
          }));
        }
        s.values.forEach((v, i) => {
          if (v === null || v === undefined || !Number.isFinite(v)) return;
          const pt = svgEl("circle", { cx: xPos(i), cy: yPos(v), r: s.pointOnly ? 6 : 4.8, fill: s.color, stroke: "#fff", "stroke-width": 1.3 });
          bindTip(pt, `${s.name} (${labels[i]}) : ${fmt(v, s.dec || 0)}`);
          svg.appendChild(pt);
          if (s.showLabels) {
            svg.appendChild(svgEl("text", { x: xPos(i), y: yPos(v) - 9, "text-anchor": "middle", "font-size": 10.5, "font-weight": 700, fill: INK }, fmt(v, s.dec || 0)));
          }
        });
      });
      mount.appendChild(svg);
      const leg = document.createElement("div");
      leg.className = "chart-legend";
      series.forEach((s, si) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "legend-btn" + (active[si] ? "" : " muted");
        btn.setAttribute("aria-pressed", String(active[si]));
        btn.innerHTML = `<span class="legend-swatch" style="background:${s.color}"></span>${s.name}`;
        btn.addEventListener("click", () => { active[si] = !active[si]; render(); });
        leg.appendChild(btn);
      });
      mount.appendChild(leg);
    }
    render();
  }

  /* === MOUNT ALL 10 BOOK CHARTS === */
  drawBarChart("chart-ch1", "Articles vendus (semaine) : boutique d’Amina", ["Cahiers", "Stylos", "Sacs"], [80, 120, 10], [TEAL, "url(#hatch-diag)", "url(#hatch-dots)"], "Quantité", " articles", 145);
  drawBarChart("chart-ch4", "Moyens de paiement utilisés pour les dix ventes observées", ["Espèces", "Paiement mobile", "Carte"], [6, 3, 1], [TEAL, "url(#hatch-diag)", "url(#hatch-dots)"], "Ventes", " vente(s)", 8);
  drawBarChart("chart-ch5", "Part des livraisons en retard (%)", ["Agence A (20/200)", "Agence B (10/50)"], [10, 20], [TEAL, "url(#hatch-diag)"], "Retards (%)", " %", 25);
  drawMultiLine("chart-ch7", "Ventes quotidiennes : Magasin A vs Magasin B (moyenne : 10)", ["J1", "J2", "J3", "J4", "J5"], [
    { name: "Magasin A (étendue : 2)", values: [9, 10, 10, 10, 11], color: TEAL, showLabels: true },
    { name: "Magasin B (étendue : 16)", values: [2, 5, 10, 15, 18], color: OCHRE, dash: "6,4", showLabels: true },
    { name: "Moyenne commune (10)", values: [10, 10, 10, 10, 10], color: SLATE, dash: "2,3" }
  ], "Articles", 22);
  drawBarChart("chart-ch8", "Évolution des ventes en indice base 100", ["Année 1 (base)", "Année 2", "Année 3"], [100, 125, 150], [SLATE, TEAL, "url(#hatch-diag)"], "Indice", "", 180);

  // Ch 15 Scatter
  (function() {
    const mount = document.getElementById("chart-ch15"); if (!mount) return;
    const W = 640, H = 260, pad = { t: 38, r: 28, b: 44, l: 56 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Nuage de points visiteurs et achats" });
    svg.appendChild(svgEl("text", { x: W / 2, y: 22, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, "Nuage de points : visiteurs et achats (r = +1)"));
    const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
    const xp = x => pad.l + (x / 46) * plotW, yp = y => pad.t + plotH - (y / 10) * plotH;
    for (let y = 0; y <= 10; y += 2) {
      svg.appendChild(svgEl("line", { x1: pad.l, y1: yp(y), x2: W - pad.r, y2: yp(y), stroke: GRID }));
      svg.appendChild(svgEl("text", { x: pad.l - 8, y: yp(y) + 4, "text-anchor": "end", "font-size": 11, fill: SLATE }, y));
    }
    svg.appendChild(svgEl("line", { x1: xp(10), y1: yp(2), x2: xp(40), y2: yp(8), stroke: OCHRE, "stroke-width": 2, "stroke-dasharray": "5,4" }));
    [[10, 2, 1], [20, 4, 2], [30, 6, 3], [40, 8, 4]].forEach(([x, y, j]) => {
      const c = svgEl("circle", { cx: xp(x), cy: yp(y), r: 6.5, fill: TEAL, stroke: "#fff", "stroke-width": 1.4 });
      bindTip(c, `Jour ${j} : ${x} visiteurs, ${y} achats`);
      svg.appendChild(c);
      svg.appendChild(svgEl("text", { x: xp(x), y: yp(y) - 11, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: INK }, `J${j} (${x} ; ${y})`));
    });
    svg.appendChild(svgEl("text", { x: pad.l + plotW / 2, y: H - 10, "text-anchor": "middle", "font-size": 11, fill: SLATE }, "Nombre de visiteurs"));
    svg.appendChild(svgEl("text", { x: 16, y: pad.t + plotH / 2, "text-anchor": "middle", "font-size": 11, fill: SLATE, transform: `rotate(-90 16 ${pad.t + plotH / 2})` }, "Achats"));
    mount.appendChild(svg);
  })();

  // Ch 16 Regression
  (function() {
    const mount = document.getElementById("chart-ch16"); if (!mount) return;
    const W = 640, H = 268, pad = { t: 38, r: 28, b: 44, l: 56 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Régression linéaire simple" });
    svg.appendChild(svgEl("text", { x: W / 2, y: 22, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, "Régression linéaire simple : y = 15 + 1,2 × x"));
    const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
    const xp = x => pad.l + (x / 46) * plotW, yp = y => pad.t + plotH - (y / 80) * plotH;
    for (let y = 0; y <= 80; y += 20) {
      svg.appendChild(svgEl("line", { x1: pad.l, y1: yp(y), x2: W - pad.r, y2: yp(y), stroke: GRID }));
      svg.appendChild(svgEl("text", { x: pad.l - 8, y: yp(y) + 4, "text-anchor": "end", "font-size": 11, fill: SLATE }, y));
    }
    svg.appendChild(svgEl("line", { x1: xp(5), y1: yp(15 + 1.2 * 5), x2: xp(45), y2: yp(15 + 1.2 * 45), stroke: OCHRE, "stroke-width": 2.4 }));
    svg.appendChild(svgEl("line", { x1: xp(30), y1: yp(40), x2: xp(30), y2: yp(51), stroke: INK, "stroke-width": 1.8, "stroke-dasharray": "3,3" }));
    svg.appendChild(svgEl("text", { x: xp(31), y: yp(44), "font-size": 10.5, "font-weight": 700, fill: INK }, "Résidu : −11 min"));
    [[10, 30], [20, 40], [30, 40], [40, 70]].forEach(([x, y]) => {
      const est = 15 + 1.2 * x;
      const c = svgEl("circle", { cx: xp(x), cy: yp(y), r: 6.5, fill: TEAL, stroke: "#fff", "stroke-width": 1.4 });
      bindTip(c, `${x} articles : observé ${y} min, estimé ${fmt(est, 1)} min (résidu ${fmt(y - est, 1)} min)`);
      svg.appendChild(c);
      svg.appendChild(svgEl("text", { x: xp(x), y: y === 40 && x === 30 ? yp(y) + 18 : yp(y) - 10, "text-anchor": "middle", "font-size": 10.5, "font-weight": 700, fill: INK }, `(${x} ; ${y})`));
    });
    svg.appendChild(svgEl("text", { x: pad.l + plotW / 2, y: H - 10, "text-anchor": "middle", "font-size": 11, fill: SLATE }, "Nombre d’articles (x)"));
    svg.appendChild(svgEl("text", { x: 16, y: pad.t + plotH / 2, "text-anchor": "middle", "font-size": 11, fill: SLATE, transform: `rotate(-90 16 ${pad.t + plotH / 2})` }, "Temps (min)"));
    mount.appendChild(svg);
  })();

  drawMultiLine("chart-ch17", "Ventes hebdomadaires et prévisions pour la semaine 7", ["S1", "S2", "S3", "S4", "S5", "S6", "S7"], [
    { name: "Ventes observées", values: [100, 120, 110, 130, 140, 150, null], color: TEAL, showLabels: true },
    { name: "Prévision naïve (S7)", values: [null, null, null, null, null, null, 150], color: OCHRE, pointOnly: true, showLabels: true },
    { name: "Moyenne mobile (S7)", values: [null, null, null, null, null, null, 140], color: SLATE, pointOnly: true, showLabels: true }
  ], "Articles", 180);

  // Ch 19 Control chart
  (function() {
    const mount = document.getElementById("chart-ch19"); if (!mount) return;
    const W = 640, H = 250, pad = { t: 38, r: 24, b: 36, l: 56 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Carte de contrôle colis abîmés" });
    svg.appendChild(svgEl("text", { x: W / 2, y: 22, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: INK }, "Carte de contrôle : part de colis abîmés (réf. 4 %)"));
    const plotW = W - pad.l - pad.r, plotH = H - pad.t - pad.b;
    const yp = v => pad.t + plotH - (v / 10) * plotH;
    svg.appendChild(svgEl("rect", { x: pad.l, y: yp(6.63), width: plotW, height: yp(1.37) - yp(6.63), fill: "#F3EFE8" }));
    [[6.63, OCHRE, "6,4", "Limite haute : 6,63 %"], [4.0, TEAL, "none", "Ligne centrale : 4,00 %"], [1.37, SLATE, "2,3", "Limite basse : 1,37 %"]].forEach(([v, col, dash, lbl]) => {
      svg.appendChild(svgEl("line", { x1: pad.l, y1: yp(v), x2: W - pad.r, y2: yp(v), stroke: col, "stroke-width": 1.8, "stroke-dasharray": dash }));
      svg.appendChild(svgEl("text", { x: W - pad.r - 6, y: yp(v) - 5, "text-anchor": "end", "font-size": 10.5, "font-weight": 600, fill: col }, lbl));
    });
    const pt = svgEl("circle", { cx: pad.l + plotW * 0.3, cy: yp(8.0), r: 7.5, fill: "#B91C1C", stroke: INK, "stroke-width": 1.2 });
    bindTip(pt, "Jour signalé : 40 colis abîmés sur 500 = 8 % (au-delà de la limite haute de 6,63 %)");
    svg.appendChild(pt);
    svg.appendChild(svgEl("text", { x: pad.l + plotW * 0.3 + 14, y: yp(8.0) + 4, "font-size": 11.5, "font-weight": 700, fill: "#991B1B" }, "Alerte : 8 % (40 / 500)"));
    for (let y = 0; y <= 10; y += 2) svg.appendChild(svgEl("text", { x: pad.l - 8, y: yp(y) + 4, "text-anchor": "end", "font-size": 11, fill: SLATE }, y + " %"));
    mount.appendChild(svg);
  })();

  drawBarChart("chart-ch20", "Taux de retard observés (étude complète, Dakar)", ["Transp. A (5/50)", "Ensemble (12/80)", "Transp. B (7/30)"], [10, 15, 23.3], [TEAL, "url(#hatch-dots)", "url(#hatch-diag)"], "Retards (%)", " %", 28);

  /* === PROGRESSIVE STEPPERS === */
  document.querySelectorAll(".calc-stepper").forEach(box => {
    const steps = box.querySelectorAll(".calc-step");
    const counter = box.querySelector(".step-count");
    let shown = 1;
    function update() {
      steps.forEach((s, i) => s.classList.toggle("step-hidden", i >= shown));
      counter.textContent = `${shown} / ${steps.length}`;
    }
    box.querySelector('[data-action="next"]').addEventListener("click", () => { if (shown < steps.length) { shown++; update(); } });
    box.querySelector('[data-action="all"]').addEventListener("click", () => { shown = steps.length; update(); });
    box.querySelector('[data-action="reset"]').addEventListener("click", () => { shown = 1; update(); });
  });

  /* === CORRECTION REVEAL TOGGLES === */
  document.querySelectorAll(".btn-corr").forEach(btn => {
    btn.addEventListener("click", () => {
      const panel = btn.nextElementSibling;
      const open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      panel.hidden = open;
      btn.textContent = open ? "Afficher la correction" : "Masquer la correction";
    });
  });

  /* === SIMULATOR 1: CH 6 MOYENNE / MÉDIANE / ÉTENDUE === */
  (function() {
    const mount = document.getElementById("sim-ch6"); if (!mount) return;
    const orig = [2000, 2000, 3000, 3000, 40000];
    mount.innerHTML = `
      <div class="sim-card">
        <div class="sim-header"><span class="sim-badge">SIMULATION INTERACTIVE · CHAPITRE 6</span><span class="sim-status" id="s6-status">Données d’origine du livre</span></div>
        <h4>Comparez la moyenne et la médiane en modifiant les montants des cinq commandes</h4>
        <div class="sim-inputs" id="s6-inputs"></div>
        <div class="sim-error" id="s6-error" role="alert" hidden></div>
        <button type="button" class="btn-reset" id="s6-reset">Rétablir les données de départ</button>
        <div class="sim-kpis">
          <div class="sim-kpi"><div class="sim-kpi-lbl">Total</div><div class="sim-kpi-val" id="s6-total"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Moyenne</div><div class="sim-kpi-val" id="s6-mean"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Médiane</div><div class="sim-kpi-val" id="s6-med"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Étendue</div><div class="sim-kpi-val" id="s6-range"></div></div>
        </div>
        <div id="s6-chart" class="svg-chart-mount"></div>
        <div class="sim-conclusion" id="s6-conc"></div>
      </div>`;
    const inputs = document.getElementById("s6-inputs");
    const errBox = document.getElementById("s6-error");
    orig.forEach((v, i) => {
      const w = document.createElement("label"); w.className = "sim-field";
      w.innerHTML = `Commande ${i + 1} (FCFA)<input type="number" min="0" max="${MAX_SIM_VALUE}" step="500" value="${v}" data-i="${i}" aria-label="Montant de la commande ${i + 1} en FCFA">`;
      inputs.appendChild(w);
    });

    function update() {
      const allInputs = Array.from(inputs.querySelectorAll("input"));
      const parsed = [];
      const errors = [];
      allInputs.forEach((inp, i) => {
        const res = validateNumberField(inp.value, { label: `Commande ${i + 1}`, min: 0, max: MAX_SIM_VALUE });
        inp.classList.toggle("invalid", !res.valid);
        inp.setAttribute("aria-invalid", String(!res.valid));
        if (!res.valid) errors.push(res.error);
        else parsed.push(res.value);
      });

      if (errors.length > 0) {
        errBox.hidden = false;
        errBox.textContent = errors[0];
        document.getElementById("s6-status").textContent = "Saisie invalide à corriger";
        document.getElementById("s6-status").className = "sim-status modified";
        ["s6-total", "s6-mean", "s6-med", "s6-range"].forEach(id => { document.getElementById(id).textContent = "—"; });
        document.getElementById("s6-conc").textContent = "Corrigez la saisie signalée ci-dessus pour recalculer les indicateurs et le graphique.";
        return;
      }

      errBox.hidden = true;
      errBox.textContent = "";
      const sum = parsed.reduce((a, b) => a + b, 0);
      const mean = sum / parsed.length;
      const sorted = [...parsed].sort((a, b) => a - b);
      const med = sorted[2];
      const rng = sorted[4] - sorted[0];
      const diff = Math.abs(mean - med);
      const isMod = parsed.some((v, i) => v !== orig[i]);

      document.getElementById("s6-status").textContent = isMod ? "Valeurs modifiées par vous" : "Données d’origine du livre";
      document.getElementById("s6-status").className = "sim-status" + (isMod ? " modified" : "");
      document.getElementById("s6-total").textContent = fmt(sum, 0) + " FCFA";
      document.getElementById("s6-mean").textContent = fmt(mean, 0) + " FCFA";
      document.getElementById("s6-med").textContent = fmt(med, 0) + " FCFA";
      document.getElementById("s6-range").textContent = fmt(rng, 0) + " FCFA";

      drawBarChart("s6-chart", "Montants des cinq commandes (FCFA)", ["C1", "C2", "C3", "C4", "C5"], parsed, [TEAL, TEAL, TEAL, TEAL, OCHRE], "FCFA", " F");

      if (sum === 0) {
        document.getElementById("s6-conc").textContent =
          "Toutes les commandes sont à 0 FCFA : le total, la moyenne, la médiane et l’étendue valent 0 FCFA.";
      } else {
        document.getElementById("s6-conc").textContent =
          `Pour ces 5 commandes (de ${fmt(sorted[0], 0)} à ${fmt(sorted[4], 0)} FCFA), la moyenne vaut ${fmt(mean, 0)} FCFA, la médiane vaut ${fmt(med, 0)} FCFA (écart de ${fmt(diff, 0)} FCFA) et l’étendue vaut ${fmt(rng, 0)} FCFA. La comparaison entre moyenne et médiane donne un repère descriptif mais ne suffit pas à elle seule à prouver qu’une répartition est équilibrée ni qu’une seule valeur extrême explique l’écart : il faut toujours observer l’ensemble des cinq montants.`;
      }
    }

    inputs.addEventListener("input", update);
    document.getElementById("s6-reset").addEventListener("click", () => {
      inputs.querySelectorAll("input").forEach((inp, i) => { inp.value = orig[i]; });
      update();
    });
    update();
  })();

  /* === SIMULATOR 2: CH 7 DISPERSION === */
  (function() {
    const mount = document.getElementById("sim-ch7"); if (!mount) return;
    const orig = [2, 5, 10, 15, 18];
    mount.innerHTML = `
      <div class="sim-card">
        <div class="sim-header"><span class="sim-badge">SIMULATION INTERACTIVE · CHAPITRE 7</span><span class="sim-status" id="s7-status">Données d’origine (Magasin B)</span></div>
        <h4>Modifiez les ventes du magasin B pour observer l’évolution des indicateurs de dispersion</h4>
        <div class="sim-inputs" id="s7-inputs"></div>
        <div class="sim-error" id="s7-error" role="alert" hidden></div>
        <button type="button" class="btn-reset" id="s7-reset">Rétablir les données de départ</button>
        <div class="sim-kpis">
          <div class="sim-kpi"><div class="sim-kpi-lbl">Moyenne</div><div class="sim-kpi-val" id="s7-mean"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Étendue</div><div class="sim-kpi-val" id="s7-range"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Variance (pop.)</div><div class="sim-kpi-val" id="s7-var"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Écart-type</div><div class="sim-kpi-val" id="s7-sd"></div></div>
        </div>
        <div class="sim-conclusion" id="s7-conc"></div>
      </div>`;
    const inputs = document.getElementById("s7-inputs");
    const errBox = document.getElementById("s7-error");
    orig.forEach((v, i) => {
      const w = document.createElement("label"); w.className = "sim-field";
      w.innerHTML = `Jour ${i + 1} (articles)<input type="number" min="0" max="${MAX_SIM_VALUE}" step="1" value="${v}" data-i="${i}" aria-label="Ventes du jour ${i + 1} en articles">`;
      inputs.appendChild(w);
    });

    function update() {
      const allInputs = Array.from(inputs.querySelectorAll("input"));
      const parsed = [];
      const errors = [];
      allInputs.forEach((inp, i) => {
        const res = validateNumberField(inp.value, { label: `Jour ${i + 1}`, min: 0, max: MAX_SIM_VALUE });
        inp.classList.toggle("invalid", !res.valid);
        inp.setAttribute("aria-invalid", String(!res.valid));
        if (!res.valid) errors.push(res.error);
        else parsed.push(res.value);
      });

      if (errors.length > 0) {
        errBox.hidden = false;
        errBox.textContent = errors[0];
        document.getElementById("s7-status").textContent = "Saisie invalide à corriger";
        document.getElementById("s7-status").className = "sim-status modified";
        ["s7-mean", "s7-range", "s7-var", "s7-sd"].forEach(id => { document.getElementById(id).textContent = "—"; });
        document.getElementById("s7-conc").textContent = "Corrigez la saisie signalée ci-dessus pour recalculer la moyenne, l’étendue et l’écart-type.";
        return;
      }

      errBox.hidden = true;
      errBox.textContent = "";
      const mean = parsed.reduce((a, b) => a + b, 0) / parsed.length;
      const variance = parsed.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / parsed.length;
      const sd = Math.sqrt(variance);
      const rng = Math.max(...parsed) - Math.min(...parsed);
      const isMod = parsed.some((v, i) => v !== orig[i]);

      document.getElementById("s7-status").textContent = isMod ? "Valeurs modifiées par vous" : "Données d’origine (Magasin B)";
      document.getElementById("s7-status").className = "sim-status" + (isMod ? " modified" : "");
      document.getElementById("s7-mean").textContent = fmt(mean, 2) + " articles";
      document.getElementById("s7-range").textContent = fmt(rng, 0) + " articles";
      document.getElementById("s7-var").textContent = fmt(variance, 2) + " articles²";
      document.getElementById("s7-sd").textContent = fmt(sd, 2) + " articles";

      document.getElementById("s7-conc").textContent =
        `Moyenne : ${fmt(mean, 2)} articles par jour ; étendue : ${fmt(rng, 0)} articles ; écart-type : ${fmt(sd, 2)} articles. L’importance pratique de cette dispersion ne dépend pas d’un seuil fixe : elle s’apprécie au regard du niveau moyen des ventes, de la capacité de stock et du contexte de l’entreprise.`;
    }

    inputs.addEventListener("input", update);
    document.getElementById("s7-reset").addEventListener("click", () => {
      inputs.querySelectorAll("input").forEach((inp, i) => { inp.value = orig[i]; });
      update();
    });
    update();
  })();

  /* === SIMULATOR 3: CH 12 INTERVALLE DE CONFIANCE 95% === */
  (function() {
    const mount = document.getElementById("sim-ch12"); if (!mount) return;
    mount.innerHTML = `
      <div class="sim-card">
        <div class="sim-header"><span class="sim-badge">SIMULATION INTERACTIVE · CHAPITRE 12</span><span class="sim-status" id="s12-status">Données d’origine (p = 60 %, n = 400)</span></div>
        <h4>Explorez comment la taille d’échantillon et la proportion influencent la marge d’incertitude</h4>
        <div class="sim-inputs">
          <label class="sim-field">Proportion observée (p, en %)
            <div class="sim-range-row">
              <input type="range" id="s12-p" min="1" max="99" step="1" value="60" aria-label="Curseur proportion observée en pourcentage">
              <input type="number" id="s12-p-num" min="0" max="100" step="1" value="60" aria-label="Valeur exacte de la proportion observée en pourcentage">
            </div>
          </label>
          <label class="sim-field">Taille de l’échantillon (n)
            <div class="sim-range-row">
              <input type="range" id="s12-n" min="10" max="2000" step="10" value="400" aria-label="Curseur taille d’échantillon">
              <input type="number" id="s12-n-num" min="1" max="1000000" step="10" value="400" aria-label="Valeur exacte de la taille d’échantillon">
            </div>
          </label>
        </div>
        <div class="sim-error" id="s12-error" role="alert" hidden></div>
        <button type="button" class="btn-reset" id="s12-reset">Rétablir p = 60 % et n = 400</button>
        <div class="sim-kpis">
          <div class="sim-kpi"><div class="sim-kpi-lbl">Marge approchée (95 %)</div><div class="sim-kpi-val" id="s12-m"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Limite basse</div><div class="sim-kpi-val" id="s12-lo"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Limite haute</div><div class="sim-kpi-val" id="s12-hi"></div></div>
        </div>
        <div class="sim-conclusion" id="s12-conc"></div>
        <div id="s12-cond"></div>
      </div>`;
    const pRange = document.getElementById("s12-p"), pNum = document.getElementById("s12-p-num");
    const nRange = document.getElementById("s12-n"), nNum = document.getElementById("s12-n-num");
    const errBox = document.getElementById("s12-error");
    const condBox = document.getElementById("s12-cond");

    function update() {
      const pCheck = validateNumberField(pNum.value, { label: "Proportion observée (p)", min: 0, max: 100 });
      const nCheck = validateNumberField(nNum.value, { label: "Taille de l’échantillon (n)", min: 1, max: 1000000, integerOnly: true });
      pNum.classList.toggle("invalid", !pCheck.valid);
      pNum.setAttribute("aria-invalid", String(!pCheck.valid));
      nNum.classList.toggle("invalid", !nCheck.valid);
      nNum.setAttribute("aria-invalid", String(!nCheck.valid));

      if (!pCheck.valid || !nCheck.valid) {
        errBox.hidden = false;
        errBox.textContent = !pCheck.valid ? pCheck.error : nCheck.error;
        document.getElementById("s12-status").textContent = "Saisie invalide à corriger";
        document.getElementById("s12-status").className = "sim-status modified";
        ["s12-m", "s12-lo", "s12-hi"].forEach(id => { document.getElementById(id).textContent = "—"; });
        document.getElementById("s12-conc").textContent = "Corrigez la saisie signalée ci-dessus pour calculer l’intervalle.";
        condBox.className = "";
        condBox.textContent = "";
        return;
      }

      errBox.hidden = true;
      errBox.textContent = "";
      const pPct = pCheck.value;
      const p = pPct / 100;
      const n = nCheck.value;
      const isMod = (pPct !== 60 || n !== 400);

      document.getElementById("s12-status").textContent = isMod ? `Valeurs modifiées (p = ${fmt(pPct, 1)} %, n = ${fmt(n, 0)})` : "Données d’origine (p = 60 %, n = 400)";
      document.getElementById("s12-status").className = "sim-status" + (isMod ? " modified" : "");

      const m = 1.96 * Math.sqrt((p * (1 - p)) / n) * 100;
      const lo = Math.max(0, pPct - m), hi = Math.min(100, pPct + m);
      const np = n * p, nq = n * (1 - p);
      const condOk = (np >= 10 && nq >= 10 && n >= 30);

      document.getElementById("s12-m").textContent = "± " + fmt(m, 1) + " pt";
      document.getElementById("s12-lo").textContent = fmt(lo, 1) + " %";
      document.getElementById("s12-hi").textContent = fmt(hi, 1) + " %";

      if (!condOk) {
        document.getElementById("s12-conc").textContent =
          `Calcul brut de la formule approchée : de ${fmt(lo, 1)} % à ${fmt(hi, 1)} % (marge de ± ${fmt(m, 1)} points). Attention : les conditions d’utilisation de cette approximation ne sont pas réunies ici.`;
        condBox.className = "sim-warn";
        condBox.textContent =
          `Avertissement méthode approchée : n × p = ${fmt(np, 1)} et n × (1 − p) = ${fmt(nq, 1)} (avec n = ${fmt(n, 0)}). Cette formule approchée exige en pratique n ≥ 30, n × p ≥ 10 et n × (1 − p) ≥ 10 sur un échantillon représentatif. En dehors de ces conditions, cet intervalle n’est pas fiable.`;
      } else {
        document.getElementById("s12-conc").textContent =
          `Intervalle de confiance approché à 95 % : de ${fmt(lo, 1)} % à ${fmt(hi, 1)} % (marge d’incertitude de ± ${fmt(m, 1)} points autour de ${fmt(pPct, 1)} %).`;
        condBox.className = "sim-note-ok";
        condBox.textContent =
          `Conditions de l’approximation vérifiées : n = ${fmt(n, 0)} ≥ 30, n × p = ${fmt(np, 1)} ≥ 10 et n × (1 − p) = ${fmt(nq, 1)} ≥ 10 (sous réserve d’un échantillon aléatoire et représentatif).`;
      }
    }

    pRange.addEventListener("input", () => { pNum.value = pRange.value; update(); });
    pNum.addEventListener("input", () => {
      const v = Number(pNum.value);
      if (Number.isFinite(v)) pRange.value = String(Math.min(99, Math.max(1, v)));
      update();
    });
    nRange.addEventListener("input", () => { nNum.value = nRange.value; update(); });
    nNum.addEventListener("input", () => {
      const v = Number(nNum.value);
      if (Number.isFinite(v)) nRange.value = String(Math.min(2000, Math.max(10, v)));
      update();
    });
    document.getElementById("s12-reset").addEventListener("click", () => {
      pRange.value = "60"; pNum.value = "60";
      nRange.value = "400"; nNum.value = "400";
      update();
    });
    update();
  })();

  /* === SIMULATOR 4: CH 17 PRÉVISIONS POUR S7 === */
  (function() {
    const mount = document.getElementById("sim-ch17"); if (!mount) return;
    const orig = [130, 140, 150];
    mount.innerHTML = `
      <div class="sim-card">
        <div class="sim-header"><span class="sim-badge">SIMULATION INTERACTIVE · CHAPITRE 17</span><span class="sim-status" id="s17-status">Données d’origine (S4 à S6)</span></div>
        <h4>Comparez les trois prévisions pour la semaine S7</h4>
        <div class="sim-inputs" id="s17-inputs"></div>
        <div class="sim-inputs">
          <label class="sim-field">Poids donné à S6 (α) : <strong id="s17-a-lbl">30 %</strong><input type="range" id="s17-a" min="10" max="90" step="5" value="30" aria-label="Poids alpha donné à la semaine 6"></label>
          <label class="sim-field">Prévision précédente pour S6 (articles)<input type="number" id="s17-prev" value="130" min="0" max="${MAX_SIM_VALUE}" step="5" aria-label="Prévision précédente pour S6 en articles"></label>
        </div>
        <div class="sim-error" id="s17-error" role="alert" hidden></div>
        <button type="button" class="btn-reset" id="s17-reset">Rétablir les données de départ</button>
        <div class="sim-kpis">
          <div class="sim-kpi"><div class="sim-kpi-lbl">Prévision naïve (S7)</div><div class="sim-kpi-val" id="s17-naive"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Moyenne mobile (S7)</div><div class="sim-kpi-val" id="s17-ma"></div></div>
          <div class="sim-kpi"><div class="sim-kpi-lbl">Lissage simple (S7)</div><div class="sim-kpi-val" id="s17-exp"></div></div>
        </div>
        <div class="sim-conclusion" id="s17-conc"></div>
      </div>`;
    const inputs = document.getElementById("s17-inputs");
    const errBox = document.getElementById("s17-error");
    orig.forEach((v, i) => {
      const w = document.createElement("label"); w.className = "sim-field";
      w.innerHTML = `Ventes S${i + 4} (articles)<input type="number" min="0" max="${MAX_SIM_VALUE}" step="5" value="${v}" data-i="${i}" aria-label="Ventes observées en semaine ${i + 4}">`;
      inputs.appendChild(w);
    });
    const aIn = document.getElementById("s17-a"), prevIn = document.getElementById("s17-prev");

    function update() {
      const allInputs = Array.from(inputs.querySelectorAll("input"));
      const parsed = [];
      const errors = [];
      allInputs.forEach((inp, i) => {
        const res = validateNumberField(inp.value, { label: `Ventes S${i + 4}`, min: 0, max: MAX_SIM_VALUE });
        inp.classList.toggle("invalid", !res.valid);
        inp.setAttribute("aria-invalid", String(!res.valid));
        if (!res.valid) errors.push(res.error);
        else parsed.push(res.value);
      });
      const prevCheck = validateNumberField(prevIn.value, { label: "Prévision précédente pour S6", min: 0, max: MAX_SIM_VALUE });
      prevIn.classList.toggle("invalid", !prevCheck.valid);
      prevIn.setAttribute("aria-invalid", String(!prevCheck.valid));
      if (!prevCheck.valid) errors.push(prevCheck.error);

      document.getElementById("s17-a-lbl").textContent = aIn.value + " %";

      if (errors.length > 0) {
        errBox.hidden = false;
        errBox.textContent = errors[0];
        document.getElementById("s17-status").textContent = "Saisie invalide à corriger";
        document.getElementById("s17-status").className = "sim-status modified";
        ["s17-naive", "s17-ma", "s17-exp"].forEach(id => { document.getElementById(id).textContent = "—"; });
        document.getElementById("s17-conc").textContent = "Corrigez la saisie signalée ci-dessus pour calculer les prévisions pour S7.";
        return;
      }

      errBox.hidden = true;
      errBox.textContent = "";
      const a = Number(aIn.value) / 100;
      const prev = prevCheck.value;
      const naive = parsed[2];
      const ma = (parsed[0] + parsed[1] + parsed[2]) / 3;
      const exp = a * parsed[2] + (1 - a) * prev;
      const isMod = parsed.some((v, i) => v !== orig[i]) || a !== 0.3 || prev !== 130;

      document.getElementById("s17-status").textContent = isMod ? "Valeurs modifiées par vous" : "Données d’origine (S4 à S6)";
      document.getElementById("s17-status").className = "sim-status" + (isMod ? " modified" : "");
      document.getElementById("s17-naive").textContent = fmt(naive, 0) + " articles";
      document.getElementById("s17-ma").textContent = fmt(ma, 1) + " articles";
      document.getElementById("s17-exp").textContent = fmt(exp, 1) + " articles";
      document.getElementById("s17-conc").textContent =
        `Prévisions pour S7 : la prévision naïve pour S7 vaut ${fmt(naive, 0)} articles (elle reprend la valeur observée en S6), la moyenne mobile sur S4, S5 et S6 prévoit ${fmt(ma, 1)} articles pour S7, et le lissage exponentiel simple (α = ${aIn.value} %) prévoit ${fmt(exp, 1)} articles pour S7.`;
    }

    inputs.addEventListener("input", update);
    aIn.addEventListener("input", update);
    prevIn.addEventListener("input", update);
    document.getElementById("s17-reset").addEventListener("click", () => {
      inputs.querySelectorAll("input").forEach((inp, i) => { inp.value = orig[i]; });
      aIn.value = "30"; prevIn.value = "130";
      update();
    });
    update();
  })();

  /* === SIDEBAR SEARCH, MOBILE DRAWER & GLOSSARY FILTER === */
  const navSearch = document.getElementById("nav-search");
  if (navSearch) {
    navSearch.addEventListener("input", () => {
      const q = navSearch.value.trim().toLowerCase();
      document.querySelectorAll("#nav-list a").forEach(a => {
        a.style.display = !q || a.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }
  const gFilter = document.getElementById("glossary-filter");
  if (gFilter) {
    gFilter.addEventListener("input", () => {
      const q = gFilter.value.trim().toLowerCase();
      document.querySelectorAll("#glossary-list .gloss-item").forEach(el => {
        el.style.display = !q || (el.dataset.term || "").includes(q) || el.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }
  const menuBtn = document.getElementById("menu-toggle"), sidebar = document.getElementById("sidebar");
  if (menuBtn && sidebar) {
    menuBtn.addEventListener("click", () => {
      const open = sidebar.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    sidebar.addEventListener("click", e => {
      if (e.target.tagName === "A" && window.innerWidth <= 900) {
        sidebar.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false");
      }
    });
  }
})();
</script>"""


def improve_math_typography(html_body: str) -> str:
    # Subscripts H0, H1, Q1, Q3 (in body text only)
    html_body = re.sub(r"\bH0\b", "H<sub>0</sub>", html_body)
    html_body = re.sub(r"\bH1\b", "H<sub>1</sub>", html_body)
    html_body = re.sub(r"\bQ1\b", "Q<sub>1</sub>", html_body)
    html_body = re.sub(r"\bQ3\b", "Q<sub>3</sub>", html_body)

    # Clean inline fraction + square root for margin of error formula while preserving French text
    margin_expr = (
        '<span class="math-expr">1,96 × '
        '<span class="math-sqrt"><span class="math-sqrt-rad">√</span>'
        '<span class="math-sqrt-body"><span class="math-frac">'
        '<span class="num">p × (1 − p)</span><span class="den">n</span>'
        "</span></span></span></span>"
    )
    html_body = html_body.replace(
        "<p>Marge ≈ 1,96 × racine carrée de [p × (1 − p) ÷ n].</p>",
        f'<div class="formula">Marge ≈ {margin_expr}</div>'
        "<p><small>Autrement dit : 1,96 multiplié par la racine carrée de [p × (1 − p) ÷ n].</small></p>",
    )
    html_body = html_body.replace(
        "<p>Marge approchée à 95 % = 1,96 × racine carrée de [p × (1 − p) ÷ n].</p>",
        f'<div class="formula">Marge approchée à 95 % = {margin_expr}</div>',
    )
    # Also improve the two formula blocks with √[...]
    html_body = html_body.replace(
        '<div class="formula">√[(2,5 ÷ 5) + (2,5 ÷ 5)] = 1 minute.</div>',
        '<div class="formula"><span class="math-expr">'
        '<span class="math-sqrt"><span class="math-sqrt-rad">√</span>'
        '<span class="math-sqrt-body">'
        '<span class="math-frac"><span class="num">2,5</span><span class="den">5</span></span>'
        ' + <span class="math-frac"><span class="num">2,5</span><span class="den">5</span></span>'
        "</span></span> = 1 minute.</span></div>",
    )
    html_body = html_body.replace(
        '<div class="formula">1,96 × √[0,80 × 0,20 ÷ 100].</div>',
        '<div class="formula"><span class="math-expr">1,96 × '
        '<span class="math-sqrt"><span class="math-sqrt-rad">√</span>'
        '<span class="math-sqrt-body"><span class="math-frac">'
        '<span class="num">0,80 × 0,20</span><span class="den">100</span>'
        "</span></span></span></span></div>",
    )
    return html_body


def main() -> None:
    raw = ORIG_HTML.read_text(encoding="utf-8")
    script_idx = raw.index("<script>")
    before_script = raw[:script_idx]

    # Inject extra CSS before </style>
    assert "</style>" in before_script
    before_script = before_script.replace("</style>", EXTRA_CSS + "\n</style>", 1)

    # Apply math typography improvements in body only
    body_idx = before_script.index("<body>")
    head_part = before_script[:body_idx]
    body_part = improve_math_typography(before_script[body_idx:])

    final_html = head_part + body_part + NEW_SCRIPT + "\n</body>\n</html>\n"
    OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    OUT_HTML.write_text(final_html, encoding="utf-8")
    print(f"Interactive HTML written: {OUT_HTML} ({len(final_html):,} bytes)")
    # Sanity checks
    assert "H<sub>0</sub>" in final_html and "Q<sub>1</sub>" in final_html
    assert "une valeur extrême tire la moyenne" not in final_html
    assert "très régulières" not in final_html
    assert "Naïve (S6)" not in final_html
    assert "Prévision naïve (S7)" in final_html
    assert "Lomé" in final_html and "Niamey" in final_html and "Bamako" in final_html
    print("All interactive HTML static assertions passed!")


if __name__ == "__main__":
    main()
