---
name: lean-strangler-pre-transcription
user_invocable: true
description: >
  Pre-transcription stages T0 to T5: Lean modules sit in functor-boundary stages (Bruguières–Bressler): the fewer the structures assumed, the lower the stage, and a tracked module never regresses to a higher one.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Pre-transcription stages T0 to T5

> Skill id: `lean-strangler-pre-transcription` · Sub-process `SubProcess_PreTranscription` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Lean modules sit in functor-boundary stages (Bruguières–Bressler): the fewer the structures assumed, the lower the stage, and a tracked module never regresses to a higher one.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A module is new or edited under a stage-tracked directory, or an existing module could be uplifted to a lower stage.

## Technique

1. T0: no rings, linearity, modules or matrices. T1: ring-free `Setoid` / `Quotient` / observable quotients. T2: `[CommRing R]`, `[Preadditive D] [Linear R D]`, `[Ring E] [Algebra R E]`, with no `Module`, `LinearMap`, `ModuleCat`, `TensorProduct`, `Matrix` or `[Field]`. T3: `Module` / `ModuleCat`. T4: `Matrix` and `[Field]`. T5: archimedean (ℝ, ℂ, analysis).
2. Uplift new material to the lowest stage that states it; keep `ModuleCat` in T3 and `Matrix` / `[Field]` in post-transcription modules.
3. After an uplift lock the gain in with the audit's `--shrink`.
4. A cited transcription of a printed matrix may be admitted at T4 with a recorded exception.

## When it does not apply

A module whose content is a concrete coordinate computation; see `lean-strangler-matrix-to-end` for the Matrix case.

## Guard

Ratchet: pre-transcription audit `--check`; hard stage ceilings for T0 to T2, GREW check for tracked modules.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
