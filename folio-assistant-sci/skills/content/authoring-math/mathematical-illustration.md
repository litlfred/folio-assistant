---
name: mathematical-illustration
description: >
  Decide where a mathematics paper needs a figure, then build that figure from
  the paper's own exact algebra: placement rules of thumb, exact-arithmetic
  generation with a witness, illustrative parameter values that are labelled as
  such, and design rules after Tufte, taken from open-access sources.
allowed-tools: Read Write Edit Bash Grep Glob
input: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/target.schema.json
output: https://litlfred.github.io/folio-assistant/cat-harness/skills/shared/change-set.schema.json
---

# Mathematical illustration

Use this skill when a paper folio needs a picture of a mathematical object: a
curve, a polygon, an orbit, a polytope, a surface, a deformation family. Data
plots of measurements are the job of
[`scientific-visualization`](../scientific-visualization/scientific-visualization.md);
this skill is for figures whose every mark is computed from a definition in
the paper.

The skill answers two questions in order: **does this block need a figure**,
and **how is the figure made so that it is exact and honest**. It never adds a
figure to a paper on its own: the output is a proposal and a generated figure,
and the author decides.

## 1. Where a paper needs a figure

A figure costs the reader a page turn and the author a maintenance burden. It
earns its place when one of the following holds. Count them; a block that meets
two or more is a strong candidate, one is a candidate, none is not.

1. **Geometry is the claim.** The statement is about a shape, a position, an
   angle, an orbit, an incidence or a convex body, and the prose has to
   describe that shape in words. A rotation by an angle θ, a polygon that fails
   to close, a cone, a fibre over a base.
2. **A parameter deforms a classical object.** A family indexed by q (or t, or
   ħ) has a familiar limit and moves away from it. Small multiples across the
   parameter, with the limit drawn faintly in every panel, show the deformation
   better than any formula for it.
3. **The same object appears in several chapters.** A figure the reader can
   point back to anchors a recurring object, and a caption can cross-reference
   every block that uses it.
4. **A comparison has more than three numbers.** A table of a quantity over a
   parameter is a curve; if the shape of the curve (monotone, a threshold, a
   resonance) is part of the argument, draw it.
5. **A dimension count or a degeneration is hard to hold in the head.** A
   tetrahedron becoming ideal, a triangle shrinking to a point, an ellipse
   becoming a circle at one parameter value.
6. **A reader of the prose alone could form the wrong picture.** Two objects
   with the same name in different senses (a cusp shape versus a shape
   parameter), or a coordinate choice that distorts (an ellipse that is a circle
   in the invariant metric).
7. **An algebraic quotient, fibration, or multi-map factorization is obscured by
   linear notation.** Following [`trent-mathematical-writing`](../../../methodologies/trent-mathematical-writing.md)
   (§6, pp. 5–6, Figure 1C–D), abstract algebra and category theory benefit from
   explicit kernel/coset fiber diagrams (`φ : G → H` displaying `K = ker(φ)` over
   `e_H` and coset `gK` over `h = φ(g)`) and commuting diagrams (`ψ_2 ∘ φ = χ =
   φ̃ ∘ ψ_1`) whenever three or more morphisms compose across quotient or base-change
   squares.

Rules of thumb that override the count:

- **Do not illustrate a formula.** A picture of an equation, or a diagram that
  only restates the text in boxes and arrows, adds ink and no information.
- **Do not illustrate what is not yet proved as though it were.** An
  interpretive reading may be drawn only beside the exact object it reads, and
  labelled as a construction.
- **One figure per idea, not per block.** Several blocks that use one object
  share one figure, placed at the first use.
- **Prefer the chapter where the object is defined**, not where it is used
  most, so the figure appears before the reader needs it.

Write the proposal as a list: block path, criteria met (by number), what the
figure would show, and which existing or new generator would produce it. The
author picks; nothing is inserted before that.

## 2. Exactness

A figure in a mathematics paper is a claim about the mathematics, so it is
computed like one.

- **Compute in exact arithmetic.** Rationals or algebraic numbers (`sympy`,
  `python-flint`) for everything algebraic: coordinates, recurrences, radii,
  cosines. Use an arbitrary-precision library (`mpmath`, MPFR) only for
  transcendental steps such as `acos` or a square root, at a precision far above
  what the drawing needs (50 digits is ample). Never compute in machine float.
  Converting to a decimal string happens once, when a coordinate is written into
  the SVG, and only there.
