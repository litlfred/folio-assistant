---
name: reference-dataset-ingestion
user_invocable: true
description: >
  Ingest a published REFERENCE dataset — a constants table such as CODATA,
  AME or PDG — into a library entry whose values are addressable in prose as
  {{ <instance>.library.<entry>.<slug> }}, with edition, source, sha256 and
  licence recorded. Use when a paper quotes a physical constant, when a value
  is hard-coded in a script or registry, or before adding a "vendored
  snapshot" of someone else's numbers.
allowed-tools: Bash Read
input: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Reference dataset ingestion

## What this is for

A paper that quotes the electron mass should quote **one** electron mass, taken
from **one** named edition of a named table, and a reader should be able to
check where it came from. A vendored Python module of hand-copied literals
fails all three: qou had three disagreeing `m_e` registries
and 53 scripts with hidden CODATA literals, and its `inv_alpha`
placeholder carried the **CODATA 2018** value `137.035999084` while the paper
cites CODATA 2022 (`137.035999177`).

So a reference table is ingested once, as data, and every use points at it.

## The result

A library entry on the existing **tabular** rung:

| file | holds |
|---|---|
| `tabular.jsonld` | `folio-tabular-records/v1`: format, the source's sha256, edition, publisher, `primaryUrl`, **`obtainedFrom`** and `retrievedAt`, and the sheet's headers |
| `values.json` | one record per quantity: `{ quantity, value, uncertainty, unit, exact }` |
| `licence.json` | what is known about reuse, in `check-source-licence`'s shape |

A value is then written in any block, and resolves the same way for the PDF,
the blueprint and the site:

```markdown
$m_e c^2 = {{ folio-assistant-sci.library.codata-2022.electron-mass-energy-equivalent-in-mev | precision: 11 }}$ MeV
```

A record resolves to its `value`; `….uncertainty` and `….unit` are addressable
explicitly.

## Run it — CODATA

```sh
bun run folio-assistant-sci/pipeline/codata-ingest.ts \
  --source <allascii.txt> --out <library>/codata-<year> --edition <year> \
  --obtained-from "<exactly where this copy came from>" [--retrieved-at YYYY-MM-DD]
```

`--check` writes nothing and fails when the entry no longer matches the source.

**Get the source from the publisher when you can**:
`https://physics.nist.gov/cuu/Constants/Table/allascii.txt`. When the publisher
is unreachable, a verbatim copy from a named, versioned distribution is
acceptable **if `--obtained-from` says so**. The CODATA 2022 entry here was
built from SciPy 1.18.1's `scipy/constants/_codata.py` (`txt2022`), because
`physics.nist.gov` is blocked by this environment's network policy; the entry
says exactly that. Never record the publisher as where you got it from when you
did not.

## The rules that make it trustworthy

- **Values stay exact.** NIST's grouping spaces are removed; the value is kept
  as a decimal STRING (`9.1093837139e-31`), never a float, so
  `| precision: N` rounds from every published digit.
- **`(exact)` is exact**, with `uncertainty: null` — not zero, which would be a
  claim of a measurement.
- **Slugs are mechanical**: NIST's quantity name, lower-cased, other characters
  → `-`. Each record keeps the exact `quantity` string, so the mapping is stored
  rather than re-derived, and a collision is refused.
- **One edition per entry** (`codata-2022`, `codata-2018`). Editions revise
  values; mixing them in one entry makes a diff between editions invisible.
- **Licence: record what you know.** `unknown` with the places searched is a
  finding; an absent record is a gap; a guessed `stated` is worse than both.

## Instances and the general process

This skill is the dataset instance of `remote-data-access`: that skill and
its schema (`folio-remote-access/v1`) govern fetching, route, hash, terms,
format declaration, selection and checks. The three tables here:

