/**
 * lean-kg-pages — the Lean KG's thin pages and declaration nodes.
 *
 * Owner, 2026-11-28: *"lean rendered content should be dynamically loaded from
 * KG with slim html pages (like how fhir ig rendering was redone)"*, and *"the
 * lean visualizer itself should use slim pages"*. The FHIR precedent is
 * fhir-harness `ig-render-jekyll` §"Thin pages": one page per artefact, a few
 * KB, that names its JSON-LD node and loads it with one shared renderer.
 * Here, after `lean-kg-ingest` (or `splitFromKg`) has written the shards:
 *
 * | file | what |
 * |---|---|
 * | `index.html` | the home page (config `lean-kg-page`, view `home`); an old `#/m/<Module>[/<decl>]` link redirects to the module page |
 * | `m/<stem>/index.html` | one thin page per module, declaring `data/m/<Module>` (`typeof` `LeanModule`) |
 * | `d/<stem>/index.html` | one thin page per PAGED declaration, declaring itself, `d/<stem>/` (`LeanDeclaration`), the node's IRI |
 * | `data/d/<stem>.jsonld` | the paged declaration's node: the rendered declaration itself, the node the ∀ panel loads |
 *
 * The rendered content is a node of the graph: doc-gen4's signature HTML, the
 * doc comment, kind, module, source line, the build status, axioms when a
 * `#print axioms` run recorded them (`axioms.json`, `lean-axioms.ts`), the
 * content blocks it formalizes, and the cited results its doc comment states
 * (`Cited result: <claim id>`, cited-result-escalation). Every href in a node is
 * relative to the node file, so whoever draws it resolves against the URL it
 * fetched.
 *
 * Which declarations are paged (`--decl-pages`): `paper` (the default) pages
 * those a content block formalizes or that cite a result — what a reader
 * reaches from the paper, and the only declarations a ∀ panel opens; `all`
 * pages every declaration; `none` none. An unpaged declaration is an anchor on
 * its module page (`m/<stem>/#<name>`).
 *
 * The store's own files are not changed in shape: `index.json` gains each
 * module's `page`, `names.json` rows gain the paged declaration's stem as a
 * fourth element, and readers that do not know these fields ignore them.
 *
 * @module folio-assistant-sci/adapters/paper/lean/lean-kg-pages
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { escHtml, nodeAttrs, thinPageHtml, type Prefixes } from "@litlfred/cat-harness-tools/scripts/thin-page.ts";
import { readSigChunk, type IndexFile, type NotBuilt } from "./lean-kg-ingest.ts";
import { writeLeanApiUml } from "./lean-api-uml.ts";

/** folio-assistant-sci's namespace (`instanceNamespaceOf` over its declaration): where LeanModule and LeanDeclaration are named. */
export const LEAN_NS = "https://litlfred.github.io/folio-assistant-sci/v0/ns/";
export const PREFIXES: Prefixes = { lean: LEAN_NS };
/** The config block every viewer page carries. */
export const CONFIG_ID = "lean-kg-page";

/**
 * A declaration's (or module's) file stem: the name, with every character
 * outside `[A-Za-z0-9_.'-]` written `~<hex code point>~` and a leading `.`
 * escaped, so it is a safe path segment; a stem over 180 characters is cut to
 * 160 and suffixed `~<FNV-1a of the name>`. The same function as `declStem` in
 * `lean-kg-viewer/lean-decl.js`.
 */
