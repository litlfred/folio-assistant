"""A PNG snapshot of a statement as the source prints it: the L1 layer, as an image.

    snapshot(pdf, statement, out_png) -> {
        "page": n, "pageRange": [p0, p1], "width": w, "height": h,
        "cut": bool, "context": [lines_before, lines_after],
        "contextParagraphs": [paras_before, paras_after],
        "marked": True, "sha256": "<hex>",
    } | None

The text excerpt (`cited-result-audit.py`, `excerpt`) quotes the statement's
words; a formula often does not survive text extraction, so the reader also
sees the statement as printed. This crops it from the source PDF:

1. read the words and their boxes with poppler's `pdftotext -bbox`;
2. find where the statement starts: the run of words that best matches its
   first words;
3. follow it forward word by word to where it ends, on that page;
4. detect paragraph boundaries from line geometry (inter-line gaps, first-line
   indents, short paragraph-closing lines, theorem/section openers) and expand
   by `CONTEXT_PARAGRAPHS` (2) surrounding paragraphs in each direction
   (spanning adjacent pages when the statement sits near a page boundary,
   falling back to `CONTEXT_LINES` when no paragraph breaks are detectable);
5. render just that box (or stitched multi-page slice) with `pdftoppm`, draw
   gold margin bars beside the cited statement itself so it stands out from its
   surrounding ±2 paragraphs, and write the PNG + SHA-256 digest for W3C PROV.

**A snapshot identifies the result in its immediate context; it is not a copy
of the work.** The statement itself never takes more than `MAX_PAGE_SHARE` of
the page's height (a longer one is cut, and the caption says so), and each
page's context obeys `MAX_CONTEXT_SHARE`. Where the statement cannot be found
with confidence, there is no snapshot: a wrong crop would show the reader
another result under this one's name.

Needs poppler-utils (`pdftotext`, `pdftoppm`); without them `snapshot()` returns
None. Nothing beyond the standard library: the bars are drawn into pdftoppm's
raw pixels and the PNG is written with zlib, so a machine without Pillow still
marks the statement.
"""
from __future__ import annotations

import hashlib
import html
import os
import re
import shutil
import statistics
import subprocess
import tempfile
from typing import Any

DPI = 150
PAD = 6.0  # points left and right of the text
BAR = 8.0  # points of margin each side of the text, for the bars that mark the statement
VPAD = 2.0  # points above and below it: more reaches into the next line
MAX_PAGE_SHARE = 0.5  # the most of a page's height the statement itself takes
CONTEXT_PARAGRAPHS = 2  # surrounding paragraphs shown before and after the statement
CONTEXT_LINES = 5  # fallback line context when paragraph breaks cannot be detected
MAX_CONTEXT_SHARE = 0.85  # cap per rendered page slice, context included
MARK = (230, 160, 0)  # gold margin bars beside the statement's lines
PAGE_DIVIDER_RGB = (210, 210, 210)  # subtle 2px divider when ±2 paragraphs span adjacent pages
START_WORDS = 8  # words of the statement matched to find where it starts
MIN_START_MATCH = 6  # of those, how many must match
LOOKAHEAD = 6  # words of the page skipped at most between two of the statement

RE_PAGE = re.compile(r'<page width="(?P<w>[\d.]+)" height="(?P<h>[\d.]+)">')
RE_WORD = re.compile(
    r'<word xMin="(?P<x0>[\d.]+)" yMin="(?P<y0>[\d.]+)" xMax="(?P<x1>[\d.]+)" yMax="(?P<y1>[\d.]+)">(?P<t>.*?)</word>'
)
RE_PARA_OPENER = re.compile(
    r"^(?:theorem|proposition|lemma|corollary|definition|remark|example|proof|section|abstract|introduction|\d+(?:\.\d+)*\.?\s+[a-z])",
    re.I,
)


def norm(t: str) -> str:
    return re.sub(r"[^0-9a-z]+", "", t.lower())


