Feature: qa-checkers-knuth — Knuth–Larrabee–Roberts mathematical micro-grammar and subscript-depth QA audit

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-no-adjacent-formulas::commaAdjacentFormulasFails
  Scenario: two inline formulas separated only by a comma fail (§1.1)
    Given a .md line "Consider $S_q$, $q < p$."
    When checkKnuthNoAdjacentFormulas checks it
    Then it fails

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-no-adjacent-formulas::wordSeparatedFormulasPasses
  Scenario: inline formulas separated by an English word pass (§1.1)
    Given a .md line "Consider $S_q$, where $q < p$, and let $x = 1$."
    When checkKnuthNoAdjacentFormulas checks it
    Then it passes

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-no-adjacent-formulas::serialConjunctionListPasses
  Scenario: a three-item serial conjunction list with 'and' passes
    Given a .md line "The generators $x$, $y$, and $z$ commute."
    When checkKnuthNoAdjacentFormulas checks it
    Then it passes

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-no-logic-shorthand-in-prose::bareUnicodeLogicInProseFails
  Scenario: bare ∀ or ⇒ inside English prose fails (§1.3)
    Given a .md line "This holds ∀ positive integers n ⇒ convergence."
    When checkKnuthNoLogicShorthandInProse checks it
    Then it fails

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-no-logic-shorthand-in-prose::logicInsideMathDelimitersPasses
  Scenario: \forall and \Rightarrow enclosed inside TeX math mode pass (§1.3)
    Given a .md with inline "$\forall x \in X$" and display "$$\alpha \Rightarrow \beta$$"
    When checkKnuthNoLogicShorthandInProse checks it
    Then it passes

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-that-clause-hygiene::weHaveThatFails
  Scenario: 'We have that' in mathematical prose fails (§1.8)
    Given a .md line "We have that $x = y$ for every generator."
    When checkKnuthThatClauseHygiene checks it
    Then it fails

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-that-clause-hygiene::colonAfterBareVerbBeforeDisplayFails
  Scenario: ungrammatical 'let:' immediately preceding a display fails (§1.23)
    Given a .md ending a line with "If $C$ and $P$ are subsets, let:" before "$$L(C, P) = 0.$$"
    When checkKnuthThatClauseHygiene checks it
    Then it fails

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-that-clause-hygiene::cleanThatAndDisplayLeadInPasses
  Scenario: 'Assume that' and grammatical display lead-ins without a bare-verb colon pass (§1.8, §1.23)
    Given a .md with "Assume that $A$ is a group, and define" before "$$L(A) = 1.$$"
    When checkKnuthThatClauseHygiene checks it
    Then it passes

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-subscript-depth-budget::thirdLevelNestedSubscriptFails
  Scenario: third-level nested subscript x_{i_{j_k}} fails (§1.15, §20)
    Given a .md containing "$x_{i_{j_k}}$"
    When checkKnuthSubscriptDepthBudget checks it
    Then it fails

  @test:scripts/tests/qa-checkers-knuth.test.ts::knuth-subscript-depth-budget::flatOrTwoLevelSubscriptPasses
  Scenario: flat set membership and at-most-two-level subscripts pass (§1.15, §20)
    Given a .md containing "$x \in X$" and "$q_{0, k}$" and "$x_{i_1}$"
    When checkKnuthSubscriptDepthBudget checks it
    Then it passes