- **Check the construction inside the generator.** Assert the identities the
  figure depends on (a point lies on the curve, an orbit stays in its plane, two
  formulas for the same edge length agree) and record the residual. A
  generator that draws without checking is a sketch.
- **Write a witness.** Every exact value the caption or the labels quote goes
  into a JSON witness beside the figure, as an exact string where it is exact.
- **Illustrative parameter values are labelled illustrative.** Choose simple
  exact values (6/5, 4/3, 3/2) inside the range where the construction is
  valid. Never use an empirically calibrated value as the illustrative one, and
  never let the figure suggest a parameter value is measured. Say in the caption
  that the values are illustrative.
- **Separate the exact object from any reading of it.** If the figure adds an
  interpretation (for example, reading an algebraic angle as a turning angle and
  drawing the resulting curved triangle), draw the exact object first, in its own
  panel or figure, and label the reading as a construction chosen for the
  picture, not a theorem.

## 3. Design

The rules paraphrase Tufte's principles as the open works in §Sources teach and
qualify them, adapted to line figures of mathematical objects. Each names its
source; none quotes it.

**Message first** (Rougier et al., rules 1, 2 and 9; Wilke, "Telling a story").

- Know who reads the figure (a referee, a student, a talk audience) and state the
  one point it makes before drawing anything. The first sentence of the caption
  is that point, and it doubles as the figure's title (Wilke, "Titles, captions,
  and tables").
- Simplify until only the point remains. A figure made "for the generals" can be
  understood without the surrounding text.
- Build towards a complex figure: the exact object first, then a reading of it,
  then the higher-dimensional version, each figure one step from the last.

