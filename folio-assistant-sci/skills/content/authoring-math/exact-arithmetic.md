---
name: exact-arithmetic
description: >
  Compute that feeds a mathematical claim carries exact or arbitrary-precision
  values end to end: never float64 arithmetic or float aggregation, a float64
  input poisons the result, a float agreement is never "exact", probes are not
  exempt, and a red precision gate is fixed at the producer and never by
  widening a baseline.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
output: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
---

# Exact and arbitrary-precision arithmetic in compute

Origin: litlfred/qou `AGENTS.md` §"QA is agent-owned", in its NO-FLOAT64 and
"probes are not exempt" rules (owner directive 2026-08-18). qou's gate is
`scripts/precision-gates.sh`, and its helpers are `_precision.fmt` and
`mpmath`.

## Rules for every compute script, probes included

1. **Never compute in `float`.** Carry an arbitrary-precision type (such as
   `mpmath.mpf`), or an exact one (`Fraction`, a symbolic field), end to end.
   Converting to `float` is allowed only to *display* a value, and even then
   a precision-aware formatter is better. Arithmetic against a converted
   float is a computation and a defect.
2. **Never aggregate floats** with `statistics`, `math` or `sum()`. Error
   accumulates across a large sample. Use the arbitrary-precision
   equivalents, or exact rationals when the quantity is exact.
3. **A float64 input poisons the whole result.** If a script reads a float64
   table, its output resolves to about 1e-16 whatever is true. Either find an
   exact route, or say the question is **unanswered**. Never ship it as
   "answered, with a caveat".
4. **Never call a float64 agreement "exact", "identical" or "to N digits".**
   Agreement at 1e-16 is the floor of the arithmetic, not evidence about the
   mathematics. Say "agrees to the limit of the arithmetic used, which cannot
   distinguish X from Y".
5. **Probes are not exempt.** "It emits no witness, so precision does not
   matter" inverts the risk. A witness is a number someone re-derives. A
   probe's conclusion is an argument that gets written into work items, audit
   docs and content blocks, where nothing re-derives it.

## Gates

- Run the folio's precision gate before committing any compute script, probe
  or witness. It should run every check in one pass and not stop at the
  first failure.
- **Never turn a red run green by widening a baseline.** Fix the producer by
  carrying the value at full precision from its source. Baselines drain; they
  never grow.

## Related

- [`fitting-discipline`](fitting-discipline.md): writing ≈ for values
  evaluated at a calibrated parameter.
- [`lp-sdp-duals`](lp-sdp-duals.md): what optimisation witnesses record.
