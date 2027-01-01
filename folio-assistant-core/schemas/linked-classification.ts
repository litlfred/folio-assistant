/**
 * A linked classification: a published classification read from its
 * authority's own linked-data service (LC's id.loc.gov for the Library of
 * Congress Classification, zbMATH Open's API for MSC2020), kept as a
 * harnessed copy and kept in sync.
 *
 * @module folio-assistant-core/schemas/linked-classification
 * @graphNode none — the node shape; the nodes are `linked-data/<scheme>/<id>.linked-classification.json`
 *
 * ## Why beside `classification-scheme`, not instead of it
 *
 * `folio-classification-scheme/v1` is a schedule READ FROM PRINT: its ids are
 * local, its truth is the page, and its checker compares it word for word with
 * the PDF. This shape is the AUTHORITY'S OWN GRAPH: every concept is the
 * authority's IRI, every value is read from a record the authority served, and
 * that record is kept byte for byte (on an orphan state branch when large;
 * owner 2026-12-28) with its SHA-256 here. The printed schedule becomes a
 * cross-check (owner, 2026-12-28, card "Where should the class numbers come
 * from?", option A "Harnessed copy, kept in sync").
 *
 * ## Predicates
 *
 * The authority's vocabulary is kept, not translated: MADS/RDF
 * (`madsrdf:authoritativeLabel`, `madsrdf:hasBroaderAuthority`, `madsrdf:see`)
 * and SKOS (`skos:notation`, `skos:broader`, `skos:scopeNote`), plus LC's own
 * `lcc:` ontology for `lcc:ClassNumber` and `lcc:Range`. `types` carries them
 * as CURIEs, and each graph file carries the `@context` that binds them.
 *
 * ## Sync never deletes
 *
 * A concept whose record the authority stops serving stays in the graph with
 * `status: "withdrawn"` and `lastSeen`: a folio may cite it, and a citation
 * must not dangle. The authority's own retirement is `deprecated`.
 */
import { nodeKind } from "@litlfred/cat-harness-tools/schemas/kg/node-kind.ts";
import { z } from "zod";

export const LINKED_CLASSIFICATION_SCHEMA = "folio-linked-classification/v1";

export const LinkedConceptSchema = z
  .object({
    /** The authority's IRI for the concept; the key every citation uses. */
    iri: z.string().url(),
    /** The class number as the authority writes it (`skos:notation`). */
    notation: z.string().min(1),
    /** `madsrdf:authoritativeLabel`, or the authority's caption. */
    label: z.string(),
    /** RDF types as CURIEs (`lcc:ClassNumber`, `lcc:Range`, `madsrdf:Topic`, `skos:Concept`). */
    types: z.array(z.string().min(1)),
    /** Codes of the broader concepts, in the authority's own spelling. Empty at a root. */
    broader: z.array(z.string().min(1)),
    status: z.enum(["current", "deprecated", "withdrawn"]),
    /** The record the concept was read from: its path in the record store, and its SHA-256. */
    record: z.object({ file: z.string().min(1), sha256: z.string().regex(/^([0-9a-f]{64})?$/) }).strict(),
    /** For a range: first and last number (`madsrdf:codeStart`, `madsrdf:codeEnd`). */
    range: z.object({ start: z.string().min(1), end: z.string().min(1) }).strict().optional(),
    see: z.array(z.string().min(1)).optional(),
    related: z.array(z.string().min(1)).optional(),
    scopeNotes: z.array(z.string()).optional(),
    /** First and last change-set dates in the record (YYYY-MM-DD). */
    created: z.string().optional(),
    modified: z.string().optional(),
    /** For a `withdrawn` concept: the last date the authority served it. */
    lastSeen: z.string().optional(),
    /** Defects found in the authority's record, kept visible rather than repaired. */
    upstreamNotes: z.array(z.string()).optional(),
  })
  .strict();

