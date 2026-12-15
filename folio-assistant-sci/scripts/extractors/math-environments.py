#!/usr/bin/env python3
"""
The `math` class of Stage-B ingestion: theorem, definition and lemma
environments in a mathematics paper, proposed as content candidates and
routed to the formalizer.

This is a plugin, not a command. cat-harness-tools'
`scripts/extract-candidates.py` holds the machinery every class shares
(reading the Stage-A sections, choosing a class, counting, writing
`candidates.json`) and loads every mounted layer's `scripts/extractors/*.py`
by its `CLASS`. It moved here from that file (bean saqd, row 6) because what
a mathematics paper offers, and that a result is worth formalizing, is this
layer's knowledge.

The same boundary holds as before: these are proposals, never content, and
nothing here creates Lean. An imported result reaches `content/` only when
an agent or the author promotes it (`document-intake.md §Stage 4`).
"""

from __future__ import annotations

import re
from typing import Any

CLASS = "math"
# A paper with an arXiv id is claimed before any other class is asked.
PRIORITY = 10
# A document no extractor claims is read as a paper, as before the split.
FALLBACK = True
VALIDATED = True

# "Theorem 3.1 (Name). Statement..." at the head of a paragraph.
RE_MATH_ENV = re.compile(
    r"^\s*(?P<kind>Theorem|Proposition|Lemma|Corollary|Definition|Conjecture"
    r"|Claim|Remark|Example)\s*"
    r"(?P<num>\d+(?:\.\d+)*)?\s*"
    r"(?:\((?P<name>[^)]{2,80})\))?\s*[.:—-]?\s*"
    r"(?P<body>\S.*)$",
    re.M,
)
# Block kinds the folio actually has (schemas/types.ts).
KIND_MAP = {
    "theorem": "theorem", "proposition": "proposition", "lemma": "lemma",
    "corollary": "corollary", "definition": "definition",
    "conjecture": "conjecture", "claim": "proposition",
    "remark": "remark", "example": "example",
}
# A result the folio would plausibly want to *use* rather than merely cite.
FORMALIZABLE = {"theorem", "proposition", "lemma", "corollary", "definition"}

# Where a result's warrant lives (`cited-result-escalation.md`). A numeric
# bibliography marker, optionally with a locator: "[14]", "[3, Thm. 2.1]",
# "[5; Lemma 4]". Author-year markers are left to the author: a bare
# "(Weyl)" is as often a name as a citation.
RE_CITE = re.compile(
    r"\[(?P<marker>\d{1,3}(?:\s*[,–-]\s*\d{1,3})*)"
    r"(?:\s*[,;]\s*(?P<locator>[^\]]{1,40}))?\]"
)
# The proof is somewhere else: "Proof. See [14]", "proved in [3]", "due to [7]",
# "we refer to [2]", "cf. [9, Thm 3]".
RE_PROOF_ELSEWHERE = re.compile(
    r"(?:\bProof\.?\s*(?:See|Cf\.?|This is)\b|\bproved in\b|\bproven in\b|\bdue to\b"
    r"|\bwe refer (?:the reader )?to\b|\bsee\s+\[|\bcf\.\s*\[|\bfollows from\s+\[)",
    re.I,
)
RE_PROOF_HERE = re.compile(r"\bProof\b\.?", re.I)
# The excerpt read after a statement to decide where its proof is.
PROOF_WINDOW = 4000


def external_refs(text: str) -> list[dict[str, Any]]:
    """Bibliography markers in `text`, each with the locator the source gave."""
    refs = []
    for m in RE_CITE.finditer(text):
        loc = m.group("locator")
        refs.append({"marker": f"[{m.group('marker')}]", "locator": loc.strip() if loc else None})
    return refs


