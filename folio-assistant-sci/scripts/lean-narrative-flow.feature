Feature: lean-narrative-flow — a volume reads as a paper, not a list of formal blocks

  @test:scripts/lean-narrative-flow.test.ts::a_chapter_weaves_its_formal_blocks_into_prose::bracketedFormalBlocksPass
  Scenario: formal blocks with explanation before and after pass
    Given a section where prose precedes a theorem and its proof and follows them, then precedes and follows a definition
    When judgeChapter rules on it
    Then there are no findings

  @test:scripts/lean-narrative-flow.test.ts::a_chapter_weaves_its_formal_blocks_into_prose::adjacentFormalBlocksFail
  Scenario: two definitions in a row, closed by too short a paragraph, fail
    Given a section with prose, two adjacent definitions and a one-sentence paragraph
    When judgeChapter rules on it
    Then the first lacks a follow-up, and the second lacks both a lead-in and a follow-up

  @test:scripts/lean-narrative-flow.test.ts::a_chapter_weaves_its_formal_blocks_into_prose::sectionsGroupedByKindFail
  Scenario: a section titled by block kind fails
    Given a section titled Key results
    When judgeChapter rules on it
    Then it is flagged as grouping blocks by kind

  @test:scripts/lean-narrative-flow.test.ts::a_chapter_weaves_its_formal_blocks_into_prose::listLikeProseFailsAndModuleTablesAreExempt
  Scenario: prose that is mostly a list fails, except in the module table section
    Given a prose block of one sentence and three bullets
    When judgeChapter rules on it in a thread section and in a section labelled -modules
    Then the first is flagged as reading like a list and the second is not
