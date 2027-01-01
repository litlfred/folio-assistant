#!/usr/bin/env python3
"""
lcc-schedule-structure — read a Library of Congress Classification schedule
PDF into a `folio-classification-scheme/v1` concept scheme.

Why
---
An LCC schedule is a hierarchy drawn with indentation, not with markup: a
class number sits in a fixed left column, its caption is indented once per
level, and the notes that qualify it ("Cf.", "Including", "Class here", "see")
are indented further. Text extraction with `pdftotext -layout` loses that
hierarchy, because the caption column it reports moves with the width of the
class number beside it (`611.3` and `611.35` land one column apart although
they are siblings). This script reads word positions instead
(`pdftotext -bbox`), so a level is a measured indent in points, not a guess
from character columns.

What it produces
----------------
For every subclass asked for (QA, QB, QC, ...), every printed line becomes
exactly one of:

- a **concept**: a class number with its caption, or an unnumbered heading
  that groups class numbers. Its `broader` is the nearest concept above it
  with a smaller indent. A heading's `span` is the first and last class number
  below it, computed, never typed;
- a **note** on the concept above it (`cf`, `including`, `class-here`, `for`,
  `see`, `example`, `other`), with the class numbers it refers to;
- the **continuation** of the caption or note above it;
- a running head (`... -- Continued`), which re-establishes the hierarchy on a
  new page and is not stored again.

Nothing is dropped: every word of every page read is accounted for, and the
output's `stats.coverage` says so. `check-classification-scheme.py` re-renders
the concepts and compares them word for word with the PDF.

Usage
-----
    python3 -I scripts/lcc-schedule-structure.py SCHEDULE.pdf \
        --subclass QA --subclass QB --subclass QC \
        --id lcc-class-q --edition 2024 --href URL -o OUT.json
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

WORD = re.compile(
    r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>'
)
# A class number in the left column: 1, 9.A1, 141.8.Q5, 51.3.A-Z, (145), 9.A5-Z,
# 1.A3-Z, 75.5-76.95 (a span printed as one number).
CLASS_NUMBER = re.compile(r"^\(?\d[0-9A-Z.\-]*\)?$")
NOTE_KINDS = [
    ("cf", re.compile(r"^Cf\.")),
    ("including", re.compile(r"^Including\b")),
    ("class-here", re.compile(r"^Class here\b")),
    ("for", re.compile(r"^For\b")),
    ("see", re.compile(r"^see\b")),
    ("example", re.compile(r"^e\.\s?g\.")),
    ("other", re.compile(
        r"^(Class\b|Prefer\b|Subarrange\b|Here\b|Apply\b|Under\b|Except\b|Classed\b|Use\b|"
        r"Divide\b|Arrange\b|Do not\b|Table\b|By\b(?=.*\b(?:date|language|region|country)))")),
]
REF = re.compile(r"\b(Q[A-Z]?|[A-Z]{1,3})(\d+(?:\.\d+)?(?:\.?[A-Z]\d*)*\+?)")
CONTINUED = re.compile(r"^(.*?)\s*--\s*Continued$")
SEE_IN_CAPTION = re.compile(r"^(.*?)\s+see\s+(.+)$")


@dataclass
class Line:
    page: int
    y: float
    words: list[tuple[float, str]]

    @property
    def x(self) -> float:
        return self.words[0][0]

    @property
    def text(self) -> str:
        return " ".join(w for _, w in self.words)


@dataclass
class Concept:
    id: str
    notation: str | None
    caption: str
    broader: str | None
    level: int
    page: int
    status: str = "current"
    see: list[str] = field(default_factory=list)
    notes: list[dict] = field(default_factory=list)


def read_pages(pdf: Path) -> list[list[Line]]:
    out = subprocess.run(["pdftotext", "-bbox", str(pdf), "-"], check=True, capture_output=True, text=True).stdout
    pages: list[list[Line]] = []
    for n, chunk in enumerate(out.split("<page ")[1:], start=1):
        rows: dict[int, list[tuple[float, str]]] = {}
        for x0, y0, _x1, _y1, w in WORD.findall(chunk):
            key = round(float(y0))
            # words of one printed line can differ in yMin by a point (subscripts, italics)
            for k in (key - 1, key + 1):
                if k in rows:
                    key = k
                    break
            rows.setdefault(key, []).append((float(x0), html.unescape(w)))
        pages.append([Line(n, y, sorted(ws)) for y, ws in sorted(rows.items())])
    return pages


def running_head(line: Line) -> str | None:
    """`QA   MATHEMATICS   QA` at the top of a page names the subclass."""
    if line.y < 55 and len(line.words) >= 2 and line.words[0][1] == line.words[-1][1]:
        return line.words[0][1]
    return None


def is_page_number(line: Line) -> bool:
    return line.y > 700 and len(line.words) == 1 and line.words[0][1].isdigit()


def note_kind(text: str) -> str | None:
    for kind, rx in NOTE_KINDS:
        if rx.match(text):
            return kind
    return None


def _norm(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _close(a: str, b: str) -> bool:
    """At most two single-character edits apart (catches the schedule's own typos)."""
    if abs(len(a) - len(b)) > 2:
        return False
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1] <= 2


