Direct the agent in plain language. It records the agreed work plan as
[work items](https://litlfred.github.io/cat-harness/v0/ns/WorkItem), loads the
skills it needs over MCP, writes the manifests and prose, and asks you to
review before moving on:

> **You:** *"Add a chapter on cold-chain monitoring."*

The agent loads `document-structure` — creates the directory, writes the
chapter manifest, and adds the entry to `chapters[]` in the right position.

> **You:** *"Add a section on temperature excursions, with a conditional
> recommendation that facilities audit the cold chain quarterly."*

The agent loads `document-authoring` for the section and its blocks, and
`normative-statements` for the recommendation.

> **You:** *"What does the audit recommendation depend on?"*

The agent reads `uses[]` and the content graph and answers from the live links.
