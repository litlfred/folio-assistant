/**
 * Site steps that run beside the Jekyll render, and the build's per-step timings
 * (cat-harness-tools#2773; owner, 2026-12-29: "Can we have the PDF run concurrently?
 * What about some of the other processes as well … they should all be layers upon
 * the published knowledge graph", and "also profile how we can save time").
 *
 * `jekyll build --destination` empties the site directory, so a site step that
 * writes into it has to wait for the render. A step that reads nothing of the
 * rendered site need not: it writes into a FRAGMENT directory of its own while
 * Jekyll renders, and the runner merges the fragment into the site at the point
 * the step used to run, so every later step (relink, the rail, the search split,
 * the link check) sees exactly what it saw before.
 *
 * A recipe declares those steps in `site.build.besideRender`: a step name, or a
 * list of names that run in order in ONE fragment (a lane), for a step that reads
 * an earlier step's output (an API page that links into the Lean render).
 *
 * @covers none — a build helper: it runs and times declared steps and judges no graph
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { availableParallelism, freemem } from "node:os";
import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { commitStaged, hasEntry, restoreOutputs, stageOutputs, writerKey } from "../derive-cache.ts";
import { entryFiles, expandGlobs, type FileDigests, TRACKED, trackedTreeDigest } from "../input-hash.ts";

/** One timed stage of the build. */
export interface StageTime {
  label: string;
  ms: number;
  /** Ran beside the render (in a lane), so its time overlapped the render's. */
  beside: boolean;
  ok: boolean;
}

/** The build's stage timings, in the order the stages ended. */
export class StageClock {
  readonly stages: StageTime[] = [];
  private readonly t0 = Date.now();

  /** Record a stage and print its time on one line. */
  record(label: string, ms: number, ok: boolean, beside = false): void {
    this.stages.push({ label, ms, ok, beside });
    console.log(`${ok ? "✓" : "✗"} ${label} — ${formatMs(ms)}${beside ? " (beside the render)" : ""}`);
  }

  /** The profile printed at the end of a build: the longest stages and the wall time. */
  profile(top = 15): string[] {
    const wall = Date.now() - this.t0;
    const serial = this.stages.filter((s) => !s.beside).reduce((a, s) => a + s.ms, 0);
    const beside = this.stages.filter((s) => s.beside).reduce((a, s) => a + s.ms, 0);
    const rows = [...this.stages].sort((a, b) => b.ms - a.ms).slice(0, top);
    const w = Math.max(5, ...rows.map((r) => r.label.length));
    return [
      `▶ profile: ${formatMs(wall)} wall; ${formatMs(serial)} in serial stages, ${formatMs(beside)} in steps beside the render`,
      ...rows.map((r) => `  ${r.label.padEnd(w)}  ${formatMs(r.ms).padStart(9)}  ${pct(r.ms, wall)}${r.beside ? "  (beside)" : ""}${r.ok ? "" : "  FAILED"}`),
    ];
  }
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const m = Math.floor(ms / 60_000);
  return `${m} min ${Math.round((ms % 60_000) / 1000)} s`;
}

function pct(ms: number, wall: number): string {
  return wall > 0 ? `${((100 * ms) / wall).toFixed(0).padStart(3)}%` : "";
}

/**
 * The declared `besideRender` lanes, checked against the site steps: every name a
 * site step, none twice. A bare name is a lane of one.
 */
export function besideRenderLanes(declared: ReadonlyArray<string | readonly string[]> | undefined, siteSteps: readonly string[], where = "site.build.besideRender"): string[][] {
  if (declared === undefined) return [];
  const lanes = declared.map((e) => (typeof e === "string" ? [e] : [...e]));
  const seen = new Set<string>();
  for (const lane of lanes) {
    if (lane.length === 0) throw new Error(`${where}: an empty lane`);
    for (const n of lane) {
      if (!siteSteps.includes(n)) throw new Error(`${where}: ${n} is not one of the site steps (${siteSteps.join(", ") || "none"})`);
      if (seen.has(n)) throw new Error(`${where}: ${n} is named twice`);
      seen.add(n);
    }
  }
  return lanes;
}

/**
 * The memory a lane may use is unknown, so the default pool is capped by free
 * memory as well as by CPUs: one lane per `SITE_STEP_GB_PER_LANE` GB (default 8)
 * of available memory. A 15 GB container ran out of memory with one lane per CPU
 * beside the render (qou#21628), so below 8 GB free the pool is off.
 */
