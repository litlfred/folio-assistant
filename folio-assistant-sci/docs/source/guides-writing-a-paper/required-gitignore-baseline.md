Every new paper folio starts with these `.gitignore` entries. Cloud and desktop
agent sandboxes accumulate local scratch directories, build caches, and working
copies that a stray `git add -A` would otherwise commit into your paper:

```gitignore
# Agent scratch state — transient tooling state, never repository content.
# Leading slash = root-level only. Keep it (see the note below).
/.agents/
/amalgamated_done/
/amalgamated_input/
/_deprecated/
/scratch/
.claude/worktrees/

# Tooling, Lean build cache, and derived QA working copies
node_modules/
/.lake/build/
/build/
/test/results/

# Python bytecode
__pycache__/
*.py[cod]
```

**Keep the leading slashes.** A `.gitignore` pattern with no internal slash
matches at *every* directory depth, not just the repository root: unanchored,
`scratch/` would silently ignore any nested `folio/**/scratch/` path you meant
to track.

Two deliberate exclusions:

- **`beans/` stays tracked** (when stored on `main`) so your cross-session work
  plan is visible to every collaborator and agent session.
- **Any directory your folio declares as content or intake** (such as `folio/`,
  `lean/`, `library/`, or `references/`) stays tracked in git.
