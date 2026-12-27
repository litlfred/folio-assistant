/**
 * `literature-formalisation-verdict/v1`: one node per Lean declaration that
 * states a published paper's result, written by `Task_RecordVerdict` of
 * `Process_FormaliseLiteratureResult` (skill `formalise-literature-result`,
 * § "The verdict node"; qou bean qou-q06e, FLR 5).
 *
 * The verdict has two parts: whether the declaration states the paper's
 * theorem (`statementVerdict`) and whether what Lean proved is the paper's
 * result (`resultVerdict`). Three hashes pin what was reviewed:
 *
 * - `paperStatement`: the claim node's statement text;
 * - `signature`: the declaration's ELABORATED type, so a proof-only edit does
 *   not touch the statement verdict;
 * - `axioms`: the sorted `#print axioms` output, so a change to what the proof
 *   rests on touches the result verdict.
 *
 * A verdict is stale when any hash no longer matches, and a stale verdict is no
 * verdict. This module checks the record and compares hashes; computing the
 * signature and axiom hashes needs Lean, so the caller supplies them.
 *
 * @module folio-assistant-sci/schemas/literature-verdict
 * @graphNode schema
 */

import { createHash } from "node:crypto";
import { z } from "zod";

export const LITERATURE_VERDICT_SCHEMA = "literature-formalisation-verdict/v1" as const;

/**
 * Each verdict: Lean claims the same as the paper, more, less, or something
 * else (skill § "The round trip"). Only a statement verdict of `equivalent`
 * lets the process go on (`GW_Verdict`).
 */
export const VERDICTS = ["equivalent", "stronger", "weaker", "different"] as const;

const sha256 = z.string().regex(/^sha256:[0-9a-f]{64}$/, "a hash is sha256:<64 lowercase hex digits>");

export const LiteratureVerdictSchema = z
  .object({
    schema: z.literal(LITERATURE_VERDICT_SCHEMA),
    /** The claim node: `<doc-id>#<kind>:<number>`. */
    claim: z.string().regex(/^[^#\s]+#[a-z-]+:[^\s]+$/, "claim is <doc-id>#<kind>:<number>"),
    /** The Lean declaration's full name. */
    decl: z.string().min(1),
    statementVerdict: z.enum(VERDICTS),
    resultVerdict: z.enum(VERDICTS),
    statementNote: z.string().min(1).optional(),
    resultNote: z.string().min(1).optional(),
    /** A session id or a person: who adjudicated. */
    reviewer: z.string().min(1),
    at: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "at is an ISO date"),
    hashes: z.object({ paperStatement: sha256, signature: sha256, axioms: sha256 }).strict(),
    /** Why it was formalised: the author asked, or a folio conjecture needs it. */
    reason: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("author"), who: z.string().min(1), when: z.string().min(1) }).strict(),
      z.object({ kind: z.literal("needs"), from: z.string().min(1) }).strict(),
    ]),
    status: z
      .object({
        corpus: z.enum(["none", "stated", "proved"]),
        external: z.array(z.object({ library: z.string().min(1), rev: z.string().min(1), decl: z.string().min(1) }).strict()),
      })
      .strict(),
    attempts: z.array(z.record(z.string(), z.unknown())),
  })
  .strict();

export type LiteratureVerdict = z.infer<typeof LiteratureVerdictSchema>;
export type VerdictHashes = LiteratureVerdict["hashes"];

/** `sha256:<hex>` of a text, after trimming each line's trailing space and the ends. */
export function verdictHash(text: string): string {
  const norm = text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trimEnd()).join("\n").trim();
  return `sha256:${createHash("sha256").update(norm, "utf8").digest("hex")}`;
}

/** The axioms hash of `#print axioms` output: one name per entry, sorted, deduplicated. */
export function axiomsHash(axioms: readonly string[]): string {
  return verdictHash([...new Set(axioms.map((a) => a.trim()).filter(Boolean))].sort().join("\n"));
}

export interface Staleness {
  stale: boolean;
  /** The hashes that no longer match. */
  changed: Array<keyof VerdictHashes>;
  /** Which verdicts the change invalidates. */
  invalidates: Array<"statement" | "result">;
}

/**
 * Compare a verdict's hashes with the current ones. A hash the caller could
 * not compute (`undefined`) is not a match: an unchecked verdict is stale.
 */
export function verdictStaleness(v: LiteratureVerdict, current: Partial<VerdictHashes>): Staleness {
  const changed = (["paperStatement", "signature", "axioms"] as const).filter((k) => current[k] !== v.hashes[k]);
  const invalidates = new Set<"statement" | "result">();
  if (changed.includes("paperStatement") || changed.includes("signature")) {
    invalidates.add("statement");
    invalidates.add("result");
  }
  if (changed.includes("axioms")) invalidates.add("result");
  return { stale: changed.length > 0, changed, invalidates: [...invalidates] };
}
