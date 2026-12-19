> **Scope — This is a `folio-assistant-sci` tutorial, not a Lean 4 tutorial.**
> In `folio-assistant-sci`, you author formalized mathematics by conversing with
> an AI coding agent (**Claude Web** at [`claude.ai/code`](https://claude.ai/code)
> or **Google Antigravity**) connected to **GitHub**: you state definitions,
> propositions, and **proof sketches** in plain mathematical English, and the
> agent authors schema-validated `.ts` manifests, narrative `.md` statement and
> `proof` blocks, `.jsonld` knowledge-graph nodes, and Lake-managed Lean 4
> modules, runs mechanical + blind semantic-equivalence QA checks, and opens a
> GitHub Pull Request for you to review and merge.

This tutorial is designed for **Day 1 of an introduction-to-proofs or
formalized-mathematics course** (or a researcher starting their first verified
paper). You need zero prior Lean syntax and zero local installation if you use
Claude Web in your browser.

We walk from an empty GitHub repository to a live, machine-checked paper,
*"A First Note on Even Integers"*, giving the agent a concise three-step proof
sketch that the sum of two even integers is even ($m = 2k, n = 2\ell \implies
m + n = 2(k + \ell)$) which it turns into both a dedicated narrative `proof`
block (`prf:sum-of-evens`) and a `0 sorry` Lean 4 proof
(`EvenIntegers.sum_of_evens`), responding to a reviewer comment on a Pull
Request, and publishing an interactive website and typeset PDF on GitHub Pages.
