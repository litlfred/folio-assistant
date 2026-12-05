---
# folio-assistant-8k0z
$schema: bean/1.0.0
title: 'QA_REF DRIFT: gen-uml-overview draws qa families from qa-reports@main, so a committed overview can go stale with no commit on main'
status: todo
type: task
created_at: 2026-12-05T09:17:21Z
updated_at: 2026-12-05T09:17:21Z
---

Found 2026-10-05 on #2080 by session_01D9WgMBa3a2xcyfXEye327J; still present 2026-12-05 in cat-harness-tools/scripts/gen-uml-overview.ts (QA_REF defaults to "main", line ~317).

## The defect
When an instance's qa directory is not on disk (the normal state since #2080 / work item 5hox), tagsForSection reads the qa-reports branch at QA_REF, which defaults to the LATEST main/<sha> entry in whatever local copy of cat/cat-harness/qa-reports the machine has. So:
- two machines with differently-fresh qa-reports refs generate different committed overview files from the same commit (measured 2026-10-05: one drew 'qa: no node schema <<could not determine>>', a fresh fetch drew kg-qa/v1, block-qa/v1, …);
- uml:overview:check can turn red on main with no commit, when qa-reports gets a new main/<sha> entry.
Work item oq1j chose 'draw qa as stored on the branch' deliberately; this asks whether the ref should be pinned, not whether to read the branch.

## Options (owner / cat-harness-tools maintainer)
1. (Recommended) Pin --ref to the commit's own key (main/<base sha> on main, pr/<n>/<sha> on a PR), so output is a function of the commit.
2. Draw qa families from the kind registry's declared nodeSchemas only (no store read), accepting a less specific diagram.
3. Keep reading main and accept drift; document it in the gate's docblock.
Default if no answer: 3 (no change).

## Done when
uml:overview:check gives the same verdict on two fresh checkouts of one commit regardless of qa-reports freshness.
