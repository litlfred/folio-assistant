Feature: paper-preamble.tex multi-volume Part styling, paper-latex-build composite flags, and content_build path containment

  @test:scripts/tests/paper-composite-build.test.ts::Composite_publication_LaTeX_support_in_folio-assistant-sci::declaresCompositeInputsOnPaperLatexBuildTool
  Scenario: paper-latex-build Tool node validates and declares composite build flags
    When the science layer's tools graph is loaded with an absolute base IRI
    Then paper-latex-build declares --composite, --generate-main, --main-out, and --render-mode

  @test:scripts/tests/paper-composite-build.test.ts::Composite_publication_LaTeX_support_in_folio-assistant-sci::refusesEscapedMainOutAndMissingCompositeManifest
  Scenario: content_build enforces path containment on main_out and composite manifests
    When content_build is given an escaping main_out, an escaping composite slug, or an absent composite manifest
    Then every invalid invocation is refused

  @test:scripts/tests/paper-composite-build.test.ts::Composite_publication_LaTeX_support_in_folio-assistant-sci::stylesPartHeadingsAndVolumePartTocBookmarksInPreamble
  Scenario: paper-preamble.tex styles \part display headings and defines \volumepart ToC and bookmark entries
    Given adapters/paper/latex/paper-preamble.tex
    Then it styles \part via \titleformat{\part}[display] and defines \volumepart with labeled and unlabeled part ToC entries
