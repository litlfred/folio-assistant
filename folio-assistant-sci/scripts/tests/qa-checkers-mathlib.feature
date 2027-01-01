Feature: the Mathlib reuse and contribute checkers warn on candidates and never pass an unchecked block

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::noLeanIsNa
  Scenario: n/a when the block has no Lean sibling
    Then both axes give "n/a" for a block with no .lean

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::cleanPasses
  Scenario: pass when the witness covers the Lean and flags nothing
    Then reuse passes

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::uncoveredWarns
  Scenario: warn, never pass, when the witness does not cover the Lean
    Then the result is "warn"

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::staleWarns
  Scenario: warn when the Lean changed since the witness
    Then the result is "warn" and the hit says the Lean "changed since"

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::noIndexMakesReuseUnknown
  Scenario: reuse is unknown, not absent, without a Mathlib index
    Then reuse warns and contribute still passes

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::eachAxisReadsOnlyItsSignals
  Scenario: each axis reads only its own signals
    Given a theorem flagged pure-unplaced
    Then reuse passes and contribute warns

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::verdictSettlesSignal
  Scenario: a current verdict settles a signal
    Given a mathlib-name signal with a reuse verdict "no"
    Then reuse passes

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::openProposalWarnsWithRoute
  Scenario: an open proposal warns and names the Mathlib route
    Given a reuse verdict "yes" with route sq_pos_of_pos
    Then reuse warns and the hit names sq_pos_of_pos

  @test:scripts/tests/qa-checkers-mathlib.test.ts::checkMathlibAxis::doneIsNotOpen
  Scenario: a done verdict is not an open proposal
    Given a reuse verdict "done"
    Then reuse passes