export function availableMemoryBytes(): number {
  try {
    const m = /^MemAvailable:\s+(\d+)\s+kB/m.exec(readFileSync("/proc/meminfo", "utf8"));
    if (m) return Number(m[1]) * 1024;
  } catch { /* not Linux: fall back to the OS figure */ }
  return freemem();
}

/**
 * How many lanes run at once: `SITE_STEP_JOBS` when set (0 turns the pool off:
 * every step runs after the render, in order, into the site as before), else the
 * smaller of the CPU count less one for the render and one lane per
 * `SITE_STEP_GB_PER_LANE` GB of available memory (which can be 0).
 */
export function poolSize(
  env: Record<string, string | undefined> = process.env,
  host: { cpus?: number; memBytes?: number } = {},
): number {
  const v = env.SITE_STEP_JOBS;
  if (v !== undefined && v !== "") {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) throw new Error(`SITE_STEP_JOBS must be a whole number, not ${JSON.stringify(v)}`);
    return n;
  }
  const g = env.SITE_STEP_GB_PER_LANE;
  const gb = g === undefined || g === "" ? 8 : Number(g);
  if (!(gb > 0)) throw new Error(`SITE_STEP_GB_PER_LANE must be a positive number, not ${JSON.stringify(g)}`);
  const byCpu = Math.max(1, (host.cpus ?? availableParallelism()) - 1);
  const byMem = Math.floor((host.memBytes ?? availableMemoryBytes()) / (gb * 1024 ** 3));
  return Math.min(byCpu, byMem);
}

/**
 * Move every file of `from` into `into`, a file of `from` replacing one of the
 * same path (as the step, run after the render, would have). A directory `into`
 * lacks is moved whole. Returns the files moved and those that replaced one.
 * `from` is removed.
 */
export function mergeTree(from: string, into: string): { files: number; replaced: string[] } {
  let files = 0;
  const replaced: string[] = [];
  const count = (p: string): number => (lstatSync(p).isDirectory() ? readdirSync(p).reduce((a, e) => a + count(join(p, e)), 0) : 1);
  const walk = (src: string, dst: string, rel: string): void => {
    mkdirSync(dst, { recursive: true });
    for (const e of readdirSync(src)) {
      const s = join(src, e);
      const d = join(dst, e);
      const r = rel ? `${rel}/${e}` : e;
      const sIsDir = lstatSync(s).isDirectory();
      if (!existsSync(d)) {
        files += count(s);
        try {
          renameSync(s, d);
        } catch {
          // Another filesystem: copy.
          if (sIsDir) walk(s, d, r);
          else copyFileSync(s, d);
        }
      } else if (sIsDir && lstatSync(d).isDirectory()) walk(s, d, r);
      else {
        rmSync(d, { recursive: true, force: true });
        files += count(s);
        replaced.push(r);
        renameSync(s, d);
      }
    }
  };
  if (existsSync(from)) walk(from, into, "");
  rmSync(from, { recursive: true, force: true });
  return { files, replaced };
}

/** The result of one lane. */
export interface LaneResult {
  lane: string[];
  fragment: string;
  /** Its output was the cached fragment of an earlier build with the same inputs; no step ran. */
  cached?: boolean;
  /** The first step that failed, with its exit, if one did; the lane stops there. */
  failed?: { step: string; status: number | null };
}

/**
 * Run a lane's steps in order, each as `<command> <fragment>` in `cwd`, as ONE
 * shell process whose output goes to `<fragment>.log`, not a pipe: the runner's
 * own serial steps are `spawnSync`, which stops Node's event loop, and a pipe
 * nobody drains would stop the lane once it filled. The log is printed, each
 * line tagged with its step, when the lane ends; each step's time is read from
 * the markers the shell writes around it. `SITE_DIR` is the fragment, so a step
 * that reads it writes where it is merged from.
 */
