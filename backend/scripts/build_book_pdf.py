"""
Rebuild a clean, editable HTML/CSS print source for
« La statistique appliquée à l'entreprise » (KORYXA)
and export a balanced, publication-grade PDF via Headless Chrome
with a 2-pass verified Table of Contents (Sommaire).
"""
from __future__ import annotations

import base64
import re
import subprocess
from pathlib import Path
from bs4 import BeautifulSoup
import pymupdf

INTERACTIVE_HTML = Path(
    r"C:\koryxa_formation\backend\assets\books\statistique-appliquee-entreprise\edition_interactive.html"
)
COVER_PNG = Path(
    r"C:\koryxa_formation\backend\assets\books\statistique-appliquee-entreprise\cover_flat.png"
)
OUT_DIR = Path(
    r"C:\koryxa_formation\backend\assets\books\statistique-appliquee-entreprise"
)
PRINT_SOURCE_HTML = OUT_DIR / "book_print_source.html"
OUT_PDF = OUT_DIR / "La_statistique_appliquee_a_l_entreprise_KORYXA.pdf"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

PRINT_CSS = """
  :root {
    --ink: #1C2430;
    --slate: #364556;
    --muted: #5F6B78;
    --teal: #2D5F6D;
    --teal-soft: #F3F8F9;
    --ochre: #C2652E;
    --cream: #FCF9F4;
    --border: #DFD6C9;
  }
  @page {
    size: A4;
    margin: 15mm 14mm 17mm 14mm;
    @top-left {
      content: "LA STATISTIQUE APPLIQUÉE À L’ENTREPRISE";
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
      font-size: 7.5pt;
      font-weight: 600;
      letter-spacing: 0.08em;
      color: #7A8694;
    }
    @top-right {
      content: "KORYXA";
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
      font-size: 7.5pt;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #2D5F6D;
    }
    @bottom-center {
      content: counter(page);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
      font-size: 8.5pt;
      font-weight: 600;
      color: #4A5A6B;
    }
  }
  @page cover {
    margin: 0;
    @top-left { content: none; }
    @top-right { content: none; }
    @bottom-center { content: none; }
  }
  @page backcover {
    margin: 0;
    @top-left { content: none; }
    @top-right { content: none; }
    @bottom-center { content: none; }
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
    font-size: 9.8pt;
    line-height: 1.48;
    color: var(--ink);
    background: #FFFFFF;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* COVER PAGE */
  .cover-page {
    page: cover;
    width: 210mm;
    height: 297mm;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
  }
  .cover-page img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  /* SOMMAIRE (TOC) */
  .toc-page {
    page-break-after: always;
    break-after: page;
  }
  .toc-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 20pt;
    color: var(--ink);
    border-bottom: 2.5px solid var(--ochre);
    padding-bottom: 6px;
    margin: 0 0 12px;
  }
  .toc-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .toc-item {
    display: flex;
    align-items: baseline;
    gap: 6px;
    padding: 2px 0;
    font-size: 8.8pt;
    line-height: 1.32;
  }
  .toc-item.toc-part {
    margin-top: 7px;
    padding-top: 4px;
    border-top: 1px solid #ECE6DC;
    font-weight: 800;
    color: var(--ochre);
    font-size: 9pt;
    letter-spacing: 0.03em;
  }
  .toc-item.toc-ch {
    padding-left: 10px;
    color: var(--ink);
  }
  .toc-item.toc-ex {
    padding-left: 16px;
    font-style: italic;
    color: var(--slate);
    font-size: 8.3pt;
  }
  .toc-item.toc-front {
    font-weight: 600;
    color: var(--teal);
  }
  .toc-dots {
    flex: 1;
    border-bottom: 1px dotted #C8C0B4;
    margin: 0 4px;
    position: relative;
    top: -3px;
  }
  .toc-pg {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink);
    min-width: 22px;
    text-align: right;
  }

  /* SECTIONS & NATURAL FLOW */
  .book-section {
    margin: 0 0 14px;
    padding: 0;
  }
  .book-section.section-break {
    page-break-before: always;
    break-before: page;
  }
  .part-banner {
    page-break-before: always;
    break-before: page;
    background: var(--cream);
    border: 1px solid var(--border);
    border-left: 5px solid var(--ochre);
    border-radius: 6px;
    padding: 18px 20px;
    margin-bottom: 16px;
    break-inside: avoid;
  }
  .part-num {
    font-size: 8.5pt;
    font-weight: 800;
    letter-spacing: 0.18em;
    color: var(--ochre);
    margin-bottom: 4px;
  }
  .part-banner h1 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 19pt;
    line-height: 1.18;
    margin: 0 0 8px;
    color: var(--ink);
  }
  .part-intro {
    color: var(--slate);
    font-size: 9.8pt;
    margin: 0 0 10px;
  }
  .part-ch-list {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .part-ch-pill {
    font-size: 8.2pt;
    color: var(--ink);
    background: #fff;
    border: 1px solid var(--border);
    padding: 3px 8px;
    border-radius: 999px;
    text-decoration: none;
  }

  /* CHAPTERS */
  .chapter-section {
    margin-top: 18px;
    padding-top: 6px;
  }
  .chapter-kicker {
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 0.16em;
    color: var(--ochre);
    margin-bottom: 2px;
    break-after: avoid;
  }
  .chapter-header {
    border-bottom: 2px solid var(--ink);
    padding-bottom: 6px;
    margin-bottom: 11px;
    break-after: avoid;
    page-break-after: avoid;
  }
  .chapter-header h2, .editorial-h2 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 14.5pt;
    line-height: 1.22;
    margin: 0;
    color: var(--ink);
  }
  .editorial-h2 {
    border-bottom: 2px solid var(--ochre);
    padding-bottom: 5px;
    margin: 0 0 10px;
    break-after: avoid;
    page-break-after: avoid;
  }
  h3.subsec {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 11.2pt;
    color: var(--teal);
    margin: 12px 0 5px;
    break-after: avoid;
    page-break-after: avoid;
  }
  p { margin: 0 0 6.5px; orphans: 3; widows: 3; }
  ul { margin: 4px 0 8px; padding-left: 18px; }
  li { margin-bottom: 2.5px; }

  /* FORMULAS & MATH TYPOGRAPHY */
  .formula {
    background: #F6F4EF;
    border-left: 3px solid var(--teal);
    padding: 5px 10px;
    margin: 5px 0;
    font-weight: 600;
    font-size: 9.4pt;
    border-radius: 0 4px 4px 0;
    break-inside: avoid;
  }
  .math-expr {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    vertical-align: middle;
  }
  .math-frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    vertical-align: middle;
    font-size: 0.9em;
    line-height: 1.1;
    margin: 0 3px;
  }
  .math-frac .num { border-bottom: 1.2px solid currentColor; padding: 0 3px 1px; }
  .math-frac .den { padding: 1px 3px 0; }
  .math-sqrt { display: inline-flex; align-items: center; vertical-align: middle; }
  .math-sqrt-rad { font-size: 1.15em; line-height: 1; margin-right: 1px; }
  .math-sqrt-body { border-top: 1.2px solid currentColor; padding: 1px 3px 0 2px; }

  .editorial-quote {
    font-family: Georgia, "Times New Roman", serif;
    font-style: italic;
    font-size: 10.5pt;
    border-left: 3px solid var(--ochre);
    padding: 3px 0 3px 11px;
    margin: 7px 0 9px;
    color: var(--slate);
  }

  /* 2-COL APPLICATION BLOCK (Situation left, Calculation right, Interpretation full width) */
  .box-application {
    background: var(--teal-soft);
    border-left: 3.5px solid var(--teal);
    padding: 10px 12px;
    margin: 10px 0;
    border-radius: 0 6px 6px 0;
  }
  .box-label {
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    color: var(--teal);
    break-after: avoid;
  }
  .app-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 11pt;
    color: var(--teal);
    margin: 2px 0 8px;
    break-after: avoid;
  }
  .app-grid {
    display: grid;
    grid-template-columns: 0.92fr 1.08fr;
    gap: 11px;
    align-items: start;
  }
  .app-col-calc {
    background: #fff;
    border: 1px solid #D3E1E5;
    border-radius: 5px;
    padding: 8px 10px;
  }
  .app-interp {
    margin-top: 8px;
    padding-top: 7px;
    border-top: 1px solid #CEE0E5;
  }
  .mini-label {
    font-size: 7.3pt;
    font-weight: 800;
    letter-spacing: 0.12em;
    color: var(--teal);
    margin-bottom: 4px;
    break-after: avoid;
  }
  .step-text { margin-bottom: 4px; font-size: 9.2pt; }
  .step-hidden { display: block !important; }

  /* BOXES: REMEMBER, EXERCISE, CORRECTION */
  .box-remember {
    background: var(--cream);
    border: 1px solid var(--border);
    border-top: 2.5px solid var(--ochre);
    padding: 9px 12px;
    margin: 10px 0;
    border-radius: 5px;
    break-inside: avoid;
  }
  .box-label-ochre {
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    color: var(--ochre);
    margin-bottom: 4px;
    break-after: avoid;
  }
  .box-exercise {
    background: #FAFBFD;
    border: 1px solid #D5DCE4;
    border-left: 3.5px solid var(--ink);
    padding: 9px 12px;
    margin: 9px 0 6px;
    border-radius: 0 5px 5px 0;
  }
  .box-label-slate {
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    color: var(--ink);
    margin-bottom: 4px;
    break-after: avoid;
  }
  .corr-wrap { margin: 4px 0 11px; }
  .box-correction {
    border-left: 3px solid #8C9AA8;
    background: #F9F8F5;
    padding: 8px 11px;
    border-radius: 0 5px 5px 0;
  }
  .box-label-muted {
    font-size: 7.2pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    color: #5C6875;
    margin-bottom: 3px;
    break-after: avoid;
  }
  .qa-head {
    font-weight: 700;
    color: var(--teal);
    margin: 6px 0 2px;
    break-after: avoid;
  }

  /* CHARTS (KEEP FIGURE + CAPTION TOGETHER) */
  .book-fig {
    margin: 10px 0;
    padding: 8px 10px;
    border: 1px solid #E5DFD6;
    border-radius: 6px;
    background: #fff;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .book-fig svg {
    width: 100%;
    max-height: 205px;
    height: auto;
    display: block;
    margin: 0 auto;
  }
  .book-fig figcaption {
    font-size: 8.3pt;
    color: var(--muted);
    text-align: center;
    margin-top: 5px;
  }
  .chart-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
    margin-top: 5px;
    font-size: 8pt;
    color: var(--ink);
  }
  .legend-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid #D5CEC2;
    background: #fff;
    font-size: 8pt;
    color: var(--ink);
  }
  .legend-swatch {
    width: 9px;
    height: 9px;
    border-radius: 2px;
    border: 0.8px solid var(--ink);
    display: inline-block;
  }

  /* GRIDS & TABLES */
  .guide-grid, .ref-grid, .chk-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 9px;
  }
  .guide-card, .ref-card, .chk-group {
    background: var(--cream);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 9px 11px;
    break-inside: avoid;
  }
  .step-badge, .ref-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 19px;
    height: 19px;
    border-radius: 50%;
    background: var(--ochre);
    color: #fff;
    font-weight: 700;
    font-size: 8.5pt;
    margin-right: 5px;
  }
  .ref-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 10pt;
    font-weight: 700;
    margin-bottom: 4px;
    display: flex;
    align-items: center;
  }
  .glossary-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 7px 14px;
    margin-top: 8px;
  }
  .gloss-item {
    border-bottom: 1px solid #ECE7DF;
    padding-bottom: 5px;
    break-inside: avoid;
  }
  .gloss-item dt {
    font-family: Georgia, "Times New Roman", serif;
    font-weight: 700;
    color: var(--teal);
    font-size: 9.4pt;
  }
  .gloss-item dd {
    margin: 1px 0 0;
    font-size: 8.8pt;
    line-height: 1.38;
  }
  .editorial-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.8pt;
    margin: 6px 0;
  }
  .editorial-table th {
    background: var(--ink);
    color: #fff;
    text-align: left;
    padding: 6px 8px;
  }
  .editorial-table td {
    padding: 5.5px 8px;
    border-bottom: 1px solid #E6E1D8;
    vertical-align: top;
  }
  .editorial-table tbody tr:nth-child(even) { background: #FAF8F4; }
  .chk-list { list-style: none; padding: 0; margin: 0; }
  .chk-label { display: flex; gap: 6px; align-items: flex-start; padding: 2px 0; font-size: 8.8pt; }
  .chk-label input { margin-top: 2px; }

  /* BACK COVER */
  .back-cover-page {
    page: backcover;
    page-break-before: always;
    break-before: page;
    width: 210mm;
    height: 297mm;
    background: var(--ink);
    color: #E5EAF0;
    padding: 36mm 24mm 26mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .back-cover-page h2 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 22pt;
    color: #FFFFFF;
    border-bottom: 3px solid var(--ochre);
    padding-bottom: 10px;
    margin: 0 0 18px;
  }
  .back-cover-page p {
    font-size: 11pt;
    line-height: 1.65;
    color: #DCE3EB;
    margin-bottom: 12px;
  }
  .back-cover-footer {
    border-top: 1px solid rgba(255,255,255,0.2);
    padding-top: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 9.5pt;
    color: #B4C0CE;
  }
  .back-cover-brand {
    font-weight: 800;
    letter-spacing: 0.2em;
    color: #FFFFFF;
    font-size: 12pt;
  }
"""


