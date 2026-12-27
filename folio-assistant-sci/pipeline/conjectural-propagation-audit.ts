#!/usr/bin/env bun
/**
 * Conjectural-propagation audit (CLAUDE.md §3b + §3b-cond).
 *
 * Walks every block manifest under
 * content/quantum-observable-universe/, builds the uses[] graph,
 * and reports every `theorem`/`proposition`/`lemma`/`corollary`
 * block whose uses[] cone transitively touches a `conj:` label.
 *
 * Per CLAUDE.md §3b: such blocks must be `conjecture` (or recast as
 * `remark` with `interprets:`).
 *
 * §3b-cond exception (Option B substrate-axiom classification): a
 * provable block may keep its kind iff every conjecture in its
 * transitive cone has been **class-axiomatised** (Lean `class`
 * declaration in the conjecture's `.lean` file). The audit
 * separates such blocks into a "conditional-on-class" classification.
 *
 * Definitions are exempt — they name constructions, not logical
 * claims.
 */
import { folioDir, deferResolution} from "@litlfred/cat-harness-tools/schemas/kg/cat-harness.js";
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { leanPackageByName } from "../schemas/lean-packages.ts";
import { findContentRepoRoot } from "@litlfred/cat-harness-tools/pipeline/repo-root.ts";
import { requirePaper } from "@litlfred/cat-harness-tools/pipeline/repo-root.ts";
import { loadBlocksUnder, reportLoadFailures } from "@litlfred/cat-harness-tools/pipeline/block-module.ts";
import type { BlockLoadFailure } from "@litlfred/cat-harness-tools/pipeline/block-module.ts";
import { paperArg } from "@litlfred/cat-harness-tools/pipeline/cli-args.ts";
import { siteDirFor } from "@litlfred/cat-harness-tools/schemas/kg/cat-harness.ts";

/** Blocks that would not import. Surfaced, never silently dropped. */
const LOAD_FAILURES: BlockLoadFailure[] = [];

// Resolve repo root from this script's location:
// pipeline/conjectural-propagation-audit.ts → repo root.
// Was rooted at this file's own location, which is the PLATFORM — but every
// path below is folio content. `findContentRepoRoot()` walks up from cwd;
// it must not use `import.meta.dir`, which resolves back through a folio's
// `folio-assistant/` symlink to the platform.
const REPO_ROOT = findContentRepoRoot();
// Was a hardcoded folio paper name in PLATFORM code; see `requirePaper`.
// `--paper <name>` (not a positional): several of these scripts already
// use argv[2] for an output path or a `--strict` flag, so a positional
// would collide. Matches `extract-status-sections.ts`.
const _paperArg = paperArg();
const ROOT = deferResolution(() => join(folioDir(REPO_ROOT),  requirePaper(_paperArg)), {
  moduleUrl: import.meta.url,
  what: "ROOT",
  under: REPO_ROOT,
});
// First non-flag argument. `process.argv[2]` alone would pick up `--paper`
// (or its value), which is how this script came to write its witness to a
// file literally named `--paper`.
const _positional = (() => {
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === "--paper") { i++; continue; }
    if (a[i].startsWith("--")) continue;
    return a[i];
  }
  return undefined;
})();
const WITNESS_OUT = _positional ??
  join(REPO_ROOT, siteDirFor(REPO_ROOT), "audits/2026-05-01-p3-1-conjectural-propagation.witness.json");

interface Block {
  label: string;
  kind: string;
  uses: string[];
  file: string;
}

const PROVABLE = new Set(["theorem", "proposition", "lemma", "corollary"]);

