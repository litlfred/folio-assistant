#!/usr/bin/env bun
/**
 * lean-axioms — record the axioms each paged Lean declaration depends on, as
 * the `axioms.json` (`folio-lean-axioms/v1`) the Lean KG's declaration nodes
 * read (`lean-kg-pages.ts`, `lean-kg-publish.ts --axioms`).
 *
 * doc-gen4's declaration data says nothing about axioms, and only Lean can:
 * this writes one `.lean` file that imports the declarations' modules and runs
 * `#print axioms <decl>` for each, runs it with `lake env lean` under the
 * package's Lake root, and reads Lean's answers. It needs the package BUILT
 * (a warm cache, `lean-cache-restore`); it starts no build of its own, and
 * refuses with exit 2 when `lake` is not on PATH rather than reporting no
 * axioms.
 *
 *   bun run folio-assistant-sci/adapters/paper/lean/lean-axioms.ts \
 *     --lake-root folio/<paper>/lean --kg <viewer or data dir> --out axioms.json \
 *     [--ref <sha>] [--batch 200] [--dry-run]
 *
 * The declarations are the KG's paged ones (`data/d/*.jsonld`), each with its
 * module. A declaration Lean cannot find is left out of the file, so its node
 * keeps saying "not recorded" rather than "none".
 *
 * Exit 0 written; 1 Lean failed on every batch; 2 usage, no KG, or no lake.
 *
 * @module folio-assistant-sci/adapters/paper/lean/lean-axioms
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AxiomsFile } from "./lean-kg-pages.ts";

/** A Lean name as it may be written in source: each component guillemeted unless it is a plain identifier. */
export function leanIdent(name: string): string {
  return name
    .split(".")
    .map((c) => (/^[A-Za-z_][A-Za-z0-9_'!?]*$/.test(c) ? c : `«${c}»`))
    .join(".");
}

/**
 * Lean's `#print axioms` answers, by declaration name: `'X' depends on axioms:
 * [a, b, …]` (the list may wrap over lines) and `'X' does not depend on any
 * axioms`. Guillemets are dropped from names, so a name matches the KG's.
 */
export function parseAxioms(out: string): Record<string, string[]> {
  const res: Record<string, string[]> = {};
  const clean = (n: string) => n.replace(/[«»]/g, "").trim();
  for (const m of out.matchAll(/^'([^\n]+?)' depends on axioms: \[([^\]]*)\]/gm)) {
    res[clean(m[1]!)] = m[2]!.split(",").map((a) => clean(a.replace(/\s+/g, " "))).filter(Boolean);
  }
  for (const m of out.matchAll(/^'([^\n]+?)' does not depend on any axioms/gm)) res[clean(m[1]!)] = [];
  return res;
}

/** The paged declarations of a published KG: name and module, read from `data/d/*.jsonld`. */
export function pagedDeclarations(data: string): Array<{ name: string; module: string }> {
  const dir = join(data, "d");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".jsonld"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf-8")) as { name?: string; module?: { name?: string } })
    .filter((n) => typeof n.name === "string" && typeof n.module?.name === "string")
    .map((n) => ({ name: n.name!, module: n.module!.name! }));
}

/** The `.lean` source that prints the axioms of `decls`. */
export function axiomsSource(decls: ReadonlyArray<{ name: string; module: string }>): string {
  const mods = [...new Set(decls.map((d) => d.module))].sort();
  return `${mods.map((m) => `import ${leanIdent(m)}`).join("\n")}\n\n${decls.map((d) => `#print axioms ${leanIdent(d.name)}`).join("\n")}\n`;
}

function main(): number {
  const argv = process.argv.slice(2);
  const at = (f: string): string | undefined => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const lakeRoot = at("--lake-root"), kg = at("--kg"), out = at("--out");
  if (!lakeRoot || !kg || !out) {
    console.error("usage: lean-axioms.ts --lake-root <dir> --kg <viewer or data dir> --out <axioms.json> [--ref <sha>] [--batch 200] [--dry-run]");
    return 2;
  }
  const data = existsSync(join(resolve(kg), "data", "index.json")) ? join(resolve(kg), "data") : resolve(kg);
  const decls = pagedDeclarations(data);
  if (!decls.length) {
    console.error(`? ${data} has no paged declarations (data/d/*.jsonld): publish it with lean-kg-publish.ts first`);
    return 2;
  }
  const batch = Math.max(1, Number(at("--batch") ?? 200));
  if (argv.includes("--dry-run")) {
    console.log(axiomsSource(decls.slice(0, batch)));
    console.log(`-- ${decls.length} declaration(s) in ${Math.ceil(decls.length / batch)} batch(es); would run: lake env lean <file> in ${lakeRoot}`);
    return 0;
  }
  if (spawnSync("lake", ["--version"], { stdio: "ignore" }).status !== 0) {
    console.error("? lake is not on PATH: install the toolchain (lean-toolchain-setup) and restore the cache (lean-cache-restore) first");
    return 2;
  }
  const axioms: Record<string, string[]> = {};
  const tmp = mkdtempSync(join(tmpdir(), "lean-axioms-"));
  let failed = 0, batches = 0;
  try {
    for (let i = 0; i < decls.length; i += batch) {
      batches++;
      const file = join(tmp, `Axioms${i}.lean`);
      writeFileSync(file, axiomsSource(decls.slice(i, i + batch)));
      const r = spawnSync("lake", ["env", "lean", file], { cwd: resolve(lakeRoot), encoding: "utf-8", maxBuffer: 256 * 1024 * 1024 });
      const got = parseAxioms(`${r.stdout ?? ""}\n${r.stderr ?? ""}`);
      if (Object.keys(got).length === 0) failed++;
      Object.assign(axioms, got);
      console.log(`  batch ${batches}: ${Object.keys(got).length} of ${Math.min(batch, decls.length - i)} recorded${r.status ? ` (lean exited ${r.status})` : ""}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  const file: AxiomsFile = { schema: "folio-lean-axioms/v1", ...(at("--ref") ? { ref: at("--ref") } : {}), axioms };
  writeFileSync(out, JSON.stringify(file));
  console.log(`lean-axioms: ${Object.keys(axioms).length} of ${decls.length} declaration(s) recorded into ${out}`);
  return failed === batches ? 1 : 0;
}

if (import.meta.main) process.exit(main());
