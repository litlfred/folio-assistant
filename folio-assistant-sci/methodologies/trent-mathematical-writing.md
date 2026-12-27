---
$schema: folio-methodology/v1
name: trent-mathematical-writing
title: Trent University mathematical writing — logical-role signposts, forward-chained equalities, anti-abracadabra proof modules, intuition pumps, and notational mimesis
origin: >
  "How to write mathematics" (Trent University mathematical writing guide,
  typeset in VTeX/L on 7 March 2003, 6 pp.; distributed via The College of New
  Jersey Department of Mathematics and Statistics writing-resources archive as
  `Trent_University_How_To_Write.pdf`).

  The six-page PDF carries no printed personal author byline; attribution is
  kept strictly to what the document and its institutional distribution record
  state rather than supplied from external recall.
evidence:
  - library/trent-university-2003-how-to-write-mathematics
applies-when: >
  **Structuring mathematical proofs, algebraic derivations, notation schemes,
  and conceptual diagrams** so a reader (or the author six months later) can
  distinguish hypotheses, intermediate subclaims, equalities, and visual maps
  without reverse-engineering a wall of naked symbols. Use it to enforce
  explicit logical-role signposts, forward-chained `LHS = … = RHS` equalities,
  goal-first hierarchical proof modules (`Claim 1` / `Claim 1.1`), low-notation
  intuition-pump proof sketches, and the Simplicity–Mimesis–Consistency
  notation discipline.

  Kept parallel to `knuth-mathematical-writing` and `milnor` (`methodology-adoption`
  §"Parallel, not composable"): do NOT merge their rules into an unattributed
  house rubric, and do NOT use this methodology to judge formal Lean compilation
  or `sorry`-freeness.
---

# Trent University mathematical writing

The Trent University guide (*How to write mathematics*, 2003) organizes
mathematical exposition around six concrete principles designed to serve peers,
future readers (including the author six months later, p. 1), and formal
specification clarity.

## 1 — Words vs. symbols and explicit logical-role signposts

