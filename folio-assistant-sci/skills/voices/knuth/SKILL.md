---
name: voice-knuth
description: >
  Applies and audits the Knuth mathematical writing voice across 20 cited micro-grammar, proof-module, and notation rules from STAN-CS-88-1193 and the companion Trent mathematical writing guide. Use when drafting, editing, or reviewing mathematical prose, definitions, theorem statements, proof modules, or displays.
uses-methodology:
  - knuth-mathematical-writing
  - trent-mathematical-writing
allowed-tools: Read Grep Glob
---

# Knuth mathematical writing standard

The voice synthesized from Donald E. Knuth, Tracy Larrabee, and Paul M. Roberts,
*Mathematical Writing* (Stanford Computer Science Report `STAN-CS-88-1193`,
January 1988; `library/knuth-larrabee-roberts-1988-mathematical-writing`) and
the companion Trent University guide *How to write mathematics* (March 2003;
`library/trent-university-2003-how-to-write-mathematics`): every rule cites its
exact section, page, and verbatim passage in `library/`. The parallel
methodology nodes are `knuth-mathematical-writing` and
`trent-mathematical-writing`, and the companion authoring rubric is
`knuth-mathematical-writing-standard`.

## How this voice composes with `milnor`

Voices are overlays, not mutually exclusive tracks. When a mathematical folio
activates both `milnor` and `knuth`:

- **`milnor`** governs **macro-architecture** across a paper, section, or proof:
  whether the opening is a tight summary rather than preamble, whether concrete
  motivation precedes abstraction at paper scale, and whether proof strategy is
  announced before execution.
- **`knuth`** governs **micro-grammar and symbolic readability** inside each
  block: how English clauses and mathematical expressions interlock on a single
  left-to-right reading pass, how index domains and subscript budgets stay flat,
  and how displayed formulas punctuate inside sentences.

## What this file is, against `voice.json`

`voice.json` beside this file holds the twenty cited rules, their instinct-trap
warnings, and their lexical patterns. **This instruction body never enumerates
or paraphrases those rules** (`check:voice-skills` enforces zero duplication).
Inspect `voice.json` directly or run `bun run cat check:voices` before drafting
or reviewing.

## Authoring

Before writing a block, read every entry in `voice.json` marked
`counterintuitive: true` alongside its `commonError`. Those entries cover the
places where blackboard or homework habits produce malformed mixed prose —
retrofitting index depth, sentence openings, or display punctuation after a
Lean declaration is already wired up costs several times more than drafting
cleanly on the first pass.

## Review and QC

Upheld findings must cite the exact `libraryId`, `sectionId`, and `pages`
recorded on the rule's `source` object and verify the context in the resolved
`library/` section file. When a passage legitimately falls under an exception documented in the
source (for example, formal-logic formulas in a section whose subject is formal
logic itself, or literal symbol strings in quotation marks), record the scope
exception rather than mangling the mathematics.

## QA

The mechanical layer combines two surfaces:

1. **Voice overlay patterns and orthography pairs** declared on `voice.json`,
   yielding the overlay criterion `voice-overlay-knuth` at `overlaySeverity`.
2. **Fence- and math-mode-aware structural QA checkers** in
   `pipeline/qa-checkers-knuth.ts` (`qa-checkers/knuth-*.json`), which parse
   Markdown fences and TeX math delimiters before testing prose-vs-formula
   boundaries and multi-level subscript nesting.
