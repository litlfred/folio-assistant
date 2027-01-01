Feature: lean-subkgs — one Lean sub-KG viewer per Lake package, read from the folio's declarations

  @test:adapters/paper/lean/lean-subkgs.test.ts::leanSubkgs::rootsAreLibNamesAndGlobHeads
  Scenario: a package's roots are its lean_lib names and the heads of its globs
    Then a lakefile with lib QOU and globs QOU.+ and MathlibExt.+ has roots MathlibExt and QOU

  @test:adapters/paper/lean/lean-subkgs.test.ts::leanSubkgs::localPackagesListedRemoteSkipped
  Scenario: every local-path require is a package; a remote require is not
    Given a root lakefile requiring Mathlib from git and two folio packages by path
    Then both folio packages are listed, each with its declared route

  @test:adapters/paper/lean/lean-subkgs.test.ts::leanSubkgs::missingViewerNamedWithRoute
  Scenario: a package with no declared viewer is named, with the route to declare
    Given only the first package has a lean directory with a visualiser
    Then the second is reported, with en/lean/<package>/index.html as the route to declare

  @test:adapters/paper/lean/lean-subkgs.test.ts::leanSubkgs::noLeanTypologyIsNoViewer
  Scenario: a directory without the lean typology does not count as a viewer
    Then both packages are reported missing

  @test:adapters/paper/lean/lean-subkgs.test.ts::leanSubkgs::storeMembershipByRootPrefix
  Scenario: the store holds a package when a module is a root or under it
    Then A.Foo is in package A and AB.Foo is not

  @test:adapters/paper/lean/lean-subkgs.test.ts::leanSubkgs::placeholderSaysStoreBehind
  Scenario: a package the store lacks gets a placeholder that links its source and invents nothing
    Then the page says the store has not been rendered since the package was added
    And it links the package's source tree
