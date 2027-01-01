import { toolFactory } from "@litlfred/cat-harness-tools/schemas/tools/tool-folders.js";
import { defineTool } from "@litlfred/cat-harness-tools/schemas/tools/tool.js";

export default toolFactory((t) =>
  defineTool({
    id: "classification-scheme",
    title: "Classification schedule to concept scheme",
    description:
      "Read a printed Library of Congress Classification schedule PDF into a `folio-classification-scheme/v1` concept scheme: every class number, heading, note and see-reference, with its parent and a span computed from the tree. The hierarchy is read from word positions (`pdftotext -bbox`), so a level is a measured indent rather than a guess from character columns. Method: skill `classification-scheme-ingestion`.",
    install: { cli: "poppler-utils (pdftotext), from the system package manager" },
    invoke: { shell: "python3 -I folio-assistant-core/scripts/lcc-schedule-structure.py" },
    io: {
      inputs: [
        { name: "pdf", schema: t("RepoPath"), required: true, arg: { positional: 0 }, description: "The schedule PDF, as captured into the library." },
        { name: "subclass", schema: t("NodeId"), required: true, repeated: true, arg: { flag: "--subclass" }, description: "A subclass to read (`QA`); repeat the flag for each (`--subclass QA --subclass QB --subclass QC`)." },
        { name: "id", schema: t("Slug"), required: true, arg: { flag: "--id" }, description: "The scheme's id (`lcc-class-q`)." },
        { name: "edition", schema: t("Slug"), required: true, arg: { flag: "--edition" }, description: "The schedule's edition (`2024`)." },
        { name: "href", schema: t("Url"), required: true, arg: { flag: "--href" }, description: "The URL the PDF was captured from." },
        { name: "out", schema: t("RepoPath"), required: true, arg: { flag: "-o" }, description: "Where to write the scheme: `linked-data/<authority>/<scheme>/classification-scheme.json`." },
      ],
      outputs: [
        { name: "scheme", schema: t("RepoPath"), description: "A `folio-classification-scheme/v1` JSON file (schema `folio-assistant-core/schemas/classification-scheme.ts`), with `stats.coverage` = the share of the schedule's words the parser placed." },
      ],
    },
    satisfies: ["classification-scheme-ingestion"],
    requires: { runtime: ["python3", "pdftotext"], network: false },
    selection: {
      when:
        "A folio needs to file things by a published classification (Lean modules by LCC Subclass QA, a library by LCC or NLM) and the schedule is held as a PDF; run it after the ordinary L1 ingest of that PDF.",
      limits:
        "Tuned to LCC schedule layout (class numbers left, one level = 8.35 pt, \"-- Continued\" running heads). Another scheme's layout needs its own step width and may need its own parser. Never trust its output without Tool `classification-scheme-check`.",
      cost: "Reads one PDF; seconds for a 700-page schedule; no network.",
    },
  }),
);
