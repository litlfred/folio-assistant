/**
 * A classification scheme: a published, hierarchical subject classification
 * (the Library of Congress Classification, Dewey, MSC, ACM CCS), read from its
 * printed schedule into nodes a folio can cite and file by.
 *
 * @module folio-assistant-core/schemas/classification-scheme
 * @graphNode none — the node shape; the nodes are `linked-data/<authority>/<scheme>/classification-scheme.json`
 *
 * ## Why a new shape
 *
 * `folio-code-list/v1` (cat-harness-tools `schemas/library/code-list.ts`) is a
 * FLAT, closed set of codes. A classification schedule is not flat: its
 * meaning is the hierarchy, and most of its nodes are headings that carry no
 * number of their own and stand for a RANGE of numbers ("Algebra",
 * QA150–272.5). It also qualifies its numbers with notes ("Cf.", "Including",
 * "Class here", "see") that point at other numbers. A code list can hold none
 * of that, so the owner asked for a new schema (2026-12-27, "may need new
 * schema").
 *
 * ## SKOS predicates
 *
 * A scheme IS a `skos:ConceptScheme`, each concept a `skos:Concept`:
 * `notation` for the class number, `prefLabel` for the caption, `broader` for
 * the parent, `scopeNote` for the notes and `related` for a `see` target. A
 * heading's `span` (the first and last class number below it) is COMPUTED from
 * the tree, never typed: the checker recomputes it and fails a span that
 * disagrees.
 *
 * ## Fidelity is checked, not assumed
 *
 * A schedule read from indentation can be wrong in ways that look right. Every
 * scheme file is produced by a script that accounts for every word of the
 * source (`stats.coverage`), and gated by
 * `scripts/check-classification-scheme.py`, which re-renders the scheme and
 * compares it word for word with the PDF.
 */
import { nodeKind } from "@litlfred/cat-harness-tools/schemas/kg/node-kind.ts";
import { z } from "zod";

export const CLASSIFICATION_SCHEME_SCHEMA = "folio-classification-scheme/v1";

/** The kinds of node a printed schedule holds. */
export const CONCEPT_KINDS = ["subclass", "class", "heading", "see-reference"] as const;

/** The kinds of note a schedule attaches to a number or heading. */
export const NOTE_KINDS = ["cf", "including", "class-here", "for", "see", "example", "scope", "other"] as const;

export const ConceptNoteSchema = z
  .object({
    kind: z.enum(NOTE_KINDS),
    /** The note as printed. */
    text: z.string().min(1),
    /** The class numbers the note names, as full notations (`QA76.9.A43`, `T50.5`). */
    refs: z.array(z.string().min(1)).optional(),
  })
  .strict();

export const ConceptSchema = z
  .object({
    /** Stable id: the notation for a numbered concept; `<subclass>-h<NNNN>` for a heading. */
    id: z.string().min(1),
    /** The class number with its subclass letters (`QA611.35`). Absent on a heading. */
    notation: z.string().min(1).optional(),
    kind: z.enum(CONCEPT_KINDS),
    /** The caption as printed (`skos:prefLabel`). */
    caption: z.string(),
    /** The parent concept's id; absent only on a subclass root. */
    broader: z.string().min(1).optional(),
    /** First and last class number below this concept, in shelf order. Computed. */
    span: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict().optional(),
    /** `bracketed`: a number printed in parentheses, no longer used. */
    status: z.enum(["current", "bracketed"]).optional(),
    /** For a `see-reference`: where the topic is classed instead. */
    see: z.array(z.string().min(1)).optional(),
    notes: z.array(ConceptNoteSchema).optional(),
    /** The page of the source it is printed on. */
    page: z.number().int().positive(),
  })
  .strict();

export const ClassificationSchemeSchema = z
  .object({
    $schema: z.literal(CLASSIFICATION_SCHEME_SCHEMA),
    id: z.string().min(1),
    title: z.string().min(1),
    publisher: z.string().min(1),
    edition: z.string().min(1),
    source: z
      .object({
        href: z.string().url(),
        file: z.string().min(1),
        sha256: z.string().regex(/^[0-9a-f]{64}$/),
        pages: z.number().int().positive(),
      })
      .strict(),
    /** The subclasses read (`QA`, `QB`, `QC`); one root concept each. */
    subclasses: z.array(z.string().min(1)).min(1),
    concepts: z.array(ConceptSchema).min(1),
    /** The producer's own accounting: words read, words placed, lines left unplaced. */
    stats: z.record(z.string(), z.unknown()),
    producedBy: z.string().min(1),
  })
  .strict();
export type ClassificationScheme = z.infer<typeof ClassificationSchemeSchema>;
export type Concept = z.infer<typeof ConceptSchema>;

/** The node kind the `linked-classification` typology's validator names for a schedule read from print. */
export const ClassificationSchemeKind = nodeKind("folio-classification-scheme", [], ClassificationSchemeSchema.shape, {
  strict: true,
  term: "Classification scheme",
  summary: "A classification schedule read from print into a tree of class numbers, headings and notes.",
});

/**
 * The structural findings a schema cannot express: duplicate ids, a `broader`
 * that does not resolve, a cycle, and roots that are not exactly the declared
 * subclasses. Empty when the scheme is well formed. The fidelity checks
 * against the source PDF are `scripts/check-classification-scheme.py`'s.
 */
export function structureFindings(scheme: ClassificationScheme): string[] {
  const out: string[] = [];
  const byId = new Map<string, Concept>();
  for (const c of scheme.concepts) {
    if (byId.has(c.id)) out.push(`duplicate id ${c.id}`);
    byId.set(c.id, c);
  }
  for (const c of scheme.concepts) {
    if (c.broader !== undefined && !byId.has(c.broader)) out.push(`${c.id}: broader ${c.broader} does not resolve`);
    const seen = new Set<string>();
    for (let cur: string | undefined = c.id; cur !== undefined; cur = byId.get(cur)?.broader) {
      if (seen.has(cur)) {
        out.push(`${c.id}: cycle through ${cur}`);
        break;
      }
      seen.add(cur);
    }
  }
  const roots = scheme.concepts.filter((c) => c.broader === undefined).map((c) => c.id).sort();
  const subs = [...scheme.subclasses].sort();
  if (roots.join() !== subs.join()) out.push(`roots ${roots.join(", ")} are not the subclasses ${subs.join(", ")}`);
  return out;
}

/** The path from a subclass root down to a concept, by caption — how a reader names a place in the scheme. */
export function pathTo(scheme: ClassificationScheme, id: string): Concept[] {
  const byId = new Map(scheme.concepts.map((c) => [c.id, c] as const));
  const path: Concept[] = [];
  for (let cur = byId.get(id); cur !== undefined; cur = cur.broader ? byId.get(cur.broader) : undefined) path.unshift(cur);
  return path;
}
