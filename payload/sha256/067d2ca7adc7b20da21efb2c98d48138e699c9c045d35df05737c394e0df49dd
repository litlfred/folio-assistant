---
# folio-assistant-1s1i
$schema: bean/1.0.0
title: 'Foreign instances'' skill I/O contracts: store their publication $id in source (--write-ids / --check beyond the host)'
status: todo
type: task
created_at: 2026-12-05T09:18:12Z
updated_at: 2026-12-05T09:18:12Z
---

Follow-up of `folio-assistant-4ak5` (archived) and litlfred/folio-assistant#2204 / #2224. Filed at handover by session_01BccmnVFbtRpKxM39kyVw9q, 2026-12-05.

## What is missing
Since #2204, every published instance writes its skill I/O contracts under `<stub>/schema/skills/…`, with `$id` minted at publish time under the instance's publication identity.

But the **source** contract files in foreign instances carry no stored `$id`. `harness-schema-export.ts --write-ids` (`writeSkillIoIds`) and `--check` (`staleSkillIoIds`) still cover the HOST only.

## Why it matters
- A consumer reading a foreign instance's source tree sees contracts with no identity.
- `--check` cannot catch a foreign contract whose stored id drifted from its published one, because none is stored.

## Done when
- [ ] decide whether foreign source contracts should carry their publication-identity `$id`, written by `--write-ids`. Note the smart-base case: its identity is `http://smart.who.int/base/...`, the publication identity, not this site's staging URL; see instance-publication §"Three questions that must not be merged".
- [ ] if yes: extend `writeSkillIoIds` / `staleSkillIoIds` to each planned instance. Each instance's repository then commits its own ids; the code now lives in `cat-harness-tools`.
- [ ] a test over a fixture instance; the host output stays byte-identical
