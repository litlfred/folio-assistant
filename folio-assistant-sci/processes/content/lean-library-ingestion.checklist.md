<!-- GENERATED from folio-assistant-sci/processes/content/lean-library-ingestion.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Ingest a Lean library as a textbook volume

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/lean-library-ingestion.bpmn` (process `Process_LeanLibraryIngestion`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

Turn one library of a Lean code base (a mathlib top-level library, or a Lake package) into a volume of a folio: a paper whose structure is chosen on purpose and whose results are narrated from what the library and its literature already say.

## Begin — A library to narrate (`Start_Library`)

- Begin here.
- Call `workflow_start` with `process: "Process_LeanLibraryIngestion"` and the subject this run is about; keep the instance id it returns.
- next: → `Task_Extract` (Extract the import graph)

### 1. Extract the import graph (`Task_Extract`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- Skill: `lean-library-ingestion`.
- What: Tool `lean-library-ingest` (`scripts/lean-library-ingest.ts --root <lake-root> --lib <Lib> --libraries --exclude <internal libraries>`).
- Record it: `workflow_complete` with `node: "Task_Extract"`.
- next: → `Task_Linearise` (Linearise by imports)

### 2. Linearise by imports (`Task_Linearise`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- Skill: `lean-library-ingestion`.
- What: The same tool writes `outline.md` and `libraries.md`: libraries by median prerequisite closure, chapters and sections in a topological order of the import DAG.
- Record it: `workflow_complete` with `node: "Task_Linearise"`.
- next: → `Task_Structure` (Choose the volume's semantic structure)

### 3. Choose the volume's semantic structure (`Task_Structure`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- Skill: `lean-library-ingestion`.
- What: Take parts, chapters and sections from, in order of authority: author and editor guidance; Bourbaki's Éléments de mathématique first, then open-access textbooks in the subject, ingested into `library/` with licence and provenance (a table of contents only, cited, for a book that is not open access);
- Record it: `workflow_complete` with `node: "Task_Structure"`.
- next: → `GW_Placed` (Every module placed?)

### Decide — Every module placed? (`GW_Placed`)

- Answered by `structure.md`: does every module of the library sit in a section that a source names?
- Call `workflow_complete` with `node: "GW_Placed"` and `outcome` set to the label that holds:
  - «no» → `Task_Unplaced` (List the unplaced modules)
  - «yes» → `Task_Review` (Review the volume structure)

### 4. List the unplaced modules (`Task_Unplaced`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- Skill: `lean-library-ingestion`.
- What: Modules no source places go under **Unplaced** in `structure.md`, grouped by the import graph and flagged, so the editor sees a fallback as a fallback and can rule on it.
- Record it: `workflow_complete` with `node: "Task_Unplaced"`.
- next: → `Task_Review` (Review the volume structure)

### 5. Review the volume structure (`Task_Review`)

- Who: the `Editor` lane (role `editor`).
- Skill: `lean-library-ingestion`.
- What: The editor reads `structure.md`: its headings, the source named for each, and the Unplaced list.
- Record it: `workflow_complete` with `node: "Task_Review"`.
- next: → `GW_Approved` (Structure approved?)

### Decide — Structure approved? (`GW_Approved`)

- Answered by the editor's verdict on Task_Review.
- Call `workflow_complete` with `node: "GW_Approved"` and `outcome` set to the label that holds:
  - «changes» → `Task_Structure` (Choose the volume's semantic structure)
  - «approved» → `Task_Glossary` (Seed the glossary)

### 6. Seed the glossary (`Task_Glossary`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-library-ingestion`.
- What: Each mathematical term a section of the approved structure introduces becomes a defined term (`defines`) of the block that narrates it, with `lean.ref` set to the declaration, so other folios can link to it.
- Record it: `workflow_complete` with `node: "Task_Glossary"`.
- next: → `Task_Narrate` (Narrate each result in its section)

### 7. Narrate each result in its section (`Task_Narrate`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-library-ingestion`.
- What: Draft each result from its declaration and module docstrings and its formal statement; cite Bourbaki first, as a fair-use excerpt of the specific result in French and English (owner, 2026-12-03), then the module's `[Key2020]` references and other published statements of the same result (`evidence-ga
- Record it: `workflow_complete` with `node: "Task_Narrate"`.
- next: → `Task_QA` (Round-trip and glossary checks)

### 8. Round-trip and glossary checks (`Task_QA`)

- Who: the `Authoring agent` lane (role `authoring-agent`).
- Skill: `lean-library-ingestion`.
- What: Tool `lean-narrative-roundtrip`: coverage (every main declaration a module docstring lists is stated or excluded with a reason) and fidelity (every stated result names a `lean.ref` that resolves at the pinned revision and says the same thing).
- Record it: `workflow_complete` with `node: "Task_QA"`.
- next: → `GW_QA` (Checks pass?)

### Decide — Checks pass? (`GW_QA`)

- Answered by Task_QA's sidecar verdicts: every block passes, or the failing blocks go back to narration.
- Call `workflow_complete` with `node: "GW_QA"` and `outcome` set to the label that holds:
  - «pass» → `End_Ready` (Volume ready; next library)
  - «fail» → `Task_Narrate` (Narrate each result in its section)

## Done — Volume ready; next library (`End_Ready`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
