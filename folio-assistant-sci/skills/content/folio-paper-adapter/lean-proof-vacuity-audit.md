---
name: lean-proof-vacuity-audit
description: >-
  Detect and fix Lean "vacuous proof" anti-patterns — declarations that
  type-check, are sorry-free and axiom-clean, and whose statement matches the
  .md, yet carry NO mathematical content (they assume what they claim, conclude
  something trivially true, or rest on a false premise). These slip past
  `proof-statement-integrity` (which only checks signature-stability + an axiom
  sweep), so detection is semantic and agent-checked. Use when auditing Lean for
  circular / vacuous / trivially-true proofs, after a batch
  proof-statement-integrity normalization (the batch "wrap the conclusion in a
  structure field and project it" fix produces these), or when a "theorem" looks
  too easy. Emits per-block QA sidecar params under the `proof-no-*` criteria.
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# lean-proof-vacuity-audit

A proof can be **sorry-free, axiom-clean, and statement-faithful** and still
prove **nothing**. `proof-statement-integrity` guards the *statement* (signature
unchanged vs prior commit, no `sorryAx`) but not the *content*. This skill
catches the family of **vacuous proofs** — proofs whose validity is purely
syntactic — and drains them to honest representations.

## The anti-pattern family

### 1. Self-assuming projection (circular) — `proof-no-self-assuming-projection`

The conclusion is carried as a `structure`/`class` field and the proof returns
that field verbatim. The other fields (the would-be hypotheses) are unused.

```lean
structure D (S) where
  hyp1 : ...                                   -- decoration, NEVER used
  exists_lambda : ∃ λ, ∀ r, phi r = λ * psi r  -- ← the CONCLUSION, as a field
theorem foo (S) (d : D S) :
    ∃ λ, ∀ r, d.phi r = λ * d.psi r := d.exists_lambda   -- ← P ⊢ P, vacuous
```

The goal is *literally the type of* `d.exists_lambda`. Equivalent shapes:
`:= ⟨d.claim_a, d.claim_b⟩` (conjunction of conclusion-fields), `:= by exact
d.claim`, `:= ctx.claim_foo`, class form `[C M] … := C.field`.

### 2. Trivial-true conclusion — `proof-no-trivial-true`

The stated goal is a tautology, so any proof is content-free.

```lean
theorem foo (heavy hypotheses) : True := trivial          -- conclusion is True
theorem bar : (0 : R) = 0 := rfl                          -- tautology
theorem baz : x = x := rfl                                 -- reflexivity dressed as a result
structure D where holds : Prop := True                     -- a "Prop" field pinned to True
```

Watch for a `holds : Prop` / `claim : Prop` field that is later **instantiated
as `True`**, or a conclusion that `simp`/`tauto`/`trivial` closes with no use of
the hypotheses.

**The `theorem`→`def` dodge (STRICT — forbidden).** Re-declaring a
vacuous `theorem X : True := trivial` as `def X : True := trivial` (or
`abbrev`/`instance`) can hide it from detectors that key on the provable kinds.
A trivial-bodied `: True` `def` is flagged as pattern **`def-disguised-true`**.
Carve-outs: a shadow-stub (real decl resolves elsewhere) or a
`conjecture`-block Lean placeholder (sibling `.ts` is `conjecture(...)`) →
exempt. Per **the project authoring conventions**, dodging an audit this way is a review failure;
the honest dispositions are *prove it* / *state the real proposition with
`sorry` + `-- Ref:`* / *demote to `conjecture`* — never a vacuous `def : True`.

### 3. False / unsatisfiable premise (vacuously true) — `proof-no-false-premise`

A hypothesis can never hold, so the theorem is vacuously true and asserts
nothing about the intended domain.

```lean
theorem foo (h : (0 : R) = 1) : Anything := absurd h (by norm_num)   -- premise impossible
theorem bar (h : n < 0) (hn : n : ℕ) : P n := (Nat.not_lt_zero n h).elim
```

### 4. Unused hypotheses (statement weaker than intended) — `proof-no-unused-hypotheses`

*All* declared hypotheses are unused. Sometimes legitimate (uniformity across a
family), but frequently a signal that the statement was weakened until it became
trivial, or that the "hypotheses" are scaffolding for a circular field-projection.
Agent judges intent.

### 5. `decide` / `native_decide` masking — `proof-no-decide-masking`

A non-trivial statement is closed by `decide`/`native_decide`, trusting the
kernel/compiler evaluator instead of proving structure. `native_decide` adds
`Lean.ofReduceBool` to the axiom set — an integrity concern in its own right.
The runnable scanner (below) flags **only `native_decide`**; a plain `decide`
on a small decidable goal (`(-1:ℤ)^6 = 1`, `genus 11 = 5`) is
idiomatic and not a defect.

### 6. Axiom that is a candidate to prove — `proof-no-provable-axiom`

An `axiom` carrying **no bibliographic `-- Ref:` justification** (and no
`[cite]` / DOI / URL in its docstring) asserts content with nothing backing
it — it should either be **proved** (converted to a `theorem`) or **cited**
(marked a genuine external input). It guards against *leaving provable or
unjustified content as a global axiom*; guarding against *adding* axioms is a
consuming folio's `#print axioms` gate (the `proof-no-axiom-growth` stub that
once named it was retired 2026-11-21).

