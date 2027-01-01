/**
 * Qualified glossary terms across the papers of one folio: a
 * `:refterm[label]{#<doc>:<slug>}` resolves against the terms another document
 * of the folio defines (`folioTermIndex`), and renders as plain text in a
 * single-paper PDF.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { folioTermIndex } from "../pipeline/repo-root";
import { splitQualifiedTerm, validateDefterms } from "../pipeline/validate-defterm";
import type { Block } from "../schemas/types.ts";

function blocks(entries: Array<[string, Partial<Block>, string]>) {
  const m = new Map<string, { block: Block; md: string | undefined }>();
  for (const [name, block, md] of entries) m.set(name, { block: block as Block, md });
  return m;
}

const folioTerms = new Map([["paper-a", new Set(["vacuum", "aether"])]]);

describe("splitQualifiedTerm", () => {
  test("splits <doc>:<slug> and leaves a local slug alone", () => {
    expect(splitQualifiedTerm("paper-a:vacuum")).toEqual({ doc: "paper-a", slug: "vacuum" });
    expect(splitQualifiedTerm("vacuum")).toBeUndefined();
  });
});

describe("refterm-resolves across a folio", () => {
  const m = blocks([["b1", { kind: "remark", label: "rem:b1" }, "The :refterm[vacuum]{#paper-a:vacuum} and :refterm[ghost]{#paper-a:ghost} and :refterm[x]{#nowhere:x}."]]);

  test("a defined term resolves; an undefined term and an unknown document fail", () => {
    const got = validateDefterms(m, { folioTerms }).filter((i) => i.message.startsWith("refterm-resolves"));
    expect(got.map((i) => i.message)).toEqual([
      'refterm-resolves: :refterm[paper-a:ghost] — document "paper-a" defines no term "ghost"',
      'refterm-resolves: :refterm[nowhere:x] — "nowhere" is not a document of this folio',
    ]);
  });

  test("with no folio index, qualified terms are reported as not judged, never passed silently", () => {
    const got = validateDefterms(m, {});
    expect(got.filter((i) => i.message.startsWith("refterm-resolves"))).toEqual([]);
    expect(got.some((i) => i.level === "info" && i.message.includes("3 qualified"))).toBe(true);
  });

  test("a block may not define another document's term", () => {
    const d = blocks([["b2", { kind: "remark", label: "rem:b2", defines: [] }, "A :defterm[vacuum]{#paper-a:vacuum}."]]);
    expect(validateDefterms(d, { folioTerms }).some((i) => i.message.startsWith("defterm-qualified"))).toBe(true);
  });
});

describe("folioTermIndex", () => {
  test("reads defines[] from every document's block manifests, skipping lean/", () => {
    const root = mkdtempSync(join(tmpdir(), "folio-terms-"));
    mkdirSync(join(root, "paper-a", "ch", "lean"), { recursive: true });
    writeFileSync(join(root, "paper-a", "paper-a.ts"), "export default {};\n");
    writeFileSync(join(root, "paper-a", "ch", "b.ts"), 'export default definition({ label: "def:b", defines: ["vacuum", "aether"] });\n');
    writeFileSync(join(root, "paper-a", "ch", "lean", "x.ts"), 'defines: ["not-me"]\n');
    mkdirSync(join(root, "not-a-paper"));
    const idx = folioTermIndex(root);
    expect([...idx.keys()]).toEqual(["paper-a"]);
    expect([...idx.get("paper-a")!].sort()).toEqual(["aether", "vacuum"]);
  });
});

import { splitCrossPaperRef } from "../schemas/constraints";

describe("cross-paper refs to unprefixed labels", () => {
  test("<doc>:<slug> splits; a kind prefix is never a document", () => {
    expect(splitCrossPaperRef("vol-a:intro-overview")).toEqual({ doc: "vol-a", label: "intro-overview" });
    expect(splitCrossPaperRef("vol-a:def:foo")).toEqual({ doc: "vol-a", label: "def:foo" });
    expect(splitCrossPaperRef("def:foo")).toBeUndefined();
    expect(splitCrossPaperRef("def:foo:bar")).toBeUndefined();
    expect(splitCrossPaperRef("plain-slug")).toBeUndefined();
  });
});
