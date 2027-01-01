import { describe, expect, test } from "bun:test";

import { isLeanVerified, leanIndex, proofQualifiers, proofTitleTail, qualifyProofHeading, splitProof } from "./proof-qualifier.ts";
import { markdownToLatex, renderBlock } from "./render-latex.ts";
import { renderBlockMarkdown, renderSectionMarkdown } from "./render-markdown.ts";
import type { Block, Section } from "../schemas/types.ts";

const thmOk = { kind: "theorem", label: "thm:ok", lean: { ref: "qou:QOU.ok", validation: "leanok" } };
const thmStub = { kind: "theorem", label: "thm:stub", lean: { ref: "qou:QOU.stub", validation: "stub" } };
const blocks = new Map<string, { block: unknown; mdContent: string }>([
  ["ok", { block: thmOk, mdContent: "A statement." }],
  ["stub", { block: thmStub, mdContent: "Another statement." }],
  ["ok-proof", { block: { kind: "proof", label: "prf:ok", of: "thm:ok" }, mdContent: "The argument." }],
  ["stub-proof", { block: { kind: "proof", label: "prf:stub", of: "thm:stub", sketch: true }, mdContent: "By induction." }],
]);

describe("proofQualifier", () => {
  test("Lean verified means built sorry-free", () => {
    expect(isLeanVerified({ validation: "leanok" })).toBe(true);
    expect(isLeanVerified({ sorryFree: true })).toBe(true);
    for (const validation of ["validated", "axioms_only", "stub", "not_checked"]) expect(isLeanVerified({ validation })).toBe(false);
    expect(isLeanVerified(undefined)).toBe(false);
  });

  test("a proof is qualified by its sketch flag and by its own or its result's Lean", () => {
    const leanOf = leanIndex(blocks);
    expect(leanIndex(blocks)).toBe(leanOf);
    expect(proofQualifiers({ kind: "proof", of: "thm:ok" }, leanOf)).toEqual(["Lean verified"]);
    expect(proofQualifiers({ kind: "proof", of: "thm:stub", sketch: true }, leanOf)).toEqual(["sketch"]);
    expect(proofQualifiers({ kind: "proof", sketch: true, lean: { validation: "leanok" } })).toEqual(["sketch", "Lean verified"]);
    expect(proofQualifiers({ kind: "proof", of: "thm:ok" })).toEqual([]);
    expect(proofQualifiers({ kind: "remark", sketch: true })).toEqual([]);
    expect(qualifyProofHeading("Proof", { kind: "proof", sketch: true, lean: { sorryFree: true } })).toBe("Proof (sketch; Lean verified)");
    expect(qualifyProofHeading("Proof", { kind: "proof" })).toBe("Proof");
  });

  test("the Markdown and LaTeX renders print the qualified heading", () => {
    const section = { label: "sec:s", title: "S", blocks: ["ok", "ok-proof", "stub", "stub-proof"] } as unknown as Section;
    const md = renderSectionMarkdown(section, blocks as never);
    expect(md).toContain(`<span class="fa-block-kind">Proof (Lean verified)</span>`);
    expect(md).toContain(`<span class="fa-block-kind">Proof (sketch)</span>`);
    const sketch = renderBlock({ kind: "proof", label: "prf:s", sketch: true, title: "By induction" } as unknown as Block, "Induct.");
    expect(sketch).toContain("\\begin{proof}[{Proof (sketch): By induction}]");
    const plain = renderBlock({ kind: "proof", label: "prf:p" } as unknown as Block, "Done.");
    expect(plain).toContain("\\begin{proof}\n");
    const verified = renderBlock({ kind: "proof", label: "prf:v", of: "thm:ok" } as unknown as Block, "Done.", undefined, undefined, undefined, undefined, leanIndex(blocks));
    expect(verified).toContain("\\begin{proof}[{Proof (Lean verified)}]");
  });

  test("a proof with a step that rests on an external work is cited", () => {
    const citedSteps = [{ cite: "rosen2002", locator: "Thm 5.4" }];
    expect(proofQualifiers({ kind: "proof", citedSteps })).toEqual(["cited"]);
    expect(proofQualifiers({ kind: "proof", citedSteps: [] })).toEqual([]);
    expect(proofQualifiers({ kind: "proof", cites: ["rosen2002"] })).toEqual([]);
    expect(qualifyProofHeading("Proof", { kind: "proof", sketch: true, citedSteps, lean: { sorryFree: true } })).toBe("Proof (sketch; cited; Lean verified)");
  });
});

