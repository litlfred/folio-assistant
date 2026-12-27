import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

// Text audits for Lean theorems whose proof or statement only repeats what they
// are given. They only list candidates (skill `lean-proof-vacuity-audit`).
export default toolFactory((t) =>
  defineTool({
    id: "lean-restatement-audits",
    title: "Lean restatement audits",
    description:
      "List candidate Lean theorems that restate what they are given: a proof that hands back a hypothesis or a carrier field, a hypothesis that another file of the same directory proves, and a conclusion `∃ x, x = e`. Report-only: it exits 0 whatever it finds, and 2 when it read no Lean file.",
    install: { none: true },
    invoke: { shell: "python3 folio-assistant-sci/scripts/lean-restatement-audits.py" },
    io: {
      inputs: [
        { name: "root", schema: t("RepoPath"), required: false, arg: { flag: "--root" }, description: "The directory to search for Lean files (default: the working directory)." },
        { name: "audit", schema: t("Slug"), required: false, arg: { flag: "--audit" }, description: "Run one audit only: self-assuming, sibling-hypothesis or vacuous-existential." },
        { name: "json", schema: t("Flag"), required: false, arg: { flag: "--json" }, description: "Print the findings as JSON." },
      ],
      outputs: [
        { name: "report", schema: t("Text"), description: "The number of files read, then the candidates of each audit with file and line. A reader decides; none is a verdict." },
      ],
    },
    satisfies: ["lean-proof-vacuity-audit"],
    requires: { runtime: ["python3"], network: false },
  }),
);
