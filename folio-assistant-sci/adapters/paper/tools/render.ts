/**
 * LaTeX render tools of the paper adapter (they need TeX Live or pandoc):
 *   paper_render_pdf   — Render full paper, chapter, or section to PDF
 *   paper_render_html  — Render main.tex to HTML (via pandoc)
 *   formula_render     — Quick-render a single formula/diagram to PNG
 *
 * The Markdown, HTML and PDF renderers that need no TeX are the document
 * adapter's (`folio-assistant-core/adapters/document/tools/render.ts`), and a
 * paper folio registers both sets.
 *
 * @module folio-assistant-sci/adapters/paper/tools/render
 */

import { folioDir } from "@litlfred/cat-harness-tools/schemas/kg/cat-harness.js";
import { referenceDirs } from "@litlfred/cat-harness-tools/pipeline/reference-entries.ts";
import { safeSegment } from "@litlfred/cat-harness-tools/src/core/safe-path.js";
import { z } from "zod";
import { execSync, spawnSync } from "child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join, resolve, dirname } from "path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Paper } from "@litlfred/cat-harness-tools/schemas/types.js";
import { REPO_ROOT, BUILD_DIR, MAIN_TEX, CHAPTERS_DIR } from "../../../../folio-assistant-core/adapters/document/paths.js";
import { expectedInstanceConfigPath } from "@litlfred/cat-harness-tools/schemas/kg/harness-config.js";

