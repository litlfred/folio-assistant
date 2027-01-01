import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import {
  buildClassificationVocab,
  buildSearchIndex,
  loadLccClassificationLabels,
  matchesClassification,
  searchHtml,
  searchIndex,
  suggestClassifications,
  termShard,
  tokens,
  type SearchRecord,
} from "./bibliography-search.ts";

const rec = (k: string, c: string, y: number, s = 0): SearchRecord => ({ k, c, y, s, h: `sg/${k}/` });
const records: SearchRecord[] = [
  rec("a1", "World Health Organization. Malaria report", 2004),
  rec("a2", "Rapport sur l'épidémie mondiale de SIDA", 2004, 1),
  rec("a3", "Malaria vaccines: a review", 2019, 1),
  rec("a4", "世界卫生组织 疟疾报告", 2015),
];
const files = buildSearchIndex(records, ["refs", "library"], (r) => `${r.c} ${r.k} ${r.y}`);
const load = async (n: string) => {
  const t = files.get(n);
  if (t === undefined) throw new Error(`no ${n}`);
  return JSON.parse(t);
};

describe("tokens", () => {
  test("foldsCaseAndAccents", () => expect(tokens("Épidémie MONDIALE, de l'OMS")).toEqual(["epidemie", "mondiale", "de", "oms"]));
  test("readsHanAsPairs", () => expect(tokens("疟疾报告")).toEqual(["疟疾", "疾报", "报告"]));
});

describe("index and search", () => {
  test("filesAreCutAsTheManifestSays", () => {
    const m = JSON.parse(files.get("manifest.json")!);
    expect(m).toEqual({ v: 1, count: 4, refsPer: 100, termShards: 1, subgraphs: ["refs", "library"] });
    expect([...files.keys()].sort()).toEqual(["facets.json", "manifest.json", "refs-0.json", "terms-0.json"]);
    expect(termShard("malaria", 7)).toBe(termShard("mali", 7));
  });

  test("everyWordMatchesAsAPrefix", async () => {
    const r = await searchIndex("malar 2004", load);
    expect(r.hits.map((h) => h.k)).toEqual(["a1"]);
    expect((await searchIndex("epidémie", load)).hits.map((h) => h.k)).toEqual(["a2"]);
    expect((await searchIndex("疟疾", load)).hits.map((h) => h.k)).toEqual(["a4"]);
    expect((await searchIndex("nothing-here", load)).total).toBe(0);
  });

  test("countsBySubgraphAndDecade", async () => {
    const r = await searchIndex("malaria", load);
    expect(r.total).toBe(2);
    expect(r.bySubgraph).toEqual({ 0: 1, 1: 1 });
    expect(r.byDecade).toEqual({ 2000: 1, 2010: 1 });
    expect((await searchIndex("malaria", load, { scope: 1 })).hits.map((h) => h.k)).toEqual(["a3"]);
    expect((await searchIndex("malaria", load, { decade: 2000 })).hits.map((h) => h.k)).toEqual(["a1"]);
  });

  test("theBrowserRunsTheSameCode", async () => {
    // The page embeds these functions' own source: rebuilt from it, they still search.
    const html = searchHtml({ index: "search/", root: "" });
    for (const fn of [tokens, termShard, searchIndex]) expect(html).toContain(`var ${fn.name}=${fn.toString()};`);
    const make = new Function(`var tokens=${tokens.toString()};var termShard=${termShard.toString()};return ${searchIndex.toString()};`);
    const browserSearch = make() as typeof searchIndex;
    expect((await browserSearch("malaria", load)).hits.map((h) => h.k)).toEqual(["a1", "a3"]);
  });

  test("anEmptyQueryBrowsesEveryReferenceAPageAtATime", async () => {
    const all = await searchIndex("", load, { limit: 2 });
    expect(all.total).toBe(4);
    expect(all.hits.map((h) => h.k)).toEqual(["a1", "a2"]);
    expect((await searchIndex("  ", load, { limit: 2, offset: 2 })).hits.map((h) => h.k)).toEqual(["a3", "a4"]);
    expect((await searchIndex("", load, { scope: 1 })).hits.map((h) => h.k)).toEqual(["a2", "a3"]);
    // A query with no word to look up still finds nothing.
    expect((await searchIndex("x", load)).total).toBe(0);
  });

  test("sortsByYearKeepingTheListOrderWithinAYear", async () => {
    expect((await searchIndex("", load, { sort: "year-desc" })).hits.map((h) => h.k)).toEqual(["a3", "a4", "a1", "a2"]);
    expect((await searchIndex("", load, { sort: "year-asc" })).hits.map((h) => h.k)).toEqual(["a1", "a2", "a4", "a3"]);
  });

  test("theTableHasPagingSortAndNoOverflowingLinkWall", () => {
    const html = searchHtml({ index: "search/", root: "" });
    expect(html).toContain('<table class="fa-bib-table">');
    expect(html).toContain('id="fa-bib-sort"');
    expect(html).toContain('id="fa-bib-next"');
    expect(html).toContain("overflow-wrap:anywhere");
  });
});

