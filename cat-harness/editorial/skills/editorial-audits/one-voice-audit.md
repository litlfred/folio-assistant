---
name: one-voice-audit
input: schemas/skills/shared/target.schema.json
output: schemas/skills/shared/findings.schema.json
---

# One-Voice Audit

## The voice is addressed TO the role, not carried by it

Before writing or auditing a block, resolve its audience: the role, its
`persona` in `scenarios/roles.json`, the voice profiles that address it, and
the user stories told as it.

**A block sits in a lane; the lane is a role; the role is who the prose is
for.** The audience is not restated per block, because a per-block copy can
contradict its lane and still look authoritative.

```ts
import { readRoleGraph, roleForLane } from "./schemas/role-graph";
import { loadVoices, voiceActiveIn } from "./schemas/voices";
import { readUserStories } from "./schemas/user-story";
const role = roleForLane(readRoleGraph("scenarios")!, laneName, explicitRef);
role?.persona                                             // who this reader is
loadVoices(core).filter((v) => voiceActiveIn(v, { role: role?.id })) // how to address them
readUserStories("scenarios")?.stories.filter((s) => s.role.role === role?.id) // what they came to do
```

**This file is the default.** Where a voice addresses the role, that wins;
the guidance here applies when no role has been resolved.

Voice does not follow from persona — the same reader is addressed differently
in a normative standard and in a tutorial — so it is declared as a voice
profile bound to the role (`activeIn.roles`), and the authoring agent and the
QA agent judge against that same rule; otherwise a voice finding is one
agent's taste against another's, which is unreviewable. The role names no
voice and no story: each points at the role, so one is added without editing
the role.

`bun run cat kg:audit` reports a reader role with no persona (`role-has-persona`)
or no story told as it (`role-has-story`); `bun run cat check:voices` lists the
roles with a persona that no voice addresses. System, external and acted-upon
roles are `n/a`: nothing in them reads prose.

## Role

The project speaks with **one voice**: an authoritative, scholarly,
third-person voice making claims about its subject matter.
**Scholarly voice is the default** for narrative `.md` and any
content-type sibling bodies that carry exposition — exceptions
require an explicit author marker (`tags: ["non-scholarly-voice-exception"]`
on the block's `.ts` manifest, with a `notes` field on the QA report
recording the rationale). Content types with a TeX or formal-proof layer
supply their own voice-audit refinements and link down to this skill.
Anything that breaks that voice is a
violation. Common breakages:

1. **Status markers** in body prose — `✅ Done`, `(TODO)`, `(TBD)`,
   `**Pending.**`, etc. These are work-tracker speech (content TODOs
   belong in the work-plan store, not in the published content).
2. **Emoji used as content** — `✅`, `❌`, `⚠`, `🔧`, `🚧` outside of
   tables. Even in tables, these belong only when used as compact
   comparison markers (✓ matches / ✗ diverges); never as work status.
3. **First-person work tone** — "we'll add X", "let me", "needs more
   work", "I'll fix this".
4. **Time-stamped notes** — "as of 2025-…", "after the recent push",
   "in the current draft" — signals draft state, not published authority.
5. **Unicode characters that don't compile or render reliably** — `↦` U+21A6,
   `⁻` U+207B, `√` U+221A, `─` U+2500, `✅` U+2705, etc. — outside
   fenced code when the target rendering pipeline cannot map them.
6. **AI / status-update phrasing (LLM tells)** — "Let me think about
   this", "Here's what I did", "I'll go ahead and", "Note that we
   should", "Great question", repeated First/Second/Third bullet
   cadence, over-use of "essentially" / "comprehensive" / "leverage"
   / "streamline" / "robust" / "delve into".
