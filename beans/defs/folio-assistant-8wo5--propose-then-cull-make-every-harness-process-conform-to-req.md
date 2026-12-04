---
# folio-assistant-8wo5
$schema: bean/1.0.0
title: 'Propose, then cull: make every harness process conform to req:propose-and-cull'
status: todo
type: epic
priority: normal
created_at: 2026-12-04T08:30:00Z
updated_at: 2026-12-04T08:30:00Z
tags:
    - propose-then-cull
---

Owner, 2026-12-04: "cat-harness, bootstrap etc should be developed using these processes in mind, as part of authoring/code development, review, QA reports etc." and "any agentic developed content (translation, code, narrative) always needs blind round trip QAs".

The model, process, skill, outcome table and requirement landed in litlfred/cat-harness#1466: `methodologies/propose-then-cull.md`, `processes/process/propose-and-cull.bpmn`, `blind-round-trip.bpmn`, `clarification.bpmn`, `sdlc/processes/before-after-preview.bpmn`, `req:propose-and-cull` (statements declared-culls, producer-is-not-the-checker, blind-round-trip, mechanical-qa-everywhere, outcome-is-computed-or-declared, no-vacuous-pass, bounded-repair, clarify-not-guess). Sources: `docs/research-and-analysis/propose-then-cull-literature.md`.

The children bring the existing processes, skills and gates into line with it.

## Done when
Every child is completed or scrapped with a reason. The epic is NOT closed while any process still lacks declared culls.
