Once validation is green, ask your agent to render both the **interactive web
edition** and the **typeset LaTeX PDF** (`papers/even-integers.pdf`):

> **You:** Render the web preview and the LaTeX PDF for *"A First Note on Even
> Integers"*.
>
> **Assistant:** *(runs the paper HTML + LaTeX build pipeline)* Built the
> interactive HTML pages (`en/even-integers/index.html`) and typeset
> `papers/even-integers.pdf` (2 pages, `0` LaTeX preflight warnings). Every
> formal block displays its green `Lean 4 ✓` badge and expandable declaration
> drawer.

On the web page, readers see your narrative mathematics rendered with KaTeX
alongside an interactive **`Lean 4 ✓`** formalization drawer showing
`EvenIntegers.sum_of_evens`, its `uses[]` dependencies, and its QA verdict
badges — while the companion PDF gives a classic journal-grade `amsthm`
typesetting generated from the exact same `.ts` + `.md` blocks:

![Split view of the published folio-assistant-sci paper web page with rendered math, green Lean 4 badge, expanded EvenIntegers.sum_of_evens drawer, and QA badges alongside the typeset LaTeX PDF page]({{ '/folio-assistant-sci/assets/img/tutorial/05-rendered-paper-and-pdf.png' | relative_url }})
*Figure 5 — Left: the published `folio-assistant-sci` web paper with rendered math, green `Lean 4 ✓` badge, and expanded formalization drawer. Right: the typeset LaTeX PDF built from the same block triples.*