/**
 * Detect whether a conjecture has been class-axiomatised per
 * CLAUDE.md §3b-cond. Returns true iff EITHER:
 *   (a) the `.lean` sibling contains a `class` declaration, OR
 *   (b) the lean.ref-resolved file under `<paper>/lean/<Decl/Path>.lean`
 *       contains a `class` declaration, or
 *   (c) the file that actually *declares* the ref's final segment,
 *       located by searching the package's Lake root, contains one.
 *
 * The fallback (b) is needed because not every block keeps its
 * Lean implementation as a direct sibling — many live under the
 * Lake-package directory structure (qou:QOU.X.Y → lean/QOU/X/Y.lean).
 *
 * (c) is needed because a `lean.ref` is a **namespace + declaration**
 * path, not a file path, and (b) appends the declaration name as a
 * final path segment. That only resolves when the file happens to be
 * named after the declaration it holds. Measured on
 * `content/quantum-observable-universe` (2026-09-03): (b) resolved to a
 * **non-existent** file for all seven conjectures then reported as
 * blocking, and three of those seven — `GradedMarkovTraceExistence`
 * (`QOU/IwahoriHecke/MarkovTrace.lean:93`), `KashaevSurreal`
 * (`QOU/AppendixSurreals/Conjectures.lean:463`) and
 * `TowerGeometricLowerBound`
 * (`QOU/Mass/LevelSelectionLogarithmic.lean:48`) — already had exactly
 * the `class` the audit was reporting as absent. This is candidate (3),
 * the grep fallback, of the `lean.ref` resolution order the content
 * convention already specifies (AGENTS.md §0a); the audit implemented
 * only (1) and (2).
 *
 * Note the blast radius is smaller than the false-positive count: those
 * three accounted for 22 conjecture-instances but only **5** violator
 * blocks, because most of the affected blocks are independently blocked
 * by a genuinely un-axiomatised conjecture in the same cone.
 */
/**
 * Every `.lean` under a Lake root, cached per root. Built once and
 * reused: (c) below would otherwise walk the tree per conjecture.
 */
const LEAN_FILES = new Map<string, string[]>();
async function leanFilesUnder(root: string): Promise<string[]> {
  const hit = LEAN_FILES.get(root);
  if (hit) return hit;
  const out: string[] = [];
  const walk = async (dir: string) => {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); }
    catch { return; }
    for (const e of entries) {
      if (e.name === ".lake" || e.name === "build") continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else if (e.name.endsWith(".lean")) out.push(p);
    }
  };
  await walk(root);
  LEAN_FILES.set(root, out);
  return out;
}

const DECL_HEAD =
  String.raw`^\s*(?:@\[[^\]]*\]\s*)?(?:noncomputable\s+|private\s+|protected\s+|scoped\s+)*` +
  String.raw`(?:class|structure|theorem|lemma|def|abbrev|instance|axiom|opaque)\s+`;

/** Matches the declaration of `decl` in a Lean file. */
const declarationOf = (decl: string) =>
  new RegExp(DECL_HEAD + escapeRe(decl) + String.raw`\b`, "m");

/**
 * Per Lake root, the first file (in {@link leanFilesUnder} order) that declares
 * each name. One pass over the tree; a scan per declaration took minutes.
 */
const DECLARED_IN = new Map<string, Promise<Map<string, string>>>();
async function indexDeclarations(root: string): Promise<Map<string, string>> {
  const index = new Map<string, string>();
  for (const f of await leanFilesUnder(root)) {
    const text = await readFile(f, "utf8").catch(() => "");
    for (const m of text.matchAll(new RegExp(DECL_HEAD + String.raw`(\w+)`, "gm"))) {
      if (!index.has(m[1])) index.set(m[1], f);
    }
  }
  return index;
}

/** The first file under a Lake root that declares `decl`. */
async function fileDeclaring(root: string, decl: string): Promise<string | undefined> {
  if (/^\w+$/.test(decl)) {
    if (!DECLARED_IN.has(root)) DECLARED_IN.set(root, indexDeclarations(root));
    return (await DECLARED_IN.get(root)!).get(decl);
  }
  // A name with a character outside \w (`foo'`, `«a b»`) is not an index key.
  const declRe = declarationOf(decl);
  for (const f of await leanFilesUnder(root)) {
    if (declRe.test(await readFile(f, "utf8").catch(() => ""))) return f;
  }
  return undefined;
}

