/**
 * How DEEP an ingestion went — `light` or `deep` — for any kind of source.
 *
 * - **`light`** — the source is a node: what it is and where it came from
 *   (metadata and provenance). Nothing inside it can be addressed.
 * - **`deep`** — its CONTENT can be addressed from the knowledge graph through
 *   a schema, either `imported` (the content is stored in the graph) or
 *   `by-reference` (it stays at the source, and the schema types the address).
 *
 * The codes are defined, with examples, in cat-harness's code lists
 * `ingestion-depth` and `ingestion-content-mode`; the method is its skill
 * `ingestion-depth`. This module holds the same tokens for code, and
 * `ingestion-depth.test.ts` pins the two together.
 *
 * ## Not the materialization state
 *
 * `materialization-state.ts` says whether the BYTES are here. A held PDF that
 * was only catalogued is `materialized` and `light`; a code resolved on a
 * terminology server is `referenced` and `deep`. Neither implies the other.
 *
 * ## Derived, never stored
 *
 * An entry's depth is read off what its folder holds
 * ({@link ingestionDepthOf}), so it cannot disagree with the content. There is
 * no field to fill in and none to go stale.
 *
 * @module schemas/library/ingestion-depth
 * @graphNode schema
 */
import { z } from "zod";

export const INGESTION_DEPTHS = ["light", "deep"] as const;
export type IngestionDepth = (typeof INGESTION_DEPTHS)[number];

export const CONTENT_MODES = ["imported", "by-reference"] as const;
export type ContentMode = (typeof CONTENT_MODES)[number];

/**
 * `mode` is present exactly when the depth is `deep`. `undetermined` is an
 * entry no reader has run on: not `light`, because nobody has looked.
 */
export const IngestionDepthReportSchema = z.discriminatedUnion("depth", [
  z.object({ depth: z.literal("undetermined") }).strict(),
  z.object({ depth: z.literal("light") }).strict(),
  z.object({ depth: z.literal("deep"), mode: z.enum(CONTENT_MODES) }).strict(),
]);
export type IngestionDepthReport = z.infer<typeof IngestionDepthReportSchema>;

/** What an entry's folder holds, as far as its depth depends on it. */
export interface EntryContentFacts {
  /** Whether any ingest record exists: a rung's input, or a container's index. */
  recorded: boolean;
  /** Section text files (`sections/*.md`). */
  sections: number;
  /** Results indexed in `candidates.json`: on its own, an address into a source whose text is not held. */
  statements: number;
  /** Transcripts of a recording. */
  transcripts: number;
  /** Whether addressable values are stored (`values.json`). */
  values: boolean;
  /** Columns named by the tabular record; the cells stay in the source file. */
  columns: number;
}

/**
 * Stored content wins over an address: an entry with both is `imported`,
 * because a reader can already get content without going to the source.
 */
export function ingestionDepthOf(f: EntryContentFacts): IngestionDepthReport {
  if (f.sections > 0 || f.transcripts > 0 || f.values) return { depth: "deep", mode: "imported" };
  if (f.statements > 0 || f.columns > 0) return { depth: "deep", mode: "by-reference" };
  return { depth: f.recorded ? "light" : "undetermined" };
}

/** The report as one short label: `light`, `deep: imported`, … */
export function depthLabel(r: IngestionDepthReport): string {
  return r.depth === "deep" ? `deep: ${r.mode}` : r.depth;
}
