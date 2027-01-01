/**
 * The bibliography's search index: a static, sharded text index the reader's
 * browser loads a few small files of at a time (owner, 2026-11-15, card
 * Q-BIBSCALE-1: "A. Oxigraph + sharded text index"). A library too large to
 * list on one page (`LIST_LIMIT`, card Q-BIBSCALE-2) is searched instead.
 *
 * Files, under `<route>/search/`:
 * - `manifest.json`: how many references, how the files are cut, the sub-graphs;
 * - `terms-<n>.json`: word → the numbers of the references holding a word that
 *   starts with it, for the words whose first two letters hash to shard n;
 * - `refs-<n>.json`: the references numbered n·REFS_PER … (n+1)·REFS_PER − 1,
 *   each its citation text, year, sub-graph, optional classifications,
 *   external/PROV metadata, and inline PROV fair-use PDF snippets;
 * - `facets.json`: each reference's sub-graph, year, optional classification
 *   tags, classification vocabulary with live counts, and Lean/PROV flags.
 *
 * The tokenizer and the query run in the browser as written here: the page
 * script embeds them with `Function.prototype.toString`, so the index and its
 * reader cannot drift apart.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Compact W3C PROV fair-use PDF snippet stored on a search record for inline preview. */
export interface SearchSnippet {
  /** PROV snippet KG node id / IRI. */
  id?: string;
  /** Cited claim id (`<entry>#<kind>:<number>`). */
  c: string;
  /** Site-root path or safe URL of the cropped PNG snippet. */
  h: string;
  /** 1-based page number. */
  p?: number;
  /** Page range text. */
  pr?: string;
  /** Surrounding paragraphs `[before, after]` (owner standard: `[2, 2]`). */
  cp?: [number, number];
  /** `1` when gold margin bars mark the cited statement. */
  m?: 1;
  /** Original source DOI/arXiv URL. */
  u?: string;
}

/** One entry in the classification typeahead suggestion vocabulary. */
export interface ClassificationEntry {
  /** Canonical tag, e.g. `"LCC:QA612.23"`, `"MSC:57K32"`, `"arXiv:hep-th"`. */
  tag: string;
  /** Scheme prefix, e.g. `"LCC"`, `"MSC"`, `"PhySH"`, `"arXiv"`. */
  scheme: string;
  /** Bare code within the scheme, e.g. `"QA612.23"`. */
  code: string;
  /** Human-readable caption / heading path (from `classification-scheme.json` when available). */
  label?: string;
  /** Live number of references carrying this code (or a sub-code matching its prefix). */
  count: number;
}

/** Optional per-paper Lean / UML / PROV rollup entry from `assets/library/realisations/index.json`. */
export interface RealisationIndexItem {
  hasLean?: boolean;
  leanCount?: number;
  provedCount?: number;
  statedCount?: number;
  defectCount?: number;
  dedicatedPackage?: string;
  leanUrl?: string;
  umlUrl?: string;
  blockUmlUrl?: string;
  hasSnippet?: boolean;
  snippets?: SearchSnippet[];
  provNode?: string;
  sourceUrl?: string;
  classifications?: string[];
}

/** One reference as the index holds it. */
export interface SearchRecord {
  /** Its key. */
  k: string;
  /** Its citation, as plain text. */
  c: string;
  /** Its year, or 0. */
  y: number;
  /** Its sub-graph's number in the manifest's `subgraphs`. */
  s: number;
  /** The page that lists it, relative to the route. */
  h: string;
  /** Its title, when it has one: the table's first column. */
  t?: string;
  /** Its authors, up to three and then "et al.". */
  a?: string;
  /** Where it was published: the container title, or the publisher. */
  v?: string;
  /** Multi-scheme subject classification tags (`["LCC:QA612.23", "MSC:57K32", ...]`). */
  cl?: string[];
  /** `1` when explicitly marked as an external cited work (not author-owned folio work). */
  ext?: 1;
  /** Library entry docId when held in `library/` (for joining `assets/library/realisations/`). */
  lib?: string;
  /** W3C PROV provenance node path/IRI (`.prov.jsonld`). */
  pv?: string;
  /** Canonical DOI/arXiv/external source URL for fair-use attribution. */
  u?: string;
  /** Inline W3C PROV fair-use PDF snippets (`±2` surrounding paragraphs). */
  sn?: SearchSnippet[];
}

export interface SearchManifest {
  v: 1;
  count: number;
  refsPer: number;
  termShards: number;
  subgraphs: string[];
}

export interface SearchFacets {
  s: number[];
  y: number[];
  cl?: string[][];
  vocab?: ClassificationEntry[];
  ext?: number[];
  lib?: string[];
  prov?: number[];
}

export const REFS_PER = 100;
/** About this many references' words to a term shard. */
const REFS_PER_TERM_SHARD = 250;
const MAX_TERM_SHARDS = 256;

/**
 * The words of a text, as the index and a query both read them: letters and
 * digits, folded to lower case without accents; a word in a script written
 * without spaces (Han, kana, Hangul) is read as its overlapping pairs of
 * characters. Words shorter than two characters are not indexed.
 */
export function tokens(text: string): string[] {
  const s = String(text).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const words = s.match(/[\p{L}\p{N}]+/gu) || [];
  const out: string[] = [];
  for (const w of words) {
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(w)) {
      for (let i = 0; i + 1 < w.length; i++) out.push(w.slice(i, i + 2));
    } else if (w.length >= 2) out.push(w);
  }
  return out;
}

