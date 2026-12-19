Next, tell GitHub Pages to serve your site from the root of the `gh-pages`
branch:

1. Still inside **Settings**, click **Pages** in the left sidebar (under **Code
   and automation**).
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, select **`gh-pages`** and folder **`/ (root)`**, then click
   **Save**.

> **Brand-new repository tip — what if `gh-pages` is not in the branch dropdown yet?**
> On a freshly created repository, the `gh-pages` branch does not exist until
> your first publish runs. Push (or merge) `site-publish.yml` to `main` — or
> click **Actions → Site publish → Run workflow** — and `stage-local.ts` will
> automatically create an orphan `gh-pages` branch containing `.nojekyll` and
> your built site! Refresh **Settings → Pages**, select **`gh-pages`** / **`/ (root)`**,
> and click **Save** (GitHub often auto-selects `gh-pages` as soon as it is
> pushed).

![GitHub repository Settings for example-math-student/even-integers-note showing Actions Workflow permissions set to Read and write permissions and GitHub Pages configured to Deploy from a branch on gh-pages / (root)]({{ '/folio-assistant-sci/assets/img/tutorial/06-gh-pages-settings.png' | relative_url }})
*Figure 1 — The two one-time GitHub repository settings: **Actions → General → Read and write permissions** and **Pages → Deploy from a branch (`gh-pages`, `/ (root)`)**.*
