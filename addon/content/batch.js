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

  function renderObjectivesList(profiles, { autoSelectNew = false, prevIds = null } = {}) {
    const objWrap = el("tpt-batch-objectives");
    if (!objWrap) return;
    const list = Array.isArray(profiles) ? profiles : [];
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
      hint.textContent = "None configured yet — click “⚙️ Manage / Create Objectives…” to add frameworks or working constructs.";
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
    const skipTriaged = !!el("tpt-batch-skip-triaged")?.checked;
    const checked = rows.filter((r) => r.checked);
    const triagedSelected = checked.filter((r) => r.target.alreadyTriaged).length;

    if (countEl) {
      const extra = skipTriaged && triagedSelected > 0 ? ` (${triagedSelected} already triaged will be skipped)` : "";
      countEl.textContent = `Queue: ${checked.length} of ${rows.length} PDF(s) selected${extra}`;
    }
    if (startBtn && !running) {
      startBtn.textContent = `▶ Start Batch (${checked.length} PDF${checked.length === 1 ? "" : "s"})`;
      startBtn.disabled = checked.length === 0;
    }
    const clearBtn = el("tpt-batch-clear-all");
    if (clearBtn && !running) {
      clearBtn.disabled = checked.length === 0;
    }
  }

  function setControlsDisabled(disabled) {
    const ids = [
      "tpt-batch-mode",
      "tpt-batch-delay",
      "tpt-batch-skip-triaged",
      "tpt-batch-pdf",
      "tpt-batch-svg",
      "tpt-batch-layout",
      "tpt-batch-theme",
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
    const isVisualsOnly = mode === "visuals" || isOffline;
    const modelPill = el("tpt-batch-model");
    if (modelPill) {
      modelPill.textContent = isOffline
        ? "Offline · Zero AI"
        : (io.modelLabel || "Configured LLM");
    }
    const objPanel = el("tpt-batch-objectives-panel");
    if (objPanel) {
      objPanel.hidden = isOffline;
    }
    const chkPdf = el("tpt-batch-pdf");
    const chkSvg = el("tpt-batch-svg");
    if (isVisualsOnly && chkPdf && chkSvg && !chkPdf.checked && !chkSvg.checked) {
      chkPdf.checked = true;
    }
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
    const skipTriaged = !!el("tpt-batch-skip-triaged")?.checked;
    const attachPdf = !!el("tpt-batch-pdf")?.checked;
    const attachSvg = !!el("tpt-batch-svg")?.checked;
    const layout = getMenuValue(el("tpt-batch-layout"), "bento");
    const theme = getMenuValue(el("tpt-batch-theme"), "dark");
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

    for (const r of queue) {
      setRowState(r, "queued", "⏳ Queued", "", 0);
    }

    setControlsDisabled(true);
    const btnStart = el("tpt-batch-start");
    const btnPause = el("tpt-batch-pause");
    const btnStop = el("tpt-batch-stop");
    const btnRetry = el("tpt-batch-retry");
    const progBar = el("tpt-batch-progress");
    if (btnStart) btnStart.disabled = true;
    if (btnPause) {
      btnPause.hidden = false;
      btnPause.textContent = "⏸ Pause";
    }
    if (btnStop) btnStop.hidden = false;
    if (btnRetry) btnRetry.hidden = true;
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

        if (skipTriaged && mode !== "offline-visuals" && r.target.alreadyTriaged) {
          totals.skipped++;
          totals.done++;
          setRowState(
            r,
            "skipped",
            "⏭ Skipped",
            `Already triaged (${r.target.aiHighlightCount} [AI] hl${r.target.hasSummaryNote ? ", summary note" : ""})`,
            100
          );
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

          if (res && res.skipped) {
            totals.skipped++;
            totals.done++;
            setRowState(r, "skipped", "⏭ Skipped", res.reason || "Skipped", 100);
          } else {
            totals.done++;
            totals.highlights += Number(res?.createdAnnotations || 0);
            if (res?.noteID || res?.noteKey) totals.notes++;
            if (res?.pdfAttachmentKey) totals.visuals++;
            if (res?.svgAttachmentKey) totals.visuals++;
            r.target.alreadyTriaged = r.target.alreadyTriaged || mode !== "offline-visuals";

            const bits = [];
            if (mode === "offline-visuals") {
              bits.push(`${res?.passages || 0} annotations → ${res?.categories || 0} cards`);
            } else {
              if (mode === "highlights+summary") {
                bits.push(`${res?.createdAnnotations || 0} hl`);
              }
              if (res?.noteKey || res?.noteID) bits.push(res.noteUpdated ? "note updated" : "note");
            }
            if (res?.pdfAttachmentKey) bits.push("PDF");
            if (res?.svgAttachmentKey) bits.push("SVG");
            if (res?.synthesisError) bits.push("synth note");
            setRowState(r, "done", "✅ Done", bits.join(" · ") || "Completed", 100);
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
          }
        }

        updateTotalsUI();
        if (progBar) progBar.value = Math.round(((i + 1) / queue.length) * 100);

        // Polite pacing between cloud LLM items (skip after last item or offline mode)
        if (!cancelled && mode !== "offline-visuals" && delayMs > 0 && i < queue.length - 1) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Pacing ${(delayMs / 1000).toFixed(1).replace(/\.0$/, "")}s before next PDF…`;
          await sleepStep(delayMs);
        }
      }
    } finally {
      running = false;
      paused = false;
      if (timerId) {
        window.clearInterval(timerId);
        timerId = null;
      }
      updateElapsed();
      setControlsDisabled(false);
      if (btnPause) btnPause.hidden = true;
      if (btnStop) btnStop.hidden = true;
      updateQueueHeader();

      const failedCount = rows.filter((r) => r.state === "error").length;
      if (btnRetry) {
        btnRetry.hidden = failedCount === 0;
        btnRetry.textContent = `↻ Retry Failed (${failedCount})`;
      }

      const finalTitle = cancelled
        ? `[Stopped · ${totals.done}/${totals.total}] Taxonomy PDF Triage — Batch Queue`
        : `[Done · ${totals.done}/${totals.total}] Taxonomy PDF Triage — Batch Queue`;
      setWinTitle(finalTitle);
      const stLine = el("tpt-batch-status-line");
      if (stLine) {
        stLine.textContent = cancelled
          ? `Stopped after ${totals.done}/${totals.total} PDF(s) — ${totals.highlights} highlights, ${totals.notes} notes, ${totals.visuals} visuals, ${totals.errors} errors.`
          : `Batch complete (${totals.done}/${totals.total}) — ${totals.highlights} highlights, ${totals.notes} notes, ${totals.visuals} visuals, ${totals.skipped} skipped, ${totals.errors} errors.`;
      }
      io.summary = Object.assign({ cancelled }, totals);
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
      subtitle.textContent = io.subtitle || "Runs sequentially (1 PDF at a time) with verbatim verification, retry backoff, and zero tab pileup.";
    }
    setWinTitle(io.title ? `${io.title} — Taxonomy PDF Triage` : "Taxonomy PDF Triage — Batch Queue");

    const selMode = el("tpt-batch-mode");
    const selDelay = el("tpt-batch-delay");
    const chkSkip = el("tpt-batch-skip-triaged");
    const chkPdf = el("tpt-batch-pdf");
    const chkSvg = el("tpt-batch-svg");
    const selLayout = el("tpt-batch-layout");
    const selTheme = el("tpt-batch-theme");

    if (selMode && io.modeHint) setMenuValue(selMode, io.modeHint);
    if (selDelay && io.defaultDelayMs != null) setMenuValue(selDelay, String(io.defaultDelayMs));
    if (chkSkip) chkSkip.checked = io.skipTriagedDefault !== false;
    if (chkPdf) chkPdf.checked = vbOpts.pdfDefault !== false;
    if (chkSvg) chkSvg.checked = Boolean(vbOpts.svgDefault);
    if (selLayout && vbOpts.layout) setMenuValue(selLayout, vbOpts.layout);
    if (selTheme && vbOpts.theme) setMenuValue(selTheme, vbOpts.theme);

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

    // Multi-Color Research Objectives (always visible in AI modes + live Manage/Create button)
    selectedProfileIds = new Set(profiles.filter((p) => p && p.enabled !== false).map((p) => String(p.id || "")));
    if (!selectedProfileIds.size && io.activeResearchProfileId && profiles.some((p) => p.id === io.activeResearchProfileId)) {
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
          rowEl,
          cbEl: cb,
          badgeEl,
          statusEl,
          errBtnEl,
          progEl,
          detailEl,
        };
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
    const btnPause = el("tpt-batch-pause");
    const btnStop = el("tpt-batch-stop");
    const btnRetry = el("tpt-batch-retry");
    const btnClose = el("tpt-batch-close");

    if (btnStart) btnStart.addEventListener("click", () => { runBatch(); });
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
      stLine.textContent = targets.length
        ? `Ready — ${targets.length} PDF(s) found${triagedCount ? ` (${triagedCount} already triaged)` : ""}.`
        : "No PDFs found.";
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
    getState: () => ({
      running,
      paused,
      cancelled,
      title: document.title,
      totals: Object.assign({}, totals),
      rows: rows.map((r) => ({
        attKey: r.target.attKey,
        title: r.target.title,
        checked: r.checked,
        state: r.state,
      })),
    }),
  };
})();
