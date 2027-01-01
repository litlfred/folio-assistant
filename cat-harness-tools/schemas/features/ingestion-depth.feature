# schemas/library/ingestion-depth: whether a library entry was ingested lightly or deeply, read off its folder.
# Each Scenario names the test that executes it.
Feature: Ingestion depth

  @test:schemas/library/ingestion-depth.test.ts::ingestion_depth::a_source_only_recorded_is_light
  Scenario: A source recorded with its metadata and provenance is light
    Given an entry holding only "referenced.json"
    When its depth is read
    Then it is "light"

  @test:schemas/library/ingestion-depth.test.ts::ingestion_depth::a_paper_with_its_section_text_is_deep_and_imported
  Scenario: A paper with its section text is deep
    Given an entry holding "structure.json" and one section file
    When its depth is read
    Then it is "deep: imported"

  @test:schemas/library/ingestion-depth.test.ts::ingestion_depth::a_data_set_whose_columns_are_named_but_whose_cells_stay_in_the_file_is_deep_by_reference
  Scenario: A data set described by a table schema is deep by reference
    Given an entry whose tabular record names its columns and stores no values
    When its depth is read
    Then it is "deep: by-reference"

  @test:schemas/library/ingestion-depth.test.ts::ingestion_depth::an_entry_no_reader_has_run_on_is_undetermined_not_light
  Scenario: An entry nobody has read is undetermined
    Given an entry holding only its manifest
    When its depth is read
    Then it is "undetermined"
