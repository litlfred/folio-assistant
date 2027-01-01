Click **Create PR** in Claude Web (or ask Antigravity to push the branch and
open a Pull Request with `gh pr create`). Your instructor, classmate, or
co-author can now review the manifests, narrative proof block, and Lean 4 proof
right on GitHub.

Suppose a reviewer leaves a comment on your Pull Request:

> **Reviewer comment on PR #1:** *"Nice proof! Could you add a quick corollary
> showing that for every integer $n \in \mathbb{Z}$, $n + n$ is even?"*

Relay that request — together with a one-sentence **proof sketch** — to Claude
Web or Google Antigravity in the same session:

> **You:** Address the PR comment: add a corollary `cor:double-sum-even`
> (`double-sum-even.{ts,md}`) and its narrative `proof` block
> `prf:double-sum-even` (`double-sum-even-proof.{ts,md}`), plus
> `EvenIntegers.self_add_even` (`0 sorry`) in `Parity.lean`, using this **proof
> sketch**: rewrite $n + n = 2n$ in $\mathbb{Z}$ and supply $k = n$ directly as
> the witness in `def:even-integer`. Append both blocks to `parity.ts` and push
> to the PR.

The agent adds the schema-compliant `corollary` + `proof` block pair, appends
`"double-sum-even"` and `"double-sum-even-proof"` to `section.blocks[]` in
`parity.ts`, and adds `EvenIntegers.self_add_even` to `Parity.lean`:

```ts
// folio/even-integers/parity/double-sum-even.ts
import { corollary } from "../../schema/builders.ts";

export default corollary({
  label: "cor:double-sum-even",
  title: "Self-sum of any integer is even",
  uses: ["def:even-integer"],
  proofs: ["prf:double-sum-even"],
  lean: {
    ref: "even-integers:EvenIntegers.self_add_even",
    sorryFree: true,
    validation: "leanok",
  },
});
```

```markdown
<!-- folio/even-integers/parity/double-sum-even.md -->
For every integer $n \in \mathbb{Z}$, the sum $n + n$ is an even integer
([Definition 1](#def:even-integer)).
```

```ts
// folio/even-integers/parity/double-sum-even-proof.ts
import { proof } from "../../schema/builders.ts";

export default proof({
  label: "prf:double-sum-even",
  of: "cor:double-sum-even",
  title: "Proof of Corollary 1",
  uses: ["cor:double-sum-even", "def:even-integer"],
  lean: {
    ref: "even-integers:EvenIntegers.self_add_even",
    sorryFree: true,
    validation: "leanok",
  },
});
```

```markdown
<!-- folio/even-integers/parity/double-sum-even-proof.md -->
Let $n \in \mathbb{Z}$. Since $n + n = 2n$ in $\mathbb{Z}$, choosing $k = n$ in
[Definition 1](#def:even-integer) witnesses directly that $n + n$ is even.
```

```lean
-- appended inside namespace EvenIntegers in folio/even-integers/lean/EvenIntegers/Parity.lean
/-- For every integer `n`, `n + n` is even. -/
theorem self_add_even (n : Int) : IsEven (n + n) :=
  ⟨n, by omega⟩
```

It re-runs `lean` (`0 sorry`, axioms `[propext, Quot.sound]`), regenerates the
`.jsonld` knowledge-graph nodes, re-validates all 7 blocks in `parity.ts`, and
pushes the commit to your PR branch. If your PR carries the `preview` label (or
you run `stage-local.ts` on the branch), GitHub Pages also publishes an isolated
branch preview at:

```text
https://<your-github-username>.github.io/even-integers-note/branches/<branch-name>/
```

(for example, `https://example-math-student.github.io/even-integers-note/branches/add-double-sum-corollary/`) without touching `main` until you approve and merge!
