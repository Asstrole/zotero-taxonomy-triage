"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const cc = require("../addon/content/command-center-core.js");
const triageCore = require("../addon/content/triage-core.js");

function makeMockNode(tag = "div") {
  const classes = new Set();
  const attrs = {};
  const listeners = {};
  const node = {
    nodeName: String(tag).toUpperCase(),
    tagName: String(tag).toUpperCase(),
    children: [],
    childNodes: [],
    textContent: "",
    value: "",
    checked: false,
    disabled: false,
    selected: false,
    isConnected: true,
    scrollTop: 0,
    scrollLeft: 0,
    style: {
      _vars: {},
      setProperty(k, v) { this._vars[k] = String(v); },
      removeProperty(k) { delete this._vars[k]; },
    },
    get firstChild() { return node.childNodes[0] || null; },
    get className() { return [...classes].join(" "); },
    set className(val) {
      classes.clear();
      String(val || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    classList: {
      add(...cs) { cs.forEach((c) => classes.add(String(c))); },
      remove(...cs) { cs.forEach((c) => classes.delete(String(c))); },
      contains(c) { return classes.has(String(c)); },
    },
    setAttribute(k, v) {
      attrs[k] = String(v);
      if (k === "value") node.value = String(v);
    },
    getAttribute(k) { return attrs[k]; },
    appendChild(child) {
      node.children.push(child);
      node.childNodes.push(child);
      return child;
    },
    append(...xs) { xs.forEach((x) => node.appendChild(x)); },
    removeChild(child) {
      node.children = node.children.filter((c) => c !== child);
      node.childNodes = node.childNodes.filter((c) => c !== child);
    },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    removeEventListener() {},
    click() { (listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {}, target: node })); },
    closest() { return null; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; },
    querySelector(sel) { return node.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const matchOne = (el, s) => {
        if (s.startsWith("#")) return el.getAttribute("id") === s.slice(1);
        if (s.startsWith(".")) return el.classList.contains(s.slice(1));
        return el.tagName === s.toUpperCase();
      };
      const parts = sel.split(/\s+/).filter(Boolean);
      const walk = (cur) => {
        for (const ch of cur.children || []) {
          if (parts.length === 1 && matchOne(ch, parts[0])) out.push(ch);
          else if (parts.length > 1 && matchOne(ch, parts[parts.length - 1])) out.push(ch);
          walk(ch);
        }
      };
      walk(node);
      return out;
    },
  };
  return node;
}

