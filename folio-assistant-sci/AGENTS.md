# AGENTS.md — folio-assistant-sci

What this layer *is* is [`README.md`](README.md). What it mostly needs from an
agent is that things are put in the right place.

## Source material, not authored content

What lives here is what a folio **reads** in order to formalise mathematics —
not mathematics this repository writes. A proof, a definition or a chapter
belongs in a folio, which is a separate repository. If you are about to author
a mathematical claim here, you are in the wrong place.

## Methodologies are adopted, not authored

`methodologies/` holds external methods for formalising mathematics in Lean,
each rendered from a paper in `library/` and citing it as `evidence`. The
discipline is `methodology-adoption`: render the method, not the paper's tools;
state what the paper measured and did not; state what this platform refuses.
A paper's empirical results are the paper's findings and are reported as such,
never restated as mathematics.

## The placement rule

> **A repository named for one catalogue is not a place to keep things that
> belong to another.**

`milnorlink`, for example, is **not a WHO IRIS item** — no handle, no DSpace
UUID, no collection path — so it is not in `who-iris`, where the next agent
looking for the WHO corpus would find a mathematics paper with no way to tell
why.

So when you add a source, ask which catalogue it belongs to **before** asking
which directory is convenient. If the answer is "none of them", that is a
reason to say so, not a reason to file it under the nearest one.

---

*A declared asset of this instance ([`folio-assistant-sci.json`](folio-assistant-sci.json), role
`agent-instructions`).*

## The skills this layer publishes

<!-- skills:index:begin -->

_103 skills in 7 directories, generated from each skill's front matter. `bun run cat readme:sync` rewrites this list and `readme:sync:check` fails when it is stale. Skills this repository inherits are listed by the repositories that publish them._

**`skills/content/authoring-math/`** (27)