async function isClassAxiomatised(conjBlock: Block): Promise<boolean> {
  const checkText = (text: string) => /\bclass\s+\w+/.test(text);

  // (a) sibling .lean
  const sibling = conjBlock.file.replace(/\.ts$/, ".lean");
  try {
    const text = await readFile(sibling, "utf8");
    if (checkText(text)) return true;
  } catch { /* sibling absent — try (b) */ }

  // (b) lean.ref path: parse the .ts for `ref: "<pkg>:<Decl.Path>"`
  // and resolve <pkg> via the LEAN_PACKAGES registry to get the
  // Lake-root directory (e.g. "content/quantum-observable-universe/lean").
  try {
    const tsText = await readFile(conjBlock.file, "utf8");
    const refMatch = tsText.match(/ref:\s*"([^:"]+):([^"]+)"/);
    if (!refMatch) return false;
    const pkgName = refMatch[1];
    const declPath = refMatch[2];           // e.g. "QOU.Archimedean.Foo"
    const pkg = leanPackageByName(pkgName);
    if (!pkg) return false;
    const leanFile = join(
      REPO_ROOT,
      pkg.lakeRoot,
      declPath.replace(/\./g, "/") + ".lean",
    );
    try {
      const text = await readFile(leanFile, "utf8");
      return checkText(text);
    } catch { /* (b) missed — a lean.ref is a namespace path, not a
                 file path. Fall through to the grep fallback. */ }

    // (c) grep fallback: find the file that declares the ref's final
    // segment. Matches the `lean.ref` resolution order in AGENTS.md §0a.
    const decl = declPath.split(".").pop()!;
    if (!decl) return false;
    const file = await fileDeclaring(join(REPO_ROOT, pkg.lakeRoot), decl);
    return file !== undefined && checkText(await readFile(file, "utf8"));
  } catch {
    return false;
  }
}

/**
 * §3b-cond ITEM 2 — the downstream block's OWN Lean declaration must take the
 * conjecture's class as a hypothesis. Item 1 (above) only asks whether the
 * cone's conjectures are class-carried; it never opens the downstream block,
 * so a block can be reported conditional-on-class while its Lean states the
 * result unconditionally. Ported from qou's
 * `scripts/conditional-on-class-hypothesis-audit.ts` (bean qou-y3x4), whose
 * header records four narrowings of this name-shaped test that each
 * OVERSTATED the failure count. The rules it learned are kept here:
 *
 *  - both binder styles count: `[C M]` and `(h : C M)` carry the hypothesis
 *    in the type identically;
 *  - a `structure` binds exactly as a `class` does;
 *  - a carrier declared in ANY file of the Lake tree counts, not just the
 *    declaration's own file;
 *  - a file-level `variable [C M]` never appears in the binder region, and
 *    whether Lean auto-includes it is not decidable by regex, so it is
 *    reported UNDECIDED, never as a failure.
 *
 * The test is NECESSARY, not sufficient: binding a class is item 2 only if the
 * proof uses it. And an `unbound` block is a CANDIDATE for triage, not a
 * violation count: an unconditionally true theorem correctly binds nothing
 * (qou hand-checks: a numeric refutation; generic linear algebra).
 */
type Item2 =
  | "binds_cone_class"
  | "variable_undecided"
  | "binds_other_carrier"
  | "unbound"
  | "decl_unresolvable"
  | "no_cone_class";

/** Resolve a block's `lean.ref` to (file, binder region of its declaration). */
async function resolveDeclSig(tsFile: string): Promise<{ file: string; sig: string } | null> {
  let ts: string;
  try { ts = await readFile(tsFile, "utf8"); } catch { return null; }
  const m = ts.match(/ref:\s*"([^:"]+):([^"]+)"/);
  if (!m) return null;
  const pkg = leanPackageByName(m[1]);
  if (!pkg) return null;
  const declPath = m[2];
  const decl = declPath.split(".").pop()!;
  if (!decl) return null;
  const declRe = declarationOf(decl);
  const lakeRoot = join(REPO_ROOT, pkg.lakeRoot);
  const cands = [
    tsFile.replace(/\.ts$/, ".lean"),
    join(lakeRoot, declPath.replace(/\./g, "/") + ".lean"),
  ];
  const inTree = async () => fileDeclaring(lakeRoot, decl);
  for (const candidate of [...cands, inTree]) {
    const f = typeof candidate === "string" ? candidate : await candidate();
    if (f === undefined) continue;
    let text: string;
    try { text = await readFile(f, "utf8"); } catch { continue; }
    const hit = declRe.exec(text);
    if (!hit) continue;
    const rest = text.slice(hit.index);
    const ends = [rest.indexOf(":="), rest.indexOf("\nwhere"), 4000].filter((n) => n > 0);
    return { file: f, sig: rest.slice(0, Math.min(...ends)) };
  }
  return null;
}

