---
name: language-trap-agent-audit
description: Thorough per-block agentic audit of the ten language-trap categories — full-context judgement over every prose-bearing content block, agent reviewer entries in the QA sidecar, small fixes applied inline, structural fixes flagged.
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Language-trap audit: the reading that follows the scan

The mechanical scanner (`folio-assistant-sci/pipeline/language-trap-audit.ts`)
emits high-recall *candidates*. This skill is the required second
layer: an agent reads **each block in full** and adjudicates **all
ten categories in context** — including traps the regexes cannot see
(a negation-contrast paraphrased without a comma, an aphorism that
matches no template, a pivot in fresh wording). Every prose-bearing
block gets this reading; the script alone is not the audit.

## The ten categories

Severity `major` for the diagnostic five (1, 2, 5, 6, 7 — rare in
human scholarly drafting, near-universal in unedited model output);
`minor` for the density four (3, 4, 8, 9) and the corroborating one
(10), where the signal is concentration, not presence.

1. **Negation-contrast** — asserting by denying the opposite:
   "structural features, not afterthoughts"; "not X but Y"; "this is
   evolution, not a blank page". A human drafter states the positive
   claim. Judge in context: mathematical contrast that *is* the
   block's content is substantive (see false-positive classes).
2. **Rhetorical pivot** — setup-then-reframe: "that transformation is
   happening with or without a strategy; the question is whether it
   is governed." The second clause carries everything.
3. **Load-bearing em-dashes** — the spaced dash substituting for
   sentence structure (appending afterthoughts, dodging the
   comma-vs-full-stop choice). Ranges and true parentheticals are
   fine; density is the tell.
4. **Compulsive triples** — the reflex three-item list regardless of
   underlying content. Substantive three-element enumerations pass.
5. **Closing aphorism** — a quotable-sounding final line placed
   because documents "end with quotable lines".
6. **Meta-commentary** — narrating one's own emphasis: "note the
   framing", "we emphasize", "I want to underline", "the key
   takeaway". Place the emphasis; do not announce it. Plain
   "note that" is standard mathematical prose and passes.
7. **Thesis restatement** — a block-final sentence restating what the
   text already established ("This establishes …" as a closer).
   "This completes the proof" passes.
8. **Performed warmth** — personal register in institutional prose:
   "thank you", "we are excited", "journey".
9. **Superlative inflation** — maximum-strength claims without
   qualification: "most importantly", "near-universal", "single
   most", "our mandate is clear".
10. **Non-speakable syntax** — noun-heavy chains that parse on the
    page but stall aloud. Written for the eye, not the ear.

## False-positive classes (record as `pass` with a note)

- **Substantive mathematical contrast** — the distinction *is* the
  claim: "a fixed property of the base, not of the fibre" in a block
  whose content is exactly that separation; "not only compact but
  Hilbert–Schmidt" (strengthening); "states, not modes" where the
  terms are technically distinct.
- **Temporal status** — ", not yet carried out" is a factual scope
  statement, not manufactured emphasis.
- **Cross-reference closers** — "This establishes clause 1 of the
  comparison summary" pointing at another block is bookkeeping, not
  restatement.