**Ink** (Tufte's data-ink ratio, as Wilke qualifies it in "Balance the data and
the context"; Rougier et al., rule 8).

- Remove frames, grids, axes, shading and backgrounds that carry nothing.
- But maximise data-ink *within reason*: keep the context a reader needs to
  decode the figure. For a deformation that context is the undeformed object,
  drawn as a light grey ghost in every panel, and for a curved object it is the
  flat object through the same vertices. Over-minimal figures are as hard to
  read as cluttered ones.
- Ink in proportion to quantity: fills and line weights must not suggest
  magnitudes the mathematics does not have (Wilke, "The principle of proportional
  ink"; Rougier et al., rule 7).

**Panels** (Wilke, "Multi-panel figures"; Wickham et al., facetting).

- A deformation is a row of small multiples: the same drawing at increasing
  parameter values, on one shared scale, each panel labelled by its parameter
  value. The eye compares positions instead of reading numbers.
- A compound figure (independent panels making one point) labels its panels
  (a), (b), (c) instead. Do not mix the two conventions in one figure.
- Keep a consistent visual language across a sequence of figures (same accent,
  same ghost style, same fonts), but let different ideas look different (Wilke,
  "Be consistent but don't be repetitive").

**Labels and colour** (Wilke, "Redundant coding" and "Color pitfalls"; Rougier
et al., rule 6).

- Label directly, next to the mark, in the paper's notation. A legend makes the
  reader carry information across the figure; a caption sentence like "the red
  curve is …" is a legend in disguise.
- One accent colour for the object of interest, greys for everything else.
  Encode every distinction a second way (solid against dashed, filled against
  open) so the figure survives greyscale and colour-vision differences.
- Do not trust the plotting library's defaults for fonts, sizes, colours or
  line widths (Rougier et al., rule 5). Text in the figure is the paper's serif
  face, italic for variables, no smaller than a footnote at print width (Wilke,
  "Your axis labels are too small").

**3D** (Wilke, "Don't go 3D").

- Never add depth to a 2D object.
- Genuinely 3D objects (a polytope, a surface) are the stated exception. In
  print, use an orthographic projection from a generic view in which more than
  one face shows, draw hidden edges dashed, draw the flat reference in light grey
  and lay a sparse geodesic grid on curved faces so the bending reads. For the
  web, also give a slowly rotating or draggable view: Wilke notes that the eye
  reconstructs 3D from a sequence of views far better than from one.

**Medium** (Rougier et al., rule 3; Tufte CSS).

- Keep the figure beside the text that discusses it. In HTML, small multiples
  go full width (`<figure class="fullwidth">`) and a single small figure goes in
  the margin beside its paragraph; the vendored `assets/tufte-css/` gives both,
  and `assets/tufte-css/figure-page.html` is a page template.
- Deliver vector output (SVG for the web, PDF for LaTeX). A raster copy is only
  for previews and inspection (Wilke, "Image file formats").

**Captions are not optional** (Rougier et al., rule 4). The caption states the
point, what is drawn, the model or coordinates, the parameter values and that
they are illustrative, what the grey references are, and which exact quantities
the labels show. It is complete without the surrounding prose.

## 4. Tools

None of the books below needs to be ingested to use this skill; they are cited
for the principles. The tools are what an agent actually runs. Pick one row from
each group.

### Exact computation

| Tool | Use it for | Notes |
|---|---|---|
| `sympy` | Closed forms, symbolic checks (`simplify(a - b) == 0`), exact `Rational` arithmetic | Slow on large expressions; derive the closed form once, then evaluate it. |
| `python-flint` (FLINT, Arb) | Fast exact rationals (`fmpq`), polynomials, and ball arithmetic with rigorous error bounds | Arb balls give a certified enclosure; use them when a figure decides a sign or an incidence. |
| `mpmath` | Transcendental steps (`acos`, `sqrt`, `exp`) at 50+ digits | Set `mp.dps` once at the top; never mix with `float`. |
| `gmpy2` (GMP, MPFR) | MPFR with an explicit rounding mode, when a step must be correctly rounded | Same role as `mpmath`, faster. |
| SageMath | Number fields, exact algebraic numbers (`QQbar`), polytopes (`Polyhedron`) | Heavy install; use when the coordinates are algebraic of degree > 2. |
| SnapPy, Regina | Hyperbolic structures, ideal triangulations, shape parameters | For knot complements and 3-manifolds; take the shapes, do not re-derive them. |

### Drawing

| Tool | Best for | Notes |
|---|---|---|
| Hand-written SVG from the generator | Full control of every mark, exact coordinates, tiny files | The default for line figures. Write coordinates with a fixed number of digits (`mp.nstr(x, 6)`); one `<polyline>` per curve. |
| TikZ / PGF (`tikz-3dplot`) | Figures that must use the paper's own fonts and macros | Have the generator emit coordinates into a `.tex` file; never compute in TikZ's fixed-point arithmetic. |
| Asymptote | True 3D with hidden-surface removal, PDF and interactive PRC | For curved surfaces where painter's ordering fails. |
| Matplotlib | Plots of a quantity against a parameter | Range frames: `ax.spines['bottom'].set_bounds(xmin, xmax)`, remove top and right spines, label lines directly with `ax.text`. Avoid `mplot3d` for publication 3D; it has no true hidden-line removal. |
| ggplot2 with `ggthemes` | The same in R | `theme_tufte()`, `geom_rangeframe()`, facets for small multiples. |
| Plotly | An interactive web supplement only | Never the only copy: a static figure with the same content goes in the paper. |

### Page layout

| Tool | Gives | How |
|---|---|---|
| Tufte-LaTeX (`tufte-book`, `tufte-handout`) | Margin figures and wide figures in PDF | `\begin{marginfigure} … \end{marginfigure}`, `\begin{figure*}` for full width. |
| Tufte CSS with ET Book | The same on an HTML site | `<figure class="fullwidth">`, margin notes as `<span class="marginnote">`. |
| Quarto | Both from one source | `#| column: margin` on a figure cell, `fig-cap-location: margin`, `reference-location: margin`. |

A folio with its own LaTeX and site pipeline uses the pipeline's figure block
kind and does not switch document class; these layout tools are for
supplements, handouts and slides, and for borrowing their conventions (a small
figure in the margin beside the block it illustrates).

### Rendering and inspection

| Tool | Use |
|---|---|
| Playwright with Chromium | Render the SVG to PNG at device scale 2 and look at it. `page.goto('file://…svg')`, then `element.screenshot`. |
| `rsvg-convert` or `cairosvg` | SVG to PDF for LaTeX (`rsvg-convert -f pdf -o fig.pdf fig.svg`). |
| Inkscape CLI | The same, when fonts must be converted to paths (`inkscape fig.svg --export-type=pdf --export-text-to-path`). |
| A greyscale and colour-vision check | Convert the PNG to greyscale (Pillow `convert('L')`) and confirm every distinction survives; a colour-vision simulator for the accent colour. |

### Curved geometry: compute in one model, draw in another

For hyperbolic objects, compute in the Klein (projective) model, where
geodesics are straight segments and a regular polytope centred at the origin is
a Euclidean regular polytope, so its vertices and edges are exact. Draw in the
Poincaré model, where geodesics are circular arcs and curvature is visible. Map
each sampled point with p = k / (1 + √(1 − |k|²)). Sample faces with Klein
straight lines parallel to the edges: they are geodesics, and in the Poincaré
picture they form a grid that shows the bending. For spherical objects, use the
gnomonic projection the same way. Always draw the flat object through the same
vertices in light grey as the reference.

## 5. Procedure

1. **Survey.** List the blocks that meet the criteria in §1. Use the folio's
   corpus search and grep the prose for shape words (angle, rotation, orbit,
   polygon, tetrahedron, cone, fibre, ellipse, deformation).
2. **Propose.** Write the placement list of §1 and put it to the author with a
   recommendation. Do not edit the paper yet.
3. **Derive the closed forms.** Before drawing, derive every coordinate as an
   exact expression in the parameter, and check them symbolically.
4. **Generate.** Write one generator script that computes exactly, asserts the
   identities, writes the SVG (and a PDF for LaTeX) and the witness. Keep it in
   the folio's compute directory with the folio's precision gates applied.
   Where the folio publishes a site, the figure is a **snapshot of a live
   simulation**: the same exact computation drives an interactive page (a
   parameter slider, a rotating 3D view), and the paper carries a still taken
   from it at stated parameters, in headless Chromium, deterministically (same
   parameters, same bytes). The witness records the parameters of the snapshot,
   so a reader can open the live page at exactly the state the paper shows.
5. **Look at it.** Render to PNG and inspect it at print width. Fix overlaps,
   clutter and labels; a figure you have not looked at is not finished.
6. **Draft the figure block and caption** in the folio's figure block kind,
   naming the generator and the witness, and the block it illustrates.
7. **Ask before inserting.** Show the author the figure, the caption and the
   placement, and insert only on their yes.

The process is drawn in two diagrams. The placement survey (steps 1 and 2)
is [`processes/content/mathematical-illustration.bpmn`](../../../processes/content/mathematical-illustration.bpmn):
the author chooses which placements to illustrate. Each chosen figure is then
one run of folio-assistant-core's `Process_VisualDevelopment` (skill
`visual-development`), the meta-process every visual in a folio goes
through: a stated need, a spec, two or more candidates, generic checks, a
blind review panel, a caption checked by a cold reader, and the author's
choice. Its math slot is core's `Process_VisualComputed`
(`processes/content/visual-computed.bpmn` in folio-assistant-core), which is
steps 3 to 5 above, with the generator's identity checks and this design
checklist as gateways that send the work back. This skill is the method that
slot follows in a math paper.

Map the steps onto the meta-process's fields:

| This skill | Figure node field |
|---|---|
| The point of the figure (section 3, "Message first") | `need.point` |
| Placement criteria met, block path | `need.purpose`, `need.placement` |
| Exact values, identities, illustrative parameters | `spec.parameters`, `spec.invariants` |
| Interpretive readings and their status | `spec.claims` (status `conditional` for a construction) |
| Generator and witness | `computation` |
| The caption (section 3, "Captions are not optional") | `caption`, written last |

### The math review panel

The meta-process puts every candidate to at least three blind reviewer
agents, five for a figure on the paper's main line. For a math figure the
perspectives are:

- **Mathematical correctness.** Recompute independently from `spec.sources`:
  coordinates, crossing signs, orientations, invariants, every label. A
  witness residual above tolerance fails.
- **Mathematical visualization.** Sections 1 and 3 of this skill: one point,
  data-ink within reason, the classical limit as a grey ghost, small
  multiples on one scale, direct labels, 3D only for a 3D object.
- **Graphic design.** Hierarchy, alignment, one accent, the folio's type.
- **Cold reader.** Sees only the picture and the caption and states the
  point; a mismatch with `need.point` fails.

## 6. Review checklist

- [ ] The figure meets at least one placement criterion, and the proposal says which.
- [ ] No machine float in the generator; every algebraic value is exact.
- [ ] The generator asserts its identities and records residuals in the witness.
- [ ] Illustrative parameter values are simple exact numbers, are not an empirical pin, and the caption says they are illustrative.
- [ ] Any interpretive reading is drawn beside the exact object and labelled as a construction.
- [ ] Panels that are compared share one scale; the classical limit is drawn as a grey reference.
- [ ] Labels are direct; one accent colour; meaning survives greyscale.
- [ ] 3D is used only for a 3D object, with hidden lines dashed and a flat reference.
- [ ] The rendered figure was inspected at print width.
- [ ] The caption is complete without the surrounding prose.
- [ ] The figure node carries `need` and `spec` apart from the caption, and a blind panel of at least three reviewers (one a cold reader) recorded its entries in the QA sidecar.

## Worked example

The QOU folio's q-deformed triangle (2026-11-29). The word V = σ₀σ₁⁻¹ in the
Hecke algebra H₃ satisfies V³ = 1 + h²V − h²V² with h = q − q⁻¹, so its powers
have exact coefficients in the plane A + B + C = 1 and lie on an ellipse,
turning by θ with 2 cos θ = −(1 + h²). Figure 1 draws that orbit as small
multiples at q = 1, 6/5, 4/3, 3/2 with the q = 1 triangle as the ghost.
Figures 2 and 3 add a reading, labelled as a construction: taking θ as a turning
angle gives a regular hyperbolic triangle of area 3θ − 2π, and the regular
hyperbolic tetrahedron with those faces, drawn in the Poincaré ball with a flat
reference and a geodesic grid. Every radius and cosine is a rational function of
h², computed exactly. The generator and witness are kept with the QOU project.

## Sources

Read for this skill on 2026-11-29; cited and paraphrased, never copied. Nothing
from them is stored in this repository except Tufte CSS (MIT, vendored with its
licence). Wilke's text is CC BY-NC-ND, so it is not adapted here, only cited by
chapter.

| Source | Licence | What was read | What it contributed |
|---|---|---|---|
| Edward R. Tufte, *The Visual Display of Quantitative Information*, 2nd ed., Graphics Press, 2001 | All rights reserved | Not read here; cited through the works below | Data-ink, chartjunk, small multiples, graphical integrity |
| Claus O. Wilke, *Fundamentals of Data Visualization*, O'Reilly, 2019; clauswilke.com/dataviz, source github.com/clauswilke/dataviz | CC BY-NC-ND 4.0 | Chapters "The principle of proportional ink", "Multi-panel figures", "Redundant coding", "Don't go 3D", "Balance the data and the context", "Titles, captions, and tables", "Your axis labels are too small", "Color pitfalls", "Image file formats", "Telling a story and making a point" | "Within reason" qualification of data-ink; caption-first title; small multiples against compound figures; direct labelling; when 3D is appropriate and that rotation helps; building towards complex figures |
| Nicolas P. Rougier, Michael Droettboom and Philip E. Bourne, "Ten simple rules for better figures", *PLoS Computational Biology* 10(9): e1003833, 2014, doi:10.1371/journal.pcbi.1003833 | CC BY 4.0 | The ten rules | Audience, message, medium, captions, defaults, colour, integrity, chartjunk, message over beauty, the right tool |
| Nicolas P. Rougier, *Scientific Visualization: Python + Matplotlib*, 2021; hal-03427242, github.com/rougier/scientific-visualization-book | Text CC BY-NC-SA 4.0, code MIT | README and table of contents | Where the Matplotlib mechanics live (coordinates, typography, layout, 3D); a pointer, not a source of rules here |
| Kieran Healy, *Data Visualization: A Practical Introduction*, Princeton University Press, 2018; socviz.co | Free online edition | Not fetched in this session (the site was unreachable); cited for chapter 1, "Look at data" | Tufte's rules set beside Cleveland's perception results |
| Hadley Wickham, Danielle Navarro and Thomas Lin Pedersen, *ggplot2: Elegant Graphics for Data Analysis*, 3rd ed.; ggplot2-book.org | Free online edition | Not fetched in this session | Grammar of graphics; facetting as the mechanism for small multiples |
| Dave Liepmann, Tufte CSS; github.com/edwardtufte/tufte-css | MIT | `index.html` (the documentation page) and `tufte.css`, commit b5d7b7b | Figures kept with their text; full-width and margin figures; margin notes. Vendored as the HTML house style |

Implementation aids named in §4: the ET Book font (MIT, github.com/edwardtufte/et-book),
Tufte-LaTeX (Apache 2.0, tufte-latex.github.io), Quarto margin figures, and
Matplotlib range frames.
