import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHUNK_SIZE, attachBlocks, readSigChunkText, writeSigChunk, collectContentBlocks, ingest, linkFor, parseLakeFailures, moduleOfDocPath, parseSiblings, rerouteSignature, rewriteHeader, sourcePath, splitFromKg, type IndexFile, collectFormalUses } from "./lean-kg-ingest.ts";
import { signatureStyles } from "./lean-kg-publish.ts";

const decl = (name: string, kind = "theorem") => ({
  header: `<div class="decl_header"><span class="decl_kind">${kind}</span> <a href="./QOU/A.html#${name}">${name}</a> <a href="./Mathlib/Algebra/Field/Defs.html#Field">Field</a></div>`,
  info: { name, kind, doc: `doc of ${name}`, sourceLink: "https://example/x.lean#L1", line: 1 },
});

function fixture(): { docData: string; content: string } {
  const root = mkdtempSync(join(tmpdir(), "lkg-"));
  const docData = join(root, "doc-data");
  mkdirSync(docData);
  const write = (m: string, decls: unknown[]) =>
    writeFileSync(join(docData, `declaration-data-${m}.bmp`), JSON.stringify({ name: m, imports: ["Init"], declarations: decls, instances: [] }));
  write("QOU.A", [decl("QOU.A.x"), decl("QOU.A.y", "def")]);
  write("QOU.Big", Array.from({ length: CHUNK_SIZE + 3 }, (_, i) => decl(`QOU.Big.d${i}`)));
  write("Mathlib.Algebra.Field.Defs", [decl("Field", "class")]);
  const content = join(root, "folio", "ch");
  mkdirSync(content, { recursive: true });
  writeFileSync(join(content, "blk.ts"), `export default { label: "prop:x", lean: { ref: "qou:QOU.A.x" } }`);
  return { docData, content: join(root, "folio") };
}

describe("lean-kg-ingest", () => {
  test("moduleOfDocPathMapsModuleFragment", () => {
    expect(moduleOfDocPath("./QOU/Mass/X.html#QOU.Mass.X.y")).toEqual({ module: "QOU.Mass.X", frag: "QOU.Mass.X.y" });
    expect(moduleOfDocPath("./foundational_types.html")).toBeUndefined();
  });

  test("rewriteHeaderRoutesLinks", () => {
    const h = rewriteHeader(decl("QOU.A.x").header, new Set(["qou"]), "https://ext/");
    expect(h).toContain(`href="#/m/QOU.A/QOU.A.x"`);
    expect(h).toContain(`href="https://ext/Mathlib/Algebra/Field/Defs.html#Field"`);
  });

  test("ingestPrunesChunksLinks", () => {
    const { docData, content } = fixture();
    const out = mkdtempSync(join(tmpdir(), "lkg-out-"));
    const r = ingest({ docData, out, modules: ["QOU"], contentRoot: content });
    expect(r.modules).toBe(2);
    expect(r.decls).toBe(2 + CHUNK_SIZE + 3);
    expect(r.formalized).toBe(1);
    const index = JSON.parse(readFileSync(join(out, "index.json"), "utf-8")) as IndexFile;
    expect(index.modules.map((m) => m.name)).toEqual(["QOU.A", "QOU.Big"]);
    expect(index.modules[1]!.chunks).toBe(2);
    expect(readdirSync(join(out, "m")).filter((f) => f.startsWith("QOU.Big.")).sort()).toEqual(["QOU.Big.0.sig.json.gz", "QOU.Big.1.sig.json.gz", "QOU.Big.jsonld"]);
    const shard = JSON.parse(readFileSync(join(out, "m", "QOU.A.jsonld"), "utf-8"));
    const x = shard["@graph"].find((n: { name?: string }) => n.name === "QOU.A.x");
    expect(x.formalizes).toEqual([{ "@id": "block:prop:x", label: "prop:x", md: "ch/blk.md", via: "lean.ref" }]);
  });

  test("overlayWritesOnlyChangedModules", () => {
    const { docData, content } = fixture();
    const base = mkdtempSync(join(tmpdir(), "lkg-base-"));
    ingest({ docData, out: base, modules: ["QOU"], contentRoot: content });
    const baseIndex = JSON.parse(readFileSync(join(base, "index.json"), "utf-8")) as IndexFile;
    writeFileSync(join(docData, "declaration-data-QOU.A.bmp"), JSON.stringify({ name: "QOU.A", imports: ["Init"], declarations: [decl("QOU.A.z")], instances: [] }));
    const out = mkdtempSync(join(tmpdir(), "lkg-ov-"));
    const r = ingest({ docData, out, modules: ["QOU"], contentRoot: content, base, baseIndex });
    expect(r.written).toBe(1);
    expect(r.unchanged).toBe(1);
    const ov = JSON.parse(readFileSync(join(out, "overlay.json"), "utf-8"));
    expect(ov.changed).toEqual(["QOU.A"]);
    expect(readdirSync(join(out, "m")).some((f) => f.startsWith("QOU.Big"))).toBe(false);
  });

  test("refusesNonDocGenDir", () => {
    expect(() => ingest({ docData: mkdtempSync(join(tmpdir(), "lkg-empty-")), out: mkdtempSync(join(tmpdir(), "x-")), modules: [] })).toThrow(/not a doc-gen4/);
  });
});

