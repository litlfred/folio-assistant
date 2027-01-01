---
name: content-validation
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Content Validation Skill

## Role

Validate content objects (`.ts` manifests + `.md` content + `.lean` files)
for structural integrity, constraint compliance, and LaTeX AST correctness.

## Content-object infrastructure

| Path | Purpose |
|------|---------|
| `content/schema/types.ts` | TypeScript types for all block kinds |
| `content/schema/constraints.ts` | Zod schemas + constraint rules |
| `content/schema/builders.ts` | Builder functions (`definition()`, `theorem()`, etc.) |
| `cat-harness-tools/pipeline/validate.ts` | Validation pipeline (schema + constraints + AST) |
| `cat-harness-tools/pipeline/render-latex.ts` | Block → LaTeX rendering + AST validation |
| `cat-harness-tools/pipeline/build.ts` | Full document build (all chapters) |

## Directory convention

```
content/
  <paper-name>/
    <paper-name>.ts                    — Paper manifest (ChapterRef[])
    <chapter-dir>/
      <chapter-dir>.ts                 — Chapter manifest (sections, block refs)
      <block-name>.ts                  — Block manifest (kind, label, lean, constraints)
      <block-name>.md                  — Narrative content (markdown + TeX snippets)
      <block-name>.lean                — Lean formalization (when required by kind)
```

## Validation levels

### Level 1: Zod schema validation
- Block kind matches discriminated union
- Label prefix matches kind (def: for definitions, thm: for theorems, etc.)
- Required fields present (e.g. definitions MUST have `lean`)
- Status enum values are valid

### Level 2: Constraint rules
- **md-exists**: Every block has a sibling `.md` file
- **lean-file-exists**: Definitions have a sibling `.lean` or `lean.file` reference
- **no-orphan-lean**: Every `.lean` file MUST have a `.ts` manifest sibling — `.lean` files are NEVER standalone, always part of a content triple (`.ts` + `.md` + `.lean`)
- **uses-resolve**: All labels in `uses[]` exist in the document
  (or are qualified cross-paper refs in `"paper-dir:label"` format,
  which are skipped — resolved at folio level)
- **provable-lean-warning**: Theorems/lemmas without Lean get warnings
- **provable-narrative-proof**: Theorems, lemmas, propositions and corollaries
  without a narrative proof get warnings. A proof counts when it is a proof
  block named in `proofs[]`, a proof block `prf:<same stem>`, or an inline
  paragraph in the block's own `.md` opening with an emphasised *Proof*
  (`**Proof.**`, `*Proof sketch.*`). A Lean proof does not count: the paper
  needs the argument a reader follows.

### Level 3: LaTeX AST validation
- Rendered LaTeX parses through unified-latex without errors
- Environment balance (\begin matches \end)
- No malformed macro syntax
- No unbalanced braces

### Level 4: TeX snippet validation (in .md files)

The `.md` files are parsed using **remark + remark-gfm + remark-math**
(formal markdown grammar with GFM table support and math extension).
GFM pipe tables are converted to `\begin{tabular}` with `booktabs`
rules; inline code (backticks) renders as `\texttt{}` with LaTeX
escaping. Each extracted TeX snippet is validated via **unified-latex**
AST parsing. This catches:

