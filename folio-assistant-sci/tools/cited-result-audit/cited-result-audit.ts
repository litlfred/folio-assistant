import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

// The escalation ladder for cited results (skill `cited-result-escalation`,
// issue #239): every external result a paper folio cites, resolved to its
// library claim node, with the rung it has reached and the next action.
export default toolFactory((t) =>
  defineTool({
    id: "cited-result-audit",
    title: "Cited-result escalation audit",
    description:
      "List every external result a paper folio cites (Lean `-- Ref: [key] Theorem 3.2`, `\\cite[Thm. 3.2]{key}`, claim ids), resolve each to its library claim node, and report its rung: not-held, paper-only, not-extracted, extracted, stated (a named hypothesis linked by `Cited result: <claim id>`), partial (a theorem that proves only part of it, marked `(part; missing: …)`), proved, or defect (a sorry or an axiom carries it). A result whose own proof the source gives elsewhere lists the external markers it builds on. Report-only: it exits 0.",
    install: { none: true },
    invoke: { shell: "python3 folio-assistant-sci/scripts/cited-result-audit.py" },
    io: {
      inputs: [
        { name: "root", schema: t("RepoPath"), required: false, arg: { flag: "--root" }, description: "The folio repository root (default: the working directory)." },
        { name: "json", schema: t("Flag"), required: false, arg: { flag: "--json" }, description: "Print the full report as JSON (`cited-result-audit/v1`)." },
        { name: "queue", schema: t("RepoPath"), required: false, arg: { flag: "--queue" }, description: "Write one action per cited result that is not yet proved." },
      ],
      outputs: [
        { name: "report", schema: t("Text"), description: "Counts by rung, then the cited results with the most citing sites first, each with its next action. A citation it cannot resolve is reported as unknown-reference or not-held, never dropped." },
      ],
    },
    satisfies: ["cited-result-escalation"],
    requires: { runtime: ["python3"], network: false },
  }),
);
