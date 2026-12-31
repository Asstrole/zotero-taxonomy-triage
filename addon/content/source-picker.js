/* Taxonomy Triage — Live Multi-Select Zotero Context Source Picker */
/* global Zotero, window, document */
"use strict";

window.TaxonomyTriageSourcePicker = (function () {
  const NS = "http://www.w3.org/1999/xhtml";

  let io = null;
  let allHits = [];
  let visibleHits = [];
  let selectedKeys = new Set();
  let attachedKeys = new Set();
  let activeKind = "all";
  let lastAnchorIdx = -1;
  let debounceTimer = null;
  let searchSeq = 0;
  let busyAttach = false;

  function el(id) {
    return document.getElementById(id);
  }

  function setStatus(msg, isError = false) {
    const node = el("tpt-picker-status");
    if (!node) return;
    if (!msg) {
      node.hidden = true;
      node.textContent = "";
      return;
    }
    node.hidden = false;
    node.className = "tpt-picker-status" + (isError ? " is-error" : "");
    node.textContent = String(msg);
  }

  function updateActionButtons() {
    const n = selectedKeys.size;
    const btnAdd = el("tpt-picker-add");
    const btnAddClose = el("tpt-picker-add-close");
    if (btnAdd) {
      btnAdd.disabled = busyAttach || n === 0;
      btnAdd.textContent = busyAttach
        ? "Attaching…"
        : n > 0
        ? `+ Add Selected (${n})`
        : "+ Add Selected";
    }
    if (btnAddClose) {
      btnAddClose.disabled = busyAttach || n === 0;
      btnAddClose.textContent = n > 0 ? `Add (${n}) & Close` : "Add & Close";
    }
  }

  function updateCountLabel() {
    const node = el("tpt-picker-count");
    if (!node) return;
    const q = String(el("tpt-picker-query")?.value || "").trim();
    const selBit = selectedKeys.size > 0 ? ` · ${selectedKeys.size} selected` : "";
    const attWord = io?.attachedNoun || "attached";
    const attBit = attachedKeys.size > 0 ? ` · ${attachedKeys.size} ${attWord}` : "";
    node.textContent = q
      ? `${visibleHits.length} match${visibleHits.length === 1 ? "" : "es"}${selBit}${attBit}`
      : `${visibleHits.length} selected & recent item${visibleHits.length === 1 ? "" : "s"}${selBit}${attBit}`;
  }

  function applyKindFilter() {
    if (activeKind === "all") {
      visibleHits = allHits.slice();
    } else {
      visibleHits = allHits.filter((h) => h.kind === activeKind);
    }
    lastAnchorIdx = -1;
    renderList();
  }

  function renderList() {
    const wrap = el("tpt-picker-list");
    if (!wrap) return;
    while (wrap.firstChild) wrap.removeChild(wrap.firstChild);

    if (!visibleHits.length) {
      const empty = document.createElementNS(NS, "div");
      empty.className = "tpt-picker-empty";
      const q = String(el("tpt-picker-query")?.value || "").trim();
      empty.textContent = q
        ? `No Zotero ${activeKind === "zotero-note" ? "notes" : activeKind === "zotero-item" ? "articles" : "articles or notes"} matched "${q}". Try a shorter author surname, year, or keyword.`
        : "No recent Zotero items or notes found. Type an author, title, or keyword above to search.";
      wrap.appendChild(empty);
      updateCountLabel();
      updateActionButtons();
      return;
    }

    visibleHits.forEach((hit, idx) => {
      const isSelected = selectedKeys.has(hit.key);
      const isAttached = attachedKeys.has(hit.key);

      const row = document.createElementNS(NS, "div");
      row.className =
        "tpt-pick-row" +
        (isSelected ? " is-selected" : "") +
        (isAttached ? " is-attached" : "");
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", isSelected ? "true" : "false");
      row.dataset.key = hit.key;
      row.title = hit.title || hit.label || "";

      const cb = document.createElementNS(NS, "input");
      cb.type = "checkbox";
      cb.className = "tpt-pick-cb";
      cb.checked = isSelected;
      cb.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (cb.checked) selectedKeys.add(hit.key);
        else selectedKeys.delete(hit.key);
        lastAnchorIdx = idx;
        syncRowStyles();
      });
      row.appendChild(cb);

      const icon = document.createElementNS(NS, "span");
      icon.className = "tpt-pick-icon";
      icon.textContent = hit.kind === "zotero-note" ? "📝" : "📚";
      row.appendChild(icon);

      const body = document.createElementNS(NS, "div");
      body.className = "tpt-pick-body";
      const titleEl = document.createElementNS(NS, "div");
      titleEl.className = "tpt-pick-title";
      titleEl.textContent = hit.title || hit.label || hit.key;
      body.appendChild(titleEl);

      const metaBits = [];
      metaBits.push(hit.kind === "zotero-note" ? "Zotero Note" : "Library Item");
      if (hit.key) metaBits.push(`Key: ${hit.key}`);
      const metaEl = document.createElementNS(NS, "div");
      metaEl.className = "tpt-pick-meta";
      metaEl.textContent = metaBits.join(" · ");
      body.appendChild(metaEl);
      row.appendChild(body);

      if (String(hit.label || "").startsWith("★ [Selected]")) {
        const selBadge = document.createElementNS(NS, "span");
        selBadge.className = "tpt-pick-badge tpt-badge-selected-lib";
        selBadge.textContent = "★ Selected";
        row.appendChild(selBadge);
      }

      if (isAttached) {
        const attBadge = document.createElementNS(NS, "span");
        attBadge.className = "tpt-pick-badge tpt-badge-attached";
        attBadge.textContent = io?.attachedBadgeText || "✓ Attached";
        row.appendChild(attBadge);
      }

      row.addEventListener("click", (ev) => {
        if (ev.shiftKey && lastAnchorIdx >= 0 && lastAnchorIdx < visibleHits.length) {
          const lo = Math.min(lastAnchorIdx, idx);
          const hi = Math.max(lastAnchorIdx, idx);
          for (let i = lo; i <= hi; i++) {
            selectedKeys.add(visibleHits[i].key);
          }
        } else {
          // Both plain click and Ctrl/Cmd+Click toggle cleanly so multi-selecting never wipes prior picks
          if (selectedKeys.has(hit.key)) selectedKeys.delete(hit.key);
          else selectedKeys.add(hit.key);
          lastAnchorIdx = idx;
        }
        syncRowStyles();
      });

      row.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        attachKeys([hit.key], { closeAfter: false });
      });

      wrap.appendChild(row);
    });

    updateCountLabel();
    updateActionButtons();
  }

  function syncRowStyles() {
    const wrap = el("tpt-picker-list");
    if (!wrap) return;
    const rows = wrap.querySelectorAll(".tpt-pick-row");
    for (const row of rows) {
      const key = row.dataset.key;
      const isSelected = selectedKeys.has(key);
      const isAttached = attachedKeys.has(key);
      row.classList.toggle("is-selected", isSelected);
      row.classList.toggle("is-attached", isAttached);
      row.setAttribute("aria-selected", isSelected ? "true" : "false");
      const cb = row.querySelector(".tpt-pick-cb");
      if (cb) cb.checked = isSelected;
    }
    updateCountLabel();
    updateActionButtons();
  }

  async function runSearch(query) {
    if (!io || typeof io.onSearch !== "function") return;
    const seq = ++searchSeq;
    const countNode = el("tpt-picker-count");
    if (countNode) countNode.textContent = "Searching…";
    try {
      const hits = await io.onSearch(String(query || "").trim());
      if (seq !== searchSeq) return;
      allHits = Array.isArray(hits) ? hits : [];
      applyKindFilter();
    } catch (e) {
      if (seq !== searchSeq) return;
      setStatus(`Search failed: ${e.message || e}`, true);
    }
  }

  async function attachKeys(keys, { closeAfter = false } = {}) {
    const unique = [...new Set((keys || []).filter(Boolean))];
    if (!unique.length || busyAttach) return;
    busyAttach = true;
    updateActionButtons();
    try {
      let addedCount = 0;
      let updatedCount = 0;
      if (io && typeof io.onAttachKeys === "function") {
        const res = await io.onAttachKeys(unique);
        if (res && typeof res === "object") {
          addedCount = Number(res.added || 0);
          updatedCount = Number(res.updated || 0);
          for (const k of res.attachedKeys || unique) attachedKeys.add(k);
        } else {
          addedCount = unique.length;
          for (const k of unique) attachedKeys.add(k);
        }
      } else {
        addedCount = unique.length;
        for (const k of unique) attachedKeys.add(k);
      }

      for (const k of unique) selectedKeys.delete(k);
      renderList();

      const targetName = io?.targetBadgeText
        ? io.targetBadgeText
        : io?.objectiveName
        ? `"${io.objectiveName}"`
        : "objective";
      const noun = io?.itemNoun || "source";
      if (addedCount > 0 && updatedCount > 0) {
        setStatus(`✅ Added ${addedCount} new and refreshed ${updatedCount} existing ${noun}(s) on ${targetName}. Keep searching or click Done.`);
      } else if (addedCount > 0) {
        setStatus(`✅ Added ${addedCount} ${noun}${addedCount === 1 ? "" : "s"} to ${targetName}. Keep searching to add more or click Done.`);
      } else if (updatedCount > 0) {
        setStatus(`✅ Refreshed ${updatedCount} already-present ${noun}${updatedCount === 1 ? "" : "s"} on ${targetName}.`);
      } else {
        setStatus(`No new ${noun}s were added (already present or no PDF/note attached).`);
      }

      if (closeAfter) {
        window.close();
      } else {
        try {
          el("tpt-picker-query")?.focus();
        } catch (_) {}
      }
    } catch (e) {
      setStatus(`Attach failed: ${e.message || e}`, true);
    } finally {
      busyAttach = false;
      updateActionButtons();
    }
  }

  function init() {
    io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const pgz = window.AporiaPipelineGuideZotero || null;
    const pickerRoot = el("tpt-picker-root");
    const applyTheme = (nextTheme) => {
      let th = nextTheme === "light" || nextTheme === "dark" ? nextTheme : "dark";
      if (nextTheme !== "light" && nextTheme !== "dark") {
        try {
          if (pgz && typeof pgz.detectTheme === "function") {
            th = pgz.detectTheme(document);
          } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
            th = "light";
          }
        } catch (_) {}
      }
      if (document.documentElement) {
        document.documentElement.setAttribute("data-theme", th);
        document.documentElement.style.colorScheme = th;
      }
      if (pickerRoot) pickerRoot.setAttribute("data-theme", th);
    };
    applyTheme();
    const unwatchTheme =
      pgz && typeof pgz.bindZoteroThemeWatcher === "function"
        ? pgz.bindZoteroThemeWatcher(document, (th) => applyTheme(th), null, { persistent: true })
        : null;
    window.addEventListener("unload", () => {
      if (typeof unwatchTheme === "function") {
        try { unwatchTheme(); } catch (_) {}
      }
    });
    attachedKeys = new Set(Array.isArray(io.existingKeys) ? io.existingKeys.filter(Boolean) : []);
    selectedKeys = new Set();

    if (io.windowTitle) {
      try { document.title = String(io.windowTitle); } catch (_) {}
    }
    const headingEl = el("tpt-picker-heading");
    if (headingEl && io.heading) {
      headingEl.textContent = String(io.heading).replace(/^[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D]+\s*/u, "").trim();
    }
    const pickSeal = el("tpt-picker-aa-seal") || el("tpt-picker-aa-mark");
    pickSeal?.addEventListener("click", () => {
      window.opener?.Zotero?.TaxonomyTriage?.api?.openCommandCenterWindow?.("objectives");
    });
    const kBrandLeft = document.querySelector(".tpt-picker-brand-left");
    const kBrandRight = el("tpt-picker-brand-right");
    if (typeof window.AporiaPipelineGuideZotero !== "undefined") {
      if (headingEl && typeof window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill === "function") {
        window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill(document, headingEl, "l2", { compact: true });
      } else if (kBrandLeft && typeof window.AporiaPipelineGuideZotero.appendStagePill === "function") {
        window.AporiaPipelineGuideZotero.appendStagePill(document, kBrandLeft, "l2");
      }
      if (typeof window.AporiaPipelineGuideZotero.bindF4DoctorShortcut === "function") {
        window.AporiaPipelineGuideZotero.bindF4DoctorShortcut(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Zotero Source Picker",
        });
      }
      if (kBrandRight && pickSeal) {
        const pickerOpts = {
          compact: true,
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Zotero Source Picker",
        };
        if (typeof window.AporiaPipelineGuideZotero.createBetaBadge === "function") {
          kBrandRight.insertBefore(window.AporiaPipelineGuideZotero.createBetaBadge(document, pickerOpts), pickSeal);
        }
        if (typeof window.AporiaPipelineGuideZotero.createCaptureCartButton === "function") {
          kBrandRight.insertBefore(window.AporiaPipelineGuideZotero.createCaptureCartButton(document, pickerOpts), pickSeal);
        }
        if (typeof window.AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
          kBrandRight.insertBefore(window.AporiaPipelineGuideZotero.createDoctorIconButton(document, pickerOpts), pickSeal);
        }
        if (typeof window.AporiaPipelineGuideZotero.createGuideIconButton === "function") {
          const gBtn = window.AporiaPipelineGuideZotero.createGuideIconButton(document, {
            compact: true,
            title: "Open Research Objectives & Context Grounding Visual Guide",
            onClick: () => {
              const openerApi =
                (io && io.api) ||
                window.opener?.Zotero?.TaxonomyTriage?.api ||
                (typeof Zotero !== "undefined" ? Zotero?.TaxonomyTriage?.api : null);
              if (openerApi && typeof openerApi.showObjectivesGuide === "function") {
                openerApi.showObjectivesGuide(window);
              } else if (typeof window.AporiaPipelineGuideZotero.openPipelineGuideDialog === "function") {
                window.AporiaPipelineGuideZotero.openPipelineGuideDialog(document, "taxonomy-triage");
              } else if (typeof window.AporiaPipelineGuideZotero.openStudioGuideDialog === "function") {
                window.AporiaPipelineGuideZotero.openStudioGuideDialog(document, "taxonomy-triage");
              }
            },
          });
          kBrandRight.insertBefore(gBtn, pickSeal);
        }
      }
    }

    const targetBadge = el("tpt-picker-target-badge");
    if (targetBadge) {
      if (io.targetBadgeText) {
        targetBadge.textContent = String(io.targetBadgeText);
        targetBadge.hidden = false;
      } else if (io.objectiveName) {
        targetBadge.textContent = `Objective: ${io.objectiveName}`;
        targetBadge.hidden = false;
      } else {
        targetBadge.hidden = true;
      }
    }

    const qInput = el("tpt-picker-query");
    const btnClearQ = el("tpt-picker-clear-q");
    const btnGo = el("tpt-picker-go");

    if (qInput) {
      if (io.initialQuery) qInput.value = String(io.initialQuery);
      qInput.addEventListener("input", () => {
        if (debounceTimer) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => runSearch(qInput.value), 180);
      });
      qInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") {
          ev.preventDefault();
          if (debounceTimer) window.clearTimeout(debounceTimer);
          runSearch(qInput.value);
        }
      });
    }

    if (btnClearQ) {
      btnClearQ.addEventListener("click", () => {
        if (qInput) {
          qInput.value = "";
          qInput.focus();
        }
        runSearch("");
      });
    }

    if (btnGo) {
      btnGo.addEventListener("click", () => {
        if (debounceTimer) window.clearTimeout(debounceTimer);
        runSearch(qInput ? qInput.value : "");
      });
    }

    for (const pill of document.querySelectorAll(".tpt-filter-pill")) {
      pill.addEventListener("click", () => {
        activeKind = pill.dataset.kind || "all";
        for (const p of document.querySelectorAll(".tpt-filter-pill")) {
          const isAct = p === pill;
          p.classList.toggle("is-active", isAct);
          p.setAttribute("aria-pressed", isAct ? "true" : "false");
        }
        applyKindFilter();
      });
    }

    el("tpt-picker-sel-all")?.addEventListener("click", () => {
      for (const h of visibleHits) {
        if (!attachedKeys.has(h.key)) selectedKeys.add(h.key);
      }
      syncRowStyles();
    });

    el("tpt-picker-sel-none")?.addEventListener("click", () => {
      selectedKeys.clear();
      syncRowStyles();
    });

    el("tpt-picker-add")?.addEventListener("click", () => {
      attachKeys([...selectedKeys], { closeAfter: false });
    });

    el("tpt-picker-add-close")?.addEventListener("click", () => {
      attachKeys([...selectedKeys], { closeAfter: true });
    });

    el("tpt-picker-done")?.addEventListener("click", () => window.close());

    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        window.close();
      }
    });

    runSearch(qInput ? qInput.value : "");
    window.setTimeout(() => {
      try {
        qInput?.focus();
      } catch (_) {}
    }, 60);
  }

  return {
    init,
    runSearch,
    attachSelected: () => attachKeys([...selectedKeys], { closeAfter: false }),
    getState: () => ({
      totalHits: allHits.length,
      visibleHits: visibleHits.length,
      selectedCount: selectedKeys.size,
      attachedCount: attachedKeys.size,
      activeKind,
    }),
  };
})();
