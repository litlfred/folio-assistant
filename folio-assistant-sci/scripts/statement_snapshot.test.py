#!/usr/bin/env python3
"""
Exercise `statement_snapshot.py` (including pure-Python ±2-paragraph boundary
detection, adjacent-page spanning, fallback line window, margin-bar marking,
and vertical stitching), plus `cited-result-audit.py --snapshots` when
poppler-utils and reportlab are installed.

Run: python3 scripts/statement_snapshot.test.py
"""
from __future__ import annotations

import importlib.util
import json
import os
import struct
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name: str, file: str):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)  # type: ignore[union-attr]
    return m


SNAP = load("statement_snapshot", "statement_snapshot.py")
CRA = load("cra", "cited-result-audit.py")

THM = ("Theorem I. For all x and y in the quantum torus the five term relation holds, "
       "and the dilogarithm satisfies the pentagon identity in every case considered here.")


def make_pdf(path: str) -> None:
    from reportlab.lib.pagesizes import letter
    from reportlab.pdfgen import canvas
    c = canvas.Canvas(path, pagesize=letter)
    c.drawString(72, 720, "Introduction. This page says nothing that a reader would cite as a result.")
    c.showPage()
    # Two paragraphs before, the theorem paragraph, and two paragraphs after (separated by paragraph gaps).
    c.drawString(72, 740, "Paragraph minus two before the statement.")
    c.drawString(72, 700, "Paragraph minus one before the statement.")
    y = 660
    for line in (THM[:80], THM[80:]):
        c.drawString(72, y, line)
        y -= 14
    c.drawString(72, 600, "Proof. First paragraph after the statement.")
    c.drawString(72, 560, "Remark. Second paragraph after the statement.")
    c.drawString(72, 520, "Third paragraph after the statement, outside the plus-two window.")
    c.save()


def png_size(path: str) -> tuple[int, int]:
    with open(path, "rb") as fh:
        head = fh.read(24)
    return struct.unpack(">II", head[16:24])


def bars_drawn(path: str, w: int, h: int) -> bool:
    """Decode the PNG (8-bit RGB, filter 0, as write_png makes it) and look for the bar
    in the first and last column, on some rows and not on others."""
    import zlib
    with open(path, "rb") as fh:
        data = fh.read()
    pos, idat = 8, b""
    while pos < len(data):
        n = struct.unpack(">I", data[pos:pos + 4])[0]
        if data[pos + 4:pos + 8] == b"IDAT":
            idat += data[pos + 8:pos + 8 + n]
        pos += 12 + n
    raw = zlib.decompress(idat)
    row = 1 + w * 3
    mark = bytes(SNAP.MARK)
    left = [raw[y * row + 1: y * row + 4] == mark for y in range(h)]
    right = [raw[y * row + 1 + (w - 1) * 3: y * row + 1 + w * 3] == mark for y in range(h)]
    return any(left) and not all(left) and left == right


def _line(top: float, text: str, left: float = 72.0, right: float = 520.0, h: float = 10.0) -> dict:
    return {"top": top, "bottom": top + h, "left": left, "right": right, "text": text}


