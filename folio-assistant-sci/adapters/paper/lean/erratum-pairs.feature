Feature: erratum-pairs — every formalised erratum is a pair: the printed statement kept with a cited sorry, the correction proved

  @test:adapters/paper/lean/erratum-pairs.test.ts::erratumPairs::cleanPairPasses
  Scenario: an as-printed declaration with a cited sorry and a proved correction pass
    Given a declaration marked "Erratum: E1.1 (as printed)" closed by sorry with Ref and Erratum lines
    And a declaration marked "Erratum: E1.1 (corrected)" that is proved
    Then no finding is reported

  @test:adapters/paper/lean/erratum-pairs.test.ts::erratumPairs::missingHalfNamed
  Scenario: a correction with no as-printed statement is reported
    Then the finding names as-printed-present

  @test:adapters/paper/lean/erratum-pairs.test.ts::erratumPairs::printedNeedsCitedSorry
  Scenario: an as-printed statement that is proved, or not cited, is reported
    Then it is reported for its missing sorry, Ref line and Erratum line

  @test:adapters/paper/lean/erratum-pairs.test.ts::erratumPairs::correctedMustBeSorryFree
  Scenario: a corrected statement closed by sorry is reported
    Then the finding names corrected-sorry-free

  @test:adapters/paper/lean/erratum-pairs.test.ts::erratumPairs::sorryInCommentIsNotSorry
  Scenario: the word sorry in a comment does not count
    Then a corrected statement whose comment mentions sorry passes

  @test:adapters/paper/lean/erratum-pairs.test.ts::erratumPairs::folioErratumWithoutLeanPairReported
  Scenario: an erratum remark tagged lean with no Lean pair is reported; a prose erratum is not
    Given erratum remarks E2.1 tagged erratum and lean, and E9.9 tagged erratum only
    Then E2.1 is reported missing both halves and E9.9 is not asked for
