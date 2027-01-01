You do not maintain these manifests by hand — the agent keeps three ordered
lists (chapters, sections, and blocks) in sync as you steer the outline. One
rule is worth knowing whenever you review a draft: **a block reaches the output
only if some section's `blocks[]` names it**. A block whose `.ts` and `.md` are
committed but that no section lists renders nowhere.

<details markdown="1"><summary><strong>Do it yourself — inspect the folio layout on disk</strong></summary>

```text
content/cold-chain-guidance/
  cold-chain-guidance.ts        the document manifest — chapters, in reading order
  introduction/
    introduction.ts             the chapter manifest — sections, in reading order
    overview.ts                 a block manifest: kind, label, title, uses[]
    overview.md                 that block's prose
    overview.qa.json            QA sidecar — machine-written, never hand-edited
```

</details>
