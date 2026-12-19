Once `Site publish` finishes and GitHub's built-in `pages build and deployment`
job turns green (typically 30–60 seconds), your paper is live!

For a GitHub user or organization `<user>` and repository `<repo-name>` (for
example, `example-math-student/even-integers-note` with paper slug `even-integers`,
*(using the fictional GitHub handle `example-math-student`)*), GitHub Pages serves
your publication under the base URL
`https://<user>.github.io/<repo-name>/`:

| Published surface | URL pattern | Concrete example (`example-math-student/even-integers-note`) |
|---|---|---|
| **Main site landing page (`main`)** | `https://<user>.github.io/<repo-name>/` | `https://example-math-student.github.io/even-integers-note/` |
| **User/org root repo (`<user>.github.io`)** | `https://<user>.github.io/` | `https://example-math-student.github.io/` *(only if the repo itself is named `example-math-student.github.io`)* |
| **Custom domain (`CNAME` configured)** | `https://<custom-domain>/` | `https://papers.example.edu/` *(when configured under **Settings → Pages → Custom domain**)* |
| **English paper reader edition** | `https://<user>.github.io/<repo-name>/en/<paper-slug>/` | `https://example-math-student.github.io/even-integers-note/en/even-integers/` |
| **Translated paper editions (when present)** | `https://<user>.github.io/<repo-name>/<locale>/<paper-slug>/` | `.../fr/even-integers/` (`/ar/`, `/es/`, `/fr/`, `/ru/`, `/zh/`) |
| **Typeset LaTeX PDF** | `https://<user>.github.io/<repo-name>/papers/<paper-slug>.pdf` | `https://example-math-student.github.io/even-integers-note/papers/even-integers.pdf` |
| **Integrated QA dashboard** | `https://<user>.github.io/<repo-name>/en/cat-harness/qa/` *(alias `/qa/`)* | `https://example-math-student.github.io/even-integers-note/qa/` |
| **Lean 4 formalization render (doc-gen4)** | `https://<user>.github.io/<repo-name>/lean/` | `https://example-math-student.github.io/even-integers-note/lean/` *(when `lean-html-docs` is enabled)* |
| **JSON-LD `@context` & release IRIs** | `https://<user>.github.io/<repo-name>/ns/context/v1.jsonld` | `https://example-math-student.github.io/even-integers-note/ns/context/v1.jsonld` and `.../v0/...` |
| **Pull-request / branch preview (pre-merge!)** | `https://<user>.github.io/<repo-name>/branches/<branch-leaf>/` | `https://example-math-student.github.io/even-integers-note/branches/add-double-sum-corollary/` |

### How Pull-Request / branch previews work without touching your live site

When `stage-local.ts` or `folio-site-publish.yml` runs on a **feature branch**
(or a Pull Request labelled `preview`) rather than `main`, it writes **only**
into the `branches/<sanitized-branch>/` subdirectory on `gh-pages` and injects a
staging banner at the top of every preview page linking back to the PR diff and
comparing against `main`. When a subsequent merge to `main` publishes the root
site, `publish-site` explicitly **keeps `branches/` intact**, so in-flight PR
previews and your canonical `main` publication never overwrite each other.

![GitHub Pages live deployment banner and complete URL map showing the main paper URL, English reader route, typeset PDF URL, QA dashboard, and isolated PR branch preview URL]({{ '/folio-assistant-sci/assets/img/tutorial/07-gh-pages-live-urls.png' | relative_url }})
*Figure 2 — Live GitHub Pages deployment banner and URL map: canonical `main` paper, `/en/<paper-slug>/` reader view, `/papers/<paper-slug>.pdf`, and isolated `/branches/<branch>/` Pull Request previews.*