```lean
axiom my_identity (x : R) : f x = g x          -- no -- Ref:, looks provable → flag
```

Tiers (agent-confirmed):

- **provable** — Mathlib or a short argument discharges it ⇒ prove it (recipe-1).
- **legitimate-but-uncited** — a genuine external input (deep theorem,
  opaque postulated construction) ⇒ add a `-- Ref:` (recipe-3), do NOT pretend
  to prove it.
- **conditional input** — belongs as a `[Class]` hypothesis on downstream
  consumers (recipe-2 / §3b-cond) rather than a global axiom.

Do **not** flag an axiom that already carries a `-- Ref:` / citation — resting
on a cited upstream result is sound.

**An API that is hard to unfold is not a reason to axiomatize**, and running
out of attempts leaves an annotated `sorry`, never an `axiom` — both cases land
in tier **provable**. Worked case and rule:
`bidirectional-agentic-autoformalization` §"Refusals" in
`folio-assistant-sci/methodologies/`.

## Why `proof-statement-integrity` misses all of these

`proof-statement-integrity` (agent-checked) verifies only that the
provable-kind signature is unchanged (or restated in the same `.md` + `.ts`
diff) and that `lean_verify` shows no `sorryAx` / unexpected axioms. A
self-assuming projection passes both: vacuity is a property of the proof term.

## Legit vs. anti — the discriminators

Do **not** flag these legitimate patterns:

- **§3b-cond conditional-class** where the proof **composes** multiple class
  fields or **applies lemmas** to *derive* the conclusion — `Iff.intro h.fwd
  h.bwd`, `h.step1.trans h.step2`, `by rw [h.a]; exact h.b`, `by linarith
  [h.x, h.y]`. The class fields encode *hypotheses*; the theorem *derives*. This
  is the shape §3b-cond item 5 of the project authoring conventions requires.
- **Honest named axiom with `-- Ref:`** for a genuine external input, where
  downstream theorems **`obtain`/consume** it rather than re-assuming the
  conclusion. Resting on a cited upstream axiom is sound; smuggling the
  conclusion into a local field is not.
- **A field that is a genuine hypothesis** the theorem then *uses*.
- **Unused hypothesis kept for family uniformity** (the agent should confirm the
  statement is non-trivial despite the unused binder).

The single discriminator for #1: does the proof **return a conclusion-typed
field verbatim** (anti) or **derive the conclusion from hypothesis-typed fields**
(legit)? `obtain ⟨…⟩ := upstream; <derivation>` is legit; `:= d.<conclusion>` is
not.

## Sibling-resolution stubs — delete shadows, flag placeholders (do NOT bless)

A **sibling-resolution stub** is a content-block `.lean` sibling whose body is
`theorem foo : True := trivial` with a docstring `**Sibling-resolution stub** …`.
The criterion evaluates the decl the block's `lean.ref` **resolves to**
(`export-json.ts`: sibling **first**, then `<lakeRoot>/<Decl/Path>.lean`), so a
trivial sibling *shadows* the real library decl. Handle each by class — never
silently bless a bare `: True`:

- **Shadow** — the ref's decl-path resolves to a real library decl. The stub is
  pure shadowing: **delete it** (the block then resolves to the real proof). Do
  NOT exempt. See the **no-shadowing-stubs** directive in the project authoring conventions.
- **Genuine placeholder** — no library formalisation exists. The block is an
  *unformalised* proposition asserting `: True` — **flag it** (honest fix: state
  the real proposition with `sorry` + `-- Ref:`, or demote to `conjecture`).
