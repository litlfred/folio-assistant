---
name: lean-strangler-coev-routing
user_invocable: true
description: >
  Coev routing: Non-constructive content inside the boundary goes through a rate, a resolution, a located cut or one named conjecture class, never an ad hoc choice.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Coev routing

> Skill id: `lean-strangler-coev-routing` · Sub-process `SubProcess_CoevRouting` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Non-constructive content inside the boundary goes through a rate, a resolution, a located cut or one named conjecture class, never an ad hoc choice.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A boundary proof uses a non-constructive step (choice, limit existence) that is not yet routed.

## Technique

1. Identify the non-constructive step.
2. Route it through a `Located` / `WithinResolution` / `AdicCut` statement or the single named conjecture class.
3. If two results cannot share one foundation, record it as an owner question; do not add a second axiom.

## When it does not apply

A step that has a constructive algebraic proof: prove it instead.

## Guard

Ratchet: routing audit `--check`; the shared axiom is introduced beside the old proofs and results move onto it one at a time.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
