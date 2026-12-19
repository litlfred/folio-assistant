/**
 * `folio-model-estimate/v1`: one record per value a science folio's model
 * computes and sets beside a measured value (folio-assistant-sci#253).
 *
 * An observation with its uncertainty and provenance goes in; a model
 * estimate with its propagated uncertainty, a comparison and a status on two
 * axes comes out:
 *
 * - `derivationStatus`: how the value was made (calibration, derived,
 *   conditional, identification, selected, unclassified);
 * - `agreement`: how well it matches (by-construction, within-1-sigma,
 *   within-3-sigma, discrepant, not-compared).
 *
 * Both are computed by `estimate-status.dmn`, and every term is a concept of
 * the `estimate-status` SKOS scheme (`glossary/estimate-status.glossary.json`).
 * "Open" is read off the axes (agreement `discrepant`), never stored.
 *
 * Numbers are exact decimal strings, as in `reference-dataset-ingestion` and
 * `trusted-data-observatory`. This record is the only place an observation
 * meets a model value: a formal proof never takes one.
 *
 * @module folio-assistant-sci/schemas/model-estimate
 * @graphNode schema
 */

import { join } from "node:path";
import { z } from "zod";
import {
  type DecisionTable,
  evaluate,
  loadDecisionTable,
} from "../../cat-harness-tools/src/workflow/decision-table.ts";

export const MODEL_ESTIMATE_SCHEMA = "folio-model-estimate/v1" as const;

export const DERIVATION_STATUSES = [
  "calibration",
  "derived",
  "conditional",
  "identification",
  "selected",
  "unclassified",
] as const;
export type DerivationStatus = (typeof DERIVATION_STATUSES)[number];

export const AGREEMENTS = [
  "by-construction",
  "within-1-sigma",
  "within-3-sigma",
  "discrepant",
  "not-compared",
] as const;
export type Agreement = (typeof AGREEMENTS)[number];

/** How the propagated uncertainty was computed. */
export const PROPAGATION_METHODS = [
  /** First-order law of propagation, u² = J Σ Jᵀ (GUM 5.2). */
  "linear",
  /** Propagation of distributions by Monte Carlo (GUM Supplement 1). */
  "monte-carlo",
  /** Interval arithmetic giving a guaranteed enclosure. */
  "interval",
  /** Every input is exact, so the propagated uncertainty is null. */
  "exact-inputs",
] as const;

/** A signed decimal string: never a float, so no digit is lost. */
export const DecimalString = z
  .string()
  .regex(/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/, "an exact decimal string");

/** A value and where it came from. */
const InputSchema = z
  .object({
    /** A library address (`<instance>.library.<entry>.<slug>`) or another estimate's id. */
    ref: z.string().min(1),
    role: z.enum(["calibration", "observation", "estimate"]),
    value: DecimalString,
    /** Standard uncertainty, or null when exact. */
    uncertainty: DecimalString.nullable(),
    unit: z.string().min(1).optional(),
  })
  .strict();

const BasisSchema = z
  .object({
    /** The repository file that decides the status. */
    file: z.string().min(1),
    /** A verbatim excerpt that must still occur in `file`. */
    excerpt: z.string().min(1),
  })
  .strict();

