---
name: lean-library-ingestion
user_invocable: true
description: >
  Ingest a Lean 4 library (a mathlib top-level library, or any Lake package)
  as the knowledge graph it already is, and linearise it into a textbook
  paper under folio/: one paper per library, chapters and sections in an
  order the import graph allows, each section citing the module it narrates.
  Each library becomes a volume whose structure is chosen from author and
  editor guidance, Bourbaki and open-access textbooks,
  and whose results are drafted from their docstrings and cited literature.
  Use when a folio is given Lean content rather than prose, when asked to
  "harness" a Lean repository as a KG, or to write the narrative of a formal
  library.
allowed-tools: Bash Read Write
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Lean library ingestion: from a formal library to a textbook

## What this is for

A Lean library is already a knowledge graph: modules are nodes, `import`s are
edges, declarations are the claims, and docstrings are an author's narration
of them. What it lacks is a **reading order** and **prose**. This skill gives
it both, without inventing either: the order is computed from the graph, and
the prose is grounded in the library's own docstrings and formal statements.

**Overlay, never modify** (owner, 2026-12-03; general rule: cat-harness
[`content-overlay`](https://github.com/litlfred/cat-harness/blob/main/skills/kg/kg-core/content-overlay.md)).
The library's `.lean` files, docstrings, `docs/*.yaml` and `docs/references.bib`
stay byte-for-byte as upstream wrote them. Everything this skill produces
(volumes, `structure.md`, glossary entries, narrative blocks, QA sidecars,
excerpts) lives in an overlay beside the library under `folio/`, and points
into it by `lean.ref` (`mathlib:<Decl>`) and by module path. The overlay
reuses the existing block, glossary and library-entry schemas; it adds no
schema of its own.

What it does not ingest: tactic frameworks, metaprogramming, linters, file IO
and test scaffolding. For mathlib those are `Tactic`, `Util`, `Lean`,
`Testing`, `Deprecated` and `Control`, passed as `--exclude`.

## Steps

1. **Extract the graph** (Tool `lean-library-ingest`, deterministic, no build):

   ```sh
   bun run folio-assistant-sci/scripts/lean-library-ingest.ts \
     --root <lake-root> --lib Mathlib --libraries \
     --exclude Tactic,Util,Lean,Testing,Deprecated,Control --out folio/lean-ingest
   ```

   Per library it writes `kg.json` (modules, imports, module and declaration
   docstrings, declaration headers, `[Key2020]` citations, authors, revision)
   and `outline.md`; across libraries it writes `libraries.md`, the order of
   the libraries in the treatise.

2. **Linearise** (the same tool). The rule, stated so a reviewer can check it:
   - **libraries** are ordered by the median size of their modules'
     transitive import closure, elementary first. Top-level libraries import
     from one another in both directions, so no order respects every import;
     each forward import is listed, and the narrative announces it.
   - **chapters** are a library's immediate subdirectories (a top-level file
     joins the directory of the same name), in a topological order of the
     chapter-level import DAG, ties broken by the heaviest prerequisite.
   - **sections** are modules, in a topological order of the import DAG, ties
     broken elementary first (smaller closure), then by path.
   - **subsections** are the headings of the module's own docstring, less the
     conventional ones (`Main definitions`, `References`, …).

   The import graph is coarser than the elaborated formal graph
   ([`lean-formal-edges`](lean-formal-edges.md)): an import is a
   permission to use, not evidence of use. The outline is therefore a
   proposal, and an author may reorder within what the imports allow, writing
   down why.

3. **Choose the semantic structure: one volume per library.** The import
   graph says what may come before what; it does not say what a chapter is
   about. A library's directories are often a random assortment of results,
   so the outline of step 2 is a constraint and a fallback, not the book.
   Give each library a **volume** (a paper of its own) whose parts, chapters
   and sections are taken from a structure chosen on purpose, in this order
   of authority:

   1. **Author and editor guidance.** A ruling from the folio's owner or
      editor on how a subject is organised overrides everything below.
      Record it, dated and verbatim, in the volume's `structure.md`.
   2. **Bourbaki's *Éléments de mathématique*, then open-access textbooks
      in the subject.** Where a book of the *Éléments* covers the library,
      its table of contents is the first textbook structure to consider
      (owner, 2026-12-03: prioritise Bourbaki), cited by book, chapter and
      section. For an open-access book, ingest it into `library/` with its
      licence and provenance (`evidence-gathering-and-provenance`,
      `document-intake`) and take its table of contents. For a book that is
      not open access, use its table of contents only, cited, never its text.
      Prefer a book whose order matches common teaching practice; when two
      disagree, say which you followed and why.
   3. **Best-practice principles**, when no source above covers a topic:
      definitions before their use, the general before the special only when
      the special is not needed to motivate it, and one subject per chapter.

   The library's own curriculum maps (for mathlib `docs/overview.yaml` and
   `docs/undergrad.yaml`) are **not** a structural source (owner,
   2026-12-03): link them from the rendered Lean documentation, and use them
   at most as a list of candidate glossary terms.

   Write `folio/<Library>/structure.md`: every heading with the source it
   came from, and every module of the library assigned to exactly one
   section. Within a section, modules keep the import order of step 2. A
   module no source places is listed under **Unplaced**, grouped by the
   import graph and flagged, so nobody mistakes a fallback for a choice.

