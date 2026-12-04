---
# folio-assistant-zoxb
$schema: bean/1.0.0
title: 'referenced.json: add a web-publication source variant'
status: todo
type: task
priority: normal
created_at: 2026-12-04T08:10:00Z
updated_at: 2026-12-04T08:10:00Z
parent: folio-assistant-mpi3
tags:
    - chunk-capacity
---

Schema change. `folio-referenced-source/v1` supports a file source (needs sha256) or a published package. The 25 chunk-capacity sources (web pages and DOIs read without bytes) used `published` and put the slug in `package_id`. Add a `web` variant (url, doi?, read_at, read_via) and migrate those 25.

_2026-12-04T08:10:00Z_ — Filed by thread "Miller's law for classification and UI" (https://claude.ai/code/project/chan_011bkBLBMGfXd4kzKFRJBWKu?thread=cmsg_011bkBLBMGfXd4kzKFRJBWKu7yuJZFzps1eaW3vdjyB2B9). Owner, 2026-12-04: "if process/methodologies papers find things interesting bean up to do skills/tools etc."
