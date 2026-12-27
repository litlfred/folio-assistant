/**
 * Path-containment tests for the paper adapter's LaTeX render and QA tools (bean `folio-core-ho43`):
 * a `../` paper or target, a `../` package name and the file and shell TeX primitives are refused.
 */
import { describe, expect, test } from "bun:test";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerPaperBuildTools } from "../../adapters/paper/tools/build.js";
import { registerPaperQaTools } from "../../adapters/paper/tools/qa.js";
import { registerLatexRenderTools } from "../../adapters/paper/tools/render.js";

type ToolResult = {
  content: Array<{ type: string; text: string }>;
  isError?: boolean;
};

type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

function collectHandlers(...registrars: Array<(s: McpServer) => void>): Record<string, ToolHandler> {
  const reg: Record<string, ToolHandler> = {};
  const stub = {
    tool(name: string, _desc: string, _schema: unknown, handler: ToolHandler) {
      reg[name] = handler;
    },
  };
  for (const r of registrars) {
    r(stub as unknown as McpServer);
  }
  return reg;
}

function expectRefused(res: ToolResult): void {
  expect(res.isError).toBe(true);
  expect(res.content[0]?.text).toMatch(/Refused/i);
}

describe("Paper render tools path containment (bean folio-core-ho43)", () => {
  const handlers = collectHandlers(registerPaperBuildTools, registerLatexRenderTools, registerPaperQaTools);

  test("proofStatusRefuses", async () => {
    expectRefused(await handlers["proof_status"]({ paper: "../escaped" }));
  });

  test("contentBuildRefuses", async () => {
    expectRefused(await handlers["content_build"]({ output_dir: "../../escaped-chapters" }));
    expectRefused(await handlers["content_build"]({ paper: "../escaped" }));
    expectRefused(await handlers["content_build"]({ paper: "no-such-paper" }));
  });

  test("paperRenderRefuses", async () => {
    const pdfRes = await handlers["paper_render_pdf"]({
      scope: "chapter",
      target: "../escaped",
      engine: "pdflatex",
      clean: false,
      print_mode: "compact",
      upload_drive: false,
    });
    expectRefused(pdfRes);

    const htmlRes = await handlers["paper_render_html"]({
      scope: "chapter",
      target: "../escaped",
      math_renderer: "katex",
    });
    expectRefused(htmlRes);
  });

  test("formulaRenderRefuses", async () => {
    const pkgRes = await handlers["formula_render"]({
      latex: "x^2",
      display_math: true,
      packages: ["../evil"],
      dpi: 300,
    });
    expectRefused(pkgRes);

    const inputRes = await handlers["formula_render"]({
      latex: "\\input{/etc/passwd}",
      display_math: true,
      packages: ["amsmath"],
      dpi: 300,
    });
    expectRefused(inputRes);

    const write18Res = await handlers["formula_render"]({
      latex: "\\immediate\\write18{id}",
      display_math: true,
      packages: ["amsmath"],
      dpi: 300,
    });
    expectRefused(write18Res);
  });
});
