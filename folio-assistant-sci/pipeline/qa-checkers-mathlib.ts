/**
 * The QA checkers for criteria `lean-mathlib-reuse` and
 * `lean-mathlib-contribute`: for each content block's Lean sibling, can its
 * proofs use a Mathlib result instead of re-proving it, and is any of it
 * general mathematics that belongs upstream?
 *
 * Both read one witness (`lean-mathlib-qa-witness/v1`, at
 * `<site dir>/audits/lean-mathlib-qa.witness.json`), written by the folio's
 * own audit (in qou, `scripts/lean-mathlib-qa-audit.py --witness`). The
 * witness lists, per `.lean` file and its sha256 prefix, the theorems a
 * signal flagged and the reviewer's verdict on each, if a current one exists.
 * The checkers need no Mathlib tree.
 *
 * They WARN and never fail. A signal (a shared Mathlib name, a file that
 * imports only upstream libraries) is a candidate, not a verdict: a name is
 * often borrowed for a different statement. A block the witness does not
 * cover, or covers at an older hash, is a `warn` too, never a pass.
 *
 * Skill: lean-mathlib-qa-audit (qou, skills/local/lean-mathlib-qa-audit.md).
 *
 * @module folio-assistant-sci/pipeline/qa-checkers-mathlib
 */
import { existsSync, readFileSync } from "fs";
import { join, relative, resolve } from "path";

import type { CheckerPaths, CheckerResult } from "../../cat-harness-tools/schemas/sdlc/block-qa.ts";
import { siteDirFor } from "../../cat-harness-tools/schemas/kg/cat-harness.js";
import { hashFile } from "../../cat-harness-tools/pipeline/qa-utils.ts";
import { findContentRepoRoot } from "../../cat-harness-tools/pipeline/repo-root.ts";

export const MATHLIB_QA_WITNESS_SCHEMA = "lean-mathlib-qa-witness/v1";

type Axis = "reuse" | "contribute";
interface Verdict {
  result: "no" | "yes" | "done" | "unsure";
  route: string;
}
interface WitnessTheorem {
  theorem: string;
  line: number;
  signals: string[];
  mathlib: string[];
  reuse: Verdict | null;
  contribute: Verdict | null;
}
export interface MathlibQaWitness {
  $schema: string;
  generated_at?: string;
  mathlib_rev?: string;
  reuse_index: "present" | "unknown";
  files: Record<string, { lean_sha: string; theorems: WitnessTheorem[] }>;
}

/** The signals that bear on each axis; the rest belong to the other one. */
const AXIS_SIGNALS: Record<Axis, string[]> = {
  reuse: ["mathlib-fqn", "mathlib-name"],
  contribute: ["pure-unplaced", "untagged-tierA"],
};

/** The witness path for a folio: beside the other audit witnesses. */
export function mathlibQaWitnessPath(root: string): string {
  return join(root, siteDirFor(root), "audits/lean-mathlib-qa.witness.json");
}

const cache = new Map<string, MathlibQaWitness | null>();
function loadWitness(path: string): MathlibQaWitness | null {
  if (cache.has(path)) return cache.get(path)!;
  let w: MathlibQaWitness | null = null;
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf-8"));
      if (parsed?.$schema === MATHLIB_QA_WITNESS_SCHEMA && parsed.files) w = parsed;
    } catch {
      w = null;
    }
  }
  cache.set(path, w);
  return w;
}

const RERUN =
  "run the folio's Mathlib QA audit with `--witness <site dir>/audits/lean-mathlib-qa.witness.json` " +
  "(in qou: `python3 scripts/lean-mathlib-qa-audit.py --witness docs/audits/lean-mathlib-qa.witness.json`) " +
  "and commit the witness";
const ADJUDICATE =
  "read the statement against the Mathlib declaration, then record a verdict with evidence " +
  "(in qou: `scripts/lean-mathlib-qa-audit.py --record`) and regenerate the witness";

