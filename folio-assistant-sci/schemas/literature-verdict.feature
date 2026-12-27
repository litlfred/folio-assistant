Feature: literature-formalisation verdict — the record of a two-part round trip, and when it goes stale

  @test:schemas/literature-verdict.test.ts::literature_verdict_schema::acceptsTheSkillsExample
  Scenario: the example of the formalise-literature-result skill is a valid verdict
    Given the verdict node shown in the skill, with real sha256 hashes
    Then the schema accepts it

  @test:schemas/literature-verdict.test.ts::literature_verdict_schema::rejectsUnknownVerdictsKeysAndBadHashes
  Scenario: a verdict outside the four, an unknown key, a malformed hash or claim id is refused
    Then the schema refuses a statement verdict "close"
    And it refuses a record with a key the schema does not declare
    And it refuses an axioms hash that is not sha256 followed by 64 hex digits
    And it refuses a claim that is not <doc-id>#<kind>:<number>

  @test:schemas/literature-verdict.test.ts::literature_verdict_staleness::freshWhenEveryHashMatches
  Scenario: a verdict whose three hashes match is fresh
    Given the current statement, signature and axioms hashes equal the recorded ones
    Then the verdict is not stale
    And the axioms hash ignores order, duplicates and trailing space

  @test:schemas/literature-verdict.test.ts::literature_verdict_staleness::axiomChangeInvalidatesOnlyTheResult
  Scenario: a change to what the proof rests on makes only the result verdict stale
    Given the axioms gain a named hypothesis
    Then the verdict is stale on axioms and invalidates the result only

  @test:schemas/literature-verdict.test.ts::literature_verdict_staleness::statementOrSignatureChangeInvalidatesBoth
  Scenario: a change to the elaborated statement invalidates both verdicts
    Given the signature hash changes
    Then the verdict invalidates the statement and the result

  @test:schemas/literature-verdict.test.ts::literature_verdict_staleness::aHashNotComputedIsStale
  Scenario: a hash the caller could not compute counts as changed
    Given no axioms hash is supplied
    Then the axioms hash is reported as changed
