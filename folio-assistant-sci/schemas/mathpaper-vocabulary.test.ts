/**
 * The `mathpaper` vocabulary module keeps cat-harness's contract
 * (`vocabulary-modules.ts`): one schema per kind this layer's block-kind
 * nodes declare, and its builders build blocks those schemas accept.
 */
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readVocabulary } from "@litlfred/cat-harness-tools/schemas/content/vocabulary-modules.ts";
import * as mathpaper from "./mathpaper-vocabulary.ts";

const ROOT = join(import.meta.dir, "..");
const declared = readdirSync(join(ROOT, "block-kinds"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(ROOT, "block-kinds", f), "utf-8")) as { kind: string; adapter: string })
  .filter((n) => n.adapter === "mathpaper")
  .map((n) => n.kind);
const adapter = JSON.parse(readFileSync(join(ROOT, "content-adapters", "mathpaper.json"), "utf-8")) as { vocabulary?: string };

describe("the mathpaper vocabulary module", () => {
  test("isModuleAdapterNames", () => {
    expect(adapter.vocabulary).toBe("schemas/mathpaper-vocabulary.ts");
  });

  test("typesDeclaredKindsKeepsContract", () => {
    const v = readVocabulary("mathpaper", adapter.vocabulary!, mathpaper, declared);
    expect([...v.schemas.keys()].sort()).toEqual([...declared].sort());
    expect(v.constraintRules.map((r) => r.id).sort()).toEqual([
      "lean-file-exists",
      "lean-stub-conjecture-kind-check",
      "mathpaper-md-exists",
      "proof-of-provable-prefix",
      "proof-sketch",
      "proof-sketch-candidate",
      "provable-lean-warning",
      "provable-narrative-proof",
      "result-trichotomy",
    ]);
  });

  test("buildersBuildAcceptedRefuseWrongLabel", () => {
    expect(mathpaper.theorem({ label: "thm:x", title: "X" }).kind).toBe("theorem");
    expect(mathpaper.proof({ label: "prf:x", of: "thm:x" }).of).toBe("thm:x");
    expect(mathpaper.definition({ label: "def:widget" }).lean.ref).toBe("qou:QOU.Widget");
    expect(() => mathpaper.lemma({ label: "thm:x" })).toThrow();
    for (const name of Object.keys(mathpaper.builders)) expect(declared).toContain(name);
  });

  test("identificationIsItsOwnKindWithIdentPrefix", () => {
    const id = mathpaper.identification({
      label: "ident:higgs-torus-link",
      title: "The Higgs scalar is T(2,8)",
      reads: ["prop:torus-link-genera"],
    });
    expect(id.kind).toBe("identification");
    expect(id.reads).toEqual(["prop:torus-link-genera"]);
    expect(() => mathpaper.identification({ label: "conj:higgs-torus-link" })).toThrow();
  });

  test("conjectureClassificationRejectsConflicts", () => {
    const bare = mathpaper.conjecture({ label: "conj:bare", title: "Bare" });
    expect(bare.kind).toBe("conjecture");
    expect(bare.conjectureKind).toBeUndefined();

    const formal = mathpaper.conjecture({
      label: "conj:spectral-gap",
      title: "Spectral gap",
      conjectureKind: "formal",
      lean: { ref: "qou:QOU.SpectralGap" },
    });
    expect(formal.conjectureKind).toBe("formal");

    const viaAlias = mathpaper.conjecture({
      label: "conj:mass-match",
      title: "Numerical mass identification",
      formality: "identification",
    });
    expect(viaAlias.conjectureKind).toBe("identification");
    expect(viaAlias.formality).toBe("identification");

    expect(() =>
      mathpaper.conjecture({
        label: "conj:conflict",
        conjectureKind: "formal",
        formality: "identification",
      }),
    ).toThrow(/conflicting conjectureKind/);

    expect(() =>
      mathpaper.conjecture({
        label: "conj:bad-kind",
        conjectureKind: "speculative" as never,
      }),
    ).toThrow();
  });

  test("contributesLeanConstraintContext", () => {
    const tmp = mkdtempSync(join(tmpdir(), "mathpaper-ctx-"));
    try {
      mkdirSync(join(tmp, "ch"), { recursive: true });
      mkdirSync(join(tmp, "lake", "Pkg", "Deep"), { recursive: true });
      writeFileSync(join(tmp, "ch", "def-a.lean"), "-- conjectural sibling stub\n");
      writeFileSync(join(tmp, "lake", "Pkg", "Deep", "Widget.lean"), "def w := 1\n");
      const perBlock = mathpaper.constraintContext({ repoRoot: tmp });
      const a = perBlock({ rootName: "def-a", dir: join(tmp, "ch") });
      expect(a.leanContent).toBe("-- conjectural sibling stub\n");
      expect(perBlock({ rootName: "def-b", dir: join(tmp, "ch") }).leanContent).toBeUndefined();
      expect(a.lakeTreeContainsBasename?.("lake", "Widget.lean")).toBe(true);
      expect(a.lakeTreeContainsBasename?.("lake", "Gadget.lean")).toBe(false);
      expect(a.lakeTreeContainsBasename?.("no-such-root", "Widget.lean")).toBe(false);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("flagsProvableWithoutNarrativeProof", () => {
    const ctx = (labels: string[], mdContent?: string) => ({
      rootName: "x",
      dir: "ch",
      allLabels: new Set(labels),
      fileExists: () => false,
      mdContent,
    });
    const gap = mathpaper.narrativeProofGap;
    expect(gap({ label: "thm:x" }, ctx(["thm:x", "prf:x"]))).toBeNull();
    expect(gap({ label: "prop:x", proofs: ["prf:other"] }, ctx(["prop:x", "prf:other"]))).toBeNull();
    expect(gap({ label: "lem:x" }, ctx(["lem:x"], "Statement.\n\n**Proof.** Immediate.\n"))).toBeNull();
    expect(gap({ label: "lem:x" }, ctx(["lem:x"], "*Proof sketch.* By induction.\n"))).toBeNull();
    const none = gap({ label: "cor:x" }, ctx(["cor:x"], "A proof follows from the theorem."));
    expect(none).toStartWith("[warning] cor:x: no narrative proof");
    const dangling = gap({ label: "thm:y", proofs: ["prf:gone"] }, ctx(["thm:y"]));
    expect(dangling).toContain("proofs[] names prf:gone");
    const rule = mathpaper.constraintRules.find((r) => r.id === "provable-narrative-proof")!;
    expect(rule.appliesTo.sort()).toEqual(["corollary", "lemma", "proposition", "theorem"]);
  });

  test("marksProofSketchesAndLeanVerified", () => {
    const ctx = (mdContent?: string) => ({ rootName: "x", dir: "ch", allLabels: new Set<string>(), fileExists: () => false, mdContent });
    const rule = (id: string) => mathpaper.constraintRules.find((r) => r.id === id)!;
    const sketch = mathpaper.proof({ label: "prf:x", of: "thm:x", sketch: true });
    expect(sketch.sketch).toBe(true);
    expect(rule("proof-sketch").check(sketch as never, ctx("By induction."))).toStartWith("[warning] prf:x: proof sketch");
    const full = mathpaper.proof({ label: "prf:y", of: "thm:y" });
    expect(rule("proof-sketch").check(full as never, ctx("x"))).toBeNull();
    const cand = rule("proof-sketch-candidate");
    expect(cand.check(full as never, ctx("Straightforward. $\\square$"))).toContain("may be only a proof sketch");
    expect(cand.check(full as never, ctx("**Proof sketch.** We outline the argument. " + "x ".repeat(100)))).toContain('says "sketch"');
    const long = "Write $a = 2k$ and $b = 2l$. Then $a + b = 2(k + l)$, which is even because $k + l$ is an integer, and the sum of two even numbers is therefore even as claimed. ";
    expect(cand.check(full as never, ctx(long))).toBeNull();
    const cited = mathpaper.proof({ label: "prf:c", of: "thm:c", citedSteps: [{ cite: "rosen2002", locator: "Thm 5.4" }] });
    expect(cited.citedSteps).toEqual([{ cite: "rosen2002", locator: "Thm 5.4" }]);
    expect(() => mathpaper.proof({ label: "prf:c", of: "thm:c", citedSteps: [{ cite: "" }] })).toThrow();
    const decided = mathpaper.proof({ label: "prf:z", of: "thm:z", sketch: false });
    expect(cand.check(decided as never, ctx("Straightforward."))).toBeNull();
    expect(mathpaper.isLeanVerified({ validation: "leanok" })).toBe(true);
    expect(mathpaper.isLeanVerified({ sorryFree: true })).toBe(true);
    for (const v of ["validated", "axioms_only", "stub", "not_checked"]) expect(mathpaper.isLeanVerified({ validation: v })).toBe(false);
    expect(mathpaper.isLeanVerified(undefined)).toBe(false);
  });

  test("enforcesResultTrichotomy", () => {
    const ctx = (labels: string[], mdContent?: string) => ({
      rootName: "x",
      dir: "ch",
      allLabels: new Set(labels),
      fileExists: () => false,
      mdContent,
    });
    const gap = mathpaper.resultTrichotomyGap;
    const lean = { ref: "qou:QOU.X" };
    expect(gap({ kind: "theorem", label: "thm:x", lean }, ctx(["thm:x", "prf:x"], "Statement."))).toBeNull();
    expect(gap({ kind: "lemma", label: "lem:x", provedIn: { cite: "kassel1995", locator: "Thm X.2.3" } }, ctx(["lem:x"]))).toBeNull();
    expect(gap({ kind: "conjecture", label: "conj:x", tracking: ["qou-abcd"] }, ctx(["conj:x"]))).toBeNull();
    expect(gap({ kind: "conjecture", label: "conj:y", cites: ["riemann1859"] }, ctx(["conj:y"]))).toBeNull();
    expect(gap({ kind: "conjecture", label: "conj:z" }, ctx(["conj:z"]))).toStartWith("[warning] conj:z: conjecture with no tracking");
    const cited = gap({ kind: "proposition", label: "prop:x", cites: ["kassel1995"] }, ctx(["prop:x"], "Statement."));
    expect(cited).toContain("missing narrative proof, lean.ref");
    expect(gap({ kind: "corollary", label: "cor:x", lean }, ctx(["cor:x", "prf:x"], ""))).toContain("narrative statement");
    expect(mathpaper.TheoremSchema.parse({ kind: "theorem", label: "thm:p", provedIn: { cite: "k" } }).provedIn).toEqual({ cite: "k" });
    expect(() => mathpaper.TheoremSchema.parse({ kind: "theorem", label: "thm:p", provedIn: { cite: "" } })).toThrow();
    expect(mathpaper.ConjectureSchema.parse({ kind: "conjecture", label: "conj:t", tracking: ["qou-abcd"] }).tracking).toEqual(["qou-abcd"]);
    expect(mathpaper.ConjectureSchema.parse({ kind: "conjecture", label: "conj:t", proofs: ["prf:t-sketch"] }).proofs).toEqual(["prf:t-sketch"]);
  });
});
