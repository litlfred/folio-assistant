---
# folio-assistant-tuig
$schema: bean/1.0.0
title: 'Delete leftover branch fix/standalone-rail-folio-icon-row (PR #2190, closed as superseded)?'
status: todo
type: task
created_at: 2026-12-05T09:16:55Z
updated_at: 2026-12-05T09:16:55Z
---

## Context
Session https://claude.ai/code/session_01U5xDwjkdAfweSkaBwrrqAu was sent on 2026-10-05 to fix a red main: standalone-rail.test.ts > 'a FOLIO's site (folio-staging.yml) … the icon row is drawn'.

Root cause: df6adb34f3 (#2182) added data-fa-root to the #fa-navbar-row script tag. It updated one test's regex but not this case's. The page itself was correct.

The fix was opened as PR #2190 (head 67ecd003). Before it merged, #2181 landed the identical one-line regex change on main (1f22e84964). Verified on a clean 1f22e84964:
- standalone-rail.test.ts: 16 pass / 0 fail;
- check:cat-harness-standalone: 'held: 391 failing standalone, none outside the baseline', exit 0.

#2190 was closed unmerged, with a comment explaining why, and the merge manager (session_019gRX6w8kzAX6wpHbgdyu3s) was told. Nothing in it is lost: its only change is already on main.

## Open question (owner)
The remote branch origin/fix/standalone-rail-folio-icon-row (67ecd003) is still there. Delete it? Recommended: yes, since its only change is identical to #2181. Default if no answer: leave it in place (deletion-requires-confirmation).

## Done when
- [ ] Owner has answered; the branch is deleted, or kept with a reason.
