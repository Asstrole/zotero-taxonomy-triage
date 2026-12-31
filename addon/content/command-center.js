/* Taxonomy Triage for Zotero 7–11 — Aporia Atelier Command Center Window */
/* global window, document */
"use strict";

window.TaxonomyTriageCommandCenter = (function () {
  const NS = "http://www.w3.org/1999/xhtml";

  let io = null;
  let api = null;
  let TriageCore = null;
  let CommandCenterCore = null;
  let activeTab = "objectives"; // "objectives" | "packs" | "palettes" | "share" | "cockpit" | "assets" | "analytics" | "notebooklm" | "chronicle"
  let lastDomainTab = "objectives";
  let lastRenderedTab = null;
  let contextCollection = null;
  let searchQuery = "";
  let objFilter = "all"; // "all" | "batch" | "constellation" | "drifted" | "archived"
  let packFilter = "all"; // "all" | "saved" | "builtin" | "notes"
  let assetSearchQuery = "";
  let assetCategoryFilter = "all";
  let assetViewMode = "grouped"; // "grouped" | "flat"
  let assetOnlySuperseded = false;
  let assetSortBy = "newest"; // "newest" | "oldest" | "largest" | "name" | "scope" | "published_newest" | "published_oldest"
  let assetShowPublishedCol = true;
  let selectedAssetIds = new Set();
  let expandedStudyRuns = new Set();
  let shareCart = null;
  let assetsCartOpen = true;
  let assetsCartLayoutMode = "split"; // "split" | "stack"
  let assetsCartSplitPct = 68;
  let assetsCartStackPct = 56;
  let quickPeekRun = null;
  let snapshotModalState = null; // null | { selectedId: string, manualLabel: string }
  let analyticsTheme = getUiTheme();
  let themeMediaQuery = null;
  let onThemeMediaChange = null;
  let unsubZoteroTheme = null;
  let activeAnalyticsChartId = "coding_balance";
  let analyticsVelocityBucket = "auto";
  let nlmScopeKey = "all";
  let nlmPacketMode = "delta"; // "delta" | "full"
  let nlmPacketDepth = "highlights"; // "highlights" | "fulltext"
  let nlmShowNewLedgerBar = false;
  let nlmCompiledPreview = "";
  let nlmActiveTemplateId = "audio_debate";
  let nlmSynthesisTitle = "";
  let nlmSynthesisRaw = "";
  let nlmLastSavedSynthesis = null;
  let handymanOpen = true;
  let handymanBusy = false;
  let handymanAudit = null;
  let handymanShowInspector = false;
  let handymanModalState = null; // null | { selectedCategory, searchQuery, checkedIds: Set, initializedForAudit }
  let researchAssets = [];
  let triageAnalytics = null;
  let editingObjectiveId = null;
  let editingDraft = null;
  let editingIsNew = false;
  let objSplitPct = 50;
  let objStackTopPx = 260;
  let objLayoutMode = "stack"; // "stack" | "split"
  let objTableCollapsed = false;
  let studioPopoutOpen = false;
  let textPopoutSpec = null; // { title, subtitle, text, editable, placeholder, onInput, onCopy, onSave, saveLabel }
  let showNewPaletteBar = false;
  let deletedPaletteUndo = null;
  let draggingSlotNum = "";
  let editingSlotTarget = null;
  let activeGuideTabId = "";
  let showRubricPreview = false;
  let studioMode = "distill"; // "distill" | "scaffold" | "critique" | "neoteric"
  let studioTier = ""; // "" -> inherit defaultHighCognitionTier
  let studioBusy = false;
  let studioDistillPreview = null;
  let studioScaffoldState = null;
  let studioEditingBlankKey = "";
  let studioCritiqueResult = null;
  let studioAppliedCritiqueIds = new Set();
  let studioNeotericResult = null;
  let studioForkedNeotericIds = new Set();
  let runHistoryTarget = null; // { itemID, title, runs, diffAId, diffBId, tier, regenVisuals, busy, tokenSavings }
  let showSavePackBar = false;
  let showSavePaletteBar = false;
  let shareTargetKey = "workspace";
  let shareFormat = "zip";
  let shareSubTab = "builder"; // "builder" | "diff" | "methods"
  let shareBuilderLayoutMode = "split"; // "split" | "stack"
  let shareBuilderSplitPct = 50;
  let shareBuilderStackTopPx = 340;
  let shareAvailableCategory = "all";
  let shareAvailableGroupMode = "grouped"; // "grouped" | "flat"
  let shareZipTreeOpen = true;
  let shareAssetSearch = "";
  let lastExportedShareKitPath = "";
  let diffResult = null;
  let diffSelectedKeys = new Set();
  let diffErrorMsg = "";
  let diffWrongChronicleMd = "";
  let diffBundledChronicleMd = "";
  let chronStudySearch = "";
  let chronHistoryPinnedOnly = false;
  let chronHistoryCurrentStudyOnly = false;
  let chronHistoryLevelFilter = "ALL";
  let chronDeltaStudyAId = "";
  let chronDeltaStudyBId = "";
  let chronFocusNameNextRender = false;
  let chronFocusLevelNextRender = "";
  let onWindowKeyDown = null;
  let pendingStagedIds = [];
  let corpusSaturation = [];
  let corpusStats = { paperCount: 0, passageCount: 0, tier1Count: 0 };
  let zoteroNotePacks = [];
  let statusBanner = null;
  let unsubChange = null;
  let unsubRegistry = null;
  let onZoteroGlobalCartChanged = null;
  let zCartSyncTimer = null;

  function h(tag, attrs = {}, ...children) {
    const node = document.createElementNS(NS, tag);
    if (attrs && typeof attrs === "object") {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "cls" || k === "class") node.className = String(v);
        else if (k === "style" && typeof v === "object") {
          for (const [sk, sv] of Object.entries(v)) node.style[sk] = sv;
        } else node.setAttribute(k, String(v));
      }
    }
    if (children.length === 1) {
      const ch = children[0];
      if (ch && typeof ch === "object" && (ch.nodeType || typeof ch.appendChild === "function")) {
        node.appendChild(ch);
      } else if (ch !== "" && ch !== undefined && ch !== null) {
        node.textContent = String(ch);
      }
    } else if (children.length > 1) {
      for (const ch of children) {
        if (ch === "" || ch === undefined || ch === null || ch === false) continue;
        if (ch && typeof ch === "object" && (ch.nodeType || typeof ch.appendChild === "function")) {
          node.appendChild(ch);
        } else {
          node.appendChild(document.createTextNode(String(ch)));
        }
      }
    }
    return node;
  }

  function showStatus(msg, isWarn = false) {
    statusBanner = { msg: String(msg || ""), isWarn: Boolean(isWarn) };
    render();
  }

  function getZGuide() {
    if (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero) {
      return AporiaPipelineGuideZotero;
    }
    if (typeof window !== "undefined" && window) {
      if (window.AporiaPipelineGuideZotero) return window.AporiaPipelineGuideZotero;
      if (window.Zotero && window.Zotero.AporiaPipelineGuideZotero) return window.Zotero.AporiaPipelineGuideZotero;
    }
    if (io && io.Zotero && io.Zotero.AporiaPipelineGuideZotero) {
      return io.Zotero.AporiaPipelineGuideZotero;
    }
    return null;
  }

  function getLiveZoteroPort() {
    try {
      const zHost = (io && io.Zotero) || (typeof window !== "undefined" && window.opener && window.opener.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      const p = Number(zHost?.Prefs?.get?.("httpServer.port")) || Number(zHost?.Server?.port) || 23119;
      return p > 0 ? p : 23119;
    } catch (_) {
      return 23119;
    }
  }

  function mountZccAvionicsSelect(parentEl, opts = {}) {
    const zGuide = getZGuide();
    if (zGuide && typeof zGuide.createZoteroAvionicsSelect === "function") {
      const docRef = (parentEl && parentEl.ownerDocument) || document;
      const ctrl = zGuide.createZoteroAvionicsSelect(docRef, opts);
      const el = ctrl && (ctrl.wrapEl || ctrl);
      if (el && parentEl && opts.mount !== false && typeof parentEl.appendChild === "function" && el.parentNode !== parentEl) {
        parentEl.appendChild(el);
      }
      return ctrl;
    }
    const normOpts = (Array.isArray(opts.options) ? opts.options : []).map((x) => ({
      value: String(x && x.value != null ? x.value : ""),
      label: String(x && x.label != null ? x.label : x && x.value != null ? x.value : ""),
    }));
    let curVal =
      opts.value != null && normOpts.some((x) => x.value === String(opts.value))
        ? String(opts.value)
        : normOpts[0]
        ? normOpts[0].value
        : String(opts.value || "");
    const activeLbl = () => {
      const hit = normOpts.find((x) => x.value === curVal) || normOpts[0];
      return hit ? hit.label : opts.placeholder || "Select…";
    };
    const cls = ["aa-zavio-select-btn", opts.compact ? "is-compact" : "", opts.cls || ""].filter(Boolean).join(" ");
    const btn = h(
      "button",
      {
        type: "button",
        cls,
        "aria-haspopup": "listbox",
        "aria-expanded": "false",
      },
      activeLbl()
    );
    Object.defineProperty(btn, "value", {
      get() { return curVal; },
      set(v) {
        curVal = String(v == null ? "" : v);
        btn.textContent = activeLbl();
      },
      configurable: true,
    });
    if (parentEl && opts.mount !== false && typeof parentEl.appendChild === "function") {
      parentEl.appendChild(btn);
    }
    return btn;
  }

  function mountZccAvionicsRocker(parentEl, opts = {}) {
    const zGuide = getZGuide();
    if (zGuide && typeof zGuide.createZoteroAvionicsRocker === "function") {
      return zGuide.createZoteroAvionicsRocker(
        document,
        Object.assign({}, opts, parentEl ? { parent: parentEl } : {})
      );
    }
    let state = Boolean(opts.value != null ? opts.value : opts.checked);
    const cls = ["aa-rocker-switch", opts.compact ? "is-compact" : "", state ? "is-on" : "", opts.cls || ""].filter(Boolean).join(" ");
    const btn = h("button", {
      type: "button",
      cls,
      "aria-pressed": state ? "true" : "false",
      title: opts.tip || opts.title || undefined,
    });
    btn.appendChild(h("span", { cls: "aa-rocker-lbl" }, String(opts.label || "")));
    btn.addEventListener("click", (ev) => {
      if (btn.disabled) return;
      state = !state;
      btn.setAttribute("aria-pressed", state ? "true" : "false");
      if (btn.classList) {
        if (state) btn.classList.add("is-on");
        else btn.classList.remove("is-on");
      }
      if (typeof opts.onChange === "function") opts.onChange(state, ev);
    });
    if (parentEl && typeof parentEl.appendChild === "function") {
      parentEl.appendChild(btn);
    }
    return btn;
  }

  function buildZccModalUnifiedHeader({
    bentoSrc = "chrome://taxonomy-triage/content/icons/logo-bento.svg",
    title = "",
    subtitle = "",
    badges = [],
    sourcePluginName = "Aporia Atelier Command Center (Zotero)",
    getContext = null,
    guideTitle = "Open Visual Guide",
    onGuide = null,
    onSeal = null,
    onClose = null,
  } = {}) {
    const zGuide = getZGuide();
    const head = h("div", {
      cls: "tpt-cc-studio-head tpt-cc-snapshot-head aa-uhead is-modal aa-uhead-host",
      "data-aa-tone": "triage",
    });
    const logoCol = h("div", { cls: "aa-logo-stage-col aa-uhead-logo-col tpt-cc-header-logo-col" });
    logoCol.appendChild(
      h("img", {
        src: bentoSrc,
        width: "76",
        height: "46",
        alt: "",
        cls: "tpt-logo-graphic aa-uhead-bento",
      })
    );
    if (zGuide && typeof zGuide.appendStagePill === "function") {
      zGuide.appendStagePill(document, logoCol, "l2", { micro: true });
    } else {
      logoCol.appendChild(h("span", { cls: "aa-stage-pill is-micro", "data-aa-stage": "l2" }, "L2 TRIAGE"));
    }

    const titleStack = h("div", { cls: "aa-zws-title-stack aa-uhead-stack", "data-aa-tone": "triage" });
    const cleanTitle = String(title || "")
      .replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\s]+/u, "")
      .trim()
      .toUpperCase();
    titleStack.appendChild(h("h3", { cls: "aa-zws-title aa-uhead-title" }, cleanTitle || title));
    if (subtitle || (Array.isArray(badges) && badges.length > 0)) {
      const subRow = h("div", { cls: "aa-uhead-subrow tpt-cc-title-line" });
      if (subtitle) {
        subRow.appendChild(h("span", { cls: "aa-uhead-subtitle tpt-cc-muted" }, subtitle));
      }
      for (const bNode of badges || []) {
        if (bNode) subRow.appendChild(bNode);
      }
      titleStack.appendChild(subRow);
    }

    const hRight = h("div", { cls: "tpt-cc-btn-row aa-uhead-right" });
    if (zGuide) {
      if (typeof zGuide.createBetaBadge === "function") {
        hRight.appendChild(
          zGuide.createBetaBadge(document, {
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName,
          })
        );
      }
      if (typeof zGuide.createCaptureCartButton === "function") {
        hRight.appendChild(
          zGuide.createCaptureCartButton(document, {
            compact: true,
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName,
          })
        );
      }
      if (typeof zGuide.createDoctorIconButton === "function") {
        hRight.appendChild(
          zGuide.createDoctorIconButton(document, {
            compact: true,
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName,
            getContext: typeof getContext === "function" ? getContext : undefined,
          })
        );
      }
    }
    if (typeof onGuide === "function") {
      const gdBtn =
        zGuide && typeof zGuide.createGuideIconButton === "function"
          ? zGuide.createGuideIconButton(document, {
              compact: true,
              extraClass: "tpt-cc-guide-btn",
              title: guideTitle,
              onClick: onGuide,
            })
          : h("button", { type: "button", cls: "aa-guide-icon-btn tpt-cc-guide-btn", title: guideTitle }, "?");
      if (!zGuide || typeof zGuide.createGuideIconButton !== "function") {
        gdBtn.addEventListener("click", onGuide);
      }
      hRight.appendChild(gdBtn);
    }
    const sealBtn = h("button", {
      type: "button",
      cls: "tpt-aa-corner-seal",
      title: "Aporia Atelier · Click to open Cockpit & Suite Health",
    });
    sealBtn.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/aporia-atelier.svg", width: "22", height: "22", alt: "" }));
    if (typeof onSeal === "function") sealBtn.addEventListener("click", onSeal);
    hRight.appendChild(sealBtn);

    if (typeof onClose === "function") {
      const xBtn = h(
        "button",
        {
          type: "button",
          cls: "tpt-cc-mini-btn aa-uhead-close-btn",
          title: `Close ${cleanTitle || "Dialog"}`,
          "aria-label": "Close dialog",
        },
        "×"
      );
      xBtn.addEventListener("click", onClose);
      hRight.appendChild(xBtn);
    }

    head.append(logoCol, titleStack, hRight);
    return head;
  }

  function getUiTheme() {
    try {
      const zHost = (io && io.Zotero) || (typeof window !== "undefined" && window.opener && window.opener.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      if (zHost && zHost.Prefs && typeof zHost.Prefs.get === "function") {
        const zScheme = zHost.Prefs.get("colorScheme");
        if (zScheme === 1 || zScheme === "1" || zScheme === "light") return "light";
        if (zScheme === 2 || zScheme === "2" || zScheme === "dark") return "dark";
      }
      if (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: light)").matches
      ) {
        return "light";
      }
      if (
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        return "dark";
      }
      const root = typeof document !== "undefined" ? document.documentElement : null;
      const explicit = root && (root.getAttribute("data-color-scheme") || root.getAttribute("data-theme"));
      if (explicit === "light" || explicit === "dark") return explicit;
    } catch (_) {}
    return "dark";
  }

  function getRecordedChronicleLevelSet() {
    const out = new Set();
    try {
      const core =
        (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
        (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.getCore && AporiaPipelineGuideZotero.getCore());
      const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      if (core && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function") {
        const zRt = AporiaPipelineGuideZotero.getZoteroChronicleRuntime(zHost, core);
        const chron = zRt.getDisplayedChronicle();
        if (chron && chron.levels) {
          for (const sp of core.CHRONICLE_LEVEL_SPECS || []) {
            if (chron.levels[sp.code] && chron.levels[sp.code].hasRun) out.add(sp.code);
          }
        }
      }
    } catch (_) {}
    return out;
  }

  function computeSharePrivacySummary(sharePack, allAssets) {
    const base = CommandCenterCore.scrubForColleagueShare(sharePack);
    let totalStripped = Number(base.strippedCount || 0);
    const cart = ensureShareCart();
    const ing = cart.ingredients;
    try {
      if (ing.includeNlmPrompts) {
        for (const p of buildAllZoteroLivePrompts().prompts || []) {
          const r = CommandCenterCore.scrubMarkdownString(p && p.text ? p.text : "");
          totalStripped += Number(r.strippedCount || 0);
        }
      }
      if (ing.includeStudyChronicle || ing.includeChronicleSlices || (cart.chronicleSliceLevels && cart.chronicleSliceLevels.length)) {
        const dateISO = new Date().toISOString().slice(0, 10);
        for (const cf of buildChronicleFilesForShare(dateISO)) {
          if (cf && typeof cf.textContent === "string") {
            const r = CommandCenterCore.scrubMarkdownString(cf.textContent);
            totalStripped += Number(r.strippedCount || 0);
          }
        }
      }
      if (ing.includeAssets && Array.isArray(allAssets)) {
        for (const a of allAssets) {
          if (!a || !selectedAssetIds.has(a.id)) continue;
          const p = String(a.filePath || a.path || "");
          if (p) {
            const r = CommandCenterCore.scrubMarkdownString(p);
            totalStripped += Number(r.strippedCount || 0);
          }
        }
      }
    } catch (_) {}
    return { scrubbed: base.scrubbed, strippedCount: totalStripped };
  }

  function openSnapshotTimeMachine(initialSnapshotId = "") {
    snapshotModalState = {
      selectedId: String(initialSnapshotId || ""),
      manualLabel: "",
    };
    render();
  }

  function renderSlotRibbonEl(slots, changedNums = null, { compact = false } = {}) {
    const rib = h("span", { cls: compact ? "tpt-cc-dot-ribbon" : "tpt-cc-snapshot-ribbon" });
    for (const s of CommandCenterCore.normalizePaletteSlots(slots)) {
      const isChanged = Boolean(changedNums && changedNums.has(String(s.num)));
      const isParked = s.enabled === false;
      const dot = makeDotEl(s.hex);
      if (isParked) dot.classList.add("is-parked-dot");
      if (compact) {
        dot.setAttribute("title", `Slot ${s.num}: ${s.name} (${s.hex})${isParked ? " [Parked]" : ""}`);
        rib.appendChild(dot);
      } else {
        const chip = h("span", {
          cls: `tpt-cc-snapshot-slot-chip${isChanged ? " is-changed-slot" : ""}${isParked ? " is-parked-dot" : ""}`,
          title: `Slot ${s.num}: ${s.name} (${s.hex})${isParked ? " [Parked]" : ""}${isChanged ? " — Changed" : ""}`,
        });
        chip.append(dot, h("span", { cls: "tpt-cc-snapshot-slot-num" }, s.num));
        rib.appendChild(chip);
      }
    }
    return rib;
  }

  function renderSnapshotTimeMachineOverlay(root, snapshots, packs) {
    if (!snapshotModalState) return;
    const overlay = h("div", { cls: "tpt-cc-overlay" });
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) {
        snapshotModalState = null;
        render();
      }
    });
    const modal = h("div", { cls: "tpt-cc-overlay-card is-snapshot-modal" });
    const packMap = new Map();
    for (const p of packs || []) {
      if (p && p.id) packMap.set(String(p.id), String(p.name || p.id));
    }
    const currentState = api.getCommandCenterWorkspaceState();
    const snapList = Array.isArray(snapshots) ? snapshots : [];

    if (!snapList.some((s) => String(s.id) === snapshotModalState.selectedId)) {
      snapshotModalState.selectedId = snapList[0] ? String(snapList[0].id) : "";
    }
    const selectedSnap = snapList.find((s) => String(s.id) === snapshotModalState.selectedId) || null;

    // Header (Canonical Modal .aa-uhead)
    const head = buildZccModalUnifiedHeader({
      bentoSrc: "chrome://taxonomy-triage/content/icons/logo-time-machine.svg",
      title: "SNAPSHOT TIME-MACHINE & ROLLBACK INSPECTOR",
      subtitle: "Compare, checkpoint, and safely restore Objectives & 9-slot Palette workspace states",
      badges: [h("span", { cls: "tpt-cc-badge" }, `${snapList.length}/${CommandCenterCore.MAX_SNAPSHOTS} checkpoints`)],
      sourcePluginName: "Snapshot Time-Machine (Zotero)",
      getContext: () => ({ modal: "snapshot-time-machine", snapshotCount: snapList.length }),
      guideTitle: "Open Study Packs & Snapshot Time-Machine Guide",
      onGuide: () => {
        snapshotModalState = null;
        activeGuideTabId = "packs";
        render();
      },
      onSeal: () => {
        snapshotModalState = null;
        activeTab = "cockpit";
        render();
      },
      onClose: () => {
        snapshotModalState = null;
        render();
      },
    });
    modal.appendChild(head);

    const mBody = h("div", { cls: "tpt-cc-snapshot-modal-body" });

    // Safety Guarantee Callout
    const safety = h("div", { cls: "tpt-cc-callout tpt-cc-snapshot-safety" });
    safety.append(
      h("strong", {}, "Safety Guarantee: "),
      h("span", {}, "Restoring a snapshot ONLY changes workspace configuration (Objectives, 9-slot Palette & Active Pack). Your vault "),
      h("code", {}, ".md"),
      h("span", {}, " notes, Zotero PDFs, annotations, and Visual Books are NEVER modified or deleted. A safety snapshot of your current workspace is automatically saved right before restoring so you can always undo.")
    );
    mBody.appendChild(safety);

    // Split Body: Left Timeline | Right Diff Preview
    const split = h("div", { cls: "tpt-cc-snapshot-split" });
    const timeline = h("div", { cls: "tpt-cc-snapshot-timeline" });
    timeline.appendChild(h("div", { cls: "tpt-cc-chart-tabs-kicker" }, `SAVED SNAPSHOTS (${snapList.length})`));
    if (!snapList.length) {
      timeline.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-transfer-empty" }, "No saved snapshots yet. Create a manual checkpoint below anytime."));
    } else {
      for (const snap of snapList) {
        const isSel = selectedSnap && String(snap.id) === String(selectedSnap.id);
        const item = h("div", {
          cls: `tpt-cc-snapshot-item${isSel ? " is-selected" : ""}`,
          role: "button",
          tabindex: "0",
        });
        item.appendChild(h("div", { cls: "tpt-cc-snapshot-item-title", title: snap.reason ? `Trigger: ${snap.reason}` : undefined }, snap.label || snap.reason || "Snapshot"));
        const activeCount = (snap.objectives || []).filter((o) => o && !o.archived).length;
        const ts = (snap.createdAt || "").slice(0, 16).replace("T", " ") || "Unknown time";
        const packName = packMap.get(String(snap.activeStudyPackId || "")) || snap.activeStudyPackId || "Custom";
        item.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-snapshot-item-meta" }, `${ts} · ${activeCount} obj · ${packName}`));
        const ribRow = h("div", { cls: "tpt-cc-snapshot-item-rib" });
        ribRow.appendChild(renderSlotRibbonEl(snap.palette, null, { compact: true }));
        item.appendChild(ribRow);
        const selectSnap = () => {
          snapshotModalState.selectedId = String(snap.id);
          render();
        };
        item.addEventListener("click", selectSnap);
        item.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            selectSnap();
          }
        });
        timeline.appendChild(item);
      }
    }
    split.appendChild(timeline);

    const diffPane = h("div", { cls: "tpt-cc-snapshot-diff-pane" });
    let currentDiff = null;
    if (!selectedSnap) {
      diffPane.appendChild(h("div", { cls: "tpt-cc-empty" }, "Select a snapshot on the left to preview exact before/after configuration changes."));
    } else {
      currentDiff = CommandCenterCore.computeSnapshotRollbackDiff(currentState, selectedSnap, { packs });
      const dHead = h("div", { cls: "tpt-cc-snapshot-diff-head" });
      const dTitleWrap = h("div");
      const snapTs = (selectedSnap.createdAt || "").slice(0, 19).replace("T", " ");
      dTitleWrap.append(
        h("div", { cls: "tpt-cc-snapshot-diff-title" }, selectedSnap.label || selectedSnap.reason || "Snapshot"),
        h("div", { cls: "tpt-cc-muted" }, `${snapTs || "Unknown time"}${selectedSnap.reason ? ` · Trigger: ${selectedSnap.reason}` : ""}`)
      );
      dHead.append(
        dTitleWrap,
        h("span", { cls: `tpt-cc-badge ${currentDiff.hasAnyChange ? "tpt-cc-badge-warn" : "tpt-cc-badge-ok"}` }, currentDiff.summaryLine)
      );
      diffPane.appendChild(dHead);

      // Active Pack Diff
      const packSec = h("div", { cls: "tpt-cc-snapshot-section" });
      packSec.appendChild(h("div", { cls: "tpt-cc-chart-tabs-kicker" }, "ACTIVE STUDY PACK"));
      const packRow = h("div", { cls: "tpt-cc-snapshot-pack-row" });
      if (currentDiff.packChanged) {
        packRow.append(
          h("span", { cls: "tpt-cc-snapshot-val" }, currentDiff.activePackBeforeName),
          h("span", { cls: "tpt-cc-muted" }, " → "),
          h("span", { cls: "tpt-cc-snapshot-val is-after" }, currentDiff.activePackAfterName),
          h("span", { cls: "tpt-cc-diff-badge is-modified" }, "Changed")
        );
      } else {
        packRow.append(
          h("span", { cls: "tpt-cc-snapshot-val" }, currentDiff.activePackAfterName),
          h("span", { cls: "tpt-cc-diff-badge is-unchanged" }, "✓ Unchanged")
        );
      }
      packSec.appendChild(packRow);
      diffPane.appendChild(packSec);

      // Palette Ribbon Comparison
      const palSec = h("div", { cls: "tpt-cc-snapshot-section" });
      palSec.appendChild(h("div", { cls: "tpt-cc-chart-tabs-kicker" }, "9-SLOT PALETTE COMPARISON (CURRENT → SNAPSHOT)"));
      const changedNums = new Set(currentDiff.paletteSlotsChanged.map((c) => String(c.num)));
      const curRibRow = h("div", { cls: "tpt-cc-snapshot-ribbon-row" });
      curRibRow.append(h("span", { cls: "tpt-cc-snapshot-rib-label" }, "Current"), renderSlotRibbonEl(currentState.palette, changedNums));
      const snapRibRow = h("div", { cls: "tpt-cc-snapshot-ribbon-row" });
      snapRibRow.append(h("span", { cls: "tpt-cc-snapshot-rib-label" }, "Snapshot"), renderSlotRibbonEl(selectedSnap.palette, changedNums));
      palSec.append(curRibRow, snapRibRow);

      if (!currentDiff.paletteSlotsChanged.length) {
        palSec.appendChild(h("div", { cls: "tpt-cc-muted" }, "✓ All 9 palette slots identical."));
      } else {
        const palDiffList = h("div", { cls: "tpt-cc-snapshot-diff-list" });
        for (const ch of currentDiff.paletteSlotsChanged) {
          const r = h("div", { cls: "tpt-cc-snapshot-diff-row" });
          const pair = h("span", { cls: "tpt-cc-snapshot-slot-pair" });
          pair.append(
            makeDotEl(ch.before.hex),
            h("span", {}, `${ch.before.name} (${ch.before.hex})${ch.before.enabled ? "" : " [Parked]"}`),
            h("span", { cls: "tpt-cc-muted" }, " → "),
            makeDotEl(ch.after.hex),
            h("span", {}, `${ch.after.name} (${ch.after.hex})${ch.after.enabled ? "" : " [Parked]"}`)
          );
          r.append(h("span", { cls: "tpt-cc-item-id" }, `Slot ${ch.num}`), pair);
          palDiffList.appendChild(r);
        }
        palSec.appendChild(palDiffList);
      }
      diffPane.appendChild(palSec);

      // Objectives Diff
      const objSec = h("div", { cls: "tpt-cc-snapshot-section" });
      objSec.appendChild(h("div", { cls: "tpt-cc-chart-tabs-kicker" }, "OBJECTIVES DIFF"));
      const objList = h("div", { cls: "tpt-cc-snapshot-diff-list" });
      for (const o of currentDiff.objectivesAdded) {
        const r = h("div", { cls: "tpt-cc-snapshot-diff-row" });
        r.append(h("span", { cls: "tpt-cc-diff-badge is-added" }, "+ Added"), makeDotEl(o.color), h("span", { cls: "tpt-cc-snapshot-obj-name" }, o.name));
        if (o.archived) r.appendChild(h("span", { cls: "tpt-cc-diff-badge is-archived" }, "archived"));
        objList.appendChild(r);
      }
      for (const o of currentDiff.objectivesRemoved) {
        const r = h("div", { cls: "tpt-cc-snapshot-diff-row" });
        r.append(h("span", { cls: "tpt-cc-diff-badge is-removed" }, "- Removed"), makeDotEl(o.color), h("span", { cls: "tpt-cc-snapshot-obj-name" }, o.name));
        if (o.archived) r.appendChild(h("span", { cls: "tpt-cc-diff-badge is-archived" }, "archived"));
        objList.appendChild(r);
      }
      for (const o of currentDiff.objectivesChanged) {
        const r = h("div", { cls: "tpt-cc-snapshot-diff-row" });
        const isArming = o.kind === "arming";
        const nameTxt = o.nameBefore !== o.nameAfter ? `${o.nameBefore} → ${o.nameAfter}` : o.nameAfter;
        const detail = [];
        if (o.archivedBefore !== o.archivedAfter) detail.push(o.archivedAfter ? "Active → Archived" : "Archived → Active");
        if (o.armingBefore.batch !== o.armingAfter.batch) detail.push(`Batch ${o.armingBefore.batch ? "On" : "Off"}→${o.armingAfter.batch ? "On" : "Off"}`);
        if (o.armingBefore.preview !== o.armingAfter.preview) detail.push(`Preview ${o.armingBefore.preview ? "On" : "Off"}→${o.armingAfter.preview ? "On" : "Off"}`);
        if (o.armingBefore.constellation !== o.armingAfter.constellation) detail.push(`Const. ${o.armingBefore.constellation ? "On" : "Off"}→${o.armingAfter.constellation ? "On" : "Off"}`);
        const extra = detail.length ? detail.join(" · ") : (o.changes || []).join(", ");
        r.append(
          h("span", { cls: `tpt-cc-diff-badge ${isArming ? "is-arming" : "is-modified"}` }, isArming ? "↻ Armed/Disarmed" : "✎ Modified"),
          makeDotEl(o.colorAfter),
          h("span", { cls: "tpt-cc-snapshot-obj-name" }, nameTxt)
        );
        if (o.archivedBefore && o.archivedAfter) r.appendChild(h("span", { cls: "tpt-cc-diff-badge is-archived" }, "archived"));
        if (extra) r.appendChild(h("span", { cls: "tpt-cc-muted" }, extra));
        objList.appendChild(r);
      }
      for (const o of currentDiff.objectivesUnchanged) {
        const r = h("div", { cls: "tpt-cc-snapshot-diff-row is-muted-row" });
        r.append(h("span", { cls: "tpt-cc-diff-badge is-unchanged" }, "✓ Unchanged"), makeDotEl(o.color), h("span", { cls: "tpt-cc-snapshot-obj-name" }, o.name));
        if (o.archived) r.appendChild(h("span", { cls: "tpt-cc-diff-badge is-archived" }, "archived"));
        objList.appendChild(r);
      }
      if (
        !currentDiff.objectivesAdded.length &&
        !currentDiff.objectivesRemoved.length &&
        !currentDiff.objectivesChanged.length &&
        !currentDiff.objectivesUnchanged.length
      ) {
        objList.appendChild(h("div", { cls: "tpt-cc-muted" }, "No objectives in either current state or snapshot."));
      }
      objSec.appendChild(objList);
      diffPane.appendChild(objSec);
    }
    split.appendChild(diffPane);
    mBody.appendChild(split);

    // Footer Actions
    const footer = h("div", { cls: "tpt-cc-snapshot-footer" });
    const leftActs = h("div", { cls: "tpt-cc-snapshot-footer-left" });
    const lblIn = h("input", {
      type: "text",
      cls: "tpt-cc-search-input tpt-cc-snapshot-label-input",
      placeholder: "Checkpoint label (optional)…",
      value: snapshotModalState.manualLabel,
    });
    lblIn.addEventListener("input", () => {
      if (snapshotModalState) snapshotModalState.manualLabel = lblIn.value;
    });
    const saveBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "📸 Save Manual Snapshot Now");
    saveBtn.addEventListener("click", () => {
      const res = api.saveManualWorkspaceSnapshot(snapshotModalState ? snapshotModalState.manualLabel : "");
      if (snapshotModalState) {
        snapshotModalState.manualLabel = "";
        snapshotModalState.selectedId = res && res.snapshot ? String(res.snapshot.id) : "";
      }
      showStatus(`📸 Saved manual snapshot: ${res.snapshot.label}`);
    });
    const delBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger" }, "🗑️ Delete Snapshot");
    delBtn.disabled = !selectedSnap;
    delBtn.addEventListener("click", () => {
      if (!selectedSnap) return;
      const delRes = api.deleteWorkspaceSnapshotById(selectedSnap.id);
      if (snapshotModalState) {
        snapshotModalState.selectedId = delRes.snapshots[0] ? String(delRes.snapshots[0].id) : "";
      }
      showStatus(`🗑️ Deleted snapshot: ${selectedSnap.label}`);
    });
    leftActs.append(lblIn, saveBtn, delBtn);

    const rightActs = h("div", { cls: "tpt-cc-btn-row" });
    const cancelBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Cancel");
    cancelBtn.addEventListener("click", () => {
      snapshotModalState = null;
      render();
    });
    const restoreBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "↩ Restore Selected Snapshot");
    restoreBtn.disabled = !selectedSnap;
    restoreBtn.addEventListener("click", () => {
      if (!selectedSnap) return;
      const summary = currentDiff ? currentDiff.summaryLine : "configuration updated";
      const res = api.restoreWorkspaceSnapshotById(selectedSnap.id, { saveSafetySnapshot: true });
      snapshotModalState = null;
      if (res) {
        showStatus(`↩ Restored “${res.restoredSnapshot.label}” (${summary}) — pre-restore safety snapshot saved.`);
      } else {
        render();
      }
    });
    rightActs.append(cancelBtn, restoreBtn);
    footer.append(leftActs, rightActs);
    mBody.appendChild(footer);

    modal.appendChild(mBody);
    overlay.appendChild(modal);
    root.appendChild(overlay);
  }

  function makeDotEl(hex) {
    const clean = CommandCenterCore.validHex(hex, "#888888");
    const cls = CommandCenterCore.isNearWhiteHex(clean) ? "tpt-cc-dot is-white-dot" : "tpt-cc-dot";
    const span = h("span", { cls }, "●");
    span.style.color = clean;
    return span;
  }

  function makeDotRibbon(slots) {
    const rib = h("span", { cls: "tpt-cc-dot-ribbon" });
    for (const s of CommandCenterCore.normalizePaletteSlots(slots)) {
      const dot = makeDotEl(s.hex);
      dot.setAttribute("title", `Slot ${s.num}: ${s.name}${s.label ? " — " + s.label : ""} (${s.hex})`);
      rib.appendChild(dot);
    }
    return rib;
  }

  function copyToClipboard(text) {
    try {
      const ch = io.Components.classes["@mozilla.org/widget/clipboardhelper;1"].getService(
        io.Components.interfaces.nsIClipboardHelper
      );
      ch.copyString(String(text || ""));
      return true;
    } catch (_) {
      return false;
    }
  }

  function ensureShareCart() {
    if (!shareCart) {
      shareCart = CommandCenterCore && typeof CommandCenterCore.createDefaultShareKitCart === "function"
        ? CommandCenterCore.createDefaultShareKitCart()
        : {
            activeRecipe: "custom_bundle",
            stagedAssetIds: [],
            selectedPackIds: [],
            chronicleSliceLevels: [],
            packScope: "all",
            ingredients: {
              includeObjectives: true,
              includeQdc: true,
              includeHtml: true,
              includeJson: true,
              includeSavedPacks: false,
              includeNlmPrompts: false,
              includeMethodsBoilerplate: false,
              includeExecutivePoster: false,
              includeOledBrief: false,
              includePrismaFunnel: false,
              includeStudyChronicle: false,
              includeChronicleSlices: false,
              includeAssets: true,
            },
          };
    }
    return shareCart;
  }

  function syncCartStagedFromSelection() {
    const cart = ensureShareCart();
    shareCart = Object.assign({}, cart, { stagedAssetIds: [...selectedAssetIds] });
  }

  function hydrateSelectionFromSharedCart() {
    try {
      if (api && typeof api.getStagedShareAssetIds === "function") {
        for (const id of api.getStagedShareAssetIds() || []) {
          if (id) selectedAssetIds.add(String(id));
        }
      }
      const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      const uCart = zHost && zHost.AporiaShareKitCart;
      const uItems = uCart
        ? typeof uCart.getItems === "function"
          ? uCart.getItems()
          : Array.isArray(uCart.items)
          ? uCart.items
          : []
        : [];
      for (const uIt of uItems) {
        if (uIt && uIt.id) selectedAssetIds.add(String(uIt.id));
      }
    } catch (_) {}
  }

  function stageAssets(ids, { skipRender = false, skipUniversalSync = false } = {}) {
    if (!CommandCenterCore) {
      const raw = Array.isArray(ids) ? ids : [ids];
      for (const x of raw) {
        if (x != null) pendingStagedIds.push(x);
      }
      return;
    }
    const rawInputs = Array.isArray(ids) ? ids : [ids];
    const virtualObjects = [];
    const assetById = new Map((Array.isArray(researchAssets) ? researchAssets : []).map((a) => [String(a.id), a]));
    const todayISO = new Date().toISOString().slice(0, 10);
    const list = rawInputs
      .map((x) => {
        if (!x) return "";
        if (typeof x === "object") {
          const rawObjId = String(x.id || (x.itemID ? `zitem_${x.itemID}` : "") || "").trim();
          const vText = typeof x.content === "string" ? x.content : (typeof x.virtualTextContent === "string" ? x.virtualTextContent : null);
          if (vText !== null) {
            const safeExt = String(x.ext || ".md").startsWith(".") ? String(x.ext || ".md") : `.${x.ext}`;
            const safeFn = String(x.fileName || x.filename || `${x.title || rawObjId || "staged_asset"}${safeExt}`).trim();
            const vId = rawObjId || `ext_${safeFn.replace(/[^a-zA-Z0-9_-]+/g, "_")}`;
            if (!assetById.has(vId)) {
              const classified = CommandCenterCore.classifyResearchAsset({
                id: vId,
                itemKind: "virtual",
                hasLocalFile: false,
                filePath: "",
                collection: String(x.collection || x.sourceLabel || "Suite Staged"),
                title: String(x.title || safeFn),
                fileName: safeFn,
                ext: safeExt,
                sizeBytes: Number(x.sizeBytes) || vText.length,
                mtime: Date.now(),
                dateISO: todayISO,
                tags: Array.isArray(x.tags) ? x.tags : ["#aporia-staged"],
              });
              classified.isSuiteAsset = true;
              classified.virtualTextContent = vText;
              researchAssets = Array.isArray(researchAssets) ? [...researchAssets, classified] : [classified];
              assetById.set(vId, classified);
            }
            virtualObjects.push(Object.assign({}, x, { id: vId }));
            return vId;
          }
          if (!rawObjId) return "";
          return /^\d+$/.test(rawObjId) ? `zitem_${rawObjId}` : rawObjId;
        }
        const s = String(x || "").trim();
        return /^\d+$/.test(s) ? `zitem_${s}` : s;
      })
      .filter((id) => {
        if (!id || id === "[object Object]") return false;
        const a = assetById.get(id);
        if (
          a &&
          typeof CommandCenterCore.isIrbLocalOnlyPath === "function" &&
          CommandCenterCore.isIrbLocalOnlyPath(a.filePath || a.path || a.fileName || "")
        ) {
          return false;
        }
        return true;
      });
    if (virtualObjects.length > 0 && api && typeof api.stageAssetsInShareKit === "function") {
      void api.stageAssetsInShareKit(virtualObjects, { _fromUniversalCart: Boolean(skipUniversalSync) });
    }
    for (const id of list) selectedAssetIds.add(id);
    shareCart = CommandCenterCore.stageAssetsInCart(ensureShareCart(), list);
    if (!skipUniversalSync && list.length > 0 && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.stageZoteroShareKitAssets === "function") {
      const entriesForCart = list.map((id) => {
        const a = assetById.get(id);
        if (a && a.itemKind === "virtual" && typeof a.virtualTextContent === "string") {
          return {
            id: a.id,
            title: a.title || a.fileName || a.id,
            fileName: a.fileName || `${a.id}.md`,
            ext: a.ext || ".md",
            content: a.virtualTextContent,
            sourceLabel: a.collection || "Command Center",
            tags: Array.isArray(a.tags) ? a.tags : [],
          };
        }
        return id;
      });
      void AporiaPipelineGuideZotero.stageZoteroShareKitAssets(window, entriesForCart, { _fromTriageSync: true });
    }
    if (!skipRender) render();
  }

  function unstageAssets(ids, { skipRender = false, skipUniversalSync = false } = {}) {
    const list = (Array.isArray(ids) ? ids : [ids]).map((x) => String(x || "").trim()).filter(Boolean);
    for (const id of list) selectedAssetIds.delete(id);
    shareCart = CommandCenterCore.unstageAssetsFromCart(ensureShareCart(), list);
    if (!skipUniversalSync && list.length > 0) {
      if (api && typeof api.unstageAssetsFromShareKit === "function") {
        api.unstageAssetsFromShareKit(list, { _fromUniversalCart: true });
      }
      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.unstageZoteroShareKitAssets === "function") {
        AporiaPipelineGuideZotero.unstageZoteroShareKitAssets(window, list, { _fromTriageSync: true });
      }
    }
    if (!skipRender) render();
  }

  function clearStagedAssets({ skipRender = false, skipUniversalSync = false } = {}) {
    selectedAssetIds.clear();
    shareCart = Object.assign({}, ensureShareCart(), { stagedAssetIds: [] });
    if (!skipUniversalSync) {
      if (api && typeof api.clearShareKitCart === "function") {
        api.clearShareKitCart({ _fromUniversalCart: true });
      }
      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.clearZoteroShareKitCart === "function") {
        AporiaPipelineGuideZotero.clearZoteroShareKitCart(window, { _fromTriageSync: true });
      }
    }
    if (!skipRender) render();
  }

  function getPackSummary() {
    const builtin =
      typeof TriageCore.getBuiltinDisciplinePacks === "function"
        ? TriageCore.getBuiltinDisciplinePacks()
        : TriageCore.BUILTIN_DISCIPLINE_PACKS || [];
    const saved = api && typeof api.getSavedPacks === "function" ? api.getSavedPacks() : [];
    const activeId = api && typeof api.getActiveStudyPackId === "function" ? api.getActiveStudyPackId() : "";
    return CommandCenterCore.summarizeAvailableStudyPacks({
      savedPacks: saved,
      vaultPacks: zoteroNotePacks,
      builtinPacks: builtin,
      activeStudyPackId: activeId,
    });
  }

  function getResolvedShareExtraPacks() {
    const cart = ensureShareCart();
    if (!cart.ingredients.includeSavedPacks) return [];
    const sum = getPackSummary();
    if (cart.packScope === "user") return sum.userPacks;
    if (cart.packScope === "active") return sum.activePack ? [sum.activePack] : [];
    return sum.allPacks;
  }

  function buildAllZoteroLivePrompts() {
    const allA = Array.isArray(researchAssets) ? researchAssets : [];
    const constellation = typeof api.getLiveConstellationContext === "function"
      ? api.getLiveConstellationContext()
      : { available: false, installed: false, clashes: [], bridges: [], clusters: [] };
    const scopeCtx = typeof api.resolveZoteroNotebookLMScopeSync === "function"
      ? api.resolveZoteroNotebookLMScopeSync(nlmScopeKey)
      : { scopeName: "Zotero Library", items: [], slot2Limitations: [], slot7Gaps: [] };
    const activeObjectives = (api.getResearchProfiles() || []).filter((p) => p && !p.archived);
    const stats = triageAnalytics || CommandCenterCore.computeCorpusTriageStats({
      items: scopeCtx.items,
      assets: allA,
      profiles: activeObjectives,
    });
    const activeLedger = typeof api.getActiveNotebookLMLedger === "function" ? api.getActiveNotebookLMLedger() : { id: "default", label: "Default", syncedHashes: {} };
    const delta = CommandCenterCore.computeNotebookLMDelta(scopeCtx.items, { notebooks: { [activeLedger.id]: activeLedger } }, activeLedger.id);
    const prompts = CommandCenterCore.NOTEBOOKLM_TEMPLATES.map((tpl) => ({
      id: tpl.id,
      label: tpl.label,
      description: tpl.description,
      text: CommandCenterCore.generateNotebookLMPrompt(tpl.id, {
        scopeName: scopeCtx.scopeName,
        isDelta: nlmPacketMode === "delta",
        deltaCount: delta.deltaCount,
        totalSources: scopeCtx.items.length,
        items: scopeCtx.items,
        objectives: activeObjectives,
        slot2Limitations: scopeCtx.slot2Limitations,
        slot7Gaps: scopeCtx.slot7Gaps,
        blindSpots: stats.blindSpots || [],
        authorConcentration: stats.authorConcentration || null,
        constellation,
      }),
    }));
    return { scopeName: scopeCtx.scopeName, prompts };
  }

  function buildAnalyticsFilesForShare(stats, scopeLabel, dateISO) {
    const ing = ensureShareCart().ingredients;
    const out = [];
    const tax = api.resolveTaxonomy();
    const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
    const liveConstellation = api.getLiveConstellationContext ? api.getLiveConstellationContext(libID) : null;
    const liveIrr = team.irr || null;
    if (ing.includeExecutivePoster) {
      try {
        const posterOpts = {
          taxonomy: tax,
          theme: analyticsTheme,
          scopeName: scopeLabel,
          dateISO,
          bucket: analyticsVelocityBucket,
          irrResult: liveIrr,
          constellation: liveConstellation,
        };
        const pdfRes = CommandCenterCore.renderAnalyticsChartPDF("executive_one_pager", stats, posterOpts);
        if (pdfRes && pdfRes.bytes) {
          out.push({
            fileName: `Executive_Poster_${dateISO}.pdf`,
            bytes: pdfRes.bytes,
            posterSpec: { chartId: "executive_one_pager", stats, opts: posterOpts },
          });
        }
      } catch (_) {}
    }
    if (ing.includeOledBrief) {
      try {
        const html = CommandCenterCore.renderAnalyticsBriefHTML(stats, {
          activeChartId: activeAnalyticsChartId,
          taxonomy: tax,
          title: "OLED Research Progress Brief",
          scopeName: scopeLabel,
          dateISO,
          irrResult: liveIrr,
          constellation: liveConstellation,
        });
        if (html) out.push({ fileName: `OLED_Progress_Brief_${dateISO}.html`, textContent: html });
      } catch (_) {}
    }
    if (ing.includePrismaFunnel) {
      try {
        const svgRes = CommandCenterCore.renderAnalyticsChartSVG("prisma_funnel", stats, {
          taxonomy: tax,
          theme: analyticsTheme,
          scopeName: scopeLabel,
          dateISO,
        });
        if (svgRes && svgRes.svg) out.push({ fileName: `PRISMA_Funnel_${dateISO}.svg`, textContent: svgRes.svg });
      } catch (_) {}
    }
    return out;
  }

  function buildChronicleFilesForShare(dateISO) {
    const cart = ensureShareCart();
    const ing = cart.ingredients;
    const sliceLevels = Array.isArray(cart.chronicleSliceLevels) ? cart.chronicleSliceLevels : [];
    if (!ing.includeStudyChronicle && !ing.includeChronicleSlices && sliceLevels.length === 0) {
      return [];
    }
    const core =
      (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
      (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.getCore && AporiaPipelineGuideZotero.getCore());
    const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
    if (!core || typeof AporiaPipelineGuideZotero === "undefined" || typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime !== "function") {
      return [];
    }
    const zRt = AporiaPipelineGuideZotero.getZoteroChronicleRuntime(zHost, core);
    const chron = zRt.getDisplayedChronicle();
    if (!chron) return [];
    const traffic = zRt.getTrafficLights(chron);
    const theme = analyticsTheme === "light" ? "light" : "dark";
    const safeStudy = core.sanitizeChronicleStudyName(chron.studyName);
    const out = [];

    if (ing.includeStudyChronicle) {
      try {
        out.push({
          fileName: `${safeStudy} - Study Chronicle.md`,
          textContent: core.formatOverallStudyChronicleMD(chron),
        });
      } catch (_) {}
      try {
        const svg = core.renderChronicleExecutiveFunnelSVG(chron, traffic, theme);
        if (svg) out.push({ fileName: `${safeStudy}_Executive_Funnel_${dateISO}.svg`, textContent: svg });
      } catch (_) {}
      try {
        const appMd = core.buildChronicleMethodsAppendixMD(chron, traffic);
        if (appMd) out.push({ fileName: `${safeStudy}_Methods_Appendix_${dateISO}.md`, textContent: appMd });
      } catch (_) {}
    }

    const targetSpecs = [];
    if (ing.includeChronicleSlices) {
      const recorded = core.CHRONICLE_LEVEL_SPECS.filter((sp) => chron.levels && chron.levels[sp.code] && chron.levels[sp.code].hasRun);
      if (recorded.length > 0) targetSpecs.push(...recorded);
      else if (sliceLevels.length > 0) {
        for (const lvl of sliceLevels) {
          const sp = core.CHRONICLE_LEVEL_SPECS.find((s) => s.code === lvl);
          if (sp) targetSpecs.push(sp);
        }
      } else {
        targetSpecs.push(...core.CHRONICLE_LEVEL_SPECS.slice(0, 1));
      }
    } else if (sliceLevels.length > 0) {
      for (const lvl of sliceLevels) {
        const sp = core.CHRONICLE_LEVEL_SPECS.find((s) => s.code === lvl);
        if (sp) targetSpecs.push(sp);
      }
    }

    for (const sp of targetSpecs) {
      try {
        const lv = (chron.levels && chron.levels[sp.code]) || { levelCode: sp.code, hasRun: false };
        out.push({
          fileName: `${safeStudy} ${sp.fileToken}.md`,
          subFolder: "Stage_Slices",
          textContent: core.formatSingleLevelChronicleMD(chron, lv),
        });
      } catch (_) {}
    }
    return out;
  }

  let attachedQualitativeCodebook = null; // { codeCount, qdcXml, fileName }

  function resolveZoteroQualitativeCodebookForShare() {
    if (attachedQualitativeCodebook && attachedQualitativeCodebook.qdcXml) {
      return attachedQualitativeCodebook;
    }
    const normalizeLive = (live) => {
      if (!live) return null;
      const qdcXml = String(live.qdcXml || live.xml || "").trim();
      if (!qdcXml || (!(Number(live.codeCount) > 0) && !/<Code\b/i.test(qdcXml))) return null;
      return Object.assign({}, live, { qdcXml, xml: qdcXml });
    };
    try {
      const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      const qs = zHost && zHost.QualitativeStudio;
      if (qs && typeof qs.getQualitativeCodebookPayload === "function") {
        const norm = normalizeLive(qs.getQualitativeCodebookPayload());
        if (norm) return norm;
      }
      const reg = zHost && zHost.ResearcherSuiteRegistry;
      const regQs = reg && typeof reg.getPlugin === "function" ? reg.getPlugin("zotero-qualitative-studio@asstrole") || reg.getPlugin("zotero-qualitative-studio") : null;
      if (regQs && typeof regQs.getQualitativeCodebookPayload === "function") {
        const norm = normalizeLive(regQs.getQualitativeCodebookPayload());
        if (norm) return norm;
      }
    } catch (_) {}
    return null;
  }

  function buildActiveShareExportPayload(sharePack, allAssets) {
    const ing = ensureShareCart().ingredients;
    const qualCb = ing.includeQdc ? resolveZoteroQualitativeCodebookForShare() : null;
    const dateISO = new Date().toISOString().slice(0, 10);
    const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
    const caps = team.info && team.info.caps ? team.info.caps : api.inspectZoteroLibraryCapabilities(libID);
    const scopeLabel = (team.info && team.info.collectionName) || caps.libraryName || "Zotero Library";
    const stats =
      triageAnalytics ||
      CommandCenterCore.computeCorpusTriageStats({
        corpusItems: Array.isArray(api._lastCorpusItems) ? api._lastCorpusItems : [],
        assets: allAssets,
        objectives: api.getResearchProfiles(),
        saturation: corpusSaturation || [],
        taxonomy: api.resolveTaxonomy(),
      });
    const extraPacks = getResolvedShareExtraPacks();
    const notebookLMPrompts = ing.includeNlmPrompts ? buildAllZoteroLivePrompts().prompts : [];
    const selectedAssets = ing.includeAssets ? (allAssets || []).filter((a) => selectedAssetIds.has(a.id)) : [];
    const methodsMarkdown = ing.includeMethodsBoilerplate
      ? CommandCenterCore.buildMethodsTransparencyMD(sharePack, { saturation: corpusSaturation, corpusStats, dateISO })
      : "";
    const analyticsFiles = buildAnalyticsFilesForShare(stats, scopeLabel, dateISO);
    const chronicleFiles = buildChronicleFilesForShare(dateISO);
    const previewTree = CommandCenterCore.buildShareKitZipPreviewTree(sharePack, {
      dateISO,
      includeObjectives: ing.includeObjectives,
      includeQdc: ing.includeQdc,
      includeHtml: ing.includeHtml,
      includeJson: ing.includeJson,
      includeMethodsBoilerplate: ing.includeMethodsBoilerplate,
      extraPacks,
      notebookLMPrompts,
      includeNlmPrompts: ing.includeNlmPrompts,
      selectedAssets,
      analyticsFiles,
      includeExecutivePoster: ing.includeExecutivePoster,
      includeOledBrief: ing.includeOledBrief,
      includePrismaFunnel: ing.includePrismaFunnel,
      includeStudyChronicle: ing.includeStudyChronicle,
      includeChronicleSlices: ing.includeChronicleSlices,
      chronicleSliceLevels: ensureShareCart().chronicleSliceLevels || [],
      chronicleFiles,
      qualitativeCodebook: qualCb,
    });
    return {
      format: shareFormat,
      includeQdc: ing.includeQdc,
      includeHtml: ing.includeHtml,
      includeJson: ing.includeJson,
      includeObjectives: ing.includeObjectives,
      includeMethodsBoilerplate: ing.includeMethodsBoilerplate,
      methodsMarkdown,
      extraPacks,
      notebookLMPrompts,
      selectedAssets,
      analyticsFiles,
      chronicleFiles,
      qualitativeCodebook: qualCb,
      structuredLayout: true,
      expectedFileCount: previewTree.totalFiles,
    };
  }

  async function exportAndDraftShareKitEmail(sharePack, opts) {
    const savedPath = await api.exportColleagueShareKitViaPicker(window, sharePack, opts);
    if (!savedPath) return;
    lastExportedShareKitPath = savedPath;
    const revealed = typeof api.revealLocalFilePath === "function" && api.revealLocalFilePath(savedPath);
    const fName = String(savedPath).replace(/\\/g, "/").split("/").pop() || "Colleague_Share_Kit.zip";
    const subject = encodeURIComponent(`Research Share Kit: ${sharePack.name} (v${sharePack.version})`);
    const body = [
      `Hi,`,
      ``,
      `I am sharing our Research Share Kit "${sharePack.name}" (v${sharePack.version}) containing our 9-slot taxonomy and ${sharePack.objectives.length} Research Objective(s).`,
      opts.includeQdc ? `- REFI-QDA 1.0 Codebook (/01_Codebook/Codebook_CAQDAS.qdc)` : "",
      opts.includeMethodsBoilerplate ? `- Methods Transparency Protocol (/01_Codebook/Methods_Coding_Protocol.md)` : "",
      opts.extraPacks.length ? `- ${opts.extraPacks.length} Study Pack(s) (/02_Objectives/Study_Packs/)` : "",
      opts.notebookLMPrompts.length ? `- ${opts.notebookLMPrompts.length} NotebookLM grounded prompt(s) (/03_Prompts/)` : "",
      opts.selectedAssets.length ? `- ${opts.selectedAssets.length} research asset(s) & triaged study file(s) (/04_Triaged_Studies/)` : "",
      opts.analyticsFiles.length ? `- ${opts.analyticsFiles.length} analytics poster / brief file(s) (/05_Analytics/)` : "",
      opts.chronicleFiles && opts.chronicleFiles.length ? `- ${opts.chronicleFiles.length} Study Chronicle L0–L5 file(s) (/06_Study_Chronicle/)` : "",
      ``,
      `Attachment: ${fName}`,
      `Open Methodology_Handout.html or OLED_Progress_Brief.html in any browser, or load the .zip in Aporia Atelier Command Center.`,
    ]
      .filter((ln, i, arr) => !(ln === "" && arr[i - 1] === ""))
      .join("\n");
    const mailtoUri = `mailto:?subject=${subject}&body=${encodeURIComponent(body)}`;
    if (io?.Zotero?.launchURL) io.Zotero.launchURL(mailtoUri);
    showStatus(
      revealed
        ? `✉️ Opened email draft & revealed ${fName} in your file manager (drag-drop it to attach — mailto: links cannot auto-attach files).`
        : `✉️ Opened email draft. Attach ${savedPath} (mailto: links cannot auto-attach files).`
    );
  }

  function getUnifiedPacks() {
    const builtin =
      typeof TriageCore.getBuiltinDisciplinePacks === "function"
        ? TriageCore.getBuiltinDisciplinePacks()
        : TriageCore.BUILTIN_DISCIPLINE_PACKS || [];
    return CommandCenterCore.listUnifiedPacks({
      savedPacks: api.getSavedPacks(),
      vaultPacks: zoteroNotePacks,
      builtinPacks: builtin,
    });
  }

  function appendSvgNodeSafely(host, svgString) {
    if (!host || !svgString || typeof DOMParser !== "function") return;
    try {
      const doc = new DOMParser().parseFromString(String(svgString), "image/svg+xml");
      const root = doc && doc.documentElement;
      if (root && root.nodeName && root.nodeName.toLowerCase() === "svg") {
        host.appendChild(document.importNode(root, true));
      }
    } catch (_) {}
  }

  function recomputeTriageAnalytics() {
    try {
      triageAnalytics = CommandCenterCore.computeCorpusTriageStats({
        corpusItems: Array.isArray(api._lastCorpusItems) ? api._lastCorpusItems : [],
        assets: researchAssets || [],
        objectives: api.getResearchProfiles(),
        saturation: corpusSaturation || [],
        taxonomy: api.resolveTaxonomy(),
      });
    } catch (_) {
      triageAnalytics = null;
    }
  }

  async function refreshData({ rescanLibrary = false } = {}) {
    if (rescanLibrary) {
      try {
        const sat = await api.scanLibraryCorpusForSaturation();
        corpusSaturation = sat.saturation || [];
        corpusStats = sat.corpusStats || { paperCount: 0, passageCount: 0, tier1Count: 0 };
      } catch (_) {
        corpusSaturation = [];
      }
      try {
        const notes = await api.listSavedMethodologyNotes();
        const packs = [];
        for (const n of notes || []) {
          if (n.tag !== "#methodology-pack") continue;
          try {
            const parsed = CommandCenterCore.parseColleagueImportPayload(n.html, { triageCore: TriageCore });
            if (parsed && (parsed.palette || (parsed.objectives && parsed.objectives.length))) {
              packs.push(
                CommandCenterCore.normalizeStudyPack(
                  {
                    id: `znote_${n.key}`,
                    name: parsed.title || n.label,
                    palette: parsed.palette || api.resolveTaxonomy().slots,
                    objectives: parsed.objectives || [],
                    batchDefaults: parsed.batchDefaults || {},
                    sourcePath: n.key,
                  },
                  { builtIn: false, origin: "notes" }
                )
              );
            }
          } catch (_) {}
        }
        zoteroNotePacks = packs;
      } catch (_) {
        zoteroNotePacks = [];
      }
      try {
        hydrateSelectionFromSharedCart();
        researchAssets = typeof api.scanZoteroResearchAssets === "function" ? await api.scanZoteroResearchAssets() : [];
        hydrateSelectionFromSharedCart();
        const validIds = new Set(researchAssets.map((a) => a.id));
        for (const id of [...selectedAssetIds]) {
          if (!validIds.has(id)) selectedAssetIds.delete(id);
        }
        syncCartStagedFromSelection();
      } catch (_) {
        researchAssets = [];
      }
    } else if (Array.isArray(api._lastCorpusItems)) {
      corpusSaturation = CommandCenterCore.computeObjectiveSaturation(
        api.getResearchProfiles(),
        api._lastCorpusItems
      );
    }
    recomputeTriageAnalytics();
    try {
      await refreshTeamContext();
    } catch (_) {}
    render();
  }

  function openObjectiveStudio(profile) {
    let resolved = profile;
    if (typeof profile === "string") {
      const pid = profile.trim();
      resolved =
        (api && typeof api.getResearchProfileById === "function" && api.getResearchProfileById(pid)) ||
        CommandCenterCore.normalizeCommandCenterObjectives((api && api.getResearchProfiles && api.getResearchProfiles()) || []).find((x) => x.id === pid) ||
        null;
      if (!resolved) return;
    }
    if (resolved) {
      editingIsNew = false;
      editingObjectiveId = resolved.id;
      editingDraft = JSON.parse(JSON.stringify(resolved));
    } else {
      editingIsNew = true;
      const newId = `prof_${Date.now().toString(36)}`;
      editingObjectiveId = newId;
      const curList = api.getResearchProfiles();
      editingDraft = CommandCenterCore.normalizeCommandCenterObjective({
        id: newId,
        name: "",
        color:
          CommandCenterCore.OBJECTIVE_COLOR_SWATCHES[
            curList.length % CommandCenterCore.OBJECTIVE_COLOR_SWATCHES.length
          ],
        studyTag: "",
        version: "1.0",
        objective: "",
        contextBrief: "",
        boundaryCriteria: "",
        lensEntries: [],
        sources: [],
        enabled: true,
        enabledInBatch: true,
        enabledInPreview: true,
        enabledInConstellation: true,
      });
    }
    studioDistillPreview = null;
    studioScaffoldState = null;
    studioEditingBlankKey = "";
    studioCritiqueResult = null;
    studioAppliedCritiqueIds = new Set();
    studioNeotericResult = null;
    studioForkedNeotericIds = new Set();
    studioBusy = false;
    showRubricPreview = false;
    render();
  }

  function saveEditingObjective() {
    if (!editingDraft) return;
    if (!String(editingDraft.name || "").trim()) {
      showStatus("Give your Research Objective a title first.", true);
      return;
    }
    const cleanEntries = (Array.isArray(editingDraft.lensEntries) ? editingDraft.lensEntries : [])
      .filter((l) => l && String(l.name || "").trim())
      .map((l) => ({ name: String(l.name).trim(), description: String(l.description || "").trim() }));
    const nextObj = CommandCenterCore.normalizeCommandCenterObjective(
      Object.assign({}, editingDraft, {
        lensEntries: cleanEntries,
        lenses: cleanEntries.map((l) => l.name),
        updatedAt: new Date().toISOString(),
      })
    );
    const list = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
    const idx = list.findIndex((p) => p.id === nextObj.id);
    if (idx >= 0) list[idx] = nextObj;
    else list.unshift(nextObj);
    api.setResearchProfiles(list);
    editingDraft = null;
    editingObjectiveId = null;
    showStatus(`Saved Research Objective “${nextObj.name}”.`);
  }

  function loadDiffFromParsed(parsedIncoming) {
    const curState = api.getCommandCenterWorkspaceState();
    const diff = CommandCenterCore.diffMethodologyImport(curState, parsedIncoming);
    diffResult = diff;
    diffErrorMsg = "";
    diffWrongChronicleMd = "";
    diffBundledChronicleMd = String((parsedIncoming && parsedIncoming.bundledChronicleMd) || "");
    diffSelectedKeys = new Set();
    for (const s of diff.slots) {
      if (s.status !== "unchanged") diffSelectedKeys.add(s.key);
    }
    for (const o of diff.objectives) {
      if (o.status !== "unchanged") diffSelectedKeys.add(o.key);
    }
  }

  function resolveSharePack(profiles, packs) {
    const activeTax = api.resolveTaxonomy();
    if (shareTargetKey.startsWith("pack:")) {
      const id = shareTargetKey.slice(5);
      const found = packs.find((p) => p.id === id);
      if (found) return found;
    }
    if (shareTargetKey.startsWith("obj:")) {
      const id = shareTargetKey.slice(4);
      const found = profiles.find((p) => p.id === id);
      if (found) {
        return CommandCenterCore.createStudyPackFromWorkspace({
          id: `share_${found.id}`,
          name: found.name,
          description: found.objective,
          version: found.version || "1.0",
          palette: activeTax.slots,
          objectives: [found],
          batchDefaults: api.getCurrentBatchDefaults(),
        });
      }
    }
    return CommandCenterCore.createStudyPackFromWorkspace({
      id: "active-workspace",
      name: "Active Zotero Researcher Workspace",
      description: "Current 9-slot semantic taxonomy and active Research Objectives",
      version: "1.0",
      palette: activeTax.slots,
      objectives: profiles.filter((p) => !p.archived),
      batchDefaults: api.getCurrentBatchDefaults(),
    });
  }

  function render() {
    const root = document.getElementById("tpt-cc-root");
    if (!root || !api || !CommandCenterCore) return;
    const curUiTheme = getUiTheme();
    root.setAttribute("data-theme", curUiTheme);
    if (document.documentElement) {
      document.documentElement.setAttribute("data-theme", curUiTheme);
      document.documentElement.style.colorScheme = curUiTheme;
    }
    const preserveScroll = lastRenderedTab === activeTab;
    const scrollSelectors = [
      ".tpt-cc-body-scroll",
      ".tpt-cc-table-wrap",
      ".tpt-cc-matrix-pane",
      ".tpt-cc-studio-body",
      ".tpt-cc-cart-body",
      ".tpt-cc-cart-staged-list",
      ".tpt-cc-transfer-list",
      ".tpt-cc-handyman-list-full",
    ];
    const savedScrolls = preserveScroll
      ? scrollSelectors.map((sel) =>
          Array.from(root.querySelectorAll(sel)).map((el) => ({
            top: el.scrollTop,
            left: el.scrollLeft,
          }))
        )
      : null;
    while (root.firstChild) root.removeChild(root.firstChild);
    analyticsTheme = getUiTheme();
    if (typeof root.setAttribute === "function") {
      root.setAttribute("data-theme", analyticsTheme);
      root.setAttribute("data-aa-theme", analyticsTheme);
    }
    if (typeof document !== "undefined" && document.documentElement && typeof document.documentElement.setAttribute === "function") {
      document.documentElement.setAttribute("data-theme", analyticsTheme);
      document.documentElement.setAttribute("data-color-scheme", analyticsTheme);
      document.documentElement.setAttribute("data-aa-theme", analyticsTheme);
    }

    const profiles = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
    const activeProfiles = profiles.filter((p) => !p.archived);
    const armedCount = activeProfiles.filter((p) => p.enabledInBatch !== false).length;
    const packs = getUnifiedPacks();
    const savedPalettes = api.getSavedPalettes();
    const snapshots = api.getWorkspaceSnapshots();
    const activeTax = api.resolveTaxonomy();
    const peers = api.getSuitePalettePeers();
    const driftInfo = CommandCenterCore.computeSuitePaletteDrift(activeTax.slots, peers);
    const driftedObjs = activeProfiles.filter((p) => CommandCenterCore.isObjectiveDrifted(p)).length;
    const totalDrift = driftInfo.driftedCount + driftedObjs;
    const allAssets = Array.isArray(researchAssets) ? researchAssets : [];
    const supersededCount = allAssets.filter((a) => a.isSuperseded).length;

    // ── Header ───────────────────────────────────────────────────────────────
    const header = h("div", { cls: "tpt-cc-header" });
    const titleBlock = h("div", { cls: "tpt-cc-title-block" });
    const titleTop = h("div", { cls: "tpt-cc-title-top aa-uhead is-workspace" });
    titleTop.setAttribute("data-aa-tone", "triage");
    const logoCol = h("div", { cls: "aa-logo-stage-col aa-uhead-logo-col tpt-cc-header-logo-col" });
    logoCol.appendChild(
      h("img", {
        src: "chrome://taxonomy-triage/content/icons/logo-bento.svg",
        width: "76",
        height: "46",
        alt: "",
        cls: "tpt-logo-graphic aa-uhead-bento",
      })
    );
    if (window.AporiaPipelineGuideZotero) {
      window.AporiaPipelineGuideZotero.appendStagePill(document, logoCol, "l2", { micro: true });
    }
    titleTop.classList.add("aa-uhead-host");
    titleTop.setAttribute("data-aa-tone", "triage");
    titleTop.appendChild(logoCol);
    const titleStack = h("div", { cls: "aa-zws-title-stack aa-uhead-stack" });
    titleStack.setAttribute("data-aa-tone", "triage");
    const cmdTitleEl = h("h2", { cls: "aa-zws-title aa-uhead-title" }, "Aporia Atelier Command Center");
    titleStack.appendChild(cmdTitleEl);
    titleTop.appendChild(titleStack);
    if (window.AporiaPipelineGuideZotero) {
      if (typeof window.AporiaPipelineGuideZotero.recordZoteroWorkspaceNav === "function") {
        const curTab = activeTab;
        const curSub = shareSubTab;
        window.AporiaPipelineGuideZotero.recordZoteroWorkspaceNav(document, `tab:${curTab}:${curSub}`, () => {
          activeTab = curTab;
          shareSubTab = curSub;
          render();
        });
      }
      if (typeof window.AporiaPipelineGuideZotero.bindF4DoctorShortcut === "function") {
        window.AporiaPipelineGuideZotero.bindF4DoctorShortcut(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Aporia Atelier Command Center (Zotero)",
          getContext: () => ({ activeTab }),
        });
      }
      if (typeof window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill === "function") {
        window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill(document, cmdTitleEl, "l2", {
          tone: "triage",
          selfTarget: "command-center",
          showWorkspaceRow: true,
        });
      }
    }
    const topOrbWrap = h("div", { cls: "tpt-cc-brand-right" });
    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.createBetaBadge === "function") {
      topOrbWrap.appendChild(
        AporiaPipelineGuideZotero.createBetaBadge(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Aporia Atelier Command Center (Zotero)",
        })
      );
    }
    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.createCaptureCartButton === "function") {
      topOrbWrap.appendChild(
        AporiaPipelineGuideZotero.createCaptureCartButton(document, {
          compact: true,
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Aporia Atelier Command Center (Zotero)",
          compartment: activeTab === "share" || activeTab === "assets" ? "share" : undefined,
        })
      );
    }
    if (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.createDoctorIconButton) {
      topOrbWrap.appendChild(
        AporiaPipelineGuideZotero.createDoctorIconButton(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Aporia Atelier Command Center (Zotero)",
          getContext: () => ({ activeTab }),
        })
      );
    }
    const headerGuideBtn =
      typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.createGuideIconButton
        ? AporiaPipelineGuideZotero.createGuideIconButton(document, {
            active: activeGuideTabId === activeTab,
            title:
              activeTab === "chronicle"
                ? "Open complete Study Chronicle & Level Process Guide"
                : "Toggle the visual Guide for the active Command Center tab",
            onClick: () => {
              if (activeTab === "chronicle" && typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
                AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, "overview");
                return;
              }
              activeGuideTabId = activeGuideTabId === activeTab ? "" : activeTab;
              render();
            },
          })
        : h(
            "button",
            {
              type: "button",
              cls: `aa-guide-icon-btn${activeGuideTabId === activeTab ? " is-active" : ""}`,
              title: "Toggle the visual Guide for the active Command Center tab",
            },
            "?"
          );
    if (typeof AporiaPipelineGuideZotero === "undefined" || !AporiaPipelineGuideZotero.createGuideIconButton) {
      headerGuideBtn.addEventListener("click", () => {
        activeGuideTabId = activeGuideTabId === activeTab ? "" : activeTab;
        render();
      });
    }
    topOrbWrap.appendChild(headerGuideBtn);
    const aaCornerSeal = h("button", {
      type: "button",
      cls: "tpt-aa-corner-seal",
      title: "Aporia Atelier — Click for L0 → L5 Suite & Active Study menu · Shift+Click for Command Center",
    });
    aaCornerSeal.appendChild(
      h("img", {
        src: "chrome://taxonomy-triage/content/icons/aporia-atelier.svg",
        width: "22",
        height: "22",
        alt: "",
      })
    );
    aaCornerSeal.addEventListener("click", () => {
      activeTab = "cockpit";
      render();
    });
    topOrbWrap.appendChild(aaCornerSeal);
    titleTop.appendChild(topOrbWrap);
    titleBlock.appendChild(titleTop);

    const titleMeta = h("div", { cls: "tpt-cc-title-meta" });
    titleMeta.appendChild(
      h(
        "span",
        { cls: totalDrift > 0 ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge tpt-cc-badge-ok" },
        `${activeProfiles.length} objective${activeProfiles.length === 1 ? "" : "s"} · ${armedCount} armed · ${packs.length} packs · ${allAssets.length} asset${allAssets.length === 1 ? "" : "s"}${supersededCount > 0 ? ` (${supersededCount} older)` : ""} · ${totalDrift} drift`
      )
    );
    if (team.info && team.info.caps) {
      const c = team.info.caps;
      const capPill = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-badge ${c.mode === "group_readonly" || c.mode === "library_readonly" ? "tpt-cc-badge-warn" : "tpt-cc-badge-ok"}`,
          title: `${c.advisoryText} (open Team & IRR)`,
        },
        `👥 ${c.badgeLabel}${c.isGroup ? ` · #coder-${api.getCoderId()}` : ""}${team.pin && team.pin.hasStandard && !team.pin.inSync ? ` · 📌 v${team.pin.version} [Sync]` : ""}`
      );
      capPill.addEventListener("click", () => {
        activeTab = "cockpit";
        render();
      });
      titleMeta.appendChild(capPill);
    }
    titleBlock.appendChild(titleMeta);
    header.appendChild(titleBlock);

    const acts = h("div", { cls: "tpt-cc-btn-row" });
    const hasConstellation =
      typeof api.isConstellationInstalled === "function"
        ? api.isConstellationInstalled()
        : Boolean(io && io.Zotero && io.Zotero.TaxonomyConstellation);
    if (hasConstellation) {
      const conBtn = h(
        "button",
        { type: "button", cls: "tpt-cc-btn tpt-cc-btn-constellation", title: "Open Taxonomy Constellation Epistemic Synthesis window" },
        "🌌 Constellation"
      );
      conBtn.addEventListener("click", () => {
        if (typeof api.openConstellationWorkspace === "function") {
          const ok = api.openConstellationWorkspace(window);
          if (!ok) render();
        } else {
          io?.Zotero?.TaxonomyConstellation?.api?.openConstellationWindow?.({
            parentWin: io?.Zotero?.getMainWindow?.() || window,
          });
        }
      });
      acts.appendChild(conBtn);
    }
    const newObjBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "+ New Objective");
    newObjBtn.addEventListener("click", () => {
      activeTab = "objectives";
      openObjectiveStudio(null);
    });
    acts.appendChild(newObjBtn);

    const savePackBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "📸 Save Current as Pack");
    savePackBtn.addEventListener("click", () => {
      activeTab = "packs";
      showSavePackBar = true;
      render();
    });
    acts.appendChild(savePackBtn);

    if (snapshots.length > 0) {
      const restBtn = h(
        "button",
        { type: "button", cls: "tpt-cc-btn", title: "Open Snapshot Time-Machine to inspect & compare saved workspace states before restoring (never modifies vault notes or PDFs)" },
        `↩ Time-Machine… (${snapshots.length})`
      );
      restBtn.addEventListener("click", () => {
        openSnapshotTimeMachine(snapshots[0].id);
      });
      acts.appendChild(restBtn);
    }

    const handymanPill = CommandCenterCore.computeHandymanPassiveBadge({
      audit: handymanAudit,
      driftInfo,
      assets: allAssets,
      objectiveDriftCount: driftedObjs,
    });
    const handymanBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-btn tpt-cc-btn-handyman is-${handymanPill.tone}`,
        title: handymanPill.tooltip,
      },
      handymanPill.label
    );
    handymanBtn.addEventListener("click", () => {
      openHandymanWorkbench({ autoSweep: true });
    });
    acts.appendChild(handymanBtn);

    if (activeTab && activeTab !== "share") {
      lastDomainTab = activeTab;
    }
    const cartCounts = CommandCenterCore.countShareKitCartItems(ensureShareCart(), {
      assets: allAssets,
      recordedChronicleLevels: getRecordedChronicleLevelSet(),
    });
    const zStoreCta =
      typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroShareKitCartStore === "function"
        ? AporiaPipelineGuideZotero.getZoteroShareKitCartStore(window)
        : null;
    const zGlobalCartCnt = zStoreCta && Array.isArray(zStoreCta.items) ? zStoreCta.items.length : 0;
    const stagedDeliverables = Math.max(Number(cartCounts.stagedAssetsCount || 0), zGlobalCartCnt);
    const isShareConsoleActive = activeTab === "share";
    const returnTabKey = lastDomainTab && lastDomainTab !== "share" ? lastDomainTab : "cockpit";
    const DOMAIN_TAB_TITLES = {
      cockpit: "🛰️ Cockpit",
      palettes: "🎨 Palettes",
      objectives: "🎯 Objectives",
      packs: "📦 Study Packs",
      assets: "🗂️ Assets",
      notebooklm: "📓 NotebookLM",
      analytics: "📊 Analytics & Posters",
      chronicle: "📜 Study Chronicle",
    };
    const returnDomainLabel = DOMAIN_TAB_TITLES[returnTabKey] || "🛰️ Cockpit";
    const shareBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-btn tpt-cc-btn-cta tpt-cc-share-cta${stagedDeliverables > 0 ? " has-staged" : ""}${isShareConsoleActive ? " is-active" : ""}`,
        "aria-pressed": isShareConsoleActive ? "true" : "false",
        title: isShareConsoleActive
          ? `Active Global Console: 6-Bay Package Builder, Global Cart & Co-Author Diff — click again to return to ${returnDomainLabel} · Shift+Click for quick Global [🛒] Cart drawer`
          : stagedDeliverables > 0
            ? `${stagedDeliverables} staged deliverable(s) (+ ${cartCounts.stagedIngredientsCount} active bay loadout option(s)) — open global 6-Bay Package & Share Console · Shift+Click for quick Global [🛒] Cart drawer`
            : `Open global 6-Bay Package & Share Console (${cartCounts.stagedIngredientsCount} active bay loadout option(s), .zip / .md / .qdc / OLED .html, Global Cart sync, Co-Author Diff & Methods Studio) · Shift+Click for quick Global [🛒] Cart drawer`,
      },
      stagedDeliverables > 0 ? `📦 Package & Share (${stagedDeliverables})` : "📦 Package & Share"
    );
    shareBtn.addEventListener("click", (ev) => {
      if (ev && ev.shiftKey && typeof window !== "undefined" && window.AporiaPipelineGuideZotero && typeof window.AporiaPipelineGuideZotero.openZoteroCaptureCartDrawer === "function") {
        window.AporiaPipelineGuideZotero.openZoteroCaptureCartDrawer(document, {
          initialCompartment: "share",
          anchorEl: shareBtn,
        });
        return;
      }
      if (activeTab === "share") {
        activeTab = lastDomainTab && lastDomainTab !== "share" ? lastDomainTab : "cockpit";
        render();
        return;
      }
      if (activeTab && activeTab !== "share") {
        lastDomainTab = activeTab;
      }
      activeTab = "share";
      shareSubTab = "builder";
      render();
    });
    acts.appendChild(shareBtn);
    header.appendChild(acts);
    root.appendChild(header);

    if (statusBanner && statusBanner.msg) {
      const sb = h(
        "div",
        { cls: statusBanner.isWarn ? "tpt-cc-status-banner is-warn" : "tpt-cc-status-banner" }
      );
      const dismissBtn = h(
        "button",
        {
          type: "button",
          cls: "tpt-cc-status-dismiss",
          title: "Dismiss notification",
          "aria-label": "Dismiss notification",
        },
        "×"
      );
      dismissBtn.addEventListener("click", () => {
        statusBanner = null;
        render();
      });
      sb.append(h("span", { cls: "tpt-cc-status-banner-msg" }, statusBanner.msg), dismissBtn);
      root.appendChild(sb);
    }

    // ── Segmented Tabs (8 Domain Workspaces; Package & Share promoted to global header CTA) ──
    const tabsBar = h("div", { cls: "tpt-cc-tabs", role: "tablist" });
    const tabs = [
      { id: "cockpit", label: "Cockpit & IRR" },
      { id: "palettes", label: `Palettes (${savedPalettes.length + 1})` },
      { id: "objectives", label: `Objectives (${activeProfiles.length})` },
      { id: "packs", label: `Packs (${packs.length})` },
      { id: "assets", label: `Assets (${allAssets.length})` },
      { id: "notebooklm", label: "NotebookLM" },
      { id: "analytics", label: "Analytics" },
      { id: "chronicle", label: "Chronicle" },
    ];
    for (const tab of tabs) {
      const b = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-tab-btn${activeTab === tab.id ? " is-active" : ""}`,
          role: "tab",
          "aria-selected": activeTab === tab.id ? "true" : "false",
          "data-tab-id": tab.id,
        },
        tab.label
      );
      b.addEventListener("click", () => {
        lastDomainTab = tab.id;
        activeTab = tab.id;
        render();
      });
      tabsBar.appendChild(b);
    }
    root.appendChild(tabsBar);

    const isMatrix = activeTab === "objectives" || activeTab === "packs" || activeTab === "assets";
    const body = h("div", { cls: isMatrix ? "tpt-cc-body tpt-cc-body-matrix" : "tpt-cc-body tpt-cc-body-scroll" });
    root.appendChild(body);

    // Bespoke miniature Bento-style SVG Page Header + ? Visual Guide on every tab
    try {
      renderTabPageBanner(body, activeTab);
    } catch (bannerErr) {
      io?.Zotero?.logError?.(bannerErr);
    }

    try {
      if (activeTab === "objectives") renderObjectivesTab(body, profiles);
      else if (activeTab === "chronicle") renderChronicleTab(body);
      else if (activeTab === "packs") renderPacksTab(body, packs, snapshots);
      else if (activeTab === "palettes") renderPalettesTab(body, savedPalettes, peers);
      else if (activeTab === "share") renderShareTab(body, profiles, packs);
      else if (activeTab === "assets") renderAssetsTab(body, allAssets);
      else if (activeTab === "analytics") renderAnalyticsTab(body, allAssets);
      else if (activeTab === "notebooklm") renderNotebookLMTab(body, profiles, allAssets);
      else renderCockpitTab(body, driftInfo);
    } catch (tabErr) {
      io?.Zotero?.logError?.(tabErr);
      const errCard = h("div", { cls: "tpt-cc-card" });
      errCard.appendChild(h("h3", { cls: "tpt-cc-card-title" }, "⚠️ Tab Render Recovery"));
      errCard.appendChild(
        h(
          "div",
          { cls: "tpt-cc-muted" },
          `An unexpected error occurred rendering this tab (${tabErr && tabErr.message ? tabErr.message : String(tabErr)}). Restarting Zotero clears stale startup bytecode caches after manual XPI updates.`
        )
      );
      body.appendChild(errCard);
    }

    // Standalone Resizable Pop-Out Authoring Studio Overlay
    if (studioPopoutOpen && editingDraft) {
      const overlay = h("div", { cls: "tpt-cc-overlay" });
      overlay.addEventListener("click", (ev) => {
        if (ev.target === overlay) {
          studioPopoutOpen = false;
          render();
        }
      });
      const modal = h("div", { cls: "tpt-cc-overlay-card is-wide-studio" });
      renderObjectiveStudio(modal, { isPopout: true });
      overlay.appendChild(modal);
      root.appendChild(overlay);
    }

    // Standalone Resizable Text / Boilerplate / Prompt Editor Overlay
    if (textPopoutSpec) {
      const spec = textPopoutSpec;
      const overlay = h("div", { cls: "tpt-cc-overlay" });
      overlay.addEventListener("click", (ev) => {
        if (ev.target === overlay) {
          textPopoutSpec = null;
          render();
        }
      });
      const modal = h("div", { cls: "tpt-cc-overlay-card is-text-popout" });
      const head = h("div", { cls: "tpt-cc-studio-head" });
      head.appendChild(h("h3", {}, spec.title || "Expanded Editor"));
      const hActs = h("div", { cls: "tpt-cc-btn-row" });
      const cpBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "📋 Copy");
      cpBtn.addEventListener("click", () => {
        if (typeof spec.onCopy === "function") spec.onCopy(spec.text);
        else if (copyToClipboard(spec.text)) showStatus(`📋 Copied ${spec.title || "text"} to clipboard.`);
      });
      hActs.appendChild(cpBtn);
      if (typeof spec.onSave === "function") {
        const svBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, spec.saveLabel || "💾 Save");
        svBtn.addEventListener("click", () => spec.onSave(spec.text));
        hActs.appendChild(svBtn);
      }
      const dkBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "◫ Dock");
      dkBtn.addEventListener("click", () => {
        textPopoutSpec = null;
        render();
      });
      hActs.appendChild(dkBtn);
      head.appendChild(hActs);
      modal.appendChild(head);

      const tBody = h("div", { cls: "tpt-cc-text-popout-body" });
      if (spec.subtitle) tBody.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-mb-8" }, spec.subtitle));
      const ta = h("textarea", {
        cls: "tpt-cc-textarea tpt-cc-text-popout-ta",
        placeholder: spec.placeholder || "",
      });
      ta.value = String(spec.text || "");
      ta.readOnly = !spec.editable;
      ta.addEventListener("input", () => {
        spec.text = ta.value;
        if (typeof spec.onInput === "function") spec.onInput(ta.value);
      });
      tBody.appendChild(ta);
      modal.appendChild(tBody);
      overlay.appendChild(modal);
      root.appendChild(overlay);
    }

    // Study Quick Peek Overlay
    if (quickPeekRun) {
      const run = quickPeekRun;
      const overlay = h("div", { cls: "tpt-cc-overlay" });
      overlay.addEventListener("click", (ev) => {
        if (ev.target === overlay) {
          quickPeekRun = null;
          render();
        }
      });
      const modal = h("div", { cls: "tpt-cc-overlay-card is-quick-peek" });
      const head = h("div", { cls: "tpt-cc-studio-head" });
      const headBrand = h("div", { cls: "tpt-cc-title-line" });
      headBrand.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/logo-bento.svg", width: "54", height: "33", alt: "" }));
      headBrand.appendChild(h("h3", {}, run.scopeName || "Study Quick Peek"));
      head.appendChild(headBrand);
      const hActs = h("div", { cls: "tpt-cc-btn-row" });
      if (run.publishedYear) hActs.appendChild(h("span", { cls: "tpt-cc-badge" }, `Published ${run.publishedYear}`));
      if (run.citekey) hActs.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-accent" }, `@${run.citekey}`));
      if (typeof AporiaPipelineGuideZotero !== "undefined") {
        if (typeof AporiaPipelineGuideZotero.createBetaBadge === "function") {
          hActs.appendChild(
            AporiaPipelineGuideZotero.createBetaBadge(document, {
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Study Quick Peek (Zotero)",
            })
          );
        }
        if (typeof AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
          hActs.appendChild(
            AporiaPipelineGuideZotero.createDoctorIconButton(document, {
              compact: true,
              stageId: "l2",
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Study Quick Peek (Zotero)",
            })
          );
        }
        if (typeof AporiaPipelineGuideZotero.createGuideIconButton === "function") {
          hActs.appendChild(
            AporiaPipelineGuideZotero.createGuideIconButton(document, {
              title: "Open Study Runs & Share Kit Guide",
              onClick: () => {
                quickPeekRun = null;
                activeGuideTabId = "studies";
                render();
              },
            })
          );
        }
      }
      const qpSeal = h("button", { type: "button", cls: "tpt-aa-corner-seal", title: "Aporia Atelier · Cockpit" });
      qpSeal.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/aporia-atelier.svg", width: "22", height: "22", alt: "" }));
      qpSeal.addEventListener("click", () => { quickPeekRun = null; activeTab = "cockpit"; render(); });
      hActs.appendChild(qpSeal);
      const closeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Close");
      closeBtn.addEventListener("click", () => { quickPeekRun = null; render(); });
      hActs.appendChild(closeBtn);
      head.appendChild(hActs);
      modal.appendChild(head);

      const qBody = h("div", { cls: "tpt-cc-qp-body" });
      const cov = run.coverage || CommandCenterCore.computeStudyRunCoverage(run.assets || []);
      const covRow = h("div", { cls: "tpt-cc-qp-cov-row tpt-cc-mb-8" });
      covRow.appendChild(h("span", { cls: "tpt-cc-muted" }, "Output Coverage: "));
      const covStrip = h("div", { cls: "tpt-cc-cov-strip" });
      for (const ch of cov.chips) {
        covStrip.appendChild(h("span", { cls: `tpt-cc-cov-chip${ch.present ? " is-present" : " is-missing"}`, title: ch.tooltip }, ch.key));
      }
      covRow.append(covStrip, h("span", { cls: "tpt-cc-muted" }, `${cov.presentCount}/${cov.totalSlots} (${cov.coveragePct}%) · ${run.totalSizeLabel || ""}`));
      qBody.appendChild(covRow);

      const listBox = h("div", { cls: "tpt-cc-confirm-list tpt-cc-mb-8" });
      for (const asset of run.assets || []) {
        const row = h("div", { cls: "tpt-cc-qp-asset-row" });
        const left = h("div", { cls: "tpt-cc-title-line" });
        const spec = getAssetTypeSpec(asset);
        left.append(h("span", { cls: `tpt-cc-type-pill ${spec.cls}` }, spec.label), h("span", { cls: "tpt-cc-qp-file" }, asset.title || asset.fileName));
        if (asset.isSuperseded) left.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn" }, "Older"));
        const right = h("div", { cls: "tpt-cc-btn-row" });
        right.appendChild(h("span", { cls: "tpt-cc-muted" }, `${asset.dateISO || "—"} · ${asset.sizeLabel || ""}`));
        const isStaged = selectedAssetIds.has(asset.id);
        const kitBtn = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-zshare-toggle-btn${isStaged ? " is-staged is-loaded-toggle" : ""}`,
            "aria-pressed": isStaged ? "true" : "false",
          },
          isStaged ? "✓ In Kit" : "🎁 + Kit"
        );
        kitBtn.addEventListener("click", () => {
          if (selectedAssetIds.has(asset.id)) unstageAssets([asset.id]);
          else stageAssets([asset.id]);
        });
        const openBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "Open");
        openBtn.addEventListener("click", () => api.openZoteroAsset(asset.itemID));
        right.append(kitBtn, openBtn);
        if (window.AporiaPipelineGuideZotero && typeof window.AporiaPipelineGuideZotero.pairZoteroButtonWithPopout === "function") {
          window.AporiaPipelineGuideZotero.pairZoteroButtonWithPopout(
            document,
            openBtn,
            () => api.openZoteroAsset(asset.itemID, { openInWindow: true }),
            { title: "Open asset in a standalone Zotero Reader / Note Editor window" }
          );
        }
        row.append(left, right);
        listBox.appendChild(row);
      }
      qBody.appendChild(listBox);

      const fActs = h("div", { cls: "tpt-cc-btn-row tpt-cc-modal-end" });
      const curAssets = (run.assets || []).filter((a) => !a.isSuperseded);
      const stAllBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, `+ Stage All Current (${curAssets.length || run.assets.length})`);
      stAllBtn.addEventListener("click", () => stageAssets((curAssets.length ? curAssets : run.assets).map((a) => a.id)));
      const bunBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "📦 Bundle Study (.zip)");
      bunBtn.addEventListener("click", async () => {
        try {
          const targets = curAssets.length ? curAssets : run.assets;
          const res = await api.bundleAndShareZoteroAssetsViaPicker(window, targets, { scopeName: run.scopeName });
          if (res) showStatus(`📦 Exported Study Run .zip: ${res.path}`);
        } catch (err) {
          showStatus(`Bundle failed: ${err.message}`, true);
        }
      });
      fActs.append(stAllBtn, bunBtn);
      qBody.appendChild(fActs);
      modal.appendChild(qBody);
      overlay.appendChild(modal);
      root.appendChild(overlay);
    }

    // Snapshot Time-Machine & Rollback Inspector Overlay
    if (snapshotModalState) {
      renderSnapshotTimeMachineOverlay(root, snapshots, packs);
    }

    // Handyman's Workbench V2 Overlay
    if (handymanModalState) {
      renderHandymanWorkbenchOverlay(root);
    }

    // Visual Tab Guide Overlay -> Complete 10-Tab Command Center Visual Studio Guide
    const tabGuides = CommandCenterCore && CommandCenterCore.COMMAND_CENTER_TAB_GUIDES;
    if (activeGuideTabId && tabGuides && tabGuides[activeGuideTabId]) {
      if (
        typeof AporiaPipelineGuideZotero !== "undefined" &&
        typeof AporiaPipelineGuideZotero.openStudioGuideDialog === "function" &&
        typeof CommandCenterCore.buildCommandCenterStudioGuideSpec === "function"
      ) {
        const launchTabId = activeGuideTabId;
        activeGuideTabId = "";
        queueMicrotask(() => {
          AporiaPipelineGuideZotero.openStudioGuideDialog(
            document,
            CommandCenterCore.buildCommandCenterStudioGuideSpec({ zoteroPort: getLiveZoteroPort() }),
            {
              initialTab: launchTabId,
              sourcePluginId: "zotero-taxonomy-triage@asstrole",
              sourcePluginName: "Aporia Atelier Command Center",
              actions: [
                {
                  label: "Switch to This Tab",
                  accent: true,
                  closeOnClick: true,
                  onClick: (ctx) => {
                    if (ctx.activeTab.id === "handyman") {
                      handymanModalState = { tab: "repairs", selectedIds: new Set() };
                      render();
                    } else {
                      activeTab = ctx.activeTab.id;
                      render();
                    }
                  },
                },
                {
                  label: "📖 Full 6-Tab Chronicle Guide",
                  whenTab: "chronicle",
                  closeOnClick: true,
                  onClick: () => {
                    if (typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
                      AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, "overview");
                    }
                  },
                },
              ],
            }
          );
        });
      } else {
        renderTabGuideOverlay(root, activeGuideTabId);
      }
    }

    lastRenderedTab = activeTab;
    if (savedScrolls) {
      const restoreScrolls = (onlyIfReset = false) => {
        scrollSelectors.forEach((sel, sIdx) => {
          const entries = savedScrolls[sIdx];
          if (!entries || !entries.length) return;
          const nextEls = root.querySelectorAll(sel);
          nextEls.forEach((el, idx) => {
            const saved = entries[idx];
            if (!saved || !el.isConnected) return;
            if (saved.top > 0 && (!onlyIfReset || el.scrollTop === 0)) el.scrollTop = saved.top;
            if (saved.left > 0 && (!onlyIfReset || el.scrollLeft === 0)) el.scrollLeft = saved.left;
          });
        });
      };
      restoreScrolls(false);
      if (typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(() => restoreScrolls(true));
      }
    }
  }

  function renderTabPageBanner(container, tabId) {
    const tabGuides = CommandCenterCore && CommandCenterCore.COMMAND_CENTER_TAB_GUIDES;
    const guide =
      CommandCenterCore && typeof CommandCenterCore.resolveCommandCenterTabGuide === "function"
        ? CommandCenterCore.resolveCommandCenterTabGuide(tabId, { zoteroPort: getLiveZoteroPort() })
        : tabGuides && tabGuides[tabId];
    if (!guide || typeof CommandCenterCore.renderTabBentoBannerSVG !== "function") return;
    const banner = h("div", { cls: "tpt-cc-page-banner" });
    banner.style.setProperty("--tpt-cc-banner-accent", guide.accent || "#38bdf8");

    const svgBox = h("div", { cls: "tpt-cc-page-banner-graphic" });
    appendSvgNodeSafely(
      svgBox,
      CommandCenterCore.renderTabBentoBannerSVG(tabId, { theme: getUiTheme(), variant: "banner" })
    );

    const copy = h("div", { cls: "tpt-cc-page-banner-copy" });
    const topRow = h("div", { cls: "tpt-cc-title-line" });
    topRow.appendChild(h("span", { cls: "tpt-cc-page-banner-kicker" }, guide.kicker));
    topRow.appendChild(h("h3", { cls: "tpt-cc-page-banner-title" }, guide.title));
    copy.appendChild(topRow);
    copy.appendChild(h("div", { cls: "tpt-cc-page-banner-desc" }, guide.summary));

    const right = h("div", { cls: "tpt-cc-page-banner-actions" });
    const guideBtn = (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.createGuideIconButton)
      ? AporiaPipelineGuideZotero.createGuideIconButton(document, {
          extraClass: "tpt-cc-guide-btn",
          title: tabId === "chronicle" ? "Open complete Study Chronicle & Level Process Guide" : `Open visual overview for ${guide.title}`,
          onClick: () => {
            activeGuideTabId = tabId;
            render();
          },
        })
      : h(
          "button",
          { type: "button", cls: "aa-guide-icon-btn tpt-cc-guide-btn", title: `Open visual overview for ${guide.title}` },
          "?"
        );
    if (typeof AporiaPipelineGuideZotero === "undefined" || !AporiaPipelineGuideZotero.createGuideIconButton) {
      guideBtn.addEventListener("click", () => {
        activeGuideTabId = tabId;
        render();
      });
    }
    right.appendChild(guideBtn);

    banner.append(svgBox, copy, right);
    container.appendChild(banner);
  }

  function renderTabGuideOverlay(root, tabId) {
    const guide =
      typeof CommandCenterCore.resolveCommandCenterTabGuide === "function"
        ? CommandCenterCore.resolveCommandCenterTabGuide(tabId, { zoteroPort: getLiveZoteroPort() })
        : CommandCenterCore.COMMAND_CENTER_TAB_GUIDES[tabId];
    if (!guide) return;
    const overlay = h("div", { cls: "tpt-cc-overlay" });
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) {
        activeGuideTabId = "";
        render();
      }
    });
    const modal = h("div", { cls: "tpt-cc-overlay-card is-guide-modal" });
    modal.style.setProperty("--tpt-cc-banner-accent", guide.accent || "#38bdf8");

    const head = h("div", { cls: "tpt-cc-studio-head" });
    const tl = h("div", { cls: "tpt-cc-title-line" });
    tl.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/logo-bento.svg", width: "54", height: "33", alt: "" }));
    const titleCol = h("div", { style: "display:flex;flex-direction:column;gap:2px;min-width:0;" });
    titleCol.appendChild(h("span", { cls: "tpt-cc-page-banner-kicker" }, guide.kicker));
    titleCol.appendChild(h("h3", { style: "margin:0;" }, guide.title));
    tl.appendChild(titleCol);
    const headRight = h("div", { cls: "tpt-cc-btn-row" });
    if (typeof AporiaPipelineGuideZotero !== "undefined") {
      if (typeof AporiaPipelineGuideZotero.createBetaBadge === "function") {
        headRight.appendChild(
          AporiaPipelineGuideZotero.createBetaBadge(document, {
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName: `Command Center · ${guide.title}`,
          })
        );
      }
      if (typeof AporiaPipelineGuideZotero.createCaptureCartButton === "function") {
        headRight.appendChild(
          AporiaPipelineGuideZotero.createCaptureCartButton(document, {
            compact: true,
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName: `Command Center · ${guide.title}`,
          })
        );
      }
      if (typeof AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
        headRight.appendChild(
          AporiaPipelineGuideZotero.createDoctorIconButton(document, {
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName: `Command Center · ${guide.title}`,
            getContext: () => ({ guideTabId: tabId }),
          })
        );
      }
    }
    const gdSeal = h("button", { type: "button", cls: "tpt-aa-corner-seal", title: "Aporia Atelier · Cockpit" });
    gdSeal.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/aporia-atelier.svg", width: "22", height: "22", alt: "" }));
    gdSeal.addEventListener("click", () => { activeGuideTabId = ""; activeTab = "cockpit"; render(); });
    const closeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "✕");
    closeBtn.addEventListener("click", () => {
      activeGuideTabId = "";
      render();
    });
    headRight.append(gdSeal, closeBtn);
    head.append(tl, headRight);
    modal.appendChild(head);

    const inner = h("div", { cls: "tpt-cc-guide-body" });
    inner.appendChild(h("div", { cls: "tpt-cc-muted" }, guide.summary));
    const svgBox = h("div", { cls: "tpt-cc-guide-svg-box" });
    appendSvgNodeSafely(
      svgBox,
      CommandCenterCore.renderTabBentoBannerSVG(tabId, { theme: getUiTheme(), variant: "guide" })
    );
    inner.appendChild(svgBox);
    inner.appendChild(h("h4", { cls: "tpt-cc-subhead" }, guide.guideHeadline));

    const cards = h("div", { cls: "tpt-cc-guide-cards" });
    const setGuideStepHighlight = (stepStr) => {
      for (const el of modal.querySelectorAll("[data-guide-step]")) {
        const match = Boolean(stepStr && el.getAttribute("data-guide-step") === stepStr);
        el.classList.toggle("is-step-hover", match);
        if (el.namespaceURI === "http://www.w3.org/2000/svg") {
          el.style.filter = match ? "drop-shadow(0 0 6px rgba(139,92,246,0.55))" : "";
        }
      }
    };
    (guide.guideCards || []).forEach((gc, idx) => {
      const stepStr = String(idx + 1);
      const card = h("div", { cls: "tpt-cc-guide-card", "data-guide-step": stepStr });
      const top = h("div", { cls: "tpt-cc-title-line" });
      top.appendChild(h("span", { cls: "tpt-cc-guide-num" }, stepStr));
      top.appendChild(h("strong", {}, gc.title));
      card.append(top, h("div", { cls: "tpt-cc-item-desc" }, gc.desc));
      card.addEventListener("mouseenter", () => setGuideStepHighlight(stepStr));
      card.addEventListener("mouseleave", () => setGuideStepHighlight(""));
      cards.appendChild(card);
    });
    for (const svgStep of svgBox.querySelectorAll("[data-guide-step]")) {
      const sVal = svgStep.getAttribute("data-guide-step") || "";
      svgStep.style.cursor = "pointer";
      svgStep.addEventListener("mouseenter", () => setGuideStepHighlight(sVal));
      svgStep.addEventListener("mouseleave", () => setGuideStepHighlight(""));
    }
    inner.appendChild(cards);

    if (guide.quickTip) {
      const tip = h("div", { cls: "tpt-cc-callout tpt-cc-mt-8" });
      tip.appendChild(h("strong", {}, "💡 Quick Tip: "));
      tip.appendChild(document.createTextNode(guide.quickTip));
      inner.appendChild(tip);
    }

    const foot = h("div", { cls: "tpt-cc-btn-row tpt-cc-modal-end tpt-cc-mt-8" });
    const okBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta" }, "Got it");
    okBtn.addEventListener("click", () => {
      activeGuideTabId = "";
      render();
    });
    foot.appendChild(okBtn);
    inner.appendChild(foot);
    modal.appendChild(inner);
    overlay.appendChild(modal);
    root.appendChild(overlay);
  }

  // ── TAB 1: RESEARCH OBJECTIVES ─────────────────────────────────────────────

  function renderObjectivesTab(container, profiles) {
    if (contextCollection && contextCollection.name) {
      const ctxBar = h("div", { cls: "tpt-cc-folder-banner" });
      const info = h("div", { cls: "tpt-cc-folder-banner-info" });
      info.appendChild(h("strong", {}, `📁 Target Collection: ${contextCollection.name}`));
      info.appendChild(
        h("span", { cls: "tpt-cc-muted" }, " — Click “▶ Queue Targeted Batch” on any Objective below or launch all armed Objectives on this collection.")
      );
      ctxBar.appendChild(info);
      const btns = h("div", { cls: "tpt-cc-btn-row" });
      const launchBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-queue-btn" }, "▶ Launch Batch on Collection");
      launchBtn.addEventListener("click", () => {
        if (typeof api.launchTargetedBatchForObjective === "function") {
          api.launchTargetedBatchForObjective(null, { collectionID: contextCollection.id, parentWin: window });
        }
      });
      btns.appendChild(launchBtn);
      const clrBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Clear collection scope" }, "✕");
      clrBtn.addEventListener("click", () => {
        contextCollection = null;
        render();
      });
      btns.appendChild(clrBtn);
      ctxBar.appendChild(btns);
      container.appendChild(ctxBar);
    }

    const bar = h("div", { cls: "tpt-cc-filter-bar" });
    const search = h("input", {
      type: "search",
      cls: "tpt-cc-search-input",
      placeholder: "Filter objectives, tags, lenses…",
      value: searchQuery,
    });
    const hasInlineStudio = Boolean(editingDraft) && !studioPopoutOpen;
    const splitCls = [
      "tpt-cc-split",
      hasInlineStudio ? "has-studio" : "",
      hasInlineStudio && objLayoutMode === "stack" ? "is-stacked" : "",
      hasInlineStudio && objTableCollapsed ? "is-matrix-collapsed" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const split = h("div", { cls: splitCls });
    if (hasInlineStudio && !objTableCollapsed) {
      if (objLayoutMode !== "stack") {
        split.style.setProperty("--tpt-cc-split-left", `${Math.max(26, Math.min(72, objSplitPct || 50))}%`);
      } else {
        split.style.setProperty("--tpt-cc-split-top", `${Math.max(110, Math.min(680, objStackTopPx || 260))}px`);
      }
    }
    const matrixPane = h("div", { cls: "tpt-cc-matrix-pane" });

    search.addEventListener("input", () => {
      searchQuery = search.value;
      renderObjectivesTable(matrixPane, profiles);
    });
    bar.appendChild(search);

    const pills = h("div", { cls: "tpt-cc-pill-group" });
    for (const [id, label] of [
      ["all", "All active"],
      ["batch", "Armed in Batch"],
      ["constellation", "Track A Constellation"],
      ["drifted", "Unsaved / Drifted"],
      ["archived", `Archived (${profiles.filter((p) => p.archived).length})`],
    ]) {
      const isAct = objFilter === id;
      const pBtn = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-pill${isAct ? " is-active" : ""}`,
          "aria-pressed": isAct ? "true" : "false",
        },
        label
      );
      pBtn.addEventListener("click", () => {
        objFilter = id;
        render();
      });
      pills.appendChild(pBtn);
    }
    bar.appendChild(pills);

    const filterNewBtn = h(
      "button",
      {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-filter-cta",
        title: "Author a fresh Research Objective with structured analytical lenses",
      },
      "+ New Objective"
    );
    filterNewBtn.addEventListener("click", () => openObjectiveStudio(null));
    bar.appendChild(filterNewBtn);

    const rescanBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Re-scan #ai-summary & #triage-tier-1..3 library items for live saturation metrics" }, "↻ Refresh Saturation");
    rescanBtn.addEventListener("click", () => refreshData({ rescanLibrary: true }));
    bar.appendChild(rescanBtn);

    if (hasInlineStudio) {
      const layCtrls = h("div", { cls: "tpt-cc-btn-row tpt-cc-layout-controls" });
      const drawerBtn = h(
        "button",
        { type: "button", cls: `tpt-cc-mini-btn${objTableCollapsed ? " tpt-cc-btn-accent" : ""}`, title: "Collapse/expand left Objectives table" },
        objTableCollapsed ? "◧ Show Table" : "◧ Collapse Table"
      );
      drawerBtn.addEventListener("click", () => {
        objTableCollapsed = !objTableCollapsed;
        render();
      });
      const modeBtn = h(
        "button",
        { type: "button", cls: "tpt-cc-mini-btn", title: "Switch between Stacked and Side-by-Side Split layouts" },
        objLayoutMode === "stack" ? "◫ Side-by-Side" : "⬓ Stacked View"
      );
      modeBtn.addEventListener("click", () => {
        objLayoutMode = objLayoutMode === "stack" ? "split" : "stack";
        render();
      });
      layCtrls.append(drawerBtn, modeBtn);
      bar.appendChild(layCtrls);
    }

    container.appendChild(bar);

    if (!hasInlineStudio || !objTableCollapsed) {
      renderObjectivesTable(matrixPane, profiles);
      split.appendChild(matrixPane);
    }

    if (hasInlineStudio) {
      if (!objTableCollapsed) {
        const isStacked = objLayoutMode === "stack";
        const resizer = h("div", {
          cls: isStacked ? "tpt-cc-resizer is-horizontal" : "tpt-cc-resizer",
          title: isStacked
            ? "Drag up or down to resize Objectives table vs. Studio (double-click to reset)"
            : "Drag left or right to resize Matrix vs. Studio (double-click to reset 50/50)",
        });
        resizer.addEventListener("dblclick", () => {
          if (isStacked) {
            objStackTopPx = 260;
            split.style.setProperty("--tpt-cc-split-top", "260px");
          } else {
            objSplitPct = 50;
            split.style.setProperty("--tpt-cc-split-left", "50%");
          }
        });
        resizer.addEventListener("mousedown", (ev) => {
          ev.preventDefault();
          const sr = split.getBoundingClientRect();
          if (!sr) return;
          if (!isStacked && sr.width < 200) return;
          if (isStacked && sr.height < 220) return;
          const startY = ev.clientY;
          const startH = matrixPane.getBoundingClientRect().height || objStackTopPx || 260;
          resizer.classList.add("is-dragging");
          const onMove = (mEv) => {
            if (isStacked) {
              const maxH = Math.max(220, Math.min(680, Math.round(sr.height - 160)));
              objStackTopPx = Math.max(110, Math.min(maxH, Math.round(startH + (mEv.clientY - startY))));
              split.style.setProperty("--tpt-cc-split-top", `${objStackTopPx}px`);
            } else {
              objSplitPct = Math.max(26, Math.min(72, Math.round(((mEv.clientX - sr.left) / sr.width) * 100)));
              split.style.setProperty("--tpt-cc-split-left", `${objSplitPct}%`);
            }
          };
          const onUp = () => {
            resizer.classList.remove("is-dragging");
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
          };
          document.addEventListener("mousemove", onMove);
          document.addEventListener("mouseup", onUp);
        });
        split.appendChild(resizer);
      }
      const studioPane = h("div", { cls: "tpt-cc-studio-pane" });
      renderObjectiveStudio(studioPane, { isPopout: false });
      split.appendChild(studioPane);

      const shell = h("div", { cls: "tpt-cc-obj-shell" });
      const rail = h("div", {
        cls: `tpt-cc-drawer-rail${objTableCollapsed ? " is-collapsed" : " is-expanded"}`,
        title: objTableCollapsed ? "Expand Objectives table" : "Collapse Objectives table",
      });
      const toggleBtn = h(
        "button",
        {
          type: "button",
          cls: "tpt-cc-drawer-expand-btn",
          title: objTableCollapsed ? "Expand Objectives table" : "Collapse Objectives table",
        },
        objTableCollapsed ? "▶" : "◀"
      );
      const toggleDrawer = (ev) => {
        ev.stopPropagation();
        objTableCollapsed = !objTableCollapsed;
        render();
      };
      toggleBtn.addEventListener("click", toggleDrawer);
      const vLbl = h("span", { cls: "tpt-cc-drawer-vlabel" }, `Objectives (${profiles.filter((p) => !p.archived).length})`);
      rail.addEventListener("click", toggleDrawer);
      rail.append(toggleBtn, vLbl);
      shell.append(rail, split);
      container.appendChild(shell);
    } else {
      container.appendChild(split);
    }
  }

  function renderObjectivesTable(host, profiles) {
    while (host.firstChild) host.removeChild(host.firstChild);
    const q = searchQuery.trim().toLowerCase();
    const satMap = new Map((corpusSaturation || []).map((s) => [String(s.objectiveId), s]));

    const filtered = profiles.filter((p) => {
      if (objFilter === "archived") {
        if (!p.archived) return false;
      } else {
        if (p.archived) return false;
        if (objFilter === "batch" && !p.enabledInBatch) return false;
        if (objFilter === "constellation" && !p.enabledInConstellation) return false;
        if (objFilter === "drifted" && !CommandCenterCore.isObjectiveDrifted(p)) return false;
      }
      if (q) {
        const hay = `${p.name} ${p.studyTag} ${p.objective} ${(p.lenses || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      host.appendChild(
        h(
          "div",
          { cls: "tpt-cc-empty" },
          profiles.length === 0
            ? "No Research Objectives configured yet. Click “+ New Objective” above or install a Discipline Preset in Methodology Packs."
            : "No Research Objectives match the active filter."
        )
      );
      return;
    }

    const wrap = h("div", { cls: "tpt-cc-table-wrap" });
    const table = h("table", { cls: "tpt-cc-table tpt-cc-objectives-table" });
    const thead = h("thead");
    const hr = h("tr");
    for (const label of ["Research Objective", "Arming Targets", "Zotero Note", "Saturation", "Row actions"]) {
      hr.appendChild(h("th", {}, label));
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = h("tbody");
    for (const prof of filtered) {
      const tr = h("tr", { cls: editingObjectiveId === prof.id ? "is-selected-row" : "" });
      const drifted = CommandCenterCore.isObjectiveDrifted(prof);
      const hasSaved = Boolean(prof.lastSavedHash);

      const metaTd = h("td", { cls: "tpt-cc-meta-cell" });
      const lead = h("div", { cls: "tpt-cc-row-lead" });
      lead.appendChild(makeDotEl(prof.color));
      const leadBody = h("div", { cls: "tpt-cc-row-lead-body" });
      const tl = h("div", { cls: "tpt-cc-title-line" });
      tl.appendChild(h("span", { cls: "tpt-cc-item-name" }, prof.name));
      if (prof.studyTag) tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, prof.studyTag));
      tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, `v${prof.version || "1.0"}`));
      if (drifted && !prof.archived) {
        tl.appendChild(h("span", { cls: "tpt-cc-dot-drift", title: "Modified since last Zotero Note save" }));
      }
      leadBody.appendChild(tl);
      leadBody.appendChild(
        h(
          "div",
          { cls: "tpt-cc-item-desc" },
          prof.objective || `${prof.lensEntries.length} analytical lens${prof.lensEntries.length === 1 ? "" : "es"}`
        )
      );
      lead.appendChild(leadBody);
      metaTd.appendChild(lead);
      tr.appendChild(metaTd);

      const fieldLabels = {
        enabledInBatch: "Batch Queue",
        enabledInPreview: "Single Preview",
        enabledInConstellation: "Constellation Track A",
      };
      const toggleField = (field) => {
        const list = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
        const item = list.find((x) => x.id === prof.id);
        if (!item) return;
        let restored = false;
        if (item.archived) {
          item.archived = false;
          item[field] = true;
          item.enabled = true;
          restored = true;
        } else {
          item[field] = !item[field];
          item.enabled = Boolean(item.enabledInBatch || item.enabledInPreview || item.enabledInConstellation);
        }
        item.updatedAt = new Date().toISOString();
        api.setResearchProfiles(list);
        if (restored) {
          showStatus(`♻️ Restored “${item.name}” from Archive & armed in ${fieldLabels[field] || field}.`);
        } else {
          render();
        }
      };

      const restoreArchivedObjective = () => {
        const list = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
        const item = list.find((x) => x.id === prof.id);
        if (!item) return;
        item.archived = false;
        item.enabled = true;
        item.enabledInBatch = true;
        item.enabledInPreview = true;
        item.enabledInConstellation = true;
        item.updatedAt = new Date().toISOString();
        api.setResearchProfiles(list);
        showStatus(`♻️ Restored “${item.name}” to active objectives.`);
      };

      const armTd = h("td", { cls: "tpt-cc-status-cell tpt-cc-arming-cell" });
      const armGroup = h("div", { cls: "tpt-cc-arming-group" });
      const mkArmRocker = (on, onTxt, offTxt, tip, field) => {
        const isActive = Boolean(on && !prof.archived);
        const btn = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-cell-pill is-arming-rocker ${isActive ? "is-ok" : "is-disabled"}`,
            "aria-pressed": isActive ? "true" : "false",
            title: prof.archived ? `Archived — click to restore from Archive & arm in ${fieldLabels[field] || field}` : tip,
          },
          isActive ? onTxt : offTxt
        );
        btn.addEventListener("click", () => toggleField(field));
        return btn;
      };
      armGroup.append(
        mkArmRocker(prof.enabledInBatch, "● Batch", "○ Batch", "Toggle Batch Queue default", "enabledInBatch"),
        mkArmRocker(prof.enabledInPreview, "● Preview", "○ Preview", "Toggle Preview default", "enabledInPreview"),
        mkArmRocker(prof.enabledInConstellation, "● Track A", "○ Epoché", "Toggle Constellation Track A arming", "enabledInConstellation")
      );
      armTd.appendChild(armGroup);
      tr.appendChild(armTd);

      // Zotero Note pushbutton
      const noteTd = h("td", { cls: "tpt-cc-status-cell" });
      const noteBtn = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-cell-pill is-action-btn ${!hasSaved ? "is-missing" : drifted ? "is-outdated" : "is-ok"}`,
          title: "Save this Research Objective as a reloadable Zotero Note (#research-objective)",
        },
        !hasSaved ? "+ Save Note" : drifted ? "● Modified" : "✓ Saved"
      );
      noteBtn.addEventListener("click", async () => {
        try {
          await api.saveResearchObjectiveAsZoteroNote(prof);
          const list = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
          const item = list.find((x) => x.id === prof.id);
          if (item) {
            item.lastSavedHash = CommandCenterCore.computeObjectiveContentHash(item);
            api.setResearchProfiles(list);
          }
          showStatus(`Saved “${prof.name}” as Zotero Note (#research-objective).`);
        } catch (e) {
          showStatus(`Save Zotero Note failed: ${e.message}`, true);
        }
      });
      noteTd.appendChild(noteBtn);
      tr.appendChild(noteTd);

      // Saturation LCD pill
      const satTd = h("td", { cls: "tpt-cc-status-cell" });
      const sat = satMap.get(prof.id) || {
        paperCount: 0,
        passageCount: 0,
        coveredLenses: 0,
        totalLenses: prof.lensEntries.length,
        uncoveredLenses: prof.lensEntries.map((l) => l.name),
        saturationPct: 0,
        tier1Count: 0,
        status: "unstarted",
      };
      const satCls =
        sat.status === "saturated"
          ? "is-ok"
          : sat.status === "growing"
          ? "is-info"
          : sat.status === "gap"
          ? "is-outdated"
          : "is-disabled";
      const satLbl =
        sat.paperCount === 0
          ? `0p · 0/${sat.totalLenses}L`
          : `${sat.paperCount}p · ${sat.passageCount}q · ${sat.coveredLenses}/${sat.totalLenses}L`;
      satTd.appendChild(
        h(
          "span",
          {
            cls: `tpt-cc-sat-pill ${satCls}`,
            title: `Status: ${sat.status} (${sat.saturationPct}%) · ${sat.tier1Count} Tier 1` + (sat.uncoveredLenses.length ? `\nUncovered: ${sat.uncoveredLenses.join(", ")}` : ""),
          },
          satLbl
        )
      );
      tr.appendChild(satTd);

      // Stacked Row Actions (compact 2x2 grid so ROW ACTIONS never clips at >=780px)
      const actTd = h("td", { cls: "tpt-cc-actions-cell" });
      const actStack = h("div", { cls: "tpt-cc-actions-stack" });
      const actRow1 = h("div", { cls: "tpt-cc-btn-row" });
      const actRow2 = h("div", { cls: "tpt-cc-btn-row" });

      if (!prof.archived && typeof api.launchTargetedBatchForObjective === "function") {
        const qBtn = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-queue-btn",
            title: `Launch Zotero Batch Triage pre-armed strictly with “${prof.name}” targeting ${contextCollection?.name || prof.linkedCollection || "selected collection"}`,
          },
          "▶ Batch"
        );
        qBtn.addEventListener("click", () => {
          api.launchTargetedBatchForObjective(prof, {
            collectionID: contextCollection ? contextCollection.id : null,
            parentWin: window,
          });
        });
        actRow1.appendChild(qBtn);
      } else if (prof.archived) {
        const restBtn = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-btn-ok",
            title: `Restore “${prof.name}” from Archive and re-arm across Batch, Preview & Constellation`,
          },
          "♻️ Restore"
        );
        restBtn.addEventListener("click", restoreArchivedObjective);
        actRow1.appendChild(restBtn);
      }

      const editBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "✎ Edit");
      editBtn.addEventListener("click", () => openObjectiveStudio(prof));
      actRow1.appendChild(editBtn);

      const bBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Broadcast");
      bBtn.addEventListener("click", () => {
        const res = api.broadcastPaletteToSuite(api.resolveTaxonomy().slots);
        showStatus(`Broadcast active taxonomy & objectives to ${res.synced} suite plugin(s).`);
      });
      actRow2.appendChild(bBtn);

      const shBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Share 📤");
      shBtn.addEventListener("click", () => {
        shareTargetKey = `obj:${prof.id}`;
        shareSubTab = "builder";
        activeTab = "share";
        render();
      });
      actRow2.appendChild(shBtn);
      actStack.append(actRow1, actRow2);
      actTd.appendChild(actStack);
      tr.appendChild(actTd);

      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    wrap.appendChild(table);
    host.appendChild(wrap);
  }

  function renderObjectiveStudio(pane, { isPopout = false } = {}) {
    const draft = editingDraft;
    if (!draft) return;

    const head = h("div", { cls: "tpt-cc-studio-head" });
    const tl = h("div", { cls: "tpt-cc-title-line" });
    tl.appendChild(makeDotEl(draft.color));
    tl.appendChild(h("h3", {}, editingIsNew ? "New Research Objective" : `Edit: ${draft.name || "Objective"}`));
    head.appendChild(tl);
    const hBtns = h("div", { cls: "tpt-cc-btn-row" });
    if (!editingIsNew) {
      const forkBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Clone this objective into a fresh editable v1.0 fork" }, "🧬 Fork");
      forkBtn.addEventListener("click", () => {
        const forked = CommandCenterCore.forkObjective(draft);
        const list = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
        list.unshift(forked);
        api.setResearchProfiles(list);
        openObjectiveStudio(forked);
        showStatus(`🧬 Forked “${forked.name}”.`);
      });
      hBtns.appendChild(forkBtn);

      const archBtn = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-mini-btn${draft.archived ? " tpt-cc-btn-ok" : ""}`,
          title: draft.archived ? "Restore this objective from Archive" : "Move this objective to Archive (non-destructive)",
        },
        draft.archived ? "♻️ Restore" : "📦 Archive"
      );
      archBtn.addEventListener("click", () => {
        draft.archived = !draft.archived;
        draft.enabled = !draft.archived;
        draft.enabledInBatch = !draft.archived;
        draft.enabledInPreview = !draft.archived;
        draft.enabledInConstellation = !draft.archived;
        saveEditingObjective();
      });
      hBtns.appendChild(archBtn);
    }
    if (!isPopout) {
      const popBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Open Authoring Studio in a resizable stand-alone dialog" }, "⤢ Pop Out");
      popBtn.addEventListener("click", () => { studioPopoutOpen = true; render(); });
      hBtns.appendChild(popBtn);
    } else {
      const dockBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Return to docked split view" }, "◫ Dock Inline");
      dockBtn.addEventListener("click", () => { studioPopoutOpen = false; render(); });
      hBtns.appendChild(dockBtn);
    }
    const closeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "✕");
    closeBtn.addEventListener("click", () => {
      editingDraft = null;
      editingObjectiveId = null;
      studioPopoutOpen = false;
      render();
    });
    hBtns.appendChild(closeBtn);
    head.appendChild(hBtns);
    pane.appendChild(head);

    const body = h("div", { cls: "tpt-cc-studio-body" });

    // Swatches
    const swFg = h("div", { cls: "tpt-cc-field-group" });
    swFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Accent Color"));
    const swRow = h("div", { cls: "tpt-cc-swatch-row" });
    for (const hex of CommandCenterCore.OBJECTIVE_COLOR_SWATCHES) {
      const b = h("button", {
        type: "button",
        cls: `tpt-cc-swatch-btn${CommandCenterCore.validHex(draft.color) === hex ? " is-active" : ""}`,
        style: { backgroundColor: hex },
        title: hex,
      });
      b.addEventListener("click", () => {
        draft.color = hex;
        render();
      });
      swRow.appendChild(b);
    }
    const cIn = h("input", { type: "color", cls: "tpt-cc-color-input", value: CommandCenterCore.validHex(draft.color, "#FFD400") });
    cIn.addEventListener("change", () => {
      draft.color = CommandCenterCore.validHex(cIn.value, "#FFD400");
      render();
    });
    swRow.appendChild(cIn);
    swFg.appendChild(swRow);
    body.appendChild(swFg);

    // Title + Study Tag + Version
    const grid = h("div", { cls: "tpt-cc-studio-grid" });
    const tFg = h("div", { cls: "tpt-cc-field-group" });
    tFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Objective Title"));
    const tIn = h("input", { type: "text", cls: "tpt-cc-input", value: draft.name || "", placeholder: "Framework or Project Title" });
    tIn.addEventListener("input", () => { draft.name = tIn.value; });
    tFg.appendChild(tIn);
    grid.appendChild(tFg);

    const tagFg = h("div", { cls: "tpt-cc-field-group" });
    tagFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Study Tag & Version"));
    const tagRow = h("div", { cls: "tpt-cc-btn-row" });
    const tagIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-tag-input", value: draft.studyTag || "", placeholder: "Chapter 2" });
    tagIn.addEventListener("input", () => { draft.studyTag = tagIn.value; });
    tagRow.appendChild(tagIn);
    const vBadge = h("span", { cls: "tpt-cc-item-id" }, `v${draft.version || "1.0"}`);
    tagRow.appendChild(vBadge);
    const bumpBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "+0.1");
    bumpBtn.addEventListener("click", () => {
      draft.version = CommandCenterCore.bumpSemverMinor(draft.version || "1.0");
      vBadge.textContent = `v${draft.version}`;
    });
    tagRow.appendChild(bumpBtn);
    tagFg.appendChild(tagRow);
    grid.appendChild(tagFg);
    body.appendChild(grid);

    // Linked Zotero Collection (Optional — for ▶ Queue Targeted Batch)
    const colFg = h("div", { cls: "tpt-cc-field-group" });
    colFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Linked Zotero Collection Name or Key (Optional)"));
    const colIn = h("input", {
      type: "text",
      cls: "tpt-cc-input",
      placeholder: "e.g., Urban Climate Governance",
    });
    colIn.value = draft.linkedCollection || "";
    colIn.addEventListener("input", () => { draft.linkedCollection = colIn.value.trim(); });
    colFg.appendChild(colIn);
    body.appendChild(colFg);

    // Objective prose
    const objFg = h("div", { cls: "tpt-cc-field-group" });
    objFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Research Objective / Guiding Framework"));
    const objTa = h("textarea", { cls: "tpt-cc-textarea", rows: "3" }, draft.objective || "");
    objTa.value = draft.objective || "";
    objTa.addEventListener("input", () => { draft.objective = objTa.value; });
    objFg.appendChild(objTa);
    body.appendChild(objFg);

    // Boundary & Scope Criteria (Optional)
    const boundFg = h("div", { cls: "tpt-cc-field-group" });
    boundFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Boundary & Scope Criteria (Optional)"));
    const boundTa = h("textarea", { cls: "tpt-cc-textarea", rows: "2", placeholder: "Inclusion / exclusion criteria clarifying what evidence qualifies vs. stays out of scope…" }, draft.boundaryCriteria || "");
    boundTa.value = draft.boundaryCriteria || "";
    boundTa.addEventListener("input", () => { draft.boundaryCriteria = boundTa.value; });
    boundFg.appendChild(boundTa);
    body.appendChild(boundFg);

    // Lenses editor
    const lensFg = h("div", { cls: "tpt-cc-field-group" });
    const lensHead = h("div", { cls: "tpt-cc-field-head" });
    const entries = Array.isArray(draft.lensEntries) ? draft.lensEntries : (draft.lensEntries = []);
    lensHead.appendChild(h("div", { cls: "tpt-cc-field-label" }, `Structured Analytical Lenses (${entries.length})`));
    const addLensBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "+ Add Lens");
    addLensBtn.addEventListener("click", () => {
      entries.push({ name: "", description: "" });
      render();
    });
    lensHead.appendChild(addLensBtn);
    lensFg.appendChild(lensHead);

    const lensEd = h("div", { cls: "tpt-cc-lens-editor" });
    entries.forEach((lens, idx) => {
      const row = h("div", { cls: "tpt-cc-lens-row" });
      const nIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-lens-name", value: lens.name || "", placeholder: "Lens" });
      nIn.addEventListener("input", () => { lens.name = nIn.value; });
      const dIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-lens-desc", value: lens.description || "", placeholder: "Operational definition" });
      dIn.addEventListener("input", () => { lens.description = dIn.value; });
      const up = h("button", { type: "button", cls: "tpt-cc-mini-btn", disabled: idx === 0 }, "↑");
      up.addEventListener("click", () => {
        if (idx > 0) { const t = entries[idx - 1]; entries[idx - 1] = entries[idx]; entries[idx] = t; render(); }
      });
      const dn = h("button", { type: "button", cls: "tpt-cc-mini-btn", disabled: idx === entries.length - 1 }, "↓");
      dn.addEventListener("click", () => {
        if (idx < entries.length - 1) { const t = entries[idx + 1]; entries[idx + 1] = entries[idx]; entries[idx] = t; render(); }
      });
      const rm = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger" }, "×");
      rm.addEventListener("click", () => { entries.splice(idx, 1); render(); });
      row.append(nIn, dIn, up, dn, rm);
      lensEd.appendChild(row);
    });
    lensFg.appendChild(lensEd);
    body.appendChild(lensFg);

    // Zotero Framework Sources + LLM Primer
    const srcFg = h("div", { cls: "tpt-cc-field-group" });
    srcFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, `Framework Sources (${(draft.sources || []).length})`));
    const chips = h("div", { cls: "tpt-cc-source-chips" });
    (draft.sources || []).forEach((s, idx) => {
      const chip = h("span", { cls: "tpt-cc-source-chip" });
      chip.appendChild(h("span", {}, s.title || s.key));
      const x = h("button", { type: "button", cls: "tpt-cc-chip-x" }, "×");
      x.addEventListener("click", () => { draft.sources.splice(idx, 1); render(); });
      chip.appendChild(x);
      chips.appendChild(chip);
    });
    srcFg.appendChild(chips);

    const srcBtns = h("div", { cls: "tpt-cc-btn-row" });
    const pickSrcBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "+ Zotero Source(s)…");
    pickSrcBtn.addEventListener("click", () => {
      api.openContextSourcePicker({
        parentWin: window,
        objectiveName: draft.name || "Research Objective",
        existingKeys: (draft.sources || []).map((s) => s.key).filter(Boolean),
        onAttachKeys: async (keys) => {
          let added = 0;
          if (!Array.isArray(draft.sources)) draft.sources = [];
          for (const k of keys || []) {
            const ctx = await api.extractZoteroItemContext(k);
            if (!ctx) continue;
            const ex = draft.sources.find((s) => s.key === ctx.key);
            if (ex) Object.assign(ex, ctx);
            else { draft.sources.push(ctx); added++; }
          }
          render();
          return { added, updated: 0, attachedKeys: (draft.sources || []).map((s) => s.key) };
        },
      });
    });
    srcBtns.appendChild(pickSrcBtn);

    const synthBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "✨ Synthesize Framework Primer");
    synthBtn.addEventListener("click", async () => {
      synthBtn.disabled = true;
      synthBtn.textContent = "Synthesizing…";
      try {
        const res = await api.distillProfileFrameworkBrief(draft);
        if (res.contextBrief) draft.contextBrief = res.contextBrief;
        if (res.suggestedLenses && res.suggestedLenses.length && !(draft.lensEntries || []).filter((l) => l.name).length) {
          draft.lensEntries = res.suggestedLenses;
        }
        showStatus("✨ Synthesized Primed Framework Brief.");
      } catch (e) {
        showStatus(`Framework primer failed: ${e.message}`, true);
        synthBtn.disabled = false;
        synthBtn.textContent = "✨ Synthesize Framework Primer";
      }
    });
    srcBtns.appendChild(synthBtn);
    srcFg.appendChild(srcBtns);
    body.appendChild(srcFg);

    // Authoring Studio 2.0 AI Workbench (Distill · Scaffold · Critique · Neoteric + Dual-Tier Switcher)
    renderAuthoringStudio2Workbench(body, draft);

    // Primed brief
    const brFg = h("div", { cls: "tpt-cc-field-group" });
    brFg.appendChild(h("div", { cls: "tpt-cc-field-label" }, "Primed Framework Brief"));
    const brTa = h("textarea", { cls: "tpt-cc-textarea", rows: "4" }, draft.contextBrief || "");
    brTa.value = draft.contextBrief || "";
    brTa.addEventListener("input", () => { draft.contextBrief = brTa.value; });
    brFg.appendChild(brTa);
    body.appendChild(brFg);

    // Preview LLM Rubric
    const rubFg = h("div", { cls: "tpt-cc-field-group" });
    const rubBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, showRubricPreview ? "👁️ Hide LLM Rubric" : "👁️ Preview LLM Rubric");
    rubBtn.addEventListener("click", () => {
      showRubricPreview = !showRubricPreview;
      render();
    });
    rubFg.appendChild(rubBtn);
    if (showRubricPreview) {
      rubFg.appendChild(h("pre", { cls: "tpt-cc-rubric-pre" }, CommandCenterCore.buildObjectiveRubricPreview(draft)));
    }
    body.appendChild(rubFg);
    pane.appendChild(body);

    // Footer
    const foot = h("div", { cls: "tpt-cc-studio-footer" });
    const left = h("div", { cls: "tpt-cc-btn-row" });
    left.appendChild(
      h("span", { cls: "tpt-cc-muted" }, isPopout ? "Drag bottom-right corner to resize" : "Use 🧬 Fork / 📦 Archive / ⤢ Pop Out above")
    );
    foot.appendChild(left);

    const right = h("div", { cls: "tpt-cc-btn-row" });
    const cancelBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Cancel");
    cancelBtn.addEventListener("click", () => {
      editingDraft = null;
      editingObjectiveId = null;
      render();
    });
    const saveBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "Save Objective");
    saveBtn.addEventListener("click", () => saveEditingObjective());
    right.append(cancelBtn, saveBtn);
    foot.appendChild(right);
    pane.appendChild(foot);
  }

  function getEffectiveStudioTier() {
    if (studioTier === "bulk" || studioTier === "frontier") return studioTier;
    const info = api.getFrontierTierInfo ? api.getFrontierTierInfo() : { defaultHighCognitionTier: "bulk" };
    return info.defaultHighCognitionTier || "bulk";
  }

  function estimateStudioModeTokens(draft, mode) {
    const srcLen = (Array.isArray(draft?.sources) ? draft.sources : []).reduce(
      (acc, s) => acc + Math.min(4800, String(s?.excerpt || s?.title || "").length),
      0
    );
    const draftLen =
      String(draft?.name || "").length +
      String(draft?.objective || "").length +
      String(draft?.contextBrief || "").length +
      String(draft?.boundaryCriteria || "").length +
      (Array.isArray(draft?.lensEntries) ? draft.lensEntries.length * 90 : 0);
    const baseOverhead = mode === "critique" ? 650 : mode === "neoteric" ? 720 : 520;
    return Math.max(150, Math.round((srcLen + draftLen) / 4) + baseOverhead);
  }

  function renderAuthoringStudio2Workbench(bodyHost, draft) {
    const tierInfo = api.getFrontierTierInfo
      ? api.getFrontierTierInfo()
      : { bulk: { provider: "gemini", model: "default" }, frontier: { provider: "gemini", model: "" }, frontierConfigured: false, defaultHighCognitionTier: "bulk" };
    const activeTier = getEffectiveStudioTier();
    const estTokens = estimateStudioModeTokens(draft, studioMode);

    const wb = h("div", { cls: "tpt-cc-studio2-box" });
    const wbHead = h("div", { cls: "tpt-cc-field-head" });
    const titleGroup = h("div", { cls: "tpt-cc-title-line" });
    titleGroup.append(
      h("span", { cls: "tpt-cc-item-name" }, "🧬 Authoring Studio 2.0"),
      h("span", { cls: "tpt-cc-item-id" }, `~${estTokens.toLocaleString()} tok`)
    );
    wbHead.appendChild(titleGroup);

    const tierPill = h("div", { cls: "tpt-cc-tier-pill" });
    const stdBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-tier-btn${activeTier === "bulk" ? " is-active is-bulk" : ""}`,
        title: `Standard bulk model (${tierInfo.bulk.provider} · ${tierInfo.bulk.model})`,
      },
      "⚡ Standard"
    );
    stdBtn.addEventListener("click", () => { studioTier = "bulk"; render(); });

    const frBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-tier-btn${activeTier === "frontier" ? " is-active is-frontier" : ""}`,
        title: tierInfo.frontierConfigured
          ? `Frontier reasoning model (${tierInfo.frontier.provider} · ${tierInfo.frontier.model})`
          : "Frontier tier unconfigured in Preferences — falls back gracefully to Standard model",
      },
      tierInfo.frontierConfigured ? "🧠 Frontier" : "🧠 Frontier*"
    );
    frBtn.addEventListener("click", () => { studioTier = "frontier"; render(); });
    tierPill.append(stdBtn, frBtn);
    wbHead.appendChild(tierPill);
    wb.appendChild(wbHead);

    const modeBar = h("div", { cls: "tpt-cc-mode-tabs" });
    for (const [mId, mLbl] of [
      ["distill", "🧪 Distill"],
      ["scaffold", "🧩 Scaffold"],
      ["critique", "Critique"],
      ["neoteric", "⚡ Neoteric"],
    ]) {
      const mb = h(
        "button",
        { type: "button", cls: `tpt-cc-mode-tab${studioMode === mId ? " is-active" : ""}` },
        mLbl
      );
      mb.addEventListener("click", () => { studioMode = mId; render(); });
      modeBar.appendChild(mb);
    }
    wb.appendChild(modeBar);

    const sBody = h("div", { cls: "tpt-cc-studio2-body" });
    if (studioMode === "distill") renderStudio2DistillMode(sBody, draft, activeTier);
    else if (studioMode === "scaffold") renderStudio2ScaffoldMode(sBody, draft, activeTier);
    else if (studioMode === "critique") renderStudio2CritiqueMode(sBody, draft, activeTier);
    else renderStudio2NeotericMode(sBody, draft, activeTier, tierInfo);
    wb.appendChild(sBody);
    bodyHost.appendChild(wb);
  }

  function renderStudio2DistillMode(sBody, draft, activeTier) {
    const srcCount = (draft.sources || []).length;
    sBody.appendChild(
      h(
        "div",
        { cls: "tpt-cc-muted" },
        `Distills ${srcCount} attached Zotero source${srcCount === 1 ? "" : "s"} (up to 8 library items/notes) into structured Title, Research Question, Lenses, Boundary Criteria & Framework Brief.`
      )
    );
    const actRow = h("div", { cls: "tpt-cc-btn-row" });
    const runBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", disabled: studioBusy },
      studioBusy ? "Distilling Objective…" : "🧪 Distill Full Objective"
    );
    runBtn.addEventListener("click", async () => {
      studioBusy = true;
      render();
      try {
        const { result, cfg } = await api.runAuthoringDistill(draft, { tier: activeTier });
        studioDistillPreview = result;
        showStatus(`🧪 Distilled Objective preview (${cfg.tierLabel}: ${cfg.model}).`);
      } catch (e) {
        showStatus(`Distill failed: ${e.message}`, true);
      } finally {
        studioBusy = false;
        render();
      }
    });
    actRow.appendChild(runBtn);
    sBody.appendChild(actRow);

    const prev = studioDistillPreview;
    if (prev) {
      const card = h("div", { cls: "tpt-cc-studio2-card" });
      card.appendChild(h("div", { cls: "tpt-cc-item-name" }, prev.title || "(Untitled)"));
      if (prev.researchQuestion) card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `Inquiry: ${prev.researchQuestion}`));
      if (prev.boundaryCriteria) card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `Boundary: ${prev.boundaryCriteria}`));
      if (prev.lenses && prev.lenses.length) {
        const lRow = h("div", { cls: "tpt-cc-btn-row" });
        for (const l of prev.lenses) {
          lRow.appendChild(h("span", { cls: "tpt-cc-badge" }, l.slotHint ? `${l.name} [S${l.slotHint}]` : l.name));
        }
        card.appendChild(lRow);
      }
      const applyFields = () => {
        if (prev.title) draft.name = prev.title;
        if (prev.researchQuestion) draft.objective = prev.researchQuestion;
        if (prev.contextBrief) draft.contextBrief = prev.contextBrief;
        if (prev.boundaryCriteria) draft.boundaryCriteria = prev.boundaryCriteria;
        if (Array.isArray(prev.lenses) && prev.lenses.length) {
          draft.lensEntries = prev.lenses.map((l) => ({ name: l.name, description: l.description || "" }));
          draft.lenses = draft.lensEntries.map((l) => l.name);
        }
      };
      const aRow = h("div", { cls: "tpt-cc-btn-row" });
      const apDraft = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "✅ Apply to Draft");
      apDraft.addEventListener("click", () => { applyFields(); showStatus("Applied distilled fields to draft."); });
      const apSave = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "💾 Apply & Save");
      apSave.addEventListener("click", () => { applyFields(); saveEditingObjective(); });
      aRow.append(apDraft, apSave);
      card.appendChild(aRow);
      sBody.appendChild(card);
    }
  }

  function renderStudio2ScaffoldMode(sBody, draft, activeTier) {
    sBody.appendChild(
      h(
        "div",
        { cls: "tpt-cc-muted" },
        "Click any chip to cycle grounded options · Double-click a chip to enter custom phrasing · Click 📌 to lock phrases verbatim before re-rolling unlocked blanks."
      )
    );
    const getPinnedMap = () => {
      const map = {};
      if (studioScaffoldState && studioScaffoldState.pinnedSlots) {
        for (const [k, isLocked] of Object.entries(studioScaffoldState.pinnedSlots)) {
          if (isLocked && studioScaffoldState.selected && studioScaffoldState.selected[k]) {
            map[k] = studioScaffoldState.selected[k];
          }
        }
      }
      return map;
    };

    const actRow = h("div", { cls: "tpt-cc-btn-row" });
    const genBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", disabled: studioBusy },
      studioBusy
        ? "Building Scaffold…"
        : studioScaffoldState
        ? "🎲 Re-roll Unlocked Blanks"
        : "🧩 Build Fill-in-Blank Scaffold"
    );
    genBtn.addEventListener("click", async () => {
      studioBusy = true;
      render();
      try {
        const pinnedSlots = getPinnedMap();
        const { result, cfg } = await api.runAuthoringScaffold(draft, { tier: activeTier, pinnedSlots });
        studioScaffoldState = result;
        studioEditingBlankKey = "";
        const pinN = Object.keys(pinnedSlots).length;
        showStatus(
          pinN > 0
            ? `🎲 Re-rolled unlocked blanks while preserving ${pinN} pinned slot${pinN === 1 ? "" : "s"} (${cfg.model}).`
            : `🧩 Built grounded fill-in-the-blank scaffold (${cfg.model}).`
        );
      } catch (e) {
        showStatus(`Scaffold failed: ${e.message}`, true);
      } finally {
        studioBusy = false;
        render();
      }
    });
    actRow.appendChild(genBtn);

    const sc = studioScaffoldState;
    if (sc) {
      const lockBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "💾 Lock into Objective");
      lockBtn.addEventListener("click", () => {
        draft.objective = CommandCenterCore.assembleScaffoldObjectiveText(sc.templateSegments, sc.selected);
        if (sc.selected && sc.selected.boundary && !draft.boundaryCriteria) {
          draft.boundaryCriteria = `Scoped to: ${sc.selected.boundary}`;
        }
        if (Array.isArray(sc.suggestedLenses) && sc.suggestedLenses.length && !(draft.lensEntries || []).filter((l) => l.name).length) {
          draft.lensEntries = sc.suggestedLenses.map((l) => ({ name: l.name, description: l.description || "" }));
          draft.lenses = draft.lensEntries.map((l) => l.name);
        }
        showStatus("💾 Locked scaffold wording into Research Objective draft.");
      });
      actRow.appendChild(lockBtn);
    }
    sBody.appendChild(actRow);
    if (!sc) return;

    const slotToChipKey = { construct: "constructs", mechanism: "mechanisms", outcome: "outcomes", boundary: "boundaries" };
    const sentBox = h("div", { cls: "tpt-cc-scaffold-sentence" });
    for (const seg of sc.templateSegments || []) {
      if (seg.type !== "blank") {
        sentBox.appendChild(h("span", {}, seg.value || ""));
        continue;
      }
      const sk = seg.slotKey || "construct";
      const ck = slotToChipKey[sk] || "constructs";
      const opts = Array.isArray(sc.chips?.[ck]) ? sc.chips[ck] : [];
      const curVal = String(sc.selected?.[sk] || opts[0] || seg.label || sk);
      const isPinned = Boolean(sc.pinnedSlots?.[sk]);
      const chipWrap = h("span", { cls: `tpt-cc-blank-wrap${isPinned ? " is-pinned" : ""}` });

      if (studioEditingBlankKey === sk) {
        const inp = h("input", { type: "text", cls: "tpt-cc-blank-input", value: curVal });
        const commit = () => {
          const val = String(inp.value || "").trim();
          if (val) {
            sc.selected[sk] = val;
            if (!opts.some((o) => o.toLowerCase() === val.toLowerCase())) {
              if (!Array.isArray(sc.chips[ck])) sc.chips[ck] = [];
              sc.chips[ck].unshift(val);
            }
            sc.pinnedSlots[sk] = true;
          }
          studioEditingBlankKey = "";
          render();
        };
        inp.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); commit(); }
          else if (ev.key === "Escape") { studioEditingBlankKey = ""; render(); }
        });
        inp.addEventListener("blur", commit);
        chipWrap.appendChild(inp);
        setTimeout(() => { inp.focus(); inp.select(); }, 10);
      } else {
        const chipBtn = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-blank-chip${isPinned ? " is-pinned" : ""}`,
            title: `Click to cycle (${opts.length} options) · Double-click or click ✎ to type custom wording`,
          },
          `[${seg.label || sk.toUpperCase()}: ${curVal} ↻]`
        );
        let clickTimer = null;
        chipBtn.addEventListener("click", () => {
          if (!opts.length) return;
          if (clickTimer) clearTimeout(clickTimer);
          clickTimer = setTimeout(() => {
            clickTimer = null;
            const idx = opts.findIndex((o) => o.toLowerCase() === curVal.toLowerCase());
            sc.selected[sk] = opts[(idx + 1) % opts.length];
            render();
          }, 220);
        });
        chipBtn.addEventListener("dblclick", (ev) => {
          ev.preventDefault();
          if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
          }
          studioEditingBlankKey = sk;
          render();
        });
        const editBtn = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-pin-btn",
            title: `Type your own custom wording for ${seg.label || sk} (auto-pins verbatim)`,
          },
          "✎"
        );
        editBtn.addEventListener("click", () => {
          if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
          }
          studioEditingBlankKey = sk;
          render();
        });
        const pinBtn = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-pin-btn${isPinned ? " is-pinned" : ""}`,
            title: isPinned ? "Pinned verbatim — click to unlock" : "Pin verbatim so Re-roll only regenerates unlocked blanks",
          },
          isPinned ? "📌" : "○"
        );
        pinBtn.addEventListener("click", () => {
          sc.pinnedSlots[sk] = !isPinned;
          render();
        });
        chipWrap.append(chipBtn, editBtn, pinBtn);
      }
      sentBox.appendChild(chipWrap);
    }
    sBody.appendChild(sentBox);
    sBody.appendChild(
      h("div", { cls: "tpt-cc-studio2-preview" }, `Preview: ${CommandCenterCore.assembleScaffoldObjectiveText(sc.templateSegments, sc.selected)}`)
    );
  }

  function renderStudio2CritiqueMode(sBody, draft, activeTier) {
    sBody.appendChild(
      h(
        "div",
        { cls: "tpt-cc-muted" },
        "Audits your Objective against attached Zotero sources, sibling armed Objectives, and corpus saturation — 1-click + Apply patches auto-bump version (v1.0 → v1.1)."
      )
    );
    const actRow = h("div", { cls: "tpt-cc-btn-row" });
    const runBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", disabled: studioBusy },
      studioBusy ? "Running Diagnostic Critique…" : "Run Diagnostic Critique"
    );
    runBtn.addEventListener("click", async () => {
      studioBusy = true;
      render();
      try {
        const { result, cfg } = await api.runAuthoringCritique(draft, { tier: activeTier });
        studioCritiqueResult = result;
        studioAppliedCritiqueIds = new Set();
        showStatus(`Diagnostic Critique ready (${cfg.tierLabel}: ${cfg.model}).`);
      } catch (e) {
        showStatus(`Critique failed: ${e.message}`, true);
      } finally {
        studioBusy = false;
        render();
      }
    });
    actRow.appendChild(runBtn);
    sBody.appendChild(actRow);

    const crit = studioCritiqueResult;
    if (!crit) return;
    let total = 0;
    for (const [key, label] of [
      ["unaddressedConstructs", "🕳️ Unaddressed Source Constructs"],
      ["ambiguities", "⚖️ Jingle-Jangle & Ambiguities"],
      ["collisions", "🔀 Lens / Sibling Collisions"],
      ["clarifications", "✨ Concrete Clarifications"],
    ]) {
      const items = Array.isArray(crit[key]) ? crit[key] : [];
      if (!items.length) continue;
      total += items.length;
      const sec = h("div", { cls: "tpt-cc-crit-section" });
      sec.appendChild(h("div", { cls: "tpt-cc-field-label" }, `${label} (${items.length})`));
      for (const it of items) {
        const card = h("div", { cls: "tpt-cc-studio2-card" });
        const head = h("div", { cls: "tpt-cc-field-head" });
        const tl = h("div", { cls: "tpt-cc-title-line" });
        tl.append(
          h("span", { cls: `tpt-cc-badge${it.severity === "high" ? " tpt-cc-badge-warn" : ""}` }, it.severity.toUpperCase()),
          h("span", { cls: "tpt-cc-item-name" }, it.title)
        );
        const applied = studioAppliedCritiqueIds.has(it.id);
        const apBtn = h(
          "button",
          { type: "button", cls: `tpt-cc-mini-btn${applied ? " tpt-cc-btn-ok" : " tpt-cc-btn-cta"}`, disabled: applied },
          applied ? "✓ Applied" : it.patch?.label || "+ Apply to Objective"
        );
        apBtn.addEventListener("click", () => {
          const patched = CommandCenterCore.applyObjectiveCritiquePatch(draft, it.patch);
          Object.assign(draft, patched);
          studioAppliedCritiqueIds.add(it.id);
          showStatus(`Applied patch — Objective bumped to v${draft.version}.`);
        });
        head.append(tl, apBtn);
        card.appendChild(head);
        if (it.rationale) card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, it.rationale));
        if (it.sourceCitation) card.appendChild(h("div", { cls: "tpt-cc-muted" }, `Source: ${it.sourceCitation}`));
        sec.appendChild(card);
      }
      sBody.appendChild(sec);
    }
    if (!total) sBody.appendChild(h("div", { cls: "tpt-cc-muted" }, "No issues flagged — Objective is cleanly grounded."));
  }

  function renderStudio2NeotericMode(sBody, draft, activeTier, tierInfo) {
    if (activeTier !== "frontier") {
      const rec = h("div", { cls: "tpt-cc-frontier-rec" });
      rec.appendChild(
        h(
          "span",
          {},
          tierInfo.frontierConfigured
            ? `💡 Recommended: switch to 🧠 Frontier (${tierInfo.frontier.model}) for deeper contrarian & novel synthesis.`
            : "💡 Tip: configure an optional 🧠 Frontier model in Preferences for deepest Neoteric synthesis."
        )
      );
      if (tierInfo.frontierConfigured) {
        const sw = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-frontier" }, "Use 🧠 Frontier");
        sw.addEventListener("click", () => { studioTier = "frontier"; render(); });
        rec.appendChild(sw);
      }
      sBody.appendChild(rec);
    }
    const actRow = h("div", { cls: "tpt-cc-btn-row" });
    const runBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-frontier", disabled: studioBusy },
      studioBusy ? "Synthesizing Neoteric Avenues…" : "⚡ Generate Neoteric Avenues"
    );
    runBtn.addEventListener("click", async () => {
      studioBusy = true;
      render();
      try {
        const { result, cfg } = await api.runAuthoringNeoteric(draft, { tier: activeTier });
        studioNeotericResult = result;
        studioForkedNeotericIds = new Set();
        showStatus(`⚡ Generated ${(result.avenues || []).length} Neoteric avenue(s) (${cfg.tierLabel}: ${cfg.model}).`);
      } catch (e) {
        showStatus(`Neoteric Spark failed: ${e.message}`, true);
      } finally {
        studioBusy = false;
        render();
      }
    });
    actRow.appendChild(runBtn);
    sBody.appendChild(actRow);

    const neo = studioNeotericResult;
    if (!neo || !Array.isArray(neo.avenues) || !neo.avenues.length) return;
    for (const av of neo.avenues) {
      const card = h("div", { cls: "tpt-cc-studio2-card" });
      const head = h("div", { cls: "tpt-cc-field-head" });
      head.appendChild(h("span", { cls: "tpt-cc-item-name" }, `⚡ ${av.title}`));
      const forked = studioForkedNeotericIds.has(av.id);
      const fkBtn = h(
        "button",
        { type: "button", cls: `tpt-cc-mini-btn${forked ? " tpt-cc-btn-ok" : " tpt-cc-btn-frontier"}`, disabled: forked },
        forked ? "✓ Forked to Objectives" : "🧬 Fork as Experimental Objective"
      );
      fkBtn.addEventListener("click", async () => {
        fkBtn.disabled = true;
        try {
          await api.saveForkedNeotericObjective(av, draft);
          studioForkedNeotericIds.add(av.id);
          showStatus(`🧬 Forked experimental objective “${av.title}” and saved Zotero note.`);
        } catch (e) {
          showStatus(`Fork failed: ${e.message}`, true);
          fkBtn.disabled = false;
        }
      });
      head.appendChild(fkBtn);
      card.appendChild(head);
      if (av.conventionalAssumption) card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `Conventional Assumption: ${av.conventionalAssumption}`));
      if (av.neotericInversion) card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `Neoteric Inversion: ${av.neotericInversion}`));
      if (av.groundingCitations && av.groundingCitations.length) {
        const cRow = h("div", { cls: "tpt-cc-btn-row" });
        for (const c of av.groundingCitations) cRow.appendChild(h("span", { cls: "tpt-cc-badge" }, c));
        card.appendChild(cRow);
      }
      if (av.experimentalLenses && av.experimentalLenses.length) {
        card.appendChild(h("div", { cls: "tpt-cc-muted" }, `Experimental Lenses: ${av.experimentalLenses.map((l) => l.name).join(" · ")}`));
      }
      sBody.appendChild(card);
    }
  }

  // ── TAB 2: METHODOLOGY PACKS ───────────────────────────────────────────────

  function renderPacksTab(container, packs, snapshots) {
    if (showSavePackBar) {
      const card = h("div", { cls: "tpt-cc-callout" });
      const row = h("div", { cls: "tpt-cc-save-bar" });
      const nIn = h("input", { type: "text", cls: "tpt-cc-input", placeholder: "Study Pack name (e.g., Dissertation Ch. 2)" });
      const dIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-flex-grow", placeholder: "Short description…" });
      const vIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-ver-input", value: "1.0" });
      const ok = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "💾 Save Pack");
      ok.addEventListener("click", () => {
        const name = String(nIn.value || "").trim();
        if (!name) { showStatus("Enter a Study Pack name.", true); return; }
        api.saveCurrentAsStudyPack({ name, description: dIn.value, version: vIn.value || "1.0" });
        showSavePackBar = false;
        showStatus(`📸 Saved Study Pack “${name}”.`);
      });
      const cancel = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Cancel");
      cancel.addEventListener("click", () => { showSavePackBar = false; render(); });
      row.append(nIn, dIn, vIn, ok, cancel);
      card.appendChild(row);
      container.appendChild(card);
    }

    const bar = h("div", { cls: "tpt-cc-filter-bar" });
    const search = h("input", { type: "search", cls: "tpt-cc-search-input", placeholder: "Filter study & discipline packs…", value: searchQuery });
    const tableHost = h("div", { cls: "tpt-cc-matrix-pane" });
    search.addEventListener("input", () => {
      searchQuery = search.value;
      renderPacksTable(tableHost, packs);
    });
    bar.appendChild(search);

    const pills = h("div", { cls: "tpt-cc-pill-group" });
    for (const [id, lbl] of [
      ["all", "All packs"],
      ["saved", "My Saved"],
      ["builtin", "Built-In Presets (5)"],
      ["notes", `Zotero Notes (${packs.filter((p) => p.origin === "notes").length})`],
    ]) {
      const isAct = packFilter === id;
      const b = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-pill${isAct ? " is-active" : ""}`,
          "aria-pressed": isAct ? "true" : "false",
        },
        lbl
      );
      b.addEventListener("click", () => { packFilter = id; render(); });
      pills.appendChild(b);
    }
    bar.appendChild(pills);
    if (team.info && team.info.caps && team.info.caps.isGroup && team.info.caps.canWriteNotes) {
      const pinBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Pin the active palette + objectives as the lab standard in ${team.info.caps.libraryName}` }, "📌 Pin Pack as Group Standard");
      pinBtn.addEventListener("click", async () => {
        try {
          const res = await api.pinPackAsGroupStandard({ libraryID: team.info.libraryID, win: window });
          await refreshTeamContext();
          showStatus(`📌 ${res.created ? "Pinned" : "Updated"} Lab Standard v${res.version} in ${team.info.caps.libraryName}.`);
        } catch (e) {
          showStatus(e.message || String(e), true);
        }
      });
      bar.appendChild(pinBtn);
    }
    if (snapshots.length > 0) {
      const undoBtn = h(
        "button",
        { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-undo-prominent", title: "Inspect & compare saved workspace snapshots before restoring" },
        `↩ Undo Last Install (${snapshots.length})`
      );
      undoBtn.addEventListener("click", () => {
        openSnapshotTimeMachine(snapshots[0].id);
      });
      bar.appendChild(undoBtn);
    }
    container.appendChild(bar);

    renderPacksTable(tableHost, packs);
    container.appendChild(tableHost);

    // Auto-Snapshots Rollback Tray
    const tray = h("details", { cls: "tpt-cc-snapshots-tray" });
    tray.appendChild(h("summary", {}, `↩ Auto-Snapshots Rollback Tray (${snapshots.length}/${CommandCenterCore.MAX_SNAPSHOTS})`));
    const list = h("div", { cls: "tpt-cc-snapshots-list" });
    if (!snapshots.length) {
      list.appendChild(h("div", { cls: "tpt-cc-muted" }, "No snapshots yet. Installing any pack or co-author merge automatically snapshots your workspace."));
    } else {
      for (const snap of snapshots) {
        const r = h("div", { cls: "tpt-cc-snapshot-row" });
        const info = h("div");
        info.appendChild(h("span", { cls: "tpt-cc-item-name" }, snap.label));
        info.appendChild(h("span", { cls: "tpt-cc-muted" }, ` · ${(snap.objectives || []).filter((o) => !o.archived).length} obj`));
        const btn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "🔍 Inspect / Restore");
        btn.addEventListener("click", () => {
          openSnapshotTimeMachine(snap.id);
        });
        r.append(info, btn);
        list.appendChild(r);
      }
    }
    tray.appendChild(list);
    container.appendChild(tray);
  }

  function renderPacksTable(host, packs) {
    while (host.firstChild) host.removeChild(host.firstChild);
    const q = searchQuery.trim().toLowerCase();
    const filtered = packs.filter((p) => {
      if (packFilter !== "all" && p.origin !== packFilter) return false;
      if (q && !`${p.name} ${p.description} ${p.discipline}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (!filtered.length) {
      host.appendChild(h("div", { cls: "tpt-cc-empty" }, "No methodology packs match filter."));
      return;
    }

    const activeTax = api.resolveTaxonomy();
    const activeObjIds = new Set(api.getResearchProfiles().filter((o) => !o.archived).map((o) => o.id));
    const activePackId = api.getActiveStudyPackId();

    const wrap = h("div", { cls: "tpt-cc-table-wrap" });
    const table = h("table", { cls: "tpt-cc-table" });
    const hr = h("tr");
    for (const label of ["Methodology / Study Pack", "Palette (9)", "Objectives", "Batch Defaults", "Row actions"]) {
      hr.appendChild(h("th", {}, label));
    }
    const thead = h("thead");
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = h("tbody");
    for (const pack of filtered) {
      const tr = h("tr");
      const palDrift = CommandCenterCore.computeSuitePaletteDrift(activeTax.slots, [
        { id: pack.id, name: pack.name, installed: true, slots: pack.palette },
      ]);
      const palMatches = palDrift.driftedCount === 0;
      const objsMatch = pack.objectives.length > 0 && pack.objectives.every((o) => activeObjIds.has(o.id));

      const mTd = h("td", { cls: "tpt-cc-meta-cell" });
      const tl = h("div", { cls: "tpt-cc-title-line" });
      tl.appendChild(h("span", { cls: "tpt-cc-pack-title" }, `${pack.icon || "📦"} ${pack.name}`));
      tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, `v${pack.version}`));
      tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, pack.origin === "builtin" ? "Built-In" : pack.origin === "notes" ? "Zotero Note" : "Saved"));
      const isFullyInstalled = Boolean((activePackId && activePackId === pack.id) || (palMatches && (pack.objectives.length === 0 || objsMatch)));
      if (isFullyInstalled) {
        tl.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-ok" }, "★ Active"));
      }
      mTd.appendChild(tl);
      const sub = h("div", { cls: "tpt-cc-pack-sub" });
      sub.appendChild(makeDotRibbon(pack.palette));
      sub.appendChild(h("span", { cls: "tpt-cc-muted" }, `${pack.objectives.length} obj`));
      mTd.appendChild(sub);
      if (pack.description) mTd.appendChild(h("div", { cls: "tpt-cc-item-desc" }, pack.description));
      tr.appendChild(mTd);

      const mkInstTd = (isOn, onTxt, offTxt, scope) => {
        const td = h("td", { cls: "tpt-cc-status-cell" });
        const tip = isOn
          ? scope === "batchDefaults"
            ? `Batch defaults already active (${pack.batchDefaults.layout} · ${pack.batchDefaults.theme})`
            : `Active — click to deactivate ${scope} from “${pack.name}” (auto-snapshotted)`
          : `Install ${scope} from “${pack.name}” (auto-snapshotted)`;
        const btn = h("button", { type: "button", cls: `tpt-cc-cell-pill ${isOn ? "is-ok" : "is-missing"}`, title: tip }, isOn ? onTxt : offTxt);
        btn.addEventListener("click", () => {
          if (isOn) {
            if (scope === "batchDefaults") {
              showStatus(`✓ Batch defaults from “${pack.name}” are already active.`);
              return;
            }
            api.deactivateStudyPack(pack, scope);
            showStatus(`↩ Deactivated ${scope} from “${pack.name}” (click ↩ Undo Last Install anytime).`);
          } else {
            api.installStudyPack(pack, scope);
            showStatus(`Installed ${scope} from “${pack.name}” (previous workspace snapshotted).`);
          }
        });
        td.appendChild(btn);
        return td;
      };

      const curBd = api.getCurrentBatchDefaults();
      const bdMatches = curBd.layout === pack.batchDefaults.layout && curBd.theme === pack.batchDefaults.theme;
      tr.appendChild(mkInstTd(palMatches, "✓ Active", "+ Install", "palette"));
      tr.appendChild(mkInstTd(objsMatch, `✓ Active (${pack.objectives.length})`, `+ Install (${pack.objectives.length})`, "objectives"));
      tr.appendChild(mkInstTd(bdMatches, "✓ Applied", "+ Apply", "batchDefaults"));

      const aTd = h("td", { cls: "tpt-cc-actions-cell" });
      const row = h("div", { cls: "tpt-cc-btn-row" });
      const fullBtn = h(
        "button",
        {
          type: "button",
          cls: isFullyInstalled ? "tpt-cc-mini-btn tpt-cc-btn-uninstall" : "tpt-cc-mini-btn tpt-cc-btn-accent",
          title: isFullyInstalled ? "Deactivate & uninstall this active pack" : "Atomically install Palette, Objectives & Batch Defaults",
        },
        isFullyInstalled ? "✕ Uninstall Full Pack" : "Install Full Pack"
      );
      fullBtn.addEventListener("click", () => {
        if (isFullyInstalled) {
          api.deactivateStudyPack(pack, "full");
          showStatus(`↩ Uninstalled Study Pack “${pack.name}” (auto-snapshotted for 1-click Undo).`);
        } else {
          api.installStudyPack(pack, "full");
          showStatus(`📦 Installed full Study Pack “${pack.name}” (click ↩ Undo Last Install anytime).`);
        }
      });
      const diffBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Diff");
      diffBtn.addEventListener("click", () => {
        loadDiffFromParsed(pack);
        shareSubTab = "diff";
        activeTab = "share";
        render();
      });
      const shBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Share 📤");
      shBtn.addEventListener("click", () => {
        shareTargetKey = `pack:${pack.id}`;
        shareSubTab = "builder";
        activeTab = "share";
        render();
      });
      row.append(fullBtn, diffBtn, shBtn);
      if (pack.origin === "saved") {
        const del = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger" }, "×");
        del.addEventListener("click", () => {
          api.setSavedPacks(CommandCenterCore.removeSavedPack(api.getSavedPacks(), pack.id));
          showStatus(`Removed saved pack “${pack.name}”.`);
        });
        row.appendChild(del);
      }
      aTd.appendChild(row);
      tr.appendChild(aTd);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    host.appendChild(wrap);
  }

  // ── TAB 3: INTERACTIVE TAXONOMY PALETTE STUDIO ─────────────────────────────

  function commitActivePaletteSlots(nextSlots, msg = "") {
    const clean = CommandCenterCore.normalizePaletteSlots(nextSlots);
    api.applyPaletteLocally(clean);
    if (msg) showStatus(msg);
    else render();
  }

  function renderPalettesTab(container, savedPalettes, peers) {
    const topBar = h("div", { cls: "tpt-cc-filter-bar" });
    const btns = h("div", { cls: "tpt-cc-btn-row" });
    const newPalBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", title: "Create a custom or compact palette right inside Palette Studio" }, "✨ + New / Build Palette");
    newPalBtn.addEventListener("click", () => {
      showNewPaletteBar = !showNewPaletteBar;
      if (showNewPaletteBar) showSavePaletteBar = false;
      render();
    });
    const saveBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "💾 Save Active Palette");
    saveBtn.addEventListener("click", () => {
      showSavePaletteBar = !showSavePaletteBar;
      if (showSavePaletteBar) showNewPaletteBar = false;
      render();
    });
    const bAllBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "Broadcast Active Palette → Suite");
    bAllBtn.addEventListener("click", () => {
      const res = api.broadcastPaletteToSuite(api.resolveTaxonomy().slots);
      showStatus(`🎨 Broadcast active palette across ${res.synced} suite plugin(s).`);
    });
    const expQdc = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Export .qdc…");
    expQdc.addEventListener("click", async () => {
      const p = await api.exportRefiQdaCodebookViaPicker(window);
      if (p) showStatus(`Exported REFI-QDA codebook: ${p}`);
    });
    const copyJson = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Copy .json");
    copyJson.addEventListener("click", () => {
      const json = JSON.stringify(api.exportPaletteJSON(), null, 2);
      if (copyToClipboard(json)) showStatus("Copied taxonomy palette JSON to clipboard.");
    });
    btns.append(newPalBtn, saveBtn, bAllBtn, expQdc, copyJson);
    topBar.appendChild(btns);
    container.appendChild(topBar);

    if (deletedPaletteUndo && deletedPaletteUndo.palette) {
      const uBar = h("div", { cls: "tpt-cc-callout tpt-cc-undo-banner" });
      const uL = h("div", { cls: "tpt-cc-title-line" });
      uL.appendChild(h("strong", {}, `🗑️ Deleted saved palette “${deletedPaletteUndo.palette.name}”`));
      const uBtns = h("div", { cls: "tpt-cc-btn-row" });
      const uBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "↩ Undo Delete");
      uBtn.addEventListener("click", () => {
        const restored = deletedPaletteUndo.palette;
        api.setSavedPalettes(CommandCenterCore.upsertSavedPalette(api.getSavedPalettes(), restored));
        deletedPaletteUndo = null;
        showStatus(`↩ Restored saved palette “${restored.name}”.`);
      });
      const uDis = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Dismiss");
      uDis.addEventListener("click", () => { deletedPaletteUndo = null; render(); });
      uBtns.append(uBtn, uDis);
      uBar.append(uL, uBtns);
      container.appendChild(uBar);
    }

    if (showNewPaletteBar) {
      const card = h("div", { cls: "tpt-cc-callout tpt-cc-new-palette-bar" });
      card.appendChild(h("div", { cls: "tpt-cc-field-label" }, "✨ Build New Custom Palette"));
      const row = h("div", { cls: "tpt-cc-save-bar" });
      const nIn = h("input", { type: "text", cls: "tpt-cc-input", placeholder: "New Palette title (e.g., Study 5-Color)…" });
      const tplSel = mountZccAvionicsSelect(null, {
        mount: false,
        compact: true,
        heading: "PALETTE BASELINE TEMPLATE",
        value: "clone",
        options: [
          { value: "clone", label: "Clone Active Codebook" },
          { value: "default9", label: "Academic 9-Slot Defaults" },
          { value: "compact5", label: "Purpose-Built 5-Slot (4 parked)" },
          { value: "minimal4", label: "Minimal 4-Slot (5 parked)" },
        ],
      });
      const ok = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "Create & Edit");
      ok.addEventListener("click", () => {
        const name = String(nIn.value || "").trim();
        if (!name) return;
        const tpl = tplSel.value;
        let base = tpl === "clone"
          ? CommandCenterCore.normalizePaletteSlots(api.resolveTaxonomy().slots)
          : CommandCenterCore.normalizePaletteSlots(CommandCenterCore.DEFAULT_SLOTS);
        if (tpl === "compact5") base = base.map((s, i) => Object.assign({}, s, { enabled: i < 5 }));
        else if (tpl === "minimal4") base = base.map((s, i) => Object.assign({}, s, { enabled: i < 4 }));
        api.setSavedPalettes(CommandCenterCore.upsertSavedPalette(api.getSavedPalettes(), { name, slots: base }));
        api.applyPaletteLocally(base);
        showNewPaletteBar = false;
        showStatus(`✨ Created & activated custom palette “${name}”.`);
      });
      const cn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Cancel");
      cn.addEventListener("click", () => { showNewPaletteBar = false; render(); });
      row.append(nIn, tplSel, ok, cn);
      card.appendChild(row);
      container.appendChild(card);
    }

    if (showSavePaletteBar) {
      const card = h("div", { cls: "tpt-cc-callout" });
      const row = h("div", { cls: "tpt-cc-save-bar" });
      const nIn = h("input", { type: "text", cls: "tpt-cc-input", placeholder: "Named palette title…" });
      const ok = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "Save Palette");
      ok.addEventListener("click", () => {
        const name = String(nIn.value || "").trim();
        if (!name) return;
        const next = CommandCenterCore.upsertSavedPalette(api.getSavedPalettes(), {
          name,
          slots: api.resolveTaxonomy().slots,
        });
        api.setSavedPalettes(next);
        showSavePaletteBar = false;
        showStatus(`🎨 Saved named palette “${name}”.`);
      });
      row.append(nIn, ok);
      card.appendChild(row);
      container.appendChild(card);
    }

    const activeTax = api.resolveTaxonomy();
    const activeNormSlots = CommandCenterCore.normalizePaletteSlots(activeTax.slots);
    const rows = [
      { id: "__active__", name: "Active Workspace Palette", slots: activeNormSlots, isActive: true },
      ...savedPalettes.map((p) => Object.assign({}, p, { isActive: false })),
    ];

    const wrap = h("div", { cls: "tpt-cc-table-wrap" });
    const table = h("table", { cls: "tpt-cc-table" });
    const hr = h("tr");
    hr.appendChild(h("th", {}, "Palette (Active Color Ribbon)"));
    for (const p of peers) hr.appendChild(h("th", {}, p.name));
    hr.appendChild(h("th", {}, "Row actions"));
    const thead = h("thead");
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = h("tbody");
    for (const row of rows) {
      const tr = h("tr");
      const rSlots = CommandCenterCore.normalizePaletteSlots(row.slots);
      const rActiveCnt = rSlots.filter((s) => s.enabled !== false).length;
      const rDrift = CommandCenterCore.computeSuitePaletteDrift(rSlots, peers);
      const mTd = h("td", { cls: "tpt-cc-meta-cell" });
      const tl = h("div", { cls: "tpt-cc-title-line" });
      tl.appendChild(h("span", { cls: "tpt-cc-item-name" }, row.name));
      if (row.isActive) tl.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-ok" }, `Active (${rActiveCnt}/9)`));
      else tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, `${rActiveCnt} active`));
      if (rDrift.driftedCount > 0) tl.appendChild(h("span", { cls: "tpt-cc-dot-drift" }));
      mTd.appendChild(tl);
      const sub = h("div", { cls: "tpt-cc-pack-sub" });
      sub.appendChild(makeDotRibbon(rSlots.filter((s) => s.enabled !== false)));
      mTd.appendChild(sub);
      tr.appendChild(mTd);

      for (const peerRes of rDrift.peers) {
        const td = h("td", { cls: "tpt-cc-status-cell" });
        if (peerRes.status === "missing") {
          td.appendChild(h("span", { cls: "tpt-cc-cell-pill is-excluded" }, "○ Not installed"));
        } else if (peerRes.status === "synced") {
          td.appendChild(h("span", { cls: "tpt-cc-cell-pill is-ok" }, "✓ Synced"));
        } else {
          const btn = h(
            "button",
            { type: "button", cls: "tpt-cc-cell-pill is-outdated", title: `Differs on slot(s): ${peerRes.driftedSlots.join(", ")}` },
            `↻ Drift (${peerRes.driftedSlots.length})`
          );
          btn.addEventListener("click", () => {
            api.broadcastPaletteToSuite(rSlots, { targetPluginId: peerRes.id });
            showStatus(`Synced palette to ${peerRes.name}.`);
          });
          td.appendChild(btn);
        }
        tr.appendChild(td);
      }

      const aTd = h("td", { cls: "tpt-cc-actions-cell" });
      const aRow = h("div", { cls: "tpt-cc-btn-row" });
      const bBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Make active and push to all suite plugins" }, "Broadcast →");
      bBtn.addEventListener("click", () => {
        const res = api.broadcastPaletteToSuite(rSlots);
        showStatus(`🎨 Broadcast “${row.name}” across ${res.synced} suite plugin(s).`);
      });
      aRow.appendChild(bBtn);
      if (!row.isActive) {
        const editBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Load “${row.name}” into Active Codebook Studio below` }, "Edit");
        editBtn.addEventListener("click", () => commitActivePaletteSlots(rSlots, `🎨 Loaded “${row.name}” into Active Codebook Studio.`));
        const del = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger", title: `Delete saved palette “${row.name}” (Undo available)` }, "×");
        del.addEventListener("click", () => {
          deletedPaletteUndo = { palette: JSON.parse(JSON.stringify(row)), deletedAt: Date.now() };
          api.setSavedPalettes(CommandCenterCore.removeSavedPalette(api.getSavedPalettes(), row.id));
          showStatus(`Deleted saved palette “${row.name}” — click ↩ Undo Delete to restore.`);
        });
        aRow.append(editBtn, del);
      }
      aTd.appendChild(aRow);
      tr.appendChild(aTd);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    container.appendChild(wrap);

    // Interactive Active Codebook Studio + Left Parked Swatches Tray
    const activeSlots = activeNormSlots.filter((s) => s.enabled !== false);
    const parkedSlots = activeNormSlots.filter((s) => s.enabled === false);

    const studioWrap = h("div", { cls: "tpt-cc-palette-studio-wrap tpt-cc-mt-12" });
    const sHead = h("div", { cls: "tpt-cc-palette-studio-head" });
    const shL = h("div", { cls: "tpt-cc-title-line" });
    shL.appendChild(h("h3", { cls: "tpt-cc-card-title" }, `Active Codebook Studio (${activeSlots.length} Active${parkedSlots.length ? ` · ${parkedSlots.length} Parked` : ""})`));
    shL.appendChild(h("span", { cls: "tpt-cc-muted" }, "Click dot for color picker · Click Name or Keywords to edit · Drag cards to reorder or park on left"));
    sHead.appendChild(shL);
    if (parkedSlots.length > 0) {
      const restAll = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, `↺ Restore All (${parkedSlots.length})`);
      restAll.addEventListener("click", () => commitActivePaletteSlots(activeNormSlots.map((s) => Object.assign({}, s, { enabled: true })), "↺ Restored all 9 swatches."));
      sHead.appendChild(restAll);
    }
    studioWrap.appendChild(sHead);

    const studioLayout = h("div", { cls: "tpt-cc-palette-studio-layout" });

    const parkedTray = h("div", { cls: `tpt-cc-parked-tray${parkedSlots.length ? " has-parked" : ""}` });
    parkedTray.appendChild(h("div", { cls: "tpt-cc-field-label" }, `🅿️ Parked Swatches (${parkedSlots.length})`));
    parkedTray.addEventListener("dragover", (ev) => { ev.preventDefault(); parkedTray.classList.add("is-drag-over"); });
    parkedTray.addEventListener("dragleave", () => parkedTray.classList.remove("is-drag-over"));
    parkedTray.addEventListener("drop", (ev) => {
      ev.preventDefault();
      parkedTray.classList.remove("is-drag-over");
      const fromNum = ev.dataTransfer?.getData("text/plain") || draggingSlotNum;
      draggingSlotNum = "";
      if (!fromNum) return;
      const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, fromNum, false);
      if (!res.changed && res.reason) { showStatus(res.reason, true); return; }
      if (res.changed) commitActivePaletteSlots(res.slots, `🅿️ Parked Slot ${fromNum} — drag back anytime.`);
    });

    if (!parkedSlots.length) {
      parkedTray.appendChild(h("div", { cls: "tpt-cc-parked-empty" }, "Drag any card here (or click ×) to build smaller purpose-built palettes. Drag back right anytime."));
    } else {
      const ptList = h("div", { cls: "tpt-cc-parked-list" });
      for (const ps of parkedSlots) {
        const chip = h("div", { cls: "tpt-cc-parked-card", draggable: "true" });
        chip.style.setProperty("--tpt-cc-dot-color", ps.hex);
        chip.addEventListener("dragstart", (ev) => {
          draggingSlotNum = ps.num;
          chip.classList.add("is-dragging");
          try { ev.dataTransfer?.setData("text/plain", ps.num); } catch (_) {}
        });
        chip.addEventListener("dragend", () => { chip.classList.remove("is-dragging"); draggingSlotNum = ""; });
        const pRow = h("div", { cls: "tpt-cc-parked-row" });
        pRow.append(makeDotEl(ps.hex), h("span", { cls: "tpt-cc-item-name" }, ps.name));
        const addBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-parked-restore", title: `Restore “${ps.name}” to Active Codebook` }, "+ Add");
        addBtn.addEventListener("click", () => {
          const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, ps.num, true);
          if (res.changed) commitActivePaletteSlots(res.slots, `✓ Restored “${ps.name}”.`);
        });
        pRow.appendChild(addBtn);
        chip.appendChild(pRow);
        if (ps.label) chip.appendChild(h("div", { cls: "tpt-cc-parked-sub" }, ps.label));
        ptList.appendChild(chip);
      }
      parkedTray.appendChild(ptList);
    }
    studioLayout.appendChild(parkedTray);

    const grid = h("div", { cls: "tpt-cc-slot-grid tpt-cc-interactive-slot-grid" });
    grid.addEventListener("dragover", (ev) => { ev.preventDefault(); grid.classList.add("is-grid-drop-active"); });
    grid.addEventListener("dragleave", (ev) => { if (!grid.contains(ev.relatedTarget)) grid.classList.remove("is-grid-drop-active"); });
    grid.addEventListener("drop", (ev) => {
      grid.classList.remove("is-grid-drop-active");
      if (ev.target && ev.target.closest && ev.target.closest(".tpt-cc-slot-card")) return;
      ev.preventDefault();
      const fromNum = ev.dataTransfer?.getData("text/plain") || draggingSlotNum;
      draggingSlotNum = "";
      if (!fromNum) return;
      const src = activeNormSlots.find((x) => x.num === fromNum);
      if (src && src.enabled === false) {
        const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, fromNum, true);
        if (res.changed) commitActivePaletteSlots(res.slots, `✓ Restored “${src.name}”.`);
      }
    });

    activeSlots.forEach((s, activeIdx) => {
      const c = h("div", { cls: "tpt-cc-slot-card tpt-cc-interactive-slot-card", draggable: "true" });
      c.style.setProperty("--tpt-cc-slot-accent", s.hex);
      c.addEventListener("dragstart", (ev) => {
        if (ev.target && ["INPUT", "TEXTAREA"].includes(ev.target.tagName)) { ev.preventDefault(); return; }
        draggingSlotNum = s.num;
        c.classList.add("is-dragging");
        try { ev.dataTransfer?.setData("text/plain", s.num); } catch (_) {}
      });
      c.addEventListener("dragend", () => { c.classList.remove("is-dragging"); draggingSlotNum = ""; });
      c.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        if (draggingSlotNum && draggingSlotNum !== s.num) c.classList.add("is-drag-over");
      });
      c.addEventListener("dragleave", () => c.classList.remove("is-drag-over"));
      c.addEventListener("drop", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        c.classList.remove("is-drag-over");
        const fromNum = ev.dataTransfer?.getData("text/plain") || draggingSlotNum;
        draggingSlotNum = "";
        if (!fromNum || fromNum === s.num) return;
        const res = CommandCenterCore.reorderPaletteSlots(activeNormSlots, fromNum, s.num, { forceEnable: true });
        if (res.changed) commitActivePaletteSlots(res.slots, "🎨 Updated Active Codebook order.");
      });

      const top = h("div", { cls: "tpt-cc-slot-card-top" });
      const tl = h("div", { cls: "tpt-cc-title-line" });
      tl.appendChild(h("span", { cls: "tpt-cc-drag-grip", title: "Drag to reorder or drag left to park" }, "⋮⋮"));

      const dotPick = h("label", { cls: "tpt-cc-color-dot-picker", title: `Click to pick color for Slot ${s.num}` });
      dotPick.appendChild(makeDotEl(s.hex));
      const cIn = h("input", { type: "color", cls: "tpt-cc-sr-color-input", value: CommandCenterCore.validHex(s.hex, "#FFD400") });
      cIn.addEventListener("change", () => {
        const res = CommandCenterCore.updatePaletteSlotFields(activeNormSlots, s.num, { hex: cIn.value });
        if (res.changed) commitActivePaletteSlots(res.slots);
      });
      dotPick.appendChild(cIn);
      tl.appendChild(dotPick);
      tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, `Slot ${s.num}`));
      tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, s.hex));
      if (TriageCore && typeof TriageCore.contrastRatio === "function") {
        const dRatio = Number(TriageCore.contrastRatio(s.hex, "#0e1525") || 0);
        const lRatio = Number(TriageCore.contrastRatio(s.hex, "#ffffff") || 0);
        const dPass = dRatio >= 4.5;
        const lPass = lRatio >= 3.0;
        tl.appendChild(
          h(
            "span",
            {
              cls: `tpt-cc-cell-pill ${dPass ? "is-ok" : "is-outdated"}`,
              style: "font-size:9.5px;padding:1px 5px;",
              title: `WCAG contrast on Dark surface (#0e1525): ${dRatio.toFixed(1)}:1 · on Light surface (#ffffff): ${lRatio.toFixed(1)}:1`,
            },
            `🌙 ${dRatio.toFixed(1)} · ☀ ${lRatio.toFixed(1)}`
          )
        );
      }

      const tools = h("div", { cls: "tpt-cc-slot-card-tools" });
      if (activeIdx > 0) {
        const prev = activeSlots[activeIdx - 1];
        const mvL = h("button", { type: "button", cls: "tpt-cc-slot-micro-btn", title: "Move earlier" }, "←");
        mvL.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const res = CommandCenterCore.reorderPaletteSlots(activeNormSlots, s.num, prev.num);
          if (res.changed) commitActivePaletteSlots(res.slots);
        });
        tools.appendChild(mvL);
      }
      if (activeIdx < activeSlots.length - 1) {
        const next = activeSlots[activeIdx + 1];
        const mvR = h("button", { type: "button", cls: "tpt-cc-slot-micro-btn", title: "Move later" }, "→");
        mvR.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const res = CommandCenterCore.reorderPaletteSlots(activeNormSlots, next.num, s.num);
          if (res.changed) commitActivePaletteSlots(res.slots);
        });
        tools.appendChild(mvR);
      }
      const pkBtn = h("button", { type: "button", cls: "tpt-cc-slot-micro-btn is-park", title: `Park “${s.name}” on left tray` }, "×");
      pkBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const res = CommandCenterCore.setPaletteSlotEnabled(activeNormSlots, s.num, false);
        if (!res.changed && res.reason) { showStatus(res.reason, true); return; }
        if (res.changed) commitActivePaletteSlots(res.slots, `🅿️ Parked “${s.name}”.`);
      });
      tools.appendChild(pkBtn);
      top.append(tl, tools);
      c.appendChild(top);

      // Dedicated Row 2 for inline editable slot name
      const nameRow = h("div", { cls: "tpt-cc-slot-card-name-row" });
      if (editingSlotTarget && editingSlotTarget.num === s.num && editingSlotTarget.field === "name") {
        const nIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-slot-inline-input", value: s.name });
        const commitN = () => {
          const val = String(nIn.value || "").trim();
          editingSlotTarget = null;
          if (val && val !== s.name) {
            const res = CommandCenterCore.updatePaletteSlotFields(activeNormSlots, s.num, { name: val });
            if (res.changed) { commitActivePaletteSlots(res.slots); return; }
          }
          render();
        };
        nIn.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); commitN(); }
          else if (ev.key === "Escape") { editingSlotTarget = null; render(); }
        });
        nIn.addEventListener("blur", commitN);
        nameRow.appendChild(nIn);
        setTimeout(() => { nIn.focus(); nIn.select(); }, 10);
      } else {
        const nSp = h("span", { cls: "tpt-cc-item-name tpt-cc-editable-text", title: "Click to rename slot inline" }, s.name);
        nSp.addEventListener("click", (ev) => { ev.stopPropagation(); editingSlotTarget = { num: s.num, field: "name" }; render(); });
        nameRow.appendChild(nSp);
      }
      c.appendChild(nameRow);

      if (editingSlotTarget && editingSlotTarget.num === s.num && editingSlotTarget.field === "label") {
        const dIn = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-slot-inline-desc", value: s.label || "", placeholder: "Add keywords or semantic meaning…" });
        const commitD = () => {
          const val = String(dIn.value || "").trim();
          editingSlotTarget = null;
          if (val !== (s.label || "")) {
            const res = CommandCenterCore.updatePaletteSlotFields(activeNormSlots, s.num, { label: val });
            if (res.changed) { commitActivePaletteSlots(res.slots); return; }
          }
          render();
        };
        dIn.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); commitD(); }
          else if (ev.key === "Escape") { editingSlotTarget = null; render(); }
        });
        dIn.addEventListener("blur", commitD);
        c.appendChild(dIn);
        setTimeout(() => { dIn.focus(); dIn.setSelectionRange(dIn.value.length, dIn.value.length); }, 10);
      } else {
        const dEl = h("div", { cls: "tpt-cc-item-desc tpt-cc-editable-desc", title: "Click to edit keywords / semantic meaning inline" }, s.label || "+ Click to add keywords…");
        dEl.addEventListener("click", (ev) => { ev.stopPropagation(); editingSlotTarget = { num: s.num, field: "label" }; render(); });
        c.appendChild(dEl);
      }

      grid.appendChild(c);
    });
    studioLayout.appendChild(grid);
    studioWrap.appendChild(studioLayout);
    container.appendChild(studioWrap);
  }

  // ── TAB 4: COLLEAGUE SHARE, DIFF & METHODS ─────────────────────────────────

  function renderShareTab(container, profiles, packs) {
    const sharePack = resolveSharePack(profiles, packs);
    const allShareAssets = Array.isArray(researchAssets) ? researchAssets : [];
    const privacy = computeSharePrivacySummary(sharePack, allShareAssets);
    const cart = ensureShareCart();
    const ing = cart.ingredients;
    const packSum = getPackSummary();
    const cartCounts = CommandCenterCore.countShareKitCartItems(cart, {
      assets: allShareAssets,
      recordedChronicleLevels: getRecordedChronicleLevelSet(),
    });

    // Recessed 3-Sub-Tab Bar
    const subNavShell = h("div", { cls: "tpt-cc-chart-tabs-shell tpt-cc-subtab-shell" });
    subNavShell.appendChild(h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "PACKAGE & SHARE CONSOLE CHANNELS"));
    const subTabsRow = h("div", { cls: "tpt-cc-chart-tabs", role: "tablist" });
    for (const st of [
      { id: "builder", label: `📦 6-Bay Package Builder${cartCounts.totalStagedCount > 0 ? ` (${cartCounts.totalStagedCount})` : ""}` },
      { id: "diff", label: `🔀 Co-Author Diff & Merge${diffResult ? " ●" : ""}` },
      { id: "methods", label: "📝 Methods Boilerplate" },
    ]) {
      const sb = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-chart-tab${shareSubTab === st.id ? " is-active" : ""}`,
          role: "tab",
        },
        st.label
      );
      sb.addEventListener("click", () => { shareSubTab = st.id; render(); });
      subTabsRow.appendChild(sb);
    }
    subNavShell.appendChild(subTabsRow);
    container.appendChild(subNavShell);

    if (shareSubTab === "builder") {
      const c1 = h("div", { cls: "tpt-cc-card tpt-cc-pb-card" });
      const uiTheme = getUiTheme();
      const stagedAssets = allShareAssets.filter((a) => selectedAssetIds.has(a.id));
      const availableAssets = allShareAssets.filter((a) => !selectedAssetIds.has(a.id));
      const peekZoteroShareAsset = (asset) => {
        if (!asset) return;
        if (
          typeof AporiaPipelineGuideZotero !== "undefined" &&
          typeof AporiaPipelineGuideZotero.openZoteroShareKitLightbox === "function" &&
          (asset.itemKind === "virtual" || typeof asset.virtualTextContent === "string")
        ) {
          AporiaPipelineGuideZotero.openZoteroShareKitLightbox(document, {
            id: asset.id,
            title: asset.scopeName || asset.title || asset.fileName,
            fileName: asset.fileName,
            ext: asset.ext || ".md",
            content: asset.virtualTextContent || "",
            sizeBytes: asset.sizeBytes,
          });
          return;
        }
        if (asset.itemID && api && typeof api.openZoteroAsset === "function") {
          api.openZoteroAsset(asset.itemID);
        }
      };
      const zQualCb = resolveZoteroQualitativeCodebookForShare();
      const treeDate = new Date().toISOString().slice(0, 10);
      const previewChronicleFiles = buildChronicleFilesForShare(treeDate);
      const previewAnalyticsFiles = buildAnalyticsFilesForShare(
        triageAnalytics ||
          CommandCenterCore.computeCorpusTriageStats({
            corpusItems: Array.isArray(api._lastCorpusItems) ? api._lastCorpusItems : [],
            assets: allShareAssets,
            objectives: api.getResearchProfiles(),
            saturation: corpusSaturation || [],
            taxonomy: api.resolveTaxonomy(),
          }),
        (team.info && team.info.collectionName) || "Zotero Library",
        treeDate
      );
      const previewTree = CommandCenterCore.buildShareKitZipPreviewTree(sharePack, {
        dateISO: treeDate,
        includeObjectives: ing.includeObjectives,
        includeQdc: ing.includeQdc,
        includeHtml: ing.includeHtml,
        includeJson: ing.includeJson,
        includeMethodsBoilerplate: ing.includeMethodsBoilerplate,
        extraPacks: getResolvedShareExtraPacks(),
        includeNlmPrompts: ing.includeNlmPrompts,
        selectedAssets: ing.includeAssets ? stagedAssets : [],
        analyticsFiles: previewAnalyticsFiles,
        includeExecutivePoster: ing.includeExecutivePoster,
        includeOledBrief: ing.includeOledBrief,
        includePrismaFunnel: ing.includePrismaFunnel,
        includeStudyChronicle: ing.includeStudyChronicle,
        includeChronicleSlices: ing.includeChronicleSlices,
        chronicleSliceLevels: cart.chronicleSliceLevels || [],
        chronicleFiles: previewChronicleFiles,
        qualitativeCodebook: ing.includeQdc ? zQualCb : null,
      });

      const zHostForIrb = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      const zIrbCheck =
        typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.loadZoteroIrbShieldSync === "function"
          ? AporiaPipelineGuideZotero.loadZoteroIrbShieldSync(zHostForIrb)
          : { active: false, tokenCount: 0, corruptError: "" };
      const irbLive = zIrbCheck && zIrbCheck.corruptError
        ? { status: "corrupt", tokenCount: 0, error: String(zIrbCheck.corruptError) }
        : zIrbCheck && zIrbCheck.active && zIrbCheck.tokenCount > 0
        ? { status: "active", tokenCount: Number(zIrbCheck.tokenCount) || 0, error: "" }
        : { status: "clear", tokenCount: 0, error: "" };

      const singleArtifactPreview =
        shareFormat === "qdc"
          ? (() => {
              const xml = CommandCenterCore.buildRefiQdaCodebookQDC(privacy.scrubbed, {
                triageCore: TriageCore,
                qualitativeCodebook: zQualCb,
              });
              const codeCnt = 9 + Number((zQualCb && zQualCb.codeCount) || 0);
              return {
                ext: ".qdc",
                fileName: `Codebook_CAQDAS_${treeDate}.qdc`,
                lcd: `1 FILE · .QDC · ${codeCnt} CODES (~${CommandCenterCore.formatBytesHuman(xml.length)})`,
                kicker: `SINGLE-ARTIFACT OUTPUT · REFI-QDA 1.0 XML CODEBOOK (${codeCnt} CODES)`,
                content: xml,
              };
            })()
          : shareFormat === "html"
          ? (() => {
              const htmlStr = CommandCenterCore.buildColleagueHandoutHTML(privacy.scrubbed, { triageCore: TriageCore });
              return {
                ext: ".html",
                fileName: `Methodology_Handout_${treeDate}.html`,
                lcd: `1 FILE · OLED .HTML (~${CommandCenterCore.formatBytesHuman(htmlStr.length)})`,
                kicker: "SINGLE-ARTIFACT OUTPUT · ZERO-INSTALL STANDALONE OLED METHODOLOGY HANDOUT",
                content: htmlStr,
              };
            })()
          : shareFormat === "md"
          ? (() => {
              const mdStr = CommandCenterCore.formatStudyPackMD(privacy.scrubbed, { triageCore: TriageCore });
              return {
                ext: ".md",
                fileName: `Methodology_Pack_${treeDate}.md`,
                lcd: `1 FILE · PACK .MD (~${CommandCenterCore.formatBytesHuman(mdStr.length)})`,
                kicker: "SINGLE-ARTIFACT OUTPUT · RELOADABLE MARKDOWN METHODOLOGY PACK",
                content: mdStr,
              };
            })()
          : null;

      // ── 1. Avionics Payload & 6-Bay Readiness Annunciator Deck ──────────
      const cockpit = h("div", { cls: "tpt-cc-pb-cockpit" });
      const cockpitTop = h("div", { cls: "tpt-cc-pb-cockpit-top" });
      const gaugeHost = h("div", { cls: "tpt-cc-pb-gauge" });
      if (typeof CommandCenterCore.renderPackageBuilderTelemetrySVG === "function") {
        const svgTreeArg = singleArtifactPreview
          ? {
              totalFiles: 1,
              estimatedSizeLabel: CommandCenterCore.formatBytesHuman(singleArtifactPreview.content.length),
              folders: [{ id: "codebook", files: [{ name: singleArtifactPreview.fileName, sizeBytes: singleArtifactPreview.content.length }] }],
            }
          : previewTree;
        appendSvgNodeSafely(
          gaugeHost,
          CommandCenterCore.renderPackageBuilderTelemetrySVG(svgTreeArg, {
            theme: uiTheme,
            strippedCount: privacy.strippedCount,
            blockedIrbCount: 0,
            irbStatus: irbLive.status,
            irbTokenCount: irbLive.tokenCount,
          })
        );
      }

      const baysCol = h("div", { cls: "tpt-cc-pb-bays-col" });
      const baysHead = h("div", { cls: "tpt-cc-pb-bays-head" });
      baysHead.append(
        h(
          "span",
          { cls: "tpt-cc-chart-tabs-kicker" },
          singleArtifactPreview ? singleArtifactPreview.kicker : "6-BAY ARCHIVE TELEMETRY · CLICK ANY BAY TO INSPECT MANIFEST"
        ),
        h(
          "span",
          { cls: "tpt-cc-pb-mass-lcd" },
          singleArtifactPreview ? singleArtifactPreview.lcd : `${previewTree.totalFiles} FILES · ~${previewTree.estimatedSizeLabel}`
        )
      );
      baysCol.appendChild(baysHead);

      const syncMockBtnText = (el, txt) => {
        if (el && Object.prototype.hasOwnProperty.call(el, "textContent") && !el.textContent) {
          el.textContent = txt;
        }
      };
      const baysGrid = h("div", { cls: "tpt-cc-pb-bays-grid" });
      for (const bm of [
        { num: "01", short: "CODEBOOK", id: "codebook" },
        { num: "02", short: "OBJECTIVES", id: "objectives" },
        { num: "03", short: "PROMPTS", id: "prompts" },
        { num: "04", short: "STUDIES", id: "studies" },
        { num: "05", short: "ANALYTICS", id: "analytics" },
        { num: "06", short: "CHRONICLE", id: "chronicle" },
      ]) {
        const folder = previewTree.folders.find((f) => f.id === bm.id) || { files: [], path: `/${bm.num}_${bm.short}/` };
        const fCnt = folder.files.length;
        const isBay4Excluded = bm.id === "studies" && stagedAssets.length > 0 && !ing.includeAssets;
        const bayBytes = folder.files.reduce((acc, fi) => acc + Number(fi.sizeBytes || 0), 0);
        const bayBtn = h("button", {
          type: "button",
          cls: `tpt-cc-pb-bay-lamp${isBay4Excluded ? " is-excluded" : fCnt > 0 ? " is-armed" : " is-standby"}`,
          title: isBay4Excluded
            ? `${folder.path} — ⚠ Bay 04 is OFF (${stagedAssets.length} staged cart item(s) excluded from .zip). Click to inspect manifest or toggle BAY 04 ON below.`
            : `${folder.path} — ${fCnt} file(s)${bayBytes > 0 ? ` (~${CommandCenterCore.formatBytesHuman(bayBytes)})` : ""}. Click to inspect in .zip Flight Manifest.`,
        });
        const bTop = h("div", { cls: "tpt-cc-pb-bay-top" });
        bTop.append(
          h("span", { cls: `tpt-cc-pb-led${isBay4Excluded ? " is-amber" : ""}` }),
          h("span", { cls: "tpt-cc-pb-bay-num" }, `BAY ${bm.num}`)
        );
        const bCntLabel = isBay4Excluded
          ? `⚠ ${stagedAssets.length} excl.`
          : fCnt > 0
          ? `${fCnt} file${fCnt === 1 ? "" : "s"}`
          : "STANDBY";
        bayBtn.append(
          bTop,
          h("div", { cls: "tpt-cc-pb-bay-name" }, bm.short),
          h("div", { cls: "tpt-cc-pb-bay-cnt" }, bCntLabel)
        );
        syncMockBtnText(bayBtn, `BAY ${bm.num} ${bm.short} ${bCntLabel}`);
        bayBtn.addEventListener("click", () => {
          const bodyScroll = document.querySelector && document.querySelector(".tpt-cc-body-scroll");
          const prevBodyTop = bodyScroll ? bodyScroll.scrollTop : 0;
          shareFormat = "zip";
          shareZipTreeOpen = true;
          render();
          const nextBodyScroll = document.querySelector && document.querySelector(".tpt-cc-body-scroll");
          if (nextBodyScroll) nextBodyScroll.scrollTop = prevBodyTop;
          const treeBody = document.querySelector && document.querySelector(".tpt-cc-zip-tree-body");
          const targetFolder = treeBody && treeBody.querySelector ? treeBody.querySelector(`.tpt-cc-zip-folder[data-bay-id="${bm.id}"]`) : null;
          if (treeBody && targetFolder) {
            treeBody.scrollTop = Math.max(0, targetFolder.offsetTop - treeBody.offsetTop - 6);
            if (targetFolder.classList) {
              targetFolder.classList.add("is-flash");
              setTimeout(() => {
                try { targetFolder.classList.remove("is-flash"); } catch (_) {}
              }, 950);
            }
          }
        });
        baysGrid.appendChild(bayBtn);
      }
      baysCol.appendChild(baysGrid);
      cockpitTop.append(gaugeHost, baysCol);
      cockpit.appendChild(cockpitTop);

      const preflightCls =
        irbLive.status === "corrupt"
          ? "tpt-cc-pb-preflight-bar is-corrupt"
          : irbLive.status === "active"
          ? "tpt-cc-pb-preflight-bar is-active-map"
          : "tpt-cc-pb-preflight-bar";
      const preflightBar = h("div", { cls: preflightCls });
      const pfLeft = h("div", { cls: "tpt-cc-pb-preflight-status" });
      pfLeft.append(
        h(
          "span",
          {
            cls:
              irbLive.status === "corrupt"
                ? "tpt-cc-pb-led is-crimson"
                : irbLive.status === "active"
                ? "tpt-cc-pb-led is-amber"
                : "tpt-cc-pb-led is-emerald",
          }
        ),
        h("strong", {}, "IRB & PRIVACY PRE-FLIGHT:"),
        h(
          "span",
          {},
          irbLive.status === "corrupt"
            ? `⛔ IRB KEY CORRUPT · EXPORT LOCKED — Fix malformed pseudonym key file before exporting (${irbLive.error || "invalid JSON schema"})`
            : irbLive.status === "active"
            ? `PSEUDONYM MAP ACTIVE · Scrubbing ${irbLive.tokenCount} participant token(s)${privacy.strippedCount > 0 ? ` + ${privacy.strippedCount} local path/URI/secret ref(s)` : ""}`
            : privacy.strippedCount > 0
            ? `CLEAR · Auto-scrubbing ${privacy.strippedCount} local path/URI/secret ref(s)`
            : "CLEAR · 0 local paths, API secrets, or restricted IRB keys detected"
        )
      );
      preflightBar.appendChild(pfLeft);

      if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openZoteroCaptureCartDrawer === "function") {
        const uStore = typeof AporiaPipelineGuideZotero.getZoteroShareKitCartStore === "function"
          ? AporiaPipelineGuideZotero.getZoteroShareKitCartStore(window)
          : null;
        const uCnt = uStore && Array.isArray(uStore.items) ? uStore.items.length : 0;
        const openCartBtn = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-mini-btn tpt-cc-pb-cart-bridge-btn",
            title: "Open the slide-over Global [🛒] Colleague Share Kit Cart (synced 1:1 with Bay 04 deliverables)",
          },
          `🛒 Global Share Cart (${uCnt})`
        );
        openCartBtn.addEventListener("click", () => {
          AporiaPipelineGuideZotero.openZoteroCaptureCartDrawer(document, {
            compartment: "share",
            stageId: "l2",
            sourcePluginId: "zotero-taxonomy-triage@asstrole",
            sourcePluginName: "Package Builder (Zotero)",
          });
        });
        preflightBar.appendChild(openCartBtn);
      }
      cockpit.appendChild(preflightBar);
      c1.appendChild(cockpit);

      // ── 2. 4-Card Avionics Mission Profile Selector Deck ────────────────
      const recWrap = h("div", { cls: "tpt-cc-mission-wrap" });
      recWrap.appendChild(h("div", { cls: "tpt-cc-mission-head" }, h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "MISSION PROFILES · 1-CLICK BAY LOADOUTS")));
      const recDeck = h("div", { cls: "tpt-cc-mission-deck tpt-cc-recipe-bar" });
      for (const rec of CommandCenterCore.SHARE_KIT_RECIPES) {
        const isAct = cart.activeRecipe === rec.id;
        const rb = h("button", {
          type: "button",
          cls: `tpt-cc-mission-card tpt-cc-recipe-pill${isAct ? " is-active" : ""}`,
          title: rec.description,
          "aria-pressed": isAct ? "true" : "false",
        });
        const mTop = h("div", { cls: "tpt-cc-mission-card-top" });
        const mTitleLine = h("div", { cls: "tpt-cc-mission-title-line" });
        mTitleLine.append(h("span", { cls: "tpt-cc-pb-led" }), h("span", { cls: "tpt-cc-mission-title" }, `${rec.icon} ${rec.label}`));
        mTop.append(mTitleLine, h("span", { cls: "tpt-cc-mission-bays-tag" }, rec.baysLabel || "01–06"));
        rb.append(mTop, h("div", { cls: "tpt-cc-mission-sub" }, rec.shortSubtitle || rec.description));
        syncMockBtnText(rb, `${rec.icon} ${rec.label} ${rec.baysLabel || ""}`);
        rb.addEventListener("click", () => {
          shareCart = CommandCenterCore.applyShareKitRecipe(ensureShareCart(), rec.id);
          shareFormat = "zip";
          render();
        });
        recDeck.appendChild(rb);
      }
      recWrap.appendChild(recDeck);
      c1.appendChild(recWrap);

      // ── 3. Scope & Hardware Output Format Switchboard ───────────────────
      const fRow = h("div", { cls: "tpt-cc-pb-switchboard tpt-cc-share-ctl-row" });
      const srcCluster = h("div", { cls: "tpt-cc-pb-scope-cluster" });
      srcCluster.appendChild(h("span", { cls: "tpt-cc-pb-ctl-kicker" }, "SCOPE"));
      mountZccAvionicsSelect(srcCluster, {
        compact: true,
        cls: "tpt-cc-pb-scope-select",
        heading: "PACKAGE BUILDER SCOPE",
        value: shareTargetKey || "workspace",
        options: [
          { value: "workspace", label: "Active Workspace (All Active Objectives)", tag: "WORKSPACE" },
          ...packs.map((p) => ({ value: `pack:${p.id}`, label: `Pack: ${p.name}`, tag: "PACK" })),
          ...profiles.filter((x) => !x.archived).map((o) => ({ value: `obj:${o.id}`, label: `Objective: ${o.name}`, swatchHex: o.color, tag: "OBJ" })),
        ],
        onChange: (v) => {
          shareTargetKey = v;
          render();
        },
      });
      fRow.appendChild(srcCluster);

      const fmtCluster = h("div", { cls: "tpt-cc-pb-fmt-cluster" });
      fmtCluster.appendChild(h("span", { cls: "tpt-cc-pb-ctl-kicker" }, "OUTPUT"));
      const fmtSeg = h("div", { cls: "tpt-cc-pb-fmt-seg", role: "radiogroup" });
      for (const [val, lbl, tip] of [
        ["zip", "📦 6-Bay .ZIP", "Structured 6-folder colleague archive (/01_Codebook .. /06_Study_Chronicle + itemized 00_Contents.md guide)"],
        ["md", "📄 Pack .MD", "Single reloadable Markdown Methodology Pack"],
        ["qdc", "🏷️ REFI .QDC", "Standard REFI-QDA 1.0 XML Codebook for NVivo, ATLAS.ti, MAXQDA & Qualitative Studio"],
        ["html", "🖥️ OLED .HTML", "Zero-install standalone browser Methodology Handout"],
      ]) {
        const fb = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-pb-fmt-btn${shareFormat === val ? " is-active" : ""}`,
            title: tip,
            "aria-pressed": shareFormat === val ? "true" : "false",
          },
          lbl
        );
        fb.addEventListener("click", () => { shareFormat = val; render(); });
        fmtSeg.appendChild(fb);
      }
      fmtCluster.appendChild(fmtSeg);
      fRow.appendChild(fmtCluster);

      if (shareFormat === "zip") {
        const layBtn = h(
          "button",
          { type: "button", cls: "tpt-cc-mini-btn tpt-cc-layout-controls", title: "Toggle Split vs. Stacked layout" },
          shareBuilderLayoutMode === "split" ? "⬓ Stacked" : "◫ Split"
        );
        layBtn.addEventListener("click", () => {
          shareBuilderLayoutMode = shareBuilderLayoutMode === "split" ? "stack" : "split";
          render();
        });
        fRow.appendChild(layBtn);
      }
      c1.appendChild(fRow);

      if (shareFormat === "zip") {
        // ── 4. Live L0 -> L5 Cross-Suite Studio Harvesters ────────────────
        const harvBar = h("div", { cls: "tpt-cc-pb-harvester" });
        harvBar.appendChild(
          h(
            "div",
            { cls: "tpt-cc-pb-harvester-head" },
            h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "⚡ LIVE L0 → L5 STUDIO HARVESTERS · 1-CLICK STAGE TO BAY 04 & GLOBAL [🛒] CART")
          )
        );
        const harvChips = h("div", { cls: "tpt-cc-pb-harvester-chips" });
        const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
        const caps = team.info && team.info.caps ? team.info.caps : api.inspectZoteroLibraryCapabilities(libID);
        const scopeLabel = (team.info && team.info.collectionName) || (caps && caps.libraryName) || "Zotero Library";
        const liveStats =
          triageAnalytics ||
          CommandCenterCore.computeCorpusTriageStats({
            corpusItems: Array.isArray(api._lastCorpusItems) ? api._lastCorpusItems : [],
            assets: allShareAssets,
            objectives: api.getResearchProfiles(),
            saturation: corpusSaturation || [],
            taxonomy: api.resolveTaxonomy(),
          });
        const liveConstellation = api.getLiveConstellationContext ? api.getLiveConstellationContext(libID) : null;

        const toggleZLiveVirtual = (vSpec) => {
          if (selectedAssetIds.has(vSpec.id)) {
            unstageAssets([vSpec.id]);
            return;
          }
          const payload = typeof vSpec.build === "function" ? vSpec.build() : null;
          if (!payload || !payload.content) {
            showStatus(vSpec.emptyMsg || "No live data available for this studio yet.", true);
            return;
          }
          shareCart = Object.assign({}, ensureShareCart(), { activeRecipe: "custom_bundle" });
          stageAssets([
            {
              id: vSpec.id,
              title: payload.title || vSpec.label,
              fileName: payload.fileName,
              ext: payload.ext || ".md",
              stageId: vSpec.stageId,
              sourceLabel: vSpec.sourceLabel,
              content: payload.content,
              sizeBytes: payload.content.length,
            },
          ]);
        };

        for (const hs of [
          {
            id: "zpb_live_l15_qdc",
            stageCode: "L1.5",
            tone: "l15",
            label: zQualCb && zQualCb.codeCount > 0 ? `Qualitative .qdc (${zQualCb.codeCount})` : "Qualitative .qdc",
            stageId: "l15",
            sourceLabel: "Qualitative Studio · L1.5",
            available: Boolean(zQualCb && zQualCb.codeCount > 0 && zQualCb.qdcXml),
            emptyMsg: "Add inductive #code/subcode tags in Qualitative Studio (or click Attach .qdc below) first.",
            build: () =>
              zQualCb && zQualCb.qdcXml
                ? {
                    title: `Qualitative Studio Codebook (${zQualCb.codeCount} codes)`,
                    fileName: "Qualitative_Studio_Codebook_Stage.qdc",
                    ext: ".qdc",
                    content: zQualCb.qdcXml,
                  }
                : null,
          },
          {
            id: "zpb_live_l2_balance_svg",
            stageCode: "L2",
            tone: "l2",
            label: "9-Slot Balance (.svg)",
            stageId: "l2",
            sourceLabel: "Command Center Analytics · L2",
            available: true,
            build: () => {
              const res = CommandCenterCore.renderAnalyticsChartSVG("coding_balance", liveStats, {
                taxonomy: api.resolveTaxonomy(),
                theme: uiTheme,
                scopeName: scopeLabel,
                dateISO: treeDate,
              });
              return res && res.svg
                ? { title: `9-Slot Coding Balance (${scopeLabel})`, fileName: `Coding_Balance_${treeDate}.svg`, ext: ".svg", content: res.svg }
                : null;
            },
          },
          {
            id: "zpb_live_l2_heatmap_svg",
            stageCode: "L2",
            tone: "l2",
            label: "Objective Heatmap (.svg)",
            stageId: "l2",
            sourceLabel: "Command Center Analytics · L2",
            available: true,
            build: () => {
              const res = CommandCenterCore.renderAnalyticsChartSVG("objective_heatmap", liveStats, {
                taxonomy: api.resolveTaxonomy(),
                theme: uiTheme,
                scopeName: scopeLabel,
                dateISO: treeDate,
              });
              return res && res.svg
                ? { title: `Objective × Lens Heatmap (${scopeLabel})`, fileName: `Objective_Heatmap_${treeDate}.svg`, ext: ".svg", content: res.svg }
                : null;
            },
          },
          {
            id: "zpb_live_l3_constellation_md",
            stageCode: "L3",
            tone: "l3",
            label: "Constellation Brief (.md)",
            stageId: "l3",
            sourceLabel: "Taxonomy Constellation · L3",
            available: Boolean(liveConstellation && liveConstellation.available),
            emptyMsg: "Open Taxonomy Constellation to compute epistemic clusters, clashes, and Swanson bridges first.",
            build: () => {
              if (!liveConstellation || !liveConstellation.available) return null;
              const clashes = Array.isArray(liveConstellation.clashes) ? liveConstellation.clashes : [];
              const bridges = Array.isArray(liveConstellation.bridges) ? liveConstellation.bridges : [];
              const lines = [
                `# Taxonomy Constellation — Epistemic Graph Digest (${treeDate})`,
                "",
                `- **Detected Contradictions / Clashes:** ${clashes.length}`,
                `- **Swanson A–B–C Literature Bridges:** ${bridges.length}`,
                "",
              ];
              for (const c of clashes.slice(0, 25)) {
                lines.push(`- **@${c.citekeyA || "sourceA"} vs. @${c.citekeyB || "sourceB"}:** ${c.summary || ""}`);
              }
              for (const b of bridges.slice(0, 25)) {
                lines.push(`- **@${b.citekeyA || "sourceA"} ↔ @${b.citekeyB || "sourceB"}:** ${b.summary || ""}`);
              }
              return {
                title: `Constellation Epistemic Digest (${clashes.length} clashes · ${bridges.length} bridges)`,
                fileName: `Constellation_Epistemic_Digest_${treeDate}.md`,
                ext: ".md",
                content: lines.join("\n"),
              };
            },
          },
          {
            id: "zpb_live_chronicle_md",
            stageCode: "L0–L5",
            tone: "l3",
            label: "Study Chronicle (.md)",
            stageId: "l3",
            sourceLabel: "Study Chronicle · L0→L5",
            available: true,
            build: () => {
              const core =
                (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
                (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.getCore && AporiaPipelineGuideZotero.getCore());
              const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
              const zRt =
                core && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function"
                  ? AporiaPipelineGuideZotero.getZoteroChronicleRuntime(zHost, core)
                  : null;
              const chron = zRt && typeof zRt.getDisplayedChronicle === "function" ? zRt.getDisplayedChronicle() : null;
              if (!chron || !core || typeof core.formatOverallStudyChronicleMD !== "function") return null;
              const safeStudy = core.sanitizeChronicleStudyName(chron.studyName || "Study");
              return {
                title: `${chron.studyName || "Active Study"} — L0→L5 Chronicle`,
                fileName: `${safeStudy}_Study_Chronicle.md`,
                ext: ".md",
                content: core.formatOverallStudyChronicleMD(chron),
              };
            },
          },
          {
            id: "zpb_live_methods_md",
            stageCode: "L2",
            tone: "l2",
            label: "Methods Protocol (.md)",
            stageId: "l2",
            sourceLabel: "Command Center Methods · L2",
            available: true,
            build: () => {
              const md = CommandCenterCore.buildMethodsTransparencyMD(sharePack, {
                saturation: corpusSaturation,
                corpusStats,
                dateISO: treeDate,
              });
              return md
                ? { title: `Methods Transparency Protocol (${sharePack.name})`, fileName: `Methods_Transparency_Protocol_${treeDate}.md`, ext: ".md", content: md }
                : null;
            },
          },
        ]) {
          const isStaged = selectedAssetIds.has(hs.id);
          const hb = h("button", {
            type: "button",
            cls: `tpt-cc-pb-harvest-btn${isStaged ? " is-staged" : ""}${!hs.available && !isStaged ? " is-dim" : ""}`,
            title: isStaged
              ? `Click to unstage ${hs.label} from Bay 04 and the Global [🛒] Cart`
              : hs.available
              ? `Synthesize & stage live ${hs.label} into Bay 04 and the Global [🛒] Share Kit Cart`
              : hs.emptyMsg || `${hs.label} not yet populated`,
          });
          hb.append(h("span", { cls: `tpt-cc-pb-stage-tag is-${hs.tone}` }, hs.stageCode), h("span", {}, `${isStaged ? "✓ " : "+ "}${hs.label}`));
          syncMockBtnText(hb, `${hs.stageCode} ${isStaged ? "✓ " : "+ "}${hs.label}`);
          hb.addEventListener("click", () => toggleZLiveVirtual(hs));
          harvChips.appendChild(hb);
        }
        harvBar.appendChild(harvChips);
        c1.appendChild(harvBar);

        const studio = h("div", {
          cls: `tpt-cc-transfer-studio${shareBuilderLayoutMode === "split" ? " is-side-by-side" : " is-stacked"}`,
        });
        if (shareBuilderLayoutMode === "split") {
          studio.style.setProperty("--tpt-cc-transfer-left", `${Math.max(32, Math.min(68, shareBuilderSplitPct || 50))}%`);
        } else {
          studio.style.setProperty("--tpt-cc-transfer-top", `${Math.max(170, Math.min(760, shareBuilderStackTopPx || 340))}px`);
        }

        // Pane 1: Available Deliverables
        const availPane = h("div", { cls: "tpt-cc-transfer-pane" });
        const availHead = h("div", { cls: "tpt-cc-transfer-head" });
        availHead.appendChild(h("strong", {}, `Available Deliverables (${availableAssets.length} unstaged)`));
        const grpToggle = h("div", { cls: "tpt-cc-pb-seg-mini" });
        for (const [m, lbl] of [["grouped", "By Study"], ["flat", "All Files"]]) {
          const gb = h("button", { type: "button", cls: `tpt-cc-pb-seg-btn${shareAvailableGroupMode === m ? " is-active" : ""}` }, lbl);
          gb.addEventListener("click", () => { shareAvailableGroupMode = m; render(); });
          grpToggle.appendChild(gb);
        }
        availHead.appendChild(grpToggle);
        availPane.appendChild(availHead);

        const availTools = h("div", { cls: "tpt-cc-transfer-tools" });
        const sInp = h("input", {
          type: "search",
          cls: "tpt-cc-search-input tpt-cc-flex-grow",
          placeholder: "Filter studies, Visual Books, Codebooks, Chronicles…",
          value: shareAssetSearch,
        });
        const addAllBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "+ Add All");
        availTools.append(sInp, addAllBtn);
        availPane.appendChild(availTools);

        const catFilterRow = h("div", { cls: "tpt-cc-pb-cat-tabs", role: "tablist" });
        const primaryCats = new Set(["visual_book", "triage_report", "matrix_prisma", "notebooklm", "refi_qda", "manuscript", "study_chronicle"]);
        const availCatCounts = { all: availableAssets.length, other: 0 };
        for (const a of availableAssets) {
          if (primaryCats.has(a.category)) {
            availCatCounts[a.category] = (availCatCounts[a.category] || 0) + 1;
          } else {
            availCatCounts.other += 1;
          }
        }
        for (const ch of [
          { id: "all", label: "All" },
          { id: "visual_book", label: "Visuals" },
          { id: "triage_report", label: "Reports" },
          { id: "matrix_prisma", label: "Matrices" },
          { id: "notebooklm", label: "NLM" },
          { id: "refi_qda", label: "CAQDAS" },
          { id: "manuscript", label: "Drafts" },
          { id: "study_chronicle", label: "Chronicles" },
          { id: "other", label: "Other" },
        ]) {
          const cnt = availCatCounts[ch.id] || 0;
          if (ch.id !== "all" && cnt === 0 && shareAvailableCategory !== ch.id) continue;
          const cp = h("button", { type: "button", cls: `tpt-cc-pb-cat-tab${shareAvailableCategory === ch.id ? " is-active" : ""}` });
          cp.append(h("span", {}, ch.label), h("span", { cls: "tpt-cc-pb-cat-cnt" }, String(cnt)));
          syncMockBtnText(cp, `${ch.label} (${cnt})`);
          cp.addEventListener("click", () => { shareAvailableCategory = ch.id; render(); });
          catFilterRow.appendChild(cp);
        }
        availPane.appendChild(catFilterRow);

        const getFilteredAvailable = () => {
          const q = String(shareAssetSearch || "").trim().toLowerCase();
          return availableAssets.filter((a) => {
            if (shareAvailableCategory === "other") {
              if (primaryCats.has(a.category)) return false;
            } else if (shareAvailableCategory !== "all" && a.category !== shareAvailableCategory) {
              return false;
            }
            if (!q) return true;
            return `${a.scopeName || ""} ${a.parentTitle || ""} ${a.fileName || ""} ${a.title || ""} ${a.publishedYear || ""}`.toLowerCase().includes(q);
          });
        };

        const availList = h("div", { cls: "tpt-cc-transfer-list" });
        const renderAvailList = () => {
          while (availList.firstChild) availList.removeChild(availList.firstChild);
          const filtered = getFilteredAvailable();
          addAllBtn.disabled = filtered.length === 0;
          addAllBtn.textContent = filtered.length > 0 ? `+ Add All (${filtered.length})` : "+ Add All";
          if (!filtered.length) {
            availList.appendChild(
              h("div", { cls: "tpt-cc-muted tpt-cc-transfer-empty" }, availableAssets.length === 0 ? "All indexed research deliverables are already staged in Bay 04." : "No matching unstaged deliverables.")
            );
            return;
          }
          if (shareAvailableGroupMode === "grouped") {
            const runs = CommandCenterCore.groupAssetsByStudyRun(filtered, { sortBy: "name" });
            for (const run of runs.slice(0, 120)) {
              const row = h("div", { cls: "tpt-cc-transfer-row" });
              const stMeta =
                typeof CommandCenterCore.inferResearchAssetStageCode === "function" && run.assets && run.assets[0]
                  ? CommandCenterCore.inferResearchAssetStageCode(run.assets[0])
                  : { code: "L2", tone: "l2" };
              const info = h("div", { cls: "tpt-cc-transfer-row-info" });
              info.append(
                h("div", { cls: "tpt-cc-transfer-title" }, run.scopeName),
                h("div", { cls: "tpt-cc-muted tpt-cc-transfer-sub" }, `${run.assetCount} deliverable(s) · ${run.totalSizeLabel}`)
              );
              const addBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent tpt-cc-transfer-add-btn" }, "+ Add");
              addBtn.addEventListener("click", () => {
                shareCart = Object.assign({}, ensureShareCart(), { activeRecipe: "custom_bundle" });
                stageAssets(run.assets.map((a) => a.id));
              });
              row.append(h("span", { cls: `tpt-cc-pb-stage-tag is-${stMeta.tone}` }, stMeta.code), info, addBtn);
              availList.appendChild(row);
            }
          } else {
            for (const asset of filtered.slice(0, 150)) {
              const row = h("div", { cls: "tpt-cc-transfer-row" });
              const stMeta =
                typeof CommandCenterCore.inferResearchAssetStageCode === "function"
                  ? CommandCenterCore.inferResearchAssetStageCode(asset)
                  : { code: "L2", tone: "l2" };
              const spec = getAssetTypeSpec(asset);
              const info = h("div", { cls: "tpt-cc-transfer-row-info" });
              info.append(
                h("div", { cls: "tpt-cc-transfer-title" }, asset.scopeName || asset.title || asset.fileName),
                h("div", { cls: "tpt-cc-muted tpt-cc-transfer-sub" }, `${asset.fileName || asset.title}${asset.sizeLabel ? ` · ${asset.sizeLabel}` : ""}`)
              );
              const peekBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Visual Peek: ${asset.fileName || asset.title}` }, "👁️");
              peekBtn.addEventListener("click", () => peekZoteroShareAsset(asset));
              const addBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent tpt-cc-transfer-add-btn" }, "+ Add");
              addBtn.addEventListener("click", () => {
                shareCart = Object.assign({}, ensureShareCart(), { activeRecipe: "custom_bundle" });
                stageAssets([asset.id]);
              });
              row.append(h("span", { cls: `tpt-cc-pb-stage-tag is-${stMeta.tone}` }, stMeta.code), h("span", { cls: `tpt-cc-type-pill ${spec.cls}` }, spec.label), info, peekBtn, addBtn);
              availList.appendChild(row);
            }
          }
        };
        sInp.addEventListener("input", () => { shareAssetSearch = sInp.value; renderAvailList(); });
        addAllBtn.addEventListener("click", () => {
          const ids = getFilteredAvailable().map((a) => a.id);
          if (ids.length) stageAssets(ids);
        });
        renderAvailList();
        availPane.appendChild(availList);
        studio.appendChild(availPane);

        const isShareStacked = shareBuilderLayoutMode !== "split";
        const resizer = h("div", {
          cls: isShareStacked ? "tpt-cc-resizer is-horizontal" : "tpt-cc-resizer",
          title: isShareStacked
            ? "Drag up or down to resize Available Deliverables vs. Payload Switchboard (double-click to reset)"
            : "Drag left or right to resize Available Deliverables vs. Payload Switchboard (double-click to reset 50/50)",
        });
        resizer.addEventListener("dblclick", () => {
          if (isShareStacked) {
            shareBuilderStackTopPx = 340;
            studio.style.setProperty("--tpt-cc-transfer-top", "340px");
          } else {
            shareBuilderSplitPct = 50;
            studio.style.setProperty("--tpt-cc-transfer-left", "50%");
          }
        });
        resizer.addEventListener("mousedown", (ev) => {
          ev.preventDefault();
          const sr = studio.getBoundingClientRect();
          if (!sr) return;
          if (!isShareStacked && sr.width < 240) return;
          const startY = ev.clientY;
          const startH = availPane.getBoundingClientRect().height || shareBuilderStackTopPx || 340;
          resizer.classList.add("is-dragging");
          const onMove = (mEv) => {
            if (isShareStacked) {
              shareBuilderStackTopPx = Math.max(170, Math.min(760, Math.round(startH + (mEv.clientY - startY))));
              studio.style.setProperty("--tpt-cc-transfer-top", `${shareBuilderStackTopPx}px`);
            } else {
              shareBuilderSplitPct = Math.max(32, Math.min(68, Math.round(((mEv.clientX - sr.left) / sr.width) * 100)));
              studio.style.setProperty("--tpt-cc-transfer-left", `${shareBuilderSplitPct}%`);
            }
          };
          const onUp = () => {
            resizer.classList.remove("is-dragging");
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
          };
          document.addEventListener("mousemove", onMove);
          document.addEventListener("mouseup", onUp);
        });
        studio.appendChild(resizer);

        // Pane 2: Payload Switchboard & Staged Manifest
        const stagedPane = h("div", { cls: "tpt-cc-transfer-pane is-staged-pane" });
        const stagedBytes = stagedAssets.reduce((acc, a) => acc + Number(a.sizeBytes || 0), 0);
        const stagedHead = h("div", { cls: "tpt-cc-transfer-head" });
        stagedHead.appendChild(h("strong", {}, `Payload Switchboard & Staged Files (${stagedAssets.length} in Bay 04 · ${CommandCenterCore.formatBytesHuman(stagedBytes)})`));
        if (stagedAssets.length > 0) {
          const clrBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Clear All");
          clrBtn.addEventListener("click", () => clearStagedAssets());
          stagedHead.appendChild(clrBtn);
        }
        stagedPane.appendChild(stagedHead);

        // 1. Grouped Avionics Payload Bay LED Rocker Switchboard
        const ingSec = h("div", { cls: "tpt-cc-transfer-section tpt-cc-pb-rocker-sec" });
        const bayGroupsGrid = h("div", { cls: "tpt-cc-bay-rocker-grid" });
        const makeBayModule = (bayCode, bayTitle) => {
          const mod = h("div", { cls: "tpt-cc-bay-module" });
          const mh = h("div", { cls: "tpt-cc-bay-module-head" });
          mh.append(h("span", { cls: "tpt-cc-bay-module-code" }, bayCode), h("span", { cls: "tpt-cc-bay-module-title" }, bayTitle));
          const body = h("div", { cls: "tpt-cc-bay-module-rockers" });
          mod.append(mh, body);
          bayGroupsGrid.appendChild(mod);
          return { mod, body };
        };
        const addRocker = (host, key, label, tip = "") => {
          const isOn = Boolean(ing[key]);
          const btn = h("button", {
            type: "button",
            cls: `tpt-cc-rocker-btn${isOn ? " is-on" : ""}`,
            title: tip || undefined,
            "aria-pressed": isOn ? "true" : "false",
          });
          btn.append(
            h("span", { cls: "tpt-cc-pb-led" }),
            h("span", { cls: "tpt-cc-rocker-lbl" }, label),
            h("span", { cls: "tpt-cc-rocker-state" }, isOn ? "ON" : "OFF")
          );
          syncMockBtnText(btn, `${label} ${isOn ? "ON" : "OFF"}`);
          btn.addEventListener("click", () => {
            const cur = ensureShareCart();
            const nextObj = {
              activeRecipe: "custom_bundle",
              ingredients: Object.assign({}, cur.ingredients, { [key]: !isOn }),
            };
            if (key === "includeChronicleSlices") {
              nextObj.chronicleSliceLevels = [];
            }
            shareCart = Object.assign({}, cur, nextObj);
            render();
          });
          host.appendChild(btn);
        };

        const mBay1 = makeBayModule("BAY 01", "CODEBOOKS & PROTOCOLS");
        const lockedPackRow = h("div", {
          cls: "tpt-cc-rocker-locked",
          title: "Core reloadable Methodology_Pack.md is always included in /01_Codebook/",
        });
        lockedPackRow.append(
          h("span", { cls: "tpt-cc-pb-led is-emerald" }),
          h("span", { cls: "tpt-cc-rocker-lbl" }, "Methodology_Pack.md"),
          h("span", { cls: "tpt-cc-rocker-state" }, "ALWAYS")
        );
        mBay1.body.appendChild(lockedPackRow);
        addRocker(
          mBay1.body,
          "includeQdc",
          zQualCb ? `REFI-QDA .qdc (+${zQualCb.codeCount} Qual)` : "Codebook_CAQDAS.qdc",
          zQualCb
            ? `Bundles both 9-slot Codebook_CAQDAS.qdc and ${zQualCb.codeCount}-code Qualitative_Studio_Codebook.qdc (+ .md index)`
            : "Bundles standard REFI-QDA 1.0 Codebook_CAQDAS.qdc into /01_Codebook/"
        );
        addRocker(mBay1.body, "includeHtml", "OLED Handout (.html)");
        addRocker(mBay1.body, "includeJson", "Palette_Only.json");
        addRocker(mBay1.body, "includeMethodsBoilerplate", "Methods Protocol (.md)");
        if (typeof api.pickQualitativeQdcForShareKit === "function") {
          const qdcAttachRow = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-4" });
          const attachBtn = h(
            "button",
            {
              type: "button",
              cls: "tpt-cc-mini-btn",
              title: "Attach an external Qualitative Studio (.qdc) codebook file from disk so it bundles into /01_Codebook/",
            },
            attachedQualitativeCodebook ? `🔬 Replace .qdc (${attachedQualitativeCodebook.codeCount})…` : "📎 External .qdc…"
          );
          attachBtn.addEventListener("click", async () => {
            try {
              const picked = await api.pickQualitativeQdcForShareKit(window);
              if (!picked) return;
              attachedQualitativeCodebook = picked;
              shareCart = Object.assign({}, ensureShareCart(), {
                ingredients: Object.assign({}, ensureShareCart().ingredients, { includeQdc: true }),
              });
              showStatus(`🔬 Attached ${picked.fileName} (${picked.codeCount} inductive qualitative codes) to /01_Codebook/.`);
              render();
            } catch (e) {
              showStatus(`Could not attach .qdc codebook: ${e.message}`, true);
            }
          });
          qdcAttachRow.appendChild(attachBtn);
          if (attachedQualitativeCodebook) {
            const detBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "✕");
            detBtn.addEventListener("click", () => {
              attachedQualitativeCodebook = null;
              render();
            });
            qdcAttachRow.appendChild(detBtn);
          }
          mBay1.mod.appendChild(qdcAttachRow);
        }

        const mBay2 = makeBayModule("BAY 02", "OBJECTIVES & PACKS");
        addRocker(mBay2.body, "includeObjectives", `Active Objectives (${(sharePack.objectives || []).length})`);
        addRocker(
          mBay2.body,
          "includeSavedPacks",
          `Study Packs (${packSum.totalCount})`,
          `Bundles selected Study Pack scope (${packSum.userCount} saved · ${packSum.builtinCount} built-in) under /02_Objectives/Study_Packs/`
        );
        if (ing.includeSavedPacks) {
          const pkScopeRow = h("div", { cls: "tpt-cc-pb-seg-mini tpt-cc-mt-4" });
          for (const [sc, lbl] of [
            ["all", `All (${packSum.totalCount})`],
            ["user", `Saved (${packSum.userCount})`],
            ["active", `Active (${packSum.activePack ? 1 : 0})`],
          ]) {
            const sb = h("button", { type: "button", cls: `tpt-cc-pb-seg-btn${cart.packScope === sc ? " is-active" : ""}` }, lbl);
            sb.addEventListener("click", () => {
              shareCart = Object.assign({}, ensureShareCart(), { packScope: sc });
              render();
            });
            pkScopeRow.appendChild(sb);
          }
          mBay2.mod.appendChild(pkScopeRow);
        }

        const mBay35 = makeBayModule("BAY 03·05", "PROMPTS & ANALYTICS");
        addRocker(mBay35.body, "includeNlmPrompts", "8 NotebookLM Prompts");
        addRocker(mBay35.body, "includeExecutivePoster", "Executive Poster (.pdf)");
        addRocker(mBay35.body, "includeOledBrief", "OLED Progress Brief (.html)");
        addRocker(mBay35.body, "includePrismaFunnel", "PRISMA Funnel (.svg)");

        const mBay4 = makeBayModule("BAY 04", "STAGED STUDIES & CART");
        addRocker(
          mBay4.body,
          "includeAssets",
          `Staged Studies & Cart (${stagedAssets.length})`,
          "Bundles staged Bay 04 deliverables & Global [🛒] Cart items into /04_Triaged_Studies/"
        );

        const mBay6 = makeBayModule("BAY 06", "STUDY CHRONICLE (L0→L5)");
        addRocker(mBay6.body, "includeStudyChronicle", "Chronicle + Funnel .svg", "Bundles displayed Study Chronicle, Funnel SVG & Methods Appendix under /06_Study_Chronicle/");
        addRocker(mBay6.body, "includeChronicleSlices", "All L0–L5 Stage Slices", "Bundles standalone L0–L5 single-level Chronicle slices under /06_Study_Chronicle/Stage_Slices/");
        const stagedChronSlices = Array.isArray(cart.chronicleSliceLevels) ? cart.chronicleSliceLevels : [];
        if (!ing.includeChronicleSlices && stagedChronSlices.length > 0) {
          const slRow = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-4" });
          for (const lvl of stagedChronSlices) {
            const sPill = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", title: `Remove ${lvl} slice` }, `📜 ${lvl} ×`);
            sPill.addEventListener("click", () => {
              shareCart = CommandCenterCore.toggleChronicleSliceInCart(ensureShareCart(), lvl);
              render();
            });
            slRow.appendChild(sPill);
          }
          mBay6.mod.appendChild(slRow);
        }
        ingSec.appendChild(bayGroupsGrid);
        stagedPane.appendChild(ingSec);

        // 2. Staged Bay 04 Deliverables (Synced with Global [🛒] Cart!)
        const stSecHead = h(
          "div",
          { cls: "tpt-cc-pb-staged-kicker" },
          h("span", { cls: "tpt-cc-chart-tabs-kicker" }, `BAY 04 · STAGED DELIVERABLES & GLOBAL [🛒] CART ITEMS (${stagedAssets.length})`)
        );
        if (stagedAssets.length > 0 && !ing.includeAssets) {
          const exclBtn = h(
            "button",
            { type: "button", cls: "tpt-cc-pb-excl-pill" },
            `⚠ ${stagedAssets.length} cart item${stagedAssets.length === 1 ? "" : "s"} excluded · Click to Arm Bay 04`
          );
          exclBtn.addEventListener("click", () => {
            const cur = ensureShareCart();
            shareCart = Object.assign({}, cur, {
              activeRecipe: "custom_bundle",
              ingredients: Object.assign({}, cur.ingredients, { includeAssets: true }),
            });
            render();
          });
          stSecHead.appendChild(exclBtn);
        }
        stagedPane.appendChild(stSecHead);
        const stList = h("div", { cls: "tpt-cc-transfer-list is-compact" });
        if (!stagedAssets.length) {
          stList.appendChild(
            h(
              "div",
              { cls: "tpt-cc-muted tpt-cc-transfer-empty" },
              "Bay 04 is empty — click + Add on the left, use a Live L0→L5 Studio Harvester above, or click 🎁 Share Kit in any suite plugin."
            )
          );
        } else {
          for (const asset of stagedAssets) {
            const row = h("div", { cls: "tpt-cc-transfer-row" });
            const stMeta =
              typeof CommandCenterCore.inferResearchAssetStageCode === "function"
                ? CommandCenterCore.inferResearchAssetStageCode(asset)
                : { code: "L2", tone: "l2" };
            const spec = getAssetTypeSpec(asset);
            const info = h("div", { cls: "tpt-cc-transfer-row-info" });
            info.append(
              h("div", { cls: "tpt-cc-transfer-title" }, asset.scopeName || asset.title || asset.fileName),
              h(
                "div",
                { cls: "tpt-cc-muted tpt-cc-transfer-sub" },
                `${asset.fromGlobalCart ? "🛒 Global Cart · " : ""}${asset.fileName || asset.title}${asset.sizeLabel ? ` · ${asset.sizeLabel}` : ""}`
              )
            );
            const peekBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Visual Peek: ${asset.fileName || asset.title}` }, "👁️");
            peekBtn.addEventListener("click", () => peekZoteroShareAsset(asset));
            const rmBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger", title: `Remove ${asset.fileName || asset.title}` }, "×");
            rmBtn.addEventListener("click", () => unstageAssets([asset.id]));
            row.append(h("span", { cls: `tpt-cc-pb-stage-tag is-${stMeta.tone}` }, stMeta.code), h("span", { cls: `tpt-cc-type-pill ${spec.cls}` }, spec.label), info, peekBtn, rmBtn);
            stList.appendChild(row);
          }
        }
        stagedPane.appendChild(stList);

        // 3. Engraved Flight-Manifest .zip Contents Tree
        const treeBox = h("div", { cls: "tpt-cc-zip-tree" });
        const treeHead = h(
          "button",
          { type: "button", cls: "tpt-cc-zip-tree-head" },
          `${shareZipTreeOpen ? "▾" : "▸"} FLIGHT MANIFEST · .ZIP ARCHIVE TREE (${previewTree.totalFiles} files · ~${previewTree.estimatedSizeLabel})`
        );
        treeHead.addEventListener("click", () => { shareZipTreeOpen = !shareZipTreeOpen; render(); });
        treeBox.appendChild(treeHead);
        if (shareZipTreeOpen) {
          const treeBody = h("div", { cls: "tpt-cc-zip-tree-body" });
          const rootGuideRow = h(
            "div",
            { cls: "tpt-cc-zip-file", style: "display:flex;align-items:center;justify-content:space-between;gap:8px;" },
            h("span", {}, `📄 ${previewTree.rootFile} — Itemized Contents & Reader's Guide`)
          );
          const peekGuideBtn = h(
            "button",
            { type: "button", cls: "tpt-cc-mini-btn", title: "Preview the live itemized 00_Contents.md file that accompanies this .zip package" },
            "👁️ Preview Guide"
          );
          peekGuideBtn.addEventListener("click", () => {
            const liveGuideMd = typeof CommandCenterCore.buildColleagueContentsMD === "function"
              ? CommandCenterCore.buildColleagueContentsMD(sharePack, {
                  dateISO: treeDate,
                  files: previewTree.allPaths,
                  qualitativeCodebook: ing.includeQdc ? zQualCb : null,
                })
              : "";
            peekZoteroShareAsset({
              id: "virtual:00_Contents.md",
              itemKind: "virtual",
              title: `${previewTree.rootFile} — Itemized Package Contents & Reader's Guide`,
              fileName: previewTree.rootFile,
              ext: ".md",
              virtualTextContent: liveGuideMd,
              sizeBytes: liveGuideMd.length,
            });
          });
          rootGuideRow.appendChild(peekGuideBtn);
          treeBody.appendChild(rootGuideRow);
          for (const folder of previewTree.folders) {
            const fDiv = h("div", {
              cls: `tpt-cc-zip-folder${folder.files.length === 0 ? " is-empty" : ""}`,
              "data-bay-id": folder.id,
            });
            fDiv.appendChild(h("div", { cls: "tpt-cc-zip-folder-label" }, `📁 ${folder.path} (${folder.files.length})`));
            for (const fi of folder.files.slice(0, 12)) {
              fDiv.appendChild(h("div", { cls: "tpt-cc-zip-file" }, `└─ ${fi.name}${fi.sizeLabel ? ` (${fi.sizeLabel})` : ""}`));
            }
            if (folder.files.length > 12) {
              fDiv.appendChild(h("div", { cls: "tpt-cc-zip-file tpt-cc-muted" }, `└─ …+${folder.files.length - 12} more file(s)`));
            }
            treeBody.appendChild(fDiv);
          }
          treeBox.appendChild(treeBody);
        }
        stagedPane.appendChild(treeBox);
        studio.appendChild(stagedPane);
        c1.appendChild(studio);
      } else if (singleArtifactPreview) {
        const prevBox = h("div", { cls: "tpt-cc-pb-single-preview" });
        const prevHead = h(
          "div",
          { cls: "tpt-cc-pb-single-head" },
          h("span", { cls: "tpt-cc-chart-tabs-kicker" }, `LIVE SINGLE-FILE ARTIFACT PREVIEW · ${singleArtifactPreview.fileName}`)
        );
        const fullPrevBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "👁️ Pop-Out Full Preview");
        fullPrevBtn.addEventListener("click", () => {
          peekZoteroShareAsset({
            id: `virtual:${singleArtifactPreview.fileName}`,
            itemKind: "virtual",
            stageId: "kit",
            title: singleArtifactPreview.fileName,
            fileName: singleArtifactPreview.fileName,
            ext: singleArtifactPreview.ext,
            virtualTextContent: singleArtifactPreview.content,
            sizeBytes: singleArtifactPreview.content.length,
          });
        });
        prevHead.appendChild(fullPrevBtn);
        prevBox.appendChild(prevHead);
        prevBox.appendChild(
          h(
            "pre",
            { cls: "tpt-cc-pb-single-pre" },
            singleArtifactPreview.content.length > 6000
              ? `${singleArtifactPreview.content.slice(0, 6000)}\n\n… [Preview truncated at 6,000 chars — click 👁️ Pop-Out Full Preview or Export to view full ${CommandCenterCore.formatBytesHuman(singleArtifactPreview.content.length)} file]`
              : singleArtifactPreview.content
          )
        );
        c1.appendChild(prevBox);
      }

      const bRow = h("div", { cls: "tpt-cc-pb-dispatch-bar tpt-cc-btn-row" });
      const exclSuffix =
        shareFormat === "zip" && stagedAssets.length > 0 && !ing.includeAssets
          ? ` · ⚠ ${stagedAssets.length} cart excluded`
          : "";
      const expLabel =
        shareFormat === "zip"
          ? `📦 Export 6-Bay Share Kit (.zip · ${previewTree.totalFiles} files${exclSuffix})…`
          : shareFormat === "qdc"
          ? "🏷️ Export REFI-QDA Codebook (.qdc)…"
          : shareFormat === "html"
          ? "🖥️ Export OLED Handout (.html)…"
          : "📄 Export Methodology Pack (.md)…";
      const expBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta" }, expLabel);
      expBtn.addEventListener("click", async () => {
        try {
          const savedPath = await api.exportColleagueShareKitViaPicker(window, sharePack, buildActiveShareExportPayload(sharePack, allShareAssets));
          if (savedPath) {
            lastExportedShareKitPath = savedPath;
            showStatus(`📤 Saved Colleague Share Kit: ${savedPath}`);
          }
        } catch (e) {
          showStatus(`Share export failed: ${e.message}`, true);
        }
      });

      const mailBtn = h(
        "button",
        { type: "button", cls: "tpt-cc-btn", title: "Exports the 6-Bay Share Kit .zip, reveals it in your file manager for 1-drag email attachment, and opens a pre-filled email draft" },
        "✉️ Export .zip & Draft Email"
      );
      mailBtn.addEventListener("click", async () => {
        try {
          await exportAndDraftShareKitEmail(sharePack, buildActiveShareExportPayload(sharePack, allShareAssets));
        } catch (e) {
          showStatus(`Export & Email failed: ${e.message}`, true);
        }
      });

      const copyMd = h("button", { type: "button", cls: "tpt-cc-btn" }, "📋 Copy Markdown Pack");
      copyMd.addEventListener("click", () => {
        const md = CommandCenterCore.formatStudyPackMD(privacy.scrubbed, { triageCore: TriageCore });
        if (copyToClipboard(md)) showStatus("Copied privacy-scrubbed Methodology Pack Markdown.");
      });
      bRow.append(expBtn, mailBtn);
      if (lastExportedShareKitPath) {
        const revExt = (/\.[a-z0-9]+$/i.exec(lastExportedShareKitPath) || [".zip"])[0];
        const revBtn = h("button", { type: "button", cls: "tpt-cc-btn", title: lastExportedShareKitPath }, `📂 Reveal Exported ${revExt}`);
        revBtn.addEventListener("click", () => {
          if (typeof api.revealLocalFilePath === "function") api.revealLocalFilePath(lastExportedShareKitPath);
        });
        bRow.appendChild(revBtn);
      }
      bRow.appendChild(copyMd);
      c1.appendChild(bRow);
      container.appendChild(c1);
      return;
    }

    if (shareSubTab === "diff") {
      // Sub-Tab 2: Co-Author Diff & Cherry-Pick Merge (Avionics Bezel + Dropzone)
      const c2 = h("div", { cls: "tpt-cc-card tpt-cc-pb-card" });
      const diffDeck = h("div", { cls: "tpt-cc-pb-cockpit" });
      const diffHead = h(
        "div",
        { cls: "tpt-cc-pb-bays-head" },
        h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "CO-AUTHOR DIFF & CHERRY-PICK MERGE · ZERO-OVERWRITE INGESTION BAY"),
        h("span", { cls: "tpt-cc-pb-mass-lcd" }, diffResult ? `LOADED · ${diffSelectedKeys.size} SELECTED` : "READY · .ZIP / .QDPX / .QDC / .MD / .JSON")
      );
      diffDeck.appendChild(diffHead);
      diffDeck.appendChild(
        h(
          "div",
          { cls: "tpt-cc-muted" },
          "Inspect any colleague 6-Bay .zip Share Kit, REFI-QDA (.qdpx / .qdc), Methodology Pack (.md), or palette (.json) side-by-side and merge only checked changes."
        )
      );
      const dropZone = h("div", { cls: "tpt-cc-diff-dropzone" });
      dropZone.append(
        h("div", { cls: "tpt-cc-diff-drop-title" }, "📥 Drop Colleague Share Kit (.zip), REFI-QDA (.qdpx / .qdc), Pack (.md), or Palette (.json) Here"),
        h("div", { cls: "tpt-cc-diff-drop-sub" }, "Snapshots your current workspace automatically before applying any checked slot, objective, or inductive code.")
      );
      dropZone.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        if (dropZone.classList) dropZone.classList.add("is-dragover");
      });
      dropZone.addEventListener("dragleave", () => {
        if (dropZone.classList) dropZone.classList.remove("is-dragover");
      });
      dropZone.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        if (dropZone.classList) dropZone.classList.remove("is-dragover");
        const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
        if (!f || !CommandCenterCore) return;
        try {
          diffErrorMsg = "";
          diffWrongChronicleMd = "";
          const isBin = /\.(zip|qdpx|docx)$/i.test(f.name);
          const payload = isBin ? new Uint8Array(await f.arrayBuffer()) : await f.text();
          let parsed;
          try {
            parsed = CommandCenterCore.parseColleagueImportPayload(payload, { triageCore: TriageCore });
          } catch (parseErr) {
            if (parseErr && parseErr.code === "WRONG_FILE_STUDY_CHRONICLE" && typeof payload === "string") {
              diffWrongChronicleMd = payload;
            }
            throw parseErr;
          }
          loadDiffFromParsed(parsed);
          render();
        } catch (e) {
          diffErrorMsg = String((e && e.message) || e || "Could not parse dropped file.");
          showStatus(`⚠️ Could not load colleague file: ${diffErrorMsg}`, true);
          render();
        }
      });
      const loadBtns = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-6" });
      const loadDiskBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "💻 Load .zip / .qdpx / .qdc / .md / .json…");
      loadDiskBtn.addEventListener("click", async () => {
        try {
          const res = await api.loadColleagueDiffFileViaPicker(window);
          if (!res) return;
          loadDiffFromParsed(res.parsed);
          render();
        } catch (e) {
          diffErrorMsg = String((e && e.message) || e || "Could not parse selected file.");
          diffWrongChronicleMd = e && e.code === "WRONG_FILE_STUDY_CHRONICLE" && typeof e.rawText === "string" ? e.rawText : "";
          showStatus(`⚠️ Could not load colleague file: ${diffErrorMsg}`, true);
        }
      });
      loadBtns.appendChild(loadDiskBtn);
      dropZone.appendChild(loadBtns);
      diffDeck.appendChild(dropZone);
      c2.appendChild(diffDeck);

      if (diffErrorMsg) {
        const errBox = h("div", {
          cls: "tpt-cc-callout tpt-cc-mb-8",
          style: "border-left:3.5px solid #f59e0b;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;",
        });
        const errLeft = h("div", { style: "flex:1 1 320px;" });
        errLeft.append(h("strong", {}, "⚠️ Wrong File or Format Guard: "), h("span", {}, diffErrorMsg));
        const errActs = h("div", { cls: "tpt-cc-btn-row" });
        if (diffWrongChronicleMd) {
          const openChronBtn = h(
            "button",
            { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" },
            "📜 Open in Study Chronicle (Read-Only Inspect)"
          );
          openChronBtn.addEventListener("click", async () => {
            const raw = diffWrongChronicleMd;
            diffErrorMsg = "";
            diffWrongChronicleMd = "";
            const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
            const zRt =
              typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function"
                ? AporiaPipelineGuideZotero.getZoteroChronicleRuntime(zHost)
                : null;
            if (zRt) {
              const imp = await zRt.importMarkdownText(raw, { activate: false });
              activeTab = "chronicle";
              if (imp && imp.ok) {
                showStatus(`Opened "${imp.chronicle.studyName}" in 👁️ Read-Only Inspect Mode.`);
              } else {
                showStatus(imp && imp.error ? `⚠️ ${imp.error}` : "Could not import Study Chronicle.", true);
              }
            }
          });
          errActs.appendChild(openChronBtn);
        }
        const disBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Dismiss");
        disBtn.addEventListener("click", () => {
          diffErrorMsg = "";
          diffWrongChronicleMd = "";
          render();
        });
        errActs.appendChild(disBtn);
        errBox.append(errLeft, errActs);
        c2.appendChild(errBox);
      }

      if (diffResult) {
        const d = diffResult;
        const qualCodes = Array.isArray(d.qualitativeCodes) ? d.qualitativeCodes : [];
        const sum = h("div", {
          cls: "tpt-cc-callout",
          style: "display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;",
        });
        const sumTxt = h("div");
        sumTxt.append(
          h("strong", {}, `Comparing: ${d.incomingTitle} — `),
          h(
            "span",
            {},
            `${d.summary.slotChanges} slot change(s) · ${d.summary.newObjectives} new & ${d.summary.modifiedObjectives} modified objective(s)${qualCodes.length > 0 ? ` · ${qualCodes.length} inductive qualitative code(s)` : ""}`
          )
        );
        sum.appendChild(sumTxt);
        if (diffBundledChronicleMd) {
          const inspChronBtn = h(
            "button",
            {
              type: "button",
              cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
              title: "This Share Kit .zip includes /06_Study_Chronicle/ — open it safely in Read-Only Inspect Mode",
            },
            "📜 Inspect Bundled Study Chronicle (Read-Only)"
          );
          inspChronBtn.addEventListener("click", async () => {
            const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
            const zRt =
              typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime === "function"
                ? AporiaPipelineGuideZotero.getZoteroChronicleRuntime(zHost)
                : null;
            if (zRt) {
              const imp = await zRt.importMarkdownText(diffBundledChronicleMd, { activate: false });
              activeTab = "chronicle";
              if (imp && imp.ok) {
                showStatus(`Opened bundled Study Chronicle "${imp.chronicle.studyName}" in 👁️ Read-Only Inspect Mode.`);
              } else {
                showStatus(imp && imp.error ? `⚠️ ${imp.error}` : "Could not inspect bundled Study Chronicle.", true);
              }
            }
          });
          sum.appendChild(inspChronBtn);
        }
        c2.appendChild(sum);
        if (qualCodes.length > 0 || (d.qualitativeCodebookDiff && Array.isArray(d.qualitativeCodebookDiff.entries) && d.qualitativeCodebookDiff.entries.length > 0)) {
          const qDiff = d.qualitativeCodebookDiff || { summary: { newCount: qualCodes.length, modifiedCount: 0, unchangedCount: 0, localOnlyCount: 0 }, entries: [] };
          const qSum = qDiff.summary || {};
          const qCard = h("div", {
            cls: "tpt-cc-callout tpt-cc-mt-6 tpt-cc-mb-8 tpt-cc-qdc-diff-card",
          });
          const qHead = h("div", { cls: "tpt-cc-qdc-diff-head" });
          const qLeft = h("div", { style: "display:flex;align-items:center;flex-wrap:wrap;gap:8px;" });
          qLeft.appendChild(
            h("strong", {}, `🔬 Inductive Qualitative Codebook Diff (L1.5 CAQDAS · ${qualCodes.length} incoming code${qualCodes.length === 1 ? "" : "s"})`)
          );
          const countsWrap = h("span", { cls: "tpt-cc-qdc-diff-counts" });
          countsWrap.append(
            h("span", { cls: "tpt-cc-qdc-badge is-new" }, `+ ${qSum.newCount || 0} NEW`),
            h("span", { cls: "tpt-cc-qdc-badge is-modified" }, `~ ${qSum.modifiedCount || 0} MODIFIED`),
            h("span", { cls: "tpt-cc-qdc-badge is-unchanged" }, `= ${qSum.unchangedCount || 0} UNCHANGED`),
            h("span", { cls: "tpt-cc-qdc-badge is-local-only" }, `- ${qSum.localOnlyCount || 0} LOCAL-ONLY`)
          );
          qLeft.appendChild(countsWrap);
          qHead.appendChild(qLeft);
          if (d.qualitativeCodebookXml && typeof api.saveTextFileViaPicker === "function") {
            const saveQdcBtn = h(
              "button",
              {
                type: "button",
                cls: "tpt-cc-mini-btn tpt-cc-btn-cta",
                title: "Save incoming REFI-QDA 1.0 Qualitative_Studio_Codebook.qdc to disk or your Obsidian vault _QDA_Imports/ folder",
              },
              `💾 Save Qualitative_Studio_Codebook.qdc (${qualCodes.length})…`
            );
            saveQdcBtn.addEventListener("click", async () => {
              try {
                const saved = await api.saveTextFileViaPicker(window, "Qualitative_Studio_Codebook.qdc", d.qualitativeCodebookXml, {
                  title: "Save Qualitative Studio Inductive Codebook (.qdc)",
                  filterLabel: "REFI-QDA Codebook (*.qdc)",
                  filterMask: "*.qdc",
                });
                if (saved) showStatus(`💾 Saved Qualitative_Studio_Codebook.qdc to ${saved}.`);
              } catch (err) {
                showStatus(`Could not save .qdc codebook: ${(err && err.message) || err}`, true);
              }
            });
            qHead.appendChild(saveQdcBtn);
          }
          qCard.appendChild(qHead);

          const entriesToRender = Array.isArray(qDiff.entries) && qDiff.entries.length > 0
            ? qDiff.entries
            : qualCodes.map((c) => ({ status: "new", path: c.path, depth: String(c.path || "").split("/").filter(Boolean).length - 1, incoming: c }));
          const qTree = h("div", { cls: "tpt-cc-qdc-diff-tree" });
          const badgeFor = {
            new: ["+ NEW", "is-new"],
            modified: ["~ MODIFIED", "is-modified"],
            unchanged: ["= UNCHANGED", "is-unchanged"],
            "local-only": ["- LOCAL-ONLY", "is-local-only"],
          };
          for (const ent of entriesToRender.slice(0, 60)) {
            const depth = Math.max(0, Number(ent.depth) || (String(ent.path || "").split("/").filter(Boolean).length - 1));
            const row = h("div", { cls: "tpt-cc-qdc-diff-row" });
            row.style.paddingLeft = `${depth * 14}px`;
            const [bTxt, bCls] = badgeFor[ent.status] || badgeFor.new;
            row.appendChild(h("span", { cls: `tpt-cc-qdc-badge ${bCls}` }, bTxt));
            const hex = (ent.incoming && ent.incoming.color) || (ent.current && ent.current.color) || "#94a3b8";
            const dot = h("span", { cls: "tpt-cc-qdc-dot" });
            dot.style.backgroundColor = hex;
            row.appendChild(dot);
            row.appendChild(h("span", { cls: "tpt-cc-qdc-path" }, `#${ent.path}`));
            const desc = (ent.incoming && ent.incoming.description) || (ent.current && ent.current.description) || "";
            const changeNote = Array.isArray(ent.changedFields) && ent.changedFields.length ? `[changed: ${ent.changedFields.join(", ")}] ` : "";
            if (changeNote || desc) {
              row.appendChild(h("span", { cls: "tpt-cc-qdc-desc" }, `${changeNote}${desc}`));
            }
            qTree.appendChild(row);
          }
          if (entriesToRender.length > 60) {
            qTree.appendChild(h("div", { cls: "tpt-cc-qdc-desc" }, `…and ${entriesToRender.length - 60} more inductive code(s).`));
          }
          qCard.appendChild(qTree);
          c2.appendChild(qCard);
        }

        const dWrap = h("div", { cls: "tpt-cc-table-wrap tpt-cc-diff-wrap" });
        const dTab = h("table", { cls: "tpt-cc-table" });
        const dhr = h("tr");
        for (const lbl of ["Merge", "Item", "Status", "Current → Incoming"]) dhr.appendChild(h("th", {}, lbl));
        const dth = h("thead");
        dth.appendChild(dhr);
        dTab.appendChild(dth);

        const dtb = h("tbody");
        for (const s of d.slots) {
          const tr = h("tr");
          const cb = h("input", { type: "checkbox" });
          cb.checked = diffSelectedKeys.has(s.key);
          cb.addEventListener("change", () => { if (cb.checked) diffSelectedKeys.add(s.key); else diffSelectedKeys.delete(s.key); });
          const td1 = h("td"); td1.appendChild(cb);
          const td2 = h("td");
          const tl = h("div", { cls: "tpt-cc-title-line" });
          tl.append(makeDotEl(s.incoming.hex), h("span", {}, `Slot ${s.num}: ${s.incoming.name}`));
          td2.appendChild(tl);
          const td3 = h("td");
          td3.appendChild(h("span", { cls: `tpt-cc-cell-pill ${s.status === "unchanged" ? "is-disabled" : "is-outdated"}` }, s.status));
          const td4 = h("td", { cls: "tpt-cc-muted" }, s.status === "unchanged" ? "Identical" : `${s.current ? `${s.current.hex} ${s.current.name}` : "—"} → ${s.incoming.hex} ${s.incoming.name}`);
          tr.append(td1, td2, td3, td4);
          dtb.appendChild(tr);
        }
        for (const o of d.objectives) {
          const tr = h("tr");
          const cb = h("input", { type: "checkbox" });
          cb.checked = diffSelectedKeys.has(o.key);
          cb.addEventListener("change", () => { if (cb.checked) diffSelectedKeys.add(o.key); else diffSelectedKeys.delete(o.key); });
          const td1 = h("td"); td1.appendChild(cb);
          const td2 = h("td");
          const tl = h("div", { cls: "tpt-cc-title-line" });
          tl.append(makeDotEl(o.incoming.color), h("span", {}, `Objective: ${o.name}`));
          td2.appendChild(tl);
          const td3 = h("td");
          td3.appendChild(h("span", { cls: `tpt-cc-cell-pill ${o.status === "unchanged" ? "is-disabled" : o.status === "new" ? "is-missing" : "is-outdated"}` }, o.status));
          const notes = [];
          if (o.addedLenses.length) notes.push(`+${o.addedLenses.length} lens(es)`);
          if (o.modifiedLenses.length) notes.push(`~${o.modifiedLenses.length} lens(es)`);
          if (o.removedLenses.length) notes.push(`-${o.removedLenses.length} lens(es)`);
          const td4 = h("td", { cls: "tpt-cc-muted" }, notes.length ? notes.join(" · ") : o.status === "unchanged" ? "Identical" : o.changedFields.join(", "));
          tr.append(td1, td2, td3, td4);
          dtb.appendChild(tr);
        }
        dTab.appendChild(dtb);
        dWrap.appendChild(dTab);
        c2.appendChild(dWrap);

        const mBar = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-10" });
        const mBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta" }, `🔀 Merge Selected (${diffSelectedKeys.size}) (Auto-Snapshot)`);
        mBtn.addEventListener("click", () => {
          if (!diffSelectedKeys.size) { showStatus("Select at least one item to merge.", true); return; }
          const curState = api.getCommandCenterWorkspaceState();
          const merged = CommandCenterCore.applyCherryPickedMerge(curState, d, diffSelectedKeys, {
            snapshots: api.getWorkspaceSnapshots(),
          });
          api.setWorkspaceSnapshots(merged.snapshots);
          api.applyCommandCenterWorkspaceState(merged.state, {
            syncSuite: merged.appliedSlots.length > 0,
            reason: "cherry-pick-merge",
          });
          diffResult = null;
          diffSelectedKeys.clear();
          showStatus(`🔀 Merged ${merged.appliedSlots.length} slot(s) & ${merged.appliedObjectives.length} objective(s) (previous state snapshotted).`);
        });
        const clr = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Clear Diff");
        clr.addEventListener("click", () => { diffResult = null; diffSelectedKeys.clear(); render(); });
        mBar.append(mBtn, clr);
        c2.appendChild(mBar);
      }
      container.appendChild(c2);
      return;
    }

    // Sub-Tab 3: Methods Transparency Boilerplate
    const c3 = h("div", { cls: "tpt-cc-card" });
    c3.appendChild(h("h3", { cls: "tpt-cc-card-title" }, "Methods-Section Transparency Boilerplate"));
    const methodsMd = CommandCenterCore.buildMethodsTransparencyMD(sharePack, { saturation: corpusSaturation, corpusStats });
    const mBtns = h("div", { cls: "tpt-cc-btn-row tpt-cc-mb-8" });
    const cpMeth = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "📋 Copy Methods Boilerplate");
    cpMeth.addEventListener("click", () => {
      if (copyToClipboard(methodsMd)) showStatus("📋 Copied publication-ready Methods Transparency Boilerplate.");
    });
    const stMeth = h(
      "button",
      { type: "button", cls: `tpt-cc-mini-btn tpt-cc-kit-pill${ing.includeMethodsBoilerplate ? " is-staged" : ""}` },
      ing.includeMethodsBoilerplate ? "✓ Staged in Share Kit" : "+ Stage in Share Kit"
    );
    stMeth.addEventListener("click", () => {
      const cur = ensureShareCart();
      shareCart = Object.assign({}, cur, {
        ingredients: Object.assign({}, cur.ingredients, { includeMethodsBoilerplate: !cur.ingredients.includeMethodsBoilerplate }),
      });
      render();
    });
    const saveNote = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "💾 Save as Zotero Note");
    saveNote.addEventListener("click", async () => {
      try {
        await api.saveMethodsTransparencyAsZoteroNote(methodsMd, sharePack.name);
        showStatus("💾 Saved Methods Transparency Boilerplate as a Zotero Note (#methods-protocol).");
      } catch (e) {
        showStatus(`Save Methods Note failed: ${e.message}`, true);
      }
    });
    const popMeth = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn", title: "Open Methods-Section Transparency Boilerplate in a resizable stand-alone editor" },
      "⤢ Pop Out"
    );
    popMeth.addEventListener("click", () => {
      textPopoutSpec = {
        title: "Methods-Section Transparency Boilerplate",
        subtitle: "Edit, copy, or save your publication-ready Methods protocol (drag bottom-right corner to resize).",
        text: methodsMd,
        editable: true,
        saveLabel: "💾 Save as Zotero Note",
        onSave: async (editedText) => {
          try {
            await api.saveMethodsTransparencyAsZoteroNote(editedText, sharePack.name);
            textPopoutSpec = null;
            showStatus("💾 Saved Methods Transparency Boilerplate as a Zotero Note (#methods-protocol).");
          } catch (e) {
            showStatus(`Save Methods Note failed: ${e.message}`, true);
          }
        },
      };
      render();
    });
    mBtns.append(cpMeth, stMeth, saveNote, popMeth);
    c3.appendChild(mBtns);
    c3.appendChild(h("pre", { cls: "tpt-cc-rubric-pre" }, methodsMd));
    container.appendChild(c3);
  }

  // ── TAB 5: SUITE COCKPIT & REGISTRY ────────────────────────────────────────

  function renderCockpitTab(container, driftInfo) {
    const detected = api.getDetectedSuitePlugins();
    const driftById = new Map((driftInfo.peers || []).map((p) => [p.id, p]));

    const wrap = h("div", { cls: "tpt-cc-table-wrap" });
    const table = h("table", { cls: "tpt-cc-table" });
    const hr = h("tr");
    for (const lbl of ["Aporia Atelier Zotero Plugin", "Status & Version", "Palette Sync", "Quick Actions"]) {
      hr.appendChild(h("th", {}, lbl));
    }
    const thead = h("thead");
    thead.appendChild(hr);
    table.appendChild(thead);

    const resolveZotStageId = (pid, layerVal) => {
      const id = String(pid || "");
      if (id.includes("sentinel") || id.includes("zotero-sync")) return "l0";
      if (id.includes("notetaker")) return "l1";
      if (id.includes("qualitative")) return "l15";
      if (id.includes("triage")) return "l2";
      if (id.includes("constellation")) return "l3";
      if (id.includes("loom")) return "l35";
      if (id.includes("provenance")) return "l4";
      if (id.includes("organon")) return "l5-ai";
      if (id.includes("fleet") || id.includes("mcp")) return "l5-fleet";
      if (layerVal === 0) return "l0";
      if (layerVal === 1) return "l1";
      if (layerVal === 1.5) return "l15";
      if (layerVal === 2) return "l2";
      if (layerVal === 3) return "l3";
      if (layerVal === 3.5) return "l35";
      if (layerVal === 4) return "l4";
      if (layerVal === 5) return "l5-ai";
      if (layerVal === 6) return "l5-fleet";
      return null;
    };

    const tbody = h("tbody");
    for (const p of detected) {
      const tr = h("tr");
      const mTd = h("td", { cls: "tpt-cc-meta-cell" });
      const tl = h("div", { cls: "tpt-cc-title-line" });
      tl.appendChild(h("span", { cls: "tpt-cc-item-name" }, p.name));
      const zStId = resolveZotStageId(p.id, p.layer);
      if (zStId && window.AporiaPipelineGuideZotero) {
        window.AporiaPipelineGuideZotero.appendStagePill(document, tl, zStId, { compact: true, initialPage: zStId });
      } else {
        tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, p.layerLabel || `Layer ${p.layer}`));
      }
      if (p.registered) tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, "registry"));
      mTd.appendChild(tl);
      if (p.description) mTd.appendChild(h("div", { cls: "tpt-cc-item-desc" }, p.description));
      tr.appendChild(mTd);

      const stTd = h("td", { cls: "tpt-cc-status-cell" });
      const verStr = String(p.version || "").trim();
      const statusLabel = p.statusLabel
        ? p.statusLabel
        : !p.installed
        ? "○ Optional"
        : !verStr
        ? "✓ Active"
        : /^\d/.test(verStr)
        ? `✓ v${verStr}`
        : `✓ ${verStr.charAt(0).toUpperCase()}${verStr.slice(1)}`;
      stTd.appendChild(
        h("span", { cls: `tpt-cc-cell-pill ${p.installed ? "is-ok" : "is-disabled"}` }, statusLabel)
      );
      tr.appendChild(stTd);

      const palTd = h("td", { cls: "tpt-cc-status-cell" });
      const dRes = driftById.get(p.id);
      if (!dRes || dRes.status === "missing") {
        palTd.appendChild(h("span", { cls: "tpt-cc-muted" }, "—"));
      } else if (dRes.status === "synced") {
        palTd.appendChild(h("span", { cls: "tpt-cc-cell-pill is-ok" }, "✓ Synced"));
      } else {
        const pushBtn = h("button", { type: "button", cls: "tpt-cc-cell-pill is-outdated" }, `↻ Drift (${dRes.driftedSlots.length})`);
        pushBtn.addEventListener("click", () => {
          api.broadcastPaletteToSuite(api.resolveTaxonomy().slots, { targetPluginId: p.id });
          showStatus(`Synced palette to ${p.name}.`);
        });
        palTd.appendChild(pushBtn);
      }
      tr.appendChild(palTd);

      const aTd = h("td", { cls: "tpt-cc-actions-cell" });
      const aRow = h("div", { cls: "tpt-cc-btn-row" });
      for (const act of p.actions || []) {
        const btn = h(
          "button",
          { type: "button", cls: "tpt-cc-mini-btn", title: act.tooltip || "" },
          act.label
        );
        btn.addEventListener("click", () => act.run(window));
        aRow.appendChild(btn);
      }
      aTd.appendChild(aRow);
      tr.appendChild(aTd);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    container.appendChild(wrap);

    // Obsidian Vault Companion Plugins Matrix (All 9 Obsidian Companions for 18-Repo Suite Parity)
    const obsCompanions = typeof api.getObsidianCompanionSuitePlugins === "function"
      ? api.getObsidianCompanionSuitePlugins()
      : [];
    if (obsCompanions.length > 0) {
      const oWrap = h("div", { cls: "tpt-cc-table-wrap tpt-cc-mt-12" });
      const oTable = h("table", { cls: "tpt-cc-table" });
      const oHr = h("tr");
      for (const lbl of ["Obsidian Vault Suite Companions (9 Plugins)", "Bridge Status", "Quick Actions"]) {
        oHr.appendChild(h("th", {}, lbl));
      }
      const oHead = h("thead");
      oHead.appendChild(oHr);
      oTable.appendChild(oHead);
      const oBody = h("tbody");
      for (const op of obsCompanions) {
        const tr = h("tr");
        const mTd = h("td", { cls: "tpt-cc-meta-cell" });
        const tl = h("div", { cls: "tpt-cc-title-line" });
        tl.appendChild(h("span", { cls: "tpt-cc-item-name" }, op.name));
        const oStId = resolveZotStageId(op.id, op.layer);
        if (oStId && window.AporiaPipelineGuideZotero) {
          window.AporiaPipelineGuideZotero.appendStagePill(document, tl, oStId, { compact: true, initialPage: oStId });
        } else if (op.layerLabel) {
          tl.appendChild(h("span", { cls: "tpt-cc-item-id" }, op.layerLabel));
        }
        mTd.appendChild(tl);
        if (op.description) mTd.appendChild(h("div", { cls: "tpt-cc-item-desc" }, op.description));
        tr.appendChild(mTd);

        const stTd = h("td", { cls: "tpt-cc-status-cell" });
        stTd.appendChild(
          h("span", { cls: `tpt-cc-cell-pill ${op.vaultConfigured ? "is-ok" : "is-disabled"}` }, op.statusLabel || "○ Obsidian Companion")
        );
        tr.appendChild(stTd);

        const aTd = h("td", { cls: "tpt-cc-actions-cell" });
        const aRow = h("div", { cls: "tpt-cc-btn-row" });
        for (const act of op.actions || []) {
          const btn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: act.tooltip || "" }, act.label);
          btn.addEventListener("click", () => act.run(window));
          aRow.appendChild(btn);
        }
        aTd.appendChild(aRow);
        tr.appendChild(aTd);
        oBody.appendChild(tr);
      }
      oTable.appendChild(oBody);
      oWrap.appendChild(oTable);
      container.appendChild(oWrap);
    }

    // Team & IRR panel positioned below the Aporia Atelier Plugin matrix
    renderTeamIrrPanel(container);

    // Suite-Wide Studio Controls
    const craft = h("div", { cls: "tpt-cc-card tpt-cc-mt-12" });
    craft.appendChild(h("h3", { cls: "tpt-cc-card-title" }, "Suite-Wide Studio Controls & Launchpad"));
    const cRow = h("div", { cls: "tpt-cc-btn-row" });

    const unlocked = api.isAtelierUnlocked();
    const atBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, unlocked ? "✨ Atelier Themes: Unlocked" : "✨ Unlock Atelier Themes");
    atBtn.addEventListener("click", () => {
      api.unlockAtelierThemes({ win: window, silent: false });
      render();
    });
    const chOn = api.getFocusChimeEnabled();
    const chBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, chOn ? "🔔 Studio Focus Chime: ON" : "🔕 Studio Focus Chime: Muted");
    chBtn.addEventListener("click", () => {
      api.setFocusChimeEnabled(!chOn, { win: window, preview: !chOn });
      render();
    });
    const syncBridgeBtn = h("button", { type: "button", cls: "tpt-cc-btn", title: "Inspect Local 2-Way Sync Bridge (:23119 /aporia-atelier/sync-write) & Obsidian Zotero Desk Sync Controls" }, "⇄ Sync Bridge");
    syncBridgeBtn.addEventListener("click", () => openSyncBridgeDialog());
    const playBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "🧪 60-Second Playground");
    playBtn.addEventListener("click", () => api.launchLivePlayground(window));
    const prefBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "⚙️ Preferences");
    prefBtn.addEventListener("click", () => api.openPreferencesPane?.());

    cRow.append(atBtn, chBtn, syncBridgeBtn, playBtn, prefBtn);
    craft.appendChild(cRow);
    container.appendChild(craft);

    // Collapsible Handyman's Workbench Pegboard (Pillar 7)
    renderHandymanWorkbench(container, driftInfo);
  }

  function openSyncBridgeDialog() {
    const existing = document.getElementById("tpt-cc-sync-bridge-modal");
    if (existing) existing.remove();
    const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
    let localApiOn = false;
    let localHttpPort = 23119;
    let vaultName = "";
    try {
      const rawLa = zHost?.Prefs?.get?.("httpServer.localAPI.enabled");
      localApiOn = Boolean(rawLa !== undefined ? rawLa : zHost?.Prefs?.get?.("extensions.zotero.httpServer.localAPI.enabled", true));
      const p = Number(zHost?.Prefs?.get?.("httpServer.port")) || Number(zHost?.Prefs?.get?.("extensions.zotero.httpServer.port")) || Number(zHost?.Server?.port) || 23119;
      if (Number.isFinite(p) && p > 0) localHttpPort = p;
      vaultName = String(api.getObsidianVaultName?.() || zHost?.Prefs?.get?.("extensions.taxonomyTriage.obsidianVaultName", true) || "").trim();
    } catch (_) {}
    const writeActive = Boolean(zHost?.Server?.Endpoints?.["/aporia-atelier/sync-write"]);
    const suiteActive = Boolean(zHost?.Server?.Endpoints?.["/aporia-atelier/suite"]);

    const ov = h("div", { cls: "tpt-cc-modal-backdrop", id: "tpt-cc-sync-bridge-modal" });
    const dlg = h("div", { cls: "tpt-cc-modal" });
    dlg.style.maxWidth = "680px";
    const head = h("div", { cls: "tpt-cc-modal-head" });
    const left = h("div", { cls: "tpt-cc-title-top" });
    left.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/logo-bento.svg", width: "54", height: "33", alt: "", cls: "tpt-logo-graphic" }));
    left.appendChild(h("h3", {}, "2-Way Sync Bridge & Auto-Sync Control"));
    const right = h("div", { cls: "tpt-cc-brand-right" });
    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.createBetaBadge === "function") {
      right.appendChild(AporiaPipelineGuideZotero.createBetaBadge(document, {
        stageId: "l2",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "2-Way Sync Bridge & Auto-Sync Control",
      }));
    }
    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.createCaptureCartButton === "function") {
      right.appendChild(AporiaPipelineGuideZotero.createCaptureCartButton(document, {
        compact: true,
        stageId: "l2",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "2-Way Sync Bridge & Auto-Sync Control",
      }));
    }
    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
      right.appendChild(AporiaPipelineGuideZotero.createDoctorIconButton(document, {
        compact: true,
        stageId: "l2",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "2-Way Sync Bridge & Auto-Sync Control",
      }));
    }
    if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.createGuideIconButton === "function") {
      right.appendChild(AporiaPipelineGuideZotero.createGuideIconButton(document, {
        title: "Open Zotero Desk & 2-Way Local Sync Bridge Guide",
        onClick: () => {
          if (typeof AporiaPipelineGuideZotero.openStudioGuideDialog === "function") {
            AporiaPipelineGuideZotero.openStudioGuideDialog(document, "zotero-desk", { initialTab: "library-sync" });
          } else {
            ov.remove();
            activeGuideTabId = "cockpit";
            render();
          }
        },
      }));
    }
    const mOrb = h("button", { type: "button", cls: "tpt-aa-corner-seal" });
    mOrb.appendChild(h("img", { src: "chrome://taxonomy-triage/content/icons/aporia-atelier.svg", width: "20", height: "20", alt: "" }));
    const closeX = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Close" }, "✕");
    closeX.addEventListener("click", () => ov.remove());
    right.append(mOrb, closeX);
    head.append(left, right);
    dlg.appendChild(head);

    const body = h("div", { cls: "tpt-cc-modal-body" });
    const bentoWrap = h("div", { cls: "tpt-cc-mb-10" });
    const isLightUi = getUiTheme() === "light";
    const bgOuter = isLightUi ? "#f8fafc" : "#0b101b";
    const strokeOuter = isLightUi ? "#cbd5e1" : "#24324a";
    const cardFill = isLightUi ? "#ffffff" : "#111827";
    const titleFill = isLightUi ? "#0f172a" : "#f8fafc";
    const subFill = isLightUi ? "#475569" : "#94a3b8";
    const arrowBlue = isLightUi ? "#0284c7" : "#38bdf8";
    const arrowGreen = isLightUi ? "#059669" : "#34d399";
    const bridgeCol = writeActive && localApiOn ? (isLightUi ? "#059669" : "#34d399") : (localApiOn ? (isLightUi ? "#d97706" : "#fbbf24") : (isLightUi ? "#dc2626" : "#f87171"));
    const svgStr = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 96" width="100%" height="96" role="img" aria-label="Local 2-Way Sync Bridge">',
      '<rect x="1" y="1" width="618" height="94" rx="10" fill="' + bgOuter + '" stroke="' + strokeOuter + '"/>',
      '<rect x="14" y="14" width="178" height="68" rx="8" fill="' + cardFill + '" stroke="#a78bfa" stroke-opacity="0.7"/>',
      '<text x="103" y="38" text-anchor="middle" fill="' + titleFill + '" font-size="12" font-weight="700" font-family="Inter,system-ui,sans-serif">Obsidian Zotero Desk</text>',
      '<text x="103" y="55" text-anchor="middle" fill="' + subFill + '" font-size="10" font-family="Inter,system-ui,sans-serif">' + (vaultName ? ('Vault: ' + vaultName.replace(/[<>&"]/g, "")) : 'PDF Reader · Notes · Assets') + '</text>',
      '<path d="M192 38 L224 38 M218 33 L224 38 L218 43" fill="none" stroke="' + arrowBlue + '" stroke-width="1.7" stroke-linecap="round"/>',
      '<path d="M224 58 L192 58 M198 53 L192 58 L198 63" fill="none" stroke="' + arrowGreen + '" stroke-width="1.7" stroke-linecap="round"/>',
      '<rect x="226" y="14" width="168" height="68" rx="8" fill="' + cardFill + '" stroke="' + bridgeCol + '" stroke-opacity="0.8"/>',
      '<circle cx="242" cy="31" r="4" fill="' + bridgeCol + '"/>',
      '<text x="252" y="34.5" fill="' + bridgeCol + '" font-size="9.5" font-weight="800" font-family="ui-monospace,monospace">' + (writeActive ? 'WRITE BRIDGE LIVE' : 'BRIDGE STANDBY') + '</text>',
      '<text x="310" y="53" text-anchor="middle" fill="' + titleFill + '" font-size="11" font-weight="700" font-family="Inter,system-ui,sans-serif">localhost:' + localHttpPort + '</text>',
      '<text x="310" y="69" text-anchor="middle" fill="' + subFill + '" font-size="9.2" font-family="ui-monospace,monospace">/aporia-atelier/sync-write</text>',
      '<path d="M394 38 L426 38 M420 33 L426 38 L420 43" fill="none" stroke="' + arrowBlue + '" stroke-width="1.7" stroke-linecap="round"/>',
      '<path d="M426 58 L394 58 M400 53 L394 58 L400 63" fill="none" stroke="' + arrowGreen + '" stroke-width="1.7" stroke-linecap="round"/>',
      '<rect x="428" y="14" width="178" height="68" rx="8" fill="' + cardFill + '" stroke="#ef4444" stroke-opacity="0.7"/>',
      '<text x="517" y="38" text-anchor="middle" fill="' + titleFill + '" font-size="12" font-weight="700" font-family="Inter,system-ui,sans-serif">Zotero 7–11 SQLite</text>',
      '<text x="517" y="55" text-anchor="middle" fill="' + subFill + '" font-size="10" font-family="Inter,system-ui,sans-serif">Annotations · Notes · Links</text>',
      '</svg>'
    ].join("");
    try {
      const parsed = new DOMParser().parseFromString(svgStr, "image/svg+xml");
      if (parsed?.documentElement?.nodeName?.toLowerCase() === "svg") {
        bentoWrap.appendChild(document.importNode(parsed.documentElement, true));
      }
    } catch (_) {}
    body.appendChild(bentoWrap);

    const statusGrid = h("div", { cls: "tpt-cc-card" });
    statusGrid.appendChild(h("div", { cls: "tpt-cc-item-name" }, `Local HTTP API (Port ${localHttpPort}): ${localApiOn ? "✓ Enabled" : "⚠️ Disabled — Enable in Zotero Settings → Advanced"}`));
    statusGrid.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `Write Bridge (/aporia-atelier/sync-write): ${writeActive ? "✓ Registered & Ready (CSRF + Read-Only Group Guards Active)" : "○ Inactive"} · Suite Intel (/aporia-atelier/suite): ${suiteActive ? "✓ Registered" : "○ Inactive"}`));
    statusGrid.appendChild(h("div", { cls: "tpt-cc-item-desc" }, "In Obsidian Zotero Desk, click the Sync gear cap (or Settings → Zotero Desk) to tune background auto-sync interval, write-back toggles, and Literature Note Sync-Back opt-out (Link + Note / Link Only / Off)."));
    body.appendChild(statusGrid);

    const foot = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-12" });
    if (!localApiOn && zHost?.Prefs?.set) {
      const enBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-primary" }, "✓ Enable Zotero Local HTTP API");
      enBtn.addEventListener("click", () => {
        try { zHost.Prefs.set("httpServer.localAPI.enabled", true); } catch (_) {
          try { zHost.Prefs.set("httpServer.localAPI.enabled", true, true); } catch (_2) {}
        }
        ov.remove();
        openSyncBridgeDialog();
      });
      foot.appendChild(enBtn);
    }
    const openPref = h("button", { type: "button", cls: "tpt-cc-btn" }, "⚙️ Open Triage Preferences");
    openPref.addEventListener("click", () => { ov.remove(); api.openPreferencesPane?.(); });
    const doneB = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-primary" }, "Done");
    doneB.addEventListener("click", () => ov.remove());
    foot.append(openPref, doneB);
    body.appendChild(foot);
    dlg.appendChild(body);
    ov.appendChild(dlg);
    ov.addEventListener("click", (ev) => { if (ev.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }

  async function runHandymanModalSweep({ silent = false } = {}) {
    if (handymanBusy) return;
    const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
    handymanBusy = true;
    render();
    try {
      handymanAudit = await api.runZoteroHandymanSweep(libID, researchAssets);
      if (handymanModalState) handymanModalState.initializedForAudit = null;
      if (!silent) showStatus(`Handyman Sweep: ${handymanAudit.summaryLabel}`);
    } catch (e) {
      showStatus(`Diagnostic sweep failed: ${e.message}`, true);
    } finally {
      handymanBusy = false;
      render();
    }
  }

  function openHandymanWorkbench({ autoSweep = true, initialCategory = "" } = {}) {
    handymanModalState = {
      selectedCategory: String(initialCategory || ""),
      searchQuery: "",
      checkedIds: new Set(),
      initializedForAudit: null,
    };
    render();
    if (autoSweep && !handymanAudit && !handymanBusy) {
      runHandymanModalSweep({ silent: true });
    }
  }

  function syncHandymanModalDefaults(audit) {
    if (!handymanModalState || !audit || handymanModalState.initializedForAudit === audit) return;
    handymanModalState.initializedForAudit = audit;
    const cats = CommandCenterCore.HANDYMAN_CATEGORIES || [];
    if (!handymanModalState.selectedCategory || !(audit.byCategory?.[handymanModalState.selectedCategory] || []).length) {
      const firstNonEmpty = cats.find((c) => (audit.byCategory?.[c.id] || []).length > 0);
      handymanModalState.selectedCategory = firstNonEmpty ? firstNonEmpty.id : cats[0]?.id || "broken_zotero_uri";
    }
    handymanModalState.checkedIds.clear();
    for (const issue of audit.issues || []) {
      if (issue && (issue.tier === "repair" || issue.tier === "cleanup") && issue.preview?.autoRepairable !== false) {
        handymanModalState.checkedIds.add(String(issue.id));
      }
    }
  }

  function renderHandymanDryRunBox(item) {
    const prev = item && item.preview ? item.preview : null;
    if (!prev) return null;
    if (item.category === "broken_zotero_uri" && Array.isArray(prev.samples) && prev.samples.length > 0) {
      const box = h("div", { cls: "tpt-cc-handyman-diff" });
      box.appendChild(h("span", { cls: "tpt-cc-handyman-diff-kicker" }, `DRY-RUN DIFF (${prev.fixableCount} link${prev.fixableCount === 1 ? "" : "s"})`));
      for (const smp of prev.samples) {
        const line = h("div", { cls: "tpt-cc-handyman-diff-line" });
        line.append(
          h("code", { cls: "tpt-cc-diff-before" }, smp.before),
          h("span", { cls: "tpt-cc-muted" }, " → "),
          h("code", { cls: "tpt-cc-diff-after" }, smp.after)
        );
        box.appendChild(line);
      }
      return box;
    }
    if (item.category === "missing_triage_frontmatter" && prev.addSummary) {
      const box = h("div", { cls: "tpt-cc-handyman-diff" });
      const diffLine = h("div", { cls: "tpt-cc-handyman-diff-line" });
      diffLine.appendChild(h("code", { cls: "tpt-cc-diff-after" }, prev.addSummary));
      box.append(
        h("span", { cls: "tpt-cc-handyman-diff-kicker" }, "DRY-RUN LEDGER BACKFILL"),
        diffLine
      );
      return box;
    }
    if (item.category === "palette_drift" && Array.isArray(prev.driftedSlots) && prev.driftedSlots.length > 0) {
      const box = h("div", { cls: "tpt-cc-handyman-diff" });
      box.appendChild(h("span", { cls: "tpt-cc-handyman-diff-kicker" }, `DRIFTED SLOTS (${prev.driftedSlots.join(", ")})`));
      const ribRow = h("div", { cls: "tpt-cc-handyman-diff-line" });
      ribRow.append(h("span", { cls: "tpt-cc-muted" }, "Canonical target: "), renderSlotRibbonEl(api.resolveTaxonomy().slots, null, { compact: true }));
      box.appendChild(ribRow);
      return box;
    }
    if (prev.detail) {
      const box = h("div", { cls: "tpt-cc-handyman-diff is-subtle" });
      box.appendChild(h("span", { cls: "tpt-cc-muted" }, prev.detail));
      return box;
    }
    return null;
  }

  function renderHandymanWorkbenchOverlay(root) {
    if (!handymanModalState) return;
    const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
    const caps = team.info && team.info.caps
      ? team.info.caps
      : api.inspectZoteroLibraryCapabilities
      ? api.inspectZoteroLibraryCapabilities(libID)
      : { canWriteNotes: true, canWriteFiles: true, isGroup: false, libraryName: "My Library" };
    const audit = handymanAudit;
    if (audit) syncHandymanModalDefaults(audit);

    const guide = CommandCenterCore.COMMAND_CENTER_TAB_GUIDES.handyman;
    const showMottos = api.getHandymanShowMottos ? api.getHandymanShowMottos() : true;
    const mIdx = api.getHandymanMottoIndex ? api.getHandymanMottoIndex() : 0;
    const mottoText = CommandCenterCore.getHandymanMotto(mIdx);

    const overlay = h("div", { cls: "tpt-cc-overlay" });
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) {
        handymanModalState = null;
        render();
      }
    });

    const modal = h("div", { cls: "tpt-cc-overlay-card is-handyman-modal" });

    // 0. Top Header Row (Canonical Modal .aa-uhead)
    const hmBadges = [];
    if (audit) {
      hmBadges.push(
        h(
          "span",
          { cls: audit.repairCount > 0 ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge tpt-cc-badge-ok" },
          audit.repairCount > 0 ? `⚠️ ${audit.repairCount} repair${audit.repairCount === 1 ? "" : "s"}` : "✓ 0 repairs"
        )
      );
      if (audit.cleanupCount > 0) {
        hmBadges.push(h("span", { cls: "tpt-cc-badge" }, `🧹 ${audit.cleanupCount} superseded (${audit.reclaimLabel})`));
      }
      if (audit.infoCount > 0) {
        hmBadges.push(h("span", { cls: "tpt-cc-badge" }, `🛡️ ${audit.infoCount} protected`));
      }
    }
    const head = buildZccModalUnifiedHeader({
      bentoSrc: "chrome://taxonomy-triage/content/icons/logo-handyman.svg",
      title: guide.title,
      subtitle: "Dry-run Zotero URI repair, summary ledger backfill, palette drift alignment & duplicate cleanup",
      badges: hmBadges,
      sourcePluginName: "Handyman's Workbench (Zotero)",
      getContext: () => ({
        modal: "handyman-workbench",
        activeTab: "Handyman",
        handymanTotal: audit ? (audit.totalCount || 0) : 0,
        activeIssue: handymanModalState && handymanModalState.selectedCategory ? `Handyman category: ${handymanModalState.selectedCategory}` : "",
      }),
      guideTitle: "Open visual overview & safety notes for Handyman's Workbench",
      onGuide: () => {
        activeGuideTabId = "handyman";
        render();
      },
      onSeal: () => {
        handymanModalState = null;
        activeTab = "cockpit";
        render();
      },
      onClose: () => {
        handymanModalState = null;
        render();
      },
    });
    modal.appendChild(head);

    const mBody = h("div", { cls: "tpt-cc-handyman-modal-body" });

    // 1. Warm Amber Handyman Bento Header Banner
    const banner = h("div", { cls: "tpt-cc-page-banner tpt-cc-handyman-banner" });
    banner.style.setProperty("--tpt-cc-banner-accent", guide.accent || "#f59e0b");
    const svgBox = h("div", { cls: "tpt-cc-page-banner-graphic" });
    appendSvgNodeSafely(
      svgBox,
      CommandCenterCore.renderTabBentoBannerSVG("handyman", { theme: getUiTheme(), variant: "banner" })
    );
    banner.appendChild(svgBox);

    const copy = h("div", { cls: "tpt-cc-page-banner-copy" });
    const topRow = h("div", { cls: "tpt-cc-title-line" });
    topRow.appendChild(h("span", { cls: "tpt-cc-page-banner-kicker" }, guide.kicker));
    copy.appendChild(topRow);

    if (showMottos) {
      const mottoBar = h("div", { cls: "tpt-cc-handyman-motto-bar" });
      mottoBar.appendChild(h("span", { cls: "tpt-cc-handyman-motto" }, `“${mottoText}”`));
      const rotBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Rotate workshop motto" }, "↻");
      rotBtn.addEventListener("click", () => {
        api.setHandymanMottoIndex?.(mIdx + 1);
        render();
      });
      const hideBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Hide workshop mottos" }, "×");
      hideBtn.addEventListener("click", () => {
        api.setHandymanShowMottos?.(false);
        render();
      });
      mottoBar.append(rotBtn, hideBtn);
      copy.appendChild(mottoBar);
    } else {
      copy.appendChild(h("div", { cls: "tpt-cc-page-banner-desc" }, guide.summary));
    }
    banner.appendChild(copy);

    const rightActs = h("div", { cls: "tpt-cc-page-banner-actions tpt-cc-btn-row" });
    const sweepBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta", disabled: handymanBusy ? "true" : null },
      handymanBusy ? "Sweeping…" : "↻ Re-Sweep"
    );
    sweepBtn.addEventListener("click", () => runHandymanModalSweep({ silent: false }));
    rightActs.append(sweepBtn);
    banner.appendChild(rightActs);
    mBody.appendChild(banner);

    // 2. Emerald Safety Guarantee Banner
    const safety = h("div", { cls: "tpt-cc-callout tpt-cc-snapshot-safety" });
    safety.append(
      h("strong", {}, "Dry-Run Safety Guarantee: "),
      h("span", {}, "Every repair previews exact before/after changes before writing. Handyman NEVER deletes parent PDFs or manual annotations.")
    );
    if (!caps.canWriteNotes) {
      safety.appendChild(h("span", { cls: "tpt-cc-muted" }, ` · Active library (${caps.libraryName || "Group"}) is read-only — write repairs are locked.`));
    } else if (audit && audit.scanMeta) {
      safety.appendChild(
        h("span", { cls: "tpt-cc-muted" }, ` · Scanned ${audit.scanMeta.scannedNotesCount} note(s) & ${audit.scanMeta.scannedAssetsCount} asset(s).`)
      );
    }
    mBody.appendChild(safety);

    // 3. Split Body: Left Category Rail | Right Inspector
    if (handymanBusy && !audit) {
      const loadEl = h("div", { cls: "tpt-cc-empty tpt-cc-handyman-loading" });
      loadEl.appendChild(h("strong", {}, "Sweeping Zotero library notes, Visual Boards & suite palettes…"));
      mBody.appendChild(loadEl);
    } else if (!audit) {
      const emp = h("div", { cls: "tpt-cc-empty tpt-cc-handyman-loading" });
      emp.appendChild(h("div", {}, "Run a library sweep to inspect diagnostics, broken URIs, palette drift, and superseded outputs."));
      const goBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta tpt-cc-mt-12" }, "Run Suite Diagnostic Sweep");
      goBtn.addEventListener("click", () => runHandymanModalSweep({ silent: false }));
      emp.appendChild(goBtn);
      mBody.appendChild(emp);
    } else {
      const split = h("div", { cls: "tpt-cc-handyman-split" });
      const rail = h("div", { cls: "tpt-cc-handyman-rail" });
      const cats = CommandCenterCore.HANDYMAN_CATEGORIES || [];
      const cleanCatsCount = cats.filter((c) => (audit.byCategory?.[c.id] || []).length === 0).length;
      const zGuideHm = getZGuide();
      if (zGuideHm && typeof zGuideHm.renderZoteroSemicircularGaugeSvg === "function") {
        const gaugeWrap = h("div", { cls: "tpt-cc-handyman-gauge-card" });
        const gaugeSvg = zGuideHm.renderZoteroSemicircularGaugeSvg({
          value: cleanCatsCount,
          max: Math.max(1, cats.length),
          theme: getUiTheme(),
          accentHex: audit.repairCount > 0 ? "#f59e0b" : "#10b981",
          displayValue: `${cleanCatsCount}/${cats.length}`,
          subLabel: `CLEAN / ${cats.length}`,
          width: 176,
          height: 102,
        });
        appendSvgNodeSafely(gaugeWrap, gaugeSvg);
        rail.appendChild(gaugeWrap);
      }
      const renderRailSec = (heading, catList) => {
        rail.appendChild(h("div", { cls: "tpt-cc-chart-tabs-kicker tpt-cc-handyman-rail-kicker" }, heading));
        for (const cat of catList) {
          const list = audit.byCategory?.[cat.id] || [];
          const isSel = handymanModalState.selectedCategory === cat.id;
          const btn = h("button", {
            type: "button",
            cls: `tpt-cc-handyman-cat-btn${isSel ? " is-selected" : ""}${list.length === 0 ? " is-clean" : ""}`,
          });
          const top = h("div", { cls: "tpt-cc-handyman-cat-top" });
          top.append(
            h("span", { cls: "tpt-cc-handyman-cat-label" }, `${cat.icon} ${cat.zoteroTitle}`),
            h(
              "span",
              { cls: list.length === 0 ? "tpt-cc-badge tpt-cc-badge-ok" : cat.tier === "repair" ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge" },
              list.length === 0 ? "✓" : String(list.length)
            )
          );
          btn.appendChild(top);
          if (cat.id === "superseded_clutter" && list.length > 0 && audit.reclaimLabel) {
            btn.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-handyman-cat-sub" }, `${audit.reclaimLabel} reclaimable`));
          }
          btn.addEventListener("click", () => {
            handymanModalState.selectedCategory = cat.id;
            handymanModalState.searchQuery = "";
            render();
          });
          rail.appendChild(btn);
        }
      };
      renderRailSec("NEEDS REPAIR", cats.filter((c) => c.tier === "repair"));
      renderRailSec("HOUSEKEEPING & INFO", cats.filter((c) => c.tier !== "repair"));
      split.appendChild(rail);

      const inspector = h("div", { cls: "tpt-cc-handyman-inspector" });
      const activeCat = cats.find((c) => c.id === handymanModalState.selectedCategory) || cats[0];
      const allItems = audit.byCategory?.[activeCat.id] || [];
      const q = String(handymanModalState.searchQuery || "").trim().toLowerCase();
      const filteredItems = q
        ? allItems.filter(
            (it) =>
              String(it.targetLabel || "").toLowerCase().includes(q) ||
              String(it.message || "").toLowerCase().includes(q)
          )
        : allItems;

      const isSelectable =
        activeCat.id === "broken_zotero_uri" ||
        activeCat.id === "missing_triage_frontmatter" ||
        activeCat.id === "superseded_clutter";
      const checkedInCat = filteredItems.filter((it) => handymanModalState.checkedIds.has(String(it.id)));

      const iHead = h("div", { cls: "tpt-cc-handyman-insp-head" });
      iHead.append(
        h("div", { cls: "tpt-cc-snapshot-diff-title" }, `${activeCat.icon} ${activeCat.zoteroTitle} (${allItems.length})`),
        h("div", { cls: "tpt-cc-muted" }, activeCat.desc)
      );
      inspector.appendChild(iHead);

      const actBar = h("div", { cls: "tpt-cc-handyman-actbar" });
      if (allItems.length > 0) {
        const sInput = h("input", {
          type: "search",
          cls: "tpt-cc-search-input tpt-cc-handyman-search",
          placeholder: `Filter ${allItems.length} item(s)…`,
          value: handymanModalState.searchQuery,
        });
        sInput.addEventListener("input", () => {
          handymanModalState.searchQuery = sInput.value;
          render();
          const again = root.querySelector(".tpt-cc-handyman-search");
          if (again) {
            again.focus();
            again.setSelectionRange(handymanModalState.searchQuery.length, handymanModalState.searchQuery.length);
          }
        });
        actBar.appendChild(sInput);
      }

      const actBtns = h("div", { cls: "tpt-cc-btn-row" });
      if (isSelectable && filteredItems.length > 0) {
        const allChecked = checkedInCat.length === filteredItems.length;
        const togBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, allChecked ? "Clear Checks" : `Select All (${filteredItems.length})`);
        togBtn.addEventListener("click", () => {
          if (allChecked) {
            for (const it of filteredItems) handymanModalState.checkedIds.delete(String(it.id));
          } else {
            for (const it of filteredItems) handymanModalState.checkedIds.add(String(it.id));
          }
          render();
        });
        actBtns.appendChild(togBtn);
      }

      if (activeCat.id === "live_sync_health") {
        const needsLocalApi = allItems.some((it) => it.repairAction === "enable_zotero_local_api");
        if (needsLocalApi) {
          const enBtn = h(
            "button",
            { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta", disabled: handymanBusy ? "true" : null },
            "🔧 Enable Zotero Local API"
          );
          enBtn.addEventListener("click", async () => {
            try {
              const zHost = window.opener?.Zotero || window.Zotero || null;
              const zPort = Number(zHost?.Prefs?.get?.("httpServer.port")) || Number(zHost?.Server?.port) || 23119;
              if (zHost?.Prefs?.set) {
                try { zHost.Prefs.set("httpServer.localAPI.enabled", true); } catch (_) { zHost.Prefs.set("httpServer.localAPI.enabled", true, true); }
              }
              showStatus(`✓ Enabled Zotero Local HTTP API (localhost:${zPort}). Restart Zotero once if Obsidian does not connect immediately.`);
              await runHandymanModalSweep({ silent: true });
            } catch (e) {
              showStatus(`Could not enable Local API: ${e.message}`, true);
            }
          });
          actBtns.appendChild(enBtn);
        }
        const brBtn = h(
          "button",
          { type: "button", cls: needsLocalApi ? "tpt-cc-mini-btn" : "tpt-cc-mini-btn tpt-cc-btn-cta" },
          "⇄ Open Sync Bridge"
        );
        brBtn.addEventListener("click", () => {
          handymanModalState = null;
          openSyncBridgeDialog();
        });
        actBtns.appendChild(brBtn);
      } else if (activeCat.id === "broken_zotero_uri" && allItems.length > 0) {
        const repChecked = checkedInCat.filter((it) => it.preview?.autoRepairable !== false);
        const uBtn = h(
          "button",
          { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta", disabled: handymanBusy || !caps.canWriteNotes || repChecked.length === 0 ? "true" : null },
          `🔧 Repair Checked URIs (${repChecked.length})`
        );
        uBtn.addEventListener("click", async () => {
          handymanBusy = true;
          render();
          try {
            const res = await api.repairBrokenZoteroNoteUris(libID, repChecked);
            showStatus(`🔧 Repaired ${res.fixedLinks} zotero:// URI(s) across ${res.fixedNotes} note(s).`);
            handymanBusy = false;
            await runHandymanModalSweep({ silent: true });
          } catch (e) {
            showStatus(`URI repair failed: ${e.message}`, true);
            handymanBusy = false;
            render();
          }
        });
        actBtns.appendChild(uBtn);
      } else if (activeCat.id === "missing_triage_frontmatter" && allItems.length > 0) {
        const bBtn = h(
          "button",
          { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta", disabled: handymanBusy || !caps.canWriteNotes || checkedInCat.length === 0 ? "true" : null },
          `🔧 Backfill Checked Ledgers (${checkedInCat.length})`
        );
        bBtn.addEventListener("click", async () => {
          handymanBusy = true;
          render();
          try {
            const res = await api.backfillZoteroSummaryLedgers(libID, checkedInCat);
            await refreshData({ rescanLibrary: true });
            showStatus(`🔧 Backfilled tpt-run-v1 ledger metadata on ${res.updatedCount} legacy #ai-summary note(s).`);
            handymanBusy = false;
            await runHandymanModalSweep({ silent: true });
          } catch (e) {
            showStatus(`Backfill failed: ${e.message}`, true);
            handymanBusy = false;
            render();
          }
        });
        actBtns.appendChild(bBtn);
      } else if (activeCat.id === "palette_drift" && allItems.length > 0) {
        const pBtn = h(
          "button",
          { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta", disabled: handymanBusy ? "true" : null },
          `🔧 Broadcast Canonical Palette (${allItems.length})`
        );
        pBtn.addEventListener("click", async () => {
          const n = api.broadcastPaletteToSuite(api.resolveTaxonomy().slots);
          showStatus(`🔧 Broadcast canonical 9-slot palette to ${n} Zotero suite plugin(s).`);
          await runHandymanModalSweep({ silent: true });
        });
        actBtns.appendChild(pBtn);
      } else if (activeCat.id === "superseded_clutter" && allItems.length > 0) {
        const checkedBytes = checkedInCat.reduce((acc, it) => acc + (Number(it.sizeBytes) || 0), 0);
        const checkedSizeStr = CommandCenterCore.formatBytesHuman(checkedBytes);
        const resolveCheckedAssets = () => {
          const byId = new Map((researchAssets || []).map((a) => [String(a.id), a]));
          const byItemId = new Map((researchAssets || []).map((a) => [String(a.itemID || ""), a]));
          return checkedInCat
            .map((it) => byId.get(String(it.assetId || "")) || byItemId.get(String(it.itemID || "")))
            .filter(Boolean);
        };
        const tBtn = h(
          "button",
          { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger", disabled: handymanBusy || !caps.canWriteFiles || checkedInCat.length === 0 ? "true" : null },
          `🗑️ Trash Checked (${checkedInCat.length} · ${checkedSizeStr})`
        );
        tBtn.addEventListener("click", async () => {
          const targetAssets = resolveCheckedAssets();
          if (!targetAssets.length) return;
          handymanBusy = true;
          render();
          try {
            const res = await api.trashZoteroResearchAssets(targetAssets);
            showStatus(`🗑️ Moved ${res.trashedCount || targetAssets.length} superseded output(s) to Zotero Trash.`);
            await refreshData({ rescanLibrary: true });
            handymanBusy = false;
            await runHandymanModalSweep({ silent: true });
          } catch (e) {
            showStatus(`Trash failed: ${e.message}`, true);
            handymanBusy = false;
            render();
          }
        });
        const jBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Open in Assets →");
        jBtn.addEventListener("click", () => {
          assetOnlySuperseded = true;
          handymanModalState = null;
          activeTab = "assets";
          render();
        });
        actBtns.append(tBtn, jBtn);
      } else if (activeCat.id === "objective_drift" && allItems.length > 0) {
        const oBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Open Drifted Objectives →");
        oBtn.addEventListener("click", () => {
          objFilter = "drifted";
          handymanModalState = null;
          activeTab = "objectives";
          render();
        });
        actBtns.appendChild(oBtn);
      }

      actBar.appendChild(actBtns);
      inspector.appendChild(actBar);

      const listWrap = h("div", { cls: "tpt-cc-handyman-list-full" });
      if (!allItems.length) {
        const okCallout = h("div", { cls: "tpt-cc-callout tpt-cc-callout-ok" });
        okCallout.appendChild(h("strong", {}, "✓ Plumb & Square: "));
        okCallout.appendChild(document.createTextNode(`0 items flagged in ${activeCat.zoteroTitle}.`));
        listWrap.appendChild(okCallout);
      } else if (!filteredItems.length) {
        listWrap.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-transfer-empty" }, "No items match your search filter."));
      } else {
        for (const item of filteredItems.slice(0, 500)) {
          const row = h("div", { cls: "tpt-cc-handyman-row" });
          const topLine = h("div", { cls: "tpt-cc-handyman-row-top" });
          if (isSelectable) {
            const cb = h("input", { type: "checkbox", checked: handymanModalState.checkedIds.has(String(item.id)) ? "true" : null });
            cb.addEventListener("change", () => {
              if (cb.checked) handymanModalState.checkedIds.add(String(item.id));
              else handymanModalState.checkedIds.delete(String(item.id));
              render();
            });
            topLine.appendChild(cb);
          }
          const labelText = String(item.targetLabel || item.targetId || "Unnamed item");
          if (item.itemID) {
            const openLink = h("button", { type: "button", cls: "tpt-cc-link-btn tpt-cc-handyman-item-title" }, labelText);
            openLink.addEventListener("click", () => api.openZoteroAsset(item.itemID));
            topLine.appendChild(openLink);
          } else {
            topLine.appendChild(h("span", { cls: "tpt-cc-handyman-item-title" }, labelText));
          }
          if (item.sizeLabel) {
            topLine.appendChild(h("span", { cls: "tpt-cc-badge" }, item.sizeLabel));
          }
          row.appendChild(topLine);
          const detailMsg = String(item.message || "").startsWith(`${labelText}: `)
            ? String(item.message || "").slice(labelText.length + 2)
            : String(item.message || "");
          const suppressDuplicateSub =
            item.category === "superseded_clutter" && item.preview?.detail && String(item.preview.detail).startsWith("Superseded by ");
          if (detailMsg && !suppressDuplicateSub) {
            row.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-handyman-row-msg" }, detailMsg));
          }
          if (!(item.preview?.detail && item.preview.detail === detailMsg)) {
            const diffEl = renderHandymanDryRunBox(item);
            if (diffEl) row.appendChild(diffEl);
          }
          listWrap.appendChild(row);
        }
      }
      inspector.appendChild(listWrap);
      split.appendChild(inspector);
      mBody.appendChild(split);
    }

    // 4. Footer
    const footer = h("div", { cls: "tpt-cc-snapshot-footer" });
    const leftF = h("div", { cls: "tpt-cc-btn-row" });
    const copyBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", disabled: !audit ? "true" : null }, "📋 Copy Diagnostic Report (.md)");
    copyBtn.addEventListener("click", () => {
      const md = CommandCenterCore.buildHandymanDiagnosticReportMD(audit, {
        workspaceName: caps.libraryName || "Zotero Library",
        platform: "Zotero",
      });
      copyToClipboard(md);
      showStatus("📋 Copied Handyman Diagnostic Report (.md) to clipboard.");
    });
    leftF.appendChild(copyBtn);
    if (!showMottos) {
      const showBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Show Mottos");
      showBtn.addEventListener("click", () => {
        api.setHandymanShowMottos?.(true);
        render();
      });
      leftF.appendChild(showBtn);
    }
    const closeFootBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Close");
    closeFootBtn.addEventListener("click", () => {
      handymanModalState = null;
      render();
    });
    footer.append(leftF, closeFootBtn);
    mBody.appendChild(footer);

    modal.appendChild(mBody);
    overlay.appendChild(modal);
    root.appendChild(overlay);
  }

  function renderHandymanWorkbench(container, driftInfo) {
    const activeProfiles = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles()).filter((p) => !p.archived);
    const driftedObjs = activeProfiles.filter((p) => CommandCenterCore.isObjectiveDrifted(p)).length;
    const pill = CommandCenterCore.computeHandymanPassiveBadge({
      audit: handymanAudit,
      driftInfo,
      assets: researchAssets || [],
      objectiveDriftCount: driftedObjs,
    });
    const strip = h("div", { cls: "tpt-cc-handyman-strip tpt-cc-mt-12" });
    const left = h("div", { cls: "tpt-cc-handyman-strip-left" });
    const topLine = h("div", { cls: "tpt-cc-title-line" });
    topLine.append(
      h("span", { cls: "tpt-cc-item-name" }, "🔧 Handyman's Workbench"),
      h(
        "span",
        { cls: pill.tone === "warn" ? "tpt-cc-badge tpt-cc-badge-warn" : pill.tone === "ok" ? "tpt-cc-badge tpt-cc-badge-ok" : "tpt-cc-badge" },
        pill.shortStatus
      )
    );
    left.appendChild(topLine);
    const showMottos = api.getHandymanShowMottos ? api.getHandymanShowMottos() : true;
    if (showMottos) {
      const mIdx = api.getHandymanMottoIndex ? api.getHandymanMottoIndex() : 0;
      left.appendChild(
        h("div", { cls: "tpt-cc-handyman-motto" }, `“${CommandCenterCore.getHandymanMotto(mIdx)}” — Also pinned in the top bar for 1-click access from any tab.`)
      );
    } else {
      left.appendChild(
        h("div", { cls: "tpt-cc-muted" }, "Dry-run diagnostics, safe 1-click repairs & duplicate cleanup — also pinned in the top bar.")
      );
    }
    const openBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-handyman" }, "🔧 Open Handyman's Workbench…");
    openBtn.addEventListener("click", () => openHandymanWorkbench({ autoSweep: true }));
    strip.append(left, h("div", { cls: "tpt-cc-btn-row" }, openBtn));
    container.appendChild(strip);
  }

  // ── 👥 TEAM & IRR (Shared Zotero Group Libraries · Pillar 3) ───────────────

  const team = {
    info: null, // { libraryID, collectionID, collectionName, caps }
    pin: null, // getGroupStandardStatus result
    codings: [], // harvested + imported per-coder codings
    importedFiles: [],
    units: [],
    irr: null,
    harvestNote: "",
    adjudications: [],
    drafts: {}, // unitId -> { slot, rationale }
    busy: false,
    theme: "dark",
    loadedFor: null,
  };

  async function refreshTeamContext({ force = false } = {}) {
    try {
      const info = api.getSelectedCollectionInfo();
      const key = `${info.libraryID}`;
      team.info = info;
      if (force || team.loadedFor !== key) {
        team.adjudications = api.getAdjudicationLog(info.libraryID) || [];
        team.loadedFor = key;
      }
      team.pin = await api.getGroupStandardStatus(info.libraryID);
    } catch (e) {
      io?.Zotero?.logError?.(e);
    }
  }

  function recomputeTeamIrr() {
    const tax = api.resolveTaxonomy();
    const harvest = CommandCenterCore.buildCodedUnitsFromCodings(team.codings, { taxonomy: { slots: tax.slots } });
    team.units = harvest.units;
    team.irr = CommandCenterCore.computeInterRaterReliability(team.units);
    team.harvestNote = `${team.codings.length} coded highlight(s) · ${harvest.multiCoderUnits} shared unit(s) · ${harvest.singletonUnits} single-coder unit(s)${harvest.skipped ? ` · ${harvest.skipped} skipped (no coder tag or slot)` : ""}`;
  }

  function renderTeamIrrPanel(container) {
    const card = h("div", { cls: "tpt-cc-card tpt-cc-team-card" });
    const head = h("div", { cls: "tpt-cc-team-head" });
    head.appendChild(h("h3", { cls: "tpt-cc-card-title" }, "👥 Team & IRR · Shared Zotero Group"));
    container.appendChild(card);
    card.appendChild(head);

    if (!team.info) {
      if (!team._loadAttempted) {
        team._loadAttempted = true;
        card.appendChild(h("div", { cls: "tpt-cc-muted" }, "Loading library capabilities…"));
        refreshTeamContext().then(() => {
          if (team.info) render();
        });
      } else {
        card.appendChild(h("div", { cls: "tpt-cc-muted" }, "Library capability details unavailable for this view."));
      }
      return;
    }
    const caps = team.info.caps;
    const pills = h("div", { cls: "tpt-cc-btn-row tpt-cc-team-pills" });
    const capCls = caps.mode === "group_readonly" || caps.mode === "library_readonly" ? "is-outdated" : caps.mode === "group_notes_only" ? "is-warn" : "is-ok";
    const capPill = h("span", { cls: `tpt-cc-cell-pill ${capCls}`, title: caps.advisoryText }, `👥 ${caps.badgeLabel} · ${caps.libraryName}`);
    pills.appendChild(capPill);

    const coderId = api.getCoderId();
    const coderBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-cell-pill is-ok", title: "Your coder identity in shared groups (click to change)" },
      `#coder-${coderId}${api.hasExplicitCoderId() ? "" : " (derived)"} ✎`
    );
    coderBtn.addEventListener("click", () => {
      const input = { value: coderId };
      const ok = io.Services.prompt.prompt(window, "Coder Identity", "2 to 12 letters or digits (for example, your initials):", input, null, { value: false });
      if (!ok) return;
      const next = api.setCoderId(input.value);
      showStatus(next ? `👥 Coder identity set to #coder-${next}.` : "Coder ID must be 2 to 12 letters or digits.", !next);
    });
    pills.appendChild(coderBtn);

    const pin = team.pin;
    if (pin && pin.hasStandard && pin.inSync) {
      pills.appendChild(h("span", { cls: "tpt-cc-cell-pill is-ok", title: pin.summary }, `📌 Lab Standard v${pin.version} ✓`));
    } else if (pin && pin.hasStandard) {
      const syncBtn = h("button", { type: "button", cls: "tpt-cc-cell-pill is-outdated", title: pin.summary }, `🔄 Sync Lab Standard v${pin.version}`);
      syncBtn.addEventListener("click", async () => {
        const res = await api.syncFromGroupStandard(team.info.libraryID);
        await refreshTeamContext();
        showStatus(res.synced ? `📌 Synced Lab Standard v${res.version} (${res.packName}). A snapshot was saved first.` : res.reason, !res.synced);
      });
      pills.appendChild(syncBtn);
    } else {
      pills.appendChild(h("span", { cls: "tpt-cc-muted" }, caps.isGroup ? "No pinned lab standard yet" : ""));
    }
    if (caps.canWriteNotes) {
      const pinBtn = h(
        "button",
        { type: "button", cls: "tpt-cc-mini-btn", title: "Create/update the #group-methodology-pin note with the active 9-color palette + objectives" },
        "📌 Pin Pack as Group Standard"
      );
      pinBtn.addEventListener("click", async () => {
        try {
          const res = await api.pinPackAsGroupStandard({ libraryID: team.info.libraryID, win: window });
          await refreshTeamContext();
          showStatus(`📌 ${res.created ? "Pinned" : "Updated"} Lab Standard v${res.version} in ${caps.libraryName}.`);
        } catch (e) {
          showStatus(e.message || String(e), true);
        }
      });
      pills.appendChild(pinBtn);
    }
    card.appendChild(pills);
    card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, caps.advisoryText));

    // Harvest controls
    const acts = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-8" });
    const scanBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta", disabled: team.busy ? "true" : null },
      team.info.collectionName ? `🔍 Scan “${team.info.collectionName}” for Multi-Coder IRR` : "🔍 Scan Library for Multi-Coder IRR"
    );
    scanBtn.addEventListener("click", async () => {
      team.busy = true;
      render();
      try {
        await refreshTeamContext();
        const res = await api.scanGroupCollectionForIRR({ libraryID: team.info.libraryID, collectionID: team.info.collectionID });
        const imported = team.codings.filter((c) => c._imported);
        team.codings = imported.concat(res.codings || []);
        recomputeTeamIrr();
        showStatus(`🔍 Scanned ${res.scannedPdfs} PDF(s): ${team.harvestNote}.`);
      } catch (e) {
        showStatus(e.message || String(e), true);
      } finally {
        team.busy = false;
        render();
      }
    });
    const impBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "📥 Import Coder Bundles (.json / .qdpx)");
    impBtn.addEventListener("click", async () => {
      const res = await api.loadIrrCodingFilesViaPicker(window);
      if (!res.files.length && !(res.errors || []).length) return;
      for (const c of res.codings) team.codings.push(Object.assign({ _imported: true }, c));
      for (const u of res.units) {
        for (const [cid, slot] of Object.entries(u.ratings || {})) team.codings.push({ _imported: true, coderId: cid, slot, sourceKey: u.sourceKey || "", page: u.page || "", quote: u.quote || "" });
      }
      team.importedFiles.push(...res.files);
      recomputeTeamIrr();
      showStatus(`📥 Imported ${res.files.length} bundle(s): ${team.harvestNote}.${(res.errors || []).length ? ` Errors: ${res.errors.join("; ")}` : ""}`, (res.errors || []).length > 0);
    });
    const expBtn = h("button", { type: "button", cls: "tpt-cc-btn", title: "Share your own coded highlights with teammates who are not in this Zotero group" }, "⬆️ Export My Coding Bundle (.json)");
    expBtn.addEventListener("click", async () => {
      const mine = team.codings.filter((c) => c.coderId === coderId);
      if (!mine.length) {
        showStatus(`No codings stamped #coder-${coderId} found yet. Run Scan first.`, true);
        return;
      }
      const bundle = CommandCenterCore.buildIrrCodingBundle({ coderId, codings: mine, studyName: team.info.collectionName || caps.libraryName });
      const path = await api.saveTextFileViaPicker(window, `IRR Coding Bundle — ${coderId.toUpperCase()}.json`, JSON.stringify(bundle, null, 2), {
        title: "Save coding bundle",
        filterLabel: "JSON (*.json)",
        filterMask: "*.json",
      });
      if (path) showStatus(`⬆️ Saved ${bundle.codings.length} coding(s) to ${path}`);
    });
    const clrBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Reset");
    clrBtn.addEventListener("click", () => {
      team.codings = [];
      team.importedFiles = [];
      team.units = [];
      team.irr = null;
      render();
    });
    acts.append(scanBtn, impBtn, expBtn, clrBtn);
    card.appendChild(acts);

    if (!team.irr) {
      card.appendChild(
        h(
          "div",
          { cls: "tpt-cc-muted tpt-cc-mt-8" },
          "Each teammate triages the same shared PDFs with their own coder ID. Scan harvests overlapping #coder-* highlights and computes Cohen's κ (2 coders) or Fleiss' κ (3+ coders)."
        )
      );
      return;
    }
    renderTeamIrrResults(card);
  }

  function renderTeamIrrResults(card) {
    const irr = team.irr;
    const tax = api.resolveTaxonomy();
    const slots = CommandCenterCore.normalizePaletteSlots(tax.slots);
    const prog = CommandCenterCore.summarizeAdjudicationProgress(team.units, team.adjudications);
    card.appendChild(h("div", { cls: "tpt-cc-item-desc tpt-cc-mt-8" }, team.harvestNote));

    const kpis = h("div", { cls: "tpt-cc-team-kpis" });
    const kCls = irr.kappa == null ? "is-disabled" : irr.kappa >= 0.61 ? "is-ok" : irr.kappa >= 0.41 ? "is-warn" : "is-outdated";
    kpis.appendChild(h("span", { cls: `tpt-cc-team-kpi ${kCls}` }, irr.kappa == null ? "κ n/a" : `${irr.methodLabel} = ${irr.kappa.toFixed(3)}`));
    kpis.appendChild(h("span", { cls: "tpt-cc-team-kpi" }, irr.label));
    kpis.appendChild(h("span", { cls: "tpt-cc-team-kpi" }, `Agreement ${irr.percentAgreement == null ? "n/a" : irr.percentAgreement.toFixed(1) + "%"}`));
    kpis.appendChild(h("span", { cls: "tpt-cc-team-kpi" }, `${irr.N_coders} coders · ${irr.N_units} units`));
    if (irr.P_o != null) kpis.appendChild(h("span", { cls: "tpt-cc-team-kpi" }, `Pₒ ${irr.P_o.toFixed(3)} · Pₑ ${irr.P_e.toFixed(3)}`));
    kpis.appendChild(h("span", { cls: "tpt-cc-team-kpi" }, `Adjudicated ${prog.resolvedCount}/${prog.totalDisagreements}`));
    card.appendChild(kpis);
    if (irr.method === "none") {
      card.appendChild(h("div", { cls: "tpt-cc-muted" }, "At least two coders must code the same passages before κ can be computed."));
      return;
    }

    // Per-slot κ bars
    const bars = h("div", { cls: "tpt-cc-team-bars" });
    for (const ps of irr.perSlot) {
      const s = slots.find((x) => x.num === String(ps.slot)) || slots[0];
      const row = h("div", { cls: "tpt-cc-team-bar-row" });
      const lbl = h("span", { cls: "tpt-cc-team-bar-label" });
      lbl.appendChild(makeDotEl(s.hex));
      lbl.appendChild(h("span", {}, ` ${s.num} · ${s.name}`));
      const track = h("span", { cls: "tpt-cc-team-bar-track" });
      const fill = h("span", { cls: "tpt-cc-team-bar-fill" });
      const kv = ps.kappa == null ? 0 : Math.max(0, Math.min(1, ps.kappa));
      fill.style.width = `${(kv * 100).toFixed(1)}%`;
      fill.style.background = ps.kappa == null ? "transparent" : ps.kappa >= 0.61 ? "var(--cc-green)" : ps.kappa >= 0.41 ? "var(--cc-amber)" : "var(--cc-red)";
      track.appendChild(fill);
      row.append(lbl, track, h("span", { cls: "tpt-cc-team-bar-val" }, ps.kappa == null ? "n/a" : ps.kappa.toFixed(2)));
      bars.appendChild(row);
    }
    card.appendChild(bars);

    // Confusion matrix SVG (DOMParser import)
    const svgTheme = team.theme;
    const svgRes = CommandCenterCore.renderIrrConfusionMatrixSVG(irr, { taxonomy: { slots: tax.slots }, theme: svgTheme });
    const svgHost = h("div", { cls: "tpt-cc-team-svg" });
    appendSvgNodeSafely(svgHost, svgRes.svg);
    const svgEl = svgHost.querySelector("svg");
    if (svgEl) {
      svgEl.setAttribute("width", "100%");
      svgEl.removeAttribute("height");
    }
    card.appendChild(svgHost);

    // Export row
    const exp = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-8" });
    const studyName = team.info.collectionName || team.info.caps.libraryName;
    const apaText = () =>
      CommandCenterCore.buildApaIrrParagraph(irr, {
        studyName,
        standardVersion: team.pin && team.pin.hasStandard ? team.pin.version : "",
        resolvedCount: prog.resolvedCount,
        totalDisagreements: prog.totalDisagreements,
        taxonomy: { slots: tax.slots },
      });
    const apaBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "📋 Copy APA 7 IRR Paragraph");
    apaBtn.addEventListener("click", () => {
      showStatus(copyToClipboard(apaText()) ? "📋 Copied APA 7 IRR Methods paragraph." : "Clipboard unavailable.", false);
    });
    const svgBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "⬇️ Export IRR Confusion Matrix (.svg)");
    svgBtn.addEventListener("click", async () => {
      const path = await api.saveTextFileViaPicker(window, svgRes.fileName, svgRes.svg, { title: "Export IRR Confusion Matrix", filterLabel: "SVG (*.svg)", filterMask: "*.svg" });
      if (path) showStatus(`⬇️ Saved ${path}`);
    });
    const themeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, svgTheme === "dark" ? "☀️ Light matrix" : "🌙 OLED matrix");
    themeBtn.addEventListener("click", () => {
      team.theme = svgTheme === "dark" ? "light" : "dark";
      render();
    });
    exp.append(apaBtn, svgBtn, themeBtn);
    if (team.info.caps.canWriteNotes && team.adjudications.length) {
      const noteBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "📝 Save Adjudication Log as Zotero Note");
      noteBtn.addEventListener("click", async () => {
        try {
          await api.saveAdjudicationLogAsZoteroNote({ libraryID: team.info.libraryID, irr, records: team.adjudications, apaParagraph: apaText(), studyName });
          showStatus("📝 Saved IRR adjudication log note (#irr-adjudication).");
        } catch (e) {
          showStatus(e.message || String(e), true);
        }
      });
      exp.appendChild(noteBtn);
    }
    card.appendChild(exp);
    card.appendChild(h("p", { cls: "tpt-cc-team-apa" }, apaText()));

    if (prog.coderAlignment.length) {
      const al = h("div", { cls: "tpt-cc-item-desc" });
      al.textContent = `Coder alignment with consensus: ${prog.coderAlignment.map((c) => `#coder-${c.coderId} ${c.pct == null ? "n/a" : c.pct.toFixed(0) + "%"} (${c.agree}/${c.n})`).join(" · ")}`;
      card.appendChild(al);
    }

    // Disagreement Adjudication Queue
    const queue = CommandCenterCore.extractDisagreementQueue(team.units, { taxonomy: { slots: tax.slots }, adjudications: team.adjudications });
    const qWrap = h("details", { cls: "tpt-cc-team-queue", open: "true" });
    qWrap.appendChild(h("summary", {}, `⚖️ Disagreement Adjudication Queue (${queue.length} open · ${prog.resolvedCount} locked)`));
    if (!queue.length) qWrap.appendChild(h("div", { cls: "tpt-cc-muted" }, prog.totalDisagreements ? "All disagreements are adjudicated." : "No disagreements."));
    for (const item of queue.slice(0, 60)) {
      const row = h("div", { cls: "tpt-cc-team-q-row" });
      row.appendChild(h("blockquote", { cls: "tpt-cc-team-quote" }, item.quote.length > 420 ? `${item.quote.slice(0, 419)}…` : item.quote));
      const meta = h("div", { cls: "tpt-cc-team-q-meta" });
      meta.appendChild(h("span", { cls: "tpt-cc-muted" }, `${item.sourceKey}${item.page ? ` · p. ${item.page}` : ""} · ${item.distinctSlots} codes`));
      for (const c of item.coders) {
        const chip = h("span", { cls: "tpt-cc-team-coder-chip", title: `${c.name} (slot ${c.slot})` });
        chip.appendChild(makeDotEl(c.hex));
        chip.appendChild(h("span", {}, ` ${c.coderId.toUpperCase()}: ${c.slot}`));
        meta.appendChild(chip);
      }
      row.appendChild(meta);
      const draft = team.drafts[item.unitId] || { slot: item.majoritySlot ? String(item.majoritySlot) : "", rationale: "" };
      team.drafts[item.unitId] = draft;
      const ctl = h("div", { cls: "tpt-cc-btn-row" });
      const sel = mountZccAvionicsSelect(null, {
        mount: false,
        compact: true,
        heading: "CONSENSUS TAXONOMY SLOT",
        value: draft.slot || "",
        options: [
          { value: "", label: "Consensus slot…" },
          ...CommandCenterCore.normalizePaletteSlots(tax.slots).map((s) => ({
            value: String(s.num),
            label: `${s.num} · ${s.name}`,
            swatchHex: s.hex,
          })),
        ],
        onChange: (v) => {
          draft.slot = v;
        },
      });
      const rat = h("input", { type: "text", cls: "tpt-cc-input tpt-cc-flex-grow", placeholder: "Consensus rationale (documented in the adjudication log)…", value: draft.rationale });
      rat.addEventListener("input", () => {
        draft.rationale = rat.value;
      });
      const lock = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "✅ Lock Consensus");
      lock.addEventListener("click", () => {
        const rec = CommandCenterCore.buildAdjudicationRecord(item, { consensusSlot: draft.slot, rationale: draft.rationale, adjudicatedBy: api.getCoderId() });
        if (!rec) {
          showStatus("Choose a consensus slot first.", true);
          return;
        }
        team.adjudications = team.adjudications.filter((r) => r.unitId !== rec.unitId).concat([rec]);
        api.saveAdjudicationLog(team.info.libraryID, team.adjudications);
        delete team.drafts[item.unitId];
        showStatus(`✅ Locked consensus slot ${rec.consensusSlot} for unit ${rec.unitId}.`);
      });
      ctl.append(sel, rat, lock);
      row.appendChild(ctl);
      qWrap.appendChild(row);
    }
    card.appendChild(qWrap);
  }

  // ── DEDICATED ANALYTICS & POSTERS TAB ────────────────────────────────────

  function renderAnalyticsTab(container, allAssets) {
    const stats =
      triageAnalytics ||
      CommandCenterCore.computeCorpusTriageStats({
        corpusItems: Array.isArray(api._lastCorpusItems) ? api._lastCorpusItems : [],
        assets: allAssets,
        objectives: api.getResearchProfiles(),
        saturation: corpusSaturation || [],
        taxonomy: api.resolveTaxonomy(),
      });
    const activeChartId = CommandCenterCore.normalizeAnalyticsChartId(activeAnalyticsChartId);
    const activeChartMeta =
      CommandCenterCore.ANALYTICS_CHARTS.find((c) => c.id === activeChartId) ||
      CommandCenterCore.ANALYTICS_CHARTS[0];
    const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
    const caps = team.info && team.info.caps ? team.info.caps : api.inspectZoteroLibraryCapabilities(libID);
    const scopeLabel = (team.info && team.info.collectionName) || caps.libraryName || "Zotero Library";
    const liveConstellation = api.getLiveConstellationContext ? api.getLiveConstellationContext(libID) : null;
    const liveIrr = team.irr || null;
    const ac = stats.authorConcentration || { totalAttributed: 0, nEff: 0, echoChamberRisk: false, uniqueAuthors: 0 };
    const ing = ensureShareCart().ingredients;
    const anyPosterStaged = Boolean(ing.includeExecutivePoster || ing.includeOledBrief);

    const deck = h("div", { cls: "tpt-cc-analytics-deck" });
    const sum = h("div", { cls: "tpt-cc-analytics-summary" });
    const sumLeft = h("div", { cls: "tpt-cc-title-line" });
    sumLeft.append(
      h("span", { cls: "tpt-cc-item-name" }, "📊 8-Chart Pure-Vector Analytics Gallery & Executive Poster"),
      h("span", { cls: "tpt-cc-badge" }, `${stats.totalPapers} paper${stats.totalPapers === 1 ? "" : "s"} · ${stats.totalPassages} passages · ${stats.totalAssets} assets (${stats.totalAssetSizeLabel})`)
    );
    if (ac.totalAttributed > 0 && ac.echoChamberRisk) {
      sumLeft.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn", title: "Author Concentration N_eff < 5.0 — inspect Chart 6" }, `N_eff ${ac.nEff.toFixed(1)} (<5)`));
    }
    if (stats.blindSpots && stats.blindSpots.length > 0 && stats.totalSlotCoded > 0) {
      sumLeft.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn", title: `Low-coverage slots: ${stats.blindSpots.join(", ")}` }, `${stats.blindSpots.length} thin slot${stats.blindSpots.length === 1 ? "" : "s"}`));
    }

    const sumBtns = h("div", { cls: "tpt-cc-btn-row" });
    const themeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Toggle OLED Dark (#05070a) / Light vector chart theme" }, analyticsTheme === "dark" ? "🌙 Dark OLED" : "☀️ Light");
    themeBtn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); analyticsTheme = analyticsTheme === "dark" ? "light" : "dark"; render(); });

    const stagePosterBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-zshare-toggle-btn${anyPosterStaged ? " is-staged is-loaded-toggle" : ""}`,
        "aria-pressed": anyPosterStaged ? "true" : "false",
        title: anyPosterStaged
          ? "Executive Poster (.pdf) and OLED Progress Brief (.html) are staged in Share Kit Cart (/05_Analytics/) — click to remove"
          : "Add Executive Poster (.pdf) and OLED Progress Brief (.html) directly to the global Share Kit Cart (/05_Analytics/)",
      },
      anyPosterStaged ? "✓ Poster & Brief in Share Kit" : "🎁 Stage Poster / Brief in Share Kit"
    );
    stagePosterBtn.addEventListener("click", () => {
      const cur = ensureShareCart();
      const nextVal = !anyPosterStaged;
      shareCart = Object.assign({}, cur, {
        ingredients: Object.assign({}, cur.ingredients, { includeExecutivePoster: nextVal, includeOledBrief: nextVal }),
      });
      showStatus(nextVal ? "🎁 Staged Executive Poster & OLED Progress Brief in Share Kit Cart." : "Removed Poster & Brief from Share Kit Cart.");
    });

    const runChartExport = async (format, label) => {
      try {
        const savedPath = await api.exportTriageAnalyticsViaPicker(window, stats, {
          format,
          theme: format === "html" ? "dark" : analyticsTheme,
          scopeName: scopeLabel,
          chartId: activeChartId,
          bucket: analyticsVelocityBucket,
          irrResult: liveIrr,
          constellation: liveConstellation,
          libraryID: libID,
          indexInLibrary: Boolean(caps.canAttachFiles),
        });
        if (savedPath) {
          const groupNote = !caps.canAttachFiles ? " (saved locally; group filesEditable is off)" : " (indexed in Research Assets)";
          showStatus(`${label}: ${savedPath}${groupNote}`);
          if (caps.canAttachFiles) await refreshData({ rescanLibrary: true });
        }
      } catch (err) {
        showStatus(`Export ${format.toUpperCase()} failed: ${err.message}`, true);
      }
    };

    const expSvgBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Export "${activeChartMeta.title}" as pure-vector .svg` }, "⬇️ Export Chart (.svg)");
    expSvgBtn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); runChartExport("svg", "⬇️ Saved vector chart SVG"); });
    const expPdfBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Export "${activeChartMeta.title}" as native vector PDF 1.4 poster` }, "📄 Export Poster (.pdf)");
    expPdfBtn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); runChartExport("pdf", "📄 Saved vector PDF poster"); });
    const expHtmlBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Export self-contained #05070a OLED Progress Brief (.html)" }, "🌐 Export OLED Progress Brief (.html)");
    expHtmlBtn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); runChartExport("html", "🌐 Saved OLED Progress Brief HTML"); });

    sumBtns.append(themeBtn, stagePosterBtn, expSvgBtn, expPdfBtn, expHtmlBtn);
    sum.append(sumLeft, sumBtns);
    deck.appendChild(sum);

    const stageBar = h("div", { cls: "tpt-cc-analytics-stage-bar" });
    stageBar.appendChild(h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "SHARE KIT /05_ANALYTICS/"));
    for (const [k, lbl] of [
      ["includeExecutivePoster", "Executive Poster (.pdf)"],
      ["includeOledBrief", "OLED Progress Brief (.html)"],
      ["includePrismaFunnel", "PRISMA Funnel (.svg)"],
    ]) {
      const isIngOn = Boolean(ing[k]);
      const pill = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-pill tpt-cc-kit-pill aa-zshare-toggle-btn${isIngOn ? " is-staged is-active is-loaded-toggle" : ""}`,
          "aria-pressed": isIngOn ? "true" : "false",
        },
        `${isIngOn ? "✓" : "🎁 +"} ${lbl}`
      );
      pill.addEventListener("click", () => {
        const cur = ensureShareCart();
        shareCart = Object.assign({}, cur, { ingredients: Object.assign({}, cur.ingredients, { [k]: !isIngOn }) });
        render();
      });
      stageBar.appendChild(pill);
    }
    const openStudioLink = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-layout-controls" }, "Open Share Studio →");
    openStudioLink.addEventListener("click", () => { activeTab = "share"; shareSubTab = "builder"; render(); });
    stageBar.appendChild(openStudioLink);
    deck.appendChild(stageBar);

    const deckBody = h("div", { cls: "tpt-cc-analytics-body" });
    const kpiGrid = h("div", { cls: "tpt-cc-kpi-grid" });
    for (const kc of [
      { label: "Papers Triaged", val: String(stats.totalPapers), sub: `🔥 T1: ${stats.tier1Count} · ⚡ T2: ${stats.tier2Count} · 💤 T3: ${stats.tier3Count}`, tone: "is-kpi-blue" },
      { label: "Verified Passages", val: String(stats.totalPassages), sub: `Avg ${stats.avgPassagesPerPaper} / paper`, tone: "is-kpi-amber" },
      { label: "Self-Audit Health", val: `${stats.auditHealthyPct}%`, sub: stats.auditCheckedCount > 0 ? `${stats.auditHealthyCount}/${stats.auditCheckedCount} healthy` : "Verbatim anchored", tone: "is-kpi-green" },
      { label: "Objective Saturation", val: `${stats.saturationPortfolio?.avgSaturationPct || 0}%`, sub: `${stats.saturationPortfolio?.saturatedCount || 0} sat · ${stats.saturationPortfolio?.growingCount || 0} growing`, tone: "is-kpi-purple" },
      { label: "Author Diversity (N_eff)", val: ac.totalAttributed > 0 ? ac.nEff.toFixed(1) : "n/a", sub: ac.totalAttributed > 0 ? (ac.echoChamberRisk ? `Echo risk (<5.0 · ${ac.uniqueAuthors} voices)` : `Healthy (${ac.uniqueAuthors} distinct voices)`) : "Add creators / @citekey metadata", tone: "is-kpi-pink" },
    ]) {
      const card = h("div", { cls: `tpt-cc-kpi-card ${kc.tone}` });
      card.append(h("div", { cls: "tpt-cc-kpi-label" }, kc.label), h("div", { cls: "tpt-cc-kpi-val" }, kc.val), h("div", { cls: "tpt-cc-kpi-sub" }, kc.sub));
      kpiGrid.appendChild(card);
    }
    deckBody.appendChild(kpiGrid);

    const galleryNav = h("div", { cls: "tpt-cc-chart-tabs-shell" });
    galleryNav.appendChild(h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "CHART VIEWS"));
    const chartPills = h("div", { cls: "tpt-cc-chart-tabs", role: "tablist" });
    for (const ch of CommandCenterCore.ANALYTICS_CHARTS) {
      const cBtn = h("button", { type: "button", cls: `tpt-cc-chart-tab${activeChartId === ch.id ? " is-active" : ""}`, title: `${ch.title} — ${ch.caption}`, role: "tab" }, ch.shortLabel);
      cBtn.addEventListener("click", () => { activeAnalyticsChartId = ch.id; api.setActiveAnalyticsChartId?.(ch.id); render(); });
      chartPills.appendChild(cBtn);
    }
    galleryNav.appendChild(chartPills);
    deckBody.appendChild(galleryNav);

    const captionBar = h("div", { cls: "tpt-cc-chart-caption-row" });
    captionBar.appendChild(h("span", { cls: "tpt-cc-muted" }, `${activeChartMeta.title} — ${activeChartMeta.caption}`));
    const rightControls = h("div", { cls: "tpt-cc-pill-group" });
    if (activeChartId === "velocity_sparkline") {
      for (const [bId, bLbl] of [["auto", "Auto"], ["daily", "Daily"], ["weekly", "Weekly"]]) {
        const isBuck = analyticsVelocityBucket === bId;
        const bBtn = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-pill${isBuck ? " is-active" : ""}`,
            "aria-pressed": isBuck ? "true" : "false",
          },
          bLbl
        );
        bBtn.addEventListener("click", () => { analyticsVelocityBucket = bId; api.setAnalyticsVelocityBucket?.(bId); render(); });
        rightControls.appendChild(bBtn);
      }
      captionBar.appendChild(rightControls);
    }
    deckBody.appendChild(captionBar);

    const renderChartForTheme = (th) =>
      CommandCenterCore.renderAnalyticsChartSVG(activeChartId, stats, {
        taxonomy: api.resolveTaxonomy(),
        theme: th || analyticsTheme,
        scopeName: scopeLabel,
        bucket: analyticsVelocityBucket,
        irrResult: liveIrr,
        constellation: liveConstellation,
      });

    const svgRes = renderChartForTheme(analyticsTheme);
    const chartBaseSlug = `cc-${activeChartId.replace(/_/g, "-")}`;
    const chartStageMeta = {
      title: `${activeChartMeta.title} (${scopeLabel})`,
      fileNameBase: chartBaseSlug,
      stageId: "l2",
      collection: "Command Center Analytics",
      getSvgForTheme: (th) => renderChartForTheme(th).svg,
    };

    const svgStage = h("div", { cls: `tpt-cc-svg-stage${activeChartId === "executive_one_pager" ? " is-wide-poster" : ""}` });
    appendSvgNodeSafely(svgStage, svgRes.svg);
    deckBody.appendChild(svgStage);
    deck.appendChild(deckBody);
    container.appendChild(deck);
    const zGuide = getZGuide();
    if (zGuide && typeof zGuide.enhanceZoteroChartStage === "function") {
      zGuide.enhanceZoteroChartStage(document, svgStage, chartStageMeta);
    }
  }

  function renderShareKitCartDrawer(parent, allAssets, profiles, packs) {
    const stagedAssets = allAssets.filter((a) => selectedAssetIds.has(a.id));
    const cart = ensureShareCart();
    const cartCounts = CommandCenterCore.countShareKitCartItems(cart, {
      assets: allAssets,
      recordedChronicleLevels: getRecordedChronicleLevelSet(),
    });
    const ing = cart.ingredients;
    const packSum = getPackSummary();
    const sharePack = resolveSharePack(profiles, packs);
    const privacy = computeSharePrivacySummary(sharePack, allAssets);

    const drawer = h("div", { cls: "tpt-cc-cart-drawer" });

    const head = h("div", { cls: "tpt-cc-cart-head" });
    const headTop = h("div", { cls: "tpt-cc-title-line" });
    headTop.append(
      h("strong", {}, "🎁 Share Kit Cart"),
      h("span", { cls: `tpt-cc-badge${cartCounts.totalStagedCount > 0 ? " tpt-cc-badge-accent" : ""}` }, `${cartCounts.totalStagedCount} · ${cartCounts.stagedAssetsSizeLabel}`)
    );
    const closeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Collapse Share Kit Cart drawer" }, "◧");
    closeBtn.addEventListener("click", () => { assetsCartOpen = false; render(); });
    head.append(headTop, closeBtn);
    drawer.appendChild(head);

    const recRow = h("div", { cls: "tpt-cc-cart-recipe-row" });
    mountZccAvionicsSelect(recRow, {
      compact: true,
      cls: "tpt-cc-cart-recipe-select",
      heading: "SHARE KIT MISSION RECIPE",
      value: cart.activeRecipe || CommandCenterCore.SHARE_KIT_RECIPES[0]?.id || "custom_bundle",
      options: CommandCenterCore.SHARE_KIT_RECIPES.map((rec) => ({
        value: rec.id,
        label: `${rec.icon} ${rec.label}`,
        desc: rec.shortSubtitle || rec.description,
        tag: rec.baysLabel || "",
      })),
      onChange: (v) => {
        shareCart = CommandCenterCore.applyShareKitRecipe(ensureShareCart(), v);
        render();
      },
    });
    drawer.appendChild(recRow);

    const body = h("div", { cls: "tpt-cc-cart-body" });

    const stSec = h("div", { cls: "tpt-cc-cart-section" });
    const stHead = h("div", { cls: "tpt-cc-cart-sec-head" });
    stHead.appendChild(h("span", { cls: "tpt-cc-chart-tabs-kicker" }, `STAGED STUDIES & FILES (${stagedAssets.length})`));
    if (stagedAssets.length > 0) {
      const clr = h("button", { type: "button", cls: "tpt-cc-link-btn" }, "Clear");
      clr.addEventListener("click", () => clearStagedAssets());
      stHead.appendChild(clr);
    }
    stSec.appendChild(stHead);
    if (!stagedAssets.length) {
      stSec.appendChild(h("div", { cls: "tpt-cc-muted tpt-cc-cart-empty" }, "Check any row or click + Kit to stage study outputs here."));
    } else {
      const stagedList = h("div", { cls: "tpt-cc-cart-staged-list" });
      for (const asset of stagedAssets) {
        const item = h("div", { cls: "tpt-cc-cart-item-row" });
        const spec = getAssetTypeSpec(asset);
        const meta = h("div", { cls: "tpt-cc-cart-item-meta" });
        meta.append(
          h("div", { cls: "tpt-cc-cart-item-title" }, asset.scopeName || asset.title || asset.fileName),
          h("div", { cls: "tpt-cc-muted tpt-cc-cart-item-sub" }, asset.sizeLabel || "")
        );
        const rm = h("button", { type: "button", cls: "tpt-cc-slot-micro-btn is-park", title: `Remove ${asset.title || asset.fileName}` }, "×");
        rm.addEventListener("click", () => unstageAssets([asset.id]));
        item.append(h("span", { cls: `tpt-cc-type-pill ${spec.cls}` }, spec.label), meta, rm);
        stagedList.appendChild(item);
      }
      stSec.appendChild(stagedList);
    }
    body.appendChild(stSec);

    const ingSec = h("div", { cls: "tpt-cc-cart-section tpt-cc-cart-ing-section" });
    ingSec.appendChild(h("div", { cls: "tpt-cc-chart-tabs-kicker" }, "WORKSPACE INGREDIENTS"));
    const ingWrap = h("div", { cls: "tpt-cc-cart-ing-grid" });
    for (const [key, lbl] of [
      ["includeQdc", "Codebook .qdc"],
      ["includeHtml", "OLED Handout"],
      ["includeJson", "Palette .json"],
      ["includeSavedPacks", `Packs (${packSum.totalCount})`],
      ["includeNlmPrompts", "8 NLM Prompts"],
      ["includeExecutivePoster", "Executive Poster"],
      ["includeOledBrief", "OLED Brief"],
      ["includeMethodsBoilerplate", "Methods .md"],
      ["includeStudyChronicle", "Study Chronicle"],
      ["includeChronicleSlices", "L0–L5 Slices"],
    ]) {
      const isIngOn = Boolean(ing[key]);
      const pill = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-cart-ing-pill${isIngOn ? " is-active" : ""}`,
          "aria-pressed": isIngOn ? "true" : "false",
        },
        `${isIngOn ? "● " : "○ "}${lbl}`
      );
      pill.addEventListener("click", () => {
        const cur = ensureShareCart();
        const nextObj = {
          activeRecipe: "custom_bundle",
          ingredients: Object.assign({}, cur.ingredients, { [key]: !isIngOn }),
        };
        if (key === "includeChronicleSlices") {
          nextObj.chronicleSliceLevels = [];
        }
        shareCart = Object.assign({}, cur, nextObj);
        render();
      });
      ingWrap.appendChild(pill);
    }
    if (!ing.includeChronicleSlices && Array.isArray(cart.chronicleSliceLevels) && cart.chronicleSliceLevels.length > 0) {
      for (const lvl of cart.chronicleSliceLevels) {
        const slPill = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-cart-ing-pill is-active",
            "aria-pressed": "true",
            title: `Remove ${lvl} slice from Share Kit Cart`,
          },
          `● ${lvl} Slice ×`
        );
        slPill.addEventListener("click", () => {
          shareCart = CommandCenterCore.toggleChronicleSliceInCart(ensureShareCart(), lvl);
          render();
        });
        ingWrap.appendChild(slPill);
      }
    }
    ingSec.appendChild(ingWrap);
    body.appendChild(ingSec);
    drawer.appendChild(body);

    const footer = h("div", { cls: "tpt-cc-cart-footer" });
    footer.appendChild(
      h("div", { cls: "tpt-cc-cart-privacy-pill" }, privacy.strippedCount > 0 ? `🛡️ Clean — scrubbed ${privacy.strippedCount} local path/secret ref(s)` : "🛡️ Clean — 0 local paths or secrets")
    );
    const actRow = h("div", { cls: "tpt-cc-btn-row" });
    const expBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta tpt-cc-flex-grow" }, "📦 Export .zip");
    expBtn.addEventListener("click", async () => {
      try {
        const opts = Object.assign(buildActiveShareExportPayload(sharePack, allAssets), { format: "zip" });
        const savedPath = await api.exportColleagueShareKitViaPicker(window, sharePack, opts);
        if (savedPath) {
          lastExportedShareKitPath = savedPath;
          showStatus(`📤 Saved Share Kit .zip: ${savedPath}`);
        }
      } catch (e) {
        showStatus(`Export failed: ${e.message}`, true);
      }
    });
    const mailBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-flex-grow" }, "✉️ Export & Draft Email");
    mailBtn.addEventListener("click", async () => {
      try {
        const opts = Object.assign(buildActiveShareExportPayload(sharePack, allAssets), { format: "zip" });
        await exportAndDraftShareKitEmail(sharePack, opts);
      } catch (e) {
        showStatus(`Export & Email failed: ${e.message}`, true);
      }
    });
    actRow.append(expBtn, mailBtn);
    const studioBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent tpt-cc-cart-full-btn" }, "🎛️ Open 6-Bay Package Builder →");
    studioBtn.addEventListener("click", () => { activeTab = "share"; shareSubTab = "builder"; render(); });
    footer.append(actRow, studioBtn);
    drawer.appendChild(footer);
    parent.appendChild(drawer);
  }

  // ── TAB 6: DEDICATED RESEARCH ASSETS WORKBENCH ────────────────────────────

  function renderAssetsTab(container, allAssets) {
    const stats =
      triageAnalytics ||
      CommandCenterCore.computeCorpusTriageStats({
        corpusItems: Array.isArray(api._lastCorpusItems) ? api._lastCorpusItems : [],
        assets: allAssets,
        objectives: api.getResearchProfiles(),
        saturation: corpusSaturation || [],
        taxonomy: api.resolveTaxonomy(),
      });
    const profiles = CommandCenterCore.normalizeCommandCenterObjectives(api.getResearchProfiles());
    const packs = getUnifiedPacks();
    const supersededList = allAssets.filter((a) => a.isSuperseded);
    const latestInfo = CommandCenterCore.selectLatestOnlyAssets(allAssets);
    const cartCounts = CommandCenterCore.countShareKitCartItems(ensureShareCart(), {
      assets: allAssets,
      recordedChronicleLevels: getRecordedChronicleLevelSet(),
    });

    const toggleCart = () => { assetsCartOpen = !assetsCartOpen; render(); };

    const topBar = h("div", { cls: "tpt-cc-assets-viewbar" });
    topBar.appendChild(
      h("span", { cls: "tpt-cc-badge" }, `${stats.totalAssets} assets (${stats.totalAssetSizeLabel}) · ${latestInfo.count} latest · ${supersededList.length} older`)
    );
    const viewCtrls = h("div", { cls: "tpt-cc-btn-row tpt-cc-layout-controls" });
    const cartVisBtn = h(
      "button",
      { type: "button", cls: `tpt-cc-mini-btn${!assetsCartOpen ? " tpt-cc-btn-accent" : ""}`, title: "Collapse or expand the live Share Kit Cart drawer" },
      assetsCartOpen ? "◧ Collapse Cart" : `◀ Cart (${cartCounts.totalStagedCount})`
    );
    cartVisBtn.addEventListener("click", toggleCart);
    const layoutBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn", title: "Toggle Research Assets & Share Kit Cart between side-by-side and stacked view" },
      assetsCartLayoutMode === "split" ? "⬓ Stacked" : "◫ Side-by-Side"
    );
    layoutBtn.addEventListener("click", () => { assetsCartLayoutMode = assetsCartLayoutMode === "split" ? "stack" : "split"; render(); });
    viewCtrls.append(cartVisBtn, layoutBtn);
    topBar.appendChild(viewCtrls);
    container.appendChild(topBar);

    const shell = h("div", { cls: "tpt-cc-assets-workbench-shell" });
    const splitCls = [
      "tpt-cc-assets-cart-split",
      assetsCartOpen && assetsCartLayoutMode === "stack" ? "is-stacked" : "is-side-by-side",
      !assetsCartOpen ? "is-cart-collapsed" : "",
    ].filter(Boolean).join(" ");
    const split = h("div", { cls: splitCls });
    if (assetsCartOpen) {
      if (assetsCartLayoutMode === "split") {
        split.style.setProperty("--tpt-cc-workbench-left", `${Math.max(48, Math.min(82, assetsCartSplitPct || 68))}%`);
      } else {
        split.style.setProperty("--tpt-cc-workbench-top", `${Math.max(25, Math.min(78, assetsCartStackPct || 56))}%`);
      }
    }

    const assetsPane = h("div", { cls: "tpt-cc-assets-pane tpt-cc-workbench-main" });

    // Search, View Toggle, Cleanup & Sort Toolbar
    const bar = h("div", { cls: "tpt-cc-filter-bar" });
    const search = h("input", {
      type: "search",
      cls: "tpt-cc-search-input",
      placeholder: "Search assets, papers, tags…",
      value: assetSearchQuery,
    });
    const matrixHost = h("div", { cls: "tpt-cc-assets-matrix tpt-cc-workbench-matrix" });
    search.addEventListener("input", () => { assetSearchQuery = search.value; renderAssetsTable(matrixHost, allAssets); });
    bar.appendChild(search);

    const modeGroup = h("div", { cls: "tpt-cc-pill-group" });
    for (const [mId, mLbl] of [["grouped", "📁 Group by Study Run"], ["flat", "📄 Flat List"]]) {
      const isMode = assetViewMode === mId;
      const mb = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-pill${isMode ? " is-active" : ""}`,
          "aria-pressed": isMode ? "true" : "false",
        },
        mLbl
      );
      mb.addEventListener("click", () => { assetViewMode = mId; render(); });
      modeGroup.appendChild(mb);
    }
    bar.appendChild(modeGroup);

    const supBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-pill${assetOnlySuperseded ? " is-active" : ""}`,
        "aria-pressed": assetOnlySuperseded ? "true" : "false",
      },
      `🧹 Superseded Only (${supersededList.length})`
    );
    supBtn.addEventListener("click", () => { assetOnlySuperseded = !assetOnlySuperseded; render(); });
    bar.appendChild(supBtn);

    const selLatestBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent", title: "Select every non-superseded, non-archived asset cleanly in 1 click" },
      `✓ Select Latest Only (${latestInfo.count})`
    );
    selLatestBtn.addEventListener("click", () => {
      selectedAssetIds.clear();
      stageAssets(latestInfo.ids);
    });
    bar.appendChild(selLatestBtn);

    if (supersededList.length > 0) {
      const selOld = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Select all older superseded duplicate outputs" }, `🧹 Select Older Duplicates (${supersededList.length})`);
      selOld.addEventListener("click", () => {
        selectedAssetIds.clear();
        for (const a of supersededList) selectedAssetIds.add(a.id);
        syncCartStagedFromSelection();
        render();
      });
      bar.appendChild(selOld);
    }

    const pubColBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-pill${assetShowPublishedCol ? " is-active" : ""}`,
        "aria-pressed": assetShowPublishedCol ? "true" : "false",
        title: "Toggle the parent study publication year column on or off",
      },
      "📅 Published Col"
    );
    pubColBtn.addEventListener("click", () => { assetShowPublishedCol = !assetShowPublishedCol; render(); });
    bar.appendChild(pubColBtn);

    mountZccAvionicsSelect(bar, {
      compact: true,
      cls: "tpt-cc-sort-select",
      heading: "SORT RESEARCH ASSETS",
      value: assetSortBy || "newest",
      options: [
        { value: "newest", label: "Sort: Newest" },
        { value: "oldest", label: "Sort: Oldest" },
        { value: "name", label: "Sort: Study Name (A–Z)" },
        { value: "published_newest", label: "Sort: Published (Newest)" },
        { value: "published_oldest", label: "Sort: Published (Oldest)" },
        { value: "largest", label: "Sort: Largest" },
        { value: "scope", label: "Sort: Study Scope" },
      ],
      onChange: (v) => {
        assetSortBy = v;
        renderAssetsTable(matrixHost, allAssets);
      },
    });

    const rescanBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "🔄 Rescan");
    rescanBtn.addEventListener("click", () => refreshData({ rescanLibrary: true }));
    bar.appendChild(rescanBtn);
    assetsPane.appendChild(bar);

    // Recessed ASSET CATEGORIES tray
    const catShell = h("div", { cls: "tpt-cc-chart-tabs-shell tpt-cc-subtab-shell" });
    catShell.appendChild(h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "ASSET CATEGORIES"));
    const catRow = h("div", { cls: "tpt-cc-chart-tabs", role: "tablist" });
    const allCatBtn = h("button", { type: "button", cls: `tpt-cc-chart-tab${assetCategoryFilter === "all" ? " is-active" : ""}` }, `All (${allAssets.length})`);
    allCatBtn.addEventListener("click", () => { assetCategoryFilter = "all"; render(); });
    catRow.appendChild(allCatBtn);

    for (const catId of CommandCenterCore.ASSET_CATEGORY_ORDER) {
      const cat = CommandCenterCore.ASSET_CATEGORIES[catId];
      const cnt = stats.categoryCounts?.[catId] || 0;
      const b = h("button", { type: "button", cls: `tpt-cc-chart-tab${assetCategoryFilter === catId ? " is-active" : ""}${cnt === 0 ? " is-zero" : ""}`, title: `Filter by ${cat.label}` }, `${cat.icon} ${cat.shortLabel} (${cnt})`);
      b.addEventListener("click", () => { assetCategoryFilter = assetCategoryFilter === catId ? "all" : catId; render(); });
      catRow.appendChild(b);
    }
    catShell.appendChild(catRow);
    assetsPane.appendChild(catShell);

    // Permanently Sticky/Locked Purple Bulk Selection Action Bar
    const selectedAssets = allAssets.filter((a) => selectedAssetIds.has(a.id));
    if (selectedAssets.length > 0) {
      const bulk = h("div", { cls: "tpt-cc-bulk-bar tpt-cc-bulk-bar-locked" });
      const selBytes = selectedAssets.reduce((acc, a) => acc + Number(a.sizeBytes || 0), 0);
      const left = h("div", { cls: "tpt-cc-title-line" });
      left.appendChild(h("strong", {}, `${selectedAssets.length} selected (${CommandCenterCore.formatBytesHuman(selBytes)})`));
      const clr = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Clear");
      clr.addEventListener("click", () => clearStagedAssets());
      left.appendChild(clr);

      const right = h("div", { cls: "tpt-cc-btn-row" });
      const bunBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "📦 Bundle & Share (.zip)");
      bunBtn.addEventListener("click", async () => {
        try {
          const scopes = [...new Set(selectedAssets.map((a) => a.scopeName).filter(Boolean))];
          const scopeName = scopes.length === 1 ? scopes[0] : "Zotero Research Delivery";
          const res = await api.bundleAndShareZoteroAssetsViaPicker(window, selectedAssets, { scopeName });
          if (res) showStatus(`📦 Exported Delivery .zip (${res.bundle.fileCount} assets): ${res.path}`);
        } catch (err) {
          showStatus(`Delivery bundle failed: ${err.message}`, true);
        }
      });

      const toShareKitBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Carry checked assets into Share Studio → Package Builder" }, "🎁 Add to Share Kit");
      toShareKitBtn.addEventListener("click", () => {
        stageAssets(selectedAssets.map((a) => a.id), { skipRender: true });
        shareFormat = "zip";
        shareSubTab = "builder";
        activeTab = "share";
        render();
      });

      const trashBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-danger" }, "🗑️ Move Selected to Trash");
      trashBtn.addEventListener("click", async () => {
        const previewLines = selectedAssets.slice(0, 12).map((a) => `• ${a.icon} ${a.title || a.fileName}`).join("\n");
        const extra = selectedAssets.length > 12 ? `\n…and ${selectedAssets.length - 12} more.` : "";
        const msg = `Move ${selectedAssets.length} generated research asset(s) to Zotero Trash?\n\n${previewLines}${extra}\n\n(Recoverable from Zotero Trash. Parent PDFs and manual annotations are never touched.)`;
        const confirmed = io.Services?.prompt
          ? io.Services.prompt.confirm(window, "Move Research Assets to Trash", msg)
          : window.confirm(msg);
        if (!confirmed) return;
        try {
          const res = await api.trashZoteroResearchAssets(selectedAssets);
          clearStagedAssets({ skipRender: true });
          showStatus(`🗑️ Moved ${res.trashedCount} asset(s) safely to Zotero Trash.`);
          await refreshData({ rescanLibrary: true });
        } catch (err) {
          showStatus(`Trash failed: ${err.message}`, true);
        }
      });

      right.append(bunBtn, toShareKitBtn, trashBtn);
      bulk.append(left, right);
      assetsPane.appendChild(bulk);
    }

    if (runHistoryTarget) renderRunHistoryDrawer(assetsPane);

    renderAssetsTable(matrixHost, allAssets);
    assetsPane.appendChild(matrixHost);
    split.appendChild(assetsPane);

    if (assetsCartOpen) {
      const isCartStacked = assetsCartLayoutMode === "stack";
      const resizer = h("div", {
        cls: isCartStacked ? "tpt-cc-resizer is-horizontal" : "tpt-cc-resizer",
        title: isCartStacked
          ? "Drag up or down to resize Assets table vs. Share Kit Cart (double-click to reset 56/44)"
          : "Drag left or right to resize Assets table vs. Share Kit Cart (double-click to reset 68/32)",
      });
      resizer.addEventListener("dblclick", () => {
        if (isCartStacked) {
          assetsCartStackPct = 56;
          split.style.setProperty("--tpt-cc-workbench-top", "56%");
        } else {
          assetsCartSplitPct = 68;
          split.style.setProperty("--tpt-cc-workbench-left", "68%");
        }
      });
      resizer.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        const sr = split.getBoundingClientRect();
        if (!sr) return;
        if (!isCartStacked && sr.width < 320) return;
        if (isCartStacked && sr.height < 260) return;
        resizer.classList.add("is-dragging");
        const onMove = (mEv) => {
          if (isCartStacked) {
            assetsCartStackPct = Math.max(25, Math.min(78, Math.round(((mEv.clientY - sr.top) / sr.height) * 100)));
            split.style.setProperty("--tpt-cc-workbench-top", `${assetsCartStackPct}%`);
          } else {
            assetsCartSplitPct = Math.max(48, Math.min(82, Math.round(((mEv.clientX - sr.left) / sr.width) * 100)));
            split.style.setProperty("--tpt-cc-workbench-left", `${assetsCartSplitPct}%`);
          }
        };
        const onUp = () => {
          resizer.classList.remove("is-dragging");
          document.removeEventListener("mousemove", onMove);
          document.removeEventListener("mouseup", onUp);
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
      });
      split.appendChild(resizer);
      renderShareKitCartDrawer(split, allAssets, profiles, packs);
    }

    shell.appendChild(split);

    // Always-visible Right Collapse Rail
    const cartRail = h("div", {
      cls: `tpt-cc-drawer-rail is-cart-rail${assetsCartOpen ? " is-expanded" : " is-collapsed"}`,
      title: assetsCartOpen ? "Collapse Share Kit Cart drawer" : `Expand Share Kit Cart (${cartCounts.totalStagedCount} staged)`,
    });
    const railBtn = h("button", { type: "button", cls: "tpt-cc-drawer-expand-btn", title: assetsCartOpen ? "Collapse Cart" : "Expand Cart" }, assetsCartOpen ? "▶" : "◀");
    railBtn.addEventListener("click", (ev) => { ev.stopPropagation(); toggleCart(); });
    cartRail.append(railBtn, h("span", { cls: "tpt-cc-drawer-vlabel" }, `Cart (${cartCounts.totalStagedCount})`));
    cartRail.addEventListener("click", toggleCart);
    shell.appendChild(cartRail);
    container.appendChild(shell);
  }

  async function openRunHistoryDrawer(itemID, title) {
    const tierInfo = api.getFrontierTierInfo ? api.getFrontierTierInfo() : { defaultHighCognitionTier: "bulk" };
    const runs = await api.getRunHistoryForZoteroItem(itemID);
    const tokenSavings = await api.estimatePass2SavingsForZoteroItem(itemID);
    runHistoryTarget = {
      itemID,
      title: title || `Item ${itemID}`,
      runs,
      diffAId: runs.length >= 2 ? runs[runs.length - 2].runId : runs[0] ? runs[0].runId : "",
      diffBId: runs.length >= 1 ? runs[runs.length - 1].runId : "",
      tier: tierInfo.defaultHighCognitionTier || "bulk",
      regenVisuals: false,
      busy: false,
      tokenSavings,
    };
    render();
  }

  function renderRunHistoryDrawer(container) {
    const st = runHistoryTarget;
    if (!st) return;
    const tierInfo = api.getFrontierTierInfo
      ? api.getFrontierTierInfo()
      : { bulk: { provider: "gemini", model: "default" }, frontier: { provider: "gemini", model: "" }, frontierConfigured: false };

    const drawer = h("div", { cls: "tpt-cc-callout tpt-cc-run-drawer" });
    const head = h("div", { cls: "tpt-cc-field-head" });
    const hLeft = h("div");
    hLeft.append(
      h("div", { cls: "tpt-cc-item-name" }, `🕰️ Run History, Diff & Surgical Pass-2 Re-Synthesis — ${st.title}`),
      h(
        "div",
        { cls: "tpt-cc-muted" },
        st.tokenSavings && st.tokenSavings.quoteCount > 0
          ? `Reuses ${st.tokenSavings.quoteCount} verified Pass-1 PDF annotations (zero PDF re-extraction · ${st.tokenSavings.label} · ~${st.tokenSavings.pass2Tokens} tok)`
          : "Reuses existing verified Pass-1 PDF annotations (zero PDF re-extraction)"
      )
    );
    const closeBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "✕ Close");
    closeBtn.addEventListener("click", () => { runHistoryTarget = null; render(); });
    head.append(hLeft, closeBtn);
    drawer.appendChild(head);

    // Dual-Tier & Surgical Pass-2 Re-Synth Controls
    const ctlBar = h("div", { cls: "tpt-cc-field-head tpt-cc-run-ctl-bar" });
    const tierPill = h("div", { cls: "tpt-cc-tier-pill" });
    const stdBtn = h(
      "button",
      { type: "button", cls: `tpt-cc-tier-btn${st.tier === "bulk" ? " is-active is-bulk" : ""}` },
      `⚡ Standard (${tierInfo.bulk.model})`
    );
    stdBtn.addEventListener("click", () => { st.tier = "bulk"; render(); });
    const frBtn = h(
      "button",
      { type: "button", cls: `tpt-cc-tier-btn${st.tier === "frontier" ? " is-active is-frontier" : ""}` },
      tierInfo.frontierConfigured ? `🧠 Frontier (${tierInfo.frontier.model})` : "🧠 Frontier (Fallback)"
    );
    frBtn.addEventListener("click", () => { st.tier = "frontier"; render(); });
    tierPill.append(stdBtn, frBtn);

    const rightActs = h("div", { cls: "tpt-cc-btn-row" });
    const visLbl = h("label", { cls: "tpt-cc-inline-chk" });
    const visCb = h("input", { type: "checkbox" });
    visCb.checked = Boolean(st.regenVisuals);
    visCb.addEventListener("change", () => { st.regenVisuals = visCb.checked; });
    visLbl.append(visCb, h("span", {}, "Regenerate PDF Visual Book"));

    const resynthBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta", disabled: st.busy },
      st.busy ? "Synthesizing Pass 2…" : "🔄 Surgical Pass-2 Re-Synthesize"
    );
    resynthBtn.addEventListener("click", async () => {
      st.busy = true;
      render();
      try {
        const res = await api.runSurgicalPass2ResynthesisForItem(st.itemID, {
          tier: st.tier,
          regenerateVisuals: st.regenVisuals,
        });
        st.runs = res.runs;
        st.tokenSavings = res.tokenSavings;
        if (st.runs.length >= 2) {
          st.diffAId = st.runs[st.runs.length - 2].runId;
          st.diffBId = st.runs[st.runs.length - 1].runId;
        } else if (st.runs.length === 1) {
          st.diffAId = st.runs[0].runId;
          st.diffBId = st.runs[0].runId;
        }
        await refreshData({ rescanLibrary: true });
        showStatus(`🔄 Surgical Pass-2 Re-Synthesis saved (${res.entry?.version || "vN"} · ${res.cfg.model}).`);
      } catch (e) {
        showStatus(`Surgical Re-Synthesis failed: ${e.message}`, true);
      } finally {
        st.busy = false;
        render();
      }
    });
    rightActs.append(visLbl, resynthBtn);
    ctlBar.append(tierPill, rightActs);
    drawer.appendChild(ctlBar);

    if (!st.runs.length) {
      drawer.appendChild(
        h("div", { cls: "tpt-cc-empty" }, "No immutable tpt-run-v1 entries recorded yet for this item. Run Surgical Pass-2 Re-Synthesize above to create v1 from its existing PDF annotations.")
      );
      container.appendChild(drawer);
      return;
    }

    const timeline = h("div", { cls: "tpt-cc-run-timeline" });
    for (const run of [...st.runs].reverse()) {
      const card = h("div", { cls: "tpt-cc-run-card" });
      const row = h("div", { cls: "tpt-cc-field-head" });
      const left = h("div", { cls: "tpt-cc-title-line" });
      left.append(
        h("span", { cls: "tpt-cc-badge tpt-cc-badge-accent" }, run.version),
        h(
          "span",
          { cls: `tpt-cc-badge${run.modelTier === "frontier" ? " tpt-cc-badge-frontier" : ""}` },
          run.modelTier === "frontier" ? `🧠 ${run.model || "Frontier"}` : `⚡ ${run.model || "Standard"}`
        )
      );
      if (run.pass2Only) left.appendChild(h("span", { cls: "tpt-cc-badge" }, "Pass-2 Only"));
      if (run.restoredFromRunId) left.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn" }, "↩ Restored"));
      if (run.readingTier) left.appendChild(h("span", { cls: "tpt-cc-badge" }, run.readingTier));
      left.appendChild(h("span", { cls: "tpt-cc-muted" }, String(run.timestampISO || "").replace("T", " ").slice(0, 16)));

      const acts = h("div", { cls: "tpt-cc-btn-row" });
      const bA = h("button", { type: "button", cls: `tpt-cc-mini-btn${st.diffAId === run.runId ? " tpt-cc-btn-cta" : ""}` }, "Set A");
      bA.addEventListener("click", () => { st.diffAId = run.runId; render(); });
      const bB = h("button", { type: "button", cls: `tpt-cc-mini-btn${st.diffBId === run.runId ? " tpt-cc-btn-accent" : ""}` }, "Set B");
      bB.addEventListener("click", () => { st.diffBId = run.runId; render(); });
      const rBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", disabled: st.busy }, "↩ Restore Snapshot");
      rBtn.addEventListener("click", async () => {
        st.busy = true;
        render();
        try {
          const res = await api.restoreRunSnapshotForZoteroItem(st.itemID, run.runId);
          st.runs = res.runs;
          st.diffAId = run.runId;
          st.diffBId = res.restoredEntry.runId;
          showStatus(`↩ Restored ${run.version} cleanly as immutable ${res.restoredEntry.version}.`);
        } catch (e) {
          showStatus(`Restore failed: ${e.message}`, true);
        } finally {
          st.busy = false;
          render();
        }
      });
      acts.append(bA, bB, rBtn);
      row.append(left, acts);
      card.appendChild(row);
      const objs = (run.objectiveSnapshots || []).map((o) => `${o.name} v${o.version}`).join(", ") || "No objectives";
      card.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `${run.pass1Verified} verified · ${run.pass1Dropped} dropped · Objectives: ${objs}`));
      if (run.thesis) card.appendChild(h("div", { cls: "tpt-cc-run-thesis" }, run.thesis));
      timeline.appendChild(card);
    }
    drawer.appendChild(timeline);

    const runA = st.runs.find((r) => r.runId === st.diffAId) || st.runs[0];
    const runB = st.runs.find((r) => r.runId === st.diffBId) || st.runs[st.runs.length - 1];
    if (runA && runB) {
      const diff = CommandCenterCore.diffTriageRuns(runA, runB);
      const tax = api.resolveTaxonomy();
      const slotByNum = new Map((tax.slots || []).map((s) => [String(s.num), s]));
      const diffBox = h("div", { cls: "tpt-cc-diff-panel" });
      diffBox.appendChild(h("div", { cls: "tpt-cc-field-label" }, `Side-by-Side Diff (${diff.fromVersion} → ${diff.toVersion})`));

      const kRow = h("div", { cls: "tpt-cc-btn-row" });
      kRow.append(
        h("span", { cls: "tpt-cc-badge" }, `Verified: ${diff.verifiedDelta > 0 ? `+${diff.verifiedDelta}` : diff.verifiedDelta}`),
        h("span", { cls: "tpt-cc-badge" }, `Dropped: ${diff.droppedDelta > 0 ? `+${diff.droppedDelta}` : diff.droppedDelta}`),
        h(
          "span",
          { cls: `tpt-cc-badge${diff.tierChanged.changed ? " tpt-cc-badge-accent" : ""}` },
          diff.tierChanged.changed ? `Tier: ${diff.tierChanged.before || "—"} → ${diff.tierChanged.after || "—"}` : `Tier: ${diff.tierChanged.after || "Unchanged"}`
        ),
        h(
          "span",
          { cls: `tpt-cc-badge${diff.modelChanged.changed ? " tpt-cc-badge-frontier" : ""}` },
          diff.modelChanged.changed ? `Model: ${diff.modelChanged.before} → ${diff.modelChanged.after}` : `Model: ${diff.modelChanged.after}`
        )
      );
      diffBox.appendChild(kRow);

      if (diff.slotDeltas.length) {
        const sRow = h("div", { cls: "tpt-cc-slot-delta-row" });
        for (const sd of diff.slotDeltas) {
          const sl = slotByNum.get(sd.slot);
          const chip = h("span", { cls: "tpt-cc-slot-delta-chip" });
          chip.appendChild(makeDotEl(sl?.hex || "#888888"));
          const dTxt = sd.delta > 0 ? ` (+${sd.delta})` : sd.delta < 0 ? ` (${sd.delta})` : "";
          chip.appendChild(h("span", {}, `S${sd.slot}: ${sd.before}→${sd.after}${dTxt}`));
          sRow.appendChild(chip);
        }
        diffBox.appendChild(sRow);
      }

      if (diff.addedLenses.length || diff.removedLenses.length) {
        const lRow = h("div", { cls: "tpt-cc-btn-row" });
        for (const al of diff.addedLenses) lRow.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-ok" }, `+ Lens: ${al}`));
        for (const rl of diff.removedLenses) lRow.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn" }, `− Lens: ${rl}`));
        diffBox.appendChild(lRow);
      }

      if (diff.objectiveChanges && diff.objectiveChanges.hasChanges) {
        const oParts = [];
        for (const a of diff.objectiveChanges.added) oParts.push(`+ ${a.name} v${a.version}`);
        for (const b of diff.objectiveChanges.versionBumped) oParts.push(`↑ ${b.name} v${b.beforeVersion}→v${b.afterVersion}`);
        for (const r of diff.objectiveChanges.removed) oParts.push(`− ${r.name}`);
        diffBox.appendChild(h("div", { cls: "tpt-cc-item-desc" }, `Objectives: ${oParts.join(" · ")}`));
      }

      const tGrid = h("div", { cls: "tpt-cc-diff-grid" });
      const cA = h("div", { cls: "tpt-cc-diff-col" });
      cA.append(h("div", { cls: "tpt-cc-field-label" }, `Thesis (${diff.fromVersion})`), h("div", { cls: "tpt-cc-run-thesis" }, diff.thesisDiff.before || "(None recorded)"));
      const cB = h("div", { cls: "tpt-cc-diff-col" });
      cB.append(h("div", { cls: "tpt-cc-field-label" }, `Thesis (${diff.toVersion})`), h("div", { cls: "tpt-cc-run-thesis" }, diff.thesisDiff.after || "(None recorded)"));
      tGrid.append(cA, cB);
      diffBox.appendChild(tGrid);
      drawer.appendChild(diffBox);
    }

    container.appendChild(drawer);
  }

  function getAssetTypeSpec(asset) {
    if (!asset) return { label: "FILE", cls: "is-type-other" };
    if (asset.itemKind === "note") return { label: "NOTE", cls: "is-type-md" };
    const rawExt = String(asset.ext || "").replace(/^\./, "").trim().toLowerCase();
    const nameLow = String(asset.fileName || asset.title || "").toLowerCase();
    if (rawExt.includes("excalidraw") || nameLow.includes("excalidraw")) {
      return { label: "EXCAL", cls: "is-type-excal" };
    }
    if (!rawExt) return { label: "FILE", cls: "is-type-other" };
    if (rawExt === "pdf") return { label: "PDF", cls: "is-type-pdf" };
    if (rawExt === "svg") return { label: "SVG", cls: "is-type-svg" };
    if (rawExt === "html" || rawExt === "htm") return { label: "HTML", cls: "is-type-html" };
    if (rawExt === "md" || rawExt === "markdown") return { label: "MD", cls: "is-type-md" };
    if (rawExt === "docx" || rawExt === "odt") return { label: rawExt.toUpperCase(), cls: "is-type-pdf" };
    if (rawExt === "tex" || rawExt === "qmd" || rawExt === "typ" || rawExt === "bib") {
      return { label: rawExt.toUpperCase(), cls: "is-type-md" };
    }
    if (rawExt === "csv" || rawExt === "tsv") return { label: rawExt.toUpperCase(), cls: "is-type-csv" };
    if (rawExt === "qdpx" || rawExt === "qdc" || rawExt === "zip" || rawExt === "json") {
      return { label: rawExt.toUpperCase(), cls: "is-type-archive" };
    }
    return { label: rawExt.toUpperCase().slice(0, 6), cls: "is-type-other" };
  }

  function renderAssetsTable(host, allAssets, opts = {}) {
    const scrollBody = host && typeof host.closest === "function" ? host.closest(".tpt-cc-body-scroll") : null;
    const prevWrap = host && typeof host.querySelector === "function" ? host.querySelector(".tpt-cc-table-wrap") : null;
    const savedBodyTop = scrollBody ? scrollBody.scrollTop : 0;
    const savedWrapTop = prevWrap ? prevWrap.scrollTop : 0;
    const savedWrapLeft = prevWrap ? prevWrap.scrollLeft : 0;
    const focusRunId = opts && opts.focusRunId ? String(opts.focusRunId) : "";
    let focusTargetBtn = null;

    while (host.firstChild) host.removeChild(host.firstChild);
    const filtered = CommandCenterCore.filterAndSortResearchAssets(allAssets, {
      query: assetSearchQuery,
      category: assetCategoryFilter,
      onlySuperseded: assetOnlySuperseded,
      sortBy: assetSortBy,
    });

    if (!filtered.length) {
      host.appendChild(
        h(
          "div",
          { cls: "tpt-cc-empty" },
          allAssets.length === 0
            ? "No Zotero triage reports, visual boards, HTML briefs, or Q&A attachments discovered yet."
            : "No research assets match the active search or category filter."
        )
      );
      return;
    }

    const wrap = h("div", { cls: "tpt-cc-table-wrap" });
    const table = h("table", { cls: "tpt-cc-table" });
    const thead = h("thead");
    const hr = h("tr");

    const allChecked = filtered.every((a) => selectedAssetIds.has(a.id));
    const chkTh = h("th", { cls: "tpt-cc-chk-col" });
    const masterCb = h("input", { type: "checkbox" });
    masterCb.checked = allChecked;
    masterCb.addEventListener("change", () => {
      if (masterCb.checked) stageAssets(filtered.map((a) => a.id));
      else unstageAssets(filtered.map((a) => a.id));
    });
    chkTh.appendChild(masterCb);
    hr.appendChild(chkTh);

    const tbody = h("tbody");
    if (assetViewMode === "grouped") {
      hr.appendChild(h("th", {}, "Study Run / Parent Paper"));
      hr.appendChild(h("th", { cls: "tpt-cc-type-col" }, "Type"));
      const linkTh = h("th", { cls: "tpt-cc-linked-col", title: "Linked Outputs (Click any pill to open)" });
      const linkStack = h("div", { cls: "tpt-cc-th-stack" });
      linkStack.append(h("span", {}, "Linked"), h("span", {}, "Outputs"));
      linkTh.appendChild(linkStack);
      hr.appendChild(linkTh);
      if (assetShowPublishedCol) hr.appendChild(h("th", { cls: "tpt-cc-pub-col", title: "Publication Year" }, "Yr."));
      hr.appendChild(h("th", { title: "Latest output date (hover cells for YYYY-MM-DD)" }, "Date"));
      hr.appendChild(h("th", {}, "Size"));
      hr.appendChild(h("th", {}, "Actions"));
      thead.appendChild(hr);
      table.appendChild(thead);

      const runs = CommandCenterCore.groupAssetsByStudyRun(filtered, { sortBy: assetSortBy });
      for (const run of runs) {
        if (!run.isBundle && run.assets.length === 1) {
          appendFlatAssetRow(tbody, run.assets[0], { isSubrow: false, preferStudyName: true, studyRun: run });
          continue;
        }
        const isExpanded = expandedStudyRuns.has(run.id);
        const runChecked = run.assets.every((a) => selectedAssetIds.has(a.id));
        const tr = h("tr", { cls: `tpt-cc-run-row${isExpanded ? " is-expanded" : ""}` });

        const cbTd = h("td", { cls: "tpt-cc-chk-col" });
        const cb = h("input", { type: "checkbox" });
        cb.checked = runChecked;
        cb.addEventListener("change", () => {
          if (cb.checked) stageAssets(run.assets.map((a) => a.id));
          else unstageAssets(run.assets.map((a) => a.id));
        });
        cbTd.appendChild(cb);
        tr.appendChild(cbTd);

        const mTd = h("td", { cls: "tpt-cc-meta-cell" });
        const lead = h("div", { cls: "tpt-cc-row-lead" });
        const expBtn = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-chevron-btn",
            title: isExpanded ? "Collapse sub-items" : "Expand linked outputs",
          },
          isExpanded ? "▾" : "▸"
        );
        expBtn.addEventListener("click", (ev) => {
          ev.preventDefault();
          if (expandedStudyRuns.has(run.id)) expandedStudyRuns.delete(run.id);
          else expandedStudyRuns.add(run.id);
          renderAssetsTable(host, allAssets, { focusRunId: run.id });
        });
        if (focusRunId && run.id === focusRunId) {
          focusTargetBtn = expBtn;
        }
        const leadBody = h("div", { cls: "tpt-cc-row-lead-body" });
        const tl = h("div", { cls: "tpt-cc-title-line" });
        tl.append(h("span", { cls: "tpt-cc-item-name" }, run.scopeName), h("span", { cls: "tpt-cc-badge" }, `${run.assetCount} linked`));
        if (run.supersededCount > 0) {
          tl.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn" }, `● ${run.supersededCount} older`));
        }
        const descLine = h("div", { cls: "tpt-cc-item-meta-line" });
        descLine.appendChild(h("span", { cls: "tpt-cc-item-desc" }, run.summaryLine));
        const cov = run.coverage || CommandCenterCore.computeStudyRunCoverage(run.assets);
        const covStrip = h("div", { cls: "tpt-cc-cov-strip" });
        for (const ch of cov.chips) {
          covStrip.appendChild(h("span", { cls: `tpt-cc-cov-chip${ch.present ? " is-present" : " is-missing"}`, title: ch.tooltip }, ch.key));
        }
        descLine.appendChild(covStrip);
        leadBody.append(tl, descLine);
        lead.append(expBtn, leadBody);
        mTd.appendChild(lead);
        tr.appendChild(mTd);

        const typeTd = h("td", { cls: "tpt-cc-type-col" });
        const typeStack = h("div", { cls: "tpt-cc-type-stack" });
        const seenTypes = new Set();
        for (const a of run.assets) {
          const spec = getAssetTypeSpec(a);
          if (seenTypes.has(spec.label)) continue;
          seenTypes.add(spec.label);
          typeStack.appendChild(h("span", { cls: `tpt-cc-type-pill ${spec.cls}` }, spec.label));
        }
        typeTd.appendChild(typeStack);
        tr.appendChild(typeTd);

        const chipsTd = h("td", { cls: "tpt-cc-chips-cell" });
        const chipRow = h("div", { cls: "tpt-cc-btn-row" });
        for (const chip of run.categoryChips) {
          const isVB = chip.category === "visual_book";
          const cbBtn = h(
            "button",
            {
              type: "button",
              cls: isVB ? "tpt-cc-cat-chip is-stacked-chip" : "tpt-cc-cat-chip",
              style: { borderColor: chip.badgeColor },
              title: `Open latest ${chip.label}: ${chip.primaryAsset.title}`,
            },
            isVB ? "" : `${chip.icon} ${chip.shortLabel}${chip.count > 1 ? ` (${chip.count})` : ""}`
          );
          if (isVB) {
            cbBtn.append(
              h("span", {}, `${chip.icon} Visual`),
              h("span", {}, `Book${chip.count > 1 ? ` (${chip.count})` : ""}`)
            );
          }
          cbBtn.addEventListener("click", () => api.openZoteroAsset(chip.primaryAsset.itemID));
          chipRow.appendChild(cbBtn);
        }
        chipsTd.appendChild(chipRow);
        tr.appendChild(chipsTd);

        if (assetShowPublishedCol) {
          tr.appendChild(h("td", { cls: "tpt-cc-status-cell tpt-cc-pub-col tpt-cc-muted" }, run.publishedYear || "—"));
        }
        const runDateRaw = String(run.latestDateISO || "").trim();
        tr.appendChild(
          h(
            "td",
            {
              cls: "tpt-cc-status-cell tpt-cc-muted",
              title: runDateRaw || undefined,
              "aria-label": runDateRaw || undefined,
            },
            CommandCenterCore.formatCompactAssetDate(runDateRaw)
          )
        );
        tr.appendChild(h("td", { cls: "tpt-cc-status-cell tpt-cc-muted" }, run.totalSizeLabel));

        const aTd = h("td", { cls: "tpt-cc-actions-cell" });
        const aStack = h("div", { cls: "tpt-cc-actions-stack" });
        const aRow1 = h("div", { cls: "tpt-cc-btn-row" });
        const aRow2 = h("div", { cls: "tpt-cc-btn-row" });
        const kitRun = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-zshare-toggle-btn${runChecked ? " is-staged is-loaded-toggle" : ""}`,
            "aria-pressed": runChecked ? "true" : "false",
            title: runChecked ? "Remove study run from Share Kit Cart" : "Stage all files in Share Kit Cart",
          },
          runChecked ? "✓ In Kit" : "🎁 + Kit"
        );
        kitRun.addEventListener("click", () => {
          if (runChecked) unstageAssets(run.assets.map((a) => a.id));
          else stageAssets(run.assets.map((a) => a.id));
        });
        const peekRun = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Quick Peek "${run.scopeName}"` }, "👁");
        peekRun.addEventListener("click", () => { quickPeekRun = run; render(); });
        const bunRun = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "Bundle");
        bunRun.addEventListener("click", async () => {
          try {
            const cur = run.assets.filter((a) => !a.isSuperseded);
            const res = await api.bundleAndShareZoteroAssetsViaPicker(window, cur.length ? cur : run.assets, {
              scopeName: run.scopeName,
            });
            if (res) showStatus(`📦 Exported Study Run .zip: ${res.path}`);
          } catch (err) {
            showStatus(`Bundle failed: ${err.message}`, true);
          }
        });
        aRow1.append(kitRun, peekRun, bunRun);
        const selRun = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Select in Zotero");
        selRun.addEventListener("click", () => api.selectZoteroAsset(run.assets[0].parentItemID || run.assets[0].itemID));
        const histTarget = run.assets.find((a) => a.parentItemID || a.itemKind === "note") || run.assets[0];
        const histRun = h(
          "button",
          {
            type: "button",
            cls: "tpt-cc-mini-btn",
            title: "Open Run History Timeline, Side-by-Side Diff & Surgical Pass-2 Re-Synthesize",
          },
          histTarget && histTarget.runCount > 0 ? `${histTarget.latestRunVersion || `v${histTarget.runCount}`}` : "History"
        );
        histRun.addEventListener("click", () => openRunHistoryDrawer(histTarget.parentItemID || histTarget.itemID, run.scopeName));
        aRow2.append(selRun, histRun);
        aStack.append(aRow1, aRow2);
        aTd.appendChild(aStack);
        tr.appendChild(aTd);
        tbody.appendChild(tr);

        if (isExpanded) {
          for (const child of run.assets) {
            appendFlatAssetRow(tbody, child, { isSubrow: true });
          }
        }
      }
    } else {
      hr.appendChild(h("th", {}, "Research Asset"));
      hr.appendChild(h("th", { cls: "tpt-cc-type-col" }, "Type"));
      hr.appendChild(h("th", {}, "Category"));
      if (assetShowPublishedCol) hr.appendChild(h("th", { cls: "tpt-cc-pub-col", title: "Publication Year" }, "Yr."));
      hr.appendChild(h("th", { title: "Output date (hover cells for YYYY-MM-DD)" }, "Date"));
      hr.appendChild(h("th", {}, "Size"));
      hr.appendChild(h("th", {}, "Actions"));
      thead.appendChild(hr);
      table.appendChild(thead);
      for (const asset of filtered) {
        appendFlatAssetRow(tbody, asset, { isSubrow: false });
      }
    }

    table.appendChild(tbody);
    wrap.appendChild(table);
    host.appendChild(wrap);

    const restoreTableScroll = (onlyIfReset = false) => {
      if (wrap.isConnected) {
        if (savedWrapTop > 0 && (!onlyIfReset || wrap.scrollTop === 0)) wrap.scrollTop = savedWrapTop;
        if (savedWrapLeft > 0 && (!onlyIfReset || wrap.scrollLeft === 0)) wrap.scrollLeft = savedWrapLeft;
      }
      if (scrollBody && scrollBody.isConnected) {
        if (savedBodyTop > 0 && (!onlyIfReset || scrollBody.scrollTop === 0)) scrollBody.scrollTop = savedBodyTop;
      }
    };
    restoreTableScroll(false);
    if (focusTargetBtn && typeof focusTargetBtn.focus === "function") {
      try {
        focusTargetBtn.focus({ preventScroll: true });
      } catch (_) {}
      restoreTableScroll(false);
    }
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => restoreTableScroll(true));
    }
  }

  function appendFlatAssetRow(tbody, asset, { isSubrow = false, preferStudyName = false, studyRun = null } = {}) {
    const tr = h("tr", { cls: `${isSubrow ? "tpt-cc-subrow" : ""}${asset.isSuperseded ? " is-superseded" : ""}`.trim() });

    const isStaged = selectedAssetIds.has(asset.id);
    const cbTd = h("td", { cls: "tpt-cc-chk-col" });
    const cb = h("input", { type: "checkbox" });
    cb.checked = isStaged;
    cb.addEventListener("change", () => {
      if (cb.checked) stageAssets([asset.id]);
      else unstageAssets([asset.id]);
    });
    cbTd.appendChild(cb);
    tr.appendChild(cbTd);

    const mTd = h("td", { cls: `tpt-cc-meta-cell${isSubrow ? " tpt-cc-sub-meta-cell" : ""}` });
    const lead = h("div", { cls: "tpt-cc-row-lead" });
    if (isSubrow) lead.appendChild(h("span", { cls: "tpt-cc-sub-indent" }, "↳"));
    const leadBody = h("div", { cls: "tpt-cc-row-lead-body" });
    const tl = h("div", { cls: "tpt-cc-title-line" });
    const primaryTitle =
      preferStudyName && !isSubrow
        ? (studyRun && studyRun.scopeName) || asset.parentTitle || asset.scopeName || asset.title || asset.fileName
        : asset.title || asset.fileName;
    tl.appendChild(h("span", { cls: isSubrow ? "tpt-cc-sub-item-name" : "tpt-cc-item-name" }, primaryTitle));
    if (asset.runCount > 0) {
      tl.appendChild(
        h(
          "span",
          { cls: `tpt-cc-badge${asset.latestRunTier === "frontier" ? " tpt-cc-badge-frontier" : " tpt-cc-badge-accent"}` },
          `🕰️ ${asset.latestRunVersion || `v${asset.runCount}`} (${asset.runCount})`
        )
      );
    }
    if (asset.isSuperseded) {
      tl.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-warn", title: "Superseded by a newer output" }, "● Superseded"));
    }
    leadBody.appendChild(tl);
    if (!isSubrow) {
      const subTxt = asset.parentTitle
        ? `Parent: ${asset.parentTitle}`
        : asset.collection
        ? `Collection: ${asset.collection}`
        : asset.scopeName;
      const descLine = h("div", { cls: "tpt-cc-item-meta-line" });
      if (subTxt) descLine.appendChild(h("span", { cls: "tpt-cc-item-desc" }, subTxt));
      if (preferStudyName && studyRun) {
        const cov = studyRun.coverage || CommandCenterCore.computeStudyRunCoverage(studyRun.assets || [asset]);
        const covStrip = h("div", { cls: "tpt-cc-cov-strip" });
        for (const ch of cov.chips) {
          covStrip.appendChild(h("span", { cls: `tpt-cc-cov-chip${ch.present ? " is-present" : " is-missing"}`, title: ch.tooltip }, ch.key));
        }
        descLine.appendChild(covStrip);
      }
      if (descLine.childNodes.length) leadBody.appendChild(descLine);
    }
    lead.appendChild(leadBody);
    mTd.appendChild(lead);
    tr.appendChild(mTd);

    const typeSpec = getAssetTypeSpec(asset);
    const typeTd = h("td", { cls: "tpt-cc-type-col" });
    typeTd.appendChild(h("span", { cls: `tpt-cc-type-pill ${typeSpec.cls}` }, typeSpec.label));
    tr.appendChild(typeTd);

    const cTd = h("td", { cls: "tpt-cc-status-cell" });
    const isVBAsset = asset.category === "visual_book";
    const chip = h(
      "button",
      {
        type: "button",
        cls: isVBAsset ? "tpt-cc-cat-chip is-stacked-chip" : "tpt-cc-cat-chip",
        style: { borderColor: asset.badgeColor },
      },
      isVBAsset ? "" : `${asset.icon} ${asset.categoryLabel}`
    );
    if (isVBAsset) {
      chip.append(h("span", {}, `${asset.icon} Visual`), h("span", {}, "Book"));
    }
    chip.addEventListener("click", () => api.openZoteroAsset(asset.itemID));
    cTd.appendChild(chip);
    tr.appendChild(cTd);

    if (assetShowPublishedCol) {
      tr.appendChild(h("td", { cls: "tpt-cc-status-cell tpt-cc-pub-col tpt-cc-muted" }, (studyRun && studyRun.publishedYear) || asset.publishedYear || "—"));
    }
    const assetDateRaw = String(asset.dateISO || "").trim();
    tr.appendChild(
      h(
        "td",
        {
          cls: "tpt-cc-status-cell tpt-cc-muted",
          title: assetDateRaw || undefined,
          "aria-label": assetDateRaw || undefined,
        },
        CommandCenterCore.formatCompactAssetDate(assetDateRaw)
      )
    );
    tr.appendChild(h("td", { cls: "tpt-cc-status-cell tpt-cc-muted" }, asset.sizeLabel));

    const aTd = h("td", { cls: "tpt-cc-actions-cell" });
    const aStack = h("div", { cls: "tpt-cc-actions-stack" });
    const aRow1 = h("div", { cls: "tpt-cc-btn-row" });
    const aRow2 = h("div", { cls: "tpt-cc-btn-row" });

    const kitBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-mini-btn tpt-cc-kit-pill aa-zshare-toggle-btn${isStaged ? " is-staged is-loaded-toggle" : ""}`,
        "aria-pressed": isStaged ? "true" : "false",
        title: isStaged ? "Remove from Share Kit Cart" : "Stage in Share Kit Cart",
      },
      isStaged ? "✓ In Kit" : "🎁 + Kit"
    );
    kitBtn.addEventListener("click", () => {
      if (isStaged) unstageAssets([asset.id]);
      else stageAssets([asset.id]);
    });
    aRow1.appendChild(kitBtn);
    if (preferStudyName && !isSubrow) {
      const peekBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: `Quick Peek "${primaryTitle}"` }, "👁");
      peekBtn.addEventListener("click", () => { quickPeekRun = studyRun || { scopeName: primaryTitle, assets: [asset], assetCount: 1, totalSizeLabel: asset.sizeLabel }; render(); });
      aRow1.appendChild(peekBtn);
    }
    const openBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-accent" }, "Open");
    openBtn.addEventListener("click", () => api.openZoteroAsset(asset.itemID));
    aRow1.appendChild(openBtn);
    if (window.AporiaPipelineGuideZotero && typeof window.AporiaPipelineGuideZotero.pairZoteroButtonWithPopout === "function") {
      window.AporiaPipelineGuideZotero.pairZoteroButtonWithPopout(
        document,
        openBtn,
        () => api.openZoteroAsset(asset.itemID, { openInWindow: true }),
        { title: "Open asset in a standalone Zotero Reader / Note Editor window" }
      );
    }

    const selBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Select in Zotero");
    selBtn.addEventListener("click", () => api.selectZoteroAsset(asset.itemID));
    const histBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Run History, Side-by-Side Diff & 1-Click Surgical Pass-2 Re-Synthesize" }, "History");
    histBtn.addEventListener("click", () => openRunHistoryDrawer(asset.parentItemID || asset.itemID, asset.parentTitle || asset.title));
    aRow2.append(selBtn, histBtn);

    if (asset.hasLocalFile) {
      const revBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Reveal");
      revBtn.addEventListener("click", () => api.revealZoteroAssetFile(asset.itemID));
      aRow2.appendChild(revBtn);
    }

    aStack.append(aRow1, aRow2);
    aTd.appendChild(aStack);
    tr.appendChild(aTd);
    tbody.appendChild(tr);
  }

  // ── TAB 7: NOTEBOOKLM STUDIO & GROUNDED PROMPT WORKBENCH (Pillar 6) ────────

  function renderNotebookLMTab(container, profiles, allAssets) {
    const libID = team.info && team.info.libraryID ? team.info.libraryID : api.getSelectedLibraryID();
    const constellation = api.getLiveConstellationContext ? api.getLiveConstellationContext(libID) : { installed: false, available: false, clashes: [], bridges: [], gaps: [], clusters: [] };
    const scopes = api.listZoteroNotebookLMScopes ? api.listZoteroNotebookLMScopes(allAssets, libID, constellation) : [{ key: "all", label: "Zotero Library" }];
    if (!scopes.some((s) => s.key === nlmScopeKey)) nlmScopeKey = "all";
    const scopeCtx = api.resolveZoteroNotebookLMScopeSync
      ? api.resolveZoteroNotebookLMScopeSync(nlmScopeKey, libID, constellation)
      : { scopeName: "Zotero Library", items: [], citekeyMap: {}, slot2Limitations: [], slot7Gaps: [], caps: { canWriteNotes: true } };

    const ledgers = api.getNotebookLMLedgers();
    const activeLedger = api.getActiveNotebookLMLedger();
    const delta = CommandCenterCore.computeNotebookLMDelta(scopeCtx.items, activeLedger);
    const stats = triageAnalytics || {};
    const activeObjectives = profiles.filter((p) => !p.archived && p.enabledInBatch !== false);

    // Card 1: Source Scope & Delta Sync Ledger Bar
    const pktCard = h("div", { cls: "tpt-cc-card" });
    const pktHead = h("div", { cls: "tpt-cc-field-head" });
    pktHead.append(
      h("h3", { cls: "tpt-cc-card-title" }, "1. Citation-Anchored [p. X | @citekey] Packet Compiler & Delta Sync Ledger"),
      h(
        "span",
        { cls: delta.hasDelta ? "tpt-cc-badge tpt-cc-badge-warn" : "tpt-cc-badge tpt-cc-badge-ok" },
        delta.hasDelta
          ? `⚡ ${delta.newCount} new · ${delta.updatedCount} updated · ${delta.unchangedCount} synced`
          : `✓ All ${delta.totalCount} in sync`
      )
    );
    pktCard.appendChild(pktHead);

    const ctlRow = h("div", { cls: "tpt-cc-form-row" });
    ctlRow.appendChild(h("span", { cls: "tpt-cc-muted" }, "Scope:"));
    mountZccAvionicsSelect(ctlRow, {
      compact: true,
      heading: "NOTEBOOKLM PACKET SCOPE",
      value: nlmScopeKey || "all",
      options: scopes.map((sc) => ({
        value: sc.key,
        label: sc.label,
        tag: sc.key.startsWith("col:") ? "COLLECTION" : sc.key.startsWith("cluster:") ? "CLUSTER" : sc.key.startsWith("run:") ? "RUN" : "LIBRARY",
      })),
      onChange: (v) => {
        nlmScopeKey = v;
        nlmCompiledPreview = "";
        render();
      },
    });

    ctlRow.appendChild(h("span", { cls: "tpt-cc-muted" }, "Notebook Ledger:"));
    const ledgersArr = Array.isArray(ledgers)
      ? ledgers
      : ledgers && ledgers.notebooks && typeof ledgers.notebooks === "object"
      ? Object.values(ledgers.notebooks)
      : [];
    const activeLedId = activeLedger.notebookId || activeLedger.id || "default";
    mountZccAvionicsSelect(ctlRow, {
      compact: true,
      heading: "NOTEBOOKLM DELTA SYNC LEDGER",
      value: activeLedId,
      options: ledgersArr.map((l) => {
        const lid = l.notebookId || l.id || "default";
        const syncedCount = Object.keys(l.syncedHashes || {}).length;
        return {
          value: lid,
          label: `${l.label} (${syncedCount} synced${l.lastSyncedISO ? ` · ${l.lastSyncedISO.slice(0, 10)}` : ""})`,
        };
      }),
      onChange: (v) => {
        api.setActiveNotebookLMLedgerId(v);
        render();
      },
    });

    const newLedTitle = nlmShowNewLedgerBar
      ? "Close the new NotebookLM Sync Ledger form"
      : "Create a named NotebookLM Sync Ledger to track uploaded sources and delta packets";
    const newLedBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: newLedTitle, "aria-label": newLedTitle }, nlmShowNewLedgerBar ? "Cancel" : "+ New Notebook");
    newLedBtn.addEventListener("click", () => {
      nlmShowNewLedgerBar = !nlmShowNewLedgerBar;
      render();
    });
    ctlRow.appendChild(newLedBtn);

    if (activeLedger.url && /^https?:\/\//i.test(String(activeLedger.url).trim()) && io?.Zotero?.launchURL) {
      const safeUrl = String(activeLedger.url).trim();
      const openUrlBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: safeUrl }, "↗ Open NotebookLM");
      openUrlBtn.addEventListener("click", () => io.Zotero.launchURL(safeUrl));
      ctlRow.appendChild(openUrlBtn);
    }
    pktCard.appendChild(ctlRow);

    if (nlmShowNewLedgerBar) {
      const newBar = h("div", { cls: "tpt-cc-callout tpt-cc-mb-8" });
      const row = h("div", { cls: "tpt-cc-save-bar" });
      const lblIn = h("input", { type: "text", cls: "tpt-cc-input", placeholder: "Notebook label (e.g., Ch. 2 Literature Notebook)" });
      const urlIn = h("input", { type: "url", cls: "tpt-cc-input tpt-cc-flex-grow", placeholder: "Optional https://notebooklm.google.com/notebook/... URL" });
      const createBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "Save Notebook Ledger");
      createBtn.addEventListener("click", () => {
        const label = String(lblIn.value || "").trim();
        if (!label) {
          showStatus("Enter a Notebook label first.", true);
          return;
        }
        api.upsertNotebookLMLedger({
          notebookId: `nlm_${Date.now().toString(36)}`,
          label,
          url: String(urlIn.value || "").trim(),
        });
        nlmShowNewLedgerBar = false;
        showStatus(`📓 Created NotebookLM Sync Ledger "${label}".`);
      });
      row.append(lblIn, urlIn, createBtn);
      newBar.appendChild(row);
      pktCard.appendChild(newBar);
    }

    const actRow = h("div", { cls: "tpt-cc-btn-row tpt-cc-nlm-action-bar" });
    const modePills = h("div", { cls: "tpt-cc-pill-group" });
    const deltaPill = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-pill${nlmPacketMode === "delta" ? " is-active" : ""}`,
        "aria-pressed": nlmPacketMode === "delta" ? "true" : "false",
        title: "Emits ONLY newly triaged or re-synthesized items since your last confirmed upload",
      },
      `⚡ Delta Packet (${delta.deltaCount} new)`
    );
    deltaPill.addEventListener("click", () => {
      nlmPacketMode = "delta";
      render();
    });
    const fullPill = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-pill${nlmPacketMode === "full" ? " is-active" : ""}`,
        "aria-pressed": nlmPacketMode === "full" ? "true" : "false",
      },
      `📚 Full Packet (${delta.totalCount})`
    );
    fullPill.addEventListener("click", () => {
      nlmPacketMode = "full";
      render();
    });
    const depthPills = h("div", { cls: "tpt-cc-pill-group" });
    const hlDepthPill = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-pill${nlmPacketDepth !== "fulltext" ? " is-active" : ""}`,
        "aria-pressed": nlmPacketDepth !== "fulltext" ? "true" : "false",
        title: "Compiles verified highlights and thesis anchors only (fastest)",
      },
      "🖍️ Highlights Only"
    );
    hlDepthPill.addEventListener("click", () => {
      nlmPacketDepth = "highlights";
      render();
    });
    const ftDepthPill = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-pill${nlmPacketDepth === "fulltext" ? " is-active" : ""}`,
        "aria-pressed": nlmPacketDepth === "fulltext" ? "true" : "false",
        title: "Compiles page-anchored [p. X | @citekey] full text split into 350,000-word NotebookLM bundles",
      },
      "📖 Full-Text (350k Chunked)"
    );
    ftDepthPill.addEventListener("click", () => {
      nlmPacketDepth = "fulltext";
      render();
    });
    modePills.append(deltaPill, fullPill);
    depthPills.append(hlDepthPill, ftDepthPill);

    const compileBtn = h(
      "button",
      {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-cta",
        title: "Compiles [p. X | @citekey] packet via file picker (never auto-marks synced)",
      },
      "📦 Compile & Export Packet (.md)"
    );
    compileBtn.addEventListener("click", async () => {
      try {
        let compiled;
        if (nlmPacketDepth === "fulltext") {
          const hydrated = typeof api.hydrateZoteroItemsForFullTextNotebookLM === "function"
            ? await api.hydrateZoteroItemsForFullTextNotebookLM(scopeCtx.items)
            : scopeCtx.items;
          compiled = CommandCenterCore.compileFullTextNotebookLMBundles(hydrated, {
            scopeName: scopeCtx.scopeName,
            notebookLabel: activeLedger.label,
            mode: nlmPacketMode,
            ledger: activeLedger,
          });
        } else {
          compiled = CommandCenterCore.compileNotebookLMStudioPacket(scopeCtx.items, {
            taxonomy: api.resolveTaxonomy(),
            triageCore: TriageCore,
            scopeName: scopeCtx.scopeName,
            notebookLabel: activeLedger.label,
            mode: nlmPacketMode,
            ledger: activeLedger,
          });
        }
        nlmCompiledPreview = compiled.markdown;
        const savedPath = await api.exportNotebookLMPacketViaPicker(window, compiled);
        if (savedPath) {
          const bundleNote = compiled.bundleCount > 1 ? ` · ${compiled.bundleCount} bundles` : "";
          showStatus(
            `📦 Exported ${compiled.isDelta ? "Delta" : "Full"} Packet (${compiled.itemCount} source${compiled.itemCount === 1 ? "" : "s"}${bundleNote}): ${savedPath}. Click "✓ Mark Synced After Upload" once uploaded to NotebookLM.`
          );
        } else {
          render();
        }
      } catch (e) {
        showStatus(`Compile packet failed: ${e.message}`, true);
      }
    });

    const copyPktBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn", title: "Copies compiled [p. X | @citekey] NotebookLM packet to clipboard", "aria-label": "Copies compiled [p. X | @citekey] NotebookLM packet to clipboard" }, "📋 Copy Packet");
    copyPktBtn.addEventListener("click", async () => {
      let compiled;
      if (nlmPacketDepth === "fulltext") {
        const hydrated = typeof api.hydrateZoteroItemsForFullTextNotebookLM === "function"
          ? await api.hydrateZoteroItemsForFullTextNotebookLM(scopeCtx.items)
          : scopeCtx.items;
        compiled = CommandCenterCore.compileFullTextNotebookLMBundles(hydrated, {
          scopeName: scopeCtx.scopeName,
          notebookLabel: activeLedger.label,
          mode: nlmPacketMode,
          ledger: activeLedger,
        });
      } else {
        compiled = CommandCenterCore.compileNotebookLMStudioPacket(scopeCtx.items, {
          taxonomy: api.resolveTaxonomy(),
          triageCore: TriageCore,
          scopeName: scopeCtx.scopeName,
          notebookLabel: activeLedger.label,
          mode: nlmPacketMode,
          ledger: activeLedger,
        });
      }
      nlmCompiledPreview = compiled.markdown;
      copyToClipboard(compiled.markdown);
      showStatus(`📋 Copied ${compiled.itemCount}-source NotebookLM packet to clipboard.`);
    });

    const markTargetItems = nlmPacketMode === "delta" ? delta.deltaItems : scopeCtx.items;
    const markBtn = h(
      "button",
      {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-ok",
        disabled: markTargetItems.length === 0 ? "true" : null,
        title: `Explicitly confirm you uploaded these ${markTargetItems.length} source(s) into "${activeLedger.label}"`,
      },
      "✓ Mark Synced After Upload"
    );
    markBtn.addEventListener("click", () => {
      const stamped = api.markActiveNotebookLMLedgerSynced(markTargetItems);
      showStatus(
        `✓ Marked ${markTargetItems.length} source(s) synced in "${stamped.label}" (${Object.keys(stamped.syncedHashes).length} total tracked).`
      );
    });

    actRow.append(modePills, depthPills, compileBtn, copyPktBtn, markBtn);
    pktCard.appendChild(actRow);

    if (nlmCompiledPreview) {
      const prevDet = h("details", { cls: "tpt-cc-snapshots-tray tpt-cc-mt-8" });
      prevDet.appendChild(h("summary", {}, "Preview Compiled [p. X | @citekey] Packet Markdown"));
      prevDet.appendChild(
        h(
          "pre",
          { cls: "tpt-cc-rubric-pre tpt-cc-nlm-pre" },
          nlmCompiledPreview.slice(0, 6000) + (nlmCompiledPreview.length > 6000 ? "\n…(truncated in preview)" : "")
        )
      );
      pktCard.appendChild(prevDet);
    }
    container.appendChild(pktCard);

    // Card 2: 8-Template Grounded Prompt Workbench
    const prmCard = h("div", { cls: "tpt-cc-card tpt-cc-mt-12" });
    prmCard.appendChild(h("h3", { cls: "tpt-cc-card-title" }, "2. Grounded Prompt Workbench (8 Live Context-Aware Templates)"));

    const activeTplId = CommandCenterCore.normalizeNotebookLMTemplateId(nlmActiveTemplateId);
    const activeTplMeta =
      CommandCenterCore.NOTEBOOKLM_TEMPLATES.find((t) => t.id === activeTplId) ||
      CommandCenterCore.NOTEBOOKLM_TEMPLATES[0];

    const tplShell = h("div", { cls: "tpt-cc-chart-tabs-shell tpt-cc-subtab-shell tpt-cc-mb-8" });
    tplShell.appendChild(h("span", { cls: "tpt-cc-chart-tabs-kicker" }, "PROMPT TEMPLATES (8 LIVE)"));
    const tplPills = h("div", { cls: "tpt-cc-chart-tabs tpt-cc-nlm-tpl-pills", role: "tablist" });
    for (const tpl of CommandCenterCore.NOTEBOOKLM_TEMPLATES) {
      const trackPrefix = tpl.id === "track_b_epoche" || tpl.id === "track_a_b_triangulation" ? "" : "Track A (Objective-Framed) · ";
      const pBtn = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-chart-tab${activeTplId === tpl.id ? " is-active" : ""}`,
          title: `${trackPrefix}${tpl.description}`,
        },
        tpl.shortLabel
      );
      pBtn.addEventListener("click", () => {
        nlmActiveTemplateId = tpl.id;
        render();
      });
      tplPills.appendChild(pBtn);
    }
    tplShell.appendChild(tplPills);
    prmCard.appendChild(tplShell);

    const ctxTelemetry = h("div", { cls: "tpt-cc-callout tpt-cc-mb-8" });
    if (activeTplId === "track_b_epoche") {
      ctxTelemetry.append(
        h("strong", {}, "🔭 Epoché Bracketing Active: "),
        h("span", {}, "Your Research Objectives and lenses are deliberately withheld from this prompt to surface unframed themes without confirmation bias.")
      );
    } else {
      const conMsg = constellation.available
        ? `${constellation.clashes.length} Constellation clash(es) & ${constellation.bridges.length} Swanson bridge(s) live`
        : constellation.installed
        ? "Constellation not open on a library scope yet (using verified Triage passages; open Constellation to inject live graph edges)"
        : "Constellation optional (using verified Triage passages)";
      ctxTelemetry.append(
        h("strong", {}, "Live Grounding Telemetry: "),
        h("span", {}, `${activeObjectives.length} active Objective(s) · ${scopeCtx.slot2Limitations.length} Slot-2 limitation(s) · ${scopeCtx.slot7Gaps.length} Slot-7 gap(s) · ${conMsg}.`)
      );
    }
    prmCard.appendChild(ctxTelemetry);

    const livePromptText = CommandCenterCore.generateNotebookLMPrompt(activeTplId, {
      scopeName: scopeCtx.scopeName,
      isDelta: nlmPacketMode === "delta",
      deltaCount: delta.deltaCount,
      totalSources: scopeCtx.items.length,
      items: scopeCtx.items,
      objectives: activeObjectives,
      slot2Limitations: scopeCtx.slot2Limitations,
      slot7Gaps: scopeCtx.slot7Gaps,
      blindSpots: stats.blindSpots || [],
      authorConcentration: stats.authorConcentration || null,
      constellation,
    });

    const prmActs = h("div", { cls: "tpt-cc-btn-row tpt-cc-mb-8" });
    const cpPrm = h("button", { type: "button", cls: "tpt-cc-mini-btn tpt-cc-btn-cta" }, "📋 Copy Prompt");
    cpPrm.addEventListener("click", () => {
      copyToClipboard(livePromptText);
      showStatus(`📋 Copied "${activeTplMeta.label}" prompt to clipboard.`);
    });
    const svPrm = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "💾 Export Prompt (.md)");
    svPrm.addEventListener("click", async () => {
      const p = await api.exportNotebookLMPromptViaPicker(window, livePromptText, {
        templateId: activeTplId,
        scopeName: scopeCtx.scopeName,
      });
      if (p) showStatus(`💾 Saved prompt: ${p}`);
    });
    const svAllPrm = h(
      "button",
      {
        type: "button",
        cls: "tpt-cc-mini-btn tpt-cc-btn-accent",
        title: "Generate and export all 8 live context-aware NotebookLM prompts into one Markdown file",
      },
      `📚 Save ALL Prompts (${CommandCenterCore.NOTEBOOKLM_TEMPLATES.length})`
    );
    svAllPrm.addEventListener("click", async () => {
      const allPrompts = CommandCenterCore.NOTEBOOKLM_TEMPLATES.map((tpl) => ({
        id: tpl.id,
        label: tpl.label,
        description: tpl.description,
        text: CommandCenterCore.generateNotebookLMPrompt(tpl.id, {
          scopeName: scopeCtx.scopeName,
          isDelta: nlmPacketMode === "delta",
          deltaCount: delta.deltaCount,
          totalSources: scopeCtx.items.length,
          items: scopeCtx.items,
          objectives: activeObjectives,
          slot2Limitations: scopeCtx.slot2Limitations,
          slot7Gaps: scopeCtx.slot7Gaps,
          blindSpots: stats.blindSpots || [],
          authorConcentration: stats.authorConcentration || null,
          constellation,
        }),
      }));
      const p = await api.exportAllNotebookLMPromptsViaPicker(window, allPrompts, {
        scopeName: scopeCtx.scopeName,
      });
      if (p) showStatus(`📚 Saved all ${allPrompts.length} NotebookLM prompts: ${p}`);
    });
    const popPrm = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn", title: "Open this NotebookLM prompt in a resizable stand-alone editor" },
      "⤢ Pop Out"
    );
    popPrm.addEventListener("click", () => {
      textPopoutSpec = {
        title: `NotebookLM Prompt — ${activeTplMeta.label}`,
        subtitle: activeTplMeta.description,
        text: livePromptText,
        editable: true,
        saveLabel: "💾 Export Prompt (.md)",
        onSave: async (editedText) => {
          const p = await api.exportNotebookLMPromptViaPicker(window, editedText, {
            templateId: activeTplId,
            scopeName: scopeCtx.scopeName,
          });
          if (p) {
            textPopoutSpec = null;
            showStatus(`💾 Saved prompt: ${p}`);
          }
        },
      };
      render();
    });
    prmActs.append(cpPrm, svPrm, svAllPrm, popPrm, h("span", { cls: "tpt-cc-muted" }, activeTplMeta.description));
    prmCard.appendChild(prmActs);
    prmCard.appendChild(h("pre", { cls: "tpt-cc-rubric-pre tpt-cc-nlm-pre" }, livePromptText));
    container.appendChild(prmCard);

    // Card 3: Return Verification Loop -> Save Synthesis as Zotero Standalone Note (#notebooklm-synthesis)
    const retCard = h("div", { cls: "tpt-cc-card tpt-cc-mt-12" });
    retCard.appendChild(
      h("h3", { cls: "tpt-cc-card-title" }, "3. 📥 Capture & Verify NotebookLM Synthesis (Save as Zotero Standalone Note)")
    );
    retCard.appendChild(
      h(
        "div",
        { cls: "tpt-cc-muted tpt-cc-mb-8" },
        "Paste NotebookLM's synthesis below. Every @citekey and [p. X | @citekey] token resolves into clickable zotero://select/... links, flags unanchored bare direct quotes, and saves as a Zotero Standalone Note (#notebooklm-synthesis) indexed in Research Assets."
      )
    );

    const tRow = h("div", { cls: "tpt-cc-form-row" });
    tRow.appendChild(h("span", { cls: "tpt-cc-muted" }, "Synthesis Title:"));
    const titleIn = h("input", {
      type: "text",
      cls: "tpt-cc-input tpt-cc-flex-grow",
      placeholder: `NotebookLM Synthesis — ${scopeCtx.scopeName}`,
      value: nlmSynthesisTitle,
    });
    titleIn.addEventListener("input", () => {
      nlmSynthesisTitle = titleIn.value;
    });
    tRow.appendChild(titleIn);
    const popSynth = h(
      "button",
      { type: "button", cls: "tpt-cc-mini-btn", title: "Open the NotebookLM synthesis paste/editor box in a resizable stand-alone dialog" },
      "⤢ Pop Out"
    );
    popSynth.addEventListener("click", () => {
      textPopoutSpec = {
        title: "Capture & Verify NotebookLM Synthesis",
        subtitle: "Paste or refine NotebookLM's response with [p. X | @citekey] anchors (changes sync live back to the studio).",
        text: nlmSynthesisRaw,
        editable: true,
        placeholder: 'Paste NotebookLM response containing [p. 14 | @author2024] anchors and verbatim "..." quotes…',
        onInput: (val) => {
          nlmSynthesisRaw = val;
        },
      };
      render();
    });
    tRow.appendChild(popSynth);
    retCard.appendChild(tRow);

    const synthArea = h(
      "textarea",
      {
        cls: "tpt-cc-textarea tpt-cc-nlm-textarea",
        rows: "7",
        placeholder: 'Paste NotebookLM response containing [p. 14 | @author2024] anchors and verbatim "..." quotes…',
      },
      nlmSynthesisRaw
    );
    synthArea.value = nlmSynthesisRaw;
    synthArea.addEventListener("input", () => {
      nlmSynthesisRaw = synthArea.value;
    });
    retCard.appendChild(synthArea);

    const retActs = h("div", { cls: "tpt-cc-btn-row tpt-cc-mt-8" });
    const saveNoteBtn = h(
      "button",
      { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta" },
      scopeCtx.caps && !scopeCtx.caps.canWriteNotes
        ? "📥 Export Linked Synthesis Locally (.md)"
        : "📥 Save Synthesis as Zotero Standalone Note (#notebooklm-synthesis)"
    );
    saveNoteBtn.addEventListener("click", async () => {
      const raw = String(nlmSynthesisRaw || "").trim();
      if (!raw) {
        showStatus("Paste a NotebookLM synthesis response first.", true);
        return;
      }
      try {
        const effTitle = String(nlmSynthesisTitle || "").trim() || `${scopeCtx.scopeName} Synthesis`;
        const saved = await api.saveNotebookLMSynthesisAsZoteroNote(raw, {
          title: effTitle,
          notebookLabel: activeLedger.label,
          templateId: activeTplId,
          scopeName: scopeCtx.scopeName,
          libraryID: libID,
          collectionID: scopeCtx.collectionID || null,
          citekeyMap: scopeCtx.citekeyMap,
          win: window,
        });
        nlmLastSavedSynthesis = saved;
        if (saved.savedAsNote) {
          await refreshData({ rescanLibrary: true });
          const qw = saved.resolved.unverifiedBareQuotes.length;
          showStatus(
            `📥 Saved Zotero Standalone Note (#notebooklm-synthesis · ${saved.resolved.citedKeys.length} cited source(s)${qw ? ` · ${qw} bare quote(s) flagged` : ""}).`
          );
        } else if (saved.localPath) {
          showStatus(`📥 Read-Only Group: Saved linked synthesis locally to ${saved.localPath}.`);
        }
      } catch (e) {
        showStatus(`Save synthesis failed: ${e.message}`, true);
      }
    });
    retActs.appendChild(saveNoteBtn);

    if (nlmLastSavedSynthesis && nlmLastSavedSynthesis.noteID) {
      const openNoteBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-accent" }, "📄 Open Synthesis Note in Zotero");
      openNoteBtn.addEventListener("click", () => api.openZoteroAsset(nlmLastSavedSynthesis.noteID));
      retActs.appendChild(openNoteBtn);
      if (window.AporiaPipelineGuideZotero && typeof window.AporiaPipelineGuideZotero.pairZoteroButtonWithPopout === "function") {
        window.AporiaPipelineGuideZotero.pairZoteroButtonWithPopout(
          document,
          openNoteBtn,
          () => api.openZoteroAsset(nlmLastSavedSynthesis.noteID, { openInWindow: true }),
          { title: "Open Synthesis Note in a standalone Zotero Note Editor window" }
        );
      }
    }

    const auditBtn = h(
      "button",
      {
        type: "button",
        cls: "tpt-cc-btn",
        title: "Audit pasted synthesis or latest saved note for verbatim quotes & citations via Citation Provenance (Layer 4)",
      },
      "🛡️ Audit Claims & Quotes"
    );
    auditBtn.addEventListener("click", () => {
      const zHost = io && io.Zotero ? io.Zotero : (typeof Zotero !== "undefined" ? Zotero : null);
      const cp = zHost && (zHost.CitationProvenance || (zHost.ResearcherSuiteRegistry && typeof zHost.ResearcherSuiteRegistry.getPlugin === "function" ? zHost.ResearcherSuiteRegistry.getPlugin("zotero-citation-provenance") : null));
      const cpOpenAudit = (cp && (cp.api?.openAuditWindow || cp.openAuditWindow)) || null;
      const cpOpenWin = (cp && (cp.api?.openWindow || cp.openWindow)) || null;
      if (!cp || (!cpOpenAudit && !cpOpenWin)) {
        showStatus("Install Citation Provenance (zotero-citation-provenance) to run Layer 4 quote verification.", true);
        return;
      }
      const raw = String(nlmSynthesisRaw || "").trim();
      const title = String(nlmSynthesisTitle || "").trim() || `${scopeCtx.scopeName} Synthesis`;
      try {
        if (cpOpenAudit) {
          cpOpenAudit.call(cp.api || cp, { text: raw || undefined, noteID: !raw && nlmLastSavedSynthesis ? nlmLastSavedSynthesis.noteID : undefined, title, parentWin: window });
        } else {
          cpOpenWin.call(cp.api || cp);
        }
        showStatus("Opened Citation Provenance.");
      } catch (err) {
        showStatus(`Could not open Citation Provenance: ${err.message || err}`, true);
      }
    });
    retActs.appendChild(auditBtn);
    retCard.appendChild(retActs);

    if (nlmLastSavedSynthesis && nlmLastSavedSynthesis.resolved) {
      const r = nlmLastSavedSynthesis.resolved;
      const banner = h("div", {
        cls: r.hasUnverifiedQuotes ? "tpt-cc-callout tpt-cc-mt-8" : "tpt-cc-callout tpt-cc-callout-ok tpt-cc-mt-8",
      });
      banner.append(
        h(
          "strong",
          {},
          r.hasUnverifiedQuotes
            ? `⚠️ Provenance Pre-Flight (${r.unverifiedBareQuotes.length} unanchored bare quote${r.unverifiedBareQuotes.length === 1 ? "" : "s"}): `
            : "✓ Citation Links Resolved: "
        ),
        h(
          "span",
          {},
          `${r.resolvedLinkCount} clickable zotero://select/... link(s) across ${r.citedKeys.length} unique @citekey(s) — indexed in Research Assets under 📚 NotebookLM.`
        )
      );
      retCard.appendChild(banner);
    }

    container.appendChild(retCard);
  }

  function renderChronicleTab(container) {
    const core = (typeof AporiaPipelineGuideCore !== "undefined" && AporiaPipelineGuideCore) ||
      (typeof AporiaPipelineGuideZotero !== "undefined" && AporiaPipelineGuideZotero.getCore && AporiaPipelineGuideZotero.getCore());
    const zHost = (io && io.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
    if (!core || typeof AporiaPipelineGuideZotero === "undefined" || typeof AporiaPipelineGuideZotero.getZoteroChronicleRuntime !== "function") {
      const fallback = h("div", { cls: "tpt-cc-card" });
      fallback.appendChild(h("h3", { cls: "tpt-cc-card-title" }, "📜 Study Chronicle"));
      fallback.appendChild(h("div", { cls: "tpt-cc-muted" }, "Study Chronicle runtime is initializing."));
      container.appendChild(fallback);
      return;
    }

    const zRt = AporiaPipelineGuideZotero.getZoteroChronicleRuntime(zHost, core);
    const store = zRt.getStore();
    const settings = store.settings;
    const chron = zRt.getDisplayedChronicle();
    const activeChron = zRt.getActiveChronicle();
    const inspecting = zRt.isInspecting();
    const traffic = zRt.getTrafficLights(chron);
    const theme = getUiTheme();
    const isLight = theme === "light";

    if (inspecting) {
      const ib = h("div", {
        cls: "tpt-cc-callout",
        style: "display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;",
      });
      const ibLeft = h("div", { style: "flex:1 1 320px;" });
      ibLeft.appendChild(h("strong", {}, `👁️ Read-Only Inspect Mode — Viewing "${chron.studyName}": `));
      ibLeft.appendChild(h("span", {}, `Your live active Zotero study remains "${activeChron.studyName}". `));
      const ibActs = h("div", { cls: "tpt-cc-btn-row" });
      const actBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta" }, "⚡ Make Entire Chronicle Active");
      actBtn.addEventListener("click", async () => {
        await zRt.activateStudyOrLevels(chron.studyId, null);
        showStatus(`Activated Study Chronicle "${chron.studyName}".`);
        render();
      });
      const backBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, `↩ Return to Active (${activeChron.studyName})`);
      backBtn.addEventListener("click", async () => {
        await zRt.selectForInspect(activeChron.studyId);
        render();
      });
      ibActs.append(actBtn, backBtn);
      if (typeof AporiaPipelineGuideZotero.createGuideIconButton === "function") {
        ibActs.appendChild(
          AporiaPipelineGuideZotero.createGuideIconButton(document, {
            compact: true,
            title: "Explain Read-Only Inspect Mode vs. Active Study Activation",
            onClick: () => {
              if (typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
                AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, "inspect");
              }
            },
          })
        );
      }
      ib.append(ibLeft, ibActs);
      container.appendChild(ib);
    }

    const topCard = h("div", { cls: "tpt-cc-card" });
    const bar = h("div", { style: "display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:10px;" });
    const nameFieldCol = h("div", { style: "display:flex;flex-direction:column;gap:4px;flex:1 1 320px;" });
    nameFieldCol.appendChild(h("label", {
      style: `font-size:10.5px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${isLight ? "#5b21b6" : "#a78bfa"};`,
    }, inspecting ? "INSPECTING STUDY (READ-ONLY)" : "ACTIVE RESEARCH STUDY"));
    const nameGroup = h("div", { style: "display:flex;align-items:center;gap:8px;flex-wrap:wrap;" });
    const nameInput = h("input", {
      type: "text",
      value: chron.studyName,
      placeholder: "Name your active research study…",
      style: `min-width:240px;flex:1 1 260px;max-width:440px;min-height:42px;height:42px;padding:7px 13px;font-size:15.5px;font-weight:700;border-radius:9px;border:1.5px solid ${isLight ? "rgba(109,40,217,0.58)" : "rgba(139,92,246,0.72)"};background:${isLight ? "#f5f3ff" : "rgba(124,58,237,0.15)"};color:${isLight ? "#4338ca" : "#ddd6fe"};${inspecting ? "opacity:0.75;cursor:not-allowed;" : ""}`,
    });
    nameInput.readOnly = inspecting;
    const editBtn = h("button", { type: "button", cls: "tpt-cc-btn", style: "height:34px;padding:0 12px;" }, "✏️ Rename");
    const syncRenameDirty = () => {
      if (inspecting) return;
      const dirty = core.sanitizeChronicleStudyName(nameInput.value) !== chron.studyName;
      editBtn.textContent = dirty ? "✓ Save Name" : "✏️ Rename";
      editBtn.classList.toggle("tpt-cc-btn-cta", dirty);
    };
    nameInput.addEventListener("input", syncRenameDirty);
    const doZRename = async () => {
      if (inspecting) return;
      const proposed = core.sanitizeChronicleStudyName(nameInput.value);
      if (proposed === chron.studyName) {
        try {
          nameInput.focus();
          nameInput.select();
        } catch (_) {}
        return;
      }
      chron.studyName = proposed;
      await zRt.updateSettings({});
      showStatus(`Saved Study Chronicle name: "${chron.studyName}".`);
      render();
    };
    nameInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); void doZRename(); }
    });
    editBtn.addEventListener("click", () => void doZRename());
    const newBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-cta", style: "height:34px;padding:0 14px;background:#7c3aed;border-color:#a78bfa;color:#ffffff;font-weight:700;" }, "➕ New");
    newBtn.addEventListener("click", async () => {
      const next = await zRt.createNewStudy(`Zotero Study ${Object.keys(store.studies).length + 1}`, true);
      chronFocusNameNextRender = true;
      showStatus(`Created active Study Chronicle "${next.studyName}".`);
      render();
    });
    if (inspecting) {
      nameGroup.append(nameInput, newBtn);
    } else {
      nameGroup.append(nameInput, editBtn, newBtn);
    }
    if (chronFocusNameNextRender && !inspecting) {
      chronFocusNameNextRender = false;
      window.setTimeout(() => {
        try {
          nameInput.focus();
          nameInput.select();
        } catch (_) {}
      }, 40);
    }
    nameFieldCol.appendChild(nameGroup);

    // Multi-Vault Cross-App Study Sync Ownership Pill (W2-ZP-21)
    const syncOwnershipRow = h("div", { style: "display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;" });
    const syncOwnText = !settings.chronicleCrossAppSync
      ? "🛡️ Isolated — Cross-App Zotero ↔ Obsidian Sync is OFF"
      : inspecting
      ? `🛡️ Isolated — Zotero active study is "${activeChron.studyName}" (read-only inspect)`
      : `🔗 Linked to Zotero study "${chron.studyName}" (${chron.studyId}) — strict same-studyId sync`;
    const syncOwnPill = h(
      "span",
      {
        cls: `tpt-cc-badge${settings.chronicleCrossAppSync && !inspecting ? " tpt-cc-badge-ok" : ""}`,
        "data-chronicle-sync-pill": "1",
        title: settings.chronicleCrossAppSync
          ? "Cross-App Sync only merges Obsidian & Zotero chronicles that share the exact same studyId — unrelated vaults stay strictly isolated."
          : "Enable Cross-App Sync below to share this study's stages with Obsidian vaults using the same studyId.",
      },
      syncOwnText
    );
    syncOwnershipRow.appendChild(syncOwnPill);
    nameFieldCol.appendChild(syncOwnershipRow);

    const acts = h("div", { style: "display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;width:100%;" });
    const snapBtn = h("button", {
      type: "button",
      cls: "tpt-cc-btn",
      disabled: inspecting ? "true" : null,
      title: inspecting ? "Switch out of 👁️ Read-Only Inspect Mode to snapshot active Zotero stages" : "Capture live telemetry across all installed Zotero stages",
      style: `border:1.5px solid #8b5cf6;background:rgba(124,58,237,0.08);color:${isLight ? "#5b21b6" : "#c4b5fd"};font-weight:700;`,
    }, "🔄 Snapshot Active Zotero Levels");
    snapBtn.addEventListener("click", async () => {
      if (inspecting) return;
      const res = await zRt.captureAllInstalledLevels();
      const recLevels = (res && res.chronicle && res.chronicle.levels) || {};
      const capturedCodes = core.CHRONICLE_LEVEL_SPECS.filter((sp) => recLevels[sp.code] && recLevels[sp.code].hasRun).map((sp) => sp.code);
      const unrunCodes = core.CHRONICLE_LEVEL_SPECS.filter((sp) => !(recLevels[sp.code] && recLevels[sp.code].hasRun)).map((sp) => sp.code);
      showStatus(
        `Captured ${res.capturedCount} active Zotero stage(s) into "${res.chronicle.studyName}" · Captured: ${capturedCodes.join(", ") || "none"}${unrunCodes.length ? ` · Unrun: ${unrunCodes.join(", ")}` : ""}.`
      );
      render();
    });
    const cpFullBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "📘 Copy Overall Chronicle (.md)");
    cpFullBtn.addEventListener("click", () => {
      const md = core.formatOverallStudyChronicleMD(chron);
      copyToClipboard(md);
      showStatus("Copied Overall Study Chronicle (.md) to clipboard.");
    });
    const saveFullBtn = h("button", {
      type: "button",
      cls: "tpt-cc-btn",
      title: "Save Overall Study Chronicle Markdown (.md) to disk",
    }, "💾 Save .md…");
    saveFullBtn.addEventListener("click", async () => {
      if (typeof api.saveTextFileViaPicker !== "function") return;
      try {
        const md = core.formatOverallStudyChronicleMD(chron);
        const fname = `${chron.studyName || "Study"} — Study Chronicle.md`;
        const saved = await api.saveTextFileViaPicker(window, fname, md, {
          title: "Save Overall Study Chronicle (.md)",
          filterLabel: "Markdown Files (*.md)",
          filterMask: "*.md",
        });
        if (saved) showStatus(`Saved Overall Study Chronicle to ${saved}.`);
      } catch (err) {
        showStatus(`⚠️ Could not save Study Chronicle: ${(err && err.message) || err}`, true);
      }
    });
    const cpMethodsBtn = h("button", { type: "button", cls: "tpt-cc-btn", style: "display:inline-flex;align-items:center;gap:6px;" });
    if (typeof AporiaPipelineGuideZotero.createCopySheetsSvg === "function") {
      cpMethodsBtn.appendChild(AporiaPipelineGuideZotero.createCopySheetsSvg(document, 14));
    }
    cpMethodsBtn.appendChild(h("span", {}, "Copy Methods Appendix"));
    cpMethodsBtn.addEventListener("click", () => {
      const md = core.buildChronicleMethodsAppendixMD(chron, traffic);
      copyToClipboard(md);
      showStatus("Copied $0.00 Reproducible Workflow & Audit Appendix to clipboard.");
    });
    const curCart = ensureShareCart();
    const chronInCart = Boolean(curCart.ingredients.includeStudyChronicle);
    const addChronCartBtn = h(
      "button",
      {
        type: "button",
        cls: `tpt-cc-btn aa-zshare-toggle-btn${chronInCart ? " is-loaded-toggle" : ""}`,
        "aria-pressed": chronInCart ? "true" : "false",
        title: chronInCart
          ? "Study Chronicle (.md + Funnel .svg + Appendix) is staged in Share Kit Cart (/06_Study_Chronicle/) — click to remove"
          : "Stage the Overall Study Chronicle (.md), Executive Funnel (.svg), and Methods Appendix (.md) into your Share Kit Cart (/06_Study_Chronicle/)",
      },
      chronInCart ? "✓ In Share Kit" : "🎁 + Share Kit"
    );
    addChronCartBtn.addEventListener("click", () => {
      const c = ensureShareCart();
      const nextVal = !Boolean(c.ingredients.includeStudyChronicle);
      shareCart = Object.assign({}, c, {
        activeRecipe: "custom_bundle",
        ingredients: Object.assign({}, c.ingredients, { includeStudyChronicle: nextVal }),
      });
      showStatus(
        nextVal
          ? `Added "${chron.studyName}" Study Chronicle (.md + Funnel .svg + Appendix) to Share Kit Cart (/06_Study_Chronicle/).`
          : "Removed Study Chronicle from Share Kit Cart."
      );
      render();
    });
    acts.append(snapBtn, cpFullBtn, saveFullBtn, addChronCartBtn, cpMethodsBtn);
    if (store.activationUndoStack && store.activationUndoStack.length > 0) {
      const undoBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, `↩ Undo Activation (${store.activationUndoStack.length})`);
      undoBtn.addEventListener("click", async () => {
        await zRt.undoLastActivation();
        showStatus("Restored prior Study Chronicle activation.");
        render();
      });
      acts.appendChild(undoBtn);
    }
    bar.append(nameFieldCol, acts);
    topCard.appendChild(bar);
    container.appendChild(topCard);

    const focusChronicleCard = (code) => {
      const cardEl = code ? container.querySelector(`[data-chronicle-card="${code}"]`) : null;
      if (!cardEl) return false;
      if (typeof cardEl.scrollIntoView === "function") {
        cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      if (cardEl.style) {
        cardEl.style.outline = "2px solid #8b5cf6";
        if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
          window.setTimeout(() => { try { cardEl.style.outline = ""; } catch (_) {} }, 1100);
        }
      }
      return true;
    };

    // Interactive Visual Funnel (single canonical 8-stage pipeline diagram with click + keyboard scroll onto stage cards)
    const vizCard = h("div", { cls: "tpt-cc-card" });
    const funnelWrap = h("div", {});
    try {
      const parsedF = new DOMParser().parseFromString(core.renderChronicleExecutiveFunnelSVG(chron, traffic, theme), "image/svg+xml");
      if (parsedF && parsedF.documentElement) {
        const importedFunnel = document.importNode(parsedF.documentElement, true);
        if (typeof importedFunnel.querySelectorAll === "function") {
          for (const node of importedFunnel.querySelectorAll("[data-chronicle-level]")) {
            node.setAttribute("tabindex", "0");
            node.setAttribute("role", "button");
          }
        }
        const onFunnelActivate = (ev) => {
          const hit = ev.target && typeof ev.target.closest === "function" ? ev.target.closest("[data-chronicle-level]") : null;
          if (!hit) return;
          const code = hit.getAttribute("data-chronicle-level");
          focusChronicleCard(code);
        };
        importedFunnel.addEventListener("click", onFunnelActivate);
        importedFunnel.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            onFunnelActivate(ev);
          }
        });
        funnelWrap.appendChild(importedFunnel);
      }
    } catch (_) {}
    vizCard.appendChild(funnelWrap);
    container.appendChild(vizCard);

    // Helper: Bento card header with upper-right ? button opening authoritative 6-tab Study Chronicle Guide
    const mkChronCardHeader = (bentoKind, titleTxt, helpTabId, helpTip) => {
      const hdr = h("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;" });
      const left = h("div", { style: "display:flex;align-items:center;gap:8px;min-width:0;" });
      if (typeof core.renderChronicleRailBentoSVG === "function") {
        const bBox = h("div", { style: "display:inline-flex;align-items:center;line-height:0;flex-shrink:0;" });
        try {
          const parsedB = new DOMParser().parseFromString(core.renderChronicleRailBentoSVG(bentoKind, theme), "image/svg+xml");
          if (parsedB && parsedB.documentElement) bBox.appendChild(document.importNode(parsedB.documentElement, true));
        } catch (_) {}
        left.appendChild(bBox);
      }
      left.appendChild(h("h3", { cls: "tpt-cc-card-title", style: "margin:0;" }, titleTxt));
      hdr.appendChild(left);
      if (typeof AporiaPipelineGuideZotero.createGuideIconButton === "function") {
        hdr.appendChild(AporiaPipelineGuideZotero.createGuideIconButton(document, {
          compact: true,
          title: helpTip,
          onClick: () => {
            if (typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
              AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, helpTabId);
            }
          },
        }));
      }
      return hdr;
    };

    // Settings & Paste-Import Card
    const cfgCard = h("div", { cls: "tpt-cc-card" });
    cfgCard.appendChild(mkChronCardHeader(
      "controls",
      "Chronicle & Sentinel",
      "lights",
      "Open Study Chronicle Guide — Loading, Inspect Mode, Traffic Lights & Sentinel Watch"
    ));
    const cfgRow = h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0;" });
    const mkCb = (labelTxt, val, onToggle) =>
      mountZccAvionicsRocker(null, {
        compact: true,
        label: labelTxt,
        value: Boolean(val),
        onChange: (v) => onToggle(Boolean(v)),
      });
    cfgRow.append(
      mkCb("Auto-save stage runs", settings.chronicleAutoSaveInternal, async (v) => { await zRt.updateSettings({ chronicleAutoSaveInternal: v }); render(); }),
      mkCb("Auto-activate on import", settings.chronicleAutoActivateOnImport, async (v) => { await zRt.updateSettings({ chronicleAutoActivateOnImport: v }); render(); }),
      mkCb(`Cross-App Zotero ↔ Obsidian Sync (:${getLiveZoteroPort()})`, settings.chronicleCrossAppSync, async (v) => { await zRt.updateSettings({ chronicleCrossAppSync: v }); render(); })
    );
    mountZccAvionicsSelect(cfgRow, {
      compact: true,
      heading: "LIBRARY SENTINEL STALE WATCH",
      value: settings.sentinelStaleMode || "auto",
      options: [
        { value: "auto", label: "Sentinel Stale Watch: Auto (Active Study)" },
        { value: "on", label: "Sentinel Stale Watch: On (All Chronicles)" },
        { value: "off", label: "Sentinel Stale Watch: Off" },
      ],
      onChange: async (v) => {
        await zRt.updateSettings({ sentinelStaleMode: v });
        render();
      },
    });
    cfgCard.appendChild(cfgRow);

    // Saved Chronicles Selector + Filter + Paste/Disk Import (.md / .zip)
    const studiesList = Object.values(store.studies);
    if (studiesList.length >= 2) {
      const sRow = h("div", { cls: "tpt-cc-btn-row", style: "margin-top:6px;" });
      const sInp = h("input", {
        type: "search",
        cls: "tpt-cc-search-input",
        placeholder: `Filter ${studiesList.length} saved Study Chronicles…`,
        value: chronStudySearch,
        style: "max-width:300px;",
      });
      sInp.addEventListener("input", () => {
        chronStudySearch = sInp.value;
        render();
      });
      sRow.appendChild(sInp);
      if (chronStudySearch.trim()) {
        const clrS = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "✕ Clear Search");
        clrS.addEventListener("click", () => {
          chronStudySearch = "";
          render();
        });
        sRow.appendChild(clrS);
      }
      cfgCard.appendChild(sRow);
    }
    const qChron = String(chronStudySearch || "").trim().toLowerCase();
    const filteredStudies = qChron
      ? studiesList.filter((stItem) => String(stItem.studyName || "").toLowerCase().includes(qChron))
      : studiesList;
    const studyPills = h("div", { style: "display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;" });
    if (!filteredStudies.length) {
      const emptyRow = h("div", { cls: "tpt-cc-btn-row" });
      emptyRow.appendChild(h("span", { cls: "tpt-cc-muted" }, `No saved Chronicles match "${chronStudySearch}".`));
      const clrBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "Clear Search");
      clrBtn.addEventListener("click", () => {
        chronStudySearch = "";
        render();
      });
      emptyRow.appendChild(clrBtn);
      studyPills.appendChild(emptyRow);
    } else {
      for (const stItem of filteredStudies) {
        const stT = zRt.getTrafficLights(stItem);
        const b = h(
          "button",
          {
            type: "button",
            cls: `tpt-cc-btn${stItem.studyId === chron.studyId ? " tpt-cc-btn-cta" : ""}`,
          },
          `${stT.overallGlyph} ${stItem.studyName} (${stT.completedCount}/${stT.totalStages})${stItem.studyId === store.activeStudyId ? " · ⚡" : ""}`
        );
        b.addEventListener("click", async () => {
          await zRt.selectForInspect(stItem.studyId);
          render();
        });
        studyPills.appendChild(b);
      }
    }
    cfgCard.appendChild(studyPills);

    // Paste / Disk Import Overall Chronicle, Level Slice (.md), or Share Kit (.zip) — defaults strictly to Read-Only Inspect
    const impDetails = h("details", { style: "margin-top:10px;padding-top:8px;border-top:1px solid rgba(148,163,184,0.22);" });
    const impSum = h("summary", { style: "cursor:pointer;font-size:11.5px;font-weight:700;display:flex;align-items:center;gap:6px;" });
    impSum.appendChild(h("span", {}, "📂 Import Colleague Study Chronicle, Level Slice (.md), or Share Kit (.zip)"));
    if (typeof AporiaPipelineGuideZotero.createGuideIconButton === "function") {
      const impHelp = AporiaPipelineGuideZotero.createGuideIconButton(document, {
        compact: true,
        title: "Open Study Chronicle Guide — Loading Colleague Chronicles & Read-Only Inspect Isolation",
        onClick: (ev) => {
          if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
          if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
          if (typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
            AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, "inspect");
          }
        },
      });
      impSum.appendChild(impHelp);
    }
    impDetails.appendChild(impSum);
    const impArea = h("textarea", {
      rows: "4",
      placeholder: "Paste Overall Study Chronicle (.md) or single-level slice (Study L2.md) here, or click Load Chronicle .md / .zip From Disk…",
      style: "width:100%;margin-top:6px;padding:6px 8px;font-family:monospace;font-size:10.5px;",
    });
    let impActivateNow = Boolean(settings.chronicleAutoActivateOnImport);
    const impBar = h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px;" });
    const impCbLbl = mkCb("Make Active immediately", impActivateNow, (v) => { impActivateNow = v; });
    const impBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, "📂 Load Pasted Study");
    impBtn.addEventListener("click", async () => {
      if (!String(impArea.value || "").trim()) {
        showStatus("⚠️ Paste an Overall Study Chronicle (.md) or L0–L5 stage slice first.", true);
        return;
      }
      const res = await zRt.importMarkdownText(impArea.value, { activate: impActivateNow });
      if (res.ok) {
        showStatus(
          res.mode === "activated"
            ? `Imported & activated "${res.chronicle.studyName}".`
            : `Opened "${res.chronicle.studyName}" in 👁️ Read-Only Inspect Mode.`
        );
        render();
      } else {
        showStatus(`⚠️ ${res.error}`, true);
      }
    });
    const impDiskBtn = h("button", { type: "button", cls: "tpt-cc-btn tpt-cc-btn-accent" }, "💻 Load Chronicle .md / .zip From Disk…");
    impDiskBtn.addEventListener("click", async () => {
      if (typeof api.loadChronicleFileViaPicker !== "function") return;
      try {
        const picked = await api.loadChronicleFileViaPicker(window);
        if (!picked || !picked.text) return;
        const res = await zRt.importMarkdownText(picked.text, { activate: impActivateNow });
        if (res.ok) {
          showStatus(
            res.mode === "activated"
              ? `Loaded ${picked.fromZip ? "bundled .zip " : ""}"${res.chronicle.studyName}" & activated.`
              : `Loaded ${picked.fromZip ? "bundled .zip " : ""}"${res.chronicle.studyName}" in 👁️ Read-Only Inspect Mode.`
          );
          render();
        } else {
          showStatus(`⚠️ ${res.error}`, true);
        }
      } catch (err) {
        showStatus(`⚠️ ${(err && err.message) || err}`, true);
      }
    });
    impBar.append(impCbLbl, impBtn, impDiskBtn);
    impDetails.append(impArea, impBar);
    cfgCard.appendChild(impDetails);
    container.appendChild(cfgCard);

    // Contextual ↗ Open companion launcher resolver (all L0 → L5 Zotero companions via ResearcherSuiteRegistry)
    const resolveChronicleStageLauncher = (spec) => {
      const code = String((spec && spec.code) || "");
      const reg = zHost && zHost.ResearcherSuiteRegistry;
      const getRegPlugin = (pid) => (reg && typeof reg.getPlugin === "function" ? reg.getPlugin(pid) : null);
      if (code === "L2") {
        return {
          disabled: false,
          title: "Open Taxonomy Triage Objectives & Triage workspace",
          open: () => {
            activeTab = "objectives";
            render();
            showStatus("Switched to Taxonomy Triage Objectives workspace.");
          },
        };
      }
      const mapByCode = {
        L0: { id: "zotero-library-sentinel", globalKey: "LibrarySentinel", name: "Library Sentinel" },
        L1: { id: "zotero-taxonomy-notetaker", globalKey: "TaxonomyNotetaker", name: "Taxonomy Note-Taker" },
        "L1.5": { id: "zotero-qualitative-studio", globalKey: "QualitativeStudio", name: "Qualitative Studio" },
        L3: { id: "zotero-taxonomy-constellation", globalKey: "TaxonomyConstellation", name: "Taxonomy Constellation" },
        "L3.5": { id: "zotero-evidence-loom", globalKey: "EvidenceLoom", name: "Evidence Loom" },
        L4: { id: "zotero-citation-provenance", globalKey: "CitationProvenance", name: "Citation Provenance" },
        L5: { id: "zotero-atelier-organon", globalKey: "AtelierOrganon", name: "Atelier Organon" },
      };
      const target = mapByCode[code];
      if (!target) {
        return { disabled: true, title: `No Zotero workspace launcher available for ${code}.`, open: null };
      }
      const regEntry = getRegPlugin(target.id);
      const hostMod = zHost && zHost[target.globalKey];
      const findOpener = () => {
        if (regEntry) {
          const directFn =
            regEntry.openWindow ||
            regEntry.openWorkspace ||
            regEntry.openAuditWindow ||
            regEntry.openConstellationWindow ||
            regEntry.openTagTreeWindow ||
            regEntry.openWorkbenchWindow ||
            regEntry.openSentinelWindow;
          if (typeof directFn === "function") {
            return () => directFn.call(regEntry, { parentWin: window });
          }
          if (typeof regEntry.getActions === "function") {
            try {
              const actsList = regEntry.getActions() || [];
              const preferred = actsList.find((a) => a && typeof a.run === "function" && /open|workspace|window|audit|workbench|constellation|digest|tree/i.test(String(a.label || ""))) || actsList.find((a) => a && typeof a.run === "function");
              if (preferred) return () => preferred.run(window);
            } catch (_) {}
          }
        }
        if (hostMod) {
          const directFn =
            hostMod.openWindow ||
            hostMod.openWorkspace ||
            hostMod.openAuditWindow ||
            hostMod.openConstellationWindow ||
            hostMod.openTagTreeWindow ||
            hostMod.openWorkbenchWindow ||
            hostMod.openSentinelWindow ||
            hostMod.api?.openAuditWindow ||
            hostMod.api?.openConstellationWindow ||
            hostMod.api?.openTagTreeWindow ||
            hostMod.api?.openDigestForCollectionOrLibrary ||
            hostMod.api?.openWorkbenchWindow ||
            hostMod.api?.openWorkspace;
          if (typeof directFn === "function") {
            const owner = hostMod.openWindow || hostMod.openWorkspace ? hostMod : hostMod.api || hostMod;
            return () => directFn.call(owner, { parentWin: window });
          }
        }
        return null;
      };
      const openFn = findOpener();
      if (openFn) {
        return {
          disabled: false,
          title: `Open ${target.name} (${code}) in Zotero`,
          open: () => {
            try {
              openFn();
              showStatus(`Opened ${target.name} (${code}).`);
            } catch (err) {
              showStatus(`⚠️ Could not open ${target.name}: ${(err && err.message) || err}`, true);
            }
          },
        };
      }
      return {
        disabled: true,
        title: `${target.name} is not installed in Zotero — install the Zotero companion add-on to launch ${code}.`,
        open: null,
      };
    };

    // 8 Stage Cards with Humanized Metrics, 9-Slot Swatches, ↗ Open Launchers & Single-Level Activate
    const activeTaxSlots = CommandCenterCore.normalizePaletteSlots(api.resolveTaxonomy().slots);
    const grid = h("div", { style: "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:auto;align-items:stretch;gap:10px;" });
    for (const spec of core.CHRONICLE_LEVEL_SPECS) {
      const lv = chron.levels[spec.code];
      const st = traffic.byLevel[spec.code];
      const c = h("div", {
        cls: "tpt-cc-card",
        "data-chronicle-card": spec.code,
        style: "display:flex;flex-direction:column;height:100%;transition:outline 0.18s ease;",
      });
      c.appendChild(h("h4", { style: "margin:0 0 4px;" }, `${st.glyph} ${spec.code} — ${spec.title} (${st.statusLabel})`));
      c.appendChild(h("div", { cls: "tpt-cc-muted" }, (lv && lv.hasRun && lv.headline) ? lv.headline : `No run recorded yet (${spec.pluginsLabel}).`));
      if (st.reasons && st.reasons.length) {
        c.appendChild(h("div", { cls: "tpt-cc-callout tpt-cc-mt-8" }, `🟠 ${st.reasons.join(" · ")}`));
      }
      if (spec.code === "L1" || spec.code === "L2") {
        const palSlots =
          Array.isArray(lv && lv.configSnapshot && lv.configSnapshot.palette) && lv.configSnapshot.palette.length
            ? CommandCenterCore.normalizePaletteSlots(lv.configSnapshot.palette)
            : activeTaxSlots;
        const swRow = h("div", { style: "display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-top:6px;" });
        for (const sl of palSlots) {
          const dot = makeDotEl(sl.hex);
          dot.setAttribute("title", `Slot ${sl.num}: ${sl.name} (${sl.hex})${sl.label ? ` — ${sl.label}` : ""}`);
          swRow.appendChild(dot);
        }
        c.appendChild(swRow);
      }
      const mKeys = lv && lv.metrics ? Object.keys(lv.metrics) : [];
      if (mKeys.length > 0) {
        const mRow = h("div", { style: "display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;" });
        for (const mk of mKeys.slice(0, 6)) {
          const lbl = typeof core.humanizeChronicleMetricKey === "function" ? core.humanizeChronicleMetricKey(mk) : mk;
          mRow.appendChild(h("span", { cls: "tpt-cc-badge" }, `${lbl}: ${lv.metrics[mk]}`));
        }
        c.appendChild(mRow);
      }
      const cActs = h("div", { style: "display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:8px;" });
      const launcher = resolveChronicleStageLauncher(spec);
      const openBtn = h(
        "button",
        {
          type: "button",
          cls: "tpt-cc-btn",
          disabled: launcher.disabled ? "true" : null,
          title: launcher.title,
        },
        "↗ Open"
      );
      if (!launcher.disabled && typeof launcher.open === "function") {
        openBtn.addEventListener("click", () => launcher.open());
      }
      const isStaleStage = Boolean(st && (st.light === "orange" || st.status === "orange"));
      const rBtn = h(
        "button",
        {
          type: "button",
          cls: "tpt-cc-btn",
          disabled: inspecting ? "true" : null,
          title: inspecting
            ? "Read-Only Inspect Mode — return to Active Study to record live telemetry"
            : isStaleStage
            ? `Re-record stale ${spec.code} telemetry to refresh upstream changes`
            : `Capture live ${spec.code} telemetry`,
        },
        isStaleStage ? `🔄 Re-Record ${spec.code}` : `📸 Record ${spec.code}`
      );
      rBtn.addEventListener("click", async () => {
        if (inspecting) return;
        await zRt.captureAndSaveLevel(spec.code);
        showStatus(`${isStaleStage ? "Re-recorded" : "Recorded"} ${spec.code} telemetry.`);
        render();
      });
      const sBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, `📋 Copy ${spec.code}.md`);
      sBtn.addEventListener("click", () => {
        const useLv = (lv && lv.hasRun) ? lv : AporiaPipelineGuideZotero.collectZoteroLiveLevelReport(zHost, core, spec.code);
        copyToClipboard(core.formatSingleLevelChronicleMD(chron, useLv));
        showStatus(`Copied standalone ${spec.code}.md slice to clipboard.`);
      });
      const saveSliceBtn = h("button", {
        type: "button",
        cls: "tpt-cc-btn",
        title: `Save standalone ${spec.code} slice (.md) to disk`,
      }, "💾 Save .md…");
      saveSliceBtn.addEventListener("click", async () => {
        if (typeof api.saveTextFileViaPicker !== "function") return;
        try {
          const useLv = (lv && lv.hasRun) ? lv : AporiaPipelineGuideZotero.collectZoteroLiveLevelReport(zHost, core, spec.code);
          const md = core.formatSingleLevelChronicleMD(chron, useLv);
          const fname = `${chron.studyName || "Study"} — ${spec.code}.md`;
          const saved = await api.saveTextFileViaPicker(window, fname, md, {
            title: `Save ${spec.code} Study Chronicle Slice (.md)`,
            filterLabel: "Markdown Files (*.md)",
            filterMask: "*.md",
          });
          if (saved) showStatus(`Saved ${spec.code} slice to ${saved}.`);
        } catch (err) {
          showStatus(`⚠️ Could not save ${spec.code} slice: ${(err && err.message) || err}`, true);
        }
      });
      const cartNow = ensureShareCart();
      const allSlInCart = Boolean(cartNow.ingredients.includeChronicleSlices);
      const slLvls = Array.isArray(cartNow.chronicleSliceLevels) ? cartNow.chronicleSliceLevels : [];
      const sliceInCart = (allSlInCart && Boolean(lv && lv.hasRun)) || slLvls.includes(spec.code);
      const isStageRecorded = Boolean(lv && lv.hasRun);
      const kitSliceBtn = h(
        "button",
        {
          type: "button",
          cls: `tpt-cc-btn aa-zshare-toggle-btn${sliceInCart ? " is-loaded-toggle" : ""}`,
          "aria-pressed": sliceInCart ? "true" : "false",
          title: sliceInCart
            ? `${spec.code} slice is staged in Share Kit Cart (/06_Study_Chronicle/Stage_Slices/) — click to remove`
            : isStageRecorded
            ? `Stage standalone ${spec.code} slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/)`
            : `Stage ${spec.code} unrun template slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/) — exports an empty template placeholder until ${spec.code} is recorded`,
        },
        sliceInCart ? "✓ In Kit" : "🎁 + Kit"
      );
      kitSliceBtn.addEventListener("click", () => {
        const c = ensureShareCart();
        if (allSlInCart && lv && lv.hasRun) {
          const otherRecorded = core.CHRONICLE_LEVEL_SPECS
            .filter((sp) => sp.code !== spec.code && chron.levels && chron.levels[sp.code] && chron.levels[sp.code].hasRun)
            .map((sp) => sp.code);
          shareCart = Object.assign({}, c, {
            activeRecipe: "custom_bundle",
            chronicleSliceLevels: otherRecorded,
            ingredients: Object.assign({}, c.ingredients, { includeChronicleSlices: false }),
          });
          showStatus(`Removed ${spec.code} slice from Share Kit Cart.`);
        } else if (allSlInCart && !(lv && lv.hasRun)) {
          const recordedCodes = core.CHRONICLE_LEVEL_SPECS
            .filter((sp) => chron.levels && chron.levels[sp.code] && chron.levels[sp.code].hasRun)
            .map((sp) => sp.code);
          const nextLvls = [...new Set([...recordedCodes, ...slLvls, spec.code])];
          shareCart = Object.assign({}, c, {
            activeRecipe: "custom_bundle",
            chronicleSliceLevels: nextLvls,
            ingredients: Object.assign({}, c.ingredients, { includeChronicleSlices: false }),
          });
          showStatus(`Staged ${spec.code} template slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/).`);
        } else {
          const wasIn = (c.chronicleSliceLevels || []).includes(spec.code);
          shareCart = CommandCenterCore.toggleChronicleSliceInCart(c, spec.code);
          showStatus(
            wasIn
              ? `Removed ${spec.code} slice from Share Kit Cart.`
              : `Staged ${spec.code}${isStageRecorded ? "" : " template"} slice into Share Kit Cart (/06_Study_Chronicle/Stage_Slices/).`
          );
        }
        render();
      });
      cActs.append(openBtn, rBtn, sBtn, saveSliceBtn, kitSliceBtn);
      if (inspecting && lv && lv.hasRun) {
        const aBtn = h("button", { type: "button", cls: "tpt-cc-btn" }, `⚡ Activate ${spec.code}`);
        aBtn.addEventListener("click", async () => {
          await zRt.activateStudyOrLevels(chron.studyId, [spec.code]);
          showStatus(`Activated ${spec.code} from "${chron.studyName}".`);
          render();
        });
        cActs.appendChild(aBtn);
      }
      c.appendChild(cActs);
      grid.appendChild(c);
    }
    container.appendChild(grid);

    // Pinnable Run History Card (always rendered with Pin filter & Stage selector)
    const allRuns = Array.isArray(store.runHistory) ? store.runHistory : [];
    const hCard = h("div", { cls: "tpt-cc-card" });
    const pinCnt = allRuns.filter((r) => r && r.pinned).length;
    hCard.appendChild(mkChronCardHeader(
      "history",
      `Pinnable Run History (${allRuns.length}/${core.MAX_CHRONICLE_RUN_HISTORY || 50}${pinCnt ? ` · ${pinCnt} pinned` : ""})`,
      "history",
      "Open Study Chronicle Guide — 50-Run History Cap & Pinned Milestones"
    ));
    if (!allRuns.length) {
      hCard.appendChild(
        h("div", { cls: "tpt-cc-muted" }, "No stage runs recorded yet. Click 🔄 Snapshot Active Zotero Levels or 📸 Record L# above; pinned milestones are protected beyond the 50-run history cap.")
      );
    } else {
      const hFilterRow = h("div", { style: "display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0 8px;" });
      hFilterRow.appendChild(
        mkCb("Pinned milestones only", chronHistoryPinnedOnly, (v) => {
          chronHistoryPinnedOnly = v;
          render();
        })
      );
      hFilterRow.appendChild(
        mkCb("Current study only", chronHistoryCurrentStudyOnly, (v) => {
          chronHistoryCurrentStudyOnly = v;
          render();
        })
      );
      mountZccAvionicsSelect(hFilterRow, {
        compact: true,
        heading: "FILTER RUN HISTORY STAGE",
        value: chronHistoryLevelFilter || "ALL",
        options: [
          { value: "ALL", label: "All Stages (L0–L5)" },
          ...core.CHRONICLE_LEVEL_SPECS.map((sp) => ({ value: sp.code, label: `${sp.code} — ${sp.shortLabel || sp.title}` })),
        ],
        onChange: (v) => {
          chronHistoryLevelFilter = v;
          render();
        },
      });
      hCard.appendChild(hFilterRow);

      const visibleRuns = allRuns.filter((r) => {
        if (!r) return false;
        if (chronHistoryPinnedOnly && !r.pinned) return false;
        if (chronHistoryCurrentStudyOnly && r.studyId && r.studyId !== chron.studyId) return false;
        if (chronHistoryLevelFilter !== "ALL" && r.levelCode !== chronHistoryLevelFilter) return false;
        return true;
      });
      if (!visibleRuns.length) {
        hCard.appendChild(h("div", { cls: "tpt-cc-muted" }, "No runs match the active history filter."));
      } else {
        const hList = h("div", { style: "display:flex;flex-direction:column;gap:5px;margin-top:4px;" });
        for (const r of visibleRuns.slice(0, 15)) {
          const row = h("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 8px;border-radius:6px;border:1px solid rgba(148,163,184,0.22);" });
          const leftInfo = h("div", { style: "display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;" });
          leftInfo.appendChild(h("span", { cls: "tpt-cc-badge" }, r.levelCode || "L?"));
          if (r.studyName) leftInfo.appendChild(h("span", { cls: "tpt-cc-badge tpt-cc-badge-accent" }, r.studyName));
          leftInfo.appendChild(
            h("span", { style: "font-size:11px;" }, `${r.runAt ? r.runAt.slice(0, 16).replace("T", " ") : ""} · ${r.headline || "Stage snapshot"}`)
          );
          const pBtn = h(
            "button",
            {
              type: "button",
              cls: `tpt-cc-btn${r.pinned ? " tpt-cc-btn-accent" : ""}`,
              "aria-pressed": r.pinned ? "true" : "false",
              style: `padding:2px 6px;opacity:${r.pinned ? "1" : "0.6"};`,
            },
            r.pinned ? "📌 Pinned" : "📌 Pin"
          );
          pBtn.addEventListener("click", async () => {
            await zRt.togglePinRun(r.runId);
            render();
          });
          row.append(leftInfo, pBtn);
          hList.appendChild(row);
        }
        hCard.appendChild(hList);
      }
    }
    container.appendChild(hCard);

    // Longitudinal Delta View (Compare Baseline A <-> Target B, with persistent hint when <2 studies exist)
    const dCard = h("div", { cls: "tpt-cc-card" });
    dCard.appendChild(mkChronCardHeader(
      "delta",
      "Longitudinal Chronicle Delta View",
      "history",
      "Open Study Chronicle Guide — Comparing Two Studies Side by Side"
    ));
    if (studiesList.length < 2) {
      dCard.appendChild(
        h(
          "div",
          { cls: "tpt-cc-muted" },
          "Create a second study (➕ New) or import a colleague's Study Chronicle (.md / .zip) above to compare stage metrics and @citekey deltas side by side."
        )
      );
    } else {
      if (!studiesList.some((s) => s.studyId === chronDeltaStudyAId)) chronDeltaStudyAId = studiesList[0].studyId;
      if (!studiesList.some((s) => s.studyId === chronDeltaStudyBId) || chronDeltaStudyBId === chronDeltaStudyAId) {
        const alt = studiesList.find((s) => s.studyId !== chronDeltaStudyAId) || studiesList[1] || studiesList[0];
        chronDeltaStudyBId = alt.studyId;
      }
      const studyA = studiesList.find((s) => s.studyId === chronDeltaStudyAId) || studiesList[0];
      const studyB = studiesList.find((s) => s.studyId === chronDeltaStudyBId) || studiesList[1];
      const cmp = core.compareStudyChronicles(studyA, studyB);

      const selRow = h("div", { cls: "tpt-cc-btn-row", style: "margin-bottom:8px;" });
      const mkStudySel = (curId, headingTxt, onChange) =>
        mountZccAvionicsSelect(null, {
          mount: false,
          compact: true,
          heading: headingTxt,
          value: curId,
          options: studiesList.map((s) => ({ value: s.studyId, label: s.studyName })),
          onChange,
        });
      selRow.append(
        h("span", { cls: "tpt-cc-muted" }, "Baseline A:"),
        mkStudySel(studyA.studyId, "BASELINE STUDY CHRONICLE (A)", (v) => { chronDeltaStudyAId = v; render(); }),
        h("span", { cls: "tpt-cc-muted" }, "↔ Target B:"),
        mkStudySel(studyB.studyId, "TARGET STUDY CHRONICLE (B)", (v) => { chronDeltaStudyBId = v; render(); })
      );
      const metricRows = [];
      for (const ld of cmp.levelDiffs || []) {
        const mdMap = ld.metricDiffs || {};
        const mKeys = Object.keys(mdMap);
        if (mKeys.length === 0 && ld.changed) {
          metricRows.push({
            stage: ld.levelCode,
            metric: "Run State",
            valA: ld.aHasRun ? "Recorded" : "Unrun",
            valB: ld.bHasRun ? "Recorded" : "Unrun",
            delta: ld.aHasRun === ld.bHasRun ? "Updated" : ld.bHasRun ? "+Recorded" : "-Cleared",
          });
        }
        for (const mk of mKeys) {
          const dEntry = mdMap[mk];
          const lbl = typeof core.humanizeChronicleMetricKey === "function" ? core.humanizeChronicleMetricKey(mk) : mk;
          const deltaTxt =
            dEntry.delta != null
              ? `${dEntry.delta > 0 ? "+" : ""}${dEntry.delta}`
              : `${dEntry.from ?? "—"} → ${dEntry.to ?? "—"}`;
          metricRows.push({
            stage: ld.levelCode,
            metric: lbl,
            valA: String(dEntry.from ?? "—"),
            valB: String(dEntry.to ?? "—"),
            delta: deltaTxt,
          });
        }
      }
      const copyDeltaBtn = h("button", { type: "button", cls: "tpt-cc-mini-btn" }, "📋 Copy Delta Table (.md)");
      copyDeltaBtn.addEventListener("click", () => {
        const lines = [
          `### Longitudinal Study Chronicle Delta: ${cmp.studyAName} vs. ${cmp.studyBName}`,
          ``,
          `- **Stages Differing:** ${cmp.changedLevelCount}`,
          `- **Citekey Delta:** +${cmp.addedCitekeys.length} added / -${cmp.removedCitekeys.length} removed`,
          ``,
          `| Stage · Metric | ${cmp.studyAName} (A) | ${cmp.studyBName} (B) | Delta (B − A) |`,
          `| :--- | :---: | :---: | :---: |`,
        ];
        if (!metricRows.length) {
          lines.push(`| All stages | Identical | Identical | 0 |`);
        } else {
          for (const r of metricRows) {
            lines.push(`| **${r.stage}** · ${r.metric} | ${r.valA} | ${r.valB} | ${r.delta} |`);
          }
        }
        copyToClipboard(lines.join("\n"));
        showStatus("📋 Copied Longitudinal Chronicle Delta Table (.md) to clipboard.");
      });
      selRow.appendChild(copyDeltaBtn);
      dCard.appendChild(selRow);

      dCard.appendChild(
        h(
          "div",
          { cls: "tpt-cc-muted tpt-cc-mb-8" },
          `${cmp.studyAName} ↔ ${cmp.studyBName} · ${cmp.changedLevelCount} stage(s) differ · +${cmp.addedCitekeys.length} / -${cmp.removedCitekeys.length} @citekeys`
        )
      );
      if (metricRows.length > 0) {
        const tWrap = h("div", { cls: "tpt-cc-table-wrap" });
        const tbl = h("table", { cls: "tpt-cc-table" });
        const thead = h("thead");
        const hr = h("tr");
        for (const colLbl of ["Stage · Metric", `${cmp.studyAName} (A)`, `${cmp.studyBName} (B)`, "Delta (B − A)"]) {
          hr.appendChild(h("th", {}, colLbl));
        }
        thead.appendChild(hr);
        tbl.appendChild(thead);
        const tb = h("tbody");
        for (const r of metricRows.slice(0, 24)) {
          const tr = h("tr");
          tr.append(
            h("td", {}, `${r.stage} · ${r.metric}`),
            h("td", {}, r.valA),
            h("td", {}, r.valB),
            h("td", { style: "font-weight:700;" }, r.delta)
          );
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        tWrap.appendChild(tbl);
        dCard.appendChild(tWrap);
      }
    }
    container.appendChild(dCard);
    if (chronFocusLevelNextRender) {
      const targetCode = chronFocusLevelNextRender;
      chronFocusLevelNextRender = "";
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
        window.setTimeout(() => { focusChronicleCard(targetCode); }, 40);
      } else {
        focusChronicleCard(targetCode);
      }
    }
  }

  return {
    init() {
      io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
      const zFallback = io.Zotero || (window.opener && window.opener.Zotero) || (typeof Zotero !== "undefined" ? Zotero : null);
      if (!io.Zotero && zFallback) io.Zotero = zFallback;
      api = io.api || (zFallback && zFallback.TaxonomyTriage && zFallback.TaxonomyTriage.api) || null;
      TriageCore = io.TriageCore || (api && api.TriageCore) || (typeof window.TriageCore !== "undefined" ? window.TriageCore : null);
      CommandCenterCore = io.CommandCenterCore || (api && api.CommandCenterCore) || (typeof window.CommandCenterCore !== "undefined" ? window.CommandCenterCore : null);
      if (pendingStagedIds.length > 0 && CommandCenterCore) {
        const queued = pendingStagedIds.splice(0, pendingStagedIds.length);
        stageAssets(queued, { skipRender: true });
      }
      if (CommandCenterCore) {
        const initialSeedIds = [];
        if (api && typeof api.getStagedShareAssetIds === "function") {
          for (const sid of api.getStagedShareAssetIds() || []) {
            if (sid) initialSeedIds.push(sid);
          }
        }
        if (typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.getZoteroShareKitCartStore === "function") {
          try {
            const uStore = AporiaPipelineGuideZotero.getZoteroShareKitCartStore(window);
            if (uStore && Array.isArray(uStore.items)) {
              for (const uIt of uStore.items) {
                if (uIt && uIt.id) initialSeedIds.push(String(uIt.id));
              }
            }
          } catch (_) {}
        }
        if (initialSeedIds.length > 0) {
          stageAssets(initialSeedIds, { skipRender: true, skipUniversalSync: true });
        }
      }
      if (api) {
        activeAnalyticsChartId = api.getActiveAnalyticsChartId ? api.getActiveAnalyticsChartId() : "coding_balance";
        analyticsVelocityBucket = api.getAnalyticsVelocityBucket ? api.getAnalyticsVelocityBucket() : "auto";
      }
      if (io.initialTab) {
        const initT = String(io.initialTab).trim();
        if (initT === "package-builder" || initT === "share-kit" || initT === "share-studio") {
          activeTab = "share";
          shareSubTab = "builder";
        } else if (["objectives", "chronicle", "packs", "palettes", "share", "cockpit", "assets", "analytics", "notebooklm"].includes(initT)) {
          activeTab = initT;
        }
      }
      const bootRecipeId = String(io.initialRecipeId || io.recipeId || "").trim();
      if (bootRecipeId && CommandCenterCore) {
        shareCart = CommandCenterCore.applyShareKitRecipe(ensureShareCart(), bootRecipeId);
        if (shareCart && shareCart.unknownRecipeId) {
          showStatus(
            `Unknown Share Kit recipe "${shareCart.unknownRecipeId}" — valid profiles: advisor_update, co_coder_irr, peer_review_supplement, custom_bundle.`,
            true
          );
        }
        shareFormat = "zip";
        shareSubTab = "builder";
      }
      if (io.initialContextCollection && typeof io.initialContextCollection === "object") {
        contextCollection = io.initialContextCollection;
      }
      if (typeof io.initialFilterQuery === "string" && io.initialFilterQuery) {
        searchQuery = io.initialFilterQuery;
      }
      if (typeof io.initialNotebookLMScopeKey === "string" && io.initialNotebookLMScopeKey) {
        nlmScopeKey = io.initialNotebookLMScopeKey;
      }
      if (typeof io.initialFocusLevel === "string" && io.initialFocusLevel) {
        chronFocusLevelNextRender = io.initialFocusLevel;
      }
      if (api && typeof api.onCommandCenterChange === "function") {
        unsubChange = api.onCommandCenterChange(() => refreshData({ rescanLibrary: false }));
      }
      const reg = io.Zotero && io.Zotero.ResearcherSuiteRegistry;
      if (reg && typeof reg.subscribe === "function") {
        unsubRegistry = reg.subscribe(() => render());
      }
      if (!onZoteroGlobalCartChanged) {
        onZoteroGlobalCartChanged = () => {
          if (zCartSyncTimer && typeof setTimeout === "function") clearTimeout(zCartSyncTimer);
          const scheduleFn = typeof setTimeout === "function" ? setTimeout : (fn) => { fn(); return null; };
          zCartSyncTimer = scheduleFn(() => {
            zCartSyncTimer = null;
            void refreshData({ rescanLibrary: true });
          }, 40);
        };
        if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
          window.addEventListener("aa-zcart-changed", onZoteroGlobalCartChanged);
        }
        const mWin = io?.Zotero?.getMainWindow?.();
        if (mWin && mWin !== window && typeof mWin.addEventListener === "function") {
          try { mWin.addEventListener("aa-zcart-changed", onZoteroGlobalCartChanged); } catch (_) {}
        }
      }
      if (!onWindowKeyDown) {
        const ccTabOrder = CommandCenterCore && Array.isArray(CommandCenterCore.COMMAND_CENTER_TAB_ORDER)
          ? CommandCenterCore.COMMAND_CENTER_TAB_ORDER
          : ["cockpit", "palettes", "objectives", "packs", "assets", "notebooklm", "analytics", "chronicle"];
        onWindowKeyDown = (ev) => {
          if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && !ev.defaultPrevented) {
            const idx = parseInt(String(ev.key || ""), 10);
            if (idx >= 1 && idx <= ccTabOrder.length) {
              if (typeof ev.preventDefault === "function") ev.preventDefault();
              lastDomainTab = ccTabOrder[idx - 1];
              activeTab = ccTabOrder[idx - 1];
              render();
              return;
            }
            if (idx === 9) {
              if (typeof ev.preventDefault === "function") ev.preventDefault();
              if (activeTab && activeTab !== "share") lastDomainTab = activeTab;
              activeTab = "share";
              shareSubTab = "builder";
              render();
              return;
            }
          }
          if (ev.key !== "Escape" || ev.defaultPrevented) return;
          // If an AporiaPipelineGuideZotero overlay is open on top, let its own Escape handler run first
          if (document.querySelector && document.querySelector(".aa-zguide-backdrop")) return;
          if (activeGuideTabId) {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            activeGuideTabId = "";
            render();
          } else if (handymanModalState) {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            handymanModalState = null;
            render();
          } else if (snapshotModalState) {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            snapshotModalState = null;
            render();
          } else if (quickPeekRun) {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            quickPeekRun = null;
            render();
          } else if (textPopoutSpec) {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            textPopoutSpec = null;
            render();
          } else if (studioPopoutOpen) {
            if (typeof ev.preventDefault === "function") ev.preventDefault();
            studioPopoutOpen = false;
            render();
          }
        };
        if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
          window.addEventListener("keydown", onWindowKeyDown);
        } else if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
          document.addEventListener("keydown", onWindowKeyDown);
        }
      }
      if (!unsubZoteroTheme && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.bindZoteroThemeWatcher === "function") {
        try {
          const rootEl = document.getElementById("tpt-cc-root") || document.documentElement;
          unsubZoteroTheme = AporiaPipelineGuideZotero.bindZoteroThemeWatcher(
            document,
            () => {
              const nextTheme = getUiTheme();
              if (nextTheme !== analyticsTheme || (rootEl && rootEl.getAttribute && rootEl.getAttribute("data-theme") !== nextTheme)) {
                analyticsTheme = nextTheme;
                render();
              }
            },
            rootEl,
            { persistent: true }
          );
        } catch (_) {}
      }
      if (!themeMediaQuery && typeof window !== "undefined" && typeof window.matchMedia === "function") {
        try {
          themeMediaQuery = window.matchMedia("(prefers-color-scheme: light)");
          onThemeMediaChange = () => {
            analyticsTheme = getUiTheme();
            render();
          };
          if (typeof themeMediaQuery.addEventListener === "function") {
            themeMediaQuery.addEventListener("change", onThemeMediaChange);
          } else if (typeof themeMediaQuery.addListener === "function") {
            themeMediaQuery.addListener(onThemeMediaChange);
          }
        } catch (_) {}
      }
      if (io.initialShowGuide) {
        if (activeTab === "chronicle" && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
          activeGuideTabId = "";
        } else {
          activeGuideTabId = activeTab;
        }
      }
      hydrateSelectionFromSharedCart();
      refreshData({ rescanLibrary: true });
      if (io.initialOpenHandyman) {
        openHandymanWorkbench({ autoSweep: io.initialAutoSweep !== false });
      }
      if (io.initialShowGuide && activeTab === "chronicle" && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
        AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, "overview");
      }
      if (io.initialOpenDoctor && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openSuiteDoctorDialog === "function") {
        AporiaPipelineGuideZotero.openSuiteDoctorDialog(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Research Radar & Command Center (Zotero)",
          activeTab,
        });
      }
    },
    selectTab(tabId, opts = null) {
      let normTab = String(tabId || "").trim();
      if (normTab === "package-builder" || normTab === "share-kit" || normTab === "share-studio") {
        normTab = "share";
        shareSubTab = "builder";
      }
      if (opts && typeof opts === "object") {
        if (opts.contextCollection !== undefined) {
          contextCollection = opts.contextCollection || null;
        }
        if (typeof opts.filterQuery === "string") {
          searchQuery = opts.filterQuery;
        }
        if (typeof opts.notebooklmScopeKey === "string" && opts.notebooklmScopeKey) {
          nlmScopeKey = opts.notebooklmScopeKey;
        }
        if (typeof opts.focusLevel === "string" && opts.focusLevel) {
          chronFocusLevelNextRender = opts.focusLevel;
        }
        if (typeof opts.recipeId === "string" && opts.recipeId.trim() && CommandCenterCore) {
          shareCart = CommandCenterCore.applyShareKitRecipe(ensureShareCart(), opts.recipeId.trim());
          if (shareCart && shareCart.unknownRecipeId) {
            showStatus(
              `Unknown Share Kit recipe "${shareCart.unknownRecipeId}" — valid profiles: advisor_update, co_coder_irr, peer_review_supplement, custom_bundle.`,
              true
            );
          }
          shareFormat = "zip";
          shareSubTab = "builder";
        }
      }
      if (["objectives", "chronicle", "packs", "palettes", "share", "cockpit", "assets", "analytics", "notebooklm"].includes(normTab)) {
        if (normTab === "share") {
          if (activeTab && activeTab !== "share") lastDomainTab = activeTab;
        } else {
          lastDomainTab = normTab;
        }
        activeTab = normTab;
      }
      if (opts && opts.showGuide) {
        if (activeTab === "chronicle" && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
          activeGuideTabId = "";
        } else {
          activeGuideTabId = activeTab;
        }
      }
      render();
      if (opts && opts.openHandyman) {
        openHandymanWorkbench({ autoSweep: opts.autoSweep !== false });
      }
      if (opts && opts.showGuide && activeTab === "chronicle" && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openStudyChronicleGuideDialog === "function") {
        AporiaPipelineGuideZotero.openStudyChronicleGuideDialog(document, "overview");
      }
      if (opts && opts.openDoctor && typeof AporiaPipelineGuideZotero !== "undefined" && typeof AporiaPipelineGuideZotero.openSuiteDoctorDialog === "function") {
        AporiaPipelineGuideZotero.openSuiteDoctorDialog(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Research Radar & Command Center (Zotero)",
          activeTab,
        });
      }
    },
    stageAssetsInShareKit(assetsOrIds, { openShareTab = false, skipUniversalSync = false } = {}) {
      if (openShareTab) {
        activeTab = "share";
        shareSubTab = "builder";
      }
      if (api && typeof api.scanZoteroResearchAssets === "function") {
        Promise.resolve(api.scanZoteroResearchAssets())
          .then((fresh) => {
            if (Array.isArray(fresh)) researchAssets = fresh;
            stageAssets(assetsOrIds, { skipUniversalSync });
          })
          .catch(() => stageAssets(assetsOrIds, { skipUniversalSync }));
        return;
      }
      stageAssets(assetsOrIds, { skipUniversalSync });
    },
    unstageAssets,
    clearStagedAssets,
    cleanup() {
      if (onWindowKeyDown) {
        if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
          window.removeEventListener("keydown", onWindowKeyDown);
        } else if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
          document.removeEventListener("keydown", onWindowKeyDown);
        }
        onWindowKeyDown = null;
      }
      if (themeMediaQuery && onThemeMediaChange) {
        try {
          if (typeof themeMediaQuery.removeEventListener === "function") {
            themeMediaQuery.removeEventListener("change", onThemeMediaChange);
          } else if (typeof themeMediaQuery.removeListener === "function") {
            themeMediaQuery.removeListener(onThemeMediaChange);
          }
        } catch (_) {}
        themeMediaQuery = null;
        onThemeMediaChange = null;
      }
      if (typeof unsubZoteroTheme === "function") { unsubZoteroTheme(); unsubZoteroTheme = null; }
      if (typeof unsubChange === "function") { unsubChange(); unsubChange = null; }
      if (typeof unsubRegistry === "function") { unsubRegistry(); unsubRegistry = null; }
      if (zCartSyncTimer && typeof clearTimeout === "function") { clearTimeout(zCartSyncTimer); zCartSyncTimer = null; }
      if (onZoteroGlobalCartChanged) {
        if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
          try { window.removeEventListener("aa-zcart-changed", onZoteroGlobalCartChanged); } catch (_) {}
        }
        const mWin = io?.Zotero?.getMainWindow?.();
        if (mWin && mWin !== window && typeof mWin.removeEventListener === "function") {
          try { mWin.removeEventListener("aa-zcart-changed", onZoteroGlobalCartChanged); } catch (_) {}
        }
        onZoteroGlobalCartChanged = null;
      }
    },
  };
})();