def merge_refs(refs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """One entry per marker, keeping the most specific locator seen."""
    out: dict[str, dict[str, Any]] = {}
    for r in refs:
        prev = out.get(r["marker"])
        if prev is None or (prev["locator"] is None and r["locator"]):
            out[r["marker"]] = r
    return list(out.values())


def evidence(name: str | None, stmt: str, after: str) -> tuple[str, list[dict[str, Any]], str | None]:
    """Where the result's proof lives: in-paper, elsewhere, both, or none.

    `after` is the text between this statement and the next environment.
    A citation in the name or statement ("Theorem 2.2 (Weyl [14])"), or a
    proof that only points away ("Proof. See [3]"), is `elsewhere`; a proof
    that argues is `in-paper`; both is `both`. Decided from the text alone:
    a reader can check every verdict against the section it names.
    """
    window = after[:PROOF_WINDOW]
    head = f"{name or ''} {stmt}"
    refs = external_refs(head)
    proof = RE_PROOF_HERE.search(window)
    excerpt = clean(window[proof.start():], 240) if proof else None
    if excerpt:
        refs = merge_refs(refs + external_refs(excerpt))
    # A proof that only points away ("Proof. See [3].") does not argue.
    argues = bool(excerpt) and len(excerpt) > 60 and not re.match(
        r"^Proof\.?\s*(?:See|Cf\.?|This is|We refer)\b", excerpt, re.I
    )
    if argues and refs:
        loc = "both"
    elif refs or (excerpt and RE_PROOF_ELSEWHERE.search(excerpt)):
        loc = "elsewhere"
    elif argues:
        loc = "in-paper"
    else:
        loc = "none"
    return loc, refs, excerpt


def clean(s: str, limit: int = 600) -> str:
    s = re.sub(r"\s+", " ", s).strip()
    return s[:limit]


def detect(meta: dict[str, Any], sections) -> bool:
    return bool(meta.get("arxiv"))


# A proof given away from its statement: "Proof of Theorem 1.1." in §4.
RE_DEFERRED_PROOF = re.compile(
    r"\bProof of (?:the )?(?P<kind>Theorem|Proposition|Lemma|Corollary|Claim)s?\s*"
    r"(?P<num>\d+(?:\.\d+)*)",
    re.I,
)


def deferred_proofs(sections) -> set[tuple[str, str]]:
    """(kind, number) of every result whose proof the paper gives later."""
    seen = set()
    for _fn, _fm, body in sections:
        for m in RE_DEFERRED_PROOF.finditer(body):
            seen.add((KIND_MAP.get(m.group("kind").lower(), ""), m.group("num")))
    return seen


def extract(sections, meta) -> list[dict[str, Any]]:
    cands: list[dict[str, Any]] = []
    deferred = deferred_proofs(sections)
    for fn, fm, body in sections:
        # References sections are citations, not claims.
        if re.search(r"reference|bibliograph", fm.get("section_title", ""), re.I):
            continue
        matches = list(RE_MATH_ENV.finditer(body))
        for i, m in enumerate(matches):
            kind_raw = m.group("kind").lower()
            kind = KIND_MAP.get(kind_raw)
            if not kind:
                continue
            stmt = clean(m.group("body"))
            if len(stmt) < 25:          # a bare cross-reference, not a statement
                continue
            if re.match(r"^\d+(\.\d+)*\s*$", stmt):
                continue
            end = matches[i + 1].start() if i + 1 < len(matches) else len(body)
            # The statement is the matched line; what follows it, up to the
            # next environment, is where a proof (or a pointer to one) sits.
            loc, refs, excerpt = evidence(m.group("name"), m.group("body"), body[m.end():end])
            if (kind, m.group("num")) in deferred:
                loc = {"none": "in-paper", "elsewhere": "both"}.get(loc, loc)
            cands.append({
                "kind": kind,
                "source_kind": kind_raw,
                "number": m.group("num"),
                "name": m.group("name"),
                "statement": stmt,
                "section_file": f"sections/{fn}",
                "section_title": fm.get("section_title"),
                "pages": fm.get("pages"),
                "evidence_location": loc,
                "external_refs": refs,
                "proof_excerpt": excerpt,
                "formalization_candidate": kind in FORMALIZABLE,
                "formalization_note": (
                    "Imported result: attribute to the source. Ingestion creates no "
                    "Lean. When a folio cites it, escalate it "
                    "(cited-result-escalation): state it in Lean as a named "
                    "hypothesis linked to this claim, then prove it; never `sorry`."
                    + (" Its proof is cited elsewhere: resolve the external result "
                       "and build on that node." if loc in ("elsewhere", "both") else "")
                ) if kind in FORMALIZABLE else None,
                "route_to": "formalizer" if kind in FORMALIZABLE else None,
            })
    return cands
