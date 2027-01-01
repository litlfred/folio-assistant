A compiling `.lean` file alone only proves that *some* formal theorem holds —
it does not yet guarantee that the formal statement and proof skeleton match
your English claim and proof block, that cited external results carry fair-use
provenance, or that quoted numbers and rendered Knowledge-Graph views stay in
sync. In `folio-assistant-sci`, clicking **`[+]`** on
[`Validate` (`Call_Validate`)]({{ '/en/cat-harness/processes/authoring-a-paper.html#step-Call_Validate' | relative_url }})
in the workflow diagram above drills directly into
[`Process_PaperValidation`]({{ '/en/cat-harness/processes/paper-validation.html' | relative_url }}),
which executes **six complementary validation & QA layers** across mechanical
[QA checkers]({{ '/en/cat-harness/qa-checkers/' | relative_url }}), the Lean 4
kernel, W3C PROV provenance, independent blind reviewers, and the Knowledge Graph:

1. **Layer 1 — Structural, schema, cross-reference & classification QA**
   ([`content-validate`]({{ '/en/cat-harness/processes/skills/content-validate.html' | relative_url }}),
   [`content-validation`]({{ '/en/cat-harness/processes/skills/content-validation.html' | relative_url }}),
   [`latex-validation`]({{ '/en/cat-harness/processes/skills/latex-validation.html' | relative_url }}),
   [`math-render-check`]({{ '/en/cat-harness/processes/skills/math-render-check.html' | relative_url }})):
   - Every `.ts` block manifest passes strict Zod validation with zero unknown keys.
   - Bidirectional proof links (`proofs: ["prf:sum-of-evens"]` ↔ `of: "prop:sum-of-evens"`,
     `provable-narrative-proof`), every `uses[]`, `cites[]`, `defines[]`,
     `examples[]`, `interprets:`, and cross-reference link resolves, and every
     `<stem>.jsonld` Knowledge-Graph node is up to date.
   - `validate-tex` / `tex-snippet-validate` parses inline `$...$`, display `$$...$$`,
     and fenced TeX through `remark` + `unified-latex` (balanced delimiters and
     environments, clean KaTeX/LaTeX math envelopes), and Library of Congress /
     MSC subject classification metadata is checked.
   - Voice-leak and prose-hygiene QA warnings also run automatically on **git
     `pre-commit`** (`.githooks/pre-commit` + agent pre-commit hooks) during
     authoring so meta-drafting and audit leaks are caught before they ever
     reach a PR.

2. **Layer 2 — Lean kernel, axiom, vacuity & hygiene QA**
   ([`proof-verification`]({{ '/en/cat-harness/processes/skills/proof-verification.html' | relative_url }}),
   [`lean-proof-vacuity-audit`]({{ '/en/cat-harness/processes/skills/lean-proof-vacuity-audit.html' | relative_url }}),
   [`lean-strangler`]({{ '/en/cat-harness/processes/skills/lean-strangler.html' | relative_url }}),
   [QA checkers]({{ '/en/cat-harness/qa-checkers/' | relative_url }})):
   - Every package-qualified `lean.ref` (`"even-integers:EvenIntegers.sum_of_evens"`)
     resolves into `folio/even-integers/lean/`, with `no-orphan-lean` enforcing
     that no standalone `.lean` file floats outside its content triple.
   - The Lean 4 kernel confirms `0 sorry` and prints the exact `#print axioms`
     footprint:
     ```text
     'EvenIntegers.sum_of_evens' depends on axioms: [propext, Quot.sound]
     ```
     (zero `sorryAx`, zero undeclared custom `axiom`).
   - `lean-proof-vacuity-audit` rejects theorems that conclude `True`, assume
     their own conclusion, or carry contradictory hypotheses; `erratum-pairs`
     and `lean-strangler` enforce erratum pairing and clean base-ring /
     transcendental-boundary hygiene.

3. **Layer 3 — Literature, W3C PROV & fair-use PDF snippet QA**
   ([`cited-result-escalation`]({{ '/en/cat-harness/processes/skills/cited-result-escalation.html' | relative_url }}),
   [`evidence-gathering-and-provenance`]({{ '/en/cat-harness/processes/skills/evidence-gathering-and-provenance.html' | relative_url }}),
   [`Process_FormaliseLiteratureResult`]({{ '/en/cat-harness/processes/formalise-literature-result.html' | relative_url }})):
   - `scripts/cited-result-audit.py` audits every external citation along the
     escalation ladder (`extracted` → `stated` → `partial` → `proved`, flagging
     any `sorry`/`axiom` as `defect`).
   - For every cited external paper (not authored by the folio itself),
     `scripts/statement_snapshot.py` crops a fair-use L1 PNG snippet from the
     actual source PDF capturing the cited statement **plus the surrounding two
     paragraphs in each direction (`±2` paragraphs)** (spanning adjacent pages
     with `pageRange` when needed, keeping the cited statement itself `≤ 50%`
     of page height and highlighted with gold margin bars).
   - Each snippet is recorded in the Knowledge Graph as a first-class W3C PROV
     entity (`prov/<doc-id>.prov.jsonld`: `prov:Entity`, `prov:wasQuotedFrom`,
     `prov:hadPrimarySource`, `prov:atLocation`, SHA-256 `spdx:checksum`, and
     DOI/arXiv provenance) and rolled up into
     `assets/library/realisations/index.json` so both the Bibliography gallery
     and the paper reader's **right-hand-side citation popup panel** display the
     `±2`-paragraph snippet alongside bibliography metadata, Lean declarations,
     and UML diagrams whenever a reader clicks `\cite{key}`.

