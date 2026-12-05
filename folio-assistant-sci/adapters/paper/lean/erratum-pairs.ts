#!/usr/bin/env bun
/**
 * erratum-pairs — the mechanical check of `paper-erratum-formalisation`: every erratum a
 * paper's Lean formalises is a PAIR, the statement as printed (kept, with `sorry`) and the
 * corrected statement (proved), linked by an erratum id in their doc comments.
 *
 * Owner, 2026-12-04: "document process on handling erratum on document ingestion of lean.
 * should do a 'lean statement as is w/ sorry' and updated 'erratum statement' that is sorry
 * free/proved"; "updates skills/KG".
 *
 * THE MARKERS (one line in the declaration's doc comment)
 *
 *   Erratum: <id> (as printed)        the paper's statement, unchanged in meaning
 *   Erratum: <id> (corrected)         the statement this edition asserts instead
 *   Erratum: <id> (refutes printed)   optional: a proof that the printed statement fails
 *
 * WHAT IT ENFORCES, per erratum id
 *
 *   as-printed-present     at least one `(as printed)` declaration
 *   corrected-present      at least one `(corrected)` declaration
 *   as-printed-sorry       each as-printed body is `sorry`, with a `-- Ref:` line and an
 *                          `-- Erratum: <id>` line beside it (the sorry is cited and says why)
 *   corrected-sorry-free   no corrected or refuting body contains `sorry`
 *   folio-pair             with --folio: each erratum remark block (tags "erratum" and "lean",
 *                          title "Erratum <id>, ...") has a pair in the Lean
 *
 * The text check is the cheap gate. That a corrected declaration is free of `sorryAx`
 * transitively is `#print axioms`, run by lean-verify on the same names.
 *
 * USAGE   erratum-pairs.ts --lean <dir> [--folio <paper dir>] [--json]
 * EXIT    0 clean   1 a finding   2 usage
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { DECL_RE } from "@litlfred/cat-harness-tools/pipeline/lean-lexer.ts";

export type Role = "as printed" | "corrected" | "refutes printed";
export interface ErratumDecl { id: string; role: Role; name: string; file: string; line: number; body: string }
export interface Finding { id: string; rule: string; message: string; where?: string }

const MARK = /Erratum:\s*(E[\w.-]+)\s*\((as printed|corrected|refutes printed)\)/;
/** One declaration line, by the shared lexer's pattern (group 2 is the name). */
const DECL = new RegExp(DECL_RE.source);
const ENDS = /^(\/--|\/-!|end |section |namespace )/;

/** Erratum-marked declarations of one Lean source: a doc comment with a marker, then its declaration and body. */
export function parseLean(text: string, file: string): ErratumDecl[] {
  const lines = text.split("\n");
  const out: ErratumDecl[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]!.trimStart().startsWith("/--")) continue;
    let j = i, doc = "";
    for (; j < lines.length; j++) { doc += lines[j] + "\n"; if (lines[j]!.includes("-/")) break; }
    const m = MARK.exec(doc);
    let k = j + 1;
    while (k < lines.length && (lines[k]!.trim() === "" || lines[k]!.trim().startsWith("set_option"))) k++;
    const d = DECL.exec(lines[k]?.trim() ?? "");
    i = j;
    if (!m || !d) continue;
    let e = k + 1;
    while (e < lines.length && !ENDS.test(lines[e]!) && !DECL.test(lines[e]!)) e++;
    out.push({ id: m[1]!, role: m[2] as Role, name: d[2]!, file, line: k + 1, body: lines.slice(k, e).join("\n") });
  }
  return out;
}

const hasSorry = (body: string) => /(^|[^\w'])sorry([^\w']|$)/m.test(body.replace(/--.*$/gm, ""));

/** The findings for a set of erratum-marked declarations. */
export function checkPairs(decls: ErratumDecl[], folioIds: string[] = []): Finding[] {
  const f: Finding[] = [];
  const ids = [...new Set([...decls.map((d) => d.id), ...folioIds])].sort();
  for (const id of ids) {
    const mine = decls.filter((d) => d.id === id);
    const at = (d: ErratumDecl) => `${d.file}:${d.line} ${d.name}`;
    if (!mine.some((d) => d.role === "as printed"))
      f.push({ id, rule: "as-printed-present", message: `no declaration marked "Erratum: ${id} (as printed)": state the paper's statement as printed, with sorry` });
    if (!mine.some((d) => d.role === "corrected"))
      f.push({ id, rule: "corrected-present", message: `no declaration marked "Erratum: ${id} (corrected)": state and prove what this edition asserts instead` });
    for (const d of mine) {
      if (d.role === "as printed") {
        if (!hasSorry(d.body)) f.push({ id, rule: "as-printed-sorry", where: at(d), message: "the as-printed statement must be closed by sorry (it is the paper's claim, kept, not this edition's)" });
        if (!/--\s*Ref:/.test(d.body)) f.push({ id, rule: "as-printed-sorry", where: at(d), message: "the sorry has no `-- Ref:` line citing where the paper states it" });
        if (!new RegExp(`--\\s*Erratum:\\s*${escapeRegExp(id)}\\b`).test(d.body)) f.push({ id, rule: "as-printed-sorry", where: at(d), message: `the sorry has no \`-- Erratum: ${id}\` line saying why it stays` });
      } else if (hasSorry(d.body)) {
        f.push({ id, rule: "corrected-sorry-free", where: at(d), message: `the ${d.role} declaration uses sorry; it must be proved` });
      }
    }
  }
  return f;
}

/** Escape every regex metacharacter, backslash included, so an erratum id matches literally. */
const escapeRegExp = (s: string) => s.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");

function walk(dir: string, ext: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    if (n === ".lake" || n === "node_modules" || n.startsWith(".")) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...walk(p, ext));
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

/** Erratum ids a folio formalises: remark manifests tagged "erratum" and "lean" titled "Erratum <id>, ...". */
export function folioErratumIds(manifests: string[]): string[] {
  const ids: string[] = [];
  for (const t of manifests) {
    if (!/tags:\s*\[[^\]]*"erratum"[^\]]*\]/.test(t) || !/tags:\s*\[[^\]]*"lean"[^\]]*\]/.test(t)) continue;
    const m = /title:\s*"Erratum\s+(E[\w.-]+)\b/.exec(t);
    if (m) ids.push(m[1]!);
  }
  return ids;
}

function main(argv: string[]): number {
  const at = (f: string) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };
  const lean = at("--lean"), folio = at("--folio");
  if (!lean) { console.error("usage: erratum-pairs.ts --lean <dir> [--folio <paper dir>] [--json]"); return 2; }
  const decls = walk(lean, ".lean").flatMap((p) => parseLean(readFileSync(p, "utf8"), relative(process.cwd(), p)));
  const ids = folio ? folioErratumIds(walk(folio, ".ts").map((p) => readFileSync(p, "utf8"))) : [];
  const findings = checkPairs(decls, ids);
  if (argv.includes("--json")) console.log(JSON.stringify({ declarations: decls.map(({ body: _body, ...d }) => d), findings }, null, 2));
  else {
    for (const x of findings) console.error(`erratum-pairs: ${x.id} [${x.rule}]${x.where ? ` ${x.where}` : ""}: ${x.message}`);
    const n = new Set(decls.map((d) => d.id)).size;
    if (!findings.length) console.log(`erratum-pairs: ${n} errata, each with its as-printed statement (sorry, cited) and its corrected statement (proved)`);
  }
  return findings.length ? 1 : 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
