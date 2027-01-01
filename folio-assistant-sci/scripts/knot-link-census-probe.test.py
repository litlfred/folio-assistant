#!/usr/bin/env python3
"""
Exercise `knot-link-census-probe.py` on lines whose answers are known from
the censuses: a mislabelled link, a braid that closes to a different torus
link than the one it is called, and lines that are right and must stay quiet.

Needs SnapPy (`pip install snappy`); without it, says so and exits 0.

Run: python3 scripts/knot-link-census-probe.test.py
"""

from __future__ import annotations

import importlib.util
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("klc", os.path.join(HERE, "knot-link-census-probe.py"))
KLC = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(KLC)

# (line, expected verdicts in order of the assertions it yields)
CASES = [
    # The case that started the audit: 7^2_1 (L7a6) is not the Whitehead link.
    ("| $7^2_1$ (Whitehead-pair) | coupling |", [("nickname", False)]),
    ("the Whitehead link $5^2_1$ is the tau carrier", [("nickname", True)]),
    # A three-strand word that destabilises to sigma_1^2: the Hopf link, not
    # the trefoil.
    ("The trefoil operator $T_{2,3} = \\sigma_0 \\sigma_1 \\sigma_0$ has four eigenvalues", [("braid-closure", False)]),
    ("$e^- = \\sigma_0\\sigma_1\\sigma_0 \\in B_3$ (Hopf closure $T(2,2)$)", [("braid-closure", True)]),
    # Torus recognition, and a parenthesised power.
    ("the knot $4_1 = (\\sigma_0\\sigma_1^{-1})^2$.", [("braid-closure", True)]),
    ("$T(3,5) = (\\sigma_1\\sigma_2)^5$", [("braid-closure", True)]),
    # A volume to the digits quoted, and one that is wrong.
    ("$\\mathrm{Vol}(4_1) \\approx 2.0299$", [("volume", True)]),
    ("$\\mathrm{Vol}(4_1) \\approx 2.1299$", [("volume", False)]),
    # A parenthesis after a braid names another object, not its closure.
    ("$\\sigma_0^4\\sigma_1^{-1} \\in B_3$ ($4_1$ period coupling)", []),
    # Two knots in one sentence are not an identification.
    ("the figure-eight knot $4_1$ and the Borromean rings", [("nickname", True)]),
]


def main() -> int:
    if KLC.snappy is None:
        print("SKIP: SnapPy is not installed")
        return 0
    failed = 0
    cache: dict = {}
    for line, expected in CASES:
        got = [(a["kind"], a["agree"]) for a in KLC.check_line(line, cache)[0]]
        ok = got == expected
        failed += not ok
        print(("ok  " if ok else "FAIL"), line[:70], got if not ok else "")

    # End to end: the witness names the file, its hash and the candidate.
    with tempfile.TemporaryDirectory() as root:
        os.makedirs(os.path.join(root, "folio"))
        md = os.path.join(root, "folio", "block.md")
        with open(md, "w") as f:
            f.write("| $7^2_1$ (Whitehead-pair) | x |\n")
        out = os.path.join(root, "site", "audits", "knot-link-census.witness.json")
        rc = KLC.main(["--root", root, "--out", out])
        w = json.load(open(out))
        entry = w["files"].get(os.path.join("folio", "block.md"))
        ok = rc == 0 and w["$schema"] == KLC.SCHEMA and entry and entry["md_sha"] == KLC.sha12(md) \
            and w["summary"]["disagree"] == 1
        failed += not ok
        print(("ok  " if ok else "FAIL"), "witness end to end")
    print(f"{len(CASES) + 1 - failed}/{len(CASES) + 1} passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
