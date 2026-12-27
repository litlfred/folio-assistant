import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inStore, leanPackages, missingViewers, packageRoots, placeholderPage } from "./lean-subkgs.ts";

const TOML = (s: string) => (Bun as unknown as { TOML: { parse(s: string): Record<string, unknown> } }).TOML.parse(s);

function folio(): string {
  const root = mkdtempSync(join(tmpdir(), "lean-subkgs-"));
  for (const [dir, lib] of [["folio/a/lean", "A"], ["folio/b/lean", "B"]] as const) {
    mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, dir, "lakefile.toml"), `name = "x"\n[[lean_lib]]\nname = "${lib}"\nglobs = ["${lib}.+"]\n`);
  }
  return root;
}
const rootLake = TOML(`[[require]]\nname = "mathlib"\ngit = "https://example"\n[[require]]\nname = "pa"\npath = "folio/a/lean"\n[[require]]\nname = "pb"\npath = "folio/b/lean"\n`);
const viewer = (path: string, ref: string) => ({ path, graphTypologies: ["lean"], coverage: { visualiser: [{ ref, title: `Lean: ${path}` }] } });

describe("leanSubkgs", () => {
  test("rootsAreLibNamesAndGlobHeads", () => {
    expect(packageRoots(TOML(`[[lean_lib]]\nname = "QOU"\nglobs = ["QOU.+", "MathlibExt.+"]\n`))).toEqual(["MathlibExt", "QOU"]);
  });

  test("localPackagesListedRemoteSkipped", () => {
    const pkgs = leanPackages(folio(), rootLake, { directories: [viewer("folio/a/lean/", "en/lean/pa/index.html"), viewer("folio/b/lean", "en/lean/pb/index.html")] });
    expect(pkgs.map((p) => [p.name, p.route])).toEqual([["pa", "en/lean/pa"], ["pb", "en/lean/pb"]]);
  });

  test("missingViewerNamedWithRoute", () => {
    const pkgs = leanPackages(folio(), rootLake, { directories: [viewer("folio/a/lean/", "en/lean/pa/index.html")] });
    const miss = missingViewers(pkgs, "inst.json");
    expect(miss).toHaveLength(1);
    expect(miss[0]).toContain("pb (folio/b/lean/)");
    expect(miss[0]).toContain("en/lean/pb/index.html");
  });

  test("noLeanTypologyIsNoViewer", () => {
    const d = { ...viewer("folio/a/lean/", "en/lean/pa/index.html"), graphTypologies: ["content"] };
    expect(missingViewers(leanPackages(folio(), rootLake, { directories: [d] }), "i").length).toBe(2);
  });

  test("storeMembershipByRootPrefix", () => {
    const p = { name: "pa", dir: "folio/a/lean/", roots: ["A"] };
    expect(inStore(p, ["A.Foo"])).toBe(true);
    expect(inStore(p, ["AB.Foo"])).toBe(false);
  });

  test("placeholderSaysStoreBehind", () => {
    const html = placeholderPage({ name: "pa", dir: "folio/a/lean/", roots: ["A"], route: "en/lean/pa" }, "https://github.com/o/r/tree/s/folio/a/lean/");
    expect(html).toContain("has not been rendered since");
    expect(html).toContain('href="https://github.com/o/r/tree/s/folio/a/lean/"');
  });
});
