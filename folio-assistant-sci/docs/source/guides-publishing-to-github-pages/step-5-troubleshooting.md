| Symptom | Cause | Quick fix |
|---|---|---|
| **`404 There isn't a GitHub Pages site here` right after merging** | GitHub's built-in `pages build and deployment` Action is still deploying the first `gh-pages` push to the CDN (usually 30–60 seconds). | Open your repo's **Actions** tab, wait for **`pages build and deployment`** to show a green checkmark ✓, then hard-refresh (`Cmd+Shift+R` / `Ctrl+Shift+R`). |
| **`Site publish` fails with `HTTP 403` / `Permission denied to github-actions[bot]`** | Workflow permissions are still on *Read repository contents and packages permissions*. | Go to **Settings → Actions → General → Workflow permissions**, select **Read and write permissions**, click **Save**, and click **Re-run failed jobs**. |
| **Live URL shows your raw `README.md` instead of the rendered paper site** | **Settings → Pages** is deploying from the `main` branch instead of `gh-pages`. | Go to **Settings → Pages → Build and deployment**, change **Branch** from `main` to **`gh-pages`** (`/ (root)`), and click **Save**. |
| **`Site publish` fails with `unresolved internal link(s) (links: refuse)`** | A block or guide links to a relative path or image that does not exist in the built site. | Read the unresolved URL printed in the Action annotation (or `assets/site-qa/links.json` locally), fix the path, and push to the PR. |
| **`Settings → Pages` says upgrade required on a private repository** | Free personal GitHub accounts serve GitHub Pages on **public** repositories only. | Make the repository Public (**Settings → General → Danger Zone → Change visibility**), or use GitHub Education Student Developer Pack / GitHub Pro / Team. |

Ready to author and formalize your first paper? Head back to
**[Writing a paper with folio-assistant]({{ '/folio-assistant-sci/guides/writing-a-paper.html' | relative_url }})**!