Symbolism is an abbreviation mechanism with a memory cost (p. 1): introduce a
symbol **only** when it replaces a complex formula or recurring phrase often
enough that the savings outweigh the burden on the reader's working memory, and
ensure every symbolic sequence reads as a grammatical fragment of an enclosing
English sentence (`$a \in B \subset C$` reads as *"a is an element of B, which
is a subset of C"*).

Crucially, never present a proof as a sequence of naked mathematical assertions
(pp. 1–2). Every assertion must carry an explicit **logical-role signpost** so
the reader never has to guess whether a line is an assumption, a deduction, or a
goal:

| logical role | canonical signpost stock phrases (pp. 1–2) |
|---|---|
| **Hypotheticals** | *Assume that…*, *Suppose that…*, *Let…* |
| **Consequences** | *It follows that…*, *Thus…*, *Therefore…*, *But then…*, *…so…* |
| **Logical connectives** | *…and…*, *…but…*, *either…or…*, *if…then…otherwise…*, *Since…it follows…* |
| **Contradistinctions** | *On the other hand…*, *However…* |
| **Reminders** | *Recall…*, *Observe that…*, *Note…*, *Now…* |
| **Desiderata (subgoals)** | *We want to show that…*, *We claim that…* |
| **Conclusions** | *We conclude that…* |

## 2 — Forward-chained equalities (never "work backwards")

When proving an identity $A = B$, **never write the target equality $A = B$ on
the first line and reduce both sides downward to $1 = 1$** (p. 2). Working
backwards is a scratchpad heuristic, not a valid proof presentation: it reads as
assuming the very identity under proof and fails whenever an algebraic step is
non-invertible. Always write a single forward chain from one side to the other:

$$A = \cdots = \cdots = B$$

(matching a Lean 4 `calc` block step for step).

## 3 — Subroutine proof modules and the ban on "abracadabra" exposition

Break every multi-step proof into distinct **modules** analogous to subroutines
in a program (pp. 2–3):

- **Forbid the "abracadabra" style (p. 2):** Never present twenty lines of
  opaque technicalities and reveal only on the final line what they were trying
  to establish (*"…Thus we see that all objects have property $P$"*). Open each
  module by stating the exact claim it proves, followed by its proof.
- **Make hierarchical nesting visually explicit (p. 3):** When a proof decomposes
  into nested subgoals, lay out numbered subclaims (`Claim 1` $\supset$
  `Claim 1.1`, `Claim 1.2`, `Claim 1.3`), close each sub-proof explicitly, and
  conclude the parent claim from the named subclaims.

## 4 — Low-notation intuition pumps

Before launching into heavy technical machinery, open a complex proof with an
**intuition pump** (p. 3): a brief, low-notation strategic sketch providing the
mental framework onto which the reader can hang the subsequent technical steps.
Where the informal sketch simplifies or bends a boundary technicality, state the
simplification explicitly so informal intuition and formal rigor never blur.

## 5 — Notation: Simplicity, Mimesis, and Consistency

Good mathematical notation rests on three explicit laws (pp. 3–5):

1. **Simplicity (pp. 3–4):** Strip unnecessary subscripts, superscripts, tildes,
   hats, primes, and extra arguments ("dongles"). Two canonical simplifications:
   - *Declared abuse of notation:* When an injection $f : X \to Y$ embeds $X$
     into $Y$ and strictness obscures the algebra, identify $X$ with $f(X)$ and
     **explicitly declare** the identification.
   - *Drop-and-reindex for iterated subsequences:* Never stack
     `$\{x_{n_i}\}, \{x_{n_{i_j}}\}, \{x_{n_{i_{j_k}}}\}$`; instead write *"by
     dropping to a subsequence and reindexing, we may assume $\{x_n\}_{n=1}^\infty$
     satisfies…"* (p. 4).
2. **Mimesis — notation mirrors mathematical structure (pp. 4–5):**
   - Stratify **fonts by mathematical type** (for example: roman scalars, bold
     lowercase vectors, bold uppercase matrices, blackboard/calligraphic spaces).
   - Pick **mnemonic letters** (`$f$` function, `$p$` prime, `$G$` group) and
     **alphabetically consecutive letters** (`$u, v, w$`) rather than overloading
     one base letter with ten competing decorations (`$v, v^{(1)}, \tilde{v}', \hat{v}$`,
     p. 5).
   - **Match lowercase index variables to their uppercase bounds (p. 5):** write
     `$\sum_{j=1}^J \sum_{k=1}^K a_{jk}(n, m)$` for `$n \in [1..N], m \in [1..M]$`,
     never uncorrelated pairs like `$r \in [1..n], q \in [1..m]$` summed over
     `$i = 1..k, j = 1..\ell$`.
3. **Consistency and literature conformity (p. 5):** Fix symbol families at the
   outset and keep them invariant from page 1 to the end; follow established
   literature conventions (`$\varphi$` morphism, `$K$` kernel) unless replacing
   a genuinely defective convention for a stated reason.

## 6 — Pictures in abstract mathematics, and where this rendering stops

Visual diagrams are load-bearing in abstract algebra and category theory, not
merely in geometry (pp. 5–6, Figure 1A–D): use Venn/subset diagrams for set
relations, domain-to-image diagrams for maps, fiber/coset diagrams for group and
ring homomorphisms (`$\varphi : G \to H$` with kernel `$K$` and coset `$gK$`),
and **commuting diagrams** (`$\psi_2 \circ \varphi = \chi = \tilde{\varphi} \circ \psi_1$`)
for networks of morphisms, paired with rigorous written proof prose.

| item in `Trent_University_How_To_Write.pdf` | disposition | reason |
|---|---|---|
| Logical-role signposts (pp. 1–2), forward-chained equalities (p. 2), anti-"abracadabra" hierarchical `Claim 1 / 1.1` modules (pp. 2–3), low-notation intuition pumps (p. 3), Simplicity–Mimesis–Consistency notation laws including drop-and-reindex and `$j \in [1..J]$` bound matching (pp. 3–5), and abstract-algebra / commuting diagrams (pp. 5–6) | **Adopted** | Directly verifiable structural, proof, notation, and diagram rules for mathematical folios. |
| First-person singular `"I claim that..."` in signpost examples (pp. 1–3) | **Adapted to scholarly `"We claim that..."`** | Classroom homework phrasing; monograph blocks use joint `"we"` (`paper-voice-audit` / `milnor` / `knuth` K6). |
| Literal `"at least one illustration per page"` density rule (p. 6) and colloquial aside `"obvious to anyone with half a brain"` (p. 4) | **Refused** | Classroom hyperbole and colloquial register unsuitable for scholarly monographs (`mathematical-illustration` places figures by structural need, not page count). |
