---
# folio-assistant-4xh5
$schema: bean/1.0.0
title: 'PROV-O held text vs W3C Document License: owner ruling on per-section split and derived summaries'
status: draft
type: task
priority: normal
tags:
    - owner-decision
    - licence
created_at: 2026-12-05T09:21:03Z
updated_at: 2026-12-05T09:21:03Z
---

## Why
(Follows work item `folio-assistant-scfh` in the folio-assistant-core store, which is completed.)

Open question from issue litlfred/folio-assistant#1614 (PR #1744), never answered. `cat-harness/library/corpus/kg/w3c-2013-prov-o` holds the PROV-O Recommendation text in full. Its licence is the older W3C Document License (`LicenseRef-W3C-Document-License`), which permits verbatim copies of the document or portions of it in any medium, with link, notice and status kept, and grants NO right to modify. The entry's `licence.json` records the reading that splitting the text into per-section files counts as "portions" and "any medium", explicitly so the owner can overrule it.

New since the question was asked: the entry now also carries `summaries.json` and `vector-labels.json`. A summary is arguably a derivative, which this licence does not grant. ODRL 2.2 and JSON-LD 1.1 are under the newer W3C Software and Document License, which permits modification, so they are not affected.

## Decision needed from the owner (litlfred)
1. **Keep the text held; drop or exempt the derived summaries** for this entry (recommended). The verbatim per-section split stands as "portions", and `summaries.json` is regenerated empty or excluded for `LicenseRef-W3C-Document-License`.
2. **Keep as is**: accept the per-section split and the summaries; record the owner's ruling in `licence.json`.
3. **Switch to `referenced`**: keep identity, sha256 and outline but no text. This would also require the `prov-o-provenance` methodology node to stop quoting the held text.

Default if no answer: unchanged (option 2 de facto), with this work item left `draft`.

## Done when
- [ ] Owner chose 1, 2 or 3
- [ ] `licence.json` records the ruling and its date
- [ ] `check:source-licence`, `check:l1-complete` and `library-ref.test.ts` pass
