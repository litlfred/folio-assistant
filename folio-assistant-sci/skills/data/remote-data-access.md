---
name: remote-data-access
user_invocable: true
description: >
  Fetch data from a remote authority and bring it into the knowledge graph as
  a checked record: record where it came from, by what route and when, take a
  hash, check the terms, declare the source format, select rows with a stated
  query, transform to a tabular record, and validate before anything is
  adjudicated. The general process behind reference-dataset-ingestion
  (CODATA, AME, PDG) and any other published table, database or API extract.
  Use whenever bytes come from outside the repository and a number or a table
  built from them will be quoted.
allowed-tools: Bash Read
input: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Remote data access

## What this is for

A value in a paper is only as good as the path from its authority to the
page. For remote data that path has five places to go wrong: the wrong
edition was fetched, a mirror was passed off as the authority, the bytes
changed after they were read, a selection was made that nobody can reproduce,
or the terms of reuse were never looked at. This process closes each, and
records the answer in one schema, `folio-remote-access/v1`
(`cat-harness-tools/schemas/library/remote-data-access.ts`).

The process is general. A dataset instance of it is
`reference-dataset-ingestion`; the PDG 2024 database is the worked instance
below.

## The record

`folio-remote-access/v1` is plain JSON carried in the library entry's
`tabular.*.json` `source.access`. It is not a new tabular format. Its parts:

| part | answers | vocabulary |
|---|---|---|
| `authority`, `edition` | who publishes it, which edition, how to cite | `dcterms:publisher`, `dcterms:issued`, `dcterms:bibliographicCitation` |
| `locator` | the authority's canonical address; how the bytes actually reached us (`direct`, `mirror`, `package-distribution`, `vendored`); the route and why it was needed | `dcat:downloadURL`, `prov:wasDerivedFrom` |
| `retrieval` | the access date, or `null` with a reason; the tool used | `prov:atTime` |
| `integrity` | sha256 and byte count of the bytes read | |
| `terms` | which licence record, its status (`stated`, `unknown`, `absent`), and any citation the authority asks for | `dcterms:license` |
| `format` | the declared source format and its parser spec | `dcat:mediaType` |
| `selection` | language, statement, expected rows, and why these rows | |
| `transform`, `output` | the tool, the value rule, the files written | `prov:wasGeneratedBy` |
| `checks` | each required check, whether it RAN, and its evidence | |

## The steps

1. **Find the authority and its terms first.** Read the publisher's page for
   the terms of reuse and any citation requirement; record what the page says
   in `licence.json` (`stated`, or `unknown` with every place searched).
   Search the literature and the KG before fetching: another entry may
   already hold the table.
2. **Fetch from the authority when you can.** Record the URL actually
   requested. If the environment refuses it, use a verbatim copy from a named,
   versioned distribution and set `transport` and `via` (name, version, the
   file inside it, and why the authority was not used). Never record the
   authority as the source of bytes that came from elsewhere.
3. **Hash the bytes.** `sha256` and `bytes` go into `integrity` before any
   parse. The raw file is identified by hash and re-fetchable from `locator`;
   commit it only when its terms allow.
4. **Declare the format.** `format` is a tagged variant carrying what a reader
   needs: the layout of a fixed-width table (the authority's own Fortran
   format or column table), the database tables of a sqlite file and the
   column that holds the published text, the delimiter of a delimited file,
   the sheets of a workbook. The tabular record's `format` names the same
   value. Delimited text and workbooks are recorded as
   `folio-tabular-csvw/v1`; `fixed-width` and `sqlite` stay on
   `folio-tabular-records/v1`, which the CSVW extractors do not read.
5. **State the selection.** For a database, the SQL itself; for a table, the
   row predicate or `all`. Give the expected row count and why these rows. A
   selection nobody can justify is a fit.
6. **Transform to a record.** Values are decimal strings as the source prints
   them, never floats; `(exact)` is `uncertainty: null`; slugs are mechanical.
   Write `values.json`, `tabular.*`, `licence.json` and `manifest.jsonld`
   through the ingest script, never by hand.
7. **Run the checks, then adjudicate.** The mechanical checks must have RUN
   before anyone adjudicates (`req:propose-and-cull#checks-before-adjudication`):
   hash matches source, re-run reproduces the record, row count matches the
   selection, terms recorded, record validates, no float in any value. Then the
   blind round trip (`Process_BlindRoundTrip`): a party that did not write the
   record reconstructs what the selection and values are from the record
   alone, and a third compares that with the intent.
8. **Draft the narrative.** What the data is about, as a `draft` narrative; a
   person confirms it.

## When the environment refuses the host

A refusal from one download path does not mean the data is out of reach. Before
recording a source as unavailable, try in this order:

1. **Read the refusal.** A proxy that refuses a host says so and names it; any
   other error comes from the site. Test git access with a real request
   (`git ls-remote <url> HEAD`), not by fetching a site's front page, which can
   fail while clones work.
2. **The same authority on an open host**, for example `export.arxiv.org` for an
   arXiv paper, or a release file for a toolchain.
3. **The project's repository**: `git clone --depth 1`, with
   `GIT_LFS_SKIP_SMUDGE=1` where large files may not be served. They then arrive
   as pointer stubs, so say so if their contents are needed.
4. **A published package that carries the data.** Many projects ship their
   reference tables or test fixtures in the wheel or tarball.
5. **An address the tool lets you set**, an environment variable or a local path.

Whatever route worked goes in `transport` and `via` (step 2 above). If none did,
record the exact host and path, the reply, and what a session with access should
run, and tell the person which host to allow. Never turn off TLS verification or
unset the proxy, and never propose either.

## Instance: PDG 2024 (qou `library/pdg-2024`)

| part | value |
|---|---|
| authority | Particle Data Group; S. Navas et al., Phys. Rev. D 110, 030001 (2024) |
| locator | primary `https://pdg.lbl.gov/2024/api/index.html`; transport `package-distribution`, PyPI `pdg==0.1.4`, file `pdg/pdg.sqlite`, because pdg.lbl.gov is refused by the session's network policy |
| edition | the PDG's 2024 database, release stamped 2025-04-14 13:53:03 PDT |
| integrity | sha256 `a925777fd0066bce4a90752959c07a87d3834a8d68f39a53ba8cd38d22fd532e`, 7,593,984 bytes |
| terms | `stated`, CC BY 4.0, from the `license` row of the database's `pdginfo` table |
| format | `sqlite`, table `pdgdata`, values read from `display_value_text`, never from the REAL columns |
| selection | rows with `in_summary_table = 1` and `data_type IN ('M','G','T')`: 936 rows of masses, widths, lifetimes |
| checks | the ingest script's `--check` regenerates the 936-row entry from the sqlite file and compares |

## See also

- `reference-dataset-ingestion`, the dataset instance (CODATA, AME, PDG).
- The terms check: `check:source-licence`.
- Schemas: `folio-remote-access/v1`, `folio-tabular-records/v1`, `folio-tabular-csvw/v1`.
- Processes: `remote-data-access.bpmn`, `blind-round-trip`, `adjudication`.
