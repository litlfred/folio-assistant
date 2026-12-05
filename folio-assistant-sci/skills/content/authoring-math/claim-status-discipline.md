---
name: claim-status-discipline
description: >
  Before a durable artifact calls something open, refuted, decomposed or
  established, check that the corpus supports that status. Covers the
  corpus-search checklist that must come back empty before "open", the
  (a)/(b) scope split a "refuted" needs, why a defined residual is not a
  derived decomposition, why a conditional lemma never establishes its
  premise, and checking a claim's arity, not only its topic.
allowed-tools: Read Grep Glob Bash
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Claim-status discipline: open, refuted, decomposed, established

A research corpus keeps going wrong in the same few ways. An agent declares an
item **open** when the corpus already settled it. It declares a route
**refuted** when it only tested that route on its own. It reads a defined
residual as **the** named part of a quantity. Or it restates a conditional
lemma's premise as **established**. Each mistake ends up in a durable
artifact, such as an audit doc, a content block, a Lean comment, a PR body,
a witness verdict or a bean, and later agents build on it.

This skill gates **durable status claims** and **factual claims about what
the corpus contains**. It does not gate skeptical discussion: "this looks
fitted" or "I doubt this closes" said in chat is covered by
[`critical-distance`](critical-distance.md) and needs no checklist.

Origin: litlfred/qou `AGENTS.md` (2026-05 to 2026-08), where each rule below
was added after a specific incident. The qou instantiation, with its paths,
counts and worked cases, is qou's `skills/local/corpus-grep-checklist.md`.

## 1. Before declaring "open"

Do not write "open", "TODO", "pending derivation", "open problem" or any
equivalent into a durable artifact, and do not assert in chat that an item is
open in the corpus, until **every** path below comes back empty. The
originating file itself does not count.

0. **Search the knowledge graph first** (`corpus_search` over MCP, or its CLI
   twin). Every later path is a grep, and a grep finds prior work only if that
   work used *your* words. The graph seeds lexically and then expands along
   `uses` edges, so prior work written in different words is one hop away.
   Read its answer for three things. Was each hit *matched* or *reached*, and
   by which edge? How many hits were authored and how many ingested? Many
   ingested hits with no authored one means "cite it, don't derive it". Did
   any root come back empty? A root with no generated graph nodes answers
   every query with silence, so generate them before you read an absence as
   real. Raise the seed limit before concluding that nothing ingested matched.
1. **Audit and resolution docs.** Resolutions often land there weeks before
   the source file's status note catches up.
2. **The whole content tree**, not only the chapter you started in. Related
   claims cut across chapters.
3. **Compute code.** Implemented scripts may already realise what the prose
   still calls open.
4. **Coordination ledgers** for the theme.
5. **The ingested library, in tiers, cheapest first:** the one-line index,
   then per-document summaries, then section text, then **OCR text**. A
   section-text grep is blind to documents whose real text lives only in OCR
   pages. Check that the index is current: directories minus index rows
   should equal duplicates plus containers. A mismatch means the index is
   behind, and a clean index scan is then evidence about the index, not the
   library. Count one hit per *work*: preprint and published copies of one
   paper are one source.
6. **The work plan** (beans or equivalent), on the mounted branch. Read the
   status and the whole body. A *completed* item may hold the answer as a
   single sentence that exists nowhere else, and a *scrapped* one names its
   successor.
7. **The block's own QA sidecar**, when the item concerns one block. Agent
   verdicts are filed under whichever criterion invoked them, so no topic grep
   reaches them. Check that a verdict's hash still matches before relying on
   it.

Only after all of these come back empty may you declare the item open. Step 0
is the one most likely to stop you early, but an empty result from it alone
licenses nothing.

The source file's own "Status" or "Open" notes are **not authoritative**. The
corpus is.

### Check the claim's shape, not only its topic

The paths above answer "has anyone worked on this topic?". They do not answer
"does the corpus actually assert the proposition I am about to reason from?".
Before you write an equivalence, identification or exclusion, look up each
symbol's formal declaration and check its **arity**:

1. **Is it one proposition, or a family?** `κ : ℕ → Prop` is a level-indexed
   family. There is no single truth value to be faithful to.
2. **Is it pointwise, or the universal closure?** `∀ P, v ↔ Pred P` and
   `v ↔ ∀ P, Pred P` are different claims, and the second is trivially
   inhabited.
