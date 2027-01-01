#!/usr/bin/env python3
"""lcc-lod-sync: keep a harnessed copy of the Library of Congress Classification
from the LC Linked Data Service (id.loc.gov), and derive the graph a folio cites.

Owner, 2026-12-28 (card "Where should the class numbers come from?", option A,
"Harnessed copy, kept in sync"): the class numbers come from id.loc.gov, kept
verbatim as JSON-LD (MADS/RDF and SKOS), stored as a graph in this layer and
kept in sync; numbers LC withdraws stay, marked withdrawn; the printed schedule
(library/corpus/lcc-class-q-2024/) becomes a cross-check. Large data goes on an
orphan branch (owner, same day: "If need to cache large data use repo orphan
branch infra"), so the verbatim records live on the state branch
`cat/folio-assistant-core/lcc-records`, mounted at `linked-data-records/lcc/`,
and only the derived graph is on main.

Steps, each its own mode:

  crawl    Walk the classification from its roots along
           madsrdf:hasNarrowerAuthority, fetching
           https://id.loc.gov/authorities/classification/<code>.json for each
           record not already held. Polite: one request at a time, a pause
           between requests, retries with back-off. Writes the records byte for
           byte as LC served them; never edits one. `--refresh` refetches
           records already held (the sync).
  derive   Read the records and write the derived graph
           (`folio-linked-classification/v1`): one concept per record, keyed by
           its id.loc.gov IRI, with its notation, label, broader, range, see
           and related links, scope notes, change dates and the SHA-256 of the
           record it came from. A concept in the previous graph whose record
           is gone is kept, with status `withdrawn` and the date it was last
           seen: a folio may cite it, and a citation must not dangle.
  check    Structural checks on the derived graph: every broader resolves,
           no cycle, every record hash matches the record on disk.
  cross    Compare the derived graph with the printed schedule's scheme
           (linked-data/lcc/printed-class-q-2024/classification-scheme.json) and
           write the agreement report.

Terms. id.loc.gov data is published by the Library of Congress as a US
government work, free of copyright restriction in the US (id.loc.gov "About"),
and LC asks automated clients to throttle; this tool waits between requests.

Usage:
  scripts/lcc-lod-sync.py crawl  [--roots QA1-QA939 ...] [--refresh] [--delay 0.3]
  scripts/lcc-lod-sync.py derive
  scripts/lcc-lod-sync.py check
  scripts/lcc-lod-sync.py cross
  scripts/lcc-lod-sync.py --selftest
"""
from __future__ import annotations

import argparse
import collections
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "linked-data" / "lcc"
RECORDS = ROOT / "linked-data-records" / "lcc"
GRAPH = DIR / "lcc-class-q.linked-classification.json"
CROSS = DIR / "cross-check.json"
PDF_SCHEME = ROOT / "linked-data/lcc/printed-class-q-2024/classification-scheme.json"

SCHEMA = "folio-linked-classification/v1"
BASE = "http://id.loc.gov/authorities/classification/"
FETCH = "https://id.loc.gov/authorities/classification/{code}.json"
SCHEME_IRI = "http://id.loc.gov/authorities/classification"
CLASS_SCHEME = "http://id.loc.gov/vocabulary/classSchemes/lcc"
USER_AGENT = "folio-assistant-lcc-sync/0.1 (+https://github.com/litlfred/folio-assistant-core)"
# The subclasses this layer harnesses. Class Q's roots, found with id.loc.gov's
# suggest2 service: Q (general science), QA, QB, QC.
ROOTS = ["Q1-Q390", "QA1-QA939", "QB1-QB991", "QC1-QC999"]

MADS = "http://www.loc.gov/mads/rdf/v1#"
SKOS = "http://www.w3.org/2004/02/skos/core#"
LCC = "http://id.loc.gov/ontologies/lcc#"
CS = "http://purl.org/vocab/changeset/schema#"
PREFIXES = {MADS: "madsrdf:", SKOS: "skos:", LCC: "lcc:"}
CONTEXT = {
    "madsrdf": MADS,
    "skos": SKOS,
    "lcc": LCC,
    "dcterms": "http://purl.org/dc/terms/",
    "iri": "@id",
    "types": "@type",
    "notation": "skos:notation",
    "label": "madsrdf:authoritativeLabel",
    "broader": {"@id": "skos:broader", "@type": "@id", "@container": "@set"},
    "see": {"@id": "madsrdf:see", "@type": "@id", "@container": "@set"},
    "related": {"@id": "skos:semanticRelation", "@type": "@id", "@container": "@set"},
    "scopeNotes": {"@id": "skos:scopeNote", "@container": "@set"},
    "concepts": {"@id": "skos:hasTopConcept", "@container": "@set"},
}


