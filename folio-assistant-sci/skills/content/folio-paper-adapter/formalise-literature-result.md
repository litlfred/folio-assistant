---
name: formalise-literature-result
description: >
  Formalise ONE result of a published paper as research, not as a stub: ingest
  the paper, extract its results as KG nodes, formalise only what the author
  asks for or a folio conjecture needs, reuse an existing formalisation (this
  corpus or Mathlib and other Lean libraries), state the paper's theorem
  faithfully with its proof as the template, stage what does not close, and
  round-trip both the statement and the result into a verdict node that goes
  stale. A generalisation is a separate declaration that implies the paper's,
  with provenance in the narrative and in the KG. The method of
  Process_FormaliseLiteratureResult and Process_GeneraliseLiteratureResult.
allowed-tools: Read Write Edit Bash Grep Glob
---

# Formalise a literature result

**What a paper proved is the paper's. What Lean proves is Lean's. This skill
is the bridge between the two, and a record of how far the bridge reaches.**

The processes are
[`formalise-literature-result.bpmn`](../../../processes/content/formalise-literature-result.bpmn)
and its sub-process
[`generalise-literature-result.bpmn`](../../../processes/content/generalise-literature-result.bpmn);
each has a generated checklist beside it. This skill is the method their steps
name. It does not repeat [`cited-result-escalation`](cited-result-escalation.md),
which already gives the ladder of rungs, the `Cited result: <claim id>` link
and the named hypothesis. This skill adds what that one leaves out: when to
formalise, how to reuse existing formalisations, staged proof attempts, the
two-part round-trip verdict, and generalisation with provenance.

## Where each part lives

| | where | why |
|---|---|---|
| the paper (PDF) | the folio's private repository | the source is not ours to republish (owner, 2026-11-25) |
| sections, claim nodes, KG | the folio's `library/<doc-id>/` | derived; fair use |
| Lean declarations, blocks, verdict and provenance records | the folio | they are the folio's mathematics |
| this method and the processes | here, `folio-assistant-sci` | platform, not content ([`AGENTS.md`](../../../AGENTS.md)) |

A worked example is a folio's work, so it lives in the folio, not here.

## Step → skill

| step (BPMN id) | skill | status |
|---|---|---|
| ingest (`Call_Extract`, `Call_Derive`, `Call_BuildKg`) | core sub-processes `Process_ExtractStructure`, `Process_DeriveContent`, `Process_BuildL1Kg` | reused |
| `Task_ExtractResults` | [`paper-importer`](paper-importer.md) Stage B | reused |
| `Call_Publish` | core `Process_PublishExtractedStatements` | reused |
| `Call_PriorWork` | core `Process_DeepDocumentResearch` | reused |
| `Task_CiteStatus` | this skill § "Is it formalised already?", with `cited-result-audit` | new (the external lookup) |
| `GW_Desired`, `Task_RecordReason` | this skill § "When to formalise" | new |
| `Task_ImportExternal` | [`formalizer`](formalizer.md), this skill | reused + new |
| `Task_FormalisePaper` | `formalizer`, [`cited-result-escalation`](cited-result-escalation.md) Step 2, this skill § "State the paper's theorem" | reused + new |
| `Task_TryProof`, `Task_LogAttempt` | `formalizer`, [`proof-triage`](proof-triage.md), this skill § "Staged attempts" | reused + new |
| `Task_Carrier` | `cited-result-escalation` (named hypothesis), [`lean-substantive-pass`](lean-substantive-pass.md) | reused |
| `Task_StmtRoundTrip`, `Task_ResultRoundTrip` | [`proof-narrative-lean-equivalence`](proof-narrative-lean-equivalence.md), this skill § "The round trip" | reused + new |
| `Task_RecordVerdict` | this skill § "The verdict node" | new |
| `Call_Generalise` | `Process_GeneraliseLiteratureResult`, which asks through cat-harness `Process_AskThePerson` | new |
| `Task_AddBlock` | [`lean-formalization`](../authoring-math/lean-formalization.md) | reused |
| `Task_Gates` | [`proof-verification`](../authoring-math/proof-verification.md), this skill § "Gates" | reused + new |
| `Task_Merge` | `content-review` | reused |

## When to formalise

Formalise a result in exactly two cases (owner, 2026-11-25):

1. **the author asks for it**, or
2. **a conjecture in the folio needs it**, as a lemma or an input.

Otherwise the result stays an extracted claim node and is cited, not
formalised. This is `cited-result-escalation`'s "the trigger is the citation",
made a gate. `Task_RecordReason` writes down which case applies, so that the
reason survives the session:

