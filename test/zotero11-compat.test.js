"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const PUBLIC_REPOS_DIR = path.resolve(__dirname, "..", "..");
const ZOTERO_REPOS = [
  "zotero-library-sentinel",
  "zotero-taxonomy-notetaker",
  "zotero-taxonomy-triage",
  "zotero-taxonomy-constellation",
  "zotero-citation-provenance",
  "zotero-atelier-organon",
];

describe("Zotero 11 (Firefox 153 ESR) Suite Compatibility — A1, A2, D3 & D4", () => {
  it("declares strict_max_version 11.* and uses loadSubScriptWithOptions(allowUnsafeURL: true) across all 6 add-ons", () => {
    for (const repo of ZOTERO_REPOS) {
      const manifestPath = path.join(PUBLIC_REPOS_DIR, repo, "addon", "manifest.json");
      const bootstrapPath = path.join(PUBLIC_REPOS_DIR, repo, "addon", "bootstrap.js");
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
  });

  it("resolves active Zotero 11 window/tab via Zotero.getActiveZoteroPane() and zp.document.defaultView (never zp.window)", () => {
    const pgZoteroSrc = fs.readFileSync(
      path.join(PUBLIC_REPOS_DIR, "zotero-atelier-organon", "addon", "content", "pipeline-guide-zotero.js"),
      "utf8"
    );
    assert.match(pgZoteroSrc, /\.getActiveZoteroPane/);
    assert.match(pgZoteroSrc, /document\??\.defaultView/);

    const triageSrc = fs.readFileSync(
      path.join(PUBLIC_REPOS_DIR, "zotero-taxonomy-triage", "addon", "content", "taxonomy-triage.js"),
      "utf8"
    );
    assert.match(triageSrc, /function getActiveZoteroPaneSafe\(\)/);
    assert.match(triageSrc, /active_reader_pages/);
    assert.match(triageSrc, /zotero_version/);
    assert.match(triageSrc, /"originalDate"/);
  });
});
