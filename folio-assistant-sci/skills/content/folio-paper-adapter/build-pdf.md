---
name: build-pdf
user_invocable: true
description: >
  Builds a paper folio's PDF locally in the workspace — the monolithic
  PDF plus split per-chapter PDFs.
allowed-tools: Bash AskUserQuestion run_command
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# /build-pdf

Builds the PDF locally to save CI minutes: the monolithic `main.pdf` and
the split per-chapter PDFs.

> **A file is not a pass.** `latexmk` exits 0 on a document riddled with
> undefined references and even with `! ` errors, because
> `-interaction=nonstopmode` presses on. Step 4 (verify) is the actual
> gate; do not report a successful build without it.

## Resolve the paper and the folio-assistant path first

Content-agnostic — take these as inputs rather than assuming a layout:

```sh
# The folio's papers (each has <paper>/<paper>.ts)
ls content/*/[!.]*.ts | xargs -n1 dirname | sort -u
```

- `PAPER` — the paper directory under `content/`. Never hardcode one; if
  the folio has several, ask which to build.
- `FA` — path to the folio-assistant checkout. It is a sibling
  (`../folio-assistant`) in the common layout, but do not assume:
  resolve it and fail loudly if it is missing, rather than emitting a
  path that silently does not exist.
- `BUILDER_IMAGE` — the folio's LaTeX builder image, from the folio's own
  CI config. There is no platform default; a folio that has not published
  one must install `latexmk` natively.

## Prerequisites (a fresh sandbox has neither)

Both are missing in a clean container, and both are easy to misdiagnose as
"the build is broken":

- the platform checkout at `FA` (the folio's own setup script puts it there);
- a TeX engine: Tool `tex-install` (`cat-harness-tools/scripts/install-tex.sh`,
  ~5 GB). It is slow, so launch it in the background and do step 1 while it
  runs. Ready signal: `kpsewhich memoize.sty` returns a path **and**
  `which latexmk` resolves.

## Behavior

1. Generate `main.tex` and the per-chapter `.tex` files:

   ```bash
   bun run --preload ./scripts/preload-registry.ts "$FA/cat-harness-tools/pipeline/build.ts" \
     "content/$PAPER/$PAPER.ts" \
     --out-dir chapters/ \
     --generate-main \
     --main-out main.tex \
     --preamble "$FA/latex/preamble.tex"
   ```

   Run it from the folio root. **The `./` in `--preload ./scripts/…` is
   required**: bun resolves a bare `scripts/…` as a package specifier and
   fails with `preload not found "scripts/preload-registry.ts"`.

   Read two lines of the output before going further:
   `Issues: N error(s), M warning(s)` (the content-level gate) and
   `LaTeX preflight: ✓ clean (…)` (the fast static gate). If the preflight
   reports issues, see §Preflight false positives *before* assuming the
   content is at fault.

2. Compile with `latexmk`, falling back to the folio's builder image when
   `latexmk` is not available natively:

   ```bash
   latexmk -pdf -interaction=nonstopmode main.tex \
     || docker run --rm --entrypoint "" -v "$(pwd)":/work -w /work \
          "$BUILDER_IMAGE" latexmk -pdf main.tex
   ```

   Do **not** pass `-halt-on-error=false`: latexmk rejects it as an unknown
   option and exits 2 without compiling anything.

   If neither is available, say so — do not report a PDF that was not
   built.

3. Split into per-chapter PDFs:

   ```bash
   mkdir -p chapters-pdf/
   python3 "$FA/scripts/split-pdf-by-chapter.py" \
     --input main.pdf \
     --output-dir chapters-pdf/
   ```

4. **Verify — this is the gate, not step 2:**

   ```bash
   L=main.log
   echo "errors:    $(grep -c '^! ' $L)"
   echo "citations: $(grep -c 'Citation .* undefined' $L)"
   echo "refs:      $(grep -c 'LaTeX Warning: Reference' $L)"
   echo "hyperrefs: $(grep -c 'Hyper reference' $L)"
   echo "multidef:  $(grep -c 'multiply defined' $L)"
   grep -oE '\([0-9]+ pages' $L | tail -1
   ```

   All five should be **0**. Each is a real defect a reader meets: a
   `Hyper reference` warning is a link in the published PDF that goes
   nowhere, not a cosmetic nag.

   **Read the FINAL pass, not the first.** On pass 1 the `.aux` files do not
   exist yet, so every reference is undefined by construction; first-pass
   counts overstate the damage by about 10×.

   Two classes are expected and are **not** to be chased:

   - **`Package newunicodechar Warning: Redefining Unicode character`.** The
     paper template redefines characters LaTeX's `utf8.def` already declares
     (`°`, `×`, `→`, …) with math-safe versions via `\unimathsafe{…}`, so they
     also work in math mode. The package warns whenever a known character is
     overridden and has no silent variant, so the warning is the feature
     working, not a duplicate declaration.
   - **Overfull / underfull `\hbox`**: never fatal. Rank and locate them with
     Tool `latex-overfull` (`bun run cat latex:overfull main.log --min 50`)
     rather than grepping the log: the log gives a line number with no file,
     the report maps each box to its chapter and sorts by severity.

5. Report the output paths (`main.pdf`, `chapters-pdf/`) and the step 4
   counts.

## Preflight false positives

`latex-preflight` gates on a **seed list** of known-good macros and
inputenc-safe characters (`folio-assistant-sci/pipeline/latex-known-macros.json`).
When the corpus starts using a standard command that is not yet seeded, the
preflight reports it as undefined even though it compiles.

Rule for adding an entry: **it must compile in a real build**, not merely look
standard. For unicode, *"unmapped" is not "crashes"*: LaTeX's own `utf8.def`
declares a large set (`↑` is fine), while `∇` and `ˣ` genuinely abort. Only a
compile probe tells them apart: emit the candidate characters one per line
into a document that uses the real preamble, compile it, and whatever
pdflatex rejects is the true crash set.

## Delivering the PDF

`main.pdf` is normally gitignored. To hand it to the author, force-add it to a
dedicated artifact branch — never to a review PR, where a multi-megabyte
binary buries the diff:

```bash
git checkout -b claude/pdf-artifact-<utc-ymd>
git add -f main.pdf && git commit -m "artifact: main.pdf"
git push -u origin claude/pdf-artifact-<utc-ymd>
# → https://github.com/<owner>/<repo>/raw/<branch>/main.pdf
```

## Related

`docs-generation` covers the builder-image fallback in more detail;
`latex-preflight` and `latex-validation` catch source problems before a
compile is attempted. `latex-build-cache` covers what is and is not worth
caching, and Tool `paper-feature-build` for changed-chapter drafts.
