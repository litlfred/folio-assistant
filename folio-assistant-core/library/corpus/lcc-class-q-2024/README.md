<!-- kg:subgraph:begin -->
# Library of Congress Classification - Schedule Q

ingested source material — attributed to its document, not folio content

Held in the library [`folio-assistant-core/library/corpus/`](../) as `lcc-class-q-2024`.

| | |
|---|---|
| document id | `lcc-class-q-2024` |
| source file | `lcc-class-q-2024.pdf` (sha256 `a5952ce7dc30…`) |
| pages | 710 |
| provenance | ingested |

| holds | count |
|---|---|
| [sections](sections/) | 1420 |
| [blocks](blocks/) | 950 |
| images | 0 |

<!-- kg:subgraph:end -->

## The classification as a tree

The Library of Congress publishes this schedule only as print-layout PDF, so
the ingest above holds its pages as text, page by page. The tree is in
[`classification-scheme.json`](../../../linked-data/lcc/printed-class-q-2024/classification-scheme.json)
(`folio-classification-scheme/v1`, schema
[`schemas/classification-scheme.ts`](../../../schemas/classification-scheme.ts)):
subclasses **QA** Mathematics (pp. 11–45), **QB** Astronomy (pp. 46–67) and
**QC** Physics (pp. 68–144), as **5,802 concepts**: 3 subclasses, 4,806 class
numbers, 678 headings and 315 see-references, each with its parent, its notes
(Cf., Including, Class here, see, scope) and a span computed from the tree.
For example, QA612.2 sits at Mathematics > Geometry > Topology > Algebraic
topology > Low-dimensional topology > Knot theory.

[`classification-qa.json`](../../../linked-data/lcc/printed-class-q-2024/classification-qa.json) is the check of that tree
against the PDF. Every check passes: structure; coverage (27,943 of 27,943
words placed); a word-for-word round trip, where the only words left over
(1,792) are exactly the page headers, page numbers and running heads; shelf
order; spans; disjoint sibling ranges; no duplicate headings; 1,170 note
references; and the 52 headings of the published outline. One span differs
from the outline, QB455-456 Astrogeology (QB454-456 here), because LoC's
outline in the same archive is the 2015 edition.

Four running heads are misprinted in the source ("Calculating machings",
"Low dimensional topology", "Descriptive astronoomy", "Weights and
measures"). They are recorded in `stats.runningHeadVariants`, not corrected.

The [tables](tables/) directory holds the generic extractor's column cuts of
the schedule pages. They are drafts and not reliable; read the tree instead.

**Regenerate and check** (skill
[`classification-scheme-ingestion`](../../../skills/library/ingestion/classification-scheme-ingestion.md),
process
[`ingest-classification-scheme`](../../../processes/library/ingest-classification-scheme.bpmn)):

```sh
python3 -I folio-assistant-core/scripts/lcc-schedule-structure.py lcc-class-q-2024.pdf \
  --subclass QA --subclass QB --subclass QC --id lcc-class-q --edition 2024 \
  --href https://www.loc.gov/aba/publications/Archived-LCC2024/LCC_Q2024TEXT.pdf \
  -o folio-assistant-core/linked-data/lcc/printed-class-q-2024/classification-scheme.json
python3 -I folio-assistant-core/scripts/check-classification-scheme.py \
  folio-assistant-core/linked-data/lcc/printed-class-q-2024/classification-scheme.json \
  --pdf lcc-class-q-2024.pdf --outline LCC_Q2024OUT.pdf \
  --json folio-assistant-core/linked-data/lcc/printed-class-q-2024/classification-qa.json
```

**Source and licence.** Captured 2026-12-27 from
<https://www.loc.gov/aba/publications/Archived-LCC2024/LCC_Q2024TEXT.pdf>
(sha256 `a5952ce7dc306507d80de6bff70e28635ab456df2c2625bbc65c80369d6b9899`). A
work of the U.S. Government (Library of Congress CDS), not subject to copyright
under 17 U.S.C. § 105; see [`licence.json`](licence.json).
