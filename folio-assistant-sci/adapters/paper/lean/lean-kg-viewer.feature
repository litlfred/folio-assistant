Feature: lean-kg-viewer — static guards on the published viewer's source

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::thirdPartyScriptsPinnedWithSri
  Scenario: every third-party script is version-pinned and carries SRI + crossorigin
    Given the external script tags lean-kg-pages.ts writes into every viewer page
    Then there is at least one
    And each src names an exact x.y.z version
    And each tag has a sha384 or sha512 integrity attribute and crossorigin="anonymous"

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::domPurifyLoaded
  Scenario: DOMPurify is loaded
    Then one external script is DOMPurify's dist/purify.js or purify.min.js

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::innerHtmlOnlyFromPurify
  Scenario: innerHTML is assigned only from DOMPurify's output
    Given the sources of viewer.js and lean-decl.js
    Then viewer.js assigns no innerHTML
    And lean-decl.js assigns innerHTML exactly once, from purify.sanitize(
    And neither uses an outerHTML assignment, insertAdjacentHTML or document.write

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::declRendererLoadsTheSamePinnedFiles
  Scenario: the declaration renderer loads only the pinned files the pages load, with SRI
    Given the source of lean-decl.js
    Then every script it may load is one the viewer pages load, at the same version and integrity
    And it sets the integrity on the script it adds

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::fallsBackToTextWithoutPurify
  Scenario: without DOMPurify the viewer falls back to text, not raw HTML
    Given the source of lean-decl.js, which holds the viewer's sanitising helpers
    Then it renders HTML only when both window.marked and window.DOMPurify exist
    And otherwise it sets the node's textContent

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::blockBadgeOpensThePaperWhenPaperBaseIsSet
  Scenario: a block badge opens the rendered paper when config.json names paperBase
    Given the source of viewer.js
    Then with config.paperBase a block links to <root><paperBase><paper>/#<label>
    And every block href passes through safeHref

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::treeHidesEmptyModulesAndListsBlocksApart
  Scenario: the module list hides empty modules and lists block files apart from the libraries
    Given the source of viewer.js
    Then a module with no declarations is listed only when the reader asks for empty modules
    And the library tree holds only modules that are not a block's own Lean file
    And block files are listed under "Formalized blocks"

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::declStatusNamesWhatTheDeclarationEstablishes
  Scenario: a declaration's status chip says what it establishes, in the paper's words
    Given a declaration node's build status, recorded axioms and formalized blocks
    Then a failed build reads "does not build"
    And no recorded axioms reads "status not recorded"
    And a sorryAx axiom reads "pending (sorry)"
    And a declaration formalizing a conj: block reads "conjecture", and a hyp: block "named hypothesis"
    And axioms beyond propext, Classical.choice and Quot.sound read "proved from named axioms", listing them
    And otherwise it reads "proved"

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::declCardShowsTheStatusChipAndBlockTitles
  Scenario: the declaration card shows the status chip and each formalized block's title
    Given the source of lean-decl.js
    Then the card's first row carries the status chip, styled by its state
    And a formalized block's badge reads "<label>: <title>" when the block has a title
    And a node with boundary: true gets an "archimedean step" badge

  @test:adapters/paper/lean/lean-kg-viewer.test.ts::lean-kg-viewer::treeOffersAPendingOnlyView
  Scenario: the module tree offers a "pending only" view
    Given the source of viewer.js
    Then when any module has pending declarations, a toggle lists only those modules
    And the toggle says how many sorry declarations there are, in how many modules
