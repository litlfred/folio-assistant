Feature: a classification scheme read from a printed schedule

  @test:schemas/classification-scheme.test.ts::the_LCC_Class_Q_entry::validates
  Scenario: the Library of Congress Class Q scheme validates
    Given the scheme file in library/corpus/lcc-class-q-2024
    When it is parsed with the classification scheme schema
    Then it validates
    And it has no structural findings

  @test:schemas/classification-scheme.test.ts::the_LCC_Class_Q_entry::knotTheoryPath
  Scenario: knot theory sits under topology in mathematics
    When the path to QA612.2 is taken
    Then it runs Mathematics, Geometry, Topology, Algebraic topology, Low-dimensional topology, Knot theory

  @test:schemas/classification-scheme.test.ts::structureFindings::reportsBrokenTrees
  Scenario: a broken tree is reported
    Given a scheme with a duplicate id, a parent that does not exist and a cycle
    When its structure is checked
    Then each defect is reported
