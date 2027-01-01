---
name: lean-strangler-divided-powers
user_invocable: true
description: >
  Divided powers (no fractions): No factorial or rational constant is inverted until the archimedean layer: no `⅟n`, `Invertible n` or `Ring.inverse n` in a ring statement.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Divided powers (no fractions)

> Skill id: `lean-strangler-divided-powers` · Sub-process `SubProcess_DividedPowers` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** No factorial or rational constant is inverted until the archimedean layer: no `⅟n`, `Invertible n` or `Ring.inverse n` in a ring statement.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A ring-level statement divides by `n!` or carries a numeral inverse such as 1/2 or 3/8.

## Technique

1. Clear the denominator, or state it with a divided-power structure.
2. Follow the existing divided-power files of the folio rather than inventing a second convention.
3. Express exponentials and moment generating functions by their ODE or divided-power form over the ring; evaluate over ℚ or ℝ only in the final cut.

## When it does not apply

A statement that is intrinsically about ℚ or ℝ values (a comparison with measurement).

## Guard

Ratchet: divided-power survey `--check`. This supersedes the earlier habit of writing `Invertible 2` to avoid a field.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
