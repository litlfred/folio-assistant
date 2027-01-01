<!-- GENERATED from folio-assistant-sci/processes/content/formalise-literature-result.bpmn by cat-harness-tools/scripts/bpmn-checklist.ts. Do not edit: change the diagram and regenerate (bun run cat bpmn:checklist). -->

# Checklist — Formalise a literature result

> **Generated, and not the authority.** This is `folio-assistant-sci/processes/content/formalise-literature-result.bpmn` (process `Process_FormaliseLiteratureResult`) walked as a state machine. The diagram and the workflow engine decide; this list only reads them. Follow the `next:` line of each step rather than the order on the page, and record each step with the call it names, so the engine's committed state — not this list — says which edge was taken.

One result of one published paper, from the paper to a Lean declaration whose statement a reviewer has judged equivalent to the paper's.

## Begin — Paper result in view (`Start_Paper`)

- Begin here.
- Call `workflow_start` with `process: "Process_FormaliseLiteratureResult"` and the subject this run is about; keep the instance id it returns.
- next: → `GW_InLibrary` (Paper in library?)

### Decide — Paper in library? (`GW_InLibrary`)

- Answered from the folio's `library/`: is there an entry for this paper with `structure.json` and `candidates.json`?
- Call `workflow_complete` with `node: "GW_InLibrary"` and `outcome` set to the label that holds:
  - «yes» → `Task_ExtractResults` (Extract results to KG nodes)
  - «no» → `Call_Extract` (Extract structure)

### 1. Extract results to KG nodes (`Task_ExtractResults`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- Skill: `paper-importer`.
- What: Each theorem, lemma, proposition and corollary becomes a claim node (`<doc-id>#<kind>:<number>`): the source's own number, the statement, the section, the page, and where its proof lives (`evidence_location`, `external_refs`).
- Record it: `workflow_complete` with `node: "Task_ExtractResults"`.
- next: → `Call_Publish` (Publish statements)

