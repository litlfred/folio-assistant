#!/usr/bin/env bun
/**
 * stage-own-docs.ts — stage this layer's own reader-facing docs into its
 * standalone Jekyll site source (`--source`), and write clean HTML forwarding
 * pages + release-IRI library artefacts into the built site (`--site`).
 *
 * Why this exists:
 * - On an umbrella site, `compose-docs.ts` composes `docs/` (declared with
 *   `composed: true`) under `<siteSource>/folio-assistant-sci/`, so
 *   `docs/guides/<slug>.md` becomes `/folio-assistant-sci/guides/<slug>.html`.
 * - On `folio-assistant-sci`'s own standalone site, `build-instance-site.ts`
 *   invokes `compose-docs.ts --shell --instance folio-assistant-sci`, which
 *   skips `composedInstances` and copies only `--home docs/index.md`.
 * - `--source <siteSourceDir>` stages `docs/guides/**` and `docs/assets/**`
 *   (excluding `index.md`, `docs.json`, `README.md`, `source/`, `site/`,
 *   `wireframes/`, `_data/`, and dotfiles) into
 *   `<siteSourceDir>/<instanceName>/<rel>`, plus a minimal
 *   `<siteSourceDir>/<instanceName>/guides/index.md` (`title: Authoring guides`,
 *   `has_children: true`) when absent so Jekyll resolves `parent: Authoring guides`.
 * - `--site <builtSiteDir>` writes forwarding pages at
 *   `<builtSiteDir>/guides/<rel>.html` -> `../<instanceName>/guides/<rel>.html`
 *   so both canonical (`/folio-assistant-sci/guides/<slug>.html`) and short
 *   (`/guides/<slug>.html`) URLs work without 404s, and stages release-IRI
 *   `v0/library/**` artefacts referenced by `v0/references/**` so
 *   `build-instance-site.ts` passes with `links: "refuse"` (0 broken links).
 *
 * Usage:
 *   bun run scripts/stage-own-docs.ts --source <siteSourceDir> [--root <instanceRoot>]
 *   bun run scripts/stage-own-docs.ts --site <builtSiteDir> [--root <instanceRoot>]
 *
 * @module folio-assistant-sci/scripts/stage-own-docs
 * @covers docs
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

/** Top-level `docs/` entries that are metadata, source blocks, KG projections, or chrome data rather than reader-facing pages/assets. */
export const EXCLUDED_DOCS_ROOT_ENTRIES = new Set([
  "index.md",
  "docs.json",
  "README.md",
  "source",
  "site",
  "wireframes",
  "_data",
]);

export interface StageSourceResult {
  instance: string;
  copied: string[];
  guidesIndexWritten: boolean;
}

export interface StageSiteResult {
  instance: string;
  forwardsWritten: string[];
  forwardsSkipped: string[];
  libraryFilesWritten: string[];
  bpmnPanelsWired: string[];
}

/** Read the instance's declared name from `<instanceRoot>/folio-assistant-sci.json` (or fallback `"folio-assistant-sci"`). */
export function readInstanceName(instanceRoot: string): string {
  const declPath = join(instanceRoot, "folio-assistant-sci.json");
  if (!existsSync(declPath)) return "folio-assistant-sci";
  try {
    const parsed = JSON.parse(readFileSync(declPath, "utf-8")) as { name?: unknown };
    return typeof parsed.name === "string" && parsed.name.trim() !== "" ? parsed.name.trim() : "folio-assistant-sci";
  } catch {
    return "folio-assistant-sci";
  }
}

/** Walk `dir` recursively and return relative POSIX paths, skipping dotfiles and `README.md`. */
function walkReaderFiles(dir: string, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    if (!entry.isDirectory() && /^readme\.md$/i.test(entry.name)) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const top = rel.split("/")[0]!;
    if (EXCLUDED_DOCS_ROOT_ENTRIES.has(top)) continue;
    if (entry.isDirectory()) out.push(...walkReaderFiles(dir, rel));
    else out.push(rel);
  }
  return out.sort();
}

/** Extract front-matter `title` and `nav_order` from a Markdown file for the generated `Authoring guides` index. */
export function readGuideFrontMatter(md: string, fallbackSlug: string): { title: string; navOrder: number } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md);
  if (!m) return { title: fallbackSlug, navOrder: 999 };
  const fm = m[1]!;
  const titleMatch = /^title:\s*(?:"([^"]+)"|'([^']+)'|(.+))$/m.exec(fm);
  const rawTitle = (titleMatch?.[1] ?? titleMatch?.[2] ?? titleMatch?.[3] ?? fallbackSlug).trim();
  const orderMatch = /^nav_order:\s*(\d+)\s*$/m.exec(fm);
  const navOrder = orderMatch ? Number(orderMatch[1]) : 999;
  return { title: rawTitle || fallbackSlug, navOrder };
}

