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

namespace Pent

/-- **The pentagon, Theorem I.** Numbered with a Roman numeral, as the source does.
Cited result: doc1#theorem:I -/
theorem pentagon_I : True := trivial

end Pent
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
              {"$schema": "folio-reference/v1", "id": "held", "title": "t", "library": {"dir": "library/doc1"},
               "author": [{"family": "Smith", "given": "A."}], "issued": {"date-parts": [[2024]]},
               "URL": "https://arxiv.org/abs/2401.01234"})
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
            {"kind": "theorem", "number": "I", "statement": "The   pentagon  holds.", "section_file": "sections/b.md",
             "pages": "7", "block_id": "thm-b-01", "evidence_location": "in-paper", "external_refs": []},
        ]})
        # A document (paper/paper.ts) with a chapter (ch/ch.ts) and a block whose lean field names the theorem.
        write(f"{root}/folio/folio.ts", "export default {};")
        write(f"{root}/folio/paper/paper.ts", "export default {};")
        write(f"{root}/folio/paper/ch/ch.ts", "export default {};")
        write(f"{root}/folio/paper/ch/pent.ts",
              'export default theorem({ label: "thm:pent", title: "The pentagon", lean: { ref: "pkg:Pent.pentagon_I" } });')
        write(f"{root}/folio/paper/lakefile.toml", 'name = "pkg"\n')
        write(f"{root}/folio/paper/x.lean", LEAN)
        write(f"{root}/folio/paper/y.md", MD)
        res = CRA.audit(root, f"{root}/folio/references", f"{root}/library", [f"{root}/folio"])
        real = CRA.realisations(res, root, CRA.Library(f"{root}/library"), [f"{root}/folio"])
        attached = CRA.attach_sources(real, CRA.load_references(f"{root}/folio/references"))
        # An entry no folio cites: its results still get an overview, from what ingestion recorded.
        write(f"{root}/library/doc2/candidates.json", {"_schema": "ingest-candidates/v1", "candidates": [
            {"kind": "remark", "number": "1.1", "statement": "Aside."},
            {"kind": "theorem", "number": "1.2", "statement": "T.", "pages": "3", "lean_status": "proved-here",
             "lean_decls": ["old/path/X.lean:foo_bar"]},
            {"kind": "lemma", "number": "1.3", "statement": "L.", "lean_status": "doc-cited-in-lean-unlinked-claim"},
            {"kind": "example", "number": "1.4", "statement": "E."},
        ]})
        n_ov = CRA.add_overviews(real, res, CRA.Library(f"{root}/library"), root)
    by = {r.get("claim_id") or r.get("doc") or r.get("key"): r for r in res["results"]}
    want = {
        "doc1#theorem:2.1": "defect",        # a sorry carries it
        "doc1#lemma:3.4": "stated",          # a named hypothesis
        "doc1#corollary:5.5": "proved",      # a theorem, no sorry
        "doc1#proposition:9.9": "not-extracted",
        "doc1#proposition:6.1": "extracted",
        "doc1#theorem:I": "proved",          # a Roman-numeral number is a number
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
    st = {x["claim"]: x for x in real.get("doc1", {}).get("statements", [])}
    pent = st.get("doc1#theorem:I", {})
    form = (pent.get("realisations") or [{}])[0]
    if form.get("name") != "Pent.pentagon_I" or form.get("href") != "en/lean/pkg/#/m/x/Pent.pentagon_I":
        failures.append(f"the Lean form is named in its namespace and linked in its package: {form}")
    if (form.get("description") or {}).get("text") != "**The pentagon, Theorem I.** Numbered with a Roman numeral, as the source does.":
        failures.append(f"the doc comment, less its link line, is the L2 reading: {form.get('description')}")
    if [u["href"] for u in form.get("usedBy", [])] != ["en/paper/#thm:pent"] or form["usedBy"][0]["how"] != "formalises":
        failures.append(f"the block that formalises it is in its document, not its chapter: {form.get('usedBy')}")
    if pent.get("excerpt") != {"text": "The pentagon holds.", "truncated": False, "layer": "L1"} or pent.get("block") != "thm-b-01":
        failures.append(f"the source's statement is quoted beside it: {pent}")
    if res["summary"]["proved"] != 2 or res["summary"]["stated"] != 1:
        failures.append(f"summary: {res['summary']}")
    want_src = {"title": "t", "reference": "held", "authors": ["A. Smith"], "issued": "2024",
                "url": "https://arxiv.org/abs/2401.01234"}
    if attached != 1 or real.get("doc1", {}).get("source") != want_src:
        failures.append(f"the entry names its source and links to it: {real.get('doc1', {}).get('source')}")
    ov1 = real.get("doc1", {}).get("overview") or {}
    if n_ov != 2 or ov1.get("tally") != {"proved": 2, "stated": 1, "defect": 1, "none": 1}:
        failures.append(f"every entry with results gets an overview, statuses from the ladder: {n_ov} {ov1.get('tally')}")
    if (ov1.get("citedBy") or {}).get("files") != 2:
        failures.append(f"the overview counts the folio files citing the entry: {ov1.get('citedBy')}")
    pent_row = next((r for r in ov1.get("results", []) if r["claim"] == "doc1#theorem:I"), {})
    if pent_row.get("lean") != [{"name": "Pent.pentagon_I", "status": "proved", "href": "en/lean/pkg/#/m/x/Pent.pentagon_I"}]:
        failures.append(f"a proved row links its declaration: {pent_row}")
    ov2 = real.get("doc2", {}).get("overview") or {}
    rows2 = {r["number"]: r for r in ov2.get("results", [])}
    if real.get("doc2", {}).get("statements") != [] or ov2.get("notListed") != {"remark": 1} or set(rows2) != {"1.2", "1.3", "1.4"}:
        failures.append(f"an uncited entry lists its results, remarks counted apart: {real.get('doc2')}")
    if rows2.get("1.2", {}).get("status") != "ingest-linked" or rows2["1.2"].get("lean") != [{"name": "foo_bar", "status": "unconfirmed"}]:
        failures.append(f"an ingest-time match is shown unconfirmed, never as proved: {rows2.get('1.2')}")
    if rows2.get("1.3", {}).get("status") != "paper-cited" or rows2.get("1.4", {}).get("status") != "none":
        failures.append(f"the other ingestion statuses: {rows2}")
    if any("statement" in r or "excerpt" in r for r in ov2.get("results", [])):
        failures.append("an overview row quotes no statement text")
    if failures:
        print("FAIL")
        for f in failures:
            print("  -", f)
        return 1
    print(f"ok — {len(res['results'])} cited results, one per rung; realisations for {len(real)} entr(ies)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
