Feature: stage-own-docs — stage reader-facing docs into site-source and guide forwards into _site

  @test:scripts/stage-own-docs.test.ts::stageOwnDocsSource_stages_reader-facing_docs_into_site-source::copiesGuidesAndAssetsExcludesSourceAndMeta
  Scenario: stageOwnDocsSource copies guides and assets under folio-assistant-sci/ and excludes source and metadata
    Given an instance with docs/guides/*.md, docs/assets/img/tutorial/*.png, and docs/source, site, wireframes, _data, index.md, docs.json
    When stageOwnDocsSource stages docs into site-source
    Then docs/guides/*.md and docs/assets/** land under site-source/folio-assistant-sci/
    And index.md, docs.json, README.md, source/, site/, wireframes/, and _data/ are excluded
    And site-source/folio-assistant-sci/guides/index.md is generated with title "Authoring guides" and has_children true

  @test:scripts/stage-own-docs.test.ts::stageOwnDocsSource_stages_reader-facing_docs_into_site-source::parsesGuideFrontMatterWithFallback
  Scenario: readGuideFrontMatter extracts title and nav_order or falls back to the slug
    When front matter carries title and nav_order
    Then readGuideFrontMatter returns the parsed title and numeric navOrder
    And markdown without front matter falls back to the slug and order 999

  @test:scripts/stage-own-docs.test.ts::stageOwnDocsSite_writes_guide_forwarding_pages_and_release-IRI_library_files::writesForwardsWithoutOverwritingExistingPages
  Scenario: stageOwnDocsSite writes forwarding HTML pages under guides/ without overwriting existing pages
    Given a built site containing folio-assistant-sci/guides/*.html and an existing guides/existing.html
    When stageOwnDocsSite runs on the built site
    Then guides/writing-a-paper.html and guides/publishing-to-github-pages.html forward to ../folio-assistant-sci/guides/*.html
    And nested guides compute their exact relative target path
    And guides/existing.html is left untouched
    And release-IRI v0/library/** artefacts are staged when absent

  @test:scripts/stage-own-docs.test.ts::stageOwnDocsSite_writes_guide_forwarding_pages_and_release-IRI_library_files::cliValidatesArgumentsAndRunsBothModes
  Scenario: CLI validates flags and runs --source and --site modes cleanly
    When runCli is called with missing, conflicting, or unknown flags
    Then it exits with code 2
    When runCli is called with --source or --site and --root
    Then it stages the files and exits with code 0

  @test:scripts/stage-own-docs.test.ts::tutorial_handle_and_broken-link_refusal_guards::enforcesLinksRefuseAndFictionalTutorialHandles
  Scenario: index.config.json refuses broken links and docs/source carries zero real-world short tutorial handles
    Given index.config.json and every .md, .ts, and .html source under docs/source/
    When the standalone site configuration and tutorial prose sources are inspected
    Then the folio-assistant-sci site build keeps links set to "refuse"
    And zero occurrences of alice.github.io, bob.github.io, student.github.io, or github.com/alice|bob|student/ appear

  @test:scripts/stage-own-docs.test.ts::tutorial_handle_and_broken-link_refusal_guards::wiresInteractiveBpmnTaskPanelsIntoBuiltGuideHtml
  Scenario: stageOwnDocsSite wires interactive Knowledge-Graph BPMN task panels onto guide diagrams
    Given a built site containing en/cat-harness/processes/task-panel.css, task-panel.js, authoring-a-paper.tasks.json, and a guide page with a bpmn-figure drawing
    When stageOwnDocsSite runs on the built site
    Then the bpmn-figure is wrapped in a pt-diagram pointing data-panel at authoring-a-paper.tasks.json
    And task-panel.css and task-panel.js are linked once without duplicating on re-runs

  @test:scripts/stage-own-docs.test.ts::tutorial_sketched_paper_manifests,_proof_blocks,_BPMN_links,_and_bold_LaTeX_block_titles::validatesTutorialSketchedTsManifestsProofBlocksAndConstraints
  Scenario: every sketched .ts manifest, separate proof block, .md cross-ref, and Lean declaration in the tutorial passes strict Zod and constraint rules
    Given the fenced .ts, .md, and .lean snippets in docs/source/guides-writing-a-paper/
    When each manifest is evaluated through the real paper, chapter, section, prose, example, and mathpaper builders and strict Zod schemas
    Then zero unknown fields are stripped and every provable links bidirectionally to a dedicated proof block
    And all core and mathpaper constraint rules pass with zero errors and zero warnings

  @test:scripts/stage-own-docs.test.ts::tutorial_sketched_paper_manifests,_proof_blocks,_BPMN_links,_and_bold_LaTeX_block_titles::enforcesBoldTheoremHeadTitlesAndCompleteBpmnProcessSkillLinks
  Scenario: paper-preamble.tex keeps block titles bold and the-end-to-end-workflow.md links every BPMN process and skill
    Given adapters/paper/latex/paper-preamble.tex, collab/processes/content/authoring-a-paper.bpmn, and the-end-to-end-workflow.md
    Then both condensed and condenseddef theorem styles specify bold thmnote headers without normalfont overrides
    And every skill and subprocess in authoring-a-paper.bpmn plus formalized-publication-authoring is linked in the-end-to-end-workflow.md
