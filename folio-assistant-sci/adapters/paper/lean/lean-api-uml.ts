/**
 * lean-api-uml — per-package and per-paper Lean API UML consolidation.
 *
 * Reads the Lean KG shards (`data/index.json` and `data/m/<Module>.jsonld`)
 * written by `lean-kg-ingest` / `splitFromKg` and emits consolidated API
 * diagrams beside the viewer:
 *
 *   uml/api.mmd                  Mermaid classDiagram (modules, kind tallies, top API decls, imports)
 *   uml/api.dot                  Graphviz DOT digraph (clustered by namespace/paper, URL links)
 *   uml/papers/<paper>.mmd/.dot  Per-paper API slice whenever formalized blocks link to papers
 *   uml/index.html               Slim HTML page linking raw `.mmd` / `.dot` and per-paper diagrams
 *
 * Linked from `data/index.json` (`index.uml`), from the Lean viewer's home page
 * (`viewer.js`), and from `assets/library/realisations/index.json` (`leanUmlHref`).
 *
 * @module folio-assistant-sci/adapters/paper/lean/lean-api-uml
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { escHtml } from "@litlfred/cat-harness-tools/scripts/thin-page.ts";
import type { IndexFile } from "./lean-kg-ingest.ts";

export interface LeanApiModuleNode {
  name: string;
  stem: string;
  group: string;
  papers: string[];
  decls: number;
  pending: number;
  kindCounts: Record<string, number>;
  topDecls: Array<{ name: string; shortName: string; kind: string; formalized: boolean; citesResult: boolean }>;
  imports: string[];
}

export interface LeanApiEdge {
  from: string;
  to: string;
}

export interface LeanApiUmlModel {
  modules: LeanApiModuleNode[];
  edges: LeanApiEdge[];
  papers: string[];
}

export interface LeanApiPaperUml {
  paper: string;
  mermaid: string;
  dot: string;
  modules: number;
}

export interface LeanApiUmlReport {
  schema: "folio-lean-api-uml/v1";
  mermaid: string;
  dot: string;
  page: string;
  modules: number;
  edges: number;
  papers: LeanApiPaperUml[];
}

interface ShardNode {
  "@type"?: string;
  name?: string;
  kind?: string;
  doc?: string;
  imports?: string[];
  formalizes?: Array<{ md: string }>;
  usedIn?: Array<{ md: string }>;
}

const MAX_TOP_DECLS = 6;

function safeMermaidId(s: string): string {
  return "M_" + s.replace(/[^A-Za-z0-9_]/g, "_");
}

function safeDotId(s: string): string {
  return JSON.stringify(s);
}

function escDotLabel(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\l");
}

function escMermaidText(s: string): string {
  return s.replace(/["<>`{}|]/g, " ").replace(/\s+/g, " ").trim();
}

function shortDeclName(modName: string, declName: string): string {
  if (declName.startsWith(`${modName}.`)) return declName.slice(modName.length + 1);
  const idx = declName.lastIndexOf(".");
  return idx >= 0 ? declName.slice(idx + 1) : declName;
}

function moduleGroup(modName: string): string {
  const parts = modName.split(".");
  return parts.length >= 2 ? `${parts[0]}.${parts[1]}` : parts[0]!;
}

/** Deterministic file stem identical to `declStem` in `lean-kg-pages.ts`. */
function modStem(name: string): string {
  let out = "";
  for (let i = 0; i < name.length; i++) {
    const c = name.charAt(i);
    const cp = name.codePointAt(i)!;
    if (cp > 0xffff) i++;
    if (/[A-Za-z0-9_.'-]/.test(c) && !(i === 0 && c === ".")) out += c;
    else out += `~${cp.toString(16)}~`;
  }
  if (out.length <= 180) return out;
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${out.slice(0, 160)}~${h.toString(16).padStart(8, "0")}`;
}

/** Build the package-wide Lean API UML model from a Lean KG's `data/` directory. */
export function buildLeanApiUmlModel(dataDir: string): LeanApiUmlModel {
  const index = JSON.parse(readFileSync(join(dataDir, "index.json"), "utf-8")) as IndexFile & {
    modules: Array<IndexFile["modules"][number] & { pending?: number; block?: { md: string } }>;
  };
  const known = new Set(index.modules.map((m) => m.name));
  const modules: LeanApiModuleNode[] = [];
  const edges: LeanApiEdge[] = [];
  const paperSet = new Set<string>();

  for (const m of index.modules) {
    const kindCounts: Record<string, number> = {};
    const declEntries: LeanApiModuleNode["topDecls"] = [];
    const imports: string[] = [];
    const modPapers = new Set<string>();
    if (m.block?.md) {
      const p = m.block.md.split("/")[0];
      if (p) modPapers.add(p);
    }

    const shardPath = join(dataDir, "m", `${m.name}.jsonld`);
    if (existsSync(shardPath)) {
      const graph = (JSON.parse(readFileSync(shardPath, "utf-8")) as { "@graph"?: ShardNode[] })["@graph"] ?? [];
      const modNode = graph.find((n) => n["@type"] === "LeanModule");
      for (const rawImp of modNode?.imports ?? []) {
        const imp = rawImp.replace(/^lean:module:/, "");
        if (known.has(imp) && imp !== m.name && !imports.includes(imp)) {
          imports.push(imp);
          edges.push({ from: m.name, to: imp });
        }
      }
      for (const d of graph) {
        if (d["@type"] !== "LeanDeclaration" || !d.name) continue;
        const kind = d.kind ?? "decl";
        kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;
        const formalized = (d.formalizes?.length ?? 0) > 0;
        const citesResult = Boolean(d.doc && /Cited results?:/i.test(d.doc));
        for (const f of [...(d.formalizes ?? []), ...(d.usedIn ?? [])]) {
          const p = f.md?.split("/")[0];
          if (p) modPapers.add(p);
        }
        declEntries.push({
          name: d.name,
          shortName: shortDeclName(m.name, d.name),
          kind,
          formalized,
          citesResult,
        });
      }
    }

    declEntries.sort(
      (a, b) =>
        Number(b.formalized) - Number(a.formalized) ||
        Number(b.citesResult) - Number(a.citesResult) ||
        a.shortName.localeCompare(b.shortName),
    );
    const papers = [...modPapers].sort();
    for (const p of papers) paperSet.add(p);

    modules.push({
      name: m.name,
      stem: modStem(m.name),
      group: moduleGroup(m.name),
      papers,
      decls: m.decls,
      pending: m.pending ?? 0,
      kindCounts,
      topDecls: declEntries.slice(0, MAX_TOP_DECLS),
      imports: imports.sort(),
    });
  }

  modules.sort((a, b) => a.name.localeCompare(b.name));
  edges.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  return { modules, edges, papers: [...paperSet].sort() };
}

/** Filter a package UML model down to the modules linked to a specific paper (plus direct internal imports). */
export function filterModelForPaper(model: LeanApiUmlModel, paper: string): LeanApiUmlModel {
  const direct = new Set(model.modules.filter((m) => m.papers.includes(paper)).map((m) => m.name));
  const keep = new Set(direct);
  for (const e of model.edges) {
    if (direct.has(e.from)) keep.add(e.to);
  }
  const modules = model.modules.filter((m) => keep.has(m.name));
  const edges = model.edges.filter((e) => keep.has(e.from) && keep.has(e.to));
  return { modules, edges, papers: [paper] };
}

function summarizeKinds(kindCounts: Record<string, number>): string {
  const parts = Object.entries(kindCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([k, n]) => `${n} ${k}`);
  return parts.join(", ");
}

/** Render the Lean API UML model as a Mermaid `classDiagram`. */
export function renderLeanApiMermaid(
  model: LeanApiUmlModel,
  opts?: { title?: string; moduleBase?: string },
): string {
  const moduleBase = opts?.moduleBase ?? "../m/";
  const lines: string[] = [];
  if (opts?.title) lines.push(`%% ${escMermaidText(opts.title)}`);
  lines.push("classDiagram");
  const byGroup = new Map<string, LeanApiModuleNode[]>();
  for (const m of model.modules) {
    const arr = byGroup.get(m.group) ?? [];
    arr.push(m);
    byGroup.set(m.group, arr);
  }
  for (const [group, mods] of [...byGroup].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  namespace ${safeMermaidId(group)} {`);
    for (const m of mods) {
      const id = safeMermaidId(m.name);
      const summary = summarizeKinds(m.kindCounts);
      lines.push(`    class ${id}["${escMermaidText(m.name)}"] {`);
      lines.push(`      <<LeanModule>>`);
      if (summary) lines.push(`      +counts ${escMermaidText(summary)}`);
      if (m.pending > 0) lines.push(`      +pending ${m.pending} sorry`);
      for (const d of m.topDecls) {
        const tag = d.formalized ? " [block]" : d.citesResult ? " [cited]" : "";
        lines.push(`      +${escMermaidText(d.kind)} ${escMermaidText(d.shortName)}${tag}`);
      }
      lines.push("    }");
    }
    lines.push("  }");
  }
  for (const e of model.edges) {
    lines.push(`  ${safeMermaidId(e.from)} --> ${safeMermaidId(e.to)} : imports`);
  }
  for (const m of model.modules) {
    lines.push(`  click ${safeMermaidId(m.name)} href "${moduleBase}${m.stem}/" "Open ${escMermaidText(m.name)}"`);
  }
  return lines.join("\n") + "\n";
}

