/* Taxonomy PDF Triage — Settings pane controller */
/* global Zotero, Services, Components, window, document */
"use strict";

window.TaxonomyTriagePrefs = {
  PREF: "extensions.taxonomy-triage.",

  init() {
    try {
      this.renderTaxonomyTable();

      const bindBtn = (id, fn) => {
        const el = document.getElementById(id);
        if (el && !el._tptBound) {
          el._tptBound = true;
          el.addEventListener("command", () => fn.call(this));
        }
      };

      bindBtn("tpt-test-conn", this.testConnection);
      bindBtn("tpt-export-palette", this.exportPalette);
      bindBtn("tpt-import-palette", this.importPalette);
      bindBtn("tpt-reset-palette", this.resetPalette);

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
};
