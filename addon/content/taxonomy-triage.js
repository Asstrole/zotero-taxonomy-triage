/* Taxonomy Triage for Zotero 7+ — core runtime */
/* global Zotero, Services, Components, IOUtils, PathUtils, rootURI, addonID, addonVersion, TriageCore, VisualBookCore, CommandCenterCore */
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
    if (cfg.provider === "anthropic") {
      providerSummary = `Anthropic Claude (${cfg.model})`;
    } else if (cfg.provider === "openai") {
      providerSummary = `${TriageCore.isLocalLLM(cfg) ? "Local LLM" : "OpenAI-Compatible"} (${cfg.model})`;
    } else {
      providerSummary = `Google Gemini (${cfg.model})`;
    }
    return {
      companions: [
        {
          id: "notetaker",
          label: "Note-Taker",
          active: ntActive,
          version: ntVersion,
          tooltip: ntActive
            ? "Zotero Taxonomy Note-Taker active (live 9-slot semantic palette & Summary Cards)"
            : "Optional: install Zotero Taxonomy Note-Taker for Alt+1..9 note coding & ✨ Zing selection bar",
        },
        {
          id: "triage",
          label: "PDF Triage",
          active: true,
          version: addonVersion,
          tooltip: "Zotero Taxonomy Triage active (verbatim PDF & note triage, PDF/SVG Visual Books)",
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
    const flags =
      Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_IS_STRING +
      Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_IS_STRING +
      Services.prompt.BUTTON_POS_2 * Services.prompt.BUTTON_TITLE_IS_STRING;
    const choice = Services.prompt.confirmEx(
      w,
      `${pack.icon || "📚"} ${pack.title}`,
      `${pack.summary || ""}\n\n9 Semantic Slots:\n${slotPreview}\n\nPre-Primed Objectives:\n${objPreview}\n\nChoose what to import:`,
      flags,
      "Import Both (Full Pack)",
      "Objectives Only",
      "Taxonomy Only",
      null,
      {}
    );
    const scope = choice === 1 ? "objectives" : choice === 2 ? "palette" : "both";
    const md = TriageCore.buildDisciplinePackMarkdown(pack.id);
    const res = importFromMethodologyText(md, { scope, parentWin: w });
    if (scope !== "objectives") {
      syncPaletteAcrossSuite({ pushOwn: true });
    }
    return { pack, scope, result: res, profiles: getResearchProfiles(), taxonomy: resolveTaxonomy() };
  }

  async function launchLivePlayground(parentWin = null) {
    void parentWin;
    const mainWin = Zotero.getMainWindow();
    const zp = mainWin && mainWin.ZoteroPane;
    const libID =
      (zp && typeof zp.getSelectedLibraryIDs === "function"
        ? zp.getSelectedLibraryIDs()?.[0]
        : zp && typeof zp.getSelectedLibraryID === "function"
        ? zp.getSelectedLibraryID()
        : null) || Zotero.Libraries.userLibraryID;
    const html =
      typeof TriageCore.buildPlaygroundSampleZoteroHTML === "function"
        ? TriageCore.buildPlaygroundSampleZoteroHTML({ taxonomy: resolveTaxonomy() })
        : "<h1>🧪 60-Second Researcher Suite Playground</h1>";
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
    for (const fn of [...ccChangeListeners]) {
      try {
        fn(reason);
      } catch (_) {}
    }
    for (const refreshFn of [...radarRefreshHandles]) {
      try {
        refreshFn();
      } catch (_) {}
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
        ],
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
      name: "PDF Triage",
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

    const rows = [
      {
        id: "zotero-taxonomy-notetaker",
        name: "Zotero Taxonomy Note-Taker",
        layer: 1,
        installed: ntActive,
        version: Zotero.TaxonomyNotetaker?.version || "",
        registered: regMap.has("zotero-taxonomy-notetaker"),
        description: "Alt+1..9 note coding palette, Summary Cards & ✨ Zing selection bar",
        actions: [],
      },
      {
        id: "zotero-taxonomy-triage",
        name: "Zotero Taxonomy Triage",
        layer: 2,
        installed: true,
        version: addonVersion,
        registered: regMap.has("zotero-taxonomy-triage"),
        description: "Verbatim PDF & note triage, Visual Books, Literature Matrix & REFI-QDA bridge",
        actions: [
          {
            label: "▶ Open Batch Queue",
            run: async () => {
              const sel = getSelectedItemsFallback();
              const targets = await resolveTargetPDFs(sel);
              openBatchDialog({ targets, title: `🧠 Taxonomy Triage Queue (${targets.length})` });
            },
          },
          { label: "🧪 60s Playground", run: (w) => launchLivePlayground(w).catch(logError) },
          { label: "⚙️ Preferences", run: () => openPreferencesPane() },
        ],
      },
      {
        id: "zotero-taxonomy-constellation",
        name: "Zotero Taxonomy Constellation",
        layer: 3,
        installed: conActive,
        version: conActive ? Zotero.TaxonomyConstellation?.version || "" : "",
        registered: conActive && regMap.has("zotero-taxonomy-constellation"),
        description: "Cross-corpus epistemic synthesis, Swanson A-B-C bridges, Reviewer #2 & panoramic murals",
        actions: conActions,
      },
      {
        id: "obsidian-bridge",
        name: vaultName ? `Obsidian Bridge (${vaultName})` : "Obsidian Bridge",
        layer: 0,
        installed: Boolean(vaultName),
        version: vaultName ? "configured" : "",
        registered: false,
        description: "1-click Excalidraw Visual Book handoff via obsidian:// URI",
        actions: [{ label: "⚙️ Configure Vault", run: () => openPreferencesPane() }],
      },
      {
        id: "vault-fleet-sync",
        name: "Vault Fleet Sync (Obsidian)",
        layer: 5,
        layerLabel: "Multi-Vault",
        installed: false,
        statusLabel: "○ Obsidian Companion",
        version: "",
        registered: false,
        description:
          "Optional Obsidian desktop plugin to sync Researcher Suite plugins, CSS snippets, hotkeys & API keys across multiple Obsidian vaults",
        actions: [
          {
            label: "↗ GitHub",
            tooltip: "View Vault Fleet Sync for Obsidian on GitHub",
            run: () => {
              if (typeof Zotero.launchURL === "function") {
                Zotero.launchURL("https://github.com/Asstrole/obsidian-vault-fleet-sync");
              }
            },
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
      const s = new Zotero.Search();
      s.libraryID = libID;
      s.addCondition("itemType", "is", "note");
      s.addCondition("tag", "is", "#ai-summary");
      const ids = await s.search();
      for (const id of (ids || []).slice(0, 200)) {
        try {
          const note = await Zotero.Items.getAsync(id);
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
            const parent = await Zotero.Items.getAsync(note.parentItemID);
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
      const cols = Zotero.Collections.getByLibrary(libID, true) || [];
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
        const ids = await s.search();
        for (const id of (ids || []).slice(0, 300)) {
          if (itemById.has(id)) continue;
          const it = await Zotero.Items.getAsync(id);
          if (!it || it.deleted) continue;
          if (!it.isNote() && !it.isAttachment()) continue;
          itemById.set(id, it);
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
          title = String(item.getField?.("title") || item.attachmentFilename || item.key || "").trim();
          fileName = String(item.attachmentFilename || title || item.key || "").trim();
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
        const ledgerMap = getRunLedgerIndex();
        const ledgerKey = getZoteroLedgerKey(item, parentInfo);
        const ledgerArr = Array.isArray(ledgerMap[ledgerKey]) ? ledgerMap[ledgerKey] : [];
        classified.runCount = ledgerArr.length;
        classified.latestRunVersion = ledgerArr.length ? ledgerArr[ledgerArr.length - 1].version || `v${ledgerArr.length}` : "";
        classified.latestRunTier = ledgerArr.length ? ledgerArr[ledgerArr.length - 1].modelTier || "bulk" : "";
        rawAssets.push(classified);
      } catch (_) {}
    }

    return CommandCenterCore.detectSupersededAssets(rawAssets);
  }

  async function selectZoteroAsset(itemID) {
    const mainWin = Zotero.getMainWindow();
    if (mainWin?.ZoteroPane && typeof mainWin.ZoteroPane.selectItem === "function") {
      await mainWin.ZoteroPane.selectItem(Number(itemID), true);
      if (typeof mainWin.focus === "function") mainWin.focus();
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
      const mainWin = Zotero.getMainWindow();
      if (mainWin?.ZoteroPane && typeof mainWin.ZoteroPane.selectItem === "function") {
        await mainWin.ZoteroPane.selectItem(item.id);
        mainWin.focus?.();
        return true;
      }
    } catch (e) {
      logError(e);
    }
    return false;
  }

  async function openZoteroAsset(itemID) {
    const item = await Zotero.Items.getAsync(Number(itemID));
    if (!item || item.deleted) return false;
    if (item.isAttachment()) {
      const filePath = await item.getFilePathAsync();
      if (filePath) {
        const isPdf = /\.pdf$/i.test(filePath) || String(item.attachmentContentType || "").includes("pdf");
        if (isPdf && Zotero.Reader && typeof Zotero.Reader.open === "function") {
          await Zotero.Reader.open(item.id);
          return true;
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
      await selectZoteroAsset(item.id);
      const mainWin = Zotero.getMainWindow();
      if (mainWin?.ZoteroPane && typeof mainWin.ZoteroPane.openNoteWindow === "function") {
        mainWin.ZoteroPane.openNoteWindow(item.id);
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
    const list = Array.isArray(assets) ? assets : [];
    const prepared = [];
    for (const a of list) {
      if (!a || !a.itemID) continue;
      const item = await Zotero.Items.getAsync(Number(a.itemID));
      if (!item || item.deleted) continue;
      if (item.isAttachment()) {
        const filePath = await item.getFilePathAsync();
        if (!filePath) continue;
        const bytes = await IOUtils.read(filePath);
        prepared.push(Object.assign({}, a, { name: a.fileName || item.attachmentFilename || `${item.key}${a.ext || ""}`, data: bytes }));
      } else if (item.isNote()) {
        const rawHtml = item.getNote() || "";
        const safeName = `${TriageCore.sanitizeFileName(a.title || item.key)}.html`;
        const wrapped = [
          "<!DOCTYPE html>",
          '<html lang="en"><head><meta charset="utf-8"/>',
          `<title>${TriageCore.escapeHtml(a.title || "Zotero Note")}</title>`,
          "<style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;max-width:920px;margin:28px auto;padding:0 18px;line-height:1.55;color:#1e293b;}blockquote{margin:10px 0;padding:8px 12px;border-radius:6px;}</style>",
          `</head><body>${rawHtml}</body></html>`,
        ].join("\n");
        prepared.push(Object.assign({}, a, { name: safeName, data: wrapped }));
      }
    }
    if (!prepared.length) throw new Error("No readable Zotero attachments or notes selected.");
    const dateISO = new Date().toISOString().slice(0, 10);
    const bundle = CommandCenterCore.buildAssetDeliveryBundle(prepared, {
      scopeName,
      dateISO,
      triageCore: TriageCore,
    });
    const savedPath = await saveBinaryFileViaPicker(win, bundle.fileName, bundle.zipBytes, {
      title: "Export Research Asset Delivery Bundle (.zip)",
      filterLabel: "Delivery Bundle (*.zip)",
      filterMask: "*.zip",
    });
    return savedPath ? { path: savedPath, bundle } : null;
  }

  async function trashZoteroResearchAssets(assets) {
    const list = Array.isArray(assets) ? assets : [];
    const allowedTagSet = new Set(ZOTERO_GENERATED_ASSET_TAGS.map((t) => t.toLowerCase()));
    let trashedCount = 0;
    for (const a of list) {
      if (!a || !a.itemID) continue;
      const item = await Zotero.Items.getAsync(Number(a.itemID));
      if (!item || item.deleted) continue;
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
    return { trashedCount };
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
        const pdfRes = CommandCenterCore.renderAnalyticsChartPDF(cid, stats, {
          taxonomy: tax,
          theme,
          scopeName,
          dateISO,
          bucket,
          irrResult,
          constellation,
        });
        savedPath = await saveBinaryFileViaPicker(win, pdfRes.fileName, pdfRes.bytes, {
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
      const cols = Zotero.Collections.getByLibrary(libID, true) || [];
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
      const col = collectionID ? Zotero.Collections.get(collectionID) : null;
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

  async function exportNotebookLMPacketViaPicker(win, compiled) {
    return saveTextFileViaPicker(win, compiled.fileName || "NotebookLM_Packet.md", compiled.markdown, {
      title: "Export Citation-Anchored NotebookLM Packet (.md)",
      filterLabel: "Markdown Packet (*.md)",
      filterMask: "*.md",
    });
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
      `Generated ${dateISO} by Researcher Suite Command Center.`,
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

    for (const tag of ["#ai-summary", "#notebooklm-synthesis"]) {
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

    return CommandCenterCore.runSuiteDiagnosticAudit({
      notes: scannedNotes,
      assets,
      canonicalSlots: resolveTaxonomy().slots,
      peerPalettes: getSuitePalettePeers(),
      currentObjectives: profiles,
      driftedObjectives,
      registryPlugins: getDetectedSuitePlugins(),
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
      structuredLayout = false,
    } = {}
  ) {
    const dateISO = new Date().toISOString().slice(0, 10);
    if (format === "zip") {
      const preparedAssets = [];
      for (const a of Array.isArray(selectedAssets) ? selectedAssets : []) {
        if (!a) continue;
        try {
          if (a.filePath) {
            const extLow = String(a.ext || "").toLowerCase();
            if ([".md", ".excalidraw.md", ".txt", ".csv", ".tsv", ".html", ".htm", ".svg", ".json", ".qdc"].includes(extLow)) {
              const textContent = await IOUtils.readUTF8(a.filePath);
              preparedAssets.push({ fileName: a.fileName || a.title || "asset.txt", textContent });
            } else {
              const bytes = await IOUtils.read(a.filePath);
              preparedAssets.push({ fileName: a.fileName || a.title || "asset.bin", bytes });
            }
          } else if (a.itemKind === "note" && a.itemID) {
            const it = await Zotero.Items.getAsync(a.itemID);
            if (it && it.isNote && it.isNote()) {
              preparedAssets.push({
                fileName: a.fileName || `${a.title || a.itemKey || "note"}.html`,
                textContent: String(it.getNote() || ""),
              });
            }
          }
        } catch (_) {}
      }

      const bundle = CommandCenterCore.buildColleagueShareBundle(pack, {
        triageCore: TriageCore,
        dateISO,
        includeQdc,
        includeHtml,
        includeJson,
        includeObjectives,
        includeMethodsBoilerplate,
        methodsMarkdown,
        extraPacks,
        notebookLMPrompts,
        extraAssets: preparedAssets,
        analyticsFiles,
        structuredLayout,
      });
      return saveBinaryFileViaPicker(win, bundle.fileName, bundle.zipBytes, {
        title: "Export Colleague Share Kit (.zip)",
        filterLabel: "Colleague Share Kit (*.zip)",
        filterMask: "*.zip",
      });
    }
    const { scrubbed } = CommandCenterCore.scrubForColleagueShare(pack);
    const stem = TriageCore.sanitizeFileName(scrubbed.name || "Methodology_Pack");
    if (format === "qdc") {
      const qdc = TriageCore.buildRefiQdaCodebookXML(
        { slots: scrubbed.palette },
        {
          activeProfiles: scrubbed.objectives,
          origin: scrubbed.name || "Researcher Suite Command Center",
          dateISO,
        }
      );
      return saveTextFileViaPicker(win, `${stem}_${dateISO}.qdc`, qdc, {
        title: "Export REFI-QDA Codebook (.qdc)",
        filterLabel: "REFI-QDA Codebook (*.qdc)",
        filterMask: "*.qdc",
      });
    }
    if (format === "html") {
      const html = CommandCenterCore.renderColleagueHandoutHTML(scrubbed, { dateISO });
      return saveTextFileViaPicker(win, `${stem}_Handout_${dateISO}.html`, html, {
        title: "Export Offline OLED Methodology Handout (.html)",
        filterLabel: "HTML Handout (*.html)",
        filterMask: "*.html",
      });
    }
    const md = CommandCenterCore.formatStudyPackMD(scrubbed, { triageCore: TriageCore, dateISO });
    return saveTextFileViaPicker(win, `${stem}_Pack_${dateISO}.md`, md, {
      title: "Export Universal Methodology Pack (.md)",
      filterLabel: "Markdown Pack (*.md)",
      filterMask: "*.md",
    });
  }

  async function loadColleagueDiffFileViaPicker(win) {
    const w = win || Zotero.getMainWindow();
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    fp.init(w.browsingContext || w, "Load Colleague Share Kit, Pack, or Codebook (.zip / .qdpx / .qdc / .md / .json)", fp.modeOpen);
    fp.appendFilter("Colleague Kits & Codebooks (*.zip; *.qdpx; *.qdc; *.md; *.json; *.xml; *.txt)", "*.zip; *.qdpx; *.qdc; *.md; *.json; *.xml; *.txt");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK || !fp.file || !fp.file.path) return null;
    const bytes = await IOUtils.read(fp.file.path);
    const isZip = bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    const payload = isZip || /\.(zip|qdpx)$/i.test(fp.file.path) ? bytes : await IOUtils.readUTF8(fp.file.path);
    const parsed = CommandCenterCore.parseColleagueImportPayload(payload, { triageCore: TriageCore });
    return { path: fp.file.path, parsed };
  }

  function openCommandCenterWindow({
    parentWin = null,
    tab = "objectives",
    contextCollection = null,
    filterQuery = "",
    notebooklmScopeKey = "",
  } = {}) {
    const tabOpts = { contextCollection, filterQuery, notebooklmScopeKey };
    try {
      const existing =
        (commandCenterWin && !isDead(commandCenterWin) ? commandCenterWin : null) ||
        Services.wm.getMostRecentWindow("tpt-command-center-window");
      if (existing && !isDead(existing)) {
        existing.focus();
        if (existing.TaxonomyTriageCommandCenter?.selectTab) {
          existing.TaxonomyTriageCommandCenter.selectTab(tab || "objectives", tabOpts);
        }
        commandCenterWin = existing;
        return existing;
      }
    } catch (_) {}

    const win = parentWin || Zotero.getMainWindow();
    const io = {
      api: Zotero.TaxonomyTriage?.api || null,
      TriageCore,
      CommandCenterCore,
      Zotero,
      Services,
      Components,
      initialTab: tab,
      initialContextCollection: contextCollection || null,
      initialFilterQuery: String(filterQuery || ""),
      initialNotebookLMScopeKey: String(notebooklmScopeKey || ""),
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
      isLocal: TriageCore.isLocalLLM(cfg),
      presets: {
        gemini: TriageCore.GEMINI_MODEL_PRESETS || [],
        anthropic: TriageCore.ANTHROPIC_MODEL_PRESETS || [],
        openai: TriageCore.OPENAI_ENDPOINT_PRESETS || [],
      },
    };
  }

  function switchActiveProviderModel({ provider = null, model = null, baseURL = null } = {}) {
    if (provider && ["gemini", "anthropic", "openai"].includes(String(provider).toLowerCase())) {
      setPref("provider", String(provider).toLowerCase());
    }
    const prov = String(getPref("provider", "gemini") || "gemini").toLowerCase();
    if (model != null && String(model).trim()) {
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
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    fp.init(w.browsingContext || w, title, fp.modeSave);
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
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    fp.init(w.browsingContext || w, title, fp.modeSave);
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

  async function loadTextFileViaPicker(win, { title = "Import Methodology Pack, Objective, or Taxonomy (.md / .json / .qdc)" } = {}) {
    const w = win || Zotero.getMainWindow();
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    fp.init(w.browsingContext || w, title, fp.modeOpen);
    fp.appendFilter("Taxonomy, Pack & REFI-QDA (*.md; *.json; *.qdc; *.qde; *.xml; *.txt)", "*.md; *.json; *.qdc; *.qde; *.xml; *.txt");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK) return null;
    if (!fp.file || !fp.file.path) return null;
    const text = await IOUtils.readUTF8(fp.file.path);
    return { path: fp.file.path, text };
  }

  async function loadTaxonomyFileViaPicker(win, { title = "Import Shared Taxonomy (.md / Pack / JSON / .qdc / .qdpx)" } = {}) {
    const w = win || Zotero.getMainWindow();
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    fp.init(w.browsingContext || w, title, fp.modeOpen);
    fp.appendFilter("Shared Taxonomy & REFI-QDA (*.qdpx; *.qdc; *.md; *.json; *.xml; *.txt)", "*.qdpx; *.qdc; *.md; *.json; *.xml; *.txt");
    fp.appendFilter("REFI-QDA Codebook / Project (*.qdc; *.qdpx)", "*.qdc; *.qdpx");
    fp.appendFilters(fp.filterAll);
    const rv = await new Promise((resolve) => fp.open(resolve));
    if (rv !== fp.returnOK) return null;
    if (!fp.file || !fp.file.path) return null;
    const bytes = await IOUtils.read(fp.file.path);
    const isZip = bytes && bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
    if (isZip || /\.qdpx$/i.test(fp.file.path)) {
      return { path: fp.file.path, isBinary: true, bytes };
    }
    const text = await IOUtils.readUTF8(fp.file.path);
    return { path: fp.file.path, isBinary: false, text };
  }

  async function findOrCreateCollectionByName(libraryID, name) {
    const targetName = String(name || "").trim();
    if (!targetName) return null;
    const libID = libraryID || Zotero.Libraries.userLibraryID;
    const allCols = Zotero.Collections.getByLibrary(libID, false) || [];
    const existing = allCols.find((c) => c && String(c.name || "").trim() === targetName);
    if (existing) return existing;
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
    const effTax = taxonomy || (data && data.taxonomy) || resolveTaxonomy();
    const dateISO = (data && data.dateISO) || new Date().toISOString().slice(0, 10);
    const baseLabel = String(scopeName || (data && (data.scopeName || data.title)) || "QDA Project").trim();
    let qdpxPath = null;
    let csvPath = null;
    let qdpxRes = null;
    let rows = [];

    if (exportQdpx) {
      qdpxRes = TriageCore.exportRefiQdaQDPX(data, {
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
      rows = TriageCore.buildCodedExcerptsRows(data, {
        taxonomy: effTax,
        activeProfiles,
      });
      const csv = TriageCore.formatCodedExcerptsCSV(rows, { delimiter: "," });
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
    try {
      let ck = String(parent.getField("citationKey") || "").trim();
      if (!ck) {
        const extra = String(parent.getField("extra") || "");
        const cm = /^Citation Key:\s*(\S+)/im.exec(extra);
        if (cm) ck = cm[1].trim();
      }
      return ck;
    } catch (_) {
      return "";
    }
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
    const rawSettings = {
      provider: String(getPref("provider", "gemini") || "gemini").trim(),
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
    await TriageCore.callLLM(cfg, prompt, httpZotero);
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
    const raw = await TriageCore.callLLM(cfg, prompt, httpZotero);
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
    const raw = await TriageCore.callLLM(cfg, prompt, httpZotero);
    const parsed = CommandCenterCore.parseFillInBlankScaffoldResponse(raw, { pinnedSlots });
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async function runAuthoringCritique(draft, { tier = "bulk" } = {}) {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const sources = await collectAuthoringSources(draft);
    const { siblingObjectives, corpusStats } = await collectCorpusInsightsForAuthoring(draft);
    const prompt = CommandCenterCore.buildObjectiveCritiquePrompt(draft, sources, { siblingObjectives, corpusStats });
    const raw = await TriageCore.callLLM(cfg, prompt, httpZotero);
    const parsed = CommandCenterCore.parseObjectiveCritiqueResponse(raw);
    return { result: parsed, cfg, estimatedTokens: prompt.estimatedTokens };
  }

  async function runAuthoringNeoteric(draft, { tier = "frontier" } = {}) {
    const cfg = getTierLlmConfig(tier);
    ensureLlmReady(cfg);
    const sources = await collectAuthoringSources(draft);
    const { slot7Gaps, constellationBridges } = await collectCorpusInsightsForAuthoring(draft);
    const prompt = CommandCenterCore.buildNeotericAvenuesPrompt(draft, sources, { slot7Gaps, constellationBridges });
    const raw = await TriageCore.callLLM(cfg, prompt, httpZotero);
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

  function getSelectedItemsFallback() {
    return Zotero.getMainWindow()?.ZoteroPane?.getSelectedItems?.() || [];
  }

  function isSourcePDFAttachment(item) {
    if (!item || !item.isPDFAttachment?.()) return false;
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
    const col = collection || getActiveSelectedCollection(Zotero.getMainWindow()?.ZoteroPane) || null;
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
    const pages = await extractPages(att, { engine });
    if (skipEmptyText) {
      const textCheck = TriageCore.hasExtractableText(pages);
      if (!textCheck.hasText) {
        const err = new Error("No extractable text layer (scanned/image-only PDF — run OCR first).");
        err.code = "NO_TEXT_LAYER";
        throw err;
      }
    }
    const cfg = getLlmConfig();
    const llm = llmOverride || ((prompt) => TriageCore.callLLM(cfg, prompt, httpZotero, { isCancelled, onRetry }));
    const effProfiles = Array.isArray(activeProfiles) ? activeProfiles : getActiveResearchProfiles();
    if (typeof onStage === "function") onStage("analyzing");
    const plan = await TriageCore.runTriage({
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
    return CommandCenterCore.evaluateLibraryCapabilities({
      isGroup,
      libraryID: lib.libraryID,
      groupID: isGroup ? lib.groupID || lib.id : null,
      libraryName: lib.name || (isGroup ? "Group Library" : "My Library"),
      editable: lib.editable !== false,
      filesEditable: lib.filesEditable !== false,
    });
  }

  function getSelectedLibraryID() {
    try {
      const zp = Zotero.getMainWindow()?.ZoteroPane;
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
      const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
      fp.init(w.browsingContext || w, title, fp.modeGetFolder);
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
        const col = Zotero.Collections.get(collectionID);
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
      const zp = Zotero.getMainWindow()?.ZoteroPane;
      const col = getActiveSelectedCollection(zp);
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
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Components.interfaces.nsIFilePicker);
    fp.init(w.browsingContext || w, "Import teammate coding bundles (.json / .qdpx / .qde)", fp.modeOpenMultiple);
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
      });
      const cfg = getTierLlmConfig(modelTier);
      const raw = llmOverride
        ? await llmOverride(prompt)
        : await TriageCore.callLLM(cfg, prompt, httpZotero, { isCancelled, onRetry });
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
        ann.annotationSortIndex = String(h.sortIndex || "");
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
      const canCallLlm = Boolean(llmOverride) || (cfg.provider === "openai" ? !!cfg.baseURL : !!cfg.apiKey);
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
              : TriageCore.callLLM(cfg, prompt, httpZotero, { isCancelled, onRetry })
        : null;
      const qaDeck = await TriageCore.generateDefenseQADeck(
        {
          title: meta.title,
          citation: meta.citation,
          citekey: (parent && typeof parent.getField === "function" && String(parent.getField("citationKey") || "").trim()) || "",
          year: (parent && typeof parent.getField === "function" && (/\b(19|20)\d{2}\b/.exec(String(parent.getField("date") || "")) || [])[0]) || "",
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
        const qaMd = TriageCore.formatDefenseQAMarkdown(qaDeck, taxonomy, {
          scopeName: meta.title,
          dateISO: new Date().toISOString().slice(0, 10),
        });
        const qaTsv = TriageCore.formatDefenseQAAnkiTSV(qaDeck, taxonomy);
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
      try {
        parentCitekey = String(parent.getField("citationKey") || "").trim();
        if (!parentCitekey) {
          const extra = String(parent.getField("extra") || "");
          const cm = /^Citation Key:\s*(\S+)/im.exec(extra);
          if (cm) parentCitekey = cm[1].trim();
        }
        const dm = /\b(19|20)\d{2}\b/.exec(String(parent.getField("date") || ""));
        if (dm) parentYear = dm[0];
      } catch (_) {}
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
          const isOutput = [PDF_BOOK_TAG, SVG_BOARD_TAG, ADVISOR_BRIEF_TAG, DEFENSE_QA_MD_TAG, DEFENSE_QA_TSV_TAG].some((t) => a.hasTag?.(t));
          if (isOutput && !mayClearItem(a, cctx)) {
            countTeammate(a);
            continue;
          }
          if (a.hasTag?.(PDF_BOOK_TAG)) pdfVisualBooks++;
          if (a.hasTag?.(SVG_BOARD_TAG)) svgVisualBoards++;
          if (a.hasTag?.(ADVISOR_BRIEF_TAG)) htmlBriefs++;
          if (a.hasTag?.(DEFENSE_QA_MD_TAG) || a.hasTag?.(DEFENSE_QA_TSV_TAG)) defenseQADecks++;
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

    if (parent && summaryNotes && typeof parent.getNotes === "function") {
      for (const nId of [...parent.getNotes()]) {
        const n = await Zotero.Items.getAsync(nId);
        if (n && String(n.getNote() || "").includes("📊 AI Taxonomy Summary")) {
          if (!mayClearItem(n, cctx)) {
            teammatePreserved++;
            continue;
          }
          await n.eraseTx();
          deletedNotes++;
        }
      }
    }

    if (parent && visualBoards && typeof parent.getAttachments === "function") {
      for (const aId of [...parent.getAttachments()]) {
        const a = await Zotero.Items.getAsync(aId);
        if (!a || !a.isAttachment?.() || a.id === att.id) continue;
        const isOutput = [PDF_BOOK_TAG, SVG_BOARD_TAG, ADVISOR_BRIEF_TAG, DEFENSE_QA_MD_TAG, DEFENSE_QA_TSV_TAG].some((t) => a.hasTag?.(t));
        if (isOutput && !mayClearItem(a, cctx)) {
          teammatePreserved++;
          continue;
        }
        if (a.hasTag?.(PDF_BOOK_TAG)) {
          await a.eraseTx();
          deletedPdfVisuals++;
        } else if (a.hasTag?.(SVG_BOARD_TAG)) {
          await a.eraseTx();
          deletedSvgVisuals++;
        } else if (a.hasTag?.(ADVISOR_BRIEF_TAG)) {
          await a.eraseTx();
          deletedHtmlBriefs++;
        } else if (a.hasTag?.(DEFENSE_QA_MD_TAG) || a.hasTag?.(DEFENSE_QA_TSV_TAG)) {
          await a.eraseTx();
          deletedDefenseQAs++;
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
    if (inv.defenseQADecks) bullets.push(`• ${inv.defenseQADecks} 🎓 Defense Q&A Deck (.md/.tsv) attachment(s)`);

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
    return { html: root.innerHTML, strippedCount };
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

    if (plain.trim().length < 20) {
      return { html: root.innerHTML, appliedCount: 0, matches: [], bySlot: {}, elapsedMs: 0 };
    }

    const res = await autoHighlightNoteText(Object.assign({}, opts, { text: plain }));
    const spans = Array.isArray(res.spans) ? res.spans : [];
    if (!spans.length) {
      return { html: root.innerHTML, appliedCount: 0, spans: [], matches: [], bySlot: {}, elapsedMs: res.elapsedMs || 0 };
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
      html: root.innerHTML,
      appliedCount: spans.length,
      spans,
      matches: spans,
      bySlot,
      elapsedMs: res.elapsedMs || 0,
    };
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
      onShowAuditDetails: (parentWin, itemTitle, auditText) => {
        Services.prompt.alert(parentWin || win, `Self-Audit Health — ${itemTitle}`, auditText);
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

  function validateLlmConfig() {
    const cfg = getLlmConfig();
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

  function showQuickStartGuide(parentWin) {
    const win = parentWin || Zotero.getMainWindow();
    const guide = [
      "TAXONOMY PDF TRIAGE — 60-SECOND QUICK START",
      "",
      "1. INSTANT ZERO-DOWNLOAD LIVE PLAYGROUND",
      "   • Click '🧪 Try 60-Second Live Playground' below to create a temporary CC-BY 4.0 sandbox note pre-loaded with 3 short academic paragraphs so you can test Alt+1..9, ✨ Zing, and Summary Cards right now.",
      "",
      "2. TWO-PASS VERBATIM WORKFLOW",
      "   • Pass 1 (Highlights): Reads the PDF chunk-by-chunk, verifies every quote verbatim against the PDF text layer, and highlights using your active color taxonomy.",
      "   • Pass 2 (Synthesis & Visuals): Generates the structured 📊 AI Taxonomy Summary note, color-coded 🎯 Why It Matters blocks for each checked Research Objective, and infinitely sharp PDF / SVG Visual Books.",
      "",
      "3. VISUAL BOOK LAYOUTS & COLLECTOR ATELIER THEMES",
      "   • 4 Topologies: Scholarly Bento, Concept Hub, Research Flow, and 16:9 Seminar Slide Deck (hover Layout: to preview).",
      "   • Scholar Easter Egg (Epoché!): Press Alt+Shift+E (or rapid-click ✨ 5×) to unlock 4 museum-grade Atelier themes (1890s Cyanotype, Illuminated Parchment, Swiss Bauhaus, Obsidian Synthwave).",
      "",
      "4. EXECUTION CONTROLS & STUDIO FOCUS CHIME",
      "   • Pacing: 0s for local Ollama, 2s+ for Gemini / Claude.",
      "   • 🎯 Re-Synthesize: Reuse existing verified highlights to rebuild ONLY the Summary Note & Visual Books in seconds.",
      "   • Studio Focus Chime: Click the ✅ COMPLETE badge after a batch for a warm WebAudio Rhodes pentatonic chime on completion.",
      "",
      "5. 5 BUILT-IN DISCIPLINE METHODOLOGY PRESETS",
      "   • Click '📚 Browse Presets…' below (or in the Workspace) for Psychology, Qualitative Phenomenology, Legal/Policy, CS/HCI, and Biomedical starter packs.",
    ].join("\n");
    const flags =
      Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_IS_STRING +
      Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_IS_STRING +
      Services.prompt.BUTTON_POS_2 * Services.prompt.BUTTON_TITLE_IS_STRING;
    const choice = Services.prompt.confirmEx(
      win,
      "Taxonomy Triage — 60-Second Quick Start",
      guide,
      flags,
      "Got It",
      "🧪 Try 60-Second Live Playground",
      "📚 Browse Presets…",
      null,
      {}
    );
    if (choice === 1) {
      launchLivePlayground(win).catch(logError);
    } else if (choice === 2) {
      browseDisciplinePresetsDialog(win);
    }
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
    const defaultDelayMs = TriageCore.isLocalLLM(cfg) ? 0 : 2000;
    const io = {
      title: title || `🧠 Batch Taxonomy Triage (${targets.length} PDF${targets.length === 1 ? "" : "s"})`,
      subtitle,
      targets,
      taxonomy,
      preArmedProfileIds: Array.isArray(preArmedProfileIds) ? preArmedProfileIds.slice() : null,
      getPaletteSyncStatus: () => getPaletteSyncStatus(),
      onSyncPaletteFromNoteTaker: () => syncPaletteFromNoteTaker(),
      modeHint,
      skipTriagedDefault,
      defaultDelayMs,
      modelLabel: `${cfg.provider} · ${cfg.model}`,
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
        const items = Array.isArray(reportData?.items) ? reportData.items.filter((it) => it && it.status === "done") : [];
        const hasLens = items.some((it) => {
          const list = it.synthesis?.projectConnectionsList || it.plan?.projectConnectionsList || [];
          return list.some((blk) => Array.isArray(blk.items) && blk.items.length);
        });
        const md = TriageCore.formatNotebookLMPacketMD(items, reportData?.taxonomy, {
          groupBy: hasLens ? "lens" : "slot",
          scopeName: reportData?.scopeName || "Synthesis Batch",
          dateISO: reportData?.dateISO || new Date().toISOString().slice(0, 10),
        });
        const fname = `NotebookLM Packet — ${reportData?.scopeName || "Batch"} (${reportData?.dateISO || new Date().toISOString().slice(0, 10)}).md`;
        return saveTextFileViaPicker(parentWin, fname, md, { title: "Save NotebookLM Synthesis Anchor Packet (.md)" });
      },
      onExportAdvisorBriefHTML: async (parentWin, reportData) => {
        const allItems = Array.isArray(reportData?.items) ? reportData.items : [];
        const doneItems = allItems.filter((it) => it && it.status === "done");
        const singleMode = doneItems.length === 1 && allItems.length === 1;
        const html = TriageCore.renderAdvisorBriefHTML(singleMode ? doneItems[0] : reportData, {
          mode: singleMode ? "single" : "batch",
          taxonomy: reportData?.taxonomy,
          activeProfiles: reportData?.activeProfiles || [],
          provider: reportData?.provider || "",
          model: reportData?.model || "",
          dateISO: reportData?.dateISO || new Date().toISOString().slice(0, 10),
          visualBookCore: typeof VisualBookCore !== "undefined" ? VisualBookCore : null,
          layout: reportData?.layout || "bento",
          visualTheme: reportData?.theme || "dark",
          includeColorKey: true,
          includeObjectiveBriefs: true,
        });
        const label = singleMode ? doneItems[0].title || "Document" : reportData?.scopeName || "Batch";
        const fname = `Advisor Brief — ${label} (${reportData?.dateISO || new Date().toISOString().slice(0, 10)}).html`;
        return saveTextFileViaPicker(parentWin, fname, html, {
          title: "Save Standalone Advisor Brief (.html)",
          filterLabel: "HTML Files (*.html)",
          filterMask: "*.html",
        });
      },
      onExportDefenseQAMarkdown: async (parentWin, reportData) => {
        const items = Array.isArray(reportData?.items) ? reportData.items.filter((it) => it && it.status === "done") : [];
        const deck = TriageCore.buildOfflineDefenseQADeck({ items }, { taxonomy: reportData?.taxonomy });
        const md = TriageCore.formatDefenseQAMarkdown(deck, reportData?.taxonomy, {
          scopeName: reportData?.scopeName || "Batch Defense Prep",
          dateISO: reportData?.dateISO || new Date().toISOString().slice(0, 10),
        });
        const fname = `Defense Q&A — ${reportData?.scopeName || "Batch"} (${reportData?.dateISO || new Date().toISOString().slice(0, 10)}).md`;
        return saveTextFileViaPicker(parentWin, fname, md, {
          title: "Save Defense / Exam Prep Q&A Deck (.md)",
          filterLabel: "Markdown Files (*.md)",
          filterMask: "*.md",
        });
      },
      onExportDefenseQAAnkiTSV: async (parentWin, reportData) => {
        const items = Array.isArray(reportData?.items) ? reportData.items.filter((it) => it && it.status === "done") : [];
        const deck = TriageCore.buildOfflineDefenseQADeck({ items }, { taxonomy: reportData?.taxonomy });
        const tsv = TriageCore.formatDefenseQAAnkiTSV(deck, reportData?.taxonomy);
        const fname = `Defense Q&A Anki — ${reportData?.scopeName || "Batch"} (${reportData?.dateISO || new Date().toISOString().slice(0, 10)}).tsv`;
        return saveTextFileViaPicker(parentWin, fname, tsv, {
          title: "Save Anki Defense Q&A Deck (.tsv)",
          filterLabel: "TSV Files (*.tsv)",
          filterMask: "*.tsv",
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
      onShowAuditDetails: (parentWin, itemTitle, auditText) => {
        Services.prompt.alert(parentWin || win, `Self-Audit Health — ${itemTitle}`, auditText);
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
    const features = "chrome,dialog,dependent,centerscreen,resizable,width=940,height=790" + (modal ? ",modal" : "");
    dlg = win.openDialog("chrome://taxonomy-triage/content/batch.xhtml", "tpt-batch-queue", features, io);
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
      if (res.qaMdAttachmentKey || res.qaTsvAttachmentKey) lines.push("Attached 🎓 Defense / Exam Prep Q&A Deck (.md & Anki .tsv).");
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

    // Tools menu
    const toolsPopup = doc.getElementById("menu_ToolsPopup");
    if (toolsPopup && !doc.getElementById(TOOLS_CC_ID)) {
      const miCC = doc.createXULElement("menuitem");
      miCC.id = TOOLS_CC_ID;
      miCC.className = MENU_CLASS;
      miCC.setAttribute("label", "🎛️ Researcher Suite Command Center…");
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

    if (!win._tptEpochKeyBound) {
      const onEpochKey = (ev) => {
        if (!alive) return;
        if (ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && String(ev.key || "").toUpperCase() === "E") {
          unlockAtelierThemes({ win, silent: false });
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
          if (!miOffline) {
            miOffline = doc.createXULElement("menuitem");
            miOffline.id = OFFLINE_VB_ID;
            miOffline.className = MENU_CLASS;
            miOffline.setAttribute("label", "🎨 Build Offline Visual Board / PDF (From Annotations)");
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
              ? `🎨 Batch Build Offline Visual Boards / PDFs (${pdfCount} PDFs)…`
              : "🎨 Build Offline Visual Board / PDF (From Annotations)"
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

          sep.hidden = !hasPdf && !hasExistingObs && !hasNotes;
          miAnalyze.hidden = !hasPdf;
          miOffline.hidden = !hasPdf;
          miObsOpen.hidden = !hasExistingObs;
          miObsGen.hidden = !hasPdf || isBatch || !hasVault;
          miClear.hidden = !hasPdf;
          miClearAll.hidden = !hasPdf;
          miNoteAnalyze.hidden = !hasNotes;
          miNoteClear.hidden = !hasNotes || !hasCodedNote;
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
            cCC.setAttribute("label", "▶ Open Collection in Command Center");
            cCC.addEventListener("command", () => {
              const col = getActiveSelectedCollection(win.ZoteroPane);
              if (!col) return;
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
            cOffline.setAttribute("label", "🎨 Build Offline Visual Boards / PDFs for Collection…");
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

          const hasCol = !!getActiveSelectedCollection(win.ZoteroPane);
          const colCaps = inspectZoteroLibraryCapabilities(getSelectedLibraryID());
          for (const m of [cAnalyze, cClearAll]) {
            m.disabled = !colCaps.canWriteNotes;
            if (!colCaps.canWriteNotes) m.setAttribute("tooltiptext", colCaps.readOnlyTooltip);
            else m.removeAttribute("tooltiptext");
          }
          if (colCaps.isGroup && colCaps.canWriteNotes) {
            cClearAll.setAttribute("label", `🗑️ Clear MY pass (${CommandCenterCore.formatCoderTag(getCoderId())}) only in Collection…`);
          }
          cSep.hidden = !hasCol;
          cCC.hidden = !hasCol;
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
    if (!doc || doc.getElementById(RADAR_STYLE_ID)) return;
    const style = doc.createElementNS("http://www.w3.org/1999/xhtml", "style");
    style.id = RADAR_STYLE_ID;
    style.textContent = [
      ".tpt-zradar-root { display:flex; flex-direction:column; gap:7px; padding:6px 4px 10px; font-size:11.5px; color:inherit; }",
      ".tpt-zradar-head { display:flex; align-items:center; justify-content:space-between; gap:7px; padding-bottom:6px; border-bottom:1px solid rgba(148,163,184,0.28); }",
      ".tpt-zradar-brand { display:flex; align-items:center; gap:7px; min-width:0; }",
      ".tpt-zradar-logo { width:52px; height:31px; flex:0 0 auto; display:block; }",
      ".tpt-zradar-titles { display:flex; flex-direction:column; min-width:0; gap:1px; }",
      ".tpt-zradar-title { font-size:12px; font-weight:700; line-height:1.18; }",
      ".tpt-zradar-sub { font-size:10px; opacity:0.72; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }",
      ".tpt-zradar-pills { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }",
      ".tpt-zradar-badge { display:inline-flex; align-items:center; gap:3px; padding:1px 6px; border-radius:999px; font-size:10.3px; font-weight:600; border:1px solid rgba(148,163,184,0.34); background:rgba(148,163,184,0.12); }",
      ".tpt-zradar-badge.is-mono { font-family:monospace; }",
      ".tpt-zradar-badge.is-rose { border-color:rgba(251,113,133,0.48); background:rgba(251,113,133,0.16); color:#e11d48; }",
      ".tpt-zradar-badge.is-sky { border-color:rgba(34,211,238,0.48); background:rgba(34,211,238,0.14); color:#0891b2; }",
      ".tpt-zradar-badge.is-amber { border-color:rgba(251,191,36,0.48); background:rgba(251,191,36,0.16); color:#b45309; }",
      ".tpt-zradar-badge.is-emerald { border-color:rgba(52,211,153,0.48); background:rgba(52,211,153,0.16); color:#047857; }",
      ".tpt-zradar-badge.is-violet { border-color:rgba(167,139,250,0.48); background:rgba(167,139,250,0.16); color:#6d28d9; }",
      ".tpt-zradar-badge.is-warn { border-color:rgba(245,158,11,0.55); background:rgba(245,158,11,0.16); color:#b45309; }",
      ".tpt-zradar-cov { display:flex; flex-wrap:wrap; gap:4px; align-items:center; }",
      ".tpt-zradar-cov-pill { padding:1px 6px; border-radius:4px; font-family:monospace; font-size:9.8px; font-weight:700; border:1px solid rgba(148,163,184,0.34); opacity:0.6; }",
      ".tpt-zradar-cov-pill.is-ok { border-color:rgba(52,211,153,0.5); background:rgba(52,211,153,0.15); color:#047857; opacity:1; }",
      ".tpt-zradar-cov-pill.is-warn { border-color:rgba(251,191,36,0.55); background:rgba(251,191,36,0.15); color:#b45309; opacity:1; }",
      ".tpt-zradar-kicker { font-size:9.8px; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; opacity:0.7; }",
      ".tpt-zradar-brief { border:1px solid rgba(148,163,184,0.28); border-radius:6px; padding:4px 7px; background:rgba(148,163,184,0.06); display:flex; flex-direction:column; gap:4px; }",
      ".tpt-zradar-brief-btn { background:transparent; border:none; padding:0; color:inherit; font-size:10.8px; font-weight:700; text-align:left; cursor:pointer; }",
      ".tpt-zradar-brief-row { font-size:10.6px; line-height:1.36; opacity:0.92; }",
      ".tpt-zradar-ribbon { display:flex; width:100%; height:11px; border-radius:5px; overflow:hidden; border:1px solid rgba(148,163,184,0.3); gap:1px; }",
      ".tpt-zradar-seg { min-width:5px; height:100%; cursor:pointer; border:none; padding:0; }",
      ".tpt-zradar-seg.is-dimmed { opacity:0.35; }",
      ".tpt-zradar-drawer { padding:6px 8px; border-radius:6px; border:1px solid rgba(148,163,184,0.28); border-left:3px solid #38bdf8; background:rgba(148,163,184,0.08); display:flex; flex-direction:column; gap:5px; max-height:220px; overflow-y:auto; }",
      ".tpt-zradar-qitem { display:flex; flex-direction:column; gap:3px; padding-top:4px; border-top:1px solid rgba(148,163,184,0.2); }",
      ".tpt-zradar-qmeta { display:flex; justify-content:space-between; align-items:center; gap:5px; }",
      ".tpt-zradar-obj { display:inline-flex; align-items:center; gap:4px; padding:2px 7px; border-radius:999px; font-size:10.3px; font-weight:600; border:1px solid rgba(148,163,184,0.34); background:transparent; color:inherit; cursor:pointer; }",
      ".tpt-zradar-obj:hover { border-color:#38bdf8; }",
      ".tpt-zradar-filters { display:flex; flex-wrap:wrap; gap:3px; }",
      ".tpt-zradar-fpill { display:inline-flex; align-items:center; gap:3px; padding:1px 6px; border-radius:999px; font-size:10px; font-weight:600; border:1px solid rgba(148,163,184,0.32); background:transparent; color:inherit; cursor:pointer; }",
      ".tpt-zradar-fpill.is-active { border-color:#22d3ee; background:rgba(34,211,238,0.16); }",
      ".tpt-zradar-svg { display:flex; justify-content:center; align-items:center; }",
      ".tpt-zradar-svg svg { max-width:100%; height:auto; display:block; }",
      ".tpt-zradar-svg .tpt-ego-node { cursor:pointer; }",
      ".tpt-zradar-micro { padding:6px 8px; border-radius:6px; border:1px solid rgba(148,163,184,0.28); border-left:3px solid #38bdf8; background:rgba(148,163,184,0.08); display:flex; flex-direction:column; gap:4px; }",
      ".tpt-zradar-mhead { display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:10.8px; font-weight:700; }",
      ".tpt-zradar-mnav { display:flex; justify-content:flex-end; align-items:center; gap:5px; font-size:10.2px; opacity:0.85; }",
      ".tpt-zradar-pivot { font-size:10.2px; font-weight:600; opacity:0.82; background:rgba(148,163,184,0.12); padding:2px 5px; border-radius:4px; }",
      ".tpt-zradar-mquote { font-size:10.6px; line-height:1.38; opacity:0.92; }",
      ".tpt-zradar-acts { display:flex; flex-wrap:wrap; gap:5px; margin-top:2px; }",
      ".tpt-zradar-btn { padding:3px 7px; border-radius:6px; border:1px solid rgba(148,163,184,0.38); background:rgba(148,163,184,0.1); color:inherit; font-size:10.8px; font-weight:600; cursor:pointer; }",
      ".tpt-zradar-btn.is-sm { padding:1px 5px; font-size:10px; }",
      ".tpt-zradar-btn:hover:not(:disabled) { border-color:#22d3ee; }",
      ".tpt-zradar-btn:disabled { opacity:0.52; cursor:not-allowed; }",
      ".tpt-zradar-muted { font-size:10.8px; opacity:0.78; line-height:1.4; }",
      "@media (prefers-color-scheme: dark) { .tpt-zradar-badge.is-rose { color:#fb7185; } .tpt-zradar-badge.is-sky { color:#22d3ee; } .tpt-zradar-badge.is-amber { color:#fbbf24; } .tpt-zradar-badge.is-emerald { color:#34d399; } .tpt-zradar-badge.is-violet { color:#a78bfa; } .tpt-zradar-badge.is-warn { color:#fbbf24; } .tpt-zradar-cov-pill.is-ok { color:#34d399; } .tpt-zradar-cov-pill.is-warn { color:#fbbf24; } }",
    ].join("\n");
    const head = doc.head || doc.documentElement;
    if (head) head.appendChild(style);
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

  async function buildItemRadarSnapshot(rawItem) {
    const parent = resolveRadarParentItemSync(rawItem);
    if (!parent || parent.deleted) return CommandCenterCore.computePaperRadarSnapshot(null);

    const activeTax = resolveTaxonomy();
    const normSlots = CommandCenterCore.normalizePaletteSlots(activeTax.slots);

    const title = String(parent.getField?.("title") || parent.key || "Untitled Item").trim();
    const abstractNote = String(parent.getField?.("abstractNote") || "").trim();
    const publication = String(
      parent.getField?.("publicationTitle") || parent.getField?.("bookTitle") || parent.getField?.("conferenceName") || ""
    ).trim();
    const doi = String(parent.getField?.("DOI") || "").trim();
    const year = extractParentYear(parent) || "";
    let authors = [];
    try {
      authors = (parent.getCreators?.() || [])
        .map((c) => String(c.lastName || c.name || "").trim())
        .filter(Boolean);
    } catch (_) {}
    const citekey = extractParentCitekey(parent);
    const parentTags = (parent.getTags?.() || []).map((t) => String(t.tag || ""));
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
    // Lazily warm corpus cache once per library when standalone fallback has no cached peers yet
    if (
      activeDoc.isTriaged &&
      constellationEdges.length === 0 &&
      (lastCorpusSaturationLibraryID !== parentLibID || !Array.isArray(lastCorpusSaturationItems) || lastCorpusSaturationItems.length === 0) &&
      !radarWarmScanInFlight
    ) {
      radarWarmScanInFlight = scanLibraryCorpusForSaturation(parentLibID)
        .then(() => {
          radarWarmScanInFlight = null;
          if (!alive) return;
          for (const refreshFn of [...radarRefreshHandles]) {
            try {
              refreshFn();
            } catch (_) {}
          }
        })
        .catch(() => {
          radarWarmScanInFlight = null;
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

    // Top Bento Logo Header matching Handyman's Workbench & Snapshot Time-Machine
    const head = mk("div", "tpt-zradar-head");
    const brand = mk("div", "tpt-zradar-brand");
    const logoImg = mk("img", "tpt-zradar-logo");
    logoImg.setAttribute("src", "chrome://taxonomy-triage/content/icons/logo-radar.svg");
    logoImg.setAttribute("width", "52");
    logoImg.setAttribute("height", "31");
    logoImg.setAttribute("alt", "Research Radar logo");
    brand.appendChild(logoImg);
    const titles = mk("div", "tpt-zradar-titles");
    titles.appendChild(mk("div", "tpt-zradar-title", "Research Radar"));
    const objCount = (getResearchProfiles() || []).filter((o) => o && !o.archived).length;
    titles.appendChild(
      mk("div", "tpt-zradar-sub", snap?.authorByline || `${objCount} active objective${objCount === 1 ? "" : "s"}`)
    );
    brand.appendChild(titles);
    head.appendChild(brand);
    root.appendChild(head);

    if (!snap || !snap.isTriaged) {
      const pills = mk("div", "tpt-zradar-pills");
      pills.appendChild(mk("span", "tpt-zradar-badge", "Untriaged"));
      if (caps && caps.isGroup && !canWrite) {
        pills.appendChild(mk("span", "tpt-zradar-badge is-warn", "🔒 Read-Only Group"));
      }
      root.appendChild(pills);
      root.appendChild(
        mk(
          "div",
          "tpt-zradar-muted",
          canWrite
            ? "No Taxonomy Triage passes or mapped highlights detected on this item yet."
            : caps.readOnlyTooltip || "Read-only Group Library — triage writes disabled cleanly."
        )
      );
      if (snap?.objectiveAlignments?.length > 0) {
        root.appendChild(mk("div", "tpt-zradar-kicker", "Pre-Triage Objective Match"));
        const preRow = mk("div", "tpt-zradar-pills");
        for (const oa of snap.objectiveAlignments.slice(0, 4)) {
          const chip = mk("button", "tpt-zradar-obj");
          chip.type = "button";
          const dot = mk("span", "", "●");
          dot.style.color = oa.color || "#FFD400";
          chip.appendChild(dot);
          chip.appendChild(doc.createTextNode(`${oa.name} (${oa.scorePct}%)`));
          chip.addEventListener("click", () => {
            openCommandCenterWindow({ parentWin: win, tab: "objectives", filterQuery: oa.name });
          });
          preRow.appendChild(chip);
        }
        root.appendChild(preRow);
      }
      const acts = mk("div", "tpt-zradar-acts");
      const btnTriage = mk("button", "tpt-zradar-btn", "▶ Triage");
      btnTriage.type = "button";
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
      acts.appendChild(btnTriage);

      const btnCc = mk("button", "tpt-zradar-btn", "🎛️ Command Center");
      btnCc.type = "button";
      btnCc.addEventListener("click", () => openCommandCenterWindow({ parentWin: win, tab: "objectives" }));
      acts.appendChild(btnCc);
      root.appendChild(acts);
      body.appendChild(root);
      return;
    }

    // Header pills: PRISMA tier + Run/Highlights badge + Quotes + Audit Health + Drift + RO
    const pills = mk("div", "tpt-zradar-pills");
    if (snap.readingTier) {
      const tc = snap.tierKey === "tier1" ? "is-rose" : snap.tierKey === "tier2" ? "is-amber" : "is-emerald";
      pills.appendChild(mk("span", `tpt-zradar-badge ${tc}`, snap.readingTier));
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
    if (snap.auditHealthState === "healthy") {
      pills.appendChild(mk("span", "tpt-zradar-badge is-emerald", "🛡️ Healthy"));
    } else if (snap.auditHealthState === "warn") {
      pills.appendChild(mk("span", "tpt-zradar-badge is-amber", "⚠️ Audit Review"));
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

    // Suite Coverage Mini-Strip (SUM · VB · NLM · CON)
    if (snap.coverage) {
      const cov = mk("div", "tpt-zradar-cov");
      cov.appendChild(mk("span", `tpt-zradar-cov-pill${snap.coverage.summary ? " is-ok" : ""}`, "SUM"));
      cov.appendChild(mk("span", `tpt-zradar-cov-pill${snap.coverage.visualBook ? " is-ok" : ""}`, "VB"));
      const nlmCls = snap.coverage.notebookLM ? " is-ok" : snap.coverage.notebookLMStale ? " is-warn" : "";
      cov.appendChild(mk("span", `tpt-zradar-cov-pill${nlmCls}`, "NLM"));
      cov.appendChild(mk("span", `tpt-zradar-cov-pill${snap.coverage.constellation ? " is-ok" : ""}`, "CON"));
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

    // Objective Alignment Chips
    if (snap.objectiveAlignments.length > 0) {
      const objRow = mk("div", "tpt-zradar-pills");
      for (const oa of snap.objectiveAlignments.slice(0, 4)) {
        const chip = mk("button", "tpt-zradar-obj");
        chip.type = "button";
        const dot = mk("span", "", "●");
        dot.style.color = oa.color || "#FFD400";
        chip.appendChild(dot);
        chip.appendChild(doc.createTextNode(`${oa.name} (${oa.scorePct}%)`));
        chip.title = oa.matchedLenses.length
          ? `Matched lenses: ${oa.matchedLenses.join(", ")}`
          : `Objective alignment ${oa.scorePct}%`;
        chip.addEventListener("click", () => {
          openCommandCenterWindow({ parentWin: win, tab: "objectives", filterQuery: oa.name });
        });
        objRow.appendChild(chip);
      }
      root.appendChild(objRow);
    }

    // Interactive Mini Ego-Constellation SVG with Edge Filters, Stepper & Copy Pair
    const isDark = Boolean(
      doc.documentElement?.getAttribute("data-color-scheme") === "dark" ||
        win?.matchMedia?.("(prefers-color-scheme: dark)")?.matches
    );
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
          const b = mk("button", `tpt-zradar-fpill${curFilter === def.key ? " is-active" : ""}`);
          b.type = "button";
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
        const parsed = new DOMParser().parseFromString(svgRes.svg, "image/svg+xml");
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
          svgWrap.appendChild(imported);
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
    const btnResynth = mk("button", "tpt-zradar-btn", snap.objectiveDriftWarning?.drifted ? "🔄 Re-Synth · Drift" : "🔄 Re-Synth");
    btnResynth.type = "button";
    btnResynth.disabled = !canWrite;
    if (!canWrite && caps?.readOnlyTooltip) btnResynth.title = caps.readOnlyTooltip;
    btnResynth.addEventListener("click", async () => {
      if (btnResynth.disabled) return;
      const origTxt = btnResynth.textContent;
      btnResynth.disabled = true;
      btnResynth.textContent = "⏳ Re-Synth…";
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
        btnResynth.textContent = origTxt;
      }
    });
    acts.appendChild(btnResynth);

    if (snap._summaryNoteID) {
      const btnSum = mk("button", "tpt-zradar-btn", "📄 Summary");
      btnSum.type = "button";
      btnSum.addEventListener("click", async () => {
        try {
          if (win?.ZoteroPane?.selectItem) await win.ZoteroPane.selectItem(snap._summaryNoteID);
        } catch (e) {
          logError(e);
        }
      });
      acts.appendChild(btnSum);
    }

    const btnCon = mk("button", "tpt-zradar-btn", "🌌 Constellation");
    btnCon.type = "button";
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

    const btnCc = mk("button", "tpt-zradar-btn", "🎛️ Command Center");
    btnCc.type = "button";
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
      radarSectionID = Zotero.ItemPaneManager.registerSection({
        paneID: "taxonomy-research-radar",
        pluginID: addonID,
        header: {
          l10nID: "taxonomy-triage-radar-header",
          icon: "chrome://taxonomy-triage/content/icons/radar.svg",
        },
        sidenav: {
          l10nID: "taxonomy-triage-radar-sidenav",
          icon: "chrome://taxonomy-triage/content/icons/radar.svg",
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
          const eligible = Boolean(
            item &&
              !item.deleted &&
              (item.isRegularItem?.() ||
                (item.isAttachment?.() && item.isPDFAttachment?.()) ||
                (item.isNote?.() && item.parentID))
          );
          if (typeof setEnabled === "function") setEnabled(eligible);
          if (eligible && typeof setSectionSummary === "function") {
            const parent = resolveRadarParentItemSync(item) || item;
            const tags = (parent.getTags?.() || []).map((t) => String(t.tag || ""));
            const tier = tags.some((t) => /triage-tier-1/i.test(t))
              ? "Tier 1"
              : tags.some((t) => /triage-tier-2/i.test(t))
              ? "Tier 2"
              : tags.some((t) => /triage-tier-3/i.test(t))
              ? "Tier 3"
              : "";
            setSectionSummary(tier);
          }
        },
        onRender: ({ doc, body, item }) => {
          ensureRadarPaneStyle(doc);
          bumpSeq(body);
          if (!item || item.deleted) return;
          // Immediate lightweight placeholder before async hydration completes
          while (body.firstChild) body.removeChild(body.firstChild);
          const p = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
          p.className = "tpt-zradar-muted";
          p.textContent = "Inspecting Research Radar…";
          body.appendChild(p);
        },
        onAsyncRender: async ({ doc, body, item, setSectionSummary }) => {
          const seq = bumpSeq(body);
          if (!alive || !item || item.deleted) return;
          ensureRadarPaneStyle(doc);
          try {
            const snap = await buildItemRadarSnapshot(item);
            if (!alive || renderSeqByBody.get(body) !== seq) return;
            if (typeof setSectionSummary === "function") {
              setSectionSummary(
                snap.isTriaged
                  ? `${snap.latestRunVersion || (snap.triageOrigin === "highlights" ? "HL" : "v1")} · ${snap.verifiedCount}q`
                  : ""
              );
            }
            renderZoteroRadarDom({ doc, body, item, snap, selectedIdx: 0 });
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

  async function compileCollectionNotebookLMPacket(col, parentWin = null) {
    if (!col) return null;
    const win = parentWin || Zotero.getMainWindow();
    const libID = col.libraryID || getSelectedLibraryID();
    await scanLibraryCorpusForSaturation(libID);
    const scopeKey = `col:${col.id}`;
    const resolved = resolveZoteroNotebookLMScopeSync(scopeKey, libID);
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
    const mainWin = Zotero.getMainWindow();
    const win = parentWin || mainWin;
    const pane = (win && win.ZoteroPane) || (mainWin && mainWin.ZoteroPane) || null;
    const selectedLibID = getSelectedLibraryID();

    let col = null;
    if (collectionID) {
      try {
        col = Zotero.Collections.get(collectionID) || null;
      } catch (_) {}
    }
    if (!col && prof && prof.linkedCollection) {
      const want = String(prof.linkedCollection).trim().toLowerCase();
      try {
        const allCols = Zotero.Collections.getByLibrary(selectedLibID, true) || [];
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
        scripts: [rootURI + "content/preferences.js"],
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
      revealLocalFilePath,
      loadColleagueDiffFileViaPicker,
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
        for (const win of Zotero.getMainWindows()) addMainMenus(win);
        registerItemPaneRadarSection();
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
        unregisterItemPaneRadarSection();
        unregisterFromSuiteRegistry();
        try {
          if (commandCenterWin && !isDead(commandCenterWin)) commandCenterWin.close();
          commandCenterWin = null;
        } catch (_) {}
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
