import { describe, expect, test } from "bun:test";
import { checkPairs, folioErratumIds, parseLean } from "./erratum-pairs.ts";

const printed = (id: string, body: string) => `/-- The lemma, as printed.\nErratum: ${id} (as printed). -/\ntheorem foo_as_printed : 1 = 2 := by\n${body}\n`;
const corrected = (id: string, body: string) => `/-- The lemma, corrected.\nErratum: ${id} (corrected). -/\ntheorem foo_corrected : 1 = 1 := by\n${body}\n`;
const OK_PRINTED = "  -- Ref: [paper] Lemma 1\n  -- Erratum: E1.1 (as printed). False.\n  sorry";

describe("erratumPairs", () => {
  test("cleanPairPasses", () => {
    const d = parseLean(printed("E1.1", OK_PRINTED) + corrected("E1.1", "  rfl"), "A.lean");
    expect(d.map((x) => [x.id, x.role, x.name])).toEqual([["E1.1", "as printed", "foo_as_printed"], ["E1.1", "corrected", "foo_corrected"]]);
    expect(checkPairs(d)).toEqual([]);
  });

  test("missingHalfNamed", () => {
    const f = checkPairs(parseLean(corrected("E1.1", "  rfl"), "A.lean"));
    expect(f.map((x) => x.rule)).toEqual(["as-printed-present"]);
  });

  test("printedNeedsCitedSorry", () => {
    const f = checkPairs(parseLean(printed("E1.1", "  rfl") + corrected("E1.1", "  rfl"), "A.lean"));
    expect(f.map((x) => x.rule)).toEqual(["as-printed-sorry", "as-printed-sorry", "as-printed-sorry"]);
  });

  test("correctedMustBeSorryFree", () => {
    const f = checkPairs(parseLean(printed("E1.1", OK_PRINTED) + corrected("E1.1", "  sorry"), "A.lean"));
    expect(f.map((x) => x.rule)).toEqual(["corrected-sorry-free"]);
  });

  test("sorryInCommentIsNotSorry", () => {
    const f = checkPairs(parseLean(printed("E1.1", OK_PRINTED) + corrected("E1.1", "  -- no sorry here\n  rfl"), "A.lean"));
    expect(f).toEqual([]);
  });

  test("folioErratumWithoutLeanPairReported", () => {
    const ids = folioErratumIds([
      `remark({ title: "Erratum E2.1, formalised", tags: ["erratum", "lean"] })`,
      `remark({ title: "Erratum E9.9, formalised", tags: ["erratum"] })`,
    ]);
    expect(ids).toEqual(["E2.1"]);
    expect(checkPairs([], ids).map((x) => x.rule)).toEqual(["as-printed-present", "corrected-present"]);
  });
});
