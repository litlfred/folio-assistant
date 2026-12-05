---
# folio-assistant-q7sk
$schema: bean/1.0.0
title: 'skill_fetch: the tool description names a `folio-assistant` package that does not exist'
status: todo
type: bug
priority: low
created_at: 2026-12-05T12:00:00Z
updated_at: 2026-12-05T12:00:00Z
---

## What

`cat-harness-tools/src/tools/skill-fetch.ts` (line 159 at 2f17e8f, the pin in
folio-assistant's `index.lock.json`) describes the tool to every MCP client as
serving `package_name 'folio-assistant' = agent skills`. No package has that
name. `LOCAL_PACKAGES` is built by discovery, and it held none when this was
found on 2026-10-01 (session_019Zha4Wg8QG3TZTWMSmHqgU, w2gr step 2, #1738). An
agent that follows the description gets "Unknown package".

#1738 already fixed the neighbouring `package_name` parameter: its list of
packages is now generated from `LOCAL_PACKAGES`. The tool's top-level
description was left as it was because the defect predated that PR.

## Done when

- [ ] The top-level `skill_fetch` description names no package by hand, or
  names only packages that discovery returns. Building it from `LOCAL_PACKAGES`
  like the parameter would be the drift-proof form.
- [ ] A test fails if the description names a package that discovery does not
  return.

## Not in scope

The `default("folio-core")` on `package_name`. That package still exists, and
`locateLocalSkill` falls back to the skill's actual holder.
