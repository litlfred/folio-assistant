/**
 * QA tools that only a paper folio can use, because they read Lean or LaTeX:
 *   proof_status    — proof-formalization coverage dashboard (sorry counts, per-block status)
 *   latex_preflight — flag unknown macros / overfull boxes in the LaTeX source
 *
 * The other QA tools are in `folio-assistant-core/adapters/document/tools/qa.ts`.
 *
 * @module folio-assistant-sci/adapters/paper/tools/qa
 */

import { safeSegment } from "@litlfred/cat-harness-tools/src/core/safe-path.js";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { runPipeline, asToolText, autoPaper, refuseTool } from "../../../../folio-assistant-core/adapters/document/tools/_pipeline.js";

const paperArg = (p?: string) => (p ? `folio/${p}` : undefined);

/**
 * The QA tools that read Lean or LaTeX.
 */
export function registerPaperQaTools(server: McpServer): void {
  // ── proof_status ─────────────────────────────────────────────
  server.tool(
    "proof_status",
    "Proof-formalization coverage dashboard: per-block status, sorry counts, " +
      "and axis breakdown (read-only).",
    {
      paper: z.string().optional().describe("Paper name (auto-detected if only one)"),
    },
    async ({ paper }) => {
      if (paper !== undefined && safeSegment(paper) === undefined) {
        return refuseTool("proof_status", `invalid paper segment '${paper}'`);
      }
      const args: string[] = [];
      const pp = paperArg(autoPaper(paper));
      if (pp) args.push(pp);
      args.push("--json");
      return asToolText("proof_status", runPipeline("proof-axis-dashboard", args));
    },
  );

  // ── latex_preflight ──────────────────────────────────────────
  server.tool(
    "latex_preflight",
    "Preflight the rendered LaTeX source for unknown macros and overfull boxes " +
      "before a full build (read-only; never fails the call).",
    {},
    async () => asToolText("latex_preflight", runPipeline("latex-preflight", ["--json", "--warn"])),
  );
}
