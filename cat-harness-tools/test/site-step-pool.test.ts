/** cat-harness-tools#2773: site steps beside the render, their fragments and timings. */
import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { FileDigests } from "../scripts/input-hash.ts";
import { besideRenderLanes, type LaneCache, laneKey, LanePool, mergeTree, poolSize, readLaneLog, runLane, StageClock } from "../scripts/lib/site-step-pool.ts";

const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`;

describe("besideRenderLanes", () => {
  test("a bare name is a lane of one; a list is one lane", () => {
    expect(besideRenderLanes(["a", ["b", "c"]], ["a", "b", "c", "d"])).toEqual([["a"], ["b", "c"]]);
  });
  test("refuses a name that is not a site step, a name twice, an empty lane", () => {
    expect(() => besideRenderLanes(["x"], ["a"])).toThrow(/not one of the site steps/);
    expect(() => besideRenderLanes(["a", ["a"]], ["a"])).toThrow(/twice/);
    expect(() => besideRenderLanes([[]], ["a"])).toThrow(/empty lane/);
  });
});

describe("poolSize", () => {
  test("SITE_STEP_JOBS wins, 0 turns the pool off, junk is refused", () => {
    expect(poolSize({ SITE_STEP_JOBS: "3" })).toBe(3);
    expect(poolSize({ SITE_STEP_JOBS: "0" })).toBe(0);
    expect(() => poolSize({ SITE_STEP_JOBS: "-1" })).toThrow();
    expect(poolSize({})).toBeGreaterThanOrEqual(0);
  });
  test("the default is capped by CPUs and by free memory", () => {
    const GB = 1024 ** 3;
    expect(poolSize({}, { cpus: 16, memBytes: 15 * GB })).toBe(1);
    expect(poolSize({}, { cpus: 16, memBytes: 7 * GB })).toBe(0);
    expect(poolSize({}, { cpus: 4, memBytes: 64 * GB })).toBe(3);
    expect(poolSize({ SITE_STEP_GB_PER_LANE: "4" }, { cpus: 16, memBytes: 15 * GB })).toBe(3);
    expect(poolSize({ SITE_STEP_JOBS: "5" }, { cpus: 2, memBytes: 1 * GB })).toBe(5);
    expect(() => poolSize({ SITE_STEP_GB_PER_LANE: "0" })).toThrow();
  });
});

describe("mergeTree", () => {
  test("moves new trees whole, merges shared directories, replaces a file of the same path", () => {
    const d = mkdtempSync(join(tmpdir(), "merge-"));
    const site = join(d, "site");
    const frag = join(d, "frag");
    mkdirSync(join(site, "en", "paper"), { recursive: true });
    writeFileSync(join(site, "en", "paper", "index.html"), "rendered");
    writeFileSync(join(site, "en", "x.html"), "rendered");
    mkdirSync(join(frag, "en", "accuracy"), { recursive: true });
    writeFileSync(join(frag, "en", "accuracy", "index.html"), "acc");
    writeFileSync(join(frag, "en", "x.html"), "step");
    const r = mergeTree(frag, site);
    expect(r.files).toBe(2);
    expect(r.replaced).toEqual(["en/x.html"]);
    expect(readFileSync(join(site, "en", "x.html"), "utf-8")).toBe("step");
    expect(readFileSync(join(site, "en", "accuracy", "index.html"), "utf-8")).toBe("acc");
    expect(readFileSync(join(site, "en", "paper", "index.html"), "utf-8")).toBe("rendered");
    expect(existsSync(frag)).toBe(false);
  });
});

describe("runLane", () => {
  test("runs a lane's steps in order in one fragment, a later step seeing the earlier one's output", async () => {
    const d = mkdtempSync(join(tmpdir(), "lane-"));
    const clock = new StageClock();
    const cmds: Record<string, string> = {
      one: `bash -c 'mkdir -p "$1/en/lean" && echo hi > "$1/en/lean/a"; echo from-one' _`,
      two: `bash -c 'cat "$1/en/lean/a" > "$1/b"; [ "$SITE_DIR" = "$1" ]' _`,
    };
    const r = await runLane(["one", "two"], (n) => cmds[n], join(d, "fragment-0"), d, {}, clock, q);
    expect(r.failed).toBeUndefined();
    expect(readFileSync(join(d, "fragment-0", "b"), "utf-8")).toBe("hi\n");
    expect(clock.stages.map((s) => [s.label, s.ok, s.beside])).toEqual([["site: one", true, true], ["site: two", true, true]]);
  });
  test("stops at the first failing step and names it", async () => {
    const d = mkdtempSync(join(tmpdir(), "lane-"));
    const clock = new StageClock();
    const r = await runLane(["a", "b"], (n) => (n === "a" ? "exit 4 ||" : "true"), join(d, "f"), d, {}, clock, q);
    expect(r.failed).toEqual({ step: "a", status: 4 });
    expect(clock.stages.map((s) => s.label)).toEqual(["site: a"]);
  });
  test("lanes run concurrently in the pool", async () => {
    const d = mkdtempSync(join(tmpdir(), "pool-"));
    const clock = new StageClock();
    const pool = new LanePool(2);
    const t = Date.now();
    for (const [i, n] of ["x", "y"].entries()) pool.add([n], () => runLane([n], () => "sleep 1; true", join(d, `f${i}`), d, {}, clock, q));
    await pool.laneOf("x");
    await pool.laneOf("y");
    expect(Date.now() - t).toBeLessThan(1900);
  });
});

describe("readLaneLog", () => {
  test("reads step markers into timings and tags output", () => {
    const clock = new StageClock();
    const r = readLaneLog("@@lane:start s\nhello\n@@lane:end s 0 1500\n", clock);
    expect([...r.ended]).toEqual(["s"]);
    expect(clock.stages[0]).toMatchObject({ label: "site: s", ms: 1500, ok: true, beside: true });
    expect(clock.profile()[0]).toContain("profile");
  });
});

describe("lane reuse through the derive cache", () => {
  const setup = () => {
    const d = mkdtempSync(join(tmpdir(), "lane-cache-"));
    writeFileSync(join(d, "a.sh"), 'echo "$(cat in.txt)" > "$1/out.txt"; echo ran >> runs.log\n');
    writeFileSync(join(d, "in.txt"), "one\n");
    const scripts = { "site:a": "bash a.sh" };
    const cache = (io: LaneCache["io"]): LaneCache => ({ dir: join(d, "cache"), io, scripts, salt: "s", digests: new FileDigests(d) });
    const cmd = () => "bash a.sh";
    return { d, cache, cmd };
  };

  test("a lane with no declared inputs always runs, and says why", () => {
    const { d, cache } = setup();
    const k = laneKey(d, [{ st: "site:a", c: "bash a.sh" }], cache({}));
    expect("why" in k && k.why).toContain("declares no inputs");
  });

  test("the key follows the declared inputs' content and the step's own script", () => {
    const { d, cache } = setup();
    const c = cache({ "site:a": { inputs: ["in.txt"] } });
    const k1 = laneKey(d, [{ st: "site:a", c: "bash a.sh" }], c);
    writeFileSync(join(d, "in.txt"), "two\n");
    const k2 = laneKey(d, [{ st: "site:a", c: "bash a.sh" }], cache({ "site:a": { inputs: ["in.txt"] } }));
    writeFileSync(join(d, "a.sh"), 'echo changed > "$1/out.txt"\n');
    const k3 = laneKey(d, [{ st: "site:a", c: "bash a.sh" }], cache({ "site:a": { inputs: ["in.txt"] } }));
    expect("key" in k1 && "key" in k2 && "key" in k3).toBe(true);
    const keys = [k1, k2, k3].map((k) => ("key" in k ? k.key : ""));
    expect(new Set(keys).size).toBe(3);
  });

  test("an unchanged lane is put back instead of run; a changed one runs again", async () => {
    const { d, cache, cmd } = setup();
    const io = { "site:a": { inputs: ["in.txt"] } };
    const r1 = await runLane(["site:a"], cmd, join(d, "work", "fragment-a"), d, {}, new StageClock(), q, cache(io));
    expect(r1.cached).toBeUndefined();
    rmSync(join(d, "work"), { recursive: true });
    const r2 = await runLane(["site:a"], cmd, join(d, "work", "fragment-a"), d, {}, new StageClock(), q, cache(io));
    expect(r2.cached).toBe(true);
    expect(readFileSync(join(d, "work", "fragment-a", "out.txt"), "utf-8")).toBe("one\n");
    expect(readFileSync(join(d, "runs.log"), "utf-8")).toBe("ran\n");
    writeFileSync(join(d, "in.txt"), "two\n");
    rmSync(join(d, "work"), { recursive: true });
    const r3 = await runLane(["site:a"], cmd, join(d, "work", "fragment-a"), d, {}, new StageClock(), q, cache(io));
    expect(r3.cached).toBeUndefined();
    expect(readFileSync(join(d, "work", "fragment-a", "out.txt"), "utf-8")).toBe("two\n");
  });
});
