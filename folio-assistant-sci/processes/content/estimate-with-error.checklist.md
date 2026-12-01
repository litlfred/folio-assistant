<!-- GENERATED from folio-assistant-sci/processes/content/estimate-with-error.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Model estimate with error

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/estimate-with-error.bpmn` (process `Process_EstimateWithError`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Set a model value beside a measured value, with error: observation (value, standard uncertainty, provenance) in; estimate with propagated uncertainty, comparison and a two-axis status (derivation status x agreement, estimate-status.dmn) out.

## Begin — A model value is to be quoted (`Start_Value`)

- Begin here: A science folio is about to set a value its model computes beside a measured value: an accuracy table, a scorecard row, or a sentence in a block.
- Call `workflow_start` with `process: "Process_EstimateWithError"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_Observation` (Record the observation)

### 1. Record the observation (`Task_Observation`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `model-estimates-with-error`, `reference-dataset-ingestion`, `trusted-data-observatory`, `empirical-paper-results`.
- What: Ingest the measured value once, with its exact decimal value, unit, standard uncertainty (or null when exact by definition), correlations when published, and provenance (edition or locator, where obtained, sha256).
- Record it: `workflow_complete` with `node: "Task_Observation"`.
- next: → `Task_Inputs` (Declare the inputs)

### 2. Declare the inputs (`Task_Inputs`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `model-estimates-with-error`, `fitting-discipline`.
- What: List every measured value the model takes as an input, with its role.
- Record it: `workflow_complete` with `node: "Task_Inputs"`.
- next: → `Task_Compute` (Compute and propagate)

### 3. Compute and propagate (`Task_Compute`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `model-estimates-with-error`.
- What: Compute f(x) in a witnessed computation and propagate the inputs' uncertainty: linear (u_f^2 = J Sigma J^T, correlations included), monte-carlo, interval or exact-inputs.
- Record it: `workflow_complete` with `node: "Task_Compute"`.
- next: → `Task_Compare` (Compare with the observation)

### 4. Compare with the observation (`Task_Compare`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `model-estimates-with-error`.
- What: Residual, relative residual, combined uncertainty (observation, propagated and model uncertainty in quadrature, with correlations) and pull, all as exact decimal strings.
- Record it: `workflow_complete` with `node: "Task_Compare"`.
- next: → `Task_Status` (Compute the two-axis status)

### 5. Compute the two-axis status (`Task_Status`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `model-estimates-with-error`, `claim-status-discipline`.
- What: Write the folio-model-estimate/v1 record with its basis (file and verbatim excerpt), its named hypotheses and any selection.
- Record it: `workflow_complete` with `node: "Task_Status"`.
- next: → `Call_Visual` (Draw the table from the records)

### 6. Draw the table from the records (`Call_Visual`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `visual-computed`.
- What: Process_VisualComputed (folio-assistant-core), with the estimate records as the bound inputs: every row shows both axes, and the page links the estimate-status SKOS scheme.
- A subprocess (`Process_VisualComputed`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_Review` (Review status against its basis)

### 7. Review status against its basis (`Task_Review`)

- Who: the `Reviewer / SME` lane (role `reviewer`).
- Skill: `claim-status-discipline`, `devils-advocate-watcher`.
- What: Read each record's basis, hypotheses, selection and witness.
- Record it: `workflow_complete` with `node: "Task_Review"`.
- next: → `GW_Disputed` (Status disputed?)

### Decide — Status disputed? (`GW_Disputed`)

- `no` publishes.
- Call `workflow_complete` with `node: "GW_Disputed"` and `outcome` set to the label that holds:
  - «no» → `End_Published` (Estimate published)
  - «yes» → `Call_Adjudication` (Adjudicate the dispute)

## Done — Estimate published (`End_Published`)

- The instance completes here: The record, its witness and the drawn table are in a pull request, each status computed from its facts. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.

### 8. Adjudicate the dispute (`Call_Adjudication`)

- Who: the `Author` lane (role `author`).
- Skill: `adjudication`.
- What: Process_Adjudication (cat-harness): the finding and the record's facts go to an adjudicator who sees the basis and the computation, not the prose.
- A subprocess (`Process_Adjudication`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_Status` (Compute the two-axis status)