4. **Review the structure with the owner** before writing prose: the
   volume's `structure.md`, its sources, and its Unplaced list. Revise and
   review again until it is approved. The owner may waive this review for a
   folio; record the waiver, dated and verbatim, in each `structure.md`, and
   go on to the glossary and narrative on the agent's own judgment, keeping
   the order of authority of step 3. (Waived for the mathlib4 fork, owner,
   2026-12-03: *"I don't need approval on narrative for mathlib4 just go"*.)

5. **Seed the glossary** from the approved structure. Each mathematical
   term a section introduces becomes a defined term (`defines`) of the block
   that narrates it, with `lean.ref` set to the declaration, so other folios
   can link to it. The curriculum maps' term-to-declaration lists may
   suggest candidates; they decide nothing.

6. **Narrate** in the [`lean-textbook`](../voices/lean-textbook/SKILL.md)
   voice together with [`milnor`](../voices/milnor/SKILL.md). Draft each
   result from what the library already says about it, then place it:
   - **The result itself:** the declaration's docstring, its module's
     docstring, and the formal statement (hypotheses included).
   - **The literature on the same result:** Bourbaki first (owner,
     2026-12-03). When the *Éléments* states the result, ingest that
     specific statement as a fair-use excerpt (the result and only what it
     needs, never a chapter) into `library/` with its provenance (book,
     chapter, section, numbered item, edition, page) and with **both the
     French original and an English translation**, the translation going
     through the harness's translation round trip. Then the `[Key2020]` references in
     the module's *References* section, resolved through the library's
     bibliography (for mathlib, `docs/references.bib`), and other published
     statements of the same result found with
     `evidence-gathering-and-provenance`. Cite them; do not restate a proof
     the library does not formalise.
   - **Its place in the volume:** the section `structure.md` assigns it,
     and bridging prose that says why the results of a section belong
     together and what the next section needs from this one.

   **Weave, don't list** (owner, 2026-12-04: *"now reads just like a list
   … Have to [alternate] theorem and definition with [prose] that
   explains"*). A chapter is organised by its **threads** (the subjects a
   reader follows, such as "the Yoneda lemma" or "limits from products"),
   never by block kind: no section called *Definitions*, *Key results* or
   *Examples*. Inside a thread, formal blocks alternate with prose:
   - before every definition or theorem, a paragraph saying what problem it
     answers and why the reader needs it now;
   - after it (after its proof, if there is one), a paragraph saying what
     it gives, how it connects to the previous result, and where it is used
     next, in this volume or another (link it);
   - the thread's modules are described in connected sentences that say
     what each group of modules is *for* and how they build on one
     another, with the module named and linked inline; a bullet list of
     modules is an index, and belongs only in the chapter's module table.
   A module whose own docstring is thin (for example a bare list of
   declarations) still gets its *point* explained: what it is used to
   prove, read off from the modules that import it.

   Each section is a content block whose provenance is its module;
   definitions, theorems and proofs are blocks of the `mathpaper` kinds whose
   `lean.ref` names the declaration, so the block's formal sibling is the
   library itself and nothing is re-formalised.

