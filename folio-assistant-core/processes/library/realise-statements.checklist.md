<!-- GENERATED from folio-assistant-core/processes/library/realise-statements.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Realise a source's statements in layers

> **Generated, and not the authority.** This is `folio-assistant-core/processes/library/realise-statements.bpmn` (process `Process_RealiseStatements`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Takes a statement a folio cites from a library source (L1) to a precise reading in words (L2) and an executable form (L3), and shows the three side by side wherever the source is shown: the library entry's page and the bibliography.

## Begin — A folio cites a source's statement (`StartEvent_Cited`)

- Begin here.
- Call `workflow_start` with `process: "Process_RealiseStatements"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_CiteStatement` (Cite the statement by its claim id)

### 1. Cite the statement by its claim id (`Task_CiteStatement`)

- Who: the `Folio author (person or agent)` lane (role `author`).
- Skill: `realisation-layers`.
- What: Name the statement, not the work: its claim id, entry#kind:number, with the source's own number (arabic, Roman or a letter).
- Record it: `workflow_complete` with `node: "Task_CiteStatement"`.
- next: → `Task_WriteL2` (Write the L2 reading (doc comment, DMN))

### 2. Write the L2 reading (doc comment, DMN) (`Task_WriteL2`)

- Who: the `Folio author (person or agent)` lane (role `author`).
- Skill: `realisation-layers`.
- What: State the result in words that name its hypotheses (a Lean doc comment), or lay the figure's branches out as rows (a decision table).
- Record it: `workflow_complete` with `node: "Task_WriteL2"`.
- next: → `Task_WriteL3` (Write the L3 form, linked to the claim)

### 3. Write the L3 form, linked to the claim (`Task_WriteL3`)

- Who: the `Folio author (person or agent)` lane (role `author`).
- Skill: `realisation-layers`.
- What: The executable form (a Lean declaration; CQL), linked to the claim id.
- Record it: `workflow_complete` with `node: "Task_WriteL3"`.
- next: → `Task_Produce` (Produce the realisation file)

### 4. Produce the realisation file (`Task_Produce`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `realisation-layers`.
- What: At site build, after the library pages, the content type's producer writes library-realisation/v1, one file per entry plus the site-wide assets/library/realisations/index.json rollup: each statement's excerpt (L1), its KG W3C PROV fair-use PDF snippet (prov:Entity / prov:wasQuotedFrom, cropped from 
- Record it: `workflow_complete` with `node: "Task_Produce"`.
- next: → `Task_Show` (Show L1, L2, L3 on the entry and reference pages)

### 5. Show L1, L2, L3 on the entry and reference pages (`Task_Show`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `realisation-layers`.
- What: The library entry's page, the Bibliography viewer (with Lean/Dedicated-Package/External-PROV filters), and the paper-reading RHS citation popup panel (on citation click or ⋮ → References) draw the realisations, KG PROV ±2-paragraph fair-use PDF snippets, Full Lean Package link, per-paper UML links/p
- Record it: `workflow_complete` with `node: "Task_Show"`.
- next: → `Task_Check` (Check each form links to its page and users)

### 6. Check each form links to its page and users (`Task_Check`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `realisation-layers`.
- What: Every form links to its own page, its Full Lean Package / per-paper UML when present, and to the blocks that use it; every external cited paper's PROV snippet carries ±2 surrounding paragraphs, W3C PROV attribution (prov:wasQuotedFrom), and original source DOI/arXiv.
- Record it: `workflow_complete` with `node: "Task_Check"`.
- next: → `EndEvent_Shown` (Statement shown in three layers)

## Done — Statement shown in three layers (`EndEvent_Shown`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
