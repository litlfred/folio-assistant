Feature: parseLeanDecls — the parser behind the mirror-drift audit

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::readsFieldsAndNamespace
  Scenario: reads fields and the enclosing namespace
    Given structure MassIdentity with three fields in namespace QOU.Torsion
    Then its name is QOU.Torsion.MassIdentity and the three fields are listed in order

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::instanceImplicitFieldsCount
  Scenario: instance-implicit fields count, and their brackets are stripped
    Given a structure with fields M, [topM : TopologicalSpace M] and n
    Then the fields are M, topM and n

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::namedSectionKeepsNamespace
  Scenario: a named section does not corrupt the namespace of later declarations
    Given a named section closed inside namespace QOU and a declaration after it
    Then that declaration still belongs to QOU

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::anonymousSectionPopped
  Scenario: an anonymous section is popped too
    Given an unnamed section closed inside a namespace and a declaration after it
    Then that declaration still belongs to the namespace

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::commentsAreNotFields
  Scenario: docstring and comment lines are not read as fields
    Given a structure whose docstrings and comments contain colons
    Then only its real fields are listed

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::extendsCaptured
  Scenario: extends is captured, on the head line and wrapped onto the next
    Given one extends clause on the head line and one wrapped onto the next line
    Then both parents are recorded

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::dedentClosesBody
  Scenario: a dedented declaration closes the previous body
    Given a structure followed by a declaration at the left margin
    Then the structure takes no field from what follows

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::classesAndNestedNamespaces
  Scenario: classes are parsed like structures, and nested namespaces concatenate
    Given a class inside two nested namespaces
    Then it is read as a class under the joined namespace

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::fieldOrderIsSignificant
  Scenario: field order is significant — a reordering is drift, not a match
    Given the same fields in two different orders
    Then the two field lists are not equal

  @test:scripts/tests/check-mirror-drift.test.ts::parseLeanDecls::recordsHeadLine
  Scenario: records the head line so a finding can be clicked to source
    Given a structure that does not start on the first line
    Then the line of its head is recorded

  @test:scripts/tests/check-mirror-drift.test.ts::extendsComparison::universeLevelsIgnored
  Scenario: explicit universe levels on a parent are not a difference
    Given one parent written with and without explicit universe levels
    Then both reduce to the same parent name

  @test:scripts/tests/check-mirror-drift.test.ts::extendsComparison::differentParentShows
  Scenario: a different parent, or a different arity, still shows
    Given a structure with another parent, and one with a second parent
    Then neither parent list equals the first

  @test:scripts/tests/check-mirror-drift.test.ts::regimeDetection::realFieldIsArchimedean
  Scenario: a real-typed field marks the declaration archimedean
    Given a field of real type
    Then the declaration is marked archimedean

  @test:scripts/tests/check-mirror-drift.test.ts::regimeDetection::genericRingFieldIsNot
  Scenario: the same field over a generic ring does not
    Given the same field over a ring R
    Then the declaration is not marked archimedean

  @test:scripts/tests/check-mirror-drift.test.ts::regimeDetection::fieldNameIsNotEvidence
  Scenario: the field NAME is not evidence — only the type after the colon
    Given a field whose name mentions the reals but whose type does not
    Then the declaration is not marked archimedean

  @test:scripts/tests/check-mirror-drift.test.ts::regimeDetection::namedRealTypesCount
  Scenario: `Real` and `LinearOrderedField` count, matching the corpus regex
    Given fields typed by Real or over a LinearOrderedField
    Then the declaration is marked archimedean

  @test:scripts/tests/check-mirror-drift.test.ts::regimeDetection::archimedeanBinderCounts
  Scenario: an archimedean binder on the head line marks it too
    Given a real-typed binder on the head line
    Then the declaration is marked archimedean