4. **Layer 4 — Computational witness & precision QA**
   ([`witnessed-values`]({{ '/en/cat-harness/processes/skills/witnessed-values.html' | relative_url }}),
   [`compute-audit`]({{ '/en/cat-harness/processes/skills/compute-audit.html' | relative_url }})):
   - Every quoted numerical result binds declaratively via `:val[name]` or
     Liquid `{{ ... }}` to a committed witness JSON file (`val-registered`,
     `val-resolves`, `val-precision-bounded`, `val-units-consistent`).
   - Strict 2-step commit-SHA provenance (`commitSha == scriptCommitSha`),
     staleness checks, and precision-budget gates block hard-coded literal drift.

5. **Layer 5 — Independent blind semantic & adversarial QA**
   ([`Process_FormalizedPublicationAuthoring`]({{ '/en/cat-harness/processes/formalized-publication-authoring.html' | relative_url }}),
   [`proof-narrative-lean-equivalence`]({{ '/en/cat-harness/processes/skills/proof-narrative-lean-equivalence.html' | relative_url }}),
   [`devils-advocate-paper`]({{ '/en/cat-harness/processes/skills/devils-advocate-paper.html' | relative_url }}),
   [`proof-gap-audit`]({{ '/en/cat-harness/processes/skills/proof-gap-audit.html' | relative_url }})):
   - **Round-trip 1 (`RT1`, Lean → Prose):** an independent reviewer reads *only*
     `EvenIntegers.sum_of_evens` in `Parity.lean` (never seeing `sum-of-evens.md`
     or `sum-of-evens-proof.md`) and translates what it asserts and proves into
     mathematical English.
   - **Round-trip 2 (`RT2`, Prose → Formal spec):** a second independent reviewer
     reads *only* `sum-of-evens.md` and `sum-of-evens-proof.md` (never seeing
     `Parity.lean`) and writes down the required formal hypotheses, quantifiers,
     conclusion, and witness construction.
   - **Equivalence judge & adversarial challenge:** a third agent compares both
     blind translations against the originals (quantifier order, domain
     $\mathbb{Z}$ vs. $\mathbb{N}$, hypotheses, conclusion, and the $k + \ell$
     witness skeleton), runs `devils-advocate-paper` and `proof-gap-audit`, and
     records hash-pinned verdicts in `sum-of-evens.qa.json`.

6. **Layer 6 — Knowledge Graph, UML & translation QA**
   ([`graph-rendering`]({{ '/en/cat-harness/processes/skills/graph-rendering.html' | relative_url }}),
   [`uml-overview`]({{ '/en/cat-harness/processes/skills/uml-overview.html' | relative_url }}),
   [`bib-qa`]({{ '/en/cat-harness/processes/skills/bib-qa.html' | relative_url }}),
   [`lean-html-docs`]({{ '/en/cat-harness/processes/skills/lean-html-docs.html' | relative_url }}),
   [UML overview]({{ '/en/cat-harness/uml/overview/' | relative_url }})):
   - `kg:update`, `uml:overview`, and `content:graph:uml` keep the paper's
     Knowledge Graph and editorial-vs-formal block UML current.
   - `lean-kg-pages.ts` + `lean-api-uml.ts` consolidate per-package
     (`uml/api.mmd`, `uml/api.dot`, `uml/index.html`) and per-paper
     (`uml/papers/<paper>.{mmd,dot}`) Lean API UML diagrams, linked from the
     Lean KG viewer home page, `bibliography:page`, and the paper-reader RHS
     citation popup (`leanUmlHref` / `blockUmlHref` in `realisations/index.json`).
   - Translation round-trip and badge audits verify `QA`, `TR`, and `KG` status
     badges across all published locales.

![The compliant proposition and proof .ts + .md block pairs for prop:sum-of-evens and prf:sum-of-evens plus EvenIntegers/Parity.lean alongside folio-assistant-sci's green mechanical and blind narrative-Lean RT1/RT2 equivalence QA checklist]({{ '/folio-assistant-sci/assets/img/tutorial/04-block-triple-and-qa.png' | relative_url }})
*Figure 4 — The schema-compliant `proposition` (`sum-of-evens.{ts,md}`) + first-class `proof` (`sum-of-evens-proof.{ts,md}`) block pair and `EvenIntegers/Parity.lean` beside `folio-assistant-sci`'s green mechanical + blind narrative-↔-Lean (`RT1`/`RT2`) QA verdicts.*
