import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "classification-scheme-check",
    title: "Classification scheme QA against its source",
    description:
      "Check a `folio-classification-scheme/v1` file against the PDF it was read from: structure, coverage, a word-for-word round trip (every word of the schedule rendered back, leaving only page headers, page numbers and running heads), shelf order, recomputed spans, disjoint sibling ranges (a misfiled concept), duplicate sibling headings (a heading split at a page break), note references, and concordance with the published outline. Exits non-zero when any check fails. Method: skill `classification-scheme-ingestion` §4.",
    install: { cli: "poppler-utils (pdftotext), from the system package manager" },
    invoke: { shell: "python3 -I folio-assistant-core/scripts/check-classification-scheme.py" },
    io: {
      inputs: [
        { name: "scheme", schema: t("RepoPath"), required: true, arg: { positional: 0 }, description: "The scheme to check." },
        { name: "pdf", schema: t("RepoPath"), required: true, arg: { flag: "--pdf" }, description: "The schedule PDF the scheme was read from." },
        { name: "outline", schema: t("RepoPath"), required: false, arg: { flag: "--outline" }, description: "The published outline PDF, if there is one. A heading it names that the scheme lacks fails; a span that differs is reported as edition drift." },
        { name: "json", schema: t("RepoPath"), required: false, arg: { flag: "--json" }, description: "Where to write the report: `linked-data/<authority>/<scheme>/classification-qa.json`." },
      ],
      outputs: [
        { name: "report", schema: t("RepoPath"), description: "A JSON report with one entry per check (`ok` and its failing items with page numbers); a summary goes to stdout." },
      ],
    },
    satisfies: ["classification-scheme-ingestion"],
    requires: { runtime: ["python3", "pdftotext"], network: false },
    selection: {
      when:
        "After Tool `classification-scheme` writes or rewrites a scheme, and before anything files by it or cites a path from it.",
      limits:
        "The round trip compares words, not order within a line, and allows the printed variants recorded in `stats.runningHeadVariants`. The outline check reads LCC outline layout.",
      cost: "Re-reads the PDF; seconds; no network.",
    },
  }),
);