### 2. Extract structure (`Call_Extract`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- What: Core's ingestion sub-process: the text layer or OCR, sections with page ranges, `structure.json`, and claim candidates in `candidates.json`.
- A subprocess (`Process_ExtractStructure`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Call_Derive` (Derive content)

### 3. Publish statements (`Call_Publish`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- What: Core's sub-process: every extracted statement becomes readable with a link back to its section, its W3C PROV `±2`-paragraph fair-use PDF snippet, and its Lean/UML realisation rollup (`assets/library/realisations/index.json`), in the folio's Bibliography, library viewer, and paper-reader RHS citation
- A subprocess (`Process_PublishExtractedStatements`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Call_PriorWork` (Search folio and library)

### 4. Derive content (`Call_Derive`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- What: Core's ingestion sub-process: figures, tables, footnotes and provenance derived from the paper's assets.
- A subprocess (`Process_DeriveContent`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Call_BuildKg` (Build L1 KG)

### 5. Search folio and library (`Call_PriorWork`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- What: Core's deep document research over the folio's blocks and its ingested library: is this result already a block, already cited, or needed by a folio conjecture?
- A subprocess (`Process_DeepDocumentResearch`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_CiteStatus` (Look up formalisation)

### 6. Build L1 KG (`Call_BuildKg`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- What: Core's ingestion sub-process: Dublin Core, manifest, assets and links into the L1 knowledge graph.
- A subprocess (`Process_BuildL1Kg`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_ExtractResults` (Extract results to KG nodes)

### 7. Look up formalisation (`Task_CiteStatus`)

- Who: the `Ingestion agent` lane (role `ingestion-agent`).
- Skill: `formalise-literature-result`, `cited-result-escalation`.
- What: The `cite-formalisation-status` check for this result.
- Record it: `workflow_complete` with `node: "Task_CiteStatus"`.
- next: → `GW_Desired` (Asked or needed?)

### Decide — Asked or needed? (`GW_Desired`)

- Formalisation is wanted in exactly two cases (owner, 2026-11-25): the author asks for it directly, or the result is needed as a lemma or input in proving a conjecture in the folio.
- Call `workflow_complete` with `node: "GW_Desired"` and `outcome` set to the label that holds:
  - «yes» → `Task_RecordReason` (Record why)
  - «no» → `End_Cited` (Cited, not formalised)

### 8. Record why (`Task_RecordReason`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalise-literature-result`.
- What: Record why this result is formalised, so the reason can be traced from either end: the owner's request (who and when), or a KG edge `needs` from the folio conjecture's block to the claim node.
- Record it: `workflow_complete` with `node: "Task_RecordReason"`.
- next: → `GW_External` (Formalised already?)

## Done — Cited, not formalised (`End_Cited`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.

### Decide — Formalised already? (`GW_External`)

- Read from the formalisation lookup.
- Call `workflow_complete` with `node: "GW_External"` and `outcome` set to the label that holds:
  - «yes» → `Task_ImportExternal` (Reuse the declaration)
  - «no» → `Task_FormalisePaper` (State the paper's theorem)

### 9. Reuse the declaration (`Task_ImportExternal`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalizer`, `formalise-literature-result`.
- What: Import the existing declaration.
- Record it: `workflow_complete` with `node: "Task_ImportExternal"`.
- next: → `Task_StmtRoundTrip` (Round-trip the statement)

### 10. State the paper's theorem (`Task_FormalisePaper`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalizer`, `formalise-literature-result`, `cited-result-escalation`.
- What: Write the Lean statement of the paper's theorem, faithfully, in the paper's own setting: its objects, its hypotheses, its quantifiers in their order, and its arity (a family of propositions, not one; pointwise, not the universal closure, when that is what the paper says).
- Record it: `workflow_complete` with `node: "Task_FormalisePaper"`.
- next: → `Task_TryProof` (Prove it after the paper)

### 11. Round-trip the statement (`Task_StmtRoundTrip`)

- Who: the `Proof review agent` lane (role `proof-review-agent`).
- Skill: `proof-narrative-lean-equivalence`, `formalise-literature-result`.
- What: Restate the Lean declaration's type in prose without reading the paper's wording, then compare that restatement with the paper's statement: every hypothesis, every quantifier and its order, the arity (pointwise or universally closed; a family or a single proposition), and the objects.
- Record it: `workflow_complete` with `node: "Task_StmtRoundTrip"`.
- next: → `Task_ResultRoundTrip` (Round-trip the result)

### 12. Prove it after the paper (`Task_TryProof`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `formalizer`, `formalise-literature-result`.
- What: Write the proof with the paper's proof as its template: the same lemmas in the same order, each step a `have` named for the paper's step.
- Record it: `workflow_complete` with `node: "Task_TryProof"`.
- next: → `GW_ProofClosed` (Proof closes?)

### 13. Round-trip the result (`Task_ResultRoundTrip`)

- Who: the `Proof review agent` lane (role `proof-review-agent`).
- Skill: `proof-narrative-lean-equivalence`, `formalise-literature-result`.
- What: Compare what Lean establishes, the declaration's type together with its `#print axioms` and every named hypothesis it takes, with what the paper claims to have proved.
- Record it: `workflow_complete` with `node: "Task_ResultRoundTrip"`.
- next: → `Task_RecordVerdict` (Record the verdict node)

### Decide — Proof closes? (`GW_ProofClosed`)

- Answered from the compile: no error, no `sorry`, and `#print axioms` shows no `sorryAx`.
- Call `workflow_complete` with `node: "GW_ProofClosed"` and `outcome` set to the label that holds:
  - «closed» → `Task_StmtRoundTrip` (Round-trip the statement)
  - «retry» → `Task_LogAttempt` (Log the attempt)
  - «stop» → `Task_Carrier` (Stage as named hypothesis)

### 14. Record the verdict node (`Task_RecordVerdict`)

- Who: the `Proof review agent` lane (role `proof-review-agent`).
- Skill: `formalise-literature-result`.
- What: Write the verdict node: the claim node, the Lean declaration, both verdicts, the reviewer, the date, and the sha256 of the paper's statement text, of the elaborated signature and of the axiom set.
- Record it: `workflow_complete` with `node: "Task_RecordVerdict"`.
- next: → `GW_Verdict` (Statement equivalent?)

### 15. Log the attempt (`Task_LogAttempt`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `proof-triage`, `formalise-literature-result`.
- What: Append the attempt to the result's proof-attempt log: what was tried, which step of the paper's proof it was, where it stopped, and the Lean error.
- Record it: `workflow_complete` with `node: "Task_LogAttempt"`.
- next: → `Task_TryProof` (Prove it after the paper)

### 16. Stage as named hypothesis (`Task_Carrier`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `cited-result-escalation`, `formalise-literature-result`.
- What: The statement that did not close becomes a named hypothesis (the conjecture carrier of `cited-result-escalation`): a class whose field is exactly the paper's statement, cited to the paper, which theorems that use it take as an explicit hypothesis.
- Record it: `workflow_complete` with `node: "Task_Carrier"`.
- next: → `Task_StmtRoundTrip` (Round-trip the statement)

### Decide — Statement equivalent? (`GW_Verdict`)

- Read from the statement verdict.
- Call `workflow_complete` with `node: "GW_Verdict"` and `outcome` set to the label that holds:
  - «equivalent» → `Call_Generalise` (Generalise if wanted)
  - «differs» → `Task_FormalisePaper` (State the paper's theorem)

### 17. Generalise if wanted (`Call_Generalise`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- What: `Process_GeneraliseLiteratureResult`: asks the author whether a more general statement is wanted, and if so states it as a separate declaration, proves or stages the specialisation to the paper's statement, and records provenance.
- A subprocess (`Process_GeneraliseLiteratureResult`): `workflow_next` reports its own steps; complete those — this call activity itself is not completable.
- next: → `Task_AddBlock` (Add the content block)

### 18. Add the content block (`Task_AddBlock`)

- Who: the `Lean authoring agent` lane (role `lean-authoring-agent`).
- Skill: `lean-formalization`, `formalise-literature-result`.
- What: Add the folio block (`.ts`, `.md`, `.lean`) whose `lean.ref` names the declaration and which links the claim node and the verdict node.
- Record it: `workflow_complete` with `node: "Task_AddBlock"`.
- next: → `Task_Gates` (Run the gates)

### 19. Run the gates (`Task_Gates`)

- Who: the `Lean toolchain` lane (role `lean-toolchain`).
- Skill: `proof-verification`, `formalise-literature-result`.
- What: The Lean compiles with lean-direct and `-DautoImplicit=false`; no declaration marked proved depends on `sorryAx`; every paper declaration has a round-trip verdict and it is fresh; every general declaration has its provenance edge and specialisation link.
- Record it: `workflow_complete` with `node: "Task_Gates"`.
- next: → `GW_Gates` (Gates green?)

### Decide — Gates green? (`GW_Gates`)

- Answered by the gates' exit status.
- Call `workflow_complete` with `node: "GW_Gates"` and `outcome` set to the label that holds:
  - «yes» → `Task_Merge` (Merge PR)
  - «no — fix» → `Task_AddBlock` (Add the content block)

### 20. Merge PR (`Task_Merge`)

- Who: the `Author` lane (role `author`).
- Skill: `content-review`.
- What: The author reads the block, the verdict node and any provenance record on the pull request, and merges.
- Record it: `workflow_complete` with `node: "Task_Merge"`.
- next: → `End_Done` (Result formalised)

## Done — Result formalised (`End_Done`)

- The instance completes here. `workflow_next` then reports nothing enabled — that, not this line, is the record of completion.
