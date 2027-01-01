/**
 * The classification-scheme shape, and the LCC Class Q entry held in the
 * library (owner, 2026-12-27).
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ClassificationSchemeSchema, pathTo, structureFindings, type ClassificationScheme } from "./classification-scheme.ts";

const FILE = join(import.meta.dir, "..", "linked-data", "lcc", "printed-class-q-2024", "classification-scheme.json");

describe("the LCC Class Q entry", () => {
  const scheme = ClassificationSchemeSchema.parse(JSON.parse(readFileSync(FILE, "utf-8")));
  test("validates", () => {
    expect(scheme.subclasses).toEqual(["QA", "QB", "QC"]);
    expect(structureFindings(scheme)).toEqual([]);
    expect(scheme.stats.coverage).toBe(1);
  });
  test("knotTheoryPath", () => {
    const captions = pathTo(scheme, "QA612.2").map((c) => c.caption);
    expect(captions.slice(0, 6)).toEqual([
      "Mathematics",
      "Geometry",
      "Topology",
      "Algebraic topology. Combinatorial topology",
      "Low-dimensional topology",
      "Knot theory. Link theory",
    ]);
  });
});

describe("structureFindings", () => {
  test("reportsBrokenTrees", () => {
    const base = {
      $schema: "folio-classification-scheme/v1",
      id: "t", title: "t", publisher: "t", edition: "1",
      source: { href: "https://example.org/t.pdf", file: "t.pdf", sha256: "0".repeat(64), pages: 1 },
      subclasses: ["QA"], stats: {}, producedBy: "test",
    } as const;
    const s = ClassificationSchemeSchema.parse({
      ...base,
      concepts: [
        { id: "QA", kind: "subclass", caption: "Mathematics", page: 1 },
        { id: "QA1", notation: "QA1", kind: "class", caption: "a", broader: "QA", page: 1 },
        { id: "QA1", notation: "QA1", kind: "class", caption: "b", broader: "QA", page: 1 },
        { id: "QA2", notation: "QA2", kind: "class", caption: "c", broader: "QA9", page: 1 },
        { id: "QA3", notation: "QA3", kind: "class", caption: "d", broader: "QA4", page: 1 },
        { id: "QA4", notation: "QA4", kind: "class", caption: "e", broader: "QA3", page: 1 },
      ],
    }) as ClassificationScheme;
    const f = structureFindings(s).join("\n");
    expect(f).toContain("duplicate id QA1");
    expect(f).toContain("broader QA9 does not resolve");
    expect(f).toContain("cycle");
  });
});
