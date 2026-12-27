import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";

import {
  readGuideFrontMatter,
  renderGuideForwardHtml,
  runCli,
  stageOwnDocsSite,
  stageOwnDocsSource,
  wireBpmnTaskPanelsInHtml,
} from "./stage-own-docs.ts";
import {
  ChapterSchema,
  CONSTRAINT_RULES,
  ExampleSchema,
  PaperSchema,
  ProseSchema,
  SectionSchema,
} from "@litlfred/cat-harness-tools/schemas/constraints.ts";
import { __resetFormalRefResolverForTests } from "@litlfred/cat-harness-tools/schemas/formal-ref.ts";
import { configureLeanPackages } from "../pipeline/lean-formal-ref.ts";
import * as mathpaper from "../schemas/mathpaper-vocabulary.ts";

const TMP = mkdtempSync(join(tmpdir(), "stage-own-docs-"));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

function put(base: string, rel: string, body: string): string {
  const p = join(base, ...rel.split("/"));
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, body);
  return p;
}

describe("stageOwnDocsSource stages reader-facing docs into site-source", () => {
  test("copiesGuidesAndAssetsExcludesSourceAndMeta", () => {
    const inst = join(TMP, "inst-a");
    const siteSource = join(TMP, "site-source-a");
    put(inst, "folio-assistant-sci.json", JSON.stringify({ name: "folio-assistant-sci" }));
    put(inst, "docs/index.md", "# Landing\n");
    put(inst, "docs/docs.json", "{}\n");
    put(inst, "docs/README.md", "# Generated README\n");
    put(inst, "docs/_data/foo.json", "{}\n");
    put(inst, "docs/source/guides-writing-a-paper/overview.md", "Source block\n");
    put(inst, "docs/site/guides/writing-a-paper.jsonld", "{}\n");
    put(inst, "docs/wireframes/editor-checkers/as-is.html", "<html/>\n");
    put(
      inst,
      "docs/guides/writing-a-paper.md",
      "---\ntitle: Writing a paper with folio-assistant\nparent: Authoring guides\nnav_order: 1\n---\n# Tutorial\n",
    );
    put(
      inst,
      "docs/guides/publishing-to-github-pages.md",
      "---\ntitle: \"Publishing your paper to GitHub Pages\"\nparent: Authoring guides\nnav_order: 2\n---\n# Publishing\n",
    );
    put(inst, "docs/assets/img/tutorial/01-github-repo-setup.png", "PNG-BYTES");

    const res = stageOwnDocsSource(siteSource, inst);
    expect(res.instance).toBe("folio-assistant-sci");
    expect(res.copied).toEqual([
      "folio-assistant-sci/assets/img/tutorial/01-github-repo-setup.png",
      "folio-assistant-sci/guides/publishing-to-github-pages.md",
      "folio-assistant-sci/guides/writing-a-paper.md",
    ]);
    expect(res.guidesIndexWritten).toBe(true);

    expect(existsSync(join(siteSource, "folio-assistant-sci/guides/writing-a-paper.md"))).toBe(true);
    expect(existsSync(join(siteSource, "folio-assistant-sci/assets/img/tutorial/01-github-repo-setup.png"))).toBe(true);
    expect(existsSync(join(siteSource, "folio-assistant-sci/index.md"))).toBe(false);
    expect(existsSync(join(siteSource, "folio-assistant-sci/docs.json"))).toBe(false);
    expect(existsSync(join(siteSource, "folio-assistant-sci/source"))).toBe(false);
    expect(existsSync(join(siteSource, "folio-assistant-sci/site"))).toBe(false);
    expect(existsSync(join(siteSource, "folio-assistant-sci/wireframes"))).toBe(false);
    expect(existsSync(join(siteSource, "folio-assistant-sci/_data"))).toBe(false);

    const guidesIndex = readFileSync(join(siteSource, "folio-assistant-sci/guides/index.md"), "utf-8");
    expect(guidesIndex).toContain("title: Authoring guides");
    expect(guidesIndex).toContain("has_children: true");
    expect(guidesIndex).toContain("- [Writing a paper with folio-assistant](writing-a-paper.html)");
    expect(guidesIndex).toContain("- [Publishing your paper to GitHub Pages](publishing-to-github-pages.html)");
  });

  test("parsesGuideFrontMatterWithFallback", () => {
    expect(readGuideFrontMatter("---\ntitle: 'Hello World'\nnav_order: 3\n---\nBody", "fallback")).toEqual({
      title: "Hello World",
      navOrder: 3,
    });
    expect(readGuideFrontMatter("No front matter", "my-slug")).toEqual({
      title: "my-slug",
      navOrder: 999,
    });
  });
});