/** Check if a command is available on PATH. */
function hasCommand(cmd: string): boolean {
  try {
    execSync(`which ${cmd}`, { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * The LaTeX-backed render tools. Requires `latexmk` / `pdflatex` at call time
 * — each tool probes for its binary and reports its absence rather than
 * failing opaquely, so registering them on a machine without TeX is safe.
 */
export function registerLatexRenderTools(server: McpServer): void {

  // ── paper_render_pdf ─────────────────────────────────────────

  server.tool(
    "paper_render_pdf",
    "Render the paper (or a chapter/section/block) to PDF using latexmk. " +
    "Returns the path to the generated PDF and a scraped log summary.",
    {
      scope: z.enum(["full", "chapter", "section", "block"]).default("full")
        .describe("What to render: full paper, single chapter, section, or individual content block"),
      target: z.string().optional()
        .describe("Chapter, section, or block identifier. Required if scope != full. " +
          "For blocks, use the block root name (e.g. 'def-observable')."),
      engine: z.enum(["pdflatex", "lualatex", "xelatex"]).default("pdflatex")
        .describe("LaTeX engine to use"),
      clean: z.boolean().default(false)
        .describe("Run latexmk -C first to clean auxiliary files"),
      print_mode: z.enum(["formal", "compact"]).default("compact")
        .describe("Print mode: formal (with affiliations) or compact (dense, no affiliations)"),
      upload_drive: z.boolean().default(false)
        .describe("Push the rendered PDF to Google Drive (requires Drive MCP configured)"),
      drive_folder: z.string().optional()
        .describe("Override Drive destination folder (default: from <name>.config.json googleDrive.folderPath)"),
    },
    async ({ scope, target, engine, clean, print_mode, upload_drive, drive_folder }) => {
      if (target !== undefined && safeSegment(target) === undefined) {
        return {
          content: [{ type: "text" as const, text: `Error: Refused: invalid target segment '${target}'` }],
          isError: true,
        };
      }
      // Check deps
      if (!hasCommand("latexmk")) {
        return {
          content: [{
            type: "text" as const,
            text: "Error: latexmk not installed. Run: ./scripts/mcp-server/install.sh\n" +
              "Or install TeX Live: apt install texlive-full (Ubuntu) / port install texlive (macOS)",
          }],
        };
      }

      if (!existsSync(BUILD_DIR)) mkdirSync(BUILD_DIR, { recursive: true });

      // Helper: push a PDF to Drive (fire-and-forget, returns link or error string)
      const pushToDrive = (pdfPath: string, subfolder: string): string => {
        const gdriveMcp = join(REPO_ROOT, "src", "google-drive-mcp.py");
        if (!existsSync(gdriveMcp)) return "(Drive MCP not found)";
        // Read base folder from harness.config.json or env
        let baseFolder = process.env.GDRIVE_FOLDER_PATH ?? "";
        if (!baseFolder) {
          const cfgPath = expectedInstanceConfigPath(REPO_ROOT);
          // `undefined` = nothing declares a layer here; nothing to read.
          if (cfgPath !== undefined && existsSync(cfgPath)) {
            try {
              const cfg = JSON.parse(readFileSync(cfgPath, "utf-8"));
              baseFolder = cfg?.googleDrive?.folderPath ?? "";
            } catch { /* ignore */ }
          }
        }
        const folder = drive_folder ?? (baseFolder ? `${baseFolder}/${subfolder}` : subfolder);
        const r = spawnSync("python3", [gdriveMcp, "--upload", pdfPath, "--folder", folder, "--json"], {
          stdio: "pipe", timeout: 60_000,
        });
        if (r.status !== 0) return `Drive upload failed: ${r.stderr?.toString().trim()}`;
        try {
          const out = JSON.parse(r.stdout.toString().trim());
          return out.webViewLink ?? out.link ?? "(uploaded, no link returned)";
        } catch {
          return "(upload complete, response not JSON)";
        }
      };

      try {
        // ── Block render ─────────────────────────────────────────────────────
        if (scope === "block") {
          if (!target) {
            return { content: [{ type: "text" as const, text: "Error: --target required for scope=block (block root name, e.g. 'def-observable')" }] };
          }
          const blockPdfsDir = join(BUILD_DIR, "block-pdfs");
          mkdirSync(blockPdfsDir, { recursive: true });

          // Find the block's .ts and .md in content/
          const folioRoot = folioDir(REPO_ROOT);
          const found = spawnSync("find", [folioRoot, "-name", `${target}.ts`, "-not", "-path", "*/node_modules/*"], {
            stdio: "pipe",
          });
          const tsPath = found.stdout?.toString().trim().split("\n").find(p => p);
          if (!tsPath || !existsSync(tsPath)) {
            return { content: [{ type: "text" as const, text: `Error: block '${target}' not found under folio/` }] };
          }
          const blockDir = dirname(tsPath);
          const mdPath = join(blockDir, `${target}.md`);
          const preamblePath = join(REPO_ROOT, "latex", "preamble.tex");

          // Load paper manifest (first parent .ts in the paper dir)
          const paperDirParts = blockDir.replace(folioRoot + "/", "").split("/");
          const paperSlug = paperDirParts[0];
          const paperManifestPath = join(folioRoot, paperSlug, `${paperSlug}.ts`);
          let paper: Paper;
          try {
            const paperMod = await import(paperManifestPath);
            paper = paperMod.default as Paper;
          } catch {
            return { content: [{ type: "text" as const, text: `Error: could not load paper manifest: ${paperManifestPath}` }] };
          }

          const blockMod = await import(tsPath);
          const block = blockMod.default;
          const mdContent = existsSync(mdPath) ? readFileSync(mdPath, "utf-8") : "";
          const sourceDir = resolve(blockDir).replace(REPO_ROOT + "/", "");

          const { generateBlockStandaloneTex } = await import(
            join(REPO_ROOT, "content", "pipeline", "generate-block-tex.ts")
          );
          const texContent = generateBlockStandaloneTex(
            paper, block, mdContent, target, sourceDir,
            { preamblePath, bibliographyPath: referenceDirs(REPO_ROOT)[0] },
          );
          const texPath = join(blockPdfsDir, `${target}.tex`);
          writeFileSync(texPath, texContent);

          const engineFlag = engine === "pdflatex" ? "-pdf" : engine === "lualatex" ? "-lualatex" : "-xelatex";
          const compileResult = spawnSync("latexmk", [
            engineFlag,
            `-jobname=${target}`,
            `-output-directory=${blockPdfsDir}`,
            "-interaction=nonstopmode",
            "-file-line-error",
            texPath,
          ], { cwd: REPO_ROOT, stdio: "pipe", timeout: 120_000 });

          const pdfPath = join(blockPdfsDir, `${target}.pdf`);
          const logPath = join(blockPdfsDir, `${target}.log`);
          const logText = existsSync(logPath) ? readFileSync(logPath, "utf-8") : compileResult.stdout?.toString() ?? "";

          // Scrape log for human-relevant output only
          const relevantLog = logText.split("\n")
            .filter(l => /^! |^Overfull \\[hv]box|LaTeX Warning: Reference|LaTeX Error:/.test(l))
            .slice(0, 40).join("\n");

          const ok = compileResult.status === 0 && existsSync(pdfPath);
          let driveMsg = "";
          if (upload_drive && ok) {
            const link = pushToDrive(pdfPath, "blocks");
            driveMsg = `\nDrive: ${link}`;
          }

          return {
            content: [{
              type: "text" as const,
              text: ok
                ? `Block PDF: ${pdfPath}\nSize: ${(readFileSync(pdfPath).length / 1024).toFixed(0)} KB${driveMsg}` +
                  (relevantLog ? `\n\nLog issues:\n${relevantLog}` : "")
                : `Block compilation failed (exit ${compileResult.status}).\n\nLog issues:\n${relevantLog || logText.slice(-2000)}`,
            }],
          };
        }

        // ── Full / chapter render ────────────────────────────────────────────
        let texFile = MAIN_TEX;
        let jobName = "quantum-observable-universe";

        if (scope === "chapter" && target) {
          // Build a standalone chapter
          const chapterTex = join(CHAPTERS_DIR, `${target}.tex`);
          if (!existsSync(chapterTex)) {
            return {
              content: [{ type: "text" as const, text: `Error: chapter file not found: ${chapterTex}` }],
            };
          }
          // Create a minimal wrapper that includes just this chapter
          const wrapper = `\\documentclass{article}
\\input{${join(REPO_ROOT, "preamble")}}
\\begin{document}
\\input{${chapterTex}}
\\end{document}`;
          const wrapperPath = join(BUILD_DIR, `chapter-${target}.tex`);
          writeFileSync(wrapperPath, wrapper);
          texFile = wrapperPath;
          jobName = `chapter-${target}`;
        }

        // Write print-mode preamble (formal mode enables affiliations)
        if (print_mode === "formal") {
          writeFileSync(
            join(REPO_ROOT, "print-mode.tex"),
            "\\showaffiliationstrue\n",
          );
        } else {
          writeFileSync(
            join(REPO_ROOT, "print-mode.tex"),
            "% compact mode — affiliations disabled\n",
          );
        }

        // Clean if requested
        if (clean) {
          spawnSync("latexmk", ["-C"], { cwd: REPO_ROOT, stdio: "pipe" });
        }

        // Run latexmk
        const engineFlag = engine === "pdflatex" ? "-pdf"
          : engine === "lualatex" ? "-lualatex"
          : "-xelatex";

        const result = spawnSync("latexmk", [
          engineFlag,
          `-jobname=${jobName}`,
          `-output-directory=${BUILD_DIR}`,
          "-interaction=nonstopmode",
          "-halt-on-error",
          "-file-line-error",
          texFile,
        ], {
          cwd: REPO_ROOT,
          stdio: "pipe",
          timeout: 300_000, // 5 min
        });

        const pdfPath = join(BUILD_DIR, `${jobName}.pdf`);
        const log = result.stderr?.toString().slice(-2000) || "";

        if (result.status === 0 && existsSync(pdfPath)) {
          let driveMsg = "";
          if (upload_drive) {
            const subfolder = scope === "chapter" ? "chapters" : "";
            const link = pushToDrive(pdfPath, subfolder);
            driveMsg = `\nDrive: ${link}`;
          }
          return {
            content: [{
              type: "text" as const,
              text: `PDF rendered successfully: ${pdfPath}\n` +
                `Size: ${(readFileSync(pdfPath).length / 1024).toFixed(0)} KB${driveMsg}`,
            }],
          };
        } else {
          return {
            content: [{
              type: "text" as const,
              text: `LaTeX compilation failed (exit ${result.status}).\n\nLast 2000 chars of log:\n${log}`,
            }],
          };
        }
      } catch (e) {
        return {
          content: [{ type: "text" as const, text: `Render error: ${e instanceof Error ? e.message : String(e)}` }],
        };
      }
    },
  );

  // ── paper_render_html ────────────────────────────────────────

  server.tool(
    "paper_render_html",
    "Render the paper (or chapter) to HTML using pandoc with KaTeX math. " +
    "Returns the path to the generated HTML file.",
    {
      scope: z.enum(["full", "chapter"]).default("full")
        .describe("What to render"),
      target: z.string().optional()
        .describe("Chapter identifier (required if scope=chapter)"),
      math_renderer: z.enum(["katex", "mathjax"]).default("katex")
        .describe("Math rendering engine for HTML output"),
    },
    async ({ scope, target, math_renderer }) => {
      if (target !== undefined && safeSegment(target) === undefined) {
        return {
          content: [{ type: "text" as const, text: `Error: Refused: invalid target segment '${target}'` }],
          isError: true,
        };
      }
      if (!hasCommand("pandoc")) {
        return {
          content: [{
            type: "text" as const,
            text: "Error: pandoc not installed. Run: ./scripts/mcp-server/install.sh\n" +
              "Or install: apt install pandoc (Ubuntu) / port install pandoc (macOS)",
          }],
        };
      }

      if (!existsSync(BUILD_DIR)) mkdirSync(BUILD_DIR, { recursive: true });

      try {
        let inputFile = MAIN_TEX;
        let outputName = "quantum-observable-universe";

        if (scope === "chapter" && target) {
          const chapterTex = join(CHAPTERS_DIR, `${target}.tex`);
          if (!existsSync(chapterTex)) {
            return {
              content: [{ type: "text" as const, text: `Error: chapter not found: ${chapterTex}` }],
            };
          }
          inputFile = chapterTex;
          outputName = `chapter-${target}`;
        }

        const outputPath = join(BUILD_DIR, `${outputName}.html`);
        const mathFlag = math_renderer === "katex" ? "--katex" : "--mathjax";

        const result = spawnSync("pandoc", [
          inputFile,
          "-o", outputPath,
          "--standalone",
          mathFlag,
          "--toc",
          "--number-sections",
          `--metadata=title:Quantum Observable Universe`,
        ], {
          cwd: REPO_ROOT,
          stdio: "pipe",
          timeout: 120_000,
        });

        if (result.status === 0 && existsSync(outputPath)) {
          return {
            content: [{
              type: "text" as const,
              text: `HTML rendered: ${outputPath}\n` +
                `Size: ${(readFileSync(outputPath).length / 1024).toFixed(0)} KB\n` +
                `Math: ${math_renderer}`,
            }],
          };
        } else {
          const err = result.stderr?.toString().slice(-1000) || "unknown error";
          return {
            content: [{ type: "text" as const, text: `Pandoc failed (exit ${result.status}):\n${err}` }],
          };
        }
      } catch (e) {
        return {
          content: [{ type: "text" as const, text: `Render error: ${e instanceof Error ? e.message : String(e)}` }],
        };
      }
    },
  );

  // ── formula_render ───────────────────────────────────────────

  server.tool(
    "formula_render",
    "Quick-render a single LaTeX formula or tikzcd diagram to PNG. " +
    "Useful for previewing complex math before committing.",
    {
      latex: z.string().describe("LaTeX code (math mode content or full environment)"),
      display_math: z.boolean().default(true)
        .describe("Wrap in display math mode (\\[...\\]) if true"),
      packages: z.array(z.string()).default(["amsmath", "amssymb", "tikz-cd"])
        .describe("Additional LaTeX packages to load"),
      dpi: z.number().default(300)
        .describe("Output resolution in DPI"),
    },
    async ({ latex, display_math, packages, dpi }) => {
      for (const pkg of packages) {
        if (!/^[A-Za-z0-9._-]+$/.test(pkg) || safeSegment(pkg) === undefined) {
          return {
            content: [{ type: "text" as const, text: `Error: Refused: invalid LaTeX package name '${pkg}'` }],
            isError: true,
          };
        }
      }
      if (/\\(?:input|include|openin|openout|read|write18|immediate|verbatiminput|lstinputlisting|catcode)\b/.test(latex)) {
        return {
          content: [{ type: "text" as const, text: "Error: Refused: dangerous LaTeX file/shell primitive in formula" }],
          isError: true,
        };
      }
      if (!hasCommand("pdflatex")) {
        return {
          content: [{
            type: "text" as const,
            text: "Error: pdflatex not installed. Run: ./scripts/mcp-server/install.sh",
          }],
        };
      }

      if (!existsSync(BUILD_DIR)) mkdirSync(BUILD_DIR, { recursive: true });

      try {
        const usePackages = packages.map(p => `\\usepackage{${p}}`).join("\n");
        const body = display_math ? `\\[${latex}\\]` : latex;

        const doc = `\\documentclass[preview,border=2pt]{standalone}
${usePackages}
\\begin{document}
${body}
\\end{document}`;

        const tmpTex = join(BUILD_DIR, "formula-preview.tex");
        const tmpPdf = join(BUILD_DIR, "formula-preview.pdf");
        const tmpPng = join(BUILD_DIR, "formula-preview.png");

        writeFileSync(tmpTex, doc);

        // Compile to PDF
        const pdfResult = spawnSync("pdflatex", [
          "-no-shell-escape",
          "-interaction=nonstopmode",
          "-halt-on-error",
          `-output-directory=${BUILD_DIR}`,
          tmpTex,
        ], { cwd: BUILD_DIR, stdio: "pipe", timeout: 30_000 });

        if (pdfResult.status !== 0) {
          const log = pdfResult.stdout?.toString().slice(-1000) || "";
          return {
            content: [{ type: "text" as const, text: `Formula compilation failed:\n${log}` }],
          };
        }

        // Convert PDF → PNG (if pdftoppm or convert available)
        if (hasCommand("pdftoppm")) {
          spawnSync("pdftoppm", [
            `-r`, String(dpi), "-png", "-singlefile",
            tmpPdf, join(BUILD_DIR, "formula-preview"),
          ], { stdio: "pipe" });
        } else if (hasCommand("convert")) {
          spawnSync("convert", [
            "-density", String(dpi), tmpPdf, tmpPng,
          ], { stdio: "pipe" });
        }

        const outputFile = existsSync(tmpPng) ? tmpPng : tmpPdf;
        const outputType = existsSync(tmpPng) ? "PNG" : "PDF";

        return {
          content: [{
            type: "text" as const,
            text: `Formula rendered (${outputType}): ${outputFile}\n` +
              `Size: ${(readFileSync(outputFile).length / 1024).toFixed(1)} KB`,
          }],
        };
      } catch (e) {
        return {
          content: [{ type: "text" as const, text: `Formula render error: ${e instanceof Error ? e.message : String(e)}` }],
        };
      }
    },
  );
}
