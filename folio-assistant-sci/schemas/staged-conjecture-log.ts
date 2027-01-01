/**
 * `staged-conjecture-log/v1`: how far the formalisation of one published result
 * has got, and what each attempt met. Written by `Task_LogAttempt` and
 * `Task_Carrier` of `Process_FormaliseLiteratureResult` (skill
 * `formalise-literature-result`, § "Staged attempts"; qou bean qou-z1z1, FLR 7).
 *
 * The stage is a claim about evidence, so each stage carries the evidence the
 * skill asks for:
 *
 * - `conjectured`: stated, and no attempt logged;
 * - `attempted`: at least one logged attempt;
 * - `proved`: the declaration's axioms, with no `sorryAx` among them;
 * - `refuted-scope-a`: why the statement does not hold or apply in this setting;
 * - `refuted-structural-b`: the proved invariant that forbids it.
 *
 * A paper's own statement is not refuted by this process, so only a record
 * whose subject is a generalisation can hold a refuted stage.
 *
 * This is the per-result log of the formalisation process. The register of a
 * folio's own open problems is `folio-conjecture-register/v1`.
 *
 * @module folio-assistant-sci/schemas/staged-conjecture-log
 * @graphNode schema
 */

import { z } from "zod";

export const STAGED_CONJECTURE_LOG_SCHEMA = "staged-conjecture-log/v1" as const;

export const CONJECTURE_STAGES = [
  "conjectured",
  "attempted",
  "proved",
  "refuted-scope-a",
  "refuted-structural-b",
] as const;
export type ConjectureStage = (typeof CONJECTURE_STAGES)[number];

/** The axiom Lean reports for a declaration that rests on a `sorry`. */
const SORRY_AXIOM = "sorryAx";

/** One attempt that did not close. */
export const StagedAttemptSchema = z
  .object({
    at: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "at is an ISO date"),
    /** A session id or a person. */
    by: z.string().min(1),
    /** The step of the paper's proof the attempt was on. */
    paperStep: z.string().min(1),
    tried: z.string().min(1),
    stoppedAt: z.string().min(1),
    /** Lean's own message. Absent when the attempt stopped before Lean ran. */
    leanError: z.string().min(1).optional(),
  })
  .strict();

export type StagedAttempt = z.infer<typeof StagedAttemptSchema>;

export const StagedConjectureLogSchema = z
  .object({
    schema: z.literal(STAGED_CONJECTURE_LOG_SCHEMA),
    /** The claim node: `<doc-id>#<kind>:<number>`. */
    claim: z.string().regex(/^[^#\s]+#[a-z-]+:[^\s]+$/, "claim is <doc-id>#<kind>:<number>"),
    /** The Lean declaration that states it: a named hypothesis, or the theorem once proved. */
    decl: z.string().min(1),
    /** Whether `decl` states the paper's result or a generalisation of it. */
    subject: z.enum(["paper-statement", "generalisation"]),
    stage: z.enum(CONJECTURE_STAGES),
    attempts: z.array(StagedAttemptSchema),
    /** `#print axioms` of `decl`, one name per entry. An empty list means no axioms. */
    axioms: z.array(z.string().min(1)).optional(),
    refutation: z
      .object({
        /** What fails, and in which setting. */
        reason: z.string().min(1),
        /** The proved invariant that forbids the statement: a declaration or block label. */
        invariant: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((log, ctx) => {
    const refuse = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    const refuted = log.stage === "refuted-scope-a" || log.stage === "refuted-structural-b";

    if (log.stage === "conjectured" && log.attempts.length > 0)
      refuse("attempts", "a conjectured result has no logged attempt; its stage is attempted");
    if (log.stage === "attempted" && log.attempts.length === 0)
      refuse("attempts", "an attempted result has at least one logged attempt");

    if (log.stage === "proved" && log.axioms === undefined)
      refuse("axioms", "a proved result records the output of #print axioms");
    if (log.stage === "proved" && log.axioms?.some((a) => a.trim() === SORRY_AXIOM))
      refuse("axioms", `a proved result does not rest on ${SORRY_AXIOM}`);

    if (refuted && log.subject !== "generalisation")
      refuse("subject", "a paper's own statement is not refuted here; only a generalisation is");
    if (refuted && log.refutation === undefined) refuse("refutation", "a refuted stage says why");
    if (!refuted && log.refutation !== undefined)
      refuse("refutation", "only a refuted stage carries a refutation");
    if (log.stage === "refuted-structural-b" && log.refutation && !log.refutation.invariant)
      refuse("refutation", "a structural refutation cites the proved invariant that forbids the statement");
  });

export type StagedConjectureLog = z.infer<typeof StagedConjectureLogSchema>;

/**
 * Append an attempt that did not close. A `conjectured` result becomes
 * `attempted`. A result already proved or refuted takes no further attempts.
 */
export function logAttempt(log: StagedConjectureLog, attempt: StagedAttempt): StagedConjectureLog {
  if (log.stage !== "conjectured" && log.stage !== "attempted")
    throw new Error(`${log.decl} is ${log.stage}; an attempt is logged only while the result is open`);
  return StagedConjectureLogSchema.parse({
    ...log,
    stage: "attempted",
    attempts: [...log.attempts, attempt],
  });
}
