---
name: lean-strangler-local-classical
user_invocable: true
description: >
  Local classical use: Proofs do not use the `classical` tactic, `open Classical`, `Classical.*` constants or `Exists.choose` when a decidability hypothesis or an explicit witness will do.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Local classical use

> Skill id: `lean-strangler-local-classical` · Sub-process `SubProcess_LocalClassical` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Proofs do not use the `classical` tactic, `open Classical`, `Classical.*` constants or `Exists.choose` when a decidability hypothesis or an explicit witness will do.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A declaration whose own term is classical.

## Technique

1. If the proof decides an equality or membership, take `[DecidableEq α]` or `[DecidablePred p]` as a hypothesis.
2. If a definition picks a witness, give it explicitly or search a finite set.
3. Use `Finset.cons_induction` instead of `classical` plus `Finset.induction_on`.
4. Write `exact absurd h (by omega)` rather than letting `omega` close a goal that is not arithmetic: that reaches `Classical.choice`.

## When it does not apply

Declarations classical by content (a statement about all ultrafilters); they keep a recorded exception.

## Guard

Ratchet: local-classical `--check`; lower the baseline with `--shrink` after a drop.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
