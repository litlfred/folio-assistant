---
name: math-readability-editing
description: >-
  The math half of the harness's readability-editing: math-specific style
  checks, the blueprint and formal-proof index cross-checks, and the
  mandatory TeX snippet validation after editing a paper folio's blocks.
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Math readability editing

The harness skill `readability-editing` (`skill_fetch readability-editing`)
reviews any folio's prose for flow, definitions, forward references,
spelling, clarity and consistency. A paper folio carries math and a formal
layer, so a readability pass over it also runs these checks.

## Style

- Spelling checks include common LaTeX-adjacent typos.
- Technical terms may be introduced with `\emph{...}` on first use.
- Sentences do not begin with a mathematical symbol.
- Notation follows the project's notation register, for example bold vs.
  calligraphic for distinct kinds of object; deviations are flagged.
- Displayed equations ending a sentence include a period inside the
  environment.
- Forward-reference hygiene applies to lemmas, theorems and propositions:
  no example, remark or definition references one that has not been stated.
- Sentence-level formula–prose integration, subscript depth (`<= 2`), and the
  `"blah"` formula-skimming pass follow
  [`knuth-mathematical-writing-standard`](knuth-mathematical-writing-standard.md)
  and [`notation-and-subscript-economy`](notation-and-subscript-economy.md)
  (`bun run folio-assistant-sci/pipeline/qa-checkers-knuth.ts --strict <block.md>`).

## Opening & Key-Results Approachability Rule (No Cold Jargon or Audit-Speak)

Opening summary, overview, and key-results blocks (`0.0` blocks, paper and
chapter introductions, and executive result tables) are the entry point for an
outside mathematician or physicist who knows neither the paper's later notation
nor the repository's working vocabulary. Apply all four rules below as hard
readability gates on every opening block:

1. **No `Status:` / `Class:` audit-speak fragments in prose.** Never paste
   sidecar, ledger, or work-tracker tag fragments (`Status: proved.`,
   `Status: scan-selected.`, `Class: conditional.`, `Gate: open.`) into
   introductory prose or list items. Epistemic precision remains mandatory
   ([`claim-status-discipline`](claim-status-discipline.md)), so weave the exact
   status (`proved`, `conditional on ...`, `selected across a finite parameter
   scan`, `open`) into complete, natural English sentences:
   - *Reject:* `Proton-to-electron mass ratio: 0.08 ppm. Status: proved from the post-\tau trace on a selected cell.`
   - *Write:* `From the trace invariant of the two-dimensional representation introduced in §2, we prove a closed formula for the model's proton-to-electron mass ratio that agrees with the measured value to 0.08 parts per million (0.000008%, within 0.4 experimental standard deviations); selecting the discrete cell itself remains conditional on the finite scan in §4.`
2. **Zero undefined forward symbols or internal project slang (`Milnor H2 & H3`).**
   Opening blocks may not drop undefined forward notation (for example
   `$\dim\tau(V)=2$` before `$V$` and `$\tau$` are defined) or repository
   shorthand (`a selected cell`, `mass tower`, `post-$\tau$ trace`, `anchor
   slot`, `witness row`). Per
   [`milnor-exposition-standard`](milnor-exposition-standard.md) **H2 (Concrete
   before abstract)** and **H3 (Why before what)**, state the concrete
   geometric or physical picture and the problem being solved in plain
   mathematical English *before* naming the formal machinery or pointing to the
   later section that defines it.
3. **Pair precision jargon (`ppb`, `ppm`, `$\sigma$`) with plain unit-free
   intuition.** Never leave bare metrological abbreviations (`0.4 ppb`,
   `12 ppm`, `1.8$\sigma$`) to carry an empirical comparison on their own. On
   first use—and in every key-results summary—pair them with plain scale and
   uncertainty context (`parts per billion`, `parts per million`, `%` relative
   error, `within measurement uncertainty`, or `exceeding measurement
   uncertainty by a factor of ...`) so readers from pure mathematics or
   adjacent fields immediately grasp what agrees and what misses.
4. **Timeless present — never narrate older/superseded failures of the current
   paper (external literature distinct).** Readers of a published monograph care
   about the **current** model and its **current** live comparison with
   experiment (including live open misses of the current model), never the
   authors' discarded drafts or deprecated internal iterations (see also
   [`paper-voice-audit`](paper-voice-audit.md)):
   - **Forbidden (One-Voice failure):** Narrating deprecated internal
     prototypes, abandoned approximations, or earlier failures of *the current
     paper* inside `.md` prose or key-results summaries—for example,
     *"reproduces binding to $4.8\%$, improving on an earlier one-dimensional
     chain that under-predicted heavy binding by $69\%$"*, *"replaces an earlier
     two-parameter ansatz"*, or *"the older relation in this model"*. Internal
     revision history belongs exclusively in `.ts` `authorNotes`, commit
     messages, or audit logs.
   - **Permitted (External literature contrast in remarks):** Contrasting the
     live construction with **external** published models or historical failures
     in the literature—for example, Kelvin's 1867 vortex-atom instability
     `\cite{thomson1867vortexatoms}`, Bethe–Weizsäcker liquid-drop fits, or
     Doplicher–Haag–Roberts symmetric categories
     `\cite{doplicher-haag-roberts1971}`—is legitimate scholarly context and
     belongs in `remark` blocks or literature-comparison prose with explicit
     `\cite{...}` attribution.

**Cold-reader gate before signing off an opening block:** verify that (a) an
outside reader can state from the block alone what mathematical object is built
and where empirical comparison enters, (b) zero colon-delimited `Status:` /
`Class:` fragments remain, (c) every symbol, coined phrase, and precision unit
is either defined inline in plain terms or replaced by the concrete concept it
stands for, and (d) zero sentences narrate superseded drafts or earlier failures
of the current paper.

## Blueprint and formal-proof cross-checks

- Every `\label{def:foo}` / `\label{thm:foo}` in chapter files should have a
  corresponding entry in the project's blueprint or formal index where one
  exists. Flag missing entries as minor issues.
- If a theorem is described as "proved" or "established", verify that the
  corresponding formal-proof index marks it complete, or flag that it does
  not yet.

## Editing math in `.md` blocks

Content uses inline math `$...$`, display math `$$...$$` and cross-references
`[text](#label)`, which render as `\hyperref[label]{text}` in LaTeX. Preserve
these conventions when editing; do not convert to raw LaTeX. The rules are in
`math-md-authoring`.

## TeX snippet validation (mandatory after edits)

After editing any `.md` file, run the TeX snippet validator on changed files:

```bash
bun run folio-assistant-sci/pipeline/validate-tex.ts --file <path-to-changed.md>
```

This uses **remark + remark-math** to parse the markdown AST and extracts all
TeX snippets (`$...$`, `$$...$$`, ` ```tex ``` ` blocks), then validates each
via **unified-latex** AST parsing. Fix any errors before considering the edit
complete.

Common issues:

- Unbalanced braces in inline math
- Non-math environments inside `$$...$$` blocks
- Malformed macros in ` ```tex ``` ` fenced blocks

## Fallback participation

When the editor's content-change fallback runs a readability pass after
proof files or `.tex` files changed, this skill runs with it.