describe("proofTitleTail", () => {
  test("the title does not say Proof again", () => {
    expect(proofTitleTail("Proof of the bound")).toBe(" of the bound");
    expect(proofTitleTail("Proof that $a < b$")).toBe(" that $a < b$");
    expect(proofTitleTail("Proof: The bound")).toBe(": The bound");
    expect(proofTitleTail("The bound")).toBe(": The bound");
    expect(proofTitleTail("Proof-theoretic strength")).toBe(": Proof-theoretic strength");
    expect(proofTitleTail("Preuve de la borne", "Preuve")).toBe(" de la borne");
    for (const none of [undefined, "", "Proof", "Proof."]) expect(proofTitleTail(none)).toBe("");
  });

  test("both renders print Proof once", () => {
    const block = { kind: "proof", label: "prf:b", title: "Proof of the bound", citedSteps: [{ cite: "x" }] } as unknown as Block;
    expect(renderBlock(block, "Done.")).toContain("\\begin{proof}[{Proof (cited) of the bound}]");
    expect(renderBlockMarkdown({ block, mdContent: "Done." })).toContain(`<span class="fa-block-kind">Proof (cited)</span> **of the bound.** Done.`);
    const colon = { kind: "proof", label: "prf:c", title: "Proof: The bound" } as unknown as Block;
    expect(renderBlock(colon, "Done.")).toContain("\\begin{proof}[{Proof: The bound}]");
    expect(renderBlockMarkdown({ block: colon, mdContent: "Done." })).toContain(`<span class="fa-block-kind">Proof:</span> **The bound.** Done.`);
  });
});

describe("splitProof", () => {
  const cases: Array<[name: string, md: string, proof: string, after: string]> = [
    ["a mark after the last sentence", "So $a = b$. $\\square$\n", "So $a = b$.", ""],
    ["a mark with its own spacing", "So $a = b$.\n$\\qquad\\blacksquare$", "So $a = b$.", ""],
    ["a mark on its own line", "So $a = b$.\n\n∎", "So $a = b$.", ""],
    ["a mark inside closing emphasis", "*Item 2.* *Done. $\\square$*", "*Item 2.* *Done.*", ""],
    ["a mark in the last display", "Hence\n\n$$\na = b. \\qquad\\square\n$$", "Hence\n\n$$\na = b.\n$$", ""],
    ["a mark in a one-line display", "Hence\n\n$$a = b. \\quad \\square$$", "Hence\n\n$$a = b.$$", ""],
    ["a remark after the mark", "Done. $\\square$\n\n> **Erratum.** A sign.", "Done.", "> **Erratum.** A sign."],
    ["a remark on the mark's line", "Done. $\\square$ This is Jordan's case.", "Done.", "This is Jordan's case."],
    ["the last of several marks", "(a) Done. $\\square$\n\n(b) Done. $\\square$\n\nNote.", "(a) Done. $\\square$\n\n(b) Done.", "Note."],
    ["no mark", "Done.", "Done.", ""],
    ["a leading Proof", "**Proof.** Done. $\\square$", "Done.", ""],
    ["a leading phrase that is not the bare word", "**Proof of part (1).** Done.", "**Proof of part (1).** Done.", ""],
    ["the symbol in a formula", "The box $\\square = (i, j)$ has $\\sum_\\square$", "The box $\\square = (i, j)$ has $\\sum_\\square$", ""],
  ];
  for (const [name, md, proof, after] of cases) test(name, () => expect(splitProof(md)).toEqual({ proof, after }));

  test("the renders put the text after the mark outside the proof", () => {
    const block = { kind: "proof", label: "prf:b" } as unknown as Block;
    const md = "Done. $\\square$\n\nA remark.";
    const tex = renderBlock(block, md);
    expect(tex).not.toContain("\\square");
    expect(tex.indexOf("A remark.")).toBeGreaterThan(tex.indexOf("\\end{proof}"));
    const page = renderBlockMarkdown({ block, mdContent: md });
    expect(page).not.toContain("\\square");
    expect(page.indexOf("A remark.")).toBeGreaterThan(page.indexOf("</div>"));
  });
});

describe("display math spacing in LaTeX", () => {
  test("no blank line before a display, and after it only where the author left one", () => {
    expect(markdownToLatex("Hence\n\n$$\na = b\n$$\nwhich ends it.")).toBe("Hence\n\\[\na = b\n\\]\nwhich ends it.");
    expect(markdownToLatex("Hence\n$$\na = b\n$$\n\nNext.")).toBe("Hence\n\\[\na = b\n\\]\n\nNext.");
    expect(markdownToLatex("One.\n\nTwo.")).toBe("One.\n\nTwo.");
  });
});
