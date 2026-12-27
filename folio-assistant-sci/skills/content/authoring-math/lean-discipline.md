---
name: lean-discipline
description: >
  The honesty rules for any Lean a folio writes, in chat as well as in PRs: an
  axiom or conditional class is not a proof, sorry-free by default with every
  sorry cited, no trivial-True or tautological statements, no audit-dodging,
  derive-then-check, and filing the gap as a work item when you cannot close
  it. Also covers the generic-R versus ℝ base-ring rule, universe pinning, the
  tactic order and preferring Lean MCP tools over shell builds.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
---

# Lean discipline

These rules apply to **all** agent work: PR code, derivation sessions,
idle-time formalization, and Lean shown in chat during exploratory
discussion. A violation of any of them is a review failure. Subagents inherit
them, and a subagent's violation counts against the session that dispatched
it.

Origin: litlfred/qou `AGENTS.md`, §"Axiomatization is NOT a Proof", §"Strict
Lean Discipline" (owner directive 2026-07-27) and §"Writing `.lean` proofs"
§1, §1a, §5, §6, §7c and §7d. A folio's own naming convention (label to
declaration name, root namespace) stays in that folio.

## 1. An axiom is not a proof

1. **Axioms, `sorry` and conditional classes do not count as "proved".** If
   the person says "only do X once Y is proved", stating Y as an `axiom`, a
   `sorry` or a `class` hypothesis does not satisfy that. Stop and say that
   the mathematics is open.
2. **Never launder an empirical fit through a Lean axiom.** A conditional
   class is not licence to wire an underived constant into downstream code.
3. **Formalize-first means proving the invariant.** Scaffolding is good, but
   only a real derivation unlocks downstream work
   ([`formalize-first`](formalize-first.md)).

## 2. Sorry-free by default

1. **New theorems and lemmas must be sorry-free.** If you cannot discharge a
   goal, you have exactly two honest options:
   - **State and queue it:** the *real* proposition with `sorry` and a
     bibliographic citation (§3). Its derived status is then "stated, not yet
     proved".
   - **Stop and report the gap** in chat.

   One more `sorry` is honest, and only in an ingested paper: the paper's
   statement **as printed**, kept beside its proved correction when the paper
   is wrong (an erratum pair, `paper-importer` Phase 4b,
   `req:math-sci-discipline#erratum-pair`). It carries `-- Ref:` and
   `-- Erratum: <id>` lines, and `erratum-pairs` checks it.
2. **An existing `sorry` is not an invitation.** A sorry-free file you touch
   stays sorry-free.
3. **`sorry` is never a TODO marker.** If the proof is too hard right now,
   say so in chat and in a `-- GAP:` comment.

## 3. Every `sorry` carries a citation

```lean
-- Ref: [kock2004] https://doi.org/10.1017/CBO9780511615443
sorry
```

The `[key]` must match a bibliography key exactly, including case. Where no
published reference exists, cite the folio's own self-citation key with its
chapter and section. A `sorry` without `-- Ref:` is always a review failure.

## 4. No trivial truths, tautologies or audit-dodging

1. **`theorem X : True := trivial` always fails review,** in every
   declaration kind: `theorem`, `lemma`, `def`, `abbrev`, `instance` and
   `example`. The only exceptions are a documented shadow stub and a
   placeholder inside a conjecture block
   ([`conjecture-propagation`](conjecture-propagation.md)).
2. **Tautological conclusions are banned:** `X = X := rfl`, `∀ x, x = x`,
   `True ∧ True`, or anything provable without using a hypothesis about the
   objects in question.
3. **Do not use `native_decide` or `decide` as laundering.** They are fine
   only for a genuinely decidable finite computation, never to get past an
   unproved structural claim.
4. **No axiom or class substitutes for a proof.** `axiom r : P`, or
   `class H where h : P` consumed downstream, *assumes* `P`. If `P` is
   genuinely open, state it as a conjecture.
5. **Do not disguise a declaration to slip past an audit.** Re-declaring a
   vacuous `theorem` as a `def`, concluding `: True` in place of the real
   proposition, or any move whose only effect is to make an audit pass is
   forbidden. The only honest dispositions are **prove it**, **queue it**
   (real statement, cited `sorry`) and **demote it** to a conjecture.

## 5. Derive, then check

1. **State something falsifiable before you attempt the proof.** Write the
   statement and read it. If it is true by definition, unfolding or `rfl`,
   it is notation: make it a `def` or `abbrev`, not a theorem.
