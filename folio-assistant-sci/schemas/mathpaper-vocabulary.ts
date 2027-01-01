/**
 * The `mathpaper` vocabulary's own code: the seven formal-claim block kinds'
 * types, schemas, builders, constraint rules and the constraint context they read.
 *
 * `content-adapters/mathpaper.json` names this module as its `vocabulary`, and
 * cat-harness's `schemas/content/vocabulary-modules.ts` loads it. The kinds were typed
 * in cat-harness's `BlockSchema` until the owner's ruling of 2026-10-22
 * (option C): a composition that did not mount this layer then had seven kinds
 * typed in code and declared by no node. The vocabulary had already moved here
 * on 2026-10-12 (bean `bzwk`); this is its code following it.
 *
 * Each definition is cat-harness's, moved unchanged, so taking the kinds over
 * changes no verdict. While cat-harness still carries its copies, this
 * module's schemas and same-id rules take precedence over them.
 *
 * @module folio-assistant-sci/schemas/mathpaper-vocabulary
 * @graphNode schema
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";

import {
  BlockBaseSchema,
  ComputationSchema,
  type ConstraintContext,
  type ConstraintRule,
  LeanRefSchema,
  labelForKind,
  ProvableBaseSchema,
} from "@litlfred/cat-harness-tools/schemas/constraints.ts";
import { resolveCanonicalFormal, resolveFormalRef } from "@litlfred/cat-harness-tools/schemas/formal-ref.ts";
import type { BlockBase, Computation, LeanRef, ProvableBase } from "@litlfred/cat-harness-tools/schemas/types.ts";

// ── Types ─────────────────────────────────────────────────────────

/**
 * Definition — MUST have a Lean declaration.
 *
 * Pipeline validates:
 *   - .lean sibling exists (or companions.lean resolves)
 *   - lean.decl is a valid Lean identifier
 */
export interface DefinitionBlock extends BlockBase {
  kind: "definition";
  /** Required: every definition must be formalized. */
  lean: LeanRef;
  /** Labels of example blocks illustrating this definition. */
  examples?: string[];
}

/**
 * The external work that proves a result this document states but does not
 * prove itself: case (c) of `result-trichotomy`. A `cites[]` entry alone does
 * not say this, because a document's own results cite papers too.
 */
export interface ProvedIn {
  /** Bibliography key of the paper or book that proves the result. */
  cite: string;
  /** Where in it: "Theorem 3.2", "§4, Prop. 7". */
  locator?: string;
}

/** Fields every theorem-family result may carry beyond `ProvableBase`. */
export interface ResultFields {
  /** Set when the result is proved in an external work, not here. */
  provedIn?: ProvedIn;
}

/** Theorem — a major result. Lean expected; proof may be inline or in .lean. */
export interface TheoremBlock extends ProvableBase, ResultFields {
  kind: "theorem";
}

/** Lemma — auxiliary result supporting a theorem. */
export interface LemmaBlock extends ProvableBase, ResultFields {
  kind: "lemma";
}

/** Proposition — a result of moderate significance. */
export interface PropositionBlock extends ProvableBase, ResultFields {
  kind: "proposition";
}

/** Corollary — a consequence of a theorem or proposition. */
export interface CorollaryBlock extends ProvableBase, ResultFields {
  kind: "corollary";
}

/**
 * Distinguishes a formal mathematical conjecture (`"formal"`) from an
 * identification (`"identification"`, a numerical or structural match awaiting
 * proof). Bean `folio-assistant-ckej`.
 */
export const CONJECTURE_KINDS = ["formal", "identification"] as const;
export type ConjectureClaimKind = (typeof CONJECTURE_KINDS)[number];
export const ConjectureClaimKindSchema = z.enum(CONJECTURE_KINDS);

/** Conjecture — an unproven statement. Lean stub optional. */
export interface ConjectureBlock extends BlockBase {
  kind: "conjecture";
  /** Optional Lean stub for the conjecture statement. */
  lean?: LeanRef;
  /**
   * Distinguishes a formal mathematical conjecture (`"formal"`) from an
   * identification (`"identification"`, a numerical or structural match
   * awaiting proof). Bean `folio-assistant-ckej`.
   */
  conjectureKind?: ConjectureClaimKind;
  /** Alias for {@link conjectureKind}: `"formal"` | `"identification"`. */
  formality?: ConjectureClaimKind;
  /**
   * Ids of the work items (beans, issues) that track the work toward proving
   * or settling this conjecture: case (b) of `result-trichotomy`.
   */
  tracking?: string[];
  /** Labels of proof blocks that sketch an argument toward the conjecture. */
  proofs?: string[];
}

