---
name: fitting-discipline
description: >
  For a folio that builds a mathematical model and compares it with
  measurement: everything is a model object unless it is being compared,
  nothing is fitted beyond the folio's declared calibration, the kinds of
  fitting agents miss, why a less accurate derived route outranks a more
  accurate fitted one, what to do instead, and writing ≈ for derived values.
allowed-tools: Read Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
---

# Fitting discipline for a model compared with measurement

Origin: litlfred/qou `AGENTS.md`, §"The paper is a MATHEMATICAL MODEL by
default" (owner ruling 2026-08-07), §"NO FITTING, EXCEPT CAL-1/2/3" (owner
directive 2026-09-05) and §7ab. A folio declares its **own** admissible
calibration set. qou's, CAL-1/2/3, is in its
`skills/local/calibration-and-fitting.md`.

## 1. Model by default

**Every object is a mathematical object unless it is being compared with
measurement.**

- **Named terms are model terms.** Calling a construction "electron" or
  "mass" is expository convention, just as a topologist calls a knot "the
  trefoil". The named quantity is defined inside the model.
- **Physics enters only at the comparison boundary,** where a model quantity
  is set against a reference value (CODATA, PDG, AME). Those comparisons are
  the empirical claims, and everything upstream of them is mathematics.
- **An incomplete derivation is no reason to drop the comparison.** Do not
  propose "split the maths off and drop the physics" as the fix for a
  derivation gap.

What this does **not** license:

- **The comparison points carry the whole empirical burden,** so a systematic
  that moves a compared quantity matters *more*, not less.
- **"It's just a model term" does not defend a wrong number.** A compared
  quantity is judged as a physical claim.
- **The no-fitting rule below is untouched:** a fitted quantity is a fit
  whatever it is called.

Measured values never enter a formal proof
(`req:content-lifecycle#no-measured-values-in-proofs`).

## 2. No fitting beyond the declared calibration

The deliverable is a **derivation**. A model is iterated toward the world,
and that iteration is impossible if anything is fitted: a fitted model cannot
be wrong in a way you can learn from, because it has already absorbed the
discrepancy that would have taught you something.

The only admissible inputs are the calibration set the folio declares.
Everything else is derived. There is no extra constant, no "one small tuned
factor", and no "we only picked the cutoff".

### What counts as fitting, including the kinds agents miss

- **Selection against the target:** choosing an *object* (a knot from a
  census, a partition, a truncation order, a branch) because it reproduces
  the measured value. No parameter is tuned and it is still a fit. The
  giveaway is a gap where no object matched.
- **Sweeping a discrete parameter for accuracy.** "The sweep shows `K = 6` is
  optimal" is a fitted parameter, optimal against the data.
- **Per-case dispatch:** a formula that branches on the case, with a
  different expression per branch, has one free choice per branch.
- **Importing an empirical term:** a phenomenological formula from the
  literature imports somebody else's fit.
- **A tolerance sized to its own miss.**

### The ranking rule agents get backwards

**Accuracy is not evidence of correctness, and a more accurate fitted route
is worth less than a less accurate derived one.** Only the derived one can be
iterated. Rank routes by derivational cleanliness first and treat accuracy as
a diagnostic, never as a tie-breaker that promotes a fitted route. Do not
recommend consolidating onto the most accurate route without first asking
what each route derives and what it selects.

### What to do instead

- If a derivation is specified but not implemented, **implement the
  specification** and report what it gives, even when that is worse. A
  documented honest miss is a result.
- If you cannot derive a quantity, say so and leave the gap visible. A gap is
  information; a gap filled with a chosen constant is not.
- If you catch yourself preferring a route because its numbers are better,
  stop and say so in the report.

## 3. Write ≈ for derived and compared values

A value evaluated at a fitted or calibrated parameter, or compared with
experiment, is written with `\approx` (or `\simeq`), **never** `=`:

```latex
m_p(q_0) \approx 938.272\ \text{MeV}             % right
m_p(q_0) = 938.272 + O(10^{-3})\ \text{MeV}      % also right: explicit error term
m_p(q_0) = 938.272\ \text{MeV}                   % wrong
```

Exact algebraic identities that hold for every parameter value use `=`.

## Related

- [`critical-distance`](critical-distance.md): saying "this looks fitted" is
  always allowed.
- [`claim-status-discipline`](claim-status-discipline.md) §3: a defined
  residual is not a derived decomposition.
- [`lean-discipline`](lean-discipline.md) §1, §5: never launder a fit through
  an axiom, and derive rather than fit inside Lean too.