/** Render the Lean API UML model as a Graphviz DOT `digraph`. */
export function renderLeanApiDot(
  model: LeanApiUmlModel,
  opts?: { title?: string; moduleBase?: string },
): string {
  const moduleBase = opts?.moduleBase ?? "../m/";
  const lines: string[] = [
    "digraph LeanApiUml {",
    '  rankdir="TB";',
    '  node [shape="record", fontname="Helvetica", fontsize=10, style="filled", fillcolor="#f8fafc", color="#475569"];',
    '  edge [color="#64748b", fontsize=9];',
  ];
  if (opts?.title) lines.push(`  label=${safeDotId(opts.title)}; labelloc="t"; fontname="Helvetica";`);

  const byGroup = new Map<string, LeanApiModuleNode[]>();
  for (const m of model.modules) {
    const arr = byGroup.get(m.group) ?? [];
    arr.push(m);
    byGroup.set(m.group, arr);
  }
  let cIdx = 0;
  for (const [group, mods] of [...byGroup].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`  subgraph cluster_${cIdx++} {`);
    lines.push(`    label=${safeDotId(group)}; style="rounded"; color="#94a3b8";`);
    for (const m of mods) {
      const summary = summarizeKinds(m.kindCounts);
      const bodyRows: string[] = [];
      if (summary) bodyRows.push(summary);
      if (m.pending > 0) bodyRows.push(`pending: ${m.pending} sorry`);
      for (const d of m.topDecls) {
        bodyRows.push(`${d.kind} ${d.shortName}`);
      }
      const rec = `{${escDotLabel(m.name)}|${bodyRows.map(escDotLabel).join("\\l")}\\l}`;
      lines.push(`    ${safeDotId(m.name)} [label="${rec}", URL=${safeDotId(`${moduleBase}${m.stem}/`)}];`);
    }
    lines.push("  }");
  }
  for (const e of model.edges) {
    lines.push(`  ${safeDotId(e.from)} -> ${safeDotId(e.to)} [label="imports"];`);
  }
  lines.push("}");
  return lines.join("\n") + "\n";
}