export function runLane(lane: readonly string[], command: (step: string) => string | undefined, fragment: string, cwd: string, env: Record<string, string>, clock: StageClock, quote: (s: string) => string, cache?: LaneCache): Promise<LaneResult> {
  mkdirSync(fragment, { recursive: true });
  const steps = lane.flatMap((st) => {
    const c = command(st);
    return c === undefined ? [] : [{ st, c }];
  });
  const writer = laneWriter(lane);
  const k = cache ? laneKey(cwd, steps, cache) : undefined;
  const key = k !== undefined && "key" in k ? k.key : undefined;
  if (k !== undefined && "why" in k) console.log(`  ${writer} runs: ${k.why}`);
  if (key !== undefined) {
    const t = Date.now();
    if (restoreLane(cache!, writer, key, fragment)) {
      clock.record(`site: ${lane.join(" → ")} (reused ${key.slice(0, 12)}: inputs unchanged)`, Date.now() - t, true, true);
      return Promise.resolve({ lane: [...lane], fragment, cached: true });
    }
    console.log(`  ${writer} runs: no result recorded for ${key.slice(0, 12)}`);
  }
  const script = steps
    .map(({ st, c }) => `echo ${MARK}start ${quote(st)}; t=$(date +%s%3N); ( ${c} ${quote(fragment)} ); rc=$?; echo ${MARK}end ${quote(st)} $rc $(( $(date +%s%3N) - t )); [ "$rc" = 0 ] || exit "$rc"`)
    .join("\n");
  console.log(`▶ beside the render: ${steps.map((x) => x.st).join(" → ") || "(every step skipped)"} into ${fragment}`);
  const log = `${fragment}.log`;
  return new Promise((done) => {
    const fd = openSync(log, "w");
    const p = spawn("bash", ["-c", script || "true"], { cwd, env: { ...process.env, ...env, SITE_DIR: fragment }, stdio: ["ignore", fd, fd] });
    closeSync(fd);
    const finish = (code: number | null): void => {
      const r = readLaneLog(existsSync(log) ? readFileSync(log, "utf-8") : "", clock);
      rmSync(log, { force: true });
      const failed = r.failed ?? (code === 0 ? undefined : { step: steps.map((x) => x.st).find((x) => !r.ended.has(x)) ?? lane[0]!, status: code });
      if (!failed && key !== undefined) storeLane(cache!, writer, key, fragment);
      done({ lane: [...lane], fragment, ...(failed ? { failed } : {}) });
    };
    p.on("error", () => finish(null));
    p.on("close", (code) => finish(code));
  });
}

const MARK = "@@lane:";

/**
 * Reuse of a lane's output between builds, through the derive cache
 * (`derive-cache.ts`, issue #400) that `derive:publish` keeps its writers'
 * results in: the same store, the same entry format, the same `--no-cache` /
 * `CI` switch. Until this, the instance site build ran every site step from
 * scratch on every build; `derive:publish` was incremental and the site
 * steps of a layer's own site never were.
 *
 * What a step reads is DECLARED, where every other task's is: `taskIo.<step>.inputs`
 * in the layer's `<instance>.json` (`task-io.ts`). The key is the declared
 * inputs' content, the files the step's command runs (`entryFiles`), the
 * commands themselves, the declarations, and {@link LaneCache.salt}.
 *
 * Unlike `derive:publish`, the key is not the AUDITED fingerprint
 * (`input-hash.ts` `fingerprint`): that audits a TypeScript closure for what
 * it reads from the environment, the clock and the network, and a site step is
 * usually a shell script, which it cannot audit. So a reused lane is evidence,
 * not proof, exactly as a skipped writer without an audited closure is
 * (`writer-cone.ts`); a declaration that misses an input makes a stale page,
 * and `--no-cache` is the remedy. A lane any of whose steps declares no inputs
 * always runs.
 */
export interface LaneCache {
  /** The derive cache directory (`cacheDirOf`). */
  dir: string;
  /** The checkout's task declarations (`collectTaskIo`). */
  io: Readonly<Record<string, { inputs?: readonly string[] | undefined }>>;
  /** The checkout's package.json scripts, to find the files each step runs. */
  scripts: Readonly<Record<string, string>>;
  /** What else the output depends on: the runner's commit, the site's base URL. */
  salt: string;
  digests: FileDigests;
}

/** The derive-cache writer name a lane is stored under. */
export const laneWriter = (lane: readonly string[]): string => `site-lane:${lane.join("+")}`;

