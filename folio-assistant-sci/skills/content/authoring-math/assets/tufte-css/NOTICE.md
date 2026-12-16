# Tufte CSS (vendored)

`tufte.css` and `LICENSE` are copied unchanged from
[edwardtufte/tufte-css](https://github.com/edwardtufte/tufte-css), branch
`gh-pages`, commit `b5d7b7bbe5ce9c4c50fcfad4f19ee3646cfd7ae1` (fetched
2026-11-29). MIT licence, copyright 2014 Dave Liepmann; the licence travels with
the file and must stay beside it.

It is the house style for HTML figure pages made with the
[`mathematical-illustration`](../../mathematical-illustration.md) skill:
figures kept with the text that discusses them, small multiples as
`<figure class="fullwidth">`, small figures and captions in the margin
(`<span class="marginnote">`).

The ET Book webfonts it names under `et-book/` are **not** vendored. Fetch them
from [edwardtufte/et-book](https://github.com/edwardtufte/et-book) (MIT) into an
`et-book/` folder beside the page, or let the stylesheet fall back to its serif
stack (Palatino, Georgia), which it does when the fonts are missing.

Do not edit `tufte.css` here. Put overrides in a second stylesheet loaded after
it, so the vendored file stays identical to its source and can be refreshed.
