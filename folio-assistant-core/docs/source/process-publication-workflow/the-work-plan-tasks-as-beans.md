Every diagram has a **Work plan** lane, and it is not decoration. Editing work
is tracked as **[work items](https://litlfred.github.io/cat-harness/v0/ns/WorkItem)**
(stored in a committed `beans/` directory backed by
[hmans/beans](https://github.com/hmans/beans)), which makes it the one place
where a human and an agent see the same answer to *what is done, and what is
next*.

| Where in the workflow | What happens to the work plan |
|-----------------------|-------------------------------|
| Plan is agreed | The plan is seeded as [work items](https://litlfred.github.io/cat-harness/v0/ns/WorkItem) |
| An edit starts | The work item is **claimed** (`--status in-progress`) before any drafting |
| Validation reports | Findings are appended to the work item |
| The change is committed | The work item is resolved — or left open with what is still outstanding |
| Review requests changes | Each request is opened as its own work item |
| A release ships | Shipped work is closed; what slipped stays open into the next cycle |

Why it is modelled as a lane rather than a note:

- **It is shared state, not session state.** `beans/` is committed, so the plan
  survives a resumed session and is visible to sibling agents working other
  branches. An agent's ephemeral in-memory to-do list is not.
- **Claiming is how two workers avoid the same item.** Claim before you work,
  and never resolve someone else's work item.
- **`beans create` is not idempotent.** Check for an existing work item by
  exact title before creating one; the guard is in
  [`todo-manager`]({{ '/reference/skill-instructions/todo-manager.html' | relative_url }}).
- **Work items are not sidecars.** Machine-generated queues (QA `*.qa.json`,
  witness files, watcher queues) stay bulk JSON; they never become work items.

---
