"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const pipeCore = require("../addon/content/pipeline-guide-core.js");
globalThis.AporiaPipelineGuideCore = pipeCore;
const pgz = require("../addon/content/pipeline-guide-zotero.js");

describe("Universal 2-Compartment Atelier Cart (Zotero 7–11)", () => {
  it("isolates Colleague Share Kit from Diagnostic Snaps, clones into main Zotero compartment, and blocks IRB leaks", async () => {
    const fakeZotero = {};
    const mainWin = {
      Zotero: fakeZotero,
      Object,
      Array,
      AporiaPipelineGuideCore: pipeCore,
    };
    fakeZotero.getMainWindow = () => mainWin;
    fakeZotero.getMainWindows = () => [mainWin];

    const capStore = pgz.getZoteroCaptureCartStore(mainWin);
    const shareStore = pgz.getZoteroShareKitCartStore(mainWin);
    capStore.items.length = 0;
    shareStore.items.length = 0;

    // Seed a diagnostic snap in compartment B
    capStore.items.push({ id: "zsnap_1", label: "Diagnostic Snap #1" });

    // Stage legitimate virtual deliverable + blocked IRB path + blocked inner IRB schema from a child window
    const childDialogWin = {
      opener: mainWin,
      Zotero: fakeZotero,
    };

    const res = await pgz.stageZoteroShareKitAssets(
      childDialogWin,
      [
        {
          id: "ext_sentinel_hygiene",
          title: "Library Sentinel Hygiene Report",
          fileName: "Sentinel_Hygiene_Report.md",
          ext: ".md",
          stageId: "l0",
          sourceLabel: "Library Sentinel",
          content: "# Hygiene Report\n\nScore: 96/100\n",
          tags: ["#library-sentinel"],
        },
        {
          id: "irb_blocked_file",
          filePath: "/study/_IRB_Local_Only/pseudonyms.json",
          title: "Master Key",
          content: "secret",
        },
        {
          id: "irb_blocked_schema",
          fileName: "innocent.json",
          title: "Hidden Key",
          content: '{"realToPseudo":{"Jane Doe":"P04"}}',
        },
      ],
      { stageId: "l0", sourceLabel: "Library Sentinel", openShareTab: false }
    );

    assert.equal(res.ok, true);
    assert.equal(res.stagedCount, 1, "only the non-IRB deliverable may enter Share Kit");
    assert.equal(shareStore.items.length, 1);
    assert.equal(shareStore.items[0].id, "ext_sentinel_hygiene");
    assert.equal(Object.getPrototypeOf(shareStore.items[0]), mainWin.Object.prototype, "cloned into main compartment");
    assert.equal(capStore.items.length, 1, "Diagnostic Snaps compartment stays strictly separate");

    // Unstage and verify Diagnostic Snaps remain intact
    pgz.unstageZoteroShareKitAssets(childDialogWin, ["ext_sentinel_hygiene"]);
    assert.equal(shareStore.items.length, 0);
    assert.equal(capStore.items.length, 1);
  });
});