- Non-math environments inside math mode (e.g. `\begin{itemize}` inside `$$`)
- Unbalanced braces or environments in inline/display math
- Malformed TeX in fenced ` ```tex ` blocks

The markdown AST node types used:

| Markdown syntax | remark AST node | Validated as |
|-----------------|-----------------|-------------|
| `$...$` | `inlineMath` | Math-mode TeX |
| `$$...$$` | `math` (display) | Display-mode TeX |
| ` ```tex ``` ` | `code` (lang=tex) | Raw LaTeX |

### Level 5: Witnessed-value directive validation

Six rules check `:val[name]` directive usage in every block kind
(definitions, propositions, theorems, lemmas, conjectures, proofs,
examples, remarks, prose, equations):

| Rule                       | Level | What it checks |
|---------------------------|-------|----------------|
| `val-registered`          | error | name appears in `WITNESSED_VALUES` |
| `val-resolves`            | error | witness file exists, dotted path resolves |
| `val-precision-bounded`   | error | requested precision ≤ source precision |
| `val-units-consistent`    | warn  | `units=plain` only when entry has units |
| `val-pending`             | warn  | `needsReview: true` entry was cited |
| `val-block-computation`   | warn  | block cites `:val[…]` but `computation:` is absent or refers to a different witness file |

When you spot a hard-coded computed literal in **any** block
kind (a numeric bound in a proposition, a constant in a conjecture, a
calibration value in a definition, a quoted intermediate in a proof,
etc.), flag it as drift risk and migrate it to `:val[name]`.  The
`folio-assistant-sci/pipeline/codemod-val.ts` codemod handles bulk migration.
See [`witnessed-values.md`](witnessed-values.md) for full details.

## Six-layer paper validation & QA matrix (`Process_PaperValidation`)

When `Call_Validate` in `collab/processes/content/authoring-a-paper.bpmn`
invokes `processes/content/paper-validation.bpmn` (`Process_PaperValidation`),
validation runs across six distinct QA layers:

| Layer | Scope | Governing skills, checkers & processes |
|---|---|---|
| **1. Structural, schema, cross-ref & classification QA** | Zod `.ts` manifests, bidirectional `proofs` ↔ `of` (`provable-narrative-proof`), `uses[]`/`cites[]`, `<stem>.jsonld`, `validate-tex` / `tex-snippet-validate`, LCC/MSC classification | `content-validate`, `content-validation`, `latex-validation`, `math-render-check` |
| **2. Lean kernel, axioms, vacuity & hygiene QA** | `0 sorry`, `#print axioms` footprint, vacuity audit (no `: True` or contradictory hypotheses), `erratum-pairs`, `lean-strangler`, `no-orphan-lean` | `proof-verification`, `lean-proof-vacuity-audit`, `lean-strangler`, `scripts/lean-audit.ts`, `adapters/paper/lean/erratum-pairs.ts` |
| **3. Literature, W3C PROV & fair-use PDF snippet QA** | Cited-result escalation ladder, `±2`-paragraph fair-use PDF crops with gold margin bars (`statement_snapshot.py`), W3C PROV `prov/<doc>.prov.jsonld` (`prov:Entity`, `prov:wasQuotedFrom`, SHA-256), `realisations/index.json` rollup for Bibliography & paper-reader RHS citation popups | `cited-result-escalation`, `evidence-gathering-and-provenance`, `scripts/cited-result-audit.py`, `scripts/statement_snapshot.py` |
| **4. Computational witness & precision QA** | `:val[...]` and Liquid `{{ ... }}` witness bindings, 2-step commit-SHA provenance (`commitSha == scriptCommitSha`), staleness & precision ceilings | `witnessed-values`, `compute-audit`, `scripts/witness-audit.ts` |
| **5. Independent blind semantic & adversarial QA** | Parallel blind `RT1` (Lean → Prose) & `RT2` (Prose → Formal spec), equivalence judge, adversarial challenge, proof-gap audit, hash-pinned `*.qa.json` sidecars | `Process_FormalizedPublicationAuthoring`, `proof-narrative-lean-equivalence`, `devils-advocate-paper`, `proof-gap-audit` |
| **6. Knowledge Graph, UML & translation QA** | `kg:update`, `uml:overview`, `content:graph:uml`, per-package & per-paper Lean API UML (`adapters/paper/lean/lean-api-uml.ts`), `bibliography:page`, translation QA badges (`QA`/`TR`/`KG`) | `graph-rendering`, `uml-overview`, `bib-qa`, `lean-html-docs` |

## Running validation

> The content pipeline and schemas live in `cat-harness-tools/pipeline/`;
> `validate-tex.ts` lives in `folio-assistant-sci/pipeline/` (`bun run latex:validate`).

```bash
# Validate all objects in a paper (schema + constraints + LaTeX AST)
bun run cat-harness-tools/pipeline/validate.ts content/<paper>

# Full build with validation
cd content && bun run pipeline/build.ts <paper>/<paper>.ts

# Validate TeX snippets in .md files (AST-based, no compilation)
bun run folio-assistant-sci/pipeline/validate-tex.ts

# Validate specific file
bun run folio-assistant-sci/pipeline/validate-tex.ts --file path/to/block.md

# Validate with pdflatex compilation (slower, catches more)
bun run folio-assistant-sci/pipeline/validate-tex.ts --compile

# JSON output (for programmatic use by skills)
bun run folio-assistant-sci/pipeline/validate-tex.ts --json

# Strict mode: also fire `term-mention-coverage` on bare-text
# mentions of known glossary slugs. Run once a chapter has been
# backfilled with `:refterm[…]`.
cd content && bun run validate <paper> --strict

# Build the glossary index (committed) + LaTeX chapter (gitignored).
# A folio that vendors its own `content/pipeline/build-glossary.ts` uses that copy.
bun run folio-assistant-core/scripts/build-glossary.ts content/<paper>

# CI gate: non-zero exit on duplicates or out-of-date glossary.json
bun run folio-assistant-core/scripts/build-glossary.ts content/<paper> --check
```

## When to validate

1. **Before commit**: Run validation on changed content objects
2. **After editing .md files**: Run `validate-tex.ts` on changed files —
   this uses the remark AST parser to extract and validate all TeX snippets
3. **After adding new blocks**: Check constraints (lean file exists, labels resolve)
4. **After modifying schema**: Run validation across all content
5. **After creating .md content**: Any skill that creates or edits `.md` files
   MUST run `validate-tex.ts --file <path>` before considering the task complete