def test_paragraph_segmentation_and_window() -> list[str]:
    failures: list[str] = []

    # 1. Seven paragraphs separated by larger vertical gaps (leading=14pt inside, 26pt between).
    p2_lines = [
        _line(50, "P0 line one of far earlier paragraph."),
        _line(64, "P0 line two of far earlier paragraph."),
        _line(92, "P1 line one two paragraphs before."),
        _line(106, "P1 line two two paragraphs before."),
        _line(134, "P2 line one immediately before."),
        _line(148, "P2 line two immediately before."),
        _line(176, "Theorem 3.1. The statement line one."),
        _line(190, "And the statement line two."),
        _line(218, "Proof. First paragraph after statement."),
        _line(232, "Continuation of proof paragraph."),
        _line(260, "Second paragraph after statement."),
        _line(274, "Continuation of second paragraph."),
        _line(302, "Third paragraph after statement (must be excluded)."),
        _line(316, "Continuation of third paragraph."),
    ]
    paras = SNAP.segment_paragraphs(p2_lines)
    want_paras = [(0, 1), (2, 3), (4, 5), (6, 7), (8, 9), (10, 11), (12, 13)]
    if paras != want_paras:
        failures.append(f"segment_paragraphs gap detection: got {paras}, want {want_paras}")

    win = SNAP.select_context_window({2: p2_lines}, page=2, first_line=6, last_line=7, page_heights={2: 792.0})
    if win["contextParagraphs"] != [2, 2]:
        failures.append(f"±2 paragraph context count: {win}")
    if win["pageRange"] != [2, 2] or len(win["segments"]) != 1:
        failures.append(f"single-page window range: {win}")
    seg = win["segments"][0]
    if (seg["start_line"], seg["end_line"], seg["mark_lines"]) != (2, 11, (6, 7)):
        failures.append(f"single-page ±2 line span (excludes P0 and P6): {seg}")
    if win["context"] != [4, 4]:
        failures.append(f"single-page context lines [4, 4]: {win['context']}")

    # 2. Cross-page ±2 paragraph spanning: statement at top of page 2 (only 1 paragraph before on page 2,
    #    and only 1 paragraph after on page 2) overflows into trailing paragraph of page 1 & leading of page 3.
    p1_lines = [
        _line(500, "Page 1 early paragraph."),
        _line(540, "Page 1 final paragraph (needed as -2)."),
        _line(554, "Page 1 final paragraph line 2."),
    ]
    p2_short = [
        _line(60, "Page 2 paragraph -1."),
        _line(90, "Theorem 4.2. Cross-page statement."),
        _line(120, "Page 2 paragraph +1."),
    ]
    p3_lines = [
        _line(60, "Page 3 leading paragraph (needed as +2)."),
        _line(74, "Page 3 leading paragraph line 2."),
        _line(110, "Page 3 second paragraph (must be excluded)."),
    ]
    win_x = SNAP.select_context_window(
        {1: p1_lines, 2: p2_short, 3: p3_lines},
        page=2, first_line=1, last_line=1,
        page_heights={1: 792.0, 2: 792.0, 3: 792.0},
    )
    if win_x["pageRange"] != [1, 3] or win_x["contextParagraphs"] != [2, 2]:
        failures.append(f"cross-page ±2 paragraphs should span pages [1, 3]: {win_x}")
    if len(win_x["segments"]) != 3:
        failures.append(f"expected 3 page segments, got {win_x['segments']}")
    else:
        s1, s2, s3 = win_x["segments"]
        if (s1["page"], s1["start_line"], s1["end_line"], s1["mark_lines"]) != (1, 1, 2, None):
            failures.append(f"prev page segment wrong: {s1}")
        if (s2["page"], s2["start_line"], s2["end_line"], s2["mark_lines"]) != (2, 0, 2, (1, 1)):
            failures.append(f"center page segment wrong: {s2}")
        if (s3["page"], s3["start_line"], s3["end_line"], s3["mark_lines"]) != (3, 0, 1, None):
            failures.append(f"next page segment wrong: {s3}")

    # 3. First-line indent paragraph detection (uniform vertical leading, no extra vertical gap).
    indent_lines = [
        _line(60, "First paragraph line 1.", left=72.0),
        _line(74, "First paragraph line 2.", left=72.0),
        _line(88, "Indented second paragraph line 1.", left=92.0),
        _line(102, "Indented second paragraph line 2.", left=72.0),
    ]
    indent_paras = SNAP.segment_paragraphs(indent_lines)
    if indent_paras != [(0, 1), (2, 3)]:
        failures.append(f"indent paragraph detection: got {indent_paras}")

    # 4. Fallback to CONTEXT_LINES when a page is one undivided block.
    undivided = [_line(60 + 14 * i, f"uniform body line {i}") for i in range(15)]
    win_fb = SNAP.select_context_window({1: undivided}, page=1, first_line=7, last_line=8, page_heights={1: 792.0})
    if not win_fb["fallbackLinesUsed"] or win_fb["context"] != [SNAP.CONTEXT_LINES, SNAP.CONTEXT_LINES]:
        failures.append(f"fallback line window failed: {win_fb}")

    # 5. Vertical stitching & gold margin-bar drawing on pure in-memory PNG.
    with tempfile.TemporaryDirectory() as td:
        s_top = (100, 10, bytearray([255] * (100 * 10 * 3)))
        s_mid = (120, 30, bytearray([255] * (120 * 30 * 3)))
        SNAP.mark(s_mid[2], 120, 30, 8, 20)
        w, h, px = SNAP.stitch_rgb_slices([s_top, s_mid])
        out = os.path.join(td, "stitched.png")
        SNAP.write_png(out, w, h, px)
        if (w, h) != (120, 42) or png_size(out) != (120, 42):
            failures.append(f"stitched PNG dimensions wrong: {(w, h)} vs {png_size(out)}")
        if not bars_drawn(out, w, h):
            failures.append("gold margin bars missing on stitched PNG")

    return failures


