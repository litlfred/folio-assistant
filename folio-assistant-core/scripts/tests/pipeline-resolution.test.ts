/**
 * Pipeline scripts must be findable from a folio that does not vendor them.
 *
 * `runPipeline` resolved `content/pipeline/<script>.ts` against the FOLIO
 * only. That directory exists in the `qou` layout, where the platform was
 * vendored inside the content repo, and does not exist in anything
 * `folio_init` scaffolds. So roughly twenty-five tools — the whole QA, audit,
 * bibliography and transform surface — returned `pipeline script not found` on
 * every scaffolded folio.
 *
 * Unlike the sibling defect in `content_validate` (which reported a clean run
 * having executed nothing), this one was at least honest. But honest and inert
 * is still inert, and the fix is the same fallback.
 */
import { describe, test, expect } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { basename, join } from "path";

import {
  addPipelineDir,
  resolvePipelineScript,
  runPipeline,
} from "../../adapters/document/tools/_pipeline";
import { getRepoRoot, setRepoRoot } from "../../adapters/document/paths";
import { resolveValidateScript } from "../../adapters/document/tools/validate";

describe("resolvePipelineScript", () => {
  test("findsPlatformScript", () => {
    const p = resolvePipelineScript("qa-sweep");
    expect(p).toBeDefined();
    expect(existsSync(p!)).toBe(true);
    expect(basename(p!)).toBe("qa-sweep.ts");
  });

  test("nameWithOrWithoutTs", () => {
    expect(resolvePipelineScript("qa-sweep")).toBe(resolvePipelineScript("qa-sweep.ts"));
  });

  test("findsContentLayerScript", () => {
    // Bean `yj6r`: `build-glossary` and `codemod-refterm` moved up into
    // `folio-assistant-core/scripts/`, beside the `schemas/glossary.ts` they
    // read. They are still addressed as pipeline scripts — `glossary_check` and
    // the `refterm` transform tool name them by id — so the resolver gained a
    // third location. Without this test the move reads as a clean run: the tool
    // returns `pipeline script not found`, which is honest and inert, and no
    // gate distinguishes that from a script nobody asked for.
    const p = resolvePipelineScript("build-glossary");
    expect(p).toBeDefined();
    expect(existsSync(p!)).toBe(true);
    expect(basename(p!)).toBe("build-glossary.ts");
    expect(p!).toContain("folio-assistant-core");
  });

  test("findsContributedAdapterScript", () => {
    const dir = mkdtempSync(join(tmpdir(), "pipeline-contrib-"));
    try {
      const script = "adapter-contributed-only-1008";
      writeFileSync(join(dir, `${script}.ts`), "export {};\n");
      writeFileSync(join(dir, "build-glossary.ts"), "export {};\n");

      expect(resolvePipelineScript(script)).toBeUndefined();
      addPipelineDir(dir);
      addPipelineDir(dir); // idempotent
      expect(resolvePipelineScript(script)).toBe(join(dir, `${script}.ts`));
      // Core's copy still wins over a contributed directory.
      expect(resolvePipelineScript("build-glossary")).not.toBe(join(dir, "build-glossary.ts"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("findsDeclaredSiblingLayerScript", () => {
    const workspace = mkdtempSync(join(tmpdir(), "pipeline-layer-"));
    const prevRoot = getRepoRoot();
    try {
      const upper = join(workspace, "upper-layer-fixture");
      mkdirSync(join(upper, "pipeline"), { recursive: true });
      writeFileSync(join(upper, "upper-layer-fixture.json"), JSON.stringify({ name: "upper-layer-fixture" }));
      const script = "upper-layer-only-1008";
      writeFileSync(join(upper, "pipeline", `${script}.ts`), "export {};\n");
      writeFileSync(join(upper, "pipeline", "qa-sweep.ts"), "export {};\n");

      setRepoRoot(workspace);
      expect(resolvePipelineScript(script)).toBe(join(upper, "pipeline", `${script}.ts`));
      // Platform's copy still wins over a discovered sibling layer's pipeline/.
      expect(resolvePipelineScript("qa-sweep")).not.toBe(join(upper, "pipeline", "qa-sweep.ts"));
    } finally {
      setRepoRoot(prevRoot);
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  test("nobodyHasUndefined", () => {
    // The caller decides what absence means. Handing back a path that does not
    // exist is how `runPipeline` would spawn `bun run <missing>` and surface a
    // module-not-found instead of a clear "no such script".
    expect(resolvePipelineScript("no-such-pipeline-script-anywhere")).toBeUndefined();
  });
});

describe("runPipeline on a missing script", () => {
  test("missingReportsAbsence", () => {
    const r = runPipeline("no-such-pipeline-script-anywhere");
    expect(r.ok).toBe(false);
    expect(r.error).toBeDefined();
    // The message must say BOTH places were checked, or the reader's next move
    // is to go create the file in the folio — which is not the fix.
    expect(r.error).toContain("folio");
    expect(r.error).toContain("platform");
    // Three places are searched since bean `yj6r`; naming two of them would
    // send the reader to create the file in one of the two that are not it.
    expect(r.error).toContain("folio-assistant-core/scripts/");
  });
});

describe("content_validate shares the resolver", () => {
  test("validateSharesResolver", () => {
    // These were separate copies of the same fallback for exactly one commit.
    // Pinning the agreement is cheaper than noticing the day they diverge.
    expect(resolveValidateScript()).toBe(resolvePipelineScript("validate"));
  });
});