- **`definition`** blocks require a sibling — it must carry the **real**
  formalisation, never `: True`.

Detect a stub by: docstring `Sibling-resolution stub`, OR body `: True := by
trivial` / `:= trivial`. A stub *corrupted* into a `: True ∧ True := ⟨d.f1,…⟩`
projection is the self-assuming-projection anti-pattern — restore the honest
stub, then apply the shadow/placeholder rule above.

## Fix recipe (priority order)

When a vacuous proof is confirmed, make it **honest** — do not hand-wave a fake
proof:

1. **Genuine proof (best).** Restructure so the carrier's fields are genuine
   *hypotheses* (or come from a cited upstream result via `obtain`), and the
   theorem **derives** the conclusion (the cited import is load-bearing).
2. **§3b-cond conditional-class.** If the result depends on a genuine conjecture,
   axiomatise the conjecture's **inputs** as a `class`, carry it as an explicit
   `[Instance]` hypothesis, and **derive** the conclusion (non-degenerate per
   §3b-cond item 5). Add the conditional banner to the `.md`.
3. **Honest named axiom with `-- Ref:`.** If the content is a legitimate external
   input, make it a clearly-named `axiom` with a bibliographic `-- Ref:` and have
   downstream theorems **consume** it.
4. **Demote the block kind `theorem` → `conjecture`.** If the statement is
   genuinely unproved and not yet a rigorous conditional, change the `.ts` kind
   to `conjecture` (and update `.md`). This is a claim change — surface it to the
   owner before committing.

**Never** the batch anti-fix: wrapping the conclusion in a structure field and
projecting it. That converts a *visible* gap (`sorry`) into an *invisible* one.

### Demonstrating non-degeneracy — the theorem-pair pattern

Step 2 requires the conditional class to be "non-degenerate", and that is where
most of these go wrong: a class is written, a `canonical` instance sets its data
to zero so the propositional field becomes `rfl`, and the class asserts nothing
for anyone. Demoting `instance` → `def` stops typeclass resolution supplying it
silently, but it does not *say* what the hypothesis is worth.

**Parameterise the class over the data, then state the residual vacuity as a
proved pair.** Worked example in
the qou folio's `QOU/Archimedean/JetOrderIndependence.lean` — read it before
inventing your own:

```lean
/-- The identically-zero transport error. -/
def trivialError : TransportErrorData where
  shadow := fun _ => 0
  physical := fun _ => 0
  ...

/-- **The bound is vacuous at the zero error (PROVED).** So an instance for an
    *unspecified* `E` asserts nothing: it is satisfiable. -/
instance trivialError_bound : SurrealParallelTransportBound trivialError where ...

/-- **…and non-vacuous at any error with a non-zero physical shadow (PROVED).**
    For a specific `E` the bound is a real constraint that can fail. -/
theorem not_bound_of_physical_ne_zero (h : E.physical N ≠ 0) :
    ¬ Nonempty (SurrealParallelTransportBound E) := ...
```

Together the pair says what an instance buys: **nothing until the datum is
pinned down, a real constraint once it is.** Parameterising alone is not
enough — a consumer can still instantiate at the zero datum; the pair closes
that. (A non-degeneracy field would forbid the trivial model and also forbid
saying anything about it.)

Detected mechanically by **two** criteria in `folio-assistant-sci/pipeline/qa-checkers-vacuity.ts`,
which partition the defect rather than overlap — a decl the first flags is
skipped by the second:

- `lean-no-vacuous-instance-data` — degenerate data *written as a constant*
  (`_ := 0`, `PUnit.unit`, `default`) plus a reflexivity discharge.
- `lean-no-definitional-laundering` — data that is **not** constant and is still
  chosen so the claim becomes `rfl`. Three shapes: an argument-ignoring body
  (`def F (args…) : Prop := True`), a constant one lambda deep
  (`member := fun _ => True`), and a field defined to BE the right-hand side its
  class field compares against (`w := fun _ => cableWidthColor` under
  `is_color : ∀ A, w A = cableWidthColor`).

The two detectors find disjoint sets; running only one of them is running
half the check.

The third shape grades `warn`, not `fail`, and says "REVIEW (not a verdict)" in
its own evidence. Pinning a field to a formula and observing the law then holds
by `rfl` is a legitimate way to exhibit a model; whether the class field was a
*constraint* the instance had to meet or a *definition* it was entitled to make
is a question about what the class was for, and no regex answers it. Answer it
and record the answer — do not treat the hit as a defect, and do not dismiss it
because the docstring already argues it is fine.

