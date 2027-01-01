Start by telling your connected AI coding agent what document you want to write
in plain English:

> **You:** *"Initialize a new document folio here using `litlfred/folio-assistant`,
> titled 'Cold Chain Guidance', author A. Author."*

The agent scaffolds the repository for you: `content/`, `uploads/`, `library/`,
the manifests for one document with one chapter and one starter block,
`<name>.config.json`, the builder shim, `AGENTS.md` with `CLAUDE.md` /
`GEMINI.md` stubs, `.mcp.json`, and the repository's
[work-item](https://litlfred.github.io/cat-harness/v0/ns/WorkItem) store
(`beans/`). See the
[README quickstart](https://github.com/litlfred/folio-assistant#start-a-new-folio)
for the full file list.

The starter block is a placeholder that says so — ask the agent to replace it
once you are ready to draft.

<details markdown="1"><summary><strong>Do it yourself — initialize the folio from the command line</strong></summary>

In a new, empty repository without an MCP-connected agent:

```sh
git init
git submodule add https://github.com/litlfred/folio-assistant.git folio-assistant
(cd folio-assistant && bun install)

bun run folio-assistant/scripts/init-folio.ts \
    --type document \
    --title "Cold Chain Guidance" \
    --author "A. Author"
```

</details>

---