describe("lean-kg-ingest — one sub-KG per package (root bases, split)", () => {
  const fred = (name: string) => ({
    header: `<a href="./Fred2005/F.html#${name}">${name}</a> <a href="./QOU/A.html#QOU.A.x">x</a> <a href="./Mathlib/Algebra/Field/Defs.html#Field">Field</a>`,
    info: { name, kind: "theorem" },
  });

  test("parseSiblingsMapsEachRootToItsPackageBesideThisOne", () => {
    expect([...parseSiblings(["qou/QOU,qou/MassTheory", "ugb/UGB"])]).toEqual([["qou", "../qou/"], ["masstheory", "../qou/"], ["ugb", "../ugb/"]]);
    expect(() => parseSiblings(["QOU"])).toThrow(/<package>\/<Root>/);
    expect(() => parseSiblings(["../x/QOU"])).toThrow();
    expect(() => parseSiblings(["qou/QOU;rm"])).toThrow();
  });

  test("rewriteHeaderSendsSiblingRootToItsSubKgAndMathlibOutside", () => {
    const h = rewriteHeader(fred("Fred2005.F.t").header, new Set(["fred2005"]), "https://ext/", parseSiblings(["qou/QOU"]));
    expect(h).toContain(`href="#/m/Fred2005.F/Fred2005.F.t"`);
    expect(h).toContain(`href="../qou/#/m/QOU.A/QOU.A.x"`);
    expect(h).toContain(`href="https://ext/Mathlib/Algebra/Field/Defs.html#Field"`);
  });

  test("linkForWithoutSiblingFallsBackToExternalDocPath", () => {
    expect(linkFor("QOU.A", "QOU.A.x", new Set(["fred2005"]), "https://ext")).toBe("https://ext/QOU/A.html#QOU.A.x");
  });

  test("rerouteSignatureRewritesOnlyRoutesOutOfTheKeptRoots", () => {
    const html = `<a href="#/m/QOU.A/QOU.A.x">x</a><a href="#/m/UGB.B/UGB.B.y">y</a><a href="#/m/Other.C">c</a><a href="https://ext/Mathlib/X.html#z">z</a>`;
    const r = rerouteSignature(html, new Set(["qou"]), "https://ext/", parseSiblings(["ugb/UGB"]));
    expect(r).toContain(`href="#/m/QOU.A/QOU.A.x"`);
    expect(r).toContain(`href="../ugb/#/m/UGB.B/UGB.B.y"`);
    expect(r).toContain(`href="https://ext/Other/C.html"`);
    expect(r).toContain(`href="https://ext/Mathlib/X.html#z"`);
  });

  test("splitFromKgCutsOnePackageWithNoDocData", () => {
    const root = mkdtempSync(join(tmpdir(), "lkg-split-"));
    const docData = join(root, "doc-data");
    mkdirSync(docData);
    const write = (m: string, decls: unknown[]) =>
      writeFileSync(join(docData, `declaration-data-${m}.bmp`), JSON.stringify({ name: m, imports: ["QOU.A"], declarations: decls, instances: [] }));
    write("QOU.A", [decl("QOU.A.x"), decl("QOU.A.y", "def")]);
    write("Fred2005.F", [fred("Fred2005.F.t")]);
    const combined = join(root, "combined");
    ingest({ docData, out: combined, modules: ["QOU", "Fred2005"] });
    // The combined graph routes the Fred2005 → QOU link inside itself.
    expect(readSigChunkText(combined, "Fred2005.F", 0)).toContain(`#/m/QOU.A/QOU.A.x`);

    const out = join(root, "fred");
    const r = splitFromKg({ kg: combined, out, modules: ["Fred2005"], externalBase: "https://ext/", rootBases: parseSiblings(["qou/QOU"]) });
    expect(r).toMatchObject({ modules: 1, decls: 1, written: 1, overlay: false });
    const index = JSON.parse(readFileSync(join(out, "index.json"), "utf-8")) as IndexFile;
    expect(index.modules.map((m) => m.name)).toEqual(["Fred2005.F"]);
    expect(index.totals).toEqual({ modules: 1, decls: 1, formalized: 0 });
    expect(JSON.parse(readFileSync(join(out, "names.json"), "utf-8"))).toEqual([["Fred2005.F.t", 0, 0]]);
    const sig = readSigChunkText(out, "Fred2005.F", 0)!;
    expect(sig).toContain(`../qou/#/m/QOU.A/QOU.A.x`);
    expect(sig).toContain(`#/m/Fred2005.F/Fred2005.F.t`);
    expect(readdirSync(join(out, "m")).some((f) => f.startsWith("QOU."))).toBe(false);

    const qou = splitFromKg({ kg: combined, out: join(root, "qou"), modules: ["QOU"] });
    expect(qou).toMatchObject({ modules: 1, decls: 2 });
    expect(JSON.parse(readFileSync(join(root, "qou", "names.json"), "utf-8")).map((n: unknown[]) => n[1])).toEqual([0, 0]);
  });

  test("splitFromKgRefusesOverlayEmptySelectionAndNonKg", () => {
    const d = mkdtempSync(join(tmpdir(), "lkg-bad-"));
    expect(() => splitFromKg({ kg: d, out: join(d, "o"), modules: ["QOU"] })).toThrow(/no index.json/);
    writeFileSync(join(d, "index.json"), JSON.stringify({ schema: "folio-lean-kg/v1", chunkSize: 500, modules: [], kinds: [], totals: {} }));
    writeFileSync(join(d, "names.json"), "[]");
    expect(() => splitFromKg({ kg: d, out: join(d, "o"), modules: [] })).toThrow(/module roots/);
    writeFileSync(join(d, "overlay.json"), "{}");
    expect(() => splitFromKg({ kg: d, out: join(d, "o"), modules: ["QOU"] })).toThrow(/overlay/);
  });
});

