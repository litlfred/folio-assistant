/**
 * Multi-volume composite publication build pipeline:
 *   {@link CompositePublication} + member {@link Paper} manifests → unified LaTeX
 *   chapters + master `main.tex` (`renderMode: "unified-latex"`) or `pdfpages`
 *   stitcher `main.tex` (`renderMode: "pdf-stitch"`).
 *
 * Key invariants for `renderMode: "unified-latex"`:
 * 1. Member papers are assembled in declared `parts` order under `\volumepart`
 *    (when `partLabel` or `volumeNumber` is given) or standard `\part{…}` banners,
 *    keeping chapter, section, theorem, and equation numbering continuous.
 * 2. Chapter output filenames are qualified as `<partDir>--<chapterSlug>.tex` so
 *    identically named chapter directories across volumes (e.g. `introduction`)
 *    never overwrite each other.
 * 3. Cross-paper links `[text](#<partDir>:<label>)` and glossary term directives
 *    `:refterm[…]{#<partDir>:<slug>}` targeting any member volume resolve to
 *    internal `\hyperref[<label>]{text}` and `\refterm{<slug>}{…}` anchors,
 *    while references to papers outside `parts` remain plain text.
 * 4. Custom LaTeX macros across member paper manifests are deduplicated; two
 *    member papers defining the same macro with different `.tex` bodies produce
 *    an explicit build error unless overridden in `compositePublication.macros`.
 *
 * Usage:
 *   bun run cat-harness-tools/pipeline/build-composite.ts [compilations/<id>.ts] \
 *     [--out-dir chapters/] [--generate-main] [--main-out main.tex] \
 *     [--preamble preamble.tex] [--chapters-dir chapters/] \
 *     [--print-mode compact|formal] [--render-mode unified-latex|pdf-stitch]
 *
 * @module pipeline/build-composite
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CompositePublicationSchema } from "../schemas/constraints.js";
import { folioDir } from "../schemas/kg/cat-harness.js";
import type {
  CompositePublication,
  CompositePublicationBibliographyMode,
  CompositePublicationPartRef,
  CompositePublicationRenderMode,
  Paper,
  PaperMacro,
  RenderOptions,
} from "../schemas/types.js";
import { isCrossPaperRef, splitCrossPaperRef } from "../schemas/types.js";
import { buildPaper } from "./build.js";
import { discoverCompositeManifests } from "./gen-composite-jsonld.js";
import { abstractToLatex, resolvePaperPreamble } from "./generate-main-tex.js";
import { LINK_COLOUR_DEFINITION, LINK_COLOUR_KEYS } from "./link-colour.js";
import { runPreflight } from "./pipeline-plugins.js";
import {
  escapeLatex,
  markdownToLatex,
  type LatexTranslationOptions,
} from "./render-latex.js";
import { findContentRepoRoot } from "./repo-root.js";
import { documentVersion, versionLineTex } from "./version-date.js";

export interface CompositeVolumeSlice {
  /** Member part entry from `CompositePublication.parts`. */
  part: CompositePublicationPartRef;
  /** Loaded member paper manifest. */
  paper: Paper;
  /** Directory path containing the member paper manifest. */
  paperDir: string;
  /** Resolved volume display title (`part.title ?? paper.title`). */
  resolvedTitle: string;
  /** Optional volume label prefix (`part.partLabel`, or `"Volume <n>"` when `volumeNumber` is set). */
  resolvedPartLabel?: string;
  /** Global chapter indices belonging to this member volume, in order. */
  chapterIndices: number[];
}

export interface CompositeBuildResult {
  publication: CompositePublication;
  /** Rendered LaTeX per chapter across all volumes (keyed by global chapter index). */
  chapters: Map<number, string>;
  /** Collision-free chapter slugs (`<partDir>--<chapterSlug>`) keyed by global chapter index. */
  chapterSlugs: Map<number, string>;
  /** Intra-volume `chapterRef.partTitle` sub-banners keyed by global chapter index. */
  chapterSubPartTitles: Map<number, string>;
  /** Ordered volume slices describing each member paper's chapter range and divider heading. */
  volumes: CompositeVolumeSlice[];
  /** Deduplicated LaTeX macros across all member papers + composite overrides. */
  mergedMacros: Record<string, PaperMacro>;
  /** Member paper slugs included in this composite build. */
  includedPapers: Set<string>;
  /** Validation errors and warnings encountered across volumes. */
  issues: { level: string; message: string }[];
  /** True iff every rendered chapter across all volumes passed LaTeX AST validation. */
  astValid: boolean;
}

const LATEX_CHAR_ESCAPES: Readonly<Record<string, string>> = {
  "\\": "\\textbackslash{}",
  "&": "\\&",
  "%": "\\%",
  "$": "\\$",
  "#": "\\#",
  "_": "\\_",
  "{": "\\{",
  "}": "\\}",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
};

