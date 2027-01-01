#!/usr/bin/env bun
/**
 * prose-references — find places where a paper's prose names another part of
 * the paper and gives the reader no link to it.
 *
 * - `unlinked`: "Chapter 3", "Section 2.1", "Appendix B", "Annex C", "Volume
 *   II" or "Author's Note" outside a link; and a link whose text is only
 *   "Chapter 3" or "Section 2.1", since the numbers move when the chapters do.
 *   A number that follows a citation or an author's name ("see Lickorish,
 *   Chapter 1") points into that work, and is not reported.
 * - `forward`: a term used in a block's prose before the block that introduces
 *   it, which the block neither links nor declares. A term is a definition's
 *   title or a slug in `defines`, of two to five words; a term that two blocks
 *   introduce is left out. The same mention AFTER the introducing block is
 *   counted, not listed, because the reader has met the term.
 *
 * - `undeclared`: a block's prose names an earlier block by its label, which the
 *   block does not reach through `uses`, and does not name in `interprets` or
 *   `foreshadows`. An edge that a clean-up removed by mistake shows up here,
 *   because the prose still names the block.
 *
 * None of them proposes a `uses[]` edge: to name a thing is less than to need
 * it, and only a reader can tell. A paraphrase or a one-word term is not seen,
 * so no finding is not a proof that there is none.
 *
 *   bun run folio-assistant-core/scripts/prose-references.ts
 *     --paper <dir>        the paper's directory, holding <dir>/<dir name>.ts (repeatable)
 *     --audit <name>       unlinked, forward or undeclared (repeatable; default: the first two)
 *     --lookup <chapter>   a chapter that only lists terms, such as a glossary: it introduces none (repeatable)
 *     --preview <chapter>  a chapter that may look ahead, such as an introduction (repeatable)
 *     --skip <block>       a generated block that is not read (repeatable)
 *     --rejected <file>    for undeclared, pairs a reader decided against: { "rejections": [{ "source", "target" }] }
 *     --check              exit 1 when anything is listed
 *     --json
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { Chapter, Paper } from "@litlfred/cat-harness-tools/schemas/types.js";

import { sectionsInOrder } from "./build-glossary.ts";

/** One block of a paper as the audits read it, in reading order. */
export interface ProseBlock {
  name: string;
  chapter: string;
  label: string;
  kind: string;
  title: string;
  defines: readonly string[];
  uses: readonly string[];
  /** Labels the block names without needing them: `interprets` and `foreshadows`. */
  points: readonly string[];
  md: string;
  text: string;
}

const AUDITS = ["unlinked", "forward", "undeclared"] as const;

export interface Finding {
  audit: (typeof AUDITS)[number];
  md: string;
  line: number;
  /** The words found. */
  text: string;
  /** The block that introduces the term, or that is named. */
  target?: string;
  /** For `forward`: how many blocks later the target comes. */
  gap?: number;
}

const blank = (s: string) => s.replace(/[^\n]/g, " ");
const lineAt = (text: string, at: number) => text.slice(0, at).split("\n").length;

