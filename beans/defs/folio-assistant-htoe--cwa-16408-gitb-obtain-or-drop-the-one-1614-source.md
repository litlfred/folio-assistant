---
# folio-assistant-htoe
$schema: bean/1.0.0
title: 'CWA 16408 (GITB): obtain or drop — the one #1614 source never ingested'
status: draft
type: task
priority: low
tags:
    - owner-decision
created_at: 2026-12-05T09:21:03Z
updated_at: 2026-12-05T09:21:03Z
---

## Why
(Follows work item `folio-assistant-scfh` in the folio-assistant-core store, which is completed.)

Left over from issue litlfred/folio-assistant#1614 item 4 (deck methodology sources), source 7. Work item `y4uj` closed without it: CEN CWA 16408:2012 (GITB, Global eBusiness Interoperability Test Beds) was never obtained. ftp.cen.eu, standards.cencenelec.eu and web.archive.org are refused by the proxy, and GitHub code search finds no copy. A `referenced` entry needs the sha256 of a document we actually hold, so no entry was made rather than a fabricated one.

## Decision needed from the owner (litlfred)
1. **Upload the PDF** (recommended) to `uploads/`; an agent then ingests it, held or `referenced` per CEN's licence (likely `referenced`, as with OMG BPMN/DMN).
2. **Drop it**: the ITB README (`ISAITB/gitb`) already stands in for GITB; scrap this work item with that reason.
3. **Allow a host**: add a CEN download host to the environment allowlist, if CEN serves the CWA free.

Default if no answer: stays `draft`; nothing is ingested.

## Done when
- [ ] Owner chose 1, 2 or 3
- [ ] If 1 or 3: entry under the library group placement apcg decided, with sha256, outline and licence recorded; `check:l1-complete` and `check:source-licence` pass
