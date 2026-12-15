import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pageNodeProblems } from "@litlfred/cat-harness-tools/scripts/thin-page.ts";
import { ingest, type IndexFile } from "./lean-kg-ingest.ts";
import { CONFIG_ID, citedResults, claimAnchor, declStem, inBoundary, rebaseSignature, routeToPath, writePages } from "./lean-kg-pages.ts";

const decl = (name: string, kind = "theorem", doc = `doc of ${name}`) => ({
  header: `<div class="decl_header"><span class="decl_kind">${kind}</span> <a href="./QOU/A.html#${name}">${name}</a> <a href="./Mathlib/Algebra/Field/Defs.html#Field">Field</a></div>`,
  info: { name, kind, doc, sourceLink: "https://github.com/o/r/blob/abc/folio/p/lean/QOU/A.lean#L1-L4", line: 1 },
});

/** A published viewer directory over a two-module fixture, one declaration formalizing a block and one citing a result. */
function viewer(): string {
  const root = mkdtempSync(join(tmpdir(), "lkgp-"));
  const docData = join(root, "doc-data");
  mkdirSync(docData);
  const write = (m: string, decls: unknown[]) =>
    writeFileSync(join(docData, `declaration-data-${m}.bmp`), JSON.stringify({ name: m, imports: ["Init", "QOU.B"], declarations: decls, instances: [] }));
  write("QOU.A", [decl("QOU.A.x"), decl("QOU.A.y", "def"), decl("QOU.A.smith", "class", "Smith's bound.\nCited result: arxiv-2401.01234v2#theorem:3.2")]);
  write("QOU.B", [decl("QOU.B.z")]);
  const content = join(root, "folio", "paper", "ch");
  mkdirSync(content, { recursive: true });
  writeFileSync(join(content, "blk.ts"), `export default { label: "prop:x", lean: { ref: "qou:QOU.A.x" } }`);
  const dest = join(root, "site", "lean");
  ingest({ docData, out: join(dest, "data"), modules: ["QOU"], contentRoot: join(root, "folio"), notBuilt: [{ name: "QOU.Broken", reason: "killed" }] });
  return dest;
}

