/**
 * A published web DATABASE → a library entry of benchmark values, with provenance.
 *
 * Owner, 2026-12-11: *"Make sure there's a common Library that's being used to
 * ingest across all users."* Benchmark targets (NIST ASD lines and levels, NIST
 * Chemistry WebBook and CCCBDB vibrational fundamentals, and later HITRAN,
 * retention indices, …) were being hand-copied into each benchmark script. This
 * is the one place they are ingested, for every folio instance that builds on
 * this layer, and every use points here.
 *
 * ## Why a second ingester
 *
 * `codata-ingest.ts` parses one downloadable FILE (NIST's `allascii.txt`). The
 * spectroscopy databases are query forms: a benchmark needs a handful of rows,
 * read off a result page. So the source of record is a hand-checked EXTRACT,
 * `library/<entry>/extract.json`, which states, per row, the exact query
 * (`locator`) that shows it and, for the entry, who read it, how, and when.
 * This script turns that extract into the same entry shape the CODATA entry
 * has, so the address rule `{{ <instance>.library.<entry>.<slug> }}` and every
 * reader stay the same:
 *
 * - `values.json` — `{ "<slug>": { quantity, value, uncertainty, unit, exact, … } }`
 * - `tabular.jsonld` — `folio-tabular-records/v1`, source identity is the
 *   extract (sha256 over its rows), with `primaryUrl`, `obtainedFrom`, `retrievedAt`
 * - `licence.json` — copied from the extract, in `check-source-licence`'s shape
 * - `manifest.jsonld`, `blocks/table-001.jsonld` — the KG source node and its table
 *
 * ## Rules (skill `reference-dataset-ingestion` §Extracts)
 *
 * - Values are decimal STRINGS exactly as the page prints them, digit grouping
 *   removed; never a float. A value that is not a plain decimal is refused.
 * - An uncertainty the page leaves blank is `null` with `exact: false`: the
 *   page gave none, which is not a claim of zero.
 * - Slugs are unique within an entry; a collision is refused.
 * - Every row has a `locator` (the query URL or page that shows it).
 * - `use` is `comparison-target`: a measured value never enters a derivation
 *   or a formal proof. The reader can refuse other uses.
 *
 * Usage:
 *   bun run pipeline/reference-extract-ingest.ts library/<entry> [--check]
 *   bun run pipeline/reference-extract-ingest.ts --all [--check]
 *
 * @module folio-assistant-sci/pipeline/reference-extract-ingest
 */

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

export interface ExtractRow {
  slug: string;
  quantity: string;
  value: string;
  uncertainty: string | null;
  unit: string | null;
  species?: string;
  locator: string;
  note?: string;
}

export interface Extract {
  $schema: "folio-reference-extract/v1";
  title: string;
  use: "comparison-target";
  source: {
    publisher: string;
    database: string;
    edition: string;
    citation: string;
    doi?: string;
    primaryUrl: string;
    obtainedFrom: string;
    retrievedAt: string;
    transport: string;
    checks?: { what: string; result: string; on: string }[];
  };
  licence: Record<string, unknown>;
  rows: ExtractRow[];
}

