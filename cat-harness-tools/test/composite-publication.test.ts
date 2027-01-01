/**
 * Unit and integration tests for {@link CompositePublication}:
 * - Zod schemas & builders (`compositePublication`, `compositePublicationPartRef`, `compositePublicationRef`, `folio`)
 * - BIBO / FaBiO / DCTERMS JSON-LD 1.1 projection & `jsonld.expand` verification
 * - `generateCompositeJsonLd` discovery and `--check` gate
 * - `buildCompositePublication`, `generateCompositeMainTex`, and `generateCompositeStitchTex`
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import jsonld from "jsonld";
import {
  buildCompositePublication,
  generateCompositeMainTex,
  generateCompositeStitchTex,
} from "../pipeline/build-composite";
import { generateCompositeJsonLd } from "../pipeline/gen-composite-jsonld";
import {
  compositePublication,
  compositePublicationPartRef,
  compositePublicationRef,
  folio,
  paperRef,
} from "../schemas/builders";
import {
  BIBO_NS,
  COMPOSITE_KIND_TO_RDF_CLASS,
  compositePublicationToJsonLd,
  DCTERMS_NS,
  FABIO_NS,
  FOLIO_BASE,
} from "../schemas/kg/jsonld";
import type { CompositePublicationKind } from "../schemas/types";

const MINIMAL_PREAMBLE = [
  "\\documentclass[11pt,a4paper]{report}",
  "\\usepackage{hyperref}",
  "\\newif\\ifshowaffiliations",
  "\\newcommand{\\ccby}{CC-BY}",
  "\\newcommand{\\proofstatuslegend}{Legend}",
  "\\newcommand{\\blockannot}[4][drafted]{}",
  "\\newcommand{\\chapterannot}[2]{}",
  "\\newcommand{\\sectionannot}[1]{}",
  "\\newcommand{\\uses}[1]{}",
  "\\newcommand{\\defterm}[2]{#2}",
  "\\newcommand{\\refterm}[2]{#2}",
].join("\n");

describe("CompositePublication schemas and builders", () => {
  test("validatesBuildersAndFolioBackwardsCompat", () => {
    const legacyFolio = folio({
      title: "Standalone Papers",
      papers: [paperRef({ dir: "vol-foundations" })],
    });
    expect(legacyFolio.compilations).toBeUndefined();

    const modernFolio = folio({
      title: "Multi-Volume Suite",
      papers: [
        paperRef({ dir: "vol-foundations" }),
        paperRef({ dir: "vol-mechanics" }),
      ],
      compilations: [
        compositePublicationRef({
          id: "collected-treatise",
          kind: "multi-volume-book",
          pdfUrl: "/papers/collected-treatise.pdf",
        }),
      ],
    });
    expect(modernFolio.compilations?.length).toBe(1);

    const pub = compositePublication({
      id: "collected-treatise",
      kind: "multi-volume-book",
      title: "Collected Treatise",
      authors: ["A. Author"],
      parts: [
        compositePublicationPartRef({ dir: "vol-foundations", volumeNumber: 0 }),
        compositePublicationPartRef({ dir: "vol-mechanics", volumeNumber: 1 }),
      ],
    });
    expect(pub.parts.length).toBe(2);

    // Empty parts rejected
    expect(() =>
      compositePublication({
        id: "empty-book",
        kind: "edited-book",
        title: "Empty",
        authors: ["A. Author"],
        parts: [],
      }),
    ).toThrow();

    // Duplicate part.dir rejected
    expect(() =>
      compositePublication({
        id: "dup-book",
        kind: "proceedings",
        title: "Duplicate",
        authors: ["A. Author"],
        parts: [{ dir: "vol-a" }, { dir: "vol-a" }],
      }),
    ).toThrow(/duplicate part dir/);

    // Duplicate compilation id in folio rejected
    expect(() =>
      folio({
        title: "Dup Compilations",
        papers: [paperRef({ dir: "vol-a" })],
        compilations: [{ id: "same-id" }, { id: "same-id" }],
      }),
    ).toThrow(/duplicate compilation id/);
  });
});

describe("CompositePublication JSON-LD projection", () => {
  test("mapsAllFourKindsAndExpandsOrderedListWithInverseIsPartOf", async () => {
    const expectedClassByKind: Record<CompositePublicationKind, string> = {
      "multi-volume-book": `${BIBO_NS}MultiVolumeBook`,
      "edited-book": `${BIBO_NS}EditedBook`,
      proceedings: `${BIBO_NS}Proceedings`,
      anthology: `${FABIO_NS}Anthology`,
    };
    expect(Object.keys(COMPOSITE_KIND_TO_RDF_CLASS).length).toBe(4);

    for (const [kind, expectedIri] of Object.entries(expectedClassByKind) as [
      CompositePublicationKind,
      string,
    ][]) {
      const pub = compositePublication({
        id: `work-${kind}`,
        kind,
        title: `Title for ${kind}`,
        subtitle: "Complete Edition",
        authors: ["First Author", "Second Editor"],
        date: "2026-12-30",
        abstract: "Master abstract.",
        citationKey: "author2026",
        parts: [
          { dir: "vol-foundations", volumeNumber: 0, title: "Volume 0: Foundations" },
          { dir: "vol-mechanics", volumeNumber: 1, title: "Volume 1: Mechanics" },
          { dir: "vol-annexes", partLabel: "Annexes", title: "Annexes" },
        ],
      });

      const rawDoc = compositePublicationToJsonLd(pub);
      const expanded = await jsonld.expand(rawDoc as jsonld.JsonLdDocument);
      expect(expanded.length).toBe(1);
      const root = expanded[0] as Record<string, unknown>;

      expect(root["@id"]).toBe(`${FOLIO_BASE}compilations/work-${kind}`);
      expect(root["@type"]).toEqual([`${BIBO_NS}CollectedDocument`, expectedIri]);

      const hasPartProp = root[`${DCTERMS_NS}hasPart`] as Array<{
        "@list": Array<{ "@id": string }>;
      }>;
      expect(Array.isArray(hasPartProp)).toBe(true);
      expect(hasPartProp[0]?.["@list"].map((n) => n["@id"])).toEqual([
        `${FOLIO_BASE}papers/vol-foundations`,
        `${FOLIO_BASE}papers/vol-mechanics`,
        `${FOLIO_BASE}papers/vol-annexes`,
      ]);

      const included = root["@included"] as Array<Record<string, unknown>>;
      expect(included.length).toBe(3);
      expect(included[0]?.["@id"]).toBe(`${FOLIO_BASE}papers/vol-foundations`);
      expect(included[0]?.[`${DCTERMS_NS}isPartOf`]).toEqual([
        { "@id": `${FOLIO_BASE}compilations/work-${kind}` },
      ]);
      expect(included[0]?.[`${BIBO_NS}volume`]).toEqual([{ "@value": "0" }]);
    }
  });
});

describe("generateCompositeJsonLd pipeline", () => {
  test("writesAndChecksSiblingJsonLdAndRejectsMissingPart", async () => {
    const folioRoot = mkdtempSync(join(tmpdir(), "comp-jsonld-"));
    mkdirSync(join(folioRoot, "vol-a"), { recursive: true });
    mkdirSync(join(folioRoot, "vol-b"), { recursive: true });
    mkdirSync(join(folioRoot, "compilations"), { recursive: true });

    writeFileSync(
      join(folioRoot, "vol-a", "vol-a.ts"),
      'export default { title: "Volume A", authors: ["A"], chapters: [] };\n',
    );
    writeFileSync(
      join(folioRoot, "vol-b", "vol-b.ts"),
      'export default { title: "Volume B", authors: ["A"], chapters: [] };\n',
    );
    writeFileSync(
      join(folioRoot, "folio.ts"),
      [
        "export default {",
        '  title: "Test Folio",',
        '  papers: [{ dir: "vol-a" }, { dir: "vol-b" }],',
        '  compilations: [{ id: "all-vols" }],',
        "};",
      ].join("\n"),
    );
    const compManifest = join(folioRoot, "compilations", "all-vols.ts");
    writeFileSync(
      compManifest,
      [
        "export default {",
        '  id: "all-vols",',
        '  kind: "multi-volume-book",',
        '  title: "All Volumes",',
        '  authors: ["A. Author"],',
        '  parts: [{ dir: "vol-a", volumeNumber: 1 }, { dir: "vol-b", volumeNumber: 2 }],',
        "};",
      ].join("\n"),
    );

    // Before writing, --check reports stale/missing
    const preCheck = await generateCompositeJsonLd(folioRoot, { check: true });
    expect(preCheck.stale.length).toBe(1);

    // Write sibling
    const wrote = await generateCompositeJsonLd(folioRoot);
    expect(wrote.errors).toEqual([]);
    expect(wrote.written.length).toBe(1);
    const siblingJson = JSON.parse(
      readFileSync(join(folioRoot, "compilations", "all-vols.jsonld"), "utf-8"),
    ) as Record<string, unknown>;
    expect(siblingJson["@type"]).toEqual([
      "bibo:CollectedDocument",
      "bibo:MultiVolumeBook",
    ]);

    // After writing, --check passes
    const postCheck = await generateCompositeJsonLd(folioRoot, { check: true });
    expect(postCheck.errors).toEqual([]);
    expect(postCheck.stale).toEqual([]);
    expect(postCheck.unchanged.length).toBe(1);

    // Missing member paper is flagged as an error and no broken .jsonld is written
    const brokenRoot = mkdtempSync(join(tmpdir(), "comp-jsonld-broken-"));
    mkdirSync(join(brokenRoot, "compilations"), { recursive: true });
    const brokenManifest = join(brokenRoot, "compilations", "broken.ts");
    writeFileSync(
      brokenManifest,
      [
        "export default {",
        '  id: "broken",',
        '  kind: "anthology",',
        '  title: "Broken",',
        '  authors: ["A. Author"],',
        '  parts: [{ dir: "vol-missing" }],',
        "};",
      ].join("\n"),
    );
    const brokenRes = await generateCompositeJsonLd(brokenRoot, {
      manifests: [brokenManifest],
    });
    expect(brokenRes.written).toEqual([]);
    expect(brokenRes.errors.some((e) => e.includes("vol-missing"))).toBe(true);
  });
});

function writeThreeVolumeFixture(opts: { conflictMacro?: boolean; overrideMacro?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), "comp-build-"));
  const folioRoot = join(root, "folio");
  const preamblePath = join(root, "preamble.tex");
  writeFileSync(preamblePath, MINIMAL_PREAMBLE);

  // Volume 0: vol-foundations (has chapter `introduction` defining rem:base-axiom)
  mkdirSync(join(folioRoot, "vol-foundations", "introduction"), { recursive: true });
  writeFileSync(
    join(folioRoot, "vol-foundations", "vol-foundations.ts"),
    [
      "export default {",
      '  title: "Foundations",',
      '  authors: ["A. Author"],',
      '  macros: { sharedop: { tex: "\\\\mathcal{S}" } },',
      '  chapters: [{ dir: "introduction" }],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-foundations", "introduction", "introduction.ts"),
    [
      "export default {",
      "  number: 1,",
      '  title: "Foundational Principles",',
      '  label: "chap:foundations-intro",',
      '  sections: [{ title: "Axioms", label: "sec:axioms", blocks: ["base-axiom"] }],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-foundations", "introduction", "base-axiom.ts"),
    'export default { kind: "prose", label: "prose:base-axiom" };\n',
  );
  writeFileSync(
    join(folioRoot, "vol-foundations", "introduction", "base-axiom.md"),
    "The base construction uses $\\sharedop$.\n",
  );

  // Volume 1: vol-mechanics (ALSO has chapter `introduction`! Cites vol-foundations + vol-annexes + external-paper)
  mkdirSync(join(folioRoot, "vol-mechanics", "introduction"), { recursive: true });
  const mechMacro = opts.conflictMacro ? "\\\\mathfrak{S}" : "\\\\mathcal{S}";
  writeFileSync(
    join(folioRoot, "vol-mechanics", "vol-mechanics.ts"),
    [
      "export default {",
      '  title: "Mechanics",',
      '  authors: ["A. Author"],',
      `  macros: { sharedop: { tex: "${mechMacro}" }, mechop: { tex: "\\\\mathrm{M}" } },`,
      '  chapters: [{ dir: "introduction" }],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-mechanics", "introduction", "introduction.ts"),
    [
      "export default {",
      "  number: 2,",
      '  title: "Mechanical Dynamics",',
      '  label: "chap:mechanics-intro",',
      '  sections: [{ title: "Flow", label: "sec:flow", blocks: ["flow-note"] }],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-mechanics", "introduction", "flow-note.ts"),
    [
      "export default {",
      '  kind: "example",',
      '  label: "ex:flow-note",',
      '  uses: ["vol-foundations:prose:base-axiom", "external-paper:prose:ext"],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-mechanics", "introduction", "flow-note.md"),
    [
      "By [Base Axiom](#vol-foundations:prose:base-axiom) and :refterm[braid trace]{#vol-annexes:braid-trace},",
      "compare [External Paper](#external-paper:prose:ext).",
    ].join("\n"),
  );

  // Volume 2: vol-annexes (has `tabLabel: "A"` chapter + glossary remark defining `braid-trace`)
  mkdirSync(join(folioRoot, "vol-annexes", "appendix-glossary"), { recursive: true });
  writeFileSync(
    join(folioRoot, "vol-annexes", "vol-annexes.ts"),
    [
      "export default {",
      '  title: "Annexes",',
      '  authors: ["A. Author"],',
      '  chapters: [{ dir: "appendix-glossary" }],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-annexes", "appendix-glossary", "appendix-glossary.ts"),
    [
      "export default {",
      '  tabLabel: "A",',
      '  title: "Reference Glossary",',
      '  label: "app:glossary",',
      '  sections: [{ title: "Terms", label: "sec:terms", blocks: ["term-braid-trace"] }],',
      "};",
    ].join("\n"),
  );
  writeFileSync(
    join(folioRoot, "vol-annexes", "appendix-glossary", "term-braid-trace.ts"),
    'export default { kind: "remark", label: "rem:term-braid-trace", defines: ["braid-trace"] };\n',
  );
  writeFileSync(
    join(folioRoot, "vol-annexes", "appendix-glossary", "term-braid-trace.md"),
    "A :defterm[braid trace]{#braid-trace} is a Markov trace on a braid group.\n",
  );

  mkdirSync(join(folioRoot, "compilations"), { recursive: true });
  const manifestPath = join(folioRoot, "compilations", "complete-work.ts");
  const overrideBlock = opts.overrideMacro
    ? '  macros: { sharedop: { tex: "\\\\mathcal{S}_{\\\\mathrm{uni}}" } },'
    : "";
  writeFileSync(
    manifestPath,
    [
      "export default {",
      '  id: "complete-work",',
      '  kind: "multi-volume-book",',
      '  title: "Complete Mathematical Work",',
      '  subtitle: "Volumes 0--1 and Annexes",',
      '  authors: ["A. Author"],',
      '  abstract: "Unified multi-volume abstract.",',
      overrideBlock,
      "  parts: [",
      '    { dir: "vol-foundations", volumeNumber: 0, title: "Foundations" },',
      '    { dir: "vol-mechanics", volumeNumber: 1, title: "Mechanics" },',
      '    { dir: "vol-annexes", partLabel: "Annexes", title: "Annexes" },',
      "  ],",
      "};",
    ].join("\n"),
  );

  return { root, folioRoot, preamblePath, manifestPath };
}

describe("buildCompositePublication LaTeX assembly", () => {
  test("assemblesUnifiedMultiVolumeTexAndResolvesCrossVolumeRefs", async () => {
    const { folioRoot, preamblePath, manifestPath } = writeThreeVolumeFixture();
    // Formal mode includes ex:flow-note unconditionally; let's also verify compact mode
    // retains rem:term-braid-trace in vol-annexes because vol-mechanics refterms it!
    const compactBuild = await buildCompositePublication(manifestPath, {
      folioRoot,
      printMode: "compact",
    });
    expect(compactBuild.astValid).toBe(true);
    expect(compactBuild.issues.filter((i) => i.level === "error")).toEqual([]);

    // Collision-free chapter slugs despite two `introduction` chapters
    expect([...compactBuild.chapterSlugs.values()]).toEqual([
      "vol-foundations--introduction",
      "vol-mechanics--introduction",
      "vol-annexes--appendix-glossary",
    ]);

    // Compact mode retained rem:term-braid-trace in vol-annexes via cross-volume :refterm!
    const annexLatex = compactBuild.chapters.get(2)!;
    expect(annexLatex).toContain("\\defterm{braid-trace}{braid trace}");

    // Formal mode checks full body rendering of ex:flow-note in vol-mechanics
    const formalBuild = await buildCompositePublication(manifestPath, {
      folioRoot,
      printMode: "formal",
    });
    const mechLatex = formalBuild.chapters.get(1)!;
    // Intra-compilation cross-volume link -> internal \hyperref!
    expect(mechLatex).toContain("\\hyperref[prose:base-axiom]{Base Axiom}");
    // Intra-compilation cross-volume refterm -> internal \refterm!
    expect(mechLatex).toContain("\\refterm{braid-trace}{braid trace}");
    // Intra-compilation uses[] normalized, external uses[] preserved
    expect(mechLatex).toContain("\\uses{prose:base-axiom, external-paper:prose:ext}");
    // External paper link stays plain text (NOT \hyperref)
    expect(mechLatex).toContain("compare External Paper.");
    expect(mechLatex).not.toContain("external-paper:prose:ext]{External Paper}");

    const mainTex = generateCompositeMainTex(formalBuild.publication, formalBuild, {
      preamblePath,
      chaptersDir: "chapters/",
      folioRoot,
    });
    // Shared macro `\sharedop` emitted exactly once
    expect(mainTex.match(/\\newcommand\{\\sharedop\}/g)?.length).toBe(1);
    expect(mainTex).toContain("\\newcommand{\\mechop}{\\mathrm{M}}");
    // Volume dividers + all 3 chapters (including tabLabel "A" annex!) included inline
    expect(mainTex).toContain("\\volumepart{Volume 0}{Foundations}");
    expect(mainTex).toContain("\\volumepart{Volume 1}{Mechanics}");
    expect(mainTex).toContain("\\volumepart{}{Annexes}");
    expect(mainTex).toContain("\\input{chapters/vol-foundations--introduction}");
    expect(mainTex).toContain("\\input{chapters/vol-mechanics--introduction}");
    expect(mainTex).toContain("\\input{chapters/vol-annexes--appendix-glossary}");
    expect(mainTex).toContain("\\bibliography{references}");
  });

  test("flagsConflictingMemberMacrosUnlessOverriddenAndSupportsStitchAndPerVolumeBib", async () => {
    const conflictFixture = writeThreeVolumeFixture({ conflictMacro: true });
    const conflictBuild = await buildCompositePublication(conflictFixture.manifestPath, {
      folioRoot: conflictFixture.folioRoot,
    });
    expect(
      conflictBuild.issues.some(
        (i) => i.level === "error" && i.message.includes('Conflicting LaTeX macro "\\sharedop"'),
      ),
    ).toBe(true);

    const resolvedFixture = writeThreeVolumeFixture({
      conflictMacro: true,
      overrideMacro: true,
    });
    const resolvedBuild = await buildCompositePublication(resolvedFixture.manifestPath, {
      folioRoot: resolvedFixture.folioRoot,
    });
    expect(resolvedBuild.issues.filter((i) => i.level === "error")).toEqual([]);

    const perVolTex = generateCompositeMainTex(
      resolvedBuild.publication,
      resolvedBuild,
      {
        preamblePath: resolvedFixture.preamblePath,
        chaptersDir: "chapters/",
        bibliographyMode: "per-volume",
      },
    );
    expect(perVolTex).toContain("\\usepackage[sectionbib]{bibunits}");
    expect(perVolTex).toContain("\\begin{bibunit}");
    expect(perVolTex).toContain("\\putbib");

    const stitchTex = generateCompositeStitchTex(
      {
        ...resolvedBuild.publication,
        title: "Work & Co \\_ Edition",
        emails: ["a_b#1@example.org"],
      },
      {
        preamblePath: resolvedFixture.preamblePath,
        partPdfsDir: "pdfs",
      },
    );
    expect(stitchTex).toContain("\\usepackage{pdfpages}");
    expect(stitchTex).toContain("Work \\& Co \\textbackslash{}\\_ Edition");
    expect(stitchTex).toContain("\\href{mailto:a_b\\#1@example.org}{\\texttt{a\\_b\\#1@example.org}}");
    expect(stitchTex).toContain("\\includepdf[pages=-]{pdfs/vol-foundations.pdf}");
    expect(stitchTex).toContain("\\includepdf[pages=-]{pdfs/vol-mechanics.pdf}");
    expect(stitchTex).toContain("\\includepdf[pages=-]{pdfs/vol-annexes.pdf}");
  });
});