def names_heading(head: str, caption: str) -> bool:
    """A running head names an open heading: the same words, an abbreviation of
    them (the head is a prefix of the caption), or the same words up to a typo."""
    h, c = _norm(head), _norm(caption)
    return bool(h) and (h == c or c.startswith(h + " ") or _close(h, c))


def notation_key(notation: str) -> tuple:
    """Shelf order of a class number within one subclass: the number, then the
    Cutter parts compared as decimals (LCC Cutters file as decimal fractions)."""
    body = re.sub(r"^Q[A-Z]?", "", notation).strip("()")
    head = re.match(r"\d+(?:\.\d+)?", body)
    num = float(head.group(0)) if head else -1.0
    rest = body[head.end():] if head else body
    cutters = tuple(re.findall(r"[A-Z]\d*", rest.split("-")[0]))
    return (num, cutters)


def parse(pages: list[list[Line]], subclasses: list[str], step: float) -> tuple[list[Concept], dict]:
    concepts: list[Concept] = []
    stats = {"pages": {}, "words": 0, "wordsAccounted": 0, "lines": 0, "unplaced": []}
    seen_ids: dict[str, int] = {}

    def new_id(sub: str, notation: str | None) -> str:
        base = notation if notation else f"{sub}-h"
        seen_ids[base] = seen_ids.get(base, 0) + 1
        if notation and seen_ids[base] == 1:
            return base
        return f"{base}{seen_ids[base]}" if notation else f"{base}{seen_ids[base]:04d}"

    for sub in subclasses:
        sub_pages = [p for p in pages if p and running_head(p[0]) == sub]
        if not sub_pages:
            raise SystemExit(f"no pages carry the running head {sub}")
        stats["pages"][sub] = [sub_pages[0][0].page, sub_pages[-1][0].page]
        # level 0 x: the indent of the subclass's own caption line ("Mathematics")
        body_xs = sorted(
            ln.x for p in sub_pages for ln in p[1:] if ln.x > 100 and not is_page_number(ln)
        )
        x0 = body_xs[0]
        root = Concept(id=new_id(sub, sub), notation=sub, caption="", broader=None, level=-1,
                       page=sub_pages[0][0].page)
        root_named = False
        concepts.append(root)
        stack: list[tuple[float, Concept]] = []
        last: tuple[str, float, object] | None = None  # (what, x, target)
        for page in sub_pages:
            body = page[1:]
            # A page opens by repeating the chain of headings it continues,
            # outermost first. The innermost is usually marked "-- Continued"
            # (sometimes wrapped onto a line of its own); some pages omit the
            # mark. Each repeated line must name an open heading, in order.
            rebuilt: list[tuple[float, Concept]] = []
            consumed = 0
            pos = 0
            while consumed < len(body):
                ln = body[consumed]
                if ln.words[0][0] < 100 and CLASS_NUMBER.match(ln.words[0][1]):
                    break
                text, used = ln.text, 1
                if consumed + 1 < len(body) and body[consumed + 1].text.strip() == "Continued":
                    text, used = text + " Continued", 2
                cap = re.sub(r"\s*--\s*(Continued)?\s*$", "", text)
                for j in range(pos, len(stack)):
                    if names_heading(cap, stack[j][1].caption):
                        rebuilt.append(stack[j])
                        pos = j + 1
                        if cap != stack[j][1].caption:
                            stats.setdefault("runningHeadVariants", []).append(
                                {"page": ln.page, "printed": cap, "heading": stack[j][1].id})
                        break
                else:
                    break
                consumed += used
                if text.endswith("Continued"):
                    break
            if consumed:
                stack = rebuilt
                for ln in body[:consumed]:
                    stats["words"] += len(ln.words)
                    stats["wordsAccounted"] += len(ln.words)
                    stats["lines"] += 1
                stats["runningHeads"] = stats.get("runningHeads", 0) + consumed
                stats["runningHeadWords"] = stats.get("runningHeadWords", 0) + sum(len(x.words) for x in body[:consumed])
                body = body[consumed:]
                last = None
            for ln in body:
                stats["words"] += len(ln.words)
                stats["lines"] += 1
                if is_page_number(ln):
                    stats["wordsAccounted"] += 1
                    stats["pageNumbers"] = stats.get("pageNumbers", 0) + 1
                    continue
                words = ln.words
                notation = None
                if words[0][0] < 100 and CLASS_NUMBER.match(words[0][1]):
                    notation = words[0][1]
                    words = words[1:]
                if not words:
                    stats["unplaced"].append({"page": ln.page, "text": ln.text, "why": "number without caption"})
                    continue
                x = words[0][0]
                text = " ".join(w for _, w in words)
                stats["wordsAccounted"] += len(ln.words)

                cont = CONTINUED.match(text)
                if notation is None and cont:
                    cap = cont.group(1)
                    for k in range(len(stack) - 1, -1, -1):
                        if names_heading(cap, stack[k][1].caption):
                            stack = stack[: k + 1]
                            break
                    else:
                        stats["unplaced"].append({"page": ln.page, "text": text, "why": "running head names no open heading"})
                    last = None
                    continue

                kind = note_kind(text) if notation is None else None
                if kind:
                    target = stack[-1][1] if stack else root
                    target.notes.append({"kind": kind, "text": text})
                    last = ("note", x, target)
                    continue
                if notation is None and last is not None and x >= last[1] + 1.5 * step:
                    # hanging indent: the line continues the caption or note above it
                    what, _, target = last
                    if what == "caption" and text[:1].isupper() and not re.search(r"(,|\band|\bof|\bthe|-)$", target.caption):
                        # an unlabelled scope note under the caption, not a wrapped caption
                        target.notes.append({"kind": "scope", "text": text})
                        last = ("note", x, target)
                        continue
                    if what == "note":
                        target.notes[-1]["text"] += " " + text
                    else:
                        target.caption += " " + text
                    continue

                if not root_named and notation is None and x <= x0 + step / 2:
                    root.caption = text
                    root_named = True
                    last = ("caption", x, root)
                    continue

                level = max(0, round((x - x0) / step))
                while stack and stack[-1][0] >= x - step / 2:
                    stack.pop()
                parent = stack[-1][1] if stack else root
                full = None
                status = "current"
                if notation:
                    if notation.startswith("("):
                        status = "bracketed"
                    full = sub + notation.strip("()")
                caption, see = text, []
                m = SEE_IN_CAPTION.match(text)
                if m and (notation is None or status == "bracketed"):
                    caption, see = m.group(1), [m.group(2)]
                c = Concept(id=new_id(sub, full), notation=full, caption=caption, broader=parent.id,
                            level=level, page=ln.page, status=status, see=see)
                concepts.append(c)
                stack.append((x, c))
                last = ("caption", x, c)
    return concepts, stats


