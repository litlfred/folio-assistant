/**
 * The banner's ways out of a preview (owner, 2026-12-27): "All previews" and
 * "Main site", derived from the preview root so they show even when
 * staging.json or the client script cannot be loaded.
 */
import { describe, expect, test } from "bun:test";
import { CLIENT, LOADER } from "../../staging-banner.ts";

describe("staging banner navigation links", () => {
  test("the client derives both links from the preview root", () => {
    expect(CLIENT).toContain("function nav(d,r)");
    expect(CLIENT).toContain("link(m[1]+m[2]+'/','All previews')");
    expect(CLIENT).toContain("link(m[1],'Main site')");
  });
  test("the client shows them beside the branch and when staging.json fails", () => {
    expect(CLIENT).toMatch(/d\.appendChild\(b\);\n  nav\(d,r\);/);
    expect(CLIENT).toMatch(/build details unavailable';nav\(d,r\);/);
  });
  test("the loader shows them when the client script itself fails", () => {
    expect(LOADER).toContain("'All previews'");
    expect(LOADER).toContain("'Main site'");
  });
  test("the preview-root expression yields the board and the site", () => {
    const m = "/qou/branches/claude-x/".match(/^(.*\/)(branches|STAGING)\/[^/]+\/$/)!;
    expect(m[1] + m[2] + "/").toBe("/qou/branches/");
    expect(m[1]).toBe("/qou/");
  });
});
