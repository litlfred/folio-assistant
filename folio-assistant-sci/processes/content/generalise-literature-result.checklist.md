<!-- GENERATED from folio-assistant-sci/processes/content/generalise-literature-result.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Generalise a literature result

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/generalise-literature-result.bpmn` (process `Process_GeneraliseLiteratureResult`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Called by `Process_FormaliseLiteratureResult` once the paper's own statement has an equivalent round-trip verdict, and callable on its own by a research agent that needs a general form of a held result.

## Begin — Paper statement verified (`Start_Verified`)

- Begin here.
- Call `workflow_start` with `process: "Process_GeneraliseLiteratureResult"` and the subject this run is about; keep the instance id it returns.
- next: → `Call_Ask` (Ask: generalise?)

### 1. Ask: generalise? (`Call_Ask`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- What: The question goes to the author through `Process_AskThePerson`: chat first, then a card, with the candidate general setting (another parameter range, another setting, the folio's own objects), a recommendation and the default.
- A subprocess (`Process_AskThePerson`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `GW_Generalise` (Generalise?)

### Decide — Generalise? (`GW_Generalise`)

- The author's answer from the question.
- Call `workflow_complete` with `node: "GW_Generalise"` and `outcome` set to the label that holds:
  - «no» → `End_PaperOnly` (Paper's statement only)
  - «yes» → `Task_StateGeneral` (State the general form)

## Done — Paper's statement only (`End_PaperOnly`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.

### 2. State the general form (`Task_StateGeneral`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalizer`, `formalise-literature-result`.
- What: Write the general statement as a separate declaration in the folio's namespace.
- Record it: `workflow_complete` with `node: "Task_StateGeneral"`.
- next: → `Task_TryGeneral` (Try its proof)

### 3. Try its proof (`Task_TryGeneral`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalizer`, `formalise-literature-result`.
- What: Try the general proof, starting from the paper's proof where it carries over.
- Record it: `workflow_complete` with `node: "Task_TryGeneral"`.
- next: → `GW_GeneralProved` (General form proved?)

### Decide — General form proved? (`GW_GeneralProved`)

- Answered from the compile and `#print axioms`: no `sorry`, no `sorryAx`.
- Call `workflow_complete` with `node: "GW_GeneralProved"` and `outcome` set to the label that holds:
  - «proved» → `Task_ProveSpecialisation` (Prove general implies paper)
  - «not yet» → `Task_StageGeneral` (Stage the conjecture)

### 4. Prove general implies paper (`Task_ProveSpecialisation`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalizer`, `formalise-literature-result`.
- What: Prove in Lean that the general statement specialises to the paper's statement.
- Record it: `workflow_complete` with `node: "Task_ProveSpecialisation"`.
- next: → `Task_RecordProvenance` (Record provenance)

### 5. Stage the conjecture (`Task_StageGeneral`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `lean-substantive-pass`, `formalise-literature-result`.
- What: The general statement becomes a named hypothesis in the KG with its stage: conjectured, attempted, proved, refuted-scope-a (this statement, as stated in this setting, does not hold; it constrains and does not exclude), or refuted-structural-b (a proved invariant forbids it in any closure; the node c
- Record it: `workflow_complete` with `node: "Task_StageGeneral"`.
- next: → `Task_ProveSpecialisation` (Prove general implies paper)

### 6. Record provenance (`Task_RecordProvenance`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalise-literature-result`.
- What: Attribution twice.
- Record it: `workflow_complete` with `node: "Task_RecordProvenance"`.
- next: → `End_Generalised` (Generalised, attributed)

## Done — Generalised, attributed (`End_Generalised`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
