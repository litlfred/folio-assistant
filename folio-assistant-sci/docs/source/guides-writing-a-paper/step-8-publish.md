Once all PR checks are green and your reviewer approves, click **Merge pull
request** on GitHub.

Merging into `main` automatically triggers `.github/workflows/site-publish.yml`,
which builds your site with `--links refuse` (refusing broken internal links),
updates your QA reports, and deploys your paper to **GitHub Pages**:

- **Live paper website:** `https://<your-github-username>.github.io/even-integers-note/` (for example, `https://example-math-student.github.io/even-integers-note/`)
- **English reader route:** `https://<your-github-username>.github.io/even-integers-note/en/even-integers/` (for example, `https://example-math-student.github.io/even-integers-note/en/even-integers/`)
- **Typeset PDF:** `https://<your-github-username>.github.io/even-integers-note/papers/even-integers.pdf` (for example, `https://example-math-student.github.io/even-integers-note/papers/even-integers.pdf`)

Finally, mark the work-plan bean resolved:

```sh
beans <id> --status resolved
```

> **Next tutorial — GitHub Pages setup & complete URL map:** Follow
> **[Publishing your paper to GitHub Pages]({{ '/folio-assistant-sci/guides/publishing-to-github-pages.html' | relative_url }})**
> for step-by-step screenshots of GitHub Actions permissions, `gh-pages` branch
> setup, `site-publish.yml`, every published URL route (including PR previews
> and custom domains), and first-time troubleshooting.