/**
 * Proof — establishes a provable. It can include a `computation` for claims
 * verified by running an external script (SnapPea, sympy, mpmath, etc.), whose
 * JSON witness Lean accepts as an axiom with `-- Ref: [computation]`.
 */
export interface ProofBlock extends BlockBase {
  kind: "proof";
  /**
   * Label of the provable block this proof establishes (reverse navigation link
   * of `ProvableBase.proofs[]`, validated by `ProofSchema` and
   * `proof-of-provable-prefix`). Editorial prerequisites read by
   * `content-graph.ts` belong in `uses[]`, which is deliberately independent of
   * `of` when a proof states its goal self-containedly.
   */
  of?: string;
  /** Optional Lean formalization of the proof. */
  lean?: LeanRef;
  /** Optional computational verification (Python/SnapPea/sympy/etc.). */
  computation?: Computation;
  /**
   * The Markdown is a proof SKETCH: the shape of the argument, not intended
   * as a full human narrative proof. Rendered "Proof (sketch)", and QA warns
   * (`proof-sketch`) so it stays on the list to be written out. A provable
   * may carry both a sketch and a full proof in `proofs[]`. Owner,
   * litlfred/qou, 2026-12-18: "add a fourth markdown component 'proof
   * sketch' which indicates: not intended to be full human narrative proof
   * ... write Proof(sketch)".
   */
  sketch?: boolean;
  /**
   * The steps of this proof that rest on an external work instead of being
   * proved in the document: a theorem, a formula or a value taken from it.
   * Rendered "Proof (cited)". A work cited for background or credit, or for a
   * step this document proves elsewhere, stays in `cites[]` alone. Owner,
   * litlfred/qou, 2026-12-27: "if a proof has an external citation then needs
   * appropriate tagging like Proof (cited)".
   */
  citedSteps?: ProvedIn[];
}

/**
 * Identification — a reading that maps a proved, cited or defined algebraic
 * object to a physical thing (a particle, a measured quantity, a phase), or a
 * numerical match. It can be compared with measurement but never proved inside
 * the model, so it is neither a provable nor a conjecture. Any provable
 * mathematics it contains is split into its own proposition first; what it
 * reads is named in `reads`. Owner ruling, litlfred/qou, 2026-12-15:
 * "when it is an identification, we should move them away from Conjecture or
 * Conditional to Identification".
 */
export interface IdentificationBlock extends BlockBase {
  kind: "identification";
  /** Labels of the proved, cited or defined blocks whose objects this block reads. */
  reads?: string[];
  /** Optional Lean carrier (a named-hypothesis class for the reading). */
  lean?: LeanRef;
}

/** A block of this vocabulary. */
export type MathpaperBlock =
  | DefinitionBlock
  | TheoremBlock
  | LemmaBlock
  | PropositionBlock
  | CorollaryBlock
  | ConjectureBlock
  | IdentificationBlock
  | ProofBlock;

// ── Schemas ───────────────────────────────────────────────────────

export const ProvedInSchema = z.object({ cite: z.string().min(1), locator: z.string().optional() }).strict();

export const DefinitionSchema = BlockBaseSchema.extend({
  kind: z.literal("definition"),
  label: labelForKind("definition"),
  lean: LeanRefSchema,
  examples: z.array(z.string()).optional(),
});

export const TheoremSchema = ProvableBaseSchema.extend({
  kind: z.literal("theorem"),
  label: labelForKind("theorem"),
  provedIn: ProvedInSchema.optional(),
});

export const LemmaSchema = ProvableBaseSchema.extend({
  kind: z.literal("lemma"),
  label: labelForKind("lemma"),
  provedIn: ProvedInSchema.optional(),
});

