import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Static guards for the published viewer (lean-kg-viewer/). The viewer runs in a
// browser and has no exports, so these read its source: third-party scripts stay
// pinned with Subresource Integrity, and HTML from the data reaches the page only
// through the sanitiser. The pages are written by lean-kg-pages.ts, whose CDN
// block is the page head the old index.html carried; lean-decl.js loads the same
// pinned files on a page that lacks them (the ∀ panel).
const dir = join(import.meta.dir, "lean-kg-viewer");
const html = readFileSync(join(import.meta.dir, "lean-kg-pages.ts"), "utf-8");
const js = readFileSync(join(dir, "viewer.js"), "utf-8");
const decl = readFileSync(join(dir, "lean-decl.js"), "utf-8");

describe("lean-kg-viewer", () => {
  const external = [...html.matchAll(/<script\b[^>]*\bsrc="(https?:[^"]+)"[^>]*>/g)];

  test("thirdPartyScriptsPinnedWithSri", () => {
    expect(external.length).toBeGreaterThan(0);
    for (const [tag, src] of external) {
      expect(src).toMatch(/@\d+\.\d+\.\d+\//);
      expect(tag).toMatch(/\bintegrity="sha(384|512)-[A-Za-z0-9+/]+={0,2}"/);
      expect(tag).toMatch(/\bcrossorigin="anonymous"/);
    }
  });

  test("domPurifyLoaded", () => {
    expect(external.some(([, src]) => /\/dompurify@[^/]+\/dist\/purify(\.min)?\.js$/.test(src!))).toBe(true);
  });

  test("innerHtmlOnlyFromPurify", () => {
    expect([...js.matchAll(/\.innerHTML\s*=/g)].length).toBe(0);
    const sets = [...decl.matchAll(/\.innerHTML\s*=([^;]*);/g)];
    expect(sets.length).toBe(1);
    expect(sets[0]![1]!.trim()).toMatch(/^purify\.sanitize\(/);
    for (const src of [js, decl]) expect(src).not.toMatch(/\b(outerHTML\s*=|insertAdjacentHTML|document\.write)\b/);
  });

  test("declRendererLoadsTheSamePinnedFiles", () => {
    for (const m of decl.matchAll(/\{ src: "([^"]+)", integrity: "([^"]+)" \}/g)) {
      expect(html).toContain(`src="${m[1]}" integrity="${m[2]}"`);
    }
    expect(decl).toMatch(/t\.integrity = s\.integrity;/);
  });

  test("blockBadgeOpensThePaperWhenPaperBaseIsSet", () => {
    expect(js).toMatch(/typeof c\.paperBase === "string"\) return `\$\{ROOT\}\$\{c\.paperBase\}\$\{paperOf\(b\)\}\/#\$\{encodeURIComponent\(b\.label\)\.replace\(/);
    expect(js).toMatch(/const h = blockHref\(b\);\n\s*return h \? el\("a", \{ class: "lkg-badge lkg-block", href: safeHref\(h\)/);
  });

  test("treeHidesEmptyModulesAndListsBlocksApart", () => {
    expect(js).toMatch(/state\.showEmpty \|\| m\.decls > 0/);
    expect(js).toMatch(/const libs = mods\.filter\(\(m\) => !m\.block\)/);
    expect(js).toMatch(/text: "Formalized blocks"/);
  });

  test("fallsBackToTextWithoutPurify", () => {
    expect(decl).toMatch(/else node\.textContent = htmlText\(html\)/);
    expect(decl).toMatch(/if \(window\.marked && window\.DOMPurify\)/);
  });

  test("declStatusNamesWhatTheDeclarationEstablishes", () => {
    const win: { faLeanDecl?: { declStatus: (n: unknown) => { key: string; text: string; axioms?: string[] } } } = {};
    new Function("window", "document", "location", decl)(win, {}, { href: "https://x.test/" });
    const st = (n: unknown) => win.faLeanDecl!.declStatus(n);
    const std = ["propext", "Classical.choice", "Quot.sound"];
    expect(st({ build: { status: "not-built" }, axioms: [] })).toMatchObject({ key: "broken", text: "does not build" });
    expect(st({ build: { status: "elaborated" } })).toMatchObject({ key: "unknown", text: "status not recorded" });
    expect(st({ axioms: [...std, "sorryAx"], formalizes: [{ label: "conj:x" }] })).toMatchObject({ key: "pending", text: "pending (sorry)" });
    expect(st({ axioms: std, formalizes: [{ label: "conj:x" }] })).toMatchObject({ key: "open", text: "conjecture" });
    expect(st({ axioms: [], formalizes: [{ label: "hyp:y" }] })).toMatchObject({ key: "open", text: "named hypothesis" });
    expect(st({ axioms: [...std, "QOU.Coev"] })).toEqual({ key: "axiom", text: "proved from named axioms", axioms: ["QOU.Coev"] });
    expect(st({ axioms: std, formalizes: [{ label: "prop:z" }] })).toEqual({ key: "ok", text: "proved" });
    expect(st({ axioms: [] })).toEqual({ key: "ok", text: "proved" });
  });

  test("treeOffersAPendingOnlyView", () => {
    expect(js).toMatch(/\(!state\.pendingOnly \|\| m\.pending > 0\)/);
    expect(js).toMatch(/pending only \(\$\{sum\} sorry in \$\{pendingMods\.length\} module\(s\)\)/);
  });

  test("declCardShowsTheStatusChipAndBlockTitles", () => {
    expect(decl).toMatch(/var st = declStatus\(n\); return el\("span", \{ class: "lkg-badge lkg-status lkg-st-" \+ st\.key, text: st\.text/);
    expect(decl).toMatch(/n\.boundary \? el\("span", \{ class: "lkg-badge lkg-status lkg-st-boundary", text: "archimedean step"/);
    expect(decl).toMatch(/var text = f\.title \? f\.label \+ ": " \+ f\.title : f\.label;/);
  });
});
