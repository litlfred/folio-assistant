#!/usr/bin/env bun
/**
 * lean-subkgs — one Lean sub-KG viewer per Lake package of a folio, derived
 * from the folio's own declarations, so a paper that gains Lean gains its
 * viewer without a hand-kept list.
 *
 * Owner, 2026-11-24: "separate qou, UGB and Leitner2005 into own lean sub-KGs";
 * 2026-12-04: "make sure each paper in a repo/folio gets its lean visualiser",
 * "follow same pattern like site_sub/en/<harness>/lean/sub-graph", "make it
 * folio-asst-sci". A folio carried the package list by hand in its site step
 * (qou's `LEAN_PACKAGES`), so a new paper package had no viewer until someone
 * noticed. This reads the list instead.
 *
 * WHERE THE LIST COMES FROM
 *
 *   packages  every `[[require]]` of the root lakefile with a local `path`
 *             whose directory holds a lakefile.toml (a remote require such as
 *             Mathlib has no `path` and is skipped);
 *   viewers   every directory of the instance declaration (`<instance>.json`)
 *             with graph typology `lean`, at the same path, whose
 *             `coverage.visualiser[].ref` names `<route>/index.html`.
 *
 * A package with no matching viewer is an error: the instance must declare
 * where its sub-KG is published. Roots come from the package's own lakefile
 * (each `lean_lib` name, and the first segment of its globs and roots).
 *
 * USAGE (from the folio checkout root)
 *
 *   lean-subkgs.ts --instance qou.json --lakefile lakefile.toml --check
 *       exit 1, naming each package and what to declare, when one has no viewer
 *   lean-subkgs.ts --instance qou.json --lakefile lakefile.toml --list
 *       one `<package>\t<package dir>\t<route>\t<title>` line per package
 *   lean-subkgs.ts --instance qou.json --lakefile lakefile.toml \
 *       --store lean --site <dir> [--strict] -- <lean-kg-publish args>
 *       cuts each package's sub-KG out of the mounted Lean store with
 *       lean-kg-publish --from-kg, at its declared route, with --sibling for
 *       every other package. Arguments after `--` go to every lean-kg-publish
 *       call (--repo, --ref, --content-root, --paper-base, --no-rail, ...).
 *
 * A STORE THAT IS BEHIND. The store is built by `lean-html-docs` and pushed to
 * its branch; it is not rebuilt by a site build. When it holds no module of a
 * package (a package added after the last render), this writes a placeholder
 * page at the package's route that says so and links the package's source,
 * and warns with the command that refreshes the store. With --strict that is
 * an error instead. It never invents declarations.
 *
 * EXIT CODES  0 ok   1 a package has no declared viewer, or (--strict) is
 * missing from the store, or a publish failed   2 usage
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export interface LeanPackage {
  name: string;
  /** The package directory, relative to the folio root, with a trailing slash. */
  dir: string;
  roots: string[];
  /** The declared viewer route, e.g. `en/lean/qou`; undefined when none is declared. */
  route?: string;
  title?: string;
}

type Toml = Record<string, unknown>;
const parseToml = (text: string): Toml => (Bun as unknown as { TOML: { parse(s: string): Toml } }).TOML.parse(text);
const slash = (p: string) => (p.endsWith("/") ? p : `${p}/`);

/** The module roots of one Lake package: each lean_lib name and the first segment of its globs and roots. */
export function packageRoots(lakefile: Toml): string[] {
  const roots = new Set<string>();
  for (const lib of (lakefile.lean_lib as Toml[] | undefined) ?? []) {
    roots.add(String(lib.name));
    for (const g of [...((lib.globs as string[]) ?? []), ...((lib.roots as string[]) ?? [])]) roots.add(g.split(".")[0]!.replace(/\+$/, ""));
  }
  return [...roots].sort();
}