def tokens(text: str) -> list[str]:
    return [w for w in (norm(x) for x in text.split()) if w]


def available() -> bool:
    return bool(shutil.which("pdftotext") and shutil.which("pdftoppm"))


def words(pdf: str) -> list[dict[str, Any]]:
    """Every word of the PDF with its page (1-based), box in points and the page's size."""
    out = subprocess.run(["pdftotext", "-bbox", pdf, "-"], capture_output=True, text=True, timeout=300, check=False)
    if out.returncode != 0:
        return []
    ws: list[dict[str, Any]] = []
    page, pw, ph = 0, 0.0, 0.0
    for line in out.stdout.splitlines():
        m = RE_PAGE.search(line)
        if m:
            page, pw, ph = page + 1, float(m["w"]), float(m["h"])
            continue
        m = RE_WORD.search(line)
        if m:
            raw_text = html.unescape(m["t"])
            n = norm(raw_text)
            if n:
                ws.append({"page": page, "pw": pw, "ph": ph, "n": n, "t": raw_text,
                           "box": (float(m["x0"]), float(m["y0"]), float(m["x1"]), float(m["y1"]))})
    return ws


def locate(ws: list[dict[str, Any]], statement: str) -> tuple[int, int] | None:
    """(first, last) indices in `ws` of the statement, on one page, or None."""
    st = tokens(statement)
    if len(st) < MIN_START_MATCH:
        return None
    head = st[:START_WORDS]
    best, best_i = 0, -1
    for i in range(len(ws)):
        if ws[i]["n"] not in head[:3]:
            continue
        k = head.index(ws[i]["n"])  # the statement may start a word or two later
        score = sum(1 for j, t in enumerate(head[k:]) if i + j < len(ws) and ws[i + j]["n"] == t)
        if score > best:
            best, best_i = score, i - k
    if best_i < 0 or best < MIN_START_MATCH:
        return None
    page = ws[best_i]["page"]
    i, last = best_i, best_i
    for t in st:
        for j in range(i, min(i + LOOKAHEAD, len(ws))):
            if ws[j]["page"] != page:
                break
            if ws[j]["n"] == t:
                last, i = j, j + 1
                break
    return best_i, last


