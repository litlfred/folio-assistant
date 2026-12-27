"""Shared by the `lean-*-audits.py` scripts: read Lean files as text, and report candidates.

An audit is a function from the list of `Source` files to findings
`(file, line, declaration, detail)` or `(file, line, declaration, grade, detail)`.
A grade is `strong`, `medium` or `weak`; weak candidates are counted and listed
only with `--weak`.
"""
from __future__ import annotations

import argparse
import collections
import functools
import json
import pathlib
import re
import sys

ATTRIBUTE = r"(?:@\[[^\]]*\]\s*)?"
HEAD = re.compile(
    rf"^\s*{ATTRIBUTE}(?:private\s+|protected\s+|noncomputable\s+|partial\s+|unsafe\s+)*"
    r"(theorem|lemma|example|def|abbrev|instance|structure|class|inductive|opaque|axiom)\b(?:\s+([^\W\d][\w'.!?]*))?")
# A line at column 0 that ends the declaration above it. `omit [Inst] in` belongs to the next one.
ENDS = re.compile(
    r"^(?:end|namespace|section|open|variable|variables|import|attribute|omit|include|macro|notation|syntax"
    r"|set_option|deriving|local|@\[)\b|^\S.*\bin\s*$")
PROVABLE = {"theorem", "lemma", "example"}
GRADES = ("strong", "medium", "weak")

Decl = collections.namedtuple("Decl", "kind name line statement proof size")


def blank_comments(src: str) -> str:
    """Replace comments with spaces, keeping every newline so line numbers hold."""
    out, i, depth = [], 0, 0
    while m := re.compile(r"/-|-/" if depth else r"--[^\n]*|/-").search(src, i):
        before = src[i:m.start()]
        out.append((re.sub(r"[^\n]", " ", before) if depth else before) + " " * len(m[0]))
        depth += {"/-": 1, "-/": -1}.get(m[0], 0)
        i = m.end()
    return "".join(out) + (re.sub(r"[^\n]", " ", src[i:]) if depth else src[i:])


def line_of(text: str, at: int) -> int:
    return text.count("\n", 0, at) + 1


def split_proof(text: str) -> tuple[str, str]:
    """(statement, proof), split at the first `:=` outside brackets."""
    depth = 0
    for m in re.finditer(r"[(\[{⟨⦃]|[)\]}⟩⦄]|:=", text):
        if m[0] != ":=":
            depth += 1 if m[0] in "([{⟨⦃" else -1
        elif depth <= 0:
            return text[:m.start()], text[m.end():]
    return text, ""


def declarations(code: str) -> list[Decl]:
    lines = code.split("\n")
    heads = [(i, m) for i, line in enumerate(lines) if (m := HEAD.match(line))]
    found = []
    for (i, m), (limit, _) in zip(heads, [*heads[1:], (len(lines), None)]):
        end = next((j for j in range(i + 1, limit) if ENDS.match(lines[j])), limit)
        found.append(Decl(m[1], m[2] or "", i + 1, *split_proof("\n".join(lines[i:end])), end - i))
    return found


class Source:
    """One Lean file: its path under the root, its text, and its text without comments."""

    def __init__(self, path: str, src: str, in_block: bool = False):
        # `in_block`: the file sits beside the `.ts` of a content block of the same name.
        self.path, self.src, self.code, self.in_block = path, src, blank_comments(src), in_block

    @functools.cached_property
    def lines(self) -> list[str]:
        return self.src.split("\n")

    @functools.cached_property
    def decls(self) -> list[Decl]:
        return declarations(self.code)


def run(audits: dict, root: pathlib.Path, names=None, **options):
    """(number of files read, findings) for the chosen audits, or for all of them."""
    files = [Source(str(p.relative_to(root)), p.read_text(encoding="utf-8", errors="replace"), p.with_suffix(".ts").exists())
             for p in sorted(root.rglob("*.lean"))
             if p.is_file() and not {".lake", "build"} & set(p.relative_to(root).parts)]
    findings = []
    for name in names or audits:
        for path, line, decl, *grade, detail in audits[name](files, **options):
            findings.append({"audit": name, "file": path, "line": line, "decl": decl}
                            | ({"grade": grade[0]} if grade else {}) | {"detail": detail})
    return len(files), findings


def main(doc: str, audits: dict, graded: bool = False, flags: dict[str, str] | None = None) -> int:
    """The command line: `flags` maps the name of a further option to its help."""
    ap = argparse.ArgumentParser(description=doc.split("\n")[0])
    ap.add_argument("--root", default=".", help="directory to search (default: the working directory)")
    ap.add_argument("--audit", action="append", choices=audits, help="run only this audit; repeatable")
    for name, text in (flags or {}).items():
        ap.add_argument(f"--{name}", action="store_true", help=text)
    if graded:
        ap.add_argument("--weak", action="store_true", help="also list the weak candidates")
    ap.add_argument("--json", action="store_true", help="print the findings as JSON")
    args = ap.parse_args()
    names = args.audit or list(audits)
    read, findings = run(audits, pathlib.Path(args.root), names, **{n: getattr(args, n) for n in flags or {}})
    if not read:
        print(f"no Lean file under {args.root}: nothing was audited", file=sys.stderr)
        return 2
    counts = {name: collections.Counter(f.get("grade", "candidates") for f in findings if f["audit"] == name)
              for name in names}
    shown = [f for f in findings if f.get("grade") != "weak" or args.weak]
    if args.json:
        print(json.dumps({"files": read, "counts": counts, "findings": shown}, ensure_ascii=False, indent=1))
        return 0
    print(f"{read} Lean files")
    for name in names:
        print(f"\n{name}: " + ", ".join(f"{counts[name][g]} {g}" for g in (GRADES if graded else ("candidates",))))
        for f in shown:
            if f["audit"] == name:
                grade = f"{f['grade']}  " if graded else ""
                print(f"  {grade}{f['decl']}  {f['file']}:{f['line']}\n      {f['detail']}")
    return 0
