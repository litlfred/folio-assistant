import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ingest } from "./lean-kg-ingest.ts";
import { writePages } from "./lean-kg-pages.ts";
import { buildLeanApiUmlModel, filterModelForPaper, renderLeanApiDot, renderLeanApiMermaid, writeLeanApiUml } from "./lean-api-uml.ts";

const decl = (name: string, kind = "theorem", doc = `doc of ${name}`) => ({
  header: `<div class="decl_header"><span class="decl_kind">${kind}</span> <a href="./QOU/A.html#${name}">${name}</a></div>`,
  info: { name, kind, doc, sourceLink: "https://github.com/o/r/blob/abc/folio/p/lean/QOU/A.lean#L1-L4", line: 1 },
});

function fixtureDest(): string {
  const root = mkdtempSync(join(tmpdir(), "lapi-uml-"));
  const docData = join(root, "doc-data");
  mkdirSync(docData);
  const write = (m: string, imports: string[], decls: unknown[]) =>
    writeFileSync(join(docData, `declaration-data-${m}.bmp`), JSON.stringify({ name: m, imports, declarations: decls, instances: [] }));
  write("QOU.Core.A", ["Init", "QOU.Core.B"], [
    decl("QOU.Core.A.main_thm"),
    decl("QOU.Core.A.helper_def", "def"),
    decl("QOU.Core.A.smith", "class", "Smith bound.\nCited result: arxiv-2401.01234v2#theorem:3.2"),
  ]);
  write("QOU.Core.B", ["Init"], [decl("QOU.Core.B.base_lemma")]);
  write("QOU.Other.C", ["Init"], [decl("QOU.Other.C.extra_thm")]);

  const chA = join(root, "folio", "paper-alpha", "ch1");
  const chB = join(root, "folio", "paper-beta", "ch1");
  mkdirSync(chA, { recursive: true });
  mkdirSync(chB, { recursive: true });
  writeFileSync(join(chA, "blk.ts"), `export default { label: "thm:main", lean: { ref: "qou:QOU.Core.A.main_thm" } }`);
  writeFileSync(join(chB, "blk.ts"), `export default { label: "thm:extra", lean: { ref: "qou:QOU.Other.C.extra_thm" } }`);

  const dest = join(root, "site", "lean");
  ingest({ docData, out: join(dest, "data"), modules: ["QOU"], contentRoot: join(root, "folio") });
  return dest;
}

describe("lean-api-uml", () => {
  test("buildsPackageApiModelWithModulesEdgesAndPapers", () => {
    const dest = fixtureDest();
    const model = buildLeanApiUmlModel(join(dest, "data"));
    expect(model.modules.map((m) => m.name)).toEqual(["QOU.Core.A", "QOU.Core.B", "QOU.Other.C"]);
    expect(model.edges).toEqual([{ from: "QOU.Core.A", to: "QOU.Core.B" }]);
    expect(model.papers).toEqual(["paper-alpha", "paper-beta"]);
    const modA = model.modules.find((m) => m.name === "QOU.Core.A")!;
    expect(modA.kindCounts).toEqual({ theorem: 1, def: 1, class: 1 });
    expect(modA.topDecls[0]?.shortName).toBe("main_thm");
    expect(modA.topDecls[0]?.formalized).toBe(true);
  });

  test("filtersModelForSinglePaperIncludingDirectImports", () => {
    const dest = fixtureDest();
    const model = buildLeanApiUmlModel(join(dest, "data"));
    const alpha = filterModelForPaper(model, "paper-alpha");
    expect(alpha.modules.map((m) => m.name)).toEqual(["QOU.Core.A", "QOU.Core.B"]);
    expect(alpha.edges).toEqual([{ from: "QOU.Core.A", to: "QOU.Core.B" }]);
    const beta = filterModelForPaper(model, "paper-beta");
    expect(beta.modules.map((m) => m.name)).toEqual(["QOU.Other.C"]);
    expect(beta.edges).toEqual([]);
  });

  test("rendersMermaidAndDotWithModuleLinksAndImports", () => {
    const dest = fixtureDest();
    const model = buildLeanApiUmlModel(join(dest, "data"));
    const mmd = renderLeanApiMermaid(model, { title: "QOU API" });
    expect(mmd).toContain("classDiagram");
    expect(mmd).toContain('class M_QOU_Core_A["QOU.Core.A"]');
    expect(mmd).toContain("M_QOU_Core_A --> M_QOU_Core_B : imports");
    expect(mmd).toContain('click M_QOU_Core_A href "../m/QOU.Core.A/"');
    const dot = renderLeanApiDot(model, { title: "QOU API" });
    expect(dot).toContain("digraph LeanApiUml");
    expect(dot).toContain('"QOU.Core.A" -> "QOU.Core.B"');
    expect(dot).toContain('URL="../m/QOU.Core.A/"');
  });

  test("writePagesEmitsPackageAndPerPaperUmlAndIndexesIt", () => {
    const dest = fixtureDest();
    writePages({ dest, paperBase: "../../" });
    for (const rel of [
      "uml/api.mmd",
      "uml/api.dot",
      "uml/index.html",
      "uml/papers/paper-alpha.mmd",
      "uml/papers/paper-alpha.dot",
      "uml/papers/paper-beta.mmd",
      "uml/papers/paper-beta.dot",
    ]) {
      expect(existsSync(join(dest, rel))).toBe(true);
    }
    const idx = JSON.parse(readFileSync(join(dest, "data", "index.json"), "utf-8")) as {
      uml?: { schema: string; mermaid: string; dot: string; page: string; papers: Array<{ paper: string; mermaid: string; dot: string }> };
    };
    expect(idx.uml?.schema).toBe("folio-lean-api-uml/v1");
    expect(idx.uml?.mermaid).toBe("uml/api.mmd");
    expect(idx.uml?.dot).toBe("uml/api.dot");
    expect(idx.uml?.page).toBe("uml/");
    expect(idx.uml?.papers.map((p) => p.paper)).toEqual(["paper-alpha", "paper-beta"]);
    const html = readFileSync(join(dest, "uml", "index.html"), "utf-8");
    expect(html).toContain("api.mmd");
    expect(html).toContain("paper-alpha.mmd");
  });

  test("writeLeanApiUmlWorksStandaloneOnDataDir", () => {
    const dest = fixtureDest();
    const r = writeLeanApiUml(dest);
    expect(r.modules).toBe(3);
    expect(r.edges).toBe(1);
    expect(r.papers.length).toBe(2);
  });
});
