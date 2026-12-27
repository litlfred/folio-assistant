import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

// Text audits for Lean theorems that hold because of definitions made in the
// same file. They only list and grade candidates (skill `lean-proof-vacuity-audit`).
export default toolFactory((t) =>
  defineTool({
    id: "lean-local-definition-audits",
    title: "Lean local-definition audits",
    description:
      "List and grade candidate Lean theorems that hold because of the file's own definitions: a proof by unfolding, a definition with a literal zero factor, and a theorem named after outside mathematics that speaks only of its own file. Report-only: it exits 0 whatever it finds, and 2 when it read no Lean file.",
    install: { none: true },
    invoke: { shell: "python3 folio-assistant-sci/scripts/lean-local-definition-audits.py" },
    io: {
      inputs: [
        { name: "root", schema: t("RepoPath"), required: false, arg: { flag: "--root" }, description: "The directory to search for Lean files (default: the working directory)." },
        { name: "audit", schema: t("Slug"), required: false, arg: { flag: "--audit" }, description: "Run one audit only: definition-collapsed, zero-placeholder or borrowed-name." },
        { name: "weak", schema: t("Flag"), required: false, arg: { flag: "--weak" }, description: "Also list the weak candidates, which are otherwise only counted." },
        { name: "json", schema: t("Flag"), required: false, arg: { flag: "--json" }, description: "Print the findings as JSON." },
      ],
      outputs: [
        { name: "report", schema: t("Text"), description: "The number of files read, then the count of each grade and the candidates of each audit with file and line. A reader decides; none is a verdict." },
      ],
    },
    satisfies: ["lean-proof-vacuity-audit"],
    requires: { runtime: ["python3"], network: false },
  }),
);
