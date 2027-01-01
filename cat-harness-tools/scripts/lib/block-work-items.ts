/**
 * block-work-items.ts — which open work items are about which content block.
 *
 * Owner, 2026-12-27 (qou thread "Show related bugs on content blocks"): a
 * block's right-hand panel lists the bugs about it, and the block carries a
 * badge with their number, beside the 📖 references badge. "Bugs are work
 * items": the source is the bean store.
 *
 * A bean is about a block in one of two ways, and the record says which:
 *
 *  - `target` — the bean's front-matter `targets:` names the block's label
 *    (`BeanFrontMatterSchema.targets`, folio-assistant-f227). This is the
 *    formal link.
 *  - `mention` — the bean's title or body names the label (`def:foo`,
 *    `prop:bar`, …). Measured on qou 2026-12-27: no bean used `targets:` yet,
 *    while 517 of 1,583 open beans named a block label, so without this the
 *    panel would be empty everywhere. A mention is weaker and is shown as one.
 *
 * Only OPEN beans (todo, in-progress, draft) are listed: a closed bug is not a
 * bug about the block now. Within a block, bugs come first, then by priority.
 *
 * The document is `folio-block-work-items/v1`. Each item's `page` is relative
 * to the board directory `board`, which is itself relative to the document,
 * so the file can sit anywhere on the site (the site chrome names it in
 * `<meta name="fa-block-work-src">`).
 */
import type { BeanNode } from "../beans.ts";

export const BLOCK_WORK_SCHEMA = "folio-block-work-items/v1";

/** The statuses a work item is open in. */
export const OPEN_STATUSES: ReadonlySet<string> = new Set(["todo", "in-progress", "draft"]);

/**
 * A content-block label as prose writes it: a kind prefix, a colon, a slug.
 * The prefixes are the label prefixes of the block kinds (AGENTS.md type
 * table) plus `alg:` (algorithm blocks) and `eq:`.
 */
const LABEL_RE = /(?<![\w:/.#-])(?:def|thm|lem|prop|cor|conj|rem|ex|sim|alg|eq):[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?![\w-])/g;

const PRIORITY_RANK: Record<string, number> = { critical: 0, high: 1, normal: 2, low: 3, deferred: 4 };

export interface BlockWorkItem {
  id: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  /** `target` (front-matter `targets:`) or `mention` (named in the title or body). */
  link: "target" | "mention";
  /** The bean's page, relative to the board directory. */
  page: string;
}

export interface BlockWorkDocument {
  $schema: typeof BLOCK_WORK_SCHEMA;
  /** The board directory, relative to this document. */
  board: string;
  /** Labels with at least one open item; items sorted bugs first. */
  blocks: Record<string, BlockWorkItem[]>;
}

/** The block labels a text names, each once, in order of first appearance. */
export function labelsIn(text: string): string[] {
  return [...new Set(text.match(LABEL_RE) ?? [])];
}

export function blockWorkItems(beans: readonly BeanNode[], board: string): BlockWorkDocument {
  const blocks = new Map<string, Map<string, BlockWorkItem>>();
  for (const b of beans) {
    if (!OPEN_STATUSES.has(b.status)) continue;
    const add = (label: string, link: BlockWorkItem["link"]) => {
      let m = blocks.get(label);
      if (!m) blocks.set(label, (m = new Map()));
      const had = m.get(b.id);
      if (had && (had.link === "target" || link === "mention")) return;
      m.set(b.id, { id: b.id, title: b.title, type: b.type, status: b.status, priority: b.priority, link, page: `${encodeURIComponent(b.id)}/` });
    };
    for (const t of b.targets ?? []) if (t.trim()) add(t.trim(), "target");
    for (const l of labelsIn(`${b.title}\n${b.body}`)) add(l, "mention");
  }
  const rank = (i: BlockWorkItem) => [
    i.type === "bug" ? 0 : 1,
    i.link === "target" ? 0 : 1,
    PRIORITY_RANK[i.priority] ?? 2,
  ];
  const cmp = (a: BlockWorkItem, b: BlockWorkItem) => {
    const ra = rank(a), rb = rank(b);
    for (let k = 0; k < ra.length; k++) if (ra[k] !== rb[k]) return ra[k]! - rb[k]!;
    return a.id.localeCompare(b.id);
  };
  const out: Record<string, BlockWorkItem[]> = {};
  for (const label of [...blocks.keys()].sort()) out[label] = [...blocks.get(label)!.values()].sort(cmp);
  return { $schema: BLOCK_WORK_SCHEMA, board, blocks: out };
}