export const PropositionSchema = ProvableBaseSchema.extend({
  kind: z.literal("proposition"),
  label: labelForKind("proposition"),
  provedIn: ProvedInSchema.optional(),
});

export const CorollarySchema = ProvableBaseSchema.extend({
  kind: z.literal("corollary"),
  label: labelForKind("corollary"),
  provedIn: ProvedInSchema.optional(),
});

export const ConjectureSchema = BlockBaseSchema.extend({
  kind: z.literal("conjecture"),
  label: labelForKind("conjecture"),
  lean: LeanRefSchema.optional(),
  conjectureKind: ConjectureClaimKindSchema.optional(),
  formality: ConjectureClaimKindSchema.optional(),
  tracking: z.array(z.string().min(1)).optional(),
  proofs: z.array(z.string()).optional(),
});

export const IdentificationSchema = BlockBaseSchema.extend({
  kind: z.literal("identification"),
  label: labelForKind("identification"),
  reads: z.array(z.string().min(1)).optional(),
  lean: LeanRefSchema.optional(),
});

export const ProofSchema = BlockBaseSchema.extend({
  kind: z.literal("proof"),
  label: labelForKind("proof"),
  // The canonical reverse link to the provable this proof establishes
  // (`ProvableBase.proofs[]` is the forward one).
  of: z.string().optional(),
  lean: LeanRefSchema.optional(),
  computation: ComputationSchema.optional(),
  sketch: z.boolean().optional(),
  citedSteps: z.array(ProvedInSchema).optional(),
});

/** The vocabulary's schemas, one per kind: what `vocabulary-modules.ts` reads. */
export const blockSchemas = [
  DefinitionSchema,
  TheoremSchema,
  LemmaSchema,
  PropositionSchema,
  CorollarySchema,
  ConjectureSchema,
  IdentificationSchema,
  ProofSchema,
] as const;

// ── Builders ──────────────────────────────────────────────────────

function validated<T>(schema: { parse: (v: unknown) => unknown }, data: T): T {
  schema.parse(data);
  return data;
}

