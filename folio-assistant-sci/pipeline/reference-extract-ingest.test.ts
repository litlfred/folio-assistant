import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildExtractEntry, extractEntries, validateExtract, type Extract } from "./reference-extract-ingest";

const lib = join(import.meta.dir, "..", "library");
const base = (): Extract => ({
  $schema: "folio-reference-extract/v1",
  title: "t",
  use: "comparison-target",
  source: { publisher: "p", database: "d", edition: "e", citation: "c", primaryUrl: "u", obtainedFrom: "o", retrievedAt: "2026-12-11", transport: "web-page-read" },
  licence: { status: "unknown", searched: [] },
  rows: [{ slug: "a-b", quantity: "q", value: "1.50", uncertainty: null, unit: "cm-1", locator: "https://x" }],
});

describe("reference-extract-ingest", () => {
  test("a well-formed extract passes and keeps the printed digits", () => {
    const x = base();
    expect(validateExtract(x, "e-1")).toEqual([]);
    const v = JSON.parse(buildExtractEntry("e-1", x)["values.json"]!);
    expect(v["a-b"].value).toBe("1.50");
    expect(v["a-b"].uncertainty).toBeNull();
    expect(v["a-b"].use).toBe("comparison-target");
  });
  test("refuses floats, duplicate slugs, dotted entry names and missing locators", () => {
    const x = base();
    x.rows.push({ ...x.rows[0]!, value: "1,5", locator: "" });
    const bad = validateExtract(x, "asd-5.12").join("\n");
    expect(bad).toContain("duplicate slug");
    expect(bad).toContain("not a plain decimal");
    expect(bad).toContain("locator missing");
    expect(bad).toContain("no dots");
  });
  test("every committed extract entry is current", () => {
    for (const dir of extractEntries(lib)) {
      const x = JSON.parse(readFileSync(join(dir, "extract.json"), "utf-8"));
      const files = buildExtractEntry(dir.split("/").pop()!, x);
      for (const [f, t] of Object.entries(files)) expect(readFileSync(join(dir, f), "utf-8")).toBe(t);
    }
  });
});
