Ask the agent to plan the structure of your paper before writing files. Behind
the scenes, the agent loads [`content-plan`]({{ '/en/cat-harness/processes/skills/content-plan.html' | relative_url }})
and proposes a schema-compliant hierarchy of `paper(...)`, `chapter(...)`,
`section(...)`, and typed blocks — separating each provable claim
(`proposition`, `theorem`, `lemma`, `corollary`) from its first-class narrative
`proof` block:

> **You:** I'm on Day 1 of my proofs class and want to write a short paper,
> *"A First Note on Even Integers"*. It should introduce parity, define an even
> integer $n = 2k$ ($k \in \mathbb{Z}$), state and prove that the sum of two
> even integers is even, and include one concrete arithmetic example ($6 + 10 = 16$).
> Plan the blocks.
>
> **Assistant:** *(loads [`content-plan`]({{ '/en/cat-harness/processes/skills/content-plan.html' | relative_url }}))*
> Here is a 5-block structure under Chapter 1 (`label: "chap:parity"`, lead
> section `label: "sec:closure-under-addition"`):
>
> 1. **`prose`** `intro-parity` (`intro.{ts,md}`) — Opening motivation for parity closure on $\mathbb{Z}$ (`meta: { position: "opening" }`)
> 2. **`definition`** `def:even-integer` (`even-integer.{ts,md}`) — Even integer ($n = 2k$ for some $k \in \mathbb{Z}$), declaring `defines: ["even-integer"]` and `lean.ref: "even-integers:EvenIntegers.IsEven"`
> 3. **`proposition`** `prop:sum-of-evens` (`sum-of-evens.{ts,md}`) — Clean statement only, declaring `uses: ["def:even-integer"]`, `proofs: ["prf:sum-of-evens"]`, `examples: ["ex:six-plus-ten"]`, and `lean.ref: "even-integers:EvenIntegers.sum_of_evens"`
> 4. **`proof`** `prf:sum-of-evens` (`sum-of-evens-proof.{ts,md}`) — First-class narrative proof block (`of: "prop:sum-of-evens"`, `uses: ["prop:sum-of-evens", "def:even-integer"]`), paired with `EvenIntegers.sum_of_evens`
> 5. **`example`** `ex:six-plus-ten` (`six-plus-ten.{ts,md}`) — Concrete witness check on $6 + 10 = 16$ (`interprets: "prop:sum-of-evens"`, `uses: ["def:even-integer", "prop:sum-of-evens"]`)
>
> Both `EvenIntegers.IsEven` and `EvenIntegers.sum_of_evens` will live in the
> paper's Lake package `folio/even-integers/lean/EvenIntegers/Parity.lean` with
> `0 sorry`, and each block gets a generated `<stem>.jsonld` knowledge-graph
> node. Shall I claim a work-plan bean and scaffold these files?
>
> **You:** Yes, go ahead.

Following [`bean-coordination`]({{ '/en/cat-harness/processes/skills/bean-coordination.html' | relative_url }})
and [`todo-manager`]({{ '/en/cat-harness/processes/skills/todo-manager.html' | relative_url }}),
the agent records the plan in `beans/` so resumed sessions or collaborators can
track progress:

```sh
beans create "Draft even-integers paper: definition, sum-of-evens proposition + proof block + Lean 4 proofs"
beans <id> --status in-progress
```
