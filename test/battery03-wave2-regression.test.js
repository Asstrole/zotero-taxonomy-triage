"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const IrbShieldCore = require("../addon/content/irb-shield-core.js");

describe("Battery 03 Wave 2 — Zotero Taxonomy Triage Hardening (FA-01, FA-03, FA-17, FA-19, FA-20, FA-31, FA-35, FA-42)", () => {
  it("scrubs NFC + underscore/space variants via shared irb-shield-core.js", () => {
    const store = IrbShieldCore.normalizePseudonymStore({
      entries: [{ real: "Maria_Silva", pseudonym: "$1-P01" }],
    });
    const res = IrbShieldCore.scrubTextWithShield("Quote by Maria Silva and Maria_Silva.", store, { isExternal: true });
    assert.equal(res.text.includes("Maria"), false);
    assert.equal(res.text.includes("$1-P01"), true);
  });

  it("verifies fail-closed IRB exporter gates, Feed-item guard, radar render fix, and theme listener", () => {
    const src = fs.readFileSync(path.join(__dirname, "../addon/content/taxonomy-triage.js"), "utf8");
    assert.match(src, /async function loadZoteroIrbScrubberFailClosed/);
    assert.equal(src.includes("renderRadarItemPaneContent("), false, "Dead call renderRadarItemPaneContent must be removed");
    assert.equal(src.includes("resolveActiveTaxonomy()"), false, "Undefined resolveActiveTaxonomy must be resolveTaxonomy");
    assert.match(src, /isFeedItem/);
    assert.match(src, /libraryType === "feed"/);
    const ccSrc = fs.readFileSync(path.join(__dirname, "../addon/content/command-center.js"), "utf8");
    assert.match(ccSrc, /data-color-scheme/);
    assert.match(ccSrc, /onThemeMediaChange/);
    const objCss = fs.readFileSync(path.join(__dirname, "../addon/content/objectives.css"), "utf8");
    assert.match(objCss, /:not\(\.aa-zsuite-btn\)/);
  });

  it("B6-S2-F01..F04: multi-store fail-closed IRB loader inspects ProfD/aporia-irb-shield-local-only.json & realToPseudo, auto-harvests live .qdc, and scrubs Executive_Poster.pdf", () => {
    const src = fs.readFileSync(path.join(__dirname, "../addon/content/taxonomy-triage.js"), "utf8");
    assert.match(src, /aporia-irb-shield-local-only\.json/, "loadZoteroIrbScrubberFailClosed must inspect ProfD local IRB store");
    assert.match(src, /realToPseudo/, "parseIrbKeyPairsStrict must accept realToPseudo plain-object maps");
    assert.match(src, /Zotero\.QualitativeStudio/, "loadZoteroIrbScrubberFailClosed must inspect QualitativeStudio IRB store");
    assert.match(src, /af\.posterSpec/, "exportColleagueShareKitViaPicker must regenerate posterSpec with IRB scrubbing");

    const ccSrc = fs.readFileSync(path.join(__dirname, "../addon/content/command-center.js"), "utf8");
    assert.match(ccSrc, /live\.qdcXml \|\| live\.xml/, "resolveZoteroQualitativeCodebookForShare must accept qdcXml or xml");

    const CommandCenterCore = require("../addon/content/command-center-core.js");
    const store = IrbShieldCore.normalizePseudonymStore({
      enabled: true,
      realToPseudo: { Dillion: "P-DILL-03", Newman: "P-ALPHA-01" },
    });
    const scrubFn = (s) => IrbShieldCore.scrubTextWithShield(String(s || ""), store, { force: true }).text;
    const pdfRes = CommandCenterCore.renderAnalyticsChartPDF(
      "executive_one_pager",
      {
        paperCount: 3,
        passageCount: 10,
        topAuthors: [{ author: "Newman2019", count: 6 }],
        slotCounts: { 1: 4 },
      },
      { scopeName: "Paper01_Dillion2026 & @dillionPsychology2026", dateISO: "2026-12-30", irbScrubber: scrubFn }
    );
    const pdfLatin1 = Buffer.from(pdfRes.bytes).toString("latin1");
    assert.equal(/dillion|newman/i.test(pdfLatin1), false, "scrubbed PDF stream must contain zero real participant tokens");
    assert.equal(pdfLatin1.includes("P-ALPHA-01") || pdfLatin1.includes("P-DILL-03"), true);
  });
});