describe("signatureStyles", () => {
  test("signatureStylesScopedDropsLayout", () => {
    const css = `* { box-sizing: border-box; }\nbody { margin: 0 }\nnav { position: fixed }\n:root { --x: 1 }\n.decl_header { color: red }\nmain .fn, .impl_arg { color: blue }\n@media (prefers-color-scheme: dark) { :root { --x: 2 } nav { left: 0 } }`;
    const out = signatureStyles(css);
    expect(out).toContain(":root{ --x: 1 }");
    expect(out).toContain(".lkg-sig .decl_header");
    expect(out).toContain(".lkg-sig .impl_arg");
    expect(out).not.toMatch(/(^|[},\n])\s*(body|nav|\*)\s*\{/);
    expect(out).toContain('@media (prefers-color-scheme: dark){:root:not([data-fa-scheme="light"]):not([data-theme="light"]){ --x: 2 }}');
  });
  test("signatureStylesFollowTheSiteScheme", () => {
    // doc-gen4's own [data-theme] palettes are kept and keyed on the site's
    // data-fa-scheme too; the OS palette yields to a site that chose light.
    const css = `:root { --x: 1 }\n@media (prefers-color-scheme: dark) { :root { --x: 2 } }\n[data-theme="light"] { --x: 1 }\n[data-theme="dark"] { --x: 2 }`;
    const out = signatureStyles(css);
    expect(out).toContain(':root[data-fa-scheme="light"],:root[data-theme="light"]{ --x: 1 }');
    expect(out).toContain(':root[data-fa-scheme="dark"],:root[data-theme="dark"]{ --x: 2 }');
    expect(out.indexOf("@media")).toBeLessThan(out.indexOf(':root[data-fa-scheme="dark"]'));
  });
});