// `DefinitionBlock.lean` is required, so `Omit<…, "kind">` could not express
// the very case this builder exists to handle — a partially-authored
// definition with no ref yet.
export function definition(data: Omit<DefinitionBlock, "kind" | "lean"> & { lean?: LeanRef }): DefinitionBlock {
  // Provide a default lean ref so partially-authored definitions load instead
  // of crashing the viewer/MCP server with Zod errors. Uses the qou package by
  // default; callers working in other papers must pass an explicit `lean.ref`.
  const label = data.label || "def:unknown";
  const defaultDecl = "QOU." + label.replace(/^def:/, "").replace(/-./g, (m) => m[1]!.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
  const lean = data.lean ?? { ref: `qou:${defaultDecl}` };
  return validated(DefinitionSchema, { kind: "definition" as const, ...data, lean });
}

export function theorem(data: Omit<TheoremBlock, "kind">): TheoremBlock {
  return validated(TheoremSchema, { kind: "theorem" as const, ...data });
}

export function lemma(data: Omit<LemmaBlock, "kind">): LemmaBlock {
  return validated(LemmaSchema, { kind: "lemma" as const, ...data });
}

export function proposition(data: Omit<PropositionBlock, "kind">): PropositionBlock {
  return validated(PropositionSchema, { kind: "proposition" as const, ...data });
}

export function corollary(data: Omit<CorollaryBlock, "kind">): CorollaryBlock {
  return validated(CorollarySchema, { kind: "corollary" as const, ...data });
}

export function conjecture(data: Omit<ConjectureBlock, "kind">): ConjectureBlock {
  if (data.conjectureKind && data.formality && data.conjectureKind !== data.formality) {
    throw new Error(
      `conjecture "${data.label}": conflicting conjectureKind "${data.conjectureKind}" and formality "${data.formality}"`,
    );
  }
  const conjectureKind = data.conjectureKind ?? data.formality;
  return validated(ConjectureSchema, {
    kind: "conjecture" as const,
    ...data,
    ...(conjectureKind !== undefined ? { conjectureKind } : {}),
  });
}

export function identification(data: Omit<IdentificationBlock, "kind">): IdentificationBlock {
  return validated(IdentificationSchema, { kind: "identification" as const, ...data });
}

export function proof(data: Omit<ProofBlock, "kind">): ProofBlock {
  return validated(ProofSchema, { kind: "proof" as const, ...data });
}

/** The vocabulary's builders, by name: what a folio's builders shim re-exports. */
export const builders = { definition, theorem, lemma, proposition, corollary, conjecture, identification, proof };

// ── Constraint context ────────────────────────────────────────────

/**
 * What this vocabulary's rules read beyond cat-harness's generic
 * {@link ConstraintContext}: the block's sibling `.lean` and a basename lookup
 * under a Lake package root. Supplied by {@link constraintContext}, which
 * `pipeline/validate.ts` composes through `vocabulary-modules.ts` (bean `saqd`,
 * row `pipeline/validate.ts`); it built both itself until then.
 */
export interface MathpaperConstraintContext extends ConstraintContext {
  /** Basename lookup under a Lake package root (for the `lean.ref` fallback). */
  lakeTreeContainsBasename?: (lakeRoot: string, basename: string) => boolean;
  /** Lean sibling stub content (for the §3b-cond kind check), if the file exists. */
  leanContent?: string;
  /** True when some file in the ref's Lake tree declares the ref's declaration. */
  leanRefDeclared?: (ref: string) => boolean;
}

/**
 * This vocabulary's contribution to each block's constraint context, moved
 * unchanged from `pipeline/validate.ts`'s phase 2. Called once per validation
 * run (so the Lake-tree scan is cached for the run), then once per block.
 *
 * `LEAN_PACKAGES.lakeRoot` is CONTENT-repo-relative, so it is resolved against
 * the folio's `repoRoot` — not against `import.meta.dir`, which lands in the
 * platform's own tree when the folio embeds it as a symlink. With that old
 * computation the scan found a Lake tree that does not exist, so
 * `lean-file-exists`'s basename fallback never found anything.
 */
export function constraintContext(run: {
  repoRoot: string;
}): (block: { rootName: string; dir: string }) => Pick<MathpaperConstraintContext, "lakeTreeContainsBasename" | "leanContent" | "leanRefDeclared"> {
  const leanRefDeclared = (ref: string): boolean => resolveCanonicalFormal(ref, run.repoRoot) !== undefined;
  // Per-lake-tree basename cache, populated lazily. The cluster-migration
  // pattern allows a `.lean` path to differ from its `lean.ref` decl prefix,
  // so `lean-file-exists` falls back to a basename scan of the package tree.
  const lakeTreeBasenameCache = new Map<string, Set<string>>();
  function lakeTreeContainsBasename(lakeRoot: string, basename: string): boolean {
    const absRoot = resolve(run.repoRoot, lakeRoot);
    let cached = lakeTreeBasenameCache.get(absRoot);
    if (!cached) {
      cached = new Set<string>();
      try {
        const stack: string[] = [absRoot];
        while (stack.length) {
          const dir = stack.pop()!;
          for (const entry of readdirSync(dir, { withFileTypes: true })) {
            // input-site: inert #49074d14 — names the build and dependency directories the .lean walk skips; never reads them
            if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".lake" || entry.name === "build") continue;
            const full = join(dir, entry.name);
            if (entry.isDirectory()) stack.push(full);
            else if (entry.isFile() && entry.name.endsWith(".lean")) cached.add(entry.name);
          }
        }
      } catch {
        // Lake root missing — leave the set empty (constraint will fail downstream).
      }
      lakeTreeBasenameCache.set(absRoot, cached);
    }
    return cached.has(basename);
  }
  return ({ rootName, dir }) => {
    const leanPath = join(dir, `${rootName}.lean`);
    return { lakeTreeContainsBasename, leanRefDeclared, leanContent: existsSync(leanPath) ? readFileSync(leanPath, "utf-8") : undefined };
  };
}

// ── Constraint rules ──────────────────────────────────────────────

/**
 * The rules that concern only this vocabulary's kinds, under the ids they had
 * in cat-harness, so each replaces its old copy there rather than running
 * twice; and `mathpaper-md-exists`, cat-harness's `md-exists` for these kinds,
 * which it covered until its copy listed only cat-harness's own.
 */
