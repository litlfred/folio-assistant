import { describe, expect, test } from "bun:test";
import {
  axiomsHash,
  LITERATURE_VERDICT_SCHEMA,
  type LiteratureVerdict,
  LiteratureVerdictSchema,
  verdictHash,
  verdictStaleness,
} from "./literature-verdict.ts";

const statement = "For every n ≥ 1, f(n) ≤ n².";
const signature = "∀ (n : ℕ), 1 ≤ n → f n ≤ n ^ 2";
const axioms = ["propext", "Classical.choice", "Quot.sound"];

function verdict(over: Partial<LiteratureVerdict> = {}): LiteratureVerdict {
  return {
    schema: LITERATURE_VERDICT_SCHEMA,
    claim: "arxiv-2401.01234v2#theorem:3.2",
    decl: "Folio.Smith.bound",
    statementVerdict: "equivalent",
    resultVerdict: "weaker",
    resultNote: "rests on [SmithTailHypothesis]",
    reviewer: "session_x",
    at: "2026-11-30",
    hashes: { paperStatement: verdictHash(statement), signature: verdictHash(signature), axioms: axiomsHash(axioms) },
    reason: { kind: "needs", from: "conj:tail" },
    status: { corpus: "stated", external: [] },
    attempts: [],
    ...over,
  };
}

describe("literature verdict schema", () => {
  test("acceptsTheSkillsExample", () => {
    expect(LiteratureVerdictSchema.safeParse(verdict()).success).toBe(true);
  });

  test("rejectsUnknownVerdictsKeysAndBadHashes", () => {
    expect(LiteratureVerdictSchema.safeParse(verdict({ statementVerdict: "close" as never })).success).toBe(false);
    expect(LiteratureVerdictSchema.safeParse({ ...verdict(), extra: 1 }).success).toBe(false);
    const bad = verdict();
    bad.hashes = { ...bad.hashes, axioms: "sha256:…" };
    expect(LiteratureVerdictSchema.safeParse(bad).success).toBe(false);
    expect(LiteratureVerdictSchema.safeParse(verdict({ claim: "theorem 3.2" })).success).toBe(false);
  });
});

describe("literature verdict staleness", () => {
  const current = () => ({ paperStatement: verdictHash(statement), signature: verdictHash(signature), axioms: axiomsHash(axioms) });

  test("freshWhenEveryHashMatches", () => {
    expect(verdictStaleness(verdict(), current())).toEqual({ stale: false, changed: [], invalidates: [] });
    // Order, duplicates and trailing space do not move a hash.
    expect(axiomsHash(["Quot.sound", "propext", "Classical.choice", "propext "])).toBe(axiomsHash(axioms));
    expect(verdictHash(`${statement}   \n`)).toBe(verdictHash(statement));
  });

  test("axiomChangeInvalidatesOnlyTheResult", () => {
    const s = verdictStaleness(verdict(), { ...current(), axioms: axiomsHash([...axioms, "SmithTail"]) });
    expect(s).toEqual({ stale: true, changed: ["axioms"], invalidates: ["result"] });
  });

  test("statementOrSignatureChangeInvalidatesBoth", () => {
    const s = verdictStaleness(verdict(), { ...current(), signature: verdictHash("∀ n, f n ≤ n ^ 2") });
    expect(s.changed).toEqual(["signature"]);
    expect(s.invalidates).toEqual(["statement", "result"]);
  });

  test("aHashNotComputedIsStale", () => {
    const { axioms: _drop, ...partial } = current();
    expect(verdictStaleness(verdict(), partial).changed).toEqual(["axioms"]);
  });
});
