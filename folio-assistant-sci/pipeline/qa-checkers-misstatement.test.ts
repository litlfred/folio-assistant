/**
 * Unit tests for `pipeline/qa-checkers-misstatement.ts`: the sweep half of
 * the knot and link census seed check reads the probe's witness and never
 * reports a block it did not check as a pass.
 */
import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { instanceDeclarationFilename } from "@litlfred/cat-harness-tools/schemas/kg/cat-harness.js";

import { checkKnotLinkCensus, KNOT_LINK_WITNESS_SCHEMA, knotLinkWitnessPath } from "./qa-checkers-misstatement.ts";

const MISLABEL = "| $7^2_1$ (Whitehead-pair) | coupling |\n";

function sha12(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}

/** A folio root with one block and, optionally, a witness for it. */
function folio(md: string, witness?: (sha: string) => object): { root: string; mdPath: string; done: () => void } {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "klc-")));
  writeFileSync(join(root, instanceDeclarationFilename("probe")), JSON.stringify({ name: "probe", directories: [] }));
  const mdPath = join(root, "folio", "block.md");
  mkdirSync(dirname(mdPath), { recursive: true });
  writeFileSync(mdPath, md);
  if (witness) {
    const w = knotLinkWitnessPath(root);
    mkdirSync(dirname(w), { recursive: true });
    writeFileSync(w, JSON.stringify(witness(sha12(md))));
  }
  return { root, mdPath, done: () => rmSync(root, { recursive: true, force: true }) };
}

const disagreeing = (sha: string) => ({
  $schema: KNOT_LINK_WITNESS_SCHEMA,
  generated_at: "2026-12-15T00:00:00Z",
  files: {
    "folio/block.md": {
      md_sha: sha,
      assertions: [
        { line: 1, kind: "nickname", claimed: "Whitehead", agree: false, note: "Whitehead is 5^2_1, which is none of 7^2_1 on this line" },
      ],
    },
  },
});

describe("the knot-link census checker", () => {
  test("naNoKnot: a block that names no knot or link is n/a", () => {
    const f = folio("The proton mass is a calibration.\n");
    try {
      expect(checkKnotLinkCensus({ md: f.mdPath }, f.root).result).toBe("n/a");
    } finally {
      f.done();
    }
  });

  test("warnsOnDisagreement: a pairing SnapPy disagrees with is a warn naming its line", () => {
    const f = folio(MISLABEL, disagreeing);
    try {
      const r = checkKnotLinkCensus({ md: f.mdPath }, f.root);
      expect(r.result).toBe("warn");
      expect(r.hits).toHaveLength(1);
      expect(r.hits[0].line).toBe(1);
      expect(r.hits[0].text).toContain("5^2_1");
    } finally {
      f.done();
    }
  });

  test("passesWhenAllAgree: every pairing agreeing is a pass", () => {
    const f = folio("the Whitehead link $5^2_1$\n", (sha) => ({
      $schema: KNOT_LINK_WITNESS_SCHEMA,
      files: { "folio/block.md": { md_sha: sha, assertions: [{ line: 1, kind: "nickname", claimed: "Whitehead", agree: true, note: "" }] } },
    }));
    try {
      expect(checkKnotLinkCensus({ md: f.mdPath }, f.root).result).toBe("pass");
    } finally {
      f.done();
    }
  });

  test("staleIsNotPass: a block edited since the witness was written is a warn", () => {
    const f = folio(MISLABEL, (sha) => disagreeing(sha.replace(/./, "0")));
    try {
      const r = checkKnotLinkCensus({ md: f.mdPath }, f.root);
      expect(r.result).toBe("warn");
      expect(r.notes).toContain("Stale");
    } finally {
      f.done();
    }
  });

  test("missingIsNotPass: no witness, or a witness without the block, is a warn", () => {
    const none = folio(MISLABEL);
    const other = folio(MISLABEL, () => ({ $schema: KNOT_LINK_WITNESS_SCHEMA, files: {} }));
    try {
      expect(checkKnotLinkCensus({ md: none.mdPath }, none.root).result).toBe("warn");
      expect(checkKnotLinkCensus({ md: other.mdPath }, other.root).result).toBe("warn");
    } finally {
      none.done();
      other.done();
    }
  });
});
