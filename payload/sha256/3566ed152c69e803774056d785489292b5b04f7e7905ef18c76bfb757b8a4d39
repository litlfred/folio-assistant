---
# folio-assistant-ekvw
$schema: bean/1.0.0
title: 'Public-Zod rule: keep the literal *Schema suffix, or require PascalCase? (owner decision)'
status: todo
type: task
created_at: 2026-12-05T09:18:12Z
updated_at: 2026-12-05T09:18:12Z
---

Follow-up of `folio-assistant-4ak5` (archived) and litlfred/folio-assistant#2204. Filed at handover by session_01BccmnVFbtRpKxM39kyVw9q, 2026-12-05.

## Context
The owner ruled on 2026-10-05, option C: an instance's public schemas are every exported Zod const whose name ends in `Schema`. That is implemented as `PUBLIC_SCHEMA_EXPORT = /Schema$/` in `cat-harness-tools/scripts/harness-schema-export.ts`.

The suffix is matched literally, so a Zod value exported as `notASchema` would also be published. The implementing session raised this, and it was never put to the owner.

## Options
- **A. Keep the literal suffix** (status quo). Simple and predictable, but a lowercase or compound name ending in `Schema` counts.
- **B. Require a PascalCase name ending in `Schema`,** e.g. `/^[A-Z][A-Za-z0-9]*Schema$/`. This matches every schema exported today, measured in #2204's dry run (120 schemas, all PascalCase), and excludes `notASchema`-style names.
- **C. Opt-in marker** (e.g. a `@public-schema` JSDoc tag). This was offered on 2026-10-05 and the owner chose C there instead, so it is not recommended again.

Recommended: B. It keeps the owner's "every exported *Schema" intent and closes the accidental case. Measure first that B renders exactly the same set.

## Done when
- [ ] the owner picks A or B
- [ ] if B: the regex is changed, a fixture test covers `notASchema`, and the dry-run count is unchanged (120 on 2026-10-05, re-measured now)
