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
    partial        a theorem proves only part of it, and says so -> prove the rest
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
             `Cited result: <doc-id>#<kind>:<number>`. A theorem that proves
             a special case, one clause, or a conditional form says so:
             `Cited result: <id> (part; missing: <what is not proved>)`.
  refs       `<references>/<file>.json` (folio-reference/v1), whose
             `library.dir` names the entry.
  claims     `<library>/<doc-id>/candidates.json` (ingest-candidates/v1).

Report-only: it exits 0 whatever it finds, so it can run after a merge
without gating one. `--queue FILE` writes the actions, one per claim.

Usage:
  python3 cited-result-audit.py [--root .] [--references folio/references]
      [--library library] [--scan folio] [--json] [--queue FILE] [--limit N]
      [--realisations DIR [--block-page T] [--lean-page T]
       [--snapshots [--pdf-dir D] [--fetch-open CACHE]] [--overview]]

`--realisations DIR` also writes, per library entry, the cited results that
have a Lean form: the source's statement (an excerpt, L1), the doc comment
(L2) and the declaration (L3), with the blocks that cite or formalise it. The
library viewer and the bibliography read these files (folio-assistant-core
skill `realisation-layers`). With `--snapshots` each quoted statement also
gets a PNG cropped from its source PDF (`statement_snapshot.py`): the
statement as printed, since a formula seldom survives text extraction.
With `--overview` every entry with extracted results also gets an
`overview`: each result's number, kind, pages and Lean status (the ladder's
proved / stated / defect, else what ingestion recorded), a tally, and where the
folio cites the entry. It lists no statement text.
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
# The kinds a source may number in one sequence, and an author may name for one another.
PROVED_KINDS = {"theorem", "proposition", "lemma", "corollary"}
# A result's number: arabic and dotted (`3.2`), a Roman numeral (Kirillov's
# `Theorem I`), or a capital letter, optionally dotted (`Theorem A`, `A.1`).
# Uppercase only, so a word after the kind ("Theorem In") is never a number.
NUM = r"(?:\d+(?:\.\d+)*|[IVXLC]+(?:\.\d+)*|[A-Z](?:\.\d+)*)"
RE_LOCATOR = re.compile(
    r"\b(?P<kind>Theorem|Thm|Proposition|Prop|Lemma|Lem|Corollary|Cor|Definition|Defn?|"
    r"Conjecture|Conj|Claim|Remark|Rem|Example)s?\.?\s*(?P<num>" + NUM + r")(?![\w])"
)
RE_LEAN_REF = re.compile(r"(?:--\s*|^\s*)Ref:\s*\[(?P<key>[A-Za-z0-9_:.+-]+)\](?P<rest>[^\n]*)", re.M)
RE_TEX_CITE = re.compile(r"\\cite(?:\[(?P<loc>[^\]]{1,60})\])?\{(?P<keys>[^}]+)\}")
RE_CLAIM_ID = re.compile(r"\b(?P<doc>[A-Za-z0-9][A-Za-z0-9._-]{2,80})#(?P<kind>[a-z]+):(?P<num>" + NUM + r")(?![\w])")
RE_CITED_LINK = re.compile(
    r"Cited result:\s*(?P<id>[A-Za-z0-9][A-Za-z0-9._-]{2,80}#[a-z]+:" + NUM + r")(?![\w])"
    r"(?P<part>\s*\(part\s*[;:,]\s*missing:\s*(?P<missing>[^()]*)\))?"
)
RE_DECL = re.compile(
    r"^(?:@\[[^\]]*\]\s*)?(?:(?:private|protected|noncomputable|nonrec)\s+)*"
    r"(?P<kw>theorem|lemma|def|abbrev|class|structure|axiom|instance)\s+(?P<name>[^\s:({\[]+)",
    re.M,
)
SKIP_DIRS = {".git", ".lake", "node_modules", "library", "uploads", "beans", "build", "_site", "dist"}
SCAN_EXT = (".lean", ".md", ".ts")

RUNG_ORDER = ["defect", "not-held", "unknown-reference", "paper-only", "not-extracted",
              "extracted", "stated", "partial", "proved"]
