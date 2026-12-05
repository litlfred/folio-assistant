---
# folio-assistant-nt0b
$schema: bean/1.0.0
title: 'GITATTRIBUTES: the two refusals lost their guard in the split — state correct, test gone'
status: todo
type: task
created_at: 2026-12-05T09:26:20Z
updated_at: 2026-12-05T09:26:20Z
---


Subject lives in **`cat-harness-tools`** (`test/coordinator/gitattributes.test.ts`),
not in this repository — filed in the root store because that is where the
`beans` CLI writes; move it if the convention is one store per instance.

## What is true now, measured 2026-12-05

`.gitattributes` at the index root still carries the rationale from work item `eqxp`
(2 matches: the two refused paths and the "`-merge` does not reduce the NUMBER
of conflicts" correction). And the STATE is still right — both refused files
are textually mergeable:

    git check-attr merge -- cat-harness/test/results/skill-register.qa-results.json  -> unspecified
    git check-attr merge -- cat-harness/test/results/lsi/cat-harness/skills.lsi.json -> unspecified

## What is missing

The TEST that made it binding. `cat-harness-tools/test/coordinator/gitattributes.test.ts`
tests the refusal concept for `kg-qa` sidecars ("BOTH stay textually mergeable
here"), but **no test anywhere names `skill-register.qa-results.json` or
`skills.lsi.json`** as must-stay-mergeable. Checked across `cat-harness`,
`cat-harness-tools` and `folio-assistant-core`, in `*.ts`, `*.feature` and
`*.md`: zero hits for the assertion or its docblock.

So the two entries sit correct and unprotected. The guard was added on #1746
(merged 2026-10-01) precisely so that the next agent reaching for them would
have to overturn a MEASUREMENT rather than an opinion, and the pre-split repo
layout carried it. The split moved the test and dropped that block.

## Why it is worth restoring rather than shrugging at

The measurements are the whole value, and they are cheap to lose and expensive
to re-derive. Both files pass `1swy`'s carry-forward test — their producers
carry nothing forward — so a future agent reading only that half will conclude
they qualify. They do not, because `oxka`'s rule has a SECOND half: a CI gate
must redden on a wrong resolution. Measured on 2026-10-01 by corrupting each
committed file and running its gate:

| path | gate | result |
|---|---|---|
| `skill-register.qa-results.json` | `skill:register:check` | exit **0**; 66 tests across `skill-register.test.ts` + `qa-results.test.ts` also passed |
| `skills.lsi.json` | `lsi:skills:check` | exit **0** |
| `skills.tool-run.json` (marked) | `lsi:skills:check` | exit 0 -> **1** on a corrupted `inputFingerprint` |

`skills.lsi.json` is the trap: `lsi:skills:check` LOOKS like its gate and is
not — it validates the run record's `inputFingerprint` and never reads the
sidecar's own contents. The two files sit two directories apart and only one is
guarded.

## Done when

- [ ] A test names both paths and asserts `check-attr merge` is NOT `unset`,
      asked of GIT rather than matched against the file's text
- [ ] Its docblock carries the three measurements above, so the next agent must
      overturn evidence
- [ ] Re-measure both gates first rather than trusting this work item — the gates
      have had two months to change, and if one now reddens, that path becomes
      a legitimate candidate and this work item should say so instead

## Not doing

Not re-marking either file: with the gate evidence unchanged they stay out, and
nothing here proposes widening `.gitattributes`. Note also from `eqxp` that
`-merge` tidies conflicts rather than removing them — the owner's qa-branch
decision of 2026-10-04 (`cat/cat-harness/qa-reports`, 500 MB budget) is what
actually removed this class.
