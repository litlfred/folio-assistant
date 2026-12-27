import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "lean-kg-publish",
    title: "Publish the dynamic Lean viewer: doc-gen4 declaration data as knowledge-graph shards",
    description:
      "Ingest doc-gen4's per-module declaration data (`.lake/build/doc-data/declaration-data-<Module>.bmp`) into JSON-LD shards — one per module, with declaration nodes, `imports` edges and `formalizes` edges to the content blocks whose `lean.ref` names each declaration — and publish them under the folio's site as thin pages (one per module, one per paged declaration, each naming its JSON-LD node; `lean-kg-pages.ts`) that load modules, signature chunks, declaration nodes and the search list on demand. Each paged declaration's node (`data/d/<stem>.jsonld`) is the rendered declaration with its build status, axioms, formalized blocks and cited results: what the document site's ∀ panel loads. Signatures are chunked 500 declarations per file so a 12,804-declaration module stays usable. With `--base` it writes a STAGING overlay: only modules whose content hash differs from the published base, plus `overlay.json`; the viewer loads the rest from the base. Rails the viewer page with the same pass as `lean-render-publish`.",
    install: { none: true },
    invoke: { shell: "bun run folio-assistant-sci/adapters/paper/lean/lean-kg-publish.ts" },
    io: {
      inputs: [
        { name: "docData", schema: t("RepoPath"), required: false, arg: { flag: "--doc-data" }, description: "doc-gen4's `.lake/build/doc-data` from `lean-html-docs`. This or `--from-kg`." },
        { name: "fromKg", schema: t("RepoPath"), required: false, arg: { flag: "--from-kg" }, description: "An already-published combined KG (a viewer directory holding `data/`, e.g. the mounted Lean store, or its `data/`): cut this sub-KG out of it with no Lean build. Needs `--modules`." },
        { name: "sibling", schema: t("IdList"), required: false, arg: { flag: "--sibling" }, description: "`<package>/<Root>[,…]`: a link into module root `<Root>` goes to package `<package>`'s sub-KG, published beside this one (`../<package>/`). Repeat for several." },
        { name: "site", schema: t("RepoPath"), required: true, arg: { flag: "--site" }, description: "The folio's built site." },
        { name: "route", schema: t("Slug"), required: false, arg: { flag: "--route" }, description: "Where under the site. Default `lean`." },
        { name: "module", schema: t("PackageName"), required: false, arg: { flag: "--module" }, description: "A module root to keep (`qou` keeps `QOU`). Repeat for several." },
        { name: "contentRoot", schema: t("RepoPath"), required: false, arg: { flag: "--content-root" }, description: "Content tree whose blocks' `lean.ref` become `formalizes` edges." },
        { name: "formalDeps", schema: t("RepoPath"), required: false, arg: { flag: "--formal-deps" }, description: "The folio's formal cache (`lean-atlas-deps/v1`): each declaration lists the blocks whose Lean uses it. Default `docs/audits/lean-atlas-deps.json` beside the content root, when present." },
        { name: "repo", schema: t("RepoFullName"), required: false, arg: { flag: "--repo" }, description: "`owner/repo` for block links." },
        { name: "ref", schema: t("Branch"), required: false, arg: { flag: "--ref" }, description: "Branch or sha for block links." },
        { name: "contentPrefix", schema: t("RepoPath"), required: false, arg: { flag: "--content-prefix" }, description: "Path of the content root inside the repo, for block links." },
        { name: "declPages", schema: t("Slug"), required: false, arg: { flag: "--decl-pages" }, description: "Which declarations get a page and a node: `paper` (default: a block formalizes it or it cites a result), `all`, or `none`." },
        { name: "libraryBase", schema: t("RepoPath"), required: false, arg: { flag: "--library-base" }, description: "The library entry pages, relative to the viewer root (`../../cat-harness/library/qou/`): a cited result links to `<doc-id>/#real-<claim>` there." },
        { name: "axioms", schema: t("RepoPath"), required: false, arg: { flag: "--axioms" }, description: "A `folio-lean-axioms/v1` file from `lean-axioms`; with `--from-kg` the store's own `data/axioms.json` is used." },
        { name: "base", schema: t("Url"), required: false, arg: { flag: "--base" }, description: "Published `data/` of the base graph; enables the STAGING overlay." },
        { name: "externalBase", schema: t("Url"), required: false, arg: { flag: "--external-base" }, description: "Where links into pruned modules go. Default the community mathlib4 docs." },
        { name: "homeLabel", schema: t("InstanceId"), required: false, arg: { flag: "--home-label" }, description: "The rail's home row." },
        { name: "instance", schema: t("InstanceId"), required: false, arg: { flag: "--instance" }, description: "As rail-standalone-pages.ts --instance." },
        { name: "platform", schema: t("RepoPath"), required: false, arg: { flag: "--platform" }, description: "The index checkout holding the rail pass." },
        { name: "noRail", schema: t("Flag"), required: false, arg: { flag: "--no-rail" }, description: "Publish only; the caller rails the site." },
      ],
      outputs: [
        { name: "viewer", schema: t("RepoPath"), description: "`<site>/<route>/`: the thin pages (index.html, m/<stem>/, d/<stem>/), viewer.js/css, lean-decl.js, kg-render.js, extracted signature styles, config.json and `data/` (index.json, names.json, m/<Module>.jsonld, m/<Module>.<k>.sig.json.gz, d/<stem>.jsonld, axioms.json, overlay.json)." },
      ],
    },
    satisfies: ["lean-html-docs"],
    requires: { runtime: ["bun"], network: false },
    selection: {
      when: "Instead of `lean-render-publish` when the folio publishes its Lean as a dynamic viewer over graph shards, and for STAGING branches with `--base`. Once per Lake package, with `--route lean/<package>` and `--sibling` for the other packages' roots, for one sub-KG per package (owner, 2026-11-24); with `--from-kg` when the site build has the published render but no doc-gen4 run.",
      limits:
        "doc-gen4 still has to elaborate: the shards come from its doc-data, so `lean-html-docs` (or a restored doc-gen4 cache) runs first. Links into pruned modules go to the community docs, built from their Mathlib. Docstrings are rendered client-side with marked and MathJax from CDNs. Axioms appear only when `lean-axioms` has run on a built package; otherwise a declaration says they are not recorded.",
      cost: "Measured on qou 2026-10-11: 3,011 modules, 53,565 declarations, 651 formalizing a block; 6,005 files / 171 MB / 13 s; a no-change overlay writes 0 module files. Thin pages, measured on qou's published store 2026-11-28 with `--from-kg`: 4,480 module pages and 463 declaration pages and nodes in 3.5 s; each page is under 6 KB and loads its node from the KG.",
    },
  }),
);