| entry | source format | route | selection |
|---|---|---|---|
| `codata-2018`, `codata-2022` | `fixed-width` (NIST allascii) | SciPy 1.18.1 `_codata.py` embed | all rows |
| `ame-2020` | `fixed-width` (`mass_1.mas20.txt`, Fortran format in the record) | file committed at `library/mass_1.mas20.txt`, from the IAEA AMDC | all 3558 rows |
| `pdg-2024` | `sqlite` (`pdg.sqlite`) | PyPI `pdg==0.1.4` | SQL: 936 summary-table masses, widths, lifetimes |

## Extracts: a few rows from a web database (benchmark targets)

Spectroscopy and chemistry benchmarks need a handful of rows from a query
form (NIST ASD, the Chemistry WebBook, CCCBDB), not a whole file. They are
ingested here, **once, for every folio**, never hand-copied into a script.
The list of every benchmark source, its licence position and whether it is
ingested is [`library/benchmark-sources.json`](../../library/benchmark-sources.json).

1. Write `library/<entry>/extract.json` (`folio-reference-extract/v1`): the
   source (publisher, database, edition, citation, DOI, `primaryUrl`,
   `obtainedFrom`, `retrievedAt`, `transport`, the checks you ran), the
   licence record, and the rows. Each row has a `slug`, the `quantity` in
   words, the `value` and `uncertainty` **exactly as the page prints them**
   (blank → `null`), the `unit`, the `species` and a `locator`: the query or
   page that shows that row.
2. Run `bun run pipeline/reference-extract-ingest.ts --all`. It refuses a
   value that is not a plain decimal, a duplicate slug, an entry name with a
   dot, and a row without a locator, then writes `values.json`,
   `tabular.jsonld` and `licence.json`. `--check` fails when any of them is
   stale. The KG nodes (`manifest.jsonld` and the table block) come from
   `bun run cat-harness-tools/pipeline/gen-library-jsonld.ts --doc <entry>`,
   which reads the extract's `title` and `use`; one writer owns them.
3. Every row carries `use: "comparison-target"`. A measured value is a
   comparison target and never enters a derivation or a formal proof.
4. Read each value from the publisher, and read it twice where the tool lets
   you (two output formats). Where you could not, say so in the row's `note`.
5. **Licence.** NIST SRD products may be copyrighted (15 U.S.C. 290e). Store a
   cited extract, not the database. A source that needs registration (HITRAN)
   is not ingested by an agent: a user who registers hands over the export.

A folio reads a row as `{{ folio-assistant-sci.library.<entry>.<slug> }}`, or
through its own reader if it has one.

## Known limits

- `codata-ingest.ts` parses only NIST's fixed-width `allascii` format. AME
  and PDG are parsed by qou's `scripts/ingest-reference-datasets.py`, with the
  same entry shape and address rule.
- The raw source text is identified by sha256, not committed: re-fetch it from
  `primaryUrl` (or the named distribution) to verify.
- The tabular rung still records no cells for other datasets; `values.json` is
  what makes a REFERENCE table addressable.

## See also

- `witnessed-values` (`folio-paper-adapter`) — the `{{ … }}` syntax, prefixes and filters, and fast `<folio>-values` evaluators in `crates/`.
- `literature-search` & `library-ingestion` — the broader topic-shortlist, multi-database retrieval (Crossref/DOI, arXiv, PubMed, InspireHEP, OpenAlex, Semantic Scholar, Google Scholar, and reference data registries), KG ingestion, relevancy/claim-boundary assessment, and authoring-provenance (`authorNotes` + formal citations) workflow executed during paper authoring (`formalized-publication-authoring.bpmn`).
- `online-sequence-and-knot-databases` — mandatory natural-unit rescaling and lookup across OEIS (JSON API across logged cumulants, unlogged exponentials, factorial-cleared, and torsion-cleared forms), KnotInfo/LinkInfo/SnapPy/Regina, LMFDB, and `>= 80 dps` PSLQ whenever computational research produces integer sequences, rational series coefficients, constants, or knot/number-theoretic invariants.
- `document-intake` / the ingestion pipeline — the tabular rung this uses.
