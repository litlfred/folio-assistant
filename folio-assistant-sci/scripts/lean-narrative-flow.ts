#!/usr/bin/env bun
/**
 * lean-narrative-flow — the exposition check for a volume narrating a Lean
 * library (skill `lean-library-ingestion`, step 6, "Weave"). It fails a chapter
 * that reads like a list of formal blocks rather than a paper.
 *
 * Owner, 2026-12-04: *"now reads just like a list. We shouldn't have block.
 * Have to [alternate] theorem and definition with [prose] that explains"*, and
 * *"There should be a QA check"*.
 *
 * Rules, per chapter manifest, in reading order:
 *
 * - **bracketed** — every formal block (definition, theorem, lemma,
 *   proposition, corollary, conjecture; a proof travels with the statement
 *   before it) has an explanatory block (prose, remark, example) of at least
 *   `MIN_WORDS` words immediately before it in its section, and one
 *   immediately after it (after its proof). The one before says why the
 *   reader needs it; the one after says what it gives and where it leads.
 * - **not grouped by kind** — a section titled "Definitions", "Key results",
 *   "Main results", "Theorems" or "Examples" is a list by kind, not a story;
 *   sections follow the subject's threads.
 * - **not a list** — a prose or remark block whose non-blank lines are more
 *   than `MAX_LIST_SHARE` list items (and at least `MIN_LIST_ITEMS` of them)
 *   reads like an index. Tables are exempt, and so is reference matter: a
 *   section whose label ends in `-modules`, and a References or
 *   Bibliography section.
 *
 * Each failing block gets a `fail` verdict under criterion
 * `lean-narrative-flow` in its `.qa.json` sidecar (with `--write`); the exit
 * code is 1 when anything fails.
 *
 * Usage:
 *   bun run folio-assistant-sci/scripts/lean-narrative-flow.ts --folio folio/<slug> [--repo <root>] [--write]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, relative } from "node:path";

import { writeEntry } from "./lean-narrative-roundtrip.ts";

export const CRITERION = "lean-narrative-flow";
export const MIN_WORDS = 25;
export const MAX_LIST_SHARE = 0.4;
export const MIN_LIST_ITEMS = 3;

const FORMAL = new Set(["definition", "theorem", "lemma", "proposition", "corollary", "conjecture"]);
const EXPLAIN = new Set(["prose", "remark", "example"]);
const BY_KIND = /^(definitions?|key results?|main results?|theorems?|results|examples?|propositions?|lemmas?)$/i;

export type Item = { name: string; kind: string; md: string };
export type Section = { title: string; label: string; items: Item[] };
export type Finding = { block: string; problem: string };

/** Words of a block's prose, less display math, code and markup. */
export function words(md: string): number {
  const t = md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/^\s*\|.*$/gm, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  return (t.match(/[A-Za-z][A-Za-z'-]*/g) ?? []).length;
}

/** Share of non-blank, non-table lines that are list items, and their count. */
export function listShare(md: string): { share: number; items: number } {
  const lines = md
    .replace(/```[\s\S]*?```/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("|") && !l.startsWith("#") && !l.startsWith("*Source:*") && !l.startsWith("*Lean:*"));
  const items = lines.filter((l) => /^([-*+]|\d+[.)])\s/.test(l)).length;
  return { share: lines.length ? items / lines.length : 0, items };
}

/** The findings for one chapter's sections, in reading order. */
export function judgeChapter(sections: Section[]): Finding[] {
  const out: Finding[] = [];
  const explains = (it?: Item) => !!it && EXPLAIN.has(it.kind) && words(it.md) >= MIN_WORDS;
  for (const s of sections) {
    if (/-modules$/.test(s.label) || /(^|-)(references|bibliography)$/i.test(s.label) || /^(references|bibliography)$/i.test(s.title.trim())) continue;
    if (BY_KIND.test(s.title.trim()))
      out.push({ block: s.items[0]?.name ?? s.label, problem: `section "${s.title}" groups blocks by kind; organise the chapter by its threads and put each result where the story needs it` });
    const it = s.items;
    for (let i = 0; i < it.length; i++) {
      const b = it[i];
      if (EXPLAIN.has(b.kind) && b.kind !== "example") {
        const { share, items } = listShare(b.md);
        if (items >= MIN_LIST_ITEMS && share > MAX_LIST_SHARE)
          out.push({ block: b.name, problem: `reads like a list (${items} list items, ${Math.round(share * 100)}% of its lines); write it as connected prose` });
      }
      if (!FORMAL.has(b.kind)) continue;
      let j = i + 1;
      while (j < it.length && it[j].kind === "proof") j++;
      if (!explains(it[i - 1]))
        out.push({ block: b.name, problem: `no explanation before this ${b.kind}: precede it with prose (≥ ${MIN_WORDS} words) saying why the reader needs it` });
      if (!explains(it[j]))
        out.push({ block: b.name, problem: `no explanation after this ${b.kind}${j > i + 1 ? " and its proof" : ""}: follow it with prose (≥ ${MIN_WORDS} words) saying what it gives and where it leads` });
    }
  }
  return out;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (e.endsWith(".ts")) out.push(p);
  }
  return out;
}

/** Read a chapter manifest: its sections, each block's kind and prose. */
export function readChapter(ts: string): Section[] {
  const text = readFileSync(ts, "utf8");
  const dir = dirname(ts);
  const sections: Section[] = [];
  for (const m of text.matchAll(/section\(\s*(\{[\s\S]*?\})\s*\)/g)) {
    let s: { title?: string; label?: string; blocks?: string[] };
    try {
      s = new Function(`return (${m[1]})`)();
    } catch {
      continue;
    }
    const items = (s.blocks ?? []).map((name) => {
      const bts = join(dir, `${name}.ts`);
      const kind = existsSync(bts) ? (readFileSync(bts, "utf8").match(/export default (\w+)\(/)?.[1] ?? "unknown") : "missing";
      const bmd = join(dir, `${name}.md`);
      return { name, kind, md: existsSync(bmd) ? readFileSync(bmd, "utf8") : "" };
    });
    sections.push({ title: s.title ?? "", label: s.label ?? "", items });
  }
  return sections;
}

export function chaptersOf(folio: string): string[] {
  return walk(folio).filter((f) => /export default chapter\(/.test(readFileSync(f, "utf8")));
}

function main() {
  const a = process.argv.slice(2);
  const get = (k: string) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  const folio = get("--folio");
  if (!folio) {
    console.error("usage: --folio folio/<slug> [--repo <root>] [--write]");
    process.exit(2);
  }
  const repo = get("--repo") ?? process.cwd();
  let fails = 0;
  let blocks = 0;
  for (const ch of chaptersOf(join(repo, folio)).sort()) {
    const sections = readChapter(ch);
    const findings = judgeChapter(sections);
    const byBlock = new Map<string, string[]>();
    for (const f of findings) byBlock.set(f.block, [...(byBlock.get(f.block) ?? []), f.problem]);
    console.log(`${findings.length ? "fail" : "pass"} ${relative(repo, ch)}  ${findings.length} finding(s)`);
    for (const [b, ps] of byBlock) for (const p of ps) console.log(`     ${b}: ${p}`);
    fails += byBlock.size;
    if (a.includes("--write"))
      for (const s of sections)
        for (const it of s.items) {
          if (it.kind === "missing") continue;
          blocks++;
          const root = join(dirname(ch), it.name);
          const ps = byBlock.get(it.name);
          const hash = (f: string) => (existsSync(f) ? createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 12) : "absent");
          writeEntry(repo, { md: `${root}.md`, ts: `${root}.ts`, root, mdText: "" }, CRITERION, [
            {
              field_hash: { md: hash(`${root}.md`), ts: hash(`${root}.ts`) },
              result: ps ? "fail" : "pass",
              reviewer: { kind: "script", id: "folio-assistant-sci/scripts/lean-narrative-flow.ts", actor: "local-sweep", version: "v1" },
              notes: ps ? ps.join("; ") : "bracketed by explanation; not a list",
            },
          ]);
        }
  }
  console.log(`${fails} block(s) fail ${CRITERION}${a.includes("--write") ? `; ${blocks} sidecar entries written` : ""}`);
  if (fails) process.exit(1);
}

if (import.meta.main) main();
