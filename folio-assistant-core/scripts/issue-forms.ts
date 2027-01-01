/**
 * The GitHub issue forms of every structured-submission kind that has one,
 * generated from the kind (`schemas/submission-kinds.ts`) into
 * `templates/issue-forms/<kind>.yml`. A folio copies a form into its
 * `.github/ISSUE_TEMPLATE/`; a person who starts on GitHub then fills the same
 * fields a page fills, and the submitted form is read back into the same
 * record (`parseSubmission`).
 *
 * It also writes the IO contracts of the two skills that carry submissions,
 * as JSON Schema from the same Zod schemas: `schemas/skills/structured-submission/`
 * (any kind's record in, the record read back out) and `schemas/skills/bib-review/`
 * (a `bib-review` record in, its log entry out).
 *
 * `--write` regenerates them; with no flag (or `--check`) it fails when one
 * is stale, so a kind and its form or contract cannot drift apart.
 * `--install <folio root>` copies the forms into a folio's `.github/ISSUE_TEMPLATE/`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { BibReviewEntrySchema } from "../schemas/bib-review.ts";
import { issueFormYaml, submissionJsonSchema } from "../schemas/structured-submission.ts";
import { SUBMISSION_KINDS, bibReviewKind, blockSuggestionKind, panelKinds } from "../schemas/submission-kinds.ts";

const LAYER = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const FORMS_DIR = join(LAYER, "templates", "issue-forms");

/** Every kind's form: file name → YAML. */
export function issueForms(): Map<string, string> {
  const out = new Map<string, string>();
  for (const k of Object.values(SUBMISSION_KINDS)) if (k.form) out.set(`${k.name}.yml`, issueFormYaml(k));
  return out;
}

const json = (o: unknown) => `${JSON.stringify(o, null, 2)}\n`;
const DRAFT = "http://json-schema.org/draft-07/schema#";

const STAGING_LINKS_PROP = {
  $ref: "#/definitions/stagingLinks",
  description:
    "The staging preview of the work this output asks a person to look at: one deep link per changed page, with the same page on main. Required whenever a preview exists; when it does not, say so in `missing`. Rule: cat-harness sdlc/skills/sdlc-core/staging-review.md §\"The deep-link rule\".",
} as const;

const STAGING_LINKS_DEF = {
  title: "Staging links",
  description:
    "The staging preview of the work a request for feedback is about: one deep link per changed page (the page and the anchor where the change sits) with the same page on main as `before`. Mirrors StagingComparison in schemas/sdlc/staging.ts. The rule is skills/authoring/content-lifecycle/feedback-deep-links.md. Copied inline as `definitions.stagingLinks` into every skill contract that carries it; schemas/staging.test.ts fails when a copy drifts.",
  type: "object",
  required: ["branch", "slug", "branchUrl", "mainBaseUrl", "stagingBaseUrl", "pages"],
  properties: {
    branch: { type: "string", description: "Feature branch name." },
    slug: { type: "string", description: "Branch slug used in the staging URL path." },
    branchUrl: { type: "string", format: "uri" },
    pr: { type: "integer", minimum: 1 },
    mainBaseUrl: { type: "string", format: "uri" },
    stagingBaseUrl: { type: "string", format: "uri" },
    pages: {
      type: "array",
      description: "One entry per changed page, deep-linked; from the change's rendered-impact list, never chosen by judgement.",
      items: {
        type: "object",
        required: ["title"],
        properties: {
          title: { type: "string" },
          before: { type: "string", format: "uri", description: "Same page on main; absent for a new page." },
          after: {
            type: "string",
            format: "uri",
            description: "The page on the staging preview, with the anchor where the change sits; absent for a deleted page.",
          },
          summary: { type: "string", description: "What to look at on this page." },
        },
      },
    },
    missing: {
      type: "array",
      items: { type: "string" },
      description:
        "What could not be linked, said rather than hidden: no preview yet (and when it will exist), no page list computed, or a changed page the publish ref does not hold.",
    },
  },
  $comment: "Copy of cat-harness schemas/staging-comparison.schema.json; cat-harness schemas/staging.test.ts fails when a copy drifts.",
} as const;

