Feature: the paper render tools keep paths and TeX commands inside the folio

  @test:scripts/tests/paper-render-path-containment.test.ts::Paper_render_tools_path_containment_(bean_folio-core-ho43)::proofStatusRefuses
  Scenario: proof_status refuses ../ paper
    When proof_status is given a ../ paper
    Then it is refused

  @test:scripts/tests/paper-render-path-containment.test.ts::Paper_render_tools_path_containment_(bean_folio-core-ho43)::contentBuildRefuses
  Scenario: content_build refuses ../ output_dir, ../ paper and a paper that is not there
    When content_build is given a ../ output directory, a ../ paper and an unknown paper
    Then each is refused

  @test:scripts/tests/paper-render-path-containment.test.ts::Paper_render_tools_path_containment_(bean_folio-core-ho43)::paperRenderRefuses
  Scenario: paper_render_pdf and paper_render_html refuse ../ target
    When paper_render_pdf and paper_render_html are given a ../ target
    Then both are refused

  @test:scripts/tests/paper-render-path-containment.test.ts::Paper_render_tools_path_containment_(bean_folio-core-ho43)::formulaRenderRefuses
  Scenario: formula_render refuses ../ in package names and file/shell TeX primitives in latex
    When formula_render is given a ../ package, an \input and a \write18
    Then each is refused
