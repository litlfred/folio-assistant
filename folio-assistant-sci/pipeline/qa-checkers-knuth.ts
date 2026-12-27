#!/usr/bin/env bun
/**
 * Knuth–Larrabee–Roberts mathematical writing QA checkers (`STAN-CS-88-1193`).
 *
 * Implements four deterministic, Markdown-fence- and TeX-delimiter-aware
 * source checks derived from `library/knuth-larrabee-roberts-1988-mathematical-writing`:
 *
 *   1. `knuth-no-adjacent-formulas` (§1.1, p. 1): two inline `$…$` formulas
 *      separated only by whitespace, a comma, or a semicolon with no connecting
 *      English word (`Consider $S_q$, $q < p$`).
 *   2. `knuth-no-logic-shorthand-in-prose` (§1.3, p. 1): bare symbolic logic
 *      shorthand (`⇒`, `∀`, `∃`, `∋`, `\Rightarrow`, `\forall`, `\exists`, `\ni`)
 *      used inside English prose outside TeX math mode and inline code.
 *   3. `knuth-that-clause-hygiene` (§1.8, p. 2; §1.23, p. 4): forbidden
 *      `"we have that"` / `"because of the fact that"` padding in prose, and
 *      ungrammatical colons after bare verbs or prepositions (`let:`, `define:`,
 *      `of:`, `by:`) immediately preceding a displayed equation.
 *   4. `knuth-subscript-depth-budget` (§1.15, p. 3; §20, p. 40): 3rd-level
 *      nested TeX subscripts/superscripts (`x_{i_{j_k}}`), parsed brace-aware
 *      across inline and display math regions.
 *
 * Zero module-scope filesystem work (`check:module-scope-resolution`).
 *
 * CLI usage (standalone QA audit over files or directories):
 *   bun run folio-assistant-sci/pipeline/qa-checkers-knuth.ts [--strict] <path...>
 *
 * @module folio-assistant-sci/pipeline/qa-checkers-knuth
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface KnuthHit {
  file: string;
  line: number;
  text: string;
}

export interface KnuthResult {
  result: "pass" | "fail" | "warn" | "n/a";
  hits: KnuthHit[];
}

export interface KnuthCheckerPaths {
  md?: string;
  ts?: string;
  lean?: string;
}

function readMaybe(p: string | undefined): string | undefined {
  if (!p || !existsSync(p)) return undefined;
  return readFileSync(p, "utf8");
}

const EXEMPT_CALLOUT_RE =
  /\b(?:bad|wrong|deprecated|incorrect|anti-pattern|never write|do not write|don't write)\s*:/i;

interface ProseLine {
  line: number;
  text: string;
}

interface FenceBlock {
  lang: string;
  startLine: number;
  lines: string[];
}

/**
 * Split a Markdown document into non-fence prose lines (excluding YAML front
 * matter) and fenced blocks with exact 1-based line numbers.
 */