6. **After Lean changes**: Run `bun run scripts/lean-audit.ts` for sorry/trivial/witness audit
7. **After computation changes**: Run `bun run scripts/witness-audit.ts` for staleness check
8. **After rebase / merge from upstream**: run `bun run validate` to confirm
   the schema is clean

## Adding custom constraints

Add rules to `CONSTRAINT_RULES` array in `content/schema/constraints.ts`:

```typescript
CONSTRAINT_RULES.push({
  id: "my-rule",
  description: "Custom constraint",
  appliesTo: ["definition", "theorem"],
  check: (block, ctx) => {
    // Return error message string or null
    return null;
  },
});
```

## Mandatory fallback participation

This skill is invoked automatically by the editor's **content-change fallback**
(see `editor.md § Content-change fallback`). Whenever any content is modified
during a session, the editor runs `content_validate` on affected chapters
before the task is considered complete.

## Block-kind classification rules

When auditing or creating blocks, use these criteria to assign the correct kind:

| Criterion | Kind | Example |
|-----------|------|---------|
| Introduces new structure/axioms | `definition` | a new categorical structure, a new connection |
| Asserts a consequence of upstream defs | `proposition` / `theorem` | a derived property of an earlier definition |
| Proves something can be *constructed* from upstream | `theorem` (existence) | `<name>-exists` |
| Lightweight wrapper / synonym for a library type | `remark` (glossary) | a Mathlib type alias |

**Key test**: "Does this block introduce new mathematics, or does it assert
something that *follows* from existing definitions?" If the latter, it should
be a proposition/theorem, not a definition.

**Conditional definitions**: Some definitions are only meaningful given
upstream results (e.g. a definition that requires an earlier emergence
theorem). These remain definitions but MUST list the immediate upstream
theorem in `uses[]` if it is a direct prerequisite.

## Proposition/theorem purity rule

**Propositions and theorems contain ONLY the mathematical statement.**
The `.md` file of a `proposition`, `theorem`, `lemma`, or `corollary`
block must contain only:

- Hypotheses (the "let" / "given" clauses)
- The conclusion (the "then" statement)
- Limiting-case statements (if part of the formal result)

The following belong in **companion remark** blocks, not in the
statement block:

| Content type | Where it goes | Naming convention |
|---|---|---|
| Domain interpretation | `rem:<label>-interpretation` | `interprets: "prop:original"` |
| Proof sketch / strategy | `rem:<label>-proof-strategy` | `interprets: "thm:original"` |
| Testable predictions | `rem:<label>-prediction` | `interprets: "prop:original"` |
| Limiting-case discussion | `rem:<label>-limit` | `interprets: "prop:original"` |
| Comparison tables | `rem:<label>-comparison` | `interprets: "prop:original"` |
| Connection to other topics | `rem:<label>-connection` | `interprets: "prop:original"` |

**Rationale**: theorems are cited, cross-referenced and formalised in
Lean; explication in the statement obscures the precise mathematical
content.

**Remark length rule**: A remark block should cover **one topical
group**.  If a remark exceeds ~60 lines and covers multiple
distinct topics (each with its own header), split it into
separate remarks with focused titles.  Each sub-remark should
`interprets:` the same parent block.

## Dependency completeness checks

**Immediate neighbors only.** The `uses[]` array lists only direct
dependencies — not the full transitive chain. If A→B and B→C, then A
lists only B. Run `bun run pipeline/prune-transitive-deps.ts` to
enforce this after edits.

When auditing `uses[]` arrays:

1. **Narrative cross-refs**: Every `[text](#label)` in the `.md` file should
   have a corresponding entry in `uses[]` only if the referenced block is
   a **direct** dependency (not if it's already reachable transitively
   through another `uses[]` entry). Forward references and example/remark
   references do not need entries.
2. **Shared-foundation references**: Any block that references a foundational
   object should depend on the theorem that introduces it — but only
   through the nearest intermediate block, not by listing the foundational
   theorem directly when it's already reachable.
3. **Existence links**: Every definition that bundles fields should have a
   corresponding existence theorem (`thm:<name>-exists`) that proves the
   fields can be constructed from upstream structures.
4. **Lazy-loading caveat**: The viewer dep graph force-loads all sections
   before building edges. If edges appear missing in the UI, verify the
   data is correct before assuming the `uses[]` is wrong.

## Integration with test-engineer

The content-validation skill produces `ValidationResult` objects that the
test-engineer skill can consume in unit tests:

```typescript
import { validateObjects } from "../../cat-harness-tools/pipeline/validate";

test("all content objects valid", async () => {
  const result = await validateObjects("content/<paper>/<chapter>/");
  expect(result.valid).toBe(true);
});
```

## Harness skills that dispatch here

- `block-density`: when a block is split or a table extracted, to check the new blocks validate.
- `todo-review`: its validation errors seed feedback.