export const constraintRules: ConstraintRule[] = [
  {
    id: "mathpaper-md-exists",
    description: "Every block must have a companion .md file",
    // The six md-exists always covered; `proof` never was (bean j19q).
    appliesTo: ["definition", "theorem", "lemma", "proposition", "corollary", "conjecture"],
    check: (_block, ctx) => {
      const mdPath = `${ctx.dir}/${ctx.rootName}.md`;
      return ctx.fileExists(mdPath) ? null : `Missing companion: ${mdPath}`;
    },
  },
  {
    id: "lean-file-exists",
    description: "Definitions must have a Lean formalization: sibling .lean OR a resolvable Lake-tree file via lean.ref",
    appliesTo: ["definition"],
    check: (block, ctx) => {
      const siblingPath = `${ctx.dir}/${ctx.rootName}.lean`;
      if (ctx.fileExists(siblingPath)) return null;

      // The resolver chain: (1) sibling <rootName>.lean, checked above;
      // (2) the formalism layer's candidate paths for lean.ref, then its weak
      // candidates; (3) any <name>.lean under the package's tree that matches
      // the ref's bare declaration name. With no formalism layer installed,
      // or an unresolvable ref, this fails closed (qou bean `qou-i2ed`).
      const ref = (block as { lean?: { ref?: string } }).lean?.ref;
      if (ref) {
        const res = resolveFormalRef(ref);
        if (res) {
          for (const candidate of [...res.candidatePaths, ...(res.fallbackPaths ?? [])]) {
            if (ctx.fileExists(candidate)) return null;
          }
          if (res.treeRoot && (ctx as MathpaperConstraintContext).lakeTreeContainsBasename?.(res.treeRoot, res.basename)) return null;
        }
        // (4) The declaration scan the canonical resolver already does: a file
        // that declares the ref's full name, wherever it sits in the Lake tree.
        // A file moved to a new library keeps its namespace, so steps 2-3 miss it.
        if ((ctx as MathpaperConstraintContext).leanRefDeclared?.(ref)) return null;
      }

      return (
        `Definition "${block.label}" requires Lean formalization. Expected sibling file: ${siblingPath}` +
        (ref ? ` (or Lake-tree resolution from lean.ref "${ref}")` : "")
      );
    },
  },
  {
    id: "provable-lean-warning",
    description: "Theorems/lemmas/propositions/corollaries should have Lean (warning)",
    appliesTo: ["theorem", "lemma", "proposition", "corollary"],
    check: (block, _ctx) => {
      if ("lean" in block && block.lean) return null;
      // Return as warning-level message (prefix convention)
      return `[warning] ${block.label}: no Lean declaration yet`;
    },
  },
  {
    id: "provable-narrative-proof",
    description:
      "Theorems/lemmas/propositions/corollaries should have a narrative (Markdown) proof: a proof block " +
      "named in `proofs[]`, a proof block `prf:<same stem>`, or an inline **Proof.** paragraph in the " +
      "block's own .md (warning). A Lean proof does not stand in for the narrative one.",
    appliesTo: ["theorem", "lemma", "proposition", "corollary"],
    check: (block, ctx) => narrativeProofGap(block as unknown as ProvableBase, ctx),
  },
  {
    id: "result-trichotomy",
    description:
      "Every result is exactly one of: (a) proved here, with a narrative statement (.md), a narrative " +
      "proof and a lean.ref; (b) a conjecture naming tracking work (`tracking[]`) or citing the paper " +
      "that poses it; (c) proved elsewhere, with `provedIn` naming the external work (warning). " +
      "Whether narrative and Lean agree is a QA verdict, read by the folio's ratchet, not by this rule.",
    appliesTo: ["theorem", "lemma", "proposition", "corollary", "conjecture"],
    check: (block, ctx) => resultTrichotomyGap(block as unknown as TrichotomyBlock, ctx),
  },
  {
    id: "lean-stub-conjecture-kind-check",
    description:
      "If the sibling .lean stub is a §3b-cond conjectural class axiomatisation, " +
      "the block kind must be conjecture() — not proposition()/theorem()/lemma()/corollary(). " +
      "This catches the bigbang-heatdeath / appendix-surreals pattern (PR #1496, #1519) " +
      "where the .ts declares a provable kind but the Lean side encodes the content as a " +
      "sorry-as-conjecture class instance per CLAUDE.md §3b-cond.",
    appliesTo: ["proposition", "theorem", "lemma", "corollary"],
    check: (block, ctx) => {
      const leanContent = (ctx as MathpaperConstraintContext).leanContent;
      if (!leanContent) return null;
      // Match the §3b-cond stub signature. Any of these three signals is
      // sufficient on its own; the generator-emitted phrase "conjectural
      // sibling stub" is the most reliable marker.
      const signals = [/\bconjectural sibling stub\b/, /\bsorry\s*=\s*conjecture\b/, /\*\*CONJECTURE\.\*\*/];
      const hit = signals.find((re) => re.test(leanContent));
      if (!hit) return null;
      return (
        `Kind mismatch: ${block.label} declares ${block.kind}() but the ` +
        `sibling .lean stub is a §3b-cond conjectural class ` +
        `(matched: ${hit.source}). ` +
        `Demote to conjecture() and rename label prop:/thm:/lem:/cor: → conj: ` +
        `per CLAUDE.md §3b-cond. See PR #1519 commit fix(appendix): ` +
        `demote 5 propositions → conjectures for the migration pattern.`
      );
    },
  },
  {
    id: "proof-sketch",
    description:
      "A proof block marked `sketch: true` is a proof sketch, not a full human narrative proof (warning). " +
      "It renders as \"Proof (sketch)\"; the warning keeps it listed until a full proof is written.",
    appliesTo: ["proof"],
    check: (block, _ctx) =>
      (block as unknown as ProofBlock).sketch === true
        ? `[warning] ${block.label}: proof sketch, not a full narrative proof`
        : null,
  },
  {
    id: "proof-sketch-candidate",
    description:
      "A proof block not marked `sketch` whose Markdown reads like a sketch (says sketch/outline/heuristic, " +
      "defers the work: straightforward, left to the reader, details omitted, standard argument, analogous; " +
      "or is a line or two) is flagged for review (warning): mark it `sketch: true`, or write it out.",
    appliesTo: ["proof"],
    check: (block, ctx) => {
      if ((block as unknown as ProofBlock).sketch !== undefined) return null;
      const why = sketchSignals(ctx.mdContent ?? "", block.title);
      return why.length
        ? `[warning] ${block.label}: may be only a proof sketch (${why.join("; ")}) — review, then set sketch: true or sketch: false`
        : null;
    },
  },
  {
    id: "proof-of-provable-prefix",
    description:
      "When a proof block sets `of` (reverse navigation link of `ProvableBase.proofs[]`), " +
      "it must carry a valid provable or conjecture label prefix (`thm:`, `lem:`, `prop:`, `cor:`, `conj:`).",
    appliesTo: ["proof"],
    check: (block, _ctx) => {
      const target = (block as unknown as ProofBlock).of;
      if (target === undefined) return null;
      if (!/^(?:thm|lem|prop|cor|conj):[A-Za-z0-9_-]+$/.test(target)) {
        return (
          `Proof "${block.label}" sets of: "${target}", which is not a valid provable/conjecture label ` +
          `(expected prefix thm:, lem:, prop:, cor:, or conj:).`
        );
      }
      return null;
    },
  },
];

