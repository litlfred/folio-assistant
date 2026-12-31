# bean-coordination — see `cat-harness/work-plan/skills/work-plan/`

**This is a stub. The skill lives in the `kg` graph, not here.**

`skill_fetch("bean-coordination")` serves
[`work-plan/skills/work-plan/bean-coordination.md`](../../../cat-harness/work-plan/skills/work-plan/bean-coordination.md)
— `LOCAL_PACKAGES` in `src/tools/skill-fetch.ts` holds `sdlc/skills/sdlc-core` and
no `.claude/skills/local` entry.

A 62-line hand-authored copy sat here until 2026-09-19. It described *itself* as
"the generic source of truth" from which downstream repos sync, which was
measurably wrong for the reason above, and it lacked
§"A claim is branch-local" — the rule that a claim announces rather than
reserves, after two sessions claimed one [work item](https://litlfred.github.io/cat-harness/v0/ns/WorkItem) 61 seconds apart and shipped two
PRs for it. Its `## Lifecycle of a coordinated work item`, including the rule
that stopping mid-flight leaves the work item `in-progress` with a note on where you
got to, was ported into the servable copy first; nothing was dropped. Bean
`tdmg`.

Same discipline as `CLAUDE.md` and `GEMINI.md`: one source of truth, thin
pointers to it. Do not re-add content here — edit the skill.
