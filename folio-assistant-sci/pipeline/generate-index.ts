#!/usr/bin/env bun
/**
 * Generate the Index of Definitions markdown.
 *
 * Walks all chapters and collects labelled blocks of provable kinds
 * (definition, theorem, proposition, lemma, corollary, conjecture),
 * then writes a markdown table with links to each block's location.
 *
 * Usage:
 *   bun run folio-assistant-sci/pipeline/generate-index.ts [paper-name]
 */

import { BLOCK_KIND_NODES } from "@litlfred/cat-harness-tools/schemas/content/block-kinds.js";
import { folioDirDeferred } from "@litlfred/cat-harness-tools/schemas/kg/cat-harness.js";
import { writeFileSync } from "fs";
import { join} from "path";
import { findContentRepoRoot } from "@litlfred/cat-harness-tools/pipeline/repo-root.ts";
import { requirePaper } from "@litlfred/cat-harness-tools/pipeline/repo-root.ts";
import type { Section, SectionRef } from "@litlfred/cat-harness-tools/schemas/types.ts";
import { paperArg } from "@litlfred/cat-harness-tools/pipeline/cli-args.ts";

// Was rooted at this file's own location, which is the PLATFORM — but every
// path below is folio content. `findContentRepoRoot()` walks up from cwd;
// it must not use `import.meta.dir`, which resolves back through a folio's
// `folio-assistant/` symlink to the platform.
const REPO_ROOT = findContentRepoRoot();
const folioDirOf = folioDirDeferred(REPO_ROOT, import.meta.url);
// Was a hardcoded folio paper name in PLATFORM code; see `requirePaper`.
// `--paper <name>`, falling back to a positional. The flag is the convention
// this file's siblings use (`extract-status-sections.ts`), and four of them
// CANNOT take a positional because their argv[2] is already an output path.
// The positional fallback is kept because `main` landed that form here and
// callers may rely on it -- for this script argv[2] is free, so both work.
const _paperArg = paperArg() ?? process.argv[2];
const PAPER_NAME = requirePaper(_paperArg);
const PAPER_DIR = join(folioDirOf(), PAPER_NAME);
/**
 * Where the index goes, relative to the paper's directory (`--out`; default
 * `index-of-definitions/definition-index.md`), and how each kind's heading is
 * written (`--headings h2|bold`; default `h2`). A folio that keeps the index
 * as one block's text inside an enclosing section (litlfred/qou keeps it at
 * `notation/definition-index.md`) needs bold lines, not new sections; without
 * these options its copy was never refreshed and went stale (qou bean qou-bb2z).
 */
function optArg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const INDEX_MD = join(PAPER_DIR, optArg("--out") ?? join("index-of-definitions", "definition-index.md"));
const HEADINGS = optArg("--headings") ?? "h2";
if (HEADINGS !== "h2" && HEADINGS !== "bold") {
  console.error(`--headings must be h2 or bold, not ${HEADINGS}`);
  process.exit(2);
}

/** A `SectionRef` is `{ name }` only; an inline `Section` carries `blocks`. */
function isInlineSection(s: Section | SectionRef): s is Section {
  return Array.isArray((s as Section).blocks);
}

/**
 * The kinds the index lists, in reading order, with their plural headings —
 * read off each discovered `folio-block-kind/v1` node (`indexRank`,
 * `headingPlural`; bean riit, step 2) rather than kept here as three lists.
 */
const INDEXED = BLOCK_KIND_NODES.filter((n) => n.indexRank !== undefined).sort(
  (a, b) => a.indexRank! - b.indexRank!,
);
const INDEXED_KINDS = new Set(INDEXED.map((n) => n.kind));
const KIND_HEADINGS: Record<string, string> = Object.fromEntries(INDEXED.map((n) => [n.kind, n.headingPlural ?? n.kind]));

interface IndexEntry {
  kind: string;
  label: string;
  title: string;
  chapter: string;
  chapterNumber: number | undefined;
  section: string;
  lean?: string;
}

