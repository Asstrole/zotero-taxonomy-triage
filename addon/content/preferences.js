/* Taxonomy Triage — Settings pane controller */
/* global Zotero, Services, Components, window, document, AporiaPipelineGuideZotero */
"use strict";

window.TaxonomyTriagePrefs = {
  PREF: "extensions.taxonomy-triage.",
  _sparkleTaps: [],

  resolveHostPrefTheme(pgz, paneEl) {
    try {
      let cur = paneEl || document.documentElement;
      while (cur && cur.nodeType === 1) {
        const bg = window.getComputedStyle ? window.getComputedStyle(cur).backgroundColor : "";
        const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i.exec(String(bg || ""));
        if (m) {
          const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
          if (a >= 0.35) {
            const lum = (0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3])) / 255;
            return lum < 0.52 ? "dark" : "light";
          }
        }
        cur = cur.parentElement;
      }
      if (pgz && typeof pgz.detectTheme === "function") return pgz.detectTheme(document);
    } catch (_) {}
    return "dark";
  },

  init() {
    try {
      const pgz =
        (typeof Zotero !== "undefined" && Zotero ? Zotero.AporiaPipelineGuideZotero : null) ||
        window.AporiaPipelineGuideZotero ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null);
      const paneRootEl = document.getElementById("tpt-prefpane");
      const syncPrefPaneTheme = () => {
        const eff = this.resolveHostPrefTheme(pgz, paneRootEl);
        if (paneRootEl) {
          paneRootEl.setAttribute("data-theme", eff);
          paneRootEl.setAttribute("data-aa-theme", eff);
        }
        const brandRow = document.querySelector("#tpt-prefpane .tpt-brand-row");
        if (brandRow) {
          brandRow.setAttribute("data-theme", eff);
          brandRow.setAttribute("data-aa-theme", eff);
        }
      };
      syncPrefPaneTheme();
      if (pgz && typeof pgz.enhancePreferenceBrandRow === "function") {
        pgz.enhancePreferenceBrandRow(document, {
          rowSelector: ".tpt-brand-row",
          textMarkId: "tpt-pref-aa-btn",
          sealId: "tpt-pref-aa-seal",
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage Preferences (Zotero)",
        });
      }
      if (pgz && typeof pgz.mountZoteroAvionicsSlots === "function" && paneRootEl) {
        pgz.mountZoteroAvionicsSlots(document, paneRootEl);
      }
      syncPrefPaneTheme();
      if (pgz && typeof pgz.bindZoteroThemeWatcher === "function" && paneRootEl && !paneRootEl._tptThemeWatchBound) {
        paneRootEl._tptThemeWatchBound = true;
        pgz.bindZoteroThemeWatcher(document, () => syncPrefPaneTheme(), paneRootEl, { persistent: true });
      }
      this.renderSuiteHealthStrip();
      this.initProviderControls();
      this.populateThemeSelect();
      this.renderTaxonomyTable();
      this.renderProfilesSection();

      const bindBtn = (id, fn) => {
        const el = document.getElementById(id);
        if (el && !el._tptBound) {
          el._tptBound = true;
          el.addEventListener("command", () => fn.call(this));
        }
      };

      bindBtn("tpt-suite-command-center", () => {
        Zotero.TaxonomyTriage?.api?.openCommandCenterWindow?.({ parentWin: window, tab: "objectives" });
      });
      const prefAaBtn = document.getElementById("tpt-pref-aa-btn");
      if (prefAaBtn && !prefAaBtn._tptBound) {
        prefAaBtn._tptBound = true;
        prefAaBtn.addEventListener("click", () => {
          Zotero.TaxonomyTriage?.api?.openCommandCenterWindow?.({ parentWin: window, tab: "cockpit" });
        });
      }
      bindBtn("tpt-suite-sparkle", this.onSparkleTap);
      bindBtn("tpt-suite-sync-palette", this.syncSuitePalette);
      bindBtn("tpt-suite-presets", this.browseDisciplinePresets);
      bindBtn("tpt-suite-playground", this.launchPlayground);
      bindBtn("tpt-browse-presets-pal", this.browseDisciplinePresets);
      bindBtn("tpt-browse-presets-obj", this.browseDisciplinePresets);
      bindBtn("tpt-preview-chime", this.previewFocusChime);
      bindBtn("tpt-test-conn", this.testConnection);
      bindBtn("tpt-fetch-models", this.fetchModels);
      bindBtn("tpt-frontier-fetch-models", this.fetchFrontierModels);
      bindBtn("tpt-frontier-test", this.testFrontierConnection);
      bindBtn("tpt-export-codebook-md", this.exportPaletteCodebookMD);
      bindBtn("tpt-export-codebook-qdc", this.exportPaletteCodebookQDC);
      bindBtn("tpt-export-palette", this.exportPalette);
      bindBtn("tpt-import-palette", this.importPalette);
      bindBtn("tpt-reset-palette", this.resetPalette);
      bindBtn("tpt-open-objectives-dlg", this.openObjectivesEditor);
      bindBtn("tpt-objectives-guide", this.showObjectivesGuide);
      bindBtn("tpt-add-profile", this.addProfile);
      bindBtn("tpt-export-pack-md", this.exportMethodologyPack);
      bindBtn("tpt-export-objectives", this.exportObjectives);
      bindBtn("tpt-import-objectives", this.importObjectives);

      const provMenu = document.getElementById("tpt-provider-select");
      if (provMenu && !provMenu._tptBound) {
        provMenu._tptBound = true;
        provMenu.addEventListener("command", () => {
          setTimeout(() => this.syncProviderBlocks(), 20);
        });
      }

      const fProvMenu = document.getElementById("tpt-frontier-provider");
      if (fProvMenu && !fProvMenu._tptBound) {
        fProvMenu._tptBound = true;
        fProvMenu.addEventListener("command", () => {
          setTimeout(() => this.syncFrontierControls(), 20);
        });
      }
      const fEnCb = document.getElementById("tpt-frontier-enabled");
      if (fEnCb && !fEnCb._tptBound) {
        fEnCb._tptBound = true;
        fEnCb.addEventListener("command", () => {
          setTimeout(() => this.syncFrontierControls(), 20);
        });
      }
      this.syncFrontierControls();

      const srcMenu = document.getElementById("tpt-palette-source");
      if (srcMenu && !srcMenu._tptBound) {
        srcMenu._tptBound = true;
        srcMenu.addEventListener("command", () => {
          setTimeout(() => this.renderTaxonomyTable(), 20);
        });
      }

      const atelierCb = document.getElementById("tpt-atelier-show-cb");
      if (atelierCb && !atelierCb._tptBound) {
        atelierCb._tptBound = true;
        atelierCb.addEventListener("command", () => {
          setTimeout(() => {
            const on = Boolean(Zotero.Prefs.get(this.PREF + "atelier.showThemes", true));
            Zotero.TaxonomyTriage?.api?.setShowAtelierThemes?.(on);
            this.populateThemeSelect();
          }, 20);
        });
      }

      const paneEl = document.getElementById("tpt-prefpane");
      if (paneEl && !paneEl._tptPrefEpochBound) {
        paneEl._tptPrefEpochBound = true;
        if (!paneEl.hasAttribute("tabindex")) paneEl.setAttribute("tabindex", "-1");
        paneEl.addEventListener("keydown", (ev) => {
          if (ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && String(ev.key || "").toUpperCase() === "E") {
            Zotero.TaxonomyTriage?.api?.unlockAtelierThemes?.({ win: window, silent: false });
            this.triggerStripShimmer();
            this.populateThemeSelect();
            this.renderSuiteHealthStrip();
          }
        });
      }
    } catch (e) {
      Zotero.logError(e);
    }
  },

  initProviderControls() {
    const NS = "http://www.w3.org/1999/xhtml";
    const core = Zotero.TaxonomyTriage?.api?.TriageCore;
    if (!core) return;

    const fillSelect = (selId, presets, prefKey, inputId) => {
      const sel = document.getElementById(selId);
      if (!sel) return;
      const cur = String(Zotero.Prefs.get(this.PREF + prefKey, true) || "");
      const opts = [];
      let matched = false;
      for (const m of presets || []) {
        opts.push({ value: m.id, label: m.label || m.id });
        if (m.id === cur) matched = true;
      }
      if (cur && !matched) {
        opts.push({ value: cur, label: `Custom (${cur})` });
      }
      const targetVal = cur || (presets && presets[0] ? presets[0].id : "");
      if (typeof sel.setAvionicsOptions === "function") {
        sel.setAvionicsOptions(opts, targetVal);
      } else {
        try { sel.value = targetVal; } catch (_) {}
      }
      if (!sel._tptBound) {
        sel._tptBound = true;
        const onPick = () => {
          const v = String(sel.value || sel.getAttribute("value") || "");
          if (!v) return;
          Zotero.Prefs.set(this.PREF + prefKey, v, true);
          const inp = document.getElementById(inputId);
          if (inp) inp.value = v;
        };
        sel.addEventListener("change", onPick);
      }
    };

    fillSelect("tpt-gemini-preset", core.GEMINI_MODEL_PRESETS, "gemini.model", "tpt-gemini-model");
    fillSelect("tpt-anthropic-preset", core.ANTHROPIC_MODEL_PRESETS, "anthropic.model", "tpt-anthropic-model");

    const oaiWrap = document.getElementById("tpt-openai-presets");
    if (oaiWrap) {
      while (oaiWrap.firstChild) oaiWrap.removeChild(oaiWrap.firstChild);
      const lbl = document.createElementNS(NS, "span");
      lbl.className = "tpt-profile-sublabel";
      lbl.textContent = "Quick presets:";
      oaiWrap.appendChild(lbl);
      for (const ep of core.OPENAI_ENDPOINT_PRESETS || []) {
        const btn = document.createElementNS(NS, "button");
        btn.type = "button";
        btn.textContent = ep.label;
        btn.addEventListener("click", () => {
          Zotero.Prefs.set(this.PREF + "openai.baseURL", ep.baseURL, true);
          Zotero.Prefs.set(this.PREF + "openai.model", ep.model, true);
          const bInp = document.getElementById("tpt-openai-baseurl");
          const mInp = document.getElementById("tpt-openai-model");
          if (bInp) bInp.value = ep.baseURL;
          if (mInp) mInp.value = ep.model;
          this.setStatus("tpt-conn-status", `Applied ${ep.label} preset (${ep.baseURL}).`);
        });
        oaiWrap.appendChild(btn);
      }
    }

    this.syncProviderBlocks();
  },

  syncProviderBlocks() {
    const prov = String(Zotero.Prefs.get(this.PREF + "provider", true) || "gemini").toLowerCase();
    const g = document.getElementById("tpt-block-gemini");
    const a = document.getElementById("tpt-block-anthropic");
    const o = document.getElementById("tpt-block-openai");
    const off = document.getElementById("tpt-block-offline");
    const fetchBtn = document.getElementById("tpt-fetch-models");
    const testBtn = document.getElementById("tpt-test-conn");
    if (g) g.hidden = prov !== "gemini";
    if (a) a.hidden = prov !== "anthropic";
    if (o) o.hidden = prov !== "openai";
    if (off) off.hidden = prov !== "offline";
    if (fetchBtn) fetchBtn.disabled = prov === "offline";
    if (testBtn) testBtn.disabled = prov === "offline";
  },

  async fetchModels() {
    this.setStatus("tpt-conn-status", "Fetching available models from endpoint…");
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.listProviderModels) return;
      const list = await api.listProviderModels();
      const prov = String(Zotero.Prefs.get(this.PREF + "provider", true) || "gemini").toLowerCase();
      const isLocal =
        prov === "openai" &&
        api.TriageCore &&
        api.TriageCore.isLocalLLM({
          provider: "openai",
          baseURL: String(Zotero.Prefs.get(this.PREF + "openai.baseURL", true) || ""),
        });
      const localHint =
        isLocal && list.length <= 1
          ? " Local Ollama only lists models pulled on this machine — run 'ollama pull qwen2.5:14b' (or another model) in terminal to add more."
          : "";
      if (!list.length) {
        this.setStatus("tpt-conn-status", "No compatible text models returned by endpoint." + localHint);
        return;
      }
      const labels = list.map((m) => (m.label && m.label !== m.id ? `${m.id} — ${m.label}` : m.id));
      const picked = { value: 0 };
      const ok = Services.prompt.select(
        window,
        "Select Live Model",
        `Found ${list.length} available model(s).${localHint ? "\n" + localHint : ""}\nChoose one to activate:`,
        labels,
        picked
      );
      if (!ok) {
        this.setStatus("tpt-conn-status", `Fetched ${list.length} model(s).${localHint}`);
        return;
      }
      const chosen = list[picked.value];
      if (!chosen) return;
      const prefKey = prov === "anthropic" ? "anthropic.model" : prov === "openai" ? "openai.model" : "gemini.model";
      const inpId = prov === "anthropic" ? "tpt-anthropic-model" : prov === "openai" ? "tpt-openai-model" : "tpt-gemini-model";
      Zotero.Prefs.set(this.PREF + prefKey, chosen.id, true);
      const inp = document.getElementById(inpId);
      if (inp) inp.value = chosen.id;
      this.initProviderControls();
      this.setStatus("tpt-conn-status", `Selected model: ${chosen.id}.${localHint}`);
    } catch (e) {
      this.setStatus("tpt-conn-status", `Fetch models failed: ${e.message || e}`);
    }
  },

  showObjectivesGuide() {
    Zotero.TaxonomyTriage?.api?.showObjectivesGuide?.(window);
  },

  showQuickStart() {
    Zotero.TaxonomyTriage?.api?.showQuickStartGuide?.(window);
  },

  previewFocusChime() {
    Zotero.TaxonomyTriage?.api?.playStudioFocusChime?.({ win: window, force: true });
  },

  triggerStripShimmer() {
    const strip = document.getElementById("tpt-suite-strip");
    if (!strip) return;
    strip.classList.remove("is-prismatic-shimmer");
    void strip.offsetWidth;
    strip.classList.add("is-prismatic-shimmer");
    setTimeout(() => strip.classList.remove("is-prismatic-shimmer"), 1550);
  },

  onSparkleTap() {
    const now = Date.now();
    this._sparkleTaps = (this._sparkleTaps || []).filter((t) => now - t <= 2200);
    this._sparkleTaps.push(now);
    if (this._sparkleTaps.length >= 5) {
      this._sparkleTaps = [];
      Zotero.TaxonomyTriage?.api?.unlockAtelierThemes?.({ win: window, silent: false });
      this.triggerStripShimmer();
      this.populateThemeSelect();
      this.renderSuiteHealthStrip();
    }
  },

  renderSuiteHealthStrip() {
    const NS = "http://www.w3.org/1999/xhtml";
    const api = Zotero.TaxonomyTriage?.api;
    const pillsWrap = document.getElementById("tpt-suite-pills");
    const provSpan = document.getElementById("tpt-suite-provider");
    if (!pillsWrap || !api?.getSuiteHealthStatus) return;
    const st = api.getSuiteHealthStatus();
    while (pillsWrap.firstChild) pillsWrap.removeChild(pillsWrap.firstChild);
    for (const c of st.companions || []) {
      const pill = document.createElementNS(NS, "span");
      pill.className = "tpt-suite-pill" + (c.active ? " is-active" : "");
      pill.title = c.tooltip || "";
      const dot = document.createElementNS(NS, "span");
      dot.className = "tpt-suite-dot";
      pill.appendChild(dot);
      const txt = document.createElementNS(NS, "span");
      txt.textContent = `${c.label}${c.version ? ` v${c.version}` : ""}`;
      pill.appendChild(txt);
      pillsWrap.appendChild(pill);
    }
    if (provSpan) {
      provSpan.textContent = `AI: ${st.providerSummary} · Triaged: ${st.totalTriaged}`;
    }
  },

  populateThemeSelect() {
    const api = Zotero.TaxonomyTriage?.api;
    const sel = document.getElementById("tpt-default-theme");
    const showRow = document.getElementById("tpt-atelier-show-row");
    if (showRow && api?.isAtelierUnlocked) {
      showRow.hidden = !api.isAtelierUnlocked();
    }
    if (!sel || !api?.getVisualThemeOptions) return;
    const cur = String(Zotero.Prefs.get(this.PREF + "visualBoard.theme", true) || "dark");
    const opts = api.getVisualThemeOptions(cur, { verbose: true });
    const valid = new Set(opts.map((pair) => pair[0]));
    const target = valid.has(cur) ? cur : "dark";
    if (typeof sel.setAvionicsOptions === "function") {
      sel.setAvionicsOptions(opts, target);
    } else {
      try { sel.value = target; } catch (_) {}
    }
  },

  syncSuitePalette() {
    const api = Zotero.TaxonomyTriage?.api;
    if (!api?.syncPaletteAcrossSuite) return;
    api.syncPaletteAcrossSuite();
    this.renderTaxonomyTable();
    this.renderSuiteHealthStrip();
    this.setStatus("tpt-palette-status", "Synchronized 9-slot semantic palette across Aporia Atelier Zotero plugins.");
  },

  browseDisciplinePresets() {
    const api = Zotero.TaxonomyTriage?.api;
    if (!api?.browseDisciplinePresetsDialog) return;
    const picked = api.browseDisciplinePresetsDialog(window);
    if (picked) {
      this.renderTaxonomyTable();
      this.renderProfilesSection();
      this.setStatus("tpt-objectives-status", `Imported "${picked.pack.title}" (${picked.scope}).`);
    }
  },

  async launchPlayground() {
    const api = Zotero.TaxonomyTriage?.api;
    if (!api?.launchLivePlayground) return;
    await api.launchLivePlayground(window);
  },

  setStatus(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.hidden = !msg;
  },

  async testConnection() {
    this.setStatus("tpt-conn-status", "Testing endpoint…");
    try {
      await Zotero.TaxonomyTriage?.api?.testConnection?.();
      this.setStatus("tpt-conn-status", "Connection succeeded.");
    } catch (e) {
      this.setStatus("tpt-conn-status", `Connection failed: ${e.message || e}`);
    }
  },

  syncFrontierControls() {
    const enabled = Boolean(Zotero.Prefs.get(this.PREF + "frontier.enabled", true));
    const fProv = String(Zotero.Prefs.get(this.PREF + "frontier.provider", true) || "gemini").toLowerCase();
    const fModel = String(Zotero.Prefs.get(this.PREF + "frontier.model", true) || "").trim();
    const det = document.getElementById("tpt-frontier-details");
    const sum = document.getElementById("tpt-frontier-summary");
    const urlRow = document.getElementById("tpt-frontier-baseurl-row");
    if (det && enabled && !det.open) det.open = true;
    if (sum) {
      sum.textContent =
        enabled && fModel
          ? `🧠 Frontier Reasoning Model (Dual-Tier Escalation) — ${fProv} · ${fModel}`
          : "🧠 Frontier Reasoning Model (Dual-Tier Escalation — Optional)";
    }
    if (urlRow) urlRow.hidden = fProv !== "openai";
  },

  async fetchFrontierModels() {
    this.setStatus("tpt-frontier-status", "Fetching Frontier models from endpoint…");
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.listProviderModelsForTier) return;
      const list = await api.listProviderModelsForTier("frontier");
      if (!list.length) {
        this.setStatus("tpt-frontier-status", "No compatible models returned by Frontier endpoint.");
        return;
      }
      const labels = list.map((m) => (m.label && m.label !== m.id ? `${m.id} — ${m.label}` : m.id));
      const picked = { value: 0 };
      const ok = Services.prompt.select(
        window,
        "Select Frontier Reasoning Model",
        `Found ${list.length} available model(s). Choose one for Frontier escalation:`,
        labels,
        picked
      );
      if (!ok) return;
      const chosen = list[picked.value];
      if (!chosen) return;
      Zotero.Prefs.set(this.PREF + "frontier.model", chosen.id, true);
      Zotero.Prefs.set(this.PREF + "frontier.enabled", true, true);
      const inp = document.getElementById("tpt-frontier-model");
      if (inp) inp.value = chosen.id;
      this.syncFrontierControls();
      this.setStatus("tpt-frontier-status", `Selected Frontier model: ${chosen.id}.`);
    } catch (e) {
      this.setStatus("tpt-frontier-status", `Fetch Frontier models failed: ${e.message || e}`);
    }
  },

  async testFrontierConnection() {
    this.setStatus("tpt-frontier-status", "Testing Frontier endpoint…");
    try {
      const cfg = await Zotero.TaxonomyTriage?.api?.testConnectionForTier?.("frontier");
      if (cfg && cfg.fallbackUsed) {
        this.setStatus("tpt-frontier-status", `Fallback active (${cfg.fallbackReason}) — verified Standard ${cfg.model}.`);
      } else {
        this.setStatus("tpt-frontier-status", `🧠 Frontier connection succeeded (${cfg.provider} · ${cfg.model}).`);
      }
    } catch (e) {
      this.setStatus("tpt-frontier-status", `Frontier test failed: ${e.message || e}`);
    }
  },

  renderTaxonomyTable() {
    const tbody = document.getElementById("tpt-taxonomy-tbody");
    const noteEl = document.getElementById("tpt-palette-source-note");
    if (!tbody) return;

    const api = Zotero.TaxonomyTriage?.api;
    const tax = api?.resolveTaxonomy ? api.resolveTaxonomy() : { source: "built-in", slots: [] };
    const isInherited = tax.source === "taxonomy-notetaker";

    const syncBadge = document.getElementById("tpt-palette-sync-badge");
    const syncBtn = document.getElementById("tpt-palette-sync-now");
    if (syncBadge && api?.getPaletteSyncStatus) {
      const sync = api.getPaletteSyncStatus();
      syncBadge.textContent = sync.badgeText;
      syncBadge.style.background =
        sync.status === "drifted"
          ? "rgba(245, 158, 11, 0.22)"
          : sync.status === "inherited" || sync.status === "synced"
          ? "rgba(34, 197, 94, 0.16)"
          : "rgba(148, 163, 184, 0.14)";
      if (syncBtn) {
        syncBtn.hidden = sync.status !== "drifted";
        if (!syncBtn._tptBound) {
          syncBtn._tptBound = true;
          syncBtn.addEventListener("command", () => {
            api.syncPaletteFromNoteTaker?.();
            const srcSel = document.getElementById("tpt-palette-source");
            if (srcSel) srcSel.value = "auto";
            this.renderTaxonomyTable();
            this.setStatus("tpt-palette-status", "Synced palette immediately from Taxonomy Note-Taker.");
          });
        }
      }
    }

    if (noteEl) {
      noteEl.textContent = isInherited
        ? "Inheriting live custom slots from Taxonomy Note-Taker (edit colors/names in Taxonomy Note-Taker settings, or toggle participation below)."
        : "Using built-in / custom Taxonomy Triage palette (editable below).";
    }

    while (tbody.firstChild) tbody.removeChild(tbody.firstChild);

    const NS = "http://www.w3.org/1999/xhtml";
    const enabledRaw = String(Zotero.Prefs.get(this.PREF + "slots.enabled", true) || "1,2,3,4,5,6,7,8,9");
    const enabledSet = new Set(enabledRaw.split(",").map((s) => s.trim()).filter(Boolean));

    const saveEnabled = () => {
      Zotero.Prefs.set(this.PREF + "slots.enabled", [...enabledSet].sort().join(","), true);
    };

    const rows = isInherited ? tax.slots : [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
      const num = String(n);
      return {
        num,
        hex: String(Zotero.Prefs.get(`${this.PREF}color.${num}.hex`, true) || "#FFD400"),
        name: String(Zotero.Prefs.get(`${this.PREF}color.${num}.name`, true) || ""),
        label: String(Zotero.Prefs.get(`${this.PREF}color.${num}.label`, true) || ""),
      };
    });

    for (const slot of rows) {
      const tr = document.createElementNS(NS, "tr");

      // Use checkbox
      const tdUse = document.createElementNS(NS, "td");
      const cb = document.createElementNS(NS, "input");
      cb.type = "checkbox";
      cb.checked = enabledSet.has(String(slot.num));
      cb.addEventListener("change", () => {
        if (cb.checked) enabledSet.add(String(slot.num));
        else enabledSet.delete(String(slot.num));
        saveEnabled();
      });
      tdUse.appendChild(cb);
      tr.appendChild(tdUse);

      // Slot num
      const tdNum = document.createElementNS(NS, "td");
      tdNum.textContent = String(slot.num);
      tr.appendChild(tdNum);

      // Color
      const tdCol = document.createElementNS(NS, "td");
      const colInput = document.createElementNS(NS, "input");
      colInput.type = "color";
      colInput.value = /^#[0-9a-f]{6}$/i.test(slot.hex) ? slot.hex : "#FFD400";
      colInput.disabled = isInherited;
      colInput.addEventListener("change", () => {
        Zotero.Prefs.set(`${this.PREF}color.${slot.num}.hex`, colInput.value.toUpperCase(), true);
      });
      tdCol.appendChild(colInput);
      tr.appendChild(tdCol);

      // Name
      const tdName = document.createElementNS(NS, "td");
      const nameInput = document.createElementNS(NS, "input");
      nameInput.type = "text";
      nameInput.className = "tpt-name";
      nameInput.value = slot.name || "";
      nameInput.readOnly = isInherited;
      nameInput.addEventListener("change", () => {
        Zotero.Prefs.set(`${this.PREF}color.${slot.num}.name`, nameInput.value, true);
      });
      tdName.appendChild(nameInput);
      tr.appendChild(tdName);

      // Label
      const tdLabel = document.createElementNS(NS, "td");
      const labelInput = document.createElementNS(NS, "input");
      labelInput.type = "text";
      labelInput.className = "tpt-label";
      labelInput.value = slot.label || "";
      labelInput.readOnly = isInherited;
      labelInput.addEventListener("change", () => {
        Zotero.Prefs.set(`${this.PREF}color.${slot.num}.label`, labelInput.value, true);
      });
      tdLabel.appendChild(labelInput);
      tr.appendChild(tdLabel);

      tbody.appendChild(tr);
    }
  },

  async exportPaletteCodebookMD() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      const core = api?.TriageCore;
      if (!api || !core) return;
      const tax = api.resolveTaxonomy();
      const md = core.formatTaxonomyCodebookMD(tax.slots, { title: "Semantic Highlighting Taxonomy Codebook" });
      const path = await api.saveTextFileViaPicker(window, "Taxonomy Codebook.md", md, {
        title: "Save Taxonomy Codebook (.md)",
      });
      if (path) {
        this.setStatus("tpt-palette-status", `Exported Taxonomy Codebook (.md) to ${path}`);
      }
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-palette-status", `Export Codebook failed: ${e.message || e}`);
    }
  },

  async exportPaletteCodebookQDC() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.exportRefiQdaCodebookViaPicker) return;
      const path = await api.exportRefiQdaCodebookViaPicker(window);
      if (path) {
        this.setStatus("tpt-palette-status", `Exported REFI-QDA Codebook (.qdc) to ${path}`);
      }
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-palette-status", `Export REFI-QDA (.qdc) failed: ${e.message || e}`);
    }
  },

  exportPalette() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.exportPaletteJSON) return;
      const json = JSON.stringify(api.exportPaletteJSON(), null, 2);
      Components.classes["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Components.interfaces.nsIClipboardHelper)
        .copyString(json);
      this.setStatus("tpt-palette-status", "Copied Taxonomy Palette JSON to clipboard.");
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-palette-status", `Export failed: ${e.message || e}`);
    }
  },

  async importPalette() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.importFromMethodologyText) return;
      const picked = { value: 0 };
      const ok = Services.prompt.select(
        window,
        "Import Shared Taxonomy (.md / Pack / JSON / .qdc / .qdpx)",
        "Choose how you want to import (accepts REFI-QDA .qdc/.qdpx codebooks from NVivo/ATLAS.ti/MAXQDA/Taguette, Taxonomy Codebook .md, Full Methodology Pack, Triage Report, or Palette JSON):",
        ["🔬 Load .qdc / .qdpx / .md / .json File from Disk…", "📋 Paste Markdown, REFI-QDA XML, or JSON Text…"],
        picked
      );
      if (!ok) return;
      let res = null;
      if (picked.value === 0) {
        const loader = api.loadTaxonomyFileViaPicker || api.loadTextFileViaPicker;
        const f = await loader(window, { title: "Import Shared Taxonomy (.qdc / .qdpx / .md / .json)" });
        if (!f) return;
        if (f.isBinary && f.bytes && api.importFromRefiQdaBytes) {
          res = api.importFromRefiQdaBytes(f.bytes, {
            scope: "ask",
            parentWin: window,
            confirmPreview: true,
            syncNoteTaker: true,
          });
        } else {
          res = api.importFromMethodologyText(f.text || "", {
            scope: "ask",
            parentWin: window,
            confirmPreview: true,
            syncNoteTaker: true,
          });
        }
      } else {
        const input = { value: "" };
        const pOk = Services.prompt.prompt(
          window,
          "Import Shared Taxonomy / REFI-QDA Codebook / Pack",
          "Paste Taxonomy Codebook Markdown, REFI-QDA .qdc/.qde XML, Full Methodology Pack, or Palette JSON:",
          input,
          null,
          {}
        );
        if (!pOk || !input.value.trim()) return;
        res = api.importFromMethodologyText(input.value.trim(), {
          scope: "ask",
          parentWin: window,
          confirmPreview: true,
          syncNoteTaker: true,
        });
      }
      if (!res || res.cancelled) {
        this.setStatus("tpt-palette-status", "Import cancelled.");
        return;
      }
      this.renderTaxonomyTable();
      this.renderProfilesSection();
      const parts = [];
      if (res.importedSlots) parts.push(`${res.importedSlots} palette slot(s)`);
      if (res.importedObjectives) parts.push(`${res.importedObjectives} research objective(s)`);
      const ovNote = res.overflowCount ? ` (${res.overflowCount} extra code(s) omitted)` : "";
      this.setStatus("tpt-palette-status", `Imported ${parts.join(" and ") || "0 items"} (source: ${res.kind})${ovNote}.`);
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-palette-status", `Import failed: ${e.message || e}`);
    }
  },

  resetPalette() {
    for (let i = 1; i <= 9; i++) {
      for (const f of ["hex", "name", "label"]) {
        Zotero.Prefs.clear(`${this.PREF}color.${i}.${f}`, true);
      }
    }
    Zotero.Prefs.clear(`${this.PREF}slots.enabled`, true);
    this.renderTaxonomyTable();
    this.setStatus("tpt-palette-status", "Reset built-in palette slots to defaults.");
  },

  renderProfilesSection() {
    const api = Zotero.TaxonomyTriage?.api;
    const core = api?.TriageCore;
    const wrap = document.getElementById("tpt-profiles-container");
    if (!wrap || !api?.getResearchProfiles || !core) return;

    const NS = "http://www.w3.org/1999/xhtml";
    const profiles = api.getResearchProfiles();
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);

    profiles.forEach((prof, idx) => {
      const card = document.createElementNS(NS, "div");
      card.className = "tpt-profile-card";
      const accentHex = core.validHex(prof.color, core.DEFAULT_OBJECTIVE_COLOR);
      card.style.setProperty("--tpt-obj-accent", accentHex);

      const head = document.createElementNS(NS, "div");
      head.className = "tpt-profile-head";

      const pgz =
        (typeof Zotero !== "undefined" && Zotero ? Zotero.AporiaPipelineGuideZotero : null) ||
        window.AporiaPipelineGuideZotero ||
        (typeof AporiaPipelineGuideZotero !== "undefined" ? AporiaPipelineGuideZotero : null);
      if (pgz && typeof pgz.createZoteroAvionicsRocker === "function") {
        const enRocker = pgz.createZoteroAvionicsRocker(document, {
          checked: prof.enabled !== false,
          compact: true,
          label: "Enabled",
          title: "Include this objective during triage & synthesis",
          onChange: (isOn) => {
            profiles[idx].enabled = isOn;
            api.setResearchProfiles(profiles);
          },
        });
        head.appendChild(enRocker);
      } else {
        const enCb = document.createElementNS(NS, "input");
        enCb.type = "checkbox";
        enCb.checked = prof.enabled !== false;
        enCb.title = "Include this objective during triage & synthesis";
        enCb.addEventListener("change", () => {
          profiles[idx].enabled = enCb.checked;
          api.setResearchProfiles(profiles);
        });
        head.appendChild(enCb);
      }

      const colInp = document.createElementNS(NS, "input");
      colInp.type = "color";
      colInp.value = accentHex;
      colInp.title = "Block accent color in Summary Notes & Visual Books";
      colInp.addEventListener("change", () => {
        const nextHex = colInp.value.toUpperCase();
        profiles[idx].color = nextHex;
        card.style.setProperty("--tpt-obj-accent", nextHex);
        api.setResearchProfiles(profiles);
      });
      head.appendChild(colInp);

      const nameInp = document.createElementNS(NS, "input");
      nameInp.type = "text";
      nameInp.placeholder = "Objective name (e.g., Theoretical Framework, Grant Proposal)";
      nameInp.value = prof.name || "";
      nameInp.addEventListener("change", () => {
        profiles[idx].name = nameInp.value.trim() || `Project ${idx + 1}`;
        api.setResearchProfiles(profiles);
      });
      head.appendChild(nameInp);

      const delBtn = document.createElementNS(NS, "button");
      delBtn.type = "button";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        profiles.splice(idx, 1);
        api.setResearchProfiles(profiles);
        this.renderProfilesSection();
      });
      head.appendChild(delBtn);
      card.appendChild(head);

      const lblObj = document.createElementNS(NS, "div");
      lblObj.className = "tpt-profile-sublabel";
      lblObj.textContent = "Research goal / overarching framework:";
      card.appendChild(lblObj);

      const objArea = document.createElementNS(NS, "textarea");
      objArea.placeholder = "Overarching research goal, core question, or conceptual framework…";
      objArea.value = prof.objective || "";
      objArea.addEventListener("change", () => {
        profiles[idx].objective = objArea.value.trim();
        api.setResearchProfiles(profiles);
      });
      card.appendChild(objArea);

      const lblLens = document.createElementNS(NS, "div");
      lblLens.className = "tpt-profile-sublabel";
      lblLens.textContent = "Analytical lenses & working construct definitions (one per line: Lens Name: what to investigate):";
      card.appendChild(lblLens);

      const lensArea = document.createElementNS(NS, "textarea");
      lensArea.className = "tpt-ta-lenses";
      lensArea.placeholder = "Historical: Origin, provenance, and creator connection\nCategorical: Conformity to expected genre or type\nWorking Construct: Clear definition of your novel lens…";
      lensArea.value = core.formatLensLines(
        Array.isArray(prof.lensEntries) && prof.lensEntries.length ? prof.lensEntries : prof.lenses
      );
      lensArea.addEventListener("change", () => {
        const parsed = core.parseLensLines(lensArea.value);
        profiles[idx].lensEntries = parsed;
        profiles[idx].lenses = parsed.map((l) => l.name);
        api.setResearchProfiles(profiles);
      });
      card.appendChild(lensArea);

      const lblSrc = document.createElementNS(NS, "div");
      lblSrc.className = "tpt-profile-sublabel";
      lblSrc.textContent = "Context sources (attach Zotero articles or notes to prime conceptual synthesis):";
      card.appendChild(lblSrc);

      const srcWrap = document.createElementNS(NS, "div");
      srcWrap.className = "tpt-profile-sources";
      const sources = Array.isArray(prof.sources) ? prof.sources : [];
      if (!sources.length) {
        const noneSpan = document.createElementNS(NS, "span");
        noneSpan.className = "tpt-hint";
        noneSpan.textContent = "No Zotero items or notes attached yet.";
        srcWrap.appendChild(noneSpan);
      } else {
        sources.forEach((src, sIdx) => {
          const chip = document.createElementNS(NS, "span");
          chip.className = "tpt-source-chip";
          const icon = src.kind === "zotero-note" ? "📝" : "📚";
          const txt = document.createElementNS(NS, "span");
          txt.textContent = `${icon} ${src.title || src.key}`;
          chip.appendChild(txt);
          const rm = document.createElementNS(NS, "button");
          rm.type = "button";
          rm.textContent = "×";
          rm.title = "Remove context source";
          rm.addEventListener("click", () => {
            profiles[idx].sources.splice(sIdx, 1);
            api.setResearchProfiles(profiles);
            this.renderProfilesSection();
          });
          chip.appendChild(rm);
          srcWrap.appendChild(chip);
        });
      }
      card.appendChild(srcWrap);

      const actRow = document.createElementNS(NS, "div");
      actRow.className = "tpt-profile-actions";

      const btnSel = document.createElementNS(NS, "button");
      btnSel.type = "button";
      btnSel.textContent = "+ Attach Selected Zotero Item";
      btnSel.addEventListener("click", async () => {
        try {
          const sel = Zotero.getMainWindow()?.ZoteroPane?.getSelectedItems?.() || [];
          if (!sel.length) {
            this.setStatus("tpt-objectives-status", "Select an article or note in Zotero's main library pane first.");
            return;
          }
          const ctx = await api.extractZoteroItemContext(sel[0]);
          if (!ctx) return;
          const list = Array.isArray(profiles[idx].sources) ? profiles[idx].sources : (profiles[idx].sources = []);
          const existing = list.find((s) => s.key === ctx.key);
          if (existing) Object.assign(existing, ctx);
          else list.push(ctx);
          api.setResearchProfiles(profiles);
          this.renderProfilesSection();
          this.setStatus("tpt-objectives-status", `Attached "${ctx.title}" to "${profiles[idx].name}".`);
        } catch (e) {
          this.setStatus("tpt-objectives-status", `Attach failed: ${e.message || e}`);
        }
      });
      actRow.appendChild(btnSel);

      const btnSearch = document.createElementNS(NS, "button");
      btnSearch.type = "button";
      btnSearch.textContent = "+ Search Zotero Item / Note…";
      btnSearch.addEventListener("click", () => {
        try {
          if (typeof api.openContextSourcePicker !== "function") return;
          const existingKeys = (profiles[idx].sources || []).map((s) => s.key).filter(Boolean);
          api.openContextSourcePicker({
            parentWin: window,
            objectiveName: profiles[idx].name || "Research Objective",
            existingKeys,
            onAttachKeys: async (keys) => {
              const latest = api.getResearchProfiles();
              const target = latest.find((p) => p.id === profiles[idx].id) || latest[idx];
              if (!target) return { added: 0, updated: 0, attachedKeys: [] };
              const list = Array.isArray(target.sources) ? target.sources : (target.sources = []);
              let added = 0;
              let updated = 0;
              const attachedKeys = [];
              for (const key of keys) {
                const ctx = await api.extractZoteroItemContext(key);
                if (!ctx) continue;
                const ex = list.find((s) => s.key === ctx.key);
                if (ex) {
                  Object.assign(ex, ctx);
                  updated++;
                } else {
                  list.push(ctx);
                  added++;
                }
                attachedKeys.push(ctx.key);
              }
              api.setResearchProfiles(latest);
              this.renderProfilesSection();
              if (added || updated) {
                this.setStatus(
                  "tpt-objectives-status",
                  `Attached ${added} new${updated ? ` (${updated} refreshed)` : ""} source(s) to "${target.name}".`
                );
              }
              return { added, updated, attachedKeys };
            },
          });
        } catch (e) {
          this.setStatus("tpt-objectives-status", `Search failed: ${e.message || e}`);
        }
      });
      actRow.appendChild(btnSearch);

      const btnAuto = document.createElementNS(NS, "button");
      btnAuto.type = "button";
      btnAuto.textContent = "🔎 Auto-Find Matches";
      btnAuto.addEventListener("click", async () => {
        try {
          btnAuto.disabled = true;
          this.setStatus("tpt-objectives-status", `Searching library for matches to "${profiles[idx].name}"…`);
          const found = await api.autoFindLibrarySourcesForProfile(profiles[idx], { maxAttach: 3 });
          if (!found.length) {
            this.setStatus("tpt-objectives-status", "No additional library items or notes matched this objective's keywords.");
            return;
          }
          const list = Array.isArray(profiles[idx].sources) ? profiles[idx].sources : (profiles[idx].sources = []);
          for (const ctx of found) {
            if (!list.some((s) => s.key === ctx.key)) list.push(ctx);
          }
          api.setResearchProfiles(profiles);
          this.renderProfilesSection();
          this.setStatus("tpt-objectives-status", `Auto-attached ${found.length} matching Zotero source(s) to "${profiles[idx].name}".`);
        } catch (e) {
          this.setStatus("tpt-objectives-status", `Auto-find failed: ${e.message || e}`);
        } finally {
          btnAuto.disabled = false;
        }
      });
      actRow.appendChild(btnAuto);

      const btnDistill = document.createElementNS(NS, "button");
      btnDistill.type = "button";
      btnDistill.textContent = "✨ Distill Sources into Framework Brief";
      btnDistill.addEventListener("click", async () => {
        try {
          btnDistill.disabled = true;
          this.setStatus("tpt-objectives-status", `Distilling Framework Brief for "${profiles[idx].name}"…`);
          await api.distillProfileFrameworkBrief(profiles[idx].id);
          this.renderProfilesSection();
          this.setStatus("tpt-objectives-status", `Updated Primed Framework Brief for "${profiles[idx].name}".`);
        } catch (e) {
          this.setStatus("tpt-objectives-status", `Distillation failed: ${e.message || e}`);
        } finally {
          btnDistill.disabled = false;
        }
      });
      actRow.appendChild(btnDistill);
      card.appendChild(actRow);

      const lblBrief = document.createElementNS(NS, "div");
      lblBrief.className = "tpt-profile-sublabel";
      lblBrief.textContent = "Primed Framework Brief (editable — sent directly to synthesis on every triage):";
      card.appendChild(lblBrief);

      const briefArea = document.createElementNS(NS, "textarea");
      briefArea.className = "tpt-ta-brief";
      briefArea.placeholder = "Attach source articles/notes and click '✨ Distill Sources into Framework Brief', or write a concise 200-350 word definition of your framework & working constructs here…";
      briefArea.value = prof.contextBrief || "";
      briefArea.addEventListener("change", () => {
        profiles[idx].contextBrief = briefArea.value.trim();
        api.setResearchProfiles(profiles);
      });
      card.appendChild(briefArea);

      const docRow = document.createElementNS(NS, "div");
      docRow.className = "tpt-profile-actions";

      const btnSaveMd = document.createElementNS(NS, "button");
      btnSaveMd.type = "button";
      btnSaveMd.textContent = "📄 Save Objective (.md)";
      btnSaveMd.addEventListener("click", async () => {
        try {
          const md = core.formatResearchObjectiveMD(profiles[idx]);
          const path = await api.saveTextFileViaPicker(
            window,
            `Objective — ${profiles[idx].name || "Research Objective"}.md`,
            md,
            { title: "Save Research Objective (.md)" }
          );
          if (path) this.setStatus("tpt-objectives-status", `Saved "${profiles[idx].name}" to ${path}`);
        } catch (e) {
          this.setStatus("tpt-objectives-status", `Save (.md) failed: ${e.message || e}`);
        }
      });
      docRow.appendChild(btnSaveMd);

      const btnSaveNote = document.createElementNS(NS, "button");
      btnSaveNote.type = "button";
      btnSaveNote.textContent = "📝 Save Zotero Note";
      btnSaveNote.addEventListener("click", async () => {
        try {
          const saved = await api.saveResearchObjectiveAsZoteroNote(profiles[idx]);
          this.setStatus("tpt-objectives-status", `Saved "${saved.name}" as Zotero Note (${saved.noteKey}).`);
        } catch (e) {
          this.setStatus("tpt-objectives-status", `Save Zotero Note failed: ${e.message || e}`);
        }
      });
      docRow.appendChild(btnSaveNote);

      const btnArch = document.createElementNS(NS, "button");
      btnArch.type = "button";
      btnArch.textContent = prof.archived ? "♻️ Restore" : "📦 Archive";
      btnArch.addEventListener("click", () => {
        const nextArch = !prof.archived;
        profiles[idx].archived = nextArch;
        profiles[idx].enabled = !nextArch;
        api.setResearchProfiles(profiles);
        this.renderProfilesSection();
        this.setStatus("tpt-objectives-status", nextArch ? `Archived "${prof.name}".` : `Restored "${prof.name}".`);
      });
      docRow.appendChild(btnArch);
      card.appendChild(docRow);

      wrap.appendChild(card);
    });
  },

  addProfile() {
    const api = Zotero.TaxonomyTriage?.api;
    if (!api?.getResearchProfiles) return;
    const profiles = api.getResearchProfiles();
    const palette = ["#FFD400", "#2EA8E5", "#E56EEE", "#5FB236", "#F19837", "#FF6666"];
    const id = `prof_${Date.now().toString(36)}`;
    profiles.push({
      id,
      name: `Research Objective ${profiles.length + 1}`,
      enabled: true,
      color: palette[profiles.length % palette.length],
      objective: "",
      contextBrief: "",
      sources: [],
      lensEntries: [],
      lenses: [],
    });
    api.setResearchProfiles(profiles, id);
    this.renderProfilesSection();
  },

  openObjectivesEditor() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.openObjectivesDialog) return;
      api.openObjectivesDialog({ parentWin: window, modal: true });
      this.renderProfilesSection();
    } catch (e) {
      Zotero.logError(e);
    }
  },

  async exportMethodologyPack() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      const core = api?.TriageCore;
      if (!api || !core) return;
      const tax = api.resolveTaxonomy();
      const profiles = api.getResearchProfiles().filter((p) => !p.archived);
      const md = core.formatMethodologyPackMD({
        title: "Research Methodology Pack",
        taxonomy: tax,
        profiles,
      });
      const path = await api.saveTextFileViaPicker(
        window,
        `Methodology Pack (${new Date().toISOString().slice(0, 10)}).md`,
        md,
        { title: "Export Full Research Methodology Pack (.md)" }
      );
      if (path) {
        this.setStatus("tpt-objectives-status", `Exported Full Methodology Pack (${tax.slots.length} slots + ${profiles.length} objectives) to ${path}`);
      }
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-objectives-status", `Export Methodology Pack failed: ${e.message || e}`);
    }
  },

  exportObjectives() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.exportObjectivesJSON) return;
      const json = JSON.stringify(api.exportObjectivesJSON(), null, 2);
      Components.classes["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Components.interfaces.nsIClipboardHelper)
        .copyString(json);
      this.setStatus("tpt-objectives-status", "Copied Research Objectives JSON to clipboard.");
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-objectives-status", `Export failed: ${e.message || e}`);
    }
  },

  async importObjectives() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.importFromMethodologyText) return;
      const picked = { value: 0 };
      const ok = Services.prompt.select(
        window,
        "Import Objective, Pack, or Report",
        "Choose import source (supports Objective .md, Methodology Pack .md, Triage Report, Zotero Note, or JSON):",
        [
          "📄 Load .md or .json File from Disk…",
          "📝 Load Saved Zotero Note (#research-objective / #triage-report)…",
          "📋 Paste Markdown or JSON Text…",
        ],
        picked
      );
      if (!ok) return;
      let rawText = "";
      if (picked.value === 0) {
        const f = await api.loadTextFileViaPicker(window);
        if (!f) return;
        rawText = f.text;
      } else if (picked.value === 1) {
        const notes = await api.listSavedMethodologyNotes();
        if (!notes.length) {
          this.setStatus("tpt-objectives-status", "No saved Zotero notes tagged #research-objective, #triage-report, or #methodology-pack found.");
          return;
        }
        const nPick = { value: 0 };
        const nOk = Services.prompt.select(
          window,
          "Load Saved Methodology Note",
          "Choose a saved Zotero Note:",
          notes.map((n) => n.label),
          nPick
        );
        if (!nOk || !notes[nPick.value]) return;
        rawText = notes[nPick.value].html;
      } else {
        const input = { value: "" };
        const pOk = Services.prompt.prompt(
          window,
          "Import Objectives / Pack / JSON",
          "Paste Objective Markdown, Full Methodology Pack, or JSON:",
          input,
          null,
          {}
        );
        if (!pOk || !input.value.trim()) return;
        rawText = input.value.trim();
      }
      const res = api.importFromMethodologyText(rawText, { scope: "ask", parentWin: window });
      this.renderTaxonomyTable();
      this.renderProfilesSection();
      const parts = [];
      if (res.importedObjectives) parts.push(`${res.importedObjectives} research objective(s)`);
      if (res.importedSlots) parts.push(`${res.importedSlots} palette slot(s)`);
      this.setStatus("tpt-objectives-status", `Imported ${parts.join(" and ") || "0 items"} (source: ${res.kind}).`);
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-objectives-status", `Import failed: ${e.message || e}`);
    }
  },
};
