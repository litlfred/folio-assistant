---
name: formalize-first
description: >
  Start a new derivation with its Lean structure, not with a fitting script or
  prose, and before any wide or expensive numerical search find the invariant
  that prunes the hypothesis class first. Covers the four-step probe
  discipline, the caveat for cheap decisive probes, and why scaffolding
  alone unlocks nothing downstream.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
output: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
---

# Formalize first, then narrow the search

Origin: litlfred/qou `AGENTS.md` §"Formalize-first policy" and §"probe
discipline". qou's precedent table is in its `compute-author` skill §3.3.

## The policy

For any new mathematical or physical derivation, begin with the Lean
structure, class or proof scaffold. Do **not** start with a fitting script or
with prose, and do not write either until the Lean statements compile.

## Probe discipline

A great deal of time goes on numerical searches that a one-line structural
argument, or a small Lean lemma, would have ruled out up front. Before you
launch a **wide or expensive** search over a hypothesis class (candidate
closed forms, an integer-relation basis, a partition, character or
root-of-unity enumeration, a recursion-kernel fit), stop and work through
these four steps:

1. **State the hypothesis class** you would probe.
2. **Find the invariant the whole class must satisfy,** such as parity,
   bar-symmetry, a degree or anchor bound, cross-anchor rigidity, or the
   search space's entropy against the precision available.
3. **Formalize it,** as a Lean lemma (a conditional one or a cited `sorry` is
   fine) or as a rigorous symbolic argument.
4. **Let the result narrow the probe.** If the class is refuted, do not run
   the scan. If it is constrained, probe only the survivors. Brute-force only
   what formalization cannot prune.

Typical prunes:

- A required derivative far larger than any smooth real function on the
  interval allows kills a whole real-parameter family.
- The integer-relation entropy bound `precision > n_terms · log10(2 · height)`
  kills a large basis at the precision you actually have.
- A constant known to only about four significant figures rules out any
  high-precision identification of it.

**Caveat:** if the formalization is harder than the probe, and the probe is
cheap and decisive, just run the probe. This rule targets wide or expensive
searches, not every one-off check.

## Scaffolding is not proof

Writing the structure is the right first step, but it does not unlock
downstream work. An axiom, a `sorry` or a conditional class that states the
structure is an assumption, and code that consumes it stays blocked until
the invariant is actually **proved** ([`lean-discipline`](lean-discipline.md)
§1).

## Related

- [`claim-status-discipline`](claim-status-discipline.md) is the backward
  complement: prune against what the corpus already holds.
- A structural exclusion found this way is what licenses a scope-(b)
  "refuted" ([`claim-status-discipline`](claim-status-discipline.md) §2).