/**
 * One axis of the Mathlib QA. `n/a` without a Lean sibling; `warn` when the
 * witness is missing, stale or silent on the block, or when the reuse index
 * was not built; otherwise one hit per theorem with an open proposal (verdict
 * `yes`) or with a signal no current verdict settles, and `pass` when there
 * is none.
 */
export function checkMathlibAxis(
  axis: Axis,
  paths: CheckerPaths,
  root: string = findContentRepoRoot(),
  witnessPath: string = mathlibQaWitnessPath(root),
): CheckerResult {
  const lean = paths.lean;
  if (!lean || !existsSync(lean)) return { result: "n/a", hits: [], notes: "no Lean sibling" };
  const witness = loadWitness(witnessPath);
  const rel = relative(root, resolve(lean));
  if (!witness) {
    return {
      result: "warn",
      hits: [{ file: lean, line: 1, text: `no Mathlib QA witness at ${relative(root, witnessPath)}: ${RERUN}` }],
      notes: `The block has Lean and no witness exists to check it against. To clear it, ${RERUN}.`,
    };
  }
  const entry = witness.files[rel];
  if (!entry) {
    return {
      result: "warn",
      hits: [{ file: lean, line: 1, text: `the Mathlib QA witness does not cover this Lean file: ${RERUN}` }],
      notes: `Not checked: the witness of ${witness.generated_at ?? "unknown date"} predates this block. To clear it, ${RERUN}.`,
    };
  }
  const sha = hashFile(lean);
  if (sha !== entry.lean_sha) {
    return {
      result: "warn",
      hits: [{ file: lean, line: 1, text: `the Lean changed since the witness was written (${entry.lean_sha} → ${sha}): ${RERUN}` }],
      notes: `Stale: the witness checked an earlier version of this Lean file. To clear it, ${RERUN}.`,
    };
  }
  if (axis === "reuse" && witness.reuse_index !== "present") {
    return {
      result: "warn",
      hits: [{ file: lean, line: 1, text: `reuse was not checked: the witness was built without a Mathlib source tree: ${RERUN}` }],
      notes: "Reuse unknown, not absent: the audit had no Mathlib names to compare against.",
    };
  }
  const mine = AXIS_SIGNALS[axis];
  const open = entry.theorems.filter((t) => t[axis]?.result === "yes");
  const unsettled = entry.theorems.filter(
    (t) => !t[axis] && t.signals.some((s) => mine.includes(s)),
  );
  const done = entry.theorems.filter((t) => t[axis]?.result === "done").length;
  const metrics = { open: open.length, unreviewed: unsettled.length, done };
  if (!open.length && !unsettled.length) return { result: "pass", hits: [], metrics };
  // Convention `actionable-check-message` (cat-harness): name the line, the
  // signal or proposal, and what clears it.
  const verb = axis === "reuse" ? "use" : "move upstream to";
  return {
    result: "warn",
    metrics,
    hits: [
      ...open.map((t) => ({
        file: lean,
        line: t.line,
        text:
          `${t.theorem}: a reviewer found it can ${verb} \`${t[axis]!.route}\`. Make the change, ` +
          `then record the verdict as \`done\``,
      })),
      ...unsettled.map((t) => ({
        file: lean,
        line: t.line,
        text:
          `${t.theorem}: ${t.signals.filter((s) => mine.includes(s)).join(", ")}` +
          (axis === "reuse" && t.mathlib.length ? ` (Mathlib: ${t.mathlib.slice(0, 3).join(", ")})` : "") +
          `, no verdict yet: ${ADJUDICATE}`,
      })),
    ],
    notes:
      `${open.length} open ${axis} proposal(s) and ${unsettled.length} signalled theorem(s) with no current verdict. ` +
      "A signal is a candidate, not a verdict.",
  };
}

/** The dispatch table `qa-checkers/lean-mathlib-{reuse,contribute}.json` name. */
export const MATHLIB_QA_CHECKERS: Record<string, (paths: CheckerPaths) => CheckerResult> = {
  "lean-mathlib-reuse": (p) => checkMathlibAxis("reuse", p),
  "lean-mathlib-contribute": (p) => checkMathlibAxis("contribute", p),
};