def code_of(iri: str) -> str | None:
    return iri[len(BASE):] if iri.startswith(BASE) else None


def file_of(code: str) -> Path:
    return RECORDS / (code.replace("/", "_") + ".json")


def curie(iri: str) -> str:
    for ns, p in PREFIXES.items():
        if iri.startswith(ns):
            return p + iri[len(ns):]
    return iri


def subject(record: list, code: str) -> dict | None:
    for node in record:
        if node.get("@id") == BASE + code:
            return node
    return None


def values(node: dict, pred: str) -> list:
    return [v.get("@value", v.get("@id")) for v in node.get(pred, [])]


# ── crawl ───────────────────────────────────────────────────────────────────

def fetch(code: str, delay: float) -> bytes | None:
    for attempt in range(5):
        try:
            req = urllib.request.Request(FETCH.format(code=code), headers={"User-Agent": USER_AGENT})
            data = urllib.request.urlopen(req, timeout=60).read()
            time.sleep(delay)
            return data
        except Exception as e:  # network or HTTP error: back off and retry
            print(f"retry {code}: {e}", file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    return None


def crawl(roots: list[str], refresh: bool, delay: float) -> int:
    RECORDS.mkdir(parents=True, exist_ok=True)
    q, seen, n, failed, t0 = collections.deque(roots), set(roots), 0, [], time.time()
    while q:
        code = q.popleft()
        f = file_of(code)
        if refresh or not f.exists():
            data = fetch(code, delay)
            if data is None:
                failed.append(code)
                continue
            f.write_bytes(data)
        try:
            node = subject(json.loads(f.read_bytes()), code)
        except ValueError:
            failed.append(code)
            continue
        for iri in values(node or {}, MADS + "hasNarrowerAuthority"):
            c = code_of(iri or "")
            if c and c not in seen:
                seen.add(c)
                q.append(c)
        n += 1
        if n % 500 == 0:
            print(f"{n} records, {len(q)} queued, {time.time() - t0:.0f}s", file=sys.stderr)
    log = {
        "crawledAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "route": FETCH,
        "roots": roots,
        "refresh": refresh,
        "records": n,
        "failed": failed,
        "seconds": round(time.time() - t0),
    }
    (RECORDS / "crawl-log.json").write_text(json.dumps(log, indent=2) + "\n")
    print(json.dumps(log), file=sys.stderr)
    return 1 if failed else 0


# ── derive ──────────────────────────────────────────────────────────────────

def changes(record: list) -> tuple[str | None, str | None]:
    dates = sorted(
        v["@value"][:10]
        for node in record
        if CS + "ChangeSet" in node.get("@type", [])
        for v in node.get(CS + "createdDate", [])
    )
    return (dates[0], dates[-1]) if dates else (None, None)


def concept_of(code: str, raw: bytes) -> dict:
    record = json.loads(raw)
    node = subject(record, code)
    if node is None:
        raise ValueError(f"{code}: record has no subject node")
    created, modified = changes(record)
    codes = lambda pred: sorted(c for c in (code_of(x or "") for x in values(node, pred)) if c)
    c = {
        "iri": BASE + code,
        "notation": (values(node, SKOS + "notation") or values(node, MADS + "code") or [code])[0],
        "label": values(node, MADS + "authoritativeLabel")[0],
        "types": sorted(curie(t) for t in node.get("@type", [])),
        "broader": [b for b in codes(MADS + "hasBroaderAuthority") if b != code],
        "status": "deprecated" if MADS + "DeprecatedAuthority" in node.get("@type", []) else "current",
        "record": {"file": file_of(code).relative_to(ROOT).as_posix(), "sha256": hashlib.sha256(raw).hexdigest()},
    }
    if code in codes(MADS + "hasBroaderAuthority"):
        # Upstream defect, kept visible rather than repaired: the record names
        # itself as its own broader (seen on QA269 and QB16). The verbatim record
        # is untouched; the graph drops the self-link and says why.
        c["upstreamNotes"] = ["the record lists itself under madsrdf:hasBroaderAuthority"]
    start, end = values(node, MADS + "codeStart"), values(node, MADS + "codeEnd")
    if start and end:
        c["range"] = {"start": start[0], "end": end[0]}
    for key, pred in (("see", MADS + "see"), ("related", MADS + "hasRelatedAuthority")):
        if codes(pred):
            c[key] = codes(pred)
    notes = [v for v in values(node, SKOS + "scopeNote") if isinstance(v, str)]
    if notes:
        c["scopeNotes"] = notes
    if created:
        c["created"], c["modified"] = created, modified
    return c


def derive() -> int:
    log = json.loads((RECORDS / "crawl-log.json").read_text())
    previous = {}
    if GRAPH.exists():
        previous = {c["iri"]: c for c in json.loads(GRAPH.read_text())["concepts"]}
    concepts = {}
    for f in sorted(RECORDS.glob("*.json")):
        if f.name == "crawl-log.json":
            continue
        c = concept_of(f.stem.replace("_", "/"), f.read_bytes())
        concepts[c["iri"]] = c
    withdrawn = 0
    for iri, old in previous.items():
        if iri not in concepts:
            old = dict(old)
            if old.get("status") != "withdrawn":
                old["status"] = "withdrawn"
                old["lastSeen"] = previous_seen(old, log)
            concepts[iri] = old
            withdrawn += 1
    graph = {
        "$schema": SCHEMA,
        "@context": CONTEXT,
        "id": "lcc-class-q",
        "title": "Library of Congress Classification, Class Q (Science), from LC Linked Data",
        "publisher": "Library of Congress",
        "scheme": SCHEME_IRI,
        "classScheme": CLASS_SCHEME,
        "source": {
            "route": log["route"],
            "roots": log["roots"],
            "retrievedAt": log["crawledAt"],
            "store": "branch cat/folio-assistant-core/lcc-records, mounted at linked-data-records/lcc/",
            "terms": "US government work (Library of Congress); no copyright restriction in the US. "
                     "LC asks automated clients to throttle; the crawler waits between requests.",
        },
        "stats": {
            "concepts": len(concepts),
            "current": sum(c["status"] == "current" for c in concepts.values()),
            "deprecated": sum(c["status"] == "deprecated" for c in concepts.values()),
            "withdrawn": withdrawn,
            "upstreamNotes": sum(bool(c.get("upstreamNotes")) for c in concepts.values()),
        },
        "producedBy": "scripts/lcc-lod-sync.py derive",
        "concepts": [concepts[k] for k in sorted(concepts, key=shelf_key)],
    }
    GRAPH.write_text(json.dumps(graph, indent=1, ensure_ascii=False) + "\n")
    print(json.dumps(graph["stats"]), file=sys.stderr)
    return 0


def previous_seen(old: dict, log: dict) -> str:
    return old.get("lastSeen") or old.get("modified") or log["crawledAt"][:10]


_PART = re.compile(r"([A-Z]+)|(\d+(?:\.\d+)?)|(\.[A-Z]\d*)")


def shelf_key(iri: str):
    """Shelf order of a class number: letters, then the number, then cutters."""
    out = []
    for letters, num, cutter in _PART.findall(code_of(iri) or iri):
        out.append((0, letters, 0.0) if letters else (1, "", float(num)) if num else (2, cutter, 0.0))
    return out


# ── check ───────────────────────────────────────────────────────────────────

def check(graph: dict, records: Path | None) -> list[str]:
    bad = []
    by_code = {code_of(c["iri"]): c for c in graph["concepts"]}
    for c in graph["concepts"]:
        for b in c.get("broader", []):
            if b not in by_code:
                bad.append(f"{c['iri']}: broader {b} not in the graph")
        if records is not None and c["status"] != "withdrawn":
            f = records / Path(c["record"]["file"]).name
            if not f.exists():
                bad.append(f"{c['iri']}: record {f.name} missing")
            elif hashlib.sha256(f.read_bytes()).hexdigest() != c["record"]["sha256"]:
                bad.append(f"{c['iri']}: record {f.name} changed since derive; re-run derive")
    for code in by_code:  # cycles along broader
        seen, cur = set(), code
        while cur is not None and cur not in seen:
            seen.add(cur)
            b = by_code.get(cur, {}).get("broader", [])
            cur = b[0] if b else None
        if cur is not None:
            bad.append(f"{BASE}{code}: broader chain has a cycle at {cur}")
    return bad


# ── cross ───────────────────────────────────────────────────────────────────

def norm(s: str) -> str:
    """Compare captions by their letters: LC serves some in decomposed Unicode
    (u + combining diaeresis) where the PDF has the composed letter."""
    s = "".join(ch for ch in unicodedata.normalize("NFKD", s) if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def cross(graph: dict, scheme: dict) -> dict:
    lod = {c["notation"]: c for c in graph["concepts"] if not c["types"] or "lcc:Range" not in c["types"]}
    pdf = {c["notation"]: c for c in scheme["concepts"] if c.get("notation") and c["kind"] == "class"}
    both = sorted(set(lod) & set(pdf))
    same = [n for n in both if norm(lod[n]["label"]).endswith(norm(pdf[n]["caption"]))
            or norm(pdf[n]["caption"]).endswith(norm(lod[n]["label"]))]
    return {
        "$schema": "folio-linked-classification-cross-check/v1",
        "graph": GRAPH.relative_to(ROOT).as_posix(),
        "printed": PDF_SCHEME.relative_to(ROOT).as_posix(),
        "numbersInBoth": len(both),
        "captionsAgree": len(same),
        "onlyInLinkedData": len(set(lod) - set(pdf)),
        "onlyInPrinted": len(set(pdf) - set(lod)),
        "captionsDiffer": [{"notation": n, "linkedData": lod[n]["label"], "printed": pdf[n]["caption"]}
                           for n in both if n not in same][:200],
        "onlyInPrintedSample": sorted(set(pdf) - set(lod))[:200],
        "note": "id.loc.gov publishes a subset of the printed schedule as linked records, and labels "
                "there carry the full heading path; a number only in the printed schedule is not an "
                "error in either source. Read this report, do not gate on it.",
    }


# ── selftest ────────────────────────────────────────────────────────────────

def selftest() -> int:
    rec = [
        {"@id": BASE + "QA1-QA939", "@type": [LCC + "ClassNumber", LCC + "Range"],
         MADS + "authoritativeLabel": [{"@value": "Mathematics"}],
         MADS + "hasBroaderAuthority": [{"@id": BASE + "Q"}],
         MADS + "codeStart": [{"@value": "QA1"}], MADS + "codeEnd": [{"@value": "QA939"}],
         SKOS + "notation": [{"@value": "QA1-QA939"}]},
        {"@id": "_:c", "@type": [CS + "ChangeSet"], CS + "createdDate": [{"@value": "1993-04-09T00:00:00"}]},
    ]
    c = concept_of("QA1-QA939", json.dumps(rec).encode())
    assert c["label"] == "Mathematics" and c["broader"] == ["Q"], c
    assert c["range"] == {"start": "QA1", "end": "QA939"} and c["created"] == "1993-04-09", c
    assert "lcc:Range" in c["types"] and c["status"] == "current", c
    g = {"concepts": [c, {"iri": BASE + "Q", "notation": "Q", "label": "Science", "types": [],
                          "broader": [], "status": "current", "record": {"file": "records/Q.json", "sha256": ""}}]}
    assert check(g, None) == [], check(g, None)
    g["concepts"][1]["broader"] = ["QA1-QA939"]
    assert any("cycle" in b for b in check(g, None))
    assert [code_of(i) for i in sorted([BASE + "QA76.9", BASE + "QA10", BASE + "QA9.5"], key=shelf_key)] \
        == ["QA9.5", "QA10", "QA76.9"]
    print("selftest ok")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", nargs="?", choices=["crawl", "derive", "check", "cross"])
    ap.add_argument("--roots", nargs="+", default=ROOTS)
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--delay", type=float, default=0.3)
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        return selftest()
    if a.mode == "crawl":
        return crawl(a.roots, a.refresh, a.delay)
    if a.mode == "derive":
        return derive()
    graph = json.loads(GRAPH.read_text())
    if a.mode == "check":
        bad = check(graph, RECORDS if RECORDS.exists() else None)
        if not RECORDS.exists():
            print(f"note: {RECORDS.relative_to(ROOT)} is not mounted; record hashes not checked "
                  "(bun run cat state:mount)", file=sys.stderr)
        for b in bad:
            print(b)
        print(f"{len(graph['concepts'])} concepts, {len(bad)} findings", file=sys.stderr)
        return 1 if bad else 0
    if a.mode == "cross":
        rep = cross(graph, json.loads(PDF_SCHEME.read_text()))
        CROSS.write_text(json.dumps(rep, indent=1, ensure_ascii=False) + "\n")
        print({k: v for k, v in rep.items() if isinstance(v, int)}, file=sys.stderr)
        return 0
    ap.print_help()
    return 2


if __name__ == "__main__":
    sys.exit(main())
