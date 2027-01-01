---
name: paper-importer
description: >
  Import external papers from PDF, LaTeX, or arXiv into the content object system.
  Scans for theorems, definitions, propositions, lemmas, and other formal environments.
  Generates .ts manifests and .md content files, and records where each result's
  proof lives. A result a folio cites is escalated to a Lean named hypothesis and
  then a proof (cited-result-escalation). Integrates with proof-writer skills
  so imported theorems can inform and accelerate formalization of the main paper.
allowed-tools: Read Write Edit Bash Grep Glob Agent WebFetch
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: schemas/skills/paper-importer/output.schema.json
---

# Paper Importer

> **Bib human-review integration.** When importing a paper whose
> results back a `references.ts` entry, place the formalisation in a **per-paper
> Lean package** (wrap, don't duplicate, any overlap with the main paper's results)
> and drive the ref's status through [`bib-human-review`](../../../../folio-assistant-core/skills/library/cataloguing/bib-human-review.md)
> (`source-in-repo` once the cited passage is identified → `validated` after
> source-match + bib validation). The on-photo automation lives in
> `bib-photo-ingestion-watcher` (opt-in `folio-assistant-core.library-extras`).

## Overview

This skill imports external mathematical papers into the content object
system. It handles three input formats:

1. **PDF upload** — stored in `uploads/<paper-id>/`, OCR/text-extracted
2. **LaTeX source upload** — stored in `uploads/<paper-id>/`, parsed directly
3. **arXiv reference** — fetched via arXiv API, source downloaded to `uploads/`

The output is a new paper directory under `content/` with properly typed
content objects (.ts + .md triples), ready for formalization.

## When to Use This Skill

- User says "import paper", "add paper from arXiv", "upload PDF/LaTeX"
- User provides an arXiv ID (e.g. `2301.12345`) or URL
- User wants to incorporate external results into the formalization
- Proof-writer skills need to reference external theorems

## Import Pipeline

### Phase 1: Acquisition

| Source | Action |
|--------|--------|
| PDF file | Store in `uploads/<paper-id>/original.pdf` |
| LaTeX file(s) | Store in `uploads/<paper-id>/` preserving structure |
| arXiv ID | Fetch metadata via API, download source tarball to `uploads/<paper-id>/` |

**Preferred fetch path:** when the session
network allows `arxiv.org`, use the `paper-search-mcp` MCP server
rather than raw `curl` / `WebFetch`:

| Tool | Use for |
|------|---------|
| `paper-search-mcp.search_arxiv(query=…)` | resolve an author/title to an arxiv ID + canonical metadata (title, authors, year, abstract, primary category) — feeds `import-meta.json` |
| `paper-search-mcp.download_arxiv(arxiv_id, output_dir="uploads/<paper-id>/")` | fetch the PDF to `uploads/` with the canonical arxiv-id-named filename — single call, no shell |
| `paper-search-mcp.read_arxiv_paper(arxiv_id)` | parsed text body for downstream environment extraction (Phase 2) — useful when PDF OCR is brittle |
| `openalex-paper-search.get_work(doi=…)` | metadata-only path for papers without an arxiv preprint (paywalled or pre-arxiv era) — fills the same `import-meta.json` shape |

