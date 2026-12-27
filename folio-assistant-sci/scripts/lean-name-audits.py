#!/usr/bin/env python3
"""Two text audits for Lean names that a content block shares with something else.

Each lists CANDIDATES for a reader, never verdicts, with a grade: `strong`,
`medium`, or `weak`, which is counted but not printed unless `--weak` is given.
A name is read with its namespaces. A `private` declaration is left out, since
its name is hidden in its module. Two theorems agree when their statements do,
whatever their proofs; anything else agrees when its whole text does.

A Lean file beside a `.ts` file of the same name belongs to a content block.
It is compiled alone, and nothing imports it. Every other file is a library
module.

block-copy
    A block's file declares a name that the library declares too. A reader of
    the block sees its copy, and the library build checks the other. Strong
    when only one of the two is an `axiom` or `opaque`, because one then shows
    as proved what the other assumes; medium when the two differ in kind or
    text; weak when they agree. `check-mirror-drift.ts` compares the fields and
    parents of structures and classes more closely.

block-clash
    One name, stated differently in two blocks. Always weak: no build is
    affected, but the name means two things.

Names declared in two library modules are the matter of
`check-duplicate-decls.ts`.

Usage:
    python3 lean-name-audits.py [--root DIR] [--audit NAME ...] [--weak] [--json]

DIR is searched for `*.lean`, outside `.lake`. Exit 0 whatever is found, 2 when
no Lean file was read.
"""
from __future__ import annotations

import collections
import itertools
import re
import sys

import lean_text

SCOPE = re.compile(r"^\s*(?:(?:noncomputable|public)\s+)?(namespace|section|mutual)\b\s*([\w.'«»]*)|^\s*end\b\s*([\w.'«»]*)")
PRIVATE = re.compile(r"^\s*(?:@\[[^\]]*\]\s*)?(?:\w+\s+)*?private\b")
ASSUMED = {"axiom", "opaque"}

Site = collections.namedtuple("Site", "path line kind text")


def namespaces(code: str) -> list[str]:
    """The open namespace at each line."""
    stack, at = [], []
    for line in code.split("\n"):
        if m := SCOPE.match(line):
            if m[1]:
                stack.append((m[2], m[1] == "namespace"))
            else:
                # `end A.B` may close `namespace A` and `namespace B`.
                closed = ""
                while stack:
                    name, _ = stack.pop()
                    closed = f"{name}.{closed}" if closed else name
                    if len(closed) >= len(m[3]):
                        break
        at.append(".".join(name for name, is_namespace in stack if is_namespace))
    return at


def sites(files) -> dict[str, tuple[list[Site], list[Site]]]:
    """Full name -> (its declarations in library modules, those in block files), at most one for each file."""
    found = collections.defaultdict(lambda: ([], []))
    for f in files:
        at = namespaces(f.code)
        code = f.code.split("\n")
        for d in f.decls:
            if not d.name or PRIVATE.match(code[d.line - 1]):
                continue
            name = d.name.removeprefix("_root_.") if d.name.startswith("_root_.") else f"{at[d.line - 1]}.{d.name}".lstrip(".")
            text = d.statement if d.kind in lean_text.PROVABLE else d.statement + d.proof
            # The kind is compared apart: `lemma` is another word for `theorem`.
            words = re.sub(rf"^\s*{lean_text.ATTRIBUTE}(?:\w+\s+)*?{d.kind}\b", "", text).split()
            here = found[name][f.in_block]
            if not here or here[-1].path != f.path:
                here.append(Site(f.path, d.line, "theorem" if d.kind == "lemma" else d.kind, " ".join(words)))
    return found


def differ(a: Site, b: Site) -> str:
    if a.kind != b.kind:
        return f"{a.kind} here, {b.kind} there"
    return "" if a.text == b.text else "other text"


def block_copy(files):
    for name, (library, blocks) in sites(files).items():
        for block in blocks if library else ():
            how = differ(block, library[0])
            one_assumes = (block.kind in ASSUMED) != (library[0].kind in ASSUMED)
            grade = "strong" if one_assumes else "medium" if how else "weak"
            yield block.path, block.line, name, grade, f"library: {library[0].path}:{library[0].line} ({how or 'same text'})"


def block_clash(files):
    for name, (_, blocks) in sites(files).items():
        for a, b in itertools.pairwise(blocks):
            if how := differ(b, a):
                yield b.path, b.line, name, "weak", f"also {a.path}:{a.line} ({how})"


AUDITS = {"block-copy": block_copy, "block-clash": block_clash}

if __name__ == "__main__":
    sys.exit(lean_text.main(__doc__, AUDITS, graded=True))