/** The skills' IO contracts: layer-relative path → JSON. */
export function ioContracts(): Map<string, string> {
  const kinds = Object.values(SUBMISSION_KINDS);
  const out = new Map<string, string>();
  out.set("schemas/skills/structured-submission/input.schema.json", json({
    $schema: DRAFT,
    title: "Structured submission input",
    description: "One record of a declared kind, to be carried to the process the kind is bound to. `record` must meet the kind's own contract, given under `definitions`.",
    type: "object",
    required: ["kind", "record"],
    properties: {
      kind: { type: "string", enum: kinds.map((k) => k.name), description: "The submission kind (schemas/submission-kinds.ts)." },
      record: { description: "The record, as the kind's contract defines it." },
      repo: { type: "string", pattern: "^[\\w.-]+/[\\w.-]+$", description: "owner/name: where the transport files it." },
      url: { type: "string", description: "The page the record is about, for the reader of the issue." },
    },
    definitions: Object.fromEntries(kinds.map((k) => [k.name, submissionJsonSchema(k)])),
  }));
  out.set("schemas/skills/structured-submission/output.schema.json", json({
    $schema: DRAFT,
    title: "Structured submission output",
    description: "What the transport gives back: the plan a page or an agent follows to file it, or the record read back off an issue with who filed it.",
    properties: { stagingLinks: STAGING_LINKS_PROP },
    oneOf: [
      { type: "object", required: ["mode", "url", "title", "body"], properties: { mode: { enum: ["url", "paste"] }, url: { type: "string" }, title: { type: "string" }, body: { type: "string" } } },
      { type: "object", required: ["kind", "record", "issue"], properties: { kind: { type: "string" }, from: { enum: ["record", "form"] }, record: {}, issue: { type: "object", required: ["number", "login", "association", "at"], properties: { number: { type: "integer" }, login: { type: "string" }, association: { type: "string" }, at: { type: "string" } } } } },
    ],
    definitions: { stagingLinks: STAGING_LINKS_DEF },
  }));
  // Each panel kind is a skill of its own (owner, 2026-12-11: "each
  // feedback type skill w/ contract, tool github issue"): its record in, and
  // the transport's plan or read-back out, the same shape as the general one.
  // The ✍ editor's suggestion is one too, though it has no panel button.
  for (const k of [...panelKinds(), blockSuggestionKind]) {
    out.set(`schemas/skills/${k.name}/input.schema.json`, json({ $schema: DRAFT, ...submissionJsonSchema(k) }));
    out.set(`schemas/skills/${k.name}/output.schema.json`, json({
      $schema: DRAFT,
      title: `${k.title}, filed`,
      description: `What the GitHub issue transport gives back for a ${k.name} record: the plan a page or an agent follows to file it, or the record read back off its issue with who filed it.`,
      properties: { stagingLinks: STAGING_LINKS_PROP },
      oneOf: [
        { type: "object", required: ["mode", "url", "title", "body"], properties: { mode: { enum: ["url", "paste"] }, url: { type: "string" }, title: { type: "string" }, body: { type: "string" } } },
        { type: "object", required: ["kind", "record", "issue"], properties: { kind: { const: k.name }, from: { enum: ["record", "form"] }, record: {}, issue: { type: "object", required: ["number", "login", "association", "at"], properties: { number: { type: "integer" }, login: { type: "string" }, association: { type: "string" }, at: { type: "string" } } } } },
      ],
      definitions: { stagingLinks: STAGING_LINKS_DEF },
    }));
  }
  out.set("schemas/skills/bib-review/input.schema.json", json({
    $schema: DRAFT,
    title: "Reference review input",
    description: "A `bib-review` record — either directly as `record`, or read from a GitHub issues `event` payload — to record in the document's `bib-review.json`.",
    type: "object",
    oneOf: [{ required: ["record"] }, { required: ["event"] }],
    properties: {
      record: { description: "The `bib-review` record (or path to a JSON file holding it), as `definitions.bib-review` defines it." },
      event: { type: "string", description: "Path to the GitHub `issues` event payload carrying a `bib-review` submission." },
      root: { type: "string", description: "The folio's root directory." },
      summary: { type: "string", description: "Where to write the markdown summary posted on the issue." },
    },
    definitions: { "bib-review": submissionJsonSchema(bibReviewKind) },
  }));
  const bibOut = z.toJSONSchema(BibReviewEntrySchema, { unrepresentable: "any" }) as Record<string, unknown>;
  const bibOutProps = (bibOut.properties as Record<string, unknown> | undefined) ?? {};
  const bibOutDefs = (bibOut.definitions as Record<string, unknown> | undefined) ?? {};
  out.set("schemas/skills/bib-review/output.schema.json", json({
    $schema: DRAFT,
    title: "Reference review, recorded",
    description: "The entry a bib-review submission becomes in the document's bib-review.json (folio-bib-review-log/v1).",
    ...bibOut,
    properties: { ...bibOutProps, stagingLinks: STAGING_LINKS_PROP },
    definitions: { ...bibOutDefs, stagingLinks: STAGING_LINKS_DEF },
  }));
  return out;
}

/** The generated files whose committed copy differs. */
export function staleForms(): string[] {
  const stale: string[] = [];
  for (const [name, yaml] of issueForms()) {
    const p = join(FORMS_DIR, name);
    if (!existsSync(p) || readFileSync(p, "utf8") !== yaml) stale.push(`templates/issue-forms/${name}`);
  }
  for (const [rel, text] of ioContracts()) {
    const p = join(LAYER, rel);
    if (!existsSync(p) || readFileSync(p, "utf8") !== text) stale.push(rel);
  }
  return stale;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes("--write")) {
    mkdirSync(FORMS_DIR, { recursive: true });
    for (const [name, yaml] of issueForms()) writeFileSync(join(FORMS_DIR, name), yaml);
    for (const [rel, text] of ioContracts()) {
      mkdirSync(dirname(join(LAYER, rel)), { recursive: true });
      writeFileSync(join(LAYER, rel), text);
    }
    console.log(`✓ wrote ${issueForms().size} issue form(s) and ${ioContracts().size} IO contract(s)`);
  } else if (args.includes("--install")) {
    const root = resolve(args[args.indexOf("--install") + 1] ?? ".");
    const to = join(root, ".github", "ISSUE_TEMPLATE");
    mkdirSync(to, { recursive: true });
    for (const name of issueForms().keys()) copyFileSync(join(FORMS_DIR, name), join(to, name));
    console.log(`✓ installed ${issueForms().size} issue form(s) in ${to}`);
  } else {
    const stale = staleForms();
    if (stale.length) {
      console.error(`✗ stale: ${stale.join(", ")} — run: bun run folio-assistant-core/scripts/issue-forms.ts --write`);
      process.exit(1);
    }
    console.log(`✓ ${issueForms().size} issue form(s) and ${ioContracts().size} IO contract(s) match their kinds`);
  }
}
