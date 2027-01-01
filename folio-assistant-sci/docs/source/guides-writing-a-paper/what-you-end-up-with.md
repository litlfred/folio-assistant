At the end of this first-day workflow, your GitHub repository holds:

- **A schema-compliant paper knowledge graph** of 7 typed `.ts` + `.md` +
  `.jsonld` blocks (`intro-parity`, `def:even-integer`, `prop:sum-of-evens` +
  `prf:sum-of-evens`, `ex:six-plus-ten`, and `cor:double-sum-even` +
  `prf:double-sum-even`) with bidirectional `proofs[]` ↔ `of:` links,
  `defines[]` glossary slugs, `examples[]` ↔ `interprets:` bindings, and
  explicit `uses[]` dependencies
- **A Lake-managed Lean 4 formalization** (`folio/even-integers/lean/EvenIntegers/Parity.lean`
  declaring `EvenIntegers.IsEven`, `EvenIntegers.sum_of_evens`, and
  `EvenIntegers.self_add_even`) built from your proof sketches with **zero
  `sorry`s** and a clean `[propext, Quot.sound]` axiom footprint
- **Mechanical + blind round-trip (`RT1`/`RT2`) QA verdicts** confirming your
  narrative statements, dedicated `proof` blocks, and Lean 4 theorems establish
  the exact same claims
- **An automated GitHub Pages website and typeset LaTeX PDF** (with bold block
  headings and titles, collapsible proof drawers on the web, and `amsthm`
  `\begin{proof}...\end{proof}` environments in PDF) updated on every merged
  Pull Request
