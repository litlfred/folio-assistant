Feature: lean-kg-pages — the Lean KG's thin pages and declaration nodes

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::declStemKeepsSafeNamesAndEscapesTheRest
  Scenario: a declaration's file stem is its name, made safe as a path segment
    Given Lean names with ASCII, guillemets, a leading dot, an astral character and 300 characters
    Then safe characters are kept, every other code point is written ~<hex>~
    And a stem never exceeds 180 characters, a cut one ending in a hash of the name

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::declStemMatchesTheBrowserCopy
  Scenario: the browser's declStem gives the same stem as the publisher's
    Given lean-decl.js evaluated with a stub window
    Then its declStem equals lean-kg-pages.ts declStem on every sample name

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::citedResultsReadsTheDocCommentLine
  Scenario: the cited results a doc comment states are read from its "Cited result:" line
    Then one or several claim ids are read, separated by commas, semicolons or "and"
    And a claim's anchor on its library page is real-<id with every other character as ->

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::routeToPathTurnsOldRoutesIntoPages
  Scenario: an old viewer route becomes a page path
    Then #/m/<M>/<decl> becomes m/<M>/#<decl>, under a sibling's ../<pkg>/ too
    And an absolute link is left as it is

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::writesThinPagesThatDeclareTheirNodes
  Scenario: every viewer page is a thin page that declares its node
    Given a published viewer over two modules and one module that did not build
    Then the home page, each module page and each paged declaration page is under 6 KB
    And each declares its node in RDFa and in a JSON-LD stub that agree, and carries the lean-kg-page config
    And no declaration content is written into a page
    And a declaration that neither formalizes a block nor cites a result has no page

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::theDeclarationNodeIsTheRenderedDeclaration
  Scenario: the declaration node holds the rendered declaration and its facts
    Then it holds the signature with its links as page paths relative to the node, the module, the build status and the axioms recorded
    And each formalized block and each cited result carries an href relative to the node
    And the axioms file is kept beside the data

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::indexAndNamesCarryPagesAndStems
  Scenario: the index names each module's page and the names list each paged declaration's stem
    Then index.json modules carry page, and index.json says which declarations are paged
    And a paged declaration's names.json row carries its stem as a fourth element

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::declPagesAllAndNone
  Scenario: --decl-pages all pages every declaration, none pages none

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-axioms::parseAxiomsReadsDependsAndNone
  Scenario: lean-axioms reads Lean's #print axioms answers
    Then a wrapped "depends on axioms" list, "does not depend on any axioms" and sorryAx are read by name
    And names are written with guillemets where a component is not a plain identifier

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::boundaryModulesFlagTheirDeclarations
  Scenario: declarations in the folio's archimedean-step modules are flagged
    Given --boundary-modules names module roots such as QOU.Transcendental
    Then a declaration in one of those modules, or below one, gets boundary: true on its node
    And a module that only shares a name prefix is not flagged
    And without the option no node carries boundary

  @test:adapters/paper/lean/lean-kg-pages.test.ts::lean-kg-pages::indexCountsPendingDeclarationsPerModule
  Scenario: index.json counts, per module, the declarations that still depend on sorry
    Given a recorded axioms file in which two declarations of QOU.A use sorryAx
    Then QOU.A carries pending: 2 and QOU.B carries no pending
    And without an axioms file no module carries pending
