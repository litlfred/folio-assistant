/**
 * JSON-LD 1.1 projection of {@link CompositePublication} nodes onto formal
 * BIBO, FaBiO, and DCMI Metadata Terms vocabularies.
 *
 * A {@link CompositePublication} is more structured than a generic DSpace/DCMI
 * collection: it is a published bibliographic entity (`bibo:CollectedDocument`
 * paired with `bibo:MultiVolumeBook`, `bibo:EditedBook`, `bibo:Proceedings`, or
 * `fabio:Anthology`) with an ordered `dcterms:hasPart` `@list` of standalone
 * member papers (`papers/<dir>`) and inverse `dcterms:isPartOf` assertions on
 * each member paper node.
 *
 * Uses its own self-contained JSON-LD 1.1 context (mirroring `REFERENCE_CONTEXT`
 * for bibliographic reference nodes) so `CONTENT_CONTEXT` (`ns/content/v1.jsonld`)
 * remains byte-unchanged while every emitted compact IRI expands deterministically
 * under any standard JSON-LD 1.1 processor.
 *
 * @module schemas/composite-publication-jsonld
 * @graphNode none — JSON-LD projection functions over CompositePublicationSchema in constraints.ts
 *
 * @conformsTo dcmi-terms
 * @conformsTo purl-bibo
 * @conformsTo spar-fabio
 */

import type {
  CompositePublication,
  CompositePublicationKind,
} from "../types.js";
import { FOLIO_BASE } from "./namespaces.js";

const DCTERMS_NS = "http://purl.org/dc/terms/";

/** The Bibliographic Ontology (BIBO) namespace (`external-schemas/purl-bibo.json`). */
export const BIBO_NS = "http://purl.org/ontology/bibo/";

/** FRBR-aligned Bibliographic Ontology (FaBiO) namespace (`external-schemas/spar-fabio.json`). */
export const FABIO_NS = "http://purl.org/spar/fabio/";

/**
 * Specific RDF class for each {@link CompositePublicationKind}, paired with
 * `bibo:CollectedDocument` in `@type`.
 */
export const COMPOSITE_KIND_TO_RDF_CLASS: Readonly<
  Record<CompositePublicationKind, string>
> = {
  "multi-volume-book": "bibo:MultiVolumeBook",
  "edited-book": "bibo:EditedBook",
  proceedings: "bibo:Proceedings",
  anthology: "fabio:Anthology",
};

/**
 * The ordered `@type` tuple for a {@link CompositePublication}: always a
 * `bibo:CollectedDocument` together with its specific BIBO or FaBiO class.
 */
export function compositePublicationTypes(
  kind: CompositePublicationKind,
): ["bibo:CollectedDocument", string] {
  return ["bibo:CollectedDocument", COMPOSITE_KIND_TO_RDF_CLASS[kind]];
}

/** Canonical relative IRI for a composite publication node (`compilations/<id>`). */
export function compositePublicationIri(id: string): string {
  return `compilations/${id}`;
}

/** Canonical relative IRI for a standalone paper node (`papers/<dir>`). */
export function paperNodeIri(dir: string): string {
  return `papers/${dir}`;
}

/**
 * Inline JSON-LD 1.1 `@context` carried by emitted composite-publication
 * `.jsonld` siblings.
 *
 * - `dcterms:hasPart` is `@id`-coerced with `@container: "@list"` so member
 *   volume order is preserved in the expanded RDF `rdf:List`.
 * - `dcterms:isPartOf` is `@id`-coerced with `@container: "@set"` for inverse
 *   membership assertions on each member paper node.
 */
export const COMPOSITE_PUBLICATION_CONTEXT = {
  "@version": 1.1,
  "@base": FOLIO_BASE,
  dcterms: DCTERMS_NS,
  bibo: BIBO_NS,
  fabio: FABIO_NS,
  "dcterms:hasPart": { "@type": "@id", "@container": "@list" },
  "dcterms:isPartOf": { "@type": "@id", "@container": "@set" },
  "dcterms:references": { "@type": "@id" },
} as const;

export interface CompositePublicationJsonLdOptions {
  /** Override `@base` in the emitted `@context` (defaults to `FOLIO_BASE`). */
  base?: string;
  /** Optional map of `part.dir -> paper.title` resolved from member paper manifests. */
  partTitles?: ReadonlyMap<string, string>;
}

/**
 * Project each member part of `pub` to its inverse-linked `papers/<dir>` node
 * descriptor (`@type: "bibo:Document"`, `dcterms:isPartOf: ["compilations/<id>"]`,
 * plus optional `bibo:volume` and `dcterms:title`).
 */
export function compositeMemberNodesToJsonLd(
  pub: CompositePublication,
  opts: CompositePublicationJsonLdOptions = {},
): Record<string, unknown>[] {
  const parentIri = compositePublicationIri(pub.id);
  return pub.parts.map((part) => {
    const node: Record<string, unknown> = {
      "@id": paperNodeIri(part.dir),
      "@type": "bibo:Document",
      "dcterms:isPartOf": [parentIri],
    };
    const resolvedTitle = part.title ?? opts.partTitles?.get(part.dir);
    if (resolvedTitle) node["dcterms:title"] = resolvedTitle;
    if (part.volumeNumber !== undefined) {
      node["bibo:volume"] = String(part.volumeNumber);
    } else if (part.partLabel) {
      node["bibo:volume"] = part.partLabel;
    }
    if (part.summary) node["dcterms:description"] = part.summary;
    return node;
  });
}

/**
 * Project a validated {@link CompositePublication} to a byte-stable JSON-LD 1.1
 * document with ordered `dcterms:hasPart` (`@list`) and `@included` member
 * paper nodes carrying inverse `dcterms:isPartOf` triples.
 */
export function compositePublicationToJsonLd(
  pub: CompositePublication,
  opts: CompositePublicationJsonLdOptions = {},
): Record<string, unknown> {
  const base = opts.base ?? FOLIO_BASE;
  const doc: Record<string, unknown> = {
    "@context": {
      ...COMPOSITE_PUBLICATION_CONTEXT,
      "@base": base,
    },
    "@id": compositePublicationIri(pub.id),
    "@type": compositePublicationTypes(pub.kind),
    "dcterms:identifier": pub.id,
    "dcterms:title": pub.title,
  };

  if (pub.subtitle) doc["dcterms:alternative"] = pub.subtitle;
  if (pub.authors.length > 0) doc["dcterms:creator"] = [...pub.authors];
  if (pub.date) doc["dcterms:issued"] = pub.date;
  if (pub.abstract) doc["dcterms:abstract"] = pub.abstract;
  if (pub.description) doc["dcterms:description"] = pub.description;
  if (pub.tags && pub.tags.length > 0) doc["dcterms:subject"] = [...pub.tags];
  if (pub.citationKey) {
    doc["dcterms:references"] = `references/${pub.citationKey}`;
  }

  doc["dcterms:hasPart"] = pub.parts.map((part) => paperNodeIri(part.dir));
  doc["@included"] = compositeMemberNodesToJsonLd(pub, opts);

  return doc;
}