def finish(concepts: list[Concept]) -> list[dict]:
    by_id = {c.id: c for c in concepts}
    children: dict[str, list[str]] = {}
    for c in concepts:
        if c.broader:
            children.setdefault(c.broader, []).append(c.id)
    span: dict[str, tuple] = {}

    def walk(cid: str) -> tuple | None:
        c = by_id[cid]
        keys = []
        if c.notation and c.status == "current" and c.broader is not None:
            keys.append((notation_key(c.notation), c.notation))
        for k in children.get(cid, []):
            s = walk(k)
            if s:
                keys.extend(s)
        if keys:
            lo, hi = min(keys)[1], max(keys)[1]
            span[cid] = ((min(keys)), (max(keys)))
            return [min(keys), max(keys)]
        return None

    for c in concepts:
        if c.broader is None:
            walk(c.id)
    out = []
    for c in concepts:
        d: dict = {"id": c.id}
        if c.notation and c.broader is not None:
            d["notation"] = c.notation
        d["kind"] = "subclass" if c.broader is None else ("class" if c.notation else ("see-reference" if c.see else "heading"))
        d["caption"] = c.caption
        if c.broader:
            d["broader"] = c.broader
        if c.id in span and (d["kind"] in ("heading", "subclass") or children.get(c.id)):
            (lo, hi) = span[c.id]
            d["span"] = {"from": lo[1], "to": hi[1]}
        if c.status != "current":
            d["status"] = c.status
        if c.see:
            d["see"] = c.see
        if c.notes:
            for n in c.notes:
                refs = sorted({a + b for a, b in REF.findall(n["text"])})
                if refs:
                    n["refs"] = refs
            d["notes"] = c.notes
        d["page"] = c.page
        out.append(d)
    return out


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pdf", type=Path)
    ap.add_argument("--subclass", action="append", required=True)
    ap.add_argument("--id", required=True)
    ap.add_argument("--title", default="Library of Congress Classification. Class Q: Science")
    ap.add_argument("--edition", required=True)
    ap.add_argument("--href", required=True)
    ap.add_argument("--step", type=float, default=8.35, help="indent per level, in points")
    ap.add_argument("-o", "--out", type=Path, required=True)
    a = ap.parse_args()
    pages = read_pages(a.pdf)
    concepts, stats = parse(pages, a.subclass, a.step)
    stats["coverage"] = round(stats["wordsAccounted"] / max(1, stats["words"]), 6)
    doc = {
        "$schema": "folio-classification-scheme/v1",
        "id": a.id,
        "title": a.title,
        "publisher": "Library of Congress, Policy, Training, and Cooperative Programs Division",
        "edition": a.edition,
        "source": {"href": a.href, "file": a.pdf.name, "sha256": sha256(a.pdf), "pages": len(pages)},
        "subclasses": a.subclass,
        "concepts": finish(concepts),
        "stats": stats,
        "producedBy": "scripts/lcc-schedule-structure.py",
    }
    a.out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n")
    kinds: dict[str, int] = {}
    for c in doc["concepts"]:
        kinds[c["kind"]] = kinds.get(c["kind"], 0) + 1
    print(f"{a.id}: {len(doc['concepts'])} concepts {kinds}; coverage {stats['coverage']}; "
          f"unplaced {len(stats['unplaced'])}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
