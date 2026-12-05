---
# folio-assistant-e59x
$schema: bean/1.0.0
title: 'FHIR-HARNESS: a generic process for generating JSON Schema / JSON-LD from logical models and value sets (owner ruling 2026-10-04, never built)'
status: todo
type: task
created_at: 2026-12-05T09:16:36Z
updated_at: 2026-12-05T09:16:36Z
---

Found while handing over session https://claude.ai/code/session_01PpaL9j6AhiTfvqnkF7BiaG (work item veiu stream, issue #1963).

## What is missing
On 2026-10-04 the owner refined the hit-4 ruling. Relayed verbatim by the wm63 session https://claude.ai/code/session_015Q15h1fg2Hh9MJXfAqr4h7; this session did not see the original:
> "although, there should be a processes/ in fhir-harness to describe skills/tools for generating json(ld) from LMs and valuesets"

Hit 4 itself was closed another way (litlfred/fhir-harness#12, #13 and litlfred/smart-base#21, recorded in veiu): l3-fhir-pipeline.bpmn is generic, and smart-base/processes/content/dak-l3-ig.bpmn carries the WHO Map L2 → L3 step. But no BPMN anywhere binds the three Tools this ruling names. Measured on folio-assistant main 75c84af (2026-12-05): grep of every .bpmn for logical-model-schemas | valueset-schemas | jsonld-vocabularies → 0 files. fhir-harness/processes/content/ holds ig-ast-cache, ig-release and questionnaire-wireframe-review only.

## Where it goes
litlfred/fhir-harness (now its own repo), under processes/content/. WHO-free: the exclusion gate (smart-base/scripts/check-fhir-harness-exclusions.ts, baseline []) grades BPMN text outside <documentation>. check:process-bindings applies: bind only fhir-harness skills or ones from layers it needs.

## Done when
- [ ] one process in fhir-harness/processes/content/ whose activities bind logical-model-schemas, valueset-schemas and jsonld-vocabularies, each with a <skill ref>
- [ ] a small fhir-ig-base skill for it if none covers it, registered with skill:register
- [ ] exclusion gate and process-bindings gate both still at baseline []
- [ ] owner confirms the ruling still stands before work starts (it is two months old and the layer has split since)