export const LinkedClassificationSchema = z
  .object({
    $schema: z.literal(LINKED_CLASSIFICATION_SCHEMA),
    "@context": z.record(z.string(), z.unknown()),
    id: z.string().min(1),
    title: z.string().min(1),
    publisher: z.string().min(1),
    /** The scheme's IRI at its authority. */
    scheme: z.string().url(),
    classScheme: z.string().url().optional(),
    source: z
      .object({
        route: z.string().min(1),
        roots: z.array(z.string().min(1)).min(1),
        retrievedAt: z.string().min(1),
        store: z.string().min(1),
        terms: z.string().min(1),
      })
      .strict(),
    stats: z.record(z.string(), z.number()),
    producedBy: z.string().min(1),
    concepts: z.array(LinkedConceptSchema).min(1),
  })
  .strict();
export type LinkedClassification = z.infer<typeof LinkedClassificationSchema>;
export type LinkedConcept = z.infer<typeof LinkedConceptSchema>;

/** The node kind the `linked-classification` typology's validator names for a graph file. */
export const LinkedClassificationKind = nodeKind("folio-linked-classification", [], LinkedClassificationSchema.shape, {
  strict: true,
  term: "Linked classification",
  summary: "A published classification read from its authority's linked-data service, one concept per authority record.",
});

export const LINKED_CLASSIFICATION_CROSS_CHECK_SCHEMA = "folio-linked-classification-cross-check/v1";

/**
 * The report comparing a linked classification with the same scheme read from
 * print (`lcc/cross-check.json`): how many class numbers both hold, how many
 * captions agree, and samples of what differs. A report to read, not a gate:
 * an authority may publish only part of its printed schedule.
 */
export const LinkedClassificationCrossCheckSchema = z
  .object({
    $schema: z.literal(LINKED_CLASSIFICATION_CROSS_CHECK_SCHEMA),
    graph: z.string().min(1),
    printed: z.string().min(1),
    numbersInBoth: z.number().int().nonnegative(),
    captionsAgree: z.number().int().nonnegative(),
    onlyInLinkedData: z.number().int().nonnegative(),
    onlyInPrinted: z.number().int().nonnegative(),
    captionsDiffer: z.array(z.object({ notation: z.string(), linkedData: z.string(), printed: z.string() }).strict()),
    onlyInPrintedSample: z.array(z.string()),
    note: z.string(),
  })
  .strict();

export const LinkedClassificationCrossCheckKind = nodeKind(
  "folio-linked-classification-cross-check",
  [],
  LinkedClassificationCrossCheckSchema.shape,
  { strict: true, term: "Linked classification cross-check", summary: "A comparison of a linked classification with the same scheme read from print." },
);

/** Code of a concept: the last path segment of its IRI. */
export const codeOf = (c: LinkedConcept): string => c.iri.slice(c.iri.lastIndexOf("/") + 1);

/**
 * Structural findings the schema cannot express: a duplicate IRI, a broader
 * that does not resolve, a cycle along `broader`. Empty when well formed.
 */
export function linkedFindings(g: LinkedClassification): string[] {
  const out: string[] = [];
  const by = new Map<string, LinkedConcept>();
  for (const c of g.concepts) {
    if (by.has(codeOf(c))) out.push(`${c.iri}: duplicate`);
    by.set(codeOf(c), c);
  }
  for (const c of g.concepts)
    for (const b of c.broader) if (!by.has(b)) out.push(`${c.iri}: broader ${b} not in the graph`);
  for (const code of by.keys()) {
    const seen = new Set<string>();
    let cur: string | undefined = code;
    while (cur !== undefined && !seen.has(cur)) {
      seen.add(cur);
      cur = by.get(cur)?.broader[0];
    }
    if (cur !== undefined) out.push(`${code}: broader chain has a cycle at ${cur}`);
  }
  return out;
}

/** The chain of broader concepts from a root down to `code`, for browsing and breadcrumbs. */
export function linkedPath(g: LinkedClassification, code: string): LinkedConcept[] {
  const by = new Map(g.concepts.map((c) => [codeOf(c), c]));
  const out: LinkedConcept[] = [];
  for (let cur = by.get(code); cur; cur = cur.broader[0] ? by.get(cur.broader[0]) : undefined) out.unshift(cur);
  return out;
}