- the author's request: who asked, and when;
- a need: a KG edge `needs` from the conjecture's block to the claim node
  (`<doc-id>#<kind>:<number>`).

## Is it formalised already? (`cite-formalisation-status`)

Before stating anything, find out whether the result is already formalised.
There are three answers:

| status | how to find it | what to record |
|---|---|---|
| **in this corpus** | `cited-result-audit` reports `stated` or `proved` for the claim id | the declaration it names, and its verdict node if one exists |
| **external** | Mathlib4, or another Lean library such as Archive, FLT, PFR or LeanCamCombi. Search by statement shape with Loogle, by meaning with LeanSearch, then read the Mathlib docs entry | the library, its pinned revision, and the declaration's full name |
| **not formalised** | neither search finds it | the queries you ran, so the next agent does not repeat them |

A found declaration becomes a KG edge from the claim node to the declaration.
It is reused, not rewritten (`Task_ImportExternal`): import it, and where the
folio needs the paper's own form, state that form as a thin theorem whose
proof is the imported one. **The round trip is still owed.** A Mathlib lemma
with a similar name may have different hypotheses, a different carrier type,
or a different quantifier order. It is not the paper's theorem until a
reviewer says it is.

The QA criterion that reports this status for every citation (advisory to
begin with) is filed as a proposal for the criteria registry in
cat-harness-tools; until it lands, `Task_CiteStatus` is how it is done.

## State the paper's theorem

`cited-result-escalation` Step 2 applies in full: the doc comment carries
`Cited result: <claim id>`, and there is never a `sorry` and never an `axiom`.
In addition:

- **The paper's own setting.** Use its objects, its ground ring, its parameter
  range. A generalisation is a different declaration
  (§ "Generalising").
- **Arity.** A statement about each `n` is a family `∀ n, P n`. It is not a
  single proposition about a fixed `n`, and it is not the universal closure of
  something weaker. "For some `q₀`" and "for all `q`" are different theorems.
- **Hypotheses from the section, not the extract.** A hypothesis stated in the
  surrounding text ("throughout, `q` is not a root of unity") is part of the
  result.
- **Never strengthen a hypothesis to make the proof go through.** If the proof
  needs more, that is an attempt that did not close.

## Staged attempts

The paper's proof is the template. Each step of the formal proof corresponds
to a step of the paper's proof: a `have` named for it, in the same order,
invoking the same lemmas. A lemma the paper proves on the way is a result of
the same entry and is escalated the same way.

Each attempt that does not close is appended to the result's **attempt log**:

```json
{ "at": "2026-11-30", "by": "<session or person>",
  "paperStep": "Proof of Thm 3, step 2 (the bound on the tail)",
  "tried": "induction on n with the paper's estimate (4.7)",
  "stoppedAt": "the estimate needs |q| < 1, which the statement does not assume",
  "leanError": "unsolved goals ⊢ ‖q‖ < 1" }
```

When the attempts stop, the statement is staged as a named hypothesis
(`Task_Carrier`). Its stage is one of:

| stage | meaning |
|---|---|
| `conjectured` | stated, no proof attempted |
| `attempted` | at least one logged attempt; none closed |
| `proved` | a sorry-free theorem; `#print axioms` shows no `sorryAx` |
| `refuted-scope-a` | this statement, as stated in this setting, does not hold or does not apply. It constrains; it does not exclude |
| `refuted-structural-b` | a proved invariant (a parity or sign, a dimension bound, a Lean-proved impossibility) forbids it in any closure. The record **cites that invariant** |

The refuted stages are qou's vocabulary ("Before declaring refuted"). A
paper's own statement is not refuted by this process. A refutation applies to
a generalisation, and it says which kind it is.

## The round trip

Two checks, both by an agent that did not write the Lean. The first half of
each is done **without reading the paper's wording**.

**Statement.** Restate the declaration's *type* in prose. Then compare the
restatement with the paper's statement:

- every hypothesis, present or missing;
- every quantifier, and its order;
- arity: pointwise or universally closed; a family or a single proposition;
- the objects: the same ring, space or category, and the same parameter range.

**Result.** Compare what Lean *establishes* with what the paper claims to
have proved. What Lean establishes is the type, plus `#print axioms`, plus
every named hypothesis the declaration takes. A faithful statement that rests
on a named hypothesis has an `equivalent` statement verdict and a `weaker`
result verdict. That is honest, and it is recorded rather than hidden.

Each verdict is one of `equivalent`, `stronger`, `weaker` or `different`:
Lean claims respectively the same as the paper, more, less, or something else.
Only a statement verdict of `equivalent` lets the process go on
(`GW_Verdict`). Any other statement verdict sends the declaration back to be
restated.