/** Names of every `class` declared in the file carrying a conjecture. */
async function coneClassNames(conjBlock: Block): Promise<string[]> {
  const d = await resolveDeclSig(conjBlock.file);
  const file = d?.file ?? conjBlock.file.replace(/\.ts$/, ".lean");
  const text = await readFile(file, "utf8").catch(() => "");
  return [...text.matchAll(/^\s*class\s+(\w+)/gm)].map((x) => x[1]);
}

/** Every `class` / `structure` name declared under the given roots. */
async function allCarriers(roots: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (const root of roots) {
    for (const f of await leanFilesUnder(root)) {
      const t = await readFile(f, "utf8").catch(() => "");
      for (const m of t.matchAll(/^\s*(?:class|structure)\s+(\w+)/gm)) out.add(m[1]);
    }
  }
  return out;
}

const bindsName = (text: string, n: string) =>
  new RegExp(String.raw`[\[(]\s*(?:\w+\s*:\s*)?` + escapeRe(n) + String.raw`\b`).test(text);

async function classifyItem2(
  block: Block,
  coneClasses: Set<string>,
  carriers: Set<string>,
): Promise<Item2> {
  const d = await resolveDeclSig(block.file);
  if (!d) return "decl_unresolvable";
  if (coneClasses.size === 0) return "no_cone_class";
  if ([...coneClasses].some((n) => bindsName(d.sig, n))) return "binds_cone_class";
  const fileText = await readFile(d.file, "utf8").catch(() => "");
  const varLines = fileText.split("\n").filter((l) => /^\s*variable\b/.test(l)).join("\n");
  if ([...coneClasses].some((n) => bindsName(varLines, n))) return "variable_undecided";
  const bindsSome = [...d.sig.matchAll(/[\[(]\s*(?:\w+\s*:\s*)?([A-Z][\w.]*)/g)]
    .some((m) => carriers.has(m[1].split(".").pop()!));
  return bindsSome ? "binds_other_carrier" : "unbound";
}

/** Escape a declaration name for use inside a RegExp. */
function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Import each block rather than scanning its source.
 *
 * The note here used to read "Crude but sufficient parse … Avoid running
 * TS — too slow + needs deps." Measured on a 300-block corpus: the scan
 * took 34 ms and skipped 149 of them; importing took 197 ms and skipped
 * none. 0.66 ms per block is not too slow for an audit, and Bun needs no
 * dependency to import TypeScript.
 *
 * The 149 were `algorithm`, `proof` and `table` blocks — the regex
 * listed twelve of the fifteen kinds in `Block`. A `proof` block
 * invisible to the *conjectural propagation* audit is the sharp end of
 * that: this audit exists to trace what rests on a conjecture.
 */
async function loadAll(): Promise<Map<string, Block>> {
  const { blocks, failures } = await loadBlocksUnder(ROOT());
  if (reportLoadFailures(failures)) LOAD_FAILURES.push(...failures);
  return blocks;
}

function transitivelyTouchesConjecture(
  start: string,
  blocks: Map<string, Block>,
  cache: Map<string, Set<string>>,
): Set<string> {
  if (cache.has(start)) return cache.get(start)!;
  const visited = new Set<string>();
  const conjAncestors = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const cur = stack.pop()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const block = blocks.get(cur);
    if (!block) continue;
    for (const u of block.uses) {
      // Skip cross-paper / external refs (paper-dir:label or https).
      if (u.includes(":") && !u.startsWith("conj:") && !u.startsWith("def:")
          && !u.startsWith("thm:") && !u.startsWith("prop:")
          && !u.startsWith("lem:") && !u.startsWith("cor:")
          && !u.startsWith("rem:") && !u.startsWith("ex:")
          && !u.startsWith("sim:") && !u.startsWith("eq:")) {
        continue; // qualified cross-paper ref or URL
      }
      if (u.startsWith("conj:")) conjAncestors.add(u);
      if (!visited.has(u)) stack.push(u);
    }
  }
  cache.set(start, conjAncestors);
  return conjAncestors;
}

// The lean.ref routes (b) and (c) above, and the item-2 check, need the
// folio's Lean package list. Without it `leanPackageByName` answers
// "not found" for every ref, so only sibling `.lean` files were ever read:
// measured on qou (2026-12-15), 4 conditional-on-class blocks, every one of
// which then had an unresolvable declaration. Same wiring as
// `lean-triviality-probe.ts`.
{
  const pkgModule = join(REPO_ROOT, "schemas", "lean-packages.ts");
  let pkgCount = 0;
  if (existsSync(pkgModule)) {
    const { configureLeanPackages } = await import("./lean-formal-ref.ts");
    const m = (await import(pkgModule)) as {
      LEAN_PACKAGES?: Parameters<typeof configureLeanPackages>[0];
      default?: Parameters<typeof configureLeanPackages>[0];
    };
    const pkgs = m.LEAN_PACKAGES ?? m.default;
    if (Array.isArray(pkgs)) { configureLeanPackages(pkgs); pkgCount = pkgs.length; }
  }
  if (!pkgCount) {
    console.log(
      `  !! no Lean packages configured (looked for ${pkgModule}): only sibling .lean files ` +
        `are read, so class detection and item 2 are UNCHECKED for lean.ref blocks, not clean.`,
    );
  }
}

const blocks = await loadAll();
console.log(`Loaded ${blocks.size} blocks.`);

// Build set of class-axiomatised conjectures (per §3b-cond).
// Parallelize file I/O — sequential await would scale poorly with
// the number of conjectures.
const classAxiomatised = new Set<string>();
await Promise.all(
  [...blocks].filter(([_, block]) => block.kind === "conjecture")
    .map(async ([label, block]) => {
      if (await isClassAxiomatised(block)) classAxiomatised.add(label);
    })
);
console.log(`Class-axiomatised conjectures (§3b-cond eligible): ${classAxiomatised.size}`);
for (const c of [...classAxiomatised].sort()) console.log(`  ${c}`);

// Class names per class-axiomatised conjecture, and every carrier in the
// Lake trees the corpus's blocks point into (for item 2).
const conjClasses = new Map<string, string[]>();
await Promise.all([...classAxiomatised].map(async (c) =>
  conjClasses.set(c, await coneClassNames(blocks.get(c)!))));
const lakeRoots = new Set<string>();
for (const [, b] of blocks) {
  const ts = await readFile(b.file, "utf8").catch(() => "");
  const m = ts.match(/ref:\s*"([^:"]+):/);
  const pkg = m ? leanPackageByName(m[1]) : undefined;
  if (pkg) lakeRoots.add(join(REPO_ROOT, pkg.lakeRoot));
}
const carriers = await allCarriers([...lakeRoots, ROOT()]);

