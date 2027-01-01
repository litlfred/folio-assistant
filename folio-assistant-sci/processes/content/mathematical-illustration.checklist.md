<!-- GENERATED from folio-assistant-sci/processes/content/mathematical-illustration.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Mathematical illustration

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/mathematical-illustration.bpmn` (process `Process_MathematicalIllustration`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Decide where a mathematics paper needs a figure, then make each chosen figure through Process_VisualDevelopment (folio-assistant-core).

## Begin — Paper needs figures (`Start_Need`)

- Begin here: A survey of a whole paper or chapter for where figures belong; a single figure already asked for goes straight to Process_VisualDevelopment.
- Call `workflow_start` with `process: "Process_MathematicalIllustration"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_Survey` (Survey blocks for placement)

### 1. Survey blocks for placement (`Task_Survey`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `mathematical-illustration`.
- What: List the blocks that meet the placement criteria of the skill (geometry is the claim, a parameter deforms a classical object, a recurring object, a comparison of more than three numbers, a degeneration, a likely wrong picture).
- Record it: `workflow_complete` with `node: "Task_Survey"`.
- next: → `Task_Propose` (Propose placements)

### 2. Propose placements (`Task_Propose`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `mathematical-illustration`.
- What: Write the placement list: block path, criteria met, the point each figure would make (the seed of its `need.point`), which generator makes it, and a recommendation.
- Record it: `workflow_complete` with `node: "Task_Propose"`.
- next: → `Task_Choose` (Choose placements)

### 3. Choose placements (`Task_Choose`)

- Who: the `Author` lane (role `author`).
- Skill: `ask-the-person`.
- What: The author picks which proposed placements to illustrate, or none, from lettered options.
- Record it: `workflow_complete` with `node: "Task_Choose"`.
- next: → `GW_Any` (Any chosen?)

### Decide — Any chosen? (`GW_Any`)

- `no` ends without a figure.
- Call `workflow_complete` with `node: "GW_Any"` and `outcome` set to the label that holds:
  - «no» → `End_None` (No figure)
  - «yes» → `Call_VisualDevelopment` (Develop each figure)

## Done — No figure (`End_None`)

- The instance completes here: The author chose none. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.

### 4. Develop each figure (`Call_VisualDevelopment`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `visual-development`, `mathematical-illustration`.
- What: Process_VisualDevelopment, once per chosen placement, with `need.kind` = math: the need (seeded from the proposal), the spec, Process_VisualComputed (method: mathematical-illustration), generic checks, the blind panel (math correctness, math visualization, graphic design, cold reader), caption, and 
- A subprocess (`Process_VisualDevelopment`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `End_Proposed` (Figures proposed in PR)

## Done — Figures proposed in PR (`End_Proposed`)

- The instance completes here: Each approved figure is recorded with need, spec, computation, caption and QA sidecar, in a pull request. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
