Feature: model estimates with error — the two-axis status, its decision tables and its SKOS scheme

  @test:schemas/model-estimate.test.ts::estimate_status_decision_tables::outcomesAreTheSchemaEnums
  Scenario: the decision tables produce exactly the statuses the schema allows
    Given the derivation-status and agreement tables of estimate-status.dmn
    Then both use hit policy FIRST
    And the derivation table's outcomes are calibration, derived, conditional, selected and unclassified
    And the agreement table's outcomes are by-construction, within-1-sigma, within-3-sigma, discrepant and not-compared

  @test:schemas/model-estimate.test.ts::estimate_status_decision_tables::dmnAndSyncCopyAgree
  Scenario: the schema's synchronous copy of the tables agrees with the DMN on every combination of facts
    Given every combination of calibration, selection, classification, open hypotheses, observation-is-input and comparison
    And absolute pulls of 0.4, 1, 2.5, 3 and 9.7
    Then the DMN and the synchronous copy give the same derivation status and agreement

  @test:schemas/model-estimate.test.ts::estimate-status_SKOS_scheme::everyStatusIsAConcept
  Scenario: every status is a concept of the estimate-status scheme
    Given the glossary scheme estimate-status.glossary.json
    Then each derivation status has broader "derivation-status"
    And each agreement has broader "agreement"
    And the scheme defines "open" and "selected"

  @test:schemas/model-estimate.test.ts::model_estimate_records::acceptsRecordsWhoseStatusMatchesTheirFacts
  Scenario: records whose stored status matches their facts are accepted
    Given an electron-mass row whose observation is its own calibration input
    Then it is accepted as calibration, by construction
    Given a muon-mass row computed from the inputs with pull 9.70
    Then it is accepted as derived and discrepant, and it is open
    Given a kaon-to-pion row whose fusion pair was selected, with pull 0.002
    Then it is accepted as selected and within 1 sigma

  @test:schemas/model-estimate.test.ts::model_estimate_records::refusesAStatusItsFactsDoNotGive
  Scenario: a status the facts do not give is refused
    Given the muon-mass row labelled calibration although the muon is not an input
    Then it is refused, saying the facts give "derived"

  @test:schemas/model-estimate.test.ts::model_estimate_records::refusesAFloatValue
  Scenario: a value stored as a float is refused
    Given an electron-mass row whose value is a number rather than a decimal string
    Then it is refused