## Detection heuristic (candidate grep → agent confirmation)

Tool `lean-shape-audits` lists the candidates of four more shapes: a constant
`def` under an axiom, a decoy hypothesis (`P : Prop`, `p : P`, `f : P → C` in one
class), a stated `t = t`, and a tactic proof that only projects its own context.

Tool `lean-restatement-audits` lists the candidates that restate what they are
given: a proof that hands back a hypothesis, a carrier field, or a tuple or
rewrite of them; a hypothesis that another file of the same directory proves;
and a conclusion `∃ x, x = e`.

Tool `lean-local-definition-audits` lists and grades the candidates that hold
because of the file's own definitions: a proof by unfolding, a definition with a
literal `0` factor, and a theorem named after outside mathematics that speaks
only of its own file.

Tool `lean-assertion-audits` lists and grades the candidates that assert too
much or nothing: an axiom stated for a wider domain than its subject, a class
with no content, a claim that ranges over what was meant to be fixed, a field
that proves its own claim, a name that promises a structure the statement lacks,
and a class that nothing provides.

Tool `lean-name-audits` lists and grades the names that a block's Lean file
declares and the library declares too. When only one of the two is an axiom, the
other shows a proof that the folio does not have, or hides one that it has.

0. **Runnable scanner (preferred).** `bun run
   content/pipeline/lean-vacuity-axiom-audit.ts` walks every `.lean` (library
   trees + content-block siblings), strips comments/docstrings, and emits a
   witness JSON (`docs/audits/<date>-lean-vacuity-axiom-audit.json`) keyed by
   path, with one entry per category (#1–#6 above). It exempts sibling-stub
   *shadows* (real formalisation resolvable via `lean.ref` / docstring) and
   field *compositions* that derive. `--write-sidecars` upserts
   `reviewer.kind="script"` candidate entries on the owning blocks' `.qa.json`.

1. **Cheap candidate filter** (regex):
   - proof body `:=\s*\w+\.\w+\s*$`, `:=\s*⟨[^⟩]*\.\w+[^⟩]*⟩`, `:= by\s+exact\s+\w+\.\w+`, `:= ctx\.`, `:= d\.`, `:= h\.`
   - conclusion `: True`, `: .* = .*` where both sides identical, `holds : Prop`
   - `decide`, `native_decide`
   - structures whose field names are `claim_*`, `exists_*`, `*_holds`, `result`, `property`, `spec`, `main`
2. **Agent confirmation** (this skill / `lean-proof-review`): open the file, read
   the carrier's definition, check whether the projected field's type unifies
   with the goal (up to bound variables), and whether sibling fields are used.
   Apply the legit-vs-anti discriminator above. Record verdict + evidence.

### 7. `: True` carrier field — `proof-claims-unencoded` / pattern `true-class-field`

A `class`/`structure` field typed literally `: True` (or `True ∧ … ∧ True`, or a
`Prop := True` default) carries **zero** content — every instance satisfies it,
so a downstream consumer that takes the field as a hypothesis assumes nothing.
This is the *field-level* analogue of a `: True` conclusion, and it is the gap
that the empty-prop-carrier (zero-field) and claims-unencoded (≥2 enumerated
bullets) detectors both structurally miss: a **single** `: True` field on an
otherwise-populated carrier. Worst case: a conjecture carrier with `holds : True`
that a trivial `instance … := ⟨⟩` then "closes" (fabricating a content-free
instance of an open conjecture). **Honest fix:** encode the real property as the
field type, or — for genuinely-open infrastructure Mathlib lacks — annotate the
field `opaque marker` / `@marker` (then it is **exempt-but-tracked**), never
leave a bare un-annotated `: True`.

> **Escalation signal on trivial-true.** A `placeholder-true` /
> `def-disguised-true` whose docstring carries theorem-assertion language
> (`**Theorem**` / `**Lemma**` / `**Proposition**`) and is **not** a conjecture
> carrier should be annotated *"docstring asserts a provable claim while the Lean
> concludes `True`"* — a real claim hidden behind a tautology, distinct from an
> honest open conjecture.

## Agent-inspection ledger — making agent confirmation mandatory

The detector is **high-recall**; the legit-vs-genuine call needs an agent (a
`decide` on a true concrete fact is legit; a `: True` hiding a real theorem is
not). A content block's verdict lands on its `<block>.qa.json` sidecar. A
standalone library `.lean` (`content/**/lean/<Paper>/**/*.lean`, no
`.ts`/`.md` sibling) has no sidecar, so its verdict goes in the **review
ledger**:

```bash
# Seed/refresh: new + file-changed candidates become `needs-agent`.
bun run content/pipeline/lean-vacuity-axiom-audit.ts content/<paper> \
  --review-ledger docs/audits/lean-vacuity-review-ledger.json
# Enforce: exit 1 if ANY non-exempt candidate lacks a FRESH agent verdict.
bun run content/pipeline/lean-vacuity-axiom-audit.ts content/<paper> \
  --check-ledger docs/audits/lean-vacuity-review-ledger.json
```

- **Ledger** (`lean-vacuity-review/v1`, committed): keyed by
  `<relpath>::<decl>::<category>`; each entry records the agent `verdict`
  (`genuine` | `legit` | `advisory` | `needs-agent`), optional `disposition` /
  `evidence` / `reviewer`, and the **`.lean` sha at review time**.
- **Staleness = re-review.** If the `.lean` changes after a verdict, `file_sha`
  drifts and `--review-ledger` resets the entry to `needs-agent`
  (preserving `stale_prev_verdict`). A verdict only counts while it matches the
  file it was made against — the machine cannot bless a candidate, only an agent
  verdict can, and only while fresh.
- **Resolved candidates are pruned** automatically (a fixed file no longer
  flags, so its key drops out).
- **The agent workflow:** run `--review-ledger` to materialise the queue, inspect
  each `needs-agent` entry per the legit-vs-anti discriminators above, write the
  verdict (+ disposition/evidence) into the ledger, fix every `genuine` /
  `advisory` candidate, then `--check-ledger` must pass.

## QA criteria (sidecar params) — wiring

Mirrors the existing `proof-statement-integrity` model (Agent-checked,
`automated: false`). Per-block sidecar `<block>.qa.json` gains a
`criteria["proof-no-<x>"]` array of `QaCriterionEntry` with `reviewer.kind =
"agent"`.

| criterion id | status | anti-pattern |
|---|---|---|
| `proof-no-self-assuming-projection` | active | #1 circular projection |
| `proof-no-trivial-true` | active | #2 tautological conclusion |
| `proof-no-false-premise` | active | #3 vacuously true |
| `proof-no-unused-hypotheses` | active | #4 weakened statement |
| `proof-no-decide-masking` | active | #5 evaluator masking (`native_decide`) |
| `proof-no-provable-axiom` | active | #6 uncited / provable axiom |

**Minimal wiring:**

1. `cat-harness-tools/pipeline/qa-criteria-registry.ts` — add a `QaCriterionDefinition`
   to the `PROOF` array (it auto-flows into `QA_CRITERIA_REGISTRY`,
   `PROOF_WATCHER_CRITERIA`, and the `proof` watcher axis). Use:
   `domain: "proof"`, `default_severity: "critical"`, `depends_on: ["lean"]`,
   `automated: false`, `applies_to: ["theorem","lemma","proposition","corollary"]`.
2. `skills/content/folio-paper-adapter/proof-integration-watcher.md` — add a dispatch row per
   criterion → `lean-proof-review` (logic-validity review type).
3. No new checker file: `qa-sweep` marks `automated: false` criteria
   `needs-agent`; `proof-integration-watcher` dispatches an agent that runs this
   skill and writes the `reviewer.kind="agent"` sidecar entry.

`bun run cat-harness-tools/pipeline/qa-sweep.ts <block-path> --only proof-no-self-assuming-projection`
marks the entry `needs-agent`; the agent then fills the verdict.

## Audit + drain workflow

1. **Audit:** grep candidates across all `.lean` (library trees + content-block
   siblings), agent-confirm, record findings in
   `docs/audits/<date>-lean-vacuous-proof-audit.md`.
2. **Classify:** assign each confirmed instance a fix from the recipe (1–4).
   Recipe-4 (demote to conjecture) items are claim changes — list them for owner
   sign-off, don't auto-demote.
3. **Drain:** fix file-by-file (or small directory batches), microcommit per
   AGENTS.md branch+PR policy, verify each with `lean`-direct against the
   restored cache oleans (per `lean-environment-setup.md`).
4. **Backfill sidecars:** run `qa-sweep --only <criterion>` on the drained blocks
   so the green verdict is recorded.
