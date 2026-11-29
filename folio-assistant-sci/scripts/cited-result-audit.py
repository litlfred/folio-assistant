#!/usr/bin/env python3
"""
cited-result-audit: every external result a paper folio cites, and how far
up the escalation ladder it has been taken.

The ladder is `skills/content/folio-paper-adapter/cited-result-escalation.md`.
A math paper's key results are extracted for every library entry; a result
that a folio author actually CITES is taken further, one rung at a time:

    not-held       the cited work has no library entry          -> ingest it
    paper-only     the citation names the work, not a result    -> name the result
    not-extracted  the result is not a candidate of the entry    -> extract it
    extracted      no Lean statement is linked to the claim     -> state it
    stated         a named hypothesis states it (no proof)      -> prove it
    proved         a theorem states it, with no sorry           -> done
    defect         a sorry or an axiom carries it               -> restate it

A result whose own proof the source gives elsewhere (`evidence_location`
`elsewhere` / `both`) also lists the external markers it builds on: the
escalation follows them, so the external result gets its own node, and the
cited result's Lean statement is built on that node rather than restated.

Where it reads (all deterministic, nothing is built or fetched):

  citations  Lean `-- Ref: [key] Theorem 3.2 …` and docstring `Ref:` lines;
             Markdown/TypeScript `\\cite[Thm. 3.2]{key}`; claim ids
             `<doc-id>#<kind>:<number>` anywhere in those files.
  links      a Lean declaration whose doc comment holds
             `Cited result: <doc-id>#<kind>:<number>`.
  refs       `<references>/<file>.json` (folio-reference/v1), whose
             `library.dir` names the entry.
  claims     `<library>/<doc-id>/candidates.json` (ingest-candidates/v1).

Report-only: it exits 0 whatever it finds, so it can run after a merge
without gating one. `--queue FILE` writes the actions, one per claim.

Usage:
  python3 cited-result-audit.py [--root .] [--references folio/references]
      [--library library] [--scan folio] [--json] [--queue FILE] [--limit N]
"""

from __future__ import annotations

import argparse
import collections
import json
import os
import re
import sys
from typing import Any

SCHEMA = "cited-result-audit/v1"

KINDS = {
    "theorem": "theorem", "thm": "theorem",
    "proposition": "proposition", "prop": "proposition",
    "lemma": "lemma", "lem": "lemma",
    "corollary": "corollary", "cor": "corollary",
    "definition": "definition", "def": "definition", "defn": "definition",
    "conjecture": "conjecture", "conj": "conjecture",
    "claim": "proposition", "remark": "remark", "rem": "remark",
    "example": "example",
}
RE_LOCATOR = re.compile(
    r"\b(?P<kind>Theorem|Thm|Proposition|Prop|Lemma|Lem|Corollary|Cor|Definition|Defn?|"
    r"Conjecture|Conj|Claim|Remark|Rem|Example)s?\.?\s*(?P<num>\d+(?:\.\d+)*)\b"
)
RE_LEAN_REF = re.compile(r"(?:--\s*|^\s*)Ref:\s*\[(?P<key>[A-Za-z0-9_:.+-]+)\](?P<rest>[^\n]*)", re.M)
RE_TEX_CITE = re.compile(r"\\cite(?:\[(?P<loc>[^\]]{1,60})\])?\{(?P<keys>[^}]+)\}")
RE_CLAIM_ID = re.compile(r"\b(?P<doc>[A-Za-z0-9][A-Za-z0-9._-]{2,80})#(?P<kind>[a-z]+):(?P<num>\d+(?:\.\d+)*)\b")
RE_CITED_LINK = re.compile(r"Cited result:\s*(?P<id>[A-Za-z0-9][A-Za-z0-9._-]{2,80}#[a-z]+:\d+(?:\.\d+)*)")
RE_DECL = re.compile(
    r"^(?:@\[[^\]]*\]\s*)?(?:(?:private|protected|noncomputable|nonrec)\s+)*"
    r"(?P<kw>theorem|lemma|def|abbrev|class|structure|axiom|instance)\s+(?P<name>[^\s:({\[]+)",
    re.M,
)
SKIP_DIRS = {".git", ".lake", "node_modules", "library", "uploads", "beans", "build", "_site", "dist"}
SCAN_EXT = (".lean", ".md", ".ts")

RUNG_ORDER = ["defect", "not-held", "unknown-reference", "paper-only", "not-extracted",
              "extracted", "stated", "proved"]
ACTION = {
    "unknown-reference": "add the reference record, or correct the key",
    "not-held": "ingest the cited work into the library (an open-access ingest bean names the result)",
    "paper-only": "cite the specific result (Theorem/Lemma number), not only the work",
    "not-extracted": "add the result to the entry's candidates.json (by hand, in the same shape)",
    "extracted": "state the result in Lean as a named hypothesis whose doc comment says `Cited result: <claim id>`",
    "stated": "prove it: replace the named hypothesis by a theorem with the same doc-comment link",
    "proved": None,
    "defect": "restate it as a named hypothesis: a sorry or an axiom is not a statement of a cited result",
}


