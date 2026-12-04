---
# folio-assistant-8y8k
$schema: bean/1.0.0
title: 'Blind round trip: criteria and dispatch for code and narrative'
status: todo
type: feature
priority: high
created_at: 2026-12-04T08:30:00Z
updated_at: 2026-12-04T08:30:00Z
parent: folio-assistant-8wo5
tags:
    - propose-then-cull
---

`blind-round-trip.bpmn` routes translation to the existing translation round trip, and code and narrative to "reconstruct, then compare". The reconstruct path needs QA criteria with `checker_sees` / `checker_withheld` / `adjudicator_sees` / `drift` declared (`UntaintedDispatch` in block-qa), one for code (behaviour from code vs the requirement) and one for narrative (claims from prose vs the outline or sources).

## Done when
Both criteria exist, `round-trip-method.dmn` rows point at them, and one real block and one real change have a recorded round-trip verdict.
