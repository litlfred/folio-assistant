Feature: knot and link census seed check — a pairing SnapPy disagrees with is a candidate, and an unchecked block is never a pass

  @test:pipeline/qa-checkers-misstatement.test.ts::the_knot-link_census_checker::naNoKnot
  Scenario: a block that names no knot or link is not applicable
    Given a block whose prose names no knot, link, braid or nickname
    Then the checker answers n/a

  @test:pipeline/qa-checkers-misstatement.test.ts::the_knot-link_census_checker::warnsOnDisagreement
  Scenario: the 7^2_1 "Whitehead-pair" line is a candidate
    Given a witness in which SnapPy found the nickname's link is not the census name beside it
    Then the checker warns, naming the line and what SnapPy found

  @test:pipeline/qa-checkers-misstatement.test.ts::the_knot-link_census_checker::passesWhenAllAgree
  Scenario: every pairing agreeing is a pass
    Given a witness in which every pairing for the block agrees
    Then the checker passes

  @test:pipeline/qa-checkers-misstatement.test.ts::the_knot-link_census_checker::staleIsNotPass
  Scenario: a block edited since the witness was written is not a pass
    Given a witness written for an earlier hash of the block
    Then the checker warns that the witness is stale

  @test:pipeline/qa-checkers-misstatement.test.ts::the_knot-link_census_checker::missingIsNotPass
  Scenario: a block with no witness, or not in the witness, is not a pass
    Given no witness, or a witness that does not list the block
    Then the checker warns that the block was not checked