async function main() {
  // Load paper manifest
  const paperMod = await import(join(PAPER_DIR, `${PAPER_NAME}.ts`));
  const paper = paperMod.default;

  const entries: IndexEntry[] = [];
  const skipped: string[] = [];

  // Auto-number chapters from manifest order: skip unnumbered ones (tabLabel set)
  let autoNum = 1;
  for (const chRef of paper.chapters) {
    const chDir = join(PAPER_DIR, chRef.dir);
    const chMod = await import(join(chDir, `${chRef.dir}.ts`));
    const ch = chMod.default;
    // Chapters with tabLabel are unnumbered (Introduction, Glossary, etc.)
    const chapterNumber = ch.tabLabel != null ? undefined : autoNum++;

    // `Section.subsections` nests arbitrarily deep. Walking only
    // `ch.sections[].blocks` silently omitted every block in a subsection --
    // e.g. `def:archimedean-realization-functor`, live and manifest-listed,
    // was absent from the index while three blocks still cited it.
    const visitSection = async (section: Section) => {
      for (const rootName of section.blocks ?? []) {
        try {
          const blockMod = await import(join(chDir, `${rootName}.ts`));
          const block = blockMod.default;
          if (!block.label || !INDEXED_KINDS.has(block.kind)) continue;

          entries.push({
            kind: block.kind,
            label: block.label,
            title: block.title || rootName,
            chapter: ch.title,
            chapterNumber: chapterNumber,
            section: section.title,
            lean: block.lean?.ref,
          });
        } catch (err) {
          // A silent skip here is how a live block leaves the index without
          // anyone noticing: the run still reports a clean "Index written",
          // just over fewer entries. Report, then continue.
          skipped.push(
            `${chRef.dir}/${rootName}: ` +
              (err instanceof Error ? err.message.split("\n")[0] : String(err)),
          );
        }
      }
      // A SectionRef (`{ name }`) carries no blocks of its own; only inline
      // subsections are walked here.
      for (const sub of section.subsections ?? []) {
        if (isInlineSection(sub)) await visitSection(sub);
      }
    };

    for (const section of ch.sections) await visitSection(section);
  }

  // Sort by kind, then alphabetically by title
  const kindOrder = INDEXED.map((n) => n.kind);
  entries.sort((a, b) => {
    const ka = kindOrder.indexOf(a.kind);
    const kb = kindOrder.indexOf(b.kind);
    if (ka !== kb) return ka - kb;
    return a.title.localeCompare(b.title);
  });

  // Group by kind
  const groups = new Map<string, IndexEntry[]>();
  for (const e of entries) {
    if (!groups.has(e.kind)) groups.set(e.kind, []);
    groups.get(e.kind)!.push(e);
  }

  // Generate markdown
  const lines: string[] = [];
  lines.push(`**${entries.length}** indexed entries across ${groups.size} categories.\n`);

  for (const kind of kindOrder) {
    const group = groups.get(kind);
    if (!group) continue;

    // Naive `+ "s"` produced "Corollarys"; a consonant + `y` pluralises to
    // `ies`. This heading is the only place the kind is shown to a reader,
    // and definition-index.md is REGENERATED on every run -- so a hand-fix
    // to that file is erased, and this is the only durable fix site.
    const kindTitle = KIND_HEADINGS[kind]
      ?? kind.charAt(0).toUpperCase() + kind.slice(1)
         + (/[^aeiou]y$/.test(kind) ? "" : "s");
    lines.push(HEADINGS === "bold" ? `**${kindTitle}**\n` : `## ${kindTitle}\n`);
    lines.push("| Label | Title | Chapter | Lean |");
    lines.push("|-------|-------|---------|------|");

    for (const e of group) {
      const chLabel = e.chapterNumber != null ? `Ch ${e.chapterNumber}` : e.chapter;
      const leanCol = e.lean ? `\`${e.lean}\`` : "—";
      lines.push(`| [${e.label}](#${e.label}) | ${e.title} | ${chLabel} | ${leanCol} |`);
    }
    lines.push("");
  }

  if (skipped.length) {
    console.error(`\n${skipped.length} block(s) SKIPPED — not in the index:`);
    for (const m of skipped) console.error(`  ✗ ${m}`);
    console.error("");
  }

  writeFileSync(INDEX_MD, lines.join("\n") + "\n");
  console.log(`Index written: ${entries.length} entries → ${INDEX_MD}`);
}

main().catch(e => { console.error(e); process.exit(1); });
