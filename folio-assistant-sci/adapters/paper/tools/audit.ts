/**
 * Read-only audits that only a paper folio can use: each reads a `.tex` file, a
 * `.lean` file or a theorem-like block kind. On a document folio they would
 * answer nothing and look like a clean report, so the document adapter does not
 * offer them; its own audits are in
 * `folio-assistant-core/adapters/document/tools/audit.ts`.
 *
 * Each tool runs one pipeline script and returns its findings.
 *
 * @module folio-assistant-sci/adapters/paper/tools/audit
 */

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { safeSegment } from "@litlfred/cat-harness-tools/src/core/safe-path.js";
import { runPipeline, asToolText, autoPaper, refuseTool } from "../../../../folio-assistant-core/adapters/document/tools/_pipeline.js";

/**
 * Uniform read-only audits, some with `--json`. `paper` says how the script takes
 * the paper to audit: after a `--paper` flag, or as its first argument; an entry
 * without it takes no paper. `out` marks a script that writes its findings to a
 * file, and says how it takes the path; the tool points it at a temporary one,
 * because these tools are read-only.
 */
export const AUDITS: {
  tool: string;
  script: string;
  json?: boolean;
  paper?: "flag" | "positional";
  out?: "flag" | "positional";
  desc: string;
}[] = [
  { tool: "latex_overfull", script: "latex-overfull-report", json: true,
    desc: "Report overfull \\hbox (table/math/identifier spills) in the rendered LaTeX. Read-only." },
  { tool: "tex_source_audit", script: "audit-tex-source", out: "flag",
    desc: "Audit the rendered .tex source for known issues (seams, spacing, etc.). Read-only." },
  { tool: "dangling_remarks", script: "find-dangling-remarks", paper: "positional",
    desc: "Find remark blocks not attached to a definition/result (dangling). Read-only." },
  { tool: "conditional_class_audit", script: "conditional-class-banner-audit", paper: "flag", out: "positional",
    desc: "Check conditional-class banner discipline on theorem-like blocks. Read-only." },
  { tool: "wall_violations", script: "wall-violations-sweep", paper: "flag", out: "positional",
    desc: "Sweep for base-ring / domain-boundary ('wall') violations in Lean/content. Read-only." },
  { tool: "conjectural_propagation", script: "conjectural-propagation-audit", paper: "flag", out: "positional",
    desc: "Audit propagation of conjectural status through dependent results. Read-only." },
  { tool: "trivial_skeleton_audit", script: "trivial-skeleton-audit", out: "flag",
    desc: "Flag trivial/placeholder proof skeletons. Read-only (prints to stdout)." },
  { tool: "wiring_audit", script: "audit-wiring", paper: "flag", out: "flag",
    desc: "Audit script/hook wiring (no dangling references). Read-only." },
  { tool: "tex_validate", script: "validate-tex", json: true, paper: "flag",
    desc: "Structural validation of rendered .tex (no compile). Read-only." },
];

const PAPER_SCHEMA = {
  paper: z.string().optional().describe("Paper name (auto-detected if only one)"),
};

/** How a script takes one value: after a flag, or bare. */
const pass = (how: "flag" | "positional", flag: string, value: string) =>
  how === "flag" ? [flag, value] : [value];

function runAudit(a: (typeof AUDITS)[number], paper?: string) {
  const args = a.paper && paper !== undefined ? pass(a.paper, "--paper", paper) : [];
  if (a.json) args.push("--json");
  const dir = a.out ? mkdtempSync(join(tmpdir(), "paper-audit-")) : undefined;
  if (a.out && dir) args.push(...pass(a.out, "--out", join(dir, `${a.script}.json`)));
  try {
    return asToolText(a.tool, runPipeline(a.script, args));
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
}

function registerUniform(server: McpServer): void {
  for (const a of AUDITS) {
    if (a.paper === undefined) {
      server.tool(a.tool, a.desc, {}, async () => runAudit(a));
      continue;
    }
    server.tool(a.tool, a.desc, PAPER_SCHEMA, async ({ paper }) => {
      if (paper !== undefined && safeSegment(paper) === undefined) {
        return refuseTool(a.tool, `invalid paper segment '${paper}'`);
      }
      return runAudit(a, autoPaper(paper));
    });
  }
}

/** The audits that read `.tex`, `.lean`, or a math block kind. */
export function registerPaperAuditTools(server: McpServer): void {
  registerUniform(server);

  // lean_compile_audit has read-only modes.
  server.tool(
    "lean_compile_audit",
    "Lean compile / witness status audit. mode=list (current status, read-only) " +
      "or mode=stale (witnesses stale vs source hash, read-only).",
    {
      mode: z.enum(["list", "stale"]).default("list").describe("list | stale (both read-only)"),
    },
    async ({ mode }) => asToolText("lean_compile_audit", runPipeline("lean-compile-audit", [`--${mode}`])),
  );

  // proof ↔ narrative equivalence sweep (read-only via --dry-run --json).
  server.tool(
    "proof_narrative_equiv",
    "Audit that each block's narrative proof matches its Lean counterpart, over a paper or " +
      "one of its chapters (read-only: runs as a dry-run, JSON findings).",
    {
      ...PAPER_SCHEMA,
      chapter: z.string().optional().describe("Chapter directory (default: the whole paper)"),
    },
    async ({ paper, chapter }) => {
      for (const segment of [paper, chapter]) {
        if (segment !== undefined && safeSegment(segment) === undefined) {
          return refuseTool("proof_narrative_equiv", `invalid path segment '${segment}'`);
        }
      }
      const name = autoPaper(paper);
      if (name === undefined) return refuseTool("proof_narrative_equiv", "name the paper: this folio does not hold exactly one");
      const root = chapter === undefined ? name : `${name}/${chapter}`;
      return asToolText("proof_narrative_equiv", runPipeline("proof-narrative-lean-equiv-sweep", [root, "--dry-run", "--json"]));
    },
  );
}