describe("stageOwnDocsSite writes guide forwarding pages and release-IRI library files", () => {
  test("writesForwardsWithoutOverwritingExistingPages", () => {
    const inst = join(TMP, "inst-b");
    const builtSite = join(TMP, "built-site-b");
    put(inst, "folio-assistant-sci.json", JSON.stringify({ name: "folio-assistant-sci" }));
    put(inst, "library/milnorlink/manifest.jsonld", '{"@id":"library/milnorlink"}\n');
    put(inst, "library/milnorlink/sections/page-195.md", "# References\n");

    put(builtSite, "folio-assistant-sci/guides/writing-a-paper.html", "<html>Canonical tutorial</html>\n");
    put(builtSite, "folio-assistant-sci/guides/publishing-to-github-pages.html", "<html>Canonical publishing</html>\n");
    put(builtSite, "folio-assistant-sci/guides/nested/deep.html", "<html>Nested guide</html>\n");
    put(builtSite, "guides/existing.html", "<html>Keep me</html>\n");
    put(builtSite, "folio-assistant-sci/guides/existing.html", "<html>Canonical existing</html>\n");

    const res = stageOwnDocsSite(builtSite, inst);
    expect(res.forwardsWritten).toEqual([
      "guides/nested/deep.html",
      "guides/publishing-to-github-pages.html",
      "guides/writing-a-paper.html",
    ]);
    expect(res.forwardsSkipped).toEqual(["guides/existing.html"]);

    const fwd = readFileSync(join(builtSite, "guides/writing-a-paper.html"), "utf-8");
    expect(fwd).toContain('<meta http-equiv="refresh" content="0; url=../folio-assistant-sci/guides/writing-a-paper.html">');
    expect(fwd).toContain('<link rel="canonical" href="../folio-assistant-sci/guides/writing-a-paper.html">');
    expect(fwd).toContain('<a href="../folio-assistant-sci/guides/writing-a-paper.html">');

    const nestedFwd = readFileSync(join(builtSite, "guides/nested/deep.html"), "utf-8");
    expect(nestedFwd).toContain("url=../../folio-assistant-sci/guides/nested/deep.html");

    expect(readFileSync(join(builtSite, "guides/existing.html"), "utf-8")).toBe("<html>Keep me</html>\n");
    expect(existsSync(join(builtSite, "v0/library/milnorlink/manifest.jsonld"))).toBe(true);
    expect(existsSync(join(builtSite, "v0/library/milnorlink/index.html"))).toBe(true);
    expect(existsSync(join(builtSite, "v0/folio-assistant-sci/library/milnorlink/sections/page-195.md"))).toBe(true);
  });

  test("cliValidatesArgumentsAndRunsBothModes", () => {
    const inst = join(TMP, "inst-cli");
    const srcOut = join(TMP, "cli-src");
    const siteOut = join(TMP, "cli-site");
    put(inst, "folio-assistant-sci.json", JSON.stringify({ name: "folio-assistant-sci" }));
    put(inst, "docs/guides/writing-a-paper.md", "---\ntitle: Guide\n---\nHi\n");
    mkdirSync(siteOut, { recursive: true });
    put(siteOut, "folio-assistant-sci/guides/writing-a-paper.html", "<html/>\n");

    expect(runCli([], inst)).toBe(2);
    expect(runCli(["--source", srcOut, "--site", siteOut], inst)).toBe(2);
    expect(runCli(["--unknown"], inst)).toBe(2);
    expect(runCli(["--source", srcOut, "--root", inst])).toBe(0);
    expect(runCli(["--site", siteOut, "--root", inst])).toBe(0);
    expect(renderGuideForwardHtml('../folio-assistant-sci/guides/a"b.html')).toContain("&quot;");
  });
});

