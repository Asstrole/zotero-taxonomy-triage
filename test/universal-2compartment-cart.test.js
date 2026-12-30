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

  it("B5-S3-F01, B5-S3-F02 & B5-S4-F02: actively scrubs Zotero Share Kit deliverables with profile IRB Shield, fails closed on corrupt JSON, blocks _IRB_Key_Local_Only/*, and snapshots L1.5/L3.5 Chronicle levels", async () => {
    const fs = require("node:fs");
    const os = require("node:os");
    const path = require("node:path");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aa-zot-irb-test-"));
    const irbFile = path.join(tmpDir, "aporia-irb-shield-local-only.json");
    try {
      fs.writeFileSync(
        irbFile,
        JSON.stringify({ enabled: true, realToPseudo: { "Dr. Maria Alvarez": "Participant_P07" } }),
        "utf8"
      );

      const regPlugins = new Map([
        [
          "zotero-qualitative-studio",
          {
            id: "zotero-qualitative-studio",
            getChronicleLevelReport: () => ({
              level: "L1.5",
              pluginId: "zotero-qualitative-studio",
              pluginName: "Qualitative Studio (Zotero)",
              hasRun: true,
              hasActivity: true,
              headline: "12 coded segments · 3 memos",
            }),
          },
        ],
        [
          "zotero-evidence-loom",
          {
            id: "zotero-evidence-loom",
            getChronicleLevelReport: () => ({
              level: "L3.5",
              pluginId: "zotero-evidence-loom",
              pluginName: "Evidence Loom (Zotero)",
              hasRun: true,
              hasActivity: true,
              headline: "18 cards · Readiness 92/100",
            }),
          },
        ],
      ]);

      const fakeZotero = {
        Profile: { dir: tmpDir },
        ResearcherSuiteRegistry: {
          getPlugin: (id) => regPlugins.get(id) || null,
          listPlugins: () => [...regPlugins.values()],
        },
      };
      const mainWin = {
        Zotero: fakeZotero,
        Object,
        Array,
        JSON,
        AporiaPipelineGuideCore: pipeCore,
      };
      fakeZotero.getMainWindow = () => mainWin;
      fakeZotero.getMainWindows = () => [mainWin];

      // 1. Verify B5-S4-F02: @asstrole suffix stripping captures L1.5 and L3.5 live Chronicle reports!
      const l15Rep = pgz.collectZoteroLiveLevelReport(fakeZotero, "L1.5");
      const l35Rep = pgz.collectZoteroLiveLevelReport(fakeZotero, "L3.5");
      assert.equal(l15Rep.hasRun, true);
      assert.match(l15Rep.summary || l15Rep.headline, /12 coded segments/);
      assert.equal(l35Rep.hasRun, true);
      assert.match(l35Rep.summary || l35Rep.headline, /Readiness 92\/100/);

      // 2. Verify B5-S3-F02: string path inside _IRB_Key_Local_Only/* is blocked
      const shareStore = pgz.getZoteroShareKitCartStore(mainWin);
      shareStore.items.length = 0;
      const blockedRes = await pgz.stageZoteroShareKitAssets(mainWin, ["_IRB_Key_Local_Only/notes_roster.md"], {
        openShareTab: false,
      });
      assert.equal(blockedRes.stagedCount, 0);
      assert.equal(shareStore.items.length, 0);

      // 3. Verify B5-S3-F01: active pseudonym scrubbing across title, fileName, and content
      const stageRes = await pgz.stageZoteroShareKitAssets(
        mainWin,
        [
          {
            id: "virt_memo_1",
            title: "Field Memo — Dr. Maria Alvarez",
            fileName: "Memo_Dr. Maria Alvarez.md",
            ext: ".md",
            stageId: "l1_5",
            sourceLabel: "Qualitative Studio",
            content: "Transcript notes with Dr. Maria Alvarez.",
          },
        ],
        { stageId: "l1_5", sourceLabel: "Qualitative Studio", openShareTab: false }
      );
      assert.equal(stageRes.ok, true);
      assert.equal(shareStore.items.length, 1);
      assert.ok(!shareStore.items[0].title.includes("Maria Alvarez"));
      assert.ok(!shareStore.items[0].fileName.includes("Maria Alvarez"));
      assert.ok(!shareStore.items[0].content.includes("Maria Alvarez"));
      assert.ok(shareStore.items[0].content.includes("Participant_P07"));

      // 4. Verify corrupt aporia-irb-shield-local-only.json fails closed!
      fs.writeFileSync(irbFile, "{ corrupt json !!!", "utf8");
      shareStore.items.length = 0;
      const corruptRes = await pgz.stageZoteroShareKitAssets(
        mainWin,
        [{ id: "virt_memo_2", title: "Memo 2", fileName: "Memo2.md", content: "Dr. Maria Alvarez" }],
        { openShareTab: false }
      );
      assert.equal(corruptRes.ok, false, "corrupt IRB JSON must fail closed");
      assert.equal(shareStore.items.length, 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("B7-S2-F04 & Part B: translates ProseMirror <browser> coordinates via browsingContext.embedderElement and opens Dual-Open Note/PDF pop-out windows", async () => {
    const hostWin = { innerWidth: 1360, innerHeight: 860, mozInnerScreenX: 100, mozInnerScreenY: 50 };
    const hostDoc = { defaultView: hostWin, querySelectorAll: () => [] };
    hostWin.document = hostDoc;

    // Simulate Zotero 11 Note Editor <browser> where frameElement === null and win.top === win,
    // exposed via browsingContext.embedderElement at (920, 140) inside hostDoc!
    const embedderEl = {
      ownerDocument: hostDoc,
      getBoundingClientRect: () => ({ left: 920, top: 140, width: 420, height: 680 }),
      clientLeft: 1,
      clientTop: 1,
    };
    const iframeWin = {
      frameElement: null,
      browsingContext: { embedderElement: embedderEl },
    };
    iframeWin.top = iframeWin;
    iframeWin.parent = iframeWin;

    const translated = pgz.translateRectToHostWindow(
      { left: 380, top: 12, right: 404, bottom: 36, width: 24, height: 24 },
      iframeWin,
      hostWin
    );
    assert.equal(translated.left, 920 + 1 + 380, "translates iframe X into host window coordinate space");
    assert.equal(translated.top, 140 + 1 + 12, "translates iframe Y into host window coordinate space");

    // Verify openZoteroNoteTarget & openZoteroPdfTarget standalone window routing
    const calls = [];
    const mockNote = { id: 77, deleted: false, isNote: () => true };
    const mockPdf = { id: 88, deleted: false, isPDFAttachment: () => true };
    const fakeZotero = {
      Items: {
        getAsync: async (id) => (id === 77 ? mockNote : id === 88 ? mockPdf : null),
      },
      Notes: {
        open: async (id, _p, opts) => { calls.push({ kind: "note", id, opts }); },
      },
      Reader: {
        open: async (id, loc, opts) => { calls.push({ kind: "pdf", id, loc, opts }); return {}; },
      },
      getActiveZoteroPane: () => ({ selectItem: async () => {} }),
      getMainWindow: () => hostWin,
    };
    hostWin.Zotero = fakeZotero;

    const noteOk = await pgz.openZoteroNoteTarget(77, { openInWindow: true, hostWin });
    assert.equal(noteOk, true);
    assert.equal(calls[0].kind, "note");
    assert.equal(calls[0].opts.openInWindow, true);

    const pdfOk = await pgz.openZoteroPdfTarget(88, { openInWindow: true, pageIndex: 4, hostWin });
    assert.equal(pdfOk, true);
    assert.equal(calls[1].kind, "pdf");
    assert.equal(calls[1].loc.pageIndex, 4);
    assert.equal(calls[1].opts.openInWindow, true);

    // Verify pairZoteroButtonWithPopout callback-first invocation fires on [⧉] click
    let popFired = 0;
    const mkFakeNode = (tag) => {
      const listeners = {};
      const attrs = {};
      const node = {
        tagName: tag.toUpperCase(),
        className: "",
        textContent: "",
        children: [],
        parentNode: null,
        classList: {
          contains: (c) => node.className.split(/\s+/).includes(c),
          add: (c) => { if (!node.classList.contains(c)) node.className = (node.className + " " + c).trim(); },
        },
        setAttribute: (k, v) => { attrs[k] = v; },
        getAttribute: (k) => attrs[k],
        appendChild: (ch) => { ch.parentNode = node; node.children.push(ch); return ch; },
        insertBefore: (ch, ref) => {
          ch.parentNode = node;
          const idx = node.children.indexOf(ref);
          if (idx >= 0) node.children.splice(idx, 0, ch);
          else node.children.push(ch);
          return ch;
        },
        addEventListener: (ev, fn) => { listeners[ev] = fn; },
        _listeners: listeners,
      };
      return node;
    };
    const fakeDoc = { createElementNS: (_ns, tag) => mkFakeNode(tag), createElement: (tag) => mkFakeNode(tag) };
    const rowHost = mkFakeNode("div");
    const mainBtn = mkFakeNode("button");
    mainBtn.className = "tpt-cc-mini-btn";
    rowHost.appendChild(mainBtn);
    const cluster = pgz.pairZoteroButtonWithPopout(fakeDoc, mainBtn, () => { popFired++; }, { title: "Pop out" });
    assert.ok(cluster && cluster.children.length === 2);
    assert.equal(cluster.children[1].getAttribute("title"), "Pop out");
    cluster.children[1]._listeners.click({ preventDefault() {}, stopPropagation() {} });
    assert.equal(popFired, 1, "callback-first pairZoteroButtonWithPopout triggers on [⧉] click");
  });
});
