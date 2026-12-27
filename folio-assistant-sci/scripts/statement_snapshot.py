"""A PNG snapshot of a statement as the source prints it: the L1 layer, as an image.

    snapshot(pdf, statement, out_png) -> {"page": n, "width": w, "height": h} | None

The text excerpt (`cited-result-audit.py`, `excerpt`) quotes the statement's
words; a formula often does not survive text extraction, so the reader also
sees the statement as printed. This crops it from the page:

1. read the words and their boxes with poppler's `pdftotext -bbox`;
2. find where the statement starts: the run of words that best matches its
   first words;
3. follow it forward word by word to where it ends, on that page;
4. render just that box with `pdftoppm`.

**A snapshot identifies the result; it is not a copy of the work.** It covers
one statement on one page with up to `CONTEXT_LINES` lines of the page above
and below it (as `grep -B 5 -A 5` shows a match), the statement marked by a bar
in each margin. The statement never takes more than `MAX_PAGE_SHARE` of the
page's height (a longer one is cut, and the caption says so), and the whole
never more than `MAX_CONTEXT_SHARE`: the context gives way first. Where the
statement cannot be found with confidence, there is no snapshot: a wrong crop
would show the reader another result under this one's name.

Needs poppler-utils (`pdftotext`, `pdftoppm`); without them it returns None.
Nothing beyond the standard library: the bars are drawn into pdftoppm's raw
pixels and the PNG is written with zlib, so a machine without Pillow (the one
that publishes the site had none) still marks the statement.
"""
from __future__ import annotations

import html
import os
import re
import shutil
import subprocess
import tempfile
from typing import Any

DPI = 150
PAD = 6.0  # points left and right of the text
BAR = 8.0  # points of margin each side of the text, for the bars that mark the statement
VPAD = 2.0  # points above and below it: more reaches into the next line
MAX_PAGE_SHARE = 0.5  # the most of a page's height the statement itself takes
CONTEXT_LINES = 5  # lines of the page shown above and below the statement, as `grep -B 5 -A 5`
MAX_CONTEXT_SHARE = 0.7  # the most of a page's height a snapshot shows, context included
MARK = (230, 160, 0)  # the bars beside the statement's lines, so it stands out from its context
START_WORDS = 8  # words of the statement matched to find where it starts
MIN_START_MATCH = 6  # of those, how many must match
LOOKAHEAD = 6  # words of the page skipped at most between two of the statement

RE_PAGE = re.compile(r'<page width="(?P<w>[\d.]+)" height="(?P<h>[\d.]+)">')
RE_WORD = re.compile(r'<word xMin="(?P<x0>[\d.]+)" yMin="(?P<y0>[\d.]+)" xMax="(?P<x1>[\d.]+)" yMax="(?P<y1>[\d.]+)">(?P<t>.*?)</word>')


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
            n = norm(html.unescape(m["t"]))
            if n:
                ws.append({"page": page, "pw": pw, "ph": ph, "n": n,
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


def snapshot(pdf: str, statement: str, out_png: str, dpi: int = DPI) -> dict[str, Any] | None:
    """Crop the statement from `pdf` into `out_png`; its page and size, or None."""
    if not available() or not os.path.isfile(pdf):
        return None
    ws = words(pdf)
    span = locate(ws, statement)
    if not span:
        return None
    sel = ws[span[0]: span[1] + 1]
    pw, ph, page = sel[0]["pw"], sel[0]["ph"], sel[0]["page"]
    on_page = [w for w in ws if w["page"] == page]
    lines = page_lines(on_page)
    first, last = line_of(lines, sel[0]), line_of(lines, sel[-1])
    # The statement itself: never more than MAX_PAGE_SHARE of the page.
    cut = lines[last][1] - lines[first][0] > MAX_PAGE_SHARE * ph
    while last > first and lines[last][1] - lines[first][0] > MAX_PAGE_SHARE * ph:
        last -= 1
    sy0, sy1 = lines[first][0] - VPAD, lines[last][1] + VPAD
    # Its context: up to CONTEXT_LINES lines each side, fewer when the whole would pass MAX_CONTEXT_SHARE.
    above, below = first - CONTEXT_LINES, last + CONTEXT_LINES
    above, below = max(0, above), min(len(lines) - 1, below)
    while (above < first or below > last) and lines[below][1] - lines[above][0] > MAX_CONTEXT_SHARE * ph:
        if first - above >= below - last and above < first:
            above += 1
        elif below > last:
            below -= 1
        else:
            above += 1
    y0 = max(0.0, lines[above][0] - VPAD)
    y1 = min(ph, lines[below][1] + VPAD)
    # As wide as the lines shown, not the page: a running head or a page number in the margin stays out.
    shown = [w for w in on_page if above <= line_of(lines, w) <= below]
    x0 = max(0.0, min(w["box"][0] for w in shown) - PAD - BAR)
    x1 = min(pw, max(w["box"][2] for w in shown) + PAD + BAR)
    s = dpi / 72.0
    X, Y, W, H = int(x0 * s), int(y0 * s), max(1, int((x1 - x0) * s)), max(1, int((y1 - y0) * s))
    os.makedirs(os.path.dirname(os.path.abspath(out_png)), exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        base = os.path.join(td, "snap")
        # PPM, not PNG: raw pixels this module can mark and encode itself, so the bars
        # never depend on Pillow being on the machine that publishes the site.
        r = subprocess.run(["pdftoppm", "-singlefile", "-r", str(dpi), "-f", str(page), "-l", str(page),
                            "-x", str(X), "-y", str(Y), "-W", str(W), "-H", str(H), pdf, base],
                           capture_output=True, timeout=300, check=False)
        if r.returncode != 0 or not os.path.isfile(base + ".ppm"):
            return None
        w, h, px = read_ppm(base + ".ppm")
        mark(px, w, h, int((sy0 - y0) * s), int((sy1 - y0) * s))
        write_png(out_png, w, h, px)
        marked = True
    return {"page": page, "width": W, "height": H, "cut": cut, "context": [first - above, below - last],
            "marked": marked}


def page_lines(on_page: list[dict[str, Any]]) -> list[tuple[float, float]]:
    """The page's text lines, top to bottom, as (top, bottom) in points."""
    out: list[list[float]] = []
    for w in sorted(on_page, key=lambda w: w["box"][1]):
        y0, y1 = w["box"][1], w["box"][3]
        if out and y0 < out[-1][0] + 0.5 * (out[-1][1] - out[-1][0]):
            out[-1][1] = max(out[-1][1], y1)
        else:
            out.append([y0, y1])
    return [(a, b) for a, b in out]


def line_of(lines: list[tuple[float, float]], w: dict[str, Any]) -> int:
    """The line a word is on: the one holding its vertical middle (lines touch, so a top edge is ambiguous)."""
    c = (w["box"][1] + w["box"][3]) / 2
    return next((i for i, (a, b) in enumerate(lines) if a <= c <= b),
                min(range(len(lines)), key=lambda i: abs((lines[i][0] + lines[i][1]) / 2 - c)))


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