function renderUmlIndexHtml(report: LeanApiUmlReport, mmd: string): string {
  const paperLinks = report.papers.length
    ? `<h2>Per-paper Lean API slices</h2><ul>${report.papers
        .map(
          (p) =>
            `<li><strong>${escHtml(p.paper)}</strong> (${p.modules} module(s)): <a href="${escHtml(p.mermaid.replace(/^uml\//, ""))}">Mermaid (.mmd)</a> · <a href="${escHtml(p.dot.replace(/^uml\//, ""))}">Graphviz (.dot)</a></li>`,
        )
        .join("")}</ul>`
    : "";
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Lean API UML</title>",
    '<link rel="stylesheet" href="../viewer.css">',
    "</head>",
    '<body style="max-width:68rem;margin:2rem auto;padding:0 1rem;font-family:system-ui,sans-serif;">',
    '<p><a href="../">&larr; Lean declarations</a></p>',
    "<h1>Lean API UML</h1>",
    `<p>${report.modules} module(s), ${report.edges} internal import edge(s). Raw sources: <a href="api.mmd">api.mmd</a> (Mermaid) &middot; <a href="api.dot">api.dot</a> (Graphviz DOT).</p>`,
    paperLinks,
    "<h2>Package API diagram (Mermaid source)</h2>",
    `<pre class="mermaid">${escHtml(mmd)}</pre>`,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

/**
 * Generate per-package (`uml/api.mmd`, `uml/api.dot`, `uml/index.html`) and
 * per-paper (`uml/papers/<paper>.mmd`, `.dot`) Lean API UML artifacts under `dest`.
 */
export function writeLeanApiUml(dest: string): LeanApiUmlReport {
  const dataDir = join(dest, "data");
  const model = buildLeanApiUmlModel(dataDir);
  const umlDir = join(dest, "uml");
  mkdirSync(umlDir, { recursive: true });

  const pkgMmd = renderLeanApiMermaid(model, { title: "Package Lean API UML", moduleBase: "../m/" });
  const pkgDot = renderLeanApiDot(model, { title: "Package Lean API UML", moduleBase: "../m/" });
  writeFileSync(join(umlDir, "api.mmd"), pkgMmd);
  writeFileSync(join(umlDir, "api.dot"), pkgDot);

  const papers: LeanApiPaperUml[] = [];
  if (model.papers.length > 0) {
    const papersDir = join(umlDir, "papers");
    mkdirSync(papersDir, { recursive: true });
    for (const paper of model.papers) {
      const sub = filterModelForPaper(model, paper);
      const slug = paper.replace(/[^A-Za-z0-9_-]+/g, "-");
      const mmdPath = `uml/papers/${slug}.mmd`;
      const dotPath = `uml/papers/${slug}.dot`;
      writeFileSync(join(dest, mmdPath), renderLeanApiMermaid(sub, { title: `Lean API UML — ${paper}`, moduleBase: "../../m/" }));
      writeFileSync(join(dest, dotPath), renderLeanApiDot(sub, { title: `Lean API UML — ${paper}`, moduleBase: "../../m/" }));
      papers.push({ paper, mermaid: mmdPath, dot: dotPath, modules: sub.modules.length });
    }
  }

  const report: LeanApiUmlReport = {
    schema: "folio-lean-api-uml/v1",
    mermaid: "uml/api.mmd",
    dot: "uml/api.dot",
    page: "uml/",
    modules: model.modules.length,
    edges: model.edges.length,
    papers,
  };
  writeFileSync(join(umlDir, "index.html"), renderUmlIndexHtml(report, pkgMmd));
  return report;
}
