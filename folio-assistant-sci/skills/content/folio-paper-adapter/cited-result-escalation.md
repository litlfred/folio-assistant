---
name: cited-result-escalation
description: >
  When a paper folio cites a specific result from a library source, take that
  result further than ingestion did: resolve it to its claim node, state it in
  Lean as a named hypothesis linked to the node, then prove it, following the
  external results it builds on to their own nodes. Covers the ladder of rungs,
  the Lean link convention, how an ingested paper's external dependency points
  at the external node, and what an ingest agent does when its request names a
  cited result. Tool `cited-result-audit` reports the rung of every citation.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Escalate a cited result: claim node, Lean statement, proof

**Ingestion extracts a paper's key results; citation is what makes one of them
load-bearing.** A theorem a folio only holds can stay a proposal in
`candidates.json`. A theorem a folio *cites* is now part of an argument, so it
needs what any step of an argument needs: an exact statement, and a proof, or
a visible gap where the proof will go.

So the two are kept apart on purpose:

| | who gets it | what they get |
|---|---|---|
| **every math paper** ingested | all its results | extraction: kind, number, statement, section, and where its proof lives ([`paper-importer`](paper-importer.md) Stage B) |
| **a result a folio cites** | that result, and what it builds on | this skill: a claim node, a Lean statement linked to it, then a proof |

Escalating every result of every paper would formalise thousands of results
nobody uses. Escalating none leaves the folio citing what it has not checked.
The trigger is the citation.

## The ladder

Each cited result sits on one rung. Tool `cited-result-audit`
(`scripts/cited-result-audit.py`) finds the rung of every citation and names
the next action; it is report-only and exits 0.

