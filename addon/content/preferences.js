/* Taxonomy PDF Triage — Settings pane controller */
/* global Zotero, Services, Components, window, document */
"use strict";

window.TaxonomyTriagePrefs = {
  PREF: "extensions.taxonomy-triage.",

  init() {
    try {
      this.initProviderControls();
      this.renderTaxonomyTable();
      this.renderProfilesSection();

      const bindBtn = (id, fn) => {
        const el = document.getElementById(id);
        if (el && !el._tptBound) {
          el._tptBound = true;
          el.addEventListener("command", () => fn.call(this));
        }
      };

      bindBtn("tpt-test-conn", this.testConnection);
      bindBtn("tpt-fetch-models", this.fetchModels);
      bindBtn("tpt-export-palette", this.exportPalette);
      bindBtn("tpt-import-palette", this.importPalette);
      bindBtn("tpt-reset-palette", this.resetPalette);
      bindBtn("tpt-objectives-guide", this.showObjectivesGuide);
      bindBtn("tpt-add-profile", this.addProfile);
      bindBtn("tpt-export-objectives", this.exportObjectives);
      bindBtn("tpt-import-objectives", this.importObjectives);

      const provMenu = document.getElementById("tpt-provider-select");
      if (provMenu && !provMenu._tptBound) {
        provMenu._tptBound = true;
        provMenu.addEventListener("command", () => {
          setTimeout(() => this.syncProviderBlocks(), 20);
        });
      }

      const srcMenu = document.getElementById("tpt-palette-source");
      if (srcMenu && !srcMenu._tptBound) {
        srcMenu._tptBound = true;
        srcMenu.addEventListener("command", () => {
          setTimeout(() => this.renderTaxonomyTable(), 20);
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
      let popup = sel.menupopup || sel.querySelector("menupopup");
      if (!popup) {
        popup = document.createXULElement("menupopup");
        sel.appendChild(popup);
      }
      while (popup.firstChild) popup.removeChild(popup.firstChild);
      const cur = String(Zotero.Prefs.get(this.PREF + prefKey, true) || "");
      let matched = false;
      for (const m of presets || []) {
        const mi = document.createXULElement("menuitem");
        mi.setAttribute("value", m.id);
        mi.setAttribute("label", m.label || m.id);
        if (m.id === cur) matched = true;
        popup.appendChild(mi);
      }
      if (cur && !matched) {
        const cust = document.createXULElement("menuitem");
        cust.setAttribute("value", cur);
        cust.setAttribute("label", `Custom (${cur})`);
        popup.appendChild(cust);
      }
      const targetVal = cur || (presets && presets[0] ? presets[0].id : "");
      try { sel.value = targetVal; } catch (_) {}
      if (sel.value !== targetVal) {
        for (const mi of popup.children) {
          if (mi.getAttribute("value") === targetVal) {
            if ("selectedItem" in sel) sel.selectedItem = mi;
            sel.setAttribute("value", targetVal);
            sel.setAttribute("label", mi.getAttribute("label") || targetVal);
            break;
          }
        }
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
        sel.addEventListener("command", onPick);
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
    if (g) g.hidden = prov !== "gemini";
    if (a) a.hidden = prov !== "anthropic";
    if (o) o.hidden = prov !== "openai";
  },

  async fetchModels() {
    this.setStatus("tpt-conn-status", "Fetching available models from endpoint…");
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.listProviderModels) return;
      const list = await api.listProviderModels();
      if (!list.length) {
        this.setStatus("tpt-conn-status", "No compatible text models returned by endpoint.");
        return;
      }
      const labels = list.map((m) => (m.label && m.label !== m.id ? `${m.id} — ${m.label}` : m.id));
      const picked = { value: 0 };
      const ok = Services.prompt.select(
        window,
        "Select Live Model",
        `Found ${list.length} available model(s). Choose one to activate:`,
        labels,
        picked
      );
      if (!ok) {
        this.setStatus("tpt-conn-status", `Fetched ${list.length} model(s).`);
        return;
      }
      const chosen = list[picked.value];
      if (!chosen) return;
      const prov = String(Zotero.Prefs.get(this.PREF + "provider", true) || "gemini").toLowerCase();
      const prefKey = prov === "anthropic" ? "anthropic.model" : prov === "openai" ? "openai.model" : "gemini.model";
      const inpId = prov === "anthropic" ? "tpt-anthropic-model" : prov === "openai" ? "tpt-openai-model" : "tpt-gemini-model";
      Zotero.Prefs.set(this.PREF + prefKey, chosen.id, true);
      const inp = document.getElementById(inpId);
      if (inp) inp.value = chosen.id;
      this.initProviderControls();
      this.setStatus("tpt-conn-status", `Selected model: ${chosen.id}`);
    } catch (e) {
      this.setStatus("tpt-conn-status", `Fetch models failed: ${e.message || e}`);
    }
  },

  showObjectivesGuide() {
    Zotero.TaxonomyTriage?.api?.showObjectivesGuide?.(window);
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

  renderTaxonomyTable() {
    const tbody = document.getElementById("tpt-taxonomy-tbody");
    const noteEl = document.getElementById("tpt-palette-source-note");
    if (!tbody) return;

    const api = Zotero.TaxonomyTriage?.api;
    const tax = api?.resolveTaxonomy ? api.resolveTaxonomy() : { source: "built-in", slots: [] };
    const isInherited = tax.source === "taxonomy-notetaker";

    if (noteEl) {
      noteEl.textContent = isInherited
        ? "Inheriting live custom slots from Taxonomy Note-Taker (edit colors/names in Taxonomy Note-Taker settings, or toggle participation below)."
        : "Using built-in / custom Taxonomy PDF Triage palette (editable below).";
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

  importPalette() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.importPaletteJSON) return;
      const input = { value: "" };
      const ok = Services.prompt.prompt(
        window,
        "Import Taxonomy Palette JSON",
        "Paste a { version: 1, slots: { ... } } Palette JSON:",
        input,
        null,
        {}
      );
      if (!ok || !input.value.trim()) return;
      const parsed = JSON.parse(input.value.trim());
      api.importPaletteJSON(parsed);
      this.renderTaxonomyTable();
      this.setStatus("tpt-palette-status", "Imported Palette JSON (switched palette source to built-in/custom).");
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

      const head = document.createElementNS(NS, "div");
      head.className = "tpt-profile-head";

      const enCb = document.createElementNS(NS, "input");
      enCb.type = "checkbox";
      enCb.checked = prof.enabled !== false;
      enCb.title = "Include this objective during triage & synthesis";
      enCb.addEventListener("change", () => {
        profiles[idx].enabled = enCb.checked;
        api.setResearchProfiles(profiles);
      });
      head.appendChild(enCb);

      const colInp = document.createElementNS(NS, "input");
      colInp.type = "color";
      colInp.value = core.validHex(prof.color, core.DEFAULT_OBJECTIVE_COLOR);
      colInp.title = "Block accent color in Summary Notes & Visual Books";
      colInp.addEventListener("change", () => {
        profiles[idx].color = colInp.value.toUpperCase();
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
      btnSearch.addEventListener("click", async () => {
        try {
          const qObj = { value: "" };
          const ok = Services.prompt.prompt(
            window,
            "Attach Zotero Article or Note",
            "Enter author, title, year, or keyword (leave blank to browse selected & recent items):",
            qObj,
            null,
            {}
          );
          if (!ok) return;
          const hits = await api.searchLibrarySources(qObj.value.trim(), { limit: 30 });
          if (!hits.length) {
            this.setStatus("tpt-objectives-status", `No Zotero items or notes matched "${qObj.value.trim()}".`);
            return;
          }
          const picked = { value: 0 };
          const selOk = Services.prompt.select(
            window,
            "Select Zotero Context Source",
            "Choose an article or note to attach as framework context:",
            hits.map((h) => h.label),
            picked
          );
          if (!selOk || !hits[picked.value]) return;
          const ctx = await api.extractZoteroItemContext(hits[picked.value].key);
          if (!ctx) return;
          const list = Array.isArray(profiles[idx].sources) ? profiles[idx].sources : (profiles[idx].sources = []);
          const existing = list.find((s) => s.key === ctx.key);
          if (existing) Object.assign(existing, ctx);
          else list.push(ctx);
          api.setResearchProfiles(profiles);
          this.renderProfilesSection();
          this.setStatus("tpt-objectives-status", `Attached "${ctx.title}" to "${profiles[idx].name}".`);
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
      briefArea.placeholder = "Attach source articles/notes and click '✨ Distill Sources into Framework Brief', or write a concise 200-350 word definition of your framework & working constructs here…";
      briefArea.value = prof.contextBrief || "";
      briefArea.addEventListener("change", () => {
        profiles[idx].contextBrief = briefArea.value.trim();
        api.setResearchProfiles(profiles);
      });
      card.appendChild(briefArea);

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

  importObjectives() {
    try {
      const api = Zotero.TaxonomyTriage?.api;
      if (!api?.importObjectivesJSON) return;
      const input = { value: "" };
      const ok = Services.prompt.prompt(
        window,
        "Import Research Objectives JSON",
        "Paste a { version: 1, objectives: [ ... ] } JSON:",
        input,
        null,
        {}
      );
      if (!ok || !input.value.trim()) return;
      const parsed = JSON.parse(input.value.trim());
      const res = api.importObjectivesJSON(parsed);
      this.renderProfilesSection();
      this.setStatus("tpt-objectives-status", `Imported ${res.length} research profile(s).`);
    } catch (e) {
      Zotero.logError(e);
      this.setStatus("tpt-objectives-status", `Import failed: ${e.message || e}`);
    }
  },
};
