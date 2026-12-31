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

  function makeEl(tag, idMap) {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: String(tag || "div").toUpperCase(),
      children: [],
      parentNode: null,
      isConnected: true,
      style: {},
      _text: "",
      get firstChild() { return this.children[0] || null; },
      get textContent() {
        if (this.children.length === 0) return this._text;
        return this._text + this.children.map((c) => c.textContent || "").join("");
      },
      set textContent(v) {
        this._text = String(v == null ? "" : v);
        this.children = [];
      },
      get className() { return Array.from(classes).join(" "); },
      set className(v) {
        classes.clear();
        String(v || "").split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      },
      classList: {
        add: (...cs) => cs.forEach((c) => c && classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
        toggle: (c, force) => {
          const on = force === undefined ? !classes.has(c) : Boolean(force);
          if (on) classes.add(c); else classes.delete(c);
          return on;
        },
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === "id") idMap.set(String(v), el);
        if (k === "class") el.className = String(v);
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) {
        if (k === "id" && attrs.has("id")) idMap.delete(attrs.get("id"));
        attrs.delete(k);
      },
      appendChild(ch) {
        if (!ch) return ch;
        if (ch.parentNode && ch.parentNode.children) {
          ch.parentNode.children = ch.parentNode.children.filter((x) => x !== ch);
        }
        ch.parentNode = el;
        ch.isConnected = true;
        el.children.push(ch);
        return ch;
      },
      insertBefore(ch, ref) {
        if (!ref) return el.appendChild(ch);
        const idx = el.children.indexOf(ref);
        if (idx < 0) return el.appendChild(ch);
        ch.parentNode = el;
        ch.isConnected = true;
        el.children.splice(idx, 0, ch);
        return ch;
      },
      removeChild(ch) {
        el.children = el.children.filter((x) => x !== ch);
        if (ch) {
          ch.parentNode = null;
          ch.isConnected = false;
          if (ch.getAttribute && ch.getAttribute("id")) idMap.delete(ch.getAttribute("id"));
        }
        return ch;
      },
      append(...nodes) {
        for (const n of nodes) el.appendChild(n);
      },
      contains(target) {
        if (target === el) return true;
        return el.children.some((c) => c.contains && c.contains(target));
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        if (!listeners.has(type)) return;
        listeners.set(type, listeners.get(type).filter((f) => f !== fn));
      },
      click() {
        for (const fn of listeners.get("click") || []) {
          fn({ target: el, preventDefault() {}, stopPropagation() {} });
        }
      },
      getBoundingClientRect: () => ({ left: 960, right: 1410, top: 878, bottom: 900, width: 450, height: 22 }),
      querySelectorAll(sel) {
        const out = [];
        const visit = (node) => {
          for (const c of node.children || []) {
            if (sel === ".aa-zsmenu-lvl-pill" && c.classList.contains("aa-zsmenu-lvl-pill")) out.push(c);
            if (sel === "button.aa-zsmenu-item" && c.tagName === "BUTTON" && c.classList.contains("aa-zsmenu-item")) out.push(c);
            if (sel === "button" && c.tagName === "BUTTON") out.push(c);
            if (sel === "svg" && c.tagName === "SVG") out.push(c);
            visit(c);
          }
        };
        visit(el);
        return out;
      },
      querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
    };
    return el;
  }

  it("mounts optional 22px Zotero bottom status bar, smart-sorted L0->L5 menu with Violet Orb, reactive Chronicle updates, topbar minimize, and clean teardown", async () => {
    const pgCore = require("../addon/content/pipeline-guide-core.js");
    globalThis.AporiaPipelineGuideCore = pgCore;
    delete require.cache[require.resolve("../addon/content/pipeline-guide-zotero.js")];
    const pgZotero = require("../addon/content/pipeline-guide-zotero.js");

    const idMap = new Map();
    const docEl = makeEl("window", idMap);
    const head = makeEl("head", idMap);
    const body = makeEl("body", idMap);
    const tabsToolbar = makeEl("hbox", idMap);
    tabsToolbar.setAttribute("id", "zotero-tabs-toolbar");
    const appContent = makeEl("vbox", idMap);
    appContent.setAttribute("id", "appcontent");
    const paneStack = makeEl("stack", idMap);
    paneStack.setAttribute("id", "zotero-pane-stack");
    appContent.appendChild(paneStack);
    docEl.append(head, tabsToolbar, appContent, body);

    const prefStore = new Map([
      ["httpServer.localAPI.enabled", true],
      ["httpServer.port", 23119],
    ]);
    const mockZotero = {
      version: "11.0",
      _aaForceObsidianBridgeAvailable: true,
      Prefs: {
        get: (k) => prefStore.get(k),
        set: (k, v) => prefStore.set(k, v),
      },
      Server: { Endpoints: { "/aporia-atelier/sync-write": function () {} } },
      LibrarySentinel: { version: "1.3.3" },
      TaxonomyNotetaker: { version: "1.16.3" },
      QualitativeStudio: { version: "1.0.0" },
      TaxonomyConstellation: { version: "1.6.3" },
      EvidenceLoom: { version: "1.0.0" },
      CitationProvenance: { version: "1.1.3" },
      AtelierOrganon: { version: "1.1.3" },
    };

    const mockDoc = {
      head,
      body,
      documentElement: docEl,
      defaultView: null,
      createElementNS: (_ns, tag) => makeEl(tag, idMap),
      getElementById: (id) => idMap.get(id) || null,
      addEventListener() {},
      removeEventListener() {},
    };
    const mockWin = {
      document: mockDoc,
      Zotero: mockZotero,
      innerWidth: 1440,
      innerHeight: 900,
      matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
      addEventListener() {},
      removeEventListener() {},
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout() {},
    };
    mockDoc.defaultView = mockWin;

    // Simulate a legacy _rev 1 runtime already cached on Zotero before hot-upgrade
    const legacyStore = pgCore.createEmptyChronicleStore();
    mockZotero.AporiaStudyChronicle = {
      _schema: "aa-zotero-chronicle-rt-v1",
      getStore: () => legacyStore,
    };

    const rt = pgZotero.getZoteroChronicleRuntime(mockZotero, pgCore);
    assert.equal(rt._rev, 2, "upgrades legacy in-memory Chronicle runtime to _rev 2");
    assert.equal(typeof rt.subscribe, "function");
    await rt.createNewStudy("Phenomenological Synthesis Study");

    const ctrl = pgZotero.ensureZoteroSuiteStatusBar(mockWin, mockDoc, { sourcePluginId: "zotero-taxonomy-triage@asstrole" });
    assert.ok(ctrl, "status bar controller must mount");

    const barEl = mockDoc.getElementById("aa-zotero-status-bar");
    const topOrb = mockDoc.getElementById("aa-zotero-top-orb-btn");
    assert.ok(barEl, "#aa-zotero-status-bar must mount inside #appcontent");
    assert.ok(topOrb && topOrb.hasAttribute("hidden"), "#aa-zotero-top-orb-btn starts hidden in bottom mode");
    assert.match(barEl.textContent, /Zotero :23119 · 2-Way/);
    assert.match(barEl.textContent, /Study: Phenomenological Synt…/);
    assert.equal(barEl.querySelectorAll("svg").length, 1, "status pill renders 14px Violet Aporia Orb SVG");

    // Reactive Chronicle update when switching/creating a new global study
    await rt.createNewStudy("Atelier Parity Audit");
    assert.match(barEl.textContent, /Study: Atelier Parity Audit/);

    // Open smart-sorted L0 -> L5 menu (100% native Zotero main rows + bottom [OBS] Open in Obsidian cascading submenu)
    const studyBtn = barEl.children.find((c) => c.classList.contains("aa-zstatus-study-pill"));
    studyBtn.click();
    const menuEl = mockDoc.getElementById("aa-zotero-status-menu");
    assert.ok(menuEl, "#aa-zotero-status-menu must open on study pill click");
    const pills = menuEl.querySelectorAll(".aa-zsmenu-lvl-pill").map((p) => p.textContent);
    assert.deepEqual(pills, [
      "L0–L5",
      "KIT",
      "MAP",
      "L0",
      "L0",
      "L1",
      "L1",
      "L1.5",
      "L2",
      "L2",
      "L2",
      "L3",
      "L3",
      "L3.5",
      "L4",
      "L5",
      "OBS",
      "F4",
      "BAR",
    ]);
    assert.match(menuEl.textContent, /Living Frontier/);
    assert.match(menuEl.textContent, /Qualitative Studio/);
    assert.match(menuEl.textContent, /Synthesis Matrix/);
    assert.match(menuEl.textContent, /Evidence Loom/);
    assert.match(menuEl.textContent, /Open in Obsidian/);

    const menuItems = menuEl.querySelectorAll("button.aa-zsmenu-item");
    const obsRow = menuItems.find((b) => b.textContent.includes("Open in Obsidian"));
    assert.ok(obsRow, "[OBS] Open in Obsidian row must render");
    obsRow.click();
    const obsSubEl = mockDoc.getElementById("aa-zotero-status-obs-sub");
    assert.ok(obsSubEl, "#aa-zotero-status-obs-sub cascading submenu must open");
    assert.match(obsSubEl.textContent, /Zotero Desk/);
    assert.match(obsSubEl.textContent, /Synthesis Matrix/);
    assert.match(obsSubEl.textContent, /Vault Fleet Sync/);
    assert.match(obsSubEl.textContent, /YAML Property Map/);

    // Click [BAR] Minimize Bar to Top-Right Orb -> hides bottom bar, unhides top-right Orb
    const barToggleRow = menuItems[menuItems.length - 1];
    assert.match(barToggleRow.textContent, /Minimize Bar to Top-Right Orb/);
    barToggleRow.click();
    assert.equal(barEl.hasAttribute("hidden"), true);
    assert.equal(topOrb.hasAttribute("hidden"), false);

    // Unified Zotero Aporia Orb contract: Click opens L0->L5 Suite Menu (+ [MAP] Pipeline Architecture Guide), Shift+Click opens Command Center
    let openedCcTab = null;
    mockZotero.TaxonomyTriage = {
      api: {
        openCommandCenterWindow: ({ tab }) => { openedCcTab = tab; },
      },
    };
    const paneOrb = makeEl("button", idMap);
    paneOrb.setAttribute("class", "zcp-pane-aa-mark");
    paneOrb.ownerDocument = mockDoc;
    body.appendChild(paneOrb);

    const clickRes = pgZotero.handleZoteroAporiaOrbActivation(mockWin, mockDoc, paneOrb, { shiftKey: false }, { ctrl });
    assert.equal(clickRes, "suite-menu");
    const orbMenuEl = mockDoc.getElementById("aa-zotero-status-menu");
    assert.ok(orbMenuEl, "clicking any Zotero Aporia Orb must open #aa-zotero-status-menu");
    assert.match(orbMenuEl.textContent, /Pipeline Architecture Guide/);
    assert.equal(openedCcTab, null, "normal Click must not jump straight to Command Center");

    const shiftRes = pgZotero.handleZoteroAporiaOrbActivation(mockWin, mockDoc, paneOrb, { shiftKey: true }, { ctrl });
    assert.equal(shiftRes, "command-center");
    assert.equal(openedCcTab, "cockpit", "Shift+Click on any Zotero Aporia Orb must open Command Center");
    assert.equal(mockDoc.getElementById("aa-zotero-status-menu"), null, "Shift+Click must dismiss any open status menu");

    // Clean teardown leaves zero DOM residue
    pgZotero.teardownZoteroSuiteStatusBar(mockWin, mockDoc);
    assert.equal(mockDoc.getElementById("aa-zotero-status-bar"), null);
    assert.equal(mockDoc.getElementById("aa-zotero-top-orb-btn"), null);
    assert.equal(mockDoc.getElementById("aa-zotero-status-menu"), null);
    assert.equal(mockDoc.getElementById("aa-zotero-status-style"), null);
  });

  it("survives pre-mount Dark -> Light -> Dark round-trips and launches Handyman Sweep with 🔧 yellow-orange styling", async () => {
    const pgCore = require("../addon/content/pipeline-guide-core.js");
    globalThis.AporiaPipelineGuideCore = pgCore;
    delete require.cache[require.resolve("../addon/content/pipeline-guide-zotero.js")];
    const pgZotero = require("../addon/content/pipeline-guide-zotero.js");
    const idMap = new Map();
    const docEl = makeEl("window", idMap);
    const body = makeEl("body", idMap);
    docEl.appendChild(body);

    let osPrefersDark = true;
    let colorSchemeVal = 0; // 0 = Automatic, 1 = Light, 2 = Dark
    const colorSchemeObservers = new Set();
    const mqlListeners = new Set();

    const mockZotero = {
      Prefs: {
        get: (k) => (k === "colorScheme" ? colorSchemeVal : undefined),
        set: (k, v) => {
          if (k === "colorScheme") {
            colorSchemeVal = v;
            for (const fn of Array.from(colorSchemeObservers)) fn();
          }
        },
        registerObserver: (k, fn) => {
          if (k === "colorScheme") colorSchemeObservers.add(fn);
          return fn;
        },
        unregisterObserver: (fn) => {
          colorSchemeObservers.delete(fn);
        },
      },
      TaxonomyTriage: null,
    };

    let ccLaunchPayload = null;
    mockZotero.TaxonomyTriage = {
      api: {
        openCommandCenterWindow: (payload) => {
          ccLaunchPayload = payload;
        },
      },
    };

    const mockDoc = {
      nodeType: 9,
      documentElement: docEl,
      head: docEl,
      body,
      defaultView: null,
      createElementNS: (_ns, tag) => {
        const el = makeEl(tag, idMap);
        el.ownerDocument = mockDoc;
        return el;
      },
      createTextNode: (txt) => {
        const el = makeEl("#text", idMap);
        el._text = String(txt == null ? "" : txt);
        el.ownerDocument = mockDoc;
        return el;
      },
      getElementById: (id) => idMap.get(id) || null,
      querySelector: (sel) => docEl.querySelector(sel),
      querySelectorAll: (sel) => docEl.querySelectorAll(sel),
      addEventListener() {},
      removeEventListener() {},
    };
    docEl.ownerDocument = mockDoc;
    body.ownerDocument = mockDoc;

    const mockWin = {
      Zotero: mockZotero,
      document: mockDoc,
      closed: false,
      innerWidth: 1440,
      innerHeight: 900,
      matchMedia: (q) => ({
        get matches() {
          return q.includes("dark") ? osPrefersDark : !osPrefersDark;
        },
        addEventListener: (_ev, fn) => mqlListeners.add(fn),
        removeEventListener: (_ev, fn) => mqlListeners.delete(fn),
      }),
      addEventListener() {},
      removeEventListener() {},
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout() {},
    };
    mockDoc.defaultView = mockWin;

    // 1. Verify Zotero 7-11 colorScheme enum precedence (0=Auto/OS, 1=Light, 2=Dark)
    assert.equal(pgZotero.detectTheme(mockDoc), "dark", "colorScheme=0 falls through to OS dark");
    mockZotero.Prefs.set("colorScheme", 1);
    assert.equal(pgZotero.detectTheme(mockDoc), "light", "colorScheme=1 forces light even when OS matchMedia is dark");
    mockZotero.Prefs.set("colorScheme", 2);
    assert.equal(pgZotero.detectTheme(mockDoc), "dark", "colorScheme=2 forces dark");
    osPrefersDark = false;
    mockZotero.Prefs.set("colorScheme", 0);
    assert.equal(pgZotero.detectTheme(mockDoc), "light", "colorScheme=0 on Light OS resolves to light (not dark)");
    osPrefersDark = true;

    // 2. Verify persistent Item-Pane body watcher does NOT self-dispose when bound while isConnected===false
    const sectionBody = mockDoc.createElementNS("http://www.w3.org/1999/xhtml", "div");
    sectionBody.isConnected = false;
    const seenThemes = [];
    const unwatch = pgZotero.bindZoteroThemeWatcher(
      mockDoc,
      (t) => seenThemes.push(t),
      sectionBody,
      { persistent: true }
    );
    // Fire theme event while still pre-mounted (isConnected === false): must NOT kill the watcher
    mockZotero.Prefs.set("colorScheme", 1);
    assert.equal(seenThemes.length, 0, "defers callback while pre-mount body is disconnected");
    // Mount sectionBody and run Dark -> Light -> Dark round-trip
    sectionBody.isConnected = true;
    body.appendChild(sectionBody);
    mockZotero.Prefs.set("colorScheme", 1);
    mockZotero.Prefs.set("colorScheme", 0);
    mockZotero.Prefs.set("colorScheme", 1);
    mockZotero.Prefs.set("colorScheme", 2);
    assert.deepEqual(seenThemes, ["light", "dark", "light", "dark"], "fires every hop across multi-hop Light <-> Dark transitions");
    unwatch();

    // 3. Verify Organon Suite Doctor renders 🔧 Run Handyman Sweep (.is-handyman) and launches Handyman Workbench
    pgZotero.openSuiteDoctorDialog(mockDoc, {
      stageId: "l5-ai",
      sourcePluginId: "zotero-atelier-organon@asstrole",
      sourcePluginName: "Atelier Organon (Zotero)",
    });
    const docBackdrop = mockDoc.getElementById("aa-zdoc-backdrop");
    assert.ok(docBackdrop, "Suite Doctor backdrop opens");
    const handymanBtn = docBackdrop
      .querySelectorAll("button")
      .find((b) => String(b.getAttribute("class") || "").includes("is-handyman"));
    assert.ok(handymanBtn, "renders .aa-zdoc-act-btn.is-handyman button");
    assert.match(handymanBtn.textContent, /^🔧\s+Run Handyman Sweep/, "prefixes wrench icon matching Command Center");
    handymanBtn.click();
    assert.ok(ccLaunchPayload, "clicking 🔧 Run Handyman Sweep invokes openCommandCenterWindow");
    assert.equal(ccLaunchPayload.tab, "cockpit");
    assert.equal(ccLaunchPayload.openHandyman, true, "passes openHandyman: true so Handyman Workbench pops open");
    assert.equal(ccLaunchPayload.autoSweep, true, "passes autoSweep: true");

    // 4. Verify Zotero cross-session aporia-atelier-cart.json persistence & Study Chronicle Visual Peek zero-comment rendering
    const osMod = require("node:os");
    const tmpCartPath = path.join(osMod.tmpdir(), `aa-zcart-test-${process.pid}-${Date.now()}.json`);
    const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    try {
      mockZotero._mockCartFilePath = tmpCartPath;
      await pgZotero.ensureZoteroAtelierCartHydrated(mockWin);

      let chron = pgCore.createEmptyStudyChronicle("Zotero Study Reboot Check");
      chron = pgCore.applyLevelReportToChronicle(chron, {
        levelCode: "L1",
        stageId: "l1",
        title: "Close-Reading & Semantic Coding",
        hasRun: true,
        pluginName: "Taxonomy Note-Taker",
        platform: "zotero",
        headline: "128 coded highlights · 9-slot palette",
        metrics: { codedHighlights: 128 },
        rehydration: { paletteSlots: [{ num: 1, name: "Yellow", label: "Core", hex: "#FFD400", enabled: true }] },
      });
      const chronMd = pgCore.formatOverallStudyChronicleMD(chron);

      await pgZotero.stageZoteroShareKitAssets(
        mockWin,
        [{ id: "zchron_reboot", title: "Zotero Study Chronicle", fileName: "Zotero_Study_Chronicle.md", ext: ".md", stageId: "l0_5", content: chronMd }],
        { silent: true }
      );
      const zCap1 = pgZotero.getZoteroCaptureCartStore(mockWin);
      zCap1.holder._aaCartLastCompartment = "share";
      zCap1.items.push({
        id: "zsnap-reboot-1",
        filename: "01_zotero.png",
        caption: "Zotero restart test",
        isImage: true,
        blurVeilApplied: true,
        redacted: true,
        rects: [],
        origDataUrl: validPng,
        redactedDataUrl: validPng,
      });
      const wroteOk = await pgZotero.flushPersistZoteroAtelierCart(mockWin);
      assert.equal(wroteOk, true, "writes aporia-atelier-cart.json to Zotero profile dir");
      assert.equal(fs.existsSync(tmpCartPath), true);

      // Simulate Zotero cold restart by wiping in-memory cart arrays & hydration flags on mockZotero
      delete mockZotero._aaDoctorCaptureCart;
      delete mockZotero._aaShareKitCart;
      delete mockZotero._aaCartLastCompartment;
      delete mockZotero._aaAtelierCartHydrated;
      delete mockZotero._aaAtelierCartHydratePromise;
      delete mockZotero._aaAtelierCartLastWrittenJson;

      let firedZCartEvent = 0;
      mockWin.CustomEvent = class MockCustomEvent {
        constructor(type, init) {
          this.type = type;
          this.detail = init && init.detail;
        }
      };
      mockWin.dispatchEvent = (ev) => {
        if (ev && ev.type === "aa-zcart-changed") firedZCartEvent++;
      };

      await pgZotero.ensureZoteroAtelierCartHydrated(mockWin);
      assert.equal(pgZotero.getZoteroShareKitCartStore(mockWin).items.length, 1, "restores Zotero Share Kit item across restart");
      assert.equal(pgZotero.getZoteroCaptureCartStore(mockWin).items.length, 1, "restores Zotero Diagnostic Snap across restart");
      assert.equal(pgZotero.getZoteroCaptureCartStore(mockWin).items[0].caption, "Zotero restart test");
      assert.equal(mockZotero._aaCartLastCompartment, "share", "restores lastActiveCompartment across restart");
      assert.ok(firedZCartEvent >= 1, "dispatches aa-zcart-changed event on cold hydration");

      // Open Zotero Visual Peek Lightbox on the restored Study Chronicle and verify zero raw AA_CHRONICLE HTML comments render
      const lbHandle = pgZotero.openZoteroShareKitLightbox(
        mockDoc,
        pgZotero.getZoteroShareKitCartStore(mockWin).items[0]
      );
      assert.ok(lbHandle, "opens Zotero Share Kit Visual Peek lightbox");
      const lbEl = mockDoc.getElementById("aa-zdoc-lightbox-backdrop");
      assert.ok(lbEl, "mounts #aa-zdoc-lightbox-backdrop");
      const collectAllText = (node) => {
        if (!node) return "";
        let s = typeof node._text === "string" ? node._text : (typeof node.nodeValue === "string" ? node.nodeValue : "");
        const kids = node.children || node.childNodes || [];
        for (const k of kids) s += " " + collectAllText(k);
        return s;
      };
      const renderedText = collectAllText(lbEl);
      assert.ok(!renderedText.includes("AA_CHRONICLE_LEVEL_DATA"), "zero AA_CHRONICLE_LEVEL_DATA JSON comment leaked in Zotero Visual Peek");
      assert.ok(!renderedText.includes("AA_CHRONICLE_STATE_JSON"), "zero AA_CHRONICLE_STATE_JSON leaked in Zotero Visual Peek");
      assert.ok(renderedText.includes("Zotero Study Reboot Check"), "renders Study Chronicle Executive Telemetry title");
      lbHandle.close();
    } finally {
      try { if (fs.existsSync(tmpCartPath)) fs.unlinkSync(tmpCartPath); } catch (_) {}
    }
  });
});
