---
name: lean-strangler-namespace-hygiene
user_invocable: true
description: >
  Mathlib-contrib namespace hygiene: Files in the Mathlib-contribution extension directory carry no folio namespace, so they can be lifted into Mathlib unchanged.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Mathlib-contrib namespace hygiene

> Skill id: `lean-strangler-namespace-hygiene` · Sub-process `SubProcess_NamespaceHygiene` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Files in the Mathlib-contribution extension directory carry no folio namespace, so they can be lifted into Mathlib unchanged.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A file in that directory declares names under the folio root namespace.

## Technique

1. Use the namespace Mathlib would use.
2. If the content is folio-specific, move the file out of the extension directory instead of renaming it.

## When it does not apply

Genuinely folio-specific definitions.

## Guard

Ratchet: namespace audit `--check`, strict.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
