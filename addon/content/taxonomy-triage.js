/* Taxonomy Triage for Zotero 7–11 — core runtime */
/* global Zotero, Services, Components, IOUtils, PathUtils, rootURI, addonID, addonVersion, TriageCore, VisualBookCore, CommandCenterCore, AporiaPipelineGuideCore, AporiaPipelineGuideZotero */
"use strict";

(function () {
  const PREF = "extensions.taxonomy-triage.";
  const TNT_PREF = "extensions.taxonomy-notetaker.";
  const MENU_CLASS = "tpt-injected-menu";
  const TOOLS_CC_ID = "tpt-tools-command-center-item";
  const TOOLS_ITEM_ID = "tpt-tools-settings-item";
  const TOOLS_PLAYGROUND_ID = "tpt-tools-playground-item";
  const TOOLS_PRESETS_ID = "tpt-tools-presets-item";
  const SEP_ID = "tpt-sep";
  const ANALYZE_ID = "tpt-analyze";
  const OFFLINE_VB_ID = "tpt-offline-vb";
  const OBSIDIAN_OPEN_ID = "tpt-obsidian-open";
  const OBSIDIAN_GEN_ID = "tpt-obsidian-gen";
  const CLEAR_ID = "tpt-clear";
  const CLEAR_ALL_ID = "tpt-clear-all";
  const NOTE_ANALYZE_ID = "tpt-note-analyze";
  const NOTE_CLEAR_ID = "tpt-note-clear";
  const COL_SEP_ID = "tpt-col-sep";
  const COL_ANALYZE_ID = "tpt-col-analyze";
  const COL_OFFLINE_ID = "tpt-col-offline";
  const COL_CC_ID = "tpt-col-open-command-center";
  const COL_NLM_ID = "tpt-col-compile-notebooklm";
  const COL_CLEAR_ALL_ID = "tpt-col-clear-all";
  const RADAR_STYLE_ID = "tpt-radar-pane-style";
  const SVG_BOARD_TAG = "#ai-visual-board";
  const PDF_BOOK_TAG = "#ai-visual-board-pdf";
  const ADVISOR_BRIEF_TAG = "#ai-advisor-brief-html";
  const DEFENSE_QA_MD_TAG = "#ai-defense-qa-md";
  const DEFENSE_QA_TSV_TAG = "#ai-defense-qa-tsv";
  const DEFENSE_QA_APKG_TAG = "#ai-defense-qa-apkg";
  const NOTE_AI_TAG = "#ai-note-triaged";

  let alive = false;
  let prefPaneID = null;
  let radarSectionID = null;
  let readerMenuHandler = null;
  let readerAnnMenuHandler = null;
  let readerToolbarHandler = null;
  const itemMenuListeners = [];
  const winKeyListeners = [];
  const ccChangeListeners = new Set();
  const radarRefreshHandles = new Set();
  const openModelessDialogs = new Set();
  const cachedCollectionsByLibrary = new Map();
  const cachedCollectionById = new Map();
  let lastCorpusSaturationItems = [];
  let lastCorpusSaturationLibraryID = null;
  let radarWarmScanInFlight = null;
  let radarRegistryUnsub = null;
  let commandCenterWin = null;

  function log(msg) {
    Zotero.debug(`[Taxonomy Triage] ${msg}`);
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

  function trackModelessDialog(dlg) {
    if (!dlg || isDead(dlg)) return dlg;
    openModelessDialogs.add(dlg);
    try {
      if (typeof dlg.addEventListener === "function") {
        dlg.addEventListener(
          "unload",
          () => {
            openModelessDialogs.delete(dlg);
          },
          { once: true }
        );
      }
    } catch (_) {}
    return dlg;
  }

  function safeGetField(item, field) {
    if (!item || typeof item.getField !== "function") return "";
    try {
      const val = item.getField(field);
      return val == null ? "" : String(val);
    } catch (_) {
      return "";
    }
  }

  function zoteroSleep(ms) {
    const delay = Math.max(0, Number(ms) || 0);
    if (Zotero && Zotero.Promise && typeof Zotero.Promise.delay === "function") {
      return Zotero.Promise.delay(delay);
    }
    return new Promise((resolve) => {
      const w = Zotero && typeof Zotero.getMainWindow === "function" ? Zotero.getMainWindow() : null;
      if (w && typeof w.setTimeout === "function") {
        w.setTimeout(resolve, delay);
      } else {
        resolve();
      }
    });
  }

  function createSafeDOMParser(docHint = null, winHint = null) {
    const candidates = [
      docHint && docHint.defaultView && docHint.defaultView.DOMParser,
      winHint && winHint.DOMParser,
    ];
    try {
      const mw = Zotero && typeof Zotero.getMainWindow === "function" ? Zotero.getMainWindow() : null;
      if (mw && mw.DOMParser) candidates.push(mw.DOMParser);
    } catch (_) {}
    for (const Ctor of candidates) {
      if (typeof Ctor === "function") {
        try {
          return new Ctor();
        } catch (_) {}
      }
    }
    try {
      if (
        typeof Components !== "undefined" &&
        Components.classes &&
        Components.classes["@mozilla.org/xmlextras/domparser;1"] &&
        Components.interfaces &&
        Components.interfaces.nsIDOMParser
      ) {
        return Components.classes["@mozilla.org/xmlextras/domparser;1"].createInstance(
          Components.interfaces.nsIDOMParser
        );
      }
    } catch (_) {}
    return null;
  }

  function sanitizeNoteHtmlAllowlist(raw, docHint = null) {
    const ALLOWED_TAGS = new Set([
      "div", "p", "span", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
      "ul", "ol", "li", "blockquote", "pre", "code", "strong", "b", "em", "i",
      "u", "s", "del", "ins", "sub", "sup", "mark", "a", "table", "thead",
      "tbody", "tfoot", "tr", "th", "td", "caption", "dl", "dt", "dd", "cite",
      "small", "q", "abbr", "figure", "figcaption", "img",
    ]);
    const VOID_TAGS = new Set(["br", "hr", "img"]);
    const DROP_CONTENT_TAGS = new Set([
      "script", "style", "iframe", "object", "embed", "applet", "svg", "math",
      "form", "input", "button", "textarea", "select", "option", "base", "link",
      "meta", "noscript", "template", "title", "head", "frameset", "frame",
      "audio", "video", "source", "track", "canvas", "portal",
    ]);
    const VOID_DROP_TAGS = new Set(["base", "link", "meta", "input", "embed", "source", "track", "frame"]);
    const SAFE_CSS_PROPS = new Set([
      "color", "background", "background-color", "border", "border-left", "border-right",
      "border-top", "border-bottom", "border-color", "border-radius", "padding",
      "padding-left", "padding-right", "padding-top", "padding-bottom", "margin",
      "margin-left", "margin-right", "margin-top", "margin-bottom", "font-weight",
      "font-style", "font-size", "font-family", ["text", "decoration"].join("-"), "text-align",
      "line-height", "display", "vertical-align", "white-space", "opacity", "width", "max-width",
    ]);
    const escAttr = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const escText = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const decodeEntitiesOnce = (s) =>
      String(s || "")
        .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
          const cp = parseInt(hex, 16);
          return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
        })
        .replace(/&#([0-9]+);?/g, (_, dec) => {
          const cp = parseInt(dec, 10);
          return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
        })
        .replace(/&(amp|lt|gt|quot|apos|colon|tab|newline|nbsp);/gi, (m, name) => {
          const k = name.toLowerCase();
          if (k === "amp") return "&";
          if (k === "lt") return "<";
          if (k === "gt") return ">";
          if (k === "quot") return '"';
          if (k === "apos") return "'";
          if (k === "colon") return ":";
          if (k === "tab") return "\t";
          if (k === "newline") return "\n";
          if (k === "nbsp") return " ";
          return m;
        });
    const decodeEntities = (s) => decodeEntitiesOnce(decodeEntitiesOnce(s));
    const sanitizeHref = (val) => {
      const dec = decodeEntities(val).replace(/[\u0000-\u001F\u007F]+/g, "").trim();
      if (!dec) return "";
      const compact = dec.replace(/\s+/g, "");
      if (/^(?:javascript|vbscript|data):/i.test(compact)) return "";
      if (!/^(?:https?:\/\/|zotero:\/\/|obsidian:\/\/|mailto:|#)/i.test(dec)) return "";
      return dec;
    };
    const sanitizeImgSrc = (val) => {
      const dec = decodeEntities(val).replace(/[\u0000-\u001F\u007F]+/g, "").trim();
      if (!dec) return "";
      if (/^https?:\/\/\S+$/i.test(dec)) return dec;
      if (/^data:image\/(?:png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(dec)) return dec;
      return "";
    };
    const sanitizeStyle = (val) => {
      const dec = decodeEntities(val).replace(/[\u0000-\u001F\u007F]+/g, "").trim();
      if (!dec || /expression\s*\(|url\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|-moz-binding|\\|\/\*|<|>/i.test(dec)) {
        return "";
      }
      const kept = [];
      for (const part of dec.split(";")) {
        const idx = part.indexOf(":");
        if (idx <= 0) continue;
        const prop = part.slice(0, idx).trim().toLowerCase();
        const pval = part.slice(idx + 1).trim();
        if (!SAFE_CSS_PROPS.has(prop) || !pval || /[{}]/.test(pval)) continue;
        kept.push(`${prop}: ${pval}`);
      }
      return kept.join("; ");
    };
    const sanitizeAttrPairs = (tag, pairs) => {
      const outAttrs = [];
      let hasSafeImgSrc = false;
      let hasBlankTarget = false;
      let hasRel = false;
      for (const [rawName, rawVal] of pairs) {
        const name = String(rawName || "").trim().toLowerCase();
        if (!name || name.startsWith("on") || name === "srcdoc" || name === "formaction" || name === "xlink:href" || name === "xmlns") {
          continue;
        }
        const val = rawVal == null ? "" : String(rawVal);
        if (name === "class" || name === "title" || name === "dir" || name === "lang" || name === "alt") {
          outAttrs.push([name, decodeEntities(val).replace(/[\u0000-\u001F\u007F]+/g, "")]);
        } else if (name === "id") {
          const cleanId = decodeEntities(val).trim();
          if (/^[A-Za-z][A-Za-z0-9_.:-]{0,120}$/.test(cleanId)) outAttrs.push([name, cleanId]);
        } else if (name === "style") {
          const cleanStyle = sanitizeStyle(val);
          if (cleanStyle) outAttrs.push(["style", cleanStyle]);
        } else if (/^data-(?:tnt|tpt|obsidian|taxonomy|citation|annotation|citekey|slot|page|source)[a-z0-9_-]*$/i.test(name)) {
          outAttrs.push([name, decodeEntities(val).replace(/[\u0000-\u001F\u007F]+/g, "")]);
        } else if (tag === "a" && name === "href") {
          const cleanHref = sanitizeHref(val);
          if (cleanHref) outAttrs.push(["href", cleanHref]);
        } else if (tag === "a" && name === "target") {
          if (String(val).trim().toLowerCase() === "_blank") {
            hasBlankTarget = true;
            outAttrs.push(["target", "_blank"]);
          }
        } else if (tag === "a" && name === "rel") {
          hasRel = true;
          outAttrs.push(["rel", "noopener noreferrer"]);
        } else if ((tag === "td" || tag === "th") && (name === "colspan" || name === "rowspan")) {
          const num = String(val).trim();
          if (/^\d{1,3}$/.test(num)) outAttrs.push([name, num]);
        } else if (tag === "img" && name === "src") {
          const cleanSrc = sanitizeImgSrc(val);
          if (cleanSrc) {
            hasSafeImgSrc = true;
            outAttrs.push(["src", cleanSrc]);
          }
        } else if (tag === "img" && (name === "width" || name === "height")) {
          const num = String(val).trim();
          if (/^\d{1,4}(?:px|%)?$/.test(num)) outAttrs.push([name, num]);
        }
      }
      if (tag === "img" && !hasSafeImgSrc) return null;
      if (hasBlankTarget && !hasRel) outAttrs.push(["rel", "noopener noreferrer"]);
      return outAttrs;
    };

    const input = String(raw || "");
    if (!input) return "";

    // Path 1: Inert DOMParser allowlist walker when available in Gecko
    const parser = createSafeDOMParser(docHint);
    if (parser && typeof parser.parseFromString === "function") {
      try {
        const parsed = parser.parseFromString(input, "text/html");
        if (parsed && parsed.body) {
          const serializeNode = (node) => {
            if (!node) return "";
            if (node.nodeType === 3) return escText(node.nodeValue || "");
            if (node.nodeType !== 1) return "";
            const tag = String(node.tagName || node.nodeName || "").toLowerCase();
            if (DROP_CONTENT_TAGS.has(tag)) return "";
            if (!ALLOWED_TAGS.has(tag)) {
              let inner = "";
              for (const ch of node.childNodes || []) inner += serializeNode(ch);
              return inner;
            }
            const pairs = [];
            for (const attr of node.attributes || []) {
              pairs.push([attr.name, attr.value]);
            }
            const cleanAttrs = sanitizeAttrPairs(tag, pairs);
            if (cleanAttrs === null) return "";
            const attrStr = cleanAttrs.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join("");
            if (VOID_TAGS.has(tag)) return `<${tag}${attrStr} />`;
            let inner = "";
            for (const ch of node.childNodes || []) inner += serializeNode(ch);
            return `<${tag}${attrStr}>${inner}</${tag}>`;
          };
          let out = "";
          for (const ch of parsed.body.childNodes || []) out += serializeNode(ch);
          return out;
        }
      } catch (_) {}
    }

    // Path 2: Strict pure-JS allowlist tokenizer fallback
    const stripped = input.replace(/<!--[\s\S]*?-->/g, "");
    let out = "";
    let skipDepth = 0;
    let lastIdx = 0;
    const tagRe = /<[^>]*>/g;
    let m;
    while ((m = tagRe.exec(stripped)) !== null) {
      if (skipDepth === 0 && m.index > lastIdx) {
        out += stripped.slice(lastIdx, m.index).replace(/</g, "&lt;");
      }
      lastIdx = m.index + m[0].length;
      const tok = m[0];
      const openM = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(tok);
      if (!openM) continue;
      const isClose = openM[1] === "/";
      const tag = openM[2].toLowerCase();
      if (isClose) {
        if (DROP_CONTENT_TAGS.has(tag) && !VOID_DROP_TAGS.has(tag)) {
          skipDepth = Math.max(0, skipDepth - 1);
        } else if (skipDepth === 0 && ALLOWED_TAGS.has(tag) && !VOID_TAGS.has(tag)) {
          out += `</${tag}>`;
        }
        continue;
      }
      const selfClosing = /\/\s*>$/.test(tok);
      if (DROP_CONTENT_TAGS.has(tag)) {
        if (!selfClosing && !VOID_DROP_TAGS.has(tag)) skipDepth++;
        continue;
      }
      if (skipDepth > 0 || !ALLOWED_TAGS.has(tag)) continue;
      const rawBody = tok.slice(openM[0].length, tok.length - (selfClosing ? 2 : 1));
      const pairs = [];
      const attrRe = /(?:^|[\s/]+)([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`/]+)))?/g;
      let am;
      while ((am = attrRe.exec(rawBody)) !== null) {
        pairs.push([am[1], am[2] !== undefined ? am[2] : am[3] !== undefined ? am[3] : am[4] !== undefined ? am[4] : ""]);
      }
      const cleanAttrs = sanitizeAttrPairs(tag, pairs);
      if (cleanAttrs === null) continue;
      const attrStr = cleanAttrs.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join("");
      out += VOID_TAGS.has(tag) ? `<${tag}${attrStr} />` : `<${tag}${attrStr}>`;
    }
    if (skipDepth === 0 && lastIdx < stripped.length) {
      out += stripped.slice(lastIdx).replace(/</g, "&lt;");
    }
    return out;
  }

  function validateLocalRequest(
    request,
    { requireAllowHeader = true, allowApiVersionHeader = false, maxBodyBytes = 2 * 1024 * 1024 } = {}
  ) {
    const req = request && typeof request === "object" ? request : {};
    const method = String(req.method || "GET").toUpperCase();
    const hasHeadersObj = Boolean(req.headers && typeof req.headers === "object");
    const hdrs = {};
    if (hasHeadersObj) {
      for (const k of Object.keys(req.headers)) {
        hdrs[String(k).toLowerCase()] = String(req.headers[k] == null ? "" : req.headers[k]).trim();
      }
    }

    // 1. Loopback Host check (DNS rebinding defense whenever Host header is present)
    if (hdrs.host) {
      const hostVal = hdrs.host.toLowerCase();
      const isLoopbackHost =
        /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(hostVal);
      if (!isLoopbackHost) {
        return [403, "application/json", JSON.stringify({ ok: false, error: "Forbidden Host header (loopback required)" })];
      }
    }

    // 2. Origin / Referer check (reject unexpected browser origins; allow absent, Obsidian, Capacitor, or loopback)
    const isAllowedOriginVal = (val) => {
      const o = String(val || "").trim().toLowerCase();
      return (
        o === "app://obsidian.md" ||
        o === "capacitor://localhost" ||
        /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?(?:\/|$)/.test(o)
      );
    };
    if (hdrs.origin && !isAllowedOriginVal(hdrs.origin)) {
      return [403, "application/json", JSON.stringify({ ok: false, error: "Forbidden Origin header" })];
    }
    if (hdrs.referer && !isAllowedOriginVal(hdrs.referer)) {
      return [403, "application/json", JSON.stringify({ ok: false, error: "Forbidden Referer header" })];
    }

    // 3. CSRF / custom header check (Zotero-Allowed-Request: 1)
    if (requireAllowHeader) {
      const allowVal = hdrs["zotero-allowed-request"] || "";
      const apiVerVal = hdrs["zotero-api-version"] || "";
      const hasAllow = allowVal === "1";
      const hasApiVerFallback = Boolean(allowApiVersionHeader && apiVerVal && !hdrs.origin && !hdrs["sec-fetch-site"]);
      if (method === "POST") {
        if (!hasAllow) {
          return [403, "application/json", JSON.stringify({ ok: false, error: "Missing Zotero-Allowed-Request header" })];
        }
      } else if (hasHeadersObj && !hasAllow && !hasApiVerFallback) {
        return [403, "application/json", JSON.stringify({ ok: false, error: "Missing Zotero-Allowed-Request header" })];
      }
    }

    // 4. Body size cap (default 2 MiB -> HTTP 413)
    if (maxBodyBytes > 0 && (method === "POST" || method === "PUT" || method === "PATCH")) {
      const cl = Number(hdrs["content-length"]);
      if (Number.isFinite(cl) && cl > maxBodyBytes) {
        return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
      }
      if (typeof req.data === "string") {
        if (req.data.length > maxBodyBytes) {
          return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
        }
        try {
          const byteLen =
            typeof TextEncoder === "function" ? new TextEncoder().encode(req.data).length : req.data.length;
          if (byteLen > maxBodyBytes) {
            return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
          }
        } catch (_) {}
      } else if (req.data && typeof req.data === "object") {
        try {
          const serialized = JSON.stringify(req.data);
          if (serialized.length > maxBodyBytes) {
            return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
          }
        } catch (_) {}
      }
    }

    return null;
  }

  const menuConsolidatedFn = () => getPref("consolidateMenus", false) === true;
  let consolidateMenusObserverId = null;

  function initFilePickerSafe(fp, w, title, mode) {
    try {
      fp.init((w && w.browsingContext) || w, title, mode);
    } catch (_) {
      fp.init(w, title, mode);
    }
  }

  function isLoopbackLlmUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return false;
    try {
      const u = new URL(raw);
      if (u.protocol !== "http:" && u.protocol !== "https:") return false;
      const host = String(u.hostname || "").toLowerCase();
      return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
    } catch (_) {
      return false;
    }
  }

  function parseIrbKeyPairsStrict(parsedKey, keyPathLabel) {
    if (!parsedKey || typeof parsedKey !== "object") {
      throw new Error(`IRB Shield fail-closed: ${keyPathLabel} must contain a JSON object or array.`);
    }
    let hasRecognizedContainer = Array.isArray(parsedKey);
    let rawSourceCount = Array.isArray(parsedKey) ? parsedKey.length : 0;
    if (!Array.isArray(parsedKey)) {
      if (parsedKey.enabled !== undefined && typeof parsedKey.enabled !== "boolean") {
        throw new Error(`IRB Shield fail-closed: ${keyPathLabel} has non-boolean 'enabled' field.`);
      }
      for (const arrKey of ["participants", "entries", "pseudonyms"]) {
        if (parsedKey[arrKey] !== undefined) {
          if (!Array.isArray(parsedKey[arrKey])) {
            throw new Error(`IRB Shield fail-closed: ${keyPathLabel} '${arrKey}' must be an array.`);
          }
          hasRecognizedContainer = true;
          rawSourceCount += parsedKey[arrKey].length;
        }
      }
      for (const mapKey of ["realToPseudo", "pseudoToReal"]) {
        if (parsedKey[mapKey] !== undefined) {
          if (!parsedKey[mapKey] || typeof parsedKey[mapKey] !== "object" || Array.isArray(parsedKey[mapKey])) {
            throw new Error(`IRB Shield fail-closed: ${keyPathLabel} '${mapKey}' must be a plain object.`);
          }
          hasRecognizedContainer = true;
          rawSourceCount += Object.keys(parsedKey[mapKey]).length;
        }
      }
      for (const flexKey of ["rules", "mappings"]) {
        if (parsedKey[flexKey] !== undefined) {
          if (!parsedKey[flexKey] || typeof parsedKey[flexKey] !== "object") {
            throw new Error(`IRB Shield fail-closed: ${keyPathLabel} '${flexKey}' must be an object or array.`);
          }
          hasRecognizedContainer = true;
          rawSourceCount += Array.isArray(parsedKey[flexKey])
            ? parsedKey[flexKey].length
            : Object.keys(parsedKey[flexKey]).length;
        }
      }
    }
    if (!hasRecognizedContainer) {
      throw new Error(
        `IRB Shield fail-closed: ${keyPathLabel} is missing a participants/entries/pseudonyms/realToPseudo/mappings container.`
      );
    }
    const explicitlyDisabled = !Array.isArray(parsedKey) && parsedKey.enabled === false;
    const irbMod = getIrbShieldCoreMod();
    const pairs = [];
    const normEntries = [];
    if (explicitlyDisabled) {
      return { entries: [], pairs: [], enabled: false };
    }
    if (irbMod && typeof irbMod.normalizePseudonymStore === "function") {
      const norm = irbMod.normalizePseudonymStore(parsedKey);
      for (const ent of norm.entries || []) {
        if (!ent || !ent.real || !ent.pseudonym) continue;
        pairs.push({ nm: ent.real, pseudo: ent.pseudonym });
        normEntries.push(ent);
      }
    } else {
      const arr = Array.isArray(parsedKey)
        ? parsedKey
        : parsedKey.participants || parsedKey.entries || parsedKey.pseudonyms || [];
      for (const ent of Array.isArray(arr) ? arr : []) {
        if (!ent || ent.enabled === false) continue;
        const pseudo = String(ent.pseudonym || ent.token || ent.code || "[Participant]").trim() || "[Participant]";
        const rawNames = [ent.real, ent.original, ent.realName, ...(Array.isArray(ent.aliases) ? ent.aliases : [])]
          .map((x) => String(x || "").trim())
          .filter((x) => x.length >= 2);
        for (const nm of rawNames) {
          pairs.push({ nm, pseudo });
          normEntries.push({ real: nm, pseudonym: pseudo, category: "person" });
        }
      }
      if (!Array.isArray(parsedKey) && parsedKey.realToPseudo && typeof parsedKey.realToPseudo === "object") {
        for (const [k, v] of Object.entries(parsedKey.realToPseudo)) {
          const nm = String(k || "").trim();
          const pseudo = String(v == null ? "" : v).trim();
          if (nm.length >= 2 && pseudo) {
            pairs.push({ nm, pseudo });
            normEntries.push({ real: nm, pseudonym: pseudo, category: "person" });
          }
        }
      }
    }
    if (rawSourceCount > 0 && pairs.length === 0) {
      throw new Error(
        `IRB Shield fail-closed: ${keyPathLabel} contains ${rawSourceCount} entry/mapping(s) but zero valid real/pseudonym identifiers.`
      );
    }
    pairs.sort((a, b) => b.nm.length - a.nm.length);
    return { entries: normEntries, pairs, enabled: pairs.length > 0 };
  }

  function escapeXmlIrb(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function getIrbShieldCoreMod() {
    if (typeof AporiaIrbShieldCore !== "undefined" && AporiaIrbShieldCore) return AporiaIrbShieldCore;
    if (typeof globalThis !== "undefined" && globalThis.AporiaIrbShieldCore) return globalThis.AporiaIrbShieldCore;
    if (typeof IrbShieldCore !== "undefined" && IrbShieldCore) return IrbShieldCore;
    return null;
  }

  function resolveProfileLocalIrbPath() {
    try {
      if (typeof Zotero !== "undefined" && Zotero && Zotero.Profile && Zotero.Profile.dir) {
        if (typeof PathUtils !== "undefined" && PathUtils && typeof PathUtils.join === "function") {
          return PathUtils.join(Zotero.Profile.dir, "aporia-irb-shield-local-only.json");
        }
        const dir = String(Zotero.Profile.dir);
        const sep = dir.includes("\\") ? "\\" : "/";
        return dir.replace(/[\\/]+$/, "") + sep + "aporia-irb-shield-local-only.json";
      }
    } catch (_) {}
    return "";
  }

  async function loadZoteroIrbScrubberFailClosed(explicitKeyPath = null, { xmlMode = false } = {}) {
    const hasExplicitArg = explicitKeyPath != null;
    const configuredKeyPath = String(
      hasExplicitArg ? explicitKeyPath : (getPref("irb.keyPath", "") || "")
    ).trim();
    const profileKeyPath = hasExplicitArg ? "" : resolveProfileLocalIrbPath();
    const mergedPairs = [];
    const mergedEntries = [];
    const seenRealLow = new Set();
    const activePaths = [];

    const mergeStoreResult = (parsedObj, label) => {
      const { entries, pairs, enabled } = parseIrbKeyPairsStrict(parsedObj, label);
      if (enabled === false) return;
      for (let i = 0; i < pairs.length; i++) {
        const p = pairs[i];
        const low = String(p.nm || "").normalize("NFC").trim().toLowerCase();
        if (!low || seenRealLow.has(low)) continue;
        seenRealLow.add(low);
        mergedPairs.push(p);
        mergedEntries.push(
          entries[i] && entries[i].real
            ? entries[i]
            : { real: p.nm, pseudonym: p.pseudo, category: "person" }
        );
      }
    };

    const loadDiskJsonFailClosed = async (filePath, mustExist) => {
      let exists = false;
      try {
        exists = await IOUtils.exists(filePath);
      } catch (err) {
        throw new Error(`IRB Shield fail-closed: cannot inspect IRB key (${(err && err.message) || err}). Aborting export/egress.`);
      }
      if (!exists) {
        if (mustExist) {
          throw new Error(`IRB Shield fail-closed: cannot load IRB key (Configured IRB key file not found: ${filePath}). Aborting export/egress.`);
        }
        return false;
      }
      let parsedKey = null;
      try {
        const rawKey = await IOUtils.readUTF8(filePath);
        parsedKey = JSON.parse(rawKey);
      } catch (err) {
        throw new Error(`IRB Shield fail-closed: cannot load IRB key (${(err && err.message) || err}). Aborting export/egress.`);
      }
      mergeStoreResult(parsedKey, filePath);
      activePaths.push(filePath);
      return true;
    };

    if (configuredKeyPath) {
      await loadDiskJsonFailClosed(configuredKeyPath, true);
    }
    if (profileKeyPath && profileKeyPath !== configuredKeyPath) {
      await loadDiskJsonFailClosed(profileKeyPath, false);
    }
    if (!hasExplicitArg && typeof Zotero !== "undefined" && Zotero && Zotero.QualitativeStudio) {
      const qs = Zotero.QualitativeStudio;
      if (typeof qs.loadIrbStore === "function") {
        let qsStore = null;
        try {
          qsStore = await qs.loadIrbStore();
        } catch (qsErr) {
          const msg = String((qsErr && qsErr.message) || qsErr);
          throw new Error(/IRB Shield fail-closed/i.test(msg) ? msg : `IRB Shield fail-closed: ${msg}`);
        }
        if (qsStore && typeof qsStore === "object" && qsStore.enabled !== false && Array.isArray(qsStore.entries) && qsStore.entries.length > 0) {
          mergeStoreResult(qsStore, "Zotero.QualitativeStudio");
          if (!activePaths.length) activePaths.push("Zotero.QualitativeStudio");
        }
      } else if (typeof qs.getIrbStoreState === "function") {
        const st = qs.getIrbStoreState();
        if (st && st.corruptError) {
          throw new Error(`IRB Shield fail-closed: ${st.corruptError}`);
        }
        if (st && st.store && st.store.enabled !== false && Array.isArray(st.store.entries) && st.store.entries.length > 0) {
          mergeStoreResult(st.store, "Zotero.QualitativeStudio");
          if (!activePaths.length) activePaths.push("Zotero.QualitativeStudio");
        }
      }
    }

    if (mergedPairs.length === 0) {
      return {
        active: false,
        keyPath: configuredKeyPath || profileKeyPath || "",
        store: null,
        pairs: [],
        scrubText: (s) => String(s == null ? "" : s),
        scrubValue: (v) => v,
      };
    }

    mergedPairs.sort((a, b) => b.nm.length - a.nm.length);
    const pairs = mergedPairs;
    const irbMod = getIrbShieldCoreMod();
    const normStore = {
      schema: "aporia-irb-shield-v1",
      enabled: true,
      entries: mergedEntries,
    };
    const escRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const makeFlexibleRx = (nm) => {
      const nfc = String(nm || "").normalize("NFC").trim();
      const rawTokens = nfc
        .split(/[\s_.\-/]+/)
        .map((t) => t.replace(/^[^A-Za-z0-9\u00C0-\u024F\u0400-\u04FF]+|[^A-Za-z0-9\u00C0-\u024F\u0400-\u04FF']+$/g, ""))
        .filter(Boolean);
      if (rawTokens.length >= 2) {
        const tokPatterns = rawTokens.map((tok) =>
          tok
            .split(/['’]+/)
            .filter(Boolean)
            .map(escRx)
            .join("['’]?")
        );
        return new RegExp(tokPatterns.join("(?:[.\\s_\\-/]+)"), "gi");
      }
      const pattern = nfc.split(/[\s_]+/).map(escRx).join("[\\s_]+");
      return new RegExp(pattern, "gi");
    };
    const scrubText = (txt) => {
      if (typeof txt !== "string" || !txt) return txt == null ? "" : String(txt);
      let out = txt.normalize("NFC");
      if (xmlMode) {
        if (irbMod && typeof irbMod.scrubTextWithShield === "function") {
          const xmlStore = {
            schema: "aporia-irb-shield-v1",
            enabled: true,
            entries: mergedEntries.map((e) => Object.assign({}, e, { pseudonym: escapeXmlIrb(e.pseudonym) })),
          };
          const res = irbMod.scrubTextWithShield(out, xmlStore, { force: true, isExternal: true });
          out = typeof res === "string" ? res : String((res && res.text) != null ? res.text : out);
        }
        for (const { nm, pseudo } of pairs) {
          const safePseudo = escapeXmlIrb(pseudo);
          const xmlEscNm = escapeXmlIrb(nm);
          if (xmlEscNm !== nm) {
            out = out.replace(makeFlexibleRx(xmlEscNm), () => safePseudo);
          }
          if (nm.includes(" ") || nm.includes("_")) {
            out = out.replace(makeFlexibleRx(nm), () => safePseudo);
          }
        }
      } else if (irbMod && typeof irbMod.scrubTextWithShield === "function" && normStore) {
        const res = irbMod.scrubTextWithShield(out, normStore, { force: true, isExternal: true });
        out = typeof res === "string" ? res : String((res && res.text) != null ? res.text : out);
      } else if (irbMod && typeof irbMod.scrubIrbText === "function" && normStore) {
        const res = irbMod.scrubIrbText(out, normStore);
        out = typeof res === "string" ? res : String((res && res.text) != null ? res.text : out);
      }
      // Guarantee post-pass for multi-word space/underscore normalization and dollar-safe replacement
      for (const { nm, pseudo } of pairs) {
        if (nm.includes(" ") || nm.includes("_") || !irbMod) {
          const safePseudo = xmlMode ? escapeXmlIrb(pseudo) : String(pseudo);
          out = out.replace(makeFlexibleRx(nm), () => safePseudo);
        }
      }
      if (irbMod && typeof irbMod.containsUnscrubbedRealEntities === "function") {
        if (irbMod.containsUnscrubbedRealEntities(out, normStore)) {
          throw new Error("IRB Shield fail-closed: unredacted participant identifier remained after scrubbing.");
        }
      } else {
        const lowerOut = out.toLowerCase();
        for (const { nm } of pairs) {
          const nfcLow = nm.normalize("NFC").toLowerCase();
          const xmlEscLow = xmlMode ? escapeXmlIrb(nm).normalize("NFC").toLowerCase() : nfcLow;
          if (lowerOut.includes(nfcLow) || (xmlMode && lowerOut.includes(xmlEscLow))) {
            throw new Error("IRB Shield fail-closed: unredacted participant identifier remained after scrubbing.");
          }
        }
      }
      return out;
    };
    const scrubValue = (val) => {
      if (typeof val === "string") return scrubText(val);
      if (Array.isArray(val)) return val.map((item) => scrubValue(item));
      if (val && typeof val === "object" && !(val instanceof Uint8Array) && !(val instanceof ArrayBuffer)) {
        const out = {};
        for (const [k, v] of Object.entries(val)) out[k] = scrubValue(v);
        return out;
      }
      return val;
    };
    return { active: true, keyPath: activePaths.join("; "), store: normStore, pairs, scrubText, scrubValue };
  }

  async function callTriageLlmWithIrbShield(cfg, prompt, opts = {}) {
    const provider = String((cfg && cfg.provider) || "").toLowerCase();
    const isCloud =
      provider !== "offline" &&
      !(provider === "openai" && isLoopbackLlmUrl(cfg && cfg.baseURL));
    if (!isCloud) {
      return TriageCore.callLLM(cfg, prompt, httpZotero, opts);
    }
    // Fail-closed IRB Pseudonym Shield before any cloud LLM egress (B2-W2-FA-65 + B3-W2-FA-03 + B6-S2-F01)
    const configuredKeyPath = String(getPref("irb.keyPath", "") || "").trim();
    const shield = await loadZoteroIrbScrubberFailClosed(configuredKeyPath || null);
    if (!shield.active) {
      return TriageCore.callLLM(cfg, prompt, httpZotero, opts);
    }
    if (prompt && Array.isArray(prompt.images) && prompt.images.length > 0) {
      throw new Error("IRB Shield fail-closed: Vision OCR page images cannot be sent to cloud AI while an IRB pseudonym key is active. Use a local Ollama/LM Studio vision model or local ocrmypdf.");
    }
    const nextPrompt =
      prompt && typeof prompt === "object"
        ? Object.assign({}, prompt, {
            system: shield.scrubText(prompt.system),
            user: shield.scrubText(prompt.user),
          })
        : prompt;
    return TriageCore.callLLM(cfg, nextPrompt, httpZotero, opts);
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

  function getPaletteSyncStatus() {
    const mode = String(getPref("palette.source", "auto") || "auto");
    const ntSlots = Zotero.TaxonomyNotetaker || hasCustomTntPrefs() ? readSlotListFromPrefix(TNT_PREF) : null;
    const tax = resolveTaxonomy();
    return TriageCore.comparePalettes(tax.slots, ntSlots, { paletteSource: mode });
  }

  function syncPaletteFromNoteTaker() {
    if (Zotero.TaxonomyNotetaker || hasCustomTntPrefs()) {
      const ntSlots = readSlotListFromPrefix(TNT_PREF);
      for (const s of ntSlots) {
        setPref(`color.${s.num}.hex`, TriageCore.validHex(s.hex, "#FFD400"));
        setPref(`color.${s.num}.name`, String(s.name || ""));
        setPref(`color.${s.num}.label`, String(s.label || ""));
      }
    }
    setPref("palette.source", "auto");
    return resolveTaxonomy();
  }

  // ── v1.10.0 Atelier Collector Themes, Milestones, Focus Chime, Presets & Playground ──

  function isAtelierUnlocked() {
    try {
      if (getPref("atelier.unlocked", false)) return true;
      if (Zotero.Prefs.get(TNT_PREF + "atelier.unlocked", true)) return true;
    } catch (_) {}
    return false;
  }

  function isAtelierThemesVisible(currentTheme = "") {
    const cur = String(currentTheme || "").toLowerCase();
    const atelierIds = Array.isArray(VisualBookCore.ATELIER_THEME_IDS)
      ? VisualBookCore.ATELIER_THEME_IDS
      : ["cyanotype", "parchment", "bauhaus", "synthwave"];
    if (atelierIds.includes(cur)) return true;
    let showPref = true;
    try {
      const v = getPref("atelier.showThemes", undefined);
      if (typeof v === "boolean") showPref = v;
      else {
        const ntV = Zotero.Prefs.get(TNT_PREF + "atelier.showThemes", true);
        if (typeof ntV === "boolean") showPref = ntV;
      }
    } catch (_) {}
    return isAtelierUnlocked() && showPref !== false;
  }

  function getVisualThemeOptions(currentTheme = "", { verbose = false } = {}) {
    const opts = [
      ["dark", verbose ? "Dark canvas" : "Dark"],
      ["light", verbose ? "Light paper canvas" : "Light"],
    ];
    if (isAtelierThemesVisible(currentTheme)) {
      opts.push(
        ["cyanotype", "📐 1890s Blueprint Cyanotype"],
        ["parchment", "📜 Illuminated Manuscript Parchment"],
        ["bauhaus", "🟥 Swiss Bauhaus Grid"],
        ["synthwave", "🌃 Obsidian Synthwave"]
      );
    }
    return opts;
  }

  function setShowAtelierThemes(show) {
    const flag = Boolean(show);
    setPref("atelier.showThemes", flag);
    try {
      Zotero.Prefs.set(TNT_PREF + "atelier.showThemes", flag, true);
    } catch (_) {}
    if (!flag) {
      const cur = String(getPref("visualBoard.theme", "dark") || "dark").toLowerCase();
      if (["cyanotype", "parchment", "bauhaus", "synthwave"].includes(cur)) {
        setPref("visualBoard.theme", "dark");
      }
    }
    return flag;
  }

  function unlockAtelierThemes({ win = null, silent = false } = {}) {
    const wasUnlocked = isAtelierUnlocked();
    setPref("atelier.unlocked", true);
    setPref("atelier.showThemes", true);
    try {
      Zotero.Prefs.set(TNT_PREF + "atelier.unlocked", true, true);
      Zotero.Prefs.set(TNT_PREF + "atelier.showThemes", true, true);
    } catch (_) {}
    if (!silent) {
      showProgressNote("✨ Epoché! Atelier Collector Themes", [
        wasUnlocked
          ? "4 Atelier Collector Visual Book Themes are active (Cyanotype · Parchment · Bauhaus · Synthwave)."
          : "Unlocked 4 museum-grade Atelier Collector Visual Book Themes across Zotero!",
      ]);
    }
    void win;
    return true;
  }

  function playStudioFocusChime({ win = null, force = false } = {}) {
    if (!force && !getPref("batch.focusChime", false)) return false;
    try {
      const w = win || Zotero.getMainWindow();
      const Ctx = w && (w.AudioContext || w.webkitAudioContext);
      if (typeof Ctx !== "function") return false;
      const ctx = new Ctx();
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const playRhodesDyad = (freqs, startOffset, durationSec, peakGain) => {
        const t0 = now + startOffset;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, t0);
        master.gain.linearRampToValueAtTime(peakGain, t0 + 0.018);
        master.gain.exponentialRampToValueAtTime(0.0008, t0 + durationSec);
        master.connect(ctx.destination);
        for (const f of freqs) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(f, t0);
          const bodyGain = ctx.createGain();
          bodyGain.gain.setValueAtTime(0.5, t0);
          osc.connect(bodyGain);
          bodyGain.connect(master);
          osc.start(t0);
          osc.stop(t0 + durationSec + 0.04);

          const tine = ctx.createOscillator();
          tine.type = "triangle";
          tine.frequency.setValueAtTime(f * 3, t0);
          const tineGain = ctx.createGain();
          tineGain.gain.setValueAtTime(0.045, t0);
          tineGain.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.095);
          tine.connect(tineGain);
          tineGain.connect(master);
          tine.start(t0);
          tine.stop(t0 + 0.12);
        }
      };
      playRhodesDyad([523.25, 783.99], 0.0, 1.05, 0.11);
      playRhodesDyad([659.25, 880.0], 0.21, 1.35, 0.12);
      if (w && typeof w.setTimeout === "function") {
        w.setTimeout(() => {
          try {
            if (typeof ctx.close === "function") ctx.close();
          } catch (_) {}
        }, 1800);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function getFocusChimeEnabled() {
    return Boolean(getPref("batch.focusChime", false));
  }

  function setFocusChimeEnabled(on, { win = null, preview = false } = {}) {
    const flag = Boolean(on);
    setPref("batch.focusChime", flag);
    if (flag && preview) {
      playStudioFocusChime({ win, force: true });
    }
    return flag;
  }

  function recordTriagedAndCheckMilestone(addedCount = 1) {
    const inc = Math.max(0, Math.floor(Number(addedCount) || 0));
    if (!inc) return null;
    const prev = Math.max(0, Math.floor(Number(getPref("milestone.totalTriaged", 0)) || 0));
    const next = prev + inc;
    setPref("milestone.totalTriaged", next);
    let shown = [];
    try {
      const parsed = JSON.parse(String(getPref("milestone.shown", "[]") || "[]"));
      if (Array.isArray(parsed)) shown = parsed;
    } catch (_) {}
    const hit =
      typeof TriageCore.resolveTriageMilestone === "function"
        ? TriageCore.resolveTriageMilestone(prev, next, shown, next)
        : null;
    if (hit && !shown.includes(hit.milestone)) {
      shown.push(hit.milestone);
      setPref("milestone.shown", JSON.stringify(shown));
    }
    if (!hit || getPref("milestone.enabled", true) === false) return null;
    return hit;
  }

  function syncPaletteAcrossSuite({ pushOwn = false } = {}) {
    const hasTnt = Boolean(Zotero.TaxonomyNotetaker || hasCustomTntPrefs());
    if (!pushOwn && String(getPref("palette.source", "auto") || "auto") === "auto" && hasTnt) {
      syncPaletteFromNoteTaker();
      return { direction: "from-notetaker", slots: resolveTaxonomy().slots };
    }
    const tax = resolveTaxonomy();
    for (const s of tax.slots || []) {
      const hex = TriageCore.validHex(s.hex, "#FFD400");
      setPref(`color.${s.num}.hex`, hex);
      setPref(`color.${s.num}.name`, String(s.name || ""));
      setPref(`color.${s.num}.label`, String(s.label || ""));
      try {
        Zotero.Prefs.set(`${TNT_PREF}color.${s.num}.hex`, hex, true);
        Zotero.Prefs.set(`${TNT_PREF}color.${s.num}.name`, String(s.name || ""), true);
        Zotero.Prefs.set(`${TNT_PREF}color.${s.num}.label`, String(s.label || ""), true);
      } catch (_) {}
    }
    return { direction: "to-notetaker", slots: tax.slots };
  }

  function getSuiteHealthStatus() {
    const ntActive = Boolean(Zotero.TaxonomyNotetaker);
    const ntVersion = Zotero.TaxonomyNotetaker?.version || "";
    const vaultName = getObsidianVaultName();
    const cfg = getLlmConfig();
    let providerSummary = "";
    if (cfg.provider === "offline") {
      providerSummary = "$0.00 Deterministic Offline (Zero Network)";
    } else if (cfg.provider === "anthropic") {
      providerSummary = `Anthropic Claude (${cfg.model})`;
    } else if (cfg.provider === "openai") {
      providerSummary = `${TriageCore.isLocalLLM(cfg) ? "Local LLM" : "OpenAI-Compatible"} (${cfg.model})`;
    } else {
      providerSummary = `Google Gemini (${cfg.model})`;
    }
    return {
      companions: [
        {
          id: "library-sentinel",
          label: "L0 · Library Sentinel",
          active: Boolean(Zotero.LibrarySentinel),
          version: Zotero.LibrarySentinel?.version || "",
          tooltip: Zotero.LibrarySentinel
            ? "Library Sentinel Layer 0 active (APA 7 case linter, preprint upgrades & duplicate audit)"
            : "Optional: install Library Sentinel for offline Zotero library hygiene",
        },
        {
          id: "notetaker",
          label: "L1 · Note-Taker",
          active: ntActive,
          version: ntVersion,
          tooltip: ntActive
            ? "Zotero Taxonomy Note-Taker active (live 9-slot semantic palette & Summary Cards)"
            : "Optional: install Zotero Taxonomy Note-Taker for Alt+1..9 note coding & ✨ Zing selection bar",
        },
        {
          id: "qualitative-studio",
          label: "L1.5 · Qualitative Studio",
          active: Boolean(Zotero.QualitativeStudio),
          version: Zotero.QualitativeStudio?.version || "",
          tooltip: Zotero.QualitativeStudio
            ? "Zotero Qualitative Studio Layer 1.5 active (CAQDAS coding, transcripts, IRR & REFI-QDA)"
            : "Optional: install Zotero Qualitative Studio for primary-data CAQDAS & IRR workflows",
        },
        {
          id: "triage",
          label: "L2 · Taxonomy Triage",
          active: true,
          version: addonVersion,
          tooltip: "Zotero Taxonomy Triage active (verbatim PDF & note triage, PDF/SVG Visual Books)",
        },
        {
          id: "constellation",
          label: "L3 · Constellation",
          active: Boolean(Zotero.TaxonomyConstellation),
          version: Zotero.TaxonomyConstellation?.version || "",
          tooltip: Zotero.TaxonomyConstellation
            ? "Zotero Taxonomy Constellation Layer 3 active (cross-corpus epistemic synthesis graph)"
            : "Optional: install Zotero Taxonomy Constellation for cross-paper synthesis & contradiction graphs",
        },
        {
          id: "evidence-loom",
          label: "L3.5 · Evidence Loom",
          active: Boolean(Zotero.EvidenceLoom),
          version: Zotero.EvidenceLoom?.version || "",
          tooltip: Zotero.EvidenceLoom
            ? "Zotero Evidence Loom Layer 3.5 active (evidence matrix, manuscript outliner & R&R traceability)"
            : "Optional: install Zotero Evidence Loom for manuscript outlining & peer-review R&R matrices",
        },
        {
          id: "citation-provenance",
          label: "L4 · Citation Provenance",
          active: Boolean(Zotero.CitationProvenance),
          version: Zotero.CitationProvenance?.version || "",
          tooltip: Zotero.CitationProvenance
            ? "Citation Provenance Layer 4 active (verbatim quote verification & retraction shield)"
            : "Optional: install Citation Provenance for Zotero quote & retraction audits",
        },
        {
          id: "atelier-organon",
          label: "L5 · Atelier Organon",
          active: Boolean(Zotero.AtelierOrganon),
          version: Zotero.AtelierOrganon?.version || "",
          tooltip: Zotero.AtelierOrganon
            ? "Zotero Atelier Organon Layer 5 active (grounded multi-model AI workbench)"
            : "Optional: install Zotero Atelier Organon for multi-model grounded research synthesis",
        },
        {
          id: "bridge",
          label: vaultName ? `Obsidian (${vaultName})` : "Obsidian Bridge",
          active: Boolean(vaultName),
          version: "",
          tooltip: vaultName
            ? `1-click Excalidraw Visual Book bridge configured for Obsidian vault "${vaultName}"`
            : "Optional: enter your Obsidian vault name below to enable 1-click Excalidraw Visual Book launching",
        },
      ],
      providerSummary,
      totalTriaged: Math.max(0, Math.floor(Number(getPref("milestone.totalTriaged", 0)) || 0)),
      atelierUnlocked: isAtelierUnlocked(),
    };
  }

  function browseDisciplinePresetsDialog(parentWin = null) {
    const w = parentWin || Zotero.getMainWindow();
    const packs = typeof TriageCore.getBuiltinDisciplinePacks === "function" ? TriageCore.getBuiltinDisciplinePacks() : [];
    if (!packs.length) return null;
    const labels = packs.map(
      (p) => `${p.icon || "📚"} ${p.title} — ${(p.slots || []).length} slots · ${(p.objectives || []).length} pre-primed objectives`
    );
    const picked = { value: 0 };
    const ok = Services.prompt.select(
      w,
      "Browse Curated Discipline Methodology Presets",
      "Select a zero-PII starter Methodology Pack (9 tailored color slots + 2 pre-primed Research Objectives):",
      labels,
      picked
    );
    if (!ok || !packs[picked.value]) return null;
    const pack = packs[picked.value];
    const slotPreview = (pack.slots || []).map((s) => `  ${s.num}. ${s.name} (${s.hex})`).join("\n");
    const objPreview = (pack.objectives || []).map((o) => `  • ${o.name}`).join("\n");
    const scopePicked = { value: 0 };
    const okScope = Services.prompt.select(
      w,
      `${pack.icon || "📚"} ${pack.title}`,
      `${pack.summary || ""}\n\n9 Semantic Slots:\n${slotPreview}\n\nPre-Primed Objectives:\n${objPreview}\n\nChoose what to import (or Cancel to leave your workspace unchanged):`,
      [
        "Import Both (Full Pack — 9 Slots + Objectives)",
        "Import Research Objectives Only",
        "Import 9-Slot Color Taxonomy Only",
      ],
      scopePicked
    );
    if (!okScope) return null;
    const scope = scopePicked.value === 1 ? "objectives" : scopePicked.value === 2 ? "palette" : "both";
    const md = TriageCore.buildDisciplinePackMarkdown(pack.id);
    const res = importFromMethodologyText(md, { scope, parentWin: w });
    if (scope !== "objectives") {
      syncPaletteAcrossSuite({ pushOwn: true });
    }
    return { pack, scope, result: res, profiles: getResearchProfiles(), taxonomy: resolveTaxonomy() };
  }

  async function launchLivePlayground(parentWin = null) {
    void parentWin;
    const zp = getActiveZoteroPaneSafe();
    const mainWin = (zp && zp.document && zp.document.defaultView) || Zotero.getMainWindow();
    const libID =
      (zp && typeof zp.getSelectedLibraryIDs === "function"
        ? zp.getSelectedLibraryIDs()?.[0]
        : zp && typeof zp.getSelectedLibraryID === "function"
        ? zp.getSelectedLibraryID()
        : null) || Zotero.Libraries.userLibraryID;
    const html =
      typeof TriageCore.buildPlaygroundSampleZoteroHTML === "function"
        ? TriageCore.buildPlaygroundSampleZoteroHTML({ taxonomy: resolveTaxonomy() })
        : "<h1>🧪 60-Second Aporia Atelier Playground</h1>";
    const note = new Zotero.Item("note");
    note.libraryID = libID;
    try {
      const col = getActiveSelectedCollection(zp);
      if (col && col.libraryID === libID) {
        note.addToCollection(col.id);
      }
    } catch (_) {}
    note.setNote(html);
    note.addTag("#taxonomy-playground");
    await note.saveTx();
    try {
      if (zp && typeof zp.selectItem === "function") {
        await zp.selectItem(note.id);
      }
      if (mainWin && typeof mainWin.focus === "function") {
        mainWin.focus();
      }
      if (
        parentWin &&
        parentWin !== mainWin &&
        parentWin.TaxonomyTriageBatch &&
        !parentWin.TaxonomyTriageBatch.getState?.()?.running &&
        typeof parentWin.close === "function"
      ) {
        parentWin.close();
      }
    } catch (_) {}
    showProgressNote("🧪 60-Second Live Playground Ready", [
      "Created & selected sample playground note (#taxonomy-playground).",
      "Try Alt+1..9 manual coding, ✨ Zing selection, 📊 Summary Card, or Alt+Shift+E!",
    ]);
    return { noteID: note.id, noteKey: note.key };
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
    notifyCommandCenterChanged("objectives-updated");
    return norm;
  }

  // ── v1.13.0 Researcher Suite Command Center State, Registry & Telemetry ───

  function onCommandCenterChange(cb) {
    if (typeof cb !== "function") return () => {};
    ccChangeListeners.add(cb);
    return () => ccChangeListeners.delete(cb);
  }

  function notifyCommandCenterChanged(reason = "") {
    const isDeadFn = (fn) => {
      try {
        return typeof Components !== "undefined" && Components.utils && typeof Components.utils.isDeadWrapper === "function" && Components.utils.isDeadWrapper(fn);
      } catch (_) {
        return false;
      }
    };
    for (const fn of [...ccChangeListeners]) {
      if (isDeadFn(fn)) {
        ccChangeListeners.delete(fn);
        continue;
      }
      try {
        fn(reason);
      } catch (e) {
        if (/dead object/i.test(String((e && e.message) || e || "")) || isDeadFn(fn)) {
          ccChangeListeners.delete(fn);
        }
      }
    }
    for (const refreshFn of [...radarRefreshHandles]) {
      if (isDeadFn(refreshFn)) {
        radarRefreshHandles.delete(refreshFn);
        continue;
      }
      try {
        refreshFn();
      } catch (e) {
        if (/dead object/i.test(String((e && e.message) || e || "")) || isDeadFn(refreshFn)) {
          radarRefreshHandles.delete(refreshFn);
        }
      }
    }
  }

  function getSuiteRegistry() {
    if (!CommandCenterCore || typeof CommandCenterCore.createSuiteRegistryAdapter !== "function") return null;
    return CommandCenterCore.createSuiteRegistryAdapter(Zotero, "ResearcherSuiteRegistry");
  }

  function registerWithSuiteRegistry() {
    const reg = getSuiteRegistry();
    if (!reg) return;
    try {
      reg.isMenuConsolidated = menuConsolidatedFn;
      reg.registerPlugin({
        id: "zotero-taxonomy-triage",
        name: "Taxonomy Triage",
        layer: 2,
        version: addonVersion,
        getHealth: () => getSuiteHealthStatus(),
        getPalette: () => resolveTaxonomy(),
        applyPalette: (slots) => applyPaletteLocally(slots),
        getAssetFolders: () => [
          String(getPref("batch.reportCollection", "📊 Triage Reports") || "📊 Triage Reports"),
          "🌌 Constellation Reports",
          "🛡️ Provenance Reports",
        ],
        stageAssetsInShareKit: (assetsOrIds, opts) => stageAssetsInShareKit(assetsOrIds, opts),
        getActions: () => [
          {
            label: "⚙️ Preferences",
            run: () => openPreferencesPane(),
          },
          {
            label: "🧪 60s Playground",
            run: (w) => launchLivePlayground(w).catch(logError),
          },
        ],
      });
    } catch (e) {
      logError(e);
    }
  }

  function unregisterFromSuiteRegistry() {
    const reg = getSuiteRegistry();
    if (!reg) return;
    try {
      if (Zotero.ResearcherSuiteRegistry && Zotero.ResearcherSuiteRegistry.isMenuConsolidated === menuConsolidatedFn) {
        delete Zotero.ResearcherSuiteRegistry.isMenuConsolidated;
      }
    } catch (_) {}
    try {
      reg.unregisterPlugin("zotero-taxonomy-triage");
    } catch (_) {}
  }

  function openPreferencesPane() {
    if (prefPaneID && Zotero.Utilities?.Internal?.openPreferences) {
      Zotero.Utilities.Internal.openPreferences(prefPaneID);
    }
  }

  function getSavedPacks() {
    try {
      const raw = JSON.parse(String(getPref("packs.json", "[]") || "[]"));
      return Array.isArray(raw) ? raw.map((p) => CommandCenterCore.normalizeStudyPack(p, { builtIn: false, origin: "saved" })).filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function setSavedPacks(packs) {
    const clean = Array.isArray(packs) ? packs.map((p) => CommandCenterCore.normalizeStudyPack(p, { builtIn: false, origin: "saved" })).filter(Boolean) : [];
    setPref("packs.json", JSON.stringify(clean));
    notifyCommandCenterChanged("packs-updated");
    return clean;
  }

  function getWorkspaceSnapshots() {
    try {
      const raw = JSON.parse(String(getPref("snapshots.json", "[]") || "[]"));
      return Array.isArray(raw) ? raw.slice(0, CommandCenterCore.MAX_SNAPSHOTS) : [];
    } catch (_) {
      return [];
    }
  }

  function setWorkspaceSnapshots(snaps) {
    const clean = Array.isArray(snaps) ? snaps.slice(0, CommandCenterCore.MAX_SNAPSHOTS) : [];
    setPref("snapshots.json", JSON.stringify(clean));
    return clean;
  }

  function getSavedPalettes() {
    try {
      const raw = JSON.parse(String(getPref("palettes.json", "[]") || "[]"));
      return Array.isArray(raw) ? raw.map((p, i) => CommandCenterCore.normalizeSavedPalette(p, i)).filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function setSavedPalettes(pals) {
    const clean = Array.isArray(pals) ? pals.map((p, i) => CommandCenterCore.normalizeSavedPalette(p, i)).filter(Boolean) : [];
    setPref("palettes.json", JSON.stringify(clean));
    notifyCommandCenterChanged("palettes-updated");
    return clean;
  }

  function getActiveStudyPackId() {
    return String(getPref("activeStudyPackId", "") || "").trim();
  }

  function setActiveStudyPackId(id) {
    setPref("activeStudyPackId", String(id || "").trim());
  }

  function getCurrentBatchDefaults() {
    return CommandCenterCore.normalizeBatchDefaults({
      enabledSlots: getEnabledSlotList(),
      layout: String(getPref("visualBoard.layout", "bento") || "bento"),
      theme: String(getPref("visualBoard.theme", "dark") || "dark"),
      outputs: {
        visualBook: getPref("visualBoard.pdfDefault", true) !== false,
        visualBookPdf: getPref("visualBoard.pdfDefault", true) !== false,
        advisorBriefHtml: Boolean(getPref("advisorBrief.default", false)),
        defenseQADeck: Boolean(getPref("defenseQA.default", false)),
        refiQdaBridge: Boolean(getPref("refiQda.default", false)),
        literatureMatrix: true,
      },
    });
  }

  function getCommandCenterWorkspaceState() {
    return {
      palette: CommandCenterCore.normalizePaletteSlots(resolveTaxonomy().slots),
      objectives: CommandCenterCore.normalizeCommandCenterObjectives(getResearchProfiles()),
      batchDefaults: getCurrentBatchDefaults(),
      activeStudyPackId: getActiveStudyPackId(),
    };
  }

  function applyPaletteLocally(slots) {
    const norm = CommandCenterCore.normalizePaletteSlots(slots);
    for (const s of norm) {
      setPref(`color.${s.num}.hex`, s.hex);
      setPref(`color.${s.num}.name`, s.name);
      setPref(`color.${s.num}.label`, s.label || "");
    }
    setPref("palette.source", "own");
    const enabledNums = norm.filter((s) => s.enabled !== false).map((s) => String(s.num));
    setPref("slots.enabled", enabledNums.length ? enabledNums.join(",") : "1,2,3,4,5,6,7,8,9");
  }

  function applyCommandCenterWorkspaceState(nextState, { syncSuite = false, reason = "" } = {}) {
    if (!nextState || typeof nextState !== "object") return;
    if (Array.isArray(nextState.palette) && nextState.palette.length) {
      applyPaletteLocally(nextState.palette);
    }
    if (Array.isArray(nextState.objectives)) {
      setResearchProfiles(nextState.objectives);
    }
    if (nextState.batchDefaults && typeof nextState.batchDefaults === "object") {
      const bd = CommandCenterCore.normalizeBatchDefaults(nextState.batchDefaults);
      setPref("slots.enabled", bd.enabledSlots.join(","));
      setPref("visualBoard.layout", bd.layout);
      setPref("visualBoard.theme", bd.theme);
      if (bd.outputs) {
        setPref("visualBoard.pdfDefault", bd.outputs.visualBookPdf !== false);
        setPref("advisorBrief.default", Boolean(bd.outputs.advisorBriefHtml));
        setPref("defenseQA.default", Boolean(bd.outputs.defenseQADeck));
        setPref("refiQda.default", Boolean(bd.outputs.refiQdaBridge));
      }
    }
    if (nextState.activeStudyPackId !== undefined) {
      setActiveStudyPackId(nextState.activeStudyPackId);
    }
    if (syncSuite) {
      broadcastPaletteToSuite(resolveTaxonomy().slots);
    }
    notifyCommandCenterChanged(reason || "workspace-state-applied");
  }

  function saveCurrentAsStudyPack({ name, description = "", version = "1.0", id = "" } = {}) {
    const ws = getCommandCenterWorkspaceState();
    const pack = CommandCenterCore.createStudyPackFromWorkspace({
      id,
      name,
      description,
      version,
      palette: ws.palette,
      objectives: ws.objectives,
      batchDefaults: ws.batchDefaults,
    });
    const next = CommandCenterCore.upsertSavedPack(getSavedPacks(), pack);
    setSavedPacks(next);
    setActiveStudyPackId(pack.id);
    return pack;
  }

  function installStudyPack(pack, scope = "full") {
    const curState = getCommandCenterWorkspaceState();
    const res = CommandCenterCore.installStudyPackWithSnapshot(curState, pack, {
      scope,
      snapshots: getWorkspaceSnapshots(),
    });
    setWorkspaceSnapshots(res.snapshots);
    applyCommandCenterWorkspaceState(res.state, {
      syncSuite: scope === "full" || scope === "palette",
      reason: `install-pack:${scope}`,
    });
    return res;
  }

  function deactivateStudyPack(pack, scope = "full") {
    const curState = getCommandCenterWorkspaceState();
    const res = CommandCenterCore.deactivateStudyPackWithSnapshot(curState, pack, {
      scope,
      snapshots: getWorkspaceSnapshots(),
    });
    setWorkspaceSnapshots(res.snapshots);
    applyCommandCenterWorkspaceState(res.state, {
      syncSuite: scope === "full" || scope === "palette",
      reason: `deactivate-pack:${scope}`,
    });
    return res;
  }

  function isConstellationChromeReachable() {
    const con = Zotero.TaxonomyConstellation;
    if (!con) return false;
    const hasLauncher =
      (con.api && typeof con.api.openConstellationWindow === "function") ||
      typeof con.openConstellationWindow === "function";
    if (!hasLauncher) return false;
    if (con.api && typeof con.api.isWindowReachable === "function") {
      try {
        if (!con.api.isWindowReachable()) return false;
      } catch (_) {
        return false;
      }
    }
    try {
      const reg = Components.classes["@mozilla.org/chrome/chrome-registry;1"].getService(
        Components.interfaces.nsIChromeRegistry
      );
      const resolved = reg.convertChromeURL(
        Services.io.newURI("chrome://taxonomy-constellation/content/constellation.xhtml")
      );
      if (!resolved || !resolved.spec) return false;
      const spec = String(resolved.spec);
      if (spec.startsWith("jar:")) {
        const innerSpec = spec.slice(4).split("!/")[0];
        if (innerSpec.startsWith("file://")) {
          const fUri = Services.io.newURI(innerSpec).QueryInterface(Components.interfaces.nsIFileURL);
          if (!fUri.file || !fUri.file.exists()) return false;
        }
      } else if (spec.startsWith("file://")) {
        const fUri = resolved.QueryInterface(Components.interfaces.nsIFileURL);
        if (!fUri.file || !fUri.file.exists()) return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function isConstellationInstalled() {
    return isConstellationChromeReachable();
  }

  function openConstellationWorkspace(parentWin = null) {
    const hostWin = Zotero.getMainWindow?.() || parentWin;
    if (!isConstellationChromeReachable()) {
      try {
        Services.prompt.alert(
          hostWin,
          "Taxonomy Constellation Unavailable",
          "Taxonomy Constellation is not currently installed, or its plugin package was removed or replaced on disk while Zotero was running. Install zotero-taxonomy-constellation.xpi via Tools → Plugins and restart Zotero."
        );
      } catch (_) {}
      return false;
    }
    const con = Zotero.TaxonomyConstellation;
    const opts = { parentWin: hostWin };
    let opened = null;
    if (con.api && typeof con.api.openConstellationWindow === "function") {
      opened = con.api.openConstellationWindow(opts);
    } else if (typeof con.openConstellationWindow === "function") {
      opened = con.openConstellationWindow(opts);
    }
    return Boolean(opened);
  }

  function restoreWorkspaceSnapshotById(snapshotId = "", { saveSafetySnapshot = true } = {}) {
    const existing = getWorkspaceSnapshots();
    let res;
    if (saveSafetySnapshot) {
      res = CommandCenterCore.restoreWorkspaceSnapshotWithSafety(
        getCommandCenterWorkspaceState(),
        existing,
        snapshotId
      );
      setWorkspaceSnapshots(res.snapshots);
    } else {
      res = CommandCenterCore.restoreWorkspaceSnapshot(existing, snapshotId);
    }
    applyCommandCenterWorkspaceState(res, { syncSuite: true, reason: "restore-snapshot" });
    return res;
  }

  function saveManualWorkspaceSnapshot(label = "") {
    const res = CommandCenterCore.pushWorkspaceSnapshot(
      getWorkspaceSnapshots(),
      getCommandCenterWorkspaceState(),
      { reason: "manual checkpoint", label: String(label || "").trim() }
    );
    setWorkspaceSnapshots(res.snapshots);
    notifyCommandCenterChanged("snapshot-saved");
    return res;
  }

  function deleteWorkspaceSnapshotById(snapshotId = "") {
    const res = CommandCenterCore.deleteWorkspaceSnapshot(getWorkspaceSnapshots(), snapshotId);
    setWorkspaceSnapshots(res.snapshots);
    notifyCommandCenterChanged("snapshot-deleted");
    return res;
  }

  function getSuitePalettePeers() {
    const peers = [];
    const seen = new Set();
    const ntActive = Boolean(Zotero.TaxonomyNotetaker || hasCustomTntPrefs());
    peers.push({
      id: "zotero-taxonomy-notetaker",
      name: "Note-Taker",
      version: Zotero.TaxonomyNotetaker?.version || "",
      installed: ntActive,
      slots: ntActive ? readSlotListFromPrefix(TNT_PREF) : null,
    });
    seen.add("zotero-taxonomy-notetaker");

    peers.push({
      id: "zotero-taxonomy-triage",
      name: "Taxonomy Triage",
      version: addonVersion,
      installed: true,
      slots: resolveTaxonomy().slots,
    });
    seen.add("zotero-taxonomy-triage");

    const conInstalled = isConstellationInstalled();
    const conObj = conInstalled ? Zotero.TaxonomyConstellation || null : null;
    peers.push({
      id: "zotero-taxonomy-constellation",
      name: "Constellation",
      version: conObj?.version || "",
      installed: conInstalled,
      slots: conObj && typeof conObj.api?.resolveTaxonomy === "function" ? conObj.api.resolveTaxonomy()?.slots : null,
    });
    seen.add("zotero-taxonomy-constellation");

    const reg = getSuiteRegistry();
    if (reg) {
      for (const entry of reg.listPlugins()) {
        if (seen.has(entry.id) || typeof entry.getPalette !== "function") continue;
        let slots = null;
        try {
          const r = entry.getPalette();
          slots = r && Array.isArray(r.slots) ? r.slots : Array.isArray(r) ? r : null;
        } catch (_) {}
        peers.push({ id: entry.id, name: entry.name, version: entry.version, installed: true, slots });
        seen.add(entry.id);
      }
    }
    return peers;
  }

  function broadcastPaletteToSuite(slots, { targetPluginId = "" } = {}) {
    const norm = CommandCenterCore.normalizePaletteSlots(slots);
    let synced = 0;
    if (!targetPluginId || targetPluginId === "zotero-taxonomy-triage") {
      applyPaletteLocally(norm);
      synced++;
    }
    if (!targetPluginId || targetPluginId === "zotero-taxonomy-notetaker") {
      if (Zotero.TaxonomyNotetaker || hasCustomTntPrefs()) {
        for (const s of norm) {
          try {
            Zotero.Prefs.set(`${TNT_PREF}color.${s.num}.hex`, s.hex, true);
            Zotero.Prefs.set(`${TNT_PREF}color.${s.num}.name`, s.name, true);
            Zotero.Prefs.set(`${TNT_PREF}color.${s.num}.label`, s.label || "", true);
          } catch (_) {}
        }
        synced++;
      }
    }
    const reg = getSuiteRegistry();
    if (reg) {
      for (const entry of reg.listPlugins()) {
        if (["zotero-taxonomy-triage", "zotero-taxonomy-notetaker"].includes(entry.id)) continue;
        if (targetPluginId && entry.id !== targetPluginId) continue;
        if (typeof entry.applyPalette === "function") {
          try {
            entry.applyPalette(norm);
            synced++;
          } catch (_) {}
        }
      }
    }
    notifyCommandCenterChanged("palette-broadcast");
    return { synced, slots: norm };
  }

  function getDetectedSuitePlugins() {
    const ntActive = Boolean(Zotero.TaxonomyNotetaker);
    const conActive = isConstellationInstalled();
    const vaultName = getObsidianVaultName();
    const reg = getSuiteRegistry();
    const regMap = new Map((reg ? reg.listPlugins() : []).map((p) => [p.id, p]));
    let conActions = [];
    if (conActive) {
      const regEntry = regMap.get("zotero-taxonomy-constellation");
      if (regEntry && typeof regEntry.getActions === "function") {
        try {
          conActions = regEntry.getActions() || [];
        } catch (_) {}
      }
      if (!conActions.length) {
        conActions = [
          { label: "🌌 Open Synthesis Canvas", run: (w) => openConstellationWorkspace(w) },
          { label: "⚙️ Preferences", run: () => Zotero.TaxonomyConstellation?.api?.openPreferencesPane?.() },
        ];
      }
    }

    const qsEntry = regMap.get("zotero-qualitative-studio") || null;
    const qsActive = Boolean(Zotero.QualitativeStudio || qsEntry);
    const elEntry = regMap.get("zotero-evidence-loom") || null;
    const elActive = Boolean(Zotero.EvidenceLoom || elEntry);
    const cpEntry = regMap.get("zotero-citation-provenance") || null;
    const cpActive = Boolean(Zotero.CitationProvenance || cpEntry);
    const senEntry = regMap.get("zotero-library-sentinel") || null;
    const senActive = Boolean(Zotero.LibrarySentinel || senEntry);
    const orgEntry = regMap.get("zotero-atelier-organon") || null;
    const orgActive = Boolean(Zotero.AtelierOrganon || orgEntry);

    const openExternal = (url) => {
      if (typeof Zotero.launchURL === "function") Zotero.launchURL(url);
    };

    const getRegActions = (entry, fallback) => {
      if (entry && typeof entry.getActions === "function") {
        try {
          const arr = entry.getActions() || [];
          if (arr.length) return arr;
        } catch (_) {}
      }
      return fallback;
    };

    const openPluginPreferencesByPluginID = (manifestPluginID, fallbackFn) => {
      try {
        const panes = Zotero.PreferencePanes?.pluginPanes || [];
        const hit = panes.find((p) => p && p.pluginID === manifestPluginID);
        if (hit && hit.id && Zotero.Utilities?.Internal?.openPreferences) {
          Zotero.Utilities.Internal.openPreferences(hit.id);
          return true;
        }
      } catch (_) {}
      if (typeof fallbackFn === "function") return Boolean(fallbackFn());
      return false;
    };

    const ensureSettingsAction = (actionsArr, manifestPluginID, fallbackFn) => {
      const list = Array.isArray(actionsArr) ? actionsArr.slice() : [];
      const hasSettings = list.some((a) => /settings|preferences/i.test(String(a && a.label || "")));
      if (!hasSettings) {
        list.push({
          label: "⚙️ Settings",
          tooltip: "Open Zotero Preferences for this plugin",
          run: () => openPluginPreferencesByPluginID(manifestPluginID, fallbackFn),
        });
      }
      return list;
    };

    const rows = [
      {
        id: "zotero-library-sentinel",
        name: "Zotero Library Sentinel",
        layer: 0,
        layerLabel: "Layer 0 · Hygiene",
        installed: senActive,
        version: senActive ? Zotero.LibrarySentinel?.version || senEntry?.version || "" : "",
        registered: senActive && regMap.has("zotero-library-sentinel"),
        description: "APA 7 sentence-casing linter, preprint→published upgrader, Living Frontier, In-Reader Citation Chaser, Tag Collision Merger & PDF Filename Linter",
        actions: senActive
          ? ensureSettingsAction(
              getRegActions(senEntry, [
                { label: "🛡️ Open Sentinel", run: (w) => (Zotero.LibrarySentinel?.openWindow || Zotero.LibrarySentinel?.api?.openSentinelWindow)?.({ parentWin: w }) },
              ]),
              "zotero-library-sentinel@asstrole",
              () => Zotero.LibrarySentinel?.openPreferencesPane?.()
            )
          : [{ label: "↗ GitHub", tooltip: "View Zotero Library Sentinel on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-library-sentinel") }],
      },
      {
        id: "zotero-taxonomy-notetaker",
        name: "Zotero Taxonomy Note-Taker",
        layer: 1,
        installed: ntActive,
        version: Zotero.TaxonomyNotetaker?.version || regMap.get("zotero-taxonomy-notetaker")?.version || "",
        registered: regMap.has("zotero-taxonomy-notetaker"),
        description: "Alt+1..9 note coding palette, Nested Tag Tree, CIE76 E-Ink normalizer, Sync Zones & Reflow/TTS drawer",
        actions: ntActive
          ? ensureSettingsAction(
              getRegActions(regMap.get("zotero-taxonomy-notetaker"), [
                { label: "🌳 Tag Tree", run: (w) => Zotero.TaxonomyNotetaker?.api?.openTagTreeWindow?.(w) },
                { label: "📊 Digest", run: (w) => (Zotero.TaxonomyNotetaker?.api?.openDigestForCollectionOrLibrary || Zotero.TaxonomyNotetaker?.api?.openDigestWindow)?.(w) },
              ]),
              "zotero-taxonomy-notetaker@asstrole",
              () => Zotero.TaxonomyNotetaker?.api?.openPreferencesPane?.()
            )
          : [{ label: "↗ GitHub", tooltip: "View Zotero Taxonomy Note-Taker on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-taxonomy-notetaker") }],
      },
      {
        id: "zotero-qualitative-studio",
        name: "Zotero Qualitative Studio",
        layer: 1.5,
        layerLabel: "Layer 1.5 · CAQDAS",
        installed: qsActive,
        version: qsActive ? Zotero.QualitativeStudio?.version || qsEntry?.version || "" : "",
        registered: qsActive && regMap.has("zotero-qualitative-studio"),
        description: "6-tab CAQDAS studio: hierarchical codebooks, waveform media transcripts, saturation matrices, triangulation, IRB Shield & REFI-QDA (.qdpx/.qdc)",
        actions: qsActive
          ? ensureSettingsAction(
              getRegActions(qsEntry, [
                { label: "🏷️ Open CAQDAS Studio", run: (w) => (Zotero.QualitativeStudio?.openWindow || Zotero.QualitativeStudio?.api?.openWindow)?.({ parentWin: w }) },
                { label: "⚖️ Triangulation", run: (w) => (Zotero.QualitativeStudio?.openWindow || Zotero.QualitativeStudio?.api?.openWindow)?.({ parentWin: w, tab: "triangulation" }) },
              ]),
              "zotero-qualitative-studio@asstrole",
              () => Zotero.QualitativeStudio?.openPreferencesPane?.()
            )
          : [{ label: "↗ GitHub", tooltip: "View Zotero Qualitative Studio on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-qualitative-studio") }],
      },
      {
        id: "zotero-taxonomy-triage",
        name: "Zotero Taxonomy Triage",
        layer: 2,
        installed: true,
        version: addonVersion,
        registered: regMap.has("zotero-taxonomy-triage"),
        description: "Verbatim PDF/EPUB/HTML/transcript triage, FSRS .apkg decks, Visual Books, Literature Matrix & REFI-QDA bridge",
        actions: [
          {
            label: "▶ Open Batch Queue",
            run: async () => {
              const sel = getSelectedItemsFallback();
              const targets = await resolveTargetPDFs(sel);
              openBatchDialog({ targets, title: `Taxonomy Triage Queue (${targets.length})` });
            },
          },
          { label: "🧪 60s Playground", run: (w) => launchLivePlayground(w).catch(logError) },
          { label: "⚙️ Settings", run: () => openPreferencesPane() },
        ],
      },
      {
        id: "zotero-taxonomy-constellation",
        name: "Zotero Taxonomy Constellation",
        layer: 3,
        installed: conActive,
        version: conActive ? Zotero.TaxonomyConstellation?.version || regMap.get("zotero-taxonomy-constellation")?.version || "" : "",
        registered: conActive && regMap.has("zotero-taxonomy-constellation"),
        description: "Cross-corpus epistemic synthesis, Swanson A-B-C bridges, Dual-Paper Dialectical Pairs, Reviewer #2 & panoramic murals",
        actions: conActive
          ? ensureSettingsAction(conActions, "zotero-taxonomy-constellation@asstrole", () => Zotero.TaxonomyConstellation?.api?.openPreferencesPane?.())
          : [{ label: "↗ GitHub", tooltip: "View Zotero Taxonomy Constellation on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-taxonomy-constellation") }],
      },
      {
        id: "zotero-evidence-loom",
        name: "Zotero Evidence Loom",
        layer: 3.5,
        layerLabel: "Layer 3.5 · Drafting",
        installed: elActive,
        version: elActive ? Zotero.EvidenceLoom?.version || elEntry?.version || "" : "",
        registered: elActive && regMap.has("zotero-evidence-loom"),
        description: "Zero-CLI manuscript outliner, live N_eff readiness gauge, R&R Point-by-Point Rebuttal Studio & pure-JS .docx/.tex/.qmd/.typ/.bib/.md compiler",
        actions: elActive
          ? ensureSettingsAction(
              getRegActions(elEntry, [
                { label: "✍️ Open Evidence Loom", run: (w) => (Zotero.EvidenceLoom?.openWindow || Zotero.EvidenceLoom?.api?.openWindow)?.({ parentWin: w }) },
                { label: "📬 R&R Rebuttal", run: (w) => (Zotero.EvidenceLoom?.openWindow || Zotero.EvidenceLoom?.api?.openWindow)?.({ parentWin: w, initialTab: "rebuttal" }) },
              ]),
              "zotero-evidence-loom@asstrole",
              () => Zotero.EvidenceLoom?.openPreferencesPane?.()
            )
          : [{ label: "↗ GitHub", tooltip: "View Zotero Evidence Loom on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-evidence-loom") }],
      },
      {
        id: "zotero-citation-provenance",
        name: "Zotero Citation Provenance",
        layer: 4,
        installed: cpActive,
        version: cpActive ? Zotero.CitationProvenance?.version || cpEntry?.version || "" : "",
        registered: cpActive && regMap.has("zotero-citation-provenance"),
        description: "Offline verbatim quote & .docx/.odt CSL_CITATION auditing, Item-Pane Provenance Shield & Retraction Watch checks",
        actions: cpActive
          ? ensureSettingsAction(
              getRegActions(cpEntry, [
                { label: "🛡️ Audit Workspace", run: (w) => Zotero.CitationProvenance?.api?.openAuditWindow?.({ parentWin: w }) },
              ]),
              "zotero-citation-provenance@asstrole",
              () => Zotero.CitationProvenance?.api?.openPreferencesPane?.()
            )
          : [{ label: "↗ GitHub", tooltip: "View Zotero Citation Provenance on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-citation-provenance") }],
      },
      {
        id: "zotero-atelier-organon",
        name: "Zotero Atelier Organon",
        layer: 5,
        layerLabel: "Layer 5 · AI",
        installed: orgActive,
        version: orgActive ? Zotero.AtelierOrganon?.version || orgEntry?.version || "" : "",
        registered: orgActive && regMap.has("zotero-atelier-organon"),
        description: "Multi-model Zotero AI Workbench & Visual Blueprint Studio grounded in selected PDFs, annotations & child notes",
        actions: orgActive
          ? ensureSettingsAction(
              getRegActions(orgEntry, [
                { label: "🧭 Open Organon", run: (w) => (Zotero.AtelierOrganon?.openWindow || Zotero.AtelierOrganon?.api?.openOrganonWindow)?.({ parentWin: w }) },
              ]),
              "zotero-atelier-organon@asstrole",
              () => Zotero.AtelierOrganon?.openPreferencesPane?.()
            )
          : [{ label: "↗ GitHub", tooltip: "View Zotero Atelier Organon on GitHub", run: () => openExternal("https://github.com/Asstrole/zotero-atelier-organon") }],
      },
      {
        id: "obsidian-bridge",
        name: vaultName ? `Obsidian Bridge (${vaultName})` : "Obsidian Bridge",
        layer: 5.5,
        installed: Boolean(vaultName),
        version: vaultName ? "configured" : "",
        registered: false,
        description: "1-click Excalidraw Visual Book handoff via obsidian:// URI (pairs with Zotero Desk, Qualitative Studio & Evidence Loom)",
        actions: [{ label: "⚙️ Configure Vault", run: () => openPreferencesPane() }],
      },
      {
        id: "aporia-atelier-mcp",
        name: "Aporia Atelier MCP Server",
        layer: 7,
        layerLabel: "MCP Bridge",
        installed: true,
        statusLabel: "✓ Loopback Ready",
        version: "1.2.0",
        registered: false,
        description:
          "Local stdlib-only MCP server (33 tools) connecting Claude, Antigravity, Cursor, VS Code & Ollama via /aporia-atelier/suite",
        actions: [
          {
            label: "↗ GitHub",
            tooltip: "View Aporia Atelier MCP Server on GitHub",
            run: () => openExternal("https://github.com/Asstrole/aporia-atelier-mcp"),
          },
        ],
      },
    ];

    const knownIds = new Set(rows.map((r) => r.id));
    for (const [id, entry] of regMap.entries()) {
      if (knownIds.has(id)) continue;
      let extraActions = [];
      if (typeof entry.getActions === "function") {
        try { extraActions = entry.getActions() || []; } catch (_) {}
      }
      rows.push({
        id: entry.id,
        name: entry.name,
        layer: entry.layer,
        installed: true,
        version: entry.version,
        registered: true,
        description: "Registered via Zotero.ResearcherSuiteRegistry",
        actions: extraActions,
      });
    }
    rows.sort((a, b) => a.layer - b.layer || a.name.localeCompare(b.name));
    return rows;
  }

  function getObsidianCompanionSuitePlugins() {
    const vaultName = getObsidianVaultName();
    const openExternal = (url) => {
      if (typeof Zotero.launchURL === "function") Zotero.launchURL(url);
    };
    const launchObsTarget = (hostWin, target, stageId, guideId) => {
      const w = hostWin || Zotero.getMainWindow?.();
      const d = w && w.document;
      const pgz =
        (w && w.AporiaPipelineGuideZotero) ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
        Zotero?.AporiaPipelineGuideZotero;
      if (pgz && typeof pgz.launchObsidianSuiteTargetFromZotero === "function") {
        pgz.launchObsidianSuiteTargetFromZotero(Zotero, w, d, target, { stageId, guideId });
      }
    };
    const specs = [
      {
        id: "obsidian-taxonomy-zotero-sync",
        name: "Obsidian Zotero Desk & Library Sentinel",
        layer: 0,
        layerLabel: "Obsidian · L0",
        target: "zotero-desk",
        stageId: "l0",
        guideId: "zotero-desk",
        repo: "https://github.com/Asstrole/obsidian-taxonomy-zotero-sync",
        description: "3-pane Obsidian Zotero browser, bidirectional localhost :23119 sync, Living Frontier & 6-lamp Library Sentinel hygiene studio",
      },
      {
        id: "obsidian-taxonomy-notetaker",
        name: "Obsidian Taxonomy Note-Taker",
        layer: 1,
        layerLabel: "Obsidian · L1",
        target: "taxonomy-notetaker",
        stageId: "l1",
        guideId: "taxonomy-notetaker",
        repo: "https://github.com/Asstrole/obsidian-taxonomy-notetaker",
        description: "Alt+1..9 9-slot Markdown & PDF highlight coding, Nested Tag Tree, CIE76 E-Ink normalizer & Template Sync Zones",
      },
      {
        id: "obsidian-qualitative-studio",
        name: "Obsidian Qualitative Studio",
        layer: 1.5,
        layerLabel: "Obsidian · L1.5",
        target: "qualitative-studio",
        stageId: "l15",
        guideId: "qualitative-studio",
        repo: "https://github.com/Asstrole/obsidian-qualitative-studio",
        description: "6-tab vault CAQDAS studio: hierarchical codebooks, waveform media transcripts, saturation matrices, triangulation, IRB Shield & REFI-QDA (.qdpx/.qdc)",
      },
      {
        id: "obsidian-taxonomy-triage",
        name: "Obsidian Taxonomy Triage",
        layer: 2,
        layerLabel: "Obsidian · L2",
        target: "command-center",
        stageId: "l2",
        guideId: "taxonomy-triage",
        repo: "https://github.com/Asstrole/obsidian-taxonomy-triage",
        description: "Verbatim PDF & Markdown triage, Research Radar, 8-tab Command Center + Package & Share console, FSRS .apkg decks, Study Chronicle & Excalidraw Visual Books",
      },
      {
        id: "obsidian-taxonomy-constellation",
        name: "Obsidian Taxonomy Constellation",
        layer: 3,
        layerLabel: "Obsidian · L3",
        target: "synthesis-matrix",
        stageId: "l3",
        guideId: "taxonomy-constellation",
        repo: "https://github.com/Asstrole/obsidian-taxonomy-constellation",
        description: "Cross-corpus epistemic graph, Synthesis Matrix (.base), Swanson A-B-C bridges, Dialectical Pairs & Toulmin stances",
      },
      {
        id: "obsidian-evidence-loom",
        name: "Obsidian Evidence Loom",
        layer: 3.5,
        layerLabel: "Obsidian · L3.5",
        target: "evidence-loom",
        stageId: "l35",
        guideId: "evidence-loom",
        repo: "https://github.com/Asstrole/obsidian-evidence-loom",
        description: "Zero-CLI vault manuscript outliner, live N_eff readiness gauge, R&R Point-by-Point Rebuttal Studio & .docx/.tex/.qmd/.typ/.bib/.md compiler",
      },
      {
        id: "obsidian-citation-provenance",
        name: "Obsidian Citation Provenance",
        layer: 4,
        layerLabel: "Obsidian · L4",
        target: "citation-provenance",
        stageId: "l4",
        guideId: "citation-provenance",
        repo: "https://github.com/Asstrole/obsidian-citation-provenance",
        description: "Offline verbatim quote & .docx/.odt citation auditing, inline diff tokens, DOI Retraction Shield & OLED certificates",
      },
      {
        id: "obsidian-atelier-organon",
        name: "Obsidian Atelier Organon",
        layer: 5,
        layerLabel: "Obsidian · L5",
        target: "atelier-organon",
        stageId: "l5-ai",
        guideId: "atelier-organon",
        repo: "https://github.com/Asstrole/obsidian-atelier-organon",
        description: "Multi-model vault AI synthesis workbench, Visual Blueprint Studio, Organon Suite Doctor (F4) & 2-Compartment Atelier Cart",
      },
      {
        id: "obsidian-vault-fleet-sync",
        name: "Obsidian Vault Fleet Sync",
        layer: 6,
        layerLabel: "Obsidian · Multi-Vault",
        target: "vault-fleet-sync",
        stageId: "l5-fleet",
        guideId: "vault-fleet-sync",
        repo: "https://github.com/Asstrole/obsidian-vault-fleet-sync",
        description: "Desktop multi-vault sync matrix for Aporia Atelier plugins, CSS snippets, hotkeys, blueprints & encrypted API keys",
      },
    ];
    return specs.map((s) => ({
      id: s.id,
      name: s.name,
      layer: s.layer,
      layerLabel: s.layerLabel,
      vaultConfigured: Boolean(vaultName),
      statusLabel: vaultName ? `✓ Bridge → ${vaultName}` : "○ Obsidian Companion",
      description: s.description,
      actions: [
        ...(vaultName
          ? [
              {
                label: "↗ Open in Obsidian",
                tooltip: `Launch ${s.name} inside Obsidian (${vaultName})`,
                run: (w) => launchObsTarget(w, s.target, s.stageId, s.guideId),
              },
            ]
          : []),
        {
          label: "↗ GitHub",
          tooltip: `View ${s.name} on GitHub`,
          run: () => openExternal(s.repo),
        },
      ],
    }));
  }

  async function scanLibraryCorpusForSaturation(libraryID = null) {
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const items = [];
    let totalPassages = 0;
    let tier1Count = 0;
    let tier2Count = 0;
    let tier3Count = 0;
    const activeTax = resolveTaxonomy();
    const hexToSlot = new Map();
    for (const s of CommandCenterCore.normalizePaletteSlots(activeTax.slots)) {
      hexToSlot.set(String(s.hex || "").toLowerCase(), String(s.num));
    }

    try {
      const warmCols = (await Zotero.Collections.getByLibrary(libID, true)) || [];
      if (Array.isArray(warmCols)) {
        cachedCollectionsByLibrary.set(libID, warmCols);
        for (const c of warmCols) {
          if (c && c.id != null) cachedCollectionById.set(c.id, c);
        }
      }
    } catch (_) {}

    try {
      const s = new Zotero.Search();
      s.libraryID = libID;
      s.addCondition("itemType", "is", "note");
      s.addCondition("tag", "is", "#ai-summary");
      const ids = (await s.search() || []).slice(0, 200);
      const fetchedNotesRaw = ids.length ? await Zotero.Items.getAsync(ids) : [];
      const fetchedNotes = Array.isArray(fetchedNotesRaw) ? fetchedNotesRaw : (fetchedNotesRaw ? [fetchedNotesRaw] : []);
      const parentIdSet = new Set();
      for (const n of fetchedNotes) {
        if (n && !n.deleted && n.parentItemID) parentIdSet.add(n.parentItemID);
      }
      const parentById = new Map();
      if (parentIdSet.size > 0) {
        const parentsRaw = await Zotero.Items.getAsync([...parentIdSet]);
        const parentsList = Array.isArray(parentsRaw) ? parentsRaw : (parentsRaw ? [parentsRaw] : []);
        for (const p of parentsList) {
          if (p && !p.deleted && p.id != null) parentById.set(p.id, p);
        }
      }
      for (const note of fetchedNotes) {
        try {
          if (!note || note.deleted) continue;
          const html = note.getNote() || "";
          const plain = stripHtmlToPlain(html);
          let parentTags = [];
          let title = plain.split("\n")[0].slice(0, 100) || note.key;
          let citekey = "";
          let year = "";
          let authors = [];
          let parentKey = note.key;
          let collectionIDs = typeof note.getCollections === "function" ? note.getCollections() || [] : [];
          let parentRef = null;
          if (note.parentItemID) {
            const parent = parentById.get(note.parentItemID) || await Zotero.Items.getAsync(note.parentItemID);
            if (parent && !parent.deleted) {
              parentRef = parent;
              parentKey = parent.key || parentKey;
              title = parent.getField?.("title") || title;
              parentTags = (parent.getTags?.() || []).map((t) => String(t.tag || ""));
              citekey = extractParentCitekey(parent);
              year = extractParentYear(parent);
              try {
                authors = (parent.getCreators?.() || [])
                  .map((c) => String(c.lastName || c.name || "").trim())
                  .filter(Boolean);
              } catch (_) {}
              if (typeof parent.getCollections === "function") {
                collectionIDs = [...new Set([...collectionIDs, ...(parent.getCollections() || [])])];
              }
            }
          }
          if (!citekey && authors.length) {
            const slugAuth = authors[0].toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 18);
            if (slugAuth) citekey = `${slugAuth}${year || ""}`;
          }
          const noteTags = (note.getTags?.() || []).map((t) => String(t.tag || ""));
          const allTags = [...new Set([...parentTags, ...noteTags])];
          const isT1 = allTags.some((t) => /triage-tier-1/i.test(t));
          const isT2 = !isT1 && allTags.some((t) => /triage-tier-2/i.test(t));
          const isT3 = !isT1 && !isT2 && allTags.some((t) => /triage-tier-3/i.test(t));
          if (isT1) tier1Count++;
          else if (isT2) tier2Count++;
          else if (isT3) tier3Count++;

          const slotCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
          const highlights = [];
          const slot2Quotes = [];
          const slot7Quotes = [];
          const dsRe = /data-tnt-slot=["']([1-9])["']/gi;
          let dm;
          while ((dm = dsRe.exec(html)) !== null) {
            slotCounts[dm[1]] += 1;
          }
          const bqFullRe = /<blockquote[^>]*border-left[^"']*?(#[0-9a-f]{6})[^>]*>([\s\S]*?)<\/blockquote>/gi;
          let bm;
          while ((bm = bqFullRe.exec(html)) !== null) {
            const sn = hexToSlot.get(bm[1].toLowerCase());
            if (sn) {
              slotCounts[sn] += 1;
              const innerPlain = stripHtmlToPlain(bm[2] || "").replace(/\s+/g, " ").trim();
              const qm = /[“"]([^”"]{12,420})[”"]/.exec(innerPlain);
              const pgM = /\bpp?\.?\s*([0-9ivxlcdm\-–]+)\b/i.exec(innerPlain);
              const qTxt = qm ? qm[1].trim() : innerPlain.slice(0, 260);
              const pg = pgM ? pgM[1] : "";
              if (qTxt) {
                highlights.push({ slot: sn, pageLabel: pg, text: qTxt });
                if (sn === "2" && slot2Quotes.length < 8) slot2Quotes.push({ page: pg, quote: qTxt });
                if (sn === "7" && slot7Quotes.length < 8) slot7Quotes.push({ page: pg, quote: qTxt });
              }
            }
          }

          const quotes = [];
          const qRe = /[“"]([^”"\n]{20,300})[”"]/g;
          let m;
          while ((m = qRe.exec(plain)) !== null && quotes.length < 30) quotes.push(m[1]);
          const slotSum = Object.values(slotCounts).reduce((a, b) => a + b, 0);
          const effPassages = Math.max(quotes.length, slotSum);
          totalPassages += effPassages;

          const modStr = String(note.dateModified || note.dateAdded || "");
          const dateM = /(20\d{2}-\d{2}-\d{2})/.exec(modStr);
          const dateISO = dateM ? dateM[1] : "";
          const mtime = modStr ? Date.parse(modStr.replace(" ", "T") + (modStr.includes("T") ? "" : "Z")) || 0 : 0;
          let auditHealth = "";
          const audM = /self-audit[:\s]+(healthy|passed|clean|warn|warning|needs review)/i.exec(plain);
          if (audM) auditHealth = audM[1];

          items.push({
            id: note.parentItemID ? String(note.parentItemID) : note.key,
            itemKey: citekey ? `@${citekey}` : parentKey,
            parentKey,
            zoteroItemKey: parentKey,
            libraryID: libID,
            parentItemID: note.parentItemID || null,
            noteID: note.id,
            collectionIDs,
            title,
            citekey,
            year,
            authors,
            tags: allTags,
            readingTier: isT1 ? "tier1" : isT2 ? "tier2" : isT3 ? "tier3" : "",
            dateISO,
            mtime,
            slotCounts,
            auditHealth,
            passageCount: effPassages,
            text: plain.slice(0, 6000),
            passages: quotes,
            highlights,
            slot2Quotes,
            slot7Quotes,
          });
          void parentRef;
        } catch (_) {}
      }
    } catch (_) {}

    lastCorpusSaturationItems = items;
    lastCorpusSaturationLibraryID = libID;
    if (Zotero.TaxonomyTriage && Zotero.TaxonomyTriage.api) {
      Zotero.TaxonomyTriage.api._lastCorpusItems = items;
    }
    const saturation = CommandCenterCore.computeObjectiveSaturation(getResearchProfiles(), items);
    return {
      items,
      saturation,
      corpusStats: {
        paperCount: items.length,
        passageCount: totalPassages,
        tier1Count,
        tier2Count,
        tier3Count,
      },
    };
  }

  const ZOTERO_GENERATED_ASSET_TAGS = [
    "#ai-visual-board-pdf",
    "#ai-visual-board",
    "#ai-advisor-brief-html",
    "#ai-defense-qa-md",
    "#ai-defense-qa-tsv",
    "#ai-defense-qa-apkg",
    "#ai-summary",
    "#triage-report",
    "#constellation-report",
    "#citation-provenance",
    "#provenance-certificate",
    "#notebooklm-synthesis",
    "#notebooklm-packet",
    "#notebooklm-prompt",
    "#analytics-chart",
    "🎨 Visual Book",
  ];

  async function scanZoteroResearchAssets(libraryID = null) {
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const itemById = new Map();
    const collectionHintById = new Map();

    // 1. Scan target report collections (📊 Triage Reports, 🌌 Constellation Reports, plus registry folders)
    const targetColNames = new Set([
      "📊 Triage Reports",
      String(getPref("batch.reportCollection", "📊 Triage Reports") || "📊 Triage Reports").trim(),
      "🌌 Constellation Reports",
    ]);
    const reg = getSuiteRegistry();
    if (reg && typeof reg.listAssetFolders === "function") {
      try {
        for (const f of reg.listAssetFolders()) {
          if (f && f.path) targetColNames.add(String(f.path).trim());
        }
      } catch (_) {}
    }

    try {
      const cols = (await Zotero.Collections.getByLibrary(libID, true)) || [];
      if (Array.isArray(cols)) {
        cachedCollectionsByLibrary.set(libID, cols);
        for (const c of cols) {
          if (c && c.id != null) cachedCollectionById.set(c.id, c);
        }
      }
      for (const col of cols) {
        if (!col || !col.name) continue;
        const cName = String(col.name).trim();
        const matchesCol =
          targetColNames.has(cName) ||
          /triage\s+reports|constellation\s+reports|provenance\s+reports/i.test(cName);
        if (!matchesCol) continue;
        const children = col.getChildItems ? col.getChildItems() : [];
        for (const it of children || []) {
          if (!it || it.deleted) continue;
          if (!it.isNote() && !it.isAttachment()) continue;
          itemById.set(it.id, it);
          collectionHintById.set(it.id, cName);
        }
      }
    } catch (_) {}

    // 2. Scan library items carrying suite output tags
    for (const tag of ZOTERO_GENERATED_ASSET_TAGS) {
      try {
        const s = new Zotero.Search();
        s.libraryID = libID;
        s.addCondition("tag", "is", tag);
        const ids = ((await s.search()) || []).slice(0, 300).filter((id) => !itemById.has(id));
        if (ids.length) {
          const batchRaw = await Zotero.Items.getAsync(ids);
          const batchItems = Array.isArray(batchRaw) ? batchRaw : (batchRaw ? [batchRaw] : []);
          for (const it of batchItems) {
            if (!it || it.deleted) continue;
            if (!it.isNote() && !it.isAttachment()) continue;
            itemById.set(it.id, it);
          }
        }
      } catch (_) {}
    }

    const parentCache = new Map();
    const getParentInfo = async (parentId) => {
      if (!parentId) return null;
      if (parentCache.has(parentId)) return parentCache.get(parentId);
      let info = null;
      try {
        const p = await Zotero.Items.getAsync(parentId);
        if (p && !p.deleted) {
          info = {
            id: p.id,
            key: p.key,
            title: String(p.getField?.("title") || p.key || "").trim(),
            date: String(p.getField?.("year") || p.getField?.("date") || "").trim(),
            tags: (p.getTags?.() || []).map((t) => String(t.tag || "")),
          };
        }
      } catch (_) {}
      parentCache.set(parentId, info);
      return info;
    };

    const rawAssets = [];
    for (const [id, item] of itemById.entries()) {
      try {
        const itemTags = (item.getTags?.() || []).map((t) => String(t.tag || ""));
        const isNote = item.isNote();
        const isAtt = item.isAttachment();
        const parentInfo = item.parentItemID ? await getParentInfo(item.parentItemID) : null;
        const colName = collectionHintById.get(id) || "";

        let title = "";
        let fileName = "";
        let filePath = "";
        let ext = "";
        let sizeBytes = 0;

        if (isAtt) {
          let attFn = "";
          try {
            attFn = typeof item.attachmentFilename === "string" ? item.attachmentFilename : "";
          } catch (_) {
            const rawAttPath = typeof item.attachmentPath === "string" ? item.attachmentPath : "";
            if (rawAttPath) {
              attFn = rawAttPath.replace(/^(?:attachments|storage):/i, "").split(/[/\\]/).filter(Boolean).pop() || "";
            }
          }
          title = String(item.getField?.("title") || attFn || item.key || "").trim();
          fileName = String(attFn || title || item.key || "").trim();
          try {
            filePath = (await item.getFilePathAsync()) || "";
            if (filePath) {
              const stat = await IOUtils.stat(filePath);
              if (stat && Number.isFinite(Number(stat.size))) sizeBytes = Number(stat.size);
            }
          } catch (_) {}
          const lowName = (fileName || filePath || title).toLowerCase();
          if (lowName.endsWith(".excalidraw.md")) ext = ".excalidraw.md";
          else if (/\.(pdf|svg|html|htm|md|csv|tsv|qdpx|qdc|zip)$/i.test(lowName)) {
            ext = lowName.slice(lowName.lastIndexOf("."));
          } else {
            const ct = String(item.attachmentContentType || "").toLowerCase();
            if (ct.includes("pdf")) ext = ".pdf";
            else if (ct.includes("svg")) ext = ".svg";
            else if (ct.includes("html")) ext = ".html";
            else if (ct.includes("tab-separated")) ext = ".tsv";
            else if (ct.includes("csv")) ext = ".csv";
            else if (ct.includes("markdown")) ext = ".md";
          }
          if (fileName && ext && !fileName.toLowerCase().endsWith(ext)) {
            fileName = `${fileName}${ext}`;
          }
        } else if (isNote) {
          const noteHtml = item.getNote() || "";
          const firstLine = stripHtmlToPlain(noteHtml).split(/\r?\n/).find((ln) => ln.trim()) || item.key;
          title = String(item.getNoteTitle?.() || firstLine || item.key).trim().slice(0, 120);
          fileName = `${title}.html`;
          ext = ".html";
          sizeBytes = noteHtml.length;
        }

        const modStr = String(item.dateModified || item.dateAdded || "");
        const dateM = /(20\d{2}-\d{2}-\d{2})/.exec(modStr);
        const dateISO = dateM ? dateM[1] : "";
        const mtime = modStr ? Date.parse(modStr.replace(" ", "T") + (modStr.includes("T") ? "" : "Z")) || 0 : 0;

        const classified = CommandCenterCore.classifyResearchAsset({
          id: `zitem_${item.id}`,
          itemID: item.id,
          itemKey: item.key,
          itemKind: isNote ? "note" : "attachment",
          hasLocalFile: Boolean(filePath),
          filePath,
          parentItemID: item.parentItemID || null,
          parentTitle: parentInfo ? parentInfo.title : "",
          parentDate: parentInfo ? parentInfo.date : "",
          collection: colName,
          title,
          fileName,
          ext,
          sizeBytes,
          mtime,
          dateISO,
          tags: itemTags,
        });

        if (!classified.isSuiteAsset) continue;
        if (
          typeof CommandCenterCore.isIrbLocalOnlyPath === "function" &&
          CommandCenterCore.isIrbLocalOnlyPath(classified.filePath || classified.fileName || classified.title || "")
        ) {
          continue;
        }
        const ledgerMap = getRunLedgerIndex();
        const ledgerKey = getZoteroLedgerKey(item, parentInfo);
        const ledgerArr = Array.isArray(ledgerMap[ledgerKey]) ? ledgerMap[ledgerKey] : [];
        classified.runCount = ledgerArr.length;
        classified.latestRunVersion = ledgerArr.length ? ledgerArr[ledgerArr.length - 1].version || `v${ledgerArr.length}` : "";
        classified.latestRunTier = ledgerArr.length ? ledgerArr[ledgerArr.length - 1].modelTier || "bulk" : "";
        rawAssets.push(classified);
      } catch (_) {}
    }

    const seenRawAssetIds = new Set(rawAssets.map((a) => String(a && a.id)));
    try {
      const uCart = Zotero && Zotero.AporiaShareKitCart;
      const uItems = uCart
        ? typeof uCart.getItems === "function"
          ? uCart.getItems()
          : Array.isArray(uCart.items)
          ? uCart.items
          : []
        : [];
      if (uItems.length) {
        const todayISO = new Date().toISOString().slice(0, 10);
        for (const uIt of uItems) {
          if (!uIt || isDead(uIt) || !uIt.id) continue;
          const sid = String(uIt.id);
          stagedShareAssetIds.add(sid);
          if (seenRawAssetIds.has(sid)) {
            const existing = rawAssets.find((a) => a && String(a.id) === sid);
            if (existing) {
              existing.fromGlobalCart = true;
              if (uIt.stageId && !existing.stageId) existing.stageId = uIt.stageId;
            }
            continue;
          }
          if (!externalStagedShareAssets.has(sid)) {
            const safeExt = String(uIt.ext || ".md").startsWith(".") ? String(uIt.ext || ".md") : `.${uIt.ext}`;
            const safeText = String(uIt.content || "");
            const safeFn = String(uIt.fileName || `${sid}${safeExt}`);
            if (typeof CommandCenterCore.isIrbLocalOnlyPath === "function" && CommandCenterCore.isIrbLocalOnlyPath(safeFn)) continue;
            const classified = CommandCenterCore.classifyResearchAsset({
              id: sid,
              itemKind: "virtual",
              hasLocalFile: false,
              filePath: "",
              collection: String(uIt.sourceLabel || "Global Cart Staged"),
              title: String(uIt.title || uIt.fileName || sid),
              fileName: safeFn,
              ext: safeExt,
              sizeBytes: Number(uIt.sizeBytes) || safeText.length,
              mtime: Number(uIt.stagedAt) || Date.now(),
              dateISO: todayISO,
              tags: Array.isArray(uIt.tags) ? [...uIt.tags] : ["#aporia-staged"],
            });
            classified.isSuiteAsset = true;
            classified.fromGlobalCart = true;
            classified.stageId = uIt.stageId || "";
            classified.virtualTextContent = safeText;
            externalStagedShareAssets.set(sid, classified);
          }
        }
      }
    } catch (_) {}

    for (const extAsset of externalStagedShareAssets.values()) {
      if (extAsset && extAsset.id && !seenRawAssetIds.has(String(extAsset.id))) {
        seenRawAssetIds.add(String(extAsset.id));
        rawAssets.push(extAsset);
      }
    }

    return CommandCenterCore.detectSupersededAssets(rawAssets);
  }

  async function selectZoteroAsset(itemID) {
    const zp = getActiveZoteroPaneSafe();
    if (zp && typeof zp.selectItem === "function") {
      await zp.selectItem(Number(itemID), true);
      const paneWin = zp.document?.defaultView || Zotero.getMainWindow?.();
      if (paneWin && typeof paneWin.focus === "function") paneWin.focus();
      return true;
    }
    return false;
  }

  async function openZoteroUriInProcess(rawUri) {
    const uri = String(rawUri || "").trim();
    if (!/^zotero:\/\//i.test(uri)) return false;
    try {
      const m = uri.match(/^zotero:\/\/(open-pdf|select)\/(library|groups\/(\d+))\/items\/([A-Z0-9]+)(?:\?([^#]*))?/i);
      if (!m) return false;
      const mode = m[1].toLowerCase();
      const groupID = m[3] ? Number(m[3]) : null;
      const itemKey = m[4];
      const qs = m[5] || "";
      let libID = Zotero.Libraries.userLibraryID;
      if (groupID && Zotero.Groups?.getLibraryIDFromGroupID) {
        const gLib = Zotero.Groups.getLibraryIDFromGroupID(groupID);
        if (gLib) libID = gLib;
      }
      const item = await Zotero.Items.getByLibraryAndKeyAsync(libID, itemKey);
      if (!item || item.deleted) return false;
      if (mode === "open-pdf" && Zotero.Reader && typeof Zotero.Reader.open === "function") {
        const params = new URLSearchParams(qs);
        const annKey = params.get("annotation") || "";
        const pageNum = Number(params.get("page"));
        const location = annKey
          ? { annotationKey: annKey }
          : Number.isFinite(pageNum) && pageNum >= 1
          ? { pageIndex: Math.max(0, Math.floor(pageNum) - 1) }
          : undefined;
        const reader = await Zotero.Reader.open(item.id, location, { openInBackground: false });
        if (reader && typeof reader.navigate === "function" && location) {
          try { await reader.navigate(location); } catch (_) {}
        }
        Zotero.getMainWindow()?.focus?.();
        return true;
      }
      const zp = getActiveZoteroPaneSafe();
      if (zp && typeof zp.selectItem === "function") {
        await zp.selectItem(item.id);
        (zp.document?.defaultView || Zotero.getMainWindow?.())?.focus?.();
        return true;
      }
    } catch (e) {
      logError(e);
    }
    return false;
  }

  async function openZoteroAsset(itemID, opts = {}) {
    const openInWin = Boolean(opts && opts.openInWindow);
    const pgz = Zotero.AporiaPipelineGuideZotero || null;
    const item = await Zotero.Items.getAsync(Number(itemID));
    if (!item || item.deleted) return false;
    if (item.isAttachment()) {
      const filePath = await item.getFilePathAsync();
      if (filePath) {
        const isPdf = /\.pdf$/i.test(filePath) || String(item.attachmentContentType || "").includes("pdf");
        if (isPdf) {
          if (openInWin && pgz && typeof pgz.openZoteroPdfTarget === "function") {
            return await pgz.openZoteroPdfTarget(item.id, { openInWindow: true });
          }
          if (Zotero.Reader && typeof Zotero.Reader.open === "function") {
            await Zotero.Reader.open(item.id, undefined, openInWin ? { openInWindow: true } : undefined);
            return true;
          }
        }
        Zotero.launchFile(filePath);
        return true;
      }
      const url = item.getField?.("url");
      if (url) {
        if (/^zotero:\/\//i.test(String(url).trim())) {
          return await openZoteroUriInProcess(url);
        }
        if (typeof Zotero.launchURL === "function") {
          Zotero.launchURL(url);
          return true;
        }
      }
      return selectZoteroAsset(item.id);
    }
    if (item.isNote()) {
      if (openInWin) {
        if (pgz && typeof pgz.openZoteroNoteTarget === "function") {
          return await pgz.openZoteroNoteTarget(item.id, { openInWindow: true });
        }
        const zp = getActiveZoteroPaneSafe();
        if (zp && typeof zp.openNoteWindow === "function") {
          zp.openNoteWindow(item.id);
          return true;
        }
      }
      await selectZoteroAsset(item.id);
      if (openInWin) return true;
      const zp = getActiveZoteroPaneSafe();
      if (zp && typeof zp.openNoteWindow === "function" && opts && opts.openNoteDialog) {
        zp.openNoteWindow(item.id);
      }
      return true;
    }
    return selectZoteroAsset(item.id);
  }

  async function revealZoteroAssetFile(itemID) {
    const item = await Zotero.Items.getAsync(Number(itemID));
    if (!item || item.deleted || !item.isAttachment()) return false;
    const filePath = await item.getFilePathAsync();
    if (!filePath) return false;
    try {
      const nsFile = Zotero.File.pathToFile(filePath);
      if (nsFile && nsFile.exists()) {
        nsFile.reveal();
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function bundleAndShareZoteroAssetsViaPicker(win, assets, { scopeName = "Zotero Research Delivery" } = {}) {
    const shield = await loadZoteroIrbScrubberFailClosed();
    const list = Array.isArray(assets) ? assets : [];
    const prepared = [];
    const textAssetExts = new Set([".md", ".excalidraw.md", ".txt", ".csv", ".tsv", ".html", ".htm", ".svg", ".json", ".qdc", ".base", ".tex", ".qmd", ".typ", ".bib", ".xml"]);
    let omittedBinaries = 0;
    for (const a of list) {
      if (!a || !a.itemID) continue;
      const item = await Zotero.Items.getAsync(Number(a.itemID));
      if (!item || item.deleted) continue;
      if (item.isAttachment()) {
        const filePath = await item.getFilePathAsync();
        if (!filePath) continue;
        if (
          typeof CommandCenterCore.isIrbLocalOnlyPath === "function" &&
          CommandCenterCore.isIrbLocalOnlyPath(filePath || a.filePath || a.fileName || "")
        ) {
          continue;
        }
        let fileExists = false;
        if (typeof IOUtils !== "undefined" && typeof IOUtils.exists === "function") {
          try {
            fileExists = Boolean(await IOUtils.exists(filePath));
          } catch (_) {
            fileExists = false;
          }
        }
        if (!fileExists) continue;
        let attFn = "";
        try {
          attFn = typeof item.attachmentFilename === "string" ? item.attachmentFilename : "";
        } catch (_) {
          const rawAttPath = typeof item.attachmentPath === "string" ? item.attachmentPath : "";
          if (rawAttPath) {
            attFn = rawAttPath.replace(/^(?:attachments|storage):/i, "").split(/[/\\]/).filter(Boolean).pop() || "";
          }
        }
        const rawName = a.fileName || attFn || `${item.key}${a.ext || ""}`;
        const extMatch = /\.[^.]+$/.exec(rawName.toLowerCase());
        const extLow = String(a.ext || (extMatch ? extMatch[0] : "")).toLowerCase();
        if (shield.active) {
          if (!textAssetExts.has(extLow)) {
            omittedBinaries++;
            continue;
          }
          try {
            const rawTxt = await IOUtils.readUTF8(filePath);
            prepared.push(Object.assign({}, shield.scrubValue(a), { name: shield.scrubText(rawName), data: shield.scrubText(rawTxt) }));
          } catch (readErr) {
            if (/IRB Shield fail-closed/i.test(String(readErr && readErr.message))) throw readErr;
            log(`Skipping unreadable attachment ${item.key}: ${(readErr && readErr.message) || readErr}`);
          }
        } else {
          let bytes = null;
          try {
            bytes = await IOUtils.read(filePath);
          } catch (readErr) {
            log(`Skipping unreadable attachment ${item.key}: ${(readErr && readErr.message) || readErr}`);
            continue;
          }
          prepared.push(Object.assign({}, a, { name: rawName, data: bytes }));
        }
      } else if (item.isNote()) {
        const rawHtml = item.getNote() || "";
        const sanitized = sanitizeNoteHtmlAllowlist(rawHtml, win && win.document ? win.document : null);
        const safeHtml = shield.active ? shield.scrubText(sanitized) : sanitized;
        const safeTitle = shield.active ? shield.scrubText(a.title || "Zotero Note") : (a.title || "Zotero Note");
        const safeName = `${TriageCore.sanitizeFileName(shield.active ? shield.scrubText(a.title || item.key) : (a.title || item.key))}.html`;
        const wrapped = [
          "<!DOCTYPE html>",
          '<html lang="en"><head><meta charset="utf-8"/>',
          `<title>${TriageCore.escapeHtml(safeTitle)}</title>`,
          "<style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;max-width:920px;margin:28px auto;padding:0 18px;line-height:1.55;color:#1e293b;}blockquote{margin:10px 0;padding:8px 12px;border-radius:6px;}</style>",
          `</head><body>${safeHtml}</body></html>`,
        ].join("\n");
        prepared.push(Object.assign({}, shield.active ? shield.scrubValue(a) : a, { name: safeName, data: wrapped }));
      }
    }
    if (!prepared.length) {
      throw new Error(
        omittedBinaries > 0
          ? `IRB Shield omitted ${omittedBinaries} binary attachment(s) and no scrubbable text assets remained.`
          : "No readable Zotero attachments or notes selected."
      );
    }
    const safeScope = shield.active ? shield.scrubText(scopeName) : scopeName;
    const dateISO = new Date().toISOString().slice(0, 10);
    const bundle = CommandCenterCore.buildAssetDeliveryBundle(prepared, {
      scopeName: safeScope,
      dateISO,
      triageCore: TriageCore,
    });
    const outName = shield.active ? shield.scrubText(bundle.fileName) : bundle.fileName;
    const savedPath = await saveBinaryFileViaPicker(win, outName, bundle.zipBytes, {
      title: "Export Research Asset Delivery Bundle (.zip)",
      filterLabel: "Delivery Bundle (*.zip)",
      filterMask: "*.zip",
    });
    return savedPath ? { path: savedPath, bundle, irbOmittedBinaries: omittedBinaries } : null;
  }

  async function trashZoteroResearchAssets(assets) {
    const list = Array.isArray(assets) ? assets : [];
    const allowedTagSet = new Set(ZOTERO_GENERATED_ASSET_TAGS.map((t) => t.toLowerCase()));
    let trashedCount = 0;
    let skippedReadOnly = 0;
    for (const a of list) {
      if (!a || !a.itemID) continue;
      const item = await Zotero.Items.getAsync(Number(a.itemID));
      if (!item || item.deleted) continue;
      const caps = inspectZoteroLibraryCapabilities(item.libraryID);
      if (caps && caps.editable === false) {
        skippedReadOnly++;
        continue;
      }
      // Strict safety guard: NEVER touch regular parent items, source PDFs, or annotations!
      if (!item.isNote() && !item.isAttachment()) continue;
      const tags = (item.getTags?.() || []).map((t) => String(t.tag || "").toLowerCase());
      const hasGeneratedTag = tags.some((t) => allowedTagSet.has(t));
      const inReportCol = Boolean(a.collection && /triage\s+reports|constellation\s+reports|provenance\s+reports/i.test(a.collection));
      if (!hasGeneratedTag && !inReportCol) continue;
      if (item.isAttachment() && isSourcePDFAttachment(item) && !hasGeneratedTag) continue;
      item.deleted = true;
      await item.saveTx();
      trashedCount++;
    }
    return { trashedCount, skippedReadOnly };
  }

  async function exportTriageAnalyticsViaPicker(
    win,
    stats,
    {
      format = "svg",
      theme = "dark",
      scopeName = "Zotero Library",
      chartId = "",
      bucket = "auto",
      irrResult = null,
      constellation = null,
      libraryID = null,
      indexInLibrary = true,
    } = {}
  ) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const tax = resolveTaxonomy();
    const safeScope = TriageCore.sanitizeFileName(scopeName || "Zotero Library");
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);

    let savedPath = null;
    if (chartId) {
      const cid = CommandCenterCore.normalizeAnalyticsChartId(chartId);
      if (format === "pdf") {
        const shield = await loadZoteroIrbScrubberFailClosed();
        const pdfRes = CommandCenterCore.renderAnalyticsChartPDF(cid, shield.active ? shield.scrubValue(stats) : stats, {
          taxonomy: shield.active ? shield.scrubValue(tax) : tax,
          theme,
          scopeName: shield.active ? shield.scrubText(scopeName || "") : scopeName,
          dateISO,
          bucket,
          irrResult: shield.active ? shield.scrubValue(irrResult) : irrResult,
          constellation: shield.active ? shield.scrubValue(constellation) : constellation,
          irbScrubber: shield.active ? (txt) => shield.scrubText(txt) : null,
        });
        savedPath = await saveBinaryFileViaPicker(win, shield.active ? shield.scrubText(pdfRes.fileName) : pdfRes.fileName, pdfRes.bytes, {
          title: `Export ${pdfRes.title} (.pdf)`,
          filterLabel: "Vector PDF Poster (*.pdf)",
          filterMask: "*.pdf",
        });
      } else if (format === "html") {
        const html = CommandCenterCore.renderAnalyticsBriefHTML(stats, {
          activeChartId: cid,
          taxonomy: tax,
          title: "OLED Research Progress Brief",
          scopeName,
          dateISO,
          irrResult,
          constellation,
        });
        savedPath = await saveTextFileViaPicker(win, `OLED Progress Brief — ${safeScope} (${dateISO}).html`, html, {
          title: "Export OLED Progress Brief (.html)",
          filterLabel: "HTML Report (*.html)",
          filterMask: "*.html",
        });
      } else {
        const svgRes = CommandCenterCore.renderAnalyticsChartSVG(cid, stats, {
          taxonomy: tax,
          theme,
          scopeName,
          dateISO,
          bucket,
          irrResult,
          constellation,
        });
        savedPath = await saveTextFileViaPicker(win, svgRes.fileName, svgRes.svg, {
          title: `Export ${svgRes.title} (.svg)`,
          filterLabel: "Vector SVG (*.svg)",
          filterMask: "*.svg",
        });
      }

      // Respect P13 Group `filesEditable` (`caps.canAttachFiles`) preflight before indexing attachment in Zotero!
      if (savedPath && indexInLibrary && caps.canAttachFiles && Zotero.Attachments?.importFromFile) {
        try {
          const colName = String(getPref("batch.reportCollection", "📊 Triage Reports") || "📊 Triage Reports").trim();
          const col = colName ? await findOrCreateCollectionByName(libID, colName) : null;
          const att = await Zotero.Attachments.importFromFile({
            file: savedPath,
            libraryID: libID,
            collections: col ? [col.id] : [],
          });
          if (att) {
            att.addTag("#analytics-chart");
            att.addTag("#taxonomy-triage");
            if (caps.isGroup) att.addTag(CommandCenterCore.formatCoderTag(getCoderId()));
            await att.saveTx();
          }
        } catch (e) {
          logError(e);
        }
      }
      return savedPath;
    }

    if (format === "html") {
      const html = CommandCenterCore.renderTriageAnalyticsHTML(stats, {
        taxonomy: tax,
        title: "Corpus Triage Progress Report",
        scopeName,
        dateISO,
      });
      return saveTextFileViaPicker(win, `Triage Analytics — ${safeScope} (${dateISO}).html`, html, {
        title: "Export Advisor Progress Report (.html)",
        filterLabel: "HTML Report (*.html)",
        filterMask: "*.html",
      });
    }
    const svgRes = CommandCenterCore.renderTriageAnalyticsSVG(stats, {
      taxonomy: tax,
      theme,
      title: "Corpus Triage Analytics",
      scopeName,
      dateISO,
    });
    return saveTextFileViaPicker(win, `Triage Analytics — ${safeScope} (${dateISO}).svg`, svgRes.svg, {
      title: "Export Corpus Triage Analytics (.svg)",
      filterLabel: "Vector SVG (*.svg)",
      filterMask: "*.svg",
    });
  }

  // ── v1.17.0 Live Constellation Context, NotebookLM Studio & Handyman's Workbench (Zotero 7) ──

  function getActiveAnalyticsChartId() {
    return CommandCenterCore.normalizeAnalyticsChartId(getPref("analytics.activeChartId", "coding_balance"));
  }

  function setActiveAnalyticsChartId(chartId) {
    const id = CommandCenterCore.normalizeAnalyticsChartId(chartId);
    setPref("analytics.activeChartId", id);
    return id;
  }

  function getAnalyticsVelocityBucket() {
    return String(getPref("analytics.velocityBucket", "auto") || "auto");
  }

  function setAnalyticsVelocityBucket(bkt) {
    const clean = ["auto", "daily", "weekly"].includes(String(bkt)) ? String(bkt) : "auto";
    setPref("analytics.velocityBucket", clean);
    return clean;
  }

  function getLiveConstellationContext(libraryID = null) {
    const conAddon = Zotero.TaxonomyConstellation || null;
    const empty = {
      installed: Boolean(conAddon),
      available: false,
      isDemo: false,
      clashes: [],
      bridges: [],
      gaps: [],
      clusters: [],
    };
    try {
      const conWin = Services.wm.getMostRecentWindow("tct-constellation-window");
      const uiState = conWin && !isDead(conWin) && conWin.TaxonomyConstellationUI?.getState
        ? conWin.TaxonomyConstellationUI.getState()
        : conWin && !isDead(conWin) && conWin.TaxonomyConstellationUI?.state
        ? conWin.TaxonomyConstellationUI.state
        : null;
      if (uiState && uiState.offlineGraph && uiState.corpus && !uiState.corpus.isDemo) {
        const srcById = new Map((uiState.corpus.sources || []).map((s) => [s.sourceId, s]));
        const atomById = new Map((uiState.corpus.atoms || []).map((a) => [a.atomId, a]));
        const labelFor = (sid) => {
          const s = srcById.get(sid);
          return s ? String(s.citekey || s.displayAuthorYear || s.title || sid).replace(/^@+/, "") : String(sid || "");
        };
        const pageFor = (aid) => {
          const a = aid ? atomById.get(aid) : null;
          return a && a.pageLabel ? String(a.pageLabel) : "";
        };
        const clashes = [];
        const bridges = [];
        const gaps = [];
        for (const e of uiState.offlineGraph.discoveryEdges || []) {
          const entry = {
            citekeyA: labelFor(e.sourceA),
            citekeyB: labelFor(e.sourceB),
            pageA: pageFor(e.atomA),
            pageB: pageFor(e.atomB),
            sharedConcept: String(e.pivotB || ""),
            summary: String(e.summary || e.rationale || e.pivotB || ""),
          };
          if (e.kind === "contradicts" || e.kind === "friction") clashes.push(entry);
          else if (e.kind === "swanson-abc") bridges.push(entry);
          else if (e.kind === "gap-resolved" || e.kind === "gap-partial") {
            gaps.push({ citekey: entry.citekeyA, page: entry.pageA, summary: entry.summary });
          }
        }
        const clusters = (uiState.offlineGraph.communities || []).map((c, idx) => {
          const memberIds = Array.isArray(c.memberIds) ? c.memberIds : Array.isArray(c.sourceIds) ? c.sourceIds : [];
          return {
            id: String(c.communityId !== undefined ? c.communityId : idx + 1),
            label: String(c.label || `Cluster ${idx + 1}`),
            citekeys: memberIds.map(labelFor).filter(Boolean),
          };
        });
        return {
          installed: true,
          available: true,
          isDemo: false,
          clashes,
          bridges,
          gaps,
          clusters,
        };
      }
    } catch (_) {}
    void libraryID;
    return empty;
  }

  function getNotebookLMLedgers() {
    try {
      const raw = JSON.parse(String(getPref("notebooklm.ledgers", "[]") || "[]"));
      const list = Array.isArray(raw)
        ? raw.map((l, idx) => CommandCenterCore.normalizeNotebookLMLedger(l, idx))
        : [];
      if (list.length) return list;
    } catch (_) {}
    return [
      CommandCenterCore.normalizeNotebookLMLedger({
        notebookId: "primary-zotero-notebook",
        label: "Primary Zotero Study Notebook",
        url: "",
      }),
    ];
  }

  function getActiveNotebookLMLedger() {
    const list = getNotebookLMLedgers();
    const wanted = String(getPref("notebooklm.activeLedgerId", "") || "").trim();
    return list.find((l) => l.notebookId === wanted) || list[0];
  }

  function setActiveNotebookLMLedgerId(notebookId) {
    setPref("notebooklm.activeLedgerId", String(notebookId || "").trim());
  }

  function upsertNotebookLMLedger(partial) {
    const list = getNotebookLMLedgers();
    const norm = CommandCenterCore.normalizeNotebookLMLedger(partial, list.length);
    const idx = list.findIndex((l) => l.notebookId === norm.notebookId);
    if (idx >= 0) list[idx] = norm;
    else list.push(norm);
    setPref("notebooklm.ledgers", JSON.stringify(list));
    setActiveNotebookLMLedgerId(norm.notebookId);
    return norm;
  }

  function markActiveNotebookLMLedgerSynced(items) {
    const active = getActiveNotebookLMLedger();
    const stamped = CommandCenterCore.recordNotebookLMSync(active, items);
    return upsertNotebookLMLedger(stamped);
  }

  function listZoteroNotebookLMScopes(assets = [], libraryID = null, constellation = null) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    const items = Array.isArray(lastCorpusSaturationItems) ? lastCorpusSaturationItems : [];
    const scopes = [{ key: "all", label: `${caps.libraryName || "Zotero Library"} (${items.length})` }];

    try {
      let cols = cachedCollectionsByLibrary.get(libID);
      if (!Array.isArray(cols)) {
        const rawCols = Zotero.Collections.getByLibrary(libID, true);
        if (rawCols && typeof rawCols.then === "function") {
          rawCols
            .then((resolved) => {
              if (Array.isArray(resolved)) {
                cachedCollectionsByLibrary.set(libID, resolved);
                for (const c of resolved) {
                  if (c && c.id != null) cachedCollectionById.set(c.id, c);
                }
              }
            })
            .catch(() => {});
          cols = [];
        } else {
          cols = Array.isArray(rawCols) ? rawCols : [];
          cachedCollectionsByLibrary.set(libID, cols);
          for (const c of cols) {
            if (c && c.id != null) cachedCollectionById.set(c.id, c);
          }
        }
      }
      for (const col of cols.slice(0, 60)) {
        if (!col || !col.name) continue;
        const cnt = items.filter((it) => Array.isArray(it.collectionIDs) && it.collectionIDs.includes(col.id)).length;
        if (cnt > 0 || col.id === getSelectedCollectionInfo().collectionID) {
          scopes.push({ key: `col:${col.id}`, label: `Collection: ${col.name} (${cnt})` });
        }
      }
    } catch (_) {}

    const runs = CommandCenterCore.groupAssetsByStudyRun(Array.isArray(assets) ? assets : []).filter((r) => r.scopeName);
    const seenRuns = new Set();
    for (const r of runs.slice(0, 20)) {
      const sk = r.scopeName.trim();
      if (!sk || seenRuns.has(sk.toLowerCase())) continue;
      seenRuns.add(sk.toLowerCase());
      scopes.push({ key: `run:${sk}`, label: `Study Run: ${sk}` });
    }

    const con = constellation || getLiveConstellationContext(libID);
    for (const cl of con.clusters || []) {
      scopes.push({ key: `cluster:${cl.id}`, label: `Constellation: ${cl.label} (${(cl.citekeys || []).length})` });
    }
    return scopes;
  }

  function resolveZoteroNotebookLMScopeSync(scopeKey = "all", libraryID = null, constellation = null) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    const allItems = Array.isArray(lastCorpusSaturationItems) ? lastCorpusSaturationItems : [];
    const key = String(scopeKey || "all");
    let filtered = allItems;
    let scopeName = caps.libraryName || "Zotero Library";
    let collectionID = null;

    if (key.startsWith("col:")) {
      const cid = Number(key.slice(4));
      collectionID = Number.isFinite(cid) ? cid : null;
      let col = collectionID ? cachedCollectionById.get(collectionID) || null : null;
      if (!col && collectionID) {
        try {
          col = Zotero.Collections.get ? Zotero.Collections.get(collectionID) : null;
        } catch (_) {
          col = null;
        }
        if (col && col.id != null) cachedCollectionById.set(col.id, col);
      }
      scopeName = col && col.name ? String(col.name) : "Zotero Collection";
      filtered = allItems.filter((it) => Array.isArray(it.collectionIDs) && it.collectionIDs.includes(collectionID));
    } else if (key.startsWith("run:")) {
      const runName = key.slice(4);
      scopeName = runName;
      const low = runName.toLowerCase();
      const hits = allItems.filter(
        (it) =>
          String(it.title || "").toLowerCase().includes(low) ||
          (it.tags || []).some((t) => String(t).toLowerCase().includes(low))
      );
      filtered = hits.length ? hits : allItems;
    } else if (key.startsWith("cluster:")) {
      const clId = key.slice(8);
      const con = constellation || getLiveConstellationContext(libID);
      const cl = (con.clusters || []).find((c) => String(c.id) === clId);
      if (cl) {
        scopeName = cl.label;
        const ckSet = new Set((cl.citekeys || []).map((c) => c.toLowerCase()));
        filtered = allItems.filter((it) => it.citekey && ckSet.has(String(it.citekey).toLowerCase()));
      }
    }

    const citekeyMap = {};
    const slot2Limitations = [];
    const slot7Gaps = [];
    for (const it of allItems) {
      if (it.citekey && it.parentKey) citekeyMap[it.citekey] = it.parentKey;
    }
    for (const it of filtered) {
      const ck = String(it.citekey || it.parentKey || "source").replace(/^@+/, "");
      for (const q of it.slot2Quotes || []) {
        if (slot2Limitations.length < 12) slot2Limitations.push({ citekey: ck, page: q.page, quote: q.quote });
      }
      for (const q of it.slot7Quotes || []) {
        if (slot7Gaps.length < 12) slot7Gaps.push({ citekey: ck, page: q.page, quote: q.quote });
      }
    }

    return {
      scopeName,
      collectionID,
      libraryID: libID,
      libraryPrefix: zoteroLibraryLinkPrefix(libID),
      caps,
      items: filtered,
      citekeyMap,
      slot2Limitations,
      slot7Gaps,
    };
  }

  async function listZoteroNotebookLMScopesAsync(assets = [], libraryID = null, constellation = null) {
    const libID = libraryID || getSelectedLibraryID();
    try {
      const cols = (await Zotero.Collections.getByLibrary(libID, true)) || [];
      if (Array.isArray(cols)) {
        cachedCollectionsByLibrary.set(libID, cols);
        for (const c of cols) {
          if (c && c.id != null) cachedCollectionById.set(c.id, c);
        }
      }
    } catch (_) {}
    return listZoteroNotebookLMScopes(assets, libID, constellation);
  }

  async function resolveZoteroNotebookLMScopeAsync(scopeKey = "all", libraryID = null, constellation = null) {
    const key = String(scopeKey || "all");
    if (key.startsWith("col:")) {
      const cid = Number(key.slice(4));
      if (Number.isFinite(cid) && Zotero.Collections && typeof Zotero.Collections.getAsync === "function") {
        try {
          const col = await Zotero.Collections.getAsync(cid);
          if (col && col.id != null) cachedCollectionById.set(col.id, col);
        } catch (_) {}
      }
    }
    return resolveZoteroNotebookLMScopeSync(scopeKey, libraryID, constellation);
  }

  async function exportNotebookLMPacketViaPicker(win, compiled) {
    const shield = await loadZoteroIrbScrubberFailClosed();
    if (compiled && Array.isArray(compiled.bundles) && compiled.bundles.length > 1) {
      let firstSaved = "";
      for (const b of compiled.bundles) {
        const fname = shield.active
          ? shield.scrubText(b.fileName || `NotebookLM_Bundle_${b.index}.md`)
          : (b.fileName || `NotebookLM_Bundle_${b.index}.md`);
        const body = shield.active ? shield.scrubText(b.markdown || "") : (b.markdown || "");
        const saved = await saveTextFileViaPicker(win, fname, body, {
          title: `Export NotebookLM Bundle ${b.index}/${b.total} (.md)`,
          filterLabel: "Markdown Packet (*.md)",
          filterMask: "*.md",
        });
        if (!saved) break;
        if (!firstSaved) firstSaved = saved;
      }
      return firstSaved;
    }
    const fname = shield.active
      ? shield.scrubText(compiled.fileName || "NotebookLM_Packet.md")
      : (compiled.fileName || "NotebookLM_Packet.md");
    const body = shield.active ? shield.scrubText(compiled.markdown || "") : (compiled.markdown || "");
    return saveTextFileViaPicker(win, fname, body, {
      title: "Export Citation-Anchored NotebookLM Packet (.md)",
      filterLabel: "Markdown Packet (*.md)",
      filterMask: "*.md",
    });
  }

  async function hydrateZoteroItemsForFullTextNotebookLM(items = []) {
    const out = [];
    for (const raw of Array.isArray(items) ? items : []) {
      if (!raw || typeof raw !== "object") continue;
      const cloned = Object.assign({}, raw);
      if (!cloned.fullText && !Array.isArray(cloned.pages) && raw.itemID && Zotero?.Items) {
        try {
          const item = await Zotero.Items.getAsync(raw.itemID);
          const parent = item?.isRegularItem?.() ? item : (item?.parentID ? await Zotero.Items.getAsync(item.parentID) : item);
          if (parent) {
            const attIds = parent.getAttachments ? (parent.getAttachments() || []) : [];
            for (const aid of attIds) {
              const att = await Zotero.Items.getAsync(aid);
              if (!att || att.deleted) continue;
              if (att.isPDFAttachment?.() && Zotero.PDFWorker?.getFullText) {
                try {
                  const ft = await Zotero.PDFWorker.getFullText(att.id);
                  const ftText = typeof ft === "string" ? ft : (ft && typeof ft.text === "string" ? ft.text : "");
                  if (ftText.trim()) {
                    cloned.fullText = ftText;
                    break;
                  }
                } catch (_) {}
              }
            }
            if (parent.getNotes && (!Array.isArray(cloned.notes) || !cloned.notes.length)) {
              const noteIds = parent.getNotes() || [];
              const noteRows = [];
              for (const nid of noteIds.slice(0, 12)) {
                const nItem = await Zotero.Items.getAsync(nid);
                if (!nItem || nItem.deleted) continue;
                const html = nItem.getNote ? String(nItem.getNote() || "") : "";
                if (!html) continue;
                noteRows.push({
                  key: nItem.key || String(nid),
                  dateModified: nItem.dateModified || "",
                  text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
                });
              }
              if (noteRows.length) cloned.notes = noteRows;
            }
          }
        } catch (_) {}
      }
      out.push(cloned);
    }
    return out;
  }

  async function extractModalityPages(att) {
    if (!att) throw new Error("Target attachment missing.");
    const ctype = String(att.attachmentContentType || "").toLowerCase();
    let fp = "";
    try {
      fp = (typeof att.getFilePathAsync === "function" ? await att.getFilePathAsync() : "") || "";
    } catch (_) {}
    let attFn = "";
    try {
      attFn = typeof att.attachmentFilename === "string" ? att.attachmentFilename : "";
    } catch (_) {
      const rawAttPath = typeof att.attachmentPath === "string" ? att.attachmentPath : "";
      if (rawAttPath) {
        attFn = rawAttPath.replace(/^(?:attachments|storage):/i, "").split(/[/\\]/).filter(Boolean).pop() || "";
      }
    }
    const lowPath = String(fp || attFn || "").toLowerCase();
    const isEpub = ctype === "application/epub+zip" || lowPath.endsWith(".epub");
    const isHtml = ctype === "text/html" || lowPath.endsWith(".html") || lowPath.endsWith(".htm");
    const isTranscript = lowPath.endsWith(".vtt") || lowPath.endsWith(".srt") || lowPath.endsWith(".json");
    if (!isEpub && !isHtml && !isTranscript) {
      return null;
    }
    if (!fp || typeof IOUtils === "undefined") {
      throw new Error("Local file path or IOUtils unavailable for non-PDF attachment.");
    }
    if (isEpub) {
      const bytes = await IOUtils.read(fp);
      const res = TriageCore.extractPagesFromEpubBytes(bytes);
      return res.pages;
    }
    const text = await IOUtils.readUTF8(fp);
    if (isHtml) {
      return TriageCore.extractPagesFromHtmlSnapshot(text, { title: att.getField ? att.getField("title") : "" }).pages;
    }
    return TriageCore.extractPagesFromTranscript(text, { title: att.getField ? att.getField("title") : "" }).pages;
  }

  async function runScannedPdfFallbackIfNeeded(att, pages, { cfg = null, onStage = null, isCancelled = null } = {}) {
    if (TriageCore.hasExtractableText(pages).hasText) return pages;
    const mode = String(getPref("scannedPdf.fallback", "skip") || "skip").toLowerCase();
    if (mode === "skip") return pages;
    const scan = TriageCore.detectScannedPdfPages(pages);
    if (!scan.isScannedDoc) return pages;

    if (mode === "ocrmypdf" && typeof IOUtils !== "undefined" && typeof Zotero.Utilities?.Internal?.exec === "function") {
      const fp = typeof att.getFilePathAsync === "function" ? await att.getFilePathAsync() : "";
      if (fp) {
        const stamp = `${att.key || Date.now()}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
        const baseTmp = (typeof Zotero.getTempDirectory === "function" && Zotero.getTempDirectory()?.path) || PathUtils.tempDir;
        const tmpDir = PathUtils.join(baseTmp, `tpt_ocr_${stamp}`);
        const tmpOut = PathUtils.join(tmpDir, "ocr_out.pdf");
        const tmpTxt = PathUtils.join(tmpDir, "ocr_out.txt");
        try {
          await IOUtils.makeDirectory(tmpDir, { ignoreExisting: true, permissions: 0o700 });
          try {
            if (typeof IOUtils.setPermissions === "function") await IOUtils.setPermissions(tmpDir, 0o700);
          } catch (_) {}
          if (typeof onStage === "function") onStage("ocr");
          const bin = String(getPref("ocr.binaryPath", "ocrmypdf") || "ocrmypdf").trim() || "ocrmypdf";
          const args = TriageCore.buildOcrMyPdfArgs(fp, tmpOut, {
            language: String(getPref("ocr.language", "eng") || "eng"),
            sidecarPath: tmpTxt,
          });
          await Zotero.Utilities.Internal.exec(bin, args);
          if (await IOUtils.exists(tmpTxt)) {
            const ft = await IOUtils.readUTF8(tmpTxt);
            if (typeof ft === "string" && ft.trim()) {
              const ocrBlocks = ft.split("\f").map((t, i) => ({ label: String(i + 1), text: t.trim() })).filter((b) => b.text);
              if (ocrBlocks.length) return TriageCore.buildSyntheticPagesFromBlocks(ocrBlocks, { modality: "pdf-ocrmypdf" });
            }
          }
        } catch (e) {
          log(`ocrmypdf fallback unavailable: ${e.message || e}`);
        } finally {
          try { await IOUtils.remove(tmpOut, { ignoreAbsent: true }); } catch (_) {}
          try { await IOUtils.remove(tmpTxt, { ignoreAbsent: true }); } catch (_) {}
          try { await IOUtils.remove(tmpDir, { recursive: true, ignoreAbsent: true }); } catch (_) {}
        }
      }
    }
    if (mode === "vision" && cfg) {
      const mainWin = Zotero.getMainWindow();
      const prevTabID = mainWin?.Zotero_Tabs?.selectedID || null;
      let reader = (Zotero.Reader._readers || []).find((r) => r.itemID === att.id && !r._isTabClosed);
      let openedByUs = false;
      try {
        if (typeof onStage === "function") onStage("ocr-vision");
        if (!reader) {
          openedByUs = true;
          const opened = await Zotero.Reader.open(att.id, null, { openInBackground: false });
          reader = opened || await waitUntil(
            () => (Zotero.Reader._readers || []).find((r) => r.itemID === att.id && !r._isTabClosed),
            20000,
            100
          );
        }
        if (reader) {
          await waitUntil(() => reader._internalReader?._primaryView?.initializedPromise, 20000, 100);
          await reader._internalReader._primaryView.initializedPromise;
          const pdfDoc = await waitUntil(() => {
            const pv = reader._internalReader?._primaryView;
            const win = pv?._iframeWindow;
            if (!win) return null;
            return win.wrappedJSObject?.PDFViewerApplication?.pdfDocument || win.PDFViewerApplication?.pdfDocument || null;
          }, 20000, 100);
          const contentWin = reader._internalReader?._primaryView?._iframeWindow;
          if (pdfDoc && contentWin?.document) {
            const targetIdxs = scan.lowTextPages.slice(0, 12);
            const ocrPages = [];
            for (let i = 0; i < targetIdxs.length; i += 4) {
              if (typeof isCancelled === "function" && isCancelled()) throw new Error("Triage cancelled");
              const batch = targetIdxs.slice(i, i + 4);
              const specs = [];
              for (const pIdx of batch) {
                const page = await pdfDoc.getPage(pIdx + 1);
                const vp = page.getViewport({ scale: 1.5 });
                const canvas = contentWin.document.createElement("canvas");
                canvas.width = Math.max(1, Math.floor(vp.width));
                canvas.height = Math.max(1, Math.floor(vp.height));
                await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
                specs.push({ pageIndex: pIdx, pageNumber: pIdx + 1, dataUrl: canvas.toDataURL("image/jpeg", 0.82) });
              }
              const prompt = TriageCore.buildVisionOcrPrompt(specs, { sourceLanguage: String(getPref("ocr.language", "auto") || "auto") });
              const raw = await callTriageLlmWithIrbShield(cfg, prompt, { isCancelled, sleep: zoteroSleep });
              ocrPages.push(...TriageCore.parseVisionOcrResponse(raw, specs));
            }
            if (ocrPages.length) return ocrPages;
          }
        }
      } catch (e) {
        if (typeof isCancelled === "function" && isCancelled()) throw e;
        log(`Vision OCR fallback unavailable: ${e.message || e}`);
      } finally {
        if (openedByUs && getPref("closeReaderAfter", true) && reader?.tabID) {
          try {
            mainWin?.Zotero_Tabs?.close?.(reader.tabID);
            if (prevTabID) mainWin?.Zotero_Tabs?.select?.(prevTabID);
          } catch (_) {}
        }
      }
    }
    return pages;
  }

  async function exportNotebookLMPromptViaPicker(win, promptText, { templateId = "audio_debate", scopeName = "Study Corpus" } = {}) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const fname = `NotebookLM Prompt ${templateId} — ${TriageCore.sanitizeFileName(scopeName)} (${dateISO}).md`;
    return saveTextFileViaPicker(win, fname, promptText, {
      title: "Save Grounded NotebookLM Prompt (.md)",
      filterLabel: "Markdown Prompt (*.md)",
      filterMask: "*.md",
    });
  }

  async function exportAllNotebookLMPromptsViaPicker(win, prompts = [], { scopeName = "Study Corpus" } = {}) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const valid = (Array.isArray(prompts) ? prompts : []).filter((p) => p && p.text);
    const sections = valid.map((p, idx) =>
      [
        `## ${idx + 1}. ${p.label || p.id}`,
        p.description ? `> ${p.description}` : "",
        "",
        "```text",
        String(p.text || "").trim(),
        "```",
        "",
      ]
        .filter((ln, i, arr) => !(ln === "" && arr[i - 1] === ""))
        .join("\n")
    );
    const md = [
      `# 📚 NotebookLM All ${valid.length} Grounded Prompts — ${scopeName}`,
      "",
      `Generated ${dateISO} by Aporia Atelier Command Center.`,
      "",
      ...sections,
    ].join("\n");
    const fname = `NotebookLM All ${valid.length} Prompts — ${TriageCore.sanitizeFileName(scopeName)} (${dateISO}).md`;
    return saveTextFileViaPicker(win, fname, md, {
      title: `Save All ${valid.length} Grounded NotebookLM Prompts (.md)`,
      filterLabel: "Markdown Prompts (*.md)",
      filterMask: "*.md",
    });
  }

  async function saveNotebookLMSynthesisAsZoteroNote(
    rawText,
    {
      title = "NotebookLM Grounded Synthesis",
      notebookLabel = "",
      templateId = "",
      scopeName = "",
      libraryID = null,
      collectionID = null,
      citekeyMap = null,
      win = null,
    } = {}
  ) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    const libPrefix = zoteroLibraryLinkPrefix(libID);
    const dateISO = new Date().toISOString().slice(0, 10);
    const resolved = CommandCenterCore.resolveNotebookLMSynthesisMarkdown(rawText, {
      platform: "zotero",
      libraryPrefix: libPrefix,
      citekeyMap: citekeyMap || resolveZoteroNotebookLMScopeSync("all", libID).citekeyMap,
      title,
      notebookLabel,
      templateId,
      scopeName,
      dateISO,
    });

    // Respect P13 Read-Only Group capability preflight: fall back to local Markdown file export if library forbids notes
    if (!caps.canWriteNotes) {
      const fallbackPath = await saveTextFileViaPicker(
        win,
        `NotebookLM Synthesis — ${TriageCore.sanitizeFileName(title)} (${dateISO}).md`,
        resolved.markdown,
        {
          title: "Read-Only Zotero Group: Save NotebookLM Synthesis Locally (.md)",
          filterLabel: "Markdown Synthesis (*.md)",
          filterMask: "*.md",
        }
      );
      return {
        savedAsNote: false,
        localPath: fallbackPath,
        resolved,
      };
    }

    const note = new Zotero.Item("note");
    note.libraryID = libID;
    note.setNote(resolved.zoteroHtml);
    note.addTag("#notebooklm-synthesis");
    note.addTag("#taxonomy-triage");
    if (caps.isGroup) {
      note.addTag(CommandCenterCore.formatCoderTag(ensureCoderIdConfirmed(win)));
    }
    if (collectionID) {
      note.addToCollection(collectionID);
    } else {
      const colName = String(getPref("batch.reportCollection", "📊 Triage Reports") || "📊 Triage Reports").trim();
      if (colName) {
        try {
          const col = await findOrCreateCollectionByName(libID, colName);
          if (col) note.addToCollection(col.id);
        } catch (_) {}
      }
    }
    await note.saveTx();
    return {
      savedAsNote: true,
      noteID: note.id,
      noteKey: note.key,
      resolved,
    };
  }

  function getHandymanShowMottos() {
    return getPref("handyman.showMottos", true) !== false;
  }

  function setHandymanShowMottos(show) {
    const flag = Boolean(show);
    setPref("handyman.showMottos", flag);
    return flag;
  }

  function getHandymanMottoIndex() {
    return Math.max(0, Math.floor(Number(getPref("handyman.mottoIndex", 0)) || 0));
  }

  function setHandymanMottoIndex(idx) {
    const next = Math.abs(Math.floor(Number(idx) || 0)) % CommandCenterCore.HANDYMAN_MOTTOS.length;
    setPref("handyman.mottoIndex", next);
    return next;
  }

  async function runZoteroHandymanSweep(libraryID = null, cachedAssets = null) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    const assets = Array.isArray(cachedAssets) ? cachedAssets : await scanZoteroResearchAssets(libID);
    const ledgerMap = getRunLedgerIndex();
    const scannedNotes = [];
    let totalFoundNotes = 0;
    let truncated = false;
    const MAX_ZOT_NOTES_PER_TAG = 1000;

    for (const tag of ["#ai-summary", "#notebooklm-synthesis", "#obsidian-lit-note", "#zotero-desk"]) {
      try {
        const s = new Zotero.Search();
        s.libraryID = libID;
        s.addCondition("itemType", "is", "note");
        s.addCondition("tag", "is", tag);
        const ids = (await s.search()) || [];
        totalFoundNotes += ids.length;
        if (ids.length > MAX_ZOT_NOTES_PER_TAG) truncated = true;
        for (const id of ids.slice(0, MAX_ZOT_NOTES_PER_TAG)) {
          const note = await Zotero.Items.getAsync(id);
          if (!note || note.deleted) continue;
          const html = note.getNote() || "";
          const parent = note.parentItemID ? await Zotero.Items.getAsync(note.parentItemID) : null;
          const label = parent
            ? `${String(parent.getField?.("title") || parent.key).slice(0, 70)} (${tag})`
            : String(note.getNoteTitle?.() || stripHtmlToPlain(html).split("\n")[0] || note.key).slice(0, 80);
          const ledgerKey = getZoteroLedgerKey(note, parent);
          const hasIndexLedger = Array.isArray(ledgerMap[ledgerKey]) && ledgerMap[ledgerKey].length > 0;
          const hasInlineLedger = CommandCenterCore.parseRunLedgerBlock(html).length > 0;

          scannedNotes.push({
            id: `znote_${note.id}`,
            itemID: note.id,
            itemKey: note.key,
            kind: "zotero-note",
            isZoteroSummaryNote: tag === "#ai-summary",
            hasLedger: hasIndexLedger || hasInlineLedger,
            title: label,
            html,
            isGroup: Boolean(caps.isGroup),
            groupId: String(caps.groupID || caps.groupId || ""),
          });
        }
      } catch (_) {}
    }

    const profiles = getResearchProfiles();
    const driftedObjectives = profiles
      .filter((p) => p && !p.archived && CommandCenterCore.isObjectiveDrifted(p))
      .map((p) => ({
        id: p.id,
        name: p.name,
        itemID: p.zoteroNoteID || null,
        missingFile: false,
      }));

    let localApiEnabled = true;
    let localHttpPort = 23119;
    try {
      const rawLa = Zotero.Prefs?.get?.("httpServer.localAPI.enabled");
      localApiEnabled = Boolean(rawLa !== undefined ? rawLa : Zotero.Prefs?.get?.("extensions.zotero.httpServer.localAPI.enabled", true));
      const p = Number(Zotero.Prefs?.get?.("httpServer.port")) || Number(Zotero.Prefs?.get?.("extensions.zotero.httpServer.port")) || Number(Zotero.Server?.port) || 23119;
      if (Number.isFinite(p) && p > 0) localHttpPort = p;
    } catch (_) {}
    const writeEndpointRegistered = Boolean(Zotero.Server?.Endpoints?.["/aporia-atelier/sync-write"]);
    const suiteEndpointRegistered = Boolean(Zotero.Server?.Endpoints?.["/aporia-atelier/suite"]);
    const selectionEndpointRegistered = Boolean(Zotero.Server?.Endpoints?.["/aporia-atelier/selection"]);

    const probeLocalEndpoint = async (pathSuffix) => {
      if (!localApiEnabled || typeof Zotero.HTTP?.request !== "function") return null;
      const url = `http://localhost:${localHttpPort}${pathSuffix}`;
      try {
        const xhr = await Zotero.HTTP.request("GET", url, {
          headers: { "Zotero-Allowed-Request": "1", Accept: "application/json" },
          successCodes: false,
          timeout: 2000,
        });
        const status = Number(xhr && xhr.status) || 0;
        let ok = status >= 200 && status < 300;
        let errText = "";
        if (ok && xhr && xhr.responseText) {
          try {
            const parsed = JSON.parse(String(xhr.responseText));
            if (parsed && parsed.ok === false) {
              ok = false;
              errText = String(parsed.error || "Endpoint returned ok:false");
            }
          } catch (_) {
            ok = false;
            errText = "Invalid JSON response";
          }
        }
        return { ok, status, timedOut: false, error: errText };
      } catch (probeErr) {
        const msg = String((probeErr && probeErr.message) || probeErr || "");
        const timedOut = /timed?\s*out|timeout|abort/i.test(msg);
        return { ok: false, status: 0, timedOut, error: msg || "Probe failed" };
      }
    };

    const [writeEndpointProbe, suiteEndpointProbe, selectionEndpointProbe] =
      localApiEnabled && typeof Zotero.HTTP?.request === "function"
        ? await Promise.all([
            writeEndpointRegistered ? probeLocalEndpoint("/aporia-atelier/sync-write") : Promise.resolve(null),
            suiteEndpointRegistered ? probeLocalEndpoint("/aporia-atelier/suite?limit=0&include_segments=0") : Promise.resolve(null),
            selectionEndpointRegistered ? probeLocalEndpoint("/aporia-atelier/selection") : Promise.resolve(null),
          ])
        : [null, null, null];

    return CommandCenterCore.runSuiteDiagnosticAudit({
      notes: scannedNotes,
      assets,
      canonicalSlots: resolveTaxonomy().slots,
      peerPalettes: getSuitePalettePeers(),
      currentObjectives: profiles,
      driftedObjectives,
      registryPlugins: getDetectedSuitePlugins(),
      liveSyncStatus: {
        platform: "zotero",
        localPort: localHttpPort,
        localApiEnabled,
        writeEndpointRegistered,
        suiteEndpointRegistered,
        selectionEndpointRegistered,
        writeEndpointProbe,
        suiteEndpointProbe,
        selectionEndpointProbe,
      },
      defaultIsGroup: Boolean(caps.isGroup),
      defaultGroupId: String(caps.groupID || caps.groupId || ""),
      scanMeta: {
        scannedNotesCount: scannedNotes.length,
        totalNotesCount: totalFoundNotes,
        truncated,
      },
    });
  }

  async function backfillZoteroSummaryLedgers(libraryID = null, issueList = null) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (!caps.canWriteNotes) throw readOnlyError(caps);
    const cctx = resolveClearContext(libID);
    const targets = Array.isArray(issueList)
      ? issueList
      : (await runZoteroHandymanSweep(libID)).byCategory?.missing_triage_frontmatter || [];
    const tax = resolveTaxonomy();
    const cfg = getLlmConfig("bulk");
    let updatedCount = 0;

    for (const issue of targets) {
      if (!issue.itemID) continue;
      const note = await Zotero.Items.getAsync(Number(issue.itemID));
      if (!note || note.deleted || !note.isNote?.()) continue;
      if (cctx.clearScope === "coder_only" && !mayClearItem(note, cctx)) continue;
      const parent = note.parentItemID ? await Zotero.Items.getAsync(note.parentItemID) : null;
      const html = note.getNote() || "";
      const bqHits = (html.match(/<blockquote/gi) || []).length;
      await recordRunLedgerForZoteroNote(note, parent, {
        plan: { highlights: new Array(bqHits), skipped: [], stats: { bySlot: {} } },
        synthesis: { thesis: "" },
        taxonomy: tax,
        cfg,
        modelTier: "bulk",
        activeProfiles: getActiveResearchProfiles(),
        readingTier: "",
        pass2Only: false,
        summaryHtml: html,
      });
      updatedCount++;
    }
    return { updatedCount };
  }

  async function repairBrokenZoteroNoteUris(libraryID = null, issueList = null) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (!caps.canWriteNotes) throw readOnlyError(caps);
    const cctx = resolveClearContext(libID);
    const targets = Array.isArray(issueList)
      ? issueList
      : (await runZoteroHandymanSweep(libID)).byCategory?.broken_zotero_uri || [];
    let fixedNotes = 0;
    let fixedLinks = 0;

    for (const issue of targets) {
      if (!issue.itemID) continue;
      const note = await Zotero.Items.getAsync(Number(issue.itemID));
      if (!note || note.deleted || !note.isNote?.()) continue;
      if (cctx.clearScope === "coder_only" && !mayClearItem(note, cctx)) continue;
      const html = note.getNote() || "";
      const repaired = CommandCenterCore.repairBrokenZoteroUrisInText(html, {
        isGroup: issue.isGroup !== undefined ? Boolean(issue.isGroup) : Boolean(caps.isGroup),
        groupId: String(issue.groupId || caps.groupID || caps.groupId || ""),
      });
      if (repaired.changed) {
        note.setNote(repaired.text);
        await note.saveTx();
        fixedNotes++;
        fixedLinks += repaired.fixedCount;
      }
    }
    return { fixedNotes, fixedLinks };
  }

  async function saveMethodsTransparencyAsZoteroNote(mdText, title = "Study") {
    const libID = Zotero.Libraries.userLibraryID;
    const note = new Zotero.Item("note");
    note.libraryID = libID;
    const escaped = TriageCore.escapeHtml(String(mdText || ""));
    note.setNote(`<div data-schema-version="9"><h1>📝 Methods &amp; Coding Protocol — ${TriageCore.escapeHtml(title)}</h1><pre>${escaped}</pre></div>`);
    note.addTag("#methods-protocol");
    note.addTag("#taxonomy-triage");
    await note.saveTx();
    return { noteID: note.id, noteKey: note.key };
  }

  function revealLocalFilePath(filePath) {
    const clean = String(filePath || "").trim();
    if (!clean) return false;
    try {
      const f = Zotero.File.pathToFile(clean);
      if (f && f.exists()) {
        f.reveal();
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function exportColleagueShareKitViaPicker(
    win,
    pack,
    {
      format = "zip",
      includeQdc = true,
      includeHtml = true,
      includeJson = true,
      includeObjectives = true,
      includeMethodsBoilerplate = false,
      methodsMarkdown = "",
      extraPacks = [],
      notebookLMPrompts = [],
      selectedAssets = [],
      analyticsFiles = [],
      chronicleFiles = [],
      qualitativeCodebook = null,
      structuredLayout = false,
      expectedFileCount = 0,
    } = {}
  ) {
    const dateISO = new Date().toISOString().slice(0, 10);
    const shield = await loadZoteroIrbScrubberFailClosed();
    const safePack = shield.active ? shield.scrubValue(pack) : pack;
    const safeMethodsMd = shield.active && methodsMarkdown ? shield.scrubText(methodsMarkdown) : methodsMarkdown;
    const safeExtraPacks = shield.active && Array.isArray(extraPacks) ? shield.scrubValue(extraPacks) : extraPacks;
    const safeNlmPrompts = shield.active && Array.isArray(notebookLMPrompts) ? shield.scrubValue(notebookLMPrompts) : notebookLMPrompts;
    const rawSafeAnalytics = shield.active && Array.isArray(analyticsFiles) ? shield.scrubValue(analyticsFiles) : analyticsFiles;
    const safeAnalyticsFiles = [];
    for (const af of Array.isArray(rawSafeAnalytics) ? rawSafeAnalytics : []) {
      if (!af) continue;
      if (shield.active && af.posterSpec && typeof CommandCenterCore?.renderAnalyticsChartPDF === "function") {
        const regen = CommandCenterCore.renderAnalyticsChartPDF(
          af.posterSpec.chartId || "executive_one_pager",
          af.posterSpec.stats || null,
          Object.assign({}, af.posterSpec.opts || {}, { irbScrubber: (txt) => shield.scrubText(txt) })
        );
        safeAnalyticsFiles.push(Object.assign({}, af, { bytes: regen && regen.bytes ? regen.bytes : af.bytes }));
      } else {
        safeAnalyticsFiles.push(af);
      }
    }
    const safeChronicleFiles = shield.active && Array.isArray(chronicleFiles) ? shield.scrubValue(chronicleFiles) : chronicleFiles;
    const safeQualCodebook = shield.active && qualitativeCodebook ? shield.scrubValue(qualitativeCodebook) : qualitativeCodebook;

    if (format === "zip") {
      const preparedAssets = [];
      const irbOmittedFiles = [];
      const omittedOtherFiles = [];
      const textAssetExts = [
        ".md",
        ".excalidraw.md",
        ".txt",
        ".csv",
        ".tsv",
        ".html",
        ".htm",
        ".svg",
        ".json",
        ".qdc",
        ".base",
        ".tex",
        ".qmd",
        ".typ",
        ".bib",
        ".xml",
      ];
      for (const a of Array.isArray(selectedAssets) ? selectedAssets : []) {
        if (!a) continue;
        const candidatePath = a.filePath || a.path || a.fileName || "";
        if (
          typeof CommandCenterCore.isIrbLocalOnlyPath === "function" &&
          CommandCenterCore.isIrbLocalOnlyPath(candidatePath)
        ) {
          continue;
        }
        try {
          if (a.filePath) {
            const extLow = String(a.ext || "").toLowerCase();
            if (textAssetExts.includes(extLow)) {
              const rawText = await IOUtils.readUTF8(a.filePath);
              const textContent = shield.active ? shield.scrubText(rawText) : rawText;
              preparedAssets.push({
                path: shield.active ? shield.scrubText(a.filePath) : a.filePath,
                fileName: shield.active ? shield.scrubText(a.fileName || a.title || "asset.txt") : (a.fileName || a.title || "asset.txt"),
                textContent,
              });
            } else if (shield.active) {
              irbOmittedFiles.push(shield.scrubText(a.fileName || a.title || a.filePath));
            } else {
              const bytes = await IOUtils.read(a.filePath);
              preparedAssets.push({
                path: a.filePath,
                fileName: a.fileName || a.title || "asset.bin",
                bytes,
              });
            }
          } else if (a.itemKind === "note" && a.itemID) {
            const it = await Zotero.Items.getAsync(a.itemID);
            if (it && it.isNote && it.isNote()) {
              const sanitizedHtml = sanitizeNoteHtmlAllowlist(String(it.getNote() || ""), win && win.document ? win.document : null);
              preparedAssets.push({
                path: shield.active ? shield.scrubText(a.path || "") : (a.path || ""),
                fileName: shield.active
                  ? shield.scrubText(a.fileName || `${a.title || a.itemKey || "note"}.html`)
                  : (a.fileName || `${a.title || a.itemKey || "note"}.html`),
                textContent: shield.active ? shield.scrubText(sanitizedHtml) : sanitizedHtml,
              });
            }
          } else if (typeof a.virtualTextContent === "string" || typeof a.content === "string") {
            const vTxt = typeof a.virtualTextContent === "string" ? a.virtualTextContent : a.content;
            preparedAssets.push({
              path: shield.active ? shield.scrubText(a.path || "") : (a.path || ""),
              fileName: shield.active
                ? shield.scrubText(a.fileName || `${a.title || "staged_asset"}${a.ext || ".md"}`)
                : (a.fileName || `${a.title || "staged_asset"}${a.ext || ".md"}`),
              textContent: shield.active ? shield.scrubText(vTxt) : vTxt,
            });
          } else if (a.fileName || a.title) {
            omittedOtherFiles.push(String(a.fileName || a.title));
          }
        } catch (assetErr) {
          if (/IRB Shield fail-closed/i.test(String(assetErr && assetErr.message))) throw assetErr;
          omittedOtherFiles.push(String(a.fileName || a.title || candidatePath));
        }
      }
      const omittedBinaryCount = irbOmittedFiles.length;

      const bundle = CommandCenterCore.buildColleagueShareBundle(safePack, {
        triageCore: TriageCore,
        dateISO,
        includeQdc,
        includeHtml,
        includeJson,
        includeObjectives,
        includeMethodsBoilerplate,
        methodsMarkdown: safeMethodsMd,
        extraPacks: safeExtraPacks,
        notebookLMPrompts: safeNlmPrompts,
        extraAssets: preparedAssets,
        analyticsFiles: safeAnalyticsFiles,
        chronicleFiles: safeChronicleFiles,
        qualitativeCodebook: safeQualCodebook,
        structuredLayout,
        irbScrubber: shield.active ? (txt) => shield.scrubText(txt) : null,
        irbOmittedFiles,
        omittedFiles: omittedOtherFiles,
      });
      if (omittedBinaryCount > 0) {
        bundle.irbOmittedBinaries = omittedBinaryCount;
        bundle.irbOmittedFiles = irbOmittedFiles.slice();
      }
      const expectedAfterOmissions =
        expectedFileCount > 0 ? Math.max(0, expectedFileCount - omittedBinaryCount - omittedOtherFiles.length) : 0;
      if (expectedAfterOmissions > 0 && bundle.files.length !== expectedAfterOmissions) {
        bundle.countMismatch = { expected: expectedAfterOmissions, actual: bundle.files.length };
      }
      const zipName = shield.active ? shield.scrubText(bundle.fileName) : bundle.fileName;
      if (shield.active) {
        const irbMod = getIrbShieldCoreMod();
        const checkLeak = (str) => {
          if (typeof str !== "string" || !str) return;
          if (irbMod && typeof irbMod.containsUnscrubbedRealEntities === "function" && shield.store) {
            if (irbMod.containsUnscrubbedRealEntities(str, shield.store)) {
              throw new Error("IRB Shield fail-closed: unredacted participant identifier detected in Share Kit bundle.");
            }
          }
          shield.scrubText(str);
        };
        checkLeak(zipName);
        if (Array.isArray(bundle.files)) {
          for (const f of bundle.files) {
            if (!f) continue;
            checkLeak(f.name || f.path || "");
            if (typeof f.content === "string") checkLeak(f.content);
          }
        }
      }
      return saveBinaryFileViaPicker(win, zipName, bundle.zipBytes, {
        title: "Export Colleague Share Kit (.zip)",
        filterLabel: "Colleague Share Kit (*.zip)",
        filterMask: "*.zip",
      });
    }
    const { scrubbed } = CommandCenterCore.scrubForColleagueShare(safePack);
    const stem = TriageCore.sanitizeFileName((shield.active ? shield.scrubText(scrubbed.name || "Methodology_Pack") : (scrubbed.name || "Methodology_Pack")));
    if (format === "qdc") {
      const rawQdc = TriageCore.buildRefiQdaCodebookXML(
        { slots: scrubbed.palette },
        {
          activeProfiles: scrubbed.objectives,
          origin: scrubbed.name || "Aporia Atelier Command Center",
          dateISO,
        }
      );
      const qdc = shield.active ? shield.scrubText(rawQdc) : rawQdc;
      return saveTextFileViaPicker(win, `${stem}_${dateISO}.qdc`, qdc, {
        title: "Export REFI-QDA Codebook (.qdc)",
        filterLabel: "REFI-QDA Codebook (*.qdc)",
        filterMask: "*.qdc",
      });
    }
    if (format === "html") {
      const rawHtml = CommandCenterCore.renderColleagueHandoutHTML(scrubbed, { dateISO });
      const html = shield.active ? shield.scrubText(rawHtml) : rawHtml;
      return saveTextFileViaPicker(win, `${stem}_Handout_${dateISO}.html`, html, {
        title: "Export Offline OLED Methodology Handout (.html)",
        filterLabel: "HTML Handout (*.html)",
        filterMask: "*.html",
      });
    }
    const rawMd = CommandCenterCore.formatStudyPackMD(scrubbed, { triageCore: TriageCore, dateISO });
    const md = shield.active ? shield.scrubText(rawMd) : rawMd;
    return saveTextFileViaPicker(win, `${stem}_Pack_${dateISO}.md`, md, {
      title: "Export Universal Methodology Pack (.md)",
      filterLabel: "Markdown Pack (*.md)",
      filterMask: "*.md",
    });
  }

  async function pickQualitativeQdcForShareKit(win) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, "Attach Qualitative Studio Inductive Codebook (.qdc / .xml)", fp.modeOpen);
    fp.appendFilter("REFI-QDA Codebook (*.qdc; *.qde; *.xml)", "*.qdc; *.qde; *.xml");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK || !fp.file || !fp.file.path) return null;
    let xmlText = await IOUtils.readUTF8(fp.file.path);
    // Fail-closed IRB Pseudonym Shield for configured keyPath or any ancestor _IRB_Key_Local_Only/pseudonyms.json (B2-W2-FA-03)
    {
      const candidateKeyPaths = [];
      const prefKeyPath = String(getPref("irb.keyPath", "") || "").trim();
      if (prefKeyPath) candidateKeyPaths.push({ path: prefKeyPath, required: true });
      const hasPathUtils = typeof PathUtils !== "undefined" && typeof PathUtils.parent === "function" && typeof PathUtils.join === "function";
      let curDir = hasPathUtils ? PathUtils.parent(String(fp.file.path || "")) : String(fp.file.path || "").replace(/\\/g, "/").replace(/\/[^/]*$/, "");
      const visitedDirs = new Set();
      while (curDir && !visitedDirs.has(curDir)) {
        visitedDirs.add(curDir);
        const candKeyPath = hasPathUtils
          ? PathUtils.join(curDir, "_IRB_Key_Local_Only", "pseudonyms.json")
          : `${curDir}/_IRB_Key_Local_Only/pseudonyms.json`;
        if (!candidateKeyPaths.some((c) => c.path === candKeyPath)) {
          candidateKeyPaths.push({ path: candKeyPath, required: false });
        }
        const nextDir = hasPathUtils ? PathUtils.parent(curDir) : curDir.replace(/\/[^/]*$/, "");
        if (!nextDir || nextDir === curDir) break;
        curDir = nextDir;
      }
      for (const cand of candidateKeyPaths) {
        let exists = false;
        try {
          exists = Boolean(await IOUtils.exists(cand.path));
        } catch (ioErr) {
          throw new Error(`IRB Shield fail-closed: cannot inspect ${cand.path} (${(ioErr && ioErr.message) || ioErr}).`);
        }
        if (!exists) {
          if (cand.required) {
            throw new Error(`IRB Shield fail-closed: configured IRB key file not found at ${cand.path}.`);
          }
          continue;
        }
        const qdcShield = await loadZoteroIrbScrubberFailClosed(cand.path, { xmlMode: true });
        xmlText = qdcShield.scrubText(xmlText);
        break;
      }
    }
    const parsed = CommandCenterCore.parseInductiveRefiQdaCodesFromXml(xmlText);
    if (!parsed.isRefiQdaXml || parsed.codes.length === 0) {
      throw new Error("Selected file does not contain valid REFI-QDA <CodeBook> or <Project> <Code> entries.");
    }
    const codeList = parsed.inductiveCodes.length > 0 ? parsed.inductiveCodes : parsed.codes;
    const fileName = String(fp.file.path).replace(/\\/g, "/").split("/").pop() || "Qualitative_Studio_Codebook.qdc";
    return {
      fileName,
      codeCount: codeList.length,
      qdcXml: xmlText,
    };
  }

  async function loadColleagueDiffFileViaPicker(win) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, "Load Colleague Share Kit, Pack, or Codebook (.zip / .qdpx / .qdc / .md / .json)", fp.modeOpen);
    fp.appendFilter("Colleague Kits & Codebooks (*.zip; *.qdpx; *.qdc; *.md; *.json; *.xml; *.txt)", "*.zip; *.qdpx; *.qdc; *.md; *.json; *.xml; *.txt");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK || !fp.file || !fp.file.path) return null;
    const bytes = await IOUtils.read(fp.file.path);
    const isZip = bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    const isPdf =
      bytes &&
      bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d;
    const payload =
      isZip || isPdf || /\.(zip|qdpx|pdf)$/i.test(fp.file.path)
        ? bytes
        : await IOUtils.readUTF8(fp.file.path);
    try {
      const parsed = CommandCenterCore.parseColleagueImportPayload(payload, { triageCore: TriageCore });
      return { path: fp.file.path, parsed };
    } catch (err) {
      if (typeof payload === "string" && err && err.code === "WRONG_FILE_STUDY_CHRONICLE") {
        err.rawText = payload;
      }
      throw err;
    }
  }

  const externalStagedShareAssets = new Map();
  const stagedShareAssetIds = new Set();

  function getOpenCommandCenterWindowIfAny() {
    try {
      const existing =
        (commandCenterWin && !isDead(commandCenterWin) ? commandCenterWin : null) ||
        Services.wm.getMostRecentWindow("tpt-command-center-window");
      if (existing && !isDead(existing)) {
        const docUri = String(existing.document?.documentURI || "");
        if (!docUri.startsWith("about:neterror") && !docUri.startsWith("about:certerror")) {
          return existing;
        }
      }
    } catch (_) {}
    return null;
  }

  async function stageAssetsInShareKit(
    assetsOrIds,
    { parentWin = null, openShareTab = false, silentOpenWindow = false, _fromUniversalCart = false } = {}
  ) {
    const rawList = Array.isArray(assetsOrIds) ? assetsOrIds : [assetsOrIds];
    const cleanIds = [];
    const universalForward = [];
    const hasVirtual = rawList.some(
      (e) => e && typeof e === "object" && (typeof e.content === "string" || typeof e.virtualTextContent === "string")
    );
    const shield = hasVirtual ? await loadZoteroIrbScrubberFailClosed() : { active: false };
    const todayISO = new Date().toISOString().slice(0, 10);
    for (const entry of rawList) {
      if (!entry) continue;
      const candPath = typeof entry === "object" ? entry.filePath || entry.path || entry.fileName || entry.filename || entry.title || "" : "";
      if (
        candPath &&
        typeof CommandCenterCore.isIrbLocalOnlyPath === "function" &&
        CommandCenterCore.isIrbLocalOnlyPath(candPath)
      ) {
        continue;
      }
      if (
        typeof entry === "object" &&
        (typeof entry.content === "string" || typeof entry.virtualTextContent === "string")
      ) {
        const rawText = typeof entry.content === "string" ? entry.content : entry.virtualTextContent;
        const safeText = shield.active ? shield.scrubText(rawText) : rawText;
        const ext = String(entry.ext || ".md").startsWith(".") ? String(entry.ext || ".md") : `.${entry.ext}`;
        const rawFn = String(entry.fileName || entry.filename || `${entry.title || "staged_asset"}${ext}`).trim();
        const safeFn = shield.active ? shield.scrubText(rawFn) : rawFn;
        const safeTitle = shield.active ? shield.scrubText(String(entry.title || safeFn)) : String(entry.title || safeFn);
        const vId = String(entry.id || `ext_${safeFn.replace(/[^a-zA-Z0-9_-]+/g, "_")}`).trim();
        const classified = CommandCenterCore.classifyResearchAsset({
          id: vId,
          itemKind: "virtual",
          hasLocalFile: false,
          filePath: "",
          collection: String(entry.collection || entry.sourceLabel || entry.sourcePlugin || "Suite Staged"),
          title: safeTitle,
          fileName: safeFn,
          ext,
          sizeBytes: safeText.length,
          mtime: Date.now(),
          dateISO: todayISO,
          tags: Array.isArray(entry.tags) ? entry.tags : ["#aporia-staged"],
        });
        classified.isSuiteAsset = true;
        classified.virtualTextContent = safeText;
        externalStagedShareAssets.set(vId, classified);
        cleanIds.push(vId);
        stagedShareAssetIds.add(vId);
        universalForward.push({
          id: vId,
          title: safeTitle,
          fileName: safeFn,
          ext,
          content: safeText,
          sourceLabel: classified.collection,
          tags: classified.tags,
        });
        continue;
      }
      const rawId =
        typeof entry === "object"
          ? entry.id || (entry.itemID ? `zitem_${entry.itemID}` : "")
          : String(entry || "").trim();
      if (rawId) {
        const normId = /^\d+$/.test(String(rawId)) ? `zitem_${rawId}` : String(rawId);
        cleanIds.push(normId);
        stagedShareAssetIds.add(normId);
        universalForward.push(normId);
      }
    }

    if (!_fromUniversalCart && universalForward.length > 0) {
      try {
        const pgz =
          (parentWin && parentWin.AporiaPipelineGuideZotero) ||
          (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
          Zotero?.AporiaPipelineGuideZotero;
        if (pgz && typeof pgz.stageZoteroShareKitAssets === "function") {
          await pgz.stageZoteroShareKitAssets(parentWin || Zotero.getMainWindow?.(), universalForward, {
            _fromTriageSync: true,
          });
        }
      } catch (_) {}
    }

    const shouldForceOpenWindow = Boolean(openShareTab) && !silentOpenWindow;
    const dlg = shouldForceOpenWindow
      ? openCommandCenterWindow({
          parentWin,
          tab: "share",
        })
      : getOpenCommandCenterWindowIfAny();
    const applyStage = () => {
      if (dlg && !isDead(dlg) && dlg.TaxonomyTriageCommandCenter?.stageAssetsInShareKit) {
        dlg.TaxonomyTriageCommandCenter.stageAssetsInShareKit(cleanIds, {
          openShareTab: Boolean(openShareTab),
          skipUniversalSync: true,
        });
        return true;
      }
      return false;
    };
    if (!applyStage() && shouldForceOpenWindow && dlg && typeof dlg.addEventListener === "function") {
      dlg.addEventListener("load", () => applyStage(), { once: true });
    }
    return { stagedCount: cleanIds.length, ids: cleanIds };
  }

  function unstageAssetsFromShareKit(idsOrList, { _fromUniversalCart = false } = {}) {
    const list = (Array.isArray(idsOrList) ? idsOrList : [idsOrList])
      .map((x) => String(x || "").trim())
      .filter(Boolean);
    if (!list.length) return;
    for (const id of list) {
      stagedShareAssetIds.delete(id);
      externalStagedShareAssets.delete(id);
    }
    const dlg = getOpenCommandCenterWindowIfAny();
    if (dlg && !isDead(dlg) && typeof dlg.TaxonomyTriageCommandCenter?.unstageAssets === "function") {
      dlg.TaxonomyTriageCommandCenter.unstageAssets(list, { skipUniversalSync: true });
    }
    if (!_fromUniversalCart) {
      try {
        const pgz =
          (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
          Zotero?.AporiaPipelineGuideZotero;
        if (pgz && typeof pgz.unstageZoteroShareKitAssets === "function") {
          pgz.unstageZoteroShareKitAssets(Zotero.getMainWindow?.(), list, { _fromTriageSync: true });
        }
      } catch (_) {}
    }
  }

  function clearShareKitCart({ _fromUniversalCart = false } = {}) {
    stagedShareAssetIds.clear();
    externalStagedShareAssets.clear();
    const dlg = getOpenCommandCenterWindowIfAny();
    if (dlg && !isDead(dlg) && typeof dlg.TaxonomyTriageCommandCenter?.clearStagedAssets === "function") {
      dlg.TaxonomyTriageCommandCenter.clearStagedAssets({ skipUniversalSync: true });
    }
    if (!_fromUniversalCart) {
      try {
        const pgz =
          (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
          Zotero?.AporiaPipelineGuideZotero;
        if (pgz && typeof pgz.clearZoteroShareKitCart === "function") {
          pgz.clearZoteroShareKitCart(Zotero.getMainWindow?.(), { _fromTriageSync: true });
        }
      } catch (_) {}
    }
  }

  function getStagedShareAssetIds() {
    try {
      const uCart = Zotero && Zotero.AporiaShareKitCart;
      const uItems = uCart
        ? typeof uCart.getItems === "function"
          ? uCart.getItems()
          : Array.isArray(uCart.items)
          ? uCart.items
          : []
        : [];
      for (const uIt of uItems) {
        if (uIt && !isDead(uIt) && uIt.id) stagedShareAssetIds.add(String(uIt.id));
      }
    } catch (_) {}
    return [...stagedShareAssetIds];
  }

  function openCommandCenterWindow({
    parentWin = null,
    tab = "objectives",
    recipeId = "",
    contextCollection = null,
    filterQuery = "",
    notebooklmScopeKey = "",
    focusLevel = "",
    showGuide = false,
    openDoctor = false,
    openHandyman = false,
    autoSweep = true,
  } = {}) {
    const tabOpts = {
      recipeId: String(recipeId || ""),
      contextCollection,
      filterQuery,
      notebooklmScopeKey,
      focusLevel: String(focusLevel || ""),
      showGuide: Boolean(showGuide),
      openDoctor: Boolean(openDoctor),
      openHandyman: Boolean(openHandyman),
      autoSweep: autoSweep !== false,
    };
    try {
      const existing =
        (commandCenterWin && !isDead(commandCenterWin) ? commandCenterWin : null) ||
        Services.wm.getMostRecentWindow("tpt-command-center-window");
      if (existing && !isDead(existing)) {
        const docUri = String(existing.document?.documentURI || "");
        const isBrokenShell = docUri.startsWith("about:neterror") || docUri.startsWith("about:certerror");
        if (isBrokenShell) {
          try { existing.close(); } catch (_) {}
          commandCenterWin = null;
        } else {
          existing.focus();
          if (existing.TaxonomyTriageCommandCenter?.selectTab) {
            existing.TaxonomyTriageCommandCenter.selectTab(tab || "objectives", tabOpts);
          }
          try {
            existing.setTimeout?.(() => { try { existing.focus(); } catch (_) {} }, 30);
          } catch (_) {}
          commandCenterWin = existing;
          return existing;
        }
      }
    } catch (_) {}

    const win = parentWin || Zotero.getMainWindow();
    if (!win) return null;
    const io = {
      api: Zotero.TaxonomyTriage?.api || null,
      TriageCore,
      CommandCenterCore,
      Zotero,
      Services,
      Components,
      initialTab: tab,
      initialRecipeId: String(recipeId || ""),
      initialContextCollection: contextCollection || null,
      initialFilterQuery: String(filterQuery || ""),
      initialNotebookLMScopeKey: String(notebooklmScopeKey || ""),
      initialFocusLevel: String(focusLevel || ""),
      initialShowGuide: Boolean(showGuide),
      initialOpenDoctor: Boolean(openDoctor),
      initialOpenHandyman: Boolean(openHandyman),
      initialAutoSweep: autoSweep !== false,
    };
    const features = "chrome,dialog=no,centerscreen,resizable,width=1240,height=860";
    const dlg = win.openDialog(
      "chrome://taxonomy-triage/content/command-center.xhtml",
      "tpt-command-center-window",
      features,
      io
    );
    commandCenterWin = dlg;
    try {
      dlg?.focus?.();
    } catch (_) {}
    return dlg;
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
      if (p.archived) return false;
      const active = idSet ? idSet.has(p.id) : p.enabled !== false;
      return active && (p.objective || p.contextBrief || p.lensEntries.length || p.sources.length);
    });
  }

  function getProviderSwitcherState() {
    const cfg = getLlmConfig();
    return {
      provider: cfg.provider,
      model: cfg.model,
      baseURL: cfg.baseURL,
      geminiModel: String(getPref("gemini.model", TriageCore.DEFAULT_GEMINI_MODEL) || TriageCore.DEFAULT_GEMINI_MODEL).trim(),
      anthropicModel: String(getPref("anthropic.model", TriageCore.DEFAULT_ANTHROPIC_MODEL) || TriageCore.DEFAULT_ANTHROPIC_MODEL).trim(),
      openaiModel: String(getPref("openai.model", "qwen2.5:7b") || "qwen2.5:7b").trim(),
      openaiBaseURL: String(getPref("openai.baseURL", "http://localhost:11434/v1") || "http://localhost:11434/v1").trim(),
      isLocal: cfg.provider === "offline" || TriageCore.isLocalLLM(cfg),
      presets: {
        gemini: TriageCore.GEMINI_MODEL_PRESETS || [],
        anthropic: TriageCore.ANTHROPIC_MODEL_PRESETS || [],
        openai: TriageCore.OPENAI_ENDPOINT_PRESETS || [],
      },
    };
  }

  function switchActiveProviderModel({ provider = null, model = null, baseURL = null } = {}) {
    if (provider && ["gemini", "anthropic", "openai", "offline"].includes(String(provider).toLowerCase())) {
      setPref("provider", String(provider).toLowerCase());
    }
    const prov = String(getPref("provider", "gemini") || "gemini").toLowerCase();
    if (prov !== "offline" && model != null && String(model).trim()) {
      const m = String(model).trim();
      if (prov === "gemini") setPref("gemini.model", m);
      else if (prov === "anthropic") setPref("anthropic.model", m);
      else setPref("openai.model", m);
    }
    if (prov === "openai" && baseURL != null && String(baseURL).trim()) {
      setPref("openai.baseURL", String(baseURL).trim());
    }
    return getProviderSwitcherState();
  }

  async function saveTextFileViaPicker(win, defaultName, content, { title = "Save Markdown File", filterLabel = "Markdown Files (*.md)", filterMask = "*.md" } = {}) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, title, fp.modeSave);
    const rawName = String(defaultName || "Export").trim();
    const extMatch = /(\.[a-z0-9]{1,8})$/i.exec(rawName);
    const ext = extMatch ? extMatch[1] : ".md";
    const stem = extMatch ? rawName.slice(0, -ext.length) : rawName;
    fp.defaultString = TriageCore.sanitizeFileName(stem || "Export") + ext;
    fp.appendFilter(filterLabel, filterMask);
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK && rv !== fp.returnReplace) return null;
    if (!fp.file || !fp.file.path) return null;
    await IOUtils.writeUTF8(fp.file.path, String(content || ""));
    return fp.file.path;
  }

  async function saveBinaryFileViaPicker(win, defaultName, bytes, { title = "Save Binary File", filterLabel = "REFI-QDA Project (*.qdpx)", filterMask = "*.qdpx" } = {}) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, title, fp.modeSave);
    const rawName = String(defaultName || "Export").trim();
    const extMatch = /(\.[a-z0-9]{1,8})$/i.exec(rawName);
    const ext = extMatch ? extMatch[1] : ".qdpx";
    const stem = extMatch ? rawName.slice(0, -ext.length) : rawName;
    fp.defaultString = TriageCore.sanitizeFileName(stem || "Export") + ext;
    fp.appendFilter(filterLabel, filterMask);
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK && rv !== fp.returnReplace) return null;
    if (!fp.file || !fp.file.path) return null;
    const u8 =
      bytes instanceof Uint8Array
        ? bytes
        : bytes instanceof ArrayBuffer
        ? new Uint8Array(bytes)
        : new Uint8Array(bytes || 0);
    await IOUtils.write(fp.file.path, u8);
    return fp.file.path;
  }

  function isPdfMagicBytes(bytes) {
    return Boolean(
      bytes &&
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
    );
  }

  async function loadTextFileViaPicker(win, { title = "Import Methodology Pack, Objective, or Taxonomy (.md / .json / .qdc)" } = {}) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, title, fp.modeOpen);
    fp.appendFilter("Taxonomy, Pack & REFI-QDA (*.md; *.json; *.qdc; *.qde; *.xml; *.txt)", "*.md; *.json; *.qdc; *.qde; *.xml; *.txt");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK) return null;
    if (!fp.file || !fp.file.path) return null;
    const bytes = await IOUtils.read(fp.file.path);
    if (isPdfMagicBytes(bytes) || /\.pdf$/i.test(fp.file.path)) {
      throw new Error("Wrong file type: PDF documents cannot be imported as a Methodology Pack or Objective. Export or select a .md, .json, or .qdc codebook file instead.");
    }
    if (bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      if (/\.docx$/i.test(fp.file.path)) {
        throw new Error("Wrong file type: Word (.docx) manuscripts cannot be imported here. Use Share & Diff → Co-Author Diff for .zip Share Kits or .qdpx projects.");
      }
      throw new Error("Wrong file type: ZIP / QDPX archives cannot be imported as plain text. Open Command Center → Share & Diff → Co-Author Diff to load .zip Share Kits or .qdpx projects.");
    }
    const text = await IOUtils.readUTF8(fp.file.path);
    return { path: fp.file.path, text };
  }

  async function loadTaxonomyFileViaPicker(win, { title = "Import Shared Taxonomy (.md / Pack / JSON / .qdc / .qdpx)" } = {}) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, title, fp.modeOpen);
    fp.appendFilter("Shared Taxonomy & REFI-QDA (*.qdpx; *.qdc; *.md; *.json; *.xml; *.txt)", "*.qdpx; *.qdc; *.md; *.json; *.xml; *.txt");
    fp.appendFilter("REFI-QDA Codebook / Project (*.qdc; *.qdpx)", "*.qdc; *.qdpx");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK) return null;
    if (!fp.file || !fp.file.path) return null;
    const bytes = await IOUtils.read(fp.file.path);
    if (isPdfMagicBytes(bytes) || /\.pdf$/i.test(fp.file.path)) {
      throw new Error("Wrong file type: PDF documents cannot be imported as a Taxonomy Codebook. Choose a .qdc, .qdpx, .md, or .json taxonomy file.");
    }
    const isZip = bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    if (isZip || /\.qdpx$/i.test(fp.file.path)) {
      if (/\.docx$/i.test(fp.file.path)) {
        throw new Error("Wrong file type: Word (.docx) manuscripts do not contain a 9-slot Taxonomy Codebook.");
      }
      return { path: fp.file.path, isBinary: true, bytes };
    }
    const text = await IOUtils.readUTF8(fp.file.path);
    return { path: fp.file.path, isBinary: false, text };
  }

  async function loadChronicleFileViaPicker(win) {
    const w = win || Zotero.getMainWindow();
    if (!w) return null;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, "Load Study Chronicle, Level Slice, or Colleague Share Kit (.md / .zip)", fp.modeOpen);
    fp.appendFilter("Study Chronicle & Share Kit (*.md; *.zip; *.txt)", "*.md; *.zip; *.txt");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK || !fp.file || !fp.file.path) return null;
    const bytes = await IOUtils.read(fp.file.path);
    if (isPdfMagicBytes(bytes) || /\.pdf$/i.test(fp.file.path)) {
      throw new Error("Wrong file type: PDF documents cannot be loaded into Study Chronicle. Select a Study Chronicle (.md) or Colleague Share Kit (.zip).");
    }
    const isZip = bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    if (isZip || /\.zip$/i.test(fp.file.path)) {
      if (/\.docx$/i.test(fp.file.path)) {
        throw new Error("Wrong file type: Word (.docx) documents do not contain a Study Chronicle.");
      }
      const extracted =
        typeof CommandCenterCore.extractChronicleMarkdownFromZipBytes === "function"
          ? CommandCenterCore.extractChronicleMarkdownFromZipBytes(bytes, TriageCore)
          : null;
      if (!extracted || !extracted.markdown) {
        throw new Error("No /06_Study_Chronicle/*.md file was found inside this .zip archive. Use Share & Diff → Co-Author Diff if this is a codebook-only Share Kit.");
      }
      return { path: fp.file.path, fileName: extracted.entryName || fp.file.leafName, text: extracted.markdown, fromZip: true };
    }
    const text = await IOUtils.readUTF8(fp.file.path);
    return { path: fp.file.path, fileName: fp.file.leafName || "Chronicle.md", text, fromZip: false };
  }

  async function findOrCreateCollectionByName(libraryID, name) {
    const targetName = String(name || "").trim();
    if (!targetName) return null;
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const allCols = (await Zotero.Collections.getByLibrary(libID, false)) || [];
    const existing = allCols.find((c) => c && String(c.name || "").trim() === targetName);
    if (existing) return existing;
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (caps && caps.editable === false) {
      throw new Error(`Read-Only Zotero Library: cannot create collection "${targetName}".`);
    }
    const col = new Zotero.Collection();
    col.libraryID = libID;
    col.name = targetName;
    await col.saveTx();
    return col;
  }

  async function saveResearchObjectiveAsZoteroNote(profile, { libraryID = null, collectionName = "" } = {}) {
    const norm = TriageCore.normalizeResearchProfiles([profile])[0];
    if (!norm) throw new Error("Invalid research objective.");
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (caps && caps.editable === false) {
      throw new Error(`Read-Only Zotero Library ("${caps.libraryName || "Group"}"): cannot save research objective note.`);
    }
    const html = TriageCore.formatResearchObjectiveHTML(norm);
    const note = new Zotero.Item("note");
    note.libraryID = libID;
    note.setNote(html);
    note.addTag("#research-objective");
    note.addTag("#taxonomy-triage");
    if (collectionName) {
      const col = await findOrCreateCollectionByName(libID, collectionName);
      if (col) note.addToCollection(col.id);
    }
    await note.saveTx();
    return { noteID: note.id, noteKey: note.key, name: norm.name };
  }

  async function saveBatchTriageReportNote(reportData, { libraryID = null, collectionName = null } = {}) {
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (caps && caps.editable === false) {
      throw new Error(`Read-Only Zotero Library ("${caps.libraryName || "Group"}"): cannot save batch triage report note.`);
    }
    const colName =
      collectionName !== null
        ? String(collectionName || "").trim()
        : String(getPref("batch.reportCollection", "📊 Triage Reports") || "").trim();
    const html = TriageCore.formatBatchTriageReportHTML(reportData);
    const note = new Zotero.Item("note");
    note.libraryID = libID;
    note.setNote(html);
    note.addTag("#triage-report");
    note.addTag("#methodology-pack");
    let collectionKey = "";
    if (colName) {
      const col = await findOrCreateCollectionByName(libID, colName);
      if (col) {
        note.addToCollection(col.id);
        collectionKey = col.key;
      }
    }
    await note.saveTx();
    return { noteID: note.id, noteKey: note.key, collectionName: colName, collectionKey };
  }

  async function listSavedMethodologyNotes(libraryID = null) {
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const results = [];
    const seen = new Set();
    for (const tag of ["#research-objective", "#triage-report", "#methodology-pack"]) {
      try {
        const s = new Zotero.Search();
        s.libraryID = libID;
        s.addCondition("itemType", "is", "note");
        s.addCondition("tag", "is", tag);
        const ids = await s.search();
        for (const id of ids.slice(0, 40)) {
          const item = await Zotero.Items.getAsync(id);
          if (!item || seen.has(item.key)) continue;
          seen.add(item.key);
          const firstLine = stripHtmlToPlain(item.getNote() || "").split("\n")[0].slice(0, 90);
          results.push({
            key: item.key,
            id: item.id,
            tag,
            label: `[${tag}] ${firstLine || item.key}`,
            html: item.getNote() || "",
          });
        }
      } catch (_) {}
    }
    return results;
  }

  function applyParsedMethodologyImport(
    parsed,
    { scope = "ask", parentWin = null, confirmPreview = false, syncNoteTaker = false } = {}
  ) {
    const hasPal = Boolean(parsed && parsed.palette && parsed.palette.slots && parsed.palette.slots.length);
    const hasObj = Boolean(parsed && parsed.objectives && parsed.objectives.length);
    let importPal = hasPal;
    let importObj = hasObj;
    const w = parentWin || Zotero.getMainWindow();

    const isRefiQda = parsed.kind === "refi-qda-codebook" || parsed.kind === "refi-qda-archive";
    if (confirmPreview && hasPal) {
      const refiMeta = parsed.refiQda || (isRefiQda ? parsed : null);
      const previewLines = [
        `Source: ${parsed.title || parsed.kind}${refiMeta && refiMeta.origin ? ` (${refiMeta.origin})` : ""}`,
        `Mapped ${parsed.palette.slots.length} Taxonomy Color Slot(s):`,
        "",
        ...parsed.palette.slots.map(
          (s) => `• Slot ${s.num} [${s.hex}] ${s.name}${s.label ? ` — ${s.label.slice(0, 72)}` : ""}`
        ),
      ];
      if (refiMeta && refiMeta.overflowCount > 0) {
        previewLines.push(
          "",
          `Note: Mapped top 9 of ${refiMeta.totalTopLevelCodes} top-level REFI-QDA codes (${refiMeta.overflowCount} omitted).`
        );
      }
      if (hasObj) {
        previewLines.push("", `Also detected ${parsed.objectives.length} Research Objective(s).`);
      }
      previewLines.push("", "Overwrite your active Taxonomy Palette slots with this mapping?");
      const confirmed = Services.prompt.confirm(
        w,
        "Confirm Shared Taxonomy Import",
        previewLines.join("\n")
      );
      if (!confirmed) {
        return {
          cancelled: true,
          kind: parsed.kind,
          importedObjectives: 0,
          importedSlots: 0,
          profiles: getResearchProfiles(),
        };
      }
    }

    if (hasPal && hasObj && scope === "ask") {
      const flags =
        Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_IS_STRING +
        Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_IS_STRING +
        Services.prompt.BUTTON_POS_2 * Services.prompt.BUTTON_TITLE_IS_STRING;
      const choice = Services.prompt.confirmEx(
        w,
        "Import Research Methodology Pack",
        `Detected ${parsed.objectives.length} Research Objective(s) AND ${parsed.palette.slots.length} Taxonomy Color Slot(s).\nWhat would you like to import?`,
        flags,
        "Import Both (Full Pack)",
        "Objectives Only",
        "Taxonomy Only",
        null,
        {}
      );
      if (choice === 1) importPal = false;
      else if (choice === 2) importObj = false;
    } else if (scope === "objectives") {
      importPal = false;
    } else if (scope === "palette") {
      importObj = false;
    }

    let importedObjectives = 0;
    let importedSlots = 0;
    if (importObj && hasObj) {
      const existing = getResearchProfiles();
      const byId = new Map(existing.map((p) => [p.id, p]));
      const merged = existing.slice();
      for (const inc of parsed.objectives) {
        const clean = Object.assign({}, inc, { archived: false });
        if (byId.has(clean.id)) {
          const idx = merged.findIndex((p) => p.id === clean.id);
          if (idx >= 0) merged[idx] = clean;
        } else {
          merged.push(clean);
        }
        importedObjectives++;
      }
      setResearchProfiles(merged, parsed.objectives[0]?.id || null);
    }
    if (importPal && hasPal) {
      const palPayload = parsed.palette.raw && parsed.palette.raw.slots
        ? parsed.palette.raw
        : TriageCore.buildPaletteJSON(parsed.palette.slots);
      importPaletteJSON(palPayload);
      if (isRefiQda) {
        const enabledNums = parsed.palette.slots.map((s) => String(s.num)).filter((n) => /^[1-9]$/.test(n));
        if (enabledNums.length) setPref("slots.enabled", enabledNums.join(","));
      }
      if (syncNoteTaker) {
        try {
          syncPaletteAcrossSuite({ pushOwn: true });
        } catch (_) {}
      }
      importedSlots = parsed.palette.slots.length;
    }
    return {
      kind: parsed.kind,
      importedObjectives,
      importedSlots,
      overflowCount: Number(parsed.overflowCount || parsed.refiQda?.overflowCount || 0),
      profiles: getResearchProfiles(),
    };
  }

  function importFromMethodologyText(rawText, { scope = "ask", parentWin = null, confirmPreview = false, syncNoteTaker = false } = {}) {
    const parsed = TriageCore.parseMethodologyPack(rawText);
    const shouldConfirm = confirmPreview || parsed.kind === "refi-qda-codebook";
    return applyParsedMethodologyImport(parsed, {
      scope,
      parentWin,
      confirmPreview: shouldConfirm,
      syncNoteTaker: syncNoteTaker || parsed.kind === "refi-qda-codebook",
    });
  }

  function importFromRefiQdaBytes(bytes, { scope = "ask", parentWin = null, confirmPreview = true, syncNoteTaker = true } = {}) {
    const parsed = TriageCore.parseRefiQdaArchive(bytes);
    return applyParsedMethodologyImport(parsed, {
      scope,
      parentWin,
      confirmPreview,
      syncNoteTaker,
    });
  }

  async function exportRefiQdaCodebookViaPicker(win) {
    const tax = resolveTaxonomy();
    const activeProfs = getResearchProfiles().filter((p) => p && !p.archived && p.enabled !== false);
    const dateISO = new Date().toISOString().slice(0, 10);
    const xml = TriageCore.buildRefiQdaCodebookXML(tax, {
      activeProfiles: activeProfs,
      origin: `Taxonomy Triage for Zotero ${addonVersion}`,
      dateISO,
    });
    return saveTextFileViaPicker(win, `Taxonomy Codebook (${dateISO}).qdc`, xml, {
      title: "Save REFI-QDA Codebook (.qdc)",
      filterLabel: "REFI-QDA Codebook (*.qdc)",
      filterMask: "*.qdc",
    });
  }

  async function exportRefiQdaViaPicker(
    win,
    data,
    { scopeName = "", taxonomy = null, activeProfiles = [], exportQdpx = true, exportCsv = true } = {}
  ) {
    const shield = await loadZoteroIrbScrubberFailClosed();
    const safeData = shield.active ? shield.scrubValue(data) : data;
    const effTax = taxonomy || (safeData && safeData.taxonomy) || resolveTaxonomy();
    const dateISO = (safeData && safeData.dateISO) || new Date().toISOString().slice(0, 10);
    const rawBaseLabel = String(scopeName || (safeData && (safeData.scopeName || safeData.title)) || "QDA Project").trim();
    const baseLabel = shield.active ? shield.scrubText(rawBaseLabel) : rawBaseLabel;
    let qdpxPath = null;
    let csvPath = null;
    let qdpxRes = null;
    let rows = [];

    if (exportQdpx) {
      qdpxRes = TriageCore.exportRefiQdaQDPX(safeData, {
        projectName: baseLabel,
        scopeName: baseLabel,
        taxonomy: effTax,
        activeProfiles,
        dateISO,
        origin: `Taxonomy Triage for Zotero ${addonVersion}`,
        coderId: hasExplicitCoderId() ? getCoderId() : "",
      });
      qdpxPath = await saveBinaryFileViaPicker(
        win,
        `REFI-QDA — ${baseLabel} (${dateISO}).qdpx`,
        qdpxRes.bytes,
        {
          title: "Save REFI-QDA Project (.qdpx)",
          filterLabel: "REFI-QDA Project (*.qdpx)",
          filterMask: "*.qdpx",
        }
      );
    }

    if (exportCsv) {
      rows = TriageCore.buildCodedExcerptsRows(safeData, {
        taxonomy: effTax,
        activeProfiles,
      });
      const rawCsv = TriageCore.formatCodedExcerptsCSV(rows, { delimiter: "," });
      const csv = shield.active ? shield.scrubText(rawCsv) : rawCsv;
      csvPath = await saveTextFileViaPicker(
        win,
        `Coded Excerpts — ${baseLabel} (${dateISO}).csv`,
        csv,
        {
          title: "Save Qualitative Coded Excerpts (.csv)",
          filterLabel: "CSV Files (*.csv)",
          filterMask: "*.csv",
        }
      );
    }

    return { qdpxPath, csvPath, qdpxRes, rows };
  }

  function extractParentCitekey(parent) {
    if (!parent || typeof parent.getField !== "function") return "";
    let ck = safeGetField(parent, "citationKey").trim();
    if (!ck) {
      const extra = safeGetField(parent, "extra");
      const cm = /^Citation Key:\s*(\S+)/im.exec(extra);
      if (cm) ck = cm[1].trim();
    }
    return ck;
  }

  function extractParentYear(parent) {
    if (!parent || typeof parent.getField !== "function") return "";
    try {
      const dm = /\b(19|20)\d{2}\b/.exec(String(parent.getField("date") || ""));
      return dm ? dm[0] : "";
    } catch (_) {
      return "";
    }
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
        if (it.isNote?.() && String(it.getNote?.() || "").includes("📊 AI Taxonomy Summary")) continue;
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
    const raw = await callTriageLlmWithIrbShield(cfg, prompt, { sleep: zoteroSleep });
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

  function detectZoteroWindowTheme(win) {
    try {
      const pg =
        (win && win.AporiaPipelineGuideZotero) ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
        (typeof Zotero !== "undefined" && Zotero ? Zotero.AporiaPipelineGuideZotero : null);
      if (pg && typeof pg.detectTheme === "function" && win && win.document) {
        const detected = pg.detectTheme(win.document);
        if (detected === "light" || detected === "dark") return detected;
      }
      const rootEl = win && win.document && win.document.documentElement;
      const rootAttr = rootEl && typeof rootEl.getAttribute === "function"
        ? (rootEl.getAttribute("data-theme") || rootEl.getAttribute("data-color-scheme"))
        : "";
      if (rootAttr === "light" || rootAttr === "dark") return rootAttr;
      if (win && typeof win.matchMedia === "function" && win.matchMedia("(prefers-color-scheme: light)").matches) {
        return "light";
      }
    } catch (_) {}
    return "dark";
  }

  function appendTptZoteroSvg(doc, host, svgString) {
    if (!doc || !host || !svgString) return;
    try {
      const DomParserCtor = (doc.defaultView && doc.defaultView.DOMParser) || (typeof DOMParser !== "undefined" ? DOMParser : null);
      if (!DomParserCtor) return;
      const parsed = new DomParserCtor().parseFromString(String(svgString), "image/svg+xml");
      const root = parsed && parsed.documentElement;
      if (root && String(root.localName || root.nodeName || "").toLowerCase() === "svg") {
        host.appendChild(doc.importNode ? doc.importNode(root, true) : root);
      }
    } catch (_) {}
  }

  const XHTML_NS = "http://www.w3.org/1999/xhtml";

  function ensurePipelineGuideLoaded(win) {
    if (!win || isDead(win)) return;
    const loadSubScriptSafe = (url, target) => {
      if (Services && Services.scriptloader && typeof Services.scriptloader.loadSubScriptWithOptions === "function") {
        return Services.scriptloader.loadSubScriptWithOptions(url, { target, allowUnsafeURL: true });
      }
      return Services.scriptloader.loadSubScript(url, target);
    };
    try {
      if (!win.AporiaPipelineGuideCore && Services && Services.scriptloader) {
        loadSubScriptSafe(rootURI + "content/pipeline-guide-core.js", win);
      }
      if (!win.AporiaPipelineGuideZotero && Services && Services.scriptloader) {
        loadSubScriptSafe(rootURI + "content/pipeline-guide-zotero.js", win);
      }
    } catch (_) {}
  }

  function tptZoteroEl(doc, tag, cls = "", text = "") {
    const node = doc.createElementNS ? doc.createElementNS(XHTML_NS, tag) : doc.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function showObjectivesGuide(parentWin = null, initialTabId = "grounding") {
    const win = parentWin || Zotero.getMainWindow();
    const doc = win && win.document;
    const spec = TriageCore.RESEARCH_OBJECTIVES_VISUAL_SPEC || TriageCore.RESEARCH_OBJECTIVES_GUIDE;
    if (!doc || !(doc.body || doc.documentElement) || typeof doc.createElementNS !== "function") {
      const g = TriageCore.RESEARCH_OBJECTIVES_GUIDE;
      const body = (g.sections || []).map((s) => `${s.heading}\n${s.body}`).join("\n\n");
      Services.prompt.alert(win, g.title, body);
      return null;
    }
    if (typeof ensurePipelineGuideLoaded === "function") ensurePipelineGuideLoaded(win);
    const pgzStudio = win.AporiaPipelineGuideZotero || (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null);
    if (pgzStudio && typeof pgzStudio.openStudioGuideDialog === "function" && Array.isArray(TriageCore.RESEARCH_OBJECTIVES_GUIDE_TABS)) {
      const objStudioSpec = {
        id: "taxonomy-triage",
        stageId: "l2",
        pluginId: "taxonomy-pdf-triage",
        zoteroPluginId: "zotero-taxonomy-triage@asstrole",
        pluginName: "Research Objectives Studio",
        title: spec.title || "Research Objectives & Project Lenses — Visual Guide",
        subtitle: spec.subtitle || "",
        accentDark: "#fbbf24",
        accentLight: "#b45309",
        tabs: TriageCore.RESEARCH_OBJECTIVES_GUIDE_TABS,
        customTabSvg: (tab, theme) =>
          typeof TriageCore.renderObjectivesGuideTabSVG === "function"
            ? TriageCore.renderObjectivesGuideTabSVG(tab.id, theme)
            : TriageCore.renderObjectivesBridgeSVG(theme),
      };
      return pgzStudio.openStudioGuideDialog(doc, objStudioSpec, {
        cssUri: rootURI + "content/pipeline-guide-zotero.css",
        initialTab: initialTabId || "grounding",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "Research Objectives Studio",
        renderExtraTabContent: (bodyEl, curTab) => {
          if (curTab.id !== "example" || !spec.workedExample) return;
          const ex = spec.workedExample;
          const exCard = tptZoteroEl(doc, "div", "aa-sguide-card");
          exCard.style.marginBottom = "10px";
          exCard.style.borderLeftColor = ex.color || "#FFD400";
          const exHead = tptZoteroEl(doc, "div", "aa-sguide-kicker-row");
          const exLeft = tptZoteroEl(doc, "div", "");
          exLeft.style.display = "inline-flex";
          exLeft.style.alignItems = "center";
          exLeft.style.gap = "7px";
          const sw = tptZoteroEl(doc, "span", "");
          sw.style.width = "12px";
          sw.style.height = "12px";
          sw.style.borderRadius = "3px";
          sw.style.backgroundColor = ex.color || "#FFD400";
          sw.style.display = "inline-block";
          exLeft.appendChild(sw);
          exLeft.appendChild(tptZoteroEl(doc, "strong", "", ex.name));
          exHead.appendChild(exLeft);
          if (ex.kicker) exHead.appendChild(tptZoteroEl(doc, "span", "aa-sguide-kicker", ex.kicker));
          exCard.appendChild(exHead);
          exCard.appendChild(tptZoteroEl(doc, "div", "aa-sguide-card-body", ex.objective));
          if (Array.isArray(ex.sources) && ex.sources.length) {
            const srcRow = tptZoteroEl(doc, "div", "");
            srcRow.style.display = "flex";
            srcRow.style.flexWrap = "wrap";
            srcRow.style.gap = "6px";
            srcRow.style.marginTop = "4px";
            for (const s of ex.sources) {
              srcRow.appendChild(tptZoteroEl(doc, "code", "aa-sguide-code", s));
            }
            exCard.appendChild(srcRow);
          }
          const ul = tptZoteroEl(doc, "ul", "aa-sguide-card-list");
          for (const l of ex.lenses || []) {
            const li = tptZoteroEl(doc, "li", "");
            li.appendChild(tptZoteroEl(doc, "strong", "", `${l.name}: `));
            li.appendChild(doc.createTextNode(l.definition));
            ul.appendChild(li);
          }
          exCard.appendChild(ul);
          bodyEl.appendChild(exCard);
        },
      });
    }
    const existing = doc.getElementById("tpt-zobj-vguide-backdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    const mountTarget = doc.body || doc.documentElement;
    const theme = detectZoteroWindowTheme(win);
    const pgz = win.AporiaPipelineGuideZotero || null;

    const backdrop = tptZoteroEl(doc, "div", "aa-zpipe-backdrop");
    backdrop.setAttribute("id", "tpt-zobj-vguide-backdrop");
    backdrop.setAttribute("data-aa-theme", theme);
    backdrop.style.zIndex = "2147483610";
    const modal = tptZoteroEl(doc, "div", "aa-zpipe-modal aa-zchron-guide-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", spec.title);
    modal.style.maxWidth = "860px";
    backdrop.appendChild(modal);

    const close = () => {
      try { win.removeEventListener("keydown", onKey, true); } catch (_) {}
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        close();
      }
    };
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) close(); });
    win.addEventListener("keydown", onKey, true);

    const head = tptZoteroEl(doc, "div", "aa-pipe-head");
    const logoImg = tptZoteroEl(doc, "img", "tpt-dlg-bento-logo");
    logoImg.setAttribute("src", `${rootURI}content/icons/logo-bento.svg`);
    logoImg.setAttribute("width", "48");
    logoImg.setAttribute("height", "30");
    logoImg.setAttribute("alt", "Taxonomy Triage");
    head.appendChild(logoImg);

    const copy = tptZoteroEl(doc, "div", "aa-pipe-head-copy");
    const h2 = tptZoteroEl(doc, "h2", "aa-pipe-title", spec.title);
    copy.appendChild(h2);
    if (pgz && typeof pgz.stackWorkspaceTitleAndStagePill === "function") {
      pgz.stackWorkspaceTitleAndStagePill(doc, h2, "l2", { compact: true });
    }
    if (spec.subtitle) copy.appendChild(tptZoteroEl(doc, "div", "aa-pipe-sub", spec.subtitle));
    head.appendChild(copy);

    if (pgz && typeof pgz.createBetaBadge === "function") {
      head.appendChild(pgz.createBetaBadge(doc, { stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Research Objectives Guide" }));
    }
    if (pgz && typeof pgz.createCaptureCartButton === "function") {
      head.appendChild(pgz.createCaptureCartButton(doc, { compact: true, stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Research Objectives Guide" }));
    }
    if (pgz && typeof pgz.createDoctorIconButton === "function") {
      head.appendChild(pgz.createDoctorIconButton(doc, { compact: true, stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Research Objectives Guide" }));
    }
    if (pgz && typeof pgz.openPipelineGuideDialog === "function") {
      const orbBtn = tptZoteroEl(doc, "button", "aa-zpipe-orb-btn");
      orbBtn.setAttribute("type", "button");
      orbBtn.setAttribute("title", "Aporia Atelier — Open Pipeline Guide");
      orbBtn.setAttribute("aria-label", "Aporia Atelier — Open Pipeline Guide");
      const orbImg = tptZoteroEl(doc, "img", "");
      orbImg.setAttribute("src", `${rootURI}content/icons/aporia-atelier.svg`);
      orbImg.setAttribute("width", "20");
      orbImg.setAttribute("height", "20");
      orbImg.setAttribute("alt", "");
      orbBtn.appendChild(orbImg);
      orbBtn.addEventListener("click", () => pgz.openPipelineGuideDialog(doc, { stageId: "l2" }));
      head.appendChild(orbBtn);
    }
    const closeX = tptZoteroEl(doc, "button", "aa-zpipe-close", "×");
    closeX.setAttribute("type", "button");
    closeX.addEventListener("click", close);
    head.appendChild(closeX);
    modal.appendChild(head);

    const body = tptZoteroEl(doc, "div", "aa-pipe-body");
    if (typeof TriageCore.renderObjectivesBridgeSVG === "function") {
      const diagBox = tptZoteroEl(doc, "div", "aa-pipe-flow-wrap");
      appendTptZoteroSvg(doc, diagBox, TriageCore.renderObjectivesBridgeSVG(theme));
      body.appendChild(diagBox);
    }

    if (Array.isArray(spec.cards) && spec.cards.length) {
      const secGrid = tptZoteroEl(doc, "div", "aa-chron-guide-grid");
      for (const card of spec.cards) {
        const cEl = tptZoteroEl(doc, "div", "aa-chron-guide-card");
        if (card.badge) cEl.appendChild(tptZoteroEl(doc, "div", "aa-chron-guide-kicker", card.badge));
        cEl.appendChild(tptZoteroEl(doc, "h4", "aa-chron-guide-card-h", card.heading));
        const ul = tptZoteroEl(doc, "ul", "aa-chron-guide-list");
        for (const b of card.bullets || []) ul.appendChild(tptZoteroEl(doc, "li", "", b));
        cEl.appendChild(ul);
        secGrid.appendChild(cEl);
      }
      body.appendChild(secGrid);
    }

    if (spec.workedExample) {
      const ex = spec.workedExample;
      const exCard = tptZoteroEl(doc, "div", "aa-chron-guide-card");
      exCard.style.marginTop = "10px";
      exCard.style.borderLeft = `3px solid ${ex.color || "#FFD400"}`;
      const exHead = tptZoteroEl(doc, "div", "");
      exHead.style.display = "flex";
      exHead.style.alignItems = "center";
      exHead.style.justifyContent = "space-between";
      exHead.style.gap = "8px";
      exHead.style.flexWrap = "wrap";
      const exTitleWrap = tptZoteroEl(doc, "div", "");
      exTitleWrap.style.display = "inline-flex";
      exTitleWrap.style.alignItems = "center";
      exTitleWrap.style.gap = "7px";
      const sw = tptZoteroEl(doc, "span", "");
      sw.style.width = "12px";
      sw.style.height = "12px";
      sw.style.borderRadius = "3px";
      sw.style.backgroundColor = ex.color || "#FFD400";
      sw.style.display = "inline-block";
      exTitleWrap.appendChild(sw);
      const nm = tptZoteroEl(doc, "strong", "", ex.name);
      nm.style.fontSize = "13px";
      exTitleWrap.appendChild(nm);
      exHead.appendChild(exTitleWrap);
      if (ex.kicker) exHead.appendChild(tptZoteroEl(doc, "span", "aa-chron-guide-kicker", ex.kicker));
      exCard.appendChild(exHead);

      const objP = tptZoteroEl(doc, "p", "aa-chron-guide-summary", ex.objective);
      objP.style.margin = "6px 0";
      exCard.appendChild(objP);

      if (Array.isArray(ex.sources) && ex.sources.length) {
        const srcRow = tptZoteroEl(doc, "div", "");
        srcRow.style.display = "flex";
        srcRow.style.flexWrap = "wrap";
        srcRow.style.alignItems = "center";
        srcRow.style.gap = "6px";
        srcRow.style.marginBottom = "8px";
        const srcLbl = tptZoteroEl(doc, "span", "aa-pipe-cell-muted", "Primed Context Sources:");
        srcLbl.style.fontSize = "11px";
        srcLbl.style.fontWeight = "700";
        srcRow.appendChild(srcLbl);
        for (const s of ex.sources) {
          const chip = tptZoteroEl(doc, "span", "", s);
          chip.style.padding = "2px 8px";
          chip.style.borderRadius = "999px";
          chip.style.fontSize = "11px";
          chip.style.border = "1px solid rgba(56, 189, 248, 0.42)";
          chip.style.background = "rgba(14, 165, 233, 0.14)";
          srcRow.appendChild(chip);
        }
        exCard.appendChild(srcRow);
      }

      const ul = tptZoteroEl(doc, "ul", "aa-chron-guide-list");
      for (const l of ex.lenses || []) {
        const li = tptZoteroEl(doc, "li", "");
        li.appendChild(tptZoteroEl(doc, "strong", "", `${l.name}: `));
        li.appendChild(tptZoteroEl(doc, "span", "", l.definition));
        ul.appendChild(li);
      }
      exCard.appendChild(ul);
      body.appendChild(exCard);
    }
    modal.appendChild(body);

    const foot = tptZoteroEl(doc, "div", "aa-pipe-footer");
    foot.appendChild(tptZoteroEl(doc, "div", "aa-pipe-footer-spacer"));
    const okBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn is-primary", "Got It");
    okBtn.setAttribute("type", "button");
    okBtn.addEventListener("click", close);
    foot.appendChild(okBtn);
    modal.appendChild(foot);

    mountTarget.appendChild(backdrop);
    return { close };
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
    if (/^zotero:\/\//i.test(s)) {
      void openZoteroUriInProcess(s);
      return;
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

  function getTierLlmConfig(requestedTier = "bulk") {
    const rawProv = String(getPref("provider", "gemini") || "gemini").trim().toLowerCase();
    if (rawProv === "offline") {
      return {
        provider: "offline",
        model: "deterministic-offline-v1",
        apiKey: "",
        baseURL: "",
        isLocal: true,
        tier: "bulk",
        isEscalated: false,
        fallbackUsed: false,
      };
    }
    const rawSettings = {
      provider: rawProv,
      geminiModel: String(getPref("gemini.model", TriageCore.DEFAULT_GEMINI_MODEL) || TriageCore.DEFAULT_GEMINI_MODEL).trim(),
      geminiApiKey: String(getPref("gemini.apiKey", "") || "").trim(),
      anthropicModel: String(getPref("anthropic.model", TriageCore.DEFAULT_ANTHROPIC_MODEL) || TriageCore.DEFAULT_ANTHROPIC_MODEL).trim(),
      anthropicApiKey: String(getPref("anthropic.apiKey", "") || "").trim(),
      openaiBaseURL: String(getPref("openai.baseURL", "http://localhost:11434/v1") || "http://localhost:11434/v1").trim(),
      openaiModel: String(getPref("openai.model", "qwen2.5:7b") || "qwen2.5:7b").trim(),
      openaiApiKey: String(getPref("openai.apiKey", "") || "").trim(),
      openaiJsonMode: !!getPref("openai.jsonMode", true),
      frontierEnabled: !!getPref("frontier.enabled", false),
      frontierProvider: String(getPref("frontier.provider", getPref("provider", "gemini")) || "gemini").trim(),
      frontierModel: String(getPref("frontier.model", "") || "").trim(),
      frontierApiKey: String(getPref("frontier.apiKey", "") || "").trim(),
      frontierBaseUrl: String(getPref("frontier.baseURL", "") || "").trim(),
    };
    return CommandCenterCore.resolveModelTierConfig(rawSettings, requestedTier);
  }

  function getFrontierTierInfo() {
    const bulk = getTierLlmConfig("bulk");
    const frontier = getTierLlmConfig("frontier");
    const prefTier = String(getPref("frontier.defaultHighCognitionTier", "bulk") || "bulk").trim();
    return {
      bulk,
      frontier,
      frontierConfigured: Boolean(frontier.isEscalated && !frontier.fallbackUsed),
      defaultHighCognitionTier: prefTier === "frontier" && frontier.isEscalated ? "frontier" : "bulk",
    };
  }

  function getLlmConfig(requestedTier = "bulk") {
    return getTierLlmConfig(requestedTier);
  }

  function ensureLlmReady(cfg) {
    if (!cfg || cfg.provider === "offline") return;
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      throw new Error("Enter your Gemini API key first.");
    }
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      throw new Error("Enter your Anthropic API key first.");
    }
    if (cfg.provider === "openai" && !cfg.baseURL && !cfg.baseUrl) {
      throw new Error("Enter an OpenAI-compatible Base URL first.");
    }
  }

  async function listProviderModels() {
    const cfg = getLlmConfig("bulk");
    return TriageCore.listProviderModels(cfg, httpZotero);
  }

  async function listProviderModelsForTier(tier = "frontier") {
    const fProv = String(getPref("frontier.provider", getPref("provider", "gemini")) || "gemini").trim().toLowerCase();
    const resolved = getTierLlmConfig(tier);
    const cfg = {
      provider: fProv,
      apiKey:
        String(getPref("frontier.apiKey", "") || "").trim() ||
        (fProv === "gemini"
          ? String(getPref("gemini.apiKey", "") || "").trim()
          : fProv === "anthropic"
          ? String(getPref("anthropic.apiKey", "") || "").trim()
          : String(getPref("openai.apiKey", "") || "").trim()),
      baseURL:
        String(getPref("frontier.baseURL", "") || "").trim() ||
        resolved.baseURL ||
        String(getPref("openai.baseURL", "http://localhost:11434/v1") || "http://localhost:11434/v1").trim(),
      model: String(getPref("frontier.model", "") || resolved.model || "").trim(),
    };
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
    return testConnectionForTier("bulk");
  }

  async function testConnectionForTier(tier = "bulk") {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const prompt = {
      system: "Return valid JSON only.",
      user: "Return {\"ok\":true}.",
      schema: {
        type: "OBJECT",
        properties: { ok: { type: "BOOLEAN" } },
        required: ["ok"],
      },
    };
    await callTriageLlmWithIrbShield(cfg, prompt, { sleep: zoteroSleep });
    return cfg;
  }

  // ── v1.15.0 Run Provenance Ledger (`tpt-run-v1`) & Surgical Pass-2 Re-Synth ─

  function getRunLedgerIndex() {
    try {
      const raw = JSON.parse(String(getPref("runLedger.json", "{}") || "{}"));
      return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function saveRunLedgerIndex(map) {
    const raw = map && typeof map === "object" ? map : {};
    // Strip heavy full HTML summaryBlock blobs from Zotero prefs.js so startup stays fast & lean
    const clean = CommandCenterCore.stripHeavyRunSnapshotsForIndex(raw);
    const keys = Object.keys(clean);
    if (keys.length > 200) {
      for (const oldKey of keys.slice(0, keys.length - 200)) delete clean[oldKey];
    }
    setPref("runLedger.json", JSON.stringify(clean));
  }

  function getZoteroLedgerKey(itemOrNote, parentInfo = null) {
    const pKey =
      (parentInfo && parentInfo.key) ||
      (itemOrNote && itemOrNote.parentItem && itemOrNote.parentItem.key) ||
      "";
    if (pKey) return `parent:${pKey}`;
    const k = (itemOrNote && itemOrNote.key) || String(itemOrNote || "");
    return `item:${k}`;
  }

  function computePaletteHash(taxonomy) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : CommandCenterCore.DEFAULT_SLOTS)
      .map((s) => ({ num: String(s.num), hex: String(s.hex || "").toUpperCase(), label: String(s.label || "") }));
    return CommandCenterCore.fnv1aHash(JSON.stringify(slots));
  }

  function extractLensHitsFromSynthesis(synthesis) {
    const out = [];
    const seen = new Set();
    const push = (name) => {
      const s = String(name || "").trim();
      if (!s || seen.has(s.toLowerCase())) return;
      seen.add(s.toLowerCase());
      out.push(s);
    };
    const blocks = Array.isArray(synthesis?.projectConnectionsList)
      ? synthesis.projectConnectionsList
      : synthesis?.projectConnections
      ? [synthesis.projectConnections]
      : [];
    for (const blk of blocks) {
      for (const it of Array.isArray(blk?.items) ? blk.items : []) {
        if (it && it.lens) push(it.lens);
      }
    }
    return out;
  }

  function mergeRunHistories(indexRuns, noteRuns) {
    const map = new Map();
    const order = [];
    const pushAll = (arr) => {
      for (const r of Array.isArray(arr) ? arr : []) {
        if (!r || typeof r !== "object") continue;
        const norm = CommandCenterCore.createRunLedgerEntry(r);
        if (!map.has(norm.runId)) {
          map.set(norm.runId, norm);
          order.push(norm.runId);
        } else {
          const prev = map.get(norm.runId);
          if (!prev.summarySnapshot && norm.summarySnapshot) map.set(norm.runId, norm);
        }
      }
    };
    pushAll(noteRuns);
    pushAll(indexRuns);
    return order
      .map((id) => map.get(id))
      .sort((a, b) => {
        const va = parseInt(String(a.version || "v0").replace(/^v/i, ""), 10) || 0;
        const vb = parseInt(String(b.version || "v0").replace(/^v/i, ""), 10) || 0;
        return va - vb || String(a.timestampISO || "").localeCompare(String(b.timestampISO || ""));
      });
  }

  async function resolveParentAndSummaryNote(itemOrId) {
    let item = null;
    if (typeof itemOrId === "number" || (typeof itemOrId === "string" && /^\d+$/.test(itemOrId))) {
      item = await Zotero.Items.getAsync(Number(itemOrId));
    } else if (itemOrId && typeof itemOrId === "object" && typeof itemOrId.id === "number") {
      item = itemOrId;
    } else if (itemOrId && itemOrId.itemID) {
      item = await Zotero.Items.getAsync(Number(itemOrId.itemID));
    }
    if (!item || item.deleted) return { parent: null, summaryNote: null, pdfAtt: null };

    let parent = item;
    let summaryNote = null;
    if ((item.isNote?.() || item.isAttachment?.()) && item.parentItemID) {
      const p = await Zotero.Items.getAsync(item.parentItemID);
      if (p && !p.deleted) parent = p;
    }
    if (item.isNote?.() && (String(item.getNote() || "").includes("<h1>📊 AI Taxonomy Summary — ") || item.hasTag?.("#ai-summary"))) {
      summaryNote = item;
    }
    if (!summaryNote && parent && typeof parent.getNotes === "function") {
      // Shared groups: prefer this coder's own summary note, then fall back to any summary
      const inGroup = inspectZoteroLibraryCapabilities(parent.libraryID).isGroup;
      const myTag = inGroup ? CommandCenterCore.formatCoderTag(getCoderId()) : "";
      let fallback = null;
      for (const nId of parent.getNotes()) {
        const n = await Zotero.Items.getAsync(nId);
        if (n && !n.deleted && (String(n.getNote() || "").includes("<h1>📊 AI Taxonomy Summary — ") || n.hasTag?.("#ai-summary"))) {
          if (!myTag || n.hasTag?.(myTag)) {
            summaryNote = n;
            break;
          }
          if (!fallback) fallback = n;
        }
      }
      if (!summaryNote) summaryNote = fallback;
    }
    let pdfAtt = null;
    if (item.isPDFAttachment?.() && isSourcePDFAttachment(item)) {
      pdfAtt = item;
    } else if (parent && typeof parent.getAttachments === "function") {
      for (const aId of parent.getAttachments()) {
        const a = await Zotero.Items.getAsync(aId);
        if (a && !a.deleted && isSourcePDFAttachment(a)) {
          pdfAtt = a;
          break;
        }
      }
    }
    return { parent, summaryNote, pdfAtt };
  }

  async function getRunHistoryForZoteroItem(itemOrId) {
    const { parent, summaryNote } = await resolveParentAndSummaryNote(itemOrId);
    const key = getZoteroLedgerKey(summaryNote || parent, parent);
    const ledgerMap = getRunLedgerIndex();
    const indexRuns = Array.isArray(ledgerMap[key]) ? ledgerMap[key] : [];
    let noteRuns = [];
    if (summaryNote && typeof summaryNote.getNote === "function") {
      noteRuns = CommandCenterCore.parseRunLedgerBlock(summaryNote.getNote() || "");
    }
    return mergeRunHistories(indexRuns, noteRuns);
  }

  async function recordRunLedgerForZoteroNote(
    targetNote,
    parent,
    {
      plan = null,
      synthesis = null,
      taxonomy = null,
      cfg = null,
      modelTier = "bulk",
      activeProfiles = [],
      readingTier = "",
      audit = null,
      pass2Only = false,
      outputAssets = [],
      summaryHtml = "",
      restoredFromRunId = "",
    } = {}
  ) {
    if (!targetNote) return null;
    const tax = taxonomy || resolveTaxonomy();
    const resolvedCfg = cfg || getLlmConfig(modelTier);
    const key = getZoteroLedgerKey(targetNote, parent);
    const ledgerMap = getRunLedgerIndex();
    const indexRuns = Array.isArray(ledgerMap[key]) ? ledgerMap[key] : [];
    const noteRuns = CommandCenterCore.parseRunLedgerBlock(targetNote.getNote() || "");
    const existing = mergeRunHistories(indexRuns, noteRuns);

    const bySlot = (plan && plan.stats && plan.stats.bySlot) || (audit && audit.bySlot) || {};
    const rawHtmlForSnap = String(summaryHtml || targetNote.getNote() || "")
      .replace(/<!--\s*TPT_RUN_LEDGER_V1\s+[\s\S]*?\s*-->/g, "")
      .trim();
    const safeSnapHtml =
      rawHtmlForSnap.length <= 16000 && CommandCenterCore.isCompleteSummaryBlock(rawHtmlForSnap)
        ? rawHtmlForSnap
        : "";
    const entryInput = {
      provider: resolvedCfg.provider || "",
      model: resolvedCfg.model || "",
      modelTier: resolvedCfg.tier || modelTier || "bulk",
      paletteHash: computePaletteHash(tax),
      objectiveSnapshots: (Array.isArray(activeProfiles) ? activeProfiles : []).map((p) => ({
        id: p.id,
        name: p.name,
        version: p.version || "1.0",
        color: p.color,
      })),
      pass1Verified: Array.isArray(plan?.highlights) ? plan.highlights.length : Number(audit?.verified || 0),
      pass1Dropped: Array.isArray(plan?.skipped) ? plan.skipped.length : Number(audit?.skipped || 0),
      bySlot,
      readingTier: readingTier || "",
      thesis: String(synthesis?.thesis || "").trim(),
      lensHits: extractLensHitsFromSynthesis(synthesis),
      auditHealth: audit ? audit.summaryBadge || audit.status || "" : "",
      outputAssets,
      pass2Only: Boolean(pass2Only),
      restoredFromRunId: restoredFromRunId || undefined,
      summarySnapshot:
        safeSnapHtml || rawHtmlForSnap || synthesis?.thesis
          ? {
              thesis: String(synthesis?.thesis || "").trim(),
              summaryBlock: safeSnapHtml,
              summaryBlockOmitted: !safeSnapHtml && Boolean(rawHtmlForSnap),
              projectConnectionsList: Array.isArray(synthesis?.projectConnectionsList)
                ? synthesis.projectConnectionsList
                : [],
            }
          : undefined,
    };

    const nextRuns = CommandCenterCore.appendRunLedgerEntry(existing, entryInput);
    const latestEntry = nextRuns[nextRuns.length - 1];

    // Upsert ledger comment cleanly into the Zotero #ai-summary note HTML
    const updatedHtml = CommandCenterCore.upsertRunLedgerBlock(targetNote.getNote() || "", nextRuns);
    targetNote.setNote(updatedHtml);
    if (!targetNote.hasTag?.("#ai-summary")) targetNote.addTag("#ai-summary");
    await targetNote.saveTx();

    ledgerMap[key] = nextRuns;
    saveRunLedgerIndex(ledgerMap);
    return latestEntry;
  }

  async function estimatePass2SavingsForZoteroItem(itemOrId) {
    const { pdfAtt } = await resolveParentAndSummaryNote(itemOrId);
    if (!pdfAtt) return Object.assign({}, CommandCenterCore.estimatePass2TokenSavings(0, 0), { quoteCount: 0, hasPdf: false });
    const plan = await buildPlanFromExistingAnnotations(pdfAtt, { preferAiTag: true });
    let quotesChars = 0;
    for (const h of plan.highlights || []) {
      quotesChars += String(h.text || "").length + String(h.reason || "").length;
    }
    const estPass1Chars = Math.max(quotesChars * 7, (plan.pagesScanned || 0) * 3200, plan.highlights.length > 0 ? 36000 : 0);
    const est = CommandCenterCore.estimatePass2TokenSavings(estPass1Chars, quotesChars);
    return Object.assign({}, est, { quoteCount: plan.highlights.length, hasPdf: true });
  }

  async function runSurgicalPass2ResynthesisForItem(
    itemOrId,
    { tier = "bulk", regenerateVisuals = false, profileIds = null } = {}
  ) {
    const { parent, pdfAtt } = await resolveParentAndSummaryNote(itemOrId);
    if (!pdfAtt) {
      throw new Error("No source PDF attachment found for this item to read verified Pass-1 annotations.");
    }
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const taxonomy = resolveTaxonomy();
    const plan = await buildPlanFromExistingAnnotations(pdfAtt, { taxonomy, preferAiTag: true });
    if (!plan || !plan.highlights || !plan.highlights.length) {
      throw new Error("No existing verified Pass-1 PDF annotations found on this attachment.");
    }
    const applyRes = await apply(pdfAtt, plan, {
      mode: "summary",
      attachPdf: Boolean(regenerateVisuals),
      attachSvg: false,
      profileIds,
      modelTier: cfg.tier || tier,
      pass2Only: true,
    });
    const runs = await getRunHistoryForZoteroItem(parent || pdfAtt);
    const tokenSavings = await estimatePass2SavingsForZoteroItem(parent || pdfAtt);
    return {
      entry: runs[runs.length - 1] || null,
      runs,
      applyResult: applyRes,
      cfg,
      tokenSavings,
    };
  }

  async function restoreRunSnapshotForZoteroItem(itemOrId, runId) {
    let { parent, summaryNote } = await resolveParentAndSummaryNote(itemOrId);
    const runs = await getRunHistoryForZoteroItem(parent || summaryNote || itemOrId);
    const target = runs.find((r) => r.runId === runId);
    if (!target) throw new Error(`Historical run not found: ${runId}`);

    const rawSnapHtml = target.summarySnapshot && target.summarySnapshot.summaryBlock ? target.summarySnapshot.summaryBlock : "";
    const snapHtml = CommandCenterCore.isCompleteSummaryBlock(rawSnapHtml) ? rawSnapHtml : "";
    const restoreLibID = (parent || summaryNote)?.libraryID;
    const restoreCaps = inspectZoteroLibraryCapabilities(restoreLibID);
    if (!restoreCaps.canWriteNotes) throw readOnlyError(restoreCaps);
    const restoreCoderTag = restoreCaps.isGroup ? CommandCenterCore.formatCoderTag(getCoderId()) : "";
    // Shared groups: never overwrite a teammate's summary note; restore into this coder's own note
    if (summaryNote && restoreCoderTag && !summaryNote.hasTag?.(restoreCoderTag)) summaryNote = null;
    if (!summaryNote) {
      if (!parent) throw new Error("No parent item or AI Taxonomy Summary note found for this item.");
      summaryNote = new Zotero.Item("note");
      summaryNote.libraryID = parent.libraryID;
      summaryNote.parentID = parent.id;
      const fallbackTitle = String(parent.getField?.("title") || parent.key || "Document").trim();
      const restoredHtml =
        snapHtml ||
        `<div data-schema-version="9"><h1>📊 AI Taxonomy Summary — ${TriageCore.escapeHtml(fallbackTitle)}</h1><p>${TriageCore.escapeHtml(target.thesis || "Restored from Run Provenance Ledger.")}</p></div>`;
      summaryNote.setNote(restoredHtml);
      summaryNote.addTag("#ai-summary");
      if (restoreCoderTag) summaryNote.addTag(restoreCoderTag);
      await summaryNote.saveTx();
    } else if (snapHtml) {
      summaryNote.setNote(snapHtml);
      await summaryNote.saveTx();
    }
    const taxonomy = resolveTaxonomy();
    const restoredEntry = await recordRunLedgerForZoteroNote(summaryNote, parent, {
      plan: {
        highlights: new Array(target.pass1Verified || 0),
        skipped: new Array(target.pass1Dropped || 0),
        stats: { bySlot: target.bySlot || {} },
      },
      synthesis: {
        thesis: target.thesis || "",
        projectConnectionsList: target.summarySnapshot?.projectConnectionsList || [],
      },
      taxonomy,
      cfg: { provider: target.provider, model: target.model, tier: target.modelTier },
      modelTier: target.modelTier || "bulk",
      activeProfiles: target.objectiveSnapshots || [],
      readingTier: target.readingTier || "",
      audit: { summaryBadge: target.auditHealth || "", bySlot: target.bySlot || {}, verified: target.pass1Verified || 0 },
      pass2Only: true,
      summaryHtml: snapHtml || summaryNote.getNote() || "",
      restoredFromRunId: target.runId,
    });
    const nextRuns = await getRunHistoryForZoteroItem(parent || summaryNote);
    return { restoredEntry, runs: nextRuns, restoredFrom: target };
  }

  // ── v1.15.0 Authoring Studio 2.0 (Distill · Scaffold · Critique · Neoteric) ─

  async function collectAuthoringSources(draft, { maxSources = 8 } = {}) {
    const out = [];
    const list = Array.isArray(draft?.sources) ? draft.sources.slice(0, maxSources) : [];
    for (const src of list) {
      if (!src) continue;
      let text = String(src.excerpt || "").trim();
      if (src.key) {
        try {
          const fresh = await extractZoteroItemContext(src.key, { maxChars: 5200 });
          if (fresh && fresh.excerpt) text = fresh.excerpt;
        } catch (_) {}
      }
      out.push({
        title: src.title || src.key || "Reference Source",
        citekey: src.citekey || "",
        text: text.slice(0, 5200),
      });
    }
    return out;
  }

  async function collectCorpusInsightsForAuthoring(draft) {
    const allProfs = CommandCenterCore.normalizeCommandCenterObjectives(getResearchProfiles());
    const siblingObjectives = allProfs.filter((p) => !p.archived && p.id !== draft?.id);
    const corpusStats = { totalPapers: 0, totalPassages: 0, underSaturatedLenses: [] };
    const slot7Gaps = [];
    try {
      const items = Array.isArray(lastCorpusSaturationItems) && lastCorpusSaturationItems.length
        ? lastCorpusSaturationItems
        : await scanLibraryCorpusForSaturation();
      corpusStats.totalPapers = items.length;
      corpusStats.totalPassages = items.reduce((a, p) => a + Number(p.verified || p.totalHighlights || 0), 0);
      if (draft) {
        const sat = CommandCenterCore.computeObjectiveSaturation(draft, items);
        if (Array.isArray(sat?.uncoveredLenses)) corpusStats.underSaturatedLenses = sat.uncoveredLenses.slice(0, 8);
      }
      for (const p of items.slice(0, 20)) {
        const gapsArr = Array.isArray(p.openGaps) ? p.openGaps : Array.isArray(p.gaps) ? p.gaps : [];
        for (const g of gapsArr) {
          const clean = String(g || "").trim();
          if (clean && slot7Gaps.length < 10) slot7Gaps.push(`${p.title || "Paper"}: ${clean}`);
        }
      }
    } catch (_) {}
    return { siblingObjectives, corpusStats, slot7Gaps, constellationBridges: [] };
  }

  async function runAuthoringDistill(draft, { tier = "bulk", language = "English" } = {}) {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const sources = await collectAuthoringSources(draft);
    const prompt = CommandCenterCore.buildFullObjectiveDistillPrompt(sources, { existingObjective: draft, language });
    const raw = await callTriageLlmWithIrbShield(cfg, prompt, { sleep: zoteroSleep });
    const parsed = CommandCenterCore.parseFullObjectiveDistillResponse(raw, {
      fallbackName: draft?.name || "Distilled Research Objective",
    });
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async function runAuthoringScaffold(draft, { tier = "bulk", pinnedSlots = {} } = {}) {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const sources = await collectAuthoringSources(draft);
    const prompt = CommandCenterCore.buildFillInBlankScaffoldPrompt(sources, { existingObjective: draft, pinnedSlots });
    const raw = await callTriageLlmWithIrbShield(cfg, prompt, { sleep: zoteroSleep });
    const parsed = CommandCenterCore.parseFillInBlankScaffoldResponse(raw, { pinnedSlots });
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async function runAuthoringCritique(draft, { tier = "bulk" } = {}) {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const sources = await collectAuthoringSources(draft);
    const { siblingObjectives, corpusStats } = await collectCorpusInsightsForAuthoring(draft);
    const prompt = CommandCenterCore.buildObjectiveCritiquePrompt(draft, sources, { siblingObjectives, corpusStats });
    const raw = await callTriageLlmWithIrbShield(cfg, prompt, { sleep: zoteroSleep });
    const parsed = CommandCenterCore.parseObjectiveCritiqueResponse(raw);
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async function runAuthoringNeoteric(draft, { tier = "frontier" } = {}) {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const sources = await collectAuthoringSources(draft);
    const { slot7Gaps, constellationBridges } = await collectCorpusInsightsForAuthoring(draft);
    const prompt = CommandCenterCore.buildNeotericAvenuesPrompt(draft, sources, { slot7Gaps, constellationBridges });
    const raw = await callTriageLlmWithIrbShield(cfg, prompt, { sleep: zoteroSleep });
    const parsed = CommandCenterCore.parseNeotericAvenuesResponse(raw);
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async function saveForkedNeotericObjective(avenue, baseObjective) {
    const forked = CommandCenterCore.forkNeotericAsObjective(avenue, baseObjective);
    const normProfile = CommandCenterCore.normalizeCommandCenterObjective(forked, 0);
    normProfile.lastSavedHash = CommandCenterCore.computeObjectiveContentHash(normProfile);
    const list = CommandCenterCore.normalizeCommandCenterObjectives(getResearchProfiles());
    list.unshift(normProfile);
    setResearchProfiles(list);
    let note = null;
    try {
      note = await saveResearchObjectiveAsZoteroNote(normProfile);
    } catch (_) {}
    return { profile: normProfile, note, forked };
  }

  // ── Target PDF Resolution ─────────────────────────────────────────────────

  function getActiveZoteroPaneSafe() {
    try {
      if (Zotero && typeof Zotero.getActiveZoteroPane === "function") {
        const azp = Zotero.getActiveZoteroPane();
        if (azp) return azp;
      }
      const mainWin = Zotero && typeof Zotero.getMainWindow === "function" ? Zotero.getMainWindow() : null;
      return mainWin && !isDead(mainWin) ? mainWin.ZoteroPane || null : null;
    } catch (_) {
      return null;
    }
  }

  function getSelectedItemsFallback() {
    try {
      const zp = getActiveZoteroPaneSafe();
      if (!zp || typeof zp.getSelectedItems !== "function") return [];
      const res = zp.getSelectedItems();
      return Array.isArray(res) ? res : [];
    } catch (_) {
      return [];
    }
  }

  function isSourcePDFAttachment(item) {
    if (!item || item.deleted || !item.isPDFAttachment?.()) return false;
    try {
      if (item.hasTag?.(PDF_BOOK_TAG)) return false;
    } catch (_) {}
    return true;
  }

  function findPdfAttachmentSync(items) {
    const list = Array.isArray(items) && items.length ? items : getSelectedItemsFallback();
    if (!list.length) return null;
    const item = list[0];
    if (!item) return null;
    if (isSourcePDFAttachment(item)) return item;
    if (item.isRegularItem?.()) {
      const attIDs = item.getAttachments?.() || [];
      for (const id of attIDs) {
        const att = Zotero.Items.get(id);
        if (isSourcePDFAttachment(att)) return att;
      }
    }
    return null;
  }

  function findAllPdfAttachmentsSync(items) {
    const list = Array.isArray(items) && items.length ? items : getSelectedItemsFallback();
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (!item) continue;
      if (isSourcePDFAttachment(item)) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          out.push(item);
        }
      } else if (item.isRegularItem?.()) {
        const attIDs = item.getAttachments?.() || [];
        for (const id of attIDs) {
          const att = Zotero.Items.get(id);
          if (isSourcePDFAttachment(att) && !seen.has(att.id)) {
            seen.add(att.id);
            out.push(att);
            break;
          }
        }
      }
    }
    return out;
  }

  async function getTargetPDF(items) {
    const list = Array.isArray(items) && items.length ? items : getSelectedItemsFallback();
    if (!list.length) return null;
    const item = list[0];
    if (!item) return null;
    if (isSourcePDFAttachment(item)) return item;
    if (item.isRegularItem?.()) {
      const best = await item.getBestAttachment?.();
      if (isSourcePDFAttachment(best)) return best;
      return findPdfAttachmentSync([item]);
    }
    return null;
  }

  async function inspectAttachmentTriageState(att, parent) {
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const anns = (att && typeof att.getAnnotations === "function" ? att.getAnnotations() : []) || [];
    let aiHighlightCount = 0;
    for (const a of anns) {
      try {
        if (tag && a.hasTag?.(tag)) aiHighlightCount++;
      } catch (_) {}
    }
    let hasSummaryNote = false;
    let hasPdfVisualBook = false;
    let hasSvgVisualBoard = false;
    if (parent && typeof parent.getNotes === "function") {
      for (const nId of parent.getNotes()) {
        try {
          const n = await Zotero.Items.getAsync(nId);
          if (n && String(n.getNote() || "").includes("<h1>📊 AI Taxonomy Summary — ")) {
            hasSummaryNote = true;
            break;
          }
        } catch (_) {}
      }
    }
    if (parent && typeof parent.getAttachments === "function") {
      for (const aId of parent.getAttachments()) {
        try {
          const a = await Zotero.Items.getAsync(aId);
          if (!a || !a.isAttachment?.()) continue;
          if (a.hasTag?.(PDF_BOOK_TAG)) hasPdfVisualBook = true;
          if (a.hasTag?.(SVG_BOARD_TAG)) hasSvgVisualBoard = true;
        } catch (_) {}
      }
    }
    return {
      aiHighlightCount,
      totalAnnotationCount: anns.length,
      hasSummaryNote,
      hasPdfVisualBook,
      hasSvgVisualBoard,
      alreadyTriaged: aiHighlightCount > 0 || hasSummaryNote,
    };
  }

  async function resolveTargetPDFs(items) {
    const list = Array.isArray(items) ? items : getSelectedItemsFallback();
    const seen = new Set();
    const targets = [];
    for (const item of list) {
      if (!item) continue;
      let att = null;
      let parent = null;
      if (isSourcePDFAttachment(item)) {
        att = item;
        parent = att.parentID ? await Zotero.Items.getAsync(att.parentID) : null;
      } else if (item.isRegularItem?.()) {
        parent = item;
        try {
          const best = await item.getBestAttachment?.();
          if (isSourcePDFAttachment(best)) att = best;
        } catch (_) {}
        if (!att) {
          const attIDs = item.getAttachments?.() || [];
          for (const id of attIDs) {
            const cand = await Zotero.Items.getAsync(id);
            if (isSourcePDFAttachment(cand)) {
              att = cand;
              break;
            }
          }
        }
      }
      if (!att || seen.has(att.id)) continue;
      seen.add(att.id);
      const meta = extractItemMetadata(parent, att);
      const state = await inspectAttachmentTriageState(att, parent);
      targets.push(
        Object.assign(
          {
            att,
            parent,
            attID: att.id,
            attKey: att.key,
            parentID: parent ? parent.id : null,
            parentKey: parent ? parent.key : "",
            title: meta.title,
            subtitle: meta.subtitle,
          },
          state
        )
      );
    }
    return targets;
  }

  function getActiveSelectedCollection(pane) {
    if (!pane) return null;
    if (typeof pane.getSelectedCollections === "function") {
      const cols = pane.getSelectedCollections();
      return (Array.isArray(cols) && cols[0]) || null;
    }
    return typeof pane.getSelectedCollection === "function" ? pane.getSelectedCollection() : null;
  }

  async function getCollectionPDFs(collection = null) {
    const col = collection || getActiveSelectedCollection(getActiveZoteroPaneSafe()) || null;
    if (!col) return { collectionName: "", collectionID: null, targets: [] };
    const items = typeof col.getChildItems === "function" ? col.getChildItems(false) : [];
    const targets = await resolveTargetPDFs(items);
    return {
      collectionName: String(col.name || "Collection"),
      collectionID: col.id,
      targets,
    };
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
    if (typeof att.getFilePathAsync === "function") {
      const localPath = await att.getFilePathAsync();
      if (!localPath) {
        throw new Error("PDF attachment file is not downloaded locally.");
      }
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
      const initPromise = await waitUntil(() => reader._internalReader?._primaryView?.initializedPromise, 20000, 100);
      if (!initPromise) {
        throw new Error("Zotero PDF reader primary view did not initialize in time.");
      }
      await initPromise;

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

  async function analyze(
    att,
    {
      llmOverride = null,
      onProgress = null,
      onRetry = null,
      onStage = null,
      engine = null,
      isCancelled = null,
      activeProfiles = null,
      skipEmptyText = false,
    } = {}
  ) {
    const taxonomy = resolveTaxonomy();
    if (typeof onStage === "function") onStage("extracting");
    const cfg = getLlmConfig();
    let pages = att.isPDFAttachment?.()
      ? await extractPages(att, { engine })
      : await extractModalityPages(att);
    if (!pages) {
      throw new Error("Unsupported attachment format. Supported: PDF, EPUB, HTML Snapshot, VTT, SRT, Whisper JSON.");
    }
    if (att.isPDFAttachment?.()) {
      pages = await runScannedPdfFallbackIfNeeded(att, pages, { cfg, onStage, isCancelled });
    }
    if (skipEmptyText) {
      const textCheck = TriageCore.hasExtractableText(pages);
      if (!textCheck.hasText) {
        const err = new Error("No extractable text layer (scanned/image-only PDF — run OCR or enable Vision/ocrmypdf fallback).");
        err.code = "NO_TEXT_LAYER";
        throw err;
      }
    }
    const effProfiles = Array.isArray(activeProfiles) ? activeProfiles : getActiveResearchProfiles();
    if (typeof onStage === "function") onStage("analyzing");
    if (!llmOverride && cfg.provider === "offline") {
      return TriageCore.runDeterministicOfflineTriage(pages, taxonomy, {
        maxPerPage: Number(getPref("maxPerPage", 3)) || 3,
        activeProfiles: effProfiles,
      });
    }
    const llm = llmOverride || ((prompt) => callTriageLlmWithIrbShield(cfg, prompt, { isCancelled, onRetry, sleep: zoteroSleep }));
    const plan = await TriageCore.runTriage({
      pages,
      taxonomy,
      opts: Object.assign(
        TriageCore.effectiveChunkOpts(cfg, {
          pagesPerChunk: getPref("chunk.pages", 4),
          overlapPages: getPref("chunk.overlap", 1),
          maxCharsPerChunk: getPref("chunk.maxChars", 24000),
          maxPerPage: getPref("maxPerPage", 3),
          skipReferences: getPref("chunk.skipReferences", true),
        }),
        {
          activeProfiles: effProfiles,
          outputLanguage: String(getPref("crossLingual.outputLanguage", "match-source") || "match-source"),
          includeGloss: Boolean(getPref("crossLingual.includeGloss", true)),
        }
      ),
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
    plan.audit = TriageCore.auditTriagePlan(plan, { pages, taxonomy, activeProfiles: effProfiles });
    return plan;
  }

  async function buildPlanFromExistingAnnotations(att, { taxonomy = null, preferAiTag = true } = {}) {
    if (!att || !att.isPDFAttachment?.()) {
      throw new Error("Target item is not a PDF attachment.");
    }
    const tax = taxonomy || resolveTaxonomy();
    const slots = tax.slots || [];
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const allAnns = (att.getAnnotations() || [])
      .slice()
      .sort((a, b) => String(a.annotationSortIndex || "").localeCompare(String(b.annotationSortIndex || "")));
    const aiOnly = tag ? allAnns.filter((a) => a.hasTag?.(tag)) : [];
    const chosen = preferAiTag && aiOnly.length ? aiOnly : allAnns;
    const highlights = [];
    let maxPageIdx = 0;

    for (let i = 0; i < chosen.length; i++) {
      const ann = chosen[i];
      const text = String(ann.annotationText || "").replace(/\s+/g, " ").trim();
      const rawComment = String(ann.annotationComment || "").replace(/\s+/g, " ").trim();
      const reason = rawComment.replace(/^\[AI\]\s*/i, "").trim();
      const finalText = text || reason;
      if (!finalText) continue;
      let pageIndex = 0;
      let rects = [];
      try {
        const pos = JSON.parse(ann.annotationPosition || "{}");
        if (Number.isInteger(pos.pageIndex) && pos.pageIndex >= 0) pageIndex = pos.pageIndex;
        if (Array.isArray(pos.rects)) rects = pos.rects;
      } catch (_) {}
      if (pageIndex > maxPageIdx) maxPageIdx = pageIndex;
      const pageLabel = String(ann.annotationPageLabel || "").trim() || String(pageIndex + 1);
      const hex = VisualBookCore.parseColorHexLoose(ann.annotationColor || "") || "#FFD400";
      const matchedSlot = VisualBookCore.matchHexToActiveSlot(hex, "", slots) || slots[0] || { num: "1" };
      highlights.push({
        id: `ex_${ann.key || i + 1}`,
        existingAnnotationKey: ann.key || "",
        pageIndex,
        pageLabel,
        slot: String(matchedSlot.num),
        quote: finalText,
        text: finalText,
        rects,
        sortIndex: String(ann.annotationSortIndex || ""),
        reason: text ? reason : "",
      });
    }

    const bySlot = {};
    for (const h of highlights) bySlot[h.slot] = (bySlot[h.slot] || 0) + 1;
    const plan = {
      pagesScanned: highlights.length ? maxPageIdx + 1 : 0,
      bodyPagesScanned: highlights.length ? maxPageIdx + 1 : 0,
      chunks: 0,
      highlights,
      skipped: [],
      takeaways: [],
      reusedExisting: true,
      stats: { verified: highlights.length, skipped: 0, bySlot, droppedTakeaways: 0, autoHealedChunks: 0 },
    };
    plan.audit = TriageCore.auditTriagePlan(plan, { taxonomy: tax });
    return plan;
  }

  function zoteroLibraryLinkPrefix(libraryID) {
    const lib = Zotero.Libraries.get(libraryID);
    if (lib && lib.libraryType === "group") {
      return `groups/${lib.groupID}`;
    }
    return "library";
  }

  // ── Pillar 3: Shared Group Library Preflight & Coder Identity ─────────────

  const GROUP_PIN_TAG = "#group-methodology-pin";
  let localExportDirCache = null;
  const groupPinStatusCache = new Map();

  /** Live capability matrix for a Zotero library (personal or group). Never throws. */
  function inspectZoteroLibraryCapabilities(libraryID = null) {
    let lib = null;
    try {
      lib = Zotero.Libraries.get(libraryID || Zotero.Libraries.userLibraryID);
    } catch (_) {
      lib = null;
    }
    if (!lib) {
      return CommandCenterCore.evaluateLibraryCapabilities({ isGroup: false, libraryID: libraryID || null, editable: true, filesEditable: true });
    }
    const isGroup = lib.libraryType === "group";
    const isFeed = lib.libraryType === "feed";
    return CommandCenterCore.evaluateLibraryCapabilities({
      isGroup,
      libraryID: lib.libraryID,
      groupID: isGroup ? lib.groupID || lib.id : null,
      libraryName: lib.name || (isFeed ? "Feed Library" : isGroup ? "Group Library" : "My Library"),
      editable: !isFeed && lib.editable !== false,
      filesEditable: !isFeed && lib.filesEditable !== false,
    });
  }

  function getSelectedLibraryID() {
    try {
      const zp = getActiveZoteroPaneSafe();
      const id =
        zp && typeof zp.getSelectedLibraryIDs === "function"
          ? zp.getSelectedLibraryIDs()?.[0]
          : zp && typeof zp.getSelectedLibraryID === "function"
          ? zp.getSelectedLibraryID()
          : null;
      return id || Zotero.Libraries.userLibraryID;
    } catch (_) {
      return Zotero.Libraries.userLibraryID;
    }
  }

  /**
   * Coder identity: explicit pref first, then a value derived from the signed-in
   * Zotero account (never hardcoded), then the neutral "coder1" fallback.
   */
  function getCoderId() {
    const explicit = CommandCenterCore.normalizeCoderId(getPref("coderId", ""));
    if (explicit) return explicit;
    try {
      const derived = CommandCenterCore.normalizeCoderId(Zotero.Users?.getCurrentUsername?.() || Zotero.Users?.getCurrentName?.() || "");
      if (derived) return derived;
      const uid = Zotero.Users?.getCurrentUserID?.();
      if (uid) return CommandCenterCore.normalizeCoderId(`u${uid}`);
    } catch (_) {}
    return "coder1";
  }

  function setCoderId(raw) {
    const id = CommandCenterCore.normalizeCoderId(raw);
    if (!id) return "";
    setPref("coderId", id);
    notifyCommandCenterChanged("coder-id");
    return id;
  }

  function hasExplicitCoderId() {
    return Boolean(CommandCenterCore.normalizeCoderId(getPref("coderId", "")));
  }

  /** First write into a shared group: confirm the coder id once (non-headless only). */
  function ensureCoderIdConfirmed(win = null) {
    if (hasExplicitCoderId()) return getCoderId();
    const proposed = getCoderId();
    try {
      const w = win || Zotero.getMainWindow();
      const input = { value: proposed };
      const okPressed = Services.prompt.prompt(
        w,
        "Coder Identity for Shared Group",
        "Shared Zotero groups stamp your AI annotations and notes with a coder tag (#coder-<id>) so Clear Triage never removes a teammate's work.\n\nEnter 2 to 12 letters or digits (for example, your initials):",
        input,
        null,
        { value: false }
      );
      if (okPressed) return setCoderId(input.value) || setCoderId(proposed) || proposed;
    } catch (_) {}
    return setCoderId(proposed) || proposed;
  }

  /**
   * Group write context used by every mutating action. In groups, writes carry
   * `#coder-<id>` and the `[AI · ID]` comment prefix; personal libraries keep legacy behavior.
   */
  function getGroupWriteContext(libraryID, { win = null, localExportDir = null, confirmCoder = true } = {}) {
    const caps = inspectZoteroLibraryCapabilities(libraryID);
    const stamped = caps.isGroup && caps.canWriteAnnotations;
    const coderId = caps.isGroup ? (confirmCoder ? ensureCoderIdConfirmed(win) : getCoderId()) : getCoderId();
    return {
      caps,
      coderId,
      stamped,
      coderTag: stamped ? CommandCenterCore.formatCoderTag(coderId) : "",
      commentPrefix: stamped ? CommandCenterCore.formatCoderPrefix(coderId) : "[AI]",
      clearScope: caps.defaultClearScope,
      localExportDir: localExportDir || null,
      localExports: [],
      localSkipped: [],
      win,
    };
  }

  function readOnlyError(caps) {
    const err = new Error(
      `${caps.readOnlyTooltip || "Read-Only Zotero Group"}: "${caps.libraryName}" does not allow writing notes, annotations, tags, or attachments. Previews and local exports remain available.`
    );
    err.code = "TPT_READ_ONLY_LIBRARY";
    err.caps = caps;
    return err;
  }

  function itemOwnedByCoder(item, ctx) {
    if (!ctx || !ctx.stamped) return true;
    const tags = typeof item?.getTags === "function" ? item.getTags() : [];
    const comment = item?.isAnnotation?.() ? String(item.annotationComment || "") : "";
    return CommandCenterCore.extractCoderIdFromAnnotation(tags, comment) === ctx.coderId;
  }

  async function pickLocalExportFolder(win, title = "Choose a local folder for triage outputs") {
    try {
      const w = win || Zotero.getMainWindow();
      if (!w) return null;
      const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
      initFilePickerSafe(fp, w, title, fp.modeGetFolder);
      const rv = await new Promise((resolve) => fp.open(resolve));
      if (rv !== fp.returnOK || !fp.file || !fp.file.path) return null;
      return fp.file.path;
    } catch (e) {
      logError(e);
      return null;
    }
  }

  async function resolveLocalExportDir(ctx) {
    if (ctx.localExportDir) return ctx.localExportDir;
    const prefDir = String(getPref("group.localExportDir", "") || "").trim();
    if (prefDir) {
      try {
        if (await IOUtils.exists(prefDir)) {
          ctx.localExportDir = prefDir;
          return prefDir;
        }
      } catch (_) {}
    }
    if (localExportDirCache) {
      ctx.localExportDir = localExportDirCache;
      return localExportDirCache;
    }
    const picked = await pickLocalExportFolder(
      ctx.win,
      ctx.caps.mode === "group_notes_only"
        ? "Notes-Only Zotero Group: choose a local folder for PDF / HTML / SVG outputs"
        : "Read-Only Zotero Library: choose a local folder for export outputs"
    );
    if (picked) {
      localExportDirCache = picked;
      ctx.localExportDir = picked;
    }
    return picked;
  }

  /**
   * Writes a generated output: attaches to the Zotero item when files are editable,
   * otherwise saves it locally (folder picker once per session). Never throws for
   * permission reasons.
   */
  async function writeOutputAsset(ctx, args) {
    if (!ctx || ctx.caps.canAttachFiles) {
      try {
        return await upsertVisualAttachment(Object.assign({}, args, { coderTag: ctx?.coderTag || "", groupScoped: Boolean(ctx?.stamped) }));
      } catch (e) {
        if (!ctx) throw e;
        logError(e);
      }
    }
    const baseTitle = String((args.parent && args.parent.getField("title")) || (args.att && args.att.getField("title")) || "Document")
      .replace(/\.pdf$/i, "")
      .trim()
      .slice(0, 80);
    const coderSuffix = ctx.stamped ? ` (${ctx.coderId.toUpperCase()})` : "";
    const fileName = `${TriageCore.sanitizeFileName(`${args.titlePrefix} — ${baseTitle}${coderSuffix}`)}.${args.ext}`;
    const dir = await resolveLocalExportDir(ctx);
    if (!dir) {
      ctx.localSkipped.push(fileName);
      return null;
    }
    const path = PathUtils.join(dir, fileName);
    try {
      if (args.data instanceof Uint8Array) await IOUtils.write(path, args.data);
      else await IOUtils.writeUTF8(path, String(args.data || ""));
      ctx.localExports.push(path);
    } catch (e) {
      logError(e);
      ctx.localSkipped.push(fileName);
    }
    return null;
  }

  function announceLocalExports(ctx) {
    if (!ctx || (!ctx.localExports.length && !ctx.localSkipped.length)) return;
    const lines = [];
    if (ctx.localExports.length) {
      lines.push(`${ctx.caps.badgeLabel} group: saved ${ctx.localExports.length} output file(s) locally instead of attaching.`);
      lines.push(ctx.localExportDir || "");
    }
    if (ctx.localSkipped.length) lines.push(`Skipped ${ctx.localSkipped.length} output file(s) (no local folder chosen).`);
    showProgressNote("📁 Local Export (Group Permissions)", lines.filter(Boolean));
  }

  // ── Pinned Group Methodology Standard ─────────────────────────────────────

  async function findGroupStandardPinNote(libraryID) {
    const libID = libraryID || getSelectedLibraryID();
    try {
      const s = new Zotero.Search();
      s.libraryID = libID;
      s.addCondition("itemType", "is", "note");
      s.addCondition("tag", "is", GROUP_PIN_TAG);
      const ids = await s.search();
      let best = null;
      for (const id of ids || []) {
        const n = await Zotero.Items.getAsync(id);
        if (!n || n.deleted) continue;
        if (!best || String(n.dateModified || "") > String(best.dateModified || "")) best = n;
      }
      return best;
    } catch (e) {
      logError(e);
      return null;
    }
  }

  async function getGroupStandardStatus(libraryID = null, { useCache = false } = {}) {
    const libID = libraryID || getSelectedLibraryID();
    if (useCache && groupPinStatusCache.has(libID)) return groupPinStatusCache.get(libID);
    const caps = inspectZoteroLibraryCapabilities(libID);
    const note = await findGroupStandardPinNote(libID);
    const pinned = note ? CommandCenterCore.parseGroupStandardPin(note.getNote()) : null;
    const taxonomy = resolveTaxonomy();
    const cmp = CommandCenterCore.compareLocalVsGroupStandard({ slots: taxonomy.slots }, getResearchProfiles(), pinned);
    const status = Object.assign({}, cmp, { caps, pinned, noteKey: note ? note.key : "", noteID: note ? note.id : null });
    groupPinStatusCache.set(libID, status);
    return status;
  }

  /** Creates/updates the standalone #group-methodology-pin note in the target group. */
  async function pinPackAsGroupStandard({ libraryID = null, packName = "", version = "", win = null } = {}) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (!caps.canWriteNotes) throw readOnlyError(caps);
    const coderId = caps.isGroup ? ensureCoderIdConfirmed(win) : getCoderId();
    const existing = await findGroupStandardPinNote(libID);
    const prior = existing ? CommandCenterCore.parseGroupStandardPin(existing.getNote()) : null;
    const activePackId = getActiveStudyPackId();
    const activePack = activePackId ? getSavedPacks().find((p) => p.id === activePackId) : null;
    const nextVersion = version || (prior ? CommandCenterCore.bumpSemverMinor(prior.version) : (activePack && activePack.version) || "1.0");
    const taxonomy = resolveTaxonomy();
    const pin = CommandCenterCore.serializeGroupStandardPin({
      packName: packName || (activePack && activePack.name) || (prior && prior.packName) || "Lab Methodology Standard",
      version: nextVersion,
      pinnedBy: coderId,
      dateISO: new Date().toISOString().slice(0, 10),
      taxonomy: { slots: taxonomy.slots },
      objectives: getResearchProfiles(),
    });
    const note = existing || new Zotero.Item("note");
    if (!existing) note.libraryID = libID;
    note.setNote(pin.html);
    if (!note.hasTag?.(GROUP_PIN_TAG)) note.addTag(GROUP_PIN_TAG);
    if (!note.hasTag?.("#taxonomy-triage")) note.addTag("#taxonomy-triage");
    await note.saveTx();
    groupPinStatusCache.delete(libID);
    notifyCommandCenterChanged("group-standard-pinned");
    return { noteID: note.id, noteKey: note.key, version: pin.payload.version, created: !existing, payload: pin.payload };
  }

  /** Applies the pinned lab standard locally (snapshot first, so it is reversible). */
  async function syncFromGroupStandard(libraryID = null) {
    const libID = libraryID || getSelectedLibraryID();
    const status = await getGroupStandardStatus(libID);
    if (!status.pinned) return { synced: false, reason: "No pinned lab standard in this library." };
    const merged = CommandCenterCore.applyGroupStandardToLocal(status.pinned, { localObjectives: getResearchProfiles() });
    if (!merged) return { synced: false, reason: "Pinned standard could not be parsed." };
    const current = getCommandCenterWorkspaceState();
    setWorkspaceSnapshots(
      CommandCenterCore.pushWorkspaceSnapshot(getWorkspaceSnapshots(), current, {
        reason: "group-standard-sync",
        label: `Before Lab Standard v${merged.version} sync`,
      })
    );
    applyCommandCenterWorkspaceState(
      Object.assign({}, current, { palette: merged.slots, objectives: merged.objectives }),
      { syncSuite: true, reason: `Lab Standard v${merged.version} sync` }
    );
    groupPinStatusCache.delete(libID);
    return { synced: true, version: merged.version, packName: merged.packName };
  }

  // Items-pane banner: "📌 Lab Standard vX.Y available [Sync]"
  const BANNER_ID = "tpt-group-standard-banner";

  function removeGroupStandardBanner(win) {
    try {
      win?.document?.getElementById(BANNER_ID)?.remove();
    } catch (_) {}
  }

  async function refreshGroupStandardBanner(win) {
    if (isDead(win) || !win.document) return;
    const libID = getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (!caps.isGroup) {
      removeGroupStandardBanner(win);
      return;
    }
    const status = await getGroupStandardStatus(libID);
    removeGroupStandardBanner(win);
    if (!status.hasStandard || status.inSync) return;
    const doc = win.document;
    const anchor =
      doc.getElementById("zotero-toolbar-item-tree") ||
      doc.getElementById("zotero-items-toolbar") ||
      doc.getElementById("zotero-items-pane-content");
    if (!anchor || !anchor.parentNode) return;
    const HTML_NS = "http://www.w3.org/1999/xhtml";
    const bar = doc.createElementNS(HTML_NS, "div");
    bar.id = BANNER_ID;
    bar.setAttribute("role", "status");
    bar.style.cssText =
      "display:flex;align-items:center;gap:8px;padding:5px 10px;font-size:12px;background:rgba(139,92,246,0.14);border-bottom:1px solid rgba(139,92,246,0.45);";
    const label = doc.createElementNS(HTML_NS, "span");
    label.textContent = `${status.bannerLabel} · ${status.summary}`;
    label.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
    const btn = doc.createElementNS(HTML_NS, "button");
    btn.textContent = "Sync";
    btn.title = "Apply the pinned lab palette and objectives locally (a workspace snapshot is saved first)";
    btn.addEventListener("click", async () => {
      try {
        const res = await syncFromGroupStandard(libID);
        showProgressNote("📌 Lab Standard", [res.synced ? `Synced Lab Standard v${res.version} (${res.packName}).` : res.reason]);
      } catch (e) {
        logError(e);
      }
      refreshGroupStandardBanner(win).catch(logError);
    });
    const close = doc.createElementNS(HTML_NS, "button");
    close.textContent = "✕";
    close.title = "Dismiss";
    close.addEventListener("click", () => removeGroupStandardBanner(win));
    bar.append(label, btn, close);
    anchor.parentNode.insertBefore(bar, anchor.nextSibling);
  }

  const bannerListeners = [];
  const bannerPendingWins = new Set();

  function attachGroupStandardBanner(win) {
    if (isDead(win)) return;
    const bindNow = () => {
      if (isDead(win) || !bannerPendingWins.has(win)) return false;
      const cv = win?.ZoteroPane?.collectionsView;
      if (!cv || !cv.onSelect || typeof cv.onSelect.addListener !== "function") return false;
      bannerPendingWins.delete(win);
      if (bannerListeners.some((l) => l.win === win)) return true;
      const fn = () => {
        refreshGroupStandardBanner(win).catch(logError);
      };
      cv.onSelect.addListener(fn);
      bannerListeners.push({ win, fn });
      refreshGroupStandardBanner(win).catch(logError);
      return true;
    };
    bannerPendingWins.add(win);
    try {
      if (bindNow()) return;
      Promise.resolve(Zotero.uiReadyPromise)
        .then(() => {
          if (!bindNow() && bannerPendingWins.has(win) && !isDead(win)) {
            win.setTimeout?.(() => {
              bindNow();
              bannerPendingWins.delete(win);
            }, 300);
          }
        })
        .catch(logError);
    } catch (e) {
      logError(e);
    }
  }

  function detachGroupStandardBanner(win) {
    if (win) bannerPendingWins.delete(win);
    else bannerPendingWins.clear();
    for (let i = bannerListeners.length - 1; i >= 0; i--) {
      const l = bannerListeners[i];
      if (win && l.win !== win) continue;
      try {
        l.win?.ZoteroPane?.collectionsView?.onSelect?.removeListener?.(l.fn);
      } catch (_) {}
      removeGroupStandardBanner(l.win);
      bannerListeners.splice(i, 1);
    }
    if (win) removeGroupStandardBanner(win);
  }

  // ── Team IRR harvest from a shared group collection ───────────────────────

  /**
   * Harvests coder-stamped highlights on PDFs in the selected collection (or whole
   * library) and builds shared multi-coder units for computeInterRaterReliability.
   */
  async function scanGroupCollectionForIRR({ libraryID = null, collectionID = null } = {}) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    const taxonomy = resolveTaxonomy();
    let pdfs = [];
    try {
      if (collectionID) {
        const col =
          Zotero.Collections && typeof Zotero.Collections.getAsync === "function"
            ? await Zotero.Collections.getAsync(collectionID)
            : Zotero.Collections.get(collectionID);
        if (col) pdfs = (await getCollectionPDFs(col)).targets || [];
      }
      if (!pdfs.length) {
        const s = new Zotero.Search();
        s.libraryID = libID;
        s.addCondition("itemType", "is", "attachment");
        const ids = await s.search();
        for (const id of ids || []) {
          const a = await Zotero.Items.getAsync(id);
          if (a && a.isPDFAttachment?.()) pdfs.push({ att: a });
        }
      }
    } catch (e) {
      logError(e);
    }
    const codings = [];
    let scannedPdfs = 0;
    for (const t of pdfs) {
      const att = t.att || t;
      if (!att || !att.isPDFAttachment?.()) continue;
      scannedPdfs++;
      const parent = att.parentID ? await Zotero.Items.getAsync(att.parentID) : null;
      for (const ann of att.getAnnotations() || []) {
        const tags = ann.getTags();
        const comment = String(ann.annotationComment || "");
        const coderId = CommandCenterCore.extractCoderIdFromAnnotation(tags, comment);
        if (!coderId) continue;
        let page = "";
        try {
          page = String((JSON.parse(ann.annotationPosition || "{}").pageIndex || 0) + 1);
        } catch (_) {}
        codings.push({
          coderId,
          sourceKey: att.key,
          sourceTitle: parent ? parent.getField("title") : att.getField("title"),
          page,
          quote: String(ann.annotationText || ""),
          color: ann.annotationColor,
          annotationKey: ann.key,
        });
      }
    }
    const harvest = CommandCenterCore.buildCodedUnitsFromCodings(codings, { taxonomy });
    return Object.assign(harvest, { caps, scannedPdfs, codingCount: codings.length, codings, taxonomy });
  }


  function getSelectedCollectionInfo() {
    try {
      const zp = getActiveZoteroPaneSafe();
      const col = zp ? getActiveSelectedCollection(zp) : null;
      const libID = getSelectedLibraryID();
      return {
        libraryID: libID,
        collectionID: col ? col.id : null,
        collectionName: col ? String(col.name || "Collection") : "",
        caps: inspectZoteroLibraryCapabilities(libID),
      };
    } catch (_) {
      return { libraryID: Zotero.Libraries.userLibraryID, collectionID: null, collectionName: "", caps: inspectZoteroLibraryCapabilities(null) };
    }
  }

  /** Multi-select picker for teammate coding bundles (.json tpt-irr-bundle-v1, .qdpx, .qde). */
  async function loadIrrCodingFilesViaPicker(win) {
    const w = win || Zotero.getMainWindow();
    if (!w) return { codings: [], units: [], files: [] };
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    initFilePickerSafe(fp, w, "Import teammate coding bundles (.json / .qdpx / .qde)", fp.modeOpenMultiple);
    fp.appendFilter("Coding bundles (*.json; *.qdpx; *.qde)", "*.json; *.qdpx; *.qde");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK) return { codings: [], units: [], files: [] };
    const taxonomy = resolveTaxonomy();
    const codings = [];
    const units = [];
    const files = [];
    const errors = [];
    const en = fp.files;
    while (en && en.hasMoreElements()) {
      const f = en.getNext().QueryInterface(Components.interfaces.nsIFile);
      try {
        const bytes = await IOUtils.read(f.path);
        const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
        const parsed = isZip
          ? CommandCenterCore.parseIrrCodingInput(bytes, { taxonomy, triageCore: TriageCore })
          : CommandCenterCore.parseIrrCodingInput(await IOUtils.readUTF8(f.path), { taxonomy, triageCore: TriageCore });
        codings.push(...parsed.codings);
        units.push(...parsed.units);
        files.push(f.leafName);
      } catch (e) {
        errors.push(`${f.leafName}: ${e.message || e}`);
      }
    }
    return { codings, units, files, errors };
  }

  function getAdjudicationLog(libraryID = null) {
    try {
      const raw = JSON.parse(String(getPref("irr.adjudications", "{}") || "{}"));
      const key = String(libraryID || "default");
      return Array.isArray(raw[key]) ? raw[key] : [];
    } catch (_) {
      return [];
    }
  }

  function saveAdjudicationLog(libraryID, records) {
    let raw = {};
    try {
      raw = JSON.parse(String(getPref("irr.adjudications", "{}") || "{}")) || {};
    } catch (_) {
      raw = {};
    }
    raw[String(libraryID || "default")] = (Array.isArray(records) ? records : []).slice(-2000);
    setPref("irr.adjudications", JSON.stringify(raw));
  }

  /** Saves the documented adjudication log as a Zotero note (group-aware, coder-stamped). */
  async function saveAdjudicationLogAsZoteroNote({ libraryID = null, irr = null, records = [], apaParagraph = "", studyName = "" } = {}) {
    const libID = libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (!caps.canWriteNotes) throw readOnlyError(caps);
    const coderId = getCoderId();
    const esc = TriageCore.escapeHtml;
    const rows = (records || [])
      .map(
        (r) =>
          `<tr><td>${esc(r.unitId)}</td><td>${esc(r.quote).slice(0, 400)}</td><td>${esc(Object.entries(r.ratings || {}).map(([c, s]) => `${c.toUpperCase()}: ${s}`).join(", "))}</td><td>${esc(String(r.consensusSlot))}</td><td>${esc(r.rationale)}</td><td>${esc(r.adjudicatedBy)}</td><td>${esc(r.dateISO)}</td></tr>`
      )
      .join("");
    const html = [
      `<h1>👥 IRR Adjudication Log${studyName ? `: ${esc(studyName)}` : ""}</h1>`,
      irr ? `<p><strong>${esc(irr.methodLabel || "IRR")}</strong> κ = ${irr.kappa == null ? "n/a" : irr.kappa.toFixed(3)} (${esc(irr.label)}) · ${irr.N_coders} coders · ${irr.N_units} units · agreement ${irr.percentAgreement == null ? "n/a" : irr.percentAgreement.toFixed(1)}%</p>` : "",
      apaParagraph ? `<h2>APA 7 Reliability Paragraph</h2><p>${esc(apaParagraph)}</p>` : "",
      "<h2>Consensus Decisions</h2>",
      `<table><tr><th>Unit</th><th>Quote</th><th>Coder slots</th><th>Consensus</th><th>Rationale</th><th>By</th><th>Date</th></tr>${rows}</table>`,
    ].join("\n");
    const note = new Zotero.Item("note");
    note.libraryID = libID;
    note.setNote(html);
    note.addTag("#irr-adjudication");
    note.addTag("#taxonomy-triage");
    if (caps.isGroup) note.addTag(CommandCenterCore.formatCoderTag(coderId));
    await note.saveTx();
    return { noteID: note.id, noteKey: note.key };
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

  async function runOptionalSynthesis({
    title,
    plan,
    taxonomy,
    slots,
    activeProfile = null,
    activeProfiles = null,
    modelTier = "bulk",
    llmOverride = null,
    isCancelled = null,
    onRetry = null,
  }) {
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
        outputLanguage: String(getPref("crossLingual.outputLanguage", "match-source") || "match-source"),
      });
      const cfg = getTierLlmConfig(modelTier);
      const raw = llmOverride
        ? await llmOverride(prompt)
        : await callTriageLlmWithIrbShield(cfg, prompt, { isCancelled, onRetry, sleep: zoteroSleep });
      return TriageCore.parseAndValidateSynthesis(raw, {
        highlights: filteredHl,
        taxonomy,
        activeProfile,
        activeProfiles,
      });
    } catch (e) {
      if (isCancelled && isCancelled()) throw e;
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

  async function upsertVisualAttachment({ parent, att, ext, contentType, tag, titlePrefix, data, coderTag = "", groupScoped = false }) {
    const baseTitle = String((parent && parent.getField("title")) || (att && att.getField("title")) || "Document")
      .replace(/\.pdf$/i, "")
      .trim()
      .slice(0, 80);
    const safeStem = TriageCore.sanitizeFileName(`${titlePrefix} — ${baseTitle}`);
    const coderLabel = groupScoped && coderTag ? ` (${coderTag.replace(/^#coder-/, "").toUpperCase()})` : "";
    const fullTitle = `${titlePrefix} — ${baseTitle}${coderLabel}.${ext}`;

    // Identify prior matching attachment(s) on parent before importing so we can replace idempotently
    const priorToRemove = [];
    if (parent && typeof parent.getAttachments === "function") {
      for (const oldId of parent.getAttachments()) {
        const oldAtt = await Zotero.Items.getAsync(oldId);
        // In shared groups only replace this coder's own prior output (never a teammate's)
        if (oldAtt && oldAtt.isAttachment?.() && oldAtt.hasTag(tag) && (!groupScoped || !coderTag || oldAtt.hasTag(coderTag))) {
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
        if (groupScoped && coderTag) created.addTag(coderTag);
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
      attachHtmlBrief = false,
      attachDefenseQA = false,
      layout = null,
      theme = null,
      profileId = null,
      profileIds = null,
      generateDiagram = null,
      includeVisualTaxonomyKey = null,
      includeVisualObjectiveBrief = null,
      includeNoteTaxonomyKey = null,
      includeNoteObjectiveBrief = null,
      synthesisOverride = null,
      llmOverride = null,
      writeReadingTierTags = null,
      modelTier = "bulk",
      pass2Only = false,
      onStatus = null,
      isCancelled = null,
      onRetry = null,
      writeCtx = null,
      localExportDir = null,
    } = {}
  ) {
    const taxonomy = resolveTaxonomy();
    const slotMap = new Map(taxonomy.slots.map((s) => [String(s.num), s]));
    const includeSet = Array.isArray(slots) ? new Set(slots.map(String)) : null;
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const usePrefix = !!getPref("comment.prefix", true);

    // Pillar 3 preflight: library capabilities + coder identity before ANY write
    const gctx = writeCtx || getGroupWriteContext(att.libraryID, { win: Zotero.getMainWindow(), localExportDir });
    if (!gctx.caps.canWriteNotes) throw readOnlyError(gctx.caps);

    const existingAnns = att.getAnnotations() || [];
    const existingSet = new Set();
    const existingKeyBySig = new Map();
    for (const ex of existingAnns) {
      // Shared groups: only this coder's own pass counts as "already present", so every
      // teammate can code the same passage independently (required for IRR).
      if (gctx.stamped && !itemOwnedByCoder(ex, gctx)) continue;
      try {
        const pos = JSON.parse(ex.annotationPosition || "{}");
        const txt = String(ex.annotationText || "").trim();
        if (txt) {
          const sig = `${pos.pageIndex ?? 0}::${txt}`;
          existingSet.add(sig);
          if (ex.key && !existingKeyBySig.has(sig)) existingKeyBySig.set(sig, ex.key);
        }
      } catch (_) {
        /* ignore */
      }
    }

    const annKeyMap = new Map();
    for (const h of plan.highlights || []) {
      if (h && h.existingAnnotationKey) {
        annKeyMap.set(h.id, h.existingAnnotationKey);
      } else if (h) {
        const sig = `${h.pageIndex}::${String(h.text || "").trim()}`;
        if (existingKeyBySig.has(sig)) annKeyMap.set(h.id, existingKeyBySig.get(sig));
      }
    }
    let createdAnnotations = 0;
    let skippedExisting = 0;

    if (mode === "highlights+summary") {
      if (typeof onStatus === "function") onStatus("Writing verified PDF highlights…", 20);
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
        const aiPrefix = gctx.stamped ? gctx.commentPrefix : "[AI]";
        ann.annotationComment = reason ? (usePrefix || gctx.stamped ? `${aiPrefix} ${reason}` : reason) : (usePrefix || gctx.stamped ? aiPrefix : "");
        ann.annotationColor = TriageCore.validHex(slot.hex, "#FFD400").toLowerCase();
        ann.annotationPageLabel = String(h.pageLabel || "");
        const rawSi = String(h.sortIndex || "").trim();
        const siParts = rawSi.split("|");
        ann.annotationSortIndex =
          /^\d{5}\|\d{6}\|\d{5}$/.test(rawSi)
            ? rawSi
            : siParts.length === 3 && siParts.every((p) => /^\d+$/.test(p))
            ? `${String(Math.min(99999, Number(siParts[0]))).padStart(5, "0")}|${String(Math.min(999999, Number(siParts[1]))).padStart(6, "0")}|${String(Math.min(99999, Number(siParts[2]))).padStart(5, "0")}`
            : TriageCore.sortIndexFor(Number(h.pageIndex) || 0, 0, 0);
        ann.annotationPosition = JSON.stringify({
          pageIndex: Number(h.pageIndex) || 0,
          rects: Array.isArray(h.rects) ? h.rects : [],
        });
        if (tag) ann.addTag(tag);
        if (gctx.coderTag) ann.addTag(gctx.coderTag);
        await ann.saveTx();
        annKeyMap.set(h.id, ann.key);
        createdAnnotations++;
      }
    }

    const parent = att.parentID ? await Zotero.Items.getAsync(att.parentID) : null;
    const meta = extractItemMetadata(parent, att);
    const title = meta.title;
    const zPrefix = zoteroLibraryLinkPrefix(att.libraryID);
    const cfg = getTierLlmConfig(modelTier);

    let activeProfiles = [];
    if (Array.isArray(profileIds)) {
      activeProfiles = getActiveResearchProfiles(profileIds);
    } else if (profileId !== null) {
      const one = getResearchProfileById(profileId);
      if (one && !one.archived) activeProfiles = [one];
    } else {
      activeProfiles = getActiveResearchProfiles();
    }
    const wantDiagram = generateDiagram !== null ? !!generateDiagram : !!getPref("visualBoard.generateDiagram", true);
    const wantAnyVisual = Boolean(attachSvg || attachPdf);
    const visIncludeKey =
      includeVisualTaxonomyKey !== null ? !!includeVisualTaxonomyKey : !!getPref("visualBoard.includeTaxonomyKey", false);
    const visIncludeBrief =
      includeVisualObjectiveBrief !== null ? !!includeVisualObjectiveBrief : !!getPref("visualBoard.includeObjectiveBrief", false);
    const noteIncludeKey =
      includeNoteTaxonomyKey !== null ? String(includeNoteTaxonomyKey) : String(getPref("note.includeTaxonomyKey", "off") || "off");
    const noteIncludeBrief =
      includeNoteObjectiveBrief !== null ? String(includeNoteObjectiveBrief) : String(getPref("note.includeObjectiveBrief", "off") || "off");

    let synthesis = synthesisOverride || { thesis: "", diagram: null, projectConnections: null, projectConnectionsList: [], objectiveDiagnostics: [] };
    if (!synthesisOverride && ((wantAnyVisual && wantDiagram) || activeProfiles.length > 0)) {
      const canCallLlm = Boolean(llmOverride) || (cfg.provider !== "offline" && (cfg.provider === "openai" ? !!cfg.baseURL : !!cfg.apiKey));
      if (canCallLlm) {
        if (typeof onStatus === "function") onStatus("Synthesizing thesis & research objectives…", 50);
        synthesis = await runOptionalSynthesis({
          title,
          plan,
          taxonomy,
          slots,
          activeProfiles,
          modelTier,
          llmOverride,
          isCancelled,
          onRetry,
        });
      }
    }

    const finalAudit = TriageCore.auditTriagePlan(plan, {
      taxonomy,
      synthesis,
      activeProfiles,
    });
    const readingTier = TriageCore.computeReadingTier(plan, {
      synthesis,
      activeProfiles,
      audit: finalAudit,
      taxonomy,
    });
    const shouldWriteTierTags =
      writeReadingTierTags !== null ? Boolean(writeReadingTierTags) : Boolean(getPref("batch.writeReadingTierTags", false));
    if (shouldWriteTierTags && parent && typeof parent.addTag === "function") {
      try {
        for (const tTag of ["#triage-tier-1", "#triage-tier-2", "#triage-tier-3"]) {
          // Shared groups: tier tags are additive (never remove a teammate's tier tag)
          if (!gctx.caps.isGroup && parent.hasTag?.(tTag) && tTag !== readingTier.zoteroTag) {
            parent.removeTag(tTag);
          }
        }
        if (readingTier.zoteroTag && !parent.hasTag?.(readingTier.zoteroTag)) {
          parent.addTag(readingTier.zoteroTag);
        }
        await parent.saveTx();
      } catch (e) {
        logError(e);
      }
    }

    const linkFor = (h) => {
      const annKey = annKeyMap.get(h.id) || null;
      return annKey
        ? `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${h.pageIndex + 1}&annotation=${annKey}`
        : `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${h.pageIndex + 1}`;
    };

    // Generate & attach standalone SVG Visual Board, Shareable PDF Visual Book, and/or Advisor HTML Brief BEFORE writing summary note
    let svgAtt = null;
    let pdfAtt = null;
    let htmlBriefAtt = null;
    let qaMdAtt = null;
    let qaTsvAtt = null;
    let qaApkgAtt = null;
    let renderedVisualSvg = "";
    const visualLinks = [];
    const effLayout = layout || String(getPref("visualBoard.layout", "bento") || "bento");
    const effTheme = theme || String(getPref("visualBoard.theme", "dark") || "dark");
    if ((wantAnyVisual || attachHtmlBrief) && typeof VisualBookCore !== "undefined") {
      if (typeof onStatus === "function") onStatus("Generating Visual Book & Brief attachments…", 75);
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
        activeProfiles,
        includeTaxonomyKey: visIncludeKey,
        includeObjectiveBrief: visIncludeBrief,
        linkFor,
      });

      if (attachPdf) {
        const pdfRes = VisualBookCore.renderVisualBookPDF(vbInput, {
          layout: effLayout,
          theme: effTheme,
          includeTaxonomyKey: visIncludeKey,
          includeObjectiveBrief: visIncludeBrief,
        });
        pdfAtt = await writeOutputAsset(gctx, {
          parent,
          att,
          ext: "pdf",
          contentType: "application/pdf",
          tag: PDF_BOOK_TAG,
          titlePrefix: "📄 Visual Book",
          data: pdfRes.bytes,
        });
      }
      if (attachSvg || attachHtmlBrief) {
        const svgRes = VisualBookCore.renderVisualBoardSVG(vbInput, {
          layout: effLayout,
          theme: effTheme,
          includeTaxonomyKey: visIncludeKey,
          includeObjectiveBrief: visIncludeBrief,
        });
        renderedVisualSvg = svgRes?.svg || "";
        if (attachSvg) {
          svgAtt = await writeOutputAsset(gctx, {
            parent,
            att,
            ext: "svg",
            contentType: "image/svg+xml",
            tag: SVG_BOARD_TAG,
            titlePrefix: "🎨 Visual Board",
            data: renderedVisualSvg,
          });
        }
      }
    }

    if (attachHtmlBrief) {
      if (typeof onStatus === "function") onStatus("Building Standalone Advisor HTML Brief…", 84);
      const filteredPlan = Object.assign({}, plan, {
        highlights: (plan.highlights || [])
          .filter((h) => !includeSet || includeSet.has(String(h.slot)))
          .map((h) => Object.assign({}, h, { zoteroUri: linkFor(h) })),
        takeaways: (plan.takeaways || []).filter((t) => !includeSet || includeSet.has(String(t.slot))),
      });
      const briefHtml = TriageCore.renderAdvisorBriefHTML(
        {
          title: meta.title,
          subtitle: meta.subtitle,
          citation: meta.citation,
          plan: filteredPlan,
          synthesis,
          audit: finalAudit,
          tier: readingTier,
          taxonomy,
          activeProfiles,
          provider: cfg.provider,
          model: cfg.model,
          dateISO: new Date().toISOString().slice(0, 10),
          visualBookSvg: renderedVisualSvg,
          linkFor,
        },
        {
          mode: "single",
          taxonomy,
          activeProfiles,
          visualBookSvg: renderedVisualSvg,
          layout: effLayout,
          visualTheme: effTheme,
          includeColorKey: true,
          includeObjectiveBriefs: true,
        }
      );
      htmlBriefAtt = await writeOutputAsset(gctx, {
        parent,
        att,
        ext: "html",
        contentType: "text/html",
        tag: ADVISOR_BRIEF_TAG,
        titlePrefix: "🌐 Advisor Brief",
        data: briefHtml,
      });
    }

    if (attachDefenseQA) {
      if (typeof onStatus === "function") onStatus("Generating Verbatim-Grounded Defense Q&A Deck…", 88);
      const filteredPlan = Object.assign({}, plan, {
        highlights: (plan.highlights || [])
          .filter((h) => !includeSet || includeSet.has(String(h.slot)))
          .map((h) => Object.assign({}, h, { zoteroUri: linkFor(h) })),
        takeaways: (plan.takeaways || []).filter((t) => !includeSet || includeSet.has(String(t.slot))),
      });
      const canUseLlm =
        Boolean(llmOverride) ||
        (mode !== "offline-visuals" && (cfg.provider === "openai" ? !!cfg.baseURL : !!cfg.apiKey));
      const qaLlmFn = canUseLlm
        ? (prompt) =>
            llmOverride
              ? llmOverride(prompt)
              : callTriageLlmWithIrbShield(cfg, prompt, { isCancelled, onRetry, sleep: zoteroSleep })
        : null;
      const qaDeck = await TriageCore.generateDefenseQADeck(
        {
          title: meta.title,
          citation: meta.citation,
          citekey: extractParentCitekey(parent),
          year: extractParentYear(parent),
          plan: filteredPlan,
          synthesis,
          taxonomy,
        },
        {
          taxonomy,
          activeProfiles,
          llm: qaLlmFn,
          offlineOnly: !qaLlmFn,
          linkFor,
        }
      );
      if (qaDeck && qaDeck.cards && qaDeck.cards.length) {
        const fsrsEnabled = getPref("defense.fsrsEnabled", true) !== false;
        const retentionRaw = Number(getPref("defense.fsrsRetention", "0.90"));
        const desiredRetention = Number.isFinite(retentionRaw) ? Math.max(0.7, Math.min(0.97, retentionRaw)) : 0.9;
        const dateISO = new Date().toISOString().slice(0, 10);
        const deckName = `Aporia Atelier::${String(meta.title || "Defense Prep").replace(/::/g, " - ").slice(0, 60)}`;
        const qaMd = TriageCore.formatDefenseQAMarkdown(qaDeck, taxonomy, {
          scopeName: meta.title,
          dateISO,
          includeFsrsMetadata: fsrsEnabled,
          desiredRetention,
        });
        const qaTsv = TriageCore.formatDefenseQAAnkiTSV(qaDeck, taxonomy, { deckName });
        qaMdAtt = await writeOutputAsset(gctx, {
          parent,
          att,
          ext: "md",
          contentType: "text/markdown",
          tag: DEFENSE_QA_MD_TAG,
          titlePrefix: "🎓 Defense Q&A",
          data: qaMd,
        });
        qaTsvAtt = await writeOutputAsset(gctx, {
          parent,
          att,
          ext: "tsv",
          contentType: "text/tab-separated-values",
          tag: DEFENSE_QA_TSV_TAG,
          titlePrefix: "🎓 Defense Q&A Anki",
          data: qaTsv,
        });
        if (getPref("defense.exportApkg", true) !== false && typeof TriageCore.exportDefenseQAAnkiAPKG === "function") {
          const apkgRes = TriageCore.exportDefenseQAAnkiAPKG(qaDeck, taxonomy, {
            deckName,
            scopeName: meta.title,
            dateISO,
            desiredRetention,
          });
          qaApkgAtt = await writeOutputAsset(gctx, {
            parent,
            att,
            ext: "apkg",
            contentType: "application/octet-stream",
            tag: DEFENSE_QA_APKG_TAG,
            titlePrefix: "📦 Defense Q&A Anki",
            data: apkgRes.bytes,
          });
        }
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
    if (htmlBriefAtt) {
      visualLinks.push({
        label: "🌐 Select Standalone Advisor HTML Brief",
        href: `zotero://select/${zPrefix}/items/${htmlBriefAtt.key}`,
      });
    }
    if (qaMdAtt) {
      visualLinks.push({
        label: "🎓 Select Defense Q&A Deck (.md)",
        href: `zotero://select/${zPrefix}/items/${qaMdAtt.key}`,
      });
    }
    if (qaTsvAtt) {
      visualLinks.push({
        label: "🎓 Select Defense Q&A Anki Deck (.tsv)",
        href: `zotero://select/${zPrefix}/items/${qaTsvAtt.key}`,
      });
    }
    if (qaApkgAtt) {
      visualLinks.push({
        label: "📦 Select Defense Q&A Anki Package (.apkg)",
        href: `zotero://select/${zPrefix}/items/${qaApkgAtt.key}`,
      });
    }
    const existingObs = findObsidianVisualBookLinkSync(parent);
    if (existingObs && existingObs.url) {
      visualLinks.push({
        label: "🎨 Open Excalidraw Visual Book in Obsidian",
        href: existingObs.url,
      });
    }

    let targetNote = null;
    let noteUpdated = false;
    if (mode !== "visuals") {
      if (typeof onStatus === "function") onStatus("Saving AI Taxonomy Summary note…", 92);
      const html = TriageCore.formatZoteroSummaryHTML(plan, taxonomy, {
        title,
        provider: cfg.provider,
        model: cfg.model,
        includeSlots: slots,
        projectConnections: synthesis.projectConnections || null,
        projectConnectionsList: synthesis.projectConnectionsList || null,
        visualLinks,
        includeTaxonomyKey: noteIncludeKey,
        includeObjectiveBrief: noteIncludeBrief,
        activeProfiles,
        audit: finalAudit,
        linkFor,
      });

      if (parent && typeof parent.getNotes === "function") {
        for (const nId of parent.getNotes()) {
          const n = await Zotero.Items.getAsync(nId);
          if (n && String(n.getNote() || "").includes("<h1>📊 AI Taxonomy Summary — ") && itemOwnedByCoder(n, gctx)) {
            targetNote = n;
            break;
          }
        }
      }

      if (!targetNote) {
        targetNote = new Zotero.Item("note");
        targetNote.libraryID = att.libraryID;
        if (parent) targetNote.parentID = parent.id;
      } else {
        noteUpdated = true;
      }
      const stampedHtml = gctx.stamped
        ? html.replace("</h1>", `</h1>\n<p>👥 Coder pass: <code>${gctx.coderTag}</code> · ${TriageCore.escapeHtml(gctx.caps.libraryName)} (${gctx.caps.badgeLabel})</p>`)
        : html;
      targetNote.setNote(stampedHtml);
      if (!targetNote.hasTag?.("#ai-summary")) targetNote.addTag("#ai-summary");
      if (gctx.coderTag && !targetNote.hasTag?.(gctx.coderTag)) targetNote.addTag(gctx.coderTag);
      await targetNote.saveTx();
      try {
        await recordRunLedgerForZoteroNote(targetNote, parent, {
          plan,
          synthesis,
          taxonomy,
          cfg,
          modelTier: cfg.tier || modelTier || "bulk",
          activeProfiles,
          readingTier,
          audit: finalAudit,
          pass2Only: Boolean(pass2Only || plan?.reusedExisting),
          outputAssets: visualLinks.map((vl) => ({ kind: "visual", label: vl.label || "Visual", ref: vl.href || "" })),
          summaryHtml: html,
        });
      } catch (ledgerErr) {
        logError(ledgerErr);
      }
    }

    let parentCitekey = "";
    let parentYear = "";
    if (parent && typeof parent.getField === "function") {
      parentCitekey = extractParentCitekey(parent);
      parentYear = extractParentYear(parent);
    }

    const planWithLinks = Object.assign({}, plan, {
      highlights: (plan.highlights || []).map((h) => Object.assign({}, h, { zoteroUri: linkFor(h) })),
    });

    if (typeof onStatus === "function") onStatus("Done", 100);
    if (!writeCtx) announceLocalExports(gctx);
    return {
      libraryMode: gctx.caps.mode,
      coderId: gctx.stamped ? gctx.coderId : "",
      localExports: gctx.localExports.slice(),
      localExportDir: gctx.localExportDir || "",
      createdAnnotations,
      skippedExisting,
      verified: (plan.highlights || []).length,
      skippedProposals: (plan.skipped || []).length,
      pagesScanned: plan.pagesScanned || 0,
      bySlot: (plan.stats && plan.stats.bySlot) || finalAudit.bySlot || {},
      audit: finalAudit,
      tier: readingTier,
      plan: planWithLinks,
      synthesis,
      citekey: parentCitekey,
      year: parentYear,
      citation: (typeof meta !== "undefined" && meta && meta.citation) || "",
      noteID: targetNote ? targetNote.id : null,
      noteKey: targetNote ? targetNote.key : null,
      noteUpdated,
      svgAttachmentID: svgAtt ? svgAtt.id : null,
      svgAttachmentKey: svgAtt ? svgAtt.key : null,
      pdfAttachmentID: pdfAtt ? pdfAtt.id : null,
      pdfAttachmentKey: pdfAtt ? pdfAtt.key : null,
      htmlBriefAttachmentID: htmlBriefAtt ? htmlBriefAtt.id : null,
      htmlBriefAttachmentKey: htmlBriefAtt ? htmlBriefAtt.key : null,
      qaMdAttachmentID: qaMdAtt ? qaMdAtt.id : null,
      qaMdAttachmentKey: qaMdAtt ? qaMdAtt.key : null,
      qaTsvAttachmentID: qaTsvAtt ? qaTsvAtt.id : null,
      qaTsvAttachmentKey: qaTsvAtt ? qaTsvAtt.key : null,
      qaApkgAttachmentID: qaApkgAtt ? qaApkgAtt.id : null,
      qaApkgAttachmentKey: qaApkgAtt ? qaApkgAtt.key : null,
      visualBookSvg: renderedVisualSvg,
      visualLinks,
      projectConnections: synthesis.projectConnections || null,
      projectConnectionsList: synthesis.projectConnectionsList || [],
      objectiveDiagnostics: synthesis.objectiveDiagnostics || [],
      synthesisError: synthesis.synthesisError || "",
    };
  }

  async function buildOfflineVisualBoard(
    att,
    { attachSvg = null, attachPdf = null, layout = null, theme = null, includeTaxonomyKey = null } = {}
  ) {
    if (!att || !att.isPDFAttachment?.()) {
      throw new Error("Target item is not a PDF attachment.");
    }
    const taxonomy = resolveTaxonomy();
    const slots = taxonomy.slots || [];
    const gctx = getGroupWriteContext(att.libraryID, { win: Zotero.getMainWindow(), confirmCoder: false });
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
    const visIncludeKey =
      includeTaxonomyKey !== null ? !!includeTaxonomyKey : !!getPref("visualBoard.includeTaxonomyKey", false);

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
      taxonomyKeySlots: slots,
      includeTaxonomyKey: visIncludeKey,
    };

    let pdfAtt = null;
    let svgAtt = null;
    if (doPdf) {
      const pdfRes = VisualBookCore.renderVisualBookPDF(vbInput, {
        layout: effLayout,
        theme: effTheme,
        includeTaxonomyKey: visIncludeKey,
      });
      pdfAtt = await writeOutputAsset(gctx, {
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
      const svgRes = VisualBookCore.renderVisualBoardSVG(vbInput, {
        layout: effLayout,
        theme: effTheme,
        includeTaxonomyKey: visIncludeKey,
      });
      svgAtt = await writeOutputAsset(gctx, {
        parent,
        att,
        ext: "svg",
        contentType: "image/svg+xml",
        tag: SVG_BOARD_TAG,
        titlePrefix: "🎨 Visual Board",
        data: svgRes.svg,
      });
    }

    announceLocalExports(gctx);
    return {
      libraryMode: gctx.caps.mode,
      localExports: gctx.localExports.slice(),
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

  /** Clear scope for a library: personal → "all"; groups → "coder_only" (pref may widen to "all" only when explicitly chosen). */
  function resolveClearContext(libraryID, { clearScope = null } = {}) {
    const caps = inspectZoteroLibraryCapabilities(libraryID);
    const coderId = getCoderId();
    const scope = caps.isGroup ? (clearScope === "all" ? "all" : "coder_only") : "all";
    return { caps, coderId, clearScope: scope, coderTag: CommandCenterCore.formatCoderTag(coderId) };
  }

  function mayClearItem(item, cctx) {
    if (!cctx || cctx.clearScope === "all") return true;
    const tags = typeof item?.getTags === "function" ? item.getTags() : [];
    const comment = item?.isAnnotation?.() ? String(item.annotationComment || "") : "";
    return CommandCenterCore.shouldClearAnnotationInGroup(tags, comment, { coderId: cctx.coderId, clearScope: cctx.clearScope });
  }

  async function clearAIHighlights(att, { clearScope = null } = {}) {
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const cctx = resolveClearContext(att.libraryID, { clearScope });
    if (!cctx.caps.canWriteAnnotations) return { deleted: 0, kept: (att.getAnnotations() || []).length, teammatePreserved: 0, readOnly: true };
    const anns = att.getAnnotations() || [];
    let deleted = 0;
    let kept = 0;
    let teammatePreserved = 0;
    for (const ann of anns) {
      if (ann.hasTag(tag)) {
        if (!mayClearItem(ann, cctx)) {
          teammatePreserved++;
          kept++;
          continue;
        }
        try {
          await ann.eraseTx();
          deleted++;
        } catch (e) {
          // Zotero refuses edits to other users' annotations in groups: keep, never crash
          logError(e);
          teammatePreserved++;
          kept++;
        }
      } else {
        kept++;
      }
    }
    return { deleted, kept, teammatePreserved, clearScope: cctx.clearScope, coderId: cctx.coderId };
  }

  async function inspectTriageAssetsForTargets(targets) {
    const list = Array.isArray(targets) ? targets : [];
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const seenParents = new Set();
    let aiHighlights = 0;
    let manualHighlights = 0;
    let summaryNotes = 0;
    let pdfVisualBooks = 0;
    let svgVisualBoards = 0;
    let htmlBriefs = 0;
    let defenseQADecks = 0;
    let teammateItems = 0;
    let readOnlyTargets = 0;
    let groupTargets = 0;
    const teammateByCoder = {};
    const countTeammate = (it) => {
      teammateItems++;
      const tags = typeof it?.getTags === "function" ? it.getTags() : [];
      const comment = it?.isAnnotation?.() ? String(it.annotationComment || "") : "";
      const owner = CommandCenterCore.extractCoderIdFromAnnotation(tags, comment) || "unattributed";
      teammateByCoder[owner] = (teammateByCoder[owner] || 0) + 1;
    };

    for (const item of list) {
      if (item?.kind === "note" || item?.isNote?.()) {
        const noteItem = item?.note || item;
        const rawHtml = String(noteItem?.getNote?.() || "");
        const aiMatches = rawHtml.match(/data-tnt-ai=["']1["']/gi);
        if (aiMatches && aiMatches.length) aiHighlights += aiMatches.length;
        else if (noteItem?.hasTag?.(NOTE_AI_TAG)) aiHighlights += 1;
        continue;
      }
      const att = item?.att || item;
      if (!att || !att.isPDFAttachment?.()) continue;
      const cctx = resolveClearContext(att.libraryID);
      if (cctx.caps.isGroup) groupTargets++;
      if (!cctx.caps.canWriteAnnotations) readOnlyTargets++;
      for (const ann of att.getAnnotations() || []) {
        if (tag && ann.hasTag?.(tag)) {
          if (mayClearItem(ann, cctx)) aiHighlights++;
          else countTeammate(ann);
        } else manualHighlights++;
      }
      const parent = item?.parent || (att.parentID ? await Zotero.Items.getAsync(att.parentID) : null);
      if (parent && !seenParents.has(parent.id)) {
        seenParents.add(parent.id);
        for (const nId of parent.getNotes?.() || []) {
          const n = await Zotero.Items.getAsync(nId);
          if (n && String(n.getNote() || "").includes("📊 AI Taxonomy Summary")) {
            if (mayClearItem(n, cctx)) summaryNotes++;
            else countTeammate(n);
          }
        }
        for (const aId of parent.getAttachments?.() || []) {
          const a = await Zotero.Items.getAsync(aId);
          if (!a || !a.isAttachment?.()) continue;
          const isOutput = [PDF_BOOK_TAG, SVG_BOARD_TAG, ADVISOR_BRIEF_TAG, DEFENSE_QA_MD_TAG, DEFENSE_QA_TSV_TAG, DEFENSE_QA_APKG_TAG].some((t) => a.hasTag?.(t));
          if (isOutput && !mayClearItem(a, cctx)) {
            countTeammate(a);
            continue;
          }
          if (a.hasTag?.(PDF_BOOK_TAG)) pdfVisualBooks++;
          if (a.hasTag?.(SVG_BOARD_TAG)) svgVisualBoards++;
          if (a.hasTag?.(ADVISOR_BRIEF_TAG)) htmlBriefs++;
          if (a.hasTag?.(DEFENSE_QA_MD_TAG) || a.hasTag?.(DEFENSE_QA_TSV_TAG) || a.hasTag?.(DEFENSE_QA_APKG_TAG)) defenseQADecks++;
        }
      }
    }
    const totalAssets = aiHighlights + summaryNotes + pdfVisualBooks + svgVisualBoards + htmlBriefs + defenseQADecks;
    return {
      aiHighlights,
      manualHighlights,
      summaryNotes,
      pdfVisualBooks,
      svgVisualBoards,
      htmlBriefs,
      defenseQADecks,
      totalAssets,
      teammateItems,
      teammateByCoder,
      groupTargets,
      readOnlyTargets,
      coderId: getCoderId(),
    };
  }

  async function clearAllTriageAssets(
    attOrTarget,
    { highlights = true, summaryNotes = true, visualBoards = true } = {}
  ) {
    if (attOrTarget?.kind === "note" || attOrTarget?.isNote?.()) {
      const noteItem = attOrTarget?.note || attOrTarget;
      const res = await clearAINoteHighlights(noteItem);
      return {
        deletedHighlights: res.strippedCount || 0,
        keptManualHighlights: 0,
        deletedNotes: 0,
        deletedPdfVisuals: 0,
        deletedSvgVisuals: 0,
      };
    }
    const att = attOrTarget?.att || attOrTarget;
    if (!att || !att.isPDFAttachment?.()) {
      return {
        deletedHighlights: 0,
        keptManualHighlights: 0,
        deletedNotes: 0,
        deletedPdfVisuals: 0,
        deletedSvgVisuals: 0,
      };
    }

    const cctx = resolveClearContext(att.libraryID);
    if (!cctx.caps.canWriteNotes) {
      return { deletedHighlights: 0, keptManualHighlights: (att.getAnnotations() || []).length, deletedNotes: 0, deletedPdfVisuals: 0, deletedSvgVisuals: 0, readOnly: true, teammatePreserved: 0 };
    }
    let deletedHighlights = 0;
    let keptManualHighlights = 0;
    let teammatePreserved = 0;
    if (highlights) {
      const hlRes = await clearAIHighlights(att);
      deletedHighlights = hlRes.deleted;
      keptManualHighlights = hlRes.kept;
      teammatePreserved += hlRes.teammatePreserved || 0;
    } else {
      const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
      keptManualHighlights = (att.getAnnotations() || []).filter((a) => !tag || !a.hasTag?.(tag)).length;
    }

    const parent = attOrTarget?.parent || (att.parentID ? await Zotero.Items.getAsync(att.parentID) : null);
    let deletedNotes = 0;
    let deletedPdfVisuals = 0;
    let deletedSvgVisuals = 0;
    let deletedHtmlBriefs = 0;
    let deletedDefenseQAs = 0;

    const isGroupClear = Boolean(cctx && cctx.caps && cctx.caps.isGroup);
    if (parent && summaryNotes && typeof parent.getNotes === "function") {
      for (const nId of [...parent.getNotes()]) {
        const n = await Zotero.Items.getAsync(nId);
        if (!n || n.deleted) continue;
        const noteHtml = String(n.getNote() || "");
        const isAiSummaryNote =
          n.hasTag?.("#triage-ai-summary") ||
          noteHtml.includes('data-tpt-ai-summary="1"') ||
          (noteHtml.includes("📊 AI Taxonomy Summary") && (n.hasTag?.("#ai-first-pass") || n.hasTag?.("#taxonomy-triage") || noteHtml.includes("data-tpt-")));
        if (isAiSummaryNote) {
          if (!mayClearItem(n, cctx)) {
            teammatePreserved++;
            continue;
          }
          n.deleted = true;
          await n.saveTx();
          deletedNotes++;
        }
      }
    }

    if (parent && visualBoards && typeof parent.getAttachments === "function") {
      for (const aId of [...parent.getAttachments()]) {
        const a = await Zotero.Items.getAsync(aId);
        if (!a || a.deleted || !a.isAttachment?.() || a.id === att.id) continue;
        const isOutput = [PDF_BOOK_TAG, SVG_BOARD_TAG, ADVISOR_BRIEF_TAG, DEFENSE_QA_MD_TAG, DEFENSE_QA_TSV_TAG, DEFENSE_QA_APKG_TAG].some((t) => a.hasTag?.(t));
        if (isOutput && !mayClearItem(a, cctx)) {
          teammatePreserved++;
          continue;
        }
        if (a.hasTag?.(PDF_BOOK_TAG)) {
          a.deleted = true;
          await a.saveTx();
          deletedPdfVisuals++;
        } else if (a.hasTag?.(SVG_BOARD_TAG)) {
          a.deleted = true;
          await a.saveTx();
          deletedSvgVisuals++;
        } else if (a.hasTag?.(ADVISOR_BRIEF_TAG)) {
          a.deleted = true;
          await a.saveTx();
          deletedHtmlBriefs++;
        } else if (a.hasTag?.(DEFENSE_QA_MD_TAG) || a.hasTag?.(DEFENSE_QA_TSV_TAG) || a.hasTag?.(DEFENSE_QA_APKG_TAG)) {
          a.deleted = true;
          await a.saveTx();
          deletedDefenseQAs++;
        }
      }
      if (!isGroupClear && typeof parent.getTags === "function" && typeof parent.removeTag === "function") {
        let removedParentTags = false;
        const pTags = parent.getTags() || [];
        for (const tObj of pTags) {
          const tn = String((tObj && tObj.tag) || "").trim();
          if (
            /^#?(?:triage-tier-[123]|tier[123]-[a-z-]+|triage-(?:tier-)?(?:full-read|skim|parked)|triage-slot-\d+)$/i.test(tn)
          ) {
            parent.removeTag(tn);
            removedParentTags = true;
          }
        }
        if (removedParentTags && typeof parent.saveTx === "function") {
          await parent.saveTx();
        }
      }
    }

    return {
      deletedHighlights,
      keptManualHighlights,
      deletedNotes,
      deletedPdfVisuals,
      deletedSvgVisuals,
      deletedHtmlBriefs,
      deletedDefenseQAs,
      teammatePreserved,
      clearScope: cctx.clearScope,
    };
  }

  async function runInteractiveClearAllTriage(targetsOrAtt, { scopeLabel = "", parentWin = null } = {}) {
    const win = parentWin || Zotero.getMainWindow();
    const list = Array.isArray(targetsOrAtt)
      ? targetsOrAtt
      : targetsOrAtt
      ? [targetsOrAtt]
      : await resolveTargetPDFs();
    if (!list.length) return { cancelled: true, deletedTotal: 0 };

    const inv = await inspectTriageAssetsForTargets(list);
    const label = scopeLabel || (list.length === 1 ? (list[0].title || "this PDF") : `${list.length} selected PDF(s)`);
    if (inv.readOnlyTargets && inv.readOnlyTargets === list.length) {
      showProgressNote("Read-Only Zotero Group", ["Clear Triage is disabled: this library does not allow edits."]);
      return { cancelled: true, deletedTotal: 0, readOnly: true };
    }
    if (inv.totalAssets === 0) {
      const extra = inv.teammateItems ? [`${inv.teammateItems} teammate item(s) preserved (not yours to clear).`] : [];
      showProgressNote("Undo / Clear All Triage", [`No AI triage assets from your pass found for ${label}.`, ...extra]);
      return { cancelled: false, deletedTotal: 0, teammatePreserved: inv.teammateItems || 0 };
    }

    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const bullets = [];
    if (inv.aiHighlights) bullets.push(`• ${inv.aiHighlights} [AI] first-pass highlight(s) (${tag})`);
    if (inv.summaryNotes) bullets.push(`• ${inv.summaryNotes} 📊 AI Taxonomy Summary child note(s)`);
    if (inv.pdfVisualBooks) bullets.push(`• ${inv.pdfVisualBooks} 📄 Visual Book (.pdf) attachment(s)`);
    if (inv.svgVisualBoards) bullets.push(`• ${inv.svgVisualBoards} 🎨 Visual Board (.svg) attachment(s)`);
    if (inv.htmlBriefs) bullets.push(`• ${inv.htmlBriefs} 🌐 Advisor HTML Brief (.html) attachment(s)`);
    if (inv.defenseQADecks) bullets.push(`• ${inv.defenseQADecks} 🎓 Defense Q&A Deck (.md/.apkg/.tsv) attachment(s)`);

    const coderTag = CommandCenterCore.formatCoderTag(inv.coderId);
    const isGroupClear = inv.groupTargets > 0;
    const teammateLine = inv.teammateItems
      ? `Teammate work preserved: ${inv.teammateItems} item(s) (${Object.entries(inv.teammateByCoder || {}).map(([c, n]) => `${c === "unattributed" ? "unattributed" : `#coder-${c}`}: ${n}`).join(", ")}).`
      : "";
    const msg = [
      isGroupClear ? `Clear MY pass (${coderTag}) only for ${label}?` : `Undo / delete all AI triage assets for ${label}?`,
      "",
      "Will delete:",
      ...bullets,
      "",
      `Preserved untouched: ${inv.manualHighlights} manual annotation(s), all manual notes, and all source PDFs.`,
      teammateLine,
    ].filter((l) => l !== null).join("\n");

    const confirmed = Services.prompt.confirm(win, isGroupClear ? `Clear MY pass (${coderTag}) only` : "Undo / Clear All Triage Assets", msg);
    if (!confirmed) return { cancelled: true, deletedTotal: 0 };

    const pw = new Zotero.ProgressWindow({ closeOnClick: false });
    pw.changeHeadline("Clearing All Triage Assets");
    const prog = new pw.ItemProgress(null, `Clearing 0/${list.length}…`);
    pw.show();

    let deletedHighlights = 0;
    let keptManualHighlights = 0;
    let deletedNotes = 0;
    let deletedPdfVisuals = 0;
    let deletedSvgVisuals = 0;
    let deletedHtmlBriefs = 0;
    let deletedDefenseQAs = 0;
    let teammatePreserved = 0;
    try {
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        prog.setText(`Clearing ${i + 1}/${list.length}: ${t.title || t.att?.getField?.("title") || "PDF"}`);
        prog.setProgress(Math.round(((i + 1) / list.length) * 100));
        const res = await clearAllTriageAssets(t);
        deletedHighlights += res.deletedHighlights;
        keptManualHighlights += res.keptManualHighlights;
        deletedNotes += res.deletedNotes;
        deletedPdfVisuals += res.deletedPdfVisuals;
        deletedSvgVisuals += res.deletedSvgVisuals;
        deletedHtmlBriefs += res.deletedHtmlBriefs || 0;
        deletedDefenseQAs += res.deletedDefenseQAs || 0;
        teammatePreserved += res.teammatePreserved || 0;
      }
    } finally {
      try {
        pw.close();
      } catch (_) {}
    }

    const summaryLines = [];
    if (deletedHighlights) summaryLines.push(`Deleted ${deletedHighlights} ${tag} highlight(s).`);
    if (deletedNotes) summaryLines.push(`Deleted ${deletedNotes} 📊 AI Taxonomy Summary note(s).`);
    if (deletedPdfVisuals || deletedSvgVisuals || deletedHtmlBriefs || deletedDefenseQAs) {
      summaryLines.push(
        `Deleted ${deletedPdfVisuals} PDF Visual Book(s), ${deletedSvgVisuals} SVG Visual Board(s)${deletedHtmlBriefs ? `, ${deletedHtmlBriefs} Advisor HTML Brief(s)` : ""}${deletedDefenseQAs ? `, and ${deletedDefenseQAs} Defense Q&A file(s)` : ""}.`
      );
    }
    summaryLines.push(`Preserved ${keptManualHighlights} manual annotation(s) & all manual notes.`);
    if (teammatePreserved) summaryLines.push(`👥 Preserved ${teammatePreserved} teammate item(s) in the shared group.`);
    showProgressNote(isGroupClear ? `Cleared MY pass (${coderTag})` : "All Triage Assets Cleared", summaryLines);

    return {
      cancelled: false,
      deletedHighlights,
      keptManualHighlights,
      deletedNotes,
      deletedPdfVisuals,
      deletedSvgVisuals,
      deletedHtmlBriefs,
      deletedDefenseQAs,
      teammatePreserved,
      deletedTotal: deletedHighlights + deletedNotes + deletedPdfVisuals + deletedSvgVisuals + deletedHtmlBriefs + deletedDefenseQAs,
    };
  }

  function openObjectivesDialog({ parentWin = null, modal = false, onDone = null, onChanged = null } = {}) {
    const win = parentWin || Zotero.getMainWindow();
    if (!win) return modal ? getResearchProfiles() : { io: null, window: null };
    const io = {
      api: Zotero.TaxonomyTriage?.api || null,
      Zotero,
      Services,
      Components,
      getSelectedItems: () => getSelectedItemsFallback(),
      onDone,
      onChanged,
    };
    const features = "chrome,dialog,dependent,centerscreen,resizable,width=920,height=800" + (modal ? ",modal" : "");
    const dlg = win.openDialog("chrome://taxonomy-triage/content/objectives.xhtml", "tpt-objectives-editor", features, io);
    if (!modal) trackModelessDialog(dlg);
    try {
      dlg?.focus?.();
    } catch (_) {}
    return modal ? getResearchProfiles() : { io, window: dlg };
  }

  function openContextSourcePicker({
    parentWin = null,
    objectiveName = "",
    existingKeys = [],
    initialQuery = "",
    onAttachKeys = null,
    modal = false,
    windowTitle = "",
    heading = "",
    targetBadgeText = "",
    attachedBadgeText = "",
    attachedNoun = "",
    itemNoun = "",
  } = {}) {
    const win = parentWin || Zotero.getMainWindow();
    if (!win) return { io: null, window: null };
    const io = {
      objectiveName: String(objectiveName || ""),
      existingKeys: Array.isArray(existingKeys) ? existingKeys.slice() : [],
      initialQuery: String(initialQuery || ""),
      windowTitle: String(windowTitle || ""),
      heading: String(heading || ""),
      targetBadgeText: String(targetBadgeText || ""),
      attachedBadgeText: String(attachedBadgeText || ""),
      attachedNoun: String(attachedNoun || ""),
      itemNoun: String(itemNoun || ""),
      onSearch: async (q) => searchLibrarySources(q, { limit: 60 }),
      onAttachKeys: async (keys) => (typeof onAttachKeys === "function" ? onAttachKeys(keys) : { added: 0, updated: 0, attachedKeys: [] }),
    };
    const features = "chrome,dialog,dependent,centerscreen,resizable,width=780,height=640" + (modal ? ",modal" : "");
    const dlg = win.openDialog(
      "chrome://taxonomy-triage/content/source-picker.xhtml",
      "tpt-source-picker",
      features,
      io
    );
    if (!modal) trackModelessDialog(dlg);
    try {
      dlg?.focus?.();
    } catch (_) {}
    return { io, window: dlg };
  }

  async function resolveDroppedZoteroPDFs({ itemIDs = [], collectionIDs = [] } = {}) {
    const collectedItems = [];
    const seenIds = new Set();
    const pushItem = (it) => {
      if (!it || !it.id || seenIds.has(it.id)) return;
      seenIds.add(it.id);
      collectedItems.push(it);
    };

    const numItemIDs = (Array.isArray(itemIDs) ? itemIDs : [])
      .map((x) => Number(x))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (numItemIDs.length) {
      const fetched = await Zotero.Items.getAsync(numItemIDs);
      for (const it of Array.isArray(fetched) ? fetched : [fetched]) {
        pushItem(it);
      }
    }

    const numColIDs = (Array.isArray(collectionIDs) ? collectionIDs : [])
      .map((x) => Number(x))
      .filter((n) => Number.isFinite(n) && n > 0);
    for (const cid of numColIDs) {
      try {
        const col = await Zotero.Collections.getAsync(cid);
        if (col && typeof col.getChildItems === "function") {
          for (const it of col.getChildItems(false)) {
            pushItem(it);
          }
        }
      } catch (e) {
        logError(e);
      }
    }

    if (!collectedItems.length) return [];
    const pdfTargets = await resolveTargetPDFs(collectedItems);
    const noteTargets = await resolveTargetNotes(collectedItems);
    return [...pdfTargets, ...noteTargets];
  }

  // ── Zotero Note AI Semantic Highlighting ("Zing!" & Batch Notes — v1.8.0) ──
  function getNoteCodingStatus() {
    const cfg = getLlmConfig();
    const err = validateLlmConfig();
    return {
      ready: !err,
      error: err || "",
      provider: cfg.provider || "gemini",
      model: cfg.model || "",
      isLocal: TriageCore.isLocalLLM(cfg),
      version: addonVersion,
    };
  }

  function findAllNoteTargetsSync(items) {
    const list = Array.isArray(items) ? items : getSelectedItemsFallback();
    const seen = new Set();
    const out = [];
    for (const it of list) {
      if (!it || !it.isNote?.() || seen.has(it.id)) continue;
      const raw = String(it.getNote?.() || "");
      if (raw.includes("📊 AI Taxonomy Summary")) continue;
      seen.add(it.id);
      out.push(it);
    }
    return out;
  }

  async function resolveTargetNotes(items) {
    const notes = findAllNoteTargetsSync(items);
    const out = [];
    for (const note of notes) {
      const html = String(note.getNote?.() || "");
      const aiSpans = (html.match(/data-tnt-ai=["']1["']/gi) || []).length;
      let parentTitle = "";
      if (note.parentID) {
        try {
          const p = await Zotero.Items.getAsync(note.parentID);
          if (p) parentTitle = String(p.getField?.("title") || "");
        } catch (_) {}
      }
      const title = String(note.getNoteTitle?.() || "").trim() || "Untitled Note";
      out.push({
        kind: "note",
        note,
        noteID: note.id,
        noteKey: note.key,
        title,
        subtitle: parentTitle ? `Child note of: ${parentTitle}` : "Standalone Zotero note",
        alreadyTriaged: aiSpans > 0 || Boolean(note.hasTag?.(NOTE_AI_TAG)),
        aiHighlightCount: aiSpans,
        hasSummaryNote: false,
      });
    }
    return out;
  }

  function stripAINoteHtmlHighlights(html) {
    const win = Zotero.getMainWindow();
    const VOID_NOTE_HTML_TAGS = new Set([
      "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr",
    ]);
    const serializeNoteDomNode = (node) => {
      if (!node) return "";
      if (node.nodeType === 3) {
        return String(node.nodeValue || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");
      }
      if (node.nodeType === 8) return `<!--${String(node.nodeValue || "")}-->`;
      if (node.nodeType !== 1) return "";
      const tag = String(node.localName || node.nodeName || "span").toLowerCase();
      let attrs = "";
      if (node.attributes) {
        for (let i = 0; i < node.attributes.length; i++) {
          const a = node.attributes[i];
          const val = String(a.value || "")
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
          attrs += ` ${a.name}="${val}"`;
        }
      }
      if (VOID_NOTE_HTML_TAGS.has(tag)) return `<${tag}${attrs}>`;
      let inner = "";
      for (let c = node.firstChild; c; c = c.nextSibling) inner += serializeNoteDomNode(c);
      return `<${tag}${attrs}>${inner}</${tag}>`;
    };
    const serializeNoteContainerChildren = (container) => {
      if (!container) return "";
      let out = "";
      for (let c = container.firstChild; c; c = c.nextSibling) out += serializeNoteDomNode(c);
      return out;
    };

    if (!win || !html) return { html: String(html || ""), strippedCount: 0 };
    const parser = new win.DOMParser();
    const doc = parser.parseFromString(`<div id="__tpt_root">${html}</div>`, "text/html");
    const root = doc.getElementById("__tpt_root") || doc.body;
    const nodes = [...root.querySelectorAll('[data-tnt-ai="1"]')].reverse();
    let strippedCount = 0;
    for (const el of nodes) {
      const parent = el.parentNode;
      if (!parent) continue;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
      strippedCount++;
    }
    return { html: serializeNoteContainerChildren(root), strippedCount };
  }

  async function clearAINoteHighlights(noteItem) {
    if (!noteItem || !noteItem.isNote?.()) return { strippedCount: 0 };
    const ncctx = resolveClearContext(noteItem.libraryID);
    if (!ncctx.caps.canWriteNotes) return { strippedCount: 0, readOnly: true };
    if (ncctx.clearScope === "coder_only" && !mayClearItem(noteItem, ncctx)) return { strippedCount: 0, teammatePreserved: 1 };
    const raw = String(noteItem.getNote?.() || "");
    const { html, strippedCount } = stripAINoteHtmlHighlights(raw);
    const hadTag = Boolean(noteItem.hasTag?.(NOTE_AI_TAG));
    if (strippedCount > 0 || hadTag) {
      if (strippedCount > 0) noteItem.setNote(html);
      if (hadTag && typeof noteItem.removeTag === "function") noteItem.removeTag(NOTE_AI_TAG);
      await noteItem.saveTx();
    }
    return { strippedCount, hadTag };
  }

  async function autoHighlightNoteText({
    text = "",
    taxonomy = null,
    style = null,
    density = null,
    layeredMode = null,
    includeTooltips = null,
    isWholeNote = false,
    isCancelled = null,
    llmOverride = null,
    onProgress = null,
    onRetry = null,
  } = {}) {
    const rawText = String(text || "");
    if (!rawText.trim()) {
      return { matches: [], text: rawText, appliedCount: 0, elapsedMs: 0 };
    }
    const cfgErr = llmOverride ? "" : validateLlmConfig();
    if (cfgErr) throw new Error(cfgErr);
    const llm = llmOverride || getLlmConfig();
    const tax = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy : resolveTaxonomy();
    const effStyle = style || String(getPref("note.style", "layered") || "layered");
    const effDensity = density || String(getPref("note.density", "balanced") || "balanced");
    const effLayered = layeredMode || String(getPref("note.layeredMode", "same-color") || "same-color");
    const effTips = includeTooltips != null ? Boolean(includeTooltips) : getPref("note.includeTooltips", true) !== false;
    const effPermitLayer =
      arguments[0]?.permitLayeringOnManual != null
        ? Boolean(arguments[0].permitLayeringOnManual)
        : !!getPref("note.permitLayering", false);
    let bgAlpha = "80";
    try {
      const a = String(Zotero.Prefs.get(TNT_PREF + "background.alpha", true) || "80").trim();
      if (/^[0-9a-f]{2}$/i.test(a)) bgAlpha = a.toLowerCase();
    } catch (_) {}

    const t0 = Date.now();
    if (!llmOverride && llm && llm.provider === "offline") {
      const maxPerPage = effDensity === "thorough" ? 10 : effDensity === "sparse" ? 4 : 7;
      const offPlan = TriageCore.runDeterministicOfflineTriage(
        [{ pageIndex: 0, pageLabel: "1", text: rawText }],
        tax,
        { maxPerPage }
      );
      const offSpans = [];
      let searchFrom = 0;
      for (const h of offPlan.highlights || []) {
        const q = String(h.text || "").trim();
        if (!q) continue;
        let idx = rawText.indexOf(q, searchFrom);
        if (idx < 0) idx = rawText.indexOf(q);
        if (idx >= 0) {
          offSpans.push({
            start: idx,
            end: idx + q.length,
            slot: String(h.slot),
            quote: q,
            reason: String(h.reason || "").trim(),
          });
          searchFrom = Math.max(searchFrom, idx + q.length);
        }
      }
      return {
        spans: offSpans,
        matches: offSpans,
        text: rawText,
        appliedCount: offSpans.length,
        droppedCount: 0,
        elapsedMs: Date.now() - t0,
        style: effStyle,
        density: effDensity,
        layeredMode: effLayered,
        taxonomy: tax,
        audit: offPlan.audit || null,
      };
    }
    const res = await TriageCore.runMarkdownTriage({
      text: rawText,
      taxonomy: tax,
      llmConfig: typeof llmOverride === "function" ? getLlmConfig() : llm,
      llmOverride: typeof llmOverride === "function" ? llmOverride : null,
      http: httpZotero,
      style: effStyle,
      density: effDensity,
      layeredMode: effLayered,
      includeTooltips: effTips,
      permitLayeringOnManual: effPermitLayer,
      highlightFormat: "span",
      backgroundAlpha: bgAlpha,
      isWholeNote,
      outputLanguage: String(getPref("crossLingual.outputLanguage", "match-source") || "match-source"),
      isCancelled,
      onProgress,
    });
    return {
      spans: res.spans || [],
      matches: res.spans || [],
      text: res.text || rawText,
      appliedCount: Number(res.appliedCount || 0),
      droppedCount: Number(res.droppedCount || 0),
      elapsedMs: Date.now() - t0,
      style: effStyle,
      density: effDensity,
      layeredMode: effLayered,
      taxonomy: tax,
      audit: res.audit || null,
    };
  }

  async function applyNoteHtmlHighlights(html, opts = {}) {
    const win = Zotero.getMainWindow();
    if (!win || !html) return { html: String(html || ""), appliedCount: 0, matches: [], bySlot: {}, elapsedMs: 0 };
    const parser = new win.DOMParser();
    const doc = parser.parseFromString(`<div id="__tpt_root">${html}</div>`, "text/html");
    const root = doc.getElementById("__tpt_root") || doc.body;

    const BLOCK_TAGS = new Set(["P", "DIV", "LI", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6", "TD", "TH", "TR", "SECTION", "ARTICLE"]);
    const SKIP_TAGS = new Set(["CODE", "PRE", "A", "SCRIPT", "STYLE", "SVG"]);
    const parseCssRgba = (raw) => {
      const s = String(raw || "").trim().toLowerCase();
      if (!s || s === "transparent" || s === "inherit" || s === "initial" || s === "none") return null;
      let m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
      if (m) {
        const n = parseInt(m[1], 16);
        const a = m[2] ? parseInt(m[2], 16) / 255 : 1;
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a };
      }
      m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/.exec(s);
      if (m) {
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] != null ? Number(m[4]) : 1 };
      }
      return null;
    };
    const isSemanticManualColor = (kind, raw) => {
      if (!raw) return false;
      if (kind === "underline") return true;
      const c = parseCssRgba(raw);
      if (!c || c.a < 0.05) return false;
      const chroma = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
      if (kind === "bg") {
        // Semi-transparent highlights (e.g. Zotero rgba(...,0.5) / #rrggbb80) OR vivid chromatic fills are real highlights;
        // opaque neutral dark/light canvas backgrounds pasted from NotebookLM/web (e.g. rgb(29,31,33), #ffffff) are NOT.
        return c.a < 0.92 || chroma >= 28;
      }
      // Text colors: protect vivid chromatic manual colors; ignore neutral pasted gray/white/black web prose.
      return chroma >= 28;
    };
    const permitLayering =
      opts.permitLayeringOnManual != null
        ? Boolean(opts.permitLayeringOnManual)
        : !!getPref("note.permitLayering", false);
    const getManualAncestors = (node) => {
      let bg = false;
      let text = false;
      let ul = false;
      let cur = node.parentElement;
      while (cur && cur !== root) {
        const st = cur.style;
        if (st && cur.getAttribute?.("data-tnt-ai") !== "1") {
          if (isSemanticManualColor("bg", st.backgroundColor)) bg = true;
          if (isSemanticManualColor("text", st.color)) text = true;
          if (isSemanticManualColor("underline", st.textDecorationColor)) ul = true;
        }
        cur = cur.parentElement;
      }
      return { bg, text, ul };
    };
    const isProtectedNode = (node) => {
      let cur = node.parentElement;
      while (cur && cur !== root) {
        if (SKIP_TAGS.has(cur.tagName)) return true;
        if (cur.classList?.contains("math") || cur.classList?.contains("citation") || cur.hasAttribute?.("data-citation")) return true;
        if (!permitLayering) {
          const st = cur.style;
          if (
            st &&
            (isSemanticManualColor("bg", st.backgroundColor) ||
              isSemanticManualColor("text", st.color) ||
              isSemanticManualColor("underline", st.textDecorationColor))
          ) {
            return true;
          }
        }
        cur = cur.parentElement;
      }
      return false;
    };
    const nearestBlock = (node) => {
      let cur = node.parentElement;
      while (cur && cur !== root) {
        if (BLOCK_TAGS.has(cur.tagName)) return cur;
        cur = cur.parentElement;
      }
      return root;
    };

    const segments = [];
    let plain = "";
    let lastBlock = null;
    const walker = doc.createTreeWalker(root, win.NodeFilter.SHOW_TEXT, null);
    let tn = walker.nextNode();
    while (tn) {
      const val = tn.nodeValue || "";
      if (val.length > 0 && !isProtectedNode(tn)) {
        const blk = nearestBlock(tn);
        if (lastBlock && blk !== lastBlock && plain.length > 0 && !plain.endsWith("\n")) {
          plain += "\n\n";
        }
        const start = plain.length;
        plain += val;
        segments.push({ node: tn, start, end: plain.length });
        lastBlock = blk;
      }
      tn = walker.nextNode();
    }

    const serializeAutoRootHtml = (container) => {
      if (!container) return "";
      const voidSet = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
      const walk = (node) => {
        if (!node) return "";
        if (node.nodeType === 3) {
          return String(node.nodeValue || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        }
        if (node.nodeType === 8) return `<!--${String(node.nodeValue || "")}-->`;
        if (node.nodeType !== 1) return "";
        const tag = String(node.localName || node.nodeName || "span").toLowerCase();
        let attrs = "";
        if (node.attributes) {
          for (let i = 0; i < node.attributes.length; i++) {
            const a = node.attributes[i];
            const val = String(a.value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            attrs += ` ${a.name}="${val}"`;
          }
        }
        if (voidSet.has(tag)) return `<${tag}${attrs}>`;
        let inner = "";
        for (let c = node.firstChild; c; c = c.nextSibling) inner += walk(c);
        return `<${tag}${attrs}>${inner}</${tag}>`;
      };
      let out = "";
      for (let c = container.firstChild; c; c = c.nextSibling) out += walk(c);
      return out;
    };

    if (plain.trim().length < 20) {
      return { html: serializeAutoRootHtml(root), appliedCount: 0, matches: [], bySlot: {}, elapsedMs: 0 };
    }

    const res = await autoHighlightNoteText(Object.assign({}, opts, { text: plain }));
    const spans = Array.isArray(res.spans) ? res.spans : [];
    if (!spans.length) {
      return { html: serializeAutoRootHtml(root), appliedCount: 0, spans: [], matches: [], bySlot: {}, elapsedMs: res.elapsedMs || 0 };
    }

    const tax = res.taxonomy || resolveTaxonomy();
    const slotByNum = new Map((tax.slots || []).map((s) => [String(s.num), s]));
    let bgAlpha = "80";
    try {
      const a = String(Zotero.Prefs.get(TNT_PREF + "background.alpha", true) || "80").trim();
      if (/^[0-9a-f]{2}$/i.test(a)) bgAlpha = a.toLowerCase();
    } catch (_) {}

    const makeTip = (slotObj, reason, secSlotObj) => {
      if (opts.includeTooltips === false) return "";
      const head = `[AI] ${slotObj?.name || `Slot ${slotObj?.num || "1"}`}${secSlotObj ? ` + ${secSlotObj.name}` : ""}`;
      return reason ? `${head}: ${reason}` : head;
    };

    const wrapDomNode = (mid, kind, hex, tooltip) => {
      const wrap = doc.createElement(kind === "underline" ? "u" : "span");
      wrap.setAttribute("data-tnt-ai", "1");
      if (tooltip) wrap.setAttribute("title", tooltip);
      if (kind === "highlight") {
        wrap.style.backgroundColor = `${hex.toLowerCase()}${bgAlpha}`;
      } else if (kind === "text") {
        wrap.style.color = hex.toUpperCase();
      } else {
        wrap.style.textDecorationColor = hex.toUpperCase();
      }
      mid.parentNode.insertBefore(wrap, mid);
      wrap.appendChild(mid);
      return wrap;
    };

    const bySlot = {};
    const ordered = [...spans].sort((a, b) => b.start - a.start);
    for (const sp of ordered) {
      const slot = slotByNum.get(String(sp.slot)) || (tax.slots || [])[0];
      if (!slot) continue;
      bySlot[String(slot.num)] = (bySlot[String(slot.num)] || 0) + 1;
      const secSlot =
        res.style === "layered" && res.layeredMode === "cross-code" && sp.secondarySlot
          ? slotByNum.get(String(sp.secondarySlot)) || null
          : null;
      const tip = makeTip(slot, sp.reason, secSlot);
      const nestedAnchors =
        res.style === "layered" && Array.isArray(sp.nestedAnchors) && sp.nestedAnchors.length
          ? sp.nestedAnchors
          : [];
      const wholeAnchor = res.style === "layered" && sp.emphasis === "anchor" && !nestedAnchors.length;
      const outerKind = res.style === "text" ? "text" : res.style === "underline" ? "underline" : "highlight";

      for (let si = segments.length - 1; si >= 0; si--) {
        const seg = segments[si];
        if (seg.end <= sp.start || seg.start >= sp.end) continue;
        const ovS = Math.max(seg.start, sp.start);
        const ovE = Math.min(seg.end, sp.end);
        const lS = ovS - seg.start;
        const lE = ovE - seg.start;
        if (lE <= lS || !seg.node.parentNode) continue;

        let mid = seg.node;
        if (lS > 0) mid = mid.splitText(lS);
        if (lE - lS < mid.nodeValue.length) mid.splitText(lE - lS);

        const man = permitLayering ? getManualAncestors(mid) : { bg: false, text: false, ul: false };
        let effOuterKind = outerKind;
        if (permitLayering) {
          if (outerKind === "highlight" && man.bg) effOuterKind = man.ul ? "text" : "underline";
          else if (outerKind === "text" && man.text) effOuterKind = man.ul ? "highlight" : "underline";
          else if (outerKind === "underline" && man.ul) effOuterKind = man.bg ? "text" : "highlight";
        }
        const outerHex =
          effOuterKind === "underline" && wholeAnchor && secSlot
            ? secSlot.hex || "#FFD400"
            : slot.hex || "#FFD400";
        const outerEl = wrapDomNode(mid, effOuterKind, outerHex, tip);

        if (wholeAnchor && effOuterKind === "highlight" && !man.ul) {
          const uHex = secSlot ? secSlot.hex : slot.hex || "#FFD400";
          wrapDomNode(mid, "underline", uHex, "");
        } else if (nestedAnchors.length && effOuterKind === "highlight" && !man.ul) {
          const innerSorted = nestedAnchors
            .filter((n) => n.end > ovS && n.start < ovE)
            .sort((a, b) => b.start - a.start);
          let curTextNode = mid;
          for (const n of innerSorted) {
            const nS = Math.max(0, n.start - ovS);
            const nE = Math.min(curTextNode.nodeValue.length, n.end - ovS);
            if (nE <= nS) continue;
            const nSlot = slotByNum.get(String(n.slot)) || slot;
            const nSec = res.layeredMode === "cross-code" && n.secondarySlot ? slotByNum.get(String(n.secondarySlot)) : null;
            const uHex = res.layeredMode === "cross-code" ? (nSec || nSlot).hex : slot.hex;
            const nTip = makeTip(nSlot, n.reason, nSec);
            let uMid = curTextNode;
            if (nS > 0) uMid = uMid.splitText(nS);
            if (nE - nS < uMid.nodeValue.length) uMid.splitText(nE - nS);
            wrapDomNode(uMid, "underline", uHex || "#FFD400", nTip);
          }
        }
        void outerEl;
      }
    }

    return {
      html: serializeAutoRootHtml(root),
      appliedCount: spans.length,
      spans,
      matches: spans,
      bySlot,
      elapsedMs: res.elapsedMs || 0,
    };
  }

  function showZoteroAuditTelemetryModal(parentWin, itemTitle, auditText, auditObj = null) {
    const win = parentWin || Zotero.getMainWindow();
    const doc = win && win.document;
    const rawReport = String(auditText || "").trim() || "No audit report available.";
    if (!doc || !(doc.body || doc.documentElement) || typeof doc.createElementNS !== "function") {
      Services.prompt.alert(win, `Verbatim Precision Telemetry — ${itemTitle || "Document"}`, rawReport);
      return null;
    }
    if (typeof ensurePipelineGuideLoaded === "function") {
      try { ensurePipelineGuideLoaded(win); } catch (_) {}
    }
    const pgz =
      (win && win.AporiaPipelineGuideZotero) ||
      (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
      Zotero?.AporiaPipelineGuideZotero ||
      null;

    const extractNum = (re, fallback = null) => {
      const m = rawReport.match(re);
      return m ? Number(m[1]) : fallback;
    };
    const verified = Number.isFinite(Number(auditObj?.verifiedCount))
      ? Number(auditObj.verifiedCount)
      : (extractNum(/verified[^0-9]*([0-9]+)/i, 0) || 0);
    const skipped = Number.isFinite(Number(auditObj?.skippedCount))
      ? Number(auditObj.skippedCount)
      : (extractNum(/skipped[^0-9]*([0-9]+)/i, 0) || 0);
    const bodyCov = Number.isFinite(Number(auditObj?.bodyCoveragePct))
      ? Math.round(Number(auditObj.bodyCoveragePct))
      : extractNum(/coverage[^0-9]*([0-9]+(?:\.[0-9]+)?)%/i, null);
    const maxGap = Number.isFinite(Number(auditObj?.maxUntouchedGapPages))
      ? Number(auditObj.maxUntouchedGapPages)
      : extractNum(/gap[^0-9]*([0-9]+)\s*p/i, null);
    const denom = verified + skipped;
    const precisionPct = Number.isFinite(Number(auditObj?.precisionPct))
      ? Math.round(Number(auditObj.precisionPct))
      : (denom > 0 ? Math.round((verified / denom) * 100) : 100);

    const existing = doc.getElementById("tpt-zaudit-telemetry-backdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    const mountTarget = doc.body || doc.documentElement;
    const theme = detectZoteroWindowTheme(win);
    const isLight = theme === "light";

    const backdrop = tptZoteroEl(doc, "div", "aa-zpipe-backdrop");
    backdrop.setAttribute("id", "tpt-zaudit-telemetry-backdrop");
    backdrop.setAttribute("data-aa-theme", theme);
    backdrop.style.zIndex = "2147483615";

    const modal = tptZoteroEl(doc, "div", "aa-zpipe-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Verbatim Precision Telemetry");
    modal.style.maxWidth = "640px";
    modal.style.width = "min(640px, 94vw)";
    backdrop.appendChild(modal);

    const close = () => {
      try { win.removeEventListener("keydown", onKey, true); } catch (_) {}
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        close();
      }
    };
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) close(); });
    win.addEventListener("keydown", onKey, true);

    const head = tptZoteroEl(doc, "div", "aa-pipe-head");
    const logoImg = tptZoteroEl(doc, "img", "tpt-dlg-bento-logo");
    logoImg.setAttribute("src", `${rootURI}content/icons/logo-bento.svg`);
    logoImg.setAttribute("width", "48");
    logoImg.setAttribute("height", "30");
    logoImg.setAttribute("alt", "Taxonomy Triage");
    head.appendChild(logoImg);

    const copy = tptZoteroEl(doc, "div", "aa-pipe-head-copy");
    const h2 = tptZoteroEl(doc, "h2", "aa-pipe-title", "VERBATIM PRECISION TELEMETRY");
    copy.appendChild(h2);
    if (pgz && typeof pgz.stackWorkspaceTitleAndStagePill === "function") {
      pgz.stackWorkspaceTitleAndStagePill(doc, h2, "l2", { compact: true });
    }
    copy.appendChild(tptZoteroEl(doc, "div", "aa-pipe-sub", String(itemTitle || "Triaged Document")));
    head.appendChild(copy);

    if (pgz && typeof pgz.createBetaBadge === "function") {
      head.appendChild(pgz.createBetaBadge(doc, { stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage" }));
    }
    if (pgz && typeof pgz.createCaptureCartButton === "function") {
      head.appendChild(pgz.createCaptureCartButton(doc, { compact: true, stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage" }));
    }
    if (pgz && typeof pgz.createDoctorIconButton === "function") {
      head.appendChild(pgz.createDoctorIconButton(doc, { compact: true, stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage" }));
    }
    const helpBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "?");
    helpBtn.setAttribute("type", "button");
    helpBtn.setAttribute("title", "Open Taxonomy Triage Studio Guide");
    helpBtn.style.minWidth = "26px";
    helpBtn.style.padding = "2px 7px";
    helpBtn.addEventListener("click", () => showQuickStartGuide(win, "engine"));
    head.appendChild(helpBtn);
    const closeX = tptZoteroEl(doc, "button", "aa-zpipe-close", "×");
    closeX.setAttribute("type", "button");
    closeX.addEventListener("click", close);
    head.appendChild(closeX);
    modal.appendChild(head);

    const body = tptZoteroEl(doc, "div", "aa-pipe-body");
    body.style.display = "flex";
    body.style.flexDirection = "column";
    body.style.gap = "12px";

    const topHud = tptZoteroEl(doc, "div", "");
    topHud.style.display = "grid";
    topHud.style.gridTemplateColumns = "minmax(180px, 210px) minmax(0, 1fr)";
    topHud.style.gap = "12px";
    topHud.style.alignItems = "center";

    const gaugeBox = tptZoteroEl(doc, "div", "");
    gaugeBox.style.display = "flex";
    gaugeBox.style.justifyContent = "center";
    gaugeBox.style.alignItems = "center";
    gaugeBox.style.padding = "8px";
    gaugeBox.style.borderRadius = "6px";
    gaugeBox.style.border = isLight ? "1px solid #cbd5e1" : "1px solid rgba(148,163,184,0.24)";
    gaugeBox.style.background = isLight ? "#f8fafc" : "rgba(9,14,26,0.72)";
    if (pgz && typeof pgz.renderZoteroSemicircularGaugeSvg === "function") {
      const svgStr = pgz.renderZoteroSemicircularGaugeSvg({
        value: precisionPct,
        max: 100,
        label: `${precisionPct}%`,
        sublabel: "VERBATIM",
        tone: precisionPct >= 90 ? "emerald" : precisionPct >= 75 ? "amber" : "rose",
        theme,
      });
      if (typeof pgz.mountZoteroAvionicsSvg === "function") {
        pgz.mountZoteroAvionicsSvg(doc, gaugeBox, svgStr);
      } else {
        appendTptZoteroSvg(doc, gaugeBox, svgStr);
      }
    } else {
      gaugeBox.appendChild(tptZoteroEl(doc, "strong", "", `${precisionPct}% Verbatim Precision`));
    }
    topHud.appendChild(gaugeBox);

    const kpiGrid = tptZoteroEl(doc, "div", "");
    kpiGrid.style.display = "grid";
    kpiGrid.style.gridTemplateColumns = "repeat(2, minmax(0, 1fr))";
    kpiGrid.style.gap = "8px";
    for (const [kLbl, kVal, kColor] of [
      ["VERIFIED", String(verified), isLight ? "#047857" : "#34d399"],
      ["SKIPPED", String(skipped), skipped > 0 ? (isLight ? "#b45309" : "#fbbf24") : (isLight ? "#334155" : "#cbd5e1")],
      ["BODY COVERAGE", bodyCov != null ? `${bodyCov}%` : "N/A", isLight ? "#0369a1" : "#38bdf8"],
      ["MAX GAP", maxGap != null ? `${maxGap}p` : "0p", isLight ? "#6d28d9" : "#c4b5fd"],
    ]) {
      const tile = tptZoteroEl(doc, "div", "");
      tile.style.padding = "7px 9px";
      tile.style.borderRadius = "4.5px";
      tile.style.border = isLight ? "1px solid #cbd5e1" : "1px solid rgba(148,163,184,0.26)";
      tile.style.background = isLight ? "#f1f5f9" : "rgba(6,10,19,0.82)";
      tile.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      const kl = tptZoteroEl(doc, "div", "", kLbl);
      kl.style.fontSize = "9px";
      kl.style.fontWeight = "800";
      kl.style.letterSpacing = "0.06em";
      kl.style.opacity = "0.75";
      const kv = tptZoteroEl(doc, "div", "", kVal);
      kv.style.fontSize = "15px";
      kv.style.fontWeight = "800";
      kv.style.color = kColor;
      tile.append(kl, kv);
      kpiGrid.appendChild(tile);
    }
    topHud.appendChild(kpiGrid);
    body.appendChild(topHud);

    const pre = tptZoteroEl(doc, "pre", "", rawReport);
    pre.style.margin = "0";
    pre.style.padding = "10px 12px";
    pre.style.borderRadius = "5.5px";
    pre.style.border = isLight ? "1px solid #cbd5e1" : "1px solid rgba(148,163,184,0.24)";
    pre.style.background = isLight ? "#f8fafc" : "rgba(6,10,19,0.86)";
    pre.style.color = isLight ? "#0f172a" : "#e2e8f0";
    pre.style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    pre.style.fontSize = "11px";
    pre.style.lineHeight = "1.45";
    pre.style.whiteSpace = "pre-wrap";
    pre.style.maxHeight = "240px";
    pre.style.overflowY = "auto";
    body.appendChild(pre);
    modal.appendChild(body);

    const foot = tptZoteroEl(doc, "div", "aa-pipe-footer");
    foot.style.flexWrap = "wrap";
    const copyBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "📋 Copy Report");
    copyBtn.setAttribute("type", "button");
    copyBtn.addEventListener("click", () => {
      if (copyZoteroRadarText(rawReport)) copyBtn.textContent = "✓ Copied";
    });
    foot.appendChild(copyBtn);

    if (pgz && typeof pgz.bindZoteroShareKitToggle === "function") {
      const shareBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "🎁 + Share Kit");
      shareBtn.setAttribute("type", "button");
      pgz.bindZoteroShareKitToggle(shareBtn, () => ({
        kind: "markdown",
        stageId: "l2",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "Taxonomy Triage",
        title: `Verbatim Precision Audit — ${itemTitle || "Document"}`,
        subtitle: `${precisionPct}% verbatim precision · ${verified} verified · ${skipped} skipped`,
        markdown: `### Verbatim Precision Telemetry — ${itemTitle || "Document"}\n\n\`\`\`text\n${rawReport}\n\`\`\``,
        text: rawReport,
      }));
      foot.appendChild(shareBtn);
    }

    const sp = tptZoteroEl(doc, "div", "aa-pipe-footer-spacer");
    foot.appendChild(sp);
    const closeBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "Close");
    closeBtn.setAttribute("type", "button");
    closeBtn.addEventListener("click", close);
    foot.appendChild(closeBtn);
    modal.appendChild(foot);

    mountTarget.appendChild(backdrop);
    return { close };
  }

  function openPreview(plan, taxonomy, { modal = true, att = null } = {}) {
    const win = Zotero.getMainWindow();
    const io = {
      plan,
      taxonomy,
      visualOpts: {
        svgDefault: !!getPref("visualBoard.svgDefault", false),
        pdfDefault: getPref("visualBoard.pdfDefault", true) !== false,
        htmlBriefDefault: !!getPref("advisorBrief.default", false),
        defenseQADefault: !!getPref("defenseQA.default", false),
        refiQdaDefault: !!getPref("refiQda.default", false),
        layout: String(getPref("visualBoard.layout", "bento") || "bento"),
        theme: String(getPref("visualBoard.theme", "dark") || "dark"),
        includeTaxonomyKey: !!getPref("visualBoard.includeTaxonomyKey", false),
        includeObjectiveBrief: !!getPref("visualBoard.includeObjectiveBrief", false),
      },
      onExportRefiQdaNow: async (parentWin, { slots = [], profileIds = [] } = {}) => {
        const parent = att && att.parentItem ? att.parentItem : att;
        const zPrefix = att ? zoteroLibraryLinkPrefix(att.libraryID) : "library";
        const metaTitle = (parent && parent.getField?.("title")) || (att && att.getField?.("title")) || "Document";
        const metaCitekey = parent ? extractParentCitekey(parent) : "";
        const metaYear = parent ? extractParentYear(parent) : "";
        const filteredPlan = Object.assign({}, plan, {
          highlights: (plan?.highlights || [])
            .filter((h) => !slots.length || slots.includes(String(h.slot)))
            .map((h) =>
              Object.assign({}, h, {
                zoteroUri:
                  h.zoteroUri ||
                  (att && att.key ? `zotero://open-pdf/${zPrefix}/items/${att.key}?page=${(h.pageIndex || 0) + 1}` : ""),
              })
            ),
        });
        const activeProfs = getActiveResearchProfiles(profileIds);
        return exportRefiQdaViaPicker(
          parentWin,
          {
            title: metaTitle,
            citekey: metaCitekey,
            year: metaYear,
            provenanceUri: att && att.key ? `zotero://open-pdf/${zPrefix}/items/${att.key}` : "",
            plan: filteredPlan,
            taxonomy,
          },
          {
            scopeName: metaTitle,
            taxonomy,
            activeProfiles: activeProfs,
            exportQdpx: true,
            exportCsv: true,
          }
        );
      },
      themeOptions: getVisualThemeOptions(getPref("visualBoard.theme", "dark")),
      onBrowsePresets: (parentWin) => {
        const picked = browseDisciplinePresetsDialog(parentWin);
        return picked ? picked.profiles : null;
      },
      noteOpts: {
        style: String(getPref("note.style", "layered") || "layered"),
        layeredMode: String(getPref("note.layeredMode", "same-color") || "same-color"),
        density: String(getPref("note.density", "balanced") || "balanced"),
        includeTooltips: getPref("note.includeTooltips", true) !== false,
        permitLayering: !!getPref("note.permitLayering", false),
      },
      audit: plan?.audit || null,
      onShowAuditDetails: (parentWin, itemTitle, auditText, auditObj) => {
        showZoteroAuditTelemetryModal(parentWin || win, itemTitle, auditText, auditObj || plan?.audit || null);
      },
      researchProfiles: getResearchProfiles(),
      activeResearchProfileId: String(getPref("objectives.activeId", "") || ""),
      onShowGuide: (parentWin) => showObjectivesGuide(parentWin),
      onManageObjectives: (parentWin) => openObjectivesDialog({ parentWin, modal: true }),
      onOpenCommandCenter: (parentWin, tab) => openCommandCenterWindow({ parentWin, tab: tab || "objectives" }),
      onClearSelectedTriage: async (parentWin, selectedTargets) =>
        runInteractiveClearAllTriage(selectedTargets, {
          scopeLabel: `${selectedTargets.length} selected queue PDF${selectedTargets.length === 1 ? "" : "s"}`,
          parentWin,
        }),
      onShowErrorDetails: (parentWin, itemTitle, reportText) => {
        const flags =
          Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_OK +
          Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_IS_STRING;
        const btn = Services.prompt.confirmEx(
          parentWin || win,
          `Batch Error Details — ${itemTitle}`,
          reportText,
          flags,
          null,
          "Copy Error Details",
          null,
          null,
          {}
        );
        if (btn === 1) {
          try {
            Components.classes["@mozilla.org/widget/clipboardhelper;1"]
              .getService(Components.interfaces.nsIClipboardHelper)
              .copyString(reportText);
          } catch (_) {}
        }
      },
      obsidianUri: att ? buildObsidianVisualBookUri(att, { mode: "ai" }) : "",
      result: null,
    };
    const features = "chrome,dialog,centerscreen,resizable,width=760,height=720" + (modal ? ",modal" : "");
    if (!win) return modal ? io : { io, window: null };
    const dlg = win.openDialog("chrome://taxonomy-triage/content/preview.xhtml", "tpt-preview", features, io);
    if (!modal) trackModelessDialog(dlg);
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

  function validateLlmConfig() {
    const cfg = getLlmConfig();
    if (cfg.provider === "offline") return "";
    if (cfg.provider === "gemini" && !cfg.apiKey) {
      return "Please configure your Gemini API key in Settings first.";
    }
    if (cfg.provider === "anthropic" && !cfg.apiKey) {
      return "Please configure your Anthropic API key in Settings first.";
    }
    if (cfg.provider === "openai" && !cfg.baseURL) {
      return "Please configure an OpenAI-compatible Base URL in Settings first.";
    }
    return "";
  }

  function showQuickStartGuide(parentWin, initialTabId = "engine") {
    const win = parentWin || Zotero.getMainWindow();
    const doc = win && win.document;
    const tabs = Array.isArray(TriageCore.TRIAGE_STUDIO_GUIDE_TABS) && TriageCore.TRIAGE_STUDIO_GUIDE_TABS.length
      ? TriageCore.TRIAGE_STUDIO_GUIDE_TABS
      : [];
    if (!doc || !(doc.body || doc.documentElement) || typeof doc.createElementNS !== "function" || !tabs.length) {
      const flags =
        Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_IS_STRING +
        Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_IS_STRING +
        Services.prompt.BUTTON_POS_2 * Services.prompt.BUTTON_TITLE_IS_STRING;
      const choice = Services.prompt.confirmEx(
        win,
        "Taxonomy Triage — Visual Studio Guide",
        "Explore the Two-Pass Verbatim Engine, Queue & 1-Click Recipes, Palette × Objectives, and Visual Book Deliverables.",
        flags,
        "Got It",
        "🧪 Try 60-Second Live Playground",
        "📚 Browse Presets…",
        null,
        {}
      );
      if (choice === 1) launchLivePlayground(win).catch(logError);
      else if (choice === 2) browseDisciplinePresetsDialog(win);
      return null;
    }

    if (typeof ensurePipelineGuideLoaded === "function") ensurePipelineGuideLoaded(win);
    const pgzStudio = win.AporiaPipelineGuideZotero || (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null);
    if (pgzStudio && typeof pgzStudio.openStudioGuideDialog === "function") {
      const triageStudioSpec = {
        id: "taxonomy-triage",
        stageId: "l2",
        pluginId: "taxonomy-pdf-triage",
        zoteroPluginId: "zotero-taxonomy-triage@asstrole",
        pluginName: "Taxonomy Triage",
        title: "Taxonomy Triage — Complete 5-Tab Visual Studio Guide",
        subtitle:
          "Two-Pass Verbatim Engine, Stay-Open Queue & 1-Click Recipes, 9-Slot Palette × Research Objectives, Vector Visual Books, and Multimodal / $0 Offline / FSRS-4.5 Anki.",
        accentDark: "#38bdf8",
        accentLight: "#0284c7",
        tabs,
        customTabSvg: (tab, theme) => TriageCore.renderTriageStudioGuideSVG(tab.id, theme),
      };
      return pgzStudio.openStudioGuideDialog(doc, triageStudioSpec, {
        cssUri: rootURI + "content/pipeline-guide-zotero.css",
        initialTab: initialTabId || "engine",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "Taxonomy Triage",
        actions: [
          {
            label: "📚 Browse Presets…",
            closeOnClick: true,
            onClick: () => browseDisciplinePresetsDialog(win),
          },
          {
            label: "🧪 Try 60-Second Live Playground",
            accent: true,
            closeOnClick: true,
            onClick: () => { launchLivePlayground(win).catch(logError); },
          },
        ],
      });
    }
    const existing = doc.getElementById("tpt-zstudio-vguide-backdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    const mountTarget = doc.body || doc.documentElement;
    const pgz = win.AporiaPipelineGuideZotero || null;
    let activeTabId = tabs.some((t) => t.id === initialTabId) ? initialTabId : tabs[0].id;

    const backdrop = tptZoteroEl(doc, "div", "aa-zpipe-backdrop");
    backdrop.setAttribute("id", "tpt-zstudio-vguide-backdrop");
    backdrop.style.zIndex = "2147483612";
    const modal = tptZoteroEl(doc, "div", "aa-zpipe-modal aa-zchron-guide-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Taxonomy Triage — Visual Studio Guide");
    modal.style.maxWidth = "880px";
    backdrop.appendChild(modal);

    const close = () => {
      try { win.removeEventListener("keydown", onKey, true); } catch (_) {}
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        close();
      }
    };
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) close(); });
    win.addEventListener("keydown", onKey, true);

    const render = () => {
      const theme = detectZoteroWindowTheme(win);
      backdrop.setAttribute("data-aa-theme", theme);
      while (modal.firstChild) modal.removeChild(modal.firstChild);

      const head = tptZoteroEl(doc, "div", "aa-pipe-head");
      const logoImg = tptZoteroEl(doc, "img", "tpt-dlg-bento-logo");
      logoImg.setAttribute("src", `${rootURI}content/icons/logo-bento.svg`);
      logoImg.setAttribute("width", "48");
      logoImg.setAttribute("height", "30");
      logoImg.setAttribute("alt", "Taxonomy Triage");
      head.appendChild(logoImg);

      const copy = tptZoteroEl(doc, "div", "aa-pipe-head-copy");
      const h2 = tptZoteroEl(doc, "h2", "aa-pipe-title", "Taxonomy Triage — Visual Studio Guide");
      copy.appendChild(h2);
      if (pgz && typeof pgz.stackWorkspaceTitleAndStagePill === "function") {
        pgz.stackWorkspaceTitleAndStagePill(doc, h2, "l2", { compact: true });
      }
      copy.appendChild(tptZoteroEl(doc, "div", "aa-pipe-sub", "Interactive reference covering the Two-Pass Verbatim Engine, Queue & 1-Click Recipes, 9-Slot Palette × Research Objectives, and Visual Deliverables."));
      head.appendChild(copy);

      if (pgz && typeof pgz.createBetaBadge === "function") {
        head.appendChild(pgz.createBetaBadge(doc, { stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage Studio Guide" }));
      }
      if (pgz && typeof pgz.createCaptureCartButton === "function") {
        head.appendChild(pgz.createCaptureCartButton(doc, { compact: true, stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage Studio Guide" }));
      }
      if (pgz && typeof pgz.createDoctorIconButton === "function") {
        head.appendChild(pgz.createDoctorIconButton(doc, { compact: true, stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage Studio Guide" }));
      }
      if (pgz && typeof pgz.openPipelineGuideDialog === "function") {
        const orbBtn = tptZoteroEl(doc, "button", "aa-zpipe-orb-btn");
        orbBtn.setAttribute("type", "button");
        orbBtn.setAttribute("title", "Aporia Atelier — Open Pipeline Guide");
        orbBtn.setAttribute("aria-label", "Aporia Atelier — Open Pipeline Guide");
        const orbImg = tptZoteroEl(doc, "img", "");
        orbImg.setAttribute("src", `${rootURI}content/icons/aporia-atelier.svg`);
        orbImg.setAttribute("width", "20");
        orbImg.setAttribute("height", "20");
        orbImg.setAttribute("alt", "");
        orbBtn.appendChild(orbImg);
        orbBtn.addEventListener("click", () => pgz.openPipelineGuideDialog(doc, { stageId: "l2" }));
        head.appendChild(orbBtn);
      }
      const closeX = tptZoteroEl(doc, "button", "aa-zpipe-close", "×");
      closeX.setAttribute("type", "button");
      closeX.addEventListener("click", close);
      head.appendChild(closeX);
      modal.appendChild(head);

      const tabBar = tptZoteroEl(doc, "div", "aa-pipe-stepper");
      for (const t of tabs) {
        const btn = tptZoteroEl(doc, "button", `aa-pipe-step-btn${t.id === activeTabId ? " is-active" : ""}`, t.label);
        btn.setAttribute("type", "button");
        btn.addEventListener("click", () => {
          activeTabId = t.id;
          render();
        });
        tabBar.appendChild(btn);
      }
      modal.appendChild(tabBar);

      const cur = tabs.find((t) => t.id === activeTabId) || tabs[0];
      const body = tptZoteroEl(doc, "div", "aa-pipe-body");
      const hero = tptZoteroEl(doc, "div", "aa-chron-guide-hero");
      hero.appendChild(tptZoteroEl(doc, "div", "aa-chron-guide-kicker", cur.kicker));
      hero.appendChild(tptZoteroEl(doc, "h3", "aa-chron-guide-title", cur.title));
      hero.appendChild(tptZoteroEl(doc, "p", "aa-chron-guide-summary", cur.summary));
      body.appendChild(hero);

      if (typeof TriageCore.renderTriageStudioGuideSVG === "function") {
        const diagBox = tptZoteroEl(doc, "div", "aa-pipe-flow-wrap");
        appendTptZoteroSvg(doc, diagBox, TriageCore.renderTriageStudioGuideSVG(cur.id, theme));
        body.appendChild(diagBox);
      }

      const secGrid = tptZoteroEl(doc, "div", "aa-chron-guide-grid");
      for (const card of cur.cards || []) {
        const cEl = tptZoteroEl(doc, "div", "aa-chron-guide-card");
        cEl.appendChild(tptZoteroEl(doc, "h4", "aa-chron-guide-card-h", card.heading));
        const ul = tptZoteroEl(doc, "ul", "aa-chron-guide-list");
        for (const b of card.bullets || []) ul.appendChild(tptZoteroEl(doc, "li", "", b));
        cEl.appendChild(ul);
        secGrid.appendChild(cEl);
      }
      body.appendChild(secGrid);

      if (cur.tip) {
        const tip = tptZoteroEl(doc, "div", "aa-chron-guide-tip");
        tip.appendChild(tptZoteroEl(doc, "strong", "", "Pro Tip: "));
        tip.appendChild(tptZoteroEl(doc, "span", "", cur.tip));
        body.appendChild(tip);
      }
      modal.appendChild(body);

      const curIdx = tabs.findIndex((t) => t.id === activeTabId);
      const foot = tptZoteroEl(doc, "div", "aa-pipe-footer");
      const presetBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "📚 Browse Presets…");
      presetBtn.setAttribute("type", "button");
      presetBtn.addEventListener("click", () => {
        close();
        browseDisciplinePresetsDialog(win);
      });
      const playBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "🧪 Try 60-Second Live Playground");
      playBtn.setAttribute("type", "button");
      playBtn.addEventListener("click", () => {
        close();
        launchLivePlayground(win).catch(logError);
      });
      const sp = tptZoteroEl(doc, "div", "aa-pipe-footer-spacer");
      foot.append(presetBtn, playBtn, sp);
      if (curIdx > 0) {
        const prevBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "← Prev");
        prevBtn.setAttribute("type", "button");
        prevBtn.addEventListener("click", () => { activeTabId = tabs[curIdx - 1].id; render(); });
        foot.appendChild(prevBtn);
      }
      if (curIdx < tabs.length - 1) {
        const nextBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn", "Next →");
        nextBtn.setAttribute("type", "button");
        nextBtn.addEventListener("click", () => { activeTabId = tabs[curIdx + 1].id; render(); });
        foot.appendChild(nextBtn);
      }
      const okBtn = tptZoteroEl(doc, "button", "aa-pipe-nav-btn is-primary", "Got It");
      okBtn.setAttribute("type", "button");
      okBtn.addEventListener("click", close);
      foot.appendChild(okBtn);
      modal.appendChild(foot);
    };

    render();
    mountTarget.appendChild(backdrop);
    return { close };
  }

  async function openSinglePdfWorkspace(att) {
    const targets = await resolveTargetPDFs([att]);
    if (!targets.length) return;
    openBatchDialog({
      title: `🧠 Triage PDF: ${targets[0].title || "Selected PDF"}`,
      subtitle: targets[0].subtitle || "Inspect taxonomy categories, Research Objectives, visual layout, and model before running.",
      targets,
      modeHint: "highlights+summary",
    });
  }

  let sessionBatchObjHeight = null;

  function openBatchDialog({
    title = "",
    subtitle = "",
    targets = [],
    modeHint = "highlights+summary",
    modal = false,
    llmOverride = null,
    synthesisOverride = null,
    skipTriagedDefault = true,
    preArmedProfileIds = null,
  } = {}) {
    const win = Zotero.getMainWindow();
    const cfg = getLlmConfig();
    const taxonomy = resolveTaxonomy();
    const defaultDelayMs = cfg.provider === "offline" || TriageCore.isLocalLLM(cfg) ? 0 : 2000;
    const io = {
      title: title || `🧠 Batch Taxonomy Triage (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
      subtitle,
      targets,
      taxonomy,
      preArmedProfileIds: Array.isArray(preArmedProfileIds) ? preArmedProfileIds.slice() : null,
      getPaletteSyncStatus: () => getPaletteSyncStatus(),
      onSyncPaletteFromNoteTaker: () => syncPaletteFromNoteTaker(),
      getSessionObjHeight: () => sessionBatchObjHeight,
      setSessionObjHeight: (v) => {
        sessionBatchObjHeight = v == null ? null : Number(v);
      },
      modeHint,
      skipTriagedDefault,
      defaultDelayMs,
      modelLabel: cfg.provider === "offline" ? "offline · $0.00 Deterministic" : `${cfg.provider} · ${cfg.model}`,
      pluginVersion: addonVersion,
      providerState: getProviderSwitcherState(),
      onSwitchProviderModel: (next) => switchActiveProviderModel(next),
      onFetchModels: async () => listProviderModels(),
      visualOpts: {
        svgDefault: !!getPref("visualBoard.svgDefault", false),
        pdfDefault: getPref("visualBoard.pdfDefault", true) !== false,
        htmlBriefDefault: !!getPref("advisorBrief.default", false),
        defenseQADefault: !!getPref("defenseQA.default", false),
        refiQdaDefault: !!getPref("refiQda.default", false),
        layout: String(getPref("visualBoard.layout", "bento") || "bento"),
        theme: String(getPref("visualBoard.theme", "dark") || "dark"),
        includeTaxonomyKey: !!getPref("visualBoard.includeTaxonomyKey", false),
        includeObjectiveBrief: !!getPref("visualBoard.includeObjectiveBrief", false),
      },
      themeOptions: getVisualThemeOptions(getPref("visualBoard.theme", "dark")),
      onGetThemeOptions: (cur) => getVisualThemeOptions(cur),
      onUnlockAtelier: (w) => {
        unlockAtelierThemes({ win: w, silent: true });
        return getVisualThemeOptions();
      },
      onBrowsePresets: (parentWin) => browseDisciplinePresetsDialog(parentWin),
      onOpenCommandCenter: (parentWin, tab) => openCommandCenterWindow({ parentWin, tab: tab || "objectives" }),
      getUnifiedStudyPacks: () =>
        CommandCenterCore.listUnifiedPacks({
          savedPacks: getSavedPacks(),
          builtinPacks:
            typeof TriageCore.getBuiltinDisciplinePacks === "function"
              ? TriageCore.getBuiltinDisciplinePacks()
              : TriageCore.BUILTIN_DISCIPLINE_PACKS || [],
        }),
      getActiveStudyPackId: () => getActiveStudyPackId(),
      onInstallStudyPack: (pack) => installStudyPack(pack, "full"),
      onSubscribeCommandCenter: (cb) => onCommandCenterChange(cb),
      onGetFreshWorkspace: () => ({
        taxonomy: resolveTaxonomy(),
        profiles: getResearchProfiles(),
        activeStudyPackId: getActiveStudyPackId(),
      }),
      focusChimeEnabled: () => getFocusChimeEnabled(),
      onToggleFocusChime: (w) => setFocusChimeEnabled(!getFocusChimeEnabled(), { win: w, preview: true }),
      onPlayFocusChime: (w) => playStudioFocusChime({ win: w }),
      onRecordMilestone: (count) => recordTriagedAndCheckMilestone(count),
      noteOpts: {
        style: String(getPref("note.style", "layered") || "layered"),
        layeredMode: String(getPref("note.layeredMode", "same-color") || "same-color"),
        density: String(getPref("note.density", "balanced") || "balanced"),
        includeTooltips: getPref("note.includeTooltips", true) !== false,
        permitLayering: !!getPref("note.permitLayering", false),
      },
      saveReportNoteDefault: getPref("batch.saveReportNote", true) !== false,
      writeReadingTierTagsDefault: Boolean(getPref("batch.writeReadingTierTags", false)),
      reportCollection: String(getPref("batch.reportCollection", "📊 Triage Reports") || "📊 Triage Reports"),
      pagesPerChunk: Number(getPref("chunk.pages", 4) || 4),
      savedCheckpoint: (() => {
        try {
          const raw = String(getPref("batch.checkpoint", "") || "").trim();
          return raw ? JSON.parse(raw) : null;
        } catch (_) {
          return null;
        }
      })(),
      onSaveCheckpoint: (cp) => {
        try {
          setPref("batch.checkpoint", cp ? JSON.stringify(cp) : "");
        } catch (_) {}
      },
      onResolveCheckpointKeys: async (keys) => {
        const libID = getSelectedLibraryID();
        const items = [];
        for (const k of Array.isArray(keys) ? keys : []) {
          try {
            const it = await Zotero.Items.getByLibraryAndKeyAsync(libID, k);
            if (it) items.push(it);
          } catch (_) {}
        }
        const pdfs = await resolveTargetPDFs(items);
        const notes = await resolveTargetNotes(items);
        return [...pdfs, ...notes];
      },
      estimatePreflight: (opts) => TriageCore.estimateBatchPreflight(opts),
      onSaveBatchReportNote: async (reportData) => saveBatchTriageReportNote(reportData),
      onExportBatchReportMD: async (parentWin, reportData) => {
        const md = TriageCore.formatBatchTriageReportMD(reportData);
        const fname = `Triage Report — ${reportData.scopeName || "Batch"} (${reportData.dateISO || new Date().toISOString().slice(0, 10)}).md`;
        return saveTextFileViaPicker(parentWin, fname, md, { title: "Save Full Triage Report (.md)" });
      },
      onExportLiteratureMatrix: async (parentWin, reportData) => {
        const items = Array.isArray(reportData?.items) ? reportData.items.filter((it) => it && it.status === "done") : [];
        const rows = items.map((it) =>
          TriageCore.extractLiteratureMatrixRow(it, {
            taxonomy: reportData?.taxonomy,
            activeProfiles: reportData?.activeProfiles,
          })
        );
        const csv = TriageCore.formatLiteratureMatrixCSV(rows, { delimiter: "," });
        const fname = `Literature Matrix — ${reportData?.scopeName || "Batch"} (${reportData?.dateISO || new Date().toISOString().slice(0, 10)}).csv`;
        return saveTextFileViaPicker(parentWin, fname, csv, { title: "Save Living Literature Matrix (.csv)" });
      },
      onExportPrismaSvg: async (parentWin, reportData) => {
        const stats = TriageCore.summarizePrismaScreening(reportData?.items || []);
        const svgRes = TriageCore.renderPrismaFlowSVG(stats, {
          theme: reportData?.theme || "dark",
          title: "PRISMA Screening Summary",
          scopeName: reportData?.scopeName || "Batch",
          dateISO: reportData?.dateISO || new Date().toISOString().slice(0, 10),
        });
        const fname = `PRISMA Summary — ${reportData?.scopeName || "Batch"} (${reportData?.dateISO || new Date().toISOString().slice(0, 10)}).svg`;
        return saveTextFileViaPicker(parentWin, fname, svgRes.svg, { title: "Save PRISMA Screening Summary Card (.svg)" });
      },
      onExportNotebookLMPacket: async (parentWin, reportData) => {
        const shield = await loadZoteroIrbScrubberFailClosed();
        const safeReport = shield.active ? shield.scrubValue(reportData) : reportData;
        const items = Array.isArray(safeReport?.items) ? safeReport.items.filter((it) => it && it.status === "done") : [];
        const hasLens = items.some((it) => {
          const list = it.synthesis?.projectConnectionsList || it.plan?.projectConnectionsList || [];
          return list.some((blk) => Array.isArray(blk.items) && blk.items.length);
        });
        const rawMd = TriageCore.formatNotebookLMPacketMD(items, safeReport?.taxonomy, {
          groupBy: hasLens ? "lens" : "slot",
          scopeName: safeReport?.scopeName || "Synthesis Batch",
          dateISO: safeReport?.dateISO || new Date().toISOString().slice(0, 10),
        });
        const md = shield.active ? shield.scrubText(rawMd) : rawMd;
        const fname = `NotebookLM Packet — ${safeReport?.scopeName || "Batch"} (${safeReport?.dateISO || new Date().toISOString().slice(0, 10)}).md`;
        return saveTextFileViaPicker(parentWin, fname, md, { title: "Save NotebookLM Synthesis Anchor Packet (.md)" });
      },
      onExportAdvisorBriefHTML: async (parentWin, reportData) => {
        const shield = await loadZoteroIrbScrubberFailClosed();
        const safeReport = shield.active ? shield.scrubValue(reportData) : reportData;
        const allItems = Array.isArray(safeReport?.items) ? safeReport.items : [];
        const doneItems = allItems.filter((it) => it && it.status === "done");
        const singleMode = doneItems.length === 1 && allItems.length === 1;
        const rawHtml = TriageCore.renderAdvisorBriefHTML(singleMode ? doneItems[0] : safeReport, {
          mode: singleMode ? "single" : "batch",
          taxonomy: safeReport?.taxonomy,
          activeProfiles: safeReport?.activeProfiles || [],
          provider: safeReport?.provider || "",
          model: safeReport?.model || "",
          dateISO: safeReport?.dateISO || new Date().toISOString().slice(0, 10),
          visualBookCore: typeof VisualBookCore !== "undefined" ? VisualBookCore : null,
          layout: safeReport?.layout || "bento",
          visualTheme: safeReport?.theme || "dark",
          includeColorKey: true,
          includeObjectiveBriefs: true,
        });
        const html = shield.active ? shield.scrubText(rawHtml) : rawHtml;
        const label = singleMode ? doneItems[0].title || "Document" : safeReport?.scopeName || "Batch";
        const fname = `Advisor Brief — ${label} (${safeReport?.dateISO || new Date().toISOString().slice(0, 10)}).html`;
        return saveTextFileViaPicker(parentWin, fname, html, {
          title: "Save Standalone Advisor Brief (.html)",
          filterLabel: "HTML Files (*.html)",
          filterMask: "*.html",
        });
      },
      onExportDefenseQAMarkdown: async (parentWin, reportData) => {
        const shield = await loadZoteroIrbScrubberFailClosed();
        const safeReport = shield.active ? shield.scrubValue(reportData) : reportData;
        const items = Array.isArray(safeReport?.items) ? safeReport.items.filter((it) => it && it.status === "done") : [];
        const deck = TriageCore.buildOfflineDefenseQADeck({ items }, { taxonomy: safeReport?.taxonomy });
        const rawMd = TriageCore.formatDefenseQAMarkdown(deck, safeReport?.taxonomy, {
          scopeName: safeReport?.scopeName || "Batch Defense Prep",
          dateISO: safeReport?.dateISO || new Date().toISOString().slice(0, 10),
        });
        const md = shield.active ? shield.scrubText(rawMd) : rawMd;
        const fname = `Defense Q&A — ${safeReport?.scopeName || "Batch"} (${safeReport?.dateISO || new Date().toISOString().slice(0, 10)}).md`;
        return saveTextFileViaPicker(parentWin, fname, md, {
          title: "Save Defense / Exam Prep Q&A Deck (.md)",
          filterLabel: "Markdown Files (*.md)",
          filterMask: "*.md",
        });
      },
      onExportDefenseQAAnkiTSV: async (parentWin, reportData) => {
        const shield = await loadZoteroIrbScrubberFailClosed();
        const safeReport = shield.active ? shield.scrubValue(reportData) : reportData;
        const items = Array.isArray(safeReport?.items) ? safeReport.items.filter((it) => it && it.status === "done") : [];
        const deck = TriageCore.buildOfflineDefenseQADeck({ items }, { taxonomy: safeReport?.taxonomy });
        const deckName = `Aporia Atelier::${String(safeReport?.scopeName || "Batch").replace(/::/g, " - ").slice(0, 60)}`;
        const rawTsv = TriageCore.formatDefenseQAAnkiTSV(deck, safeReport?.taxonomy, { deckName });
        const tsv = shield.active ? shield.scrubText(rawTsv) : rawTsv;
        const fname = `Defense Q&A Anki — ${safeReport?.scopeName || "Batch"} (${safeReport?.dateISO || new Date().toISOString().slice(0, 10)}).tsv`;
        return saveTextFileViaPicker(parentWin, fname, tsv, {
          title: "Save Anki Defense Q&A Deck (.tsv)",
          filterLabel: "TSV Files (*.tsv)",
          filterMask: "*.tsv",
        });
      },
      onExportDefenseQAAnkiAPKG: async (parentWin, reportData) => {
        const shield = await loadZoteroIrbScrubberFailClosed();
        const safeReport = shield.active ? shield.scrubValue(reportData) : reportData;
        const items = Array.isArray(safeReport?.items) ? safeReport.items.filter((it) => it && it.status === "done") : [];
        const rawDeck = TriageCore.buildOfflineDefenseQADeck({ items }, { taxonomy: safeReport?.taxonomy });
        const deck = shield.active ? shield.scrubValue(rawDeck) : rawDeck;
        const dateISO = safeReport?.dateISO || new Date().toISOString().slice(0, 10);
        const scopeName = safeReport?.scopeName || "Batch";
        const deckName = `Aporia Atelier::${String(scopeName).replace(/::/g, " - ").slice(0, 60)}`;
        const retentionRaw = Number(getPref("defense.fsrsRetention", "0.90"));
        const desiredRetention = Number.isFinite(retentionRaw) ? Math.max(0.7, Math.min(0.97, retentionRaw)) : 0.9;
        const apkgRes = TriageCore.exportDefenseQAAnkiAPKG(deck, safeReport?.taxonomy, {
          deckName,
          scopeName,
          dateISO,
          desiredRetention,
        });
        return saveBinaryFileViaPicker(parentWin, shield.active ? shield.scrubText(apkgRes.filename) : apkgRes.filename, apkgRes.bytes, {
          title: "Save Native Anki Defense Q&A Package (.apkg)",
          filterLabel: "Anki Package (*.apkg)",
          filterMask: "*.apkg",
        });
      },
      onExportRefiQdaQDPX: async (parentWin, reportData) => {
        const res = await exportRefiQdaViaPicker(parentWin, reportData, {
          scopeName: reportData?.scopeName || "Batch QDA Project",
          taxonomy: reportData?.taxonomy,
          activeProfiles: reportData?.activeProfiles || [],
          exportQdpx: true,
          exportCsv: false,
        });
        return res.qdpxPath;
      },
      onExportCodedExcerptsCSV: async (parentWin, reportData) => {
        const res = await exportRefiQdaViaPicker(parentWin, reportData, {
          scopeName: reportData?.scopeName || "Batch Coded Excerpts",
          taxonomy: reportData?.taxonomy,
          activeProfiles: reportData?.activeProfiles || [],
          exportQdpx: false,
          exportCsv: true,
        });
        return res.csvPath;
      },
      onExportRefiQdaBundle: async (parentWin, reportData) =>
        exportRefiQdaViaPicker(parentWin, reportData, {
          scopeName: reportData?.scopeName || "Batch QDA Project",
          taxonomy: reportData?.taxonomy,
          activeProfiles: reportData?.activeProfiles || [],
          exportQdpx: true,
          exportCsv: true,
        }),
      onShowAuditDetails: (parentWin, itemTitle, auditText, auditObj) => {
        showZoteroAuditTelemetryModal(parentWin || win, itemTitle, auditText, auditObj || null);
      },
      researchProfiles: getResearchProfiles(),
      activeResearchProfileId: String(getPref("objectives.activeId", "") || ""),
      onShowGuide: (parentWin) => showObjectivesGuide(parentWin),
      onShowQuickStart: (parentWin) => showQuickStartGuide(parentWin),
      onManageObjectives: (parentWin, onChanged) =>
        openObjectivesDialog({
          parentWin,
          modal: false,
          onChanged,
          onDone: onChanged,
        }),
      onResolveDroppedTargets: async ({ itemIDs, collectionIDs }) =>
        resolveDroppedZoteroPDFs({ itemIDs, collectionIDs }),
      onOpenAddToQueuePicker: (parentWin, existingKeys, onAddedTargets) => {
        const libID = getSelectedLibraryID();
        return openContextSourcePicker({
          parentWin,
          existingKeys,
          windowTitle: "Add PDFs & Notes to Triage Queue — Taxonomy Triage",
          heading: "➕ Add PDFs & Notes to Triage Queue",
          targetBadgeText: "Triage Queue",
          attachedBadgeText: "✓ In Queue",
          attachedNoun: "in queue",
          itemNoun: "item",
          modal: false,
          onAttachKeys: async (keys) => {
            const items = [];
            for (const key of keys || []) {
              try {
                const it = await Zotero.Items.getByLibraryAndKeyAsync(libID, key);
                if (it) items.push(it);
              } catch (_) {}
            }
            const pdfTargets = await resolveTargetPDFs(items);
            const noteTargets = await resolveTargetNotes(items);
            const resolved = [...pdfTargets, ...noteTargets];
            const res = typeof onAddedTargets === "function" ? onAddedTargets(resolved) : { added: resolved.length };
            const attachedKeys = [];
            for (const t of resolved) {
              if (t.att?.key) attachedKeys.push(t.att.key);
              if (t.parent?.key) attachedKeys.push(t.parent.key);
              if (t.note?.key) attachedKeys.push(t.note.key);
            }
            return { added: Number(res?.added || 0), updated: 0, attachedKeys };
          },
        });
      },
      onSingleInteractivePreview:
        targets.length === 1 && targets[0] && targets[0].att
          ? (parentWin) => {
              try {
                parentWin?.close?.();
              } catch (_) {}
              runInteractive(targets[0].att).catch(logError);
            }
          : null,
      onClearSelectedTriage: async (parentWin, selectedTargets) =>
        runInteractiveClearAllTriage(selectedTargets, {
          scopeLabel: `${selectedTargets.length} selected queue PDF${selectedTargets.length === 1 ? "" : "s"}`,
          parentWin,
        }),
      onShowErrorDetails: (parentWin, itemTitle, reportText) => {
        const flags =
          Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_OK +
          Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_IS_STRING;
        const btn = Services.prompt.confirmEx(
          parentWin || win,
          `Batch Error Details — ${itemTitle}`,
          reportText,
          flags,
          null,
          "Copy Error Details",
          null,
          null,
          {}
        );
        if (btn === 1) {
          try {
            Components.classes["@mozilla.org/widget/clipboardhelper;1"]
              .getService(Components.interfaces.nsIClipboardHelper)
              .copyString(reportText);
          } catch (_) {}
        }
      },
      validateLlm: () => (llmOverride ? "" : validateLlmConfig()),
      onConfigError: (parentWin, msg) => {
        Services.prompt.alert(parentWin || win, "Taxonomy Triage", msg);
        if (prefPaneID && Zotero.Utilities?.Internal?.openPreferences) {
          Zotero.Utilities.Internal.openPreferences(prefPaneID);
        }
      },
      processItem: async (target, runOpts) => {
        const {
          mode,
          slots,
          attachPdf,
          attachSvg,
          attachHtmlBrief,
          attachDefenseQA,
          layout,
          theme,
          includeVisualTaxonomyKey,
          includeVisualObjectiveBrief,
          writeReadingTierTags,
          profileIds,
          isCancelled,
          onProgress,
        } = runOpts;

        if (typeof attachSvg === "boolean") setPref("visualBoard.svgDefault", attachSvg);
        if (typeof attachPdf === "boolean") setPref("visualBoard.pdfDefault", attachPdf);
        if (typeof attachHtmlBrief === "boolean") setPref("advisorBrief.default", attachHtmlBrief);
        if (typeof attachDefenseQA === "boolean") setPref("defenseQA.default", attachDefenseQA);
        if (typeof runOpts.exportRefiQda === "boolean") setPref("refiQda.default", runOpts.exportRefiQda);
        if (layout) setPref("visualBoard.layout", layout);
        if (theme) setPref("visualBoard.theme", theme);
        if (typeof includeVisualTaxonomyKey === "boolean") setPref("visualBoard.includeTaxonomyKey", includeVisualTaxonomyKey);
        if (typeof includeVisualObjectiveBrief === "boolean") setPref("visualBoard.includeObjectiveBrief", includeVisualObjectiveBrief);
        if (typeof writeReadingTierTags === "boolean") setPref("batch.writeReadingTierTags", writeReadingTierTags);
        if (runOpts.noteStyle) setPref("note.style", runOpts.noteStyle);
        if (runOpts.noteLayeredMode) setPref("note.layeredMode", runOpts.noteLayeredMode);
        if (runOpts.noteDensity) setPref("note.density", runOpts.noteDensity);
        if (typeof runOpts.noteIncludeTooltips === "boolean") setPref("note.includeTooltips", runOpts.noteIncludeTooltips);
        if (typeof runOpts.notePermitLayering === "boolean") setPref("note.permitLayering", runOpts.notePermitLayering);

        // Pillar 3 preflight: Read-Only Zotero Groups skip mutating batch modes cleanly
        const targetLibID = (target && (target.note || target.att) && (target.note || target.att).libraryID) || null;
        const targetCaps = inspectZoteroLibraryCapabilities(targetLibID);
        if (!targetCaps.canWriteNotes && mode !== "offline-visuals") {
          return { skipped: true, reason: "Read-Only Zotero Group (writes disabled)" };
        }
        const batchCoderTag = targetCaps.isGroup ? CommandCenterCore.formatCoderTag(ensureCoderIdConfirmed(win)) : "";

        if (target && target.kind === "note" && target.note) {
          onProgress?.({ phase: "note", status: "✨ Coding note…", detail: "Verifying verbatim spans", pct: 35 });
          const rawHtml = String(target.note.getNote?.() || "");
          const cleaned = stripAINoteHtmlHighlights(rawHtml).html;
          const activeTax = resolveTaxonomy();
          const filteredSlots = Array.isArray(slots) && slots.length
            ? (activeTax.slots || []).filter((s) => slots.includes(String(s.num)))
            : activeTax.slots || [];
          const noteRes = await applyNoteHtmlHighlights(cleaned, {
            taxonomy: { slots: filteredSlots },
            style: runOpts.noteStyle || String(getPref("note.style", "layered") || "layered"),
            layeredMode: runOpts.noteLayeredMode || String(getPref("note.layeredMode", "same-color") || "same-color"),
            density: runOpts.noteDensity || String(getPref("note.density", "balanced") || "balanced"),
            includeTooltips: runOpts.noteIncludeTooltips !== false,
            permitLayeringOnManual: Boolean(runOpts.notePermitLayering),
            isWholeNote: true,
            isCancelled,
            llmOverride,
          });
          if (!noteRes.appliedCount) {
            return { skipped: true, reason: "0 verifiable spans found in note" };
          }
          target.note.setNote(noteRes.html);
          if (typeof target.note.addTag === "function") target.note.addTag(NOTE_AI_TAG);
          if (batchCoderTag && typeof target.note.addTag === "function") target.note.addTag(batchCoderTag);
          await target.note.saveTx();
          const notePlainText = stripHtmlToPlain(cleaned);
          const notePlan = TriageCore.markdownSpansToTriagePlan(
            notePlainText,
            Array.isArray(noteRes.spans) ? noteRes.spans : [],
            { slots: filteredSlots }
          );
          const libType = target.note.libraryID && target.note.libraryID !== Zotero.Libraries.userLibraryID
            ? `g/${Zotero.Libraries.get(target.note.libraryID)?.id || target.note.libraryID}`
            : "u";
          const noteUri = target.note.key ? `zotero://note/${libType}/${target.note.key}/` : "";
          onProgress?.({ phase: "done", status: "✅ Done", detail: `${noteRes.appliedCount} inline AI span(s)`, pct: 100 });
          return {
            createdAnnotations: noteRes.appliedCount,
            verified: noteRes.appliedCount,
            skippedProposals: 0,
            bySlot: noteRes.bySlot || {},
            pagesScanned: 1,
            plan: notePlan,
            sourceText: notePlainText,
            provenanceUri: noteUri,
          };
        }

        if (mode === "offline-visuals") {
          onProgress?.({ phase: "offline", status: "🔄 Mapping annotations…", detail: "Reading existing highlights", pct: 40 });
          const anns = (target.att && typeof target.att.getAnnotations === "function" ? target.att.getAnnotations() : []) || [];
          if (!anns.length) {
            return { skipped: true, reason: "No existing annotations on PDF" };
          }
          const res = await buildOfflineVisualBoard(target.att, {
            attachSvg,
            attachPdf,
            layout,
            theme,
            includeTaxonomyKey: includeVisualTaxonomyKey,
          });
          onProgress?.({ phase: "done", status: "✅ Done", detail: `${res.passages} annotations`, pct: 100 });
          return res;
        }

        if (mode === "resynthesize-objectives") {
          onProgress?.({ phase: "reuse", status: "🔄 Loading highlights…", detail: "Reusing existing verified PDF highlights", pct: 25 });
          const existingPlan = await buildPlanFromExistingAnnotations(target.att, { preferAiTag: true });
          if (!existingPlan.highlights.length) {
            return { skipped: true, reason: "No existing highlights on PDF to re-synthesize" };
          }
          return apply(target.att, existingPlan, {
            mode: "summary",
            slots,
            attachSvg,
            attachPdf,
            attachHtmlBrief,
            attachDefenseQA,
            layout,
            theme,
            includeVisualTaxonomyKey,
            includeVisualObjectiveBrief,
            writeReadingTierTags,
            profileIds,
            llmOverride,
            synthesisOverride,
            isCancelled,
            onRetry: ({ attempt, maxRetries, delayMs, status }) => {
              const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
              onProgress?.({
                phase: "retry",
                status: `⏳ Synth retry ${attempt}/${maxRetries}`,
                detail: `HTTP ${status || "net"} — waiting ${sec}s`,
                pct: 60,
              });
            },
            onStatus: (msg, subPct) => {
              const mapped = 35 + Math.round((Math.max(0, Math.min(100, Number(subPct) || 0)) / 100) * 63);
              onProgress?.({
                phase: "apply",
                status: "🔄 Synthesizing…",
                detail: msg,
                pct: mapped,
              });
            },
          });
        }

        const activeProfs = Array.isArray(profileIds) ? getActiveResearchProfiles(profileIds) : [];
        const plan = await analyze(target.att, {
          llmOverride,
          activeProfiles: activeProfs,
          skipEmptyText: true,
          isCancelled,
          onStage: (stage) => {
            if (stage === "extracting") {
              onProgress?.({ phase: "extract", status: "🔄 Extracting…", detail: "Extracting PDF text layer", pct: 10 });
            } else if (stage === "analyzing") {
              try {
                if (dlg && !dlg.closed && Services.focus?.activeWindow === win) {
                  dlg.focus();
                }
              } catch (_) {}
            }
          },
          onRetry: ({ attempt, maxRetries, delayMs, status }) => {
            const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
            onProgress?.({
              phase: "retry",
              status: `⏳ Retry ${attempt}/${maxRetries}`,
              detail: `HTTP ${status || "net"} — waiting ${sec}s`,
              pct: 25,
            });
          },
          onProgress: ({ chunkIndex, totalChunks }) => {
            const pct = 15 + Math.round(((chunkIndex + 1) / Math.max(1, totalChunks)) * 45);
            onProgress?.({
              phase: "chunk",
              status: `🔄 Chunk ${chunkIndex + 1}/${totalChunks}`,
              detail: `Verifying verbatim quotes (chunk ${chunkIndex + 1}/${totalChunks})`,
              pct,
            });
          },
        });

        if (!plan.highlights || !plan.highlights.length) {
          return { skipped: true, reason: "0 passages passed verbatim verification" };
        }

        return apply(target.att, plan, {
          mode,
          slots,
          attachSvg,
          attachPdf,
          attachHtmlBrief,
          attachDefenseQA,
          layout,
          theme,
          includeVisualTaxonomyKey,
          includeVisualObjectiveBrief,
          writeReadingTierTags,
          profileIds,
          llmOverride,
          synthesisOverride,
          isCancelled,
          onRetry: ({ attempt, maxRetries, delayMs, status }) => {
            const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
            onProgress?.({
              phase: "retry",
              status: `⏳ Synth retry ${attempt}/${maxRetries}`,
              detail: `HTTP ${status || "net"} — waiting ${sec}s`,
              pct: 70,
            });
          },
          onStatus: (msg, subPct) => {
            const mapped = 62 + Math.round((Math.max(0, Math.min(100, Number(subPct) || 0)) / 100) * 36);
            onProgress?.({
              phase: "apply",
              status: "🔄 Applying…",
              detail: msg,
              pct: mapped,
            });
          },
        });
      },
      summary: null,
    };

    let dlg = null;
    if (!win) return modal ? io : { io, window: null };
    const features = "chrome,dialog,dependent,centerscreen,resizable,width=980,height=810" + (modal ? ",modal" : "");
    dlg = win.openDialog("chrome://taxonomy-triage/content/batch.xhtml", "tpt-batch-queue", features, io);
    if (!modal) trackModelessDialog(dlg);
    try {
      dlg?.focus?.();
    } catch (_) {}
    return modal ? io : { io, window: dlg };
  }

  async function runInteractiveBatchClear(targets) {
    const win = Zotero.getMainWindow();
    const list = Array.isArray(targets) ? targets : await resolveTargetPDFs();
    if (!list.length) return;
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    let totalTagged = 0;
    const withAi = [];
    for (const t of list) {
      const cnt = (t.att.getAnnotations() || []).filter((a) => a.hasTag(tag)).length;
      if (cnt > 0) {
        totalTagged += cnt;
        withAi.push(t);
      }
    }
    if (!totalTagged) {
      showProgressNote("Taxonomy Triage", [`No ${tag} highlights found across ${list.length} selected PDF(s).`]);
      return;
    }
    const confirmed = Services.prompt.confirm(
      win,
      "Batch Clear [AI] First-Pass Highlights",
      `Delete ${totalTagged} annotation(s) tagged ${tag} across ${withAi.length} PDF(s)? Manual highlights will remain untouched.`
    );
    if (!confirmed) return;

    const pw = new Zotero.ProgressWindow({ closeOnClick: false });
    pw.changeHeadline("Clearing [AI] Highlights");
    const prog = new pw.ItemProgress(null, `Clearing 0/${withAi.length}…`);
    pw.show();
    let deleted = 0;
    let kept = 0;
    try {
      for (let i = 0; i < withAi.length; i++) {
        prog.setText(`Clearing ${i + 1}/${withAi.length}: ${withAi[i].title}`);
        prog.setProgress(Math.round(((i + 1) / withAi.length) * 100));
        const res = await clearAIHighlights(withAi[i].att);
        deleted += res.deleted;
        kept += res.kept;
      }
    } finally {
      try {
        pw.close();
      } catch (_) {}
    }
    showProgressNote("Batch Clear Complete", [
      `Deleted ${deleted} ${tag} highlight(s) across ${withAi.length} PDF(s).`,
      `Preserved ${kept} manual annotation(s).`,
    ]);
  }

  async function runInteractive(att) {
    const win = Zotero.getMainWindow();
    const cfgErr = validateLlmConfig();
    if (cfgErr) {
      Services.prompt.alert(win, "Taxonomy Triage", cfgErr);
      if (prefPaneID && Zotero.Utilities?.Internal?.openPreferences) {
        Zotero.Utilities.Internal.openPreferences(prefPaneID);
      }
      return;
    }

    const pw = new Zotero.ProgressWindow({ closeOnClick: false });
    pw.changeHeadline("Taxonomy Triage");
    const itemProg = new pw.ItemProgress(null, "Extracting PDF text layer…");
    pw.show();

    let pwApply = null;
    try {
      const taxonomy = resolveTaxonomy();
      const plan = await analyze(att, {
        onRetry: ({ attempt, maxRetries, delayMs, status }) => {
          const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
          itemProg.setText(`Rate limited (${status || "net"}) — retry ${attempt}/${maxRetries} in ${sec}s…`);
        },
        onProgress: ({ chunkIndex, totalChunks }) => {
          itemProg.setText(`Analyzing chunk ${chunkIndex + 1} of ${totalChunks}…`);
          itemProg.setProgress(Math.round(((chunkIndex + 1) / Math.max(1, totalChunks)) * 90));
        },
      });
      itemProg.setProgress(100);
      pw.close();

      const io = openPreview(plan, taxonomy, { modal: true, att });
      if (!io.result || io.result.action === "cancel") return;

      const runCaps = inspectZoteroLibraryCapabilities(att.libraryID);
      if (!runCaps.canWriteNotes && io.result.action !== "obsidian-excalidraw") {
        const wantExport = Services.prompt.confirm(
          win,
          "Read-Only Zotero Group",
          `"${runCaps.libraryName}" is read-only, so highlights and notes cannot be written.\n\nExport this triage plan locally as a REFI-QDA project (.qdpx) and Coded Excerpts (.csv) instead?`
        );
        if (wantExport) {
          const parentItem = att.parentItem || att;
          const docTitle = parentItem.getField?.("title") || att.getField?.("title") || "Document";
          const expRes = await exportRefiQdaViaPicker(
            win,
            { title: docTitle, plan, taxonomy },
            { scopeName: docTitle, taxonomy, activeProfiles: getActiveResearchProfiles(io.result.profileIds || []), exportQdpx: true, exportCsv: true }
          );
          showProgressNote("📁 Local Export (Read-Only Group)", [expRes?.qdpxPath || expRes?.csvPath ? `Saved: ${[expRes.qdpxPath, expRes.csvPath].filter(Boolean).join(" · ")}` : "Export cancelled."]);
        }
        return;
      }

      if (io.result.action === "obsidian-excalidraw") {
        const uri = buildObsidianVisualBookUri(att, { mode: "ai" });
        if (uri) launchExternalUri(uri);
        return;
      }

      if (typeof io.result.attachSvg === "boolean") setPref("visualBoard.svgDefault", io.result.attachSvg);
      if (typeof io.result.attachPdf === "boolean") setPref("visualBoard.pdfDefault", io.result.attachPdf);
      if (typeof io.result.attachHtmlBrief === "boolean") setPref("advisorBrief.default", io.result.attachHtmlBrief);
      if (typeof io.result.attachDefenseQA === "boolean") setPref("defenseQA.default", io.result.attachDefenseQA);
      if (typeof io.result.exportRefiQda === "boolean") setPref("refiQda.default", io.result.exportRefiQda);
      if (io.result.layout) setPref("visualBoard.layout", io.result.layout);
      if (io.result.theme) setPref("visualBoard.theme", io.result.theme);
      if (typeof io.result.includeVisualTaxonomyKey === "boolean") {
        setPref("visualBoard.includeTaxonomyKey", io.result.includeVisualTaxonomyKey);
      }
      if (typeof io.result.includeVisualObjectiveBrief === "boolean") {
        setPref("visualBoard.includeObjectiveBrief", io.result.includeVisualObjectiveBrief);
      }

      pwApply = new Zotero.ProgressWindow({ closeOnClick: false });
      pwApply.changeHeadline("Taxonomy Triage — Applying");
      const applyProg = new pwApply.ItemProgress(null, "Applying highlights, synthesizing & building visuals…");
      pwApply.show();

      const mode = io.result.action === "apply" ? "highlights+summary" : "summary";
      const res = await apply(att, plan, {
        mode,
        slots: io.result.slots,
        attachSvg: !!io.result.attachSvg,
        attachPdf: !!io.result.attachPdf,
        attachHtmlBrief: !!io.result.attachHtmlBrief,
        attachDefenseQA: !!io.result.attachDefenseQA,
        layout: io.result.layout,
        theme: io.result.theme,
        includeVisualTaxonomyKey: io.result.includeVisualTaxonomyKey,
        includeVisualObjectiveBrief: io.result.includeVisualObjectiveBrief,
        profileIds: Array.isArray(io.result.profileIds) ? io.result.profileIds : [],
        onRetry: ({ attempt, maxRetries, delayMs, status }) => {
          const sec = Math.max(1, Math.round((delayMs || 0) / 1000));
          applyProg.setText(`Synthesis rate limited (${status || "net"}) — retry ${attempt}/${maxRetries} in ${sec}s…`);
        },
        onStatus: (msg, pct) => {
          applyProg.setText(msg);
          if (pct != null) applyProg.setProgress(pct);
        },
      });
      try {
        pwApply.close();
      } catch (_) {}
      pwApply = null;

      const lines = [
        `Created ${res.createdAnnotations} highlight(s) (${res.skippedExisting} already present).`,
        `${res.noteUpdated ? "Updated" : "Created"} summary note 📊 AI Taxonomy Summary.`,
      ];
      if (res.pdfAttachmentKey) lines.push("Attached 📄 Shareable Visual Book (.pdf).");
      if (res.svgAttachmentKey) lines.push("Attached 🎨 Visual Taxonomy Board (.svg).");
      if (res.htmlBriefAttachmentKey) lines.push("Attached 🌐 Standalone Advisor Brief (.html).");
      if (res.qaMdAttachmentKey || res.qaTsvAttachmentKey || res.qaApkgAttachmentKey) lines.push("Attached 🎓 Defense / Exam Prep Q&A Deck (FSRS .md, Anki .apkg & .tsv).");
      if (res.localExports && res.localExports.length) lines.push(`📁 Saved ${res.localExports.length} output(s) locally (group file editing is disabled).`);
      if (res.coderId) lines.push(`👥 Coder pass stamped: #coder-${res.coderId}`);
      if (io.result.exportRefiQda) {
        try {
          const parentItem = att.parentItem || att;
          const docTitle = parentItem.getField?.("title") || att.getField?.("title") || "Document";
          const activeProfs = getActiveResearchProfiles(io.result.profileIds || []);
          const expRes = await exportRefiQdaViaPicker(
            win,
            {
              title: docTitle,
              citekey: res.citekey || "",
              year: res.year || "",
              plan: res.plan || plan,
              synthesis: res.synthesis || null,
              taxonomy,
            },
            {
              scopeName: docTitle,
              taxonomy,
              activeProfiles: activeProfs,
              exportQdpx: true,
              exportCsv: true,
            }
          );
          if (expRes.qdpxPath) lines.push(`Exported 🔬 REFI-QDA Project (.qdpx): ${expRes.qdpxPath}`);
          if (expRes.csvPath) lines.push(`Exported 📊 Coded Excerpts (.csv): ${expRes.csvPath}`);
        } catch (qdaErr) {
          logError(qdaErr);
        }
      }
      if (res.synthesisError) {
        lines.push(`Synthesis note: ${res.synthesisError}`);
      } else {
        const emptyObjs = (res.objectiveDiagnostics || []).filter((d) => d.kept === 0);
        if (emptyObjs.length) {
          lines.push(`0 grounded connections for: ${emptyObjs.map((d) => d.projectTitle).join(", ")} (try priming with a Framework Brief).`);
        }
      }
      const ms = recordTriagedAndCheckMilestone(1);
      if (ms && ms.aphorism) {
        lines.push(`✦ ${ms.aphorism}`);
      }
      playStudioFocusChime({ win });
      showProgressNote("Taxonomy Triage Complete", lines);
    } catch (e) {
      try {
        pw.close();
      } catch (_) {
        /* ignore */
      }
      if (pwApply) {
        try {
          pwApply.close();
        } catch (_) {}
      }
      logError(e);
      Services.prompt.alert(win, "Taxonomy Triage Error", e.message || String(e));
    }
  }

  async function runInteractiveClear(att) {
    const win = Zotero.getMainWindow();
    const tag = String(getPref("tag", "#ai-first-pass") || "#ai-first-pass").trim();
    const cctx = resolveClearContext(att.libraryID);
    if (!cctx.caps.canWriteAnnotations) {
      showProgressNote("Read-Only Zotero Group", ["Clear Triage is disabled: this library does not allow edits."]);
      return;
    }
    const tagged = (att.getAnnotations() || []).filter((a) => a.hasTag(tag));
    const mine = tagged.filter((a) => mayClearItem(a, cctx));
    const teammates = tagged.length - mine.length;
    if (!mine.length) {
      showProgressNote("Taxonomy Triage", [
        `No ${tag} highlights from your pass found on this PDF.`,
        ...(teammates ? [`${teammates} teammate highlight(s) preserved.`] : []),
      ]);
      return;
    }
    const isGroup = cctx.clearScope === "coder_only";
    const confirmed = Services.prompt.confirm(
      win,
      isGroup ? `Clear MY pass (${cctx.coderTag}) only` : "Clear [AI] First-Pass Highlights",
      isGroup
        ? `Delete ${mine.length} of your ${tag} annotation(s) (${cctx.coderTag}) on this PDF?\n\n${teammates} teammate annotation(s) and all manual highlights stay untouched.`
        : `Delete ${mine.length} annotation(s) tagged ${tag} on this PDF? Manual highlights will remain untouched.`
    );
    if (!confirmed) return;
    const res = await clearAIHighlights(att);
    showProgressNote(isGroup ? `Cleared MY pass (${cctx.coderTag})` : "Cleared [AI] Highlights", [
      `Deleted ${res.deleted} ${tag} highlight(s); ${res.kept} other annotation(s) kept.`,
      ...(res.teammatePreserved ? [`👥 ${res.teammatePreserved} teammate highlight(s) preserved.`] : []),
    ]);
  }

  // ── Menus & Settings Registration ─────────────────────────────────────────

  function addMainMenus(win) {
    if (isDead(win) || !win.document) return;
    const doc = win.document;
    try {
      win.MozXULElement?.insertFTLIfNeeded?.("taxonomy-triage.ftl");
    } catch (_) {}
    ensureSuiteColumnStyle(doc);

    // Tools menu
    const toolsPopup = doc.getElementById("menu_ToolsPopup");
    if (toolsPopup && !doc.getElementById(TOOLS_CC_ID)) {
      const miCC = doc.createXULElement("menuitem");
      miCC.id = TOOLS_CC_ID;
      miCC.className = MENU_CLASS;
      miCC.setAttribute("label", "🎛️ Aporia Atelier Command Center…");
      miCC.addEventListener("command", () => {
        openCommandCenterWindow({ parentWin: win, tab: "objectives" });
      });
      toolsPopup.appendChild(miCC);
    }
    if (toolsPopup && !doc.getElementById(TOOLS_ITEM_ID)) {
      const mi = doc.createXULElement("menuitem");
      mi.id = TOOLS_ITEM_ID;
      mi.className = MENU_CLASS;
      mi.setAttribute("label", "Taxonomy Triage Settings…");
      mi.addEventListener("command", () => {
        if (prefPaneID && Zotero.Utilities?.Internal?.openPreferences) {
          Zotero.Utilities.Internal.openPreferences(prefPaneID);
        }
      });
      toolsPopup.appendChild(mi);
    }
    if (toolsPopup && !doc.getElementById(TOOLS_PRESETS_ID)) {
      const miPres = doc.createXULElement("menuitem");
      miPres.id = TOOLS_PRESETS_ID;
      miPres.className = MENU_CLASS;
      miPres.setAttribute("label", "📚 Taxonomy Triage: Browse Discipline Presets…");
      miPres.addEventListener("command", () => {
        browseDisciplinePresetsDialog(win);
      });
      toolsPopup.appendChild(miPres);
    }
    if (toolsPopup && !doc.getElementById(TOOLS_PLAYGROUND_ID)) {
      const miPlay = doc.createXULElement("menuitem");
      miPlay.id = TOOLS_PLAYGROUND_ID;
      miPlay.className = MENU_CLASS;
      miPlay.setAttribute("label", "🧪 Taxonomy Triage: Try 60-Second Live Playground");
      miPlay.addEventListener("command", () => {
        launchLivePlayground(win).catch(logError);
      });
      toolsPopup.appendChild(miPlay);
    }

    // Unified Aporia Atelier ▸ cascading submenu + Menu Consolidation Bus (v1.32.0)
    if (Zotero.ResearcherSuiteRegistry) {
      Zotero.ResearcherSuiteRegistry.isMenuConsolidated = menuConsolidatedFn;
    }

    const openQuickCommandPalette = (hostWin) => {
      const targetWin = hostWin || win;
      const d = targetWin && targetWin.document;
      if (!d || !d.documentElement) return;
      const existing = d.getElementById("tpt-aporia-quick-palette");
      if (existing) {
        existing.remove();
        return;
      }
      const NS = "http://www.w3.org/1999/xhtml";
      const getPipelineGuideBridge = () =>
        (targetWin && targetWin.AporiaPipelineGuideZotero) ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
        (Zotero && Zotero.AporiaPipelineGuideZotero) ||
        null;

      const pgzPalette = getPipelineGuideBridge();
      let isPaletteLight =
        pgzPalette && typeof pgzPalette.detectTheme === "function"
          ? pgzPalette.detectTheme(d) === "light"
          : Boolean(targetWin?.matchMedia?.("(prefers-color-scheme: light)")?.matches);

      const overlay = d.createElementNS(NS, "div");
      overlay.id = "tpt-aporia-quick-palette";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("data-theme", isPaletteLight ? "light" : "dark");
      const card = d.createElementNS(NS, "div");
      const head = d.createElementNS(NS, "div");
      const bento = d.createElementNS(NS, "img");
      bento.src = rootURI + "content/icons/logo-bento.svg";
      bento.width = 48;
      bento.height = 29;
      bento.alt = "";
      head.appendChild(bento);
      const ttl = d.createElementNS(NS, "div");
      ttl.textContent = "Aporia Atelier Quick Command Palette";
      ttl.setAttribute("style", "font-weight:700;font-size:14px;flex:1;");
      head.appendChild(ttl);
      const seal = d.createElementNS(NS, "img");
      seal.src = rootURI + "content/icons/aporia-atelier.svg";
      seal.width = 22;
      seal.height = 22;
      seal.alt = "";
      head.appendChild(seal);
      card.appendChild(head);

      const input = d.createElementNS(NS, "input");
      input.type = "text";
      input.placeholder = "Type a suite command, plugin name, or annotation keyword… (Esc to close)";
      card.appendChild(input);

      const list = d.createElementNS(NS, "div");
      card.appendChild(list);

      const applyPaletteTheme = (light) => {
        overlay.setAttribute("data-theme", light ? "light" : "dark");
        overlay.setAttribute(
          "style",
          `position:fixed;inset:0;z-index:2147483000;background:${light ? "rgba(15,23,42,0.34)" : "rgba(5,7,14,0.62)"};display:flex;align-items:flex-start;justify-content:center;padding-top:9vh;font-family:system-ui,-apple-system,sans-serif;`
        );
        card.setAttribute(
          "style",
          `width:min(680px,92vw);max-height:74vh;display:flex;flex-direction:column;border-radius:12px;border:1px solid ${light ? "rgba(109,40,217,0.36)" : "rgba(124,58,237,0.48)"};background:${light ? "#ffffff" : "#0f172a"};color:${light ? "#0f172a" : "#f8fafc"};box-shadow:${light ? "0 20px 48px rgba(15,23,42,0.22)" : "0 24px 60px rgba(0,0,0,0.55)"};overflow:hidden;`
        );
        head.setAttribute(
          "style",
          `display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid ${light ? "#cbd5e1" : "rgba(148,163,184,0.2)"};background:${light ? "#f8fafc" : "#0b101b"};`
        );
        input.setAttribute(
          "style",
          `padding:11px 14px;border:none;border-bottom:1px solid ${light ? "#cbd5e1" : "rgba(148,163,184,0.2)"};background:${light ? "#ffffff" : "#111827"};color:${light ? "#0f172a" : "#f8fafc"};font-size:13.5px;outline:none;`
        );
        list.setAttribute(
          "style",
          `overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:4px;scrollbar-width:thin;scrollbar-color:${light ? "rgba(109,40,217,0.42) #f1f5f9" : "rgba(167,139,250,0.52) rgba(11,17,30,0.78)"};`
        );
      };
      applyPaletteTheme(isPaletteLight);

      const collectActions = () => {
        const pgz = getPipelineGuideBridge();
        const items = [
          { group: "Command Center", label: "Open Aporia Atelier Command Center (Cockpit)", run: () => openCommandCenterWindow({ parentWin: targetWin, tab: "cockpit" }) },
          { group: "Command Center", label: "Open Active Study Chronicle (L0 → L5 Ledger)", run: () => openCommandCenterWindow({ parentWin: targetWin, tab: "chronicle" }) },
          { group: "Command Center", label: "Open NotebookLM Studio & FSRS Anki .apkg", run: () => openCommandCenterWindow({ parentWin: targetWin, tab: "notebooklm" }) },
          { group: "Command Center", label: "Open Colleague Share Kit (.zip Staging)", run: () => openCommandCenterWindow({ parentWin: targetWin, tab: "share" }) },
          { group: "Command Center", label: "Toggle Consolidated Aporia Menu Mode (" + (getPref("consolidateMenus", false) === true ? "ON" : "OFF") + ")", run: () => { setPref("consolidateMenus", getPref("consolidateMenus", false) !== true); } },
          { group: "Suite Guide", label: "Open Research Pipeline Architecture Guide (L0 → L5)", run: () => pgz?.openPipelineGuideDialog?.(d, "l2", "overview") },
          { group: "Suite Doctor", label: "Open Organon Suite Doctor & Privacy Cart (F4)", run: () => pgz?.openSuiteDoctorDialog?.(d, { stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Taxonomy Triage (Zotero)" }) },
        ];
        const reg = Zotero.ResearcherSuiteRegistry;
        const listFn = reg && (reg.listPlugins || reg.list);
        const entries = typeof listFn === "function" ? listFn.call(reg) : [];
        for (const ent of entries) {
          if (!ent) continue;
          const pName = ent.name || ent.id || "Suite";
          if (typeof ent.getActions === "function") {
            for (const act of ent.getActions() || []) {
              if (act && act.label && typeof act.run === "function") {
                items.push({ group: pName, label: act.label, run: () => act.run(targetWin) });
              }
            }
          } else if (typeof ent.openWindow === "function") {
            items.push({ group: pName, label: "Open Workspace…", run: () => ent.openWindow() });
          }
        }
        const obsSpecs = [
          { group: "Obsidian · L0", label: "Open Zotero Desk (Library & Loupe) in Obsidian ↗", target: "zotero-desk", guideId: "zotero-desk", stageId: "l0" },
          { group: "Obsidian · L0", label: "Open Living Frontier & Citation Chaser in Obsidian ↗", target: "living-frontier", guideId: "library-sentinel", stageId: "l0" },
          { group: "Obsidian · L1.5", label: "Open Qualitative Studio (Obsidian Vault CAQDAS) ↗", target: "qualitative-studio", guideId: "qualitative-studio", stageId: "l15" },
          { group: "Obsidian · L1.5", label: "Open Empirical × Literature Triangulation in Obsidian ↗", target: "qualitative-studio", tab: "triangulation", guideId: "qualitative-studio", stageId: "l15" },
          { group: "Obsidian · L3", label: "Open Synthesis Matrix (.base Table) in Obsidian ↗", target: "synthesis-matrix", guideId: "taxonomy-constellation", stageId: "l3" },
          { group: "Obsidian · L3.5", label: "Open Evidence Loom (Obsidian Vault Outliner) ↗", target: "evidence-loom", guideId: "evidence-loom", stageId: "l35" },
          { group: "Obsidian · L5", label: "Open Vault Fleet Sync (Multi-Vault Matrix) in Obsidian ↗", target: "vault-fleet-sync", guideId: "vault-fleet-sync", stageId: "l5-fleet" },
          { group: "Obsidian · YAML", label: "Configure YAML Property Map (Frontmatter Schema) in Obsidian ↗", target: "yaml-schema", stageId: "l3" },
        ];
        for (const os of obsSpecs) {
          items.push({
            group: os.group,
            label: os.label,
            run: () => {
              if (pgz && typeof pgz.launchObsidianSuiteTargetFromZotero === "function") {
                pgz.launchObsidianSuiteTargetFromZotero(Zotero, targetWin, d, os.target, {
                  guideId: os.guideId,
                  stageId: os.stageId,
                  params: os.tab ? { tab: os.tab } : undefined,
                });
              }
            },
          });
        }
        return items;
      };
      const allActions = collectActions();

      let unsubPaletteTheme = null;
      const onPaletteDocKeydown = (ev) => {
        if (ev && ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          closePalette();
        }
      };
      const closePalette = () => {
        try { d.removeEventListener("keydown", onPaletteDocKeydown, true); } catch (_) {}
        if (typeof unsubPaletteTheme === "function") {
          try { unsubPaletteTheme(); } catch (_) {}
          unsubPaletteTheme = null;
        }
        try { overlay.remove(); } catch (_) {}
      };
      d.addEventListener("keydown", onPaletteDocKeydown, true);
      if (pgzPalette && typeof pgzPalette.bindZoteroThemeWatcher === "function") {
        unsubPaletteTheme = pgzPalette.bindZoteroThemeWatcher(
          d,
          (nextTheme) => {
            const nextLight = nextTheme === "light";
            if (nextLight !== isPaletteLight) {
              isPaletteLight = nextLight;
              applyPaletteTheme(isPaletteLight);
              renderMatches(input.value);
            }
          },
          overlay
        );
      }
      const renderMatches = (queryStr) => {
        while (list.firstChild) list.removeChild(list.firstChild);
        const q = String(queryStr || "").trim().toLowerCase();
        const hits = allActions.filter((a) => !q || (a.group + " " + a.label).toLowerCase().indexOf(q) !== -1).slice(0, 120);
        if (!hits.length) {
          const empty = d.createElementNS(NS, "div");
          empty.textContent = "No matching Aporia Atelier actions.";
          empty.setAttribute("style", `padding:14px;color:${isPaletteLight ? "#475569" : "#94a3b8"};font-size:12.5px;`);
          list.appendChild(empty);
          return;
        }
        for (const hItem of hits) {
          const btn = d.createElementNS(NS, "button");
          btn.type = "button";
          btn.setAttribute(
            "style",
            `display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-radius:8px;border:1px solid ${isPaletteLight ? "#cbd5e1" : "rgba(148,163,184,0.16)"};background:${isPaletteLight ? "#f8fafc" : "#1e293b"};color:${isPaletteLight ? "#0f172a" : "#f8fafc"};cursor:pointer;text-align:left;font-size:12.5px;`
          );
          const left = d.createElementNS(NS, "span");
          left.textContent = hItem.label;
          const badge = d.createElementNS(NS, "span");
          badge.textContent = hItem.group;
          badge.setAttribute(
            "style",
            `font-size:10.5px;padding:2px 7px;border-radius:999px;background:${isPaletteLight ? "rgba(109,40,217,0.12)" : "rgba(56,189,248,0.18)"};color:${isPaletteLight ? "#6d28d9" : "#7dd3fc"};font-weight:600;white-space:nowrap;`
          );
          btn.appendChild(left);
          btn.appendChild(badge);
          btn.addEventListener("click", () => {
            closePalette();
            try { hItem.run(); } catch (e) { logError(e); }
          });
          list.appendChild(btn);
        }
      };

      input.addEventListener("input", () => renderMatches(input.value));
      input.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
          ev.preventDefault();
          closePalette();
        } else if (ev.key === "Enter") {
          const first = list.querySelector("button");
          if (first) first.click();
        }
      });
      overlay.addEventListener("click", (ev) => {
        if (ev.target === overlay) closePalette();
      });
      overlay.appendChild(card);
      d.documentElement.appendChild(overlay);
      renderMatches("");
      if (targetWin && typeof targetWin.setTimeout === "function") {
        targetWin.setTimeout(() => { try { input.focus(); } catch (_) {} }, 10);
      } else if (Zotero && Zotero.Promise && typeof Zotero.Promise.delay === "function") {
        Zotero.Promise.delay(10).then(() => { try { input.focus(); } catch (_) {} });
      } else {
        try { input.focus(); } catch (_) {}
      }
    };

    const buildAporiaCascadingSubmenu = (hostPopup, menuId) => {
      if (!hostPopup || doc.getElementById(menuId)) return;
      const menu = doc.createXULElement("menu");
      menu.id = menuId;
      menu.className = MENU_CLASS;
      menu.setAttribute("label", "Aporia Atelier Suite");
      const subPopup = doc.createXULElement("menupopup");
      menu.appendChild(subPopup);
      const pinHandler = (ev) => {
        if (ev.target === hostPopup && menu.parentNode === hostPopup && hostPopup.lastElementChild !== menu) {
          hostPopup.appendChild(menu);
        }
      };
      hostPopup.addEventListener("popupshowing", pinHandler);
      itemMenuListeners.push({ doc, popup: hostPopup, handler: pinHandler });
      subPopup.addEventListener("popupshowing", (ev) => {
        if (ev.target !== subPopup) return;
        while (subPopup.firstChild) subPopup.removeChild(subPopup.firstChild);
        const addAction = (lbl, fn) => {
          const item = doc.createXULElement("menuitem");
          item.setAttribute("label", lbl);
          item.addEventListener("command", () => {
            try { fn(win); } catch (e) { logError(e); }
          });
          subPopup.appendChild(item);
        };
        addAction("⌘ Quick Command Palette (Ctrl+Shift+K)…", (w) => openQuickCommandPalette(w));
        addAction("🎛️ Aporia Atelier Command Center…", (w) => openCommandCenterWindow({ parentWin: w, tab: "cockpit" }));
        addAction("📜 Active Study Chronicle (L0 → L5 Ledger)…", (w) => openCommandCenterWindow({ parentWin: w, tab: "chronicle" }));
        const pgzMenu =
          (win && win.AporiaPipelineGuideZotero) ||
          (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
          (Zotero && Zotero.AporiaPipelineGuideZotero) ||
          null;
        if (pgzMenu) {
          addAction("🗺️ Pipeline Architecture Guide (L0 → L5)…", (w) => pgzMenu.openPipelineGuideDialog?.(w?.document || doc, "l2", "overview"));
          addAction("🩺 Organon Suite Doctor (F4)…", (w) =>
            pgzMenu.openSuiteDoctorDialog?.(w?.document || doc, {
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Taxonomy Triage (Zotero)",
            })
          );
        }
        const reg = Zotero.ResearcherSuiteRegistry;
        const listFn = reg && (reg.listPlugins || reg.list);
        const entries = typeof listFn === "function" ? listFn.call(reg) : [];
        for (const ent of entries) {
          if (!ent) continue;
          const validActs = [];
          if (typeof ent.getActions === "function") {
            const acts = ent.getActions() || [];
            for (const act of acts) {
              if (act && act.label && typeof act.run === "function") {
                validActs.push({ label: `${ent.name || ent.id}: ${act.label}`, run: act.run });
              }
            }
          } else if (typeof ent.openWindow === "function") {
            validActs.push({ label: `${ent.name || ent.id}: Open Workspace…`, run: () => ent.openWindow() });
          }
          if (!validActs.length) continue;
          const sep = doc.createXULElement("menuseparator");
          subPopup.appendChild(sep);
          for (const va of validActs) {
            addAction(va.label, va.run);
          }
        }
        if (pgzMenu && typeof pgzMenu.launchObsidianSuiteTargetFromZotero === "function") {
          const sepObs = doc.createXULElement("menuseparator");
          subPopup.appendChild(sepObs);
          const obsMenu = doc.createXULElement("menu");
          obsMenu.setAttribute("label", "🟣 Open in Obsidian (L0 → L5)");
          const obsPop = doc.createXULElement("menupopup");
          const addObs = (lbl, target, guideId, stageId, extraParams) => {
            const mi = doc.createXULElement("menuitem");
            mi.setAttribute("label", lbl);
            mi.addEventListener("command", () => {
              try {
                pgzMenu.launchObsidianSuiteTargetFromZotero(Zotero, win, doc, target, {
                  guideId,
                  stageId,
                  params: extraParams,
                });
              } catch (e) {
                logError(e);
              }
            });
            obsPop.appendChild(mi);
          };
          addObs("📚 Zotero Desk (L0 · Library & Loupe) ↗", "zotero-desk", "zotero-desk", "l0");
          addObs("🏷️ Qualitative Studio (L1.5 · Obsidian Vault) ↗", "qualitative-studio", "qualitative-studio", "l15");
          addObs("⚖️ Qualitative Studio — Triangulation Matrix (Obsidian) ↗", "qualitative-studio", "qualitative-studio", "l15", { tab: "triangulation" });
          addObs("📊 Synthesis Matrix (L3 · .base Table) ↗", "synthesis-matrix", "taxonomy-constellation", "l3");
          addObs("✍️ Evidence Loom (L3.5 · Obsidian Vault) ↗", "evidence-loom", "evidence-loom", "l35");
          addObs("🔄 Vault Fleet Sync (L5 · Multi-Vault Matrix) ↗", "vault-fleet-sync", "vault-fleet-sync", "l5-fleet");
          obsPop.appendChild(doc.createXULElement("menuseparator"));
          addObs("🗂️ YAML Property Map (Frontmatter Schema) ↗", "yaml-schema", null, "l3");
          obsMenu.appendChild(obsPop);
          subPopup.appendChild(obsMenu);
        }
      });
      hostPopup.appendChild(menu);
    };
    buildAporiaCascadingSubmenu(toolsPopup, "tpt-aporia-tools-submenu");
    buildAporiaCascadingSubmenu(doc.getElementById("zotero-itemmenu"), "tpt-aporia-item-submenu");
    buildAporiaCascadingSubmenu(doc.getElementById("zotero-collectionmenu"), "tpt-aporia-col-submenu");

    if (!win._tptEpochKeyBound) {
      const onEpochKey = (ev) => {
        if (!alive) return;
        if (ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && String(ev.key || "").toUpperCase() === "E") {
          unlockAtelierThemes({ win, silent: false });
        } else if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && !ev.altKey && String(ev.key || "").toUpperCase() === "K") {
          if (getPref("enableQuickPalette") !== false) {
            ev.preventDefault();
            openQuickCommandPalette(win);
          }
        }
      };
      win._tptEpochKeyBound = true;
      win.addEventListener("keydown", onEpochKey, true);
      winKeyListeners.push({ win, handler: onEpochKey });
    }

    // Pillar 3: "📌 Lab Standard vX.Y available [Sync]" banner when browsing a group
    if (!win._tptBannerBound) {
      win._tptBannerBound = true;
      attachGroupStandardBanner(win);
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
          let miRadar = doc.getElementById("tpt-item-inspect-radar");
          let miTierMenu = doc.getElementById("tpt-item-tier-menu");
          let miOffline = doc.getElementById(OFFLINE_VB_ID);
          let miObsOpen = doc.getElementById(OBSIDIAN_OPEN_ID);
          let miObsGen = doc.getElementById(OBSIDIAN_GEN_ID);
          let miClear = doc.getElementById(CLEAR_ID);
          let miClearAll = doc.getElementById(CLEAR_ALL_ID);
          let miNoteAnalyze = doc.getElementById(NOTE_ANALYZE_ID);
          let miNoteClear = doc.getElementById(NOTE_CLEAR_ID);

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
            miAnalyze.setAttribute("label", "🧠 Taxonomy Triage: Analyze PDF…");
            miAnalyze.addEventListener("command", async () => {
              const targets = await resolveTargetPDFs();
              if (targets.length > 1) {
                openBatchDialog({
                  title: `🧠 Batch Analyze ${targets.length} Selected PDFs`,
                  targets,
                  modeHint: "highlights+summary",
                });
              } else if (targets.length === 1) {
                openBatchDialog({
                  title: `🧠 Triage PDF: ${targets[0].title || "Selected PDF"}`,
                  subtitle: targets[0].subtitle || "Inspect taxonomy categories, Research Objectives, visual layout, and model before running.",
                  targets,
                  modeHint: "highlights+summary",
                });
              }
            });
            itemMenu.appendChild(miAnalyze);
          }
          if (!miRadar) {
            miRadar = doc.createXULElement("menuitem");
            miRadar.id = "tpt-item-inspect-radar";
            miRadar.className = MENU_CLASS;
            miRadar.setAttribute("label", "📡 Inspect in Research Radar");
            miRadar.addEventListener("command", () => {
              const sel = getSelectedItemsFallback();
              const it = sel[0];
              if (it) focusItemInRadarPane(it, win);
            });
            itemMenu.appendChild(miRadar);
          }
          if (!miTierMenu) {
            miTierMenu = doc.createXULElement("menu");
            miTierMenu.id = "tpt-item-tier-menu";
            miTierMenu.className = MENU_CLASS;
            miTierMenu.setAttribute("label", "🏷️ Designate Reading Tier");
            const tierPopup = doc.createXULElement("menupopup");
            tierPopup.addEventListener("popupshowing", (ev) => {
              if (ev.target !== tierPopup) return;
              while (tierPopup.firstChild) tierPopup.removeChild(tierPopup.firstChild);
              const selItems = getSelectedItemsFallback().filter((it) => it && !it.isNote?.());
              const firstTarget =
                selItems[0] && selItems[0].isAttachment?.() && selItems[0].parentID
                  ? Zotero.Items.get(selItems[0].parentID)
                  : selItems[0];
              const itemTags = (firstTarget && typeof firstTarget.getTags === "function" ? firstTarget.getTags() || [] : []).map((t) =>
                String((t && t.tag) || "").toLowerCase()
              );
              const curTier =
                selItems.length === 1
                  ? itemTags.some((t) => /triage-tier-1|tier1-full-read|triage-(?:tier-)?full-read/i.test(t))
                    ? "#triage-tier-1"
                    : itemTags.some((t) => /triage-tier-2|tier2-targeted-skim|tier2-selective|triage-(?:tier-)?skim/i.test(t))
                    ? "#triage-tier-2"
                    : itemTags.some((t) => /triage-tier-3|tier3-parked|tier3-reference|triage-(?:tier-)?parked/i.test(t))
                    ? "#triage-tier-3"
                    : ""
                  : "";
              const caps = inspectZoteroLibraryCapabilities(getSelectedLibraryID());
              const tierChoices = [
                { tag: "#triage-tier-1", label: "🔴 Full Read (#triage-tier-1)" },
                { tag: "#triage-tier-2", label: "🟡 Targeted Skim (#triage-tier-2)" },
                { tag: "#triage-tier-3", label: "🟢 Parked (#triage-tier-3)" },
                { tag: "", label: "✕ Clear Reading Tier" },
              ];
              for (const ch of tierChoices) {
                const tmi = doc.createXULElement("menuitem");
                const isCur = Boolean(ch.tag && curTier === ch.tag);
                tmi.setAttribute("label", isCur ? `✓ ${ch.label}` : ch.label);
                if (!caps.canWriteNotes) {
                  tmi.setAttribute("disabled", "true");
                  if (caps.readOnlyTooltip) tmi.setAttribute("tooltiptext", caps.readOnlyTooltip);
                }
                tmi.addEventListener("command", () => {
                  (async () => {
                    for (const it of selItems) {
                      await setItemReadingTier(it, ch.tag, win);
                    }
                  })().catch(logError);
                });
                tierPopup.appendChild(tmi);
              }
            });
            miTierMenu.appendChild(tierPopup);
            itemMenu.appendChild(miTierMenu);
          }
          if (!miOffline) {
            miOffline = doc.createXULElement("menuitem");
            miOffline.id = OFFLINE_VB_ID;
            miOffline.className = MENU_CLASS;
            miOffline.setAttribute("label", "🎨 Build Offline Visual Book ($0.00 — From Annotations)…");
            miOffline.addEventListener("command", async () => {
              const targets = await resolveTargetPDFs();
              if (targets.length > 1) {
                openBatchDialog({
                  title: `🎨 Batch Offline Visual Boards (${targets.length} PDFs)`,
                  targets,
                  modeHint: "offline-visuals",
                  skipTriagedDefault: false,
                });
              } else if (targets.length === 1) {
                runInteractiveOfflineVisualBoard(targets[0].att).catch(logError);
              }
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
              const targets = await resolveTargetPDFs();
              if (targets.length > 1) {
                runInteractiveBatchClear(targets).catch(logError);
              } else if (targets.length === 1) {
                runInteractiveClear(targets[0].att).catch(logError);
              }
            });
            itemMenu.appendChild(miClear);
          }
          if (!miClearAll) {
            miClearAll = doc.createXULElement("menuitem");
            miClearAll.id = CLEAR_ALL_ID;
            miClearAll.className = MENU_CLASS;
            miClearAll.setAttribute("label", "🗑️ Undo / Clear All Triage Assets on This PDF…");
            miClearAll.addEventListener("command", async () => {
              const targets = await resolveTargetPDFs();
              if (targets.length) {
                runInteractiveClearAllTriage(targets).catch(logError);
              }
            });
            itemMenu.appendChild(miClearAll);
          }
          if (!miNoteAnalyze) {
            miNoteAnalyze = doc.createXULElement("menuitem");
            miNoteAnalyze.id = NOTE_ANALYZE_ID;
            miNoteAnalyze.className = MENU_CLASS;
            miNoteAnalyze.setAttribute("label", "✨ Taxonomy Triage: AI Semantic-Highlight Note…");
            miNoteAnalyze.addEventListener("command", async () => {
              const noteTargets = await resolveTargetNotes();
              if (!noteTargets.length) return;
              openBatchDialog({
                title:
                  noteTargets.length > 1
                    ? `✨ AI Semantic-Highlight ${noteTargets.length} Selected Notes`
                    : `✨ AI Semantic-Highlight Note: ${noteTargets[0].title}`,
                subtitle: "Verbatim semantic highlighting directly inside Zotero notes (protected citations, links, code, and manual highlights stay untouched).",
                targets: noteTargets,
                modeHint: "highlights+summary",
                skipTriagedDefault: false,
              });
            });
            itemMenu.appendChild(miNoteAnalyze);
          }
          if (!miNoteClear) {
            miNoteClear = doc.createXULElement("menuitem");
            miNoteClear.id = NOTE_CLEAR_ID;
            miNoteClear.className = MENU_CLASS;
            miNoteClear.setAttribute("label", "🧹 Clear [AI] Inline Highlights on Selected Note(s)");
            miNoteClear.addEventListener("command", async () => {
              const noteTargets = await resolveTargetNotes();
              let stripped = 0;
              for (const nt of noteTargets) {
                const r = await clearAINoteHighlights(nt.note);
                stripped += r.strippedCount || 0;
              }
              showProgressNote("Clear [AI] Note Highlights", [
                stripped > 0
                  ? `Removed ${stripped} [AI] span(s) across ${noteTargets.length} note(s). Manual highlights kept.`
                  : "No [AI] inline highlights found in selected note(s).",
              ]);
            });
            itemMenu.appendChild(miNoteClear);
          }

          const pdfAtts = findAllPdfAttachmentsSync();
          const pdfCount = pdfAtts.length;
          const hasPdf = pdfCount > 0;
          const isBatch = pdfCount > 1;
          const noteItems = findAllNoteTargetsSync();
          const noteCount = noteItems.length;
          const hasNotes = noteCount > 0;
          const hasCodedNote = noteItems.some(
            (n) => String(n.getNote?.() || "").includes('data-tnt-ai="1"') || n.hasTag?.(NOTE_AI_TAG)
          );
          const sel = getSelectedItemsFallback();
          const sel0 = sel[0] || null;
          const parentItem = sel0 && sel0.isAttachment?.() && sel0.parentID ? Zotero.Items.get(sel0.parentID) : sel0;
          const hasExistingObs = !isBatch && !!findObsidianVisualBookLinkSync(parentItem);
          const hasVault = !!getObsidianVaultName();

          miAnalyze.setAttribute(
            "label",
            isBatch
              ? `🧠 Taxonomy Triage: Batch Analyze ${pdfCount} PDFs…`
              : "🧠 Taxonomy Triage: Analyze PDF…"
          );
          miOffline.setAttribute(
            "label",
            isBatch
              ? `🎨 Batch Build Offline Visual Books ($0.00 — ${pdfCount} PDFs)…`
              : "🎨 Build Offline Visual Book ($0.00 — From Annotations)…"
          );
          miClear.setAttribute(
            "label",
            isBatch
              ? `🧹 Batch Clear [AI] Highlights Only (${pdfCount} PDFs)`
              : "🧹 Clear [AI] First-Pass Highlights Only on This PDF"
          );
          miClearAll.setAttribute(
            "label",
            isBatch
              ? `🗑️ Batch Undo / Clear All Triage Assets (${pdfCount} PDFs)…`
              : "🗑️ Undo / Clear All Triage Assets on This PDF…"
          );
          miNoteAnalyze.setAttribute(
            "label",
            noteCount > 1
              ? `✨ Taxonomy Triage: AI Semantic-Highlight ${noteCount} Notes…`
              : "✨ Taxonomy Triage: AI Semantic-Highlight Note…"
          );
          miNoteClear.setAttribute(
            "label",
            noteCount > 1
              ? `🧹 Clear [AI] Inline Highlights (${noteCount} Notes)`
              : "🧹 Clear [AI] Inline Highlights on This Note"
          );

          // Pillar 3: group capability gating (Read-Only groups disable mutating actions)
          const libCaps = inspectZoteroLibraryCapabilities(getSelectedLibraryID());
          const roTip = libCaps.canWriteNotes ? "" : libCaps.readOnlyTooltip;
          for (const m of [miClear, miClearAll, miNoteAnalyze, miNoteClear]) {
            m.disabled = !libCaps.canWriteNotes;
            if (roTip) m.setAttribute("tooltiptext", roTip);
            else m.removeAttribute("tooltiptext");
          }
          miAnalyze.disabled = !libCaps.canWriteNotes && isBatch;
          if (roTip) miAnalyze.setAttribute("tooltiptext", `${roTip}: preview and local export only`);
          else miAnalyze.removeAttribute("tooltiptext");
          if (libCaps.isGroup && libCaps.canWriteNotes) {
            const ctag = CommandCenterCore.formatCoderTag(getCoderId());
            miClear.setAttribute("label", isBatch ? `🧹 Clear MY pass (${ctag}) Highlights (${pdfCount} PDFs)` : `🧹 Clear MY pass (${ctag}) Highlights Only on This PDF`);
            miClearAll.setAttribute("label", isBatch ? `🗑️ Clear MY pass (${ctag}) only (${pdfCount} PDFs)…` : `🗑️ Clear MY pass (${ctag}) only on This PDF…`);
          }

          const hasDeleted = sel.some((it) => Boolean(it && it.deleted));
          const hasRegularItems = !hasDeleted && sel.some((it) => it && !it.isNote?.());
          if (miTierMenu) {
            miTierMenu.setAttribute(
              "label",
              sel.length > 1 ? `🏷️ Designate Reading Tier (${sel.length})` : "🏷️ Designate Reading Tier"
            );
            miTierMenu.disabled = !libCaps.canWriteNotes;
            if (roTip) miTierMenu.setAttribute("tooltiptext", roTip);
            else miTierMenu.removeAttribute("tooltiptext");
            miTierMenu.hidden = !hasRegularItems;
          }
          if (miRadar) {
            miRadar.hidden = !hasRegularItems || sel.length > 1;
          }
          sep.hidden = hasDeleted || (!hasPdf && !hasExistingObs && !hasNotes && !hasRegularItems);
          miAnalyze.hidden = hasDeleted || !hasPdf;
          miOffline.hidden = hasDeleted || !hasPdf;
          miObsOpen.hidden = hasDeleted || !hasExistingObs;
          miObsGen.hidden = hasDeleted || !hasPdf || isBatch || !hasVault;
          miClear.hidden = hasDeleted || !hasPdf;
          miClearAll.hidden = hasDeleted || !hasPdf;
          miNoteAnalyze.hidden = hasDeleted || !hasNotes;
          miNoteClear.hidden = hasDeleted || !hasNotes || !hasCodedNote;
        } catch (e) {
          logError(e);
        }
      };
      itemMenu.addEventListener("popupshowing", handler);
      itemMenuListeners.push({ doc, popup: itemMenu, handler });
    }

    // Collection context menu
    const colMenu = doc.getElementById("zotero-collectionmenu");
    if (colMenu && !colMenu._tptBound) {
      colMenu._tptBound = true;
      const colHandler = () => {
        try {
          if (!alive) return;
          let cSep = doc.getElementById(COL_SEP_ID);
          let cAnalyze = doc.getElementById(COL_ANALYZE_ID);
          let cOffline = doc.getElementById(COL_OFFLINE_ID);
          let cCC = doc.getElementById(COL_CC_ID);
          let cNlm = doc.getElementById(COL_NLM_ID);
          let cClearAll = doc.getElementById(COL_CLEAR_ALL_ID);

          if (!cSep) {
            cSep = doc.createXULElement("menuseparator");
            cSep.id = COL_SEP_ID;
            cSep.className = MENU_CLASS;
            colMenu.appendChild(cSep);
          }
          if (!cCC) {
            cCC = doc.createXULElement("menuitem");
            cCC.id = COL_CC_ID;
            cCC.className = MENU_CLASS;
            cCC.setAttribute("label", "🎛️ Open Collection in Command Center…");
            cCC.addEventListener("command", () => {
              const col = getActiveSelectedCollection(win.ZoteroPane);
              if (!col) {
                openCommandCenterWindow({ parentWin: win, tab: "cockpit" });
                return;
              }
              openCommandCenterWindow({
                parentWin: win,
                tab: "objectives",
                contextCollection: { id: col.id, key: col.key, name: col.name, libraryID: col.libraryID },
              });
            });
            colMenu.appendChild(cCC);
          }
          if (!cNlm) {
            cNlm = doc.createXULElement("menuitem");
            cNlm.id = COL_NLM_ID;
            cNlm.className = MENU_CLASS;
            cNlm.setAttribute("label", "📓 Compile Collection NotebookLM Packet");
            cNlm.addEventListener("command", () => {
              const col = getActiveSelectedCollection(win.ZoteroPane);
              if (!col) return;
              compileCollectionNotebookLMPacket(col, win).catch(logError);
            });
            colMenu.appendChild(cNlm);
          }
          if (!cAnalyze) {
            cAnalyze = doc.createXULElement("menuitem");
            cAnalyze.id = COL_ANALYZE_ID;
            cAnalyze.className = MENU_CLASS;
            cAnalyze.setAttribute("label", "🧠 Taxonomy Triage: Batch Analyze Collection…");
            cAnalyze.addEventListener("command", async () => {
              const col = getActiveSelectedCollection(win.ZoteroPane);
              if (!col) return;
              const { collectionName, targets } = await getCollectionPDFs(col);
              if (!targets.length) {
                Services.prompt.alert(win, "Taxonomy Triage", `No PDF attachments were found in collection “${collectionName}”.`);
                return;
              }
              openBatchDialog({
                title: `🧠 Batch Analyze Collection: ${collectionName} (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
                targets,
                modeHint: "highlights+summary",
              });
            });
            colMenu.appendChild(cAnalyze);
          }
          if (!cOffline) {
            cOffline = doc.createXULElement("menuitem");
            cOffline.id = COL_OFFLINE_ID;
            cOffline.className = MENU_CLASS;
            cOffline.setAttribute("label", "🎨 Build Offline Visual Books ($0.00 — Collection)…");
            cOffline.addEventListener("command", async () => {
              const col = getActiveSelectedCollection(win.ZoteroPane);
              if (!col) return;
              const { collectionName, targets } = await getCollectionPDFs(col);
              if (!targets.length) {
                Services.prompt.alert(win, "Taxonomy Triage", `No PDF attachments were found in collection “${collectionName}”.`);
                return;
              }
              openBatchDialog({
                title: `🎨 Offline Visual Boards — ${collectionName} (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
                targets,
                modeHint: "offline-visuals",
                skipTriagedDefault: false,
              });
            });
            colMenu.appendChild(cOffline);
          }
          if (!cClearAll) {
            cClearAll = doc.createXULElement("menuitem");
            cClearAll.id = COL_CLEAR_ALL_ID;
            cClearAll.className = MENU_CLASS;
            cClearAll.setAttribute("label", "🗑️ Undo / Clear All Triage Assets in Collection…");
            cClearAll.addEventListener("command", async () => {
              const col = getActiveSelectedCollection(win.ZoteroPane);
              if (!col) return;
              const { collectionName, targets } = await getCollectionPDFs(col);
              if (!targets.length) {
                Services.prompt.alert(win, "Taxonomy Triage", `No PDF attachments were found in collection “${collectionName}”.`);
                return;
              }
              runInteractiveClearAllTriage(targets, {
                scopeLabel: `collection “${collectionName}” (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
              }).catch(logError);
            });
            colMenu.appendChild(cClearAll);
          }

          const selCol = getActiveSelectedCollection(win.ZoteroPane);
          const hasCol = !!selCol;
          let colHasItems = true;
          if (selCol && typeof selCol.getChildItems === "function") {
            try {
              colHasItems = (selCol.getChildItems(true) || []).length > 0;
            } catch (_) {
              colHasItems = true;
            }
          }
          const colCaps = inspectZoteroLibraryCapabilities(getSelectedLibraryID());
          for (const m of [cAnalyze, cClearAll]) {
            m.disabled = !colCaps.canWriteNotes || !colHasItems;
            if (!colCaps.canWriteNotes) m.setAttribute("tooltiptext", colCaps.readOnlyTooltip);
            else if (!colHasItems) m.setAttribute("tooltiptext", "Selected collection contains no items yet.");
            else m.removeAttribute("tooltiptext");
          }
          for (const m of [cNlm, cOffline]) {
            m.disabled = !colHasItems;
            if (!colHasItems) m.setAttribute("tooltiptext", "Selected collection contains no items yet.");
            else m.removeAttribute("tooltiptext");
          }
          if (colCaps.isGroup && colCaps.canWriteNotes) {
            cClearAll.setAttribute("label", `🗑️ Clear MY pass (${CommandCenterCore.formatCoderTag(getCoderId())}) only in Collection…`);
          }
          cCC.setAttribute("label", hasCol ? "🎛️ Open Collection in Command Center…" : "🎛️ Open Library in Command Center…");
          cSep.hidden = false;
          cCC.hidden = false;
          cNlm.hidden = !hasCol;
          cAnalyze.hidden = !hasCol;
          cOffline.hidden = !hasCol;
          cClearAll.hidden = !hasCol;
        } catch (e) {
          logError(e);
        }
      };
      colMenu.addEventListener("popupshowing", colHandler);
      itemMenuListeners.push({ doc, popup: colMenu, handler: colHandler });
    }
  }

  function removeMainMenus(win) {
    if (isDead(win) || !win.document) return;
    const doc = win.document;
    doc.querySelectorAll(`.${MENU_CLASS}`).forEach((n) => n.remove());
    try {
      const quickPal = doc.getElementById("tpt-aporia-quick-palette");
      if (quickPal) quickPal.remove();
    } catch (_) {}
    removeSuiteColumnStyles(win);
    detachGroupStandardBanner(win);
    delete win._tptBannerBound;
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
    for (let i = winKeyListeners.length - 1; i >= 0; i--) {
      const krec = winKeyListeners[i];
      if (krec.win !== win) continue;
      winKeyListeners.splice(i, 1);
      try {
        krec.win.removeEventListener("keydown", krec.handler, true);
        delete krec.win._tptEpochKeyBound;
      } catch (_) {}
    }
  }

  // ── Pillar 5 (v1.18.0–v1.27.0): Zotero 7 Item Pane Research Radar V2 & Targeted Batch ─

  function ensureRadarPaneStyle(doc) {
    if (!doc) return;
    const existing = doc.getElementById(RADAR_STYLE_ID);
    if (existing && (typeof existing.getAttribute === "function" ? existing.getAttribute("data-aa-rev") === "6" : existing._aaRev === "6")) return;
    const style = existing || doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
    style.id = RADAR_STYLE_ID;
    style._aaRev = "6";
    if (typeof style.setAttribute === "function") style.setAttribute("data-aa-rev", "6");
    style.textContent = [
      ".zotero-view-item-main { min-width:0; }",
      'item-pane-custom-section[data-pane="taxonomy-research-radar"], collapsible-section[data-pane="taxonomy-research-radar"], collapsible-section[data-pane="taxonomy-research-radar"] > .body { min-width:0; max-width:100%; width:100%; box-sizing:border-box; }',
      ".tpt-zradar-root { display:flex; flex-direction:column; gap:6px; padding:3px 2px 6px; font-size:11.5px; color:#0f172a; width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow-x:clip; overflow-y:visible; contain:inline-size; }",
      '.tpt-zradar-root[data-theme="dark"] { color:#e2e8f0; }',
      ".tpt-zradar-head { position:relative; display:flex; align-items:flex-start; justify-content:space-between; gap:6px; padding:6px 7px; border-radius:8px; border:1px solid rgba(15,118,110,0.3); border-left:2.5px solid #0f766e; background:linear-gradient(180deg, #ffffff 0%, #f8fafc 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.9), 0 1px 2px rgba(15,23,42,0.04); width:100%; max-width:100%; min-width:0; box-sizing:border-box; overflow:visible; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-head { border-color:rgba(45,212,191,0.3); border-left-color:#2dd4bf; background:linear-gradient(180deg, rgba(15,23,42,0.76) 0%, rgba(9,14,26,0.90) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.045); }',
      ".tpt-zradar-brand { display:flex; align-items:flex-start; gap:7px; min-width:0; flex:1 1 0; width:0; overflow:hidden; }",
      ".tpt-zradar-logo-col { display:flex; flex-direction:column; align-items:center; gap:2.5px; flex:0 0 48px; }",
      ".tpt-zradar-right { display:inline-flex; align-items:center; gap:2px; flex:0 0 auto; }",
      ".tpt-zradar-icon-btn { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; min-width:18px; padding:0; border-radius:5px; border:1px solid #cbd5e1; background:#f8fafc; color:#334155; flex:0 0 18px; cursor:pointer; }",
      ".tpt-zradar-icon-btn:hover { border-color:#0284c7; color:#0284c7; background:rgba(56,189,248,0.12); }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-icon-btn { background:rgba(15,23,42,0.52); border-color:rgba(148,163,184,0.36); color:#cbd5e1; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-icon-btn:hover { border-color:#22d3ee; color:#38bdf8; background:rgba(34,211,238,0.16); }',
      ".tpt-zradar-doc-btn { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; min-width:18px; padding:0; border-radius:5px; border:1px solid rgba(16,185,129,0.48); background:rgba(16,185,129,0.14); color:#059669; flex:0 0 18px; cursor:pointer; }",
      ".tpt-zradar-doc-btn:hover { background:rgba(16,185,129,0.26); border-color:rgba(16,185,129,0.82); }",
      ".tpt-zradar-help-btn { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; min-width:18px; padding:0; border-radius:5px; border:1px solid rgba(124,58,237,0.45); background:rgba(124,58,237,0.12); color:#6d28d9; flex:0 0 18px; cursor:pointer; }",
      ".tpt-zradar-help-btn:hover { background:rgba(124,58,237,0.24); border-color:rgba(139,92,246,0.82); }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-doc-btn { color:#34d399; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-help-btn { color:#c4b5fd; }',
      ".tpt-zradar-aa-mark { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; width:19px; height:19px; min-width:19px; padding:0; border-radius:999px; border:1px solid rgba(109,40,217,0.32); background:rgba(124,58,237,0.08); flex:0 0 19px; cursor:pointer; overflow:hidden; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-aa-mark { border-color:rgba(124,58,237,0.38); background:rgba(124,58,237,0.11); }',
      ".tpt-zradar-aa-mark:hover { background:rgba(124,58,237,0.22); border-color:rgba(139,92,246,0.72); }",
      ".tpt-zradar-aa-mark img, .tpt-zradar-aa-mark svg { display:block; width:13px; height:13px; flex-shrink:0; }",
      ".tpt-zradar-logo { width:48px; height:30px; flex:0 0 30px; display:block; border-radius:6px; overflow:hidden; }",
      ".tpt-zradar-logo svg { width:48px; height:30px; display:block; }",
      ".tpt-zradar-micro-pill { appearance:none; box-sizing:border-box; margin:0; width:48px; height:11.5px; padding:0 2px; border-radius:4px; border:1px solid rgba(56,189,248,0.45); background:rgba(56,189,248,0.13); color:#0369a1; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:6.4px; font-weight:800; letter-spacing:0.02em; line-height:1; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; white-space:nowrap; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-micro-pill { color:#38bdf8; }',
      ".tpt-zradar-titles { display:flex; flex-direction:column; min-width:0; flex:1 1 0; width:0; gap:2.5px; overflow:hidden; }",
      ".tpt-zradar-title-row { display:flex; align-items:center; justify-content:space-between; gap:4px; min-width:0; width:100%; }",
      ".tpt-zradar-title { font-family:'Roboto Condensed','Inter Tight','Noto Sans Condensed',system-ui,sans-serif; font-stretch:semi-condensed; font-size:10.4px; font-weight:800; letter-spacing:0.045em; text-transform:uppercase; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#0f766e; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-title { color:#2dd4bf; }',
      ".tpt-zradar-dock { display:flex; align-items:center; gap:2px; flex-wrap:wrap; min-width:0; }",
      ".tpt-zradar-dock-btn { appearance:none; box-sizing:border-box; margin:0; width:18px; height:18px; min-width:18px; padding:0; border-radius:4.5px; border:1px solid rgba(148,163,184,0.28); background:#f8fafc; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; flex:0 0 18px; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-dock-btn { border-color:rgba(148,163,184,0.24); background:rgba(15,23,42,0.42); }',
      ".tpt-zradar-dock-btn:hover { border-color:currentColor; }",
      ".tpt-zradar-sub { font-size:10.2px; opacity:0.82; line-height:1.35; padding-bottom:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }",
      ".tpt-zradar-sub-btn { appearance:none; border:none; background:transparent; padding:0; margin:0; color:inherit; font:inherit; font-size:9.8px; text-align:left; cursor:pointer; max-width:100%; }",
      ".tpt-zradar-sub-btn:hover { opacity:1; color:#0284c7; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-sub-btn:hover { color:#38bdf8; }',
      ".tpt-zradar-target-bar { display:flex; align-items:center; gap:4px; min-width:0; width:100%; box-sizing:border-box; padding:3.5px 4.5px 3.5px 7px; border-radius:7.5px; border:1px solid #cbd5e1; background:linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.88); }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-target-bar { border-color:rgba(56,189,248,0.25); background:linear-gradient(180deg, rgba(15,23,42,0.58) 0%, rgba(9,14,26,0.74) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.04); }',
      ".tpt-zradar-target-bar.is-pinned { border-color:rgba(8,145,178,0.52); box-shadow:inset 2.5px 0 0 #0891b2, inset 0 1px 0 rgba(255,255,255,0.9); }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-target-bar.is-pinned { border-color:rgba(34,211,238,0.58); box-shadow:inset 2.5px 0 0 #22d3ee, inset 0 1px 0 rgba(255,255,255,0.05); }',
      ".tpt-zradar-target-tag { flex:0 0 auto; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:8.2px; font-weight:800; letter-spacing:0.06em; color:#0369a1; user-select:none; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-target-tag { color:#38bdf8; }',
      ".tpt-zradar-target-sel-wrap { flex:1 1 auto; min-width:0; display:flex; align-items:center; }",
      ".tpt-zradar-target-sel-wrap .aa-zavio-wrap, .tpt-zradar-target-sel { flex:1 1 auto; min-width:0; width:100%; min-height:22px; height:22px; font-size:10px; box-sizing:border-box; }",
      "button.tpt-zradar-target-sel { appearance:none; display:inline-flex; align-items:center; justify-content:space-between; padding:1px 6px; border-radius:5.5px; border:1px solid #cbd5e1; background:#ffffff; color:#0f172a; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }",
      '.tpt-zradar-root[data-theme="dark"] button.tpt-zradar-target-sel { border-color:rgba(148,163,184,0.28); background:rgba(9,14,26,0.75); color:#e2e8f0; }',
      ".tpt-zradar-pin-btn { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; width:22px; min-width:22px; height:22px; padding:0; border-radius:5.5px; border:1px solid #cbd5e1; background:#ffffff; color:#334155; cursor:pointer; flex:0 0 22px; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-pin-btn { border-color:rgba(148,163,184,0.32); background:rgba(15,23,42,0.72); color:#cbd5e1; }',
      ".tpt-zradar-pin-btn:hover { border-color:#0284c7; color:#0284c7; background:rgba(56,189,248,0.12); }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-pin-btn:hover { border-color:#38bdf8; color:#38bdf8; background:rgba(56,189,248,0.16); }',
      ".tpt-zradar-pin-btn.is-active { border-color:#0891b2; background:rgba(8,145,178,0.16); color:#0891b2; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-pin-btn.is-active { border-color:#22d3ee; background:rgba(34,211,238,0.18); color:#22d3ee; }',
      ".tpt-zradar-doc-head { display:flex; flex-direction:column; gap:1.5px; min-width:0; }",
      ".tpt-zradar-doc-title { font-size:10.9px; font-weight:750; line-height:1.28; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }",
      ".tpt-zradar-doc-byline { font-size:9.8px; opacity:0.76; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }",
      ".tpt-zradar-slot-chips { display:flex; flex-wrap:wrap; gap:3px; align-items:center; }",
      ".tpt-zradar-slot-chip { display:inline-flex; align-items:center; gap:3px; padding:1.5px 6px; border-radius:5.5px; font-size:9.6px; font-weight:700; border:1px solid #cbd5e1; background:#ffffff; color:#0f172a; cursor:pointer; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-slot-chip { border-color:rgba(148,163,184,0.32); background:rgba(15,23,42,0.68); color:#e2e8f0; }',
      ".tpt-zradar-slot-chip.is-selected { border-color:#0284c7; background:rgba(56,189,248,0.18); color:#0369a1; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-slot-chip.is-selected { border-color:#38bdf8; background:rgba(56,189,248,0.2); color:#7dd3fc; }',
      ".tpt-zradar-tier-group { display:inline-flex; align-items:center; gap:2px; padding:1px; border-radius:5.5px; border:1px solid rgba(148,163,184,0.32); background:rgba(148,163,184,0.1); }",
      ".tpt-zradar-tier-btn { padding:1px 5px; border-radius:4.5px; border:none; background:transparent; color:inherit; font-size:9.3px; font-weight:700; cursor:pointer; opacity:0.74; }",
      ".tpt-zradar-tier-btn.is-active { opacity:1; background:rgba(56,189,248,0.2); color:#0284c7; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-tier-btn.is-active { color:#38bdf8; }',
      ".tpt-zradar-chron { display:flex; flex-direction:column; gap:3.5px; padding:4.5px 6px; border-radius:7.5px; border:1px solid rgba(56,189,248,0.28); border-left:2.5px solid #0284c7; background:linear-gradient(180deg, #ffffff 0%, #f8fafc 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.9); width:100%; box-sizing:border-box; min-width:0; overflow:hidden; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-chron { border-left-color:#38bdf8; background:linear-gradient(180deg, rgba(15,23,42,0.68) 0%, rgba(9,14,26,0.82) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,0.04); }',
      ".tpt-zradar-chron-top { display:flex; align-items:center; justify-content:space-between; gap:5px; width:100%; min-width:0; }",
      ".tpt-zradar-chron-study { font-size:8.6px; font-weight:750; opacity:0.82; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }",
      ".tpt-zradar-chron-row { display:flex; align-items:center; gap:4px; width:100%; min-width:0; overflow:hidden; }",
      ".tpt-zradar-bezel { display:flex; flex-direction:column; gap:5px; padding:5.5px 6.5px; border-radius:8px; border:1px solid rgba(15,118,110,0.24); border-left:2.5px solid #0f766e; background:linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%); box-shadow:inset 0 1px 2px rgba(15,23,42,0.04); min-width:0; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-bezel { border-color:rgba(45,212,191,0.26); border-left-color:#2dd4bf; background:linear-gradient(180deg, rgba(8,13,23,0.74) 0%, rgba(15,23,38,0.64) 100%); box-shadow:inset 0 1px 3px rgba(0,0,0,0.42); }',
      ".tpt-zradar-chron-sum { display:inline-flex; align-items:center; gap:4px; padding:1.5px 5.5px; border-radius:4.5px; border:1px solid rgba(148,163,184,0.34); background:#f8fafc; color:inherit; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:9px; font-weight:750; cursor:pointer; flex:0 0 auto; white-space:nowrap; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-chron-sum { background:rgba(15,23,42,0.65); border-color:rgba(148,163,184,0.3); }',
      ".tpt-zradar-chron-sum:hover { border-color:#38bdf8; }",
      ".tpt-zradar-chron-lamps { display:flex; align-items:center; justify-content:space-between; flex:1 1 0; min-width:0; gap:2.5px; overflow:hidden; }",
      ".tpt-zradar-lamp { display:inline-flex; align-items:center; justify-content:center; gap:2.5px; padding:2px 3px; border-radius:4.5px; border:1px solid rgba(148,163,184,0.28); background:#f8fafc; color:inherit; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:8.4px; font-weight:750; line-height:1.2; cursor:pointer; min-width:0; flex:1 1 auto; white-space:nowrap; opacity:0.88; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-lamp { border-color:rgba(148,163,184,0.2); background:rgba(9,14,26,0.6); }',
      ".tpt-zradar-lamp:hover { opacity:1; border-color:rgba(56,189,248,0.6); background:rgba(56,189,248,0.14); }",
      ".tpt-zradar-lamp.is-green { opacity:1; background:rgba(16,185,129,0.14); border-color:rgba(52,211,153,0.45); }",
      ".tpt-zradar-lamp.is-orange { opacity:1; background:rgba(249,115,22,0.16); border-color:rgba(251,146,60,0.52); }",
      ".tpt-zradar-led { width:5.5px; height:5.5px; border-radius:50%; flex:0 0 5.5px; display:inline-block; }",
      ".tpt-zradar-lamp.is-green .tpt-zradar-led { box-shadow:0 0 5px rgba(52,211,153,0.7); }",
      ".tpt-zradar-lamp.is-orange .tpt-zradar-led { box-shadow:0 0 5px rgba(249,115,22,0.72); }",
      ".tpt-zradar-pills { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }",
      "span.tpt-zradar-badge { display:inline-flex; align-items:center; gap:3px; padding:1px 6px; border-radius:4.5px; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:9.6px; font-weight:700; border:1px solid #cbd5e1; background:#f1f5f9; color:#334155; cursor:default; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }",
      '.tpt-zradar-root[data-theme="dark"] span.tpt-zradar-badge { border-color:rgba(148,163,184,0.28); background:rgba(6,10,19,0.78); color:#cbd5e1; }',
      "button.tpt-zradar-badge { appearance:none; display:inline-flex; align-items:center; gap:3px; padding:1.5px 6.5px; border-radius:5.5px; font-size:9.8px; font-weight:700; border:1px solid #cbd5e1; background:#ffffff; color:#0f172a; cursor:pointer; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }",
      '.tpt-zradar-root[data-theme="dark"] button.tpt-zradar-badge { border-color:rgba(148,163,184,0.34); background:rgba(15,23,42,0.72); color:#e2e8f0; }',
      "button.tpt-zradar-badge:hover { border-color:#0284c7; }",
      '.tpt-zradar-root[data-theme="dark"] button.tpt-zradar-badge:hover { border-color:#38bdf8; }',
      ".tpt-zradar-badge.is-mono { display:inline-block; vertical-align:middle; box-sizing:border-box; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; max-width:136px; padding:1px 7px; line-height:1.4; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }",
      ".tpt-zradar-badge.is-rose { border-color:rgba(251,113,133,0.48); background:rgba(251,113,133,0.14); color:#e11d48; }",
      ".tpt-zradar-badge.is-sky { border-color:rgba(34,211,238,0.48); background:rgba(34,211,238,0.14); color:#0891b2; }",
      ".tpt-zradar-badge.is-amber { border-color:rgba(251,191,36,0.48); background:rgba(251,191,36,0.16); color:#b45309; }",
      ".tpt-zradar-badge.is-emerald { border-color:rgba(52,211,153,0.48); background:rgba(52,211,153,0.16); color:#047857; }",
      ".tpt-zradar-badge.is-violet { border-color:rgba(167,139,250,0.48); background:rgba(167,139,250,0.16); color:#6d28d9; }",
      ".tpt-zradar-badge.is-warn { border-color:rgba(245,158,11,0.55); background:rgba(245,158,11,0.16); color:#b45309; }",
      ".tpt-zradar-cov { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:4px; align-items:center; padding:3px; border-radius:6.5px; border:1px solid #cbd5e1; background:#f1f5f9; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-cov { border-color:rgba(148,163,184,0.22); background:rgba(9,14,26,0.58); }',
      ".tpt-zradar-cov-pill { display:inline-flex; align-items:center; justify-content:center; gap:4px; height:21px; padding:0 5px; border-radius:5.5px; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:9.3px; font-weight:750; letter-spacing:0.04em; border:1px solid #cbd5e1; background:#ffffff; color:#334155; cursor:pointer; opacity:0.86; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-cov-pill { border-color:rgba(148,163,184,0.28); background:rgba(15,23,42,0.65); color:#cbd5e1; }',
      ".tpt-zradar-cov-pill::before { content:''; width:5px; height:5px; border-radius:999px; background:currentColor; opacity:0.4; flex-shrink:0; }",
      ".tpt-zradar-cov-pill:hover { border-color:#38bdf8; opacity:1; }",
      ".tpt-zradar-cov-pill.is-ok { border-color:rgba(52,211,153,0.5); background:rgba(52,211,153,0.16); color:#047857; opacity:1; }",
      ".tpt-zradar-cov-pill.is-ok::before { opacity:1; box-shadow:0 0 5px rgba(52,211,153,0.7); }",
      ".tpt-zradar-cov-pill.is-warn { border-color:rgba(251,191,36,0.55); background:rgba(251,191,36,0.16); color:#b45309; opacity:1; }",
      ".tpt-zradar-cov-pill.is-warn::before { opacity:1; }",
      ".tpt-zradar-kicker { font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:8.9px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:#0369a1; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-kicker { color:#7dd3fc; }',
      ".tpt-zradar-brief { border:1px solid #cbd5e1; border-radius:6.5px; padding:4px 7px; background:#f8fafc; display:flex; flex-direction:column; gap:4px; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-brief { border-color:rgba(148,163,184,0.28); background:rgba(15,23,42,0.52); }',
      ".tpt-zradar-brief-btn { background:transparent; border:none; padding:0; color:inherit; font-size:10.8px; font-weight:700; text-align:left; cursor:pointer; }",
      ".tpt-zradar-brief-row { font-size:10.6px; line-height:1.36; opacity:0.92; }",
      ".tpt-zradar-ribbon { display:flex; width:100%; height:12px; padding:1.5px; box-sizing:border-box; border-radius:4.5px; overflow:hidden; border:1px solid #cbd5e1; background:#e2e8f0; gap:1.5px; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-ribbon { border-color:rgba(148,163,184,0.28); background:rgba(9,14,26,0.72); box-shadow:inset 0 1px 2px rgba(0,0,0,0.35); }',
      ".tpt-zradar-seg { min-width:5px; height:100%; border-radius:2px; cursor:pointer; border:none; padding:0; }",
      ".tpt-zradar-seg.is-dimmed { opacity:0.35; }",
      ".tpt-zradar-drawer { padding:6px 8px; border-radius:6.5px; border:1px solid #cbd5e1; border-left:3px solid #0284c7; background:#f8fafc; display:flex; flex-direction:column; gap:5px; max-height:220px; overflow-y:auto; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-drawer { border-color:rgba(148,163,184,0.28); border-left-color:#38bdf8; background:rgba(9,14,26,0.68); }',
      ".tpt-zradar-qitem { display:flex; flex-direction:column; gap:3px; padding-top:4px; border-top:1px solid rgba(148,163,184,0.2); }",
      ".tpt-zradar-qmeta { display:flex; justify-content:space-between; align-items:center; gap:5px; }",
      ".tpt-zradar-obj-list { display:flex; flex-direction:column; gap:4px; width:100%; min-width:0; }",
      ".tpt-zradar-obj { display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%; max-width:100%; min-width:0; box-sizing:border-box; padding:3.5px 7px; border-radius:5.5px; font-size:10.3px; font-weight:600; text-align:left; border:1px solid #cbd5e1; border-left:2.5px solid #0284c7; background:#ffffff; color:inherit; cursor:pointer; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-obj { border-color:rgba(148,163,184,0.25); border-left-color:#38bdf8; background:rgba(9,14,26,0.62); }',
      ".tpt-zradar-obj:hover { border-color:#38bdf8; background:rgba(56,189,248,0.12); }",
      ".tpt-zradar-obj-left { display:flex; align-items:center; gap:5px; flex:1 1 0; min-width:0; overflow:hidden; }",
      ".tpt-zradar-obj-name { flex:1 1 0; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }",
      ".tpt-zradar-obj-pct { flex:0 0 auto; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:9.3px; font-weight:750; opacity:0.92; padding:1px 4.5px; border-radius:4.5px; border:1px solid rgba(148,163,184,0.26); background:rgba(148,163,184,0.14); }",
      ".tpt-zradar-filters { display:flex; flex-wrap:wrap; gap:3px; }",
      ".tpt-zradar-fpill { display:inline-flex; align-items:center; gap:3px; padding:1.5px 6px; border-radius:5.5px; font-size:10px; font-weight:650; border:1px solid #cbd5e1; background:#ffffff; color:#334155; cursor:pointer; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-fpill { border-color:rgba(148,163,184,0.32); background:rgba(15,23,42,0.58); color:#cbd5e1; }',
      ".tpt-zradar-fpill.is-active { border-color:#0284c7; background:rgba(56,189,248,0.16); color:#0369a1; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-fpill.is-active { border-color:#22d3ee; background:rgba(34,211,238,0.18); color:#7dd3fc; }',
      ".tpt-zradar-svg { display:flex; justify-content:center; align-items:center; width:100%; box-sizing:border-box; border-radius:8px; overflow:hidden; border:1px solid rgba(14,116,144,0.34); background:radial-gradient(circle at 50% 50%, rgba(224,242,254,0.86) 0%, rgba(241,245,249,0.98) 100%); box-shadow:inset 0 1px 2px rgba(15,23,42,0.06); }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-svg { border-color:rgba(56,189,248,0.28); background:radial-gradient(circle at 50% 50%, rgba(14,116,144,0.16) 0%, rgba(9,14,26,0.82) 100%); box-shadow:inset 0 1px 4px rgba(0,0,0,0.34); }',
      ".tpt-zradar-svg svg { width:100%; max-width:100%; height:auto; display:block; }",
      ".tpt-zradar-svg .tpt-ego-node { cursor:pointer; }",
      ".tpt-zradar-micro { padding:6px 8px; border-radius:6px; border:1px solid #cbd5e1; border-left:3px solid #0284c7; background:#f8fafc; display:flex; flex-direction:column; gap:4px; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-micro { border-color:rgba(148,163,184,0.28); border-left-color:#38bdf8; background:rgba(15,23,42,0.62); }',
      ".tpt-zradar-mhead { display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:10.8px; font-weight:700; }",
      ".tpt-zradar-mnav { display:flex; justify-content:flex-end; align-items:center; gap:5px; font-size:10.2px; opacity:0.85; }",
      ".tpt-zradar-pivot { font-size:10.2px; font-weight:600; opacity:0.88; background:rgba(148,163,184,0.14); padding:2px 5px; border-radius:4.5px; }",
      ".tpt-zradar-mquote { font-size:10.6px; line-height:1.38; opacity:0.92; overflow-wrap:anywhere; }",
      ".tpt-zradar-acts { display:flex; flex-wrap:wrap; gap:5px; margin-top:2px; min-width:0; }",
      ".tpt-zradar-dossier-acts { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:5px; width:100%; min-width:0; margin-top:1px; }",
      ".tpt-zradar-btn { display:inline-flex; align-items:center; justify-content:center; gap:4.5px; min-width:0; max-width:100%; padding:3.5px 7.5px; border-radius:5.5px; border:1px solid #cbd5e1; background:linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%); color:#0f172a; box-shadow:0 1px 2px rgba(15,23,42,0.06); font-size:10.4px; font-weight:650; cursor:pointer; overflow:hidden; }",
      ".tpt-zradar-btn-lbl { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }",
      ".tpt-zradar-btn svg { flex:0 0 auto; display:block; }",
      ".tpt-zradar-btn.is-cta { border-color:rgba(14,165,233,0.65); background:linear-gradient(180deg, #e0f2fe 0%, #bae6fd 100%); color:#0369a1; font-weight:750; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-btn { border-color:rgba(148,163,184,0.32); background:rgba(15,23,42,0.72); color:#f1f5f9; box-shadow:none; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-btn.is-cta { border-color:rgba(56,189,248,0.62); background:linear-gradient(135deg, rgba(14,165,233,0.28), rgba(20,184,166,0.22)); color:#7dd3fc; }',
      ".tpt-zradar-btn.is-sm { padding:1px 5px; font-size:10px; }",
      ".tpt-zradar-btn:hover:not(:disabled) { border-color:#22d3ee; }",
      ".tpt-zradar-btn:disabled { opacity:0.52; cursor:not-allowed; }",
      ".tpt-zradar-muted { font-size:10.8px; opacity:0.78; line-height:1.4; overflow-wrap:anywhere; }",
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-badge.is-rose { color:#fb7185; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-badge.is-sky { color:#22d3ee; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-badge.is-amber { color:#fbbf24; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-badge.is-emerald { color:#34d399; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-badge.is-violet { color:#a78bfa; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-badge.is-warn { color:#fbbf24; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-cov-pill.is-ok { color:#34d399; }',
      '.tpt-zradar-root[data-theme="dark"] .tpt-zradar-cov-pill.is-warn { color:#fbbf24; }',
    ].join("\n");
    const head = doc.head || doc.documentElement;
    if (!existing && head) head.appendChild(style);
  }

  function copyZoteroRadarText(text) {
    const val = String(text || "").trim();
    if (!val) return false;
    try {
      if (Zotero.Utilities?.Internal?.copyTextToClipboard) {
        Zotero.Utilities.Internal.copyTextToClipboard(val);
        return true;
      }
    } catch (_) {}
    try {
      const ch = Components.classes["@mozilla.org/widget/clipboardhelper;1"].getService(Components.interfaces.nsIClipboardHelper);
      ch.copyString(val);
      return true;
    } catch (_) {}
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(val).catch(() => {});
        return true;
      }
    } catch (_) {}
    return false;
  }

  function removeRadarPaneStyles() {
    try {
      for (const win of Zotero.getMainWindows()) {
        if (isDead(win) || !win.document) continue;
        const el = win.document.getElementById(RADAR_STYLE_ID);
        if (el) el.remove();
      }
    } catch (_) {}
  }

  function resolveRadarParentItemSync(item) {
    if (!item) return null;
    try {
      if ((item.isAttachment?.() || item.isNote?.()) && item.parentID) {
        const parent = Zotero.Items.get(item.parentID);
        if (parent && !parent.deleted) return parent;
      }
    } catch (_) {}
    return item;
  }

  async function resolveRadarPdfAttachment(item) {
    if (!item) return null;
    try {
      if (item.isAttachment?.() && item.isPDFAttachment?.()) return item;
      const parent = resolveRadarParentItemSync(item) || item;
      const attIDs = typeof parent.getAttachments === "function" ? parent.getAttachments() || [] : [];
      for (const id of attIDs) {
        const att = await Zotero.Items.getAsync(id);
        if (att && !att.deleted && att.isPDFAttachment?.()) return att;
      }
    } catch (_) {}
    return null;
  }

  function matchZoteroColorToSlot(rawColor, slotsArr) {
    if (typeof CommandCenterCore.matchColorOrClassToSlot === "function") {
      const hex = CommandCenterCore.parseLooseColorToHex ? CommandCenterCore.parseLooseColorToHex(rawColor) : String(rawColor || "");
      if (!hex || (CommandCenterCore.isNeutralIgnoredColor && CommandCenterCore.isNeutralIgnoredColor(hex))) {
        return null;
      }
      return CommandCenterCore.matchColorOrClassToSlot(hex, "", slotsArr, { allowFuzzy: true });
    }
    const low = String(rawColor || "").toLowerCase();
    return slotsArr.find((s) => String(s.hex || "").toLowerCase() === low) || null;
  }

  function extractBriefFieldFromSummaryPlain(plain, labelRegex) {
    const m = labelRegex.exec(String(plain || ""));
    return m && m[1] ? m[1].replace(/\s+/g, " ").trim().slice(0, 260) : "";
  }

  function buildItemRadarSnapshotSync(rawItem) {
    const parent = resolveRadarParentItemSync(rawItem);
    if (!parent || parent.deleted) return CommandCenterCore.computePaperRadarSnapshot(null);

    const activeTax = resolveTaxonomy();
    const normSlots = CommandCenterCore.normalizePaletteSlots(activeTax.slots);
    const title =
      safeGetField(parent, "title") ||
      (typeof parent.getNoteTitle === "function" ? String(parent.getNoteTitle() || "").trim() : "") ||
      String(parent.key || "Untitled Item");
    const abstractNote = safeGetField(parent, "abstractNote");
    const publication = (
      safeGetField(parent, "publicationTitle") || safeGetField(parent, "bookTitle") || safeGetField(parent, "conferenceName") || ""
    ).trim();
    const doi = safeGetField(parent, "DOI");
    const year = extractParentYear(parent) || "";
    let authors = [];
    try {
      authors = (parent.getCreators?.() || [])
        .map((c) => String(c.lastName || c.name || "").trim())
        .filter(Boolean);
    } catch (_) {}
    const citekey = extractParentCitekey(parent);
    let parentTags = [];
    try {
      parentTags = (parent.getTags?.() || []).map((t) => String(t.tag || ""));
    } catch (_) {}
    const slotCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
    const highlights = [];
    let runHistory = [];
    let summaryNote = null;
    let summaryPlain = "";
    const noteTags = [];
    let hasVisualBookAtt = false;
    let visualBookPath = "";
    let needsAsyncHydration = false;

    try {
      const attIDs = typeof parent.getAttachments === "function" ? parent.getAttachments() || [] : [];
      let syncPdfAtt = rawItem && rawItem.isAttachment?.() && rawItem.isPDFAttachment?.() ? rawItem : null;
      for (const aid of attIDs) {
        const att = Zotero.Items?.get ? Zotero.Items.get(aid) : null;
        if (!att) {
          needsAsyncHydration = true;
          continue;
        }
        if (att.deleted) continue;
        if (!syncPdfAtt && att.isPDFAttachment?.()) syncPdfAtt = att;
        const attTitle = String(att.getField?.("title") || "");
        const attTags = (att.getTags?.() || []).map((t) => String(t.tag || ""));
        if (/Visual Book|Visual Board/i.test(attTitle) || attTags.some((t) => /ai-visual-board/i.test(t))) {
          hasVisualBookAtt = true;
          visualBookPath = att.key || attTitle || "visual-book";
        }
      }
      const noteIDs = typeof parent.getNotes === "function" ? parent.getNotes() || [] : [];
      const candidateSummaries = [];
      for (const nid of noteIDs) {
        const n = Zotero.Items?.get ? Zotero.Items.get(nid) : null;
        if (!n) {
          needsAsyncHydration = true;
          continue;
        }
        if (n.deleted) continue;
        const nTags = (n.getTags?.() || []).map((t) => String(t.tag || ""));
        const html = n.getNote?.() || "";
        const isSummary = nTags.some((t) => /^#?ai-summary$/i.test(t)) || html.includes("TPT_RUN_LEDGER_V1");
        if (!isSummary) continue;
        candidateSummaries.push({
          note: n,
          nTags,
          html,
          mtime: Date.parse(String(n.dateModified || n.dateAdded || "").replace(" ", "T")) || 0,
        });
      }
      candidateSummaries.sort((a, b) => b.mtime - a.mtime);
      if (candidateSummaries.length) {
        const chosen = candidateSummaries[0];
        summaryNote = chosen.note;
        noteTags.push(...chosen.nTags);
        summaryPlain = stripHtmlToPlain(chosen.html).slice(0, 6000);
        const ledger = CommandCenterCore.parseRunLedgerBlock(chosen.html);
        if (Array.isArray(ledger)) runHistory = ledger;
        else if (ledger && Array.isArray(ledger.runs)) runHistory = ledger.runs;
        const bqRe = /<blockquote[^>]*border-left[^"']*?(#[0-9a-f]{6})[^>]*>([\s\S]*?)<\/blockquote>/gi;
        let bm;
        while ((bm = bqRe.exec(chosen.html)) !== null) {
          const matched = matchZoteroColorToSlot(bm[1], normSlots);
          if (matched) {
            const sn = String(matched.num);
            slotCounts[sn] += 1;
            if (highlights.length < 80) {
              const inner = stripHtmlToPlain(bm[2] || "").replace(/\s+/g, " ").trim();
              const qm = /[“"]([^”"]{10,380})[”"]/.exec(inner);
              const pgM = /\bpp?\.?\s*([0-9ivxlcdm\-–]+)\b/i.exec(inner);
              highlights.push({
                slot: sn,
                pageLabel: pgM ? pgM[1] : "",
                text: qm ? qm[1].trim() : inner.slice(0, 260),
                origin: "ai",
              });
            }
          }
        }
      }
      const slotSumBeforeAnn = Object.values(slotCounts).reduce((a, b) => a + b, 0);
      if (slotSumBeforeAnn === 0 && syncPdfAtt && typeof syncPdfAtt.getAnnotations === "function") {
        const anns = syncPdfAtt.getAnnotations() || [];
        for (const ann of anns.slice(0, 160)) {
          if (!ann || ann.deleted) continue;
          const matched = matchZoteroColorToSlot(ann.annotationColor, normSlots);
          if (!matched) continue;
          const sn = String(matched.num);
          slotCounts[sn] += 1;
          if (highlights.length < 80 && ann.annotationText) {
            highlights.push({
              slot: sn,
              pageLabel: String(ann.annotationPageLabel || ""),
              text: String(ann.annotationText || "").trim(),
              origin: "manual",
            });
          }
        }
      }
    } catch (_) {}

    const thesis = extractBriefFieldFromSummaryPlain(summaryPlain, /(?:Core Thesis|Central Thesis|Thesis)\s*[:—-]\s*([^\n]{12,260})/i);
    const methods = extractBriefFieldFromSummaryPlain(summaryPlain, /(?:Methodology|Methods|Research Design)\s*[:—-]\s*([^\n]{10,260})/i);
    const openGaps = extractBriefFieldFromSummaryPlain(summaryPlain, /(?:Open Gaps|Limitations\s*&\s*Gaps|Gaps)\s*[:—-]\s*([^\n]{10,260})/i);
    const audM = /self-audit[:\s]+(healthy|passed|clean|warn|warning|needs review)/i.exec(summaryPlain);
    const auditHealth = audM ? audM[1] : "";
    const allTags = [...new Set([...parentTags, ...noteTags])];
    const readingTier = allTags.some((t) => /triage-tier-1/i.test(t))
      ? "tier1"
      : allTags.some((t) => /triage-tier-2/i.test(t))
      ? "tier2"
      : allTags.some((t) => /triage-tier-3/i.test(t))
      ? "tier3"
      : "";

    let constellationEdges = [];
    try {
      const reg = Zotero.ResearcherSuiteRegistry;
      if (reg && typeof reg.getEgoNeighbors === "function") {
        const res = reg.getEgoNeighbors({ itemKey: parent.key, zoteroItemKey: parent.key, citekey, title });
        if (Array.isArray(res)) constellationEdges = res;
      }
    } catch (_) {}

    const parentLibID = parent.libraryID || Zotero.Libraries.userLibraryID;
    const isGroupLib = parentLibID !== Zotero.Libraries.userLibraryID;
    const groupObj = isGroupLib && Zotero.Groups?.getByLibraryID ? Zotero.Groups.getByLibraryID(parentLibID) : null;
    const zoteroGroupID = groupObj ? groupObj.id : null;
    const hasAi = Boolean(summaryNote || runHistory.length > 0 || readingTier);
    const slotSumTotal = Object.values(slotCounts).reduce((a, b) => a + b, 0);
    const triageOrigin = hasAi ? "ai" : slotSumTotal > 0 ? "highlights" : "none";

    const activeDoc = {
      id: String(parent.id),
      key: parent.key,
      itemKey: parent.key,
      zoteroItemKey: parent.key,
      zoteroGroupID,
      title,
      authors,
      year,
      publication,
      doi,
      abstract: abstractNote,
      thesis,
      methods,
      openGaps,
      auditHealth,
      citekey,
      fileKind: "zotero",
      readingTier,
      slotCounts,
      highlights,
      tags: allTags,
      text: summaryPlain || abstractNote,
      runHistory,
      hasAiMarkers: hasAi,
      triageOrigin,
      visualBookPath: hasVisualBookAtt ? visualBookPath : "",
      isTriaged: Boolean(summaryNote || readingTier || runHistory.length > 0 || slotSumTotal > 0),
    };

    const libCorpusItems = Array.isArray(lastCorpusSaturationItems)
      ? lastCorpusSaturationItems.filter((it) => it && (it.libraryID === undefined || it.libraryID === parentLibID))
      : [];
    const snap = CommandCenterCore.computePaperRadarSnapshot(activeDoc, {
      corpusItems: libCorpusItems,
      constellationEdges,
      activeObjectives: getResearchProfiles(),
      taxonomy: activeTax,
      runHistory,
      maxNeighbors: 5,
      notebookLMLedger: typeof getActiveNotebookLMLedger === "function" ? getActiveNotebookLMLedger() : null,
    });
    try {
      const rawCreators = parent.getCreators?.() || [];
      const c0 = rawCreators[0];
      if (c0 && (c0.fieldMode === 1 || !String(c0.firstName || "").trim())) {
        const corp = String(c0.name || c0.lastName || "").trim();
        if (corp) snap.authorByline = `${corp}${rawCreators.length > 1 ? " et al." : ""}${year ? " · " + year : ""}`;
      }
    } catch (_) {}
    snap._summaryNoteID = summaryNote ? summaryNote.id : null;
    snap._parentItemID = parent.id;
    snap._libraryID = parent.libraryID;
    snap._needsAsyncHydration = needsAsyncHydration;
    return snap;
  }

  async function buildItemRadarSnapshot(rawItem) {
    const parent = resolveRadarParentItemSync(rawItem);
    if (!parent || parent.deleted) return CommandCenterCore.computePaperRadarSnapshot(null);

    const activeTax = resolveTaxonomy();
    const normSlots = CommandCenterCore.normalizePaletteSlots(activeTax.slots);

    const title =
      safeGetField(parent, "title") ||
      (typeof parent.getNoteTitle === "function" ? String(parent.getNoteTitle() || "").trim() : "") ||
      String(parent.key || "Untitled Item");
    const abstractNote = safeGetField(parent, "abstractNote");
    const publication = (
      safeGetField(parent, "publicationTitle") || safeGetField(parent, "bookTitle") || safeGetField(parent, "conferenceName") || ""
    ).trim();
    const doi = safeGetField(parent, "DOI");
    const year = extractParentYear(parent) || "";
    let authors = [];
    try {
      authors = (parent.getCreators?.() || [])
        .map((c) => String(c.lastName || c.name || "").trim())
        .filter(Boolean);
    } catch (_) {}
    const citekey = extractParentCitekey(parent);
    let parentTags = [];
    try {
      parentTags = (parent.getTags?.() || []).map((t) => String(t.tag || ""));
    } catch (_) {}
    const slotCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
    const highlights = [];
    let runHistory = [];
    let summaryNote = null;
    let summaryPlain = "";
    const noteTags = [];
    let hasVisualBookAtt = false;
    let visualBookPath = "";

    try {
      const attIDs = typeof parent.getAttachments === "function" ? parent.getAttachments() || [] : [];
      for (const aid of attIDs) {
        const att = await Zotero.Items.getAsync(aid);
        if (!att || att.deleted) continue;
        const attTitle = String(att.getField?.("title") || "");
        const attTags = (att.getTags?.() || []).map((t) => String(t.tag || ""));
        if (
          /Visual Book|Visual Board/i.test(attTitle) ||
          attTags.some((t) => /ai-visual-board/i.test(t))
        ) {
          hasVisualBookAtt = true;
          visualBookPath = att.key || attTitle || "visual-book";
          break;
        }
      }
    } catch (_) {}

    try {
      const noteIDs = typeof parent.getNotes === "function" ? parent.getNotes() || [] : [];
      const candidateSummaries = [];
      for (const nid of noteIDs) {
        const n = await Zotero.Items.getAsync(nid);
        if (!n || n.deleted) continue;
        const nTags = (n.getTags?.() || []).map((t) => String(t.tag || ""));
        const html = n.getNote?.() || "";
        const isSummary = nTags.some((t) => /^#?ai-summary$/i.test(t)) || html.includes("TPT_RUN_LEDGER_V1");
        if (!isSummary) continue;
        candidateSummaries.push({
          note: n,
          nTags,
          html,
          mtime: Date.parse(String(n.dateModified || n.dateAdded || "").replace(" ", "T")) || 0,
        });
      }
      candidateSummaries.sort((a, b) => b.mtime - a.mtime);
      if (candidateSummaries.length) {
        const chosen = candidateSummaries[0];
        summaryNote = chosen.note;
        noteTags.push(...chosen.nTags);
        summaryPlain = stripHtmlToPlain(chosen.html).slice(0, 6000);
        const ledger = CommandCenterCore.parseRunLedgerBlock(chosen.html);
        if (Array.isArray(ledger)) {
          runHistory = ledger;
        } else if (ledger && Array.isArray(ledger.runs)) {
          runHistory = ledger.runs;
        }
        const bqRe = /<blockquote[^>]*border-left[^"']*?(#[0-9a-f]{6})[^>]*>([\s\S]*?)<\/blockquote>/gi;
        let bm;
        while ((bm = bqRe.exec(chosen.html)) !== null) {
          const matched = matchZoteroColorToSlot(bm[1], normSlots);
          if (matched) {
            const sn = String(matched.num);
            slotCounts[sn] += 1;
            if (highlights.length < 80) {
              const inner = stripHtmlToPlain(bm[2] || "").replace(/\s+/g, " ").trim();
              const qm = /[“"]([^”"]{10,380})[”"]/.exec(inner);
              const pgM = /\bpp?\.?\s*([0-9ivxlcdm\-–]+)\b/i.exec(inner);
              highlights.push({
                slot: sn,
                pageLabel: pgM ? pgM[1] : "",
                text: qm ? qm[1].trim() : inner.slice(0, 260),
                origin: "ai",
              });
            }
          }
        }
      }
    } catch (_) {}

    // If summary note didn't yield slot counts, scan PDF annotations cleanly with fuzzy palette matching
    const slotSumBeforeAnn = Object.values(slotCounts).reduce((a, b) => a + b, 0);
    if (slotSumBeforeAnn === 0) {
      try {
        const pdfAtt = await resolveRadarPdfAttachment(rawItem);
        if (pdfAtt && typeof pdfAtt.getAnnotations === "function") {
          const anns = pdfAtt.getAnnotations() || [];
          for (const ann of anns.slice(0, 160)) {
            if (!ann || ann.deleted) continue;
            const matched = matchZoteroColorToSlot(ann.annotationColor, normSlots);
            if (!matched) continue;
            const sn = String(matched.num);
            slotCounts[sn] += 1;
            if (highlights.length < 80 && ann.annotationText) {
              highlights.push({
                slot: sn,
                pageLabel: String(ann.annotationPageLabel || ""),
                text: String(ann.annotationText || "").trim(),
                origin: "manual",
              });
            }
          }
        }
      } catch (_) {}
    }

    const thesis = extractBriefFieldFromSummaryPlain(summaryPlain, /(?:Core Thesis|Central Thesis|Thesis)\s*[:—-]\s*([^\n]{12,260})/i);
    const methods = extractBriefFieldFromSummaryPlain(summaryPlain, /(?:Methodology|Methods|Research Design)\s*[:—-]\s*([^\n]{10,260})/i);
    const openGaps = extractBriefFieldFromSummaryPlain(summaryPlain, /(?:Open Gaps|Limitations\s*&\s*Gaps|Gaps)\s*[:—-]\s*([^\n]{10,260})/i);
    const audM = /self-audit[:\s]+(healthy|passed|clean|warn|warning|needs review)/i.exec(summaryPlain);
    const auditHealth = audM ? audM[1] : "";

    const allTags = [...new Set([...parentTags, ...noteTags])];
    const readingTier = allTags.some((t) => /triage-tier-1/i.test(t))
      ? "tier1"
      : allTags.some((t) => /triage-tier-2/i.test(t))
      ? "tier2"
      : allTags.some((t) => /triage-tier-3/i.test(t))
      ? "tier3"
      : "";

    let constellationEdges = [];
    try {
      const reg = Zotero.ResearcherSuiteRegistry;
      if (reg && typeof reg.getEgoNeighbors === "function") {
        const res = reg.getEgoNeighbors({
          itemKey: parent.key,
          zoteroItemKey: parent.key,
          citekey,
          title,
        });
        if (Array.isArray(res)) constellationEdges = res;
      }
    } catch (_) {}

    const parentLibID = parent.libraryID || Zotero.Libraries.userLibraryID;
    const isGroupLib = parentLibID !== Zotero.Libraries.userLibraryID;
    const groupObj = isGroupLib && Zotero.Groups?.getByLibraryID ? Zotero.Groups.getByLibraryID(parentLibID) : null;
    const zoteroGroupID = groupObj ? groupObj.id : null;
    const hasAi = Boolean(summaryNote || runHistory.length > 0 || readingTier);
    const slotSumTotal = Object.values(slotCounts).reduce((a, b) => a + b, 0);
    const triageOrigin = hasAi ? "ai" : slotSumTotal > 0 ? "highlights" : "none";

    const activeDoc = {
      id: String(parent.id),
      key: parent.key,
      itemKey: parent.key,
      zoteroItemKey: parent.key,
      zoteroGroupID,
      title,
      authors,
      year,
      publication,
      doi,
      abstract: abstractNote,
      thesis,
      methods,
      openGaps,
      auditHealth,
      citekey,
      fileKind: "zotero",
      readingTier,
      slotCounts,
      highlights,
      tags: allTags,
      text: summaryPlain || abstractNote,
      runHistory,
      hasAiMarkers: hasAi,
      triageOrigin,
      visualBookPath: hasVisualBookAtt ? visualBookPath : "",
      isTriaged: Boolean(summaryNote || readingTier || runHistory.length > 0 || slotSumTotal > 0),
    };

    const libCorpusItems = Array.isArray(lastCorpusSaturationItems)
      ? lastCorpusSaturationItems.filter((it) => it && (it.libraryID === undefined || it.libraryID === parentLibID))
      : [];
    // Lazily warm corpus cache once per library during idle time without interrupting active Item-Pane scrolling
    if (
      activeDoc.isTriaged &&
      constellationEdges.length === 0 &&
      (lastCorpusSaturationLibraryID !== parentLibID || !Array.isArray(lastCorpusSaturationItems) || lastCorpusSaturationItems.length === 0) &&
      !radarWarmScanInFlight
    ) {
      const timerWin = Zotero.getMainWindow?.() || (typeof globalThis !== "undefined" ? globalThis : null);
      const deferScan = (timerWin && typeof timerWin.setTimeout === "function") ? timerWin.setTimeout.bind(timerWin) : setTimeout;
      radarWarmScanInFlight = new Promise((resolve) => {
        deferScan(() => {
          if (!alive) {
            radarWarmScanInFlight = null;
            resolve();
            return;
          }
          scanLibraryCorpusForSaturation(parentLibID)
            .then(() => {
              radarWarmScanInFlight = null;
              resolve();
            })
            .catch(() => {
              radarWarmScanInFlight = null;
              resolve();
            });
        }, 900);
      });
    }

    const snap = CommandCenterCore.computePaperRadarSnapshot(activeDoc, {
      corpusItems: libCorpusItems,
      constellationEdges,
      activeObjectives: getResearchProfiles(),
      taxonomy: activeTax,
      runHistory,
      maxNeighbors: 5,
      notebookLMLedger: typeof getActiveNotebookLMLedger === "function" ? getActiveNotebookLMLedger() : null,
    });
    try {
      const rawCreators = parent.getCreators?.() || [];
      const c0 = rawCreators[0];
      if (c0 && (c0.fieldMode === 1 || !String(c0.firstName || "").trim())) {
        const corp = String(c0.name || c0.lastName || "").trim();
        if (corp) {
          snap.authorByline = `${corp}${rawCreators.length > 1 ? " et al." : ""}${year ? " · " + year : ""}`;
        }
      }
    } catch (_) {}
    snap._summaryNoteID = summaryNote ? summaryNote.id : null;
    snap._parentItemID = parent.id;
    snap._libraryID = parent.libraryID;
    return snap;
  }

  const ZRADAR_EDGE_FILTERS = [
    { key: "all", label: "All", color: "#94A3B8" },
    { key: "clash", label: "Clash", color: "#FB7185", matchKinds: ["contradicts", "friction"] },
    { key: "bridge", label: "Bridge", color: "#38BDF8", matchKinds: ["swanson-abc"] },
    { key: "gap", label: "Gap", color: "#34D399", matchKinds: ["gap-resolved", "gap-partial"] },
    { key: "method", label: "Method", color: "#A78BFA", matchKinds: ["method-twin", "converges"] },
    { key: "shared", label: "Shared", color: "#38BDF8", matchKinds: ["shared-lens", "taxonomy-twin", "direct-citation"] },
  ];

  let _zRadarPinnedItemID = null;

  function resolveEffectiveRadarItem(selectedItem) {
    if (_zRadarPinnedItemID != null && Zotero?.Items?.get) {
      try {
        const pinned = Zotero.Items.get(_zRadarPinnedItemID);
        if (pinned && !pinned.deleted) {
          return { effectiveItem: pinned, isPinned: true };
        }
      } catch (_) {}
      _zRadarPinnedItemID = null;
    }
    return { effectiveItem: selectedItem, isPinned: false };
  }

  function resolveActiveStudyPackLabel() {
    try {
      const packId = typeof getActiveStudyPackId === "function" ? getActiveStudyPackId() : "";
      if (!packId) return "Custom";
      const allPacks = [
        ...((typeof CommandCenterCore !== "undefined" && typeof CommandCenterCore.getBuiltInStudyPacks === "function")
          ? CommandCenterCore.getBuiltInStudyPacks()
          : []),
        ...(typeof getSavedPacks === "function" ? getSavedPacks() : []),
      ];
      const hit = allPacks.find((p) => p && String(p.id || "") === packId);
      return (hit && String(hit.name || "").trim()) || "Custom";
    } catch (_) {
      return "Custom";
    }
  }

  function renderZoteroRadarDom({ doc, body, item, snap, selectedIdx = 0 }) {
    const NS = "http://www.w3.org/1999/xhtml";
    const mk = (tag, cls = "", txt = null) => {
      const n = doc.createElementNS(NS, tag);
      if (cls) n.className = cls;
      if (txt !== null && txt !== undefined) n.textContent = String(txt);
      return n;
    };
    while (body.firstChild) body.removeChild(body.firstChild);

    const root = mk("div", "tpt-zradar-root");
    const parent = resolveRadarParentItemSync(item) || item;
    const caps = inspectZoteroLibraryCapabilities(parent?.libraryID || getSelectedLibraryID());
    const canWrite = Boolean(caps && caps.canWriteNotes);
    const win = doc.defaultView || Zotero.getMainWindow();

    // Top Bento Logo Header matching Handyman's Workbench & Snapshot Time-Machine (100% inline pure-vector SVG so hot XPI reloads never fall back to broken alt text)
    const pgZot = (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero) || Zotero.AporiaPipelineGuideZotero || null;
    const isDarkTheme = pgZot && typeof pgZot.detectTheme === "function"
      ? pgZot.detectTheme(doc) === "dark"
      : Boolean(
          doc.documentElement?.getAttribute("data-color-scheme") === "dark" ||
            win?.matchMedia?.("(prefers-color-scheme: dark)")?.matches
        );
    root.setAttribute("data-theme", isDarkTheme ? "dark" : "light");
    const mkRadarBtn = (cls, labelText, iconNode = null) => {
      const b = mk("button", cls);
      b.type = "button";
      if (iconNode) b.appendChild(iconNode);
      const lblSpan = mk("span", "tpt-zradar-btn-lbl", labelText);
      b.appendChild(lblSpan);
      b._setLabel = (nextTxt) => { lblSpan.textContent = String(nextTxt ?? ""); };
      return b;
    };
    const SVG_NS = "http://www.w3.org/2000/svg";
    const head = mk("div", "tpt-zradar-head");
    const brand = mk("div", "tpt-zradar-brand");
    const logoWrap = mk("span", "tpt-zradar-logo");
    logoWrap.setAttribute("data-icon-asset", "chrome://taxonomy-triage/content/icons/logo-radar.svg");
    logoWrap.setAttribute("role", "img");
    logoWrap.setAttribute("aria-label", "Research Radar");
    const radarBentoSvgMarkup = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 46" width="44" height="27" aria-hidden="true">`,
      `<defs><linearGradient id="tpt-zradar-hub-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#0f766e"/></linearGradient></defs>`,
      `<rect x="0.5" y="0.5" width="75" height="45" rx="10" fill="${isDarkTheme ? "#0b101b" : "#f8fafc"}" stroke="${isDarkTheme ? "#24324a" : "#cbd5e1"}" stroke-width="1"/>`,
      `<rect x="5" y="5" width="28" height="36" rx="7" fill="url(#tpt-zradar-hub-grad)"/>`,
      `<circle cx="19" cy="23" r="9.5" fill="none" stroke="#ffffff" stroke-opacity="0.44" stroke-width="1.2"/>`,
      `<circle cx="19" cy="23" r="5.4" fill="none" stroke="#ffffff" stroke-opacity="0.74" stroke-width="1.1" stroke-dasharray="2 1.8"/>`,
      `<line x1="9.5" y1="23" x2="28.5" y2="23" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.9"/>`,
      `<line x1="19" y1="13.5" x2="19" y2="32.5" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.9"/>`,
      `<path d="M19 23 L19 13.8 A9.2 9.2 0 0 1 26.2 16.5 Z" fill="#ffffff" opacity="0.22"/>`,
      `<line x1="19" y1="23" x2="26.2" y2="16.5" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round"/>`,
      `<circle cx="19" cy="23" r="1.6" fill="#ffffff"/>`,
      `<circle cx="24.5" cy="17.8" r="1.6" fill="${isDarkTheme ? "#34d399" : "#059669"}" stroke="#ffffff" stroke-width="0.6"/>`,
      `<circle cx="13.8" cy="27.6" r="1.5" fill="${isDarkTheme ? "#fb7185" : "#e11d48"}" stroke="#ffffff" stroke-width="0.6"/>`,
      `<circle cx="23.8" cy="27.8" r="1.4" fill="${isDarkTheme ? "#fbbf24" : "#d97706"}" stroke="#ffffff" stroke-width="0.5"/>`,
      `<path d="M33 17 C36.5 17 36.5 13.5 40 13.5 M33 29 C36.5 29 36.5 33 40 33" fill="none" stroke="${isDarkTheme ? "#22d3ee" : "#0891b2"}" stroke-width="1.25" stroke-linecap="round" opacity="0.88"/>`,
      `<circle cx="36.2" cy="23" r="1.4" fill="${isDarkTheme ? "#34d399" : "#059669"}"/>`,
      `<rect x="40" y="5" width="31" height="17" rx="4.5" fill="${isDarkTheme ? "#111827" : "#ffffff"}" stroke="${isDarkTheme ? "#22d3ee" : "#0891b2"}" stroke-opacity="0.58"/>`,
      `<line x1="55.5" y1="13.5" x2="64.8" y2="9.6" stroke="${isDarkTheme ? "#fb7185" : "#e11d48"}" stroke-width="1.2" stroke-dasharray="2 1.4"/>`,
      `<line x1="55.5" y1="13.5" x2="46.2" y2="9.6" stroke="${isDarkTheme ? "#38bdf8" : "#0284c7"}" stroke-width="1.2"/>`,
      `<line x1="55.5" y1="13.5" x2="47.2" y2="17.8" stroke="${isDarkTheme ? "#34d399" : "#059669"}" stroke-width="1.2"/>`,
      `<line x1="55.5" y1="13.5" x2="63.8" y2="17.8" stroke="${isDarkTheme ? "#a78bfa" : "#7c3aed"}" stroke-width="1.2"/>`,
      `<circle cx="64.8" cy="9.6" r="1.9" fill="${isDarkTheme ? "#fb7185" : "#e11d48"}"/>`,
      `<circle cx="46.2" cy="9.6" r="1.9" fill="${isDarkTheme ? "#38bdf8" : "#0284c7"}"/>`,
      `<circle cx="47.2" cy="17.8" r="1.9" fill="${isDarkTheme ? "#34d399" : "#059669"}"/>`,
      `<circle cx="63.8" cy="17.8" r="1.9" fill="${isDarkTheme ? "#a78bfa" : "#7c3aed"}"/>`,
      `<circle cx="55.5" cy="13.5" r="2.2" fill="${isDarkTheme ? "#22d3ee" : "#0891b2"}" stroke="${isDarkTheme ? "#ffffff" : "#0f172a"}" stroke-width="0.7"/>`,
      `<rect x="40" y="25" width="31" height="16" rx="4.5" fill="${isDarkTheme ? "#111827" : "#ffffff"}" stroke="${isDarkTheme ? "#34d399" : "#059669"}" stroke-opacity="0.52"/>`,
      `<rect x="44" y="28.8" width="4.4" height="3.2" rx="1" fill="#ffd400"/>`,
      `<rect x="49" y="28.8" width="3.8" height="3.2" rx="1" fill="#f19837"/>`,
      `<rect x="53.4" y="28.8" width="3.8" height="3.2" rx="1" fill="${isDarkTheme ? "#34d399" : "#059669"}"/>`,
      `<rect x="57.8" y="28.8" width="3.4" height="3.2" rx="1" fill="${isDarkTheme ? "#38bdf8" : "#0284c7"}"/>`,
      `<rect x="61.8" y="28.8" width="2.8" height="3.2" rx="1" fill="${isDarkTheme ? "#a78bfa" : "#7c3aed"}"/>`,
      `<rect x="65.1" y="28.8" width="1.9" height="3.2" rx="0.9" fill="${isDarkTheme ? "#fb7185" : "#e11d48"}"/>`,
      `<rect x="44" y="34.6" width="15" height="2.4" rx="1.2" fill="${isDarkTheme ? "#22d3ee" : "#0891b2"}" opacity="0.82"/>`,
      `<circle cx="65.2" cy="35.8" r="2.2" fill="${isDarkTheme ? "#34d399" : "#059669"}"/>`,
      `</svg>`,
    ].join("");
    try {
      const parsedLogo = createSafeDOMParser(doc, win).parseFromString(radarBentoSvgMarkup, "image/svg+xml");
      if (parsedLogo?.documentElement && parsedLogo.documentElement.localName === "svg") {
        logoWrap.appendChild(doc.importNode(parsedLogo.documentElement, true));
      }
    } catch (_) {}
    const logoCol = mk("div", "tpt-zradar-logo-col");
    logoCol.appendChild(logoWrap);
    const microPill = mk("button", "tpt-zradar-micro-pill", "L2 TRIAGE");
    microPill.type = "button";
    microPill.title = "L2 · Taxonomy Triage & Research Radar — Click to open Pipeline Guide";
    microPill.addEventListener("click", () => {
      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openPipelineGuideDialog === "function") {
        AporiaPipelineGuideZotero.openPipelineGuideDialog(doc, "l2", "l2");
      } else {
        openCommandCenterWindow({ parentWin: win, tab: "objectives" });
      }
    });
    logoCol.appendChild(microPill);
    brand.appendChild(logoCol);

    const titles = mk("div", "tpt-zradar-titles");
    const titleRow = mk("div", "tpt-zradar-title-row");
    titleRow.appendChild(mk("div", "tpt-zradar-title", "Research Radar"));

    const rightCluster = mk("div", "tpt-zradar-right");
    const mkSvgIcon = (kind) => {
      const svg = doc.createElementNS(SVG_NS, "svg");
      svg.setAttribute("width", kind === "pin" ? "12" : "11");
      svg.setAttribute("height", kind === "pin" ? "12" : "11");
      svg.setAttribute("aria-hidden", "true");
      if (kind === "doctor") {
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2.15");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        const p1 = doc.createElementNS(SVG_NS, "path");
        p1.setAttribute("d", "M3.5 3.5h2.5 M12 3.5h2.5 M4.8 3.5v4.7a4.2 4.2 0 0 0 8.4 0V3.5");
        const p2 = doc.createElementNS(SVG_NS, "path");
        p2.setAttribute("d", "M9 12.4v3.1a4.8 4.8 0 0 0 9.6 0v-2.7");
        const c = doc.createElementNS(SVG_NS, "circle");
        c.setAttribute("cx", "18.6");
        c.setAttribute("cy", "10.2");
        c.setAttribute("r", "2.3");
        svg.append(p1, p2, c);
      } else if (kind === "refresh") {
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2.2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        const p1 = doc.createElementNS(SVG_NS, "path");
        p1.setAttribute("d", "M21 12a9 9 0 1 1-2.64-6.36");
        const p2 = doc.createElementNS(SVG_NS, "polyline");
        p2.setAttribute("points", "21 3 21 9 15 9");
        svg.append(p1, p2);
      } else if (kind === "pin") {
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2.1");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        const p1 = doc.createElementNS(SVG_NS, "line");
        p1.setAttribute("x1", "12");
        p1.setAttribute("y1", "17");
        p1.setAttribute("x2", "12");
        p1.setAttribute("y2", "22");
        const p2 = doc.createElementNS(SVG_NS, "path");
        p2.setAttribute("d", "M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z");
        svg.append(p1, p2);
      } else if (kind === "browse") {
        svg.setAttribute("width", "12");
        svg.setAttribute("height", "12");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2.1");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");
        const r = doc.createElementNS(SVG_NS, "rect");
        r.setAttribute("x", "3");
        r.setAttribute("y", "4");
        r.setAttribute("width", "18");
        r.setAttribute("height", "16");
        r.setAttribute("rx", "2.5");
        const l1 = doc.createElementNS(SVG_NS, "line");
        l1.setAttribute("x1", "3");
        l1.setAttribute("y1", "9.5");
        l1.setAttribute("x2", "21");
        l1.setAttribute("y2", "9.5");
        const l2 = doc.createElementNS(SVG_NS, "line");
        l2.setAttribute("x1", "3");
        l2.setAttribute("y1", "14.8");
        l2.setAttribute("x2", "21");
        l2.setAttribute("y2", "14.8");
        svg.append(r, l1, l2);
      } else {
        svg.setAttribute("viewBox", "0 0 16 16");
        const txt = doc.createElementNS(SVG_NS, "text");
        txt.setAttribute("x", "8");
        txt.setAttribute("y", "12.5");
        txt.setAttribute("text-anchor", "middle");
        txt.setAttribute("font-family", "Inter, system-ui, -apple-system, sans-serif");
        txt.setAttribute("font-size", "13");
        txt.setAttribute("font-weight", "900");
        txt.setAttribute("fill", "currentColor");
        txt.textContent = "?";
        svg.appendChild(txt);
      }
      return svg;
    };

    const refBtn = mk("button", "tpt-zradar-icon-btn");
    refBtn.setAttribute("type", "button");
    refBtn.setAttribute("title", "Refresh Research Radar & active target snapshot");
    refBtn.setAttribute("aria-label", "Refresh Research Radar");
    refBtn.appendChild(mkSvgIcon("refresh"));
    refBtn.addEventListener("click", async () => {
      try {
        const freshSnap = await buildItemRadarSnapshot(parent || item);
        const nextCtx = { doc, body, item: parent || item, snap: freshSnap, selectedIdx: 0 };
        body._tptRadarLiveCtx = nextCtx;
        renderZoteroRadarDom(nextCtx);
      } catch (e) {
        logError(e);
      }
    });
    rightCluster.appendChild(refBtn);

    const docBtn = mk("button", "tpt-zradar-doc-btn");
    docBtn.setAttribute("type", "button");
    docBtn.setAttribute("title", "Organon Suite Doctor (F4) — Troubleshoot Research Radar / Taxonomy Triage or report a privacy-scrubbed GitHub issue");
    docBtn.setAttribute("aria-label", "Organon Suite Doctor");
    docBtn.appendChild(mkSvgIcon("doctor"));
    docBtn.addEventListener("click", () => {
      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openSuiteDoctorDialog === "function") {
        AporiaPipelineGuideZotero.openSuiteDoctorDialog(doc, {
          cssUri: rootURI + "content/pipeline-guide-zotero.css",
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Research Radar (Zotero)",
        });
      } else {
        openCommandCenterWindow({ parentWin: win, tab: "objectives", openDoctor: true });
      }
    });
    rightCluster.appendChild(docBtn);

    const helpBtn = mk("button", "tpt-zradar-help-btn");
    helpBtn.setAttribute("type", "button");
    helpBtn.setAttribute("title", "Open Research Radar — Paper & Ego-Network Visual Guide");
    helpBtn.setAttribute("aria-label", "Research Radar Guide");
    helpBtn.appendChild(mkSvgIcon("help"));
    helpBtn.addEventListener("click", () => {
      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openStudioGuideDialog === "function") {
        AporiaPipelineGuideZotero.openStudioGuideDialog(doc, "research-radar", {
          cssUri: rootURI + "content/pipeline-guide-zotero.css",
          actions: [
            {
              label: "🎛️ Open Command Center",
              accent: true,
              closeOnClick: true,
              onClick: () => openCommandCenterWindow({ parentWin: win, tab: "objectives" }),
            },
          ],
        });
      } else {
        openCommandCenterWindow({ parentWin: win, tab: "objectives", showGuide: true });
      }
    });
    rightCluster.appendChild(helpBtn);

    const pgRadarOrb =
      (win && win.AporiaPipelineGuideZotero) ||
      (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
      Zotero?.AporiaPipelineGuideZotero ||
      null;
    const unifiedRadarOrbTip =
      (pgRadarOrb && pgRadarOrb.ZOTERO_UNIFIED_ORB_TIP) ||
      "Aporia Atelier — Click for Suite Cockpit & Plugins · Right-click for Organon Suite Doctor";
    const aaMark = mk("button", "tpt-zradar-aa-mark");
    aaMark.setAttribute("type", "button");
    aaMark.setAttribute("title", unifiedRadarOrbTip);
    aaMark.setAttribute("aria-label", unifiedRadarOrbTip);
    const onRadarOrb = (ev) => {
      if (ev && ev.defaultPrevented) return;
      const pg = (win && win.AporiaPipelineGuideZotero) || pgRadarOrb || Zotero?.AporiaPipelineGuideZotero;
      if (pg && pg.handleZoteroAporiaOrbActivation) return pg.handleZoteroAporiaOrbActivation(win, doc, aaMark, ev);
      openCommandCenterWindow({ parentWin: win, tab: "cockpit" });
    };
    aaMark.addEventListener("click", onRadarOrb);
    aaMark.addEventListener("contextmenu", onRadarOrb);
    const orbSvg = doc.createElementNS(SVG_NS, "svg");
    orbSvg.setAttribute("viewBox", "0 0 28 28");
    orbSvg.setAttribute("width", "13");
    orbSvg.setAttribute("height", "13");
    orbSvg.setAttribute("aria-hidden", "true");
    const orbArc = doc.createElementNS(SVG_NS, "path");
    orbArc.setAttribute("d", "M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2");
    orbArc.setAttribute("fill", "none");
    orbArc.setAttribute("stroke", isDarkTheme ? "#818cf8" : "#4f46e5");
    orbArc.setAttribute("stroke-width", "1.9");
    orbArc.setAttribute("stroke-linecap", "round");
    const orbSpark = doc.createElementNS(SVG_NS, "circle");
    orbSpark.setAttribute("cx", "22.3");
    orbSpark.setAttribute("cy", "5.7");
    orbSpark.setAttribute("r", "1.6");
    orbSpark.setAttribute("fill", isDarkTheme ? "#c4b5fd" : "#7c3aed");
    const orbApex = doc.createElementNS(SVG_NS, "path");
    orbApex.setAttribute("d", "M 8.6 20.4 L 14 7.0 L 19.4 20.4");
    orbApex.setAttribute("fill", "none");
    orbApex.setAttribute("stroke", isDarkTheme ? "#a78bfa" : "#6d28d9");
    orbApex.setAttribute("stroke-width", "2.05");
    orbApex.setAttribute("stroke-linecap", "round");
    orbApex.setAttribute("stroke-linejoin", "round");
    const orbBar = doc.createElementNS(SVG_NS, "line");
    orbBar.setAttribute("x1", "10.6");
    orbBar.setAttribute("y1", "15.8");
    orbBar.setAttribute("x2", "17.4");
    orbBar.setAttribute("y2", "15.8");
    orbBar.setAttribute("stroke", "#7c3aed");
    orbBar.setAttribute("stroke-width", "1.5");
    orbBar.setAttribute("stroke-linecap", "round");
    const orbNode = doc.createElementNS(SVG_NS, "circle");
    orbNode.setAttribute("cx", "14");
    orbNode.setAttribute("cy", "15.8");
    orbNode.setAttribute("r", "1.8");
    orbNode.setAttribute("fill", "#7c3aed");
    orbNode.setAttribute("stroke", isDarkTheme ? "#e9d5ff" : "#ddd6fe");
    orbNode.setAttribute("stroke-width", "0.9");
    orbSvg.append(orbArc, orbSpark, orbApex, orbBar, orbNode);
    aaMark.appendChild(orbSvg);
    rightCluster.appendChild(aaMark);
    titleRow.appendChild(rightCluster);
    titles.appendChild(titleRow);

    // Row-2 Canonical Zotero Suite Companion Dock (L0 -> L5)
    const radarDockDefs = [
      {
        ok: Boolean(Zotero.LibrarySentinel && typeof Zotero.LibrarySentinel.openWindow === "function"),
        color: isDarkTheme ? "#34d399" : "#047857",
        tip: "L0 · Library Sentinel — Open Hygiene & Citation Chaser",
        path: "M12 2.8L19 5.8v5.8c0 4.6-3.1 7.9-7 9.4-3.9-1.5-7-4.8-7-9.4V5.8L12 2.8z M9.2 12.2l2 2 3.8-4",
        run: () => Zotero.LibrarySentinel.openWindow({ parentWin: win }),
      },
      {
        ok: Boolean(Zotero.TaxonomyNotetaker),
        color: isDarkTheme ? "#f59e0b" : "#d97706",
        tip: "L1 · Taxonomy Note-Taker — Open Nested Tag Tree Explorer",
        path: "M12 3l7 7-8.5 8.5H4v-6.5L12 3z M4 21h16",
        run: () => {
          const api = Zotero.TaxonomyNotetaker.api || Zotero.TaxonomyNotetaker;
          if (api && typeof api.openNestedTagTreeWindow === "function") api.openNestedTagTreeWindow({ win });
          else if (api && typeof api.openDigestForCollectionOrLibrary === "function") api.openDigestForCollectionOrLibrary(null, { win });
        },
      },
      {
        ok: Boolean(Zotero.QualitativeStudio),
        color: isDarkTheme ? "#e879f9" : "#a21caf",
        tip: "L1.5 · Qualitative Studio — Open CAQDAS, Transcripts & REFI-QDA",
        path: "M9 5H2v7l6.29 6.29c.94.94 2.48.94 3.42 0l3.58-3.58c.94-.94.94-2.48 0-3.42L9 5Z M6 9.01V9 M15 5l6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19",
        run: () => {
          const api = Zotero.QualitativeStudio && (Zotero.QualitativeStudio.openWindow ? Zotero.QualitativeStudio : Zotero.QualitativeStudio.api);
          if (api && typeof api.openWindow === "function") api.openWindow({ parentWin: win });
        },
      },
      {
        ok: true,
        color: isDarkTheme ? "#38bdf8" : "#0284c7",
        tip: "Aporia Atelier Command Center",
        path: "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
        run: () => openCommandCenterWindow({ parentWin: win, tab: "objectives" }),
      },
      {
        ok: Boolean(Zotero.TaxonomyConstellation),
        color: isDarkTheme ? "#a78bfa" : "#6d28d9",
        tip: "L3 · Taxonomy Constellation — Open Epistemic Graph",
        path: "M12 3l2.2 5.3L19.5 10.5l-5.3 2.2L12 18l-2.2-5.3L4.5 10.5l5.3-2.2z",
        run: () => {
          const api = Zotero.TaxonomyConstellation.api || Zotero.TaxonomyConstellation;
          if (api && typeof api.openWindow === "function") api.openWindow({ parentWin: win });
          else if (api && typeof api.openConstellationWindow === "function") api.openConstellationWindow(win);
        },
      },
      {
        ok: Boolean(Zotero.EvidenceLoom),
        color: isDarkTheme ? "#fb923c" : "#c2410c",
        tip: "L3.5 · Evidence Loom — Open Manuscript Outliner & R&R Studio",
        path: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z M22 17.65l-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65 M22 12.65l-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65",
        run: () => {
          const api = Zotero.EvidenceLoom && (Zotero.EvidenceLoom.openWindow ? Zotero.EvidenceLoom : Zotero.EvidenceLoom.api);
          if (api && typeof api.openWindow === "function") api.openWindow({ parentWin: win });
        },
      },
      {
        ok: Boolean(Zotero.CitationProvenance),
        color: isDarkTheme ? "#fbbf24" : "#b45309",
        tip: "L4 · Citation Provenance — Open Quote & Retraction Auditor",
        path: "M12 2.8L19 5.8v5.8c0 4.6-3.1 7.9-7 9.4-3.9-1.5-7-4.8-7-9.4V5.8L12 2.8z M12 8.5v4.5 M12 16h.01",
        run: () => {
          const api = Zotero.CitationProvenance.api || Zotero.CitationProvenance;
          if (api && typeof api.openAuditWindow === "function") api.openAuditWindow({ tab: "findings" });
          else if (api && typeof api.openWindow === "function") api.openWindow();
        },
      },
      {
        ok: Boolean(Zotero.AtelierOrganon),
        color: isDarkTheme ? "#c084fc" : "#7e22ce",
        tip: "L5 · Atelier Organon — Open Multi-Model AI Workbench",
        path: "M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19z M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z",
        run: () => {
          const api = Zotero.AtelierOrganon.api || Zotero.AtelierOrganon;
          if (api && typeof api.openWorkbenchWindow === "function") api.openWorkbenchWindow({ parentWin: win });
          else if (api && typeof api.openWindow === "function") api.openWindow(win);
        },
      },
    ].filter((d) => d.ok);
    let radarDockEl = null;
    if (radarDockDefs.length) {
      const dock = mk("div", "tpt-zradar-dock");
      for (const d of radarDockDefs) {
        const b = mk("button", "tpt-zradar-dock-btn");
        b.type = "button";
        b.title = d.tip;
        b.style.color = d.color;
        const sv = doc.createElementNS(SVG_NS, "svg");
        sv.setAttribute("viewBox", "0 0 24 24");
        sv.setAttribute("width", "11");
        sv.setAttribute("height", "11");
        sv.setAttribute("fill", "none");
        sv.setAttribute("stroke", "currentColor");
        sv.setAttribute("stroke-width", "2");
        sv.setAttribute("stroke-linecap", "round");
        sv.setAttribute("stroke-linejoin", "round");
        sv.setAttribute("aria-hidden", "true");
        const pEl = doc.createElementNS(SVG_NS, "path");
        pEl.setAttribute("d", d.path);
        sv.appendChild(pEl);
        b.appendChild(sv);
        b.addEventListener("click", () => { try { d.run(); } catch (_) {} });
        dock.appendChild(b);
      }
      radarDockEl = dock;
      titles.appendChild(dock);
    }

    const objCount = (getResearchProfiles() || []).filter((o) => o && !o.archived && o.enabled !== false).length;
    const packName = resolveActiveStudyPackLabel();
    const packSubBtn = mk("button", "tpt-zradar-sub tpt-zradar-sub-btn", `Pack: ${packName} · ${objCount} Obj`);
    packSubBtn.setAttribute("type", "button");
    packSubBtn.setAttribute(
      "title",
      `Active Study Pack: ${packName} · ${objCount} Research Objective(s) armed — Click to manage in Command Center`
    );
    packSubBtn.addEventListener("click", () => openCommandCenterWindow({ parentWin: win, tab: "objectives" }));
    titles.appendChild(packSubBtn);
    brand.appendChild(titles);
    head.appendChild(brand);
    if (
      radarDockEl &&
      typeof AporiaPipelineGuideZotero !== "undefined" &&
      typeof AporiaPipelineGuideZotero.attachZoteroPaneFloatingAppsBar === "function"
    ) {
      AporiaPipelineGuideZotero.attachZoteroPaneFloatingAppsBar(doc, {
        headEl: head,
        rightClusterEl: rightCluster,
        dockEl: radarDockEl,
        isDark: isDarkTheme,
        accentDark: "#2dd4bf",
        accentLight: "#0f766e",
      });
    }
    root.appendChild(head);

    // Compact Single-Row 8-Lamp L0..L5 Study Chronicle LED Strip (pure CSS status dots, zero bulky black-circle emojis)
    try {
      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function") {
        const pgCore = typeof AporiaPipelineGuideCore !== "undefined" ? AporiaPipelineGuideCore : null;
        const zRt = AporiaPipelineGuideZotero.getZoteroChronicleRuntime(Zotero, pgCore);
        const chron = zRt.getDisplayedChronicle();
        const traffic = zRt.getTrafficLights(chron);
        const chronBar = mk("div", "tpt-zradar-chron");
        const chronTop = mk("div", "tpt-zradar-chron-top");
        chronTop.appendChild(mk("span", "tpt-zradar-kicker", "STUDY CHRONICLE"));
        const studyLbl = mk("span", "tpt-zradar-chron-study", chron.studyName || "Active Research Study");
        studyLbl.setAttribute("title", `Active Study Chronicle: ${chron.studyName || "Active Research Study"}`);
        chronTop.appendChild(studyLbl);
        chronBar.appendChild(chronTop);

        const chronRow = mk("div", "tpt-zradar-chron-row");
        const chronHeadBtn = mk("button", "tpt-zradar-chron-sum");
        chronHeadBtn.type = "button";
        const sumLed = mk("span", "tpt-zradar-led");
        sumLed.style.backgroundColor =
          traffic.overallStatus === "green" ? "#34d399" : traffic.overallStatus === "orange" ? "#fbbf24" : "rgba(148,163,184,0.52)";
        chronHeadBtn.appendChild(sumLed);
        chronHeadBtn.appendChild(doc.createTextNode(`${traffic.completedCount}/${traffic.totalStages}`));
        chronHeadBtn.setAttribute("title", `Study Chronicle: ${chron.studyName} (${traffic.overallLabel}) — click to open Chronicle Library`);
        chronHeadBtn.addEventListener("click", () => openCommandCenterWindow({ parentWin: win, tab: "chronicle" }));
        chronRow.appendChild(chronHeadBtn);
        const lampTrack = mk("div", "tpt-zradar-chron-lamps");
        for (const st of traffic.stages) {
          const stStatus = st.status === "green" ? "is-green" : st.status === "orange" ? "is-orange" : "";
          const lb = mk("button", `tpt-zradar-lamp${stStatus ? " " + stStatus : ""}`);
          lb.type = "button";
          const dot = mk("span", "tpt-zradar-led");
          dot.style.backgroundColor =
            st.status === "green" ? "#34d399" : st.status === "orange" ? "#fbbf24" : "rgba(148,163,184,0.45)";
          lb.appendChild(dot);
          lb.appendChild(doc.createTextNode(st.code));
          lb.setAttribute("title", `${st.code} (${st.statusLabel}): ${st.reasons?.length ? st.reasons.join("; ") : st.headline}`);
          lb.addEventListener("click", () => openCommandCenterWindow({ parentWin: win, tab: "chronicle", focusLevel: st.code }));
          lampTrack.appendChild(lb);
        }
        chronRow.appendChild(lampTrack);
        chronBar.appendChild(chronRow);
        root.appendChild(chronBar);
      }
    } catch (_) {}

    // TARGET Switcher & Pin Bar (1:1 parity with Obsidian Research Radar)
    {
      const isTargetPinned = Boolean(parent && parent.id != null && _zRadarPinnedItemID === parent.id);
      const targetBar = mk("div", `tpt-zradar-target-bar${isTargetPinned ? " is-pinned" : ""}`);
      const targetTag = mk("span", "tpt-zradar-target-tag", "TARGET");
      targetTag.setAttribute(
        "title",
        isTargetPinned
          ? "Target paper is pinned — Research Radar stays locked on this paper while you browse other Zotero items"
          : "Active Target paper — automatically follows your selected Zotero item unless pinned"
      );
      targetBar.appendChild(targetTag);

      const seenIds = new Set();
      const targetOptions = [];
      let activeTargetVal = "";
      const formatOptLabel = (ck, ttl, prefix = "") => {
        const cleanCk = String(ck || "").replace(/^@/, "").trim();
        const shortT = String(ttl || "Untitled Item").trim().slice(0, 52);
        return `${prefix}${cleanCk ? `@${cleanCk} · ` : ""}${shortT}`;
      };
      const addTargetOption = (itemId, label, selected = false) => {
        if (itemId == null || seenIds.has(String(itemId))) return;
        const val = String(itemId);
        seenIds.add(val);
        targetOptions.push({ value: val, label });
        if (selected || !activeTargetVal) activeTargetVal = val;
      };
      if (parent && parent.id != null) {
        const curTitle = snap?.title || safeGetField(parent, "title") || "Selected Item";
        addTargetOption(parent.id, formatOptLabel(snap?.citekey, curTitle), true);
      }
      const rawSelected = body && body._tptRadarRawSelectedItem ? resolveRadarParentItemSync(body._tptRadarRawSelectedItem) : null;
      if (rawSelected && rawSelected.id != null && (!parent || rawSelected.id !== parent.id) && !rawSelected.deleted) {
        const rawT = safeGetField(rawSelected, "title") || "Selected Item";
        addTargetOption(rawSelected.id, formatOptLabel("", rawT, "[Selected] "), false);
      }
      const corpusPool = Array.isArray(lastCorpusSaturationItems) ? lastCorpusSaturationItems : [];
      const sortedPool = corpusPool
        .filter((it) => it && it.id && !seenIds.has(String(it.id)))
        .slice()
        .sort((a, b) => {
          const tRank = (s) => (/tier\s*1/i.test(s || "") ? 0 : /tier\s*2/i.test(s || "") ? 1 : /tier\s*3/i.test(s || "") ? 2 : 3);
          return tRank(a.readingTier) - tRank(b.readingTier);
        });
      for (const it of sortedPool) {
        if (seenIds.size >= 41) break;
        addTargetOption(it.id, formatOptLabel(it.citekey, it.title || it.key), false);
      }
      if (seenIds.size < 12 && Zotero?.Items?.getTopLevel) {
        try {
          const libId = parent?.libraryID || getSelectedLibraryID();
          const topCandidates = win?.ZoteroPane?.getSortedItems ? (win.ZoteroPane.getSortedItems() || []).slice(0, 35) : [];
          for (const cand of topCandidates) {
            if (seenIds.size >= 36) break;
            if (!cand || cand.deleted || (cand.libraryID && libId && cand.libraryID !== libId)) continue;
            if (typeof cand.isRegularItem === "function" && !cand.isRegularItem()) continue;
            addTargetOption(cand.id, formatOptLabel("", safeGetField(cand, "title") || cand.key), false);
          }
        } catch (_) {}
      }
      const switchRadarTargetById = async (rawVal) => {
        const nextId = Number(rawVal);
        if (!Number.isFinite(nextId) || !Zotero?.Items?.get) return;
        const chosen = Zotero.Items.get(nextId);
        if (!chosen || chosen.deleted) return;
        const rawSelParent = body && body._tptRadarRawSelectedItem ? resolveRadarParentItemSync(body._tptRadarRawSelectedItem) : null;
        _zRadarPinnedItemID = rawSelParent && rawSelParent.id === chosen.id ? null : chosen.id;
        try {
          const freshSnap = await buildItemRadarSnapshot(chosen);
          const nextCtx = { doc, body, item: chosen, snap: freshSnap, selectedIdx: 0 };
          body._tptRadarLiveCtx = nextCtx;
          renderZoteroRadarDom(nextCtx);
        } catch (e) {
          logError(e);
        }
      };
      const openRadarTargetBrowser = () => {
        const libID = parent?.libraryID || getSelectedLibraryID();
        return openContextSourcePicker({
          parentWin: win,
          existingKeys: parent?.key ? [parent.key] : [],
          windowTitle: "Research Radar — Target Paper Browser",
          heading: "Research Radar — Browse & Switch Target Paper",
          targetBadgeText: "Research Radar Target",
          attachedBadgeText: "✓ Active Target",
          attachedNoun: "active",
          itemNoun: "paper",
          modal: false,
          onAttachKeys: async (keys) => {
            const firstKey = Array.isArray(keys) ? keys.find(Boolean) : null;
            if (!firstKey) return { added: 0, updated: 0, attachedKeys: [] };
            let chosen = null;
            try {
              const picked = await Zotero.Items.getByLibraryAndKeyAsync(libID, firstKey);
              chosen = picked ? (resolveRadarParentItemSync(picked) || picked) : null;
            } catch (_) {}
            if (!chosen || chosen.deleted) return { added: 0, updated: 0, attachedKeys: [] };
            _zRadarPinnedItemID = chosen.id;
            const freshSnap = await buildItemRadarSnapshot(chosen);
            const nextCtx = { doc, body, item: chosen, snap: freshSnap, selectedIdx: 0 };
            body._tptRadarLiveCtx = nextCtx;
            renderZoteroRadarDom(nextCtx);
            return { added: 1, updated: 0, attachedKeys: [chosen.key] };
          },
        });
      };

      const selWrap = mk("div", "tpt-zradar-target-sel-wrap");
      if (pgZot && typeof pgZot.createZoteroAvionicsSelect === "function") {
        const avioSel = pgZot.createZoteroAvionicsSelect(doc, {
          value: activeTargetVal,
          options: targetOptions.length ? targetOptions : [{ value: "", label: "No target items" }],
          ariaLabel: "Switch Research Radar target paper",
          className: "tpt-zradar-target-sel",
          onChange: (nextVal) => { switchRadarTargetById(nextVal); },
        });
        selWrap.appendChild(avioSel.wrapEl || avioSel);
      } else {
        const curOpt = targetOptions.find((o) => o.value === activeTargetVal) || targetOptions[0];
        const fallbackBtn = mk("button", "tpt-zradar-target-sel", curOpt ? curOpt.label : "Select Target…");
        fallbackBtn.setAttribute("type", "button");
        fallbackBtn.setAttribute("aria-label", "Switch Research Radar target paper");
        fallbackBtn.addEventListener("click", openRadarTargetBrowser);
        selWrap.appendChild(fallbackBtn);
      }
      targetBar.appendChild(selWrap);

      const browseBtn = mk("button", "tpt-zradar-pin-btn tpt-zradar-browse-btn");
      browseBtn.setAttribute("type", "button");
      browseBtn.setAttribute("aria-label", "Browse Zotero collections and items for Target paper");
      browseBtn.setAttribute("title", "Browse Zotero Collections & Library to pick & pin a Target paper");
      browseBtn.appendChild(mkSvgIcon("browse"));
      browseBtn.addEventListener("click", openRadarTargetBrowser);
      targetBar.appendChild(browseBtn);

      const pinBtn = mk("button", `tpt-zradar-pin-btn${isTargetPinned ? " is-active" : ""}`);
      pinBtn.setAttribute("type", "button");
      pinBtn.setAttribute("aria-pressed", isTargetPinned ? "true" : "false");
      pinBtn.setAttribute(
        "title",
        isTargetPinned
          ? "Target pinned — click to unpin so Research Radar follows your selected Zotero item again"
          : "Pin Target paper — lock Research Radar on this paper while browsing other Zotero items"
      );
      pinBtn.appendChild(mkSvgIcon("pin"));
      pinBtn.addEventListener("click", async () => {
        if (!parent || parent.id == null) return;
        if (isTargetPinned) {
          _zRadarPinnedItemID = null;
          const fallbackItem = (body && body._tptRadarRawSelectedItem && !body._tptRadarRawSelectedItem.deleted)
            ? body._tptRadarRawSelectedItem
            : parent;
          try {
            const freshSnap = await buildItemRadarSnapshot(fallbackItem);
            const nextCtx = { doc, body, item: fallbackItem, snap: freshSnap, selectedIdx: 0 };
            body._tptRadarLiveCtx = nextCtx;
            renderZoteroRadarDom(nextCtx);
          } catch (e) {
            logError(e);
          }
        } else {
          _zRadarPinnedItemID = parent.id;
          renderZoteroRadarDom({ doc, body, item: parent, snap, selectedIdx });
        }
      });
      targetBar.appendChild(pinBtn);
      root.appendChild(targetBar);
    }

    // Compact target title + author/year header when inspecting or pinned
    if (snap?.title || snap?.authorByline) {
      const docHead = mk("div", "tpt-zradar-doc-head");
      if (snap?.title) {
        const dt = mk("div", "tpt-zradar-doc-title", snap.title);
        dt.setAttribute("title", snap.title);
        docHead.appendChild(dt);
      }
      if (snap?.authorByline) {
        docHead.appendChild(mk("div", "tpt-zradar-doc-byline", snap.authorByline));
      }
      root.appendChild(docHead);
    }

    const renderTierQuickGroup = (hostPills) => {
      if (!parent || typeof parent.getTags !== "function" || typeof parent.addTag !== "function") return;
      let curTags = [];
      try {
        curTags = (parent.getTags() || []).map((t) => String(typeof t === "string" ? t : t.tag || "").toLowerCase());
      } catch (_) {}
      const activeTier = curTags.includes("#triage-tier-1") || snap?.tierKey === "tier1"
        ? "tier1"
        : curTags.includes("#triage-tier-2") || snap?.tierKey === "tier2"
        ? "tier2"
        : curTags.includes("#triage-tier-3") || snap?.tierKey === "tier3"
        ? "tier3"
        : "";
      const grp = mk("span", "tpt-zradar-tier-group");
      for (const [tKey, tLbl, tTag, tTip] of [
        ["tier1", "Full", "#triage-tier-1", "Designate PRISMA Tier 1 — Full Read"],
        ["tier2", "Skim", "#triage-tier-2", "Designate PRISMA Tier 2 — Targeted Skim"],
        ["tier3", "Park", "#triage-tier-3", "Designate PRISMA Tier 3 — Park / Background"],
      ]) {
        const tb = mk("button", "tpt-zradar-tier-btn" + (activeTier === tKey ? " is-active" : ""), tLbl);
        tb.type = "button";
        tb.setAttribute("aria-pressed", activeTier === tKey ? "true" : "false");
        tb.disabled = !canWrite;
        tb.title = canWrite ? tTip : (caps?.readOnlyTooltip || "Read-only library");
        tb.addEventListener("click", async () => {
          if (!canWrite) return;
          try {
            for (const oldT of ["#triage-tier-1", "#triage-tier-2", "#triage-tier-3"]) {
              if (typeof parent.removeTag === "function") parent.removeTag(oldT);
            }
            if (activeTier !== tKey) parent.addTag(tTag);
            if (typeof parent.saveTx === "function") await parent.saveTx();
            const freshSnap = await buildItemRadarSnapshot(item);
            renderZoteroRadarDom({ doc, body, item, snap: freshSnap, selectedIdx: 0 });
          } catch (e) {
            logError(e);
          }
        });
        grp.appendChild(tb);
      }
      hostPills.appendChild(grp);
    };

    const makeCcGridSvg = () => {
      const sv = doc.createElementNS(SVG_NS, "svg");
      sv.setAttribute("viewBox", "0 0 24 24");
      sv.setAttribute("width", "11");
      sv.setAttribute("height", "11");
      sv.setAttribute("fill", "none");
      sv.setAttribute("stroke", isDarkTheme ? "#38bdf8" : "#0284c7");
      sv.setAttribute("stroke-width", "2.1");
      sv.setAttribute("stroke-linecap", "round");
      sv.setAttribute("stroke-linejoin", "round");
      sv.setAttribute("aria-hidden", "true");
      const p = doc.createElementNS(SVG_NS, "path");
      p.setAttribute("d", "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z");
      sv.appendChild(p);
      return sv;
    };

    if (!snap || !snap.isTriaged) {
      const dossierBezel = mk("div", "tpt-zradar-bezel");
      dossierBezel.appendChild(mk("div", "tpt-zradar-kicker", "PRE-FLIGHT DOSSIER"));
      const leftPills = mk("div", "tpt-zradar-pills");
      leftPills.appendChild(mk("span", "tpt-zradar-badge", "Untriaged"));
      if (snap?.citekey) {
        const ckRaw = String(snap.citekey).replace(/^@/, "");
        const ckBtn = mk("button", "tpt-zradar-badge is-mono", "@" + ckRaw);
        ckBtn.type = "button";
        ckBtn.style.cursor = "pointer";
        ckBtn.title = "Click to copy [@" + ckRaw + "]";
        ckBtn.addEventListener("click", () => {
          if (copyZoteroRadarText("[@" + ckRaw + "]")) ckBtn.textContent = "✓ @" + ckRaw;
        });
        leftPills.appendChild(ckBtn);
      }
      renderTierQuickGroup(leftPills);
      if (caps && caps.isGroup && !canWrite) {
        leftPills.appendChild(mk("span", "tpt-zradar-badge is-warn", "🔒 Read-Only Group"));
      }
      dossierBezel.appendChild(leftPills);

      const dossierActs = mk("div", "tpt-zradar-dossier-acts");
      const btnTriage = mkRadarBtn("tpt-zradar-btn is-cta", "▶ Triage This Paper");
      btnTriage.disabled = !canWrite;
      if (!canWrite && caps?.readOnlyTooltip) btnTriage.title = caps.readOnlyTooltip;
      btnTriage.addEventListener("click", async () => {
        const att = await resolveRadarPdfAttachment(item);
        if (!att) {
          Services.prompt.alert(win, "Taxonomy Triage", "No PDF attachment found on this item.");
          return;
        }
        openSinglePdfWorkspace(att).catch(logError);
      });
      dossierActs.appendChild(btnTriage);

      const btnCc = mkRadarBtn("tpt-zradar-btn", "Command Center", makeCcGridSvg());
      btnCc.title = "Aporia Atelier Command Center";
      btnCc.addEventListener("click", () => openCommandCenterWindow({ parentWin: win, tab: "objectives" }));
      dossierActs.appendChild(btnCc);
      dossierBezel.appendChild(dossierActs);

      dossierBezel.appendChild(
        mk(
          "div",
          "tpt-zradar-muted",
          canWrite
            ? "No Taxonomy Triage passes or mapped highlights detected on this item yet."
            : caps.readOnlyTooltip || "Read-only Group Library — triage writes disabled cleanly."
        )
      );
      root.appendChild(dossierBezel);
      if (snap?.objectiveAlignments?.length > 0) {
        const preCard = mk("div", "tpt-zradar-bezel");
        preCard.appendChild(mk("div", "tpt-zradar-kicker", "PRE-TRIAGE OBJECTIVE MATCH"));
        const preRow = mk("div", "tpt-zradar-obj-list");
        for (const oa of snap.objectiveAlignments.slice(0, 4)) {
          const chip = mk("button", "tpt-zradar-obj");
          chip.type = "button";
          const left = mk("span", "tpt-zradar-obj-left");
          const dot = mk("span", "", "●");
          dot.style.color = oa.color || "#FFD400";
          left.appendChild(dot);
          left.appendChild(mk("span", "tpt-zradar-obj-name", oa.name));
          chip.appendChild(left);
          chip.appendChild(mk("span", "tpt-zradar-obj-pct", `${oa.scorePct}%`));
          chip.title = `${oa.name} (${oa.scorePct}%)`;
          chip.addEventListener("click", () => {
            openCommandCenterWindow({ parentWin: win, tab: "objectives", filterQuery: oa.name });
          });
          preRow.appendChild(chip);
        }
        preCard.appendChild(preRow);
        root.appendChild(preCard);
      }
      body.appendChild(root);
      return;
    }

    // Header pills: PRISMA tier + 1-click Tier selector + Citekey + Run/Highlights badge + Quotes + Audit Health + Drift + RO
    const pills = mk("div", "tpt-zradar-pills");
    if (snap.readingTier) {
      const tc = snap.tierKey === "tier1" ? "is-rose" : snap.tierKey === "tier2" ? "is-amber" : "is-emerald";
      pills.appendChild(mk("span", `tpt-zradar-badge ${tc}`, snap.readingTier));
    }
    renderTierQuickGroup(pills);
    if (snap.citekey) {
      const ckRaw = String(snap.citekey).replace(/^@/, "");
      const ckBtn = mk("button", "tpt-zradar-badge is-mono", "@" + ckRaw);
      ckBtn.type = "button";
      ckBtn.style.cursor = "pointer";
      ckBtn.title = "Click to copy [@" + ckRaw + "]";
      ckBtn.addEventListener("click", () => {
        if (copyZoteroRadarText("[@" + ckRaw + "]")) ckBtn.textContent = "✓ @" + ckRaw;
      });
      pills.appendChild(ckBtn);
    }
    if (snap.triageOrigin === "highlights" && !snap.runCount) {
      pills.appendChild(mk("span", "tpt-zradar-badge is-sky", "🎨 Highlights Only"));
    } else {
      const runTxt =
        snap.runCount > 1
          ? `${snap.latestRunVersion || `v${snap.runCount}`} · ${snap.runCount} runs`
          : snap.latestRunBadge || "v1";
      pills.appendChild(mk("span", "tpt-zradar-badge is-violet", runTxt));
    }
    pills.appendChild(mk("span", "tpt-zradar-badge", `${snap.verifiedCount} quotes`));
    if (snap.auditHealthState === "healthy" || snap.auditHealthState === "warn") {
      const aBtn = mk(
        "button",
        `tpt-zradar-badge ${snap.auditHealthState === "healthy" ? "is-emerald" : "is-amber"}`,
        snap.auditHealthState === "healthy" ? "🛡️ Healthy" : "⚠️ Audit Review"
      );
      aBtn.type = "button";
      aBtn.title = "Open Citation Provenance (Layer 4) to verify quotes & citations";
      aBtn.addEventListener("click", () => {
        const cp = Zotero.CitationProvenance || (Zotero.ResearcherSuiteRegistry && typeof Zotero.ResearcherSuiteRegistry.getPlugin === "function" ? Zotero.ResearcherSuiteRegistry.getPlugin("zotero-citation-provenance") : null);
        const openAudit = cp && (cp.api?.openAuditWindow || cp.openAuditWindow);
        const openWin = cp && (cp.api?.openWindow || cp.openWindow);
        if (openAudit) {
          openAudit.call(cp.api || cp, { itemID: item && item.id ? item.id : undefined, title: snap.title || "" });
        } else if (openWin) {
          openWin.call(cp.api || cp);
        }
      });
      pills.appendChild(aBtn);
    }
    if (snap.objectiveDriftWarning?.drifted) {
      const dBadge = mk("span", "tpt-zradar-badge is-amber", "⚠️ Objective updated");
      dBadge.title = snap.objectiveDriftWarning.reason || "";
      pills.appendChild(dBadge);
    }
    if (caps && caps.isGroup && !canWrite) {
      pills.appendChild(mk("span", "tpt-zradar-badge is-warn", "🔒 Read-Only"));
    }
    root.appendChild(pills);

    // Interactive Suite Coverage Mini-Strip (SUM · VB · NLM · CON — 1:1 parity with Obsidian Research Radar)
    if (snap.coverage) {
      const cov = mk("div", "tpt-zradar-cov");
      const mkCovBtn = (lbl, cls, tip, onClick) => {
        const b = mk("button", `tpt-zradar-cov-pill${cls}`, lbl);
        b.type = "button";
        b.title = tip;
        b.addEventListener("click", onClick);
        cov.appendChild(b);
      };
      mkCovBtn(
        "SUM",
        snap.coverage.summary ? " is-ok" : "",
        snap.coverage.summary ? "AI Taxonomy Summary detected — click to inspect in Command Center" : "No AI Summary yet — click to triage PDF",
        async () => {
          if (snap.coverage.summary) {
            openCommandCenterWindow({ parentWin: win, tab: "assets" });
          } else if (canWrite) {
            const att = await resolveRadarPdfAttachment(item);
            if (att) openSinglePdfWorkspace(att).catch(logError);
          }
        }
      );
      mkCovBtn(
        "VB",
        snap.coverage.visualBook ? " is-ok" : "",
        snap.coverage.visualBook ? "Visual Book ready — click to inspect in Command Center Assets" : "Open Command Center Assets / Visual Books",
        () => openCommandCenterWindow({ parentWin: win, tab: "assets" })
      );
      const nlmCls = snap.coverage.notebookLM ? " is-ok" : snap.coverage.notebookLMStale ? " is-warn" : "";
      mkCovBtn(
        "NLM",
        nlmCls,
        snap.coverage.notebookLM ? "Synced with NotebookLM Ledger" : snap.coverage.notebookLMStale ? "Modified since last NotebookLM sync — delta ready" : "Open NotebookLM Sync in Command Center",
        () => openCommandCenterWindow({ parentWin: win, tab: "notebooklm" })
      );
      mkCovBtn(
        "CON",
        snap.coverage.constellation ? " is-ok" : "",
        "Expand paper in Taxonomy Constellation (Layer 3)",
        () => {
          const tc = Zotero.TaxonomyConstellation && (Zotero.TaxonomyConstellation.api || Zotero.TaxonomyConstellation);
          if (tc && typeof tc.openWindow === "function") tc.openWindow({ parentWin: win, focusKey: parent?.key || "" });
          else if (tc && typeof tc.openConstellationWindow === "function") tc.openConstellationWindow(win);
          else openCommandCenterWindow({ parentWin: win, tab: "saturation" });
        }
      );
      root.appendChild(cov);
    }

    // Collapsible Thesis / Methods / Open Gaps
    if (snap.thesis || snap.methods || snap.openGaps) {
      const brief = mk("div", "tpt-zradar-brief");
      const bBody = mk("div");
      bBody.style.display = "none";
      const bToggle = mk("button", "tpt-zradar-brief-btn", "▸ Thesis, Methods & Gaps");
      bToggle.type = "button";
      bToggle.addEventListener("click", () => {
        const open = bBody.style.display === "none";
        bBody.style.display = open ? "flex" : "none";
        bBody.style.flexDirection = "column";
        bBody.style.gap = "3px";
        bToggle.textContent = `${open ? "▾" : "▸"} Thesis, Methods & Gaps`;
      });
      if (snap.thesis) {
        const r = mk("div", "tpt-zradar-brief-row");
        r.appendChild(mk("strong", "", "Thesis: "));
        r.appendChild(doc.createTextNode(snap.thesis));
        bBody.appendChild(r);
      }
      if (snap.methods) {
        const r = mk("div", "tpt-zradar-brief-row");
        r.appendChild(mk("strong", "", "Methods: "));
        r.appendChild(doc.createTextNode(snap.methods));
        bBody.appendChild(r);
      }
      if (snap.openGaps) {
        const r = mk("div", "tpt-zradar-brief-row");
        r.appendChild(mk("strong", "", "Open Gaps: "));
        r.appendChild(doc.createTextNode(snap.openGaps));
        bBody.appendChild(r);
      }
      brief.appendChild(bToggle);
      brief.appendChild(bBody);
      root.appendChild(brief);
    }

    // Interactive Proportional 9-Color Highlight Ribbon + Quote Drawer
    let selectedSlotNum = null;
    const ribbonWrap = mk("div");
    ribbonWrap.style.display = "flex";
    ribbonWrap.style.flexDirection = "column";
    ribbonWrap.style.gap = "5px";
    const drawerHost = mk("div");
    const paintRibbon = () => {
      while (ribbonWrap.firstChild) ribbonWrap.removeChild(ribbonWrap.firstChild);
      while (drawerHost.firstChild) drawerHost.removeChild(drawerHost.firstChild);
      if (snap.slotTotal <= 0) return;
      const rib = mk("div", "tpt-zradar-ribbon");
      for (const sb of snap.slotBreakdown) {
        if (!sb.count) continue;
        const isSel = selectedSlotNum === sb.num;
        const seg = mk("button", `tpt-zradar-seg${selectedSlotNum && !isSel ? " is-dimmed" : ""}`);
        seg.type = "button";
        seg.style.flex = `${sb.count} 1 0%`;
        seg.style.backgroundColor = sb.hex;
        seg.title = `Slot ${sb.num} · ${sb.name}: ${sb.count} (${sb.pct}%) — click to inspect quotes`;
        seg.addEventListener("click", () => {
          selectedSlotNum = isSel ? null : sb.num;
          paintRibbon();
        });
        rib.appendChild(seg);
      }
      ribbonWrap.appendChild(rib);
      const slotChips = mk("div", "tpt-zradar-slot-chips");
      for (const sb of snap.slotBreakdown) {
        if (!sb.count) continue;
        const isSel = selectedSlotNum === sb.num;
        const chip = mk("button", `tpt-zradar-slot-chip${isSel ? " is-selected" : ""}`);
        chip.type = "button";
        chip.setAttribute("aria-pressed", isSel ? "true" : "false");
        const dot = mk("span", "", "●");
        dot.style.color = sb.hex;
        chip.appendChild(dot);
        chip.appendChild(doc.createTextNode(`${sb.num} (${sb.count})`));
        chip.title = `Slot ${sb.num} · ${sb.name} — click to ${isSel ? "hide" : "view"} passages`;
        chip.addEventListener("click", () => {
          selectedSlotNum = isSel ? null : sb.num;
          paintRibbon();
        });
        slotChips.appendChild(chip);
      }
      ribbonWrap.appendChild(slotChips);
      if (selectedSlotNum) {
        const sb = snap.slotBreakdown.find((x) => x.num === selectedSlotNum);
        const quotes = (snap.highlights || []).filter((h) => String(h.slot) === String(selectedSlotNum));
        if (sb) {
          const dr = mk("div", "tpt-zradar-drawer");
          dr.style.borderLeftColor = sb.hex || "#38BDF8";
          const dh = mk("div", "tpt-zradar-mhead");
          dh.appendChild(mk("span", "", `Slot ${sb.num} · ${sb.name} (${sb.count})`));
          const closeB = mk("button", "tpt-zradar-btn is-sm", "×");
          closeB.type = "button";
          closeB.addEventListener("click", () => {
            selectedSlotNum = null;
            paintRibbon();
          });
          dh.appendChild(closeB);
          dr.appendChild(dh);
          for (const q of quotes.slice(0, 10)) {
            const qi = mk("div", "tpt-zradar-qitem");
            qi.appendChild(mk("div", "tpt-zradar-mquote", q.text));
            const qm = mk("div", "tpt-zradar-qmeta");
            const ql = mk("div", "tpt-zradar-pills");
            if (q.pageLabel) ql.appendChild(mk("span", "tpt-zradar-badge is-mono", `p. ${q.pageLabel}`));
            ql.appendChild(mk("span", `tpt-zradar-badge${q.origin === "ai" ? " is-violet" : ""}`, q.origin === "ai" ? "AI" : "Manual"));
            qm.appendChild(ql);
            const cpBtn = mk("button", "tpt-zradar-btn is-sm", "📋 Copy");
            cpBtn.type = "button";
            cpBtn.addEventListener("click", () => {
              const txt =
                typeof CommandCenterCore.formatRadarQuoteCitation === "function"
                  ? CommandCenterCore.formatRadarQuoteCitation(q, snap)
                  : `> "${q.text}"`;
              if (copyZoteroRadarText(txt)) cpBtn.textContent = "✓ Copied";
            });
            qm.appendChild(cpBtn);
            qi.appendChild(qm);
            dr.appendChild(qi);
          }
          drawerHost.appendChild(dr);
        }
      }
      ribbonWrap.appendChild(drawerHost);
    };
    if (snap.slotTotal > 0) {
      paintRibbon();
      root.appendChild(ribbonWrap);
    }

    // Objective Alignment Chips + Collapsible 9-Slot × Objective Chromatic Matrix SVG (Obsidian Parity)
    if (snap.objectiveAlignments.length > 0) {
      let showMatrix = false;
      const objHead = mk("div", "tpt-zradar-mhead");
      objHead.appendChild(mk("span", "tpt-zradar-kicker", "ARMED OBJECTIVE ALIGNMENT"));
      const matHost = mk("div");
      if (typeof CommandCenterCore.computeNineSlotObjectiveMatrix === "function" && snap.slotTotal > 0) {
        const matBtn = mk("button", "tpt-zradar-badge is-sky", "▸ 9-Slot Matrix");
        matBtn.type = "button";
        matBtn.setAttribute("aria-pressed", "false");
        matBtn.style.cursor = "pointer";
        matBtn.title = "Toggle 9-Slot × Multi-Objective Chromatic Alignment SVG Matrix";
        matBtn.addEventListener("click", () => {
          showMatrix = !showMatrix;
          matBtn.setAttribute("aria-pressed", showMatrix ? "true" : "false");
          matBtn.textContent = showMatrix ? "▾ 9-Slot Matrix" : "▸ 9-Slot Matrix";
          while (matHost.firstChild) matHost.removeChild(matHost.firstChild);
          if (showMatrix) {
            try {
              const allQuotes = Array.isArray(snap.highlights) ? snap.highlights : (Array.isArray(snap.quotes) ? snap.quotes : []);
              const activeProfs = (getResearchProfiles() || []).filter((p) => p && !p.archived && p.enabled !== false);
              const tax = typeof resolveTaxonomy === "function" ? resolveTaxonomy() : null;
              const mat = CommandCenterCore.computeNineSlotObjectiveMatrix(allQuotes, tax, activeProfs);
              const svgStr = CommandCenterCore.renderChromaticObjectiveMatrixSVG(mat, {
                theme: isDarkTheme ? "dark" : "light",
                title: "9-Slot × Objective Chromatic Alignment",
              });
              const box = mk("div", "tpt-zradar-svg");
              const parsed = createSafeDOMParser(doc, win).parseFromString(svgStr, "image/svg+xml");
              if (parsed?.documentElement && parsed.documentElement.localName === "svg") {
                box.appendChild(doc.importNode(parsed.documentElement, true));
                matHost.appendChild(box);
                if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.enhanceZoteroChartStage === "function") {
                  AporiaPipelineGuideZotero.enhanceZoteroChartStage(doc, box, {
                    title: "9-Slot × Objective Chromatic Alignment",
                    stageId: "l2",
                    getSvgForTheme: (th) =>
                      CommandCenterCore.renderChromaticObjectiveMatrixSVG(mat, {
                        theme: th === "light" ? "light" : "dark",
                        title: "9-Slot × Objective Chromatic Alignment",
                      }),
                  });
                }
              }
            } catch (_) {}
          }
        });
        objHead.appendChild(matBtn);
      }
      root.appendChild(objHead);
      const objRow = mk("div", "tpt-zradar-obj-list");
      for (const oa of snap.objectiveAlignments.slice(0, 4)) {
        const chip = mk("button", "tpt-zradar-obj");
        chip.type = "button";
        const left = mk("span", "tpt-zradar-obj-left");
        const dot = mk("span", "", "●");
        dot.style.color = oa.color || "#FFD400";
        left.appendChild(dot);
        left.appendChild(mk("span", "tpt-zradar-obj-name", oa.name));
        chip.appendChild(left);
        chip.appendChild(mk("span", "tpt-zradar-obj-pct", `${oa.scorePct}%`));
        chip.title = oa.matchedLenses.length
          ? `${oa.name} (${oa.scorePct}%) — Matched lenses: ${oa.matchedLenses.join(", ")}`
          : `${oa.name} — Objective alignment ${oa.scorePct}%`;
        chip.addEventListener("click", () => {
          openCommandCenterWindow({ parentWin: win, tab: "objectives", filterQuery: oa.name });
        });
        objRow.appendChild(chip);
      }
      root.appendChild(objRow);
      if (typeof matHost !== "undefined") root.appendChild(matHost);
    }

    // Interactive Mini Ego-Constellation SVG with Edge Filters, Stepper & Copy Pair
    const isDark = isDarkTheme;
    const allNeighbors = Array.isArray(snap.allEgoNeighbors) && snap.allEgoNeighbors.length
      ? snap.allEgoNeighbors
      : snap.egoNeighbors || [];
    let curFilter = "all";
    let showAll = false;
    const filterHost = mk("div", "tpt-zradar-filters");
    const svgWrap = mk("div", "tpt-zradar-svg");
    const microHost = mk("div");
    let curSel = Math.max(0, Math.min(Math.max(0, allNeighbors.length - 1), selectedIdx));

    const getFiltered = () => {
      const cap = showAll ? 8 : 5;
      if (curFilter === "all") return allNeighbors.slice(0, cap);
      const def = ZRADAR_EDGE_FILTERS.find((d) => d.key === curFilter);
      if (!def || !def.matchKinds) return allNeighbors.slice(0, cap);
      return allNeighbors.filter((nb) => nb && def.matchKinds.includes(nb.kind)).slice(0, 8);
    };

    const paintFilters = () => {
      while (filterHost.firstChild) filterHost.removeChild(filterHost.firstChild);
      const activeDefs = ZRADAR_EDGE_FILTERS.filter(
        (d) => d.key !== "all" && allNeighbors.some((nb) => nb && d.matchKinds.includes(nb.kind))
      );
      if (activeDefs.length < 2 && allNeighbors.length <= 5) return;
      if (activeDefs.length >= 2) {
        const addPill = (def, cnt) => {
          const isAct = curFilter === def.key;
          const b = mk("button", `tpt-zradar-fpill${isAct ? " is-active" : ""}`);
          b.type = "button";
          b.setAttribute("aria-pressed", isAct ? "true" : "false");
          if (def.key !== "all") {
            const dt = mk("span", "", "●");
            dt.style.color = def.color;
            b.appendChild(dt);
          }
          b.appendChild(doc.createTextNode(`${def.label} (${cnt})`));
          b.addEventListener("click", () => {
            curFilter = def.key;
            curSel = 0;
            paintFilters();
            paintEgo();
          });
          filterHost.appendChild(b);
        };
        addPill(ZRADAR_EDGE_FILTERS[0], allNeighbors.length);
        for (const def of activeDefs) {
          addPill(def, allNeighbors.filter((nb) => nb && def.matchKinds.includes(nb.kind)).length);
        }
      }
      if (curFilter === "all" && allNeighbors.length > 5) {
        const capCount = Math.min(8, allNeighbors.length);
        const toggleBtn = mk(
          "button",
          `tpt-zradar-fpill${showAll ? " is-active" : ""}`,
          showAll ? `Top 5` : `Show All (${capCount})`
        );
        toggleBtn.type = "button";
        toggleBtn.setAttribute("aria-pressed", showAll ? "true" : "false");
        toggleBtn.title = showAll ? "Show top 5 neighbors" : `Expand ring to show up to ${capCount} neighbors`;
        toggleBtn.addEventListener("click", () => {
          showAll = !showAll;
          curSel = 0;
          paintFilters();
          paintEgo();
        });
        filterHost.appendChild(toggleBtn);
      }
    };

    const paintEgo = () => {
      while (svgWrap.firstChild) svgWrap.removeChild(svgWrap.firstChild);
      while (microHost.firstChild) microHost.removeChild(microHost.firstChild);
      const neighbors = getFiltered();
      if (curSel >= neighbors.length) curSel = 0;
      const svgRes = CommandCenterCore.renderMiniEgoConstellationSVG(snap, {
        width: 268,
        height: neighbors.length > 5 ? 196 : 174,
        selectedIndex: curSel,
        theme: isDark ? "dark" : "light",
        neighborsOverride: neighbors,
        maxVisible: Math.max(5, neighbors.length),
      });
      try {
        const parser = createSafeDOMParser(doc, win);
        const parsed = parser ? parser.parseFromString(svgRes.svg, "image/svg+xml") : null;
        const svgEl = parsed && parsed.documentElement;
        if (svgEl && svgEl.nodeName && svgEl.nodeName.toLowerCase() === "svg") {
          const imported = doc.importNode(svgEl, true);
          const onSelectNode = (ev) => {
            const hit = ev.target && typeof ev.target.closest === "function"
              ? ev.target.closest("[data-neighbor-index]")
              : null;
            if (!hit) return;
            const idx = Number(hit.getAttribute("data-neighbor-index"));
            if (Number.isFinite(idx) && idx >= 0 && idx < neighbors.length && idx !== curSel) {
              curSel = idx;
              paintEgo();
            }
          };
          imported.addEventListener("click", onSelectNode);
          imported.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              onSelectNode(ev);
            } else if (ev.key === "ArrowRight" && neighbors.length > 1) {
              ev.preventDefault();
              curSel = (curSel + 1) % neighbors.length;
              paintEgo();
            } else if (ev.key === "ArrowLeft" && neighbors.length > 1) {
              ev.preventDefault();
              curSel = (curSel - 1 + neighbors.length) % neighbors.length;
              paintEgo();
            }
          });
          const egoInner = mk("div", "tpt-zradar-svg-stage");
          egoInner.appendChild(imported);
          svgWrap.appendChild(egoInner);
          if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.enhanceZoteroChartStage === "function") {
            const egoH = neighbors.length > 5 ? 196 : 174;
            const egoMaxV = Math.max(5, neighbors.length);
            const selSnap = curSel;
            AporiaPipelineGuideZotero.enhanceZoteroChartStage(doc, egoInner, {
              title: `Ego Constellation — ${snap.title || snap.citekey || "Active Paper"}`,
              stageId: "l2",
              getSvgForTheme: (th) =>
                CommandCenterCore.renderMiniEgoConstellationSVG(snap, {
                  width: 268,
                  height: egoH,
                  selectedIndex: selSnap,
                  theme: th === "light" ? "light" : "dark",
                  neighborsOverride: neighbors,
                  maxVisible: egoMaxV,
                }).svg,
            });
          }
        }
      } catch (_) {}

      const nb = neighbors[curSel];
      if (nb) {
        const micro = mk("div", "tpt-zradar-micro");
        micro.style.borderLeftColor = nb.color || "#38BDF8";
        const mh = mk("div", "tpt-zradar-mhead");
        const ml = mk("span", "", `${nb.edgeType || "Neighbor"}${Number(nb.score) > 0 ? ` · ${Math.round(Number(nb.score) * 100)}%` : ""}`);
        mh.appendChild(ml);
        const nk = mk("span", "", nb.label || nb.citekey || nb.title);
        nk.style.color = nb.color || "#38BDF8";
        mh.appendChild(nk);
        micro.appendChild(mh);
        if (neighbors.length > 1) {
          const nav = mk("div", "tpt-zradar-mnav");
          const prevB = mk("button", "tpt-zradar-btn is-sm", "‹");
          prevB.type = "button";
          prevB.addEventListener("click", () => {
            curSel = (curSel - 1 + neighbors.length) % neighbors.length;
            paintEgo();
          });
          const nextB = mk("button", "tpt-zradar-btn is-sm", "›");
          nextB.type = "button";
          nextB.addEventListener("click", () => {
            curSel = (curSel + 1) % neighbors.length;
            paintEgo();
          });
          nav.appendChild(prevB);
          nav.appendChild(mk("span", "", `${curSel + 1} / ${neighbors.length}`));
          nav.appendChild(nextB);
          micro.appendChild(nav);
        }
        if (nb.pivot || nb.summary) {
          micro.appendChild(mk("div", "tpt-zradar-pivot", nb.pivot ? `Pivot: ${nb.pivot}` : nb.summary));
        }
        if (nb.quoteActive) {
          const qa = mk("div", "tpt-zradar-mquote");
          const st = mk("strong", "", "Active: ");
          qa.appendChild(st);
          qa.appendChild(doc.createTextNode(nb.quoteActive));
          micro.appendChild(qa);
        }
        if (nb.quoteNeighbor) {
          const qb = mk("div", "tpt-zradar-mquote");
          const st = mk("strong", "", "Neighbor: ");
          qb.appendChild(st);
          qb.appendChild(doc.createTextNode(nb.quoteNeighbor));
          micro.appendChild(qb);
        }
        const nbActs = mk("div", "tpt-zradar-acts");
        if (nb.itemKey) {
          const jumpBtn = mk("button", "tpt-zradar-btn is-sm", "↗ Select Neighbor");
          jumpBtn.type = "button";
          jumpBtn.addEventListener("click", async () => {
            try {
              const target = await Zotero.Items.getByLibraryAndKeyAsync(parent.libraryID, nb.itemKey);
              if (target && win?.ZoteroPane?.selectItem) {
                await win.ZoteroPane.selectItem(target.id);
              }
            } catch (e) {
              logError(e);
            }
          });
          nbActs.appendChild(jumpBtn);
        }
        const pairBtn = mk("button", "tpt-zradar-btn is-sm", "📋 Copy Pair");
        pairBtn.type = "button";
        pairBtn.addEventListener("click", () => {
          const md =
            typeof CommandCenterCore.formatRadarNeighborComparisonMD === "function"
              ? CommandCenterCore.formatRadarNeighborComparisonMD(snap, nb)
              : `**${nb.edgeType || "Neighbor"}:** ${snap.displayLabel} ↔ ${nb.label}`;
          if (copyZoteroRadarText(md)) pairBtn.textContent = "✓ Copied";
        });
        nbActs.appendChild(pairBtn);
        micro.appendChild(nbActs);
        microHost.appendChild(micro);
      }
    };
    paintFilters();
    paintEgo();
    root.appendChild(filterHost);
    root.appendChild(svgWrap);
    root.appendChild(microHost);

    // 1-Click Suite Action Strip
    const acts = mk("div", "tpt-zradar-acts");
    const resynthInitialLbl = snap.objectiveDriftWarning?.drifted ? "🔄 Re-Synth · Drift" : "🔄 Re-Synth";
    const btnResynth = mkRadarBtn("tpt-zradar-btn", resynthInitialLbl);
    btnResynth.disabled = !canWrite;
    if (!canWrite && caps?.readOnlyTooltip) btnResynth.title = caps.readOnlyTooltip;
    btnResynth.addEventListener("click", async () => {
      if (btnResynth.disabled) return;
      btnResynth.disabled = true;
      btnResynth._setLabel("⏳ Re-Synth…");
      try {
        const att = await resolveRadarPdfAttachment(item);
        if (!att) {
          Services.prompt.alert(win, "Surgical Pass-2 Re-Synthesis", "No PDF attachment found for this item.");
          return;
        }
        const res = await runSurgicalPass2ResynthesisForItem(att);
        const ver = res && res.entry && res.entry.version ? res.entry.version : "updated";
        notifyCommandCenterChanged("radar-pass2-resynthesis");
        Services.prompt.alert(
          win,
          "Surgical Pass-2 Re-Synthesis Complete",
          `Re-synthesized “${snap.title || "item"}” (${ver}) using preserved verified Pass-1 annotations.`
        );
      } catch (e) {
        logError(e);
        Services.prompt.alert(
          win,
          "Surgical Pass-2 Re-Synthesis Failed",
          String((e && e.message) || e || "Unable to run Surgical Pass-2 Re-Synthesis.")
        );
      } finally {
        btnResynth.disabled = !canWrite;
        btnResynth._setLabel(resynthInitialLbl);
      }
    });
    acts.appendChild(btnResynth);

    if (snap._summaryNoteID) {
      const btnSum = mkRadarBtn("tpt-zradar-btn", "📄 Summary");
      btnSum.addEventListener("click", async () => {
        try {
          if (win?.ZoteroPane?.selectItem) await win.ZoteroPane.selectItem(snap._summaryNoteID);
        } catch (e) {
          logError(e);
        }
      });
      acts.appendChild(btnSum);
    }

    const btnCon = mkRadarBtn("tpt-zradar-btn", "🌌 Constellation");
    btnCon.addEventListener("click", () => {
      const reg = Zotero.ResearcherSuiteRegistry;
      const query = { itemKey: parent.key, citekey: snap.citekey, title: snap.title };
      if (reg && typeof reg.focusPaper === "function" && reg.focusPaper(query, { parentWin: win })) {
        return;
      }
      if (Zotero.TaxonomyConstellation?.api?.openConstellationWindow) {
        Zotero.TaxonomyConstellation.api.openConstellationWindow({
          scope: { kind: "items", items: [parent], label: snap.title },
          parentWin: win,
        });
        return;
      }
      Services.prompt.alert(
        win,
        "Taxonomy Constellation",
        "Install Zotero Taxonomy Constellation (v1.0+) to explore cross-corpus bridges & dialectical clashes."
      );
    });
    acts.appendChild(btnCon);

    const btnCc = mkRadarBtn("tpt-zradar-btn", "Command Center", makeCcGridSvg());
    btnCc.title = "Aporia Atelier Command Center";
    btnCc.addEventListener("click", () => openCommandCenterWindow({ parentWin: win, tab: "objectives" }));
    acts.appendChild(btnCc);

    root.appendChild(acts);
    body.appendChild(root);
  }

  function registerItemPaneRadarSection() {
    if (radarSectionID || !Zotero.ItemPaneManager?.registerSection) return radarSectionID;
    try {
      for (const win of Zotero.getMainWindows()) {
        if (!isDead(win)) {
          try {
            win.MozXULElement?.insertFTLIfNeeded?.("taxonomy-triage.ftl");
          } catch (_) {}
        }
      }
      if (!radarRegistryUnsub && Zotero.ResearcherSuiteRegistry && typeof Zotero.ResearcherSuiteRegistry.onChange === "function") {
        radarRegistryUnsub = Zotero.ResearcherSuiteRegistry.onChange(() => {
          for (const refreshFn of [...radarRefreshHandles]) {
            try { refreshFn(); } catch (_) {}
          }
        });
      }
      const handleByBody = new WeakMap();
      const renderSeqByBody = new WeakMap();
      const bumpSeq = (b) => {
        const next = (renderSeqByBody.get(b) || 0) + 1;
        renderSeqByBody.set(b, next);
        return next;
      };
      try { AporiaPipelineGuideZotero?.seedCalmItemPaneDefault?.(Zotero, addonID, "taxonomy-research-radar", true); } catch (_) {}
      radarSectionID = Zotero.ItemPaneManager.registerSection({
        paneID: "taxonomy-research-radar",
        pluginID: addonID,
        header: {
          l10nID: "taxonomy-triage-radar-header",
          icon: rootURI + "content/icons/radar.svg",
        },
        sidenav: {
          l10nID: "taxonomy-triage-radar-sidenav",
          icon: rootURI + "content/icons/radar.svg",
        },
        onInit: ({ doc, body, refresh }) => {
          ensureRadarPaneStyle(doc);
          if (typeof refresh === "function") {
            radarRefreshHandles.add(refresh);
            handleByBody.set(body, refresh);
          }
        },
        onDestroy: ({ body }) => {
          const ref = handleByBody.get(body);
          if (ref) {
            radarRefreshHandles.delete(ref);
            handleByBody.delete(body);
          }
        },
        onItemChange: ({ item, setEnabled, setSectionSummary }) => {
          const { effectiveItem, isPinned } = resolveEffectiveRadarItem(item);
          const checkItem = isPinned ? effectiveItem : item;
          const isFeed = Boolean(
            checkItem &&
              (checkItem.isFeedItem ||
                (typeof checkItem.isFeedItem === "function" && checkItem.isFeedItem()) ||
                (Zotero.Libraries && Zotero.Libraries.get?.(checkItem.libraryID)?.libraryType === "feed"))
          );
          const eligible = Boolean(
            checkItem &&
              !checkItem.deleted &&
              !isFeed &&
              (checkItem.isRegularItem?.() ||
                (checkItem.isAttachment?.() && checkItem.isPDFAttachment?.()) ||
                (checkItem.isNote?.() && checkItem.parentID))
          );
          if (typeof setEnabled === "function") setEnabled(eligible);
          if (eligible && typeof setSectionSummary === "function") {
            const parent = resolveRadarParentItemSync(checkItem) || checkItem;
            let tags = [];
            try {
              tags = (parent.getTags?.() || []).map((t) => String(t.tag || ""));
            } catch (_) {}
            const tier = tags.some((t) => /triage-tier-1/i.test(t))
              ? "Tier 1"
              : tags.some((t) => /triage-tier-2/i.test(t))
              ? "Tier 2"
              : tags.some((t) => /triage-tier-3/i.test(t))
              ? "Tier 3"
              : "";
            setSectionSummary(isPinned ? (tier ? `📌 ${tier}` : "📌 Pinned") : tier);
          }
        },
        onRender: ({ doc, body, item, setSectionSummary }) => {
          ensureRadarPaneStyle(doc);
          if (body) body._tptRadarRawSelectedItem = item || null;
          const { effectiveItem, isPinned } = resolveEffectiveRadarItem(item);
          if (
            isPinned &&
            body &&
            body._tptRadarLiveCtx &&
            body._tptRadarLiveCtx.item &&
            effectiveItem &&
            (resolveRadarParentItemSync(body._tptRadarLiveCtx.item)?.id === resolveRadarParentItemSync(effectiveItem)?.id) &&
            body.firstChild
          ) {
            return;
          }
          bumpSeq(body);
          if (!effectiveItem || effectiveItem.deleted) return;
          try {
            const syncSnap = buildItemRadarSnapshotSync(effectiveItem);
            if (typeof setSectionSummary === "function") {
              const baseSum = syncSnap.isTriaged
                ? `${syncSnap.latestRunVersion || (syncSnap.triageOrigin === "highlights" ? "HL" : "v1")} · ${syncSnap.verifiedCount}q`
                : "";
              setSectionSummary(isPinned ? (baseSum ? `📌 ${baseSum}` : "📌 Pinned") : baseSum);
            }
            body._tptRadarLiveCtx = { doc, body, item: effectiveItem, snap: syncSnap, selectedIdx: 0 };
            if (!body._tptRadarThemeWatchBound && doc && doc.documentElement) {
              body._tptRadarThemeWatchBound = true;
              const winForWatch = doc.defaultView || Zotero.getMainWindow?.();
              const rerenderRadarTheme = () => {
                const ctx = body._tptRadarLiveCtx;
                if (!alive || !ctx || !ctx.item || ctx.item.deleted || !body.isConnected) return;
                renderZoteroRadarDom(ctx);
              };
              const pgZotWatch = (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero) || Zotero.AporiaPipelineGuideZotero || null;
              if (pgZotWatch && typeof pgZotWatch.bindZoteroThemeWatcher === "function") {
                pgZotWatch.bindZoteroThemeWatcher(doc, rerenderRadarTheme, body, { persistent: true });
              } else if (winForWatch && typeof winForWatch.MutationObserver === "function") {
                try {
                  const mo = new winForWatch.MutationObserver(rerenderRadarTheme);
                  mo.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-color-scheme"] });
                  winForWatch.addEventListener("unload", () => { try { mo.disconnect(); } catch (_) {} }, { once: true });
                } catch (_) {}
              }
            }
            renderZoteroRadarDom({ doc, body, item: effectiveItem, snap: syncSnap, selectedIdx: 0 });
            const cs = body && typeof body.closest === "function" ? body.closest("collapsible-section") : null;
            if (cs && cs.open && cs.style && typeof cs.style.setProperty === "function") {
              cs.style.setProperty("--open-height", "auto");
            }
          } catch (e) {
            logError(e);
          }
        },
        onToggle: ({ doc, body, item, setSectionSummary }) => {
          if (!alive || !body) return;
          const cs = typeof body.closest === "function" ? body.closest("collapsible-section") : null;
          if (cs && cs.open && cs.style && typeof cs.style.setProperty === "function") {
            cs.style.setProperty("--open-height", "auto");
          }
          const { effectiveItem, isPinned } = resolveEffectiveRadarItem(item || body._tptRadarRawSelectedItem);
          if (!effectiveItem || effectiveItem.deleted) return;
          const curCtx = body._tptRadarLiveCtx;
          const needsPaint =
            !body.firstChild ||
            (body.firstElementChild && body.firstElementChild.classList && body.firstElementChild.classList.contains("tpt-zradar-muted")) ||
            !curCtx ||
            !curCtx.item ||
            (resolveRadarParentItemSync(curCtx.item)?.id !== resolveRadarParentItemSync(effectiveItem)?.id);
          if (needsPaint) {
            try {
              const syncSnap = buildItemRadarSnapshotSync(effectiveItem);
              if (typeof setSectionSummary === "function") {
                const baseSum = syncSnap.isTriaged
                  ? `${syncSnap.latestRunVersion || (syncSnap.triageOrigin === "highlights" ? "HL" : "v1")} · ${syncSnap.verifiedCount}q`
                  : "";
                setSectionSummary(isPinned ? (baseSum ? `📌 ${baseSum}` : "📌 Pinned") : baseSum);
              }
              body._tptRadarLiveCtx = { doc, body, item: effectiveItem, snap: syncSnap, selectedIdx: 0 };
              renderZoteroRadarDom({ doc, body, item: effectiveItem, snap: syncSnap, selectedIdx: 0 });
              if (cs && cs.open && cs.style && typeof cs.style.setProperty === "function") {
                cs.style.setProperty("--open-height", "auto");
              }
            } catch (e) {
              logError(e);
            }
          }
        },
        onAsyncRender: async ({ doc, body, item, setSectionSummary }) => {
          if (body) body._tptRadarRawSelectedItem = item || null;
          const { effectiveItem, isPinned } = resolveEffectiveRadarItem(item);
          const curCtx = body && body._tptRadarLiveCtx;
          if (
            curCtx &&
            curCtx.item &&
            effectiveItem &&
            (resolveRadarParentItemSync(curCtx.item)?.id === resolveRadarParentItemSync(effectiveItem)?.id) &&
            curCtx.snap &&
            !curCtx.snap._needsAsyncHydration &&
            body &&
            body.firstChild &&
            !(body.firstElementChild && body.firstElementChild.classList && body.firstElementChild.classList.contains("tpt-zradar-muted"))
          ) {
            const csReady = typeof body.closest === "function" ? body.closest("collapsible-section") : null;
            if (csReady && csReady.open && csReady.style && typeof csReady.style.setProperty === "function") {
              csReady.style.setProperty("--open-height", "auto");
            }
            return;
          }
          const seq = bumpSeq(body);
          if (!alive || !effectiveItem || effectiveItem.deleted) return;
          ensureRadarPaneStyle(doc);
          try {
            const snap = await buildItemRadarSnapshot(effectiveItem);
            if (!alive || renderSeqByBody.get(body) !== seq) return;
            if (typeof setSectionSummary === "function") {
              const baseSum = snap.isTriaged
                ? `${snap.latestRunVersion || (snap.triageOrigin === "highlights" ? "HL" : "v1")} · ${snap.verifiedCount}q`
                : "";
              setSectionSummary(isPinned ? (baseSum ? `📌 ${baseSum}` : "📌 Pinned") : baseSum);
            }
            body._tptRadarLiveCtx = { doc, body, item: effectiveItem, snap, selectedIdx: 0 };
            renderZoteroRadarDom({ doc, body, item: effectiveItem, snap, selectedIdx: 0 });
            const cs = body && typeof body.closest === "function" ? body.closest("collapsible-section") : null;
            if (cs && cs.open && cs.style && typeof cs.style.setProperty === "function") {
              cs.style.setProperty("--open-height", "auto");
            }
          } catch (e) {
            logError(e);
          }
        },
      });
    } catch (e) {
      logError(e);
    }
    return radarSectionID;
  }

  function unregisterItemPaneRadarSection() {
    radarRefreshHandles.clear();
    radarWarmScanInFlight = null;
    if (typeof radarRegistryUnsub === "function") {
      try { radarRegistryUnsub(); } catch (_) {}
      radarRegistryUnsub = null;
    }
    if (radarSectionID && Zotero.ItemPaneManager?.unregisterSection) {
      try {
        Zotero.ItemPaneManager.unregisterSection(radarSectionID);
      } catch (e) {
        logError(e);
      }
      radarSectionID = null;
    }
    removeRadarPaneStyles();
  }

  // ── Native Zotero 7–11 Item-Tree "Suite" Column (1:1 Zotero Desk Parity) ──
  const SUITE_COLUMN_DATA_KEY = "tpt-aporia-suite";
  const SUITE_COLUMN_STYLE_ID = "tpt-suite-col-style";
  const SUITE_COLUMN_STYLE_REV = "4";
  const SUITE_COLUMN_POPUP_ID = "tpt-suite-col-popup";
  let suiteColumnID = null;
  let suiteLedgerCacheRaw = null;
  let suiteLedgerCacheObj = null;

  function ensureSuiteColumnStyle(doc) {
    if (!doc || typeof doc.getElementById !== "function") return;
    const existing = doc.getElementById(SUITE_COLUMN_STYLE_ID);
    if (existing && typeof existing.getAttribute === "function" && existing.getAttribute("data-tpt-rev") === SUITE_COLUMN_STYLE_REV) {
      return;
    }
    const style = existing || doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
    style.id = SUITE_COLUMN_STYLE_ID;
    if (typeof style.setAttribute === "function") {
      style.setAttribute("data-tpt-rev", SUITE_COLUMN_STYLE_REV);
    }
    style.textContent = [
      ".tpt-suite-col-wrap { display:inline-flex; align-items:center; gap:3.5px; vertical-align:middle; overflow:hidden; max-width:100%; height:100%; }",
      ".virtualized-table-header .cell span.label[class*='tpt-aporia-suite'] { display:inline-flex; align-items:center; gap:4.5px; }",
      ".virtualized-table-header .cell span.label[class*='tpt-aporia-suite']::before { content:''; display:inline-block; width:12.5px; height:12.5px; flex:0 0 12.5px; background-repeat:no-repeat; background-position:center; background-size:12.5px 12.5px; background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28'%3E%3Cpath d='M19.8 4.2A11.4 11.4 0 1 0 23.8 8.2' fill='none' stroke='%234F46E5' stroke-width='2.15' stroke-linecap='round'/%3E%3Ccircle cx='22.3' cy='5.7' r='1.75' fill='%237C3AED'/%3E%3Cpath d='M8.6 20.4L14 7.0L19.4 20.4' fill='none' stroke='%236D28D9' stroke-width='2.25' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cline x1='10.6' y1='15.8' x2='17.4' y2='15.8' stroke='%235B21B6' stroke-width='1.7' stroke-linecap='round'/%3E%3Ccircle cx='14' cy='15.8' r='1.9' fill='%235B21B6' stroke='%23DDD6FE' stroke-width='0.95'/%3E%3C/svg%3E\"); }",
      ".tpt-suite-pill { display:inline-flex; align-items:center; justify-content:center; height:16px; padding:0 4.5px; border-radius:4.5px; border:1px solid rgba(100,116,139,0.28); background:rgba(241,245,249,0.92); color:#0f172a; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:9.2px; font-weight:700; line-height:1; cursor:pointer; white-space:nowrap; flex-shrink:0; user-select:none; box-sizing:border-box; }",
      ".tpt-suite-pill:hover { filter:brightness(1.08); }",
      ".tpt-suite-pill.is-full { color:#047857; }",
      ".tpt-suite-pill.is-skim { color:#0369a1; }",
      ".tpt-suite-pill.is-park { opacity:0.86; }",
      ".tpt-suite-pill.is-triaged { color:#6d28d9; }",
      ".tpt-suite-pill.is-vb { color:#0f766e; }",
      ".tpt-suite-pill.is-ao { color:#7e22ce; }",
      ".tpt-suite-pill.is-prov-ok { color:#047857; }",
      ".tpt-suite-pill.is-prov-warn { color:#b45309; }",
      ".tpt-suite-pill.is-prov-bad { color:#b91c1c; }",
      ".tpt-suite-act-btn { display:inline-flex; align-items:center; justify-content:center; width:17px; height:16px; padding:0; border-radius:4.5px; border:1px solid rgba(100,116,139,0.28); background:rgba(241,245,249,0.92); color:#6d28d9; font-size:10.5px; line-height:1; cursor:pointer; flex-shrink:0; user-select:none; box-sizing:border-box; }",
      ".tpt-suite-act-btn:hover { border-color:rgba(124,58,237,0.55); }",
      ".row.selected .tpt-suite-pill { background:rgba(9,14,26,0.9); border-color:rgba(248,250,252,0.55); color:#f8fafc; }",
      ".row.selected .tpt-suite-pill.is-full { color:#34d399; }",
      ".row.selected .tpt-suite-pill.is-skim { color:#38bdf8; }",
      ".row.selected .tpt-suite-pill.is-triaged { color:#c4b5fd; }",
      ".row.selected .tpt-suite-pill.is-vb { color:#2dd4bf; }",
      ".row.selected .tpt-suite-pill.is-ao { color:#e9d5ff; }",
      ".row.selected .tpt-suite-pill.is-prov-ok { color:#34d399; }",
      ".row.selected .tpt-suite-pill.is-prov-warn { color:#fbbf24; }",
      ".row.selected .tpt-suite-pill.is-prov-bad { color:#fca5a5; }",
      ".row.selected .tpt-suite-act-btn { background:rgba(9,14,26,0.9); border-color:rgba(221,214,254,0.65); color:#e9d5ff; }",
      "@media (prefers-color-scheme: dark) {",
      "  .virtualized-table-header .cell span.label[class*='tpt-aporia-suite']::before { background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28'%3E%3Cpath d='M19.8 4.2A11.4 11.4 0 1 0 23.8 8.2' fill='none' stroke='%236366F1' stroke-width='2.15' stroke-linecap='round'/%3E%3Ccircle cx='22.3' cy='5.7' r='1.75' fill='%23A78BFA'/%3E%3Cpath d='M8.6 20.4L14 7.0L19.4 20.4' fill='none' stroke='%238B5CF6' stroke-width='2.25' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cline x1='10.6' y1='15.8' x2='17.4' y2='15.8' stroke='%237C3AED' stroke-width='1.7' stroke-linecap='round'/%3E%3Ccircle cx='14' cy='15.8' r='1.9' fill='%237C3AED' stroke='%23C4B5FD' stroke-width='0.95'/%3E%3C/svg%3E\"); }",
      "  .tpt-suite-pill { background:rgba(15,23,42,0.84); border-color:rgba(148,163,184,0.26); color:#e2e8f0; }",
      "  .tpt-suite-pill.is-full, .row.selected .tpt-suite-pill.is-full { color:#34d399; }",
      "  .tpt-suite-pill.is-skim, .row.selected .tpt-suite-pill.is-skim { color:#38bdf8; }",
      "  .tpt-suite-pill.is-triaged, .row.selected .tpt-suite-pill.is-triaged { color:#c4b5fd; }",
      "  .tpt-suite-pill.is-vb, .row.selected .tpt-suite-pill.is-vb { color:#2dd4bf; }",
      "  .tpt-suite-pill.is-ao, .row.selected .tpt-suite-pill.is-ao { color:#e9d5ff; }",
      "  .tpt-suite-pill.is-prov-ok, .row.selected .tpt-suite-pill.is-prov-ok { color:#34d399; }",
      "  .tpt-suite-pill.is-prov-warn, .row.selected .tpt-suite-pill.is-prov-warn { color:#fbbf24; }",
      "  .tpt-suite-pill.is-prov-bad, .row.selected .tpt-suite-pill.is-prov-bad { color:#fca5a5; }",
      "  .tpt-suite-act-btn { color:#c4b5fd; border-color:rgba(148,163,184,0.26); background:rgba(15,23,42,0.84); }",
      "  .tpt-suite-act-btn:hover { color:#ede9fe; border-color:rgba(196,181,253,0.55); background:rgba(30,41,59,0.92); }",
      "  .row.selected .tpt-suite-pill { background:rgba(9,14,26,0.92); border-color:rgba(248,250,252,0.55); color:#f8fafc; }",
      "  .row.selected .tpt-suite-act-btn { background:rgba(9,14,26,0.92); border-color:rgba(221,214,254,0.65); color:#e9d5ff; }",
      "}",
      ":root[data-color-scheme='dark'] .row.selected .tpt-suite-pill, :root[data-theme='dark'] .row.selected .tpt-suite-pill { background:rgba(9,14,26,0.92); border-color:rgba(248,250,252,0.55); color:#f8fafc; }",
      ":root[data-color-scheme='dark'] .row.selected .tpt-suite-act-btn, :root[data-theme='dark'] .row.selected .tpt-suite-act-btn { background:rgba(9,14,26,0.92); border-color:rgba(221,214,254,0.65); color:#e9d5ff; }",
      ":root[data-color-scheme='light'] .row.selected .tpt-suite-pill, :root[data-theme='light'] .row.selected .tpt-suite-pill { background:rgba(9,14,26,0.9); border-color:rgba(248,250,252,0.55); color:#f8fafc; }",
      ":root[data-color-scheme='light'] .row.selected .tpt-suite-act-btn, :root[data-theme='light'] .row.selected .tpt-suite-act-btn { background:rgba(9,14,26,0.9); border-color:rgba(221,214,254,0.65); color:#e9d5ff; }",
    ].join("\n");
    if (!existing) (doc.head || doc.documentElement).appendChild(style);
  }

  function removeSuiteColumnStyles(win) {
    const wins = win ? [win] : (Zotero.getMainWindows ? Zotero.getMainWindows() : []);
    for (const w of wins) {
      if (isDead(w) || !w.document) continue;
      try { w.document.getElementById(SUITE_COLUMN_STYLE_ID)?.remove(); } catch (_) {}
      try { w.document.getElementById(SUITE_COLUMN_POPUP_ID)?.remove(); } catch (_) {}
    }
  }

  function getCachedRunLedgerMapSync() {
    try {
      const raw = String(getPref("runLedger.json", "{}") || "{}");
      if (raw === suiteLedgerCacheRaw && suiteLedgerCacheObj) return suiteLedgerCacheObj;
      const parsed = JSON.parse(raw);
      suiteLedgerCacheRaw = raw;
      suiteLedgerCacheObj = parsed && typeof parsed === "object" ? parsed : {};
      return suiteLedgerCacheObj;
    } catch (_) {
      return {};
    }
  }

  const suiteSignalsCache = new Map(); // itemID -> { ver, ts, meta }

  function inspectSuiteSignalsForItemSync(item) {
    if (!item || (typeof item.isRegularItem === "function" && !item.isRegularItem())) {
      return null;
    }
    const now = Date.now();
    const rawLedLen = typeof suiteLedgerCacheRaw === "string" ? suiteLedgerCacheRaw.length : 0;
    const cacheSig = `${item.dateModified || ""}|${item.version || 0}|${rawLedLen}`;
    const cached = suiteSignalsCache.get(item.id);
    if (cached && cached.ver === cacheSig && now - cached.ts < 8000) {
      return cached.meta;
    }
    const tags = [];
    try {
      for (const t of item.getTags?.() || []) {
        if (t && t.tag) tags.push(String(t.tag));
      }
    } catch (_) {}

    const attachmentTitles = [];
    const attachmentTags = [];
    let vbAttID = null;
    let vbLinkUrl = "";
    let obsNoteLinkUrl = "";
    let pdfAttID = null;
    let hasPdf = false;
    try {
      const attIDs = typeof item.getAttachments === "function" ? item.getAttachments() || [] : [];
      for (const aid of attIDs) {
        const att = Zotero.Items?.get ? Zotero.Items.get(aid) : null;
        if (!att || att.deleted) continue;
        const aTitle = String(att.getField?.("title") || "");
        if (aTitle) attachmentTitles.push(aTitle);
        const aTags = (att.getTags?.() || []).map((t) => String(t.tag || "")).filter(Boolean);
        if (aTags.length) attachmentTags.push(...aTags);
        const ctype = String(att.attachmentContentType || "").toLowerCase();
        const attUrl = String(att.getField?.("url") || "").trim();
        const isVb = /visual[\s_-]*(?:book|board)/i.test(aTitle) || aTags.some((t) => /ai-visual-board|visual[\s_-]*(?:book|board)/i.test(t));
        if (isVb && !vbAttID) {
          vbAttID = att.id;
          if (/^obsidian:\/\//i.test(attUrl)) vbLinkUrl = attUrl;
        } else if (!obsNoteLinkUrl && /^obsidian:\/\/open\?/i.test(attUrl) && !/\.excalidraw/i.test(decodeURIComponent(attUrl || ""))) {
          obsNoteLinkUrl = attUrl;
        }
        if (ctype === "application/pdf" && !isVb) {
          hasPdf = true;
          if (!pdfAttID) pdfAttID = att.id;
        }
      }
    } catch (_) {}

    const noteTags = [];
    let hasSummaryNote = false;
    let hasOrganonNote = false;
    let noteCount = 0;
    try {
      const noteIDs = typeof item.getNotes === "function" ? item.getNotes() || [] : [];
      for (const nid of noteIDs) {
        const n = Zotero.Items?.get ? Zotero.Items.get(nid) : null;
        if (!n || n.deleted) continue;
        noteCount++;
        const nTags = (n.getTags?.() || []).map((t) => String(t.tag || "")).filter(Boolean);
        if (nTags.length) noteTags.push(...nTags);
        if (nTags.some((t) => /^#?(ai-summary|ai-first-pass)$/i.test(t))) hasSummaryNote = true;
        if (nTags.some((t) => /^#?(atelier-organon|organon-synthesis)$/i.test(t))) hasOrganonNote = true;
      }
    } catch (_) {}

    let citekey = "";
    try {
      citekey = String(item.getField?.("citationKey") || "").trim();
      if (!citekey) {
        const extra = String(item.getField?.("extra") || "");
        const ckMatch = extra.match(/^\s*Citation\s*Key\s*:\s*([^\r\n]+)/im);
        if (ckMatch && ckMatch[1]) citekey = ckMatch[1].trim();
      }
    } catch (_) {}

    let hasRunLedger = false;
    try {
      const led = getCachedRunLedgerMapSync();
      const k = String(item.key || "");
      if (k && led && (led[k] || (led.items && led.items[k]))) hasRunLedger = true;
    } catch (_) {}

    let provenanceStatus = "";
    let provenanceScore = null;
    try {
      const cpa = Zotero.CitationProvenance?.api;
      if (cpa) {
        const ps =
          (typeof cpa.getCachedAuditSummary === "function" && cpa.getCachedAuditSummary(item.key)) ||
          (typeof cpa.getLastAuditForFile === "function" && cpa.getLastAuditForFile(item.key)) ||
          (typeof cpa.getItemIntegrityStatus === "function" && cpa.getItemIntegrityStatus(item.getField?.("DOI") || item.key));
        if (ps && typeof ps === "object") {
          provenanceStatus = String(ps.status || ps.verdict || "");
          if (ps.score != null) provenanceScore = ps.score;
        }
      }
    } catch (_) {}

    const signals = CommandCenterCore.computeSuiteColumnSignals({
      tags,
      noteTags,
      attachmentTitles,
      attachmentTags,
      hasRunLedger,
      hasSummaryNote,
      hasOrganonNote,
      hasObsidianNote: Boolean(obsNoteLinkUrl),
      provenanceStatus,
      provenanceScore,
      hasPdf,
    });
    const outMeta = {
      itemID: item.id,
      itemKey: item.key,
      vbAttID,
      vbLinkUrl,
      obsNoteLinkUrl,
      noteCount,
      citekey,
      pdfAttID,
      hasPdf,
      signals,
    };
    if (suiteSignalsCache.size > 4000) suiteSignalsCache.clear();
    suiteSignalsCache.set(item.id, { ver: cacheSig, ts: now, meta: outMeta });
    return outMeta;
  }

  function focusItemInRadarPane(item, win) {
    try {
      const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane?.();
      if (zp && item && typeof zp.selectItem === "function") {
        zp.selectItem(item.id);
      }
      const doc = win && win.document;
      if (doc) {
        const itemPane = typeof doc.getElementById === "function" ? doc.getElementById("zotero-item-pane") : null;
        if (itemPane && typeof itemPane.hasAttribute === "function" && itemPane.hasAttribute("collapsed")) {
          itemPane.removeAttribute("collapsed");
        }
        const splitter = typeof doc.getElementById === "function" ? doc.getElementById("zotero-items-splitter") : null;
        if (splitter && typeof splitter.getAttribute === "function" && splitter.getAttribute("state") === "collapsed") {
          splitter.setAttribute("state", "open");
        }
        const selector = radarSectionID
          ? `[data-section-id="${radarSectionID}"], #${radarSectionID}, .tpt-zradar-root, [data-pane*="research-radar"]`
          : `.tpt-zradar-root, [data-pane*="research-radar"]`;
        const secEl = typeof doc.querySelector === "function" ? doc.querySelector(selector) : null;
        if (secEl) {
          const collapsible =
            String(secEl.localName || secEl.tagName || "").toLowerCase() === "collapsible-section"
              ? secEl
              : typeof secEl.closest === "function"
              ? secEl.closest("collapsible-section")
              : null;
          if (collapsible) {
            try { collapsible.open = true; } catch (_) {}
            if (typeof collapsible.hasAttribute === "function" && collapsible.hasAttribute("collapsed")) {
              collapsible.removeAttribute("collapsed");
            }
            if (collapsible.style && typeof collapsible.style.setProperty === "function") {
              collapsible.style.setProperty("--open-height", "auto");
            }
          }
          if (typeof secEl.scrollIntoView === "function") {
            secEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        }
      }
    } catch (_) {}
  }

  async function openVisualBookForSuiteItem(item, meta) {
    try {
      if (meta && meta.vbLinkUrl) {
        launchExternalUri(meta.vbLinkUrl);
        return true;
      }
      const obsLink = findObsidianVisualBookLinkSync(item);
      if (obsLink && obsLink.url) {
        launchExternalUri(obsLink.url);
        return true;
      }
      if (meta && meta.vbAttID && Zotero.Reader && typeof Zotero.Reader.open === "function") {
        await Zotero.Reader.open(meta.vbAttID, null, { openInBackground: false });
        return true;
      }
      if (meta && meta.vbAttID) {
        const att = Zotero.Items?.get ? Zotero.Items.get(meta.vbAttID) : null;
        if (att && typeof att.getFilePathAsync === "function") {
          const fp = await att.getFilePathAsync();
          if (fp && Zotero.launchFile) {
            Zotero.launchFile(fp);
            return true;
          }
        }
      }
    } catch (e) {
      logError(e);
    }
    return false;
  }

  async function launchTriageForSuiteItem(item, win) {
    try {
      const targets = await resolveTargetPDFs([item]);
      if (targets && targets.length > 0) {
        openBatchDialog({
          title: `🧠 Triage PDF: ${targets[0].title || item.getField?.("title") || "Selected PDF"}`,
          subtitle: targets[0].subtitle || "Inspect taxonomy categories, Research Objectives, visual layout, and model before running.",
          targets,
          modeHint: "highlights+summary",
        });
        return;
      }
      const pw = new Zotero.ProgressWindow({ window: win || Zotero.getMainWindow() });
      pw.changeHeadline("Taxonomy Triage");
      pw.addDescription("Attach a PDF to this item first to run AI Taxonomy Triage.");
      pw.show();
      pw.startCloseTimer(3200);
    } catch (e) {
      logError(e);
    }
  }

  async function setItemReadingTier(item, tierTag = "", win = null) {
    if (!item || item.deleted) return { ok: false, error: "Item unavailable" };
    let target = item;
    if (typeof target.isRegularItem === "function" && !target.isRegularItem() && target.parentID && Zotero.Items) {
      const parent =
        typeof Zotero.Items.getAsync === "function"
          ? await Zotero.Items.getAsync(target.parentID)
          : Zotero.Items.get(target.parentID);
      if (parent && !parent.deleted) target = parent;
    }
    const libID = target.libraryID || getSelectedLibraryID();
    const caps = inspectZoteroLibraryCapabilities(libID);
    if (!caps.canWriteNotes) {
      return { ok: false, error: caps.readOnlyTooltip || "Library is read-only" };
    }
    const tierTagsToClear = [
      "#triage-tier-1",
      "#triage-tier-2",
      "#triage-tier-3",
      "triage-tier-1",
      "triage-tier-2",
      "triage-tier-3",
      "tier1-full-read",
      "tier2-targeted-skim",
      "tier2-selective",
      "tier3-parked",
      "tier3-reference",
      "#triage-full-read",
      "#triage-skim",
      "#triage-parked",
      "triage-full-read",
      "triage-skim",
      "triage-parked",
      "triage-tier-full-read",
      "triage-tier-skim",
      "triage-tier-parked",
    ];
    const cleanTargetTag = String(tierTag || "").trim();
    const existingTags = typeof target.getTags === "function" ? target.getTags() || [] : [];
    for (const tObj of existingTags) {
      const tn = String((tObj && tObj.tag) || "").trim();
      if (!tn) continue;
      if (tierTagsToClear.includes(tn.toLowerCase()) && tn !== cleanTargetTag) {
        if (typeof target.removeTag === "function") target.removeTag(tn);
      }
    }
    if (cleanTargetTag && typeof target.addTag === "function") {
      const alreadyHas = existingTags.some((tObj) => String((tObj && tObj.tag) || "").trim() === cleanTargetTag);
      if (!alreadyHas) target.addTag(cleanTargetTag);
    }
    if (typeof target.saveTx === "function") {
      await target.saveTx();
    }
    suiteSignalsCache.delete(target.id);
    try {
      const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane?.();
      if (zp && zp.itemsView) {
        if (typeof zp.itemsView.refresh === "function") zp.itemsView.refresh();
        else if (typeof zp.itemsView._invalidate === "function") zp.itemsView._invalidate();
      }
      if (Zotero.Notifier && typeof Zotero.Notifier.trigger === "function") {
        Zotero.Notifier.trigger("modify", "item", [target.id]);
      }
    } catch (_) {}
    notifyCommandCenterChanged("reading-tier-updated");
    return { ok: true, itemID: target.id, tierTag: cleanTargetTag };
  }

  function resolveSuiteBatchItemsForRow(item, win) {
    if (!item) return [];
    try {
      const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane?.();
      const rawSel = zp && typeof zp.getSelectedItems === "function" ? zp.getSelectedItems() || [] : [];
      const regSel = rawSel.filter((it) => it && !it.deleted && (typeof it.isRegularItem !== "function" || it.isRegularItem()));
      if (regSel.length > 1 && regSel.some((it) => it.id === item.id)) {
        return regSel;
      }
    } catch (_) {}
    return [item];
  }

  function populateSuiteReadingTierMenuItems(hostPopup, targetItems, doc, win, onBeforeApply) {
    const first = targetItems[0] || null;
    const itemTags = (first && typeof first.getTags === "function" ? first.getTags() || [] : []).map((t) =>
      String((t && t.tag) || "").toLowerCase()
    );
    const curTier =
      targetItems.length === 1
        ? itemTags.some((t) => /triage-tier-1|tier1-full-read|triage-(?:tier-)?full-read/i.test(t))
          ? "#triage-tier-1"
          : itemTags.some((t) => /triage-tier-2|tier2-targeted-skim|tier2-selective|triage-(?:tier-)?skim/i.test(t))
          ? "#triage-tier-2"
          : itemTags.some((t) => /triage-tier-3|tier3-parked|tier3-reference|triage-(?:tier-)?parked/i.test(t))
          ? "#triage-tier-3"
          : ""
        : "";
    const caps = inspectZoteroLibraryCapabilities((first && first.libraryID) || getSelectedLibraryID());
    const tierChoices = [
      { tag: "#triage-tier-1", label: "🔴 Full Read (#triage-tier-1)" },
      { tag: "#triage-tier-2", label: "🟡 Targeted Skim (#triage-tier-2)" },
      { tag: "#triage-tier-3", label: "🟢 Parked (#triage-tier-3)" },
      { tag: "", label: "✕ Clear Tier" },
    ];
    for (const ch of tierChoices) {
      const tmi = doc.createXULElement("menuitem");
      const isCurrent = Boolean(ch.tag && curTier === ch.tag);
      tmi.setAttribute("label", isCurrent ? `✓ ${ch.label}` : ch.label);
      tmi.setAttribute("data-tier-tag", ch.tag);
      if (!caps.canWriteNotes) {
        tmi.setAttribute("disabled", "true");
        if (caps.readOnlyTooltip) tmi.setAttribute("tooltiptext", caps.readOnlyTooltip);
      } else if (!ch.tag && targetItems.length === 1 && !curTier) {
        tmi.setAttribute("disabled", "true");
      }
      tmi.addEventListener("command", () => {
        if (typeof onBeforeApply === "function") onBeforeApply();
        (async () => {
          for (const it of targetItems) {
            await setItemReadingTier(it, ch.tag, win);
          }
        })().catch(logError);
      });
      hostPopup.appendChild(tmi);
    }
  }

  function openSuiteTierQuickPopup(anchorEl, item, doc, pointerEv = null) {
    if (!doc || !anchorEl || !item) return;
    const win = doc.defaultView || Zotero.getMainWindow();
    const targetItems = resolveSuiteBatchItemsForRow(item, win);
    let screenX = null;
    let screenY = null;
    try {
      const r = typeof anchorEl.getBoundingClientRect === "function" ? anchorEl.getBoundingClientRect() : null;
      if (r && Number.isFinite(win?.mozInnerScreenX) && Number.isFinite(win?.mozInnerScreenY)) {
        screenX = Math.round(win.mozInnerScreenX + r.left);
        screenY = Math.round(win.mozInnerScreenY + r.bottom + 2);
      } else if (pointerEv && Number.isFinite(pointerEv.screenX) && Number.isFinite(pointerEv.screenY)) {
        screenX = Math.round(pointerEv.screenX);
        screenY = Math.round(pointerEv.screenY + 6);
      }
    } catch (_) {}
    let popup = doc.getElementById(SUITE_COLUMN_POPUP_ID);
    if (popup) popup.remove();
    const popupset = doc.getElementById("mainPopupSet") || doc.documentElement;
    if (!popupset || typeof doc.createXULElement !== "function") return;
    popup = doc.createXULElement("menupopup");
    popup.id = SUITE_COLUMN_POPUP_ID;
    popup.className = MENU_CLASS;
    populateSuiteReadingTierMenuItems(popup, targetItems, doc, win, () => {
      if (targetItems.length === 1) {
        try {
          const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane?.();
          if (zp && typeof zp.selectItem === "function") zp.selectItem(item.id);
        } catch (_) {}
      }
    });
    popupset.appendChild(popup);
    try {
      if (screenX !== null && screenY !== null && typeof popup.openPopupAtScreen === "function") {
        popup.openPopupAtScreen(screenX, screenY, false);
      } else if (typeof popup.openPopup === "function") {
        popup.openPopup(anchorEl, "after_start", 0, 2, false, false);
      }
    } catch (_) {}
  }

  function openSuiteColumnActionPopup(anchorEl, item, meta, doc, pointerEv = null) {
    if (!doc || !anchorEl || !item) return;
    const win = doc.defaultView || Zotero.getMainWindow();
    const sig = meta && meta.signals ? meta.signals : {};
    const batchItems = resolveSuiteBatchItemsForRow(item, win);
    const isBatch = batchItems.length > 1;
    const batchSuffix = isBatch ? ` (${batchItems.length} items)` : "";

    // Capture exact screen position BEFORE any Zotero selection / virtualized-table re-render
    // can detach anchorEl from the DOM.
    let screenX = null;
    let screenY = null;
    try {
      const r = typeof anchorEl.getBoundingClientRect === "function" ? anchorEl.getBoundingClientRect() : null;
      if (r && Number.isFinite(win?.mozInnerScreenX) && Number.isFinite(win?.mozInnerScreenY)) {
        screenX = Math.round(win.mozInnerScreenX + r.left);
        screenY = Math.round(win.mozInnerScreenY + r.bottom + 2);
      } else if (pointerEv && Number.isFinite(pointerEv.screenX) && Number.isFinite(pointerEv.screenY)) {
        screenX = Math.round(pointerEv.screenX);
        screenY = Math.round(pointerEv.screenY + 6);
      } else if (r) {
        screenX = Math.round((win?.screenX || 0) + r.left);
        screenY = Math.round((win?.screenY || 0) + r.bottom + 2);
      }
    } catch (_) {}

    const selectRowItem = () => {
      if (isBatch) return;
      try {
        const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane?.();
        if (zp && typeof zp.selectItem === "function") zp.selectItem(item.id);
      } catch (_) {}
    };

    let popup = doc.getElementById(SUITE_COLUMN_POPUP_ID);
    if (popup) popup.remove();
    const popupset = doc.getElementById("mainPopupSet") || doc.documentElement;
    if (!popupset || typeof doc.createXULElement !== "function") return;
    popup = doc.createXULElement("menupopup");
    popup.id = SUITE_COLUMN_POPUP_ID;
    popup.className = MENU_CLASS;

    const addActionTo = (hostPop, label, onRun, opts = {}) => {
      const mi = doc.createXULElement("menuitem");
      mi.setAttribute("label", label);
      if (opts.disabled) {
        mi.setAttribute("disabled", "true");
      }
      if (opts.tooltip) {
        mi.setAttribute("tooltiptext", opts.tooltip);
      }
      mi.addEventListener("command", () => {
        try {
          if (opts.selectSingle) {
            try {
              const zp = (win && win.ZoteroPane) || Zotero.getActiveZoteroPane?.();
              if (zp && typeof zp.selectItem === "function") zp.selectItem(item.id);
            } catch (_) {}
          } else {
            selectRowItem();
          }
          onRun();
        } catch (e) {
          logError(e);
        }
      });
      hostPop.appendChild(mi);
      return mi;
    };
    const addAction = (label, onRun, opts = {}) => addActionTo(popup, label, onRun, opts);

    // ── Section 1: L2 Taxonomy Triage, Radar, Reading Tier & Outputs ──
    addAction(`✨ Run AI Taxonomy Triage${batchSuffix}`, () => {
      if (isBatch) {
        (async () => {
          const targets = await resolveTargetPDFs(batchItems);
          if (targets.length) {
            openBatchDialog({
              title: `🧠 Batch Analyze ${targets.length} Selected PDFs`,
              targets,
              modeHint: "highlights+summary",
            });
          } else {
            launchTriageForSuiteItem(item, win);
          }
        })().catch(logError);
      } else {
        launchTriageForSuiteItem(item, win);
      }
    });

    if (meta && meta.noteCount > 0) {
      const capsNotes = inspectZoteroLibraryCapabilities(item.libraryID || getSelectedLibraryID());
      addAction(
        `✨ AI Semantic-Highlight Child Note${meta.noteCount > 1 ? `s (${meta.noteCount})` : ""}…`,
        () => {
          (async () => {
            const noteTargets = await resolveTargetNotes(batchItems);
            if (!noteTargets.length) return;
            openBatchDialog({
              title:
                noteTargets.length > 1
                  ? `✨ AI Semantic-Highlight ${noteTargets.length} Notes`
                  : `✨ AI Semantic-Highlight Note: ${noteTargets[0].title}`,
              subtitle: "Verbatim semantic highlighting directly inside Zotero notes (protected citations, links, code, and manual highlights stay untouched).",
              targets: noteTargets,
              modeHint: "highlights+summary",
              skipTriagedDefault: false,
            });
          })().catch(logError);
        },
        {
          disabled: !capsNotes.canWriteNotes,
          tooltip: !capsNotes.canWriteNotes ? capsNotes.readOnlyTooltip : "",
        }
      );
    }

    addAction(
      "📡 Inspect in Research Radar",
      () => {
        focusItemInRadarPane(item, win);
      },
      { selectSingle: true }
    );

    // Direct 1-click Reading Tier designation submenu (Full Read / Targeted Skim / Parked / Clear Tier)
    try {
      const tierMenu = doc.createXULElement("menu");
      tierMenu.setAttribute("label", `🏷️ Reading Tier${batchSuffix}`);
      const tierPopup = doc.createXULElement("menupopup");
      populateSuiteReadingTierMenuItems(tierPopup, batchItems, doc, win, selectRowItem);
      tierMenu.appendChild(tierPopup);
      popup.appendChild(tierMenu);
    } catch (e) {
      logError(e);
    }

    if (sig.hasVisualBook) {
      addAction(
        "🖼️ Open Visual Book",
        () => {
          openVisualBookForSuiteItem(item, meta);
        },
        { selectSingle: true }
      );
    } else if (meta && meta.pdfAttID) {
      addAction("🎨 Build Offline Visual Board", () => {
        (async () => {
          if (isBatch) {
            const targets = await resolveTargetPDFs(batchItems);
            if (targets.length > 1) {
              openBatchDialog({
                title: `🎨 Batch Offline Visual Boards (${targets.length} PDFs)`,
                targets,
                modeHint: "offline-visuals",
                skipTriagedDefault: false,
              });
              return;
            }
          }
          const pdfAtt =
            Zotero.Items && typeof Zotero.Items.getAsync === "function"
              ? await Zotero.Items.getAsync(meta.pdfAttID)
              : Zotero.Items?.get
              ? Zotero.Items.get(meta.pdfAttID)
              : null;
          if (pdfAtt) await runInteractiveOfflineVisualBoard(pdfAtt);
        })().catch(logError);
      });
    }

    // Complete L2 Visual Books, NotebookLM, FSRS Flashcards, Share Kit & Undo/Clear submenu
    try {
      const pgz =
        (win && win.AporiaPipelineGuideZotero) ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
        (Zotero && Zotero.AporiaPipelineGuideZotero) ||
        null;
      const caps = inspectZoteroLibraryCapabilities(item.libraryID || getSelectedLibraryID());
      const existingObsVb = !isBatch ? findObsidianVisualBookLinkSync(item) : null;
      const hasVault = Boolean(getObsidianVaultName() || (pgz && pgz.isZoteroObsidianBridgeAvailable?.(Zotero)));
      const outMenu = doc.createXULElement("menu");
      outMenu.setAttribute("label", `🎨 Visual Books, NotebookLM & Outputs${batchSuffix}`);
      const outPop = doc.createXULElement("menupopup");

      if (sig.hasVisualBook) {
        addActionTo(outPop, "🖼️ Open Existing Visual Book", () => openVisualBookForSuiteItem(item, meta), { selectSingle: true });
      }
      if ((meta && meta.pdfAttID) || isBatch) {
        addActionTo(outPop, `🎨 Build Offline Visual Board ($0.00 — From Annotations)${batchSuffix}…`, () => {
          (async () => {
            const targets = await resolveTargetPDFs(batchItems);
            if (targets.length > 1) {
              openBatchDialog({
                title: `🎨 Batch Offline Visual Boards (${targets.length} PDFs)`,
                targets,
                modeHint: "offline-visuals",
                skipTriagedDefault: false,
              });
            } else if (targets.length === 1) {
              await runInteractiveOfflineVisualBoard(targets[0].att);
            }
          })().catch(logError);
        });
      }
      if (existingObsVb && existingObsVb.url) {
        addActionTo(outPop, "🟣 Open Excalidraw Visual Book in Obsidian ↗", () => launchExternalUri(existingObsVb.url), { selectSingle: true });
      }
      if (!isBatch && meta && meta.pdfAttID && hasVault) {
        addActionTo(outPop, "🟣 Generate Excalidraw Visual Book in Obsidian ↗", () => {
          const uri = buildObsidianVisualBookUri(item, { mode: "ai" });
          if (uri) launchExternalUri(uri);
          else if (pgz && typeof pgz.launchObsidianSuiteTargetFromZotero === "function") {
            pgz.launchObsidianSuiteTargetFromZotero(Zotero, win, doc, "taxonomy-triage", { stageId: "l2" });
          }
        }, { selectSingle: true });
      }

      if (outPop.children && outPop.children.length > 0) {
        outPop.appendChild(doc.createXULElement("menuseparator"));
      }
      addActionTo(outPop, "📓 NotebookLM Studio & FSRS Anki Flashcards (.apkg)…", () => {
        openCommandCenterWindow({ parentWin: win, tab: "notebooklm" });
      });
      addActionTo(outPop, `🎁 Stage Item${isBatch ? "s" : ""} in Colleague Share Kit…`, () => {
        stageAssetsInShareKit(
          batchItems.map((it) => it.id),
          { parentWin: win, openShareTab: true }
        ).catch(logError);
      });

      if ((meta && meta.pdfAttID) || isBatch) {
        outPop.appendChild(doc.createXULElement("menuseparator"));
        addActionTo(
          outPop,
          `🧹 Clear [AI] First-Pass Highlights Only${batchSuffix}…`,
          () => {
            (async () => {
              const targets = await resolveTargetPDFs(batchItems);
              if (targets.length > 1) await runInteractiveBatchClear(targets);
              else if (targets.length === 1) await runInteractiveClear(targets[0].att);
            })().catch(logError);
          },
          { disabled: !caps.canWriteNotes, tooltip: !caps.canWriteNotes ? caps.readOnlyTooltip : "" }
        );
        addActionTo(
          outPop,
          `🗑️ Undo / Clear All Triage Assets${batchSuffix}…`,
          () => {
            (async () => {
              const targets = await resolveTargetPDFs(batchItems);
              if (targets.length) await runInteractiveClearAllTriage(targets, { parentWin: win });
            })().catch(logError);
          },
          { disabled: !caps.canWriteNotes, tooltip: !caps.canWriteNotes ? caps.readOnlyTooltip : "" }
        );
      }
      outMenu.appendChild(outPop);
      popup.appendChild(outMenu);
    } catch (e) {
      logError(e);
    }

    // ── Section 2: Zotero Companion Stages (L0, L1, L3, L4, L5) ──
    const hasZoteroPeers = Boolean(
      Zotero.LibrarySentinel ||
      Zotero.TaxonomyNotetaker ||
      Zotero.QualitativeStudio ||
      Zotero.TaxonomyConstellation ||
      Zotero.EvidenceLoom ||
      Zotero.CitationProvenance ||
      Zotero.AtelierOrganon
    );
    if (hasZoteroPeers) {
      popup.appendChild(doc.createXULElement("menuseparator"));
    }

    const senOpen = Zotero.LibrarySentinel && (Zotero.LibrarySentinel.openWindow || Zotero.LibrarySentinel.api?.openWorkspace || Zotero.LibrarySentinel.api?.openSentinelWindow);
    if (senOpen) {
      addAction("🛡️ Inspect in Library Sentinel", () => {
        senOpen.call(Zotero.LibrarySentinel.openWindow ? Zotero.LibrarySentinel : Zotero.LibrarySentinel.api, { parentWin: win });
      });
    }

    const ntMod = Zotero.TaxonomyNotetaker;
    const ntApi = ntMod && (ntMod.api || ntMod);
    if (ntApi) {
      if (typeof ntApi.openDigestFromItems === "function") {
        addAction(`🗂️ Build 9-Slot Taxonomy Digest${batchSuffix}…`, () => {
          Promise.resolve(ntApi.openDigestFromItems(batchItems, { win })).catch(logError);
        });
      } else if (typeof ntApi.openDigestForCollectionOrLibrary === "function") {
        addAction("🗂️ Build 9-Slot Taxonomy Digest…", () => {
          Promise.resolve(ntApi.openDigestForCollectionOrLibrary(null, { win })).catch(logError);
        });
      }
      const tagTreeFn = ntApi.openTagTreeWindow || (ntMod && ntMod.openTagTreeWindow);
      if (typeof tagTreeFn === "function") {
        addAction("🌳 Open Nested Tag Tree Explorer…", () => {
          tagTreeFn.call(ntApi, win);
        });
      }
    }

    const qsMod = Zotero.QualitativeStudio;
    const qsOpen = qsMod && (qsMod.openWindow || qsMod.api?.openWindow);
    if (qsOpen) {
      const qsIds = batchItems.map((it) => it.id);
      addAction(`🏷️ Open Qualitative Studio${batchSuffix} (L1.5)`, () => {
        qsOpen.call(qsMod.openWindow ? qsMod : qsMod.api, { parentWin: win, itemIDs: qsIds, tab: "codebook" });
      });
      addAction("⚖️ Triangulate in Qualitative Studio (L1.5)", () => {
        qsOpen.call(qsMod.openWindow ? qsMod : qsMod.api, { parentWin: win, itemIDs: qsIds, tab: "triangulation" });
      });
    }

    if (Zotero.TaxonomyConstellation?.api?.openConstellationWindow) {
      addAction("🧬 Open Taxonomy Constellation", () => {
        Zotero.TaxonomyConstellation.api.openConstellationWindow({ scope: { kind: "selected" }, parentWin: win });
      });
    }

    const elMod = Zotero.EvidenceLoom;
    const elOpen = elMod && (elMod.openWindow || elMod.api?.openWindow);
    if (elOpen) {
      const elIds = batchItems.map((it) => it.id);
      addAction(`✍️ Weave in Evidence Loom${batchSuffix} (L3.5)`, () => {
        elOpen.call(elMod.openWindow ? elMod : elMod.api, { parentWin: win, itemIDs: elIds, tab: "loom" });
      });
    }

    if (Zotero.CitationProvenance?.api?.openAuditWindow) {
      addAction("🛡️ Audit Citation Provenance", () => {
        Zotero.CitationProvenance.api.openAuditWindow({ tab: "findings", parentWin: win });
      });
    }

    const orgMod = Zotero.AtelierOrganon;
    const orgOpen = orgMod && (orgMod.openWindow || orgMod.api?.openWorkbenchWindow || orgMod.api?.openWorkspace);
    if (orgOpen) {
      const targetIDs = batchItems.map((it) => it.id);
      const callOrganon = (opts) => {
        orgOpen.call(orgMod.openWindow ? orgMod : orgMod.api, Object.assign({ parentWin: win, itemIDs: targetIDs }, opts || {}));
      };
      addAction(`🧭 Ask in Atelier Organon${batchSuffix}`, () => {
        callOrganon({ tab: "workbench" });
      });
      if (typeof orgMod.openWindow === "function") {
        const orgMenu = doc.createXULElement("menu");
        orgMenu.setAttribute("label", "⚡ Organon Blueprints & Studio");
        const orgPop = doc.createXULElement("menupopup");
        addActionTo(orgPop, "📖 Explain Paper (/explain-paper)", () => callOrganon({ tab: "workbench", blueprintCmd: "/explain-paper", autoRun: true }));
        if (batchItems.length >= 2) {
          addActionTo(orgPop, `⚖️ Compare Selected Papers (/compare-selected · ${batchItems.length})`, () =>
            callOrganon({ tab: "workbench", blueprintCmd: "/compare-selected", autoRun: true })
          );
        }
        addActionTo(orgPop, "🔬 Extract Methods & Design (/extract-methods)", () => callOrganon({ tab: "workbench", blueprintCmd: "/extract-methods", autoRun: true }));
        addActionTo(orgPop, "🎯 Q&A With Page Citations (/qa-with-pages)", () => callOrganon({ tab: "workbench", blueprintCmd: "/qa-with-pages" }));
        orgPop.appendChild(doc.createXULElement("menuseparator"));
        addActionTo(orgPop, "📐 Open Visual Blueprint Studio (L5)…", () => callOrganon({ tab: "studio" }));
        orgMenu.appendChild(orgPop);
        popup.appendChild(orgMenu);
      }
    }

    // ── Section 3: Cross-Platform Obsidian Suite Bridge (L0 -> L5) ──
    try {
      const pgz =
        (win && win.AporiaPipelineGuideZotero) ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
        (Zotero && Zotero.AporiaPipelineGuideZotero) ||
        null;
      if (pgz && typeof pgz.launchObsidianSuiteTargetFromZotero === "function") {
        popup.appendChild(doc.createXULElement("menuseparator"));
        const obsMenu = doc.createXULElement("menu");
        obsMenu.setAttribute("label", "🟣 Open in Obsidian Suite (L0 → L5)");
        const obsPop = doc.createXULElement("menupopup");
        let groupLibId = "";
        try {
          const lib = Zotero.Libraries && typeof Zotero.Libraries.get === "function" ? Zotero.Libraries.get(item.libraryID) : null;
          if (lib && lib.libraryType === "group" && lib.groupID) groupLibId = String(lib.groupID);
        } catch (_) {}
        const baseParams = {
          key: String(item.key || ""),
          libraryID: groupLibId,
          citekey: String((meta && meta.citekey) || ""),
        };
        const launchObsItem = (target, guideId, stageId, extra) => {
          pgz.launchObsidianSuiteTargetFromZotero(Zotero, win, doc, target, {
            guideId,
            stageId,
            params: Object.assign({}, baseParams, extra || {}),
          });
        };
        if (meta && meta.obsNoteLinkUrl) {
          addActionTo(obsPop, "📝 Open Linked Literature Note in Obsidian ↗", () => launchExternalUri(meta.obsNoteLinkUrl), { selectSingle: true });
        } else {
          addActionTo(obsPop, "📝 Locate / Open Literature Note in Obsidian ↗", () => launchObsItem("open-lit-note", "zotero-desk", "l0"), { selectSingle: true });
        }
        addActionTo(obsPop, "📚 Open Item in Zotero Desk (L0 · Library & Loupe) ↗", () => launchObsItem("zotero-desk", "zotero-desk", "l0"), { selectSingle: true });
        addActionTo(obsPop, "🏷️ Open in Qualitative Studio (L1.5 · Obsidian Vault) ↗", () => launchObsItem("qualitative-studio", "qualitative-studio", "l15"), { selectSingle: true });
        addActionTo(obsPop, "⚖️ Triangulate in Qualitative Studio (Obsidian Vault) ↗", () => launchObsItem("qualitative-studio", "qualitative-studio", "l15", { tab: "triangulation" }), { selectSingle: true });
        addActionTo(obsPop, "📊 Open Synthesis Matrix (L3 · .base Table) ↗", () => launchObsItem("synthesis-matrix", "taxonomy-constellation", "l3"));
        addActionTo(obsPop, "✍️ Open in Evidence Loom (L3.5 · Obsidian Vault) ↗", () => launchObsItem("evidence-loom", "evidence-loom", "l35"), { selectSingle: true });
        addActionTo(obsPop, "🔄 Open Vault Fleet Sync (L5 · Multi-Vault Matrix) ↗", () => launchObsItem("vault-fleet-sync", "vault-fleet-sync", "l5-fleet"));
        obsPop.appendChild(doc.createXULElement("menuseparator"));
        addActionTo(obsPop, "🗂️ Configure YAML Property Map (Frontmatter Schema) ↗", () => launchObsItem("yaml-schema", null, "l3"));
        obsMenu.appendChild(obsPop);
        popup.appendChild(obsMenu);
      }
    } catch (e) {
      logError(e);
    }

    // ── Section 4: Suite Orchestration & Diagnostics ──
    popup.appendChild(doc.createXULElement("menuseparator"));
    addAction("🎛️ Open Aporia Atelier Command Center", () => {
      openCommandCenterWindow({ parentWin: win, tab: "cockpit" });
    });
    addAction("📜 Active Study Chronicle (L0 → L5 Ledger)", () => {
      openCommandCenterWindow({ parentWin: win, tab: "chronicle" });
    });
    const pgzBottom =
      (win && win.AporiaPipelineGuideZotero) ||
      (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
      (Zotero && Zotero.AporiaPipelineGuideZotero) ||
      null;
    if (pgzBottom && typeof pgzBottom.openSuiteDoctorDialog === "function") {
      addAction("🩺 Organon Suite Doctor (F4)", () => {
        pgzBottom.openSuiteDoctorDialog(doc, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage (Zotero)",
        });
      });
    }

    popupset.appendChild(popup);
    try {
      if (screenX !== null && screenY !== null && typeof popup.openPopupAtScreen === "function") {
        popup.openPopupAtScreen(screenX, screenY, false);
      } else if (typeof popup.openPopup === "function") {
        popup.openPopup(anchorEl, "after_start", 0, 2, false, false);
      }
    } catch (_) {
      try {
        if (typeof popup.openPopup === "function") {
          popup.openPopup(anchorEl, "after_start", 0, 2, false, false);
        }
      } catch (e2) {
        logError(e2);
      }
    }
  }

  async function registerSuiteItemTreeColumn() {
    if (!Zotero.ItemTreeManager || typeof Zotero.ItemTreeManager.registerColumn !== "function") {
      return null;
    }
    const enabled = getPref("enableSuiteColumn", true) !== false;
    if (!enabled) {
      await unregisterSuiteItemTreeColumn();
      return null;
    }
    if (suiteColumnID) return suiteColumnID;

    try {
      const zMajor = (Zotero && Zotero.version) ? (parseInt(String(Zotero.version), 10) || 0) : 0;
      const colSpec = {
        dataKey: SUITE_COLUMN_DATA_KEY,
        label: "Atelier",
        pluginID: addonID || "zotero-taxonomy-triage@asstrole",
        enabledTreeIDs: ["main"],
        flex: 0,
        minWidth: 88,
        width: "108",
        showInColumnPicker: true,
        columnPickerSubMenu: false,
        zoteroPersist: ["width", "hidden", "sortDirection"],
        dataProvider: (item) => {
          try {
            const meta = inspectSuiteSignalsForItemSync(item);
            return meta && meta.signals ? meta.signals.sortText : "";
          } catch (_) {
            return "";
          }
        },
        renderCell(index, data, column, _isFirstColumn, doc) {
          const XHTML_NS = "http://www.w3.org/1999/xhtml";
          const win =
            (doc && doc.defaultView) ||
            (this && this.window) ||
            (Zotero.getMainWindow && Zotero.getMainWindow());
          const targetDoc = doc || (win && win.document);
          if (!targetDoc) return null;
          ensureSuiteColumnStyle(targetDoc);

          const cell = targetDoc.createElementNS(XHTML_NS, "span");
          cell.className = `cell ${(column && column.className) || ""}`.trim();

          // Zotero 10 PluginAPIBase wraps renderCell in an arrow function (stripping `this`),
          // so fall back to ZoteroPane.itemsView.getRow(index) when `this.getRow` is absent.
          let rowItem = null;
          try {
            const treeView =
              (this && typeof this.getRow === "function" ? this : null) ||
              (win && win.ZoteroPane && win.ZoteroPane.itemsView) ||
              (Zotero.getActiveZoteroPane && Zotero.getActiveZoteroPane()?.itemsView);
            const row = treeView && typeof treeView.getRow === "function" ? treeView.getRow(index) : null;
            if (row && row.ref) rowItem = row.ref;
          } catch (_) {}

          if (rowItem && typeof rowItem.isRegularItem === "function" && !rowItem.isRegularItem()) {
            return cell;
          }

          const wrap = targetDoc.createElementNS(XHTML_NS, "span");
          wrap.className = "tpt-suite-col-wrap";
          cell.appendChild(wrap);

          const meta = rowItem ? inspectSuiteSignalsForItemSync(rowItem) : null;
          const sig = meta && meta.signals ? meta.signals : null;
          const hasAny = Boolean(sig && sig.hasAny);
          if (sig && sig.summaryTip) cell.setAttribute("title", sig.summaryTip);

          // Bind instant 1-click activation on left-button mousedown (preventing Zotero's
          // virtualized-table selection re-render from swallowing click between mousedown & mouseup).
          const bindInstantPress = (el, onActivate) => {
            let firedAt = 0;
            el.addEventListener("mousedown", (ev) => {
              if (ev.button !== undefined && ev.button !== 0) return;
              ev.preventDefault();
              ev.stopPropagation();
              firedAt = Date.now();
              onActivate(ev);
            });
            el.addEventListener("click", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (Date.now() - firedAt < 400) return;
              onActivate(ev);
            });
          };

          if (sig && sig.triageLabel) {
            const tPill = targetDoc.createElementNS(XHTML_NS, "span");
            tPill.className = `tpt-suite-pill ${sig.triageTone || "is-triaged"}`;
            tPill.textContent = sig.triageLabel;
            tPill.setAttribute("role", "button");
            tPill.setAttribute("draggable", "false");
            tPill.setAttribute("title", `Taxonomy Triage: ${sig.triageTier} — Left-click for Research Radar · Right-click to change Reading Tier`);
            bindInstantPress(tPill, () => {
              if (rowItem) focusItemInRadarPane(rowItem, targetDoc.defaultView || Zotero.getMainWindow());
            });
            tPill.addEventListener("contextmenu", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (rowItem) openSuiteTierQuickPopup(tPill, rowItem, targetDoc, ev);
            });
            wrap.appendChild(tPill);
          }

          if (sig && sig.hasVisualBook) {
            const vbPill = targetDoc.createElementNS(XHTML_NS, "span");
            vbPill.className = "tpt-suite-pill is-vb";
            vbPill.textContent = "VB";
            vbPill.setAttribute("role", "button");
            vbPill.setAttribute("draggable", "false");
            vbPill.setAttribute("title", `Visual Book (${(sig.visualBookKind || "pdf").toUpperCase()}) — click to open`);
            bindInstantPress(vbPill, () => {
              if (rowItem) openVisualBookForSuiteItem(rowItem, meta);
            });
            wrap.appendChild(vbPill);
          }

          if (sig && sig.provenanceStatus) {
            const pPill = targetDoc.createElementNS(XHTML_NS, "span");
            const pTone = sig.provenanceTone === "is-bad" ? "bad" : sig.provenanceTone === "is-warn" ? "warn" : "ok";
            pPill.className = `tpt-suite-pill is-prov-${pTone}`;
            pPill.textContent = pTone === "bad" ? "✕" : pTone === "warn" ? "⚠" : (sig.provenanceScore !== null ? `✓ ${sig.provenanceScore}` : "✓");
            pPill.setAttribute("role", "button");
            pPill.setAttribute("draggable", "false");
            pPill.setAttribute("title", `Citation Provenance: ${sig.provenanceStatus}${sig.provenanceScore !== null ? ` (${sig.provenanceScore}/100)` : ""} — click to audit`);
            bindInstantPress(pPill, () => {
              const targetWin = targetDoc.defaultView || Zotero.getMainWindow();
              if (Zotero.CitationProvenance?.api?.openAuditWindow) {
                Zotero.CitationProvenance.api.openAuditWindow({ tab: "findings", parentWin: targetWin });
              } else if (rowItem) {
                focusItemInRadarPane(rowItem, targetWin);
              }
            });
            wrap.appendChild(pPill);
          }

          if (sig && sig.hasOrganonNote) {
            const aoPill = targetDoc.createElementNS(XHTML_NS, "span");
            aoPill.className = "tpt-suite-pill is-ao";
            aoPill.textContent = "AO";
            aoPill.setAttribute("role", "button");
            aoPill.setAttribute("draggable", "false");
            aoPill.setAttribute("title", "Atelier Organon synthesis note — click to open in Atelier Organon");
            bindInstantPress(aoPill, () => {
              const targetWin = targetDoc.defaultView || Zotero.getMainWindow();
              const orgMod = Zotero.AtelierOrganon;
              const orgOpen = orgMod && (orgMod.openWindow || orgMod.api?.openWorkbenchWindow || orgMod.api?.openWorkspace);
              if (orgOpen && rowItem) {
                orgOpen.call(orgMod.openWindow ? orgMod : orgMod.api, { parentWin: targetWin, tab: "workbench", itemIDs: [rowItem.id] });
              } else if (rowItem) {
                focusItemInRadarPane(rowItem, targetWin);
              }
            });
            wrap.appendChild(aoPill);
          }

          if (rowItem) {
            const actBtn = targetDoc.createElementNS(XHTML_NS, "span");
            actBtn.className = "tpt-suite-act-btn";
            actBtn.textContent = hasAny ? "⋯" : "+";
            actBtn.setAttribute("role", "button");
            actBtn.setAttribute("draggable", "false");
            actBtn.setAttribute("title", hasAny ? "All L0 → L5 Aporia Atelier actions for this item" : "Run Triage or open any L0 → L5 Aporia Atelier tool for this item");
            bindInstantPress(actBtn, (ev) => {
              openSuiteColumnActionPopup(actBtn, rowItem, meta, targetDoc, ev);
            });
            actBtn.addEventListener("contextmenu", (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              openSuiteColumnActionPopup(actBtn, rowItem, meta, targetDoc, ev);
            });
            wrap.appendChild(actBtn);
          } else if (data) {
            wrap.textContent = String(data);
          }

          return cell;
        },
      };
      if (!zMajor || zMajor < 10) colSpec.defaultIn = ["default"];
      const regID = await Zotero.ItemTreeManager.registerColumn(colSpec);
      suiteColumnID = regID || null;
      if (suiteColumnID && typeof Zotero.getMainWindows === "function") {
        for (const w of Zotero.getMainWindows()) {
          if (!isDead(w) && w.document) ensureSuiteColumnStyle(w.document);
        }
      }
    } catch (e) {
      logError(e);
      suiteColumnID = null;
    }
    return suiteColumnID;
  }

  async function unregisterSuiteItemTreeColumn() {
    if (suiteColumnID && Zotero.ItemTreeManager?.unregisterColumn) {
      try {
        await Zotero.ItemTreeManager.unregisterColumn(suiteColumnID);
      } catch (e) {
        logError(e);
      }
      suiteColumnID = null;
    }
    removeSuiteColumnStyles();
  }

  async function compileCollectionNotebookLMPacket(col, parentWin = null) {
    if (!col) return null;
    const win = parentWin || Zotero.getMainWindow();
    const libID = col.libraryID || getSelectedLibraryID();
    await scanLibraryCorpusForSaturation(libID);
    const scopeKey = `col:${col.id}`;
    const resolved = await resolveZoteroNotebookLMScopeAsync(scopeKey, libID);
    if (resolved && Array.isArray(resolved.items) && resolved.items.length > 0) {
      const ledger = getActiveNotebookLMLedger();
      const compiled = CommandCenterCore.compileNotebookLMStudioPacket(resolved.items, resolveTaxonomy(), {
        scopeName: col.name || "Zotero Collection",
        ledger,
        mode: "full",
        dateISO: new Date().toISOString().slice(0, 10),
      });
      await exportNotebookLMPacketViaPicker(win, compiled);
    }
    openCommandCenterWindow({
      parentWin: win,
      tab: "notebooklm",
      notebooklmScopeKey: scopeKey,
    });
    return scopeKey;
  }

  async function launchTargetedBatchForObjective(prof = null, { collectionID = null, parentWin = null } = {}) {
    const activePane = getActiveZoteroPaneSafe();
    const mainWin = activePane?.document?.defaultView || Zotero.getMainWindow();
    const win = parentWin || mainWin;
    const pane = (win && win.ZoteroPane) || activePane || (mainWin && mainWin.ZoteroPane) || null;
    const selectedLibID = getSelectedLibraryID();

    let col = null;
    if (collectionID) {
      try {
        col =
          (Zotero.Collections && typeof Zotero.Collections.getAsync === "function"
            ? await Zotero.Collections.getAsync(collectionID)
            : Zotero.Collections.get(collectionID)) || null;
      } catch (_) {}
    }
    if (!col && prof && prof.linkedCollection) {
      const want = String(prof.linkedCollection).trim().toLowerCase();
      try {
        const allCols = (await Zotero.Collections.getByLibrary(selectedLibID, true)) || [];
        col =
          allCols.find(
            (c) => c && (String(c.key || "").toLowerCase() === want || String(c.name || "").toLowerCase() === want)
          ) || null;
      } catch (_) {}
    }
    if (!col) {
      col = getActiveSelectedCollection(pane);
    }

    let effLibID = (col && col.libraryID) || selectedLibID;
    let caps = inspectZoteroLibraryCapabilities(effLibID);
    if (!caps.canWriteNotes) {
      Services.prompt.alert(
        win,
        "Read-Only Zotero Group",
        caps.readOnlyTooltip || "This Zotero library is read-only. Switch to an editable library or collection."
      );
      return null;
    }

    let targets = [];
    let scopeLabel = caps.libraryName || "Zotero Library";
    if (col) {
      const res = await getCollectionPDFs(col);
      targets = res.targets || [];
      scopeLabel = res.collectionName || col.name || scopeLabel;
    }
    if (!targets.length) {
      // Fall back to selected items in main ZoteroPane using canonical resolveTargetPDFs descriptors
      const sel = pane?.getSelectedItems?.() || [];
      if (sel.length) {
        const selLibID = sel[0]?.libraryID || effLibID;
        if (selLibID !== effLibID) {
          effLibID = selLibID;
          caps = inspectZoteroLibraryCapabilities(effLibID);
          if (!caps.canWriteNotes) {
            Services.prompt.alert(
              win,
              "Read-Only Zotero Group",
              caps.readOnlyTooltip || "Selected items belong to a read-only Zotero Group library."
            );
            return null;
          }
        }
        targets = await resolveTargetPDFs(sel);
        if (targets.length) scopeLabel = `Selected (${targets.length})`;
      }
    }
    if (!targets.length) {
      Services.prompt.alert(
        win,
        "Targeted Batch Queue",
        `Select a Zotero collection or items containing PDFs (or set a Linked Collection on “${prof ? prof.name : "this Objective"}”).`
      );
      return null;
    }

    const prefix = prof ? `🎯 ${prof.name}` : "🧠 Targeted Batch";
    return openBatchDialog({
      title: `${prefix} — ${scopeLabel} (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
      targets,
      modeHint: "highlights+summary",
      preArmedProfileIds: prof && prof.id ? [prof.id] : null,
    });
  }

  function registerReaderMenu() {
    if (!Zotero.Reader?.registerEventListener) return;
    if (!readerMenuHandler) {
      readerMenuHandler = (event) => {
        try {
          const { reader, append } = event;
          if (!reader?.itemID) return;
          append({
            label: "🧠 Taxonomy Triage: Analyze PDF…",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) openSinglePdfWorkspace(att).catch(logError);
            },
          });
          append({
            label: "📡 Inspect in Research Radar",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) focusItemInRadarPane(att, Zotero.getMainWindow());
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
          const curCaps = inspectZoteroLibraryCapabilities(curAtt?.libraryID);
          const canWriteNotes = !curCaps || curCaps.editable !== false;
          if (canWriteNotes) {
            append({
              label: "🧹 Clear [AI] First-Pass Highlights Only on This PDF",
              onCommand: async () => {
                const att = await Zotero.Items.getAsync(reader.itemID);
                if (att) runInteractiveClear(att).catch(logError);
              },
            });
            append({
              label: "🗑️ Undo / Clear All Triage Assets on This PDF…",
              onCommand: async () => {
                const att = await Zotero.Items.getAsync(reader.itemID);
                if (att) runInteractiveClearAllTriage([att]).catch(logError);
              },
            });
          }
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
            label: "🧠 Taxonomy Triage: Analyze PDF…",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) openSinglePdfWorkspace(att).catch(logError);
            },
          });
          append({
            label: "📡 Inspect in Research Radar",
            onCommand: async () => {
              const att = await Zotero.Items.getAsync(reader.itemID);
              if (att) focusItemInRadarPane(att, Zotero.getMainWindow());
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
          const curCaps = inspectZoteroLibraryCapabilities(curAtt?.libraryID);
          const canWriteNotes = !curCaps || curCaps.editable !== false;
          if (canWriteNotes) {
            append({
              label: "🧹 Clear [AI] First-Pass Highlights Only on This PDF",
              onCommand: async () => {
                const att = await Zotero.Items.getAsync(reader.itemID);
                if (att) runInteractiveClear(att).catch(logError);
              },
            });
            append({
              label: "🗑️ Undo / Clear All Triage Assets on This PDF…",
              onCommand: async () => {
                const att = await Zotero.Items.getAsync(reader.itemID);
                if (att) runInteractiveClearAllTriage([att]).catch(logError);
              },
            });
          }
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
          btn.title = "Taxonomy Triage: Analyze PDF…";
          btn.setAttribute("aria-label", btn.title);
          btn.addEventListener("click", async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const att = await Zotero.Items.getAsync(reader.itemID);
            if (att) openSinglePdfWorkspace(att).catch(logError);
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
        scripts: [
          rootURI + "content/pipeline-guide-core.js",
          rootURI + "content/pipeline-guide-zotero.js",
          rootURI + "content/preferences.js",
        ],
        stylesheets: [rootURI + "content/pipeline-guide-zotero.css"],
        label: "Taxonomy Triage",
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
      CommandCenterCore,
      ResearcherCommandCenterCore: CommandCenterCore,
      resolveTaxonomy,
      getPaletteSyncStatus,
      syncPaletteFromNoteTaker,
      exportPaletteJSON,
      importPaletteJSON,
      getResearchProfiles,
      setResearchProfiles,
      getActiveResearchProfiles,
      exportObjectivesJSON,
      importObjectivesJSON,
      getProviderSwitcherState,
      switchActiveProviderModel,
      saveTextFileViaPicker,
      saveBinaryFileViaPicker,
      loadTextFileViaPicker,
      loadTaxonomyFileViaPicker,
      saveResearchObjectiveAsZoteroNote,
      saveBatchTriageReportNote,
      listSavedMethodologyNotes,
      importFromMethodologyText,
      importFromRefiQdaBytes,
      exportRefiQdaCodebookViaPicker,
      exportRefiQdaViaPicker,
      buildPlanFromExistingAnnotations,
      searchLibrarySources,
      getSelectedItems: getSelectedItemsFallback,
      extractZoteroItemContext,
      autoFindLibrarySourcesForProfile,
      distillProfileFrameworkBrief,
      showObjectivesGuide,
      listProviderModels,
      listProviderModelsForTier,
      getTierLlmConfig,
      ensureLlmReady,
      validateLlmConfig,
      getFrontierTierInfo,
      getObsidianVaultName,
      findObsidianVisualBookLinkSync,
      buildObsidianVisualBookUri,
      testConnection,
      testConnectionForTier,
      getRunHistoryForZoteroItem,
      estimatePass2SavingsForZoteroItem,
      runSurgicalPass2ResynthesisForItem,
      restoreRunSnapshotForZoteroItem,
      runAuthoringDistill,
      runAuthoringScaffold,
      runAuthoringCritique,
      runAuthoringNeoteric,
      saveForkedNeotericObjective,
      isSourcePDFAttachment,
      getTargetPDF,
      resolveTargetPDFs,
      getCollectionPDFs,
      extractPages,
      extractModalityPages,
      hydrateZoteroItemsForFullTextNotebookLM,
      analyze,
      apply,
      buildOfflineVisualBoard,
      clearAIHighlights,
      inspectTriageAssetsForTargets,
      clearAllTriageAssets,
      runInteractiveClearAllTriage,
      openPreview,
      openObjectivesDialog,
      openContextSourcePicker,
      resolveDroppedZoteroPDFs,
      openBatchDialog,
      openSinglePdfWorkspace,
      showQuickStartGuide,
      runInteractive,
      runInteractiveBatchClear,
      runInteractiveOfflineVisualBoard,
      getNoteCodingStatus,
      autoHighlightNoteText,
      applyNoteHtmlHighlights,
      stripAINoteHtmlHighlights,
      resolveTargetNotes,
      clearAINoteHighlights,
      isAtelierUnlocked,
      isAtelierThemesVisible,
      getVisualThemeOptions,
      setShowAtelierThemes,
      unlockAtelierThemes,
      playStudioFocusChime,
      getFocusChimeEnabled,
      setFocusChimeEnabled,
      recordTriagedAndCheckMilestone,
      syncPaletteAcrossSuite,
      getSuiteHealthStatus,
      browseDisciplinePresetsDialog,
      launchLivePlayground,
      openCommandCenterWindow,
      openPreferencesPane,
      onCommandCenterChange,
      getSavedPacks,
      setSavedPacks,
      getWorkspaceSnapshots,
      setWorkspaceSnapshots,
      getSavedPalettes,
      setSavedPalettes,
      getActiveStudyPackId,
      setActiveStudyPackId,
      getCurrentBatchDefaults,
      getCommandCenterWorkspaceState,
      applyPaletteLocally,
      applyCommandCenterWorkspaceState,
      saveCurrentAsStudyPack,
      installStudyPack,
      deactivateStudyPack,
      isConstellationInstalled,
      openConstellationWorkspace,
      restoreWorkspaceSnapshotById,
      saveManualWorkspaceSnapshot,
      deleteWorkspaceSnapshotById,
      getSuitePalettePeers,
      broadcastPaletteToSuite,
      getDetectedSuitePlugins,
      getObsidianCompanionSuitePlugins,
      scanLibraryCorpusForSaturation,
      scanZoteroResearchAssets,
      selectZoteroAsset,
      openZoteroAsset,
      revealZoteroAssetFile,
      bundleAndShareZoteroAssetsViaPicker,
      trashZoteroResearchAssets,
      exportTriageAnalyticsViaPicker,
      saveMethodsTransparencyAsZoteroNote,
      exportColleagueShareKitViaPicker,
      pickQualitativeQdcForShareKit,
      stageAssetsInShareKit,
      unstageAssetsFromShareKit,
      clearShareKitCart,
      getStagedShareAssetIds,
      revealLocalFilePath,
      loadColleagueDiffFileViaPicker,
      loadChronicleFileViaPicker,
      inspectZoteroLibraryCapabilities,
      getSelectedLibraryID,
      getCoderId,
      setCoderId,
      hasExplicitCoderId,
      getGroupWriteContext,
      writeOutputAsset,
      resolveClearContext,
      findGroupStandardPinNote,
      getGroupStandardStatus,
      pinPackAsGroupStandard,
      syncFromGroupStandard,
      refreshGroupStandardBanner,
      scanGroupCollectionForIRR,
      getSelectedCollectionInfo,
      loadIrrCodingFilesViaPicker,
      getAdjudicationLog,
      saveAdjudicationLog,
      saveAdjudicationLogAsZoteroNote,
      getActiveAnalyticsChartId,
      setActiveAnalyticsChartId,
      getAnalyticsVelocityBucket,
      setAnalyticsVelocityBucket,
      getLiveConstellationContext,
      getNotebookLMLedgers,
      getActiveNotebookLMLedger,
      setActiveNotebookLMLedgerId,
      upsertNotebookLMLedger,
      markActiveNotebookLMLedgerSynced,
      listZoteroNotebookLMScopes,
      resolveZoteroNotebookLMScopeSync,
      listZoteroNotebookLMScopesAsync,
      resolveZoteroNotebookLMScopeAsync,
      hydrateZoteroItemsForFullTextNotebookLM,
      safeGetField,
      sanitizeNoteHtmlAllowlist,
      validateLocalRequest,
      setItemReadingTier,
      exportNotebookLMPacketViaPicker,
      exportNotebookLMPromptViaPicker,
      exportAllNotebookLMPromptsViaPicker,
      saveNotebookLMSynthesisAsZoteroNote,
      getHandymanShowMottos,
      setHandymanShowMottos,
      getHandymanMottoIndex,
      setHandymanMottoIndex,
      runZoteroHandymanSweep,
      backfillZoteroSummaryLedgers,
      repairBrokenZoteroNoteUris,
      getRadarSectionId: () => radarSectionID,
      getSuiteColumnId: () => suiteColumnID,
      registerSuiteItemTreeColumn,
      unregisterSuiteItemTreeColumn,
      inspectSuiteSignalsForItemSync,
      buildItemRadarSnapshot,
      compileCollectionNotebookLMPacket,
      launchTargetedBatchForObjective,
      _lastCorpusItems: lastCorpusSaturationItems,
    },
    hooks: {
      async onStartup() {
        alive = true;
        registerWithSuiteRegistry();
        registerReaderMenu();
        await registerPrefPane();
        if (Zotero.Prefs && typeof Zotero.Prefs.registerObserver === "function" && !consolidateMenusObserverId) {
          try {
            consolidateMenusObserverId = Zotero.Prefs.registerObserver(PREF + "consolidateMenus", () => {
              try {
                const reg = Zotero.ResearcherSuiteRegistry;
                if (reg && typeof reg.notify === "function") {
                  reg.notify("pref-change", { id: "zotero-taxonomy-triage", pref: "consolidateMenus" });
                } else if (reg && typeof reg.emit === "function") {
                  reg.emit("pref-change", { id: "zotero-taxonomy-triage", pref: "consolidateMenus" });
                } else if (reg && reg._listeners && typeof reg._listeners[Symbol.iterator] === "function") {
                  for (const fn of Array.from(reg._listeners)) {
                    try { fn("pref-change", { id: "zotero-taxonomy-triage", pref: "consolidateMenus" }); } catch (_) {}
                  }
                }
              } catch (_) {}
            });
          } catch (_) {}
        }
        for (const win of Zotero.getMainWindows()) addMainMenus(win);
        registerItemPaneRadarSection();
        await registerSuiteItemTreeColumn();
        try {
          if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function") {
            const pgCore = typeof AporiaPipelineGuideCore !== "undefined" ? AporiaPipelineGuideCore : null;
            void AporiaPipelineGuideZotero.getZoteroChronicleRuntime(Zotero, pgCore).ensureLoaded();
          }
        } catch (_) {}
        try {
          if (Zotero.Server && Zotero.Server.Endpoints) {
            const SelectionEndpoint = function () {};
            SelectionEndpoint.prototype = {
              supportedMethods: ["GET"],
              init: async function (request) {
                try {
                  const guardErr = validateLocalRequest(request, {
                    requireAllowHeader: true,
                    allowApiVersionHeader: true,
                  });
                  if (guardErr) return guardErr;
                  const items = getSelectedItemsFallback() || [];
                  const colInfo = getSelectedCollectionInfo();
                  const col = colInfo
                    ? {
                        libraryID: colInfo.libraryID ?? null,
                        collectionID: colInfo.collectionID ?? null,
                        collectionName: String(colInfo.collectionName || ""),
                        caps: colInfo.caps
                          ? {
                              mode: colInfo.caps.mode || "",
                              isGroup: Boolean(colInfo.caps.isGroup),
                              libraryName: String(colInfo.caps.libraryName || ""),
                              editable: colInfo.caps.editable !== false,
                            }
                          : null,
                      }
                    : null;
                  const out = [];
                  for (const it of items) {
                    if (!it || it.deleted) continue;
                    let itemType = "";
                    try {
                      itemType =
                        typeof it.itemType === "string"
                          ? it.itemType
                          : (Zotero.ItemTypes?.getName?.(it.itemTypeID) || "");
                    } catch (_) {}
                    out.push({
                      id: it.id,
                      key: it.key,
                      libraryID: it.libraryID,
                      itemType,
                      title: safeGetField(it, "title"),
                    });
                  }
                  const activeReaderPages = [];
                  try {
                    const readers = Array.isArray(Zotero.Reader?._readers) ? Zotero.Reader._readers : [];
                    for (const rd of readers) {
                      if (!rd || !rd.itemID) continue;
                      const attItem = Zotero.Items?.get?.(rd.itemID) || null;
                      if (!attItem || attItem.deleted) continue;
                      const parentItem = attItem.parentID ? Zotero.Items?.get?.(attItem.parentID) || null : null;
                      const pIdxRaw =
                        rd._state?.pageIndex ??
                        rd._internalReader?._state?.primaryViewState?.pageIndex ??
                        null;
                      const pIdx = Number.isFinite(Number(pIdxRaw)) ? Math.max(0, Math.trunc(Number(pIdxRaw))) : 0;
                      const pLbl = String(
                        rd._state?.pageLabel ||
                        rd._internalReader?._state?.primaryViewState?.pageLabel ||
                        (pIdx + 1)
                      ).trim() || String(pIdx + 1);
                      activeReaderPages.push({
                        attachmentKey: String(attItem.key || "").toUpperCase(),
                        parentKey: parentItem ? String(parentItem.key || "").toUpperCase() : "",
                        itemKey: String((parentItem || attItem).key || "").toUpperCase(),
                        libraryID: attItem.libraryID ?? null,
                        pageIndex: pIdx,
                        page: pIdx + 1,
                        pageLabel: pLbl,
                      });
                    }
                  } catch (_) {}
                  const shield = await loadZoteroIrbScrubberFailClosed();
                  const payload = {
                    plugin_active: true,
                    zotero_running: true,
                    zotero_version: String(Zotero.version || ""),
                    items: shield.active ? shield.scrubValue(out) : out,
                    collection: shield.active ? shield.scrubValue(col) : col,
                    active_reader_pages: shield.active ? shield.scrubValue(activeReaderPages) : activeReaderPages,
                  };
                  return [
                    200,
                    "application/json",
                    JSON.stringify(payload),
                  ];
                } catch (err) {
                  return [
                    500,
                    "application/json",
                    JSON.stringify({ ok: false, error: String((err && err.message) || err) }),
                  ];
                }
              },
            };
            Zotero.Server.Endpoints["/aporia-atelier/selection"] = SelectionEndpoint;

            // Vault-Free Loopback Suite Intelligence Endpoint for aporia-atelier-mcp v1.2.0+
            const SuiteIntelEndpoint = function () {};
            SuiteIntelEndpoint.prototype = {
              supportedMethods: ["GET"],
              init: async function (request) {
                try {
                  const guardErr = validateLocalRequest(request, { requireAllowHeader: true });
                  if (guardErr) return guardErr;

                  const query = (request && request.query) || {};
                  const qFilter = String(query.q || "").trim().toLowerCase();
                  const slotFilter = String(query.slot || "").trim();
                  const parsedLimit = parseInt(query.limit, 10);
                  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(500, parsedLimit) : 150;

                  const reg = Zotero.ResearcherSuiteRegistry;
                  const listFn = reg && (reg.listPlugins || reg.list);
                  const regList = typeof listFn === "function" ? listFn.call(reg) : [];
                  const plugins = regList.map((p) => ({
                    id: p.id,
                    name: p.name || p.id,
                    layer: p.layer != null ? p.layer : null,
                    version: p.version || "",
                  }));

                  const tax = resolveTaxonomy();
                  const slots = Array.isArray(tax && tax.slots) ? tax.slots : [];
                  const profiles = (getResearchProfiles() || []).map((pr) => ({
                    id: pr.id,
                    name: pr.name || pr.title || pr.id,
                    studyTag: pr.studyTag || "",
                    objective: pr.objective || "",
                    lenses: Array.isArray(pr.lenses) ? pr.lenses : [],
                    armedInBatch: Boolean(pr.enabledInBatch !== false),
                    armedInConstellation: Boolean(pr.enabledInConstellation !== false),
                    archived: Boolean(pr.archived),
                  }));

                  const includeSegments =
                    String(query.include_segments == null ? "1" : query.include_segments) !== "0" &&
                    Number(query.limit) !== 0;
                  const codedSegments = [];
                  if (includeSegments) {
                    try {
                      const libID = getSelectedLibraryID() || Zotero.Libraries.userLibraryID;
                      const uriPrefix = zoteroLibraryLinkPrefix(libID);
                      const allRegular = ((await Zotero.Items.getAll(libID, true, false)) || []).slice(0, 2000);
                      for (const item of allRegular) {
                        if (codedSegments.length >= limit) break;
                        if (!item || item.deleted || typeof item.isRegularItem !== "function" || !item.isRegularItem()) continue;
                        const title = safeGetField(item, "title");
                        const extra = safeGetField(item, "extra");
                        const rawDate = safeGetField(item, "date");
                        const ckM = /^\s*(?:Citation Key|tex\.ids)\s*:\s*([^\s,;]+)/im.exec(extra);
                        const yrM = /\b(1[5-9]\d{2}|20\d{2})\b/.exec(rawDate);
                        const citekey = safeGetField(item, "citationKey").trim() || (ckM ? ckM[1] : "") || item.key;
                        const year = yrM ? yrM[1] : "";
                        const attIds = typeof item.getAttachments === "function" ? item.getAttachments() || [] : [];
                        if (!attIds.length) continue;
                        let atts = [];
                        if (Zotero.Items && typeof Zotero.Items.getAsync === "function") {
                          const rawAtts = await Zotero.Items.getAsync(attIds);
                          atts = Array.isArray(rawAtts) ? rawAtts : rawAtts ? [rawAtts] : [];
                        } else if (Zotero.Items && typeof Zotero.Items.get === "function") {
                          atts = attIds.map((aid) => Zotero.Items.get(aid)).filter(Boolean);
                        }
                        for (const att of atts) {
                          if (codedSegments.length >= limit) break;
                          if (!att || att.deleted || typeof att.isPDFAttachment !== "function" || !att.isPDFAttachment() || typeof att.getAnnotations !== "function") continue;
                          for (const ann of att.getAnnotations() || []) {
                            if (codedSegments.length >= limit) break;
                            if (!ann || ann.deleted) continue;
                            const txt = String(ann.annotationText || "").replace(/\s+/g, " ").trim();
                            const cmt = String(ann.annotationComment || "").replace(/\s+/g, " ").trim();
                            if (!txt && !cmt) continue;
                            const colHex = TriageCore.validHex(ann.annotationColor || "", "#FFD400");
                            let matchedSlot = slots.find((s) => String(s.hex || "").toUpperCase() === colHex.toUpperCase()) || null;
                            const slotNum = matchedSlot ? String(matchedSlot.num) : "";
                            if (slotFilter && slotNum !== slotFilter) continue;
                            if (
                              qFilter &&
                              !txt.toLowerCase().includes(qFilter) &&
                              !cmt.toLowerCase().includes(qFilter) &&
                              !title.toLowerCase().includes(qFilter) &&
                              !String(citekey).toLowerCase().includes(qFilter)
                            ) {
                              continue;
                            }
                            const page = String(ann.annotationPageLabel || "").trim() || "1";
                            codedSegments.push({
                              source: "zotero-pdf-annotation",
                              itemKey: item.key,
                              attachmentKey: att.key,
                              annotationKey: ann.key,
                              citekey,
                              title,
                              year,
                              page,
                              slot: slotNum,
                              slotName: matchedSlot ? matchedSlot.name : colHex,
                              color: colHex,
                              text: txt,
                              comment: cmt,
                              isAi: /^\[AI\]/i.test(cmt),
                              zoteroUri: `zotero://open-pdf/${uriPrefix}/items/${att.key}?page=${encodeURIComponent(page)}&annotation=${ann.key}`,
                            });
                          }
                        }
                      }
                    } catch (_) {}
                  }

                  let chronicleInfo = null;
                  try {
                    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function") {
                      const pgCore = typeof AporiaPipelineGuideCore !== "undefined" ? AporiaPipelineGuideCore : null;
                      const zRt = AporiaPipelineGuideZotero.getZoteroChronicleRuntime(Zotero, pgCore);
                      const timeoutWin = Zotero.getMainWindow?.() || (typeof globalThis !== "undefined" ? globalThis : null);
                      const delayFn = timeoutWin && typeof timeoutWin.setTimeout === "function" ? timeoutWin.setTimeout.bind(timeoutWin) : null;
                      if (delayFn) {
                        await Promise.race([
                          zRt.ensureLoaded(),
                          new Promise((resolve) => delayFn(resolve, 1500)),
                        ]);
                      } else {
                        await zRt.ensureLoaded();
                      }
                      const store = zRt.getStore();
                      if (store.settings.chronicleCrossAppSync) {
                        const cur = zRt.getActiveChronicle();
                        const traffic = zRt.getTrafficLights(cur);
                        chronicleInfo = {
                          enabled: true,
                          studyId: cur.studyId,
                          studyName: cur.studyName,
                          updatedAt: cur.updatedAt,
                          overallStatus: traffic.overallStatus,
                          overallLabel: traffic.overallLabel,
                          completedCount: traffic.completedCount,
                          totalStages: traffic.totalStages,
                          chronicle: cur,
                        };
                      } else {
                        chronicleInfo = { enabled: false, reason: "cross-app-sync-disabled" };
                      }
                    }
                  } catch (_) {}

                  const libraries = [];
                  try {
                    if (Zotero.Libraries) {
                      const userLibId = Zotero.Libraries.userLibraryID;
                      const userLib = typeof Zotero.Libraries.get === "function" ? Zotero.Libraries.get(userLibId) : null;
                      libraries.push({
                        libraryID: userLibId,
                        scopeId: "users/0",
                        apiPath: "users/0",
                        name: (userLib && userLib.name) || "My Library",
                        type: "user",
                        editable: userLib ? userLib.editable !== false : true,
                        filesEditable: userLib ? userLib.filesEditable !== false : true,
                      });
                    }
                    if (Zotero.Groups && typeof Zotero.Groups.getAll === "function") {
                      for (const grp of Zotero.Groups.getAll() || []) {
                        if (!grp) continue;
                        const gId = grp.id || grp.groupID;
                        if (!gId) continue;
                        const libId =
                          grp.libraryID ||
                          (typeof Zotero.Groups.getLibraryIDFromGroupID === "function" ? Zotero.Groups.getLibraryIDFromGroupID(gId) : null);
                        const libObj =
                          libId && Zotero.Libraries && typeof Zotero.Libraries.get === "function" ? Zotero.Libraries.get(libId) : grp;
                        libraries.push({
                          libraryID: libId || null,
                          groupID: gId,
                          scopeId: `groups/${gId}`,
                          apiPath: `groups/${gId}`,
                          name: (libObj && libObj.name) || grp.name || `Group ${gId}`,
                          type: "group",
                          editable: libObj ? libObj.editable !== false : true,
                          filesEditable: libObj ? libObj.filesEditable !== false : true,
                        });
                      }
                    }
                  } catch (_) {}

                  const shield = await loadZoteroIrbScrubberFailClosed();
                  const payload = {
                    plugin_active: true,
                    zotero_running: true,
                    write_bridge: true,
                    write_endpoint: "/aporia-atelier/sync-write",
                    suite_version: addonVersion,
                    plugins,
                    libraries,
                    palette: slots,
                    objectives: shield.active ? shield.scrubValue(profiles) : profiles,
                    coded_segments: shield.active ? shield.scrubValue(codedSegments) : codedSegments,
                    study_chronicle: shield.active ? shield.scrubValue(chronicleInfo) : chronicleInfo,
                  };
                  return [
                    200,
                    "application/json",
                    JSON.stringify(payload),
                  ];
                } catch (err) {
                  return [
                    500,
                    "application/json",
                    JSON.stringify({ ok: false, error: String((err && err.message) || err) }),
                  ];
                }
              },
            };
            Zotero.Server.Endpoints["/aporia-atelier/suite"] = SuiteIntelEndpoint;

            // Localhost 2-Way Sync Write Bridge for Zotero Desk (zero Web API key needed!)
            const SyncWriteEndpoint = function () {};
            SyncWriteEndpoint.prototype = {
              supportedMethods: ["GET", "POST"],
              supportedDataTypes: ["application/json"],
              init: async function (request) {
                const MAX_BODY_BYTES = 2 * 1024 * 1024;
                const validateReq =
                  typeof validateLocalRequest === "function"
                    ? validateLocalRequest
                    : (req, opts = {}) => {
                        const r = req && typeof req === "object" ? req : {};
                        const m = String(r.method || "GET").toUpperCase();
                        const hasHdrs = Boolean(r.headers && typeof r.headers === "object");
                        const h = {};
                        if (hasHdrs) {
                          for (const k of Object.keys(r.headers)) {
                            h[String(k).toLowerCase()] = String(r.headers[k] == null ? "" : r.headers[k]).trim();
                          }
                        }
                        if (h.host && !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(h.host)) {
                          return [403, "application/json", JSON.stringify({ ok: false, error: "Forbidden Host header (loopback required)" })];
                        }
                        if (
                          h.origin &&
                          h.origin.toLowerCase() !== "app://obsidian.md" &&
                          h.origin.toLowerCase() !== "capacitor://localhost" &&
                          !/^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(h.origin)
                        ) {
                          return [403, "application/json", JSON.stringify({ ok: false, error: "Forbidden Origin header" })];
                        }
                        if (opts.requireAllowHeader !== false) {
                          const hasAllow = (h["zotero-allowed-request"] || "") === "1";
                          if (m === "POST" ? !hasAllow : (hasHdrs && !hasAllow)) {
                            return [403, "application/json", JSON.stringify({ ok: false, error: "Missing Zotero-Allowed-Request header" })];
                          }
                        }
                        const cap = opts.maxBodyBytes || MAX_BODY_BYTES;
                        if (cap > 0 && m === "POST") {
                          const cl = Number(h["content-length"]);
                          if (Number.isFinite(cl) && cl > cap) {
                            return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
                          }
                          if (typeof r.data === "string" && r.data.length > cap) {
                            return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
                          }
                          if (r.data && typeof r.data === "object") {
                            try {
                              if (JSON.stringify(r.data).length > cap) {
                                return [413, "application/json", JSON.stringify({ ok: false, error: "Payload exceeds 2 MiB limit" })];
                              }
                            } catch (_) {}
                          }
                        }
                        return null;
                      };

                const guardErr = validateReq(request, { requireAllowHeader: true, maxBodyBytes: MAX_BODY_BYTES });
                if (guardErr) return guardErr;

                const SYNC_WRITE_CAPABILITIES = [
                  "create-annotation",
                  "update-annotation",
                  "delete-annotation",
                  "upsert-note",
                  "delete-note",
                  "trash-note",
                  "upsert-obsidian-link",
                  "patch-item",
                  "trash-item",
                  "restore-item",
                  "create-collection",
                  "rename-collection",
                  "delete-collection",
                  "create-item",
                  "add-by-identifier",
                  "import-bibtex-ris",
                  "attach-uri",
                  "attach-file",
                  "rename-attachment-file",
                  "get-tag-colors",
                  "set-tag-color",
                  "rename-tag",
                  "delete-tag",
                ];
                const method = String((request && request.method) || "GET").toUpperCase();
                if (method === "GET") {
                  return [
                    200,
                    "application/json",
                    JSON.stringify({
                      ok: true,
                      write_bridge: true,
                      zotero_running: true,
                      version: addonVersion,
                      protocolVersion: 2,
                      capabilities: SYNC_WRITE_CAPABILITIES,
                    }),
                  ];
                }
                let body = request && request.data;
                if (typeof body === "string") {
                  try { body = JSON.parse(body); } catch (_e) { body = null; }
                }
                if (!body || typeof body !== "object") {
                  return [400, "application/json", JSON.stringify({ ok: false, error: "Invalid JSON payload" })];
                }
                const action = String(body.action || "").trim().toLowerCase();
                if (action === "ping") {
                  return [
                    200,
                    "application/json",
                    JSON.stringify({
                      ok: true,
                      write_bridge: true,
                      zotero_running: true,
                      version: addonVersion,
                      protocolVersion: 2,
                      capabilities: SYNC_WRITE_CAPABILITIES,
                    }),
                  ];
                }
                if (action === "sync-chronicle") {
                  try {
                    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function") {
                      const pgCore = typeof AporiaPipelineGuideCore !== "undefined" ? AporiaPipelineGuideCore : null;
                      const zRt = AporiaPipelineGuideZotero.getZoteroChronicleRuntime(Zotero, pgCore);
                      const res = await zRt.handleIncomingCrossAppSync(body.chronicle, body.crossAppSyncEnabled !== false);
                      return [200, "application/json", JSON.stringify(res)];
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, merged: false, crossAppSyncEnabled: false })];
                  } catch (e) {
                    return [500, "application/json", JSON.stringify({ ok: false, error: String((e && e.message) || e) })];
                  }
                }
                if (!SYNC_WRITE_CAPABILITIES.includes(action)) {
                  return [400, "application/json", JSON.stringify({ ok: false, error: "Unsupported action: " + action })];
                }

                const errResp = (status, code, error, retryable = false) => [
                  status,
                  "application/json",
                  JSON.stringify({ ok: false, code, retryable: Boolean(retryable), error: String(error || "Unknown error") }),
                ];
                const normalizeZoteroColor = (raw, fallback) => {
                  const fb = String(fallback || "#ffd400").toLowerCase();
                  const h = TriageCore.validHex(raw || fb, fb);
                  return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : "#ffd400";
                };
                const normalizeZoteroSortIndex = (raw, attObj) => {
                  const s = String(raw || "").trim();
                  const ct = String((attObj && attObj.attachmentContentType) || "").toLowerCase();
                  const isEpub = ct.includes("epub") || (attObj && typeof attObj.isEPUBAttachment === "function" && attObj.isEPUBAttachment());
                  const isHtml = ct.includes("html") || (attObj && typeof attObj.isSnapshotAttachment === "function" && attObj.isSnapshotAttachment());
                  if (isEpub) {
                    if (/^\d{5}\|\d{6}$/.test(s)) return s;
                    const ep = s.split("|");
                    if (ep.length >= 2 && /^\d+$/.test(ep[0]) && /^\d+$/.test(ep[1])) {
                      return `${String(Math.min(99999, Number(ep[0]))).padStart(5, "0")}|${String(Math.min(999999, Number(ep[1]))).padStart(6, "0")}`;
                    }
                    return "00000|000000";
                  }
                  if (isHtml) {
                    if (/^\d{5}$/.test(s)) return s;
                    const hp = s.split("|");
                    if (hp.length >= 1 && /^\d+$/.test(hp[0])) {
                      return String(Math.min(99999, Number(hp[0]))).padStart(5, "0");
                    }
                    return "00000";
                  }
                  if (/^\d{5}\|\d{6}\|\d{5}$/.test(s)) return s;
                  const parts = s.split("|");
                  if (parts.length === 3 && parts.every((p) => /^\d+$/.test(p))) {
                    return `${String(Math.min(99999, Number(parts[0]))).padStart(5, "0")}|${String(Math.min(999999, Number(parts[1]))).padStart(6, "0")}|${String(Math.min(99999, Number(parts[2]))).padStart(5, "0")}`;
                  }
                  return "00000|000000|00000";
                };

                // Resolve target libraryID (Personal or Group) & check editability (B2-W2-FA-64)
                const rawScope = String(body.libraryScope || "users/0").trim();
                let libID = Zotero.Libraries.userLibraryID;
                let groupIdNum = 0;
                const grpM = /^groups\/(\d+)$/i.exec(rawScope);
                if (grpM) {
                  groupIdNum = Number(grpM[1]);
                  if (!Zotero.Groups || typeof Zotero.Groups.getLibraryIDFromGroupID !== "function") {
                    return errResp(404, "GROUP_NOT_FOUND", "Group libraries unavailable: " + rawScope, false);
                  }
                  const gLibId = Zotero.Groups.getLibraryIDFromGroupID(groupIdNum);
                  if (!gLibId) {
                    return errResp(404, "GROUP_NOT_FOUND", "Group library not found: " + rawScope, false);
                  }
                  libID = gLibId;
                } else if (!/^users\/0$/i.test(rawScope)) {
                  return errResp(400, "INVALID_SCOPE", "Invalid libraryScope (expected users/0 or groups/<id>): " + rawScope, false);
                }
                const libObj = Zotero.Libraries && typeof Zotero.Libraries.get === "function" ? Zotero.Libraries.get(libID) : null;
                if (action !== "get-tag-colors" && libObj && (libObj.editable === false || libObj.libraryType === "feed")) {
                  return errResp(403, "READ_ONLY_LIBRARY", "Target Zotero library is read-only or a feed", false);
                }
                if ((action === "create-annotation" || action === "attach-file" || action === "rename-attachment-file") && libObj && libObj.filesEditable === false) {
                  return errResp(403, "READ_ONLY_FILES", "Target Zotero library does not allow file modifications", false);
                }

                const sanitizeHtml =
                  typeof sanitizeNoteHtmlAllowlist === "function"
                    ? (raw) => sanitizeNoteHtmlAllowlist(raw)
                    : (raw) => {
                        const ALLOWED = new Set([
                          "div", "p", "span", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
                          "ul", "ol", "li", "blockquote", "pre", "code", "strong", "b", "em", "i",
                          "u", "s", "del", "ins", "sub", "sup", "mark", "a", "table", "thead",
                          "tbody", "tfoot", "tr", "th", "td", "caption", "dl", "dt", "dd", "cite",
                          "small", "q", "abbr", "figure", "figcaption", "img",
                        ]);
                        const VOID_T = new Set(["br", "hr", "img"]);
                        const DROP_T = new Set([
                          "script", "style", "iframe", "object", "embed", "applet", "svg", "math",
                          "form", "input", "button", "textarea", "select", "option", "base", "link",
                          "meta", "noscript", "template", "title", "head", "frameset", "frame",
                        ]);
                        const VOID_DROP = new Set(["base", "link", "meta", "input", "embed", "frame"]);
                        const decOnce = (s) =>
                          String(s || "")
                            .replace(/&#x([0-9a-f]+);?/gi, (_, h) => { const c = parseInt(h, 16); return Number.isFinite(c) && c <= 0x10ffff ? String.fromCodePoint(c) : ""; })
                            .replace(/&#([0-9]+);?/g, (_, d) => { const c = parseInt(d, 10); return Number.isFinite(c) && c <= 0x10ffff ? String.fromCodePoint(c) : ""; })
                            .replace(/&(amp|lt|gt|quot|apos|colon|tab|newline);/gi, (m, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", colon: ":", tab: "\t", newline: "\n" }[k.toLowerCase()] || m));
                        const dec = (s) => decOnce(decOnce(s));
                        const escA = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
                        const input = String(raw || "").replace(/<!--[\s\S]*?-->/g, "");
                        let out = "";
                        let skip = 0;
                        let pos = 0;
                        const tagRe = /<[^>]*>/g;
                        let m;
                        while ((m = tagRe.exec(input)) !== null) {
                          if (skip === 0 && m.index > pos) out += input.slice(pos, m.index).replace(/</g, "&lt;");
                          pos = m.index + m[0].length;
                          const tok = m[0];
                          const om = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(tok);
                          if (!om) continue;
                          const isClose = om[1] === "/";
                          const tag = om[2].toLowerCase();
                          if (isClose) {
                            if (DROP_T.has(tag) && !VOID_DROP.has(tag)) skip = Math.max(0, skip - 1);
                            else if (skip === 0 && ALLOWED.has(tag) && !VOID_T.has(tag)) out += `</${tag}>`;
                            continue;
                          }
                          const selfClose = /\/\s*>$/.test(tok);
                          if (DROP_T.has(tag)) { if (!selfClose && !VOID_DROP.has(tag)) skip++; continue; }
                          if (skip > 0 || !ALLOWED.has(tag)) continue;
                          const bodyStr = tok.slice(om[0].length, tok.length - (selfClose ? 2 : 1));
                          const aRe = /(?:^|[\s/]+)([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`/]+)))?/g;
                          const attrs = [];
                          let hasImgSrc = false;
                          let am;
                          while ((am = aRe.exec(bodyStr)) !== null) {
                            const k = am[1].toLowerCase();
                            const v = am[2] !== undefined ? am[2] : am[3] !== undefined ? am[3] : am[4] !== undefined ? am[4] : "";
                            if (k.startsWith("on") || k === "srcdoc" || k === "formaction" || k === "xlink:href") continue;
                            const dv = dec(v).replace(/[\u0000-\u001F\u007F]+/g, "").trim();
                            if (k === "class" || k === "title" || k === "dir" || k === "lang" || k === "alt" || /^data-(?:tnt|tpt|obsidian|taxonomy|citation|annotation|citekey|slot|page|source)[a-z0-9_-]*$/i.test(k)) {
                              attrs.push(` ${k}="${escA(dv)}"`);
                            } else if (k === "style" && dv && !/expression\s*\(|url\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|-moz-binding|\\|\/\*|<|>/i.test(dv)) {
                              attrs.push(` style="${escA(dv)}"`);
                            } else if (tag === "a" && k === "href" && /^(?:https?:\/\/|zotero:\/\/|obsidian:\/\/|mailto:|#)/i.test(dv) && !/^(?:javascript|vbscript|data):/i.test(dv.replace(/\s+/g, ""))) {
                              attrs.push(` href="${escA(dv)}"`);
                            } else if ((tag === "td" || tag === "th") && (k === "colspan" || k === "rowspan") && /^\d{1,3}$/.test(dv)) {
                              attrs.push(` ${k}="${dv}"`);
                            } else if (tag === "img" && k === "src" && (/^https?:\/\/\S+$/i.test(dv) || /^data:image\/(?:png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(dv))) {
                              hasImgSrc = true;
                              attrs.push(` src="${escA(dv)}"`);
                            }
                          }
                          if (tag === "img" && !hasImgSrc) continue;
                          out += VOID_T.has(tag) ? `<${tag}${attrs.join("")} />` : `<${tag}${attrs.join("")}>`;
                        }
                        if (skip === 0 && pos < input.length) out += input.slice(pos).replace(/</g, "&lt;");
                        return out;
                      };

                const isAnnItem = (it) =>
                  Boolean(it && (typeof it.isAnnotation === "function" ? it.isAnnotation() : it.itemType === "annotation"));
                const isNoteItem = (it) =>
                  Boolean(it && (typeof it.isNote === "function" ? it.isNote() : it.itemType === "note"));
                const isAttItem = (it) =>
                  Boolean(it && (typeof it.isAttachment === "function" ? it.isAttachment() : it.itemType === "attachment"));
                const isValidParentItem = (it) =>
                  Boolean(
                    it &&
                      (typeof it.isRegularItem === "function"
                        ? it.isRegularItem()
                        : it.itemType && it.itemType !== "annotation" && it.itemType !== "note" && it.itemType !== "attachment")
                  );

                const loadItemsByIds = async (ids) => {
                  const arr = Array.isArray(ids) ? ids.filter((x) => x != null) : [];
                  if (!arr.length) return [];
                  if (Zotero.Items && typeof Zotero.Items.getAsync === "function") {
                    const res = await Zotero.Items.getAsync(arr);
                    return Array.isArray(res) ? res : res ? [res] : [];
                  }
                  if (Zotero.Items && typeof Zotero.Items.get === "function") {
                    return arr.map((id) => Zotero.Items.get(id)).filter(Boolean);
                  }
                  return [];
                };

                const getByKey = async (k) => {
                  const ku = String(k || "").trim().toUpperCase();
                  if (!/^[A-Z0-9]{4,16}$/.test(ku)) return null;
                  if (Zotero.Items && typeof Zotero.Items.getByLibraryAndKeyAsync === "function") {
                    return await Zotero.Items.getByLibraryAndKeyAsync(libID, ku);
                  }
                  const id = Zotero.Items && typeof Zotero.Items.getIDFromLibraryAndKey === "function"
                    ? Zotero.Items.getIDFromLibraryAndKey(libID, ku)
                    : null;
                  if (!id) return null;
                  if (Zotero.Items && typeof Zotero.Items.getAsync === "function") {
                    return await Zotero.Items.getAsync(id);
                  }
                  return Zotero.Items && typeof Zotero.Items.get === "function" ? Zotero.Items.get(id) : null;
                };

                const resolveColByKey = async (ck) => {
                  const ku = String(ck || "").trim().toUpperCase();
                  if (!/^[A-Z0-9]{4,16}$/.test(ku) || !Zotero.Collections) return null;
                  if (typeof Zotero.Collections.getByLibraryAndKeyAsync === "function") {
                    return await Zotero.Collections.getByLibraryAndKeyAsync(libID, ku);
                  }
                  if (typeof Zotero.Collections.getByLibraryAndKey === "function") {
                    return Zotero.Collections.getByLibraryAndKey(libID, ku);
                  }
                  return null;
                };

                const resolveColIds = async (keys) => {
                  const arr = Array.isArray(keys) ? keys : [];
                  const ids = [];
                  for (const ck of arr) {
                    const col = await resolveColByKey(ck);
                    if (col && col.id) ids.push(col.id);
                  }
                  return ids;
                };

                const WHITELISTED_BIB_FIELDS = new Set([
                  "title", "shortTitle", "date", "originalDate", "citationKey", "DOI", "url", "abstractNote",
                  "publicationTitle", "bookTitle", "proceedingsTitle", "journalAbbreviation",
                  "volume", "issue", "pages", "publisher", "place", "ISBN", "ISSN",
                  "edition", "series", "seriesNumber", "language", "rights", "extra",
                  "archive", "archiveLocation", "callNumber", "libraryCatalog", "accessDate",
                  "numPages", "section", "thesisType", "university", "reportNumber",
                  "reportType", "institution", "conferenceName", "blogTitle", "websiteTitle",
                  "forumTitle", "encyclopediaTitle", "dictionaryTitle",
                ]);
                const FIELD_ALIASES = {
                  abstract: "abstractNote",
                  doi: "DOI",
                  isbn: "ISBN",
                  issn: "ISSN",
                  origDate: "originalDate",
                };

                const applyFieldsAndCreators = (targetItem, rawFields, rawCreators) => {
                  if (rawFields && typeof rawFields === "object") {
                    for (const [rawK, rawV] of Object.entries(rawFields)) {
                      if (rawV === undefined) continue;
                      if (["collections", "tags", "tagsAdd", "tagsRemove", "relations", "relationsAddKeys", "relationsRemoveKeys", "creators", "deleted", "itemType", "key", "version", "parentItem"].includes(rawK)) {
                        continue;
                      }
                      const canon = FIELD_ALIASES[rawK] || rawK;
                      if (!WHITELISTED_BIB_FIELDS.has(canon)) continue;
                      const strVal = rawV === null ? "" : String(rawV);
                      let applied = false;
                      if (Zotero.ItemFields && targetItem.itemTypeID != null) {
                        try {
                          const fid = typeof Zotero.ItemFields.getID === "function" ? Zotero.ItemFields.getID(canon) : null;
                          if (fid && typeof Zotero.ItemFields.isValidForType === "function" && Zotero.ItemFields.isValidForType(fid, targetItem.itemTypeID)) {
                            targetItem.setField(canon, strVal);
                            applied = true;
                          } else if (typeof Zotero.ItemFields.getFieldIDFromTypeAndBase === "function") {
                            const mappedId = Zotero.ItemFields.getFieldIDFromTypeAndBase(targetItem.itemTypeID, canon);
                            if (mappedId) {
                              const mappedName = typeof Zotero.ItemFields.getName === "function" ? (Zotero.ItemFields.getName(mappedId) || mappedId) : mappedId;
                              targetItem.setField(mappedName, strVal);
                              applied = true;
                            }
                          }
                        } catch (_) {}
                      } else if (typeof targetItem.setField === "function") {
                        try {
                          targetItem.setField(canon, strVal);
                          applied = true;
                        } catch (_) {}
                      }
                      if (!applied && canon === "originalDate" && typeof targetItem.getField === "function" && typeof targetItem.setField === "function") {
                        try {
                          const curExtra = String(rawFields.extra !== undefined ? rawFields.extra : (targetItem.getField("extra") || ""));
                          const lines = curExtra.split(/\r?\n/).filter((ln) => !/^\s*(?:Original Date|orig-date)\s*:/i.test(ln));
                          if (strVal.trim()) lines.push("Original Date: " + strVal.trim());
                          targetItem.setField("extra", lines.join("\n").trim());
                        } catch (_) {}
                      }
                    }
                  }
                  if (Array.isArray(rawCreators) && typeof targetItem.setCreators === "function") {
                    let defaultCreatorType = "author";
                    try {
                      if (Zotero.CreatorTypes && typeof Zotero.CreatorTypes.getPrimaryIDForType === "function" && targetItem.itemTypeID != null) {
                        const pid = Zotero.CreatorTypes.getPrimaryIDForType(targetItem.itemTypeID);
                        const pName = pid && typeof Zotero.CreatorTypes.getName === "function" ? Zotero.CreatorTypes.getName(pid) : "";
                        if (pName) defaultCreatorType = pName;
                      }
                    } catch (_) {}
                    const cleanCreators = [];
                    for (const c of rawCreators) {
                      if (!c || typeof c !== "object") continue;
                      const cType = String(c.creatorType || defaultCreatorType).trim() || defaultCreatorType;
                      const singleName = String(c.name || "").trim();
                      const firstName = String(c.firstName || "").trim();
                      const lastName = String(c.lastName || "").trim();
                      if (singleName && !lastName && !firstName) {
                        cleanCreators.push({ creatorType: cType, name: singleName, fieldMode: 1 });
                      } else if (lastName || firstName) {
                        cleanCreators.push({ creatorType: cType, firstName, lastName });
                      }
                    }
                    targetItem.setCreators(cleanCreators);
                  }
                };

                const buildSelectRelationUri = (itemKey) => {
                  const ku = String(itemKey || "").trim().toUpperCase();
                  return groupIdNum > 0
                    ? `http://zotero.org/groups/${groupIdNum}/items/${ku}`
                    : `zotero://select/library/items/${ku}`;
                };

                const linkSingleDirection = (srcItem, dstItem) => {
                  if (!srcItem || !dstItem || srcItem.key === dstItem.key) return false;
                  if (typeof srcItem.addRelatedItem === "function") {
                    srcItem.addRelatedItem(dstItem);
                    return true;
                  }
                  if (typeof srcItem.getRelations === "function" && typeof srcItem.setRelations === "function") {
                    const cur = srcItem.getRelations() || {};
                    const raw = cur["dc:relation"];
                    const arr = Array.isArray(raw) ? raw.slice() : raw ? [raw] : [];
                    const uri = buildSelectRelationUri(dstItem.key);
                    if (!arr.some((u) => String(u || "").toUpperCase().endsWith("/" + dstItem.key))) {
                      arr.push(uri);
                      srcItem.setRelations(Object.assign({}, cur, { "dc:relation": arr }));
                    }
                    return true;
                  }
                  return false;
                };

                const unlinkSingleDirection = (srcItem, dstItem) => {
                  if (!srcItem || !dstItem) return false;
                  if (typeof srcItem.removeRelatedItem === "function") {
                    srcItem.removeRelatedItem(dstItem);
                    return true;
                  }
                  if (typeof srcItem.getRelations === "function" && typeof srcItem.setRelations === "function") {
                    const cur = srcItem.getRelations() || {};
                    const raw = cur["dc:relation"];
                    const arr = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
                      (u) => !String(u || "").toUpperCase().endsWith("/" + String(dstItem.key || "").toUpperCase())
                    );
                    srcItem.setRelations(Object.assign({}, cur, { "dc:relation": arr }));
                    return true;
                  }
                  return false;
                };

                const applyItemRelationsByKeys = async (targetItem, addKeys, removeKeys, bidirectional = true) => {
                  const touchedPeers = new Map();
                  if (Array.isArray(addKeys)) {
                    for (const rk of addKeys) {
                      const peer = await getByKey(rk);
                      if (!peer || peer.deleted || peer.key === targetItem.key) continue;
                      linkSingleDirection(targetItem, peer);
                      if (bidirectional) {
                        if (linkSingleDirection(peer, targetItem)) touchedPeers.set(peer.key, peer);
                      }
                    }
                  }
                  if (Array.isArray(removeKeys)) {
                    for (const rk of removeKeys) {
                      const peer = await getByKey(rk);
                      if (!peer || peer.key === targetItem.key) continue;
                      unlinkSingleDirection(targetItem, peer);
                      if (bidirectional) {
                        if (unlinkSingleDirection(peer, targetItem)) touchedPeers.set(peer.key, peer);
                      }
                    }
                  }
                  for (const peer of touchedPeers.values()) {
                    await peer.saveTx();
                  }
                };

                const serializeSavedItem = (it) => {
                  if (!it) return null;
                  let dataObj = null;
                  try {
                    if (typeof it.toJSON === "function") dataObj = it.toJSON();
                  } catch (_) {}
                  if (!dataObj || typeof dataObj !== "object") {
                    dataObj = {
                      key: it.key,
                      version: it.version || 0,
                      itemType: it.itemType || "journalArticle",
                      title: typeof it.getField === "function" ? String(it.getField("title") || "") : "",
                      deleted: Boolean(it.deleted),
                    };
                  } else {
                    dataObj = Object.assign({ key: it.key, version: it.version || 0 }, dataObj);
                  }
                  return {
                    key: it.key,
                    version: it.version || 0,
                    data: dataObj,
                  };
                };

                const isValidRelationUri = (u) =>
                  /^https?:\/\/(?:www\.)?zotero\.org\/(?:users\/(?:\d+|local\/\d+)|groups\/\d+)\/items\/[A-Z0-9]{8}$/i.test(u) ||
                  /^zotero:\/\/select\/(?:library|groups\/\d+)\/items\/[A-Z0-9]{8}$/i.test(u);

                try {
                  if (action === "create-annotation") {
                    const att = await getByKey(body.attachmentKey);
                    if (!att || att.deleted) {
                      return errResp(404, "ATTACHMENT_NOT_FOUND", "Attachment not found", false);
                    }
                    if (!isAttItem(att) || (typeof att.isFileAttachment === "function" && !att.isFileAttachment())) {
                      return errResp(400, "INVALID_PARENT_TYPE", "Target parent must be a file attachment", false);
                    }
                    const ann = new Zotero.Item("annotation");
                    ann.libraryID = libID;
                    ann.parentID = att.id;
                    const rawType = String(body.annotationType || "highlight").toLowerCase();
                    ann.annotationType = ["highlight", "underline", "note", "image"].includes(rawType) ? rawType : "highlight";
                    if (ann.annotationType === "highlight" || ann.annotationType === "underline") {
                      ann.annotationText = String(body.annotationText || "");
                    }
                    ann.annotationComment = String(body.annotationComment || "");
                    ann.annotationColor = normalizeZoteroColor(body.annotationColor, "#ffd400");
                    ann.annotationPageLabel = String(body.annotationPageLabel || "1");
                    ann.annotationSortIndex = normalizeZoteroSortIndex(body.annotationSortIndex, att);
                    let posJson = "";
                    if (typeof body.annotationPosition === "string") {
                      try {
                        const parsedPos = JSON.parse(body.annotationPosition);
                        if (!parsedPos || typeof parsedPos !== "object" || Array.isArray(parsedPos)) {
                          return errResp(400, "INVALID_DATA", "Invalid annotationPosition JSON object", false);
                        }
                        posJson = JSON.stringify(parsedPos);
                      } catch (_) {
                        return errResp(400, "INVALID_DATA", "Invalid annotationPosition JSON syntax", false);
                      }
                    } else if (body.annotationPosition && typeof body.annotationPosition === "object" && !Array.isArray(body.annotationPosition)) {
                      posJson = JSON.stringify(body.annotationPosition);
                    } else {
                      posJson = JSON.stringify({ pageIndex: 0, rects: [] });
                    }
                    ann.annotationPosition = posJson;
                    if (Array.isArray(body.tags)) {
                      for (const t of body.tags) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) ann.addTag(tn);
                      }
                    }
                    await ann.saveTx();
                    return [200, "application/json", JSON.stringify({
                      ok: true,
                      key: ann.key,
                      version: ann.version || 0,
                      item: {
                        key: ann.key,
                        version: ann.version || 0,
                        data: {
                          key: ann.key,
                          version: ann.version || 0,
                          itemType: "annotation",
                          parentItem: att.key,
                          annotationType: ann.annotationType,
                          annotationText: ann.annotationText || "",
                          annotationComment: ann.annotationComment,
                          annotationColor: ann.annotationColor,
                          annotationPageLabel: ann.annotationPageLabel,
                          annotationSortIndex: ann.annotationSortIndex,
                          annotationPosition: ann.annotationPosition,
                          tags: ann.getTags ? ann.getTags() : [],
                          dateModified: ann.dateModified || new Date().toISOString(),
                        },
                      },
                    })];
                  }

                  if (action === "update-annotation") {
                    const ann = await getByKey(body.itemKey);
                    if (!ann || ann.deleted) {
                      return errResp(404, "ANNOTATION_NOT_FOUND", "Annotation not found", false);
                    }
                    if (!isAnnItem(ann)) {
                      return errResp(400, "INVALID_ITEM_TYPE", "Target item is not an annotation", false);
                    }
                    const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
                    if (patch.annotationType && ["highlight", "underline", "note", "image"].includes(String(patch.annotationType).toLowerCase())) {
                      ann.annotationType = String(patch.annotationType).toLowerCase();
                      if (ann.annotationType === "note" || ann.annotationType === "image") {
                        ann.annotationText = "";
                      }
                    }
                    if (patch.annotationColor) ann.annotationColor = normalizeZoteroColor(patch.annotationColor, ann.annotationColor || "#ffd400");
                    if (patch.annotationComment !== undefined) ann.annotationComment = String(patch.annotationComment || "");
                    if (patch.annotationPageLabel !== undefined) ann.annotationPageLabel = String(patch.annotationPageLabel || "1");
                    if (Array.isArray(patch.tags)) {
                      ann.setTags(patch.tags.map((t) => ({ tag: String((t && t.tag) || t || "").trim() })).filter((t) => t.tag));
                    }
                    await ann.saveTx();
                    return [200, "application/json", JSON.stringify({ ok: true, key: ann.key, version: ann.version || 0 })];
                  }

                  if (action === "delete-annotation") {
                    const ann = await getByKey(body.itemKey);
                    if (!ann) {
                      return [200, "application/json", JSON.stringify({ ok: true, alreadyGone: true })];
                    }
                    if (!isAnnItem(ann)) {
                      return errResp(400, "INVALID_ITEM_TYPE", "Refusing to delete non-annotation item", false);
                    }
                    ann.deleted = true;
                    await ann.saveTx();
                    return [200, "application/json", JSON.stringify({ ok: true, key: ann.key, deleted: true })];
                  }

                  if (action === "upsert-note") {
                    const cleanHtml = sanitizeHtml(body.html || body.note || "");
                    const incomingTags = Array.isArray(body.tags)
                      ? body.tags.map((t) => String((t && t.tag) || t || "").trim()).filter(Boolean)
                      : [];
                    if (body.itemKey) {
                      const existing = await getByKey(body.itemKey);
                      if (!existing || existing.deleted) {
                        return errResp(404, "NOTE_NOT_FOUND", "Note not found", false);
                      }
                      if (!isNoteItem(existing)) {
                        return errResp(400, "INVALID_ITEM_TYPE", "Target item is not a note", false);
                      }
                      existing.setNote(cleanHtml);
                      if (Array.isArray(body.tags)) {
                        existing.setTags(incomingTags.map((t) => ({ tag: t })));
                      }
                      if (Array.isArray(body.collections) && !existing.parentID && typeof existing.setCollections === "function") {
                        const cIds = await resolveColIds(body.collections);
                        if (body.collections.length === 0 || cIds.length > 0) existing.setCollections(cIds);
                      }
                      if (Array.isArray(body.relationsAddKeys) || Array.isArray(body.relationsRemoveKeys)) {
                        await applyItemRelationsByKeys(existing, body.relationsAddKeys, body.relationsRemoveKeys, body.bidirectional !== false);
                      }
                      await existing.saveTx();
                      return [200, "application/json", JSON.stringify({ ok: true, key: existing.key, version: existing.version || 0, updated: true, item: serializeSavedItem(existing) })];
                    }
                    if (!body.parentKey && body.standalone === true) {
                      const standaloneNote = new Zotero.Item("note");
                      standaloneNote.libraryID = libID;
                      standaloneNote.setNote(cleanHtml);
                      const marker = String(body.obsidianPath || "").trim();
                      const tagSet = new Set(incomingTags);
                      if (marker) tagSet.add("obsidian-literature-note");
                      for (const t of tagSet) standaloneNote.addTag(t);
                      const standaloneCols = Array.isArray(body.collections) ? body.collections : (body.collectionKey ? [body.collectionKey] : []);
                      if (standaloneCols.length > 0 && typeof standaloneNote.setCollections === "function") {
                        const cIds = await resolveColIds(standaloneCols);
                        if (cIds.length > 0) standaloneNote.setCollections(cIds);
                      }
                      await standaloneNote.saveTx();
                      if (Array.isArray(body.relationsAddKeys) && body.relationsAddKeys.length > 0) {
                        await applyItemRelationsByKeys(standaloneNote, body.relationsAddKeys, [], body.bidirectional !== false);
                        await standaloneNote.saveTx();
                      }
                      return [200, "application/json", JSON.stringify({ ok: true, key: standaloneNote.key, version: standaloneNote.version || 0, standalone: true, updated: false, item: serializeSavedItem(standaloneNote) })];
                    }
                    const parent = await getByKey(body.parentKey);
                    if (!parent || parent.deleted) {
                      return errResp(404, "PARENT_NOT_FOUND", "Parent item not found", false);
                    }
                    if (!isValidParentItem(parent)) {
                      return errResp(400, "INVALID_PARENT_TYPE", "Target parent must be a regular item", false);
                    }
                    const marker = String(body.obsidianPath || "").trim();
                    let targetNote = null;
                    if (marker && typeof parent.getNotes === "function") {
                      const noteIds = parent.getNotes() || [];
                      const childNotes = await loadItemsByIds(noteIds);
                      for (const cand of childNotes) {
                        if (!cand || cand.deleted || !isNoteItem(cand)) continue;
                        const nh = String(cand.getNote ? cand.getNote() : "");
                        if (nh.includes('data-obsidian-path="' + marker.replace(/"/g, "&quot;") + '"') || nh.includes("data-obsidian-path='" + marker + "'")) {
                          targetNote = cand;
                          break;
                        }
                      }
                    }
                    const updated = Boolean(targetNote);
                    if (!targetNote) {
                      targetNote = new Zotero.Item("note");
                      targetNote.libraryID = libID;
                      targetNote.parentID = parent.id;
                    }
                    targetNote.setNote(cleanHtml);
                    const tagSet = new Set(incomingTags);
                    if (marker) tagSet.add("obsidian-literature-note");
                    for (const t of tagSet) targetNote.addTag(t);
                    await targetNote.saveTx();
                    if (Array.isArray(body.relationsAddKeys) || Array.isArray(body.relationsRemoveKeys)) {
                      await applyItemRelationsByKeys(targetNote, body.relationsAddKeys, body.relationsRemoveKeys, body.bidirectional !== false);
                      await targetNote.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: targetNote.key, version: targetNote.version || 0, updated, item: serializeSavedItem(targetNote) })];
                  }

                  if (action === "delete-note" || action === "trash-note") {
                    const note = await getByKey(body.itemKey);
                    if (!note || note.deleted) {
                      return [200, "application/json", JSON.stringify({ ok: true, alreadyGone: true })];
                    }
                    if (!isNoteItem(note)) {
                      return errResp(400, "INVALID_ITEM_TYPE", "Refusing to delete non-note item", false);
                    }
                    const noteHtml = String(typeof note.getNote === "function" ? note.getNote() : "");
                    const tags = (typeof note.getTags === "function" ? note.getTags() : []).map((t) => String((t && t.tag) || t || "").toLowerCase());
                    const isAiSummaryNote =
                      tags.includes("#triage-ai-summary") ||
                      tags.includes("#ai-first-pass") ||
                      tags.includes("#triage-report") ||
                      noteHtml.includes('data-tpt-ai-summary="1"') ||
                      (noteHtml.includes("📊 AI Taxonomy Summary") && noteHtml.includes("data-tpt-"));
                    if (!isAiSummaryNote && body.confirmManualDelete !== true) {
                      return errResp(403, "NON_AI_NOTE", "Refusing to delete manual non-AI note via write bridge without confirmManualDelete", false);
                    }
                    note.deleted = true;
                    await note.saveTx();
                    return [200, "application/json", JSON.stringify({ ok: true, key: note.key, deleted: true, version: note.version || 0 })];
                  }

                  if (action === "upsert-obsidian-link") {
                    const parent = await getByKey(body.parentKey);
                    if (!parent || parent.deleted) {
                      return errResp(404, "PARENT_NOT_FOUND", "Parent item not found", false);
                    }
                    if (!isValidParentItem(parent)) {
                      return errResp(400, "INVALID_PARENT_TYPE", "Target parent must be a regular item", false);
                    }
                    const targetUrl = String(body.url || "").trim();
                    const title = String(body.title || "Obsidian Note").trim().slice(0, 240);
                    if (!/^obsidian:\/\/open\?[^\u0000-\u001f\s]+$/i.test(targetUrl)) {
                      return errResp(400, "INVALID_URL", "Only obsidian:// URLs are allowed (must match obsidian://open?...)", false);
                    }
                    let existingAtt = null;
                    if (typeof parent.getAttachments === "function") {
                      const attIds = parent.getAttachments() || [];
                      const childAtts = await loadItemsByIds(attIds);
                      for (const a of childAtts) {
                        if (!a || a.deleted || !isAttItem(a)) continue;
                        const aUrl = String(a.getField ? a.getField("url") || "" : "").trim();
                        const aTitle = String(a.getField ? a.getField("title") || "" : "").trim();
                        if (aUrl === targetUrl || (body.dedupePrefix && aTitle.startsWith(String(body.dedupePrefix)) && aUrl.startsWith("obsidian://"))) {
                          existingAtt = a;
                          break;
                        }
                      }
                    }
                    if (existingAtt) {
                      existingAtt.setField("title", title);
                      existingAtt.setField("url", targetUrl);
                      if (Array.isArray(body.tags)) {
                        for (const t of body.tags) {
                          const tn = String((t && t.tag) || t || "").trim();
                          if (tn) existingAtt.addTag(tn);
                        }
                      }
                      await existingAtt.saveTx();
                      return [200, "application/json", JSON.stringify({ ok: true, key: existingAtt.key, version: existingAtt.version || 0, updated: true })];
                    }
                    let createdAtt = null;
                    if (Zotero.Attachments && typeof Zotero.Attachments.linkFromURL === "function") {
                      createdAtt = await Zotero.Attachments.linkFromURL({
                        url: targetUrl,
                        parentItemID: parent.id,
                        title,
                        saveOptions: { skipDateModifiedUpdate: false },
                      });
                    } else {
                      createdAtt = new Zotero.Item("attachment");
                      createdAtt.libraryID = libID;
                      createdAtt.parentID = parent.id;
                      createdAtt.attachmentLinkMode = Zotero.Attachments ? Zotero.Attachments.LINK_MODE_LINKED_URL : 3;
                      createdAtt.setField("title", title);
                      createdAtt.setField("url", targetUrl);
                      await createdAtt.saveTx();
                    }
                    if (createdAtt && Array.isArray(body.tags) && body.tags.length) {
                      for (const t of body.tags) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) createdAtt.addTag(tn);
                      }
                      await createdAtt.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: createdAtt ? createdAtt.key : "", version: createdAtt ? (createdAtt.version || 0) : 0, updated: false })];
                  }

                  if (action === "patch-item") {
                    const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
                    const item = await getByKey(body.itemKey);
                    if (!item || (item.deleted && patch.deleted !== false)) {
                      return errResp(404, "ITEM_NOT_FOUND", "Item not found", false);
                    }
                    if (typeof patch.deleted === "boolean") {
                      item.deleted = patch.deleted;
                    }
                    if (!isNoteItem(item) && !isAnnItem(item)) {
                      if (patch.itemType && typeof item.setType === "function" && Zotero.ItemTypes && typeof Zotero.ItemTypes.getID === "function") {
                        const nextTypeId = Zotero.ItemTypes.getID(String(patch.itemType).trim());
                        if (nextTypeId && !["annotation", "attachment", "note"].includes(String(patch.itemType).trim().toLowerCase())) {
                          try { item.setType(nextTypeId); } catch (_) {}
                        }
                      }
                      applyFieldsAndCreators(item, patch.fields && typeof patch.fields === "object" ? patch.fields : patch, patch.creators);
                    }
                    if (Array.isArray(patch.collections)) {
                      const nextColIds = await resolveColIds(patch.collections);
                      if (patch.collections.length > 0 && nextColIds.length === 0) {
                        return errResp(
                          400,
                          "INVALID_COLLECTIONS",
                          "None of the requested collection keys could be resolved; aborting to prevent clearing item collections",
                          false
                        );
                      }
                      if (typeof item.setCollections === "function") item.setCollections(nextColIds);
                    }
                    if (Array.isArray(patch.tags)) {
                      item.setTags(patch.tags.map((t) => ({ tag: String((t && t.tag) || t || "").trim() })).filter((t) => t.tag));
                    }
                    if (Array.isArray(patch.tagsAdd)) {
                      for (const t of patch.tagsAdd) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) item.addTag(tn);
                      }
                    }
                    if (Array.isArray(patch.tagsRemove)) {
                      for (const t of patch.tagsRemove) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) item.removeTag(tn);
                      }
                    }
                    if (patch.relations && typeof patch.relations === "object") {
                      const rawRel = patch.relations["dc:relation"];
                      const relList = (Array.isArray(rawRel) ? rawRel : rawRel ? [rawRel] : [])
                        .map((u) => String(u || "").trim())
                        .filter(isValidRelationUri);
                      if (typeof item.setRelations === "function") {
                        item.setRelations({ "dc:relation": relList });
                      }
                    }
                    if (Array.isArray(patch.relationsAddKeys) || Array.isArray(patch.relationsRemoveKeys)) {
                      await applyItemRelationsByKeys(item, patch.relationsAddKeys, patch.relationsRemoveKeys, body.bidirectional !== false);
                    }
                    await item.saveTx();
                    return [200, "application/json", JSON.stringify({ ok: true, key: item.key, version: item.version || 0, item: serializeSavedItem(item) })];
                  }

                  if (action === "trash-item" || action === "restore-item") {
                    const targetDeleted = action === "trash-item";
                    const rawKeys = Array.isArray(body.itemKeys) ? body.itemKeys : body.itemKey ? [body.itemKey] : [];
                    if (!rawKeys.length) {
                      return errResp(400, "MISSING_ITEM_KEY", "Missing itemKey or itemKeys", false);
                    }
                    const updatedKeys = [];
                    for (const rk of rawKeys) {
                      const it = await getByKey(rk);
                      if (!it) continue;
                      it.deleted = targetDeleted;
                      await it.saveTx();
                      updatedKeys.push(it.key);
                    }
                    if (!updatedKeys.length) {
                      return errResp(404, "ITEM_NOT_FOUND", "Target item(s) not found", false);
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: updatedKeys[0], keys: updatedKeys, deleted: targetDeleted })];
                  }

                  if (action === "create-collection") {
                    const colName = String(body.name || "").trim().slice(0, 255);
                    if (!colName) {
                      return errResp(400, "INVALID_NAME", "Collection name must not be empty", false);
                    }
                    if (!Zotero.Collection) {
                      return errResp(500, "COLLECTIONS_UNAVAILABLE", "Zotero.Collection constructor unavailable", false);
                    }
                    let parentCol = null;
                    const reqParentColKey = body.parentCollectionKey || body.parentKey || "";
                    if (reqParentColKey) {
                      parentCol = await resolveColByKey(reqParentColKey);
                      if (!parentCol) {
                        return errResp(404, "PARENT_COLLECTION_NOT_FOUND", "Parent collection not found", false);
                      }
                    }
                    const col = new Zotero.Collection();
                    col.libraryID = libID;
                    col.name = colName;
                    if (parentCol) {
                      if ("parentKey" in col || parentCol.key) col.parentKey = parentCol.key;
                      if (parentCol.id) col.parentID = parentCol.id;
                    }
                    await col.saveTx();
                    return [
                      200,
                      "application/json",
                      JSON.stringify({
                        ok: true,
                        key: col.key,
                        version: col.version || 0,
                        collection: {
                          key: col.key,
                          version: col.version || 0,
                          data: {
                            key: col.key,
                            version: col.version || 0,
                            name: col.name,
                            parentCollection: parentCol ? parentCol.key : false,
                          },
                        },
                      }),
                    ];
                  }

                  if (action === "rename-collection") {
                    const col = await resolveColByKey(body.collectionKey);
                    if (!col) {
                      return errResp(404, "COLLECTION_NOT_FOUND", "Collection not found", false);
                    }
                    const colName = String(body.name || "").trim().slice(0, 255);
                    if (!colName) {
                      return errResp(400, "INVALID_NAME", "Collection name must not be empty", false);
                    }
                    col.name = colName;
                    if (body.parentCollectionKey !== undefined) {
                      if (!body.parentCollectionKey) {
                        col.parentKey = false;
                        col.parentID = null;
                      } else {
                        const parentCol = await resolveColByKey(body.parentCollectionKey);
                        if (!parentCol || parentCol.key === col.key) {
                          return errResp(400, "INVALID_PARENT_COLLECTION", "Invalid parent collection", false);
                        }
                        col.parentKey = parentCol.key;
                        if (parentCol.id) col.parentID = parentCol.id;
                      }
                    }
                    await col.saveTx();
                    return [200, "application/json", JSON.stringify({ ok: true, key: col.key, version: col.version || 0, name: col.name })];
                  }

                  if (action === "delete-collection") {
                    const col = await resolveColByKey(body.collectionKey);
                    if (!col) {
                      return [200, "application/json", JSON.stringify({ ok: true, alreadyGone: true })];
                    }
                    if (body.deleteItems === true && typeof col.getChildItems === "function") {
                      const childIds = col.getChildItems(true) || [];
                      const childItems = await loadItemsByIds(childIds);
                      for (const ci of childItems) {
                        if (ci && !ci.deleted) {
                          ci.deleted = true;
                          await ci.saveTx();
                        }
                      }
                    }
                    const delKey = col.key;
                    if (typeof col.eraseTx === "function") {
                      await col.eraseTx();
                    } else {
                      col.deleted = true;
                      if (typeof col.saveTx === "function") await col.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: delKey, deleted: true, deletedItems: Boolean(body.deleteItems) })];
                  }

                  if (action === "create-item") {
                    const rawType = String(body.itemType || "journalArticle").trim();
                    if (!rawType || ["annotation", "attachment", "note"].includes(rawType.toLowerCase())) {
                      return errResp(400, "INVALID_ITEM_TYPE", "Use create-item for regular bibliographic items only", false);
                    }
                    if (Zotero.ItemTypes && typeof Zotero.ItemTypes.getID === "function" && !Zotero.ItemTypes.getID(rawType)) {
                      return errResp(400, "INVALID_ITEM_TYPE", "Unknown Zotero itemType: " + rawType, false);
                    }
                    const item = new Zotero.Item(rawType);
                    item.libraryID = libID;
                    applyFieldsAndCreators(item, body.fields && typeof body.fields === "object" ? body.fields : body, body.creators);
                    if (Array.isArray(body.collections) && body.collections.length > 0 && typeof item.setCollections === "function") {
                      const cIds = await resolveColIds(body.collections);
                      if (cIds.length > 0) item.setCollections(cIds);
                    }
                    if (Array.isArray(body.tags)) {
                      for (const t of body.tags) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) item.addTag(tn);
                      }
                    }
                    await item.saveTx();
                    if (Array.isArray(body.relationsAddKeys) && body.relationsAddKeys.length > 0) {
                      await applyItemRelationsByKeys(item, body.relationsAddKeys, [], body.bidirectional !== false);
                      await item.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: item.key, version: item.version || 0, item: serializeSavedItem(item) })];
                  }

                  if (action === "add-by-identifier") {
                    const rawIdent = String(body.identifier || "").trim();
                    if (!rawIdent) {
                      return errResp(400, "MISSING_IDENTIFIER", "Missing DOI, ISBN, PMID, or arXiv identifier", false);
                    }
                    const cleanIdent = rawIdent
                      .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
                      .replace(/^doi:\s*/i, "")
                      .replace(/^arxiv:\s*/i, "arXiv:")
                      .trim();
                    const doiMatch = /\b(10\.\d{4,9}\/[^\s"'<>]+)\b/i.exec(cleanIdent);
                    const arxivMatch = /(?:^arXiv:|arxiv\.org\/(?:abs|pdf)\/)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z-]+\/\d{7})/i.exec(cleanIdent);
                    const pmidMatch = /^(?:pmid:\s*)?(\d{6,9})$/i.exec(cleanIdent);
                    const isbnCand = cleanIdent.replace(/[-\s]/g, "");
                    const isbnMatch = /^(?:97[89]\d{10}|\d{9}[\dXx])$/.test(isbnCand) ? isbnCand : "";

                    let createdItems = [];
                    if (Zotero.Translate && typeof Zotero.Translate.Search === "function") {
                      try {
                        const search = new Zotero.Translate.Search();
                        if (doiMatch) search.setIdentifier({ DOI: doiMatch[1].replace(/[.,;)\]]+$/, "") });
                        else if (isbnMatch) search.setIdentifier({ ISBN: isbnMatch });
                        else if (pmidMatch) search.setIdentifier({ PMID: pmidMatch[1] });
                        else if (arxivMatch && /^arXiv:/i.test(cleanIdent)) search.setIdentifier({ arXiv: arxivMatch[1] });
                        else if (Zotero.Utilities && typeof Zotero.Utilities.extractIdentifiers === "function") {
                          const extracted = Zotero.Utilities.extractIdentifiers(rawIdent);
                          if (Array.isArray(extracted) && extracted.length) search.setIdentifier(extracted[0]);
                          else search.setIdentifier({ DOI: cleanIdent });
                        } else {
                          search.setIdentifier({ DOI: cleanIdent });
                        }
                        const translators = await search.getTranslators();
                        if (Array.isArray(translators) && translators.length > 0) {
                          search.setTranslator(translators);
                          const res = await search.translate({
                            libraryID: libID,
                            saveAttachments: Boolean(body.saveAttachments),
                          });
                          if (Array.isArray(res) && res.length > 0) {
                            createdItems = res.filter(Boolean);
                          }
                        }
                      } catch (_) {}
                    }

                    if (!createdItems.length && doiMatch && Zotero.HTTP && typeof Zotero.HTTP.request === "function") {
                      const cleanDoi = doiMatch[1].replace(/[.,;)\]]+$/, "");
                      try {
                        const xhr = await Zotero.HTTP.request("GET", "https://api.crossref.org/works/" + encodeURIComponent(cleanDoi), {
                          headers: { Accept: "application/json" },
                          timeout: 10000,
                        });
                        const msg = JSON.parse(String((xhr && xhr.responseText) || "{}")).message || null;
                        if (msg && (Array.isArray(msg.title) || msg.DOI)) {
                          const crType =
                            msg.type === "book" ? "book"
                            : msg.type === "book-chapter" ? "bookSection"
                            : msg.type === "proceedings-article" ? "conferencePaper"
                            : msg.type === "posted-content" ? "preprint"
                            : "journalArticle";
                          const it = new Zotero.Item(
                            Zotero.ItemTypes && typeof Zotero.ItemTypes.getID === "function" && !Zotero.ItemTypes.getID(crType)
                              ? "journalArticle"
                              : crType
                          );
                          it.libraryID = libID;
                          const dateParts = (msg.issued && msg.issued["date-parts"] && msg.issued["date-parts"][0]) || [];
                          const authors = Array.isArray(msg.author)
                            ? msg.author.map((a) =>
                                a.family || a.given
                                  ? { creatorType: "author", firstName: String(a.given || ""), lastName: String(a.family || "") }
                                  : { creatorType: "author", name: String(a.name || "") }
                              )
                            : [];
                          applyFieldsAndCreators(
                            it,
                            {
                              title: Array.isArray(msg.title) && msg.title[0] ? String(msg.title[0]) : cleanDoi,
                              DOI: String(msg.DOI || cleanDoi),
                              date: dateParts.length ? dateParts.join("-") : "",
                              publicationTitle: Array.isArray(msg["container-title"]) && msg["container-title"][0] ? String(msg["container-title"][0]) : "",
                              volume: String(msg.volume || ""),
                              issue: String(msg.issue || ""),
                              pages: String(msg.page || ""),
                              publisher: String(msg.publisher || ""),
                              url: String(msg.URL || `https://doi.org/${cleanDoi}`),
                              abstractNote: String(msg.abstract || "").replace(/<[^>]+>/g, "").trim(),
                            },
                            authors
                          );
                          await it.saveTx();
                          createdItems = [it];
                        }
                      } catch (_) {}
                    }

                    if (!createdItems.length) {
                      return errResp(404, "IDENTIFIER_NOT_RESOLVED", "Could not resolve identifier: " + rawIdent, false);
                    }

                    const identColKeys = Array.isArray(body.collections) ? body.collections : (body.collectionKey ? [body.collectionKey] : []);
                    const cIds = identColKeys.length ? await resolveColIds(identColKeys) : [];
                    const tagsArr = Array.isArray(body.tags)
                      ? body.tags.map((t) => String((t && t.tag) || t || "").trim()).filter(Boolean)
                      : [];
                    for (const ci of createdItems) {
                      let dirty = false;
                      if (cIds.length > 0 && typeof ci.setCollections === "function") {
                        const existingCols = typeof ci.getCollections === "function" ? (ci.getCollections() || []) : [];
                        ci.setCollections([...new Set([...existingCols, ...cIds])]);
                        dirty = true;
                      }
                      for (const tn of tagsArr) {
                        ci.addTag(tn);
                        dirty = true;
                      }
                      if (dirty) await ci.saveTx();
                    }
                    return [
                      200,
                      "application/json",
                      JSON.stringify({
                        ok: true,
                        key: createdItems[0].key,
                        keys: createdItems.map((i) => i.key),
                        count: createdItems.length,
                        items: createdItems.map(serializeSavedItem),
                      }),
                    ];
                  }

                  if (action === "import-bibtex-ris") {
                    const rawText = String(body.text || "").trim();
                    if (!rawText) {
                      return errResp(400, "EMPTY_IMPORT_TEXT", "Paste BibTeX, RIS, or CSL-JSON text to import", false);
                    }
                    const impColKeys = Array.isArray(body.collections) ? body.collections : (body.collectionKey ? [body.collectionKey] : []);
                    const cIds = impColKeys.length ? await resolveColIds(impColKeys) : [];
                    let createdItems = [];
                    if (Zotero.Translate && typeof Zotero.Translate.Import === "function") {
                      try {
                        const imp = new Zotero.Translate.Import();
                        imp.setString(rawText);
                        const translators = await imp.getTranslators();
                        if (Array.isArray(translators) && translators.length > 0) {
                          imp.setTranslator(translators[0]);
                          const res = await imp.translate({
                            libraryID: libID,
                            collections: cIds.length ? cIds : undefined,
                            saveAttachments: false,
                          });
                          if (Array.isArray(res) && res.length > 0) createdItems = res.filter(Boolean);
                        }
                      } catch (_) {}
                    }
                    if (!createdItems.length) {
                      // Deterministic pure-JS BibTeX fallback for offline/mocked environments
                      const bibEntries = rawText.match(/@[a-zA-Z]+\s*\{[\s\S]*?\n\s*\}|@[a-zA-Z]+\s*\{[^@]+\}/g) || [];
                      const typeMap = {
                        article: "journalArticle",
                        book: "book",
                        incollection: "bookSection",
                        inbook: "bookSection",
                        inproceedings: "conferencePaper",
                        conference: "conferencePaper",
                        phdthesis: "thesis",
                        mastersthesis: "thesis",
                        techreport: "report",
                      };
                      for (const entry of bibEntries.slice(0, 100)) {
                        const headM = /^@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/.exec(entry);
                        if (!headM) continue;
                        const zType = typeMap[headM[1].toLowerCase()] || "journalArticle";
                        const citeKey = headM[2].trim();
                        const fields = {};
                        const fieldRe = /([a-zA-Z0-9_-]+)\s*=\s*(?:\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}|"([^"]*)"|(\d+))/g;
                        let fm;
                        while ((fm = fieldRe.exec(entry)) !== null) {
                          fields[fm[1].toLowerCase()] = String(fm[2] ?? fm[3] ?? fm[4] ?? "").replace(/[{}]/g, "").trim();
                        }
                        if (!fields.title) continue;
                        const authors = fields.author
                          ? fields.author.split(/\s+and\s+/i).map((nm) => {
                              const parts = nm.split(",");
                              if (parts.length >= 2) return { creatorType: "author", lastName: parts[0].trim(), firstName: parts.slice(1).join(",").trim() };
                              const ws = nm.trim().split(/\s+/);
                              return ws.length >= 2
                                ? { creatorType: "author", firstName: ws.slice(0, -1).join(" "), lastName: ws[ws.length - 1] }
                                : { creatorType: "author", name: nm.trim() };
                            })
                          : [];
                        const it = new Zotero.Item(
                          Zotero.ItemTypes && typeof Zotero.ItemTypes.getID === "function" && !Zotero.ItemTypes.getID(zType)
                            ? "journalArticle"
                            : zType
                        );
                        it.libraryID = libID;
                        applyFieldsAndCreators(
                          it,
                          {
                            title: fields.title,
                            date: fields.year || fields.date || "",
                            publicationTitle: fields.journal || fields.booktitle || "",
                            volume: fields.volume || "",
                            issue: fields.number || fields.issue || "",
                            pages: fields.pages || "",
                            publisher: fields.publisher || "",
                            place: fields.address || fields.location || "",
                            DOI: fields.doi || "",
                            ISBN: fields.isbn || "",
                            ISSN: fields.issn || "",
                            url: fields.url || "",
                            abstractNote: fields.abstract || "",
                            extra: citeKey ? `Citation Key: ${citeKey}` : "",
                          },
                          authors
                        );
                        if (cIds.length > 0 && typeof it.setCollections === "function") it.setCollections(cIds);
                        await it.saveTx();
                        createdItems.push(it);
                      }
                    }
                    if (!createdItems.length) {
                      return errResp(400, "UNRECOGNIZED_IMPORT_FORMAT", "Could not parse BibTeX, RIS, or CSL-JSON entries", false);
                    }
                    if (Array.isArray(body.tags) && body.tags.length) {
                      for (const ci of createdItems) {
                        for (const t of body.tags) {
                          const tn = String((t && t.tag) || t || "").trim();
                          if (tn) ci.addTag(tn);
                        }
                        await ci.saveTx();
                      }
                    }
                    return [
                      200,
                      "application/json",
                      JSON.stringify({
                        ok: true,
                        count: createdItems.length,
                        keys: createdItems.map((i) => i.key),
                        items: createdItems.map(serializeSavedItem),
                      }),
                    ];
                  }

                  if (action === "attach-uri") {
                    const targetUrl = String(body.url || "").trim();
                    const title = String(body.title || targetUrl || "Linked URI").trim().slice(0, 240);
                    if (
                      !targetUrl ||
                      !/^(?:https?:\/\/[^\u0000-\u001f\s]+|obsidian:\/\/open\?[^\u0000-\u001f\s]+)$/i.test(targetUrl)
                    ) {
                      return errResp(400, "INVALID_URL", "Only http://, https://, or obsidian://open?... URLs are allowed", false);
                    }
                    let parent = null;
                    if (body.parentKey) {
                      parent = await getByKey(body.parentKey);
                      if (!parent || parent.deleted || !isValidParentItem(parent)) {
                        return errResp(404, "PARENT_NOT_FOUND", "Valid regular parent item not found", false);
                      }
                    }
                    let createdAtt = null;
                    if (Zotero.Attachments && typeof Zotero.Attachments.linkFromURL === "function") {
                      createdAtt = await Zotero.Attachments.linkFromURL({
                        url: targetUrl,
                        libraryID: parent ? undefined : libID,
                        parentItemID: parent ? parent.id : undefined,
                        collections: !parent && Array.isArray(body.collections) ? await resolveColIds(body.collections) : undefined,
                        title,
                        saveOptions: { skipDateModifiedUpdate: false },
                      });
                    } else {
                      createdAtt = new Zotero.Item("attachment");
                      createdAtt.libraryID = libID;
                      if (parent) createdAtt.parentID = parent.id;
                      createdAtt.attachmentLinkMode = Zotero.Attachments ? Zotero.Attachments.LINK_MODE_LINKED_URL : 3;
                      createdAtt.setField("title", title);
                      createdAtt.setField("url", targetUrl);
                      await createdAtt.saveTx();
                    }
                    if (createdAtt && Array.isArray(body.tags) && body.tags.length) {
                      for (const t of body.tags) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) createdAtt.addTag(tn);
                      }
                      await createdAtt.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: createdAtt ? createdAtt.key : "", version: createdAtt ? (createdAtt.version || 0) : 0 })];
                  }

                  if (action === "attach-file") {
                    let parent = null;
                    if (body.parentKey) {
                      parent = await getByKey(body.parentKey);
                      if (!parent || parent.deleted || !isValidParentItem(parent)) {
                        return errResp(404, "PARENT_NOT_FOUND", "Valid regular parent item not found", false);
                      }
                    }
                    const cIds = !parent && Array.isArray(body.collections) && body.collections.length ? await resolveColIds(body.collections) : undefined;
                    const rawSourceUrl = String(body.sourceUrl || "").trim();
                    const rawFilePath = String(body.filePath || "").trim();
                    let createdAtt = null;
                    if (rawSourceUrl) {
                      if (!/^https:\/\/[^\u0000-\u001f\s]+$/i.test(rawSourceUrl)) {
                        return errResp(400, "INVALID_URL", "sourceUrl must be an https:// URL", false);
                      }
                      if (!Zotero.Attachments || typeof Zotero.Attachments.importFromURL !== "function") {
                        return errResp(500, "ATTACHMENTS_UNAVAILABLE", "Zotero.Attachments.importFromURL unavailable", false);
                      }
                      createdAtt = await Zotero.Attachments.importFromURL({
                        url: rawSourceUrl,
                        libraryID: parent ? undefined : libID,
                        parentItemID: parent ? parent.id : undefined,
                        collections: cIds,
                        title: body.title ? String(body.title).trim().slice(0, 240) : undefined,
                        contentType: body.contentType ? String(body.contentType).trim() : "application/pdf",
                      });
                    } else if (rawFilePath) {
                      if (
                        /[\u0000-\u001f]/.test(rawFilePath) ||
                        /(?:^|[\\/])\.(?:ssh|gnupg|aws|obsidian|git|env)(?:[\\/]|$)/i.test(rawFilePath) ||
                        !/\.(?:pdf|epub|html?|txt|md|png|jpe?g|webp)$/i.test(rawFilePath)
                      ) {
                        return errResp(400, "INVALID_FILE_PATH", "Disallowed or unsupported local attachment file path", false);
                      }
                      if (typeof IOUtils !== "undefined" && typeof IOUtils.stat === "function") {
                        const st = await IOUtils.stat(rawFilePath).catch(() => null);
                        if (!st || st.type === "directory") {
                          return errResp(404, "FILE_NOT_FOUND", "Local attachment file not found", false);
                        }
                      }
                      if (!Zotero.Attachments || typeof Zotero.Attachments.importFromFile !== "function") {
                        return errResp(500, "ATTACHMENTS_UNAVAILABLE", "Zotero.Attachments.importFromFile unavailable", false);
                      }
                      createdAtt = await Zotero.Attachments.importFromFile({
                        file: rawFilePath,
                        libraryID: parent ? undefined : libID,
                        parentItemID: parent ? parent.id : undefined,
                        collections: cIds,
                        title: body.title ? String(body.title).trim().slice(0, 240) : undefined,
                      });
                    } else {
                      return errResp(400, "MISSING_SOURCE", "Provide filePath or https:// sourceUrl", false);
                    }
                    if (createdAtt && Array.isArray(body.tags) && body.tags.length) {
                      for (const t of body.tags) {
                        const tn = String((t && t.tag) || t || "").trim();
                        if (tn) createdAtt.addTag(tn);
                      }
                      await createdAtt.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: createdAtt ? createdAtt.key : "", version: createdAtt ? (createdAtt.version || 0) : 0 })];
                  }

                  if (action === "rename-attachment-file") {
                    const att = await getByKey(body.attachmentKey || body.itemKey);
                    if (!att || att.deleted || !isAttItem(att)) {
                      return errResp(404, "ATTACHMENT_NOT_FOUND", "Attachment item not found", false);
                    }
                    const rawName = String(body.newFilename || "").trim();
                    if (!rawName || /[\\/\u0000-\u001f]|\.\./.test(rawName)) {
                      return errResp(400, "INVALID_FILENAME", "Invalid target filename (path separators and .. are forbidden)", false);
                    }
                    const safeName = rawName.replace(/[<>:"|?*]+/g, "_").slice(0, 220);
                    let renamedOk = false;
                    if (typeof att.renameAttachmentFile === "function") {
                      const r = await att.renameAttachmentFile(safeName);
                      renamedOk = r === true || r === 1;
                    }
                    if (renamedOk && body.updateTitle !== false && typeof att.setField === "function") {
                      att.setField("title", safeName);
                      await att.saveTx();
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, key: att.key, renamed: renamedOk, filename: safeName, version: att.version || 0 })];
                  }

                  if (action === "get-tag-colors") {
                    const colorsOut = [];
                    if (Zotero.Tags && typeof Zotero.Tags.getColors === "function") {
                      const rawColors = await Zotero.Tags.getColors(libID);
                      if (rawColors && typeof rawColors.entries === "function") {
                        for (const [tagName, info] of rawColors.entries()) {
                          if (!tagName) continue;
                          if (info && typeof info === "object") {
                            colorsOut.push({ name: String(tagName), color: String(info.color || ""), position: Number(info.position ?? colorsOut.length) });
                          } else if (typeof info === "string") {
                            colorsOut.push({ name: String(tagName), color: info, position: colorsOut.length });
                          }
                        }
                      } else if (Array.isArray(rawColors)) {
                        rawColors.forEach((entry, idx) => {
                          if (entry && entry.name) {
                            colorsOut.push({ name: String(entry.name), color: String(entry.color || ""), position: Number(entry.position ?? idx) });
                          }
                        });
                      }
                    }
                    colorsOut.sort((a, b) => a.position - b.position);
                    return [200, "application/json", JSON.stringify({ ok: true, colors: colorsOut })];
                  }

                  if (action === "set-tag-color") {
                    const tagName = String(body.tag || "").trim();
                    if (!tagName) {
                      return errResp(400, "MISSING_TAG", "Missing tag name", false);
                    }
                    const colorHex = body.color ? normalizeZoteroColor(body.color, "#ffd400") : false;
                    const pos = Number.isFinite(Number(body.position)) ? Math.max(0, Math.min(8, Math.floor(Number(body.position)))) : undefined;
                    if (Zotero.Tags && typeof Zotero.Tags.setColor === "function") {
                      await Zotero.Tags.setColor(libID, tagName, colorHex, pos);
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, tag: tagName, color: colorHex || null, position: pos ?? null })];
                  }

                  if (action === "rename-tag") {
                    const oldTag = String(body.oldTag || "").trim();
                    const newTag = String(body.newTag || "").trim();
                    if (!oldTag || !newTag) {
                      return errResp(400, "INVALID_TAG", "Both oldTag and newTag must be non-empty", false);
                    }
                    let updatedCount = 0;
                    if (Zotero.Tags && typeof Zotero.Tags.rename === "function") {
                      await Zotero.Tags.rename(libID, oldTag, newTag);
                      updatedCount = 1;
                    } else if (Zotero.Search) {
                      const s = new Zotero.Search();
                      s.libraryID = libID;
                      s.addCondition("tag", "is", oldTag);
                      const ids = await s.search();
                      const matched = await loadItemsByIds(ids);
                      for (const it of matched) {
                        if (!it || it.deleted || typeof it.getTags !== "function") continue;
                        if (typeof it.replaceTag === "function") it.replaceTag(oldTag, newTag);
                        else {
                          it.removeTag(oldTag);
                          it.addTag(newTag);
                        }
                        await it.saveTx();
                        updatedCount++;
                      }
                    } else if (Zotero.Items && typeof Zotero.Items.getAll === "function") {
                      const allItems = await Zotero.Items.getAll(libID, false, false);
                      for (const it of allItems || []) {
                        if (!it || it.deleted || typeof it.getTags !== "function") continue;
                        const hasOld = (it.getTags() || []).some((t) => String((t && t.tag) || t || "") === oldTag);
                        if (!hasOld) continue;
                        if (typeof it.replaceTag === "function") it.replaceTag(oldTag, newTag);
                        else {
                          it.removeTag(oldTag);
                          it.addTag(newTag);
                        }
                        await it.saveTx();
                        updatedCount++;
                      }
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, oldTag, newTag, updatedCount })];
                  }

                  if (action === "delete-tag") {
                    const targetTag = String(body.tag || "").trim();
                    if (!targetTag) {
                      return errResp(400, "MISSING_TAG", "Missing tag name", false);
                    }
                    let updatedCount = 0;
                    if (Zotero.Tags && typeof Zotero.Tags.removeFromLibrary === "function") {
                      await Zotero.Tags.removeFromLibrary(libID, targetTag);
                      updatedCount = 1;
                    } else if (Zotero.Search) {
                      const s = new Zotero.Search();
                      s.libraryID = libID;
                      s.addCondition("tag", "is", targetTag);
                      const ids = await s.search();
                      const matched = await loadItemsByIds(ids);
                      for (const it of matched) {
                        if (!it || it.deleted || typeof it.removeTag !== "function") continue;
                        it.removeTag(targetTag);
                        await it.saveTx();
                        updatedCount++;
                      }
                    } else if (Zotero.Items && typeof Zotero.Items.getAll === "function") {
                      const allItems = await Zotero.Items.getAll(libID, false, false);
                      for (const it of allItems || []) {
                        if (!it || it.deleted || typeof it.getTags !== "function") continue;
                        const hasTarget = (it.getTags() || []).some((t) => String((t && t.tag) || t || "") === targetTag);
                        if (!hasTarget) continue;
                        it.removeTag(targetTag);
                        await it.saveTx();
                        updatedCount++;
                      }
                    } else if (Zotero.Tags && typeof Zotero.Tags.erase === "function") {
                      const tagId = typeof Zotero.Tags.getID === "function" ? Zotero.Tags.getID(targetTag) : null;
                      if (tagId) await Zotero.Tags.erase(tagId);
                    }
                    return [200, "application/json", JSON.stringify({ ok: true, tag: targetTag, updatedCount })];
                  }
                } catch (err) {
                  const msg = String((err && err.message) || err);
                  const isInvalidData = Boolean(
                    (err && err.name === "ZoteroInvalidDataError") ||
                    /Invalid annotation|annotationPosition|annotationText|sortIndex/i.test(msg)
                  );
                  return errResp(
                    isInvalidData ? 400 : 500,
                    isInvalidData ? "INVALID_DATA" : "INTERNAL_ERROR",
                    msg,
                    !isInvalidData
                  );
                }
                return errResp(400, "UNHANDLED_ACTION", "Unhandled sync-write action", false);
              },
            };
            Zotero.Server.Endpoints["/aporia-atelier/sync-write"] = SyncWriteEndpoint;
            try {
              const pgz = (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero) || Zotero.AporiaPipelineGuideZotero;
              pgz?.registerAporiaLocalBridgeOwner?.(Zotero, {
                ownerId: addonID || "zotero-taxonomy-triage@asstrole",
                addonVersion,
                preferredEndpoints: { selection: SelectionEndpoint, suite: SuiteIntelEndpoint, syncWrite: SyncWriteEndpoint },
              });
            } catch (_) {}
          }
        } catch (_) {}
        log(`v${addonVersion} started`);
      },
      async onMainWindowLoad(win) {
        addMainMenus(win);
        if (getPref("enableSuiteColumn", true) !== false && win?.document) {
          ensureSuiteColumnStyle(win.document);
        }
        try {
          const pgz =
            win?.AporiaPipelineGuideZotero ||
            (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null) ||
            Zotero?.AporiaPipelineGuideZotero;
          if (pgz && typeof pgz.bindF4DoctorShortcut === "function" && win?.document) {
            pgz.bindF4DoctorShortcut(win, win.document, {
              cssUri: (typeof rootURI === "string" ? rootURI : "chrome://taxonomy-triage/content/") + "content/pipeline-guide-zotero.css",
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Taxonomy Triage & Research Radar (Zotero)",
            });
          }
        } catch (_) {}
      },
      async onMainWindowUnload(win) {
        try {
          const pg = win?.AporiaPipelineGuideZotero || (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null);
          pg?.teardownZoteroWindowOverlays?.(win);
        } catch (_) {}
        removeMainMenus(win);
      },
      async onShutdown() {
        alive = false;
        if (consolidateMenusObserverId && Zotero.Prefs && typeof Zotero.Prefs.unregisterObserver === "function") {
          try { Zotero.Prefs.unregisterObserver(consolidateMenusObserverId); } catch (_) {}
          consolidateMenusObserverId = null;
        }
        try {
          const pgz = (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero) || Zotero.AporiaPipelineGuideZotero;
          if (pgz && typeof pgz.unregisterAporiaLocalBridgeOwner === "function" && Zotero.AporiaLocalBridge) {
            pgz.unregisterAporiaLocalBridgeOwner(Zotero, addonID || "zotero-taxonomy-triage@asstrole");
          } else if (Zotero.Server && Zotero.Server.Endpoints) {
            if (Zotero.Server.Endpoints["/aporia-atelier/selection"]) {
              delete Zotero.Server.Endpoints["/aporia-atelier/selection"];
            }
            if (Zotero.Server.Endpoints["/aporia-atelier/suite"]) {
              delete Zotero.Server.Endpoints["/aporia-atelier/suite"];
            }
            if (Zotero.Server.Endpoints["/aporia-atelier/sync-write"]) {
              delete Zotero.Server.Endpoints["/aporia-atelier/sync-write"];
            }
          }
        } catch (_) {}
        await unregisterSuiteItemTreeColumn();
        unregisterItemPaneRadarSection();
        unregisterFromSuiteRegistry();
        try {
          if (commandCenterWin && !isDead(commandCenterWin)) commandCenterWin.close();
          commandCenterWin = null;
        } catch (_) {}
        for (const dlg of [...openModelessDialogs]) {
          try {
            if (dlg && !isDead(dlg)) dlg.close();
          } catch (_) {}
        }
        openModelessDialogs.clear();
        for (const win of Zotero.getMainWindows()) {
          try {
            const pg = win?.AporiaPipelineGuideZotero || (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null);
            pg?.teardownZoteroWindowOverlays?.(win);
          } catch (_) {}
          removeMainMenus(win);
        }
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
