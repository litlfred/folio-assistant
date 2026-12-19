---
name: mathematical-refereeing-audit
description: >-
  Executes a cooperative adversarial refereeing and exposition QA audit over
  mathematical chapters or blocks using Knuth's refereeing checklist, Pólya's
  facile-generalization filter, lexical-coincidence traps, and Halmos's four S's
  (STAN-CS-88-1193 §15–17, §38, §42–43). Use when reviewing new mathematical
  claims, auditing proof and exposition quality prior to merge, or triaging
  reader misunderstandings.
uses-methodology:
  - knuth-mathematical-writing
allowed-tools: Read Grep Glob Bash
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Mathematical refereeing audit

Applies Knuth's *Refereeing* sessions (`STAN-CS-88-1193` §15–§17, pp. 32–36),
lexical-coincidence audit (§38, p. 93), Paul R. Halmos's *Four S's* (§42,
pp. 106–111), and Knuth's final-lecture revision rule (§43, pp. 112–114) as a
structured QA/QC refereeing pass over mathematical blocks and chapters.

## 1. The five refereeing gates

Evaluate every reviewed mathematical section or theorem cluster against these
five checks in order:

### Gate 1 — Small-instance and boundary falsification (§15–§16, pp. 32–35)

Do not read a proof passively along the author's happy path. Instantiate every
definition, theorem, and display on **degenerate and boundary cases** (`n = 0`,
`n = 1`, zero ring, torsion ring $\mathbb{Z}/4\mathbb{Z}$, empty set, equality
at an endpoint $q = 1$). Confirm that every division, non-vanishing discriminant,
or strict inequality is guarded by an explicit hypothesis in the self-contained
statement (and verify against the companion `.lean` signature when present).

### Gate 2 — Pólya's facile-generalization filter (§16, p. 34)

Ask whether each new parameter, typeclass generalization, or abstract wrapper
earns its keep:

- Does replacing a concrete constant or ring by a parameter reveal a structural
  mechanism or unify two genuinely distinct downstream consumers?
- Or is it **facile generalization** — extra symbols and type parameters carried
  through ten blocks and specialized back to one value at the sole call site?
  Flag unearned parameters for simplification before they calcify across `uses[]`.

### Gate 3 — Attribution and novelty boundary (§15–§16, pp. 33–35; §18, p. 37)

A reader must never have to guess which statements are classical literature and
which are new results of the folio:

- Classical theorems, definitions, and constructions imported from external
  papers carry explicit `\cite{…}` attribution at the point of statement.
- New definitions and theorems state clearly how they relate to or sharpen
  prior work, without self-praise or superlatives (§1.12, p. 2: *"When
  describing your own work, be humble and don't use superlatives of praise"*).

### Gate 4 — Halmos's Four S's in descending priority (§42, pp. 106–111)

Audit exposition top-down so local copy-editing never masks a structural hole:

1. **Semantics:** Does the section have a clear mathematical point, and are
   branching dependency threads organized so the reader knows why each piece is
   introduced before its technical machinery begins?
2. **Syntax:** Does every pronoun (*"this"*, *"it"*, *"which"*) have a single
   unambiguous antecedent, and do parallel mathematical cases use parallel
   grammatical structure (§1.9, p. 2)?
3. **Symbols:** Is any symbol introduced and used **only once** (§42, p. 109)?
   Delete single-use symbols in favor of the noun phrase they stood for, and run
   `knuth-subscript-depth-budget`.
4. **Style:** Remove anything that distracts the reader from the argument
   (hackle-raising sentential `"hopefully"`, exclamation points, repetitive
   `"this"` / `"also"` sentence openings, or `"sticky"` rare vocabulary repeated
   within a page; §1.9 p. 2, §43 pp. 112–113).

### Gate 5 — Lexical-coincidence and reader-misunderstanding rule (§38, p. 93; §43, p. 114)

- **Scan for accidental technical homonyms (§38, p. 93):** Watch for ordinary
  English idioms that collide with mathematical terms active in the same passage
  (Knuth's CS 209 examples: *"the node $x$ is left"* [tree direction vs.
  remaining], *"$n$ vertices have been deleted by this point"* [temporal idiom
  vs. geometric point], *"complex plane"* beside physical *"airplane"*).
- **Treat slow parsing as a bug (§43, p. 114):** If a reviewer has to read a
  sentence twice or construct a grammatical defense to explain why it is
  technically valid, rewrite the sentence (*"If you have to think that long
  about the sentence, it is probably wrong"*).