def norm_kind(k: str) -> str:
    return KINDS.get(k.lower().rstrip("."), k.lower())


def walk(roots: list[str]):
    for r in roots:
        if os.path.isfile(r):
            yield r
            continue
        for dp, dns, fns in os.walk(r):
            dns[:] = [d for d in dns if d not in SKIP_DIRS and not d.startswith(".")]
            for fn in fns:
                if fn.endswith(SCAN_EXT):
                    yield os.path.join(dp, fn)


def load_references(ref_dir: str) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    if not os.path.isdir(ref_dir):
        return out
    for fn in sorted(os.listdir(ref_dir)):
        if not fn.endswith(".json"):
            continue
        try:
            d = json.load(open(os.path.join(ref_dir, fn), encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for k in {d.get("id"), fn[:-5]} - {None}:
            out[k] = d
    return out


def library_doc(ref: dict[str, Any]) -> str | None:
    lib = ref.get("library")
    d = lib.get("dir") if isinstance(lib, dict) else lib if isinstance(lib, str) else None
    return os.path.basename(d.rstrip("/")) if d else None


class Library:
    def __init__(self, root: str):
        self.root = root
        self._cache: dict[str, list[dict[str, Any]] | None] = {}

    def candidates(self, doc: str) -> list[dict[str, Any]] | None:
        if doc not in self._cache:
            p = os.path.join(self.root, doc, "candidates.json")
            try:
                self._cache[doc] = json.load(open(p, encoding="utf-8")).get("candidates", [])
            except (OSError, ValueError):
                self._cache[doc] = None if not os.path.isdir(os.path.join(self.root, doc)) else []
        return self._cache[doc]

    def held(self, doc: str) -> bool:
        return os.path.isdir(os.path.join(self.root, doc))

    def find(self, doc: str, kind: str | None, num: str) -> dict[str, Any] | None:
        cands = self.candidates(doc) or []
        hits = [c for c in cands if c.get("number") == num]
        if kind:
            exact = [c for c in hits if c.get("kind") == kind or norm_kind(c.get("source_kind") or "") == kind]
            hits = exact or hits
        return hits[0] if hits else None


def claim_id(doc: str, cand: dict[str, Any] | None, kind: str | None, num: str) -> str:
    if cand and cand.get("claim_id"):
        return cand["claim_id"]
    return f"{doc}#{(cand or {}).get('kind') or kind or 'result'}:{num}"


def lean_links(path: str, text: str) -> list[dict[str, Any]]:
    """Declarations that carry `Cited result: <id>` in the comment above them."""
    decls = list(RE_DECL.finditer(text))
    links = []
    for m in RE_CITED_LINK.finditer(text):
        nxt = next((d for d in decls if d.start() > m.end()), None)
        if not nxt:
            continue
        i = decls.index(nxt)
        end = decls[i + 1].start() if i + 1 < len(decls) else len(text)
        body = text[nxt.start():end]
        kw = nxt.group("kw")
        if kw == "axiom" or re.search(r"\bsorry\b", body):
            status = "defect"
        elif kw in ("theorem", "lemma"):
            status = "proved"
        else:
            status = "stated"
        links.append({"claim_id": m.group("id"), "decl": nxt.group("name"), "keyword": kw,
                      "status": status, "file": path, "line": text.count("\n", 0, nxt.start()) + 1})
    return links


def citations(path: str, text: str) -> list[dict[str, Any]]:
    out = []
    line_of = lambda pos: text.count("\n", 0, pos) + 1
    if path.endswith(".lean"):
        for m in RE_LEAN_REF.finditer(text):
            locs = [(norm_kind(x.group("kind")), x.group("num")) for x in RE_LOCATOR.finditer(m.group("rest"))]
            out.append({"key": m.group("key"), "locators": locs, "file": path, "line": line_of(m.start())})
    for m in RE_TEX_CITE.finditer(text):
        locs = [(norm_kind(x.group("kind")), x.group("num")) for x in RE_LOCATOR.finditer(m.group("loc") or "")]
        if not locs:  # "Theorem 3.2 of \cite{key}"
            before = text[max(0, m.start() - 40):m.start()]
            locs = [(norm_kind(x.group("kind")), x.group("num")) for x in RE_LOCATOR.finditer(before)][-1:]
        for key in m.group("keys").split(","):
            out.append({"key": key.strip(), "locators": locs, "file": path, "line": line_of(m.start())})
    for m in RE_CLAIM_ID.finditer(text):
        if text[max(0, m.start() - 15):m.start()].rstrip().endswith("Cited result:"):
            continue
        out.append({"doc": m.group("doc"), "locators": [(m.group("kind"), m.group("num"))],
                    "file": path, "line": line_of(m.start())})
    return out


def audit(root: str, ref_dir: str, lib_dir: str, scan: list[str]) -> dict[str, Any]:
    refs = load_references(ref_dir)
    lib = Library(lib_dir)
    claims: dict[str, dict[str, Any]] = {}
    links: dict[str, list[dict[str, Any]]] = collections.defaultdict(list)
    paper_only: dict[str, dict[str, Any]] = {}
    unknown: dict[str, dict[str, Any]] = {}
    for path in walk(scan):
        try:
            text = open(path, encoding="utf-8").read()
        except (OSError, UnicodeDecodeError):
            continue
        rel = os.path.relpath(path, root)
        if path.endswith(".lean"):
            for l in lean_links(rel, text):
                links[l["claim_id"]].append(l)
        for c in citations(rel, text):
            site = f"{c['file']}:{c['line']}"
            doc = c.get("doc")
            key = c.get("key")
            if key is not None:
                ref = refs.get(key)
                if ref is None:
                    unknown.setdefault(key, {"key": key, "rung": "unknown-reference", "sites": []})["sites"].append(site)
                    continue
                doc = library_doc(ref)
                if not doc or not lib.held(doc):
                    cid = f"ref:{key}"
                    e = claims.setdefault(cid, {"claim_id": cid, "key": key, "doc": doc, "rung": "not-held",
                                                "locators": [], "sites": []})
                    e["locators"] += [f"{k} {n}" for k, n in c["locators"] if f"{k} {n}" not in e["locators"]]
                    e["sites"].append(site)
                    continue
            elif not lib.held(doc):
                continue
            if not c["locators"]:
                paper_only.setdefault(doc, {"doc": doc, "key": key, "rung": "paper-only", "sites": []})["sites"].append(site)
                continue
            for kind, num in c["locators"]:
                cand = lib.find(doc, kind, num)
                cid = claim_id(doc, cand, kind, num)
                e = claims.setdefault(cid, {"claim_id": cid, "key": key, "doc": doc, "sites": [],
                                            "rung": "extracted" if cand else "not-extracted"})
                e["sites"].append(site)
                if cand:
                    e["statement"] = (cand.get("statement") or "")[:200]
                    e["evidence_location"] = cand.get("evidence_location")
                    # A marker dict ({marker, locator}) or, from older enrichment, a bare string.
                    ext = [r if isinstance(r, dict) else {"marker": str(r), "locator": None}
                           for r in cand.get("external_refs") or [] if r]
                    if cand.get("evidence_location") in ("elsewhere", "both") or ext:
                        e["builds_on"] = ext
    for cid, ls in links.items():
        e = claims.setdefault(cid, {"claim_id": cid, "doc": cid.split("#")[0], "sites": [], "rung": "extracted"})
        best = min(ls, key=lambda l: ["defect", "proved", "stated"].index(l["status"]))
        e["rung"] = best["status"]
        e["lean"] = [{k: l[k] for k in ("decl", "keyword", "status", "file", "line")} for l in ls]
    rows = list(claims.values()) + list(paper_only.values()) + list(unknown.values())
    for r in rows:
        r["action"] = ACTION.get(r["rung"])
        if r.get("builds_on") and r["rung"] != "proved":
            r["action"] = (r["action"] or "") + "; resolve the external result(s) it builds on and escalate them first"
        r["sites"] = sorted(set(r["sites"]))
    rows.sort(key=lambda r: (RUNG_ORDER.index(r["rung"]), -len(r["sites"]), str(r.get("claim_id") or r.get("doc") or r.get("key"))))
    summary = collections.Counter(r["rung"] for r in rows)
    return {"_schema": SCHEMA, "summary": {k: summary.get(k, 0) for k in RUNG_ORDER},
            "builds_on_external": sum(1 for r in rows if r.get("builds_on")), "results": rows}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--root", default=".")
    ap.add_argument("--references", default=None, help="default: <root>/folio/references")
    ap.add_argument("--library", default=None, help="default: <root>/library")
    ap.add_argument("--scan", action="append", default=None, help="file or directory; repeatable (default: <root>/folio)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--queue", default=None, help="write the actions as JSON to this file")
    ap.add_argument("--limit", type=int, default=40)
    a = ap.parse_args(argv)
    root = os.path.abspath(a.root)
    res = audit(root,
                a.references or os.path.join(root, "folio", "references"),
                a.library or os.path.join(root, "library"),
                [os.path.join(root, s) for s in (a.scan or ["folio"])])
    if a.queue:
        with open(a.queue, "w", encoding="utf-8") as fh:
            json.dump({"_schema": SCHEMA + "#queue",
                       "actions": [r for r in res["results"] if r["action"]]}, fh, indent=1, ensure_ascii=False)
    if a.json:
        json.dump(res, sys.stdout, indent=1, ensure_ascii=False)
        print()
        return 0
    s = res["summary"]
    print("cited results by rung: " + ", ".join(f"{k} {v}" for k, v in s.items()))
    print(f"building on an external result: {res['builds_on_external']}")
    for r in res["results"][: a.limit]:
        ident = r.get("claim_id") or r.get("doc") or r.get("key")
        print(f"  [{r['rung']}] {ident}  ({len(r['sites'])} site(s), e.g. {r['sites'][0] if r['sites'] else '-'})")
        if r.get("action"):
            print(f"      -> {r['action']}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
