A compiling `.lean` file alone only proves that *some* formal theorem holds —
it does not yet guarantee that the formal statement and proof skeleton match
your English claim and proof block! In `folio-assistant-sci`, validation runs
**two complementary layers** on every formal result (modeled in
[`Process_FormalizedPublicationAuthoring`]({{ '/en/cat-harness/processes/formalized-publication-authoring.html' | relative_url }})):

1. **Mechanical checks (deterministic programs, run on every edit):**
   - **Schema, proof-link & cross-reference integrity:** every `.ts` manifest
     passes Zod validation with zero unknown keys, `prop:sum-of-evens` links bidirectionally to its narrative proof block (`proofs: ["prf:sum-of-evens"]` ↔ `of: "prop:sum-of-evens"`, `provable-narrative-proof` clean), every `uses[]`, `defines[]`, `examples[]`, `interprets:`, and `[Definition 1](#def:even-integer)` link resolves, every `<stem>.jsonld` knowledge-graph node is current, and every package-qualified `lean.ref` (`"even-integers:EvenIntegers.sum_of_evens"`) resolves into `folio/even-integers/lean/`.
   - **Zero `sorry` & clean `#print axioms` audit:** the Lean 4 kernel confirms
     `0 sorry` and prints the exact axiom footprint:
     ```text
     'EvenIntegers.sum_of_evens' depends on axioms: [propext, Quot.sound]
     ```
     (no `sorryAx` and no undeclared custom `axiom`).
   - **Lean vacuity guard:** [QA checkers]({{ '/en/cat-harness/qa-checkers/' | relative_url }})
     ([`lean-proof-vacuity-audit`]({{ '/en/cat-harness/processes/skills/lean-proof-vacuity-audit.html' | relative_url }}))
     reject theorems that conclude `True`, assume their own conclusion, or carry
     contradictory hypotheses.
   - **Math rendering check:** KaTeX and LaTeX math envelopes parse cleanly with
     balanced delimiters.
2. **Blind two-way semantic equivalence (`RT1` / `RT2`, [`proof-narrative-lean-equivalence`]({{ '/en/cat-harness/processes/skills/proof-narrative-lean-equivalence.html' | relative_url }})):**
   - **Round-trip 1 (`Lean → Prose`):** an independent reviewer agent reads
     *only* `EvenIntegers.sum_of_evens` in `Parity.lean` (never seeing
     `sum-of-evens.md` or `sum-of-evens-proof.md`) and translates what it
     asserts and proves into mathematical English.
   - **Round-trip 2 (`Prose → Formal spec`):** a second independent agent reads
     *only* `sum-of-evens.md` and `sum-of-evens-proof.md` (never seeing
     `Parity.lean`) and writes down the formal hypotheses, quantifiers,
     conclusion, and witness construction required.
   - **Equivalence judge:** a third agent compares both blind translations
     against the originals — checking quantifier order, domain ($\mathbb{Z}$ vs.
     $\mathbb{N}$), hypotheses, conclusion, and your proof sketch's $k + \ell$
     witness skeleton — and records hash-pinned verdicts in
     `sum-of-evens.qa.json`.

![The compliant proposition and proof .ts + .md block pairs for prop:sum-of-evens and prf:sum-of-evens plus EvenIntegers/Parity.lean alongside folio-assistant-sci's green mechanical and blind narrative-Lean RT1/RT2 equivalence QA checklist]({{ '/folio-assistant-sci/assets/img/tutorial/04-block-triple-and-qa.png' | relative_url }})
*Figure 4 — The schema-compliant `proposition` (`sum-of-evens.{ts,md}`) + first-class `proof` (`sum-of-evens-proof.{ts,md}`) block pair and `EvenIntegers/Parity.lean` beside `folio-assistant-sci`'s green mechanical + blind narrative-↔-Lean (`RT1`/`RT2`) QA verdicts.*
