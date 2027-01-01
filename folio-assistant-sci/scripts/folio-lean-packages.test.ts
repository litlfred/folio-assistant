/**
 * The Lean checks read the packages that the folio declares, and stop when it
 * declares none.
 */
import { describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const run = (script: string, cwd: string, ...args: string[]) =>
  spawnSync("bun", [resolve(import.meta.dir, `${script}.ts`), "--json", ...args], { cwd, encoding: "utf-8" });

function folio(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "folio-lean-packages-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const REGISTRY = `export const LEAN_PACKAGES = [{ name: "knots", paperDir: "paper", lakeRoot: "folio/paper/lean", lib: "Knots" }];\n`;
const WITH_PACKAGE = folio({
  "schemas/lean-packages.ts": REGISTRY,
  "folio/paper/paper.ts": "export default {};\n",
  "folio/paper/lean/Knots/A.lean": "def writhe : Nat := 0\nstructure Braid where\n  word : Nat\nclass Claim where\n  holds : 1 = 1\ninstance : Claim where\n  holds := rfl\n",
  "folio/paper/lean/Knots/B.lean": "def writhe : Nat := 1\n",
  "folio/paper/chapter/block.ts": "export default {};\n",
  "folio/paper/chapter/block.lean": "structure Braid where\n  letters : Nat\n",
});
const WITHOUT = folio({ "folio/paper/paper.ts": "export default {};\n" });

describe("the packages of the folio", () => {
  it("duplicateDecls", () => {
    expect(JSON.parse(run("check-duplicate-decls", WITH_PACKAGE).stdout)).toMatchObject({ packages: ["knots"], findings: [{ fqn: "writhe" }] });
  });
  it("mirrorDrift", () => {
    expect(JSON.parse(run("check-mirror-drift", WITH_PACKAGE).stdout).totals.drifted).toBe(1);
  });
  it("selfDischarging", () => {
    expect(JSON.parse(run("check-self-discharging-instances", WITH_PACKAGE).stdout).totals.findings).toBe(1);
  });
  it("noPackageIsAnError", () => {
    for (const script of ["check-duplicate-decls", "check-mirror-drift", "check-self-discharging-instances"]) {
      const none = run(script, WITHOUT);
      expect([none.status, none.stdout]).toEqual([64, ""]);
      expect(none.stderr).toContain("no Lean package to read");
      expect(run(script, WITH_PACKAGE, "--package", "links").stderr).toContain('no Lean package named "links"');
    }
  });
});
