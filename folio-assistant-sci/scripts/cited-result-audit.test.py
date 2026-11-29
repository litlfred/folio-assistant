#!/usr/bin/env python3
"""
Exercise `cited-result-audit.py` on a fixture folio with one citation at
every rung of the escalation ladder (cited-result-escalation.md).

Run: python3 scripts/cited-result-audit.test.py
"""

from __future__ import annotations

import importlib.util
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("cra", os.path.join(HERE, "cited-result-audit.py"))
CRA = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(CRA)

LEAN = """
-- Ref: [held] Theorem 2.1, p. 4
-- Ref: [held] Lemma 3.4
-- Ref: [held] Corollary 5.5

/-- Smith's bound, stated until it is proved.
Cited result: doc1#lemma:3.4 -/
class SmithBoundHypothesis (n : Nat) : Prop where
  bound : n ≤ n

/-- Cited result: doc1#theorem:2.1 -/
theorem weyl_semisimple : True := by
  sorry

/-- Cited result: doc1#corollary:5.5 -/
theorem smith_corollary (n : Nat) : n ≤ n := le_refl n
"""

MD = r"""
By \cite[Prop. 9.9]{held} the map is proper, and by \cite[Prop. 6.1]{held} it is flat. The work as a whole is \cite{held}.
See also \cite{nothold} and \cite{missing}.
"""


def write(path: str, data) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(data if isinstance(data, str) else json.dumps(data))


def main() -> int:
    failures: list[str] = []
    with tempfile.TemporaryDirectory() as root:
        write(f"{root}/folio/references/held.json",
              {"$schema": "folio-reference/v1", "id": "held", "title": "t", "library": {"dir": "library/doc1"}})
        write(f"{root}/folio/references/nothold.json", {"$schema": "folio-reference/v1", "id": "nothold", "title": "u"})
        write(f"{root}/library/doc1/candidates.json", {"_schema": "ingest-candidates/v1", "candidates": [
            {"kind": "theorem", "number": "2.1", "statement": "Weyl.", "section_file": "sections/a.md",
             "evidence_location": "elsewhere", "external_refs": [{"marker": "[14]", "locator": "Thm. 3.1"}]},
            {"kind": "lemma", "number": "3.4", "statement": "Smith.", "section_file": "sections/a.md",
             "evidence_location": "in-paper", "external_refs": []},
            {"kind": "corollary", "number": "5.5", "statement": "Cor.", "section_file": "sections/a.md",
             "evidence_location": "in-paper", "external_refs": []},
            # Older enrichment wrote markers as bare strings.
            {"kind": "proposition", "number": "6.1", "statement": "Old.", "section_file": "sections/a.md",
             "evidence_location": "elsewhere", "external_refs": ["[GN98]"]},
        ]})
        write(f"{root}/folio/paper/x.lean", LEAN)
        write(f"{root}/folio/paper/y.md", MD)
        res = CRA.audit(root, f"{root}/folio/references", f"{root}/library", [f"{root}/folio"])
    by = {r.get("claim_id") or r.get("doc") or r.get("key"): r for r in res["results"]}
    want = {
        "doc1#theorem:2.1": "defect",        # a sorry carries it
        "doc1#lemma:3.4": "stated",          # a named hypothesis
        "doc1#corollary:5.5": "proved",      # a theorem, no sorry
        "doc1#proposition:9.9": "not-extracted",
        "doc1#proposition:6.1": "extracted",
        "doc1": "paper-only",
        "ref:nothold": "not-held",
        "missing": "unknown-reference",
    }
    got = {k: by[k]["rung"] if k in by else None for k in want}
    if got != want:
        failures.append(f"rungs: {got}")
    t21 = by.get("doc1#theorem:2.1", {})
    if t21.get("builds_on") != [{"marker": "[14]", "locator": "Thm. 3.1"}] or "external" not in (t21.get("action") or ""):
        failures.append(f"a result proved elsewhere lists what it builds on: {t21}")
    if by.get("doc1#proposition:6.1", {}).get("builds_on") != [{"marker": "[GN98]", "locator": None}]:
        failures.append(f"a bare-string marker is read: {by.get('doc1#proposition:6.1')}")
    if by.get("doc1#corollary:5.5", {}).get("action") is not None:
        failures.append("a proved result has no action")
    if res["summary"]["proved"] != 1 or res["summary"]["stated"] != 1:
        failures.append(f"summary: {res['summary']}")
    if failures:
        print("FAIL")
        for f in failures:
            print("  -", f)
        return 1
    print(f"ok — {len(res['results'])} cited results, one per rung")
    return 0


if __name__ == "__main__":
    sys.exit(main())
