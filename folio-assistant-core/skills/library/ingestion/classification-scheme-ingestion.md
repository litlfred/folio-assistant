---
name: classification-scheme-ingestion
description: >
  Read a printed classification schedule (a Library of Congress Classification
  class, and by the same method MSC or Dewey) into a
  `folio-classification-scheme/v1` concept scheme: every class number, heading
  and note with its place in the tree, checked word for word against the PDF.
  Read before ingesting a schedule, before classifying a document, paper or
  Lean library by one (one or more numbers per scheme), and before trusting a
  hierarchy read from indentation.
allowed-tools: Read Grep Glob Bash
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Classification-scheme ingestion

Process: [`processes/library/ingest-classification-scheme.bpmn`](../../../processes/library/ingest-classification-scheme.bpmn).
Worked example: [`linked-data/lcc/printed-class-q-2024/`](../../../linked-data/lcc/printed-class-q-2024/classification-scheme.json),
read from the L1 entry `library/corpus/lcc-class-q-2024/` (LCC Class Q 2024,
subclasses QA, QB, QC: 5,802 concepts, every check passing).

## 1. When to use it

A folio files things by a published scheme: Lean modules by LCC Subclass QA,
papers by MSC, a health library by NLM. The ordinary L1 ingest gives you the
schedule's pages as text, but not its tree, because a schedule draws its
hierarchy with indentation, not with markup. This skill adds the tree.

## 2. What it produces

`classification-scheme.json` in its own directory under
`linked-data/<authority>/`, never inside the L1 entry: an L1 entry holds only
its extraction files, and `check:l1-complete` reports any other child. It is typed by
[`schemas/classification-scheme.ts`](../../../schemas/classification-scheme.ts):

| field | meaning |
|---|---|
| `concepts[].notation` | the class number as printed (`QA612.2`, `QC793.5.Q252-.Q2529`); absent for a heading |
| `concepts[].kind` | `subclass`, `class`, `heading` (an unnumbered caption that groups classes) or `see-reference` |
| `concepts[].broader` | the parent concept's id (SKOS `broader`) |
| `concepts[].span` | the range of class numbers under the concept, **computed from the tree**, never read from the page |
| `concepts[].notes[]` | `cf`, `including`, `class-here`, `for`, `see`, `example`, `scope`, `other`, with the class numbers each one cites in `refs` |
| `concepts[].status` | `bracketed` for a number the schedule keeps in brackets (not used) |
| `stats` | page ranges per subclass, word counts, `coverage`, running heads and their printed variants |

