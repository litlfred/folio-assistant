Feature: CompositePublication schema, BIBO/FaBiO JSON-LD node projection, and multi-volume LaTeX assembly

  @test:test/composite-publication.test.ts::CompositePublication_schemas_and_builders::validatesBuildersAndFolioBackwardsCompat
  Scenario: validates compositePublication builders and preserves Folio backwards compatibility
    Given folio manifests with and without compilations
    Then both validate and duplicate part dirs or duplicate compilation ids are rejected

  @test:test/composite-publication.test.ts::CompositePublication_JSON-LD_projection::mapsAllFourKindsAndExpandsOrderedListWithInverseIsPartOf
  Scenario: projects all four kinds to BIBO/FaBiO classes and expands ordered dcterms:hasPart @list plus inverse dcterms:isPartOf
    Given composite publications of kind multi-volume-book, edited-book, proceedings, and anthology
    When projected to JSON-LD and expanded with a JSON-LD 1.1 processor
    Then dcterms:hasPart is an ordered @list of member paper IRIs and each member carries inverse dcterms:isPartOf

  @test:test/composite-publication.test.ts::generateCompositeJsonLd_pipeline::writesAndChecksSiblingJsonLdAndRejectsMissingPart
  Scenario: discovers composite manifests from folio.ts, writes byte-stable .jsonld siblings, and enforces --check
    Given a temporary folio declaring a composite publication over two member papers
    Then generateCompositeJsonLd writes the sibling, passes --check, detects staleness, and reports missing member papers

  @test:test/composite-publication.test.ts::buildCompositePublication_LaTeX_assembly::assemblesUnifiedMultiVolumeTexAndResolvesCrossVolumeRefs
  Scenario: builds unified multi-volume LaTeX with collision-free chapter slugs, cross-volume hyperrefs, glossary retention, and deduplicated macros
    Given three member papers including duplicate introduction chapter directories and an annex chapter with tabLabel
    When buildCompositePublication and generateCompositeMainTex run in compact mode
    Then intra-compilation cross-paper links and refterms become internal LaTeX targets while external paper links stay plain text

  @test:test/composite-publication.test.ts::buildCompositePublication_LaTeX_assembly::flagsConflictingMemberMacrosUnlessOverriddenAndSupportsStitchAndPerVolumeBib
  Scenario: flags conflicting member paper macros unless overridden and supports per-volume bibliography and pdf-stitch modes
    Given two member papers with conflicting macro definitions
    Then buildCompositePublication reports an error until compositePublication.macros overrides it, and pdf-stitch emits pdfpages includepdf directives
