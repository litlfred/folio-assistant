/**
 * Tests for multi-volume {@link CompositePublication} LaTeX preamble styling,
 * `paper-latex-build` Tool flags, and `content_build` MCP path containment.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerPaperBuildTools } from "../../adapters/paper/tools/build.js";
import { tools } from "../../tools/index.js";

type ToolResult = {
  content: Array<{ type: string; text: string }>;
  isError?: boolean;
};

type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function collectBuildHandlers(): Record<string, ToolHandler> {
  const reg: Record<string, ToolHandler> = {};
  const stub = {
    tool(name: string, _desc: string, _schema: unknown, handler: ToolHandler) {
      reg[name] = handler;
    },
  };
  registerPaperBuildTools(stub as unknown as McpServer);
  return reg;
}

describe("Composite publication LaTeX support in folio-assistant-sci", () => {
  test("declaresCompositeInputsOnPaperLatexBuildTool", () => {
    const allTools = tools("https://litlfred.github.io/folio-assistant-sci");
    const buildTool = allTools.find((t) => t.id === "paper-latex-build");
    expect(buildTool).toBeDefined();
    const flags = (buildTool?.io?.inputs ?? []).map((i) =>
      i.arg && "flag" in i.arg ? i.arg.flag : undefined,
    );
    expect(flags).toContain("--composite");
    expect(flags).toContain("--generate-main");
    expect(flags).toContain("--main-out");
    expect(flags).toContain("--render-mode");
  });

  test("refusesEscapedMainOutAndMissingCompositeManifest", async () => {
    const handlers = collectBuildHandlers();
    const escapedMain = await handlers["content_build"]({
      generate_main: true,
      main_out: "../../escaped-main.tex",
    });
    expect(escapedMain.isError).toBe(true);
    expect(escapedMain.content[0]?.text).toMatch(/Refused/i);

    const escapedComp = await handlers["content_build"]({
      composite: true,
      paper: "../escaped",
    });
    expect(escapedComp.isError).toBe(true);
    expect(escapedComp.content[0]?.text).toMatch(/Refused/i);

    const missingComp = await handlers["content_build"]({
      composite: true,
      paper: "nonexistent-compilation",
    });
    expect(missingComp.isError).toBe(true);
    expect(missingComp.content[0]?.text).toMatch(/Refused/i);
  });

  test("stylesPartHeadingsAndVolumePartTocBookmarksInPreamble", () => {
    const preamble = readFileSync(
      join(import.meta.dir, "..", "..", "adapters", "paper", "latex", "paper-preamble.tex"),
      "utf-8",
    );
    expect(preamble).toContain("\\titleformat{\\part}[display]");
    expect(preamble).toContain("\\newcommand{\\volumepart}[2]{%");
    expect(preamble).toContain("\\addcontentsline{toc}{part}{#1: #2}");
    expect(preamble).toContain("\\addcontentsline{toc}{part}{#2}");
  });
});