describe("classification typeahead, Lean & external PROV filtering", () => {
  const richRecords: SearchRecord[] = [
    {
      k: "garoufalidis2004",
      c: "Garoufalidis. Knot varieties",
      y: 2004,
      s: 0,
      h: "refs/garoufalidis2004/",
      cl: ["LCC:QA612.23", "MSC:57K32", "arXiv:math.GT"],
      ext: 1,
      lib: "garoufalidis2004",
      sn: [{ c: "Theorem 1", h: "assets/snips/g1.png", p: 4, cp: [2, 2], m: 1 }],
    },
    {
      k: "bokut1976",
      c: "Bokut. Gröbner-Shirshov bases",
      y: 1976,
      s: 0,
      h: "refs/bokut1976/",
      cl: ["LCC:QA251.5", "MSC:16S15"],
      ext: 1,
    },
    {
      k: "witten1989",
      c: "Witten. Quantum field theory and the Jones polynomial",
      y: 1989,
      s: 0,
      h: "refs/witten1989/",
      cl: ["LCC:QC174.52", "PhySH:hep-th", "arXiv:hep-th"],
      ext: 1,
      lib: "witten1989",
    },
  ];
  const labels = new Map<string, string>([
    ["LCC:QA612.23", "Knot theory — Hyperbolic knots"],
    ["LCC:QA251.5", "Gröbner-Shirshov bases and associative algebras"],
    ["LCC:QC174.52", "Quantum field theory"],
  ]);
  const richFiles = buildSearchIndex(richRecords, ["refs"], (r) => `${r.c} ${r.k}`, { classificationLabels: labels });
  const richLoad = async (n: string) => JSON.parse(richFiles.get(n)!);

  test("prefixMatchingWorksForQualifiedAndBareCodes", () => {
    expect(matchesClassification(["LCC:QA612.23"], "LCC:QA612")).toBe(true);
    expect(matchesClassification(["LCC:QA612.23"], "QA612")).toBe(true);
    expect(matchesClassification(["MSC:57K32"], "57K")).toBe(true);
    expect(matchesClassification(["LCC:QA612.23"], "MSC:QA612")).toBe(false);
  });

  test("suggestsByCodeAndAccentFoldedKeywordsWithLiveCounts", () => {
    const vocab = buildClassificationVocab(richRecords, labels);
    const qa612 = suggestClassifications("QA612", vocab);
    expect(qa612[0]?.tag).toBe("LCC:QA612");
    expect(qa612[0]?.count).toBe(1);
    expect(qa612.map((v) => v.tag)).toContain("LCC:QA612.23");
    expect(suggestClassifications("grobner", vocab).map((v) => v.tag)).toContain("LCC:QA251.5");
    expect(suggestClassifications("hyperbolic", vocab).map((v) => v.tag)).toContain("LCC:QA612.23");
    expect(suggestClassifications("57K32", vocab).map((v) => v.tag)).toContain("MSC:57K32");
  });

  test("filtersByClassificationsOrAndAndLeanExternalProvFlags", async () => {
    const rMap = {
      garoufalidis2004: { hasLean: true, hasSnippet: true },
      witten1989: { hasLean: true, dedicatedPackage: "witten" },
    };
    expect((await searchIndex("", richLoad, { classifications: ["LCC:QA612"] })).hits.map((h) => h.k)).toEqual(["garoufalidis2004"]);
    expect((await searchIndex("", richLoad, { classifications: ["QA612", "QC174"], classMode: "or" })).hits.map((h) => h.k)).toEqual([
      "garoufalidis2004",
      "witten1989",
    ]);
    expect((await searchIndex("", richLoad, { classifications: ["QA612", "57K32"], classMode: "and" })).hits.map((h) => h.k)).toEqual([
      "garoufalidis2004",
    ]);
    expect((await searchIndex("", richLoad, { classifications: ["QA612", "QC174"], classMode: "and" })).total).toBe(0);
    expect((await searchIndex("", richLoad, { onlyExternalProv: true })).hits.map((h) => h.k)).toEqual(["garoufalidis2004"]);
    expect((await searchIndex("", richLoad, { onlyLean: true, realisationKeys: rMap })).hits.map((h) => h.k)).toEqual([
      "garoufalidis2004",
      "witten1989",
    ]);
    expect((await searchIndex("", richLoad, { onlyDedicatedLean: true, realisationKeys: rMap })).hits.map((h) => h.k)).toEqual(["witten1989"]);
  });

  test("loadLccClassificationLabelsReadsHeldSchedule", () => {
    const coreRoot = join(import.meta.dir, "..");
    const lcc = loadLccClassificationLabels([coreRoot]);
    expect(lcc.size).toBeGreaterThan(1000);
    expect(lcc.get("LCC:QA612.2")).toBeDefined();
    expect(lcc.get("LCC:QA612.2")!.toLowerCase()).toContain("knot");
  });

  test("searchHtmlRendersClassificationComboboxInstructionsAndLeanProvFilters", () => {
    const html = searchHtml({ index: "search/", root: "" });
    expect(html).toContain('id="fa-bib-cls-input"');
    expect(html).toContain('role="combobox"');
    expect(html).toContain("? Instructions");
    expect(html).toContain('id="fa-bib-cls-mode"');
    expect(html).toContain("Only papers with Lean");
    expect(html).toContain("Dedicated Lean Package");
    expect(html).toContain("External · PROV PDF Snippet");
    expect(html).toContain("PROV PDF Snippets");
    expect(html).toContain("realisations/index.json");
    expect(html).toContain("∀ Full Lean Package ↗");
    expect(html).toContain("Paper Lean API UML");
  });
});
