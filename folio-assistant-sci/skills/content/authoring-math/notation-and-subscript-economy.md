---
name: notation-and-subscript-economy
description: >-
  Refactors mathematical notation to eliminate premature set indexing, double
  subscripts, subscripted superscripts, index-domain drift, and stacked inline
  fractions following the Knuth–Sierpiński–Gillman protocol (STAN-CS-88-1193
  §1.14–15, §20–21, §43). Use before formalizing definitions or theorems in
  Lean 4, or when `knuth-subscript-depth-budget` flags nested indices.
uses-methodology:
  - knuth-mathematical-writing
  - trent-mathematical-writing
allowed-tools: Read Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/findings.schema.json
---

# Notation and subscript economy

Applies Knuth, Larrabee, and Roberts, *Mathematical Writing* (`STAN-CS-88-1193`
§1 points 14–15, p. 3; §20–§21, pp. 40–48; §43, p. 112) and the companion Trent
University guide *How to write mathematics* (2003, §§I–III, pp. 3–5: Simplicity,
Mimesis, and Consistency) to flatten index depth and lock chapter-wide symbol
conventions **before** committing to Lean 4 signatures and `.md` exposition.
Deeply nested indices (`$x_{i_{j_k}}$`, `$n_k^{(\alpha)}$`) inflate Lean
formalizations with finitary index-coercion lemmas (`Fin.cast`,
`Nat.lt_of_lt_of_le`) that disappear when the underlying mathematical object is
stated over sets, fibers, or a single step map.

## 1. The five refactoring transformations

1. **Replace premature set enumeration with set membership (§1.15, p. 3).**
   - *Symptom:* Opening a definition or proof with `Let $X = \{x_1, \dots, x_n\}$`
     when no total order on $X$ is used, forcing every subset into
     `$\{x_{i_1}, \dots, x_{i_m}\}$` and every pair into `$x_i, x_j$`.
   - *Fix:* Leave $X$ unindexed (`Let $X$ be a finite set`), draw elements
     `$x, y \in X$` or subsets `$S \subseteq X$`, and introduce `$x_1, x_2 \in X$`
     only for two distinguished witnesses. In Lean 4, prefer `(X : Finset α)`
     and `S ⊆ X` over `(x : Fin n → α)` composed with `(i : Fin m → Fin n)`.
2. **Eliminate double subscripts and subscripted superscripts via generic-step
   or map notation (§20–§21, pp. 40–48).**
   - *Symptom:* Indexing both a family parameter and a sequence step on the same
     carrier (`$\langle n_k^\alpha \rangle$`, `$x_{n_k^{(r)}}$`), as in the
     Sierpiński theorem homework analyzed in §20–§21.
   - *Fixes (pick the cleanest for the domain):*
     - **Functional notation:** Write `$n_\alpha(k)$` or `$\sigma(k)$` instead
       of `$n_k^\alpha$` or `$n_{i_k}$`, turning subscript nesting into function
       composition `$\sigma \circ \tau$`.
     - **Single-transition framing:** State the inductive step from a generic
       state `$S$` to its successor `$S'$` (primed state) rather than carrying
       stage superscripts `$S^{(t)}_{i_k}$` on every component.
     - **Fiber / preimage comprehension:** Replace indexed subfamilies with
       `$f^{-1}(y)$` or `$\{x \in X : \varphi(x) = k\}$`.
     - **Drop-and-reindex for iterated subsequences (Trent §I, p. 4):** Never
       stack `$\{x_{n_i}\}, \{x_{n_{i_j}}\}, \{x_{n_{i_{j_k}}}\}$`; instead
       write *"by dropping to a subsequence and reindexing, we may assume
       $\{x_n\}_{n=1}^\infty$ satisfies…"*
     - **Declared embedding identification (Trent §I, p. 4):** When an
       injection `$f : X \hookrightarrow Y$` embeds `$X$` into `$Y$` and carrying
       `$f$` on every term creates dongle clutter, explicitly declare that `$X$`
       is identified with its image `$f(X)$`.
3. **Lock bijective symbol bindings and index domains across the chapter (§1.14,
   p. 3).**
   - Never bind the same symbol to two distinct objects within overlapping
     reader scope, and never drift from `$A_j$ for $1 \le j \le n$` to `$A_k$
     for $1 \le k \le n$` across adjacent blocks without reason.
   - Assign dedicated index letters per dimension (`$1 \le i \le m$`,
     `$1 \le j \le n$`, `$0 \le k < d$`) and preserve typographic strata
     (for example: lowercase elements `$x \in X$`, uppercase sets/modules `$X$`,
     bold or calligraphic categories `$\mathbf{C}$`).
   - Before renaming an existing symbol, grep the chapter's `.md`, `.ts`, and
     `.lean` triples so shared chapter notation does not drift mid-section.
4. **Use slashed fractions inside running text and display heavy ratios (§1.16,
   p. 3; §43, p. 112).**
   - Inside prose paragraphs, write `$n(n + 1)(2n + 1)/3$` rather than
     `$\frac{n(n+1)(2n+1)}{3}$`, which spreads line spacing and shrinks script
     legibility; promote structural multi-term fractions to a dedicated display.
5. **Enforce Notational Mimesis and bound-matched indexing (Trent §II, pp. 4–5,
   K20).**
   - **Match lowercase index letters to uppercase bounds:** Write
     `$\sum_{j=1}^J \sum_{k=1}^K a_{jk}(n, m)$` for `$n \in [1..N], m \in [1..M]$`,
     reserving uppercase `$J, K, L, M, N$` for bounds and matching lowercase
     `$j, k, l, m, n$` for their indices rather than uncorrelated pairs like
     `$r \in [1..n]$` summed over `$i = 1..k$`.
   - **Cap decorations on one base letter:** Prefer alphabetically consecutive
     letters (`$u, v, w$`) over overloading one letter with competing
     decorations (`$v, v^{(1)}, \tilde{v}, \hat{v}, v', \tilde{v}'$`, Trent p. 5),
     especially when primes, stars, daggers, or hats already carry fixed
     operator meanings in the chapter.

## 2. Verification gate

Run the brace-aware subscript-depth checker on modified blocks:

```bash
bun run folio-assistant-sci/pipeline/qa-checkers-knuth.ts --strict <block.md>
```

`knuth-subscript-depth-budget` fails any TeX math expression whose nested
subscript/superscript depth reaches `3` or greater (`_{..._{..._{...}}}`), while
reviewers flag avoidable depth-`2` double subscripts during `voice-knuth` review.