/** Build the standalone site's `Authoring guides` parent index page so Just the Docs resolves `parent: Authoring guides` cleanly. */
export function renderGuidesIndexMd(guides: readonly { href: string; title: string; navOrder: number }[]): string {
  const sorted = [...guides].sort((a, b) => a.navOrder - b.navOrder || a.title.localeCompare(b.title));
  const bullets = sorted.map((g) => `- [${g.title}](${g.href})`).join("\n");
  return [
    "---",
    "layout: default",
    "title: Authoring guides",
    "nav_order: 2",
    "has_children: true",
    "---",
    "",
    "# Authoring guides",
    "",
    "Step-by-step hands-on tutorials for authoring, formalizing in Lean 4, and publishing scientific papers with `folio-assistant-sci`.",
    "",
    bullets,
    "",
  ].join("\n");
}

/**
 * Mode 1 (`--source <siteSourceDir>`): copy reader-facing files from
 * `<instanceRoot>/docs/` into `<siteSourceDir>/<instance>/<rel>`.
 */
export function stageOwnDocsSource(siteSourceDir: string, instanceRoot: string): StageSourceResult {
  const docsDir = join(instanceRoot, "docs");
  const instance = readInstanceName(instanceRoot);
  if (!existsSync(docsDir) || !statSync(docsDir).isDirectory()) {
    throw new Error(`stage-own-docs --source: docs directory not found at ${docsDir}`);
  }
  mkdirSync(siteSourceDir, { recursive: true });
  const copied: string[] = [];
  for (const rel of walkReaderFiles(docsDir)) {
    const src = join(docsDir, ...rel.split("/"));
    const dstRel = `${instance}/${rel}`;
    const dst = join(siteSourceDir, ...dstRel.split("/"));
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(src, dst);
    copied.push(dstRel);
  }

  let guidesIndexWritten = false;
  const stagedGuidesDir = join(siteSourceDir, instance, "guides");
  const stagedGuidesIndex = join(stagedGuidesDir, "index.md");
  const rootGuidesIndex = join(siteSourceDir, "guides", "index.md");
  if (existsSync(stagedGuidesDir) && !existsSync(stagedGuidesIndex) && !existsSync(rootGuidesIndex)) {
    const guideItems: { href: string; title: string; navOrder: number }[] = [];
    for (const entry of readdirSync(stagedGuidesDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md") || entry.name === "index.md") continue;
      const stem = entry.name.slice(0, -3);
      const md = readFileSync(join(stagedGuidesDir, entry.name), "utf-8");
      const meta = readGuideFrontMatter(md, stem);
      guideItems.push({ href: `${stem}.html`, title: meta.title, navOrder: meta.navOrder });
    }
    if (guideItems.length > 0) {
      writeFileSync(stagedGuidesIndex, renderGuidesIndexMd(guideItems));
      guidesIndexWritten = true;
    }
  }

  return { instance, copied, guidesIndexWritten };
}

const escHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Render a clean HTML5 forwarding page preserving `?query` and `#hash` with meta-refresh, canonical link, and fallback anchor. */
export function renderGuideForwardHtml(relativeTarget: string): string {
  const escaped = escHtml(relativeTarget);
  const jsTarget = JSON.stringify(relativeTarget).replace(/</g, "\\u003c");
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Redirecting…</title>",
    `<link rel="canonical" href="${escaped}">`,
    `<meta http-equiv="refresh" content="0; url=${escaped}">`,
    '<meta name="robots" content="noindex">',
    `<script>location.replace(${jsTarget} + location.search + location.hash);</script>`,
    "</head>",
    "<body>",
    `<p>Redirecting to <a href="${escaped}">${escaped}</a>.</p>`,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

/** Walk `dir` recursively for files ending with `ext`, returning relative POSIX paths. */
function walkByExt(dir: string, ext: string, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...walkByExt(dir, ext, rel));
    else if (entry.name.endsWith(ext)) out.push(rel);
  }
  return out.sort();
}

