---
name: lean-strangler-base-ring
user_invocable: true
description: >
  Generic base ring: Algebraic-side Lean is stated over `[CommRing R]` (units where one divided), not over ℝ, ℂ or a field, unless an archimedean or order construct is genuinely used.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Generic base ring

> Skill id: `lean-strangler-base-ring` · Sub-process `SubProcess_BaseRing` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Algebraic-side Lean is stated over `[CommRing R]` (units where one divided), not over ℝ, ℂ or a field, unless an archimedean or order construct is genuinely used.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A declaration names ℝ, ℂ or `[Field K]` but uses only ring structure.

## Technique

1. Restate over `{R : Type*} [CommRing R]`; negative exponents become units; a field-only step becomes a named hypothesis discharged in a separate instantiation lemma.
2. Put any ℝ specialisation after the substrate-to-archimedean wall, in a separate file consuming the generic result by `(R := ℝ)`.
3. Pin universes by name where a structure carries a `Type*` field and is used in two binders.
4. A file whose types come from a stack already excepted as field-bound may be admitted only if its exception entry names that stack's bean.

## When it does not apply

Code that uses `Real.sqrt`, `Real.log`, `Real.cos`, an ordering `0 < q`, or `linarith`: it is archimedean by construction.

## Guard

Ratchet: base-ring audit `--check`; `[Field K]` counts as a crossing on the algebraic side.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
