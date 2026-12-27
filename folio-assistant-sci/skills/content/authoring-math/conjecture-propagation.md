---
name: conjecture-propagation
description: >
  How conjectures propagate through a paper folio's block graph and its Lean:
  a claim downstream of a conjecture is a conjecture unless it is a
  conditional-class result; when that exception holds; primary versus
  dependent conjectures derived from instance binders; carriers must assert
  content; and every remark needs formal backing.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
---

# Conjecture propagation and formal backing

Origin: litlfred/qou `AGENTS.md` §"Writing `.lean` proofs" §3, §3a, §3b,
§3b-cond (2026-05-02) and §3b-tax. The audits named here are the folio's own
(in qou, `folio/pipeline/lean-vacuity-axiom-audit.ts` and the
`conjectural-propagation` audit).

## 1. The propagation rule

A statement downstream of a conjecture, directly or transitively through
`uses[]`, **cannot** be a `theorem`, `proposition`, `lemma` or `corollary`
unless it meets the conditional-class exception (§2). Otherwise:

- the block becomes kind `conjecture`;
- a proof downstream of a conjecture becomes a `remark` with
  `interprets: "conj:…"`, a proof *sketch* rather than a proof;
- `remark` blocks may interpret conjectures freely, because they make no
  logical claim.

**Definitions are not forced to become conjectures.** A definition names a
construction, and naming is not a logical claim. But a definition whose
well-formedness depends on a conjecture (for example, "the unique X with
property P" when uniqueness is conjectural) says so in its prose and cites
whatever computational witnesses exist. Any provable block that uses that
definition is downstream of the conjecture, so compute the cone through
definitions too. An audit that flags a *definition* as a propagation
violation is a false positive.

## 2. The conditional-class exception

A provable block whose cone touches `conj:C` keeps its provable kind **only
if all five** of these hold:

1. **Class axiomatisation.** `conj:C` has a Lean `class C` whose fields
   encode the conjecture's content. The class instance is the only `sorry` in
   the downstream chain.
2. **Explicit hypothesis in Lean.** The downstream declaration takes `[C M]`
   as an explicit instance argument.
3. **Explicit banner in the prose.** The block opens with "**Theorem
   (conditional on `conj:C`).**" and cites the hypothesis where it is used.
4. **`uses[]` names the conjecture,** so the dependency can be audited from
   the manifest.
5. **It is not degenerate.** The class axiomatises *hypotheses*, never the
   conclusion. A class that carries the block's own conclusion as a field,
   with a "theorem" that only projects it, passes propagation and fails
   statement integrity. Carry the genuine sub-hypotheses and derive the
   conclusion from them.

When all five hold, the block is a rigorous conditional result: verified by
Lean modulo one named conjectural input. Keep the class and the theorem over
a generic ring ([`lean-discipline`](lean-discipline.md) §7).

```lean
class MyConjecture (M : Type*) : Prop where
  compatibility : ∀ x : FooData M, …       -- real content, never `True`

theorem downstream_result {M : Type*} [MyConjecture M] (x : FooData M) : … := by
  -- uses MyConjecture.compatibility as a hypothesis; otherwise fully verified
```

## 3. Primary and dependent conjectures

Every conjecture carrier is exactly one of two kinds, and the kind is
**derived from the Lean type**, never hand-tagged:

- **Primary:** its signature takes no other conjecture class as a
  hypothesis.
- **Dependent:** it takes a primary (or another dependent) class as an
  explicit `[Instance]` binder. That binder **is** the dependency edge.

A dependent conjecture stated flat and unconditionally is wrong: it smuggles
in the primary as if it were established. Thread the dependency through the
type:

```lean
class DependentGood (M : Type*) [PrimaryConj M] : Prop where
  consequence : …
```

## 4. A carrier must assert something

- An **empty** `class C : Prop`, with no fields, asserts nothing. Any
  `instance : C := ⟨⟩` discharges it.
- A carrier whose docstring promises named properties but encodes only weak
  non-triviality under-delivers on its own prose.
- A single field typed `: True` carries no content.

Fields must carry the conjecture's **content**, typically a
parameter-quantified statement in the shape of the claim. An unproved
primary is honestly represented by a content-bearing class **with no
instance**. Never fabricate a trivial instance to "close" it.

Detectors for these cases are high-recall candidates. Deciding whether a
candidate is legitimate or a genuine defect is an **agent** call, recorded in
a review ledger that goes stale when the file changes
([`lean-proof-vacuity-audit`](../folio-paper-adapter/lean-proof-vacuity-audit.md)).

## 5. No dangling remarks

Every `remark` needs formal backing. The structure is:

```
definition / proposition / lemma / theorem    (.lean: formal statement)
  └→ proof                                    (.lean: formal proof)
       └→ remark                              (.md: interpretation)
            └→ example / simulator            (concrete instances)
```

1. An interpretive remark sets `interprets:` to the provable block it
   interprets, and adds no new mathematical claim.
2. Glossary remarks that wrap library types are exempt.
3. Pure exposition with no logical content is `prose`, not `remark`.
4. A remark that makes a mathematical claim without `interprets` is
   **dangling**. Promote it to a provable block, link it, or demote it to
   `prose`.
5. Physics vocabulary in a remark (energy, force, particle) references the
   corresponding formal definition through `uses[]`
   ([`remark-audit`](../folio-paper-adapter/remark-audit.md)).

## Related

- [`lean-discipline`](lean-discipline.md): an axiom or class is not a proof.
- [`claim-status-discipline`](claim-status-discipline.md) §4: a conditional
  result never establishes its premise.
