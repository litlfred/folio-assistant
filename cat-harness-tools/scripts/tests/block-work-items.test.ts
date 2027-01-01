import { describe, expect, test } from "bun:test";
import type { BeanNode } from "../beans.ts";
import { BLOCK_WORK_SCHEMA, blockWorkItems, labelsIn } from "../lib/block-work-items.ts";

const bean = (p: Partial<BeanNode> & { id: string }): BeanNode =>
  ({ file: `beans/defs/${p.id}.md`, title: "", status: "todo", type: "task", priority: "normal", parent: "", blocking: [], createdAt: "", updatedAt: "", body: "", ...p }) as BeanNode;

describe("block-work-items: open work items per content block (owner, 2026-12-27)", () => {
  test("labelsIn finds block labels, once each, and not inside paths or URLs", () => {
    expect(labelsIn("See def:foo-bar and prop:x; again def:foo-bar.")).toEqual(["def:foo-bar", "prop:x"]);
    expect(labelsIn("https://x/#def:foo or a/def:foo or qou:def:foo")).toEqual([]);
    expect(labelsIn("cfg:foo note:bar")).toEqual([]);
  });

  test("targets: is a target link, a label in the text a mention; closed beans are left out; bugs sort first", () => {
    const doc = blockWorkItems(
      [
        bean({ id: "a", title: "Tidy", body: "about def:x", priority: "high" }),
        bean({ id: "b", title: "Wrong sign in def:x", type: "bug" }),
        bean({ id: "c", targets: ["def:x"], body: "also def:x" }),
        bean({ id: "d", status: "completed", type: "bug", targets: ["def:x"] }),
        bean({ id: "e", status: "scrapped", body: "def:x" }),
      ],
      "../beans/",
    );
    expect(doc.$schema).toBe(BLOCK_WORK_SCHEMA);
    expect(doc.board).toBe("../beans/");
    expect(doc.blocks["def:x"]!.map((i) => [i.id, i.link])).toEqual([["b", "mention"], ["c", "target"], ["a", "mention"]]);
    expect(doc.blocks["def:x"]![0]!.page).toBe("b/");
  });
});
