#!/usr/bin/env bun
/**
 * refresh-authors-note.ts — keep a paper's Lean-coverage numbers live.
 *
 * A paper's note on its formalisation advertises how much of it is
 * Lean-formalised: how many provable claims are sorry-free, and how many of
 * the paper's own (primary) open conjectures are class-axiomatised. Those
 * numbers drift every time a proof lands or a conjecture is added, so they
 * are never hand-typed. This script recomputes them from the live content
 * tree (`lean-coverage.ts`) and rewrites the numeric spans in the note.
 *
 * Usage:
 *   bun run folio-assistant-sci/scripts/refresh-authors-note.ts [--paper P]
 *       [--note REL] [--witness REL] [--check]
 *
 *   --paper    the paper (default: the folio's sole paper)
 *   --note     the note, relative to the paper's directory
 *              (default: introduction/authors-note.md)
 *   --witness  also write a timestamp-free JSON snapshot of the numbers here,
 *              relative to the paper's directory (default: none)
 *   --check    write nothing; exit 1 when the note is stale
 *
 * Each rule below finds one bold span in the note. A span that is MISSING is
 * not drift: the note's structure changed, so that number is no longer
 * maintained. Both modes refuse then, rather than report success.
 *
 * Definition of the advertised numbers (see lean-coverage.ts):
 *   - provable sorry-free / total: theorem+lemma+proposition+corollary
 *     blocks whose resolved .lean (sibling or lean.ref library file) is
 *     sorry-free, over all such blocks.
 *   - primary open conjectures: the paper's OWN root conjectures, excluding
 *     famous external problems (tag `tier:famous`) and those conditional on
 *     another conjecture. Class-axiomatised = carries a Lean `class`.
 *
 * Merged from litlfred/qou's fork (bean qou-aq9i, T11): the fork's rules,
 * missing-span refusal and witness, with the note and witness paths as
 * options; this file's earlier imports did not resolve from the platform.
 */

import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { folioDir } from "@litlfred/cat-harness-tools/schemas/kg/cat-harness.js";
import { findContentRepoRoot, findPapers, soleFolioPaper } from "@litlfred/cat-harness-tools/pipeline/repo-root.ts";
import { paperArg } from "@litlfred/cat-harness-tools/pipeline/cli-args.ts";
import { computeStats } from "./lean-coverage.ts";

type Stats = ReturnType<typeof computeStats>;

/** Each rule locates a numeric span in the note and supplies its live value. */
interface Rule {
  name: string;
  re: RegExp;
  make: (s: Stats) => string;
}

const RULES: Rule[] = [
  {
    name: "provable-sorry-free",
    re: /\*\*[\d,]+ of [\d,]+ \([\d.]+%\) provable claims\*\*/,
    make: (s) =>
      `**${s.provable.sorry_free} of ${s.provable.total} ` +
      `(${s.provable.percent_sorry_free}%) provable claims**`,
  },
  {
    name: "primary-conjectures",
    re: /\*\*\d+ primary open conjectures\*\*/,
    make: (s) => `**${s.conjectures.primary} primary open conjectures**`,
  },
  {
    name: "primary-class-axiomatised",
    re: /\*\*\d+ \([\d.]+%\) are class-axiomatised in Lean\*\*/,
    make: (s) =>
      `**${s.conjectures.primary_class_axiomatized} ` +
      `(${s.conjectures.percent_primary_class_axiomatized}%) ` +
      `are class-axiomatised in Lean**`,
  },
];

function opt(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function main(): number {
  const check = process.argv.includes("--check");
  const repoRoot = findContentRepoRoot();
  const folioRoot = folioDir(repoRoot);
  const paper = paperArg() ?? soleFolioPaper(repoRoot);
  if (!paper) {
    const found = findPapers(repoRoot);
    console.error(
      found.length === 0
        ? `no paper found under ${folioRoot}; run from a folio checkout, or pass --paper`
        : `this folio has ${found.length} papers (${found.join(", ")}); pass --paper to choose one`,
    );
    return 2;
  }
  const paperDir = join(folioRoot, paper);
  const note = join(paperDir, opt("--note") ?? join("introduction", "authors-note.md"));
  const witnessRel = opt("--witness");

  const stats = computeStats(paper, folioRoot);
  const before = readFileSync(note, "utf-8");

  let after = before;
  const problems: string[] = [];
  const missing: string[] = [];
  for (const rule of RULES) {
    const want = rule.make(stats);
    const m = after.match(rule.re);
    if (!m) {
      const line = `  ✗ ${rule.name}: no span matching ${rule.re} found in ${note}`;
      problems.push(line);
      missing.push(line);
      continue;
    }
    if (m[0] !== want) {
      problems.push(`  ✗ ${rule.name}: note says "${m[0]}" but live is "${want}"`);
    }
    // Function replacer: `want` verbatim, with no `$` special-pattern expansion.
    after = after.replace(rule.re, () => want);
  }

  if (check) {
    if (problems.length) {
      console.error("Lean-coverage numbers in the note are STALE:");
      console.error(problems.join("\n"));
      console.error("\nRun: bun run folio-assistant-sci/scripts/refresh-authors-note.ts (with the same options, without --check)");
      return 1;
    }
    console.log("Lean-coverage numbers in the note are current.");
    return 0;
  }

  if (missing.length) {
    console.error("cannot refresh, rule span(s) missing from the note:");
    console.error(missing.join("\n"));
    return 1;
  }

  if (after !== before) writeFileSync(note, after);
  console.log(
    `note refreshed: ${stats.provable.sorry_free}/${stats.provable.total} ` +
      `provable sorry-free (${stats.provable.percent_sorry_free}%); ` +
      `${stats.conjectures.primary} primary conjectures, ` +
      `${stats.conjectures.primary_class_axiomatized} class-axiomatised ` +
      `(${stats.conjectures.percent_primary_class_axiomatized}%).`,
  );
  if (after !== before) console.log(`  wrote ${note}`);
  if (witnessRel) {
    // Timestamp-free, so the snapshot is stable for CI diffing.
    const { generated_at: _generatedAt, ...stable } = stats;
    const witness = join(paperDir, witnessRel);
    writeFileSync(witness, JSON.stringify(stable, null, 2) + "\n");
    console.log(`  wrote ${witness}`);
  }
  return 0;
}

if (import.meta.main) process.exit(main());
