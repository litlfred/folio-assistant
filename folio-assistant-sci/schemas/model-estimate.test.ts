/**
 * Model estimates (`folio-model-estimate/v1`, folio-assistant-sci#253):
 * - `estimate-status.dmn` computes derivation status and agreement, and the
 *   schema's synchronous copy of it agrees rule for rule;
 * - every status the schema allows is a concept of the `estimate-status`
 *   SKOS scheme;
 * - records are accepted when their stored status matches their facts and
 *   refused when it does not.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadDecisionTable, possibleOutcomes } from "../../cat-harness-tools/src/workflow/decision-table.ts";
import {
  AGREEMENTS,
  DERIVATION_STATUSES,
  ESTIMATE_STATUS_DMN_PATH,
  type EstimateFacts,
  deriveStatusSync,
  evaluateEstimateStatus,
  isOpen,
  MODEL_ESTIMATE_SCHEMA,
  ModelEstimateSchema,
} from "./model-estimate.ts";

const SCI = join(import.meta.dir, "..");
const glossary = JSON.parse(readFileSync(join(SCI, "glossary", "estimate-status.glossary.json"), "utf8")) as {
  terms: { id: string; broader?: string[] }[];
};

describe("estimate status decision tables", () => {
  test("outcomesAreTheSchemaEnums", async () => {
    const d = await loadDecisionTable(ESTIMATE_STATUS_DMN_PATH, "Decision_DerivationStatus");
    const a = await loadDecisionTable(ESTIMATE_STATUS_DMN_PATH, "Decision_Agreement");
    expect(d.hitPolicy).toBe("FIRST");
    expect(a.hitPolicy).toBe("FIRST");
    expect([...possibleOutcomes(d)].sort()).toEqual([...DERIVATION_STATUSES].sort());
    expect([...possibleOutcomes(a)].sort()).toEqual([...AGREEMENTS].sort());
  });

  test("dmnAndSyncCopyAgree", async () => {
    const bools = [false, true];
    for (const isCalibration of bools)
      for (const hasSelection of bools)
        for (const classified of bools)
          for (const [openHypotheses, openConjectures] of [[0, 0], [2, 0], [2, 1], [2, 2]] as const)
            for (const observationIsInput of bools)
              for (const compared of bools)
                for (const absPull of [0.4, 1, 2.5, 3, 9.7]) {
                  const f: EstimateFacts = {
                    isCalibration,
                    hasSelection,
                    classified,
                    openHypotheses,
                    openConjectures,
                    observationIsInput,
                    compared,
                    absPull: compared ? absPull : null,
                  };
                  const dmn = await evaluateEstimateStatus(f);
                  const sync = deriveStatusSync(f);
                  expect([dmn.derivationStatus, dmn.agreement]).toEqual([sync.derivationStatus, sync.agreement]);
                }
  });
});

describe("estimate-status SKOS scheme", () => {
  test("everyStatusIsAConcept", () => {
    const ids = new Map(glossary.terms.map((t) => [t.id, t]));
    for (const s of DERIVATION_STATUSES) expect(ids.get(s)?.broader).toEqual(["derivation-status"]);
    for (const s of AGREEMENTS) expect(ids.get(s)?.broader).toEqual(["agreement"]);
    expect(ids.has("open")).toBe(true);
    expect(ids.has("selected")).toBe(true);
  });
});

const base = {
  $schema: MODEL_ESTIMATE_SCHEMA,
  unit: "MeV",
  uncertainty: { propagated: "3.31e-8", method: "linear", correlations: "omitted" },
} as const;
const me = { ref: "sci.library.codata-2022.electron-mass", role: "calibration", value: "0.51099895069", uncertainty: "1.6e-10" } as const;

describe("model estimate records", () => {
  test("acceptsRecordsWhoseStatusMatchesTheirFacts", () => {
    const calibrationRow = {
      ...base,
      id: "m-e",
      quantity: "electron mass",
      value: "0.51099895069",
      inputs: [me],
      observation: { ...me, role: "observation" },
      comparison: { residual: "0", relative: "0", combinedUncertainty: "2.3e-10", pull: "0" },
      derivation: { status: "calibration", hypotheses: [] },
      agreement: "by-construction",
    };
    expect(ModelEstimateSchema.safeParse(calibrationRow).success).toBe(true);

    const forwardPrediction = {
      ...base,
      id: "m-mu",
      quantity: "muon mass",
      value: "105.65839781",
      inputs: [me],
      observation: { ref: "sci.library.codata-2022.muon-mass", role: "observation", value: "105.6583755", uncertainty: "2.3e-6" },
      comparison: { residual: "2.231e-5", relative: "2.112e-7", combinedUncertainty: "2.3e-6", pull: "9.70" },
      derivation: { status: "derived", basis: { file: "x.md", excerpt: "forward prediction" }, hypotheses: [] },
      agreement: "discrepant",
    };
    const parsed = ModelEstimateSchema.safeParse(forwardPrediction);
    expect(parsed.success).toBe(true);
    expect(isOpen(forwardPrediction)).toBe(true);

    const selectedClose = {
      ...forwardPrediction,
      id: "m-k-over-m-pi",
      comparison: { ...forwardPrediction.comparison, pull: "0.002" },
      derivation: {
        status: "selected",
        basis: { file: "x.md", excerpt: "selected" },
        hypotheses: [],
        selection: { what: "fusion pair (3,4)", basis: { file: "x.md", excerpt: "scan" } },
      },
      agreement: "within-1-sigma",
    };
    expect(ModelEstimateSchema.safeParse(selectedClose).success).toBe(true);
  });

  test("refusesAStatusItsFactsDoNotGive", () => {
    const mislabelled = {
      ...base,
      id: "m-mu",
      quantity: "muon mass",
      value: "105.65839781",
      inputs: [me],
      observation: { ref: "sci.library.codata-2022.muon-mass", role: "observation", value: "105.6583755", uncertainty: "2.3e-6" },
      comparison: { residual: "2.231e-5", relative: "2.112e-7", combinedUncertainty: "2.3e-6", pull: "9.70" },
      derivation: { status: "calibration", basis: { file: "x.md", excerpt: "x" }, hypotheses: [] },
      agreement: "discrepant",
    };
    const r = ModelEstimateSchema.safeParse(mislabelled);
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('the facts give \\"derived\\"');
  });

  test("refusesAFloatValue", () => {
    const r = ModelEstimateSchema.safeParse({
      ...base,
      id: "m-e",
      quantity: "electron mass",
      value: 0.51099895069,
      inputs: [me],
      derivation: { status: "unclassified", hypotheses: [] },
      agreement: "not-compared",
    });
    expect(r.success).toBe(false);
  });
});
