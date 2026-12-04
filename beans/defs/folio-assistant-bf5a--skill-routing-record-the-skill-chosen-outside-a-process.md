---
# folio-assistant-bf5a
$schema: bean/1.0.0
title: 'Skill routing: record the skill chosen outside a process'
status: todo
type: task
priority: normal
created_at: 2026-12-04T08:30:00Z
updated_at: 2026-12-04T08:30:00Z
parent: folio-assistant-8wo5
tags:
    - propose-then-cull
---

From `propose-then-cull` §3 gap 5. When an agent picks a skill for a request with no process, the choice is stated in chat (`process-state`) but recorded nowhere a later check can read. Record it (skill id, chosenBy, reason) in the activity log or the work item.

## Done when
The choice is recorded and a check can list unrecorded choices.