| rung | meaning | next action |
|---|---|---|
| `unknown-reference` | the citation key has no reference record | add the record, or fix the key |
| `not-held` | the cited work has no library entry | ingest it ([§ For an ingest agent](#for-an-ingest-agent)) |
| `paper-only` | the citation names the work, not a result | cite the result: `Theorem 3.2`, not the paper |
| `not-extracted` | the entry holds no candidate with that kind and number ("Theorem 14" is not Remark 14; "Theorem 3.2" is Proposition 3.2 only where the source numbers its results in one sequence) | add it to `candidates.json` by hand, in the same shape |
| `extracted` | the claim node exists; no Lean is linked to it | **state it** (minimum) |
| `stated` | a named hypothesis states it | **prove it** (the goal) |
| `partial` | a theorem proves part of it and says so (`(part; missing: …)`) | **prove the rest**, then drop the mark |
| `proved` | a sorry-free theorem states it | done |
| `defect` | a `sorry` or an `axiom` carries it | restate it as a named hypothesis |

`stated` is the minimum for any result a folio cites. `proved` is the goal: it
is what turns a citation into part of the folio's own knowledge graph.

```sh
python3 folio-assistant-sci/scripts/cited-result-audit.py --root .            # table
python3 folio-assistant-sci/scripts/cited-result-audit.py --root . --json     # full report
python3 folio-assistant-sci/scripts/cited-result-audit.py --root . --queue q.json
```

A number is the source's own: arabic and dotted (`3.2`), a Roman numeral
(`Theorem I`, claim id `…#theorem:I`), or a capital letter (`Theorem A`).

It reads Lean `-- Ref: [key] Theorem 3.2 …` lines, `\cite[Thm. 3.2]{key}` and
"Theorem 3.2 of \cite{key}" in Markdown and TypeScript, and claim ids
`<doc-id>#<kind>:<number>`. It resolves a key through the folio's reference
records (`folio/references/<key>.json`, whose `library.dir` names the entry)
to `library/<doc-id>/candidates.json`.

## Where a reader sees it: the three layers, side by side

A cited result that has a Lean form is shown wherever its source is shown, in
three layers ([`realisation-layers`](../../../../folio-assistant-core/skills/library/ingestion/realisation-layers.md),
the cat-harness skill that states them for every content type):

| layer | in a paper folio | where it comes from |
|---|---|---|
| **L1** the source's own statement | a short excerpt plus a fair-use PDF PNG crop showing the cited statement (marked with gold margin bars) together with the **surrounding two paragraphs in each direction (`±2` paragraphs)**, with its section, page range, and W3C PROV provenance | the candidate's `statement`, `statement_snapshot.py`, and `prov/<doc-id>.prov.jsonld` (`prov:Entity`, `prov:wasQuotedFrom`, `spdx:checksum`) |
| **L2** the statement in words, beside the form | the declaration's doc comment | the `/-- … -/` above it, less its `Cited result:` line |
| **L3** the executable form | the Lean declaration, its status (`proved`, `partial`, `stated`, `defect`), its page in the Lean render, and its package/paper Lean API UML (`uml/api.mmd` / `api.dot`) | the declaration the doc comment names and `lean-api-uml.ts` |

and each L3 form lists the folio blocks that **formalise** it (their `lean`
field names it) or **cite** it, each linked to the block on the folio's page.

### KG W3C PROV fair-use snippets (`±2` surrounding paragraphs) & reader popups

Every external cited paper (not authored by the folio itself) whose source PDF
is available MUST carry its cropped fair-use L1 PDF snippet(s) in the Knowledge
Graph as first-class W3C PROV-O entities:

- **Context window (`CONTEXT_PARAGRAPHS = 2`):** `statement_snapshot.py`
  detects paragraph boundaries from `pdftotext -bbox` line geometry (inter-line
  gaps, first-line indents, short closing lines, and theorem/section openers)
  and crops the cited statement **plus the two surrounding paragraphs before
  and two surrounding paragraphs after** (stitching adjacent pages cleanly and
  recording `pageRange: [startPage, endPage]` when a boundary crosses a page),
  drawing gold margin bars (`MARK = (230, 160, 0)`) beside the cited statement
  itself so the reader distinguishes the exact result from its `±2`-paragraph
  context.
- **W3C PROV-O JSON-LD (`prov/<doc-id>.prov.jsonld`):** each cropped snippet is
  emitted as a `prov:Entity` (`@type: ["prov:Entity", "sci:FairUseStatementSnippet"]`)
  linked via `prov:wasQuotedFrom` / `prov:hadPrimarySource` to the source work's
  DOI/arXiv/library IRI, with `prov:atLocation` (`page`, `pageRange`,
  `section`), `spdx:checksum` (SHA-256), and `sci:snippet` (`href`, `mediaType`,
  `contextParagraphs: [before, after]`, `marked: true`, `fairUse: true`).
- **Rollup index & RHS paper-reader popup (`realisations/index.json`):**

```sh
python3 folio-assistant-sci/scripts/cited-result-audit.py --root . \
  --realisations _site/assets/library/realisations --snapshots --overview
```

writes per-entry `<doc-id>.json` files, W3C PROV graphs under
`prov/<doc-id>.prov.jsonld`, cropped PNGs under `snapshots/<doc-id>/`, and a
lightweight rollup **`index.json`** (`library-realisations-index/v1`, with
`byReference` lookup, `isExternal`, `hasLean`, `ownPackage`, `leanPackage`,
`leanRoute`, `leanUmlHref`, `blockUmlHref`, `topDeclarations`,
`hasProvSnapshot`, `provGraph`, `snapshotCount`, `snapshots` preview, and
6-key `tally`). Both the Bibliography filter/snippet gallery and the paper
reader's **right-hand-side citation popup panel** read these site-root-relative
`href`s so clicking any `\cite{key}` inline displays the bibliography data,
the `±2`-paragraph PROV snippet, the formalised Lean declarations, and the
per-paper Lean/block UML without hundreds of individual fetches.

## Step 1 · Resolve the citation to the claim node

The node is the candidate's `block_iri` (`library/<doc-id>/blocks/<block-id>`)
and its id is `claim_id`, `<doc-id>#<kind>:<number>`, with the source's own
number, never one an agent made up. Cite the node, not the paper: in Lean
`-- Ref: [key] Theorem 3.2, p. 14`; in prose `\cite[Thm. 3.2]{key}`.

Before stating anything, **read the statement in the section it came from**,
not the extracted one-liner. Extraction keeps the first paragraph; hypotheses
stated in the surrounding text ("throughout this section, $q$ is not a root of
unity") are part of the result. Correct the candidate's `statement` if it lost
them, and say so in the commit.

## Step 2 · State it in Lean, as a named hypothesis (the minimum)

A cited result that is not yet proved is a **named hypothesis**: a `Prop`
whose name says what it asserts, which the folio's theorems take as an
argument or an instance.

```lean
/-- Smith's bound (Smith 2024, Theorem 3.2, p. 14), stated until proved.
Cited result: arxiv-2401.01234v2#theorem:3.2 -/
class SmithBoundHypothesis (q : R) : Prop where
  bound : ∀ n, ‖coeff q n‖ ≤ C ^ n

theorem uses_smith [SmithBoundHypothesis q] : … := …
```

The rules:

- **The doc comment carries `Cited result: <claim id>`.** That line is the
  link from the Lean declaration to the claim node, and it is what the audit
  reads. Keep the human citation beside it.
- **A theorem that proves only part of the result says so on that line.** A
  special case, one clause of several, or a proof that keeps one of the
  source's inputs as a hypothesis is marked with what is not proved:

  ```lean
  /-- Ehrhart's theorem for the cuboctahedron.
  Cited result: smith2024#theorem:3.8 (part; missing: general integral polytopes) -/
  ```

  The text after `missing:` holds no parentheses and may run over several
  lines. The audit counts such a result as `partial`, never as `proved`,
  unless another declaration proves it in full. Mark every theorem that
  covers only part of it; when several together prove all of it, mark none.
- **Never `sorry`, never `axiom`.** A `sorry` hides the gap inside a proof
  that looks finished, and an `axiom` adds it to every theorem downstream
  without saying so. A named hypothesis makes the dependency visible in every
  signature that uses it.
- **State the result, not a convenient corollary of it.** The hypothesis
  must say what the source says, with its hypotheses. If the folio only needs
  a special case, state the source's result and prove the special case from
  it.
- **Prefer existing definitions.** Build the statement from Mathlib's and the
  folio's own definitions. A hypothesis about an opaque `Prop` field says
  nothing a reader can check.
- **Place it where the result's subject is**, by topic, with the folio's
  other formal library code (for example a `MathlibExt` or per-paper package),
  not beside the first block that happened to cite it.
- The block's formal sibling and the candidate are linked both ways: the
  block's `lean.ref` names the declaration, and the candidate's `lean_decls`
  (when a folio's own enrichment writes it) names it back.

Then check the statement against the source the way any formal statement is
checked ([`proof-narrative-lean-equivalence`](proof-narrative-lean-equivalence.md)):
an independent reader, given only the Lean statement, agrees it says what the
source says, hypotheses included.

## Step 3 · Prove it (the goal)

Replace the hypothesis by a theorem with the same doc-comment link:

```lean
/-- Smith's bound (Smith 2024, Theorem 3.2, p. 14).
Cited result: arxiv-2401.01234v2#theorem:3.2 -/
theorem smith_bound (q : R) : ∀ n, ‖coeff q n‖ ≤ C ^ n := …

instance : SmithBoundHypothesis q := ⟨smith_bound q⟩
```

Keep the class while its consumers still take it as an instance, so the proof
discharges them without rewriting their signatures. The proof follows the
source's proof where the source gives one (`evidence_location` `in-paper`):
each step should correspond to a lemma the formal proof invokes, and a lemma
the source proves on the way is itself a result of the same entry, escalated
the same way. That is how a cited result builds out the paper's knowledge
graph rather than a single isolated theorem.

## Step 4 · A result that builds on another result

Extraction records where each result's proof lives: `evidence_location` is
`in-paper`, `elsewhere`, `both` or `none`, and `external_refs` lists the
bibliography markers with their locators (`[14]`, `Thm. 3.1`). When the cited
result is proved elsewhere, or its proof uses an external result:

1. **Resolve the marker to the work.** The entry's own bibliography section
   gives the work behind `[14]`; find or add its reference record.
2. **Give the external result its own node.** If the work is held, the
   result is a candidate of that entry; if it is not, it is `not-held` and is
   ingested like any other cited work.
3. **Build on that node, do not restate it.** The cited result's Lean
   statement takes the external result's Lean declaration (its named
   hypothesis, or its theorem once proved) as a hypothesis or uses it in the
   proof. Do not copy the external statement into a second, unlinked
   hypothesis: two statements of one result drift apart.
4. **Escalate the external result too**, to `stated` at least. The ladder
   follows the dependency, not only the citation the folio wrote.

A result the source attributes elsewhere is credited to where it is proved:
cite `[14, Thm. 3.1]`, not the survey that quoted it.

## For an ingest agent

An ingest request (a bean, an issue, a person's message, a work item handed to
another agent such as one working beans tagged `for-agy`) often exists
**because** a folio cites a result. When the request names one:

1. **Record the result in the request**, not only the work: the locator
   (`Theorem 3.2, p. 14`), and the citing block or Lean file. A request that
   says only "ingest Smith 2024" loses why it was asked.
2. **Ingest the whole work as usual** ([`paper-importer`](paper-importer.md),
   [`document-intake`](../../../../folio-assistant-core/skills/library/ingestion/document-intake.md)):
   every section with real text, the key results extracted.
3. **Check the named result was extracted**, with its number, and that its
   statement matches the section. If extraction missed it, add it by hand.
4. **Report the claim id** of every named result, and its
   `evidence_location` and `external_refs`. Run `cited-result-audit` and
   report the rung.
5. **The Lean statement is the next step, and may be another agent's.** An
   ingest agent states it when it can; otherwise it leaves the result at
   `extracted` and the report names the claim id, so whoever formalises
   starts from the node rather than from the paper.

An ingest that cannot fetch the work (network policy, paywall) still records
the result and the locator, so the request can be handed on.

## Anti-patterns

1. **Citing the paper for a result.** `\cite{smith2024}` beside a claim the
   paper proves as Theorem 3.2 sends a reader to search 40 pages.
2. **A `sorry` stub with a `-- Ref:`.** It reads as a proof. State a named
   hypothesis instead.
3. **Formalising every extracted result.** The trigger is a citation; a
   result nobody cites stays a proposal.
4. **Restating an external result** that already has a node, instead of
   building on it.
5. **Crediting the quoting paper.** A theorem `elsewhere` is cited where it
   is proved.
6. **Trusting the one-line extract.** Hypotheses live in the surrounding
   text; read the section before stating the result.

## Related

- [`paper-importer`](paper-importer.md): extraction and the per-paper Lean
  package.
- [`lean-formalization`](../authoring-math/lean-formalization.md): giving a
  block a `.lean` sibling.
- [`proof-narrative-lean-equivalence`](proof-narrative-lean-equivalence.md):
  checking a Lean statement says what the prose says.
- [`bib-human-review`](../../../../folio-assistant-core/skills/library/cataloguing/bib-human-review.md):
  the reference's own review status.
