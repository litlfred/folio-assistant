---
# folio-assistant-d2jo
$schema: bean/1.0.0
title: 'Owner hand-off: send the RA "actor" public comment to WHO and file the SMART Base persona issue upstream'
status: todo
type: task
priority: normal
created_at: 2026-12-05T09:16:25Z
updated_at: 2026-12-05T09:16:25Z
---

Carried over from folio-assistant-5blc (completed, archived), whose last done-when item was never ticked: "owner sends the RA comment and files the SMART Base issue". Issue #1984 was closed 2026-10-26.

Owner ruling 2026-10-03 (relayed from session_015Q15h1fg2Hh9MJXfAqr4h7): "1. F-A mapping, 2. Draft RA comment, 3. SMART Base proposal". (1) was applied in PR #1985. (2) and (3) are drafted and were NEVER sent:

- litlfred/smart-base findings/ra-actor-comment.md: a public comment on WHO's Reference Architecture and Guidance for DPI-H, DRAFT V1.0. The draft uses "actor" in two senses (§3.7.2 line 1015, an abstract role; §4.3.2 lines 286-287, participants plus "the roles they play"), and its glossary has no entry for the term. The comment asks for a glossary entry, for "participants" in §4.3.2, and for a link from the SMART example to the §3.7.2 model.
- litlfred/smart-base findings/smart-base-persona-issue.md: an issue draft for WorldHealthOrganization/smart-base. It asks SMART Base to state that a generic persona is a role, and that a DAK.Persona.System.* is realised by deployed systems (RA §3.7.2). Text-only change. Checked 2026-12-05: not filed upstream (GitHub search on WorldHealthOrganization/smart-base for persona/role returned no issues).

An agent must NOT post either one. Both go out under the owner's name to external parties.

Before sending: the RA draft may have moved past DRAFT V1.0 since 2026-10-03. Re-check the line and page citations against the current WHO version, if there is one.

## Done when
- [ ] the owner has sent the RA comment, or decided not to (record which)
- [ ] the owner has filed the SMART Base issue, or decided not to (record the upstream issue URL, or the reason)
- [ ] smart-base/findings/dth-terms.md proposal statuses updated to match (drafted -> sent / filed / withdrawn)
