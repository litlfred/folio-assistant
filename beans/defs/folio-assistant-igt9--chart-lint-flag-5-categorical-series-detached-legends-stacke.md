---
# folio-assistant-igt9
$schema: bean/1.0.0
title: 'Chart lint: flag >5 categorical series, detached legends, stacked areas used for comparison'
status: todo
type: feature
priority: normal
created_at: 2026-12-04T08:10:00Z
updated_at: 2026-12-04T08:10:00Z
parent: folio-assistant-mpi3
tags:
    - chunk-capacity
---

Tool. Extends core `visual-development` (data-viz perspective) and the `chunk-capacity` skill §Charts. Reads Vega-Lite / Plotly / matplotlib specs, or rendered SVG where they exist, and reports:
- more than 5 colour-coded categorical series, with a suggestion to use small multiples. The threshold is an extrapolation from Cowan and is marked as such.
- a legend where direct labels would fit (Wilke; Rahman 2026; Franconeri 2021).
- stacked areas or pies used for quantitative comparison. Cleveland & McGill 1984 rank position on a common scale first.
- small multiples with differing axis scales (Wilke).
Report-only, with an exemption marker like check:chunk-capacity.

_2026-12-04T08:10:00Z_ — Filed by thread "Miller's law for classification and UI" (https://claude.ai/code/project/chan_011bkBLBMGfXd4kzKFRJBWKu?thread=cmsg_011bkBLBMGfXd4kzKFRJBWKu7yuJZFzps1eaW3vdjyB2B9). Owner, 2026-12-04: "if process/methodologies papers find things interesting bean up to do skills/tools etc."