3. **Is the type shared, or the instance?** A theorem that fixes one instance
   couples two questions inside that instance. It says nothing about two legs
   instantiated differently.
4. **Is a set-level premise being used for a truth-value conclusion?**
   "Undecidable", "not cut out by an ideal" and "cofinite locus" are facts
   about sets. They are logically independent of whether a scalar is
   equivalent to one proposition.

## 2. Before declaring "refuted", "ruled out" or "dead end"

This is the mirror of the "open" over-claim. An agent tests one construction
**on its own**, gets a bad number, and writes "refuted". That narrows the
search: later agents then avoid an ingredient that was never excluded.

Classify every durable refutation into exactly one scope and phrase it to
match:

- **(a) Scope-limited negative.** "This construction, on its own, does not
  reproduce the numbers as it stands." This is what a failed probe actually
  shows, and it is the default phrasing. It constrains magnitudes and
  combinations, not ingredients.
- **(b) Structural exclusion.** "This ingredient cannot appear in any
  closure." This is permitted **only** when a proved invariant forbids it,
  such as parity or sign, a dimension, orbit or degree bound, a Lean-proved
  impossibility, or an entropy-versus-precision bound. **Cite the
  invariant.** Without one, you may not write (b).

Two principles make most (b) claims wrong:

1. **A proved or structurally exact piece is permanent,** even while the
   current total is inaccurate. Being inaccurate on its own is not the same
   as being excluded. A missing term adds to or re-weights the piece; it does
   not void it.
2. **A compositional, additive or trace object is already many-body.** For
   example, `1 − ∏ fᵢ` expands into cross terms. A probe of one factor
   measures the size of the missing higher term. It does not exclude the
   factor.

When you find an over-claimed (b) in the corpus, **re-scope it to (a)**. Do
not delete it: the numerical result stands and only the scope was wrong. Note
the re-scoping in the commit.

## 3. A defined residual is not a derived decomposition

`X_resid := X − C` is a **definition**. If you then reason about it as *the*
odd part, *the* anomalous part or *the* non-perturbative part of `X`, you
smuggle in an unproved identification. Before treating a residual as a
decomposition, check three things:

1. **Can the split be reached empirically at all?** A bar-decomposition
   `X^even(q) = (X(q) + X(1/q))/2` needs `X` at both `q` and `1/q`. If every
   data anchor sits on one side, the split comes from an assumed structural
   form. Say which form.
2. **Is the offset forced, or only in range?** If the interesting feature is a
   sign change across two anchors, **any** constant strictly between the two
   values produces it. Compute that window and report its width before you
   call the feature evidence for your particular `C`.
3. **Does the corpus already carry a different split of the same object?**
   If there are two inequivalent "even parts", at most one is canonical. Grep
   before building on either.

Theorems stated for a generic function, with the residual's signs taken as
hypotheses, stay valid. The defect is always in the interpretive step, never
in that Lean.

## 4. A conditional proof does not establish its premise

A Lean lemma that carries a hypothesis proves the **implication**, never the
premise. Do not restate the antecedent as established fact in constraint
lists, audit docs, ledgers or chat.

1. **Give constraint lists a per-row epistemic tier,** such as
   `proved-lean`, `symbolic-exact`, `conditional` (with the hypothesis named),
   `empirical` or `gate`. Keep one registry per family of constraints rather
   than scattered status notes.
2. **Conditional lemmas carry their hypothesis in the name,** in Mathlib's
   `_of_` style.
3. **Attributes do not transfer across overloaded symbols.** Distinct objects
   that share a glyph are a recurring root cause. Check which object a symbol
   denotes before asserting a property of it.

This is the same family of error as "sorry-free is not derived" and "an axiom
is not a proof": see [`lean-discipline`](lean-discipline.md).

## Related

- [`formalize-first`](formalize-first.md) is the forward complement. It
  prunes a hypothesis class by a structural argument *before* a wide search,
  where this skill prunes backward against what is already known.
- [`proof-gap-audit`](../folio-paper-adapter/proof-gap-audit.md) applies the
  "open" checklist to proof-gap declarations.
- [`devils-advocate-paper`](../folio-paper-adapter/devils-advocate-paper.md)
  carries the arity-conflation criterion.
