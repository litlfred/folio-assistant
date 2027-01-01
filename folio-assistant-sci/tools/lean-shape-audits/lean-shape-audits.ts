import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

// Text audits for Lean declarations that compile, carry no `sorry`, and still
// say little. They only list candidates (skill `lean-proof-vacuity-audit`).
export default toolFactory((t) =>
  defineTool({
    id: "lean-shape-audits",
    title: "Lean shape audits",
    description:
      "List candidate Lean declarations that look proved and say little: a constant definition under an axiom, a decoy hypothesis in a class or structure, a theorem that states `t = t`, and a tactic proof that only projects its own instance arguments. Report-only: it exits 0 whatever it finds, and 2 when it read no Lean file.",
    install: { none: true },
    invoke: { shell: "python3 folio-assistant-sci/scripts/lean-shape-audits.py" },
    io: {
      inputs: [
        { name: "root", schema: t("RepoPath"), required: false, arg: { flag: "--root" }, description: "The directory to search for Lean files (default: the working directory)." },
        { name: "audit", schema: t("Slug"), required: false, arg: { flag: "--audit" }, description: "Run one audit only: constant-def, decoy-hypothesis, tautology or tactic-projection." },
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
