/**
 * Unit and Gherkin-linked tests for `pipeline/qa-checkers-knuth.ts`
 * (`knuth-no-adjacent-formulas`, `knuth-no-logic-shorthand-in-prose`,
 * `knuth-that-clause-hygiene`, `knuth-subscript-depth-budget`).
 */
import { describe, test, expect } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  KNUTH_AUTOMATED_CHECKERS,
  checkKnuthNoAdjacentFormulas,
  checkKnuthNoLogicShorthandInProse,
  checkKnuthSubscriptDepthBudget,
  checkKnuthThatClauseHygiene,
} from "../../pipeline/qa-checkers-knuth.ts";

const DIR = mkdtempSync(join(tmpdir(), "qa-knuth-"));
let seq = 0;
function tmp(name: string, contents: string): string {
  const p = join(DIR, `${seq++}-${name}`);
  writeFileSync(p, contents);
  return p;
}

describe("knuth-no-adjacent-formulas", () => {
  test("commaAdjacentFormulasFails", () => {
    const md = tmp("adj-bad.md", "Consider $S_q$, $q < p$.\n");
    const res = checkKnuthNoAdjacentFormulas(md);
    expect(res.result).toBe("fail");
    expect(res.hits.length).toBe(1);
    expect(KNUTH_AUTOMATED_CHECKERS["knuth-no-adjacent-formulas"]!({ md }).result).toBe("fail");
  });

  test("wordSeparatedFormulasPasses", () => {
    const md = tmp(
      "adj-good.md",
      "Consider $S_q$, where $q < p$, and let $x = 1$.\n",
    );
    expect(checkKnuthNoAdjacentFormulas(md).result).toBe("pass");
  });

  test("serialConjunctionListPasses", () => {
    const md = tmp(
      "adj-serial.md",
      "The generators $x$, $y$, and $z$ commute.\n",
    );
    expect(checkKnuthNoAdjacentFormulas(md).result).toBe("pass");
  });
});

describe("knuth-no-logic-shorthand-in-prose", () => {
  test("bareUnicodeLogicInProseFails", () => {
    const md = tmp(
      "logic-bad.md",
      "This holds ∀ positive integers n ⇒ convergence.\n",
    );
    const res = checkKnuthNoLogicShorthandInProse(md);
    expect(res.result).toBe("fail");
    expect(res.hits.length).toBe(1);
  });

  test("logicInsideMathDelimitersPasses", () => {
    const md = tmp(
      "logic-good.md",
      "For every element we write $\\forall x \\in X$ and display\n$$\n\\alpha \\Rightarrow \\beta.\n$$\n",
    );
    expect(checkKnuthNoLogicShorthandInProse(md).result).toBe("pass");
  });
});

describe("knuth-that-clause-hygiene", () => {
  test("weHaveThatFails", () => {
    const md = tmp(
      "that-bad.md",
      "We have that $x = y$ for every generator.\n",
    );
    expect(checkKnuthThatClauseHygiene(md).result).toBe("fail");
  });

  test("colonAfterBareVerbBeforeDisplayFails", () => {
    const md = tmp(
      "colon-bad.md",
      "If $C$ and $P$ are subsets, let:\n$$\nL(C, P) = 0.\n$$\n",
    );
    expect(checkKnuthThatClauseHygiene(md).result).toBe("fail");
  });

  test("cleanThatAndDisplayLeadInPasses", () => {
    const md = tmp(
      "colon-good.md",
      "Assume that $A$ is a group, and define\n$$\nL(A) = 1.\n$$\nWe have $x = y$ because the kernel vanishes.\n",
    );
    expect(checkKnuthThatClauseHygiene(md).result).toBe("pass");
  });
});

describe("knuth-subscript-depth-budget", () => {
  test("thirdLevelNestedSubscriptFails", () => {
    const md = tmp(
      "sub-bad.md",
      "Define the nested subsequence element $x_{i_{j_k}}$ in the limit.\n",
    );
    expect(checkKnuthSubscriptDepthBudget(md).result).toBe("fail");
  });

  test("flatOrTwoLevelSubscriptPasses", () => {
    const md = tmp(
      "sub-good.md",
      "Draw $x \\in X$ with parameter $q_{0, k}$ and boundary $x_{i_1}$.\n",
    );
    expect(checkKnuthSubscriptDepthBudget(md).result).toBe("pass");
  });
});
