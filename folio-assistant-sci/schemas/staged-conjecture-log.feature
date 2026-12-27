Feature: staged-conjecture log — how far a published result's formalisation has got, with the evidence for each stage

  @test:schemas/staged-conjecture-log.test.ts::staged_conjecture_log_schema::acceptsTheSkillsAttempt
  Scenario: the attempt shown in the formalise-literature-result skill is a valid entry
    Given a result at stage "attempted" with the attempt the skill shows
    Then the schema accepts it
    And it accepts an attempt that stopped before Lean ran, with no leanError

  @test:schemas/staged-conjecture-log.test.ts::staged_conjecture_log_schema::stageAgreesWithTheAttempts
  Scenario: conjectured means no attempt and attempted means at least one
    Then the schema accepts "conjectured" with no attempts
    And it refuses "conjectured" with an attempt
    And it refuses "attempted" with no attempts

  @test:schemas/staged-conjecture-log.test.ts::staged_conjecture_log_schema::provedNeedsAxiomsWithoutSorry
  Scenario: a proved result records its axioms, and sorryAx is not one of them
    Then the schema refuses "proved" with no axioms recorded
    And it refuses "proved" with sorryAx among the axioms
    And it accepts "proved" with an empty axiom list

  @test:schemas/staged-conjecture-log.test.ts::staged_conjecture_log_schema::refutationIsOfAGeneralisationAndSaysWhy
  Scenario: only a generalisation is refuted, and the record says why
    Then the schema accepts "refuted-scope-a" of a generalisation with a reason
    And it refuses it with no refutation
    And it refuses it when the subject is the paper's own statement
    And it refuses a refutation on a stage that is not refuted

  @test:schemas/staged-conjecture-log.test.ts::staged_conjecture_log_schema::structuralRefutationCitesItsInvariant
  Scenario: a structural refutation cites the invariant that forbids the statement
    Then the schema refuses "refuted-structural-b" with a reason and no invariant
    And it accepts it once the invariant is named

  @test:schemas/staged-conjecture-log.test.ts::staged_conjecture_log_schema::refusesUnknownStagesKeysAndClaims
  Scenario: a stage outside the five, an unknown key or a malformed claim id is refused
    Then the schema refuses the stage "refuted"
    And it refuses a claim that is not <doc-id>#<kind>:<number>
    And it refuses a record with a key the schema does not declare

  @test:schemas/staged-conjecture-log.test.ts::logging_an_attempt::anAttemptMovesConjecturedToAttempted
  Scenario: logging the first attempt moves a conjectured result to attempted
    Given a conjectured result
    When two attempts are logged
    Then it is "attempted" with 2 attempts and the original record is unchanged

  @test:schemas/staged-conjecture-log.test.ts::logging_an_attempt::aSettledResultTakesNoAttempt
  Scenario: a proved result takes no further attempt
    When an attempt is logged on a proved result
    Then it throws
