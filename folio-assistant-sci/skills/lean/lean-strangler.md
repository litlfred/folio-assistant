---
name: lean-strangler
user_invocable: true
description: >
  The Lean strangler process: how a Lean folio moves its backlog across the
  lines that only drain (analysis, choice, fields, matrices, fractions, stage
  boundaries). A specialisation of the general code-strangulation process in
  which every strangler is a sub-process with its own technique skill. Use when
  starting, ranking, working or closing any Lean strangler.
allowed-tools: Bash Read Edit Grep
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Lean strangler

> Skill id: `lean-strangler` · Process `Process_LeanStrangler`
> (`processes/content/lean-strangler.bpmn`) · Parent process
> `Process_CodeStrangulation` (cat-harness skill `code-strangulation`).

## Hierarchy

`Process_CodeStrangulation` → `Process_LeanStrangler` → one sub-process per
strangler below. A folio's milestones and epics are **instances**: each names
its strangler, ratchet, beans and PRs in the folio's registry (see
`code-strangulation`, "Recording an instance").

| Technique skill | Strangler | The line |
|---|---|---|
| [`lean-strangler-transcendental-boundary`](lean-strangler-transcendental-boundary.md) | Transcendental boundary | Real and complex analysis (real powers, derivatives, integrals, limits, `Real.*`) appears only inside one boundary directory of the Lean package. |
| [`lean-strangler-transcendental-per-theorem`](lean-strangler-transcendental-per-theorem.md) | Per-theorem transcendental strangler | Each module inside the boundary reduces to ONE archimedean statement; everything algebraic in it lives in Core over a commutative ring. |
| [`lean-strangler-coev-routing`](lean-strangler-coev-routing.md) | Coev routing | Non-constructive content inside the boundary goes through a rate, a resolution, a located cut or one named conjecture class, never an ad hoc choice. |
| [`lean-strangler-divided-powers`](lean-strangler-divided-powers.md) | Divided powers (no fractions) | No factorial or rational constant is inverted until the archimedean layer: no `⅟n`, `Invertible n` or `Ring.inverse n` in a ring statement. |
| [`lean-strangler-base-ring`](lean-strangler-base-ring.md) | Generic base ring | Algebraic-side Lean is stated over `[CommRing R]` (units where one divided), not over ℝ, ℂ or a field, unless an archimedean or order construct is genuinely used. |
| [`lean-strangler-namespace-hygiene`](lean-strangler-namespace-hygiene.md) | Mathlib-contrib namespace hygiene | Files in the Mathlib-contribution extension directory carry no folio namespace, so they can be lifted into Mathlib unchanged. |
| [`lean-strangler-pre-transcription`](lean-strangler-pre-transcription.md) | Pre-transcription stages T0 to T5 | Lean modules sit in functor-boundary stages (Bruguières–Bressler): the fewer the structures assumed, the lower the stage, and a tracked module never regresses to a higher one. |
| [`lean-strangler-matrix-to-end`](lean-strangler-matrix-to-end.md) | Matrix to End | Structural statements about matrices are restated about endomorphisms, `Module.End R M`, so that they hold over any commutative ring and any module, with freeness assumed only where a trace or determinant needs it. |
| [`lean-strangler-local-classical`](lean-strangler-local-classical.md) | Local classical use | Proofs do not use the `classical` tactic, `open Classical`, `Classical.*` constants or `Exists.choose` when a decidability hypothesis or an explicit witness will do. |
| [`lean-strangler-axiom-strata`](lean-strangler-axiom-strata.md) | Axiom strata (constructive stratification) | Every declaration is placed in a stratum by the axioms its own term and its dependencies reach (constructive, choice only in proofs, Zorn, noncomputable data, project axioms), and each stratum count only falls. |

## The loop (what the process draws)

1. **Census**: run every strict ratchet on main; a red row is a regrown strangler.
2. **Rank** the shard queue with `graph-detanglement` (downstream count, cut
   points, cycles), over the Lean import graph; record the method and date.
3. **Pick** the strangler and shard; an open shape question goes to the owner on
   a card while the shards that do not depend on it proceed.
4. **Move** one shard in one PR from its own git worktree; a stacked PR is
   updated by merging main into it, because rebase-merge rewrites shas and
   stacked branches then conflict.
5. **Diff**: run the diff-scoped ratchet runner on the PR head in the
   background (it takes minutes); exit 1 blocks, exit 3 is unknown.
6. **Merge** by the merge steward; **re-rank**; repeat until the baseline is
   empty, then keep the guard.

## Rules that hold for every strangler

- Verify Lean with `lean -DautoImplicit=false -s 65536` on the built cone, not a bare `lean`.
- Never weaken a statement, add `sorry`, an axiom, a trivial `True` or
  `native_decide`, or hand-edit a baseline to pass.
- A designed admit (detector widened, module renamed into the boundary) is
  named in the PR body; any other baseline growth is a block.
- Retire superseded code to the project recycle bin; never delete.

## Related

`code-strangulation`, `graph-detanglement`, `lean-formal-graph`,
`lean-formal-edges`, `lean-environment-setup`, `lean-cache-restore`,
`conjecture-propagation`.
