<!-- GENERATED from folio-assistant-core/processes/library/ingest-classification-scheme.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Ingestion subprocess — a classification schedule

> **Generated, and not the authority.** This is `folio-assistant-core/processes/library/ingest-classification-scheme.bpmn` (process `Process_ClassificationScheme`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Turn a printed classification schedule (an LCC class, MSC, Dewey) into a hierarchy a folio can file by and cite: every number, heading and note, with its place in the tree, checked word for word against the source.

## Begin — Schedule PDF in uploads/ (`StartEvent_Schedule`)

- Begin here.
- Call `workflow_start` with `process: "Process_ClassificationScheme"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_IngestL1` (Ingest the schedule as an L1 entry)

### 1. Ingest the schedule as an L1 entry (`Task_IngestL1`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `l1-document-ingestion`.
- What: Run the ordinary L1 ingest (`bun run cat ingest ...
- Record it: `workflow_complete` with `node: "Task_IngestL1"`.
- next: → `Task_Parse` (Parse the schedule into concepts)

### 2. Parse the schedule into concepts (`Task_Parse`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `classification-scheme-ingestion`.
- What: Tool lcc-schedule-structure: read word positions, place every line as a class number, a heading, a note or a running head, and write classification-scheme.json (folio-classification-scheme/v1) into the entry.
- Record it: `workflow_complete` with `node: "Task_Parse"`.
- next: → `Task_Check` (Check the scheme against the source)

### 3. Check the scheme against the source (`Task_Check`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `classification-scheme-ingestion`.
- What: Tool classification-scheme-check: structure, coverage, a word-for-word round trip against the PDF, shelf order, recomputed spans, disjoint sibling ranges (catches a misfiled concept), duplicate headings (catches a heading split at a page break), note references, and concordance with the published ou
- Record it: `workflow_complete` with `node: "Task_Check"`.
- next: → `Gateway_Pass` (Every check passes?)

### Decide — Every check passes? (`Gateway_Pass`)

- Answered by classification-qa.json: `pass` when every check's ok is true; `fail` otherwise.
- Call `workflow_complete` with `node: "Gateway_Pass"` and `outcome` set to the label that holds:
  - «fail» → `Task_Adjudicate` (Fix the parser or record the source defect)
  - «pass» → `Task_File` (Describe the entry and file it)

### 4. Fix the parser or record the source defect (`Task_Adjudicate`)

- Who: the `Reviewer (SME or editor)` lane (role `reviewer`).
- Skill: `classification-scheme-ingestion`.
- What: A person reads the failing items with their page numbers.
- Record it: `workflow_complete` with `node: "Task_Adjudicate"`.
- next: → `Task_Parse` (Parse the schedule into concepts)

### 5. Describe the entry and file it (`Task_File`)

- Who: the `Ingestion Engine (agent, runs unattended)` lane (role `ingestion-agent`).
- Skill: `classification-scheme-ingestion`.
- What: Write the entry's README (what it holds, how it was made, the check results, the licence), name the entry in the library's graph description, and wire the ingested scheme (LCC, MSC, PhySH) into the Bibliography classification typeahead suggestion vocabulary (scripts/bibliography-search.ts, folio-ref
- Record it: `workflow_complete` with `node: "Task_File"`.
- next: → `EndEvent_Filed` (Scheme filed)

## Done — Scheme filed (`EndEvent_Filed`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
