/**
 * The audit and QA tools of the paper adapter: they register, and every pipeline
 * script they run is found once the adapter has contributed its directory.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { GitHelper } from "@litlfred/cat-harness-tools/src/core/git.js";
import { resolvePipelineScript } from "../../../folio-assistant-core/adapters/document/tools/_pipeline.js";
import { PaperContentAdapter } from "../../adapters/paper/index.js";
import { AUDITS } from "../../adapters/paper/tools/audit.js";

/** Every tool the paper adapter registers, with its description. */
function registered(): Map<string, string> {
  const tools = new Map<string, string>();
  const server = { tool: (name: string, desc: string) => void tools.set(name, desc) };
  class Probe extends PaperContentAdapter {
    register(): void {
      this.registerContentTools(server as unknown as McpServer);
    }
  }
  const root = mkdtempSync(join(tmpdir(), "paper-audit-tools-"));
  new Probe(root, {} as unknown as GitHelper, join(root, ".folio-feedback")).register();
  return tools;
}

describe("the paper adapter's audit and QA tools", () => {
  const tools = registered();

  test("registersPaperAudits", () => {
    for (const name of [
      "lean_compile_audit", "proof_narrative_equiv", "latex_overfull",
      "tex_validate", "tex_source_audit", "wall_violations",
      "conjectural_propagation", "trivial_skeleton_audit",
      "dangling_remarks", "conditional_class_audit", "wiring_audit",
    ]) {
      expect(tools.get(name)?.toLowerCase()).toContain("read-only");
    }
    expect(tools.has("proof_status")).toBe(true);
    expect(tools.has("latex_preflight")).toBe(true);
  });

  test("scriptsResolve", () => {
    const scripts = [
      ...AUDITS.map((a) => a.script),
      "lean-compile-audit", "proof-narrative-lean-equiv-sweep",
      "proof-axis-dashboard", "latex-preflight",
      // Run by a document adapter tool, kept in this layer.
      "export-json",
    ];
    expect(scripts.filter((s) => resolvePipelineScript(s) === undefined)).toEqual([]);
  });

  test("writersGetATemporaryPath", () => {
    // These scripts write their findings to a tracked file unless told where to.
    const writers = AUDITS.filter((a) => {
      const source = readFileSync(resolvePipelineScript(a.script)!, "utf8");
      return /\bwriteFile(Sync)?\(/.test(source) && a.script !== "validate-tex";
    });
    expect(writers.length).toBeGreaterThan(0);
    expect(writers.filter((a) => a.out === undefined).map((a) => a.tool)).toEqual([]);
  });
});
