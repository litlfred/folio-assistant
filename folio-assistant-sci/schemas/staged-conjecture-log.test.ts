import { describe, expect, test } from "bun:test";
import {
  logAttempt,
  STAGED_CONJECTURE_LOG_SCHEMA,
  type StagedAttempt,
  type StagedConjectureLog,
  StagedConjectureLogSchema,
} from "./staged-conjecture-log.ts";

const attempt: StagedAttempt = {
  at: "2026-11-30",
  by: "session_x",
  paperStep: "Proof of Thm 3, step 2 (the bound on the tail)",
  tried: "induction on n with the paper's estimate (4.7)",
  stoppedAt: "the estimate needs |q| < 1, which the statement does not assume",
  leanError: "unsolved goals ⊢ ‖q‖ < 1",
};

function log(over: Partial<StagedConjectureLog> = {}): StagedConjectureLog {
  return {
    schema: STAGED_CONJECTURE_LOG_SCHEMA,
    claim: "arxiv-2401.01234v2#theorem:3",
    decl: "Folio.Smith.TailBound",
    subject: "paper-statement",
    stage: "conjectured",
    attempts: [],
    ...over,
  };
}

/** The top-level fields the schema refuses, empty when it accepts. */
function refusedAt(value: unknown): string[] {
  const r = StagedConjectureLogSchema.safeParse(value);
  return r.success ? [] : r.error.issues.map((i) => String(i.path[0]));
}

describe("staged conjecture log schema", () => {
  test("acceptsTheSkillsAttempt", () => {
    expect(refusedAt(log({ stage: "attempted", attempts: [attempt] }))).toEqual([]);
    const { leanError: _drop, ...beforeLean } = attempt;
    expect(refusedAt(log({ stage: "attempted", attempts: [beforeLean] }))).toEqual([]);
  });

  test("stageAgreesWithTheAttempts", () => {
    expect(refusedAt(log())).toEqual([]);
    expect(refusedAt(log({ attempts: [attempt] }))).toEqual(["attempts"]);
    expect(refusedAt(log({ stage: "attempted" }))).toEqual(["attempts"]);
  });

  test("provedNeedsAxiomsWithoutSorry", () => {
    expect(refusedAt(log({ stage: "proved" }))).toEqual(["axioms"]);
    expect(refusedAt(log({ stage: "proved", axioms: ["propext", "sorryAx"] }))).toEqual(["axioms"]);
    expect(refusedAt(log({ stage: "proved", axioms: ["propext"], attempts: [attempt] }))).toEqual([]);
    expect(refusedAt(log({ stage: "proved", axioms: [] }))).toEqual([]);
  });

  test("refutationIsOfAGeneralisationAndSaysWhy", () => {
    const refutation = { reason: "fails for q a root of unity" };
    const scope = { stage: "refuted-scope-a", subject: "generalisation" } as const;
    expect(refusedAt(log({ ...scope, refutation }))).toEqual([]);
    expect(refusedAt(log(scope))).toEqual(["refutation"]);
    expect(refusedAt(log({ ...scope, subject: "paper-statement", refutation }))).toEqual(["subject"]);
    expect(refusedAt(log({ refutation }))).toEqual(["refutation"]);
  });

  test("structuralRefutationCitesItsInvariant", () => {
    const refutation = { reason: "the two sides have opposite parity" };
    const structural = { stage: "refuted-structural-b", subject: "generalisation" } as const;
    expect(refusedAt(log({ ...structural, refutation }))).toEqual(["refutation"]);
    expect(refusedAt(log({ ...structural, refutation: { ...refutation, invariant: "Folio.parity_ne" } }))).toEqual([]);
  });

  test("refusesUnknownStagesKeysAndClaims", () => {
    expect(refusedAt({ ...log(), stage: "refuted" })).toEqual(["stage"]);
    expect(refusedAt({ ...log(), claim: "theorem 3" })).toEqual(["claim"]);
    expect(StagedConjectureLogSchema.safeParse({ ...log(), extra: 1 }).success).toBe(false);
  });
});

describe("logging an attempt", () => {
  test("anAttemptMovesConjecturedToAttempted", () => {
    const start = log();
    const once = logAttempt(start, attempt);
    expect(once.stage).toBe("attempted");
    expect(logAttempt(once, attempt).attempts).toHaveLength(2);
    expect(start.attempts).toHaveLength(0);
  });

  test("aSettledResultTakesNoAttempt", () => {
    expect(() => logAttempt(log({ stage: "proved", axioms: [] }), attempt)).toThrow("is proved");
  });
});
