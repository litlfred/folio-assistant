#!/usr/bin/env python3
"""
check-classification-scheme — the QA/QC gate for a `folio-classification-scheme/v1`
file produced from a printed schedule (today: `lcc-schedule-structure.py`).

A parser that reads hierarchy from indentation can be wrong in ways that look
right: a heading split in two across a page break, a note swallowed into a
caption, a class number filed under the wrong parent. Each check below catches
one such failure, against the source rather than against the parser's own
output:

  structure   ids unique, every `broader` resolves, no cycles, one root per subclass
  coverage    the parser's own word count: every word on every page placed
  roundtrip   re-render every concept, note and class number and compare the word
              multiset with the PDF's words; the only words left over may be
              running heads ("... -- Continued"), page headers and page numbers
  shelf       class numbers in document order never go backwards within a subclass
  spans       every child's span lies inside its parent's span
  disjoint    siblings occupy increasing, non-overlapping ranges in document
              order (catches a concept filed under the wrong parent)
  siblings    no two headings with the same caption under one parent (the
              signature of a heading split across a page break)
  refs        every class number named in a note or `see` parses as an LCC notation
  outline     (with --outline) every range in the published outline names a
              heading; a heading whose span leaves the outline's range is listed
              as edition drift, since outline and schedule are dated separately

Exit 0 when every check passes, 1 otherwise. `--json` writes the report.

Usage
-----
    python3 -I scripts/check-classification-scheme.py SCHEME.json --pdf SCHEDULE.pdf \
        [--outline OUTLINE.pdf] [--json REPORT.json]
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("lcc", HERE / "lcc-schedule-structure.py")
lcc = importlib.util.module_from_spec(_spec)
sys.modules["lcc"] = lcc
_spec.loader.exec_module(lcc)  # type: ignore[union-attr]

# Each repeated group starts with a character no other part of it can match,
# so a failed match backtracks in linear time (CodeQL py/redos).
NOTATION = re.compile(r"^Q[A-Z]?\d+(?:\.\d+)?(?:\.?[A-Z]\d*)*(?:-[0-9A-Z.]+)?\+?$")
OUTLINE_LINE = re.compile(r"^(Q[A-Z]?)\s*(\(?\d+(?:\.\d+)?\)?)-(\(?\d+(?:\.\d+)?\)?)\s+(.+?)\s*$")


def check(scheme: dict, pdf: Path, outline: Path | None) -> dict:
    concepts = scheme["concepts"]
    by_id = {c["id"]: c for c in concepts}
    report: dict[str, dict] = {}

    # structure
    errs = []
    dup = [i for i, n in Counter(c["id"] for c in concepts).items() if n > 1]
    errs += [f"duplicate id {i}" for i in dup]
    for c in concepts:
        b = c.get("broader")
        if b and b not in by_id:
            errs.append(f"{c['id']}: broader {b} does not resolve")
        seen, cur = set(), c["id"]
        while cur:
            if cur in seen:
                errs.append(f"{c['id']}: cycle through {cur}")
                break
            seen.add(cur)
            cur = by_id.get(cur, {}).get("broader")
    roots = [c["id"] for c in concepts if not c.get("broader")]
    if sorted(roots) != sorted(scheme["subclasses"]):
        errs.append(f"roots {roots} != subclasses {scheme['subclasses']}")
    report["structure"] = {"ok": not errs, "errors": errs[:50], "count": len(errs)}

    # coverage
    st = scheme["stats"]
    report["coverage"] = {"ok": st["wordsAccounted"] == st["words"] and not st["unplaced"],
                          "words": st["words"], "accounted": st["wordsAccounted"],
                          "unplaced": len(st["unplaced"])}

    # roundtrip
    pages = lcc.read_pages(pdf)
    pdf_words: Counter = Counter()
    head_words: Counter = Counter()
    for sub in scheme["subclasses"]:
        lo, hi = st["pages"][sub]
        for p in pages:
            if p and lo <= p[0].page <= hi:
                pdf_words.update(w for ln in p for _, w in ln.words)
                head_words.update(w for _, w in p[0].words)
    rendered: Counter = Counter()
    caption_words: Counter = Counter()
    for c in concepts:
        if c.get("broader") is None:
            words = c["caption"].split()
        else:
            words = []
            if c.get("notation"):
                num = re.sub(r"^Q[A-Z]?", "", c["notation"])
                words.append(f"({num})" if c.get("status") == "bracketed" else num)
            words += c["caption"].split()
            for s in c.get("see", []):
                words += ["see"] + s.split()
        rendered.update(words)
        caption_words.update(set(c["caption"].split()))
        for n in c.get("notes", []):
            rendered.update(n["text"].split())
    missing = rendered - pdf_words          # rendered words the PDF does not have
    extra = pdf_words - rendered            # PDF words nothing rendered
    allowed = {"--", "Continued"} | set(head_words)
    # a running head that abbreviates or misspells its heading (recorded by the parser)
    for v in st.get("runningHeadVariants", []):
        allowed |= set(v["printed"].split())
    unexplained = {w: n for w, n in extra.items()
                   if w not in allowed and w not in caption_words and not w.isdigit()}
    # the words left over must be exactly the page headers, page numbers and running heads
    expected_left = sum(head_words.values()) + st.get("pageNumbers", 0) + st.get("runningHeadWords", 0)
    report["roundtrip"] = {"ok": not missing and not unexplained and sum(extra.values()) == expected_left,
                           "expectedLeftOver": expected_left,
                           "pdfWords": sum(pdf_words.values()), "rendered": sum(rendered.values()),
                           "leftOver": sum(extra.values()),
                           "missing": dict(list(missing.items())[:40]),
                           "unexplained": dict(list(unexplained.items())[:40])}

    # shelf order, per subclass, in document order (bracketed numbers are out of use and may sit anywhere)
    errs = []
    last: dict[str, tuple] = {}
    for c in concepts:
        n = c.get("notation")
        if not n or c.get("status") == "bracketed":
            continue
        sub = re.match(r"Q[A-Z]?", n).group(0)
        k = lcc.notation_key(n)
        if sub in last and k < last[sub][0]:
            errs.append(f"{n} (p.{c['page']}) files before {last[sub][1]}")
        last[sub] = (k, n)
    report["shelf"] = {"ok": not errs, "errors": errs[:50], "count": len(errs)}

    # spans: recompute every span from the tree and compare with the one stored
    kids_of: dict[str, list[str]] = {}
    for c in concepts:
        if c.get("broader"):
            kids_of.setdefault(c["broader"], []).append(c["id"])
    recomputed: dict[str, tuple] = {}

    def walk(cid: str):
        c = by_id[cid]
        keys = []
        if c.get("notation") and c.get("status") != "bracketed":
            keys.append((lcc.notation_key(c["notation"]), c["notation"]))
        for k in kids_of.get(cid, []):
            r = walk(k)
            if r:
                keys += list(r)
        if keys:
            recomputed[cid] = (min(keys), max(keys))
            return recomputed[cid]
        return None

    for r in roots:
        walk(r)
    errs = []
    for c in concepts:
        if "span" in c:
            r = recomputed.get(c["id"])
            if not r or (r[0][1], r[1][1]) != (c["span"]["from"], c["span"]["to"]):
                errs.append(f"{c['id']}: stored span {c['span']} != recomputed {r and (r[0][1], r[1][1])}")
    for c in concepts:
        if "span" in c and c["id"] in recomputed:
            c["span"] = {"from": recomputed[c["id"]][0][1], "to": recomputed[c["id"]][1][1]}
    for c in concepts:
        b = by_id.get(c.get("broader") or "")
        if not b or "span" not in b or "span" not in c:
            continue
        if lcc.notation_key(c["span"]["from"]) < lcc.notation_key(b["span"]["from"]) or \
           lcc.notation_key(c["span"]["to"]) > lcc.notation_key(b["span"]["to"]):
            errs.append(f"{c['id']} {c['span']} outside {b['id']} {b['span']}")
    report["spans"] = {"ok": not errs, "errors": errs[:50], "count": len(errs)}

    # disjoint: siblings, taken in document order, occupy increasing, non-overlapping
    # ranges of the shelf. A concept filed under the wrong parent breaks this.
    errs = []
    kids: dict[str, list[dict]] = {}
    for c in concepts:
        if c.get("broader"):
            kids.setdefault(c["broader"], []).append(c)
    for parent, cs in kids.items():
        prev = None
        for c in cs:
            if c.get("status") == "bracketed":
                continue
            r = recomputed.get(c["id"])
            rng = (r[0][1], r[1][1]) if r else None
            if not rng:
                continue
            lo, hi = lcc.notation_key(rng[0]), lcc.notation_key(rng[1])
            if prev and lo < prev[1]:
                errs.append(f"{parent}: {c['id']} starts at {rng[0]}, before sibling {prev[2]} ends at {prev[3]}")
            if not prev or hi > prev[1]:
                prev = (lo, hi, c["id"], rng[1])
    report["disjoint"] = {"ok": not errs, "errors": errs[:50], "count": len(errs)}

    # siblings
    cnt = Counter((c.get("broader"), c["caption"]) for c in concepts if c["kind"] == "heading")
    errs = [f"{b}: '{cap}' x{n}" for (b, cap), n in cnt.items() if n > 1]
    report["siblings"] = {"ok": not errs, "errors": errs[:50], "count": len(errs)}

    # refs
    errs = []
    total = 0
    for c in concepts:
        refs = [r for n in c.get("notes", []) for r in n.get("refs", [])]
        refs += [s.split()[0] for s in c.get("see", [])]
        for r in refs:
            total += 1
            if r.startswith("Q") and not NOTATION.match(r.rstrip(".,;")):
                errs.append(f"{c['id']}: {r}")
    report["refs"] = {"ok": not errs, "checked": total, "errors": errs[:50], "count": len(errs)}

    # outline
    if outline:
        text = subprocess.run(["pdftotext", "-layout", str(outline), "-"], capture_output=True,
                              text=True, check=True).stdout
        rows, errs, warns = 0, [], []
        for line in text.splitlines():
            m = OUTLINE_LINE.match(line.strip())
            if not m or m.group(1) not in scheme["subclasses"]:
                continue
            rows += 1
            sub, lo, hi, cap = m.group(1), m.group(2).strip("()"), m.group(3).strip("()"), m.group(4)
            cap = re.sub(r"\s+", " ", cap)
            klo, khi = lcc.notation_key(sub + lo), lcc.notation_key(sub + hi)
            hit = [c for c in concepts if c.get("span") and c["id"].startswith(sub)
                   and (lcc.names_heading(cap, c["caption"]) or lcc.names_heading(c["caption"], cap))]
            if not hit:
                errs.append(f"{sub}{lo}-{hi} '{cap}': no heading of that name")
                continue
            inside = [c for c in hit if klo <= lcc.notation_key(c["span"]["from"])
                      and lcc.notation_key(c["span"]["to"]) <= (khi[0] + 1, ())]
            if not inside:
                warns.append(f"{sub}{lo}-{hi} '{cap}': heading spans "
                            + ", ".join(f"{h['span']['from']}-{h['span']['to']}" for h in hit))
        # A name the outline gives that no heading carries is a failure. A span that
        # differs from the outline's range is reported, not failed: the outline and
        # the schedule are separate publications and need not be the same edition.
        report["outline"] = {"ok": not errs, "rows": rows, "errors": errs, "count": len(errs),
                             "editionDrift": warns}
    return report


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("scheme", type=Path)
    ap.add_argument("--pdf", type=Path, required=True)
    ap.add_argument("--outline", type=Path)
    ap.add_argument("--json", type=Path)
    a = ap.parse_args()
    scheme = json.loads(a.scheme.read_text())
    report = check(scheme, a.pdf, a.outline)
    for name, r in report.items():
        detail = {k: v for k, v in r.items() if k != "ok" and v not in ([], {}, 0)}
        print(f"{'PASS' if r['ok'] else 'FAIL'} {name}: {json.dumps(detail, ensure_ascii=False)[:600]}")
    if a.json:
        a.json.write_text(json.dumps(report, ensure_ascii=False, indent=1) + "\n")
    return 0 if all(r["ok"] for r in report.values()) else 1


if __name__ == "__main__":
    sys.exit(main())
