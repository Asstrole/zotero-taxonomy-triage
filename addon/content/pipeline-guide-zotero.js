/* Aporia Atelier — Shared Interactive Pipeline Pill & Architecture Dialog for Zotero 7–11
 *
 * Pure DOM (createElementNS XHTML) + pure-vector SVG (DOMParser + importNode).
 * Zero markup string assignment, zero CSS overrides, zero network calls.
 * Requires pipeline-guide-core.js (globalThis.AporiaPipelineGuideCore).
 * License: MIT
 */
(function (root, selfThis, factory) {
  const isDeadWrapperSafe = (obj) => {
    try {
      return Boolean(obj && typeof Components !== "undefined" && Components.utils && typeof Components.utils.isDeadWrapper === "function" && Components.utils.isDeadWrapper(obj));
    } catch (_) {
      return true;
    }
  };
  const isClosedGlobalSafe = (obj) => {
    try {
      if (!obj) return false;
      if (isDeadWrapperSafe(obj)) return true;
      if (obj._isBootstrapInstance === true) return false;
      if (typeof Components === "undefined" || !Components.utils || typeof Components.utils.getGlobalForObject !== "function") return false;
      const g = Components.utils.getGlobalForObject(obj);
      return Boolean(g && g.closed === true);
    } catch (_) {
      return isDeadWrapperSafe(obj);
    }
  };
  const isBootstrapLoad = Boolean(
    (selfThis && selfThis._aaIsBootstrapScope === true) ||
    (root && root._aaIsBootstrapScope === true) ||
    (typeof globalThis !== "undefined" && globalThis._aaIsBootstrapScope === true) ||
    typeof window === "undefined"
  );
  const api = factory();
  api._rev = 36;
  if (isBootstrapLoad) {
    api._isBootstrapInstance = true;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof globalThis !== "undefined") {
    globalThis.AporiaPipelineGuideZotero = api;
  } else if (root && typeof root === "object") {
    root.AporiaPipelineGuideZotero = api;
  }
  if (typeof window !== "undefined" && window && typeof window === "object") {
    try {
      window.AporiaPipelineGuideZotero = api;
    } catch (_) {}
  }
  let bootZoteroRef =
    typeof Zotero !== "undefined" && Zotero && (typeof Zotero === "object" || typeof Zotero === "function")
      ? Zotero
      : null;
  if (!bootZoteroRef) {
    try {
      if (typeof Components !== "undefined" && Components.classes && Components.classes["@zotero.org/Zotero;1"]) {
        const zSvc = Components.classes["@zotero.org/Zotero;1"].getService(Components.interfaces.nsISupports);
        bootZoteroRef = (zSvc && zSvc.wrappedJSObject) || null;
      }
    } catch (_) {}
  }
  if (bootZoteroRef && (typeof bootZoteroRef === "object" || typeof bootZoteroRef === "function")) {
    try {
      const cur = bootZoteroRef.AporiaPipelineGuideZotero;
      const curAlive = Boolean(cur && !isDeadWrapperSafe(cur) && !isClosedGlobalSafe(cur));
      const curRev = curAlive ? (Number(cur._rev) || 0) : -1;
      if (!curAlive || (isBootstrapLoad && api._rev >= curRev)) {
        bootZoteroRef.AporiaPipelineGuideZotero = api;
      }
    } catch (_) {}
  }
})(typeof globalThis !== "undefined" ? globalThis : this, this, function () {
  "use strict";

  const XHTML_NS = "http://www.w3.org/1999/xhtml";

  function isDeadObj(obj) {
    try {
      return Boolean(
        obj &&
        typeof Components !== "undefined" &&
        Components.utils &&
        typeof Components.utils.isDeadWrapper === "function" &&
        Components.utils.isDeadWrapper(obj)
      );
    } catch (_) {
      return true;
    }
  }

  function isClosedWinGlobal(obj) {
    try {
      if (!obj) return false;
      if (isDeadObj(obj)) return true;
      if (obj._isBootstrapInstance === true) return false;
      if (typeof Components !== "undefined" && Components.utils && typeof Components.utils.getGlobalForObject === "function") {
        const g = Components.utils.getGlobalForObject(obj);
        if (g && g.closed === true) return true;
        const locHref = g && g.location && String(g.location.href || "");
        if (locHref && locHref.includes("preferences.xhtml")) return true;
      }
      return false;
    } catch (_) {
      return isDeadObj(obj);
    }
  }

  function bindSafeWindowTeardown(targetWin, cleanupFn) {
    if (!targetWin || typeof targetWin.addEventListener !== "function" || typeof cleanupFn !== "function") return;
    let ran = false;
    const onceFn = () => {
      if (ran) return;
      ran = true;
      try { cleanupFn(); } catch (_) {}
    };
    try {
      targetWin.addEventListener("pagehide", onceFn, { once: true, capture: true });
      if (_selfApiRef && _selfApiRef._isBootstrapInstance === true) {
        targetWin.addEventListener("unload", onceFn, { once: true });
      }
    } catch (_) {}
  }

  function getBootstrapSingleton(win, selfApi) {
    try {
      const z = getZoteroRef(win);
      const cand = z && z.AporiaPipelineGuideZotero;
      if (cand && cand !== selfApi && !isDeadObj(cand) && !isClosedWinGlobal(cand)) {
        return cand;
      }
    } catch (_) {}
    return null;
  }

  let _selfApiRef = null;

  function getCore() {
    let best = null;
    let bestRev = -1;
    const consider = (cand) => {
      if (!cand || isDeadObj(cand)) return;
      try {
        const rev = Number(cand._rev) || 0;
        if (!best || rev > bestRev) {
          best = cand;
          bestRev = rev;
        }
      } catch (_) {}
    };
    if (typeof globalThis !== "undefined" && globalThis.AporiaPipelineGuideCore) {
      consider(globalThis.AporiaPipelineGuideCore);
    }
    if (typeof window !== "undefined" && window && window.AporiaPipelineGuideCore) {
      consider(window.AporiaPipelineGuideCore);
    }
    try {
      const z = getZoteroRef(typeof window !== "undefined" ? window : null);
      if (z && z.AporiaPipelineGuideCore) consider(z.AporiaPipelineGuideCore);
    } catch (_) {}
    if (best) return best;
    if (typeof require === "function") {
      try {
        return require("./pipeline-guide-core.js");
      } catch (_) {}
    }
    return null;
  }

  function h(doc, tag, cls, text) {
    const node = doc.createElementNS(XHTML_NS, tag);
    if (cls) node.setAttribute("class", cls);
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setCssVar(el, name, val) {
    if (!el || !el.style) return;
    if (typeof el.style.setProperty === "function") el.style.setProperty(name, val);
    else el.style[name] = val;
  }

  function getPrefsBranch(win) {
    try {
      const svc = (win && win.Services) || (typeof Services !== "undefined" ? Services : null);
      if (svc && svc.prefs) return svc.prefs;
    } catch (_) {}
    try {
      if (typeof Components !== "undefined" && Components.classes && Components.interfaces && Components.classes["@mozilla.org/preferences-service;1"]) {
        return Components.classes["@mozilla.org/preferences-service;1"].getService(Components.interfaces.nsIPrefBranch);
      }
    } catch (_) {}
    return null;
  }

  function detectTheme(doc) {
    try {
      const htmlEl = doc && doc.documentElement;
      const bodyEl = doc && doc.body;
      const readRootAttr = (attrName) => {
        const hv = htmlEl && typeof htmlEl.getAttribute === "function" ? htmlEl.getAttribute(attrName) : "";
        if (hv === "light" || hv === "dark") return hv;
        const bv = bodyEl && typeof bodyEl.getAttribute === "function" ? bodyEl.getAttribute(attrName) : "";
        if (bv === "light" || bv === "dark") return bv;
        return "";
      };

      const userAttr = readRootAttr("data-user-theme");
      if (userAttr) return userAttr;

      const win = doc && doc.defaultView;
      if (htmlEl && htmlEl.id === "main-window" && win && typeof win.getComputedStyle === "function") {
        try {
          const matBg = String(win.getComputedStyle(htmlEl).getPropertyValue("--material-background") || "").trim().toLowerCase();
          if (matBg) {
            if (matBg === "#fff" || matBg === "#ffffff" || matBg.startsWith("rgb(255") || matBg.startsWith("rgb(245") || matBg.startsWith("rgb(248")) return "light";
            if (matBg.startsWith("#1") || matBg.startsWith("#2") || matBg.startsWith("#0") || matBg.startsWith("rgb(30") || matBg.startsWith("rgb(48") || matBg.startsWith("rgb(24")) return "dark";
          }
        } catch (_) {}
      }
      const prefs = getPrefsBranch(win);
      const z = getZoteroRef(win);
      if (prefs && typeof prefs.getPrefType === "function") {
        if (prefs.getPrefType("extensions.zotero.general.ui.colorScheme") === 64) {
          const gzs = prefs.getIntPref("extensions.zotero.general.ui.colorScheme");
          if (gzs === 1) return "light";
          if (gzs === 2) return "dark";
        }
      }
      if (z && z.Prefs && typeof z.Prefs.get === "function") {
        const zScheme = z.Prefs.get("colorScheme");
        if (zScheme === 1 || zScheme === "1" || zScheme === "light") return "light";
        if (zScheme === 2 || zScheme === "2" || zScheme === "dark") return "dark";
      }
      if (prefs && typeof prefs.getPrefType === "function") {
        if (prefs.getPrefType("extensions.zotero.colorScheme") === 64) {
          const zs = prefs.getIntPref("extensions.zotero.colorScheme");
          if (zs === 1) return "light";
          if (zs === 2) return "dark";
        }
      }

      const scheme = readRootAttr("data-color-scheme");
      if (scheme) return scheme;

      if (prefs && typeof prefs.getPrefType === "function") {
        if (prefs.getPrefType("layout.css.prefers-color-scheme.content-override") === 64) {
          const co = prefs.getIntPref("layout.css.prefers-color-scheme.content-override");
          if (co === 0) return "dark";
          if (co === 1) return "light";
        }
        if (prefs.getPrefType("ui.systemUsesDarkTheme") === 64) {
          const sysDark = prefs.getIntPref("ui.systemUsesDarkTheme");
          if (sysDark === 0) return "light";
          if (sysDark === 1) return "dark";
        }
      }

      try {
        const opDoc = win && win.opener && !win.opener.closed && win.opener.document;
        const opScheme =
          opDoc &&
          opDoc.documentElement &&
          typeof opDoc.documentElement.getAttribute === "function" &&
          opDoc.documentElement.getAttribute("data-color-scheme");
        if (opScheme === "light" || opScheme === "dark") return opScheme;
      } catch (_) {}

      if (win && typeof win.matchMedia === "function") {
        if (win.matchMedia("(prefers-color-scheme: light)").matches) return "light";
        if (win.matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
      }

      if (prefs && typeof prefs.getPrefType === "function") {
        if (prefs.getPrefType("browser.theme.toolbar-theme") === 64) {
          const tbTheme = prefs.getIntPref("browser.theme.toolbar-theme");
          if (tbTheme === 0) return "dark";
          if (tbTheme === 1) return "light";
        }
      }

      const rootTheme = readRootAttr("data-theme") || readRootAttr("data-aa-theme");
      if (rootTheme) return rootTheme;
    } catch (_) {}
    return "dark";
  }

  const ZOTERO_THEME_PREF_TOPICS = [
    "extensions.zotero.general.ui.colorScheme",
    "extensions.zotero.colorScheme",
    "extensions.zotero.darkMode",
    "ui.systemUsesDarkTheme",
    "layout.css.prefers-color-scheme.content-override",
    "browser.theme.toolbar-theme",
    "browser.theme.content-theme",
  ];

  function bindZoteroThemeWatcher(doc, onThemeChange, anchorEl, watchOpts) {
    if (!doc || typeof onThemeChange !== "function") return () => {};
    const boot = getBootstrapSingleton(doc.defaultView, _selfApiRef);
    if (boot && typeof boot.bindZoteroThemeWatcher === "function") {
      return boot.bindZoteroThemeWatcher(doc, onThemeChange, anchorEl, watchOpts);
    }
    const o = watchOpts && typeof watchOpts === "object" ? watchOpts : {};
    const persistentAnchor = Boolean(o.persistent);
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const prefs = getPrefsBranch(win);
    const setTimer = (fn, ms) => (win && typeof win.setTimeout === "function" ? win.setTimeout(fn, ms) : setTimeout(fn, ms));
    const clrTimer = (id) => (win && typeof win.clearTimeout === "function" ? win.clearTimeout(id) : clearTimeout(id));
    let timerId = null;
    let cleaned = false;
    let everConnected = Boolean(anchorEl && !isDeadObj(anchorEl) && anchorEl.isConnected === true);
    let mqlDark = null;
    let mo = null;
    let zPrefObsId = null;
    let svcObserver = null;
    const observedTopics = [];
    let watcherRegistry = null;
    let watcherEntry = null;

    const isAnchorDisposed = () => {
      if (!anchorEl) return false;
      if (isDeadObj(anchorEl)) return true;
      if (anchorEl.isConnected === true) {
        everConnected = true;
        return false;
      }
      if (persistentAnchor) return false;
      return everConnected && anchorEl.isConnected === false;
    };

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (watcherRegistry && watcherEntry) {
        try { watcherRegistry.delete(watcherEntry); } catch (_) {}
      }
      watcherEntry = null;
      if (timerId != null) {
        try { clrTimer(timerId); } catch (_) {}
        timerId = null;
      }
      try {
        if (mqlDark && typeof mqlDark.removeEventListener === "function") mqlDark.removeEventListener("change", schedule);
      } catch (_) {}
      mqlDark = null;
      try {
        if (mo && typeof mo.disconnect === "function") mo.disconnect();
      } catch (_) {}
      mo = null;
      try {
        if (zPrefObsId != null && z && z.Prefs && typeof z.Prefs.unregisterObserver === "function") {
          z.Prefs.unregisterObserver(zPrefObsId);
        }
      } catch (_) {}
      zPrefObsId = null;
      if (svcObserver && prefs && typeof prefs.removeObserver === "function") {
        for (const topic of observedTopics) {
          try { prefs.removeObserver(topic, svcObserver); } catch (_) {}
        }
      }
      observedTopics.length = 0;
      svcObserver = null;
    };

    const fire = () => {
      timerId = null;
      if (cleaned) return;
      if ((win && (isDeadObj(win) || win.closed)) || isAnchorDisposed()) {
        cleanup();
        return;
      }
      if (anchorEl && anchorEl.isConnected === false) return;
      try {
        onThemeChange(detectTheme(doc));
      } catch (_) {}
    };

    function schedule() {
      if (cleaned) return;
      if ((win && (isDeadObj(win) || win.closed)) || isAnchorDisposed()) {
        cleanup();
        return;
      }
      if (timerId != null) {
        try { clrTimer(timerId); } catch (_) {}
      }
      timerId = setTimer(fire, 20);
    }

    if (win && typeof win.matchMedia === "function") {
      try {
        mqlDark = win.matchMedia("(prefers-color-scheme: dark)");
        if (mqlDark && typeof mqlDark.addEventListener === "function") mqlDark.addEventListener("change", schedule);
      } catch (_) {}
    }
    if (win && typeof win.MutationObserver === "function" && doc.documentElement) {
      try {
        mo = new win.MutationObserver(schedule);
        mo.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-color-scheme", "data-theme", "data-user-theme", "data-aa-theme"] });
      } catch (_) {}
    }
    if (z && z.Prefs && typeof z.Prefs.registerObserver === "function") {
      try {
        zPrefObsId = z.Prefs.registerObserver("colorScheme", schedule);
      } catch (_) {}
    }
    if (prefs && typeof prefs.addObserver === "function") {
      svcObserver = { observe: schedule };
      for (const topic of ZOTERO_THEME_PREF_TOPICS) {
        try {
          prefs.addObserver(topic, svcObserver);
          observedTopics.push(topic);
        } catch (_) {}
      }
      if (!observedTopics.length) svcObserver = null;
    }
    if (win && typeof win === "object") {
      try {
        if (!win.__aaZoteroThemeWatchers || isDeadObj(win.__aaZoteroThemeWatchers)) {
          win.__aaZoteroThemeWatchers = new Set();
        }
        watcherRegistry = win.__aaZoteroThemeWatchers;
        watcherEntry = { cleanup, schedule, mqlDark, mo, svcObserver, zPrefObsId };
        watcherRegistry.add(watcherEntry);
      } catch (_) {}
    }
    bindSafeWindowTeardown(win, cleanup);
    return cleanup;
  }

  function getZoteroRef(win) {
    try {
      if (win && win.Zotero) return win.Zotero;
      if (win && win.wrappedJSObject && win.wrappedJSObject.Zotero) return win.wrappedJSObject.Zotero;
      if (win && win.arguments && win.arguments[0] && win.arguments[0].Zotero) return win.arguments[0].Zotero;
      if (win && win.opener && win.opener.Zotero) return win.opener.Zotero;
      if (typeof Zotero !== "undefined" && Zotero) return Zotero;
      if (typeof Components !== "undefined" && Components.classes && Components.classes["@zotero.org/Zotero;1"]) {
        const zSvc = Components.classes["@zotero.org/Zotero;1"].getService(Components.interfaces.nsISupports);
        if (zSvc && zSvc.wrappedJSObject) return zSvc.wrappedJSObject;
      }
    } catch (_) {}
    return null;
  }

  function collectZoteroPipelineTelemetry(core, z, originStageId) {
    const activeStageIds = [];
    for (const st of core.PIPELINE_STAGES) {
      const b = getZoteroStageBinding(z, st.id);
      if (b.installed) activeStageIds.push(st.id);
    }
    let paletteSlots = null;
    let objectiveCount = 0;
    try {
      if (z && z.TaxonomyTriage && z.TaxonomyTriage.api) {
        if (typeof z.TaxonomyTriage.api.resolveTaxonomy === "function") {
          const tax = z.TaxonomyTriage.api.resolveTaxonomy();
          if (tax && Array.isArray(tax.slots)) paletteSlots = tax.slots;
        }
        if (typeof z.TaxonomyTriage.api.getResearchProfiles === "function") {
          const profs = z.TaxonomyTriage.api.getResearchProfiles() || [];
          objectiveCount = profs.filter((p) => p && p.enabled !== false).length;
        }
      }
    } catch (_) {}
    return core.computePipelineCohesionSummary(activeStageIds, {
      paletteSlots,
      objectiveCount,
      zoteroOnline: Boolean(z),
      originStageId,
    });
  }

  function getZoteroStageBinding(z, stageId) {
    if (!z) return { kind: "unknown", installed: false, open: null };
    if (stageId === "l0") {
      const mod = z.LibrarySentinel;
      const openFn = mod && (mod.openWindow || mod.openWorkspace || mod.openSentinelWindow || mod.api?.openWorkspace);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.openWindow ? mod : (mod.api || mod), { parentWin: w }) : null };
    }
    if (stageId === "l1") {
      const mod = z.TaxonomyNotetaker;
      const openFn = mod && (mod.openTagTreeWindow || mod.api?.openTagTreeWindow || mod.api?.openDigestForCollectionOrLibrary || mod.openDigestWindow);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.api || mod, w) : null };
    }
    if (stageId === "l15") {
      const mod = z.QualitativeStudio;
      const openFn = mod && (mod.openWindow || mod.openQualitativeWindow || mod.openWorkspace || mod.api?.openWindow);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.openWindow ? mod : (mod.api || mod), { parentWin: w }) : null };
    }
    if (stageId === "l2") {
      const mod = z.TaxonomyTriage;
      const openFn = mod && (mod.api?.openCommandCenterWindow || mod.openCommandCenterWindow || mod.openCommandCenter || mod.api?.openCommandCenter);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.api || mod, { parentWin: w, tab: "cockpit" }) : null };
    }
    if (stageId === "l3") {
      const mod = z.TaxonomyConstellation;
      const openFn = mod && (mod.api?.openConstellationWindow || mod.openConstellationWindow || mod.openWindow);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.api || mod, { parentWin: w }) : null };
    }
    if (stageId === "l35") {
      const mod = z.EvidenceLoom;
      const openFn = mod && (mod.openWindow || mod.openLoomWindow || mod.openWorkspace || mod.api?.openWindow);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.openWindow ? mod : (mod.api || mod), { parentWin: w }) : null };
    }
    if (stageId === "l4") {
      const mod = z.CitationProvenance;
      const openFn = mod && (mod.api?.openAuditWindow || mod.openAuditWindow || mod.openWorkspace);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.api || mod, { parentWin: w }) : null };
    }
    if (stageId === "l5-ai") {
      const mod = z.AtelierOrganon;
      const openFn = mod && (mod.openWindow || mod.openWorkbenchWindow || mod.openWorkspace || mod.api?.openWorkbenchWindow);
      return { kind: "zotero", installed: Boolean(mod), open: openFn ? (w) => openFn.call(mod.openWindow ? mod : (mod.api || mod), { parentWin: w }) : null };
    }
    return { kind: "obsidian", installed: false, open: null };
  }

  function appendSafeSvg(doc, host, svgMarkup) {
    if (!doc || !host || !svgMarkup) return;
    const win = doc.defaultView;
    const Parser = (win && win.DOMParser) || (typeof DOMParser === "function" ? DOMParser : null);
    if (!Parser) return;
    try {
      const parsed = new Parser().parseFromString(svgMarkup, "image/svg+xml");
      const svgRoot = parsed && parsed.documentElement;
      if (svgRoot && svgRoot.nodeName && svgRoot.nodeName.toLowerCase() === "svg") {
        host.appendChild(doc.importNode(svgRoot, true));
      }
    } catch (_) {}
  }

  function renderAporiaEmblemSvg(theme, size) {
    const isLight = theme === "light";
    const sz = size || 14;
    const ring = isLight ? "#4F46E5" : "#6366F1";
    const spark = isLight ? "#7C3AED" : "#A78BFA";
    const apex = isLight ? "#6D28D9" : "#8B5CF6";
    const bar = isLight ? "#5B21B6" : "#7C3AED";
    const nodeStroke = isLight ? "#DDD6FE" : "#C4B5FD";
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="${sz}" height="${sz}" role="img" aria-label="Aporia Atelier">`,
      `<path d="M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2" fill="none" stroke="${ring}" stroke-width="1.75" stroke-linecap="round"/>`,
      `<circle cx="22.3" cy="5.7" r="1.5" fill="${spark}"/>`,
      `<path d="M 8.6 20.4 L 14 7.0 L 19.4 20.4" fill="none" stroke="${apex}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<line x1="10.6" y1="15.8" x2="17.4" y2="15.8" stroke="${bar}" stroke-width="1.45" stroke-linecap="round"/>`,
      `<circle cx="14" cy="15.8" r="1.75" fill="${bar}" stroke="${nodeStroke}" stroke-width="0.9"/>`,
      `</svg>`,
    ].join("");
  }

  const TONE_STAGE_PILL_TOKENS = {
    sentinel: {
      colorDark: "#34d399",
      colorLight: "#047857",
      bgDark: "rgba(52, 211, 153, 0.14)",
      bgLight: "#d1fae5",
      borderDark: "rgba(52, 211, 153, 0.46)",
      borderLight: "#6ee7b7",
    },
    notetaker: {
      colorDark: "#f59e0b",
      colorLight: "#b45309",
      bgDark: "rgba(245, 158, 11, 0.15)",
      bgLight: "#fef3c7",
      borderDark: "rgba(245, 158, 11, 0.46)",
      borderLight: "#fcd34d",
    },
    radar: {
      colorDark: "#2dd4bf",
      colorLight: "#0f766e",
      bgDark: "rgba(45, 212, 191, 0.14)",
      bgLight: "#ccfbf1",
      borderDark: "rgba(45, 212, 191, 0.46)",
      borderLight: "#5eead4",
    },
    doctor: {
      colorDark: "#34d399",
      colorLight: "#047857",
      bgDark: "rgba(52, 211, 153, 0.14)",
      bgLight: "#d1fae5",
      borderDark: "rgba(52, 211, 153, 0.46)",
      borderLight: "#6ee7b7",
    },
    organon: {
      colorDark: "#c084fc",
      colorLight: "#7e22ce",
      bgDark: "rgba(192, 132, 252, 0.15)",
      bgLight: "#f3e8ff",
      borderDark: "rgba(192, 132, 252, 0.46)",
      borderLight: "#d8b4fe",
    },
    provenance: {
      colorDark: "#fbbf24",
      colorLight: "#b45309",
      bgDark: "rgba(251, 191, 36, 0.15)",
      bgLight: "#fef3c7",
      borderDark: "rgba(251, 191, 36, 0.46)",
      borderLight: "#fcd34d",
    },
    constellation: {
      colorDark: "#a78bfa",
      colorLight: "#5b21b6",
      bgDark: "rgba(167, 139, 250, 0.15)",
      bgLight: "#ede9fe",
      borderDark: "rgba(167, 139, 250, 0.46)",
      borderLight: "#c4b5fd",
    },
    triage: {
      colorDark: "#38bdf8",
      colorLight: "#0369a1",
      bgDark: "rgba(56, 189, 248, 0.14)",
      bgLight: "#e0f2fe",
      borderDark: "rgba(56, 189, 248, 0.46)",
      borderLight: "#7dd3fc",
    },
    qual: {
      colorDark: "#e879f9",
      colorLight: "#a21caf",
      bgDark: "rgba(232, 121, 249, 0.14)",
      bgLight: "#fae8ff",
      borderDark: "rgba(232, 121, 249, 0.48)",
      borderLight: "#f0abfc",
    },
    loom: {
      colorDark: "#fb923c",
      colorLight: "#c2410c",
      bgDark: "rgba(251, 146, 60, 0.14)",
      bgLight: "#ffedd5",
      borderDark: "rgba(251, 146, 60, 0.48)",
      borderLight: "#fdba74",
    },
  };

  function applyStagePillColors(el, stage, isLight, tone) {
    const ov = tone && TONE_STAGE_PILL_TOKENS[String(tone).toLowerCase()];
    const tok = ov || stage;
    setCssVar(el, "--aa-stage-c-dark", tok.colorDark);
    setCssVar(el, "--aa-stage-bg-dark", tok.bgDark);
    setCssVar(el, "--aa-stage-bd-dark", tok.borderDark);
    setCssVar(el, "--aa-stage-c-light", tok.colorLight);
    setCssVar(el, "--aa-stage-bg-light", tok.bgLight);
    setCssVar(el, "--aa-stage-bd-light", tok.borderLight);
    setCssVar(el, "--aa-stage-c", isLight ? tok.colorLight : tok.colorDark);
    setCssVar(el, "--aa-stage-bg", isLight ? tok.bgLight : tok.bgDark);
    setCssVar(el, "--aa-stage-bd", isLight ? tok.borderLight : tok.borderDark);
  }

  const ZOTERO_PIPELINE_CSS_REV = "22";

  function ensureZoteroPipelineStylesheet(doc, opts) {
    if (!doc) return;
    try {
      bindUnifiedZoteroOrbsInDoc(doc, doc.defaultView);
    } catch (_) {}
    try {
      const existingDyn = typeof doc.getElementById === "function" ? doc.getElementById("aa-zpipe-dyn-css") : null;
      if (existingDyn && existingDyn.getAttribute("data-aa-rev") === ZOTERO_PIPELINE_CSS_REV) {
        return;
      }
      const staticLink =
        !existingDyn && typeof doc.querySelector === "function"
          ? doc.querySelector('link[href*="pipeline-guide-zotero.css"]:not(#aa-zpipe-dyn-css)')
          : null;
      if (staticLink) {
        const staticHref = String(staticLink.getAttribute("href") || "");
        if (staticHref.includes(`rev=${ZOTERO_PIPELINE_CSS_REV}`)) {
          return;
        }
      }
      const o = opts && typeof opts === "object" ? opts : {};
      let href = o.cssUri || (staticLink ? String(staticLink.getAttribute("href") || "") : "");
      if (!href) {
        const win = doc.defaultView;
        const z = getZoteroRef(win);
        if (z && z.TaxonomyTriage) href = "chrome://taxonomy-triage/content/pipeline-guide-zotero.css";
        else if (z && z.LibrarySentinel) href = "chrome://library-sentinel/content/pipeline-guide-zotero.css";
        else if (z && z.TaxonomyNotetaker) href = "chrome://taxonomy-notetaker/content/pipeline-guide-zotero.css";
        else if (z && z.QualitativeStudio) href = "chrome://qualitative-studio/content/pipeline-guide-zotero.css";
        else if (z && z.TaxonomyConstellation) href = "chrome://taxonomy-constellation/content/pipeline-guide-zotero.css";
        else if (z && z.EvidenceLoom) href = "chrome://evidence-loom/content/pipeline-guide-zotero.css";
        else if (z && z.CitationProvenance) href = "chrome://citation-provenance/content/pipeline-guide-zotero.css";
        else if (z && z.AtelierOrganon) href = "chrome://atelier-organon/content/pipeline-guide-zotero.css";
        else href = "chrome://taxonomy-triage/content/pipeline-guide-zotero.css";
      }
      const cleanHref = href.split("?")[0];
      const versionedHref = `${cleanHref}?rev=${ZOTERO_PIPELINE_CSS_REV}`;
      if (existingDyn) {
        existingDyn.setAttribute("data-aa-rev", ZOTERO_PIPELINE_CSS_REV);
        existingDyn.setAttribute("href", versionedHref);
        return;
      }
      const target = doc.head || doc.documentElement;
      if (!target || typeof doc.createElementNS !== "function") return;
      const link = doc.createElementNS(XHTML_NS, "link");
      link.setAttribute("id", "aa-zpipe-dyn-css");
      link.setAttribute("rel", "stylesheet");
      link.setAttribute("data-aa-rev", ZOTERO_PIPELINE_CSS_REV);
      link.setAttribute("href", versionedHref);
      target.appendChild(link);
    } catch (_) {}
  }

  const ZOTERO_BACKDROP_SELECTOR = "#aa-zchart-lightbox-backdrop, .aa-zchart-backdrop, #aa-zdoc-lightbox-backdrop, #aa-zcomp-backdrop, #aa-zcart-backdrop, #aa-zsguide-backdrop, #aa-zpipe-backdrop, #aa-zchron-guide-backdrop, #aa-zdoc-backdrop";

  function getTopmostZoteroBackdrop(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") return null;
    const nodes = Array.from(doc.querySelectorAll(ZOTERO_BACKDROP_SELECTOR)).filter((el) => el && el.isConnected !== false);
    if (!nodes.length) return null;
    let top = nodes[0];
    let topZ = Number(top.style && top.style.zIndex) || 0;
    for (let i = 1; i < nodes.length; i++) {
      const zIdx = Number(nodes[i].style && nodes[i].style.zIndex) || 0;
      if (zIdx >= topZ) {
        top = nodes[i];
        topZ = zIdx;
      }
    }
    return top;
  }

  function nextZoteroBackdropZIndex(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") return 100000;
    let maxZ = 99999;
    doc.querySelectorAll(ZOTERO_BACKDROP_SELECTOR).forEach((el) => {
      const zIdx = Number(el.style && el.style.zIndex) || 0;
      if (zIdx > maxZ) maxZ = zIdx;
    });
    return maxZ + 1;
  }

  function appendFormattedInlineCode(doc, parent, text) {
    const str = String(text == null ? "" : text);
    const re = /`([^`]+)`/g;
    let lastIdx = 0;
    let m;
    while ((m = re.exec(str)) !== null) {
      if (m.index > lastIdx) {
        parent.appendChild(doc.createTextNode(str.slice(lastIdx, m.index)));
      }
      parent.appendChild(h(doc, "code", "aa-zdoc-code", m[1]));
      lastIdx = m.index + m[0].length;
    }
    if (lastIdx < str.length) {
      parent.appendChild(doc.createTextNode(str.slice(lastIdx)));
    }
  }

  function dataUrlToUint8Array(dataUrl) {
    const raw = String(dataUrl || "");
    const commaIdx = raw.indexOf(",");
    const b64 = commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw;
    if (!b64) return new Uint8Array(0);
    try {
      const binStr = typeof atob === "function" ? atob(b64) : "";
      const out = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) out[i] = binStr.charCodeAt(i);
      return out;
    } catch (_) {
      return new Uint8Array(0);
    }
  }

  function resolveZoteroXpcom(win) {
    const CcRef =
      typeof Cc !== "undefined"
        ? Cc
        : (win && win.Cc) ||
          (typeof Components !== "undefined" && Components.classes) ||
          (win && win.Components && win.Components.classes) ||
          null;
    const CiRef =
      typeof Ci !== "undefined"
        ? Ci
        : (win && win.Ci) ||
          (typeof Components !== "undefined" && Components.interfaces) ||
          (win && win.Components && win.Components.interfaces) ||
          null;
    return { CcRef, CiRef };
  }

  function initZoteroFilePicker(fpOrWin, winOrTitle, titleOrMode, maybeMode) {
    if (fpOrWin && typeof fpOrWin.init === "function") {
      try {
        fpOrWin.init((winOrTitle && winOrTitle.browsingContext) || winOrTitle, titleOrMode, maybeMode);
      } catch (_) {
        fpOrWin.init(winOrTitle, titleOrMode, maybeMode);
      }
      return { fp: fpOrWin, nsIFP: fpOrWin };
    }
    const targetWin = fpOrWin;
    const { CcRef, CiRef } = resolveZoteroXpcom(targetWin);
    if (!CcRef || !CiRef || !CcRef["@mozilla.org/filepicker;1"]) {
      throw new Error("XPCOM nsIFilePicker unavailable");
    }
    const nsIFP = CiRef.nsIFilePicker;
    const fp = CcRef["@mozilla.org/filepicker;1"].createInstance(nsIFP);
    const modeVal = typeof titleOrMode === "string" && nsIFP[titleOrMode] !== undefined ? nsIFP[titleOrMode] : titleOrMode;
    try {
      fp.init((targetWin && targetWin.browsingContext) || targetWin, winOrTitle, modeVal);
    } catch (_) {
      fp.init(targetWin, winOrTitle, modeVal);
    }
    return { fp, nsIFP };
  }

  function resolveZoteroIoUtils(win) {
    if (typeof IOUtils !== "undefined" && IOUtils) return IOUtils;
    if (win && win.IOUtils) return win.IOUtils;
    try {
      if (win && win.opener && !win.opener.closed && win.opener.IOUtils) return win.opener.IOUtils;
    } catch (_) {}
    const z = getZoteroRef(win);
    const mw = z && typeof z.getMainWindow === "function" ? z.getMainWindow() : null;
    if (mw && mw.IOUtils) return mw.IOUtils;
    return null;
  }

  async function promptAndWriteZoteroSaveFile(win, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const z = getZoteroRef(win);
    const hostWin = win || (z && typeof z.getMainWindow === "function" ? z.getMainWindow() : null);
    const title = String(o.title || "Save File");
    const defaultName = String(o.defaultName || "export.dat");
    const defaultExt = String(o.defaultExt || "").replace(/^\./, "");
    const filterLabel = String(o.filterLabel || "");
    const filterMask = String(o.filterMask || "");
    const payload = o.payload;
    const isText = typeof payload === "string";

    let chosenPath = "";
    let chosenFileObj = null;
    let pickerUsed = false;

    try {
      const { CcRef, CiRef } = resolveZoteroXpcom(hostWin);
      if (CcRef && CiRef && CcRef["@mozilla.org/filepicker;1"]) {
        const nsIFP = CiRef.nsIFilePicker;
        const fp = CcRef["@mozilla.org/filepicker;1"].createInstance(nsIFP);
        initZoteroFilePicker(fp, hostWin, title, nsIFP.modeSave);
        fp.defaultString = defaultName;
        if (defaultExt) fp.defaultExtension = defaultExt;
        if (filterLabel && filterMask && typeof fp.appendFilter === "function") {
          fp.appendFilter(filterLabel, filterMask);
        }
        const rv = await new Promise((resolve) => fp.open(resolve));
        pickerUsed = true;
        if (rv === nsIFP.returnCancel || !fp.file) {
          return { ok: false, cancelled: true, path: "" };
        }
        chosenFileObj = fp.file;
        chosenPath = String(fp.file.path || "");
      }
    } catch (_) {}

    if (!pickerUsed) {
      try {
        const cu = (typeof ChromeUtils !== "undefined" && ChromeUtils) || (hostWin && hostWin.ChromeUtils) || null;
        if (cu && typeof cu.importESModule === "function") {
          const mod = cu.importESModule("chrome://zotero/content/modules/filePicker.mjs");
          const FP = mod && mod.FilePicker;
          if (typeof FP === "function") {
            const fp = new FP();
            fp.init(hostWin, title, fp.modeSave);
            fp.defaultString = defaultName;
            if (defaultExt) fp.defaultExtension = defaultExt;
            if (filterLabel && filterMask && typeof fp.appendFilter === "function") {
              fp.appendFilter(filterLabel, filterMask);
            }
            const rv = await fp.show();
            pickerUsed = true;
            if (rv === fp.returnCancel || !fp.file) {
              return { ok: false, cancelled: true, path: "" };
            }
            chosenPath = typeof fp.file === "string" ? fp.file : String((fp.file && fp.file.path) || "");
          }
        }
      } catch (err) {
        return { ok: false, cancelled: false, error: String((err && err.message) || err) };
      }
    }

    if (!chosenPath) {
      return { ok: false, cancelled: false, error: "File picker unavailable in this Zotero window." };
    }

    try {
      const ioRef = resolveZoteroIoUtils(hostWin);
      if (ioRef) {
        if (isText && typeof ioRef.writeUTF8 === "function") {
          await ioRef.writeUTF8(chosenPath, payload);
          return { ok: true, path: chosenPath };
        }
        if (typeof ioRef.write === "function") {
          const bytes = isText ? new TextEncoder().encode(payload) : payload;
          await ioRef.write(chosenPath, bytes);
          return { ok: true, path: chosenPath };
        }
      }
      if (z && z.File && typeof z.File.putContentsAsync === "function") {
        await z.File.putContentsAsync(chosenFileObj || chosenPath, payload);
        return { ok: true, path: chosenPath };
      }
      return { ok: false, error: "Zotero file writer (IOUtils / Zotero.File) unavailable." };
    } catch (writeErr) {
      return { ok: false, error: String((writeErr && writeErr.message) || writeErr) };
    }
  }

  const ZOTERO_MAX_CART_BYTES = 12 * 1024 * 1024;
  const ZOTERO_ALLOWED_RASTER_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
  const ZOTERO_RASTER_DATA_URL_RE = /^data:image\/(?:png|jpeg|webp|gif);base64,/i;
  const ZOTERO_BLOCKED_IRB_RE = /(?:^|[\\/._-]+)(?:irb(?:[_-]?key)?[_-]?local[_-]?only|irb[_-]?key|pseudonym(?:s|[_-]?map|[_-]?key)?|participant[_-]?(?:master[_-]?)?(?:key|roster|map)|consent[_-]?(?:key|log|roster)|deident(?:ification)?[_-]?map)(?:$|[\\/._-])|pseudonyms\.json/i;
  const ZOTERO_PRIVACY_VEIL_SELECTORS = [
    "input",
    "textarea",
    "select",
    "menulist",
    "treechildren",
    "richlistbox",
    "#zotero-items-tree",
    "#zotero-item-pane-content",
    "#zotero-collections-tree",
    "#zotero-tag-selector-container",
    ".virtualized-table-body",
    ".aa-uhead-sub",
    ".aa-uhead-byline",
    ".tpt-brow-title",
    ".tpt-brow-sub",
    ".tpt-brow-detail",
    ".tpt-brow-meta",
    ".batch-obj-label",
    ".tpt-batch-obj-label",
    ".tpt-batch-subtitle",
    ".tpt-batch-scope",
    ".tpt-milestone-path",
    ".tpt-milestone-aphorism-text",
    ".tpt-note-sample-box",
    ".tpt-note-sample-text",
    ".tpt-cc-item-name",
    ".tpt-cc-meta-cell",
    ".tpt-cc-diff-before",
    ".tpt-cc-diff-after",
    ".tpt-cc-editable-text",
    ".tpt-cc-editable-desc",
    ".tpt-cc-item-desc",
    ".tpt-cc-item-meta-line",
    ".tpt-cc-cart-item-title",
    ".tpt-cc-cart-item-sub",
    ".tpt-cc-handyman-item-title",
    ".tpt-cc-handyman-diff-line",
    ".tpt-cc-folder-banner-info",
    ".tpt-cc-rubric-pre",
    ".tpt-cc-transfer-row",
    ".tpt-cc-transfer-title",
    ".tpt-cc-transfer-sub",
    ".tpt-cc-zip-file",
    ".tpt-cc-table tbody td",
    ".tpt-cc-sub-item-name",
    ".tpt-cc-sub-meta-cell",
    ".tpt-cc-pack-title",
    ".tpt-cc-pack-sub",
    ".tpt-cc-qp-file",
    "[data-chronicle-sync-pill]",
    "[data-chronicle-card]",
    "[data-chronicle-level]",
    ".tpt-cc-run-card",
    ".tpt-cc-run-row",
    ".tpt-cc-run-thesis",
    ".tpt-cc-status-banner",
    ".tpt-cc-status-banner-msg",
    ".tpt-cc-callout",
    ".tpt-cc-card-title",
    ".tpt-cc-card h3",
    ".tpt-pick-title",
    ".tpt-pick-meta",
    ".tpt-picker-target-badge",
    ".tpt-target-badge",
    ".tpt-quotes",
    ".tpt-obj-item",
    ".tpt-skipped-list",
    ".tpt-source-chip",
    ".tpt-profile-sources",
    ".tpt-profile-sublabel",
    ".tpt-zradar-sub",
    ".tpt-zradar-badge.is-mono",
    ".tpt-zradar-obj-name",
    ".tpt-zradar-drawer",
    ".tpt-zradar-micro",
    ".tpt-zradar-mquote",
    ".tpt-zradar-brief-row",
    ".tpt-zradar-qitem",
    ".tnt-dig-item",
    ".tnt-dig-text",
    ".tnt-dig-comment",
    ".tnt-dig-cite-pill",
    ".tnt-dig-meta",
    ".tnt-dig-preview",
    ".tnt-dig-sources",
    ".tnt-tt-label",
    ".tnt-tt-card-title",
    ".tnt-tt-sub",
    ".tnt-tt-tag-chip",
    ".tnt-tt-crumb-chip",
    ".tct-quote-card",
    ".tct-quote-text",
    ".tct-quote-meta",
    ".tct-canvas",
    ".tct-scope-trigger-text",
    ".tct-group-banner-label",
    ".tct-drawer-title",
    ".tct-milestone-path",
    ".tct-milestone-text",
    ".tct-clickable-row",
    ".tct-contrast-strip",
    ".tct-caveat-box",
    ".tct-bases-paper-link",
    ".tct-bases-paper-sub",
    ".tct-bases-excerpt-btn",
    ".tct-bases-quote-card",
    ".zcp-title-wrap",
    ".zcp-diff-del",
    ".zcp-diff-ins",
    ".zcp-table tbody td",
    ".zcp-evidence-drawer",
    ".zcp-drawer-body",
    ".zcp-evidence-box",
    ".zcp-pre",
    ".zcp-status-banner",
    ".zcp-pane-sub",
    ".zcp-pane-console",
    ".zcp-pane-diff-card",
    ".zcp-pane-diff-body",
    ".zls-diff-old",
    ".zls-diff-new",
    ".zls-title:not(.aa-uhead-title)",
    ".zls-sub",
    ".zls-chip",
    ".zls-pane-sub",
    ".zls-pane-lamp-val",
    ".zls-pane-fault",
    ".zls-pane-console-val",
    ".zao-tag-card",
    ".zao-transcript",
    ".zao-turn",
    ".zao-md",
    ".zao-preview-box",
    ".zao-block-card",
    ".zao-bp-item",
    ".zao-chip",
    ".zao-tag-lbl",
    ".zao-sub",
    ".zao-pane-sub",
    ".zao-pane-input",
    ".zls-score",
    ".zcp-status",
    ".zao-status",
    ".zao-thread-row",
    ".tct-brand-pill",
    ".aa-zavio-sel-val",
    ".aa-zavio-popover",
  ].join(", ");

  function hasValidZoteroRasterMagic(bytes) {
    if (!bytes || bytes.length < 4) return false;
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true;
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return true;
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    ) {
      return true;
    }
    return false;
  }

  function isValidZoteroRasterDataUrl(dataUrl) {
    const s = String(dataUrl || "");
    if (!ZOTERO_RASTER_DATA_URL_RE.test(s)) return false;
    const idx = s.indexOf(",");
    if (idx < 0) return false;
    const headB64 = s.slice(idx + 1, idx + 25).replace(/\s+/g, "");
    if (!headB64 || typeof atob !== "function") return true;
    try {
      const pad = headB64.length - (headB64.length % 4);
      if (pad < 4) return false;
      const bin = atob(headB64.slice(0, pad));
      const b = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return hasValidZoteroRasterMagic(b);
    } catch (_) {
      return false;
    }
  }

  function isBlockedZoteroIrbFile(f) {
    if (!f || typeof f !== "object") return false;
    const composite = [f.name, f.path, f.webkitRelativePath, f.mozFullPath].filter(Boolean).join(" ");
    return Boolean(composite && ZOTERO_BLOCKED_IRB_RE.test(composite));
  }

  function isEditableZoteroTarget(tgt) {
    if (!tgt || typeof tgt !== "object") return false;
    const tag = String(tgt.tagName || "").toUpperCase();
    if (tag === "TEXTAREA") return true;
    if (tag === "INPUT") {
      const t = String(tgt.type || "text").toLowerCase();
      return !["checkbox", "radio", "range", "file", "button", "submit", "reset", "color", "hidden"].includes(t);
    }
    return Boolean(tgt.isContentEditable);
  }

  async function saveZoteroImageEntry(doc, win, item) {
    const dataUrl = item && (item.redactedDataUrl || item.origDataUrl);
    if (!dataUrl) return { saved: false };
    const baseName = String((item && item.filename) || "redacted_capture.png").replace(/[^a-zA-Z0-9._-]/g, "_");
    const pngName = /\.png$/i.test(baseName) ? baseName : baseName.replace(/\.[^.]+$/, "") + ".png";
    const bytes = dataUrlToUint8Array(dataUrl);
    try {
      const { CcRef, CiRef } = resolveZoteroXpcom(win);
      const ioRef = typeof IOUtils !== "undefined" ? IOUtils : (win && win.IOUtils);
      if (CcRef && CiRef && ioRef && typeof ioRef.write === "function" && win && bytes.length > 0) {
        const fp = CcRef["@mozilla.org/filepicker;1"].createInstance(CiRef.nsIFilePicker);
        initZoteroFilePicker(fp, win, "Save Redacted Screenshot (.png)", fp.modeSave);
        fp.defaultString = pngName;
        fp.appendFilter("PNG Image (*.png)", "*.png");
        fp.appendFilters(fp.filterAll);
        const rv = await new Promise((resolve) => fp.open(resolve));
        if (rv === fp.returnCancel) return { saved: false, cancelled: true };
        if ((rv === fp.returnOK || rv === fp.returnReplace) && fp.file && fp.file.path) {
          await ioRef.write(fp.file.path, bytes);
          return { saved: true, method: "filepicker", path: fp.file.path, filename: fp.file.leafName || pngName };
        }
      }
    } catch (_) {}
    try {
      const URLRef = (win && win.URL) || (typeof URL !== "undefined" ? URL : null);
      const BlobRef = (win && win.Blob) || (typeof Blob !== "undefined" ? Blob : null);
      let href = dataUrl;
      let revokeUrl = "";
      try {
        if (URLRef && typeof URLRef.createObjectURL === "function" && BlobRef && bytes.length > 0) {
          const blob = new BlobRef([bytes], { type: "image/png" });
          revokeUrl = URLRef.createObjectURL(blob);
          if (revokeUrl) href = revokeUrl;
        }
      } catch (_) {}
      const a = h(doc, "a", "");
      a.setAttribute("href", href);
      a.setAttribute("download", pngName);
      a.style.display = "none";
      const target = doc.body || doc.documentElement;
      if (target) {
        target.appendChild(a);
        a.click();
        if (a.parentNode) a.parentNode.removeChild(a);
      }
      if (revokeUrl && URLRef && typeof URLRef.revokeObjectURL === "function") {
        const timerFn = (win && win.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
        if (timerFn) timerFn(() => { try { URLRef.revokeObjectURL(revokeUrl); } catch (_) {} }, 1500);
      }
      return { saved: true, method: "download", filename: pngName };
    } catch (_) {}
    return { saved: false };
  }

  async function copyZoteroPngToClipboard(win, dataUrl) {
    if (!dataUrl) return false;
    const bytes = dataUrlToUint8Array(dataUrl);
    if (!bytes.length) return false;
    try {
      const ClipItem = (win && win.ClipboardItem) || (typeof ClipboardItem === "function" ? ClipboardItem : null);
      const BlobRef = (win && win.Blob) || (typeof Blob === "function" ? Blob : null);
      if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.write === "function" && ClipItem && BlobRef) {
        const blob = new BlobRef([bytes], { type: "image/png" });
        await win.navigator.clipboard.write([new ClipItem({ "image/png": blob })]);
        return true;
      }
    } catch (_) {}
    try {
      const { CcRef, CiRef } = resolveZoteroXpcom(win);
      if (CcRef && CiRef && CcRef["@mozilla.org/widget/transferable;1"] && CcRef["@mozilla.org/widget/clipboard;1"] && CcRef["@mozilla.org/image/tools;1"]) {
        const imgTools = CcRef["@mozilla.org/image/tools;1"].getService(CiRef.imgITools);
        if (imgTools && typeof imgTools.decodeImageFromArrayBuffer === "function") {
          const imgContainer = imgTools.decodeImageFromArrayBuffer(
            bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
            "image/png"
          );
          if (imgContainer) {
            const trans = CcRef["@mozilla.org/widget/transferable;1"].createInstance(CiRef.nsITransferable);
            if (typeof trans.init === "function") trans.init(null);
            trans.addDataFlavor("image/png");
            trans.setTransferData("image/png", imgContainer);
            const clip = CcRef["@mozilla.org/widget/clipboard;1"].getService(CiRef.nsIClipboard);
            clip.setData(trans, null, CiRef.nsIClipboard.kGlobalClipboard);
            return true;
          }
        }
      }
    } catch (_) {}
    return false;
  }

  function uint8ToBase64(bytes) {
    if (!bytes || !bytes.length || typeof btoa !== "function") return "";
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  async function readZoteroPngFromClipboard(win) {
    try {
      if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.read === "function" && typeof FileReader === "function") {
        const items = await win.navigator.clipboard.read();
        for (const ci of Array.from(items || [])) {
          const imgType = (ci && Array.isArray(ci.types) ? ci.types : []).find((t) =>
            ZOTERO_ALLOWED_RASTER_MIMES.has(String(t || "").toLowerCase())
          );
          if (imgType && typeof ci.getType === "function") {
            const blob = await ci.getType(imgType);
            if (blob) {
              if (typeof blob.size === "number" && blob.size > ZOTERO_MAX_CART_BYTES) return "";
              const url = await new Promise((resolve) => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result || ""));
                r.onerror = () => resolve("");
                r.readAsDataURL(blob);
              });
              if (url && isValidZoteroRasterDataUrl(url)) return url;
            }
          }
        }
      }
    } catch (_) {}
    try {
      const { CcRef, CiRef } = resolveZoteroXpcom(win);
      if (CcRef && CiRef && CcRef["@mozilla.org/widget/clipboard;1"] && CcRef["@mozilla.org/widget/transferable;1"]) {
        const clip = CcRef["@mozilla.org/widget/clipboard;1"].getService(CiRef.nsIClipboard);
        const hasFlavor = (flavor) => {
          if (typeof clip.hasDataMatchingFlavors !== "function") return true;
          try {
            if (clip.hasDataMatchingFlavors.length === 3) {
              return Boolean(clip.hasDataMatchingFlavors([flavor], 1, CiRef.nsIClipboard.kGlobalClipboard));
            }
            return Boolean(clip.hasDataMatchingFlavors([flavor], CiRef.nsIClipboard.kGlobalClipboard));
          } catch (_) {
            try {
              return Boolean(clip.hasDataMatchingFlavors([flavor], 1, CiRef.nsIClipboard.kGlobalClipboard));
            } catch (_2) {
              return false;
            }
          }
        };
        for (const flavor of ["image/png", "image/jpeg"]) {
          if (!hasFlavor(flavor)) continue;
          const trans = CcRef["@mozilla.org/widget/transferable;1"].createInstance(CiRef.nsITransferable);
          if (typeof trans.init === "function") trans.init(null);
          trans.addDataFlavor(flavor);
          clip.getData(trans, CiRef.nsIClipboard.kGlobalClipboard);
          const dataObj = {};
          trans.getTransferData(flavor, dataObj);
          let stream = dataObj.value;
          // Unwrap nsISupportsInterfacePointer (GTK/Wayland/Windows XPCOM clipboards)
          if (stream) {
            if (CiRef.nsISupportsInterfacePointer && stream instanceof CiRef.nsISupportsInterfacePointer) {
              stream = stream.data;
            } else if (CiRef.nsISupportsInterfacePointer && typeof stream.QueryInterface === "function") {
              try {
                const ptr = stream.QueryInterface(CiRef.nsISupportsInterfacePointer);
                if (ptr && ptr.data) stream = ptr.data;
              } catch (_) {}
            }
          }
          let outMime = flavor;
          if (stream && CiRef.imgIContainer && stream instanceof CiRef.imgIContainer && CcRef["@mozilla.org/image/tools;1"]) {
            const imgTools = CcRef["@mozilla.org/image/tools;1"].getService(CiRef.imgITools);
            stream = imgTools.encodeImage(stream, "image/png");
            outMime = "image/png";
          }
          if (stream && CiRef.nsIInputStream && CcRef["@mozilla.org/binaryinputstream;1"]) {
            let inStream = null;
            let binStream = null;
            try {
              inStream = typeof stream.QueryInterface === "function" ? stream.QueryInterface(CiRef.nsIInputStream) : stream;
              binStream = CcRef["@mozilla.org/binaryinputstream;1"].createInstance(CiRef.nsIBinaryInputStream);
              binStream.setInputStream(inStream);
              const chunks = [];
              let total = 0;
              let exceeded = false;
              while (true) {
                const avail = typeof binStream.available === "function" ? binStream.available() : 0;
                if (avail <= 0) break;
                const toRead = Math.min(avail, 262144);
                if (total + toRead > ZOTERO_MAX_CART_BYTES) {
                  exceeded = true;
                  break;
                }
                const arr = binStream.readByteArray(toRead);
                const u8 = new Uint8Array(arr);
                if (!u8.length) break;
                total += u8.length;
                if (total > ZOTERO_MAX_CART_BYTES) {
                  exceeded = true;
                  break;
                }
                chunks.push(u8);
              }
              if (!exceeded && total > 0) {
                const merged = new Uint8Array(total);
                let off = 0;
                for (let ci = 0; ci < chunks.length; ci++) {
                  merged.set(chunks[ci], off);
                  off += chunks[ci].length;
                }
                if (hasValidZoteroRasterMagic(merged)) {
                  const b64 = uint8ToBase64(merged);
                  if (b64) return `data:${outMime};base64,${b64}`;
                }
              }
            } finally {
              try { if (binStream && typeof binStream.close === "function") binStream.close(); } catch (_) {}
              try { if (inStream && typeof inStream.close === "function") inStream.close(); } catch (_) {}
            }
          }
        }
      }
    } catch (_) {}
    return "";
  }

  function collectZoteroSensitiveDomHints(doc, win) {
    try {
      if (!doc || typeof doc.querySelectorAll !== "function") return [];
      const vw = Math.max(1, (win && win.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 0);
      const vh = Math.max(1, (win && win.innerHeight) || (doc.documentElement && doc.documentElement.clientHeight) || 0);
      if (vw < 40 || vh < 40) return [];
      const selectors = [
        "input:not([type='checkbox']):not([type='radio']):not([type='file']):not([type='hidden'])",
        "textarea",
        ".tpt-brow-title",
        ".tpt-brow-sub",
        ".batch-obj-label",
        ".tpt-batch-obj-label",
        ".tpt-cc-item-name",
        ".tpt-pick-title",
        ".tpt-quotes",
        ".tpt-source-chip",
        ".tnt-dig-text",
        ".tnt-tt-label",
        ".tnt-tt-card-title",
        ".tct-quote-text",
        ".zcp-table tbody td",
        ".zcp-pre",
        ".zls-sub",
        ".zao-turn",
        ".zao-md",
        ".tpt-cc-transfer-row",
        ".tpt-cc-table tbody td",
        ".tpt-cc-status-banner",
        "[data-chronicle-sync-pill]",
        "[data-chronicle-card]",
        "#zotero-items-tree .row",
        ".virtualized-table-body .row",
      ].join(", ");
      const out = [];
      const nodes = doc.querySelectorAll(selectors);
      for (let i = 0; i < nodes.length && out.length < 24; i++) {
        const n = nodes[i];
        if (!n || typeof n.getBoundingClientRect !== "function") continue;
        if (typeof n.closest === "function" && n.closest("#aa-zcart-backdrop, #aa-zdoc-backdrop")) continue;
        const b = n.getBoundingClientRect();
        if (!b || b.width < 18 || b.height < 8) continue;
        if (b.bottom <= 0 || b.right <= 0 || b.top >= vh || b.left >= vw) continue;
        const x0 = Math.max(0, b.left) / vw;
        const y0 = Math.max(0, b.top) / vh;
        const w = Math.min(vw, b.right) / vw - x0;
        const h = Math.min(vh, b.bottom) / vh - y0;
        if (w >= 0.02 && h >= 0.008 && !(w > 0.94 && h > 0.5)) {
          out.push({ x: x0, y: y0, w, h, kind: "dom-data" });
        }
      }
      return out;
    } catch (_) {
      return [];
    }
  }

  async function captureZoteroBlurredWindowPng(doc, win, sourcePluginName) {
    try {
      if (!doc || !win) return null;
      const w = Math.max(320, Math.round(win.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 0));
      const hPx = Math.max(220, Math.round(win.innerHeight || (doc.documentElement && doc.documentElement.clientHeight) || 0));
      const sx = Math.round(Number(win.scrollX) || 0);
      const sy = Math.round(Number(win.scrollY) || 0);
      const dpr = Math.min(2, Math.max(1, Number(win.devicePixelRatio) || 1));
      const smartHintRects = collectZoteroSensitiveDomHints(doc, win);
      const cvs = h(doc, "canvas", "");
      cvs.width = Math.round(w * dpr);
      cvs.height = Math.round(hPx * dpr);
      const ctx = cvs.getContext("2d");
      const hasDrawWindow = Boolean(ctx && typeof ctx.drawWindow === "function");
      const winGlobal = win.browsingContext && win.browsingContext.currentWindowGlobal;
      const hasDrawSnapshot = Boolean(ctx && winGlobal && typeof winGlobal.drawSnapshot === "function");
      if (!hasDrawWindow && !hasDrawSnapshot) return null;

      const rootEl = doc.documentElement || doc.body;
      const hadVeilClass = Boolean(rootEl && rootEl.classList && rootEl.classList.contains("aa-zotero-privacy-veil-active"));
      if (rootEl && rootEl.classList && typeof rootEl.classList.add === "function") {
        rootEl.classList.add("aa-zotero-privacy-veil-active");
      }
      const blurred = [];
      const pushBlur = (el) => {
        if (!el || !el.style) return;
        if (typeof el.closest === "function" && el.closest("#aa-zcart-backdrop, #aa-zdoc-backdrop")) return;
        blurred.push([el, el.style.filter]);
        el.style.filter = "blur(8px)";
      };
      if (typeof doc.querySelectorAll === "function") {
        doc.querySelectorAll(ZOTERO_PRIVACY_VEIL_SELECTORS).forEach(pushBlur);
        const extraHostSelectors = [
          ".tabs .tab:not(:first-child)",
          ".tab-bar-container .tab:not(:first-child)",
          "#zotero-tab-toolbar .tab:not(:first-child)",
          "#titlebar .tab:not([data-type='library']):not(:first-child)",
          "#zotero-tab-deck browser",
          "#zotero-tab-deck iframe",
          ".reader",
          "#zotero-context-pane",
          "#zotero-note-editor",
          ".ProseMirror",
          ".primary-editor",
          ".editor-core",
          ".tags-box",
          ".related-box",
          ".tpt-cc-card svg",
        ].join(", ");
        try {
          doc.querySelectorAll(extraHostSelectors).forEach(pushBlur);
        } catch (_) {}
      }
      try {
        const z = getZoteroRef(win);
        const readers = (z && z.Reader && Array.isArray(z.Reader._readers) ? z.Reader._readers : []);
        for (const r of readers) {
          const rDoc = r && r._iframeWindow && !r._iframeWindow.closed && r._iframeWindow.document;
          if (!rDoc || typeof rDoc.querySelectorAll !== "function") continue;
          rDoc.querySelectorAll("#viewerContainer, #sidebarContainer, .pdfViewer, .page, .annotations, #tnt-reflow-drawer, .popup, .ProseMirror, .primary-editor").forEach((el) => {
            if (!el || !el.style) return;
            blurred.push([el, el.style.filter]);
            el.style.filter = "blur(10px)";
          });
        }
        const editors = (z && z.Notes && Array.isArray(z.Notes._editorInstances) ? z.Notes._editorInstances : []);
        for (const ed of editors) {
          const eDoc = ed && ed._iframeWindow && !ed._iframeWindow.closed && ed._iframeWindow.document;
          if (!eDoc || typeof eDoc.querySelectorAll !== "function") continue;
          eDoc.querySelectorAll(".ProseMirror, .primary-editor, .editor-core, .tags-box, .related-box").forEach((el) => {
            if (!el || !el.style) return;
            blurred.push([el, el.style.filter]);
            el.style.filter = "blur(9px)";
          });
        }
      } catch (_) {}
      let dataUrl = "";
      try {
        if (hasDrawWindow) {
          if (typeof ctx.save === "function") ctx.save();
          if (dpr !== 1 && typeof ctx.scale === "function") ctx.scale(dpr, dpr);
          ctx.drawWindow(win, sx, sy, w, hPx, "rgb(14,18,26)");
          if (typeof ctx.restore === "function") ctx.restore();
          dataUrl = cvs.toDataURL("image/png");
        } else if (hasDrawSnapshot) {
          const RectCtor = (win && win.DOMRect) || (typeof DOMRect === "function" ? DOMRect : null);
          const rectArg = RectCtor ? new RectCtor(sx, sy, w, hPx) : { x: sx, y: sy, width: w, height: hPx };
          const bmp = await winGlobal.drawSnapshot(rectArg, dpr, "rgb(14,18,26)");
          if (bmp) {
            ctx.drawImage(bmp, 0, 0, cvs.width, cvs.height);
            try { if (typeof bmp.close === "function") bmp.close(); } catch (_) {}
            dataUrl = cvs.toDataURL("image/png");
          }
        }
      } finally {
        cvs.width = 0;
        cvs.height = 0;
        if (!hadVeilClass && rootEl && rootEl.classList && typeof rootEl.classList.remove === "function") {
          rootEl.classList.remove("aa-zotero-privacy-veil-active");
        }
        for (const [n, prev] of blurred) {
          try { n.style.filter = prev; } catch (_) {}
        }
      }
      if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
      const st = getZoteroCaptureCartStore(win);
      if (st && st.holder) {
        st.holder._aaCartLastCompartment = "snaps";
      }
      const slug = String(sourcePluginName || "zotero").replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase().slice(0, 32);
      return {
        id: "zcap-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        filename: `${String(st.items.length + 1).padStart(2, "0")}_${slug}.png`,
        sourcePluginName: sourcePluginName || "Zotero Companion",
        caption: "",
        isImage: true,
        redacted: true,
        blurVeilApplied: true,
        rects: [],
        smartHintRects,
        naturalWidth: Math.round(w * dpr),
        naturalHeight: Math.round(hPx * dpr),
        origDataUrl: dataUrl,
        redactedDataUrl: dataUrl,
      };
    } catch (_) {
      return null;
    }
  }

  function renderZoteroTrueRatioBlackoutCanvas(doc, win, host, cartItem, onRedacted, opts) {
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const ImgCtor =
      (win && typeof win.Image === "function" && win.Image) ||
      (doc && doc.defaultView && typeof doc.defaultView.Image === "function" && doc.defaultView.Image) ||
      (typeof Image === "function" ? Image : null);
    if (!doc || !host || !cartItem || !cartItem.origDataUrl || !ImgCtor) return null;

    const panel = h(doc, "div", "aa-zcart-redactor");
    const rHead = h(doc, "div", "aa-zcart-redactor-head");
    const titleSpan = h(doc, "span", "aa-zcart-redactor-title", `⬛ Blackout · ${cartItem.filename}`);
    rHead.appendChild(titleSpan);

    const rActs = h(doc, "div", "aa-zcart-redactor-acts");
    const smartBtn = h(doc, "button", "aa-zdoc-cart-btn is-smart", "✨ Smart Black-out ($0 Local)");
    smartBtn.setAttribute("type", "button");
    smartBtn.setAttribute("title", "Scan image locally ($0.00, 0 pixels sent off-device) for text, data rows & sensitive fields — always review manually");
    const undoBtn = h(doc, "button", "aa-zdoc-tab", "Undo Bar");
    undoBtn.setAttribute("type", "button");
    const clearBtn = h(doc, "button", "aa-zdoc-tab", "Clear Bars");
    clearBtn.setAttribute("type", "button");
    const doneBtn = h(doc, "button", "aa-zdoc-send-btn aa-zcart-done-btn", "Done");
    doneBtn.setAttribute("type", "button");
    rActs.append(smartBtn, undoBtn, clearBtn, doneBtn);
    rHead.appendChild(rActs);
    panel.appendChild(rHead);

    const zoomBar = h(doc, "div", "aa-zcart-zoom-bar");
    const zoomControls = h(doc, "div", "aa-zcart-zoom-controls");
    const zoomOutBtn = h(doc, "button", "aa-zdoc-tab aa-zcart-zoom-btn", "−");
    zoomOutBtn.setAttribute("type", "button");
    zoomOutBtn.setAttribute("title", "Zoom out (- key or mouse wheel down)");
    const zoomReadoutBtn = h(doc, "button", "aa-zdoc-tab aa-zcart-zoom-readout", "100%");
    zoomReadoutBtn.setAttribute("type", "button");
    zoomReadoutBtn.setAttribute("title", "Current zoom — click to reset to Fit");
    const zoomInBtn = h(doc, "button", "aa-zdoc-tab aa-zcart-zoom-btn", "+");
    zoomInBtn.setAttribute("type", "button");
    zoomInBtn.setAttribute("title", "Zoom in (+ key or mouse wheel up)");
    const zoomFitBtn = h(doc, "button", "aa-zdoc-tab is-active", "Fit");
    zoomFitBtn.setAttribute("type", "button");
    zoomFitBtn.setAttribute("title", "Fit image inside editor window (0 key)");
    const zoomNativeBtn = h(doc, "button", "aa-zdoc-tab", "1:1");
    zoomNativeBtn.setAttribute("type", "button");
    zoomNativeBtn.setAttribute("title", "Zoom to 1:1 native pixel resolution");
    zoomControls.append(zoomOutBtn, zoomReadoutBtn, zoomInBtn, zoomFitBtn, zoomNativeBtn);
    zoomBar.appendChild(zoomControls);
    zoomBar.appendChild(h(doc, "span", "aa-zcart-zoom-hint", "100% local scan — review bars before sharing · Wheel zoom · Space+drag pan · Ctrl+Z undo · Right-click removes bar"));
    panel.appendChild(zoomBar);

    const stage = h(doc, "div", "aa-zcart-canvas-stage");
    stage.setAttribute("tabindex", "0");
    const cvs = h(doc, "canvas", "aa-zdoc-canvas");
    stage.appendChild(cvs);
    panel.appendChild(stage);

    const resizeHandle = h(doc, "div", "aa-zcart-stage-resizer", "⇕ Drag to resize Edit Image window");
    resizeHandle.setAttribute("title", "Drag vertically to make the Edit Image window taller or shorter");
    panel.appendChild(resizeHandle);
    host.appendChild(panel);

    const ctx = cvs.getContext("2d");
    const im = new ImgCtor();
    let natW = 640;
    let natH = 360;
    let fitScale = 1;
    let zoomFactor = 1;
    let isFitMode = true;
    let isNativeOneToOne = false;
    let dispW = 360;
    let dispH = 240;

    let drag = false;
    let panning = false;
    let spaceHeld = false;
    let panStartX = 0, panStartY = 0, panScrollL = 0, panScrollT = 0;
    let sx = 0, sy = 0, cx = 0, cy = 0;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const setActive = (btn, on) => {
      if (!btn || !btn.classList) return;
      if (on && typeof btn.classList.add === "function") btn.classList.add("is-active");
      else if (!on && typeof btn.classList.remove === "function") btn.classList.remove("is-active");
    };

    const updateTitleMeta = () => {
      const n = Array.isArray(cartItem.rects) ? cartItem.rects.length : 0;
      titleSpan.textContent = `⬛ Blackout · ${natW}×${natH}px${n > 0 ? ` · ${n} bar${n === 1 ? "" : "s"}` : ""}`;
    };

    const draw = () => {
      if (!im.complete || !cvs.width || !ctx) return;
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.drawImage(im, 0, 0, cvs.width, cvs.height);
      ctx.fillStyle = "#090b10";
      for (const r of (cartItem.rects || [])) {
        ctx.fillRect(r.x * cvs.width, r.y * cvs.height, r.w * cvs.width, r.h * cvs.height);
      }
      if (drag) {
        ctx.fillStyle = "rgba(9, 11, 16, 0.74)";
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = Math.max(1.5, (cvs.width / Math.max(1, dispW)) * 2);
        const rx = Math.min(sx, cx);
        const ry = Math.min(sy, cy);
        const rw = Math.abs(cx - sx);
        const rh = Math.abs(cy - sy);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      }
    };

    const bakeFullRes = () => {
      updateTitleMeta();
      const rectsSnap = Array.isArray(cartItem.rects) ? cartItem.rects.slice() : [];
      cartItem.redacted = Boolean(cartItem.blurVeilApplied || rectsSnap.length > 0);
      if (!rectsSnap.length) {
        cartItem.redactedDataUrl = cartItem.origDataUrl;
      } else {
        try {
          const full = h(doc, "canvas", "");
          full.width = im.naturalWidth || cvs.width || 560;
          full.height = im.naturalHeight || cvs.height || 300;
          const fctx = full.getContext("2d");
          fctx.drawImage(im, 0, 0, full.width, full.height);
          fctx.fillStyle = "#090b10";
          for (const r of rectsSnap) {
            fctx.fillRect(r.x * full.width, r.y * full.height, r.w * full.width, r.h * full.height);
          }
          cartItem.redactedDataUrl = full.toDataURL("image/png");
          full.width = 0;
          full.height = 0;
        } catch (_) {
          try { cartItem.redactedDataUrl = cvs.toDataURL("image/png"); } catch (_2) {}
        }
      }
      if (typeof onRedacted === "function") onRedacted("update");
    };

    const getMaxZZoom = () => Math.max(5, 1 / Math.max(0.05, fitScale));

    const applyZoomLayout = (anchorClientX, anchorClientY) => {
      if (!im.complete) return;
      const stageRect = typeof stage.getBoundingClientRect === "function" ? stage.getBoundingClientRect() : null;
      const stageW = Math.max(220, ((stageRect && stageRect.width) || stage.clientWidth || (o.wideDefault ? 640 : 380)) - 16);
      const stageH = Math.max(160, ((stageRect && stageRect.height) || stage.clientHeight || Number(cartItem._stageHeightPx) || 340) - 16);
      fitScale = Math.min(1, stageW / Math.max(1, natW), stageH / Math.max(1, natH));
      if (fitScale <= 0 || !Number.isFinite(fitScale)) fitScale = 1;

      const prevDispW = dispW || Math.round(natW * fitScale);
      const prevDispH = dispH || Math.round(natH * fitScale);
      let relX = 0.5, relY = 0.5, localX = stageW / 2, localY = stageH / 2;
      if (stageRect && typeof anchorClientX === "number" && typeof anchorClientY === "number") {
        localX = clamp(anchorClientX - stageRect.left, 0, stageRect.width || stageW);
        localY = clamp(anchorClientY - stageRect.top, 0, stageRect.height || stageH);
        relX = clamp(((stage.scrollLeft || 0) + localX) / Math.max(1, prevDispW), 0, 1);
        relY = clamp(((stage.scrollTop || 0) + localY) / Math.max(1, prevDispH), 0, 1);
      } else if (prevDispW > 0 && prevDispH > 0) {
        relX = clamp(((stage.scrollLeft || 0) + stageW / 2) / prevDispW, 0, 1);
        relY = clamp(((stage.scrollTop || 0) + stageH / 2) / prevDispH, 0, 1);
      }

      let viewScale = fitScale;
      if (isNativeOneToOne) {
        viewScale = 1;
        zoomFactor = 1 / Math.max(0.05, fitScale);
      } else if (!isFitMode) {
        zoomFactor = clamp(zoomFactor, 0.25, getMaxZZoom());
        viewScale = fitScale * zoomFactor;
      } else {
        zoomFactor = 1;
        viewScale = fitScale;
      }

      const minUniformScale = Math.min(1, 24 / Math.max(1, Math.min(natW, natH)));
      const safeScale = Math.max(viewScale, minUniformScale * 0.25);
      dispW = Math.max(24, Math.round(natW * safeScale));
      dispH = Math.max(24, Math.round(natH * safeScale));
      const dpr = Math.min(2, Math.max(1, (win && win.devicePixelRatio) || 1));
      const bufRatio = Math.min(dpr, 3200 / Math.max(dispW, dispH, 1));
      cvs.width = Math.max(24, Math.round(dispW * bufRatio));
      cvs.height = Math.max(24, Math.round(dispH * bufRatio));
      cvs.style.width = `${dispW}px`;
      cvs.style.height = `${dispH}px`;

      const pct = Math.round((viewScale / Math.max(0.01, fitScale)) * 100);
      zoomReadoutBtn.textContent = isNativeOneToOne ? "1:1" : `${pct}%`;
      setActive(zoomFitBtn, isFitMode);
      setActive(zoomNativeBtn, isNativeOneToOne);
      draw();

      if (!isFitMode && typeof stage.scrollLeft === "number") {
        stage.scrollLeft = Math.max(0, Math.round(relX * dispW - localX));
        stage.scrollTop = Math.max(0, Math.round(relY * dispH - localY));
      }
    };

    const stepZoom = (mult, clientX, clientY) => {
      isFitMode = false;
      isNativeOneToOne = false;
      zoomFactor = clamp(zoomFactor * mult, 0.25, getMaxZZoom());
      applyZoomLayout(clientX, clientY);
    };

    im.onload = () => {
      natW = Math.max(1, im.naturalWidth || 560);
      natH = Math.max(1, im.naturalHeight || 300);
      const defH = Number(cartItem._stageHeightPx) || Number(o.defaultHeightPx) || (natH > natW ? 420 : 320);
      stage.style.height = `${clamp(defH, 180, 1200)}px`;
      updateTitleMeta();
      applyZoomLayout();
    };
    im.src = cartItem.origDataUrl;

    zoomInBtn.addEventListener("click", () => stepZoom(1.25));
    zoomOutBtn.addEventListener("click", () => stepZoom(0.8));
    zoomReadoutBtn.addEventListener("click", () => { isFitMode = true; isNativeOneToOne = false; zoomFactor = 1; applyZoomLayout(); });
    zoomFitBtn.addEventListener("click", () => { isFitMode = true; isNativeOneToOne = false; zoomFactor = 1; applyZoomLayout(); });
    zoomNativeBtn.addEventListener("click", () => { isFitMode = false; isNativeOneToOne = true; applyZoomLayout(); });

    stage.addEventListener("wheel", (ev) => {
      if (!im.complete) return;
      ev.preventDefault();
      ev.stopPropagation();
      stepZoom(ev.deltaY < 0 ? 1.18 : 1 / 1.18, ev.clientX, ev.clientY);
    }, { passive: false });

    stage.addEventListener("keydown", (ev) => {
      if (ev.key === " ") {
        spaceHeld = true;
        if (stage.classList && typeof stage.classList.add === "function") stage.classList.add("is-pan-ready");
        ev.preventDefault();
        return;
      }
      if (ev.key === "+" || ev.key === "=") {
        ev.preventDefault();
        ev.stopPropagation();
        stepZoom(1.25);
      } else if (ev.key === "-" || ev.key === "_") {
        ev.preventDefault();
        ev.stopPropagation();
        stepZoom(0.8);
      } else if (ev.key === "0") {
        ev.preventDefault();
        ev.stopPropagation();
        isFitMode = true;
        isNativeOneToOne = false;
        zoomFactor = 1;
        applyZoomLayout();
      } else if ((ev.ctrlKey || ev.metaKey) && String(ev.key || "").toLowerCase() === "z") {
        if (cartItem.rects && cartItem.rects.length) {
          ev.preventDefault();
          ev.stopPropagation();
          cartItem.rects.pop();
          draw();
          bakeFullRes();
        }
      }
    });
    stage.addEventListener("keyup", (ev) => {
      if (ev.key === " ") {
        spaceHeld = false;
        if (stage.classList && typeof stage.classList.remove === "function") stage.classList.remove("is-pan-ready");
      }
    });
    stage.addEventListener("blur", () => {
      spaceHeld = false;
      if (stage.classList && typeof stage.classList.remove === "function") stage.classList.remove("is-pan-ready");
    });

    let stageDragActive = false;
    const startStageResize = (ev) => {
      if (stageDragActive) return;
      stageDragActive = true;
      ev.preventDefault();
      ev.stopPropagation();
      const startY = ev.clientY;
      const startH = (stage.getBoundingClientRect && stage.getBoundingClientRect().height) || parseInt(stage.style.height, 10) || 340;
      const onMove = (mv) => {
        if (!stageDragActive) return;
        const nextH = clamp(Math.round(startH + (mv.clientY - startY)), 180, 1200);
        cartItem._stageHeightPx = nextH;
        stage.style.height = `${nextH}px`;
        if (isFitMode) applyZoomLayout();
      };
      const onUp = () => {
        stageDragActive = false;
        if (win) {
          win.removeEventListener("pointermove", onMove, true);
          win.removeEventListener("pointerup", onUp, true);
          win.removeEventListener("pointercancel", onUp, true);
          win.removeEventListener("mousemove", onMove, true);
          win.removeEventListener("mouseup", onUp, true);
          win.removeEventListener("blur", onUp, true);
        }
      };
      if (typeof o.registerCleanup === "function") o.registerCleanup(onUp);
      if (win) {
        win.addEventListener("pointermove", onMove, true);
        win.addEventListener("pointerup", onUp, true);
        win.addEventListener("pointercancel", onUp, true);
        win.addEventListener("mousemove", onMove, true);
        win.addEventListener("mouseup", onUp, true);
        win.addEventListener("blur", onUp, true);
      }
    };
    resizeHandle.addEventListener("pointerdown", startStageResize);
    resizeHandle.addEventListener("mousedown", startStageResize);

    const pt = (ev) => {
      const b = cvs.getBoundingClientRect();
      const bw = b.width || cvs.width || 1;
      const bh = b.height || cvs.height || 1;
      return {
        x: clamp(((ev.clientX - b.left) / bw) * cvs.width, 0, cvs.width),
        y: clamp(((ev.clientY - b.top) / bh) * cvs.height, 0, cvs.height),
      };
    };

    const removeBarAt = (px, py) => {
      if (!Array.isArray(cartItem.rects) || !cartItem.rects.length || !cvs.width || !cvs.height) return false;
      const nx = px / cvs.width;
      const ny = py / cvs.height;
      for (let i = cartItem.rects.length - 1; i >= 0; i--) {
        const r = cartItem.rects[i];
        if (nx >= r.x && nx <= r.x + r.w && ny >= r.y && ny <= r.y + r.h) {
          cartItem.rects.splice(i, 1);
          draw();
          bakeFullRes();
          return true;
        }
      }
      return false;
    };

    cvs.addEventListener("contextmenu", (ev) => {
      const p = pt(ev);
      if (removeBarAt(p.x, p.y)) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    });
    cvs.addEventListener("mousedown", (ev) => {
      try { stage.focus({ preventScroll: true }); } catch (_) {}
      if (ev.button === 1 || (ev.button === 0 && spaceHeld)) {
        ev.preventDefault();
        panning = true;
        panStartX = ev.clientX;
        panStartY = ev.clientY;
        panScrollL = stage.scrollLeft || 0;
        panScrollT = stage.scrollTop || 0;
        return;
      }
      if (ev.button !== 0) return;
      const p = pt(ev);
      if (ev.altKey && removeBarAt(p.x, p.y)) {
        ev.preventDefault();
        return;
      }
      drag = true;
      sx = cx = p.x;
      sy = cy = p.y;
      draw();
    });
    cvs.addEventListener("mousemove", (ev) => {
      if (panning) {
        stage.scrollLeft = Math.max(0, panScrollL - (ev.clientX - panStartX));
        stage.scrollTop = Math.max(0, panScrollT - (ev.clientY - panStartY));
        return;
      }
      if (!drag) return;
      const p = pt(ev);
      cx = p.x;
      cy = p.y;
      draw();
    });
    const endD = () => {
      if (panning) { panning = false; return; }
      if (!drag || !cvs.width || !cvs.height) return;
      drag = false;
      const rx = clamp(Math.min(sx, cx) / cvs.width, 0, 1);
      const ry = clamp(Math.min(sy, cy) / cvs.height, 0, 1);
      const rw = clamp(Math.abs(cx - sx) / cvs.width, 0, 1 - rx);
      const rh = clamp(Math.abs(cy - sy) / cvs.height, 0, 1 - ry);
      if (rw > 0.008 && rh > 0.008) {
        cartItem.rects = Array.isArray(cartItem.rects) ? cartItem.rects : [];
        cartItem.rects.push({ x: rx, y: ry, w: rw, h: rh });
        draw();
        bakeFullRes();
      } else {
        draw();
      }
    };
    cvs.addEventListener("mouseup", endD);
    cvs.addEventListener("mouseleave", endD);

    smartBtn.addEventListener("click", () => {
      if (!im.complete || !core || typeof core.detectSmartBlackoutRegions !== "function") return;
      try {
        const sc = Math.min(1, 420 / Math.max(1, natW, natH));
        const sw = Math.max(24, Math.round(natW * sc));
        const sh = Math.max(24, Math.round(natH * sc));
        const off = h(doc, "canvas", "");
        off.width = sw;
        off.height = sh;
        const octx = off.getContext("2d");
        octx.drawImage(im, 0, 0, sw, sh);
        const imgData = octx.getImageData(0, 0, sw, sh);
        const existing = Array.isArray(cartItem.rects) ? cartItem.rects : [];
        const detected = core.detectSmartBlackoutRegions(imgData.data, sw, sh, {
          domHintRects: cartItem.smartHintRects || [],
          existingRects: existing,
          maxRegions: 16,
        });
        if (detected.length > 0) {
          cartItem.rects = existing.concat(detected);
          draw();
          bakeFullRes();
          if (typeof o.onSmartNotice === "function") {
            const capNote = detected.capped ? " (capped at 16 — inspect remaining rows manually)" : "";
            o.onSmartNotice(`✨ Smart Black-out ($0 Local) placed ${detected.length} starting bar${detected.length === 1 ? "" : "s"}${capNote} — Right-click any bar to remove it.`);
          }
        } else if (typeof o.onSmartNotice === "function") {
          o.onSmartNotice("✨ Smart Black-out: all detected text/data regions are already covered — drag manually to redact additional areas.");
        }
      } catch (_) {}
    });

    undoBtn.addEventListener("click", () => {
      if (cartItem.rects && cartItem.rects.length) {
        cartItem.rects.pop();
        draw();
        bakeFullRes();
      }
    });
    clearBtn.addEventListener("click", () => {
      cartItem.rects = [];
      draw();
      bakeFullRes();
    });
    doneBtn.addEventListener("click", () => {
      if (typeof onRedacted === "function") onRedacted("done");
    });

    return panel;
  }

  function openZoteroImageLightbox(doc, win, item, onStatus) {
    const dataUrl = item && (item.redactedDataUrl || item.origDataUrl);
    if (!doc || !dataUrl) return null;
    const prev = doc.getElementById("aa-zdoc-lightbox-backdrop");
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;

    const backdrop = h(doc, "div", "aa-zdoc-lightbox-backdrop");
    backdrop.setAttribute("id", "aa-zdoc-lightbox-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    backdrop.setAttribute("data-aa-theme", detectTheme(doc));

    const modal = h(doc, "div", "aa-zdoc-lightbox-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", `Inspect 1:1 — ${item.filename || "screenshot"}`);

    const close = () => {
      if (win) win.removeEventListener("keydown", onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    backdrop.__aaClose = close;
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        close();
      }
    };
    if (win) win.addEventListener("keydown", onKey, true);
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) close(); });

    const bar = h(doc, "div", "aa-zdoc-head");
    const titleWrap = h(doc, "div", "aa-zdoc-title-line");
    titleWrap.appendChild(h(doc, "span", "aa-zdoc-card-title", `👁️ 1:1 Inspect — ${item.filename || "capture.png"}`));
    if (item.redacted) {
      const bars = Array.isArray(item.rects) ? item.rects.length : 0;
      titleWrap.appendChild(h(doc, "span", "aa-zdoc-pill is-ok", bars ? `⬛ ${bars} bar${bars === 1 ? "" : "s"} baked` : "⬛ Redacted"));
    }
    const acts = h(doc, "div", "aa-zdoc-head-right");
    const saveBtn = h(doc, "button", "aa-zdoc-act-btn", "💾 Save PNG");
    saveBtn.setAttribute("type", "button");
    saveBtn.addEventListener("click", async () => {
      const res = await saveZoteroImageEntry(doc, win, item);
      if (res && res.saved && typeof onStatus === "function") {
        onStatus(`Saved redacted PNG "${res.filename}" — drag & drop it onto GitHub.`, false);
      }
    });
    const cpBtn = h(doc, "button", "aa-zdoc-tab", "📋 Copy PNG");
    cpBtn.setAttribute("type", "button");
    cpBtn.addEventListener("click", async () => {
      const ok = await copyZoteroPngToClipboard(win, item.redactedDataUrl || item.origDataUrl);
      if (typeof onStatus === "function") {
        onStatus(
          ok
            ? `Copied redacted PNG "${item.filename}" to clipboard — press Ctrl+V on GitHub.`
            : `Image clipboard unavailable here — click 💾 Save PNG and drag "${item.filename}" onto GitHub.`,
          !ok
        );
      }
    });
    const xBtn = h(doc, "button", "aa-zdoc-tab", "✕");
    xBtn.setAttribute("type", "button");
    xBtn.setAttribute("aria-label", "Close 1:1 preview");
    xBtn.addEventListener("click", close);
    acts.append(saveBtn, cpBtn, xBtn);
    bar.append(titleWrap, acts);

    const imgWrap = h(doc, "div", "aa-zdoc-lightbox-img-wrap");
    const img = h(doc, "img", "aa-zdoc-lightbox-img");
    img.setAttribute("src", dataUrl);
    img.setAttribute("alt", `Full-resolution redacted screenshot ${item.filename || ""}`);
    imgWrap.appendChild(img);

    modal.append(bar, imgWrap);
    backdrop.appendChild(modal);
    mountTarget.appendChild(backdrop);
    return { close };
  }

  function openPipelineGuideDialog(doc, originStageId, initialPage) {
    const core = getCore();
    if (!doc || !core) return null;
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const originStage = core.getPipelineStageById(originStageId);
    let activePage = initialPage || "overview";

    // Remove any existing overlay before mounting fresh
    const existing = doc.getElementById("aa-zpipe-backdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc);

    const backdrop = h(doc, "div", "aa-zpipe-backdrop");
    backdrop.setAttribute("id", "aa-zpipe-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    const modal = h(doc, "div", "aa-zpipe-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Aporia Atelier — Research Pipeline Guide");
    backdrop.appendChild(modal);

    let unwatchPipeTheme = () => {};
    const close = () => {
      unwatchPipeTheme();
      if (win) win.removeEventListener("keydown", onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    backdrop.__aaClose = close;

    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        close();
      }
    };

    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) close();
    });
    if (win) win.addEventListener("keydown", onKey, true);

    const render = () => {
      const theme = detectTheme(doc);
      const isLight = theme === "light";
      backdrop.setAttribute("data-aa-theme", theme);
      modal.textContent = "";

      // Unified Header (76x46 Bento + micro stage pill under Bento + ALL-CAPS colored title + subtitle)
      const head = h(doc, "div", "aa-pipe-head aa-uhead is-modal");
      head.setAttribute("data-aa-tone", "aporia");
      const logoCol = h(doc, "div", "aa-logo-stage-col aa-uhead-logo-col");
      const logo = h(doc, "div", "aa-pipe-logo aa-uhead-bento");
      appendSafeSvg(doc, logo, core.renderPipelineHeaderBentoSVG(theme));
      logoCol.appendChild(logo);
      appendStagePill(doc, logoCol, (originStage && originStage.id) || "l0", { micro: true });
      head.appendChild(logoCol);

      const headCopy = h(doc, "div", "aa-pipe-head-copy aa-uhead-stack");
      const titleRow = h(doc, "div", "aa-uhead-title-row");
      titleRow.appendChild(h(doc, "h2", "aa-pipe-title aa-uhead-title", "Aporia Atelier — Research Pipeline Guide"));
      headCopy.appendChild(titleRow);
      headCopy.appendChild(
        h(
          doc,
          "div",
          "aa-pipe-sub aa-uhead-sub",
          "Click any stage step below to explore its role, workflow handoffs, and companion Zotero + Obsidian plugins."
        )
      );
      head.appendChild(headCopy);

      head.appendChild(
        createBetaBadge(doc, {
          stageId: originStage && originStage.id,
          sourcePluginName: "Aporia Atelier Pipeline Guide",
        })
      );
      head.appendChild(
        createCaptureCartButton(doc, {
          compact: true,
          stageId: originStage && originStage.id,
          sourcePluginName: "Aporia Atelier Pipeline Guide",
        })
      );
      head.appendChild(
        createDoctorIconButton(doc, {
          compact: true,
          skipCart: true,
          stageId: originStage && originStage.id,
          sourcePluginName: "Aporia Atelier Pipeline Guide",
        })
      );

      const orbSeal = h(doc, "button", "aa-sguide-orb-btn");
      orbSeal.setAttribute("type", "button");
      orbSeal.setAttribute("title", ZOTERO_UNIFIED_ORB_TIP);
      orbSeal.setAttribute("aria-label", ZOTERO_UNIFIED_ORB_TIP);
      appendSafeSvg(doc, orbSeal, renderAporiaEmblemSvg(theme, 24));
      orbSeal.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        handleZoteroAporiaOrbActivation(win, doc, orbSeal, ev, { stageId: (originStage && originStage.id) || "l0" });
      });
      head.appendChild(orbSeal);

      const closeX = h(doc, "button", "aa-zpipe-close", "×");
      closeX.setAttribute("type", "button");
      closeX.setAttribute("title", "Close Pipeline Guide (Esc)");
      closeX.addEventListener("click", close);
      head.appendChild(closeX);
      modal.appendChild(head);

      // Stepper
      const stepper = h(doc, "div", "aa-pipe-stepper");
      const pages = [
        { id: "overview", stepLabel: "Overview Table", colorDark: "#a78bfa", colorLight: "#5b21b6" },
        { id: "chronicle", stepLabel: "Study Chronicle", colorDark: "#818cf8", colorLight: "#4338ca" },
        ...core.PIPELINE_STAGES,
      ];
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        const isAct = activePage === p.id;
        const isOrigin = p.id === originStage.id;
        const accent = isLight ? p.colorLight : p.colorDark;
        const btn = h(doc, "button", `aa-pipe-step-btn${isAct ? " is-active" : ""}${isOrigin ? " is-origin" : ""}`);
        btn.setAttribute("type", "button");
        btn.setAttribute("title", p.stageName ? `${p.shortLabel}: ${p.stageName}` : p.stepLabel);
        setCssVar(btn, "--aa-step-c", accent);
        const dot = h(doc, "span", "aa-pipe-step-dot");
        setCssVar(dot, "--aa-step-c", accent);
        btn.appendChild(dot);
        btn.appendChild(h(doc, "span", "", p.stepLabel));
        if (isOrigin) btn.appendChild(h(doc, "span", "aa-pipe-here-tag", "HERE"));
        btn.addEventListener("click", () => {
          activePage = p.id;
          render();
        });
        stepper.appendChild(btn);
        if (i < pages.length - 1) stepper.appendChild(h(doc, "span", "aa-pipe-chev", "›"));
      }
      modal.appendChild(stepper);

      // Body
      const body = h(doc, "div", "aa-pipe-body");
      if (activePage === "overview") {
        if (typeof core.renderPipelineTelemetryRibbonSVG === "function") {
          const pulseWrap = h(doc, "div", "aa-pipe-flow-wrap");
          const summary = collectZoteroPipelineTelemetry(core, z, originStage.id);
          appendSafeSvg(doc, pulseWrap, core.renderPipelineTelemetryRibbonSVG(summary, theme));
          body.appendChild(pulseWrap);
        }
        if (typeof core.renderChronicleTrafficLightsSVG === "function") {
          const zRt = getZoteroChronicleRuntime(z, core);
          const traffic = zRt.getTrafficLights();
          const lightsWrap = h(doc, "div", "aa-pipe-flow-wrap");
          appendSafeSvg(doc, lightsWrap, core.renderChronicleTrafficLightsSVG(traffic, theme, { compact: false }));
          lightsWrap.querySelectorAll(".aa-chron-light-node").forEach((node) => {
            node.style.cursor = "pointer";
            node.addEventListener("click", () => {
              activePage = "chronicle";
              render();
            });
          });
          body.appendChild(lightsWrap);
        }
        const flowWrap = h(doc, "div", "aa-pipe-flow-wrap");
        appendSafeSvg(doc, flowWrap, core.renderPipelineFlowSVG(originStage.id, theme));
        flowWrap.querySelectorAll(".aa-pipe-svg-node").forEach((node) => {
          node.addEventListener("click", () => {
            const sid = node.getAttribute("data-stage-id");
            if (sid) {
              activePage = sid;
              render();
            }
          });
        });
        body.appendChild(flowWrap);

        const tblWrap = h(doc, "div", "aa-pipe-table-wrap");
        const tbl = h(doc, "table", "aa-pipe-table");
        const thead = h(doc, "thead");
        const hr = h(doc, "tr");
        ["Stage", "Role in Pipeline", "Zotero & Obsidian Plugins", "Zotero", "Action"].forEach((col) => {
          hr.appendChild(h(doc, "th", "", col));
        });
        thead.appendChild(hr);
        tbl.appendChild(thead);

        const tbody = h(doc, "tbody");
        for (const st of core.PIPELINE_STAGES) {
          const bind = getZoteroStageBinding(z, st.id);
          const isOrigin = st.id === originStage.id;
          const tr = h(doc, "tr", isOrigin ? "is-origin-row" : "");

          const tdPill = h(doc, "td");
          const pBtn = h(doc, "button", "aa-stage-pill is-table-pill");
          pBtn.setAttribute("type", "button");
          applyStagePillColors(pBtn, st, isLight);
          pBtn.appendChild(h(doc, "span", "aa-stage-dot"));
          pBtn.appendChild(h(doc, "span", "", st.shortLabel));
          pBtn.addEventListener("click", () => {
            activePage = st.id;
            render();
          });
          tdPill.appendChild(pBtn);
          tr.appendChild(tdPill);

          const tdRole = h(doc, "td");
          tdRole.appendChild(h(doc, "div", "aa-pipe-cell-strong", st.stageName + (isOrigin ? " (Current)" : "")));
          tdRole.appendChild(h(doc, "div", "aa-pipe-cell-muted", st.tagline));
          tr.appendChild(tdRole);

          const tdPlug = h(doc, "td");
          tdPlug.appendChild(h(doc, "div", "aa-pipe-cell-strong", st.zoteroPluginName));
          tdPlug.appendChild(h(doc, "div", "aa-pipe-cell-muted", `Obsidian: ${st.obsidianPluginName}`));
          tr.appendChild(tdPlug);

          const tdStatus = h(doc, "td");
          const statusCls =
            bind.kind === "obsidian" ? "aa-pipe-status is-obs" : bind.installed ? "aa-pipe-status is-on" : "aa-pipe-status is-off";
          const statusTxt =
            bind.kind === "obsidian" ? "Obsidian" : bind.installed ? "Active" : "Optional";
          tdStatus.appendChild(h(doc, "span", statusCls, statusTxt));
          tr.appendChild(tdStatus);

          const tdAct = h(doc, "td");
          const actRow = h(doc, "div", "aa-pipe-row-acts");
          const gBtn = h(doc, "button", "aa-pipe-mini-btn", "Guide");
          gBtn.setAttribute("type", "button");
          gBtn.addEventListener("click", () => {
            activePage = st.id;
            render();
          });
          actRow.appendChild(gBtn);
          if (bind.installed && bind.open) {
            const oBtn = h(doc, "button", "aa-pipe-mini-btn is-open", "Open");
            oBtn.setAttribute("type", "button");
            oBtn.addEventListener("click", () => {
              close();
              try {
                bind.open(win);
              } catch (_) {}
            });
            actRow.appendChild(oBtn);
          }
          tdAct.appendChild(actRow);
          tr.appendChild(tdAct);
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        body.appendChild(tblWrap);
      } else if (activePage === "chronicle") {
        const zRt = getZoteroChronicleRuntime(z, core);
        const chron = zRt.getDisplayedChronicle();
        const traffic = zRt.getTrafficLights(chron);
        const originSpec = core.getChronicleLevelSpec(originStage.id);
        const accent = isLight ? "#4338ca" : "#818cf8";

        const hero = h(doc, "div", "aa-pipe-detail-hero");
        setCssVar(hero, "--aa-stage-c", accent);
        const heroTop = h(doc, "div", "aa-pipe-detail-top");
        heroTop.appendChild(
          h(
            doc,
            "h3",
            "aa-pipe-detail-title",
            `Study Chronicle — ${chron.studyName} (${zRt.isInspecting() ? "👁️ Inspecting Read-Only" : "⚡ Active Study"})`
          )
        );
        heroTop.appendChild(
          h(doc, "span", `aa-pipe-status ${traffic.overallStatus === "orange" ? "is-off" : "is-on"}`, `${traffic.overallGlyph} ${traffic.overallLabel}`)
        );
        hero.appendChild(heroTop);
        hero.appendChild(
          h(
            doc,
            "div",
            "aa-pipe-detail-tag",
            "Final (9th) tab (📜 Study Chronicle) in Aporia Atelier Command Center: running L0 → L5 project ledger, pinnable 50-run history, surgical Overall & Single-Level .md saves, 1-click /06_Study_Chronicle/ Share Kit staging, disk .md/.zip loading, and toggleable Cross-App Zotero ↔ Obsidian sync."
          )
        );
        body.appendChild(hero);

        if (typeof core.renderChronicleExecutiveFunnelSVG === "function") {
          const funnelWrap = h(doc, "div", "aa-pipe-flow-wrap");
          appendSafeSvg(doc, funnelWrap, core.renderChronicleExecutiveFunnelSVG(chron, traffic, theme));
          body.appendChild(funnelWrap);
        }

        const handoffs = h(doc, "div", "aa-pipe-handoffs");
        for (const [kicker, txt] of [
          [
            "🟢 / 🟠 / ⚫ STATUS LIGHTS & SENTINEL",
            "Green = fresh & aligned with upstream inputs. Orange = upstream stage updated (showing metric deltas) OR Library Sentinel flagged cohort staleness (Auto / On / Off). Grey = Unrun.",
          ],
          [
            "💾 SURGICAL .MD & /06_STUDY_CHRONICLE/ KIT",
            "Copy or save the full L0–L5 Study Chronicle (preserving manual notes outside sync zones), export single stage slices (Study L0.md … L5.md), or click 🎁 + Share Kit / 🎁 + Kit to bundle into your 6-folder Share Kit (.zip).",
          ],
          [
            "👁️ INSPECT, 💻 DISK LOAD & ⚡ MAKE ACTIVE",
            "Load Chronicles via 💻 Load Chronicle .md From Disk… or paste in safe Read-Only Inspect Mode. Toggle Cross-App Sync OFF anytime to review someone else's study in Zotero without touching your Obsidian study.",
          ],
        ]) {
          const card = h(doc, "div", "aa-pipe-handoff-card");
          const k = h(doc, "div", "aa-pipe-handoff-kicker", kicker);
          setCssVar(k, "--aa-stage-c", accent);
          card.appendChild(k);
          card.appendChild(h(doc, "div", "aa-pipe-handoff-text", txt));
          handoffs.appendChild(card);
        }
        body.appendChild(handoffs);

        const ctrl = h(doc, "div", "aa-pipe-info-box");
        ctrl.appendChild(h(doc, "div", "aa-pipe-box-title", `Quick Study Chronicle Actions (Current Stage: ${originSpec.code})`));
        const actRow = h(doc, "div", "aa-pipe-row-acts");
        actRow.style.flexWrap = "wrap";
        actRow.style.gap = "6px";

        const recAllBtn = h(doc, "button", "aa-pipe-mini-btn is-open", "🔄 Snapshot Active Zotero Levels");
        recAllBtn.setAttribute("type", "button");
        recAllBtn.addEventListener("click", async () => {
          await zRt.captureAllInstalledLevels();
          render();
        });
        actRow.appendChild(recAllBtn);

        const recOneBtn = h(doc, "button", "aa-pipe-mini-btn", `📸 Record ${originSpec.code} Only`);
        recOneBtn.setAttribute("type", "button");
        recOneBtn.addEventListener("click", async () => {
          await zRt.captureAndSaveLevel(originSpec.code);
          render();
        });
        actRow.appendChild(recOneBtn);

        const cpFullBtn = h(doc, "button", "aa-pipe-mini-btn", "📋 Copy Overall Chronicle (.md)");
        cpFullBtn.setAttribute("type", "button");
        cpFullBtn.addEventListener("click", () => {
          copyZoteroClipboard(win, core.formatOverallStudyChronicleMD(zRt.getDisplayedChronicle()));
          cpFullBtn.textContent = "✓ Copied Overall .md";
        });
        actRow.appendChild(cpFullBtn);

        const cpSliceBtn = h(doc, "button", "aa-pipe-mini-btn", `📋 Copy ${originSpec.code}.md Slice`);
        cpSliceBtn.setAttribute("type", "button");
        cpSliceBtn.addEventListener("click", () => {
          const cur = zRt.getDisplayedChronicle();
          const lv = (cur.levels[originSpec.code] && cur.levels[originSpec.code].hasRun)
            ? cur.levels[originSpec.code]
            : collectZoteroLiveLevelReport(z, core, originSpec.code);
          copyZoteroClipboard(win, core.formatSingleLevelChronicleMD(cur, lv));
          cpSliceBtn.textContent = `✓ Copied ${originSpec.code}.md`;
        });
        actRow.appendChild(cpSliceBtn);

        const fullGuideBtn = h(doc, "button", "aa-pipe-mini-btn", "📖 Open Complete 6-Tab Chronicle Guide");
        fullGuideBtn.setAttribute("type", "button");
        fullGuideBtn.addEventListener("click", () => {
          close();
          openStudyChronicleGuideDialog(doc, "overview");
        });
        actRow.appendChild(fullGuideBtn);

        if (z && z.TaxonomyTriage && z.TaxonomyTriage.api && typeof z.TaxonomyTriage.api.openCommandCenterWindow === "function") {
          const ccBtn = h(doc, "button", "aa-pipe-mini-btn is-open", "🎛️ Open Study Chronicle in Command Center");
          ccBtn.setAttribute("type", "button");
          ccBtn.addEventListener("click", () => {
            close();
            z.TaxonomyTriage.api.openCommandCenterWindow({ parentWin: win, tab: "chronicle" });
          });
          actRow.appendChild(ccBtn);
        }
        ctrl.appendChild(actRow);
        body.appendChild(ctrl);
      } else {
        const st = core.getPipelineStageById(activePage);
        const bind = getZoteroStageBinding(z, st.id);
        const accent = isLight ? st.colorLight : st.colorDark;

        const hero = h(doc, "div", "aa-pipe-detail-hero");
        setCssVar(hero, "--aa-stage-c", accent);
        const heroTop = h(doc, "div", "aa-pipe-detail-top");
        const badge = h(doc, "span", "aa-stage-pill");
        applyStagePillColors(badge, st, isLight);
        badge.appendChild(h(doc, "span", "aa-stage-dot"));
        badge.appendChild(h(doc, "span", "", st.shortLabel));
        heroTop.appendChild(badge);
        heroTop.appendChild(h(doc, "h3", "aa-pipe-detail-title", st.stageName));
        const stCls =
          bind.kind === "obsidian" ? "aa-pipe-status is-obs" : bind.installed ? "aa-pipe-status is-on" : "aa-pipe-status is-off";
        const stTxt =
          bind.kind === "obsidian" ? "Obsidian Companion" : bind.installed ? "Active in Zotero" : "Optional Zotero Module";
        heroTop.appendChild(h(doc, "span", stCls, stTxt));
        hero.appendChild(heroTop);
        hero.appendChild(h(doc, "div", "aa-pipe-detail-tag", st.tagline));
        body.appendChild(hero);

        if (st.id === "l5-fleet" && typeof core.renderMcpArchitectureGuideSVG === "function") {
          const mcpWrap = h(doc, "div", "aa-pipe-flow-wrap");
          appendSafeSvg(doc, mcpWrap, core.renderMcpArchitectureGuideSVG(theme));
          body.appendChild(mcpWrap);
        }

        const handoffs = h(doc, "div", "aa-pipe-handoffs");
        for (const [kicker, txt] of [
          ["← RECEIVES FROM", st.receivesFrom],
          ["◆ WHAT YOU DO HERE", st.doesHere],
          ["HANDS OFF TO →", st.handsOffTo],
        ]) {
          const card = h(doc, "div", "aa-pipe-handoff-card");
          const k = h(doc, "div", "aa-pipe-handoff-kicker", kicker);
          setCssVar(k, "--aa-stage-c", accent);
          card.appendChild(k);
          card.appendChild(h(doc, "div", "aa-pipe-handoff-text", txt));
          handoffs.appendChild(card);
        }
        body.appendChild(handoffs);

        const lower = h(doc, "div", "aa-pipe-lower");
        const comp = h(doc, "div", "aa-pipe-info-box");
        comp.appendChild(h(doc, "div", "aa-pipe-box-title", "Suite Plugins in This Stage"));
        comp.appendChild(h(doc, "div", "aa-pipe-cell-strong", `Zotero / Companion: ${st.zoteroPluginName}`));
        comp.appendChild(h(doc, "div", "aa-pipe-cell-muted", `Obsidian: ${st.obsidianPluginName}`));
        comp.appendChild(
          h(
            doc,
            "div",
            "aa-pipe-cell-muted",
            "Every Aporia Atelier plugin works 100% standalone offline and automatically upgrades when neighboring Zotero or Obsidian stages are installed."
          )
        );
        const zStageGuideMap = {
          l0: "library-sentinel",
          l1: "taxonomy-notetaker",
          l1_5: "qualitative-studio",
          l2: "research-radar",
          l3: "taxonomy-constellation",
          l3_5: "evidence-loom",
          l4: "citation-provenance",
          "l5-ai": "atelier-organon",
          "l5-fleet": "vault-fleet-sync",
        };
        const mappedZGuideId = zStageGuideMap[st.id];
        if (mappedZGuideId && typeof core.getStudioGuideSpec === "function") {
          const zgRow = h(doc, "div", "aa-pipe-row-acts");
          zgRow.style.marginTop = "8px";
          const zgBtn = h(doc, "button", "aa-pipe-mini-btn is-open", "Open Stage Visual Guide");
          zgBtn.setAttribute("type", "button");
          zgBtn.addEventListener("click", () => {
            openStudioGuideDialog(doc, mappedZGuideId);
          });
          zgRow.appendChild(zgBtn);
          comp.appendChild(zgRow);
        }
        lower.appendChild(comp);

        const wf = h(doc, "div", "aa-pipe-info-box");
        wf.appendChild(h(doc, "div", "aa-pipe-box-title", "Core Researcher Workflows"));
        const ul = h(doc, "ul", "aa-pipe-wf-list");
        for (const item of st.workflows || []) ul.appendChild(h(doc, "li", "", item));
        wf.appendChild(ul);
        lower.appendChild(wf);
        body.appendChild(lower);

        if (st.methodsNote) {
          const methCard = h(doc, "div", "aa-pipe-info-box");
          methCard.style.marginTop = "10px";
          const mHead = h(doc, "div", "aa-pipe-row-acts");
          mHead.style.justifyContent = "space-between";
          mHead.appendChild(h(doc, "div", "aa-pipe-box-title", "🎓 Methodological Transparency Note (Chapter 3 / Peer Review)"));
          const cpM = h(doc, "button", "aa-pipe-mini-btn", "Copy Methods Note");
          cpM.setAttribute("type", "button");
          cpM.insertBefore(createCopySheetsSvg(doc, 12), cpM.firstChild);
          cpM.addEventListener("click", () => {
            copyZoteroClipboard(win, st.methodsNote);
            cpM.textContent = "✓ Copied Methods Note";
          });
          mHead.appendChild(cpM);
          methCard.appendChild(mHead);
          methCard.appendChild(h(doc, "div", "aa-pipe-cell-muted", st.methodsNote));
          body.appendChild(methCard);
        }

        if (typeof core.getChronicleLevelSpec === "function") {
          const spec = core.getChronicleLevelSpec(st.id);
          const chronCard = h(doc, "div", "aa-pipe-info-box");
          chronCard.style.marginTop = "10px";
          chronCard.appendChild(h(doc, "div", "aa-pipe-box-title", `Study Chronicle — ${spec.code} Stage Reporting & Run Memory`));
          chronCard.appendChild(
            h(
              doc,
              "div",
              "aa-pipe-cell-muted",
              `Records ${spec.code} (${spec.title}) metrics, run history, standalone "${spec.code}.md" slices, and /06_Study_Chronicle/ Share Kits.`
            )
          );
          const cActs = h(doc, "div", "aa-pipe-row-acts");
          cActs.style.marginTop = "8px";
          cActs.style.flexWrap = "wrap";
          cActs.style.gap = "6px";
          const snapBtn = h(doc, "button", "aa-pipe-mini-btn is-open", `📸 Record ${spec.code}`);
          snapBtn.setAttribute("type", "button");
          snapBtn.addEventListener("click", async () => {
            const zRt = getZoteroChronicleRuntime(z, core);
            await zRt.captureAndSaveLevel(spec.code);
            activePage = "chronicle";
            render();
          });
          cActs.appendChild(snapBtn);
          const cpSliceBtn = h(doc, "button", "aa-pipe-mini-btn", `📋 Copy ${spec.code}.md`);
          cpSliceBtn.setAttribute("type", "button");
          cpSliceBtn.addEventListener("click", () => {
            const zRt = getZoteroChronicleRuntime(z, core);
            const cur = zRt.getDisplayedChronicle();
            const lv = (cur.levels[spec.code] && cur.levels[spec.code].hasRun)
              ? cur.levels[spec.code]
              : collectZoteroLiveLevelReport(z, core, spec.code);
            copyZoteroClipboard(win, core.formatSingleLevelChronicleMD(cur, lv));
            cpSliceBtn.textContent = `✓ Copied ${spec.code}.md`;
          });
          cActs.appendChild(cpSliceBtn);
          const viewChronBtn = h(doc, "button", "aa-pipe-mini-btn", "Open Study Chronicle Page");
          viewChronBtn.setAttribute("type", "button");
          viewChronBtn.addEventListener("click", () => {
            activePage = "chronicle";
            render();
          });
          cActs.appendChild(viewChronBtn);
          chronCard.appendChild(cActs);
          body.appendChild(chronCard);
        }
      }
      modal.appendChild(body);

      // Footer
      const footer = h(doc, "div", "aa-pipe-footer");
      const curIdx = pages.findIndex((x) => x.id === activePage);
      const prevBtn = h(doc, "button", "aa-pipe-nav-btn", "← Previous");
      prevBtn.setAttribute("type", "button");
      prevBtn.disabled = curIdx <= 0;
      prevBtn.addEventListener("click", () => {
        if (curIdx > 0) {
          activePage = pages[curIdx - 1].id;
          render();
        }
      });
      footer.appendChild(prevBtn);

      const nextBtn = h(doc, "button", "aa-pipe-nav-btn", "Next Stage →");
      nextBtn.setAttribute("type", "button");
      nextBtn.disabled = curIdx < 0 || curIdx >= pages.length - 1;
      nextBtn.addEventListener("click", () => {
        if (curIdx >= 0 && curIdx < pages.length - 1) {
          activePage = pages[curIdx + 1].id;
          render();
        }
      });
      footer.appendChild(nextBtn);

      footer.appendChild(h(doc, "div", "aa-pipe-footer-spacer"));

      if (activePage !== "overview") {
        const ovBtn = h(doc, "button", "aa-pipe-nav-btn", "Overview Table");
        ovBtn.setAttribute("type", "button");
        ovBtn.addEventListener("click", () => {
          activePage = "overview";
          render();
        });
        footer.appendChild(ovBtn);

        if (activePage !== "chronicle") {
          const st = core.getPipelineStageById(activePage);
          if (typeof core.getRecommendedNextStage === "function") {
            const nextRec = core.getRecommendedNextStage(st.id);
            if (nextRec && nextRec.id !== st.id) {
              const recBtn = h(doc, "button", "aa-pipe-nav-btn", `Next Handoff: ${nextRec.stepLabel} →`);
              recBtn.setAttribute("type", "button");
              recBtn.addEventListener("click", () => {
                activePage = nextRec.id;
                render();
              });
              footer.appendChild(recBtn);
            }
          }
          const bind = getZoteroStageBinding(z, st.id);
          if (bind.installed && bind.open) {
            const openBtn = h(doc, "button", "aa-pipe-nav-btn is-accent", `Open ${st.zoteroPluginName}`);
            openBtn.setAttribute("type", "button");
            openBtn.addEventListener("click", () => {
              close();
              try {
                bind.open(win);
              } catch (_) {}
            });
            footer.appendChild(openBtn);
          }
        }
      }

      const doneBtn = h(doc, "button", "aa-pipe-nav-btn is-primary", "Got it");
      doneBtn.setAttribute("type", "button");
      doneBtn.addEventListener("click", close);
      footer.appendChild(doneBtn);
      modal.appendChild(footer);
    };

    render();
    mountTarget.appendChild(backdrop);
    unwatchPipeTheme = bindOverlayThemeWatcher(doc, win, backdrop, () => render());
    return { close };
  }

  function appendStagePill(doc, parent, stageId, opts) {
    const core = getCore();
    if (!doc || !parent || !core) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const stage = core.getPipelineStageById(stageId);
    const isLight = detectTheme(doc) === "light";
    const isMicro = Boolean(o.micro);
    const btn = h(doc, "button", `aa-stage-pill${o.compact ? " is-compact" : ""}${isMicro ? " is-micro" : ""}`);
    btn.setAttribute("type", "button");
    applyStagePillColors(btn, stage, isLight, o.tone);
    if (isMicro) {
      const parts = String(stage.shortLabel || "").split(/\s*·\s*/);
      const microName = o.microLabel || (stage.id === "l5-ai" ? "ORGANON" : parts[1] || "");
      btn.appendChild(h(doc, "span", "aa-micro-code", parts[0] || stage.layerCode));
      if (microName) btn.appendChild(h(doc, "span", "aa-micro-name", microName));
    } else {
      btn.appendChild(h(doc, "span", "aa-stage-dot"));
      btn.appendChild(h(doc, "span", "", stage.shortLabel));
    }
    const tip = `${stage.shortLabel} — ${stage.stageName}: ${stage.tagline} · Click to open Aporia Atelier Pipeline Guide`;
    btn.setAttribute("title", tip);
    btn.setAttribute("aria-label", tip);
    const targetStageId = stage.guidePageId || stage.id;
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openPipelineGuideDialog(doc, targetStageId, o.initialPage || "overview");
    });
    parent.appendChild(btn);
    bindF4DoctorShortcut(doc, { stageId: targetStageId });
    return btn;
  }

  function createZoteroSuiteDockIconSvg(doc, kind) {
    const SVG_NS_URI = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(SVG_NS_URI, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "13");
    svg.setAttribute("height", "13");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const addPath = (d) => {
      const p = doc.createElementNS(SVG_NS_URI, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    };
    const addCircle = (cx, cy, r) => {
      const c = doc.createElementNS(SVG_NS_URI, "circle");
      c.setAttribute("cx", String(cx));
      c.setAttribute("cy", String(cy));
      c.setAttribute("r", String(r));
      svg.appendChild(c);
    };
    if (kind === "desk" || kind === "zotero") {
      addPath("m16 6 4 14M12 6v14M8 8v12M4 4v16");
    } else if (kind === "sentinel") {
      addPath("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z");
      addPath("m9 12 2 2 4-4");
    } else if (kind === "frontier") {
      addCircle(11, 11, 7);
      addPath("m21 21-4.35-4.35M11 8v6M8 11h6");
    } else if (kind === "notetaker") {
      addPath("m9 11-6 6v3h9l3-3");
      addPath("m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4");
    } else if (kind === "qual") {
      addPath("M9 5H2v7l6.29 6.29c.94.94 2.48.94 3.42 0l3.58-3.58c.94-.94.94-2.48 0-3.42L9 5Z");
      addPath("M6 9.01V9");
      addPath("m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19");
    } else if (kind === "cc") {
      addPath("M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z");
    } else if (kind === "radar") {
      addPath("M19.07 4.93A10 10 0 0 0 6.99 3.34M4 6h.01M2.29 9.62A10 10 0 1 0 21.31 8.35");
      addPath("M16.24 7.76A6 6 0 1 0 8.23 16.67M12 18h.01M17.99 11.66A6 6 0 0 1 15.77 16.67");
      addCircle(12, 12, 2);
      addPath("m13.41 10.59 5.66-5.66");
    } else if (kind === "constellation") {
      addPath("m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z");
    } else if (kind === "matrix") {
      addPath("M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5z");
      addPath("M3 10h18M9 3v18");
    } else if (kind === "loom") {
      addPath("m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z");
      addPath("m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65");
      addPath("m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65");
    } else if (kind === "shield") {
      addPath("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z");
      addPath("m9 12 2 2 4-4");
    } else if (kind === "fleet") {
      addPath("M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v.5");
      addPath("M12 10v4h4");
      addPath("m12 14 1.53-1.53a5 5 0 0 1 8 1.53");
      addPath("M22 22v-4h-4");
      addPath("m22 18-1.53 1.53a5 5 0 0 1-8-1.53");
    } else {
      addCircle(12, 12, 10);
      addPath("m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z");
    }
    return svg;
  }

  function renderZoteroSuiteCompanionDock(doc, host, opts) {
    if (!doc || !host) return null;
    ensureZoteroPipelineStylesheet(doc);
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    if (!z) return null;
    const selfTarget = String(o.selfTarget || "").trim().toLowerCase();
    const obsAvail = isZoteroObsidianBridgeAvailable(z);
    const defs = [
      { target: "library-sentinel", stageId: "l0", tone: "sentinel", icon: "sentinel", label: "L0 · Library Sentinel — Open Hygiene & Metadata Workbench" },
      { target: "living-frontier", special: "frontier", stageId: "l0", tone: "radar", icon: "frontier", label: "L0 · Living Frontier & Citation Chaser — Open Bidirectional OpenAlex Discovery & Batch Chaser" },
      { target: "taxonomy-notetaker", stageId: "l1", tone: "notetaker", label: "L1 · Taxonomy Note-Taker — Open Nested Tag Tree & Digest" },
      { target: "qualitative-studio", stageId: "l15", tone: "qual", label: "L1.5 · Qualitative Studio — Open CAQDAS, Transcripts & REFI-QDA" },
      { target: "command-center", stageId: "l2", tone: "cc", label: "L2 · Aporia Atelier Command Center" },
      { target: "research-radar", special: "radar", stageId: "l2", tone: "radar", label: "L2 · Research Radar — Focus Live Item-Pane Dossier" },
      { target: "taxonomy-constellation", stageId: "l3", tone: "constellation", label: "L3 · Taxonomy Constellation — Open Epistemic Graph" },
      { target: "synthesis-matrix", special: "matrix", stageId: "l3", tone: "matrix", label: "L3 · Synthesis Matrix — Open 5-Lens Corpus Table" },
      { target: "evidence-loom", stageId: "l35", tone: "loom", label: "L3.5 · Evidence Loom — Open Manuscript Outliner & R&R Studio" },
      { target: "citation-provenance", stageId: "l4", tone: "shield", label: "L4 · Citation Provenance — Open Quote & Retraction Auditor" },
      { target: "atelier-organon", stageId: "l5-ai", tone: "organon", label: "L5 · Atelier Organon — Open Multi-Model AI Workbench" },
    ];
    const items = [];
    for (const d of defs) {
      if (d.target === selfTarget) continue;
      if (d.host === "obsidian") {
        if (obsAvail) {
          items.push(Object.assign({}, d, {
            open: (_w, ev) => launchObsidianSuiteTargetFromZotero(z, win, doc, d.obsidianTarget, {
              guideId: d.guideId,
              stageId: d.stageId,
              forceGuide: Boolean(ev && ev.altKey),
            }),
          }));
        }
        continue;
      }
      if (d.special === "frontier") {
        if (z.LibrarySentinel && !isDeadObj(z.LibrarySentinel)) {
          items.push(Object.assign({}, d, {
            open: () => launchZoteroPipelineSpec(z, win, doc, { id: "living-frontier", stageId: "l0" }),
          }));
        }
        continue;
      }
      if (d.special === "radar") {
        if (z.TaxonomyTriage && !isDeadObj(z.TaxonomyTriage)) {
          items.push(Object.assign({}, d, {
            open: () => launchZoteroPipelineSpec(z, win, doc, { id: "research-radar", stageId: "l2" }),
          }));
        }
        continue;
      }
      if (d.special === "matrix") {
        if (z.TaxonomyConstellation && !isDeadObj(z.TaxonomyConstellation)) {
          items.push(Object.assign({}, d, {
            open: () => launchZoteroPipelineSpec(z, win, doc, { id: "synthesis-matrix", stageId: "l3" }),
          }));
        }
        continue;
      }
      const b = getZoteroStageBinding(z, d.stageId);
      if (b && b.installed && typeof b.open === "function") {
        items.push(Object.assign({}, d, { open: b.open }));
      }
    }
    if (!items.length) return null;
    if (o.includeSeparator) {
      host.appendChild(h(doc, "span", "aa-zsuite-dock-sep"));
    }
    const dock = h(doc, "div", `aa-zsuite-dock${o.compact ? " is-compact" : ""}`);
    for (const it of items) {
      const btn = h(doc, "button", `aa-zsuite-btn is-dock-${it.tone}`);
      btn.setAttribute("type", "button");
      btn.setAttribute("data-suite-target", it.target);
      btn.setAttribute("title", it.label);
      btn.setAttribute("aria-label", it.label);
      btn.appendChild(createZoteroSuiteDockIconSvg(doc, it.icon || it.tone));
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        try {
          it.open(win, ev);
        } catch (_) {}
      });
      dock.appendChild(btn);
    }
    host.appendChild(dock);
    return dock;
  }

  // ── Suite Doctor (F4) & Privacy-First GitHub Issue Reporter for Zotero 7–11 ──

  const ZOTERO_STAGE_TO_PLUGIN = {
    "l0": { id: "zotero-library-sentinel@asstrole", repo: "zotero-library-sentinel", name: "Library Sentinel (Zotero)", platform: "zotero", layer: "L0" },
    "l1": { id: "zotero-taxonomy-notetaker@asstrole", repo: "zotero-taxonomy-notetaker", name: "Taxonomy Note-Taker (Zotero)", platform: "zotero", layer: "L1" },
    "l15": { id: "zotero-qualitative-studio@asstrole", repo: "zotero-qualitative-studio", name: "Qualitative Studio (Zotero)", platform: "zotero", layer: "L1.5" },
    "l2": { id: "zotero-taxonomy-triage@asstrole", repo: "zotero-taxonomy-triage", name: "Taxonomy Triage (Zotero)", platform: "zotero", layer: "L2" },
    "l3": { id: "zotero-taxonomy-constellation@asstrole", repo: "zotero-taxonomy-constellation", name: "Taxonomy Constellation (Zotero)", platform: "zotero", layer: "L3" },
    "l35": { id: "zotero-evidence-loom@asstrole", repo: "zotero-evidence-loom", name: "Evidence Loom (Zotero)", platform: "zotero", layer: "L3.5" },
    "l4": { id: "zotero-citation-provenance@asstrole", repo: "zotero-citation-provenance", name: "Citation Provenance (Zotero)", platform: "zotero", layer: "L4" },
    "l5-ai": { id: "zotero-atelier-organon@asstrole", repo: "zotero-atelier-organon", name: "Atelier Organon (Zotero)", platform: "zotero", layer: "L5" },
  };

  const ZOTERO_FALLBACK_SUITE_REPOS = [
    ZOTERO_STAGE_TO_PLUGIN["l0"],
    ZOTERO_STAGE_TO_PLUGIN["l1"],
    ZOTERO_STAGE_TO_PLUGIN["l15"],
    ZOTERO_STAGE_TO_PLUGIN["l2"],
    ZOTERO_STAGE_TO_PLUGIN["l3"],
    ZOTERO_STAGE_TO_PLUGIN["l35"],
    ZOTERO_STAGE_TO_PLUGIN["l4"],
    ZOTERO_STAGE_TO_PLUGIN["l5-ai"],
    { id: "taxonomy-zotero-sync", repo: "obsidian-taxonomy-zotero-sync", name: "Zotero Desk", platform: "obsidian", layer: "L0" },
    { id: "taxonomy-notetaker", repo: "obsidian-taxonomy-notetaker", name: "Taxonomy Note-Taker", platform: "obsidian", layer: "L1" },
    { id: "qualitative-studio", repo: "obsidian-qualitative-studio", name: "Qualitative Studio", platform: "obsidian", layer: "L1.5" },
    { id: "taxonomy-pdf-triage", repo: "obsidian-taxonomy-triage", name: "Taxonomy Triage & Command Center", platform: "obsidian", layer: "L2" },
    { id: "taxonomy-constellation", repo: "obsidian-taxonomy-constellation", name: "Taxonomy Constellation", platform: "obsidian", layer: "L3" },
    { id: "evidence-loom", repo: "obsidian-evidence-loom", name: "Evidence Loom", platform: "obsidian", layer: "L3.5" },
    { id: "citation-provenance", repo: "obsidian-citation-provenance", name: "Citation Provenance Auditor", platform: "obsidian", layer: "L4" },
    { id: "atelier-organon", repo: "obsidian-atelier-organon", name: "Atelier Organon", platform: "obsidian", layer: "L5" },
    { id: "vault-fleet-sync", repo: "obsidian-vault-fleet-sync", name: "Vault Fleet Sync", platform: "obsidian", layer: "L5" },
    { id: "aporia-atelier-mcp", repo: "aporia-atelier-mcp", name: "Aporia Atelier MCP", platform: "mcp", layer: "L5" },
  ];

  function inferZoteroSubModeFromDoc(doc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const href = String((doc && doc.location && doc.location.href) || "").toLowerCase();
    const rawName = String(o.sourcePluginName || "");
    let activeTab = String(o.activeTab || "");
    if (!activeTab && doc && typeof doc.querySelector === "function") {
      const actTabEl = doc.querySelector(
        ".aa-zunderline-tab.is-active, .tpt-cc-tab.is-active, .zls-channel-tab.is-active, .zls-tab.is-active, .zao-tab.is-active, [role='tab'][aria-selected='true'], button.is-active[data-tab]"
      );
      if (actTabEl) {
        activeTab = String((actTabEl.getAttribute && actTabEl.getAttribute("data-tab")) || actTabEl.textContent || "").trim();
      }
    }
    if (href.includes("synthesis-matrix.xhtml") || /synthesis\s+matrix/i.test(rawName)) {
      return "zotero-synthesis-matrix";
    }
    if (href.includes("digest.xhtml") || /taxonomy\s+digest/i.test(rawName)) {
      return "zotero-taxonomy-digest";
    }
    if (href.includes("tag-tree-window.xhtml") || /nested\s+tag\s+tree|tag\s+tree\s+explorer/i.test(rawName)) {
      return "zotero-nested-tag-tree";
    }
    if (href.includes("command-center.xhtml") || /command\s+center|package\s+builder|study\s+chronicle|handyman/i.test(rawName)) {
      if (/package|share\s*kit|share/i.test(activeTab) || /package\s+builder|share\s+kit/i.test(rawName)) {
        return "zotero-package-builder";
      }
      if (/chronicle/i.test(activeTab) || /study\s+chronicle/i.test(rawName)) {
        return "zotero-study-chronicle";
      }
      if (/radar/i.test(activeTab) || /research\s+radar/i.test(rawName)) {
        return "zotero-research-radar";
      }
      return "zotero-command-center";
    }
    if (/research\s+radar/i.test(rawName)) {
      return "zotero-research-radar";
    }
    if (href.includes("sentinel-window.xhtml") && (/frontier|chaser/i.test(activeTab) || /living\s+frontier|citation\s+chaser/i.test(rawName))) {
      return "zotero-living-frontier";
    }
    if (href.includes("organon-window.xhtml") && (/blueprint/i.test(activeTab) || /blueprint\s+studio/i.test(rawName))) {
      return "zotero-blueprint-studio";
    }
    return "";
  }

  function promoteZoteroSubModeOpts(doc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const core = getCore();
    const catalog = core && Array.isArray(core.SUITE_COMPONENT_VISUAL_CATALOG) ? core.SUITE_COMPONENT_VISUAL_CATALOG : [];
    const rawPid = String(o.sourcePluginId || "").trim();
    if (rawPid && catalog.length) {
      const exact = catalog.find((c) => c && String(c.id || "").toLowerCase() === rawPid.toLowerCase());
      if (exact && !exact.isPrimaryPlugin) {
        return Object.assign({}, o, {
          sourcePluginId: exact.id,
          sourcePluginName: o.sourcePluginName || exact.name,
        });
      }
    }
    const inferredId = inferZoteroSubModeFromDoc(doc, o);
    if (inferredId && catalog.length) {
      const subSpec = catalog.find((c) => c && c.id === inferredId);
      if (
        subSpec &&
        (!rawPid ||
          String(subSpec.pluginId || "").toLowerCase() === rawPid.toLowerCase() ||
          String(subSpec.repo || "").toLowerCase() === rawPid.toLowerCase())
      ) {
        return Object.assign({}, o, {
          sourcePluginId: subSpec.id,
          sourcePluginName: subSpec.name,
        });
      }
    }
    return o;
  }

  function resolveZoteroDoctorPlugin(opts, catalog) {
    const o = opts && typeof opts === "object" ? opts : {};
    const core = getCore();
    if (o.sourcePluginId && core && Array.isArray(core.SUITE_COMPONENT_VISUAL_CATALOG)) {
      const needle = String(o.sourcePluginId).trim().toLowerCase();
      for (const comp of core.SUITE_COMPONENT_VISUAL_CATALOG) {
        if (comp && String(comp.id || "").toLowerCase() === needle) {
          return {
            id: comp.id,
            pluginId: comp.pluginId || comp.id,
            repo: comp.repo,
            name: comp.name,
            platform: comp.platform,
            layer: comp.layer,
          };
        }
      }
    }
    const list = Array.isArray(catalog) && catalog.length ? catalog : ZOTERO_FALLBACK_SUITE_REPOS;
    if (o.sourcePluginId) {
      const needle = String(o.sourcePluginId).trim().toLowerCase();
      for (const st of list) {
        if (st && (String(st.id || "").toLowerCase() === needle || String(st.repo || "").toLowerCase() === needle)) return st;
      }
    }
    if (o.stageId && ZOTERO_STAGE_TO_PLUGIN[o.stageId]) {
      return ZOTERO_STAGE_TO_PLUGIN[o.stageId];
    }
    return ZOTERO_STAGE_TO_PLUGIN["l5-ai"];
  }

  const UNIFIED_ZOTERO_IRB_SCHEMA_RE =
    /aporia-irb-shield-v1|peekRealNamesLocally|"schemaVersion"\s*:\s*"irb-key|"pseudonyms"\s*:\s*\[|"(?:realToPseudo|pseudoToReal)"\s*:\s*\{|"(?:real|realName|original)"\s*:\s*"[^"]+"\s*,\s*"(?:pseudonym|token|code)"\s*:/i;

  const ZOTERO_BAD_IRB_MAP_KEYS = new Set(["__proto__", "constructor", "prototype"]);

  function readLocalUtf8FileSync(filePath) {
    if (!filePath) return { exists: false, raw: "" };
    if (typeof Components === "undefined" || !Components || !Components.classes || !Components.interfaces) {
      if (typeof require === "function" && typeof process !== "undefined" && process && process.versions && process.versions.node) {
        try {
          const nodeFs = require("fs");
          if (!nodeFs.existsSync(filePath)) return { exists: false, raw: "" };
          return { exists: true, raw: nodeFs.readFileSync(filePath, "utf8") };
        } catch (_) {}
      }
      return { exists: false, raw: "" };
    }
    const f = Components.classes["@mozilla.org/file/local;1"].createInstance(Components.interfaces.nsIFile);
    f.initWithPath(filePath);
    if (!f.exists()) return { exists: false, raw: "" };
    let raw = "";
    const fis = Components.classes["@mozilla.org/network/file-input-stream;1"].createInstance(Components.interfaces.nsIFileInputStream);
    fis.init(f, 0x01, 0o444, 0);
    const cis = Components.classes["@mozilla.org/intl/converter-input-stream;1"].createInstance(Components.interfaces.nsIConverterInputStream);
    cis.init(fis, "UTF-8", 16384, 0xFFFD);
    const out = {};
    while (cis.readString(16384, out) !== 0) raw += out.value;
    cis.close();
    return { exists: true, raw };
  }

  function validateAndExtractZoteroIrbStore(parsed, label) {
    if (!parsed || typeof parsed !== "object") {
      return { error: `${label} JSON must be an object or array.` };
    }
    if (!Array.isArray(parsed)) {
      if (parsed.entries !== undefined && !Array.isArray(parsed.entries)) {
        return { error: `${label} 'entries' must be an array.` };
      }
      if (parsed.participants !== undefined && !Array.isArray(parsed.participants)) {
        return { error: `${label} 'participants' must be an array.` };
      }
      if (parsed.pseudonyms !== undefined && !Array.isArray(parsed.pseudonyms)) {
        return { error: `${label} 'pseudonyms' must be an array.` };
      }
      if (parsed.mappings !== undefined && (!parsed.mappings || typeof parsed.mappings !== "object")) {
        return { error: `${label} 'mappings' must be an array or object.` };
      }
      if (parsed.rules !== undefined && (!parsed.rules || typeof parsed.rules !== "object")) {
        return { error: `${label} 'rules' must be an array or object.` };
      }
      if (parsed.realToPseudo !== undefined && (!parsed.realToPseudo || typeof parsed.realToPseudo !== "object" || Array.isArray(parsed.realToPseudo))) {
        return { error: `${label} 'realToPseudo' must be a plain object.` };
      }
      if (parsed.pseudoToReal !== undefined && (!parsed.pseudoToReal || typeof parsed.pseudoToReal !== "object" || Array.isArray(parsed.pseudoToReal))) {
        return { error: `${label} 'pseudoToReal' must be a plain object.` };
      }
    }
    const rawList = [];
    let hadContainer = false;
    const pushArr = (arr) => {
      if (Array.isArray(arr)) {
        if (arr.length > 0) hadContainer = true;
        for (let i = 0; i < arr.length; i++) rawList.push(arr[i]);
      }
    };
    const pushObj = (obj, invert) => {
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
      const keys = Object.keys(obj);
      if (keys.length > 0) hadContainer = true;
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (!k || ZOTERO_BAD_IRB_MAP_KEYS.has(k.toLowerCase())) continue;
        const v = obj[k];
        if (v == null || typeof v === "object") continue;
        rawList.push(invert ? { real: String(v), pseudonym: String(k) } : { real: String(k), pseudonym: String(v) });
      }
    };
    if (Array.isArray(parsed)) {
      pushArr(parsed);
    } else {
      pushArr(parsed.entries);
      pushArr(parsed.participants);
      pushArr(parsed.pseudonyms);
      if (Array.isArray(parsed.rules)) pushArr(parsed.rules);
      else pushObj(parsed.rules, false);
      if (Array.isArray(parsed.mappings)) pushArr(parsed.mappings);
      else pushObj(parsed.mappings, false);
      pushObj(parsed.realToPseudo, false);
      pushObj(parsed.pseudoToReal, true);
    }

    const irbMod = typeof globalThis !== "undefined" ? globalThis.AporiaIrbShieldCore : null;
    const entries = irbMod && typeof irbMod.normalizePseudonymStore === "function"
      ? (irbMod.normalizePseudonymStore(parsed).entries || []).slice()
      : [];
    const seen = new Set(entries.map((e) => String(e.real || "").normalize("NFC").trim().toLowerCase()));
    for (let i = 0; i < rawList.length; i++) {
      const row = rawList[i];
      if (!row || typeof row !== "object" || row.enabled === false) continue;
      const pseudo = String(row.pseudonym || row.pseudo || row.token || row.code || row.replacement || "").trim();
      if (!pseudo) continue;
      const cands = [row.real, row.original, row.realName, row.pattern, row.match, ...(Array.isArray(row.aliases) ? row.aliases : [])];
      for (let j = 0; j < cands.length; j++) {
        const real = String(cands[j] || "").normalize("NFC").trim();
        if (!real || real.length < 2 || ZOTERO_BAD_IRB_MAP_KEYS.has(real.toLowerCase())) continue;
        const k = real.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        entries.push({ real, pseudonym: pseudo });
      }
    }
    entries.sort((a, b) => b.real.length - a.real.length);
    const enabled = Array.isArray(parsed) ? true : parsed.enabled !== false;
    if (enabled && hadContainer && entries.length === 0) {
      return { error: `${label} contains non-empty mapping fields with 0 valid rules.` };
    }
    return { enabled, entries, error: "" };
  }

  function loadZoteroIrbShieldSync(z) {
    const boot = getBootstrapSingleton(null, _selfApiRef);
    if (boot && typeof boot.loadZoteroIrbShieldSync === "function") {
      return boot.loadZoteroIrbShieldSync(z);
    }
    const failRes = (msg) => ({ active: true, store: null, error: msg, corruptError: msg, tokenCount: 0 });
    try {
      const keyPath =
        z && z.Prefs && typeof z.Prefs.get === "function"
          ? String(z.Prefs.get("extensions.taxonomy-triage.irb.keyPath", true) || "").trim()
          : "";
      let profileShieldPath = "";
      try {
        const profDir = (z && z.Profile && z.Profile.dir) || "";
        if (profDir) {
          const sep = profDir.indexOf("\\") !== -1 ? "\\" : "/";
          profileShieldPath = profDir.replace(/[\\/]+$/, "") + sep + "aporia-irb-shield-local-only.json";
        }
      } catch (_) {}

      const mergedEntries = [];
      const seen = new Set();
      let anyActive = false;

      if (keyPath) {
        if (typeof Components === "undefined" || !Components || !Components.classes || !Components.interfaces) {
          return { active: false, store: null, error: "", corruptError: "", tokenCount: 0 };
        }
        const probe = readLocalUtf8FileSync(keyPath);
        if (!probe.exists) {
          return failRes("Configured IRB key file not found on disk.");
        }
        let parsed;
        try {
          parsed = JSON.parse(probe.raw);
        } catch (parseErr) {
          return failRes(`Malformed IRB key file JSON: ${String((parseErr && parseErr.message) || parseErr)}`);
        }
        const v = validateAndExtractZoteroIrbStore(parsed, "IRB key file");
        if (v.error) return failRes(v.error);
        if (v.enabled && v.entries.length > 0) {
          anyActive = true;
          for (const e of v.entries) {
            const k = e.real.toLowerCase();
            if (!seen.has(k)) { seen.add(k); mergedEntries.push(e); }
          }
        }
      }

      if (profileShieldPath && profileShieldPath !== keyPath) {
        const profProbe = readLocalUtf8FileSync(profileShieldPath);
        if (profProbe.exists) {
          let parsedProf;
          try {
            parsedProf = JSON.parse(profProbe.raw);
          } catch (parseErr) {
            return failRes(`Malformed aporia-irb-shield-local-only.json: ${String((parseErr && parseErr.message) || parseErr)}`);
          }
          const vp = validateAndExtractZoteroIrbStore(parsedProf, "aporia-irb-shield-local-only.json");
          if (vp.error) return failRes(vp.error);
          if (vp.enabled && vp.entries.length > 0) {
            anyActive = true;
            for (const e of vp.entries) {
              const k = e.real.toLowerCase();
              if (!seen.has(k)) { seen.add(k); mergedEntries.push(e); }
            }
          }
        }
      }

      if (z && z.QualitativeStudio && !isDeadObj(z.QualitativeStudio)) {
        let qsRaw = null;
        if (typeof z.QualitativeStudio.getIrbStoreState === "function") {
          const qsState = z.QualitativeStudio.getIrbStoreState();
          if (qsState && qsState.corruptError) {
            return failRes(`Qualitative Studio IRB store corrupt: ${qsState.corruptError}`);
          }
          qsRaw = qsState && qsState.store;
        } else if (typeof z.QualitativeStudio.loadIrbStore === "function") {
          try {
            qsRaw = z.QualitativeStudio.loadIrbStore();
          } catch (qsErr) {
            return failRes(`Qualitative Studio IRB store corrupt: ${String((qsErr && qsErr.message) || qsErr)}`);
          }
        }
        if (qsRaw && typeof qsRaw === "object") {
          const vq = validateAndExtractZoteroIrbStore(qsRaw, "Qualitative Studio IRB store");
          if (vq.error) return failRes(vq.error);
          if (vq.enabled && vq.entries.length > 0) {
            anyActive = true;
            for (const e of vq.entries) {
              const k = e.real.toLowerCase();
              if (!seen.has(k)) { seen.add(k); mergedEntries.push(e); }
            }
          }
        }
      }

      mergedEntries.sort((a, b) => b.real.length - a.real.length);
      return {
        active: anyActive && mergedEntries.length > 0,
        store: { enabled: anyActive && mergedEntries.length > 0, entries: mergedEntries },
        error: "",
        corruptError: "",
        tokenCount: anyActive ? mergedEntries.length : 0,
      };
    } catch (err) {
      return failRes(String((err && err.message) || err || "Unreadable IRB key file"));
    }
  }

  function showZoteroShareKitNotice(z, win, headline, description) {
    try {
      if (!z || typeof z.ProgressWindow !== "function") return;
      const pw = new z.ProgressWindow({
        window: win || (typeof z.getMainWindow === "function" ? z.getMainWindow() : undefined),
        closeOnClick: true,
      });
      pw.changeHeadline(headline || "Aporia Atelier · Share Kit");
      pw.addDescription(String(description || ""));
      pw.show();
      pw.startCloseTimer(2600);
    } catch (_) {}
  }

  function applyZoteroIrbScrub(str, irbRes) {
    let out = String(str == null ? "" : str);
    if (!irbRes || !irbRes.active || !irbRes.store || !out) return out;
    const irbMod = typeof globalThis !== "undefined" ? globalThis.AporiaIrbShieldCore : null;
    if (irbMod && typeof irbMod.scrubTextWithShield === "function") {
      const res = irbMod.scrubTextWithShield(out, irbRes.store);
      if (res && typeof res.text === "string") return res.text;
    }
    out = out.normalize("NFC");
    for (const ent of irbRes.store.entries || []) {
      const pat = ent.real
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/[\s_]+/g, "[\\s_]+")
        .replace(/['\u2018\u2019]/g, "['\\u2018\\u2019]");
      out = out.replace(new RegExp(pat, "giu"), () => ent.pseudonym);
    }
    return out;
  }

  function scrubZoteroText(raw) {
    return String(raw || "")
      .replace(/(^|[^A-Za-z0-9])(?:AIza[0-9A-Za-z_-]{20,}|sk-(?:ant-(?:api\d+-)?|proj-|or-v1-|live-|test-)?[0-9A-Za-z_-]{16,}|gsk_[0-9A-Za-z_]{20,}|(?:xai|pplx)-[0-9A-Za-z_-]{20,}|hf_[0-9A-Za-z]{20,}|(?:AKIA|ASIA)[0-9A-Z]{16})\b/g, "$1<REDACTED_API_KEY>")
      .replace(/(^|[^A-Za-z0-9])(?:gh[pousr]_[0-9A-Za-z_]{20,}|github_pat_[0-9A-Za-z_]{20,})\b/g, "$1<REDACTED_TOKEN>")
      .replace(/(^|[^A-Za-z0-9])eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "$1<REDACTED_JWT>")
      .replace(/(Bearer\s+)[0-9A-Za-z._~+/=-]{16,}/gi, "$1<REDACTED_TOKEN>")
      .replace(/(["']?(?:api[_-]?key|token|secret|password|zoteroApiKey|frontierApiKey|fastApiKey)["']?\s*[:=]\s*["']?)[^\s"',}\]]{8,}/gi, "$1<REDACTED>")
      .replace(/obsidian:\/\/[^\s"'`<>|)]+/gi, "<REDACTED_OBSIDIAN_URI>")
      .replace(/"(?:file:\/\/\/|\/(?:var\/home|home|Users|root|run\/media|media|mnt)\/|~\/|[A-Za-z]:[\\/](?![\\/])|\\\\[A-Za-z0-9._-]+\\)[^"\r\n]+"/g, '"<LOCAL_PATH>"')
      .replace(/'(?:file:\/\/\/|\/(?:var\/home|home|Users|root|run\/media|media|mnt)\/|~\/|[A-Za-z]:[\\/](?![\\/])|\\\\[A-Za-z0-9._-]+\\)[^'\r\n]+'/g, "'<LOCAL_PATH>'")
      .replace(/`(?:file:\/\/\/|\/(?:var\/home|home|Users|root|run\/media|media|mnt)\/|~\/|[A-Za-z]:[\\/](?![\\/])|\\\\[A-Za-z0-9._-]+\\)[^`\r\n]+`/g, "`<LOCAL_PATH>`")
      .replace(/file:\/\/\/(?:[^\s/"'`<>|,);\]}]+(?:[ \t]+[^\s/"'`<>|,);\]}]+){0,4}\/)*[^\s/"'`<>|,);\]}]+(?:(?:[ \t]+[^\s/"'`<>|,);\]}]+){1,5}\.[A-Za-z0-9]{1,8})?/gi, "<LOCAL_PATH>")
      .replace(/\/(?:var\/home|home|Users|root|run\/media|media|mnt)\/(?:[^\s/"'`<>|,);\]}{}]+(?:[ \t]+[^\s/"'`<>|,);\]}{}]+){0,4}\/)*[^\s/"'`<>|,);\]}{}]+(?:(?:[ \t]+[^\s/"'`<>|,);\]}{}]+){1,5}\.[A-Za-z0-9]{1,8})?/g, "<LOCAL_PATH>")
      .replace(/((?:^|[\s"'`(<\[=]))~\/(?:[^\s/"'`<>|,);\]}{}]+(?:[ \t]+[^\s/"'`<>|,);\]}{}]+){0,4}\/)*[^\s/"'`<>|,);\]}{}]+(?:(?:[ \t]+[^\s/"'`<>|,);\]}{}]+){1,5}\.[A-Za-z0-9]{1,8})?/g, "$1<LOCAL_PATH>")
      .replace(/((?:^|[\s"'`(<\[=]))[A-Za-z]:[\\/](?![\\/])(?:[^\s\\/"'`<>|,);\]}{}*?]+(?:[ \t]+[^\s\\/"'`<>|,);\]}{}*?]+){0,5}[\\/])*[^\s\\/"'`<>|,);\]}{}*?]+(?:(?:[ \t]+[^\s\\/"'`<>|,);\]}{}*?]+){1,5}\.[A-Za-z0-9]{1,8})?/g, "$1<LOCAL_PATH>")
      .replace(/((?:^|[\s"'`(<\[=]))\\\\[A-Za-z0-9._-]+\\(?:[^\s\\/"'`<>|,);\]}{}*?]+(?:[ \t]+[^\s\\/"'`<>|,);\]}{}*?]+){0,5}\\)*[^\s\\/"'`<>|,);\]}{}*?]+(?:(?:[ \t]+[^\s\\/"'`<>|,);\]}{}*?]+){1,5}\.[A-Za-z0-9]{1,8})?/g, "$1<LOCAL_PATH>")
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "<REDACTED_EMAIL>")
      .replace(/(zotero:\/\/[a-z_-]+\/(?:users|groups)\/|zotero\.org\/(?:users|groups)\/)\d+/gi, "$1<LIB_ID>")
      .replace(/(\/(?:users|groups)\/)\d+(?=\/items\b|\/collections\b|\/searches\b|\/tags\b|[/?#]|$)/gi, "$1<LIB_ID>")
      .replace(/([?&](?:libraryID|userId|userID|groupId|groupID)=)\d+/gi, "$1<LIB_ID>")
      .replace(/(["']?(?:libraryID|userId|userID|groupId|groupID)["']?\s*[:=]\s*)\d+/g, "$1<LIB_ID>");
  }

  function collectZoteroLiveSnapshot(win, opts) {
    const z = getZoteroRef(win);
    const meta = resolveZoteroDoctorPlugin(opts);
    const installedPlugins = [];
    const checks = [
      { id: "zotero-library-sentinel@asstrole", name: "Library Sentinel", mod: z && z.LibrarySentinel },
      { id: "zotero-taxonomy-notetaker@asstrole", name: "Taxonomy Note-Taker", mod: z && z.TaxonomyNotetaker },
      { id: "zotero-qualitative-studio@asstrole", name: "Qualitative Studio", mod: z && z.QualitativeStudio },
      { id: "zotero-taxonomy-triage@asstrole", name: "Taxonomy Triage", mod: z && z.TaxonomyTriage },
      { id: "zotero-taxonomy-constellation@asstrole", name: "Taxonomy Constellation", mod: z && z.TaxonomyConstellation },
      { id: "zotero-evidence-loom@asstrole", name: "Evidence Loom", mod: z && z.EvidenceLoom },
      { id: "zotero-citation-provenance@asstrole", name: "Citation Provenance", mod: z && z.CitationProvenance },
      { id: "zotero-atelier-organon@asstrole", name: "Atelier Organon", mod: z && z.AtelierOrganon },
    ];
    for (const c of checks) {
      if (c.mod) {
        installedPlugins.push({
          id: c.id,
          name: c.name,
          version: String((c.mod && (c.mod.version || c.mod.api?.version)) || "installed"),
          enabled: true,
          platform: "zotero",
        });
      }
    }
    let localApiEnabled = null;
    let localPort = 23119;
    try {
      if (z && z.Prefs && typeof z.Prefs.get === "function") {
        const rawLocal = z.Prefs.get("httpServer.localAPI.enabled");
        const rawFull = z.Prefs.get("extensions.zotero.httpServer.localAPI.enabled", true);
        localApiEnabled = Boolean(rawLocal !== undefined ? rawLocal : rawFull);
        const rawPort = Number(z.Prefs.get("httpServer.port") ?? z.Prefs.get("extensions.zotero.httpServer.port", true));
        if (Number.isFinite(rawPort) && rawPort > 0) localPort = rawPort;
      }
    } catch (_) {}
    const writeBridgeOnline = Boolean(z && z.Server && z.Server.Endpoints && z.Server.Endpoints["/aporia-atelier/sync-write"]);
    const suiteEndpointOnline = Boolean(z && z.Server && z.Server.Endpoints && z.Server.Endpoints["/aporia-atelier/suite"]);
    const osFamily = (() => {
      try {
        if (z && z.isMac) return "macOS";
        if (z && z.isWin) return "Windows";
        if (z && z.isLinux) return "Linux";
      } catch (_) {}
      return "Desktop";
    })();

    let studyChronicle = null;
    try {
      const chronRt = (z && z.AporiaStudyChronicle) || null;
      if (chronRt && typeof chronRt.getTrafficLights === "function") {
        const tl = chronRt.getTrafficLights();
        const activeChron =
          typeof chronRt.getDisplayedChronicle === "function"
            ? chronRt.getDisplayedChronicle()
            : typeof chronRt.getActiveChronicle === "function"
            ? chronRt.getActiveChronicle()
            : null;
        if (tl && typeof tl === "object") {
          const stages = Array.isArray(tl.stages) ? tl.stages : [];
          const staleLevels = stages
            .filter((s) => s && s.light === "orange")
            .map((s) => s.levelCode || s.code)
            .filter(Boolean);
          const orangeCount = Number(tl.orangeCount != null ? tl.orangeCount : staleLevels.length) || 0;
          const greenCount = Number(
            tl.greenCount != null ? tl.greenCount : stages.filter((s) => s && s.light === "green").length
          ) || 0;
          const scrubbedStudyName = scrubZoteroText(
            String((activeChron && activeChron.studyName) || tl.studyName || "Active Research Study")
          );
          const studyName = scrubbedStudyName.slice(0, 64);
          studyChronicle = {
            studyName,
            orangeCount,
            greenCount,
            staleLevels,
          };
        }
      }
    } catch (_) {}

    return {
      platform: "zotero",
      hostVersion: String((z && z.version) || ""),
      osFamily,
      isMobile: false,
      sourcePluginId: meta.id,
      sourcePluginName: (opts && opts.sourcePluginName) || meta.name,
      activeTab: (opts && opts.activeTab) || "",
      activeIssue: scrubZoteroText((opts && opts.activeIssue) || ""),
      installedPlugins,
      liveSync: {
        localPort,
        localApiEnabled,
        zoteroLocalOnline: localApiEnabled,
        writeBridgeOnline,
        suiteEndpointOnline,
        pendingCount: 0,
      },
      studyChronicle,
      handymanTotal: Number(opts && opts.handymanTotal) || 0,
      handymanCategories: Array.isArray(opts && opts.handymanCategories) ? opts.handymanCategories : [],
      recentErrors: [],
    };
  }

  function copyZoteroClipboard(win, text) {
    try {
      if (win && win.navigator && win.navigator.clipboard && typeof win.navigator.clipboard.writeText === "function") {
        win.navigator.clipboard.writeText(String(text || ""));
        return true;
      }
    } catch (_) {}
    try {
      const CcRef = typeof Components !== "undefined" ? Components.classes : (win && win.Components && win.Components.classes);
      const CiRef = typeof Components !== "undefined" ? Components.interfaces : (win && win.Components && win.Components.interfaces);
      if (CcRef && CiRef) {
        const helper = CcRef["@mozilla.org/widget/clipboardhelper;1"].getService(CiRef.nsIClipboardHelper);
        helper.copyString(String(text || ""));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function openExternalUrl(win, url) {
    const targetUrl = String(url || "").trim();
    if (!targetUrl || !/^https:\/\//i.test(targetUrl)) return false;
    const z = getZoteroRef(win);
    try {
      if (z && typeof z.launchURL === "function") {
        z.launchURL(targetUrl);
        return true;
      }
    } catch (_) {}
    try {
      if (win && typeof win.open === "function") {
        win.open(targetUrl, "_blank", "noopener,noreferrer");
        return true;
      }
    } catch (_) {}
    return false;
  }

  function createDoctorIconSvg(doc, size) {
    const SVG_NS = "http://www.w3.org/2000/svg";
    const px = String(size || 14);
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.15");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const p1 = doc.createElementNS(SVG_NS, "path");
    p1.setAttribute("d", "M3.5 3.5h2.5 M12 3.5h2.5 M4.8 3.5v4.7a4.2 4.2 0 0 0 8.4 0V3.5");
    svg.appendChild(p1);
    const p2 = doc.createElementNS(SVG_NS, "path");
    p2.setAttribute("d", "M9 12.4v3.1a4.8 4.8 0 0 0 9.6 0v-2.7");
    svg.appendChild(p2);
    const c = doc.createElementNS(SVG_NS, "circle");
    c.setAttribute("cx", "18.6");
    c.setAttribute("cy", "10.2");
    c.setAttribute("r", "2.3");
    svg.appendChild(c);
    return svg;
  }

  function renderSuiteDoctorBentoSvg(theme) {
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#0b111c";
    const cell = isLight ? "#ffffff" : "#111a2b";
    const stroke = isLight ? "#cbd5e1" : "#1e3a4c";
    const emerald = isLight ? "#059669" : "#10b981";
    const teal = isLight ? "#0d9488" : "#2dd4bf";
    const violet = isLight ? "#6d28d9" : "#a78bfa";
    const muted = isLight ? "#64748b" : "#94a3b8";
    const gradId = "aa-zdoc-hub-" + (isLight ? "l" : "d") + "-" + Math.floor(Math.random() * 1e6);
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 38" width="60" height="36" role="img" aria-label="Organon Suite Doctor logo">`,
      `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#059669"/><stop offset="0.58" stop-color="#0d9488"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>`,
      `<rect x="0.5" y="0.5" width="63" height="37" rx="8.5" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
      `<rect x="4" y="4" width="24" height="30" rx="6" fill="url(#${gradId})"/>`,
      `<circle cx="9.6" cy="11.2" r="1.2" fill="#ffffff"/>`,
      `<circle cx="16.4" cy="11.2" r="1.2" fill="#ffffff"/>`,
      `<path d="M9.8 11.6 V16.0 A3.2 3.2 0 0 0 16.2 16.0 V11.6" fill="none" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<path d="M13.0 19.2 V22.4 A4.2 4.2 0 0 0 21.4 22.4 V19.7" fill="none" stroke="#ffffff" stroke-opacity="0.96" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<circle cx="21.4" cy="17.0" r="2.8" fill="#ffffff" fill-opacity="0.18" stroke="#ffffff" stroke-width="1.55"/>`,
      `<circle cx="21.4" cy="17.0" r="1.05" fill="#a7f3d0"/>`,
      `<path d="M28 13.5 C31 13.5 31 11 34 11 M28 24.5 C31 24.5 31 27 34 27" fill="none" stroke="${teal}" stroke-width="1.2" stroke-linecap="round" opacity="0.9"/>`,
      `<circle cx="31" cy="19" r="1.25" fill="${emerald}"/>`,
      `<rect x="34" y="4.5" width="26" height="13" rx="3.5" fill="${cell}" stroke="${emerald}" stroke-opacity="0.62"/>`,
      `<rect x="37.5" y="9.2" width="13.5" height="2.6" rx="1.3" fill="${emerald}" opacity="0.85"/>`,
      `<circle cx="55.5" cy="10.5" r="2.1" fill="${teal}"/>`,
      `<rect x="34" y="20.5" width="26" height="13" rx="3.5" fill="${cell}" stroke="${violet}" stroke-opacity="0.58"/>`,
      `<rect x="37.5" y="25.2" width="12" height="2.6" rx="1.3" fill="${muted}" opacity="0.78"/>`,
      `<circle cx="55.5" cy="26.5" r="2.1" fill="${violet}"/>`,
      `</svg>`,
    ].join("");
  }

  let _activeZoteroShutterCtx = null;

  function playZoteroShutterSound(win) {
    try {
      const AC = (win && (win.AudioContext || win.webkitAudioContext)) || (typeof AudioContext !== "undefined" ? AudioContext : null);
      if (!AC) return false;
      if (_activeZoteroShutterCtx && _activeZoteroShutterCtx.state !== "closed") {
        try { void _activeZoteroShutterCtx.close(); } catch (_) {}
        _activeZoteroShutterCtx = null;
      }
      const ctx = new AC();
      _activeZoteroShutterCtx = ctx;
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        try { void ctx.resume().catch(() => {}); } catch (_) {}
      }
      const now = ctx.currentTime;
      const sr = ctx.sampleRate || 44100;
      const fire = (off, fHz, peak, dur) => {
        const len = Math.max(64, Math.floor(sr * dur));
        const buf = ctx.createBuffer(1, len, sr);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(fHz, now + off);
        bp.Q.setValueAtTime(1.4, now + off);
        const g = ctx.createGain();
        g.gain.setValueAtTime(peak, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(now + off);
        src.stop(now + off + dur);
      };
      fire(0.0, 2600, 0.22, 0.028);
      fire(0.054, 1950, 0.17, 0.032);
      const timerFn = (win && win.setTimeout) || (typeof setTimeout === "function" ? setTimeout : null);
      if (timerFn) {
        timerFn(() => {
          if (_activeZoteroShutterCtx === ctx) _activeZoteroShutterCtx = null;
          try { if (ctx.state !== "closed") void ctx.close(); } catch (_) {}
        }, 240);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  // ── Shared Zotero Reactive Capture Cart Store, Drawer & Component Picker ──

  function resolveMainZoteroCompartment(win, z) {
    try {
      if (win && !win.closed && win.ZoteroPane) return win;
    } catch (_) {}
    try {
      if (z && typeof z.getActiveZoteroPane === "function") {
        const azp = z.getActiveZoteroPane();
        const aw = azp && azp.document && azp.document.defaultView;
        if (aw && !aw.closed) return aw;
      }
    } catch (_) {}
    try {
      if (z && typeof z.getMainWindow === "function") {
        const mw = z.getMainWindow();
        if (mw && !mw.closed) return mw;
      }
    } catch (_) {}
    try {
      const svc = (win && win.Services) || (typeof Services !== "undefined" ? Services : null);
      if (svc && svc.wm && typeof svc.wm.getMostRecentWindow === "function") {
        const mw = svc.wm.getMostRecentWindow("navigator:browser");
        if (mw && !mw.closed) return mw;
      }
    } catch (_) {}
    try {
      if (win && win.opener && !win.opener.closed) return win.opener;
    } catch (_) {}
    return win || (typeof globalThis !== "undefined" ? globalThis : null);
  }

  function wrapReactiveZoteroCartArray(rawArr, holderRef, hostWin) {
    let base = [];
    try {
      if (Array.isArray(rawArr)) {
        if (rawArr.__aaIsCartProxy) return rawArr;
        base = rawArr;
      }
    } catch (_) {
      base = [];
    }
    const ProxyCtor = (hostWin && typeof hostWin.Proxy === "function" && hostWin.Proxy) || (typeof Proxy === "function" ? Proxy : null);
    if (!ProxyCtor) return base;
    let scheduled = false;
    let notifyEpoch = 0;
    if (holderRef && typeof holderRef === "object") {
      holderRef._aaCancelPendingCartNotify = () => {
        notifyEpoch++;
        scheduled = false;
      };
    }
    const scheduleNotify = () => {
      if (scheduled) return;
      scheduled = true;
      const myEpoch = notifyEpoch;
      const defer = typeof queueMicrotask === "function" ? queueMicrotask : (fn) => Promise.resolve().then(fn);
      defer(() => {
        scheduled = false;
        if (myEpoch !== notifyEpoch) return;
        try {
          if (holderRef && typeof holderRef._aaCartNotifyFn === "function") {
            holderRef._aaCartNotifyFn();
          }
        } catch (_) {}
      });
    };
    return new ProxyCtor(base, {
      get(target, prop, receiver) {
        if (prop === "__aaIsCartProxy") return true;
        if (prop === "__aaRawArray") return target;
        return Reflect.get(target, prop, receiver);
      },
      set(target, prop, value, receiver) {
        const prevLen = target.length;
        const prevVal = target[prop];
        const ok = Reflect.set(target, prop, value, receiver);
        if (prop === "length" ? target.length !== prevLen : (prevVal !== value || Number.isInteger(Number(prop)))) {
          scheduleNotify();
        }
        return ok;
      },
      defineProperty(target, prop, descriptor) {
        const ok = Reflect.defineProperty(target, prop, descriptor);
        if (ok && (prop === "length" || Number.isInteger(Number(prop)))) {
          scheduleNotify();
        }
        return ok;
      },
      deleteProperty(target, prop) {
        const had = Object.prototype.hasOwnProperty.call(target, prop);
        const ok = Reflect.deleteProperty(target, prop);
        if (had) scheduleNotify();
        return ok;
      },
    });
  }

  function getZoteroCaptureCartStore(win) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.getZoteroCaptureCartStore === "function") {
      return boot.getZoteroCaptureCartStore(resolveMainZoteroCompartment(win, getZoteroRef(win)));
    }
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    const mainWin = resolveMainZoteroCompartment(win, z);
    const ArrCtor = (mainWin && typeof mainWin.Array === "function" && mainWin.Array) || Array;
    const SetCtor = (mainWin && typeof mainWin.Set === "function" && mainWin.Set) || Set;

    let cartDead = false;
    try {
      const cur = holder._aaDoctorCaptureCart;
      if (!cur || isDeadObj(cur) || isClosedWinGlobal(cur) || !Array.isArray(cur)) {
        cartDead = true;
      } else {
        void cur.length;
        if (cur.__aaIsCartProxy) void cur[0];
      }
    } catch (_) {
      cartDead = true;
    }
    if (cartDead) {
      holder._aaDoctorCaptureCart = new ArrCtor();
    }
    if (
      !holder._aaCartNotifyFn ||
      isDeadObj(holder._aaCartNotifyFn) ||
      isClosedWinGlobal(holder._aaCartNotifyFn)
    ) {
      holder._aaCartNotifyFn = () => notifyZoteroCaptureCartChanged(resolveMainZoteroCompartment(null, z));
    }
    let isProxied = false;
    try {
      isProxied = Boolean(
        holder._aaDoctorCaptureCart &&
        !isDeadObj(holder._aaDoctorCaptureCart) &&
        !isClosedWinGlobal(holder._aaDoctorCaptureCart) &&
        holder._aaDoctorCaptureCart.__aaIsCartProxy
      );
    } catch (_) {
      isProxied = false;
    }
    if (!isProxied) {
      let cloned = new ArrCtor();
      try {
        for (let i = 0; i < holder._aaDoctorCaptureCart.length; i++) {
          cloned.push(holder._aaDoctorCaptureCart[i]);
        }
      } catch (_) {}
      holder._aaDoctorCaptureCart = wrapReactiveZoteroCartArray(cloned, holder, mainWin);
    }

    let listenersDead = false;
    try {
      const ls = holder._aaDoctorCaptureCartListeners;
      if (!ls || isDeadObj(ls) || isClosedWinGlobal(ls) || typeof ls.add !== "function" || typeof ls.forEach !== "function") {
        listenersDead = true;
      } else {
        void ls.size;
      }
    } catch (_) {
      listenersDead = true;
    }
    if (listenersDead) {
      holder._aaDoctorCaptureCartListeners = new SetCtor();
    }
    if (!holder._aaCartLastCompartment) {
      holder._aaCartLastCompartment = "snaps";
    }
    if (!holder._aaAtelierCartHydrated && !holder._aaAtelierCartHydratePromise) {
      void ensureZoteroAtelierCartHydrated(mainWin);
    }
    return {
      items: holder._aaDoctorCaptureCart,
      listeners: holder._aaDoctorCaptureCartListeners,
      holder,
    };
  }

  function getZoteroShareKitCartStore(win) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.getZoteroShareKitCartStore === "function") {
      return boot.getZoteroShareKitCartStore(resolveMainZoteroCompartment(win, getZoteroRef(win)));
    }
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    const mainWin = resolveMainZoteroCompartment(win, z);
    const ArrCtor = (mainWin && typeof mainWin.Array === "function" && mainWin.Array) || Array;
    getZoteroCaptureCartStore(win);

    const cloneRecordInMainRealm = (itemObj) => {
      try {
        if (!itemObj || isDeadObj(itemObj) || isClosedWinGlobal(itemObj)) return null;
        const jsonApi = (mainWin && mainWin.JSON) || JSON;
        return jsonApi.parse(
          jsonApi.stringify({
            id: String(itemObj.id || ""),
            path: String(itemObj.path || ""),
            fileName: String(itemObj.fileName || ""),
            title: String(itemObj.title || ""),
            ext: String(itemObj.ext || ".md"),
            content: String(itemObj.content || ""),
            sizeBytes: Number(itemObj.sizeBytes) || 0,
            stageId: String(itemObj.stageId || ""),
            sourceLabel: String(itemObj.sourceLabel || ""),
            tags: Array.isArray(itemObj.tags) ? itemObj.tags.map((t) => String(t || "")).filter(Boolean) : [],
            stagedAt: Number(itemObj.stagedAt) || Date.now(),
          })
        );
      } catch (_) {
        return null;
      }
    };

    let shareDead = false;
    let hadDeadElement = false;
    let rawLen = 0;
    try {
      const cur = holder._aaShareKitCart;
      if (!cur || isDeadObj(cur) || isClosedWinGlobal(cur) || !Array.isArray(cur)) {
        shareDead = true;
      } else {
        rawLen = cur.length;
        for (let i = 0; i < rawLen; i++) {
          const el = cur[i];
          if (!el || isDeadObj(el) || isClosedWinGlobal(el)) {
            hadDeadElement = true;
          } else {
            void el.id;
          }
        }
      }
    } catch (_) {
      hadDeadElement = true;
    }
    if (shareDead) {
      holder._aaShareKitCart = wrapReactiveZoteroCartArray(new ArrCtor(), holder, mainWin);
    } else if (!holder._aaShareKitCart.__aaIsCartProxy) {
      const cloned = new ArrCtor();
      try {
        const cur = holder._aaShareKitCart;
        const n = Number(cur && cur.length) || 0;
        for (let i = 0; i < n; i++) {
          const safeClone = cloneRecordInMainRealm(cur[i]);
          if (safeClone && safeClone.id) cloned.push(safeClone);
        }
      } catch (_) {}
      holder._aaShareKitCart = wrapReactiveZoteroCartArray(cloned, holder, mainWin);
    } else if (hadDeadElement) {
      const cloned = [];
      try {
        const cur = holder._aaShareKitCart;
        const n = Number(cur && cur.length) || 0;
        for (let i = 0; i < n; i++) {
          const safeClone = cloneRecordInMainRealm(cur[i]);
          if (safeClone && safeClone.id) cloned.push(safeClone);
        }
        cur.splice(0, n, ...cloned);
      } catch (_) {
        const fallback = new ArrCtor();
        for (let j = 0; j < cloned.length; j++) fallback.push(cloned[j]);
        holder._aaShareKitCart = wrapReactiveZoteroCartArray(fallback, holder, mainWin);
      }
    }
    try {
      if (
        z &&
        (typeof z === "object" || typeof z === "function") &&
        (!z.AporiaShareKitCart ||
          isDeadObj(z.AporiaShareKitCart) ||
          isClosedWinGlobal(z.AporiaShareKitCart) ||
          typeof z.AporiaShareKitCart.getItems !== "function" ||
          !Object.prototype.hasOwnProperty.call(z.AporiaShareKitCart, "items"))
      ) {
        const apiObj = {
          _isBootstrapInstance: Boolean(_selfApiRef && _selfApiRef._isBootstrapInstance),
          stageAssets: (assets, opts) => stageZoteroShareKitAssets(resolveMainZoteroCompartment(null, z), assets, opts),
          unstageAssets: (ids, opts) => unstageZoteroShareKitAssets(resolveMainZoteroCompartment(null, z), ids, opts),
          clear: (opts) => clearZoteroShareKitCart(resolveMainZoteroCompartment(null, z), opts),
          getItems: () => getZoteroShareKitCartStore(resolveMainZoteroCompartment(null, z)).items.slice(),
        };
        try {
          Object.defineProperty(apiObj, "items", {
            enumerable: true,
            configurable: true,
            get: () => getZoteroShareKitCartStore(resolveMainZoteroCompartment(null, z)).items.slice(),
          });
        } catch (_) {
          apiObj.items = holder._aaShareKitCart;
        }
        z.AporiaShareKitCart = apiObj;
      }
    } catch (_) {}
    if (!holder._aaAtelierCartHydrated && !holder._aaAtelierCartHydratePromise) {
      void ensureZoteroAtelierCartHydrated(mainWin);
    }
    return {
      items: holder._aaShareKitCart,
      listeners: holder._aaDoctorCaptureCartListeners,
      holder,
    };
  }

  function resolveZoteroAtelierCartFilePath(z, win) {
    const core = getCore();
    const fname = (core && core.APORIA_PERSISTED_CART_FILENAME) || "aporia-atelier-cart.json";
    if (z && typeof z._mockCartFilePath === "string" && z._mockCartFilePath.trim()) {
      return z._mockCartFilePath.trim();
    }
    const profDir = z && z.Profile && typeof z.Profile.dir === "string" ? z.Profile.dir.trim() : "";
    if (profDir) {
      const pu =
        (typeof PathUtils !== "undefined" && PathUtils) ||
        (win && win.PathUtils) ||
        null;
      if (pu && typeof pu.join === "function") {
        try { return pu.join(profDir, fname); } catch (_) {}
      }
      const osp = (typeof OS !== "undefined" && OS && OS.Path) || (win && win.OS && win.OS.Path) || null;
      if (osp && typeof osp.join === "function") {
        try { return osp.join(profDir, fname); } catch (_) {}
      }
      const sep = profDir.includes("\\") ? "\\" : "/";
      return profDir.replace(/[\\/]+$/, "") + sep + fname;
    }
    try {
      const svc = (win && win.Services) || (typeof Services !== "undefined" ? Services : null);
      const { CiRef } = resolveZoteroXpcom(win);
      if (svc && svc.dirsvc && CiRef && CiRef.nsIFile) {
        const f = svc.dirsvc.get("ProfD", CiRef.nsIFile).clone();
        f.append(fname);
        if (f.path) return String(f.path);
      }
    } catch (_) {}
    return "";
  }

  async function readZoteroAtelierCartText(cartPath, win) {
    if (!cartPath) return "";
    const ioRef = resolveZoteroIoUtils(win);
    if (ioRef && typeof ioRef.readUTF8 === "function") {
      try {
        const exists = typeof ioRef.exists === "function" ? await ioRef.exists(cartPath) : true;
        if (!exists) return "";
        return String((await ioRef.readUTF8(cartPath)) || "");
      } catch (_) {
        return "";
      }
    }
    if (typeof require === "function" && typeof process !== "undefined" && process && process.versions && process.versions.node) {
      try {
        const nodeFs = require("fs");
        if (!nodeFs.existsSync(cartPath)) return "";
        return String(nodeFs.readFileSync(cartPath, "utf8") || "");
      } catch (_) {}
    }
    return "";
  }

  async function writeZoteroAtelierCartText(cartPath, jsonText, win) {
    if (!cartPath) return false;
    const ioRef = resolveZoteroIoUtils(win);
    if (ioRef && typeof ioRef.writeUTF8 === "function") {
      try {
        await ioRef.writeUTF8(cartPath, jsonText, { tmpPath: cartPath + ".tmp" });
        return true;
      } catch (_) {
        try {
          await ioRef.writeUTF8(cartPath, jsonText);
          return true;
        } catch (_2) {
          return false;
        }
      }
    }
    if (typeof require === "function" && typeof process !== "undefined" && process && process.versions && process.versions.node) {
      try {
        const nodeFs = require("fs");
        const tmp = cartPath + ".tmp";
        nodeFs.writeFileSync(tmp, jsonText, "utf8");
        nodeFs.renameSync(tmp, cartPath);
        return true;
      } catch (_) {}
    }
    return false;
  }

  async function flushPersistZoteroAtelierCart(win) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.flushPersistZoteroAtelierCart === "function") {
      return boot.flushPersistZoteroAtelierCart(resolveMainZoteroCompartment(win, getZoteroRef(win)));
    }
    const core = getCore();
    if (!core || typeof core.serializePersistedAtelierCart !== "function") return false;
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    const mainWin = resolveMainZoteroCompartment(win, z);
    if (holder._aaAtelierCartPersistTimer != null) {
      try {
        const clr = (mainWin && typeof mainWin.clearTimeout === "function" && mainWin.clearTimeout.bind(mainWin)) || clearTimeout;
        clr(holder._aaAtelierCartPersistTimer);
      } catch (_) {}
      holder._aaAtelierCartPersistTimer = null;
    }
    const cartPath = resolveZoteroAtelierCartFilePath(z, mainWin);
    if (!cartPath) return false;
    if (!holder._aaAtelierCartHydrated) {
      holder._aaAtelierCartNeedsPostHydratePersist = true;
      await ensureZoteroAtelierCartHydrated(mainWin);
    }
    try {
      const capSt = getZoteroCaptureCartStore(mainWin);
      const shareSt = getZoteroShareKitCartStore(mainWin);
      const rawSnaps = (capSt.items && capSt.items.__aaRawArray) ? capSt.items.__aaRawArray : capSt.items;
      const rawShares = (shareSt.items && shareSt.items.__aaRawArray) ? shareSt.items.__aaRawArray : shareSt.items;
      const payload = core.serializePersistedAtelierCart({
        lastActiveCompartment: holder._aaCartLastCompartment,
        viewMode: holder._aaCartViewMode,
        drawerWidthPx: holder._aaCartDrawerWidthPx,
        shareItems: Array.from(rawShares || []).filter((x) => x && !isDeadObj(x)),
        snapItems: Array.from(rawSnaps || []).filter((x) => x && !isDeadObj(x)),
      });
      const nextJson = JSON.stringify(payload, null, 2) + "\n";
      if (holder._aaAtelierCartLastWrittenJson === nextJson) return true;
      holder._aaAtelierCartWriteChain = Promise.resolve(holder._aaAtelierCartWriteChain)
        .catch(() => {})
        .then(async () => {
          const ok = await writeZoteroAtelierCartText(cartPath, nextJson, mainWin);
          if (ok) holder._aaAtelierCartLastWrittenJson = nextJson;
          return ok;
        });
      return Boolean(await holder._aaAtelierCartWriteChain);
    } catch (_) {
      return false;
    }
  }

  function schedulePersistZoteroAtelierCart(win, delayMs) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.schedulePersistZoteroAtelierCart === "function") {
      return boot.schedulePersistZoteroAtelierCart(resolveMainZoteroCompartment(win, getZoteroRef(win)), delayMs);
    }
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    const mainWin = resolveMainZoteroCompartment(win, z);
    const cartPath = resolveZoteroAtelierCartFilePath(z, mainWin);
    if (!cartPath) return;
    if (!holder._aaAtelierCartHydrated) {
      holder._aaAtelierCartNeedsPostHydratePersist = true;
      void ensureZoteroAtelierCartHydrated(mainWin);
      return;
    }
    const wait = typeof delayMs === "number" && delayMs >= 0 ? delayMs : 120;
    const setT = (mainWin && typeof mainWin.setTimeout === "function" && mainWin.setTimeout.bind(mainWin)) || setTimeout;
    const clrT = (mainWin && typeof mainWin.clearTimeout === "function" && mainWin.clearTimeout.bind(mainWin)) || clearTimeout;
    if (holder._aaAtelierCartPersistTimer != null) {
      try { clrT(holder._aaAtelierCartPersistTimer); } catch (_) {}
    }
    holder._aaAtelierCartPersistTimer = setT(() => {
      holder._aaAtelierCartPersistTimer = null;
      void flushPersistZoteroAtelierCart(mainWin);
    }, wait);
  }

  async function ensureZoteroAtelierCartHydrated(win) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.ensureZoteroAtelierCartHydrated === "function") {
      return boot.ensureZoteroAtelierCartHydrated(resolveMainZoteroCompartment(win, getZoteroRef(win)));
    }
    const core = getCore();
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    const mainWin = resolveMainZoteroCompartment(win, z);
    if (holder._aaAtelierCartHydrated) return holder._aaAtelierCartHydratedResult || null;
    if (holder._aaAtelierCartHydratePromise) return holder._aaAtelierCartHydratePromise;

    const cartPath = resolveZoteroAtelierCartFilePath(z, mainWin);
    if (!cartPath || !core || typeof core.deserializePersistedAtelierCart !== "function") {
      holder._aaAtelierCartHydrated = true;
      return null;
    }

    holder._aaAtelierCartHydratePromise = (async () => {
      let deserialized = null;
      try {
        const rawTxt = await readZoteroAtelierCartText(cartPath, mainWin);
        if (rawTxt && rawTxt.trim()) {
          deserialized = core.deserializePersistedAtelierCart(rawTxt);
        }
      } catch (_) {
        deserialized = null;
      }

      const capSt = getZoteroCaptureCartStore(mainWin);
      const shareSt = getZoteroShareKitCartStore(mainWin);
      const rawSnaps = (capSt.items && capSt.items.__aaRawArray) ? capSt.items.__aaRawArray : capSt.items;
      const rawShares = (shareSt.items && shareSt.items.__aaRawArray) ? shareSt.items.__aaRawArray : shareSt.items;
      const jsonApi = (mainWin && mainWin.JSON) || JSON;
      const cloneMain = (obj) => jsonApi.parse(jsonApi.stringify(obj));
      let changed = false;

      if (deserialized && deserialized.ok) {
        const irbRes = deserialized.shareItems.length > 0 ? loadZoteroIrbShieldSync(z) : null;
        const canScrubIrb = Boolean(irbRes && !irbRes.error);

        if (!holder._aaClearedShareBeforeHydrate && deserialized.shareItems.length > 0) {
          const seenShare = new Set(
            Array.from(rawShares || []).map((it) => it && !isDeadObj(it) && (it.id || it.path)).filter(Boolean)
          );
          const prependShares = [];
          for (let i = 0; i < deserialized.shareItems.length; i++) {
            const sIt = deserialized.shareItems[i];
            if (!sIt) continue;
            const key = sIt.id || sIt.path;
            if (!key || seenShare.has(key)) continue;
            const checkTarget = sIt.path || sIt.fileName || sIt.title || "";
            if (ZOTERO_BLOCKED_IRB_RE.test(checkTarget) || core.isShareKitBlockedIrbPath(checkTarget)) continue;
            if (sIt.content && UNIFIED_ZOTERO_IRB_SCHEMA_RE.test(sIt.content)) continue;
            seenShare.add(key);
            const cleanShare = canScrubIrb
              ? Object.assign({}, sIt, {
                  title: applyZoteroIrbScrub(scrubZoteroText(sIt.title), irbRes),
                  fileName: applyZoteroIrbScrub(scrubZoteroText(sIt.fileName), irbRes),
                  content: sIt.content ? applyZoteroIrbScrub(sIt.content, irbRes) : "",
                })
              : Object.assign({}, sIt);
            prependShares.push(cloneMain(cleanShare));
          }
          if (prependShares.length > 0) {
            if (rawShares.length > 0) holder._aaAtelierCartNeedsPostHydratePersist = true;
            rawShares.unshift(...prependShares);
            changed = true;
          }
        }

        if (!holder._aaClearedSnapsBeforeHydrate && deserialized.snapItems.length > 0) {
          const seenSnaps = new Set(
            Array.from(rawSnaps || []).map((it) => it && !isDeadObj(it) && it.id).filter(Boolean)
          );
          const prependSnaps = [];
          for (let i = 0; i < deserialized.snapItems.length; i++) {
            const sn = deserialized.snapItems[i];
            if (!sn || !sn.id || seenSnaps.has(sn.id)) continue;
            if (sn.isImage !== false && !isValidZoteroRasterDataUrl(sn.origDataUrl)) continue;
            if (isBlockedZoteroIrbFile({ name: sn.filename }) || ZOTERO_BLOCKED_IRB_RE.test(sn.filename || "")) continue;
            seenSnaps.add(sn.id);
            prependSnaps.push(cloneMain(sn));
          }
          if (prependSnaps.length > 0) {
            if (rawSnaps.length > 0) holder._aaAtelierCartNeedsPostHydratePersist = true;
            const room = Math.max(0, 12 - rawSnaps.length);
            if (room > 0) {
              rawSnaps.unshift(...prependSnaps.slice(0, room));
              renumberZoteroCartItems(rawSnaps);
              changed = true;
            }
          }
        }

        if (!holder._aaUserSetCompartment && deserialized.lastActiveCompartment) {
          holder._aaCartLastCompartment = deserialized.lastActiveCompartment === "share" ? "share" : "snaps";
        }
        if (!holder._aaCartViewMode && deserialized.viewMode) {
          holder._aaCartViewMode = deserialized.viewMode;
        }
        if (!holder._aaCartDrawerWidthPx && deserialized.drawerWidthPx >= 360) {
          holder._aaCartDrawerWidthPx = deserialized.drawerWidthPx;
        }
      }

      holder._aaAtelierCartHydrated = true;
      holder._aaAtelierCartHydratedResult = deserialized;

      if (
        rawShares.length > 0 &&
        z &&
        z.TaxonomyTriage &&
        z.TaxonomyTriage.api &&
        typeof z.TaxonomyTriage.api.stageAssetsInShareKit === "function"
      ) {
        try {
          z.TaxonomyTriage.api.stageAssetsInShareKit(
            Array.from(rawShares).map((it) => it && it.id).filter(Boolean),
            { _fromUniversalCart: true }
          );
        } catch (_) {}
      }
      if (changed) {
        notifyZoteroCaptureCartChanged(mainWin, { skipPersist: true });
      }
      if (holder._aaAtelierCartNeedsPostHydratePersist) {
        holder._aaAtelierCartNeedsPostHydratePersist = false;
        schedulePersistZoteroAtelierCart(mainWin, 60);
      }
      return deserialized;
    })();

    return holder._aaAtelierCartHydratePromise;
  }

  function pulseZoteroShareCartButtons(win) {
    try {
      const wins = new Set();
      if (win && !isDeadObj(win) && !win.closed) wins.add(win);
      try { if (win && win.opener && !isDeadObj(win.opener) && !win.opener.closed) wins.add(win.opener); } catch (_) {}
      const svc = (win && win.Services) || (typeof Services !== "undefined" ? Services : null);
      if (svc && svc.wm && typeof svc.wm.getEnumerator === "function") {
        const en = svc.wm.getEnumerator(null);
        while (en && en.hasMoreElements && en.hasMoreElements()) {
          try {
            const w = en.getNext();
            if (w && !w.closed) wins.add(w);
          } catch (_) {}
        }
      }
      for (const w of wins) {
        try {
          const d = w.document;
          if (!d || typeof d.querySelectorAll !== "function") continue;
          const btns = d.querySelectorAll("button.aa-zcart-icon-btn");
          for (let i = 0; i < btns.length; i++) {
            const b = btns[i];
            if (!b || !b.classList) continue;
            b.classList.remove("is-share-pulse");
            void b.offsetWidth;
            b.classList.add("is-share-pulse");
            const clearTimer = (w && typeof w.setTimeout === "function") ? w.setTimeout.bind(w) : setTimeout;
            clearTimer(() => {
              try { if (!isDeadObj(b) && b.classList) b.classList.remove("is-share-pulse"); } catch (_) {}
            }, 700);
          }
        } catch (_) {}
      }
    } catch (_) {}
  }

  async function stageZoteroShareKitAssets(winOrDoc, assetsOrIds, opts) {
    const win = winOrDoc && winOrDoc.defaultView ? winOrDoc.defaultView : winOrDoc;
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.stageZoteroShareKitAssets === "function") {
      return boot.stageZoteroShareKitAssets(win, assetsOrIds, opts);
    }
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const z = getZoteroRef(win);
    const mainWin = resolveMainZoteroCompartment(win, z);
    const jsonApi = (mainWin && mainWin.JSON) || JSON;
    const shareSt = getZoteroShareKitCartStore(mainWin);
    const irbRes = loadZoteroIrbShieldSync(z);
    if (irbRes.error) {
      if (!o.silent) {
        showZoteroShareKitNotice(z, win || mainWin, "⛔ IRB Shield Fail-Closed Block", irbRes.error);
      }
      return { ok: false, irbError: irbRes.error, blockedIrbCount: 0, stagedCount: 0, ids: [], totalStagedCount: shareSt.items.length };
    }
    const scrubWithIrb = (txt) => applyZoteroIrbScrub(scrubZoteroText(txt), irbRes);
    const rawList = Array.isArray(assetsOrIds) ? assetsOrIds : [assetsOrIds];

    const stagedIds = [];
    const newlyAddedIds = [];
    const triageForwardEntries = [];
    let blockedIrbCount = 0;

    for (let i = 0; i < rawList.length; i++) {
      const entry = rawList[i];
      if (!entry) continue;
      let id = "";
      let pathStr = "";
      let fileName = "";
      let title = "";
      let ext = ".md";
      let content = "";
      let stageId = String(o.stageId || "").trim();
      let sourceLabel = String(o.sourceLabel || "").trim();
      const safeTags = [];
      let sizeBytes = 0;

      if (typeof entry === "string" || typeof entry === "number") {
        const rawId = String(entry).trim();
        if (!rawId) continue;
        if (
          ZOTERO_BLOCKED_IRB_RE.test(rawId) ||
          (core && typeof core.isShareKitBlockedIrbPath === "function" && core.isShareKitBlockedIrbPath(rawId))
        ) {
          blockedIrbCount += 1;
          continue;
        }
        id = /^\d+$/.test(rawId) ? `zitem_${rawId}` : rawId;
        title = scrubWithIrb(id);
        fileName = `${scrubWithIrb(id).replace(/[^a-zA-Z0-9._-]+/g, "_") || "item"}.md`;
        // Hydrate Zotero item/note content if zitem_<id>
        const mItem = /^zitem_(\d+)$/.exec(id);
        if (mItem && z && z.Items) {
          try {
            const zIt = typeof z.Items.getAsync === "function" ? await z.Items.getAsync(Number(mItem[1])) : z.Items.get(Number(mItem[1]));
            if (zIt && !zIt.deleted) {
              if (typeof zIt.isNote === "function" && zIt.isNote() && typeof zIt.getNote === "function") {
                const rawNote = String(zIt.getNote() || "");
                if (UNIFIED_ZOTERO_IRB_SCHEMA_RE.test(rawNote)) {
                  blockedIrbCount += 1;
                  continue;
                }
                const plain = rawNote.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
                title = scrubWithIrb(String(zIt.getNoteTitle ? zIt.getNoteTitle() : plain.slice(0, 56) || id).trim());
                fileName = `${title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 48) || id}.md`;
                content = scrubWithIrb(plain);
              } else {
                const t = (typeof zIt.getField === "function" && zIt.getField("title")) || id;
                const yr = (typeof zIt.getField === "function" && zIt.getField("date")) || "";
                const doi = (typeof zIt.getField === "function" && zIt.getField("DOI")) || "";
                const abs = (typeof zIt.getField === "function" && zIt.getField("abstractNote")) || "";
                title = scrubWithIrb(String(t).trim());
                fileName = `${title.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 48) || id}.md`;
                content = scrubWithIrb(`# ${title}\n\n- **Date:** ${yr}\n${doi ? `- **DOI:** https://doi.org/${doi}\n` : ""}\n## Abstract\n\n${abs || "_No abstract recorded._"}\n`);
              }
              sizeBytes = content.length;
            }
          } catch (_) {}
        }
        triageForwardEntries.push(String(id));
      } else if (typeof entry === "object") {
        pathStr = String(entry.filePath || entry.path || "").trim();
        fileName = String(entry.fileName || entry.filename || (pathStr ? pathStr.split(/[\\/]/).pop() : "") || entry.title || "deliverable.md").trim();
        const checkPath = pathStr || fileName || String(entry.title || "");
        if (
          ZOTERO_BLOCKED_IRB_RE.test(checkPath) ||
          (core && typeof core.isShareKitBlockedIrbPath === "function" && core.isShareKitBlockedIrbPath(checkPath))
        ) {
          blockedIrbCount += 1;
          continue;
        }
        let rawText = typeof entry.content === "string"
          ? entry.content
          : (typeof entry.virtualTextContent === "string" ? entry.virtualTextContent : "");
        if (!rawText && pathStr) {
          try {
            const diskProbe = readLocalUtf8FileSync(pathStr);
            if (diskProbe.exists) rawText = diskProbe.raw;
          } catch (_) {}
        }
        if (rawText && UNIFIED_ZOTERO_IRB_SCHEMA_RE.test(rawText)) {
          blockedIrbCount += 1;
          continue;
        }
        content = rawText ? scrubWithIrb(rawText) : "";
        const dotIdx = fileName.lastIndexOf(".");
        ext = String(entry.ext || (dotIdx >= 0 ? fileName.slice(dotIdx) : ".md")).toLowerCase();
        if (!ext.startsWith(".")) ext = "." + ext;
        if (!/\.[a-z0-9]+$/i.test(fileName)) fileName += ext;
        fileName = scrubWithIrb(fileName);
        title = scrubWithIrb(String(entry.title || fileName).trim());
        id = String(entry.id || pathStr || ("ext_" + fileName.replace(/[^a-zA-Z0-9_-]+/g, "_"))).trim();
        stageId = String(entry.stageId || stageId || "").trim();
        sourceLabel = String(entry.sourceLabel || entry.sourcePlugin || entry.collection || sourceLabel || "").trim();
        if (Array.isArray(entry.tags)) {
          for (let ti = 0; ti < entry.tags.length; ti++) {
            const tg = String(entry.tags[ti] || "").trim();
            if (tg) safeTags.push(tg);
          }
        }
        sizeBytes = Number(entry.sizeBytes) || (content ? content.length : 0);

        const fwd = jsonApi.parse(
          jsonApi.stringify({
            id: String(id),
            title: String(title),
            fileName: String(fileName),
            ext: String(ext),
            content: String(content),
            stageId: String(stageId),
            sourceLabel: String(sourceLabel),
            collection: String(sourceLabel || "Suite Staged"),
            tags: safeTags,
          })
        );
        triageForwardEntries.push(fwd);
      }

      if (!id) continue;
      // Deep-clone strictly in main Zotero compartment via mainWin.JSON to prevent JSMSG_DEAD_OBJECT on child dialog close
      const rec = jsonApi.parse(
        jsonApi.stringify({
          id: String(id),
          path: String(pathStr),
          fileName: String(fileName),
          title: String(title),
          ext: String(ext),
          content: String(content),
          sizeBytes: Number(sizeBytes) || 0,
          stageId: String(stageId),
          sourceLabel: String(sourceLabel),
          tags: safeTags,
          stagedAt: Date.now(),
        })
      );

      const existingIdx = shareSt.items.findIndex((x) => x && !isDeadObj(x) && x.id === rec.id);
      if (existingIdx >= 0) {
        const prev = shareSt.items[existingIdx];
        if (!rec.content && prev && !isDeadObj(prev) && prev.content) rec.content = scrubWithIrb(String(prev.content));
        if (!rec.sizeBytes && prev && !isDeadObj(prev) && prev.sizeBytes) rec.sizeBytes = Number(prev.sizeBytes);
        shareSt.items.splice(existingIdx, 1, rec);
      } else {
        shareSt.items.push(rec);
        newlyAddedIds.push(rec.id);
      }
      stagedIds.push(rec.id);
    }

    if (blockedIrbCount > 0 && !o.silent) {
      showZoteroShareKitNotice(
        z,
        win || mainWin,
        "🛡️ IRB Shield Blocked Restricted File(s)",
        `IRB Shield blocked ${blockedIrbCount} local-only / pseudonym-key file(s) from entering the Share Kit.`
      );
    }

    if (!stagedIds.length) {
      return { ok: false, blockedIrbCount, stagedCount: 0, ids: [], totalStagedCount: shareSt.items.length };
    }

    shareSt.holder._aaCartLastCompartment = "share";
    notifyZoteroCaptureCartChanged(mainWin);
    if (!o.skipPulse) {
      pulseZoteroShareCartButtons(win || mainWin);
    }

    // Forward-sync silently into Taxonomy Triage Share Kit when installed (without force-popping Command Center unless openShareTab === true)
    if (!o._fromTriageSync && z && z.TaxonomyTriage && z.TaxonomyTriage.api && typeof z.TaxonomyTriage.api.stageAssetsInShareKit === "function") {
      try {
        await z.TaxonomyTriage.api.stageAssetsInShareKit(triageForwardEntries, {
          parentWin: o.parentWin || win || mainWin,
          openShareTab: Boolean(o.openShareTab),
          silentOpenWindow: !o.openShareTab,
          _fromUniversalCart: true,
        });
      } catch (triageErr) {
        const errMsg = String((triageErr && triageErr.message) || triageErr || "");
        if (/irb/i.test(errMsg)) {
          if (newlyAddedIds.length) {
            unstageZoteroShareKitAssets(mainWin, newlyAddedIds, { _fromTriageSync: true });
          }
          if (!o.silent) {
            showZoteroShareKitNotice(z, win || mainWin, "⛔ IRB Shield Fail-Closed Block", errMsg);
          }
          return { ok: false, irbError: errMsg, blockedIrbCount, stagedCount: 0, ids: [], totalStagedCount: shareSt.items.length };
        }
      }
    } else if (o.openCartDrawer || (o.openShareTab && !(z && z.TaxonomyTriage && z.TaxonomyTriage.api))) {
      const targetDoc = (winOrDoc && winOrDoc.nodeType === 9) ? winOrDoc : (win && win.document);
      if (targetDoc) {
        openZoteroCaptureCartDrawer(targetDoc, { initialCompartment: "share", toggle: false });
      }
    }

    return { ok: true, blockedIrbCount, stagedCount: stagedIds.length, ids: stagedIds, totalStagedCount: shareSt.items.length };
  }

  function unstageZoteroShareKitAssets(win, idsOrList, opts) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.unstageZoteroShareKitAssets === "function") {
      return boot.unstageZoteroShareKitAssets(win, idsOrList, opts);
    }
    const o = opts && typeof opts === "object" ? opts : {};
    const z = getZoteroRef(win);
    const mainWin = resolveMainZoteroCompartment(win, z);
    const shareSt = getZoteroShareKitCartStore(mainWin);
    const raw = Array.isArray(idsOrList) ? idsOrList : [idsOrList];
    const targets = new Set(raw.map((x) => String(x || "").trim()).filter(Boolean));
    if (!targets.size) return;
    for (let i = shareSt.items.length - 1; i >= 0; i--) {
      const it = shareSt.items[i];
      if (!it || isDeadObj(it) || targets.has(it.id) || (it.path && targets.has(it.path))) {
        shareSt.items.splice(i, 1);
      }
    }
    notifyZoteroCaptureCartChanged(mainWin);
    if (!o._fromTriageSync && z && z.TaxonomyTriage && z.TaxonomyTriage.api && typeof z.TaxonomyTriage.api.unstageAssetsFromShareKit === "function") {
      try {
        z.TaxonomyTriage.api.unstageAssetsFromShareKit(Array.from(targets), { _fromUniversalCart: true });
      } catch (_) {}
    }
  }

  function clearZoteroShareKitCart(win, opts) {
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.clearZoteroShareKitCart === "function") {
      return boot.clearZoteroShareKitCart(win, opts);
    }
    const o = opts && typeof opts === "object" ? opts : {};
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    if (!holder._aaAtelierCartHydrated) {
      holder._aaClearedShareBeforeHydrate = true;
    }
    const mainWin = resolveMainZoteroCompartment(win, z);
    const shareSt = getZoteroShareKitCartStore(mainWin);
    shareSt.items.splice(0, shareSt.items.length);
    notifyZoteroCaptureCartChanged(mainWin);
    if (!o._fromTriageSync && z && z.TaxonomyTriage && z.TaxonomyTriage.api && typeof z.TaxonomyTriage.api.clearShareKitCart === "function") {
      try {
        z.TaxonomyTriage.api.clearShareKitCart({ _fromUniversalCart: true });
      } catch (_) {}
    }
  }

  function copyZoteroShareString(text) {
    const val = String(text == null ? "" : text);
    if (!val) return false;
    try {
      const Cc = typeof Components !== "undefined" ? Components.classes : null;
      const Ci = typeof Components !== "undefined" ? Components.interfaces : null;
      if (Cc && Ci && Cc["@mozilla.org/widget/clipboardhelper;1"]) {
        Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(val);
        return true;
      }
    } catch (_) {}
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(val);
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function saveZoteroShareKitZipViaPicker(doc, win, shareItems) {
    const core = getCore();
    if (!core || typeof core.buildPureStoreZipBytes !== "function") return { ok: false };
    const z = getZoteroRef(win);
    const irbRes = loadZoteroIrbShieldSync(z);
    if (irbRes.error) {
      showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", irbRes.error);
      return { ok: false, irbError: irbRes.error };
    }
    const scrubWithIrb = (txt) => applyZoteroIrbScrub(scrubZoteroText(txt), irbRes);
    const list = Array.isArray(shareItems) ? shareItems : [];
    const entries = [];
    const safeItems = [];

    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || isDeadObj(it)) continue;
      const checkTarget = it.path || it.fileName || it.title || "";
      if (ZOTERO_BLOCKED_IRB_RE.test(checkTarget) || core.isShareKitBlockedIrbPath(checkTarget)) continue;
      let txt = String(it.content || "");
      if (!txt && it.path && typeof IOUtils !== "undefined" && typeof IOUtils.readUTF8 === "function") {
        try { txt = await IOUtils.readUTF8(it.path); } catch (_) {}
      }
      if (txt && UNIFIED_ZOTERO_IRB_SCHEMA_RE.test(txt)) continue;
      const cleanTxt = scrubWithIrb(txt);
      const cleanFn = scrubWithIrb(it.fileName || it.title || `deliverable_${i + 1}.md`);
      const cleanTitle = scrubWithIrb(it.title || cleanFn);
      const entryName = core.sanitizeShareZipEntryName(cleanFn, safeItems.length);
      safeItems.push({
        title: cleanTitle,
        fileName: entryName,
        stageId: it.stageId || "",
        sourceLabel: it.sourceLabel || "",
        content: cleanTxt,
        sizeBytes: cleanTxt.length,
      });
      entries.push({ name: entryName, content: cleanTxt });
    }
    if (!entries.length) return { ok: false, reason: "empty" };

    const stamp = new Date().toISOString().slice(0, 10);
    const manifestMd = scrubWithIrb(
      core.buildShareKitManifestMarkdown(safeItems, {
        dateISO: stamp,
        hostLabel: "Aporia Atelier · Zotero Desktop",
      })
    );
    entries.unshift({ name: "00_Contents.md", content: manifestMd });
    const zipBytes = core.buildPureStoreZipBytes(entries);
    const defaultName = `Aporia_Colleague_Share_Kit_${stamp}.zip`;
    const saveRes = await promptAndWriteZoteroSaveFile(win, {
      title: "Save Aporia Colleague Share Kit (.zip)",
      defaultName,
      defaultExt: "zip",
      filterLabel: "ZIP Archive (*.zip)",
      filterMask: "*.zip",
      payload: zipBytes,
    });
    if (saveRes.cancelled) return { ok: false, cancelled: true };
    if (!saveRes.ok) {
      showZoteroShareKitNotice(z, win, "⚠️ Could Not Save Share Kit (.zip)", saveRes.error || "Unknown file write error.");
      return { ok: false, error: saveRes.error || "Save failed" };
    }
    showZoteroShareKitNotice(z, win, "📦 Saved Colleague Share Kit (.zip)", `${safeItems.length} deliverable(s) + 00_Contents.md`);
    return { ok: true, path: saveRes.path, count: safeItems.length };
  }

  function appendZoteroInlineMdTokens(doc, parent, rawLine, win) {
    const core = getCore();
    const txt = String(rawLine == null ? "" : rawLine);
    if (!core || typeof core.tokenizeMarkdownInline !== "function") {
      parent.appendChild(doc.createTextNode(txt));
      return;
    }
    const z = getZoteroRef(win);
    const tokens = core.tokenizeMarkdownInline(txt);
    const appendTokens = (hostEl, list) => {
      for (let i = 0; i < list.length; i++) {
        const tok = list[i];
        if (!tok) continue;
        if (tok.type === "text") {
          hostEl.appendChild(doc.createTextNode(tok.value));
        } else if (tok.type === "code") {
          hostEl.appendChild(h(doc, "code", "aa-zshare-md-inline-code", tok.value));
        } else if (tok.type === "strong") {
          const st = h(doc, "strong", "");
          if (Array.isArray(tok.children) && tok.children.length > 0) {
            appendTokens(st, tok.children);
          } else {
            st.textContent = tok.value;
          }
          hostEl.appendChild(st);
        } else if (tok.type === "em") {
          const em = h(doc, "em", "");
          if (Array.isArray(tok.children) && tok.children.length > 0) {
            appendTokens(em, tok.children);
          } else {
            em.textContent = tok.value;
          }
          hostEl.appendChild(em);
        } else if (tok.type === "strong_em") {
          const st = h(doc, "strong", "");
          st.appendChild(h(doc, "em", "", tok.value));
          hostEl.appendChild(st);
        } else if (tok.type === "mark") {
          hostEl.appendChild(h(doc, "mark", "aa-zshare-md-mark", tok.value));
        } else if (tok.type === "del") {
          hostEl.appendChild(h(doc, "span", "aa-zshare-md-del", tok.value));
        } else if (tok.type === "wikilink") {
          const chip = h(doc, "span", "aa-zshare-md-wikilink", `📄 ${tok.value}`);
          chip.setAttribute("title", tok.target || tok.value);
          hostEl.appendChild(chip);
        } else if (tok.type === "link") {
          const isSafeHttps = /^https:\/\//i.test(String(tok.href || ""));
          if (isSafeHttps && z && typeof z.launchURL === "function") {
            const btn = h(doc, "button", "aa-zshare-md-link", `${tok.value} ↗`);
            btn.setAttribute("type", "button");
            btn.setAttribute("title", tok.href);
            btn.addEventListener("click", () => {
              try { z.launchURL(tok.href); } catch (_) {}
            });
            hostEl.appendChild(btn);
          } else {
            const sp = h(doc, "span", "aa-zshare-md-link", isSafeHttps ? `${tok.value} ↗` : tok.value);
            sp.setAttribute("title", tok.href || tok.value);
            hostEl.appendChild(sp);
          }
        } else if (tok.type === "img_badge") {
          hostEl.appendChild(h(doc, "span", "aa-zshare-md-wikilink", `🖼️ ${tok.value || "Figure"}`));
        } else {
          hostEl.appendChild(doc.createTextNode(String(tok.value || "")));
        }
      }
    };
    appendTokens(parent, tokens);
  }

  function renderZoteroSafeMarkdownDom(doc, host, mdText, opts) {
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc && doc.defaultView;
    const theme = o.theme || detectTheme(doc);
    const wrap = h(doc, "div", "aa-zshare-md-preview");

    const model = core && typeof core.prepareMarkdownVisualPeekModel === "function"
      ? core.prepareMarkdownVisualPeekModel(mdText, o)
      : { chronicle: null, frontmatter: { hasFrontmatter: false, primaryEntries: [], tags: [], extraEntries: [] }, blocks: [{ type: "paragraph", text: String(mdText || "") }] };

    const scrollToStageAnchor = (code) => {
      if (!code || typeof wrap.querySelector !== "function") return;
      const target = wrap.querySelector(`[data-aa-stage-anchor="${code}"]`);
      if (!target) return;
      if (typeof target.scrollIntoView === "function") {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (target.classList) target.classList.add("is-stage-spotlight");
      const setT = (win && typeof win.setTimeout === "function" && win.setTimeout.bind(win)) || setTimeout;
      setT(() => {
        try { if (target.classList) target.classList.remove("is-stage-spotlight"); } catch (_) {}
      }, 1100);
    };

    // 1. Avionics Executive Telemetry Deck for Study Chronicle (.md)
    if (model.chronicle && model.chronicle.chronicle && model.chronicle.traffic) {
      const cInfo = model.chronicle;
      const chron = cInfo.chronicle;
      const tr = cInfo.traffic;
      const chronDeck = h(doc, "div", "aa-zshare-chron-deck");
      const topRow = h(doc, "div", "aa-zshare-chron-top");
      const leftCol = h(doc, "div", "aa-zshare-chron-title-col");
      leftCol.appendChild(
        h(
          doc,
          "div",
          "aa-zshare-chron-kicker",
          cInfo.kind === "single-level" && cInfo.levelCode
            ? `STUDY CHRONICLE STAGE SLICE · ${cInfo.levelCode} TELEMETRY`
            : "L0 → L5 STUDY CHRONICLE · LIVE REPRODUCIBILITY TELEMETRY"
        )
      );
      leftCol.appendChild(h(doc, "div", "aa-zshare-chron-title", chron.studyName || "Active Research Study"));
      const subFacts = [];
      if (chron.updatedAt) subFacts.push(`Updated ${String(chron.updatedAt).slice(0, 16).replace("T", " ")}`);
      const ckCount = (chron.cohort && Array.isArray(chron.cohort.citekeys) && chron.cohort.citekeys.length) || 0;
      if (ckCount > 0) subFacts.push(`${ckCount.toLocaleString("en-US")} cohort @citekeys`);
      if (subFacts.length > 0) {
        leftCol.appendChild(h(doc, "div", "aa-zshare-chron-sub", subFacts.join(" · ")));
      }
      topRow.appendChild(leftCol);

      const counters = h(doc, "div", "aa-zshare-chron-counters");
      const mkCnt = (dotCls, lbl) => {
        const sp = h(doc, "span", "aa-zshare-chron-counter");
        sp.appendChild(h(doc, "span", `aa-zshare-led ${dotCls}`));
        sp.appendChild(h(doc, "span", "", lbl));
        return sp;
      };
      counters.appendChild(mkCnt("is-emerald", `${tr.greenCount || 0} FRESH`));
      if ((tr.orangeCount || 0) > 0) counters.appendChild(mkCnt("is-amber", `${tr.orangeCount} STALE`));
      counters.appendChild(mkCnt("is-slate", `${tr.offCount || 0} UNRUN`));
      topRow.appendChild(counters);
      chronDeck.appendChild(topRow);

      if (core && typeof core.renderChronicleExecutiveFunnelSVG === "function" && cInfo.kind !== "single-level") {
        const fHost = h(doc, "div", "aa-zshare-chron-funnel");
        appendSafeSvg(doc, fHost, core.renderChronicleExecutiveFunnelSVG(chron, tr, theme));
        fHost.addEventListener("click", (ev) => {
          const hit = ev.target && typeof ev.target.closest === "function" ? ev.target.closest("[data-chronicle-level]") : null;
          if (hit) scrollToStageAnchor(hit.getAttribute("data-chronicle-level"));
        });
        chronDeck.appendChild(fHost);
      }

      if (Array.isArray(tr.stages) && tr.stages.length > 0 && cInfo.kind !== "single-level") {
        const jumpBar = h(doc, "div", "aa-zshare-chron-jump-bar");
        for (let si = 0; si < tr.stages.length; si++) {
          const st = tr.stages[si];
          const jBtn = h(doc, "button", `aa-zshare-chron-jump-btn is-${st.light || "grey"}`);
          jBtn.setAttribute("type", "button");
          jBtn.setAttribute("title", `Jump to ${st.code} — ${st.title} (${st.statusLabel})`);
          jBtn.appendChild(h(doc, "span", "aa-zshare-jump-dot"));
          jBtn.appendChild(h(doc, "span", "", st.code));
          jBtn.addEventListener("click", () => scrollToStageAnchor(st.code));
          jumpBar.appendChild(jBtn);
        }
        chronDeck.appendChild(jumpBar);
      }
      wrap.appendChild(chronDeck);
    }

    // 2. Structured Document Metadata Frontmatter Deck
    if (model.frontmatter && model.frontmatter.hasFrontmatter) {
      const fm = model.frontmatter;
      const fmDeck = h(doc, "div", "aa-zshare-fm-deck");
      const fmHead = h(doc, "div", "aa-zshare-fm-head");
      fmHead.appendChild(h(doc, "span", "aa-zshare-fm-kicker", "DOCUMENT METADATA"));
      let extraGrid = null;
      if (fm.extraEntries.length > 0) {
        const moreBtn = h(doc, "button", "aa-zshare-fm-more-btn", `+${fm.extraEntries.length} more fields`);
        moreBtn.setAttribute("type", "button");
        let openExtra = false;
        moreBtn.addEventListener("click", () => {
          openExtra = !openExtra;
          moreBtn.textContent = openExtra ? "Hide extra fields" : `+${fm.extraEntries.length} more fields`;
          if (extraGrid) extraGrid.style.display = openExtra ? "" : "none";
        });
        fmHead.appendChild(moreBtn);
      }
      fmDeck.appendChild(fmHead);

      const appendFmCells = (gridEl, list) => {
        for (let ei = 0; ei < list.length; ei++) {
          const ent = list[ei];
          const cell = h(doc, "div", "aa-zshare-fm-cell");
          cell.appendChild(h(doc, "div", "aa-zshare-fm-key", ent.label));
          cell.appendChild(h(doc, "div", "aa-zshare-fm-val", ent.value));
          gridEl.appendChild(cell);
        }
      };

      if (fm.primaryEntries.length > 0) {
        const grid = h(doc, "div", "aa-zshare-fm-grid");
        appendFmCells(grid, fm.primaryEntries);
        fmDeck.appendChild(grid);
      }
      if (fm.extraEntries.length > 0) {
        extraGrid = h(doc, "div", "aa-zshare-fm-grid");
        extraGrid.style.display = "none";
        appendFmCells(extraGrid, fm.extraEntries);
        fmDeck.appendChild(extraGrid);
      }
      if (fm.tags.length > 0) {
        const tagRow = h(doc, "div", "aa-zshare-fm-tags");
        for (let ti = 0; ti < fm.tags.length; ti++) {
          tagRow.appendChild(h(doc, "span", "aa-zshare-fm-tag", `#${fm.tags[ti]}`));
        }
        fmDeck.appendChild(tagRow);
      }
      wrap.appendChild(fmDeck);
    }

    // 3. Clean Zero-Comment Scholarly Markdown Blocks
    for (let bi = 0; bi < model.blocks.length; bi++) {
      const blk = model.blocks[bi];
      if (!blk) continue;

      if (blk.type === "heading") {
        const tag = blk.level === 1 ? "h2" : blk.level === 2 ? "h3" : blk.level === 3 ? "h4" : "h5";
        const hEl = h(doc, tag, `aa-zshare-md-h is-h${blk.level}${blk.stageAnchor ? " is-stage-heading" : ""}`);
        if (blk.stageAnchor) hEl.setAttribute("data-aa-stage-anchor", blk.stageAnchor);
        appendZoteroInlineMdTokens(doc, hEl, blk.text, win);
        wrap.appendChild(hEl);
        continue;
      }

      if (blk.type === "chronicle_level_meta" && blk.meta) {
        const metaBox = h(doc, "div", "aa-zshare-level-meta");
        if (Array.isArray(blk.meta.paletteSlots) && blk.meta.paletteSlots.length > 0) {
          metaBox.appendChild(h(doc, "div", "aa-zshare-level-meta-kicker", `ACTIVE ${blk.meta.paletteSlots.length}-SLOT SEMANTIC CODING PALETTE`));
          const swGrid = h(doc, "div", "aa-zshare-swatch-grid");
          for (let si = 0; si < blk.meta.paletteSlots.length; si++) {
            const sl = blk.meta.paletteSlots[si];
            const chip = h(doc, "div", "aa-zshare-swatch-chip");
            const dot = h(doc, "span", "aa-zshare-swatch-dot");
            setCssVar(dot, "--aa-zsw-c", sl.hex || "#38bdf8");
            chip.appendChild(dot);
            chip.appendChild(h(doc, "span", "aa-zshare-swatch-lbl", `${sl.num ? sl.num + " · " : ""}${sl.name || "Slot"}${sl.label ? " — " + sl.label : ""}`));
            swGrid.appendChild(chip);
          }
          metaBox.appendChild(swGrid);
        }
        if (Array.isArray(blk.meta.objectiveNames) && blk.meta.objectiveNames.length > 0) {
          const objRow = h(doc, "div", "aa-zshare-level-meta-row");
          objRow.appendChild(h(doc, "span", "aa-zshare-level-meta-kicker", `ARMED RESEARCH OBJECTIVES (${blk.meta.objectiveNames.length}):`));
          for (let oi = 0; oi < blk.meta.objectiveNames.length; oi++) {
            objRow.appendChild(h(doc, "span", "aa-zshare-meta-badge", `🎯 ${blk.meta.objectiveNames[oi]}`));
          }
          metaBox.appendChild(objRow);
        }
        if (blk.meta.citekeyCount > 0) {
          const ckRow = h(doc, "div", "aa-zshare-level-meta-row");
          ckRow.appendChild(h(doc, "span", "aa-zshare-level-meta-kicker", `INDEXED COHORT (${blk.meta.citekeyCount.toLocaleString("en-US")} @CITEKEYS):`));
          for (let ci = 0; ci < blk.meta.sampleCitekeys.length; ci++) {
            ckRow.appendChild(h(doc, "code", "aa-zshare-md-inline-code", `@${blk.meta.sampleCitekeys[ci]}`));
          }
          if (blk.meta.citekeyCount > blk.meta.sampleCitekeys.length) {
            ckRow.appendChild(h(doc, "span", "aa-zshare-meta-more", `+${(blk.meta.citekeyCount - blk.meta.sampleCitekeys.length).toLocaleString("en-US")} more`));
          }
          metaBox.appendChild(ckRow);
        }
        wrap.appendChild(metaBox);
        continue;
      }

      if (blk.type === "code") {
        const cWrap = h(doc, "div", "aa-zshare-md-code-wrap");
        if (blk.lang) cWrap.appendChild(h(doc, "div", "aa-zshare-md-code-lang", blk.lang.toUpperCase()));
        cWrap.appendChild(h(doc, "pre", "aa-zshare-md-code", blk.text));
        wrap.appendChild(cWrap);
        continue;
      }

      if (blk.type === "table") {
        const tblWrap = h(doc, "div", "aa-zshare-md-table-wrap");
        const tbl = h(doc, "table", "aa-zshare-md-table");
        const thead = h(doc, "thead", "");
        const trH = h(doc, "tr", "");
        for (let hi = 0; hi < blk.headers.length; hi++) {
          const align = (blk.alignments && blk.alignments[hi]) || "left";
          const th = h(doc, "th", align !== "left" ? `is-align-${align}` : "");
          appendZoteroInlineMdTokens(doc, th, blk.headers[hi], win);
          trH.appendChild(th);
        }
        thead.appendChild(trH);
        tbl.appendChild(thead);
        const tbody = h(doc, "tbody", "");
        for (let ri = 0; ri < blk.rows.length; ri++) {
          const cells = blk.rows[ri];
          const trEl = h(doc, "tr", "");
          const colLen = Math.max(blk.headers.length, cells.length);
          for (let ci = 0; ci < colLen; ci++) {
            const cellVal = cells[ci] || "";
            const align = (blk.alignments && blk.alignments[ci]) || "left";
            const isNum = /^[-+]?\d[\d,.]*(?:\s*%|\s*KB|\s*MB|\/\d+)?$/.test(cellVal.trim());
            const clsParts = [];
            if (align !== "left") clsParts.push(`is-align-${align}`);
            if (isNum) clsParts.push("is-num-cell");
            const td = h(doc, "td", clsParts.join(" "));
            appendZoteroInlineMdTokens(doc, td, cellVal, win);
            trEl.appendChild(td);
          }
          tbody.appendChild(trEl);
        }
        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        wrap.appendChild(tblWrap);
        continue;
      }

      if (blk.type === "callout") {
        const co = h(doc, "div", "aa-zshare-md-callout");
        setCssVar(co, "--aa-zco-c", blk.accentHex || "#38bdf8");
        const coHead = h(doc, "div", "aa-zshare-md-callout-head");
        coHead.appendChild(h(doc, "span", "aa-zshare-md-callout-badge", blk.badgeLabel || "NOTE"));
        if (blk.title) {
          const coTitle = h(doc, "span", "aa-zshare-md-callout-title");
          appendZoteroInlineMdTokens(doc, coTitle, blk.title, win);
          coHead.appendChild(coTitle);
        }
        co.appendChild(coHead);
        if (Array.isArray(blk.lines) && blk.lines.length > 0) {
          const coBody = h(doc, "div", "aa-zshare-md-callout-body");
          for (let li = 0; li < blk.lines.length; li++) {
            if (!blk.lines[li].trim()) continue;
            const row = h(doc, "div", "");
            appendZoteroInlineMdTokens(doc, row, blk.lines[li], win);
            coBody.appendChild(row);
          }
          co.appendChild(coBody);
        }
        wrap.appendChild(co);
        continue;
      }

      if (blk.type === "blockquote") {
        const bq = h(doc, "blockquote", "aa-zshare-md-quote");
        for (let qi = 0; qi < blk.lines.length; qi++) {
          const row = h(doc, "div", "");
          appendZoteroInlineMdTokens(doc, row, blk.lines[qi], win);
          bq.appendChild(row);
        }
        wrap.appendChild(bq);
        continue;
      }

      if (blk.type === "list") {
        const hasTasks = blk.items.some((it) => it.checked !== null);
        const listEl = h(doc, blk.ordered ? "ol" : "ul", `aa-zshare-md-list${hasTasks ? " is-task-list" : ""}`);
        const renderItem = (parentList, itemObj) => {
          const li = h(doc, "li", "");
          if (itemObj.checked !== null) {
            li.className = `aa-zshare-md-task-li${itemObj.checked ? " is-checked" : ""}`;
            li.appendChild(h(doc, "span", `aa-zshare-md-task-box${itemObj.checked ? " is-checked" : ""}`, itemObj.checked ? "✓" : ""));
            const tx = h(doc, "span", "aa-zshare-md-task-text");
            appendZoteroInlineMdTokens(doc, tx, itemObj.text, win);
            li.appendChild(tx);
          } else {
            appendZoteroInlineMdTokens(doc, li, itemObj.text, win);
          }
          if (Array.isArray(itemObj.subItems) && itemObj.subItems.length > 0) {
            const subUl = h(doc, "ul", "aa-zshare-md-list is-sublist");
            for (let si = 0; si < itemObj.subItems.length; si++) {
              renderItem(subUl, itemObj.subItems[si]);
            }
            li.appendChild(subUl);
          }
          parentList.appendChild(li);
        };
        for (let li = 0; li < blk.items.length; li++) {
          renderItem(listEl, blk.items[li]);
        }
        wrap.appendChild(listEl);
        continue;
      }

      if (blk.type === "hr") {
        wrap.appendChild(h(doc, "hr", "aa-zshare-md-hr"));
        continue;
      }

      const p = h(doc, "p", "aa-zshare-md-p");
      appendZoteroInlineMdTokens(doc, p, blk.text, win);
      wrap.appendChild(p);
    }
    host.appendChild(wrap);
  }

  function isZoteroLightBakedSvgContent(svgText) {
    return /<rect\b[^>]*\b(?:width=["'](?:100%|[1-9]\d\d|\d{4,})["'][^>]*\bfill=["']#(?:fff(?:fff)?|f8fafc|f1f5f9)["']|\bfill=["']#(?:fff(?:fff)?|f8fafc|f1f5f9)["'][^>]*\bwidth=["'](?:100%|[1-9]\d\d|\d{4,})["'])/i.test(
      String(svgText || "").slice(0, 1400)
    );
  }

  function openZoteroShareKitLightbox(doc, item) {
    const core = getCore();
    if (!doc || !item) return null;
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const irbRes = loadZoteroIrbShieldSync(z);
    if (irbRes.error) {
      showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", irbRes.error);
      return null;
    }
    const scrubWithIrb = (txt) => applyZoteroIrbScrub(scrubZoteroText(txt), irbRes);
    const existing = doc.getElementById("aa-zdoc-lightbox-backdrop");
    if (existing) {
      if (typeof existing.__aaClose === "function") existing.__aaClose();
      else if (existing.parentNode) existing.parentNode.removeChild(existing);
    }
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc);

    const lb = h(doc, "div", "aa-zpipe-backdrop");
    lb.setAttribute("id", "aa-zdoc-lightbox-backdrop");
    lb.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    lb.setAttribute("data-aa-theme", detectTheme(doc));
    const unwatchLbTheme = bindOverlayThemeWatcher(doc, win, lb, () => {
      lb.setAttribute("data-aa-theme", detectTheme(doc));
    });

    const modal = h(doc, "div", "aa-zpipe-modal aa-zshare-lightbox");
    const head = h(doc, "div", "aa-zcart-head");
    const stageMeta = core && typeof core.inferShareKitStageMeta === "function"
      ? core.inferShareKitStageMeta(item)
      : { stageCode: "L2" };
    const cleanTitle = scrubWithIrb(item.title || item.fileName || "Deliverable Preview");
    let cleanTxt = scrubWithIrb(String(item.content || ""));
    const copyCol = h(doc, "div", "aa-zcart-head-copy");
    const irbBadgeTxt = irbRes.active && irbRes.store && Array.isArray(irbRes.store.entries) && irbRes.store.entries.length > 0
      ? `🛡️ PSEUDONYMIZED (${irbRes.store.entries.length})`
      : "🛡️ IRB CLEARED";
    copyCol.appendChild(h(doc, "div", "aa-zcart-kicker is-share-kicker", `${stageMeta.stageCode} · STAGED SHARE KIT DELIVERABLE · ${irbBadgeTxt}`));
    copyCol.appendChild(h(doc, "div", "aa-zcart-title", cleanTitle));
    head.appendChild(copyCol);

    const isMdItem =
      item.ext === ".md" ||
      /\.md$/i.test(String(item.fileName || item.path || "")) ||
      /^00_Contents\.md$/i.test(String(item.fileName || ""));
    let showRawMd = false;
    const body = h(doc, "div", "aa-pipe-body aa-zshare-lightbox-body");
    const renderBody = () => {
      while (body.firstChild) body.removeChild(body.firstChild);
      if ((item.ext === ".svg" || /\.svg$/i.test(item.fileName || "")) && /<svg[\s>]/i.test(cleanTxt)) {
        const svgBox = h(doc, "div", "aa-zshare-svg-full");
        appendSafeSvg(doc, svgBox, cleanTxt);
        body.appendChild(svgBox);
      } else if (isMdItem && !showRawMd && cleanTxt) {
        renderZoteroSafeMarkdownDom(doc, body, cleanTxt, { theme: detectTheme(doc) });
      } else {
        body.appendChild(h(doc, "pre", "aa-zshare-pre", cleanTxt || (item.path ? `Loading local deliverable: ${scrubWithIrb(item.path)}…` : "(Empty deliverable)")));
      }
    };

    if (!cleanTxt && item.path) {
      void readZoteroAtelierCartText(item.path, win).then((diskTxt) => {
        if (!diskTxt || !lb.isConnected) return;
        if (UNIFIED_ZOTERO_IRB_SCHEMA_RE.test(diskTxt)) return;
        cleanTxt = scrubWithIrb(diskTxt);
        item.content = cleanTxt;
        renderBody();
      });
    }

    if (isMdItem) {
      const rawBtn = h(doc, "button", "aa-zdoc-tab", "{ } Raw .md");
      rawBtn.setAttribute("type", "button");
      rawBtn.addEventListener("click", () => {
        showRawMd = !showRawMd;
        rawBtn.textContent = showRawMd ? "👁️ Visual View" : "{ } Raw .md";
        rawBtn.classList.toggle("is-active", showRawMd);
        renderBody();
      });
      head.appendChild(rawBtn);
    }

    const cpBtn = h(doc, "button", "aa-zdoc-tab", "📋 Copy");
    cpBtn.setAttribute("type", "button");
    cpBtn.addEventListener("click", () => {
      const liveIrb = loadZoteroIrbShieldSync(z);
      if (liveIrb.error) {
        showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", liveIrb.error);
        return;
      }
      const ok = copyZoteroShareString(applyZoteroIrbScrub(scrubZoteroText(item.content || item.path || item.title || ""), liveIrb));
      cpBtn.textContent = ok ? "✓ Copied" : "⚠️ Unavailable";
    });
    head.appendChild(cpBtn);

    const closeLb = () => {
      try { unwatchLbTheme(); } catch (_) {}
      if (win) win.removeEventListener("keydown", onLbKey, true);
      if (lb.parentNode) lb.parentNode.removeChild(lb);
    };
    lb.__aaClose = closeLb;
    const xBtn = h(doc, "button", "aa-zpipe-close", "×");
    xBtn.setAttribute("type", "button");
    xBtn.addEventListener("click", closeLb);
    head.appendChild(xBtn);
    modal.appendChild(head);

    renderBody();
    modal.appendChild(body);
    lb.appendChild(modal);

    const onLbKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== lb) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        closeLb();
      }
    };
    if (win) win.addEventListener("keydown", onLbKey, true);
    lb.addEventListener("click", (ev) => { if (ev.target === lb) closeLb(); });
    mountTarget.appendChild(lb);
    return { close: closeLb };
  }

  function notifyZoteroCaptureCartChanged(win, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.notifyZoteroCaptureCartChanged === "function") {
      return boot.notifyZoteroCaptureCartChanged(resolveMainZoteroCompartment(win, getZoteroRef(win)), o);
    }
    const z = getZoteroRef(win);
    const holder = z || win || (typeof globalThis !== "undefined" ? globalThis : {});
    const mainWin = resolveMainZoteroCompartment(win, z);
    try {
      if (holder._aaCancelPendingCartNotify && !isDeadObj(holder._aaCancelPendingCartNotify) && typeof holder._aaCancelPendingCartNotify === "function") {
        holder._aaCancelPendingCartNotify();
      }
    } catch (_) {}
    const st = getZoteroCaptureCartStore(win);
    const shareSt = getZoteroShareKitCartStore(win);
    const painted = new Set();
    let listenersCopy = [];
    try { listenersCopy = Array.from(st.listeners); } catch (_) { listenersCopy = []; }
    for (const fn of listenersCopy) {
      if (!fn || isDeadObj(fn)) {
        try { st.listeners.delete(fn); } catch (_) {}
        continue;
      }
      try {
        const fnWin = fn._win;
        if (fnWin && (isDeadObj(fnWin) || fnWin.closed)) {
          st.listeners.delete(fn);
          continue;
        }
        const fnBtn = fn._btn;
        if (fnBtn) {
          if (isDeadObj(fnBtn)) {
            st.listeners.delete(fn);
            continue;
          }
          const bw = fnBtn.ownerDocument && fnBtn.ownerDocument.defaultView;
          if ((bw && (isDeadObj(bw) || bw.closed)) || fnBtn.isConnected === false) {
            st.listeners.delete(fn);
            continue;
          }
          painted.add(fnBtn);
        }
        fn(st.items);
      } catch (_) {
        try { st.listeners.delete(fn); } catch (_2) {}
      }
    }
    try {
      const wins = new Set();
      if (win && !isDeadObj(win)) wins.add(win);
      if (mainWin && !isDeadObj(mainWin)) wins.add(mainWin);
      try { if (win && win.opener && !win.opener.closed) wins.add(win.opener); } catch (_) {}
      const svc = (win && win.Services) || (typeof Services !== "undefined" ? Services : null);
      if (svc && svc.wm && typeof svc.wm.getEnumerator === "function") {
        const en = svc.wm.getEnumerator(null);
        while (en && en.hasMoreElements && en.hasMoreElements()) {
          try {
            const w = en.getNext();
            if (w && !w.closed) wins.add(w);
          } catch (_) {}
        }
      }
      const snapCount = Number(st.items && st.items.length) || 0;
      const shareCount = Number(shareSt.items && shareSt.items.length) || 0;
      for (const w of wins) {
        try {
          if (!w || isDeadObj(w) || w.closed) continue;
          const d = w.document;
          if (d && typeof d.querySelectorAll === "function") {
            const btns = d.querySelectorAll("button.aa-zcart-icon-btn");
            for (let i = 0; i < btns.length; i++) {
              const b = btns[i];
              if (b && !painted.has(b) && typeof b.__aaPaintCartBtn === "function") {
                painted.add(b);
                try { b.__aaPaintCartBtn(); } catch (_) {}
              }
            }
          }
          const EvCtor = (typeof w.CustomEvent === "function" && w.CustomEvent) || (typeof CustomEvent === "function" ? CustomEvent : null);
          if (EvCtor && typeof w.dispatchEvent === "function") {
            w.dispatchEvent(new EvCtor("aa-zcart-changed", { detail: { count: snapCount, snapCount, shareCount } }));
          }
        } catch (_) {}
      }
    } catch (_) {}
    if (!o.skipPersist) {
      schedulePersistZoteroAtelierCart(mainWin);
    }
  }

  function createCaptureCartButton(doc, opts) {
    const win0 = doc && doc.defaultView;
    const boot = getBootstrapSingleton(win0, _selfApiRef);
    if (boot && typeof boot.createCaptureCartButton === "function") {
      return boot.createCaptureCartButton(doc, opts);
    }
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc && doc.defaultView;
    const st = getZoteroCaptureCartStore(win);
    const cls = ["aa-zcart-icon-btn"];
    if (o.compact) cls.push("is-compact");
    if (o.paneMicro) cls.push("is-pane-micro");
    if (st.items.length > 0) cls.push("has-items");
    const btn = h(doc, "button", cls.join(" "));
    btn.setAttribute("type", "button");

    const paint = () => {
      const liveSt = getZoteroCaptureCartStore(win);
      const liveShareSt = getZoteroShareKitCartStore(win);
      while (btn.firstChild && typeof btn.removeChild === "function") btn.removeChild(btn.firstChild);
      const snapN = liveSt.items.length;
      const shareN = liveShareSt.items.length;
      const n = snapN + shareN;
      if (btn.classList) {
        if (n > 0 && typeof btn.classList.add === "function") btn.classList.add("has-items");
        else if (n === 0 && typeof btn.classList.remove === "function") btn.classList.remove("has-items");
        if (typeof btn.classList.toggle === "function") {
          btn.classList.toggle("has-share-items", shareN > 0);
          btn.classList.toggle("has-snap-items", snapN > 0);
        }
      }
      const hostThemeEl = btn && btn.isConnected && typeof btn.closest === "function" ? btn.closest("[data-aa-theme]") : null;
      const hostTheme = hostThemeEl && typeof hostThemeEl.getAttribute === "function" ? hostThemeEl.getAttribute("data-aa-theme") : "";
      const theme =
        hostTheme === "light" || hostTheme === "dark"
          ? hostTheme
          : !btn.isConnected && (o.isDark === true || o.isDark === false)
          ? o.isDark
            ? "dark"
            : "light"
          : detectTheme(doc);
      if (core && typeof core.renderCaptureCartSkeuomorphSVG === "function") {
        appendSafeSvg(
          doc,
          btn,
          core.renderCaptureCartSkeuomorphSVG(n, {
            theme,
            variant: o.compact ? "compact" : "button",
            shareCount: shareN,
            snapCount: snapN,
          })
        );
      } else {
        btn.textContent = n > 0 ? `🛒 ${n}` : "🛒";
      }
      const tip = `Atelier Cart — 🎁 ${shareN} Share Kit · 📸 Diagnostic Snaps (${snapN}/12) — Click to inspect Share Kit or Snaps across Zotero`;
      btn.setAttribute("title", tip);
      btn.setAttribute("aria-label", tip);
    };
    btn.__aaPaintCartBtn = paint;
    paint();

    // Prune listeners from closed windows, dead XUL compartments, or re-rendered buttons in the same document
    try {
      for (const fn of Array.from(st.listeners)) {
        if (!fn || isDeadObj(fn)) {
          try { st.listeners.delete(fn); } catch (_) {}
          continue;
        }
        try {
          const b = fn._btn;
          if (b && isDeadObj(b)) {
            st.listeners.delete(fn);
            continue;
          }
          const bw = fn._win || (b && b.ownerDocument && b.ownerDocument.defaultView);
          if (
            (bw && (isDeadObj(bw) || bw.closed)) ||
            (b && b.isConnected === false && (b._aaEverConnected || b.ownerDocument === doc || (b._aaCreatedAt && Date.now() - b._aaCreatedAt > 1200)))
          ) {
            st.listeners.delete(fn);
          }
        } catch (_) {
          try { st.listeners.delete(fn); } catch (_2) {}
        }
      }
    } catch (_) {}
    btn._aaCreatedAt = Date.now();
    if (btn.isConnected === true) btn._aaEverConnected = true;
    const onUpdate = () => {
      if (btn.isConnected === true) btn._aaEverConnected = true;
      const bw = btn.ownerDocument && btn.ownerDocument.defaultView;
      if ((bw && bw.closed) || (btn._aaEverConnected && btn.isConnected === false)) {
        try { st.listeners.delete(onUpdate); } catch (_) {}
        return;
      }
      if (btn.isConnected === false && btn._aaCreatedAt && Date.now() - btn._aaCreatedAt > 2000) {
        try { st.listeners.delete(onUpdate); } catch (_) {}
        return;
      }
      paint();
    };
    onUpdate._btn = btn;
    onUpdate._win = win;
    st.listeners.add(onUpdate);

    const unwatchCartTheme = bindZoteroThemeWatcher(
      doc,
      () => {
        try {
          if (btn.isConnected !== false) paint();
        } catch (_) {}
      },
      btn
    );
    bindSafeWindowTeardown(win, () => {
      try { st.listeners.delete(onUpdate); } catch (_) {}
      try { unwatchCartTheme(); } catch (_) {}
    });

    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const ctx = typeof o.getContext === "function" ? Object.assign({}, o, o.getContext() || {}) : o;
      openZoteroCaptureCartDrawer(doc, Object.assign({ toggle: true }, ctx));
    });
    return btn;
  }

  function renumberZoteroCartItems(items) {
    if (!Array.isArray(items)) return items;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it || typeof it.filename !== "string") continue;
      const prefix = String(i + 1).padStart(2, "0") + "_";
      it.filename = /^\d{2}_/.test(it.filename) ? it.filename.replace(/^\d{2}_/, prefix) : prefix + it.filename;
    }
    return items;
  }

  async function autoSmartBlackoutZoteroCartItems(items, doc, win) {
    const core = getCore();
    const list = Array.isArray(items) ? items : [];
    const ImgCtor = (win && win.Image) || (typeof Image === "function" ? Image : null);
    if (!list.length || !doc || !ImgCtor || !core || typeof core.detectSmartBlackoutRegions !== "function") {
      return 0;
    }
    let redactedCount = 0;
    for (const ci of list) {
      if (!ci || !ci.isImage || !ci.origDataUrl || ci.blurVeilApplied) continue;
      if (Array.isArray(ci.rects) && ci.rects.length > 0) continue;
      if (/\.svg$/i.test(String(ci.filename || ""))) continue;
      const im = await new Promise((resolve) => {
        const img = new ImgCtor();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = ci.origDataUrl;
      });
      if (!im) continue;
      try {
        const nw = im.naturalWidth || im.width || 0;
        const nh = im.naturalHeight || im.height || 0;
        if (nw <= 0 || nh <= 0) continue;
        const sc = Math.min(1, 420 / Math.max(1, nw, nh));
        const sw = Math.max(24, Math.round(nw * sc));
        const sh = Math.max(24, Math.round(nh * sc));
        const off = h(doc, "canvas", "");
        off.width = sw;
        off.height = sh;
        const octx = off.getContext("2d");
        octx.drawImage(im, 0, 0, sw, sh);
        const imgData = octx.getImageData(0, 0, sw, sh);
        const detected = core.detectSmartBlackoutRegions(imgData.data, sw, sh, {
          domHintRects: ci.smartHintRects || [],
          existingRects: [],
          maxRegions: 16,
        });
        if (detected && detected.length > 0) {
          ci.rects = detected.slice();
          ci.redacted = true;
          const full = h(doc, "canvas", "");
          full.width = nw;
          full.height = nh;
          const fctx = full.getContext("2d");
          fctx.drawImage(im, 0, 0, nw, nh);
          fctx.fillStyle = "#090b10";
          for (const r of ci.rects) {
            fctx.fillRect(r.x * nw, r.y * nh, r.w * nw, r.h * nh);
          }
          ci.redactedDataUrl = full.toDataURL("image/png");
          redactedCount += 1;
        }
      } catch (_) {}
    }
    return redactedCount;
  }

  function bindOverlayThemeWatcher(doc, win, backdrop, onThemeChange) {
    return bindZoteroThemeWatcher(
      doc,
      () => {
        if (!backdrop || backdrop.isConnected === false || (win && win.closed)) return;
        onThemeChange();
      },
      backdrop
    );
  }

  function openZoteroCaptureCartDrawer(doc, opts) {
    const win0 = doc && doc.defaultView;
    const boot = getBootstrapSingleton(win0, _selfApiRef);
    if (boot && typeof boot.openZoteroCaptureCartDrawer === "function") {
      return boot.openZoteroCaptureCartDrawer(doc, opts);
    }
    const core = getCore();
    if (!doc) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc.defaultView;
    const existing = doc.getElementById("aa-zcart-backdrop");
    if (existing && existing.parentNode) {
      if (o.toggle) {
        if (typeof existing.__aaCartClose === "function") existing.__aaCartClose();
        else existing.parentNode.removeChild(existing);
        return null;
      }
      if (typeof existing.__aaCartClose === "function") existing.__aaCartClose();
      else existing.parentNode.removeChild(existing);
    }
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc, o);

    const st = getZoteroCaptureCartStore(win);
    const shareSt = getZoteroShareKitCartStore(win);
    const zHolder = getZoteroRef(win) || win || {};
    const reqComp = o.initialCompartment || o.compartment;
    let activeCompartment =
      reqComp === "share" || reqComp === "snaps"
        ? reqComp
        : shareSt.items.length > 0 && (zHolder._aaCartLastCompartment === "share" || st.items.length === 0)
        ? "share"
        : "snaps";
    let editingId = null;
    let cartNotice = "";
    let suppressNextStoreRender = false;
    let wideBtnRef = null;
    const drawerCleanups = new Set();
    const flushDrawerCleanups = () => {
      for (const fn of Array.from(drawerCleanups)) {
        try { fn(); } catch (_) {}
      }
      drawerCleanups.clear();
    };

    const backdrop = h(doc, "div", "aa-zcart-backdrop");
    backdrop.setAttribute("id", "aa-zcart-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    const drawer = h(doc, "div", "aa-zcart-drawer");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-label", "Organon Workflow Capture Cart");
    backdrop.appendChild(drawer);

    const syncWideToggleBtn = () => {
      if (!wideBtnRef) return;
      const curW = (drawer.getBoundingClientRect && drawer.getBoundingClientRect().width) || zHolder._aaCartDrawerWidthPx || 420;
      const wide = curW >= 620;
      wideBtnRef.textContent = wide ? "⤡" : "⤢";
      wideBtnRef.setAttribute("title", wide ? "Restore compact drawer width" : "Expand drawer width (or drag left edge)");
    };

    const applyDrawerWidth = (px) => {
      if (!px || !drawer || !drawer.style) return;
      const maxW = Math.max(300, Math.round(((win && win.innerWidth) || 1200) * 0.94));
      const minW = Math.min(360, maxW);
      const clamped = Math.max(minW, Math.min(maxW, Math.round(px)));
      zHolder._aaCartDrawerWidthPx = clamped;
      drawer.style.width = `${clamped}px`;
      syncWideToggleBtn();
    };
    if (zHolder._aaCartDrawerWidthPx) applyDrawerWidth(zHolder._aaCartDrawerWidthPx);

    const ALLOWED_EXT = /\.(png|jpe?g|webp|gif|svg|pdf|md|txt|json|log|csv)$/i;
    const IRB_TEXT_SCHEMA_RE = UNIFIED_ZOTERO_IRB_SCHEMA_RE;
    let reservedSlots = 0;

    const addDataUrlImage = (dataUrl, tag) => {
      if (!isValidZoteroRasterDataUrl(dataUrl) || st.items.length + reservedSlots >= 12) return null;
      const slug = String(o.sourcePluginName || "zotero").replace(/[^a-zA-Z0-9_-]/g, "_").toLowerCase().slice(0, 28);
      const fn = `${String(st.items.length + 1).padStart(2, "0")}_${slug}_${tag || "clipboard"}.png`;
      const entry = {
        id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        filename: fn,
        sourcePluginId: o.sourcePluginId || "zotero-atelier-organon@asstrole",
        sourcePluginName: o.sourcePluginName || "Zotero Companion",
        caption: "",
        isImage: true,
        redacted: false,
        rects: [],
        origDataUrl: dataUrl,
        redactedDataUrl: dataUrl,
      };
      st.items.push(entry);
      editingId = entry.id;
      zHolder._aaCartLastCompartment = "snaps";
      activeCompartment = "snaps";
      cartNotice = `📋 Added "${fn}" — use ✨ Smart Black-out ($0 Local) or drag bars below.`;
      playZoteroShutterSound(win);
      notifyZoteroCaptureCartChanged(win);
      return entry;
    };

    const ingestZoteroFiles = (fileList, tag) => {
      const items = st.items;
      let needRender = false;
      for (const f of Array.from(fileList || [])) {
        const rawName = String((f && f.name) || "");
        const mime = String((f && f.type) || "").toLowerCase();
        const isMimeImg = ZOTERO_ALLOWED_RASTER_MIMES.has(mime);
        const effName = rawName || (isMimeImg ? `${tag || "pasted"}.png` : "capture.png");
        if (isBlockedZoteroIrbFile(f) || ZOTERO_BLOCKED_IRB_RE.test(effName)) {
          cartNotice = `Blocked "${effName}" — local IRB pseudonym/key files must never enter the Capture Cart.`;
          needRender = true;
          continue;
        }
        if (!isMimeImg && !ALLOWED_EXT.test(effName)) {
          cartNotice = `Skipped "${effName}" — unsupported file type.`;
          needRender = true;
          continue;
        }
        if (f && typeof f.size === "number" && f.size > ZOTERO_MAX_CART_BYTES) {
          cartNotice = `Skipped "${effName}" (> 12 MB limit).`;
          needRender = true;
          continue;
        }
        if (items.length + reservedSlots >= 12) {
          cartNotice = "Workflow Capture Cart limit (12 items) reached.";
          needRender = true;
          break;
        }
        const isSvg = /\.svg$/i.test(effName) || mime.includes("svg");
        const isRaster = !isSvg && (isMimeImg || /\.(png|jpe?g|webp|gif)$/i.test(effName));
        const slotIdx = items.length + reservedSlots + 1;
        const fn =
          rawName && rawName !== "image.png"
            ? `${String(slotIdx).padStart(2, "0")}_${rawName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 48)}`
            : `${String(slotIdx).padStart(2, "0")}_zotero_${tag || "pasted"}.png`;
        if (isRaster && typeof FileReader === "function") {
          reservedSlots += 1;
          const r = new FileReader();
          r.onerror = () => {
            reservedSlots = Math.max(0, reservedSlots - 1);
            cartNotice = `Could not read "${effName}".`;
            if (backdrop.isConnected) render();
          };
          r.onload = () => {
            reservedSlots = Math.max(0, reservedSlots - 1);
            const url = String(r.result || "");
            if (!isValidZoteroRasterDataUrl(url)) {
              cartNotice = `Skipped "${effName}" — invalid or unrecognized raster image signature.`;
              if (backdrop.isConnected) render();
              return;
            }
            if (items.length >= 12) {
              cartNotice = "Workflow Capture Cart limit (12 items) reached.";
              if (backdrop.isConnected) render();
              return;
            }
            const entry = {
              id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
              filename: fn,
              sourcePluginId: o.sourcePluginId || "zotero-atelier-organon@asstrole",
              sourcePluginName: o.sourcePluginName || "Zotero Companion",
              caption: "",
              isImage: true,
              redacted: false,
              rects: [],
              origDataUrl: url,
              redactedDataUrl: url,
            };
            items.push(entry);
            editingId = entry.id;
            zHolder._aaCartLastCompartment = "snaps";
            activeCompartment = "snaps";
            cartNotice = `📋 Added "${fn}" to Capture Cart.`;
            playZoteroShutterSound(win);
            notifyZoteroCaptureCartChanged(win);
          };
          r.readAsDataURL(f);
        } else if (/\.(json|md|txt|csv|log|svg)$/i.test(effName) && typeof FileReader === "function") {
          reservedSlots += 1;
          const tr = new FileReader();
          tr.onerror = () => {
            reservedSlots = Math.max(0, reservedSlots - 1);
            if (backdrop.isConnected) render();
          };
          tr.onload = () => {
            reservedSlots = Math.max(0, reservedSlots - 1);
            const sample = String(tr.result || "").slice(0, 65536);
            if (IRB_TEXT_SCHEMA_RE.test(sample)) {
              cartNotice = `Blocked "${effName}" — detected IRB pseudonym key schema inside file.`;
              if (backdrop.isConnected) render();
              return;
            }
            if (items.length >= 12) {
              cartNotice = "Workflow Capture Cart limit (12 items) reached.";
              if (backdrop.isConnected) render();
              return;
            }
            items.push({
              id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
              filename: fn,
              sourcePluginId: o.sourcePluginId || "zotero-atelier-organon@asstrole",
              sourcePluginName: o.sourcePluginName || "Zotero Companion",
              caption: "",
              isImage: false,
              redacted: false,
            });
            zHolder._aaCartLastCompartment = "snaps";
            activeCompartment = "snaps";
            cartNotice = `📎 Added "${fn}" to Capture Cart.`;
            notifyZoteroCaptureCartChanged(win);
          };
          try {
            tr.readAsText(typeof f.slice === "function" ? f.slice(0, 65536) : f);
          } catch (_) {
            reservedSlots = Math.max(0, reservedSlots - 1);
          }
        } else {
          items.push({
            id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
            filename: fn,
            sourcePluginId: o.sourcePluginId || "zotero-atelier-organon@asstrole",
            sourcePluginName: o.sourcePluginName || "Zotero Companion",
            caption: "",
            isImage: false,
            redacted: false,
          });
          zHolder._aaCartLastCompartment = "snaps";
          activeCompartment = "snaps";
          cartNotice = `📎 Added "${fn}" to Capture Cart.`;
          notifyZoteroCaptureCartChanged(win);
        }
      }
      if (needRender && backdrop.isConnected) render();
    };

    const onPaste = (ev) => {
      if (!ev || !ev.clipboardData) return;
      if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
      const types = Array.from(ev.clipboardData.types || []);
      const hasText = types.includes("text/plain") && Boolean(ev.clipboardData.getData && ev.clipboardData.getData("text/plain"));
      if (isEditableZoteroTarget(ev.target) && hasText) return;
      const files = [];
      const dtItems = ev.clipboardData.items;
      if (dtItems && dtItems.length) {
        for (let i = 0; i < dtItems.length; i++) {
          const it = dtItems[i];
          if (it && ((it.type && ZOTERO_ALLOWED_RASTER_MIMES.has(it.type.toLowerCase())) || it.kind === "file")) {
            const f = typeof it.getAsFile === "function" ? it.getAsFile() : null;
            if (f && (ZOTERO_ALLOWED_RASTER_MIMES.has(String(f.type || "").toLowerCase()) || ALLOWED_EXT.test(f.name || ""))) files.push(f);
          }
        }
      }
      if (!files.length && ev.clipboardData.files && ev.clipboardData.files.length) {
        for (const f of Array.from(ev.clipboardData.files)) {
          if (f && (ZOTERO_ALLOWED_RASTER_MIMES.has(String(f.type || "").toLowerCase()) || ALLOWED_EXT.test(f.name || ""))) files.push(f);
        }
      }
      if (files.length) {
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        ingestZoteroFiles([files[0]], "pasted");
      }
    };

    let unwatchCartTheme = () => {};
    const close = () => {
      unwatchCartTheme();
      flushDrawerCleanups();
      st.listeners.delete(onStoreChange);
      if (win) {
        win.removeEventListener("keydown", onKey, true);
        win.removeEventListener("paste", onPaste, true);
      }
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      void flushPersistZoteroAtelierCart(win);
    };
    backdrop.__aaCartClose = close;
    backdrop.__aaClose = close;

    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        close();
      }
    };
    if (win) {
      win.addEventListener("keydown", onKey, true);
      win.addEventListener("paste", onPaste, true);
    }
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) close();
    });

    const render = () => {
      flushDrawerCleanups();
      const theme = detectTheme(doc);
      backdrop.setAttribute("data-aa-theme", theme);
      drawer.textContent = "";
      if (zHolder._aaCartDrawerWidthPx) applyDrawerWidth(zHolder._aaCartDrawerWidthPx);
      const items = st.items;

      const widthResizer = h(doc, "div", "aa-zcart-drawer-resizer");
      widthResizer.setAttribute("title", "Drag left or right to resize Capture Cart width");
      widthResizer.style.touchAction = "none";
      const startWidthDrag = (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        const startX = ev.clientX;
        const startW = (drawer.getBoundingClientRect && drawer.getBoundingClientRect().width) || zHolder._aaCartDrawerWidthPx || 420;
        const pid = ev.pointerId;
        if (pid !== undefined && typeof widthResizer.setPointerCapture === "function") {
          try { widthResizer.setPointerCapture(pid); } catch (_) {}
        }
        const onMove = (mv) => applyDrawerWidth(startW + (startX - mv.clientX));
        const cleanup = () => {
          drawerCleanups.delete(cleanup);
          if (pid !== undefined && typeof widthResizer.releasePointerCapture === "function") {
            try { widthResizer.releasePointerCapture(pid); } catch (_) {}
          }
          if (win) {
            win.removeEventListener("pointermove", onMove, true);
            win.removeEventListener("pointerup", cleanup, true);
            win.removeEventListener("pointercancel", cleanup, true);
            win.removeEventListener("mousemove", onMove, true);
            win.removeEventListener("mouseup", cleanup, true);
            win.removeEventListener("blur", cleanup, true);
          }
        };
        drawerCleanups.add(cleanup);
        if (win) {
          win.addEventListener("pointermove", onMove, true);
          win.addEventListener("pointerup", cleanup, true);
          win.addEventListener("pointercancel", cleanup, true);
          win.addEventListener("mousemove", onMove, true);
          win.addEventListener("mouseup", cleanup, true);
          win.addEventListener("blur", cleanup, true);
        }
      };
      widthResizer.addEventListener("pointerdown", startWidthDrag);
      drawer.appendChild(widthResizer);

      const shareItems = shareSt.items;
      const isShareMode = activeCompartment === "share";
      if (drawer.classList) {
        drawer.classList.toggle("is-share-mode", isShareMode);
        drawer.classList.toggle("is-snaps-mode", !isShareMode);
      }

      const head = h(doc, "div", "aa-zcart-head");
      const hero = h(doc, "div", "aa-zcart-hero");
      if (core && typeof core.renderCaptureCartSkeuomorphSVG === "function") {
        appendSafeSvg(
          doc,
          hero,
          core.renderCaptureCartSkeuomorphSVG(isShareMode ? shareItems.length : items.length, {
            theme,
            variant: "hero",
            compartment: isShareMode ? "share" : "snaps",
            shareCount: shareItems.length,
            snapCount: items.length,
          })
        );
      }
      head.appendChild(hero);
      const copy = h(doc, "div", "aa-zcart-head-copy");
      copy.appendChild(
        h(
          doc,
          "div",
          `aa-zcart-kicker${isShareMode ? " is-share-kicker" : ""}`,
          isShareMode ? "SUITE-WIDE SCHOLARLY DELIVERABLE CART" : "SUITE-WIDE VISUAL DIAGNOSTIC CART"
        )
      );
      copy.appendChild(
        h(
          doc,
          "div",
          "aa-zcart-title",
          isShareMode ? `Colleague Share Kit (${shareItems.length})` : `Diagnostic Snaps (${items.length}/12)`
        )
      );
      copy.appendChild(
        h(
          doc,
          "div",
          "aa-zcart-sub",
          isShareMode
            ? "Inspect staged reports, codebooks, graphs & briefs and save a local .zip for colleagues or advisors."
            : "Snap blurred windows, paste clipboard screenshots (Ctrl+V), redact locally, and send to GitHub."
        )
      );
      head.appendChild(copy);

      const wideBtn = h(doc, "button", "aa-zpipe-close", "");
      wideBtn.setAttribute("type", "button");
      wideBtnRef = wideBtn;
      syncWideToggleBtn();
      wideBtn.addEventListener("click", () => {
        const curW = (drawer.getBoundingClientRect && drawer.getBoundingClientRect().width) || zHolder._aaCartDrawerWidthPx || 420;
        applyDrawerWidth(curW >= 620 ? 420 : 720);
        render();
      });
      head.appendChild(wideBtn);

      const xBtn = h(doc, "button", "aa-zpipe-close", "×");
      xBtn.setAttribute("type", "button");
      xBtn.addEventListener("click", close);
      head.appendChild(xBtn);
      drawer.appendChild(head);

      // 2-Compartment Avionics Master Mode Selector Deck + Flush Egress Telemetry Readout
      const modeWrap = h(doc, "div", `aa-zcart-mode-wrap ${isShareMode ? "is-share-active" : "is-snaps-active"}`);
      const bezelHead = h(doc, "div", "aa-zcart-mode-bezel-head");
      bezelHead.appendChild(h(doc, "span", "aa-zcart-mode-bezel-kicker", "CART COMPARTMENT · SELECT 1 OF 2 ISOLATED MODES"));
      bezelHead.appendChild(
        h(
          doc,
          "span",
          `aa-zcart-mode-bezel-state ${isShareMode ? "is-share" : "is-snaps"}`,
          isShareMode ? "● MODE 1 / 2 ACTIVE" : "● MODE 2 / 2 ACTIVE"
        )
      );
      modeWrap.appendChild(bezelHead);

      const modeTabs = h(doc, "div", "aa-zcart-mode-tabs");
      modeTabs.setAttribute("role", "tablist");
      modeTabs.setAttribute("aria-label", "Atelier Cart Compartment Mode (1 of 2)");

      const shareTabBtn = h(
        doc,
        "button",
        `aa-zcart-mode-tab is-share-tab${isShareMode ? " is-active" : ""}${!isShareMode && shareItems.length > 0 ? " has-waiting" : ""}`,
        ""
      );
      shareTabBtn.setAttribute("type", "button");
      shareTabBtn.setAttribute("role", "tab");
      shareTabBtn.setAttribute("aria-selected", isShareMode ? "true" : "false");
      const shareTop = h(doc, "div", "aa-zcart-mode-top");
      const shareKick = h(doc, "span", "aa-zcart-mode-kicker-wrap");
      shareKick.appendChild(h(doc, "span", "aa-zcart-mode-led"));
      shareKick.appendChild(h(doc, "span", "aa-zcart-mode-idx", "MODE 1 · LOCAL BUNDLE"));
      shareTop.appendChild(shareKick);
      shareTop.appendChild(h(doc, "span", "aa-zcart-mode-cnt", String(shareItems.length)));
      shareTabBtn.appendChild(shareTop);
      shareTabBtn.appendChild(h(doc, "div", "aa-zcart-mode-lbl", "🎁 Colleague Share Kit"));
      shareTabBtn.appendChild(h(doc, "div", "aa-zcart-mode-sub", "Research studies, notes & .zip"));
      shareTabBtn.addEventListener("click", () => {
        activeCompartment = "share";
        zHolder._aaCartLastCompartment = "share";
        zHolder._aaUserSetCompartment = true;
        schedulePersistZoteroAtelierCart(win, 120);
        cartNotice = "";
        render();
      });
      modeTabs.appendChild(shareTabBtn);

      const snapsTabBtn = h(
        doc,
        "button",
        `aa-zcart-mode-tab is-snaps-tab${!isShareMode ? " is-active" : ""}${isShareMode && items.length > 0 ? " has-waiting" : ""}`,
        ""
      );
      snapsTabBtn.setAttribute("type", "button");
      snapsTabBtn.setAttribute("role", "tab");
      snapsTabBtn.setAttribute("aria-selected", !isShareMode ? "true" : "false");
      const snapsTop = h(doc, "div", "aa-zcart-mode-top");
      const snapsKick = h(doc, "span", "aa-zcart-mode-kicker-wrap");
      snapsKick.appendChild(h(doc, "span", "aa-zcart-mode-led"));
      snapsKick.appendChild(h(doc, "span", "aa-zcart-mode-idx", "MODE 2 · SUITE DOCTOR"));
      snapsTop.appendChild(snapsKick);
      snapsTop.appendChild(h(doc, "span", "aa-zcart-mode-cnt", String(items.length)));
      snapsTabBtn.appendChild(snapsTop);
      snapsTabBtn.appendChild(h(doc, "div", "aa-zcart-mode-lbl", "📸 Diagnostic Snaps"));
      snapsTabBtn.appendChild(h(doc, "div", "aa-zcart-mode-sub", "Blurred UI snaps → GitHub"));
      snapsTabBtn.addEventListener("click", () => {
        activeCompartment = "snaps";
        zHolder._aaCartLastCompartment = "snaps";
        zHolder._aaUserSetCompartment = true;
        schedulePersistZoteroAtelierCart(win, 120);
        cartNotice = "";
        render();
      });
      modeTabs.appendChild(snapsTabBtn);
      modeWrap.appendChild(modeTabs);

      modeWrap.appendChild(
        h(
          doc,
          "div",
          `aa-zcart-egress-banner ${isShareMode ? "is-share" : "is-snaps"}`,
          isShareMode
            ? "🔒 LOCAL COLLEAGUE BUNDLE ONLY · NEVER UPLOADED TO GITHUB · IRB SHIELD ACTIVE"
            : "🩺 PUBLIC GITHUB ISSUE SCREENSHOTS · PRIVACY VEIL & BLACKOUT BRUSH ACTIVE"
        )
      );
      drawer.appendChild(modeWrap);

      if (isShareMode) {
        const z = getZoteroRef(win);
        const sTrack = h(doc, "div", "aa-zcart-track");
        let curSel = [];
        try {
          const zpInit = z && typeof z.getActiveZoteroPane === "function" ? z.getActiveZoteroPane() : null;
          curSel = (zpInit && typeof zpInit.getSelectedItems === "function" && zpInit.getSelectedItems()) || [];
        } catch (_) {
          curSel = [];
        }
        const curSelIds = curSel.slice(0, 12).map((it) => `zitem_${it.id}`);
        const isSelInCart =
          curSelIds.length > 0 &&
          curSelIds.every((id) => shareItems.some((it) => it && !isDeadObj(it) && it.id === id));
        const selCountSuffix = curSelIds.length > 1 ? ` (${curSelIds.length})` : "";
        const stageSelBtn = h(
          doc,
          "button",
          `aa-zdoc-tab aa-zshare-toggle-btn${isSelInCart ? " is-loaded-toggle" : ""}`,
          isSelInCart ? `✓ Selected${selCountSuffix}` : `+ Stage Selected${selCountSuffix}`
        );
        stageSelBtn.setAttribute("type", "button");
        stageSelBtn.setAttribute("aria-pressed", isSelInCart ? "true" : "false");
        stageSelBtn.setAttribute(
          "title",
          isSelInCart
            ? "Selected Zotero item(s) loaded in Share Kit Cart — click again to unload"
            : "Click to load the selected Zotero item or note into the Colleague Share Kit"
        );
        stageSelBtn.addEventListener("click", async () => {
          try {
            const zp = z && typeof z.getActiveZoteroPane === "function" ? z.getActiveZoteroPane() : null;
            const sel = (zp && typeof zp.getSelectedItems === "function" && zp.getSelectedItems()) || [];
            if (!sel.length) {
              cartNotice = "Select a scholarly item or note in the main Zotero library first.";
              render();
              return;
            }
            const ids = sel.slice(0, 12).map((it) => `zitem_${it.id}`);
            const nowAllInCart = ids.every((id) => shareItems.some((it) => it && !isDeadObj(it) && it.id === id));
            if (nowAllInCart) {
              unstageZoteroShareKitAssets(win, ids);
              cartNotice = `🗑️ Unloaded ${ids.length} selected Zotero item(s) from Share Kit.`;
              render();
              return;
            }
            await stageZoteroShareKitAssets(win, ids, { stageId: o.stageId || "l0", sourceLabel: "Zotero Selection" });
            cartNotice = `🎁 Staged ${ids.length} selected Zotero item(s) in Share Kit.`;
            render();
          } catch (_) {}
        });
        sTrack.appendChild(stageSelBtn);

        const itemsTreeEl = doc.getElementById && doc.getElementById("zotero-items-tree");
        if (itemsTreeEl && typeof itemsTreeEl.addEventListener === "function") {
          const onTreeSel = () => {
            if (backdrop.isConnected && activeCompartment === "share") render();
          };
          itemsTreeEl.addEventListener("select", onTreeSel);
          drawerCleanups.add(() => {
            try { itemsTreeEl.removeEventListener("select", onTreeSel); } catch (_) {}
          });
        }

        const sfIn = h(doc, "input", "");
        sfIn.setAttribute("type", "file");
        sfIn.setAttribute("multiple", "true");
        sfIn.setAttribute("accept", ".md,.txt,.qdc,.qdpx,.svg,.json,.csv,.bib,.tex,.qmd,.typ");
        sfIn.style.display = "none";
        sfIn.addEventListener("change", () => {
          const fl = Array.from(sfIn.files || []);
          sfIn.value = "";
          for (const f of fl) {
            if (!f || isBlockedZoteroIrbFile(f) || ZOTERO_BLOCKED_IRB_RE.test(f.name || "")) {
              cartNotice = `🛡️ IRB Shield blocked "${(f && f.name) || "file"}".`;
              render();
              continue;
            }
            if (typeof FileReader === "function") {
              const rd = new FileReader();
              rd.onload = () => {
                const txt = String(rd.result || "");
                if (UNIFIED_ZOTERO_IRB_SCHEMA_RE.test(txt)) {
                  cartNotice = `🛡️ IRB Shield blocked "${f.name}" — restricted pseudonym schema detected.`;
                  if (backdrop.isConnected) render();
                  return;
                }
                void stageZoteroShareKitAssets(win, [{
                  id: "zfile_" + f.name,
                  fileName: f.name,
                  title: f.name,
                  content: txt,
                  sizeBytes: f.size || txt.length,
                  sourceLabel: "Attached Deliverable",
                }]);
              };
              rd.readAsText(f);
            }
          }
        });
        const sAttBtn = h(doc, "button", "aa-zdoc-tab", "📂 Attach");
        sAttBtn.setAttribute("type", "button");
        sAttBtn.addEventListener("click", () => sfIn.click());
        sTrack.append(sfIn, sAttBtn);

        const zRtProbe = core ? getZoteroChronicleRuntime(z, core) : null;
        const zLiveChron = zRtProbe && typeof zRtProbe.getDisplayedChronicle === "function" ? zRtProbe.getDisplayedChronicle() : null;
        const zExpectedChronId = zLiveChron && core && typeof core.sanitizeChronicleStudyName === "function"
          ? `zchron_${core.sanitizeChronicleStudyName(zLiveChron.studyName || "Study")}`
          : "";
        const zActiveStudyId = zLiveChron && zLiveChron.studyId ? String(zLiveChron.studyId) : "";
        const zMatchedChronIds = [];
        for (let ci = 0; ci < shareItems.length; ci++) {
          const sIt = shareItems[ci];
          if (!sIt || isDeadObj(sIt)) continue;
          const sid = String(sIt.id || "");
          const isDirect = Boolean(zExpectedChronId && sid === zExpectedChronId);
          const isChronStage = sid.startsWith("zchron_") || sid.startsWith("chronicle_") || sIt.stageId === "l0_5" || sIt.sourceLabel === "Study Chronicle (L0→L5)";
          const matchesStudy =
            !zLiveChron ||
            !zLiveChron.studyName ||
            String(sIt.title || "").includes(zLiveChron.studyName) ||
            (zActiveStudyId && typeof sIt.content === "string" && sIt.content.includes(zActiveStudyId));
          if (isDirect || (isChronStage && matchesStudy)) {
            zMatchedChronIds.push(sid);
          }
        }
        const isZChronInCart = zMatchedChronIds.length > 0;
        const sChronBtn = h(
          doc,
          "button",
          `aa-zdoc-tab aa-zshare-toggle-btn${isZChronInCart ? " is-loaded-toggle" : ""}`,
          isZChronInCart ? "✓ 📜 Chronicle" : "+ 📜 Chronicle"
        );
        sChronBtn.setAttribute("type", "button");
        sChronBtn.setAttribute("aria-pressed", isZChronInCart ? "true" : "false");
        sChronBtn.setAttribute(
          "title",
          isZChronInCart
            ? "Study Chronicle loaded in Share Kit Cart — click again to unload"
            : "Click to load the active L0 -> L5 Study Chronicle (.md) into the Share Kit Cart"
        );
        sChronBtn.addEventListener("click", async () => {
          try {
            if (isZChronInCart) {
              unstageZoteroShareKitAssets(win, zMatchedChronIds);
              cartNotice = "📜 Unloaded Study Chronicle from Share Kit.";
              render();
              return;
            }
            const zRt = core ? getZoteroChronicleRuntime(z, core) : null;
            const chron = zRt && typeof zRt.getDisplayedChronicle === "function" ? zRt.getDisplayedChronicle() : null;
            if (!chron || !core || typeof core.formatOverallStudyChronicleMD !== "function") {
              cartNotice = "No Study Chronicle recorded yet.";
              render();
              return;
            }
            const safeStudy = core.sanitizeChronicleStudyName(chron.studyName || "Study");
            const md = core.formatOverallStudyChronicleMD(chron);
            await stageZoteroShareKitAssets(win, [{
              id: `zchron_${safeStudy}`,
              fileName: `${safeStudy}_Study_Chronicle.md`,
              title: `${chron.studyName || "Active Study"} — L0→L5 Study Chronicle`,
              ext: ".md",
              stageId: "l0_5",
              sourceLabel: "Study Chronicle (L0→L5)",
              content: md,
              sizeBytes: md.length,
            }]);
            cartNotice = `📜 Staged Study Chronicle "${chron.studyName || "Study"}" in Share Kit.`;
            render();
          } catch (_) {}
        });
        sTrack.appendChild(sChronBtn);

        if (z && z.QualitativeStudio && !isDeadObj(z.QualitativeStudio) && typeof z.QualitativeStudio.getQualitativeCodebookPayload === "function") {
          let zqPayload = null;
          try { zqPayload = z.QualitativeStudio.getQualitativeCodebookPayload(); } catch (_) {}
          if (zqPayload && zqPayload.codeCount > 0 && zqPayload.qdcXml) {
            const zMatchedQdcIds = shareItems
              .filter((it) => it && !isDeadObj(it) && (it.id === "zlive_qualitative_studio_codebook_qdc" || it.fileName === "Qualitative_Studio_Codebook.qdc"))
              .map((it) => it.id)
              .filter(Boolean);
            const isZQdcInCart = zMatchedQdcIds.length > 0;
            const sQdcBtn = h(
              doc,
              "button",
              `aa-zdoc-tab aa-zshare-toggle-btn${isZQdcInCart ? " is-loaded-toggle" : ""}`,
              `${isZQdcInCart ? "✓" : "+"} 🏷️ .qdc (${zqPayload.codeCount})`
            );
            sQdcBtn.setAttribute("type", "button");
            sQdcBtn.setAttribute("aria-pressed", isZQdcInCart ? "true" : "false");
            sQdcBtn.setAttribute(
              "title",
              isZQdcInCart
                ? `Qualitative Studio Codebook (${zqPayload.codeCount} codes) loaded in Share Kit — click again to unload`
                : `Click to load Qualitative Studio REFI-QDA Codebook (${zqPayload.codeCount} codes) into Share Kit`
            );
            sQdcBtn.addEventListener("click", async () => {
              if (isZQdcInCart) {
                unstageZoteroShareKitAssets(win, zMatchedQdcIds);
                cartNotice = `🏷️ Unloaded Qualitative Studio Codebook (${zqPayload.codeCount} codes) from Share Kit.`;
                render();
                return;
              }
              await stageZoteroShareKitAssets(win, [{
                id: "zlive_qualitative_studio_codebook_qdc",
                fileName: "Qualitative_Studio_Codebook.qdc",
                title: `Qualitative Studio Codebook (${zqPayload.codeCount} inductive codes)`,
                ext: ".qdc",
                stageId: "l15",
                sourceLabel: "Qualitative Studio · L1.5",
                content: zqPayload.qdcXml,
                sizeBytes: zqPayload.qdcXml.length,
              }]);
              cartNotice = `🏷️ Staged Qualitative Studio Codebook (${zqPayload.codeCount} codes).`;
              render();
            });
            sTrack.appendChild(sQdcBtn);
          }
        }

        if (shareItems.length > 0) {
          const sClrBtn = h(doc, "button", "aa-zdoc-tab", `🗑️ Clear (${shareItems.length})`);
          sClrBtn.setAttribute("type", "button");
          sClrBtn.addEventListener("click", () => {
            zHolder._aaLastClearedShareItems = shareItems.filter((it) => it && !isDeadObj(it)).map((it) => Object.assign({}, it));
            zHolder._aaLastClearedShareAt = Date.now();
            clearZoteroShareKitCart(win);
            cartNotice = `🗑️ Cleared ${zHolder._aaLastClearedShareItems.length} item(s) — click ↩ Undo Clear above to restore.`;
            render();
          });
          sTrack.appendChild(sClrBtn);
        } else if (
          Array.isArray(zHolder._aaLastClearedShareItems) &&
          zHolder._aaLastClearedShareItems.length > 0 &&
          (!zHolder._aaLastClearedShareAt || Date.now() - zHolder._aaLastClearedShareAt < 120000)
        ) {
          const sUndoBtn = h(doc, "button", "aa-zdoc-tab is-active", `↩ Undo Clear (${zHolder._aaLastClearedShareItems.length})`);
          sUndoBtn.setAttribute("type", "button");
          sUndoBtn.addEventListener("click", async () => {
            const snap = zHolder._aaLastClearedShareItems.slice();
            zHolder._aaLastClearedShareItems = null;
            await stageZoteroShareKitAssets(win, snap, { silent: true });
            cartNotice = `↩ Restored ${snap.length} Share Kit deliverable(s).`;
            render();
          });
          sTrack.appendChild(sUndoBtn);
        }
        drawer.appendChild(sTrack);

        // Avionics Payload Telemetry & L0->L5 Stage Coverage Annunciator Bezel
        const zLiveIrb = loadZoteroIrbShieldSync(z);
        const zIrbCorrupt = Boolean(zLiveIrb && zLiveIrb.error);
        const zIrbTokenCnt = zLiveIrb && zLiveIrb.active && zLiveIrb.store && Array.isArray(zLiveIrb.store.entries)
          ? zLiveIrb.store.entries.length
          : 0;
        const zTotalBytes = shareItems.reduce((acc, sIt) => {
          if (!sIt || isDeadObj(sIt)) return acc;
          return acc + Number(sIt.sizeBytes || (sIt.content ? sIt.content.length : 0) || 0);
        }, 0);
        const zKbText = zTotalBytes > 0
          ? `${Math.max(0.1, Math.round((zTotalBytes / 1024) * 10) / 10)} KB`
          : "0.0 KB";
        const zStageCounts = { L0: 0, L1: 0, "L1.5": 0, L2: 0, L3: 0, "L3.5": 0, L4: 0, L5: 0 };
        for (let si = 0; si < shareItems.length; si++) {
          const sIt = shareItems[si];
          if (!sIt || isDeadObj(sIt)) continue;
          const sm = core && typeof core.inferShareKitStageMeta === "function" ? core.inferShareKitStageMeta(sIt) : { stageCode: "L2" };
          const code = String((sm && sm.stageCode) || "L2").toUpperCase();
          if (Object.prototype.hasOwnProperty.call(zStageCounts, code)) zStageCounts[code]++;
          else zStageCounts.L2++;
        }
        const zLitStages = Object.keys(zStageCounts).filter((k) => zStageCounts[k] > 0).length;

        const zAvDeck = h(doc, "div", "aa-zshare-avionics-deck");
        const zAvTop = h(doc, "div", "aa-zshare-avionics-top");
        const zAvLcd = h(doc, "div", "aa-zshare-avionics-lcd");
        zAvLcd.appendChild(h(doc, "span", "aa-zshare-avionics-kicker", "PAYLOAD TELEMETRY"));
        zAvLcd.appendChild(h(doc, "span", "aa-zshare-avionics-readout", `${shareItems.length} STAGED · ${zKbText} · ${zLitStages}/8 STAGES`));
        const zAvShield = h(
          doc,
          "span",
          "aa-zshare-avionics-shield" + (zIrbCorrupt ? " is-corrupt" : zIrbTokenCnt > 0 ? " is-active-map" : "")
        );
        zAvShield.appendChild(
          h(doc, "span", "aa-zshare-led " + (zIrbCorrupt ? "is-crimson" : zIrbTokenCnt > 0 ? "is-amber" : "is-emerald"))
        );
        zAvShield.appendChild(
          h(
            doc,
            "span",
            "",
            zIrbCorrupt
              ? "⛔ IRB KEY CORRUPT · EXPORT LOCKED"
              : zIrbTokenCnt > 0
              ? `PSEUDONYM MAP ACTIVE · ${zIrbTokenCnt} TOKEN${zIrbTokenCnt === 1 ? "" : "S"}`
              : "IRB SHIELD ARMED"
          )
        );
        zAvTop.append(zAvLcd, zAvShield);
        zAvDeck.appendChild(zAvTop);

        const zStageRail = h(doc, "div", "aa-zshare-stage-rail");
        const zLampSpecs = [
          { code: "L0", name: "Library & Sentinel" },
          { code: "L1", name: "Taxonomy Note-Taker" },
          { code: "L1.5", name: "Qualitative Studio" },
          { code: "L2", name: "Taxonomy Triage" },
          { code: "L3", name: "Constellation" },
          { code: "L3.5", name: "Evidence Loom" },
          { code: "L4", name: "Citation Provenance" },
          { code: "L5", name: "Atelier Organon" },
        ];
        for (let li = 0; li < zLampSpecs.length; li++) {
          const sp = zLampSpecs[li];
          const cnt = zStageCounts[sp.code] || 0;
          const lamp = h(doc, "div", `aa-zshare-stage-lamp${cnt > 0 ? " is-lit" : ""}`);
          lamp.setAttribute("title", `${sp.code} · ${sp.name}: ${cnt} deliverable${cnt === 1 ? "" : "s"} staged`);
          lamp.appendChild(h(doc, "span", "aa-zshare-lamp-dot"));
          lamp.appendChild(h(doc, "span", "aa-zshare-lamp-code", sp.code));
          if (cnt > 0) lamp.appendChild(h(doc, "span", "aa-zshare-lamp-cnt", String(cnt)));
          zStageRail.appendChild(lamp);
        }
        zAvDeck.appendChild(zStageRail);
        drawer.appendChild(zAvDeck);

        // Prominent 6-Bay Package Builder Cockpit Bridge (tied directly to Mode 1 Emerald)
        const ttApiRef = z && z.TaxonomyTriage && !isDeadObj(z.TaxonomyTriage) && z.TaxonomyTriage.api;
        if (ttApiRef && typeof ttApiRef.openCommandCenterWindow === "function") {
          const zBridge = h(doc, "div", "aa-zshare-builder-bridge");
          const zBHead = h(doc, "div", "aa-zshare-bridge-head");
          const zBTitle = h(doc, "div", "aa-zshare-bridge-title-wrap");
          const zBKickRow = h(doc, "div", "aa-zshare-bridge-kicker-row");
          zBKickRow.appendChild(h(doc, "span", "aa-zshare-led is-emerald"));
          zBKickRow.appendChild(h(doc, "span", "aa-zshare-bridge-kicker", "MODE 1 · 6-BAY MISSION PROFILES"));
          zBTitle.appendChild(zBKickRow);
          zBTitle.appendChild(h(doc, "span", "aa-zshare-bridge-sub", "Pre-arm staged cart deliverables (Bay 04) with Codebooks, Objectives, Prompts, Posters & Chronicle"));
          const zOpenFull = h(doc, "button", "aa-zshare-bridge-cta", "🎛️ Open 6-Bay Studio ↗");
          zOpenFull.setAttribute("type", "button");
          zOpenFull.setAttribute("title", "Open full 6-Bay Package Builder in Command Center with all cart deliverables pre-staged");
          zOpenFull.addEventListener("click", () => {
            close();
            ttApiRef.openCommandCenterWindow({ parentWin: win, tab: "package-builder" });
          });
          zBHead.append(zBTitle, zOpenFull);
          zBridge.appendChild(zBHead);

          const zRecRow = h(doc, "div", "aa-zshare-bridge-recipes");
          const zQuickRecs = [
            { id: "advisor_update", label: "🎓 Advisor", bays: "BAYS 01·02·04·05·06", tip: "Arm Advisor Update profile in 6-Bay Package Builder" },
            { id: "co_coder_irr", label: "🤝 Co-Coder IRR", bays: "BAYS 01·02·04", tip: "Arm Co-Coder IRR Onboarding profile in 6-Bay Package Builder" },
            { id: "peer_review_supplement", label: "📚 Peer Review", bays: "BAYS 01·02·03·05·06", tip: "Arm Peer-Review Methods Supplement profile in 6-Bay Package Builder" },
            { id: "custom_bundle", label: "🗂️ Custom Bays", bays: "BAYS 01–06", tip: "Open manual 6-Bay Package Builder switchboard" },
          ];
          for (let ri = 0; ri < zQuickRecs.length; ri++) {
            const qr = zQuickRecs[ri];
            const rb = h(doc, "button", "aa-zshare-recipe-chip");
            rb.setAttribute("type", "button");
            rb.setAttribute("title", `${qr.tip} (${qr.bays})`);
            rb.appendChild(h(doc, "span", "aa-zshare-recipe-lbl", qr.label));
            rb.appendChild(h(doc, "span", "aa-zshare-recipe-bays", qr.bays));
            rb.addEventListener("click", () => {
              close();
              ttApiRef.openCommandCenterWindow({ parentWin: win, tab: "package-builder", recipeId: qr.id });
            });
            zRecRow.appendChild(rb);
          }
          zBridge.appendChild(zRecRow);
          drawer.appendChild(zBridge);
        }

        if (cartNotice) {
          drawer.appendChild(h(doc, "div", "aa-zcart-notice", cartNotice));
        }

        const sBody = h(doc, "div", "aa-zcart-body");
        if (shareItems.length === 0) {
          const empty = h(doc, "div", "aa-zcart-empty");
          empty.appendChild(h(doc, "div", "aa-zcart-empty-title", "No scholarly deliverables staged yet"));
          empty.appendChild(
            h(
              doc,
              "div",
              "aa-zcart-empty-sub",
              "Click 🎁 Share Kit inside Library Sentinel, Qualitative Studio, Research Radar, Constellation, Evidence Loom, Citation Provenance, or Atelier Organon (or click + Stage Selected Item/Note above) to inspect deliverables visually and save a local .zip bundle."
            )
          );
          sBody.appendChild(empty);
        } else {
          shareItems.forEach((sItem, sIdx) => {
            if (!sItem || isDeadObj(sItem)) return;
            const stageMeta = core && typeof core.inferShareKitStageMeta === "function"
              ? core.inferShareKitStageMeta(sItem)
              : { stageCode: "L2", tone: "triage" };
            const prevMeta = core && typeof core.summarizeShareKitItemVisualPreview === "function"
              ? core.summarizeShareKitItemVisualPreview(sItem, sItem.content)
              : { kind: "text", badge: "MD", snippet: String(sItem.content || "").slice(0, 160) };

            const card = h(doc, "div", "aa-zshare-card");
            const top = h(doc, "div", "aa-zshare-card-top");
            const pills = h(doc, "div", "aa-zshare-pills");
            const stPill = h(doc, "span", "aa-zshare-stage-pill", stageMeta.stageCode);
            stPill.setAttribute("data-aa-tone", stageMeta.tone);
            pills.appendChild(stPill);
            pills.appendChild(h(doc, "span", "aa-zshare-ext-pill", prevMeta.badge));
            pills.appendChild(
              h(
                doc,
                "span",
                "aa-zshare-irb-pill" + (zIrbCorrupt ? " is-corrupt" : ""),
                zIrbCorrupt ? "⛔ Export Locked" : zIrbTokenCnt > 0 ? "🛡️ Pseudonymized" : "🛡️ IRB Cleared"
              )
            );
            const bytes = sItem.sizeBytes || (sItem.content ? sItem.content.length : 0);
            if (bytes > 0) {
              pills.appendChild(h(doc, "span", "aa-zshare-size", `${Math.max(0.1, Math.round((bytes / 1024) * 10) / 10)} KB`));
            }
            top.appendChild(pills);

            const ord = h(doc, "div", "aa-zshare-pills");
            if (shareItems.length > 1) {
              const upB = h(doc, "button", "aa-zdoc-tab", "▲");
              upB.setAttribute("type", "button");
              upB.disabled = sIdx === 0;
              upB.addEventListener("click", () => {
                if (sIdx <= 0) return;
                const [mv] = shareItems.splice(sIdx, 1);
                shareItems.splice(sIdx - 1, 0, mv);
                render();
              });
              const dnB = h(doc, "button", "aa-zdoc-tab", "▼");
              dnB.setAttribute("type", "button");
              dnB.disabled = sIdx === shareItems.length - 1;
              dnB.addEventListener("click", () => {
                if (sIdx >= shareItems.length - 1) return;
                const [mv] = shareItems.splice(sIdx, 1);
                shareItems.splice(sIdx + 1, 0, mv);
                render();
              });
              ord.append(upB, dnB);
            }
            const rmB = h(doc, "button", "aa-zpipe-close", "×");
            rmB.setAttribute("type", "button");
            rmB.setAttribute("title", "Remove from Share Kit");
            rmB.addEventListener("click", () => {
              unstageZoteroShareKitAssets(win, [sItem.id]);
              render();
            });
            ord.appendChild(rmB);
            top.appendChild(ord);
            card.appendChild(top);

            card.appendChild(h(doc, "div", "aa-zshare-title", sItem.title || sItem.fileName || sItem.id));
            if (sItem.sourceLabel || sItem.fileName) {
              card.appendChild(
                h(doc, "div", "aa-zshare-path", [sItem.sourceLabel, sItem.fileName].filter(Boolean).join(" · "))
              );
            }

            if (prevMeta.kind === "svg" && sItem.content && /<svg[\s>]/i.test(sItem.content)) {
              const svgThumb = h(
                doc,
                "div",
                "aa-zshare-svg-thumb" + (isZoteroLightBakedSvgContent(sItem.content) ? " is-light-baked-svg" : "")
              );
              appendSafeSvg(doc, svgThumb, sItem.content);
              svgThumb.addEventListener("click", () => openZoteroShareKitLightbox(doc, sItem));
              card.appendChild(svgThumb);
            } else {
              card.appendChild(h(doc, "div", "aa-zshare-snippet", prevMeta.snippet));
            }

            const acts = h(doc, "div", "aa-zshare-pills");
            const peekB = h(doc, "button", "aa-zdoc-tab is-active", "👁️ Visual Peek");
            peekB.setAttribute("type", "button");
            peekB.addEventListener("click", () => openZoteroShareKitLightbox(doc, sItem));
            acts.appendChild(peekB);

            const cpB = h(doc, "button", "aa-zdoc-tab", "📋 Copy");
            cpB.setAttribute("type", "button");
            cpB.addEventListener("click", () => {
              const irbCheck = loadZoteroIrbShieldSync(z);
              if (irbCheck.error) {
                cartNotice = `⛔ IRB Shield fail-closed: ${irbCheck.error}`;
                render();
                return;
              }
              const cleanVal = applyZoteroIrbScrub(scrubZoteroText(sItem.content || sItem.path || sItem.title || ""), irbCheck);
              copyZoteroShareString(cleanVal);
              cartNotice = `📋 Copied "${applyZoteroIrbScrub(scrubZoteroText(sItem.fileName || sItem.title), irbCheck)}".`;
              render();
            });
            acts.appendChild(cpB);
            card.appendChild(acts);
            sBody.appendChild(card);
          });
        }
        drawer.appendChild(sBody);

        const sFoot = h(doc, "div", "aa-zcart-foot aa-zshare-foot");
        sFoot.appendChild(h(doc, "div", "aa-zshare-foot-kicker", "EXPORT COLLEAGUE & ADVISOR SHARE KIT (LOCAL ONLY)"));
        const zCheckoutRow = h(doc, "div", "aa-zshare-checkout-row");
        const zipBtn = h(
          doc,
          "button",
          "aa-zdoc-send-btn aa-zshare-primary-btn",
          shareItems.length ? `📦 Save Share Kit (${shareItems.length} .zip)` : "📦 Save Share Kit (.zip)"
        );
        zipBtn.setAttribute("type", "button");
        zipBtn.disabled = shareItems.length === 0;
        zipBtn.addEventListener("click", async () => {
          const res = await saveZoteroShareKitZipViaPicker(doc, win, shareItems);
          if (res && res.irbError) {
            cartNotice = `⛔ IRB Shield fail-closed: ${res.irbError}`;
            render();
          } else if (res && res.ok) {
            cartNotice = `📦 Saved Share Kit (.zip) with ${res.count} deliverable(s) + manifest.`;
            render();
          }
        });
        zCheckoutRow.appendChild(zipBtn);

        const cpAllBtn = h(doc, "button", "aa-zdoc-act-btn", "📋 Copy Combined (.md)");
        cpAllBtn.setAttribute("type", "button");
        cpAllBtn.disabled = shareItems.length === 0;
        cpAllBtn.addEventListener("click", () => {
          const irbCheck = loadZoteroIrbShieldSync(z);
          if (irbCheck.error) {
            cartNotice = `⛔ IRB Shield fail-closed: ${irbCheck.error}`;
            render();
            return;
          }
          if (core && typeof core.buildShareKitCombinedMarkdown === "function") {
            const scrubbedItems = shareItems.map((it) => ({
              title: applyZoteroIrbScrub(scrubZoteroText(it.title || it.fileName || ""), irbCheck),
              fileName: applyZoteroIrbScrub(scrubZoteroText(it.fileName || it.title || ""), irbCheck),
              stageId: it.stageId || "",
              sourceLabel: it.sourceLabel || "",
              content: applyZoteroIrbScrub(scrubZoteroText(it.content || ""), irbCheck),
            }));
            const md = applyZoteroIrbScrub(
              core.buildShareKitCombinedMarkdown(scrubbedItems, { hostLabel: "Aporia Atelier · Zotero Desktop" }),
              irbCheck
            );
            copyZoteroShareString(md);
            cartNotice = `📋 Copied combined Share Kit Markdown (${scrubbedItems.length} deliverable${scrubbedItems.length === 1 ? "" : "s"}).`;
            render();
          }
        });
        zCheckoutRow.appendChild(cpAllBtn);
        sFoot.appendChild(zCheckoutRow);

        if (z && z.TaxonomyTriage && z.TaxonomyTriage.api && typeof z.TaxonomyTriage.api.openCommandCenterWindow === "function") {
          const zStudioCradle = h(doc, "div", "aa-zshare-studio-mode-cradle");
          const openCcShareBtn = h(doc, "button", "aa-zshare-studio-mode-card");
          openCcShareBtn.setAttribute("type", "button");
          openCcShareBtn.setAttribute("title", "Open Command Center -> 6-Bay Colleague Package Builder & Co-Author Diff Studio");
          const zStTop = h(doc, "div", "aa-zshare-studio-mode-top");
          const zStKick = h(doc, "span", "aa-zshare-studio-mode-kicker-wrap");
          zStKick.appendChild(h(doc, "span", "aa-zshare-studio-mode-led"));
          zStKick.appendChild(h(doc, "span", "aa-zshare-studio-mode-idx", "MODE 1 · FULL 6-BAY WORKSTATION"));
          zStTop.appendChild(zStKick);
          zStTop.appendChild(
            h(
              doc,
              "span",
              "aa-zshare-studio-mode-cnt",
              shareItems.length > 0 ? `BAY 04: ${shareItems.length} · 6 BAYS ↗` : "OPEN 6 BAYS ↗"
            )
          );
          openCcShareBtn.appendChild(zStTop);
          openCcShareBtn.appendChild(
            h(doc, "div", "aa-zshare-studio-mode-lbl", "🎛️ 6-Bay Package Builder & Co-Author Diff")
          );
          openCcShareBtn.appendChild(
            h(
              doc,
              "div",
              "aa-zshare-studio-mode-sub",
              shareItems.length > 0
                ? `Carries ${shareItems.length} staged cart deliverable${shareItems.length === 1 ? "" : "s"} into Bay 04 + Codebooks, Posters & Chronicle`
                : "Codebooks (.qdc), Objectives, Prompts, Posters, Chronicle & side-by-side Co-Author Diff"
            )
          );
          openCcShareBtn.addEventListener("click", () => {
            close();
            z.TaxonomyTriage.api.openCommandCenterWindow({ parentWin: win, tab: "package-builder" });
          });
          zStudioCradle.appendChild(openCcShareBtn);
          sFoot.appendChild(zStudioCradle);
        }
        drawer.appendChild(sFoot);
        return;
      }

      let pasteZoneRef = null;
      const tryPasteNow = async (fallbackToPicker) => {
        if (items.length >= 12) {
          cartNotice = "Workflow Capture Cart limit (12 items) reached.";
          render();
          return;
        }
        const url = await readZoteroPngFromClipboard(win);
        if (url) {
          addDataUrlImage(url, "clipboard");
          return;
        }
        if (fallbackToPicker && fIn) {
          cartNotice = "Clipboard empty — opened file picker (or copy a screenshot and press Ctrl+V).";
          render();
          fIn.click();
          return;
        }
        if (pasteZoneRef) {
          try { pasteZoneRef.focus(); } catch (_) {}
          if (pasteZoneRef.classList && typeof pasteZoneRef.classList.add === "function") pasteZoneRef.classList.add("is-armed");
        }
        cartNotice = "No image detected on system clipboard — copy a screenshot first, press Ctrl+V / Cmd+V, or click 📂 Browse Images…";
        render();
      };

      const track = h(doc, "div", "aa-zcart-track");
      const snapBtn = h(doc, "button", "aa-zdoc-send-btn", "📸 Snap Window");
      snapBtn.setAttribute("type", "button");
      snapBtn.setAttribute("title", "Capture a privacy-blurred PNG of this Zotero window into the Capture Cart");
      snapBtn.addEventListener("click", async () => {
        if (items.length >= 12) {
          cartNotice = "Workflow Capture Cart limit (12 items) reached.";
          render();
          return;
        }
        backdrop.style.visibility = "hidden";
        let captured = null;
        try {
          captured = await captureZoteroBlurredWindowPng(doc, win, o.sourcePluginName || "Zotero Companion");
        } finally {
          backdrop.style.visibility = "";
        }
        if (captured) {
          items.push(captured);
          editingId = captured.id;
          zHolder._aaCartLastCompartment = "snaps";
          activeCompartment = "snaps";
          cartNotice = `📸 Captured "${captured.filename}" into Capture Cart.`;
          playZoteroShutterSound(win);
          notifyZoteroCaptureCartChanged(win);
        } else {
          cartNotice = "Direct window snapshot unavailable here — use 📋 Paste (Ctrl+V) or 📎 Attach.";
          render();
        }
      });

      const pasteBtn = h(doc, "button", "aa-zdoc-tab", "📋 Paste");
      pasteBtn.setAttribute("type", "button");
      pasteBtn.setAttribute("title", "Paste screenshot image from system clipboard (or press Ctrl+V / Cmd+V)");
      pasteBtn.addEventListener("click", () => { void tryPasteNow(false); });

      const fIn = h(doc, "input", "");
      fIn.setAttribute("type", "file");
      fIn.setAttribute("multiple", "true");
      fIn.setAttribute("accept", ".png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.md,.txt,.json,.log,.csv");
      fIn.style.display = "none";
      fIn.addEventListener("change", () => {
        ingestZoteroFiles(fIn.files, "attached");
        fIn.value = "";
      });
      const attBtn = h(doc, "button", "aa-zdoc-tab", "📎 Attach");
      attBtn.setAttribute("type", "button");
      attBtn.addEventListener("click", () => fIn.click());
      track.append(fIn, snapBtn, pasteBtn, attBtn);

      const unredactedImgs = items.filter(
        (ci) => ci && ci.isImage && ci.origDataUrl && !ci.blurVeilApplied && (!Array.isArray(ci.rects) || ci.rects.length === 0) && !/\.svg$/i.test(String(ci.filename || ""))
      );
      if (unredactedImgs.length > 0) {
        const smartBatchBtn = h(doc, "button", "aa-zdoc-tab is-active", `✨ Smart Black-out (${unredactedImgs.length})`);
        smartBatchBtn.setAttribute("type", "button");
        smartBatchBtn.setAttribute("title", "Scan all unredacted pasted/attached screenshots locally ($0.00, 0 pixels sent off-device) and place starting blackout bars");
        smartBatchBtn.addEventListener("click", async () => {
          const count = await autoSmartBlackoutZoteroCartItems(unredactedImgs, doc, win);
          cartNotice = count > 0
            ? `✨ Smart Black-out ($0 Local) placed blackout bars on ${count} image(s) — verify with 👁️ 1:1.`
            : "No dense text regions detected — click ⬛ Blackout to drag manual bars.";
          notifyZoteroCaptureCartChanged(win);
        });
        track.appendChild(smartBatchBtn);
      }

      const isGrid = items.length >= 2 && (zHolder._aaCartViewMode || "grid") === "grid";
      if (isGrid && !zHolder._aaCartGridAutoWidened && (!zHolder._aaCartDrawerWidthPx || zHolder._aaCartDrawerWidthPx < 520)) {
        zHolder._aaCartGridAutoWidened = true;
        applyDrawerWidth(580);
      }
      if (items.length >= 2) {
        const viewBtn = h(doc, "button", "aa-zdoc-tab" + (isGrid ? " is-active" : ""), isGrid ? "⊞ 2-Col" : "☰ List");
        viewBtn.setAttribute("type", "button");
        viewBtn.setAttribute("title", isGrid ? "Switch Capture Cart to single-column detail list" : "Switch Capture Cart to compact 2-column grid");
        viewBtn.addEventListener("click", () => {
          zHolder._aaCartViewMode = isGrid ? "list" : "grid";
          if (zHolder._aaCartViewMode === "grid" && (!zHolder._aaCartDrawerWidthPx || zHolder._aaCartDrawerWidthPx < 520)) {
            applyDrawerWidth(580);
          }
          render();
        });
        track.appendChild(viewBtn);
      }

      if (items.length > 0) {
        const clrBtn = h(doc, "button", "aa-zdoc-tab", "Clear");
        clrBtn.setAttribute("type", "button");
        clrBtn.addEventListener("click", () => {
          if (!zHolder._aaAtelierCartHydrated) {
            zHolder._aaClearedSnapsBeforeHydrate = true;
          }
          items.length = 0;
          editingId = null;
          cartNotice = "";
          notifyZoteroCaptureCartChanged(win);
        });
        track.appendChild(clrBtn);
      }
      drawer.appendChild(track);

      if (cartNotice) {
        drawer.appendChild(h(doc, "div", "aa-zcart-notice", cartNotice));
      }

      const body = h(doc, "div", "aa-zcart-body");
      body.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        if (pasteZoneRef && pasteZoneRef.classList && typeof pasteZoneRef.classList.add === "function") pasteZoneRef.classList.add("is-dragover");
      });
      body.addEventListener("dragleave", () => {
        if (pasteZoneRef && pasteZoneRef.classList && typeof pasteZoneRef.classList.remove === "function") pasteZoneRef.classList.remove("is-dragover");
      });
      body.addEventListener("drop", (ev) => {
        ev.preventDefault();
        if (pasteZoneRef && pasteZoneRef.classList && typeof pasteZoneRef.classList.remove === "function") pasteZoneRef.classList.remove("is-dragover");
        if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
          ingestZoteroFiles(ev.dataTransfer.files, "dropped");
        }
      });

      if (items.length < 12) {
        pasteZoneRef = h(doc, "div", "aa-zcart-paste-zone");
        pasteZoneRef.setAttribute("tabindex", "0");
        pasteZoneRef.appendChild(h(doc, "div", "aa-zcart-paste-title", "📋 + Add Screenshot or Drop Files Here"));
        pasteZoneRef.appendChild(h(doc, "div", "aa-zcart-paste-sub", "Paste clipboard screenshot (Ctrl+V / Cmd+V), browse files, or drag & drop up to 12 items (12 MB max)"));
        const pzActs = h(doc, "div", "aa-zdoc-actions");
        pzActs.style.justifyContent = "center";
        pzActs.style.marginTop = "6px";
        const pzPasteBtn = h(doc, "button", "aa-zdoc-cart-btn", "📋 Paste Clipboard");
        pzPasteBtn.setAttribute("type", "button");
        pzPasteBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          void tryPasteNow(false);
        });
        const pzBrowseBtn = h(doc, "button", "aa-zdoc-cart-btn", "📂 Browse Images…");
        pzBrowseBtn.setAttribute("type", "button");
        pzBrowseBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          fIn.click();
        });
        pzActs.append(pzPasteBtn, pzBrowseBtn);
        pasteZoneRef.appendChild(pzActs);
        pasteZoneRef.addEventListener("click", () => { void tryPasteNow(true); });
        pasteZoneRef.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            void tryPasteNow(true);
          }
        });
        body.appendChild(pasteZoneRef);
      }

      if (!items.length) {
        const emp = h(doc, "div", "aa-zcart-empty");
        if (core && typeof core.renderCaptureCartSkeuomorphSVG === "function") {
          const big = h(doc, "div", "aa-zcart-empty-svg");
          appendSafeSvg(doc, big, core.renderCaptureCartSkeuomorphSVG(0, { theme, variant: "hero" }));
          emp.appendChild(big);
        }
        emp.appendChild(h(doc, "div", "aa-zdoc-card-title", "Your Capture Cart is empty"));
        emp.appendChild(h(doc, "div", "aa-zdoc-sub", "Snap blurred Zotero windows, paste clipboard screenshots (Ctrl+V), redact locally with Smart Black-out, and send to Organon Suite Doctor."));
        body.appendChild(emp);
      } else {
        const isCiProtected = (ci) =>
          Boolean(ci && (ci.blurVeilApplied || ci.redacted || (Array.isArray(ci.rects) && ci.rects.length > 0)));
        const formatCiBadge = (ci) => {
          const nBars = Array.isArray(ci.rects) ? ci.rects.length : 0;
          if (ci.blurVeilApplied && nBars > 0) return `Blurred + ${nBars}⬛ ✓`;
          if (ci.blurVeilApplied) return "Blurred ✓";
          if (nBars > 0) return `Redacted (${nBars}) ✓`;
          if (ci.redacted) return "Redacted ✓";
          return "⚠️ Unredacted";
        };
        const syncCiBadge = (badgeEl, ci) => {
          if (!badgeEl) return;
          const prot = isCiProtected(ci);
          badgeEl.textContent = formatCiBadge(ci);
          badgeEl.className = prot ? "aa-zdoc-pill is-ok" : "aa-zdoc-pill is-warn is-unredacted";
          badgeEl.style.display = prot || ci.isImage ? "" : "none";
        };
        const gridHost = h(doc, "div", "aa-zcart-grid" + (isGrid ? " is-grid-view" : ""));
        items.forEach((ci, idx) => {
          const spec = core && typeof core.resolveComponentVisualSpec === "function"
            ? core.resolveComponentVisualSpec(ci.sourcePluginId || o.sourcePluginId || "zotero-atelier-organon@asstrole", theme)
            : { accent: "#10b981", layer: "L5" };
          const card = h(doc, "div", "aa-zcart-card" + (editingId === ci.id ? " is-editing" : ""));
          setCssVar(card, "--aa-zitem-c", spec.accent);
          const row = h(doc, "div", "aa-zcart-card-head");
          row.appendChild(h(doc, "span", "aa-zdoc-pill is-ok", `#${idx + 1} · ${spec.layer}`));
          row.appendChild(h(doc, "span", "aa-zcart-fn", ci.filename));
          const safeBadge = h(doc, "span", "aa-zdoc-pill is-ok", formatCiBadge(ci));
          safeBadge.setAttribute(
            "title",
            isCiProtected(ci)
              ? "Privacy blur or local blackout bars applied"
              : "External pasted/attached screenshot has no auto-blur or blackout bars yet — use ✨ Smart Black-out or ⬛ Blackout"
          );
          syncCiBadge(safeBadge, ci);
          row.appendChild(safeBadge);
          if (items.length > 1) {
            const moveStep = (delta) => {
              const targetIdx = idx + delta;
              if (targetIdx < 0 || targetIdx >= items.length) return;
              const tmp = items[idx];
              items[idx] = items[targetIdx];
              items[targetIdx] = tmp;
              renumberZoteroCartItems(items);
              notifyZoteroCaptureCartChanged(win);
            };
            if (idx > 0) {
              const upB = h(doc, "button", "aa-zdoc-cart-mv", "▲");
              upB.setAttribute("type", "button");
              upB.setAttribute("title", "Move capture step earlier");
              upB.addEventListener("click", () => moveStep(-1));
              row.appendChild(upB);
            }
            if (idx < items.length - 1) {
              const dnB = h(doc, "button", "aa-zdoc-cart-mv", "▼");
              dnB.setAttribute("type", "button");
              dnB.setAttribute("title", "Move capture step later");
              dnB.addEventListener("click", () => moveStep(1));
              row.appendChild(dnB);
            }
          }
          const rm = h(doc, "button", "aa-zdoc-cart-rm", "×");
          rm.setAttribute("type", "button");
          rm.addEventListener("click", () => {
            items.splice(idx, 1);
            renumberZoteroCartItems(items);
            if (editingId === ci.id) editingId = null;
            notifyZoteroCaptureCartChanged(win);
          });
          row.appendChild(rm);
          card.appendChild(row);

          let im = null;
          if (ci.isImage && (ci.redactedDataUrl || ci.origDataUrl)) {
            const imgWrap = h(doc, "div", "aa-zcart-thumb-wrap");
            im = h(doc, "img", "aa-zcart-thumb");
            im.setAttribute("src", ci.redactedDataUrl || ci.origDataUrl);
            im.setAttribute("alt", ci.filename);
            im.addEventListener("click", () => {
              editingId = editingId === ci.id ? null : ci.id;
              render();
            });
            imgWrap.appendChild(im);
            card.appendChild(imgWrap);

            const capIn = h(doc, "input", "aa-zdoc-input");
            capIn.setAttribute("type", "text");
            capIn.setAttribute("placeholder", "Step note (auto-fills bug repro steps)…");
            capIn.value = ci.caption || "";
            capIn.addEventListener("input", () => {
              ci.caption = capIn.value;
              schedulePersistZoteroAtelierCart(win, 280);
            });
            card.appendChild(capIn);

            const acts = h(doc, "div", "aa-zdoc-actions");
            const bBrush = h(doc, "button", "aa-zdoc-cart-btn", editingId === ci.id ? "Hide Brush" : "⬛ Blackout");
            bBrush.setAttribute("type", "button");
            bBrush.addEventListener("click", () => {
              editingId = editingId === ci.id ? null : ci.id;
              render();
            });
            const bCopy = h(doc, "button", "aa-zdoc-cart-btn", "📋 Copy PNG");
            bCopy.setAttribute("type", "button");
            bCopy.addEventListener("click", async () => {
              const ok = await copyZoteroPngToClipboard(win, ci.redactedDataUrl || ci.origDataUrl);
              cartNotice = ok ? `📸 Copied "${ci.filename}" — press Ctrl+V on GitHub.` : "Use 💾 Save PNG to download.";
              render();
            });
            const bView = h(doc, "button", "aa-zdoc-cart-btn", "👁️ 1:1");
            bView.setAttribute("type", "button");
            bView.addEventListener("click", () => openZoteroImageLightbox(doc, win, ci));
            const bSave = h(doc, "button", "aa-zdoc-cart-btn", "💾 Save PNG");
            bSave.setAttribute("type", "button");
            bSave.addEventListener("click", () => void saveZoteroImageEntry(doc, win, ci));
            acts.append(bBrush, bCopy, bView, bSave);
            card.appendChild(acts);

            if (editingId === ci.id && ci.origDataUrl) {
              renderZoteroTrueRatioBlackoutCanvas(
                doc,
                win,
                card,
                ci,
                (evtType) => {
                  if (evtType === "update") {
                    if (im && ci.redactedDataUrl) im.setAttribute("src", ci.redactedDataUrl);
                    syncCiBadge(safeBadge, ci);
                    suppressNextStoreRender = true;
                    notifyZoteroCaptureCartChanged(win);
                    suppressNextStoreRender = false;
                  } else if (evtType === "done") {
                    editingId = null;
                    notifyZoteroCaptureCartChanged(win);
                  }
                },
                {
                  onSmartNotice: (msg) => {
                    cartNotice = msg;
                  },
                }
              );
            }
          }
          gridHost.appendChild(card);
        });
        body.appendChild(gridHost);
      }
      drawer.appendChild(body);

      const foot = h(doc, "div", "aa-zcart-foot");
      for (const [mId, mLbl] of [["bug", "🐛 Bug Report"], ["feature", "✨ Feature"], ["suggestion", "💡 Suggestion"]]) {
        const b = h(doc, "button", mId === "bug" ? "aa-zdoc-send-btn" : "aa-zdoc-act-btn", mLbl);
        b.setAttribute("type", "button");
        b.addEventListener("click", () => {
          close();
          openSuiteDoctorDialog(doc, Object.assign({}, o, { initialTab: "issue", issueType: mId }));
        });
        foot.appendChild(b);
      }
      drawer.appendChild(foot);
    };

    const onStoreChange = () => {
      if (!backdrop.isConnected || (win && win.closed)) {
        st.listeners.delete(onStoreChange);
        return;
      }
      if (suppressNextStoreRender) return;
      render();
    };
    onStoreChange._win = win;
    st.listeners.add(onStoreChange);
    bindSafeWindowTeardown(win, () => {
      try { st.listeners.delete(onStoreChange); } catch (_) {}
      unwatchCartTheme();
    });
    render();
    mountTarget.appendChild(backdrop);
    unwatchCartTheme = bindOverlayThemeWatcher(doc, win, backdrop, () => render());
    return { close };
  }

  function openZoteroComponentPickerDialog(doc, opts) {
    const core = getCore();
    if (!doc || !core || !Array.isArray(core.SUITE_COMPONENT_VISUAL_CATALOG)) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc.defaultView;
    const prev = doc.getElementById("aa-zcomp-backdrop");
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc, o);

    let platformFilter = "all";
    let stageFilter = "all";
    let query = "";
    const selectedId = String(o.selectedId || "");
    const detectedId = String(o.detectedId || "");

    const backdrop = h(doc, "div", "aa-zpipe-backdrop");
    backdrop.setAttribute("id", "aa-zcomp-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    const modal = h(doc, "div", "aa-zpipe-modal aa-zcomp-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Choose Aporia Atelier Component");
    backdrop.appendChild(modal);

    let unwatchCompTheme = () => {};
    const close = () => {
      unwatchCompTheme();
      if (win) win.removeEventListener("keydown", onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    backdrop.__aaClose = close;
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        close();
      }
    };
    if (win) win.addEventListener("keydown", onKey, true);
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) close();
    });

    const render = () => {
      const theme = detectTheme(doc);
      const isLight = theme === "light";
      backdrop.setAttribute("data-aa-theme", theme);
      modal.textContent = "";
      const catalog = core.SUITE_COMPONENT_VISUAL_CATALOG;
      const stageSections = Array.isArray(core.SUITE_COMPONENT_STAGE_SECTIONS)
        ? core.SUITE_COMPONENT_STAGE_SECTIONS
        : [];
      const resolvedSelId = selectedId ? core.resolveComponentVisualSpec(selectedId, theme).id : "";
      const resolvedDetId = detectedId ? core.resolveComponentVisualSpec(detectedId, theme).id : "";

      const head = h(doc, "div", "aa-pipe-head aa-uhead is-modal");
      head.setAttribute("data-aa-tone", "aporia");
      const logoCol = h(doc, "div", "aa-logo-stage-col aa-uhead-logo-col");
      const logo = h(doc, "div", "aa-pipe-logo aa-uhead-bento");
      appendSafeSvg(doc, logo, core.renderPipelineHeaderBentoSVG(theme));
      logoCol.appendChild(logo);
      appendStagePill(doc, logoCol, "l5-ai", { micro: true, microLabel: "SUITE" });
      head.appendChild(logoCol);
      const copy = h(doc, "div", "aa-pipe-head-copy aa-uhead-stack");
      const titleRow = h(doc, "div", "aa-uhead-title-row");
      titleRow.appendChild(h(doc, "h2", "aa-pipe-title aa-uhead-title", "Choose Aporia Atelier Component"));
      copy.appendChild(titleRow);
      copy.appendChild(h(doc, "div", "aa-pipe-sub aa-uhead-sub", `Color-keyed across L0 → L5 Research Pipeline stages (${catalog.length} plugins & workspace modes across Zotero 7–11, Obsidian, and CLI / MCP).`));
      head.appendChild(copy);
      head.appendChild(createBetaBadge(doc, { compact: true, stageId: "l5-ai", sourcePluginId: selectedId || detectedId }));
      head.appendChild(createCaptureCartButton(doc, { compact: true, stageId: "l5-ai", sourcePluginId: selectedId || detectedId, sourcePluginName: "Suite Component Picker" }));
      head.appendChild(createDoctorIconButton(doc, { compact: true, skipCart: true, stageId: "l5-ai", sourcePluginId: selectedId || detectedId, sourcePluginName: "Suite Component Picker" }));
      const orbSeal = h(doc, "button", "aa-sguide-orb-btn");
      orbSeal.setAttribute("type", "button");
      orbSeal.setAttribute("title", "Aporia Atelier — Open Interactive Research Pipeline Guide");
      orbSeal.setAttribute("aria-label", "Aporia Atelier — Open Interactive Research Pipeline Guide");
      appendSafeSvg(doc, orbSeal, renderAporiaEmblemSvg(theme, 24));
      orbSeal.addEventListener("click", () => {
        openPipelineGuideDialog(doc, "l5-ai", "overview");
      });
      head.appendChild(orbSeal);
      const closeX = h(doc, "button", "aa-zpipe-close", "×");
      closeX.setAttribute("type", "button");
      closeX.addEventListener("click", close);
      head.appendChild(closeX);
      modal.appendChild(head);

      const bar = h(doc, "div", "aa-zcomp-bar");
      const tabs = h(doc, "div", "aa-zunderline-tabs");
      for (const [tId, tLbl] of [
        ["all", `All (${catalog.length})`],
        ["zotero", `Zotero 7–11 (${catalog.filter((c) => c.platform === "zotero").length})`],
        ["obsidian", `Obsidian (${catalog.filter((c) => c.platform === "obsidian").length})`],
        ["mcp", `CLI & MCP (${catalog.filter((c) => c.platform === "mcp").length})`],
      ]) {
        const tb = h(doc, "button", `aa-zunderline-tab${platformFilter === tId ? " is-active" : ""}`, tLbl);
        tb.setAttribute("type", "button");
        tb.addEventListener("click", () => {
          platformFilter = tId;
          render();
        });
        tabs.appendChild(tb);
      }
      const search = h(doc, "input", "aa-zdoc-input aa-zcomp-search");
      search.setAttribute("type", "search");
      search.setAttribute("placeholder", "Filter by name, mode (Matrix, Radar…), L0..L5, or role…");
      search.setAttribute("aria-label", "Filter Aporia Atelier components and workspace modes");
      search.value = query;
      bar.append(tabs, search);
      modal.appendChild(bar);

      if (stageSections.length > 0) {
        const stageRail = h(doc, "div", "aa-zcomp-stage-rail");
        stageRail.appendChild(h(doc, "span", "aa-zcomp-stage-kicker", "STAGE:"));
        const allChip = h(doc, "button", `aa-zcomp-stage-chip${stageFilter === "all" ? " is-active" : ""}`, "All Stages");
        allChip.setAttribute("type", "button");
        allChip.setAttribute("aria-pressed", stageFilter === "all" ? "true" : "false");
        allChip.addEventListener("click", () => {
          stageFilter = "all";
          render();
        });
        stageRail.appendChild(allChip);
        for (const sec of stageSections) {
          const countInPlat = catalog.filter(
            (c) => c.layer === sec.layer && (platformFilter === "all" || c.platform === platformFilter)
          ).length;
          if (!countInPlat) continue;
          const active = stageFilter === sec.layer;
          const chip = h(doc, "button", `aa-zcomp-stage-chip${active ? " is-active" : ""}`, `${sec.layer} (${countInPlat})`);
          chip.setAttribute("type", "button");
          chip.setAttribute("aria-pressed", active ? "true" : "false");
          setCssVar(chip, "--aa-zstage-c", isLight ? sec.colorLight : sec.colorDark);
          setCssVar(chip, "--aa-zstage-bg", isLight ? "rgba(109, 40, 217, 0.08)" : "rgba(167, 139, 250, 0.14)");
          chip.addEventListener("click", () => {
            stageFilter = active ? "all" : sec.layer;
            render();
          });
          stageRail.appendChild(chip);
        }
        modal.appendChild(stageRail);
      }

      const gridWrap = h(doc, "div", "aa-pipe-body");
      let firstCardBtn = null;
      const renderCardInto = (grid, item) => {
        const spec = core.resolveComponentVisualSpec(item.id, theme);
        const isSel = Boolean(resolvedSelId && item.id === resolvedSelId);
        const isDet = Boolean(resolvedDetId && item.id === resolvedDetId);
        const card = h(doc, "button", `aa-zcomp-card${isSel ? " is-selected" : ""}`);
        card.setAttribute("type", "button");
        if (!firstCardBtn) firstCardBtn = card;
        setCssVar(card, "--aa-zcomp-c", spec.accent);
        setCssVar(card, "--aa-zcomp-bg", spec.bg);
        setCssVar(card, "--aa-zcomp-bd", spec.border);

        const ico = h(doc, "div", "aa-zcomp-ico");
        appendSafeSvg(doc, ico, core.renderComponentLevelIconSVG(item.id, { theme, size: 28 }));
        card.appendChild(ico);

        const col = h(doc, "div", "aa-zcomp-col");
        const top = h(doc, "div", "aa-zcomp-top");
        const pill = h(doc, "span", "aa-zcomp-pill", item.pillLabel);
        setCssVar(pill, "--aa-zcomp-c", spec.accent);
        setCssVar(pill, "--aa-zcomp-bg", spec.bg);
        setCssVar(pill, "--aa-zcomp-bd", spec.border);
        top.appendChild(pill);
        top.appendChild(h(doc, "span", "aa-zcomp-plat", item.platformLabel));
        if (isDet) top.appendChild(h(doc, "span", "aa-zcomp-det", "Active View"));
        if (isSel) top.appendChild(h(doc, "span", "aa-zcomp-sel", "✓ Selected"));
        col.appendChild(top);
        col.appendChild(h(doc, "div", "aa-zcomp-name", item.name));
        col.appendChild(h(doc, "div", "aa-zcomp-role", item.role));
        card.appendChild(col);

        card.addEventListener("click", () => {
          if (typeof o.onSelect === "function") o.onSelect(item);
          close();
        });
        grid.appendChild(card);
      };

      const drawGrid = () => {
        gridWrap.textContent = "";
        firstCardBtn = null;
        const q = query.trim().toLowerCase();
        const filtered = catalog.filter((c) => {
          if (platformFilter !== "all" && c.platform !== platformFilter) return false;
          if (stageFilter !== "all" && c.layer !== stageFilter) return false;
          if (q) {
            const aliasesStr = Array.isArray(c.aliases) ? c.aliases.join(" ") : "";
            const hay = `${c.name} ${c.layer} ${c.pillLabel} ${c.platformLabel} ${c.repo} ${c.role} ${aliasesStr}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        if (!filtered.length) {
          gridWrap.appendChild(h(doc, "div", "aa-zdoc-sub", `No plugins or workspace modes match "${query.trim()}". Clear the search or switch filters.`));
          return;
        }
        if (stageSections.length > 0) {
          for (const sec of stageSections) {
            const secItems = filtered.filter((c) => c.layer === sec.layer);
            if (!secItems.length) continue;
            const secWrap = h(doc, "div", "aa-zcomp-sec-wrap");
            const secHead = h(doc, "div", "aa-zcomp-sec-head");
            setCssVar(secHead, "--aa-zsec-c", isLight ? sec.colorLight : sec.colorDark);
            secHead.appendChild(h(doc, "span", "aa-zcomp-sec-dot"));
            secHead.appendChild(h(doc, "span", "aa-zcomp-sec-title", sec.title));
            secHead.appendChild(h(doc, "span", "aa-zcomp-sec-rule"));
            secHead.appendChild(h(doc, "span", "aa-zcomp-sec-count", String(secItems.length)));
            secWrap.appendChild(secHead);
            const grid = h(doc, "div", "aa-zcomp-grid");
            for (const item of secItems) {
              renderCardInto(grid, item);
            }
            secWrap.appendChild(grid);
            gridWrap.appendChild(secWrap);
          }
        } else {
          const grid = h(doc, "div", "aa-zcomp-grid");
          for (const item of filtered) {
            renderCardInto(grid, item);
          }
          gridWrap.appendChild(grid);
        }
      };
      search.addEventListener("input", () => {
        query = search.value;
        drawGrid();
      });
      search.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowDown" && firstCardBtn && typeof firstCardBtn.focus === "function") {
          ev.preventDefault();
          firstCardBtn.focus();
        } else if (ev.key === "Enter" && firstCardBtn) {
          ev.preventDefault();
          firstCardBtn.click();
        }
      });
      drawGrid();
      modal.appendChild(gridWrap);

      const foot = h(doc, "div", "aa-pipe-footer");
      foot.appendChild(h(doc, "div", "aa-zdoc-sub", "Tip: Sub-modes (Synthesis Matrix, Command Center, Radar, Digest, Tag Tree) route issues automatically to their parent repository."));
      foot.appendChild(h(doc, "div", "aa-pipe-footer-spacer"));
      const cancelBtn = h(doc, "button", "aa-pipe-nav-btn", "Cancel");
      cancelBtn.setAttribute("type", "button");
      cancelBtn.addEventListener("click", close);
      foot.appendChild(cancelBtn);
      modal.appendChild(foot);

      const sched = win && typeof win.setTimeout === "function" ? win.setTimeout.bind(win) : setTimeout;
      sched(() => {
        const selCard = gridWrap.querySelector && gridWrap.querySelector(".aa-zcomp-card.is-selected");
        if (selCard && typeof selCard.scrollIntoView === "function") {
          try { selCard.scrollIntoView({ block: "nearest" }); } catch (_) {}
        }
        if (search && typeof search.focus === "function") {
          try { search.focus(); } catch (_) {}
        }
      }, 20);
    };

    render();
    mountTarget.appendChild(backdrop);
    unwatchCompTheme = bindOverlayThemeWatcher(doc, win, backdrop, () => {
      const prevBody = modal.querySelector && modal.querySelector(".aa-pipe-body");
      const prevScroll = prevBody ? prevBody.scrollTop : 0;
      render();
      const nextBody = modal.querySelector && modal.querySelector(".aa-pipe-body");
      if (nextBody && prevScroll > 0) nextBody.scrollTop = prevScroll;
    });
    return { close };
  }

  function createZoteroComponentTriggerButton(doc, opts) {
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const btn = h(doc, "button", "aa-zcomp-trigger");
    btn.setAttribute("type", "button");
    let currentId = String(o.selectedId || "zotero-atelier-organon@asstrole");

    const paint = (idOrRepo) => {
      currentId = String(idOrRepo || currentId);
      btn.textContent = "";
      const theme = detectTheme(doc);
      const spec = core && typeof core.resolveComponentVisualSpec === "function"
        ? core.resolveComponentVisualSpec(currentId, theme)
        : { id: currentId, name: currentId, pillLabel: "L5 · AI", platformLabel: "Zotero 7–11", accent: "#c084fc", bg: "rgba(192,132,252,0.14)", border: "rgba(192,132,252,0.42)" };
      setCssVar(btn, "--aa-zcomp-c", spec.accent);
      setCssVar(btn, "--aa-zcomp-bg", spec.bg);
      setCssVar(btn, "--aa-zcomp-bd", spec.border);

      if (core && typeof core.renderComponentLevelIconSVG === "function") {
        const ico = h(doc, "span", "aa-zcomp-ico");
        appendSafeSvg(doc, ico, core.renderComponentLevelIconSVG(spec.id, { theme, size: 22 }));
        btn.appendChild(ico);
      }
      const mid = h(doc, "span", "aa-zcomp-trigger-mid");
      const pill = h(doc, "span", "aa-zcomp-pill", spec.pillLabel);
      setCssVar(pill, "--aa-zcomp-c", spec.accent);
      setCssVar(pill, "--aa-zcomp-bg", spec.bg);
      setCssVar(pill, "--aa-zcomp-bd", spec.border);
      mid.appendChild(pill);
      mid.appendChild(h(doc, "span", "aa-zcomp-name", spec.name));
      mid.appendChild(h(doc, "span", "aa-zcomp-plat", spec.platformLabel));
      btn.appendChild(mid);
      btn.appendChild(h(doc, "span", "aa-zcomp-chev", "Choose ▾"));
    };
    paint(currentId);

    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openZoteroComponentPickerDialog(doc, {
        selectedId: currentId,
        detectedId: o.detectedId || "",
        onSelect: (chosen) => {
          paint(chosen.id);
          if (typeof o.onSelect === "function") o.onSelect(chosen);
        },
      });
    });
    return btn;
  }

  function openSuiteDoctorDialog(doc, opts) {
    if (!doc) return null;
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const existing = doc.getElementById("aa-zdoc-backdrop");
    if (existing && existing.parentNode) {
      if (o.toggle) {
        if (typeof existing.__aaDoctorClose === "function") existing.__aaDoctorClose();
        else existing.parentNode.removeChild(existing);
        return null;
      }
      if ((o.fromBetaBadge || o.initialTab === "issue") && typeof existing.__aaDoctorSwitchToIssue === "function") {
        existing.style.zIndex = String(nextZoteroBackdropZIndex(doc));
        existing.__aaDoctorSwitchToIssue();
        return existing.__aaDoctorHandle || { close: existing.__aaDoctorClose || (() => {}) };
      }
      if (typeof existing.__aaDoctorClose === "function") existing.__aaDoctorClose();
      else existing.parentNode.removeChild(existing);
    }

    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc, o);

    const orgCore =
      (z && z.AtelierOrganon && (z.AtelierOrganon.oCore || z.AtelierOrganon.core)) ||
      (win && (win.OrganonCore || win.AtelierOrganonCore)) ||
      (typeof globalThis !== "undefined" && (globalThis.OrganonCore || globalThis.AtelierOrganonCore)) ||
      null;
    const repoCatalog =
      orgCore && Array.isArray(orgCore.SUITE_REPO_CATALOG) && orgCore.SUITE_REPO_CATALOG.length
        ? orgCore.SUITE_REPO_CATALOG
        : ZOTERO_FALLBACK_SUITE_REPOS;

    const initOpts = promoteZoteroSubModeOpts(doc, o);
    let snapshot = collectZoteroLiveSnapshot(win, initOpts);
    const zHolderRef = z || win || {};
    const savedDraft = (zHolderRef._aaDoctorDraftState && typeof zHolderRef._aaDoctorDraftState === "object")
      ? zHolderRef._aaDoctorDraftState
      : null;
    let activeTab = o.initialTab === "issue" ? "issue" : "doctor";
    let showDoctorHelp = false;
    let issueType = o.issueType === "feature" || o.issueType === "suggestion"
      ? o.issueType
      : (savedDraft && savedDraft.issueType) || "bug";
    const resolvedMeta = resolveZoteroDoctorPlugin(initOpts, repoCatalog);
    let issueRepoId = (initOpts.sourcePluginId || o.sourcePluginId) ? resolvedMeta.id : (savedDraft && savedDraft.issueRepoId) || resolvedMeta.id;
    let issueTitle = snapshot.activeIssue
      ? `[${resolvedMeta.name}] ${snapshot.activeIssue.slice(0, 72)}`
      : (savedDraft && savedDraft.issueTitle) || "";
    let issueSummary = snapshot.activeIssue || (savedDraft && savedDraft.issueSummary) || "";
    let issueSteps = (savedDraft && savedDraft.issueSteps) || "";
    let issueContextTags = (savedDraft && Array.isArray(savedDraft.issueContextTags)) ? savedDraft.issueContextTags.slice() : [];
    const persistZoteroDraft = () => {
      zHolderRef._aaDoctorDraftState = {
        issueRepoId,
        issueType,
        issueTitle,
        issueSummary,
        issueSteps,
        issueContextTags: issueContextTags.slice(),
      };
    };
    const clearZoteroDraft = () => {
      issueTitle = "";
      issueSummary = "";
      issueSteps = "";
      issueContextTags = [];
      zHolderRef._aaDoctorDraftState = null;
    };
    let statusMsg = "";
    let statusWarn = false;
    const cart = (z && Array.isArray(z._aaDoctorCaptureCart))
      ? z._aaDoctorCaptureCart
      : (z ? (z._aaDoctorCaptureCart = []) : []);
    let editingCartId = null;
    let copiedSingleImageId = null;

      const runDiag = (question, overrideOpts) => {
      const resolvedForDiag = resolveZoteroDoctorPlugin({ sourcePluginId: issueRepoId }, repoCatalog);
      snapshot = collectZoteroLiveSnapshot(
        win,
        Object.assign({}, initOpts, { sourcePluginId: issueRepoId, sourcePluginName: resolvedForDiag.name }, overrideOpts || {})
      );
      if (orgCore && typeof orgCore.runOfflineSuiteDoctor === "function") {
        return orgCore.runOfflineSuiteDoctor(snapshot, question || "");
      }
      const findings = [];
      const recs = [];
      const acts = [];
      if (snapshot.liveSync.localApiEnabled === false) {
        findings.push("Zotero Local HTTP API (`extensions.zotero.httpServer.localAPI.enabled`) is disabled.");
        recs.push("Enable Local API so Obsidian Zotero Desk & MCP can connect.");
        acts.push({ action: "enable-zotero-local-api", label: "Enable Zotero Local API" });
      }
      if (!snapshot.liveSync.writeBridgeOnline) {
        findings.push("Write Bridge (`/aporia-atelier/sync-write`) is not registered.");
        recs.push("Ensure Zotero Taxonomy Triage v1.32.0+ is installed and restart Zotero once.");
      }
      if (snapshot.studyChronicle && snapshot.studyChronicle.orangeCount > 0) {
        const sc = snapshot.studyChronicle;
        const lvStr = sc.staleLevels && sc.staleLevels.length ? ` (${sc.staleLevels.join(", ")})` : "";
        findings.push(`Study Chronicle "${sc.studyName || "Active Research Study"}" has ${sc.orangeCount} stale stage(s)${lvStr} requiring refresh.`);
        recs.push("Open Command Center → Study Chronicle to inspect stale upstream fingerprints or Library Sentinel cohort alerts.");
        acts.push({ action: "open-command-center", label: "Open Study Chronicle", tab: "chronicle" });
      }
      if (!findings.length) {
        findings.push(`No blocking Zotero faults detected (${snapshot.installedPlugins.length} suite plugin(s) active).`);
      }
      if (z && z.TaxonomyTriage) {
        acts.push({ action: "run-handyman-sweep", label: "Run Handyman Sweep" });
      }
      acts.push({ action: "prepare-github-issue", label: "Prepare GitHub Issue" });
      return { findings, recommendations: recs, suggestedActions: acts };
    };

    let lastDiag = runDiag(o.initialPrompt || snapshot.activeIssue || "");

    const backdrop = h(doc, "div", "aa-zdoc-backdrop");
    backdrop.setAttribute("id", "aa-zdoc-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    backdrop.setAttribute("data-aa-theme", detectTheme(doc));
    const modal = h(doc, "div", "aa-zdoc-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Organon Suite Doctor");
    backdrop.appendChild(modal);

    const onDoctorPaste = (ev) => {
      if (!ev || !ev.clipboardData || activeTab !== "issue" || showDoctorHelp) return;
      if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
      const types = Array.from(ev.clipboardData.types || []);
      const hasText = types.includes("text/plain") && Boolean(ev.clipboardData.getData && ev.clipboardData.getData("text/plain"));
      if (isEditableZoteroTarget(ev.target) && hasText) return;
      const dtItems = ev.clipboardData.items;
      let imgFile = null;
      if (dtItems && dtItems.length) {
        for (let i = 0; i < dtItems.length; i++) {
          const it = dtItems[i];
          if (it && it.type && ZOTERO_ALLOWED_RASTER_MIMES.has(it.type.toLowerCase())) {
            imgFile = typeof it.getAsFile === "function" ? it.getAsFile() : null;
            if (imgFile) break;
          }
        }
      }
      if (!imgFile && ev.clipboardData.files && ev.clipboardData.files.length) {
        for (const f of Array.from(ev.clipboardData.files)) {
          if (f && ZOTERO_ALLOWED_RASTER_MIMES.has(String(f.type || "").toLowerCase())) { imgFile = f; break; }
        }
      }
      if (!imgFile) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      if (cart.length >= 12) {
        statusWarn = true;
        statusMsg = "Workflow Capture Cart limit (12 items) reached.";
        render();
        return;
      }
      if (imgFile.size && imgFile.size > ZOTERO_MAX_CART_BYTES) {
        statusWarn = true;
        statusMsg = "Pasted image exceeds 12 MB limit.";
        render();
        return;
      }
      if (typeof FileReader === "function") {
        const reader = new FileReader();
        reader.onload = () => {
          const url = String(reader.result || "");
          if (!isValidZoteroRasterDataUrl(url) || cart.length >= 12) return;
          const fn = `${String(cart.length + 1).padStart(2, "0")}_zotero_pasted.png`;
          const entry = {
            id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
            filename: fn,
            sourcePluginName: snapshot.sourcePluginName,
            caption: "",
            isImage: true,
            redacted: false,
            rects: [],
            origDataUrl: url,
            redactedDataUrl: url,
          };
          cart.push(entry);
          editingCartId = entry.id;
          copiedSingleImageId = null;
          statusWarn = false;
          statusMsg = `📋 Pasted "${fn}" into Capture Cart — use ✨ Smart Black-out ($0 Local) or drag bars below.`;
          playZoteroShutterSound(win);
          notifyZoteroCaptureCartChanged(win);
          if (backdrop.isConnected) render();
        };
        reader.readAsDataURL(imgFile);
      }
    };

    let unwatchDocTheme = () => {};
    const close = () => {
      unwatchDocTheme();
      if (win) {
        win.removeEventListener("keydown", onKey, true);
        win.removeEventListener("paste", onDoctorPaste, true);
      }
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      void flushPersistZoteroAtelierCart(win);
    };
    backdrop.__aaClose = close;
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        if (showDoctorHelp) {
          showDoctorHelp = false;
          render();
          return;
        }
        close();
      }
    };
    if (win) {
      win.addEventListener("keydown", onKey, true);
      win.addEventListener("paste", onDoctorPaste, true);
    }
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) close();
    });

    const formatVisibleRepoLabel = (draft) => {
      const cleanRepo = String((draft && draft.repo) || (draft && draft.repoFull) || "").replace(/^Asstrole\//i, "");
      if (draft && draft.pluginName && cleanRepo) return `${draft.pluginName} (${cleanRepo})`;
      return cleanRepo || "GitHub issue tracker";
    };

    const buildDraft = (draftOpts) => {
      const dOpts = draftOpts && typeof draftOpts === "object" ? draftOpts : {};
      const clipboardImageReady = Boolean(dOpts.clipboardImageReady);
      const irbRes = loadZoteroIrbShieldSync(z);
      const scrubAllZotero = (val) => applyZoteroIrbScrub(scrubZoteroText(String(val == null ? "" : val)), irbRes);
      const doctorNotes = scrubAllZotero((lastDiag.findings || []).concat(lastDiag.recommendations || []).join("\n"));
      const neutralizeZoteroBreakouts = (input) =>
        String(input == null ? "" : input)
          .replace(/`{3,}/g, "` ` `")
          .replace(/~{3,}/g, "~ ~ ~")
          .replace(/<!--/g, "&lt;!--")
          .replace(/-->/g, "-- >")
          .replace(/\]\(\s*</g, "]&#40;&lt;")
          .replace(/\]\(\s*\/\//g, "]&#40;/&#47;")
          .replace(/\]\(\s*(&#[xX]?[0-9a-fA-F]+;|[a-zA-Z][a-zA-Z0-9+.\-\t\r\n ]*:)/gi, "]&#40;$1")
          .replace(/(^|[\r\n])([ \t]{0,3}\[[^\]]{1,120}\]:[ \t]*)(?=[^\r\n])/g, "$1\\$2")
          .replace(/<(\/?[a-zA-Z][a-zA-Z0-9:-]*)(?=[\s/>])/g, (full, tag) => {
            if (/^(?:REDACTED(?:_[A-Z0-9]+)*|LOCAL_PATH|LIB_ID)$/.test(tag)) return full;
            return "&lt;" + tag;
          })
          .replace(/(^|[\r\n]\s{0,3})(#{1,6})(?=\s)/g, "$1\\$2")
          .replace(/(\s)(#{2,6})(?=\s)/g, "$1\\$2");
      const cleanAttr = (val) => neutralizeZoteroBreakouts(scrubAllZotero(val)).replace(/[\r\n`]+/g, " ").trim();
      const attMeta = cart.map((c, idx) => ({
        index: idx + 1,
        filename: cleanAttr(c.filename || "attachment"),
        sourcePluginName: cleanAttr(c.sourcePluginName || snapshot.sourcePluginName),
        activeTab: cleanAttr(c.activeTab || ""),
        caption: cleanAttr(c.caption || ""),
        isImage: Boolean(c.isImage),
        redacted: Boolean(c.redacted || (c.rects && c.rects.length)),
      }));
      if (orgCore && typeof orgCore.buildRedactedGitHubIssueDraft === "function") {
        const res = orgCore.buildRedactedGitHubIssueDraft({
          issueType,
          sourcePluginId: issueRepoId,
          title: scrubAllZotero(issueTitle),
          summary: scrubAllZotero(issueSummary),
          steps: scrubAllZotero(issueSteps),
          contextTags: issueContextTags.map((tg) => scrubAllZotero(tg)),
          doctorNotes,
          attachments: attMeta,
          clipboardImageReady,
          snapshot,
        });
        if (res) {
          res.irbBlockedError = irbRes.error || "";
          if (irbRes.active && !irbRes.error) {
            if (typeof res.title === "string") res.title = applyZoteroIrbScrub(res.title, irbRes);
            if (typeof res.body === "string") res.body = applyZoteroIrbScrub(res.body, irbRes);
          }
        }
        if (res && !clipboardImageReady && typeof res.body === "string" && res.body.indexOf("Press Ctrl+V here to attach your redacted screenshot") !== -1) {
          const fixedBody = res.body.replace(
            /<!--\s*Press Ctrl\+V here to attach your redacted screenshot \(([^)]+)\)\s*-->/g,
            "<!-- Drag & drop your saved redacted screenshot ($1) here -->"
          );
          res.body = fixedBody;
          if (typeof orgCore.buildGitHubNewIssueUrl === "function") {
            const urlInfo = orgCore.buildGitHubNewIssueUrl(res.repo, res.title, fixedBody, res.labels);
            res.url = urlInfo.url;
            res.urlTruncated = urlInfo.truncated;
          }
        }
        return res;
      }
      const meta = resolveZoteroDoctorPlugin({ sourcePluginId: issueRepoId }, repoCatalog);
      const parentPluginId = meta.pluginId || meta.id;
      const instParent = Array.isArray(snapshot.installedPlugins)
        ? snapshot.installedPlugins.find((p) => p && String(p.id || "").toLowerCase() === String(parentPluginId).toLowerCase())
        : null;
      const parentVerStr = instParent && instParent.version ? ` v${instParent.version}` : "";
      const lbl = issueType === "feature" ? "enhancement,organon-doctor" : issueType === "suggestion" ? "suggestion,organon-doctor" : "bug,organon-doctor";
      const prefix = issueType === "feature" ? "[Feature] " : issueType === "suggestion" ? "[Suggestion] " : "";
      const t = neutralizeZoteroBreakouts(scrubAllZotero(issueTitle || `${prefix}[${meta.name}] Report`));
      const sumHead = issueType === "feature" ? "### Problem / Research Workflow Need" : issueType === "suggestion" ? "### Idea / UI or UX Refinement" : "### Summary";
      const attLines = [];
      if (attMeta.length) {
        attLines.push("", "### Visual Workflow & Attachments");
        for (const a of attMeta) {
          const flags = a.isImage ? (a.redacted ? " _(privacy-redacted screenshot)_" : " _(image)_") : " _(file)_";
          attLines.push(`${a.index}. \`${a.filename}\`${a.caption ? `: ${neutralizeZoteroBreakouts(scrubAllZotero(a.caption))}` : ""}${flags}`);
        }
        if (attMeta.length === 1 && attMeta[0].isImage) {
          attLines.push(
            "",
            clipboardImageReady
              ? `<!-- Press Ctrl+V here to attach your redacted screenshot (${attMeta[0].filename}) -->`
              : `<!-- Drag & drop your saved redacted screenshot (${attMeta[0].filename}) here -->`
          );
        } else {
          attLines.push("", "<!-- Drag & drop your saved attachment files here -->");
        }
      }
      const autoStepsFromCart =
        !String(issueSteps || "").trim() && issueType === "bug" && attMeta.some((a) => a.caption)
          ? attMeta
              .filter((a) => a.caption)
              .map((a, idx) => `${idx + 1}. ${neutralizeZoteroBreakouts(scrubAllZotero(a.caption))} _(\`${a.filename}\`)_`)
              .join("\n")
          : "";
      const ctxLine = issueContextTags.length ? [`- **Context Tags:** ${issueContextTags.map((tg) => neutralizeZoteroBreakouts(scrubAllZotero(tg))).join(" · ")}`] : [];
      const body = [
        sumHead,
        neutralizeZoteroBreakouts(scrubAllZotero(issueSummary || "(Describe what happened or what you'd like)")),
        "",
        "### Details / Steps",
        neutralizeZoteroBreakouts(scrubAllZotero(issueSteps || autoStepsFromCart || "1. Open " + meta.name)),
        ...attLines,
        "",
        "### Environment (Privacy-Scrubbed)",
        `- **Plugin:** ${meta.name} (\`${parentPluginId}\`${parentVerStr})`,
        `- **Host:** Zotero ${snapshot.hostVersion} · ${snapshot.osFamily}`,
        `- **Local API:** ${snapshot.liveSync.localApiEnabled ? "enabled" : "disabled"} · **Write Bridge:** ${snapshot.liveSync.writeBridgeOnline ? "active" : "inactive"}`,
        ...ctxLine,
        "",
        "_Generated via Organon Suite Doctor (Zotero) · Privacy Scrubbed._",
      ].join("\n");
      const base = `https://github.com/Asstrole/${meta.repo}/issues/new?title=${encodeURIComponent(t)}&labels=${encodeURIComponent(lbl)}`;
      const fullUrl = `${base}&body=${encodeURIComponent(body)}`;
      const urlTruncated = fullUrl.length > 6200;
      const url = urlTruncated
        ? `${base}&body=${encodeURIComponent("(Full privacy-scrubbed report copied to your clipboard — press Ctrl+V / Cmd+V here.)")}`
        : fullUrl;
      return {
        issueType,
        repo: meta.repo,
        repoFull: `Asstrole/${meta.repo}`,
        pluginId: meta.id,
        pluginName: meta.name,
        title: t,
        body,
        url,
        urlTruncated,
        scrubbedCount: 0,
        irbBlockedError: irbRes.error || "",
      };
    };

    const ZOTERO_ALLOWED_ACTIONS = [
      "run-handyman-sweep",
      "open-handyman",
      "open-sync-settings",
      "flush-zotero-queue",
      "open-plugin-settings",
      "open-command-center",
      "enable-zotero-local-api",
      "open-quick-guide",
      "prepare-github-issue",
      "copy-redacted-bug-report",
    ];

    const runAction = (act) => {
      if (!act || !act.action || !ZOTERO_ALLOWED_ACTIONS.includes(String(act.action))) return;
      statusWarn = false;
      if (act.action === "enable-zotero-local-api") {
        try {
          if (z && z.Prefs && typeof z.Prefs.set === "function") {
            z.Prefs.set("httpServer.localAPI.enabled", true);
            const portNum = Number(z.Prefs.get("httpServer.port")) || 23119;
            statusMsg = `Enabled Zotero Local HTTP API (localhost:${portNum}).`;
            lastDiag = runDiag("");
            render();
            return;
          }
        } catch (_) {}
      }
      if (act.action === "open-handyman" || act.action === "run-handyman-sweep" || act.action === "open-command-center" || act.action === "open-sync-settings") {
        const mainWin = resolveMainZoteroCompartment(win, z) || win;
        const isHandymanAct = act.action === "open-handyman" || act.action === "run-handyman-sweep";
        if (z && z.TaxonomyTriage && z.TaxonomyTriage.api && typeof z.TaxonomyTriage.api.openCommandCenterWindow === "function") {
          close();
          z.TaxonomyTriage.api.openCommandCenterWindow({
            parentWin: mainWin,
            tab: act.tab || "cockpit",
            openHandyman: isHandymanAct,
            autoSweep: true,
          });
          return;
        }
        const b = getZoteroStageBinding(z, "l2");
        if (b && b.open) {
          close();
          b.open(mainWin);
          return;
        }
        statusMsg = "Install or enable Taxonomy Triage (Zotero) to open Command Center & Handyman.";
        render();
        return;
      }
      if (act.action === "open-plugin-settings") {
        try {
          if (z && z.Utilities && z.Utilities.Internal && typeof z.Utilities.Internal.openPreferences === "function") {
            close();
            z.Utilities.Internal.openPreferences(act.pluginId || issueRepoId);
            return;
          }
        } catch (_) {}
        statusMsg = "Open Zotero → Edit / Tools → Settings to review companion preferences.";
        render();
        return;
      }
      if (act.action === "open-quick-guide") {
        if (core && typeof core.getStudioGuideSpec === "function") {
          openStudioGuideDialog(doc, "suite-doctor", {
            sourcePluginId: issueRepoId,
            sourcePluginName: snapshot.sourcePluginName,
          });
          return;
        }
        showDoctorHelp = true;
        render();
        return;
      }
      if (act.action === "flush-zotero-queue") {
        statusMsg = "Pending 2-way local queue flushes from Obsidian Zotero Desk once Local API (:23119) is online.";
        render();
        return;
      }
      if (act.action === "prepare-github-issue") {
        activeTab = "issue";
        render();
        return;
      }
      if (act.action === "copy-redacted-bug-report") {
        const d = buildDraft({ clipboardImageReady: false });
        if (d && d.irbBlockedError) {
          statusWarn = true;
          statusMsg = `⛔ Blocked by fail-closed IRB Shield: ${d.irbBlockedError}`;
          render();
          return;
        }
        statusMsg = copyZoteroClipboard(win, d.body) ? `Copied privacy-scrubbed report for ${formatVisibleRepoLabel(d)}.` : "Clipboard unavailable.";
        render();
      }
    };

    const ALLOWED_CART_EXT_RE = /\.(png|jpe?g|webp|gif|svg|pdf|md|txt|json|log|csv)$/i;
    const BLOCKED_IRB_FILE_RE = /(_IRB_Key_Local_Only|pseudonym[-_]?map|irb[-_]?key|pseudonyms\.json)/i;

    const render = () => {
      while (modal.firstChild) modal.removeChild(modal.firstChild);
      const theme = detectTheme(doc);
      backdrop.setAttribute("data-aa-theme", theme);
      const head = h(doc, "div", "aa-zdoc-head aa-uhead is-modal");
      head.setAttribute("data-aa-tone", "doctor");
      const hLeft = h(doc, "div", "aa-zdoc-head-left aa-uhead-left");
      const logoCol = h(doc, "div", "aa-logo-stage-col aa-uhead-logo-col");
      const bentoBox = h(doc, "div", "aa-zdoc-bento aa-uhead-bento");
      appendSafeSvg(
        doc,
        bentoBox,
        core && typeof core.renderStudioGuideBentoLogoSVG === "function"
          ? core.renderStudioGuideBentoLogoSVG("suite-doctor", theme)
          : renderSuiteDoctorBentoSvg(theme)
      );
      logoCol.appendChild(bentoBox);
      appendStagePill(doc, logoCol, "l5-doctor", { micro: true });
      hLeft.appendChild(logoCol);
      const tWrap = h(doc, "div", "aa-zdoc-title-wrap aa-uhead-stack");
      const tLine = h(doc, "div", "aa-zdoc-title-line aa-uhead-title-row");
      tLine.appendChild(h(doc, "span", "aa-zdoc-title aa-uhead-title", "Organon Suite Doctor"));
      tLine.appendChild(h(doc, "span", "aa-zdoc-kbd aa-uhead-kbd", "F4"));
      tWrap.appendChild(tLine);
      tWrap.appendChild(h(doc, "div", "aa-zdoc-sub aa-uhead-sub", `${snapshot.sourcePluginName} · Zotero ${snapshot.hostVersion || "7–11"}`));
      hLeft.appendChild(tWrap);
      head.appendChild(hLeft);

      const hRight = h(doc, "div", "aa-zdoc-head-right");
      const betaPill = createBetaBadge(doc, {
        stageId: o.stageId || "l5-ai",
        sourcePluginId: issueRepoId,
        sourcePluginName: snapshot.sourcePluginName,
        onClick: () => {
          showDoctorHelp = false;
          activeTab = "issue";
          render();
        },
      });
      const cartBtn = createCaptureCartButton(doc, {
        compact: true,
        stageId: o.stageId || "l5-ai",
        sourcePluginId: issueRepoId,
        sourcePluginName: snapshot.sourcePluginName,
      });
      const helpBtn = createGuideIconButton(doc, {
        compact: true,
        active: showDoctorHelp,
        title: "Open Organon Suite Doctor Multi-Tab Visual Guide",
        onClick: () => {
          if (core && typeof core.getStudioGuideSpec === "function") {
            openStudioGuideDialog(doc, "suite-doctor", {
              sourcePluginId: issueRepoId,
              sourcePluginName: snapshot.sourcePluginName,
            });
            return;
          }
          showDoctorHelp = !showDoctorHelp;
          render();
        },
      });

      const orbBtn = h(doc, "button", "aa-zdoc-orb-btn");
      orbBtn.setAttribute("type", "button");
      orbBtn.setAttribute("title", ZOTERO_UNIFIED_ORB_TIP);
      orbBtn.setAttribute("aria-label", ZOTERO_UNIFIED_ORB_TIP);
      appendSafeSvg(doc, orbBtn, renderAporiaEmblemSvg(theme, 24));
      orbBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        handleZoteroAporiaOrbActivation(win, doc, orbBtn, ev, { stageId: o.stageId || "l5-ai" });
      });

      const closeBtn = h(doc, "button", "aa-zdoc-tab", "✕");
      closeBtn.setAttribute("type", "button");
      closeBtn.setAttribute("aria-label", "Close Organon Suite Doctor");
      closeBtn.addEventListener("click", close);
      hRight.append(betaPill, cartBtn, helpBtn, orbBtn, closeBtn);
      head.appendChild(hRight);
      modal.appendChild(head);

      const navRow = h(doc, "div", "aa-zdoc-tab-strip");
      const leftTabs = h(doc, "div", "aa-zunderline-tabs");
      const tDoc = h(doc, "button", "aa-zunderline-tab" + (activeTab === "doctor" && !showDoctorHelp ? " is-active" : ""), "");
      tDoc.setAttribute("type", "button");
      const tDocIcon = h(doc, "span", "", "");
      tDocIcon.style.display = "inline-flex";
      tDocIcon.style.alignItems = "center";
      tDocIcon.style.marginRight = "5px";
      tDocIcon.style.color = "#10b981";
      tDocIcon.appendChild(createDoctorIconSvg(doc, 13));
      tDoc.appendChild(tDocIcon);
      tDoc.appendChild(doc.createTextNode("1 · Get Help"));
      tDoc.addEventListener("click", () => { showDoctorHelp = false; activeTab = "doctor"; render(); });
      leftTabs.appendChild(tDoc);

      for (const [mId, mLbl] of [["bug", "🐛 Report Bug"], ["feature", "✨ Feature Request"], ["suggestion", "💡 Suggestion"]]) {
        const mb = h(doc, "button", "aa-zunderline-tab" + (activeTab === "issue" && !showDoctorHelp && issueType === mId ? " is-active" : ""), mLbl);
        mb.setAttribute("type", "button");
        mb.addEventListener("click", () => {
          showDoctorHelp = false;
          activeTab = "issue";
          issueType = mId;
          persistZoteroDraft();
          render();
        });
        leftTabs.appendChild(mb);
      }

      const rightTools = h(doc, "div", "aa-zdoc-nav-tools");
      const recheckBtn = h(doc, "button", "aa-zdoc-cart-btn", "↻ Re-Check");
      recheckBtn.setAttribute("type", "button");
      recheckBtn.setAttribute("title", "Re-scan live Zotero Local API, Write Bridge, Study Chronicle, and active companion health");
      recheckBtn.addEventListener("click", () => {
        lastDiag = runDiag("");
        statusWarn = false;
        statusMsg = "↻ Refreshed live Zotero suite telemetry.";
        render();
      });
      const quickSnapBtn = h(doc, "button", "aa-zdoc-cart-btn", cart.length ? `📸 Snap (${cart.length})` : "📸 Snap");
      quickSnapBtn.setAttribute("type", "button");
      quickSnapBtn.setAttribute("title", "Capture a privacy-blurred PNG of the underlying Zotero window into the Capture Cart");
      quickSnapBtn.addEventListener("click", async () => {
        if (cart.length >= 12) {
          statusWarn = true;
          statusMsg = "Workflow Capture Cart limit (12 items) reached.";
          render();
          return;
        }
        backdrop.style.visibility = "hidden";
        let captured = null;
        try {
          captured = await captureZoteroBlurredWindowPng(doc, win, snapshot.sourcePluginName);
        } finally {
          backdrop.style.visibility = "";
        }
        if (captured) {
          cart.push(captured);
          editingCartId = captured.id;
          copiedSingleImageId = null;
          activeTab = "issue";
          statusWarn = false;
          statusMsg = `📸 Captured "${captured.filename}" into Capture Cart.`;
          playZoteroShutterSound(win);
          notifyZoteroCaptureCartChanged(win);
        } else {
          statusWarn = true;
          statusMsg = "Window canvas snapshot unavailable here — use 📋 Paste Image or 📎 Attach.";
        }
        render();
      });
      rightTools.append(recheckBtn, quickSnapBtn);
      navRow.append(leftTabs, rightTools);
      modal.appendChild(navRow);

      const strip = h(doc, "div", "aa-zdoc-telemetry");
      const stripCells = h(doc, "div", "aa-zdoc-tel-grid");
      const addZdocTelCell = (kicker, val, toneCls) => {
        const cell = h(doc, "div", "aa-zdoc-tel-cell " + (toneCls || "is-ok"));
        cell.appendChild(h(doc, "span", "aa-zdoc-tel-kicker", kicker));
        const vRow = h(doc, "div", "aa-zdoc-tel-val");
        vRow.appendChild(h(doc, "span", "aa-zdoc-tel-led " + (toneCls || "is-ok")));
        vRow.appendChild(h(doc, "span", "", val));
        stripCells.appendChild(cell);
      };
      addZdocTelCell("SUITE", `${snapshot.installedPlugins.length} ACTIVE`, "is-ok");
      addZdocTelCell(
        "LOCAL API",
        snapshot.liveSync.localApiEnabled === false ? "OFF" : "ON",
        snapshot.liveSync.localApiEnabled === false ? "is-warn" : "is-ok"
      );
      addZdocTelCell(
        "WRITE BRIDGE",
        snapshot.liveSync.writeBridgeOnline ? "READY" : "INACTIVE",
        snapshot.liveSync.writeBridgeOnline ? "is-ok" : "is-warn"
      );
      if (snapshot.studyChronicle && snapshot.studyChronicle.orangeCount > 0) {
        const sc = snapshot.studyChronicle;
        const lvTxt = sc.staleLevels && sc.staleLevels.length ? ` (${sc.staleLevels.join(", ")})` : "";
        addZdocTelCell("CHRONICLE", `${sc.orangeCount} STALE${lvTxt}`, "is-warn");
      }
      if (cart.length > 0) {
        addZdocTelCell("CART", `${cart.length} SNAP${cart.length === 1 ? "" : "S"}`, "is-ok");
      }
      addZdocTelCell("PRIVACY", "SCRUBBED ✓", "is-ok");
      strip.appendChild(stripCells);
      strip.appendChild(h(doc, "span", "aa-zdoc-track-kicker", "LIVE TELEMETRY"));
      modal.appendChild(strip);

      if (statusMsg) {
        modal.appendChild(h(doc, "div", "aa-zdoc-status" + (statusWarn ? " is-warn" : ""), statusMsg));
      }

      if (showDoctorHelp) {
        const gWrap = h(doc, "div", "aa-zdoc-guide-wrap");
        const gHead = h(doc, "div", "aa-zdoc-guide-hero");
        gHead.appendChild(h(doc, "div", "aa-zdoc-card-title", "Organon Suite Doctor — Quick Guide (Zotero 7–11)"));
        gHead.appendChild(h(doc, "div", "aa-zdoc-sub", "Instant $0.00 offline diagnostics, Study Chronicle staleness checks, 2-Compartment [🛒] Atelier Cart isolation, local blackout redaction, and privacy-scrubbed GitHub reporting across all 41 suite plugins & workspace modes."));
        gWrap.appendChild(gHead);
        const gGrid = h(doc, "div", "aa-zdoc-guide-grid");
        const guideCards = [
          ["1. Scoped $0.00 Help & Pre-Flight (1 · Get Help)", "Use SCOPE: to inspect any of the 41 suite plugins & workspace modes, check Zotero Local API (:23119), Write Bridge (/aporia-atelier/sync-write), Study Chronicle (🟠 stale stages), and active companions offline at $0.00."],
          ["2. 2-Compartment [🛒] Atelier Cart & Privacy Veil", "🎁 Colleague Share Kit saves local IRB-shielded .zip/.md bundles (👁️ Visual Peek, never sent to GitHub); 📸 Diagnostic Snaps captures 110+-selector blurred screenshots for Suite Doctor / GitHub."],
          ["3. Batch ✨ Smart Black-out & 👁️ 1:1 Lightbox", "Run 1-click batch ✨ Smart Black-out (N) ($0.00 local scan) across unredacted screenshots, refine bars on the 25%–500% zoom canvas with 👁 Peek, and inspect full-resolution pixels in 👁️ 1:1."],
          ["4. Zero-Login 3-Mode GitHub, Quick Tags & .md Save", "Scrubs 26 privacy vectors + breakouts, preserves drafts across Esc, auto-synthesizes repro steps from Cart captions, and supports 📋 #1..#N PNG quick-copy, 💾 Save PNG(s), and 💾 Save Report (.md)."],
        ];
        for (const [ct, cd] of guideCards) {
          const gc = h(doc, "div", "aa-zdoc-card");
          gc.appendChild(h(doc, "div", "aa-zdoc-card-title", ct));
          gc.appendChild(h(doc, "div", "aa-zdoc-sub", cd));
          gGrid.appendChild(gc);
        }
        gWrap.appendChild(gGrid);
        const gFoot = h(doc, "div", "aa-zdoc-actions");
        const backBtn = h(doc, "button", "aa-zdoc-send-btn", "Got it — Back to Doctor");
        backBtn.setAttribute("type", "button");
        backBtn.addEventListener("click", () => { showDoctorHelp = false; render(); });
        gFoot.appendChild(backBtn);
        gWrap.appendChild(gFoot);
        modal.appendChild(gWrap);
        return;
      }

      if (activeTab === "doctor") {
        const body = h(doc, "div", "aa-zdoc-body");
        const scopeBar = h(doc, "div", "aa-zdoc-scope-bar");
        const scopeLeft = h(doc, "div", "aa-zdoc-scope-left");
        scopeLeft.appendChild(h(doc, "span", "aa-zdoc-track-kicker", "SCOPE:"));
        scopeLeft.appendChild(
          createZoteroComponentTriggerButton(doc, {
            selectedId: issueRepoId,
            detectedId: resolvedMeta.id,
            onSelect: (chosen) => {
              issueRepoId = chosen.id;
              persistZoteroDraft();
              lastDiag = runDiag("", { sourcePluginId: chosen.id, sourcePluginName: chosen.name });
              statusWarn = false;
              statusMsg = `Scoped diagnostics to ${chosen.name}.`;
              render();
            },
          })
        );
        scopeBar.appendChild(scopeLeft);
        const engReadout = h(doc, "div", "aa-zdoc-engine-readout is-ok");
        engReadout.appendChild(h(doc, "span", "aa-zdoc-tel-kicker", "DIAGNOSTIC ENGINE"));
        const engVal = h(doc, "div", "aa-zdoc-tel-val");
        engVal.appendChild(h(doc, "span", "aa-zdoc-tel-led is-ok"));
        engVal.appendChild(h(doc, "span", "", "$0.00 OFFLINE · 0 NETWORK CALLS"));
        engReadout.appendChild(engVal);
        scopeBar.appendChild(engReadout);
        body.appendChild(scopeBar);

        const fBox = h(doc, "div", "aa-zdoc-card");
        const findingsArr = Array.isArray(lastDiag.findings) ? lastDiag.findings : [];
        const recsArr = Array.isArray(lastDiag.recommendations) ? lastDiag.recommendations : [];
        const classifyZdocLine = (txt) => {
          const t = String(txt || "");
          if (/\b(error|fail|failed|404|500|unmatched|bug|unreachable|offline|disabled|not active)\b/i.test(t)) return "is-li-error";
          if (/\b(stale|pending|queued|drift|handyman|inactive)\b/i.test(t)) return "is-li-warn";
          if (/\b(healthy|online|ready|no live blocking)\b/i.test(t)) return "is-li-ok";
          return "";
        };

        if (findingsArr.length > 0) {
          fBox.appendChild(h(doc, "div", "aa-zdoc-sec-head is-findings", "LIVE FINDINGS"));
          const fUl = h(doc, "ul", "aa-zdoc-sec-list is-findings");
          for (const f of findingsArr) {
            const li = h(doc, "li", classifyZdocLine(f));
            appendFormattedInlineCode(doc, li, f);
            fUl.appendChild(li);
          }
          fBox.appendChild(fUl);
        }

        if (recsArr.length > 0) {
          fBox.appendChild(h(doc, "div", "aa-zdoc-sec-head is-steps", "RECOMMENDED NEXT STEPS"));
          const rUl = h(doc, "ul", "aa-zdoc-sec-list is-steps");
          for (const r of recsArr) {
            const li = h(doc, "li", "");
            appendFormattedInlineCode(doc, li, r);
            rUl.appendChild(li);
          }
          fBox.appendChild(rUl);
        }

        const aRow = h(doc, "div", "aa-zdoc-actions");
        for (const act of (lastDiag.suggestedActions || [])) {
          const isHandymanAct = act.action === "run-handyman-sweep" || act.action === "open-handyman";
          const rawLbl = String(act.label || "");
          const btnLbl = isHandymanAct && !/🔧/.test(rawLbl) ? `🔧 ${rawLbl}` : rawLbl;
          const ab = h(
            doc,
            "button",
            "aa-zdoc-act-btn" +
              (act.action === "prepare-github-issue" ? " is-issue" : "") +
              (isHandymanAct ? " is-handyman" : ""),
            btnLbl
          );
          ab.setAttribute("type", "button");
          if (act.reason) ab.setAttribute("title", String(act.reason));
          ab.addEventListener("click", () => runAction(act));
          aRow.appendChild(ab);
        }
        fBox.appendChild(aRow);
        body.appendChild(fBox);

        const promptRow = h(doc, "div", "aa-zdoc-prompt-row");
        promptRow.appendChild(h(doc, "span", "aa-zdoc-prompt-kicker", "ASK:"));
        for (const [pLbl, pQuery] of [
          ["▸ Diagnose Local API & Bridge", "Diagnose my Zotero Local API (:23119) and Write Bridge status."],
          ["▸ Check Study Chronicle", "Explain Study Chronicle staleness and upstream pipeline handoffs."],
          ["▸ Troubleshoot Active Studio", `Troubleshoot common setup or workflow issues in ${snapshot.sourcePluginName}.`],
        ]) {
          const pb = h(doc, "button", "aa-zdoc-prompt-chip", pLbl);
          pb.setAttribute("type", "button");
          pb.addEventListener("click", () => {
            lastDiag = runDiag(pQuery);
            statusWarn = false;
            statusMsg = `Ran offline diagnosis: ${pLbl.replace(/^▸\s*/, "")}.`;
            render();
          });
          promptRow.appendChild(pb);
        }
        body.appendChild(promptRow);

        const comp = h(doc, "div", "aa-zdoc-composer");
        const inp = h(doc, "input", "aa-zdoc-input");
        inp.setAttribute("type", "text");
        inp.setAttribute("placeholder", `Describe a ${snapshot.sourcePluginName} or Zotero sync issue… (Enter to diagnose)`);
        const runQ = () => {
          const v = inp.value.trim();
          if (!v) return;
          issueSummary = issueSummary || v;
          lastDiag = runDiag(v);
          statusWarn = false;
          statusMsg = "Updated offline diagnosis for your query.";
          render();
        };
        inp.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); runQ(); }
        });
        const askBtn = h(doc, "button", "aa-zdoc-send-btn", "Diagnose");
        askBtn.setAttribute("type", "button");
        askBtn.addEventListener("click", runQ);
        comp.append(inp, askBtn);
        body.appendChild(comp);
        modal.appendChild(body);
      } else {
        const form = h(doc, "div", "aa-zdoc-form");
        const compTrigger = createZoteroComponentTriggerButton(doc, {
          selectedId: issueRepoId,
          detectedId: resolvedMeta.id,
          onSelect: (chosen) => {
            issueRepoId = chosen.id;
            refreshPrev();
          },
        });

        const compRow = h(doc, "div", "aa-zdoc-scope-bar");
        compRow.appendChild(compTrigger);
        if (issueTitle || issueSummary || issueSteps || issueContextTags.length) {
          const rstBtn = h(doc, "button", "aa-zdoc-cart-btn", "Reset Draft");
          rstBtn.setAttribute("type", "button");
          rstBtn.setAttribute("title", "Clear saved draft fields & context tags");
          rstBtn.addEventListener("click", () => {
            clearZoteroDraft();
            render();
          });
          compRow.appendChild(rstBtn);
        }

        const chipBar = h(doc, "div", "aa-zdoc-chip-bar");
        chipBar.appendChild(h(doc, "span", "aa-zdoc-track-kicker", "QUICK TAGS:"));
        const chipChoices = issueType === "bug"
          ? ["Always Reproducible", "Intermittent", "After Update / Reload", "Dark Mode", "Light Mode", "Reader / Item Pane"]
          : ["UI / Ergonomics", "Zotero ↔ Obsidian Parity", "Export / Citations", "Keyboard / Accessibility", "Performance"];
        for (const cTag of chipChoices) {
          const isOn = issueContextTags.includes(cTag);
          const cb = h(doc, "button", "aa-zdoc-ctx-chip" + (isOn ? " is-active" : ""), (isOn ? "✓ " : "+ ") + cTag);
          cb.setAttribute("type", "button");
          cb.addEventListener("click", () => {
            const idx = issueContextTags.indexOf(cTag);
            if (idx >= 0) issueContextTags.splice(idx, 1);
            else issueContextTags.push(cTag);
            persistZoteroDraft();
            const nowOn = idx < 0;
            cb.className = "aa-zdoc-ctx-chip" + (nowOn ? " is-active" : "");
            cb.textContent = (nowOn ? "✓ " : "+ ") + cTag;
            refreshPrev();
          });
          chipBar.appendChild(cb);
        }

        const tIn = h(doc, "input", "aa-zdoc-input");
        tIn.setAttribute("type", "text");
        tIn.setAttribute("placeholder", issueType === "feature" ? "Feature title…" : issueType === "suggestion" ? "Suggestion title…" : "Issue title…");
        tIn.value = issueTitle;
        const sTa = h(doc, "textarea", "aa-zdoc-textarea aa-zdoc-textarea-comfort");
        sTa.setAttribute("rows", "4");
        sTa.setAttribute("placeholder", issueType === "feature" ? "What workflow problem does this solve?" : issueType === "suggestion" ? "Share your UI/UX suggestion…" : "What happened and what you expected…");
        sTa.value = issueSummary;
        const stepsTa = h(doc, "textarea", "aa-zdoc-textarea aa-zdoc-textarea-comfort");
        stepsTa.setAttribute("rows", "3");
        stepsTa.setAttribute("placeholder", issueType === "feature" ? "Proposed workflow or mockup notes (optional)…" : issueType === "suggestion" ? "Affected window, tab, or dialog…" : "Steps to reproduce (1. Open… 2. Click… 3. Observe…)");
        stepsTa.value = issueSteps;

        // Attachment & Redaction Cart row
        const cartBar = h(doc, "div", "aa-zdoc-actions");
        const fIn = h(doc, "input", "");
        fIn.setAttribute("type", "file");
        fIn.setAttribute("multiple", "true");
        fIn.setAttribute("accept", ".png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.md,.txt,.json,.log,.csv");
        fIn.style.display = "none";
        let docReservedSlots = 0;
        const DOC_IRB_SCHEMA_RE = UNIFIED_ZOTERO_IRB_SCHEMA_RE;
        fIn.addEventListener("change", () => {
          const fl = Array.from(fIn.files || []);
          let needRender = false;
          for (const f of fl) {
            const rawName = String((f && f.name) || "attachment");
            if (isBlockedZoteroIrbFile(f) || BLOCKED_IRB_FILE_RE.test(rawName)) {
              statusWarn = true;
              statusMsg = `Blocked "${rawName}" — local IRB pseudonym/key files must never be attached to GitHub issues.`;
              needRender = true;
              continue;
            }
            if (!ALLOWED_CART_EXT_RE.test(rawName)) {
              statusWarn = true;
              statusMsg = `Skipped "${rawName}" — unsupported file type. Allowed: png, jpg, webp, gif, svg, pdf, md, txt, json, log, csv.`;
              needRender = true;
              continue;
            }
            if (cart.length + docReservedSlots >= 12) {
              statusWarn = true;
              statusMsg = "Workflow Capture Cart limit (12 items) reached.";
              needRender = true;
              break;
            }
            if (f.size && f.size > ZOTERO_MAX_CART_BYTES) {
              statusWarn = true;
              statusMsg = `Skipped ${rawName} (> 12 MB limit).`;
              needRender = true;
              continue;
            }
            const mime = String((f && f.type) || "").toLowerCase();
            const isSvg = /\.svg$/i.test(rawName) || mime.includes("svg");
            const isRasterImg = !isSvg && (ZOTERO_ALLOWED_RASTER_MIMES.has(mime) || /\.(png|jpe?g|webp|gif)$/i.test(rawName));
            const fn = `${String(cart.length + docReservedSlots + 1).padStart(2, "0")}_${rawName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 48)}`;
            if (isRasterImg && typeof FileReader === "function") {
              docReservedSlots += 1;
              const reader = new FileReader();
              reader.onerror = () => {
                docReservedSlots = Math.max(0, docReservedSlots - 1);
                statusWarn = true;
                statusMsg = `Could not read "${rawName}".`;
                if (backdrop.isConnected) render();
              };
              reader.onload = () => {
                docReservedSlots = Math.max(0, docReservedSlots - 1);
                const url = String(reader.result || "");
                if (!isValidZoteroRasterDataUrl(url)) {
                  statusWarn = true;
                  statusMsg = `Skipped "${rawName}" — invalid raster image signature.`;
                  if (backdrop.isConnected) render();
                  return;
                }
                if (cart.length >= 12) {
                  statusWarn = true;
                  statusMsg = "Workflow Capture Cart limit (12 items) reached.";
                  if (backdrop.isConnected) render();
                  return;
                }
                const entry = {
                  id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
                  filename: fn,
                  sourcePluginName: snapshot.sourcePluginName,
                  caption: "",
                  isImage: true,
                  redacted: false,
                  rects: [],
                  origDataUrl: url,
                  redactedDataUrl: url,
                };
                cart.push(entry);
                editingCartId = entry.id;
                copiedSingleImageId = null;
                statusWarn = false;
                playZoteroShutterSound(win);
                notifyZoteroCaptureCartChanged(win);
                if (backdrop.isConnected) render();
              };
              reader.readAsDataURL(f);
            } else if (/\.(json|md|txt|csv|log|svg)$/i.test(rawName) && typeof FileReader === "function") {
              docReservedSlots += 1;
              const tr = new FileReader();
              tr.onerror = () => {
                docReservedSlots = Math.max(0, docReservedSlots - 1);
              };
              tr.onload = () => {
                docReservedSlots = Math.max(0, docReservedSlots - 1);
                if (DOC_IRB_SCHEMA_RE.test(String(tr.result || "").slice(0, 65536))) {
                  statusWarn = true;
                  statusMsg = `Blocked "${rawName}" — detected IRB pseudonym key schema inside file.`;
                  if (backdrop.isConnected) render();
                  return;
                }
                if (cart.length >= 12) return;
                cart.push({
                  id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
                  filename: fn,
                  sourcePluginName: snapshot.sourcePluginName,
                  caption: "",
                  isImage: false,
                  redacted: false,
                });
                copiedSingleImageId = null;
                notifyZoteroCaptureCartChanged(win);
                if (backdrop.isConnected) render();
              };
              try {
                tr.readAsText(typeof f.slice === "function" ? f.slice(0, 65536) : f);
              } catch (_) {
                docReservedSlots = Math.max(0, docReservedSlots - 1);
              }
            } else {
              cart.push({
                id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
                filename: fn,
                sourcePluginName: snapshot.sourcePluginName,
                caption: "",
                isImage: false,
                redacted: false,
              });
              copiedSingleImageId = null;
              notifyZoteroCaptureCartChanged(win);
              needRender = true;
            }
          }
          fIn.value = "";
          if (needRender) render();
        });
        const snapWinBtn = h(doc, "button", "aa-zdoc-act-btn", "📸 Snap Blurred Window");
        snapWinBtn.setAttribute("type", "button");
        snapWinBtn.setAttribute("title", "Capture a privacy-blurred PNG of the underlying Zotero window into the Capture Cart");
        snapWinBtn.addEventListener("click", async () => {
          if (cart.length >= 12) {
            statusWarn = true;
            statusMsg = "Workflow Capture Cart limit (12 items) reached.";
            render();
            return;
          }
          backdrop.style.visibility = "hidden";
          let captured = null;
          try {
            captured = await captureZoteroBlurredWindowPng(doc, win, snapshot.sourcePluginName);
          } finally {
            backdrop.style.visibility = "";
          }
          if (captured) {
            cart.push(captured);
            editingCartId = captured.id;
            copiedSingleImageId = null;
            statusWarn = false;
            statusMsg = `Captured "${captured.filename}" into Capture Cart — drag black redaction bars below if needed.`;
            playZoteroShutterSound(win);
            notifyZoteroCaptureCartChanged(win);
          } else {
            statusWarn = true;
            statusMsg = "Window canvas snapshot unavailable here — click 📎 Attach Image / Mockup to add a screenshot.";
          }
          render();
        });
        const pasteImgBtn = h(doc, "button", "aa-zdoc-act-btn", "📋 Paste Image");
        pasteImgBtn.setAttribute("type", "button");
        pasteImgBtn.setAttribute("title", "Paste screenshot directly from your system clipboard (or press Ctrl+V / Cmd+V)");
        pasteImgBtn.addEventListener("click", async () => {
          if (cart.length >= 12) {
            statusWarn = true;
            statusMsg = "Workflow Capture Cart limit (12 items) reached.";
            render();
            return;
          }
          const url = await readZoteroPngFromClipboard(win);
          if (!url || !isValidZoteroRasterDataUrl(url)) {
            statusWarn = true;
            statusMsg = "No image detected on system clipboard — copy a screenshot first or press Ctrl+V / Cmd+V.";
            render();
            return;
          }
          const fn = `${String(cart.length + 1).padStart(2, "0")}_zotero_pasted.png`;
          const entry = {
            id: "zatt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
            filename: fn,
            sourcePluginName: snapshot.sourcePluginName,
            caption: "",
            isImage: true,
            redacted: false,
            rects: [],
            origDataUrl: url,
            redactedDataUrl: url,
          };
          cart.push(entry);
          editingCartId = entry.id;
          copiedSingleImageId = null;
          statusWarn = false;
          statusMsg = `📋 Pasted "${fn}" into Capture Cart — use ✨ Smart Black-out ($0 Local) or drag bars below.`;
          playZoteroShutterSound(win);
          notifyZoteroCaptureCartChanged(win);
          render();
        });
        const attBtn = h(doc, "button", "aa-zdoc-act-btn", `📎 Attach Image / Mockup (${cart.length})`);
        attBtn.setAttribute("type", "button");
        attBtn.addEventListener("click", () => fIn.click());
        const openDrawerBtn = h(doc, "button", "aa-zdoc-act-btn", `🛒 Open Capture Cart (${cart.length})`);
        openDrawerBtn.setAttribute("type", "button");
        openDrawerBtn.setAttribute("title", "Open the slide-out Capture Cart Drawer to inspect, caption, download, or copy captured screenshots");
        openDrawerBtn.addEventListener("click", () => {
          openZoteroCaptureCartDrawer(doc, {
            stageId: snapshot.stageId,
            sourcePluginId: issueRepoId,
            sourcePluginName: snapshot.sourcePluginName,
          });
        });
        cartBar.append(fIn, snapWinBtn, pasteImgBtn, attBtn, openDrawerBtn);
        const unredactedDocImgs = cart.filter(
          (ci) => ci && ci.isImage && ci.origDataUrl && !ci.blurVeilApplied && (!Array.isArray(ci.rects) || ci.rects.length === 0) && !/\.svg$/i.test(String(ci.filename || ""))
        );
        if (unredactedDocImgs.length > 0) {
          const smartDocBtn = h(doc, "button", "aa-zdoc-act-btn is-issue", `✨ Smart Black-out Unredacted (${unredactedDocImgs.length})`);
          smartDocBtn.setAttribute("type", "button");
          smartDocBtn.setAttribute("title", "Scan all unredacted pasted/attached images locally ($0.00, 0 pixels sent off-device) and place starting blackout bars");
          smartDocBtn.addEventListener("click", async () => {
            const count = await autoSmartBlackoutZoteroCartItems(unredactedDocImgs, doc, win);
            copiedSingleImageId = null;
            notifyZoteroCaptureCartChanged(win);
            statusWarn = count === 0;
            statusMsg = count > 0
              ? `✨ Smart Black-out ($0 Local) redacted ${count} pasted image(s) — verify with 👁️ 1:1 before submitting.`
              : "No dense text regions detected — click any item below to drag manual blackout bars.";
            render();
          });
          cartBar.appendChild(smartDocBtn);
        }
        const imgItems = cart.filter((ci) => ci && ci.isImage && (ci.redactedDataUrl || ci.origDataUrl));
        if (imgItems.length > 0) {
          const dlAllBtn = h(doc, "button", "aa-zdoc-act-btn", `💾 Save PNG(s) (${imgItems.length})`);
          dlAllBtn.setAttribute("type", "button");
          dlAllBtn.setAttribute("title", "Save captured/redacted PNG(s) locally for GitHub drag-and-drop");
          dlAllBtn.addEventListener("click", async () => {
            let savedCount = 0;
            for (const entry of imgItems) {
              const res = await saveZoteroImageEntry(doc, win, entry);
              if (res && res.saved) savedCount += 1;
              else if (res && res.cancelled) break;
            }
            if (savedCount > 0) {
              statusWarn = false;
              statusMsg = `Saved ${savedCount} redacted PNG(s) — drag & drop onto GitHub.`;
              render();
            }
          });
          cartBar.appendChild(dlAllBtn);
        }
        if (cart.length > 0) {
          const clrBtn = h(doc, "button", "aa-zdoc-tab", "Clear Cart");
          clrBtn.setAttribute("type", "button");
          clrBtn.addEventListener("click", () => { cart.length = 0; editingCartId = null; copiedSingleImageId = null; statusMsg = ""; statusWarn = false; notifyZoteroCaptureCartChanged(win); render(); });
          cartBar.appendChild(clrBtn);
        }

        const prevHead = h(doc, "div", "aa-zdoc-preview-head", "");
        const pre = h(doc, "pre", "aa-zdoc-pre");
        const isSingleImageCopied = () =>
          Boolean(copiedSingleImageId && cart.length === 1 && cart[0].isImage && cart[0].id === copiedSingleImageId);
        const refreshPrev = (draftOpts) => {
          const effectiveOpts = Object.assign({ clipboardImageReady: isSingleImageCopied() }, draftOpts || {});
          const d = buildDraft(effectiveOpts);
          prevHead.textContent = `Privacy-Scrubbed Preview (${issueType}) → ${formatVisibleRepoLabel(d)}`;
          pre.textContent = d.body;
          return d;
        };
        tIn.addEventListener("input", () => { issueTitle = tIn.value; persistZoteroDraft(); refreshPrev(); });
        sTa.addEventListener("input", () => { issueSummary = sTa.value; persistZoteroDraft(); refreshPrev(); });
        stepsTa.addEventListener("input", () => { issueSteps = stepsTa.value; persistZoteroDraft(); refreshPrev(); });
        refreshPrev();

        const foot = h(doc, "div", "aa-zdoc-actions");
        const ghBtn = h(doc, "button", "aa-zdoc-send-btn", "↗ Open Pre-Filled on GitHub");
        ghBtn.setAttribute("type", "button");
        ghBtn.addEventListener("click", async () => {
          const probe = buildDraft({ clipboardImageReady: false });
          if (probe && probe.irbBlockedError) {
            statusWarn = true;
            statusMsg = `⛔ Blocked by fail-closed IRB Shield: ${probe.irbBlockedError}`;
            render();
            return;
          }
          let imgCopied = false;
          if (!probe.urlTruncated && cart.length === 1 && cart[0].isImage && (cart[0].redactedDataUrl || cart[0].origDataUrl)) {
            imgCopied = await copyZoteroPngToClipboard(win, cart[0].redactedDataUrl || cart[0].origDataUrl);
            copiedSingleImageId = imgCopied ? cart[0].id : null;
          } else {
            copiedSingleImageId = null;
          }
          const d = refreshPrev({ clipboardImageReady: imgCopied });
          if (d.urlTruncated) {
            copiedSingleImageId = null;
            copyZoteroClipboard(win, d.body);
          }
          openExternalUrl(win, d.url);
          const visTarget = formatVisibleRepoLabel(d);
          if (d.urlTruncated && cart.length > 0) {
            statusWarn = true;
            statusMsg = `Opened ${visTarget} — full report copied to clipboard (Ctrl+V). Click 💾 Save PNG below and drag & drop your redacted image(s) onto GitHub.`;
          } else if (d.urlTruncated) {
            statusWarn = false;
            statusMsg = `Opened ${visTarget} (full report copied to clipboard — press Ctrl+V).`;
          } else if (imgCopied) {
            statusWarn = false;
            statusMsg = `Opened ${visTarget} — redacted PNG copied to clipboard (press Ctrl+V on GitHub, or click 💾 Save PNG below).`;
          } else if (cart.length > 0) {
            statusWarn = true;
            statusMsg = `Opened ${visTarget} — click 💾 Save PNG on your redacted image(s) below and drag & drop them onto GitHub.`;
          } else {
            statusWarn = false;
            statusMsg = `Opened pre-filled GitHub form for ${visTarget}.`;
          }
          render();
        });
        const cpBtn = h(doc, "button", "aa-zdoc-act-btn", "📋 Copy Markdown Report");
        cpBtn.setAttribute("type", "button");
        cpBtn.addEventListener("click", () => {
          copiedSingleImageId = null;
          const d = refreshPrev({ clipboardImageReady: false });
          if (d && d.irbBlockedError) {
            statusWarn = true;
            statusMsg = `⛔ Blocked by fail-closed IRB Shield: ${d.irbBlockedError}`;
            render();
            return;
          }
          statusWarn = false;
          statusMsg = copyZoteroClipboard(win, d.body)
            ? `Copied scrubbed report for ${formatVisibleRepoLabel(d)}.`
            : "Clipboard unavailable.";
          render();
        });
        const saveMdBtn = h(doc, "button", "aa-zdoc-act-btn", "💾 Save Report (.md)");
        saveMdBtn.setAttribute("type", "button");
        saveMdBtn.setAttribute("title", "Download this privacy-scrubbed diagnostic Markdown report as a local .md file");
        saveMdBtn.addEventListener("click", () => {
          const d = refreshPrev({ clipboardImageReady: false });
          if (d && d.irbBlockedError) {
            statusWarn = true;
            statusMsg = `⛔ Blocked by fail-closed IRB Shield: ${d.irbBlockedError}`;
            render();
            return;
          }
          const cleanRepo = String(d.repo || "aporia-atelier").replace(/^Asstrole\//i, "");
          const fn = `${cleanRepo}_${issueType}_report.md`;
          try {
            const blob = new Blob([d.body], { type: "text/markdown;charset=utf-8" });
            const urlApi = (win && win.URL) || (typeof URL !== "undefined" ? URL : null);
            if (urlApi && typeof urlApi.createObjectURL === "function") {
              const href = urlApi.createObjectURL(blob);
              const a = h(doc, "a", "");
              a.setAttribute("href", href);
              a.setAttribute("download", fn);
              a.style.display = "none";
              (doc.body || doc.documentElement).appendChild(a);
              a.click();
              if (a.parentNode) a.parentNode.removeChild(a);
              const timer = (win && win.setTimeout) || setTimeout;
              timer(() => { try { urlApi.revokeObjectURL(href); } catch (_) {} }, 1500);
              statusWarn = false;
              statusMsg = `💾 Saved "${fn}".`;
              render();
              return;
            }
          } catch (_) {}
          copyZoteroClipboard(win, d.body);
          statusWarn = false;
          statusMsg = "Copied Markdown report to clipboard.";
          render();
        });
        foot.append(ghBtn, cpBtn, saveMdBtn);
        form.append(compRow, chipBar, tIn, sTa, stepsTa, cartBar);

        if (cart.length > 0) {
          const hintTxt =
            cart.length === 1 && cart[0].isImage
              ? "Next step: Click 💾 Save PNG (or 📋 Copy PNG) to attach your locally redacted screenshot on GitHub — images are never uploaded to any server."
              : "Next step: Click 💾 Save PNG on redacted images below, then drag & drop your attachments onto the GitHub issue form.";
          form.appendChild(h(doc, "div", "aa-zdoc-cart-hint", hintTxt));

          const cList = h(doc, "div", "aa-zdoc-cart-list");
          cart.forEach((ci, idx) => {
            const isProt = Boolean(ci.blurVeilApplied || ci.redacted || (Array.isArray(ci.rects) && ci.rects.length > 0));
            const chipWrap = h(doc, "div", "aa-zdoc-cart-item" + (editingCartId === ci.id ? " is-active" : ""));
            const chip = h(doc, "button", "aa-zdoc-tab" + (editingCartId === ci.id ? " is-active" : ""), `#${idx + 1} ${ci.filename}${isProt ? " ⬛" : ""}`);
            chip.setAttribute("type", "button");
            chip.addEventListener("click", () => {
              editingCartId = editingCartId === ci.id ? null : ci.id;
              render();
            });
            chipWrap.appendChild(chip);
            if (ci.isImage && !isProt) {
              const warnB = h(doc, "span", "aa-zdoc-pill is-warn is-unredacted", "⚠️ Unredacted");
              warnB.setAttribute("title", "External pasted/attached image has no auto-blur or blackout bars yet — click to redact or use ✨ Smart Black-out");
              chipWrap.appendChild(warnB);
            }
            if (cart.length > 1) {
              const mv = (delta) => {
                const targetIdx = idx + delta;
                if (targetIdx < 0 || targetIdx >= cart.length) return;
                const tmp = cart[idx];
                cart[idx] = cart[targetIdx];
                cart[targetIdx] = tmp;
                renumberZoteroCartItems(cart);
                notifyZoteroCaptureCartChanged(win);
                render();
              };
              if (idx > 0) {
                const upB = h(doc, "button", "aa-zdoc-cart-mv", "▲");
                upB.setAttribute("type", "button");
                upB.setAttribute("title", "Move step earlier");
                upB.addEventListener("click", () => mv(-1));
                chipWrap.appendChild(upB);
              }
              if (idx < cart.length - 1) {
                const dnB = h(doc, "button", "aa-zdoc-cart-mv", "▼");
                dnB.setAttribute("type", "button");
                dnB.setAttribute("title", "Move step later");
                dnB.addEventListener("click", () => mv(1));
                chipWrap.appendChild(dnB);
              }
            }

            if (ci.isImage && (ci.redactedDataUrl || ci.origDataUrl)) {
              const saveBtn = h(doc, "button", "aa-zdoc-cart-btn", "💾 Save PNG");
              saveBtn.setAttribute("type", "button");
              saveBtn.setAttribute("title", `Save redacted PNG "${ci.filename}" to disk for GitHub drag-and-drop`);
              saveBtn.addEventListener("click", async () => {
                const res = await saveZoteroImageEntry(doc, win, ci);
                if (res && res.saved) {
                  statusWarn = false;
                  statusMsg = `Saved redacted PNG "${res.filename}" — drag & drop it onto GitHub.`;
                  render();
                } else if (!res || !res.cancelled) {
                  statusWarn = true;
                  statusMsg = `Could not save "${ci.filename}" automatically.`;
                  render();
                }
              });
              const copyImgBtn = h(doc, "button", "aa-zdoc-cart-btn", "📋 Copy PNG");
              copyImgBtn.setAttribute("type", "button");
              copyImgBtn.setAttribute("title", `Copy redacted PNG "${ci.filename}" to clipboard`);
              copyImgBtn.addEventListener("click", async () => {
                const ok = await copyZoteroPngToClipboard(win, ci.redactedDataUrl || ci.origDataUrl);
                copiedSingleImageId = ok && cart.length === 1 && cart[0].id === ci.id ? ci.id : null;
                statusWarn = !ok;
                statusMsg = ok
                  ? `Copied redacted PNG "${ci.filename}" to clipboard — press Ctrl+V on GitHub.`
                  : `Image clipboard unavailable here — click 💾 Save PNG and drag "${ci.filename}" onto GitHub.`;
                render();
              });
              const viewBtn = h(doc, "button", "aa-zdoc-cart-btn", "👁️ 1:1");
              viewBtn.setAttribute("type", "button");
              viewBtn.setAttribute("title", `Inspect full-resolution 1:1 redacted PNG "${ci.filename}"`);
              viewBtn.addEventListener("click", () => {
                openZoteroImageLightbox(doc, win, ci, (msg, isW) => {
                  statusMsg = msg;
                  statusWarn = Boolean(isW);
                  render();
                });
              });
              chipWrap.append(saveBtn, copyImgBtn, viewBtn);
            }

            const rmBtn = h(doc, "button", "aa-zdoc-cart-rm", "×");
            rmBtn.setAttribute("type", "button");
            rmBtn.setAttribute("title", `Remove ${ci.filename}`);
            rmBtn.setAttribute("aria-label", `Remove ${ci.filename}`);
            rmBtn.addEventListener("click", () => {
              const rmIdx = cart.findIndex((item) => item.id === ci.id);
              if (rmIdx >= 0) cart.splice(rmIdx, 1);
              renumberZoteroCartItems(cart);
              if (editingCartId === ci.id) editingCartId = null;
              if (copiedSingleImageId === ci.id || cart.length !== 1) copiedSingleImageId = null;
              notifyZoteroCaptureCartChanged(win);
              render();
            });
            chipWrap.appendChild(rmBtn);
            cList.appendChild(chipWrap);
          });
          form.appendChild(cList);

          const ed = cart.find((c) => c.id === editingCartId && c.isImage && c.origDataUrl);
          const EdImgCtor =
            (win && typeof win.Image === "function" && win.Image) ||
            (doc && doc.defaultView && typeof doc.defaultView.Image === "function" && doc.defaultView.Image) ||
            (typeof Image === "function" ? Image : null);
          if (ed && EdImgCtor) {
            const rWrap = h(doc, "div", "aa-zdoc-card");
            renderZoteroTrueRatioBlackoutCanvas(
              doc,
              win,
              rWrap,
              ed,
              (evtType) => {
                if (copiedSingleImageId === ed.id) copiedSingleImageId = null;
                notifyZoteroCaptureCartChanged(win);
                refreshPrev();
                if (evtType === "done") {
                  editingCartId = null;
                  render();
                }
              },
              {
                wideDefault: true,
                defaultHeightPx: 420,
                onSmartNotice: (msg) => {
                  statusWarn = false;
                  statusMsg = msg;
                },
              }
            );
            form.appendChild(rWrap);
          }
        }
        form.append(prevHead, pre, foot);
        modal.appendChild(form);
      }
    };

    const handle = { close };
    backdrop.__aaDoctorClose = close;
    backdrop.__aaDoctorHandle = handle;
    backdrop.__aaDoctorSwitchToIssue = () => {
      showDoctorHelp = false;
      activeTab = "issue";
      render();
    };

    render();
    mountTarget.appendChild(backdrop);
    unwatchDocTheme = bindOverlayThemeWatcher(doc, win, backdrop, () => render());
    return handle;
  }

  function bindF4DoctorShortcut(docOrWin, maybeDocOrOpts, maybeOpts) {
    const probeWin =
      (docOrWin && docOrWin.defaultView) ||
      (maybeDocOrOpts && maybeDocOrOpts.defaultView) ||
      (docOrWin && docOrWin.addEventListener ? docOrWin : null);
    const boot = getBootstrapSingleton(probeWin, _selfApiRef);
    if (boot && typeof boot.bindF4DoctorShortcut === "function") {
      return boot.bindF4DoctorShortcut(docOrWin, maybeDocOrOpts, maybeOpts);
    }
    let doc = docOrWin;
    let opts = maybeDocOrOpts;
    if (docOrWin && docOrWin.document && maybeDocOrOpts && maybeDocOrOpts.nodeType === 9) {
      doc = maybeDocOrOpts;
      opts = maybeOpts;
    } else if (docOrWin && docOrWin.document && !docOrWin.nodeType) {
      doc = docOrWin.document;
    }
    if (!doc) return;
    const win = doc.defaultView || (docOrWin && docOrWin.addEventListener ? docOrWin : null);
    if (!win || typeof win.addEventListener !== "function") return;
    win.__aaF4DoctorDoc = doc;
    win.__aaF4DoctorOpts = Object.assign({}, opts || {});
    try {
      bindUnifiedZoteroOrbsInDoc(doc, win);
    } catch (_) {}
    try {
      ensureZoteroSuiteStatusBar(win, doc, opts);
    } catch (_) {}
    if (win.__aaF4DoctorBound) return;
    win.__aaF4DoctorBound = true;
    const onF4Key = (ev) => {
      if (ev.key === "F4" && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey) {
        ev.preventDefault();
        ev.stopPropagation();
        const activeDoc = win.__aaF4DoctorDoc || win.document || doc;
        openSuiteDoctorDialog(activeDoc, Object.assign({}, win.__aaF4DoctorOpts || {}, { toggle: true }));
      }
    };
    win.__aaF4DoctorHandler = onF4Key;
    win.addEventListener("keydown", onF4Key);
  }

  const ZOTERO_OVERLAY_IDS = [
    "aa-zotero-status-menu",
    "aa-zotero-status-pack-sub",
    "aa-zotero-status-obs-sub",
    "aa-zws-floating-popover",
    "aa-zchart-lightbox-backdrop",
    "aa-zdoc-lightbox-backdrop",
    "aa-zpipe-backdrop",
    "aa-zcart-backdrop",
    "aa-zcomp-backdrop",
    "aa-zdoc-backdrop",
    "aa-zchron-guide-backdrop",
    "aa-zsguide-backdrop",
  ];

  function teardownZoteroWindowOverlays(winOrDoc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const doc = winOrDoc && winOrDoc.nodeType === 9 ? winOrDoc : (winOrDoc && winOrDoc.document) || null;
    const win =
      (winOrDoc && (typeof winOrDoc.addEventListener === "function" || typeof winOrDoc.removeEventListener === "function")
        ? winOrDoc
        : null) ||
      (doc && doc.defaultView) ||
      null;
    if (doc) {
      for (const id of ZOTERO_OVERLAY_IDS) {
        try {
          const el = doc.getElementById(id);
          if (!el) continue;
          if (typeof el.__aaClose === "function") el.__aaClose();
          else if (typeof el.__aaCartClose === "function") el.__aaCartClose();
          else if (typeof el.__aaDoctorClose === "function") el.__aaDoctorClose();
          else if (el.parentNode) el.parentNode.removeChild(el);
        } catch (_) {}
      }
      if (o.removeSharedStyles !== false) {
        try {
          const z = getZoteroRef(win);
          const remaining = z
            ? [z.LibrarySentinel, z.TaxonomyNotetaker, z.QualitativeStudio, z.TaxonomyTriage, z.TaxonomyConstellation, z.EvidenceLoom, z.CitationProvenance, z.AtelierOrganon].filter(Boolean).length
            : 0;
          if (o.forceRemoveStyles || remaining <= 1) {
            const link = doc.getElementById("aa-zpipe-dyn-css");
            if (link && link.parentNode) link.parentNode.removeChild(link);
            if (typeof doc.__aaUnifiedZoteroOrbsCleanup === "function") {
              try { doc.__aaUnifiedZoteroOrbsCleanup(); } catch (_) {}
            }
            teardownZoteroSuiteStatusBar(win, doc);
          } else if (win && win.__aaZoteroStatusBarCtrl && typeof win.__aaZoteroStatusBarCtrl.scheduleRefresh === "function") {
            win.__aaZoteroStatusBarCtrl.scheduleRefresh(40);
          }
        } catch (_) {}
      } else if (o.forceRemoveStatusBar) {
        teardownZoteroSuiteStatusBar(win, doc);
      }
    }
    if (win) {
      try {
        if (win.__aaF4DoctorHandler && typeof win.removeEventListener === "function") {
          win.removeEventListener("keydown", win.__aaF4DoctorHandler);
        }
        delete win.__aaF4DoctorHandler;
        delete win.__aaF4DoctorBound;
        delete win.__aaF4DoctorOpts;
        delete win.__aaF4DoctorDoc;
      } catch (_) {}
      try {
        const z = getZoteroRef(win);
        if (z && z._aaDoctorCaptureCartListeners && typeof z._aaDoctorCaptureCartListeners.delete === "function") {
          for (const fn of Array.from(z._aaDoctorCaptureCartListeners)) {
            let shouldPrune = false;
            try {
              if (!fn) {
                shouldPrune = true;
              } else if (fn._win && fn._win === win) {
                shouldPrune = true;
              } else if (fn._btn && fn._btn.isConnected === false) {
                shouldPrune = true;
              }
            } catch (_) {
              shouldPrune = true;
            }
            if (shouldPrune) {
              try { z._aaDoctorCaptureCartListeners.delete(fn); } catch (_) {}
            }
          }
        }
      } catch (_) {}
    }
  }

  const ZOTERO_WORKSPACE_APPS_STYLE_ID = "aa-zws-floating-apps-style";
  const ZOTERO_WORKSPACE_APPS_STYLE_REV = "2";

  function ensureZoteroWorkspaceFloatingAppsStyle(doc) {
    if (!doc || typeof doc.getElementById !== "function") return;
    const existing = doc.getElementById(ZOTERO_WORKSPACE_APPS_STYLE_ID);
    if (existing && typeof existing.getAttribute === "function" && existing.getAttribute("data-aa-rev") === ZOTERO_WORKSPACE_APPS_STYLE_REV) {
      return;
    }
    const target = doc.head || doc.documentElement;
    if (!target || typeof doc.createElementNS !== "function") return;
    const style = existing || doc.createElementNS(XHTML_NS, "style");
    style.setAttribute("id", ZOTERO_WORKSPACE_APPS_STYLE_ID);
    style.setAttribute("data-aa-rev", ZOTERO_WORKSPACE_APPS_STYLE_REV);
    style.textContent = [
      ".aa-zws-title-row { display:flex; align-items:center; gap:7px; width:auto; max-width:100%; flex-wrap:nowrap; min-width:0; }",
      "button.aa-zws-apps-cue { appearance:none; box-sizing:border-box; flex-shrink:0; height:19px; margin:0; padding:0 6.5px; border-radius:5px; border:1px solid rgba(148,163,184,0.3); background:rgba(15,23,42,0.48); color:#cbd5e1; font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace; font-size:8.8px; font-weight:750; letter-spacing:0.035em; line-height:1; white-space:nowrap; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; }",
      "[data-theme='light'] button.aa-zws-apps-cue, [data-aa-theme='light'] button.aa-zws-apps-cue { background:rgba(241,245,249,0.95); border-color:#cbd5e1; color:#334155; }",
      "button.aa-zws-apps-cue:hover, button.aa-zws-apps-cue.is-open { border-color:var(--aa-uh-title-c, #a78bfa); color:var(--aa-uh-title-c, #e2e8f0); background:rgba(124,58,237,0.15); }",
      ".aa-zws-floating-popover { position:fixed; right:auto; bottom:auto; z-index:950; display:inline-flex; align-items:center; box-sizing:border-box; width:max-content; max-width:calc(100vw - 16px); padding:6px 9px; border-radius:9px; border:1px solid rgba(148,163,184,0.34); border-top:2px solid var(--aa-uh-title-c, #a78bfa); background:rgba(10,15,27,0.97); box-shadow:0 12px 28px rgba(2,6,23,0.54), inset 0 1px 0 rgba(255,255,255,0.06); backdrop-filter:blur(12px); }",
      ".aa-zws-floating-popover[data-aa-theme='light'] { background:rgba(255,255,255,0.98); border-color:#cbd5e1; border-top:2px solid var(--aa-uh-title-c, #6d28d9); box-shadow:0 10px 24px rgba(15,23,42,0.16), inset 0 1px 0 #ffffff; }",
      ".aa-zws-floating-popover::before { content:''; position:absolute; left:-88px; right:-22px; top:-22px; height:22px; }",
      ".aa-zws-floating-popover::after { content:''; position:absolute; left:-18px; right:-22px; bottom:-24px; height:24px; }",
      ".aa-zws-floating-popover .aa-floating-suite-bar { display:inline-flex; align-items:center; gap:4px; flex-wrap:nowrap; }",
      ".aa-zws-floating-popover .aa-zws-nav-cluster { display:inline-flex; align-items:center; gap:3px; }",
      ".aa-zws-floating-popover button.aa-zws-nav-btn { width:22px; height:22px; min-width:22px; min-height:22px; padding:0; margin:0; border-radius:5px; border:1px solid rgba(148,163,184,0.24); background:rgba(15,23,42,0.36); color:#cbd5e1; font-size:11px; display:inline-flex; align-items:center; justify-content:center; }",
      ".aa-zws-floating-popover[data-aa-theme='light'] button.aa-zws-nav-btn { background:rgba(241,245,249,0.92); border-color:rgba(15,23,42,0.16); color:#334155; }",
      ".aa-zws-floating-popover button.aa-zws-nav-btn:disabled { opacity:0.42; }",
    ].join("\n");
    if (!existing) target.appendChild(style);
  }

  function stackWorkspaceTitleAndStagePill(doc, titleEl, stageId, opts) {
    if (!doc || !titleEl) return null;
    ensureZoteroPipelineStylesheet(doc);
    ensureZoteroWorkspaceFloatingAppsStyle(doc);
    const core = getCore();
    const o = opts && typeof opts === "object" ? opts : {};
    const tone =
      o.tone ||
      (core && typeof core.resolveHeaderTone === "function"
        ? core.resolveHeaderTone(o.selfTarget || stageId || titleEl.textContent)
        : "triage");
    titleEl.classList.add("aa-zws-title", "aa-uhead-title");
    if (!(typeof titleEl.querySelector === "function" && titleEl.querySelector(".aa-uhead-brand-prefix"))) {
      const rawZTitle = String(titleEl.textContent || "");
      const zBrandMatch = /^(\s*Aporia Atelier)(\s+.+)$/i.exec(rawZTitle);
      if (zBrandMatch && typeof doc.createTextNode === "function" && typeof titleEl.appendChild === "function") {
        titleEl.textContent = "";
        titleEl.appendChild(h(doc, "span", "aa-uhead-brand-prefix", zBrandMatch[1].trimStart()));
        titleEl.appendChild(doc.createTextNode(zBrandMatch[2]));
      }
    }
    const p1 = titleEl.parentNode;
    const p2 = p1 && p1.parentNode;
    let stack =
      (p1 && p1.classList && p1.classList.contains("aa-zws-title-stack") ? p1 : null) ||
      (p2 && p2.classList && p2.classList.contains("aa-zws-title-stack") ? p2 : null);
    if (!stack && titleEl.parentNode) {
      stack = h(doc, "div", "aa-zws-title-stack aa-uhead-stack");
      titleEl.parentNode.insertBefore(stack, titleEl);
      stack.appendChild(titleEl);
    } else if (stack) {
      stack.classList.add("aa-uhead-stack");
    }
    if (!stack) return null;
    const detectedTheme = o.theme || detectTheme(doc);
    stack.setAttribute("data-aa-tone", tone);
    stack.setAttribute("data-aa-theme", detectedTheme);

    // Locate the header brand row (walking up 1-2 wrapper ancestors when a title/subtitle div wraps the stack)
    // and wrap any sibling Bento logo + micro stage pill inside .aa-logo-stage-col
    const hasLogoChild = (node) => {
      if (!node || !node.children) return false;
      return Array.from(node.children).some((ch) => {
        if (!ch || ch === stack || (ch.contains && ch.contains(stack))) return false;
        const tn = String(ch.tagName || "").toUpperCase();
        const cn = String(ch.className || "");
        if (tn === "IMG" || tn === "SVG") return true;
        if (/(?:logo|bento|graphic)/i.test(cn)) return true;
        if (ch.querySelector && ch.querySelector("svg, img")) return true;
        return false;
      });
    };
    let brandContainer = stack.parentNode || null;
    if (brandContainer && !hasLogoChild(brandContainer)) {
      if (brandContainer.parentNode && hasLogoChild(brandContainer.parentNode)) {
        brandContainer = brandContainer.parentNode;
      } else if (
        brandContainer.parentNode &&
        brandContainer.parentNode.parentNode &&
        hasLogoChild(brandContainer.parentNode.parentNode)
      ) {
        brandContainer = brandContainer.parentNode.parentNode;
      }
    }
    if (brandContainer && brandContainer.setAttribute) {
      brandContainer.setAttribute("data-aa-tone", tone);
      brandContainer.setAttribute("data-aa-theme", detectedTheme);
      if (brandContainer.classList) brandContainer.classList.add("aa-uhead-host");
    }
    let logoCol = brandContainer && brandContainer.querySelector ? brandContainer.querySelector(".aa-logo-stage-col") : null;
    if (!logoCol && brandContainer && brandContainer.children) {
      const logoCand = Array.from(brandContainer.children).find((ch) => {
        if (!ch || ch === stack || (ch.contains && ch.contains(stack))) return false;
        const tn = String(ch.tagName || "").toUpperCase();
        const cn = String(ch.className || "");
        if (tn === "IMG" || tn === "SVG") return true;
        if (/(?:logo|bento|graphic)/i.test(cn)) return true;
        if (ch.querySelector && ch.querySelector("svg, img")) return true;
        return false;
      });
      if (logoCand && logoCand.parentNode) {
        logoCol = h(doc, "div", "aa-logo-stage-col aa-uhead-logo-col");
        logoCand.classList.add("aa-uhead-bento");
        logoCand.parentNode.insertBefore(logoCol, logoCand);
        logoCol.appendChild(logoCand);
      }
    }
    // Remove any stale inline/stacked stage pills before mounting micro pill under Bento logo
    if (brandContainer && brandContainer.querySelectorAll) {
      Array.from(brandContainer.querySelectorAll(".aa-stage-pill")).forEach((p) => {
        if (!logoCol || !logoCol.contains(p)) {
          if (p.parentNode) p.parentNode.removeChild(p);
        }
      });
    }
    if (logoCol) {
      if (!logoCol.querySelector(".aa-stage-pill")) {
        appendStagePill(doc, logoCol, stageId, { micro: true, tone, theme: detectedTheme, initialPage: o.initialPage, microLabel: o.microLabel });
      }
    } else if (!stack.querySelector(".aa-stage-pill")) {
      appendStagePill(doc, stack, stageId, { micro: true, tone, initialPage: o.initialPage, microLabel: o.microLabel });
    }

    if (o.showWorkspaceRow) {
      if (typeof stack.__aaDestroyZwsFloating === "function") {
        try { stack.__aaDestroyZwsFloating(); } catch (_) {}
        stack.__aaDestroyZwsFloating = null;
      }
      const oldSubrow = stack.querySelector(".aa-uhead-subrow");
      if (oldSubrow && oldSubrow.parentNode) {
        oldSubrow.parentNode.removeChild(oldSubrow);
      }
      if (o.floatingDock === false) {
        const subrow = h(doc, "div", "aa-uhead-subrow");
        stack.appendChild(subrow);
        if (o.showNav !== false) {
          subrow.appendChild(createWorkspaceNavCluster(doc, o.selfTarget || ""));
        }
        renderZoteroSuiteCompanionDock(doc, subrow, {
          selfTarget: o.selfTarget || "",
          includeSeparator: o.showNav !== false,
        });
      } else {
        let titleRow =
          titleEl.parentNode &&
          titleEl.parentNode.classList &&
          titleEl.parentNode.classList.contains("aa-uhead-title-row")
            ? titleEl.parentNode
            : null;
        if (!titleRow) {
          titleRow = h(doc, "div", "aa-uhead-title-row aa-zws-title-row");
          stack.insertBefore(titleRow, titleEl);
          titleRow.appendChild(titleEl);
        } else {
          titleRow.classList.add("aa-zws-title-row");
          Array.from(titleRow.querySelectorAll(".aa-uhead-apps-cue")).forEach((oldCue) => {
            if (oldCue.parentNode) oldCue.parentNode.removeChild(oldCue);
          });
        }

        const appsCueEl = h(doc, "button", "aa-uhead-apps-cue is-workspace-cue aa-zws-apps-cue", "Apps ▾");
        appsCueEl.setAttribute("type", "button");
        appsCueEl.setAttribute("aria-haspopup", "toolbar");
        appsCueEl.setAttribute("aria-expanded", "false");
        appsCueEl.setAttribute("aria-pressed", "false");
        appsCueEl.setAttribute("title", "Hover or click to toggle companion Aporia Atelier Zotero workspaces & navigate history");
        appsCueEl.setAttribute("aria-label", "Toggle Aporia Atelier companion apps & workspace navigation");
        titleRow.appendChild(appsCueEl);

        const win = doc.defaultView;
        const setTimer = (fn, ms) => ((win && win.setTimeout) || setTimeout)(fn, ms);
        const clrTimer = (id) => ((win && win.clearTimeout) || clearTimeout)(id);
        const pinnedStore = getZoteroPinnedSuiteBarKeys(doc);
        const pinKey = `zws:${String(o.selfTarget || stageId || tone || "").trim().toLowerCase()}:${String((titleEl && titleEl.textContent) || "").trim().toLowerCase()}`;
        if (!doc.__aaZwsAppsPinSessionKeys || typeof doc.__aaZwsAppsPinSessionKeys.has !== "function") {
          doc.__aaZwsAppsPinSessionKeys = new Set();
        }
        if (!doc.__aaZwsAppsPinSessionKeys.has(pinKey)) {
          doc.__aaZwsAppsPinSessionKeys.add(pinKey);
          pinnedStore.delete(pinKey);
        }
        const isPinned = () => Boolean(pinnedStore.has(pinKey));
        let closeTimer = null;
        let popEl = null;
        let suppressHoverUntil = 0;
        let lastPointerType = "mouse";
        const boundListeners = [];
        const addBound = (target, evt, fn, capture) => {
          if (!target || typeof target.addEventListener !== "function") return;
          target.addEventListener(evt, fn, Boolean(capture));
          boundListeners.push([target, evt, fn, Boolean(capture)]);
        };

        const syncCueState = () => {
          const p = isPinned();
          const open = Boolean(popEl && popEl.isConnected !== false && popEl.parentNode);
          appsCueEl.textContent = p ? "Apps ▴" : "Apps ▾";
          appsCueEl.setAttribute("aria-pressed", p ? "true" : "false");
          appsCueEl.setAttribute("aria-expanded", open ? "true" : "false");
          appsCueEl.classList.toggle("is-pinned", p);
          appsCueEl.classList.toggle("is-open", open);
          if (popEl && popEl.classList) {
            popEl.classList.toggle("is-pinned", p);
          }
          if (brandContainer && brandContainer.classList) {
            brandContainer.classList.toggle("is-floating-dock-open", open);
            brandContainer.classList.toggle("is-floating-dock-pinned", p);
          }
          stack.classList.toggle("is-floating-dock-open", open);
          stack.classList.toggle("is-floating-dock-pinned", p);
        };
        const setPinned = (next) => {
          if (next) pinnedStore.add(pinKey);
          else pinnedStore.delete(pinKey);
          syncCueState();
        };

        const cancelClose = () => {
          if (closeTimer) {
            clrTimer(closeTimer);
            closeTimer = null;
          }
        };

        let activePopCleanup = null;
        const destroyPop = (destroyOpts) => {
          const dOpts = destroyOpts && typeof destroyOpts === "object" ? destroyOpts : {};
          if (dOpts.unpin) pinnedStore.delete(pinKey);
          cancelClose();
          if (typeof activePopCleanup === "function") {
            const fn = activePopCleanup;
            activePopCleanup = null;
            try { fn(); } catch (_) {}
          }
          if (popEl && popEl.parentNode) {
            try { popEl.parentNode.removeChild(popEl); } catch (_) {}
          }
          popEl = null;
          syncCueState();
        };

        const scheduleClose = (delayMs = 200) => {
          if (isPinned()) {
            cancelClose();
            return;
          }
          cancelClose();
          closeTimer = setTimer(() => {
            closeTimer = null;
            if (!isPinned()) destroyPop();
          }, delayMs);
        };

        const hotzones = [logoCol, titleRow, titleEl, appsCueEl].filter(Boolean);
        const isInsideHotzone = (node) => {
          if (!node) return false;
          if (popEl && typeof popEl.contains === "function" && popEl.contains(node)) return true;
          for (const z of hotzones) {
            if (z === node || (typeof z.contains === "function" && z.contains(node))) return true;
          }
          return false;
        };

        const openPop = (openOpts) => {
          const oo = openOpts && typeof openOpts === "object" ? openOpts : {};
          if (!oo.force && !isPinned() && Date.now() < suppressHoverUntil) return;
          cancelClose();
          let mountTarget = doc.body || null;
          if (!mountTarget) {
            let cur = stack;
            while (
              cur &&
              cur.parentNode &&
              cur.parentNode !== doc &&
              cur.parentNode !== doc.documentElement &&
              String(cur.parentNode.namespaceURI || "").indexOf("xul") === -1
            ) {
              cur = cur.parentNode;
            }
            mountTarget = (cur && cur !== stack ? cur : null) || doc.documentElement;
          }
          if (!mountTarget || stack.isConnected === false) return;
          if (popEl && popEl.isConnected !== false && popEl.parentNode) {
            syncCueState();
            if (oo.focusFirst && typeof popEl.querySelector === "function") {
              const fb = popEl.querySelector("button.aa-zws-nav-btn:not(:disabled), button.aa-zsuite-btn:not(:disabled)");
              if (fb && typeof fb.focus === "function") {
                try { fb.focus(); } catch (_) {}
              }
            }
            return;
          }

          const existingPop = doc.getElementById("aa-zws-floating-popover");
          if (existingPop) {
            if (typeof existingPop.__aaClose === "function") existingPop.__aaClose({ keepPinned: true });
            else if (existingPop.parentNode) existingPop.parentNode.removeChild(existingPop);
          }

          const curTheme = detectTheme(doc);
          const pop = h(
            doc,
            "div",
            `aa-floating-suite-popover is-workspace-pop aa-zws-floating-popover${isPinned() ? " is-pinned" : ""}`
          );
          pop.setAttribute("id", "aa-zws-floating-popover");
          pop.setAttribute("data-aa-tone", tone);
          pop.setAttribute("data-aa-theme", curTheme);
          pop.setAttribute("role", "toolbar");
          pop.setAttribute("aria-label", "Aporia Atelier companion apps");
          pop.__aaClose = destroyPop;

          const barEl = h(doc, "div", "aa-floating-suite-bar");
          if (o.showNav !== false) {
            barEl.appendChild(createWorkspaceNavCluster(doc, o.selfTarget || ""));
          }
          renderZoteroSuiteCompanionDock(doc, barEl, {
            selfTarget: o.selfTarget || "",
            includeSeparator: o.showNav !== false,
          });
          pop.appendChild(barEl);
          mountTarget.appendChild(pop);

          const titleRect = typeof titleRow.getBoundingClientRect === "function" ? titleRow.getBoundingClientRect() : null;
          const logoRect = logoCol && typeof logoCol.getBoundingClientRect === "function" ? logoCol.getBoundingClientRect() : null;
          const vw = (win && win.innerWidth) || 1100;
          const vh = (win && win.innerHeight) || 720;
          const popW = pop.offsetWidth || 280;
          const popH = pop.offsetHeight || 36;
          const rawLeft = Math.round((titleRect && titleRect.width > 0 ? titleRect.left : ((logoRect && logoRect.right) || 16)));
          const leftPx = Math.max(6, Math.min(rawLeft, Math.max(6, vw - popW - 6)));
          const anchorBottom = (titleRect && titleRect.height > 0)
            ? Math.round(titleRect.bottom + 5)
            : Math.round(((logoRect && logoRect.bottom) || 52) + 2);
          const topPx = (anchorBottom + popH > vh - 6)
            ? Math.max(6, Math.round(((titleRect && titleRect.top) || 36) - popH - 4))
            : anchorBottom;
          pop.style.left = leftPx + "px";
          pop.style.top = topPx + "px";

          pop.addEventListener("mouseenter", cancelClose);
          pop.addEventListener("mouseleave", () => scheduleClose(240));
          pop.addEventListener("click", (ev) => {
            const btn = ev && ev.target && typeof ev.target.closest === "function" ? ev.target.closest("button") : null;
            if (btn) {
              if (btn.disabled) return;
              if (!isPinned()) scheduleClose(25);
              return;
            }
            if (
              ev &&
              typeof appsCueEl.getBoundingClientRect === "function" &&
              typeof ev.clientX === "number" &&
              typeof ev.clientY === "number"
            ) {
              const cr = appsCueEl.getBoundingClientRect();
              if (cr && cr.width > 0 && ev.clientX >= cr.left - 2 && ev.clientX <= cr.right + 2 && ev.clientY >= cr.top - 2 && ev.clientY <= cr.bottom + 2) {
                togglePop(ev, false);
              }
            }
          });
          pop.addEventListener("keydown", (kev) => {
            if (kev.key === "ArrowRight" || kev.key === "ArrowLeft" || kev.key === "Home" || kev.key === "End") {
              const btns = Array.from(pop.querySelectorAll("button.aa-zws-nav-btn:not(:disabled), button.aa-zsuite-btn:not(:disabled)"));
              if (!btns.length) return;
              const curI = btns.indexOf(doc.activeElement);
              let nextI = 0;
              if (kev.key === "ArrowRight") nextI = curI >= 0 ? (curI + 1) % btns.length : 0;
              else if (kev.key === "ArrowLeft") nextI = curI > 0 ? curI - 1 : btns.length - 1;
              else if (kev.key === "End") nextI = btns.length - 1;
              kev.preventDefault();
              try { btns[nextI].focus(); } catch (_) {}
            }
          });

          const onDocPointer = (pev) => {
            if (isPinned()) return;
            if (isInsideHotzone(pev && pev.target)) return;
            destroyPop();
          };
          const onWinKey = (kev) => {
            if (kev.key === "Escape") {
              if (getTopmostZoteroBackdrop(doc)) {
                if (!isPinned()) destroyPop();
                return;
              }
              kev.preventDefault();
              kev.stopPropagation();
              setPinned(false);
              suppressHoverUntil = Date.now() + 220;
              destroyPop();
              try { appsCueEl.focus(); } catch (_) {}
            }
          };
          doc.addEventListener("pointerdown", onDocPointer, true);
          doc.addEventListener("mousedown", onDocPointer, true);
          if (win && typeof win.addEventListener === "function") {
            win.addEventListener("keydown", onWinKey, true);
          }
          activePopCleanup = () => {
            try { doc.removeEventListener("pointerdown", onDocPointer, true); } catch (_) {}
            try { doc.removeEventListener("mousedown", onDocPointer, true); } catch (_) {}
            if (win && typeof win.removeEventListener === "function") {
              try { win.removeEventListener("keydown", onWinKey, true); } catch (_) {}
            }
          };

          popEl = pop;
          syncCueState();
          if (oo.focusFirst && typeof pop.querySelector === "function") {
            const fb = pop.querySelector("button.aa-zws-nav-btn:not(:disabled), button.aa-zsuite-btn:not(:disabled)");
            if (fb && typeof fb.focus === "function") {
              try { fb.focus(); } catch (_) {}
            }
          }
        };

        const togglePop = (ev, focusFirst) => {
          if (ev) {
            ev.preventDefault();
            ev.stopPropagation();
          }
          if (isPinned()) {
            setPinned(false);
            suppressHoverUntil = Date.now() + 240;
            destroyPop();
          } else {
            setPinned(true);
            suppressHoverUntil = 0;
            openPop({ force: true, focusFirst: Boolean(focusFirst) });
          }
        };

        addBound(appsCueEl, "pointerdown", (ev) => {
          lastPointerType = (ev && ev.pointerType) || "mouse";
        });
        addBound(appsCueEl, "click", (ev) => {
          togglePop(ev, Boolean(ev && ev.detail === 0));
        });
        addBound(appsCueEl, "keydown", (ev) => {
          if (ev.key === "ArrowDown") {
            ev.preventDefault();
            ev.stopPropagation();
            suppressHoverUntil = 0;
            openPop({ force: true, focusFirst: true });
          } else if (ev.key === "Enter" || ev.key === " ") {
            togglePop(ev, true);
          }
        });
        for (const z of [appsCueEl].filter(Boolean)) {
          addBound(z, "pointerdown", (ev) => {
            lastPointerType = (ev && ev.pointerType) || "mouse";
          });
          addBound(z, "mouseenter", (ev) => {
            if (lastPointerType === "touch" || lastPointerType === "pen") return;
            if (ev && typeof ev.buttons === "number" && ev.buttons !== 0) return;
            openPop();
          });
          addBound(z, "mouseleave", () => scheduleClose(220));
        }
        if (win && typeof win.addEventListener === "function") {
          addBound(win, "pagehide", () => destroyPop({ unpin: true }), true);
          addBound(win, "unload", () => destroyPop({ unpin: true }), true);
        }

        syncCueState();
        if (isPinned()) {
          setTimer(() => {
            if (stack.isConnected !== false && isPinned()) {
              openPop({ force: true });
            }
          }, 0);
        }

        stack.__aaDestroyZwsFloating = () => {
          destroyPop({ keepPinned: true });
          for (const [t, evt, fn, cap] of boundListeners) {
            try { t.removeEventListener(evt, fn, cap); } catch (_) {}
          }
          boundListeners.length = 0;
        };
      }
    }
    return stack;
  }

  function getZoteroPinnedSuiteBarKeys(doc) {
    const win = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);
    const zot =
      (typeof Zotero !== "undefined" && Zotero) ||
      (win && win.Zotero) ||
      (win && win.opener && win.opener.Zotero) ||
      null;
    const host = zot || win;
    if (!host) return new Set();
    const existing = host.__aaPinnedSuiteBarKeys;
    if (existing && typeof existing.has === "function" && typeof existing.add === "function" && typeof existing.delete === "function") {
      return existing;
    }
    const s = new Set(Array.isArray(existing) ? existing : []);
    host.__aaPinnedSuiteBarKeys = s;
    return s;
  }

  function getZoteroNavHistoryStore(doc) {
    const win = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (boot && typeof boot.getZoteroNavHistoryStore === "function" && _selfApiRef && !_selfApiRef._isBootstrapInstance) {
      return boot.getZoteroNavHistoryStore(doc);
    }
    const zot =
      (typeof Zotero !== "undefined" && Zotero) ||
      (win && win.Zotero) ||
      (win && win.opener && win.opener.Zotero) ||
      null;
    const host = zot || win;
    if (!host) return { entries: [], index: -1, restoring: false, listeners: new Set() };
    if (!host.__aaZwsNavHistory || isDeadObj(host.__aaZwsNavHistory) || isClosedWinGlobal(host.__aaZwsNavHistory)) {
      host.__aaZwsNavHistory = { entries: [], index: -1, restoring: false, listeners: new Set() };
    }
    if (!host.__aaZwsNavHistory.listeners || isDeadObj(host.__aaZwsNavHistory.listeners)) {
      host.__aaZwsNavHistory.listeners = new Set();
    }
    return host.__aaZwsNavHistory;
  }

  function notifyZoteroNavListeners(st) {
    if (!st || !st.listeners || isDeadObj(st.listeners)) return;
    for (const fn of Array.from(st.listeners)) {
      if (!fn || isDeadObj(fn)) {
        try { st.listeners.delete(fn); } catch (_) {}
        continue;
      }
      try {
        if (fn() === false) st.listeners.delete(fn);
      } catch (_) {
        try { st.listeners.delete(fn); } catch (_2) {}
      }
    }
  }

  const _navTrackedWins = typeof WeakSet === "function" ? new WeakSet() : null;

  function pruneClosedNavHistoryEntries(st, closingWin) {
    if (!st || !Array.isArray(st.entries)) return;
    for (let i = st.entries.length - 1; i >= 0; i--) {
      const e = st.entries[i];
      const w = e && e.win;
      if (!e || isDeadObj(e) || (w && (w === closingWin || isDeadObj(w) || w.closed))) {
        st.entries.splice(i, 1);
        if (i <= st.index) st.index = Math.max(-1, st.index - 1);
      }
    }
    if (st.index >= st.entries.length) st.index = st.entries.length - 1;
  }

  function recordZoteroWorkspaceNav(docOrKey, stateKeyOrFn, maybeRestoreFn) {
    let doc = docOrKey;
    let stateKey = stateKeyOrFn;
    let restoreFn = maybeRestoreFn;
    if (typeof docOrKey === "string" && typeof stateKeyOrFn === "function") {
      doc = typeof document !== "undefined" ? document : null;
      stateKey = docOrKey;
      restoreFn = stateKeyOrFn;
    }
    const ownerWin = (doc && doc.defaultView) || null;
    const boot = getBootstrapSingleton(ownerWin, _selfApiRef);
    if (boot && typeof boot.recordZoteroWorkspaceNav === "function") {
      return boot.recordZoteroWorkspaceNav(doc, stateKey, restoreFn);
    }
    const st = getZoteroNavHistoryStore(doc);
    if (st.restoring || !stateKey || typeof restoreFn !== "function") return;
    pruneClosedNavHistoryEntries(st, null);
    if (ownerWin && _navTrackedWins && !_navTrackedWins.has(ownerWin) && typeof ownerWin.addEventListener === "function") {
      _navTrackedWins.add(ownerWin);
      bindSafeWindowTeardown(ownerWin, () => {
        pruneClosedNavHistoryEntries(st, ownerWin);
        notifyZoteroNavListeners(st);
      });
    }
    const safeRestore = () => {
      if (!ownerWin || isDeadObj(ownerWin) || ownerWin.closed || isDeadObj(restoreFn)) return false;
      if (typeof ownerWin.focus === "function") {
        try { ownerWin.focus(); } catch (_) {}
      }
      restoreFn();
      return true;
    };
    const cur = st.entries[st.index];
    if (cur && cur.key === String(stateKey)) {
      cur.restore = safeRestore;
      cur.win = ownerWin;
      notifyZoteroNavListeners(st);
      return;
    }
    st.entries = st.entries.slice(0, st.index + 1);
    st.entries.push({ key: String(stateKey), restore: safeRestore, win: ownerWin });
    if (st.entries.length > 32) st.entries.shift();
    st.index = st.entries.length - 1;
    notifyZoteroNavListeners(st);
  }

  function createWorkspaceNavCluster(doc) {
    const ownerWin = (doc && doc.defaultView) || null;
    const boot = getBootstrapSingleton(ownerWin, _selfApiRef);
    if (boot && typeof boot.createWorkspaceNavCluster === "function") {
      return boot.createWorkspaceNavCluster(doc);
    }
    const st = getZoteroNavHistoryStore(doc);
    const wrap = h(doc, "div", "aa-zws-nav-cluster");
    const backBtn = h(doc, "button", "aa-zws-nav-btn", "←");
    backBtn.setAttribute("type", "button");
    backBtn.setAttribute("title", "Navigate Back");
    backBtn.setAttribute("aria-label", "Navigate Back");
    const fwdBtn = h(doc, "button", "aa-zws-nav-btn", "→");
    fwdBtn.setAttribute("type", "button");
    fwdBtn.setAttribute("title", "Navigate Forward");
    fwdBtn.setAttribute("aria-label", "Navigate Forward");
    const syncDisabled = () => {
      if (ownerWin && ownerWin.closed) return false;
      backBtn.disabled = st.index <= 0;
      fwdBtn.disabled = st.index < 0 || st.index >= st.entries.length - 1;
      return true;
    };
    syncDisabled();
    if (st.listeners) st.listeners.add(syncDisabled);
    bindSafeWindowTeardown(ownerWin, () => {
      if (st.listeners) st.listeners.delete(syncDisabled);
    });
    const stepHistory = (dir) => {
      let probe = st.index + dir;
      while (probe >= 0 && probe < st.entries.length) {
        const cand = st.entries[probe];
        if (cand && cand.win && cand.win.closed) {
          st.entries.splice(probe, 1);
          if (probe <= st.index) st.index = Math.max(0, st.index - 1);
          if (dir > 0) continue;
          probe -= 1;
          continue;
        }
        st.index = probe;
        if (cand && typeof cand.restore === "function") {
          st.restoring = true;
          try { cand.restore(); } finally { st.restoring = false; }
        }
        notifyZoteroNavListeners(st);
        return;
      }
      notifyZoteroNavListeners(st);
    };
    backBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (st.index <= 0) return;
      stepHistory(-1);
    });
    fwdBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (st.index >= st.entries.length - 1) return;
      stepHistory(1);
    });
    wrap.append(backBtn, fwdBtn);
    return wrap;
  }

  function detectSurfaceLuminanceTheme(doc, startEl) {
    try {
      if (startEl && typeof startEl.closest === "function") {
        const explicit = startEl.closest("[data-aa-theme], [data-theme]");
        if (explicit) {
          const av = explicit.getAttribute("data-aa-theme") || explicit.getAttribute("data-theme") || "";
          if (av === "dark" || av === "light") return av;
        }
      }
      const win = doc && doc.defaultView;
      if (win && typeof win.getComputedStyle === "function") {
        let cur = startEl || (doc && (doc.body || doc.documentElement));
        let depth = 0;
        while (cur && cur.nodeType === 1 && depth < 14) {
          const bg = String((win.getComputedStyle(cur) && win.getComputedStyle(cur).backgroundColor) || "");
          const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i.exec(bg);
          if (m) {
            const alpha = m[4] !== undefined ? Number(m[4]) : 1;
            if (Number.isFinite(alpha) && alpha > 0.25) {
              const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
              return lum < 128 ? "dark" : "light";
            }
          }
          cur = cur.parentElement || cur.parentNode;
          depth += 1;
        }
      }
    } catch (_) {}
    return detectTheme(doc);
  }

  function ensureZoteroPreferenceScrollbarStyle(doc) {
    if (!doc || typeof doc.getElementById !== "function") return;
    if (doc.getElementById("aa-zpref-scrollbar-style")) return;
    const target = doc.head || doc.documentElement;
    if (!target || typeof doc.createElementNS !== "function") return;
    const st = doc.createElementNS(XHTML_NS, "style");
    st.setAttribute("id", "aa-zpref-scrollbar-style");
    st.textContent =
      ":root, body, prefpane, vbox, scrollbox, #pref-content, #categories, .main-content { scrollbar-width: thin; scrollbar-color: rgba(139, 92, 246, 0.48) transparent; }";
    target.appendChild(st);
  }

  function enhancePreferenceBrandRow(doc, opts) {
    if (!doc) return;
    const win0 = doc.defaultView;
    const boot = getBootstrapSingleton(win0, _selfApiRef);
    if (boot && typeof boot.enhancePreferenceBrandRow === "function") {
      const safeOpts = Object.assign({}, opts || {});
      if (typeof safeOpts.onGuideClick === "function") {
        const origFn = safeOpts.onGuideClick;
        safeOpts.onGuideClick = () => {
          if (!isDeadObj(origFn)) origFn();
        };
      }
      return boot.enhancePreferenceBrandRow(doc, safeOpts);
    }
    const o = opts && typeof opts === "object" ? opts : {};
    ensureZoteroPipelineStylesheet(doc, o);
    ensureZoteroPreferenceScrollbarStyle(doc);
    const row = o.rowEl || (o.rowSelector ? doc.querySelector(o.rowSelector) : null);
    if (!row) return;
    const paneRoot =
      (typeof row.closest === "function" && row.closest("vbox[id$='-prefpane'], prefpane, vbox")) ||
      row.parentElement ||
      doc.documentElement;
    const effTheme = detectSurfaceLuminanceTheme(doc, paneRoot);
    if (paneRoot && typeof paneRoot.setAttribute === "function") {
      paneRoot.setAttribute("data-aa-theme", effTheme);
      paneRoot.setAttribute("data-theme", effTheme);
    }
    if (typeof row.setAttribute === "function") {
      row.setAttribute("data-aa-theme", effTheme);
    }
    const h2 = row.querySelector("h2, h1");
    if (h2 && o.stageId) {
      stackWorkspaceTitleAndStagePill(doc, h2, o.stageId, { compact: true, theme: effTheme });
    }
    if (paneRoot) {
      mountZoteroAvionicsSlots(doc, paneRoot);
    }
    const textMark = o.textMarkId ? doc.getElementById(o.textMarkId) : row.querySelector("[class*='-aa-mark'], [class*='-aa-btn']");
    const seal = o.sealId ? doc.getElementById(o.sealId) : row.querySelector("[class*='-aa-corner-seal']");
    if (textMark && seal && textMark !== seal) {
      textMark.style.display = "none";
      textMark.setAttribute("aria-hidden", "true");
    }
    let cluster = row.querySelector(".aa-zpref-right-cluster");
    if (!cluster) {
      cluster = h(doc, "div", "aa-zpref-right-cluster");
      if (seal && seal.parentNode === row) {
        row.insertBefore(cluster, seal);
        cluster.appendChild(seal);
      } else {
        row.appendChild(cluster);
      }
    }
    const docOpts = {
      compact: true,
      stageId: o.stageId || "l2",
      sourcePluginId: o.sourcePluginId || "",
      sourcePluginName: o.sourcePluginName || (h2 ? h2.textContent : "Zotero Preferences"),
    };
    const anchor = seal && seal.parentNode === cluster ? seal : null;
    if (!cluster.querySelector(".aa-beta-badge")) {
      cluster.insertBefore(createBetaBadge(doc, docOpts), anchor);
    }
    if (!cluster.querySelector(".aa-zcart-icon-btn")) {
      cluster.insertBefore(createCaptureCartButton(doc, docOpts), anchor);
    }
    if (!cluster.querySelector(".aa-doctor-icon-btn")) {
      cluster.insertBefore(createDoctorIconButton(doc, Object.assign({ skipCart: true }, docOpts)), anchor);
    }
    if (!cluster.querySelector(".aa-guide-icon-btn") && !o.hideGuideButton) {
      const prefGuideMap = {
        "zotero-library-sentinel@asstrole": "library-sentinel",
        "zotero-taxonomy-notetaker@asstrole": "taxonomy-notetaker",
        "zotero-qualitative-studio@asstrole": "qualitative-studio",
        "zotero-taxonomy-constellation@asstrole": "taxonomy-constellation",
        "zotero-evidence-loom@asstrole": "evidence-loom",
        "zotero-citation-provenance@asstrole": "citation-provenance",
        "zotero-atelier-organon@asstrole": "atelier-organon",
      };
      const gId = o.guideId || prefGuideMap[o.sourcePluginId || ""];
      if (typeof o.onGuideClick === "function" || gId || o.sourcePluginId === "zotero-taxonomy-triage@asstrole") {
        const gBtn = createGuideIconButton(doc, {
          compact: true,
          title: `Open ${docOpts.sourcePluginName} Multi-Tab Visual Guide`,
          onClick: () => {
            if (typeof o.onGuideClick === "function") {
              o.onGuideClick();
              return;
            }
            if (o.sourcePluginId === "zotero-taxonomy-triage@asstrole") {
              const winRef = doc.defaultView;
              const zRef = getZoteroRef(winRef);
              if (zRef && zRef.TaxonomyTriage && zRef.TaxonomyTriage.api && typeof zRef.TaxonomyTriage.api.showQuickStartGuide === "function") {
                zRef.TaxonomyTriage.api.showQuickStartGuide(winRef);
                return;
              }
              openStudioGuideDialog(doc, "research-radar");
              return;
            }
            if (gId) openStudioGuideDialog(doc, gId);
          },
        });
        cluster.insertBefore(gBtn, anchor);
      }
    }
    if (seal && !seal._aaPrefOrbBound) {
      seal._aaPrefOrbBound = true;
      if (seal.style) seal.style.cursor = "pointer";
      seal.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const winRef = doc.defaultView;
        const zRef = getZoteroRef(winRef);
        const mainWin = resolveMainZoteroCompartment(winRef, zRef);
        if (zRef && zRef.TaxonomyTriage && zRef.TaxonomyTriage.api && typeof zRef.TaxonomyTriage.api.openCommandCenterWindow === "function") {
          zRef.TaxonomyTriage.api.openCommandCenterWindow({ parentWin: mainWin || winRef, tab: "cockpit" });
          return;
        }
        openPipelineGuideDialog(doc, o.stageId || "l2", o.stageId || "overview");
      });
    }
    bindF4DoctorShortcut(doc, docOpts);
  }

  function createCopySheetsSvg(doc, size) {
    const SVG_NS = "http://www.w3.org/2000/svg";
    const px = String(size || 14);
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const r = doc.createElementNS(SVG_NS, "rect");
    r.setAttribute("x", "7");
    r.setAttribute("y", "6");
    r.setAttribute("width", "9.5");
    r.setAttribute("height", "11");
    r.setAttribute("rx", "2");
    r.setAttribute("fill", "currentColor");
    r.setAttribute("fill-opacity", "0.14");
    const p = doc.createElementNS(SVG_NS, "path");
    p.setAttribute("d", "M5 13.5 H4.2 A1.7 1.7 0 0 1 2.5 11.8 V4.2 A1.7 1.7 0 0 1 4.2 2.5 H10.8 A1.7 1.7 0 0 1 12.5 4.2 V5.2");
    const l1 = doc.createElementNS(SVG_NS, "line");
    l1.setAttribute("x1", "9.5"); l1.setAttribute("y1", "9.5"); l1.setAttribute("x2", "14"); l1.setAttribute("y2", "9.5");
    const l2 = doc.createElementNS(SVG_NS, "line");
    l2.setAttribute("x1", "9.5"); l2.setAttribute("y1", "12.5"); l2.setAttribute("x2", "13.2"); l2.setAttribute("y2", "12.5");
    svg.append(r, p, l1, l2);
    return svg;
  }

  function createBetaBadge(doc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const cls = ["aa-beta-badge"];
    if (o.extraClass) cls.push(o.extraClass);
    const btn = h(doc, "button", cls.join(" "), "BETA");
    btn.setAttribute("type", "button");
    const tip = o.title || "Public Beta — Early release under active refinement; please back up your library. Click to open Organon Suite Doctor (F4) for zero-friction issue reporting";
    btn.setAttribute("title", tip);
    btn.setAttribute("aria-label", tip);
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof o.onClick === "function") {
        o.onClick(ev);
        return;
      }
      openSuiteDoctorDialog(doc, Object.assign({ fromBetaBadge: true }, o));
    });
    return btn;
  }

  function openStudyChronicleGuideDialog(doc, initialTabId) {
    const core = getCore();
    if (!doc || !core || !Array.isArray(core.STUDY_CHRONICLE_GUIDE_TABS)) return null;
    const win = doc.defaultView;
    const existing = doc.getElementById("aa-zchron-guide-backdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc);

    const tabs = core.STUDY_CHRONICLE_GUIDE_TABS;
    let activeTabId = tabs.some((t) => t.id === initialTabId) ? initialTabId : tabs[0].id;

    const backdrop = h(doc, "div", "aa-zpipe-backdrop");
    backdrop.setAttribute("id", "aa-zchron-guide-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    const modal = h(doc, "div", "aa-zpipe-modal aa-zchron-guide-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Study Chronicle & Research Level Process Guide");
    backdrop.appendChild(modal);

    let unwatchChronTheme = () => {};
    const close = () => {
      unwatchChronTheme();
      if (win) win.removeEventListener("keydown", onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    };
    backdrop.__aaClose = close;
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        close();
      }
    };
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) close(); });
    if (win) win.addEventListener("keydown", onKey, true);

    const render = () => {
      const theme = detectTheme(doc);
      backdrop.setAttribute("data-aa-theme", theme);
      modal.textContent = "";

      const head = h(doc, "div", "aa-pipe-head aa-uhead is-modal");
      head.setAttribute("data-aa-tone", "triage");
      const logoCol = h(doc, "div", "aa-logo-stage-col aa-uhead-logo-col");
      const logo = h(doc, "div", "aa-pipe-logo aa-uhead-bento");
      if (typeof core.renderChronicleRailBentoSVG === "function") {
        appendSafeSvg(doc, logo, core.renderChronicleRailBentoSVG("chronicle", theme));
      }
      logoCol.appendChild(logo);
      appendStagePill(doc, logoCol, "l2", { micro: true });
      head.appendChild(logoCol);

      const copy = h(doc, "div", "aa-pipe-head-copy aa-uhead-stack");
      const titleRow = h(doc, "div", "aa-uhead-title-row");
      titleRow.appendChild(h(doc, "h2", "aa-pipe-title aa-uhead-title", "Study Chronicle & Level Process — Complete Guide"));
      copy.appendChild(titleRow);
      copy.appendChild(h(doc, "div", "aa-pipe-sub aa-uhead-sub", "Authoritative reference covering L0–L5 workflow memory, Inspect vs. Active mode, surgical .md sync, traffic lights, and Run History."));
      head.appendChild(copy);

      head.appendChild(createBetaBadge(doc, { stageId: "l2", sourcePluginName: "Study Chronicle Guide" }));
      head.appendChild(createCaptureCartButton(doc, { compact: true, stageId: "l2", sourcePluginName: "Study Chronicle Guide" }));
      head.appendChild(createDoctorIconButton(doc, { compact: true, skipCart: true, stageId: "l2", sourcePluginName: "Study Chronicle Guide" }));
      const orbSeal = h(doc, "button", "aa-sguide-orb-btn");
      orbSeal.setAttribute("type", "button");
      orbSeal.setAttribute("title", "Aporia Atelier — Open Interactive Research Pipeline Guide");
      orbSeal.setAttribute("aria-label", "Aporia Atelier — Open Interactive Research Pipeline Guide");
      appendSafeSvg(doc, orbSeal, renderAporiaEmblemSvg(theme, 24));
      orbSeal.addEventListener("click", () => {
        openPipelineGuideDialog(doc, "l2", "chronicle");
      });
      head.appendChild(orbSeal);
      const closeX = h(doc, "button", "aa-zpipe-close", "×");
      closeX.setAttribute("type", "button");
      closeX.addEventListener("click", close);
      head.appendChild(closeX);
      modal.appendChild(head);

      const tabBar = h(doc, "div", "aa-pipe-stepper");
      for (const t of tabs) {
        const btn = h(doc, "button", `aa-pipe-step-btn${t.id === activeTabId ? " is-active" : ""}`, t.label);
        btn.setAttribute("type", "button");
        btn.addEventListener("click", () => { activeTabId = t.id; render(); });
        tabBar.appendChild(btn);
      }
      modal.appendChild(tabBar);

      const cur = tabs.find((t) => t.id === activeTabId) || tabs[0];
      const body = h(doc, "div", "aa-pipe-body");
      const hero = h(doc, "div", "aa-chron-guide-hero");
      hero.appendChild(h(doc, "div", "aa-chron-guide-kicker", cur.kicker));
      hero.appendChild(h(doc, "h3", "aa-chron-guide-title", cur.title));
      hero.appendChild(h(doc, "p", "aa-chron-guide-summary", cur.summary));
      body.appendChild(hero);

      if (typeof core.renderChronicleGuideDiagramSVG === "function") {
        const diagBox = h(doc, "div", "aa-pipe-flow-wrap");
        appendSafeSvg(doc, diagBox, core.renderChronicleGuideDiagramSVG(cur.id, theme));
        body.appendChild(diagBox);
      }

      const secGrid = h(doc, "div", "aa-chron-guide-grid");
      for (const sec of cur.sections || []) {
        const card = h(doc, "div", "aa-chron-guide-card");
        card.appendChild(h(doc, "h4", "aa-chron-guide-card-h", sec.heading));
        const ul = h(doc, "ul", "aa-chron-guide-list");
        for (const b of sec.bullets || []) {
          ul.appendChild(h(doc, "li", "", b));
        }
        card.appendChild(ul);
        secGrid.appendChild(card);
      }
      body.appendChild(secGrid);

      if (cur.tip) {
        const tip = h(doc, "div", "aa-chron-guide-tip");
        tip.appendChild(h(doc, "strong", "", "Pro Tip: "));
        tip.appendChild(h(doc, "span", "", cur.tip));
        body.appendChild(tip);
      }
      modal.appendChild(body);

      const curIdx = tabs.findIndex((t) => t.id === activeTabId);
      const foot = h(doc, "div", "aa-pipe-footer");
      const prevBtn = h(doc, "button", "aa-pipe-nav-btn", "← Previous Page");
      prevBtn.setAttribute("type", "button");
      prevBtn.disabled = curIdx <= 0;
      prevBtn.addEventListener("click", () => { if (curIdx > 0) { activeTabId = tabs[curIdx - 1].id; render(); } });
      const nextBtn = h(doc, "button", "aa-pipe-nav-btn", "Next Page →");
      nextBtn.setAttribute("type", "button");
      nextBtn.disabled = curIdx >= tabs.length - 1;
      nextBtn.addEventListener("click", () => { if (curIdx < tabs.length - 1) { activeTabId = tabs[curIdx + 1].id; render(); } });
      const pageCounter = h(doc, "span", "aa-pipe-cell-muted", `Page ${curIdx + 1} of ${tabs.length}`);
      pageCounter.style.fontSize = "11.5px";
      const sp = h(doc, "div", "aa-pipe-footer-spacer");
      const okBtn = h(doc, "button", "aa-pipe-nav-btn is-primary", "Got it");
      okBtn.setAttribute("type", "button");
      okBtn.addEventListener("click", close);
      foot.append(prevBtn, nextBtn, pageCounter, sp, okBtn);
      modal.appendChild(foot);
    };

    render();
    mountTarget.appendChild(backdrop);
    unwatchChronTheme = bindOverlayThemeWatcher(doc, win, backdrop, () => render());
    return { close };
  }

  function createDoctorIconButton(doc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const cls = ["aa-doctor-icon-btn"];
    if (o.compact) cls.push("is-compact");
    if (o.extraClass) cls.push(o.extraClass);
    const btn = h(doc, "button", cls.join(" "));
    btn.setAttribute("type", "button");
    if (o.id) btn.setAttribute("id", o.id);
    const tip = o.title || "Organon Suite Doctor (F4) — Troubleshoot or report a privacy-scrubbed GitHub issue";
    btn.setAttribute("title", tip);
    btn.setAttribute("aria-label", tip);
    btn.appendChild(createDoctorIconSvg(doc, o.compact ? 13 : 14));
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const ctx = typeof o.getContext === "function" ? Object.assign({}, o, o.getContext() || {}) : o;
      openSuiteDoctorDialog(doc, ctx);
    });
    if (!o.skipCart) {
      const mountPairedCart = () => {
        try {
          if (!btn.parentNode) return;
          if (btn.parentNode.querySelector && btn.parentNode.querySelector(".aa-zcart-icon-btn")) return;
          const cartBtn = createCaptureCartButton(doc, o);
          btn.parentNode.insertBefore(cartBtn, btn);
        } catch (_) {}
      };
      if (typeof queueMicrotask === "function") queueMicrotask(mountPairedCart);
      else setTimeout(mountPairedCart, 0);
    }
    return btn;
  }

  function createGuideIconSvg(doc, size) {
    const SVG_NS = "http://www.w3.org/2000/svg";
    const px = String(size || 13);
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("aria-hidden", "true");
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
    return svg;
  }

  function createGuideIconButton(doc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const cls = ["aa-guide-icon-btn"];
    if (o.compact) cls.push("is-compact");
    if (o.active) cls.push("is-active");
    if (o.extraClass) cls.push(o.extraClass);
    const btn = h(doc, "button", cls.join(" "));
    btn.setAttribute("type", "button");
    if (o.id) btn.setAttribute("id", o.id);
    if (o.title) {
      btn.setAttribute("title", o.title);
      btn.setAttribute("aria-label", o.title);
    }
    btn.appendChild(createGuideIconSvg(doc, o.compact ? 13 : 14));
    if (typeof o.onClick === "function") btn.addEventListener("click", o.onClick);
    return btn;
  }

  // ── Shared Zotero Study Chronicle Runtime & Live L0..L5 Collector ──────────

  function collectZoteroLiveLevelReport(z, core, levelCode) {
    if (typeof core === "string" && levelCode === undefined) {
      levelCode = core;
      core = null;
    }
    const c = core || getCore();
    if (!c) return null;
    const spec = c.getChronicleLevelSpec(levelCode);
    const reg = z && z.ResearcherSuiteRegistry;
    const bareId = String(spec.zoteroPluginId || "").replace(/@asstrole$/i, "");
    const regPlug =
      reg && typeof reg.getPlugin === "function"
        ? reg.getPlugin(spec.zoteroPluginId) || (bareId ? reg.getPlugin(bareId) : null)
        : null;
    if (regPlug && typeof regPlug.getChronicleLevelReport === "function") {
      try {
        const rep = regPlug.getChronicleLevelReport();
        if (rep && typeof rep === "object" && typeof rep.then !== "function") {
          const hasRunVal = rep.hasRun !== undefined ? Boolean(rep.hasRun) : Boolean(rep.hasActivity);
          return c.normalizeChronicleLevelReport(
            Object.assign({ levelCode: spec.code, platform: "zotero" }, rep, { hasRun: hasRunVal }),
            spec.code
          );
        }
      } catch (_) {}
    }

    const nowIso = new Date().toISOString();
    if (spec.code === "L0" && z && z.LibrarySentinel) {
      const cached = typeof z.LibrarySentinel.getCachedAuditItems === "function" ? z.LibrarySentinel.getCachedAuditItems() : [];
      const hasActivity = Array.isArray(cached) && cached.length > 0;
      return c.normalizeChronicleLevelReport({
        levelCode: "L0",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-library-sentinel@asstrole",
        pluginName: "Library Sentinel (Zotero)",
        platform: "zotero",
        headline: hasActivity
          ? `${cached.length} Zotero library item(s) audited by Library Sentinel`
          : "Zotero Library Sentinel installed — run hygiene scan to record L0",
        metrics: hasActivity ? { libraryItems: cached.length, sentinelActive: true } : {},
      }, "L0");
    }
    if (spec.code === "L1" && z && z.TaxonomyNotetaker) {
      const hasActivity = Boolean(z.TaxonomyNotetaker._lastRunAt || z.TaxonomyNotetaker.lastCodedCount > 0);
      return c.normalizeChronicleLevelReport({
        levelCode: "L1",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-taxonomy-notetaker@asstrole",
        pluginName: "Taxonomy Note-Taker (Zotero)",
        platform: "zotero",
        headline: hasActivity ? "Zotero 9-slot PDF annotation & subcode coding recorded" : "No Zotero Note-Taker coding run recorded yet",
        metrics: hasActivity ? { notetakerActive: true } : {},
      }, "L1");
    }
    if (spec.code === "L2" && z && z.TaxonomyTriage) {
      let profs = [];
      let tax = null;
      try {
        if (z.TaxonomyTriage.api) {
          if (typeof z.TaxonomyTriage.api.getResearchProfiles === "function") profs = z.TaxonomyTriage.api.getResearchProfiles() || [];
          if (typeof z.TaxonomyTriage.api.resolveTaxonomy === "function") tax = z.TaxonomyTriage.api.resolveTaxonomy();
        }
      } catch (_) {}
      const activeProfs = profs.filter((p) => p && p.enabled !== false);
      const hasActivity = activeProfs.length > 0;
      return c.normalizeChronicleLevelReport({
        levelCode: "L2",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-taxonomy-triage@asstrole",
        pluginName: "Taxonomy Triage & Command Center (Zotero)",
        platform: "zotero",
        headline: `${activeProfs.length} armed Zotero objectives · ${(tax && tax.slots && tax.slots.length) || 9}-slot palette`,
        metrics: hasActivity
          ? {
              armedObjectives: activeProfs.length,
              activeColorSlots: (tax && tax.slots && tax.slots.filter((s) => s && s.enabled !== false).length) || 9,
            }
          : {},
        rehydration: {
          paletteName: (tax && tax.name) || "",
          paletteSlots: (tax && tax.slots) || [],
          objectiveIds: activeProfs.map((p) => p.id).filter(Boolean),
          objectiveNames: activeProfs.map((p) => p.name).filter(Boolean),
        },
      }, "L2");
    }
    if (spec.code === "L1.5" && z && z.QualitativeStudio) {
      if (typeof z.QualitativeStudio.getChronicleLevelReport === "function") {
        try {
          const qRep = z.QualitativeStudio.getChronicleLevelReport();
          if (qRep && typeof qRep === "object" && typeof qRep.then !== "function") {
            const hasRunVal = qRep.hasRun !== undefined ? Boolean(qRep.hasRun) : Boolean(qRep.hasActivity);
            return c.normalizeChronicleLevelReport(
              Object.assign({ levelCode: "L1.5", platform: "zotero" }, qRep, { hasRun: hasRunVal }),
              "L1.5"
            );
          }
        } catch (_) {}
      }
      const idx = z.QualitativeStudio._lastIndex || {};
      const codeCount = Array.isArray(idx.codes) ? idx.codes.length : 0;
      const segCount = Array.isArray(idx.segments) ? idx.segments.length : 0;
      const hasActivity = Boolean(z.QualitativeStudio._lastRunAt || codeCount > 0 || segCount > 0);
      return c.normalizeChronicleLevelReport({
        levelCode: "L1.5",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-qualitative-studio@asstrole",
        pluginName: "Qualitative Studio (Zotero)",
        platform: "zotero",
        headline: hasActivity
          ? `${codeCount} hierarchical code(s) · ${segCount} segment(s) in Zotero Qualitative Studio`
          : "Zotero Qualitative Studio installed — open studio to index #codes & transcripts",
        metrics: hasActivity ? { codebookCodes: codeCount, codedSegments: segCount } : {},
      }, "L1.5");
    }
    if (spec.code === "L3" && z && z.TaxonomyConstellation) {
      const g = z.TaxonomyConstellation._lastGraph || {};
      const nCount = Array.isArray(g.nodes) ? g.nodes.length : 0;
      const hasActivity = nCount > 0;
      return c.normalizeChronicleLevelReport({
        levelCode: "L3",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-taxonomy-constellation@asstrole",
        pluginName: "Taxonomy Constellation (Zotero)",
        platform: "zotero",
        headline: hasActivity ? `${nCount} Zotero Constellation nodes mapped` : "No Zotero Constellation synthesis run recorded yet",
        metrics: hasActivity ? { graphNodes: nCount } : {},
      }, "L3");
    }
    if (spec.code === "L3.5" && z && z.EvidenceLoom) {
      if (typeof z.EvidenceLoom.getChronicleLevelReport === "function") {
        try {
          const lRep = z.EvidenceLoom.getChronicleLevelReport();
          if (lRep && typeof lRep === "object" && typeof lRep.then !== "function") {
            const hasRunVal = lRep.hasRun !== undefined ? Boolean(lRep.hasRun) : Boolean(lRep.hasActivity);
            return c.normalizeChronicleLevelReport(
              Object.assign({ levelCode: "L3.5", platform: "zotero" }, lRep, { hasRun: hasRunVal }),
              "L3.5"
            );
          }
        } catch (_) {}
      }
      const st = z.EvidenceLoom._lastOutlineStats || {};
      const secCount = Number(st.sectionCount) || 0;
      const cardCount = Number(st.cardCount) || 0;
      const hasActivity = Boolean(z.EvidenceLoom._lastRunAt || secCount > 0 || cardCount > 0);
      return c.normalizeChronicleLevelReport({
        levelCode: "L3.5",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-evidence-loom@asstrole",
        pluginName: "Evidence Loom (Zotero)",
        platform: "zotero",
        headline: hasActivity
          ? `${secCount} manuscript section(s) · ${cardCount} evidence card(s) woven in Zotero`
          : "Zotero Evidence Loom installed — harvest or weave cards to record L3.5",
        metrics: hasActivity ? { outlineSections: secCount, evidenceCards: cardCount } : {},
      }, "L3.5");
    }
    if (spec.code === "L4" && z && z.CitationProvenance) {
      const aud = z.CitationProvenance._lastAuditSummary || null;
      const hasActivity = Boolean(aud);
      return c.normalizeChronicleLevelReport({
        levelCode: "L4",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-citation-provenance@asstrole",
        pluginName: "Citation Provenance (Zotero)",
        platform: "zotero",
        headline: aud ? `Integrity Score ${aud.score}/100` : "No Zotero Citation Provenance audit recorded yet",
        metrics: aud ? { integrityScore: aud.score } : {},
      }, "L4");
    }
    if (spec.code === "L5" && z && z.AtelierOrganon) {
      const hasActivity = Boolean(z.AtelierOrganon._lastRunAt);
      return c.normalizeChronicleLevelReport({
        levelCode: "L5",
        hasRun: hasActivity,
        runAt: hasActivity ? nowIso : "",
        pluginId: "zotero-atelier-organon@asstrole",
        pluginName: "Atelier Organon (Zotero)",
        platform: "zotero",
        headline: hasActivity ? "Zotero Atelier Organon synthesis recorded" : "No Zotero Atelier Organon run recorded yet",
        metrics: hasActivity ? { organonActive: true } : {},
      }, "L5");
    }
    return c.normalizeChronicleLevelReport({ levelCode: spec.code, hasRun: false, platform: "zotero" }, spec.code);
  }

  function getZoteroChronicleRuntime(zRef, coreRef) {
    const z = zRef || (typeof Zotero !== "undefined" ? Zotero : null);
    const boot = getBootstrapSingleton(null, _selfApiRef);
    if (boot && typeof boot.getZoteroChronicleRuntime === "function") {
      return boot.getZoteroChronicleRuntime(z, coreRef);
    }
    const core = coreRef || getCore();
    let prevInMemoryStore = null;
    if (
      z &&
      z.AporiaStudyChronicle &&
      !isDeadObj(z.AporiaStudyChronicle) &&
      !isClosedWinGlobal(z.AporiaStudyChronicle) &&
      z.AporiaStudyChronicle._schema === "aa-zotero-chronicle-rt-v1"
    ) {
      if ((Number(z.AporiaStudyChronicle._rev) || 0) >= 2 && typeof z.AporiaStudyChronicle.subscribe === "function") {
        return z.AporiaStudyChronicle;
      }
      try {
        if (typeof z.AporiaStudyChronicle.getStore === "function") {
          prevInMemoryStore = z.AporiaStudyChronicle.getStore();
        }
      } catch (_) {}
    }

    const resolveIoUtils = () => {
      if (typeof IOUtils !== "undefined" && IOUtils) return IOUtils;
      const mw = resolveMainZoteroCompartment(null, z);
      return (mw && mw.IOUtils) || null;
    };
    const resolvePathUtils = () => {
      if (typeof PathUtils !== "undefined" && PathUtils) return PathUtils;
      const mw = resolveMainZoteroCompartment(null, z);
      return (mw && mw.PathUtils) || null;
    };

    let store = prevInMemoryStore ? core.normalizeChronicleStore(prevInMemoryStore) : core.createEmptyChronicleStore();
    let loaded = false;
    let loadPromise = null;
    let writeChain = Promise.resolve();
    const subscribers = new Set();
    const notifySubscribers = () => {
      for (const fn of Array.from(subscribers)) {
        if (!fn || isDeadObj(fn) || isClosedWinGlobal(fn)) {
          subscribers.delete(fn);
          continue;
        }
        try {
          fn(store.studies[store.activeStudyId] || Object.values(store.studies)[0] || null, store);
        } catch (err) {
          if (/dead object/i.test(String((err && err.message) || err || "")) || isDeadObj(fn)) {
            subscribers.delete(fn);
          }
        }
      }
    };
    const enqueueWrite = (fn) => {
      const next = writeChain.then(fn, fn);
      writeChain = next.catch(() => {});
      return next;
    };

    const getStoreFilePath = () => {
      try {
        const pu = resolvePathUtils();
        if (z && z.DataDirectory && z.DataDirectory.dir && pu && pu.join) {
          return pu.join(z.DataDirectory.dir, "aporia-study-chronicle.json");
        }
      } catch (_) {}
      return "";
    };

    const scrubLegacyZeroActivity = (targetStore) => {
      if (!targetStore || !targetStore.studies || typeof core.isZeroActivityLegacyReport !== "function") return false;
      let cleaned = false;
      for (const st of Object.values(targetStore.studies)) {
        if (!st || !st.levels) continue;
        for (const sp of core.CHRONICLE_LEVEL_SPECS) {
          const lv = st.levels[sp.code];
          if (lv && core.isZeroActivityLegacyReport(lv)) {
            st.levels[sp.code] = core.normalizeChronicleLevelReport({ levelCode: sp.code, hasRun: false, platform: "zotero" }, sp.code);
            cleaned = true;
          }
        }
      }
      return cleaned;
    };

    const ensureLoaded = () => {
      if (loaded) return Promise.resolve(store);
      if (!loadPromise) {
        loadPromise = (async () => {
          try {
            const fp = getStoreFilePath();
            const iou = resolveIoUtils();
            if (fp && iou && iou.exists && (await iou.exists(fp))) {
              const raw = await iou.readUTF8(fp);
              if (raw) store = core.normalizeChronicleStore(JSON.parse(raw));
            } else if (z && z.Prefs && typeof z.Prefs.get === "function") {
              const rawPref = z.Prefs.get("extensions.taxonomy-triage.studyChronicleStore", true);
              if (rawPref) store = core.normalizeChronicleStore(JSON.parse(String(rawPref)));
            }
            if (scrubLegacyZeroActivity(store)) {
              void persistStore();
            }
          } catch (_) {}
          loaded = true;
          notifySubscribers();
          return store;
        })();
      }
      return loadPromise;
    };

    const persistStore = () =>
      enqueueWrite(async () => {
        try {
          const fp = getStoreFilePath();
          const iou = resolveIoUtils();
          const json = JSON.stringify(store, null, 2);
          if (fp && iou && iou.writeUTF8) {
            await iou.writeUTF8(fp, json);
          } else if (z && z.Prefs && typeof z.Prefs.get === "function" && typeof z.Prefs.set === "function") {
            z.Prefs.set("extensions.taxonomy-triage.studyChronicleStore", json, true);
          }
        } catch (_) {}
        notifySubscribers();
      });

    const evaluateSentinel = (chron, isAct) => {
      try {
        const sCore = (z && z.LibrarySentinel && (z.LibrarySentinel.core || z.LibrarySentinel.SentinelCore)) ||
          (typeof globalThis !== "undefined" && globalThis.SentinelCore);
        const items = z && z.LibrarySentinel && typeof z.LibrarySentinel.getCachedAuditItems === "function"
          ? z.LibrarySentinel.getCachedAuditItems()
          : [];
        if (sCore && typeof sCore.evaluateStudyChronicleStaleness === "function" && items.length > 0) {
          return sCore.evaluateStudyChronicleStaleness(chron, items, {
            mode: store.settings.sentinelStaleMode,
            isActiveStudy: isAct,
          });
        }
      } catch (_) {}
      return null;
    };

    const rt = {
      _schema: "aa-zotero-chronicle-rt-v1",
      _rev: 2,
      core,
      ensureLoaded,
      subscribe: (fn) => {
        if (typeof fn !== "function") return () => {};
        subscribers.add(fn);
        return () => {
          subscribers.delete(fn);
        };
      },
      renameStudy: async (nextRawName, targetStudyId) => {
        await ensureLoaded();
        const tid = targetStudyId || store.activeStudyId;
        const chron = store.studies[tid] || rt.getActiveChronicle();
        if (!chron) return null;
        const cleanName = core.sanitizeChronicleStudyName(nextRawName || chron.studyName);
        const nextNames = core.buildChronicleFilenames(cleanName, store.settings.chronicleVaultFolder);
        chron.studyName = cleanName;
        chron.vaultChroniclePath = nextNames.overallPath;
        chron.updatedAt = new Date().toISOString();
        if (Array.isArray(store.runHistory)) {
          for (const r of store.runHistory) {
            if (r && r.studyId === chron.studyId) r.studyName = cleanName;
          }
        }
        await persistStore();
        return chron;
      },
      getStore: () => store,
      updateSettings: async (patch) => {
        await ensureLoaded();
        store.settings = core.normalizeChronicleSettings(Object.assign({}, store.settings, patch || {}));
        await persistStore();
        return store.settings;
      },
      isInspecting: () => Boolean(store.inspectingMode && store.inspectingStudyId && store.studies[store.inspectingStudyId]),
      getActiveChronicle: () => store.studies[store.activeStudyId] || Object.values(store.studies)[0],
      getDisplayedChronicle: () => {
        if (store.inspectingMode && store.inspectingStudyId && store.studies[store.inspectingStudyId]) {
          return store.studies[store.inspectingStudyId];
        }
        return store.studies[store.activeStudyId] || Object.values(store.studies)[0];
      },
      getTrafficLights: (targetChron) => {
        const chron = targetChron || rt.getDisplayedChronicle();
        const isAct = chron.studyId === store.activeStudyId && !rt.isInspecting();
        const sentinelReport = evaluateSentinel(chron, isAct);
        return core.computeChronicleTrafficLights(chron, {
          sentinelReport,
          sentinelStaleMode: store.settings.sentinelStaleMode,
          isActiveStudy: isAct,
        });
      },
      createNewStudy: async (studyName, makeActive) => {
        await ensureLoaded();
        const chron = core.createEmptyStudyChronicle(studyName, { folder: store.settings.chronicleVaultFolder });
        store.studies[chron.studyId] = chron;
        if (makeActive !== false) {
          store.activeStudyId = chron.studyId;
          store.inspectingMode = false;
          store.inspectingStudyId = "";
        } else {
          store.inspectingStudyId = chron.studyId;
          store.inspectingMode = true;
        }
        await persistStore();
        return chron;
      },
      selectForInspect: async (studyId) => {
        await ensureLoaded();
        if (!store.studies[studyId]) return null;
        if (studyId === store.activeStudyId) {
          store.inspectingMode = false;
          store.inspectingStudyId = "";
        } else {
          store.inspectingStudyId = studyId;
          store.inspectingMode = true;
        }
        await persistStore();
        return rt.getDisplayedChronicle();
      },
      recordLevelReport: async (levelReport, opts) => {
        await ensureLoaded();
        const rec = core.recordChronicleRunToStore(store, levelReport, opts);
        store = rec.store;
        await persistStore();
        return rec;
      },
      captureAndSaveLevel: async (levelCode) => {
        await ensureLoaded();
        const rep = collectZoteroLiveLevelReport(z, core, levelCode);
        rep.hasRun = true;
        return await rt.recordLevelReport(rep, { forceRecord: true });
      },
      captureAllInstalledLevels: async () => {
        await ensureLoaded();
        let capturedCount = 0;
        const activeBefore = rt.getActiveChronicle();
        for (const sp of core.CHRONICLE_LEVEL_SPECS) {
          const rep = collectZoteroLiveLevelReport(z, core, sp.code);
          if (rep && rep.hasRun) {
            const rec = core.recordChronicleRunToStore(store, rep, { forceRecord: true });
            store = rec.store;
            capturedCount++;
          } else if (
            activeBefore &&
            activeBefore.levels &&
            activeBefore.levels[sp.code] &&
            typeof core.isZeroActivityLegacyReport === "function" &&
            core.isZeroActivityLegacyReport(activeBefore.levels[sp.code])
          ) {
            activeBefore.levels[sp.code] = core.normalizeChronicleLevelReport({ levelCode: sp.code, hasRun: false, platform: "zotero" }, sp.code);
          }
        }
        await persistStore();
        return { capturedCount, chronicle: rt.getActiveChronicle() };
      },
      importMarkdownText: async (markdownText, opts) => {
        await ensureLoaded();
        const res = core.importChronicleToStore(store, markdownText, opts);
        if (res.ok) {
          store = res.store;
          await persistStore();
        }
        return res;
      },
      activateStudyOrLevels: async (studyId, levelCodes, currentWorkspaceSnapshot) => {
        await ensureLoaded();
        const res = core.planChronicleActivation(store, studyId || rt.getDisplayedChronicle().studyId, {
          levelCodes,
          currentWorkspaceSnapshot: currentWorkspaceSnapshot || null,
        });
        if (res.ok) {
          store = res.store;
          await persistStore();
          if (z && z.ResearcherSuiteRegistry) {
            z.ResearcherSuiteRegistry.activeStudyChronicle = res.activationPayload;
          }
        }
        return res;
      },
      undoLastActivation: async () => {
        await ensureLoaded();
        const res = core.undoLastChronicleActivation(store);
        if (res.ok) {
          store = res.store;
          await persistStore();
        }
        return res;
      },
      togglePinRun: async (runId) => {
        await ensureLoaded();
        const res = core.togglePinChronicleRun(store, runId);
        store = res.store;
        await persistStore();
        return res;
      },
      handleIncomingCrossAppSync: async (remoteChronicle, remoteEnabled) => {
        await ensureLoaded();
        if (!store.settings.chronicleCrossAppSync || remoteEnabled === false) {
          return {
            ok: true,
            merged: false,
            crossAppSyncEnabled: store.settings.chronicleCrossAppSync,
            reason: "cross-app-sync-disabled",
            chronicle: null,
          };
        }
        const remNorm = remoteChronicle && typeof remoteChronicle === "object" ? core.normalizeStudyChronicle(remoteChronicle) : null;
        if (!remNorm || !remNorm.studyId) {
          return {
            ok: true,
            merged: false,
            crossAppSyncEnabled: store.settings.chronicleCrossAppSync,
            reason: "no-remote-chronicle",
            chronicle: null,
          };
        }
        const curActive = rt.getActiveChronicle();
        const curRunCount = Object.values((curActive && curActive.levels) || {}).filter((lv) => lv && lv.hasRun).length;
        const hasOwnStudy = Object.prototype.hasOwnProperty.call(store.studies, remNorm.studyId);
        let targetLocal = hasOwnStudy
          ? store.studies[remNorm.studyId]
          : core.createEmptyStudyChronicle(remNorm.studyName, { studyId: remNorm.studyId });
        const merged = core.mergeCrossAppChronicles(targetLocal, remNorm, {
          localSyncEnabled: store.settings.chronicleCrossAppSync,
          remoteSyncEnabled: remoteEnabled !== false,
          requireSameStudyId: true,
        });
        if (!hasOwnStudy) {
          store.studies[remNorm.studyId] = merged.chronicle;
          if (curActive && curActive.studyId === "active-research-study" && curRunCount === 0) {
            store.activeStudyId = remNorm.studyId;
          }
          await persistStore();
        } else if (merged.merged) {
          store.studies[merged.chronicle.studyId] = merged.chronicle;
          await persistStore();
        }
        return {
          ok: true,
          merged: merged.merged,
          updatedLevels: merged.updatedLevels,
          reason: !hasOwnStudy ? "stored-isolated-study" : merged.reason,
          crossAppSyncEnabled: store.settings.chronicleCrossAppSync,
          chronicle: merged.chronicle,
        };
      },
    };

    if (z) z.AporiaStudyChronicle = rt;
    void ensureLoaded();
    return rt;
  }

  function appendStudyChronicleButton(doc, parent, stageId, opts) {
    const core = getCore();
    if (!doc || !parent || !core) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const spec = core.getChronicleLevelSpec(stageId);
    const stage = core.getPipelineStageById(spec.stageId);
    const isLight = detectTheme(doc) === "light";
    const btn = h(doc, "button", `aa-stage-pill${o.compact ? " is-compact" : ""}`);
    btn.setAttribute("type", "button");
    applyStagePillColors(btn, stage, isLight);
    btn.appendChild(h(doc, "span", "", o.iconOnly ? "📜" : `📜 ${spec.code} Chronicle`));
    const tip = `Study Chronicle (${spec.code}) — Inspect run memory, copy ${spec.code}.md or Overall Chronicle, and view project status lights`;
    btn.setAttribute("title", tip);
    btn.setAttribute("aria-label", tip);
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      openPipelineGuideDialog(doc, spec.stageId, "chronicle");
    });
    parent.appendChild(btn);
    return btn;
  }

  function appendZoteroGuideRichText(doc, parent, rawText) {
    const core = getCore();
    if (!doc || !parent) return;
    const tokens = core && typeof core.tokenizeGuideRichText === "function"
      ? core.tokenizeGuideRichText(rawText)
      : [{ type: "text", value: String(rawText == null ? "" : rawText) }];
    for (const tok of tokens) {
      if (!tok || !tok.value) continue;
      if (tok.type === "kbd") {
        parent.appendChild(h(doc, "kbd", "aa-sguide-kbd", tok.value));
      } else if (tok.type === "code") {
        parent.appendChild(h(doc, "code", "aa-sguide-code", tok.value));
      } else if (tok.type === "strong") {
        parent.appendChild(h(doc, "strong", "", tok.value));
      } else if (typeof doc.createTextNode === "function") {
        parent.appendChild(doc.createTextNode(tok.value));
      } else {
        parent.appendChild(h(doc, "span", "", tok.value));
      }
    }
  }

  function normalizeZoteroStudioGuideCards(curTab) {
    if (!curTab) return [];
    if (Array.isArray(curTab.cards) && curTab.cards.length) {
      return curTab.cards.map((c, idx) => ({
        num: c.num != null ? c.num : idx + 1,
        heading: c.heading || c.title || `Step ${idx + 1}`,
        body: c.body || c.detail || "",
        bullets: Array.isArray(c.bullets) ? c.bullets : [],
      }));
    }
    if (Array.isArray(curTab.steps) && curTab.steps.length) {
      return curTab.steps.map((s, idx) => ({
        num: s.num != null ? s.num : idx + 1,
        heading: s.title || s.heading || `Step ${idx + 1}`,
        body: s.detail || s.body || "",
        bullets: Array.isArray(s.bullets) ? s.bullets : [],
      }));
    }
    if (Array.isArray(curTab.sections) && curTab.sections.length) {
      return curTab.sections.map((sec, idx) => ({
        num: idx + 1,
        heading: sec.heading || sec.title || `Section ${idx + 1}`,
        body: sec.body || "",
        bullets: Array.isArray(sec.bullets) ? sec.bullets : [],
      }));
    }
    return [];
  }

  function openStudioGuideDialog(doc, guideIdOrSpec, opts) {
    const core = getCore();
    if (!doc || !core) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const spec = typeof guideIdOrSpec === "string"
      ? core.getStudioGuideSpec(guideIdOrSpec)
      : (guideIdOrSpec || core.getStudioGuideSpec("library-sentinel"));
    if (!spec || !Array.isArray(spec.tabs) || !spec.tabs.length) return null;

    const win = doc.defaultView;
    const existing = doc.getElementById("aa-zsguide-backdrop");
    if (existing && existing.parentNode) {
      if (typeof existing.__aaClose === "function") existing.__aaClose();
      else existing.parentNode.removeChild(existing);
    }
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc, o);

    const tabs = spec.tabs;
    const initialResolved = typeof core.resolveStudioGuideTab === "function"
      ? core.resolveStudioGuideTab(spec, o.initialTab)
      : tabs[0];
    let activeTabId = (initialResolved && initialResolved.id) || tabs[0].id;

    const backdrop = h(doc, "div", "aa-zpipe-backdrop aa-zsguide-backdrop");
    backdrop.setAttribute("id", "aa-zsguide-backdrop");
    backdrop.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    const modal = h(doc, "div", "aa-zpipe-modal aa-sguide-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", o.titleOverride || spec.title);
    backdrop.appendChild(modal);

    let unwatchStudioGuideTheme = () => {};
    const close = () => {
      unwatchStudioGuideTheme();
      if (win) win.removeEventListener("keydown", onKey, true);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      if (typeof o.onClose === "function") {
        try { o.onClose(); } catch (_) {}
      }
    };
    backdrop.__aaClose = close;

    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== backdrop) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        close();
      }
    };
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) close(); });
    if (win) win.addEventListener("keydown", onKey, true);

    const setTab = (tabId) => {
      const resolved = typeof core.resolveStudioGuideTab === "function"
        ? core.resolveStudioGuideTab(spec, tabId)
        : tabs.find((t) => t.id === tabId);
      if (resolved && resolved.id) {
        activeTabId = resolved.id;
        render();
      }
    };

    const render = () => {
      const theme = detectTheme(doc);
      const isLight = theme === "light";
      backdrop.setAttribute("data-aa-theme", theme);
      modal.textContent = "";

      const curIdx = Math.max(0, tabs.findIndex((t) => t.id === activeTabId));
      const curTab = tabs[curIdx] || tabs[0];
      activeTabId = curTab.id;
      const tabAccent = isLight
        ? (curTab.dotColorLight || spec.accentLight || "#6d28d9")
        : (curTab.dotColorDark || spec.accentDark || "#a78bfa");

      // Row 1 Unified Branded Header: [76x46 Bento Logo + Micro Stage Pill Underneath] + [ALL-CAPS Colored Title + Subtitle] + [ALPHA/BETA] [Cart] [Doctor] [Orb] [x]
      const head = h(doc, "div", "aa-pipe-head aa-sguide-head aa-uhead is-modal");
      const guideTone = core && typeof core.resolveHeaderTone === "function"
        ? core.resolveHeaderTone(spec.id || spec.stageId)
        : "aporia";
      head.setAttribute("data-aa-tone", guideTone);
      const logoCol = h(doc, "div", "aa-logo-stage-col aa-uhead-logo-col");
      const logo = h(doc, "div", "aa-pipe-logo aa-sguide-logo aa-uhead-bento");
      const bentoSvg = typeof spec.customBentoSvg === "function"
        ? spec.customBentoSvg(theme)
        : (typeof core.renderStudioGuideBentoLogoSVG === "function"
          ? core.renderStudioGuideBentoLogoSVG(spec.id, theme)
          : core.renderPipelineHeaderBentoSVG(theme));
      appendSafeSvg(doc, logo, bentoSvg);
      logoCol.appendChild(logo);
      if (spec.stageId) {
        appendStagePill(doc, logoCol, spec.stageId, { micro: true });
      }
      head.appendChild(logoCol);

      const copy = h(doc, "div", "aa-pipe-head-copy aa-uhead-stack");
      const titleRow = h(doc, "div", "aa-sguide-title-row aa-uhead-title-row");
      titleRow.appendChild(h(doc, "h2", "aa-pipe-title aa-uhead-title", o.titleOverride || spec.title));
      copy.appendChild(titleRow);
      copy.appendChild(h(doc, "div", "aa-pipe-sub aa-uhead-sub", o.subtitleOverride || spec.subtitle || ""));
      head.appendChild(copy);

      const docOpts = {
        compact: true,
        skipCart: true,
        stageId: spec.stageId || "l2",
        sourcePluginId: o.sourcePluginId || spec.zoteroPluginId || spec.pluginId || "",
        sourcePluginName: o.sourcePluginName || spec.pluginName || spec.title,
      };
      head.appendChild(createBetaBadge(doc, docOpts));
      head.appendChild(createCaptureCartButton(doc, docOpts));
      head.appendChild(createDoctorIconButton(doc, docOpts));
      const orbBtn = h(doc, "button", "aa-sguide-orb-btn");
      orbBtn.setAttribute("type", "button");
      orbBtn.setAttribute("title", "Aporia Atelier — Open Interactive Research Pipeline Guide");
      orbBtn.setAttribute("aria-label", "Aporia Atelier — Open Interactive Research Pipeline Guide");
      appendSafeSvg(doc, orbBtn, renderAporiaEmblemSvg(theme, 24));
      orbBtn.addEventListener("click", () => {
        openPipelineGuideDialog(doc, spec.stageId || "l2", spec.stageId || "overview");
      });
      head.appendChild(orbBtn);

      const closeX = h(doc, "button", "aa-zpipe-close", "×");
      closeX.setAttribute("type", "button");
      closeX.setAttribute("aria-label", "Close guide");
      closeX.addEventListener("click", close);
      head.appendChild(closeX);
      modal.appendChild(head);

      // Multi-Tab Colored-Dot Stepper Bar
      const tabBar = h(doc, "div", "aa-pipe-stepper aa-sguide-tabs");
      tabBar.setAttribute("role", "tablist");
      for (let i = 0; i < tabs.length; i++) {
        const t = tabs[i];
        const isAct = t.id === curTab.id;
        const tColor = isLight
          ? (t.dotColorLight || spec.accentLight || "#6d28d9")
          : (t.dotColorDark || spec.accentDark || "#a78bfa");
        const btn = h(doc, "button", `aa-pipe-step-btn aa-sguide-tab-btn${isAct ? " is-active" : ""}`);
        btn.setAttribute("type", "button");
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", isAct ? "true" : "false");
        btn.setAttribute("tabindex", isAct ? "0" : "-1");
        btn.setAttribute("data-tab-id", t.id);
        setCssVar(btn, "--aa-step-c", tColor);
        const dot = h(doc, "span", "aa-pipe-step-dot");
        setCssVar(dot, "--aa-step-c", tColor);
        btn.appendChild(dot);
        btn.appendChild(h(doc, "span", "", t.label));
        btn.addEventListener("click", () => { activeTabId = t.id; render(); });
        btn.addEventListener("keydown", (ev) => {
          let nextI = -1;
          if (ev.key === "ArrowRight") nextI = (i + 1) % tabs.length;
          else if (ev.key === "ArrowLeft") nextI = (i - 1 + tabs.length) % tabs.length;
          else if (ev.key === "Home") nextI = 0;
          else if (ev.key === "End") nextI = tabs.length - 1;
          if (nextI >= 0) {
            ev.preventDefault();
            activeTabId = tabs[nextI].id;
            render();
            const newBtns = modal.querySelectorAll(".aa-sguide-tab-btn");
            if (newBtns[nextI] && typeof newBtns[nextI].focus === "function") newBtns[nextI].focus();
          }
        });
        tabBar.appendChild(btn);
      }
      modal.appendChild(tabBar);

      const ctx = {
        doc,
        win,
        spec,
        activeTab: curTab,
        activeIndex: curIdx,
        theme,
        isLight,
        close,
        setTab,
      };

      if (typeof o.renderTopStrip === "function") {
        const stripHost = h(doc, "div", "aa-sguide-top-strip");
        o.renderTopStrip(stripHost, ctx);
        modal.appendChild(stripHost);
      }

      // Scrollable Tab Page Body
      const body = h(doc, "div", "aa-pipe-body aa-sguide-body");
      body.setAttribute("role", "tabpanel");
      setCssVar(body, "--aa-sguide-c", tabAccent);

      const hero = h(doc, "div", "aa-pipe-detail-hero aa-sguide-hero");
      setCssVar(hero, "--aa-stage-c", tabAccent);
      const kickerRow = h(doc, "div", "aa-sguide-kicker-row");
      if (curTab.kicker) {
        const k = h(doc, "span", "aa-sguide-kicker", curTab.kicker);
        setCssVar(k, "--aa-sguide-c", tabAccent);
        kickerRow.appendChild(k);
      }
      if (curTab.badge) {
        const b = h(doc, "span", "aa-sguide-badge", curTab.badge);
        setCssVar(b, "--aa-sguide-c", tabAccent);
        kickerRow.appendChild(b);
      }
      hero.appendChild(kickerRow);
      const heroTitleEl = h(doc, "h3", "aa-pipe-detail-title aa-sguide-hero-title");
      appendZoteroGuideRichText(doc, heroTitleEl, curTab.title);
      hero.appendChild(heroTitleEl);
      if (curTab.summary) {
        const sumEl = h(doc, "div", "aa-pipe-detail-tag aa-sguide-summary");
        appendZoteroGuideRichText(doc, sumEl, curTab.summary);
        hero.appendChild(sumEl);
      }
      body.appendChild(hero);

      const svgMarkup = typeof spec.customTabSvg === "function"
        ? spec.customTabSvg(curTab, theme)
        : (typeof core.renderStudioGuideTabSVG === "function"
          ? core.renderStudioGuideTabSVG(spec, curTab.id, theme)
          : "");
      let svgWrap = null;
      if (svgMarkup) {
        svgWrap = h(doc, "div", "aa-pipe-flow-wrap aa-sguide-svg-box");
        appendSafeSvg(doc, svgWrap, svgMarkup);
        body.appendChild(svgWrap);
      }

      const cards = normalizeZoteroStudioGuideCards(curTab);
      let cardGrid = null;
      if (cards.length) {
        cardGrid = h(doc, "div", "aa-sguide-grid");
        for (const c of cards) {
          const stepStr = String(c.num);
          const card = h(doc, "div", "aa-sguide-card");
          card.setAttribute("data-guide-step", stepStr);
          card.setAttribute("tabindex", "0");
          setCssVar(card, "--aa-sguide-c", tabAccent);
          const cHead = h(doc, "div", "aa-sguide-card-head");
          const numBadge = h(doc, "span", "aa-sguide-num", stepStr);
          setCssVar(numBadge, "--aa-sguide-c", tabAccent);
          cHead.appendChild(numBadge);
          const cardTitleEl = h(doc, "h4", "aa-sguide-card-title");
          appendZoteroGuideRichText(doc, cardTitleEl, c.heading);
          cHead.appendChild(cardTitleEl);
          card.appendChild(cHead);
          if (c.body) {
            const cBody = h(doc, "div", "aa-sguide-card-body");
            appendZoteroGuideRichText(doc, cBody, c.body);
            card.appendChild(cBody);
          }
          if (c.bullets && c.bullets.length) {
            const ul = h(doc, "ul", "aa-sguide-card-list");
            for (const bTxt of c.bullets) {
              const li = h(doc, "li", "");
              appendZoteroGuideRichText(doc, li, bTxt);
              ul.appendChild(li);
            }
            card.appendChild(ul);
          }
          cardGrid.appendChild(card);
        }
        body.appendChild(cardGrid);
      }

      if (svgWrap && cardGrid) {
        const setStepHighlight = (stepVal, on) => {
          if (!stepVal) return;
          svgWrap.querySelectorAll(`[data-guide-step="${stepVal}"]`).forEach((n) => {
            if (n.classList) n.classList.toggle("is-step-hi", on);
          });
          cardGrid.querySelectorAll(`.aa-sguide-card[data-guide-step="${stepVal}"]`).forEach((n) => {
            if (n.classList) n.classList.toggle("is-step-hi", on);
          });
        };
        svgWrap.querySelectorAll("[data-guide-step]").forEach((node) => {
          const st = node.getAttribute("data-guide-step");
          node.addEventListener("mouseenter", () => setStepHighlight(st, true));
          node.addEventListener("mouseleave", () => setStepHighlight(st, false));
        });
        cardGrid.querySelectorAll(".aa-sguide-card[data-guide-step]").forEach((card) => {
          const st = card.getAttribute("data-guide-step");
          card.addEventListener("mouseenter", () => setStepHighlight(st, true));
          card.addEventListener("mouseleave", () => setStepHighlight(st, false));
          card.addEventListener("focusin", () => setStepHighlight(st, true));
          card.addEventListener("focusout", () => setStepHighlight(st, false));
        });
      }

      if (typeof o.renderExtraTabContent === "function") {
        o.renderExtraTabContent(body, curTab, ctx);
      }

      if (curTab.tip) {
        const tipBox = h(doc, "div", "aa-sguide-tip");
        setCssVar(tipBox, "--aa-sguide-c", tabAccent);
        tipBox.appendChild(h(doc, "span", "aa-sguide-tip-kicker", "PRO TIP"));
        const tipBody = h(doc, "span", "aa-sguide-tip-text");
        appendZoteroGuideRichText(doc, tipBody, curTab.tip);
        tipBox.appendChild(tipBody);
        body.appendChild(tipBox);
      }
      modal.appendChild(body);

      // Sticky Footer
      const foot = h(doc, "div", "aa-pipe-footer aa-sguide-footer");
      const prevBtn = h(doc, "button", "aa-pipe-nav-btn", "← Previous");
      prevBtn.setAttribute("type", "button");
      prevBtn.disabled = curIdx <= 0;
      prevBtn.addEventListener("click", () => { if (curIdx > 0) { activeTabId = tabs[curIdx - 1].id; render(); } });

      const pagePill = h(doc, "span", "aa-sguide-page-pill", `Page ${curIdx + 1} of ${tabs.length}`);

      const nextBtn = h(doc, "button", "aa-pipe-nav-btn", "Next Page →");
      nextBtn.setAttribute("type", "button");
      nextBtn.disabled = curIdx >= tabs.length - 1;
      nextBtn.addEventListener("click", () => { if (curIdx < tabs.length - 1) { activeTabId = tabs[curIdx + 1].id; render(); } });

      const sp = h(doc, "div", "aa-pipe-footer-spacer");
      foot.append(prevBtn, pagePill, nextBtn, sp);

      const actions = Array.isArray(o.actions) ? o.actions : [];
      for (const act of actions) {
        if (!act || !act.label || typeof act.onClick !== "function") continue;
        if (typeof act.whenTab === "string" && act.whenTab !== curTab.id) continue;
        const clsParts = ["aa-pipe-nav-btn"];
        if (act.accent) clsParts.push("is-accent");
        if (act.primary) clsParts.push("is-primary");
        if (act.cls) clsParts.push(act.cls);
        const aBtn = h(doc, "button", clsParts.join(" "), act.label);
        aBtn.setAttribute("type", "button");
        if (act.tooltip) aBtn.setAttribute("title", act.tooltip);
        aBtn.addEventListener("click", (ev) => {
          if (act.closeOnClick) close();
          act.onClick(ctx, ev, aBtn);
        });
        foot.appendChild(aBtn);
      }

      if (spec.stageId && !o.hidePipelineButton) {
        const pipeBtn = h(doc, "button", "aa-pipe-nav-btn", "Pipeline Guide");
        pipeBtn.setAttribute("type", "button");
        pipeBtn.addEventListener("click", () => {
          openPipelineGuideDialog(doc, spec.stageId, spec.stageId);
        });
        foot.appendChild(pipeBtn);
      }

      const okBtn = h(doc, "button", "aa-pipe-nav-btn is-primary", "Got it");
      okBtn.setAttribute("type", "button");
      okBtn.addEventListener("click", close);
      foot.appendChild(okBtn);
      modal.appendChild(foot);
    };

    render();
    mountTarget.appendChild(backdrop);
    unwatchStudioGuideTheme = bindOverlayThemeWatcher(doc, win, backdrop, () => render());
    return { close, setTab };
  }

  const ZOTERO_FLOATING_APPS_STYLE_ID = "aa-zpane-floating-apps-style";
  const ZOTERO_FLOATING_APPS_STYLE_REV = "6";

  function ensureZoteroPaneFloatingAppsStyle(doc) {
    if (!doc || typeof doc.getElementById !== "function") return;
    const existing = doc.getElementById(ZOTERO_FLOATING_APPS_STYLE_ID);
    if (existing && typeof existing.getAttribute === "function" && existing.getAttribute("data-aa-rev") === ZOTERO_FLOATING_APPS_STYLE_REV) {
      return;
    }
    const target = doc.head || doc.documentElement;
    if (!target || typeof doc.createElementNS !== "function") return;
    const style = existing || doc.createElementNS(XHTML_NS, "style");
    style.setAttribute("id", ZOTERO_FLOATING_APPS_STYLE_ID);
    style.setAttribute("data-aa-rev", ZOTERO_FLOATING_APPS_STYLE_REV);
    style.textContent = [
      ".aa-zpane-head-float { position:relative; overflow:visible; }",
      ".aa-zpane-subrow { display:flex; align-items:center; justify-content:space-between; gap:5px; width:100%; min-width:0; }",
      ".aa-zpane-subrow > :first-child { flex:1 1 0; min-width:0; }",
      ".aa-zpane-subrow .aa-zpane-apps-chip { margin-left:auto; flex:0 0 auto; }",
      ".aa-zpane-apps-chip { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; gap:2.5px; height:18px; padding:0 5.5px; border-radius:5px; border:1px solid rgba(148,163,184,0.34); background:rgba(15,23,42,0.52); color:#cbd5e1; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:8.2px; font-weight:750; letter-spacing:0.03em; line-height:1; cursor:pointer; flex:0 0 auto; white-space:nowrap; transition:background 120ms ease, border-color 120ms ease, color 120ms ease; }",
      "@media (prefers-color-scheme: light) { .aa-zpane-apps-chip { background:#f8fafc; border-color:#cbd5e1; color:#334155; } }",
      "[data-aa-theme='light'] .aa-zpane-apps-chip { background:#f8fafc; border-color:#cbd5e1; color:#334155; }",
      "[data-aa-theme='dark'] .aa-zpane-apps-chip { background:rgba(15,23,42,0.56); border-color:rgba(148,163,184,0.34); color:#cbd5e1; }",
      ".aa-zpane-apps-chip:hover, .aa-zpane-apps-chip.is-open { border-color:var(--aa-zpane-c, #a78bfa); color:var(--aa-zpane-c, #e2e8f0); background:rgba(124,58,237,0.16); }",
      ".aa-zpane-apps-chip.is-pinned { border-color:var(--aa-zpane-c, #a78bfa); color:var(--aa-zpane-c, #f5f3ff); background:rgba(124,58,237,0.24); }",
      "@media (prefers-color-scheme: light) { .aa-zpane-apps-chip:hover, .aa-zpane-apps-chip.is-open { background:rgba(124,58,237,0.1); } .aa-zpane-apps-chip.is-pinned { background:rgba(124,58,237,0.16); color:var(--aa-zpane-c, #4c1d95); } }",
      "[data-aa-theme='light'] .aa-zpane-apps-chip:hover, [data-aa-theme='light'] .aa-zpane-apps-chip.is-open { background:rgba(124,58,237,0.1); }",
      "[data-aa-theme='light'] .aa-zpane-apps-chip.is-pinned { background:rgba(124,58,237,0.16); color:var(--aa-zpane-c, #4c1d95); }",
      "button.aa-zcart-icon-btn.is-pane-micro { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; justify-content:center; height:18px; min-height:18px; min-width:21px; padding:0 1.5px; border-radius:5px; border:1px solid rgba(148,163,184,0.36); background:rgba(15,23,42,0.44); color:#e2e8f0; cursor:pointer; line-height:0; flex:0 0 auto; }",
      "button.aa-zcart-icon-btn.is-pane-micro.has-items { border-color:rgba(16,185,129,0.68); background:rgba(16,185,129,0.18); }",
      "button.aa-zcart-icon-btn.is-pane-micro:hover { border-color:var(--aa-zpane-c, #a78bfa); background:rgba(124,58,237,0.16); }",
      "@media (prefers-color-scheme: light) { button.aa-zcart-icon-btn.is-pane-micro:not(.has-items) { background:#f8fafc; border-color:#cbd5e1; color:#334155; } }",
      "[data-aa-theme='light'] button.aa-zcart-icon-btn.is-pane-micro:not(.has-items) { background:#f8fafc; border-color:#cbd5e1; color:#334155; }",
      "[data-aa-theme='dark'] button.aa-zcart-icon-btn.is-pane-micro:not(.has-items) { background:rgba(15,23,42,0.48); border-color:rgba(148,163,184,0.38); color:#e2e8f0; }",
      "button.aa-zcart-icon-btn.is-pane-micro svg { display:block; height:13px; width:auto; }",
      ".aa-zpane-floating-dock { position:absolute; top:calc(100% - 3px); right:2px; max-width:calc(100% - 4px); box-sizing:border-box; z-index:45; display:none; align-items:center; flex-wrap:wrap; gap:3px; padding:4.5px 6px; border-radius:8px; border:1px solid rgba(148,163,184,0.34); border-top:2px solid var(--aa-zpane-c, #a78bfa); background:rgba(11,17,29,0.97); color:#e2e8f0; box-shadow:0 12px 26px rgba(2,6,23,0.52), inset 0 1px 0 rgba(255,255,255,0.06); backdrop-filter:blur(10px); }",
      "@media (prefers-color-scheme: light) { .aa-zpane-floating-dock { background:rgba(255,255,255,0.98); border-color:#cbd5e1; color:#0f172a; box-shadow:0 10px 24px rgba(15,23,42,0.16), inset 0 1px 0 #ffffff; } }",
      "[data-aa-theme='light'] .aa-zpane-floating-dock { background:rgba(255,255,255,0.98); border-color:#cbd5e1; color:#0f172a; box-shadow:0 10px 24px rgba(15,23,42,0.16), inset 0 1px 0 #ffffff; }",
      "[data-aa-theme='dark'] .aa-zpane-floating-dock { background:rgba(11,17,29,0.97); border-color:rgba(148,163,184,0.34); color:#e2e8f0; box-shadow:0 12px 26px rgba(2,6,23,0.52), inset 0 1px 0 rgba(255,255,255,0.06); }",
      ".aa-zpane-floating-dock::before { content:''; position:absolute; top:-7px; left:-14px; right:-8px; height:7px; z-index:-1; }",
      ".aa-zpane-floating-dock.is-pinned::before { display:none; pointer-events:none; }",
      ".aa-zpane-floating-dock.is-open { display:inline-flex; }",
      ".aa-zpane-floating-lbl { font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:7.6px; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; opacity:0.72; margin-right:2px; user-select:none; }",
      ".aa-zpane-floating-dock button { width:21px; height:21px; min-width:21px; border-radius:5px; }",
      ".aa-zpane-floating-dock button svg { width:12px; height:12px; }",
    ].join("\n");
    if (!existing) target.appendChild(style);
  }

  function attachZoteroPaneFloatingAppsBar(doc, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const headEl = o.headEl;
    const rightClusterEl = o.rightClusterEl;
    const dockEl = o.dockEl;
    if (!doc || !headEl || !rightClusterEl || !dockEl) return null;
    ensureZoteroPaneFloatingAppsStyle(doc);
    try {
      bindUnifiedZoteroOrbsInDoc(doc, doc.defaultView);
    } catch (_) {}
    const baseHeadCls = String(headEl.className || "").replace(/\baa-zpane-head-float\b/g, "").trim();
    const pinnedStore = getZoteroPinnedSuiteBarKeys(doc);
    const pinKey = `zpane:${String(o.paneKey || o.selfTarget || baseHeadCls || o.accentDark || "pane").trim().toLowerCase()}`;
    const applyPaneTheme = (preferExplicit) => {
      const t = preferExplicit && (o.isDark === false || o.isDark === true)
        ? (o.isDark === false ? "light" : "dark")
        : detectTheme(doc);
      headEl.setAttribute("data-aa-theme", t);
      const accent = t === "light" ? (o.accentLight || "#6d28d9") : (o.accentDark || "#a78bfa");
      setCssVar(headEl, "--aa-zpane-c", accent);
      // Keep inline Item-Pane Bento SVG shell & card rects synchronized immediately across live Dark <-> Light toggles
      try {
        const darkStrokeFallback =
          baseHeadCls.includes("zls-") ? "#1e3a34"
          : baseHeadCls.includes("zcp-") ? "#4a3714"
          : baseHeadCls.includes("zao-") ? "#3b2363"
          : "#24324a";
        const logoRects = typeof headEl.querySelectorAll === "function"
          ? headEl.querySelectorAll(".zls-pane-logo rect, .tpt-zradar-logo svg rect, .zcp-pane-logo rect, .zao-pane-logo rect")
          : [];
        for (let idx = 0; idx < logoRects.length; idx++) {
          const r = logoRects[idx];
          const curFill = String(r.getAttribute("fill") || "").toLowerCase();
          if (curFill === "#f8fafc" || curFill === "#0b101b" || curFill === "#0b111c") {
            const curStroke = String(r.getAttribute("stroke") || "").toLowerCase();
            if (curStroke && curStroke !== "#cbd5e1" && !r.getAttribute("data-aa-dark-stroke")) {
              r.setAttribute("data-aa-dark-stroke", curStroke);
            }
            const darkFill = baseHeadCls.includes("zls-") || baseHeadCls.includes("zcp-") ? "#0b111c" : "#0b101b";
            r.setAttribute("fill", t === "light" ? "#f8fafc" : darkFill);
            r.setAttribute("stroke", t === "light" ? "#cbd5e1" : (r.getAttribute("data-aa-dark-stroke") || darkStrokeFallback));
          } else if (curFill === "#ffffff" || curFill === "#111827") {
            r.setAttribute("fill", t === "light" ? "#ffffff" : "#111827");
          }
        }
      } catch (_) {}
      const cartBtn = rightClusterEl && typeof rightClusterEl.querySelector === "function" ? rightClusterEl.querySelector("button.aa-zcart-icon-btn") : null;
      if (cartBtn && typeof cartBtn.__aaPaintCartBtn === "function") {
        try { cartBtn.__aaPaintCartBtn(); } catch (_) {}
      }
      return t;
    };
    const initialPaneTheme = applyPaneTheme(true);
    headEl.classList.add("aa-zpane-head-float");

    if (dockEl.parentNode) dockEl.parentNode.removeChild(dockEl);
    dockEl.className = "aa-zpane-floating-dock";
    dockEl.setAttribute("role", "toolbar");
    dockEl.setAttribute("aria-label", "Aporia Atelier Companion Apps");
    const lbl = h(doc, "span", "aa-zpane-floating-lbl", "SUITE");
    dockEl.insertBefore(lbl, dockEl.firstChild);
    headEl.appendChild(dockEl);

    const chip = h(doc, "button", "aa-zpane-apps-chip", "Apps ▾");
    chip.setAttribute("type", "button");
    chip.setAttribute("aria-haspopup", "toolbar");
    chip.setAttribute("aria-expanded", "false");
    chip.setAttribute("aria-pressed", "false");
    chip.setAttribute("title", "Hover or click to toggle companion Aporia Atelier Zotero workspaces");
    const showPaneAppsChip = Boolean(o.showPaneAppsChip === true);
    const subEl =
      o.subEl ||
      (typeof headEl.querySelector === "function"
        ? headEl.querySelector(".zls-pane-sub, .tpt-zradar-sub, .zcp-pane-sub, .zao-pane-sub")
        : null);
    if (subEl && subEl.parentNode) {
      let subRow = subEl.parentNode;
      const isAlreadySubrow =
        subRow &&
        subRow.classList &&
        typeof subRow.classList.contains === "function" &&
        subRow.classList.contains("aa-zpane-subrow");
      if (!isAlreadySubrow) {
        subRow = h(doc, "div", "aa-zpane-subrow");
        subEl.parentNode.insertBefore(subRow, subEl);
        subRow.appendChild(subEl);
      }
      if (showPaneAppsChip) {
        subRow.appendChild(chip);
      }
    } else if (showPaneAppsChip) {
      rightClusterEl.insertBefore(chip, rightClusterEl.firstChild);
    }
    if (!showPaneAppsChip && dockEl.parentNode) {
      dockEl.parentNode.removeChild(dockEl);
    }

    const paneMetaMap = {
      "research-radar": { stageId: "l2", sourcePluginId: "zotero-taxonomy-triage@asstrole", sourcePluginName: "Research Radar (Zotero)" },
      "library-sentinel": { stageId: "l0-sentinel", sourcePluginId: "zotero-library-sentinel@asstrole", sourcePluginName: "Library Sentinel (Zotero)" },
      "citation-provenance": { stageId: "l4", sourcePluginId: "zotero-citation-provenance@asstrole", sourcePluginName: "Citation Provenance Auditor (Zotero)" },
      "atelier-organon": { stageId: "l5-ai", sourcePluginId: "zotero-atelier-organon@asstrole", sourcePluginName: "Atelier Organon (Zotero)" },
    };
    const rawPaneId = String(o.selfTarget || o.paneKey || "").trim().toLowerCase();
    const resolvedMeta = paneMetaMap[rawPaneId] || {
      stageId: o.stageId || "l2",
      sourcePluginId: o.sourcePluginId || "zotero-taxonomy-triage@asstrole",
      sourcePluginName: o.sourcePluginName || "Zotero Item Pane",
    };
    if (!rightClusterEl.querySelector(".aa-zcart-icon-btn")) {
      const docAnchor =
        rightClusterEl.querySelector("[class*='-doc-btn'], .aa-doctor-icon-btn") ||
        (chip.parentNode === rightClusterEl ? chip.nextSibling : rightClusterEl.firstChild);
      const microCartBtn = createCaptureCartButton(doc, {
        compact: true,
        paneMicro: true,
        isDark: initialPaneTheme === "dark",
        cssUri: o.cssUri || "",
        stageId: resolvedMeta.stageId,
        sourcePluginId: resolvedMeta.sourcePluginId,
        sourcePluginName: resolvedMeta.sourcePluginName,
      });
      rightClusterEl.insertBefore(microCartBtn, docAnchor || null);
      if (microCartBtn && typeof microCartBtn.__aaPaintCartBtn === "function") {
        try { microCartBtn.__aaPaintCartBtn(); } catch (_) {}
      }
    }
    bindF4DoctorShortcut(doc, {
      cssUri: o.cssUri || "",
      stageId: resolvedMeta.stageId,
      sourcePluginId: resolvedMeta.sourcePluginId,
      sourcePluginName: resolvedMeta.sourcePluginName,
    });

    const win = doc.defaultView;
    const setTimer = (fn, ms) => ((win && win.setTimeout) || setTimeout)(fn, ms);
    const clrTimer = (id) => ((win && win.clearTimeout) || clearTimeout)(id);
    let hideTimer = null;
    let suppressHoverUntil = 0;
    let pinned = Boolean(pinnedStore.has(pinKey));

    bindZoteroThemeWatcher(
      doc,
      () => {
        if (headEl.isConnected !== false) applyPaneTheme(false);
      },
      headEl
    );

    if (!showPaneAppsChip) {
      return { chip: null, dockEl, setOpen: () => {}, isPinned: () => false };
    }

    const syncPinUi = (openState) => {
      chip.textContent = pinned ? "Apps ▴" : "Apps ▾";
      chip.setAttribute("aria-pressed", pinned ? "true" : "false");
      chip.classList.toggle("is-pinned", pinned);
      dockEl.classList.toggle("is-pinned", pinned);
      dockEl.classList.toggle("is-open", Boolean(openState));
      chip.classList.toggle("is-open", Boolean(openState));
      chip.setAttribute("aria-expanded", openState ? "true" : "false");
    };
    const setOpen = (next) => {
      if (next) applyPaneTheme(false);
      syncPinUi(Boolean(next));
      if (next && dockEl.style) {
        dockEl.style.right = "2px";
        dockEl.style.left = "auto";
        try {
          const vw = (win && win.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 0;
          const dr = dockEl.getBoundingClientRect();
          if (vw > 100 && dr && dr.width > 0) {
            if (dr.right > vw - 4) {
              const shift = Math.ceil(dr.right - (vw - 4));
              dockEl.style.right = `${2 + shift}px`;
            } else if (dr.left < 4) {
              dockEl.style.right = "auto";
              dockEl.style.left = "2px";
            }
          }
        } catch (_) {}
      }
    };
    const setPinned = (next) => {
      pinned = Boolean(next);
      if (pinned) pinnedStore.add(pinKey);
      else pinnedStore.delete(pinKey);
    };
    const scheduleClose = () => {
      if (pinned) return;
      if (hideTimer) clrTimer(hideTimer);
      hideTimer = setTimer(() => {
        hideTimer = null;
        if (!pinned) setOpen(false);
      }, 240);
    };
    const cancelClose = () => {
      if (!pinned && Date.now() < suppressHoverUntil) return;
      if (hideTimer) {
        clrTimer(hideTimer);
        hideTimer = null;
      }
      setOpen(true);
    };

    chip.addEventListener("mouseenter", (ev) => {
      if (ev && typeof ev.buttons === "number" && ev.buttons !== 0) return;
      cancelClose();
    });
    chip.addEventListener("mouseleave", scheduleClose);
    dockEl.addEventListener("mouseenter", cancelClose);
    dockEl.addEventListener("mouseleave", scheduleClose);
    chip.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (hideTimer) {
        clrTimer(hideTimer);
        hideTimer = null;
      }
      if (pinned) {
        setPinned(false);
        suppressHoverUntil = Date.now() + 240;
        setOpen(false);
      } else {
        setPinned(true);
        suppressHoverUntil = 0;
        setOpen(true);
      }
    });
    dockEl.addEventListener("click", () => {
      if (!pinned) {
        setOpen(false);
      }
    });
    headEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && dockEl.classList.contains("is-open")) {
        ev.stopPropagation();
        setPinned(false);
        suppressHoverUntil = Date.now() + 220;
        setOpen(false);
      }
    });
    if (pinned) {
      setOpen(true);
    } else {
      syncPinUi(false);
    }
    return { chip, dockEl, setOpen, isPinned: () => pinned };
  }


  // ── ADR-02 & ADR-05: Calm First-Install Item-Pane Defaults & Decoupled L0–L5 Local 2-Way Bridge ──

  function seedCalmItemPaneDefault(zotero, pluginID, paneID, defaultOpen) {
    try {
      const z = zotero || (typeof Zotero !== "undefined" ? Zotero : null);
      if (!z || !z.Prefs || typeof z.Prefs.get !== "function" || typeof z.Prefs.set !== "function") return false;
      const pid = String(pluginID || "").trim();
      const sid = String(paneID || "").trim();
      if (!pid || !sid) return false;
      const escapedPid = pid.replace(/[@.]/g, "\\$&");
      const openKey = `panes.${escapedPid}-${sid}.open`;
      if (z.Prefs.get(openKey) === undefined) {
        z.Prefs.set(openKey, Boolean(defaultOpen));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function buildStandaloneBridgeEndpoints(zotero, bridgeState) {
    const Zotero = zotero;
    const addonVersion = String((bridgeState && bridgeState.latestVersion) || "1.32.11");
    const safeGetField = (item, field) => {
      if (!item || typeof item.getField !== "function") return "";
      try {
        const v = item.getField(field);
        return v == null ? "" : String(v);
      } catch (_) {
        return "";
      }
    };
    const getActivePane = () => {
      try {
        if (typeof Zotero.getActiveZoteroPane === "function") {
          const zp = Zotero.getActiveZoteroPane();
          if (zp) return zp;
        }
      } catch (_) {}
      try {
        const mw = typeof Zotero.getMainWindow === "function" ? Zotero.getMainWindow() : null;
        return (mw && mw.ZoteroPane) || (typeof ZoteroPane !== "undefined" ? ZoteroPane : null);
      } catch (_) {
        return null;
      }
    };
    const getSelectedLibraryID = () => {
      try {
        const zp = getActivePane();
        const id =
          zp && typeof zp.getSelectedLibraryIDs === "function"
            ? zp.getSelectedLibraryIDs()?.[0]
            : zp && typeof zp.getSelectedLibraryID === "function"
            ? zp.getSelectedLibraryID()
            : null;
        return id || Zotero.Libraries.userLibraryID;
      } catch (_) {
        return Zotero.Libraries?.userLibraryID || 1;
      }
    };
    const zoteroLibraryLinkPrefix = (libraryID) => {
      try {
        const lib = Zotero.Libraries?.get?.(libraryID);
        if (lib && lib.libraryType === "group") return `groups/${lib.groupID}`;
      } catch (_) {}
      return "library";
    };
    const TriageCore = {
      validHex(hex, fallback = "#ffd400") {
        const s = String(hex || "").trim();
        return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
      },
    };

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

    const loadBridgeIrbScrubber = async () => {
      let keyPath = "";
      try {
        keyPath = String(
          Zotero.Prefs?.get?.("extensions.taxonomy-triage.irb.keyPath", true) ||
          Zotero.Prefs?.get?.("taxonomy-triage.irb.keyPath") ||
          Zotero.Prefs?.get?.("aporia-atelier.irb.keyPath") ||
          ""
        ).trim();
      } catch (_) {}
      if (!keyPath) {
        return { active: false, scrubValue: (v) => v, scrubText: (s) => String(s == null ? "" : s) };
      }
      let parsedKey = null;
      try {
        if (typeof IOUtils !== "undefined" && IOUtils && typeof IOUtils.exists === "function") {
          if (!(await IOUtils.exists(keyPath))) throw new Error("IRB key missing: " + keyPath);
          parsedKey = JSON.parse(await IOUtils.readUTF8(keyPath));
        } else {
          throw new Error("IOUtils unavailable for configured IRB key");
        }
      } catch (err) {
        throw new Error("IRB Shield fail-closed: " + ((err && err.message) || err));
      }
      const entries = Array.isArray(parsedKey)
        ? parsedKey
        : parsedKey?.participants || parsedKey?.entries || parsedKey?.pseudonyms || null;
      if (!Array.isArray(entries)) throw new Error("IRB Shield fail-closed: invalid pseudonym key schema");
      const pairs = [];
      for (const ent of entries) {
        if (!ent || ent.enabled === false) continue;
        const pseudo = String(ent.pseudonym || ent.token || ent.code || "[Participant]").trim() || "[Participant]";
        for (const nm of [ent.real, ent.original, ent.realName, ...(Array.isArray(ent.aliases) ? ent.aliases : [])]) {
          const clean = String(nm || "").trim();
          if (clean.length >= 2) pairs.push({ nm: clean, pseudo });
        }
      }
      pairs.sort((a, b) => b.nm.length - a.nm.length);
      const escRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const scrubText = (txt) => {
        if (typeof txt !== "string" || !txt) return txt == null ? "" : String(txt);
        let out = txt;
        for (const { nm, pseudo } of pairs) {
          const rx = new RegExp(nm.split(/[\s_]+/).map(escRx).join("[\\s_._\\-/]+"), "gi");
          out = out.replace(rx, () => pseudo);
        }
        return out;
      };
      const scrubValue = (val) => {
        if (typeof val === "string") return scrubText(val);
        if (Array.isArray(val)) return val.map(scrubValue);
        if (val && typeof val === "object") {
          const o = {};
          for (const k of Object.keys(val)) o[scrubText(k)] = scrubValue(val[k]);
          return o;
        }
        return val;
      };
      return { active: pairs.length > 0, scrubText, scrubValue };
    };

    const SelectionEndpoint = function () {};
    SelectionEndpoint.prototype = {
      supportedMethods: ["GET"],
      init: async function (request) {
        try {
          const guardErr = validateLocalRequest(request, { requireAllowHeader: true, allowApiVersionHeader: true });
          if (guardErr) return guardErr;
          const zp = getActivePane();
          const items = (zp && typeof zp.getSelectedItems === "function" ? zp.getSelectedItems() : []) || [];
          const colObj = zp && typeof zp.getSelectedCollection === "function" ? zp.getSelectedCollection() : null;
          const libID = getSelectedLibraryID();
          const lib = Zotero.Libraries?.get?.(libID) || null;
          const isGroup = Boolean(lib && lib.libraryType === "group");
          const isFeed = Boolean(lib && lib.libraryType === "feed");
          const col = {
            libraryID: libID,
            collectionID: colObj ? colObj.id : null,
            collectionName: colObj ? String(colObj.name || "") : "",
            caps: {
              mode: isGroup ? "group" : "personal",
              isGroup,
              libraryName: String((lib && lib.name) || "My Library"),
              editable: !isFeed && (!lib || lib.editable !== false),
            },
          };
          const out = [];
          for (const it of items) {
            if (!it || it.deleted) continue;
            let itemType = "";
            try {
              itemType = typeof it.itemType === "string" ? it.itemType : (Zotero.ItemTypes?.getName?.(it.itemTypeID) || "");
            } catch (_) {}
            out.push({ id: it.id, key: it.key, libraryID: it.libraryID, itemType, title: safeGetField(it, "title") });
          }
          const activeReaderPages = [];
          try {
            const readers = Array.isArray(Zotero.Reader?._readers) ? Zotero.Reader._readers : [];
            for (const rd of readers) {
              if (!rd || !rd.itemID) continue;
              const attItem = Zotero.Items?.get?.(rd.itemID) || null;
              if (!attItem || attItem.deleted) continue;
              const parentItem = attItem.parentID ? Zotero.Items?.get?.(attItem.parentID) || null : null;
              const pIdxRaw = rd._state?.pageIndex ?? rd._internalReader?._state?.primaryViewState?.pageIndex ?? null;
              const pIdx = Number.isFinite(Number(pIdxRaw)) ? Math.max(0, Math.trunc(Number(pIdxRaw))) : 0;
              const pLbl = String(rd._state?.pageLabel || rd._internalReader?._state?.primaryViewState?.pageLabel || (pIdx + 1)).trim() || String(pIdx + 1);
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
          const shield = await loadBridgeIrbScrubber();
          return [
            200,
            "application/json",
            JSON.stringify({
              plugin_active: true,
              zotero_running: true,
              zotero_version: String(Zotero.version || ""),
              bridge_owner: Array.from(bridgeState.owners.keys())[0] || "aporia-local-bridge",
              items: shield.active ? shield.scrubValue(out) : out,
              collection: shield.active ? shield.scrubValue(col) : col,
              active_reader_pages: shield.active ? shield.scrubValue(activeReaderPages) : activeReaderPages,
            }),
          ];
        } catch (err) {
          return [500, "application/json", JSON.stringify({ ok: false, error: String((err && err.message) || err) })];
        }
      },
    };

    const SuiteIntelEndpoint = function () {};
    SuiteIntelEndpoint.prototype = {
      supportedMethods: ["GET"],
      init: async function (request) {
        try {
          const guardErr = validateLocalRequest(request, { requireAllowHeader: true });
          if (guardErr) return guardErr;
          const reg = Zotero.ResearcherSuiteRegistry;
          const listFn = reg && (reg.listPlugins || reg.list);
          const regList = typeof listFn === "function" ? listFn.call(reg) : [];
          const plugins = regList.map((p) => ({
            id: p.id,
            name: p.name || p.id,
            layer: p.layer != null ? p.layer : null,
            version: p.version || "",
          }));
          const pgCore = getCore();
          let slots = (pgCore && Array.isArray(pgCore.DEFAULT_NINE_SLOT_RIBBON) ? pgCore.DEFAULT_NINE_SLOT_RIBBON : []).slice();
          try {
            const ntPlug = reg && typeof reg.getPlugin === "function" ? reg.getPlugin("zotero-taxonomy-notetaker") : null;
            if (ntPlug && typeof ntPlug.getPalette === "function") {
              const pal = ntPlug.getPalette();
              if (Array.isArray(pal?.slots) && pal.slots.length) slots = pal.slots;
            }
          } catch (_) {}
          let chronicleInfo = null;
          try {
            const zRt = getZoteroChronicleRuntime(Zotero, pgCore);
            await zRt.ensureLoaded();
            const store = zRt.getStore();
            if (store?.settings?.chronicleCrossAppSync) {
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
          } catch (_) {}
          const shield = await loadBridgeIrbScrubber();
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
            return [
              200,
              "application/json",
              JSON.stringify({
              plugin_active: true,
              zotero_running: true,
              write_bridge: true,
              write_endpoint: "/aporia-atelier/sync-write",
              suite_version: addonVersion,
              plugins,
              libraries,
              palette: slots,
              objectives: [],
              coded_segments: [],
              study_chronicle: shield.active ? shield.scrubValue(chronicleInfo) : chronicleInfo,
            }),
          ];
        } catch (err) {
          return [500, "application/json", JSON.stringify({ ok: false, error: String((err && err.message) || err) })];
        }
      },
    };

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
                  "publicationTitle", "bookTitle", "proceedingsTitle", "repository", "journalAbbreviation",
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
                      if (!applied && canon === "publicationTitle" && typeof targetItem.setField === "function") {
                        try {
                          const tName =
                            Zotero.ItemTypes && typeof Zotero.ItemTypes.getName === "function" && targetItem.itemTypeID != null
                              ? String(Zotero.ItemTypes.getName(targetItem.itemTypeID) || "")
                              : String(targetItem.itemType || "");
                          const altField =
                            tName === "conferencePaper" ? "proceedingsTitle"
                            : tName === "bookSection" ? "bookTitle"
                            : tName === "preprint" ? "repository"
                            : tName === "report" ? "institution"
                            : tName === "thesis" ? "university"
                            : tName === "webpage" ? "websiteTitle"
                            : "";
                          if (altField) {
                            targetItem.setField(altField, strVal);
                            applied = true;
                          }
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

    return { selection: SelectionEndpoint, suite: SuiteIntelEndpoint, syncWrite: SyncWriteEndpoint };
  }

  function ensureLocalBridgeState(z) {
    if (!z.AporiaLocalBridge || isDeadObj(z.AporiaLocalBridge)) {
      z.AporiaLocalBridge = {
        protocolVersion: 2,
        owners: new Map(),
        latestVersion: "1.32.11",
        standaloneEndpoints: null,
      };
    }
    if (!z.AporiaLocalBridge.owners || isDeadObj(z.AporiaLocalBridge.owners)) {
      z.AporiaLocalBridge.owners = new Map();
    }
    return z.AporiaLocalBridge;
  }

  function applyActiveBridgeEndpoints(z, state) {
    if (!z || !z.Server || !z.Server.Endpoints) return false;
    if (state.owners.size === 0) {
      delete z.Server.Endpoints["/aporia-atelier/selection"];
      delete z.Server.Endpoints["/aporia-atelier/suite"];
      delete z.Server.Endpoints["/aporia-atelier/sync-write"];
      return false;
    }
    // Prefer rich endpoints (e.g. from Taxonomy Triage with full coded_segments/objectives) when active
    let chosen = null;
    for (const info of state.owners.values()) {
      if (info && info.preferredEndpoints && !isDeadObj(info.preferredEndpoints)) {
        chosen = info.preferredEndpoints;
        break;
      }
    }
    if (!chosen) {
      if (!state.standaloneEndpoints || isDeadObj(state.standaloneEndpoints)) {
        state.standaloneEndpoints = buildStandaloneBridgeEndpoints(z, state);
      }
      chosen = state.standaloneEndpoints;
    }
    z.Server.Endpoints["/aporia-atelier/selection"] = chosen.selection;
    z.Server.Endpoints["/aporia-atelier/suite"] = chosen.suite;
    z.Server.Endpoints["/aporia-atelier/sync-write"] = chosen.syncWrite;
    return true;
  }

  function registerAporiaLocalBridgeOwner(zotero, opts = {}) {
    try {
      const z = zotero || (typeof Zotero !== "undefined" ? Zotero : null);
      if (!z) return false;
      const boot = getBootstrapSingleton(null, _selfApiRef);
      if (boot && typeof boot.registerAporiaLocalBridgeOwner === "function" && _selfApiRef && !_selfApiRef._isBootstrapInstance) {
        return boot.registerAporiaLocalBridgeOwner(z, opts);
      }
      const ownerId = String(opts.ownerId || opts.pluginId || "aporia-addon").trim();
      if (!ownerId) return false;
      const state = ensureLocalBridgeState(z);
      if (opts.addonVersion) state.latestVersion = String(opts.addonVersion);
      state.owners.set(ownerId, {
        ownerId,
        addonVersion: String(opts.addonVersion || ""),
        preferredEndpoints: opts.preferredEndpoints || null,
      });
      const ok = applyActiveBridgeEndpoints(z, state);
      try {
        if (typeof z.getMainWindows === "function") {
          for (const w of z.getMainWindows()) {
            if (w && !isDeadObj(w) && w.document) {
              ensureZoteroSuiteStatusBar(w, w.document, { sourcePluginId: ownerId });
            }
          }
        }
      } catch (_) {}
      return ok;
    } catch (_) {
      return false;
    }
  }

  function unregisterAporiaLocalBridgeOwner(zotero, ownerId) {
    try {
      const z = zotero || (typeof Zotero !== "undefined" ? Zotero : null);
      if (!z || !z.AporiaLocalBridge) return false;
      const boot = getBootstrapSingleton(null, _selfApiRef);
      if (boot && typeof boot.unregisterAporiaLocalBridgeOwner === "function" && _selfApiRef && !_selfApiRef._isBootstrapInstance) {
        return boot.unregisterAporiaLocalBridgeOwner(z, ownerId);
      }
      const state = ensureLocalBridgeState(z);
      state.owners.delete(String(ownerId || "").trim());
      applyActiveBridgeEndpoints(z, state);
      return state.owners.size > 0;
    } catch (_) {
      return false;
    }
  }

  // ── Optional 22px Zotero Desktop Bottom Status Bar & Smart-Sorted L0->L5 Suite Menu ──
  const ZOTERO_STATUS_STYLE_ID = "aa-zotero-status-style";
  const ZOTERO_STATUS_STYLE_REV = "8";
  const ZOTERO_STATUS_BAR_ID = "aa-zotero-status-bar";
  const ZOTERO_STATUS_TOP_ORB_ID = "aa-zotero-top-orb-btn";
  const ZOTERO_STATUS_MENU_ID = "aa-zotero-status-menu";
  const ZOTERO_STATUS_PACK_SUB_ID = "aa-zotero-status-pack-sub";
  const ZOTERO_STATUS_OBS_SUB_ID = "aa-zotero-status-obs-sub";
  const ZOTERO_STATUS_MODE_PREF = "extensions.aporia-atelier.statusBarMode";

  function getZoteroStatusBarMode(z) {
    try {
      if (z && z.Prefs && typeof z.Prefs.get === "function") {
        const v = String(z.Prefs.get(ZOTERO_STATUS_MODE_PREF, true) || "bottom").trim().toLowerCase();
        if (v === "topbar" || v === "bottom") return v;
      }
    } catch (_) {}
    return "bottom";
  }

  function setZoteroStatusBarMode(z, nextMode) {
    const clean = nextMode === "topbar" ? "topbar" : "bottom";
    try {
      if (z && z.Prefs && typeof z.Prefs.set === "function") {
        z.Prefs.set(ZOTERO_STATUS_MODE_PREF, clean, true);
      }
    } catch (_) {}
    return clean;
  }

  function ensureZoteroSuiteStatusStyle(doc) {
    if (!doc || typeof doc.getElementById !== "function") return;
    const existing = doc.getElementById(ZOTERO_STATUS_STYLE_ID);
    if (existing && typeof existing.getAttribute === "function" && existing.getAttribute("data-aa-rev") === ZOTERO_STATUS_STYLE_REV) {
      return;
    }
    const target = doc.head || doc.documentElement;
    if (!target || typeof doc.createElementNS !== "function") return;
    const style = existing || doc.createElementNS(XHTML_NS, "style");
    style.setAttribute("id", ZOTERO_STATUS_STYLE_ID);
    style.setAttribute("data-aa-rev", ZOTERO_STATUS_STYLE_REV);
    style.textContent = [
      ".aa-zstatus-bar { --aa-zorb-ring:#6366f1; --aa-zorb-spark:#a78bfa; --aa-zorb-apex:#8b5cf6; --aa-zorb-bar:#7c3aed; --aa-zorb-node:#c4b5fd; box-sizing:border-box; display:flex; align-items:center; justify-content:flex-end; gap:8px; width:100%; height:22px; min-height:22px; max-height:22px; flex:0 0 22px; padding:0 10px; border-top:1px solid rgba(148,163,184,0.18); background:#13161f; color:#cbd5e1; font-family:Inter,system-ui,-apple-system,sans-serif; font-size:11px; user-select:none; overflow:hidden; }",
      ".aa-zstatus-bar[data-aa-theme='light'] { --aa-zorb-ring:#4f46e5; --aa-zorb-spark:#7c3aed; --aa-zorb-apex:#6d28d9; --aa-zorb-bar:#5b21b6; --aa-zorb-node:#ddd6fe; border-top-color:#cbd5e1; background:#f1f5f9; color:#334155; }",
      "@media (prefers-color-scheme: light) { :root:not([data-theme='dark']):not([data-aa-theme='dark']) .aa-zstatus-bar:not([data-aa-theme='dark']) { --aa-zorb-ring:#4f46e5; --aa-zorb-spark:#7c3aed; --aa-zorb-apex:#6d28d9; --aa-zorb-bar:#5b21b6; --aa-zorb-node:#ddd6fe; border-top-color:#cbd5e1; background:#f1f5f9; color:#334155; } }",
      ".aa-zstatus-bar[hidden] { display:none; }",
      ".aa-zstatus-bridge-pill, .aa-zstatus-study-pill { appearance:none; box-sizing:border-box; margin:0; display:inline-flex; align-items:center; gap:5px; height:18px; padding:0 7px; border-radius:5px; border:1px solid transparent; background:transparent; color:inherit; font-family:inherit; font-size:11px; font-weight:600; line-height:1; cursor:pointer; white-space:nowrap; transition:background 90ms ease, border-color 90ms ease, color 90ms ease; }",
      ".aa-zstatus-bridge-pill:hover, .aa-zstatus-study-pill:hover, .aa-zstatus-study-pill.is-open { background:rgba(139,92,246,0.14); border-color:rgba(139,92,246,0.34); color:#f1f5f9; }",
      ".aa-zstatus-bar[data-aa-theme='light'] .aa-zstatus-bridge-pill:hover, .aa-zstatus-bar[data-aa-theme='light'] .aa-zstatus-study-pill:hover, .aa-zstatus-bar[data-aa-theme='light'] .aa-zstatus-study-pill.is-open { background:rgba(109,40,217,0.09); border-color:rgba(109,40,217,0.28); color:#0f172a; }",
      ".aa-zstatus-study-pill.is-drifted .aa-zstatus-drift-txt { color:#fbbf24; }",
      ".aa-zstatus-bar[data-aa-theme='light'] .aa-zstatus-study-pill.is-drifted .aa-zstatus-drift-txt { color:#b45309; }",
      ".aa-zstatus-dot { width:6.5px; height:6.5px; border-radius:999px; flex:0 0 6.5px; background:#64748b; }",
      ".aa-zstatus-dot.is-online { background:#34d399; box-shadow:0 0 6px rgba(52,211,153,0.62); }",
      ".aa-zstatus-dot.is-warn { background:#fbbf24; box-shadow:0 0 6px rgba(251,191,36,0.55); }",
      ".aa-zstatus-sep { width:1px; height:11px; background:rgba(148,163,184,0.24); flex:0 0 1px; }",
      ".aa-zstatus-bar[data-aa-theme='light'] .aa-zstatus-sep { background:rgba(15,23,42,0.14); }",
      ".aa-zstatus-orb-wrap { display:inline-flex; align-items:center; justify-content:center; flex:0 0 auto; }",
      ".aa-zstatus-orb-wrap svg { width:14px; height:14px; display:block; pointer-events:none; filter:drop-shadow(0 0 3px rgba(139,92,246,0.3)); }",
      ".aa-zstatus-bar[data-aa-theme='light'] .aa-zstatus-orb-wrap svg { filter:none; }",
      "[data-aa-privacy-veil='1'] .aa-zstatus-study-name { filter:blur(4.5px); }",
      ".aa-zstatus-top-orb { --aa-zorb-ring:#6366f1; --aa-zorb-spark:#a78bfa; --aa-zorb-apex:#8b5cf6; --aa-zorb-bar:#7c3aed; --aa-zorb-node:#c4b5fd; appearance:none; box-sizing:border-box; margin:0 3px 0 0; display:inline-flex; align-items:center; justify-content:center; width:26px; height:24px; padding:0; border-radius:6px; border:1px solid rgba(139,92,246,0.32); background:rgba(139,92,246,0.12); cursor:pointer; align-self:center; flex:0 0 auto; }",
      ".aa-zstatus-top-orb[data-aa-theme='light'] { --aa-zorb-ring:#4f46e5; --aa-zorb-spark:#7c3aed; --aa-zorb-apex:#6d28d9; --aa-zorb-bar:#5b21b6; --aa-zorb-node:#ddd6fe; border-color:rgba(109,40,217,0.28); background:rgba(109,40,217,0.08); }",
      ".aa-zstatus-top-orb:hover, .aa-zstatus-top-orb.is-open { border-color:#8b5cf6; background:rgba(139,92,246,0.22); }",
      ".aa-zstatus-top-orb[hidden] { display:none; }",
      ".aa-zstatus-top-orb svg { width:15px; height:15px; display:block; pointer-events:none; }",
      ".aa-zsmenu-pop { --aa-zorb-ring:#6366f1; --aa-zorb-spark:#a78bfa; --aa-zorb-apex:#8b5cf6; --aa-zorb-bar:#7c3aed; --aa-zorb-node:#c4b5fd; position:fixed; z-index:2147483640; box-sizing:border-box; min-width:372px; max-width:448px; max-height:calc(100vh - 34px); overflow-y:auto; scrollbar-width:thin; scrollbar-color:rgba(139,92,246,0.52) rgba(15,23,42,0.46); padding:6px; border-radius:10px; border:1px solid rgba(139,92,246,0.3); background:#0f131d; color:#e2e8f0; box-shadow:0 18px 42px rgba(2,6,23,0.66), inset 0 1px 0 rgba(255,255,255,0.05); font-family:Inter,system-ui,-apple-system,sans-serif; user-select:none; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] { --aa-zorb-ring:#4f46e5; --aa-zorb-spark:#7c3aed; --aa-zorb-apex:#6d28d9; --aa-zorb-bar:#5b21b6; --aa-zorb-node:#ddd6fe; scrollbar-color:rgba(109,40,217,0.42) rgba(226,232,240,0.74); border-color:rgba(109,40,217,0.25); background:#ffffff; color:#0f172a; box-shadow:0 16px 36px rgba(15,23,42,0.18), 0 2px 8px rgba(15,23,42,0.06); }",
      ".aa-zsmenu-pop.is-pack-sub { min-width:296px; max-width:360px; z-index:2147483641; }",
      ".aa-zsmenu-pop.is-obs-sub { min-width:348px; max-width:424px; z-index:2147483641; }",
      ".aa-zsmenu-sep { height:1px; margin:3.5px 4px; background:rgba(148,163,184,0.16); }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-sep { background:rgba(15,23,42,0.1); }",
      ".aa-zsmenu-kicker { display:flex; align-items:center; gap:5.5px; padding:3.5px 8px 2px; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:8.8px; font-weight:760; letter-spacing:0.075em; text-transform:uppercase; color:#8b9bb4; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-kicker { color:#64748b; }",
      ".aa-zsmenu-kicker svg { width:13.5px; height:13.5px; flex:0 0 13.5px; pointer-events:none; }",
      ".aa-zsmenu-item { appearance:none; box-sizing:border-box; margin:0; width:100%; display:flex; align-items:center; gap:7px; min-height:23px; padding:2.5px 8px; border-radius:6px; border:none; background:transparent; color:inherit; font-family:inherit; text-align:left; cursor:pointer; transition:background 85ms ease; }",
      ".aa-zsmenu-item:hover, .aa-zsmenu-item:focus-visible, .aa-zsmenu-item.is-selected { outline:none; background:rgba(139,92,246,0.15); }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-item:hover, .aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-item:focus-visible, .aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-item.is-selected { background:rgba(109,40,217,0.08); }",
      ".aa-zsmenu-item.is-inactive { opacity:0.62; }",
      ".aa-zsmenu-ico { display:inline-flex; align-items:center; justify-content:center; width:15px; height:15px; flex:0 0 15px; color:var(--aa-zlvl-c, #94a3b8); opacity:0.9; }",
      ".aa-zsmenu-ico svg { width:13.5px; height:13.5px; display:block; pointer-events:none; }",
      ".aa-zsmenu-lvl-pill { display:inline-flex; align-items:center; justify-content:center; flex:0 0 40px; min-width:40px; height:15px; padding:0 4px; border-radius:4px; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:8.5px; font-weight:760; line-height:1; letter-spacing:0.03em; font-variant-numeric:tabular-nums; white-space:nowrap; color:var(--aa-zlvl-c, #cbd5e1); background:var(--aa-zlvl-bg, rgba(148,163,184,0.14)); border:1px solid var(--aa-zlvl-bd, rgba(148,163,184,0.38)); box-sizing:border-box; }",
      ".aa-zsmenu-lvl-pill.is-wide { font-size:8.05px; letter-spacing:0.012em; }",
      ".aa-zsmenu-name { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; font-weight:600; color:#e2e8f0; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-name { color:#0f172a; }",
      ".aa-zsmenu-meta { display:inline-flex; align-items:center; gap:5px; flex:0 0 auto; margin-left:auto; }",
      ".aa-zsmenu-role { font-size:10.5px; font-weight:500; color:#8b9bb4; white-space:nowrap; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-role { color:#64748b; }",
      ".aa-zsmenu-role.is-drifted { color:#fbbf24; font-weight:650; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-role.is-drifted { color:#b45309; }",
      ".aa-zsmenu-led { width:5.5px; height:5.5px; border-radius:999px; flex:0 0 5.5px; }",
      ".aa-zsmenu-led.is-green { background:#34d399; box-shadow:0 0 6px rgba(52,211,153,0.55); }",
      ".aa-zsmenu-led.is-orange { background:#fbbf24; box-shadow:0 0 6px rgba(251,191,36,0.55); }",
      ".aa-zsmenu-pack-chk { width:14px; flex:0 0 14px; font-size:11.5px; font-weight:750; color:#38bdf8; text-align:center; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] .aa-zsmenu-pack-chk { color:#0369a1; }",
      /* Dark Stage Tones */
      ".aa-zsmenu-pop [data-lvl-tone='l0'] { --aa-zlvl-c:#f87171; --aa-zlvl-bg:rgba(248,113,113,0.14); --aa-zlvl-bd:rgba(248,113,113,0.45); }",
      ".aa-zsmenu-pop [data-lvl-tone='sentinel'], .aa-zsmenu-pop [data-lvl-tone='doctor'], .aa-zsmenu-pop [data-lvl-tone='share'] { --aa-zlvl-c:#34d399; --aa-zlvl-bg:rgba(52,211,153,0.14); --aa-zlvl-bd:rgba(52,211,153,0.45); }",
      ".aa-zsmenu-pop [data-lvl-tone='l1'] { --aa-zlvl-c:#fbbf24; --aa-zlvl-bg:rgba(245,158,11,0.15); --aa-zlvl-bd:rgba(245,158,11,0.46); }",
      ".aa-zsmenu-pop [data-lvl-tone='l15'] { --aa-zlvl-c:#e879f9; --aa-zlvl-bg:rgba(232,121,249,0.15); --aa-zlvl-bd:rgba(232,121,249,0.48); }",
      ".aa-zsmenu-pop [data-lvl-tone='l2'], .aa-zsmenu-pop [data-lvl-tone='pack'], .aa-zsmenu-pop [data-lvl-tone='yaml'] { --aa-zlvl-c:#38bdf8; --aa-zlvl-bg:rgba(56,189,248,0.14); --aa-zlvl-bd:rgba(56,189,248,0.45); }",
      ".aa-zsmenu-pop [data-lvl-tone='radar'] { --aa-zlvl-c:#2dd4bf; --aa-zlvl-bg:rgba(45,212,191,0.14); --aa-zlvl-bd:rgba(45,212,191,0.45); }",
      ".aa-zsmenu-pop [data-lvl-tone='l3'], .aa-zsmenu-pop [data-lvl-tone='chronicle'], .aa-zsmenu-pop [data-lvl-tone='fleet'] { --aa-zlvl-c:#a78bfa; --aa-zlvl-bg:rgba(167,139,250,0.15); --aa-zlvl-bd:rgba(167,139,250,0.46); }",
      ".aa-zsmenu-pop [data-lvl-tone='l35'] { --aa-zlvl-c:#fb923c; --aa-zlvl-bg:rgba(251,146,60,0.15); --aa-zlvl-bd:rgba(251,146,60,0.48); }",
      ".aa-zsmenu-pop [data-lvl-tone='l4'] { --aa-zlvl-c:#fcd34d; --aa-zlvl-bg:rgba(251,191,36,0.15); --aa-zlvl-bd:rgba(251,191,36,0.48); }",
      ".aa-zsmenu-pop [data-lvl-tone='l5'] { --aa-zlvl-c:#c084fc; --aa-zlvl-bg:rgba(192,132,252,0.15); --aa-zlvl-bd:rgba(192,132,252,0.46); }",
      ".aa-zsmenu-pop [data-lvl-tone='guide'], .aa-zsmenu-pop [data-lvl-tone='bar'] { --aa-zlvl-c:#818cf8; --aa-zlvl-bg:rgba(129,140,248,0.15); --aa-zlvl-bd:rgba(129,140,248,0.46); }",
      /* Light WCAG AA Stage Tones */
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l0'] { --aa-zlvl-c:#b91c1c; --aa-zlvl-bg:#fee2e2; --aa-zlvl-bd:#fca5a5; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='sentinel'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='doctor'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='share'] { --aa-zlvl-c:#047857; --aa-zlvl-bg:#d1fae5; --aa-zlvl-bd:#6ee7b7; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l1'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l4'] { --aa-zlvl-c:#b45309; --aa-zlvl-bg:#fef3c7; --aa-zlvl-bd:#fcd34d; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l15'] { --aa-zlvl-c:#a21caf; --aa-zlvl-bg:#fae8ff; --aa-zlvl-bd:#f0abfc; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l2'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='pack'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='yaml'] { --aa-zlvl-c:#0369a1; --aa-zlvl-bg:#e0f2fe; --aa-zlvl-bd:#7dd3fc; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='radar'] { --aa-zlvl-c:#0f766e; --aa-zlvl-bg:#ccfbf1; --aa-zlvl-bd:#5eead4; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l3'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='chronicle'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='fleet'] { --aa-zlvl-c:#6d28d9; --aa-zlvl-bg:#ede9fe; --aa-zlvl-bd:#c4b5fd; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l35'] { --aa-zlvl-c:#c2410c; --aa-zlvl-bg:#ffedd5; --aa-zlvl-bd:#fdba74; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='l5'] { --aa-zlvl-c:#7e22ce; --aa-zlvl-bg:#f3e8ff; --aa-zlvl-bd:#d8b4fe; }",
      ".aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='guide'], .aa-zsmenu-pop[data-aa-theme='light'] [data-lvl-tone='bar'] { --aa-zlvl-c:#4338ca; --aa-zlvl-bg:#e0e7ff; --aa-zlvl-bd:#a5b4fc; }",
    ].join("\n");
    if (!existing) target.appendChild(style);
  }

  function createZoteroAporiaStatusOrbSvg(doc, size) {
    const SVG_NS_URI = "http://www.w3.org/2000/svg";
    const sz = String(size || 14);
    const svg = doc.createElementNS(SVG_NS_URI, "svg");
    svg.setAttribute("viewBox", "0 0 28 28");
    svg.setAttribute("width", sz);
    svg.setAttribute("height", sz);
    svg.setAttribute("aria-hidden", "true");
    const ring = doc.createElementNS(SVG_NS_URI, "path");
    ring.setAttribute("d", "M 19.8 4.2 A 11.4 11.4 0 1 0 23.8 8.2");
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", "var(--aa-zorb-ring, #6366f1)");
    ring.setAttribute("stroke-width", "1.95");
    ring.setAttribute("stroke-linecap", "round");
    const spark = doc.createElementNS(SVG_NS_URI, "circle");
    spark.setAttribute("cx", "22.3");
    spark.setAttribute("cy", "5.7");
    spark.setAttribute("r", "1.65");
    spark.setAttribute("fill", "var(--aa-zorb-spark, #a78bfa)");
    const apex = doc.createElementNS(SVG_NS_URI, "path");
    apex.setAttribute("d", "M 8.6 20.4 L 14 7.0 L 19.4 20.4");
    apex.setAttribute("fill", "none");
    apex.setAttribute("stroke", "var(--aa-zorb-apex, #8b5cf6)");
    apex.setAttribute("stroke-width", "2.05");
    apex.setAttribute("stroke-linecap", "round");
    apex.setAttribute("stroke-linejoin", "round");
    const bar = doc.createElementNS(SVG_NS_URI, "line");
    bar.setAttribute("x1", "10.6");
    bar.setAttribute("y1", "15.8");
    bar.setAttribute("x2", "17.4");
    bar.setAttribute("y2", "15.8");
    bar.setAttribute("stroke", "var(--aa-zorb-bar, #7c3aed)");
    bar.setAttribute("stroke-width", "1.55");
    bar.setAttribute("stroke-linecap", "round");
    const node = doc.createElementNS(SVG_NS_URI, "circle");
    node.setAttribute("cx", "14");
    node.setAttribute("cy", "15.8");
    node.setAttribute("r", "1.8");
    node.setAttribute("fill", "var(--aa-zorb-bar, #7c3aed)");
    node.setAttribute("stroke", "var(--aa-zorb-node, #c4b5fd)");
    node.setAttribute("stroke-width", "0.95");
    svg.append(ring, spark, apex, bar, node);
    return svg;
  }

  function createZoteroStatusMenuRowIconSvg(doc, kind) {
    const SVG_NS_URI = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(SVG_NS_URI, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "13.5");
    svg.setAttribute("height", "13.5");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const addPath = (d) => {
      const p = doc.createElementNS(SVG_NS_URI, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    };
    const addCircle = (cx, cy, r) => {
      const c = doc.createElementNS(SVG_NS_URI, "circle");
      c.setAttribute("cx", String(cx));
      c.setAttribute("cy", String(cy));
      c.setAttribute("r", String(r));
      svg.appendChild(c);
    };
    if (kind === "chronicle") {
      addPath("M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4");
      addPath("M19 17V5a2 2 0 0 0-2-2H4");
      addPath("M15 8h-5M15 12h-5");
    } else if (kind === "kit" || kind === "share") {
      addPath("M16.5 9.4 7.55 4.24");
      addPath("M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z");
      addPath("M3.29 7 12 12l8.71-5M12 22V12");
      addPath("m9 15 2 2 4-4");
    } else if (kind === "pack") {
      addPath("M16.5 9.4 7.55 4.24");
      addPath("M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z");
      addPath("M3.29 7 12 12l8.71-5M12 22V12");
    } else if (kind === "guide") {
      addCircle(18, 18, 3);
      addCircle(6, 6, 3);
      addPath("M6 21V9a9 9 0 0 0 9 9");
    } else if (kind === "library" || kind === "desk") {
      addPath("m16 6 4 14M12 6v14M8 8v12M4 4v16");
    } else if (kind === "sentinel") {
      addPath("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z");
    } else if (kind === "frontier") {
      addCircle(11, 11, 7);
      addPath("m21 21-4.35-4.35M11 8v6M8 11h6");
    } else if (kind === "notetaker") {
      addPath("m9 11-6 6v3h9l3-3");
      addPath("m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4");
    } else if (kind === "digest") {
      addPath("M3 5h18M3 12h18M3 19h18");
    } else if (kind === "qual") {
      addPath("M9 5H2v7l6.29 6.29c.94.94 2.48.94 3.42 0l3.58-3.58c.94-.94.94-2.48 0-3.42L9 5Z");
      addPath("M6 9.01V9");
      addPath("m15 5 6.3 6.3a2.4 2.4 0 0 1 0 3.4L17 19");
    } else if (kind === "cc") {
      addPath("M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z");
    } else if (kind === "triage") {
      addPath("m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z");
      addPath("m14 7 3 3M5 6v4M19 14v4M10 2v2M7 8H3M21 16h-4");
    } else if (kind === "radar") {
      addPath("M19.07 4.93A10 10 0 0 0 6.99 3.34M4 6h.01M2.29 9.62A10 10 0 1 0 21.31 8.35");
      addPath("M16.24 7.76A6 6 0 1 0 8.23 16.67M12 18h.01M17.99 11.66A6 6 0 0 1 15.77 16.67");
      addCircle(12, 12, 2);
      addPath("m13.41 10.59 5.66-5.66");
    } else if (kind === "constellation") {
      addPath("m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z");
    } else if (kind === "matrix") {
      addPath("M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5z");
      addPath("M3 10h18M9 3v18");
    } else if (kind === "loom") {
      addPath("m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z");
      addPath("m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65");
      addPath("m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65");
    } else if (kind === "shield") {
      addPath("M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z");
      addPath("m9 12 2 2 4-4");
    } else if (kind === "fleet") {
      addPath("M9 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v.5");
      addPath("M12 10v4h4");
      addPath("m12 14 1.53-1.53a5 5 0 0 1 8 1.53");
      addPath("M22 22v-4h-4");
      addPath("m22 18-1.53 1.53a5 5 0 0 1-8-1.53");
    } else if (kind === "yaml") {
      addPath("M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3");
      addPath("M14 2v4M8 10v4M16 18v4");
    } else if (kind === "doctor") {
      addPath("M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3");
      addPath("M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4");
      addCircle(20, 10, 2);
    } else if (kind === "bar") {
      addPath("M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z");
      addPath("M2 16h20");
    } else {
      addCircle(12, 12, 10);
      addPath("m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z");
    }
    return svg;
  }

  function resolveZoteroStudyPackMeta(z) {
    try {
      const ttApi = z && z.TaxonomyTriage && !isDeadObj(z.TaxonomyTriage) ? z.TaxonomyTriage.api : null;
      const cc = ttApi && ttApi.CommandCenterCore;
      if (!ttApi || !cc || typeof cc.listUnifiedPacks !== "function") {
        return { hasTriage: false, packName: "", activePack: null, activePackId: "", allPacks: [], objectiveCount: 0, totalDrift: 0, ttApi: null };
      }
      const tc = ttApi.TriageCore || {};
      const profiles = typeof cc.normalizeCommandCenterObjectives === "function"
        ? cc.normalizeCommandCenterObjectives((typeof ttApi.getResearchProfiles === "function" && ttApi.getResearchProfiles()) || []).filter((p) => !p.archived)
        : [];
      const activeTax = (typeof ttApi.resolveTaxonomy === "function" && ttApi.resolveTaxonomy()) || { slots: [] };
      const peers = (typeof ttApi.getSuitePalettePeers === "function" && ttApi.getSuitePalettePeers()) || [];
      const driftInfo = typeof cc.computeSuitePaletteDrift === "function"
        ? cc.computeSuitePaletteDrift(activeTax.slots || [], peers)
        : { driftedCount: 0 };
      const objDrift = typeof cc.isObjectiveDrifted === "function"
        ? profiles.filter((p) => cc.isObjectiveDrifted(p)).length
        : 0;
      const totalDrift = (driftInfo.driftedCount || 0) + objDrift;
      const allPacks = cc.listUnifiedPacks({
        savedPacks: (typeof ttApi.getSavedPacks === "function" && ttApi.getSavedPacks()) || [],
        builtinPacks: typeof tc.getBuiltinDisciplinePacks === "function"
          ? tc.getBuiltinDisciplinePacks()
          : tc.BUILTIN_DISCIPLINE_PACKS || [],
      });
      const activePackId = (typeof ttApi.getActiveStudyPackId === "function" && ttApi.getActiveStudyPackId()) || "";
      const activePack = allPacks.find((p) => p.id === activePackId) || null;
      const packName = activePack ? activePack.name : "Custom";
      return {
        hasTriage: true,
        packName,
        activePack,
        activePackId,
        allPacks,
        objectiveCount: profiles.length,
        totalDrift,
        ttApi,
      };
    } catch (_) {
      return { hasTriage: false, packName: "", activePack: null, activePackId: "", allPacks: [], objectiveCount: 0, totalDrift: 0, ttApi: null };
    }
  }

  function hasAnyOpenObsidianVaultOnDisk() {
    try {
      const svc = typeof Services !== "undefined" && Services ? Services : null;
      if (!svc || !svc.dirsvc || typeof Components === "undefined" || !Components.interfaces?.nsIFile) {
        return false;
      }
      const cands = [
        ["Home", [".config", "obsidian", "obsidian.json"]],
        ["Home", [".var", "app", "md.obsidian.Obsidian", "config", "obsidian", "obsidian.json"]],
        ["Home", ["snap", "obsidian", "current", ".config", "obsidian", "obsidian.json"]],
        ["Home", ["Library", "Application Support", "obsidian", "obsidian.json"]],
        ["AppData", ["obsidian", "obsidian.json"]],
      ];
      for (let c = 0; c < cands.length; c++) {
        try {
          const f = svc.dirsvc.get(cands[c][0], Components.interfaces.nsIFile).clone();
          const segs = cands[c][1];
          for (let i = 0; i < segs.length; i++) f.append(segs[i]);
          if (!f.exists()) continue;
          const fis = Components.classes["@mozilla.org/network/file-input-stream;1"]
            .createInstance(Components.interfaces.nsIFileInputStream);
          fis.init(f, 0x01, 0, 0);
          const sis = Components.classes["@mozilla.org/scriptableinputstream;1"]
            .createInstance(Components.interfaces.nsIScriptableInputStream);
          sis.init(fis);
          const raw = sis.read(sis.available());
          sis.close();
          fis.close();
          if (/"open"\s*:\s*true/.test(String(raw || ""))) return true;
        } catch (_) {}
      }
    } catch (_) {}
    return false;
  }

  function getZoteroConfiguredObsidianVault(z, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    try {
      if (z && z.Prefs && typeof z.Prefs.get === "function") {
        const suiteVault = String(z.Prefs.get("extensions.aporia-atelier.obsidian.vault", true) || "").trim();
        if (suiteVault) return suiteVault;
        const own = String(z.Prefs.get("extensions.taxonomy-triage.obsidian.vault", true) || "").trim();
        if (own) return own;
        if (o.includeNotetakerFallback !== false) {
          const tnt = String(z.Prefs.get("extensions.taxonomy-notetaker.obsidian.vault", true) || "").trim();
          if (tnt) return tnt;
        }
      }
    } catch (_) {}
    return "";
  }

  function isZoteroObsidianBridgeAvailable(z) {
    try {
      if (z && z._aaForceObsidianBridgeAvailable !== undefined) {
        return Boolean(z._aaForceObsidianBridgeAvailable);
      }
      if (getZoteroConfiguredObsidianVault(z)) return true;
      const now = Date.now();
      if (z && z.__aaObsidianBridgeProbe && now - z.__aaObsidianBridgeProbe.ts < 30000) {
        return Boolean(z.__aaObsidianBridgeProbe.ok);
      }
      let ok = false;
      try {
        if (typeof Components !== "undefined" && Components.classes && Components.interfaces) {
          const eps = Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
            ?.getService?.(Components.interfaces.nsIExternalProtocolService);
          if (eps && typeof eps.externalProtocolHandlerExists === "function" && eps.externalProtocolHandlerExists("obsidian")) {
            ok = true;
          }
        }
      } catch (_) {}
      if (!ok) {
        try {
          const svc = typeof Services !== "undefined" && Services ? Services : null;
          if (svc && svc.dirsvc && typeof Components !== "undefined" && Components.interfaces?.nsIFile) {
            const checkRel = (rootKey, relSegs) => {
              try {
                const f = svc.dirsvc.get(rootKey, Components.interfaces.nsIFile).clone();
                for (let i = 0; i < relSegs.length; i++) f.append(relSegs[i]);
                return Boolean(f.exists());
              } catch (_) {
                return false;
              }
            };
            ok =
              checkRel("Home", [".config", "obsidian", "obsidian.json"]) ||
              checkRel("Home", [".var", "app", "md.obsidian.Obsidian", "config", "obsidian", "obsidian.json"]) ||
              checkRel("Home", ["snap", "obsidian", "current", ".config", "obsidian", "obsidian.json"]) ||
              checkRel("Home", ["Library", "Application Support", "obsidian", "obsidian.json"]) ||
              checkRel("AppData", ["obsidian", "obsidian.json"]);
          }
        } catch (_) {}
      }
      if (z && (typeof z === "object" || typeof z === "function")) {
        try { z.__aaObsidianBridgeProbe = { ts: now, ok }; } catch (_) {}
      }
      return ok;
    } catch (_) {
      return false;
    }
  }

  function buildObsidianSuiteUri(z, target, params) {
    const cleanTarget = String(target || "").trim();
    if (!cleanTarget) return "";
    const p = params && typeof params === "object" ? params : {};
    const vault = String(p.vault || getZoteroConfiguredObsidianVault(z, { includeNotetakerFallback: false }) || "").trim();
    const parts = [`target=${encodeURIComponent(cleanTarget)}`];
    if (vault) parts.push(`vault=${encodeURIComponent(vault)}`);
    const extraKeys = ["key", "libraryID", "citekey", "tab", "stageId", "page", "mode"];
    for (let i = 0; i < extraKeys.length; i++) {
      const k = extraKeys[i];
      const v = p[k] !== undefined && p[k] !== null ? String(p[k]).trim() : "";
      if (v) parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    }
    return `obsidian://aporia-atelier?${parts.join("&")}`;
  }

  function isZoteroLaunchUrlStubbed(z) {
    try {
      const fn = z && z.launchURL;
      return typeof fn === "function" && !/getProtocolHandlerInfoFromOS|launchWithURI/.test(Function.prototype.toString.call(fn));
    } catch (_) {
      return false;
    }
  }

  function showZoteroObsidianLaunchToast(z, win, label) {
    try {
      if (!z || typeof z.ProgressWindow !== "function") return;
      const pw = new z.ProgressWindow({ window: win || (typeof z.getMainWindow === "function" ? z.getMainWindow() : undefined), closeOnClick: true });
      pw.changeHeadline("Aporia Atelier → Obsidian");
      pw.addDescription(`Opening ${label || "workspace"} in Obsidian Desktop…`);
      pw.show();
      pw.startCloseTimer(2200);
    } catch (_) {}
  }

  function launchObsidianUriFromZotero(z, uri, win, label) {
    const s = String(uri || "").trim();
    if (!s) return false;
    if (isZoteroLaunchUrlStubbed(z)) {
      z.launchURL(s);
      return true;
    }
    let alwaysOpen = false;
    try {
      alwaysOpen = Boolean(
        z &&
        z.Prefs &&
        typeof z.Prefs.get === "function" &&
        (z.Prefs.get("extensions.aporia-atelier.obsidian.alwaysOpen", true) ||
          z.Prefs.get("extensions.taxonomy-notetaker.obsidian.alwaysOpen", true) ||
          z.Prefs.get("extensions.taxonomy-triage.obsidian.alwaysOpen", true))
      );
      if (!alwaysOpen && typeof Services !== "undefined" && Services?.prompt?.confirmCheck) {
        const check = { value: true };
        const hostWin = win || (z && typeof z.getMainWindow === "function" ? z.getMainWindow() : null) || null;
        const ok = Services.prompt.confirmCheck(
          hostWin,
          "Open in Obsidian",
          `Open ${label || "this Aporia Atelier workspace"} in Obsidian Desktop?`,
          "Always open obsidian:// links without asking",
          check
        );
        if (!ok) return false;
        if (check.value && z && z.Prefs && typeof z.Prefs.set === "function") {
          try { z.Prefs.set("extensions.aporia-atelier.obsidian.alwaysOpen", true, true); } catch (_) {}
          alwaysOpen = true;
        }
      }
    } catch (_) {}

    try {
      if (z && !z.isWin && z.Utilities?.Internal?.Environment?.clearMozillaVariables) {
        z.Utilities.Internal.Environment.clearMozillaVariables();
      }
      if (typeof Services !== "undefined" && Services?.io && typeof Components !== "undefined") {
        const uriObj = Services.io.newURI(s);
        const eps = Components.classes["@mozilla.org/uriloader/external-protocol-service;1"]
          ?.getService?.(Components.interfaces.nsIExternalProtocolService);
        const handler = eps && typeof eps.getProtocolHandlerInfo === "function"
          ? eps.getProtocolHandlerInfo(uriObj.scheme || "obsidian")
          : null;
        if (handler && typeof handler.launchWithURI === "function") {
          if (Components.interfaces?.nsIHandlerInfo) {
            handler.preferredAction = Components.interfaces.nsIHandlerInfo.useSystemDefault;
          }
          handler.alwaysAskBeforeHandling = false;
          if (alwaysOpen) {
            try {
              Components.classes["@mozilla.org/uriloader/handler-service;1"]
                ?.getService?.(Components.interfaces.nsIHandlerService)
                ?.store?.(handler);
            } catch (_) {}
          }
          let winCtx = null;
          try {
            const hostWin = win || (z && typeof z.getMainWindow === "function" ? z.getMainWindow() : null);
            if (hostWin && hostWin.docShell && typeof hostWin.docShell.QueryInterface === "function" && Components.interfaces?.nsIInterfaceRequestor) {
              winCtx = hostWin.docShell.QueryInterface(Components.interfaces.nsIInterfaceRequestor);
            }
          } catch (_) {}
          handler.launchWithURI(uriObj, winCtx);
          showZoteroObsidianLaunchToast(z, win, label);
          return true;
        }
      }
    } catch (_) {}

    if (z && typeof z.launchURL === "function") {
      z.launchURL(s);
      showZoteroObsidianLaunchToast(z, win, label);
      return true;
    }
    return false;
  }

  function launchObsidianSuiteTargetFromZotero(z, win, doc, target, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const forceGuide = Boolean(o.forceGuide);
    if (!forceGuide && isZoteroObsidianBridgeAvailable(z)) {
      const uri = buildObsidianSuiteUri(z, target, o.params);
      if (uri && launchObsidianUriFromZotero(z, uri, win, o.label || target)) {
        return "obsidian-uri";
      }
    }
    if (doc) {
      if (o.guideId && typeof openStudioGuideDialog === "function") {
        const core = getCore();
        if (core && typeof core.getStudioGuideSpec === "function" && core.getStudioGuideSpec(o.guideId)) {
          openStudioGuideDialog(doc, o.guideId);
          return "studio-guide";
        }
      }
      openPipelineGuideDialog(doc, o.stageId || "l0", o.stageId || "overview");
      return "pipeline-guide";
    }
    return "noop";
  }

  function getZoteroStatusBarPipelineSpecs() {
    return [
      { id: "library-sentinel", levelCode: "L0", sortOrder: 0, chronCode: "L0", stageId: "l0", tone: "sentinel", icon: "sentinel", label: "Library Sentinel", role: "Hygiene Workbench", guideId: "library-sentinel" },
      { id: "living-frontier", levelCode: "L0", sortOrder: 0.5, chronCode: "L0", stageId: "l0", tone: "radar", icon: "frontier", label: "Living Frontier", role: "OpenAlex & Chaser", guideId: "library-sentinel" },
      { id: "taxonomy-notetaker", levelCode: "L1", sortOrder: 1, chronCode: "L1", stageId: "l1", tone: "l1", icon: "notetaker", label: "Taxonomy Note-Taker", role: "Nested Tag Tree", guideId: "taxonomy-notetaker" },
      { id: "taxonomy-digest", levelCode: "L1", sortOrder: 2, chronCode: "L1", stageId: "l1", tone: "l1", icon: "digest", label: "Taxonomy Digest", role: "9-Slot Card Builder", guideId: "taxonomy-notetaker" },
      { id: "qualitative-studio", levelCode: "L1.5", widePill: true, sortOrder: 3, chronCode: "L1.5", stageId: "l15", tone: "l15", icon: "qual", label: "Qualitative Studio", role: "CAQDAS & REFI-QDA", guideId: "qualitative-studio" },
      { id: "command-center", levelCode: "L2", sortOrder: 4, chronCode: "L2", stageId: "l2", tone: "l2", icon: "cc", label: "Command Center", role: "8-Tab Hub + Share", guideId: "command-center" },
      { id: "taxonomy-triage", levelCode: "L2", sortOrder: 5, chronCode: "L2", stageId: "l2", tone: "l2", icon: "triage", label: "Taxonomy Triage", role: "Analyze PDFs…", guideId: "taxonomy-triage-studio" },
      { id: "research-radar", levelCode: "L2", sortOrder: 6, chronCode: "L2", stageId: "l2", tone: "radar", icon: "radar", label: "Research Radar", role: "Item-Pane Dossier", guideId: "research-radar" },
      { id: "taxonomy-constellation", levelCode: "L3", sortOrder: 7, chronCode: "L3", stageId: "l3", tone: "l3", icon: "constellation", label: "Taxonomy Constellation", role: "Epistemic Graph", guideId: "taxonomy-constellation" },
      { id: "synthesis-matrix", levelCode: "L3", sortOrder: 7.5, chronCode: "L3", stageId: "l3", tone: "l3", icon: "matrix", label: "Synthesis Matrix", role: "5-Lens Corpus Table", guideId: "taxonomy-constellation" },
      { id: "evidence-loom", levelCode: "L3.5", widePill: true, sortOrder: 8, chronCode: "L3.5", stageId: "l35", tone: "l35", icon: "loom", label: "Evidence Loom", role: "Manuscript & R&R", guideId: "evidence-loom" },
      { id: "citation-provenance", levelCode: "L4", sortOrder: 9, chronCode: "L4", stageId: "l4", tone: "l4", icon: "shield", label: "Citation Provenance", role: "Quote & Retraction Audit", guideId: "citation-provenance" },
      { id: "atelier-organon", levelCode: "L5", sortOrder: 10, chronCode: "L5", stageId: "l5-ai", tone: "l5", icon: "organon", label: "Atelier Organon", role: "AI Workbench", guideId: "atelier-organon" },
    ];
  }

  function getZoteroObsidianSubmenuSpecs() {
    return [
      { id: "zotero-desk", levelCode: "L0", tone: "l0", icon: "library", label: "Zotero Desk", role: "Library & Loupe ↗", obsidianTarget: "zotero-desk", guideId: "zotero-desk", stageId: "l0" },
      { id: "living-frontier-obs", levelCode: "L0", tone: "radar", icon: "frontier", label: "Living Frontier", role: "OpenAlex & Chaser ↗", obsidianTarget: "living-frontier", guideId: "library-sentinel", stageId: "l0" },
      { id: "qualitative-studio-obs", levelCode: "L1.5", widePill: true, tone: "l15", icon: "qual", label: "Qualitative Studio", role: "Vault CAQDAS ↗", obsidianTarget: "qualitative-studio", guideId: "qualitative-studio", stageId: "l15" },
      { id: "command-center-obs", levelCode: "L2", tone: "l2", icon: "cc", label: "Command Center", role: "Vault Hub ↗", obsidianTarget: "command-center", guideId: "command-center", stageId: "l2" },
      { id: "package-builder", levelCode: "KIT", widePill: true, tone: "share", icon: "kit", label: "Package Builder", role: "6-Bay .zip ↗", obsidianTarget: "package-builder", guideId: "command-center", stageId: "l2" },
      { id: "synthesis-matrix-obs", levelCode: "L3", tone: "l3", icon: "matrix", label: "Synthesis Matrix (.base)", role: "Obsidian Bases ↗", obsidianTarget: "synthesis-matrix", guideId: "taxonomy-constellation", stageId: "l3" },
      { id: "evidence-loom-obs", levelCode: "L3.5", widePill: true, tone: "l35", icon: "loom", label: "Evidence Loom", role: "Vault Outliner ↗", obsidianTarget: "evidence-loom", guideId: "evidence-loom", stageId: "l35" },
      { id: "citation-provenance-obs", levelCode: "L4", tone: "l4", icon: "shield", label: "Citation Provenance", role: "Vault Gutter ↗", obsidianTarget: "citation-provenance", guideId: "citation-provenance", stageId: "l4" },
      { id: "atelier-organon-obs", levelCode: "L5", tone: "l5", icon: "organon", label: "Atelier Organon", role: "Vault AI Chat ↗", obsidianTarget: "atelier-organon", guideId: "atelier-organon", stageId: "l5-ai" },
      { id: "vault-fleet-sync", levelCode: "L5", tone: "fleet", icon: "fleet", label: "Vault Fleet Sync", role: "Multi-Vault ↗", obsidianTarget: "vault-fleet-sync", guideId: "vault-fleet-sync", stageId: "l5-fleet" },
      { id: "yaml-schema", levelCode: "YAML", widePill: true, tone: "yaml", icon: "yaml", label: "YAML Property Map", role: "Frontmatter Keys ↗", obsidianTarget: "yaml-schema", stageId: "l3" },
    ];
  }

  function isZoteroPipelineSpecAvailable(z, spec) {
    if (!z || !spec) return false;
    if (spec.host === "obsidian") return isZoteroObsidianBridgeAvailable(z);
    if (spec.id === "library-sentinel" || spec.id === "living-frontier") return Boolean(z.LibrarySentinel && !isDeadObj(z.LibrarySentinel));
    if (spec.id === "taxonomy-notetaker" || spec.id === "taxonomy-digest") return Boolean(z.TaxonomyNotetaker && !isDeadObj(z.TaxonomyNotetaker));
    if (spec.id === "qualitative-studio") return Boolean(z.QualitativeStudio && !isDeadObj(z.QualitativeStudio));
    if (spec.id === "command-center" || spec.id === "taxonomy-triage" || spec.id === "research-radar") {
      return Boolean(z.TaxonomyTriage && !isDeadObj(z.TaxonomyTriage));
    }
    if (spec.id === "taxonomy-constellation" || spec.id === "synthesis-matrix") {
      return Boolean(z.TaxonomyConstellation && !isDeadObj(z.TaxonomyConstellation));
    }
    if (spec.id === "evidence-loom") return Boolean(z.EvidenceLoom && !isDeadObj(z.EvidenceLoom));
    if (spec.id === "citation-provenance") return Boolean(z.CitationProvenance && !isDeadObj(z.CitationProvenance));
    if (spec.id === "atelier-organon") return Boolean(z.AtelierOrganon && !isDeadObj(z.AtelierOrganon));
    return false;
  }

  const ZOTERO_UNIFIED_ORB_TIP =
    "Aporia Atelier — Click for L0 → L5 Suite & Active Study menu · Shift+Click for Command Center";
  const ZOTERO_UNIFIED_ORB_SELECTOR = [
    ".aa-sguide-orb-btn",
    ".aa-zdoc-orb-btn",
    ".aa-zpipe-orb-btn",
    ".zls-pane-aa-mark",
    ".tpt-zradar-aa-mark",
    ".zcp-pane-aa-mark",
    ".zao-pane-aa-btn",
    ".zao-pane-aa-mark",
    "[class*='-aa-corner-seal']",
    "[class*='-aa-seal']",
    "[class*='-aa-orb']",
    "[class*='-aa-mark']",
    "[class*='-aa-btn']:not(.tnt-tool)",
    "[id$='-aa-seal']",
    "[id$='-aa-orb']",
    "[id$='-aa-mark']",
    "[id$='-aa-btn']:not(.tnt-tool)",
  ].join(", ");

  function resolveZoteroOrbStageId(anchorEl, doc) {
    try {
      if (anchorEl && typeof anchorEl.closest === "function") {
        const toneHost = anchorEl.closest("[data-aa-tone]");
        const tone = toneHost && typeof toneHost.getAttribute === "function"
          ? String(toneHost.getAttribute("data-aa-tone") || "").toLowerCase()
          : "";
        if (tone === "sentinel" || tone === "l0") return "l0";
        if (tone === "notetaker" || tone === "l1") return "l1";
        if (tone === "triage" || tone === "radar" || tone === "cc" || tone === "l2") return "l2";
        if (tone === "constellation" || tone === "l3") return "l3";
        if (tone === "provenance" || tone === "shield" || tone === "l4") return "l4";
        if (tone === "organon" || tone === "doctor" || tone === "l5") return "l5-ai";
      }
      const sig = `${(anchorEl && anchorEl.id) || ""} ${(anchorEl && anchorEl.className) || ""} ${(doc && doc.location && doc.location.href) || ""}`.toLowerCase();
      if (/\bzls\b|zls-|library-sentinel|sentinel\.xhtml/.test(sig)) return "l0";
      if (/\btnt\b|tnt-|taxonomy-notetaker|tag-tree|digest\.xhtml/.test(sig)) return "l1";
      if (/\btpt\b|tpt-|taxonomy-triage|zradar|command-center|triage-dialog/.test(sig)) return "l2";
      if (/\btct\b|tct-|taxonomy-constellation|constellation\.xhtml|synthesis-matrix\.xhtml/.test(sig)) return "l3";
      if (/\bzcp\b|zcp-|citation-provenance|provenance\.xhtml/.test(sig)) return "l4";
      if (/\bzao\b|zao-|atelier-organon|organon\.xhtml|zdoc/.test(sig)) return "l5-ai";
    } catch (_) {}
    return "l0";
  }

  function openZoteroCommandCenterFromOrb(win, doc, anchorEl) {
    const targetDoc = doc || (anchorEl && anchorEl.ownerDocument) || (win && win.document) || null;
    const targetWin = win || (targetDoc && targetDoc.defaultView) || null;
    if (targetDoc) dismissZoteroSuiteStatusMenu(targetDoc);
    const z = getZoteroRef(targetWin);
    const mainWin = resolveMainZoteroCompartment(targetWin, z) || targetWin;
    try {
      const tt = z && z.TaxonomyTriage && !isDeadObj(z.TaxonomyTriage) ? z.TaxonomyTriage : null;
      const openFn = tt && ((tt.api && tt.api.openCommandCenterWindow) || tt.openCommandCenterWindow);
      if (typeof openFn === "function") {
        openFn.call(tt.api || tt, { parentWin: mainWin, tab: "cockpit" });
        return "command-center";
      }
    } catch (_) {}
    if (targetDoc) {
      openPipelineGuideDialog(targetDoc, resolveZoteroOrbStageId(anchorEl, targetDoc) || "l2", "overview");
      return "pipeline-guide-fallback";
    }
    return "noop";
  }

  function findEmbeddingFrameInHostDoc(hostDoc, childWin) {
    if (!hostDoc || !childWin || typeof hostDoc.querySelectorAll !== "function") return null;
    const matchInRoot = (rootNode) => {
      if (!rootNode || typeof rootNode.querySelectorAll !== "function") return null;
      const frames = rootNode.querySelectorAll("browser, iframe, frame, editor");
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        try {
          if (f && f.contentWindow === childWin) return f;
        } catch (_) {}
      }
      const hosts = rootNode.querySelectorAll("note-editor, zotero-note-editor, item-pane, #zotero-item-pane-content *");
      for (let i = 0; i < hosts.length; i++) {
        const sr = hosts[i] && hosts[i].shadowRoot;
        if (sr) {
          const hit = matchInRoot(sr);
          if (hit) return hit;
        }
      }
      return null;
    };
    return matchInRoot(hostDoc);
  }

  function translateRectToHostWindow(rawEl, subWin, hostWin, hostDoc) {
    const isPlainRect = rawEl && typeof rawEl.getBoundingClientRect !== "function" && typeof rawEl.left === "number" && typeof rawEl.top === "number";
    if (!rawEl || (typeof rawEl.getBoundingClientRect !== "function" && !isPlainRect)) {
      return { left: 12, right: 42, top: 44, bottom: 74, width: 30, height: 30 };
    }
    const r = isPlainRect ? rawEl : rawEl.getBoundingClientRect();
    const startWin = subWin || (rawEl.ownerDocument && rawEl.ownerDocument.defaultView) || null;
    if (!startWin || !hostWin || startWin === hostWin) {
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    }
    let dx = 0;
    let dy = 0;
    let cur = startWin;
    let translated = false;
    for (let depth = 0; depth < 8 && cur && cur !== hostWin; depth++) {
      let fe = null;
      try {
        fe =
          cur.frameElement ||
          (cur.browsingContext && cur.browsingContext.embedderElement) ||
          (cur.docShell && cur.docShell.chromeEventHandler) ||
          null;
      } catch (_) {
        fe = null;
      }
      if (!fe && hostDoc) {
        fe = findEmbeddingFrameInHostDoc(hostDoc, cur);
      }
      if (!fe || typeof fe.getBoundingClientRect !== "function") break;
      const fr = fe.getBoundingClientRect();
      dx += (fr.left || 0) + (Number(fe.clientLeft) || 0);
      dy += (fr.top || 0) + (Number(fe.clientTop) || 0);
      translated = true;
      const nextWin = (fe.ownerDocument && fe.ownerDocument.defaultView) || (cur.parent !== cur ? cur.parent : null);
      if (!nextWin || nextWin === cur) break;
      cur = nextWin;
    }
    if (!translated && Number.isFinite(startWin.mozInnerScreenX) && Number.isFinite(hostWin.mozInnerScreenX)) {
      dx = startWin.mozInnerScreenX - hostWin.mozInnerScreenX;
      dy = startWin.mozInnerScreenY - hostWin.mozInnerScreenY;
    }
    return {
      left: r.left + dx,
      right: r.right + dx,
      top: r.top + dy,
      bottom: r.bottom + dy,
      width: r.width,
      height: r.height,
    };
  }

  function resolveZoteroOrbAnchorRectInHost(anchorEl, hostWin, hostDoc) {
    const virt = (anchorEl && anchorEl.__aaHostVirtualAnchor) ? anchorEl.__aaHostVirtualAnchor : anchorEl;
    if (virt && virt.__aaRawElement) {
      return translateRectToHostWindow(virt.__aaRawElement, virt.__aaSubWin, hostWin, hostDoc);
    }
    if (virt && virt.ownerDocument && hostDoc && virt.ownerDocument !== hostDoc) {
      return translateRectToHostWindow(virt, virt.ownerDocument.defaultView, hostWin, hostDoc);
    }
    if (virt && typeof virt.getBoundingClientRect === "function") {
      return virt.getBoundingClientRect();
    }
    return { left: 12, right: 42, top: 44, bottom: 74, width: 30, height: 30 };
  }

  function handleZoteroAporiaOrbActivation(win, doc, anchorEl, ev, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const effAnchor = (anchorEl && anchorEl.__aaHostVirtualAnchor) ? anchorEl.__aaHostVirtualAnchor : anchorEl;
    const targetDoc = doc || (effAnchor && effAnchor.ownerDocument) || (win && win.document) || null;
    const targetWin = win || (targetDoc && targetDoc.defaultView) || null;
    if (ev && ev.shiftKey) {
      return openZoteroCommandCenterFromOrb(targetWin, targetDoc, effAnchor);
    }
    const ctrl = o.ctrl || (targetWin && targetWin.__aaZoteroStatusBarCtrl) || null;
    const stageId = o.stageId || resolveZoteroOrbStageId(effAnchor, targetDoc);
    openZoteroSuiteStatusMenu(targetWin, targetDoc, effAnchor, ctrl, {
      stageId,
      hideBarToggle: o.hideBarToggle,
    });
    return "suite-menu";
  }

  const UNIFIED_ZOTERO_ORBS_REV = 22;

  function bindUnifiedZoteroOrbsInDoc(doc, win) {
    const targetDoc = doc || (win && win.document) || null;
    if (!targetDoc || typeof targetDoc.addEventListener !== "function") return;
    const targetWin = win || targetDoc.defaultView || null;
    const boot = getBootstrapSingleton(targetWin, _selfApiRef);
    if (boot && typeof boot.bindUnifiedZoteroOrbsInDoc === "function") {
      return boot.bindUnifiedZoteroOrbsInDoc(targetDoc, targetWin);
    }
    try {
      bindZoteroChartStagesInDoc(targetDoc, targetWin);
    } catch (_) {}

    const normalizeOrb = (orbEl) => {
      if (!orbEl || typeof orbEl.setAttribute !== "function") return;
      if (orbEl.getAttribute("title") !== ZOTERO_UNIFIED_ORB_TIP) {
        orbEl.setAttribute("title", ZOTERO_UNIFIED_ORB_TIP);
      }
      if (orbEl.getAttribute("aria-label") !== ZOTERO_UNIFIED_ORB_TIP) {
        orbEl.setAttribute("aria-label", ZOTERO_UNIFIED_ORB_TIP);
      }
      if (orbEl.style) orbEl.style.cursor = "pointer";
      const tag = String(orbEl.tagName || orbEl.localName || "").toLowerCase();
      if (tag !== "button" && tag !== "toolbarbutton") {
        if (!orbEl.hasAttribute("role")) orbEl.setAttribute("role", "button");
        if (!orbEl.hasAttribute("tabindex")) orbEl.setAttribute("tabindex", "0");
      }
    };

    try {
      if (typeof targetDoc.querySelectorAll === "function") {
        targetDoc.querySelectorAll(ZOTERO_UNIFIED_ORB_SELECTOR).forEach(normalizeOrb);
      }
    } catch (_) {}

    if (
      targetDoc.__aaUnifiedZoteroOrbsRev === UNIFIED_ZOTERO_ORBS_REV &&
      typeof targetDoc.__aaUnifiedZoteroOrbsCleanup === "function" &&
      !isDeadObj(targetDoc.__aaUnifiedZoteroOrbsCleanup) &&
      !isClosedWinGlobal(targetDoc.__aaUnifiedZoteroOrbsCleanup)
    ) {
      return;
    }
    if (typeof targetDoc.__aaUnifiedZoteroOrbsCleanup === "function") {
      try { targetDoc.__aaUnifiedZoteroOrbsCleanup(); } catch (_) {}
    }

    const findOrb = (t) => {
      if (!t || typeof t.closest !== "function") return null;
      const hit = t.closest(ZOTERO_UNIFIED_ORB_SELECTOR);
      if (!hit) return null;
      if (typeof hit.getAttribute === "function" && hit.getAttribute("aria-hidden") === "true") return null;
      return hit;
    };

    const onMouseOver = (ev) => {
      const orbEl = findOrb(ev && ev.target);
      if (orbEl) normalizeOrb(orbEl);
    };

    const onClick = (ev) => {
      if (!ev || (typeof ev.button === "number" && ev.button !== 0)) return;
      const orbEl = findOrb(ev.target);
      if (!orbEl) return;
      normalizeOrb(orbEl);
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      handleZoteroAporiaOrbActivation(targetWin, targetDoc, orbEl, ev);
    };

    const onKeyDown = (ev) => {
      if (!ev || (ev.key !== "Enter" && ev.key !== " ")) return;
      const orbEl = findOrb(ev.target);
      if (!orbEl) return;
      normalizeOrb(orbEl);
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      handleZoteroAporiaOrbActivation(targetWin, targetDoc, orbEl, ev);
    };

    const cleanup = () => {
      try { targetDoc.removeEventListener("mouseover", onMouseOver, true); } catch (_) {}
      try { targetDoc.removeEventListener("click", onClick, true); } catch (_) {}
      try { targetDoc.removeEventListener("keydown", onKeyDown, true); } catch (_) {}
      delete targetDoc.__aaUnifiedZoteroOrbsCleanup;
      delete targetDoc.__aaUnifiedZoteroOrbsRev;
    };

    targetDoc.addEventListener("mouseover", onMouseOver, true);
    targetDoc.addEventListener("click", onClick, true);
    targetDoc.addEventListener("keydown", onKeyDown, true);
    targetDoc.__aaUnifiedZoteroOrbsCleanup = cleanup;
    targetDoc.__aaUnifiedZoteroOrbsRev = UNIFIED_ZOTERO_ORBS_REV;
    if (targetWin) bindSafeWindowTeardown(targetWin, cleanup);
  }

  function launchZoteroPipelineSpec(z, win, doc, spec, ev) {
    if (!spec || !doc) return;
    if (spec.host === "obsidian") {
      launchObsidianSuiteTargetFromZotero(z, win, doc, spec.obsidianTarget || spec.id, {
        label: spec.label,
        guideId: spec.guideId,
        stageId: spec.stageId || "l0",
        forceGuide: Boolean(ev && ev.altKey),
      });
      return;
    }
    if (!isZoteroPipelineSpecAvailable(z, spec)) {
      if (spec.guideId && typeof openStudioGuideDialog === "function") {
        const core = getCore();
        if (core && typeof core.getStudioGuideSpec === "function" && core.getStudioGuideSpec(spec.guideId)) {
          openStudioGuideDialog(doc, spec.guideId);
          return;
        }
      }
      openPipelineGuideDialog(doc, spec.stageId || "l0", spec.stageId || "overview");
      return;
    }
    const mainWin = resolveMainZoteroCompartment(win, z) || win;
    const mainDoc = (mainWin && mainWin.document) || doc;
    try {
      if (spec.id === "living-frontier") {
        const ls = z.LibrarySentinel;
        const fn = ls && (ls.openWindow || ls.openWorkspace || ls.openSentinelWindow || ls.api?.openWorkspace);
        if (fn) fn.call(ls.openWindow ? ls : (ls.api || ls), { parentWin: mainWin, tab: "frontier", initialTab: "frontier" });
        return;
      }
      if (spec.id === "taxonomy-digest") {
        const nt = z.TaxonomyNotetaker;
        const fn = nt && (nt.api?.openDigestForCollectionOrLibrary || nt.openDigestWindow || nt.api?.openDigestWindow || nt.openTagTreeWindow);
        if (fn) fn.call(nt.api || nt, mainWin);
        return;
      }
      if (spec.id === "command-center") {
        const tt = z.TaxonomyTriage;
        const fn = tt && (tt.api?.openCommandCenterWindow || tt.openCommandCenterWindow);
        if (fn) fn.call(tt.api || tt, { parentWin: mainWin, tab: "objectives" });
        return;
      }
      if (spec.id === "synthesis-matrix") {
        const tc = z.TaxonomyConstellation;
        const fn = tc && (tc.api?.openSynthesisMatrixWindow || tc.openSynthesisMatrixWindow);
        if (fn) fn.call(tc.api || tc, { parentWin: mainWin });
        return;
      }
      if (spec.id === "taxonomy-triage") {
        const tt = z.TaxonomyTriage;
        if (tt && tt.api && typeof tt.api.runInteractive === "function") {
          tt.api.runInteractive();
        } else if (tt && tt.api && typeof tt.api.openCommandCenterWindow === "function") {
          tt.api.openCommandCenterWindow({ parentWin: mainWin, tab: "cockpit" });
        }
        return;
      }
      if (spec.id === "research-radar") {
        if (mainWin && typeof mainWin.focus === "function") {
          try { mainWin.focus(); } catch (_) {}
        }
        const itemPane = mainDoc.getElementById("zotero-item-pane");
        if (itemPane && itemPane.hasAttribute("collapsed")) {
          itemPane.removeAttribute("collapsed");
        }
        const splitter = mainDoc.getElementById("zotero-items-splitter");
        if (splitter && splitter.getAttribute("state") === "collapsed") {
          splitter.setAttribute("state", "open");
        }
        const radarEl = mainDoc.querySelector(".tpt-zradar-root, [data-pane*='research-radar'], [id*='research-radar']");
        if (radarEl && typeof radarEl.scrollIntoView === "function") {
          const sec =
            String(radarEl.localName || radarEl.tagName || "").toLowerCase() === "collapsible-section"
              ? radarEl
              : (typeof radarEl.closest === "function" ? radarEl.closest("collapsible-section") : null);
          if (sec) {
            try { sec.open = true; } catch (_) {}
            if (typeof sec.hasAttribute === "function" && sec.hasAttribute("collapsed")) sec.removeAttribute("collapsed");
            if (sec.style && typeof sec.style.setProperty === "function") sec.style.setProperty("--open-height", "auto");
          }
          radarEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }
      const b = getZoteroStageBinding(z, spec.stageId);
      if (b && b.installed && typeof b.open === "function") {
        b.open(mainWin);
        return;
      }
    } catch (_) {}
    openPipelineGuideDialog(doc, spec.stageId || "l0", spec.stageId || "overview");
  }

  function dismissZoteroSuiteStatusMenu(doc) {
    if (!doc || typeof doc.getElementById !== "function") return;
    const sub = doc.getElementById(ZOTERO_STATUS_PACK_SUB_ID);
    if (sub && sub.parentNode) sub.parentNode.removeChild(sub);
    const obsSub = doc.getElementById(ZOTERO_STATUS_OBS_SUB_ID);
    if (obsSub && obsSub.parentNode) obsSub.parentNode.removeChild(obsSub);
    const pop = doc.getElementById(ZOTERO_STATUS_MENU_ID);
    if (pop) {
      if (typeof pop.__aaClose === "function") {
        pop.__aaClose();
      } else if (pop.parentNode) {
        pop.parentNode.removeChild(pop);
      }
    }
  }

  function openZoteroSuiteStatusMenu(win, doc, anchorEl, ctrl, menuOpts) {
    if (!win || !doc || !anchorEl) return;
    const boot = getBootstrapSingleton(win, _selfApiRef);
    if (
      boot &&
      typeof boot.openZoteroSuiteStatusMenu === "function" &&
      (Number(boot._rev) || 0) > (Number(_selfApiRef && _selfApiRef._rev) || 0)
    ) {
      return boot.openZoteroSuiteStatusMenu(win, doc, anchorEl, ctrl, menuOpts);
    }
    const mOpts = menuOpts && typeof menuOpts === "object" ? menuOpts : {};
    const existing = doc.getElementById(ZOTERO_STATUS_MENU_ID);
    if (existing) {
      const wasSameAnchor = existing.__aaAnchorEl === anchorEl;
      dismissZoteroSuiteStatusMenu(doc);
      if (wasSameAnchor) return;
    }
    ensureZoteroSuiteStatusStyle(doc);
    const z = getZoteroRef(win);
    const mainWin = resolveMainZoteroCompartment(win, z) || win;
    const core = getCore();
    const theme = detectTheme(doc);
    const mode = getZoteroStatusBarMode(z);
    const packMeta = resolveZoteroStudyPackMeta(z);
    const originStageId = mOpts.stageId || resolveZoteroOrbStageId(anchorEl, doc) || "l0";

    let studyName = "Active Research Study";
    let traffic = null;
    try {
      const rt = core ? getZoteroChronicleRuntime(z, core) : (z && z.AporiaStudyChronicle);
      const activeChron = rt && typeof rt.getActiveChronicle === "function" ? rt.getActiveChronicle() : null;
      if (activeChron && activeChron.studyName) studyName = String(activeChron.studyName).trim();
      if (rt && typeof rt.getTrafficLights === "function") traffic = rt.getTrafficLights(activeChron);
    } catch (_) {}

    const shortStudy = studyName.length > 20 ? `${studyName.slice(0, 19)}…` : studyName;
    const recordedStages = traffic ? (traffic.greenCount || 0) + (traffic.orangeCount || 0) : 0;
    const chronLed = traffic && traffic.orangeCount > 0 ? "orange" : recordedStages > 0 ? "green" : "";

    const pop = h(doc, "div", "aa-zsmenu-pop");
    pop.setAttribute("id", ZOTERO_STATUS_MENU_ID);
    pop.setAttribute("role", "menu");
    pop.setAttribute("data-aa-theme", theme);
    pop.__aaAnchorEl = anchorEl;
    anchorEl.classList.add("is-open");

    let packSubEl = null;
    const closePackSub = () => {
      if (packSubEl && packSubEl.parentNode) packSubEl.parentNode.removeChild(packSubEl);
      packSubEl = null;
    };
    let obsSubEl = null;
    const closeObsSub = () => {
      if (obsSubEl && obsSubEl.parentNode) obsSubEl.parentNode.removeChild(obsSubEl);
      obsSubEl = null;
    };

    let closed = false;
    const closeAll = () => {
      if (closed) return;
      closed = true;
      closePackSub();
      closeObsSub();
      anchorEl.classList.remove("is-open");
      try { doc.removeEventListener("mousedown", onDocDown, true); } catch (_) {}
      try { win.removeEventListener("keydown", onKeyDown, true); } catch (_) {}
      try { win.removeEventListener("blur", closeAll, false); } catch (_) {}
      if (pop.parentNode) pop.parentNode.removeChild(pop);
    };
    pop.__aaClose = closeAll;

    const addKicker = (txt, withOrb) => {
      const k = h(doc, "div", "aa-zsmenu-kicker");
      if (withOrb) k.appendChild(createZoteroAporiaStatusOrbSvg(doc, 13.5));
      k.appendChild(h(doc, "span", "", txt));
      pop.appendChild(k);
    };

    const addMenuRow = (rowOpts) => {
      const btn = h(doc, "button", `aa-zsmenu-item${rowOpts.inactive ? " is-inactive" : ""}`);
      btn.setAttribute("type", "button");
      btn.setAttribute("role", "menuitem");
      if (rowOpts.tone) btn.setAttribute("data-lvl-tone", rowOpts.tone);
      const ico = h(doc, "span", "aa-zsmenu-ico");
      ico.appendChild(createZoteroStatusMenuRowIconSvg(doc, rowOpts.icon));
      btn.appendChild(ico);

      if (rowOpts.pill) {
        const pill = h(doc, "span", `aa-zsmenu-lvl-pill${rowOpts.widePill ? " is-wide" : ""}`, rowOpts.pill);
        if (rowOpts.tone) pill.setAttribute("data-lvl-tone", rowOpts.tone);
        btn.appendChild(pill);
      }

      btn.appendChild(h(doc, "span", "aa-zsmenu-name", rowOpts.label));

      if (rowOpts.role || rowOpts.ledLight) {
        const meta = h(doc, "span", "aa-zsmenu-meta");
        if (rowOpts.ledLight === "green" || rowOpts.ledLight === "orange") {
          meta.appendChild(h(doc, "span", `aa-zsmenu-led is-${rowOpts.ledLight}`));
        }
        if (rowOpts.role) {
          meta.appendChild(h(doc, `span`, `aa-zsmenu-role${rowOpts.drifted ? " is-drifted" : ""}`, rowOpts.role));
        }
        btn.appendChild(meta);
      }

      if (rowOpts.tip) {
        btn.setAttribute("title", rowOpts.tip);
      }
      btn.addEventListener("mouseenter", () => {
        if (!rowOpts.keepPackSub) closePackSub();
        if (!rowOpts.keepObsSub) closeObsSub();
      });
      if (typeof rowOpts.onClick === "function") {
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (rowOpts.closeOnClick !== false) closeAll();
          rowOpts.onClick(ev, btn);
        });
      }
      pop.appendChild(btn);
      return btn;
    };

    // Section 1: Active Global Study & Orchestration
    addKicker("ACTIVE GLOBAL STUDY & ORCHESTRATION", true);

    addMenuRow({
      pill: "L0–L5",
      widePill: true,
      tone: "chronicle",
      icon: "chronicle",
      label: "Study Chronicle",
      role: `${shortStudy} · ${recordedStages}/8`,
      ledLight: chronLed,
      onClick: () => {
        if (packMeta.hasTriage && packMeta.ttApi && typeof packMeta.ttApi.openCommandCenterWindow === "function") {
          packMeta.ttApi.openCommandCenterWindow({ parentWin: mainWin, tab: "chronicle" });
        } else {
          openPipelineGuideDialog(doc, originStageId || "l2", "chronicle");
        }
      },
    });

    if (packMeta.hasTriage && packMeta.allPacks.length > 0) {
      const shortPack = packMeta.packName.length > 18 ? `${packMeta.packName.slice(0, 17)}…` : packMeta.packName;
      const packRole = `${packMeta.objectiveCount} Obj${packMeta.totalDrift > 0 ? ` · ${packMeta.totalDrift} Drift` : ""} ▸`;
      const openPackSubmenu = (packRowBtn) => {
        if (packSubEl && packSubEl.isConnected) return;
        closePackSub();
        const sub = h(doc, "div", "aa-zsmenu-pop is-pack-sub");
        sub.setAttribute("id", ZOTERO_STATUS_PACK_SUB_ID);
        sub.setAttribute("role", "menu");
        sub.setAttribute("data-aa-theme", theme);

        const manageBtn = h(doc, "button", "aa-zsmenu-item");
        manageBtn.setAttribute("type", "button");
        manageBtn.setAttribute("data-lvl-tone", "l2");
        const mIco = h(doc, "span", "aa-zsmenu-ico");
        mIco.appendChild(createZoteroStatusMenuRowIconSvg(doc, "cc"));
        const mPill = h(doc, "span", "aa-zsmenu-lvl-pill", "L2");
        mPill.setAttribute("data-lvl-tone", "l2");
        manageBtn.append(mIco, mPill, h(doc, "span", "aa-zsmenu-name", "Manage Study Packs & Objectives…"));
        manageBtn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          closeAll();
          if (packMeta.ttApi && typeof packMeta.ttApi.openCommandCenterWindow === "function") {
            packMeta.ttApi.openCommandCenterWindow({ parentWin: mainWin, tab: "packs" });
          }
        });
        sub.appendChild(manageBtn);
        sub.appendChild(h(doc, "div", "aa-zsmenu-sep"));

        for (const pack of packMeta.allPacks.slice(0, 12)) {
          const isCur = Boolean(packMeta.activePackId && packMeta.activePackId === pack.id);
          const pBtn = h(doc, "button", "aa-zsmenu-item");
          pBtn.setAttribute("type", "button");
          pBtn.appendChild(h(doc, "span", "aa-zsmenu-pack-chk", isCur ? "✓" : ""));
          pBtn.appendChild(h(doc, "span", "aa-zsmenu-name", `${pack.icon ? pack.icon + " " : ""}${pack.name}`));
          pBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            closeAll();
            try {
              if (packMeta.ttApi && typeof packMeta.ttApi.installStudyPack === "function") {
                packMeta.ttApi.installStudyPack(pack, "full");
              }
              if (ctrl && typeof ctrl.refresh === "function") ctrl.refresh();
            } catch (_) {}
          });
          sub.appendChild(pBtn);
        }

        (doc.body || doc.documentElement).appendChild(sub);
        packSubEl = sub;
        const pRect = pop.getBoundingClientRect();
        const rRect = packRowBtn.getBoundingClientRect();
        const sRect = sub.getBoundingClientRect();
        const vw = win.innerWidth || 1280;
        const vh = win.innerHeight || 900;
        let subLeft = Math.round(pRect.left - sRect.width - 4);
        if (subLeft < 6) {
          subLeft = Math.min(Math.max(6, vw - sRect.width - 6), Math.round(pRect.right + 4));
        }
        const subTop = Math.max(8, Math.min(Math.round(vh - sRect.height - 8), Math.round(rRect.top - 6)));
        sub.style.left = `${subLeft}px`;
        sub.style.top = `${subTop}px`;
      };

      const packBtn = addMenuRow({
        pill: "PACK",
        widePill: true,
        tone: "pack",
        icon: "pack",
        label: `Study Pack: ${shortPack}`,
        role: packRole,
        drifted: packMeta.totalDrift > 0,
        keepPackSub: true,
        closeOnClick: false,
        onClick: (_ev, btn) => {
          if (packSubEl && packSubEl.isConnected) closePackSub();
          else openPackSubmenu(btn);
        },
      });
      packBtn.addEventListener("mouseenter", () => openPackSubmenu(packBtn));
    }

    const zShareCartStore = getZoteroShareKitCartStore(mainWin);
    const zStagedCnt = zShareCartStore && Array.isArray(zShareCartStore.items) ? zShareCartStore.items.length : 0;
    addMenuRow({
      pill: "KIT",
      widePill: true,
      tone: "share",
      icon: "kit",
      label: "Share Kit & Package Builder",
      role: zStagedCnt > 0 ? `${zStagedCnt} Staged · 6-Bay .zip` : "6-Bay .zip & Cart",
      ledLight: zStagedCnt > 0 ? "green" : "",
      tip: "Open 6-Bay Colleague Package Builder in Command Center · Shift+Click for quick Global Share Kit Cart drawer",
      onClick: (clickEv) => {
        const useDrawer = Boolean(
          (clickEv && (clickEv.shiftKey || clickEv.altKey)) ||
          !(packMeta.hasTriage && packMeta.ttApi && typeof packMeta.ttApi.openCommandCenterWindow === "function")
        );
        if (useDrawer) {
          openZoteroCaptureCartDrawer(doc, { compartment: "share", stageId: originStageId || "l2" });
        } else {
          packMeta.ttApi.openCommandCenterWindow({ parentWin: mainWin, tab: "package-builder" });
        }
      },
    });

    addMenuRow({
      pill: "MAP",
      widePill: true,
      tone: "guide",
      icon: "guide",
      label: "Pipeline Architecture Guide",
      role: "L0 → L5 Flow",
      onClick: () => openPipelineGuideDialog(doc, originStageId, "overview"),
    });

    // Section 2: Smart-Sorted L0 -> L5 Research Pipeline
    pop.appendChild(h(doc, "div", "aa-zsmenu-sep"));
    addKicker("RESEARCH PIPELINE (L0 → L5)", false);

    const specs = getZoteroStatusBarPipelineSpecs().slice().sort((a, b) => a.sortOrder - b.sortOrder);
    for (const sp of specs) {
      const avail = isZoteroPipelineSpecAvailable(z, sp);
      const stEntry = traffic && traffic.byLevel ? traffic.byLevel[sp.chronCode] : null;
      const led = avail && stEntry && (stEntry.light === "green" || stEntry.light === "orange") ? stEntry.light : "";
      const tip =
        sp.host === "obsidian"
          ? avail
            ? `Open ${sp.label} in Obsidian Desktop · Alt+Click for Visual Studio Guide in Zotero`
            : `Open ${sp.label} Visual Studio Guide`
          : "";
      addMenuRow({
        pill: sp.levelCode,
        widePill: Boolean(sp.widePill || String(sp.levelCode || "").length >= 4),
        tone: sp.tone,
        icon: sp.icon,
        label: sp.label,
        role: avail ? sp.role : "Guide ↗",
        ledLight: led,
        inactive: !avail,
        tip,
        onClick: (clickEv) => launchZoteroPipelineSpec(z, win, doc, sp, clickEv),
      });
    }

    const obsBridgeAvail = isZoteroObsidianBridgeAvailable(z);
    const hasMainAppBar = !mOpts.hideBarToggle && Boolean(doc.getElementById("appcontent") && doc.getElementById("zotero-pane-stack"));
    pop.appendChild(h(doc, "div", "aa-zsmenu-sep"));
    addKicker(hasMainAppBar ? "CROSS-APP, DIAGNOSTICS & BAR LAYOUT" : "CROSS-APP & SUITE DIAGNOSTICS", false);

    if (obsBridgeAvail) {
      const openObsSubmenu = (obsRowBtn) => {
        if (obsSubEl && obsSubEl.isConnected) return;
        closePackSub();
        closeObsSub();
        const sub = h(doc, "div", "aa-zsmenu-pop is-pack-sub is-obs-sub");
        sub.setAttribute("id", ZOTERO_STATUS_OBS_SUB_ID);
        sub.setAttribute("role", "menu");
        sub.setAttribute("data-aa-theme", theme);

        const obsKicker = h(doc, "div", "aa-zsmenu-kicker");
        obsKicker.appendChild(h(doc, "span", "", "OPEN IN OBSIDIAN DESKTOP (L0 → L5)"));
        sub.appendChild(obsKicker);

        const obsSpecs = getZoteroObsidianSubmenuSpecs();
        for (let i = 0; i < obsSpecs.length; i++) {
          const osp = obsSpecs[i];
          if (osp.id === "yaml-schema") {
            sub.appendChild(h(doc, "div", "aa-zsmenu-sep"));
          }
          const obBtn = h(doc, "button", "aa-zsmenu-item");
          obBtn.setAttribute("type", "button");
          obBtn.setAttribute("role", "menuitem");
          if (osp.tone) obBtn.setAttribute("data-lvl-tone", osp.tone);
          const obIco = h(doc, "span", "aa-zsmenu-ico");
          obIco.appendChild(createZoteroStatusMenuRowIconSvg(doc, osp.icon));
          const obPill = h(doc, "span", `aa-zsmenu-lvl-pill${osp.widePill ? " is-wide" : ""}`, osp.levelCode);
          if (osp.tone) obPill.setAttribute("data-lvl-tone", osp.tone);
          const obName = h(doc, "span", "aa-zsmenu-name", osp.label);
          const obMeta = h(doc, "span", "aa-zsmenu-meta");
          obMeta.appendChild(h(doc, "span", "aa-zsmenu-role", osp.role));
          obBtn.append(obIco, obPill, obName, obMeta);
          obBtn.setAttribute("title", `Open ${osp.label} in Obsidian Desktop · Alt+Click for Visual Studio Guide`);
          obBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            closeAll();
            launchObsidianSuiteTargetFromZotero(z, win, doc, osp.obsidianTarget, {
              label: osp.label,
              guideId: osp.guideId,
              stageId: osp.stageId || "l0",
              forceGuide: Boolean(ev && ev.altKey),
            });
          });
          sub.appendChild(obBtn);
        }

        (doc.body || doc.documentElement).appendChild(sub);
        obsSubEl = sub;
        const pRect = pop.getBoundingClientRect();
        const rRect = obsRowBtn.getBoundingClientRect();
        const sRect = sub.getBoundingClientRect();
        const vw = win.innerWidth || 1280;
        const vh = win.innerHeight || 900;
        let subLeft = Math.round(pRect.left - sRect.width - 4);
        if (subLeft < 6) {
          subLeft = Math.min(Math.max(6, vw - sRect.width - 6), Math.round(pRect.right + 4));
        }
        const subTop = Math.max(8, Math.min(Math.round(vh - sRect.height - 8), Math.round(rRect.bottom - sRect.height + 6)));
        sub.style.left = `${subLeft}px`;
        sub.style.top = `${subTop}px`;
      };

      const obsBtn = addMenuRow({
        pill: "OBS",
        widePill: true,
        tone: "fleet",
        icon: "fleet",
        label: "Open in Obsidian",
        role: "Desktop Bridge ▸",
        keepObsSub: true,
        closeOnClick: false,
        tip: "Cascading submenu for Obsidian-side companions (Zotero Desk, Synthesis Matrix .base, Vault Fleet Sync, YAML Property Map)",
        onClick: (_ev, btn) => {
          if (obsSubEl && obsSubEl.isConnected) closeObsSub();
          else openObsSubmenu(btn);
        },
      });
      obsBtn.addEventListener("mouseenter", () => openObsSubmenu(obsBtn));
    }

    addMenuRow({
      pill: "F4",
      tone: "doctor",
      icon: "doctor",
      label: "Organon Suite Doctor",
      role: "Health & Privacy Cart",
      onClick: () => openSuiteDoctorDialog(doc, Object.assign({ stageId: originStageId }, win.__aaF4DoctorOpts || {})),
    });

    if (hasMainAppBar) {
      addMenuRow({
        pill: "BAR",
        tone: "bar",
        icon: "bar",
        label: mode === "topbar" ? "Restore Bottom Status Bar" : "Minimize Bar to Top-Right Orb",
        role: mode === "topbar" ? "22px Footer" : "Top Tab Bar",
        onClick: () => {
          setZoteroStatusBarMode(z, mode === "topbar" ? "bottom" : "topbar");
          const activeCtrl = ctrl || (mainWin && mainWin.__aaZoteroStatusBarCtrl);
          if (activeCtrl && typeof activeCtrl.refresh === "function") activeCtrl.refresh();
        },
      });
    }

    (doc.body || doc.documentElement).appendChild(pop);

    // Viewport-clamped positioning (upward from bottom bar, or downward from top/iframe Orb)
    const aRect = resolveZoteroOrbAnchorRectInHost(anchorEl, win, doc);
    const vw = win.innerWidth || 1280;
    const vh = win.innerHeight || 900;
    let pRect = pop.getBoundingClientRect();
    const spaceBelow = vh - aRect.bottom - 12;
    const spaceAbove = aRect.top - 12;
    const flipUp = aRect.top > vh * 0.5 && (pRect.height > spaceBelow || spaceAbove > spaceBelow);
    if (flipUp) {
      const maxUpH = Math.max(160, Math.floor(aRect.top - 14));
      if (pRect.height > maxUpH) {
        pop.style.maxHeight = `${maxUpH}px`;
        pop.style.overflowY = "auto";
        pRect = pop.getBoundingClientRect();
      }
    } else {
      const maxDownH = Math.max(160, Math.floor(vh - aRect.bottom - 14));
      if (pRect.height > maxDownH) {
        pop.style.maxHeight = `${maxDownH}px`;
        pop.style.overflowY = "auto";
        pRect = pop.getBoundingClientRect();
      }
    }
    const alignRight = aRect.left + pRect.width > vw - 8 || aRect.left > vw * 0.5;
    const desiredLeft = alignRight ? Math.round(aRect.right - pRect.width) : Math.round(aRect.left);
    const leftPx = Math.max(6, Math.min(Math.max(6, Math.round(vw - pRect.width - 8)), desiredLeft));
    const topPx = flipUp
      ? Math.max(8, Math.round(aRect.top - pRect.height - 6))
      : Math.max(8, Math.min(Math.max(8, Math.round(vh - pRect.height - 8)), Math.round(aRect.bottom + 5)));
    pop.style.left = `${leftPx}px`;
    pop.style.top = `${topPx}px`;

    const onDocDown = (ev) => {
      const t = ev && ev.target;
      if (t && (pop.contains(t) || (packSubEl && packSubEl.contains(t)) || (obsSubEl && obsSubEl.contains(t)))) return;
      if (t && anchorEl.contains(t)) return;
      closeAll();
    };
    const onKeyDown = (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closeAll();
        return;
      }
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        const items = Array.from(pop.querySelectorAll("button.aa-zsmenu-item"));
        if (!items.length) return;
        ev.preventDefault();
        const cur = items.indexOf(doc.activeElement);
        const next = ev.key === "ArrowDown"
          ? (cur >= 0 ? (cur + 1) % items.length : 0)
          : (cur > 0 ? cur - 1 : items.length - 1);
        if (items[next] && typeof items[next].focus === "function") items[next].focus();
      }
    };
    doc.addEventListener("mousedown", onDocDown, true);
    win.addEventListener("keydown", onKeyDown, true);
    win.addEventListener("blur", closeAll, false);
  }

  function teardownZoteroSuiteStatusBar(win, doc) {
    const targetDoc = doc || (win && win.document) || null;
    if (targetDoc) {
      dismissZoteroSuiteStatusMenu(targetDoc);
      try {
        const bar = targetDoc.getElementById(ZOTERO_STATUS_BAR_ID);
        if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
      } catch (_) {}
      try {
        const topOrb = targetDoc.getElementById(ZOTERO_STATUS_TOP_ORB_ID);
        if (topOrb && topOrb.parentNode) topOrb.parentNode.removeChild(topOrb);
      } catch (_) {}
      try {
        const st = targetDoc.getElementById(ZOTERO_STATUS_STYLE_ID);
        if (st && st.parentNode) st.parentNode.removeChild(st);
      } catch (_) {}
    }
    if (win && win.__aaZoteroStatusBarCtrl) {
      try {
        if (typeof win.__aaZoteroStatusBarCtrl.dispose === "function") {
          win.__aaZoteroStatusBarCtrl.dispose();
        }
      } catch (_) {}
      delete win.__aaZoteroStatusBarCtrl;
    }
  }

  function ensureZoteroSuiteStatusBar(win, doc, _opts) {
    const targetWin = win || (doc && doc.defaultView) || null;
    const targetDoc = doc || (targetWin && targetWin.document) || null;
    if (!targetWin || !targetDoc || typeof targetDoc.getElementById !== "function") return null;
    const appContent = targetDoc.getElementById("appcontent");
    const paneStack = targetDoc.getElementById("zotero-pane-stack");
    if (!appContent || !paneStack) return null;

    bindUnifiedZoteroOrbsInDoc(targetDoc, targetWin);

    if (targetWin.__aaZoteroStatusBarCtrl && !isDeadObj(targetWin.__aaZoteroStatusBarCtrl) && !isClosedWinGlobal(targetWin.__aaZoteroStatusBarCtrl)) {
      if ((Number(targetWin.__aaZoteroStatusBarCtrl._rev) || 0) >= 18 && !targetWin.__aaZoteroStatusBarCtrl._disposed) {
        ensureZoteroSuiteStatusStyle(targetDoc);
        targetWin.__aaZoteroStatusBarCtrl.scheduleRefresh(15);
        return targetWin.__aaZoteroStatusBarCtrl;
      }
      teardownZoteroSuiteStatusBar(targetWin, targetDoc);
    }

    bindUnifiedZoteroOrbsInDoc(targetDoc, targetWin);
    ensureZoteroSuiteStatusStyle(targetDoc);
    const z = getZoteroRef(targetWin);
    const core = getCore();

    let barEl = targetDoc.getElementById(ZOTERO_STATUS_BAR_ID);
    if (!barEl) {
      barEl = h(targetDoc, "div", "aa-zstatus-bar");
      barEl.setAttribute("id", ZOTERO_STATUS_BAR_ID);
      barEl.setAttribute("role", "region");
      barEl.setAttribute("aria-label", "Aporia Atelier Active Global Study & Suite Status");
      appContent.appendChild(barEl);
    }

    const bridgeBtn = h(targetDoc, "button", "aa-zstatus-bridge-pill");
    bridgeBtn.setAttribute("type", "button");
    const bridgeDot = h(targetDoc, "span", "aa-zstatus-dot");
    const bridgeTxt = h(targetDoc, "span", "aa-zstatus-bridge-txt");
    bridgeBtn.append(bridgeDot, bridgeTxt);
    bridgeBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      dismissZoteroSuiteStatusMenu(targetDoc);
      openSuiteDoctorDialog(targetDoc, Object.assign({}, targetWin.__aaF4DoctorOpts || {}));
    });

    const sepEl = h(targetDoc, "span", "aa-zstatus-sep");

    const studyBtn = h(targetDoc, "button", "aa-zstatus-study-pill");
    studyBtn.setAttribute("type", "button");
    const orbWrap = h(targetDoc, "span", "aa-zstatus-orb-wrap");
    orbWrap.appendChild(createZoteroAporiaStatusOrbSvg(targetDoc, 14));
    const studyLabelWrap = h(targetDoc, "span", "aa-zstatus-study-txt");
    studyBtn.append(orbWrap, studyLabelWrap);

    barEl.textContent = "";
    barEl.append(bridgeBtn, sepEl, studyBtn);

    let topOrbBtn = targetDoc.getElementById(ZOTERO_STATUS_TOP_ORB_ID);
    const tabsToolbar = targetDoc.getElementById("zotero-tabs-toolbar");
    if (!topOrbBtn && tabsToolbar) {
      topOrbBtn = h(targetDoc, "button", "aa-zstatus-top-orb");
      topOrbBtn.setAttribute("id", ZOTERO_STATUS_TOP_ORB_ID);
      topOrbBtn.setAttribute("type", "button");
      topOrbBtn.setAttribute("hidden", "true");
      topOrbBtn.appendChild(createZoteroAporiaStatusOrbSvg(targetDoc, 15));
      tabsToolbar.insertBefore(topOrbBtn, tabsToolbar.firstChild || null);
    }

    let refreshTimer = null;
    let ccUnsub = null;
    let chronUnsub = null;
    let regUnsub = null;

    const bindReactivePeers = () => {
      try {
        if (!chronUnsub && core) {
          const rt = getZoteroChronicleRuntime(z, core);
          if (rt && typeof rt.subscribe === "function") {
            chronUnsub = rt.subscribe(() => ctrl.scheduleRefresh(10));
          }
        }
      } catch (_) {}
      try {
        const ttApi = z && z.TaxonomyTriage && !isDeadObj(z.TaxonomyTriage) ? z.TaxonomyTriage.api : null;
        if (!ccUnsub && ttApi && typeof ttApi.onCommandCenterChange === "function") {
          ccUnsub = ttApi.onCommandCenterChange(() => ctrl.scheduleRefresh(10));
        }
      } catch (_) {}
      try {
        const reg = z && z.ResearcherSuiteRegistry;
        if (!regUnsub && reg && !isDeadObj(reg)) {
          const subFn = reg.subscribe || reg.onChange;
          if (typeof subFn === "function") {
            regUnsub = subFn.call(reg, () => {
              bindReactivePeers();
              ctrl.scheduleRefresh(20);
            });
          }
        }
      } catch (_) {}
    };

    const refresh = () => {
      if (!barEl || barEl.isConnected === false) return;
      bindReactivePeers();
      const theme = detectTheme(targetDoc);
      barEl.setAttribute("data-aa-theme", theme);
      if (topOrbBtn) topOrbBtn.setAttribute("data-aa-theme", theme);

      const mode = getZoteroStatusBarMode(z);
      if (mode === "topbar" && topOrbBtn) {
        barEl.setAttribute("hidden", "true");
        topOrbBtn.removeAttribute("hidden");
      } else {
        barEl.removeAttribute("hidden");
        if (topOrbBtn) topOrbBtn.setAttribute("hidden", "true");
      }

      // 1. Local API & 2-Way Write Bridge Telemetry
      let localApiOn = false;
      let localPort = 23119;
      try {
        if (z && z.Prefs && typeof z.Prefs.get === "function") {
          const rawLocal = z.Prefs.get("httpServer.localAPI.enabled");
          const rawFull = z.Prefs.get("extensions.zotero.httpServer.localAPI.enabled", true);
          localApiOn = Boolean(rawLocal !== undefined ? rawLocal : rawFull);
          const rawPort = Number(z.Prefs.get("httpServer.port") ?? z.Prefs.get("extensions.zotero.httpServer.port", true));
          if (Number.isFinite(rawPort) && rawPort > 0) localPort = rawPort;
        }
      } catch (_) {}
      const bridgeOn = Boolean(z && z.Server && z.Server.Endpoints && z.Server.Endpoints["/aporia-atelier/sync-write"]);
      bridgeDot.className = `aa-zstatus-dot${localApiOn && bridgeOn ? " is-online" : localApiOn ? " is-warn" : ""}`;
      bridgeTxt.textContent = localApiOn && bridgeOn
        ? `Zotero :${localPort} · 2-Way`
        : localApiOn
        ? `Zotero :${localPort} · Read`
        : `Local API Off`;
      bridgeBtn.setAttribute(
        "title",
        localApiOn && bridgeOn
          ? `Aporia Local 2-Way Bridge active on localhost:${localPort} · Click to open Organon Suite Doctor (F4)`
          : `Zotero Local HTTP API status (localhost:${localPort}) · Click to open Organon Suite Doctor (F4)`
      );

      // 2. Active Global Study Chronicle + Study Pack / Suite Telemetry
      let studyName = "Active Research Study";
      let recordedStages = 0;
      try {
        const rt = core ? getZoteroChronicleRuntime(z, core) : (z && z.AporiaStudyChronicle);
        const activeChron = rt && typeof rt.getActiveChronicle === "function" ? rt.getActiveChronicle() : null;
        if (activeChron && activeChron.studyName) studyName = String(activeChron.studyName).trim();
        const tl = rt && typeof rt.getTrafficLights === "function" ? rt.getTrafficLights(activeChron) : null;
        if (tl) recordedStages = (tl.greenCount || 0) + (tl.orangeCount || 0);
      } catch (_) {}
      const shortStudy = studyName.length > 22 ? `${studyName.slice(0, 21)}…` : studyName;

      const packMeta = resolveZoteroStudyPackMeta(z);
      studyLabelWrap.textContent = "";
      studyLabelWrap.appendChild(h(targetDoc, "span", "", "Study: "));
      studyLabelWrap.appendChild(h(targetDoc, "span", "aa-zstatus-study-name", shortStudy));

      if (packMeta.hasTriage) {
        const shortPack = packMeta.packName.length > 18 ? `${packMeta.packName.slice(0, 17)}…` : packMeta.packName;
        const driftTxt = packMeta.totalDrift === 0 ? "0 Drift" : `${packMeta.totalDrift} Drift`;
        studyLabelWrap.appendChild(h(targetDoc, "span", "", ` · ${recordedStages}/8 · Pack: ${shortPack} · ${packMeta.objectiveCount} Obj · `));
        studyLabelWrap.appendChild(h(targetDoc, "span", "aa-zstatus-drift-txt", driftTxt));
        studyBtn.classList.toggle("is-drifted", packMeta.totalDrift > 0);
        const fullTip = `Active Global Study Chronicle: ${studyName} (${recordedStages}/8 stages) · Study Pack: ${packMeta.packName} · ${packMeta.objectiveCount} Objective(s) · ${driftTxt}\nClick for L0–L5 Aporia Atelier Suite menu · Shift+Click for Command Center`;
        studyBtn.setAttribute("title", fullTip);
        if (topOrbBtn) topOrbBtn.setAttribute("title", fullTip);
      } else {
        const activeCount = [
          z?.LibrarySentinel,
          z?.TaxonomyNotetaker,
          z?.QualitativeStudio,
          z?.TaxonomyTriage,
          z?.TaxonomyConstellation,
          z?.EvidenceLoom,
          z?.CitationProvenance,
          z?.AtelierOrganon,
        ].filter(Boolean).length;
        studyLabelWrap.appendChild(h(targetDoc, "span", "", ` · ${recordedStages}/8 · ${activeCount} Suite Add-on${activeCount === 1 ? "" : "s"}`));
        studyBtn.classList.remove("is-drifted");
        const fullTip = `Active Global Study Chronicle: ${studyName} (${recordedStages}/8 stages) · ${activeCount} Aporia Atelier add-on(s) active\nClick for L0–L5 Aporia Atelier Suite menu · Shift+Click for Command Center`;
        studyBtn.setAttribute("title", fullTip);
        if (topOrbBtn) topOrbBtn.setAttribute("title", fullTip);
      }
    };

    const ctrl = {
      _rev: 18,
      _disposed: false,
      refresh,
      scheduleRefresh: (ms) => {
        const setT = (fn, delay) => (targetWin && typeof targetWin.setTimeout === "function" ? targetWin.setTimeout(fn, delay) : setTimeout(fn, delay));
        const clrT = (id) => (targetWin && typeof targetWin.clearTimeout === "function" ? targetWin.clearTimeout(id) : clearTimeout(id));
        if (refreshTimer) clrT(refreshTimer);
        refreshTimer = setT(() => {
          refreshTimer = null;
          refresh();
        }, ms || 16);
      },
      dispose: () => {
        ctrl._disposed = true;
        const clrT = (id) => (targetWin && typeof targetWin.clearTimeout === "function" ? targetWin.clearTimeout(id) : clearTimeout(id));
        if (refreshTimer) clrT(refreshTimer);
        refreshTimer = null;
        if (typeof unwatchTheme === "function") { try { unwatchTheme(); } catch (_) {} }
        if (typeof ccUnsub === "function") { try { ccUnsub(); } catch (_) {} }
        if (typeof chronUnsub === "function") { try { chronUnsub(); } catch (_) {} }
        if (typeof regUnsub === "function") { try { regUnsub(); } catch (_) {} }
      },
    };

    studyBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      handleZoteroAporiaOrbActivation(targetWin, targetDoc, studyBtn, ev, { ctrl });
    });
    if (topOrbBtn) {
      topOrbBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        handleZoteroAporiaOrbActivation(targetWin, targetDoc, topOrbBtn, ev, { ctrl });
      });
    }

    const unwatchTheme = bindZoteroThemeWatcher(targetDoc, () => ctrl.scheduleRefresh(10), barEl, { persistent: true });
    bindSafeWindowTeardown(targetWin, () => ctrl.dispose());
    targetWin.__aaZoteroStatusBarCtrl = ctrl;
    refresh();
    if (core) {
      try {
        const rt = getZoteroChronicleRuntime(z, core);
        if (rt && typeof rt.ensureLoaded === "function") {
          Promise.resolve(rt.ensureLoaded()).then(() => ctrl.scheduleRefresh(10)).catch(() => {});
        }
      } catch (_) {}
    }
    return ctrl;
  }

  const ZOTERO_CHART_STAGE_SELECTOR = [
    ".zqs-svg-box:not(.zqs-waveform-box)",
    ".tpt-cc-svg-stage",
    ".tpt-svg-stage",
    ".tpt-prisma-box",
    ".tpt-zradar-svg",
    ".zel-svg-box",
    "[data-aa-chart-stage]",
  ].join(", ");

  function sanitizeZoteroChartBaseName(raw) {
    return (
      String(raw || "analytical-chart")
        .replace(/\.(svg|png)$/i, "")
        .replace(/[\\/:*?"<>|#]+/g, "-")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 92) || "analytical-chart"
    );
  }

  function measureZoteroChartSvgBox(svgElOrMarkup) {
    if (typeof svgElOrMarkup === "string") {
      const m = /viewBox=["']\s*([-\d.]+)[,\s]+([-\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)\s*["']/i.exec(svgElOrMarkup);
      if (m) {
        return { width: Math.max(1, Number(m[3]) || 800), height: Math.max(1, Number(m[4]) || 480) };
      }
      const mw = /\bwidth=["']([\d.]+)/i.exec(svgElOrMarkup);
      const mh = /\bheight=["']([\d.]+)/i.exec(svgElOrMarkup);
      return {
        width: Math.max(1, (mw && Number(mw[1])) || 800),
        height: Math.max(1, (mh && Number(mh[1])) || 480),
      };
    }
    if (svgElOrMarkup && typeof svgElOrMarkup.getAttribute === "function") {
      const vb = String(svgElOrMarkup.getAttribute("viewBox") || "");
      const parts = vb.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && Number.isFinite(parts[2]) && parts[2] > 0 && Number.isFinite(parts[3]) && parts[3] > 0) {
        return { width: parts[2], height: parts[3] };
      }
      const wAttr = Number(svgElOrMarkup.getAttribute("width")) || 0;
      const hAttr = Number(svgElOrMarkup.getAttribute("height")) || 0;
      return { width: wAttr > 0 ? wAttr : 800, height: hAttr > 0 ? hAttr : 480 };
    }
    return { width: 800, height: 480 };
  }

  function isEligibleZoteroAnalyticalSvg(svgEl) {
    if (!svgEl || typeof svgEl.getAttribute !== "function") return false;
    if (svgEl.getAttribute("data-aa-no-chart-hud") === "true") return false;
    const dims = measureZoteroChartSvgBox(svgEl);
    return dims.width >= 180 && dims.height >= 75;
  }

  function serializeZoteroLiveChartSvg(svgEl, win) {
    if (!svgEl) return "";
    try {
      const clone = svgEl.cloneNode(true);
      if (clone && clone.style) {
        clone.style.transform = "";
        clone.style.transformOrigin = "";
      }
      if (!clone.getAttribute("xmlns")) {
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      }
      const dims = measureZoteroChartSvgBox(clone);
      if (!clone.getAttribute("width")) clone.setAttribute("width", String(Math.round(dims.width)));
      if (!clone.getAttribute("height")) clone.setAttribute("height", String(Math.round(dims.height)));
      const Ser = (win && win.XMLSerializer) || XMLSerializer;
      let raw = new Ser().serializeToString(clone);
      if (!/\bxmlns=/.test(raw)) {
        raw = raw.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
      }
      return raw;
    } catch (_) {
      return "";
    }
  }

  function inferZoteroChartMetadata(doc, stageEl, svgEl) {
    const explicit = (stageEl && stageEl.__aaZChartMeta && typeof stageEl.__aaZChartMeta === "object")
      ? stageEl.__aaZChartMeta
      : {};
    let title = explicit.title || "";
    if (!title && svgEl && typeof svgEl.getAttribute === "function") {
      title = String(svgEl.getAttribute("aria-label") || "").trim();
    }
    if (!title && stageEl && typeof stageEl.closest === "function") {
      const card = stageEl.closest(".zqs-card, .tpt-cc-card, .zel-card");
      if (card && typeof card.querySelector === "function") {
        const hd = card.querySelector(".zqs-card-title, .tpt-cc-chart-title, h3, h4");
        if (hd && hd.textContent) title = String(hd.textContent).trim();
      }
    }
    if (!title && doc && doc.title) {
      title = String(doc.title).split("—")[0].trim();
    }
    const finalTitle = title || "Analytical Chart";
    let stageId = explicit.stageId || "";
    if (!stageId) {
      const cls = String((stageEl && stageEl.className) || "");
      if (/\bzqs-/.test(cls)) stageId = "l15";
      else if (/\bzel-/.test(cls)) stageId = "l35";
      else stageId = "l2";
    }
    return {
      title: finalTitle,
      fileNameBase: sanitizeZoteroChartBaseName(explicit.fileNameBase || finalTitle),
      stageId,
      collection: explicit.collection || "Zotero Analytics",
      getSvgForTheme: typeof explicit.getSvgForTheme === "function" ? explicit.getSvgForTheme : null,
      svgMarkup: typeof explicit.svgMarkup === "string" ? explicit.svgMarkup : "",
    };
  }

  async function saveZoteroChartSvgViaPicker(doc, rawSvg, fileNameBase) {
    if (!doc || !rawSvg) return false;
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const irbRes = loadZoteroIrbShieldSync(z);
    if (irbRes.error) {
      showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", irbRes.error);
      return false;
    }
    const cleanSvg = applyZoteroIrbScrub(scrubZoteroText(rawSvg), irbRes);
    const cleanName = sanitizeZoteroChartBaseName(applyZoteroIrbScrub(scrubZoteroText(fileNameBase), irbRes)) + ".svg";
    const res = await promptAndWriteZoteroSaveFile(win, {
      title: "Export Vector Chart (.svg)",
      defaultName: cleanName,
      defaultExt: "svg",
      filterLabel: "SVG Vector Image (*.svg)",
      filterMask: "*.svg",
      payload: cleanSvg,
    });
    if (res.cancelled) return false;
    if (!res.ok) {
      showZoteroShareKitNotice(z, win, "⚠️ Could Not Export Vector Chart (.svg)", res.error || "Unknown write error.");
      return false;
    }
    showZoteroShareKitNotice(z, win, "💾 Exported Vector Chart", cleanName);
    return true;
  }

  function rasterizeZoteroSvgToPngBytes(doc, svgMarkup, scaleFactor, surfaceBg) {
    return new Promise((resolve, reject) => {
      try {
        const win = doc && doc.defaultView;
        if (!doc || !win || !svgMarkup) {
          reject(new Error("Missing Zotero window context for PNG rasterization"));
          return;
        }
        const dims = measureZoteroChartSvgBox(svgMarkup);
        const ratio = Math.max(1, Math.min(3, Number(scaleFactor) || 2));
        const maxPx = 4096;
        const clampScale = Math.min(ratio, maxPx / Math.max(1, dims.width), maxPx / Math.max(1, dims.height));
        const outW = Math.max(64, Math.round(dims.width * clampScale));
        const outH = Math.max(48, Math.round(dims.height * clampScale));
        const ensured = /\bxmlns=/.test(svgMarkup)
          ? svgMarkup
          : svgMarkup.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
        const BlobCtor = win.Blob || Blob;
        const UrlCtor = win.URL || URL;
        const ImgCtor = win.Image || Image;
        const blobUrl = UrlCtor.createObjectURL(new BlobCtor([ensured], { type: "image/svg+xml;charset=utf-8" }));
        const img = new ImgCtor();
        img.onload = () => {
          try {
            UrlCtor.revokeObjectURL(blobUrl);
            const canvas = h(doc, "canvas", "");
            canvas.width = outW;
            canvas.height = outH;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              reject(new Error("Canvas 2D unavailable"));
              return;
            }
            if (surfaceBg) {
              ctx.fillStyle = surfaceBg;
              ctx.fillRect(0, 0, outW, outH);
            }
            ctx.drawImage(img, 0, 0, outW, outH);
            canvas.toBlob(async (pngBlob) => {
              try {
                if (!pngBlob) {
                  reject(new Error("Empty PNG blob"));
                  return;
                }
                const ab = await pngBlob.arrayBuffer();
                resolve(new Uint8Array(ab));
              } catch (e2) {
                reject(e2);
              }
            }, "image/png");
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => {
          try { UrlCtor.revokeObjectURL(blobUrl); } catch (_) {}
          reject(new Error("SVG decode failed"));
        };
        img.src = blobUrl;
      } catch (err) {
        reject(err);
      }
    });
  }

  async function saveZoteroChartPngViaPicker(doc, rawSvg, fileNameBase, surfaceBg) {
    if (!doc || !rawSvg) return false;
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const irbRes = loadZoteroIrbShieldSync(z);
    if (irbRes.error) {
      showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", irbRes.error);
      return false;
    }
    const cleanSvg = applyZoteroIrbScrub(scrubZoteroText(rawSvg), irbRes);
    const cleanName = sanitizeZoteroChartBaseName(applyZoteroIrbScrub(scrubZoteroText(fileNameBase), irbRes)) + ".png";
    let pngBytes = null;
    try {
      pngBytes = await rasterizeZoteroSvgToPngBytes(doc, cleanSvg, 2, surfaceBg);
    } catch (rasterErr) {
      showZoteroShareKitNotice(z, win, "⚠️ Could Not Rasterize 2× PNG", String((rasterErr && rasterErr.message) || rasterErr));
      return false;
    }
    const res = await promptAndWriteZoteroSaveFile(win, {
      title: "Export 2× Retina Chart (.png)",
      defaultName: cleanName,
      defaultExt: "png",
      filterLabel: "PNG Image (*.png)",
      filterMask: "*.png",
      payload: pngBytes,
    });
    if (res.cancelled) return false;
    if (!res.ok) {
      showZoteroShareKitNotice(z, win, "⚠️ Could Not Export 2× Retina PNG", res.error || "Unknown write error.");
      return false;
    }
    showZoteroShareKitNotice(z, win, "🖼️ Exported 2× Retina PNG", cleanName);
    return true;
  }

  function stageZoteroChartToShareKit(doc, rawSvg, meta) {
    if (!doc || !rawSvg) return false;
    const win = doc.defaultView;
    const base = sanitizeZoteroChartBaseName((meta && meta.fileNameBase) || (meta && meta.title) || "chart");
    const res = stageZoteroShareKitAssets(win, [
      {
        id: "zchart::" + String((meta && meta.stageId) || "l2") + "::" + base,
        title: (meta && meta.title) || base,
        fileName: base + ".svg",
        ext: ".svg",
        stageId: (meta && meta.stageId) || "l2",
        collection: (meta && meta.collection) || "Zotero Analytics",
        content: rawSvg,
      },
    ]);
    return Boolean(res && res.ok);
  }

  function openZoteroChartLightbox(doc, opts) {
    const win0 = doc && doc.defaultView;
    const boot = getBootstrapSingleton(win0, _selfApiRef);
    if (boot && typeof boot.openZoteroChartLightbox === "function") {
      return boot.openZoteroChartLightbox(doc, opts);
    }
    if (!doc) return null;
    const o = opts && typeof opts === "object" ? opts : {};
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const irbRes = loadZoteroIrbShieldSync(z);
    if (irbRes.error) {
      showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", irbRes.error);
      return null;
    }

    const existing = doc.getElementById("aa-zchart-lightbox-backdrop");
    if (existing) {
      if (typeof existing.__aaClose === "function") existing.__aaClose();
      else if (existing.parentNode) existing.parentNode.removeChild(existing);
    }
    const mountTarget = doc.body || doc.documentElement;
    if (!mountTarget) return null;
    ensureZoteroPipelineStylesheet(doc, o);

    let surfaceTheme = detectTheme(doc) === "light" ? "light" : "dark";
    const resolveSvgMarkup = (th) => {
      if (typeof o.getSvgForTheme === "function") {
        try {
          const res = o.getSvgForTheme(th, { fullLabels: true, lightbox: true });
          if (typeof res === "string" && /<svg[\s>]/i.test(res)) return res;
          if (res && typeof res.svg === "string" && /<svg[\s>]/i.test(res.svg)) return res.svg;
        } catch (_) {}
      }
      if (typeof o.svgMarkup === "string" && /<svg[\s>]/i.test(o.svgMarkup)) return o.svgMarkup;
      if (o.sourceEl) {
        const liveSvg = o.sourceEl.tagName && String(o.sourceEl.tagName).toLowerCase() === "svg"
          ? o.sourceEl
          : (typeof o.sourceEl.querySelector === "function" ? o.sourceEl.querySelector("svg") : null);
        if (liveSvg) return serializeZoteroLiveChartSvg(liveSvg, win);
      }
      return "";
    };

    let currentSvg = applyZoteroIrbScrub(scrubZoteroText(resolveSvgMarkup(surfaceTheme)), irbRes);
    if (!currentSvg) return null;

    const core = getCore();
    const meta = {
      title: applyZoteroIrbScrub(scrubZoteroText(o.title || "Interactive Chart Lightbox"), irbRes),
      fileNameBase: sanitizeZoteroChartBaseName(o.fileNameBase || o.title || "analytical-chart"),
      stageId: o.stageId || "l2",
      collection: o.collection || "Zotero Analytics",
    };
    const stageMeta = core && typeof core.inferShareKitStageMeta === "function"
      ? core.inferShareKitStageMeta({ stageId: meta.stageId, ext: ".svg" })
      : { stageCode: "L2" };

    const lb = h(doc, "div", "aa-zpipe-backdrop aa-zchart-backdrop");
    lb.setAttribute("id", "aa-zchart-lightbox-backdrop");
    lb.style.zIndex = String(nextZoteroBackdropZIndex(doc));
    lb.setAttribute("data-aa-theme", detectTheme(doc));
    const unwatchTheme = bindOverlayThemeWatcher(doc, win, lb, () => {
      lb.setAttribute("data-aa-theme", detectTheme(doc));
    });

    const modal = h(doc, "div", "aa-zpipe-modal aa-zchart-lightbox");
    const head = h(doc, "div", "aa-zcart-head aa-zchart-head");
    const copyCol = h(doc, "div", "aa-zcart-head-copy");
    copyCol.appendChild(h(doc, "div", "aa-zcart-kicker is-share-kicker", `${stageMeta.stageCode} · INTERACTIVE CHART LIGHTBOX · WHEEL TO ZOOM · DRAG TO PAN`));
    copyCol.appendChild(h(doc, "div", "aa-zcart-title", meta.title));
    head.appendChild(copyCol);

    const toolbar = h(doc, "div", "aa-zchart-toolbar");
    const mkBarBtn = (cls, txt, tip, fn) => {
      const b = h(doc, "button", "aa-zdoc-tab aa-zchart-tbtn" + (cls ? " " + cls : ""), txt);
      b.setAttribute("type", "button");
      if (tip) b.setAttribute("title", tip);
      b.addEventListener("click", fn);
      toolbar.appendChild(b);
      return b;
    };

    let scale = 1;
    let tx = 0;
    let ty = 0;
    const viewport = h(
      doc,
      "div",
      "aa-zchart-viewport " + (surfaceTheme === "light" ? "is-paper-surface" : "is-slate-surface")
    );
    const canvasHost = h(doc, "div", "aa-zchart-canvas");
    viewport.appendChild(canvasHost);

    let zoomReadoutBtn = null;
    const applyTransform = () => {
      canvasHost.style.setProperty("--aa-zclb-tx", tx.toFixed(1) + "px");
      canvasHost.style.setProperty("--aa-zclb-ty", ty.toFixed(1) + "px");
      canvasHost.style.setProperty("--aa-zclb-scale", scale.toFixed(4));
      if (zoomReadoutBtn) zoomReadoutBtn.textContent = Math.round(scale * 100) + "%";
    };
    let userAdjustedZoom = false;
    const resetNative100 = () => {
      userAdjustedZoom = true;
      scale = 1;
      tx = 0;
      ty = 0;
      applyTransform();
    };
    const resetFit = () => {
      userAdjustedZoom = false;
      const vpRect = viewport.getBoundingClientRect();
      const sEl = canvasHost.querySelector("svg");
      const sRect = sEl ? sEl.getBoundingClientRect() : null;
      if (vpRect && vpRect.width > 120 && vpRect.height > 120 && sRect && sRect.width > 16 && sRect.height > 16) {
        const baseW = sRect.width / Math.max(0.05, scale);
        const baseH = sRect.height / Math.max(0.05, scale);
        const availW = Math.max(120, vpRect.width - 44);
        const availH = Math.max(120, vpRect.height - 44);
        const fit = Math.max(0.35, Math.min(3.2, Math.min(availW / Math.max(1, baseW), availH / Math.max(1, baseH))));
        scale = fit;
        tx = -baseW * (fit - 1) / 2;
        ty = -baseH * (fit - 1) / 2;
        applyTransform();
        return;
      }
      scale = 1;
      tx = 0;
      ty = 0;
      applyTransform();
    };
    const mountSvg = (svgStr) => {
      while (canvasHost.firstChild) canvasHost.removeChild(canvasHost.firstChild);
      appendSafeSvg(doc, canvasHost, svgStr);
      const sEl = canvasHost.querySelector("svg");
      if (sEl) sEl.setAttribute("data-aa-no-chart-hud", "true");
    };
    const zoomAt = (factor, focalX, focalY) => {
      userAdjustedZoom = true;
      const nextScale = Math.max(0.35, Math.min(5.5, scale * factor));
      if (Math.abs(nextScale - scale) < 0.0005) return;
      const vpRect = viewport.getBoundingClientRect();
      const sEl = canvasHost.querySelector("svg");
      const sRect = sEl ? sEl.getBoundingClientRect() : vpRect;
      const fx = Number.isFinite(focalX) ? focalX : vpRect.left + vpRect.width / 2;
      const fy = Number.isFinite(focalY) ? focalY : vpRect.top + vpRect.height / 2;
      const ratio = nextScale / scale;
      tx = (Number.isFinite(tx) ? tx : 0) + (fx - sRect.left) * (1 - ratio);
      ty = (Number.isFinite(ty) ? ty : 0) + (fy - sRect.top) * (1 - ratio);
      scale = nextScale;
      applyTransform();
    };

    mkBarBtn("", "−", "Zoom out", () => zoomAt(1 / 1.25));
    zoomReadoutBtn = mkBarBtn("is-readout", "100%", "Reset zoom to 100% (or Fit)", () => {
      if (Math.abs(scale - 1) > 0.01 || Math.hypot(tx, ty) > 1.5) resetNative100();
      else resetFit();
    });
    mkBarBtn("", "+", "Zoom in", () => zoomAt(1.25));
    mkBarBtn("", "Fit", "Fit chart cleanly to Lightbox stage", resetFit);

    const surfaceBtn = mkBarBtn("", surfaceTheme === "light" ? "☀ Paper" : "☾ Slate", "Toggle Slate / Paper surface", () => {
      surfaceTheme = surfaceTheme === "light" ? "dark" : "light";
      surfaceBtn.textContent = surfaceTheme === "light" ? "☀ Paper" : "☾ Slate";
      viewport.classList.toggle("is-paper-surface", surfaceTheme === "light");
      viewport.classList.toggle("is-slate-surface", surfaceTheme !== "light");
      const liveIrb = loadZoteroIrbShieldSync(z);
      if (!liveIrb.error) {
        const fresh = resolveSvgMarkup(surfaceTheme);
        if (fresh) {
          currentSvg = applyZoteroIrbScrub(scrubZoteroText(fresh), liveIrb);
          mountSvg(currentSvg);
          if (!userAdjustedZoom) resetFit();
        }
      }
    });

    const cpBtn = mkBarBtn("", "📋 Copy .svg", "Copy vector SVG markup", () => {
      const liveIrb = loadZoteroIrbShieldSync(z);
      if (liveIrb.error) {
        showZoteroShareKitNotice(z, win, "⛔ IRB Shield Fail-Closed Block", liveIrb.error);
        return;
      }
      copyZoteroShareString(applyZoteroIrbScrub(scrubZoteroText(currentSvg), liveIrb));
      cpBtn.textContent = "✓ Copied";
      setTimeout(() => {
        if (cpBtn.isConnected) cpBtn.textContent = "📋 Copy .svg";
      }, 1500);
    });
    mkBarBtn("", "💾 .svg", "Save vector .svg", () => {
      void saveZoteroChartSvgViaPicker(doc, currentSvg, meta.fileNameBase);
    });
    mkBarBtn("", "🖼️ 2× .png", "Save 2× Retina .png", () => {
      void saveZoteroChartPngViaPicker(doc, currentSvg, meta.fileNameBase, surfaceTheme === "light" ? "#f8fafc" : "#070b14");
    });
    const shBtn = mkBarBtn("is-share", "🎁 + Share Kit", "Stage chart (.svg) in Universal Share Kit Cart", () => {
      if (stageZoteroChartToShareKit(doc, currentSvg, meta)) {
        shBtn.textContent = "✓ Staged";
        setTimeout(() => {
          if (shBtn.isConnected) shBtn.textContent = "🎁 + Share Kit";
        }, 1500);
      }
    });

    head.appendChild(toolbar);

    const closeLb = () => {
      try { unwatchTheme(); } catch (_) {}
      if (win) win.removeEventListener("keydown", onLbKey, true);
      if (lb.parentNode) lb.parentNode.removeChild(lb);
    };
    lb.__aaClose = closeLb;
    const xBtn = h(doc, "button", "aa-zpipe-close", "×");
    xBtn.setAttribute("type", "button");
    xBtn.addEventListener("click", closeLb);
    head.appendChild(xBtn);
    modal.appendChild(head);
    modal.appendChild(viewport);
    lb.appendChild(modal);

    mountSvg(currentSvg);
    applyTransform();

    viewport.addEventListener(
      "wheel",
      (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        zoomAt(ev.deltaY < 0 ? 1.16 : 1 / 1.16, ev.clientX, ev.clientY);
      },
      { passive: false }
    );

    let drag = null;
    viewport.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.button !== 1) return;
      drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, otx: tx, oty: ty, cap: false };
    });
    viewport.addEventListener("pointermove", (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const dx = ev.clientX - drag.sx;
      const dy = ev.clientY - drag.sy;
      if (!drag.cap && Math.hypot(dx, dy) >= 4) {
        drag.cap = true;
        viewport.classList.add("is-panning");
        try { viewport.setPointerCapture(ev.pointerId); } catch (_) {}
      }
      if (drag.cap) {
        tx = drag.otx + dx;
        ty = drag.oty + dy;
        applyTransform();
      }
    });
    const endDrag = (ev) => {
      if (!drag || (ev && ev.pointerId !== drag.id)) return;
      if (drag.cap) {
        try { viewport.releasePointerCapture(drag.id); } catch (_) {}
      }
      viewport.classList.remove("is-panning");
      drag = null;
    };
    viewport.addEventListener("pointerup", endDrag);
    viewport.addEventListener("pointercancel", endDrag);
    viewport.addEventListener("dblclick", resetFit);

    const onLbKey = (ev) => {
      if (!ev) return;
      if (ev.key === "Escape") {
        if (getTopmostZoteroBackdrop(doc) !== lb) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
        closeLb();
      } else if ((ev.key === "=" || ev.key === "+") && !ev.metaKey && !ev.ctrlKey) {
        ev.preventDefault();
        zoomAt(1.22);
      } else if (ev.key === "-" && !ev.metaKey && !ev.ctrlKey) {
        ev.preventDefault();
        zoomAt(1 / 1.22);
      } else if (ev.key === "0" && !ev.metaKey && !ev.ctrlKey) {
        ev.preventDefault();
        resetFit();
      }
    };
    if (win) win.addEventListener("keydown", onLbKey, true);
    lb.addEventListener("click", (ev) => {
      if (ev.target === lb) closeLb();
    });
    mountTarget.appendChild(lb);
    resetFit();
    const raf = (win && typeof win.requestAnimationFrame === "function") ? win.requestAnimationFrame.bind(win) : (fn) => setTimeout(fn, 0);
    raf(() => {
      if (lb.isConnected && !userAdjustedZoom) resetFit();
    });
    return { close: closeLb };
  }

  function enhanceZoteroChartStage(doc, stageEl, opts) {
    const win0 = (doc && doc.defaultView) || (stageEl && stageEl.ownerDocument && stageEl.ownerDocument.defaultView);
    const boot = getBootstrapSingleton(win0, _selfApiRef);
    if (boot && typeof boot.enhanceZoteroChartStage === "function") {
      return boot.enhanceZoteroChartStage(doc, stageEl, opts);
    }
    const targetDoc = doc || (stageEl && stageEl.ownerDocument) || null;
    if (!targetDoc || !stageEl || typeof stageEl.querySelector !== "function") return null;
    if (opts && typeof opts === "object") {
      stageEl.__aaZChartMeta = Object.assign({}, stageEl.__aaZChartMeta || {}, opts);
    }
    const svgEl = stageEl.querySelector("svg");
    if (!isEligibleZoteroAnalyticalSvg(svgEl)) return null;
    if (!stageEl.classList || typeof stageEl.classList.add !== "function") return null;
    const win = targetDoc.defaultView;

    stageEl.classList.add("aa-zchart-stage-enhanced");
    let st = stageEl.__aaZChartZoomState;
    if (!st) {
      st = { scale: 1, tx: 0, ty: 0, readoutBtn: null, suppressClickUntil: 0 };
      stageEl.__aaZChartZoomState = st;
    }

    const applyInline = () => {
      const zoomed = Math.abs(st.scale - 1) > 0.01 || Math.hypot(st.tx, st.ty) > 1.5;
      stageEl.style.setProperty("--aa-zcz-tx", st.tx.toFixed(1) + "px");
      stageEl.style.setProperty("--aa-zcz-ty", st.ty.toFixed(1) + "px");
      stageEl.style.setProperty("--aa-zcz-scale", st.scale.toFixed(4));
      stageEl.classList.toggle("is-aa-zoomed", zoomed);
      if (st.readoutBtn) {
        st.readoutBtn.textContent = Math.round(st.scale * 100) + "%";
        st.readoutBtn.classList.toggle("is-active", zoomed);
      }
    };

    const resetInline = () => {
      st.scale = 1;
      st.tx = 0;
      st.ty = 0;
      applyInline();
    };

    const zoomInlineAt = (factor, focalX, focalY, snapToOne) => {
      const nextScale = Math.max(0.35, Math.min(5.5, st.scale * factor));
      if (snapToOne && st.scale > 1.02 && nextScale <= 1.02 && factor < 1) {
        resetInline();
        return;
      }
      if (Math.abs(nextScale - st.scale) < 0.0005) return;
      const rect = stageEl.getBoundingClientRect();
      const curSvg = stageEl.querySelector("svg");
      const sRect = curSvg ? curSvg.getBoundingClientRect() : rect;
      const fx = Number.isFinite(focalX) ? focalX : rect.left + rect.width / 2;
      const fy = Number.isFinite(focalY) ? focalY : rect.top + rect.height / 2;
      const ratio = nextScale / st.scale;
      st.tx = (Number.isFinite(st.tx) ? st.tx : 0) + (fx - sRect.left) * (1 - ratio);
      st.ty = (Number.isFinite(st.ty) ? st.ty : 0) + (fy - sRect.top) * (1 - ratio);
      st.scale = nextScale;
      applyInline();
    };

    let existingHud = null;
    const kids = stageEl.children || [];
    for (let i = 0; i < kids.length; i++) {
      if (kids[i] && kids[i].classList && kids[i].classList.contains("aa-zchart-hover-actions")) {
        existingHud = kids[i];
        break;
      }
    }

    if (!existingHud) {
      st.scale = 1;
      st.tx = 0;
      st.ty = 0;
      const hud = h(targetDoc, "div", "aa-zchart-hover-actions");
      const mkBtn = (cls, txt, tip, fn) => {
        const b = h(targetDoc, "button", "aa-zchart-hud-btn" + (cls ? " " + cls : ""), txt);
        b.setAttribute("type", "button");
        if (tip) b.setAttribute("title", tip);
        b.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          fn(ev);
        });
        hud.appendChild(b);
        return b;
      };
      mkBtn("", "−", "Zoom out inline (or Ctrl+Wheel)", () => zoomInlineAt(1 / 1.25, NaN, NaN, false));
      st.readoutBtn = mkBtn("is-readout", "100%", "Reset inline zoom & pan to 100%", resetInline);
      mkBtn("", "+", "Zoom in inline (then drag to pan)", () => zoomInlineAt(1.25, NaN, NaN, false));
      hud.appendChild(h(targetDoc, "span", "aa-zchart-hud-sep"));
      mkBtn("is-popout", "⤢", "Pop out interactive full-screen Chart Lightbox", () => {
        const curSvg = stageEl.querySelector("svg");
        const meta = inferZoteroChartMetadata(targetDoc, stageEl, curSvg);
        openZoteroChartLightbox(targetDoc, Object.assign({}, meta, { sourceEl: stageEl }));
      });
      mkBtn("", ".svg", "Export IRB-scrubbed vector .svg", () => {
        const curSvg = stageEl.querySelector("svg");
        const meta = inferZoteroChartMetadata(targetDoc, stageEl, curSvg);
        const th = detectTheme(targetDoc) === "light" ? "light" : "dark";
        let raw = "";
        if (meta.getSvgForTheme) {
          try {
            const r = meta.getSvgForTheme(th, { fullLabels: true });
            raw = typeof r === "string" ? r : (r && r.svg) || "";
          } catch (_) {}
        }
        if (!raw && curSvg) raw = serializeZoteroLiveChartSvg(curSvg, win);
        if (raw) void saveZoteroChartSvgViaPicker(targetDoc, raw, meta.fileNameBase);
      });
      mkBtn("is-share", "🎁", "Stage active chart (.svg) in Universal Share Kit Cart", () => {
        const curSvg = stageEl.querySelector("svg");
        const meta = inferZoteroChartMetadata(targetDoc, stageEl, curSvg);
        const th = detectTheme(targetDoc) === "light" ? "light" : "dark";
        let raw = "";
        if (meta.getSvgForTheme) {
          try {
            const r = meta.getSvgForTheme(th, { fullLabels: true });
            raw = typeof r === "string" ? r : (r && r.svg) || "";
          } catch (_) {}
        }
        if (!raw && curSvg) raw = serializeZoteroLiveChartSvg(curSvg, win);
        if (raw) stageZoteroChartToShareKit(targetDoc, raw, meta);
      });
      stageEl.appendChild(hud);
      applyInline();
    }

    if (!stageEl.__aaZChartEventsBound) {
      stageEl.__aaZChartEventsBound = true;
      stageEl.addEventListener(
        "wheel",
        (ev) => {
          const curSvg = stageEl.querySelector("svg");
          if (!isEligibleZoteroAnalyticalSvg(curSvg)) return;
          const zoomed = Math.abs(st.scale - 1) > 0.01;
          if (!ev.ctrlKey && !ev.metaKey && !zoomed) return;
          ev.preventDefault();
          ev.stopPropagation();
          zoomInlineAt(ev.deltaY < 0 ? 1.18 : 1 / 1.18, ev.clientX, ev.clientY, !ev.ctrlKey && !ev.metaKey);
        },
        { passive: false }
      );

      let drag = null;
      stageEl.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0 && ev.button !== 1) return;
        if (ev.target && typeof ev.target.closest === "function" && ev.target.closest(".aa-zchart-hover-actions")) return;
        const curSvg = stageEl.querySelector("svg");
        if (!isEligibleZoteroAnalyticalSvg(curSvg)) return;
        drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, otx: st.tx, oty: st.ty, pan: false };
      });
      stageEl.addEventListener("pointermove", (ev) => {
        if (!drag || ev.pointerId !== drag.id) return;
        const dx = ev.clientX - drag.sx;
        const dy = ev.clientY - drag.sy;
        if (!drag.pan && Math.hypot(dx, dy) >= 5) {
          drag.pan = true;
          stageEl.classList.add("is-aa-panning");
          try { stageEl.setPointerCapture(ev.pointerId); } catch (_) {}
        }
        if (drag.pan) {
          st.tx = drag.otx + dx;
          st.ty = drag.oty + dy;
          applyInline();
        }
      });
      const endDrag = (ev) => {
        if (!drag || (ev && ev.pointerId !== drag.id)) return;
        if (drag.pan) {
          st.suppressClickUntil = Date.now() + 90;
          try { stageEl.releasePointerCapture(drag.id); } catch (_) {}
        }
        stageEl.classList.remove("is-aa-panning");
        drag = null;
      };
      stageEl.addEventListener("pointerup", endDrag);
      stageEl.addEventListener("pointercancel", endDrag);
      stageEl.addEventListener(
        "click",
        (ev) => {
          if (st.suppressClickUntil > Date.now()) {
            st.suppressClickUntil = 0;
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          }
        },
        true
      );
      stageEl.addEventListener("dblclick", (ev) => {
        if (ev.target && typeof ev.target.closest === "function") {
          if (ev.target.closest(".aa-zchart-hover-actions, .qs-hm-cell, .aa-pipe-svg-node, button, a")) return;
        }
        const curSvg = stageEl.querySelector("svg");
        if (!isEligibleZoteroAnalyticalSvg(curSvg)) return;
        ev.preventDefault();
        ev.stopPropagation();
        const meta = inferZoteroChartMetadata(targetDoc, stageEl, curSvg);
        openZoteroChartLightbox(targetDoc, Object.assign({}, meta, { sourceEl: stageEl }));
      });
    }
    return { resetZoom: resetInline };
  }

  function bindZoteroChartStagesInDoc(doc, win) {
    const targetDoc = doc || (win && win.document) || null;
    if (!targetDoc || typeof targetDoc.querySelectorAll !== "function") return;
    const targetWin = win || targetDoc.defaultView || null;
    const boot = getBootstrapSingleton(targetWin, _selfApiRef);
    if (boot && typeof boot.bindZoteroChartStagesInDoc === "function") {
      return boot.bindZoteroChartStagesInDoc(targetDoc, targetWin);
    }
    try {
      const stages = targetDoc.querySelectorAll(ZOTERO_CHART_STAGE_SELECTOR);
      for (let i = 0; i < stages.length; i++) {
        enhanceZoteroChartStage(targetDoc, stages[i]);
      }
    } catch (_) {}
    if (
      targetDoc.__aaZChartStagesRev === UNIFIED_ZOTERO_ORBS_REV &&
      typeof targetDoc.__aaZChartStagesCleanup === "function" &&
      !isDeadObj(targetDoc.__aaZChartStagesCleanup)
    ) {
      return;
    }
    if (typeof targetDoc.__aaZChartStagesCleanup === "function") {
      try { targetDoc.__aaZChartStagesCleanup(); } catch (_) {}
    }
    const onOver = (ev) => {
      const t = ev && ev.target;
      if (!t || typeof t.closest !== "function") return;
      const hit = t.closest(ZOTERO_CHART_STAGE_SELECTOR);
      if (hit) enhanceZoteroChartStage(targetDoc, hit);
    };
    targetDoc.addEventListener("pointerover", onOver, true);
    const cleanup = () => {
      try { targetDoc.removeEventListener("pointerover", onOver, true); } catch (_) {}
      delete targetDoc.__aaZChartStagesCleanup;
      delete targetDoc.__aaZChartStagesRev;
    };
    targetDoc.__aaZChartStagesCleanup = cleanup;
    targetDoc.__aaZChartStagesRev = UNIFIED_ZOTERO_ORBS_REV;
    if (targetWin) bindSafeWindowTeardown(targetWin, cleanup);
  }

  async function openZoteroNoteTarget(zOrSpec, targetSpecOrOpts, maybeOpts) {
    const hasExplicitZ = Boolean(zOrSpec && typeof zOrSpec === "object" && zOrSpec.Items);
    const targetSpec = hasExplicitZ ? targetSpecOrOpts : zOrSpec;
    const opts = hasExplicitZ ? maybeOpts : targetSpecOrOpts;
    const o = opts && typeof opts === "object" ? opts : {};
    const zRef =
      (hasExplicitZ ? zOrSpec : null) ||
      o.zotero ||
      (o.hostWin && o.hostWin.Zotero) ||
      (o.parentWin && o.parentWin.Zotero) ||
      (typeof Zotero !== "undefined" ? Zotero : null);
    if (!zRef || !zRef.Items) return false;
    const openInWindow = Boolean(o.openInWindow);
    let noteItem = null;

    if (targetSpec && typeof targetSpec === "object" && typeof targetSpec.isNote === "function") {
      noteItem = targetSpec;
    } else if (typeof targetSpec === "number" || (typeof targetSpec === "string" && /^\d+$/.test(targetSpec.trim()))) {
      try {
        noteItem = await zRef.Items.getAsync(Number(targetSpec));
      } catch (_) {}
    } else if (targetSpec && typeof targetSpec === "object") {
      if (targetSpec.noteItem && typeof targetSpec.noteItem.isNote === "function") {
        noteItem = targetSpec.noteItem;
      } else if (targetSpec.noteItemID || targetSpec.itemID || targetSpec.id) {
        try {
          noteItem = await zRef.Items.getAsync(Number(targetSpec.noteItemID || targetSpec.itemID || targetSpec.id));
        } catch (_) {}
      }
      if (!noteItem && (targetSpec.noteKey || targetSpec.key)) {
        const libID = Number(targetSpec.libraryID) || (zRef.Libraries && zRef.Libraries.userLibraryID) || 1;
        if (typeof zRef.Items.getByLibraryAndKeyAsync === "function") {
          noteItem = await zRef.Items.getByLibraryAndKeyAsync(libID, String(targetSpec.noteKey || targetSpec.key));
        }
      }
    } else if (typeof targetSpec === "string" && targetSpec.trim()) {
      const s = targetSpec.trim();
      const m = /\/items\/([A-Za-z0-9]{8})/i.exec(s);
      const key = m ? m[1] : (/^[A-Za-z0-9]{8}$/.test(s) ? s : "");
      if (key && typeof zRef.Items.getByLibraryAndKeyAsync === "function") {
        const gM = /\/groups\/(\d+)\//i.exec(s);
        let libID = (zRef.Libraries && zRef.Libraries.userLibraryID) || 1;
        if (gM && zRef.Groups && typeof zRef.Groups.getLibraryIDFromGroupID === "function") {
          libID = zRef.Groups.getLibraryIDFromGroupID(Number(gM[1])) || libID;
        }
        noteItem = await zRef.Items.getByLibraryAndKeyAsync(libID, key);
      }
    }

    if (noteItem && typeof noteItem.isNote === "function" && !noteItem.isNote() && typeof noteItem.getNotes === "function") {
      const childIds = noteItem.getNotes() || [];
      if (childIds.length > 0) {
        noteItem = await zRef.Items.getAsync(childIds[0]);
      }
    }
    if (!noteItem || !noteItem.id) return false;

    const mainWin = (o.parentWin && o.parentWin.ZoteroPane ? o.parentWin : null) ||
      (typeof zRef.getMainWindow === "function" ? zRef.getMainWindow() : null);
    const zp = (mainWin && mainWin.ZoteroPane) || (typeof zRef.getActiveZoteroPane === "function" ? zRef.getActiveZoteroPane() : null);

    try {
      if (openInWindow) {
        if (zRef.Notes && typeof zRef.Notes.open === "function") {
          await zRef.Notes.open(noteItem.id, undefined, { openInWindow: true });
          return true;
        }
        if (zp && typeof zp.openNoteWindow === "function") {
          zp.openNoteWindow(noteItem.id);
          return true;
        }
      }
      if (zRef.Notes && typeof zRef.Notes.open === "function") {
        await zRef.Notes.open(noteItem.id, undefined, {
          openInWindow: false,
          window: mainWin || undefined,
        });
        if (mainWin && typeof mainWin.focus === "function") mainWin.focus();
        return true;
      }
      if (zp && typeof zp.openNote === "function") {
        await zp.openNote(noteItem.id, { openInWindow: false });
        if (mainWin && typeof mainWin.focus === "function") mainWin.focus();
        return true;
      }
      if (zp && typeof zp.selectItem === "function") {
        await zp.selectItem(noteItem.id);
        if (mainWin && typeof mainWin.focus === "function") mainWin.focus();
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function openZoteroPdfTarget(zOrSpec, targetSpecOrOpts, maybeOpts) {
    const hasExplicitZ = Boolean(zOrSpec && typeof zOrSpec === "object" && zOrSpec.Items);
    const targetSpec = hasExplicitZ ? targetSpecOrOpts : zOrSpec;
    const opts = hasExplicitZ ? maybeOpts : targetSpecOrOpts;
    const o = opts && typeof opts === "object" ? opts : {};
    const zRef =
      (hasExplicitZ ? zOrSpec : null) ||
      o.zotero ||
      (o.hostWin && o.hostWin.Zotero) ||
      (o.parentWin && o.parentWin.Zotero) ||
      (typeof Zotero !== "undefined" ? Zotero : null);
    if (!zRef || !zRef.Items) return false;
    const openInWindow = Boolean(o.openInWindow);
    let attItem = null;
    let pageIndex = Number.isInteger(o.pageIndex) && o.pageIndex >= 0 ? o.pageIndex : null;
    let annotationKey = String(o.annotationKey || "").trim();

    if (targetSpec && typeof targetSpec === "object" && typeof targetSpec.isAttachment === "function") {
      attItem = targetSpec;
    } else if (typeof targetSpec === "number" || (typeof targetSpec === "string" && /^\d+$/.test(targetSpec.trim()))) {
      try {
        attItem = await zRef.Items.getAsync(Number(targetSpec));
      } catch (_) {}
    } else if (targetSpec && typeof targetSpec === "object") {
      if (targetSpec.attItem && typeof targetSpec.attItem.isAttachment === "function") {
        attItem = targetSpec.attItem;
      } else if (targetSpec.attachmentID || targetSpec.itemID || targetSpec.id) {
        try {
          attItem = await zRef.Items.getAsync(Number(targetSpec.attachmentID || targetSpec.itemID || targetSpec.id));
        } catch (_) {}
      }
      if (!attItem && (targetSpec.attachmentKey || targetSpec.key)) {
        const libID = Number(targetSpec.libraryID) || (zRef.Libraries && zRef.Libraries.userLibraryID) || 1;
        if (typeof zRef.Items.getByLibraryAndKeyAsync === "function") {
          attItem = await zRef.Items.getByLibraryAndKeyAsync(libID, String(targetSpec.attachmentKey || targetSpec.key));
        }
      }
      if (pageIndex === null && Number.isInteger(targetSpec.pageIndex) && targetSpec.pageIndex >= 0) {
        pageIndex = targetSpec.pageIndex;
      } else if (pageIndex === null && targetSpec.page && /^\d+$/.test(String(targetSpec.page))) {
        pageIndex = Math.max(0, parseInt(String(targetSpec.page), 10) - 1);
      }
      if (!annotationKey && targetSpec.annotationKey) annotationKey = String(targetSpec.annotationKey).trim();
    } else if (typeof targetSpec === "string" && targetSpec.trim()) {
      const s = targetSpec.trim();
      const m = /\/items\/([A-Za-z0-9]{8})/i.exec(s);
      const pm = /[?&]page=(\d+)/i.exec(s);
      const am = /[?&]annotation=([A-Za-z0-9]+)/i.exec(s);
      if (pm && pageIndex === null) pageIndex = Math.max(0, parseInt(pm[1], 10) - 1);
      if (am && !annotationKey) annotationKey = am[1];
      if (m && typeof zRef.Items.getByLibraryAndKeyAsync === "function") {
        const gM = /\/groups\/(\d+)\//i.exec(s);
        let libID = (zRef.Libraries && zRef.Libraries.userLibraryID) || 1;
        if (gM && zRef.Groups && typeof zRef.Groups.getLibraryIDFromGroupID === "function") {
          libID = zRef.Groups.getLibraryIDFromGroupID(Number(gM[1])) || libID;
        }
        attItem = await zRef.Items.getByLibraryAndKeyAsync(libID, m[1]);
      }
    }

    if (attItem && typeof attItem.isRegularItem === "function" && attItem.isRegularItem() && typeof attItem.getBestAttachment === "function") {
      attItem = await attItem.getBestAttachment();
    }
    if (!attItem || !attItem.id || !zRef.Reader || typeof zRef.Reader.open !== "function") return false;

    const location = {};
    if (annotationKey) location.annotationID = annotationKey;
    if (pageIndex !== null && pageIndex >= 0) location.pageIndex = pageIndex;
    const hasLoc = Object.keys(location).length > 0;
    const mainWin = typeof zRef.getMainWindow === "function" ? zRef.getMainWindow() : null;

    try {
      if (openInWindow && typeof zRef.Reader._openInNewWindow === "function") {
        await zRef.Reader._openInNewWindow(attItem, {
          location: hasLoc ? location : undefined,
        });
        return true;
      }
      await zRef.Reader.open(
        attItem.id,
        hasLoc ? location : undefined,
        {
          openInWindow,
          openInBackground: false,
          window: !openInWindow && mainWin ? mainWin : undefined,
          annotationKey: annotationKey || undefined,
        }
      );
      if (!openInWindow && mainWin && typeof mainWin.focus === "function") mainWin.focus();
      return true;
    } catch (_) {
      return false;
    }
  }

  function pairZoteroButtonWithPopout(doc, mainBtn, popSpec, extraOpts) {
    if (!doc || !mainBtn || !mainBtn.parentNode) return null;
    const o = typeof popSpec === "function"
      ? Object.assign({}, extraOpts && typeof extraOpts === "object" ? extraOpts : {}, { onNewWindowOpen: popSpec })
      : (popSpec && typeof popSpec === "object" ? popSpec : {});
    const parent = mainBtn.parentNode;
    if (parent.classList && typeof parent.classList.contains === "function" && parent.classList.contains("aa-zdual-open-cluster")) {
      return parent;
    }
    const cluster = h(doc, "span", `aa-zdual-open-cluster${o.clusterCls ? ` ${o.clusterCls}` : ""}`);
    parent.insertBefore(cluster, mainBtn);
    if (mainBtn.classList && typeof mainBtn.classList.add === "function") {
      mainBtn.classList.add("aa-zdual-open-main");
    }
    cluster.appendChild(mainBtn);

    const inheritedCls = o.popCls != null
      ? String(o.popCls)
      : String(mainBtn.className || "")
          .split(/\s+/)
          .filter((c) => c && c !== "aa-zdual-open-main" && c !== "is-primary")
          .join(" ");
    const popBtn = h(doc, "button", `${inheritedCls ? `${inheritedCls} ` : ""}aa-zdual-open-pop`, "⧉");
    popBtn.setAttribute("type", "button");
    const winTip = String(o.winTip || o.title || "Open in a standalone New Window");
    popBtn.setAttribute("title", winTip);
    popBtn.setAttribute("aria-label", winTip);
    popBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof o.onNewWindowOpen === "function") {
        o.onNewWindowOpen(ev, popBtn);
      } else if (typeof o.onOpen === "function") {
        o.onOpen(true, ev, popBtn);
      }
    });
    cluster.appendChild(popBtn);
    return cluster;
  }

  function renderZoteroDualOpenCluster(doc, host, spec) {
    if (!doc || !host) return null;
    const o = spec && typeof spec === "object" ? spec : {};
    const cluster = h(doc, "span", `aa-zdual-open-cluster${o.clusterCls ? ` ${o.clusterCls}` : ""}`);
    const baseCls = String(o.btnCls || "aa-zdoc-tab").trim();
    const mainBtn = h(doc, "button", `${baseCls} aa-zdual-open-main${o.mainExtraCls ? ` ${o.mainExtraCls}` : ""}`, String(o.label || "Open"));
    mainBtn.setAttribute("type", "button");
    if (o.tabTip) {
      mainBtn.setAttribute("title", String(o.tabTip));
      mainBtn.setAttribute("aria-label", String(o.tabTip));
    }
    mainBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof o.onNormalOpen === "function") {
        o.onNormalOpen(ev, mainBtn);
      } else if (typeof o.onOpen === "function") {
        o.onOpen(false, ev, mainBtn);
      }
    });

    const popBaseCls = String(o.popCls != null ? o.popCls : baseCls.split(/\s+/).filter((c) => c !== "is-primary").join(" ")).trim();
    const popBtn = h(doc, "button", `${popBaseCls ? `${popBaseCls} ` : ""}aa-zdual-open-pop`, "⧉");
    popBtn.setAttribute("type", "button");
    const winTip = String(o.winTip || "Open in a standalone New Window");
    popBtn.setAttribute("title", winTip);
    popBtn.setAttribute("aria-label", winTip);
    popBtn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof o.onNewWindowOpen === "function") {
        o.onNewWindowOpen(ev, popBtn);
      } else if (typeof o.onOpen === "function") {
        o.onOpen(true, ev, popBtn);
      }
    });

    cluster.append(mainBtn, popBtn);
    host.appendChild(cluster);
    return cluster;
  }

  /* ── Suite-Wide Zotero 7–11 Wayland-Safe Avionics Selector & 4-Archetype Primitives ── */

  let _activeZoteroAvioCleanup = null;

  function closeZoteroAvionicsPopovers() {
    if (typeof _activeZoteroAvioCleanup === "function") {
      const fn = _activeZoteroAvioCleanup;
      _activeZoteroAvioCleanup = null;
      try {
        fn();
      } catch (_) {}
    }
  }

  function normalizeZoteroAvioOptions(rawOptions) {
    if (!rawOptions) return [];
    if (typeof rawOptions === "string") {
      const trimmed = rawOptions.trim();
      if (!trimmed) return [];
      if (trimmed.startsWith("[")) {
        try {
          return normalizeZoteroAvioOptions(JSON.parse(trimmed));
        } catch (_) {}
      }
      return trimmed
        .split("||")
        .map((seg) => seg.trim())
        .filter(Boolean)
        .map((seg) => {
          const idx = seg.indexOf("::");
          if (idx >= 0) {
            return {
              value: seg.slice(0, idx),
              label: seg.slice(idx + 2),
              desc: "",
              swatchHex: "",
              badge: "",
              disabled: false,
            };
          }
          return { value: seg, label: seg, desc: "", swatchHex: "", badge: "", disabled: false };
        });
    }
    if (!Array.isArray(rawOptions) && typeof rawOptions === "object") {
      return Object.entries(rawOptions).map(([k, v]) => ({
        value: String(k),
        label: String(v == null ? k : v),
        desc: "",
        swatchHex: "",
        badge: "",
        disabled: false,
      }));
    }
    const list = Array.isArray(rawOptions) ? rawOptions : [];
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item === null || item === undefined) continue;
      if (Array.isArray(item)) {
        out.push({
          value: String(item[0] == null ? "" : item[0]),
          label: String(item[1] == null ? item[0] : item[1]),
          desc: item[2] ? String(item[2]) : "",
          swatchHex: item[3] ? String(item[3]) : "",
          badge: item[4] ? String(item[4]) : "",
          disabled: false,
        });
      } else if (typeof item === "object") {
        const val = item.value !== undefined ? item.value : item.id;
        out.push({
          value: String(val == null ? "" : val),
          label: String(item.label != null ? item.label : (item.text != null ? item.text : val)),
          desc: item.desc ? String(item.desc) : "",
          swatchHex: item.swatchHex ? String(item.swatchHex) : "",
          badge: item.badge ? String(item.badge) : "",
          disabled: Boolean(item.disabled),
        });
      } else {
        out.push({
          value: String(item),
          label: String(item),
          desc: "",
          swatchHex: "",
          badge: "",
          disabled: false,
        });
      }
    }
    return out;
  }

  function readZoteroPrefTyped(win, prefKey, fallbackVal) {
    if (!prefKey) return { value: fallbackVal, type: "string" };
    const prefs = getPrefsBranch(win);
    const z = getZoteroRef(win);
    try {
      if (prefs && typeof prefs.getPrefType === "function") {
        const t = prefs.getPrefType(prefKey);
        if (t === 128 && typeof prefs.getBoolPref === "function") {
          return { value: String(prefs.getBoolPref(prefKey)), type: "bool" };
        }
        if (t === 64 && typeof prefs.getIntPref === "function") {
          return { value: String(prefs.getIntPref(prefKey)), type: "int" };
        }
        if (t === 32 && typeof prefs.getStringPref === "function") {
          return { value: String(prefs.getStringPref(prefKey)), type: "string" };
        }
      }
      if (z && z.Prefs && typeof z.Prefs.get === "function") {
        const v = z.Prefs.get(prefKey, true);
        if (typeof v === "boolean") return { value: String(v), type: "bool" };
        if (typeof v === "number") return { value: String(v), type: "int" };
        if (v !== undefined && v !== null) return { value: String(v), type: "string" };
      }
    } catch (_) {}
    return { value: fallbackVal, type: "string" };
  }

  function writeZoteroPrefTyped(win, prefKey, strVal, prefType) {
    if (!prefKey) return;
    const prefs = getPrefsBranch(win);
    const z = getZoteroRef(win);
    try {
      if (prefType === "bool") {
        const b = strVal === "true" || strVal === "1";
        if (prefs && typeof prefs.setBoolPref === "function") prefs.setBoolPref(prefKey, b);
        else if (z && z.Prefs && typeof z.Prefs.set === "function") z.Prefs.set(prefKey, b, true);
        return;
      }
      if (prefType === "int" || (/^-?\d+$/.test(strVal) && prefType === "auto-int")) {
        const n = parseInt(strVal, 10);
        if (Number.isFinite(n)) {
          if (prefs && typeof prefs.setIntPref === "function") prefs.setIntPref(prefKey, n);
          else if (z && z.Prefs && typeof z.Prefs.set === "function") z.Prefs.set(prefKey, n, true);
          return;
        }
      }
      if (prefs && typeof prefs.setStringPref === "function") prefs.setStringPref(prefKey, String(strVal));
      else if (z && z.Prefs && typeof z.Prefs.set === "function") z.Prefs.set(prefKey, String(strVal), true);
    } catch (_) {}
  }

  function createZoteroAvionicsSelect(docOrParent, opts) {
    const isElementArg = Boolean(docOrParent && docOrParent.nodeType === 1 && docOrParent.ownerDocument);
    const doc = isElementArg ? docOrParent.ownerDocument : docOrParent;
    const parentEl = isElementArg ? docOrParent : null;
    if (!doc) return null;
    ensureZoteroPipelineStylesheet(doc);
    const win = doc.defaultView;
    const o = opts && typeof opts === "object" ? opts : {};
    let options = normalizeZoteroAvioOptions(o.options);

    let prefType = o.prefType || "string";
    let initialVal =
      o.value !== undefined && o.value !== null
        ? String(o.value)
        : options[0]
        ? options[0].value
        : "";
    if (o.prefKey) {
      const pInfo = readZoteroPrefTyped(win, o.prefKey, initialVal);
      if (pInfo.value !== undefined && pInfo.value !== null && pInfo.value !== "") {
        initialVal = String(pInfo.value);
      }
      prefType = o.prefType || pInfo.type || "string";
    }
    let currentValue = initialVal;
    if (options.length > 0 && !options.some((x) => x.value === currentValue) && o.allowUnlistedValue !== true) {
      currentValue = options[0].value;
    }

    const clsParts = ["aa-zavio-select-btn"];
    if (o.cls) clsParts.push(String(o.cls).trim());
    if (o.compact) clsParts.push("is-compact");

    const btn = h(doc, "button", clsParts.join(" "));
    btn.setAttribute("type", "button");
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    if (o.id) btn.setAttribute("id", String(o.id));
    if (o.disabled) btn.disabled = true;
    if (o.title || o.tip) {
      const tStr = String(o.title || o.tip);
      btn.setAttribute("title", tStr);
      btn.setAttribute("aria-label", tStr);
    } else if (o.ariaLabel) {
      btn.setAttribute("aria-label", String(o.ariaLabel));
    }

    if (o.kicker) {
      btn.appendChild(h(doc, "span", "aa-zavio-sel-kicker", String(o.kicker)));
    }
    const swatchEl = h(doc, "span", "aa-zavio-sel-swatch is-hidden");
    btn.appendChild(swatchEl);
    const valSpan = h(doc, "span", "aa-zavio-sel-val", "");
    btn.appendChild(valSpan);
    btn.appendChild(h(doc, "span", "aa-zavio-sel-caret", "▾"));

    const syncDisplay = () => {
      const active = options.find((x) => x.value === currentValue) || (o.allowUnlistedValue ? null : options[0]) || null;
      valSpan.textContent = active
        ? active.label
        : currentValue && o.allowUnlistedValue
        ? currentValue
        : o.placeholder || "Select…";
      btn.setAttribute("value", currentValue);
      if (active && active.swatchHex) {
        swatchEl.classList.remove("is-hidden");
        swatchEl.style.backgroundColor = active.swatchHex;
      } else {
        swatchEl.classList.add("is-hidden");
        swatchEl.style.backgroundColor = "";
      }
    };
    syncDisplay();

    const dispatchChanged = (pickedOpt) => {
      if (o.prefKey) {
        writeZoteroPrefTyped(win, o.prefKey, currentValue, prefType);
      }
      try {
        const EvCtor = (win && win.Event) || Event;
        btn.dispatchEvent(new EvCtor("change", { bubbles: true }));
        btn.dispatchEvent(new EvCtor("command", { bubbles: true }));
      } catch (_) {}
      if (typeof o.onChange === "function") {
        o.onChange(currentValue, pickedOpt || null);
      }
    };

    const openPopover = () => {
      if (btn.disabled || !options.length) return;
      if (btn.getAttribute("aria-expanded") === "true") {
        closeZoteroAvionicsPopovers();
        return;
      }
      closeZoteroAvionicsPopovers();
      const hostRoot = doc.body || doc.documentElement;
      if (!hostRoot) return;
      ensureZoteroPipelineStylesheet(doc);

      const theme = detectSurfaceLuminanceTheme(doc, btn);
      btn.setAttribute("aria-expanded", "true");
      btn.classList.add("is-open");

      const pop = h(doc, "div", "aa-zavio-popover");
      pop.setAttribute("data-theme", theme);
      pop.setAttribute("data-aa-theme", theme);
      pop.setAttribute("role", "dialog");

      const head = h(doc, "div", "aa-zavio-pop-head");
      head.appendChild(h(doc, "span", "aa-zavio-pop-kicker", String(o.heading || o.kicker || o.ariaLabel || "SELECT OPTION").toUpperCase()));
      const countEl = h(doc, "span", "aa-zavio-pop-count", String(options.length));
      head.appendChild(countEl);
      pop.appendChild(head);

      const showSearch = o.searchable === true || (o.searchable !== false && options.length >= 7);
      let searchInput = null;
      let filterQuery = "";
      if (showSearch) {
        const sWrap = h(doc, "div", "aa-zavio-pop-search-wrap");
        searchInput = h(doc, "input", "aa-zavio-pop-search");
        searchInput.setAttribute("type", "text");
        searchInput.setAttribute("placeholder", o.searchPlaceholder || "Filter options…");
        sWrap.appendChild(searchInput);
        pop.appendChild(sWrap);
      }

      const listEl = h(doc, "div", "aa-zavio-pop-list");
      listEl.setAttribute("role", "listbox");
      pop.appendChild(listEl);

      let filtered = options.slice();
      let focusIdx = Math.max(0, filtered.findIndex((x) => x.value === currentValue));

      const commitOpt = (opt) => {
        if (!opt || opt.disabled) return;
        const nextVal = String(opt.value);
        const changed = nextVal !== currentValue;
        currentValue = nextVal;
        syncDisplay();
        closeZoteroAvionicsPopovers();
        try {
          btn.focus();
        } catch (_) {}
        if (changed || o.fireOnSameSelect) {
          dispatchChanged(opt);
        }
      };

      const paintRows = () => {
        listEl.textContent = "";
        const q = filterQuery.trim().toLowerCase();
        filtered = q
          ? options.filter((x) =>
              (x.label + " " + (x.desc || "") + " " + (x.badge || "") + " " + x.value).toLowerCase().includes(q)
            )
          : options.slice();
        countEl.textContent = q ? filtered.length + "/" + options.length : String(options.length);

        if (!filtered.length) {
          listEl.appendChild(h(doc, "div", "aa-zavio-pop-empty", "No matching options."));
          return;
        }
        if (focusIdx >= filtered.length) focusIdx = filtered.length - 1;
        if (focusIdx < 0) focusIdx = 0;

        for (let i = 0; i < filtered.length; i++) {
          const opt = filtered[i];
          const isCur = opt.value === currentValue;
          const isFoc = i === focusIdx;
          const row = h(
            doc,
            "button",
            "aa-zavio-opt" +
              (isCur ? " is-selected" : "") +
              (isFoc ? " is-kb-focus" : "") +
              (opt.disabled ? " is-disabled" : "")
          );
          row.setAttribute("type", "button");
          row.setAttribute("role", "option");
          row.setAttribute("aria-selected", isCur ? "true" : "false");
          if (opt.disabled) row.disabled = true;

          if (opt.swatchHex) {
            const sw = h(doc, "span", "aa-zavio-opt-swatch");
            sw.style.backgroundColor = opt.swatchHex;
            row.appendChild(sw);
          } else {
            row.appendChild(h(doc, "span", "aa-zavio-opt-led" + (isCur ? " is-on" : "")));
          }
          const copyCol = h(doc, "span", "aa-zavio-opt-copy");
          copyCol.appendChild(h(doc, "span", "aa-zavio-opt-lbl", opt.label));
          if (opt.desc) copyCol.appendChild(h(doc, "span", "aa-zavio-opt-desc", opt.desc));
          row.appendChild(copyCol);
          if (opt.badge) row.appendChild(h(doc, "span", "aa-zavio-opt-badge", opt.badge));
          if (isCur) row.appendChild(h(doc, "span", "aa-zavio-opt-check", "✓"));

          row.addEventListener("mouseenter", () => {
            focusIdx = i;
          });
          row.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            commitOpt(opt);
          });
          listEl.appendChild(row);
          if (isFoc && typeof row.scrollIntoView === "function") {
            try {
              row.scrollIntoView({ block: "nearest" });
            } catch (_) {}
          }
        }
      };

      paintRows();
      hostRoot.appendChild(pop);

      const positionPopover = () => {
        if (btn.isConnected === false || pop.isConnected === false) {
          closeZoteroAvionicsPopovers();
          return;
        }
        const rect = btn.getBoundingClientRect();
        const vw = (win && win.innerWidth) || (doc.documentElement && doc.documentElement.clientWidth) || 1000;
        const vh = (win && win.innerHeight) || (doc.documentElement && doc.documentElement.clientHeight) || 680;
        const minW = Math.max(210, Math.min(380, Math.round(rect.width || 210)));
        pop.style.minWidth = minW + "px";
        const popRect = pop.getBoundingClientRect();
        const pw = Math.max(minW, Math.round(popRect.width || minW));
        const ph = Math.round(popRect.height || 220);
        let left = Math.round(rect.left);
        if (left + pw > vw - 10) left = Math.max(10, vw - pw - 10);
        if (left < 10) left = 10;
        let top = Math.round(rect.bottom + 5);
        if (top + ph > vh - 10 && rect.top > ph + 16) {
          top = Math.max(10, Math.round(rect.top - ph - 5));
        }
        pop.style.left = left + "px";
        pop.style.top = top + "px";
      };
      positionPopover();

      if (searchInput) {
        searchInput.addEventListener("input", () => {
          filterQuery = searchInput.value || "";
          focusIdx = 0;
          paintRows();
          positionPopover();
        });
      }

      const onKeyDown = (ev) => {
        if (ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
          closeZoteroAvionicsPopovers();
          try {
            btn.focus();
          } catch (_) {}
        } else if (ev.key === "ArrowDown") {
          ev.preventDefault();
          if (filtered.length) {
            focusIdx = Math.min(filtered.length - 1, focusIdx + 1);
            paintRows();
          }
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          if (filtered.length) {
            focusIdx = Math.max(0, focusIdx - 1);
            paintRows();
          }
        } else if (ev.key === "Home" && !searchInput) {
          ev.preventDefault();
          focusIdx = 0;
          paintRows();
        } else if (ev.key === "End" && !searchInput) {
          ev.preventDefault();
          focusIdx = Math.max(0, filtered.length - 1);
          paintRows();
        } else if (ev.key === "Enter") {
          ev.preventDefault();
          ev.stopPropagation();
          if (filtered[focusIdx]) commitOpt(filtered[focusIdx]);
        }
      };

      const onPointerDown = (ev) => {
        const t = ev && ev.target;
        if (t && (pop.contains(t) || btn.contains(t))) return;
        closeZoteroAvionicsPopovers();
      };

      doc.addEventListener("pointerdown", onPointerDown, true);
      doc.addEventListener("mousedown", onPointerDown, true);
      doc.addEventListener("keydown", onKeyDown, true);
      if (win && typeof win.addEventListener === "function") {
        win.addEventListener("resize", closeZoteroAvionicsPopovers);
      }

      _activeZoteroAvioCleanup = () => {
        btn.setAttribute("aria-expanded", "false");
        btn.classList.remove("is-open");
        try {
          doc.removeEventListener("pointerdown", onPointerDown, true);
          doc.removeEventListener("mousedown", onPointerDown, true);
          doc.removeEventListener("keydown", onKeyDown, true);
        } catch (_) {}
        if (win && typeof win.removeEventListener === "function") {
          try {
            win.removeEventListener("resize", closeZoteroAvionicsPopovers);
          } catch (_) {}
        }
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      };

      const setT = (win && typeof win.setTimeout === "function" && win.setTimeout.bind(win)) || setTimeout;
      if (searchInput) {
        setT(() => {
          if (searchInput.isConnected !== false) searchInput.focus();
        }, 10);
      } else {
        const firstRow = listEl.querySelector(".aa-zavio-opt.is-selected") || listEl.querySelector(".aa-zavio-opt");
        if (firstRow && typeof firstRow.focus === "function") {
          setT(() => {
            if (firstRow.isConnected !== false) firstRow.focus();
          }, 10);
        }
      }
    };

    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      openPopover();
    });
    btn.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        openPopover();
      }
    });

    Object.defineProperty(btn, "value", {
      configurable: true,
      enumerable: true,
      get() {
        return currentValue;
      },
      set(nextVal) {
        currentValue = String(nextVal == null ? "" : nextVal);
        syncDisplay();
      },
    });

    Object.defineProperty(btn, "options", {
      configurable: true,
      enumerable: true,
      get() {
        return options.map((opt) => ({
          value: opt.value,
          label: opt.label,
          text: opt.label,
          textContent: opt.label,
        }));
      },
    });

    Object.defineProperty(btn, "selectedIndex", {
      configurable: true,
      enumerable: true,
      get() {
        return options.findIndex((opt) => opt.value === currentValue);
      },
      set(idx) {
        const n = Number(idx);
        if (Number.isInteger(n) && n >= 0 && n < options.length) {
          currentValue = options[n].value;
          syncDisplay();
        }
      },
    });

    btn.setAvionicsOptions = (nextOptions, nextVal) => {
      options = normalizeZoteroAvioOptions(nextOptions);
      if (nextVal !== undefined && nextVal !== null) {
        currentValue = String(nextVal);
      } else if (options.length > 0 && !options.some((x) => x.value === currentValue) && o.allowUnlistedValue !== true) {
        currentValue = options[0].value;
      }
      syncDisplay();
      return btn;
    };

    if (parentEl && o.mount !== false && typeof parentEl.appendChild === "function") {
      parentEl.appendChild(btn);
    }
    if (win) {
      bindSafeWindowTeardown(win, () => {
        if (btn.classList.contains("is-open")) closeZoteroAvionicsPopovers();
      });
    }
    return btn;
  }

  function mountZoteroAvionicsSlots(doc, rootEl) {
    const scope = rootEl || doc;
    if (!doc || !scope || typeof scope.querySelectorAll !== "function") return [];
    const slots = Array.from(scope.querySelectorAll(".aa-zavio-slot"));
    const created = [];
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot || !slot.parentNode) continue;
      const slotId = slot.getAttribute("id") || "";
      const prefKey = slot.getAttribute("data-aa-pref") || slot.getAttribute("preference") || "";
      const prefType = slot.getAttribute("data-aa-pref-type") || "";
      const heading = slot.getAttribute("data-aa-heading") || slot.getAttribute("aria-label") || "Select Option";
      const kicker = slot.getAttribute("data-aa-kicker") || "";
      const tip = slot.getAttribute("title") || slot.getAttribute("tooltiptext") || "";
      const extraCls = String(slot.getAttribute("class") || "")
        .split(/\s+/)
        .filter((c) => c && c !== "aa-zavio-slot")
        .join(" ");
      const rawOpts = slot.getAttribute("data-aa-options") || "";
      const initVal = slot.getAttribute("data-aa-value") || slot.getAttribute("value") || undefined;
      const btn = createZoteroAvionicsSelect(doc, {
        id: slotId || undefined,
        cls: extraCls || undefined,
        prefKey: prefKey || undefined,
        prefType: prefType || undefined,
        heading,
        kicker: kicker || undefined,
        title: tip || undefined,
        options: rawOpts,
        value: initVal,
        allowUnlistedValue: slot.getAttribute("data-aa-allow-unlisted") === "true",
      });
      if (btn && slot.parentNode) {
        slot.parentNode.replaceChild(btn, slot);
        created.push(btn);
      }
    }
    return created;
  }

  function createZoteroAvionicsRocker(doc, opts) {
    if (!doc) return null;
    ensureZoteroPipelineStylesheet(doc);
    const win = doc.defaultView;
    const o = opts && typeof opts === "object" ? opts : {};
    let isOn = Boolean(o.value !== undefined ? o.value : o.checked);
    if (o.prefKey) {
      const pInfo = readZoteroPrefTyped(win, o.prefKey, isOn ? "true" : "false");
      isOn = pInfo.value === "true" || pInfo.value === "1";
    }
    const onText = o.onLabel != null ? String(o.onLabel) : "ON";
    const offText = o.offLabel != null ? String(o.offLabel) : "OFF";

    const clsParts = ["aa-rocker-switch"];
    if (isOn) clsParts.push("is-on");
    if (o.compact) clsParts.push("is-compact");
    if (o.cls) clsParts.push(String(o.cls).trim());

    const btn = h(doc, "button", clsParts.join(" "));
    btn.setAttribute("type", "button");
    btn.setAttribute("aria-pressed", isOn ? "true" : "false");
    if (o.id) btn.setAttribute("id", String(o.id));
    if (o.disabled) btn.disabled = true;
    if (o.title || o.tip) {
      const t = String(o.title || o.tip);
      btn.setAttribute("title", t);
      btn.setAttribute("aria-label", t);
    }

    btn.appendChild(h(doc, "span", "aa-rocker-led"));
    btn.appendChild(h(doc, "span", "aa-rocker-lbl", String(o.label || "")));
    let stateEl = null;
    if (!o.hideStateStamp) {
      stateEl = h(doc, "span", "aa-rocker-state", isOn ? onText : offText);
      btn.appendChild(stateEl);
    }

    const syncUi = () => {
      btn.classList.toggle("is-on", isOn);
      btn.setAttribute("aria-pressed", isOn ? "true" : "false");
      if (stateEl) stateEl.textContent = isOn ? onText : offText;
    };

    btn.addEventListener("click", (ev) => {
      if (btn.disabled) return;
      ev.preventDefault();
      if (o.stopPropagation) ev.stopPropagation();
      isOn = !isOn;
      syncUi();
      if (o.prefKey) {
        writeZoteroPrefTyped(win, o.prefKey, isOn ? "true" : "false", "bool");
      }
      try {
        const EvCtor = (win && win.Event) || Event;
        btn.dispatchEvent(new EvCtor("change", { bubbles: true }));
        btn.dispatchEvent(new EvCtor("command", { bubbles: true }));
      } catch (_) {}
      if (typeof o.onChange === "function") {
        o.onChange(isOn, ev);
      }
    });

    Object.defineProperty(btn, "checked", {
      configurable: true,
      enumerable: true,
      get() {
        return isOn;
      },
      set(v) {
        isOn = Boolean(v);
        syncUi();
      },
    });

    btn.setRockerState = (v) => {
      isOn = Boolean(v);
      syncUi();
      return btn;
    };

    if (o.parent && typeof o.parent.appendChild === "function") {
      o.parent.appendChild(btn);
    }
    return btn;
  }

  function renderZoteroSemicircularGaugeSvg(opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const rawVal = Number.isFinite(Number(o.value)) ? Number(o.value) : 0;
    const maxVal = Number.isFinite(Number(o.max)) && Number(o.max) > 0 ? Number(o.max) : 100;
    const ratio = Math.max(0, Math.min(1, rawVal / maxVal));
    const pct100 = Math.round(ratio * 100);
    const isLight = o.theme === "light";
    const arcColor =
      o.accentHex ||
      (pct100 >= 85
        ? isLight
          ? "#059669"
          : "#34d399"
        : pct100 >= 50
        ? isLight
          ? "#d97706"
          : "#fbbf24"
        : isLight
        ? "#dc2626"
        : "#f87171");
    const trackColor = isLight ? "#cbd5e1" : "rgba(148,163,184,0.22)";
    const textColor = isLight ? "#0f172a" : "#f8fafc";
    const subColor = isLight ? "#475569" : "#94a3b8";

    const cx = 56;
    const cy = 50;
    const r = 38;
    const startX = cx - r;
    const startY = cy;
    const endAngle = Math.PI * (1 - ratio);
    const endX = (cx + r * Math.cos(endAngle)).toFixed(2);
    const endY = (cy - r * Math.sin(endAngle)).toFixed(2);
    const needleR = r - 7;
    const nx = (cx + needleR * Math.cos(endAngle)).toFixed(2);
    const ny = (cy - needleR * Math.sin(endAngle)).toFixed(2);
    const displayVal = String(o.displayValue != null ? o.displayValue : `${pct100}%`)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const subLbl = String(o.subLabel != null ? o.subLabel : "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const activePath =
      ratio <= 0.004
        ? ""
        : `<path d="M ${startX} ${startY} A ${r} ${r} 0 0 1 ${endX} ${endY}" fill="none" stroke="${arcColor}" stroke-width="6.5" stroke-linecap="round"/>`;

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 66" width="${Number(o.width) || 104}" height="${Number(o.height) || 61}" data-aa-no-chart-hud="true">`,
      `<path d="M ${startX} ${startY} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="${trackColor}" stroke-width="6.5" stroke-linecap="round"/>`,
      activePath,
      `<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="${arcColor}" stroke-width="2" stroke-linecap="round" opacity="0.9"/>`,
      `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${arcColor}"/>`,
      `<text x="${cx}" y="${subLbl ? 41 : 45}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="13.5" font-weight="800" fill="${textColor}">${displayVal}</text>`,
      subLbl
        ? `<text x="${cx}" y="62" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="7.8" font-weight="800" letter-spacing="0.06em" fill="${subColor}">${subLbl}</text>`
        : "",
      `</svg>`,
    ].join("");
  }

  function mountZoteroAvionicsSvg(doc, hostEl, svgMarkup) {
    if (!doc || !hostEl || !svgMarkup) return null;
    const win = doc.defaultView;
    const ParserCtor = (win && win.DOMParser) || (typeof DOMParser === "function" ? DOMParser : null);
    if (!ParserCtor) return null;
    try {
      const parsed = new ParserCtor().parseFromString(String(svgMarkup), "image/svg+xml");
      const root = parsed && parsed.documentElement;
      if (!root || String(root.nodeName || "").toLowerCase() !== "svg") return null;
      root.removeAttribute("aria-label");
      const imported = typeof doc.importNode === "function" ? doc.importNode(root, true) : root;
      hostEl.textContent = "";
      hostEl.appendChild(imported);
      return imported;
    } catch (_) {
      return null;
    }
  }

  function bindZoteroShareKitToggle(doc, btn, spec) {
    if (!doc || !btn) return btn;
    ensureZoteroPipelineStylesheet(doc);
    const win = doc.defaultView;
    const z = getZoteroRef(win);
    const o = spec && typeof spec === "object" ? spec : {};
    const idleLabel = String(o.labelIdle || "🎁 + Share Kit");
    const loadedLabel = String(o.labelLoaded || "✓ Share Kit");
    btn.classList.add("aa-zshare-toggle-btn");

    const checkLoaded = () => {
      try {
        const store = getZoteroShareKitCartStore(z);
        const items = (store && Array.isArray(store.items) && store.items) || [];
        if (typeof o.matchItem === "function") {
          return items.some((it) => it && o.matchItem(it));
        }
        if (o.fileName) {
          return items.some((it) => it && (it.fileName === o.fileName || it.relPath === o.fileName));
        }
        if (o.itemKey) {
          return items.some((it) => it && (it.key === o.itemKey || it.id === o.itemKey || it.dedupeKey === o.itemKey));
        }
      } catch (_) {}
      return false;
    };

    const syncVisual = () => {
      const loaded = checkLoaded();
      btn.classList.toggle("is-loaded-toggle", loaded);
      btn.setAttribute("aria-pressed", loaded ? "true" : "false");
      btn.textContent = loaded ? loadedLabel : idleLabel;
      const tip = loaded
        ? String(o.tipLoaded || "Loaded in Colleague Share Kit — click again to unload")
        : String(o.tipIdle || "Stage into Colleague Share Kit");
      btn.setAttribute("title", tip);
      btn.setAttribute("aria-label", tip);
    };
    syncVisual();

    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (checkLoaded()) {
        const pred =
          typeof o.matchItem === "function"
            ? o.matchItem
            : o.fileName
            ? (it) => Boolean(it && (it.fileName === o.fileName || it.relPath === o.fileName))
            : (it) => Boolean(it && (it.key === o.itemKey || it.id === o.itemKey || it.dedupeKey === o.itemKey));
        unstageZoteroShareKitAssets(doc, pred);
        syncVisual();
        if (typeof o.onToggled === "function") o.onToggled(false);
        return;
      }
      const built = typeof o.buildAssets === "function" ? await o.buildAssets() : o.assets;
      const list = Array.isArray(built) ? built : built ? [built] : [];
      if (list.length) {
        await stageZoteroShareKitAssets(doc, list, {
          sourcePluginId: o.sourcePluginId || "",
          sourcePluginName: o.sourcePluginName || "",
          stageId: o.stageId || "",
        });
      }
      syncVisual();
      if (typeof o.onToggled === "function") o.onToggled(true);
    });

    if (z) {
      if (!z._aaDoctorCaptureCartListeners) z._aaDoctorCaptureCartListeners = new Set();
      const listener = () => {
        if (btn.isConnected === false || (win && win.closed)) {
          try {
            z._aaDoctorCaptureCartListeners.delete(listener);
          } catch (_) {}
          return;
        }
        syncVisual();
      };
      listener._win = win;
      listener._btn = btn;
      z._aaDoctorCaptureCartListeners.add(listener);
    }
    btn.syncShareKitToggle = syncVisual;
    return btn;
  }

  const exportedApi = {
    seedCalmItemPaneDefault,
    registerAporiaLocalBridgeOwner,
    unregisterAporiaLocalBridgeOwner,
    ensureZoteroSuiteStatusBar,
    openZoteroSuiteStatusMenu,
    dismissZoteroSuiteStatusMenu,
    teardownZoteroSuiteStatusBar,
    getZoteroStatusBarPipelineSpecs,
    getZoteroObsidianSubmenuSpecs,
    isZoteroPipelineSpecAvailable,
    isZoteroObsidianBridgeAvailable,
    getZoteroConfiguredObsidianVault,
    buildObsidianSuiteUri,
    launchObsidianUriFromZotero,
    launchObsidianSuiteTargetFromZotero,
    handleZoteroAporiaOrbActivation,
    translateRectToHostWindow,
    resolveZoteroOrbAnchorRectInHost,
    openZoteroNoteTarget,
    openZoteroPdfTarget,
    pairZoteroButtonWithPopout,
    renderZoteroDualOpenCluster,
    createZoteroAvionicsSelect,
    closeZoteroAvionicsPopovers,
    mountZoteroAvionicsSlots,
    createZoteroAvionicsRocker,
    renderZoteroSemicircularGaugeSvg,
    mountZoteroAvionicsSvg,
    bindZoteroShareKitToggle,
    detectSurfaceLuminanceTheme,
    openZoteroCommandCenterFromOrb,
    bindUnifiedZoteroOrbsInDoc,
    detectTheme,
    bindZoteroThemeWatcher,
    isDeadObj,
    attachZoteroPaneFloatingAppsBar,
    appendStagePill,
    openPipelineGuideDialog,
    openStudioGuideDialog,
    appendZoteroGuideRichText,
    openStudyChronicleGuideDialog,
    createGuideIconSvg,
    createGuideIconButton,
    createDoctorIconSvg,
    createDoctorIconButton,
    createCaptureCartButton,
    renumberZoteroCartItems,
    autoSmartBlackoutZoteroCartItems,
    openZoteroCaptureCartDrawer,
    openZoteroComponentPickerDialog,
    createZoteroComponentTriggerButton,
    getZoteroCaptureCartStore,
    getZoteroShareKitCartStore,
    ensureZoteroAtelierCartHydrated,
    schedulePersistZoteroAtelierCart,
    flushPersistZoteroAtelierCart,
    stageZoteroShareKitAssets,
    unstageZoteroShareKitAssets,
    clearZoteroShareKitCart,
    saveZoteroShareKitZipViaPicker,
    openZoteroShareKitLightbox,
    openZoteroChartLightbox,
    enhanceZoteroChartStage,
    bindZoteroChartStagesInDoc,
    notifyZoteroCaptureCartChanged,
    createBetaBadge,
    createCopySheetsSvg,
    openSuiteDoctorDialog,
    bindF4DoctorShortcut,
    teardownZoteroWindowOverlays,
    initZoteroFilePicker,
    captureZoteroBlurredWindowPng,
    readZoteroPngFromClipboard,
    isBlockedZoteroIrbFile,
    loadZoteroIrbShieldSync,
    promptAndWriteZoteroSaveFile,
    saveZoteroChartSvgViaPicker,
    saveZoteroChartPngViaPicker,
    isValidZoteroRasterDataUrl,
    stackWorkspaceTitleAndStagePill,
    renderZoteroSuiteCompanionDock,
    getZoteroNavHistoryStore,
    recordZoteroWorkspaceNav,
    createWorkspaceNavCluster,
    enhancePreferenceBrandRow,
    scrubZoteroText,
    getZoteroChronicleRuntime,
    collectZoteroLiveLevelReport,
    appendStudyChronicleButton,
    getCore,
  };
  _selfApiRef = exportedApi;
  return exportedApi;
});