function splitMarkdownFences(md: string): {
  proseLines: ProseLine[];
  fences: FenceBlock[];
} {
  const rawLines = md.split("\n");
  let startIdx = 0;
  if (rawLines[0]?.trim() === "---") {
    const closeIdx = rawLines.findIndex((l, idx) => idx > 0 && l.trim() === "---");
    if (closeIdx > 0) startIdx = closeIdx + 1;
  }

  const proseLines: ProseLine[] = [];
  const fences: FenceBlock[] = [];
  let inFence = false;
  let fenceLang = "";
  let fenceStart = 0;
  let fenceBody: string[] = [];

  for (let i = startIdx; i < rawLines.length; i++) {
    const l = rawLines[i]!;
    const m = /^\s*```(\w*)/.exec(l);
    if (m) {
      if (!inFence) {
        inFence = true;
        fenceLang = m[1] ?? "";
        fenceStart = i + 1;
        fenceBody = [];
      } else {
        fences.push({ lang: fenceLang, startLine: fenceStart, lines: fenceBody });
        inFence = false;
        fenceLang = "";
        fenceBody = [];
      }
      continue;
    }
    if (inFence) fenceBody.push(l);
    else proseLines.push({ line: i + 1, text: l });
  }
  if (inFence) {
    fences.push({ lang: fenceLang, startLine: fenceStart, lines: fenceBody });
  }
  return { proseLines, fences };
}

/** Replace backtick inline-code spans with spaces of equal length to preserve column offsets. */
function maskInlineCode(line: string): string {
  return line.replace(/`+[^`]*`+/g, (m) => " ".repeat(m.length));
}

interface InlineMathSpan {
  start: number;
  end: number;
  body: string;
}

/**
 * Tokenize single-line `$…$` inline math spans left-to-right, ignoring `\$`
 * currency escapes and `$$` display delimiters.
 */
function scanInlineMathSpans(maskedLine: string): InlineMathSpan[] {
  const spans: InlineMathSpan[] = [];
  let i = 0;
  const n = maskedLine.length;
  while (i < n) {
    if (maskedLine[i] === "\\" && i + 1 < n) {
      i += 2;
      continue;
    }
    if (maskedLine[i] === "$") {
      if (maskedLine[i + 1] === "$") {
        // Skip `$$…$$` display span on the same line if closed, else stop.
        const close = maskedLine.indexOf("$$", i + 2);
        if (close < 0) break;
        i = close + 2;
        continue;
      }
      // Find matching single `$`.
      let j = i + 1;
      let closed = -1;
      while (j < n) {
        if (maskedLine[j] === "\\" && j + 1 < n) {
          j += 2;
          continue;
        }
        if (maskedLine[j] === "$") {
          if (maskedLine[j + 1] === "$") {
            closed = -1;
            break;
          }
          closed = j;
          break;
        }
        j++;
      }
      if (closed > i + 1) {
        spans.push({
          start: i,
          end: closed + 1,
          body: maskedLine.slice(i + 1, closed),
        });
        i = closed + 1;
        continue;
      }
    }
    i++;
  }
  return spans;
}

// ── 1. knuth-no-adjacent-formulas ───────────────────────────────

/**
 * `knuth-no-adjacent-formulas` (Knuth §1.1, p. 1) — two inline `$…$` formulas
 * must be separated by at least one word, never by whitespace or a comma/semicolon
 * alone (`Consider $S_q$, where $q < p$`, not `Consider $S_q$, $q < p$`).
 *
 * Note: enumerations of three or more atomic items (`$a$, $b$, and $c$`) are
 * exempt when the line closes the list with `, and $` / `, or $` (`$x$, $y$, and $z$`),
 * while bare pairs (`$S_q$, $q < p$` or `$f$ $g$`) fail.
 */
export function checkKnuthNoAdjacentFormulas(
  mdPath: string | undefined,
): KnuthResult {
  const md = readMaybe(mdPath);
  if (md === undefined) return { result: "n/a", hits: [] };

  const { proseLines } = splitMarkdownFences(md);
  const hits: KnuthHit[] = [];
  let inDisplay = false;

  for (const { line, text } of proseLines) {
    const trimmed = text.trim();
    if (trimmed.startsWith("$$") || trimmed.startsWith("\\[")) {
      if (
        (trimmed === "$$" || (trimmed.startsWith("$$") && !trimmed.slice(2).includes("$$"))) ||
        (trimmed.startsWith("\\[") && !trimmed.includes("\\]"))
      ) {
        inDisplay = !inDisplay;
      }
      continue;
    }
    if (inDisplay) {
      if (trimmed.includes("$$") || trimmed.includes("\\]")) inDisplay = false;
      continue;
    }
    // Skip Markdown table rows and explicit "Bad:" pedagogy callouts.
    if (trimmed.startsWith("|") || EXEMPT_CALLOUT_RE.test(trimmed)) continue;

    const masked = maskInlineCode(text);
    const spans = scanInlineMathSpans(masked);
    if (spans.length < 2) continue;

    // Detect serial Oxford/conjunction lists like `$x$, $y$, and $z$`.
    const hasSerialConjunction = /\$(?:\s*,)?\s+\b(?:and|or|nor)\b\s+\$/.test(masked);

    for (let k = 1; k < spans.length; k++) {
      const prev = spans[k - 1]!;
      const curr = spans[k]!;
      const between = masked.slice(prev.end, curr.start);
      if (/^\s*$/.test(between)) {
        // Two inline formulas separated only by whitespace (`$f$ $g$`) always fail.
        hits.push({ file: mdPath!, line, text: trimmed.slice(0, 200) });
        break;
      }
      if (/^\s*[,;]\s*$/.test(between) && !hasSerialConjunction) {
        hits.push({ file: mdPath!, line, text: trimmed.slice(0, 200) });
        break;
      }
    }
  }

  return { result: hits.length > 0 ? "fail" : "pass", hits };
}

// ── 2. knuth-no-logic-shorthand-in-prose ────────────────────────

const PROSE_LOGIC_SHORTHAND_RE =
  /[⇒∀∃∋⟺⟹]|\\(?:Rightarrow|forall|exists|ni|implies|iff)\b/;

const DISPLAY_ENV_OPEN_RE =
  /\\begin\{(?:equation|align|alignat|gather|multline|flalign|displaymath|eqnarray|math|tikzcd)\*?\}/;
const DISPLAY_ENV_CLOSE_RE =
  /\\end\{(?:equation|align|alignat|gather|multline|flalign|displaymath|eqnarray|math|tikzcd)\*?\}/;

/**
 * `knuth-no-logic-shorthand-in-prose` (Knuth §1.3, p. 1) — do not drop bare
 * logic symbols (`⇒`, `∀`, `∃`, `∋`) or bare LaTeX logic macros (`\Rightarrow`,
 * `\forall`, `\exists`, `\ni`) into English prose outside math mode.
 */
export function checkKnuthNoLogicShorthandInProse(
  mdPath: string | undefined,
): KnuthResult {
  const md = readMaybe(mdPath);
  if (md === undefined) return { result: "n/a", hits: [] };

  const { proseLines } = splitMarkdownFences(md);
  const hits: KnuthHit[] = [];

  // Mask multi-line math displays across the prose stream while preserving line count.
  const joined = proseLines.map((p) => p.text).join("\n");
  const mathStripped = joined
    .replace(/\$\$[\s\S]*?\$\$/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\\\[[\s\S]*?\\\]/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(
      /\\begin\{(?:equation|align|alignat|gather|multline|flalign|displaymath|eqnarray|math|tikzcd)\*?\}[\s\S]*?\\end\{(?:equation|align|alignat|gather|multline|flalign|displaymath|eqnarray|math|tikzcd)\*?\}/g,
      (m) => m.replace(/[^\n]/g, " "),
    )
    .replace(/\$(?:[^$\n]|\\\$|\n(?!\s*\n))*?\$/g, (m) => m.replace(/[^\n]/g, " "));

  const strippedLines = mathStripped.split("\n");
  let inEnv = false;
  for (let idx = 0; idx < proseLines.length; idx++) {
    const orig = proseLines[idx]!;
    const sLine = maskInlineCode(strippedLines[idx] ?? "");
    if (DISPLAY_ENV_OPEN_RE.test(orig.text)) inEnv = true;
    if (!inEnv && !EXEMPT_CALLOUT_RE.test(orig.text.trim())) {
      if (PROSE_LOGIC_SHORTHAND_RE.test(sLine)) {
        hits.push({
          file: mdPath!,
          line: orig.line,
          text: orig.text.trim().slice(0, 200),
        });
      }
    }
    if (DISPLAY_ENV_CLOSE_RE.test(orig.text)) inEnv = false;
  }

  return { result: hits.length > 0 ? "fail" : "pass", hits };
}

// ── 3. knuth-that-clause-hygiene ────────────────────────────────

const WE_HAVE_THAT_RE = /\b(?:we have that|because of the fact that)\b/i;
const DANGLING_COLON_BEFORE_DISPLAY_RE =
  /\b(?:let|define|set|write|put|denote|satisfy|satisfies|have|has|is|are|by|of|with|under|from|into):\s*$/i;
const STARTS_DISPLAY_RE =
  /^\s*(?:\$\$|\\\[|\\begin\{(?:equation|align|alignat|gather|multline|flalign|displaymath|eqnarray)\*?\}|```tex\b)/;

/**
 * `knuth-that-clause-hygiene` (Knuth §1.8, p. 2 & §1.23, p. 4) — rejects
 * `"We have that …"` and `"because of the fact that …"` in prose, as well as
 * ungrammatical colons after a bare transitive verb or preposition (`let:`,
 * `define:`, `by:`, `of:`) immediately preceding a displayed equation.
 */
export function checkKnuthThatClauseHygiene(
  mdPath: string | undefined,
): KnuthResult {
  const md = readMaybe(mdPath);
  if (md === undefined) return { result: "n/a", hits: [] };

  const rawLines = md.split("\n");
  let startIdx = 0;
  if (rawLines[0]?.trim() === "---") {
    const closeIdx = rawLines.findIndex((l, idx) => idx > 0 && l.trim() === "---");
    if (closeIdx > 0) startIdx = closeIdx + 1;
  }

  const hits: KnuthHit[] = [];
  let inFence = false;

  for (let i = startIdx; i < rawLines.length; i++) {
    const raw = rawLines[i]!;
    const trimmed = raw.trim();
    if (/^```/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (EXEMPT_CALLOUT_RE.test(trimmed) || trimmed.startsWith(">")) continue;

    const masked = maskInlineCode(raw);
    if (WE_HAVE_THAT_RE.test(masked)) {
      hits.push({ file: mdPath!, line: i + 1, text: trimmed.slice(0, 200) });
      continue;
    }

    if (DANGLING_COLON_BEFORE_DISPLAY_RE.test(masked)) {
      // Look ahead past blank lines for an immediately following math display.
      let nextIdx = i + 1;
      while (nextIdx < rawLines.length && rawLines[nextIdx]!.trim() === "") {
        nextIdx++;
      }
      if (nextIdx < rawLines.length && STARTS_DISPLAY_RE.test(rawLines[nextIdx]!)) {
        hits.push({ file: mdPath!, line: i + 1, text: trimmed.slice(0, 200) });
      }
    }
  }

  return { result: hits.length > 0 ? "fail" : "pass", hits };
}

// ── 4. knuth-subscript-depth-budget ─────────────────────────────

/**
 * Return the maximum subscript/superscript nesting depth inside a TeX math
 * fragment (`x_i` → 1, `x_{i_k}` → 2, `x_{i_{j_k}}` → 3).
 *
 * Ignores `\text{…}`, `\mathrm{…}`, `\operatorname{…}` label braces as
 * non-script groups while counting `_` and `^` script transitions accurately.
 */
export function maxTeXScriptDepth(tex: string): number {
  let maxDepth = 0;
  const n = tex.length;

  // Stack entries record whether each `{ … }` group incremented script depth.
  const braceIncrements: boolean[] = [];
  let currentDepth = 0;
  let pendingScript = false;

  let i = 0;
  while (i < n) {
    const ch = tex[i]!;
    if (ch === "\\") {
      // Skip escaped symbol or control word.
      i++;
      if (i < n && /[A-Za-z]/.test(tex[i]!)) {
        while (i < n && /[A-Za-z]/.test(tex[i]!)) i++;
      } else {
        i++;
      }
      if (pendingScript) {
        // Single-token script like `x_\alpha` reaches depth + 1 transiently.
        if (currentDepth + 1 > maxDepth) maxDepth = currentDepth + 1;
        pendingScript = false;
      }
      continue;
    }
    if (ch === "_" || ch === "^") {
      pendingScript = true;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "{") {
      if (pendingScript) {
        currentDepth++;
        if (currentDepth > maxDepth) maxDepth = currentDepth;
        braceIncrements.push(true);
        pendingScript = false;
      } else {
        braceIncrements.push(false);
      }
      i++;
      continue;
    }
    if (ch === "}") {
      const inc = braceIncrements.pop();
      if (inc) currentDepth = Math.max(0, currentDepth - 1);
      pendingScript = false;
      i++;
      continue;
    }
    if (pendingScript) {
      // Unbraced single-character script (`x_i`): transient depth + 1.
      if (currentDepth + 1 > maxDepth) maxDepth = currentDepth + 1;
      pendingScript = false;
    }
    i++;
  }
  return maxDepth;
}

/**
 * `knuth-subscript-depth-budget` (Knuth §1.15, p. 3 & §20, p. 40) — fails when
 * a TeX math expression nests subscripts or superscripts to depth >= 3
 * (for example `x_{i_{j_k}}` or `a_{n^{(m_r)}}`), requiring a notation
 * flattening pass before formalization.
 */
export function checkKnuthSubscriptDepthBudget(
  mdPath: string | undefined,
  maxAllowedDepth = 2,
): KnuthResult {
  const md = readMaybe(mdPath);
  if (md === undefined) return { result: "n/a", hits: [] };

  const { proseLines, fences } = splitMarkdownFences(md);
  const hits: KnuthHit[] = [];

  // 1. Check ```tex fences line-by-line or block-wise.
  for (const fence of fences) {
    if (fence.lang !== "tex" && fence.lang !== "latex") continue;
    fence.lines.forEach((l, idx) => {
      if (maxTeXScriptDepth(l) > maxAllowedDepth) {
        hits.push({
          file: mdPath!,
          line: fence.startLine + idx + 1,
          text: l.trim().slice(0, 200),
        });
      }
    });
  }

  // 2. Check inline `$…$` and display `$$…$$` / `\[…\]` regions in prose.
  const proseJoined = proseLines.map((p) => p.text).join("\n");
  const lineAtOffset = (offset: number): { line: number; text: string } => {
    const idx = proseJoined.slice(0, offset).split("\n").length - 1;
    return proseLines[Math.min(idx, proseLines.length - 1)] ?? { line: 1, text: "" };
  };

  const displayRe = /\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]/g;
  for (const m of proseJoined.matchAll(displayRe)) {
    const body = (m[1] ?? m[2] ?? "");
    if (maxTeXScriptDepth(body) > maxAllowedDepth) {
      const loc = lineAtOffset(m.index ?? 0);
      if (!EXEMPT_CALLOUT_RE.test(loc.text)) {
        hits.push({
          file: mdPath!,
          line: loc.line,
          text: body.trim().split("\n")[0]!.slice(0, 200),
        });
      }
    }
  }

  for (const { line, text } of proseLines) {
    if (EXEMPT_CALLOUT_RE.test(text)) continue;
    for (const span of scanInlineMathSpans(maskInlineCode(text))) {
      if (maxTeXScriptDepth(span.body) > maxAllowedDepth) {
        hits.push({ file: mdPath!, line, text: text.trim().slice(0, 200) });
        break;
      }
    }
  }

  return { result: hits.length > 0 ? "fail" : "pass", hits };
}

export const KNUTH_AUTOMATED_CHECKERS: Record<
  string,
  (paths: KnuthCheckerPaths) => KnuthResult
> = {
  "knuth-no-adjacent-formulas": (p) => checkKnuthNoAdjacentFormulas(p.md),
  "knuth-no-logic-shorthand-in-prose": (p) => checkKnuthNoLogicShorthandInProse(p.md),
  "knuth-that-clause-hygiene": (p) => checkKnuthThatClauseHygiene(p.md),
  "knuth-subscript-depth-budget": (p) => checkKnuthSubscriptDepthBudget(p.md),
};

export const KNUTH_CRITERION_IDS: string[] = Object.keys(KNUTH_AUTOMATED_CHECKERS);

/** Run all four Knuth automated checkers over a single `.md` file. */
export function auditKnuthMarkdown(
  mdPath: string,
): Record<string, KnuthResult> {
  const out: Record<string, KnuthResult> = {};
  for (const [id, fn] of Object.entries(KNUTH_AUTOMATED_CHECKERS)) {
    out[id] = fn({ md: mdPath });
  }
  return out;
}

function collectMarkdownFiles(target: string, out: string[] = []): string[] {
  if (!existsSync(target)) return out;
  const st = statSync(target);
  if (st.isFile()) {
    if (target.endsWith(".md")) out.push(target);
    return out;
  }
  for (const name of readdirSync(target).sort()) {
    if (name.startsWith(".") || name === "node_modules" || name === "library") continue;
    collectMarkdownFiles(join(target, name), out);
  }
  return out;
}

if (import.meta.main) {
  const argv = process.argv.slice(2);
  const strict = argv.includes("--strict");
  const targets = argv.filter((a) => !a.startsWith("--"));
  if (targets.length === 0) {
    console.log(
      "usage: bun run folio-assistant-sci/pipeline/qa-checkers-knuth.ts [--strict] <file-or-dir...>",
    );
    process.exit(0);
  }
  const files = targets.flatMap((t) => collectMarkdownFiles(t));
  let totalHits = 0;
  for (const f of files) {
    const res = auditKnuthMarkdown(f);
    for (const [criterion, r] of Object.entries(res)) {
      for (const h of r.hits) {
        totalHits++;
        console.log(`${criterion}  ${h.file}:${h.line}  ${h.text}`);
      }
    }
  }
  console.log(
    `qa-checkers-knuth: scanned ${files.length} Markdown file(s), ${totalHits} finding(s).`,
  );
  process.exit(strict && totalHits > 0 ? 1 : 0);
}
