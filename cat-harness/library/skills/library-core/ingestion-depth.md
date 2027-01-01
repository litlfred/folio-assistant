---
name: ingestion-depth
description: >-
  Decide how deep to ingest a source of any kind: light (a node with its
  metadata and provenance) or deep (its content addressable in the knowledge
  graph through a schema, imported or by reference). Read before ingesting a
  paper, a data set, a terminology, a package or a remote service, and when
  deepening an entry that was only catalogued.
graph-typologies:
  - library
input: schemas/skills/shared/target.schema.json
output: schemas/skills/shared/change-set.schema.json
---

# Ingestion depth: light or deep

| depth | the knowledge graph holds | you can |
|---|---|---|
| **light** | metadata and provenance: what the source is, publisher, edition, where it came from, licence, digest of any bytes read | cite the source |
| **deep** | the same, plus its content through a schema | cite, query or check something **inside** the source |

A deep ingestion is a light one with content added. The source keeps its
entry and its `@id`; deepening never makes a second entry.

A deep ingestion has a **content mode**:

- **imported**: the content is stored in the graph, pinned to the edition and
  digest it was read from.
- **by reference**: the content stays at the source, and the graph stores typed
  addresses into it.

The codes are the code lists `ingestion-depth` and `ingestion-content-mode`.

## Examples

| source | light | deep, by reference | deep, imported |
|---|---|---|---|
| paper or guideline | bibliographic record, licence, sha256 | outline and an index of its results, each with its clause and page | sections, blocks and typed statements |
| data set | provenance: authority, edition, route, date, digest | a table schema naming the columns, cells left in the file | values stored as records, each with its own address |
| FHIR terminology | the terminology server's address, or the code system's canonical URL and version | value sets and bindings whose codes are resolved on the server when needed | the codes and expansions in the IG Publisher's terminology cache, stored as an index |
| FHIR package or IG | package id, version, canonical | its artefacts listed by canonical URL | its resources as nodes |
| software or proof library | repository, commit, licence | declarations listed by name at that commit | declarations with their statements and dependencies |
| recording | who, when, where, digest | | its transcript |
| container (zip, tarball) | its index of files | | the files somebody asked for, each ingested on its own |
| remote knowledge graph | the subscription and the chosen subgraphs' metadata | node addresses in the remote graph | the chosen nodes, materialized |

For a kind of source not listed, ask one question: *can the graph name
something inside it?* If not, the ingestion is light.

## Choosing

1. **Always do the light ingestion, and do it first.** It is cheap, and content
   with no provenance cannot be trusted.
2. **Go deep when something inside the source will be used**: a claim cited, a
   value quoted, a code bound, a result formalised. Otherwise stop at light and
   say so. A light entry is complete, not a failed deep one.
3. **Pick the schema.** Use one that exists. Write a new one only when none
   fits, and declare it where the layer keeps its schemas. A dump of content
   with no schema is not a deep ingestion.
4. **Pick the mode.** Import when the content must answer offline, must not
   change under you, or feeds a check. Refer when the licence forbids a copy,
   the source is too large, or the current answer is the one wanted.
5. **State the coverage.** Deep is rarely whole: say which part was taken and
   by what selection, so that an absent item is not read as "the source does not
   have it".

**The licence limits the mode, never the light record.** A source that may not
be copied still gets its light entry, and may be deep by reference. Unknown
terms are treated as no permission to import.

## Not the same as holding the bytes

`materialized`, `referenced` and `unknown` (`schemas/kg/materialization-state.ts`)
say whether the **bytes** are here. Depth says whether the **content** can be
addressed. All combinations occur: a PDF kept in an archive and only catalogued
is materialized and light; a code looked up on a terminology server is
referenced and deep.

## Depth is read off the entry, never written down

`bun run cat library:graph` prints each library entry's depth, computed from
the files in its folder (`schemas/library/ingestion-depth.ts`). There is no
field to fill in. An entry no reader has run on is `undetermined`, not light.

## Related

- [`library-ingestion`](library-ingestion.md): the flow every asset takes. Its
  metadata step is the light ingestion.
- [`asset-extraction`](asset-extraction.md): a container's index goes in, its
  contents do not unless asked for.
- [`kg-subscription`](../large-datasets/kg-subscription.md) and
  [`materialize-remote`](../large-datasets/materialize-remote.md): the same
  choice for a remote graph, and the gates before bytes are taken.
- [`code-lists`](code-lists.md): how the two lists are kept.
