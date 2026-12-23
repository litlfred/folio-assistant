/**
 * Least-privilege defaults for workflows that run on dispatch — bean
 * `folio-assistant-aso6`, litlfred/folio-assistant#2826.
 *
 * Every workflow declares a top-level `permissions`, so a job that does not
 * set its own gets a stated token. `deploy-folio.yml` and the `pyhecke*.yml`
 * workflows moved to litlfred/qou, whose folio and packages they serve;
 * `pyodide-smoke.yml` is gone.
 */
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const DIR = join(resolve(import.meta.dir, "../.."), ".github", "workflows");
interface Doc { permissions?: Record<string, string> | string }
const read = (f: string) => Bun.YAML.parse(readFileSync(join(DIR, f), "utf-8")) as Doc;

describe("every workflow declares a top-level permissions block (bean folio-assistant-aso6)", () => {
  test("no workflow in .github/workflows/ omits top-level permissions", () => {
    const missing: string[] = [];
    for (const f of readdirSync(DIR).filter((n) => /\.ya?ml$/.test(n)).sort()) {
      const doc = read(f);
      if (doc.permissions === undefined) missing.push(f);
    }
    expect(missing).toEqual([]);
  });
});

describe("sage container image is pinned by @sha256: digest (bean folio-assistant-vbhb)", () => {
  test(".mcp.json pins SAGE_DOCKER_IMAGE by sha256 digest", () => {
    const mcp = JSON.parse(readFileSync(join(resolve(import.meta.dir, "../.."), ".mcp.json"), "utf-8")) as {
      mcpServers?: { sage?: { env?: { SAGE_DOCKER_IMAGE?: string } } };
    };
    const img = mcp.mcpServers?.sage?.env?.SAGE_DOCKER_IMAGE ?? "";
    expect(img).toMatch(/^sagemath\/sagemath@sha256:[0-9a-f]{64}$/);
  });
});
