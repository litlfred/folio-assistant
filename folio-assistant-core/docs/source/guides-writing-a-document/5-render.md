Once validation is green, ask the agent to render the document so you can read
it as your audience will:

> **You:** *"Render Markdown, HTML, and PDF previews for Cold Chain Guidance."*

**Read the Markdown output first.** It is the cleanest check that chapter order,
section nesting, block inclusion and headings are right — it fails loudly on
unresolved blocks (`> **Missing block:**`) and shows everything the renderer saw
(and nothing it skipped).

Both HTML and PDF renderers take a `css` path relative to the repo root. Keep
the stylesheet in the folio, and put the print rules (`@page`, page breaks,
running heads) in the same file as the screen rules, so the two outputs cannot
drift.

<details markdown="1"><summary><strong>Do it yourself — render locally from the command line</strong></summary>

```text
content/**  →  document_render_md   →  build/<slug>.md
                                    →  document_render_html  →  build/<slug>.html
                                    →  document_render_pdf   →  build/<slug>.pdf
```

HTML needs only `pandoc`. PDF additionally needs one TeX-free engine —
`weasyprint` (recommended), `prince`, or `wkhtmltopdf`:

```sh
apt install pandoc
pip install weasyprint
```

If none is installed, `document_render_pdf` says which are missing and stops.
It does **not** fall back to `latexmk`, even where TeX is present.

</details>
