---
name: bib-review
description: >
  Review the bibliographic references of one content block, from the block's
  ⋮ menu (which carries a 📚 badge when the block cites sources): see each
  reference's entry, its review status and provenance, open the source's PDF
  at the passage, select a passage as the provenance snapshot, file a verdict
  or feedback as a person, an agent or both, and add a missing reference (one
  the folio or a layer it uses holds, or a new work as free text and Dublin
  Core). Recorded per document in bib-review.json; a disagreement between a
  person and an agent goes to the shared adjudication. Use when reviewing a
  document's citations, filing or recording a reference review, or capturing
  provenance for a reference.
input: schemas/skills/bib-review/input.schema.json
output: schemas/skills/bib-review/output.schema.json
---

# bib-review

> Skill id: `bib-review` · Package: `cataloguing` · Process:
> `folio-assistant-core/processes/library/reference-adjudication.bpmn`
> (`Process_ReferenceAdjudication`), a specialisation of the harness's
> `adjudication.bpmn` · Submitted as: kind `bib-review` (skill
> `structured-submission`) · Schema: `schemas/bib-review.ts` · Tools:
> `scripts/bib-review.ts` (record), `scripts/github-issue-transport.ts` (file)
> · Answers: code list `adjudication-reference-support`.

## On the page

The document build (`build-document-site.ts`) adds the runtime
(`scripts/bib-review.client.js`) wherever a page carries the block panel. It
loads nothing until it is used.

| where | what |
|---|---|
| clicking an in-paper citation (`span.cite`) | opens the block's RHS **📖 References** side panel directly to that source's card (unmodified left click; Ctrl/Cmd/middle-click still opens the reference's own page) |
| a block's ⋮ | a 📚 badge when the block cites sources, with their count; green when every one is adjudicated as supporting, red when one is disputed or not supporting, violet otherwise |
| ⋮ → 📚 References (RHS popup panel), under each reference | its bibliographic entry, subject classification chips (`LCC`/`MSC`/`PhySH`/`arXiv`), **KG W3C PROV fair-use PDF snippet(s)** (`±2` surrounding paragraphs in each direction, gold margin bars on the cited statement, page locator, W3C PROV KG node link, and DOI/arXiv attribution), **Lean 4 formalisations & status badges** (`proved`/`stated`/`errata`, clickable L3 declarations, and **`∀ Full Lean Package ↗`**), consolidated **per-paper UML** links/preview (`Paper Lean API UML` + `Content-Graph Block UML`), its review status (✓ person, 🤖 agent, ✓🤖 both, … proposed, 💬 feedback only), its provenance locator, **📄 View the PDF**, **📍 Use the highlighted passage**, and **⚖ Review this reference** |
| the end of the pane | **➕ Add a missing reference**: search this folio's bibliography and the layers it depends on (the bibliography's static search index), or describe a new work |
| ⋮ → 📣, on a block with no 📚 pane | the same **➕ Add a missing reference** |

**Fair-use KG PROV snippets (`±2 paragraphs`) & provenance locators.**
External cited papers (`isExternal: true`) attach actual cropped
source-document PDF snippets in the knowledge graph as W3C PROV
(`prov:Entity` / `prov:wasQuotedFrom`, `provSnippets[]` on
`folio-reference/v1` and `assets/library/realisations/index.json` /
`<key>.json`) capturing the cited statement with **two surrounding paragraphs
in each direction (`contextParagraphs: [2, 2]`)** and gold margin bars. When
reviewing a citation in the RHS panel, check that the external paper carries
valid subject classification codes (`LCC`/`MSC`/`PhySH`/`arXiv`) and an
accurate KG PROV `±2`-paragraph snippet (or record a new passage locator by
selecting the passage in the viewer and pressing *Use the highlighted
passage*). What goes into a review locator:

| kept | always | why |
|---|---|---|
| the page (and last page, over a page break) and the highlighted region(s), as fractions of the page | ✓ | the coordinates: where it is |
| `retrieved`, when the copy was read, and `fixity.sha256`, the digest of the copy's bytes (pdf.js gives the bytes; the page hashes them) | ✓ | which copy, exactly: a later reviewer compares the digest, and if it matches the coordinates still point at the same words |
| `head` and `tail`, the passage's first and last few words (≤ 60 characters each), and its length | ✓ | enough for the viewer's own search to re-find it |
| `quote`, the passage word for word | only for an **open** source and a passage of at most 300 characters | fair use: a long selection, or any selection of a source that is not open, is never copied into an issue |

Whether the source is open is the reviewer's call on the form (default: not
open). A source that is not open access, and not reusable under its
licence, is never linked or attached here: its copy belongs in the folio's
private document store (skill `private-document-store`), and a reviewer
with access opens it there and records the same locator. No copy to view:
type the page and the first and last words.

**A new work** may be given as free text (the citation as written, or pasted
BibTeX / CSL-JSON), as Dublin Core elements (`dc:title`, `dc:creator`,
`dc:date`, `dc:identifier`, `dc:publisher`, `dc:type`, `dc:language`, the
elements `filing-dublin-core` files), or both, with an open-access PDF if
there is one.

**Who reviewed it** is part of the record: a person, an agent (named), or an
agent and then a person. Every action opens a prefilled GitHub issue in the
reviewer's own name; no token is in the browser.

## Recorded

The `bib-review` workflow (`.github/workflows/layer-bib-review.yml`, called
from a folio by a few lines like `templates/workflows/bib-review.yml`) runs
`scripts/bib-review.ts apply` on the issue and opens a pull request:

- the review is appended to `folio/<doc>/bib-review.json`
  (`folio-bib-review-log/v1`), once per issue (an edited issue replaces its
  entry);
- its **standing** is read from GitHub's `author_association`: an owner,
  member or collaborator **adjudicates**; anyone else **proposes**, and a
  proposal is kept beside the adjudications, never counted as one;
- an adjudicated **new work** gets its `folio-reference/v1` node in the
  layer's `references` directory, built from its Dublin Core and free text
  (`buildStandaloneReference`); an existing node is never overwritten;
- the summary, posted on the issue, says what is left: cite the work in the
  block with `\cite{key}`, or, when deep ingestion was asked for, run
  `l1-document-ingestion` on an open source, and for a source that is not
  open ingest only the located part through the private document store
  (skill `private-document-store`), recording it in the entry's
  `private-copy.json` `ingested` list.

The page reads the log's summary (`summarizeLog`), published beside its data.

## Review and adjudication

A review is a review. The shared adjudication (`adjudication.bpmn`) is
entered only when a person's and an agent's latest adjudicated verdicts on
the same reference for the same block differ (`disputed` in the summary):
computable, so nobody enters it by declaring a disagreement. Its ruling is
filed as one more `bib-review` by the adjudicator, which leads by being the
latest, with both earlier reviews kept beneath it. What follows from the
verdict:

| verdict | then |
|---|---|
| `supports` | nothing more |
| `partially-supports`, `does-not-support`, `wrong-reference`, a missing reference | the block's citation is corrected as a content change |
| `cannot-verify` | the source is acquired (`bib-human-review`'s ladder), then ingested |

## As an agent

Write the record (`schemas/skills/bib-review/input.schema.json`) and file it
with the `structured-submission` Tool. Name yourself in `actor`
(`{ "kind": "agent", "name": "<model or skill>" }`); a person who checks
your verdict adds themselves to a later review, and only then is it
`person+agent`. Never file a verdict on a source you did not read: say
`cannot-verify`.