/**
 * Single-pass LaTeX text escaper preserving `$...$` inline math spans while
 * escaping backslashes and all TeX special characters without double-escaping
 * the `{}` inside `\textbackslash{}`.
 */
function escapeLatexMeta(text: string): string {
  return text
    .split(/(\$[^$]+\$)/)
    .map((seg) =>
      seg.startsWith("$") && seg.endsWith("$") && seg.length > 1
        ? seg
        : seg.replace(/[\\&%$#_{}~^]/g, (ch) => LATEX_CHAR_ESCAPES[ch] ?? ch),
    )
    .join("");
}

const LATEX_URL_ESCAPES: Readonly<Record<string, string>> = {
  "\\": "%5C",
  "#": "\\#",
  "%": "\\%",
};

function escapeLatexUrl(url: string): string {
  return url.replace(/[\\#%]/g, (ch) => LATEX_URL_ESCAPES[ch] ?? ch);
}

function symbolFootnoteTex(noteLatex: string): string {
  return `\\begingroup\\renewcommand{\\thefootnote}{\\fnsymbol{footnote}}\\footnote{${noteLatex}}\\endgroup`;
}

function emailLinkTex(email: string): string {
  return `\\href{mailto:${escapeLatexUrl(email)}}{\\texttt{${escapeLatexMeta(email)}}}`;
}

function renderTitlePageAuthorsTex(
  pub: Pick<CompositePublication, "authors" | "affiliations" | "emails">,
): string[] {
  const authors = pub.authors.length > 0 ? pub.authors : [""];
  const hasAnyAffil = authors.some((_a, i) => Boolean(pub.affiliations?.[i]?.trim()));
  const formatLine = (includeAffiliations: boolean): string => {
    let emittedFootnote = false;
    const rendered = authors.map((rawName, i) => {
      const name = escapeLatexMeta(rawName);
      const affil = includeAffiliations ? pub.affiliations?.[i]?.trim() : undefined;
      const email = pub.emails?.[i]?.trim();
      const notes: string[] = [];
      if (affil) notes.push(escapeLatexMeta(affil));
      if (email) notes.push(emailLinkTex(email));
      if (notes.length === 0) return name;
      emittedFootnote = true;
      return `${name}${symbolFootnoteTex(notes.join("; "))}`;
    });
    const reset = emittedFootnote ? "\\setcounter{footnote}{0}" : "";
    return `{\\large ${rendered.join(", ")}${reset}}\\\\[0.4em]`;
  };
  if (hasAnyAffil) {
    return [
      "\\ifshowaffiliations",
      `  ${formatLine(true)}`,
      "\\else",
      `  ${formatLine(false)}`,
      "\\fi",
    ];
  }
  return [formatLine(false)];
}

/** Resolve the folio root directory containing member `<part.dir>/<part.dir>.ts` papers. */
export function resolveFolioRootForComposite(
  manifestPath: string,
  explicitFolioRoot?: string,
): string {
  if (explicitFolioRoot) return resolve(explicitFolioRoot);
  const absManifest = resolve(manifestPath);
  const parent = dirname(absManifest);
  const grandParent = resolve(parent, "..");
  if (existsSync(join(parent, "folio.ts"))) return parent;
  if (existsSync(join(grandParent, "folio.ts"))) return grandParent;
  try {
    const repoRoot = findContentRepoRoot();
    const candidate = folioDir(repoRoot);
    if (existsSync(candidate)) return candidate;
  } catch {
    // Fall back to parent directory in standalone fixtures without a full declaration
  }
  return grandParent;
}

/**
 * Scan `.md` files under `paperDir` for `:refterm` / `\refterm` directives and
 * Markdown `#`-links so compilation-wide glossary terms and cross-volume links
 * are collected in one fast pass.
 */
function scanMarkdownInPaperDir(
  paperDir: string,
  includedPapers: ReadonlySet<string>,
  outTerms: Set<string>,
  outCrossLinks: { fromDoc: string; targetDoc: string; targetLabel: string }[],
  fromDoc: string,
): void {
  const addSlug = (rawSlug: string) => {
    const trimmed = rawSlug.trim();
    if (!trimmed) return;
    outTerms.add(`term:${trimmed}`);
    const m = /^([a-z0-9][a-z0-9-]*):([^:\s]+)$/.exec(trimmed);
    if (m && includedPapers.has(m[1]!)) {
      outTerms.add(`term:${m[2]!}`);
    }
  };

  const walk = (dir: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.startsWith(".") || entry === "node_modules" || entry === "lean") continue;
      const full = join(dir, entry);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.endsWith(".md")) continue;
      let md: string;
      try {
        md = readFileSync(full, "utf-8");
      } catch {
        continue;
      }
      for (const m of md.matchAll(/:refterm\[([^\]]*)\](?:\{#([^}]+)\})?/g)) {
        addSlug(m[2] ?? m[1] ?? "");
      }
      for (const m of md.matchAll(/\\refterm\{([^}]+)\}/g)) {
        addSlug(m[1] ?? "");
      }
      for (const m of md.matchAll(/\[([^\]]*)\]\(#([^)]+)\)/g)) {
        const rawRef = m[2] ?? "";
        if (!isCrossPaperRef(rawRef)) continue;
        const cross = splitCrossPaperRef(rawRef);
        if (cross && includedPapers.has(cross.doc)) {
          outCrossLinks.push({
            fromDoc,
            targetDoc: cross.doc,
            targetLabel: cross.label,
          });
        }
      }
    }
  };
  walk(paperDir);
}

/** Resolve volume heading components (`resolvedPartLabel` and `resolvedTitle`) for one member part. */
export function resolveVolumeHeading(
  part: CompositePublicationPartRef,
  paper: Paper,
): { resolvedPartLabel?: string; resolvedTitle: string } {
  const resolvedTitle = part.title ?? paper.title;
  if (part.partLabel !== undefined) {
    const trimmed = part.partLabel.trim();
    if (trimmed === "" || trimmed === resolvedTitle) {
      return { resolvedPartLabel: "", resolvedTitle };
    }
    return { resolvedPartLabel: trimmed, resolvedTitle };
  }
  if (part.volumeNumber !== undefined) {
    return {
      resolvedPartLabel: `Volume ${part.volumeNumber}`,
      resolvedTitle,
    };
  }
  return { resolvedTitle };
}

/**
 * Build all member volumes of a {@link CompositePublication} into unified
 * LaTeX chapters, deduplicating macros and validating cross-volume references.
 */
export async function buildCompositePublication(
  manifestPath: string,
  opts: RenderOptions & LatexTranslationOptions & { folioRoot?: string } = {},
): Promise<CompositeBuildResult> {
  const absManifest = resolve(manifestPath);
  const mod = await import(absManifest);
  const publication = CompositePublicationSchema.parse(mod.default) as CompositePublication;
  const folioRoot = resolveFolioRootForComposite(absManifest, opts.folioRoot);

  const issues: { level: string; message: string }[] = [];
  const includedPapers = new Set(publication.parts.map((p) => p.dir));

  // Pass 1: Load member paper manifests, deduplicate macros, and pre-scan
  // compilation-wide glossary `:refterm` targets + cross-volume links.
  const loadedParts: {
    part: CompositePublicationPartRef;
    paper: Paper;
    paperPath: string;
    paperDir: string;
  }[] = [];
  const mergedMacros: Record<string, PaperMacro> = {};
  const macroOrigins = new Map<string, string>();
  const globalReferencedTerms = new Set<string>(opts.referencedTerms ?? []);
  const crossVolumeLinks: { fromDoc: string; targetDoc: string; targetLabel: string }[] = [];

  for (const part of publication.parts) {
    const paperDir = join(folioRoot, part.dir);
    const paperPath = join(paperDir, `${part.dir}.ts`);
    if (!existsSync(paperPath)) {
      issues.push({
        level: "error",
        message: `Member paper manifest not found for part "${part.dir}": ${paperPath}`,
      });
      continue;
    }
    try {
      const pMod = await import(paperPath);
      const paper: Paper = pMod.default;
      loadedParts.push({ part, paper, paperPath, paperDir });

      if (paper.macros) {
        for (const [name, macro] of Object.entries(paper.macros)) {
          if (publication.macros && name in publication.macros) continue;
          const prev = mergedMacros[name];
          if (!prev) {
            mergedMacros[name] = macro;
            macroOrigins.set(name, part.dir);
          } else if (prev.tex !== macro.tex) {
            issues.push({
              level: "error",
              message:
                `Conflicting LaTeX macro "\\${name}" between "${macroOrigins.get(name)}" ` +
                `("${prev.tex}") and "${part.dir}" ("${macro.tex}") — align member manifests ` +
                `or override "${name}" in compositePublication.macros`,
            });
          }
        }
      }

      scanMarkdownInPaperDir(
        paperDir,
        includedPapers,
        globalReferencedTerms,
        crossVolumeLinks,
        part.dir,
      );
    } catch (e) {
      issues.push({
        level: "error",
        message: `Failed to load member paper "${part.dir}": ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  if (publication.macros) {
    for (const [name, macro] of Object.entries(publication.macros)) {
      mergedMacros[name] = macro;
    }
  }

  // Pass 2: Render every member paper with `includedPapers` + `globalReferencedTerms`.
  const chapters = new Map<number, string>();
  const chapterSlugs = new Map<number, string>();
  const chapterSubPartTitles = new Map<number, string>();
  const volumes: CompositeVolumeSlice[] = [];
  const labelsByVolume = new Map<string, Set<string>>();
  let globalIdx = 0;
  let astValid = true;

  for (const { part, paper, paperPath, paperDir } of loadedParts) {
    const partResult = await buildPaper(paperPath, {
      ...opts,
      folioRoot: dirname(folioRoot),
      includedPapers,
      referencedTerms: globalReferencedTerms,
    });
    if (!partResult.astValid) astValid = false;
    for (const iss of partResult.issues) {
      issues.push({
        level: iss.level,
        message: `[${part.dir}] ${iss.message}`,
      });
    }

    const sortedLocal = [...partResult.chapters.entries()].sort(([a], [b]) => a - b);
    const volumeChapterIndices: number[] = [];
    const volLabels = new Set<string>();

    for (const [localIdx, latex] of sortedLocal) {
      const localSlug = partResult.chapterSlugs.get(localIdx) ?? `chapter-${localIdx}`;
      const compositeSlug = `${part.dir}--${localSlug}`;
      chapters.set(globalIdx, latex);
      chapterSlugs.set(globalIdx, compositeSlug);

      const subPartTitle = paper.chapters[localIdx]?.partTitle;
      if (subPartTitle) {
        chapterSubPartTitles.set(globalIdx, subPartTitle);
      }

      for (const m of latex.matchAll(/\\label\{([^}]+)\}/g)) {
        if (m[1]) volLabels.add(m[1]);
      }
      for (const m of latex.matchAll(/\\defterm\{([^}]+)\}/g)) {
        if (m[1]) volLabels.add(`term:${m[1]}`);
      }

      volumeChapterIndices.push(globalIdx);
      globalIdx++;
    }

    labelsByVolume.set(part.dir, volLabels);
    const { resolvedPartLabel, resolvedTitle } = resolveVolumeHeading(part, paper);
    volumes.push({
      part,
      paper,
      paperDir,
      resolvedTitle,
      resolvedPartLabel,
      chapterIndices: volumeChapterIndices,
    });
  }

  // Pass 3: Cross-volume label collision & undefined cross-volume reference check.
  const firstVolumeForLabel = new Map<string, string>();
  const allDefinedLabels = new Set<string>(["sec:authors-note", "prose:authors-note"]);
  for (const [volDir, volLabels] of labelsByVolume) {
    for (const lbl of volLabels) {
      allDefinedLabels.add(lbl);
      const prevVol = firstVolumeForLabel.get(lbl);
      if (prevVol && prevVol !== volDir) {
        issues.push({
          level: "warning",
          message: `Duplicate label "${lbl}" defined in both "${prevVol}" and "${volDir}"`,
        });
      } else if (!prevVol) {
        firstVolumeForLabel.set(lbl, volDir);
      }
    }
  }

  for (const link of crossVolumeLinks) {
    const targetSet = labelsByVolume.get(link.targetDoc);
    if (!targetSet || (!targetSet.has(link.targetLabel) && !allDefinedLabels.has(link.targetLabel))) {
      issues.push({
        level: "warning",
        message:
          `Undefined cross-volume reference in "${link.fromDoc}": ` +
          `"${link.targetDoc}:${link.targetLabel}" — target label not found in "${link.targetDoc}"`,
      });
    }
  }

  return {
    publication,
    chapters,
    chapterSlugs,
    chapterSubPartTitles,
    volumes,
    mergedMacros,
    includedPapers,
    issues,
    astValid,
  };
}

export interface GenerateCompositeMainTexOptions {
  /** Path to the shared `paper-preamble.tex` template. */
  preamblePath: string;
  /** Relative chapters directory for `\input{...}` lines (e.g. `"chapters/"`). */
  chaptersDir: string;
  /** Folio root directory (used to resolve `frontMatter.authorsNotePath`). */
  folioRoot?: string;
  /** Explicit override for the front-page Lean 4 / authorship declaration LaTeX. */
  leanDeclarationLatex?: string;
  /** Override bibliography mode (`publication.bibliographyMode ?? "unified"`). */
  bibliographyMode?: CompositePublicationBibliographyMode;
}

function resolveCompositeAuthorsNoteLatex(
  pub: CompositePublication,
  volumes: readonly CompositeVolumeSlice[],
  opts: { folioRoot?: string; leanDeclarationLatex?: string; includedPapers?: ReadonlySet<string> },
): string | undefined {
  if (opts.leanDeclarationLatex !== undefined) {
    return opts.leanDeclarationLatex.trim() || undefined;
  }
  const candidates: string[] = [];
  if (pub.frontMatter?.authorsNotePath && opts.folioRoot) {
    candidates.push(join(opts.folioRoot, pub.frontMatter.authorsNotePath));
  }
  if (volumes.length > 0) {
    candidates.push(join(volumes[0]!.paperDir, "introduction", "authors-note.md"));
  }
  for (const p of candidates) {
    if (existsSync(p)) {
      const raw = readFileSync(p, "utf-8").trim();
      if (raw) {
        return markdownToLatex(raw, { includedPapers: opts.includedPapers });
      }
    }
  }
  return undefined;
}

function emitCompositeCoverAndMeta(
  pub: CompositePublication,
  leanDeclarationLatex: string | undefined,
): string[] {
  const lines: string[] = [];
  const fullTitle = pub.subtitle ? `${pub.title}: ${pub.subtitle}` : pub.title;
  const authorMeta = pub.authors.map(escapeLatexMeta).join(", ");

  lines.push("% ── Metadata (generated from composite publication manifest) ────────────────");
  lines.push(`\\title{${escapeLatexMeta(fullTitle)}}`);
  lines.push(`\\author{${authorMeta}}`);
  lines.push(`\\date{${versionLineTex(documentVersion())}}`);
  lines.push("");

  lines.push(LINK_COLOUR_DEFINITION);
  lines.push("\\hypersetup{");
  lines.push(`  pdftitle  = {${escapeLatexMeta(fullTitle)}},`);
  lines.push(`  pdfauthor = {${escapeLatexMeta(pub.authors.join(", "))}},`);
  lines.push("  bookmarksnumbered = true,");
  lines.push("  bookmarksopen = true,");
  lines.push("  bookmarksopenlevel = 0,");
  lines.push(...LINK_COLOUR_KEYS);
  lines.push("}");
  lines.push("");

  lines.push("% ──────────────────────────────────────────────────────────────────────────────");
  lines.push("\\begin{document}");
  lines.push("");

  lines.push("% ── Title page (Composite Publication Cover + Abstract + Declaration) ──────");
  lines.push("\\begin{titlepage}");
  lines.push("\\begin{center}");
  lines.push("\\vspace*{0.2cm}");
  lines.push(`{\\LARGE\\bfseries ${escapeLatexMeta(pub.title)}}\\\\[0.5em]`);
  if (pub.subtitle) {
    lines.push(`{\\large\\itshape ${escapeLatexMeta(pub.subtitle)}}\\\\[0.7em]`);
  }
  lines.push(...renderTitlePageAuthorsTex(pub));
  lines.push(`{\\large ${versionLineTex(documentVersion())}}`);
  lines.push("\\end{center}");

  if (pub.frontMatter?.epigraph) {
    lines.push("");
    lines.push("\\vspace{0.5em}");
    lines.push("\\begin{center}");
    lines.push("\\begin{minipage}{0.85\\textwidth}");
    lines.push(`\\footnotesize\\itshape ${abstractToLatex(pub.frontMatter.epigraph)}`);
    lines.push("\\end{minipage}");
    lines.push("\\end{center}");
  }

  if (pub.abstract) {
    lines.push("");
    lines.push("% ── Abstract ──────────────────────────────────────────────────────────────");
    lines.push("\\vspace{0.8em}");
    lines.push("\\begin{center}");
    lines.push("{\\bfseries Abstract}\\par\\smallskip");
    lines.push("\\begin{minipage}{0.90\\textwidth}");
    lines.push("\\footnotesize\\noindent\\ignorespaces");
    lines.push(abstractToLatex(pub.abstract));
    lines.push("\\end{minipage}");
    lines.push("\\end{center}");
  }

  if (leanDeclarationLatex) {
    lines.push("");
    lines.push("% ── Lean 4 Formalisation and Authorship Declaration ──────────────────────");
    lines.push("\\vspace{0.8em}");
    lines.push("\\begin{center}");
    lines.push("\\phantomsection\\label{sec:authors-note}\\label{prose:authors-note}%");
    lines.push("{\\bfseries Lean 4 Formalisation and Authorship Declaration}\\par\\smallskip");
    lines.push("\\begin{minipage}{0.90\\textwidth}");
    lines.push("\\footnotesize\\noindent\\ignorespaces");
    lines.push(leanDeclarationLatex);
    lines.push("\\end{minipage}");
    lines.push("\\end{center}");
  }

  lines.push("\\vfill");
  lines.push("\\noindent\\begin{minipage}{\\textwidth}");
  lines.push("\\footnotesize\\proofstatuslegend");
  lines.push("\\par\\smallskip\\noindent{\\footnotesize\\ccby\\enspace");
  lines.push(
    "This work is licensed under a \\href{https://creativecommons.org/licenses/by/4.0/}{Creative Commons Attribution 4.0 International License} (CC-BY 4.0): free to share and adapt with attribution and indication of changes.}",
  );
  lines.push("\\end{minipage}");
  lines.push("\\end{titlepage}");
  lines.push("");

  return lines;
}

/**
 * Fallback definition of `\volumepart{<label>}{<title>}` emitted with
 * `\providecommand` so any preamble lacking `\volumepart` still typesets clean
 * volume dividers, ToC entries, and `hyperref` part-level PDF bookmarks.
 */
const VOLUMEPART_FALLBACK_TEX = [
  "% ── Multi-volume Part divider fallback (overridden when preamble defines it) ─",
  "\\providecommand{\\volumepart}[2]{%",
  "  \\clearpage\\phantomsection%",
  "  \\ifx\\relax#1\\relax",
  "    \\addcontentsline{toc}{part}{#2}%",
  "    \\vspace*{2em}{\\noindent\\Huge\\bfseries\\raggedright #2\\par}\\vspace{2em}%",
  "  \\else",
  "    \\addcontentsline{toc}{part}{#1: #2}%",
  "    \\vspace*{2em}{\\noindent\\LARGE\\bfseries\\raggedright #1\\par\\vspace{0.5em}\\Huge\\bfseries\\raggedright #2\\par}\\vspace{2em}%",
  "  \\fi",
  "}",
];

/**
 * Generate the unified multi-volume `main.tex` for `renderMode: "unified-latex"`.
 */
export function generateCompositeMainTex(
  pub: CompositePublication,
  build: CompositeBuildResult,
  opts: GenerateCompositeMainTexOptions,
): string {
  const lines: string[] = [];
  const preamble = readFileSync(opts.preamblePath, "utf-8");
  lines.push(preamble.trimEnd());
  lines.push("");

  const bibMode: CompositePublicationBibliographyMode =
    opts.bibliographyMode ?? pub.bibliographyMode ?? "unified";
  if (bibMode === "per-volume") {
    lines.push("% ── Per-volume bibliography support ─────────────────────────────────────────");
    lines.push("\\usepackage[sectionbib]{bibunits}");
    lines.push("\\defaultbibliographystyle{plain}");
    lines.push("\\defaultbibliography{references}");
    lines.push("");
  }

  const macroEntries = Object.entries(build.mergedMacros);
  if (macroEntries.length > 0) {
    lines.push("% ── Deduplicated composite publication macros ───────────────────────────────");
    for (const [name, macro] of macroEntries) {
      const comment = macro.unicode ? `  % ${macro.unicode}` : "";
      lines.push(`\\newcommand{\\${name}}{${macro.tex}}${comment}`);
    }
    lines.push("");
  }

  lines.push(...VOLUMEPART_FALLBACK_TEX);
  lines.push("");

  lines.push("% ── Print mode (per-render) ─────────────────────────────────────────────────");
  lines.push("\\IfFileExists{print-mode.tex}{\\input{print-mode.tex}}{}");
  lines.push("");

  const leanDeclarationLatex = resolveCompositeAuthorsNoteLatex(pub, build.volumes, {
    folioRoot: opts.folioRoot,
    leanDeclarationLatex: opts.leanDeclarationLatex,
    includedPapers: build.includedPapers,
  });

  lines.push(...emitCompositeCoverAndMeta(pub, leanDeclarationLatex));

  lines.push("% ── Table of contents ─────────────────────────────────────────────────────");
  lines.push("\\tableofcontents");
  lines.push("");

  lines.push("% ── Volumes and chapters (generated from composite publication manifest) ──");
  const chaptersDir = opts.chaptersDir.endsWith("/") || opts.chaptersDir === ""
    ? opts.chaptersDir
    : `${opts.chaptersDir}/`;

  for (const vol of build.volumes) {
    lines.push(`% ── Volume: ${vol.part.dir} ─────────────────────────────────────────────`);
    if (vol.resolvedPartLabel !== undefined) {
      lines.push(
        `\\volumepart{${escapeLatex(vol.resolvedPartLabel)}}{${escapeLatex(vol.resolvedTitle)}}`,
      );
    } else {
      lines.push(`\\part{${escapeLatex(vol.resolvedTitle)}}`);
    }
    if (bibMode === "per-volume") {
      lines.push("\\begin{bibunit}");
    }
    for (const chIdx of vol.chapterIndices) {
      const subPart = build.chapterSubPartTitles.get(chIdx);
      if (subPart) {
        lines.push(`\\part{${escapeLatex(subPart)}}`);
      }
      const slug = build.chapterSlugs.get(chIdx)!;
      lines.push(`\\input{${chaptersDir}${slug}}`);
    }
    if (bibMode === "per-volume") {
      lines.push("\\putbib");
      lines.push("\\end{bibunit}");
    }
    lines.push("");
  }

  if (bibMode === "unified") {
    lines.push("% ── Unified References ────────────────────────────────────────────────────");
    lines.push("\\clearpage");
    lines.push("\\chapter*{References}");
    lines.push("\\addcontentsline{toc}{chapter}{References}");
    lines.push("\\bibliographystyle{plain}");
    lines.push("\\bibliography{references}");
    lines.push("");
  }

  lines.push("\\end{document}");
  return lines.join("\n") + "\n";
}

export interface GenerateCompositeStitchTexOptions {
  /** Path to the shared `paper-preamble.tex` template. */
  preamblePath: string;
  /** Optional map of `part.dir -> pdfPath` for `\includepdf`; defaults to `<partPdfsDir>/<part.dir>.pdf`. */
  partPdfs?: Readonly<Record<string, string>>;
  /** Directory prefix for per-volume PDFs when `partPdfs` does not override a part (default: `""`). */
  partPdfsDir?: string;
  /** Optional resolved member titles (`part.dir -> title`). */
  partTitles?: ReadonlyMap<string, string>;
  /** Optional Lean 4 / authorship declaration LaTeX for Page 1. */
  leanDeclarationLatex?: string;
}

/**
 * Generate a `pdfpages`-based stitcher `main.tex` (`renderMode: "pdf-stitch"`)
 * combining a master composite cover page + volume bookmarks with pre-compiled
 * per-volume PDFs.
 */
export function generateCompositeStitchTex(
  pub: CompositePublication,
  opts: GenerateCompositeStitchTexOptions,
): string {
  const lines: string[] = [];
  const preamble = readFileSync(opts.preamblePath, "utf-8");
  lines.push(preamble.trimEnd());
  lines.push("");
  lines.push("% ── PDF-stitch package (`renderMode: \"pdf-stitch\"`) ────────────────────────");
  lines.push("\\usepackage{pdfpages}");
  lines.push("");
  lines.push("% ── Print mode (per-render) ─────────────────────────────────────────────────");
  lines.push("\\IfFileExists{print-mode.tex}{\\input{print-mode.tex}}{}");
  lines.push("");

  lines.push(...emitCompositeCoverAndMeta(pub, opts.leanDeclarationLatex));

  lines.push("% ── Volume overview table of contents ─────────────────────────────────────");
  lines.push("\\tableofcontents");
  lines.push("");

  const dirPrefix = opts.partPdfsDir
    ? opts.partPdfsDir.endsWith("/")
      ? opts.partPdfsDir
      : `${opts.partPdfsDir}/`
    : "";

  for (const part of pub.parts) {
    const title = part.title ?? opts.partTitles?.get(part.dir) ?? part.dir;
    const prefix =
      part.partLabel !== undefined
        ? part.partLabel.trim()
        : part.volumeNumber !== undefined
          ? `Volume ${part.volumeNumber}`
          : undefined;
    const tocHeading =
      prefix && prefix !== title
        ? `${escapeLatex(prefix)}: ${escapeLatex(title)}`
        : escapeLatex(title);
    const pdfPath = opts.partPdfs?.[part.dir] ?? `${dirPrefix}${part.dir}.pdf`;
    lines.push(`% ── Stitched volume PDF: ${part.dir} ─────────────────────────────────────`);
    lines.push("\\clearpage\\phantomsection");
    lines.push(`\\addcontentsline{toc}{part}{${tocHeading}}`);
    lines.push(`\\includepdf[pages=-]{${pdfPath}}`);
    lines.push("");
  }

  lines.push("\\end{document}");
  return lines.join("\n") + "\n";
}

/**
 * CLI runner shared by `pipeline/build-composite.ts` and `pipeline/build.ts --composite`.
 */
export async function runBuildCompositeCli(args: readonly string[]): Promise<number> {
  const firstPositional = args[0] && !args[0].startsWith("--") ? args[0] : undefined;
  const contentRoot = findContentRepoRoot();
  const folioRoot = folioDir(contentRoot);

  let manifestPath: string;
  if (firstPositional) {
    const direct = resolve(firstPositional);
    const byId = join(folioRoot, "compilations", `${firstPositional}.ts`);
    manifestPath = existsSync(direct) ? direct : existsSync(byId) ? byId : direct;
  } else {
    const discovered = await discoverCompositeManifests(folioRoot);
    if (discovered.length === 1) {
      manifestPath = discovered[0]!;
    } else if (discovered.length === 0) {
      console.error(`No composite publication manifest found under ${folioRoot}.`);
      console.error(
        "Declare one in folio/folio.ts (compilations[]) or pass a manifest path explicitly.",
      );
      return 1;
    } else {
      console.error(
        `${discovered.length} composite publications found — pass one explicitly:\n` +
          discovered.map((d) => `  ${d}`).join("\n"),
      );
      return 1;
    }
  }

  if (!existsSync(manifestPath)) {
    console.error(`Composite publication manifest not found: ${manifestPath}`);
    return 1;
  }

  const mod = await import(manifestPath);
  const pub = CompositePublicationSchema.parse(mod.default) as CompositePublication;

  const renderModeIdx = args.indexOf("--render-mode");
  const renderMode: CompositePublicationRenderMode =
    renderModeIdx >= 0
      ? (args[renderModeIdx + 1] as CompositePublicationRenderMode)
      : (pub.renderMode ?? "unified-latex");

  const printModeIdx = args.indexOf("--print-mode");
  const printMode =
    printModeIdx >= 0 ? (args[printModeIdx + 1] as "formal" | "compact") : "compact";
  const noInlineRefs = args.includes("--no-inline-refs");

  if (renderMode === "pdf-stitch") {
    const mainOutIdx = args.indexOf("--main-out");
    const mainOutPath = resolve(mainOutIdx >= 0 ? args[mainOutIdx + 1]! : "main.tex");
    const preambleIdx = args.indexOf("--preamble");
    const preamblePath = await resolvePaperPreamble(
      preambleIdx >= 0 ? args[preambleIdx + 1] : undefined,
    );
    if (!existsSync(preamblePath)) {
      console.error(`--preamble ${preamblePath} does not exist.`);
      return 2;
    }
    const partPdfsDirIdx = args.indexOf("--part-pdfs-dir");
    const partPdfsDir = partPdfsDirIdx >= 0 ? args[partPdfsDirIdx + 1] : "";
    const resolvedFolioRoot = resolveFolioRootForComposite(manifestPath);
    const partTitles = new Map<string, string>();
    for (const part of pub.parts) {
      const pPath = join(resolvedFolioRoot, part.dir, `${part.dir}.ts`);
      if (!part.title && existsSync(pPath)) {
        const pMod = await import(pPath);
        const pData = pMod.default as Paper | undefined;
        if (pData?.title) partTitles.set(part.dir, pData.title);
      }
    }
    const stitchTex = generateCompositeStitchTex(pub, {
      preamblePath,
      partPdfsDir,
      partTitles,
    });
    mkdirSync(dirname(mainOutPath), { recursive: true });
    writeFileSync(mainOutPath, stitchTex, "utf-8");
    console.log(`Built pdf-stitch main.tex for "${pub.id}" → ${mainOutPath}`);
    return 0;
  }

  const outDirIdx = args.indexOf("--out-dir");
  const outDir = resolve(
    outDirIdx >= 0 ? args[outDirIdx + 1]! : join(contentRoot, "chapters-composite", pub.id),
  );

  console.log(`Building composite publication: ${manifestPath} (${pub.id}, ${pub.parts.length} parts)`);
  console.log(`Output dir: ${outDir}`);
  console.log(`Print mode: ${printMode}${noInlineRefs ? " (inline refs disabled)" : ""}\n`);

  const result = await buildCompositePublication(manifestPath, {
    printMode,
    compactInlineRefs: !noInlineRefs,
  });

  for (const issue of result.issues) {
    const icon = issue.level === "error" ? "✗" : issue.level === "warning" ? "⚠" : "ℹ";
    console.log(`  ${icon} ${issue.message}`);
  }

  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  for (const [idx, latex] of result.chapters) {
    const slug = result.chapterSlugs.get(idx) ?? `chapter-${idx}`;
    const outPath = join(outDir, `${slug}.tex`);
    writeFileSync(outPath, latex, "utf-8");
    console.log(`  → ${outPath}`);
  }

  if (args.includes("--generate-main")) {
    const mainOutIdx = args.indexOf("--main-out");
    const mainOutPath = resolve(mainOutIdx >= 0 ? args[mainOutIdx + 1]! : "main.tex");
    const preambleIdx = args.indexOf("--preamble");
    const preamblePath = await resolvePaperPreamble(
      preambleIdx >= 0 ? args[preambleIdx + 1] : undefined,
    );
    if (!existsSync(preamblePath)) {
      console.error(
        `--generate-main needs a preamble and ${preamblePath} does not exist. ` +
          "Install the paper content adapter or pass --preamble <preamble.tex>.",
      );
      return 2;
    }
    const chaptersDirIdx = args.indexOf("--chapters-dir");
    const chaptersDir = chaptersDirIdx >= 0 ? args[chaptersDirIdx + 1]! : "chapters/";
    const bibModeIdx = args.indexOf("--bibliography-mode");
    const bibliographyMode =
      bibModeIdx >= 0
        ? (args[bibModeIdx + 1] as CompositePublicationBibliographyMode)
        : undefined;

    const mainTex = generateCompositeMainTex(pub, result, {
      preamblePath,
      chaptersDir,
      folioRoot: resolveFolioRootForComposite(manifestPath),
      bibliographyMode,
    });
    mkdirSync(dirname(mainOutPath), { recursive: true });
    writeFileSync(mainOutPath, mainTex, "utf-8");
    console.log(`\n  → main.tex: ${mainOutPath}`);

    const pre = runPreflight(mainOutPath);
    if (pre.ok) {
      console.log(
        `  → LaTeX preflight: ✓ clean (${pre.usedCount} macros, ${pre.filesScanned} files)`,
      );
    } else {
      console.log(`  → LaTeX preflight: ✗ ${pre.issues.length} issue(s)`);
      for (const iss of pre.issues.slice(0, 30)) {
        console.log(`     [${iss.check}] ${iss.message}`);
      }
    }
  }

  console.log(`\nAST validation: ${result.astValid ? "✓ pass" : "✗ fail"}`);
  const errorCount = result.issues.filter((i) => i.level === "error").length;
  console.log(
    `Issues: ${errorCount} error(s), ${result.issues.length - errorCount} warning(s)`,
  );
  return errorCount > 0 ? 1 : 0;
}

if (import.meta.main) {
  runBuildCompositeCli(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(e);
      process.exit(2);
    });
}
