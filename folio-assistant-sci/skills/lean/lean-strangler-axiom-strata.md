---
name: lean-strangler-axiom-strata
user_invocable: true
description: >
  Axiom strata (constructive stratification): Every declaration is placed in a stratum by the axioms its own term and its dependencies reach (constructive, choice only in proofs, Zorn, noncomputable data, project axioms), and each stratum count only falls.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Axiom strata (constructive stratification)

> Skill id: `lean-strangler-axiom-strata` · Sub-process `SubProcess_AxiomStrata` of
> `Process_LeanStrangler`, which is a specialisation of
> `Process_CodeStrangulation` (skill `code-strangulation`).

**The line.** Every declaration is placed in a stratum by the axioms its own term and its dependencies reach (constructive, choice only in proofs, Zorn, noncomputable data, project axioms), and each stratum count only falls.

## Input and output

Input: the target module or shard (a path and the ranking that chose it, from
`graph-detanglement`). Output: a change set (one PR) that lowers this
strangler's count and raises no other ratchet, with the ratchet diff result and
the before and after counts in the PR body.

## When it applies

Isolating choice, Zorn, excluded middle or noncomputable definitions on the algebraic side; removing project axioms.

## Technique

1. Run the census scanner over the cache-restored tree and commit its output with the measuring command and commit.
2. Order the epics by stratum; per epic move declarations to the lower stratum (proof-only choice to decidability, Zorn out of the algebraic side, project axiom to a named hypothesis class).
3. A shared non-constructive part is one named axiom or class, with every other result derived from it.
4. Re-run the census after merges; counts from an older commit are history, not a baseline.

## When it does not apply

Declarations that are non-constructive by content; they stay in their stratum and are named.

## Guard

Ratchet: the census `check` against its committed baseline.

## Choosing the shard (input step)

Rank the candidate modules with the `graph-detanglement` skill before moving
any: downstream count (transitive importers), cut points, and import cycles;
break a cycle by pruning an edge, merging the modules or factoring the shared
part, never by reordering. For Lean the import graph comes from the build's
import data or `lean-formal-graph` / `lean-formal-edges`; the formal graph
(what a proof invokes) differs from the editorial `uses` graph.

## Related

`lean-strangler`, `code-strangulation`, `graph-detanglement`, `strangler-guard` (the folio's own preflight).
