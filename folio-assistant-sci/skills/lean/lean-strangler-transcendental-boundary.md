---
name: lean-strangler-transcendental-boundary
user_invocable: true
description: >
  Transcendental boundary: Real and complex analysis (real powers, derivatives, integrals, limits, `Real.*`) appears only inside one boundary directory of the Lean package.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Transcendental boundary

> Skill id: `lean-strangler-transcendental-boundary` · Sub-process `SubProcess_TranscendentalBoundary` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Real and complex analysis (real powers, derivatives, integrals, limits, `Real.*`) appears only inside one boundary directory of the Lean package.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

A module outside the boundary uses an analytic construct, or a new file is added whose algebraic statement needlessly carries ℝ or ℂ.

## Technique

1. Move the analytic part to the boundary at the SAME relative path.
2. Keep the algebraic statement outside, over a generic commutative ring, or as a ring symbol with its cut stated at the boundary.
3. Repoint the importers, content-block siblings included.
4. Widen the detector LAST: audit patterns miss lemma names such as `rpow_*`, `deriv_*` and `x ^ (r : ℝ)`, and a widened detector adds crossings the baseline must admit by a designed-admit line.

## When it does not apply

Analysis that is the content of the result (a convergence theorem, a saddle point): it belongs in the boundary, not outside it.

## Guard

Ratchet: boundary audit `--check`, drain-only baseline, strict.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