Sandboxed sessions (Claude-Code-on-the-web with the github-only
allowlist) cannot reach `arxiv.org` / `api.openalex.org`; the MCP
servers stay configured but fail soft. In those sessions, queue
the actual fetch onto `scripts/upload-bib-papers.sh` running on a
normal-network machine (handoff documented in
[`bib-qa.md §Batch intake pipeline`](../../../../folio-assistant-core/skills/library/cataloguing/bib-qa.md#batch-intake-pipeline)).

All uploads are committed to the repo under `uploads/` for reprocessing.
Metadata is stored in `uploads/<paper-id>/import-meta.json`:

```json
{
  "source": "arxiv",
  "arxivId": "2301.12345",
  "url": "https://arxiv.org/abs/2301.12345",
  "title": "...",
  "authors": ["..."],
  "fetchedAt": "2026-03-22T...",
  "format": "latex",
  "files": ["main.tex", "macros.tex", "..."]
}
```

### Phase 2: Environment Extraction

Scan LaTeX source (or extracted text from PDF) for formal environments:

```
\begin{theorem} ... \end{theorem}       → TheoremBlock
\begin{definition} ... \end{definition} → DefinitionBlock
\begin{proposition} ... \end{proposition} → PropositionBlock
\begin{lemma} ... \end{lemma}           → LemmaBlock
\begin{corollary} ... \end{corollary}   → CorollaryBlock
\begin{conjecture} ... \end{conjecture} → ConjectureBlock
\begin{example} ... \end{example}       → ExampleBlock
\begin{remark} ... \end{remark}         → RemarkBlock
\begin{proof} ... \end{proof}           → ProofBlock
```

Also extract:
- **where each result's proof lives**: `evidence_location` (`in-paper`,
  `elsewhere`, `both`, `none`), `external_refs` (the bibliography markers the
  statement or its proof cites, with their locators) and `proof_excerpt`.
  The `math` extractor (`scripts/extractors/math-environments.py`) records
  these for every candidate; [`cited-result-escalation`](cited-result-escalation.md)
  uses them to follow a cited result to the external results it builds on
- `\label{}` → used for cross-references
- `\ref{}` / `\cite{}` → mapped to `uses[]` dependencies
- Sectioning (`\section{}`, `\chapter{}`) → chapter/section structure
- Custom theorem environments (`\newtheorem{thm}` etc.)

**Important**: This phase requires user interaction. Present extracted
blocks to the user for review before committing:
- Show count of each kind found
- Let user preview, rename, skip, or re-classify blocks
- Let user define the paper ID and chapter structure

### Phase 3: Content Object Generation

For each confirmed block, generate:

1. **`.ts` manifest** — using `content/schema/builders.ts`:
   ```typescript
   import { theorem } from "../../schema/builders";
   export default theorem({
     label: "thm:imported-main-result",
     title: "Main Theorem (Smith 2024)",
     uses: ["def:imported-widget"],
     tags: ["imported", "arxiv:2301.12345"],
     meta: {
       source: "arxiv:2301.12345",
       originalLabel: "thm:main",
       originalSection: "3.2",
       importedAt: "2026-03-22T..."
     }
   });
   ```

2. **`.md` content** — the environment body converted from LaTeX to
   project markdown conventions:
   - Inline math: `$...$` (preserved)
   - Display math: `$$...$$`
   - Complex TeX: fenced ` ```tex ` blocks
   - Cross-refs: `[text](#label)` with imported prefix

### Phase 4: Lean Statements for Cited Results (User-Confirmed)

Importing creates no Lean by itself. A result gets a Lean statement when a
folio **cites** it, and then it is escalated as
[`cited-result-escalation`](cited-result-escalation.md) describes: a named
hypothesis linked to the claim node first, a proof as the goal.

1. State the result as a named hypothesis, never a `sorry` stub and never an
   `axiom`, with the claim link in its doc comment:
   ```lean
   /-- Main theorem of Smith (2024), Theorem 3.2, p. 14, stated until proved.
   Cited result: arxiv-2301.12345v1#theorem:3.2 -/
   class SmithMainHypothesis : Prop where
     holds : ...
   ```

2. Update the `.ts` manifest (use the package-qualified `ref` URI; see
   `folio-assistant-sci/schemas/lean-packages.ts` for package names):
   ```typescript
   lean: { ref: "<paper-pkg>:<Paper>.Imported.Smith2024.SmithMainHypothesis" },
   status: "stated"
   ```

3. When it is proved, a theorem with the same doc-comment link replaces the
   hypothesis (or provides its instance), and the status moves on.

4. A result whose proof the source gives elsewhere (`evidence_location`
   `elsewhere` / `both`) builds on the external result's own node, which is
   escalated too.

`cited-result-audit` reports the rung of every cited result.

### Phase 4b: Errata — the printed statement and its correction, as a pair

Owner, 2026-12-04: *"should do a 'lean statement as is w/ sorry' and updated 'erratum
statement' that is sorry free/proved"*. Process
[`paper-erratum-formalisation.bpmn`](../../../processes/content/paper-erratum-formalisation.bpmn)
(`Process_PaperErratumFormalisation`); requirement `req:math-sci-discipline#erratum-pair`.

When a statement of the paper being formalised does not hold as printed (a counterexample, two
of its statements disagreeing, a sign or a constant off), its Lean is a **pair**, linked by the
erratum id of the paper's errata list:

| declaration | doc-comment marker | body | name |
|---|---|---|---|
| the statement **as printed**, unchanged in meaning and in the paper's setting | `Erratum: E3.1 (as printed)` | `sorry`, with `-- Ref: [key] Lemma 3.6` and `-- Erratum: E3.1 ...` lines | `<name>_as_printed` |
| the **corrected** statement: the least change that holds, or the negation when the statement is withdrawn | `Erratum: E3.1 (corrected)` | proved, no `sorry` | `<name>_corrected`, or what it states |
| optional: a **refutation** of the printed statement (the counterexample) | `Erratum: E3.1 (refutes printed)` | proved, no `sorry` | `<name>_false` |

```lean
/-- **Lemma 3.6, as printed.** ...
Erratum: E3.1 (as printed). False: `lemma_3_6_false`. Adjudicated by the author 2026-12-04. -/
theorem lemma_3_6_as_printed (ξ) (hξ : ξ ∈ ⋀[K]^4 V) : 4 ∣ rankOf K ξ := by
  -- Ref: [fothleitner2003] Lemma 3.6
  -- Erratum: E3.1 (as printed). The statement is false; see `lemma_3_6_false`.
  sorry

/-- **Lemma 3.6, corrected.** ... Erratum: E3.1 (corrected). -/
theorem lemma_3_6_false : ¬ ∀ ξ, ξ ∈ ⋀[K]^4 V → 4 ∣ rankOf K ξ := ...
```

Rules:

1. **The printed statement is kept.** Never delete it, never weaken it until it holds, never
   edit it into the correction. Its `sorry` is the record of what the paper claims, cited by its
   `-- Ref:`; it is not a gap to fill. This is the one place a `sorry` stands for a claim
   believed false, and the `-- Erratum:` line says so. (A *cited* result from another paper is
   different: it is a named hypothesis, Phase 4.)
2. **The corrected statement is proved.** No `sorry`, and `#print axioms` lists no `sorryAx`.
3. **A counterexample is a proof.** A refuting declaration states that the printed statement
   fails and proves it; no measured value enters it.
4. **The paper shows the pair too.** The block keeps its printed text, then an
   `Erratum <id>` blockquote, then a `Corrected ... (this edition, erratum <id>)` section. The
   errata chapter lists the erratum (marked *proposed*, then *settled* with the ruling) and holds
   a remark `Erratum <id>, formalised`, tagged `erratum` and `lean`, interpreting the block, whose
   `lean.ref` is the corrected declaration and whose text names all of the pair. In the Lean
   viewer the pair sits side by side in the module, found by its erratum id.
5. **Mechanical checks run before the author rules**, and again at merge:
   `erratum-pairs --lean <package> --folio <paper>` (every erratum a pair; the printed one
   `sorry` with its `Ref` and `Erratum` lines; the corrected and refuting ones without `sorry`),
   lean-direct on each changed file (`-DautoImplicit=false -s 65536`), `#print axioms` on the
   corrected and refuting declarations, and the folio validator. The report goes to the author
   with the pair.
6. **The author rules** (`Process_Adjudication`): false as stated, which of two statements is
   right, or no erratum. Record the ruling, with its date, in the errata list (*settled*), in the
   as-printed doc comment, in the folio's owner rulings, and on the issue. A ruling that changes
   the correction sends the pair back to step 2.
7. **An erratum with no Lean statement** (a misdated reference, a missing citation) stays a
   prose erratum; it needs no pair. Its remark has no `lean` tag, so `erratum-pairs --folio`
   does not ask for one.

The output contract records each pair: `errata[]` in
[`output.schema.json`](../../../schemas/skills/paper-importer/output.schema.json) (id, block,
as-printed and corrected refs, refutation, status, ruling, checks).

### Phase 5: Todo Suggestions (NOT Auto-Created)

The importer **suggests** todos to the user but does NOT create them
automatically. Suggestions are presented in the UI for user confirmation:

- "State [thm:imported-X] in Lean" — when a folio cites it and it is below
  the `stated` rung (`cited-result-audit`)
- "Prove [thm:imported-X]" — when it is `stated`
- "Verify statement of [def:imported-Y]" — for all imported definitions
- "Connect [thm:imported-Z] to existing [thm:main-result]" — when
  dependency analysis suggests a relationship
- "Add CSL-JSON entry for [source]" — if citation not in references.ts

Only when the user explicitly confirms a suggestion does it become a todo
in the feedback system.

## Integration with Proof-Writer Skills

### How proof-writers use imported papers

The `formalizer`, `proof-triage`, and `category-theory` skills can:

1. **Search imported blocks** via `tags: ["imported"]` — when stuck on a
   sorry, or when planning a formalization
2. **Reference imported theorems** in `uses[]` of main paper blocks
3. **Look up original context** via `meta.source` and the upload files
4. **Build on a cited result's named hypothesis** (or its theorem, once
   proved), found by its `Cited result:` link, rather than restating it

### Cross-paper dependency tracking

When a block in one paper `uses` a block from another paper, use
**qualified references** with the target paper's directory name:

```typescript
// In the main paper, referencing another paper in the folio
export default proposition({
  label: "prop:some-derived-result",
  uses: [
    "rem:some-local-remark",                  // same paper (bare label)
    "other-paper:cor:foo",                    // cross-paper (paper-dir:label)
  ],
});
```

**Syntax:**
- Same paper: bare label (`"def:foo"`)
- Same folio: `"paper-dir:label"` (`"other-paper:cor:foo"`)
- External folio: full URL (`"https://folio.example.org/viewer/#/view/paper-id"`)

The validation pipeline (`uses-resolve` in `constraints.ts`) skips
qualified refs — they are resolved at folio level, not per-paper.

### Folio registration and viewer URL

Every imported paper must be registered in `content/folio.ts`:

```typescript
paperRef({
  dir: "other-paper",
  title: "Title of the Imported Paper",
  url: "/viewer/#/view/other-paper",  // viewer route
  tags: ["algebra"],
}),
```

The `url` field enables:
- Cross-paper link resolution in the viewer
- CSL-JSON `URL` field for folio-hosted citations
- Read-only import of external folios for referencing

### Bibliography integration for imported papers

When the imported paper has a folio viewer URL, include the URL
in its CSL-JSON entry in `content/schema/references.ts`:

```typescript
ref({
  id: "smithjones2004",
  type: "article-journal",
  author: [
    { family: "Smith", given: "Alice" },
    { family: "Jones", given: "Bob" },
  ],
  title: "On the structure of widgets",
  issued: { "date-parts": [[2004]] },
  URL: "https://arxiv.org/abs/math/0409565",
}),
```

## arXiv Integration

### Fetching papers

```
GET https://export.arxiv.org/api/query?id_list=2301.12345
```

Returns Atom XML with title, authors, abstract, categories.

### Source download

```
GET https://arxiv.org/e-print/2301.12345
```

Returns `.tar.gz` of LaTeX source (when available).

### Metadata extraction

Parse the Atom response for:
- Title, authors, abstract
- DOI (if available)
- Categories (math.AG, hep-th, etc.)
- Published/updated dates

## Bibliography Integration

When importing, check `content/schema/references.ts` for existing entry:
- If found, use that citation key
- If not found, add a `ref()` entry (user confirms; arXiv-only papers get
  `"container-title": "arXiv preprint"` and `note: "arXiv:<id>"`)
- After adding, run `bun run export-bibtex` to regenerate `references.bib`

## File Organization

```
uploads/
  <paper-id>/
    import-meta.json          ← source metadata
    original.pdf              ← uploaded PDF (if applicable)
    main.tex                  ← LaTeX source (if applicable)
    *.tex                     ← additional source files
    extracted-blocks.json     ← extraction results (cached)

content/
  <paper-id>/
    <paper-id>.ts             ← paper manifest
    imported-<source>/
      imported-<source>.ts    ← chapter manifest
      <block-name>.ts         ← content object manifests
      <block-name>.md         ← content markdown
      <block-name>.lean       ← Lean stubs (when requested)
```

## Checklist

Before completing an import:

- [ ] Source files stored in `uploads/<paper-id>/` with `import-meta.json`
- [ ] User has reviewed and confirmed extracted blocks
- [ ] All `.ts` manifests use correct builders and label prefixes
- [ ] All `.md` files follow project markdown conventions
- [ ] All blocks tagged with `["imported", "<source-ref>"]`
- [ ] `meta.source` populated on every imported block
- [ ] CSL-JSON entry exists in `content/schema/references.ts` (or suggested to user)
- [ ] Any `.lean` statement of a cited result is a named hypothesis or a
      theorem whose doc comment says `Cited result: <claim id>` — no `sorry`,
      no `axiom` ([`cited-result-escalation`](cited-result-escalation.md))
- [ ] Every erratum the Lean formalises is a pair: the as-printed statement kept with `sorry`,
      `-- Ref:` and `-- Erratum:` lines, the corrected one proved (Phase 4b); `erratum-pairs`
      exits 0 and was RUN before the author ruled
- [ ] `.ts` manifests have `lean.ref` URI set for definition blocks
- [ ] Todo suggestions presented to user (NOT auto-created)
- [ ] Chapter manifest references all blocks in order
- [ ] Paper manifest added to `content/folio.ts` (or existing paper updated)
