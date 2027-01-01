Feature: the mathpaper vocabulary module keeps the harness's vocabulary contract

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::isModuleAdapterNames
  Scenario: is the module the adapter node names
    Given the content-adapter node content-adapters/mathpaper.json
    Then its vocabulary is "schemas/mathpaper-vocabulary.ts"

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::typesDeclaredKindsKeepsContract
  Scenario: types exactly the kinds this layer declares, and keeps the contract
    Given the kinds of the block-kind nodes whose adapter is mathpaper
    When readVocabulary reads the mathpaper module
    Then its schemas are exactly those kinds
    And its constraint rules are lean-file-exists, lean-stub-conjecture-kind-check, mathpaper-md-exists, proof-of-provable-prefix, proof-sketch, proof-sketch-candidate, provable-lean-warning, provable-narrative-proof and result-trichotomy

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::buildersBuildAcceptedRefuseWrongLabel
  Scenario: each builder builds a block its schema accepts, and a label of the wrong kind is refused
    Then theorem({label "thm:x"}) has kind "theorem"
    And proof({of "thm:x"}) is of "thm:x"
    And definition({label "def:widget"}) has the lean ref "qou:QOU.Widget"
    And lemma({label "thm:x"}) throws
    And every builder's name is a declared kind

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::conjectureClassificationRejectsConflicts
  Scenario: conjecture() supports formal | identification classification and rejects conflicts
    Then a bare conjecture has kind "conjecture" and no conjectureKind
    And a conjecture with conjectureKind "formal" keeps it
    And a conjecture with formality "identification" gets conjectureKind "identification" and keeps the formality
    And conjectureKind "formal" with formality "identification" throws "conflicting conjectureKind"
    And conjectureKind "speculative" throws

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::contributesLeanConstraintContext
  Scenario: contributes the Lean constraint context its rules read (bean saqd)
    Given a temporary repo with ch/def-a.lean and lake/Pkg/Deep/Widget.lean
    When constraintContext is built for the repo and asked for block def-a in ch
    Then its leanContent is the content of def-a.lean
    And for block def-b, which has no .lean, leanContent is undefined
    And lakeTreeContainsBasename finds Widget.lean under lake
    And it finds neither Gadget.lean under lake nor Widget.lean under a root that does not exist

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::flagsProvableWithoutNarrativeProof
  Scenario: warns on a theorem, lemma, proposition or corollary with no narrative proof
    Given a provable thm:x in a document whose labels include prf:x
    Then provable-narrative-proof finds no gap
    And a provable whose proofs[] names a proof block in the document has no gap
    And a provable whose .md opens a paragraph with **Proof.** or *Proof sketch.* has no gap
    And a provable with none of these gets a warning naming the proof block to add
    And a proofs[] entry that names no block in the document is reported in the warning
    And the rule applies to theorem, lemma, proposition and corollary

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::marksProofSketchesAndLeanVerified
  Scenario: a proof sketch is marked and warned, a sketch-like proof is queued for review, and Lean verified means sorry-free
    Then proof({sketch true}) keeps sketch true and proof-sketch warns "proof sketch"
    And a proof with no sketch flag gets no proof-sketch warning
    And proof-sketch-candidate flags "Straightforward." and a proof that says "sketch"
    And it does not flag a written-out argument, nor a proof whose sketch flag is already decided
    And proof({citedSteps}) keeps the external works its steps rest on and refuses an empty cite
    And isLeanVerified holds for validation "leanok" and for sorryFree true
    And it fails for validated, axioms_only, stub, not_checked and a missing Lean ref

  @test:schemas/mathpaper-vocabulary.test.ts::the_mathpaper_vocabulary_module::enforcesResultTrichotomy
  Scenario: every result is proved here, a tracked conjecture, or provedIn an external work
    Then a theorem with a statement, a proof block prf:x and a lean.ref has no gap
    And a lemma with provedIn naming a bib key has no gap
    And a conjecture with tracking[] or with cites[] has no gap
    And a conjecture with neither gets a warning
    And a proposition that only cites a paper, with no proof and no Lean, is warned with what it lacks
    And a corollary with an empty statement is warned
    And the schemas accept provedIn, tracking and a conjecture's proofs and refuse an empty provedIn cite
