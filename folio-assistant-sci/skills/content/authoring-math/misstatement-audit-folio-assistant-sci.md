---
name: misstatement-audit-folio-assistant-sci
description: >-
  The mathematics and physics overlay of core's `misstatement-audit`: which
  authority answers each kind of factual assertion in a paper folio (knot and
  link names, braid closures, invariants, integer sequences, number fields,
  physical constants, fits and comparisons with measurement), how to query it, and the patterns that mark such an
  assertion in prose. Use with `misstatement-audit` when auditing a paper
  folio's nodes for QA criterion `misstatement`.
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Misstatement audit: the mathematics and physics overlay

Core's `misstatement-audit` is the process: list a node's assertions of fact,
check each against an authority, record a verdict for criterion
`misstatement` by a reviewer who is not the author. This overlay says which
authority to use for the assertions a mathematics or physics paper makes. How
to query each database is the harness skill
`online-sequence-and-knot-databases`; this skill does not repeat it.

## The case that started it

A paper called the two-component link 7²₁ (L7a6) a "Whitehead-pair". SnapPy
identifies its exterior as the 2-bridge link b(14,3). The braid word, the
Rolfsen name and the volume quoted in the node were each self-consistent, and
every structural criterion passed. Only the census lookup caught it.

## Authorities by assertion

| assertion in the prose | pattern to look for | authority | what to compare |
|---|---|---|---|
| a knot or link is named | Rolfsen names (`4_1`, `7^2_1`), LinkInfo names (`L7a6`), Thistlethwaite names, nicknames (figure-eight, Whitehead, Borromean) | KnotInfo / LinkInfo, and SnapPy `Manifold(name).identify()` | the name, the nickname, and the census identification all denote the same object |
| a braid closes to a named knot or link | a braid word next to a name | SnapPy `Link(braid_closure=…)`, then `.exterior().identify()` | the closure's identification against the name |
| an invariant's value | volume, Chern–Simons, determinant, signature, polynomials, crossing or braid index | SnapPy at high precision; KnotInfo / LinkInfo columns | the quoted value, to the digits quoted, under the stated convention (mirror, orientation, normalisation) |
| an integer sequence is identified | "the sequence 1, 3, 12, …", an A-number | OEIS | the terms against the A-number's terms |
| a number field or L-value | a discriminant, a field label, a special value | LMFDB | the label against the defining data |
| a constant is identified | a closed form for a decimal | `mpmath` at ≥ 80 digits, PSLQ | the closed form against the decimal |
| a physical constant or measurement | CODATA or PDG quantities | the cited edition of CODATA, PDG or AME | the value and its uncertainty, with the edition named |
| a cited theorem | "by Theorem 3.2 of [X]" | the source, at the place cited | that the cited statement is what the prose uses |

A nickname is the most common misstatement: it names a family ("a
Whitehead-type link"), a specific link, or a resemblance, and the prose rarely
says which. Read it as naming a specific link unless the text says otherwise,
and check that link.

## Loose statements in a model compared with measurement

A paper that computes values and compares them with measurement has its own
overclaims. Check each against the folio's calibration list (skill
`fitting-discipline`) and its accuracy table:

| wording | check |
|---|---|
| "no fitted constants", "nothing is tuned", "parameter-free" | every input of the computation against the declared calibrations; a fitted integer is a fitted constant |
| "matches", "a closer match", "agrees" | the deviation in standard uncertainties, and whether the measured value was an input; outside the error bar is a miss |
| "predicts" | the inputs named in the sentence against the inputs the script reads |
| a result with no status word | the status of every node it depends on (skill `conjecture-propagation`) |
| "X is Y" between a physical object and a mathematical one | what the construction shows: is, is represented by, acts on, interacts on |
| "forces", "determines", "unique" | the equivalences the proof holds up to (scale, sign, swap) and the alternatives it leaves |
| "stable across a window around q0" or similar loci | the range the proof gives, with its endpoints |

## Conventions are part of the assertion

A value is only correct under a convention. Before marking a value
`misstatement`, check it under the conventions the node states, and if it
states none, under the common ones (mirror image, orientation, unreduced or
normalised Jones polynomial). If it is right under one reading and wrong under
the one stated, it is a `misstatement`. If no reading is stated and it is
right under one, it is `imprecise`, and the finding names the convention to
state.

## Empirical values

Measured physical values are data, not mathematics. A node that is a formal
statement must not depend on one (the owner's standing rule). When a
mathematical node quotes a measured value as if it were part of a result,
record it as a `misstatement` of the node's status, not only of the value.

## Mechanical seed checks

**The probe**, `scripts/knot-link-census-probe.py` (needs SnapPy), runs on
demand. It reads a folio's Markdown, outside `library/`, and on each line
pairs the things the sentence says are the same object:

- a nickname and the census name next to it ("Whitehead link $5^2_1$",
  "$7^2_1$ (Whitehead-pair)");
- a braid word and the name it is said to close to (`=`, `\to`, "closure
  of", "(Hopf closure $T(2,2)$)", or a table's next column when that cell
  opens with the name);
- a quoted volume and the object whose volume it is (`Vol(4_1) \approx
  2.0299`, "$7^2_1$, volume $\approx 4.74950$").

It checks each pair with SnapPy, and records the result in a witness,
`knot-link-census-witness/v1`, keyed by file and the file's hash. A barred
letter (`\bar\sigma`) is checked on both uniform branches, words are
Markov-destabilised, and torus links are recognised from their words, so a
non-hyperbolic closure still gets an answer. A pair it cannot settle is
`agree: null`, never agreement.

It is deliberately strict about what counts as a pairing: two knots named in
one sentence are not an identification, and a parenthesis after a braid
("($4_1$ period coupling)") names another object. On its first run over a
folio of about 300 such pairings, it raised three candidates and left none
unsettled: the 7²₁ "Whitehead-pair", and two words called the trefoil
$T_{2,3}$ whose closures on three strands are the Hopf link.

Run it, then commit the witness at
`<site dir>/audits/knot-link-census.witness.json`:

```sh
pip install snappy
python3 -I <sci>/scripts/knot-link-census-probe.py --root . \
    --out <site dir>/audits/knot-link-census.witness.json
```

**The sweep checker**, criterion `misstatement-knot-link-census`, reads that
witness for each block: `warn` on a disagreement, with the line and what
SnapPy found; `warn` when the block changed since the witness was written, or
names a census object and is not in it; `pass` when every pairing agrees;
`n/a` when the block names no knot or link. It needs no SnapPy.

Both are evidence for step 1 of the core process. Neither writes the
`misstatement` verdict: a candidate goes to a reviewer, who reads the
sentence.