describe("lean-kg-pages", () => {
  test("declStemKeepsSafeNamesAndEscapesTheRest", () => {
    expect(declStem("QOU.A.x_1'")).toBe("QOU.A.x_1'");
    expect(declStem("QOU.«term_⊗_»")).toBe("QOU.~ab~term_~2297~_~bb~");
    expect(declStem(".hidden")).toBe("~2e~hidden");
    expect(declStem("Q.𝔽")).toBe("Q.~1d53d~");
    const long = declStem(`QOU.${"a".repeat(300)}`);
    expect(long.length).toBeLessThanOrEqual(180);
    expect(long).toMatch(/~[0-9a-f]{8}$/);
  });

  test("declStemMatchesTheBrowserCopy", () => {
    const src = readFileSync(join(import.meta.dir, "lean-kg-viewer", "lean-decl.js"), "utf-8");
    const win: Record<string, unknown> = {};
    new Function("window", "document", src)(win, { readyState: "complete" });
    const js = (win.faLeanDecl as { declStem: (s: string) => string }).declStem;
    for (const n of ["QOU.A.x", "QOU.«term_⊗_»", ".x", "Q.𝔽", `QOU.${"β".repeat(120)}`, "a/b c#d?e"]) expect(js(n)).toBe(declStem(n));
  });

  test("citedResultsReadsTheDocCommentLine", () => {
    expect(citedResults("Smith (2024), Theorem 3.2.\nCited result: arxiv-2401.01234v2#theorem:3.2")).toEqual(["arxiv-2401.01234v2#theorem:3.2"]);
    expect(citedResults("Cited results: a-1#theorem:I, b.2#lemma:4.1 and c#prop:2.")).toEqual(["a-1#theorem:I", "b.2#lemma:4.1", "c#prop:2"]);
    expect(citedResults("no citation here")).toEqual([]);
    expect(claimAnchor("arxiv-hep-th-9408113v2#theorem:I")).toBe("real-arxiv-hep-th-9408113v2-theorem-I");
  });

  test("routeToPathTurnsOldRoutesIntoPages", () => {
    expect(routeToPath("#/m/QOU.A/QOU.A.x")).toBe("m/QOU.A/#QOU.A.x");
    expect(routeToPath("#/m/QOU.A")).toBe("m/QOU.A/");
    expect(routeToPath("../ugb/#/m/UGB.X/UGB.X.y")).toBe("../ugb/m/UGB.X/#UGB.X.y");
    expect(routeToPath("https://ext/Mathlib/X.html#y")).toBe("https://ext/Mathlib/X.html#y");
    expect(rebaseSignature(`<a href="#/m/QOU.A/QOU.A.x">x</a><a href="https://e/y">y</a>`, "../../")).toBe(`<a href="../../m/QOU.A/#QOU.A.x">x</a><a href="https://e/y">y</a>`);
  });

  test("writesThinPagesThatDeclareTheirNodes", () => {
    const dest = viewer();
    const r = writePages({ dest, paperBase: "../../", libraryBase: "../../cat-harness/library/qou/", ref: "abc123" });
    expect(r).toEqual({ modulePages: 3, declPages: 2, nodes: 2 });
    for (const p of ["index.html", "m/QOU.A/index.html", "m/QOU.B/index.html", "m/QOU.Broken/index.html", "d/QOU.A.x/index.html", "d/QOU.A.smith/index.html"]) {
      const html = readFileSync(join(dest, p), "utf-8");
      expect(html.length).toBeLessThan(6000);
      expect(pageNodeProblems(html)).toEqual([]);
      expect(html).toContain(`id="${CONFIG_ID}"`);
      expect(html).not.toContain("QOU.A.y</"); // no declaration content is written into a page
    }
    const mod = readFileSync(join(dest, "m/QOU.A/index.html"), "utf-8");
    expect(mod).toContain(`resource="../../data/m/QOU.A" typeof="lean:LeanModule"`);
    expect(mod).toContain(`<link rel="alternate" type="application/ld+json" href="../../data/m/QOU.A.jsonld">`);
    expect(mod).toContain(`<script src="../../kg-render.js"></script>`);
    expect(readFileSync(join(dest, "d/QOU.A.x/index.html"), "utf-8")).toContain(`resource="../../d/QOU.A.x/" typeof="lean:LeanDeclaration"`);
    expect(existsSync(join(dest, "d/QOU.A.y"))).toBe(false); // neither formalizes a block nor cites a result
  });

  test("theDeclarationNodeIsTheRenderedDeclaration", () => {
    const dest = viewer();
    writePages({ dest, paperBase: "../../", libraryBase: "../../cat-harness/library/qou/", ref: "abc123", axioms: { schema: "folio-lean-axioms/v1", axioms: { "QOU.A.x": ["propext", "Classical.choice"] } } });
    const x = JSON.parse(readFileSync(join(dest, "data/d/QOU.A.x.jsonld"), "utf-8"));
    expect(x["@type"]).toBe("LeanDeclaration");
    expect(x["@id"]).toBe("../../d/QOU.A.x/"); // its page: data/d/x.jsonld + ../../d/x/ = d/x/
    expect(x.module).toEqual({ "@id": "../m/QOU.A", name: "QOU.A", page: "../../m/QOU.A/" });
    expect(x.signature).toContain(`href="../../m/QOU.A/#QOU.A.x"`);
    expect(x.signature).toContain(`<span class="decl_kind">theorem</span>`);
    expect(x.build).toEqual({ status: "elaborated", ref: "abc123" });
    expect(x.axioms).toEqual(["propext", "Classical.choice"]);
    expect(x.formalizes).toEqual([{ "@id": "block:prop:x", label: "prop:x", md: "paper/ch/blk.md", via: "lean.ref", href: "../../../../paper/#prop:x" }]);
    expect(x.page).toBe("../../d/QOU.A.x/");
    const s = JSON.parse(readFileSync(join(dest, "data/d/QOU.A.smith.jsonld"), "utf-8"));
    expect(s.citesResult).toEqual([{ claim: "arxiv-2401.01234v2#theorem:3.2", href: "../../../../cat-harness/library/qou/arxiv-2401.01234v2/#real-arxiv-2401-01234v2-theorem-3-2" }]);
    expect(s.axioms).toBeUndefined();
    expect(JSON.parse(readFileSync(join(dest, "data/axioms.json"), "utf-8")).axioms["QOU.A.x"]).toEqual(["propext", "Classical.choice"]);
  });

  test("boundaryModulesFlagTheirDeclarations", () => {
    expect(inBoundary("QOU.Transcendental", ["QOU.Transcendental"])).toBe(true);
    expect(inBoundary("QOU.Transcendental.Periods.Li2", ["QOU.Transcendental"])).toBe(true);
    expect(inBoundary("QOU.TranscendentalX", ["QOU.Transcendental"])).toBe(false);
    expect(inBoundary("QOU.A", undefined)).toBe(false);
    const dest = viewer();
    writePages({ dest, boundaryModules: ["QOU.A"] });
    expect(JSON.parse(readFileSync(join(dest, "data/d/QOU.A.x.jsonld"), "utf-8")).boundary).toBe(true);
    const plain = viewer();
    writePages({ dest: plain });
    expect(JSON.parse(readFileSync(join(plain, "data/d/QOU.A.x.jsonld"), "utf-8")).boundary).toBeUndefined();
  });

  test("indexCountsPendingDeclarationsPerModule", () => {
    const dest = viewer();
    writePages({ dest, axioms: { schema: "folio-lean-axioms/v1", axioms: { "QOU.A.x": ["propext", "sorryAx"], "QOU.A.y": ["sorryAx"], "QOU.B.z": ["propext"] } } });
    const idx = JSON.parse(readFileSync(join(dest, "data/index.json"), "utf-8")) as { modules: Array<{ name: string; pending?: number }> };
    expect(idx.modules.map((m) => [m.name, m.pending])).toEqual([["QOU.A", 2], ["QOU.B", undefined]]);
    const none = viewer();
    writePages({ dest: none });
    expect((JSON.parse(readFileSync(join(none, "data/index.json"), "utf-8")) as { modules: Array<{ pending?: number }> }).modules.every((m) => m.pending === undefined)).toBe(true);
  });

  test("indexAndNamesCarryPagesAndStems", () => {
    const dest = viewer();
    writePages({ dest });
    const idx = JSON.parse(readFileSync(join(dest, "data/index.json"), "utf-8")) as IndexFile & { modules: Array<{ page?: string }>; pages?: unknown };
    expect(idx.modules.map((m) => m.page)).toEqual(["m/QOU.A/", "m/QOU.B/"]);
    expect(idx.pages).toEqual({ schema: "folio-lean-kg-pages/v1", declPages: "paper" });
    const names = JSON.parse(readFileSync(join(dest, "data/names.json"), "utf-8")) as unknown[][];
    expect(names.find((r) => r[0] === "QOU.A.x")).toEqual(["QOU.A.x", 0, 0, "QOU.A.x"]);
    expect(names.find((r) => r[0] === "QOU.A.y")).toEqual(["QOU.A.y", 0, 1]);
  });

  test("declPagesAllAndNone", () => {
    const all = viewer();
    expect(writePages({ dest: all, pages: "all" }).declPages).toBe(4);
    const none = viewer();
    expect(writePages({ dest: none, pages: "none" })).toEqual({ modulePages: 3, declPages: 0, nodes: 0 });
  });
});

describe("lean-axioms", () => {
  test("parseAxiomsReadsDependsAndNone", async () => {
    const { parseAxioms, leanIdent, axiomsSource } = await import("./lean-axioms.ts");
    const out = `'QOU.A.x' depends on axioms: [propext,\n Classical.choice,\n Quot.sound]\n'QOU.«term_⊗_»' does not depend on any axioms\n'QOU.A.bad' depends on axioms: [sorryAx]\n`;
    expect(parseAxioms(out)).toEqual({ "QOU.A.x": ["propext", "Classical.choice", "Quot.sound"], "QOU.term_⊗_": [], "QOU.A.bad": ["sorryAx"] });
    expect(leanIdent("QOU.term_⊗_")).toBe("QOU.«term_⊗_»");
    expect(leanIdent("QOU.A.x'")).toBe("QOU.A.x'");
    expect(axiomsSource([{ name: "QOU.A.x", module: "QOU.A" }, { name: "QOU.B.y", module: "QOU.B" }])).toBe("import QOU.A\nimport QOU.B\n\n#print axioms QOU.A.x\n#print axioms QOU.B.y\n");
  });
});