7. **Round-trip QA** (`lean-narrative-roundtrip`), two directions:
   - **Lean to narrative (coverage):** every declaration a module docstring
     lists under *Main definitions / results / statements* is stated in the
     section, or excluded with a reason.
   - **Narrative to Lean (fidelity):** every stated definition and result
     names a `lean.ref` that resolves at the pinned revision, and an
     independent reader, given only the formal statement, agrees the prose
     says the same thing (hypotheses included). A proof step must correspond
     to a lemma the formal proof invokes.

   Both directions write their verdicts into the block's `.qa.json` sidecar,
   like every other QA criterion.

   **Flow** (Tool `lean-narrative-flow`, mechanical, run before the round
   trip): every formal block has an explanatory block of at least 25 words
   immediately before and after it; no section is titled by block kind; no
   prose block is mostly a list. It fails the chapter otherwise, and a
   volume does not go out with a failing chapter:

   ```sh
   bun run folio-assistant-sci/scripts/lean-narrative-flow.ts --folio folio/<slug> [--write]
   ```

   The script checks shape, not quality: a reviewer still reads each
   bridging paragraph and asks whether it explains the *point* of the
   result it surrounds.

   **Per-paper Lean API UML & realisation rollup:** publishing the ingested
   package (`adapters/paper/lean/lean-kg-pages.ts` → `lean-api-uml.ts`)
   consolidates the package-level (`uml/api.mmd`, `uml/api.dot`,
   `uml/index.html`) and per-paper (`uml/papers/<paper>.{mmd,dot}`) Lean API
   UML diagrams beside the Lean KG viewer and indexes them in
   `data/index.json`, complementing `content-graph-uml` (`en/<paper>/uml/content-graph.svg`).
   Running `scripts/cited-result-audit.py --realisations _site/assets/library/realisations --snapshots --overview`
   then writes `assets/library/realisations/index.json` (plus W3C PROV
   `prov/<doc>.prov.jsonld` `±2`-paragraph fair-use snippets) so the
   Bibliography and paper-reader RHS citation popups surface each entry's
   snippet, Lean declarations, and API UML together.

8. **Translate** from the English narration (the source text), through the
   harness's translation round trip (forward translation, back-translation,
   adjudication). A source document in another language is cited in that
   language.

## Anti-patterns

1. Ordering sections alphabetically, or by directory listing.
2. Stating a theorem by its Lean identifier.
3. Re-formalising a result the library already proves: point `lean.ref` at it.
4. Treating the import graph as the proof graph.
5. Taking a library's directory layout, or its curriculum maps, as the
   book's structure.
6. A heading in `structure.md` with no source named.
7. Writing narrative for a volume whose structure the owner has neither
   approved nor waived review of.
8. Citing a Bourbaki result without its fair-use excerpt in both French and
   English, or ingesting more of the *Éléments* than the results cited.
9. Editing the library to carry knowledge-graph information (a tag in a
   docstring, a field in `overview.yaml`, a new file in its tree), or
   inventing a schema for the overlay when a block, glossary or library
   schema already fits.
10. A chapter that groups its blocks by kind (*Definitions*, *Key results*,
    *Examples*), two formal blocks with nothing between them, or a guide to
    the modules written as a bullet list: each reads as an index, not a
    paper (Tool `lean-narrative-flow` fails all three).
