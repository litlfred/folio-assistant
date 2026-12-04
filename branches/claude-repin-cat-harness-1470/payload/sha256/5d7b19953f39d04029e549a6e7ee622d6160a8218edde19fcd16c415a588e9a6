---
# folio-assistant-xcgp
$schema: bean/1.0.0
title: 'Gate: same mechanical QA at every boundary (agent, human, merge, publish)'
status: todo
type: feature
priority: high
created_at: 2026-12-04T08:30:00Z
updated_at: 2026-12-04T08:30:00Z
parent: folio-assistant-8wo5
tags:
    - propose-then-cull
---

`req:propose-and-cull#mechanical-qa-everywhere`: the mechanical checks an agent author runs are the ones a human author's pre-push hook runs, the ones CI runs at merge, and the ones the publish job runs. Today `bun run cat gates`, the pre-push precheck and the CI workflows are separate lists.

Write a check that derives the list once (from the declared gates) and fails when any boundary runs a different set without a declared reason.

## Done when
The check exists, runs in CI, and its findings on the current tree are recorded.
