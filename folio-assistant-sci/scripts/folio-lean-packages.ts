/**
 * The Lake packages of the folio that a check runs on.
 *
 * The registry in `schemas/lean-packages.ts` is empty until something fills it
 * from the folio. A command that reads it without that step scans no file and
 * reports "0 found" as if the folio were clean, so a command asks here instead,
 * and an empty answer is an error.
 *
 * @module folio-assistant-sci/scripts/folio-lean-packages
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { LeanPackage } from "../schemas/lean-packages.ts";

/** The packages in `<repoRoot>/schemas/lean-packages.ts`, or only the one named `only`. Throws when there is none. */
export async function folioLeanPackages(repoRoot: string, only?: string): Promise<readonly LeanPackage[]> {
  // declared-path-literal: the folio's own registry module, the path that folio-assistant-core's `configureFolioLeanPackages` reads.
  const path = join(repoRoot, "schemas", "lean-packages.ts");
  if (!existsSync(path)) throw new Error(`no Lean package to read: ${path} does not exist`);
  const all = ((await import(path)) as { LEAN_PACKAGES?: readonly LeanPackage[] }).LEAN_PACKAGES ?? [];
  const chosen = only ? all.filter((p) => p.name === only) : all;
  if (!chosen.length) throw new Error(`no Lean package${only ? ` named "${only}"` : ""} in ${path}; it has: ${all.map((p) => p.name).join(", ") || "none"}`);
  return chosen;
}
