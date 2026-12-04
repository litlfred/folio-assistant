---
# folio-assistant-gg1j
$schema: bean/1.0.0
title: 'Navbar stability gate: never reorder persistent navigation by frequency'
status: todo
type: task
priority: normal
created_at: 2026-12-04T08:10:00Z
updated_at: 2026-12-04T08:10:00Z
parent: folio-assistant-mpi3
tags:
    - chunk-capacity
---

Gate in the landing/navbar generator (cat-harness-tools `scripts/gen-landing-sections.ts`, `scripts/lib/navbar.ts`). Todi 2021 found that frequency reordering hurts recall and that semantic groups should be kept. Check that the group count stays at 3–5 (Documents, Folders and Processes are already 3) and that order is stable across builds.

_2026-12-04T08:10:00Z_ — Filed by thread "Miller's law for classification and UI" (https://claude.ai/code/project/chan_011bkBLBMGfXd4kzKFRJBWKu?thread=cmsg_011bkBLBMGfXd4kzKFRJBWKu7yuJZFzps1eaW3vdjyB2B9). Owner, 2026-12-04: "if process/methodologies papers find things interesting bean up to do skills/tools etc."
