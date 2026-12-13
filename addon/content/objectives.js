/* Taxonomy PDF Triage — Research Objectives / Project Lenses Modal Dialog */
/* global Zotero, Services, Components, window, document */
"use strict";

window.TaxonomyTriageObjectives = (function () {
  const NS = "http://www.w3.org/1999/xhtml";
  let io = null;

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

  function renderCards() {
    const api = getApi();
    const core = api && api.TriageCore;
    const wrap = el("tpt-obj-cards");
    if (!wrap || !api || !core) return;

    const profiles = api.getResearchProfiles();
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);

    if (!profiles.length) {
      const empty = document.createElementNS(NS, "div");
      empty.className = "tpt-obj-empty";
      empty.textContent = "No Research Objectives configured yet. Click “+ Add Objective” above to create a framework or analytical lens, or click “? Guide & Example” to see how Pass 1 (Verbatim) and Pass 2 (Conceptual Synthesis) work together.";
      wrap.appendChild(empty);
      return;
    }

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
        renderCards();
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
            renderCards();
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
      btnSel.className = "tpt-btn-attach-selected";
      btnSel.textContent = "+ Attach Selected Zotero Item";
      btnSel.addEventListener("click", async () => {
        try {
          const z = getZotero();
          const srv = getServices();
          const rawSel =
            (io && typeof io.getSelectedItems === "function" ? io.getSelectedItems() : null) ||
            (api && typeof api.getSelectedItems === "function" ? api.getSelectedItems() : null) ||
            z?.getMainWindow()?.ZoteroPane?.getSelectedItems?.() ||
            [];
          const sel = Array.isArray(rawSel) ? rawSel.filter((it) => it && !it.isAnnotation?.()) : [];
          if (!sel.length) {
            setStatus("Select an article or note in Zotero's main library pane first (or use '+ Search Zotero Item / Note…').");
            return;
          }
          let targetItem = sel[0];
          if (sel.length > 1 && srv?.prompt?.select) {
            const labels = sel.map((it) => {
              try {
                return String(it.getField?.("title") || it.getDisplayTitle?.() || it.key || "Zotero Item").slice(0, 90);
              } catch (_) {
                return String(it.key || "Zotero Item");
              }
            });
            const picked = { value: 0 };
            const ok = srv.prompt.select(
              window,
              "Choose Selected Zotero Item",
              `${sel.length} items are currently selected in Zotero. Pick which one to attach as framework context:`,
              labels,
              picked
            );
            if (!ok || !sel[picked.value]) return;
            targetItem = sel[picked.value];
          }
          const ctx = await api.extractZoteroItemContext(targetItem);
          if (!ctx) return;
          const list = Array.isArray(profiles[idx].sources) ? profiles[idx].sources : (profiles[idx].sources = []);
          const existing = list.find((s) => s.key === ctx.key);
          if (existing) Object.assign(existing, ctx);
          else list.push(ctx);
          api.setResearchProfiles(profiles);
          renderCards();
          setStatus(`Attached "${ctx.title}" to "${profiles[idx].name}".`);
        } catch (e) {
          setStatus(`Attach failed: ${e.message || e}`);
        }
      });
      actRow.appendChild(btnSel);

      const btnSearch = document.createElementNS(NS, "button");
      btnSearch.type = "button";
      btnSearch.textContent = "+ Search Zotero Item / Note…";
      btnSearch.addEventListener("click", async () => {
        try {
          const srv = getServices();
          const qObj = { value: "" };
          const ok = srv.prompt.prompt(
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
            setStatus(`No Zotero items or notes matched "${qObj.value.trim()}".`);
            return;
          }
          const picked = { value: 0 };
          const selOk = srv.prompt.select(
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
          renderCards();
          setStatus(`Attached "${ctx.title}" to "${profiles[idx].name}".`);
        } catch (e) {
          setStatus(`Search failed: ${e.message || e}`);
        }
      });
      actRow.appendChild(btnSearch);

      const btnAuto = document.createElementNS(NS, "button");
      btnAuto.type = "button";
      btnAuto.textContent = "🔎 Auto-Find Matches";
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
          api.setResearchProfiles(profiles);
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
      color: palette[profiles.length % palette.length],
      objective: "",
      contextBrief: "",
      sources: [],
      lensEntries: [],
      lenses: [],
    });
    api.setResearchProfiles(profiles, id);
    renderCards();
    setStatus("Added new Research Objective.");
  }

  function init() {
    io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const api = getApi();

    el("tpt-obj-guide")?.addEventListener("click", () => {
      api?.showObjectivesGuide?.(window);
    });
    el("tpt-obj-add")?.addEventListener("click", () => {
      addObjective();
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
    el("tpt-obj-import")?.addEventListener("click", () => {
      try {
        if (!api?.importObjectivesJSON) return;
        const srv = getServices();
        const input = { value: "" };
        const ok = srv.prompt.prompt(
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
        renderCards();
        setStatus(`Imported ${res.length} research objective(s).`);
      } catch (e) {
        setStatus(`Import failed: ${e.message || e}`);
      }
    });
    el("tpt-obj-done")?.addEventListener("click", () => {
      window.close();
    });

    window.addEventListener("unload", () => {
      if (io && typeof io.onDone === "function") {
        try {
          io.onDone(api ? api.getResearchProfiles() : []);
        } catch (_) {}
      }
    });

    renderCards();
  }

  return { init, renderCards, addObjective };
})();
