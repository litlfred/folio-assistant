---
# folio-assistant-yd7v
$schema: bean/1.0.0
title: 'Handover (session_01Ga3HjmX3ag9vTgZWDSmsFi): 4 loose ends from the Oct 5-6 merge/docs/who-iris round'
status: todo
type: task
created_at: 2026-12-05T09:20:30Z
updated_at: 2026-12-05T09:20:30Z
---

Handover from session https://claude.ai/code/session_01Ga3HjmX3ag9vTgZWDSmsFi, written 2026-12-05.

## Done and landed (no action)

- #2163 (eqly): validate flags a block on disk that no section lists.
- #2071: audit:reachability:check wired into CI.
- #2065: merge queue on its own branch store.
- #2152: LHS navbar.
- #2197: folio-assistant-core instantiated, titled 'Folio Assistant Core' in the Harnesses navbar.
- #2189: cat-harness docs pages under /docs/cat-harness/.
- #2229 (work item lffo, completed): who-iris IRIS portal replica in ar/es/fr/ru/zh, with an independent blind back-translation check that fixed 4 strings.

The work items kc7k, c5fm and eqly are no longer in the store.

## Open — each was true on 2026-10-06; re-measure first, because the platform has since moved to litlfred/cat-harness

1. **Merge rule for the content-hashed navbar rail files.** merge:main had no declared merge pattern for cat-harness/docs/assets/navbar/rail-*.js. When main deleted these files and a branch had renamed or modified them, merge:main aborted. It happened on #2197 three times. Workaround: take main's side, then run 'bun run navbar:assets'. Check whether the merge tooling, which now lives in cat-harness-tools, still has this gap.
2. **pdf.js viewer caption untranslated on the who-iris replica.** The caption comes from the platform's pdfViewer, not SITE_STRINGS, so it stays English on every translated item page. This is a platform change and was left out of lffo.
3. **who-iris interface terminology against WHO's own localised IRIS.** DSpace labels such as Bundle, Communities & Collections and Recent Submissions were never checked against WHO's live localised IRIS pages. A person fluent in each language has not signed off the catalogues. The blind check only confirms the meaning round-trips.
4. **qou: 3 block manifests in no chapter section** (eqly census 2026-10-04, example prop:atomic-q-reeb-universal-rho). The new validate rule reports them. qou is a math repo, so the fix (list each block in a section, or retire it to fsh-guts) needs the owner's call. Nothing in qou was changed.

## Done when

Each item is either fixed, or measured as no longer true and recorded here, or split into its own work item.