describe("lean-kg-ingest-paper-links", () => {
  /** A content tree with a block that has a .lean sibling and a block that names QOU.A.x by lean.ref. */
  function tree(): string {
    const root = mkdtempSync(join(tmpdir(), "lkg-blocks-"));
    const ch = join(root, "folio", "paper", "ch");
    mkdirSync(ch, { recursive: true });
    writeFileSync(join(ch, "sib.ts"), `export default { label: "def:sib" }`);
    writeFileSync(join(ch, "sib.lean"), "theorem t : 1 = 1 := rfl");
    writeFileSync(join(ch, "lib.ts"), `export default { label: "prop:lib", lean: { ref: "qou:QOU.A.x" } }`);
    return join(root, "folio");
  }
  type Graph = Parameters<typeof attachBlocks>[0];
  const node = (name: string, src: string) => ({ "@type": "LeanDeclaration", name, sourceLink: `https://github.com/o/r/blob/abc/${src}#L1-L2` });

  test("sourcePathReadsTheRepositoryPath", () => {
    expect(sourcePath("https://github.com/o/r/blob/abc123/folio/p/c/x.lean#L3-L9")).toBe("folio/p/c/x.lean");
    expect(sourcePath("https://example/x.lean#L1")).toBeUndefined();
    expect(sourcePath(undefined)).toBeUndefined();
  });

  test("collectContentBlocksFindsRefsAndSiblings", () => {
    const b = collectContentBlocks(tree(), "folio/");
    expect(b.byRef.get("QOU.A.x")).toEqual([{ label: "prop:lib", md: "paper/ch/lib.md" }]);
    expect([...b.bySource]).toEqual([["folio/paper/ch/sib.lean", { label: "def:sib", md: "paper/ch/sib.md" }]]);
  });

  test("attachBlocksLinksSiblingAndRefAndMarksTheModule", () => {
    const blocks = collectContentBlocks(tree(), "folio/");
    const graph: Graph = [
      { "@type": "LeanModule", name: "Ch.Sib" },
      node("QOU.A.x", "folio/paper/ch/sib.lean"),
      { ...node("Ch.Sib.t", "folio/paper/ch/sib.lean"), formalizes: [{ "@id": "block:stale", label: "stale", md: "x.md", via: "lean.ref" }] },
    ];
    const r = attachBlocks(graph, blocks);
    expect(r.formalized).toBe(2);
    expect(r.block).toEqual({ label: "def:sib", md: "paper/ch/sib.md" });
    expect(graph[0].block).toEqual({ label: "def:sib", md: "paper/ch/sib.md" });
    expect(graph[1].formalizes?.map((e) => [e.label, e.via])).toEqual([["prop:lib", "lean.ref"], ["def:sib", "sibling"]]);
    expect(graph[2].formalizes?.map((e) => e.label)).toEqual(["def:sib"]);
  });

  test("collectFormalUsesListsTheBlocksWhoseLeanUsesADeclaration", () => {
    // Owner, 2026-12-15: "lean rendering should also show back references to where it is used in proof in paper(S)".
    const blocks = collectContentBlocks(tree(), "folio/");
    const deps = join(mkdtempSync(join(tmpdir(), "lkg-deps-")), "lean-atlas-deps.json");
    writeFileSync(deps, JSON.stringify({ $schema: "lean-atlas-deps/v1", source: "scan", decls: {
      // the sibling's theorem uses QOU.A.x in its proof, and Lib.y in its statement
      "Ch.Sib.t": { type_deps: ["Lib.y"], value_deps: ["QOU.A.x", "Lib.y"], lean_path: "folio/paper/ch/sib.lean", source: "scan" },
      // prop:lib formalizes QOU.A.x; it is not listed as using itself
      "QOU.A.x": { type_deps: [], value_deps: ["QOU.A.x", "Lib.z"], lean_path: "folio/elsewhere.lean", source: "elaborated" },
      // a declaration no block owns contributes nothing
      "Orphan.o": { type_deps: ["Lib.y"], value_deps: [], lean_path: "folio/none.lean" },
    } }));
    collectFormalUses(blocks, deps);
    expect(blocks.usedIn?.get("QOU.A.x")?.map((u) => [u.label, u.decl, u.how, u.source])).toEqual([["def:sib", "Ch.Sib.t", "value", "scan"]]);
    expect(blocks.usedIn?.get("Lib.y")?.map((u) => [u.label, u.how])).toEqual([["def:sib", "type"]]);
    expect(blocks.usedIn?.get("Lib.z")?.map((u) => [u.label, u.source])).toEqual([["prop:lib", "elaborated"]]);
    const graph: Graph = [{ "@type": "LeanModule", name: "Lib" }, node("Lib.y", "x/Lib.lean"), node("Lib.w", "x/Lib.lean")];
    attachBlocks(graph, blocks);
    expect(graph[1].usedIn?.map((u) => u.label)).toEqual(["def:sib"]);
    expect(graph[2].usedIn).toBeUndefined();
  });

  test("attachBlocksMarksTheModuleWhenTheBlockAlsoNamesItByLeanRef", () => {
    const root = mkdtempSync(join(tmpdir(), "lkg-both-"));
    const ch = join(root, "folio", "paper", "ch");
    mkdirSync(ch, { recursive: true });
    writeFileSync(join(ch, "b.ts"), `export default { label: "prop:b", lean: { ref: "qou:Ch.B.t" } }`);
    writeFileSync(join(ch, "b.lean"), "");
    const graph: Graph = [{ "@type": "LeanModule", name: "Ch.B" }, node("Ch.B.t", "folio/paper/ch/b.lean")];
    const r = attachBlocks(graph, collectContentBlocks(join(root, "folio"), "folio/"));
    expect(r.block).toEqual({ label: "prop:b", md: "paper/ch/b.md" });
    expect(graph[1].formalizes).toEqual([{ "@id": "block:prop:b", label: "prop:b", md: "paper/ch/b.md", via: "lean.ref" }]);
  });

  test("blockTitleRidesOnTheFormalizesEdge", () => {
    const root = mkdtempSync(join(tmpdir(), "lkg-title-"));
    const ch = join(root, "folio", "paper", "ch");
    mkdirSync(ch, { recursive: true });
    writeFileSync(join(ch, "t.ts"), `export default { label: "prop:t", title: "The \\"$A_2$\\" root system", lean: { ref: "qou:Ch.T.t" } }`);
    const blocks = collectContentBlocks(join(root, "folio"), "folio/");
    expect(blocks.byRef.get("Ch.T.t")).toEqual([{ label: "prop:t", md: "paper/ch/t.md", title: 'The "$A_2$" root system' }]);
    const graph: Graph = [{ "@type": "LeanModule", name: "Ch.T" }, node("Ch.T.t", "folio/paper/ch/other.lean")];
    attachBlocks(graph, blocks);
    expect(graph[1].formalizes).toEqual([{ "@id": "block:prop:t", label: "prop:t", md: "paper/ch/t.md", title: 'The "$A_2$" root system', via: "lean.ref" }]);
  });

  test("attachBlocksLeavesALibraryModuleUnmarked", () => {
    const graph: Graph = [{ "@type": "LeanModule", name: "QOU.A", block: { label: "old", md: "x.md" } }, node("QOU.A.x", "folio/paper/lean/QOU/A.lean"), node("QOU.A.y", "folio/paper/lean/QOU/A.lean")];
    const r = attachBlocks(graph, collectContentBlocks(tree(), "folio/"));
    expect(r).toEqual({ formalized: 1 });
    expect(graph[0].block).toBeUndefined();
    expect(graph[2].formalizes).toBeUndefined();
  });

  test("splitFromKgRelinksAStaleStoreAgainstCurrentContent", () => {
    const root = mkdtempSync(join(tmpdir(), "lkg-relink-"));
    const docData = join(root, "doc-data");
    mkdirSync(docData);
    const d = (name: string, src: string) => ({ header: name, info: { name, kind: "theorem", sourceLink: `https://github.com/o/r/blob/abc/${src}#L1-L2` } });
    writeFileSync(join(docData, "declaration-data-Ch.Sib.bmp"), JSON.stringify({ name: "Ch.Sib", imports: [], declarations: [d("Ch.Sib.t", "folio/paper/ch/sib.lean")] }));
    writeFileSync(join(docData, "declaration-data-Ch.Empty.bmp"), JSON.stringify({ name: "Ch.Empty", imports: ["Ch.Sib"], declarations: [] }));
    const combined = join(root, "kg");
    ingest({ docData, out: combined, modules: ["Ch"] });
    const out = join(root, "out");
    const r = splitFromKg({ kg: combined, out, modules: ["Ch"], blocks: collectContentBlocks(tree(), "folio/") });
    expect(r.formalized).toBe(1);
    const index = JSON.parse(readFileSync(join(out, "index.json"), "utf-8")) as IndexFile;
    expect(index.modules.find((m) => m.name === "Ch.Sib")?.block).toEqual({ label: "def:sib", md: "paper/ch/sib.md" });
    expect(index.modules.find((m) => m.name === "Ch.Empty")?.block).toBeUndefined();
    const shard = JSON.parse(readFileSync(join(out, "m", "Ch.Sib.jsonld"), "utf-8"));
    expect(shard["@graph"][1].formalizes[0]).toMatchObject({ label: "def:sib", via: "sibling" });
  });
});

