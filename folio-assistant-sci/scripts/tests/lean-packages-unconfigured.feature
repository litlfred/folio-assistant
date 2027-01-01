# schemas/lean-packages.ts warns when the package registry is read before a folio declares its
# packages. Each Scenario names the test that executes it.
Feature: Reading the Lean package registry before it is configured

  @test:scripts/tests/lean-packages-unconfigured.test.ts::lean-packages_unconfigured_guard::a_lookup_before_configuring_warns_exactly_once,_on_stderr
  Scenario: A lookup before configuring warns once
    Given a fresh process where no folio declared its packages
    When three lookups are made
    Then one warning is written to stderr and none to stdout

  @test:scripts/tests/lean-packages-unconfigured.test.ts::lean-packages_unconfigured_guard::iterating_LEAN_PACKAGES_before_configuring_warns
  Scenario: Iterating the list before configuring warns
    Given a fresh process where no folio declared its packages
    When the package list is iterated
    Then a warning says it ran before the packages were declared

  @test:scripts/tests/lean-packages-unconfigured.test.ts::lean-packages_unconfigured_guard::no_warning_once_configured,_even_with_an_empty_list
  Scenario: An empty declared list does not warn
    Given a folio that declares an empty list
    When a lookup is made
    Then nothing is warned