export const ModelEstimateSchema = z
  .object({
    $schema: z.literal(MODEL_ESTIMATE_SCHEMA),
    id: z.string().regex(/^[a-z0-9][a-z0-9._-]*$/),
    quantity: z.string().min(1),
    unit: z.string().min(1),
    value: DecimalString,
    inputs: z.array(InputSchema),
    uncertainty: z
      .object({
        /** Standard uncertainty propagated from the inputs; null when every input is exact. */
        propagated: DecimalString.nullable(),
        method: z.enum(PROPAGATION_METHODS),
        /** Whether published input correlations were used. */
        correlations: z.enum(["included", "none-published", "omitted"]),
        /** An uncertainty the model states for its own approximation, with its bound. */
        model: z.object({ value: DecimalString, basis: BasisSchema }).strict().optional(),
      })
      .strict(),
    /** The observation compared with, if any. */
    observation: InputSchema.extend({ role: z.literal("observation") }).optional(),
    comparison: z
      .object({
        residual: DecimalString,
        relative: DecimalString,
        combinedUncertainty: DecimalString,
        pull: DecimalString,
      })
      .strict()
      .optional(),
    derivation: z
      .object({
        status: z.enum(DERIVATION_STATUSES),
        basis: BasisSchema.optional(),
        /**
         * The stated, unproved hypotheses the value rests on. `kind` is
         * `identification` for a reading of proved algebra as a physical
         * quantity (testable, never provable); absent means a conjecture.
         */
        hypotheses: z.array(
          z
            .object({
              id: z.string().min(1),
              ref: z.string().min(1),
              kind: z.enum(["conjecture", "identification"]).optional(),
            })
            .strict(),
        ),
        /** What was chosen by closeness to the observation, and from how many alternatives. */
        selection: z
          .object({ what: z.string().min(1), alternatives: z.number().int().min(2).optional(), basis: BasisSchema })
          .strict()
          .optional(),
      })
      .strict(),
    agreement: z.enum(AGREEMENTS),
    /** The computation witness that produced `value`. */
    witness: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((e, ctx) => {
    const facts = estimateFacts(e);
    const want = deriveStatusSync(facts);
    if (want.derivationStatus !== e.derivation.status) {
      ctx.addIssue({
        code: "custom",
        path: ["derivation", "status"],
        message: `the facts give "${want.derivationStatus}", not "${e.derivation.status}"`,
      });
    }
    if (want.agreement !== e.agreement) {
      ctx.addIssue({
        code: "custom",
        path: ["agreement"],
        message: `the facts give "${want.agreement}", not "${e.agreement}"`,
      });
    }
    if (e.observation && !e.comparison && e.observation.uncertainty !== null) {
      ctx.addIssue({ code: "custom", path: ["comparison"], message: "an observation is given but no comparison" });
    }
  });

export type ModelEstimate = z.infer<typeof ModelEstimateSchema>;

/** The facts both decision tables read. */
export interface EstimateFacts {
  isCalibration: boolean;
  hasSelection: boolean;
  classified: boolean;
  openHypotheses: number;
  /** Open hypotheses that are conjectures, not identifications. */
  openConjectures: number;
  observationIsInput: boolean;
  compared: boolean;
  absPull: number | null;
}

/** Read the decision facts off a record. Only the pull's magnitude is turned into a number, to place it in a band. */
export function estimateFacts(e: Omit<ModelEstimate, "derivation" | "agreement"> & {
  derivation: Pick<ModelEstimate["derivation"], "basis" | "hypotheses" | "selection">;
}): EstimateFacts {
  const isCalibration = e.inputs.some((i) => i.role === "calibration" && e.observation?.ref === i.ref);
  return {
    isCalibration,
    hasSelection: e.derivation.selection !== undefined,
    classified: e.derivation.basis !== undefined,
    openHypotheses: e.derivation.hypotheses.length,
    openConjectures: e.derivation.hypotheses.filter((h) => h.kind !== "identification").length,
    observationIsInput: e.observation !== undefined && e.inputs.some((i) => i.ref === e.observation!.ref),
    compared: e.comparison !== undefined,
    absPull: e.comparison ? Math.abs(Number(e.comparison.pull)) : null,
  };
}

/**
 * The two decisions, in code, rule for rule as `estimate-status.dmn` states
 * them. The test checks the two agree on every row of the tables, so a
 * schema refinement (which must be synchronous) never drifts from the DMN.
 */
export function deriveStatusSync(f: EstimateFacts): { derivationStatus: DerivationStatus; agreement: Agreement } {
  const derivationStatus: DerivationStatus = f.isCalibration
    ? "calibration"
    : f.hasSelection
      ? "selected"
      : !f.classified
        ? "unclassified"
        : f.openConjectures > 0
          ? "conditional"
          : f.openHypotheses > 0
            ? "identification"
            : "derived";
  const agreement: Agreement = f.observationIsInput
    ? "by-construction"
    : !f.compared || f.absPull === null
      ? "not-compared"
      : f.absPull <= 1
        ? "within-1-sigma"
        : f.absPull <= 3
          ? "within-3-sigma"
          : "discrepant";
  return { derivationStatus, agreement };
}

/** "Open": the model does not yet reproduce the quantity. Read off the axes, never stored. */
export const isOpen = (e: Pick<ModelEstimate, "agreement">): boolean => e.agreement === "discrepant";

export const ESTIMATE_STATUS_DMN_PATH = join(import.meta.dir, "estimate-status.dmn");

let derivationTable: Promise<DecisionTable> | undefined;
let agreementTable: Promise<DecisionTable> | undefined;

/** Evaluate both decision tables of `estimate-status.dmn`, returning each status and the rule that matched. */
export async function evaluateEstimateStatus(f: EstimateFacts): Promise<{
  derivationStatus: DerivationStatus;
  derivationRule: string;
  agreement: Agreement;
  agreementRule: string;
}> {
  derivationTable ??= loadDecisionTable(ESTIMATE_STATUS_DMN_PATH, "Decision_DerivationStatus");
  agreementTable ??= loadDecisionTable(ESTIMATE_STATUS_DMN_PATH, "Decision_Agreement");
  const d = evaluate(await derivationTable, {
    isCalibration: f.isCalibration,
    hasSelection: f.hasSelection,
    classified: f.classified,
    openHypotheses: f.openHypotheses,
    openConjectures: f.openConjectures,
  });
  const a = evaluate(await agreementTable, {
    observationIsInput: f.observationIsInput,
    compared: f.compared && f.absPull !== null,
    absPull: f.absPull ?? 0,
  });
  return {
    derivationStatus: d.outcome as DerivationStatus,
    derivationRule: d.rule,
    agreement: a.outcome as Agreement,
    agreementRule: a.rule,
  };
}