def dump_rendered_charts_svg() -> dict[str, str]:
    """Use Headless Chrome to render all 10 book SVGs from edition_interactive.html."""
    res = subprocess.run(
        [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--virtual-time-budget=3000",
            "--dump-dom",
            INTERACTIVE_HTML.as_uri(),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    soup = BeautifulSoup(res.stdout, "html.parser")
    charts: dict[str, str] = {}
    for cid in [
        "chart-ch1",
        "chart-ch4",
        "chart-ch5",
        "chart-ch7",
        "chart-ch8",
        "chart-ch15",
        "chart-ch16",
        "chart-ch17",
        "chart-ch19",
        "chart-ch20",
    ]:
        el = soup.find(id=cid)
        assert el and el.find("svg"), f"Chart {cid} missing in rendered DOM"
        charts[cid] = el.decode_contents()
    return charts


def extract_toc_entries(sections: list) -> list[dict]:
    entries = []
    for sec in sections:
        sid = sec.get("id", "")
        if sid in ("accueil", "quatrieme"):
            continue
        if sid.startswith("part-"):
            num = sec.find(class_="part-num")
            h1 = sec.find("h1")
            label = f"{num.get_text(' ', strip=True)} : {h1.get_text(' ', strip=True)}" if (num and h1) else sid
            entries.append({"id": sid, "kind": "part", "label": label, "search_key": h1.get_text(" ", strip=True)})
        elif sid.startswith("ch-"):
            kicker = sec.find(class_="chapter-kicker")
            h2 = sec.find("h2")
            k_txt = kicker.get_text(" ", strip=True) if kicker else ""
            t_txt = h2.get_text(" ", strip=True) if h2 else sid
            entries.append({"id": sid, "kind": "ch", "label": f"{k_txt} : {t_txt}", "search_key": t_txt})
        elif sid.startswith("ex-p"):
            part_n = sid.replace("ex-p", "")
            entries.append({
                "id": sid,
                "kind": "ex",
                "label": f"Exercice de fin de partie {part_n}",
                "search_key": f"EX-PART-{part_n}",
            })
        else:
            h = sec.find(["h2", "h1"])
            t_txt = h.get_text(" ", strip=True) if h else sid
            entries.append({"id": sid, "kind": "front", "label": t_txt, "search_key": t_txt})
    return entries


def build_print_html(rendered_charts: dict[str, str], page_map: dict[str, int] | None = None) -> tuple[str, list[dict]]:
    soup = BeautifulSoup(INTERACTIVE_HTML.read_text(encoding="utf-8"), "html.parser")
    sections = soup.find_all("section", class_="book-section")
    toc_entries = extract_toc_entries(sections)

    cover_b64 = base64.b64encode(COVER_PNG.read_bytes()).decode("ascii")

    # Build TOC HTML
    toc_rows = []
    for item in toc_entries:
        pg = str(page_map.get(item["id"], "")) if page_map else "00"
        cls = f"toc-item toc-{item['kind']}"
        toc_rows.append(
            f'<li class="{cls}"><span>{item["label"]}</span><span class="toc-dots"></span><span class="toc-pg">{pg}</span></li>'
        )
    toc_html = (
        '<section id="sommaire" class="toc-page">'
        '<h1 class="toc-title">Sommaire</h1>'
        f'<ul class="toc-list">{"".join(toc_rows)}</ul>'
        "</section>"
    )

    body_parts = [
        f'<div class="cover-page"><img src="data:image/png;base64,{cover_b64}" alt="Couverture : La statistique appliquée à l’entreprise — KORYXA"></div>',
        toc_html,
    ]

    for sec in sections:
        sid = sec.get("id", "")
        if sid == "accueil":
            continue

        # Remove interactive-only controls
        for btn in sec.find_all(class_="btn-corr"):
            btn.decompose()
        for ctrl in sec.find_all(class_="stepper-controls"):
            ctrl.decompose()
        for sim in sec.find_all(class_="sim-mount"):
            sim.decompose()
        for srch in sec.find_all(id="glossary-filter"):
            srch.decompose()

        # Unhide all corrections and calc steps
        for panel in sec.find_all(class_="box-correction"):
            if panel.has_attr("hidden"):
                del panel["hidden"]
        for step in sec.find_all(class_="step-hidden"):
            step["class"] = [c for c in step.get("class", []) if c != "step-hidden"]

        # Inject rendered SVGs into chart mounts
        for cid, svg_markup in rendered_charts.items():
            mount = sec.find(id=cid)
            if mount is not None:
                mount.clear()
                mount.append(BeautifulSoup(svg_markup, "html.parser"))

        if sid == "quatrieme":
            inner_ps = "".join(str(p) for p in sec.find_all("p"))
            body_parts.append(
                '<section id="quatrieme" class="back-cover-page">'
                '<div><h2>La statistique appliquée à l’entreprise</h2>'
                f"{inner_ps}</div>"
                '<div class="back-cover-footer">'
                '<span class="back-cover-brand">KORYXA</span>'
                '<span>Édition complète · formation.koryxa.fr</span>'
                "</div></section>"
            )
            continue

        classes = list(sec.get("class", []))
        if sid in ("avant-propos", "conclusion", "glossaire", "annexe-1"):
            classes.append("section-break")
        if sid.startswith("ch-"):
            classes.append("chapter-section")
        sec["class"] = classes

        # Add an invisible zero-height anchor marker for exact page lookup in pass 1
        marker = soup.new_tag("span")
        marker["style"] = "font-size:1pt;color:#ffffff;position:absolute;opacity:0.01;"
        marker.string = f"[[ANCHOR:{sid}]]"
        sec.insert(0, marker)

        body_parts.append(str(sec))

    html = (
        '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n'
        "<title>La statistique appliquée à l’entreprise — KORYXA</title>\n"
        f"<style>{PRINT_CSS}</style>\n</head>\n<body>\n"
        + "\n".join(body_parts)
        + "\n</body>\n</html>\n"
    )
    return html, toc_entries


def export_pdf(html_path: Path, pdf_path: Path) -> None:
    subprocess.run(
        [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={pdf_path}",
            html_path.as_uri(),
        ],
        check=True,
        capture_output=True,
        text=True,
    )


def find_anchor_pages(pdf_path: Path) -> dict[str, int]:
    doc = pymupdf.open(pdf_path)
    mapping: dict[str, int] = {}
    for page_idx, page in enumerate(doc, start=1):
        txt = page.get_text("text")
        for m in re.finditer(r"\[\[ANCHOR:([a-z0-9\-]+)\]\]", txt):
            sid = m.group(1)
            if sid not in mapping:
                mapping[sid] = page_idx
    doc.close()
    return mapping


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print("1) Rendering all 10 vector SVG charts via Headless Chrome...")
    charts = dump_rendered_charts_svg()
    print(f"   Rendered {len(charts)} charts.")

    print("2) Pass 1: Exporting PDF to compute exact section page numbers...")
    html_p1, toc_entries = build_print_html(charts, page_map=None)
    PRINT_SOURCE_HTML.write_text(html_p1, encoding="utf-8")
    export_pdf(PRINT_SOURCE_HTML, OUT_PDF)
    page_map = find_anchor_pages(OUT_PDF)
    print(f"   Located {len(page_map)}/{len(toc_entries)} section anchors.")

    print("3) Pass 2: Injecting exact Sommaire page numbers & exporting final PDF...")
    html_p2, _ = build_print_html(charts, page_map=page_map)
    # Remove invisible anchor markers from final editable source & final PDF
    html_p2_clean = re.sub(
        r'<span style="font-size:1pt;color:#ffffff;position:absolute;opacity:0\.01;">\[\[ANCHOR:[a-z0-9\-]+\]\]</span>',
        "",
        html_p2,
    )
    PRINT_SOURCE_HTML.write_text(html_p2_clean, encoding="utf-8")
    export_pdf(PRINT_SOURCE_HTML, OUT_PDF)

    doc = pymupdf.open(OUT_PDF)
    print(f"Final PDF exported: {OUT_PDF} ({len(doc)} pages, {OUT_PDF.stat().st_size:,} bytes)")
    # Audit page densities
    sparse = []
    for i, page in enumerate(doc, start=1):
        txt = page.get_text("text").strip()
        if i not in (1, len(doc)) and len(txt) < 250:
            sparse.append((i, len(txt), txt[:100].replace("\n", " ")))
    print(f"Sparse pages (<250 chars, excluding cover/back): {len(sparse)}")
    for sp in sparse:
        print("  SPARSE:", sp)
    doc.close()


if __name__ == "__main__":
    main()