type Entry = { label: string; kind: string; conj: string[]; file: string };
const cache = new Map<string, Set<string>>();
const violators: Entry[] = [];
const conditional: (Entry & { item2: Item2 })[] = [];
const item2Unbound: Entry[] = [];
for (const [label, block] of blocks) {
  if (!PROVABLE.has(block.kind)) continue;
  const conjAncestors = transitivelyTouchesConjecture(label, blocks, cache);
  if (conjAncestors.size === 0) continue;
  // §3b-cond eligible iff every conjecture in cone is class-axiomatised
  const allClassAxiomatised = [...conjAncestors].every((c) =>
    classAxiomatised.has(c));
  const entry = {
    label,
    kind: block.kind,
    conj: [...conjAncestors],
    file: block.file.replace(REPO_ROOT + "/", ""),
  };
  if (!allClassAxiomatised) { violators.push(entry); continue; }
  const cone = new Set<string>();
  for (const c of conjAncestors) for (const n of conjClasses.get(c) ?? []) cone.add(n);
  const item2 = await classifyItem2(block, cone, carriers);
  if (item2 === "unbound") item2Unbound.push(entry);
  else conditional.push({ ...entry, item2 });
}

violators.sort((a, b) => a.label.localeCompare(b.label));
conditional.sort((a, b) => a.label.localeCompare(b.label));
item2Unbound.sort((a, b) => a.label.localeCompare(b.label));
const item2Counts: Record<string, number> = {};
for (const c of conditional) item2Counts[c.item2] = (item2Counts[c.item2] ?? 0) + 1;
console.log(`\nViolators (cone touches non-class-axiomatised conjecture): ${violators.length}`);
console.log(`Conditional-on-class (cone fully class-axiomatised, item 2 not refuted): ${conditional.length}`);
for (const [k, n] of Object.entries(item2Counts).sort()) console.log(`  item 2 ${k.padEnd(22)} ${n}`);
console.log(`Item-1 pass, item-2 fail (Lean binds no carrier; CANDIDATES, not violations): ${item2Unbound.length}`);
console.log();
if (conditional.length > 0) {
  console.log(`--- Conditional-on-class (eligible under §3b-cond) ---`);
  for (const v of conditional.slice(0, 20)) {
    console.log(`  ${v.kind.padEnd(11)} ${v.label.padEnd(60)} via {${v.conj.join(", ")}}`);
  }
  if (conditional.length > 20) console.log(`  … (${conditional.length - 20} more)`);
  console.log();
}
console.log(`--- Violators (require demotion to conjecture or class-axiomatisation) ---`);
for (const v of violators.slice(0, 20)) {
  console.log(`  ${v.kind.padEnd(11)} ${v.label.padEnd(60)} via {${v.conj.slice(0, 3).join(", ")}${v.conj.length > 3 ? ", …" : ""}}`);
}
if (violators.length > 20) console.log(`  … (${violators.length - 20} more)`);
if (item2Unbound.length > 0) {
  console.log(`\n--- Item-1 pass, item-2 fail (§3b-cond item 2: the block's Lean binds no class) ---`);
  for (const v of item2Unbound.slice(0, 20)) console.log(`  ${v.kind.padEnd(11)} ${v.label}`);
  if (item2Unbound.length > 20) console.log(`  … (${item2Unbound.length - 20} more)`);
}

