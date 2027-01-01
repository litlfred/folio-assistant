A normative statement is the block readers cite and implementers trace to. Ask
the agent to create a `recommendation` block and tell it the statement, its
strength, and what earlier sections it builds on — the agent assigns a stable
label and wires it into the dependency graph.

What to check when you review a recommendation the agent drafts:

- **One statement per block.** A block holding three cannot be cited, reviewed,
  superseded or traced individually.
- **State the strength as a code** in a declared code list:
  `grade-recommendation-strength` (`strong`, `conditional`) or
  `rfc2119-requirement-level` (`must`, `should`, `may`, …), or the folio's own
  `folio-code-list/v1` when its issuing body grades differently.
- **Keep the published number out of the label.** Numbers change between
  editions; the label must not. Put the number in the title.
- **Do not use `definition`.** Its `lean` field is required, so it will not
  validate here at all.

The full convention is in the
[`normative-statements`]({{ '/reference/skill-instructions/normative-statements.html' | relative_url }})
skill.

<details markdown="1"><summary><strong>Do it yourself — inspect or author a recommendation manifest</strong></summary>

```ts
export default recommendation({
  label: "rec:cold-chain-audit",
  title: "Audit the cold chain quarterly",
  strength: { list: "grade-recommendation-strength", code: "conditional" },
  uses: ["rec:scope", "prose:cold-chain-terms"],
});
```

</details>

---
