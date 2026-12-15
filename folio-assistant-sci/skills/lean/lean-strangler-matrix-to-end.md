---
name: lean-strangler-matrix-to-end
user_invocable: true
description: >
  Matrix to End: Structural statements about matrices are restated about endomorphisms, `Module.End R M`, so that they hold over any commutative ring and any module, with freeness assumed only where a trace or determinant needs it.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Matrix to End

> Skill id: `lean-strangler-matrix-to-end` · Sub-process `SubProcess_MatrixToEnd` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Structural statements about matrices are restated about endomorphisms, `Module.End R M`, so that they hold over any commutative ring and any module, with freeness assumed only where a trace or determinant needs it.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A statement is **structural**: it uses only the ring structure of matrices
(products, powers, trace cyclicity, determinant multiplicativity, conjugation,
intertwiners, commutants, idempotents, block decompositions). Those have an
`End` form that holds with no choice of basis.

## The aim is generality, not shorter proofs (owner, 2026-12-12)

An explicit-entry proof is often short and still the wrong statement, because
the entries silently assume things about the base ring and about freeness: that
the module is `Fin n → R`, that `R` is ℝ or ℂ or a field, that a basis exists.
The goal is a statement over a **commutative ring `R`** (and, categorically, over
the vacuum ring `End(𝟙)`) and a module `M`, with `Module.Free R M` and
`Module.Finite R M` assumed **only where the construction needs them**. A
rewrite is worthwhile even when the entry proof was one line. Do not measure it
by proof length.

## Mathlib API (names to confirm with `#check` on the pinned Mathlib)

- `Module.End R M`: a ring, so cyclicity, powers and idempotents are ring facts.
- `LinearMap.trace R M`: needs `[Module.Free R M] [Module.Finite R M]`; cyclic
  over a commutative ring. `LinearMap.det`: needs no freeness hypothesis
  (it is `1` off the free finite case), so state determinant lemmas without it.
- Bridges to the concrete statement: `Matrix.toLin'`, `Matrix.toLinAlgEquiv'`
  (a ring equivalence `Matrix n n R ≃ₐ[R] Module.End R (n → R)`),
  `LinearMap.toMatrix` with `LinearMap.trace_eq_matrix_trace` and
  `LinearMap.det_toMatrix`.
- Field-bound modules need `Module.Free` and `Module.Finite` in place of `Field`.

## Procedure per shard

1. Classify the module's statements: structural (End form exists) or coordinate
   (entry identities, `Fin.sum_univ_three`, `det_fin_three`).
2. Split: a basis-free `…End` module (stage T3, `[CommRing R] [Module R M]`
   plus freeness only where needed) and a thin concrete module that keeps the
   entry literals and proves its statements by applying the End lemma through
   the bridge. Keep declaration names (`export`) so importers do not move.
3. The stage ratchet counts any `Matrix` token, so a split lowers the stage of
   the structural lemmas only if the End half lands in a new or already tracked
   T3 module; the concrete half stays T4.
4. Run the ratchet diff in the background; open one PR per shard; no baseline
   raise.

## What stays concrete

Coordinate-entry identities and printed matrices (a cited transcription), and
anything about positivity or hermiticity that needs an inner product. These
stay `Matrix` at T4 and are named, not forced.

## How progress is counted

Two numbers, each with its command and commit: the stage ratchet count (T4
modules), and the **Matrix inventory by module group** (modules using a
`Matrix` token or `![` literal, and occurrences, from the stage audit's own
comment-stripped scan). Entry-literal rows inflate occurrences, so quote modules
first. The repository records the inventory beside its strangler registry.

## Worked example

To be supplied by the shard thread that does the first split (a three-module
family of concrete 3×3 weight-space traces is the first candidate); this skill
records the example once it exists with the PR link. Until then no worked
example is claimed.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