const DECIMAL = /^[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const json = (o: unknown) => JSON.stringify(o, null, 2) + "\n";
const CONTEXT = [
  "https://litlfred.github.io/folio-assistant-sci/ns/context/v1.jsonld",
  { "@base": "https://litlfred.github.io/folio/" },
];

/** Problems with an extract, empty when it is well formed. */
export function validateExtract(x: Extract, entry: string): string[] {
  const bad: string[] = [];
  if (x.$schema !== "folio-reference-extract/v1") bad.push(`${entry}: $schema must be folio-reference-extract/v1`);
  if (x.use !== "comparison-target") bad.push(`${entry}: use must be "comparison-target"`);
  if (!SLUG.test(entry)) bad.push(`${entry}: entry name must be a slug (no dots), so references split unambiguously`);
  for (const k of ["publisher", "database", "edition", "citation", "primaryUrl", "obtainedFrom", "retrievedAt", "transport"] as const) {
    if (!x.source?.[k]) bad.push(`${entry}: source.${k} missing`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.source?.retrievedAt ?? "")) bad.push(`${entry}: source.retrievedAt must be YYYY-MM-DD`);
  if (!x.licence || typeof x.licence.status !== "string") bad.push(`${entry}: licence.status missing`);
  const seen = new Set<string>();
  for (const r of x.rows ?? []) {
    const at = `${entry}.${r.slug}`;
    if (!SLUG.test(r.slug)) bad.push(`${at}: slug must be lower-case words joined by '-'`);
    if (seen.has(r.slug)) bad.push(`${at}: duplicate slug`);
    seen.add(r.slug);
    if (!DECIMAL.test(r.value)) bad.push(`${at}: value ${JSON.stringify(r.value)} is not a plain decimal string`);
    if (r.uncertainty !== null && !DECIMAL.test(r.uncertainty)) bad.push(`${at}: uncertainty ${JSON.stringify(r.uncertainty)} is not a decimal string or null`);
    if (!r.locator) bad.push(`${at}: locator missing`);
    if (!r.quantity) bad.push(`${at}: quantity missing`);
  }
  if (!x.rows?.length) bad.push(`${entry}: no rows`);
  return bad;
}

/** The entry's generated files, as text. */
export function buildExtractEntry(entry: string, x: Extract): Record<string, string> {
  const bad = validateExtract(x, entry);
  if (bad.length) throw new Error(bad.join("\n"));
  const rows = [...x.rows].sort((a, b) => a.slug.localeCompare(b.slug));
  const canonical = json(rows);
  const sha256 = createHash("sha256").update(canonical).digest("hex");
  const values = Object.fromEntries(
    rows.map((r) => [
      r.slug,
      {
        quantity: r.quantity,
        value: r.value,
        uncertainty: r.uncertainty,
        unit: r.unit,
        exact: false,
        ...(r.species ? { species: r.species } : {}),
        use: x.use,
        locator: r.locator,
        ...(r.note ? { note: r.note } : {}),
      },
    ]),
  );
  const headers = ["Slug", "Quantity", "Species", "Value", "Uncertainty", "Unit", "Locator"];
  const manId = `https://litlfred.github.io/folio-assistant/assets/library/jsonld/folio-assistant-sci/source/${entry}`;
  const tabular = {
    $schema: "folio-tabular-records/v1",
    "@id": `library/${entry}/tabular`,
    format: "json-extract",
    source: {
      file: "extract.json",
      sha256,
      bytes: Buffer.byteLength(canonical, "utf-8"),
      mtime: `${x.source.retrievedAt}T00:00:00Z`,
      mimetype_sniffed: null,
      mimetype_source: "unrecognised",
      edition: x.source.edition,
      publisher: x.source.publisher,
      database: x.source.database,
      citation: x.source.citation,
      ...(x.source.doi ? { doi: x.source.doi } : {}),
      primaryUrl: x.source.primaryUrl,
      obtainedFrom: x.source.obtainedFrom,
      transport: x.source.transport,
      retrievedAt: x.source.retrievedAt,
      ...(x.source.checks ? { checks: x.source.checks } : {}),
    },
    sheets: [
      {
        name: x.title,
        headers,
        rows: rows.length,
        columns: headers.length,
        shape_source: "counted",
        delimiter: null,
        delimiter_source: "undetermined",
      },
    ],
    n_sheets: 1,
    header_vocabulary: headers,
    narrative: { text: null, state: "not-authored" },
  };
  const manifest = {
    "@context": CONTEXT,
    "@id": manId,
    "@type": ["cat-harness:SourceDocument"],
    title: x.title,
    contains: [`library/${entry}/blocks/table-001`],
    provenance: "ingested",
    licenceRecord: x.licence,
    meta: { title_source: "extract", tabular_record: "folio-tabular-records/v1", tabular_depth: "table", use: x.use },
  };
  const block = {
    "@context": CONTEXT,
    "@id": `library/${entry}/blocks/table-001`,
    "@type": ["cat-harness:Block", "doco:Table"],
    kind: "table",
    label: x.title,
    headers,
    derivedFrom: manId,
    sourceDocument: manId,
    provenance: "ingested",
  };
  return {
    "values.json": json(values),
    "tabular.jsonld": json(tabular),
    "licence.json": json(x.licence),
    "manifest.jsonld": json(manifest),
    "blocks/table-001.jsonld": json(block),
  };
}

/** Every entry directory under `library/` that holds an `extract.json`. */
export function extractEntries(library: string): string[] {
  return readdirSync(library, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(library, d.name, "extract.json")))
    .map((d) => join(library, d.name))
    .sort();
}

function run(dir: string, check: boolean): string[] {
  const entry = basename(dir);
  const x = JSON.parse(readFileSync(join(dir, "extract.json"), "utf-8")) as Extract;
  const files = buildExtractEntry(entry, x);
  const stale: string[] = [];
  for (const [f, t] of Object.entries(files)) {
    const p = join(dir, f);
    if (check) {
      if (!existsSync(p) || readFileSync(p, "utf-8") !== t) stale.push(p);
    } else {
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, t);
    }
  }
  if (!check) console.log(`wrote ${x.rows.length} rows to ${dir}`);
  return stale;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const lib = resolve(import.meta.dir, "..", "library");
  const dirs = args.includes("--all") ? extractEntries(lib) : args.filter((a) => !a.startsWith("--"));
  if (!dirs.length) {
    console.error("usage: reference-extract-ingest.ts (library/<entry> … | --all) [--check]");
    process.exit(2);
  }
  const stale = dirs.flatMap((d) => run(d, check));
  if (check) {
    for (const s of stale) console.error(`✗ stale: ${s} (run bun run pipeline/reference-extract-ingest.ts --all)`);
    if (stale.length) process.exit(1);
    console.log(`✓ ${dirs.length} extract entries current`);
  }
}