## The verdict node

`Task_RecordVerdict` writes one node per paper declaration:

```json
{
  "schema": "literature-formalisation-verdict/v1",
  "claim": "arxiv-2401.01234v2#theorem:3.2",
  "decl": "Folio.Smith.bound",
  "statementVerdict": "equivalent",
  "resultVerdict": "weaker",
  "resultNote": "rests on [SmithTailHypothesis]",
  "reviewer": "<session id or person>",
  "at": "2026-11-30",
  "hashes": {
    "paperStatement": "sha256:…",
    "signature": "sha256:…",
    "axioms": "sha256:…"
  },
  "reason": { "kind": "needs", "from": "<conjecture block id>" },
  "status": { "corpus": "stated", "external": [] },
  "attempts": []
}
```

`paperStatement` hashes the statement text of the claim node, as corrected
from its section. `signature` hashes the elaborated type of the declaration,
not its source text, so a proof-only edit does not make the statement verdict
stale. `axioms` hashes the sorted output of `#print axioms`, so a change to
what the proof rests on makes the *result* verdict stale.

A verdict is **stale** when any of the three hashes no longer matches. A stale
verdict is no verdict: the gate fails until a reviewer adjudicates again.

## Generalising

`Process_GeneraliseLiteratureResult` runs only after the paper's statement has
an `equivalent` verdict. The author is asked through cat-harness
`Process_AskThePerson`: chat first, then a card, with the general setting
proposed (for example a real `q₀`, a non-fusion setting, or the folio's own
objects), a recommendation, and the default, which is not to generalise.

If the author says yes:

1. **A separate declaration.** The paper's declaration is never edited into
   the general one.
2. **Specialisation.** Prove in Lean that the general statement implies the
   paper's statement. If that cannot be proved yet, stage the specialisation
   as a named hypothesis; it is never assumed.
3. **Stage the general statement** if it is not proved, with the stages and
   the attempt log above.
4. **Provenance, twice.**
   - *Narrative:* the block cites the paper and says which part is the paper's
     and which is new.
   - *Formal:* a `prov:wasDerivedFrom` edge from the general node to the
     paper's claim node, the specialisation theorem as its witness, and
     `Cited result:` and `-- Ref:` in both doc comments.

```json
{ "schema": "literature-formalisation-provenance/v1",
  "general": "Folio.Smith.bound_general",
  "wasDerivedFrom": "arxiv-2401.01234v2#theorem:3.2",
  "paperDecl": "Folio.Smith.bound",
  "specialisation": "Folio.Smith.bound_general_specialises",
  "stage": "proved",
  "new": "extends the bound from |q| < 1 to real q₀ in (0, 1]" }
```

## Gates

`Task_Gates` holds a change set to four conditions:

1. the Lean compiles with lean-direct and `-DautoImplicit=false`;
2. no declaration recorded `proved` depends on `sorryAx`;
3. every paper declaration has a verdict node, and that verdict is fresh;
4. every general declaration has its provenance record, and the
   specialisation it names exists.

Conditions 1 and 2 are what [`proof-verification`](../authoring-math/proof-verification.md)
already checks. Conditions 3 and 4 read the JSON shapes above. The checker
that enforces them mechanically is not written yet; until it is, the
reviewer at `Task_Gates` runs the four checks by hand and lists them on the
pull request.

## Anti-patterns

1. **Formalising because a result is there.** The trigger is a request or a
   need, and it is recorded.
2. **Re-formalising a Mathlib lemma.** Search first, and reuse what you find.
3. **Proving a convenient special case and calling it the theorem.** State the
   paper's result. A special case is a corollary.
4. **Editing the paper's declaration into the general one.** Two declarations,
   joined by a specialisation theorem.
5. **A verdict with no hashes.** Nothing could tell when it stopped being
   true.
6. **Treating the statement verdict as the whole verdict.** `equivalent`
   statements rest on named hypotheses all the time. The result verdict is
   what says so.

## Related

- [`cited-result-escalation`](cited-result-escalation.md): the rungs, the
  `Cited result:` link, the named hypothesis, and building on external
  results.
- [`proof-narrative-lean-equivalence`](proof-narrative-lean-equivalence.md):
  the equivalence audit the round trip specialises.
- [`lean-proof-vacuity-audit`](lean-proof-vacuity-audit.md): carriers with a
  `: True` field and other vacuous shapes.
- [`formalized-publication-authoring.bpmn`](../../../processes/content/formalized-publication-authoring.bpmn):
  the same blind two-way check for a folio's own results.