// Also emit a witness JSON.
await Bun.write(
  WITNESS_OUT,
  JSON.stringify(
    {
      audit: "conjectural-propagation (CLAUDE.md §3b + §3b-cond)",
      generated: new Date().toISOString(),
      total_blocks: blocks.size,
      // Coverage, in the artifact itself: a consumer must be able to see
      // that this run did not read the whole corpus. `0` is a claim; the
      // field's absence used to be one too, silently.
      blocks_failed_to_load: LOAD_FAILURES.length,
      failed_to_load: LOAD_FAILURES.map((f) => f.file),
      class_axiomatised_conjectures: [...classAxiomatised].sort(),
      provable_blocks_touching_conjecture:
        violators.length + conditional.length + item2Unbound.length,
      violators,
      // Item 1 AND item 2 not refuted. Each entry's `item2` says how item 2
      // was decided; only `binds_cone_class` is a positive check, and even it
      // is necessary, not sufficient (item 5 is not checked here).
      conditional_on_class: conditional,
      conditional_item2_counts: item2Counts,
      // Item 1 passes, item 2 fails: the block's own Lean declaration binds
      // no class or structure at all. A candidate set for triage — an
      // unconditionally true theorem correctly binds nothing.
      item2_unbound: item2Unbound,
    },
    null,
    2,
  ),
);
console.log(`\nWitness: ${WITNESS_OUT.replace(REPO_ROOT + "/", "")}`);
