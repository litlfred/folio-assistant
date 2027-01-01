/**
 * The QA checker for criterion `misstatement-knot-link-census`: the sweep
 * half of the mathematics overlay of core's `misstatement-audit`.
 *
 * It reads the witness `scripts/knot-link-census-probe.py` writes
 * (`knot-link-census-witness/v1`, at `<site dir>/audits/knot-link-census.witness.json`)
 * and reports, for one block, the pairings SnapPy disagreed with: a nickname
 * and the census name beside it, a braid word and the link it is said to
 * close to, a volume and the object it is quoted for. It needs no SnapPy.
 *
 * It WARNS and never fails. A disagreement is a candidate for the
 * `misstatement` reviewer, who reads the sentence; the probe may have paired
 * two objects the sentence was contrasting. A block the witness does not
 * cover, or covers at an older hash, is a `warn` too, never a pass: the
 * check did not run on the text as it stands.
 *
 * Skill: misstatement-audit-folio-assistant-sci.
 *
 * @module folio-assistant-sci/pipeline/qa-checkers-misstatement
 */
import { existsSync, readFileSync } from "fs";
import { join, relative, resolve } from "path";

import type { CheckerPaths, CheckerResult } from "../../cat-harness-tools/schemas/sdlc/block-qa.ts";
import { siteDirFor } from "../../cat-harness-tools/schemas/kg/cat-harness.js";
import { hashFile } from "../../cat-harness-tools/pipeline/qa-utils.ts";
import { findContentRepoRoot } from "../../cat-harness-tools/pipeline/repo-root.ts";

export const KNOT_LINK_WITNESS_SCHEMA = "knot-link-census-witness/v1";

interface WitnessAssertion {
  line: number;
  kind: "nickname" | "braid-closure" | "volume";
  claimed: string;
  agree: boolean | null;
  note: string;
  text?: string;
}

interface Witness {
  $schema: string;
  generated_at?: string;
  files: Record<string, { md_sha: string; assertions: WitnessAssertion[] }>;
}

/**
 * Text that names a knot or link: a Rolfsen link (7^2_1, 7^{2}_{1}), a
 * LinkInfo or KnotInfo name, a braid word, a torus link, or a nickname. A
 * block with none of these is `n/a`. The probe records every file this
 * matches, so keep the two in step (`NAMES_A_KNOT` in
 * scripts/knot-link-census-probe.py).
 */
export const NAMES_A_KNOT =
  /\d\^\{?\d\}?_\{?\d|(?<![\w\\^{}])\d{1,2}_\{?\d|(?<![\w])[LK]\d{1,2}[an]\d|\\sigma_|T[_(]\{?\(?\d,\s*\d|[Ww]hitehead|[Bb]orromean|figure[- ]eight|trefoil|cinquefoil|Hopf link|Solomon/;

/** The witness path for a folio: beside the other audit witnesses. */
export function knotLinkWitnessPath(root: string): string {
  return join(root, siteDirFor(root), "audits/knot-link-census.witness.json");
}

const cache = new Map<string, Witness | null>();
function loadWitness(path: string): Witness | null {
  if (cache.has(path)) return cache.get(path)!;
  let w: Witness | null = null;
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf-8"));
      if (parsed?.$schema === KNOT_LINK_WITNESS_SCHEMA && parsed.files) w = parsed;
    } catch {
      w = null;
    }
  }
  cache.set(path, w);
  return w;
}

const RERUN =
  "run `python3 -I scripts/knot-link-census-probe.py --root . --out <site dir>/audits/knot-link-census.witness.json` " +
  "(folio-assistant-sci, needs SnapPy) and commit the witness";

/**
 * Criterion `misstatement-knot-link-census`. `n/a` without prose or when the
 * prose names no knot or link; `pass` when every pairing the witness holds
 * for this block agrees; `warn` otherwise, one hit per disagreement, or one
 * hit saying the witness is missing, stale or does not cover the block.
 */
export function checkKnotLinkCensus(paths: CheckerPaths, root: string = findContentRepoRoot()): CheckerResult {
  const md = paths.md;
  if (!md || !existsSync(md)) return { result: "n/a", hits: [], notes: "no prose to read" };
  const text = readFileSync(md, "utf-8");
  if (!NAMES_A_KNOT.test(text)) return { result: "n/a", hits: [], notes: "names no knot or link" };

  const witnessPath = knotLinkWitnessPath(root);
  const witness = loadWitness(witnessPath);
  const rel = relative(root, resolve(md));
  if (!witness) {
    return {
      result: "warn",
      hits: [{ file: md, line: 1, text: `no knot-link census witness at ${relative(root, witnessPath)}: ${RERUN}` }],
      notes: `The block names a knot or link and no witness exists to check it against. To clear it, ${RERUN}.`,
    };
  }
  const entry = witness.files[rel];
  if (!entry) {
    return {
      result: "warn",
      hits: [{ file: md, line: 1, text: `the knot-link census witness does not cover this block: ${RERUN}` }],
      notes: `Not checked: the witness of ${witness.generated_at ?? "unknown date"} predates this block. To clear it, ${RERUN}.`,
    };
  }
  const sha = hashFile(md);
  if (sha !== entry.md_sha) {
    return {
      result: "warn",
      hits: [{ file: md, line: 1, text: `the block changed since the witness was written (${entry.md_sha} → ${sha}): ${RERUN}` }],
      notes: `Stale: the witness checked an earlier version of this block. To clear it, ${RERUN}.`,
    };
  }
  const disagree = entry.assertions.filter((a) => a.agree === false);
  const unsettled = entry.assertions.filter((a) => a.agree === null);
  const metrics = { pairings: entry.assertions.length, disagree: disagree.length, unsettled: unsettled.length };
  if (!disagree.length && !unsettled.length) return { result: "pass", hits: [], metrics };
  // Convention `actionable-check-message` (cat-harness): name the line, what
  // the text says, what SnapPy found, and what clears it.
  return {
    result: "warn",
    metrics,
    hits: [
      ...disagree.map((a) => ({
        file: md,
        line: a.line,
        text:
          `${a.kind}: ${a.note}. Correct the name, the word or the value, or, if the sentence contrasts ` +
          `the two rather than identifying them, record that in the misstatement adjudication`,
      })),
      ...unsettled.map((a) => ({
        file: md,
        line: a.line,
        text: `${a.kind}: ${a.claimed} could not be settled by SnapPy (${a.note}); the misstatement reviewer checks it by hand`,
      })),
    ],
    notes:
      `${disagree.length} pairing(s) SnapPy disagrees with and ${unsettled.length} it could not settle, ` +
      `of ${entry.assertions.length}. Each is a candidate for criterion \`misstatement\`, not a verdict.`,
  };
}

/** The dispatch table `qa-checkers/misstatement-knot-link-census.json` names. */
export const MISSTATEMENT_CHECKERS: Record<string, (paths: CheckerPaths) => CheckerResult> = {
  "misstatement-knot-link-census": (p) => checkKnotLinkCensus(p),
};
