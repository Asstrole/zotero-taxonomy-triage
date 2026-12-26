"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SELF_ROOT = path.resolve(__dirname, "..");
const PUBLIC_REPOS_DIR = path.resolve(__dirname, "..", "..");
const ZOTERO_REPOS = [
  "zotero-library-sentinel",
  "zotero-taxonomy-notetaker",
  "zotero-taxonomy-triage",
  "zotero-taxonomy-constellation",
  "zotero-citation-provenance",
  "zotero-atelier-organon",
];

function resolveRepoRoot(repo) {
  if (repo === "zotero-taxonomy-triage" && fs.existsSync(path.join(SELF_ROOT, "addon", "manifest.json"))) {
    return SELF_ROOT;
  }
  const candidate = path.join(PUBLIC_REPOS_DIR, repo);
  return fs.existsSync(path.join(candidate, "addon", "manifest.json")) ? candidate : null;
}

describe("Zotero 11 (Firefox 153 ESR) Suite Compatibility — A1, A2, D3 & D4", () => {
  it("declares strict_max_version 11.* and uses loadSubScriptWithOptions(allowUnsafeURL: true) across checked-out add-ons", () => {
    let checked = 0;
    for (const repo of ZOTERO_REPOS) {
      const repoRoot = resolveRepoRoot(repo);
      if (!repoRoot) continue;
      checked += 1;
      const manifestPath = path.join(repoRoot, "addon", "manifest.json");
      const bootstrapPath = path.join(repoRoot, "addon", "bootstrap.js");
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      assert.equal(
        manifest.applications?.zotero?.strict_max_version,
        "11.*",
        `${repo}/addon/manifest.json must target strict_max_version "11.*"`
      );
      const bootstrapSrc = fs.readFileSync(bootstrapPath, "utf8");
      assert.match(
        bootstrapSrc,
        /loadSubScriptWithOptions\s*\([\s\S]*?allowUnsafeURL\s*:\s*true/,
        `${repo}/addon/bootstrap.js must use loadSubScriptWithOptions with allowUnsafeURL: true for Firefox 153 ESR`
      );
    }
    assert.ok(checked >= 1, "At least zotero-taxonomy-triage itself must be verified");
  });

  it("resolves active Zotero 11 window/tab via Zotero.getActiveZoteroPane() and zp.document.defaultView (never zp.window)", () => {
    const organonRoot = resolveRepoRoot("zotero-atelier-organon") || SELF_ROOT;
    const pgZoteroSrc = fs.readFileSync(
      path.join(organonRoot, "addon", "content", "pipeline-guide-zotero.js"),
      "utf8"
    );
    assert.match(pgZoteroSrc, /\.getActiveZoteroPane/);
    assert.match(pgZoteroSrc, /document\??\.defaultView/);

    const triageSrc = fs.readFileSync(
      path.join(SELF_ROOT, "addon", "content", "taxonomy-triage.js"),
      "utf8"
    );
    assert.match(triageSrc, /function getActiveZoteroPaneSafe\(\)/);
    assert.match(triageSrc, /active_reader_pages/);
    assert.match(triageSrc, /zotero_version/);
    assert.match(triageSrc, /"originalDate"/);
  });
});
