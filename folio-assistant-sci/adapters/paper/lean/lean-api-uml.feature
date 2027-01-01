Feature: lean-api-uml — per-package and per-paper Lean API UML consolidation

  @test:adapters/paper/lean/lean-api-uml.test.ts::lean-api-uml::buildsPackageApiModelWithModulesEdgesAndPapers
  Scenario: builds a consolidated Lean API model from the Lean KG shards
    Given a Lean KG with three modules across two papers and one internal import edge
    Then the model lists all modules with kind tallies, top formalized declarations first, internal import edges, and linked papers

  @test:adapters/paper/lean/lean-api-uml.test.ts::lean-api-uml::filtersModelForSinglePaperIncludingDirectImports
  Scenario: filters the package API UML model to a single paper's modules and direct imports
    Given the three-module package API model spanning paper-alpha and paper-beta
    Then paper-alpha's slice includes QOU.Core.A and its imported QOU.Core.B, while paper-beta's slice holds only QOU.Other.C

  @test:adapters/paper/lean/lean-api-uml.test.ts::lean-api-uml::rendersMermaidAndDotWithModuleLinksAndImports
  Scenario: renders Mermaid classDiagram and Graphviz DOT with clickable module links and import arrows
    Given the package API UML model
    Then Mermaid output includes namespace clusters, module classes, import arrows, and click links
    And Graphviz DOT output includes cluster subgraphs, record labels, import edges, and URL links

  @test:adapters/paper/lean/lean-api-uml.test.ts::lean-api-uml::writePagesEmitsPackageAndPerPaperUmlAndIndexesIt
  Scenario: writePages generates package and per-paper Lean API UML files and records them in data/index.json
    Given a published Lean KG fixture
    When writePages runs
    Then uml/api.mmd, uml/api.dot, uml/index.html, and uml/papers/<paper>.{mmd,dot} are written
    And data/index.json carries the folio-lean-api-uml/v1 summary

  @test:adapters/paper/lean/lean-api-uml.test.ts::lean-api-uml::writeLeanApiUmlWorksStandaloneOnDataDir
  Scenario: writeLeanApiUml runs standalone against an ingested data directory
    Given an ingested Lean KG directory
    When writeLeanApiUml runs directly
    Then it returns exact module, edge, and per-paper UML counts
