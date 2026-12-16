import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "lean-axioms",
    title: "Record the axioms each paged Lean declaration depends on",
    description:
      "Writes one `.lean` file that imports the modules of a published Lean KG's paged declarations (`data/d/*.jsonld`) and runs `#print axioms` for each, runs it with `lake env lean` under the package's Lake root, and writes Lean's answers as `folio-lean-axioms/v1`, the file `lean-kg-publish --axioms` records into each declaration node (and the ∀ panel shows). A declaration Lean cannot find is left out, so its node keeps saying \"not recorded\" rather than \"none\".",
    install: { none: true },
    invoke: { shell: "bun run folio-assistant-sci/adapters/paper/lean/lean-axioms.ts" },
    io: {
      inputs: [
        { name: "lakeRoot", schema: t("RepoPath"), required: true, arg: { flag: "--lake-root" }, description: "The Lake package root, built (`lean-cache-restore`)." },
        { name: "kg", schema: t("RepoPath"), required: true, arg: { flag: "--kg" }, description: "A published Lean KG viewer directory, or its `data/`." },
        { name: "out", schema: t("RepoPath"), required: true, arg: { flag: "--out" }, description: "Where to write `axioms.json`." },
        { name: "ref", schema: t("Branch"), required: false, arg: { flag: "--ref" }, description: "The commit the answers were computed at." },
        { name: "dryRun", schema: t("Flag"), required: false, arg: { flag: "--dry-run" }, description: "Print the first batch's `.lean` source and the command; run nothing." },
      ],
      outputs: [{ name: "axioms", schema: t("RepoPath"), description: "`folio-lean-axioms/v1`: `{ axioms: { <decl>: [<axiom>, …] } }`." }],
    },
    satisfies: ["lean-html-docs"],
    requires: { runtime: ["bun", "lake"], network: false },
    selection: {
      when: "After a Lean KG is published with declaration nodes, on a checkout whose Lake package is built, to fill the nodes' Axioms row.",
      limits: "Needs the package built; it starts no build and refuses when `lake` is not on PATH. One `lake env lean` per batch of 200 declarations.",
      cost: "One Lean process per batch, each importing the batch's modules from the built cache: roughly the time to load those `.olean`s, plus milliseconds per declaration. Not yet measured on qou.",
    },
  }),
);
