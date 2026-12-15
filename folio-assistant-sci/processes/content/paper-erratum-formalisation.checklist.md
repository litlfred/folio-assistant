<!-- GENERATED from folio-assistant-sci/processes/content/paper-erratum-formalisation.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Formalise a paper erratum

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/paper-erratum-formalisation.bpmn` (process `Process_PaperErratumFormalisation`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

An erratum found while a paper is ingested into Lean becomes a PAIR linked by its erratum id: the statement as printed, kept with sorry, a -- Ref: line and an -- Erratum: line, and the corrected statement, proved with no sorry; a counterexample is a third, refuting declaration.

## Begin — Printed statement fails to formalise (`Start_Found`)

- Begin here: While a paper is ingested into Lean (paper-importer, Phase 4b), a printed statement cannot be proved as printed: a counterexample appears, two of the paper's own statements disagree, or a sign or constant is off.
- Call `workflow_start` with `process: "Process_PaperErratumFormalisation"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_Printed` (State it as printed, with sorry)

### 1. State it as printed, with sorry (`Task_Printed`)

- Who: the `Ingesting agent` lane (role `ingesting-agent`).
- Skill: `paper-importer`, `lean-discipline`.
- What: Write the paper's statement in Lean unchanged in meaning, in the paper's setting, and close it with sorry, a `-- Ref:` line citing where the paper states it and an `-- Erratum: <id>` line.
- Record it: `workflow_complete` with `node: "Task_Printed"`.
- next: → `Task_Test` (Test the printed statement)

### 2. Test the printed statement (`Task_Test`)

- Who: the `Ingesting agent` lane (role `ingesting-agent`).
- Skill: `paper-importer`, `formalize-first`.
- What: Try to prove it; then try to refute it.
- Record it: `workflow_complete` with `node: "Task_Test"`.
- next: → `GW_Holds` (Printed statement provable?)

### Decide — Printed statement provable? (`GW_Holds`)

- `yes`: there is no erratum; prove it, drop the markers and the `_as_printed` suffix.
- Call `workflow_complete` with `node: "GW_Holds"` and `outcome` set to the label that holds:
  - «yes» → `End_NoErratum` (No erratum)
  - «no or open» → `Task_Correct` (State and prove the correction)

## Done — No erratum (`End_NoErratum`)

- The instance completes here: The printed statement is proved as printed; nothing is corrected. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.

### 3. State and prove the correction (`Task_Correct`)

- Who: the `Ingesting agent` lane (role `ingesting-agent`).
- Skill: `paper-importer`, `lean-discipline`.
- What: State what this edition asserts instead, the least change that holds (a sign, a constant, a hypothesis, or the negation when the statement is withdrawn), and prove it with no sorry.
- Record it: `workflow_complete` with `node: "Task_Correct"`.
- next: → `Task_Paper` (Record the erratum in the paper)

### 4. Record the erratum in the paper (`Task_Paper`)

- Who: the `Ingesting agent` lane (role `ingesting-agent`).
- Skill: `paper-importer`, `math-md-authoring`.
- What: In the block: the printed text stays, then an `Erratum <id>` blockquote, then a `Corrected ...
- Record it: `workflow_complete` with `node: "Task_Paper"`.
- next: → `Task_Checks` (Run the mechanical checks)

### 5. Run the mechanical checks (`Task_Checks`)

- Who: the `Ingesting agent` lane (role `ingesting-agent`).
- Skill: `lean-discipline`, `paper-importer`.
- What: Before adjudication, and again at merge: erratum-pairs (every erratum a pair; the printed one sorry with Ref and Erratum lines; the corrected one sorry-free), lean-direct on every changed file with -DautoImplicit=false, `#print axioms` on the corrected and refuting declarations (no sorryAx), and the
- Record it: `workflow_complete` with `node: "Task_Checks"`.
- next: → `Task_Review` (Review the pair against the source)

### 6. Review the pair against the source (`Task_Review`)

- Who: the `Reviewer` lane (role `reviewer`).
- Skill: `proof-narrative-lean-equivalence`.
- What: Read the as-printed statement against the source page and the correction against the paper's intent, with the mechanical report in hand.
- Record it: `workflow_complete` with `node: "Task_Review"`.
- next: → `Call_Ruling` (Author rules on the erratum)

### 7. Author rules on the erratum (`Call_Ruling`)

- Who: the `Author` lane (role `author`).
- Skill: `adjudication`.
- What: Process_Adjudication (cat-harness): the author sees the printed text, both declarations, the counterexample and the check report, and rules: false as stated, which statement is right, or no erratum.
- A subprocess (`Process_Adjudication`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_Record` (Record the ruling)

### 8. Record the ruling (`Task_Record`)

- Who: the `Ingesting agent` lane (role `ingesting-agent`).
- Skill: `paper-importer`.
- What: Mark the errata entry settled with the date and the ruling; put the ruling in the as-printed doc comment and in the owner rulings; close or answer the issue.
- Record it: `workflow_complete` with `node: "Task_Record"`.
- next: → `GW_Changed` (Ruling changes the correction?)

### Decide — Ruling changes the correction? (`GW_Changed`)

- `yes` returns to the correction; `no` ends.
- Call `workflow_complete` with `node: "GW_Changed"` and `outcome` set to the label that holds:
  - «no» → `End_Settled` (Erratum settled)
  - «yes» → `Task_Correct` (State and prove the correction)

## Done — Erratum settled (`End_Settled`)

- The instance completes here: Both statements are in Lean and in the paper, linked by the erratum id, the printed one kept with sorry and the corrected one proved, and the ruling recorded. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