describe("lean-kg-ingest-not-built", () => {
  const log = [
    "✔ [10/20] Built QOU.A:docs (2.1s)",
    "✖ [11/20] Building QOU.Broken (20s)",
    "info: QOU/Broken.lean:3:0: elaboration took 300ms",
    "error: QOU/Broken.lean:871:6: ring failed, ring expressions not equal",
    "error: Lean exited with code 1",
    "✖ [12/20] Building QOU.Huge:docs (1131s)",
    "error: Lean exited with code 137",
    "✖ [13/20] Building Mathlib.Odd (3s)",
    "error: Lean exited with code 2",
    "error: build failed",
  ].join("\n");

  test("parseLakeFailuresReadsErrorKilledAndFailed", () => {
    expect(parseLakeFailures(log)).toEqual([
      { name: "Mathlib.Odd", reason: "failed" },
      { name: "QOU.Broken", reason: "error", detail: "QOU/Broken.lean:871:6: ring failed, ring expressions not equal" },
      { name: "QOU.Huge", reason: "killed" },
    ]);
  });

  test("ingestRecordsKeptFailuresWithoutAShard", () => {
    const { docData } = fixture();
    const out = join(mkdtempSync(join(tmpdir(), "lkg-nb-")), "data");
    // QOU.A has a shard (a later run built it), Mathlib.Odd is outside the kept roots
    const nb = [...parseLakeFailures(log), { name: "QOU.A", reason: "failed" as const }];
    ingest({ docData, out, modules: ["QOU"], notBuilt: nb });
    const idx = JSON.parse(readFileSync(join(out, "index.json"), "utf-8")) as IndexFile;
    expect(idx.notBuilt?.map((n) => n.name)).toEqual(["QOU.Broken", "QOU.Huge"]);
  });

  test("splitFromKgCarriesTheStoresFailuresIntoEachPackage", () => {
    const { docData } = fixture();
    const root = mkdtempSync(join(tmpdir(), "lkg-nbs-"));
    const combined = join(root, "combined");
    ingest({ docData, out: combined, modules: [], notBuilt: [{ name: "QOU.Huge", reason: "killed" }, { name: "UGB.X", reason: "error", detail: "e" }] });
    splitFromKg({ kg: combined, out: join(root, "qou"), modules: ["QOU"] });
    const idx = JSON.parse(readFileSync(join(root, "qou", "index.json"), "utf-8")) as IndexFile;
    expect(idx.notBuilt).toEqual([{ name: "QOU.Huge", reason: "killed" }]);
  });
});

describe("sigChunk", () => {
  test("sigChunkGzipRoundTripReplacesPlain", () => {
    const dir = mkdtempSync(join(tmpdir(), "lkg-sig-"));
    mkdirSync(join(dir, "m"));
    const json = JSON.stringify(Array.from({ length: 200 }, (_, i) => `<span class="fn">x${i % 3}</span>`));
    // An older render's uncompressed chunk is read as is…
    writeFileSync(join(dir, "m", "M.0.sig.json"), json);
    expect(readSigChunkText(dir, "M", 0)).toBe(json);
    // …and writing the chunk stores it compressed and removes the plain copy.
    writeSigChunk(dir, "M", 0, json);
    expect(readdirSync(join(dir, "m"))).toEqual(["M.0.sig.json.gz"]);
    const gz = readFileSync(join(dir, "m", "M.0.sig.json.gz"));
    expect([gz[0], gz[1]]).toEqual([0x1f, 0x8b]);
    expect(gz.length).toBeLessThan(json.length / 10);
    expect(readSigChunkText(dir, "M", 0)).toBe(json);
    expect(readSigChunkText(dir, "M", 1)).toBeUndefined();
  });
});