- **Load-bearing disambiguation** — emphasis that prevents a real
  misreading (e.g. a symbol collision) is kept, but stated directly
  rather than narrated ("This 'fibre' is distinct from the fibre
  functor $\tau$", never "We emphasize that …").

## Per-block procedure

1. Read the block's `.md` in full, plus `title`/`kind` from the `.ts`.
2. Judge all ten categories on the whole text — do not limit
   attention to the script scanner's candidates.
3. **Small confirmed traps** (≤ 2 sentences, pure prose, no math and
   no meaning change): fix the `.md` directly. Keep the author's
   content; remove only the construction.
4. **Structural traps** (rewrites beyond 2 sentences, meaning at
   stake, or math-adjacent): do not edit; record `fail` with a
   concrete proposed fix in `notes`.
5. After any edit, confirm math delimiters still balance:
   `python3 -c "s=open('<file>').read(); assert s.count('\$\$')%2==0"`
   and re-read the changed sentences aloud-style for register.
6. Record the verdict for **every category** with the helper — **once per
   criterion, AFTER all fixes to that block**, so the entry certifies the
   fixed state:

   ```bash
   bun run cat-harness-tools/pipeline/qa-agent-entry.ts \
     --block <block.md> --criterion trap-negation-contrast \
     --result pass|fail [--severity major|minor] \
     --evidence "<what was examined / found>" \
     --notes "<fix applied: before -> after | proposed: ...>" \
     --id "agent:<batch-id>"
   ```

   Entries APPEND to the criterion array; script candidates stay in
   place as provenance.

   **Record once, not before-and-after.** The array is append-only, so a
   second entry does not replace the first: both stand, possibly with
   contradictory verdicts on the same text. Fix the block first, then record,
   one entry per criterion.

   **Use these ten criterion ids verbatim** — they are the scanner's
   ids, and a paraphrase produces an orphan criterion that adjudicates
   nothing:

   ```
   trap-negation-contrast   trap-rhetorical-pivot   trap-em-dash
   trap-triples             trap-closing-aphorism   trap-meta-commentary
   trap-thesis-restatement  trap-performed-warmth   trap-superlative
   trap-nonspeakable
   ```

   The descriptive-sounding spellings `trap-compulsive-triple`,
   `trap-superlative-inflation` and `trap-nonspeakable-syntax` are
   **wrong**: a verdict recorded under them joins to no criterion.

## The reading is the point; carry these while you read

A full-context read is the expensive part, so look for the corpus's standing
traps at the same time and **report** them. Never fix mathematics inline.

- **Recompute quoted numerics** rather than trusting them, and say which
  recorded input a table's values actually reproduce.
- **Range-test a printed invariant before asking which input it comes from.**
  The value may be out of reach for every input, which one substitution shows.
- **A normalisation check is weak.** A spurious monomial factor does not change
  a polynomial invariant at 1; compare the exponent ranges too.
- **Sweep damage**: stripped tokens and accents, escaped-bracket citations
  `\[key]`, and one word substituted for another across the corpus.
- **Say which findings a block inherits** from its data file rather than
  introduces.
- The folio's own conventions (symbols, names, pinned inputs) are in that
  folio's overlay of this skill.

## Verify provenance claims before repeating them

A number can be recomputed from what is on the page. A file's history cannot,
so *"this was deleted"*, *"this used to say"*, *"this does not exist anywhere"*
and *"these two files diverge"* are inferences until a command was run. Run it
before writing the claim into a commit message, a ledger or a reply. For "these
diverge", opening the second file is usually the whole check: one may be a
re-export of the other.

`git show --numstat <sha> -- <path>` and `git cat-file -e <sha>^:<path>` settle
the claims about the past, unless the clone is shallow. At a shallow boundary
git has no parent to compare with, so every file shows as added and `<sha>^`
does not resolve:

```sh
git rev-list --parents -n 1 <sha>    # a lone sha = no parent in this clone
git rev-parse --is-shallow-repository
```

Then ask the remote, or say that the history is unavailable.

## Preserving verdicts across merges

These entries have **no producer**. `qa-sweep` regenerates the script
candidates and cannot regenerate a verdict, so the usual sidecar-conflict
resolution — take main's side, let the pipeline re-run — deletes them
silently. On any rebase, takeover, or conflict: take the union of both
sides' agent entries and drop only those whose `field_hash.md` no longer
matches the merged tree.

## Batch conventions

- **Namespace every scratch path by batch id.** Two agents writing
  the same helper path overwrite each other. Use `/tmp/<batch-id>/…`.
- Batches of ~25 blocks, grouped by chapter, with disjoint files
  for agents working at the same time.
- Agents in a shared tree do not commit; the coordinating session
  commits per completed batch:
  `qa(trap-drain): <chapter> batch <n> — <fixed>/<pass>/<flagged> [bean]`.
- Each agent returns a summary: per-criterion counts, list of applied
  fixes (before → after), list of flagged structural items.

## Relation to other audits

`trap-*` overlaps `voice-ai-slop` (category-H tells) and
`clarity-grad-style` (register) but measures different constructions;
verdicts are recorded under the `trap-*` criteria only. One-voice
Category-H authorization applies: mechanical fixes need no per-edit
author approval; structural rewrites do.
