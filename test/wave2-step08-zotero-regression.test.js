"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

describe("Wave 2 Step 08 Regressions — Zotero 7–11 XPCOM, Bridge, IRB & Teardown", () => {
  const contentDir = path.join(__dirname, "../addon/content");
  const pgZotSrc = fs.readFileSync(path.join(contentDir, "pipeline-guide-zotero.js"), "utf8");
  const pgCoreSrc = fs.readFileSync(path.join(contentDir, "pipeline-guide-core.js"), "utf8");
  const triageSrc = fs.readFileSync(path.join(contentDir, "taxonomy-triage.js"), "utf8");
  const bootstrapSrc = fs.readFileSync(path.join(__dirname, "../addon/bootstrap.js"), "utf8");

  function loadPipelineGuideZotero(extraGlobals = {}) {
    const ctx = vm.createContext(
      Object.assign(
        {
          console,
          setTimeout,
          clearTimeout,
          URL,
          btoa: (s) => Buffer.from(s, "binary").toString("base64"),
          atob: (s) => Buffer.from(s, "base64").toString("binary"),
          Uint8Array,
          Uint8ClampedArray,
          ArrayBuffer,
          DOMRect: class DOMRect {
            constructor(x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; }
          },
          Zotero: {
            ResearcherSuiteRegistry: { listPlugins: () => [] },
          },
        },
        extraGlobals
      )
    );
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInContext(pgCoreSrc, ctx);
    vm.runInContext(pgZotSrc, ctx);
    return { ctx, api: ctx.AporiaPipelineGuideZotero };
  }

  it("B2-W2-XP-08 & CC-04: readZoteroPngFromClipboard handles Cc/Ci, 2-arg hasDataMatchingFlavors, nsISupportsInterfacePointer, JPEG->PNG MIME, 12MB cap & stream close", async () => {
    let inClosed = false;
    let binClosed = false;
    let hasDataArgs = null;
    const pngBytes = Array.from(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]));
    class FakeIfacePtr { constructor(d) { this.data = d; } }
    class FakeImgContainer {}
    const fakeStream = { close() { inClosed = true; } };
    const fakeBinStream = {
      _offset: 0,
      setInputStream() {},
      available() { return Math.max(0, pngBytes.length - this._offset); },
      readByteArray(n) { const sl = pngBytes.slice(this._offset, this._offset + n); this._offset += sl.length; return sl; },
      close() { binClosed = true; },
    };
    const fakeClip = {
      hasDataMatchingFlavors(flavors, which) {
        hasDataArgs = [flavors, which];
        return flavors[0] === "image/jpeg";
      },
      getData(trans) {
        trans._data = new FakeIfacePtr(new FakeImgContainer());
      },
    };
    const { api } = loadPipelineGuideZotero({
      Cc: {
        "@mozilla.org/widget/clipboard;1": { getService: () => fakeClip },
        "@mozilla.org/widget/transferable;1": {
          createInstance: () => ({
            init() {},
            addDataFlavor() {},
            getTransferData(_f, outObj) { outObj.value = this._data; },
          }),
        },
        "@mozilla.org/image/tools;1": { getService: () => ({ encodeImage: () => fakeStream }) },
        "@mozilla.org/binaryinputstream;1": { createInstance: () => fakeBinStream },
      },
      Ci: {
        nsIClipboard: { kGlobalClipboard: 1 },
        nsITransferable: {},
        nsISupportsInterfacePointer: FakeIfacePtr,
        imgIContainer: FakeImgContainer,
        imgITools: {},
        nsIInputStream: {},
        nsIBinaryInputStream: {},
      },
    });
    const dataUrl = await api.readZoteroPngFromClipboard({ navigator: {} });
    assert.equal(hasDataArgs.length, 2, "must call 2-arg hasDataMatchingFlavors");
    assert.ok(dataUrl.startsWith("data:image/png;base64,"), "re-encoded imgIContainer must return image/png MIME");
    assert.equal(inClosed, true, "inStream must be closed in finally");
    assert.equal(binClosed, true, "binStream must be closed in finally");

    // 12 MB cap test
    let hugeBinClosed = false;
    const hugeRes = await loadPipelineGuideZotero({
      Cc: {
        "@mozilla.org/widget/clipboard;1": {
          getService: () => ({
            hasDataMatchingFlavors: () => true,
            getData(t) { t._data = { close() {} }; },
          }),
        },
        "@mozilla.org/widget/transferable;1": {
          createInstance: () => ({ init() {}, addDataFlavor() {}, getTransferData(_f, o) { o.value = this._data; } }),
        },
        "@mozilla.org/binaryinputstream;1": {
          createInstance: () => ({
            setInputStream() {},
            available() { return 20 * 1024 * 1024; },
            readByteArray() { throw new Error("must not allocate >12MB"); },
            close() { hugeBinClosed = true; },
          }),
        },
      },
      Ci: {
        nsIClipboard: { kGlobalClipboard: 1 },
        nsITransferable: {},
        nsIInputStream: {},
        nsIBinaryInputStream: {},
      },
    }).api.readZoteroPngFromClipboard({ navigator: {} });
    assert.equal(hugeRes, "", ">12 MB clipboard image must be rejected cleanly");
    assert.equal(hugeBinClosed, true);
  });

  it("B2-W2-XP-09 & CC-02: captureZoteroBlurredWindowPng honors scrollY/dpr and falls back to Gecko 128-140 drawSnapshot", async () => {
    const { api } = loadPipelineGuideZotero();
    let drawCalls = [];
    const fakeDoc = {
      documentElement: { clientWidth: 1000, clientHeight: 800 },
      querySelectorAll: () => [],
      createElementNS(_ns, tag) {
        return {
          tagName: tag,
          width: 0,
          height: 0,
          getContext() {
            return {
              scale(x, y) { drawCalls.push(["scale", x, y]); },
              drawWindow(w, sx, sy, cw, ch) { drawCalls.push(["drawWindow", sx, sy, cw, ch]); },
              drawImage() { drawCalls.push(["drawImage"]); },
            };
          },
          toDataURL: () => "data:image/png;base64,iVBORw0KGgo=",
        };
      },
    };
    const fakeWin = {
      innerWidth: 1000,
      innerHeight: 800,
      scrollX: 25,
      scrollY: 400,
      devicePixelRatio: 2,
      document: fakeDoc,
    };
    const cap1 = await api.captureZoteroBlurredWindowPng(fakeDoc, fakeWin, "Taxonomy Triage");
    assert.ok(cap1 && cap1.origDataUrl && cap1.origDataUrl.startsWith("data:image/png;base64,"));
    assert.deepEqual(drawCalls[0], ["scale", 2, 2]);
    assert.deepEqual(drawCalls[1], ["drawWindow", 25, 400, 1000, 800]);

    // Gecko 128-140 fallback without drawWindow
    let snapCalled = false;
    const fakeDocNoDraw = {
      documentElement: { clientWidth: 800, clientHeight: 600 },
      querySelectorAll: () => [],
      createElementNS() {
        return {
          width: 0,
          height: 0,
          getContext() { return { drawImage() {} }; },
          toDataURL: () => "data:image/png;base64,iVBORw0KGgo=",
        };
      },
    };
    const fakeWinSnap = {
      innerWidth: 800,
      innerHeight: 600,
      scrollX: 0,
      scrollY: 120,
      devicePixelRatio: 2,
      document: fakeDocNoDraw,
      browsingContext: {
        currentWindowGlobal: {
          async drawSnapshot(rect, scale) {
            snapCalled = true;
            assert.equal(rect.y, 120);
            assert.equal(scale, 2);
            return { close() {} };
          },
        },
      },
    };
    const cap2 = await api.captureZoteroBlurredWindowPng(fakeDocNoDraw, fakeWinSnap, "Taxonomy Triage");
    assert.equal(snapCalled, true, "Gecko 128-140 drawSnapshot fallback must trigger");
    assert.ok(cap2 && cap2.origDataUrl && cap2.origDataUrl.startsWith("data:image/png;base64,"));
  });

  it("B2-W2-XP-10 & CC-04: teardownZoteroWindowOverlays removes overlays, stylesheets, F4 listener & dead callbacks across realms", () => {
    const { ctx, api } = loadPipelineGuideZotero();
    let removedIds = [];
    let removedWinListeners = [];
    let closedDrawer = false;
    const nodes = {
      "aa-zcart-backdrop": { __aaCartClose() { closedDrawer = true; }, parentNode: { removeChild() { removedIds.push("aa-zcart-backdrop"); } } },
      "aa-zpipe-dyn-css": { parentNode: { removeChild() { removedIds.push("aa-zpipe-dyn-css"); } } },
    };
    const fakeWin = {
      Zotero: ctx.Zotero,
      __aaF4DoctorHandler: () => {},
      document: {
        getElementById: (id) => nodes[id] || null,
      },
      addEventListener() {},
      removeEventListener(type, fn, cap) { removedWinListeners.push([type, cap]); },
    };
    // Cross-realm duck-typed Set must NOT be wiped by instanceof Set, and dead-object throwing getters must be pruned
    const crossRealmSet = vm.runInNewContext("new Set()");
    const deadListener = () => {};
    Object.defineProperty(deadListener, "_btn", {
      get() { throw new Error("can't access dead object"); },
    });
    const disconnectedListener = () => {};
    disconnectedListener._btn = { isConnected: false };
    crossRealmSet.add(deadListener);
    crossRealmSet.add(disconnectedListener);
    ctx.Zotero._aaDoctorCaptureCartListeners = crossRealmSet;
    api.teardownZoteroWindowOverlays(fakeWin, { removeSharedStyles: true });
    assert.equal(closedDrawer, true, "open Capture Cart Drawer must be closed on shutdown");
    assert.ok(removedIds.includes("aa-zpipe-dyn-css"), "shared stylesheet removed when last add-on shuts down");
    assert.ok(removedWinListeners.some(([t]) => t === "keydown"), "F4 keydown listener unbound");
    assert.equal(crossRealmSet.size, 0, "dead-object and disconnected cart callbacks pruned cleanly");
  });

  it("B2-W2-FA-03, FA-09, FA-13, FA-40, FA-64, FA-65, FA-74, XP-02: Zotero Triage security & bridge source invariants", () => {
    assert.ok(triageSrc.includes('action === "delete-note"'), "SyncWriteEndpoint supports guarded delete-note");
    assert.ok(triageSrc.includes("INVALID_SCOPE"), "SyncWriteEndpoint rejects malformed libraryScope with 400 INVALID_SCOPE");
    assert.ok(triageSrc.includes("isGroupClear = Boolean("), "FA-09 ReferenceError: isGroupClear fixed");
    assert.ok(triageSrc.includes("callTriageLlmWithIrbShield"), "FA-65 cloud LLM IRB shield wrapper wired");
    assert.ok(triageSrc.includes("pipeline-guide-zotero.js") && triageSrc.includes("PreferencePanes.register"), "FA-13 PreferencePanes scripts wired");
    assert.ok(bootstrapSrc.includes("irb-shield-core.js"), "bootstrap.js loads irb-shield-core.js");
    assert.ok(bootstrapSrc.includes("onShutdown") && bootstrapSrc.includes("err.result"), "FA-74 bootstrap rollback + cross-realm check");
  });
});
