/* Taxonomy Triage — Research Objectives / Project Lenses Modal Dialog */
/* global Zotero, Services, Components, window, document, Event */
"use strict";

window.TaxonomyTriageObjectives = (function () {
  const NS = "http://www.w3.org/1999/xhtml";
  let io = null;
  let showArchived = false;
  const expandedIds = new Set();

  function el(id) {
    return document.getElementById(id);
  }

  function getApi() {
    return (io && io.api) || (typeof Zotero !== "undefined" && Zotero.TaxonomyTriage && Zotero.TaxonomyTriage.api) || null;
  }

  function getZotero() {
    return (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
  }

  function getServices() {
    return (io && io.Services) || (typeof Services !== "undefined" ? Services : null);
  }

  function getComponents() {
    return (io && io.Components) || (typeof Components !== "undefined" ? Components : null);
  }

  function setStatus(msg) {
    const node = el("tpt-obj-status");
    if (!node) return;
    node.textContent = msg || "";
    node.hidden = !msg;
  }

  function saveProfiles(nextProfiles, activeId) {
    const api = getApi();
    if (!api) return;
    if (activeId !== undefined) api.setResearchProfiles(nextProfiles, activeId);
    else api.setResearchProfiles(nextProfiles);
    if (io && typeof io.onChanged === "function") {
      try {
        io.onChanged(api.getResearchProfiles());
      } catch (_) {}
    }
  }

  function parseZoteroIdList(raw) {
    return String(raw || "")
      .split(/[,\s]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
  }

  async function attachZoteroItemsToProfile(profileId, itemOrKeys) {
    const api = getApi();
    const z = getZotero();
    if (!api) return { added: 0, updated: 0, attachedKeys: [] };
    const latest = api.getResearchProfiles();
    const target = latest.find((p) => p.id === profileId);
    if (!target) return { added: 0, updated: 0, attachedKeys: [] };
    const list = Array.isArray(target.sources) ? target.sources : (target.sources = []);
    let added = 0;
    let updated = 0;
    const attachedKeys = [];
    for (const ref of Array.isArray(itemOrKeys) ? itemOrKeys : []) {
      let itemRef = ref;
      if (typeof ref === "number" && z?.Items?.getAsync) {
        itemRef = await z.Items.getAsync(ref);
      }
      if (!itemRef) continue;
      if (typeof itemRef === "object" && itemRef.isAttachment?.() && itemRef.parentID && z?.Items?.getAsync) {
        const parent = await z.Items.getAsync(itemRef.parentID);
        if (parent) itemRef = parent;
      }
      if (typeof itemRef === "object" && itemRef.isAnnotation?.()) continue;
      const ctx = await api.extractZoteroItemContext(itemRef);
      if (!ctx) continue;
      const existing = list.find((s) => s.key === ctx.key);
      if (existing) {
        Object.assign(existing, ctx);
        updated++;
      } else {
        list.push(ctx);
        added++;
      }
      attachedKeys.push(ctx.key);
    }
    saveProfiles(latest);
    renderCards();
    return { added, updated, attachedKeys, targetName: target.name };
  }

  function createObjRocker(opts) {
    const pgz = window.AporiaPipelineGuideZotero || null;
    if (pgz && typeof pgz.createZoteroAvionicsRocker === "function") {
      return pgz.createZoteroAvionicsRocker(document, opts);
    }
    let isOn = Boolean(opts.checked);
    const btn = document.createElementNS(NS, "button");
    btn.type = "button";
    btn.className = "aa-rocker-switch is-compact" + (isOn ? " is-on" : "");
    if (opts.id) btn.setAttribute("id", opts.id);
    if (opts.disabled) btn.disabled = true;
    if (opts.title) btn.setAttribute("title", opts.title);
    btn.setAttribute("aria-pressed", isOn ? "true" : "false");
    const lbl = document.createElementNS(NS, "span");
    lbl.className = "aa-rocker-lbl";
    lbl.textContent = String(opts.label || "");
    btn.appendChild(lbl);
    const sync = () => {
      btn.classList.toggle("is-on", isOn);
      btn.setAttribute("aria-pressed", isOn ? "true" : "false");
    };
    btn.addEventListener("click", (ev) => {
      if (btn.disabled) return;
      ev.preventDefault();
      isOn = !isOn;
      sync();
      try { btn.dispatchEvent(new Event("change", { bubbles: true })); } catch (_) {}
      if (typeof opts.onChange === "function") opts.onChange(isOn, ev);
    });
    Object.defineProperty(btn, "checked", {
      configurable: true,
      get() { return isOn; },
      set(v) { isOn = Boolean(v); sync(); },
    });
    return btn;
  }

  function updateArchivedToggle(profiles) {
    const archivedCount = (profiles || []).filter((p) => p && p.archived).length;
    const archBtn = el("tpt-obj-show-archived");
    const lbl = el("tpt-obj-archived-label") || (archBtn && archBtn.querySelector ? archBtn.querySelector(".aa-rocker-lbl") : null);
    if (lbl) lbl.textContent = `Show Archived (${archivedCount})`;
    if (archBtn && "checked" in archBtn) archBtn.checked = showArchived;
    const wrap = el("tpt-obj-show-archived-wrap");
    if (wrap) wrap.hidden = archivedCount === 0 && !showArchived;
  }

  function renderCards() {
    const api = getApi();
    const core = api && api.TriageCore;
    const wrap = el("tpt-obj-cards");
    if (!wrap || !api || !core) return;

    const profiles = api.getResearchProfiles();
    updateArchivedToggle(profiles);
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);

    const visibleEntries = profiles
      .map((prof, idx) => ({ prof, idx }))
      .filter(({ prof }) => showArchived || !prof.archived);

    if (!visibleEntries.length) {
      const empty = document.createElementNS(NS, "div");
      empty.className = "tpt-obj-empty";
      empty.textContent = profiles.length
        ? "All saved objectives are currently archived. Check “Show Archived” above to restore one, or click “+ Add Objective”."
        : "No Research Objectives configured yet. Click “+ Add Objective” to create a framework or “📂 Import (.md / Note / Pack / JSON)…” to load an existing objective.";
      wrap.appendChild(empty);
      return;
    }

    visibleEntries.forEach(({ prof, idx }) => {
      const card = document.createElementNS(NS, "div");
      const isExpanded = expandedIds.has(prof.id);
      const accentHex = core.validHex(prof.color, core.DEFAULT_OBJECTIVE_COLOR);
      card.className =
        "tpt-profile-card" +
        (prof.archived ? " is-archived" : "") +
        (isExpanded ? " is-expanded" : "");
      card.style.setProperty("--tpt-obj-accent", accentHex);

      const head = document.createElementNS(NS, "div");
      head.className = "tpt-profile-head";

      const enCb = createObjRocker({
        checked: !prof.archived && prof.enabled !== false,
        disabled: Boolean(prof.archived),
        compact: true,
        label: "Enabled",
        title: prof.archived
          ? "Restore this objective before enabling"
          : "Include this objective during triage & synthesis",
        onChange: (isOn) => {
          profiles[idx].enabled = isOn;
          saveProfiles(profiles);
        },
      });
      head.appendChild(enCb);

      const colInp = document.createElementNS(NS, "input");
      colInp.type = "color";
      colInp.value = accentHex;
      colInp.title = "Block accent color in Summary Notes & Visual Books";
      colInp.addEventListener("change", () => {
        const nextHex = colInp.value.toUpperCase();
        profiles[idx].color = nextHex;
        card.style.setProperty("--tpt-obj-accent", nextHex);
        saveProfiles(profiles);
      });
      head.appendChild(colInp);

      const nameInp = document.createElementNS(NS, "input");
      nameInp.type = "text";
      nameInp.placeholder = "Objective name (e.g., Theoretical Framework, Grant Proposal)";
      nameInp.value = prof.name || "";
      nameInp.addEventListener("change", () => {
        profiles[idx].name = nameInp.value.trim() || `Project ${idx + 1}`;
        saveProfiles(profiles);
      });
      head.appendChild(nameInp);

      if (prof.archived) {
        const pill = document.createElementNS(NS, "span");
        pill.className = "tpt-archived-pill";
        pill.textContent = "Archived";
        head.appendChild(pill);
      }

      const expBtn = document.createElementNS(NS, "button");
      expBtn.type = "button";
      expBtn.className = "tpt-mini";
      expBtn.textContent = isExpanded ? "⤡ Compact" : "⤢ Expand";
      expBtn.title = "Toggle larger editing areas for goal, lenses, and framework brief";
      expBtn.addEventListener("click", () => {
        if (expandedIds.has(prof.id)) expandedIds.delete(prof.id);
        else expandedIds.add(prof.id);
        renderCards();
      });
      head.appendChild(expBtn);

      const dupBtn = document.createElementNS(NS, "button");
      dupBtn.type = "button";
      dupBtn.className = "tpt-mini";
      dupBtn.textContent = "📋 Duplicate";
      dupBtn.title = "Clone this objective into a new editable preset";
      dupBtn.addEventListener("click", () => {
        const clone = JSON.parse(JSON.stringify(prof));
        clone.id = `prof_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`;
        clone.name = `${prof.name || "Objective"} (Copy)`;
        clone.archived = false;
        clone.enabled = true;
        profiles.splice(idx + 1, 0, clone);
        saveProfiles(profiles);
        renderCards();
        setStatus(`Duplicated "${prof.name}".`);
      });
      head.appendChild(dupBtn);

      const archBtn = document.createElementNS(NS, "button");
      archBtn.type = "button";
      archBtn.className = "tpt-mini";
      archBtn.textContent = prof.archived ? "♻️ Restore" : "📦 Archive";
      archBtn.title = prof.archived
        ? "Restore to active preset list"
        : "Archive out of active batch checkboxes while keeping it saved for reuse";
      archBtn.addEventListener("click", () => {
        const nextArch = !prof.archived;
        profiles[idx].archived = nextArch;
        profiles[idx].enabled = !nextArch;
        saveProfiles(profiles);
        renderCards();
        setStatus(nextArch ? `Archived "${prof.name}".` : `Restored "${prof.name}" to active objectives.`);
      });
      head.appendChild(archBtn);

      const delBtn = document.createElementNS(NS, "button");
      delBtn.type = "button";
      delBtn.className = "tpt-mini";
      delBtn.textContent = "Delete";
      delBtn.title = "Permanently remove this Research Objective card (use Archive instead if you want to reuse it later)";
      delBtn.addEventListener("click", () => {
        profiles.splice(idx, 1);
        saveProfiles(profiles);
        renderCards();
      });
      head.appendChild(delBtn);
      card.appendChild(head);

      const lblObj = document.createElementNS(NS, "div");
      lblObj.className = "tpt-profile-sublabel";
      lblObj.textContent = "Research goal / overarching framework:";
      card.appendChild(lblObj);

      const objArea = document.createElementNS(NS, "textarea");
      objArea.className = "tpt-ta-goal";
      objArea.placeholder = "Overarching research goal, core question, or conceptual framework…";
      objArea.value = prof.objective || "";
      objArea.addEventListener("change", () => {
        profiles[idx].objective = objArea.value.trim();
        saveProfiles(profiles);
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
        saveProfiles(profiles);
      });
      card.appendChild(lensArea);

      const lblSrc = document.createElementNS(NS, "div");
      lblSrc.className = "tpt-profile-sublabel";
      lblSrc.textContent = "Context sources (drag & drop articles/notes from Zotero here, or use the buttons below):";
      card.appendChild(lblSrc);

      const srcWrap = document.createElementNS(NS, "div");
      srcWrap.className = "tpt-profile-sources";
      const sources = Array.isArray(prof.sources) ? prof.sources : [];
      if (!sources.length) {
        const noneSpan = document.createElementNS(NS, "span");
        noneSpan.className = "tpt-hint";
        noneSpan.textContent = "📥 Drag & drop Zotero articles or notes onto this card, or click “+ Search Zotero Item / Note…” below.";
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
            saveProfiles(profiles);
            renderCards();
          });
          chip.appendChild(rm);
          srcWrap.appendChild(chip);
        });
      }
      card.appendChild(srcWrap);

      // Drag & drop Zotero items/notes straight onto any Objective card
      let cardDragDepth = 0;
      const canAcceptDrag = (ev) => {
        const dt = ev.dataTransfer;
        if (!dt) return false;
        const types = Array.from(dt.types || []);
        return types.includes("zotero/item") || types.includes("text/x-moz-url");
      };
      card.addEventListener("dragenter", (ev) => {
        if (!canAcceptDrag(ev)) return;
        ev.preventDefault();
        cardDragDepth++;
        card.classList.add("is-drop-active");
      });
      card.addEventListener("dragover", (ev) => {
        if (!canAcceptDrag(ev)) return;
        ev.preventDefault();
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = "copy";
        card.classList.add("is-drop-active");
      });
      card.addEventListener("dragleave", () => {
        cardDragDepth = Math.max(0, cardDragDepth - 1);
        if (cardDragDepth === 0) card.classList.remove("is-drop-active");
      });
      card.addEventListener("drop", async (ev) => {
        if (!canAcceptDrag(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
        cardDragDepth = 0;
        card.classList.remove("is-drop-active");
        try {
          const rawIds = ev.dataTransfer?.getData("zotero/item") || "";
          const ids = parseZoteroIdList(rawIds);
          if (!ids.length) return;
          const res = await attachZoteroItemsToProfile(prof.id, ids);
          if (res.added || res.updated) {
            setStatus(
              `📥 Attached ${res.added} new${res.updated ? ` (${res.updated} refreshed)` : ""} dropped source(s) to "${res.targetName || prof.name}".`
            );
          } else {
            setStatus("Dropped items did not include attachable Zotero articles or notes.");
          }
        } catch (e) {
          setStatus(`Drop failed: ${e.message || e}`);
        }
      });

      const actRow = document.createElementNS(NS, "div");
      actRow.className = "tpt-profile-actions";

      const btnSel = document.createElementNS(NS, "button");
      btnSel.type = "button";
      btnSel.className = "tpt-btn-attach-selected";
      btnSel.textContent = "+ Attach Selected Zotero Item(s)";
      btnSel.title = "Attach all articles or notes currently selected in Zotero's main library pane as background context for this objective";
      btnSel.addEventListener("click", async () => {
        try {
          const z = getZotero();
          const rawSel =
            (io && typeof io.getSelectedItems === "function" ? io.getSelectedItems() : null) ||
            (api && typeof api.getSelectedItems === "function" ? api.getSelectedItems() : null) ||
            z?.getMainWindow()?.ZoteroPane?.getSelectedItems?.() ||
            [];
          const sel = Array.isArray(rawSel) ? rawSel.filter((it) => it && !it.isAnnotation?.()) : [];
          if (!sel.length) {
            setStatus("Select one or more articles or notes in Zotero's main library pane first (or use '+ Search Zotero Item / Note…').");
            return;
          }
          const res = await attachZoteroItemsToProfile(prof.id, sel);
          if (res.added || res.updated) {
            setStatus(
              `Attached ${res.added} new${res.updated ? ` (${res.updated} refreshed)` : ""} selected Zotero item(s) to "${res.targetName || prof.name}".`
            );
          }
        } catch (e) {
          setStatus(`Attach failed: ${e.message || e}`);
        }
      });
      actRow.appendChild(btnSel);

      const btnSearch = document.createElementNS(NS, "button");
      btnSearch.type = "button";
      btnSearch.className = "tpt-btn-search-sources";
      btnSearch.textContent = "+ Search Zotero Item / Note…";
      btnSearch.title = "Open the live multi-select Zotero search picker to browse, Ctrl+Click, and attach multiple articles or notes without closing";
      btnSearch.addEventListener("click", () => {
        try {
          if (typeof api.openContextSourcePicker !== "function") {
            setStatus("Source picker is unavailable.");
            return;
          }
          const existingKeys = (prof.sources || []).map((s) => s.key).filter(Boolean);
          api.openContextSourcePicker({
            parentWin: window,
            objectiveName: prof.name || "Research Objective",
            existingKeys,
            onAttachKeys: async (keys) => {
              const res = await attachZoteroItemsToProfile(prof.id, keys);
              if (res.added || res.updated) {
                setStatus(
                  `Attached ${res.added} new${res.updated ? ` (${res.updated} refreshed)` : ""} source(s) to "${res.targetName || prof.name}".`
                );
              }
              return res;
            },
          });
        } catch (e) {
          setStatus(`Search failed: ${e.message || e}`);
        }
      });
      actRow.appendChild(btnSearch);

      const btnAuto = document.createElementNS(NS, "button");
      btnAuto.type = "button";
      btnAuto.textContent = "🔎 Auto-Find Matches";
      btnAuto.title = "Automatically search your Zotero library for papers and notes matching the author names and keywords in this objective";
      btnAuto.addEventListener("click", async () => {
        try {
          btnAuto.disabled = true;
          setStatus(`Searching library for matches to "${profiles[idx].name}"…`);
          const found = await api.autoFindLibrarySourcesForProfile(profiles[idx], { maxAttach: 3 });
          if (!found.length) {
            setStatus("No additional library items or notes matched this objective's keywords.");
            return;
          }
          const list = Array.isArray(profiles[idx].sources) ? profiles[idx].sources : (profiles[idx].sources = []);
          for (const ctx of found) {
            if (!list.some((s) => s.key === ctx.key)) list.push(ctx);
          }
          saveProfiles(profiles);
          renderCards();
          setStatus(`Auto-attached ${found.length} matching Zotero source(s) to "${profiles[idx].name}".`);
        } catch (e) {
          setStatus(`Auto-find failed: ${e.message || e}`);
        } finally {
          btnAuto.disabled = false;
        }
      });
      actRow.appendChild(btnAuto);

      const btnDistill = document.createElementNS(NS, "button");
      btnDistill.type = "button";
      btnDistill.textContent = "✨ Distill Sources into Framework Brief";
      btnDistill.title = "Use your active AI model to synthesize your attached Zotero sources and lenses into a crisp 200-350 word Primed Framework Brief";
      btnDistill.addEventListener("click", async () => {
        try {
          btnDistill.disabled = true;
          setStatus(`Distilling Framework Brief for "${profiles[idx].name}"…`);
          await api.distillProfileFrameworkBrief(profiles[idx].id);
          renderCards();
          setStatus(`Updated Primed Framework Brief for "${profiles[idx].name}".`);
        } catch (e) {
          setStatus(`Distillation failed: ${e.message || e}`);
        } finally {
          btnDistill.disabled = false;
        }
      });
      actRow.appendChild(btnDistill);
      card.appendChild(actRow);

      const lblBrief = document.createElementNS(NS, "div");
      lblBrief.className = "tpt-profile-sublabel";
      lblBrief.textContent = "Primed Framework Brief (editable — sent directly to synthesis on every triage; drag bottom-right corner or click ⤢ Expand):";
      card.appendChild(lblBrief);

      const briefArea = document.createElementNS(NS, "textarea");
      briefArea.className = "tpt-ta-brief";
      briefArea.placeholder = "Attach source articles/notes and click '✨ Distill Sources into Framework Brief', or write a concise 200-350 word definition of your framework & working constructs here…";
      briefArea.value = prof.contextBrief || "";
      briefArea.addEventListener("change", () => {
        profiles[idx].contextBrief = briefArea.value.trim();
        saveProfiles(profiles);
      });
      card.appendChild(briefArea);

      // Self-documenting persistence row
      const docRow = document.createElementNS(NS, "div");
      docRow.className = "tpt-profile-doc-actions";

      const btnSaveMd = document.createElementNS(NS, "button");
      btnSaveMd.type = "button";
      btnSaveMd.className = "tpt-mini";
      btnSaveMd.textContent = "📄 Save Objective (.md)";
      btnSaveMd.title = "Save this Research Objective as a human-readable, reloadable Markdown file (compatible with both Zotero & Obsidian)";
      btnSaveMd.addEventListener("click", async () => {
        try {
          const md = core.formatResearchObjectiveMD(profiles[idx]);
          const path = await api.saveTextFileViaPicker(
            window,
            `Objective — ${profiles[idx].name || "Research Objective"}.md`,
            md,
            { title: "Save Research Objective (.md)" }
          );
          if (path) setStatus(`Saved reloadable Markdown objective to ${path}`);
        } catch (e) {
          setStatus(`Save (.md) failed: ${e.message || e}`);
        }
      });
      docRow.appendChild(btnSaveMd);

      const btnSaveNote = document.createElementNS(NS, "button");
      btnSaveNote.type = "button";
      btnSaveNote.className = "tpt-mini";
      btnSaveNote.textContent = "📝 Save as Zotero Note";
      btnSaveNote.title = "Save a documented, reloadable Zotero Note tagged #research-objective";
      btnSaveNote.addEventListener("click", async () => {
        try {
          const saved = await api.saveResearchObjectiveAsZoteroNote(profiles[idx]);
          setStatus(`Saved "${saved.name}" as Zotero Note (${saved.noteKey}, tagged #research-objective).`);
        } catch (e) {
          setStatus(`Save Zotero Note failed: ${e.message || e}`);
        }
      });
      docRow.appendChild(btnSaveNote);

      const btnCopyMd = document.createElementNS(NS, "button");
      btnCopyMd.type = "button";
      btnCopyMd.className = "tpt-mini";
      btnCopyMd.textContent = "📋 Copy Objective (.md)";
      btnCopyMd.title = "Copy this objective as a reloadable Markdown document to your clipboard (paste into Obsidian, email, or another library)";
      btnCopyMd.addEventListener("click", () => {
        try {
          const md = core.formatResearchObjectiveMD(profiles[idx]);
          const comp = getComponents();
          comp.classes["@mozilla.org/widget/clipboardhelper;1"]
            .getService(comp.interfaces.nsIClipboardHelper)
            .copyString(md);
          setStatus(`Copied "${profiles[idx].name}" Markdown to clipboard.`);
        } catch (e) {
          setStatus(`Copy failed: ${e.message || e}`);
        }
      });
      docRow.appendChild(btnCopyMd);

      card.appendChild(docRow);
      wrap.appendChild(card);
    });
  }

  function addObjective() {
    const api = getApi();
    if (!api) return;
    const profiles = api.getResearchProfiles();
    const palette = ["#FFD400", "#2EA8E5", "#E56EEE", "#5FB236", "#F19837", "#FF6666"];
    const id = `prof_${Date.now().toString(36)}`;
    profiles.push({
      id,
      name: `Research Objective ${profiles.length + 1}`,
      enabled: true,
      archived: false,
      color: palette[profiles.length % palette.length],
      objective: "",
      contextBrief: "",
      sources: [],
      lensEntries: [],
      lenses: [],
    });
    saveProfiles(profiles, id);
    renderCards();
    setStatus("Added new Research Objective.");
  }

  async function importAnything() {
    const api = getApi();
    const srv = getServices();
    if (!api || !srv) return;
    try {
      const pickedMode = { value: 0 };
      const ok = srv.prompt.select(
        window,
        "Import Objective, Taxonomy, or Methodology Pack",
        "Choose how you want to import (supports Objective .md, Full Methodology Pack .md, Triage Report, Zotero Note, or raw JSON):",
        [
          "📄 Load .md or .json File from Disk…",
          "📝 Load Saved Zotero Note (#research-objective / #triage-report / #methodology-pack)…",
          "📋 Paste Markdown or JSON Text…",
        ],
        pickedMode
      );
      if (!ok) return;

      let rawText = "";
      if (pickedMode.value === 0) {
        const fileRes = await api.loadTextFileViaPicker(window, {
          title: "Import Research Objective, Taxonomy Codebook, or Methodology Pack",
        });
        if (!fileRes) return;
        rawText = fileRes.text;
      } else if (pickedMode.value === 1) {
        const notes = await api.listSavedMethodologyNotes();
        if (!notes.length) {
          setStatus("No saved Zotero notes tagged #research-objective, #triage-report, or #methodology-pack were found.");
          return;
        }
        const pickedNote = { value: 0 };
        const nOk = srv.prompt.select(
          window,
          "Load Saved Methodology Note",
          "Choose a saved Zotero Note to import from:",
          notes.map((n) => n.label),
          pickedNote
        );
        if (!nOk || !notes[pickedNote.value]) return;
        rawText = notes[pickedNote.value].html;
      } else {
        const input = { value: "" };
        const pOk = srv.prompt.prompt(
          window,
          "Import Objective / Pack / JSON",
          "Paste Research Objective Markdown, Full Methodology Pack, or JSON:",
          input,
          null,
          {}
        );
        if (!pOk || !input.value.trim()) return;
        rawText = input.value.trim();
      }

      const res = api.importFromMethodologyText(rawText, { scope: "ask", parentWin: window });
      renderCards();
      const parts = [];
      if (res.importedObjectives) parts.push(`${res.importedObjectives} research objective(s)`);
      if (res.importedSlots) parts.push(`${res.importedSlots} taxonomy color slot(s)`);
      setStatus(`Imported ${parts.join(" and ") || "0 items"} (source: ${res.kind}).`);
    } catch (e) {
      setStatus(`Import failed: ${e.message || e}`);
    }
  }

  async function exportMethodologyPack() {
    const api = getApi();
    const core = api && api.TriageCore;
    if (!api || !core) return;
    try {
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
        setStatus(`Exported Full Methodology Pack (${tax.slots.length} slots + ${profiles.length} objectives) to ${path}`);
      }
    } catch (e) {
      setStatus(`Export Methodology Pack failed: ${e.message || e}`);
    }
  }

  function init() {
    io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const api = getApi();
    const pgz = window.AporiaPipelineGuideZotero || null;
    const objRoot = el("tpt-obj-root");

    const applyTheme = (nextTheme) => {
      let th = nextTheme === "light" || nextTheme === "dark" ? nextTheme : "dark";
      if (nextTheme !== "light" && nextTheme !== "dark") {
        try {
          if (pgz && typeof pgz.detectTheme === "function") th = pgz.detectTheme(document);
          else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) th = "light";
        } catch (_) {}
      }
      if (document.documentElement) {
        document.documentElement.setAttribute("data-theme", th);
        document.documentElement.style.colorScheme = th;
      }
      if (objRoot) objRoot.setAttribute("data-theme", th);
    };
    applyTheme();
    const unwatchTheme =
      pgz && typeof pgz.bindZoteroThemeWatcher === "function"
        ? pgz.bindZoteroThemeWatcher(document, (th) => applyTheme(th), null, { persistent: true })
        : null;

    el("tpt-obj-guide")?.addEventListener("click", () => {
      api?.showObjectivesGuide?.(window);
    });
    const objSeal = el("tpt-obj-aa-seal") || el("tpt-obj-aa-mark");
    objSeal?.addEventListener("click", () => {
      if (api?.openCommandCenterWindow) api.openCommandCenterWindow("objectives");
      else window.opener?.Zotero?.TaxonomyTriage?.api?.openCommandCenterWindow?.("objectives");
    });
    const oBrandLeft = document.querySelector(".tpt-obj-brand-left");
    const oBrandRight = el("tpt-obj-brand-right");
    if (typeof window.AporiaPipelineGuideZotero !== "undefined") {
      const oTitle = oBrandLeft && oBrandLeft.querySelector("h1, h2");
      if (oTitle && typeof window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill === "function") {
        window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill(document, oTitle, "l2", { compact: true });
      } else if (oBrandLeft && typeof window.AporiaPipelineGuideZotero.appendStagePill === "function") {
        window.AporiaPipelineGuideZotero.appendStagePill(document, oBrandLeft, "l2");
      }
      if (typeof window.AporiaPipelineGuideZotero.bindF4DoctorShortcut === "function") {
        window.AporiaPipelineGuideZotero.bindF4DoctorShortcut(window, document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Research Objectives Editor (Zotero)",
        });
      }
      if (oBrandRight && objSeal) {
        const objGuideBtn = el("tpt-obj-guide");
        const anchorBtn = objGuideBtn && objGuideBtn.parentNode === oBrandRight ? objGuideBtn : objSeal;
        if (typeof window.AporiaPipelineGuideZotero.createBetaBadge === "function") {
          oBrandRight.insertBefore(
            window.AporiaPipelineGuideZotero.createBetaBadge(document, {
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Research Objectives Editor (Zotero)",
            }),
            anchorBtn
          );
        }
        if (typeof window.AporiaPipelineGuideZotero.createCaptureCartButton === "function") {
          oBrandRight.insertBefore(
            window.AporiaPipelineGuideZotero.createCaptureCartButton(document, {
              compact: true,
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Research Objectives Editor (Zotero)",
            }),
            anchorBtn
          );
        }
        if (typeof window.AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
          oBrandRight.insertBefore(
            window.AporiaPipelineGuideZotero.createDoctorIconButton(document, {
              compact: true,
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Research Objectives Editor (Zotero)",
            }),
            anchorBtn
          );
        }
      }
    }
    el("tpt-obj-add")?.addEventListener("click", () => {
      addObjective();
    });
    el("tpt-obj-presets")?.addEventListener("click", () => {
      if (!api?.browseDisciplinePresetsDialog) return;
      const picked = api.browseDisciplinePresetsDialog(window);
      if (picked) {
        renderCards();
        if (io && typeof io.onChanged === "function") {
          try {
            io.onChanged(api.getResearchProfiles());
          } catch (_) {}
        }
        setStatus(`Imported "${picked.pack.title}" (${picked.scope}).`);
      }
    });
    el("tpt-obj-import")?.addEventListener("click", () => {
      importAnything();
    });
    el("tpt-obj-export-pack")?.addEventListener("click", () => {
      exportMethodologyPack();
    });
    el("tpt-obj-export")?.addEventListener("click", () => {
      try {
        if (!api?.exportObjectivesJSON) return;
        const json = JSON.stringify(api.exportObjectivesJSON(), null, 2);
        const comp = getComponents();
        comp.classes["@mozilla.org/widget/clipboardhelper;1"]
          .getService(comp.interfaces.nsIClipboardHelper)
          .copyString(json);
        setStatus("Copied Research Objectives JSON to clipboard.");
      } catch (e) {
        setStatus(`Export failed: ${e.message || e}`);
      }
    });
    const archWrap = el("tpt-obj-show-archived-wrap");
    if (archWrap && !el("tpt-obj-show-archived")) {
      const archRocker = createObjRocker({
        id: "tpt-obj-show-archived",
        checked: showArchived,
        compact: true,
        label: "Show Archived (0)",
        title: "Reveal previously archived objectives so you can inspect or restore them to your active list",
        onChange: (isOn) => {
          showArchived = isOn;
          renderCards();
        },
      });
      archWrap.appendChild(archRocker);
    } else {
      const archCb = el("tpt-obj-show-archived");
      if (archCb) {
        archCb.checked = showArchived;
        archCb.addEventListener("change", () => {
          showArchived = archCb.checked;
          renderCards();
        });
      }
    }
    el("tpt-obj-done")?.addEventListener("click", () => {
      window.close();
    });

    window.addEventListener("unload", () => {
      if (typeof unwatchTheme === "function") {
        try { unwatchTheme(); } catch (_) {}
      }
      if (io && typeof io.onDone === "function") {
        try {
          io.onDone(api ? api.getResearchProfiles() : []);
        } catch (_) {}
      }
    });

    renderCards();
  }

  return { init, renderCards, addObjective, attachZoteroItemsToProfile };
})();
