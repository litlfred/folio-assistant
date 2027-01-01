/**
 * What a proof's heading says about the proof: "Proof (sketch)" when its
 * Markdown is only a sketch, "Proof (Lean verified)" when the result has a
 * full Lean formalization, both when both hold.
 *
 * Owner, litlfred/qou, 2026-12-18: "for the KG node for a theorem/proof/lean,
 * we should really add a fourth markdown component 'proof sketch' which
 * indicates: not intended to be full human narrative proof … write
 * Proof(sketch). if a proof full lean formalization, then write Proof (lean
 * verified)".
 *
 * A proof is Lean verified when its own `lean`, or the `lean` of the result it
 * proves (`of`), is built sorry-free: `validation: "leanok"` or
 * `sorryFree: true`. `validated` (built, sorry not ruled out), `axioms_only`,
 * `stub` and `not_checked` are not. The schema field `sketch` is the science
 * layer's (`ProofBlock.sketch`); this module only reads it, so a layer that
 * has no proofs pays nothing.
 *
 * A proof is cited when a step of it rests on an external work instead of
 * being proved in the document, which its author records in `citedSteps`
 * (owner, litlfred/qou, 2026-12-27: "if a proof has an external citation then
 * needs appropriate tagging like Proof (cited)"). A `\cite` in the text does
 * not say this: a proof also cites for background or credit.
 *
 * This module also decides where a proof starts and ends (`splitProof`) and how its
 * title joins its heading (`proofTitleTail`), so that every render prints one
 * "Proof" and one end mark.
 *
 * @module cat-harness-tools/pipeline/proof-qualifier
 */

/** The part of a Lean reference this module reads. */
export interface LeanStatus {
  validation?: string;
  sorryFree?: boolean;
}

/** Built sorry-free: the formalization is complete. */
export function isLeanVerified(lean: LeanStatus | undefined): boolean {
  return !!lean && (lean.validation === "leanok" || lean.sorryFree === true);
}

/** Looks up the Lean reference of a block by its label. */
export type LeanOf = (label: string) => LeanStatus | undefined;

const indexes = new WeakMap<object, LeanOf>();

/**
 * A label → Lean lookup over a renderer's loaded blocks (keyed by root name),
 * built once per map. What lets a proof see its result's Lean.
 */
export function leanIndex(blocks: ReadonlyMap<string, { block: unknown }>): LeanOf {
  const hit = indexes.get(blocks);
  if (hit) return hit;
  const byLabel = new Map<string, LeanStatus>();
  for (const { block } of blocks.values()) {
    const b = block as { label?: unknown; lean?: unknown } | undefined;
    if (b && typeof b.label === "string" && b.lean && typeof b.lean === "object") byLabel.set(b.label, b.lean as LeanStatus);
  }
  const of: LeanOf = (label) => byLabel.get(label);
  indexes.set(blocks, of);
  return of;
}

/** The qualifiers a proof's heading carries, in order: "sketch", "cited", "Lean verified". */
export function proofQualifiers(block: unknown, leanOf?: LeanOf): string[] {
  const b = block as { kind?: string; sketch?: unknown; citedSteps?: unknown; of?: unknown; lean?: LeanStatus } | undefined;
  if (!b || b.kind !== "proof") return [];
  const out: string[] = [];
  if (b.sketch === true) out.push("sketch");
  if (Array.isArray(b.citedSteps) && b.citedSteps.length > 0) out.push("cited");
  const verified = isLeanVerified(b.lean) || (typeof b.of === "string" && isLeanVerified(leanOf?.(b.of)));
  if (verified) out.push("Lean verified");
  return out;
}

/** `Proof` → `Proof (sketch)`, `Proof (cited)`, `Proof (sketch; Lean verified)`, and so on. */
export function qualifyProofHeading(heading: string, block: unknown, leanOf?: LeanOf): string {
  const q = proofQualifiers(block, leanOf);
  return q.length ? `${heading} (${q.join("; ")})` : heading;
}

/**
 * What a proof's title adds after the printed heading, separator included:
 * `Proof of the bound` → ` of the bound`, `Proof: the bound` → `: the bound`,
 * `The bound` → `: The bound`, `Proof` → ``. The heading already says "Proof"
 * (or `heading`, its translation), so the title does not say it again.
 */
export function proofTitleTail(title: string | undefined, heading = "Proof"): string {
  const t = (title ?? "").trim();
  if (!t) return "";
  for (const word of [heading, "Proof"]) {
    if (!word || t.slice(0, word.length).toLowerCase() !== word.toLowerCase()) continue;
    const rest = t.slice(word.length);
    if (/^[\p{L}\p{N}-]/u.test(rest)) continue; // "Proofs", "Proof-theoretic"
    const m = /^\s*[:.\u2014]\s*(.*)$/s.exec(rest);
    if (m) return m[1] ? `: ${m[1]}` : "";
    return rest.trim() ? ` ${rest.trim()}` : "";
  }
  return `: ${t}`;
}

/** An end-of-proof mark on its own: `$\square$`, `$\blacksquare$`, `$\qed$`, `$\Box$`, `□`, `∎`. */
const END_MARK = String.raw`(?:\$(?:\\q?quad|\\[,;:! ]|\s)*\\(?:square|blacksquare|qed|Box)\s*\$|[\u25A1\u220E])`;
/** The mark ends the text, possibly inside closing emphasis: `*… $\square$*`. */
const MARK_AT_END = new RegExp(String.raw`\s*${END_MARK}(\**)\s*$`);
/** The mark is the last thing in a closing formula: `… = 0. \qquad\square$` or `…\square\n$$`. */
const MARK_IN_LAST_FORMULA = /(?:\\(?:qquad|quad|hfill|[,;:! ])|~|\s)*\\(?:square|blacksquare|qed)(\s*)(\${1,2})\s*$/;
/** The mark ends a sentence and more text follows: a remark or an erratum after the proof. */
const MARK_THEN_TEXT = new RegExp(String.raw`(?<=[.!?)*$:}\]]|\n)[ \t]*${END_MARK}(?=[ \t]*(?:\n|[ \t][\p{Lu}*(]))`, "gu");

/** The author's own "**Proof.**" at the head of the text, which the heading already says. */
const LEAD_PROOF = /^\s*(\*{1,2}|_)Proof[.:]\1\s*/;

/**
 * A proof's Markdown without a leading "**Proof.**", split at the author's
 * end-of-proof mark. `proof` carries
 * no mark, because the render draws one where the proof ends; `after` is what
 * the author wrote below the mark, which is not part of the proof. With no
 * mark, all of it is the proof. When there are several marks the last one ends
 * the proof, and the earlier ones, which close its parts, stay.
 */
export function splitProof(md: string): { proof: string; after: string } {
  const text = md.replace(LEAD_PROOF, "").trimEnd();
  const end = MARK_AT_END.exec(text);
  if (end) return { proof: text.slice(0, end.index).trimEnd() + (end[1] ?? ""), after: "" };
  const formula = MARK_IN_LAST_FORMULA.exec(text);
  // `\sum_\square$` is the symbol, not the mark.
  if (formula && !/[_^{(]$/.test(text.slice(0, formula.index))) {
    const gap = formula[1]!.includes("\n") ? "\n" : "";
    return { proof: text.slice(0, formula.index).trimEnd() + gap + formula[2]!, after: "" };
  }
  const last = [...text.matchAll(MARK_THEN_TEXT)].at(-1);
  if (!last) return { proof: text, after: "" };
  return { proof: text.slice(0, last.index).trimEnd(), after: text.slice(last.index + last[0].length).trim() };
}