/** Every local-path package of the root lakefile, joined to the instance's declared Lean viewers. */
export function leanPackages(root: string, rootLakefile: Toml, instance: { directories?: Toml[] }): LeanPackage[] {
  const viewers = new Map<string, { route: string; title?: string }>();
  for (const d of instance.directories ?? []) {
    if (!((d.graphTypologies as string[]) ?? []).includes("lean") || typeof d.path !== "string") continue;
    for (const v of (((d.coverage as Toml | undefined)?.visualiser as Toml[]) ?? [])) {
      const m = /^(.*)\/index\.html$/.exec(String(v.ref ?? ""));
      if (m) { viewers.set(slash(d.path), { route: m[1]!, title: v.title as string | undefined }); break; }
    }
  }
  const out: LeanPackage[] = [];
  for (const r of (rootLakefile.require as Toml[] | undefined) ?? []) {
    if (typeof r.path !== "string") continue;
    const dir = slash(r.path.replace(/^\.\//, ""));
    const lf = join(root, dir, "lakefile.toml");
    if (!existsSync(lf)) continue;
    const v = viewers.get(dir);
    out.push({ name: String(r.name), dir, roots: packageRoots(parseToml(readFileSync(lf, "utf8"))), route: v?.route, title: v?.title });
  }
  return out;
}

/** What is missing, one actionable line per package with no declared viewer. */
export function missingViewers(pkgs: LeanPackage[], instanceFile: string): string[] {
  return pkgs.filter((p) => !p.route).map((p) =>
    `${p.name} (${p.dir}): ${instanceFile} has no directory at path "${p.dir}" with graphTypologies ["lean"] and a coverage.visualiser ref "<route>/index.html" (the pattern: en/lean/${p.name}/index.html)`);
}

/** The module names the mounted store holds. */
export function storeModules(store: string): string[] {
  const idx = JSON.parse(readFileSync(join(store, "data", "index.json"), "utf8")) as { modules: ({ name: string } | string)[] };
  return idx.modules.map((m) => (typeof m === "string" ? m : m.name));
}

export const inStore = (p: LeanPackage, mods: string[]) => mods.some((m) => p.roots.some((r) => m === r || m.startsWith(`${r}.`)));

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The page written at a package's route when the store has none of its modules. */
export function placeholderPage(p: LeanPackage, sourceUrl?: string): string {
  const src = sourceUrl ? ` Its source is <a href="${esc(sourceUrl)}">${esc(p.dir)}</a>.` : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(p.title ?? `Lean: ${p.name}`)}</title></head>
<body><main><h1>${esc(p.title ?? `Lean: ${p.name}`)}</h1>
<p>The Lean store has not been rendered since Lake package <code>${esc(p.name)}</code> (modules ${p.roots.map((r) => `<code>${esc(r)}</code>`).join(", ")}) was added, so its declarations are not shown here yet.${src}</p>
</main></body></html>
`;
}

function main(argv: string[]): number {
  const sep = argv.indexOf("--");
  const own = sep < 0 ? argv : argv.slice(0, sep);
  const pass = sep < 0 ? [] : argv.slice(sep + 1);
  const at = (f: string) => { const i = own.indexOf(f); return i >= 0 ? own[i + 1] : undefined; };
  const has = (f: string) => own.includes(f);
  const instanceFile = at("--instance"), lakefileFile = at("--lakefile");
  if (!instanceFile || !lakefileFile) {
    console.error("usage: lean-subkgs.ts --instance <instance.json> --lakefile <root lakefile.toml> (--check | --list | --store <dir> --site <dir> [--strict] [-- <lean-kg-publish args>])");
    return 2;
  }
  const root = dirname(resolve(lakefileFile));
  const pkgs = leanPackages(root, parseToml(readFileSync(lakefileFile, "utf8")), JSON.parse(readFileSync(instanceFile, "utf8")));
  const missing = missingViewers(pkgs, instanceFile);
  for (const m of missing) console.error(`lean-subkgs: Lean package without its sub-KG viewer: ${m}`);
  if (has("--check")) { if (!missing.length) console.log(`lean-subkgs: ${pkgs.length} Lean packages, each with its sub-KG viewer`); return missing.length ? 1 : 0; }
  if (has("--list")) {
    for (const p of pkgs) if (p.route) console.log([p.name, p.dir, p.route, p.title ?? p.name].join("\t"));
    return missing.length ? 1 : 0;
  }
  const store = at("--store"), site = at("--site");
  if (!store || !site) { console.error("lean-subkgs: --store and --site are required to publish (or pass --check / --list)"); return 2; }
  if (missing.length) return 1;
  const mods = storeModules(store);
  const kg = join(import.meta.dir, "lean-kg-publish.ts");
  const passAt = (f: string) => { const i = pass.indexOf(f); return i >= 0 ? pass[i + 1] : undefined; };
  let rc = 0;
  for (const p of pkgs) {
    if (!inStore(p, mods)) {
      const msg = `the Lean store at ${store} has no module of ${p.name} (${p.roots.join(", ")}); refresh it: lean-docs-build.sh --lake-root ${p.dir.replace(/\/$/, "")} --lib ${p.roots.join(" --lib ")}, then lean-kg-publish --doc-data into the store and branch-store.ts push`;
      if (has("--strict")) { console.error(`lean-subkgs: ${msg}`); rc = 1; continue; }
      console.error(`::warning::lean-subkgs: ${msg}. Wrote a placeholder at /${p.route}/.`);
      const repo = passAt("--repo"), ref = passAt("--ref");
      const url = repo && ref ? `https://github.com/${repo}/tree/${ref}/${p.dir}` : undefined;
      mkdirSync(join(site, p.route!), { recursive: true });
      writeFileSync(join(site, p.route!, "index.html"), placeholderPage(p, url));
      continue;
    }
    const sib = pkgs.filter((o) => o !== p).flatMap((o) => ["--sibling", o.roots.map((r) => `${o.name}/${r}`).join(",")]);
    const r = Bun.spawnSync(["bun", "run", kg, "--from-kg", store, "--site", site, "--route", p.route!, "--modules", p.roots.join(","), ...sib, ...pass], { stdout: "inherit", stderr: "inherit" });
    if (r.exitCode !== 0 || !existsSync(join(site, p.route!, "data", "index.json"))) { console.error(`lean-subkgs: the ${p.name} sub-KG was not written`); rc = 1; }
    else console.log(`lean-subkgs: ${p.name} -> /${p.route}/`);
  }
  return rc;
}

if (import.meta.main) process.exit(main(process.argv.slice(2)));