`pathTo(scheme, id)` in the schema gives the chain of headings from the
subclass down, which is what a placement rule cites
("Mathematics > Geometry > Topology > Algebraic topology > Low-dimensional
topology > Knot theory").

## 3. How

1. **Ingest the PDF as an L1 entry first**, so the pages, cover and licence
   are in the library like any other source. Put the PDF in its own upload
   directory with an `intake.json` (`folio-intake/v1`) naming the source URL
   and the licence; without it the licence is "undetermined" and the entry is
   refused. A US federal work is `LicenseRef-US-Government-Work`, with
   17 U.S.C. § 105 as the basis. Name the PDF as the slug you want, pass the
   title, and point `--library` at the corpus directory:

   ```sh
   bun run cat ingest <upload>/<slug>.pdf --library ../<layer>/library/corpus --title "<title>"
   bun run cat ingest <upload>/<slug>.pdf --library ../<layer>/library/corpus --title "<title>" --promote
   ```

   The generic table extractor cuts a schedule into column drafts that are not
   reliable; say so in the entry's README rather than delete them.

2. **Parse** (Tool `classification-scheme`):

   ```sh
   python3 -I folio-assistant-core/scripts/lcc-schedule-structure.py <pdf> \
     --subclass QA --subclass QB --subclass QC --id lcc-class-q --edition 2024 \
     --href <source URL> -o <scheme-dir>/classification-scheme.json
   ```

3. **Check** (Tool `classification-scheme-check`), with the published outline
   if there is one:

   ```sh
   python3 -I folio-assistant-core/scripts/check-classification-scheme.py \
     <scheme-dir>/classification-scheme.json --pdf <pdf> --outline <outline.pdf> \
     --json <scheme-dir>/classification-qa.json
   ```

4. **Describe and file**: the entry's README says what it holds, how it was
   made, the check results and the licence; name the entry in the library's
   `graph.json` description.

## 4. What each check catches

| check | catches |
|---|---|
| `structure` | duplicate ids, a `broader` that resolves to nothing, cycles, more than one root per subclass |
| `coverage` | a word the parser never placed |
| `roundtrip` | a word changed, dropped or invented: the concepts are re-rendered and their words compared with the PDF's as multisets. The only words allowed left over are page headers, page numbers and running heads, and their count must match exactly |
| `shelf` | a class number out of shelf order within its subclass |
| `spans` | a stored span that differs from the span recomputed from the tree |
| `disjoint` | a misfiled concept: siblings, in document order, whose spans overlap |
| `siblings` | a heading split in two at a page break (two sibling headings with one caption) |
| `refs` | a note reference that does not parse as a class number |
| `outline` | a heading in the published outline that the scheme lacks. A span that differs is reported as `editionDrift`, not a failure, since outlines and schedules are revised on different dates |

A check is only worth having if it fails on a broken scheme. Before trusting
a new parser, mutate its output (change a caption word, drop a note, split a
heading, move a class under the wrong parent) and confirm the checker fails
each time; the schema's test does this for the structural checks.

## 5. Traps

- **Read word positions, not layout text.** `pdftotext -layout` shifts the
  caption column with the width of the class number beside it, so siblings
  land at different depths. Use `pdftotext -bbox` and measure the indent in
  points (LCC: one level = 8.35 pt).
- **Running heads repeat the ancestors at each page top**, usually ending
  "-- Continued", sometimes with "Continued" wrapped onto its own line, and
  sometimes without it. Consume them as a chain matching the open headings, or
  every page break duplicates a heading.
- **Running heads carry typos and abbreviations** that the body does not
  ("Calculating machings", "Descriptive astronoomy"). Match them with a small
  edit distance and record each in `stats.runningHeadVariants`; never correct
  the source in the output.
- **A hanging line is not always a caption continuation.** A line that starts
  with a capital, under a caption that is grammatically complete, is a scope
  note.
- **Cutter numbers** extend a class number (`.J38`, `.Q252-.Q2529`); the class
  number pattern must admit them.
- **The outline may be from another edition.** LoC's 2024 archive serves a
  2015 outline beside the 2024 schedule; that is the reason `outline` reports
  drift instead of failing.

## 6. Classifying with a held scheme

Once a scheme is held, every ingest that can be classified by it is: a
document filed into `library/`, a paper, a Lean library and each package or
module in it.

- **A list per scheme, never one value.** A thing may carry several numbers
  in one scheme and numbers in several schemes. The first number of a list is
  where it shelves; the rest are cross-listings. A knot-polynomial result is
  `QA612.2` and also `QC20.7.K56`; a second scheme (MSC 2020, NLM) is added
  beside LCC under its own name, and nothing moves.
- **Only a concept's own number.** Use a concept `id` from
  `classification-scheme.json`, as specific as the work allows. A heading id
  such as `QA-h0211` is the scheme's internal name for an unnumbered heading,
  not a class number; file under a numbered concept beneath it.
- **Read the heading path from the file**, by walking `broader`, never from
  memory or an older outline. Write it beside the number where a person will
  read it (a README, a module docstring).
- **In a Dublin Core record**, LCC numbers go in `dc.subject.lcc`, which the
  renderer types as members of DCMI's `dcterms:LCC` encoding scheme
  (`schemas/dublin-core-render.ts`); MSC, PhySH and arXiv go in
  `dc.subject.msc`, `dc.subject.physh` and `dc.subject.arxiv`; MeSH stays in
  `dc.subject.mesh`.
- **In a `folio-reference/v1` node** (`schemas/reference.ts`), multi-scheme
  subject codes are carried in `classifications: { lcc?, msc?, physh?,
  arxiv? }`. The exporters preserve them across BibTeX (`keywords`), RIS
  (`KW`), CSL-JSON (`keyword`), Dublin Core (`dc.subject.<scheme>`), and
  JSON-LD (`dcterms:subject`).
- **In the Bibliography UI** (`scripts/bibliography-search.ts`,
  `scripts/bibliography-page.ts`), ingested classification schemes (such as
  `linked-data/lcc/printed-class-q-2024/classification-scheme.json` /
  `library/corpus/lcc-class-q-2024/classification-scheme.json`) together with
  all present MSC, PhySH and arXiv codes power the **Classification Search**
  typeahead combobox:
  - typing any code or subject keyword (accent-folded, e.g. `QA612`, `57K32`,
    `QC174.52`, `hep-th`, `knots`, `hyperbolic`, `Gröbner`) shows live
    autocomplete suggestions with paper counts;
  - selecting a suggestion or pressing `Enter` adds a removable filter pill
    with **prefix matching** (`LCC:QA612` matches `QA612.23`, bare `57K`
    matches `MSC:57K32`);
  - an **Any (OR) / All (AND)** toggle switches multi-pill combination logic;
  - an inline **`? Instructions`** panel beside the input documents syntax
    and prefix matching, and clicking any classification chip on a paper card
    adds it to the active filter immediately.
- **A Lean library** records its classification per package and per area in
  the package's document, and per module in its module docstring
  (`Classification:` then one `LCC <number> (<heading path>)` line each).
  A folio of papers records each paper's numbers in one file that a checker
  reads against the scheme; litlfred/qou's is `folio/classifications.json`
  with `scripts/check-paper-classifications.py`.
- **A number the scheme does not hold is refused**, not kept as text. If the
  work needs a class the held edition lacks, say so and re-ingest the newer
  edition rather than inventing the number.


## 7. When the authority publishes linked data: harness it, keep it in sync

A printed schedule is a snapshot. When the authority runs a linked-data
service, the class numbers come from THAT, and the print becomes a
cross-check (owner, 2026-12-28, option A "Harnessed copy, kept in sync").
For LCC this is the LC Linked Data Service, `id.loc.gov`; for MSC2020 it is
zbMATH Open's API (`api.zbmath.org/v1/classification/<code>`), harnessed by
the layer that files mathematics by MSC.

- **Keep the records verbatim, as data, on a state branch.** Fetch one record
  per class number, follow `madsrdf:hasNarrowerAuthority` from the subclass
  roots, and write each record byte for byte. Never edit one. Large record
  stores go on an orphan state branch, not main (owner, 2026-12-28); LCC Class
  Q is ~54 MB on `cat/folio-assistant-core/lcc-records`, mounted at
  `linked-data-records/lcc/` by `bun run cat state:mount`.
- **Derive the graph a folio cites; never hand-write it.**
  `scripts/lcc-lod-sync.py derive` writes
  `linked-data/lcc/lcc-class-q.linked-classification.json`
  (`folio-linked-classification/v1`, `schemas/linked-classification.ts`):
  one concept per record, keyed by its id.loc.gov IRI, with the record's
  SHA-256. The authority's vocabulary is kept: MADS/RDF, SKOS and `lcc:`,
  bound in the graph's own `@context`.
- **Cite by IRI.** A classification list records
  `http://id.loc.gov/authorities/classification/QA612.2`, not the bare
  `QA612.2`; the bare number is the display.
- **Sync never deletes.** `crawl --refresh` re-fetches; `derive` keeps a
  concept whose record is gone as `status: withdrawn` with `lastSeen`, so no
  citation dangles. The authority's own retirement is `deprecated`.
- **Upstream defects stay visible.** A record that names itself as its own
  broader (seen on QA269 and QB16) is kept as served; the graph drops the
  self-link and records it in `upstreamNotes`. Do not "fix" the record.
- **Check, then cross-check.** `check` must report 0 findings (every broader
  resolves, no cycle, every record hash matches). `cross` writes
  `linked-data/lcc/cross-check.json` against the printed scheme; read it, do
  not gate on it. Measured 2026-12-28: 4,054 numbers in both, 4,053 captions
  agree; 326 only in the linked data and 752 only in print, mostly `.A-Z`
  cutter ranges that id.loc.gov does not publish as records.
- **Record provenance** per the -sci skill `remote-data-access`: route, time,
  roots, failures (`crawl-log.json`), hash, and terms (US government work).
