<!-- GENERATED from folio-assistant-sci/processes/content/paper-validation.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Paper Validation & Six-Layer QA

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/paper-validation.bpmn` (process `Process_PaperValidation`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Complete six-layer validation and quality-assurance subprocess invoked by `Call_Validate` in `Process_PaperAuthoring` once the Lean build is green.

## Begin — Lean-green manuscript (`Start_Validate`)

- Begin here.
- Call `workflow_start` with `process: "Process_PaperValidation"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_Layer1Structural` (Layer 1: Schema, cross-ref & TeX QA)

### 1. Layer 1: Schema, cross-ref & TeX QA (`Task_Layer1Structural`)

- Who: the `Build pipeline` lane (role `build-pipeline`).
- Skill: `content-validate`, `content-validation`, `latex-validation`, `math-render-check`.
- What: Validate every `.ts` manifest with Zod, bidirectional `proofs` <-> `of` proof links (`provable-narrative-proof`), `uses[]`/`cites[]` resolution, `<stem>.jsonld` nodes, `validate-tex` / `tex-snippet-validate` AST checks, and LCC/MSC classification metadata.
- Record it: `workflow_complete` with `node: "Task_Layer1Structural"`.
- next: → `Task_Layer2LeanKernel` (Layer 2: Lean kernel, axioms & vacuity QA)

### 2. Layer 2: Lean kernel, axioms & vacuity QA (`Task_Layer2LeanKernel`)

- Who: the `Lean toolchain` lane (role `lean-toolchain`).
- Skill: `proof-verification`, `lean-proof-vacuity-audit`, `lean-strangler`.
- What: Verify zero `sorry`, `#print axioms` footprint (only standard axioms), `lean-proof-vacuity-audit` (no `: True` or contradictory hypotheses), `erratum-pairs`, `lean-strangler` hygiene, and `no-orphan-lean`.
- Record it: `workflow_complete` with `node: "Task_Layer2LeanKernel"`.
- next: → `Task_Layer3LiteratureProv` (Layer 3: Literature & PROV ±2-para snippets)

### 3. Layer 3: Literature & PROV ±2-para snippets (`Task_Layer3LiteratureProv`)

- Who: the `Build pipeline` lane (role `build-pipeline`).
- Skill: `cited-result-escalation`, `evidence-gathering-and-provenance`.
- What: Run `cited-result-audit.py --realisations ...
- Record it: `workflow_complete` with `node: "Task_Layer3LiteratureProv"`.
- next: → `Task_Layer4Witnesses` (Layer 4: Witness & precision QA)

### 4. Layer 4: Witness & precision QA (`Task_Layer4Witnesses`)

- Who: the `Build pipeline` lane (role `build-pipeline`).
- Skill: `witnessed-values`, `compute-audit`.
- What: Verify every quoted numeric value binds via `:val[...]` or Liquid `{{ ...
- Record it: `workflow_complete` with `node: "Task_Layer4Witnesses"`.
- next: → `GW_MechanicalGreen` (Layers 1-4 all green?)

### Decide — Layers 1-4 all green? (`GW_MechanicalGreen`)

- Deterministic gate over Layers 1-4.
- Call `workflow_complete` with `node: "GW_MechanicalGreen"` and `outcome` set to the label that holds:
  - «yes» → `Call_Layer5BlindSemantic` (Layer 5: Blind RT1/RT2 & adversarial QA)
  - «no» → `End_Failed` (Validation failed (fix & re-run))

### 5. Layer 5: Blind RT1/RT2 & adversarial QA (`Call_Layer5BlindSemantic`)

- Who: the `Independent QA reviewers` lane (role `qc-reviewer`).
- Skill: `proof-narrative-lean-equivalence`, `devils-advocate-paper`, `proof-gap-audit`.
- What: Invoke `Process_FormalizedPublicationAuthoring` for per-result independent blind two-way semantic equivalence (`RT1` Lean->Prose, `RT2` Prose->Formal spec, equivalence judge), `devils-advocate-paper` adversarial challenge, `proof-gap-audit`, and hash-pinned `*.qa.json` sidecars.
- A subprocess (`Process_FormalizedPublicationAuthoring`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_Layer6KgUml` (Layer 6: KG, Lean UML, bib & translation QA)

## Done — Validation failed (fix & re-run) (`End_Failed`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.

### 6. Layer 6: KG, Lean UML, bib & translation QA (`Task_Layer6KgUml`)

- Who: the `Build pipeline` lane (role `build-pipeline`).
- Skill: `graph-rendering`, `uml-overview`, `bib-qa`, `lean-html-docs`.
- What: Refresh Knowledge Graph indices (`kg:update`), consolidate per-package and per-paper Lean API UML (`lean-api-uml`, `uml:overview`, `content:graph:uml`), verify `bibliography:page` + `realisations/index.json` + PROV snippet links, and verify translation QA badges (`QA`/`TR`/`KG`).
- Record it: `workflow_complete` with `node: "Task_Layer6KgUml"`.
- next: → `End_Validated` (Manuscript validated)

## Done — Manuscript validated (`End_Validated`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