| Skill | What it is for |
|---|---|
| [`algorithm-and-literate-exposition`](skills/content/authoring-math/algorithm-and-literate-exposition.md) | Structures mathematical algorithms, exact-arithmetic probes, and multi-module constructions using Knuth's invariant-annotated step format, psychological exposition order, and real running test data… |
| [`claim-status-discipline`](skills/content/authoring-math/claim-status-discipline.md) | Before a durable artifact calls something open, refuted, decomposed or established, check that the corpus supports that status. |
| [`conjecture-propagation`](skills/content/authoring-math/conjecture-propagation.md) | How conjectures propagate through a paper folio's block graph and its Lean: a claim downstream of a conjecture is a conjecture unless it is a conditional-class result; when that exception holds;… |
| [`critical-distance`](skills/content/authoring-math/critical-distance.md) | Standing red-team permission for a research folio: challenge its claims on the merits, say plainly when something looks fitted or numerological, give unsoftened outside-view forecasts, and do it in… |
| [`exact-arithmetic`](skills/content/authoring-math/exact-arithmetic.md) | Compute that feeds a mathematical claim carries exact or arbitrary-precision values end to end: never float64 arithmetic or float aggregation, a float64 input poisons the result, a float agreement… |
| [`fitting-discipline`](skills/content/authoring-math/fitting-discipline.md) | For a folio that builds a mathematical model and compares it with measurement: everything is a model object unless it is being compared, nothing is fitted beyond the folio's declared calibration,… |
| [`formal-accuracy`](skills/content/authoring-math/formal-accuracy.md) | The accuracy checks a content type with a formal-proof layer adds to the harness's scientific-accuracy review: the consequence-versus-axiom audit, formal cross-references, and validation across the… |
| [`formal-layer-editing`](skills/content/authoring-math/formal-layer-editing.md) | The formal-layer half of the harness's editor: the heavy-proof discipline, the routing rows for formal requests, the proof-block workflow and the pre-merge formal audits, for a paper folio with a… |
| [`formalize-first`](skills/content/authoring-math/formalize-first.md) | Start a new derivation with its Lean structure, not with a fitting script or prose, and before any wide or expensive numerical search find the invariant that prunes the hypothesis class first. |
| [`knuth-mathematical-writing-standard`](skills/content/authoring-math/knuth-mathematical-writing-standard.md) | Audits and edits mathematical prose, definitions, theorem statements, and displays against the Knuth–Larrabee–Roberts mathematical writing standard (STAN-CS-88-1193). |
| [`lamport-structured-proof-authoring`](skills/content/authoring-math/lamport-structured-proof-authoring.md) | Decomposes and audits non-trivial mathematical proofs using Herb Wilf's architecture-before-verification split and Leslie Lamport's hierarchical statement–reason proof trees (STAN-CS-88-1193 §27–29,… |
| [`language-trap-agent-audit`](skills/content/authoring-math/language-trap-agent-audit.md) | Thorough per-block agentic audit of the ten language-trap categories — full-context judgement over every prose-bearing content block, agent reviewer entries in the QA sidecar, small fixes applied… |
| [`latex-authoring`](skills/content/authoring-math/latex-authoring.md) | Get a paper folio through LaTeX to a PDF, and keep the TeX a folio's own rather than the platform's. |
| [`lean-discipline`](skills/content/authoring-math/lean-discipline.md) | The honesty rules for any Lean a folio writes, in chat as well as in PRs: an axiom or conditional class is not a proof, sorry-free by default with every sorry cited, no trivial-True or tautological… |
| [`lean-formalization`](skills/content/authoring-math/lean-formalization.md) | Take a block whose assertion is a formal mathematical claim and give it a `.lean` sibling that Lean 4 accepts. |
| [`lean-toolchain-contract`](skills/content/authoring-math/lean-toolchain-contract.md) | The contract the `lean-toolchain` role is held to: what a Lean toolchain must answer when a paper folio's formal half is built, and what it must not be asked. |
| [`lp-sdp-duals`](skills/content/authoring-math/lp-sdp-duals.md) | Every LP or SDP a folio's compute solves records the dual as well as the primal in its witness: shadow prices, the active set, both objectives and the duality gap. |
| [`math-md-authoring`](skills/content/authoring-math/math-md-authoring.md) | The math half of the harness's md-authoring: display and inline math, KaTeX limits, math in titles and table cells, and what the LaTeX pipeline does with tables, for a paper folio's .md blocks. |
| [`math-readability-editing`](skills/content/authoring-math/math-readability-editing.md) | The math half of the harness's readability-editing: math-specific style checks, the blueprint and formal-proof index cross-checks, and the mandatory TeX snippet validation after editing a paper… |
| [`mathematical-illustration`](skills/content/authoring-math/mathematical-illustration.md) | Decide where a mathematics paper needs a figure, then build that figure from the paper's own exact algebra: placement rules of thumb, exact-arithmetic generation with a witness, illustrative… |
| [`mathematical-refereeing-audit`](skills/content/authoring-math/mathematical-refereeing-audit.md) | Executes a cooperative adversarial refereeing and exposition QA audit over mathematical chapters or blocks using Knuth's refereeing checklist, Pólya's facile-generalization filter,… |
| [`milnor-exposition-standard`](skills/content/authoring-math/milnor-exposition-standard.md) | The eight hallmarks of mathematical exposition, scored 0-2 with sixteen the only passing total, derived from John Milnor's "Link Groups" (1954). |
| [`misstatement-audit-folio-assistant-sci`](skills/content/authoring-math/misstatement-audit-folio-assistant-sci.md) | The mathematics and physics overlay of core's `misstatement-audit`: which authority answers each kind of factual assertion in a paper folio (knot and link names, braid closures, invariants, integer… |
| [`notation-and-subscript-economy`](skills/content/authoring-math/notation-and-subscript-economy.md) | Refactors mathematical notation to eliminate premature set indexing, double subscripts, subscripted superscripts, index-domain drift, and stacked inline fractions following the… |
| [`paper-chapter-complexity`](skills/content/authoring-math/paper-chapter-complexity.md) | The paper-folio half of the harness's chapter-complexity-review and block-density skills: the mathematical block-kind classifier for logical vs. |
| [`paper-voice-audit`](skills/content/authoring-math/paper-voice-audit.md) | The paper-folio half of the harness's one-voice-audit, one-voice-integration-watcher, and one-voice-style-guide: scholarly voice across proof bodies, pdflatex Unicode crash remediation, mathematical… |
| [`proof-verification`](skills/content/authoring-math/proof-verification.md) | Decide, and record, whether a block's formal claim is actually verified — separately from whether it builds. |

**`skills/content/folio-paper-adapter/`** (56)

| Skill | What it is for |
|---|---|
| [`build-docs`](skills/content/folio-paper-adapter/build-docs.md) | Builds the Lean HTML documentation (doc-gen4) locally in the workspace, for any paper folio's Lean package. |
| [`build-pdf`](skills/content/folio-paper-adapter/build-pdf.md) | Builds a paper folio's PDF locally in the workspace — the monolithic PDF plus split per-chapter PDFs. |
| [`category-theory`](skills/content/folio-paper-adapter/category-theory.md) | Category Theory formalization skill — handles diagram chasing, universal properties, functorial translation, and whiskering in Lean 4. |
| [`chapter-analysis`](skills/content/folio-paper-adapter/chapter-analysis.md) | Thorough analysis and Lean 4 formalization of a single manuscript chapter. |
| [`cited-result-escalation`](skills/content/folio-paper-adapter/cited-result-escalation.md) | When a paper folio cites a specific result from a library source, take that result further than ingestion did: resolve it to its claim node, state it in Lean as a named hypothesis linked to the… |
| [`compute-audit`](skills/content/folio-paper-adapter/compute-audit.md) | Audit compute scripts for a catalogue of correctness and performance antipatterns. |
| [`compute-author`](skills/content/folio-paper-adapter/compute-author.md) | Pre-work briefing + durable patterns for anyone writing or modifying compute scripts (or the native crates they call). |
| [`compute-integration-watcher`](skills/content/folio-paper-adapter/compute-integration-watcher.md) | Cross-layer wiring auditor — watches for newly-landed formal/analytic improvements (proofs, propositions, lemmas, axiom→theorem upgrades, witness data) on the default branch AND on open PRs, and… |
| [`content-block-review`](skills/content/folio-paper-adapter/content-block-review.md) | Reviews existing content blocks for adherence to all requirements — structural integrity, Lean proof rules, cross-reference consistency, status accuracy, and naming conventions. |
| [`content-validation`](skills/content/folio-paper-adapter/content-validation.md) | Content Validation Skill |
| [`critical-path-analysis`](skills/content/folio-paper-adapter/critical-path-analysis.md) | Analyse the critical path of the paper's argument chain, audit statement and proof contexts (e.g. |
| [`definition-clarity-audit`](skills/content/folio-paper-adapter/definition-clarity-audit.md) | Definition / statement clarity + concision audit. |
| [`detangler-integration-watcher`](skills/content/folio-paper-adapter/detangler-integration-watcher.md) | Structural-QA integration watcher — watches the default branch + open active PRs + newly-opened PRs for organisational changes (paper / chapter manifest edits, new blocks, edited `uses[]` / `kind` /… |
| [`devils-advocate-paper`](skills/content/folio-paper-adapter/devils-advocate-paper.md) | What the harness's devils-advocate-watcher means for a paper folio: its claim-bearing kinds and formal tree, the Lean vacuity shapes the Formalist lens looks for, and the paper watchers the… |
| [`ffi-roundtrip-audit`](skills/content/folio-paper-adapter/ffi-roundtrip-audit.md) | Audit compute scripts for script ↔ native ping-pong patterns — loops that cross the FFI / subprocess boundary per iteration, instead of one boundary crossing for the whole pipeline. |
| [`formalise-literature-result`](skills/content/folio-paper-adapter/formalise-literature-result.md) | Formalise ONE result of a published paper as research, not as a stub: ingest the paper, extract its results as KG nodes, formalise only what the author asks for or a folio conjecture needs, reuse an… |
| [`formalizer`](skills/content/folio-paper-adapter/formalizer.md) | Lean 4 Formalizer — translates the logical skeleton of narrative mathematical proofs into Lean 4 tactic blocks. |
| [`groebner-basis`](skills/content/folio-paper-adapter/groebner-basis.md) | Compute Gröbner bases and normal forms for (possibly non-commutative) algebraic structures using a CAS (e.g. |
| [`latex-build-cache`](skills/content/folio-paper-adapter/latex-build-cache.md) | LaTeX build performance. |
| [`latex-compilation`](skills/content/folio-paper-adapter/latex-compilation.md) | Compile LaTeX source documents into PDF using latexmk and pdflatex, with safe shell-escape isolation across trusted and untrusted environments. |
| [`latex-validation`](skills/content/folio-paper-adapter/latex-validation.md) | LaTeX Validation Skill |
| [`lean-build-fix`](skills/content/folio-paper-adapter/lean-build-fix.md) | Iteratively fix Lean build errors and linter warnings until the build passes cleanly. |
| [`lean-cache-restore`](skills/content/folio-paper-adapter/lean-cache-restore.md) | The Lean build loop — restore a warm cache before working, and contribute your build back when done. |
| [`lean-completeness-audit`](skills/content/folio-paper-adapter/lean-completeness-audit.md) | Audit Lean formalization completeness across all papers: verify Lake project setup, check import coverage, identify missing .lean files for content blocks that require them, report formalization… |
| [`lean-content-test`](skills/content/folio-paper-adapter/lean-content-test.md) | The paper-folio half of the harness's content-test: run Lean proof verification and LaTeX compilation, dispatch the repo's Lean CI, and check how much of the corpus a Lake build reaches before… |
| [`lean-environment-setup`](skills/content/folio-paper-adapter/lean-environment-setup.md) | Sets up and troubleshoots the Lean 4 environment for Claude Code sessions. |
| [`lean-formal-graph`](skills/content/folio-paper-adapter/lean-formal-graph.md) | Build and query the FORMAL dependency graph — what a proof actually invokes, derived from `lean.ref`. |
| [`lean-generation`](skills/content/folio-paper-adapter/lean-generation.md) | Extract theorem-like objects from LaTeX source and generate corresponding Lean 4 stub files with `sorry` placeholders. |
| [`lean-mathlibext-curator`](skills/content/folio-paper-adapter/lean-mathlibext-curator.md) | Curate `<Paper>/MathlibExt.lean` — the staging area for upstream- candidate lemmas (List/sort plumbing, Foldl/foldr at Monoid level, Real-function bridges). |
| [`lean-proof-review`](skills/content/folio-paper-adapter/lean-proof-review.md) | Review Lean 4 proofs for correctness, style, and completeness. |
| [`lean-proof-vacuity-audit`](skills/content/folio-paper-adapter/lean-proof-vacuity-audit.md) | Detect and fix Lean "vacuous proof" anti-patterns — declarations that type-check, are sorry-free and axiom-clean, and whose statement matches the .md, yet carry NO mathematical content (they assume… |
| [`lean-substantive-pass`](skills/content/folio-paper-adapter/lean-substantive-pass.md) | Convert abstract `holds : Prop` / `claim : Prop` placeholder Lean stubs into typed sub-claim contexts with manuscript-semantic field names. |
| [`lean-witness-audit`](skills/content/folio-paper-adapter/lean-witness-audit.md) | Audit computation scripts (typically Python) that produce witness statements for Lean formalization. |
| [`math-render-check`](skills/content/folio-paper-adapter/math-render-check.md) | The math half of the harness's markdown-render-check: grep checks for display math, KaTeX and LaTeX patterns that GitHub's renderer breaks, and the fix recipe for multi-line display equations. |
| [`paper-glossary-build`](skills/content/folio-paper-adapter/paper-glossary-build.md) | The paper half of core's glossary-build: the typeset glossary chapter, the defined-term markers in `.tex`, and the formal synonyms module a paper with a Lean pipeline regenerates from `glossary.json`. |
| [`paper-importer`](skills/content/folio-paper-adapter/paper-importer.md) | Import external papers from PDF, LaTeX, or arXiv into the content object system. |
| [`proof-conciseness`](skills/content/folio-paper-adapter/proof-conciseness.md) | Tighten narrative (human-readable) proofs without changing mathematical content. |
| [`proof-editor`](skills/content/folio-paper-adapter/proof-editor.md) | Coordinator skill for proof review and repair. |
| [`proof-exposition-review`](skills/content/folio-paper-adapter/proof-exposition-review.md) | Paper-wide retrospective review of a single proof block. |
| [`proof-gap-audit`](skills/content/folio-paper-adapter/proof-gap-audit.md) | Audit individual proofs and the network of proofs for gaps. |
| [`proof-integration-watcher`](skills/content/folio-paper-adapter/proof-integration-watcher.md) | Proof-QA integration watcher — watches origin/main + open active PRs + newly-opened PRs for narrative-proof (`.md`) or Lean-proof (`.lean`) changes, runs the proof QA skill suite on every detected… |
| [`proof-narrative-lean-equivalence`](skills/content/folio-paper-adapter/proof-narrative-lean-equivalence.md) | For each content block with both a narrative proof (.md) and a Lean sibling (.lean), verify the two prove the same thing. |
| [`proof-simplifier`](skills/content/folio-paper-adapter/proof-simplifier.md) | Analyse small clusters (2–4) of connected proofs to find simplifications: shared lemmas, redundant constructions, factored abstractions, or shorter proof paths through the dependency graph. |
| [`proof-status-tracking`](skills/content/folio-paper-adapter/proof-status-tracking.md) | Maintain the proof-objects.json manifest tracking formalization status, review records, and LaTeX-to-Lean linkages. |
| [`proof-triage`](skills/content/folio-paper-adapter/proof-triage.md) | Systematically triages and resolves `sorry` stubs across the Lean codebase. |
| [`proposition-consolidation-audit`](skills/content/folio-paper-adapter/proposition-consolidation-audit.md) | Scan a chapter (or the whole paper) for propositions/theorems/lemmas that overlap structurally — same boxed equation under different parametrisations, near-identical proof skeletons, explicit… |
| [`q-usage-watcher`](skills/content/folio-paper-adapter/q-usage-watcher.md) | q-usage integration watcher — detects how each content block treats the substrate parameter $q$ (symbolic / generic-R / real-positive / q > 1 / \|q\| > 1 / unit-circle / root-of-unity / fixed q_0 /… |
| [`remark-audit`](skills/content/folio-paper-adapter/remark-audit.md) | Audit remarks for provable content. |
| [`rendering-auditor`](skills/content/folio-paper-adapter/rendering-auditor.md) | Multi-pass rendering auditor for content blocks. |
| [`rendering-fixes`](skills/content/folio-paper-adapter/rendering-fixes.md) | Quick-fix reference for common rendering errors found by the rendering-auditor. |
| [`semantic-review-scoping`](skills/content/folio-paper-adapter/semantic-review-scoping.md) | Decide what to review FIRST. |
| [`simulator-math-audit`](skills/content/folio-paper-adapter/simulator-math-audit.md) | Audit simulator content objects against the formal mathematics they visualise — formulas and physical constants must be derived from the paper's canonical sources, never hardcoded in the… |
| [`simulator`](skills/content/folio-paper-adapter/simulator.md) | Simulator Skill |
| [`uses-formal-comparison`](skills/content/folio-paper-adapter/uses-formal-comparison.md) | How a paper folio's formal dependency graph (from Lean) relates to the editorial `uses[]` relation the harness's uses-editorial-review audits: why they diverge, why `uses[]` is never populated from… |
| [`verify-local-substrate`](skills/content/folio-paper-adapter/verify-local-substrate.md) | Verify that every result block of a designated class traces back to a designated anchor definition through the uses[] dependency graph. |
| [`witnessed-values`](skills/content/folio-paper-adapter/witnessed-values.md) | Witnessed Values Skill |

**`skills/content/hypothesis-generation/`** (1)

| Skill | What it is for |
|---|---|
| [`hypothesis-generation`](skills/content/hypothesis-generation/hypothesis-generation.md) | Formulate evidence-bounded scientific questions, candidate hypotheses, rival explanations, causal or associational claims, discriminating predictions, measurements, and preregistration-ready… |

**`skills/content/scientific-critical-thinking/`** (1)

| Skill | What it is for |
|---|---|
| [`scientific-critical-thinking`](skills/content/scientific-critical-thinking/scientific-critical-thinking.md) | Evaluate scientific claims and evidence quality. |

**`skills/content/scientific-visualization/`** (1)

| Skill | What it is for |
|---|---|
| [`scientific-visualization`](skills/content/scientific-visualization/scientific-visualization.md) | Create and audit truthful, accessible, publication-ready scientific figures with Matplotlib, Seaborn, or Plotly. |

**`skills/data/`** (3)

| Skill | What it is for |
|---|---|
| [`model-estimates-with-error`](skills/data/model-estimates-with-error.md) | Set a value a model computes beside a measured value, with error: record the observation with its standard uncertainty and provenance, propagate the inputs' uncertainty into the estimate, compare,… |
| [`reference-dataset-ingestion`](skills/data/reference-dataset-ingestion.md) | Ingest a published REFERENCE dataset — a constants table such as CODATA, AME or PDG — into a library entry whose values are addressable in prose as {{ <instance>.library.<entry>.<slug> }}, with… |
| [`remote-data-access`](skills/data/remote-data-access.md) | Fetch data from a remote authority and bring it into the knowledge graph as a checked record: record where it came from, by what route and when, take a hash, check the terms, declare the source… |

**`skills/lean/`** (14)

| Skill | What it is for |
|---|---|
| [`lean-formal-edges`](skills/lean/lean-formal-edges.md) | Extract ELABORATED formal dependencies between a folio's lean.ref declarations — the trustworthy replacement for the lexical `--scan` cache. |
| [`lean-html-docs`](skills/lean/lean-html-docs.md) | Build a folio's Lean render (the Lean knowledge-graph viewer made from doc-gen4's declaration data for its Lake packages), keep it on the folio's branch-mounted Lean store, and publish it under the… |
| [`lean-library-ingestion`](skills/lean/lean-library-ingestion.md) | Ingest a Lean 4 library (a mathlib top-level library, or any Lake package) as the knowledge graph it already is, and linearise it into a textbook paper under folio/: one paper per library, chapters… |
| [`lean-strangler-axiom-strata`](skills/lean/lean-strangler-axiom-strata.md) | Axiom strata (constructive stratification): Every declaration is placed in a stratum by the axioms its own term and its dependencies reach (constructive, choice only in proofs, Zorn, noncomputable… |
| [`lean-strangler-base-ring`](skills/lean/lean-strangler-base-ring.md) | Generic base ring: Algebraic-side Lean is stated over `[CommRing R]` (units where one divided), not over ℝ, ℂ or a field, unless an archimedean or order construct is genuinely used. |
| [`lean-strangler-coev-routing`](skills/lean/lean-strangler-coev-routing.md) | Coev routing: Non-constructive content inside the boundary goes through a rate, a resolution, a located cut or one named conjecture class, never an ad hoc choice. |
| [`lean-strangler-divided-powers`](skills/lean/lean-strangler-divided-powers.md) | Divided powers (no fractions): No factorial or rational constant is inverted until the archimedean layer: no `⅟n`, `Invertible n` or `Ring.inverse n` in a ring statement. |
| [`lean-strangler-local-classical`](skills/lean/lean-strangler-local-classical.md) | Local classical use: Proofs do not use the `classical` tactic, `open Classical`, `Classical.*` constants or `Exists.choose` when a decidability hypothesis or an explicit witness will do. |
| [`lean-strangler-matrix-to-end`](skills/lean/lean-strangler-matrix-to-end.md) | Matrix to End: Structural statements about matrices are restated about endomorphisms, `Module.End R M`, so that they hold over any commutative ring and any module, with freeness assumed only where a… |
| [`lean-strangler-namespace-hygiene`](skills/lean/lean-strangler-namespace-hygiene.md) | Mathlib-contrib namespace hygiene: Files in the Mathlib-contribution extension directory carry no folio namespace, so they can be lifted into Mathlib unchanged. |
| [`lean-strangler-pre-transcription`](skills/lean/lean-strangler-pre-transcription.md) | Pre-transcription stages T0 to T5: Lean modules sit in functor-boundary stages (Bruguières–Bressler): the fewer the structures assumed, the lower the stage, and a tracked module never regresses to a… |
| [`lean-strangler-transcendental-boundary`](skills/lean/lean-strangler-transcendental-boundary.md) | Transcendental boundary: Real and complex analysis (real powers, derivatives, integrals, limits, `Real.*`) appears only inside one boundary directory of the Lean package. |
| [`lean-strangler-transcendental-per-theorem`](skills/lean/lean-strangler-transcendental-per-theorem.md) | Per-theorem transcendental strangler: Each module inside the boundary reduces to ONE archimedean statement; everything algebraic in it lives in Core over a commutative ring. |
| [`lean-strangler`](skills/lean/lean-strangler.md) | The Lean strangler process: how a Lean folio moves its backlog across the lines that only drain (analysis, choice, fields, matrices, fractions, stage boundaries). |

<!-- skills:index:end -->