ACTION = {
    "unknown-reference": "add the reference record, or correct the key",
    "not-held": "ingest the cited work into the library (an open-access ingest bean names the result)",
    "paper-only": "cite the specific result (Theorem/Lemma number), not only the work",
    "not-extracted": "add the result to the entry's candidates.json (by hand, in the same shape)",
    "extracted": "state the result in Lean as a named hypothesis whose doc comment says `Cited result: <claim id>`",
    "stated": "prove it: replace the named hypothesis by a theorem with the same doc-comment link",
    "partial": "prove the rest: the doc comment says what is missing; then drop the `(part; …)` mark",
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

    @staticmethod
    def kinds(cand: dict[str, Any]) -> set[str]:
        return {cand.get("kind") or "", norm_kind(cand.get("source_kind") or "")}

    def _one_counter(self, cands: list[dict[str, Any]], kind: str, hits: list[dict[str, Any]]) -> bool:
        """May `hits`, of another kind, be the result cited as `kind`?

        "Theorem 3.20" for the source's Proposition 3.20 is a common slip, and
        harmless when the source numbers its results in one sequence. "Theorem
        14" is never Remark 14, and in a source that has both a Theorem 2 and a
        Lemma 2 the kind is part of the number.
        """
        if kind not in PROVED_KINDS or not all(self.kinds(c) & PROVED_KINDS for c in hits):
            return False
        seen: dict[str, str] = {}
        for c in cands:
            k = min(self.kinds(c) & PROVED_KINDS, default=None)
            if k and c.get("number") and seen.setdefault(c["number"], k) != k:
                return False
        return True

    def find(self, doc: str, kind: str | None, num: str) -> dict[str, Any] | None:
        cands = self.candidates(doc) or []
        hits = [c for c in cands if c.get("number") == num]
        if kind:
            exact = [c for c in hits if self.kinds(c) & {kind}]
            hits = exact or (hits if self._one_counter(cands, kind, hits) else [])
        return hits[0] if hits else None


def claim_id(doc: str, cand: dict[str, Any] | None, kind: str | None, num: str) -> str:
    if cand and cand.get("claim_id"):
        return cand["claim_id"]
    return f"{doc}#{(cand or {}).get('kind') or kind or 'result'}:{num}"


RE_SCOPE = re.compile(r"^(?P<kw>namespace|section|end)(?:[ \t]+(?P<name>[^\s]+))?[ \t]*$", re.M)


def namespace_at(text: str, pos: int) -> str:
    """The `namespace` a declaration at `pos` is in, from the `namespace` /
    `section` / `end` lines above it (a nameless `end` closes a section)."""
    stack: list[tuple[str, str | None]] = []
    for m in RE_SCOPE.finditer(text, 0, pos):
        kw, name = m.group("kw"), m.group("name")
        if kw in ("namespace", "section"):
            stack.append((kw, name))
        elif stack:
            stack.pop()
    return ".".join(n for k, n in stack if k == "namespace" and n)


def doc_comment(text: str, at: int) -> str | None:
    """The `/-- … -/` doc comment holding position `at`, as written, or None."""
    start = text.rfind("/--", 0, at)
    end = text.find("-/", at)
    if start < 0 or end < 0 or text.rfind("-/", start, at) >= 0:
        return None
    return text[start + 3:end].strip()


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
            status = "partial" if m.group("part") else "proved"
        else:
            status = "stated"
        name = nxt.group("name")
        ns = namespace_at(text, nxt.start())
        full = name[len("_root_."):] if name.startswith("_root_.") else f"{ns}.{name}" if ns else name
        links.append({"claim_id": m.group("id"), "decl": name, "name": full, "keyword": kw,
                      "status": status, "file": path, "line": text.count("\n", 0, nxt.start()) + 1,
                      "doc": doc_comment(text, m.start())}
                     | ({"missing": " ".join(m.group("missing").split())} if status == "partial" else {}))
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
        best = min(ls, key=lambda l: ["defect", "proved", "partial", "stated"].index(l["status"]))
        e["rung"] = best["status"]
        e["lean"] = [{k: l[k] for k in ("decl", "name", "keyword", "status", "file", "line", "doc", "missing") if k in l} for l in ls]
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


# ── Realisations: each cited result's statement in the source (L1) beside
# its computable forms (here, Lean: the doc comment is the L2 reading, the
# declaration the L3 one), for the library viewer and the bibliography. The
# file shape, `library-realisation/v1`, is the platform's
# (cat-harness-tools `schemas/library/library-realisation.ts`); this writes it.

REALISATION_SCHEMA = "library-realisation/v1"
BLOCK_PAGE = "en/{document}/#{label}"
LEAN_PAGE = "en/lean/{package}/#/m/{module}/{name}"
EXCERPT = 400  # characters of the source's statement quoted, to identify the result
REALISATION_ROUTE = "assets/library/realisations"  # where a site holds the files (the platform's LIBRARY_REALISATION_SITE_DIR)
ARXIV_PDF = ("https://arxiv.org/pdf/{id}", "https://export.arxiv.org/pdf/{id}")  # open copies, tried in order
RE_TS_LABEL = re.compile(r"""\blabel:\s*["'](?P<v>[^"']+)["']""")
RE_TS_TITLE = re.compile(r"""\btitle:\s*["'](?P<v>(?:[^"'\\]|\\.)*)["']""")


def lean_package(root: str, rel: str) -> tuple[str, str] | None:
    """(package name, module) for a Lean file: the nearest lakefile above it."""
    d = os.path.dirname(os.path.join(root, rel))
    while d.startswith(root) and d != os.path.dirname(d):
        for lf in ("lakefile.toml", "lakefile.lean"):
            f = os.path.join(d, lf)
            if os.path.isfile(f):
                t = open(f, encoding="utf-8").read()
                m = re.search(r'^\s*name\s*=\s*"([^"]+)"', t, re.M) or re.search(r"^\s*package\s+«?([\w-]+)»?", t, re.M)
                mod = os.path.relpath(os.path.join(root, rel), d)[: -len(".lean")].replace(os.sep, ".")
                return (m.group(1) if m else os.path.basename(d)), mod
        d = os.path.dirname(d)
    return None


def block_of(root: str, rel: str, stops: frozenset[str] = frozenset()) -> dict[str, Any] | None:
    """The content block a file belongs to: its `<name>.ts` sibling's label and
    title, and the document it is in (the nearest `<dir>/<dir>.ts`)."""
    stem = os.path.join(root, os.path.splitext(rel)[0])
    ts = stem + ".ts"
    if not os.path.isfile(ts):
        return None
    t = open(ts, encoding="utf-8").read()
    lab = RE_TS_LABEL.search(t)
    if not lab:
        return None
    # The OUTERMOST `<dir>/<dir>.ts`: a chapter is often one too, the document holds it.
    d = os.path.dirname(ts)
    doc = None
    # A scanned root (`folio/`, whose `folio.ts` lists the documents) is not one.
    while d.startswith(root) and d != root and d not in stops:
        if os.path.isfile(os.path.join(d, os.path.basename(d) + ".ts")):
            doc = os.path.basename(d)
        d = os.path.dirname(d)
    if not doc:
        return None
    tit = RE_TS_TITLE.search(t)
    return {"label": lab.group("v"), "title": tit.group("v") if tit else lab.group("v"),
            "document": doc, "path": os.path.relpath(ts, root)}


def lean_users(root: str, scan: list[str]) -> dict[str, list[str]]:
    """Block `.ts` files by the Lean names their `lean` field references (`pkg:Name`)."""
    out: dict[str, list[str]] = collections.defaultdict(list)
    ref = re.compile(r"""["'](?:[\w-]+:)?(?P<n>[A-Z_a-z][\w.']*)["']""")
    for path in walk(scan):
        if not path.endswith(".ts"):
            continue
        try:
            t = open(path, encoding="utf-8").read()
        except (OSError, UnicodeDecodeError):
            continue
        k = t.find("lean:")
        if k < 0:
            continue
        seg = t[k:k + 2000]
        for m in ref.finditer(seg[: seg.find("}") + 1 if "}" in seg else len(seg)]):
            out[m.group("n")].append(os.path.relpath(path, root))
    return out


def realisations(res: dict[str, Any], root: str, lib: "Library", scan: list[str],
                 block_page: str = BLOCK_PAGE, lean_page: str = LEAN_PAGE) -> dict[str, dict[str, Any]]:
    """`library-realisation/v1` documents, one per library entry with a Lean-linked cited result."""
    users = lean_users(root, scan)
    stops = frozenset(os.path.abspath(x) for x in scan)
    docs: dict[str, dict[str, Any]] = {}
    for r in res["results"]:
        if not r.get("lean") or not r.get("claim_id") or "#" not in r["claim_id"]:
            continue
        doc, rest = r["claim_id"].split("#", 1)
        kind, _, num = rest.partition(":")
        cand = next((c for c in lib.candidates(doc) or [] if c.get("claim_id") == r["claim_id"]), None) \
            or lib.find(doc, kind, num)
        blocks: dict[str, dict[str, Any]] = {}
        for site in r.get("sites", []):
            b = block_of(root, site.rsplit(":", 1)[0], stops)
            if b:
                blocks.setdefault(b["path"], {**b, "how": "cites"})
        forms = []
        for l in r["lean"]:
            pm = lean_package(root, l["file"])
            used = dict(blocks)
            for ts in users.get(l["name"], []):
                b = block_of(root, ts, stops)
                if b:
                    used[b["path"]] = {**b, "how": "formalises"}
            form: dict[str, Any] = {
                "layer": "L3", "form": "lean", "name": l["name"], "keyword": l["keyword"],
                "status": l["status"], "source": {"path": l["file"], "line": l["line"]},
            }
            if pm:
                form["package"], form["module"] = pm
                form["href"] = lean_page.format(package=pm[0], module=pm[1], name=l["name"])
            if l.get("doc"):
                # The doc comment is the L2 reading: the statement in words, beside its L3 form.
                # A `(part; missing: …)` mark can run over several lines: fold it first, then say what is missing.
                doc_text = RE_CITED_LINK.sub(lambda m: f"Cited result: {m.group('id')}", l["doc"])
                text = "\n".join(x for x in doc_text.splitlines() if not RE_CITED_LINK.search(x)).strip()
                if l.get("missing"):
                    text = f"{text}\n\nProved in part. Missing: {l['missing']}.".strip()
                if text:
                    form["description"] = {"layer": "L2", "text": text}
            form["usedBy"] = [{k: b[k] for k in ("label", "title", "document", "path", "how")}
                              | {"href": block_page.format(document=b["document"], label=b["label"])}
                              for b in sorted(used.values(), key=lambda b: (b["how"] != "formalises", b["path"]))]
            forms.append(form)
        st: dict[str, Any] = {"claim": r["claim_id"], "kind": kind, "number": num, "rung": r["rung"],
                              "realisations": forms}
        if cand:
            for k_src, k in (("name", "name"), ("pages", "pages"), ("section_title", "section"),
                             ("section_file", "sectionFile"), ("block_id", "block")):
                if cand.get(k_src):
                    st[k] = cand[k_src]
            text = re.sub(r"\s+", " ", cand.get("statement") or "").strip()
            if text:
                st["excerpt"] = {"text": text[:EXCERPT], "truncated": len(text) > EXCERPT, "layer": "L1"}
        d = docs.setdefault(doc, {"$schema": REALISATION_SCHEMA, "id": doc,
                                  "generatedBy": "folio-assistant-sci/scripts/cited-result-audit.py",
                                  "statements": []})
        d["statements"].append(st)
    for d in docs.values():
        d["statements"].sort(key=lambda x: x["claim"])
    return docs


# ── Overview: every numbered result of an entry with how far its Lean has got,
# not only the cited ones that have a Lean form (owner, 2026-12-04: a per-paper
# "this paper's Lean" overview for every ingested paper). Only result numbers,
# kinds and pages are listed: no statement text beyond what `statements` quotes.

# The statuses an overview row can have, in the order a page lists them. The
# first three are the ladder's (a `Cited result:` link names the claim); the
# rest come from ingestion, which links nothing a reader can check.
OVERVIEW_STATUSES = ("proved", "stated", "defect", "ingest-linked", "paper-cited", "none")
NOT_RESULTS = frozenset({"remark"})  # kinds an overview counts but does not list


def overview_status(rung: str | None, lean_status: str | None) -> str:
    if rung == "partial":
        return "stated"  # the platform's overview has no status for a partial proof, and it is not proved
    if rung in ("proved", "stated", "defect"):
        return rung
    if lean_status in ("proved-here", "proved-in-mathlib"):
        # Ingestion matched a declaration by name; no `Cited result:` link confirms it.
        return "ingest-linked"
    if lean_status in ("doc-cited-in-lean-unlinked-claim", "sorry-in-lean"):
        return "paper-cited"
    return "none"


def add_overviews(docs: dict[str, dict[str, Any]], res: dict[str, Any], lib: "Library",
                  root: str, lean_page: str = LEAN_PAGE, source_base: str | None = None) -> int:
    """Give every library entry with extracted results an `overview`: each result
    (kind, number, pages, block) with its Lean status, a tally, and where the folio
    cites the entry. Creates the entry's file when it has no realised statement.
    Returns how many entries got one."""
    by_claim = {r["claim_id"]: r for r in res["results"] if r.get("claim_id")}
    sites: dict[str, set[str]] = collections.defaultdict(set)
    for r in res["results"]:
        d = r.get("doc") or ((r.get("claim_id") or "").split("#", 1)[0] or None)
        if d:
            sites[d].update(s.rsplit(":", 1)[0] for s in r.get("sites", []))
    n = 0
    try:
        entries = sorted(e for e in os.listdir(lib.root) if os.path.isdir(os.path.join(lib.root, e)))
    except OSError:
        return 0
    for doc in entries:
        cands = lib.candidates(doc) or []
        if not cands:
            continue
        rows, skipped = [], collections.Counter()
        for c in cands:
            kind = c.get("kind") or norm_kind(c.get("source_kind") or "") or "result"
            if kind in NOT_RESULTS:
                skipped[kind] += 1
                continue
            cid = c.get("claim_id") or claim_id(doc, c, kind, c.get("number") or "")
            r = by_claim.get(cid)
            row: dict[str, Any] = {"claim": cid, "kind": kind,
                                   "status": overview_status(r and r.get("rung"), c.get("lean_status"))}
            for k_src, k in (("number", "number"), ("pages", "pages"), ("block_id", "block")):
                if c.get(k_src):
                    row[k] = str(c[k_src])
            if r and r.get("lean"):
                lean = []
                for l in r["lean"]:
                    f: dict[str, Any] = {"name": l["name"], "status": l["status"]}
                    pm = lean_package(root, l["file"])
                    if pm:
                        f["href"] = lean_page.format(package=pm[0], module=pm[1], name=l["name"])
                    lean.append(f)
                row["lean"] = lean
            elif row["status"] == "ingest-linked" and c.get("lean_decls"):
                # Names only: the path ingestion recorded may have moved since.
                row["lean"] = [{"name": x.rsplit(":", 1)[-1], "status": "unconfirmed"} for x in c["lean_decls"]]
            rows.append(row)
        if not rows and not sites.get(doc):
            continue
        by_dir = collections.Counter(os.path.dirname(s) for s in sites.get(doc, ()))
        ov: dict[str, Any] = {
            "results": rows,
            "tally": {s: k for s in OVERVIEW_STATUSES if (k := sum(1 for x in rows if x["status"] == s))},
            "notListed": dict(sorted(skipped.items())),
            "citedBy": {"files": len(sites.get(doc, ())),
                        "places": [{"path": p, "files": k} | ({"href": source_base.rstrip("/") + "/" + p} if source_base else {})
                                   for p, k in sorted(by_dir.items(), key=lambda x: (-x[1], x[0]))]},
        }
        d = docs.setdefault(doc, {"$schema": REALISATION_SCHEMA, "id": doc,
                                  "generatedBy": "folio-assistant-sci/scripts/cited-result-audit.py",
                                  "statements": []})
        d["overview"] = ov
        n += 1
    return n


def attach_sources(docs: dict[str, dict[str, Any]], refs: dict[str, dict[str, Any]]) -> int:
    """Give each realisation file its source's attribution: title, authors, venue, year
    and the URL to read it at, from the folio's reference record (owner, 2026-12-04:
    "only fair use for lean w/ links back to source"). Returns how many got one."""
    by_doc: dict[str, tuple[str, dict[str, Any]]] = {}
    for key, ref in sorted(refs.items()):
        d = library_doc(ref)
        if d and d not in by_doc:
            by_doc[d] = (ref.get("id") or key, ref)
    n = 0
    for doc_id, d in docs.items():
        if doc_id not in by_doc:
            continue
        key, ref = by_doc[doc_id]
        csl = ref.get("csl") if isinstance(ref.get("csl"), dict) else ref
        title = csl.get("title")
        if not title:
            continue
        src: dict[str, Any] = {"title": title, "reference": key}
        authors = [" ".join(x for x in (a.get("given"), a.get("family")) if x) or a.get("literal", "")
                   for a in csl.get("author") or [] if isinstance(a, dict)]
        if any(authors):
            src["authors"] = [a for a in authors if a]
        parts = (csl.get("issued") or {}).get("date-parts") or []
        if parts and parts[0]:
            src["issued"] = str(parts[0][0])
        if csl.get("container-title"):
            src["container"] = csl["container-title"]
        url = csl.get("URL") or ref.get("url") or (f"https://doi.org/{csl['DOI']}" if csl.get("DOI") else None)
        if url:
            src["url"] = url
        d["source"] = src
        n += 1
    return n


def source_pdf(lib: "Library", doc: str, pdf_dir: str | None, fetch_cache: str | None) -> str | None:
    """A PDF of the entry to crop snapshots from: one given (`<pdf_dir>/<doc>.pdf`),
    one the library holds, or (with `fetch_cache`) its open arXiv copy, fetched once."""
    if pdf_dir and os.path.isfile(os.path.join(pdf_dir, doc + ".pdf")):
        return os.path.join(pdf_dir, doc + ".pdf")
    d = os.path.join(lib.root, doc)
    for base, _, files in os.walk(d):
        for f in sorted(files):
            if f.lower().endswith(".pdf"):
                return os.path.join(base, f)
    if not fetch_cache:
        return None
    meta: Any = {}
    try:
        meta = json.load(open(os.path.join(d, "candidates.json"), encoding="utf-8")).get("provenance", {}).get("arxiv") or {}
    except (OSError, ValueError, AttributeError):
        pass
    if isinstance(meta, str):  # the id itself, a version suffix included
        meta = {"id": meta.strip().removeprefix("arXiv:")}
    if not isinstance(meta, dict) or not isinstance(meta.get("id"), str) or not meta["id"]:
        return None
    ident = meta["id"] + (f"v{meta['version']}" if meta.get("version") else "")
    out = os.path.join(fetch_cache, doc + ".pdf")
    if os.path.isfile(out):
        return out
    import urllib.request
    os.makedirs(fetch_cache, exist_ok=True)
    for url in ARXIV_PDF:
        try:
            req = urllib.request.Request(url.format(id=ident), headers={"User-Agent": "folio-assistant-sci cited-result-audit"})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
            if body[:5] == b"%PDF-":
                with open(out, "wb") as fh:
                    fh.write(body)
                return out
            print(f"snapshot: {url.format(id=ident)} is not a PDF; trying the next copy", file=sys.stderr)
        except OSError as e:
            print(f"snapshot: {url.format(id=ident)} could not be read ({e}); trying the next copy", file=sys.stderr)
    return None


def add_snapshots(docs: dict[str, dict[str, Any]], lib: "Library", out_dir: str, route: str,
                  pdf_dir: str | None = None, fetch_cache: str | None = None) -> int:
    """Crop each statement's snapshot (L1, as printed, with ±2 surrounding paragraphs)
    beside its excerpt. Only a statement the file already quotes gets one: an entry
    whose text is withheld has no excerpt, and so no snapshot."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("statement_snapshot", os.path.join(os.path.dirname(os.path.abspath(__file__)), "statement_snapshot.py"))
    snap = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(snap)  # type: ignore[union-attr]
    if not snap.available():
        print("snapshot: poppler-utils (pdftotext, pdftoppm) not installed; no snapshots", file=sys.stderr)
        return 0
    n = 0
    for doc, d in sorted(docs.items()):
        todo = [s for s in d["statements"] if s.get("excerpt")]
        pdf = source_pdf(lib, doc, pdf_dir, fetch_cache) if todo else None
        if not pdf:
            continue
        for s in todo:
            cand = next((c for c in lib.candidates(doc) or [] if c.get("claim_id") == s["claim"]), None) or {}
            text = cand.get("statement") or s["excerpt"]["text"]
            slug = re.sub(r"[^A-Za-z0-9_-]+", "-", s["claim"].split("#", 1)[1])
            rel = f"snapshots/{doc}/{slug}.png"
            got = snap.snapshot(pdf, text, os.path.join(out_dir, rel))
            if got:
                prov_route = f"{route.rstrip('/')}/prov/{doc}.prov.jsonld"
                s["snapshot"] = {
                    "layer": "L1",
                    "href": f"{route.rstrip('/')}/{rel}",
                    "page": got["page"],
                    "pageRange": got.get("pageRange", [got["page"], got["page"]]),
                    "width": got["width"],
                    "height": got["height"],
                    "truncated": got["cut"],
                    "context": got["context"],
                    "contextParagraphs": got.get("contextParagraphs", [snap.CONTEXT_PARAGRAPHS, snap.CONTEXT_PARAGRAPHS]),
                    "marked": got["marked"],
                    **({"sha256": got["sha256"]} if got.get("sha256") else {}),
                    "provNode": f"{prov_route}#snippet-{slug}",
                }
                n += 1
    return n


INDEX_SCHEMA = "library-realisations-index/v1"
PROV_CONTEXT = {
    "@base": "https://litlfred.github.io/folio-assistant-sci/v0/",
    "prov": "http://www.w3.org/ns/prov#",
    "dcterms": "http://purl.org/dc/terms/",
    "dcat": "http://www.w3.org/ns/dcat#",
    "spdx": "http://spdx.org/rdf/terms#",
    "cat-harness": "https://litlfred.github.io/cat-harness/v0/ns/",
    "sci": "https://litlfred.github.io/folio-assistant-sci/v0/ns/",
}


def _lean_route_for_package(lean_page: str, pkg: str) -> str:
    """Derive the package-root Lean viewer route (e.g. `en/lean/<pkg>/`) from `lean_page`."""
    prefix = lean_page.split("#", 1)[0]
    if "{package}" in prefix:
        rendered = prefix.replace("{package}", pkg)
    else:
        rendered = f"{prefix.rstrip('/')}/{pkg}/"
    return rendered.rstrip("/") + "/"


def _snapshot_slug(claim: str) -> str:
    part = claim.split("#", 1)[1] if "#" in claim else claim
    return re.sub(r"[^A-Za-z0-9_-]+", "-", part)


def _file_sha256(path: str) -> str | None:
    if not os.path.isfile(path):
        return None
    import hashlib
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _entry_tally(d: dict[str, Any]) -> dict[str, int]:
    """Always return all 6 OVERVIEW_STATUSES keys with integer counts."""
    counts = {k: 0 for k in OVERVIEW_STATUSES}
    ov = d.get("overview")
    if isinstance(ov, dict) and isinstance(ov.get("tally"), dict):
        for k in OVERVIEW_STATUSES:
            counts[k] = int(ov["tally"].get(k, 0))
        return counts
    for st in d.get("statements", []):
        rung = overview_status(st.get("rung"), None)
        if rung in counts:
            counts[rung] += 1
    return counts


def _entry_lean_summary(d: dict[str, Any], lean_page: str = LEAN_PAGE) -> dict[str, Any]:
    """Collect primary Lean package, viewer route, API UML href, block UML href, and top L3 declarations."""
    pkg_counts: collections.Counter[str] = collections.Counter()
    doc_counts: collections.Counter[str] = collections.Counter()
    decls: list[dict[str, Any]] = []
    seen_decls: set[str] = set()
    for st in d.get("statements", []):
        claim = st.get("claim", "")
        for form in st.get("realisations", []):
            pkg = form.get("package")
            if pkg:
                pkg_counts[pkg] += 1
            for u in form.get("usedBy", []):
                if u.get("document"):
                    doc_counts[u["document"]] += 1
            name = form.get("name")
            if name and name not in seen_decls:
                seen_decls.add(name)
                entry_decl: dict[str, Any] = {
                    "name": name,
                    "status": form.get("status", "stated"),
                    "claim": claim,
                }
                if form.get("module"):
                    entry_decl["module"] = form["module"]
                if form.get("href"):
                    entry_decl["href"] = form["href"]
                decls.append(entry_decl)

    own_pkg = d.get("ownPackage") if isinstance(d.get("ownPackage"), str) and d.get("ownPackage") else None
    lean_pkg = pkg_counts.most_common(1)[0][0] if pkg_counts else own_pkg
    lean_route = _lean_route_for_package(lean_page, lean_pkg) if lean_pkg else None
    lean_uml = f"{lean_route}uml/api.mmd" if lean_route else None
    primary_doc = doc_counts.most_common(1)[0][0] if doc_counts else None
    block_uml = f"en/{primary_doc}/uml/content-graph.svg" if primary_doc else None
    tally = _entry_tally(d)
    has_lean = bool(decls or tally["proved"] or tally["stated"] or tally["defect"] or tally["ingest-linked"])
    return {
        "hasLean": has_lean,
        "ownPackage": own_pkg,
        "leanPackage": lean_pkg,
        "leanRoute": lean_route,
        "leanUmlHref": lean_uml,
        "blockUmlHref": block_uml,
        "topDeclarations": decls[:5],
    }


def write_prov_snippets(docs: dict[str, dict[str, Any]], out_dir: str,
                        route: str = REALISATION_ROUTE) -> list[str]:
    """Emit W3C PROV-O JSON-LD files (`<out_dir>/prov/<doc>.prov.jsonld`) for every
    entry that carries cropped L1 fair-use statement snippets, and attach `provGraph`
    and `provSnippets` directly to each entry document for paper-reader RHS popups."""
    prov_dir = os.path.join(out_dir, "prov")
    written: list[str] = []
    route_clean = route.rstrip("/")
    for doc, d in sorted(docs.items()):
        snaps: list[tuple[dict[str, Any], dict[str, Any]]] = [
            (st, st["snapshot"]) for st in d.get("statements", []) if isinstance(st.get("snapshot"), dict)
        ]
        if not snaps:
            continue
        os.makedirs(prov_dir, exist_ok=True)
        prov_rel = f"prov/{doc}.prov.jsonld"
        prov_href = f"{route_clean}/{prov_rel}"
        src = d.get("source") if isinstance(d.get("source"), dict) else {}
        primary_iri = src.get("url") or f"library/{doc}"
        graph: list[dict[str, Any]] = [
            {
                "@id": primary_iri,
                "@type": "prov:Entity",
                **({"dcterms:title": src["title"]} if src.get("title") else {}),
                **({"dcterms:creator": src["authors"]} if src.get("authors") else {}),
                **({"dcterms:issued": src["issued"]} if src.get("issued") else {}),
                **({"dcterms:isPartOf": src["container"]} if src.get("container") else {}),
                **({"dcat:landingPage": src["url"]} if src.get("url") else {}),
            }
        ]
        prov_snippets: list[dict[str, Any]] = []
        for st, snap in snaps:
            claim = st.get("claim", "")
            slug = _snapshot_slug(claim)
            node_id = snap.get("provNode") or f"{prov_href}#snippet-{slug}"
            snap["provNode"] = node_id
            page = snap.get("page")
            page_range = snap.get("pageRange") or ([page, page] if page is not None else None)
            ctx_paras = snap.get("contextParagraphs") or [2, 2]
            href = snap.get("href", "")
            sha = snap.get("sha256")
            if not sha and href.startswith(route_clean + "/"):
                local_rel = href[len(route_clean) + 1:]
                sha = _file_sha256(os.path.join(out_dir, local_rel))
                if sha:
                    snap["sha256"] = sha
            excerpt_text = (st.get("excerpt") or {}).get("text") if isinstance(st.get("excerpt"), dict) else None
            snippet_meta: dict[str, Any] = {
                "href": href,
                "mediaType": "image/png",
                **({"sha256": sha} if sha else {}),
                **({"page": page} if page is not None else {}),
                **({"pageRange": page_range} if page_range is not None else {}),
                "contextParagraphs": ctx_paras,
                **({"contextLines": snap["context"]} if snap.get("context") is not None else {}),
                "marked": bool(snap.get("marked", True)),
                "fairUse": True,
                **({"excerpt": excerpt_text} if excerpt_text else {}),
            }
            loc: dict[str, Any] = {}
            if page is not None:
                loc["page"] = page
            if page_range is not None:
                loc["pageRange"] = page_range
            if st.get("section"):
                loc["section"] = st["section"]
            entity: dict[str, Any] = {
                "@id": node_id,
                "@type": ["prov:Entity", "sci:FairUseStatementSnippet"],
                "dcterms:identifier": claim,
                "prov:wasQuotedFrom": {"@id": primary_iri},
                "prov:hadPrimarySource": {"@id": primary_iri},
                **({"prov:atLocation": loc} if loc else {}),
                **({
                    "spdx:checksum": {
                        "@type": "spdx:Checksum",
                        "spdx:algorithm": "spdx:checksumAlgorithm_sha256",
                        "spdx:checksumValue": sha,
                    }
                } if sha else {}),
                "sci:snippet": snippet_meta,
            }
            graph.append(entity)
            prov_snippets.append({
                "claim": claim,
                "provNode": node_id,
                "href": href,
                "mediaType": "image/png",
                **({"sha256": sha} if sha else {}),
                **({"page": page} if page is not None else {}),
                **({"pageRange": page_range} if page_range is not None else {}),
                "contextParagraphs": ctx_paras,
                "marked": bool(snap.get("marked", True)),
                "fairUse": True,
                **({"section": st["section"]} if st.get("section") else {}),
                **({"excerpt": excerpt_text} if excerpt_text else {}),
            })
        prov_doc = {
            "@context": PROV_CONTEXT,
            "dcterms:description": (
                f"W3C PROV-O fair-use statement snippets (±2 surrounding paragraphs) for library entry {doc}."
            ),
            "@graph": graph,
        }
        out_path = os.path.join(prov_dir, f"{doc}.prov.jsonld")
        with open(out_path, "w", encoding="utf-8") as fh:
            json.dump(prov_doc, fh, indent=1, ensure_ascii=False)
            fh.write("\n")
        d["provGraph"] = prov_href
        d["provSnippets"] = prov_snippets
        written.append(out_path)
    return written


def build_realisations_index(docs: dict[str, dict[str, Any]],
                             lean_page: str = LEAN_PAGE) -> dict[str, Any]:
    """Build `<out_dir>/index.json` (`library-realisations-index/v1`): lightweight
    rollup enabling instant client-side Bibliography filtering, PROV snippet gallery,
    and paper-reader RHS citation popups (snippet + Lean + UML) without 900+ fetches."""
    entries: list[dict[str, Any]] = []
    by_reference: dict[str, str] = {}
    total_tally = {k: 0 for k in OVERVIEW_STATUSES}
    total_snapshots = 0

    for doc_id, d in sorted(docs.items()):
        tally = _entry_tally(d)
        for k in OVERVIEW_STATUSES:
            total_tally[k] += tally[k]
        lean_info = _entry_lean_summary(d, lean_page=lean_page)
        src = d.get("source") if isinstance(d.get("source"), dict) else {}
        ref_key = src.get("reference")
        if isinstance(ref_key, str) and ref_key:
            by_reference[ref_key] = doc_id

        # Attach consolidated lean summary onto the per-entry file too for RHS popups.
        if lean_info["hasLean"] or lean_info["leanPackage"]:
            d["lean"] = {
                "package": lean_info["leanPackage"],
                "route": lean_info["leanRoute"],
                "umlHref": lean_info["leanUmlHref"],
                **({"blockUmlHref": lean_info["blockUmlHref"]} if lean_info["blockUmlHref"] else {}),
                "declarations": lean_info["topDeclarations"],
            }

        snapshots_preview: list[dict[str, Any]] = []
        for st in d.get("statements", []):
            snap = st.get("snapshot")
            if not isinstance(snap, dict):
                continue
            excerpt_text = (st.get("excerpt") or {}).get("text") if isinstance(st.get("excerpt"), dict) else ""
            snapshots_preview.append({
                "claim": st.get("claim", ""),
                "href": snap.get("href", ""),
                "page": snap.get("page"),
                "pageRange": snap.get("pageRange") or ([snap["page"], snap["page"]] if snap.get("page") is not None else None),
                "contextParagraphs": snap.get("contextParagraphs", [2, 2]),
                **({"provNode": snap["provNode"]} if snap.get("provNode") else {}),
                "excerpt": excerpt_text,
            })
        total_snapshots += len(snapshots_preview)
        is_external = bool(d.get("isExternal", lean_info["ownPackage"] is None))

        entries.append({
            "id": doc_id,
            **({"reference": ref_key} if ref_key else {}),
            "isExternal": is_external,
            "hasLean": lean_info["hasLean"],
            "ownPackage": lean_info["ownPackage"],
            "leanPackage": lean_info["leanPackage"],
            "leanRoute": lean_info["leanRoute"],
            "leanUmlHref": lean_info["leanUmlHref"],
            **({"blockUmlHref": lean_info["blockUmlHref"]} if lean_info["blockUmlHref"] else {}),
            "topDeclarations": lean_info["topDeclarations"],
            "hasProvSnapshot": len(snapshots_preview) > 0,
            **({"provGraph": d["provGraph"]} if d.get("provGraph") else {}),
            "snapshotCount": len(snapshots_preview),
            "snapshots": snapshots_preview,
            "tally": tally,
        })

    return {
        "$schema": INDEX_SCHEMA,
        "generatedBy": "folio-assistant-sci/scripts/cited-result-audit.py",
        "totals": {
            "entries": len(entries),
            "external": sum(1 for e in entries if e["isExternal"]),
            "withLean": sum(1 for e in entries if e["hasLean"]),
            "withProvSnapshots": sum(1 for e in entries if e["hasProvSnapshot"]),
            "snapshots": total_snapshots,
            "tally": total_tally,
        },
        "byReference": by_reference,
        "entries": entries,
    }


def write_realisations(docs: dict[str, dict[str, Any]], out_dir: str,
                       route: str = REALISATION_ROUTE, lean_page: str = LEAN_PAGE) -> list[str]:
    os.makedirs(out_dir, exist_ok=True)
    write_prov_snippets(docs, out_dir, route=route)
    index_doc = build_realisations_index(docs, lean_page=lean_page)
    written = []
    for doc, d in sorted(docs.items()):
        p = os.path.join(out_dir, f"{doc}.json")
        with open(p, "w", encoding="utf-8") as fh:
            json.dump(d, fh, indent=1, ensure_ascii=False)
            fh.write("\n")
        written.append(p)
    idx_path = os.path.join(out_dir, "index.json")
    with open(idx_path, "w", encoding="utf-8") as fh:
        json.dump(index_doc, fh, indent=1, ensure_ascii=False)
        fh.write("\n")
    return written


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--root", default=".")
    ap.add_argument("--references", default=None, help="default: <root>/folio/references")
    ap.add_argument("--library", default=None, help="default: <root>/library")
    ap.add_argument("--scan", action="append", default=None, help="file or directory; repeatable (default: <root>/folio)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--queue", default=None, help="write the actions as JSON to this file")
    ap.add_argument("--limit", type=int, default=40)
    ap.add_argument("--realisations", default=None, metavar="DIR",
                    help="write one library-realisation/v1 file per library entry (<DIR>/<doc-id>.json), "
                         "W3C PROV snippet graphs (<DIR>/prov/<doc-id>.prov.jsonld), and rollup <DIR>/index.json "
                         "(a site build passes <site>/assets/library/realisations)")
    ap.add_argument("--block-page", default=BLOCK_PAGE, help=f"site-root route of a block (default {BLOCK_PAGE})")
    ap.add_argument("--lean-page", default=LEAN_PAGE, help=f"site-root route of a Lean declaration (default {LEAN_PAGE})")
    ap.add_argument("--snapshots", action="store_true",
                    help="with --realisations: crop each quoted statement with ±2 surrounding paragraphs from its source PDF as a PNG "
                         "(<DIR>/snapshots/<doc-id>/<claim>.png), the L1 layer as printed, and register it in W3C PROV")
    ap.add_argument("--pdf-dir", default=None, help="PDFs to crop from, <DIR>/<doc-id>.pdf (default: those the library holds)")
    ap.add_argument("--fetch-open", default=None, metavar="CACHE",
                    help="fetch an entry's open arXiv copy into CACHE when no PDF is held (arxiv.org, then export.arxiv.org)")
    ap.add_argument("--overview", action="store_true",
                    help="with --realisations: give every entry with extracted results an `overview` (each result's "
                         "Lean status, a tally, where the folio cites it), writing a file for entries with none realised")
    ap.add_argument("--source-base", default=None, metavar="URL",
                    help="with --overview: where the folio's files are browsed, e.g. https://github.com/<owner>/<repo>/tree/<sha>; "
                         "each place citing an entry links to <URL>/<path>")
    ap.add_argument("--realisations-route", default=REALISATION_ROUTE,
                    help=f"site-root route of the --realisations directory (default {REALISATION_ROUTE})")
    a = ap.parse_args(argv)
    root = os.path.abspath(a.root)
    res = audit(root,
                a.references or os.path.join(root, "folio", "references"),
                a.library or os.path.join(root, "library"),
                [os.path.join(root, s) for s in (a.scan or ["folio"])])
    if a.realisations:
        docs = realisations(res, root, Library(a.library or os.path.join(root, "library")),
                            [os.path.join(root, s) for s in (a.scan or ["folio"])], a.block_page, a.lean_page)
        if a.snapshots:
            k = add_snapshots(docs, Library(a.library or os.path.join(root, "library")), a.realisations,
                              a.realisations_route, a.pdf_dir, a.fetch_open)
            print(f"snapshots: {k} statement(s) cropped from their source", file=sys.stderr)
        if a.overview:
            k = add_overviews(docs, res, Library(a.library or os.path.join(root, "library")), root, a.lean_page, a.source_base)
            print(f"overview: {k} library entr(ies) with an overview", file=sys.stderr)
        attach_sources(docs, load_references(a.references or os.path.join(root, "folio", "references")))
        n = write_realisations(docs, a.realisations, route=a.realisations_route, lean_page=a.lean_page)
        print(f"realisations: {len(n)} library entr(ies) + index.json -> {a.realisations}", file=sys.stderr)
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
