import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

// Text audits for Lean declarations that assert more than they can, or nothing.
// They only list and grade candidates (skill `lean-proof-vacuity-audit`).
export default toolFactory((t) =>
  defineTool({
    id: "lean-assertion-audits",
    title: "Lean assertion audits",
    description:
      "List and grade candidate Lean declarations that assert too much or nothing: an axiom stated for a wider domain than its subject, a class or structure with no content, a claim that ranges over what was meant to be fixed, a field that proves its own claim, a name that promises a structure the statement lacks, and a class that nothing provides. Report-only: it exits 0 whatever it finds, and 2 when it read no Lean file.",
    install: { none: true },
    invoke: { shell: "python3 folio-assistant-sci/scripts/lean-assertion-audits.py" },
    io: {
      inputs: [
        { name: "root", schema: t("RepoPath"), required: false, arg: { flag: "--root" }, description: "The directory to search for Lean files (default: the working directory)." },
        { name: "audit", schema: t("Slug"), required: false, arg: { flag: "--audit" }, description: "Run one audit only: wide-axiom, empty-carrier, one-sided-binder, self-proved-field, structure-word or uninhabited-class." },
        { name: "proved", schema: t("Flag"), required: false, arg: { flag: "--proved" }, description: "In one-sided-binder, read proved theorems and constrained variables too." },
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
