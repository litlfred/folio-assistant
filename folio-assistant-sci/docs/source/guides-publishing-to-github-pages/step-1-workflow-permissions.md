By default, newly created GitHub repositories give GitHub Actions a read-only
`GITHUB_TOKEN`. Because `.github/workflows/site-publish.yml` (calling the
reusable `folio-site-publish.yml` / `stage-local.ts` publisher) pushes the built
static website to your repository's `gh-pages` branch and refreshes derived QA
verdicts on the `qa-reports` store branch, you must enable workflow write
permissions once:

1. Open your repository on GitHub (`https://github.com/<your-github-username>/<repo-name>` — for example, `https://github.com/example-math-student/even-integers-note`, *(using the fictional GitHub handle `example-math-student`)*).
2. Click **Settings** in the top repository tab bar.
3. In the left sidebar under **Code and automation**, click **Actions → General**.
4. Scroll down to **Workflow permissions**, select **Read and write permissions**,
   and click **Save**.
