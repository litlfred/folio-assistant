/**
 * The linked-classification shape, and the LCC Class Q graph read from
 * id.loc.gov (owner, 2026-12-28).
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { LinkedClassificationSchema, linkedFindings, linkedPath } from "./linked-classification.ts";

const FILE = join(import.meta.dir, "..", "linked-data", "lcc", "lcc-class-q.linked-classification.json");

describe("the LCC Class Q linked graph", () => {
  const g = LinkedClassificationSchema.parse(JSON.parse(readFileSync(FILE, "utf-8")));
  test("validates and is well formed", () => {
    expect(linkedFindings(g)).toEqual([]);
    expect(g.concepts.every((c) => c.iri.startsWith("http://id.loc.gov/authorities/classification/"))).toBe(true);
  });
  test("every concept names the record it came from", () => {
    expect(g.concepts.every((c) => c.status === "withdrawn" || /^[0-9a-f]{64}$/.test(c.record.sha256))).toBe(true);
  });
  test("knot theory sits under Mathematics", () => {
    const labels = linkedPath(g, "QA612.2").map((c) => c.label);
    // LC's subclass ranges (QA1-QA939, QB1-QB991, ...) are the roots: id.loc.gov
    // gives them no broader record.
    expect(labels.slice(0, 3)).toEqual(["Mathematics", "Geometry", "Topology"]);
    expect(labels).toContain("Knot theory. Link theory");
  });
});

describe("linkedFindings", () => {
  const base = { types: [], status: "current" as const, record: { file: "r", sha256: "" } };
  const mk = (code: string, broader: string[]) => ({
    ...base, iri: `http://id.loc.gov/authorities/classification/${code}`, notation: code, label: code, broader,
  });
  const g = (concepts: ReturnType<typeof mk>[]) => ({ concepts } as unknown as Parameters<typeof linkedFindings>[0]);
  test("flags a dangling broader and a cycle", () => {
    expect(linkedFindings(g([mk("A", ["Z"])]))).toEqual([
      "http://id.loc.gov/authorities/classification/A: broader Z not in the graph",
    ]);
    expect(linkedFindings(g([mk("A", ["B"]), mk("B", ["A"])])).some((f) => f.includes("cycle"))).toBe(true);
  });
});
