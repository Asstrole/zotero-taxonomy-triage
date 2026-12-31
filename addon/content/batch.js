/* Taxonomy Triage — Stay-Open Batch Queue Window */
/* global window, document, Event */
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
  let sparkleTaps = [];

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
      node.setAttribute?.("value", v);
    }
  }

  function getMenuValue(node, fallback = "") {
    if (!node) return fallback;
    return String(node.value || node.getAttribute?.("value") || fallback);
  }

  const SVG_NS = "http://www.w3.org/2000/svg";

  function isAuditHealthy(audit) {
    if (!audit) return false;
    return audit.ok === true || audit.status === "healthy";
  }

  function formatAuditDetails(itemTitle, audit) {
    if (!audit) return "No audit information recorded.";
    const healthy = isAuditHealthy(audit);
    const bodyCovered = audit.bodyCovered ?? audit.coveredBodyPages ?? 0;
    const covPct = audit.bodyCoveragePct ?? audit.coveragePct ?? 0;
    const longestGap = audit.maxGap ?? audit.longestGapPages ?? 0;
    const topSlot = audit.dominantSlot || audit.topSlot || "";
    const topSlotPct = audit.dominantPct ?? audit.topSlotPct;
    const lines = [
      `Item: ${itemTitle}`,
      `Status: ${audit.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks flagged")}`,
      `Verified: ${audit.verified || 0} · Skipped: ${audit.skipped || 0} · Verbatim Precision: ${audit.precisionPct != null ? audit.precisionPct + "%" : "n/a"}`,
    ];
    if (audit.bodyPages > 0) {
      lines.push(`Body Page Coverage: ${bodyCovered}/${audit.bodyPages} (${Math.round(covPct)}%) · Longest Gap: ${longestGap} page(s)`);
    }
    if (topSlot && topSlotPct != null) {
      lines.push(`Top Slot Share: ${topSlot} (${Math.round(topSlotPct)}%)`);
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
    const isLocal = prov === "openai" && Boolean(state.isLocal);
    setMenuValue(selProv, prov);

    const options = [];
    const seen = new Set();
    const pushOpt = (id, label) => {
      const cleanId = String(id || "").trim();
      if (!cleanId || seen.has(cleanId)) return;
      seen.add(cleanId);
      options.push({ id: cleanId, value: cleanId, label: label || cleanId });
    };

    const curModel = String(state.model || "").trim();
    const fetched = Array.isArray(fetchedModelsByProvider[prov]) ? fetchedModelsByProvider[prov] : [];

    if (prov === "offline") {
      pushOpt("deterministic-offline-v1", "100% Local Heuristic Triage ($0.00)");
    } else if (isLocal) {
      if (fetched.length > 0) {
        for (const m of fetched) pushOpt(m.id, m.label || m.id);
        const curInstalled = fetched.some((m) => String(m.id || "").trim() === curModel);
        if (!curInstalled && curModel) {
          const firstLocal = String(fetched[0].id || "").trim();
          if (firstLocal && io && typeof io.onSwitchProviderModel === "function") {
            state = io.onSwitchProviderModel({ model: firstLocal });
          }
        }
      } else if (curModel) {
        pushOpt(curModel, curModel);
      }
    } else {
      if (curModel) pushOpt(curModel, curModel);
      for (const m of fetched) pushOpt(m.id, m.label || m.id);
      const presets = (state.presets && state.presets[prov]) || [];
      for (const p of presets) {
        if (prov === "openai") {
          if (p.model && !/localhost|127\.0\.0\.1/i.test(String(p.baseURL || ""))) {
            pushOpt(p.model, `${p.model} (${p.label})`);
          }
        } else {
          pushOpt(p.id, p.label || p.id);
        }
      }
    }

    const targetModel = String(state.model || "").trim();
    const chosenVal = targetModel && seen.has(targetModel) ? targetModel : options[0] ? options[0].id : "";
    if (typeof selModel.setAvionicsOptions === "function") {
      selModel.setAvionicsOptions(options, chosenVal);
    } else {
      setMenuValue(selModel, chosenVal);
    }

    io.modelLabel = prov === "offline" ? "offline · $0.00 Deterministic" : `${prov} · ${getMenuValue(selModel, targetModel)}`;
    io.providerState = state;
  }

  function isNearWhiteHex(hex) {
    const clean = String(hex || "").trim().replace(/^#/, "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 >= 0.88;
  }

  function svgEl(tag, attrs = {}) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      n.setAttribute(k, String(v));
    }
    return n;
  }

  function buildLayoutSchematicSVG(layoutKey) {
    const rootAttr = document.documentElement ? document.documentElement.getAttribute("data-theme") : "";
    const isLight = rootAttr === "light" || (rootAttr !== "dark" && Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches));
    const cardFill = isLight ? "#ffffff" : "#1e2634";
    const bannerFill = isLight ? "#eff6ff" : "#263449";
    const bannerBar = isLight ? "#2563eb" : "#93c5fd";
    const synthFill = isLight ? "#fef9c3" : "#2f2a15";
    const hubFill = isLight ? "#e0f2fe" : "#1e3a5f";
    const hubText = isLight ? "#0369a1" : "#e0f2fe";
    const slideFrame = isLight ? "#f8fafc" : "#131b26";
    const textHi = isLight ? "#334155" : "#cbd5e1";
    const textMuted = isLight ? "#64748b" : "#94a3b8";
    const svg = svgEl("svg", { viewBox: "0 0 150 84", class: "tpt-layout-svg" });
    if (layoutKey === "bento") {
      // Top thesis banner
      svg.appendChild(svgEl("rect", { x: 6, y: 5, width: 138, height: 13, rx: 3, fill: bannerFill, stroke: "#60a5fa", "stroke-width": 1 }));
      svg.appendChild(svgEl("rect", { x: 12, y: 9, width: 68, height: 4, rx: 2, fill: bannerBar }));
      // 2x3 color-coded Bento grid
      const cells = [
        [6, 22, 43, 21, "#FFD400"], [53, 22, 43, 21, "#F19837"], [100, 22, 44, 21, "#5FB236"],
        [6, 47, 43, 19, "#2EA8E5"], [53, 47, 43, 19, "#A28AE5"], [100, 47, 44, 19, "#E56EEE"],
      ];
      for (const [x, y, w, h, c] of cells) {
        svg.appendChild(svgEl("rect", { x, y, width: w, height: h, rx: 3, fill: cardFill, stroke: c, "stroke-width": 1.1 }));
        svg.appendChild(svgEl("circle", { cx: x + 6, cy: y + 6, r: 2.3, fill: c }));
        svg.appendChild(svgEl("rect", { x: x + 11, y: y + 4.5, width: w - 16, height: 3, rx: 1.5, fill: textHi, opacity: 0.75 }));
        svg.appendChild(svgEl("rect", { x: x + 5, y: y + 11, width: w - 12, height: 2.2, rx: 1, fill: textMuted, opacity: 0.5 }));
      }
      // Bottom synthesis bar
      svg.appendChild(svgEl("rect", { x: 6, y: 70, width: 138, height: 9, rx: 2.5, fill: synthFill, stroke: "#eab308", "stroke-width": 1 }));
    } else if (layoutKey === "radial") {
      const cx = 75;
      const cy = 42;
      const nodes = [
        [24, 15, "#FFD400"], [75, 11, "#F19837"], [126, 15, "#5FB236"],
        [24, 69, "#2EA8E5"], [75, 73, "#A28AE5"], [126, 69, "#E56EEE"],
      ];
      for (const [nx, ny, c] of nodes) {
        svg.appendChild(svgEl("line", { x1: cx, y1: cy, x2: nx, y2: ny, stroke: c, "stroke-width": 1.2, opacity: 0.65 }));
      }
      for (const [nx, ny, c] of nodes) {
        svg.appendChild(svgEl("rect", { x: nx - 18, y: ny - 8, width: 36, height: 16, rx: 3.5, fill: cardFill, stroke: c, "stroke-width": 1.2 }));
        svg.appendChild(svgEl("circle", { cx: nx - 12, cy: ny, r: 2.2, fill: c }));
        svg.appendChild(svgEl("rect", { x: nx - 7, y: ny - 1.5, width: 20, height: 3, rx: 1.2, fill: textHi, opacity: 0.78 }));
      }
      // Central hub
      svg.appendChild(svgEl("rect", { x: cx - 22, y: cy - 11, width: 44, height: 22, rx: 6, fill: hubFill, stroke: "#38bdf8", "stroke-width": 1.6 }));
      svg.appendChild(svgEl("rect", { x: cx - 14, y: cy - 2, width: 28, height: 4, rx: 2, fill: hubText }));
    } else if (layoutKey === "slides") {
      // 16:9 widescreen Seminar / Committee Slide Deck schematic
      svg.appendChild(svgEl("rect", { x: 8, y: 5, width: 134, height: 60, rx: 4, fill: slideFrame, stroke: "#38bdf8", "stroke-width": 1.3 }));
      svg.appendChild(svgEl("rect", { x: 8, y: 5, width: 134, height: 4, rx: 1, fill: "#38bdf8" }));
      svg.appendChild(svgEl("rect", { x: 14, y: 13, width: 58, height: 4, rx: 1.5, fill: textHi }));
      svg.appendChild(svgEl("rect", { x: 118, y: 12, width: 18, height: 6, rx: 3, fill: hubFill, stroke: "#38bdf8", "stroke-width": 0.7 }));
      svg.appendChild(svgEl("rect", { x: 14, y: 22, width: 58, height: 35, rx: 3, fill: cardFill, stroke: "#5FB236", "stroke-width": 1.1 }));
      svg.appendChild(svgEl("circle", { cx: 20, cy: 28, r: 2.3, fill: "#5FB236" }));
      svg.appendChild(svgEl("rect", { x: 25, y: 26.5, width: 38, height: 3, rx: 1.2, fill: textHi, opacity: 0.82 }));
      svg.appendChild(svgEl("rect", { x: 18, y: 35, width: 48, height: 2.4, rx: 1, fill: textMuted, opacity: 0.58 }));
      svg.appendChild(svgEl("rect", { x: 18, y: 42, width: 42, height: 2.4, rx: 1, fill: textMuted, opacity: 0.48 }));
      svg.appendChild(svgEl("rect", { x: 78, y: 22, width: 58, height: 35, rx: 3, fill: cardFill, stroke: "#E56EEE", "stroke-width": 1.1 }));
      svg.appendChild(svgEl("circle", { cx: 84, cy: 28, r: 2.3, fill: "#E56EEE" }));
      svg.appendChild(svgEl("rect", { x: 89, y: 26.5, width: 38, height: 3, rx: 1.2, fill: textHi, opacity: 0.82 }));
      svg.appendChild(svgEl("rect", { x: 82, y: 35, width: 48, height: 2.4, rx: 1, fill: textMuted, opacity: 0.58 }));
      svg.appendChild(svgEl("rect", { x: 82, y: 42, width: 40, height: 2.4, rx: 1, fill: textMuted, opacity: 0.48 }));
      const dotColors = ["#38bdf8", "#9933FF", "#5FB236", "#E56EEE", "#0D9488"];
      for (let i = 0; i < 5; i++) {
        svg.appendChild(svgEl("rect", { x: 18 + i * 24, y: 70, width: 18, height: 9, rx: 2, fill: i === 0 ? hubFill : cardFill, stroke: dotColors[i], "stroke-width": 1 }));
      }
    } else {
      // Research Flow (left-to-right pipeline)
      svg.appendChild(svgEl("rect", { x: 6, y: 5, width: 138, height: 11, rx: 3, fill: bannerFill, stroke: "#60a5fa", "stroke-width": 1 }));
      const cols = [
        [6, "#999999"], [42, "#2EA8E5"], [78, "#5FB236"], [114, "#E56EEE"],
      ];
      for (let i = 0; i < cols.length; i++) {
        const [x, c] = cols[i];
        svg.appendChild(svgEl("rect", { x, y: 22, width: 30, height: 41, rx: 3, fill: cardFill, stroke: c, "stroke-width": 1.2 }));
        svg.appendChild(svgEl("circle", { cx: x + 6, cy: 28, r: 2.3, fill: c }));
        svg.appendChild(svgEl("rect", { x: x + 10, y: 26.5, width: 16, height: 3, rx: 1, fill: textHi, opacity: 0.78 }));
        svg.appendChild(svgEl("rect", { x: x + 4, y: 35, width: 22, height: 2.4, rx: 1, fill: textMuted, opacity: 0.55 }));
        svg.appendChild(svgEl("rect", { x: x + 4, y: 42, width: 19, height: 2.4, rx: 1, fill: textMuted, opacity: 0.48 }));
        svg.appendChild(svgEl("rect", { x: x + 4, y: 49, width: 21, height: 2.4, rx: 1, fill: textMuted, opacity: 0.42 }));
        if (i < cols.length - 1) {
          const ax = x + 31;
          svg.appendChild(svgEl("line", { x1: ax, y1: 42, x2: ax + 9, y2: 42, stroke: "#38bdf8", "stroke-width": 1.4 }));
          svg.appendChild(svgEl("polygon", { points: `${ax + 10},42 ${ax + 6},39.5 ${ax + 6},44.5`, fill: "#38bdf8" }));
        }
      }
      svg.appendChild(svgEl("rect", { x: 6, y: 68, width: 138, height: 11, rx: 2.5, fill: synthFill, stroke: "#eab308", "stroke-width": 1 }));
    }
    return svg;
  }

  function initLayoutPreviewPopover(selLayout) {
    const field = el("tpt-layout-field");
    const pop = el("tpt-layout-popover");
    const eyeBtn = el("tpt-layout-preview-btn");
    if (!field || !pop) return;
    const batchRoot = el("tpt-batch-root");
    if (batchRoot && pop.parentNode !== batchRoot) {
      batchRoot.appendChild(pop);
    }

    const specs = [
      { key: "bento", name: "Scholarly Bento", desc: "Structured multi-column grid of color-coded cards. Best for fast scanning & balanced summaries." },
      { key: "radial", name: "Concept Hub", desc: "Central thesis node radiating spokes to evidence clusters. Best for theory & conceptual mapping." },
      { key: "flow", name: "Research Flow", desc: "Left-to-right pipeline (Context → Methods → Findings → Gaps). Best for empirical studies." },
      { key: "slides", name: "Seminar Slide Deck", desc: "Paginated 5-slide 16:9 committee PDF (Title & Thesis, Framework & Methods, Findings, Gaps, Why It Matters)." },
    ];

    let hideTimer = null;
    const hidePop = () => {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      pop.hidden = true;
    };

    const positionPopover = () => {
      const anchor = (eyeBtn || field).getBoundingClientRect();
      const vw = window.innerWidth || 920;
      const vh = window.innerHeight || 760;
      const maxW = Math.min(632, Math.max(280, vw - 24));
      pop.style.width = `${maxW}px`;
      const pw = pop.offsetWidth || maxW;
      const ph = pop.offsetHeight || 204;

      let left = Math.max(12, Math.min(vw - pw - 12, anchor.left - 80));
      let top = anchor.top - ph - 10;
      if (top < 12) {
        top = Math.min(vh - ph - 12, anchor.bottom + 8);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(Math.max(12, top))}px`;
    };

    const renderPopover = () => {
      const cur = getMenuValue(selLayout, "bento");
      while (pop.firstChild) pop.removeChild(pop.firstChild);
      const hdr = document.createElementNS(NS, "div");
      hdr.className = "tpt-layout-pop-title";
      const tSpan = document.createElementNS(NS, "span");
      tSpan.textContent = "Visual Book Diagram Layouts (click any style to select)";
      hdr.appendChild(tSpan);
      const xBtn = document.createElementNS(NS, "button");
      xBtn.type = "button";
      xBtn.className = "tpt-mini-btn";
      xBtn.textContent = "×";
      xBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        hidePop();
      });
      hdr.appendChild(xBtn);
      pop.appendChild(hdr);

      const grid = document.createElementNS(NS, "div");
      grid.className = "tpt-layout-pop-grid";
      for (const sp of specs) {
        const card = document.createElementNS(NS, "div");
        card.className = "tpt-layout-card" + (sp.key === cur ? " is-selected" : "");
        card.appendChild(buildLayoutSchematicSVG(sp.key));
        const nm = document.createElementNS(NS, "div");
        nm.className = "tpt-layout-card-name";
        nm.textContent = (sp.key === cur ? "✓ " : "") + sp.name;
        card.appendChild(nm);
        const ds = document.createElementNS(NS, "div");
        ds.className = "tpt-layout-card-desc";
        ds.textContent = sp.desc;
        card.appendChild(ds);
        card.addEventListener("click", () => {
          if (running) return;
          setMenuValue(selLayout, sp.key);
          renderPopover();
          hidePop();
        });
        grid.appendChild(card);
      }
      pop.appendChild(grid);
    };

    const showPop = () => {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
      renderPopover();
      pop.hidden = false;
      positionPopover();
    };
    const scheduleHide = () => {
      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        hidePop();
      }, 200);
    };

    if (eyeBtn) {
      eyeBtn.addEventListener("mouseenter", showPop);
      eyeBtn.addEventListener("mouseleave", scheduleHide);
      eyeBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (pop.hidden) showPop();
        else hidePop();
      });
    } else {
      field.addEventListener("mouseenter", showPop);
      field.addEventListener("mouseleave", scheduleHide);
    }
    pop.addEventListener("mouseenter", () => {
      if (hideTimer) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
    });
    pop.addEventListener("mouseleave", scheduleHide);
    if (selLayout) {
      selLayout.addEventListener("change", () => { if (!pop.hidden) { renderPopover(); positionPopover(); } });
    }
  }

  function setOverallProgress(pct) {
    const fill = el("tpt-batch-prog-fill");
    if (fill) {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
      fill.style.width = `${clamped}%`;
    }
  }

  function syncCompleteBadgeChime(kind = "ok") {
    const badge = el("tpt-batch-complete-badge");
    if (!badge) return;
    const on = Boolean(io && typeof io.focusChimeEnabled === "function" ? io.focusChimeEnabled() : false);
    const icon = on ? " 🔔" : " 🔕";
    badge.textContent = kind === "ok" ? `✅ COMPLETE${icon}` : `⚠️ FINISHED WITH ISSUES${icon}`;
    badge.title = on
      ? "Studio Focus Chime ON (plays warm WebAudio Rhodes chord when batches finish — click to mute)"
      : "Studio Focus Chime muted (click to enable warm WebAudio Rhodes chord on batch completion)";
  }

  function setCompletionVisual(kind, bannerText) {
    const panel = el("tpt-batch-progress-panel");
    const qCard = el("tpt-batch-queue-dropzone");
    const banner = el("tpt-batch-complete-banner");
    const aph = el("tpt-batch-milestone-aphorism");
    const txt = el("tpt-batch-complete-text");
    if (!panel) return;
    panel.classList.remove("is-complete-ok", "is-complete-warn");
    if (qCard) qCard.classList.remove("is-complete-ok", "is-complete-warn");
    if (!kind) {
      if (banner) {
        banner.hidden = true;
        banner.classList.remove("is-milestone-shimmer");
      }
      if (aph) aph.hidden = true;
      return;
    }
    const cls = kind === "ok" ? "is-complete-ok" : "is-complete-warn";
    panel.classList.add(cls);
    if (qCard) qCard.classList.add(cls);
    if (banner) banner.hidden = false;
    syncCompleteBadgeChime(kind);
    if (txt) txt.textContent = bannerText || "";
  }

  function triggerMilestoneBannerShimmer(aphorismText) {
    const banner = el("tpt-batch-complete-banner");
    const aph = el("tpt-batch-milestone-aphorism");
    if (!banner || !aphorismText) return;
    try {
      banner.querySelectorAll(".tpt-milestone-svg").forEach((n) => n.remove());
      const svg = svgEl("svg", { viewBox: "0 0 360 44", preserveAspectRatio: "none", class: "tpt-milestone-svg" });
      svg.appendChild(svgEl("path", { d: "M 12 32 L 78 12 L 154 28 L 236 10 L 312 26 L 348 14", class: "tpt-milestone-path" }));
      for (const [cx, cy] of [[12, 32], [78, 12], [154, 28], [236, 10], [312, 26], [348, 14]]) {
        svg.appendChild(svgEl("circle", { cx, cy, r: 2.4, class: "tpt-milestone-star" }));
      }
      banner.appendChild(svg);
      window.setTimeout(() => {
        try { svg.remove(); } catch (_) {}
      }, 2250);
      banner.classList.remove("is-milestone-shimmer");
      void banner.offsetWidth;
      banner.classList.add("is-milestone-shimmer");
    } catch (_) {}

    if (aph) {
      while (aph.firstChild) aph.removeChild(aph.firstChild);
      aph.hidden = false;
      const sp = document.createElementNS(NS, "span");
      sp.className = "tpt-milestone-aphorism-text";
      sp.textContent = `✦ ${aphorismText}`;
      aph.appendChild(sp);
      const dis = document.createElementNS(NS, "button");
      dis.type = "button";
      dis.className = "tpt-mini-btn";
      dis.textContent = "×";
      dis.title = "Dismiss milestone note";
      dis.addEventListener("click", () => {
        aph.hidden = true;
      });
      aph.appendChild(dis);
    }
  }

  function populateThemeMenu(optionsList, currentTheme) {
    const selTheme = el("tpt-batch-theme");
    if (!selTheme) return;
    const opts =
      Array.isArray(optionsList) && optionsList.length
        ? optionsList
        : [
            ["dark", "Dark"],
            ["light", "Light"],
          ];
    const prev = currentTheme || getMenuValue(selTheme, "dark");
    const valid = new Set(opts.map((pair) => pair[0]));
    const target = valid.has(prev) ? prev : "dark";
    if (typeof selTheme.setAvionicsOptions === "function") {
      selTheme.setAvionicsOptions(opts, target);
    } else {
      setMenuValue(selTheme, target);
    }
  }

  let activeObjectiveProfiles = [];

  function syncObjectivesCounter() {
    const objLbl = el("tpt-batch-obj-label");
    if (objLbl) {
      objLbl.textContent = `🎯 Research Objectives / Project Lenses (${selectedProfileIds.size}/${activeObjectiveProfiles.length} armed)`;
    }
    updatePreflightEstimate();
  }

  function renderObjectivesList(profiles, { autoSelectNew = false, prevIds = null } = {}) {
    const objWrap = el("tpt-batch-objectives");
    if (!objWrap) return;
    const list = (Array.isArray(profiles) ? profiles : []).filter((p) => p && !p.archived);
    activeObjectiveProfiles = list;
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
    syncObjectivesCounter();
    if (!list.length) {
      const hint = document.createElementNS(NS, "span");
      hint.className = "tpt-muted";
      hint.textContent = "None active — click “⚙️ Manage…” or “📚 Presets…” to add, restore, or import a framework.";
      objWrap.appendChild(hint);
      return;
    }
    for (const p of list) {
      const pid = String(p.id || "");
      const isArmed = selectedProfileIds.has(pid);
      const btn = document.createElementNS(NS, "button");
      btn.type = "button";
      btn.className = `tpt-chip${isArmed ? " is-armed" : ""}`;
      btn.setAttribute("aria-pressed", isArmed ? "true" : "false");
      btn.disabled = running;
      btn.style.setProperty("--tpt-obj-accent", p.color || "#FFD400");
      const led = document.createElementNS(NS, "span");
      led.className = "tpt-chip-led";
      btn.appendChild(led);
      const sw = document.createElementNS(NS, "span");
      const swColor = p.color || "#FFD400";
      sw.className = "tpt-swatch" + (isNearWhiteHex(swColor) ? " is-near-white" : "");
      sw.style.backgroundColor = swColor;
      btn.appendChild(sw);
      const metaBits = [];
      const lensCount = Array.isArray(p.lensEntries) ? p.lensEntries.length : (Array.isArray(p.lenses) ? p.lenses.length : 0);
      if (lensCount) metaBits.push(`${lensCount}L`);
      if (p.contextBrief) metaBits.push("primed");
      const txt = document.createElementNS(NS, "span");
      txt.textContent = `${p.name || p.id}${metaBits.length ? ` (${metaBits.join(", ")})` : ""}`;
      btn.appendChild(txt);
      btn.addEventListener("click", () => {
        if (running) return;
        const next = !selectedProfileIds.has(pid);
        if (next) selectedProfileIds.add(pid);
        else selectedProfileIds.delete(pid);
        btn.classList.toggle("is-armed", next);
        btn.setAttribute("aria-pressed", next ? "true" : "false");
        syncObjectivesCounter();
      });
      objWrap.appendChild(btn);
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

  function queueItemMetrics() {
    const hasNotes = rows.some((r) => r.target && r.target.kind === "note");
    const allNotes = rows.length > 0 && rows.every((r) => r.target && r.target.kind === "note");
    const noun = allNotes ? "note" : hasNotes ? "item" : "PDF";
    const plural = allNotes ? "notes" : hasNotes ? "items" : "PDFs";
    return { hasNotes, allNotes, noun, plural };
  }

  let showNoteStyleWhenPdfOnly = false;

  function renderNoteStyleSample() {
    const box = el("tpt-note-sample-box");
    const head = el("tpt-note-sample-head");
    const textEl = el("tpt-note-sample-text");
    if (!box || !head || !textEl) return;
    const { hasNotes } = queueItemMetrics();
    const styleRow = el("tpt-note-style-row");
    const toggleBar = el("tpt-note-style-toggle-bar");
    const toggleBtn = el("tpt-note-style-toggle-btn");
    const layeredField = el("tpt-note-layered-field");
    const deckLabel = el("tpt-outputs-deck-label");
    const showStyle = hasNotes || showNoteStyleWhenPdfOnly;
    if (toggleBar) toggleBar.hidden = hasNotes;
    if (toggleBtn) toggleBtn.textContent = showNoteStyleWhenPdfOnly ? "▾ Hide Note Defaults" : "▸ Configure Note Defaults";
    if (styleRow) styleRow.hidden = !showStyle;
    box.hidden = !showStyle;
    if (deckLabel) {
      deckLabel.textContent = hasNotes ? "Note Coding Style & Visual Outputs" : "Outputs & Visual Book Style";
    }
    const st = getMenuValue(el("tpt-batch-note-style"), "layered");
    const lm = getMenuValue(el("tpt-batch-note-layered"), "same-color");
    const den = getMenuValue(el("tpt-batch-note-density"), "balanced");
    if (layeredField) layeredField.hidden = st !== "layered";
    if (!showStyle) return;

    const activeSlots = ((io && io.taxonomy && io.taxonomy.slots) || []).filter((s) => s && s.enabled !== false);
    const slotA = activeSlots[0] || { num: 1, name: "Core Claim", hex: "#FFD400" };
    const slotB = activeSlots[3] || activeSlots[1] || { num: 4, name: "Methods & Evidence", hex: "#2EA8E5" };
    const slotC = activeSlots[2] || activeSlots[1] || { num: 3, name: "Gaps & Tension", hex: "#FF6666" };
    const hexRgba = (hex, a) => {
      const c = String(hex || "#FFD400").replace("#", "");
      if (c.length !== 6) return `rgba(255, 212, 0, ${a})`;
      return `rgba(${parseInt(c.slice(0, 2), 16)}, ${parseInt(c.slice(2, 4), 16)}, ${parseInt(c.slice(4, 6), 16)}, ${a})`;
    };

    const modeTag =
      st === "layered"
        ? lm === "cross-code"
          ? `✨ Layered · ⇄ Cross-Code · ${den}`
          : `✨ Layered · == Same-Color · ${den}`
        : `${st === "highlight" ? "🖍️ Highlights" : st === "text" ? "🎨 Text Color" : "🖊️ Underlines"} · ${den}`;
    head.textContent = `LIVE STYLE PREVIEW — ${modeTag.toUpperCase()}`;
    while (textEl.firstChild) textEl.removeChild(textEl.firstChild);

    const makeSpan = (parent, txt, slot, role) => {
      const sp = document.createElementNS(NS, "span");
      sp.className = "tpt-sample-span";
      sp.textContent = txt;
      const hx = slot.hex || "#FFD400";
      if (role === "hl" || role === "layered-base") {
        sp.classList.add("is-hl");
        sp.style.backgroundColor = hexRgba(hx, 0.28);
      } else if (role === "text") {
        sp.classList.add("is-text");
        sp.style.color = hx;
      } else if (role === "ul") {
        sp.classList.add("is-ul");
        sp.style.borderBottom = `2px solid ${hx}`;
      }
      sp.title = `${slot.name} (Slot ${slot.num})`;
      parent.appendChild(sp);
      return sp;
    };

    textEl.appendChild(document.createTextNode("In this study, "));
    if (st === "layered") {
      const wrap = makeSpan(textEl, "", slotA, "layered-base");
      wrap.appendChild(document.createTextNode("provenance cues "));
      makeSpan(
        wrap,
        lm === "cross-code" ? "shape empirical trust" : "shape authenticity judgments",
        lm === "cross-code" ? slotB : slotA,
        "ul"
      );
      wrap.appendChild(document.createTextNode(" across observers"));
    } else {
      makeSpan(textEl, "provenance cues shape authenticity judgments", slotA, st === "highlight" ? "hl" : st === "text" ? "text" : "ul");
    }

    if (den === "sparse") {
      textEl.appendChild(document.createTextNode(", while qualitative field studies remain under-explored."));
    } else if (den === "balanced") {
      textEl.appendChild(document.createTextNode(", while "));
      makeSpan(
        textEl,
        "qualitative field studies remain scarce",
        slotC,
        st === "highlight" || st === "layered" ? "hl" : st === "text" ? "text" : "ul"
      );
      textEl.appendChild(document.createTextNode(" across domains."));
    } else {
      textEl.appendChild(document.createTextNode(" ("));
      makeSpan(
        textEl,
        "N = 240, p < .01",
        slotB,
        st === "text" ? "text" : st === "underline" ? "ul" : "hl"
      );
      textEl.appendChild(document.createTextNode("), yet "));
      makeSpan(
        textEl,
        "longitudinal replication remains absent",
        slotC,
        st === "highlight" || st === "layered" ? "hl" : st === "text" ? "text" : "ul"
      );
      textEl.appendChild(document.createTextNode("."));
    }
  }

  function updateQueueHeader() {
    const countEl = el("tpt-batch-queue-count");
    const startBtn = el("tpt-batch-start");
    const resynthBtn = el("tpt-batch-resynth");
    const { allNotes, noun, plural } = queueItemMetrics();
    const mode = getMenuValue(el("tpt-batch-mode"), "highlights+summary");
    const isOffline = mode === "offline-visuals";
    const isResynth = mode === "resynthesize-objectives";
    const skipApplies = !isOffline && !isResynth;
    const skipTriaged = skipApplies && !!el("tpt-batch-skip-triaged")?.checked;
    const checked = rows.filter((r) => r.checked);
    const triagedSelected = checked.filter((r) => r.target.alreadyTriaged).length;
    const triagedPdfSelected = checked.filter((r) => r.target.alreadyTriaged && r.target.kind !== "note").length;
    const untriagedSelected = checked.length - triagedSelected;
    const effectiveNormalCount = skipTriaged ? untriagedSelected : checked.length;
    const fmtCount = (n) => `${n} ${n === 1 ? noun : plural}`;

    if (countEl) {
      const extra = isResynth
        ? " (reusing existing highlights — Pass 2 synthesis only)"
        : skipTriaged && triagedSelected > 0 && untriagedSelected === 0
        ? allNotes
          ? ` (all ${triagedSelected} already AI-coded — uncheck Skip or Clear Triage to re-run)`
          : ` (all ${triagedSelected} already triaged — click 🎯 Re-Synthesize below or uncheck Skip)`
        : skipTriaged && triagedSelected > 0
        ? ` (${untriagedSelected} untriaged · ${triagedSelected} triaged will be skipped)`
        : "";
      countEl.textContent = `Queue: ${checked.length} of ${rows.length} ${noun}(s) selected${extra}`;
    }

    if (!running) {
      if (isResynth && !allNotes) {
        if (resynthBtn) resynthBtn.hidden = true;
        if (startBtn) {
          startBtn.className = "tpt-primary tpt-resynth-primary";
          startBtn.textContent = `🎯 Re-Synthesize (${fmtCount(checked.length)})`;
          startBtn.disabled = checked.length === 0;
          startBtn.title = "Reuse existing verified highlights and re-run Pass 2 synthesis + Visual Books";
        }
      } else if (isOffline && !allNotes) {
        if (resynthBtn) resynthBtn.hidden = true;
        if (startBtn) {
          startBtn.className = "tpt-primary";
          startBtn.textContent = `🎨 Build Visuals (${fmtCount(checked.length)})`;
          startBtn.disabled = checked.length === 0;
          startBtn.title = "Build Visual Boards / PDFs directly from existing PDF annotations (zero AI)";
        }
      } else if (triagedPdfSelected > 0) {
        if (resynthBtn) {
          resynthBtn.hidden = false;
          resynthBtn.disabled = false;
          resynthBtn.textContent = `🎯 Re-Synthesize (${triagedPdfSelected} Triaged)`;
          resynthBtn.title = `Reuse existing verified highlights on the ${triagedPdfSelected} already-triaged PDF(s) and rebuild Summary Notes + Visual Books with your current Objectives & Model (no Pass 1 re-highlighting)`;
        }
        if (skipTriaged && effectiveNormalCount === 0) {
          if (resynthBtn) resynthBtn.className = "tpt-primary tpt-resynth-primary";
          if (startBtn) {
            startBtn.className = "";
            startBtn.textContent = "▶ Start Batch (0 untriaged)";
            startBtn.disabled = true;
            startBtn.title = `All selected ${plural} are already triaged. Click 🎯 Re-Synthesize to reuse highlights with updated Objectives/Model, or uncheck 'Skip already-triaged items' to re-run.`;
          }
        } else {
          if (resynthBtn) resynthBtn.className = "tpt-resynth-btn";
          if (startBtn) {
            startBtn.className = "tpt-primary";
            startBtn.textContent = skipTriaged
              ? `▶ Start Batch (${effectiveNormalCount} Untriaged)`
              : `▶ Start Batch (${fmtCount(checked.length)})`;
            startBtn.disabled = effectiveNormalCount === 0;
            startBtn.title = "";
          }
        }
      } else {
        if (resynthBtn) resynthBtn.hidden = true;
        if (startBtn) {
          startBtn.className = "tpt-primary";
          startBtn.textContent = allNotes
            ? `✨ Zing ${fmtCount(effectiveNormalCount)}`
            : `▶ Start Batch (${fmtCount(effectiveNormalCount)})`;
          startBtn.disabled = effectiveNormalCount === 0;
          startBtn.title = "";
        }
      }
    }

    const clearBtn = el("tpt-batch-clear-all");
    if (clearBtn && !running) {
      clearBtn.disabled = checked.length === 0;
    }
    const qDrop = el("tpt-batch-queue-dropzone");
    if (qDrop) {
      if (rows.length > 2) qDrop.classList.add("is-multi-queue");
      else qDrop.classList.remove("is-multi-queue");
    }
    renderNoteStyleSample();
    updatePreflightEstimate();
  }

  function updatePreflightEstimate() {
    const pfEl = el("tpt-batch-preflight");
    if (!pfEl || typeof io?.estimatePreflight !== "function") return;
    const mode = getMenuValue(el("tpt-batch-mode"), "highlights+summary");
    const isOffline = mode === "offline-visuals";
    const isResynth = mode === "resynthesize-objectives";
    const skipTriaged = !isOffline && !isResynth && !!el("tpt-batch-skip-triaged")?.checked;
    const checked = rows.filter((r) => r.checked);
    const active = skipTriaged ? checked.filter((r) => !r.target.alreadyTriaged) : checked;
    const pdfCount = active.filter((r) => r.target.kind !== "note").length;
    const noteCount = active.filter((r) => r.target.kind === "note").length;
    const prov = getMenuValue(el("tpt-batch-provider"), io.providerState?.provider || "gemini");
    const mod = getMenuValue(el("tpt-batch-model-sel"), io.providerState?.model || "");
    const delayMs = Number(getMenuValue(el("tpt-batch-delay"), "0") || 0);
    const est = io.estimatePreflight({
      itemCount: active.length,
      pdfCount,
      noteCount,
      pagesPerChunk: io.pagesPerChunk || 4,
      provider: prov,
      model: mod,
      isLocal: prov === "offline" || (prov === "openai" && Boolean(io.providerState?.isLocal)),
      delayMs,
      mode,
      activeProfileCount: selectedProfileIds ? selectedProfileIds.size : 0,
      wantVisuals: Boolean(el("tpt-batch-pdf")?.checked || el("tpt-batch-svg")?.checked),
    });
    pfEl.textContent = est.summaryText;
  }

  function setRowSparkbar(r, bySlot) {
    if (!r || !r.sparkEl) return;
    while (r.sparkEl.firstChild) r.sparkEl.removeChild(r.sparkEl.firstChild);
    const slotList = (io?.taxonomy && Array.isArray(io.taxonomy.slots) ? io.taxonomy.slots : []);
    const entries = [];
    let total = 0;
    for (const s of slotList) {
      const cnt = Number((bySlot && bySlot[String(s.num)]) || 0);
      if (cnt > 0) {
        entries.push({ name: s.name || `Slot ${s.num}`, hex: s.hex || "#FFD400", count: cnt });
        total += cnt;
      }
    }
    if (!total) {
      r.sparkEl.hidden = true;
      return;
    }
    r.sparkEl.hidden = false;
    r.sparkEl.title = `Taxonomy distribution (${total} total): ` + entries.map((e) => `${e.name}: ${e.count} (${Math.round((100 * e.count) / total)}%)`).join(" · ");
    for (const e of entries) {
      const seg = document.createElementNS(NS, "span");
      seg.className = "tpt-spark-seg";
      seg.style.width = `${Math.max(4, (100 * e.count) / total)}%`;
      seg.style.backgroundColor = e.hex;
      r.sparkEl.appendChild(seg);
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
      "tpt-batch-tier-tags",
      "tpt-batch-html-brief",
      "tpt-batch-defense-qa",
      "tpt-batch-refi-qda",
      "tpt-batch-note-style",
      "tpt-batch-note-layered",
      "tpt-batch-note-density",
      "tpt-batch-note-tips",
      "tpt-batch-note-layer-manual",
      "tpt-batch-obj-presets",
      "tpt-batch-obj-manage",
      "tpt-batch-add-items",
      "tpt-batch-clear-all",
      "tpt-batch-sel-all",
      "tpt-batch-sel-untriaged",
      "tpt-batch-sel-none",
    ];
    for (const id of ids) {
      const n = el(id);
      if (n) n.disabled = disabled;
    }
    for (const panelId of ["tpt-batch-scope", "tpt-batch-objectives-card", "tpt-batch-config"]) {
      const panel = el(panelId);
      if (panel) {
        panel.querySelectorAll("input[type='checkbox'], button").forEach((n) => {
          n.disabled = disabled;
        });
      }
    }
    const singlePrevBtn = el("tpt-batch-single-preview");
    if (singlePrevBtn) singlePrevBtn.disabled = disabled;
    for (const r of rows) {
      if (r.cbEl) r.cbEl.disabled = disabled;
      if (r.rmBtnEl) r.rmBtnEl.hidden = disabled;
    }
  }

  function syncModeUI() {
    const mode = getMenuValue(el("tpt-batch-mode"), "highlights+summary");
    const isOffline = mode === "offline-visuals";
    const isResynth = mode === "resynthesize-objectives";
    const isVisualsOnly = mode === "visuals" || isOffline;
    const isSummaryOnly = mode === "summary";

    const swWrap = el("tpt-batch-model-wrap");
    const modelPill = el("tpt-batch-model");
    const selModelNode = el("tpt-batch-model-sel");
    const fetchBtnNode = el("tpt-batch-fetch-models");
    const curProv = getMenuValue(el("tpt-batch-provider"), io?.providerState?.provider || "gemini");
    const isOfflineProv = curProv === "offline";
    if (swWrap) swWrap.hidden = isOffline;
    if (selModelNode) selModelNode.hidden = isOfflineProv;
    if (fetchBtnNode) fetchBtnNode.hidden = isOfflineProv;
    if (modelPill) {
      modelPill.hidden = !(isOffline || isOfflineProv);
      modelPill.textContent = isOffline
        ? "Offline · Zero AI ($0.00)"
        : "⚡ $0.00 Deterministic Offline · Zero Network";
    }
    const objCard = el("tpt-batch-objectives-card");
    if (objCard) {
      if (isOffline) objCard.classList.add("is-mode-muted");
      else objCard.classList.remove("is-mode-muted");
    }
    const visSub = el("tpt-visuals-subcard");
    const visHint = el("tpt-visuals-mode-hint");
    if (visSub) {
      if (isSummaryOnly) visSub.classList.add("is-mode-muted");
      else visSub.classList.remove("is-mode-muted");
    }
    if (visHint) {
      visHint.hidden = !isSummaryOnly;
      visHint.textContent = "Optional in Summary-Only";
    }
    const delivSub = el("tpt-deliverables-subcard");
    const delivHint = el("tpt-deliverables-mode-hint");
    if (delivSub) {
      if (isOffline) delivSub.classList.add("is-mode-muted");
      else delivSub.classList.remove("is-mode-muted");
    }
    if (delivHint) {
      delivHint.hidden = !isOffline;
      delivHint.textContent = "Visual Books only ($0.00)";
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
    const itemTitle = r.target.title || "Untitled PDF";
    const text = formatAuditDetails(itemTitle, r.auditInfo);
    if (io && typeof io.onShowAuditDetails === "function") {
      io.onShowAuditDetails(window, itemTitle, text, r.auditInfo);
      return;
    }
    const batchRoot = el("tpt-batch-root");
    const pgz = window.AporiaPipelineGuideZotero || null;
    if (!batchRoot) return;
    const existing = el("tpt-batch-audit-backdrop");
    if (existing) existing.remove();
    const backdrop = document.createElementNS(NS, "div");
    backdrop.setAttribute("id", "tpt-batch-audit-backdrop");
    backdrop.className = "tpt-audit-backdrop";
    const dlg = document.createElementNS(NS, "div");
    dlg.className = "tpt-audit-dialog";
    const head = document.createElementNS(NS, "div");
    head.className = "tpt-audit-dlg-head";
    const h3 = document.createElementNS(NS, "h3");
    h3.textContent = `SELF-AUDIT TELEMETRY — ${itemTitle}`;
    head.appendChild(h3);
    const xBtn = document.createElementNS(NS, "button");
    xBtn.type = "button";
    xBtn.className = "tpt-mini-btn";
    xBtn.textContent = "×";
    xBtn.addEventListener("click", () => backdrop.remove());
    head.appendChild(xBtn);
    dlg.appendChild(head);

    const hud = document.createElementNS(NS, "div");
    hud.className = "tpt-audit-hud";
    const gaugeWrap = document.createElementNS(NS, "div");
    gaugeWrap.className = "tpt-audit-gauge";
    const aud = r.auditInfo;
    const tot = (aud.verified || 0) + (aud.skipped || 0);
    const prec = aud.precisionPct != null ? Math.round(Number(aud.precisionPct)) : tot > 0 ? Math.round(((aud.verified || 0) / tot) * 100) : 100;
    if (pgz && typeof pgz.renderZoteroSemicircularGaugeSvg === "function" && typeof pgz.mountZoteroAvionicsSvg === "function") {
      const th = document.documentElement?.getAttribute("data-theme") === "light" ? "light" : "dark";
      pgz.mountZoteroAvionicsSvg(
        document,
        gaugeWrap,
        pgz.renderZoteroSemicircularGaugeSvg({ value: prec, max: 100, displayValue: `${prec}%`, subLabel: "PRECISION", theme: th, width: 110, height: 64 })
      );
    } else {
      gaugeWrap.textContent = `${prec}% PRECISION`;
    }
    hud.appendChild(gaugeWrap);

    const grid = document.createElementNS(NS, "div");
    grid.className = "tpt-audit-lcd-grid";
    const bodyCov = aud.bodyCovered ?? aud.coveredBodyPages ?? 0;
    const bodyPages = aud.bodyPages || 0;
    const covPct = Math.round(aud.bodyCoveragePct ?? aud.coveragePct ?? 0);
    const maxGap = aud.maxGap ?? aud.longestGapPages ?? 0;
    for (const [k, v] of [
      ["VERIFIED", String(aud.verified || 0)],
      ["SKIPPED", String(aud.skipped || 0)],
      ["BODY COVERAGE", bodyPages > 0 ? `${bodyCov}/${bodyPages} (${covPct}%)` : "n/a"],
      ["MAX GAP", `${maxGap}p`],
    ]) {
      const tile = document.createElementNS(NS, "div");
      tile.className = "tpt-audit-lcd-tile";
      const kEl = document.createElementNS(NS, "span");
      kEl.className = "tpt-audit-lcd-k";
      kEl.textContent = k;
      const vEl = document.createElementNS(NS, "strong");
      vEl.className = "tpt-audit-lcd-v";
      vEl.textContent = v;
      tile.append(kEl, vEl);
      grid.appendChild(tile);
    }
    hud.appendChild(grid);
    dlg.appendChild(hud);

    const pre = document.createElementNS(NS, "div");
    pre.className = "tpt-audit-flags-well";
    pre.textContent = text;
    dlg.appendChild(pre);

    const foot = document.createElementNS(NS, "div");
    foot.className = "tpt-audit-dlg-foot";
    const closeBtn = document.createElementNS(NS, "button");
    closeBtn.type = "button";
    closeBtn.className = "tpt-mini-btn";
    closeBtn.textContent = "Close";
    closeBtn.addEventListener("click", () => backdrop.remove());
    foot.appendChild(closeBtn);
    dlg.appendChild(foot);
    backdrop.appendChild(dlg);
    backdrop.addEventListener("click", (ev) => { if (ev.target === backdrop) backdrop.remove(); });
    batchRoot.appendChild(backdrop);
  }

  function setRowAuditBadge(r, audit) {
    r.auditInfo = audit || null;
    if (!r.auditBtnEl) return;
    if (!audit) {
      r.auditBtnEl.hidden = true;
      return;
    }
    const healthy = isAuditHealthy(audit);
    r.auditBtnEl.hidden = false;
    r.auditBtnEl.textContent = audit.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks");
    r.auditBtnEl.className = "tpt-mini-btn " + (healthy ? "tpt-audit-ok" : "tpt-audit-warn");
    r.auditBtnEl.title = formatAuditDetails(r.target.title || "PDF", audit);
  }

  function setRowTierBadge(r, tier) {
    if (!r || !r.tierBadgeEl) return;
    if (!tier || !tier.tier) {
      r.tierBadgeEl.hidden = true;
      return;
    }
    r.tierBadgeEl.hidden = false;
    r.tierBadgeEl.textContent = tier.tier === 1 ? "🔥 T1" : tier.tier === 2 ? "⚡ T2" : "💤 T3";
    r.tierBadgeEl.className = `tpt-tier-pill is-t${tier.tier}`;
    r.tierBadgeEl.title = `${tier.label} — ${tier.rationale || ""}`;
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
    if (r.progFillEl && pct != null) {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      r.progFillEl.style.width = `${clamped}%`;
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
    setWinTitle(`[⏸ Paused · ${completed}/${total}] Taxonomy Triage — Batch Queue`);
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
    const writeReadingTierTags = !!el("tpt-batch-tier-tags")?.checked;
    const attachHtmlBrief = !!el("tpt-batch-html-brief")?.checked;
    const attachDefenseQA = !!el("tpt-batch-defense-qa")?.checked;
    const exportRefiQda = !!el("tpt-batch-refi-qda")?.checked;
    const noteStyle = getMenuValue(el("tpt-batch-note-style"), "layered");
    const noteLayeredMode = getMenuValue(el("tpt-batch-note-layered"), "same-color");
    const noteDensity = getMenuValue(el("tpt-batch-note-density"), "balanced");
    const noteIncludeTooltips = el("tpt-batch-note-tips")?.checked !== false;
    const notePermitLayering = Boolean(el("tpt-batch-note-layer-manual")?.checked);
    const slots = [...selectedSlots];
    const profileIds = [...selectedProfileIds];

    if (mode !== "offline-visuals" && typeof io.validateLlm === "function") {
      const errMsg = io.validateLlm();
      if (errMsg) {
        el("tpt-batch-progress-panel")?.classList?.remove("is-idle-compact");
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

    el("tpt-batch-progress-panel")?.classList?.remove("is-idle-compact");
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

    setCompletionVisual(null, "");
    setControlsDisabled(true);
    const btnStart = el("tpt-batch-start");
    const btnResynth = el("tpt-batch-resynth");
    const btnPause = el("tpt-batch-pause");
    const btnStop = el("tpt-batch-stop");
    const btnRetry = el("tpt-batch-retry");
    const btnExportReport = el("tpt-batch-export-report");
    if (btnStart) btnStart.disabled = true;
    if (btnResynth) btnResynth.disabled = true;
    if (btnPause) {
      btnPause.hidden = false;
      btnPause.textContent = "⏸ Pause";
    }
    if (btnStop) btnStop.hidden = false;
    if (btnRetry) btnRetry.hidden = true;
    if (btnExportReport) btnExportReport.hidden = true;
    const btnExpMatrix = el("tpt-batch-export-matrix");
    const btnExpPrisma = el("tpt-batch-export-prisma");
    const btnExpNlm = el("tpt-batch-export-notebooklm");
    const btnExpHtmlBrief = el("tpt-batch-export-html-brief");
    const btnExpQaMd = el("tpt-batch-export-qa-md");
    const btnExpQaTsv = el("tpt-batch-export-qa-tsv");
    const btnExpQaApkg = el("tpt-batch-export-qa-apkg");
    const btnExpQdpx = el("tpt-batch-export-qdpx");
    const btnExpExcerptsCsv = el("tpt-batch-export-excerpts-csv");
    if (btnExpMatrix) btnExpMatrix.hidden = true;
    if (btnExpPrisma) btnExpPrisma.hidden = true;
    if (btnExpNlm) btnExpNlm.hidden = true;
    if (btnExpHtmlBrief) btnExpHtmlBrief.hidden = true;
    if (btnExpQaMd) btnExpQaMd.hidden = true;
    if (btnExpQaTsv) btnExpQaTsv.hidden = true;
    if (btnExpQaApkg) btnExpQaApkg.hidden = true;
    if (btnExpQdpx) btnExpQdpx.hidden = true;
    if (btnExpExcerptsCsv) btnExpExcerptsCsv.hidden = true;
    setOverallProgress(0);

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
        setWinTitle(`[${idxLabel} · ${basePct}%] Taxonomy Triage — Batch Queue`);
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
            title: r.target.title || (r.target.kind === "note" ? "Untitled Note" : "Untitled PDF"),
            kind: r.target.kind === "note" ? "note" : "pdf",
            status: "skipped",
            error: "Already triaged",
            pagesScanned: 0,
            verified: 0,
            skipped: 0,
            bySlot: {},
            slotCounts: {},
          });
          updateTotalsUI();
          setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
          continue;
        }

        setRowState(r, "running", "🔄 Starting…", r.target.kind === "note" ? "Reading Zotero note…" : "Opening PDF…", 5);
        r.lastStage = "starting";
        r.errorInfo = null;

        try {
          const res = await io.processItem(r.target, {
            mode,
            slots,
            attachPdf: effPdf,
            attachSvg: effSvg,
            attachHtmlBrief,
            attachDefenseQA,
            exportRefiQda,
            layout,
            theme,
            includeVisualTaxonomyKey,
            includeVisualObjectiveBrief,
            writeReadingTierTags,
            noteStyle,
            noteLayeredMode,
            noteDensity,
            noteIncludeTooltips,
            notePermitLayering,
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
              setOverallProgress(overallPct);
              setWinTitle(`[${idxLabel} · ${overallPct}%] Taxonomy Triage — Batch Queue`);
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
              title: r.target.title || (r.target.kind === "note" ? "Untitled Note" : "Untitled PDF"),
              kind: r.target.kind === "note" ? "note" : "pdf",
              status: "skipped",
              error: res.reason || "Skipped",
              pagesScanned: 0,
              verified: 0,
              skipped: 0,
              bySlot: {},
              slotCounts: {},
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
            if (res?.htmlBriefAttachmentKey) {
              totals.visuals++;
              visCount++;
            }
            if (res?.qaMdAttachmentKey) {
              totals.visuals++;
              visCount++;
            }
            if (res?.qaTsvAttachmentKey) {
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
            if (res && res.tier) setRowTierBadge(r, res.tier);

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
            if (res?.htmlBriefAttachmentKey) bits.push("HTML");
            if (res?.qaMdAttachmentKey || res?.qaTsvAttachmentKey) bits.push("Q&A");
            if (res?.synthesisError) bits.push("synth note");
            setRowState(r, "done", "✅ Done", bits.join(" · ") || "Completed", 100);
            const itemSlots = res?.bySlot || res?.slotCounts || {};
            setRowSparkbar(r, itemSlots);
            reportItems.push({
              title: r.target.title || (r.target.kind === "note" ? "Untitled Note" : "Untitled PDF"),
              citekey: res?.citekey || "",
              year: res?.year || "",
              citation: res?.citation || "",
              kind: r.target.kind === "note" ? "note" : "pdf",
              status: "done",
              pagesScanned: Number(res?.pagesScanned || 0),
              verified: itemVerified,
              skipped: itemSkipped,
              createdAnnotations: createdHl,
              noteCreated: noteMade,
              visualsCreated: visCount,
              bySlot: itemSlots,
              slotCounts: itemSlots,
              audit: res?.audit || null,
              tier: res?.tier || null,
              plan: res?.plan || null,
              sourceText: res?.sourceText || "",
              provenanceUri: res?.provenanceUri || "",
              synthesis: res?.synthesis || null,
              visualBookSvg: res?.visualBookSvg || "",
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
        setOverallProgress(Math.round(((i + 1) / queue.length) * 100));
        if (typeof io.onSaveCheckpoint === "function") {
          const remKeys = queue
            .slice(i + 1)
            .map((x) => x.target?.att?.key || x.target?.attKey || x.target?.note?.key || x.target?.noteKey || "")
            .filter(Boolean);
          io.onSaveCheckpoint(
            remKeys.length
              ? {
                  scope: String(io.title || "Batch Triage"),
                  mode,
                  updatedAt: new Date().toISOString(),
                  remainingKeys: remKeys,
                }
              : null
          );
        }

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
      if (!cancelled && failedCount === 0 && typeof io.onSaveCheckpoint === "function") {
        io.onSaveCheckpoint(null);
      }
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
        includePrismaScorecard: true,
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
      const doneCount = reportItems.filter((it) => it.status === "done").length;
      if (btnExportReport && processedCount > 0) {
        btnExportReport.hidden = false;
      }
      if (btnExpMatrix && doneCount > 0) btnExpMatrix.hidden = false;
      if (btnExpPrisma && processedCount > 0) btnExpPrisma.hidden = false;
      if (btnExpNlm && doneCount > 0) btnExpNlm.hidden = false;
      if (btnExpHtmlBrief && doneCount > 0) btnExpHtmlBrief.hidden = false;
      if (btnExpQaMd && doneCount > 0) btnExpQaMd.hidden = false;
      if (btnExpQaTsv && doneCount > 0) btnExpQaTsv.hidden = false;
      if (btnExpQaApkg && doneCount > 0) btnExpQaApkg.hidden = false;
      if (btnExpQdpx && doneCount > 0) btnExpQdpx.hidden = false;
      if (btnExpExcerptsCsv && doneCount > 0) btnExpExcerptsCsv.hidden = false;

      if (exportRefiQda && !cancelled && doneCount > 0 && typeof io.onExportRefiQdaBundle === "function") {
        try {
          await io.onExportRefiQdaBundle(window, lastReportData);
        } catch (_) {}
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
        ? `[Stopped · ${totals.done}/${totals.total}] Taxonomy Triage — Batch Queue`
        : `[Done · ${totals.done}/${totals.total}] Taxonomy Triage — Batch Queue`;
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
      if (!cancelled && processedCount > 0) {
        const { noun, plural } = queueItemMetrics();
        if (totals.errors === 0) {
          const hlPart =
            mode === "resynthesize-objectives"
              ? `${totalVerified} highlights reused`
              : `${totals.highlights} highlights`;
          setCompletionVisual(
            "ok",
            `${totals.done}/${totals.total} ${totals.total === 1 ? noun : plural} finished · ${hlPart} · ${totals.notes} note${totals.notes === 1 ? "" : "s"} · ${totals.visuals} visual${totals.visuals === 1 ? "" : "s"}`
          );
        } else {
          setCompletionVisual(
            "warn",
            `${totals.done - totals.errors}/${totals.total} succeeded · ${totals.errors} error${totals.errors === 1 ? "" : "s"} (click Details… on red rows)`
          );
        }
        if (doneCount > 0 && typeof io.onRecordMilestone === "function") {
          const ms = io.onRecordMilestone(doneCount);
          if (ms && ms.aphorism) {
            triggerMilestoneBannerShimmer(ms.aphorism);
          }
        }
        if (typeof io.onPlayFocusChime === "function") {
          io.onPlayFocusChime(window);
        }
      }
      io.summary = Object.assign({ cancelled, reportNote: savedReportNoteInfo }, totals);
    }
  }

  function init() {
    io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const pgz = window.AporiaPipelineGuideZotero || null;
    const batchRootEl = el("tpt-batch-root");
    const applyBatchTheme = (nextTheme) => {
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
      if (batchRootEl) batchRootEl.setAttribute("data-theme", th);
    };
    applyBatchTheme();
    const unwatchBatchTheme =
      pgz && typeof pgz.bindZoteroThemeWatcher === "function"
        ? pgz.bindZoteroThemeWatcher(document, (th) => applyBatchTheme(th), null, { persistent: true })
        : null;

    const createBatchRocker = (opts) => {
      if (pgz && typeof pgz.createZoteroAvionicsRocker === "function") {
        return pgz.createZoteroAvionicsRocker(document, opts);
      }
      let isOn = Boolean(opts.checked);
      const btn = document.createElementNS(NS, "button");
      btn.type = "button";
      btn.className = "aa-rocker-switch is-compact" + (isOn ? " is-on" : "");
      if (opts.id) btn.setAttribute("id", opts.id);
      if (opts.title) btn.setAttribute("title", opts.title);
      btn.setAttribute("aria-pressed", isOn ? "true" : "false");
      btn.textContent = opts.label || "";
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
      });
      Object.defineProperty(btn, "checked", {
        configurable: true,
        get() { return isOn; },
        set(v) { isOn = Boolean(v); sync(); },
      });
      return btn;
    };
    for (const slot of Array.from(document.querySelectorAll(".tpt-rocker-slot"))) {
      const btn = createBatchRocker({
        id: slot.getAttribute("data-id") || undefined,
        label: slot.getAttribute("data-label") || "",
        title: slot.getAttribute("title") || "",
        checked: slot.getAttribute("data-checked") === "true",
        compact: true,
      });
      if (btn && slot.parentNode) slot.parentNode.replaceChild(btn, slot);
    }
    if (pgz && typeof pgz.mountZoteroAvionicsSlots === "function") {
      pgz.mountZoteroAvionicsSlots(document, batchRootEl || document);
    }

    const targets = Array.isArray(io.targets) ? io.targets : [];
    const taxonomy = io.taxonomy || { slots: [] };
    const vbOpts = io.visualOpts || {};
    const profiles = Array.isArray(io.researchProfiles) ? io.researchProfiles : [];

    const stripEmoji = (s) => String(s || "").replace(/^[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\u200D]+\s*/u, "").trim();
    const heading = el("tpt-batch-heading");
    const subtitle = el("tpt-batch-subtitle");
    const rawPassedTitle = stripEmoji(io.title || "");
    const isOfflineMode = io.modeHint === "offline-visuals";
    const conciseHeading = isOfflineMode
      ? "Offline Visual Boards"
      : targets.length > 1
      ? "Batch Taxonomy Triage"
      : "Taxonomy Triage";
    if (heading) heading.textContent = conciseHeading;
    if (subtitle) {
      const scopePrefix = rawPassedTitle && rawPassedTitle.toLowerCase() !== conciseHeading.toLowerCase()
        ? `${rawPassedTitle} · `
        : "";
      subtitle.textContent =
        io.subtitle ||
        `${scopePrefix}Sequential verbatim verification, self-audit, retry backoff & zero tab pileup.`;
    }
    setWinTitle(io.title ? `${io.title} — Taxonomy Triage` : "Taxonomy Triage — Batch Queue");

    // Live Provider & Model Switcher (auto-fetches local Ollama models so only installed models appear)
    const selProv = el("tpt-batch-provider");
    const selModel = el("tpt-batch-model-sel");
    const btnFetchModels = el("tpt-batch-fetch-models");
    const selDelay = el("tpt-batch-delay");
    if (io.providerState) populateModelMenu(io.providerState);

    const fetchAndPopulateModels = async ({ silent = false } = {}) => {
      if (running || typeof io.onFetchModels !== "function") return;
      const stLine = el("tpt-batch-status-line");
      if (btnFetchModels) btnFetchModels.disabled = true;
      if (!silent && stLine) stLine.textContent = "Fetching live models from active provider…";
      try {
        const list = await io.onFetchModels();
        const prov = (io.providerState && io.providerState.provider) || getMenuValue(selProv, "gemini");
        fetchedModelsByProvider[prov] = Array.isArray(list) ? list : [];
        populateModelMenu(io.providerState || { provider: prov, model: getMenuValue(selModel, "") });
        const isLocal = Boolean(io.providerState && io.providerState.isLocal);
        if (!silent && stLine) {
          if (isLocal && fetchedModelsByProvider[prov].length <= 1) {
            stLine.textContent = `Found ${fetchedModelsByProvider[prov].length} local model(s). Local Ollama only lists models pulled on this machine — run "ollama pull <model>" in terminal to add more.`;
          } else {
            stLine.textContent = `Loaded ${fetchedModelsByProvider[prov].length} live model(s) for ${prov}.`;
          }
        }
      } catch (e) {
        if (!silent && stLine) stLine.textContent = `Fetch models failed: ${e.message || e}`;
      } finally {
        if (btnFetchModels) btnFetchModels.disabled = false;
      }
    };

    if (io.providerState && io.providerState.provider === "openai" && io.providerState.isLocal) {
      fetchAndPopulateModels({ silent: true });
    }

    if (selProv && typeof io.onSwitchProviderModel === "function") {
      const onProvChange = () => {
        if (running) return;
        const nextProv = getMenuValue(selProv, "gemini");
        const st = io.onSwitchProviderModel({ provider: nextProv });
        populateModelMenu(st);
        if (selDelay) setMenuValue(selDelay, st.provider === "offline" || st.isLocal ? "0" : "2000");
        syncModeUI();
        updateQueueHeader();
        const stLine = el("tpt-batch-status-line");
        if (stLine) {
          stLine.textContent =
            st.provider === "offline"
              ? "Switched active engine to ⚡ $0.00 Deterministic Offline (zero network)."
              : `Switched active provider to ${st.provider} · ${st.model}.`;
        }
        if (st.provider === "openai" && st.isLocal) {
          fetchAndPopulateModels({ silent: true });
        }
      };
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
      selModel.addEventListener("change", onModelChange);
    }
    if (btnFetchModels && typeof io.onFetchModels === "function") {
      btnFetchModels.addEventListener("click", () => {
        fetchAndPopulateModels({ silent: false });
      });
    }

    const btnQuickStart = el("tpt-batch-quickstart");
    if (btnQuickStart && typeof io.onShowQuickStart === "function") {
      btnQuickStart.addEventListener("click", () => io.onShowQuickStart(window));
    }

    const triggerUnlockInBatch = () => {
      if (typeof io.onUnlockAtelier !== "function") return;
      const nextOpts = io.onUnlockAtelier(window);
      io.themeOptions = nextOpts;
      populateThemeMenu(nextOpts, getMenuValue(el("tpt-batch-theme"), "dark"));
      const root = el("tpt-batch-root");
      if (root) {
        root.classList.remove("is-prismatic-shimmer");
        void root.offsetWidth;
        root.classList.add("is-prismatic-shimmer");
        window.setTimeout(() => root.classList.remove("is-prismatic-shimmer"), 1550);
      }
      const stLine = el("tpt-batch-status-line");
      if (stLine) {
        stLine.textContent = "✨ Epoché! Unlocked 4 Atelier Collector Visual Book Themes (Cyanotype · Parchment · Bauhaus · Synthwave).";
      }
    };

    const btnSparkle = el("tpt-batch-sparkle");
    const btnCC = el("tpt-batch-command-center");
    if (btnCC && typeof io.onOpenCommandCenter === "function") {
      btnCC.addEventListener("click", () => io.onOpenCommandCenter(window, "objectives"));
    }
    const btnAa = el("tpt-batch-aa-seal") || el("tpt-batch-aa-mark");
    if (btnAa) {
      btnAa.addEventListener("click", () => {
        if (typeof io.onOpenCommandCenter === "function") io.onOpenCommandCenter(window, "objectives");
        else window.opener?.Zotero?.TaxonomyTriage?.api?.openCommandCenterWindow?.("objectives");
      });
    }
    const brandLeft = document.querySelector(".tpt-batch-brand-left");
    const brandRight = el("tpt-batch-brand-right") || document.querySelector(".tpt-batch-brand-right");
    if (typeof window.AporiaPipelineGuideZotero !== "undefined") {
      if (typeof window.AporiaPipelineGuideZotero.recordZoteroWorkspaceNav === "function") {
        window.AporiaPipelineGuideZotero.recordZoteroWorkspaceNav(document, "batch-triage", () => {
          try { window.focus(); } catch (_) {}
        });
      }
      const bTitle = brandLeft && brandLeft.querySelector("h1, h2");
      if (bTitle && typeof window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill === "function") {
        window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill(document, bTitle, "l2", {
          compact: true,
          tone: "triage",
          selfTarget: "taxonomy-triage",
          showWorkspaceRow: true,
        });
      } else if (brandLeft && typeof window.AporiaPipelineGuideZotero.appendStagePill === "function") {
        window.AporiaPipelineGuideZotero.appendStagePill(document, brandLeft, "l2");
      }
      if (brandRight && btnAa) {
        const anchorBtn = btnQuickStart && btnQuickStart.parentNode === brandRight ? btnQuickStart : btnAa;
        if (typeof window.AporiaPipelineGuideZotero.createBetaBadge === "function") {
          brandRight.insertBefore(
            window.AporiaPipelineGuideZotero.createBetaBadge(document, {
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Taxonomy Triage Batch Workspace (Zotero)",
            }),
            anchorBtn
          );
        }
        if (typeof window.AporiaPipelineGuideZotero.createCaptureCartButton === "function") {
          brandRight.insertBefore(
            window.AporiaPipelineGuideZotero.createCaptureCartButton(document, {
              compact: true,
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Taxonomy Triage Batch Workspace (Zotero)",
            }),
            anchorBtn
          );
        }
        if (typeof window.AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
          brandRight.insertBefore(
            window.AporiaPipelineGuideZotero.createDoctorIconButton(document, {
              compact: true,
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Taxonomy Triage Batch Workspace (Zotero)",
              getContext: () => ({ queueLength: rows.length }),
            }),
            anchorBtn
          );
        }
        if (typeof window.AporiaPipelineGuideZotero.bindF4DoctorShortcut === "function") {
          window.AporiaPipelineGuideZotero.bindF4DoctorShortcut(window, document, {
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName: "Taxonomy Triage Batch Workspace (Zotero)",
          });
        }
      }
    }

    const selStudyPack = el("tpt-batch-study-pack");
    let availableStudyPacks = [];
    const populateStudyPackMenu = () => {
      if (!selStudyPack || typeof io.getUnifiedStudyPacks !== "function") return;
      availableStudyPacks = io.getUnifiedStudyPacks() || [];
      const curId = typeof io.getActiveStudyPackId === "function" ? String(io.getActiveStudyPackId() || "") : "";
      const opts = [{ value: "", label: "📦 Study Pack…" }];
      for (const p of availableStudyPacks) {
        opts.push({
          value: p.id,
          label: `${p.icon || "📦"} ${p.name}${p.builtIn ? " (Preset)" : ""}`,
        });
      }
      const targetVal = curId && availableStudyPacks.some((p) => p.id === curId) ? curId : "";
      if (typeof selStudyPack.setAvionicsOptions === "function") {
        selStudyPack.setAvionicsOptions(opts, targetVal);
      } else {
        setMenuValue(selStudyPack, targetVal);
      }
    };
    populateStudyPackMenu();
    if (btnSparkle) {
      btnSparkle.addEventListener("click", () => {
        const now = Date.now();
        sparkleTaps = sparkleTaps.filter((t) => now - t <= 2200);
        sparkleTaps.push(now);
        if (sparkleTaps.length >= 5) {
          sparkleTaps = [];
          triggerUnlockInBatch();
        }
      });
    }

    window.addEventListener("keydown", (ev) => {
      if (ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && String(ev.key || "").toUpperCase() === "E") {
        triggerUnlockInBatch();
      }
    });

    const completeBadge = el("tpt-batch-complete-badge");
    if (completeBadge && typeof io.onToggleFocusChime === "function") {
      completeBadge.addEventListener("click", () => {
        const nowOn = io.onToggleFocusChime(window);
        const panel = el("tpt-batch-progress-panel");
        const isWarn = panel && panel.classList.contains("is-complete-warn");
        syncCompleteBadgeChime(isWarn ? "warn" : "ok");
        const stLine = el("tpt-batch-status-line");
        if (stLine) {
          stLine.textContent = nowOn
            ? "🔔 Studio Focus Chime enabled for batch completion."
            : "🔕 Studio Focus Chime muted.";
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
    populateThemeMenu(io.themeOptions, vbOpts.theme || "dark");
    if (chkVisKey) chkVisKey.checked = Boolean(vbOpts.includeTaxonomyKey);
    if (chkVisBrief) chkVisBrief.checked = Boolean(vbOpts.includeObjectiveBrief);
    if (chkSaveReport) chkSaveReport.checked = io.saveReportNoteDefault !== false;
    const chkTierTags = el("tpt-batch-tier-tags");
    if (chkTierTags) chkTierTags.checked = Boolean(io.writeReadingTierTagsDefault);
    const chkHtmlBrief = el("tpt-batch-html-brief");
    if (chkHtmlBrief) chkHtmlBrief.checked = Boolean(vbOpts.htmlBriefDefault);
    const chkDefenseQA = el("tpt-batch-defense-qa");
    if (chkDefenseQA) chkDefenseQA.checked = Boolean(vbOpts.defenseQADefault);
    const chkRefiQda = el("tpt-batch-refi-qda");
    if (chkRefiQda) chkRefiQda.checked = Boolean(vbOpts.refiQdaDefault);

    const noteOpts = io.noteOpts || {};
    const selNoteStyle = el("tpt-batch-note-style");
    const selNoteLayered = el("tpt-batch-note-layered");
    const selNoteDensity = el("tpt-batch-note-density");
    const chkNoteTips = el("tpt-batch-note-tips");
    const chkNoteLayerMan = el("tpt-batch-note-layer-manual");
    if (selNoteStyle && noteOpts.style) setMenuValue(selNoteStyle, noteOpts.style);
    if (selNoteLayered && noteOpts.layeredMode) setMenuValue(selNoteLayered, noteOpts.layeredMode);
    if (selNoteDensity && noteOpts.density) setMenuValue(selNoteDensity, noteOpts.density);
    if (chkNoteTips) chkNoteTips.checked = noteOpts.includeTooltips !== false;
    if (chkNoteLayerMan) chkNoteLayerMan.checked = Boolean(noteOpts.permitLayering);
    for (const menuEl of [selNoteStyle, selNoteLayered, selNoteDensity]) {
      if (menuEl) {
        menuEl.addEventListener("change", renderNoteStyleSample);
      }
    }

    // Active Taxonomy Category Toggle Pills (checkbox-free glowing swatch pills) + Live Palette Sync Badge
    let allSlots = taxonomy.slots || [];
    selectedSlots = new Set(allSlots.filter((s) => s.enabled !== false).map((s) => String(s.num)));
    const slotsWrap = el("tpt-batch-slots");
    const slotsLbl = el("tpt-batch-slots-label");
    const btnSlotAll = el("tpt-slots-all");
    const btnSlotNone = el("tpt-slots-none");
    const syncBadgeEl = el("tpt-batch-sync-badge");
    const syncNowBtn = el("tpt-batch-sync-now");
    const slotPillRefs = [];
    const syncSlotPills = () => {
      if (slotsLbl) slotsLbl.textContent = `Active Taxonomy Categories (${selectedSlots.size}/${allSlots.length}):`;
      for (const { num, btn } of slotPillRefs) {
        const active = selectedSlots.has(num);
        btn.classList.toggle("is-active", active);
        btn.classList.toggle("is-muted", !active);
        btn.setAttribute("aria-pressed", String(active));
      }
    };
    const renderSlotsPillsFromTax = (taxObj) => {
      allSlots = (taxObj && taxObj.slots ? taxObj.slots : []).slice();
      if (!slotsWrap) return;
      while (slotsWrap.firstChild) slotsWrap.removeChild(slotsWrap.firstChild);
      slotPillRefs.length = 0;
      for (const s of allSlots) {
        const num = String(s.num);
        const hex = s.hex || "#FFD400";
        const nearW = isNearWhiteHex(hex);
        const btn = document.createElementNS(NS, "button");
        btn.type = "button";
        btn.className = "tpt-cat-pill" + (nearW ? " is-near-white" : "");
        btn.style.borderColor = hex;
        btn.title = `${s.name || `Slot ${num}`}${s.label ? ` — ${s.label}` : ""} (click to include/exclude)`;
        const dot = document.createElementNS(NS, "span");
        dot.className = "tpt-cat-dot" + (nearW ? " is-near-white" : "");
        dot.style.setProperty("--tpt-dot-color", hex);
        btn.appendChild(dot);
        const txt = document.createElementNS(NS, "span");
        txt.textContent = s.name || `Slot ${num}`;
        btn.appendChild(txt);
        btn.addEventListener("click", () => {
          if (running) return;
          if (selectedSlots.has(num)) selectedSlots.delete(num);
          else selectedSlots.add(num);
          syncSlotPills();
        });
        slotsWrap.appendChild(btn);
        slotPillRefs.push({ num, btn });
      }
      syncSlotPills();
    };
    const refreshSyncBadge = () => {
      if (!syncBadgeEl || typeof io.getPaletteSyncStatus !== "function") return;
      const sync = io.getPaletteSyncStatus();
      syncBadgeEl.hidden = false;
      syncBadgeEl.textContent = sync.badgeText;
      syncBadgeEl.className = `tpt-sync-badge is-${sync.status}`;
      syncBadgeEl.title =
        sync.diffs && sync.diffs.length
          ? sync.diffs.map((d) => `Slot ${d.num}: ${d.localHex} (${d.localName}) vs Note-Taker ${d.ntHex} (${d.ntName})`).join("\n")
          : sync.badgeText;
      if (syncNowBtn) syncNowBtn.hidden = sync.status !== "drifted";
    };
    if (syncNowBtn && typeof io.onSyncPaletteFromNoteTaker === "function") {
      syncNowBtn.addEventListener("click", () => {
        if (running) return;
        const nextTax = io.onSyncPaletteFromNoteTaker();
        if (nextTax) {
          io.taxonomy = nextTax;
          renderSlotsPillsFromTax(nextTax);
          refreshSyncBadge();
          renderNoteStyleSample();
        }
      });
    }
    if (slotsWrap) {
      renderSlotsPillsFromTax(taxonomy);
      refreshSyncBadge();
      if (btnSlotAll) {
        btnSlotAll.addEventListener("click", () => {
          if (running) return;
          for (const s of allSlots) selectedSlots.add(String(s.num));
          syncSlotPills();
        });
      }
      if (btnSlotNone) {
        btnSlotNone.addEventListener("click", () => {
          if (running) return;
          selectedSlots.clear();
          syncSlotPills();
        });
      }
    }

    // Multi-Color Research Objectives (excluding archived)
    const preArmedIds = Array.isArray(io.preArmedProfileIds) && io.preArmedProfileIds.length
      ? new Set(io.preArmedProfileIds.map((x) => String(x || "")).filter(Boolean))
      : null;
    selectedProfileIds = preArmedIds
      ? new Set(profiles.filter((p) => p && !p.archived && preArmedIds.has(String(p.id || ""))).map((p) => String(p.id || "")))
      : new Set(
          profiles.filter((p) => p && !p.archived && p.enabledInBatch !== false && p.enabled !== false).map((p) => String(p.id || ""))
        );
    if (
      !selectedProfileIds.size &&
      io.activeResearchProfileId &&
      profiles.some((p) => p && !p.archived && p.id === io.activeResearchProfileId)
    ) {
      selectedProfileIds.add(String(io.activeResearchProfileId));
    }
    renderObjectivesList(profiles);
    const btnObjAll = el("tpt-obj-all");
    const btnObjNone = el("tpt-obj-none");
    if (btnObjAll) {
      btnObjAll.addEventListener("click", () => {
        if (running) return;
        for (const p of activeObjectiveProfiles) selectedProfileIds.add(String(p.id || ""));
        renderObjectivesList(activeObjectiveProfiles);
      });
    }
    if (btnObjNone) {
      btnObjNone.addEventListener("click", () => {
        if (running) return;
        selectedProfileIds.clear();
        renderObjectivesList(activeObjectiveProfiles);
      });
    }

    const recipeButtons = [
      {
        id: "minimal",
        btn: el("tpt-recipe-minimal"),
        mode: "summary",
        wantVisuals: false,
        baseTitle: "Minimal recipe — AI Summary Note only",
        matches: () =>
          getMenuValue(selMode, "highlights+summary") === "summary" &&
          !chkPdf?.checked &&
          !chkSvg?.checked &&
          !chkSaveReport?.checked &&
          !chkTierTags?.checked &&
          !chkHtmlBrief?.checked &&
          !chkDefenseQA?.checked &&
          !chkRefiQda?.checked,
        apply: () => {
          if (selMode) setMenuValue(selMode, "summary");
          if (chkPdf) chkPdf.checked = false;
          if (chkSvg) chkSvg.checked = false;
          if (chkSaveReport) chkSaveReport.checked = false;
          if (chkTierTags) chkTierTags.checked = false;
          if (chkHtmlBrief) chkHtmlBrief.checked = false;
          if (chkDefenseQA) chkDefenseQA.checked = false;
          if (chkRefiQda) chkRefiQda.checked = false;
        },
      },
      {
        id: "standard",
        btn: el("tpt-recipe-standard"),
        mode: "highlights+summary",
        wantVisuals: true,
        baseTitle: "Standard recipe — Verbatim PDF highlights + AI Summary Note + PDF Visual Book + Reading Tier tags",
        matches: () =>
          getMenuValue(selMode, "highlights+summary") === "highlights+summary" &&
          Boolean(chkPdf?.checked) &&
          !chkSvg?.checked &&
          Boolean(chkSaveReport?.checked) &&
          Boolean(chkTierTags?.checked) &&
          !chkHtmlBrief?.checked &&
          !chkDefenseQA?.checked &&
          !chkRefiQda?.checked,
        apply: () => {
          if (selMode) setMenuValue(selMode, "highlights+summary");
          if (chkPdf) chkPdf.checked = true;
          if (chkSvg) chkSvg.checked = false;
          if (chkVisKey) chkVisKey.checked = false;
          if (chkVisBrief) chkVisBrief.checked = false;
          if (chkSaveReport) chkSaveReport.checked = true;
          if (chkTierTags) chkTierTags.checked = true;
          if (chkHtmlBrief) chkHtmlBrief.checked = false;
          if (chkDefenseQA) chkDefenseQA.checked = false;
          if (chkRefiQda) chkRefiQda.checked = false;
        },
      },
      {
        id: "visual",
        btn: el("tpt-recipe-visual"),
        mode: "highlights+summary",
        wantVisuals: true,
        baseTitle: "Visual Studio recipe — Highlights + Summary + PDF & SVG Visual Books + Advisor Brief HTML",
        matches: () =>
          getMenuValue(selMode, "highlights+summary") === "highlights+summary" &&
          Boolean(chkPdf?.checked) &&
          Boolean(chkSvg?.checked) &&
          Boolean(chkHtmlBrief?.checked) &&
          !chkDefenseQA?.checked &&
          !chkRefiQda?.checked,
        apply: () => {
          if (selMode) setMenuValue(selMode, "highlights+summary");
          if (chkPdf) chkPdf.checked = true;
          if (chkSvg) chkSvg.checked = true;
          if (chkVisKey) chkVisKey.checked = true;
          if (chkVisBrief) chkVisBrief.checked = true;
          if (chkSaveReport) chkSaveReport.checked = true;
          if (chkTierTags) chkTierTags.checked = true;
          if (chkHtmlBrief) chkHtmlBrief.checked = true;
          if (chkDefenseQA) chkDefenseQA.checked = false;
          if (chkRefiQda) chkRefiQda.checked = false;
        },
      },
      {
        id: "full",
        btn: el("tpt-recipe-full"),
        mode: "highlights+summary",
        wantVisuals: true,
        baseTitle: "Full Dissertation Suite recipe — All visual books, Advisor Brief, Defense Q&A & REFI-QDA bridge",
        matches: () =>
          getMenuValue(selMode, "highlights+summary") === "highlights+summary" &&
          Boolean(chkPdf?.checked) &&
          Boolean(chkSvg?.checked) &&
          Boolean(chkHtmlBrief?.checked) &&
          Boolean(chkDefenseQA?.checked) &&
          Boolean(chkRefiQda?.checked),
        apply: () => {
          if (selMode) setMenuValue(selMode, "highlights+summary");
          if (chkPdf) chkPdf.checked = true;
          if (chkSvg) chkSvg.checked = true;
          if (chkVisKey) chkVisKey.checked = true;
          if (chkVisBrief) chkVisBrief.checked = true;
          if (chkSaveReport) chkSaveReport.checked = true;
          if (chkTierTags) chkTierTags.checked = true;
          if (chkHtmlBrief) chkHtmlBrief.checked = true;
          if (chkDefenseQA) chkDefenseQA.checked = true;
          if (chkRefiQda) chkRefiQda.checked = true;
        },
      },
    ];
    const syncActiveRecipeHighlight = () => {
      const checked = rows.filter((r) => r.checked);
      const prov = getMenuValue(el("tpt-batch-provider"), io?.providerState?.provider || "gemini");
      const mod = getMenuValue(el("tpt-batch-model-sel"), io?.providerState?.model || "");
      for (const rDef of recipeButtons) {
        if (!rDef.btn) continue;
        const matched = rDef.matches();
        rDef.btn.classList.toggle("is-active", matched);
        rDef.btn.setAttribute("aria-pressed", String(matched));
        if (typeof io?.estimatePreflight === "function") {
          const est = io.estimatePreflight({
            itemCount: Math.max(1, checked.length),
            pdfCount: Math.max(1, checked.filter((r) => r.target.kind !== "note").length || 1),
            noteCount: checked.filter((r) => r.target.kind === "note").length,
            pagesPerChunk: io.pagesPerChunk || 4,
            provider: prov,
            model: mod,
            isLocal: prov === "offline" || (prov === "openai" && Boolean(io.providerState?.isLocal)),
            delayMs: Number(getMenuValue(el("tpt-batch-delay"), "0") || 0),
            mode: rDef.mode,
            activeProfileCount: selectedProfileIds ? selectedProfileIds.size : 0,
            wantVisuals: rDef.wantVisuals,
          });
          rDef.btn.title = `${rDef.baseTitle} (${est.summaryText})`;
        }
      }
    };
    for (const rDef of recipeButtons) {
      if (!rDef.btn) continue;
      rDef.btn.addEventListener("click", () => {
        if (running) return;
        rDef.apply();
        syncModeUI();
        updateQueueHeader();
        syncActiveRecipeHighlight();
      });
    }
    for (const ctrl of [selMode, chkPdf, chkSvg, chkVisKey, chkVisBrief, chkSaveReport, chkTierTags, chkHtmlBrief, chkDefenseQA, chkRefiQda]) {
      if (!ctrl) continue;
      ctrl.addEventListener("change", () => {
        updatePreflightEstimate();
        syncActiveRecipeHighlight();
      });
    }
    syncActiveRecipeHighlight();

    const syncFromCommandCenter = () => {
      if (running || typeof io.onGetFreshWorkspace !== "function") return;
      const fresh = io.onGetFreshWorkspace();
      if (!fresh) return;
      if (fresh.taxonomy) {
        io.taxonomy = fresh.taxonomy;
        selectedSlots = new Set((fresh.taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));
        renderSlotsPillsFromTax(fresh.taxonomy);
        refreshSyncBadge();
        renderNoteStyleSample();
      }
      if (Array.isArray(fresh.profiles)) {
        io.researchProfiles = fresh.profiles;
        selectedProfileIds = new Set(
          fresh.profiles.filter((p) => p && !p.archived && p.enabledInBatch !== false && p.enabled !== false).map((p) => String(p.id || ""))
        );
        renderObjectivesList(fresh.profiles);
      }
      populateStudyPackMenu();
    };

    if (selStudyPack && typeof io.onInstallStudyPack === "function") {
      selStudyPack.addEventListener("change", () => {
        if (running) return;
        const pickedId = getMenuValue(selStudyPack, "");
        if (!pickedId) return;
        const pack = availableStudyPacks.find((p) => p.id === pickedId);
        if (!pack) return;
        io.onInstallStudyPack(pack);
        if (pack.batchDefaults) {
          if (selLayout && pack.batchDefaults.layout) setMenuValue(selLayout, pack.batchDefaults.layout);
          if (selTheme && pack.batchDefaults.theme) setMenuValue(selTheme, pack.batchDefaults.theme);
          const chkHtml = el("tpt-batch-html-brief");
          const chkQa = el("tpt-batch-defense-qa");
          const chkQda = el("tpt-batch-refi-qda");
          if (chkHtml && pack.batchDefaults.outputs) chkHtml.checked = Boolean(pack.batchDefaults.outputs.advisorBriefHtml);
          if (chkQa && pack.batchDefaults.outputs) chkQa.checked = Boolean(pack.batchDefaults.outputs.defenseQADeck);
          if (chkQda && pack.batchDefaults.outputs) chkQda.checked = Boolean(pack.batchDefaults.outputs.refiQdaBridge);
        }
        syncFromCommandCenter();
        updatePreflightEstimate();
        syncActiveRecipeHighlight();
        const stLine = el("tpt-batch-status-line");
        if (stLine) stLine.textContent = `📦 Armed Study Pack “${pack.name}” (previous workspace snapshotted).`;
      });
    }

    let unsubCommandCenter = null;
    if (typeof io.onSubscribeCommandCenter === "function") {
      unsubCommandCenter = io.onSubscribeCommandCenter(() => syncFromCommandCenter());
    }

    const btnGuide = el("tpt-batch-obj-guide");
    if (btnGuide && typeof io.onShowGuide === "function") {
      btnGuide.addEventListener("click", () => io.onShowGuide(window));
    }

    // Draggable Research Objectives Resizer + Window Resize Auto-Grow
    {
      const objHandle = el("tpt-batch-obj-resizer");
      const objScroll = el("tpt-batch-objectives");
      const objCard = el("tpt-batch-objectives-card");
      if (objHandle && objScroll && objCard) {
        let manualObjH = null;
        let activeDragCleanup = null;
        let lastWinH = window.innerHeight || 0;

        const applyManualH = (px, persist = true) => {
          const clamped = Math.max(72, Math.min(680, Math.round(px)));
          manualObjH = clamped;
          objScroll.style.height = `${clamped}px`;
          objScroll.style.minHeight = `${clamped}px`;
          objScroll.style.maxHeight = `${clamped}px`;
          objScroll.style.flex = `0 0 ${clamped}px`;
          objCard.style.flex = "0 0 auto";
          if (persist && typeof io?.setSessionObjHeight === "function") io.setSessionObjHeight(clamped);
        };
        const resetObjAuto = () => {
          manualObjH = null;
          objScroll.style.height = "";
          objScroll.style.minHeight = "";
          objScroll.style.maxHeight = "";
          objScroll.style.flex = "";
          objCard.style.flex = "";
          if (typeof io?.setSessionObjHeight === "function") io.setSessionObjHeight(null);
        };
        if (typeof io?.getSessionObjHeight === "function") {
          const savedH = Number(io.getSessionObjHeight());
          if (Number.isFinite(savedH) && savedH >= 72) applyManualH(savedH, false);
        }

        objHandle.addEventListener("pointerdown", (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (activeDragCleanup) activeDragCleanup();
          const startY = ev.clientY;
          const startH = objScroll.getBoundingClientRect().height || 116;
          const dragPointerId = ev.pointerId;
          objHandle.classList.add("is-dragging");
          try {
            if (typeof objHandle.setPointerCapture === "function" && dragPointerId != null) {
              objHandle.setPointerCapture(dragPointerId);
            }
          } catch (_) {}
          const onMove = (mev) => applyManualH(startH + (mev.clientY - startY), true);
          const finish = () => {
            objHandle.classList.remove("is-dragging");
            try {
              if (typeof objHandle.releasePointerCapture === "function" && dragPointerId != null) {
                objHandle.releasePointerCapture(dragPointerId);
              }
            } catch (_) {}
            window.removeEventListener("pointermove", onMove, true);
            window.removeEventListener("pointerup", finish, true);
            window.removeEventListener("pointercancel", finish, true);
            window.removeEventListener("blur", finish);
            activeDragCleanup = null;
            lastWinH = window.innerHeight || 0;
          };
          activeDragCleanup = finish;
          window.addEventListener("pointermove", onMove, true);
          window.addEventListener("pointerup", finish, true);
          window.addEventListener("pointercancel", finish, true);
          window.addEventListener("blur", finish);
        });
        objHandle.addEventListener("dblclick", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          resetObjAuto();
        });
        const onWinResize = () => {
          const curH = window.innerHeight || 0;
          if (!curH) return;
          if (lastWinH > 0 && manualObjH != null && !activeDragCleanup) {
            const delta = Math.round(curH - lastWinH);
            if (Math.abs(delta) >= 2) applyManualH(manualObjH + delta, false);
          }
          lastWinH = curH;
        };
        window.addEventListener("resize", onWinResize);
        window.addEventListener("unload", () => {
          if (activeDragCleanup) activeDragCleanup();
          window.removeEventListener("resize", onWinResize);
        });
      }
    }
    const btnPresetsObj = el("tpt-batch-obj-presets");
    if (btnPresetsObj && typeof io.onBrowsePresets === "function") {
      btnPresetsObj.addEventListener("click", () => {
        if (running) return;
        const prevIds = new Set((io.researchProfiles || []).map((p) => String(p.id || "")));
        const picked = io.onBrowsePresets(window);
        if (picked) {
          if (Array.isArray(picked.profiles)) {
            io.researchProfiles = picked.profiles;
            renderObjectivesList(picked.profiles, { autoSelectNew: true, prevIds });
          }
          if (picked.taxonomy && picked.scope !== "objectives") {
            io.taxonomy = picked.taxonomy;
            selectedSlots = new Set(
              (picked.taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num))
            );
            renderSlotsPillsFromTax(picked.taxonomy);
            refreshSyncBadge();
            renderNoteStyleSample();
          }
          const stLine = el("tpt-batch-status-line");
          if (stLine && picked.pack) {
            stLine.textContent = `📚 Imported "${picked.pack.title}" (${picked.scope}).`;
          }
        }
      });
    }
    const btnManageObj = el("tpt-batch-obj-manage");
    if (btnManageObj && typeof io.onManageObjectives === "function") {
      btnManageObj.addEventListener("click", () => {
        const prevIds = new Set((io.researchProfiles || []).map((p) => String(p.id || "")));
        const syncLive = (updated) => {
          if (Array.isArray(updated)) {
            io.researchProfiles = updated;
            renderObjectivesList(updated, { autoSelectNew: true, prevIds });
          }
        };
        const ret = io.onManageObjectives(window, syncLive);
        if (Array.isArray(ret)) syncLive(ret);
      });
    }

    // Queue rows (supports initial targets + drag-and-drop additions from Zotero library)
    const rowsWrap = el("tpt-batch-rows");
    rows = [];

    const parseIdList = (raw) =>
      String(raw || "")
        .split(/[,\s]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);

    const removeRow = (rec) => {
      if (running || !rec) return;
      const idx = rows.indexOf(rec);
      if (idx < 0) return;
      rows.splice(idx, 1);
      try {
        rec.rowEl?.remove();
      } catch (_) {}
      totals.total = rows.length;
      updateTotalsUI();
      updateQueueHeader();
      syncActiveRecipeHighlight();
      if (!running) {
        const stLine = el("tpt-batch-status-line");
        if (stLine) stLine.textContent = rows.length ? `Ready (${rows.length} in queue)` : "Queue is empty";
      }
      if (!rows.length && rowsWrap && !rowsWrap.querySelector(".tpt-queue-empty")) {
        const empty = document.createElementNS(NS, "div");
        empty.className = "tpt-muted tpt-queue-empty";
        empty.textContent = "Queue is empty — drag & drop Zotero items, PDFs, or collections here to add them.";
        rowsWrap.appendChild(empty);
      }
    };

    const appendTargetRow = (t) => {
      if (!rowsWrap || !t) return false;
      const exists = rows.some(
        (r) =>
          (t.attID && r.target.attID === t.attID) ||
          (t.attKey && r.target.attKey === t.attKey) ||
          (t.noteID && r.target.noteID === t.noteID) ||
          (t.noteKey && r.target.noteKey === t.noteKey)
      );
      if (exists) return false;
      const emptyMsg = rowsWrap.querySelector(".tpt-queue-empty");
      if (emptyMsg) emptyMsg.remove();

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
      titleEl.textContent = t.title || (t.kind === "note" ? "Untitled Note" : "Untitled PDF");
      titleEl.title = t.title || "";
      meta.appendChild(titleEl);
      if (t.subtitle) {
        const subEl = document.createElementNS(NS, "div");
        subEl.className = "tpt-brow-sub";
        subEl.textContent = t.subtitle;
        meta.appendChild(subEl);
      }
      top.appendChild(meta);

      const detectRowFormat = (tgt) => {
        if (!tgt) return { label: "PDF", cls: "tpt-badge-pdf", tip: "Zotero PDF attachment" };
        if (tgt.kind === "note") return { label: "NOTE", cls: "tpt-badge-note", tip: "Zotero Note (inline semantic highlighting)" };
        const raw = `${tgt.modality || ""} ${tgt.contentType || ""} ${tgt.filename || ""} ${tgt.title || ""}`.toLowerCase();
        if (raw.includes("epub")) return { label: "EPUB", cls: "tpt-badge-epub", tip: "EPUB e-book attachment" };
        if (/\.vtt\b|text\/vtt/.test(raw)) return { label: "VTT", cls: "tpt-badge-transcript", tip: "WebVTT transcript attachment" };
        if (/\.srt\b|subrip/.test(raw)) return { label: "SRT", cls: "tpt-badge-transcript", tip: "SRT transcript attachment" };
        if (/whisper|transcript/.test(raw)) return { label: "TRANSCRIPT", cls: "tpt-badge-transcript", tip: "Transcript attachment" };
        if (/\.html?\b|text\/html|snapshot/.test(raw)) return { label: "HTML", cls: "tpt-badge-html", tip: "HTML web snapshot attachment" };
        return { label: "PDF", cls: "tpt-badge-pdf", tip: "Zotero PDF attachment" };
      };
      const fmtBadgeInfo = detectRowFormat(t);
      const fmtPill = document.createElementNS(NS, "span");
      fmtPill.className = `tpt-badge ${fmtBadgeInfo.cls}`;
      fmtPill.textContent = fmtBadgeInfo.label;
      fmtPill.title = fmtBadgeInfo.tip;
      top.appendChild(fmtPill);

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

      const tierBadgeEl = document.createElementNS(NS, "span");
      tierBadgeEl.className = "tpt-tier-pill";
      tierBadgeEl.hidden = true;
      top.appendChild(tierBadgeEl);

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

      const rmBtnEl = document.createElementNS(NS, "button");
      rmBtnEl.type = "button";
      rmBtnEl.className = "tpt-row-remove";
      rmBtnEl.textContent = "×";
      rmBtnEl.title = "Remove this PDF from the current queue (does not delete anything from Zotero)";
      top.appendChild(rmBtnEl);

      rowEl.appendChild(top);

      const bottom = document.createElementNS(NS, "div");
      bottom.className = "tpt-brow-bottom";
      const progTrack = document.createElementNS(NS, "div");
      progTrack.className = "tpt-brow-bar-track";
      const progFillEl = document.createElementNS(NS, "div");
      progFillEl.className = "tpt-brow-bar-fill";
      progTrack.appendChild(progFillEl);
      bottom.appendChild(progTrack);
      const sparkEl = document.createElementNS(NS, "div");
      sparkEl.className = "tpt-row-sparkbar";
      sparkEl.hidden = true;
      bottom.appendChild(sparkEl);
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
        tierBadgeEl,
        auditBtnEl,
        statusEl,
        errBtnEl,
        rmBtnEl,
        progFillEl,
        sparkEl,
        detailEl,
      };
      auditBtnEl.addEventListener("click", () => showRowAuditDetails(rec));
      errBtnEl.addEventListener("click", () => showRowErrorDetails(rec));
      rmBtnEl.addEventListener("click", () => removeRow(rec));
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
      return true;
    };

    const addTargetsToQueue = (newTargets) => {
      let added = 0;
      let dupes = 0;
      for (const t of Array.isArray(newTargets) ? newTargets : []) {
        if (appendTargetRow(t)) added++;
        else dupes++;
      }
      totals.total = rows.length;
      updateTotalsUI();
      syncModeUI();
      updateQueueHeader();
      const stLine = el("tpt-batch-status-line");
      if (stLine) {
        const { noun, plural } = queueItemMetrics();
        if (added > 0) {
          stLine.textContent = `📥 Added ${added} ${added === 1 ? noun : plural} to queue${dupes ? ` (${dupes} already in queue)` : ""}.`;
        } else if (dupes > 0) {
          stLine.textContent = `All ${dupes} selected ${dupes === 1 ? noun : plural} already exist in this queue.`;
        } else {
          stLine.textContent = "No PDF attachments or notes were found in the selected Zotero item(s).";
        }
      }
      return { added, dupes, total: rows.length };
    };

    io._addTargetsToQueue = addTargetsToQueue;

    if (rowsWrap) {
      while (rowsWrap.firstChild) rowsWrap.removeChild(rowsWrap.firstChild);
      for (const t of targets) {
        appendTargetRow(t);
      }

      if (!targets.length) {
        const empty = document.createElementNS(NS, "div");
        empty.className = "tpt-muted tpt-queue-empty";
        empty.textContent = "No PDF attachments found yet — drag & drop items, PDFs, or collections from Zotero here to add them.";
        rowsWrap.appendChild(empty);
      }
    }

    // Drag & drop from Zotero main library (items, PDFs, or whole collections) onto the queue
    const dropZone = el("tpt-batch-queue-dropzone");
    const dropOverlay = el("tpt-batch-drop-overlay");
    if (dropZone && typeof io.onResolveDroppedTargets === "function") {
      let dragDepth = 0;
      const acceptsDrop = (ev) => {
        if (running) return false;
        const dt = ev.dataTransfer;
        if (!dt) return false;
        const types = Array.from(dt.types || []);
        return types.includes("zotero/item") || types.includes("zotero/collection");
      };
      const clearDropVisual = () => {
        dragDepth = 0;
        dropZone.classList.remove("is-drop-active");
        if (dropOverlay) dropOverlay.hidden = true;
      };
      dropZone.addEventListener("dragenter", (ev) => {
        if (!acceptsDrop(ev)) return;
        ev.preventDefault();
        dragDepth++;
        dropZone.classList.add("is-drop-active");
        if (dropOverlay) dropOverlay.hidden = false;
      });
      dropZone.addEventListener("dragover", (ev) => {
        if (!acceptsDrop(ev)) return;
        ev.preventDefault();
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = "copy";
        dropZone.classList.add("is-drop-active");
        if (dropOverlay) dropOverlay.hidden = false;
      });
      dropZone.addEventListener("dragleave", () => {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) clearDropVisual();
      });
      dropZone.addEventListener("drop", async (ev) => {
        if (!acceptsDrop(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
        clearDropVisual();
        try {
          const itemIDs = parseIdList(ev.dataTransfer?.getData("zotero/item") || "");
          const collectionIDs = parseIdList(ev.dataTransfer?.getData("zotero/collection") || "");
          if (!itemIDs.length && !collectionIDs.length) return;
          const stLine = el("tpt-batch-status-line");
          if (stLine) stLine.textContent = "📥 Resolving dropped Zotero item(s)…";
          const resolved = await io.onResolveDroppedTargets({ itemIDs, collectionIDs });
          addTargetsToQueue(resolved);
          // If the workspace was opened for 1 PDF and user dragged more, keep the title neutral & accurate
          const h = el("tpt-batch-heading");
          if (h && rows.length > 1 && /^Triage PDF:/i.test(h.textContent || "")) {
            h.textContent = `Batch Taxonomy Triage (${rows.length} PDFs)`;
          }
          const singlePrevBtn = el("tpt-batch-single-preview");
          if (singlePrevBtn && rows.length > 1) singlePrevBtn.hidden = true;
        } catch (e) {
          const stLine = el("tpt-batch-status-line");
          if (stLine) stLine.textContent = `Drop failed: ${e.message || e}`;
        }
      });
    }

    if (selMode) {
      const clearRecipeActive = () => {
        for (const rid of ["tpt-recipe-minimal", "tpt-recipe-standard", "tpt-recipe-visual", "tpt-recipe-full"]) {
          el(rid)?.classList?.remove("is-active");
          el(rid)?.setAttribute("aria-pressed", "false");
        }
        syncModeUI();
      };
      selMode.addEventListener("change", clearRecipeActive);
    }
    if (selDelay) {
      selDelay.addEventListener("change", updatePreflightEstimate);
    }
    if (chkSkip) chkSkip.addEventListener("change", updateQueueHeader);

    const btnAddItems = el("tpt-batch-add-items");
    const btnClearAll = el("tpt-batch-clear-all");
    const btnAll = el("tpt-batch-sel-all");
    const btnUntriaged = el("tpt-batch-sel-untriaged");
    const btnNone = el("tpt-batch-sel-none");
    if (btnAddItems && typeof io.onOpenAddToQueuePicker === "function") {
      btnAddItems.addEventListener("click", () => {
        if (running) return;
        const existingKeys = [];
        for (const r of rows) {
          if (r.target?.att?.key) existingKeys.push(r.target.att.key);
          if (r.target?.parent?.key) existingKeys.push(r.target.parent.key);
          if (r.target?.note?.key) existingKeys.push(r.target.note.key);
          if (r.target?.key) existingKeys.push(r.target.key);
        }
        io.onOpenAddToQueuePicker(window, [...new Set(existingKeys)], (newTargets) => {
          const res = addTargetsToQueue(newTargets);
          const h = el("tpt-batch-heading");
          if (h && rows.length > 1 && /^Triage (?:PDF|Note):/i.test(h.textContent || "")) {
            const { plural } = queueItemMetrics();
            h.textContent = `Batch Taxonomy Triage (${rows.length} ${plural})`;
          }
          const singlePrevBtn = el("tpt-batch-single-preview");
          if (singlePrevBtn && rows.length > 1) singlePrevBtn.hidden = true;
          return res;
        });
      });
    } else if (btnAddItems) {
      btnAddItems.hidden = true;
    }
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

    // Crash-Safe Batch Checkpoint Resume Banner
    const resBanner = el("tpt-batch-resume-banner");
    const resText = el("tpt-batch-resume-text");
    const resGo = el("tpt-batch-resume-go");
    const resDisc = el("tpt-batch-resume-discard");
    if (resBanner && io.savedCheckpoint && Array.isArray(io.savedCheckpoint.remainingKeys) && io.savedCheckpoint.remainingKeys.length > 0) {
      const cp = io.savedCheckpoint;
      resBanner.hidden = false;
      if (resText) {
        resText.textContent = `⏯️ Interrupted batch (${cp.scope || "Previous run"} · ${String(cp.updatedAt || "").slice(0, 16).replace("T", " ")}) — ${cp.remainingKeys.length} remaining`;
      }
      if (resGo) {
        resGo.textContent = `▶ Resume ${cp.remainingKeys.length} Remaining`;
        resGo.addEventListener("click", async () => {
          if (running || typeof io.onResolveCheckpointKeys !== "function") return;
          resBanner.hidden = true;
          const resolved = await io.onResolveCheckpointKeys(cp.remainingKeys);
          if (resolved.length) {
            rows = [];
            if (rowsWrap) while (rowsWrap.firstChild) rowsWrap.removeChild(rowsWrap.firstChild);
            addTargetsToQueue(resolved);
            if (cp.mode && selMode) setMenuValue(selMode, cp.mode);
            syncModeUI();
            runBatch();
          }
        });
      }
      if (resDisc) {
        resDisc.addEventListener("click", () => {
          resBanner.hidden = true;
          if (typeof io.onSaveCheckpoint === "function") io.onSaveCheckpoint(null);
        });
      }
    }

    if (btnStart) btnStart.addEventListener("click", () => { runBatch(); });
    if (btnResynth) {
      btnResynth.addEventListener("click", () => {
        if (running) return;
        const triagedRows = rows.filter((r) => r.checked && r.target.alreadyTriaged && r.target.kind !== "note");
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
    const btnExpMatrixInit = el("tpt-batch-export-matrix");
    if (btnExpMatrixInit && typeof io.onExportLiteratureMatrix === "function") {
      btnExpMatrixInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportLiteratureMatrix(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported Living Literature Matrix to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Matrix export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpPrismaInit = el("tpt-batch-export-prisma");
    if (btnExpPrismaInit && typeof io.onExportPrismaSvg === "function") {
      btnExpPrismaInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportPrismaSvg(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported PRISMA Screening Summary Card (.svg) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `PRISMA export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpNlmInit = el("tpt-batch-export-notebooklm");
    if (btnExpNlmInit && typeof io.onExportNotebookLMPacket === "function") {
      btnExpNlmInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportNotebookLMPacket(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported NotebookLM Synthesis Anchor Packet (.md) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `NotebookLM export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpHtmlBriefInit = el("tpt-batch-export-html-brief");
    if (btnExpHtmlBriefInit && typeof io.onExportAdvisorBriefHTML === "function") {
      btnExpHtmlBriefInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportAdvisorBriefHTML(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported Standalone Advisor Brief (.html) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `HTML Brief export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpQaMdInit = el("tpt-batch-export-qa-md");
    if (btnExpQaMdInit && typeof io.onExportDefenseQAMarkdown === "function") {
      btnExpQaMdInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportDefenseQAMarkdown(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported Defense / Exam Prep Q&A Deck (.md) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Defense Q&A (.md) export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpQaTsvInit = el("tpt-batch-export-qa-tsv");
    if (btnExpQaTsvInit && typeof io.onExportDefenseQAAnkiTSV === "function") {
      btnExpQaTsvInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportDefenseQAAnkiTSV(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported Anki Defense Q&A Deck (.tsv) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Anki Deck (.tsv) export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpQaApkgInit = el("tpt-batch-export-qa-apkg");
    if (btnExpQaApkgInit && typeof io.onExportDefenseQAAnkiAPKG === "function") {
      btnExpQaApkgInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportDefenseQAAnkiAPKG(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported native Anki Package (.apkg) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Anki Package (.apkg) export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpQdpxInit = el("tpt-batch-export-qdpx");
    if (btnExpQdpxInit && typeof io.onExportRefiQdaQDPX === "function") {
      btnExpQdpxInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportRefiQdaQDPX(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported REFI-QDA 1.0 Project (.qdpx) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `REFI-QDA (.qdpx) export failed: ${e.message || e}`;
        }
      });
    }
    const btnExpExcerptsInit = el("tpt-batch-export-excerpts-csv");
    if (btnExpExcerptsInit && typeof io.onExportCodedExcerptsCSV === "function") {
      btnExpExcerptsInit.addEventListener("click", async () => {
        if (!lastReportData) return;
        try {
          const path = await io.onExportCodedExcerptsCSV(window, lastReportData);
          const st = el("tpt-batch-status-line");
          if (path && st) st.textContent = `Exported Qualitative Coded Excerpts (.csv) to ${path}`;
        } catch (e) {
          const st = el("tpt-batch-status-line");
          if (st) st.textContent = `Coded Excerpts (.csv) export failed: ${e.message || e}`;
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
      if (typeof unwatchBatchTheme === "function") {
        try { unwatchBatchTheme(); } catch (_) {}
      }
      if (typeof unsubCommandCenter === "function") {
        unsubCommandCenter();
        unsubCommandCenter = null;
      }
      if (timerId) window.clearInterval(timerId);
    });

    const btnSinglePreview = el("tpt-batch-single-preview");
    if (btnSinglePreview && typeof io.onSingleInteractivePreview === "function") {
      btnSinglePreview.hidden = false;
      btnSinglePreview.addEventListener("click", () => {
        if (running) return;
        io.onSingleInteractivePreview(window);
      });
    }

    const noteToggleBtn = el("tpt-note-style-toggle-btn");
    if (noteToggleBtn) {
      noteToggleBtn.addEventListener("click", () => {
        showNoteStyleWhenPdfOnly = !showNoteStyleWhenPdfOnly;
        renderNoteStyleSample();
      });
    }

    initLayoutPreviewPopover(selLayout);

    syncModeUI();
    totals.total = targets.length;
    updateTotalsUI();
    updateQueueHeader();

    const stLine = el("tpt-batch-status-line");
    if (stLine) {
      const { allNotes, noun, plural } = queueItemMetrics();
      const triagedCount = targets.filter((t) => t.alreadyTriaged).length;
      if (!targets.length) {
        stLine.textContent = `No ${plural} found.`;
      } else if (triagedCount === targets.length) {
        stLine.textContent = allNotes
          ? `Ready — all ${targets.length} note(s) already have AI highlights. Uncheck Skip or Clear Triage to re-run.`
          : `Ready — all ${targets.length} ${noun}(s) are already triaged. Click 🎯 Re-Synthesize to reuse highlights with new Objectives/Model, or uncheck Skip.`;
      } else {
        stLine.textContent = `Ready — ${targets.length} ${noun}(s) queued${triagedCount ? ` (${triagedCount} already triaged)` : ""}.`;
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
    dropItems: async ({ itemIDs = [], collectionIDs = [] } = {}) => {
      if (running || !io || typeof io.onResolveDroppedTargets !== "function" || typeof io._addTargetsToQueue !== "function") {
        return { added: 0, dupes: 0, total: rows.length };
      }
      const resolved = await io.onResolveDroppedTargets({ itemIDs, collectionIDs });
      return io._addTargetsToQueue(resolved);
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
