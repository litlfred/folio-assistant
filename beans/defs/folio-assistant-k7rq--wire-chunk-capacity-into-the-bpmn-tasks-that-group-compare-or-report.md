---
# folio-assistant-k7rq
$schema: bean/1.0.0
title: Wire chunk-capacity into the BPMN tasks that group, compare or report
status: todo
type: task
priority: normal
created_at: 2026-12-04T09:30:00Z
updated_at: 2026-12-04T08:15:00Z
parent: folio-assistant-mpi3
tags:
    - chunk-capacity
---

Survey of all 178 BPMN processes (2026-12-04). These tasks ask a person to read, compare or choose among groups, so they should name the `chunk-capacity` skill (documentation link on the task, no new task). Each process is owned by its own layer; land per layer.

1. **Decisions and options**: bootstrap `human-agent-discussion` (Lay out the options); cat-harness `options-analysis`, `swot-analysis` (Hand the candidates to a decision methodology), `saturation-meta-merge` (Choose A–D), `merge-manager-watch` (batch card), `swarm-dispatch-and-monitor` (Decide swarm card), `ask-the-person`; core `public-comment` (Recommend a decision), `visual-development` (Choose and approve).
2. **Classification and filing**: cat-harness `requirements-filing` (concern groups), `review-task` (Classify what changed), `graph-detanglement` 2b, `test-data-curation`, `related-work` (Categorize and summarize); smart-base `classify-and-code-content`.
3. **Outlines, overviews and summaries**: smart-base `dth-authoring` (Outline chapters), `l2-dak-authoring`; sci `authoring-a-paper`, `formalized-publication-authoring`; core `authoring-a-document`, `l1-document-ingestion` (Summarise prose blocks), `dsa-document-lifecycle` (plain summary); cat-harness `research-delegation-and-niche-routing` (Synthesize), `merge-to-main` (summarise on the issue).
4. **Reports, dashboards and QA pages**: cat-harness `qa-publish`, `test-plan-execution`, `code-quality-gates`, `ci-health-watch`, `repository-health-watch`, `swarm-dispatch-and-monitor-sweep` (scoreboard), `bean-drain` (queue grouped by owner), `merge-base`; core `editing-hci-validation` (Collate findings); who-iris `iris-cdn-nightly`, `iris-cdn-initial-load`; fhir `ig-incremental-build` (cone report); sci `lean-docs-publish`.
5. **Navigation, reference and mockups**: cat-harness `docs-site-publish` (API reference), `harness-default-rendering`, `theme-ui-review`, `kg-to-portal`; fhir `ig-docs-site-compose`, `questionnaire-wireframe-review`; smart-base `smart-guideline-end-to-end` 8a (wireframe); core `visual-computed`, `visual-business-diagram`, `board-open-close`.

Already wired: `wireframe-design-review` (skill text, cat-harness#1462). Not applicable: PHW.A–M runtime trust flows, cache/merge mechanics, KG separation, translation.

_2026-12-04T09:30:00Z_ — Filed by thread "Miller's law for classification and UI" (https://claude.ai/code/project/chan_011bkBLBMGfXd4kzKFRJBWKu?thread=cmsg_011bkBLBMGfXd4kzKFRJBWKu7yuJZFzps1eaW3vdjyB2B9). Owner, 2026-12-04: "where can we reuse--- look at all processes?"

_2026-12-04T08:15:00Z_ — Group 4 (reports and QA pages) is owned by the QA-page redesign thread (cmsg_011bkBLBMGfXd4kzKFRJBWKuR3GvwruJHDLF1mChMRn8gi), mapped onto the shared report page in folio-assistant-sci PR 264. It will edit those BPMNs after the user approves the design; do not touch them here.
