/* Taxonomy PDF Triage for Zotero 7+ — core runtime */
/* global Zotero, Services, Components, rootURI, addonID, addonVersion, TriageCore */
"use strict";

(function () {
  const PREF = "extensions.taxonomy-triage.";
  const TNT_PREF = "extensions.taxonomy-notetaker.";
  const MENU_CLASS = "tpt-injected-menu";
  const TOOLS_ITEM_ID = "tpt-tools-settings-item";
  const SEP_ID = "tpt-sep";
  const ANALYZE_ID = "tpt-analyze";
  const CLEAR_ID = "tpt-clear";

  let alive = false;
  let prefPaneID = null;
  let readerMenuHandler = null;
  let readerAnnMenuHandler = null;
  let readerToolbarHandler = null;
  const itemMenuListeners = [];

  function log(msg) {
    Zotero.debug(`[Taxonomy PDF Triage] ${msg}`);
  }

  function logError(e) {
    Zotero.logError(e);
  }

  function isDead(win) {
    try {
      return !win || win.closed || Components.utils.isDeadWrapper(win);
    } catch (_) {
      return true;
    }
  }

  function getPref(key, fallback) {
    try {
      const v = Zotero.Prefs.get(PREF + key, true);
      return v === undefined ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function setPref(key, val) {
    Zotero.Prefs.set(PREF + key, val, true);
  }

  function getEnabledSlotList() {
    const raw = String(getPref("slots.enabled", "1,2,3,4,5,6,7,8,9") || "");
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[1-9]$/.test(s));
  }

  function hasCustomTntPrefs() {
    for (let i = 1; i <= 9; i++) {
      for (const f of ["hex", "name", "label"]) {
        try {
          if (Services.prefs.prefHasUserValue(`${TNT_PREF}color.${i}.${f}`)) return true;
        } catch (_) {
          /* ignore */
        }
      }
    }
    return false;
  }

  function readSlotListFromPrefix(prefix) {
    const out = [];
    for (let i = 1; i <= 9; i++) {
      const num = String(i);
      const def = TriageCore.DEFAULT_SLOTS[i - 1];
      const hex = String(Zotero.Prefs.get(`${prefix}color.${num}.hex`, true) ?? def.hex);
      const name = String(Zotero.Prefs.get(`${prefix}color.${num}.name`, true) ?? "");
      const label = String(Zotero.Prefs.get(`${prefix}color.${num}.label`, true) ?? "");
      out.push({ num, hex, name, label });
    }
    return out;
  }

  function resolveTaxonomy() {
    const mode = String(getPref("palette.source", "auto") || "auto");
    let external = null;
    if (mode === "auto" && (Zotero.TaxonomyNotetaker || hasCustomTntPrefs())) {
      external = readSlotListFromPrefix(TNT_PREF);
    }
    const own = readSlotListFromPrefix(PREF);
    const enabled = getEnabledSlotList();
    return TriageCore.resolveTaxonomy({ external, own, enabled });
  }

  function exportPaletteJSON() {
    const tax = resolveTaxonomy();
    return TriageCore.buildPaletteJSON(tax.slots);
  }

  function importPaletteJSON(obj) {
    const parsed = TriageCore.parsePaletteJSON(obj);
    for (let i = 1; i <= 9; i++) {
      const num = String(i);
      const def = TriageCore.DEFAULT_SLOTS[i - 1];
      const inc = parsed[num];
      if (inc) {
        setPref(`color.${num}.hex`, inc.hex);
        setPref(`color.${num}.name`, inc.name || def.name);
        setPref(`color.${num}.label`, inc.label);
      }
    }
    setPref("palette.source", "own");
    return exportPaletteJSON();
  }

  function getLlmConfig() {
    const provider = String(getPref("provider", "gemini") || "gemini");
    if (provider === "openai") {
      return {
        provider: "openai",
        baseURL: String(getPref("openai.baseURL", "http://localhost:11434/v1") || "http://localhost:11434/v1").trim(),
        apiKey: String(getPref("openai.apiKey", "") || "").trim(),
        model: String(getPref("openai.model", "llama3.1") || "llama3.1").trim(),
        jsonMode: !!getPref("openai.jsonMode", true),
      };
    }
    return {
      provider: "gemini",
      apiKey: String(getPref("gemini.apiKey", "") || "").trim(),
      model: String(getPref("gemini.model", "gemini-3.5-flash-lite") || "gemini-3.5-flash-lite").trim(),
    };
  }

  async function httpZotero({ url, method = "GET", headers = {}, body = undefined, responseType = "text" }) {
    const xhr = await Zotero.HTTP.request(method, url, {
      headers,
      body,
      responseType: responseType === "arraybuffer" ? "arraybuffer" : "text",
      successCodes: false,
      timeout: 180000,
    });
    const text = responseType === "arraybuffer" ? "" : String(xhr.responseText || "");
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch (_) {
        json = null;
      }
    }
    return {
      status: xhr.status,
      text,
      json,
      arrayBuffer: responseType === "arraybuffer" ? xhr.response : null,
      headers: {
        get: (name) => (typeof xhr.getResponseHeader === "function" ? xhr.getResponseHeader(name) : ""),
      },
    };
  }

  async function testConnection() {
    const cfg = getLlmConfig();
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      throw new Error("Enter your Gemini API key first.");
    }
    const prompt = {
      system: "Return valid JSON only.",
      user: "Return {\"ok\":true}.",
      schema: {
        type: "OBJECT",
        properties: { ok: { type: "BOOLEAN" } },
        required: ["ok"],
      },
    };
    await TriageCore.callLLM(cfg, prompt, httpZotero);
  }

  // ── Target PDF Resolution ─────────────────────────────────────────────────

  function getSelectedItemsFallback() {
    return Zotero.getMainWindow()?.ZoteroPane?.getSelectedItems?.() || [];
  }

  function findPdfAttachmentSync(items) {
    const list = Array.isArray(items) && items.length ? items : getSelectedItemsFallback();
    if (!list.length) return null;
    const item = list[0];
    if (!item) return null;
    if (item.isPDFAttachment?.()) return item;
    if (item.isRegularItem?.()) {
      const attIDs = item.getAttachments?.() || [];
      for (const id of attIDs) {
        const att = Zotero.Items.get(id);
        if (att && att.isPDFAttachment?.()) return att;
      }
    }
    return null;
  }

  async function getTargetPDF(items) {
    const list = Array.isArray(items) && items.length ? items : getSelectedItemsFallback();
    if (!list.length) return null;
    const item = list[0];
    if (!item) return null;
    if (item.isPDFAttachment?.()) return item;
    if (item.isRegularItem?.()) {
      const best = await item.getBestAttachment?.();
      if (best && best.isPDFAttachment?.()) return best;
      return findPdfAttachmentSync([item]);
    }
    return null;
  }

  // ── PDF Extraction via Zotero Reader PDF.js ───────────────────────────────

  async function waitUntil(fn, ms = 20000, step = 100) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      try {
        const val = await fn();
        if (val) return val;
      } catch (_) {
        /* retry */
      }
      await Zotero.Promise.delay(step);
    }
    return null;
  }

  function clonePageDataChars(pd) {
    const chars = pd && pd.chars ? pd.chars : [];
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (!ch) continue;
      const r = ch.rect;
      out.push({
        c: ch.c,
        u: ch.u,
        rect: r ? [Number(r[0]) || 0, Number(r[1]) || 0, Number(r[2]) || 0, Number(r[3]) || 0] : [0, 0, 0, 0],
        offset: typeof ch.offset === "number" ? ch.offset : i,
        spaceAfter: !!ch.spaceAfter,
        wordBreakAfter: !!ch.wordBreakAfter,
        lineBreakAfter: !!ch.lineBreakAfter,
        paragraphBreakAfter: !!ch.paragraphBreakAfter,
        ignorable: !!ch.ignorable,
      });
    }
    return { chars: out };
  }

  function cloneTextContent(tc) {
    const raw = tc && tc.items ? tc.items : [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const it = raw[i];
      if (!it) continue;
      const tr = it.transform;
      out.push({
        str: String(it.str || ""),
        transform: tr ? [Number(tr[0]) || 0, Number(tr[1]) || 0, Number(tr[2]) || 0, Number(tr[3]) || 0, Number(tr[4]) || 0, Number(tr[5]) || 0] : [1, 0, 0, 1, 0, 0],
        width: Number(it.width) || 0,
        height: Number(it.height) || 0,
        hasEOL: !!it.hasEOL,
      });
    }
    return { items: out };
  }

  async function extractInContent(contentWin, useEngine) {
    // Runs a static, zero-user-input extraction script inside the reader's own
    // content compartment so PDF.js worker postMessage and prototype methods work
    // without Xray cloning errors; only a JSON string crosses back to chrome.
    const sb = Components.utils.Sandbox(contentWin, {
      sandboxPrototype: contentWin,
      wantXrays: false,
      sandboxName: "tpt-extract",
    });
    try {
      const src = `(async function (engine) {
        const doc = PDFViewerApplication.pdfDocument;
        let labels = null;
        try { labels = await doc.getPageLabels(); } catch (e) {}
        const out = {
          labels: labels ? Array.from(labels, (l) => (l == null ? "" : String(l))) : null,
          pages: []
        };
        for (let i = 0; i < doc.numPages; i++) {
          const page = await doc.getPage(i + 1);
          const rec = {
            view: Array.from(page.view || [0, 0, 612, 792], Number),
            chars: null,
            items: null
          };
          if (engine !== "textContent" && typeof doc.getPageData === "function") {
            try {
              const pd = await doc.getPageData({ pageIndex: i });
              rec.chars = (pd.chars || []).map((c, k) => ({
                c: c.c,
                u: c.u,
                rect: Array.from(c.rect || [0, 0, 0, 0], Number),
                offset: typeof c.offset === "number" ? c.offset : k,
                spaceAfter: !!c.spaceAfter,
                wordBreakAfter: !!c.wordBreakAfter,
                lineBreakAfter: !!c.lineBreakAfter,
                paragraphBreakAfter: !!c.paragraphBreakAfter,
                ignorable: !!c.ignorable
              }));
            } catch (e) {
              rec.chars = null;
              rec.pdError = String((e && e.message) || e);
            }
          }
          if (!rec.chars || !rec.chars.length) {
            const tc = await page.getTextContent();
            rec.items = (tc.items || []).map((it) => ({
              str: String(it.str || ""),
              transform: Array.from(it.transform || [1, 0, 0, 1, 0, 0], Number),
              width: Number(it.width) || 0,
              height: Number(it.height) || 0,
              hasEOL: !!it.hasEOL
            }));
          }
          out.pages.push(rec);
        }
        return JSON.stringify(out);
      })`;
      const fn = Components.utils.evalInSandbox(src, sb);
      const jsonStr = await fn(useEngine);
      const parsed = JSON.parse(jsonStr);
      const labels = parsed.labels;
      return (parsed.pages || []).map((rec, i) => {
        const label = Array.isArray(labels) && labels[i] ? labels[i] : String(i + 1);
        const items = rec.chars && rec.chars.length
          ? TriageCore.itemsFromZoteroPageData({ chars: rec.chars })
          : TriageCore.itemsFromTextContent({ items: rec.items || [] });
        return { pageIndex: i, label, view: rec.view, items };
      });
    } finally {
      try {
        Components.utils.nukeSandbox(sb);
      } catch (_) {
        /* ignore */
      }
    }
  }

  async function extractPages(att, { engine = null } = {}) {
    if (!att || !att.isPDFAttachment?.()) {
      throw new Error("Target item is not a PDF attachment.");
    }
    const useEngine = engine || String(getPref("engine", "auto") || "auto");
    const mainWin = Zotero.getMainWindow();
    const prevTabID = mainWin?.Zotero_Tabs?.selectedID || null;
    let reader = (Zotero.Reader._readers || []).find((r) => r.itemID === att.id && !r._isTabClosed);
    let openedByUs = false;

    if (!reader) {
      openedByUs = true;
      const opened = await Zotero.Reader.open(att.id, null, { openInBackground: false });
      reader = opened || await waitUntil(
        () => (Zotero.Reader._readers || []).find((r) => r.itemID === att.id && !r._isTabClosed),
        20000,
        100
      );
    }
    if (!reader) {
      throw new Error("Could not open Zotero PDF reader for attachment.");
    }

    try {
      if (reader._iframe) {
        try {
          reader._iframe.docShellIsActive = true;
        } catch (_) {
          /* ignore */
        }
      }
      await waitUntil(() => reader._internalReader?._primaryView?.initializedPromise, 20000, 100);
      await reader._internalReader._primaryView.initializedPromise;

      const iframeWin = reader._internalReader?._primaryView?._iframeWindow;
      const pdfDoc = await waitUntil(() => {
        const pv = reader._internalReader?._primaryView;
        const win = pv?._iframeWindow;
        if (!win) return null;
        return win.wrappedJSObject?.PDFViewerApplication?.pdfDocument || win.PDFViewerApplication?.pdfDocument || null;
      }, 20000, 100);
      const contentWin = reader._internalReader?._primaryView?._iframeWindow || iframeWin;
      if (!pdfDoc) {
        const pv = reader._internalReader?._primaryView;
        throw new Error(
          `PDF.js document did not become ready (ir=${!!reader._internalReader}, pv=${!!pv}, win=${!!pv?._iframeWindow}).`
        );
      }

      if (contentWin) {
        try {
          return await extractInContent(contentWin, useEngine);
        } catch (sbErr) {
          log(`extractInContent failed, falling back to Xray path: ${sbErr.message || sbErr}`);
        }
      }

      let plainLabels = null;
      try {
        if (typeof pdfDoc.getPageLabels === "function") {
          const rawLabels = await pdfDoc.getPageLabels();
          if (rawLabels && rawLabels.length) {
            plainLabels = [];
            for (let i = 0; i < rawLabels.length; i++) {
              plainLabels.push(rawLabels[i] != null ? String(rawLabels[i]) : "");
            }
          }
        }
      } catch (_) {
        plainLabels = null;
      }

      const numPages = Number(pdfDoc.numPages) || 0;
      const pages = [];
      for (let i = 0; i < numPages; i++) {
        const page = await pdfDoc.getPage(i + 1);
        const rawView = page?.view;
        const view = rawView && rawView.length >= 4
          ? [Number(rawView[0]) || 0, Number(rawView[1]) || 0, Number(rawView[2]) || 0, Number(rawView[3]) || 0]
          : [0, 0, 612, 792];

        let items = null;
        if (useEngine !== "textContent" && typeof pdfDoc.getPageData === "function") {
          try {
            const pdArg = Components.utils.cloneInto({ pageIndex: i }, contentWin);
            const pd = await pdfDoc.getPageData(pdArg);
            const clonedPd = clonePageDataChars(pd);
            if (clonedPd.chars.length) {
              items = TriageCore.itemsFromZoteroPageData(clonedPd);
            }
          } catch (e) {
            log(`getPageData failed on page ${i + 1}, falling back to getTextContent: ${e.message || e}`);
            items = null;
          }
        }

        if (!items || !items.length) {
          const tcArg = Components.utils.cloneInto({}, contentWin);
          const tc = await page.getTextContent(tcArg);
          items = TriageCore.itemsFromTextContent(cloneTextContent(tc));
        }

        const label = Array.isArray(plainLabels) && plainLabels[i] ? plainLabels[i] : String(i + 1);
        pages.push({ pageIndex: i, label, view, items });
      }
      return pages;
    } finally {
      if (openedByUs && getPref("closeReaderAfter", true) && reader?.tabID) {
        try {
          mainWin?.Zotero_Tabs?.close?.(reader.tabID);
          if (prevTabID) mainWin?.Zotero_Tabs?.select?.(prevTabID);
        } catch (_) {
          /* ignore */
        }
      }
    }
  }

  // ── Analysis, Apply, Rollback & Preview ───────────────────────────────────

  async function analyze(att, { llmOverride = null, onProgress = null, engine = null, isCancelled = null } = {}) {
    const taxonomy = resolveTaxonomy();
    const pages = await extractPages(att, { engine });
    const cfg = getLlmConfig();
    const llm = llmOverride || ((prompt) => TriageCore.callLLM(cfg, prompt, httpZotero));
    return TriageCore.runTriage({
      pages,
      taxonomy,
      llm,
      opts: TriageCore.effectiveChunkOpts(cfg, {
        pagesPerChunk: Number(getPref("chunk.pages", 8)) || 8,
        overlapPages: Number(getPref("chunk.overlap", 1)) || 1,
        maxCharsPerChunk: Number(getPref("chunk.maxChars", 60000)) || 60000,
        maxPerPage: Number(getPref("maxPerPage", 2)) || 2,
      }),
      onProgress,
      isCancelled,
    });
  }

  function zoteroLibraryLinkPrefix(libraryID) {
    const lib = Zotero.Libraries.get(libraryID);
    if (lib && lib.libraryType === "group") {
      return `groups/${lib.groupID}`;
    }
    return "library";
  }

  async function apply(att, plan, { mode = "highlights+summary", slots = null } = {}) {
    const taxonomy = resolveTaxonomy();
    const slotMap = new Map(taxonomy.slots.map((s) => [String(s.num), s]));
    const includeSet = Array.isArray(slots) ? new Set(slots.map(String)) : null;
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const usePrefix = !!getPref("comment.prefix", true);

    const existingAnns = att.getAnnotations() || [];
    const existingSet = new Set();
    for (const ex of existingAnns) {
      try {
        const pos = JSON.parse(ex.annotationPosition || "{}");
        const txt = String(ex.annotationText || "").trim();
        if (txt) existingSet.add(`${pos.pageIndex ?? 0}::${txt}`);
      } catch (_) {
        /* ignore */
      }
    }

    const annKeyMap = new Map();
    let createdAnnotations = 0;
    let skippedExisting = 0;

    if (mode === "highlights+summary") {
      for (const h of plan.highlights || []) {
        if (includeSet && !includeSet.has(String(h.slot))) continue;
        const sig = `${h.pageIndex}::${String(h.text || "").trim()}`;
        if (existingSet.has(sig)) {
          skippedExisting++;
          continue;
        }
        const slot = slotMap.get(String(h.slot));
        if (!slot) continue;

        const ann = new Zotero.Item("annotation");
        ann.libraryID = att.libraryID;
        ann.parentID = att.id;
        ann.annotationType = "highlight";
        ann.annotationText = String(h.text || "");
        const reason = String(h.reason || "").trim();
        ann.annotationComment = reason ? (usePrefix ? `[AI] ${reason}` : reason) : (usePrefix ? "[AI]" : "");
        ann.annotationColor = TriageCore.validHex(slot.hex, "#FFD400").toLowerCase();
        ann.annotationPageLabel = String(h.pageLabel || "");
        ann.annotationSortIndex = String(h.sortIndex || "");
        ann.annotationPosition = JSON.stringify({
          pageIndex: Number(h.pageIndex) || 0,
          rects: Array.isArray(h.rects) ? h.rects : [],
        });
        if (tag) ann.addTag(tag);
        await ann.saveTx();
        annKeyMap.set(h.id, ann.key);
        createdAnnotations++;
      }
    }

    const parent = att.parentID ? await Zotero.Items.getAsync(att.parentID) : null;
    const title = String(
      (parent && parent.getField("title")) || att.getField("title") || "Document"
    );
    const zPrefix = zoteroLibraryLinkPrefix(att.libraryID);
    const cfg = getLlmConfig();

    const html = TriageCore.formatZoteroSummaryHTML(plan, taxonomy, {
      title,
      provider: cfg.provider,
      model: cfg.model,
      includeSlots: slots,
      linkFor: (h) => {
        const annKey = mode === "highlights+summary" ? annKeyMap.get(h.id) : null;
        return annKey
          ? `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${h.pageIndex + 1}&annotation=${annKey}`
          : `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${h.pageIndex + 1}`;
      },
    });

    let targetNote = null;
    if (parent && typeof parent.getNotes === "function") {
      for (const nId of parent.getNotes()) {
        const n = await Zotero.Items.getAsync(nId);
        if (n && String(n.getNote() || "").includes("<h1>📊 AI Taxonomy Summary — ")) {
          targetNote = n;
          break;
        }
      }
    }

    let noteUpdated = false;
    if (!targetNote) {
      targetNote = new Zotero.Item("note");
      targetNote.libraryID = att.libraryID;
      if (parent) targetNote.parentID = parent.id;
    } else {
      noteUpdated = true;
    }
    targetNote.setNote(html);
    await targetNote.saveTx();

    return {
      createdAnnotations,
      skippedExisting,
      noteID: targetNote.id,
      noteKey: targetNote.key,
      noteUpdated,
    };
  }

  async function clearAIHighlights(att) {
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const anns = att.getAnnotations() || [];
    let deleted = 0;
    let kept = 0;
    for (const ann of anns) {
      if (ann.hasTag(tag)) {
        await ann.eraseTx();
        deleted++;
      } else {
        kept++;
      }
    }
    return { deleted, kept };
  }

  function openPreview(plan, taxonomy, { modal = true } = {}) {
    const win = Zotero.getMainWindow();
    const io = { plan, taxonomy, result: null };
    const features = "chrome,dialog,centerscreen,resizable,width=680,height=620" + (modal ? ",modal" : "");
    const dlg = win.openDialog("chrome://taxonomy-triage/content/preview.xhtml", "tpt-preview", features, io);
    return modal ? io : { io, window: dlg };
  }

  function showProgressNote(title, lines) {
    try {
      const pw = new Zotero.ProgressWindow({ closeOnClick: true });
      pw.changeHeadline(title);
      for (const l of lines) pw.addDescription(l);
      pw.show();
      pw.startCloseTimer(5000);
      return pw;
    } catch (_) {
      return null;
    }
  }

  async function runInteractive(att) {
    const win = Zotero.getMainWindow();
    const cfg = getLlmConfig();
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      Services.prompt.alert(win, "Taxonomy PDF Triage", "Please configure your Gemini API key in Settings first.");
      if (prefPaneID && Zotero.Utilities?.Internal?.openPreferences) {
        Zotero.Utilities.Internal.openPreferences(prefPaneID);
      }
      return;
    }
    if (cfg.provider === "openai" && !cfg.baseURL) {
      Services.prompt.alert(win, "Taxonomy PDF Triage", "Please configure an OpenAI-compatible Base URL in Settings first.");
      return;
    }

    const pw = new Zotero.ProgressWindow({ closeOnClick: false });
    pw.changeHeadline("Taxonomy PDF Triage");
    const itemProg = new pw.ItemProgress(null, "Extracting PDF text layer…");
    pw.show();

    try {
      const taxonomy = resolveTaxonomy();
      const plan = await analyze(att, {
        onProgress: ({ chunkIndex, totalChunks }) => {
          itemProg.setText(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
          itemProg.setProgress(Math.round(((chunkIndex + 1) / Math.max(1, totalChunks)) * 90));
        },
      });
      itemProg.setProgress(100);
      pw.close();

      const io = openPreview(plan, taxonomy, { modal: true });
      if (!io.result || io.result.action === "cancel") return;

      const mode = io.result.action === "apply" ? "highlights+summary" : "summary";
      const res = await apply(att, plan, { mode, slots: io.result.slots });
      showProgressNote("Taxonomy PDF Triage Complete", [
        `Created ${res.createdAnnotations} highlight(s) (${res.skippedExisting} already present).`,
        `${res.noteUpdated ? "Updated" : "Created"} summary note 📊 AI Taxonomy Summary.`,
      ]);
    } catch (e) {
      try {
        pw.close();
      } catch (_) {
        /* ignore */
      }
      logError(e);
      Services.prompt.alert(win, "Taxonomy PDF Triage Error", e.message || String(e));
    }
  }

  async function runInteractiveClear(att) {
    const win = Zotero.getMainWindow();
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const count = (att.getAnnotations() || []).filter((a) => a.hasTag(tag)).length;
    if (!count) {
      showProgressNote("Taxonomy PDF Triage", [`No ${tag} highlights found on this PDF.`]);
      return;
    }
    const confirmed = Services.prompt.confirm(
      win,
      "Clear [AI] First-Pass Highlights",
      `Delete ${count} annotation(s) tagged ${tag} on this PDF? Manual highlights will remain untouched.`
    );
    if (!confirmed) return;
    const res = await clearAIHighlights(att);
    showProgressNote("Cleared [AI] Highlights", [
      `Deleted ${res.deleted} ${tag} highlight(s); ${res.kept} manual annotation(s) kept.`,
    ]);
  }

  // ── Menus & Settings Registration ─────────────────────────────────────────

  function addMainMenus(win) {
    if (isDead(win) || !win.document) return;
    const doc = win.document;

    // Tools menu
    const toolsPopup = doc.getElementById("menu_ToolsPopup");
    if (toolsPopup && !doc.getElementById(TOOLS_ITEM_ID)) {
      const mi = doc.createXULElement("menuitem");
      mi.id = TOOLS_ITEM_ID;
      mi.className = MENU_CLASS;
      mi.setAttribute("label", "Taxonomy PDF Triage Settings…");
      mi.addEventListener("command", () => {
        if (prefPaneID && Zotero.Utilities?.Internal?.openPreferences) {
          Zotero.Utilities.Internal.openPreferences(prefPaneID);
        }
      });
      toolsPopup.appendChild(mi);
    }

    // Item context menu
    const itemMenu = doc.getElementById("zotero-itemmenu");
    if (itemMenu && !itemMenu._tptBound) {
      itemMenu._tptBound = true;
      const handler = () => {
        try {
          if (!alive) return;
          let sep = doc.getElementById(SEP_ID);
          let miAnalyze = doc.getElementById(ANALYZE_ID);
          let miClear = doc.getElementById(CLEAR_ID);

          if (!sep) {
            sep = doc.createXULElement("menuseparator");
            sep.id = SEP_ID;
            sep.className = MENU_CLASS;
            itemMenu.appendChild(sep);
          }
          if (!miAnalyze) {
            miAnalyze = doc.createXULElement("menuitem");
            miAnalyze.id = ANALYZE_ID;
            miAnalyze.className = MENU_CLASS;
            miAnalyze.setAttribute("label", "🧠 Taxonomy PDF Triage: Analyze PDF…");
            miAnalyze.addEventListener("command", async () => {
              const att = await getTargetPDF();
              if (att) runInteractive(att).catch(logError);
            });
            itemMenu.appendChild(miAnalyze);
          }
          if (!miClear) {
            miClear = doc.createXULElement("menuitem");
            miClear.id = CLEAR_ID;
            miClear.className = MENU_CLASS;
            miClear.setAttribute("label", "🧹 Clear [AI] First-Pass Highlights on This PDF");
            miClear.addEventListener("command", async () => {
              const att = await getTargetPDF();
              if (att) runInteractiveClear(att).catch(logError);
            });
            itemMenu.appendChild(miClear);
          }

          const hasPdf = !!findPdfAttachmentSync();
          sep.hidden = !hasPdf;
          miAnalyze.hidden = !hasPdf;
          miClear.hidden = !hasPdf;
        } catch (e) {
          logError(e);
        }
      };
      itemMenu.addEventListener("popupshowing", handler);
      itemMenuListeners.push({ doc, popup: itemMenu, handler });
    }
  }

  function removeMainMenus(win) {
    if (isDead(win) || !win.document) return;
    const doc = win.document;
    doc.querySelectorAll(`.${MENU_CLASS}`).forEach((n) => n.remove());
    for (let i = itemMenuListeners.length - 1; i >= 0; i--) {
      const rec = itemMenuListeners[i];
      if (rec.doc !== doc) continue;
      itemMenuListeners.splice(i, 1);
      try {
        rec.popup.removeEventListener("popupshowing", rec.handler);
        delete rec.popup._tptBound;
      } catch (_) {
        /* ignore */
      }
    }
  }

  function registerReaderMenu() {
    if (!Zotero.Reader?.registerEventListener) return;
    if (!readerMenuHandler) {
      readerMenuHandler = (event) => {
        try {
          const { reader, append } = event;
          if (!reader?.itemID) return;
          append({
            label: "🧠 Taxonomy PDF Triage: Analyze PDF…",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) runInteractive(att).catch(logError);
            },
          });
          append({
            label: "🧹 Clear [AI] First-Pass Highlights on This PDF",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) runInteractiveClear(att).catch(logError);
            },
          });
        } catch (e) {
          logError(e);
        }
      };
      Zotero.Reader.registerEventListener("createViewContextMenu", readerMenuHandler, addonID);
    }

    if (!readerAnnMenuHandler) {
      readerAnnMenuHandler = (event) => {
        try {
          const { reader, append } = event;
          if (!reader?.itemID) return;
          append({
            label: "🧠 Taxonomy PDF Triage: Analyze PDF…",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) runInteractive(att).catch(logError);
            },
          });
          append({
            label: "🧹 Clear [AI] First-Pass Highlights on This PDF",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) runInteractiveClear(att).catch(logError);
            },
          });
        } catch (e) {
          logError(e);
        }
      };
      Zotero.Reader.registerEventListener("createAnnotationContextMenu", readerAnnMenuHandler, addonID);
    }

    if (!readerToolbarHandler) {
      readerToolbarHandler = (event) => {
        try {
          if (!getPref("toolbar.button", true)) return;
          const { reader, doc, append } = event;
          if (!reader?.itemID || !doc || typeof append !== "function") return;
          const btn = doc.createElement("button");
          btn.type = "button";
          btn.className = "toolbar-button tpt-reader-analyze-btn";
          btn.textContent = "🧠";
          btn.title = "Taxonomy PDF Triage: Analyze PDF…";
          btn.setAttribute("aria-label", btn.title);
          btn.addEventListener("click", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const att = await Zotero.Items.getAsync(reader.itemID);
            if (att) runInteractive(att).catch(logError);
          });
          append(btn);
        } catch (e) {
          logError(e);
        }
      };
      Zotero.Reader.registerEventListener("renderToolbar", readerToolbarHandler, addonID);
    }
  }

  async function registerPrefPane() {
    try {
      prefPaneID = await Zotero.PreferencePanes.register({
        pluginID: addonID,
        src: rootURI + "content/preferences.xhtml",
        scripts: [rootURI + "content/preferences.js"],
        label: "Taxonomy PDF Triage",
        image: rootURI + "content/icons/icon.svg",
      });
    } catch (e) {
      logError(e);
    }
  }

  Zotero.TaxonomyTriage = {
    version: addonVersion,
    api: {
      TriageCore,
      resolveTaxonomy,
      exportPaletteJSON,
      importPaletteJSON,
      testConnection,
      getTargetPDF,
      extractPages,
      analyze,
      apply,
      clearAIHighlights,
      openPreview,
      runInteractive,
    },
    hooks: {
      async onStartup() {
        alive = true;
        registerReaderMenu();
        await registerPrefPane();
        for (const win of Zotero.getMainWindows()) addMainMenus(win);
        log(`v${addonVersion} started`);
      },
      async onMainWindowLoad(win) {
        addMainMenus(win);
      },
      async onMainWindowUnload(win) {
        removeMainMenus(win);
      },
      async onShutdown() {
        alive = false;
        for (const win of Zotero.getMainWindows()) removeMainMenus(win);
        if (readerMenuHandler && Zotero.Reader?.unregisterEventListener) {
          try {
            Zotero.Reader.unregisterEventListener("createViewContextMenu", readerMenuHandler);
          } catch (_) {
            /* ignore */
          }
          readerMenuHandler = null;
        }
        if (readerAnnMenuHandler && Zotero.Reader?.unregisterEventListener) {
          try {
            Zotero.Reader.unregisterEventListener("createAnnotationContextMenu", readerAnnMenuHandler);
          } catch (_) {
            /* ignore */
          }
          readerAnnMenuHandler = null;
        }
        if (readerToolbarHandler && Zotero.Reader?.unregisterEventListener) {
          try {
            Zotero.Reader.unregisterEventListener("renderToolbar", readerToolbarHandler);
          } catch (_) {
            /* ignore */
          }
          readerToolbarHandler = null;
        }
        if (prefPaneID && Zotero.PreferencePanes?.unregister) {
          try {
            Zotero.PreferencePanes.unregister(prefPaneID);
          } catch (_) {
            /* ignore */
          }
          prefPaneID = null;
        }
      },
    },
  };
})();
