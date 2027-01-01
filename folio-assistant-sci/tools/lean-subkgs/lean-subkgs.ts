import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "lean-subkgs",
    title: "One Lean sub-KG viewer per Lake package, derived from the folio's declarations",
    description:
      "Reads the folio's Lake packages from its root lakefile (each `[[require]]` with a local `path`) and joins them to the directories its instance declaration marks with graph typology `lean`, whose `coverage.visualiser` names the route (`en/lean/<package>/index.html`). `--check` fails, naming what to declare, when a package has no viewer; `--list` prints package, directory, route and title; otherwise it cuts each package's sub-KG out of the mounted Lean store with `lean-kg-publish --from-kg`, with `--sibling` for every other package. A package the store does not yet hold gets a placeholder page that says so and links its source (an error with `--strict`). Replaces a hand-kept package list in a folio's site step, so a paper that gains Lean gains its viewer.",
    install: { none: true },
    invoke: { shell: "bun run folio-assistant-sci/adapters/paper/lean/lean-subkgs.ts" },
    io: {
      inputs: [
        { name: "instance", schema: t("RepoPath"), required: true, arg: { flag: "--instance" }, description: "The folio's instance declaration (`<instance>.json`)." },
        { name: "lakefile", schema: t("RepoPath"), required: true, arg: { flag: "--lakefile" }, description: "The folio's root `lakefile.toml`." },
        { name: "check", schema: t("Flag"), required: false, arg: { flag: "--check" }, description: "Only check that every package has a declared viewer." },
        { name: "list", schema: t("Flag"), required: false, arg: { flag: "--list" }, description: "Print `<package>\\t<dir>\\t<route>\\t<title>` per package." },
        { name: "store", schema: t("RepoPath"), required: false, arg: { flag: "--store" }, description: "The mounted Lean store (a viewer directory holding `data/index.json`)." },
        { name: "site", schema: t("RepoPath"), required: false, arg: { flag: "--site" }, description: "Where the sub-KGs are written, each at its declared route." },
        { name: "strict", schema: t("Flag"), required: false, arg: { flag: "--strict" }, description: "A package missing from the store is an error, not a placeholder." },
      ],
      outputs: [
        { name: "subKgs", schema: t("RepoPath"), description: "`<site>/<route>/` per package: a `lean-kg-publish` viewer, or a placeholder page when the store is behind." },
      ],
    },
    satisfies: ["lean-html-docs"],
    requires: { runtime: ["bun"], network: false },
    selection: {
      when: "In a folio's site build, in place of a loop over a hand-kept package list; `--check` in a folio's QA so a new Lake package without a viewer declaration fails loud.",
      limits: "Builds no Lean: a package the store does not hold needs `lean-html-docs` and a store push before its viewer has declarations.",
      cost: "As `lean-kg-publish --from-kg`, once per package.",
    },
  }),
);