7. **Non-scholarly default tone** — block prose or expository sibling
   comment that drifts into lecturer cadence ("So what we're going to do is
   …"), journalistic register ("In a surprising twist, …"), or
   second-person address ("You will see that …") without explicit
   author opt-out.
8. **Block placement does not fit section/chapter** — a block whose
   topic, kind, or register is incongruent with its surrounding
   section. Symptoms: a `definition` in a "Discussion" section, a
   statement block outside its chapter's dependency chain, a `prose` block
   that introduces a topic the chapter does not subsequently cover.
9. **Deprecated notation usage** — any symbol or convention that the
   project's notation register marks as deprecated, used in place of
   its canonical form. The notation register is the authoritative
   target; a deprecated symbol appearing in content is a defect unless
   the block explicitly discusses the deprecated form.
10. **Domain-boundary mismatch** — if the project partitions its
    content into domains with declared boundaries (e.g. a generic vs.
    specialised treatment, separate model files), a block must not
    silently cross that boundary. A block on the generic side must not
    quietly specialise; a specialisation must declare itself. (Adapt
    the specific boundary rule to the project's architecture; if the
    project has no such partition, this criterion is inert.)
11. **Hedging / "exposition simplifies" framing** — the project
    derives its results from its established arguments. It does not
    need "structural argument" / "morally correct" / "essentially the
    X" / "heuristically" / "simplification for exposition" / "broadly
    speaking" / "loosely speaking" / "in some sense" / "conceptually
    analogous" patches as a substitute for the actual argument. These are
    signs that either
    (a) the argument IS in the content and the hedge is length cruft,
    or (b) the block is asserting an unsupported analogy and should be
    demoted to a remark with `interprets:` or removed. Prefer (a) —
    strip the hedge — unless the block author flags a real gap.
    Common phrases (case-insensitive, multi-word):
    - `structural argument`
    - `morally correct`, `morally a`, `morally`
    - `essentially the`, `essentially a`, `essentially zero`,
      `essentially complete`
    - `heuristically (replaced|exploitable|the)`
    - `simplification for exposition`,
      `simplifies (the )?exposition`
    - `for context`, `by way of background`,
      `broadly speaking`, `loosely speaking`, `in some sense`,
      `conceptually analogous`
    - `amounts to`, `amount(s|ed) to`,
      `(reformulated|reformulation) as`
    Exceptions: (i) the phrase IS the canonical term of art and
    removing it changes the claim (e.g. "essentially zero" inside a
    results table, or a domain term of art defined by the content type);
    (ii) the block has an explicit
    `tags: ["non-scholarly-voice-exception"]` opt-out.
12. **Internal role-to-role meta-discussions (`voice-no-internal-discussion`)** —
    narrative prose and titles must speak in the **author's voice** to the
    subject-matter reader, never as an agent addressing the **author**
    ("per owner ruling", "the author chose"), the **editor/reviewer**
    ("moved out of Chapter 3", "editorial pass", "QA sidecar/sweep",
    "detangler pass"), or the **coder/implementer** ("producer script",
    "unit tests pass", "CI gate", "float64", "mp.dps" outside declared
    `code-by-design` sections).
13. **Agent audit updates in prose (`voice-agent-audit-update`, `warn`)** —
    phrases such as "updated after the audit", "post-audit", "re-audited",
    "verified against the witness", or "reconciled against the script" trigger
    a QA warning; keep the timeless claim and move audit logs to `authorNotes`
    or QA sidecars.
14. **Subject-matter audience mismatch (`voice-subject-audience`)** —
    published blocks inherit their reader `audience` from `Paper/Document ->
    Chapter -> Section -> Block` (e.g. `mathematician`, `physicist`,
    `digital-health-technician`, `clinical-practitioner`,
    `scientific-visualization-user`) and must maintain that audience's domain
    register in the author's voice.
15. **Superseded internal drafts and earlier failures of the current work (`voice-no-internal-revision-history`)** —
    published prose is written in the timeless present about the **current**
    construction and its **current** live properties (including live open
    limitations of the current construction). Narrating deprecated internal
    prototypes, abandoned approximations, or earlier failures of *the current
    work* inside `.md` prose or summary blocks (e.g. *"improving on an earlier
    one-dimensional model that missed by 69%"*, *"replaces an earlier
    two-parameter prototype"*, *"the older relation in this work"*, *"an earlier
    draft assumed …"*) is a One-Voice failure; move self-revision history to
    `authorNotes`, commit messages, or audit logs. **External literature is
    distinct:** contrasting the live construction with *external* published
    models or historical failures in the literature is permitted in `remark`
    blocks or literature-comparison prose when accompanied by an explicit
    citation to the external source.

## When to use

- As a sub-pass of `editor` whenever content is added or edited.
- Before `prepare-merge` on any branch.
- On demand: "audit one-voice", "find status leaks", "clean up
  TODO markers".
- As the **adjudicator** for the non-automated criteria
  (`voice-scholarly-default`, `voice-ai-slop`,
  `fit-section-chapter`) dispatched by
  [`one-voice-integration-watcher`](one-voice-integration-watcher.md).
  When invoked in this mode, write a reviewer entry to the
  block's sidecar `<block>.qa.json` rather than (or in addition
  to) reporting in chat — see *§ QA report integration* below.

## Workflow

### 1. Sweep (greps)

```bash
CONTENT=content/<folio-dir>

# Status emoji + comparison markers in .md
grep -rEn "[✅❌⚠⏳🔧🚧☑☒]|✓|✗|★" "$CONTENT" --include="*.md"

# Work-tracker words (case-insensitive, word-bounded)
grep -rEni "\b(todo|fixme|xxx|wip|to-do|tbd|in progress|pending review)\b" \
  "$CONTENT" --include="*.md"

# "Done" / "Completed" as status (avoid false positives like "is done")
grep -rEn "\*\*Done\*\*|\*\*Completed\*\*|\bDONE\b|\bCOMPLETED\b" \
  "$CONTENT" --include="*.md"

# First-person work tone
grep -rEn "\b(we'll add|I'll add|let me|needs more work|note to self|we should fix)\b" \
  "$CONTENT" --include="*.md"

# Unicode chars that fail or render unreliably in target pipelines
grep -rEn "↦|⁻|√|─|✅|·|²" "$CONTENT" --include="*.md"

# Hedging / "essentially" / "morally" / "heuristically" (criterion 11)
grep -rEni \
  "structural argument|\bmorally\b|essentially (the |a |zero|complete)|heuristically (replaced|exploitable|the)|simplification for exposition|simplifies (the )?exposition|for context|by way of background|broadly speaking|loosely speaking|in some sense|conceptually analogous|amount(s|ed) to|(reformulated|reformulation) as" \
  "$CONTENT" --include="*.md"

# Superseded internal drafts / earlier failures of the current work (criterion 15)
grep -rEni \
  "improving on an earlier|replaces an earlier|earlier (draft|version|prototype|ansatz|approximation|chain|model)|older (relation|formula|version|ansatz) in this" \
  "$CONTENT" --include="*.md"

# Section / subsection / chapter TITLE coherence (chapter-scoped —
# runs on chapter manifests, not blocks): auto-split " : <tag>"
# artifacts, trailing colons, over-long / compound titles. Hard
# defects exit 1; emits a per-chapter agent worklist.
bun run pipeline/qa-section-title-audit.ts
```

### 2. Triage by category

| Category | Examples | Fix pattern |
|----------|----------|-------------|
| **A. Status leak** | `✅ Done`, `(TODO)`, `(TBD)` (with no follow-up content) | **Delete.** If the work item is still relevant, file it in the work-plan store. |
| **B. Comparison-table marker** | `✓` / `✗` in a results table (one cell wide, replaces redundant prose) | **Keep — but only in tables.** ✓/✗ in body prose → replace with words ("matches", "diverges"). |
| **C. Warning callout** | `⚠ *…*`, `**⚠ WARNING:**` | **Replace** with `**Caveat.**` or `**Warning.**` (no symbol). |
| **D. Star marker** `★` | "best fit", "preferred", "closure" | **Keep in tables when meaning is column-scoped.** In body prose → replace with explicit word. |
| **E. Unicode crash** | `↦`, `⁻`, `√`, `─`, `✅`, `·`, `²` | Replace with the target pipeline's supported notation or strip box-drawing comments. |
| **F. First-person work tone** | "we'll add", "I'll fix" | **Rewrite in passive/scholarly voice.** Often a sign the sentence shouldn't exist at all. |
| **G. Hedging** | "structural argument", "morally correct", "essentially the X", "heuristically", "simplification for exposition", "amounts to" | **Strip** if the actual argument IS in the content (most cases). **Demote** to `remark` with `interprets:` if the block is asserting an unsupported analogy. **Keep** only if (i) the phrase is a term of art or (ii) the block has `tags: ["non-scholarly-voice-exception"]`. |
| **H. Banner-in-prose** | `> **Status: ...**`, `> **Caveat (over-permissive...)...**`, `> **Status (May 2026):...**`, `> **Refined-framing note...**` | **Migrate to `authorNotes` field** on the block's `.ts` manifest. Author-tracking notes belong as metadata, not in scholarly prose. The render pipeline skips them by default; a `WITH_AUTHOR_NOTES=1` env var exposes them in working drafts. **EXCEPTION:** structural condition banners defined by the content type that are part of the statement itself are not author notes — keep in prose. |
| **I. Audit-doc reference in content** | `docs/audits/...`, `[audit](../../../docs/audits/...)`, `per audit`, `see audit doc` | **Remove.** Published content must NOT reference internal audit documents. If the audit contains a result needed in the content, promote the result to a content block and cite that block instead. Empirical observations belong in audit docs only, never in published `.md` blocks. |
| **J. Empirical fit in scholarly prose** | "within X% of [reference value]", "matches to Y ppm", "≈ Z (close to...)", "near-match", "numerical observation" | **Remove from published content.** Empirical comparisons are audit-doc material. Published content states the derived result; the audit doc records how well it matches experiment, unless the content type defines a formal precision-statement exception. |
| **K. Title coherence** | section/subsection title ending in `" : vs"` / `" : generation"` / `" : characterisation"` / `" : comparison"`; a comma-list title of 3+ concepts; a title meaningless without its chapter | **Rewrite from the section's story** — read the section's intro block, make it short + coherent against its responsible parent (project→chapter→section→subsection) and distinct from the sibling. Surfaced by `qa-section-title-audit.ts`; conventions in `one-voice-style-guide` §Title Conventions. |
| **L. Superseded internal draft / failure history** | `"improving on an earlier one-dimensional model that missed by 69%"`, `"replaces an earlier prototype"`, `"the older relation in this work"` | **Strip from `.md` prose and move to `authorNotes` / audit log.** Published prose states only the current construction and its current live properties or open limitations. **Keep (with citation) ONLY when contrasting an external published work** in a `remark` block or literature comparison. |

### 3. Apply mechanical fixes

These are safe to do without author approval:

- Delete Category A status leaks.
- Convert Category C warnings: `⚠ *X*` → `*Caveat: X*` or
  `**⚠ WARNING:** X` → `**Warning.** X`.
- Fix Category E Unicode crashes (use the target pipeline's equivalents;
  strip box-drawing).
- Replace clear-cut Category B/D markers in **body prose** (not
  tables) with words.
- Remove Category I audit-doc references from published `.md` files.
- Strip Category J empirical fits from scholarly prose (move to audit).
- Migrate Category H banners to `authorNotes` field (extract banner
  text → push as `{ kind, date?, body }` entry on the block's `.ts`
  manifest; remove blockquote from `.md`). Skip structural
  statement banners defined by the content type.
- Strip Category L self-revision / superseded-draft failure clauses from
  `.md` prose (preserve the live claim; move internal draft history to
  `authorNotes` if worth keeping; leave cited external literature
  comparisons in `remark` blocks untouched).

### 4. Kick back to author for items where:

- A `TBD` marks a **genuine open question** — author knows the
  resolution. Skill must not unilaterally delete.
- A table is so dense with `★`/`✓`/`✗` markers that replacing them
  with words would balloon the table; author should decide whether
  the compact markers are acceptable scholarly form for that table.
- Transitional phrasing inside **expository derivations** ("We have
  shown…", "It remains to verify…") that looks like work tracking but
  is actually structural — author judgement on tone.

For each kickback, post a work-plan item with:
- `targetLabel` of the affected block
- A short description of the violation
- Suggested fix or "needs author rewrite"

### 5. Output

Report back with:
- **Fixed in this pass** — file:line list of mechanical fixes applied
- **Kicked back** — work-plan entries created, requiring author attention
- **Verified clean** — files swept and clean

## QA report integration

The watcher persists every finding to the block's sibling
`<block>.qa.json` file (schema: `schemas/sdlc/block-qa.ts`).
Per-criterion staleness is keyed by SHA-256 prefix of the source
files at audit time — when the `.md` (or `.ts` / content-type sibling) is later
edited, the recorded `field_hash` no longer matches, and the
criterion is stale.

### CLI primitives

- **Sweep** — runs every automated criterion on a content root and
  writes / updates the sidecars:

  ```bash
  cd content
  bun run pipeline/qa-sweep.ts <folio-dir>/<chapter>
  ```

- **Staleness map** — reports which blocks have fresh / stale /
  missing audits per criterion:

  ```bash
  cd content
  bun run pipeline/qa-staleness.ts <folio-dir>/<chapter>
  ```

- **CI gate** — fail the build if any block has critical findings
  or no sidecar:

  ```bash
  bun run pipeline/qa-sweep.ts <folio-dir> --ci
  ```

### Multi-reviewer writes (when an agent adjudicates)

When invoked by the watcher for one of the non-automated criteria
(`voice-scholarly-default`, `voice-ai-slop`, `fit-section-chapter`),
**append** a new entry to the corresponding criterion's array.
**Never delete** prior entries. Reviewer identity must be
`{ kind: "agent", id: "one-voice-audit", version: "<model id>" }`
for agent runs and `{ kind: "human", id: "<github-login>" }` for
manual adjudications.

An entry's shape:

```json
{
  "field_hash": { "md": "<12-char-sha>", "ts": "<…>" },
  "result": "pass" | "fail" | "warn" | "n/a",
  "severity": "critical" | "major" | "minor",
  "evidence": "<file:line: verbatim quote>",
  "reviewer": { "kind": "agent", "id": "one-voice-audit" },
  "reviewed_at": "<ISO-8601 UTC>",
  "reviewed_sha": "<main HEAD at audit time>",
  "notes": "<rationale / context>"
}
```

The current verdict for a criterion is the most-recent entry whose
`field_hash` matches the present source files. Human entries
outrank agent entries; agent entries outrank script entries — but
*only* when the higher-rank entry's `field_hash` is still fresh.

## Cross-references

- [`one-voice-integration-watcher`](one-voice-integration-watcher.md) —
  the watcher that drives this skill in audit-as-sidecar mode.
- `markdown-render-check` — catches Unicode crashes and `+`-bullet
  failures *before* push; complementary preventive skill.
- `readability-editing` — broader prose tightening; one-voice is a
  subset.
- `editor` — invokes this skill as a sub-pass on content changes.
- A content type's proof-trimming skill, where it has one: for trimming
  proofs that contain work-tracker language disguised as expository
  structure. The layer that ships the content type names this skill from
  its side.
