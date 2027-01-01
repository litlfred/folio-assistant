import { describe, expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { entryIngestionDepth } from "../../scripts/library-graph.ts";
import { HARNESS_ROOT } from "../../scripts/lib/roots.ts";
import { CONTENT_MODES, INGESTION_DEPTHS, depthLabel } from "./ingestion-depth.ts";

function depthOf(files: Record<string, unknown>): string {
  const dir = mkdtempSync(join(tmpdir(), "ingestion-depth-"));
  try {
    for (const [name, body] of Object.entries(files)) {
      const f = join(dir, name);
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, typeof body === "string" ? body : JSON.stringify(body));
    }
    return depthLabel(entryIngestionDepth(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const table = (headers: string[]) => ({ $schema: "folio-tabular-records/v1", format: "csv", sheets: [{ name: "", headers }] });

describe("ingestion depth", () => {
  it("a paper with its section text is deep and imported", () => {
    expect(depthOf({ "structure.json": {}, "sections/s1.md": "text" })).toBe("deep: imported");
  });
  it("a source only recorded is light", () => {
    expect(depthOf({ "referenced.json": {} })).toBe("light");
  });
  it("a recorded source with a result index is deep by reference", () => {
    expect(depthOf({ "referenced.json": {}, "candidates.json": { candidates: [{ kind: "theorem" }] } })).toBe("deep: by-reference");
  });
  it("a data set with only a provenance record is light", () => {
    expect(depthOf({ "tabular.jsonld": table([]) })).toBe("light");
  });
  it("a data set whose columns are named but whose cells stay in the file is deep by reference", () => {
    expect(depthOf({ "tabular.jsonld": table(["code", "display"]) })).toBe("deep: by-reference");
  });
  it("a data set with stored values is deep and imported", () => {
    expect(depthOf({ "tabular.jsonld": table(["quantity"]), "values.json": {} })).toBe("deep: imported");
  });
  it("a container's index alone is light", () => {
    expect(depthOf({ "contents.jsonld": {} })).toBe("light");
  });
  it("a recording is light until it has a transcript", () => {
    expect(depthOf({ "recording.json": {} })).toBe("light");
    expect(depthOf({ "recording.json": {}, "transcript/en.json": {} })).toBe("deep: imported");
  });
  it("an unreadable record never reads as deep", () => {
    expect(depthOf({ "tabular.jsonld": "{", "candidates.json": "{" })).toBe("light");
  });
  it("an entry no reader has run on is undetermined, not light", () => {
    expect(depthOf({ "manifest.jsonld": {} })).toBe("undetermined");
  });

  // The definitions live in cat-harness. A checkout pinned before they landed
  // has no list to compare with.
  const lists = [["ingestion-depth", INGESTION_DEPTHS], ["ingestion-content-mode", CONTENT_MODES]] as const;
  for (const [id, tokens] of lists) {
    const file = join(HARNESS_ROOT, "code-lists", `${id}.json`);
    it.skipIf(!existsSync(file))(`the ${id} tokens are the code list's`, () => {
      const list = JSON.parse(readFileSync(file, "utf-8")) as { codes: { code: string }[] };
      expect(list.codes.map((c) => c.code).sort()).toEqual([...tokens].sort());
    });
  }
});
