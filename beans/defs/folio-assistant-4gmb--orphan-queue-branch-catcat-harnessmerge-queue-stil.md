---
# folio-assistant-4gmb
$schema: bean/1.0.0
title: 'ORPHAN QUEUE BRANCH: cat/cat-harness/merge-queue still says authoritative:true with 0 entries; the queue lives on cat/cat-harness/beans — retire or relabel it (owner decides)'
status: todo
type: task
created_at: 2026-12-05T09:17:21Z
updated_at: 2026-12-05T09:17:21Z
---

Found 2026-12-05 by session_01D9WgMBa3a2xcyfXEye327J while handing over (epic hfag, work items najo / ugxd in cat-harness-tools).

## What is true now (measured 2026-12-05)
- The merge queue is OFF main, but by the work-plan cutover (arc fs43), not by ugxd's plan: the 42 entries live at beans/queue/ on cat/cat-harness/beans (tip 4ca224c0), mounted at beans/ and gitignored on main. No checkout tracks beans/queue/*.json.
- cat/cat-harness/merge-queue is still at its seed 8d652ac1 (2026-10-04): README + manifest.json saying authoritative:true, 0 entries. Nothing writes to it.
- Work item ugxd (cat-harness-tools) was closed 'on landed evidence: #2065', but #2065 explicitly did NOT cut over (owner ruling 2026-10-05 'Land code now, switch later'). Its goal was met later by the work-plan cutover; its stated route never ran.
- merge-queue-store.ts recordDecision refuses unless a mount marker exists for the queue id; whether 'merge:queue:record' works against the work-plan mount is unverified.

## Open question for the owner (choose one)
1. (Recommended) Retire cat/cat-harness/merge-queue: delete the branch and drop any special-branches row naming it. Deletion of a remote branch needs the owner's explicit go.
2. Keep it but rewrite its manifest to authoritative:false with a pointer to cat/cat-harness/beans.
3. Leave as is.
Default if no answer: 3 (nothing is deleted).

## Also
- [ ] Verify bun run cat merge:queue:read / merge:queue:record against the work-plan mount at beans/; fix, or open a work item, if record refuses.
- [ ] Add a note on ugxd correcting its close evidence (route differed; goal met by fs43).

## Done when
The branch is retired or relabelled per the owner's choice, and merge:queue:record is verified on the real store.
