/**
 * `resolveLeanFile` follows a block's `lean.ref` into the Lean library tree
 * for ANY package prefix. It accepted only `qou:` until 2026-09-30, so in every
 * other folio a proof kept in the library (rather than a sibling `.lean`) was
 * never found: `build.ts` then left the ∀ margin mark, and the `\leanok` a
 * generated blueprint reads from it, on the hand-set status
 * (folio-assistant#1492).
 */

import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { leanFileStatus, resolveLeanFile } from "../lean-coverage";

const dir = mkdtempSync(join(tmpdir(), "lean-resolve-"));
const leanRoot = join(dir, "lean");
mkdirSync(join(leanRoot, "Demo", "Algebra"), { recursive: true });
const lib = join(leanRoot, "Demo", "Algebra", "Groups.lean");
writeFileSync(lib, "theorem lagrange : 1 = 1 := rfl\n");
const ts = join(dir, "thm-lagrange.ts"); // no sibling .lean
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("resolveLeanFile follows lean.ref for any package", () => {
  test("nonQouPrefixResolvesToLibrary", () => {
    const src = `export default theorem({ label: "thm:lagrange", lean: { ref: "demo:Demo.Algebra.Groups.lagrange" } });`;
    expect(resolveLeanFile(ts, src, leanRoot)).toBe(lib);
    expect(leanFileStatus(lib).validation).toBe("leanok");
  });

  test("qouPrefixStillResolves", () => {
    const src = `export default theorem({ label: "thm:lagrange", lean: { ref: "qou:Demo.Algebra.Groups.lagrange" } });`;
    expect(resolveLeanFile(ts, src, leanRoot)).toBe(lib);
  });

  test("declFoundAnywhereInTree", () => {
    const root = join(dir, "other");
    mkdirSync(root);
    const file = join(root, "Rings.lean");
    writeFileSync(file, "-- theorem absent\n\n  noncomputable def outer.inner := 1\ntheorem prime' : 1 = 1 := rfl\n");
    const at = (decl: string) => resolveLeanFile(ts, `lean: { ref: "demo:Demo.Moved.${decl}" }`, root);
    expect([at("outer"), at("prime")]).toEqual([file, file]);
    expect([at("inner"), at("absent"), at("pri")]).toEqual([null, null, null]);
  });
});

describe("the block-status-overlay slot overlays live Lean status (bean saqd)", () => {
  test("overlayTakesStatusFromResolvedLean", async () => {
    const { overlayBlockStatus } = await import("../../pipeline/lean-status-overlay");
    // The overlay resolves under <paperDir>/lean; `dir` is the paper here.
    writeFileSync(ts, `export default theorem({ label: "thm:lagrange", lean: { ref: "demo:Demo.Algebra.Groups.lagrange" } });`);
    const block = { kind: "theorem", label: "thm:lagrange", lean: { ref: "demo:Demo.Algebra.Groups.lagrange", validation: "not_checked" } };
    overlayBlockStatus(block as never, ts, dir);
    expect(block.lean).toMatchObject({ sorryFree: true, validation: "leanok" });
  });

  test("overlayKeepsStrongerVerdictSkipsBare", async () => {
    const { overlayBlockStatus } = await import("../../pipeline/lean-status-overlay");
    writeFileSync(ts, `export default theorem({ label: "thm:lagrange", lean: { ref: "demo:Demo.Algebra.Groups.lagrange" } });`);
    const ci = { kind: "theorem", label: "thm:lagrange", lean: { ref: "demo:Demo.Algebra.Groups.lagrange", validation: "stub" } };
    overlayBlockStatus(ci as never, ts, dir);
    expect(ci.lean.validation).toBe("stub");
    const bare = { kind: "remark", label: "rem:x" };
    overlayBlockStatus(bare as never, ts, dir);
    expect(bare).toEqual({ kind: "remark", label: "rem:x" });
  });
});