/** The lane's key, or why it cannot be reused. */
export function laneKey(root: string, steps: ReadonlyArray<{ st: string; c: string }>, cache: LaneCache): { key: string } | { why: string } {
  if (steps.length === 0) return { why: "no step to run" };
  const h = createHash("sha256");
  h.update(`site-lane 1\n${cache.salt}\n`);
  const files = new Set<string>();
  for (const { st, c } of steps) {
    const inputs = cache.io[st]?.inputs;
    if (inputs === undefined || inputs.length === 0) return { why: `${st} declares no inputs (taskIo.${st}.inputs)` };
    h.update(`step ${st}\0${c}\0${JSON.stringify(inputs)}\n`);
    if (inputs.includes(TRACKED)) {
      cache.digests.tree ??= trackedTreeDigest(root, cache.digests);
      if ("undetermined" in cache.digests.tree) return { why: cache.digests.tree.undetermined };
      h.update(`tree ${cache.digests.tree.hash}\n`);
    }
    const declared = expandGlobs(root, inputs.filter((g) => g !== TRACKED));
    if ("undetermined" in declared) return { why: `${st}: ${declared.undetermined}` };
    for (const f of declared.files) files.add(f);
    const runs = entryFiles(root, cache.scripts, st);
    if (runs === undefined) return { why: `${st} does not resolve to script files` };
    for (const f of runs) files.add(f);
  }
  for (const f of [...files].sort()) h.update(`${f}\0${cache.digests.digest(f)}\n`);
  return { key: writerKey(laneWriter(steps.map((s) => s.st)), h.digest("hex"), "") };
}

/** Put a lane's stored output back into `fragment`; false when nothing is stored under the key. */
function restoreLane(cache: LaneCache, writer: string, key: string, fragment: string): boolean {
  if (!hasEntry(cache.dir, writer, key)) return false;
  return restoreOutputs(cache.dir, writer, key, dirname(fragment), []);
}

/** Store a finished lane's output under its key, replacing the lane's older entry. Never fails the build. */
function storeLane(cache: LaneCache, writer: string, key: string, fragment: string): void {
  try {
    commitStaged(cache.dir, writer, key, stageOutputs(cache.dir, writer, key, dirname(fragment), [`${basename(fragment)}/`], []));
  } catch (e) {
    console.log(`  (${writer}: not stored in the derive cache: ${(e as Error).message})`);
  }
}

/** Print a lane's log, each line tagged with its step, and record each step's time. */
export function readLaneLog(text: string, clock: StageClock): { ended: Set<string>; failed?: { step: string; status: number | null } } {
  let cur = "";
  const ended = new Set<string>();
  let failed: { step: string; status: number | null } | undefined;
  for (const l of text.split("\n")) {
    if (l.startsWith(`${MARK}start `)) {
      cur = l.slice(MARK.length + 6);
      console.log(`▶ site: ${cur} (beside the render)`);
    } else if (l.startsWith(`${MARK}end `)) {
      const [st, rc, ms] = l.slice(MARK.length + 4).split(" ");
      ended.add(st!);
      clock.record(`site: ${st}`, Number(ms), rc === "0", true);
      if (rc !== "0") failed = { step: st!, status: Number(rc) };
      cur = "";
    } else if (l !== "") console.log(cur ? `[${cur}] ${l}` : l);
  }
  return { ended, ...(failed ? { failed } : {}) };
}

/**
 * A pool that starts lanes up to `size` at a time and hands back each lane's
 * result by the name of any of its steps.
 */
export class LanePool {
  private readonly results = new Map<string, Promise<LaneResult>>();
  private running = 0;
  private readonly queue: Array<() => void> = [];

  constructor(private readonly size: number) {}

  /** Queue a lane; it starts when a slot is free. */
  add(lane: readonly string[], start: () => Promise<LaneResult>): void {
    const p = new Promise<LaneResult>((resolveLane) => {
      const go = (): void => {
        this.running++;
        start().then(
          (r) => {
            this.running--;
            this.queue.shift()?.();
            resolveLane(r);
          },
          (e: unknown) => {
            this.running--;
            this.queue.shift()?.();
            resolveLane({ lane: [...lane], fragment: "", failed: { step: `${lane[0]} (${(e as Error).message})`, status: null } });
          },
        );
      };
      if (this.running < this.size) go();
      else this.queue.push(go);
    });
    for (const st of lane) this.results.set(st, p);
  }

  /** The lane holding `step`, or undefined when it runs in order after the render. */
  laneOf(step: string): Promise<LaneResult> | undefined {
    return this.results.get(step);
  }

  /** Every lane, settled: a failed render still waits for them, so none is left writing. */
  async settle(): Promise<void> {
    await Promise.allSettled([...new Set(this.results.values())]);
  }
}
