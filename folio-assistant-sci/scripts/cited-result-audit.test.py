#!/usr/bin/env python3
"""
Exercise `cited-result-audit.py` on a fixture folio with one citation at
every rung of the escalation ladder (cited-result-escalation.md).

Run: python3 scripts/cited-result-audit.test.py
"""

from __future__ import annotations

import contextlib
import importlib.util
import io
import json
import os
import sys
import tempfile
import types
import urllib.request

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

/-- The segment case.
Cited result: doc1#theorem:7.1 (part; missing: the statement for a
general polytope) -/
theorem segment_case : True := trivial

/-- Half of Theorem 7.2.
Cited result: doc1#theorem:7.2 (part; missing: uniqueness) -/
theorem half_7_2 : True := trivial

/-- Theorem 7.2.
Cited result: doc1#theorem:7.2 -/
theorem all_7_2 : True := trivial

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
        "doc1#theorem:7.1": "partial",       # a theorem that says what it does not prove
        "doc1#theorem:7.2": "proved",        # one theorem proves part of it, another all of it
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
    t71 = by.get("doc1#theorem:7.1", {})
    if (t71.get("lean") or [{}])[0].get("missing") != "the statement for a general polytope" or not t71.get("action"):
        failures.append(f"a partial proof says what is missing and has an action: {t71}")
    st = {x["claim"]: x for x in real.get("doc1", {}).get("statements", [])}
    pent = st.get("doc1#theorem:I", {})
    form = (pent.get("realisations") or [{}])[0]
    if form.get("name") != "Pent.pentagon_I" or form.get("href") != "en/lean/pkg/#/m/x/Pent.pentagon_I":
        failures.append(f"the Lean form is named in its namespace and linked in its package: {form}")
    if (form.get("description") or {}).get("text") != "**The pentagon, Theorem I.** Numbered with a Roman numeral, as the source does.":
        failures.append(f"the doc comment, less its link line, is the L2 reading: {form.get('description')}")
    if [u["href"] for u in form.get("usedBy", [])] != ["en/paper/#thm:pent"] or form["usedBy"][0]["how"] != "formalises":
        failures.append(f"the block that formalises it is in its document, not its chapter: {form.get('usedBy')}")
    seg = (st.get("doc1#theorem:7.1", {}).get("realisations") or [{}])[0]
    if (seg.get("description") or {}).get("text") != \
            "The segment case.\n\nProved in part. Missing: the statement for a general polytope.":
        failures.append(f"the page says what a partial proof leaves out: {seg.get('description')}")
    if CRA.overview_status("partial", None) != "stated":
        failures.append("an overview never counts a partial proof as proved")
    if pent.get("excerpt") != {"text": "The pentagon holds.", "truncated": False, "layer": "L1"} or pent.get("block") != "thm-b-01":
        failures.append(f"the source's statement is quoted beside it: {pent}")
    if res["summary"]["proved"] != 3 or res["summary"]["stated"] != 1:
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
    # A number alone does not name a result: the kind counts too, except between
    # the kinds of proved result in a source that numbers them in one sequence.
    with tempfile.TemporaryDirectory() as lib_root:
        entry = lambda *ks: {"candidates": [{"kind": k, "number": n} for k, n in ks]}  # noqa: E731
        write(f"{lib_root}/one/candidates.json", entry(("proposition", "3.20"), ("lemma", "3.12"), ("remark", "14")))
        write(f"{lib_root}/two/candidates.json", entry(("theorem", "1"), ("lemma", "1"), ("lemma", "2")))
        lib = CRA.Library(lib_root)
        for doc, kind, num, want in [
            ("one", "theorem", "3.20", "proposition"), ("one", "theorem", "14", None), ("one", "remark", "14", "remark"),
            ("one", "definition", "3.12", None), ("one", None, "14", "remark"),
            ("two", "theorem", "2", None), ("two", "lemma", "2", "lemma"),
        ]:
            got = (lib.find(doc, kind, num) or {}).get("kind")
            if got != want:
                failures.append(f"{kind} {num} in entry {doc!r}: matched {got}, wanted {want}")
    # An arXiv id stored as a string is read as the id; any other shape gives no PDF.
    with tempfile.TemporaryDirectory() as lib_root, tempfile.TemporaryDirectory() as cache:
        shapes = {"object": {"id": "math/0001057", "version": "1"}, "string": "math/0001057v1", "prefixed": "arXiv:math/0001057v1",
                  "list": ["math/0001057"], "number": 57, "null": None}
        asked: list[str] = []
        real_open = urllib.request.urlopen

        def refuse(req, timeout=None):
            asked.append(req.full_url)
            raise OSError("no network in a test")

        for shape, arxiv in shapes.items():
            write(f"{lib_root}/{shape}/candidates.json", {"provenance": {"arxiv": arxiv}})
            asked.clear()
            urllib.request.urlopen = refuse
            try:
                with contextlib.redirect_stderr(io.StringIO()):
                    pdf = CRA.source_pdf(types.SimpleNamespace(root=lib_root), shape, None, cache)
            except Exception as e:  # noqa: BLE001 — the crash is what this checks for
                failures.append(f"source_pdf stops on an arXiv id given as {shape}: {e!r}")
                continue
            finally:
                urllib.request.urlopen = real_open
            want = [u.format(id="math/0001057v1") for u in CRA.ARXIV_PDF] if shape in ("object", "string", "prefixed") else []
            if pdf is not None or asked != want:
                failures.append(f"source_pdf for an arXiv id given as {shape}: asked {asked}, wanted {want}")

    # Verify write_realisations writes <OUT>/index.json rollup + <OUT>/prov/<doc>.prov.jsonld W3C PROV snippets
    with tempfile.TemporaryDirectory() as out_dir:
        # Attach a synthetic ±2-paragraph cropped PNG snapshot to doc1#theorem:I
        snap_png = os.path.join(out_dir, "snapshots", "doc1", "theorem-I.png")
        os.makedirs(os.path.dirname(snap_png), exist_ok=True)
        with open(snap_png, "wb") as fh:
            fh.write(b"\x89PNG\r\n\x1a\nFAKEPNGDATA")
        pent["snapshot"] = {
            "layer": "L1",
            "href": "assets/library/realisations/snapshots/doc1/theorem-I.png",
            "page": 7,
            "pageRange": [7, 7],
            "width": 400,
            "height": 220,
            "truncated": False,
            "context": [4, 4],
            "contextParagraphs": [2, 2],
            "marked": True,
        }
        written = CRA.write_realisations(real, out_dir)
        if len(written) != 2:
            failures.append(f"write_realisations wrote {len(written)} entry files, wanted 2")
        idx_path = os.path.join(out_dir, "index.json")
        prov_path = os.path.join(out_dir, "prov", "doc1.prov.jsonld")
        if not os.path.isfile(idx_path):
            failures.append("write_realisations must emit index.json rollup")
        else:
            idx = json.load(open(idx_path, encoding="utf-8"))
            if idx.get("$schema") != "library-realisations-index/v1":
                failures.append(f"index.json schema mismatch: {idx.get('$schema')}")
            if idx.get("byReference") != {"held": "doc1"}:
                failures.append(f"index.json byReference map: {idx.get('byReference')}")
            by_id = {e["id"]: e for e in idx.get("entries", [])}
            e1 = by_id.get("doc1", {})
            e2 = by_id.get("doc2", {})
            if not e1.get("isExternal") or not e1.get("hasLean") or e1.get("ownPackage") is not None:
                failures.append(f"doc1 rollup flags wrong: {e1}")
            if e1.get("leanPackage") != "pkg" or e1.get("leanRoute") != "en/lean/pkg/" or e1.get("leanUmlHref") != "en/lean/pkg/uml/api.mmd":
                failures.append(f"doc1 Lean package/route/UML hrefs wrong: {e1}")
            if e1.get("blockUmlHref") != "en/paper/uml/content-graph.svg":
                failures.append(f"doc1 blockUmlHref wrong: {e1}")
            if not e1.get("hasProvSnapshot") or e1.get("snapshotCount") != 1:
                failures.append(f"doc1 PROV snapshot flags wrong: {e1}")
            if e1.get("tally") != {"proved": 2, "stated": 1, "defect": 1, "ingest-linked": 0, "paper-cited": 0, "none": 1}:
                failures.append(f"doc1 rollup 6-key tally wrong: {e1.get('tally')}")
            if e2.get("hasProvSnapshot") or e2.get("snapshotCount") != 0 or e2.get("tally") != {
                "proved": 0, "stated": 0, "defect": 0, "ingest-linked": 1, "paper-cited": 1, "none": 1
            }:
                failures.append(f"doc2 rollup wrong: {e2}")
            snaps = e1.get("snapshots") or []
            if len(snaps) != 1 or snaps[0].get("contextParagraphs") != [2, 2] or snaps[0].get("page") != 7 or not snaps[0].get("provNode"):
                failures.append(f"doc1 snapshot preview wrong: {snaps}")
            if idx.get("totals", {}).get("withProvSnapshots") != 1 or idx.get("totals", {}).get("snapshots") != 1:
                failures.append(f"index.json totals wrong: {idx.get('totals')}")
        if not os.path.isfile(prov_path):
            failures.append("write_realisations must emit prov/doc1.prov.jsonld W3C PROV graph")
        else:
            prov = json.load(open(prov_path, encoding="utf-8"))
            ctx = prov.get("@context") or {}
            graph = prov.get("@graph") or []
            snip_nodes = [n for n in graph if isinstance(n.get("@type"), list) and "prov:Entity" in n["@type"]]
            if ctx.get("prov") != "http://www.w3.org/ns/prov#" or len(snip_nodes) != 1:
                failures.append(f"prov JSON-LD structure wrong: {prov}")
            else:
                sn = snip_nodes[0]
                if sn.get("prov:wasQuotedFrom") != {"@id": "https://arxiv.org/abs/2401.01234"}:
                    failures.append(f"prov:wasQuotedFrom wrong: {sn}")
                if (sn.get("sci:snippet") or {}).get("contextParagraphs") != [2, 2] or not (sn.get("spdx:checksum") or {}).get("spdx:checksumValue"):
                    failures.append(f"prov snippet metadata/sha256 missing: {sn}")
        doc1_written = json.load(open(os.path.join(out_dir, "doc1.json"), encoding="utf-8"))
        if not doc1_written.get("provGraph") or len(doc1_written.get("provSnippets") or []) != 1 or (doc1_written.get("lean") or {}).get("umlHref") != "en/lean/pkg/uml/api.mmd":
            failures.append(f"doc1.json RHS popup fields missing: {doc1_written.get('provGraph')} {doc1_written.get('lean')}")

    if failures:
        print("FAIL")
        for f in failures:
            print("  -", f)
        return 1
    print(f"ok — {len(res['results'])} cited results, one per rung; realisations, index.json rollup & W3C PROV snippets for {len(real)} entr(ies)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
