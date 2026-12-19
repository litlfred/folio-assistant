You only need a free **GitHub** account and **one** of two AI agent workspaces:
**Claude Web** (100% browser-based, zero local installation) or **Google
Antigravity** (Antigravity 2.0 desktop app or Antigravity IDE).

### 1. Create your paper repository on GitHub from scratch

1. Open [`https://github.com/new`](https://github.com/new) and create a new
   repository named `even-integers-note` (Public makes GitHub Pages available on
   every free GitHub account — the concrete examples and screenshots below show
   `example-math-student/even-integers-note`, *(using the fictional GitHub handle
   `example-math-student`)*).
2. Check **Add a README file** so GitHub initializes the `main` branch, then
   click **Create repository**.
3. Open **Settings → Actions → General**, scroll to **Workflow permissions**,
   select **Read and write permissions**, and click **Save** so the publishing
   workflow can push your built website and PDF to `gh-pages`.
4. Open **Settings → Pages** and under **Build and deployment → Source** select
   **Deploy from a branch** (`gh-pages`, `/ (root)`). *(On a brand-new
   repository, your first push to `main` creates `gh-pages` automatically — see
   the companion guide [Publishing your paper to GitHub Pages]({{ '/folio-assistant-sci/guides/publishing-to-github-pages.html' | relative_url }})
   for the complete walkthrough and URL map.)*

![Creating example-math-student/even-integers-note on GitHub and enabling Actions Read and write permissions plus GitHub Pages on gh-pages]({{ '/folio-assistant-sci/assets/img/tutorial/01-github-repo-setup.png' | relative_url }})
*Figure 1 — Creating `even-integers-note` on GitHub and enabling Actions workflow write permissions + GitHub Pages (`gh-pages`).*

---

### 2A. Option A — Connect via Claude Web (`claude.ai/code`, zero local install)

If you are on a classroom laptop, tablet, or Chromebook and want **zero local
software installation**:

1. Open [`https://claude.ai/code`](https://claude.ai/code) in your browser and
   sign in.
2. Click **Connect GitHub** and install/authorize the **Claude GitHub App** on
   `<your-github-username>/even-integers-note` (for example, `example-math-student/even-integers-note`).
3. Choose `<your-github-username>/even-integers-note` (branch `main`) in the repository
   picker and start a new coding session.
4. Claude Web automatically provisions an isolated cloud container, clones your
   repository, installs `bun` and Lean 4 (`elan`), runs `folio-assistant-sci`
   checks, pushes a feature branch to GitHub, and surfaces a one-click
   **Create PR** button right in your browser.

![Claude Web at claude.ai/code connected to example-math-student/even-integers-note, scaffolding A First Note on Even Integers, verifying sum_of_evens with 0 sorries, and offering Create PR]({{ '/folio-assistant-sci/assets/img/tutorial/02-claude-web-setup.png' | relative_url }})
*Figure 2 — Claude Web (`claude.ai/code`) connected directly to `even-integers-note` on GitHub: cloud VM Lean 4 verification (`0 sorry`) and one-click **Create PR**.*

---

### 2B. Option B — Connect via Google Antigravity (Antigravity 2.0 or Antigravity IDE)

If you prefer a rich local desktop agent workspace or an AI-first editor:

1. Install **Antigravity 2.0** or **Antigravity IDE** following
   [`https://antigravity.google/docs/getting-started`](https://antigravity.google/docs/getting-started),
   clone your repository (`gh repo clone <your-github-username>/even-integers-note`, e.g. `gh repo clone example-math-student/even-integers-note`), and
   authenticate GitHub (`gh auth login`).
2. **In Antigravity 2.0 (desktop agent application):**
   - Click **Projects** in the **left-hand sidebar**, add your cloned
     `even-integers-note` workspace, and click **New Conversation**.
   - In the **Chat Canvas**, type `/plan` to review a step-by-step plan before
     execution and use `@` mentions (such as `@folio/even-integers`) to attach
     files or folders directly to your prompt.
   - Watch live subagents, terminal Lean 4 compiler runs, artifacts, and
     **Files Changed** diffs side by side in the **Auxiliary Pane**.
3. **In Antigravity IDE:**
   - Open the `even-integers-note` folder, open **Sidebar Chat** in **Agent
     Mode**, and inspect proposed `.ts`, `.md`, and `.lean` edits via inline
     **Visual Diff Overlays** before asking the agent to push a branch and open
     a GitHub Pull Request.

![Google Antigravity 2.0 workspace showing left-hand Projects sidebar, Chat Canvas with /plan and @folio/even-integers, and Auxiliary Pane with sum-of-evens.lean diff and 0-sorry terminal build]({{ '/folio-assistant-sci/assets/img/tutorial/03-antigravity-setup.png' | relative_url }})
*Figure 3 — Google Antigravity 2.0: left-hand Projects/Conversations sidebar, Chat Canvas with `/plan` and `@folio/even-integers`, and the Auxiliary Pane showing the `sum-of-evens.lean` diff and green Lean 4 check.*

---

### 3. Bootstrap `index.config.json` from scratch

Modern `folio-assistant-sci` repositories configure everything in a single root
`index.config.json` (`"$schema": "folio-index-config/v1"`) — legacy
`<name>.config.json` files are retired. Your paper's `index.config.json`
declares your local paper folio (`"contentType": "paper"`) alongside the
`folio-assistant-sci` science layer and platform harness:

```json
{
  "$schema": "folio-index-config/v1",
  "instances": [
    {
      "name": "even-integers",
      "source": { "local": { "at": "." } },
      "contentType": "paper",
      "adapter": "paper",
      "site": {
        "build": {
          "extends": "folio-base",
          "links": "refuse"
        }
      }
    },
    {
      "name": "folio-assistant-sci",
      "source": {
        "remote": {
          "repository": "litlfred/folio-assistant-sci",
          "ref": "main"
        }
      }
    }
  ],
  "site": {
    "landing": "even-integers"
  }
}
```

You do **not** need to type these files by hand. Copy and paste this **first
prompt** into **Claude Web** or **Google Antigravity**:

> **Copy-paste first prompt:**
> *"Initialize this repository as a new `folio-assistant-sci` paper folio
> (`index.config.json` with `$schema: "folio-index-config/v1"` and
> `contentType: "paper"`) titled 'A First Note on Even Integers' (slug
> `even-integers`), add `.github/workflows/site-publish.yml` for GitHub Pages
> publishing on `gh-pages`, apply the required `.gitignore` baseline, and set up
> a Lean 4 Lake package `even-integers` (`EvenIntegers`) under
> `folio/even-integers/lean/`."*