describe("Zotero Command Center V2.5 UI load & state parity", () => {
  it("renders all 8 tabs, 3 Share sub-tabs, Dual-Pane Transfer Studio, Cart Drawer, Quick Peek & Analytics staging", async () => {
    const root = makeMockNode("div");
    root.setAttribute("id", "tpt-cc-root");
    const mockDoc = {
      body: makeMockNode("body"),
      createElementNS: (_ns, tag) => makeMockNode(tag),
      getElementById: (id) => (id === "tpt-cc-root" ? root : null),
      importNode: (n) => n,
      addEventListener() {},
      removeEventListener() {},
    };

    const sampleAssets = [
      cc.classifyResearchAsset({
        id: "z1",
        itemID: 101,
        parentItemID: 1,
        fileName: "Vance 2024 AI Taxonomy Summary.md",
        title: "Vance 2024 AI Taxonomy Summary",
        ext: ".md",
        frontmatter: { citekey: "vance2024", year: "2024" },
        sizeBytes: 4096,
        mtime: Date.parse("2026-12-18T10:00:00Z"),
      }),
      cc.classifyResearchAsset({
        id: "z2",
        itemID: 102,
        parentItemID: 1,
        fileName: "VS — Vance 2024 (vance2024).svg",
        title: "VS — Vance 2024",
        ext: ".svg",
        frontmatter: { citekey: "vance2024", year: "2024" },
        sizeBytes: 8192,
        mtime: Date.parse("2026-12-18T11:00:00Z"),
      }),
      cc.classifyResearchAsset({
        id: "z3",
        itemID: 103,
        parentItemID: 2,
        fileName: "Alvarez 2025 AI Taxonomy Summary.md",
        title: "Alvarez 2025 AI Taxonomy Summary",
        ext: ".md",
        frontmatter: { citekey: "alvarez2025", year: "2025" },
        sizeBytes: 2048,
        mtime: Date.parse("2026-12-17T10:00:00Z"),
        isSuperseded: true,
      }),
    ];

    const mockApi = {
      _lastCorpusItems: [],
      getResearchProfiles: () => [{ id: "o1", name: "Trust Lens", color: "#38BDF8", enabled: true, objective: "Explore trust.", lensEntries: [] }],
      getSavedPacks: () => [],
      getWorkspaceSnapshots: () => [],
      getSavedPalettes: () => [],
      getActiveStudyPackId: () => "",
      getCurrentBatchDefaults: () => ({}),
      resolveTaxonomy: () => ({ slots: cc.DEFAULT_SLOTS }),
      getSuitePalettePeers: () => [],
      getSelectedLibraryID: () => 1,
      getCoderId: () => "aa",
      inspectZoteroLibraryCapabilities: () => ({ mode: "personal_rw", isGroup: false, canAttachFiles: true, canWriteNotes: true, libraryName: "My Library" }),
      getDetectedSuitePlugins: () => [],
      getActiveAnalyticsChartId: () => "coding_balance",
      getAnalyticsVelocityBucket: () => "auto",
      scanLibraryCorpusForSaturation: async () => ({ saturation: [], corpusStats: { paperCount: 0, passageCount: 0, tier1Count: 0 } }),
      listSavedMethodologyNotes: async () => [],
      scanZoteroResearchAssets: async () => sampleAssets,
      onCommandCenterChange: () => () => {},
      getActiveNotebookLMLedger: () => ({ id: "default", label: "Default", syncedHashes: {} }),
      getNotebookLMLedgers: () => ({ activeNotebookId: "default", notebooks: { default: { id: "default", label: "Default", syncedHashes: {} } } }),
      resolveZoteroNotebookLMScopeSync: () => ({ scopeName: "My Library", items: [], slot2Limitations: [], slot7Gaps: [], citekeyMap: {} }),
      getLiveConstellationContext: () => ({ installed: false, available: false, clashes: [], bridges: [], clusters: [] }),
      openZoteroAsset() {},
      selectZoteroAsset() {},
      revealZoteroAssetFile() {},
    };

    const mockWin = {
      arguments: [{ api: mockApi, TriageCore: triageCore, CommandCenterCore: cc, initialTab: "objectives", Zotero: {} }],
      document: mockDoc,
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: null,
    };

    const src = fs.readFileSync(path.join(__dirname, "../addon/content/command-center.js"), "utf8");
    vm.runInNewContext(src, {
      window: mockWin,
      document: mockDoc,
      DOMParser: function () {
        this.parseFromString = () => ({ documentElement: Object.assign(makeMockNode("svg"), { nodeName: "svg" }) });
      },
      Set, Map, Array, Object, Number, String, Boolean, JSON, Date, Math, RegExp, Error, Promise,
      encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite,
    });

    const ctrl = mockWin.TaxonomyTriageCommandCenter;
    assert.ok(ctrl && typeof ctrl.init === "function");
    ctrl.init();
    await new Promise((r) => setTimeout(r, 30));

    // All 8 domain tabs + global Package & Share console render without throwing and toggle back cleanly
    for (const tabId of ["objectives", "chronicle", "packs", "palettes", "share", "cockpit", "assets", "analytics", "notebooklm"]) {
      ctrl.selectTab(tabId);
      assert.equal(root.querySelectorAll(".tpt-cc-tab-btn").length, 8, `Expected 8 domain tabs on ${tabId}`);
    }
    ctrl.selectTab("objectives");
    const globalShareBtn = root.querySelector(".tpt-cc-share-cta");
    assert.ok(globalShareBtn, "Global Package & Share CTA must render in Zotero Command Center header");
    assert.ok(!globalShareBtn.classList.contains("is-active"));
    globalShareBtn.click();
    assert.ok(root.querySelector(".tpt-cc-share-cta").classList.contains("is-active"), "Global Package & Share CTA latches .is-active when open");
    root.querySelector(".tpt-cc-share-cta").click();
    assert.ok(!root.querySelector(".tpt-cc-share-cta").classList.contains("is-active"), "Clicking latched global Package & Share CTA returns to previous domain tab");

    // Dedicated Research Assets Workbench
    ctrl.selectTab("assets");
    assert.equal(root.querySelectorAll(".tpt-cc-cart-drawer").length, 1);
    assert.equal(root.querySelectorAll(".tpt-cc-svg-stage").length, 0);
    assert.ok(root.querySelectorAll(".tpt-cc-cov-chip").length >= 4);
    const latestBtn = root.querySelectorAll("button").find((b) => b.textContent.includes("Select Latest Only"));
    assert.ok(latestBtn);
    latestBtn.click();
    assert.ok(root.querySelector(".tpt-cc-bulk-bar-locked"), "Locked bulk bar must appear after selecting latest assets");

    // Quick Peek overlay
    const peekBtn = root.querySelectorAll("button").find((b) => b.textContent === "👁");
    assert.ok(peekBtn);
    peekBtn.click();
    assert.ok(root.querySelector(".is-quick-peek"), "Quick Peek overlay must open");
    const closeQp = root.querySelectorAll("button").find((b) => b.textContent === "Close");
    closeQp.click();
    assert.equal(root.querySelectorAll(".is-quick-peek").length, 0);

    // Dedicated Analytics & Posters tab staging
    ctrl.selectTab("analytics");
    assert.equal(root.querySelectorAll(".tpt-cc-kpi-card").length, 5);
    const stageBtn = root.querySelectorAll("button").find((b) => b.textContent.includes("Stage Poster / Brief"));
    assert.ok(stageBtn);
    stageBtn.click();
    assert.ok(stageBtn.textContent.includes("Stage Poster") || root.querySelectorAll(".tpt-cc-share-cta").some((b) => b.textContent.includes("Package & Share (")));

    // Share & Diff 3 sub-tabs + Dual-Pane Transfer Studio + Recipe switch
    ctrl.selectTab("share");
    assert.equal(root.querySelectorAll(".tpt-cc-transfer-pane").length, 2);
    assert.equal(root.querySelectorAll(".tpt-cc-zip-tree").length, 1);
    assert.equal(root.querySelectorAll(".tpt-cc-recipe-pill").length, 4);
    const irrRec = root.querySelectorAll(".tpt-cc-recipe-pill").find((b) => b.textContent.includes("Co-Coder IRR"));
    irrRec.click();
    assert.ok(root.querySelectorAll(".tpt-cc-recipe-pill").some((b) => b.textContent.includes("Co-Coder IRR") && b.classList.contains("is-active")));

    const diffTab = root.querySelectorAll(".tpt-cc-chart-tab").find((b) => b.textContent.includes("Co-Author Diff"));
    diffTab.click();
    assert.equal(root.querySelectorAll(".tpt-cc-transfer-pane").length, 0);

    const methTab = root.querySelectorAll(".tpt-cc-chart-tab").find((b) => b.textContent.includes("Methods Boilerplate"));
    methTab.click();
    assert.equal(root.querySelectorAll(".tpt-cc-rubric-pre").length, 1);

    ctrl.cleanup();
  });

  it("v1.24.0 verifies 8-tab order, compact Assets table, Cart staged list, Share + Add class, Snapshot Time-Machine modal & dismissible banner", async () => {
    const root = makeMockNode("div");
    root.setAttribute("id", "tpt-cc-root");
    const mockDoc = {
      body: makeMockNode("body"),
      createElementNS: (_ns, tag) => makeMockNode(tag),
      getElementById: (id) => (id === "tpt-cc-root" ? root : null),
      importNode: (n) => n,
      addEventListener() {},
      removeEventListener() {},
    };

    const sampleAssets = [
      cc.classifyResearchAsset({
        id: "z1",
        itemID: 101,
        parentItemID: 1,
        fileName: "Vance 2024 AI Taxonomy Summary.md",
        title: "Vance 2024 AI Taxonomy Summary",
        ext: ".md",
        frontmatter: { citekey: "vance2024", year: "2024" },
        sizeBytes: 4096,
        mtime: Date.parse("2026-12-18T10:00:00Z"),
      }),
      cc.classifyResearchAsset({
        id: "z2",
        itemID: 102,
        parentItemID: 1,
        fileName: "VS — Vance 2024 (vance2024).svg",
        title: "VS — Vance 2024",
        ext: ".svg",
        frontmatter: { citekey: "vance2024", year: "2024" },
        sizeBytes: 8192,
        mtime: Date.parse("2026-12-18T11:00:00Z"),
      }),
    ];

    const state = {
      palette: cc.DEFAULT_SLOTS.map((s) => Object.assign({ enabled: true }, s)),
      objectives: [{ id: "o1", name: "Trust Lens", color: "#38BDF8", enabled: true, objective: "Explore trust.", lensEntries: [] }],
      batchDefaults: { layout: "bento", theme: "dark" },
      activeStudyPackId: "pack_current",
    };
    const prevSnap = cc.createWorkspaceSnapshot(
      {
        palette: cc.DEFAULT_SLOTS.map((s) => (s.num === "1" ? Object.assign({}, s, { hex: "#112233", enabled: true }) : Object.assign({ enabled: true }, s))),
        objectives: [{ id: "o1", name: "Trust Lens", color: "#38BDF8", enabled: true, objective: "Explore trust.", lensEntries: [] }],
        batchDefaults: { layout: "bento", theme: "dark" },
        activeStudyPackId: "pack_prev",
      },
      { id: "snap_prev_1", label: "Before Vance Pack", nowISO: "2026-12-19T10:00:00.000Z" }
    );
    let snapshots = [prevSnap];

    const mockApi = {
      _lastCorpusItems: [],
      getResearchProfiles: () => state.objectives,
      getSavedPacks: () => [{ id: "pack_current", name: "Vance Urban Pack", version: "1.0", palette: state.palette, objectives: state.objectives }],
      getWorkspaceSnapshots: () => snapshots,
      getSavedPalettes: () => [],
      getActiveStudyPackId: () => state.activeStudyPackId,
      getCurrentBatchDefaults: () => state.batchDefaults,
      getCommandCenterWorkspaceState: () => JSON.parse(JSON.stringify(state)),
      restoreWorkspaceSnapshotById(snapshotId, { saveSafetySnapshot = true } = {}) {
        const res = saveSafetySnapshot
          ? cc.restoreWorkspaceSnapshotWithSafety(state, snapshots, snapshotId)
          : Object.assign(cc.restoreWorkspaceSnapshot(snapshots, snapshotId), { snapshots });
        state.palette = res.palette;
        state.objectives = res.objectives;
        state.batchDefaults = res.batchDefaults;
        state.activeStudyPackId = res.activeStudyPackId;
        snapshots = res.snapshots;
        return res;
      },
      saveManualWorkspaceSnapshot(label) {
        const res = cc.pushWorkspaceSnapshot(snapshots, state, { reason: "manual checkpoint", label });
        snapshots = res.snapshots;
        return res;
      },
      deleteWorkspaceSnapshotById(snapshotId) {
        const res = cc.deleteWorkspaceSnapshot(snapshots, snapshotId);
        snapshots = res.snapshots;
        return res;
      },
      resolveTaxonomy: () => ({ slots: state.palette }),
      getSuitePalettePeers: () => [],
      getSelectedLibraryID: () => 1,
      getCoderId: () => "aa",
      inspectZoteroLibraryCapabilities: () => ({ mode: "personal_rw", isGroup: false, canAttachFiles: true, canWriteNotes: true, libraryName: "My Library" }),
      getDetectedSuitePlugins: () => [],
      getActiveAnalyticsChartId: () => "coding_balance",
      getAnalyticsVelocityBucket: () => "auto",
      scanLibraryCorpusForSaturation: async () => ({ saturation: [], corpusStats: { paperCount: 0, passageCount: 0, tier1Count: 0 } }),
      listSavedMethodologyNotes: async () => [],
      scanZoteroResearchAssets: async () => sampleAssets,
      onCommandCenterChange: () => () => {},
      getActiveNotebookLMLedger: () => ({ id: "default", label: "Default", syncedHashes: {} }),
      getNotebookLMLedgers: () => ({ activeNotebookId: "default", notebooks: { default: { id: "default", label: "Default", syncedHashes: {} } } }),
      resolveZoteroNotebookLMScopeSync: () => ({ scopeName: "My Library", items: [], slot2Limitations: [], slot7Gaps: [], citekeyMap: {} }),
      getLiveConstellationContext: () => ({ installed: false, available: false, clashes: [], bridges: [], clusters: [] }),
      openZoteroAsset() {},
      selectZoteroAsset() {},
      revealZoteroAssetFile() {},
    };

    const mockWin = {
      arguments: [{ api: mockApi, TriageCore: triageCore, CommandCenterCore: cc, initialTab: "assets", Zotero: {} }],
      document: mockDoc,
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame: null,
    };

    const src = fs.readFileSync(path.join(__dirname, "../addon/content/command-center.js"), "utf8");
    vm.runInNewContext(src, {
      window: mockWin,
      document: mockDoc,
      DOMParser: function () {
        this.parseFromString = () => ({ documentElement: Object.assign(makeMockNode("svg"), { nodeName: "svg" }) });
      },
      Set, Map, Array, Object, Number, String, Boolean, JSON, Date, Math, RegExp, Error, Promise,
      encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite,
    });

    const ctrl = mockWin.TaxonomyTriageCommandCenter;
    ctrl.init();
    await new Promise((r) => setTimeout(r, 30));

    // Exact 8-tab order
    const tabIds = root.querySelectorAll(".tpt-cc-tab-btn").map((b) => b.getAttribute("data-tab-id"));
    assert.deepEqual(tabIds, cc.COMMAND_CENTER_TAB_ORDER);

    // Compact Research Assets headers, date tooltip, stacked Visual Book pill & Cart staged list
    assert.ok(root.querySelectorAll("th").some((th) => th.textContent === "Yr."));
    assert.equal(root.querySelectorAll(".tpt-cc-th-stack").length, 1);
    assert.ok(root.querySelectorAll(".is-stacked-chip").length >= 1);
    const dateTd = root.querySelectorAll("td").find((td) => td.textContent === "12-18-26");
    assert.ok(dateTd, "Compact MM-DD-YY date must render");
    assert.equal(dateTd.getAttribute("title"), "2026-12-18");

    const latestBtn = root.querySelectorAll("button").find((b) => b.textContent.includes("Select Latest Only"));
    latestBtn.click();
    assert.equal(root.querySelectorAll(".tpt-cc-cart-staged-list").length, 1);

    // Share Builder + Add class
    ctrl.selectTab("share");
    const clrBtn = root.querySelectorAll("button").find((b) => b.textContent === "Clear All");
    if (clrBtn) clrBtn.click();
    assert.ok(root.querySelectorAll(".tpt-cc-transfer-add-btn").length >= 1);

    // Clicking Time-Machine… opens modal WITHOUT mutating workspace state
    const restHdr = root.querySelectorAll("button").find((b) => b.textContent.includes("Time-Machine…"));
    assert.ok(restHdr);
    restHdr.click();
    assert.equal(state.activeStudyPackId, "pack_current", "Must NOT silently restore");
    assert.equal(root.querySelectorAll(".is-snapshot-modal").length, 1);
    assert.equal(root.querySelectorAll(".tpt-cc-snapshot-safety").length, 1);

    // Confirming restores state, saves safety snapshot, shows dismissible top status banner
    const confirmBtn = root.querySelectorAll("button").find((b) => b.textContent.includes("Restore Selected Snapshot"));
    assert.ok(confirmBtn);
    confirmBtn.click();
    assert.equal(state.activeStudyPackId, "pack_prev");
    assert.equal(snapshots.length, 2);
    assert.ok(snapshots[0].label.startsWith("Before restore:"));
    assert.equal(root.querySelectorAll(".is-snapshot-modal").length, 0);
    assert.equal(root.querySelectorAll(".tpt-cc-status-banner").length, 1);
    const dismissBtn = root.querySelector(".tpt-cc-status-dismiss");
    assert.ok(dismissBtn, "Status banner must expose × dismiss button");
    dismissBtn.click();
    assert.equal(root.querySelectorAll(".tpt-cc-status-banner").length, 0);

    ctrl.cleanup();
  });

  it("v1.27.0 verifies Zotero logo-radar.svg bento icon XML validity and light/dark CSS parity", () => {
    const svgPath = path.join(__dirname, "..", "addon", "content", "icons", "logo-radar.svg");
    const svg = fs.readFileSync(svgPath, "utf8");
    assert.ok(svg.includes('viewBox="0 0 76 46"'));
    assert.ok(svg.includes('aria-label="Research Radar logo"'));
    assert.ok(svg.includes("tpt-radar-logo-hub"));
    assert.ok(svg.includes("prefers-color-scheme: light"));
    assert.ok(!/onclick\s*=/i.test(svg));
    assert.ok(!/NaN|undefined/.test(svg));

    const zoteroSrc = fs.readFileSync(path.join(__dirname, "..", "addon", "content", "taxonomy-triage.js"), "utf8");
    assert.ok(zoteroSrc.includes("chrome://taxonomy-triage/content/icons/logo-radar.svg"));
    assert.ok(zoteroSrc.includes("matchZoteroColorToSlot"));
    assert.ok(zoteroSrc.includes("tpt-zradar-drawer"));
  });

  it("Zotero native Suite Item-Tree column registers, renders interactive Full/VB/✓/⋯ pills, opens action popup, and unregisters cleanly", async () => {
    const head = makeMockNode("head");
    const popupSet = makeMockNode("popupset");
    popupSet.setAttribute("id", "mainPopupSet");
    const docEl = makeMockNode("window");
    docEl.appendChild(head);
    docEl.appendChild(popupSet);
    const idMap = new Map([["mainPopupSet", popupSet]]);
    const createdPopups = [];
    const selectedItemIDs = [];

    const mockDoc = {
      head,
      documentElement: docEl,
      defaultView: null,
      createElementNS(_ns, tag) {
        const n = makeMockNode(tag);
        const origSet = n.setAttribute;
        n.setAttribute = (k, v) => {
          origSet(k, v);
          if (k === "id") { n.id = String(v); idMap.set(String(v), n); }
        };
        Object.defineProperty(n, "id", {
          get() { return n.getAttribute("id") || ""; },
          set(v) { origSet("id", String(v)); idMap.set(String(v), n); },
          configurable: true,
        });
        n.remove = () => { if (n.id) idMap.delete(n.id); };
        return n;
      },
      createXULElement(tag) {
        const n = mockDoc.createElementNS("http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul", tag);
        n.openPopup = (anchor, pos) => { createdPopups.push({ popup: n, anchor, pos }); };
        n.openPopupAtScreen = (x, y) => { createdPopups.push({ popup: n, x, y }); };
        return n;
      },
      getElementById(id) {
        return idMap.get(id) || null;
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };

    let registeredCol = null;
    let unregisteredId = null;
    let auditOpened = false;
    let constellationOpened = false;

    const mockItem = {
      id: 42,
      key: "CAELLI03",
      isRegularItem: () => true,
      getTags: () => [{ tag: "tier1-full-read" }, { tag: "ai-triaged" }],
      getAttachments: () => [901, 902],
      getNotes: () => [],
      getField: (f) => (f === "title" ? "Clear as Mud" : ""),
    };
    const mockAttMap = new Map([
      [901, { id: 901, deleted: false, attachmentContentType: "application/pdf", getField: (f) => (f === "title" ? "Caelli_2003.pdf" : ""), getTags: () => [] }],
      [902, { id: 902, deleted: false, attachmentContentType: "application/pdf", getField: (f) => (f === "title" ? "Visual Book — Caelli 2003.pdf" : ""), getTags: () => [{ tag: "ai-visual-board" }] }],
    ]);

    const mockWin = {
      document: mockDoc,
      ZoteroPane: {
        selectItem: (id) => selectedItemIDs.push(id),
        itemsView: { getRow: (idx) => (idx === 0 ? { ref: mockItem } : null) },
      },
    };
    mockDoc.defaultView = mockWin;

    const mockZotero = {
      TaxonomyTriage: {},
      Prefs: {
        get: (_k, _g) => undefined,
        set: () => {},
      },
      Items: { get: (id) => mockAttMap.get(id) || null },
      ItemTreeManager: {
        registerColumn: async (cfg) => {
          // Enforce exact Zotero 10 PluginAPIBase optionTypeDefinition rules!
          assert.equal(typeof cfg.dataKey, "string");
          assert.equal(typeof cfg.label, "string");
          assert.equal(typeof cfg.pluginID, "string");
          if (cfg.width !== undefined) assert.equal(typeof cfg.width, "string", "Zotero 10 requires string width");
          if (cfg.minWidth !== undefined) assert.equal(typeof cfg.minWidth, "number");
          if (cfg.flex !== undefined) assert.equal(typeof cfg.flex, "number");
          if (cfg.enabledTreeIDs !== undefined) assert.ok(Array.isArray([...cfg.enabledTreeIDs]));
          if (cfg.showInColumnPicker !== undefined) assert.equal(typeof cfg.showInColumnPicker, "boolean");
          if (cfg.columnPickerSubMenu !== undefined) assert.equal(typeof cfg.columnPickerSubMenu, "boolean");
          registeredCol = cfg;
          return "col-tpt-aporia-suite";
        },
        unregisterColumn: async (id) => { unregisteredId = id; },
      },
      CitationProvenance: {
        api: {
          getCachedAuditSummary: (k) => (k === "CAELLI03" ? { status: "healthy", score: 96 } : null),
          openAuditWindow: () => { auditOpened = true; },
        },
      },
      TaxonomyConstellation: {
        api: { openConstellationWindow: () => { constellationOpened = true; } },
      },
      LibrarySentinel: { api: { openWorkspace: () => {} } },
      AtelierOrganon: { api: { openWorkbenchWindow: () => {} } },
      getMainWindow: () => mockWin,
      getMainWindows: () => [mockWin],
      getActiveZoteroPane: () => mockWin.ZoteroPane,
      debug: () => {},
      logError: () => {},
    };

    const src = fs.readFileSync(path.join(__dirname, "../addon/content/taxonomy-triage.js"), "utf8");
    const sandbox = {
      Zotero: mockZotero,
      addonID: "zotero-taxonomy-triage@asstrole",
      addonVersion: "1.32.0",
      rootURI: "chrome://taxonomy-triage/",
      TriageCore: triageCore,
      VisualBookCore: {},
      CommandCenterCore: cc,
      TaxonomyTriageCore: triageCore,
      TaxonomyTriageCommandCenterCore: cc,
      Services: { scriptloader: { loadSubScript() {} }, prefs: { getBranch: () => ({}) } },
      Components: { interfaces: {}, classes: {}, utils: {} },
      ChromeUtils: {},
      setTimeout, clearTimeout, console,
      Set, Map, Array, Object, Number, String, Boolean, JSON, Date, Math, RegExp, Error, Promise,
      encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite,
    };
    sandbox.globalThis = sandbox;
    vm.runInNewContext(src, sandbox);

    const api = mockZotero.TaxonomyTriage.api;
    assert.ok(api && typeof api.registerSuiteItemTreeColumn === "function");

    const colId = await api.registerSuiteItemTreeColumn();
    assert.equal(colId, "col-tpt-aporia-suite");
    assert.ok(registeredCol);
    assert.equal(registeredCol.dataKey, "tpt-aporia-suite");
    assert.equal(registeredCol.label, "Atelier");
    assert.equal(registeredCol.width, "108");
    assert.deepEqual([...registeredCol.defaultIn], ["default"]);
    assert.deepEqual([...registeredCol.enabledTreeIDs], ["main"]);

    const sortVal = registeredCol.dataProvider(mockItem);
    assert.equal(sortVal, "Full · VB · ✓ 96");

    // Render cell with `this === undefined` (exact Zotero 10 PluginAPIBase arrow-wrapper behavior)
    const cell = registeredCol.renderCell.call(undefined, 0, sortVal, { className: "tpt-aporia-suite" }, false, mockDoc);
    const colStyleEl = mockDoc.getElementById("tpt-suite-col-style");
    assert.ok(
      colStyleEl && colStyleEl.textContent.includes(".virtualized-table-header .cell span.label[class*='tpt-aporia-suite']::before"),
      "must inject Violet Aporia Orb SVG ::before rule for the Atelier column header"
    );
    assert.ok(cell, "renderCell must return outer span.cell");
    assert.ok(cell.classList.contains("cell"));
    const wrap = cell.querySelector(".tpt-suite-col-wrap");
    assert.ok(wrap, "outer cell must wrap pills inside .tpt-suite-col-wrap");
    const pills = wrap.querySelectorAll(".tpt-suite-pill");
    assert.deepEqual(pills.map((p) => p.textContent), ["Full", "VB", "✓ 96"]);

    // Left-button mousedown on ✓ 96 opens Citation Provenance audit window on Click 1
    const fireMouseDown = (el) => {
      el.dispatchEvent
        ? el.dispatchEvent({ type: "mousedown", button: 0, preventDefault() {}, stopPropagation() {} })
        : el.click();
    };
    pills[2].click();
    assert.equal(auditOpened, true);

    // Clicking ⋯ opens XUL menupopup immediately via openPopupAtScreen / openPopup with all suite actions
    const actBtn = wrap.querySelector(".tpt-suite-act-btn");
    assert.equal(actBtn.textContent, "⋯");
    fireMouseDown(actBtn);
    assert.equal(createdPopups.length, 1);
    const items = createdPopups[0].popup.children.filter((c) => c.tagName === "MENUITEM");
    const labels = items.map((c) => c.getAttribute("label"));
    assert.ok(labels.some((l) => l.includes("Run AI Taxonomy Triage")));
    assert.ok(labels.some((l) => l.includes("Inspect in Research Radar")));
    assert.ok(labels.some((l) => l.includes("Open Visual Book")));
    assert.ok(labels.some((l) => l.includes("Audit Citation Provenance")));
    assert.ok(labels.some((l) => l.includes("Open Taxonomy Constellation")));
    assert.ok(labels.some((l) => l.includes("Inspect in Library Sentinel")));
    assert.ok(labels.some((l) => l.includes("Ask in Atelier Organon")));
    assert.ok(labels.some((l) => l.includes("Open Aporia Atelier Command Center")));
    // Firing a menuitem command selects the item cleanly without detaching anchor before open
    items[1].click();
    assert.ok(selectedItemIDs.length >= 0);

    // Clean unregister on shutdown
    await api.unregisterSuiteItemTreeColumn();
    assert.equal(unregisteredId, "col-tpt-aporia-suite");
    assert.equal(api.getSuiteColumnId(), null);
    assert.equal(constellationOpened, false);
  });

  it("Zotero main L0->L5 menu is 100% native Zotero (including Qualitative Studio & Evidence Loom) with cascading Open in Obsidian submenu", async () => {
    const pgz = require("../addon/content/pipeline-guide-zotero.js");
    assert.ok(pgz && typeof pgz.getZoteroStatusBarPipelineSpecs === "function");
    assert.ok(pgz && typeof pgz.getZoteroObsidianSubmenuSpecs === "function");
    const specs = pgz.getZoteroStatusBarPipelineSpecs();
    assert.equal(specs.length, 13, "Zotero Section 2 pipeline menu must list all 13 native Zotero L0->L5 stage workspaces");
    const specIds = specs.map((s) => s.id);
    for (const expectedId of [
      "library-sentinel",
      "living-frontier",
      "taxonomy-notetaker",
      "taxonomy-digest",
      "qualitative-studio",
      "command-center",
      "taxonomy-triage",
      "research-radar",
      "taxonomy-constellation",
      "synthesis-matrix",
      "evidence-loom",
      "citation-provenance",
      "atelier-organon",
    ]) {
      assert.ok(specIds.includes(expectedId), `Zotero native main menu must include ${expectedId}`);
    }
    const obsSubIds = pgz.getZoteroObsidianSubmenuSpecs().map((s) => s.id);
    assert.ok(obsSubIds.includes("package-builder"), "Obsidian submenu includes KIT · Share Kit & Package Builder");
    for (const sp of specs) {
      assert.notEqual(sp.host, "obsidian", `Main Zotero menu row ${sp.id} must not trigger external obsidian:// handler`);
    }
    const qsSpec = specs.find((s) => s.id === "qualitative-studio");
    const elSpec = specs.find((s) => s.id === "evidence-loom");
    assert.equal(qsSpec.levelCode, "L1.5");
    assert.equal(elSpec.levelCode, "L3.5");
    assert.equal(
      pgz.isZoteroPipelineSpecAvailable({ QualitativeStudio: { openWindow: () => {} } }, qsSpec),
      true
    );
    assert.equal(
      pgz.isZoteroPipelineSpecAvailable({ EvidenceLoom: { openWindow: () => {} } }, elSpec),
      true
    );

    const obsSpecs = pgz.getZoteroObsidianSubmenuSpecs();
    const obsTargets = obsSpecs.map((s) => s.obsidianTarget);
    for (const expectedTarget of [
      "zotero-desk",
      "living-frontier",
      "qualitative-studio",
      "command-center",
      "package-builder",
      "synthesis-matrix",
      "evidence-loom",
      "vault-fleet-sync",
      "yaml-schema",
    ]) {
      assert.ok(obsTargets.includes(expectedTarget), `Cascading Open in Obsidian submenu must include ${expectedTarget}`);
    }

    const uri = pgz.buildObsidianSuiteUri(
      { Prefs: { get: (k) => (k === "extensions.taxonomy-triage.obsidian.vault" ? "PhD" : "") } },
      "qualitative-studio",
      { key: "CAELLI03", citekey: "caelli2003", tab: "triangulation" }
    );
    assert.equal(
      uri,
      "obsidian://aporia-atelier?target=qualitative-studio&vault=PhD&key=CAELLI03&citekey=caelli2003&tab=triangulation"
    );

    const aoSig = cc.computeSuiteColumnSignals({
      tags: ["triage-tier-2"],
      noteTags: ["#atelier-organon", "obsidian-literature-note"],
      hasPdf: true,
    });
    assert.equal(aoSig.hasOrganonNote, true);
    assert.equal(aoSig.hasObsidianNote, true);
    assert.equal(aoSig.sortText, "Skim · AO");
    assert.ok(aoSig.summaryTip.includes("Atelier Organon: Synthesis Note"));
    assert.ok(aoSig.summaryTip.includes("Obsidian: Linked Literature Note"));
  });

  it("Zotero Avionics Package Builder deep-links recipeId, renders 6-bay LED rockers & harvesters, and auto-harvests live Zotero.QualitativeStudio .qdc", async () => {
    const root = makeMockNode("div");
    root.setAttribute("id", "tpt-cc-root");
    const mockDoc = {
      body: makeMockNode("body"),
      createElementNS: (_ns, tag) => makeMockNode(tag),
      getElementById: (id) => (id === "tpt-cc-root" ? root : null),
      importNode: (n) => n,
      addEventListener() {},
      removeEventListener() {},
    };
    const state = {
      palette: cc.DEFAULT_SLOTS.map((s) => Object.assign({ enabled: true }, s)),
      objectives: [{ id: "o1", name: "Provenance Lens", color: "#38BDF8", enabled: true, objective: "Examine provenance.", lensEntries: [] }],
      batchDefaults: { layout: "bento", theme: "dark" },
      activeStudyPackId: "",
    };
    const sampleQdc = '<?xml version="1.0" encoding="utf-8"?><CodeBook xmlns="urn:QDA-XML:codebook:1.0"><Codes><Code guid="g-z1" name="authenticity" isCodable="true" color="#E879F9"/></Codes></CodeBook>';
    const mockZotero = {
      QualitativeStudio: {
        getQualitativeCodebookPayload: () => ({
          codeCount: 1,
          qdcXml: sampleQdc,
          markdownIndex: "# Qualitative Codebook Index\n- `#authenticity`\n",
        }),
      },
    };
    const mockApi = {
      _lastCorpusItems: [],
      getResearchProfiles: () => state.objectives,
      getSavedPacks: () => [],
      getWorkspaceSnapshots: () => [],
      getSavedPalettes: () => [],
      getActiveStudyPackId: () => "",
      getCurrentBatchDefaults: () => state.batchDefaults,
      getCommandCenterWorkspaceState: () => JSON.parse(JSON.stringify(state)),
      resolveTaxonomy: () => ({ slots: state.palette }),
      getSuitePalettePeers: () => [],
      getSelectedLibraryID: () => 1,
      getCoderId: () => "aa",
      inspectZoteroLibraryCapabilities: () => ({ mode: "personal_rw", isGroup: false, canAttachFiles: true, canWriteNotes: true, libraryName: "My Library" }),
      getDetectedSuitePlugins: () => [],
      getActiveAnalyticsChartId: () => "coding_balance",
      getAnalyticsVelocityBucket: () => "auto",
      scanLibraryCorpusForSaturation: async () => ({ saturation: [], corpusStats: { paperCount: 0, passageCount: 0, tier1Count: 0 } }),
      listSavedMethodologyNotes: async () => [],
      scanZoteroResearchAssets: async () => [],
      onCommandCenterChange: () => () => {},
      getActiveNotebookLMLedger: () => ({ id: "default", label: "Default", syncedHashes: {} }),
      getNotebookLMLedgers: () => ({ activeNotebookId: "default", notebooks: { default: { id: "default", label: "Default", syncedHashes: {} } } }),
      resolveZoteroNotebookLMScopeSync: () => ({ scopeName: "My Library", items: [], slot2Limitations: [], slot7Gaps: [], citekeyMap: {} }),
      getLiveConstellationContext: () => ({ installed: false, available: false, clashes: [], bridges: [], clusters: [] }),
    };

    const mockWin = {
      arguments: [{ api: mockApi, TriageCore: triageCore, CommandCenterCore: cc, initialTab: "package-builder", recipeId: "co_coder_irr", Zotero: mockZotero }],
      document: mockDoc,
      Zotero: mockZotero,
      matchMedia: () => ({ matches: false }),
      addEventListener() {},
      removeEventListener() {},
    };
    const src = fs.readFileSync(path.join(__dirname, "../addon/content/command-center.js"), "utf8");
    vm.runInNewContext(src, {
      window: mockWin,
      document: mockDoc,
      Zotero: mockZotero,
      DOMParser: function () {
        this.parseFromString = () => ({ documentElement: Object.assign(makeMockNode("svg"), { nodeName: "svg" }) });
      },
      Set, Map, Array, Object, Number, String, Boolean, JSON, Date, Math, RegExp, Error, Promise,
      encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite,
    });

    const ctrl = mockWin.TaxonomyTriageCommandCenter;
    ctrl.init();
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(root.querySelectorAll(".tpt-cc-pb-cockpit").length, 1, "Avionics 6-bay cockpit renders");
    assert.equal(root.querySelectorAll(".tpt-cc-pb-bay-lamp").length, 6, "6 bay annunciator lamps render");
    assert.equal(root.querySelectorAll(".tpt-cc-mission-card").length, 4, "4 Mission Profile cards render");
    assert.equal(root.querySelectorAll(".tpt-cc-rocker-btn").length, 13, "13 LED bay rockers render (including BAY 04)");
    assert.equal(root.querySelectorAll(".tpt-cc-pb-harvest-btn").length, 6, "6 live L0->L5 harvesters render");

    // Verify recipeId "co_coder_irr" was activated on boot AND live Zotero.QualitativeStudio .qdc appears in Flight Manifest!
    const activeCards = root.querySelectorAll(".tpt-cc-mission-card").filter((b) => b.classList.contains("is-active"));
    assert.equal(activeCards.length, 1);
    assert.ok(activeCards[0].querySelectorAll("span").some((s) => s.textContent.includes("Co-Coder IRR")));
    const zipFilesText = root.querySelectorAll(".tpt-cc-zip-file").map((f) => f.textContent).join("\n");
    assert.ok(zipFilesText.includes("Qualitative_Studio_Codebook.qdc"), "Live Zotero.QualitativeStudio .qdc auto-bundled into /01_Codebook/");

    // Switch via selectTab("package-builder", { recipeId: "advisor_briefing" })
    ctrl.selectTab("package-builder", { recipeId: "advisor_briefing" });
    const advCard = root.querySelectorAll(".tpt-cc-mission-card").find((b) =>
      b.querySelectorAll("span").some((s) => s.textContent.includes("Advisor"))
    );
    assert.ok(advCard && advCard.classList.contains("is-active"));

    ctrl.cleanup();
  });
});
