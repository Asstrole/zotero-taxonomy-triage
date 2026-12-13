/* Taxonomy PDF Triage for Zotero 7+ — core runtime */
/* global Zotero, Services, Components, IOUtils, PathUtils, rootURI, addonID, addonVersion, TriageCore, VisualBookCore */
"use strict";

(function () {
  const PREF = "extensions.taxonomy-triage.";
  const TNT_PREF = "extensions.taxonomy-notetaker.";
  const MENU_CLASS = "tpt-injected-menu";
  const TOOLS_ITEM_ID = "tpt-tools-settings-item";
  const SEP_ID = "tpt-sep";
  const ANALYZE_ID = "tpt-analyze";
  const OFFLINE_VB_ID = "tpt-offline-vb";
  const OBSIDIAN_OPEN_ID = "tpt-obsidian-open";
  const OBSIDIAN_GEN_ID = "tpt-obsidian-gen";
  const CLEAR_ID = "tpt-clear";
  const SVG_BOARD_TAG = "#ai-visual-board";
  const PDF_BOOK_TAG = "#ai-visual-board-pdf";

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

  function getResearchProfiles() {
    try {
      const raw = String(getPref("objectives.json", "[]") || "[]");
      const parsed = JSON.parse(raw);
      return TriageCore.normalizeResearchProfiles(parsed);
    } catch (_) {
      return [];
    }
  }

  function setResearchProfiles(profiles, activeId = undefined) {
    const norm = TriageCore.normalizeResearchProfiles(profiles);
    setPref("objectives.json", JSON.stringify(norm));
    if (activeId !== undefined) {
      const target = String(activeId || "").trim();
      setPref("objectives.activeId", norm.some((p) => p.id === target) ? target : "");
    } else {
      const cur = String(getPref("objectives.activeId", "") || "").trim();
      if (cur && !norm.some((p) => p.id === cur)) {
        setPref("objectives.activeId", norm[0] ? norm[0].id : "");
      }
    }
    return norm;
  }

  function getResearchProfileById(profileId) {
    const id = String(profileId || "").trim();
    if (!id) return null;
    const found = getResearchProfiles().find((p) => p.id === id);
    if (!found) return null;
    if (!found.objective && !found.contextBrief && !found.lensEntries.length && !found.sources.length) {
      return null;
    }
    return found;
  }

  function getActiveResearchProfiles(selectedIds = null) {
    const list = getResearchProfiles();
    const idSet = Array.isArray(selectedIds) ? new Set(selectedIds.map(String)) : null;
    return list.filter((p) => {
      const active = idSet ? idSet.has(p.id) : p.enabled !== false;
      return active && (p.objective || p.contextBrief || p.lensEntries.length || p.sources.length);
    });
  }

  function stripHtmlToPlain(html) {
    return String(html || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|div|li|h[1-6]|blockquote)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function formatZoteroItemShortLabel(item) {
    if (!item) return "";
    if (item.isNote?.()) {
      const plain = stripHtmlToPlain(item.getNote?.() || "").replace(/\s+/g, " ");
      return `Note: ${plain.slice(0, 72) || item.key}`;
    }
    const title = String(item.getField?.("title") || item.key || "Item").trim();
    let auth = "";
    try {
      const c = item.getCreators?.() || [];
      if (c.length) {
        auth = String(c[0].lastName || c[0].name || "").trim();
        if (c.length === 2) auth += ` & ${c[1].lastName || c[1].name || ""}`;
        else if (c.length > 2) auth += " et al.";
      }
    } catch (_) {}
    let yr = "";
    try {
      const ym = /\b(19|20)\d{2}\b/.exec(String(item.getField?.("date") || ""));
      if (ym) yr = ym[0];
    } catch (_) {}
    const prefix = auth ? `${auth}${yr ? " (" + yr + ")" : ""} — ` : "";
    return `${prefix}${title}`.slice(0, 110);
  }

  async function extractZoteroItemContext(itemOrKey, { maxChars = 4000 } = {}) {
    let item = itemOrKey;
    if (typeof itemOrKey === "string") {
      const key = itemOrKey.trim().toUpperCase();
      if (!key) return null;
      item = await Zotero.Items.getByLibraryAndKeyAsync(Zotero.Libraries.userLibraryID, key);
    }
    if (!item) return null;
    if (item.isAttachment?.() && item.parentID) {
      const parent = await Zotero.Items.getAsync(item.parentID);
      if (parent) item = parent;
    }

    const parts = [];
    const label = formatZoteroItemShortLabel(item);
    const kind = item.isNote?.() ? "zotero-note" : "zotero-item";

    if (item.isNote?.()) {
      const txt = stripHtmlToPlain(item.getNote?.() || "");
      if (txt) parts.push(txt);
    } else if (item.isRegularItem?.()) {
      const title = String(item.getField?.("title") || "").trim();
      const abs = String(item.getField?.("abstractNote") || "").trim();
      if (title) parts.push(`Title: ${title}`);
      if (abs) parts.push(`Abstract: ${abs}`);

      try {
        const noteIDs = item.getNotes?.() || [];
        for (const nid of noteIDs.slice(0, 6)) {
          const n = await Zotero.Items.getAsync(nid);
          if (!n) continue;
          const plain = stripHtmlToPlain(n.getNote?.() || "");
          if (plain && !plain.startsWith("📊 AI Taxonomy Summary")) {
            parts.push(`Child Note: ${plain.slice(0, 1400)}`);
          }
        }
      } catch (_) {}

      try {
        const attIDs = item.getAttachments?.() || [];
        const hlBits = [];
        for (const aid of attIDs) {
          const a = await Zotero.Items.getAsync(aid);
          if (!a || !a.isPDFAttachment?.()) continue;
          const anns = a.getAnnotations?.() || [];
          for (const ann of anns.slice(0, 20)) {
            const t = String(ann.annotationText || "").replace(/\s+/g, " ").trim();
            const c = String(ann.annotationComment || "").replace(/\s+/g, " ").trim();
            if (t) hlBits.push(c ? `"${t}" (${c})` : `"${t}"`);
            else if (c) hlBits.push(c);
          }
          if (hlBits.length >= 20) break;
        }
        if (hlBits.length) {
          parts.push(`Key PDF Highlights:\n${hlBits.slice(0, 15).join("\n")}`);
        }
      } catch (_) {}
    }

    return {
      kind,
      key: String(item.key || ""),
      path: "",
      title: label || String(item.key || "Zotero Item"),
      excerpt: parts.join("\n\n").slice(0, maxChars),
    };
  }

  async function searchLibrarySources(query = "", { limit = 30 } = {}) {
    const q = String(query || "").trim();
    const results = [];
    const seenKeys = new Set();

    // Always surface currently selected library item(s) first when browsing or blank query
    if (!q) {
      for (const sel of getSelectedItemsFallback()) {
        if (!sel || sel.isAnnotation?.()) continue;
        let target = sel;
        if (sel.isAttachment?.() && sel.parentID) {
          const p = await Zotero.Items.getAsync(sel.parentID);
          if (p) target = p;
        }
        if (!target || (!target.isRegularItem?.() && !target.isNote?.()) || seenKeys.has(target.key)) continue;
        seenKeys.add(target.key);
        results.push({
          key: target.key,
          kind: target.isNote?.() ? "zotero-note" : "zotero-item",
          label: `★ [Selected] ${formatZoteroItemShortLabel(target)}`,
          title: formatZoteroItemShortLabel(target),
        });
      }
    }

    try {
      const s = new Zotero.Search();
      s.libraryID = Zotero.Libraries.userLibraryID;
      s.addCondition("itemType", "isNot", "attachment");
      s.addCondition("itemType", "isNot", "annotation");
      if (q) {
        s.addCondition("quicksearch-everything", "contains", q);
      }
      const ids = await s.search();
      const items = await Zotero.Items.getAsync(ids.slice(0, Math.max(limit * 2, 60)));
      items.sort((a, b) => String(b.dateModified || "").localeCompare(String(a.dateModified || "")));
      for (const it of items) {
        if (!it || seenKeys.has(it.key)) continue;
        if (!it.isRegularItem?.() && !it.isNote?.()) continue;
        if (it.isNote?.() && String(it.getNote?.() || "").includes("<h1>📊 AI Taxonomy Summary")) continue;
        seenKeys.add(it.key);
        const lbl = formatZoteroItemShortLabel(it);
        results.push({
          key: it.key,
          kind: it.isNote?.() ? "zotero-note" : "zotero-item",
          label: `${it.isNote?.() ? "📝" : "📚"} ${lbl}`,
          title: lbl,
        });
        if (results.length >= limit) break;
      }
    } catch (e) {
      logError(e);
    }
    return results;
  }

  async function autoFindLibrarySourcesForProfile(profile, { maxAttach = 3 } = {}) {
    const raw = [
      profile?.name || "",
      profile?.objective || "",
      ...(Array.isArray(profile?.lenses) ? profile.lenses : []),
    ].join(" ");
    const stop = new Set([
      "about", "across", "their", "these", "those", "framework", "research", "project",
      "objective", "study", "paper", "article", "using", "through", "within", "between",
      "evaluate", "examine", "explore", "working", "construct", "lenses", "theory",
    ]);
    const tokens = [...new Set((raw.match(/[A-Za-z0-9]{4,}/g) || []).map((t) => t.toLowerCase()))]
      .filter((t) => !stop.has(t));
    // Also detect explicit Author (Year) phrases like "Newman's (2019)" or "Ostrom (1990)"
    const citeQueries = [];
    const citeRe = /\b([A-Z][a-zA-Z-]{2,})(?:'s|’s)?\s*\(?((?:19|20)\d{2})\)?/g;
    let cm;
    while ((cm = citeRe.exec(raw)) !== null) {
      citeQueries.push(`${cm[1]} ${cm[2]}`);
    }
    const queries = [...citeQueries, ...tokens.slice(0, 4)];
    const existingKeys = new Set((profile?.sources || []).map((s) => s.key).filter(Boolean));
    const candidates = new Map();

    for (const q of queries.slice(0, 5)) {
      const found = await searchLibrarySources(q, { limit: 6 });
      for (const hit of found) {
        if (!hit.key || existingKeys.has(hit.key)) continue;
        const prev = candidates.get(hit.key);
        if (prev) prev.score++;
        else candidates.set(hit.key, { hit, score: citeQueries.includes(q) ? 3 : 1 });
      }
    }

    const ranked = [...candidates.values()].sort((a, b) => b.score - a.score).slice(0, maxAttach);
    const attached = [];
    for (const entry of ranked) {
      const ctx = await extractZoteroItemContext(entry.hit.key);
      if (ctx) attached.push(ctx);
    }
    return attached;
  }

  async function distillProfileFrameworkBrief(profileIdOrObj) {
    const cfg = getLlmConfig();
    if (cfg.provider === "gemini" && !cfg.apiKey) throw new Error("Enter your Gemini API key first.");
    if (cfg.provider === "anthropic" && !cfg.apiKey) throw new Error("Enter your Anthropic API key first.");
    if (cfg.provider === "openai" && !cfg.baseURL) throw new Error("Enter an OpenAI-compatible Base URL first.");

    const profiles = getResearchProfiles();
    const targetId = typeof profileIdOrObj === "string" ? profileIdOrObj : profileIdOrObj?.id;
    const idx = profiles.findIndex((p) => p.id === targetId);
    const prof = idx >= 0 ? profiles[idx] : TriageCore.normalizeResearchProfiles([profileIdOrObj])[0];
    if (!prof) throw new Error("Research objective profile not found.");

    const sourceBlocks = [];
    for (const src of prof.sources || []) {
      let text = src.excerpt || "";
      if (src.key) {
        const fresh = await extractZoteroItemContext(src.key, { maxChars: 7500 });
        if (fresh && fresh.excerpt) {
          text = fresh.excerpt;
          src.excerpt = fresh.excerpt.slice(0, 3800);
          src.title = fresh.title || src.title;
        }
      }
      sourceBlocks.push({ title: src.title || src.key, text });
    }

    const prompt = TriageCore.buildFrameworkPrimerPrompt(prof, sourceBlocks);
    const raw = await TriageCore.callLLM(cfg, prompt, httpZotero);
    const res = TriageCore.parseFrameworkPrimerResponse(raw);
    if (res.contextBrief) prof.contextBrief = res.contextBrief;
    if ((!prof.lensEntries || !prof.lensEntries.length) && res.suggestedLenses.length) {
      prof.lensEntries = res.suggestedLenses;
      prof.lenses = res.suggestedLenses.map((l) => l.name);
    }
    if (idx >= 0) {
      profiles[idx] = prof;
      setResearchProfiles(profiles);
    }
    return { profile: prof, result: res };
  }

  function showObjectivesGuide(parentWin = null) {
    const win = parentWin || Zotero.getMainWindow();
    const g = TriageCore.RESEARCH_OBJECTIVES_GUIDE;
    const body = (g.sections || []).map((s) => `${s.heading}\n${s.body}`).join("\n\n");
    Services.prompt.alert(win, g.title, body);
  }

  function exportObjectivesJSON() {
    return TriageCore.buildObjectivesJSON(getResearchProfiles());
  }

  function importObjectivesJSON(obj) {
    const parsed = TriageCore.parseObjectivesJSON(obj);
    const cur = String(getPref("objectives.activeId", "") || "").trim();
    const nextActive = parsed.some((p) => p.id === cur) ? cur : (parsed[0] ? parsed[0].id : "");
    return setResearchProfiles(parsed, nextActive);
  }

  function exportPaletteJSON() {
    const tax = resolveTaxonomy();
    return TriageCore.buildPaletteJSON(tax.slots, { researchProfiles: getResearchProfiles() });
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
    if (obj && Array.isArray(obj.objectives) && obj.objectives.length) {
      importObjectivesJSON(obj);
    }
    return exportPaletteJSON();
  }

  function getObsidianVaultName() {
    const own = String(getPref("obsidian.vault", "") || "").trim();
    if (own) return own;
    try {
      const tnt = String(Zotero.Prefs.get(`${TNT_PREF}obsidian.vault`, true) || "").trim();
      if (tnt) return tnt;
    } catch (_) {}
    return "";
  }

  function launchExternalUri(uri) {
    const s = String(uri || "").trim();
    if (!s) return;
    if (/^obsidian:/i.test(s)) {
      try {
        const alwaysOpen = !!Zotero.Prefs.get(`${TNT_PREF}obsidian.alwaysOpen`, true);
        if (alwaysOpen) {
          const uriObj = Services.io.newURI(s);
          const eps = Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
            .getService(Components.interfaces.nsIExternalProtocolService);
          const handler = eps.getProtocolHandlerInfo("obsidian");
          if (handler) {
            handler.launchWithURI(uriObj, null);
            return;
          }
        }
      } catch (_) {
        /* fallback to Zotero.launchURL */
      }
    }
    Zotero.launchURL(s);
  }

  function findObsidianVisualBookLinkSync(parentItem) {
    if (!parentItem || typeof parentItem.getAttachments !== "function") return null;
    try {
      const attIDs = parentItem.getAttachments() || [];
      for (const id of attIDs) {
        const a = Zotero.Items.get(id);
        if (!a || !a.isAttachment?.()) continue;
        if (a.attachmentLinkMode !== Zotero.Attachments.LINK_MODE_LINKED_URL) continue;
        const url = String(a.getField("url") || "").trim();
        const hasTag = a.hasTag("🎨 Visual Book");
        if (hasTag || (/^obsidian:\/\/open\?/i.test(url) && /\.excalidraw(?:\.md)?(?:&|$|%2E)/i.test(decodeURIComponent(url || "")))) {
          if (url) {
            return { id: a.id, key: a.key, url, title: String(a.getField("title") || "🎨 Visual Book") };
          }
        }
      }
    } catch (_) {}
    return null;
  }

  function buildObsidianVisualBookUri(item, { mode = "ai" } = {}) {
    const vault = getObsidianVaultName();
    if (!vault || !item) return "";
    let targetItem = item;
    if (item.isAttachment?.() && item.parentID) {
      const p = Zotero.Items.get(item.parentID);
      if (p) targetItem = p;
    }
    const lib = Zotero.Libraries.get(targetItem.libraryID);
    const libID = lib && lib.libraryType === "group" ? String(lib.groupID || "") : "";
    const parts = [
      `vault=${encodeURIComponent(vault)}`,
      "action=visual-book",
      `libraryID=${encodeURIComponent(libID)}`,
      `key=${encodeURIComponent(String(targetItem.key || ""))}`,
    ];
    if (mode === "offline") parts.push("mode=offline");
    return `obsidian://taxonomy-triage?${parts.join("&")}`;
  }

  function getLlmConfig() {
    const provider = String(getPref("provider", "gemini") || "gemini");
    if (provider === "openai") {
      return {
        provider: "openai",
        baseURL: String(getPref("openai.baseURL", "http://localhost:11434/v1") || "http://localhost:11434/v1").trim(),
        apiKey: String(getPref("openai.apiKey", "") || "").trim(),
        model: String(getPref("openai.model", "qwen2.5:7b") || "qwen2.5:7b").trim(),
        jsonMode: !!getPref("openai.jsonMode", true),
      };
    }
    if (provider === "anthropic") {
      return {
        provider: "anthropic",
        apiKey: String(getPref("anthropic.apiKey", "") || "").trim(),
        model: String(getPref("anthropic.model", TriageCore.DEFAULT_ANTHROPIC_MODEL) || TriageCore.DEFAULT_ANTHROPIC_MODEL).trim(),
      };
    }
    return {
      provider: "gemini",
      apiKey: String(getPref("gemini.apiKey", "") || "").trim(),
      model: String(getPref("gemini.model", TriageCore.DEFAULT_GEMINI_MODEL) || TriageCore.DEFAULT_GEMINI_MODEL).trim(),
    };
  }

  async function listProviderModels() {
    const cfg = getLlmConfig();
    return TriageCore.listProviderModels(cfg, httpZotero);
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
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      throw new Error("Enter your Anthropic API key first.");
    }
    if (cfg.provider === "openai" && !cfg.baseURL) {
      throw new Error("Enter an OpenAI-compatible Base URL first.");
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

  async function analyze(att, { llmOverride = null, onProgress = null, engine = null, isCancelled = null, activeProfiles = null } = {}) {
    const taxonomy = resolveTaxonomy();
    const pages = await extractPages(att, { engine });
    const cfg = getLlmConfig();
    const llm = llmOverride || ((prompt) => TriageCore.callLLM(cfg, prompt, httpZotero));
    const effProfiles = Array.isArray(activeProfiles) ? activeProfiles : getActiveResearchProfiles();
    return TriageCore.runTriage({
      pages,
      taxonomy,
      llm,
      opts: Object.assign(
        TriageCore.effectiveChunkOpts(cfg, {
          pagesPerChunk: Number(getPref("chunk.pages", 4)) || 4,
          overlapPages: Number(getPref("chunk.overlap", 1)) || 1,
          maxCharsPerChunk: Number(getPref("chunk.maxChars", 24000)) || 24000,
          maxPerPage: Number(getPref("maxPerPage", 3)) || 3,
          skipReferences: getPref("chunk.skipReferences", true) !== false,
        }),
        { activeProfiles: effProfiles }
      ),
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

  function extractItemMetadata(parent, att) {
    const title = String(
      (parent && parent.getField("title")) || (att && att.getField("title")) || "Document"
    ).trim();
    let author = "";
    let year = "";
    let journal = "";
    if (parent && parent.isRegularItem?.()) {
      try {
        const creators = parent.getCreators?.() || [];
        if (creators.length) {
          const c0 = creators[0];
          author = String(c0.lastName || c0.name || "").trim();
          if (creators.length === 2) {
            const c1 = creators[1];
            const a1 = String(c1.lastName || c1.name || "").trim();
            if (a1) author = `${author} & ${a1}`;
          } else if (creators.length > 2) {
            author = `${author} et al.`;
          }
        }
      } catch (_) {}
      try {
        const ym = /\b(19|20)\d{2}\b/.exec(String(parent.getField("date") || ""));
        if (ym) year = ym[0];
      } catch (_) {}
      try {
        journal = String(parent.getField("publicationTitle") || parent.getField("bookTitle") || "").trim();
      } catch (_) {}
    }
    const subParts = [];
    if (author) subParts.push(year ? `${author} (${year})` : author);
    else if (year) subParts.push(year);
    if (journal) subParts.push(journal);
    const citationParts = [];
    if (author) citationParts.push(author);
    if (year) citationParts.push(`(${year}).`);
    citationParts.push(title + ".");
    if (journal) citationParts.push(journal + ".");
    return {
      title,
      subtitle: subParts.join(" · "),
      citation: citationParts.join(" "),
      author,
      year,
    };
  }

  async function runOptionalSynthesis({ title, plan, taxonomy, slots, activeProfile = null, activeProfiles = null, llmOverride = null }) {
    const includeSet = Array.isArray(slots) ? new Set(slots.map(String)) : null;
    const filteredHl = (plan?.highlights || []).filter((h) => !includeSet || includeSet.has(String(h.slot)));
    if (!filteredHl.length) {
      return { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [], objectiveDiagnostics: [] };
    }
    const filteredTw = (plan?.takeaways || []).filter((t) => !includeSet || includeSet.has(String(t.slot)));

    try {
      const prompt = TriageCore.buildSynthesisPrompt({
        title,
        highlights: filteredHl,
        takeaways: filteredTw,
        taxonomy,
        activeProfile,
        activeProfiles,
      });
      const cfg = getLlmConfig();
      const raw = llmOverride
        ? await llmOverride(prompt)
        : await TriageCore.callLLM(cfg, prompt, httpZotero);
      return TriageCore.parseAndValidateSynthesis(raw, {
        highlights: filteredHl,
        taxonomy,
        activeProfile,
        activeProfiles,
      });
    } catch (e) {
      log(`optional synthesis skipped: ${e.message || e}`);
      return {
        thesis: "",
        diagram: null,
        projectConnections: null,
        projectConnectionsList: [],
        objectiveDiagnostics: [],
        synthesisError: e.message || String(e),
      };
    }
  }

  async function upsertVisualAttachment({ parent, att, ext, contentType, tag, titlePrefix, data }) {
    const baseTitle = String((parent && parent.getField("title")) || (att && att.getField("title")) || "Document")
      .replace(/\.pdf$/i, "")
      .trim()
      .slice(0, 80);
    const safeStem = TriageCore.sanitizeFileName(`${titlePrefix} — ${baseTitle}`);
    const fullTitle = `${titlePrefix} — ${baseTitle}.${ext}`;

    // Identify prior matching attachment(s) on parent before importing so we can replace idempotently
    const priorToRemove = [];
    if (parent && typeof parent.getAttachments === "function") {
      for (const oldId of parent.getAttachments()) {
        const oldAtt = await Zotero.Items.getAsync(oldId);
        if (oldAtt && oldAtt.isAttachment?.() && oldAtt.hasTag(tag)) {
          priorToRemove.push(oldAtt);
        }
      }
    }

    const tmpDir = PathUtils.join(
      Zotero.getTempDirectory().path,
      `tpt_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`
    );
    const tmpFile = PathUtils.join(tmpDir, `${safeStem}.${ext}`);
    await IOUtils.makeDirectory(tmpDir, { ignoreExisting: true });
    try {
      if (data instanceof Uint8Array) {
        await IOUtils.write(tmpFile, data);
      } else {
        await IOUtils.writeUTF8(tmpFile, String(data || ""));
      }
      const importOpts = {
        file: tmpFile,
        title: fullTitle,
        contentType,
      };
      if (parent) {
        importOpts.parentItemID = parent.id;
      } else if (att) {
        importOpts.libraryID = att.libraryID;
      }
      const created = await Zotero.Attachments.importFromFile(importOpts);
      if (created) {
        created.addTag(tag);
        await created.saveTx();
      }
      for (const oldAtt of priorToRemove) {
        if (!created || oldAtt.id !== created.id) {
          try {
            await oldAtt.eraseTx();
          } catch (e) {
            logError(e);
          }
        }
      }
      return created;
    } finally {
      try {
        await IOUtils.remove(tmpDir, { recursive: true, ignoreAbsent: true });
      } catch (_) {}
    }
  }

  async function apply(
    att,
    plan,
    {
      mode = "highlights+summary",
      slots = null,
      attachSvg = false,
      attachPdf = false,
      layout = null,
      theme = null,
      profileId = null,
      profileIds = null,
      generateDiagram = null,
      synthesisOverride = null,
      llmOverride = null,
    } = {}
  ) {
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
    const meta = extractItemMetadata(parent, att);
    const title = meta.title;
    const zPrefix = zoteroLibraryLinkPrefix(att.libraryID);
    const cfg = getLlmConfig();

    let activeProfiles = [];
    if (Array.isArray(profileIds)) {
      activeProfiles = getActiveResearchProfiles(profileIds);
    } else if (profileId !== null) {
      const one = getResearchProfileById(profileId);
      if (one) activeProfiles = [one];
    } else {
      activeProfiles = getActiveResearchProfiles();
    }
    const wantDiagram = generateDiagram !== null ? !!generateDiagram : !!getPref("visualBoard.generateDiagram", true);
    const wantAnyVisual = Boolean(attachSvg || attachPdf);

    let synthesis = synthesisOverride || { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [], objectiveDiagnostics: [] };
    if (!synthesisOverride && ((wantAnyVisual && wantDiagram) || activeProfiles.length > 0)) {
      const canCallLlm = Boolean(llmOverride) || (cfg.provider === "openai" ? !!cfg.baseURL : !!cfg.apiKey);
      if (canCallLlm) {
        synthesis = await runOptionalSynthesis({
          title,
          plan,
          taxonomy,
          slots,
          activeProfiles,
          llmOverride,
        });
      }
    }

    const linkFor = (h) => {
      const annKey = mode === "highlights+summary" ? annKeyMap.get(h.id) : null;
      return annKey
        ? `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${h.pageIndex + 1}&annotation=${annKey}`
        : `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${h.pageIndex + 1}`;
    };

    // Generate & attach standalone SVG Visual Board and/or Shareable PDF Visual Book BEFORE writing summary note
    let svgAtt = null;
    let pdfAtt = null;
    const visualLinks = [];
    if (wantAnyVisual && typeof VisualBookCore !== "undefined") {
      const effLayout = layout || String(getPref("visualBoard.layout", "bento") || "bento");
      const effTheme = theme || String(getPref("visualBoard.theme", "dark") || "dark");
      const vbInput = VisualBookCore.buildVisualBookFromPlan({
        plan,
        taxonomy,
        title: meta.title,
        subtitle: meta.subtitle,
        citation: meta.citation,
        pdfPath: `zotero://open-pdf/${zPrefix}/items/${att.key}`,
        zoteroParentKey: parent ? parent.key : "",
        zoteroLibPath: zPrefix,
        thesis: synthesis.thesis || "",
        modelLabel: `${cfg.provider} (${cfg.model})`,
        dateISO: new Date().toISOString().slice(0, 10),
        diagram: wantDiagram ? synthesis.diagram : null,
        projectConnections: synthesis.projectConnections || null,
        projectConnectionsList: synthesis.projectConnectionsList || null,
        includeSlots: slots,
        linkFor,
      });

      if (attachPdf) {
        const pdfRes = VisualBookCore.renderVisualBookPDF(vbInput, {
          layout: effLayout,
          theme: effTheme,
        });
        pdfAtt = await upsertVisualAttachment({
          parent,
          att,
          ext: "pdf",
          contentType: "application/pdf",
          tag: PDF_BOOK_TAG,
          titlePrefix: "📄 Visual Book",
          data: pdfRes.bytes,
        });
      }
      if (attachSvg) {
        const svgRes = VisualBookCore.renderVisualBoardSVG(vbInput, {
          layout: effLayout,
          theme: effTheme,
        });
        svgAtt = await upsertVisualAttachment({
          parent,
          att,
          ext: "svg",
          contentType: "image/svg+xml",
          tag: SVG_BOARD_TAG,
          titlePrefix: "🎨 Visual Board",
          data: svgRes.svg,
        });
      }
    }

    if (pdfAtt) {
      visualLinks.push({
        label: "📄 Open PDF Visual Book",
        href: `zotero://open-pdf/${zPrefix}/items/${pdfAtt.key}`,
      });
    }
    if (svgAtt) {
      visualLinks.push({
        label: "🎨 Select SVG Visual Board",
        href: `zotero://select/${zPrefix}/items/${svgAtt.key}`,
      });
    }
    const existingObs = findObsidianVisualBookLinkSync(parent);
    if (existingObs && existingObs.url) {
      visualLinks.push({
        label: "🎨 Open Excalidraw Visual Book in Obsidian",
        href: existingObs.url,
      });
    }

    const html = TriageCore.formatZoteroSummaryHTML(plan, taxonomy, {
      title,
      provider: cfg.provider,
      model: cfg.model,
      includeSlots: slots,
      projectConnections: synthesis.projectConnections || null,
      projectConnectionsList: synthesis.projectConnectionsList || null,
      visualLinks,
      linkFor,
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
      svgAttachmentID: svgAtt ? svgAtt.id : null,
      svgAttachmentKey: svgAtt ? svgAtt.key : null,
      pdfAttachmentID: pdfAtt ? pdfAtt.id : null,
      pdfAttachmentKey: pdfAtt ? pdfAtt.key : null,
      visualLinks,
      projectConnections: synthesis.projectConnections || null,
      projectConnectionsList: synthesis.projectConnectionsList || [],
      objectiveDiagnostics: synthesis.objectiveDiagnostics || [],
      synthesisError: synthesis.synthesisError || "",
    };
  }

  async function buildOfflineVisualBoard(
    att,
    { attachSvg = null, attachPdf = null, layout = null, theme = null } = {}
  ) {
    if (!att || !att.isPDFAttachment?.()) {
      throw new Error("Target item is not a PDF attachment.");
    }
    const taxonomy = resolveTaxonomy();
    const slots = taxonomy.slots || [];
    const anns = (att.getAnnotations() || [])
      .slice()
      .sort((a, b) => String(a.annotationSortIndex || "").localeCompare(String(b.annotationSortIndex || "")));
    const zPrefix = zoteroLibraryLinkPrefix(att.libraryID);
    const groupsMap = new Map();
    let totalPassages = 0;

    for (const ann of anns) {
      const text = String(ann.annotationText || "").replace(/\s+/g, " ").trim();
      const comment = String(ann.annotationComment || "").replace(/\s+/g, " ").trim();
      const finalText = text || comment;
      if (!finalText) continue;
      const reason = text ? comment : "";

      let pageIndex = 0;
      try {
        const pos = JSON.parse(ann.annotationPosition || "{}");
        if (Number.isInteger(pos.pageIndex) && pos.pageIndex >= 0) pageIndex = pos.pageIndex;
      } catch (_) {}
      const pageLabel = String(ann.annotationPageLabel || "").trim() || String(pageIndex + 1);
      const hex = VisualBookCore.parseColorHexLoose(ann.annotationColor || "") || "#64748B";
      const slot = VisualBookCore.matchHexToActiveSlot(hex, "", slots) || {
        num: "custom",
        hex,
        name: hex,
        label: "Manual Highlight",
        emoji: "🎨",
      };
      const linkUrl = `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${pageIndex + 1}&annotation=${ann.key}`;
      const gKey = String(slot.num || slot.hex);
      if (!groupsMap.has(gKey)) {
        groupsMap.set(gKey, {
          slot: { num: slot.num, hex: slot.hex, name: slot.name, label: slot.label, emoji: slot.emoji },
          takeaways: [],
          quotes: [],
        });
      }
      groupsMap.get(gKey).quotes.push({ text: finalText, reason, pageLabel, linkUrl });
      totalPassages++;
    }

    if (!totalPassages) {
      throw new Error("No annotations found on this PDF to build an offline Visual Board.");
    }

    const order = slots.map((s) => String(s.num));
    const groups = [...groupsMap.values()].sort((a, b) => {
      const ia = order.indexOf(String(a.slot.num));
      const ib = order.indexOf(String(b.slot.num));
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return String(a.slot.name).localeCompare(String(b.slot.name));
    });

    const parent = att.parentID ? await Zotero.Items.getAsync(att.parentID) : null;
    const meta = extractItemMetadata(parent, att);
    const effLayout = layout || String(getPref("visualBoard.layout", "bento") || "bento");
    const effTheme = theme || String(getPref("visualBoard.theme", "dark") || "dark");
    let doSvg = attachSvg !== null ? !!attachSvg : !!getPref("visualBoard.svgDefault", false);
    let doPdf = attachPdf !== null ? !!attachPdf : !!getPref("visualBoard.pdfDefault", true);
    if (!doSvg && !doPdf) doPdf = true;

    const vbInput = {
      title: meta.title,
      subtitle: meta.subtitle,
      citation: meta.citation,
      pdfPath: `zotero://open-pdf/${zPrefix}/items/${att.key}`,
      zoteroParentKey: parent ? parent.key : "",
      zoteroLibPath: zPrefix,
      thesis: "",
      modelLabel: "",
      dateISO: new Date().toISOString().slice(0, 10),
      stats: { verified: totalPassages, skipped: 0, pagesScanned: 0, mode: "offline" },
      groups,
    };

    let pdfAtt = null;
    let svgAtt = null;
    if (doPdf) {
      const pdfRes = VisualBookCore.renderVisualBookPDF(vbInput, { layout: effLayout, theme: effTheme });
      pdfAtt = await upsertVisualAttachment({
        parent,
        att,
        ext: "pdf",
        contentType: "application/pdf",
        tag: PDF_BOOK_TAG,
        titlePrefix: "📄 Visual Book",
        data: pdfRes.bytes,
      });
    }
    if (doSvg) {
      const svgRes = VisualBookCore.renderVisualBoardSVG(vbInput, { layout: effLayout, theme: effTheme });
      svgAtt = await upsertVisualAttachment({
        parent,
        att,
        ext: "svg",
        contentType: "image/svg+xml",
        tag: SVG_BOARD_TAG,
        titlePrefix: "🎨 Visual Board",
        data: svgRes.svg,
      });
    }

    return {
      passages: totalPassages,
      categories: groups.length,
      pdfAttachmentID: pdfAtt ? pdfAtt.id : null,
      pdfAttachmentKey: pdfAtt ? pdfAtt.key : null,
      svgAttachmentID: svgAtt ? svgAtt.id : null,
      svgAttachmentKey: svgAtt ? svgAtt.key : null,
    };
  }

  async function runInteractiveOfflineVisualBoard(att) {
    const win = Zotero.getMainWindow();
    try {
      const res = await buildOfflineVisualBoard(att);
      const outputs = [];
      if (res.pdfAttachmentKey) outputs.push("📄 Shareable Visual Book (.pdf)");
      if (res.svgAttachmentKey) outputs.push("🎨 Visual Taxonomy Board (.svg)");
      showProgressNote("Offline Visual Board Built (Zero AI)", [
        `Mapped ${res.passages} annotation(s) across ${res.categories} category card(s).`,
        `Attached: ${outputs.join(" & ")}.`,
      ]);
      if (res.pdfAttachmentID && Zotero.Reader?.open) {
        try {
          await Zotero.Reader.open(res.pdfAttachmentID, null, { openInBackground: false });
        } catch (_) {}
      }
    } catch (e) {
      logError(e);
      Services.prompt.alert(win, "Offline Visual Board", e.message || String(e));
    }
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

  function openPreview(plan, taxonomy, { modal = true, att = null } = {}) {
    const win = Zotero.getMainWindow();
    const io = {
      plan,
      taxonomy,
      visualOpts: {
        svgDefault: !!getPref("visualBoard.svgDefault", false),
        pdfDefault: getPref("visualBoard.pdfDefault", true) !== false,
        layout: String(getPref("visualBoard.layout", "bento") || "bento"),
        theme: String(getPref("visualBoard.theme", "dark") || "dark"),
      },
      researchProfiles: getResearchProfiles(),
      activeResearchProfileId: String(getPref("objectives.activeId", "") || ""),
      onShowGuide: (parentWin) => showObjectivesGuide(parentWin),
      obsidianUri: att ? buildObsidianVisualBookUri(att, { mode: "ai" }) : "",
      result: null,
    };
    const features = "chrome,dialog,centerscreen,resizable,width=760,height=720" + (modal ? ",modal" : "");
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
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      Services.prompt.alert(win, "Taxonomy PDF Triage", "Please configure your Anthropic API key in Settings first.");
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

      const io = openPreview(plan, taxonomy, { modal: true, att });
      if (!io.result || io.result.action === "cancel") return;

      if (io.result.action === "obsidian-excalidraw") {
        const uri = buildObsidianVisualBookUri(att, { mode: "ai" });
        if (uri) launchExternalUri(uri);
        return;
      }

      if (typeof io.result.attachSvg === "boolean") setPref("visualBoard.svgDefault", io.result.attachSvg);
      if (typeof io.result.attachPdf === "boolean") setPref("visualBoard.pdfDefault", io.result.attachPdf);
      if (io.result.layout) setPref("visualBoard.layout", io.result.layout);
      if (io.result.theme) setPref("visualBoard.theme", io.result.theme);

      const mode = io.result.action === "apply" ? "highlights+summary" : "summary";
      const res = await apply(att, plan, {
        mode,
        slots: io.result.slots,
        attachSvg: !!io.result.attachSvg,
        attachPdf: !!io.result.attachPdf,
        layout: io.result.layout,
        theme: io.result.theme,
        profileIds: Array.isArray(io.result.profileIds) ? io.result.profileIds : [],
      });
      const lines = [
        `Created ${res.createdAnnotations} highlight(s) (${res.skippedExisting} already present).`,
        `${res.noteUpdated ? "Updated" : "Created"} summary note 📊 AI Taxonomy Summary.`,
      ];
      if (res.pdfAttachmentKey) lines.push("Attached 📄 Shareable Visual Book (.pdf).");
      if (res.svgAttachmentKey) lines.push("Attached 🎨 Visual Taxonomy Board (.svg).");
      if (res.synthesisError) {
        lines.push(`Synthesis note: ${res.synthesisError}`);
      } else {
        const emptyObjs = (res.objectiveDiagnostics || []).filter((d) => d.kept === 0);
        if (emptyObjs.length) {
          lines.push(`0 grounded connections for: ${emptyObjs.map((d) => d.projectTitle).join(", ")} (try priming with a Framework Brief).`);
        }
      }
      showProgressNote("Taxonomy PDF Triage Complete", lines);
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
          let miOffline = doc.getElementById(OFFLINE_VB_ID);
          let miObsOpen = doc.getElementById(OBSIDIAN_OPEN_ID);
          let miObsGen = doc.getElementById(OBSIDIAN_GEN_ID);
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
          if (!miOffline) {
            miOffline = doc.createXULElement("menuitem");
            miOffline.id = OFFLINE_VB_ID;
            miOffline.className = MENU_CLASS;
            miOffline.setAttribute("label", "🎨 Build Offline Visual Board / PDF (From Annotations)");
            miOffline.addEventListener("command", async () => {
              const att = await getTargetPDF();
              if (att) runInteractiveOfflineVisualBoard(att).catch(logError);
            });
            itemMenu.appendChild(miOffline);
          }
          if (!miObsOpen) {
            miObsOpen = doc.createXULElement("menuitem");
            miObsOpen.id = OBSIDIAN_OPEN_ID;
            miObsOpen.className = MENU_CLASS;
            miObsOpen.setAttribute("label", "🎨 Open Visual Book in Obsidian");
            miObsOpen.addEventListener("command", () => {
              const sel = getSelectedItemsFallback();
              const it = sel[0];
              const parent = it && it.isAttachment?.() && it.parentID ? Zotero.Items.get(it.parentID) : it;
              const existing = findObsidianVisualBookLinkSync(parent);
              if (existing && existing.url) launchExternalUri(existing.url);
            });
            itemMenu.appendChild(miObsOpen);
          }
          if (!miObsGen) {
            miObsGen = doc.createXULElement("menuitem");
            miObsGen.id = OBSIDIAN_GEN_ID;
            miObsGen.className = MENU_CLASS;
            miObsGen.setAttribute("label", "🎨 Generate Excalidraw Visual Book in Obsidian…");
            miObsGen.addEventListener("command", async () => {
              const att = await getTargetPDF();
              if (att) {
                const uri = buildObsidianVisualBookUri(att, { mode: "ai" });
                if (uri) launchExternalUri(uri);
              }
            });
            itemMenu.appendChild(miObsGen);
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

          const pdfAtt = findPdfAttachmentSync();
          const hasPdf = !!pdfAtt;
          const sel = getSelectedItemsFallback();
          const sel0 = sel[0] || null;
          const parentItem = sel0 && sel0.isAttachment?.() && sel0.parentID ? Zotero.Items.get(sel0.parentID) : sel0;
          const hasExistingObs = !!findObsidianVisualBookLinkSync(parentItem);
          const hasVault = !!getObsidianVaultName();

          sep.hidden = !hasPdf && !hasExistingObs;
          miAnalyze.hidden = !hasPdf;
          miOffline.hidden = !hasPdf;
          miObsOpen.hidden = !hasExistingObs;
          miObsGen.hidden = !hasPdf || !hasVault;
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
            label: "🎨 Build Offline Visual Board / PDF (From Annotations)",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) runInteractiveOfflineVisualBoard(att).catch(logError);
            },
          });
          const curAtt = Zotero.Items.get(reader.itemID);
          const curParent = curAtt && curAtt.parentID ? Zotero.Items.get(curAtt.parentID) : null;
          const existingObs = findObsidianVisualBookLinkSync(curParent);
          if (existingObs && existingObs.url) {
            append({
              label: "🎨 Open Visual Book in Obsidian",
              onCommand: () => launchExternalUri(existingObs.url),
            });
          }
          if (getObsidianVaultName() && curAtt) {
            append({
              label: "🎨 Generate Excalidraw Visual Book in Obsidian…",
              onCommand: () => {
                const uri = buildObsidianVisualBookUri(curAtt, { mode: "ai" });
                if (uri) launchExternalUri(uri);
              },
            });
          }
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
            label: "🎨 Build Offline Visual Board / PDF (From Annotations)",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) runInteractiveOfflineVisualBoard(att).catch(logError);
            },
          });
          const curAtt = Zotero.Items.get(reader.itemID);
          const curParent = curAtt && curAtt.parentID ? Zotero.Items.get(curAtt.parentID) : null;
          const existingObs = findObsidianVisualBookLinkSync(curParent);
          if (existingObs && existingObs.url) {
            append({
              label: "🎨 Open Visual Book in Obsidian",
              onCommand: () => launchExternalUri(existingObs.url),
            });
          }
          if (getObsidianVaultName() && curAtt) {
            append({
              label: "🎨 Generate Excalidraw Visual Book in Obsidian…",
              onCommand: () => {
                const uri = buildObsidianVisualBookUri(curAtt, { mode: "ai" });
                if (uri) launchExternalUri(uri);
              },
            });
          }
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

          const vbBtn = doc.createElement("button");
          vbBtn.type = "button";
          vbBtn.className = "toolbar-button tpt-reader-visual-btn";
          vbBtn.textContent = "🎨";
          vbBtn.title = "Build Offline Visual Board / PDF (From Annotations)";
          vbBtn.setAttribute("aria-label", vbBtn.title);
          vbBtn.addEventListener("click", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const att = await Zotero.Items.getAsync(reader.itemID);
            if (att) runInteractiveOfflineVisualBoard(att).catch(logError);
          });
          append(vbBtn);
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
      VisualBookCore,
      resolveTaxonomy,
      exportPaletteJSON,
      importPaletteJSON,
      getResearchProfiles,
      setResearchProfiles,
      getActiveResearchProfiles,
      exportObjectivesJSON,
      importObjectivesJSON,
      searchLibrarySources,
      extractZoteroItemContext,
      autoFindLibrarySourcesForProfile,
      distillProfileFrameworkBrief,
      showObjectivesGuide,
      listProviderModels,
      getObsidianVaultName,
      findObsidianVisualBookLinkSync,
      buildObsidianVisualBookUri,
      testConnection,
      getTargetPDF,
      extractPages,
      analyze,
      apply,
      buildOfflineVisualBoard,
      clearAIHighlights,
      openPreview,
      runInteractive,
      runInteractiveOfflineVisualBoard,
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