/**
 * Whether a Lean reference is a full formalization: built sorry-free
 * (`validation: "leanok"`, or `sorryFree: true`). `axioms_only`, `validated`
 * (built, sorry not ruled out), `stub` and `not_checked` are not. What makes a
 * proof render "Proof (Lean verified)" (owner, litlfred/qou, 2026-12-18:
 * "if a proof full lean formalization, then write Proof (lean verified)").
 */
export function isLeanVerified(lean: { validation?: string; sorryFree?: boolean } | undefined): boolean {
  return !!lean && (lean.validation === "leanok" || lean.sorryFree === true);
}

const SKETCH_WORDS = /\b(sketch(?:ed)?|outline|proof idea|idea of the proof|heuristic(?:ally)?)\b/i;
const SKETCH_DEFERRALS =
  /\b(straightforward|routine (?:check|computation|verification)|left to the reader|leave it to the reader|details (?:are )?omitted|we omit (?:the )?details|omitted here|standard argument|is standard|by a similar argument|analogous(?:ly)?|is similar)\b/i;

/**
 * Why a proof's Markdown reads like a sketch rather than a full narrative
 * proof, or [] when nothing suggests it. Heuristic: it only queues a proof for
 * review (`proof-sketch-candidate`); the author decides.
 */
export function sketchSignals(md: string, title?: string): string[] {
  const plain = md
    .replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, "M")
    .replace(/```[\s\S]*?```/g, "C")
    .replace(/\s+/g, " ")
    .trim();
  const why: string[] = [];
  const t = title && SKETCH_WORDS.exec(title);
  if (t) why.push(`title says "${t[0]}"`);
  const w = SKETCH_WORDS.exec(plain);
  if (w) why.push(`says "${w[0]}"`);
  const d = SKETCH_DEFERRALS.exec(plain);
  if (d) why.push(`defers: "${d[0]}"`);
  if (plain.length > 0 && plain.length < 100) why.push(`short (${plain.length} characters)`);
  return why;
}

