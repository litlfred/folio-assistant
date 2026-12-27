---
name: knuth-mathematical-writing-standard
description: >-
  Audits and edits mathematical prose, definitions, theorem statements, and
  displays against the Knuth–Larrabee–Roberts mathematical writing standard
  (STAN-CS-88-1193). Use when drafting or reviewing paper folio `.md` blocks
  for left-to-right formula-prose parsing, the 'blah' formula-skimming test,
  dual complementary definitions, self-contained theorem statements, and
  automated `qa-checkers-knuth` hygiene.
uses-methodology:
  - knuth-mathematical-writing
  - trent-mathematical-writing
allowed-tools: Read Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# The Knuth mathematical writing standard

Author-facing rubric and editing workflow for the `knuth` voice skill
([`skills/voices/knuth/`](../../voices/knuth/)) and the parallel
[`knuth-mathematical-writing`](../../../methodologies/knuth-mathematical-writing.md)
and [`trent-mathematical-writing`](../../../methodologies/trent-mathematical-writing.md)
methodologies, derived from Donald E. Knuth, Tracy Larrabee, and Paul M. Roberts,
*Mathematical Writing* (`STAN-CS-88-1193`, January 1988; held in
[`library/knuth-larrabee-roberts-1988-mathematical-writing/`](../../../library/knuth-larrabee-roberts-1988-mathematical-writing/))
and the companion Trent University guide *How to write mathematics* (March 2003;
held in [`library/trent-university-2003-how-to-write-mathematics/`](../../../library/trent-university-2003-how-to-write-mathematics/)).

## 1. Division of labor with `milnor-exposition-standard`

`milnor-exposition-standard` and `knuth-mathematical-writing-standard` operate
at orthogonal scales and overlay cleanly when both voices are active:

| scale | governing standard | primary question |
|---|---|---|
| Paper, chapter, and proof architecture | [`milnor-exposition-standard`](milnor-exposition-standard.md) (`milnor`) | Does the concrete instance precede the abstraction across the reading unit (H2)? Is the tool's purpose stated before the tool (H3), and proof strategy before execution (H6)? |
| Sentence, clause, formula, and symbol integration | `knuth-mathematical-writing-standard` (`knuth`) | Can a reader parse every mixed English-and-TeX sentence left-to-right without backtracking, symbol collisions, or homework-style formula lists? |

Never blend the two into an uncited composite score: report `expo-milnor-clarity`
findings against Milnor's eight hallmarks and `knuth` findings against their
cited `STAN-CS-88-1193` rules and automated checkers.

## 2. Five authoring and editing passes on a `.md` block

Run these five checks whenever drafting or revising a mathematical block:

1. **Formula–prose boundary pass (§1.1–1.4, §1.23).**
   - Insert an English word between any two distinct inline formulas (`Consider
     $S_q$, where $q < p$`, never `Consider $S_q$, $q < p$`).
   - Open every sentence with an English word — typically the object's type noun
     (`The polynomial $x^n - a$ has…`, never `$x^n - a$ has…`).
   - Replace bare symbolic logic shorthand (`⇒`, `∀`, `∃`, `∋`, `\Rightarrow`,
     `\forall`, `\exists`, `\ni`) in prose clauses with English words unless the
     block's subject is formal logic itself.
   - End lead-ins before theorems, definitions, or algorithms with a complete
     sentence or a grammatical colon, and never place a colon after a bare
     verb or preposition (`let:`, `define:`, `by:`, `of:`) before a display.
2. **Clause-boundary and opening-momentum pass (§1.8, §1.17, §1.22, §1.24, §43).**
   - Retain `"that"` after *assume* and *suppose* (`Assume that $A$ is a group`)
     and retain `"then"` in `"If …, then …"` whenever the consequent opens with
     a mathematical statement (§43, p. 114).
   - Delete `"We have that"` (`We have $x = y$`) and replace `"because of the
     fact that"` with `"because"`.
   - Use `"that"` for restrictive relative clauses and `", which"` (or
     preposition + `"which"`) for non-restrictive clauses (§1.22, §38).
   - Lead section and block openings with the named subject rather than an
     inverted `"An x is y"` copula or stacked noun-as-adjective chains (§1.24,
     §1.26).
3. **The `"blah"` skimming, logical-role signpost, and forward-equality pass (Knuth §1.10, §1.13; Trent pp. 1–2).**
   - Mentally replace every non-trivial inline and displayed formula by `"blah"`
     and read the block aloud. Every sentence must remain grammatical and convey
     how each step connects to the next; bare stacks of displays fail immediately.
   - Prefix every assertion in a proof with an explicit **logical-role signpost**
     naming whether it is a hypothesis (*Assume that…*, *Let…*), a consequence
     (*It follows that…*, *Thus…*, *Therefore…*), a contradistinction (*However…*,
     *On the other hand…*), a reminder (*Recall…*, *Observe that…*), a subgoal
     (*We want to show that…*, *We claim that…*), or a conclusion (*We conclude
     that…*; Trent pp. 1–2, K17).
   - Prove identities $A = B$ in a single **forward-chained equality**
     $A = \cdots = B$ (matching Lean 4 `calc`), never by writing the target
     $A = B$ first and reducing downward to $1 = 1$ (Trent p. 2, K18).
4. **Dual-definition and self-contained-statement pass (§1.5, §1.11).**
   - State load-bearing definitions twice in complementary ways — pairing the
     symbolic construction with a verbal or extremal characterization — and
     introduce every variable on first appearance.
   - Make `theorem`, `proposition`, `lemma`, and `corollary` blocks
     self-contained so a reader landing directly on the statement via blueprint
     or cross-reference need not scan earlier prose for ambient hypotheses
     (cross-reference numbered equations or definitions explicitly when needed).
5. **Mechanical QA verification.**
   - Run the deterministic Knuth checkers on the edited `.md` file(s):
     ```bash
     bun run folio-assistant-sci/pipeline/qa-checkers-knuth.ts --strict <path-to-block.md>
     ```
   - Also delegate multi-tier subscript refactoring to
     [`notation-and-subscript-economy`](notation-and-subscript-economy.md),
     complex proof trees to
     [`lamport-structured-proof-authoring`](lamport-structured-proof-authoring.md),
     algorithm blocks to
     [`algorithm-and-literate-exposition`](algorithm-and-literate-exposition.md),
     and pre-review falsification checks to
     [`mathematical-refereeing-audit`](mathematical-refereeing-audit.md).
