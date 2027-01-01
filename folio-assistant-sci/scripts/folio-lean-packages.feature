Feature: the Lean checks read the packages that the folio declares

  @test:scripts/folio-lean-packages.test.ts::the_packages_of_the_folio::duplicateDecls
  Scenario: the duplicate check reads the folio's library
    Given a folio with a package in which two modules declare one name
    When check-duplicate-decls runs in it
    Then it reports that name

  @test:scripts/folio-lean-packages.test.ts::the_packages_of_the_folio::mirrorDrift
  Scenario: the mirror check reads the library and the blocks
    Given a block whose structure has other fields than the library's
    When check-mirror-drift runs in the folio
    Then it reports one drifted pair

  @test:scripts/folio-lean-packages.test.ts::the_packages_of_the_folio::selfDischarging
  Scenario: the instance check reads the folio's library
    Given an instance that proves its class's claim with no hypothesis
    When check-self-discharging-instances runs in the folio
    Then it reports that instance

  @test:scripts/folio-lean-packages.test.ts::the_packages_of_the_folio::noPackageIsAnError
  Scenario: a folio with no package is an error, not a clean result
    When a check runs where no package is declared, or with a package name the folio does not have
    Then it exits 64, says so, and prints no result