/** Render a minimal HTML representation of a release-IRI library entry (`v0/library/<entry>/index.html`). */
function renderLibraryEntryIriHtml(entryId: string, manifestJsonLd: string): string {
  const safeJson = manifestJsonLd.trim().replace(/<\//g, "<\\/");
  const safeId = escHtml(entryId);
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>Library entry: ${safeId}</title>`,
    '<link rel="alternate" type="application/ld+json" href="manifest.jsonld">',
    '<script type="application/ld+json">',
    safeJson,
    "</script>",
    "</head>",
    "<body>",
    `<h1>Library entry: <code>${safeId}</code></h1>`,
    '<p>Machine-readable manifest: <a href="manifest.jsonld">manifest.jsonld</a>.</p>',
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

/**
 * Upgrade `<div class="bpmn-figure" id="figure-...">` blocks in a built guide HTML page
 * with `<div class="pt-diagram" data-panel=".../<stem>.tasks.json">` + `task-panel.{css,js}`
 * whenever `<builtSiteDir>/en/cat-harness/processes/<stem>.tasks.json` exists, so embedded
 * BPMN diagrams on guide pages carry the live Knowledge-Graph `i` task/role/skill popups
 * and `[+]` subprocess drilldown links.
 */
export function wireBpmnTaskPanelsInHtml(html: string, guideHtmlAbs: string, builtSiteDir: string): { html: string; wiredStems: string[] } {
  const procDir = join(builtSiteDir, "en", "cat-harness", "processes");
  const panelCssAbs = join(procDir, "task-panel.css");
  const panelJsAbs = join(procDir, "task-panel.js");
  if (!existsSync(panelCssAbs) || !existsSync(panelJsAbs) || html.includes('class="pt-diagram"')) {
    return { html, wiredStems: [] };
  }

  const relProcDir = relative(dirname(guideHtmlAbs), procDir).split(sep).join("/");
  const wiredStems: string[] = [];
  const figRe = /<div class="bpmn-figure"[^>]*>[\s\S]*?<img\b[^>]*\bsrc="[^"]*\/assets\/img\/workflows\/([A-Za-z0-9_-]+)\.svg"[^>]*>[\s\S]*?<\/div>/g;

  let next = html.replace(figRe, (block, stem: string) => {
    const sidecarAbs = join(procDir, `${stem}.tasks.json`);
    if (!existsSync(sidecarAbs)) return block;
    wiredStems.push(stem);
    const relSidecar = escHtml(`${relProcDir}/${stem}.tasks.json`);
    return `<div class="pt-diagram" data-panel="${relSidecar}">\n${block}\n</div>`;
  });

  if (wiredStems.length > 0) {
    const cssTag = `<link rel="stylesheet" href="${escHtml(`${relProcDir}/task-panel.css`)}">`;
    const jsTag = `<script src="${escHtml(`${relProcDir}/task-panel.js`)}" defer></script>`;
    if (next.includes("</head>")) {
      next = next.replace("</head>", `${cssTag}\n</head>`);
    } else {
      next = `${cssTag}\n${next}`;
    }
    if (next.includes("</body>")) {
      next = next.replace("</body>", `${jsTag}\n</body>`);
    } else {
      next = `${next}\n${jsTag}\n`;
    }
  }
  return { html: next, wiredStems };
}

/**
 * Mode 2 (`--site <builtSiteDir>`):
 * 1. Write forwarding HTML pages at `<builtSiteDir>/guides/<rel>.html` ->
 *    `../<instance>/guides/<rel>.html` when absent.
 * 2. Wire interactive Knowledge-Graph BPMN task/skill/subprocess panels (`pt-diagram`)
 *    onto `<div class="bpmn-figure">` blocks in `<builtSiteDir>/<instance>/guides/*.html`.
 * 3. Stage release-IRI `v0/library/<entry>/**` and
 *    `v0/<instance>/library/<entry>/sections/**` artefacts referenced by
 *    `v0/references/**` when absent, so `--links refuse` resolves every
 *    self-address link cleanly.
 */
export function stageOwnDocsSite(builtSiteDir: string, instanceRoot: string): StageSiteResult {
  const instance = readInstanceName(instanceRoot);
  if (!existsSync(builtSiteDir) || !statSync(builtSiteDir).isDirectory()) {
    throw new Error(`stage-own-docs --site: built site directory not found at ${builtSiteDir}`);
  }
  const canonicalGuidesDir = join(builtSiteDir, instance, "guides");
  const forwardsWritten: string[] = [];
  const forwardsSkipped: string[] = [];
  const bpmnPanelsWired: string[] = [];

  for (const relHtml of walkByExt(canonicalGuidesDir, ".html")) {
    const canonicalAbs = join(canonicalGuidesDir, ...relHtml.split("/"));
    const origHtml = readFileSync(canonicalAbs, "utf-8");
    const enhanced = wireBpmnTaskPanelsInHtml(origHtml, canonicalAbs, builtSiteDir);
    if (enhanced.wiredStems.length > 0) {
      writeFileSync(canonicalAbs, enhanced.html);
      bpmnPanelsWired.push(`${instance}/guides/${relHtml}`);
    }

    const forwardRel = `guides/${relHtml}`;
    const forwardAbs = join(builtSiteDir, ...forwardRel.split("/"));
    if (existsSync(forwardAbs)) {
      forwardsSkipped.push(forwardRel);
      continue;
    }
    const relTarget = relative(dirname(forwardAbs), canonicalAbs).split(sep).join("/");
    mkdirSync(dirname(forwardAbs), { recursive: true });
    writeFileSync(forwardAbs, renderGuideForwardHtml(relTarget));
    forwardsWritten.push(forwardRel);
  }

  const libraryFilesWritten: string[] = [];
  const libRoot = join(instanceRoot, "library");
  if (existsSync(libRoot) && statSync(libRoot).isDirectory()) {
    for (const entry of readdirSync(libRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
      const entryDir = join(libRoot, entry.name);
      const manifestSrc = join(entryDir, "manifest.jsonld");
      if (existsSync(manifestSrc) && statSync(manifestSrc).isFile()) {
        const manifestText = readFileSync(manifestSrc, "utf-8");
        const v0EntryDir = join(builtSiteDir, "v0", "library", entry.name);
        mkdirSync(v0EntryDir, { recursive: true });
        for (const [name, body] of [
          ["manifest.jsonld", manifestText],
          ["index.jsonld", manifestText],
          ["index.html", renderLibraryEntryIriHtml(entry.name, manifestText)],
        ] as const) {
          const dst = join(v0EntryDir, name);
          if (!existsSync(dst)) {
            writeFileSync(dst, body);
            libraryFilesWritten.push(`v0/library/${entry.name}/${name}`);
          }
        }
      }
      const sectionsSrc = join(entryDir, "sections");
      if (existsSync(sectionsSrc) && statSync(sectionsSrc).isDirectory()) {
        for (const secFile of walkByExt(sectionsSrc, ".md")) {
          const src = join(sectionsSrc, ...secFile.split("/"));
          const dstRel = `v0/${instance}/library/${entry.name}/sections/${secFile}`;
          const dst = join(builtSiteDir, ...dstRel.split("/"));
          if (!existsSync(dst)) {
            mkdirSync(dirname(dst), { recursive: true });
            cpSync(src, dst);
            libraryFilesWritten.push(dstRel);
          }
        }
      }
    }
  }

  return { instance, forwardsWritten, forwardsSkipped, libraryFilesWritten, bpmnPanelsWired };
}

export function runCli(argv: readonly string[], defaultRoot = resolve(import.meta.dir, "..")): number {
  let mode: "source" | "site" | undefined;
  let targetDir: string | undefined;
  let instanceRoot = defaultRoot;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--source") {
      if (mode !== undefined) {
        console.error("stage-own-docs: pass either --source <dir> or --site <dir>, not both");
        return 2;
      }
      mode = "source";
      targetDir = argv[++i];
    } else if (a === "--site") {
      if (mode !== undefined) {
        console.error("stage-own-docs: pass either --source <dir> or --site <dir>, not both");
        return 2;
      }
      mode = "site";
      targetDir = argv[++i];
    } else if (a === "--root") {
      const next = argv[++i];
      if (!next) {
        console.error("stage-own-docs: --root requires a directory");
        return 2;
      }
      instanceRoot = resolve(next);
    } else {
      console.error(`stage-own-docs: unknown argument ${JSON.stringify(a)}`);
      return 2;
    }
  }

  if (!mode || !targetDir) {
    console.error("usage: stage-own-docs.ts (--source <siteSourceDir> | --site <builtSiteDir>) [--root <instanceRoot>]");
    return 2;
  }

  if (mode === "source") {
    const r = stageOwnDocsSource(resolve(targetDir), instanceRoot);
    console.log(
      `stage-own-docs --source: copied ${r.copied.length} reader-facing file(s) under ${r.instance}/${r.guidesIndexWritten ? " + generated guides/index.md" : ""}`,
    );
    return 0;
  }

  const r = stageOwnDocsSite(resolve(targetDir), instanceRoot);
  console.log(
    `stage-own-docs --site: wrote ${r.forwardsWritten.length} guide forward(s) (${r.forwardsSkipped.length} already present) and ${r.libraryFilesWritten.length} release-IRI library file(s)`,
  );
  return 0;
}

if (import.meta.main) {
  process.exit(runCli(process.argv.slice(2)));
}