/**
 * An inline proof in a provable's own `.md`: a paragraph opening with an
 * emphasised "Proof" (`**Proof.**`, `*Proof.*`, `_Proof._`, `**Proof sketch.**`).
 */
const INLINE_PROOF = /^[ \t]*(?:\*\*|\*|__|_)Proof\b/m;

/**
 * Why a provable has no narrative proof, or null when it has one. Read by
 * `provable-narrative-proof`. A proof counts when it is a proof block that
 * exists in the document — named in `proofs[]`, or labelled `prf:` plus the
 * provable's own stem (the convention most folios use) — or an inline proof
 * paragraph. A `proofs[]` entry naming no block is reported, not counted.
 */
export function narrativeProofGap(block: { label: string; proofs?: string[] }, ctx: ConstraintContext): string | null {
  const proofs = block.proofs ?? [];
  if (proofs.some((p) => ctx.allLabels.has(p))) return null;
  const stem = block.label.replace(/^[a-z]+:/, "");
  if (ctx.allLabels.has(`prf:${stem}`)) return null;
  if (ctx.mdContent && INLINE_PROOF.test(ctx.mdContent)) return null;
  const dangling = proofs.filter((p) => !ctx.allLabels.has(p));
  return (
    `[warning] ${block.label}: no narrative proof — add a proof block prf:${stem} ` +
    `(proof({ of: "${block.label}" }) with a .md) and list it in proofs[]` +
    (dangling.length ? `; proofs[] names ${dangling.join(", ")}, which no block in this document has` : "")
  );
}

/** The fields `result-trichotomy` reads. */
type TrichotomyBlock = {
  kind: string;
  label: string;
  proofs?: string[];
  lean?: LeanRef;
  cites?: string[];
  provedIn?: ProvedIn;
  tracking?: string[];
};

/**
 * Why a result fits none of the three cases, or null when it fits one. Read
 * by `result-trichotomy`. Owner of qou, 2026-12-07: a result carries "the
 * narrative statement, the narrative proof and a lean proof", and if it is not
 * proved "there should be proper stories and it should be stated as a
 * conjecture or there should be a citation to an external paper".
 */
export function resultTrichotomyGap(block: TrichotomyBlock, ctx: ConstraintContext): string | null {
  if (block.kind === "conjecture") {
    if ((block.tracking ?? []).length || (block.cites ?? []).length) return null;
    return (
      `[warning] ${block.label}: conjecture with no tracking work and no citation — ` +
      `add tracking: ["<work item id>"] or cite the paper that poses it`
    );
  }
  if (block.provedIn?.cite) return null;
  const missing: string[] = [];
  if (!ctx.mdContent || !ctx.mdContent.trim()) missing.push("narrative statement");
  if (narrativeProofGap(block, ctx)) missing.push("narrative proof");
  if (!block.lean?.ref) missing.push("lean.ref");
  if (!missing.length) return null;
  return (
    `[warning] ${block.label}: not proved here (missing ${missing.join(", ")}), not provedIn an ` +
    `external work, and not a conjecture — complete it, add provedIn: { cite, locator }, or restate ` +
    `it as a conjecture with tracking[]`
  );
}
