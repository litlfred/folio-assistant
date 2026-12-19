<!-- GENERATED from folio-assistant-sci/processes/content/lean-strangler.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Lean strangler: move a Lean backlog across lines that only drain

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/lean-strangler.bpmn` (process `Process_LeanStrangler`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

The Lean specialisation of Process_CodeStrangulation.

## Begin — A Lean backlog crosses a line that only drains (`Start`)

- Begin here.
- Call `workflow_start` with `process: "Process_LeanStrangler"` and the subject this run is about; keep the instance id it returns.
- next: → `T_Census` (Census: run every strict ratchet on main)

### 1. Census: run every strict ratchet on main (`T_Census`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-strangler`.
- What: Run the gate runner restricted to its strict rows on main.
- Record it: `workflow_complete` with `node: "T_Census"`.
- next: → `T_Rank` (Rank shards with graph-detanglement)

### 2. Rank shards with graph-detanglement (`T_Rank`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `graph-detanglement`.
- What: Downstream count, cut points and import cycles over the Lean import graph.
- Record it: `workflow_complete` with `node: "T_Rank"`.
- next: → `X_Pick` (Which strangler owns the shard?)

### Decide — Which strangler owns the shard? (`X_Pick`)

- Call `workflow_complete` with `node: "X_Pick"` and `outcome` set to the label that holds:
  - «transcendental-boundary» → `SubProcess_TranscendentalBoundary` (Transcendental boundary)
  - «transcendental-per-theorem» → `SubProcess_TranscendentalPerTheorem` (Per-theorem transcendental strangler)
  - «coev-routing» → `SubProcess_CoevRouting` (Coev routing)
  - «divided-powers» → `SubProcess_DividedPowers` (Divided powers (no fractions))
  - «base-ring» → `SubProcess_BaseRing` (Generic base ring)
  - «namespace-hygiene» → `SubProcess_NamespaceHygiene` (Mathlib-contrib namespace hygiene)
  - «pre-transcription» → `SubProcess_PreTranscription` (Pre-transcription stages T0 to T5)
  - «matrix-to-end» → `SubProcess_MatrixToEnd` (Matrix to End)
  - «local-classical» → `SubProcess_LocalClassical` (Local classical use)
  - «axiom-strata» → `SubProcess_AxiomStrata` (Axiom strata (constructive stratification))

### 3. Transcendental boundary (`SubProcess_TranscendentalBoundary`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-strangler-transcendental-boundary`.
- What: Real and complex analysis (real powers, derivatives, integrals, limits, `Real.*`) appears only inside one boundary directory of the Lean package.
- Record it: `workflow_complete` with `node: "SubProcess_TranscendentalBoundary"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 4. Per-theorem transcendental strangler (`SubProcess_TranscendentalPerTheorem`)

- Who: the `Authoring agent (2)` lane (role `authoring-agent`).
- Skill: `lean-strangler-transcendental-per-theorem`.
- What: Each module inside the boundary reduces to ONE archimedean statement; everything algebraic in it lives in Core over a commutative ring.
- Record it: `workflow_complete` with `node: "SubProcess_TranscendentalPerTheorem"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 5. Coev routing (`SubProcess_CoevRouting`)

- Who: the `Authoring agent (3)` lane (role `authoring-agent`).
- Skill: `lean-strangler-coev-routing`.
- What: Non-constructive content inside the boundary goes through a rate, a resolution, a located cut or one named conjecture class, never an ad hoc choice.
- Record it: `workflow_complete` with `node: "SubProcess_CoevRouting"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 6. Divided powers (no fractions) (`SubProcess_DividedPowers`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-strangler-divided-powers`.
- What: No factorial or rational constant is inverted until the archimedean layer: no `⅟n`, `Invertible n` or `Ring.inverse n` in a ring statement.
- Record it: `workflow_complete` with `node: "SubProcess_DividedPowers"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 7. Generic base ring (`SubProcess_BaseRing`)

- Who: the `Authoring agent (2)` lane (role `authoring-agent`).
- Skill: `lean-strangler-base-ring`.
- What: Algebraic-side Lean is stated over `[CommRing R]` (units where one divided), not over ℝ, ℂ or a field, unless an archimedean or order construct is genuinely used.
- Record it: `workflow_complete` with `node: "SubProcess_BaseRing"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 8. Mathlib-contrib namespace hygiene (`SubProcess_NamespaceHygiene`)

- Who: the `Authoring agent (3)` lane (role `authoring-agent`).
- Skill: `lean-strangler-namespace-hygiene`.
- What: Files in the Mathlib-contribution extension directory carry no folio namespace, so they can be lifted into Mathlib unchanged.
- Record it: `workflow_complete` with `node: "SubProcess_NamespaceHygiene"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 9. Pre-transcription stages T0 to T5 (`SubProcess_PreTranscription`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-strangler-pre-transcription`.
- What: Lean modules sit in functor-boundary stages (Bruguières–Bressler): the fewer the structures assumed, the lower the stage, and a tracked module never regresses to a higher one.
- Record it: `workflow_complete` with `node: "SubProcess_PreTranscription"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 10. Matrix to End (`SubProcess_MatrixToEnd`)

- Who: the `Authoring agent (2)` lane (role `authoring-agent`).
- Skill: `lean-strangler-matrix-to-end`.
- What: Structural statements about matrices are restated about endomorphisms, `Module.End R M`, so that they hold over any commutative ring and any module, with freeness assumed only where a trace or determinant needs it.
- Record it: `workflow_complete` with `node: "SubProcess_MatrixToEnd"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 11. Local classical use (`SubProcess_LocalClassical`)

- Who: the `Authoring agent (3)` lane (role `authoring-agent`).
- Skill: `lean-strangler-local-classical`.
- What: Proofs do not use the `classical` tactic, `open Classical`, `Classical.*` constants or `Exists.choose` when a decidability hypothesis or an explicit witness will do.
- Record it: `workflow_complete` with `node: "SubProcess_LocalClassical"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 12. Axiom strata (constructive stratification) (`SubProcess_AxiomStrata`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-strangler-axiom-strata`.
- What: Every declaration is placed in a stratum by the axioms its own term and its dependencies reach (constructive, choice only in proofs, Zorn, noncomputable data, project axioms), and each stratum count only falls.
- Record it: `workflow_complete` with `node: "SubProcess_AxiomStrata"`.
- next: → `T_Diff` (Ratchet diff on the PR head (background))

### 13. Ratchet diff on the PR head (background) (`T_Diff`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `code-strangulation`.
- What: One shard per PR, from its own worktree.
- Record it: `workflow_complete` with `node: "T_Diff"`.
- next: → `C_Merge` (Merge by the merge steward)

### 14. Merge by the merge steward (`C_Merge`)

- Who: the `Merge steward` lane (role `merge-steward`).
- A subprocess (`Process_MergeBase`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `X_Done` (Baseline empty?)

### Decide — Baseline empty? (`X_Done`)

- Call `workflow_complete` with `node: "X_Done"` and `outcome` set to the label that holds:
  - «no: re-rank» → `T_Census` (Census: run every strict ratchet on main)
  - «yes» → `End` (Strangler closed, guard kept on)

## Done — Strangler closed, guard kept on (`End`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
