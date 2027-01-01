/**
 * Tests for the Mathlib reuse / contribute checkers. The traps they pin: a
 * block the witness does not cover, or covers at an older hash, is a warn and
 * never a pass; reuse without a Mathlib index is unknown, not absent; and each
 * axis reads only its own signals.
 */
import { test, expect, describe } from "bun:test";
import { mkdtempSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { createHash } from "crypto";
import { checkMathlibAxis, MATHLIB_QA_WITNESS_SCHEMA } from "../../pipeline/qa-checkers-mathlib.ts";

function folio(theorems: unknown[], opts: { index?: string; sha?: string; cover?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), "mlqa-"));
  mkdirSync(join(root, "blk"));
  const lean = join(root, "blk/a.lean");
  const src = "theorem t : 1 = 1 := rfl\n";
  writeFileSync(lean, src);
  const sha = opts.sha ?? createHash("sha256").update(src).digest("hex").slice(0, 12);
  const witness = join(root, "w.json");
  writeFileSync(witness, JSON.stringify({
    $schema: MATHLIB_QA_WITNESS_SCHEMA,
    reuse_index: opts.index ?? "present",
    files: opts.cover === false ? {} : { "blk/a.lean": { lean_sha: sha, theorems } },
  }));
  return { root, lean, witness };
}
const th = (o: Record<string, unknown>) => ({ theorem: "t", line: 1, signals: [], mathlib: [], reuse: null, contribute: null, ...o });

describe("checkMathlibAxis", () => {
  test("noLeanIsNa", () => {
    const { root, witness } = folio([]);
    expect(checkMathlibAxis("reuse", {}, root, witness).result).toBe("n/a");
  });
  test("cleanPasses", () => {
    const { root, lean, witness } = folio([]);
    expect(checkMathlibAxis("reuse", { lean }, root, witness).result).toBe("pass");
  });
  test("uncoveredWarns", () => {
    const { root, lean, witness } = folio([], { cover: false });
    expect(checkMathlibAxis("reuse", { lean }, root, witness).result).toBe("warn");
  });
  test("staleWarns", () => {
    const { root, lean, witness } = folio([], { sha: "000000000000" });
    const r = checkMathlibAxis("contribute", { lean }, root, witness);
    expect(r.result).toBe("warn");
    expect(r.hits[0].text).toContain("changed since");
  });
  test("noIndexMakesReuseUnknown", () => {
    const { root, lean, witness } = folio([], { index: "unknown" });
    expect(checkMathlibAxis("reuse", { lean }, root, witness).result).toBe("warn");
    expect(checkMathlibAxis("contribute", { lean }, root, witness).result).toBe("pass");
  });
  test("eachAxisReadsOnlyItsSignals", () => {
    const { root, lean, witness } = folio([th({ signals: ["pure-unplaced"] })]);
    expect(checkMathlibAxis("reuse", { lean }, root, witness).result).toBe("pass");
    expect(checkMathlibAxis("contribute", { lean }, root, witness).result).toBe("warn");
  });
  test("verdictSettlesSignal", () => {
    const { root, lean, witness } = folio([th({ signals: ["mathlib-name"], reuse: { result: "no", route: "" } })]);
    expect(checkMathlibAxis("reuse", { lean }, root, witness).result).toBe("pass");
  });
  test("openProposalWarnsWithRoute", () => {
    const { root, lean, witness } = folio([th({ reuse: { result: "yes", route: "sq_pos_of_pos" } })]);
    const r = checkMathlibAxis("reuse", { lean }, root, witness);
    expect(r.result).toBe("warn");
    expect(r.hits[0].text).toContain("sq_pos_of_pos");
  });
  test("doneIsNotOpen", () => {
    const { root, lean, witness } = folio([th({ reuse: { result: "done", route: "sq_pos_of_pos" } })]);
    expect(checkMathlibAxis("reuse", { lean }, root, witness).result).toBe("pass");
  });
});
