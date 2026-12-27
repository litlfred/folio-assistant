---
name: lp-sdp-duals
description: >
  Every LP or SDP a folio's compute solves records the dual as well as the
  primal in its witness: shadow prices, the active set, both objectives and
  the duality gap. Solving only the primal throws away which constraints
  bind, which is often the structural answer.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/bootstrap/v0/schemas/skills/shared/message.schema.json
---

# LP and SDP duals are first-class output

Origin: litlfred/qou `AGENTS.md` §"LP / SDP duals". There, 58 of 58 LP/SDP
witnesses lacked the dual when the rule was added. qou's solver is
`computations/lp_dual_solver.py`, and its check is
`computations/lp_dual_witness_validator.py`.

## The rule

Every optimisation-based compute (operator selection, shadow prices,
resource or channel allocation) emits **both** primal and dual variables in
its witness JSON:

| field | meaning |
|---|---|
| `y0_star` | shadow price of the normalising (net) constraint |
| `y_star` | shadow prices of the inequality constraints (≥ 0) |
| `active_set` | the indices `i` with `y_star[i] > 0` |
| `primal_obj` | `Σᵢ tᵢ xᵢ*` |
| `dual_obj` | the dual objective (equal to `primal_obj` under strong duality) |
| `duality_gap` | `|primal_obj − dual_obj|` |

## Why

The dual variables say **which constraints bind**. That active set is often
the structural content of the result: the sub-structures a solution actually
saturates. A primal-only solve keeps the number and loses the explanation.

## How

- Route every solve through one shared entry point whose result carries all
  the fields above. Do not call the solver ad hoc.
- Keep a validator that scans witnesses whose name or description signals an
  LP or SDP and checks that the dual fields are present. Narrow its hints so
  that symbolic feasibility certificates are not flagged.
- Quote the validator's live count, never a dated baseline.
