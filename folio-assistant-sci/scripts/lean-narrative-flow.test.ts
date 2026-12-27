import { describe, expect, test } from "bun:test";

import { judgeChapter, listShare, type Section } from "./lean-narrative-flow.ts";

const LONG = "This paragraph explains why the reader needs the next statement, what problem it answers in the subject, and how the threads of the chapter meet at this point before the formal block arrives.";
const p = (name: string, md = LONG) => ({ name, kind: "prose", md });
const f = (name: string, kind = "theorem") => ({ name, kind, md: "**Theorem.** A statement." });
const sec = (title: string, items: Section["items"], label = "sec:x") => ({ title, label, items });

describe("a chapter weaves its formal blocks into prose", () => {
  test("bracketedFormalBlocksPass", () => {
    const s = sec("Yoneda", [p("a"), f("thm"), { name: "prf", kind: "proof", md: "" }, p("b"), f("def", "definition"), p("c")]);
    expect(judgeChapter([s])).toEqual([]);
  });

  test("adjacentFormalBlocksFail", () => {
    const s = sec("Yoneda", [p("a"), f("d1", "definition"), f("d2", "definition"), p("b", "Too short.")]);
    const problems = judgeChapter([s]).map((x) => `${x.block}:${x.problem.split(":")[0]}`);
    expect(problems).toEqual(["d1:no explanation after this definition", "d2:no explanation before this definition", "d2:no explanation after this definition"]);
  });

  test("sectionsGroupedByKindFail", () => {
    const s = sec("Key results", [p("a"), f("thm"), p("b")]);
    expect(judgeChapter([s]).map((x) => x.problem)).toEqual([expect.stringContaining("groups blocks by kind")]);
  });

  test("listLikeProseFailsAndModuleTablesAreExempt", () => {
    const list = "Intro.\n\n- one\n- two\n- three\n";
    expect(listShare(list).items).toBe(3);
    expect(judgeChapter([sec("Threads", [p("a", list)])]).map((x) => x.problem)).toEqual([expect.stringContaining("reads like a list")]);
    expect(judgeChapter([sec("Modules", [p("m", list)], "sec:01-x-modules")])).toEqual([]);
  });
});
