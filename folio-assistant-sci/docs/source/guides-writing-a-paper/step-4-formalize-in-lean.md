From the exact same three-step proof sketch you gave in Step 3, the agent writes
the Lean 4 module `folio/even-integers/lean/EvenIntegers/Parity.lean` inside the
paper's Lake package (`package "even-integers"`, referenced by
`lean.ref: "even-integers:EvenIntegers.IsEven"` and
`lean.ref: "even-integers:EvenIntegers.sum_of_evens"`) using core Lean 4 (`Int`
and `omega` — zero external library imports required) and verifies it with the
Lean 4 kernel:

```lean
-- folio/even-integers/lean/EvenIntegers/Parity.lean
namespace EvenIntegers

/-- An integer `n` is even if `n = 2 * k` for some integer `k`. -/
def IsEven (n : Int) : Prop :=
  ∃ k : Int, n = 2 * k

/-- The sum of two even integers is even. -/
theorem sum_of_evens {m n : Int} (hm : IsEven m) (hn : IsEven n) :
    IsEven (m + n) := by
  rcases hm with ⟨k, hk⟩
  rcases hn with ⟨l, hl⟩
  refine ⟨k + l, ?_⟩
  omega

end EvenIntegers
```

### How your proof sketch maps to both `sum-of-evens-proof.md` and Lean 4

Even on Day 1, you can trace each step of your sketch simultaneously into the
narrative `proof` block (`sum-of-evens-proof.md`) and the Lean 4 tactic proof
(`Parity.lean`):

| Your proof sketch step | Narrative `proof` block (`sum-of-evens-proof.md`) | Lean 4 tactic (`Parity.lean`) & resulting kernel state |
|---|---|---|
| **1a.** Unfold `def:even-integer` on $m$ even to get $m = 2k$ ($k \in \mathbb{Z}$) | *"Unfolding [Definition 1](#def:even-integer) supplies integer witnesses $k \in \mathbb{Z}$ with $m = 2k$…"* | `rcases hm with ⟨k, hk⟩` — introduces `k : Int` and `hk : m = 2 * k` |
| **1b.** Unfold `def:even-integer` on $n$ even to get $n = 2\ell$ ($\ell \in \mathbb{Z}$) | *"…and $\ell \in \mathbb{Z}$ with $n = 2\ell$."* | `rcases hn with ⟨l, hl⟩` — introduces `l : Int` and `hl : n = 2 * l` |
| **3.** Supply $k + \ell \in \mathbb{Z}$ as the existential witness for $m + n$ | *"Since $\mathbb{Z}$ is closed under addition, $k + \ell \in \mathbb{Z}$ witnesses that $m + n$ is even…"* | `refine ⟨k + l, ?_⟩` — instantiates `∃ c : Int, m + n = 2 * c` with `c := k + l`, leaving `m + n = 2 * (k + l)` |
| **2.** Verify $m + n = 2k + 2\ell = 2(k + \ell)$ | *"Adding the two equalities and factoring out $2$ gives $m + n = 2k + 2\ell = 2(k + \ell)$."* | `omega` — certified linear integer arithmetic closes `m + n = 2 * (k + l)` with **0 goals remaining** |

```mermaid
sequenceDiagram
    participant You as Student (Browser / IDE)
    participant Agent as Claude Web / Antigravity
    participant Lean as Lean 4 Kernel + KG & QA
    You->>Agent: State prop:sum-of-evens + 3-step proof sketch (k + l witness)
    Agent->>Agent: Author sum-of-evens.{ts,md} + sum-of-evens-proof.{ts,md} + Parity.lean
    Agent->>Lean: Compile EvenIntegers/Parity.lean + #print axioms + gen-block-jsonld
    Lean-->>Agent: Exit 0, 0 sorry, axioms [propext, Quot.sound], .jsonld KG nodes up to date
    Agent-->>You: Sketch-to-Lean walkthrough + green QA summary
```
