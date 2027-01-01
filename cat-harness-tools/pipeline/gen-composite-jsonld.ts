#!/usr/bin/env bun
/**
 * Generate or verify `.jsonld` Knowledge Graph siblings for {@link CompositePublication}
 * manifests declared in a folio (`folio.ts` `compilations[]` and `folio/compilations/*.ts`).
 *
 * Usage:
 *   bun run cat-harness-tools/pipeline/gen-composite-jsonld.ts                      # write
 *   bun run cat-harness-tools/pipeline/gen-composite-jsonld.ts --check              # CI gate
 *   bun run cat-harness-tools/pipeline/gen-composite-jsonld.ts --manifest <path.ts> # single manifest
 *
 * @module pipeline/gen-composite-jsonld
 * @covers folio
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { CompositePublicationSchema, FolioSchema } from "../schemas/constraints.js";
import { folioDir } from "../schemas/kg/cat-harness.js";
import { compositePublicationToJsonLd } from "../schemas/kg/composite-publication-jsonld.js";
import type { CompositePublication, Paper } from "../schemas/types.js";
import { findContentRepoRoot } from "./repo-root.js";

/** Byte-stable JSON-LD serialization matching `gen-block-jsonld.ts`. */
export function serialiseCompositeJsonLd(doc: Record<string, unknown>): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/**
 * Discover all {@link CompositePublication} manifest `.ts` paths under `folioRoot`:
 * 1. Every entry in `folio.ts` `compilations[]` (`entry.manifest ?? "compilations/<id>.ts"`).
 * 2. Every `*.ts` (excluding `*.test.ts`) in `<folioRoot>/compilations/`.
 */
export async function discoverCompositeManifests(folioRoot: string): Promise<string[]> {
  const paths = new Set<string>();
  const folioManifestPath = join(folioRoot, "folio.ts");
  if (existsSync(folioManifestPath)) {
    const mod = await import(resolve(folioManifestPath));
    const parsed = FolioSchema.safeParse(mod.default);
    if (parsed.success && parsed.data.compilations) {
      for (const comp of parsed.data.compilations) {
        const rel = comp.manifest ?? join("compilations", `${comp.id}.ts`);
        paths.add(resolve(folioRoot, rel));
      }
    }
  }
  const compilationsDir = join(folioRoot, "compilations");
  if (existsSync(compilationsDir)) {
    for (const entry of readdirSync(compilationsDir).sort()) {
      if (entry.endsWith(".ts") && !entry.endsWith(".test.ts")) {
        paths.add(resolve(compilationsDir, entry));
      }
    }
  }
  return [...paths].sort();
}

export interface GenerateCompositeJsonLdOptions {
  /** Verify existing `.jsonld` siblings without writing. */
  check?: boolean;
  /** Explicit manifest paths; when omitted, discovered from `folioRoot`. */
  manifests?: string[];
  /** Override `@base` IRI in emitted `@context`. */
  base?: string;
}

export interface GenerateCompositeJsonLdResult {
  written: string[];
  unchanged: string[];
  stale: string[];
  errors: string[];
}

/**
 * Load, validate, and emit (or `--check`) `.jsonld` siblings for composite
 * publications under `folioRoot`.
 */
export async function generateCompositeJsonLd(
  folioRoot: string,
  opts: GenerateCompositeJsonLdOptions = {},
): Promise<GenerateCompositeJsonLdResult> {
  const manifests = opts.manifests
    ? opts.manifests.map((m) => resolve(m))
    : await discoverCompositeManifests(folioRoot);

  const written: string[] = [];
  const unchanged: string[] = [];
  const stale: string[] = [];
  const errors: string[] = [];

  for (const manifestPath of manifests) {
    if (!existsSync(manifestPath)) {
      errors.push(`Composite publication manifest not found: ${manifestPath}`);
      continue;
    }
    let pub: CompositePublication;
    try {
      const mod = await import(manifestPath);
      pub = CompositePublicationSchema.parse(mod.default) as CompositePublication;
    } catch (e) {
      errors.push(
        `Invalid composite publication manifest ${manifestPath}: ${e instanceof Error ? e.message : String(e)}`,
      );
      continue;
    }

    const partTitles = new Map<string, string>();
    let missingMember = false;
    for (const part of pub.parts) {
      const candidateRoots = [folioRoot, dirname(manifestPath), resolve(dirname(manifestPath), "..")];
      let foundPaperPath: string | undefined;
      for (const candidate of candidateRoots) {
        const p = join(candidate, part.dir, `${part.dir}.ts`);
        if (existsSync(p)) {
          foundPaperPath = p;
          break;
        }
      }
      if (!foundPaperPath) {
        missingMember = true;
        errors.push(
          `Composite publication "${pub.id}" references missing member paper "${part.dir}" (expected <folio>/${part.dir}/${part.dir}.ts)`,
        );
        continue;
      }
      if (!part.title) {
        try {
          const pMod = await import(resolve(foundPaperPath));
          const pData = pMod.default as Paper | undefined;
          if (pData?.title) partTitles.set(part.dir, pData.title);
        } catch {
          // Keep unresolved title optional if member manifest fails import here
        }
      }
    }
    if (missingMember) continue;

    const doc = compositePublicationToJsonLd(pub, {
      base: opts.base,
      partTitles,
    });
    const next = serialiseCompositeJsonLd(doc);
    const outPath = manifestPath.replace(/\.ts$/, ".jsonld");
    const prev = existsSync(outPath) ? readFileSync(outPath, "utf-8") : undefined;

    if (prev === next) {
      unchanged.push(outPath);
      continue;
    }
    if (opts.check) {
      stale.push(outPath);
      continue;
    }
    writeFileSync(outPath, next, "utf-8");
    written.push(outPath);
  }

  return { written, unchanged, stale, errors };
}

async function runCli(): Promise<number> {
  const argv = process.argv.slice(2);
  const check = argv.includes("--check");
  const manifestIdx = argv.indexOf("--manifest");
  const explicitManifest = manifestIdx >= 0 ? argv[manifestIdx + 1] : undefined;

  let folioRoot: string | undefined;
  try {
    const repoRoot = findContentRepoRoot();
    folioRoot = folioDir(repoRoot);
  } catch {
    folioRoot = undefined;
  }

  if ((!folioRoot || !existsSync(folioRoot)) && !explicitManifest) {
    console.log(
      "gen-composite-jsonld: no folio/ directory — nothing to generate.",
    );
    return 0;
  }

  const res = await generateCompositeJsonLd(folioRoot ?? process.cwd(), {
    check,
    manifests: explicitManifest ? [explicitManifest] : undefined,
  });

  for (const err of res.errors) {
    console.error(`gen-composite-jsonld error: ${err}`);
  }
  if (res.errors.length > 0) return 1;

  if (check) {
    if (res.stale.length > 0) {
      console.error(
        `${res.stale.length} composite publication .jsonld sibling(s) are stale or missing:\n` +
          res.stale.map((p) => `  ${p}`).join("\n"),
      );
      return 1;
    }
    console.log(
      `gen-composite-jsonld --check: ${res.unchanged.length} composite publication sibling(s) up to date.`,
    );
    return 0;
  }

  console.log(
    `gen-composite-jsonld: ${res.written.length} written, ${res.unchanged.length} unchanged.`,
  );
  return 0;
}

if (import.meta.main) {
  runCli()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(e);
      process.exit(2);
    });
}
