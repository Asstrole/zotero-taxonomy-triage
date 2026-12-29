"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const triageCore = require("../addon/content/triage-core.js");
const vbCore = require("../addon/content/visual-book-core.js");
const ccCore = require("../addon/content/command-center-core.js");
const pgCore = require("../addon/content/pipeline-guide-core.js");
const pgZotero = require("../addon/content/pipeline-guide-zotero.js");

const REPO_ROOT = path.join(__dirname, "..");
const BOOTSTRAP_SRC = fs.readFileSync(path.join(REPO_ROOT, "addon", "bootstrap.js"), "utf8");
const TRIAGE_SRC = fs.readFileSync(path.join(REPO_ROOT, "addon", "content", "taxonomy-triage.js"), "utf8");
const CC_SRC = fs.readFileSync(path.join(REPO_ROOT, "addon", "content", "command-center.js"), "utf8");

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
      outline: "",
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
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) {
          classes.add(c);
        } else {
          classes.delete(c);
        }
      },
    },
    setAttribute(k, v) {
      attrs[k] = String(v);
      if (k === "value") node.value = String(v);
      if (k === "disabled") node.disabled = v === "true" || v === true || v === "disabled";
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
    dispatch(evName, evObj = {}) {
      (listeners[evName] || []).forEach((fn) =>
        fn(Object.assign({ preventDefault() {}, stopPropagation() {}, target: node }, evObj))
      );
    },
    scrollIntoView() { node._scrolledIntoView = true; },
    closest(sel) {
      if (sel === "[data-chronicle-level]" && attrs["data-chronicle-level"]) return node;
      return null;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; },
    querySelector(sel) { return node.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const attrM = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(sel);
      const matchOne = (el, s) => {
        if (attrM) {
          const v = el.getAttribute(attrM[1]);
          return attrM[2] !== undefined ? v === attrM[2] : v !== undefined;
        }
        if (s.startsWith("#")) return el.getAttribute("id") === s.slice(1);
        if (s.startsWith(".")) return el.classList.contains(s.slice(1));
        return el.tagName === s.toUpperCase();
      };
      const walk = (cur) => {
        for (const ch of cur.children || []) {
          if (matchOne(ch, sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(node);
      return out;
    },
  };
  return node;
}

function loadTriageRuntime(customOverrides = {}) {
  const prefs = new Map(Object.entries(customOverrides.prefs || {}));
  const endpoints = {};
  const mockZotero = Object.assign(
    {
      TaxonomyTriage: {},
      Server: { Endpoints: endpoints },
      Prefs: {
        get: (k) => (prefs.has(k) ? prefs.get(k) : undefined),
        set: (k, v) => { prefs.set(k, v); },
      },
      Libraries: {
        userLibraryID: 1,
        get: (id) => ({ libraryID: id || 1, libraryType: id === 2 ? "group" : "user", id: id === 2 ? 999 : 0, name: "My Library", editable: id !== 2 }),
      },
      Groups: {
        getLibraryIDFromGroupID: (gid) => (gid === 999 ? 2 : null),
      },
      Collections: {
        getByLibrary: async () => [],
        getByLibraryAndKeyAsync: async () => null,
        getAsync: async () => null,
        get: () => null,
      },
      Items: {
        getAll: async () => [],
        getAsync: async (ids) => (Array.isArray(ids) ? [] : null),
        get: () => null,
        getByLibraryAndKeyAsync: async () => null,
      },
      ItemTypes: { getName: () => "journalArticle" },
      ItemPaneManager: { registerSection: () => "radar-sec-1", unregisterSection: () => {} },
      ItemTreeManager: { registerColumn: async () => "col-1", unregisterColumn: async () => {} },
      PreferencePanes: { register: async () => "pref-1", unregister: () => {} },
      Reader: { registerEventListener: () => {}, unregisterEventListener: () => {}, _readers: [] },
      Promise: { delay: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 5))) },
      Notifier: { trigger: () => {} },
      getMainWindow: () => null,
      getMainWindows: () => [],
      getActiveZoteroPane: () => null,
      debug: () => {},
      logError: () => {},
    },
    customOverrides.Zotero || {}
  );

  const sandbox = {
    Zotero: mockZotero,
    addonID: "zotero-taxonomy-triage@asstrole",
    addonVersion: "1.32.0",
    rootURI: "chrome://taxonomy-triage/",
    TriageCore: triageCore,
    VisualBookCore: vbCore,
    CommandCenterCore: ccCore,
    AporiaPipelineGuideCore: customOverrides.omitPipelineGuide ? undefined : pgCore,
    AporiaPipelineGuideZotero: customOverrides.omitPipelineGuide ? undefined : pgZotero,
    Services: Object.assign({
      scriptloader: { loadSubScript() {} },
      prefs: { prefHasUserValue: () => false, getBranch: () => ({}) },
      wm: { getMostRecentWindow: () => null },
      prompt: { alert: () => {}, select: () => false },
    }, customOverrides.Services || {}),
    Components: Object.assign({ interfaces: {}, classes: {}, utils: { isDeadWrapper: () => false } }, customOverrides.Components || {}),
    IOUtils: customOverrides.IOUtils || {
      exists: async () => false,
      read: async () => new Uint8Array(),
      readUTF8: async () => "",
      writeUTF8: async () => {},
      makeDirectory: async () => {},
      remove: async () => {},
    },
    PathUtils: { join: (...parts) => parts.join("/"), tempDir: "/tmp" },
    TextEncoder,
    console,
    Set, Map, Array, Object, Number, String, Boolean, JSON, Date, Math, RegExp, Error, Promise, Uint8Array,
    encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(TRIAGE_SRC, sandbox);
  return { Zotero: mockZotero, endpoints, prefs, sandbox };
}

describe("Wave 2 Hardening Regression Suite (zotero-taxonomy-triage)", () => {
  it("W2-ZP-01 + W2-FA-16 + W2-FA-19 + W2-FA-47: SuiteIntelEndpoint works with query.limit/include_segments, async getAsync, Zotero 7 citationKey safety, and Study Chronicle", async () => {
    let getAsyncBatchCalled = false;
    const mockAnn = {
      key: "ANN00001",
      deleted: false,
      annotationText: "Phenomenological provenance evidence",
      annotationComment: "[AI] Key methodology passage",
      annotationColor: "#FFD400",
      annotationPageLabel: "14",
    };
    const mockPdf = {
      id: 201,
      key: "PDF00001",
      deleted: false,
      isPDFAttachment: () => true,
      getAnnotations: () => [mockAnn],
    };
    const mockPaper = {
      id: 101,
      key: "PAP00001",
      deleted: false,
      isRegularItem: () => true,
      getAttachments: () => [201],
      getField: (f) => {
        if (f === "citationKey") throw new Error("'citationKey' is not a valid field");
        if (f === "title") return "Authenticity in Digital Milieus";
        if (f === "extra") return "Citation Key: scholar2026\n";
        if (f === "date") return "2026";
        return "";
      },
    };

    const { Zotero, endpoints } = loadTriageRuntime({
      Zotero: {
        Items: {
          getAll: async () => [mockPaper],
          getAsync: async (ids) => {
            getAsyncBatchCalled = true;
            if (Array.isArray(ids)) return ids.map((id) => (id === 201 ? mockPdf : null)).filter(Boolean);
            return ids === 201 ? mockPdf : null;
          },
          get: () => { throw new Error("Sync Zotero.Items.get should not be used in SuiteIntelEndpoint"); },
        },
      },
    });

    await Zotero.TaxonomyTriage.hooks.onStartup();
    const SuiteEndpoint = endpoints["/aporia-atelier/suite"];
    assert.ok(SuiteEndpoint, "/aporia-atelier/suite must be registered");
    const ep = new SuiteEndpoint();

    // Exact W2-ZP-01 repro: include_segments="0", limit="1" (previously ReferenceError: qs is not defined)
    const [st0, ct0, body0] = await ep.init({ query: { limit: "1", include_segments: "0" } });
    assert.equal(st0, 200);
    assert.equal(ct0, "application/json");
    const j0 = JSON.parse(body0);
    assert.equal(j0.plugin_active, true);
    assert.deepEqual(j0.coded_segments, []);
    assert.ok(j0.study_chronicle && j0.study_chronicle.enabled === true, "W2-FA-16: study_chronicle must populate live");

    // Full segment scan: tests async getAsync + Zotero 7 citationKey throw fallback
    const [st1, , body1] = await ep.init({
      method: "GET",
      headers: { Host: "127.0.0.1:23119", "Zotero-Allowed-Request": "1" },
      query: { limit: "5", include_segments: "1" },
    });
    assert.equal(st1, 200);
    assert.equal(getAsyncBatchCalled, true, "W2-FA-47: SuiteIntelEndpoint must use Zotero.Items.getAsync");
    const j1 = JSON.parse(body1);
    assert.equal(j1.coded_segments.length, 1);
    assert.equal(j1.coded_segments[0].citekey, "scholar2026", "W2-FA-19: must fall back to BBT extra Citation Key on Zotero 7");

    // Security checks on /suite
    const [stBadHost] = await ep.init({ method: "GET", headers: { Host: "rebind.evil:23119", "Zotero-Allowed-Request": "1" }, query: {} });
    assert.equal(stBadHost, 403);
    const [stNoHdr] = await ep.init({ method: "GET", headers: { Host: "localhost:23119" }, query: {} });
    assert.equal(stNoHdr, 403);
  });

  it("W2-ZP-04: SelectionEndpoint takes request param, guards errors, supports MCP Zotero-API-Version & blocks hostile Host/Origin", async () => {
    const mockWin = {
      closed: false,
      ZoteroPane: {
        getSelectedItems: () => [
          {
            id: 55,
            key: "SEL00055",
            libraryID: 1,
            itemType: "journalArticle",
            deleted: false,
            getField: (f) => (f === "title" ? "Selected Paper" : ""),
          },
        ],
        getSelectedCollections: () => [{ id: 7, name: "Chapter 2" }],
        getSelectedLibraryID: () => 1,
      },
    };
    const { Zotero, endpoints } = loadTriageRuntime({
      Zotero: { getMainWindow: () => mockWin },
    });
    await Zotero.TaxonomyTriage.hooks.onStartup();
    const SelEp = endpoints["/aporia-atelier/selection"];
    assert.ok(SelEp);
    assert.equal(SelEp.prototype.init.length, 1, "SelectionEndpoint.init must accept (request)");
    const ep = new SelEp();

    // 1. Standard Zotero-Allowed-Request
    const [st1, ct1, body1] = await ep.init({
      method: "GET",
      headers: { Host: "localhost:23119", "Zotero-Allowed-Request": "1" },
    });
    assert.equal(st1, 200);
    assert.equal(ct1, "application/json");
    const j1 = JSON.parse(body1);
    assert.equal(j1.plugin_active, true);
    assert.equal(j1.items.length, 1);
    assert.equal(j1.items[0].key, "SEL00055");
    assert.equal(j1.collection.collectionName, "Chapter 2");

    // 2. Python MCP caller (Zotero-API-Version: 3, no Origin)
    const [stMcp] = await ep.init({
      method: "GET",
      headers: { Host: "127.0.0.1:23119", "Zotero-API-Version": "3" },
    });
    assert.equal(stMcp, 200);

    // 3. Browser cross-origin & DNS rebinding blocked
    const [stOrig] = await ep.init({
      method: "GET",
      headers: { Host: "localhost:23119", Origin: "https://evil.example", "Zotero-Allowed-Request": "1" },
    });
    assert.equal(stOrig, 403);
    const [stHost] = await ep.init({
      method: "GET",
      headers: { Host: "attacker.example:23119", "Zotero-Allowed-Request": "1" },
    });
    assert.equal(stHost, 403);
  });

  it("W2-ZP-09 + W2-FA-06 + W2-FA-17: SyncWriteEndpoint enforces item-type guards, allowlist HTML sanitizer, obsidian://open? scheme, async collections & body cap", async () => {
    const paper = {
      id: 10,
      key: "PAPER001",
      libraryID: 1,
      itemType: "journalArticle",
      deleted: false,
      isRegularItem: () => true,
      isAnnotation: () => false,
      isNote: () => false,
      isAttachment: () => false,
      _collections: [501],
      setCollections(ids) { this._collections = ids.slice(); },
      getNotes: () => [],
      getAttachments: () => [],
      getTags: () => [],
      setTags() {},
      addTag() {},
      removeTag() {},
      saveTx: async () => {},
    };
    const note = {
      id: 11,
      key: "NOTE0001",
      libraryID: 1,
      itemType: "note",
      deleted: false,
      isRegularItem: () => false,
      isAnnotation: () => false,
      isNote: () => true,
      isAttachment: () => false,
      _html: "",
      setNote(h) { this._html = h; },
      getNote() { return this._html; },
      setTags() {},
      saveTx: async () => {},
    };

    let asyncColLookupUsed = false;
    const { Zotero, endpoints } = loadTriageRuntime({
      Zotero: {
        Item: class MockItem {
          constructor(t) { this.itemType = t; this.key = "NEW00001"; this._html = ""; this._tags = []; }
          setNote(h) { this._html = h; }
          getNote() { return this._html; }
          addTag(t) { this._tags.push({ tag: t }); }
          saveTx() { return Promise.resolve(); }
        },
        Collections: {
          getByLibraryAndKeyAsync: async (_libID, k) => {
            asyncColLookupUsed = true;
            return k === "GOODCOL1" ? { id: 777, key: "GOODCOL1" } : null;
          },
          getByLibraryAndKey: () => { throw new Error("Sync getByLibraryAndKey must not be used when Async exists"); },
        },
        Items: {
          getByLibraryAndKeyAsync: async (_libID, k) => (k === "PAPER001" ? paper : k === "NOTE0001" ? note : null),
          getAsync: async (ids) => (Array.isArray(ids) ? [] : null),
          get: () => null,
        },
      },
    });
    await Zotero.TaxonomyTriage.hooks.onStartup();
    const SyncEp = endpoints["/aporia-atelier/sync-write"];
    const ep = new SyncEp();
    const validHdr = { Host: "127.0.0.1:23119", Origin: "app://obsidian.md", "Zotero-Allowed-Request": "1" };

    // 1. delete-annotation MUST refuse non-annotation items (paper) and NEVER mark deleted=true
    const [stDelPaper] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "delete-annotation", itemKey: "PAPER001" },
    });
    assert.equal(stDelPaper, 400);
    assert.equal(paper.deleted, false);

    // 2. update-annotation refuses note; create-annotation refuses paper
    const [stUpdNote] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "update-annotation", itemKey: "NOTE0001", patch: { annotationComment: "x" } },
    });
    assert.equal(stUpdNote, 400);
    const [stCrePaper] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "create-annotation", attachmentKey: "PAPER001" },
    });
    assert.equal(stCrePaper, 400);

    // 3. upsert-note allowlist sanitizer strips all known XSS bypasses
    const hostileHtml = [
      '<div data-tnt-sync-zone="1" data-obsidian-path="_Lit/paper.md">',
      '<p>Safe body</p>',
      '<img/onerror=alert(1) src=x>',
      '<svg/onload=alert(2)><script>alert(9)</script></svg>',
      '<math><mtext><img src=x onerror=alert(1)></mtext></math>',
      '<form action="https://evil"><input value="x"></form>',
      '<base href="https://evil.example/">',
      '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
      '<a href="&#x6a;avascript:alert(3)">js-ent</a>',
      '<a href="vbscript:msgbox(1)">vb</a>',
      '<a href="data:text/html,<script>alert(4)</script>">data</a>',
      '<a href="java&#x09;script:alert(5)">tab</a>',
      '<a href="zotero://open-pdf/library/items/PDF00001?page=3">ok-link</a>',
      '</div>',
    ].join("");
    const [stNote] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "upsert-note", itemKey: "NOTE0001", html: hostileHtml },
    });
    assert.equal(stNote, 200);
    const cleaned = note.getNote();
    assert.ok(cleaned.includes('data-tnt-sync-zone="1"'));
    assert.ok(cleaned.includes('data-obsidian-path="_Lit/paper.md"'));
    assert.ok(cleaned.includes("<p>Safe body</p>"));
    assert.ok(cleaned.includes('href="zotero://open-pdf/library/items/PDF00001?page=3"'));
    assert.ok(!/onerror|onload|<svg|<math|<form|<base|<iframe|<script|srcdoc|javascript:|vbscript:|data:text\/html/i.test(cleaned), "Sanitized HTML leaked hostile markup: " + cleaned);

    // 4. upsert-obsidian-link restricts strictly to obsidian://open?...
    const [stAdvUri] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "upsert-obsidian-link", parentKey: "PAPER001", url: "obsidian://advanced-uri?vault=V&commandid=evil" },
    });
    assert.equal(stAdvUri, 400);
    const [stSpaceUri] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "upsert-obsidian-link", parentKey: "PAPER001", url: "obsidian://open?vault=V&file=bad name.md" },
    });
    assert.equal(stSpaceUri, 400);

    // 5. patch-item uses async getByLibraryAndKeyAsync & aborts 400 if collections unresolved (never wipes existing collections!)
    const [stUnresCol] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "patch-item", itemKey: "PAPER001", patch: { collections: ["MISSING1"] } },
    });
    assert.equal(asyncColLookupUsed, true);
    assert.equal(stUnresCol, 400);
    assert.deepEqual(paper._collections, [501], "W2-FA-17: unresolved collection keys must NOT wipe existing collections");

    // 6. DNS rebinding Host, hostile Origin, and >2 MiB payload cap (413)
    const [stBadHost] = await ep.init({
      method: "POST",
      headers: { Host: "evil.rebind.test:23119", "Zotero-Allowed-Request": "1" },
      data: { action: "ping" },
    });
    assert.equal(stBadHost, 403);
    const [stNullOrig] = await ep.init({
      method: "POST",
      headers: { Host: "localhost:23119", Origin: "null", "Zotero-Allowed-Request": "1" },
      data: { action: "ping" },
    });
    assert.equal(stNullOrig, 403);
    const [stTooBig] = await ep.init({
      method: "POST",
      headers: validHdr,
      data: { action: "upsert-note", itemKey: "NOTE0001", html: "A".repeat(2 * 1024 * 1024 + 512) },
    });
    assert.equal(stTooBig, 413);
  });

  it("W2-FA-16 + W2-FA-69: bootstrap.js loads pipeline-guide-core/zotero, skips retry on JS SyntaxError & destructs chromeHandle on error", async () => {
    const loadedUrls = [];
    let capturedTriageCtx = null;
    let destructCount = 0;

    const makeBootstrapSandbox = (scriptHandler) => {
      const sb = {
        Zotero: {
          initializationPromise: Promise.resolve(),
          TaxonomyTriage: { hooks: { onStartup: async () => {} } },
          logError: () => {},
        },
        Services: {
          obs: { notifyObservers: () => {} },
          io: { newURI: (u) => ({ spec: u }) },
          scriptloader: { loadSubScript: scriptHandler },
        },
        Components: {
          classes: {
            "@mozilla.org/addons/addon-manager-startup;1": {
              getService: () => ({
                registerChrome: () => ({ destruct: () => { destructCount++; } }),
              }),
            },
          },
          interfaces: { amIAddonManagerStartup: {} },
        },
        ADDON_UPGRADE: 6,
        ADDON_INSTALL: 5,
        ADDON_DOWNGRADE: 7,
        APP_SHUTDOWN: 2,
        encodeURIComponent,
        SyntaxError, ReferenceError, TypeError, RangeError, Error, String, Object, Promise,
      };
      vm.runInNewContext(BOOTSTRAP_SRC, sb);
      return sb;
    };

    // 1. Happy path loads all 6 modules including pipeline-guide-core.js + pipeline-guide-zotero.js
    const sbOk = makeBootstrapSandbox((url, target) => {
      loadedUrls.push(url);
      if (url.includes("pipeline-guide-core.js")) target.module.exports = pgCore;
      else if (url.includes("pipeline-guide-zotero.js")) target.module.exports = pgZotero;
      else if (url.includes("taxonomy-triage.js")) capturedTriageCtx = target;
    });
    await sbOk.startup({ id: "zotero-taxonomy-triage@asstrole", version: "1.32.0", rootURI: "jar:file:///mock!/" }, 5);
    assert.ok(loadedUrls.some((u) => u.includes("content/pipeline-guide-core.js?v=1.32.0")));
    assert.ok(loadedUrls.some((u) => u.includes("content/pipeline-guide-zotero.js?v=1.32.0")));
    assert.equal(capturedTriageCtx.AporiaPipelineGuideCore, pgCore);
    assert.equal(capturedTriageCtx.AporiaPipelineGuideZotero, pgZotero);
    assert.equal(destructCount, 0);

    // 2. SyntaxError during loadSubScript MUST NOT retry without ?v= AND MUST destruct chromeHandle
    let evalCalls = 0;
    const sbFail = makeBootstrapSandbox((url) => {
      evalCalls++;
      if (url.includes("triage-core.js")) throw new SyntaxError("Simulated JS syntax error");
    });
    await assert.rejects(
      () => sbFail.startup({ id: "zotero-taxonomy-triage@asstrole", version: "1.32.0", rootURI: "jar:file:///mock!/" }, 5),
      /Simulated JS syntax error/
    );
    assert.equal(evalCalls, 1, "W2-FA-69: must NOT double-eval on JS SyntaxError");
    assert.equal(destructCount, 1, "W2-FA-69: must destruct chromeHandle on startup failure");
  });

  it("W2-FA-19 + W2-FA-40: safeGetField survives Zotero 7 throws & hydrateZoteroItemsForFullTextNotebookLM extracts PDFWorker { text } and skips deleted items", async () => {
    const { Zotero } = loadTriageRuntime({
      Zotero: {
        PDFWorker: {
          getFullText: async (id) =>
            id === 302 ? { text: "Full PDF corpus body from Zotero 10 PDFWorker", totalPages: 12, indexedPages: 12 } : null,
        },
        Items: {
          getAsync: async (id) => {
            if (id === 300) {
              return {
                id: 300,
                isRegularItem: () => true,
                getAttachments: () => [301, 302],
                getNotes: () => [401, 402],
              };
            }
            if (id === 301) return { id: 301, deleted: true, isPDFAttachment: () => true };
            if (id === 302) return { id: 302, deleted: false, isPDFAttachment: () => true };
            if (id === 401) return { id: 401, key: "DELN1", deleted: true, getNote: () => "<p>Deleted note</p>" };
            if (id === 402) return { id: 402, key: "ACTN1", deleted: false, dateModified: "2026-12-24", getNote: () => "<p>Active note</p>" };
            return null;
          },
        },
      },
    });
    const api = Zotero.TaxonomyTriage.api;
    const throwingItem = { getField: () => { throw new Error("'citationKey' is not a valid field"); } };
    assert.equal(api.safeGetField(throwingItem, "citationKey"), "");

    const hydrated = await api.hydrateZoteroItemsForFullTextNotebookLM([{ itemID: 300, title: "Test Paper" }]);
    assert.equal(hydrated.length, 1);
    assert.equal(hydrated[0].fullText, "Full PDF corpus body from Zotero 10 PDFWorker");
    assert.equal(hydrated[0].notes.length, 1);
    assert.equal(hydrated[0].notes[0].key, "ACTN1");
    assert.equal(hydrated[0].notes[0].text, "Active note");
  });

  it("W2-ZP-05 + W2-ZP-06 + W2-FA-46: upgrades stub registry with subscribe/onChange & extra keys, sets Reading Tier from Item-Tree & cleans shutdown", async () => {
    // Seed a minimal stub registry (simulating zotero-atelier-organon loading alphabetically first)
    const stubMap = new Map();
    const stubReg = {
      registerPlugin(d) { stubMap.set(d.id, d); return d; },
      unregisterPlugin(id) { return stubMap.delete(id); },
      listPlugins() { return [...stubMap.values()]; },
    };
    stubReg.registerPlugin({ id: "zotero-atelier-organon", name: "Atelier Organon", layer: 5, runQuery: () => "ok" });

    let savedTx = 0;
    const tags = [{ tag: "#triage-tier-2" }];
    const item = {
      id: 88,
      key: "TIER0088",
      libraryID: 1,
      deleted: false,
      isRegularItem: () => true,
      getTags: () => tags.slice(),
      removeTag(t) { const i = tags.findIndex((x) => x.tag === t); if (i >= 0) tags.splice(i, 1); },
      addTag(t) { if (!tags.some((x) => x.tag === t)) tags.push({ tag: t }); },
      saveTx: async () => { savedTx++; },
    };

    const { Zotero } = loadTriageRuntime({ Zotero: { ResearcherSuiteRegistry: stubReg } });
    await Zotero.TaxonomyTriage.hooks.onStartup();

    // Stub registry MUST now have subscribe & onChange AND retain extra capabilities
    assert.equal(typeof Zotero.ResearcherSuiteRegistry.subscribe, "function");
    assert.equal(typeof Zotero.ResearcherSuiteRegistry.onChange, "function");
    const triageEntry = Zotero.ResearcherSuiteRegistry.getPlugin("zotero-taxonomy-triage");
    assert.equal(typeof triageEntry.stageAssetsInShareKit, "function");
    const orgEntry = Zotero.ResearcherSuiteRegistry.getPlugin("zotero-atelier-organon");
    assert.equal(typeof orgEntry.runQuery, "function");

    // Reading tier direct designation updates #triage-tier-1 and notifies
    let notifiedReason = "";
    Zotero.TaxonomyTriage.api.onCommandCenterChange((r) => { notifiedReason = r; });
    const tierRes = await Zotero.TaxonomyTriage.api.setItemReadingTier(item, "#triage-tier-1");
    assert.equal(tierRes.ok, true);
    assert.equal(savedTx, 1);
    assert.deepEqual(tags.map((t) => t.tag), ["#triage-tier-1"]);
    assert.equal(notifiedReason, "reading-tier-updated");

    // Clear Reading Tier
    const clrRes = await Zotero.TaxonomyTriage.api.setItemReadingTier(item, "");
    assert.equal(clrRes.ok, true);
    assert.deepEqual(tags, []);

    // Shutdown cleans isMenuConsolidated
    await Zotero.TaxonomyTriage.hooks.onShutdown();
    assert.equal(Zotero.ResearcherSuiteRegistry.isMenuConsolidated, undefined);
  });

  it("W2-ZP-07 + W2-ZP-14 + W2-ZP-21 + W2-FA-60 + W2-FA-61: Command Center Study Chronicle has ↗ Open, 🔄 Re-Record, 💾 Save .md…, Current study only, Funnel keyboard, focusLevel & Aporia Atelier copy", async () => {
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

    let sentinelOpened = false;
    let loomOpened = false;
    let savedMdPayload = null;
    const mockZotero = {
      ResearcherSuiteRegistry: {
        getPlugin: (id) =>
          id === "zotero-library-sentinel"
            ? { id, name: "Library Sentinel", openWindow: () => { sentinelOpened = true; } }
            : id === "zotero-evidence-loom"
            ? { id, name: "Evidence Loom", openWindow: () => { loomOpened = true; } }
            : null,
        subscribe: () => () => {},
      },
      LibrarySentinel: { openWindow: () => { sentinelOpened = true; } },
      EvidenceLoom: { openWindow: () => { loomOpened = true; } },
    };

    // Pre-seed Study Chronicle runtime with a stale (orange) L2 stage and runHistory across 2 studies
    const rt = pgZotero.getZoteroChronicleRuntime(mockZotero, pgCore);
    await rt.ensureLoaded();
    await rt.recordLevelReport({ levelCode: "L2", hasRun: true, headline: "L2 ran earlier", runAt: "2026-12-20T10:00:00Z" }, { forceRecord: true });
    await rt.recordLevelReport({ levelCode: "L0", hasRun: true, headline: "L0 updated later", runAt: "2026-12-24T10:00:00Z" }, { forceRecord: true });
    const st = rt.getStore();
    st.runHistory.push({
      runId: "run_other_study",
      studyId: "other-study-id",
      studyName: "Other Study",
      levelCode: "L0",
      headline: "Other study run",
      runAt: "2026-12-24T09:00:00Z",
      pinned: false,
    });

    const mockApi = {
      _lastCorpusItems: [],
      getResearchProfiles: () => [],
      getSavedPacks: () => [],
      getWorkspaceSnapshots: () => [],
      getSavedPalettes: () => [],
      getActiveStudyPackId: () => "",
      getCurrentBatchDefaults: () => ({}),
      resolveTaxonomy: () => ({ slots: ccCore.DEFAULT_SLOTS }),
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
      saveTextFileViaPicker: async (_win, fname, content) => { savedMdPayload = { fname, content }; return "/tmp/" + fname; },
    };

    const funnelNode = makeMockNode("g");
    funnelNode.setAttribute("data-chronicle-level", "L2");
    const mockFunnelSvg = makeMockNode("svg");
    mockFunnelSvg.appendChild(funnelNode);

    const mockWin = {
      arguments: [{ api: mockApi, TriageCore: triageCore, CommandCenterCore: ccCore, initialTab: "chronicle", initialFocusLevel: "L2", Zotero: mockZotero }],
      document: mockDoc,
      matchMedia: () => ({ matches: false }),
      setTimeout: (fn) => { fn(); return 1; },
      requestAnimationFrame: null,
    };

    vm.runInNewContext(CC_SRC, {
      window: mockWin,
      document: mockDoc,
      AporiaPipelineGuideCore: pgCore,
      AporiaPipelineGuideZotero: pgZotero,
      DOMParser: function () {
        this.parseFromString = () => ({ documentElement: mockFunnelSvg });
      },
      Set, Map, Array, Object, Number, String, Boolean, JSON, Date, Math, RegExp, Error, Promise,
      encodeURIComponent, decodeURIComponent, parseInt, parseFloat, isFinite,
    });

    const ctrl = mockWin.TaxonomyTriageCommandCenter;
    ctrl.init();
    await new Promise((r) => setTimeout(r, 20));

    // Verify focusLevel scrolled & pulsed L2 card
    const l2Card = root.querySelector('[data-chronicle-card="L2"]');
    assert.ok(l2Card && l2Card._scrolledIntoView, "W2-ZP-14: initialFocusLevel must scroll to target stage card");

    // Verify Funnel SVG node got tabindex="0" & role="button"
    assert.equal(funnelNode.getAttribute("tabindex"), "0");
    assert.equal(funnelNode.getAttribute("role"), "button");

    // Verify ↗ Open buttons on all 8 stage cards (uninstalled L1.5 disabled with install tooltip; installed L3.5 & L0 launch natively)
    const allBtns = root.querySelectorAll("button");
    const openBtns = allBtns.filter((b) => b.textContent === "↗ Open");
    assert.equal(openBtns.length, 8, "W2-ZP-07: all 8 Study Chronicle stage cards must render ↗ Open");
    const l15Card = root.querySelector('[data-chronicle-card="L1.5"]');
    const l15Open = l15Card.querySelectorAll("button").find((b) => b.textContent === "↗ Open");
    assert.equal(l15Open.disabled, true);
    assert.ok(/Qualitative Studio is not installed in Zotero/i.test(l15Open.getAttribute("title") || ""));
    const l35Card = root.querySelector('[data-chronicle-card="L3.5"]');
    const l35Open = l35Card.querySelectorAll("button").find((b) => b.textContent === "↗ Open");
    assert.equal(l35Open.disabled, false);
    l35Open.click();
    assert.equal(loomOpened, true);

    // Clicking L0 ↗ Open launches Library Sentinel via ResearcherSuiteRegistry
    const l0Card = root.querySelector('[data-chronicle-card="L0"]');
    const l0Open = l0Card.querySelectorAll("button").find((b) => b.textContent === "↗ Open");
    assert.equal(l0Open.disabled, false);
    l0Open.click();
    assert.equal(sentinelOpened, true);

    // Verify stale L2 renders 🔄 Re-Record L2
    assert.ok(l2Card.querySelectorAll("button").some((b) => b.textContent === "🔄 Re-Record L2"), "W2-ZP-07: orange stale stage must render 🔄 Re-Record L2");

    // Verify 💾 Save .md… button invokes saveTextFileViaPicker
    const saveOverallBtn = allBtns.find((b) => b.textContent === "💾 Save .md…");
    assert.ok(saveOverallBtn, "W2-ZP-14: Study Chronicle must render 💾 Save .md…");
    saveOverallBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(savedMdPayload && savedMdPayload.fname.endsWith(".md"));

    // Verify Cross-App Study Sync Ownership Pill (W2-ZP-21)
    const syncPill = root.querySelector('[data-chronicle-sync-pill="1"]');
    assert.ok(syncPill && /Linked to Zotero study/i.test(syncPill.textContent));

    // Verify "Current study only" checkbox in Run History (W2-ZP-14)
    assert.ok(root.querySelectorAll("span").some((s) => s.textContent === "Current study only"));

    // Verify Cockpit header uses Aporia Atelier branding (W2-FA-61)
    ctrl.selectTab("cockpit");
    assert.ok(root.querySelectorAll("th").some((th) => th.textContent === "Aporia Atelier Zotero Plugin"));
    assert.ok(!root.querySelectorAll("th").some((th) => th.textContent.includes("Researcher Suite")));

    ctrl.cleanup();
  });

  it("W2-ZP-08 + W2-FA-60: Light Mode CSS has zero unoverridden dark backgrounds and zero !important; MCP copy reports v1.2.0 and 33 tools", () => {
    for (const fn of ["batch.css", "source-picker.css", "objectives.css", "command-center.css"]) {
      const css = fs.readFileSync(path.join(REPO_ROOT, "addon", "content", fn), "utf8");
      assert.ok(!/!important/i.test(css), `${fn} must contain zero !important`);
    }
    for (const fn of ["batch.css", "source-picker.css", "objectives.css"]) {
      const css = fs.readFileSync(path.join(REPO_ROOT, "addon", "content", fn), "utf8");
      assert.ok(css.includes("@media (prefers-color-scheme: light)"), `${fn} must include light-mode overrides`);
    }
    assert.ok(TRIAGE_SRC.includes('version: "1.2.0"'));
    assert.ok(TRIAGE_SRC.includes("(33 tools)"));
    assert.ok(!TRIAGE_SRC.includes("(30 tools)"));
  });

  it("W2-FA-04 + W2-FA-72: sanitizeNoteHtmlAllowlist strips XSS in note export & bundleAndShareZoteroAssetsViaPicker skips missing/unreadable attachments", async () => {
    const { Zotero } = loadTriageRuntime({
      IOUtils: {
        exists: async (p) => p === "/tmp/good.pdf",
        read: async (p) => {
          if (p === "/tmp/good.pdf") return new Uint8Array([0x25, 0x50, 0x44, 0x46]);
          throw new Error("EACCES unreadable");
        },
        readUTF8: async () => "",
        writeUTF8: async () => {},
        makeDirectory: async () => {},
        remove: async () => {},
      },
    });
    const api = Zotero.TaxonomyTriage.api;
    const safeHtml = api.sanitizeNoteHtmlAllowlist('<p>Clean</p><script>steal()</script><svg/onload=alert(1)><a href="&#x6a;avascript:alert(2)">bad</a>');
    assert.ok(safeHtml.includes("<p>Clean</p>"));
    assert.ok(!/script|onload|<svg|javascript:/i.test(safeHtml));
    // Verify bundleAndShareZoteroAssetsViaPicker code guards IOUtils.exists + try/catch IOUtils.read + sanitizeNoteHtmlAllowlist
    assert.ok(TRIAGE_SRC.includes("await IOUtils.exists(filePath)"));
    assert.ok(TRIAGE_SRC.includes("sanitizeNoteHtmlAllowlist(rawHtml"));
  });

  it("B2-W1-QL-01 + B2-W1-ZM-09 + B2-W1-TT-05 + B2-W1-TT-09: Zotero IRB fail-closed .qdc shield, load-order menu consolidation, $0.00 offline engine & cancellable preset dialog", async () => {
    // 1. B2-W1-ZM-09: Companion subscribed BEFORE zotero-taxonomy-triage starts sees isMenuConsolidated() === true inside register callback
    const stubMap = new Map();
    const subs = new Set();
    const preLoadedReg = {
      registerPlugin(d) {
        stubMap.set(d.id, d);
        for (const fn of subs) fn("register", d);
        return d;
      },
      unregisterPlugin(id) {
        const prev = stubMap.get(id);
        stubMap.delete(id);
        for (const fn of subs) fn("unregister", prev || { id });
        return true;
      },
      listPlugins() { return [...stubMap.values()]; },
      subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    };
    let sawConsolidatedDuringRegister = false;
    preLoadedReg.subscribe((ev, detail) => {
      if (ev === "register" && detail && detail.id === "zotero-taxonomy-triage") {
        sawConsolidatedDuringRegister = Boolean(
          preLoadedReg.isMenuConsolidated && preLoadedReg.isMenuConsolidated()
        );
      }
    });

    let selectStep = 0;
    let irbJsonRaw = "{corrupt-json";
    const sampleQdc = '<?xml version="1.0" encoding="utf-8"?><CodeBook xmlns="urn:QDA-XML:codebook:1.0"><Codes><Code guid="g-1" name="Theme_Dr_Jordan_Lee" isCodable="true" color="#38BDF8"><Description>Quote from Jordan Lee in studio interview</Description></Code></Codes></CodeBook>';
    const { Zotero } = loadTriageRuntime({
      prefs: { "extensions.taxonomy-triage.consolidateMenus": true },
      Zotero: {
        ResearcherSuiteRegistry: preLoadedReg,
        getMainWindow: () => ({ browsingContext: {} }),
      },
      Services: {
        prompt: {
          alert: () => {},
          select: (_w, _title, _msg, _items, outObj) => {
            selectStep++;
            if (selectStep === 1) {
              outObj.value = 0;
              return true; // Pick pack 0 in step 1
            }
            return false; // Cancel in step 2 -> MUST NOT mutate workspace!
          },
        },
      },
      Components: {
        interfaces: { nsIFilePicker: {} },
        classes: {
          "@mozilla.org/filepicker;1": {
            createInstance: () => ({
              modeOpen: 0,
              filterAll: 1,
              returnOK: 0,
              file: { path: "/mock/vault/_QDA_Exports/Qualitative_Studio_Codebook.qdc" },
              init() {},
              appendFilter() {},
              appendFilters() {},
              open(cb) { cb(0); },
            }),
          },
        },
        utils: { isDeadWrapper: () => false },
      },
      IOUtils: {
        exists: async (p) => p === "/mock/vault/_IRB_Key_Local_Only/pseudonyms.json",
        readUTF8: async (p) => (p.endsWith(".qdc") ? sampleQdc : irbJsonRaw),
        read: async () => new Uint8Array(),
        writeUTF8: async () => {},
        makeDirectory: async () => {},
        remove: async () => {},
      },
    });

    await Zotero.TaxonomyTriage.hooks.onStartup();
    assert.equal(sawConsolidatedDuringRegister, true, "B2-W1-ZM-09: isMenuConsolidated must be live before registerPlugin fires subscribers");

    const api = Zotero.TaxonomyTriage.api;

    // 2. B2-W1-TT-09: Cancelling Step 2 of browseDisciplinePresetsDialog leaves profiles untouched (0 imported)
    const beforeProfiles = api.getResearchProfiles();
    assert.equal(beforeProfiles.length, 0);
    const cancelledPreset = api.browseDisciplinePresetsDialog({});
    assert.equal(cancelledPreset, null);
    assert.equal(api.getResearchProfiles().length, 0, "B2-W1-TT-09: Cancelled preset scope dialog must not mutate Research Objectives");

    // 3. B2-W1-TT-05: Switching to $0.00 Deterministic Offline requires zero API keys
    const switched = api.switchActiveProviderModel({ provider: "offline" });
    assert.equal(switched.provider, "offline");
    assert.equal(switched.isLocal, true);
    assert.equal(api.validateLlmConfig(), "");
    assert.match(api.getSuiteHealthStatus().providerSummary, /\$0\.00 Deterministic Offline/);

    // 4. B2-W1-QL-01: Corrupt _IRB_Key_Local_Only/pseudonyms.json fails closed; valid key scrubs realName & aliases
    await assert.rejects(
      () => api.pickQualitativeQdcForShareKit({}),
      /IRB Shield fail-closed/
    );
    irbJsonRaw = JSON.stringify({
      participants: [{ realName: "Dr_Jordan_Lee", aliases: ["Jordan Lee"], pseudonym: "Participant_04" }],
    });
    const scrubbedQdc = await api.pickQualitativeQdcForShareKit({});
    assert.ok(scrubbedQdc && scrubbedQdc.qdcXml.includes("Participant_04"));
    assert.ok(!/jordan[_ ]lee/i.test(scrubbedQdc.qdcXml), "B2-W1-QL-01: Raw participant name must be scrubbed from .qdc XML");
  });
});
