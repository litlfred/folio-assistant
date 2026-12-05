---
name: model-estimates-with-error
user_invocable: true
description: >
  Set a value a model computes beside a measured value, with error: record the
  observation with its standard uncertainty and provenance, propagate the
  inputs' uncertainty into the estimate, compare, and give the estimate a
  status on two axes (how it was made, how well it agrees) computed by
  estimate-status.dmn. Use for an accuracy table, a scorecard, a "the model
  gives X against a measured Y" sentence, or any prediction a science folio
  quotes.
allowed-tools: Bash Read Edit Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Model estimates with error

## What this is for

A science folio earns trust by showing where its model agrees with
measurement and where it does not, and by being honest about **why** a value
agrees. Two things are easy to blur and must stay apart:

- **how the value was made**: from the declared inputs alone, under a stated
  conjecture, or with something chosen because it lands near the measurement;
- **how well it agrees**: its pull against the measurement.

A close agreement says nothing about the first axis. A selected value at
0.002σ is still a fit, and a derived value at 10σ is still a genuine
prediction (owner, 2026-11-29, folio-assistant-sci#253).

The shape is always the same:

```
observation  (value ± u, unit, provenance)
     │
inputs ──► model f ──► estimate  (f(x) ± u_f, u_f² = J Σ Jᵀ)
                          │
                 comparison (residual, pull) ──► derivation status × agreement
```

## The vocabulary

Every word below is a concept of the `estimate-status` SKOS scheme
([`glossary/estimate-status.glossary.json`](../../glossary/estimate-status.glossary.json)).
Use the words exactly, and link the scheme from any page that shows a status.

| Axis | Value | Means |
|---|---|---|
| derivation status | **calibration** | one of the folio's declared inputs; not a prediction |
| | **derived** | computed from the inputs, every step proved or exact computation, nothing chosen by closeness |
| | **conditional** | computed from the inputs, resting on a named, unproved hypothesis |
| | **selected** (a fit) | something was chosen from alternatives because it lands near the measurement |
| | **unclassified** | nothing in the folio decides it yet; shown as a gap |
| agreement | **by construction** | the measurement was an input |
| | **within 1σ** / **within 3σ** | absolute pull at most 1 / at most 3 |
| | **discrepant** | absolute pull above 3 |
| | **not compared** | no measurement with a stated uncertainty |

**Open** ("the model does not yet reproduce the quantity") is read off the
axes as agreement = discrepant. It is never stored as a third status.

Precedence on the first axis is fixed: calibration, then selected, then
unclassified, then conditional, then derived. One selected ingredient makes
the whole estimate selected.

## Procedure

The process is [`processes/content/estimate-with-error.bpmn`](../../processes/content/estimate-with-error.bpmn),
with its checklist beside it.

### 1. Record the observation

Never type a measured value into a script or a block. Ingest it once and
address it:

| The value comes from | Ingest with | Address |
|---|---|---|
| a recommended-values table (CODATA, PDG, AME, NIST) | [`reference-dataset-ingestion`](reference-dataset-ingestion.md) | `{{ <instance>.library.<entry>.<slug> }}` |
| an observatory dataset (WHO GHO, World Bank, Eurostat, registries) | core's `trusted-data-observatory` | `{{ <instance>.library.<entry>.<slug> }}` |
| a measurement reported in one paper | core's `empirical-paper-results` | `{{ <instance>.library.<bib-slug>.empirical.<slug> }}` |

Whichever route, the observation must carry:

- the value as an **exact decimal string**, and its unit;
- its **standard uncertainty** (JCGM 100:2008). An interval or an expanded
  uncertainty is converted with its stated coverage factor, and the factor is
  recorded. A value exact by definition has `uncertainty: null`, never `0`;
- its **provenance**: edition or locator, where the copy was obtained, sha256;
- its **correlations**, when the source publishes them (CODATA publishes a
  correlation matrix). Record `none-published` rather than leaving it out.

The "ideal" bound is the publisher's: quote the source's own standard
uncertainty and never widen or narrow it.

### 2. Declare the inputs

List every measured value the model takes as an input, with its role. A folio
declares its calibration inputs once, and any other value fixed from data is a
fit: see [`fitting-discipline`](../content/authoring-math/fitting-discipline.md)
(requirement `req:math-sci-discipline#no-fitting-beyond-declared-calibration`).
A quantity computed from the inputs is never a calibration, even if it once was
one.

### 3. Compute the estimate and propagate

Compute `f(x)` in a witnessed computation, at the precision the folio
requires, and propagate the inputs' uncertainty:

- **linear** (default): `u_f² = J Σ Jᵀ`, with `J` the sensitivities of `f` to
  the inputs at the evaluation point and `Σ` the inputs' covariance;
- **monte-carlo** when `f` is strongly non-linear over the inputs' spread;
- **interval** when a guaranteed enclosure is wanted;
- **exact-inputs** when every input is exact, so `u_f` is null.

The **input floor** (relative `u_f` from the calibration inputs alone) is the
finest any comparison can test the model. State it beside any claim of
agreement finer than it.

A **model uncertainty** (truncation, approximation) is recorded apart from
`u_f`, with the bound that gives it. A bound sized to its own miss is a fit
(`req:math-sci-discipline#residual-not-decomposition`).

### 4. Compare

`residual = f(x) − y`, `relative = residual / y`, and the combined uncertainty
is the root sum of squares of the observation's uncertainty, `u_f` and any
model uncertainty, with any correlation between them. `pull = residual /
combined`. Store all four as decimal strings.

### 5. Give the status

Write a `folio-model-estimate/v1` record ([`schemas/model-estimate.ts`](../../schemas/model-estimate.ts)).
The schema computes both axes from the record's facts through
[`schemas/estimate-status.dmn`](../../schemas/estimate-status.dmn) and refuses
a record whose stored status the facts do not give.

For the first axis the facts are:

- a **basis**: a repository file with a verbatim excerpt that must still occur
  in it, which decides the status. No basis means unclassified;
- the **hypotheses** the value rests on, each named and linked. Proving a
  theorem under a hypothesis does not establish it
  ([`claim-status-discipline`](../content/authoring-math/claim-status-discipline.md),
  `req:math-sci-discipline#conditional-not-premise`);
- the **selection**, if anything was chosen by closeness: what, from how many
  alternatives, and where that is recorded.

### 6. Show it

A table of estimates is a computed visual: draw it with core's
`visual-computed` process from the records, never by hand. Every row shows
both axes. The page links the `estimate-status` scheme, so each status word
leads to its definition.

### 7. Adjudicate a disputed status

When a reviewer disputes a status, for example "this looks fitted", the
dispute goes through cat-harness's `adjudication` process. The adjudicator sees
the basis, the selection record and the computation, and the record changes
only through its facts.

## The formal boundary

A measured value never enters a formal proof. Lean states and proves the
mathematics (identities, bounds, the map from inputs to `f`). The estimate
record is the only place an observation meets a model value, and it lives
beside the proof, not inside it.

## Rules

- **Two axes, always both.** Never collapse them into one label.
- **Status is computed, never chosen.** Change the facts, not the label.
- **Exact strings.** No float holds an observation, an estimate or a pull.
- **One edition per comparison.** Never mix editions of a reference table in
  one estimate; the mix is a silent error term.
- **Report the failures beside the successes.** A discrepant derived row is
  information; hiding it to improve a table is a fit.