def page_line_metrics(on_page: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Group a page's words into horizontal text lines with geometry and text."""
    groups: list[list[dict[str, Any]]] = []
    for w in sorted(on_page, key=lambda w: (w["box"][1], w["box"][0])):
        y0, y1 = w["box"][1], w["box"][3]
        if groups:
            cur_top = min(x["box"][1] for x in groups[-1])
            cur_bot = max(x["box"][3] for x in groups[-1])
            if y0 < cur_top + 0.5 * (cur_bot - cur_top):
                groups[-1].append(w)
                continue
        groups.append([w])
    out: list[dict[str, Any]] = []
    for g in groups:
        g.sort(key=lambda w: w["box"][0])
        out.append({
            "top": min(w["box"][1] for w in g),
            "bottom": max(w["box"][3] for w in g),
            "left": min(w["box"][0] for w in g),
            "right": max(w["box"][2] for w in g),
            "text": " ".join(str(w.get("t") or w["n"]) for w in g),
        })
    return out


def page_lines(on_page: list[dict[str, Any]]) -> list[tuple[float, float]]:
    """The page's text lines, top to bottom, as (top, bottom) in points."""
    return [(ln["top"], ln["bottom"]) for ln in page_line_metrics(on_page)]


def line_of(lines: list[tuple[float, float]], w: dict[str, Any]) -> int:
    """The line a word is on: the one holding its vertical middle (lines touch, so a top edge is ambiguous)."""
    c = (w["box"][1] + w["box"][3]) / 2
    return next((i for i, (a, b) in enumerate(lines) if a <= c <= b),
                min(range(len(lines)), key=lambda i: abs((lines[i][0] + lines[i][1]) / 2 - c)))


def segment_paragraphs(line_metrics: list[dict[str, Any]]) -> list[tuple[int, int]]:
    """Partition a page's ordered lines into `(start_line, end_line)` inclusive paragraphs.

    A new paragraph begins at line `i` (i > 0) when any of four typography signals fire:
      1. Inter-line vertical gap significantly exceeds normal leading (`> 1.35 * median_gap`
         and `> 0.35 * median_height`, or `> 0.75 * median_height` when gaps are sparse);
      2. First-line indentation (`left - body_left >= max(8.0, 0.6 * median_height)`);
      3. Structural result/section opener (`Theorem`, `Lemma`, `Proof`, `Section`, …);
      4. The preceding line ended well short of the right body margin (rag closing line).
    """
    n = len(line_metrics)
    if n == 0:
        return []
    if n == 1:
        return [(0, 0)]

    heights = [max(1.0, ln["bottom"] - ln["top"]) for ln in line_metrics]
    med_h = statistics.median(heights)
    gaps = [max(0.0, line_metrics[i]["top"] - line_metrics[i - 1]["bottom"]) for i in range(1, n)]
    pos_gaps = [g for g in gaps if g > 0.5]
    med_gap = statistics.median(pos_gaps) if pos_gaps else 0.25 * med_h

    lefts = sorted(ln["left"] for ln in line_metrics)
    rights = sorted(ln["right"] for ln in line_metrics)
    # 20th percentile left & 80th percentile right approximate body text margins without headers/indents.
    body_left = lefts[max(0, min(n - 1, n // 5))]
    body_right = rights[max(0, min(n - 1, (4 * n) // 5))]
    body_width = max(0.0, body_right - body_left)

    gap_thresh = max(1.35 * med_gap, 0.45 * med_h)
    indent_thresh = max(8.0, 0.6 * med_h)

    paras: list[tuple[int, int]] = []
    start = 0
    for i in range(1, n):
        prev, cur = line_metrics[i - 1], line_metrics[i]
        gap = max(0.0, cur["top"] - prev["bottom"])
        is_gap = gap > gap_thresh or gap > 0.85 * med_h
        is_indent = (cur["left"] - body_left) >= indent_thresh and (prev["left"] - body_left) < indent_thresh * 0.6
        is_opener = bool(RE_PARA_OPENER.match(cur.get("text", "").strip()))
        is_short_prev = (
            body_width >= 120.0
            and prev["right"] < body_right - 0.18 * body_width
            and abs(cur["left"] - body_left) <= indent_thresh * 1.5
        )
        if is_gap or is_indent or is_opener or is_short_prev:
            paras.append((start, i - 1))
            start = i
    paras.append((start, n - 1))
    return paras


def select_context_window(
    pages_metrics: dict[int, list[dict[str, Any]]],
    page: int,
    first_line: int,
    last_line: int,
    page_heights: dict[int, float] | None = None,
    context_paragraphs: int = CONTEXT_PARAGRAPHS,
    fallback_lines: int = CONTEXT_LINES,
    max_context_share: float = MAX_CONTEXT_SHARE,
) -> dict[str, Any]:
    """Choose the crop line windows covering `[first_line, last_line]` on `page` plus
    up to `context_paragraphs` surrounding paragraphs in each direction (spanning
    adjacent pages `page - 1` and `page + 1` when fewer than `context_paragraphs`
    exist on `page`).

    Falls back to `fallback_lines` above and below on `page` if the entire page
    collapses to a single undivided paragraph with no adjacent-page continuation.
    """
    cur_metrics = pages_metrics.get(page, [])
    if not cur_metrics:
        return {
            "segments": [],
            "pageRange": [page, page],
            "context": [0, 0],
            "contextParagraphs": [0, 0],
            "fallbackLinesUsed": True,
        }

    cur_paras = segment_paragraphs(cur_metrics)
    p_first = next((idx for idx, (a, b) in enumerate(cur_paras) if a <= first_line <= b), 0)
    p_last = next((idx for idx, (a, b) in enumerate(cur_paras) if a <= last_line <= b), len(cur_paras) - 1)

    fallback_used = False
    before_paras = 0
    after_paras = 0
    segments: list[dict[str, Any]] = []

    if len(cur_paras) == 1 and context_paragraphs > 0:
        # No paragraph break detected on this page: fall back to line window on this page.
        fallback_used = True
        above = max(0, first_line - fallback_lines)
        below = min(len(cur_metrics) - 1, last_line + fallback_lines)
        if page_heights and page in page_heights:
            ph = page_heights[page]
            while (above < first_line or below > last_line) and cur_metrics[below]["bottom"] - cur_metrics[above]["top"] > max_context_share * ph:
                if first_line - above >= below - last_line and above < first_line:
                    above += 1
                elif below > last_line:
                    below -= 1
                else:
                    above += 1
        segments.append({"page": page, "start_line": above, "end_line": below, "mark_lines": (first_line, last_line)})
        return {
            "segments": segments,
            "pageRange": [page, page],
            "context": [first_line - above, below - last_line],
            "contextParagraphs": [0, 0],
            "fallbackLinesUsed": True,
        }

    # Paragraphs before on current page, then overflow to previous page if needed.
    p_above_idx = max(0, p_first - context_paragraphs)
    before_on_cur = p_first - p_above_idx
    before_paras += before_on_cur
    need_prev = context_paragraphs - before_on_cur
    prev_seg: dict[str, Any] | None = None
    if need_prev > 0 and (page - 1) in pages_metrics and pages_metrics[page - 1]:
        prev_metrics = pages_metrics[page - 1]
        prev_paras = segment_paragraphs(prev_metrics)
        take = min(need_prev, len(prev_paras))
        if take > 0:
            s_prev = prev_paras[len(prev_paras) - take][0]
            e_prev = prev_paras[-1][1]
            # Respect max_context_share on the adjacent page slice.
            if page_heights and (page - 1) in page_heights:
                ph_prev = page_heights[page - 1]
                while s_prev < e_prev and prev_metrics[e_prev]["bottom"] - prev_metrics[s_prev]["top"] > max_context_share * ph_prev:
                    s_prev += 1
            prev_seg = {"page": page - 1, "start_line": s_prev, "end_line": e_prev, "mark_lines": None}
            before_paras += take

    # Paragraphs after on current page, then overflow to next page if needed.
    p_below_idx = min(len(cur_paras) - 1, p_last + context_paragraphs)
    after_on_cur = p_below_idx - p_last
    after_paras += after_on_cur
    need_next = context_paragraphs - after_on_cur
    next_seg: dict[str, Any] | None = None
    if need_next > 0 and (page + 1) in pages_metrics and pages_metrics[page + 1]:
        next_metrics = pages_metrics[page + 1]
        next_paras = segment_paragraphs(next_metrics)
        take = min(need_next, len(next_paras))
        if take > 0:
            s_next = next_paras[0][0]
            e_next = next_paras[take - 1][1]
            if page_heights and (page + 1) in page_heights:
                ph_next = page_heights[page + 1]
                while e_next > s_next and next_metrics[e_next]["bottom"] - next_metrics[s_next]["top"] > max_context_share * ph_next:
                    e_next -= 1
            next_seg = {"page": page + 1, "start_line": s_next, "end_line": e_next, "mark_lines": None}
            after_paras += take

    above = cur_paras[p_above_idx][0]
    below = cur_paras[p_below_idx][1]
    if page_heights and page in page_heights:
        ph = page_heights[page]
        while (above < first_line or below > last_line) and cur_metrics[below]["bottom"] - cur_metrics[above]["top"] > max_context_share * ph:
            if first_line - above >= below - last_line and above < first_line:
                above += 1
            elif below > last_line:
                below -= 1
            else:
                above += 1

    if prev_seg:
        segments.append(prev_seg)
    segments.append({"page": page, "start_line": above, "end_line": below, "mark_lines": (first_line, last_line)})
    if next_seg:
        segments.append(next_seg)

    lines_before = (first_line - above) + ((prev_seg["end_line"] - prev_seg["start_line"] + 1) if prev_seg else 0)
    lines_after = (below - last_line) + ((next_seg["end_line"] - next_seg["start_line"] + 1) if next_seg else 0)
    return {
        "segments": segments,
        "pageRange": [segments[0]["page"], segments[-1]["page"]],
        "context": [lines_before, lines_after],
        "contextParagraphs": [before_paras, after_paras],
        "fallbackLinesUsed": fallback_used,
    }


def stitch_rgb_slices(slices: list[tuple[int, int, bytearray]]) -> tuple[int, int, bytearray]:
    """Stack one or more `(width, height, rgb_bytes)` slices vertically with a 2px light divider."""
    if len(slices) == 1:
        return slices[0]
    max_w = max(w for w, _, _ in slices)
    div_h = 2
    total_h = sum(h for _, h, _ in slices) + div_h * (len(slices) - 1)
    out = bytearray([255] * (max_w * total_h * 3))
    div_row = bytes(PAGE_DIVIDER_RGB) * max_w
    y_off = 0
    for idx, (w, h, px) in enumerate(slices):
        for y in range(h):
            src_o = y * w * 3
            dst_o = (y_off + y) * max_w * 3
            out[dst_o: dst_o + w * 3] = px[src_o: src_o + w * 3]
        y_off += h
        if idx + 1 < len(slices):
            for dy in range(div_h):
                dst_o = (y_off + dy) * max_w * 3
                out[dst_o: dst_o + max_w * 3] = div_row
            y_off += div_h
    return max_w, total_h, out


def snapshot(pdf: str, statement: str, out_png: str, dpi: int = DPI,
             context_paragraphs: int = CONTEXT_PARAGRAPHS) -> dict[str, Any] | None:
    """Crop the statement from `pdf` with ±`context_paragraphs` surrounding paragraphs into `out_png`."""
    if not available() or not os.path.isfile(pdf):
        return None
    ws = words(pdf)
    span = locate(ws, statement)
    if not span:
        return None
    sel = ws[span[0]: span[1] + 1]
    page = sel[0]["page"]

    by_page: dict[int, list[dict[str, Any]]] = {}
    page_sizes: dict[int, tuple[float, float]] = {}
    for w in ws:
        p = w["page"]
        if p in (page - 1, page, page + 1):
            by_page.setdefault(p, []).append(w)
            page_sizes[p] = (w["pw"], w["ph"])

    pages_metrics = {p: page_line_metrics(pws) for p, pws in by_page.items()}
    lines = [(ln["top"], ln["bottom"]) for ln in pages_metrics[page]]
    pw, ph = page_sizes[page]
    first, last = line_of(lines, sel[0]), line_of(lines, sel[-1])

    # The statement itself: never more than MAX_PAGE_SHARE of the page.
    cut = lines[last][1] - lines[first][0] > MAX_PAGE_SHARE * ph
    while last > first and lines[last][1] - lines[first][0] > MAX_PAGE_SHARE * ph:
        last -= 1

    win = select_context_window(
        pages_metrics,
        page,
        first,
        last,
        page_heights={p: sz[1] for p, sz in page_sizes.items()},
        context_paragraphs=context_paragraphs,
    )
    if not win["segments"]:
        return None

    s = dpi / 72.0
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    rendered_slices: list[tuple[int, int, bytearray]] = []
    with tempfile.TemporaryDirectory() as td:
        for seg_idx, seg in enumerate(win["segments"]):
            sp = seg["page"]
            sp_pw, sp_ph = page_sizes[sp]
            sp_metrics = pages_metrics[sp]
            s_ln, e_ln = seg["start_line"], seg["end_line"]
            y0 = max(0.0, sp_metrics[s_ln]["top"] - VPAD)
            y1 = min(sp_ph, sp_metrics[e_ln]["bottom"] + VPAD)
            x0 = max(0.0, min(sp_metrics[i]["left"] for i in range(s_ln, e_ln + 1)) - PAD - BAR)
            x1 = min(sp_pw, max(sp_metrics[i]["right"] for i in range(s_ln, e_ln + 1)) + PAD + BAR)
            X, Y, W, H = int(x0 * s), int(y0 * s), max(1, int((x1 - x0) * s)), max(1, int((y1 - y0) * s))
            base = os.path.join(td, f"snap-{seg_idx}")
            # PPM, not PNG: raw pixels this module can mark and encode itself, so the bars
            # never depend on Pillow being on the machine that publishes the site.
            r = subprocess.run(
                ["pdftoppm", "-singlefile", "-r", str(dpi), "-f", str(sp), "-l", str(sp),
                 "-x", str(X), "-y", str(Y), "-W", str(W), "-H", str(H), pdf, base],
                capture_output=True, timeout=300, check=False,
            )
            if r.returncode != 0 or not os.path.isfile(base + ".ppm"):
                return None
            w, h, px = read_ppm(base + ".ppm")
            if seg["mark_lines"] is not None:
                mf, ml = seg["mark_lines"]
                sy0 = sp_metrics[mf]["top"] - VPAD
                sy1 = sp_metrics[ml]["bottom"] + VPAD
                mark(px, w, h, int((sy0 - y0) * s), int((sy1 - y0) * s))
            rendered_slices.append((w, h, px))

    final_w, final_h, final_px = stitch_rgb_slices(rendered_slices)
    write_png(out_png, final_w, final_h, final_px)
    with open(out_png, "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    return {
        "page": page,
        "pageRange": win["pageRange"],
        "width": final_w,
        "height": final_h,
        "cut": cut,
        "context": win["context"],
        "contextParagraphs": win["contextParagraphs"],
        "marked": True,
        "sha256": digest,
    }


def read_ppm(path: str) -> tuple[int, int, bytearray]:
    """Width, height and RGB pixels of a binary PPM (P6, maxval 255), as pdftoppm writes it."""
    with open(path, "rb") as fh:
        data = fh.read()
    fields: list[bytes] = []
    pos = 0
    while len(fields) < 4:
        while data[pos:pos + 1].isspace():
            pos += 1
        if data[pos:pos + 1] == b"#":
            pos = data.index(b"\n", pos) + 1
            continue
        end = pos
        while not data[end:end + 1].isspace():
            end += 1
        fields.append(data[pos:end])
        pos = end
    if fields[0] != b"P6" or fields[3] != b"255":
        raise ValueError(f"{path}: not an 8-bit binary PPM")
    w, h = int(fields[1]), int(fields[2])
    return w, h, bytearray(data[pos + 1: pos + 1 + w * h * 3])


def write_png(path: str, w: int, h: int, px: bytes) -> None:
    """An 8-bit RGB PNG, with zlib from the standard library."""
    import struct
    import zlib
    row = w * 3
    raw = b"".join(b"\x00" + bytes(px[y * row:(y + 1) * row]) for y in range(h))

    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    with open(path, "wb") as fh:
        fh.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
                 + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def mark(px: bytearray, w: int, h: int, top: int, bottom: int) -> None:
    """A bar in each margin, left and right, beside the statement's lines."""
    bw = max(6, int(w * 0.012))
    colour = bytes(MARK)
    for y in range(max(0, top), min(h - 1, bottom) + 1):
        o = y * w * 3
        px[o: o + bw * 3] = colour * bw
        px[o + (w - bw) * 3: o + w * 3] = colour * bw
