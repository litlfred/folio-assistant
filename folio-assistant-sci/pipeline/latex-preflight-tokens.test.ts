import { describe, it, expect } from "bun:test";
import { extractDefinedMacros, extractMappedUnicode, extractUsedMacros } from "./latex-preflight.ts";

const rec = (text: string, line = 1) => ({ file: "t.tex", line, text });
const names = (text: string) => extractUsedMacros([rec(text)]).map((u) => u.name);

describe("latex-preflight tokens (false positives seen on qou, 2026-12-11)", () => {
  it("reads \\\\ as one control symbol, so a row break before a letter is not a control word", () => {
    expect(names(String.raw`S_x=\begin{pmatrix}0&x\\x&0\end{pmatrix}`)).toEqual(["\\begin", "\\end"]);
    expect(names(String.raw`a\\b\\\alpha`)).toEqual(["\\alpha"]);
  });

  it("still records control words next to control symbols", () => {
    expect(names(String.raw`\%\mathrm{tr}\&\frac`)).toEqual(["\\mathrm", "\\frac"]);
  });

  it("counts the loop variable of \\@for as defined", () => {
    const { defined } = extractDefinedMacros([
      rec(String.raw`\@for\folio@env:={definition,example}\do{%`),
      rec(String.raw`  \AddToHook{env/\folio@env/begin}{}%`, 2),
    ]);
    expect(defined.has("\\folio@env")).toBe(true);
  });
});

describe("latex-preflight unicode", () => {
  it("counts basic Cyrillic as mapped once fontenc loads T2A", () => {
    const mapped = extractMappedUnicode([rec(String.raw`    \usepackage[T2A,T1]{fontenc}%`)]);
    expect(mapped.has("З")).toBe(true);
    expect(mapped.has("а")).toBe(true);
    expect(mapped.has("é")).toBe(false);
  });

  it("does not map Cyrillic without T2A", () => {
    expect(extractMappedUnicode([rec(String.raw`\usepackage[T1]{fontenc}`)]).has("а")).toBe(false);
  });
});
