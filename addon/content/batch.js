/* Taxonomy PDF Triage — Stay-Open Batch Queue Window */
/* global window, document */
"use strict";

window.TaxonomyTriageBatch = (function () {
  const NS = "http://www.w3.org/1999/xhtml";

  let io = null;
  let running = false;
  let paused = false;
  let cancelled = false;
  let rows = [];
  let selectedSlots = new Set();
  let selectedProfileIds = new Set();
  let startTimeMs = 0;
  let timerId = null;
  let fetchedModelsByProvider = { gemini: [], anthropic: [], openai: [] };
  let lastReportData = null;

  const totals = {
    done: 0,
    total: 0,
    highlights: 0,
    notes: 0,
    visuals: 0,
    skipped: 0,
    errors: 0,
  };

  function el(id) {
    return document.getElementById(id);
  }

  function setMenuValue(node, val) {
    if (!node) return;
    const v = String(val ?? "");
    try {
      node.value = v;
    } catch (_) {}
    if (node.value !== v) {
      const items = node.querySelectorAll ? node.querySelectorAll("menuitem") : [];
      for (const mi of items) {
        if (mi.getAttribute("value") === v) {
          if ("selectedItem" in node) node.selectedItem = mi;
          node.setAttribute("value", v);
          node.setAttribute("label", mi.getAttribute("label") || v);
          break;
        }
      }
    }
  }

  function getMenuValue(node, fallback = "") {
    if (!node) return fallback;
    return String(node.value || node.getAttribute?.("value") || fallback);
  }

  function formatAuditDetails(itemTitle, audit) {
    if (!audit) return "No audit information recorded.";
    const lines = [
      `Item: ${itemTitle}`,
      `Status: ${audit.summaryBadge || (audit.ok ? "✅ Healthy" : "⚠️ Checks flagged")}`,
      `Verified: ${audit.verified || 0} · Skipped: ${audit.skipped || 0} · Verbatim Precision: ${audit.precisionPct != null ? audit.precisionPct + "%" : "n/a"}`,
    ];
    if (audit.bodyPages > 0) {
      lines.push(`Body Page Coverage: ${audit.coveredBodyPages || 0}/${audit.bodyPages} (${audit.coveragePct}%) · Longest Gap: ${audit.longestGapPages || 0} page(s)`);
    }
    if (audit.topSlot && audit.topSlotPct != null) {
      lines.push(`Top Slot Share: ${audit.topSlot} (${audit.topSlotPct}%)`);
    }
    if (audit.autoHealedChunks > 0) {
      lines.push(`Auto-Healed Thin Chunks: ${audit.autoHealedChunks}`);
    }
    if (Array.isArray(audit.warnings) && audit.warnings.length) {
      lines.push("", "Flags:");
      for (const w of audit.warnings) {
        lines.push(`• [${w.severity || "warn"}] ${w.message}`);
      }
    } else {
      lines.push("", "All automated quality checks passed with zero flags.");
    }
    return lines.join("\n");
  }

  function populateModelMenu(state) {
    const selProv = el("tpt-batch-provider");
    const selModel = el("tpt-batch-model-sel");
    if (!selProv || !selModel || !state) return;

    const prov = String(state.provider || "gemini").toLowerCase();
    setMenuValue(selProv, prov);

    let popup = selModel.menupopup || selModel.querySelector("menupopup");
    if (!popup) {
      popup = document.createXULElement("menupopup");
      selModel.appendChild(popup);
    }
    while (popup.firstChild) popup.removeChild(popup.firstChild);

    const options = [];
    const seen = new Set();
    const pushOpt = (id, label) => {
      const cleanId = String(id || "").trim();
      if (!cleanId || seen.has(cleanId)) return;
      seen.add(cleanId);
      options.push({ id: cleanId, label: label || cleanId });
    };

    const curModel = String(state.model || "").trim();
    if (curModel) pushOpt(curModel, curModel);

    const fetched = Array.isArray(fetchedModelsByProvider[prov]) ? fetchedModelsByProvider[prov] : [];
    for (const m of fetched) pushOpt(m.id, m.label || m.id);

    const presets = (state.presets && state.presets[prov]) || [];
    for (const p of presets) {
      if (prov === "openai") {
        if (p.model) pushOpt(p.model, `${p.model} (${p.label})`);
      } else {
        pushOpt(p.id, p.label || p.id);
      }
    }

    for (const opt of options) {
      const mi = document.createXULElement("menuitem");
      mi.setAttribute("value", opt.id);
      mi.setAttribute("label", opt.label);
      popup.appendChild(mi);
    }
    if (curModel) setMenuValue(selModel, curModel);
    else if (options.length) setMenuValue(selModel, options[0].id);

    io.modelLabel = `${prov} · ${getMenuValue(selModel, curModel)}`;
    io.providerState = state;
  }

  function renderObjectivesList(profiles, { autoSelectNew = false, prevIds = null } = {}) {
    const objWrap = el("tpt-batch-objectives");
    if (!objWrap) return;
    const list = (Array.isArray(profiles) ? profiles : []).filter((p) => p && !p.archived);
    const validIds = new Set(list.map((p) => String(p.id || "")));
    for (const id of [...selectedProfileIds]) {
      if (!validIds.has(id)) selectedProfileIds.delete(id);
    }
    if (autoSelectNew) {
      for (const p of list) {
        const pid = String(p.id || "");
        if (pid && p.enabled !== false && (!prevIds || !prevIds.has(pid))) {
          selectedProfileIds.add(pid);
        }
      }
    }

    while (objWrap.firstChild) objWrap.removeChild(objWrap.firstChild);
    if (!list.length) {
      const hint = document.createElementNS(NS, "span");
      hint.className = "tpt-muted";
      hint.textContent = "None active — click “⚙️ Manage / Create / Import Objectives…” to add, restore, or import a framework.";
      objWrap.appendChild(hint);
      return;
    }
    for (const p of list) {
      const lbl = document.createElementNS(NS, "label");
      lbl.className = "tpt-chip";
      const cb = document.createElementNS(NS, "input");
      cb.type = "checkbox";
      cb.checked = selectedProfileIds.has(String(p.id || ""));
      cb.disabled = running;
      cb.addEventListener("change", () => {
        if (cb.checked) selectedProfileIds.add(String(p.id || ""));
        else selectedProfileIds.delete(String(p.id || ""));
      });
      lbl.appendChild(cb);
      const sw = document.createElementNS(NS, "span");
      sw.className = "tpt-swatch";
      sw.style.backgroundColor = p.color || "#FFD400";
      lbl.appendChild(sw);
      const metaBits = [];
      const lensCount = Array.isArray(p.lensEntries) ? p.lensEntries.length : (Array.isArray(p.lenses) ? p.lenses.length : 0);
      if (lensCount) metaBits.push(`${lensCount}L`);
      if (p.contextBrief) metaBits.push("primed");
      const txt = document.createElementNS(NS, "span");
      txt.textContent = `${p.name || p.id}${metaBits.length ? ` (${metaBits.join(", ")})` : ""}`;
      lbl.appendChild(txt);
      objWrap.appendChild(lbl);
    }
  }

  function setWinTitle(text) {
    document.title = text;
    try {
      document.documentElement.setAttribute("title", text);
    } catch (_) {}
  }

  function formatElapsed(ms) {
    const secs = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateElapsed() {
    const node = el("tpt-batch-elapsed");
    if (!node || !startTimeMs) return;
    node.textContent = formatElapsed(Date.now() - startTimeMs);
  }

  function updateTotalsUI() {
    const doneEl = el("tpt-tot-done");
    const hlEl = el("tpt-tot-hl");
    const notesEl = el("tpt-tot-notes");
    const visEl = el("tpt-tot-vis");
    const skipEl = el("tpt-tot-skip");
    const errEl = el("tpt-tot-err");
    if (doneEl) doneEl.textContent = `${totals.done}/${totals.total}`;
    if (hlEl) hlEl.textContent = String(totals.highlights);
    if (notesEl) notesEl.textContent = String(totals.notes);
    if (visEl) visEl.textContent = String(totals.visuals);
    if (skipEl) skipEl.textContent = String(totals.skipped);
    if (errEl) errEl.textContent = String(totals.errors);
  }

  function updateQueueHeader() {
    const countEl = el("tpt-batch-queue-count");
    const startBtn = el("tpt-batch-start");
    const resynthBtn = el("tpt-batch-resynth");
    const mode = getMenuValue(el("tpt-batch-mode"), "highlights+summary");
    const isOffline = mode === "offline-visuals";
    const isResynth = mode === "resynthesize-objectives";
    const skipApplies = !isOffline && !isResynth;
    const skipTriaged = skipApplies && !!el("tpt-batch-skip-triaged")?.checked;
    const checked = rows.filter((r) => r.checked);
    const triagedSelected = checked.filter((r) => r.target.alreadyTriaged).length;
    const untriagedSelected = checked.length - triagedSelected;
    const effectiveNormalCount = skipTriaged ? untriagedSelected : checked.length;

    if (countEl) {
      const extra = isResynth
        ? " (reusing existing highlights — Pass 2 synthesis only)"
        : skipTriaged && triagedSelected > 0 && untriagedSelected === 0
        ? ` (all ${triagedSelected} already triaged — click 🎯 Re-Synthesize below or uncheck Skip)`
        : skipTriaged && triagedSelected > 0
        ? ` (${untriagedSelected} untriaged · ${triagedSelected} triaged will be skipped)`
        : "";
      countEl.textContent = `Queue: ${checked.length} of ${rows.length} PDF(s) selected${extra}`;
    }

    if (!running) {
      if (isResynth) {
        if (resynthBtn) resynthBtn.hidden = true;
        if (startBtn) {
          startBtn.className = "tpt-primary tpt-resynth-primary";
          startBtn.textContent = `🎯 Re-Synthesize (${checked.length} PDF${checked.length === 1 ? "" : "s"})`;
          startBtn.disabled = checked.length === 0;
          startBtn.title = "Reuse existing verified highlights and re-run Pass 2 synthesis + Visual Books";
        }
      } else if (isOffline) {
        if (resynthBtn) resynthBtn.hidden = true;
        if (startBtn) {
          startBtn.className = "tpt-primary";
          startBtn.textContent = `🎨 Build Visuals (${checked.length} PDF${checked.length === 1 ? "" : "s"})`;
          startBtn.disabled = checked.length === 0;
          startBtn.title = "Build Visual Boards / PDFs directly from existing PDF annotations (zero AI)";
        }
      } else if (triagedSelected > 0) {
        if (resynthBtn) {
          resynthBtn.hidden = false;
          resynthBtn.disabled = false;
          resynthBtn.textContent = `🎯 Re-Synthesize (${triagedSelected} Triaged)`;
          resynthBtn.title = `Reuse existing verified highlights on the ${triagedSelected} already-triaged PDF(s) and rebuild Summary Notes + Visual Books with your current Objectives & Model (no Pass 1 re-highlighting)`;
        }
        if (skipTriaged && effectiveNormalCount === 0) {
          if (resynthBtn) resynthBtn.className = "tpt-primary tpt-resynth-primary";
          if (startBtn) {
            startBtn.className = "";
            startBtn.textContent = "▶ Start Batch (0 untriaged)";
            startBtn.disabled = true;
            startBtn.title = "All selected PDFs are already triaged. Click 🎯 Re-Synthesize to reuse their highlights with updated Objectives/Model, or uncheck 'Skip already-triaged items' to re-run Pass 1.";
          }
        } else {
          if (resynthBtn) resynthBtn.className = "tpt-resynth-btn";
          if (startBtn) {
            startBtn.className = "tpt-primary";
            startBtn.textContent = skipTriaged
              ? `▶ Start Batch (${effectiveNormalCount} Untriaged)`
              : `▶ Start Batch (${checked.length} PDF${checked.length === 1 ? "" : "s"})`;
            startBtn.disabled = effectiveNormalCount === 0;
            startBtn.title = "";
          }
        }
      } else {
        if (resynthBtn) resynthBtn.hidden = true;
        if (startBtn) {
          startBtn.className = "tpt-primary";
          startBtn.textContent = `▶ Start Batch (${checked.length} PDF${checked.length === 1 ? "" : "s"})`;
          startBtn.disabled = checked.length === 0;
          startBtn.title = "";
        }
      }
    }

    const clearBtn = el("tpt-batch-clear-all");
    if (clearBtn && !running) {
      clearBtn.disabled = checked.length === 0;
    }
  }

  function setControlsDisabled(disabled) {
    const ids = [
      "tpt-batch-provider",
      "tpt-batch-model-sel",
      "tpt-batch-fetch-models",
      "tpt-batch-mode",
      "tpt-batch-delay",
      "tpt-batch-skip-triaged",
      "tpt-batch-pdf",
      "tpt-batch-svg",
      "tpt-batch-layout",
      "tpt-batch-theme",
      "tpt-batch-vis-key",
      "tpt-batch-vis-brief",
      "tpt-batch-save-report",
      "tpt-batch-obj-manage",
      "tpt-batch-clear-all",
      "tpt-batch-sel-all",
      "tpt-batch-sel-untriaged",
      "tpt-batch-sel-none",
    ];
    for (const id of ids) {
      const n = el(id);
      if (n) n.disabled = disabled;
    }
    const cfg = el("tpt-batch-config");
    if (cfg) {
      cfg.querySelectorAll("input[type='checkbox']").forEach((cb) => {
        cb.disabled = disabled;
      });
    }
    for (const r of rows) {
      if (r.cbEl) r.cbEl.disabled = disabled;
    }
  }

  function syncModeUI() {
    const mode = getMenuValue(el("tpt-batch-mode"), "highlights+summary");
    const isOffline = mode === "offline-visuals";
    const isResynth = mode === "resynthesize-objectives";
    const isVisualsOnly = mode === "visuals" || isOffline;

    const swWrap = el("tpt-batch-model-wrap");
    const modelPill = el("tpt-batch-model");
    if (swWrap) swWrap.hidden = isOffline;
    if (modelPill) {
      modelPill.hidden = !isOffline;
      modelPill.textContent = "Offline · Zero AI";
    }
    const objPanel = el("tpt-batch-objectives-panel");
    if (objPanel) {
      objPanel.hidden = isOffline;
    }
    const chkSkip = el("tpt-batch-skip-triaged");
    if (chkSkip && !running) {
      chkSkip.disabled = isOffline || isResynth;
    }
    const chkPdf = el("tpt-batch-pdf");
    const chkSvg = el("tpt-batch-svg");
    if (isVisualsOnly && chkPdf && chkSvg && !chkPdf.checked && !chkSvg.checked) {
      chkPdf.checked = true;
    }
    updateQueueHeader();
  }

  function showRowErrorDetails(r) {
    if (!r || !r.errorInfo) return;
    const info = r.errorInfo;
    const report = [
      `Item: ${info.title}`,
      `Model: ${info.model || "(unknown)"}`,
      `Stage: ${info.stage || "(unknown)"}`,
      `Error: ${info.message || "(no details)"}`,
      info.stack ? `\nStack:\n${info.stack}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    if (io && typeof io.onShowErrorDetails === "function") {
      io.onShowErrorDetails(window, info.title, report);
      return;
    }
    try {
      window.alert(report);
    } catch (_) {}
  }

  function showRowAuditDetails(r) {
    if (!r || !r.auditInfo) return;
    const text = formatAuditDetails(r.target.title || "Untitled PDF", r.auditInfo);
    if (io && typeof io.onShowAuditDetails === "function") {
      io.onShowAuditDetails(window, r.target.title || "Untitled PDF", text);
      return;
    }
    try {
      window.alert(text);
    } catch (_) {}
  }

  function setRowAuditBadge(r, audit) {
    r.auditInfo = audit || null;
    if (!r.auditBtnEl) return;
    if (!audit) {
      r.auditBtnEl.hidden = true;
      return;
    }
    r.auditBtnEl.hidden = false;
    r.auditBtnEl.textContent = audit.summaryBadge || (audit.ok ? "✅ Healthy" : "⚠️ Checks");
    r.auditBtnEl.className = "tpt-mini-btn " + (audit.ok ? "tpt-audit-ok" : "tpt-audit-warn");
    r.auditBtnEl.title = formatAuditDetails(r.target.title || "PDF", audit);
  }

  function setRowState(r, state, statusText, detailText, pct) {
    r.state = state;
    if (r.rowEl) {
      r.rowEl.className = `tpt-brow is-${state}`;
    }
    if (r.statusEl && statusText != null) {
      r.statusEl.textContent = statusText;
    }
    if (r.detailEl && detailText != null) {
      r.detailEl.textContent = detailText;
      r.detailEl.title = detailText;
    }
    if (r.errBtnEl) {
      r.errBtnEl.hidden = state !== "error";
    }
    if (r.progEl && pct != null) {
      r.progEl.value = Math.max(0, Math.min(100, Math.round(pct)));
    }
  }

  async function sleepStep(ms) {
    const deadline = Date.now() + Math.max(0, Number(ms) || 0);
    while (Date.now() < deadline) {
      if (cancelled) return;
      await new Promise((res) => window.setTimeout(res, Math.min(120, Math.max(10, deadline - Date.now()))));
    }
  }

  async function waitWhilePaused(completed, total) {
    if (!paused || cancelled) return;
    setWinTitle(`[⏸ Paused · ${completed}/${total}] Taxonomy PDF Triage — Batch Queue`);
    const st = el("tpt-batch-status-line");
    if (st) st.textContent = `Paused at ${completed} of ${total} — click Resume to continue.`;
    while (paused && !cancelled) {
      await new Promise((res) => window.setTimeout(res, 150));
    }
  }

  async function runBatch(targetRows) {
    if (running) return;
    const queue = Array.isArray(targetRows) ? targetRows : rows.filter((r) => r.checked);
    if (!queue.length) return;

    const mode = getMenuValue(el("tpt-batch-mode"), "highlights+summary");
    const delayMs = Math.max(0, Number(getMenuValue(el("tpt-batch-delay"), "0")) || 0);
    const skipTriaged = mode !== "offline-visuals" && mode !== "resynthesize-objectives" && !!el("tpt-batch-skip-triaged")?.checked;
    const attachPdf = !!el("tpt-batch-pdf")?.checked;
    const attachSvg = !!el("tpt-batch-svg")?.checked;
    const layout = getMenuValue(el("tpt-batch-layout"), "bento");
    const theme = getMenuValue(el("tpt-batch-theme"), "dark");
    const includeVisualTaxonomyKey = !!el("tpt-batch-vis-key")?.checked;
    const includeVisualObjectiveBrief = !!el("tpt-batch-vis-brief")?.checked;
    const saveReportNote = !!el("tpt-batch-save-report")?.checked;
    const slots = [...selectedSlots];
    const profileIds = [...selectedProfileIds];

    if (mode !== "offline-visuals" && typeof io.validateLlm === "function") {
      const errMsg = io.validateLlm();
      if (errMsg) {
        const st = el("tpt-batch-status-line");
        if (st) st.textContent = `Configuration needed: ${errMsg}`;
        if (typeof io.onConfigError === "function") io.onConfigError(window, errMsg);
        return;
      }
    }

    if ((mode === "visuals" || mode === "offline-visuals") && !attachPdf && !attachSvg) {
      const chkPdf = el("tpt-batch-pdf");
      if (chkPdf) chkPdf.checked = true;
    }

    running = true;
    paused = false;
    cancelled = false;
    startTimeMs = Date.now();
    if (timerId) window.clearInterval(timerId);
    timerId = window.setInterval(updateElapsed, 500);
    updateElapsed();

    totals.done = 0;
    totals.total = queue.length;
    totals.highlights = 0;
    totals.notes = 0;
    totals.visuals = 0;
    totals.skipped = 0;
    totals.errors = 0;
    updateTotalsUI();

    const reportItems = [];
    const aggregateBySlot = {};
    let totalVerified = 0;
    let totalSkippedProposals = 0;

    for (const r of queue) {
      setRowAuditBadge(r, null);
      setRowState(r, "queued", "⏳ Queued", "", 0);
    }

    setControlsDisabled(true);
    const btnStart = el("tpt-batch-start");
    const btnResynth = el("tpt-batch-resynth");
    const btnPause = el("tpt-batch-pause");
    const btnStop = el("tpt-batch-stop");
    const btnRetry = el("tpt-batch-retry");
    const btnExportReport = el("tpt-batch-export-report");
    const progBar = el("tpt-batch-progress");
    if (btnStart) btnStart.disabled = true;
    if (btnResynth) btnResynth.disabled = true;
    if (btnPause) {
      btnPause.hidden = false;
      btnPause.textContent = "⏸ Pause";
    }
    if (btnStop) btnStop.hidden = false;
    if (btnRetry) btnRetry.hidden = true;
    if (btnExportReport) btnExportReport.hidden = true;
    if (progBar) progBar.value = 0;

    const effPdf = !!el("tpt-batch-pdf")?.checked;
    const effSvg = !!el("tpt-batch-svg")?.checked;

    try {
      for (let i = 0; i < queue.length; i++) {
        await waitWhilePaused(i, queue.length);
        if (cancelled) {
          for (let j = i; j < queue.length; j++) {
            setRowState(queue[j], "skipped", "⏹ Stopped", "Batch stopped by user", 0);
          }
          break;
        }

        const r = queue[i];
        const idxLabel = `${i + 1}/${queue.length}`;
        const basePct = Math.round((i / Math.max(1, queue.length)) * 100);
        setWinTitle(`[${idxLabel} · ${basePct}%] Taxonomy PDF Triage — Batch Queue`);
        const stLine = el("tpt-batch-status-line");
        if (stLine) stLine.textContent = `Processing ${idxLabel}: ${r.target.title}`;

        if (r.rowEl && typeof r.rowEl.scrollIntoView === "function") {
          try {
            r.rowEl.scrollIntoView({ block: "nearest" });
          } catch (_) {}
        }

        if (skipTriaged && r.target.alreadyTriaged) {
          totals.skipped++;
          totals.done++;
          setRowState(
            r,
            "skipped",
            "⏭ Skipped",
            `Already triaged (${r.target.aiHighlightCount} [AI] hl${r.target.hasSummaryNote ? ", summary note" : ""})`,
            100
          );
          reportItems.push({
            title: r.target.title || "Untitled PDF",
            status: "skipped",
            error: "Already triaged",
            pagesScanned: 0,
            verified: 0,
            skipped: 0,
          });
          updateTotalsUI();
          if (progBar) progBar.value = Math.round(((i + 1) / queue.length) * 100);
          continue;
        }

        setRowState(r, "running", "🔄 Starting…", "Opening PDF…", 5);
        r.lastStage = "starting";
        r.errorInfo = null;

        try {
          const res = await io.processItem(r.target, {
            mode,
            slots,
            attachPdf: effPdf,
            attachSvg: effSvg,
            layout,
            theme,
            includeVisualTaxonomyKey,
            includeVisualObjectiveBrief,
            profileIds,
            isCancelled: () => cancelled,
            onProgress: (info) => {
              if (cancelled) return;
              const phase = info.phase || "";
              if (phase) r.lastStage = info.detail || phase;
              const pct = info.pct != null ? info.pct : 15;
              const statusTxt = info.status || "🔄 Working…";
              const detailTxt = info.detail || "";
              setRowState(r, "running", statusTxt, detailTxt, pct);
              const overallPct = Math.min(99, Math.round(((i + pct / 100) / queue.length) * 100));
              if (progBar) progBar.value = overallPct;
              setWinTitle(`[${idxLabel} · ${overallPct}%] Taxonomy PDF Triage — Batch Queue`);
              if (stLine && phase) {
                stLine.textContent = `Processing ${idxLabel}: ${r.target.title} — ${detailTxt || statusTxt}`;
              }
            },
          });

          if (res && res.skipped === true) {
            totals.skipped++;
            totals.done++;
            setRowState(r, "skipped", "⏭ Skipped", res.reason || "Skipped", 100);
            reportItems.push({
              title: r.target.title || "Untitled PDF",
              status: "skipped",
              error: res.reason || "Skipped",
              pagesScanned: 0,
              verified: 0,
              skipped: 0,
            });
          } else {
            totals.done++;
            const createdHl = Number(res?.createdAnnotations || 0);
            totals.highlights += createdHl;
            const noteMade = Boolean(res?.noteID || res?.noteKey);
            if (noteMade) totals.notes++;
            let visCount = 0;
            if (res?.pdfAttachmentKey) {
              totals.visuals++;
              visCount++;
            }
            if (res?.svgAttachmentKey) {
              totals.visuals++;
              visCount++;
            }
            r.target.alreadyTriaged = r.target.alreadyTriaged || mode !== "offline-visuals";

            const itemVerified = Number(res?.verified ?? res?.passages ?? createdHl);
            const itemSkipped = Number(res?.skippedProposals ?? 0);
            totalVerified += itemVerified;
            totalSkippedProposals += itemSkipped;
            if (res && res.bySlot && typeof res.bySlot === "object") {
              for (const [k, v] of Object.entries(res.bySlot)) {
                aggregateBySlot[k] = (aggregateBySlot[k] || 0) + (Number(v) || 0);
              }
            }
            if (res && res.audit) setRowAuditBadge(r, res.audit);

            const bits = [];
            if (mode === "offline-visuals") {
              bits.push(`${res?.passages || 0} annotations → ${res?.categories || 0} cards`);
            } else if (mode === "resynthesize-objectives") {
              bits.push(`reused ${itemVerified} hl`);
              if (noteMade) bits.push(res.noteUpdated ? "note updated" : "note");
            } else {
              if (mode === "highlights+summary") {
                bits.push(`${createdHl} hl`);
              }
              if (noteMade) bits.push(res.noteUpdated ? "note updated" : "note");
            }
            if (res?.pdfAttachmentKey) bits.push("PDF");
            if (res?.svgAttachmentKey) bits.push("SVG");
            if (res?.synthesisError) bits.push("synth note");
            setRowState(r, "done", "✅ Done", bits.join(" · ") || "Completed", 100);

            reportItems.push({
              title: r.target.title || "Untitled PDF",
              status: "done",
              pagesScanned: Number(res?.pagesScanned || 0),
              verified: itemVerified,
              skipped: itemSkipped,
              createdAnnotations: createdHl,
              noteCreated: noteMade,
              visualsCreated: visCount,
              bySlot: res?.bySlot || {},
              audit: res?.audit || null,
            });
          }
        } catch (err) {
          if (cancelled || (err && /cancelled/i.test(err.message || ""))) {
            setRowState(r, "skipped", "⏹ Stopped", "Cancelled", 0);
            for (let j = i + 1; j < queue.length; j++) {
              setRowState(queue[j], "skipped", "⏹ Stopped", "Batch stopped by user", 0);
            }
            break;
          }
          if (err && err.code === "NO_TEXT_LAYER") {
            totals.skipped++;
            totals.done++;
            setRowState(r, "skipped", "⏭ No Text", err.message, 100);
            reportItems.push({
              title: r.target.title || "Untitled PDF",
              status: "skipped",
              error: err.message,
              pagesScanned: 0,
              verified: 0,
              skipped: 0,
            });
          } else {
            totals.errors++;
            totals.done++;
            const msg = err && err.message ? err.message : String(err);
            r.errorInfo = {
              title: r.target.title || "Untitled PDF",
              model: io.modelLabel || "",
              stage: r.lastStage || mode,
              message: msg,
              stack: err && err.stack ? String(err.stack).slice(0, 900) : "",
            };
            setRowState(r, "error", "⚠️ Error", msg, 100);
            reportItems.push({
              title: r.target.title || "Untitled PDF",
              status: "error",
              error: msg,
              pagesScanned: 0,
              verified: 0,
              skipped: 0,
            });
          }
        }

        updateTotalsUI();
        if (progBar) progBar.value = Math.round(((i + 1) / queue.length) * 100);

        if (!cancelled && mode !== "offline-visuals" && delayMs > 0 && i < queue.length - 1) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Pacing ${(delayMs / 1000).toFixed(1).replace(/\.0$/, "")}s before next PDF…`;
          await sleepStep(delayMs);
        }
      }
    } finally {
      const elapsedMs = startTimeMs ? Date.now() - startTimeMs : 0;
      running = false;
      paused = false;
      if (timerId) {
        window.clearInterval(timerId);
        timerId = null;
      }
      updateElapsed();
      setControlsDisabled(false);
      syncModeUI();
      if (btnPause) btnPause.hidden = true;
      if (btnStop) btnStop.hidden = true;
      updateQueueHeader();

      const failedCount = rows.filter((r) => r.state === "error").length;
      if (btnRetry) {
        btnRetry.hidden = failedCount === 0;
        btnRetry.textContent = `↻ Retry Failed (${failedCount})`;
      }

      const activeProfiles = (io.researchProfiles || []).filter(
        (p) => p && !p.archived && selectedProfileIds.has(String(p.id || ""))
      );
      const provState = io.providerState || {};
      lastReportData = {
        scopeName: String(io.title || "Batch Triage").replace(/^🧠\s*Batch\s+Analyze\s*/i, "").trim(),
        dateISO: new Date().toISOString().slice(0, 10),
        timestampISO: new Date().toISOString(),
        pluginVersion: io.pluginVersion || "",
        provider: mode === "offline-visuals" ? "offline" : (provState.provider || ""),
        model: mode === "offline-visuals" ? "zero-ai" : (provState.model || io.modelLabel || ""),
        mode,
        layout,
        theme,
        elapsedMs,
        cancelled,
        totals: {
          done: totals.done,
          total: totals.total,
          highlights: totals.highlights,
          verified: totalVerified,
          skippedProposals: totalSkippedProposals,
          notes: totals.notes,
          visuals: totals.visuals,
          skipped: totals.skipped,
          errors: totals.errors,
        },
        aggregateBySlot,
        items: reportItems,
        taxonomy: io.taxonomy || { slots: [] },
        activeProfiles,
      };
      const processedCount = reportItems.filter((it) => it.status === "done" || it.status === "error").length;
      if (btnExportReport && processedCount > 0) {
        btnExportReport.hidden = false;
      }

      let savedReportNoteInfo = null;
      if (
        saveReportNote &&
        processedCount > 0 &&
        typeof io.onSaveBatchReportNote === "function"
      ) {
        try {
          savedReportNoteInfo = await io.onSaveBatchReportNote(lastReportData);
        } catch (_) {}
      }

      const finalTitle = cancelled
        ? `[Stopped · ${totals.done}/${totals.total}] Taxonomy PDF Triage — Batch Queue`
        : `[Done · ${totals.done}/${totals.total}] Taxonomy PDF Triage — Batch Queue`;
      setWinTitle(finalTitle);
      const stLine = el("tpt-batch-status-line");
      if (stLine) {
        const reportSuffix = savedReportNoteInfo
          ? ` · Report saved in "${savedReportNoteInfo.collectionName || "Library"}"`
          : "";
        stLine.textContent = cancelled
          ? `Stopped after ${totals.done}/${totals.total} PDF(s) — ${totals.highlights} highlights, ${totals.notes} notes, ${totals.visuals} visuals, ${totals.errors} errors.${reportSuffix}`
          : `Batch complete (${totals.done}/${totals.total}) — ${totals.highlights} highlights, ${totals.notes} notes, ${totals.visuals} visuals, ${totals.skipped} skipped, ${totals.errors} errors.${reportSuffix}`;
      }
      io.summary = Object.assign({ cancelled, reportNote: savedReportNoteInfo }, totals);
    }
  }

  function init() {
    io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const targets = Array.isArray(io.targets) ? io.targets : [];
    const taxonomy = io.taxonomy || { slots: [] };
    const vbOpts = io.visualOpts || {};
    const profiles = Array.isArray(io.researchProfiles) ? io.researchProfiles : [];

    const heading = el("tpt-batch-heading");
    const subtitle = el("tpt-batch-subtitle");
    if (heading) heading.textContent = io.title || `🧠 Batch Taxonomy PDF Triage (${targets.length} PDFs)`;
    if (subtitle) {
      subtitle.textContent = io.subtitle || "Runs sequentially (1 PDF at a time) with verbatim verification, self-audit, retry backoff, and zero tab pileup.";
    }
    setWinTitle(io.title ? `${io.title} — Taxonomy PDF Triage` : "Taxonomy PDF Triage — Batch Queue");

    // Live Provider & Model Switcher
    const selProv = el("tpt-batch-provider");
    const selModel = el("tpt-batch-model-sel");
    const btnFetchModels = el("tpt-batch-fetch-models");
    const selDelay = el("tpt-batch-delay");
    if (io.providerState) populateModelMenu(io.providerState);

    if (selProv && typeof io.onSwitchProviderModel === "function") {
      const onProvChange = () => {
        if (running) return;
        const nextProv = getMenuValue(selProv, "gemini");
        const st = io.onSwitchProviderModel({ provider: nextProv });
        populateModelMenu(st);
        if (selDelay) setMenuValue(selDelay, st.isLocal ? "0" : "2000");
        const stLine = el("tpt-batch-status-line");
        if (stLine) stLine.textContent = `Switched active provider to ${st.provider} · ${st.model}.`;
      };
      selProv.addEventListener("command", onProvChange);
      selProv.addEventListener("change", onProvChange);
    }
    if (selModel && typeof io.onSwitchProviderModel === "function") {
      const onModelChange = () => {
        if (running) return;
        const nextModel = getMenuValue(selModel, "");
        if (!nextModel) return;
        const st = io.onSwitchProviderModel({ model: nextModel });
        io.providerState = st;
        io.modelLabel = `${st.provider} · ${st.model}`;
        const stLine = el("tpt-batch-status-line");
        if (stLine) stLine.textContent = `Switched active model to ${st.provider} · ${st.model}.`;
      };
      selModel.addEventListener("command", onModelChange);
      selModel.addEventListener("change", onModelChange);
    }
    if (btnFetchModels && typeof io.onFetchModels === "function") {
      btnFetchModels.addEventListener("click", async () => {
        if (running) return;
        const stLine = el("tpt-batch-status-line");
        btnFetchModels.disabled = true;
        if (stLine) stLine.textContent = "Fetching live models from active provider…";
        try {
          const list = await io.onFetchModels();
          const prov = (io.providerState && io.providerState.provider) || getMenuValue(selProv, "gemini");
          fetchedModelsByProvider[prov] = Array.isArray(list) ? list : [];
          populateModelMenu(io.providerState || { provider: prov, model: getMenuValue(selModel, "") });
          const isLocal = Boolean(io.providerState && io.providerState.isLocal);
          if (stLine) {
            if (isLocal && fetchedModelsByProvider[prov].length <= 1) {
              stLine.textContent = `Found ${fetchedModelsByProvider[prov].length} local model(s). Local Ollama only lists models pulled on this machine — run "ollama pull <model>" in terminal to add more.`;
            } else {
              stLine.textContent = `Loaded ${fetchedModelsByProvider[prov].length} live model(s) for ${prov}.`;
            }
          }
        } catch (e) {
          if (stLine) stLine.textContent = `Fetch models failed: ${e.message || e}`;
        } finally {
          btnFetchModels.disabled = false;
        }
      });
    }

    const selMode = el("tpt-batch-mode");
    const chkSkip = el("tpt-batch-skip-triaged");
    const chkPdf = el("tpt-batch-pdf");
    const chkSvg = el("tpt-batch-svg");
    const selLayout = el("tpt-batch-layout");
    const selTheme = el("tpt-batch-theme");
    const chkVisKey = el("tpt-batch-vis-key");
    const chkVisBrief = el("tpt-batch-vis-brief");
    const chkSaveReport = el("tpt-batch-save-report");

    if (selMode && io.modeHint) setMenuValue(selMode, io.modeHint);
    if (selDelay && io.defaultDelayMs != null) setMenuValue(selDelay, String(io.defaultDelayMs));
    if (chkSkip) chkSkip.checked = io.skipTriagedDefault !== false;
    if (chkPdf) chkPdf.checked = vbOpts.pdfDefault !== false;
    if (chkSvg) chkSvg.checked = Boolean(vbOpts.svgDefault);
    if (selLayout && vbOpts.layout) setMenuValue(selLayout, vbOpts.layout);
    if (selTheme && vbOpts.theme) setMenuValue(selTheme, vbOpts.theme);
    if (chkVisKey) chkVisKey.checked = Boolean(vbOpts.includeTaxonomyKey);
    if (chkVisBrief) chkVisBrief.checked = Boolean(vbOpts.includeObjectiveBrief);
    if (chkSaveReport) chkSaveReport.checked = io.saveReportNoteDefault !== false;

    // Active Taxonomy Slot Chips
    selectedSlots = new Set((taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));
    const slotsWrap = el("tpt-batch-slots");
    if (slotsWrap) {
      while (slotsWrap.firstChild) slotsWrap.removeChild(slotsWrap.firstChild);
      for (const s of taxonomy.slots || []) {
        const lbl = document.createElementNS(NS, "label");
        lbl.className = "tpt-chip";
        const cb = document.createElementNS(NS, "input");
        cb.type = "checkbox";
        cb.checked = selectedSlots.has(String(s.num));
        cb.addEventListener("change", () => {
          if (cb.checked) selectedSlots.add(String(s.num));
          else selectedSlots.delete(String(s.num));
        });
        lbl.appendChild(cb);
        const sw = document.createElementNS(NS, "span");
        sw.className = "tpt-swatch";
        sw.style.backgroundColor = s.hex || "#FFD400";
        lbl.appendChild(sw);
        const txt = document.createElementNS(NS, "span");
        txt.textContent = s.name || `Slot ${s.num}`;
        lbl.appendChild(txt);
        slotsWrap.appendChild(lbl);
      }
    }

    // Multi-Color Research Objectives (excluding archived)
    selectedProfileIds = new Set(
      profiles.filter((p) => p && !p.archived && p.enabled !== false).map((p) => String(p.id || ""))
    );
    if (
      !selectedProfileIds.size &&
      io.activeResearchProfileId &&
      profiles.some((p) => p && !p.archived && p.id === io.activeResearchProfileId)
    ) {
      selectedProfileIds.add(String(io.activeResearchProfileId));
    }
    renderObjectivesList(profiles);

    const btnGuide = el("tpt-batch-obj-guide");
    if (btnGuide && typeof io.onShowGuide === "function") {
      btnGuide.addEventListener("click", () => io.onShowGuide(window));
    }
    const btnManageObj = el("tpt-batch-obj-manage");
    if (btnManageObj && typeof io.onManageObjectives === "function") {
      btnManageObj.addEventListener("click", () => {
        const prevIds = new Set((io.researchProfiles || []).map((p) => String(p.id || "")));
        const updated = io.onManageObjectives(window);
        if (Array.isArray(updated)) {
          io.researchProfiles = updated;
          renderObjectivesList(updated, { autoSelectNew: true, prevIds });
        }
      });
    }

    // Queue rows
    const rowsWrap = el("tpt-batch-rows");
    rows = [];
    if (rowsWrap) {
      while (rowsWrap.firstChild) rowsWrap.removeChild(rowsWrap.firstChild);
      for (const t of targets) {
        const rowEl = document.createElementNS(NS, "div");
        rowEl.className = "tpt-brow is-queued";

        const top = document.createElementNS(NS, "div");
        top.className = "tpt-brow-top";

        const cb = document.createElementNS(NS, "input");
        cb.type = "checkbox";
        cb.checked = true;
        top.appendChild(cb);

        const meta = document.createElementNS(NS, "div");
        meta.className = "tpt-brow-meta";
        const titleEl = document.createElementNS(NS, "div");
        titleEl.className = "tpt-brow-title";
        titleEl.textContent = t.title || "Untitled PDF";
        titleEl.title = t.title || "";
        meta.appendChild(titleEl);
        if (t.subtitle) {
          const subEl = document.createElementNS(NS, "div");
          subEl.className = "tpt-brow-sub";
          subEl.textContent = t.subtitle;
          meta.appendChild(subEl);
        }
        top.appendChild(meta);

        let badgeEl = null;
        if (t.alreadyTriaged) {
          badgeEl = document.createElementNS(NS, "span");
          badgeEl.className = "tpt-badge tpt-badge-triaged";
          badgeEl.textContent = "Triaged";
          badgeEl.title = `${t.aiHighlightCount || 0} [AI] highlight(s)${t.hasSummaryNote ? " + AI Summary note" : ""}`;
          top.appendChild(badgeEl);
        } else if (t.totalAnnotationCount > 0) {
          badgeEl = document.createElementNS(NS, "span");
          badgeEl.className = "tpt-badge";
          badgeEl.textContent = `${t.totalAnnotationCount} ann`;
          top.appendChild(badgeEl);
        }

        const auditBtnEl = document.createElementNS(NS, "button");
        auditBtnEl.type = "button";
        auditBtnEl.className = "tpt-mini-btn";
        auditBtnEl.hidden = true;
        top.appendChild(auditBtnEl);

        const statusEl = document.createElementNS(NS, "span");
        statusEl.className = "tpt-brow-status";
        statusEl.textContent = "⏳ Queued";
        top.appendChild(statusEl);

        const errBtnEl = document.createElementNS(NS, "button");
        errBtnEl.type = "button";
        errBtnEl.className = "tpt-mini-btn tpt-err-btn";
        errBtnEl.textContent = "Details…";
        errBtnEl.hidden = true;
        top.appendChild(errBtnEl);
        rowEl.appendChild(top);

        const bottom = document.createElementNS(NS, "div");
        bottom.className = "tpt-brow-bottom";
        const progEl = document.createElementNS(NS, "progress");
        progEl.className = "tpt-brow-prog";
        progEl.max = 100;
        progEl.value = 0;
        bottom.appendChild(progEl);
        const detailEl = document.createElementNS(NS, "span");
        detailEl.className = "tpt-brow-detail";
        detailEl.textContent = "";
        bottom.appendChild(detailEl);
        rowEl.appendChild(bottom);

        rowsWrap.appendChild(rowEl);

        const rec = {
          target: t,
          checked: true,
          state: "queued",
          lastStage: "",
          errorInfo: null,
          auditInfo: null,
          rowEl,
          cbEl: cb,
          badgeEl,
          auditBtnEl,
          statusEl,
          errBtnEl,
          progEl,
          detailEl,
        };
        auditBtnEl.addEventListener("click", () => showRowAuditDetails(rec));
        errBtnEl.addEventListener("click", () => showRowErrorDetails(rec));
        statusEl.addEventListener("click", () => {
          if (rec.state === "error") showRowErrorDetails(rec);
        });
        detailEl.addEventListener("click", () => {
          if (rec.state === "error") showRowErrorDetails(rec);
        });
        cb.addEventListener("change", () => {
          rec.checked = cb.checked;
          updateQueueHeader();
        });
        rows.push(rec);
      }

      if (!targets.length) {
        const empty = document.createElementNS(NS, "div");
        empty.className = "tpt-muted";
        empty.textContent = "No PDF attachments were found in this selection or collection.";
        rowsWrap.appendChild(empty);
      }
    }

    if (selMode) {
      selMode.addEventListener("command", syncModeUI);
      selMode.addEventListener("change", syncModeUI);
    }
    if (chkSkip) chkSkip.addEventListener("change", updateQueueHeader);

    const btnClearAll = el("tpt-batch-clear-all");
    const btnAll = el("tpt-batch-sel-all");
    const btnUntriaged = el("tpt-batch-sel-untriaged");
    const btnNone = el("tpt-batch-sel-none");
    if (btnClearAll && typeof io.onClearSelectedTriage === "function") {
      btnClearAll.addEventListener("click", async () => {
        if (running) return;
        const checkedRows = rows.filter((r) => r.checked);
        if (!checkedRows.length) return;
        btnClearAll.disabled = true;
        try {
          const res = await io.onClearSelectedTriage(window, checkedRows.map((r) => r.target));
          if (res && !res.cancelled) {
            for (const r of checkedRows) {
              r.target.alreadyTriaged = false;
              r.target.aiHighlightCount = 0;
              r.target.hasSummaryNote = false;
              r.target.hasPdfVisualBook = false;
              r.target.hasSvgVisualBoard = false;
              if (r.badgeEl && r.badgeEl.classList.contains("tpt-badge-triaged")) {
                r.badgeEl.remove();
                r.badgeEl = null;
              }
              setRowAuditBadge(r, null);
              setRowState(r, "queued", "⏳ Queued", res.deletedTotal > 0 ? "Triage cleared — ready to re-run" : "", 0);
            }
            const stLine = el("tpt-batch-status-line");
            if (stLine) {
              stLine.textContent =
                res.deletedTotal > 0
                  ? `Cleared ${res.deletedTotal} AI triage asset(s) across ${checkedRows.length} PDF(s) — ready to re-run.`
                  : `No AI triage assets found on ${checkedRows.length} selected PDF(s).`;
            }
            updateQueueHeader();
          }
        } finally {
          if (!running) updateQueueHeader();
        }
      });
    }
    if (btnAll) {
      btnAll.addEventListener("click", () => {
        for (const r of rows) {
          r.checked = true;
          if (r.cbEl) r.cbEl.checked = true;
        }
        updateQueueHeader();
      });
    }
    if (btnUntriaged) {
      btnUntriaged.addEventListener("click", () => {
        for (const r of rows) {
          r.checked = !r.target.alreadyTriaged;
          if (r.cbEl) r.cbEl.checked = r.checked;
        }
        updateQueueHeader();
      });
    }
    if (btnNone) {
      btnNone.addEventListener("click", () => {
        for (const r of rows) {
          r.checked = false;
          if (r.cbEl) r.cbEl.checked = false;
        }
        updateQueueHeader();
      });
    }

    const btnStart = el("tpt-batch-start");
    const btnResynth = el("tpt-batch-resynth");
    const btnPause = el("tpt-batch-pause");
    const btnStop = el("tpt-batch-stop");
    const btnRetry = el("tpt-batch-retry");
    const btnExportReport = el("tpt-batch-export-report");
    const btnClose = el("tpt-batch-close");

    if (btnStart) btnStart.addEventListener("click", () => { runBatch(); });
    if (btnResynth) {
      btnResynth.addEventListener("click", () => {
        if (running) return;
        const triagedRows = rows.filter((r) => r.checked && r.target.alreadyTriaged);
        if (!triagedRows.length) return;
        if (selMode) setMenuValue(selMode, "resynthesize-objectives");
        syncModeUI();
        runBatch(triagedRows);
      });
    }
    if (btnPause) {
      btnPause.addEventListener("click", () => {
        if (!running) return;
        paused = !paused;
        btnPause.textContent = paused ? "▶ Resume" : "⏸ Pause";
      });
    }
    if (btnStop) {
      btnStop.addEventListener("click", () => {
        if (!running) return;
        cancelled = true;
        paused = false;
        const st = el("tpt-batch-status-line");
        if (st) st.textContent = "Stopping after current step…";
      });
    }
    if (btnRetry) {
      btnRetry.addEventListener("click", () => {
        if (running) return;
        const failed = rows.filter((r) => r.state === "error");
        if (!failed.length) return;
        for (const r of rows) {
          const isFailed = r.state === "error";
          r.checked = isFailed;
          if (r.cbEl) r.cbEl.checked = isFailed;
        }
        updateQueueHeader();
        runBatch(failed);
      });
    }
    if (btnExportReport && typeof io.onExportBatchReportMD === "function") {
      btnExportReport.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportBatchReportMD(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported Full Triage Report (.md) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Export Report failed: ${e.message || e}`;
        }
      });
    }
    if (btnClose) {
      btnClose.addEventListener("click", () => {
        cancelled = true;
        paused = false;
        window.close();
      });
    }

    window.addEventListener("unload", () => {
      cancelled = true;
      paused = false;
      if (timerId) window.clearInterval(timerId);
    });

    syncModeUI();
    totals.total = targets.length;
    updateTotalsUI();
    updateQueueHeader();

    const stLine = el("tpt-batch-status-line");
    if (stLine) {
      const triagedCount = targets.filter((t) => t.alreadyTriaged).length;
      if (!targets.length) {
        stLine.textContent = "No PDFs found.";
      } else if (triagedCount === targets.length) {
        stLine.textContent = `Ready — all ${targets.length} PDF(s) are already triaged. Click 🎯 Re-Synthesize to reuse highlights with new Objectives/Model, or uncheck Skip.`;
      } else {
        stLine.textContent = `Ready — ${targets.length} PDF(s) found${triagedCount ? ` (${triagedCount} already triaged)` : ""}.`;
      }
    }
  }

  return {
    init,
    runBatch,
    refreshObjectives: (nextProfiles) => {
      const prevIds = new Set((io?.researchProfiles || []).map((p) => String(p.id || "")));
      if (io) io.researchProfiles = Array.isArray(nextProfiles) ? nextProfiles : [];
      renderObjectivesList(io ? io.researchProfiles : [], { autoSelectNew: true, prevIds });
    },
    getLastReportData: () => lastReportData,
    getState: () => ({
      running,
      paused,
      cancelled,
      title: document.title,
      modelLabel: io ? io.modelLabel : "",
      totals: Object.assign({}, totals),
      rows: rows.map((r) => ({
        attKey: r.target.attKey,
        title: r.target.title,
        checked: r.checked,
        state: r.state,
        auditOk: r.auditInfo ? r.auditInfo.ok : null,
      })),
    }),
  };
})();