const FORBIDDEN_TUTORIAL_HANDLE_RE =
  /(?:^|\/\/|[^A-Za-z0-9-])(?:alice|bob|student)\.github\.io\b|github\.com\/(?:alice|bob|student)(?:\/|$)/gi;

function findForbiddenTutorialHandles(text: string): string[] {
  return Array.from(text.matchAll(FORBIDDEN_TUTORIAL_HANDLE_RE), (m) => m[0]);
}

function walkFilesWithExts(dir: string, exts: ReadonlySet<string>, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFilesWithExts(full, exts, out);
    } else if (entry.isFile() && exts.has(extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

describe("tutorial handle and broken-link refusal guards", () => {
  test("enforcesLinksRefuseAndFictionalTutorialHandles", () => {
    const repoRoot = join(import.meta.dir, "..");
    const indexConfig = JSON.parse(readFileSync(join(repoRoot, "index.config.json"), "utf-8")) as {
      layers?: Array<{ name?: string; site?: { build?: { links?: string } } }>;
    };
    const sciLayer = indexConfig.layers?.find((l) => l.name === "folio-assistant-sci");
    expect(sciLayer?.site?.build?.links).toBe("refuse");

    expect(findForbiddenTutorialHandles("https://example-math-student.github.io/even-integers-note/")).toEqual([]);
    expect(findForbiddenTutorialHandles("https://github.com/example-math-student/even-integers-note")).toEqual([]);
    expect(findForbiddenTutorialHandles("https://alice.github.io/demo").length).toBe(1);
    expect(findForbiddenTutorialHandles("https://bob.github.io/demo").length).toBe(1);
    expect(findForbiddenTutorialHandles("https://student.github.io/demo").length).toBe(1);
    expect(findForbiddenTutorialHandles("https://github.com/alice/demo").length).toBe(1);
    expect(findForbiddenTutorialHandles("https://github.com/bob/demo").length).toBe(1);
    expect(findForbiddenTutorialHandles("https://github.com/student/demo").length).toBe(1);

    const docsSourceRoot = join(repoRoot, "docs", "source");
    const scanned = walkFilesWithExts(docsSourceRoot, new Set([".md", ".ts", ".html"])).sort();
    expect(scanned.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of scanned) {
      const hits = findForbiddenTutorialHandles(readFileSync(file, "utf-8"));
      if (hits.length > 0) {
        offenders.push(`${relative(repoRoot, file)}: ${hits.join(", ")}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("wiresInteractiveBpmnTaskPanelsIntoBuiltGuideHtml", () => {
    const inst = join(TMP, "inst-bpmn");
    const builtSite = join(TMP, "built-site-bpmn");
    put(inst, "folio-assistant-sci.json", JSON.stringify({ name: "folio-assistant-sci" }));
    put(builtSite, "en/cat-harness/processes/task-panel.css", ".pt-diagram{position:relative}\n");
    put(builtSite, "en/cat-harness/processes/task-panel.js", "/* panel client */\n");
    put(builtSite, "en/cat-harness/processes/authoring-a-paper.tasks.json", '{"process":"Process_PaperAuthoring","tasks":{},"markers":[]}\n');
    const rawGuide = [
      "<!doctype html><html><head><title>Tutorial</title></head><body>",
      '<div class="bpmn-figure" id="figure-the-end-to-end-workflow">',
      '  <img src="../../assets/img/workflows/authoring-a-paper.svg" alt="BPMN" />',
      "</div>",
      "</body></html>",
    ].join("\n");
    const guideAbs = put(builtSite, "folio-assistant-sci/guides/writing-a-paper.html", rawGuide);

    const res = stageOwnDocsSite(builtSite, inst);
    expect(res.bpmnPanelsWired).toEqual(["folio-assistant-sci/guides/writing-a-paper.html"]);

    const updated = readFileSync(guideAbs, "utf-8");
    expect(updated).toContain('<div class="pt-diagram" data-panel="../../en/cat-harness/processes/authoring-a-paper.tasks.json">');
    expect(updated).toContain('<link rel="stylesheet" href="../../en/cat-harness/processes/task-panel.css">');
    expect(updated).toContain('<script src="../../en/cat-harness/processes/task-panel.js" defer></script>');

    // Idempotent on second run:
    expect(wireBpmnTaskPanelsInHtml(updated, guideAbs, builtSite).wiredStems).toEqual([]);
  });
});

interface ExtractedFence {
  lang: string;
  relPath: string;
  body: string;
}

function extractTutorialCodeFences(mdFiles: readonly string[]): Map<string, ExtractedFence> {
  const out = new Map<string, ExtractedFence>();
  const fenceRe = /```(ts|markdown|lean)\n([\s\S]*?)```/g;
  for (const file of mdFiles) {
    const text = readFileSync(file, "utf-8");
    for (const m of text.matchAll(fenceRe)) {
      const lang = m[1]!;
      const rawBody = m[2]!;
      const firstLine = rawBody.split("\n")[0]?.trim() ?? "";
      let relPath: string | undefined;
      let strippedBody = rawBody;
      const tsMatch = /^\/\/\s*(folio\/[^\s]+\.ts)$/.exec(firstLine);
      const mdMatch = /^<!--\s*(folio\/[^\s]+\.md)\s*-->$/.exec(firstLine);
      const leanFullMatch = /^--\s*(folio\/[^\s]+\.lean)$/.exec(firstLine);
      const leanAppendMatch = /^--\s*appended inside namespace EvenIntegers in (folio\/[^\s]+\.lean)$/.exec(firstLine);
      if (tsMatch) {
        relPath = tsMatch[1]!;
      } else if (mdMatch) {
        relPath = mdMatch[1]!;
        strippedBody = rawBody.split("\n").slice(1).join("\n");
      } else if (leanFullMatch) {
        relPath = leanFullMatch[1]!;
      } else if (leanAppendMatch) {
        relPath = `${leanAppendMatch[1]!}#append`;
        strippedBody = rawBody.split("\n").slice(1).join("\n");
      }
      if (relPath) {
        out.set(relPath, { lang, relPath, body: strippedBody });
      }
    }
  }
  return out;
}

describe("tutorial sketched paper manifests, proof blocks, BPMN links, and bold LaTeX block titles", () => {
  test("validatesTutorialSketchedTsManifestsProofBlocksAndConstraints", async () => {
    const repoRoot = join(import.meta.dir, "..");
    const guideDir = join(repoRoot, "docs", "source", "guides-writing-a-paper");
    const step2 = join(guideDir, "step-2-scaffold-the-repository.md");
    const step3 = join(guideDir, "step-3-author-the-content.md");
    const step4 = join(guideDir, "step-4-formalize-in-lean.md");
    const step7 = join(guideDir, "step-7-review-feedback.md");

    // Verify user explicitly prompts the agent with a proof sketch in both Step 3 and Step 7:
    expect(readFileSync(step3, "utf-8")).toMatch(/proof\s+sketch/i);
    expect(readFileSync(step7, "utf-8")).toMatch(/proof\s+sketch/i);

    const fences = extractTutorialCodeFences([step2, step3, step4, step7]);
    const expectedPaths = [
      "folio/even-integers/even-integers.ts",
      "folio/even-integers/parity/parity.ts",
      "folio/even-integers/parity/intro.ts",
      "folio/even-integers/parity/even-integer.ts",
      "folio/even-integers/parity/sum-of-evens.ts",
      "folio/even-integers/parity/sum-of-evens-proof.ts",
      "folio/even-integers/parity/six-plus-ten.ts",
      "folio/even-integers/parity/double-sum-even.ts",
      "folio/even-integers/parity/double-sum-even-proof.ts",
      "folio/even-integers/parity/intro.md",
      "folio/even-integers/parity/even-integer.md",
      "folio/even-integers/parity/sum-of-evens.md",
      "folio/even-integers/parity/sum-of-evens-proof.md",
      "folio/even-integers/parity/six-plus-ten.md",
      "folio/even-integers/parity/double-sum-even.md",
      "folio/even-integers/parity/double-sum-even-proof.md",
      "folio/even-integers/lean/EvenIntegers/Parity.lean",
      "folio/even-integers/lean/EvenIntegers/Parity.lean#append",
    ];
    for (const p of expectedPaths) {
      expect(fences.has(p), `tutorial must contain fenced snippet for ${p}`).toBe(true);
    }

    const folioTmp = join(TMP, "tutorial-folio");
    const catBuildersPath = Bun.resolveSync("@litlfred/cat-harness-tools/schemas/builders.ts", import.meta.dir).replace(
      /\\/g,
      "/",
    );
    const sciVocabPath = join(repoRoot, "schemas", "mathpaper-vocabulary.ts").replace(/\\/g, "/");
    put(
      folioTmp,
      "folio/schema/builders.ts",
      `export { chapter, chapterRef, example, paper, prose, remark, section } from ${JSON.stringify(catBuildersPath)};\n` +
        `export { conjecture, corollary, definition, identification, lemma, proof, proposition, theorem } from ${JSON.stringify(sciVocabPath)};\n`,
    );

    for (const [relPath, fence] of fences) {
      if (relPath.endsWith("#append")) continue;
      put(folioTmp, relPath, fence.body);
    }
    // Splice Step 7's self_add_even theorem inside `namespace EvenIntegers ... end EvenIntegers`:
    const baseLean = fences.get("folio/even-integers/lean/EvenIntegers/Parity.lean")!.body;
    const appendLean = fences.get("folio/even-integers/lean/EvenIntegers/Parity.lean#append")!.body;
    put(
      folioTmp,
      "folio/even-integers/lean/EvenIntegers/Parity.lean",
      baseLean.replace("end EvenIntegers", `${appendLean.trim()}\n\nend EvenIntegers`),
    );

    configureLeanPackages([
      {
        name: "even-integers",
        paperDir: "even-integers",
        lakeRoot: "folio/even-integers/lean",
        lib: "EvenIntegers",
      },
    ]);
    try {
      const paperMod = (await import(join(folioTmp, "folio/even-integers/even-integers.ts"))) as { default: Record<string, unknown> };
      const parsedPaper = PaperSchema.strict().parse(paperMod.default);
      expect(parsedPaper.title).toBe("A First Note on Even Integers");
      expect(parsedPaper.chapters).toEqual([{ dir: "parity" }]);

      const chapterMod = (await import(join(folioTmp, "folio/even-integers/parity/parity.ts"))) as {
        default: { label?: string; sections: Array<Record<string, unknown>> };
      };
      const parsedChapter = ChapterSchema.strict().parse(chapterMod.default);
      expect(parsedChapter.label).toBe("chap:parity");
      expect(parsedChapter.sections.length).toBe(1);
      const sec = chapterMod.default.sections[0]!;
      expect(Object.keys(sec).sort()).toEqual(["blocks", "label", "lead", "title"]);
      expect(SectionSchema.parse(sec).label).toBe("sec:closure-under-addition");
      expect(sec.blocks).toEqual(["intro", "even-integer", "sum-of-evens", "sum-of-evens-proof", "six-plus-ten"]);

      const blockSpecs: Array<{
        stem: string;
        schema: { strict: () => { parse: (v: unknown) => unknown } };
      }> = [
        { stem: "intro", schema: ProseSchema },
        { stem: "even-integer", schema: mathpaper.DefinitionSchema },
        { stem: "sum-of-evens", schema: mathpaper.PropositionSchema },
        { stem: "sum-of-evens-proof", schema: mathpaper.ProofSchema },
        { stem: "six-plus-ten", schema: ExampleSchema },
        { stem: "double-sum-even", schema: mathpaper.CorollarySchema },
        { stem: "double-sum-even-proof", schema: mathpaper.ProofSchema },
      ];

      const loadedBlocks = new Map<string, Record<string, unknown>>();
      const allLabels = new Set<string>(["chap:parity", "sec:closure-under-addition"]);
      for (const { stem, schema } of blockSpecs) {
        const mod = (await import(join(folioTmp, "folio/even-integers/parity", `${stem}.ts`))) as {
          default: Record<string, unknown>;
        };
        // Strict parse refuses any unknown key that non-strict Zod would silently strip!
        schema.strict().parse(mod.default);
        loadedBlocks.set(stem, mod.default);
        if (typeof mod.default.label === "string") allLabels.add(mod.default.label);
      }

      // Statements must be clean statements (no inline **Proof.**), and proof blocks must have no manual **Proof.** or \square:
      for (const stmtStem of ["sum-of-evens", "double-sum-even"]) {
        const stmtMd = readFileSync(join(folioTmp, "folio/even-integers/parity", `${stmtStem}.md`), "utf-8");
        expect(stmtMd).not.toMatch(/\*\*Proof\.\*\*/);
      }
      for (const prfStem of ["sum-of-evens-proof", "double-sum-even-proof"]) {
        const prfMd = readFileSync(join(folioTmp, "folio/even-integers/parity", `${prfStem}.md`), "utf-8");
        expect(prfMd).not.toMatch(/\*\*Proof\.\*\*/);
        expect(prfMd).not.toContain("\\square");
      }

      // Run EVERY core + mathpaper constraint rule across all 7 blocks with real Lake resolution:
      const perBlockLeanCtx = mathpaper.constraintContext({ repoRoot: folioTmp });
      const parityDir = join(folioTmp, "folio/even-integers/parity");
      const allRules = [...CONSTRAINT_RULES, ...mathpaper.constraintRules];
      const findings: string[] = [];

      for (const [stem, block] of loadedBlocks) {
        const mdPath = join(parityDir, `${stem}.md`);
        const ctx = {
          rootName: stem,
          dir: parityDir,
          allLabels,
          fileExists: (p: string) => existsSync(p.startsWith("/") ? p : join(folioTmp, p)),
          mdContent: existsSync(mdPath) ? readFileSync(mdPath, "utf-8") : undefined,
          ...perBlockLeanCtx({ rootName: stem, dir: parityDir }),
        };
        for (const rule of allRules) {
          if (!rule.appliesTo.includes(String(block.kind))) continue;
          const verdict = rule.check(block as never, ctx);
          if (verdict !== null) findings.push(`${stem} [${rule.id}]: ${verdict}`);
        }
      }
      expect(findings).toEqual([]);
    } finally {
      __resetFormalRefResolverForTests();
    }
  });

  test("enforcesBoldTheoremHeadTitlesAndCompleteBpmnProcessSkillLinks", () => {
    const repoRoot = join(import.meta.dir, "..");
    const preamble = readFileSync(join(repoRoot, "adapters/paper/latex/paper-preamble.tex"), "utf-8");
    const headSpecMatches = preamble.match(/\{\\thmname\{#1\}\\thmnumber\{ #2\}\\thmnote\{ \(#3\)\}\}/g) ?? [];
    expect(headSpecMatches.length).toBeGreaterThanOrEqual(2);
    expect(preamble).not.toContain("\\normalfont\\thmnote");

    const bpmnXml = readFileSync(join(repoRoot, "collab/processes/content/authoring-a-paper.bpmn"), "utf-8");
    const workflowMd = readFileSync(
      join(repoRoot, "docs/source/guides-writing-a-paper/the-end-to-end-workflow.md"),
      "utf-8",
    );

    const bpmnSkills = new Set(
      Array.from(bpmnXml.matchAll(/<bootstrap\.processes:skill\s+ref="([^"]+)"/g), (m) => m[1]!),
    );
    expect(bpmnSkills.size).toBeGreaterThanOrEqual(14);
    for (const skill of bpmnSkills) {
      expect(workflowMd, `workflow table must link BPMN skill ${skill}`).toContain(
        `/en/cat-harness/processes/skills/${skill}.html`,
      );
    }

    for (const procSlug of [
      "authoring-a-paper",
      "formalized-publication-authoring",
      "bean-open",
      "visual-development",
      "publish-extracted-statements",
      "folio-review-publish",
      "bean-close",
    ]) {
      expect(workflowMd, `workflow prose/table must link process ${procSlug}`).toContain(
        `/en/cat-harness/processes/${procSlug}.html`,
      );
    }
  });
});
