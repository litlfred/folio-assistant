import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "paper-latex-build",
    title: "Paper build to LaTeX chapters",
    description:
      "Render a paper's content objects to LaTeX chapters: load the paper manifest, resolve its chapters and blocks, render, validate the LaTeX AST, and write the chapter files. With no manifest it builds the folio's only paper, and refuses — naming them — when there are several or none.",
    install: { none: true },
    invoke: { shell: "bun run cat content:build" },
    io: {
      inputs: [
        { name: "paperManifest", schema: t("RepoPath"), required: false, arg: { positional: 0 }, description: "The paper's `<paper>.ts` manifest (or `compilations/<id>.ts` when `--composite` is set); absent, the folio's single paper." },
        { name: "outDir", schema: t("RepoPath"), required: false, arg: { flag: "--out-dir" }, description: "Where to write the chapters; absent, `chapters/` at the content root." },
        { name: "composite", schema: t("Flag"), required: false, arg: { flag: "--composite" }, description: "Assemble a multi-volume CompositePublication manifest across ordered member papers." },
        { name: "generateMain", schema: t("Flag"), required: false, arg: { flag: "--generate-main" }, description: "Also emit the top-level `main.tex` compile unit." },
        { name: "mainOut", schema: t("RepoPath"), required: false, arg: { flag: "--main-out" }, description: "Output path for `main.tex` when `--generate-main` is set." },
        { name: "renderMode", schema: t("Slug"), required: false, arg: { flag: "--render-mode" }, description: "Composite render mode: `unified-latex` (default) or `pdf-stitch`." },
      ],
      outputs: [
        { name: "chapters", schema: t("RepoPath"), description: "One `.tex` per chapter under the output directory." },
      ],
    },
    satisfies: ["content-validation"],
    requires: { runtime: ["bun"], network: false },
  }),
);