export function declStem(name: string): string {
  let out = "";
  for (let i = 0; i < name.length; i++) {
    const c = name.charAt(i);
    const cp = name.codePointAt(i)!;
    if (cp > 0xffff) i++;
    if (/[A-Za-z0-9_.'-]/.test(c) && !(i === 0 && c === ".")) out += c;
    else out += `~${cp.toString(16)}~`;
  }
  if (out.length <= 180) return out;
  return `${out.slice(0, 160)}~${fnv(name)}`;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** The claim ids a doc comment states: every `Cited result(s): <id>[, <id>…]` line (cited-result-escalation, Step 2). */
export function citedResults(doc: string | undefined): string[] {
  if (!doc) return [];
  const out: string[] = [];
  for (const m of doc.matchAll(/Cited results?:\s*([^\n]+)/g)) {
    for (const part of m[1]!.split(/[,;]|\s+and\s+/)) {
      const id = part.trim().replace(/[.`)]+$/, "").replace(/^`/, "");
      if (/^[A-Za-z0-9][A-Za-z0-9._-]*#[A-Za-z]+:[A-Za-z0-9.]+$/.test(id) && !out.includes(id)) out.push(id);
    }
  }
  return out;
}

/** A claim's anchor on its library entry page (`#real-<id with every character outside [A-Za-z0-9_-] as "-">`). */
export function claimAnchor(claim: string): string {
  return `real-${claim.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

/**
 * A signature href in viewer form (relative to the viewer root: `#/m/<M>[/<frag>]`,
 * a sibling's `../<pkg>/#/m/<M>[/<frag>]`, or an absolute URL) as a page path
 * relative to the viewer root: `m/<stem>/[#<frag>]`, `../<pkg>/m/<stem>/[#<frag>]`.
 * Anything else is returned as it is.
 */
export function routeToPath(href: string): string {
  const m = /^((?:\.\.\/[A-Za-z0-9_-]+\/)?)#\/m\/([^/]+)(?:\/(.*))?$/.exec(href);
  if (!m) return href;
  let frag = m[3] ?? "";
  try {
    frag = decodeURIComponent(frag);
  } catch {
    /* keep it encoded */
  }
  return `${m[1]}m/${declStem(m[2]!)}/${frag ? `#${encodeURIComponent(frag)}` : ""}`;
}

/** Every href in a signature as {@link routeToPath}, prefixed with `up` (the way from the drawing file to the viewer root). */
export function rebaseSignature(html: string, up: string): string {
  return html.replace(/\bhref="([^"]*)"/g, (whole, href: string) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return whole;
    return `href="${escHtml(up + routeToPath(href.replace(/&amp;/g, "&")))}"`;
  });
}

/** The axioms a `#print axioms` run recorded (`lean-axioms.ts`), by declaration name. */
export interface AxiomsFile {
  schema: "folio-lean-axioms/v1";
  ref?: string;
  axioms: Record<string, string[]>;
}

export interface PagesOptions {
  /** The viewer directory: its `data/` holds the shards. */
  dest: string;
  pages?: "paper" | "all" | "none";
  /** Where the rendered documents are, relative to the viewer root (`../../`): a block opens `<paperBase><paper>/#<label>`. */
  paperBase?: string;
  /** Where the library entry pages are, relative to the viewer root (`../../cat-harness/library/qou/`): a cited result opens `<libraryBase><doc-id>/#real-…`. */
  libraryBase?: string;
  repo?: string;
  ref?: string;
  contentPrefix?: string;
  axioms?: AxiomsFile;
  /**
   * Module roots where the folio keeps its one archimedean (analytic) step
   * (qou: `QOU.Transcendental`): a declaration in one of them, or below it,
   * gets `boundary: true`, and the card flags it.
   */
  boundaryModules?: string[];
}

/** Whether `module` is one of `roots` or sits below one. */
export function inBoundary(module: string, roots: readonly string[] | undefined): boolean {
  return (roots ?? []).some((r) => module === r || module.startsWith(`${r}.`));
}

interface ShardNode {
  "@type"?: string;
  name?: string;
  kind?: string;
  line?: number;
  sourceLink?: string;
  doc?: string;
  signatureChunk?: number;
  imports?: string[];
  formalizes?: Array<{ "@id"?: string; label: string; md: string; title?: string; via?: string }>;
  usedIn?: Array<{ "@id"?: string; label: string; md: string; title?: string; decl: string; how: string; source: string }>;
  block?: { label: string; md: string };
}

export interface PagesReport {
  modulePages: number;
  declPages: number;
  nodes: number;
}

const CDN = `<script>window.MathJax = { loader: { load: ["ui/safe"] }, tex: { inlineMath: [["$", "$"]], displayMath: [["$$", "$$"]] }, options: { skipHtmlTags: ["script", "style", "textarea", "pre", "code"] } };</script>
<script defer src="https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/tex-mml-chtml.js" integrity="sha384-Wuix6BuhrWbjDBs24bXrjf4ZQ5aFeFWBuKkFekO2t8xFU0iNaLQfp2K6/1Nxveei" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js" integrity="sha384-/TQbtLCAerC3jgaim+N78RZSDYV7ryeoBCVqTuzRrFec2akfBkHS7ACQ3PQhvMVi" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/dompurify@3.4.17/dist/purify.min.js" integrity="sha384-P0JNneQf81HOl9VwNXK76cQ9VMD6Nfsnepxb0cCOg8+UzEdzgPHAPV4wVQrvYQSx" crossorigin="anonymous"></script>`;

/** The viewer's chrome around `main`: the same on every page, filled by viewer.js. */
function chrome(root: string, main: string): string {
  return `<link rel="stylesheet" href="${root}style.css">
<link rel="stylesheet" href="${root}viewer.css">
${CDN}
<div class="lkg">
<header class="lkg-head">
  <a class="lkg-title" href="${root}">Lean declarations</a>
  <span class="lkg-totals" id="totals"></span>
  <form id="search" class="lkg-search" role="search" onsubmit="return false">
    <input id="q" type="search" placeholder="Search declarations…" autocomplete="off" aria-label="Search declarations">
    <ol id="hits" class="lkg-hits" hidden></ol>
  </form>
</header>
<div class="lkg-body">
  <nav class="lkg-tree" aria-label="Modules">
    <input id="filter" type="search" placeholder="Filter modules…" aria-label="Filter modules">
    <div id="tree"></div>
  </nav>
  ${main}
</div>
</div>
<script src="${root}lean-decl.js"></script>`;
}

/** One viewer page. `root` is the way up to the viewer root ("" or "../../"). */
export function viewerPage(p: { title: string; root: string; config: Record<string, unknown>; node?: { iri: string; type: string; jsonld: string } }): string {
  const node = p.node ? { iri: p.node.iri, types: [`lean:${p.node.type}`] } : undefined;
  const main = `<main id="main" class="lkg-main"${node ? nodeAttrs(node) : ""}><p class="lkg-note">Loading…</p></main>`;
  return thinPageHtml({
    title: p.title,
    ...(p.node ? { jsonld: p.node.jsonld, node, prefixes: PREFIXES, renderer: `${p.root}kg-render.js` } : {}),
    script: `${p.root}viewer.js`,
    configId: CONFIG_ID,
    config: { root: p.root, ...p.config },
    body: chrome(p.root, main),
    ...(p.node ? {} : { noscript: `<p>This page draws the Lean declarations from <a href="${p.root}data/index.json">the graph's index</a>; it needs JavaScript to draw them.</p>` }),
  });
}

function blockHref(b: { label: string; md: string }, o: PagesOptions, up: string): string | undefined {
  if (o.paperBase !== undefined) return `${up}${o.paperBase}${b.md.split("/")[0]}/#${encodeURIComponent(b.label).replace(/%3A/g, ":")}`;
  if (o.repo) return `https://github.com/${o.repo}/blob/${o.ref || "main"}/${o.contentPrefix || ""}${b.md}`;
  return undefined;
}

/**
 * Write the thin pages and the paged declarations' nodes under `o.dest`, and
 * the `page` / stem fields into `data/index.json` and `data/names.json`.
 * Reads only what ingest or split wrote; changes no shard.
 */
export function writePages(o: PagesOptions): PagesReport {
  const data = join(o.dest, "data");
  const index = JSON.parse(readFileSync(join(data, "index.json"), "utf-8")) as IndexFile & { modules: Array<IndexFile["modules"][number] & { page?: string }> };
  const names = JSON.parse(readFileSync(join(data, "names.json"), "utf-8")) as Array<[string, number, number, string?]>;
  const overlay = existsSync(join(data, "overlay.json"));
  const mode = o.pages ?? "paper";
  const axioms = o.axioms?.axioms;
  const report: PagesReport = { modulePages: 0, declPages: 0, nodes: 0 };
  const stemOf = new Map<string, string>();
  mkdirSync(join(data, "d"), { recursive: true });

  writeFileSync(join(o.dest, "index.html"), viewerPage({ title: "Lean declarations", root: "", config: { view: "home" } }));

  const notBuilt: NotBuilt[] = index.notBuilt ?? [];
  for (const m of index.modules) {
    const stem = declStem(m.name);
    m.page = `m/${stem}/`;
    const dir = join(o.dest, "m", stem);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), viewerPage({ title: m.name, root: "../../", config: { view: "module", module: m.name }, node: { iri: `../../data/m/${m.name}`, type: "LeanModule", jsonld: `../../data/m/${m.name}.jsonld` } }));
    report.modulePages++;

    if (mode === "none") continue;
    const shardFile = join(data, "m", `${m.name}.jsonld`);
    if (!existsSync(shardFile)) continue; // an overlay's unchanged module: its nodes are the base's
    const graph = (JSON.parse(readFileSync(shardFile, "utf-8")) as { "@graph"?: ShardNode[] })["@graph"] ?? [];
    const decls = graph.filter((n) => n["@type"] === "LeanDeclaration" && n.name);
    const wanted = decls.map((d, i) => ({ d, i, cites: citedResults(d.doc) })).filter(({ d, cites }) => mode === "all" || (d.formalizes?.length ?? 0) > 0 || (d.usedIn?.length ?? 0) > 0 || cites.length > 0);
    if (!wanted.length) continue;
    const chunks = new Map<number, string[]>();
    const chunk = (k: number): string[] => {
      if (!chunks.has(k)) chunks.set(k, readSigChunk(data, m.name, k));
      return chunks.get(k)!;
    };
    for (const { d, i, cites } of wanted) {
      const name = d.name!;
      const ds = declStem(name);
      stemOf.set(name, ds);
      const k = d.signatureChunk ?? Math.floor(i / index.chunkSize);
      // From data/d/<stem>.jsonld the viewer root is ../../
      const up = "../../";
      const node = {
        "@context": { "@vocab": LEAN_NS, lean: LEAN_NS, dcterms: "http://purl.org/dc/terms/" },
        // The node's IRI is its page, which the site serves (owner ruling
        // 2026-11-30, "3A Lean IRI → page"). The bare stem resolved against
        // this file's URL to data/d/<stem>, a path nothing serves, so every
        // declaration IRI failed check-site-iris on qou's site.
        "@id": `${up}d/${ds}/`,
        "@type": "LeanDeclaration",
        name,
        kind: d.kind,
        module: { "@id": `../m/${m.name}`, name: m.name, page: `${up}m/${stem}/` },
        ...(d.line !== undefined ? { line: d.line } : {}),
        ...(d.sourceLink ? { sourceLink: d.sourceLink } : {}),
        ...(d.doc ? { doc: d.doc } : {}),
        signature: rebaseSignature(chunk(k)[i - k * index.chunkSize] ?? "", up),
        build: { status: "elaborated", ...(o.ref ? { ref: o.ref } : {}) },
        ...(axioms && name in axioms ? { axioms: axioms[name] } : {}),
        ...(inBoundary(m.name, o.boundaryModules) ? { boundary: true } : {}),
        ...(d.formalizes?.length ? { formalizes: d.formalizes.map((f) => ({ ...f, ...(blockHref(f, o, up) ? { href: blockHref(f, o, up) } : {}) })) } : {}),
        ...(d.usedIn?.length ? { usedIn: d.usedIn.map((f) => ({ ...f, ...(blockHref(f, o, up) ? { href: blockHref(f, o, up) } : {}) })) } : {}),
        ...(cites.length ? { citesResult: cites.map((c) => ({ claim: c, ...(o.libraryBase !== undefined ? { href: `${up}${o.libraryBase}${c.split("#")[0]}/#${claimAnchor(c)}` } : {}) })) } : {}),
        page: `${up}d/${ds}/`,
      };
      writeFileSync(join(data, "d", `${ds}.jsonld`), JSON.stringify(node));
      report.nodes++;
      const dir = join(o.dest, "d", ds);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "index.html"), viewerPage({ title: name, root: "../../", config: { view: "decl", module: m.name, decl: name }, node: { iri: `../../d/${ds}/`, type: "LeanDeclaration", jsonld: `../../data/d/${ds}.jsonld` } }));
      report.declPages++;
    }
  }
  // A module that did not build has no shard; its page says why (viewer.js, from index.notBuilt).
  for (const n of notBuilt) {
    const stem = declStem(n.name);
    const dir = join(o.dest, "m", stem);
    if (existsSync(join(dir, "index.html"))) continue;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), viewerPage({ title: n.name, root: "../../", config: { view: "module", module: n.name } }));
    report.modulePages++;
  }
  for (const row of names) {
    const s = stemOf.get(row[0]);
    if (s !== undefined) row[3] = s;
    else row.length = 3;
  }
  // Per module, how many declarations still depend on sorry: the tree's "pending only" view (qou-uiln).
  if (axioms) {
    const pending = new Map<number, number>();
    for (const [name, mi] of names) if (axioms[name]?.some((a) => /sorryAx$/.test(a))) pending.set(mi, (pending.get(mi) ?? 0) + 1);
    index.modules.forEach((m, i) => {
      const k = pending.get(i);
      if (k) (m as { pending?: number }).pending = k;
      else delete (m as { pending?: number }).pending;
    });
  }
  (index as { pages?: unknown }).pages = { schema: "folio-lean-kg-pages/v1", declPages: mode, ...(overlay ? { overlay: true } : {}) };
  writeFileSync(join(data, "index.json"), JSON.stringify(index));
  writeFileSync(join(data, "names.json"), JSON.stringify(names));
  if (o.axioms) writeFileSync(join(data, "axioms.json"), JSON.stringify(o.axioms));
  const uml = writeLeanApiUml(o.dest);
  (index as { uml?: unknown }).uml = {
    schema: uml.schema,
    mermaid: uml.mermaid,
    dot: uml.dot,
    page: uml.page,
    papers: uml.papers,
  };
  writeFileSync(join(data, "index.json"), JSON.stringify(index));
  return report;
}
