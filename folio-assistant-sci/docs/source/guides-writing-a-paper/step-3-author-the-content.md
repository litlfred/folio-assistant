Now prompt the coding / Lean formalization agent in Claude Web or Google
Antigravity to author both the narrative mathematics (`.md`) and the Lean 4
formalization (`.lean`) — **giving the agent a concise proof sketch** of the
mathematical argument you want it to formalize:

> **You:** Write the `.md` companions for our `parity` blocks and formalize
> `IsEven` and `sum_of_evens` in Lean 4 (`0 sorry`). For `prop:sum-of-evens`,
> write both the narrative `proof` block (`sum-of-evens-proof.md`) and the Lean
> 4 proof (`EvenIntegers.sum_of_evens` in
> `folio/even-integers/lean/EvenIntegers/Parity.lean`) following this **proof
> sketch**:
> 1. Unfold `def:even-integer` on the hypotheses that $m$ and $n$ are even to
>    obtain integer witnesses $k, \ell \in \mathbb{Z}$ with $m = 2k$ and
>    $n = 2\ell$.
> 2. Add the two equalities and factor out $2$: $m + n = 2k + 2\ell = 2(k + \ell)$.
> 3. Supply $k + \ell \in \mathbb{Z}$ as the existential witness showing $m + n$
>    satisfies `def:even-integer`.
> Explain how each step of my sketch maps to both the narrative proof block and
> the Lean 4 tactics.

Following [`content-author`]({{ '/en/cat-harness/processes/skills/content-author.html' | relative_url }})
and [`math-md-authoring`]({{ '/en/cat-harness/processes/skills/math-md-authoring.html' | relative_url }}),
the agent writes each block's `.md` companion using real `#label` cross-reference
links (checked by the `md-crossref-resolve` rule and turned into `\hyperref` /
HTML anchor links by the renderer). First, the opening prose (`intro.md`) and
definition (`even-integer.md`):

```markdown
<!-- folio/even-integers/parity/intro.md -->
Parity splits the integers $\mathbb{Z}$ into even and odd classes. Here we
isolate evenness as an existential divisibility property and check that it is
preserved by integer addition.
```

```markdown
<!-- folio/even-integers/parity/even-integer.md -->
An integer $n \in \mathbb{Z}$ is *even* if there exists an integer
$k \in \mathbb{Z}$ such that
$$
n = 2k.
$$
```

Next, notice how **the proposition statement (`sum-of-evens.md`) and its
narrative proof (`sum-of-evens-proof.md`) are separate `.md` files**:

- `sum-of-evens.md` contains **only the mathematical claim** (typeset inside
  `\begin{proposition}[Sum of two even integers is even] ... \end{proposition}`
  with bold heading and title in LaTeX, and as a statement card on the web).
- `sum-of-evens-proof.md` contains **only the proof argument** — with **no
  manual `**Proof.**` prefix and no manual `$\square$`**, because the `proof`
  block kind (`sum-of-evens-proof.ts`, `of: "prop:sum-of-evens"`) automatically
  wraps it in `\begin{proof}[Proof of Proposition 1] ... \end{proof}` with a QED
  tombstone in LaTeX and a collapsible proof drawer on the web:

```markdown
<!-- folio/even-integers/parity/sum-of-evens.md -->
Let $m, n \in \mathbb{Z}$. If $m$ and $n$ are even integers
([Definition 1](#def:even-integer)), then $m + n$ is an even integer.
```

```markdown
<!-- folio/even-integers/parity/sum-of-evens-proof.md -->
Assume $m, n \in \mathbb{Z}$ are even integers. Unfolding
[Definition 1](#def:even-integer) supplies integer witnesses $k \in \mathbb{Z}$
with $m = 2k$ and $\ell \in \mathbb{Z}$ with $n = 2\ell$. Adding the two
equalities and factoring out $2$ gives
$$
m + n = 2k + 2\ell = 2(k + \ell).
$$
Since $\mathbb{Z}$ is closed under addition, $k + \ell \in \mathbb{Z}$ witnesses
that $m + n$ is even by [Definition 1](#def:even-integer).
```

Finally, the concrete arithmetic check (`six-plus-ten.md`):

```markdown
<!-- folio/even-integers/parity/six-plus-ten.md -->
Take $m = 6 = 2 \cdot 3$ and $n = 10 = 2 \cdot 5$. Both satisfy
[Definition 1](#def:even-integer) with witnesses $k = 3$ and $\ell = 5$, and
[Proposition 1](#prop:sum-of-evens) supplies the additive witness
$k + \ell = 8$ for their sum: $6 + 10 = 16 = 2 \cdot 8$.
```