const NOT_PROSE = /```[\s\S]*?```|<!--[\s\S]*?-->|\$\$[\s\S]*?\$\$|\$[^$\n]+\$|`[^`\n]*`/g;
const LINK = /\[([^\]]*)\]\(([^)]*)\)/g;
const NUMBERED = /\b(?:Chapter|Section|Appendix|Annex|Volume) (?:[0-9]+[a-z]?(?:\.[0-9]+)*|[IVX]+|[A-Z])\b|\b[Aa]uthor[’']?s[’']? [Nn]ote\b/g;
/** What precedes a reference into another work: a citation, or an author's name and a comma. */
const OTHER_WORK = /\\cite|\(#cite:|\b[A-Z][a-z]+(?:--[A-Z][a-z]+)*(?: et al\.)?,$/;

/** References to a part of the paper that are not links, or are links that say only a number. */
export function unlinkedIn(block: Pick<ProseBlock, "md" | "text">): Finding[] {
  const text = block.text.replace(NOT_PROSE, blank);
  const found: Finding[] = [];
  const report = (at: number, words: string) => found.push({ audit: "unlinked", md: block.md, line: lineAt(text, at), text: words });
  const rest = text.replace(LINK, (link: string, words: string, to: string, at: number) => {
    if (/^#(?!cite:)/.test(to) && /^(?:Chapter|Section) [0-9.]+[a-z]?$/.test(words.trim())) report(at, link);
    return blank(link);
  });
  for (const m of rest.matchAll(NUMBERED)) {
    // Read what precedes from the text with its links: a citation is one, and may be on the line above.
    const before = text.slice(Math.max(0, m.index - 80), m.index).replace(/\s+/g, " ").trim();
    if (!OTHER_WORK.test(before)) report(m.index, m[0]);
  }
  return found.sort((a, b) => a.line - b.line);
}

const JOINING = new Set(["as", "of", "for", "in", "on", "and", "to", "via", "from", "with", "at", "by", "is"]);

/** A title or slug as the words to look for, or undefined when they are too few, too many or not words. */
export function termOf(title: string): string | undefined {
  const words = title
    .replace(/\$[^$]*\$|\([^)]*\)|[{}\\*_]/g, " ")
    .split(/:|—| -- /, 1)[0]!
    .trim()
    .replace(/^(?:the|a|an)\s+/i, "")
    .replace(/^[\s.,;]+|[\s.,;]+$/g, "")
    .toLowerCase()
    .split(/\s+/);
  // A title cut at a formula ends in a joining word: "parameter as $q$".
  while (JOINING.has(words.at(-1)!)) words.pop();
  const fits = words.length >= 2 && words.length <= 5 && words.every((w) => w.length > 1 && /^[a-z0-9'’-]+$/.test(w));
  return fits ? words.join(" ") : undefined;
}

export interface ForwardOptions {
  lookup?: readonly string[];
  preview?: readonly string[];
}

/** Terms used before the block that introduces them, and how many other mentions were not listed. */
export function forwardIn(blocks: readonly ProseBlock[], opts: ForwardOptions = {}): { findings: Finding[]; earlier: number; preview: number; terms: number } {
  const place = new Map(blocks.map((b, i) => [b.label, i]));
  const introducedBy = new Map<string, Set<string>>();
  for (const b of blocks)
    for (const name of [...(b.kind === "definition" ? [b.title] : []), ...b.defines.map((d) => d.replaceAll("-", " "))]) {
      const term = termOf(name);
      if (term) introducedBy.set(term, (introducedBy.get(term) ?? new Set()).add(b.label));
    }
  // By first word, so that a block is read once and not once for each term.
  const byWord = new Map<string, { term: string; target: string; match: RegExp }[]>();
  for (const [term, labels] of introducedBy) {
    if (labels.size > 1) continue;
    const [first] = term.split(" ") as [string];
    const at = { term, target: [...labels][0]!, match: new RegExp(`${term.replaceAll(" ", "\\s+")}s?(?![\\w-])`, "iy") };
    byWord.set(first, [...(byWord.get(first) ?? []), at]);
  }

  const findings: Finding[] = [];
  let earlier = 0;
  let preview = 0;
  blocks.forEach((b, here) => {
    const known = new Set([b.label, ...b.uses, ...b.points]);
    const marked = new Set<string>();
    const text = b.text
      .replace(NOT_PROSE, blank)
      .replace(/\[[^\]]*\]\(#([^)\s]+)\)/g, (link: string, label: string) => (known.add(label), blank(link)))
      .replace(/:(?:defterm|refterm)\[([^\]]*)\](?:\{#([^}]+)\})?/g, (d: string, words: string, slug?: string) => (marked.add((slug ?? words).trim().toLowerCase().replaceAll("-", " ")), blank(d)))
      .replace(/<[^>]+>/g, blank);
    // A leading hyphen is what is left of "$q$-dimension layer", in a title as in the prose.
    for (const word of text.matchAll(/(?<![\w-])-?[a-z0-9][a-z0-9'’-]*/gi)) {
      for (const { term, target, match } of byWord.get(word[0].toLowerCase()) ?? []) {
        if (known.has(target) || marked.has(term)) continue;
        match.lastIndex = word.index;
        const words = match.exec(text)?.[0];
        if (!words) continue;
        known.add(target);
        const there = place.get(target)!;
        if (opts.lookup?.includes(blocks[there]!.chapter)) continue;
        // The opening of a chapter says what the chapter will define.
        const opening = /^(?:sec|chap):/.test(b.label) && blocks[there]!.chapter === b.chapter;
        if (there < here) earlier++;
        else if (opening || opts.preview?.includes(b.chapter)) preview++;
        else findings.push({ audit: "forward", md: b.md, line: lineAt(text, word.index), text: words.replace(/\s+/g, " "), target, gap: there - here });
      }
    }
  });
  return { findings, earlier, preview, terms: [...introducedBy.values()].filter((l) => l.size === 1).length };
}

/** Earlier blocks that a block's prose names by label and its manifest does not declare. */
export function undeclaredIn(blocks: readonly ProseBlock[], rejected: ReadonlySet<string> = new Set()): Finding[] {
  const place = new Map(blocks.map((b, i) => [b.label, i]));
  return blocks.flatMap((b, here) => {
    // Everything reached through uses: the manifest lists direct needs only.
    const settled = new Set([b.label]);
    const next = [...b.uses];
    for (let label = next.pop(); label !== undefined; label = next.pop()) {
      if (settled.has(label)) continue;
      settled.add(label);
      next.push(...(blocks[place.get(label) ?? -1]?.uses ?? []));
    }
    for (const label of b.points) settled.add(label);
    const found: Finding[] = [];
    for (const m of b.text.matchAll(/(?<![\w:-])[a-z]+:[a-z0-9][a-z0-9-]*/gi)) {
      const target = m[0];
      const there = place.get(target);
      if (there === undefined || there > here || settled.has(target)) continue;
      settled.add(target);
      if (!rejected.has(`${b.label} ${target}`)) found.push({ audit: "undeclared", md: b.md, line: lineAt(b.text, m.index), text: target, target });
    }
    return found;
  });
}

/** Every block that a paper's manifests name, in reading order. */
export async function proseBlocks(paperDir: string): Promise<ProseBlock[]> {
  const dir = resolve(paperDir);
  const paper = (await import(join(dir, `${basename(dir)}.ts`))).default as Paper;
  const out: ProseBlock[] = [];
  const seen = new Set<string>();
  for (const { dir: chapter } of paper.chapters) {
    const manifest = join(dir, chapter, `${chapter}.ts`);
    if (!existsSync(manifest)) continue;
    const { sections } = (await import(manifest)).default as Chapter;
    for (const name of sectionsInOrder(sections).flatMap((s) => s.blocks)) {
      const at = join(dir, chapter, name);
      if (!existsSync(`${at}.ts`)) continue;
      const block = (await import(`${at}.ts`)).default as Record<string, unknown>;
      const label = String(block.label ?? name);
      if (seen.has(label)) continue;
      seen.add(label);
      const list = (key: string) => (Array.isArray(block[key]) ? (block[key] as unknown[]).map(String) : []);
      out.push({
        name,
        chapter,
        label,
        kind: String(block.kind),
        title: typeof block.title === "string" ? block.title : "",
        defines: list("defines"),
        uses: list("uses"),
        points: [...(typeof block.interprets === "string" ? [block.interprets] : list("interprets")), ...list("foreshadows")],
        md: join(paperDir, chapter, `${name}.md`),
        text: existsSync(`${at}.md`) ? readFileSync(`${at}.md`, "utf-8") : "",
      });
    }
  }
  return out;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      paper: { type: "string", multiple: true },
      audit: { type: "string", multiple: true, default: ["unlinked", "forward"] },
      lookup: { type: "string", multiple: true },
      preview: { type: "string", multiple: true },
      skip: { type: "string", multiple: true, default: [] },
      rejected: { type: "string" },
      check: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });
  const wrong = values.audit.find((a) => !(AUDITS as readonly string[]).includes(a));
  if (!values.paper?.length || wrong) {
    console.error(wrong ? `no audit "${wrong}": ${AUDITS.join(", ")}` : "--paper <dir> is needed");
    process.exit(2);
  }
  const { rejections = [] } = values.rejected ? (JSON.parse(readFileSync(values.rejected, "utf-8")) as { rejections?: { source: string; target: string }[] }) : {};
  const rejected = new Set(rejections.map((r) => `${r.source} ${r.target}`));
  const found: Finding[] = [];
  const notes: string[] = [];
  for (const paper of values.paper) {
    if (!existsSync(join(paper, `${basename(resolve(paper))}.ts`))) {
      console.error(`${paper}: no paper manifest`);
      process.exit(2);
    }
    const blocks = (await proseBlocks(paper)).map((b) => (values.skip.includes(b.name) ? { ...b, text: "" } : b));
    notes.push(`${paper}: ${blocks.length} blocks`);
    if (values.audit.includes("unlinked")) found.push(...blocks.flatMap(unlinkedIn));
    if (values.audit.includes("undeclared")) found.push(...undeclaredIn(blocks, rejected));
    if (values.audit.includes("forward")) {
      const f = forwardIn(blocks, values);
      found.push(...f.findings.sort((a, b) => b.gap! - a.gap!));
      notes.push(`  ${f.terms} terms; not listed: ${f.earlier} mentions after the introducing block, ${f.preview} in a preview or a chapter opening`);
    }
  }
  if (values.json) console.log(JSON.stringify(found, null, 2));
  else {
    for (const f of found) console.log(`${f.md}:${f.line}: ${f.audit}: "${f.text}"${f.gap ? ` -> ${f.target}, ${f.gap} blocks later` : ""}`);
    for (const n of notes) console.log(n);
    for (const a of values.audit) console.log(`${a}: ${found.filter((f) => f.audit === a).length}`);
  }
  if (values.check && found.length) process.exit(1);
}
