/**
 * The build step that emits LaTeX:
 *   content_build — Build content objects → LaTeX chapters
 *
 * A document folio's build is `document_render_md`: Markdown assembly, with no
 * `.tex` anywhere. This tool on one would offer chapter files that nothing in
 * that folio can compile, so only the paper adapter registers it.
 *
 * @module folio-assistant-sci/adapters/paper/tools/build
 */

import { safeSegment, writableWithin } from "@litlfred/cat-harness-tools/src/core/safe-path.js";
import { spawnSync } from "child_process";
import { existsSync } from "fs";
import { join, resolve } from "path";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { get } from "../../../../folio-assistant-core/adapters/document/paths.js";
import { refuseTool, resolvePipelineScript } from "../../../../folio-assistant-core/adapters/document/tools/_pipeline.js";

/** The main paper takes about a minute; leave room for a slower machine. */
const BUILD_TIMEOUT_MS = 600_000;

/** The tool that renders a paper's content objects to LaTeX chapters. */
export function registerPaperBuildTools(server: McpServer): void {
  // ── content_build ────────────────────────────────────────────
  server.tool(
    "content_build",
    "Build content objects into LaTeX chapter files: renders .ts + .md → .tex " +
      "and checks the LaTeX structure of the output.",
    {
      paper: z.string().optional()
        .describe("Paper name (auto-detected if only one), or composite publication id when composite=true"),
      output_dir: z.string().optional()
        .describe("Output directory for .tex files (default: chapters/)"),
      composite: z.boolean().optional()
        .describe("Build a multi-volume CompositePublication (folio/compilations/<id>.ts) via --composite"),
      generate_main: z.boolean().optional()
        .describe("Also emit top-level main.tex (--generate-main)"),
      main_out: z.string().optional()
        .describe("Output path for main.tex when generate_main=true (default: main.tex)"),
      render_mode: z.enum(["unified-latex", "pdf-stitch"]).optional()
        .describe("Composite publication assembly mode (unified-latex or pdf-stitch)"),
    },
    async ({ paper, output_dir, composite, generate_main, main_out, render_mode }) => {
      if (paper !== undefined && safeSegment(paper) === undefined) {
        return refuseTool("content_build", `invalid paper segment '${paper}'`);
      }
      const root = get.REPO_ROOT();
      if (output_dir?.includes("\0")) {
        return refuseTool("content_build", "output_dir contains NUL byte");
      }
      const outDir = resolve(root, output_dir ?? "chapters");
      if (!writableWithin(root, outDir)) {
        return refuseTool("content_build", `output_dir '${output_dir}' escapes repository root`);
      }
      if (main_out?.includes("\0")) {
        return refuseTool("content_build", "main_out contains NUL byte");
      }
      const resolvedMainOut = main_out !== undefined ? resolve(root, main_out) : undefined;
      if (resolvedMainOut !== undefined && !writableWithin(root, resolvedMainOut)) {
        return refuseTool("content_build", `main_out '${main_out}' escapes repository root`);
      }
      const script = resolvePipelineScript("build");
      if (!script) return refuseTool("content_build", "pipeline script build.ts not found");
      const args = ["--out-dir", outDir];
      if (composite) {
        args.unshift("--composite");
        if (paper) {
          const compDirManifest = join(get.FOLIO_DIR(), "compilations", `${paper}.ts`);
          const flatManifest = join(get.FOLIO_DIR(), `${paper}.composite.ts`);
          const manifest = existsSync(compDirManifest)
            ? compDirManifest
            : existsSync(flatManifest)
              ? flatManifest
              : undefined;
          if (!manifest) {
            return refuseTool(
              "content_build",
              `composite publication manifest not found: ${compDirManifest}`,
            );
          }
          args.splice(1, 0, manifest);
        }
        if (render_mode) {
          args.push("--render-mode", render_mode);
        }
      } else if (paper) {
        const manifest = join(get.FOLIO_DIR(), paper, `${paper}.ts`);
        if (!existsSync(manifest)) {
          return refuseTool("content_build", `paper manifest not found: ${manifest}`);
        }
        args.unshift(manifest);
      }
      if (generate_main) {
        args.push("--generate-main");
        if (resolvedMainOut) {
          args.push("--main-out", resolvedMainOut);
        }
      }
      // With no paper, the script takes the only one or names those it found.
      // A folio that prints `:val[…]` tokens configures its value registry here.
      const preload = join(root, "scripts", "preload-registry.ts");
      const result = spawnSync(
        "bun",
        ["run", ...(existsSync(preload) ? ["--preload", preload] : []), script, ...args],
        { cwd: root, encoding: "utf-8", timeout: BUILD_TIMEOUT_MS, maxBuffer: 32 * 1024 * 1024 },
      );
      const how = result.error?.message ?? `exit ${result.status}`;
      return {
        content: [{
          type: "text" as const,
          text: `Build ${result.status === 0 ? "succeeded" : "failed"} (${how})\n\n` +
            (result.stdout ?? "") + (result.stderr ? `\nStderr: ${result.stderr}` : ""),
        }],
        isError: result.status !== 0,
      };
    },
  );
}
