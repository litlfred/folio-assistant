import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "erratum-pairs",
    title: "Every formalised erratum is a pair: the printed statement kept with a cited sorry, the correction proved",
    description:
      "Reads the erratum markers in a paper's Lean doc comments (`Erratum: <id> (as printed)`, `(corrected)`, `(refutes printed)`) and, with `--folio`, the erratum remark blocks tagged `erratum` and `lean`. Fails, naming the erratum, the rule and the declaration, when an erratum lacks its as-printed or its corrected declaration, when the as-printed one is not closed by `sorry` with `-- Ref:` and `-- Erratum:` lines, or when a corrected or refuting one uses `sorry`. The mechanical check of Process_PaperErratumFormalisation, run before the author adjudicates and again at merge.",
    install: { none: true },
    invoke: { shell: "bun run folio-assistant-sci/adapters/paper/lean/erratum-pairs.ts" },
    io: {
      inputs: [
        { name: "lean", schema: t("RepoPath"), required: true, arg: { flag: "--lean" }, description: "The paper's Lake package directory." },
        { name: "folio", schema: t("RepoPath"), required: false, arg: { flag: "--folio" }, description: "The paper's content directory, whose erratum remarks tagged `lean` must each have a pair." },
        { name: "json", schema: t("Flag"), required: false, arg: { flag: "--json" }, description: "Print the declarations found and the findings as JSON." },
      ],
      outputs: [
        { name: "report", schema: t("Text"), description: "One line per finding (erratum, rule, file:line declaration, how to clear it), or one summary line; exit 1 on any finding." },
      ],
    },
    satisfies: ["paper-importer"],
    requires: { runtime: ["bun"], network: false },
    selection: {
      when: "After a paper's errata are formalised, before the author rules on them, and in the folio's merge QA.",
      limits: "Reads text: that a corrected declaration is free of sorryAx transitively is `#print axioms`, run by lean-verify on the names it reports.",
      cost: "Milliseconds; no Lean is built.",
    },
  }),
);