/** The term shard a word sits in: a hash of its first two characters. */
export function termShard(word: string, shards: number): number {
  const p = word.slice(0, 2);
  let h = 2166136261;
  for (let i = 0; i < p.length; i++) {
    h ^= p.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % shards;
}

/**
 * Prefix matching for multi-scheme subject classifications (`LCC`, `MSC`,
 * `PhySH`, `arXiv`). Supports both scheme-qualified filters (`LCC:QA612`
 * matches `LCC:QA612.23`) and bare code filters (`QA612` matches `LCC:QA612.23`,
 * `57K` matches `MSC:57K32`, `hep-th` matches `arXiv:hep-th`).
 */
export function matchesClassification(recordTags: readonly string[], filter: string): boolean {
  const f = String(filter || "").trim().toLowerCase();
  if (!f) return true;
  if (!recordTags || !recordTags.length) return false;
  const hasColon = f.indexOf(":") >= 0;
  for (let i = 0; i < recordTags.length; i++) {
    const t = String(recordTags[i] || "").trim().toLowerCase();
    if (!t) continue;
    if (hasColon) {
      if (t.indexOf(f) === 0) return true;
    } else {
      const ci = t.indexOf(":");
      const code = ci >= 0 ? t.slice(ci + 1) : t;
      if (t.indexOf(f) === 0 || code.indexOf(f) === 0) return true;
    }
  }
  return false;
}

/**
 * Autocomplete suggestions over a classification vocabulary. Matches by code
 * prefix, scheme prefix, or accent-folded subject keyword (`"knots"`,
 * `"hyperbolic"`, `"Gröbner"`), ranked by code-prefix match first and live
 * paper count descending.
 */
export function suggestClassifications(
  input: string,
  vocab: readonly ClassificationEntry[],
  limit = 12,
): ClassificationEntry[] {
  const fold = (x: string) => String(x || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const q = fold(input);
  if (!q) {
    return [...vocab]
      .filter((v) => v.count > 0)
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
      .slice(0, limit);
  }
  const scored: { entry: ClassificationEntry; rank: number }[] = [];
  for (let i = 0; i < vocab.length; i++) {
    const e = vocab[i]!;
    const tag = fold(e.tag);
    const code = fold(e.code);
    const scheme = fold(e.scheme);
    const label = fold(e.label || "");
    let rank = 99;
    if (tag === q || code === q) rank = 0;
    else if (tag.indexOf(q) === 0 || code.indexOf(q) === 0) rank = 1;
    else if (scheme === q || scheme.indexOf(q) === 0) rank = 2;
    else if (code.indexOf(q) >= 0 || tag.indexOf(q) >= 0) rank = 3;
    else if (label && label.indexOf(q) >= 0) rank = 4;
    if (rank < 99) scored.push({ entry: e, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || b.entry.count - a.entry.count || a.entry.tag.localeCompare(b.entry.tag));
  return scored.slice(0, limit).map((s) => s.entry);
}

/**
 * Load human-readable LCC class labels (`QA612.23` → `"Knot theory › Braid theory"`)
 * from `classification-scheme.json` (`linked-data/lcc/printed-class-q-2024/` or
 * `library/corpus/lcc-class-q-2024/`), walking `broader` headings so generic
 * `"General works"` classes carry their meaningful topic ancestor.
 */
export function loadLccClassificationLabels(roots: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  const candidates = [
    "linked-data/lcc/printed-class-q-2024/classification-scheme.json",
    "library/corpus/lcc-class-q-2024/classification-scheme.json",
  ];
  for (const root of roots) {
    for (const rel of candidates) {
      const p = join(root, rel);
      if (!existsSync(p)) continue;
      try {
        const parsed = JSON.parse(readFileSync(p, "utf-8")) as {
          concepts?: { id?: string; notation?: string; caption?: string; broader?: string; kind?: string }[];
        };
        const concepts = parsed.concepts ?? [];
        const byId = new Map<string, { id?: string; notation?: string; caption?: string; broader?: string; kind?: string }>();
        for (const c of concepts) if (c.id) byId.set(c.id, c);
        for (const c of concepts) {
          const code = (c.notation ?? (c.kind === "subclass" ? c.id : undefined))?.trim();
          if (!code || out.has(`LCC:${code}`)) continue;
          const chain: string[] = [];
          const seen = new Set<string>();
          let cur: typeof c | undefined = c;
          while (cur && cur.id && !seen.has(cur.id)) {
            seen.add(cur.id);
            if (cur.caption?.trim()) chain.unshift(cur.caption.trim());
            cur = cur.broader ? byId.get(cur.broader) : undefined;
          }
          // Keep the last 3 meaningful segments (drop top-level noise when deeper)
          const label = chain.length > 3 ? chain.slice(-3).join(" › ") : chain.join(" › ");
          if (label) out.set(`LCC:${code}`, label);
        }
      } catch {
        // Ignore malformed optional scheme file.
      }
    }
  }
  return out;
}

/** Build the classification suggestion vocabulary from records + optional scheme labels. */
export function buildClassificationVocab(
  records: readonly SearchRecord[],
  classificationLabels?: ReadonlyMap<string, string>,
): ClassificationEntry[] {
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  if (classificationLabels) {
    for (const [k, v] of classificationLabels) labels.set(k, v);
  }
  for (const r of records) {
    for (const raw of r.cl ?? []) {
      const tag = raw.trim();
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
      // Also record prefix parent for LCC/MSC codes (e.g. LCC:QA612 for LCC:QA612.23) so prefix suggestions carry live counts.
      const mLcc = /^LCC:([A-Z]{1,3}\d+)\./i.exec(tag);
      if (mLcc) {
        const parent = `LCC:${mLcc[1]!.toUpperCase()}`;
        if (!counts.has(parent)) counts.set(parent, 0);
      }
      const mMsc = /^MSC:(\d{2}[A-Z])\d+/i.exec(tag);
      if (mMsc) {
        const parent = `MSC:${mMsc[1]!.toUpperCase()}`;
        if (!counts.has(parent)) counts.set(parent, 0);
      }
    }
  }
  // Recompute prefix-inclusive counts for every tag in the vocabulary.
  const allTags = new Set<string>(counts.keys());
  if (classificationLabels && records.some((r) => (r.cl?.length ?? 0) > 0)) {
    // Include scheme entries whose prefix matches at least one record, plus core subclass/major anchors (capped for compact facets.json).
    let added = 0;
    for (const [tag] of classificationLabels) {
      if (allTags.has(tag)) continue;
      if (added < 250 && /^LCC:Q[ABC]\d*$/.test(tag)) {
        allTags.add(tag);
        added++;
      }
    }
  }
  const entries: ClassificationEntry[] = [];
  for (const tag of allTags) {
    const ci = tag.indexOf(":");
    const scheme = ci >= 0 ? tag.slice(0, ci) : "TAG";
    const code = ci >= 0 ? tag.slice(ci + 1) : tag;
    let count = 0;
    for (const r of records) {
      if (r.cl && matchesClassification(r.cl, tag)) count++;
    }
    const label = labels.get(tag) ?? labels.get(`${scheme.toUpperCase()}:${code}`);
    entries.push({ tag, scheme, code, ...(label ? { label } : {}), count });
  }
  entries.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  return entries;
}

/** The index's files, name → content, for the references in `records` (numbered in that order). */
export function buildSearchIndex(
  records: readonly SearchRecord[],
  subgraphs: readonly string[],
  words: (r: SearchRecord, i: number) => string,
  opts: { classificationLabels?: ReadonlyMap<string, string> } = {},
): Map<string, string> {
  const termShards = Math.max(1, Math.min(MAX_TERM_SHARDS, Math.ceil(records.length / REFS_PER_TERM_SHARD)));
  const terms: Map<string, number[]>[] = Array.from({ length: termShards }, () => new Map());
  records.forEach((r, i) => {
    const clsWords = (r.cl ?? [])
      .map((tag) => `${tag} ${opts.classificationLabels?.get(tag) ?? ""}`)
      .join(" ");
    const combined = clsWords ? `${words(r, i)} ${clsWords}` : words(r, i);
    for (const w of new Set(tokens(combined))) {
      const m = terms[termShard(w, termShards)]!;
      const l = m.get(w);
      if (l) l.push(i);
      else m.set(w, [i]);
    }
  });
  const out = new Map<string, string>();
  const manifest: SearchManifest = { v: 1, count: records.length, refsPer: REFS_PER, termShards, subgraphs: [...subgraphs] };
  out.set("manifest.json", `${JSON.stringify(manifest)}\n`);
  terms.forEach((m, n) => {
    const sorted = Object.fromEntries([...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    out.set(`terms-${n}.json`, `${JSON.stringify(sorted)}\n`);
  });
  for (let n = 0; n * REFS_PER < records.length; n++) out.set(`refs-${n}.json`, `${JSON.stringify(records.slice(n * REFS_PER, (n + 1) * REFS_PER))}\n`);
  const facets: SearchFacets = { s: records.map((r) => r.s), y: records.map((r) => r.y) };
  const hasCls = records.some((r) => (r.cl?.length ?? 0) > 0);
  if (hasCls) {
    facets.cl = records.map((r) => r.cl ?? []);
    facets.vocab = buildClassificationVocab(records, opts.classificationLabels);
  }
  if (records.some((r) => r.ext === 1)) facets.ext = records.map((r) => r.ext ?? 0);
  if (records.some((r) => !!r.lib)) facets.lib = records.map((r) => r.lib ?? "");
  if (records.some((r) => (r.sn?.length ?? 0) > 0 || !!r.pv)) facets.prov = records.map((r) => ((r.sn?.length ?? 0) > 0 || !!r.pv ? 1 : 0));
  out.set("facets.json", `${JSON.stringify(facets)}\n`);
  return out;
}

export interface SearchResult {
  /** How many references match. */
  total: number;
  /** The first `limit` of them, in the list's order. */
  hits: SearchRecord[];
  /** Matching references by sub-graph number, and by decade (0: no year). */
  bySubgraph: Record<number, number>;
  byDecade: Record<number, number>;
  /** Classification suggestion vocabulary (when present in `facets.json`). */
  vocab?: ClassificationEntry[];
}

export interface SearchOptions {
  limit?: number;
  offset?: number;
  scope?: number;
  decade?: number;
  sort?: "order" | "year-desc" | "year-asc";
  /** Active classification filters (`["LCC:QA612", "MSC:57K32", ...]`). */
  classifications?: string[];
  /** Combinator across multiple active classification pills: `"or"` (Any) or `"and"` (All). */
  classMode?: "or" | "and";
  /** Only show references that have Lean realisations (from `realisationKeys`). */
  onlyLean?: boolean;
  /** Only show references with a dedicated Lean package (from `realisationKeys`). */
  onlyDedicatedLean?: boolean;
  /** Only show external references with W3C PROV fair-use PDF snippets. */
  onlyExternalProv?: boolean;
  /** Lookup table keyed by reference key or library docId, populated from `assets/library/realisations/index.json`. */
  realisationKeys?: Record<string, { hasLean?: boolean; dedicatedPackage?: string; hasSnippet?: boolean }>;
}

/**
 * A search: the references holding, for every word of the query, a word that
 * starts with it, filtered by sub-graph, decade, multi-scheme classifications
 * (prefix matching with Any/OR or All/AND), Lean realisations, and PROV PDF
 * snippets. Self-contained so `Function.prototype.toString` embeds it cleanly
 * into both the bibliography page and the document-page review runtime.
 */
export async function searchIndex(
  query: string,
  load: (name: string) => Promise<unknown>,
  opts: SearchOptions = {},
): Promise<SearchResult> {
  const m = (await load("manifest.json")) as SearchManifest;
  const f = (await load("facets.json")) as SearchFacets;
  const qs = [...new Set(tokens(query))];
  let hit: number[] | undefined;
  // An empty query browses every reference; a query with no word to look up finds none.
  if (!String(query).trim()) hit = f.s.map((_s, i) => i);
  else if (qs.length === 0) hit = [];
  for (const q of qs) {
    const shard = (await load(`terms-${termShard(q, m.termShards)}.json`)) as Record<string, number[]>;
    const any = new Set<number>();
    for (const w in shard) if (w.indexOf(q) === 0) for (const i of shard[w]!) any.add(i);
    hit = hit === undefined ? [...any] : hit.filter((i) => any.has(i));
    if (!hit.length) break;
  }
  const clsFilters = (opts.classifications || []).map((x) => String(x || "").trim().toLowerCase()).filter(Boolean);
  const clsMode = opts.classMode === "and" ? "and" : "or";
  const matchOneCls = (tags: string[] | undefined, flt: string) => {
    if (!tags || !tags.length) return false;
    const hasColon = flt.indexOf(":") >= 0;
    for (let j = 0; j < tags.length; j++) {
      const t = String(tags[j] || "").trim().toLowerCase();
      if (!t) continue;
      if (hasColon) {
        if (t.indexOf(flt) === 0) return true;
      } else {
        const ci = t.indexOf(":");
        const code = ci >= 0 ? t.slice(ci + 1) : t;
        if (t.indexOf(flt) === 0 || code.indexOf(flt) === 0) return true;
      }
    }
    return false;
  };
  const rMap = opts.realisationKeys;
  const needReal = Boolean(opts.onlyLean || opts.onlyDedicatedLean || opts.onlyExternalProv);
  let filtered = (hit ?? []).sort((a, b) => a - b);
  if (clsFilters.length) {
    filtered = filtered.filter((i) => {
      const tags = f.cl ? f.cl[i] : undefined;
      return clsMode === "and"
        ? clsFilters.every((flt) => matchOneCls(tags, flt))
        : clsFilters.some((flt) => matchOneCls(tags, flt));
    });
  }
  if (needReal) {
    // Load refs chunks only for records that might need key/lib lookup against realisationKeys
    const keptReal: number[] = [];
    for (const i of filtered) {
      const lib = f.lib ? f.lib[i] : "";
      const hasProvFacet = Boolean(f.prov && f.prov[i]);
      let info = lib && rMap ? rMap[lib] : undefined;
      if (!info && rMap) {
        const refs = (await load(`refs-${Math.floor(i / m.refsPer)}.json`)) as SearchRecord[];
        const rec = refs[i % m.refsPer];
        if (rec) info = rMap[rec.k] || (rec.lib ? rMap[rec.lib] : undefined);
      }
      if (opts.onlyLean && !(info && info.hasLean)) continue;
      if (opts.onlyDedicatedLean && !(info && info.dedicatedPackage)) continue;
      if (opts.onlyExternalProv && !(hasProvFacet || (info && info.hasSnippet))) continue;
      keptReal.push(i);
    }
    filtered = keptReal;
  }
  const decadeOf = (i: number) => (f.y[i] ? Math.floor(f.y[i]! / 10) * 10 : 0);
  const bySubgraph: Record<number, number> = {};
  const byDecade: Record<number, number> = {};
  const inScope = filtered.filter((i) => opts.scope === undefined || f.s[i] === opts.scope);
  for (const i of filtered) bySubgraph[f.s[i]!] = (bySubgraph[f.s[i]!] || 0) + 1;
  for (const i of inScope) byDecade[decadeOf(i)] = (byDecade[decadeOf(i)] || 0) + 1;
  const kept = inScope.filter((i) => opts.decade === undefined || decadeOf(i) === opts.decade);
  // The list's own order is by first author; a year sort keeps that order within a year, and puts no year last.
  if (opts.sort === "year-desc" || opts.sort === "year-asc") {
    const dir = opts.sort === "year-desc" ? -1 : 1;
    kept.sort((a, b) => (!f.y[a] !== !f.y[b] ? (f.y[a] ? -1 : 1) : dir * ((f.y[a] || 0) - (f.y[b] || 0))) || a - b);
  }
  const from = Math.max(0, opts.offset ?? 0);
  const top = kept.slice(from, from + (opts.limit ?? 50));
  const hits: SearchRecord[] = [];
  for (const i of top) {
    const refs = (await load(`refs-${Math.floor(i / m.refsPer)}.json`)) as SearchRecord[];
    hits.push(refs[i % m.refsPer]!);
  }
  return { total: kept.length, hits, bySubgraph, byDecade, ...(f.vocab ? { vocab: f.vocab } : {}) };
}

/** References a page of the table shows. */
export const PAGE_SIZE = 50;

/**
 * The browsable table on a page too long to list: every reference the page
 * holds, a page of `PAGE_SIZE` at a time, searched, filtered by multi-scheme
 * subject classifications (`LCC`, `MSC`, `PhySH`, `arXiv`), Lean realisations,
 * PROV fair-use PDF snippets, sub-graph, and decade, and sorted, over the
 * route's static index.
 */
export function searchHtml(opts: { index: string; root: string; scope?: number; route?: string }): string {
  const scope = opts.scope === undefined ? "" : ` data-fa-bib-scope="${opts.scope}"`;
  const route = opts.route ? ` data-fa-bib-route="${opts.route}"` : "";
  return `<div class="fa-bib-search" data-fa-bib-index="${opts.index}" data-fa-bib-root="${opts.root}"${scope}${route}>
<div class="fa-bib-bar">
<label for="fa-bib-s">Search</label>
<input id="fa-bib-s" type="search" autocomplete="off" placeholder="Words of a title, an author, a venue, a year">
<label for="fa-bib-sort">Sort</label>
<select id="fa-bib-sort"><option value="order">First author, A to Z</option><option value="year-desc">Year, newest first</option><option value="year-asc">Year, oldest first</option></select>
</div>
<div class="fa-bib-cls-bar">
<label for="fa-bib-cls-input">Classifications</label>
<div class="fa-bib-cls-combo">
<input id="fa-bib-cls-input" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="fa-bib-cls-suggest" autocomplete="off" placeholder="Code or subject: QA612, 57K32, QC174.52, hep-th, knots, hyperbolic, Gröbner">
<ul id="fa-bib-cls-suggest" class="fa-bib-cls-suggest" role="listbox" hidden></ul>
</div>
<button type="button" id="fa-bib-cls-mode" class="fa-bib-mode-btn" aria-pressed="false" title="Toggle between matching Any (OR) or All (AND) selected classifications">Match: Any (OR)</button>
<details class="fa-bib-cls-help"><summary>? Instructions</summary><div class="fa-bib-cls-help-body">Type any classification code or subject keyword (e.g. <code>QA612</code>, <code>LCC:QA612.23</code>, <code>57K32</code>, <code>QC174.52</code>, <code>hep-th</code>, <code>knots</code>, <code>hyperbolic</code>, <code>Gröbner</code>) and pick a suggestion or press <b>Enter</b> to add a filter pill. Prefix matching applies automatically (<code>LCC:QA612</code> matches <code>QA612.23</code>). Switch <b>Any (OR) / All (AND)</b> to combine multiple pills, or click any classification chip on a paper to filter immediately.</div></details>
</div>
<div id="fa-bib-cls-pills" class="fa-bib-cls-pills" aria-label="Active classification filters"></div>
<div id="fa-bib-lean-bar" class="fa-bib-facets">
<span class="fa-bib-fl">Filter</span>
<button type="button" id="fa-bib-only-lean" aria-pressed="false">Only papers with Lean</button>
<button type="button" id="fa-bib-only-pkg" aria-pressed="false">Dedicated Lean Package</button>
<button type="button" id="fa-bib-only-prov" aria-pressed="false">External · PROV PDF Snippet</button>
<button type="button" id="fa-bib-prov-view" aria-pressed="false">PROV PDF Snippets</button>
</div>
<div class="fa-bib-facets" id="fa-bib-s-facets"></div>
<p aria-live="polite" id="fa-bib-s-n" class="fa-bib-count">Loading the references…</p>
<table class="fa-bib-table">
<thead><tr><th scope="col">Reference</th><th scope="col" class="fa-bib-y">Year</th><th scope="col">Published in</th><th scope="col" class="fa-bib-sg fa-bib-sgc">Sub-graph</th></tr></thead>
<tbody id="fa-bib-s-hits"></tbody>
</table>
<nav class="fa-bib-pager" aria-label="Pages of references"><button type="button" id="fa-bib-prev">Previous</button> <span id="fa-bib-page"></span> <button type="button" id="fa-bib-next">Next</button></nav>
<noscript><p>The table needs JavaScript. Every reference is in the exports above.</p></noscript>
</div>
${SEARCH_STYLE}
${SEARCH_SCRIPT}`;
}

const SEARCH_STYLE = `<style>
.fa-bib-search{max-width:100%;margin:1rem 0}
.fa-bib-bar,.fa-bib-cls-bar{display:flex;flex-wrap:wrap;gap:.5rem .75rem;align-items:center;margin-bottom:.45rem}
.fa-bib-bar label,.fa-bib-cls-bar label{font-weight:600}
.fa-bib-bar input{flex:1 1 16rem;min-width:0;min-height:44px;box-sizing:border-box}
.fa-bib-bar select{min-height:44px;max-width:100%}
.fa-bib-cls-combo{position:relative;flex:1 1 18rem;min-width:0}
.fa-bib-cls-combo input{width:100%;min-height:44px;box-sizing:border-box}
.fa-bib-cls-suggest{position:absolute;left:0;right:0;top:100%;z-index:200;margin:2px 0 0;padding:0;list-style:none;max-height:18rem;overflow-y:auto;background:var(--body-background-color,Canvas);color:var(--body-text-color,CanvasText);border:1px solid #8888;border-radius:6px;box-shadow:0 6px 18px #0003}
.fa-bib-cls-suggest li{padding:.4rem .65rem;cursor:pointer;display:flex;justify-content:space-between;gap:.5rem;align-items:baseline;border-bottom:1px solid #8882;font-size:.9em}
.fa-bib-cls-suggest li:hover,.fa-bib-cls-suggest li[aria-selected="true"]{background:var(--link-color,#3b6ea5);color:#fff}
.fa-bib-cls-suggest .fa-bib-cs-lbl{opacity:.8;font-size:.86em;margin-left:.35rem}
.fa-bib-cls-suggest .fa-bib-cs-cnt{font-weight:600;white-space:nowrap;font-size:.85em}
.fa-bib-mode-btn{min-height:44px;padding:.2rem .75rem;border:1px solid currentColor;border-radius:999px;background:none;color:inherit;cursor:pointer;font:inherit;font-size:.88em}
.fa-bib-mode-btn[aria-pressed="true"]{background:var(--link-color,#5c5962);border-color:var(--link-color,#5c5962);color:#fff}
.fa-bib-cls-help{font-size:.88em;max-width:100%}
.fa-bib-cls-help summary{cursor:pointer;min-height:36px;display:inline-flex;align-items:center;padding:0 .5rem;border:1px dashed #8888;border-radius:999px;font-weight:600}
.fa-bib-cls-help-body{margin:.35rem 0 0;padding:.5rem .75rem;border:1px solid #8885;border-radius:6px;background:rgba(127,127,127,.07);line-height:1.45}
.fa-bib-cls-pills{display:flex;flex-wrap:wrap;gap:.35rem;margin:.25rem 0 .45rem}
.fa-bib-cls-pill{display:inline-flex;align-items:center;gap:.3rem;padding:.15rem .6rem;border-radius:999px;background:var(--link-color,#3b6ea5);color:#fff;font-size:.84em;font-weight:600;border:0;cursor:pointer;min-height:32px}
.fa-bib-cls-chip{display:inline-block;margin:.2rem .25rem 0 0;padding:.05rem .45rem;border:1px solid #8888;border-radius:999px;background:none;color:inherit;font-size:.76em;cursor:pointer}
.fa-bib-cls-chip:hover{border-color:var(--link-color,#3b6ea5);color:var(--link-color,#3b6ea5)}
.fa-bib-lean-links{display:flex;flex-wrap:wrap;gap:.35rem;margin-top:.3rem;align-items:center}
.fa-bib-lean-btn{display:inline-flex;align-items:center;gap:.25rem;padding:.1rem .55rem;border-radius:6px;border:1px solid #15803d;color:#15803d;font-size:.8em;font-weight:600;text-decoration:none}
.fa-bib-lean-btn:hover{background:#15803d;color:#fff}
.fa-bib-uml-btn{display:inline-flex;align-items:center;gap:.25rem;padding:.1rem .55rem;border-radius:6px;border:1px solid #1d4ed8;color:#1d4ed8;font-size:.8em;font-weight:600;text-decoration:none}
.fa-bib-uml-btn:hover{background:#1d4ed8;color:#fff}
.fa-bib-ext-badge{display:inline-block;padding:.05rem .4rem;border-radius:4px;font-size:.74em;font-weight:600;border:1px solid #b45309;color:#b45309}
.fa-bib-prov-snip{margin:.45rem 0 .2rem;padding:.45rem .6rem;border-left:3px solid #d97706;background:rgba(217,119,6,.06);border-radius:4px;font-size:.84em}
.fa-bib-prov-snip img{display:block;max-width:100%;max-height:240px;width:auto;height:auto;border:1px solid #8885;background:#fff;margin:.3rem 0}
.fa-bib-prov-snip figcaption{opacity:.85;line-height:1.35}
.fa-bib-facets{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.6rem 0}
.fa-bib-facets .fa-bib-fl{font-weight:600;margin-right:.2rem}
.fa-bib-facets .fa-bib-br{flex-basis:100%;height:0}
.fa-bib-facets button,.fa-bib-pager button{min-height:44px;padding:.2rem .7rem;border:1px solid currentColor;border-radius:999px;background:none;color:inherit;cursor:pointer;font:inherit;font-size:.9em}
.fa-bib-facets button[aria-pressed="true"]{background:var(--link-color,#5c5962);border-color:var(--link-color,#5c5962);color:#fff}
.fa-bib-pager button:disabled{opacity:.4;cursor:default}
.fa-bib-count{margin:.4rem 0}
.fa-bib-table{display:table;width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse}
.fa-bib-table th,.fa-bib-table td{text-align:left;vertical-align:top;padding:.45rem .5rem;overflow-wrap:anywhere;word-break:normal}
.fa-bib-table th.fa-bib-y{width:4.5rem}.fa-bib-table th.fa-bib-sg{width:10rem}
.fa-bib-table td a{font-weight:600}
.fa-bib-table .fa-bib-who{display:block;font-size:.9em}
.fa-bib-table .fa-bib-k{display:block;font-size:.8em;opacity:.7}
.fa-bib-search[data-fa-bib-scope] .fa-bib-sgc{display:none}
.fa-bib-pager{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.8rem 0}
@media (max-width:640px){.fa-bib-table thead{display:none}.fa-bib-table,.fa-bib-table tbody,.fa-bib-table tr,.fa-bib-table td{display:block;width:auto}.fa-bib-table tr{padding:.4rem 0;border-bottom:1px solid #8884}.fa-bib-table td{padding:.1rem 0}.fa-bib-table td:empty{display:none}.fa-bib-table td[data-l]:not(:first-child)::before{content:attr(data-l) ": ";font-weight:600}}
</style>`;

/* The client: tokens, termShard, suggestClassifications and searchIndex as written above
 * (types are gone at run time), plus classification typeahead, Lean/UML links, and inline PROV PDF snippets. */
const SEARCH_SCRIPT = `<script>
(function(){var box=document.querySelector(".fa-bib-search");if(!box)return;
var tokens=${tokens.toString()};
var termShard=${termShard.toString()};
var suggestClassifications=${suggestClassifications.toString()};
var searchIndex=${searchIndex.toString()};
var PAGE=${PAGE_SIZE};
var base=box.getAttribute("data-fa-bib-index"),root=box.getAttribute("data-fa-bib-root")||"",sc=box.getAttribute("data-fa-bib-scope"),routeAttr=box.getAttribute("data-fa-bib-route")||"/en/folio-assistant-core/bibliography/";
var siteRoot=(function(){var at=location.pathname.indexOf(routeAttr);return at>=0?location.pathname.slice(0,at+1):"/";})();
var ALLOWED_SCHEMES=["http:","https:","mailto:","tel:"];
function safeUrl(u){if(!u)return "";var s=String(u).replace(/[\\u0009\\u000A\\u000D]/g,"").trim();if(!s||s.indexOf("//")===0)return "";if(/^[#?./]/.test(s)||!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s))return s;var p=s.slice(0,s.indexOf(":")+1).toLowerCase();return ALLOWED_SCHEMES.indexOf(p)>=0?s:"";}
function resolveSite(u){var s=safeUrl(u);if(!s)return "";if(/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)||s[0]==="/")return s;return siteRoot+s.replace(/^\\.\\//,"");}
var cache={};function load(n){if(!cache[n])cache[n]=fetch(base+n).then(function(r){if(!r.ok)throw r.status;return r.json();});return cache[n];}
var q=document.getElementById("fa-bib-s"),so=document.getElementById("fa-bib-sort"),n=document.getElementById("fa-bib-s-n"),fx=document.getElementById("fa-bib-s-facets"),tb=document.getElementById("fa-bib-s-hits");
var prev=document.getElementById("fa-bib-prev"),next=document.getElementById("fa-bib-next"),pg=document.getElementById("fa-bib-page");
var clsIn=document.getElementById("fa-bib-cls-input"),clsList=document.getElementById("fa-bib-cls-suggest"),clsPills=document.getElementById("fa-bib-cls-pills"),clsModeBtn=document.getElementById("fa-bib-cls-mode");
var btnLean=document.getElementById("fa-bib-only-lean"),btnPkg=document.getElementById("fa-bib-only-pkg"),btnProv=document.getElementById("fa-bib-only-prov"),btnProvView=document.getElementById("fa-bib-prov-view");
var scope=sc===null?undefined:Number(sc),decade,offset=0,seq=0,subs=[],vocab=[],activeCls=[],clsMode="or",onlyLean=false,onlyPkg=false,onlyProv=false,provView=false,realMap={};
function el(t,x,c){var e=document.createElement(t);if(x!==undefined)e.textContent=x;if(c)e.className=c;return e;}
function chip(label,on,fn){var b=el("button",label);b.type="button";b.setAttribute("aria-pressed",on?"true":"false");b.onclick=fn;return b;}
function td(l,x){var d=el("td",x);d.setAttribute("data-l",l);return d;}
function addCls(tag){var clean=String(tag||"").trim();if(!clean)return;var low=clean.toLowerCase();for(var i=0;i<activeCls.length;i++)if(activeCls[i].toLowerCase()===low)return;activeCls.push(clean);renderPills();offset=0;run();}
function removeCls(tag){var low=tag.toLowerCase();activeCls=activeCls.filter(function(x){return x.toLowerCase()!==low;});renderPills();offset=0;run();}
function renderPills(){if(!clsPills)return;clsPills.replaceChildren.apply(clsPills,activeCls.map(function(tag){var b=el("button",tag+" ×","fa-bib-cls-pill");b.type="button";b.title="Remove filter "+tag;b.onclick=function(){removeCls(tag);};return b;}));}
function renderSuggest(){if(!clsList||!clsIn)return;var items=suggestClassifications(clsIn.value,vocab,12);if(!items.length){clsList.hidden=true;clsIn.setAttribute("aria-expanded","false");return;}
clsList.replaceChildren.apply(clsList,items.map(function(it){var li=el("li");li.setAttribute("role","option");var left=el("span");left.appendChild(el("strong",it.tag));if(it.label)left.appendChild(el("span",it.label,"fa-bib-cs-lbl"));li.appendChild(left);li.appendChild(el("span",String(it.count),"fa-bib-cs-cnt"));li.onmousedown=function(ev){ev.preventDefault();addCls(it.tag);clsIn.value="";clsList.hidden=true;clsIn.setAttribute("aria-expanded","false");};return li;}));clsList.hidden=false;clsIn.setAttribute("aria-expanded","true");}
function renderSnip(sn,h,info){var fig=el("figure",undefined,"fa-bib-prov-snip");var imgSrc=resolveSite(sn.h);if(imgSrc){var img=el("img");img.loading="lazy";img.src=imgSrc;img.alt=(sn.c||h.k)+" fair-use source PDF excerpt";fig.appendChild(img);}
var cap=el("figcaption");var cp=sn.cp&&sn.cp.length===2?sn.cp:[2,2];var pgText=sn.pr?"pp. "+sn.pr:(sn.p?"p. "+sn.p:"");
cap.appendChild(document.createTextNode((sn.c?sn.c+" · ":"")+(pgText?pgText+" · ":"")+"±"+cp[0]+"/"+cp[1]+" surrounding paragraphs · W3C PROV fair-use source excerpt"+(sn.m?" (gold margin bars mark the cited statement)":"")));
var pvHref=resolveSite(sn.id||h.pv||(info&&info.provNode)||"");if(pvHref){cap.appendChild(document.createTextNode(" · "));var pa=el("a","PROV node");pa.href=pvHref;cap.appendChild(pa);}
var srcHref=safeUrl(sn.u||h.u||(info&&info.sourceUrl)||"");if(srcHref){cap.appendChild(document.createTextNode(" · "));var sa=el("a","Original source ↗");sa.href=srcHref;sa.rel="noopener";cap.appendChild(sa);}
fig.appendChild(cap);return fig;}
function row(h){var tr=el("tr"),c=td("Reference"),a=el("a",h.t||h.c||h.k);a.href=root+h.h;c.appendChild(a);
if(h.t&&h.a)c.appendChild(el("span",h.a,"fa-bib-who"));c.appendChild(el("span",h.k,"fa-bib-k"));
var info=realMap[h.k]||(h.lib?realMap[h.lib]:undefined);
var tags=(h.cl&&h.cl.length?h.cl:(info&&info.classifications?info.classifications:[]));
if(tags.length){var clWrap=el("div");tags.forEach(function(tag){var cb=el("button",tag,"fa-bib-cls-chip");cb.type="button";cb.title="Filter by "+tag;cb.onclick=function(){addCls(tag);};clWrap.appendChild(cb);});c.appendChild(clWrap);}
var links=el("div",undefined,"fa-bib-lean-links");
if(h.ext===1)links.appendChild(el("span","External","fa-bib-ext-badge"));
if(info&&info.hasLean){var la=el("a","∀ Full Lean Package ↗","fa-bib-lean-btn");la.href=info.leanUrl?resolveSite(info.leanUrl):(info.dedicatedPackage?siteRoot+"en/lean/"+encodeURIComponent(info.dedicatedPackage)+"/":siteRoot+"en/lean/qou/#/paper/"+encodeURIComponent(h.k));links.appendChild(la);}
if(info&&info.umlUrl){var ua=el("a","Paper Lean API UML","fa-bib-uml-btn");ua.href=resolveSite(info.umlUrl);links.appendChild(ua);}
if(links.childNodes.length)c.appendChild(links);
var snips=(h.sn&&h.sn.length?h.sn:(info&&info.snippets?info.snippets:[]));
if(snips.length&&(provView||onlyProv||h.ext===1)){snips.slice(0,provView?3:1).forEach(function(sn){c.appendChild(renderSnip(sn,h,info));});}
tr.appendChild(c);tr.appendChild(td("Year",h.y?String(h.y):""));tr.appendChild(td("Published in",h.v||""));var g=td("Sub-graph",subs[h.s]||"");g.className="fa-bib-sgc";tr.appendChild(g);return tr;}
function run(){var my=++seq;
searchIndex(q.value,load,{limit:PAGE,offset:offset,scope:scope,decade:decade,sort:so.value,classifications:activeCls,classMode:clsMode,onlyLean:onlyLean,onlyDedicatedLean:onlyPkg,onlyExternalProv:onlyProv||provView,realisationKeys:realMap}).then(function(r){if(my!==seq)return;
if(r.vocab&&r.vocab.length)vocab=r.vocab;
var to=Math.min(r.total,offset+r.hits.length);
n.textContent=r.total?(r.total+" reference"+(r.total===1?"":"s")+(q.value.trim()||activeCls.length?" found":"")+(r.total>r.hits.length?", "+(offset+1)+" to "+to+" shown":"")):"Nothing found.";
var kids=[];if(sc===null){var ks=Object.keys(r.bySubgraph);if(ks.length){kids.push(el("span","Sub-graph","fa-bib-fl"));ks.forEach(function(k){var i=Number(k);kids.push(chip((subs[i]||k)+" ("+r.bySubgraph[k]+")",scope===i,function(){scope=scope===i?undefined:i;offset=0;run();}));});kids.push(el("span",undefined,"fa-bib-br"));}}
var ds=Object.keys(r.byDecade);if(ds.length>1||decade!==undefined){kids.push(el("span","Decade","fa-bib-fl"));ds.forEach(function(k){var d=Number(k);kids.push(chip((d?d+"s":"no year")+" ("+r.byDecade[k]+")",decade===d,function(){decade=decade===d?undefined:d;offset=0;run();}));});}
fx.replaceChildren.apply(fx,kids);
tb.replaceChildren.apply(tb,r.hits.map(row));
var pages=Math.max(1,Math.ceil(r.total/PAGE)),cur=Math.floor(offset/PAGE)+1;pg.textContent="Page "+cur+" of "+pages;prev.disabled=offset<=0;next.disabled=offset+PAGE>=r.total;
}).catch(function(){if(my===seq)n.textContent="The reference index could not be loaded. Every reference is in the exports above.";});}
if(clsIn){clsIn.addEventListener("input",renderSuggest);clsIn.addEventListener("focus",renderSuggest);clsIn.addEventListener("blur",function(){setTimeout(function(){clsList.hidden=true;clsIn.setAttribute("aria-expanded","false");},150);});clsIn.addEventListener("keydown",function(ev){if(ev.key==="Enter"){ev.preventDefault();var v=clsIn.value.trim();if(!v)return;var s=suggestClassifications(v,vocab,1);addCls(s.length&&v.indexOf(":")<0&&s[0].code.toLowerCase()===v.toLowerCase()?s[0].tag:v);clsIn.value="";clsList.hidden=true;clsIn.setAttribute("aria-expanded","false");}else if(ev.key==="Escape"){clsList.hidden=true;clsIn.setAttribute("aria-expanded","false");}});}
if(clsModeBtn)clsModeBtn.onclick=function(){clsMode=clsMode==="or"?"and":"or";clsModeBtn.setAttribute("aria-pressed",clsMode==="and"?"true":"false");clsModeBtn.textContent=clsMode==="and"?"Match: All (AND)":"Match: Any (OR)";offset=0;run();};
function bindToggle(btn,setter){if(!btn)return;btn.onclick=function(){var nextOn=btn.getAttribute("aria-pressed")!=="true";btn.setAttribute("aria-pressed",nextOn?"true":"false");setter(nextOn);offset=0;run();};}
bindToggle(btnLean,function(v){onlyLean=v;});
bindToggle(btnPkg,function(v){onlyPkg=v;});
bindToggle(btnProv,function(v){onlyProv=v;});
bindToggle(btnProvView,function(v){provView=v;});
prev.onclick=function(){offset=Math.max(0,offset-PAGE);run();box.scrollIntoView();};
next.onclick=function(){offset+=PAGE;run();box.scrollIntoView();};
so.onchange=function(){offset=0;run();};
var t;q.addEventListener("input",function(){clearTimeout(t);t=setTimeout(function(){offset=0;run();},200);});
fetch(siteRoot+"assets/library/realisations/index.json",{cache:"no-cache"}).then(function(r){if(!r.ok)return null;return r.json();}).then(function(idx){if(!idx)return;var map=idx.entries||idx.papers||idx;if(Array.isArray(map)){map.forEach(function(it){if(it&&it.id)realMap[it.id]=it;if(it&&it.key)realMap[it.key]=it;});}else if(map&&typeof map==="object"){realMap=map;}run();}).catch(function(){});
load("manifest.json").then(function(m){subs=m.subgraphs;run();},function(){run();});
})();
</script>`;
