---
name: lean-strangler-transcendental-per-theorem
user_invocable: true
description: >
  Per-theorem transcendental strangler: Each module inside the boundary reduces to ONE archimedean statement; everything algebraic in it lives in Core over a commutative ring.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Per-theorem transcendental strangler

> Skill id: `lean-strangler-transcendental-per-theorem` · Sub-process `SubProcess_TranscendentalPerTheorem` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Each module inside the boundary reduces to ONE archimedean statement; everything algebraic in it lives in Core over a commutative ring.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A boundary module carries several statements, some of them algebraic, or it grew.

## Technique

1. Move the algebraic lemmas to Core over `[CommRing R]`, keeping their names with `export`.
2. Re-prove convenience proofs algebraically.
3. Keep one marker per module, `Archimedean step: T1|T2|T3 <decl>`.
4. A bridge-leak means a non-bridge module imports the bridges directory: fix the import, not the marker.
5. A grown module may be split one archimedean statement per module as a linear chain under `<File>/`, names unchanged, defs, private and classical items and the algebra staying in the main file; check the duplicate-name audit and the ratchet diff first.

## When it does not apply

A statement that is genuinely two archimedean steps: split it, do not hide the second behind the first marker.

## Guard

Ratchet: per-theorem audit `--check`; modules that GREW are blocked, a split that adds module count is a designed admit.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