def main() -> int:
    failures = test_paragraph_segmentation_and_window()
    if failures:
        print("FAIL")
        for f in failures:
            print("  -", f)
        return 1

    if not SNAP.available():
        print("ok — pure-Python ±2-paragraph segmentation, cross-page window & PNG stitching passed (poppler-utils not installed; PDF crop skipped)")
        return 0
    try:
        import reportlab  # noqa: F401
    except ImportError:
        print("ok — pure-Python ±2-paragraph segmentation, cross-page window & PNG stitching passed (reportlab not installed; PDF crop skipped)")
        return 0

    with tempfile.TemporaryDirectory() as td:
        pdf = os.path.join(td, "doc1.pdf")
        make_pdf(pdf)
        out = os.path.join(td, "thm.png")
        got = SNAP.snapshot(pdf, THM, out)
        if not got or got["page"] != 2 or not os.path.isfile(out):
            failures.append(f"the statement is cropped from its own page: {got}")
        else:
            w, h = png_size(out)
            if (w, h) != (got["width"], got["height"]) or got["contextParagraphs"] != [2, 2] or got["pageRange"] != [2, 2] or got["cut"]:
                failures.append(f"the crop holds the statement with ±2 surrounding paragraphs: {(w, h)} {got}")
            if not got["marked"] or not got.get("sha256"):
                failures.append(f"the statement is marked in the margins and hashed: {got}")
            elif not bars_drawn(out, w, h):
                failures.append("both margins carry the bar beside the statement, and only there")
        if SNAP.snapshot(pdf, "A lemma about something else entirely that this PDF never prints anywhere.", os.path.join(td, "no.png")):
            failures.append("a statement the PDF does not hold gets no snapshot")

        root = os.path.join(td, "repo")
        lib = os.path.join(root, "library")
        os.makedirs(os.path.join(lib, "doc1"))
        os.replace(pdf, os.path.join(lib, "doc1", "doc1.pdf"))
        with open(os.path.join(lib, "doc1", "candidates.json"), "w") as fh:
            json.dump({"candidates": [{"kind": "theorem", "number": "I", "statement": THM}]}, fh)
        docs = {"doc1": {"statements": [{"claim": "doc1#theorem:I",
                                          "excerpt": {"text": THM[:40], "truncated": True, "layer": "L1"},
                                          "realisations": []},
                                         {"claim": "doc1#theorem:II", "realisations": []}]}}
        real = os.path.join(td, "site", "assets", "library", "realisations")
        n = CRA.add_snapshots(docs, CRA.Library(lib), real, "assets/library/realisations")
        s1, s2 = docs["doc1"]["statements"]
        want = "assets/library/realisations/snapshots/doc1/theorem-I.png"
        if n != 1 or (s1.get("snapshot") or {}).get("href") != want or s1["snapshot"].get("page") != 2:
            failures.append(f"the realisation file names the PNG at its site route: {n} {s1.get('snapshot')}")
        if (s1.get("snapshot") or {}).get("contextParagraphs") != [2, 2]:
            failures.append(f"snapshot carries contextParagraphs [2, 2]: {s1.get('snapshot')}")
        if not os.path.isfile(os.path.join(real, "snapshots", "doc1", "theorem-I.png")):
            failures.append("the PNG is written beside the realisation files")
        if "snapshot" in s2:
            failures.append("a statement with no excerpt (its text withheld) gets no snapshot")
    if failures:
        print("FAIL")
        for f in failures:
            print("  -", f)
        return 1
    print("ok — ±2-paragraph segmentation, cross-page window, PDF crop, and PROV metadata all passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
