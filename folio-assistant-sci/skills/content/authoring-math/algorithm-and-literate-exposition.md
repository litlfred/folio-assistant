---
name: algorithm-and-literate-exposition
description: >-
  Structures mathematical algorithms, exact-arithmetic probes, and multi-module
  constructions using Knuth's invariant-annotated step format, psychological
  exposition order, and real running test data (STAN-CS-88-1193 §10–12,
  §18–19, §38). Use when authoring `algorithm` blocks, documenting computational
  witness pipelines, or organizing multi-block formal constructions.
uses-methodology:
  - knuth-mathematical-writing
allowed-tools: Read Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Algorithm and literate exposition

Applies Donald E. Knuth's *Presenting algorithms* (`STAN-CS-88-1193` §10,
pp. 20–21), *Literate programming* (§11–§12, pp. 22–29), and *Illustrations and
running examples* (§18–§19, pp. 37–39; §38, p. 93) to mathematical algorithms
and multi-block formal expositions, while leaving behind 1980s `WEB`/Pascal
tooling (`knuth-mathematical-writing` §6).

## 1. Presenting an algorithm in mathematical prose (§10, pp. 20–21)

Raw programming-language syntax hides boundary conditions and termination
measures behind control-flow boilerplate. Format mathematical algorithms in
paper blocks using Knuth's invariant-bearing step convention:

1. **Header and Input/Output contract.** Name and capitalize the algorithm
   (`Algorithm A (Sylvester rank-2 compression).`), state exact input domains
   and preconditions (`Given a monic polynomial $P \in R[z]$ of degree $n \ge 1$
   with $P(0) \in R^\times$…`), and state the exact output postcondition.
2. **Bracketed step titles in English + math.** Label steps `A1`, `A2`, … and
   open every step with a bracketed imperative summary before its precision
   formula:
   - `**A1.** *[Initialize companion boundary.]* Set $u_0 \leftarrow 1$ and $k \leftarrow 0$.`
   - `**A2.** *[Advance recurrence.]* …`
3. **Explicit inductive assertions (loop invariants).** At every step that can
   be entered from more than one predecessor (loop headers, recursion boundaries),
   state the **inductive relation** linking the current variables so a reader
   can verify partial correctness locally without re-simulating the entire trace.
4. **Termination measure.** Name the nonnegative integer quantity or finite
   poset rank that decreases strictly across each backward jump.

## 2. Psychological order vs. compiler declaration order (§11–§12, pp. 22–29)

Lean 4 and TypeScript demand strict bottom-up declaration order (every helper
lemma and auxiliary carrier must appear above the theorem that calls it), whereas
a human reader understands a construction **top-down from the problem and main
structural map**.

- **Separate exposition order from `.lean` declaration order.** In a paper
  folio, order chapter sections and `.md` blocks in **psychological order** —
  motivating the target invariant first, introducing the primary definition and
  main theorem, and placing technical bookkeeping lemmas where their role in
  the proof is already clear — while letting the `.lean` module compile
  bottom-up and linking the two through `lean.ref` and `uses[]` without forward
  circularity (§38, p. 93).
- **Name chunks for what they accomplish mathematically**, never for syntactic
  plumbing (`lem:sylvester-boundary-defect-rank`, not `lem:helper-aux-2`).

## 3. Running real-data examples and honest diagrams (§18–§19, pp. 37–39; §38, p. 93)

- **One cumulative running example beats disconnected toy snippets (§20, p. 40;
  §38, p. 93).** When a chapter introduces successive transformations or
  algorithms, trace them on **the same concrete non-trivial instance** across
  sections (as Knuth traces one fixed 16-element dataset across every sorting
  algorithm, or a genuine paragraph rather than synthetic placeholder data in
  the line-breaking paper, §18 p. 38).
- **Keep diagrams compact, local, and dimensionally honest (§18–§19, pp. 37–39).**
  Avoid "spaghetti" full-system flowcharts (§18, p. 37); isolate the single
  state transition or commutative square being proved, place prose directly
  beside the figure or table it explains (§20, p. 40), and never encode scalar
  1D quantities via 2D/3D areas or volumes (§19, p. 39).