2. **Derive, never fit.** When formalizing a quantity that will be compared
   with measurement, derive it from upstream definitions and proved lemmas.
   Never assert the value and prove it by `rfl`. Measured values never enter
   a proof (`req:content-lifecycle#no-measured-values-in-proofs`).
3. **Report honest negatives.** If the attempt shows the proposition is false,
   that is a result: report it with its scope
   ([`claim-status-discipline`](claim-status-discipline.md) §2). Never
   weaken a statement until it becomes trivially true.

## 6. When you cannot close it, file the gap

First, missing library support is not a gap. If the proof needs a helper lemma,
a limit, a continuity result or a derivative bound that Mathlib lacks, write it,
in the file or in the package's Mathlib-extension directory. Do not add the
conclusion as a class field to get past it. File a gap only for an open
conjecture, or for a proof that needs a new body of theory (as a guide, over 500
lines).

1. **Create a work item** (a bean, or whatever the folio uses) titled
   `GAP: <precise statement>`. Say what was attempted, why it failed, what
   candidates survive and what the next honest step is. Then stop and report
   the gap.
2. **Never close a work item whose subject is an open conjecture** until the
   mathematics closes. Recording that it is open does not complete it. Only
   an item whose whole task is mechanical may close while the conjecture it
   touches stays open.
3. **Do not try to please.** Fake progress is worse than none. "This is open
   (bean X)" is always acceptable; a dishonest closure never is.

## 7. Base ring: generic `R` before ℝ

State every declaration that holds in a generic commutative ring over a type
variable with the weakest typeclass that admits it. Specialise to `ℝ` only
when an archimedean construct is genuinely used.

| Construction | Typeclass |
|---|---|
| polynomial identity | `[CommRing R]` |
| inverse `x⁻¹` | `[Field R]` or `[GroupWithZero R]` |
| integer powers `x ^ (n : ℤ)` | `[GroupWithZero R]` |
| square root, `Real.log`, `Real.exp`, `Real.cos` | `ℝ` |
| ordering `0 < q` | `ℝ`, or `[LinearOrderedField R]` |
| an experimental value | `ℝ` |

When in doubt, start generic. Put the archimedean specialisation in a
separate module that instantiates the generic result with `(R := ℝ)`. Do not
import a module that pulls in `Mathlib.Data.Real.Basic` when
`Mathlib.Algebra.Ring.Defs` is enough, and drop archimedean hypotheses the
statement does not use rather than coercing them.

## 8. Universes: pin universe-carrying structures

A structure or class with a `Type*`-valued **field** carries a universe.
Each occurrence elaborates with a fresh universe metavariable, so two binders
that mention it get distinct rigid universes and the body fails to unify.

- **U1.** A leaf declaration whose type appears in one binder keeps `Type*`.
- **U2.** A universe-carrying structure that another structure, a class
  field or a multi-binder theorem consumes declares `universe u v …` and pins
  its field (`fibreAt : M → Type v`).
- **U3.** A signature that mentions such a type in two or more binders and
  relates them ties the universes explicitly (`[F.{u, v} M]`,
  `(e e' : E.{u, v} M)`).
- **U4.** When the relation is existential anyway, repackage it as an `∃`
  inside one binder and say so in the docstring.
- **U5.** Never apply `.{…}` positionally to an unpinned declaration.
- **U6.** Name the base type's universe `u`, then `v, w, x` in order of first
  appearance.

## 9. Tactics and tools

Try tactics in this order:

| Goal | First | Then |
|---|---|---|
| algebraic identity | `ring` | `field_simp; ring` |
| non-negativity | `positivity` | `linarith` |
| numeric inequality | `norm_num` | `linarith` |
| definitional equality | `rfl` | `unfold …; rfl` |
| diagram or naturality | `aesop_cat` | `slice_lhs`, `slice_rhs` |
| anything else | `simp` | `aesop` |

Prefer the Lean MCP tools to shell builds: use `lean_diagnostic_messages`,
not `lake build` and parsing; `lean_goal`, not scripts; `lean_leansearch` and
`lean_loogle`, not grepping Mathlib; `lean_multi_attempt`, not an
edit-and-build loop; and `lean_verify` for axiom audits.

## Related

- [`proof-verification`](proof-verification.md): recording whether a claim
  is verified.
- [`lean-proof-vacuity-audit`](../folio-paper-adapter/lean-proof-vacuity-audit.md):
  the detectors for §4.
- [`conjecture-propagation`](conjecture-propagation.md): how conjectures are
  carried in Lean.
