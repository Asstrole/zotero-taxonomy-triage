/* Taxonomy Triage — Preview Dialog */
/* global window, document, Event, Components */
"use strict";

window.TaxonomyTriagePreview = {
  init() {
    const NS = "http://www.w3.org/1999/xhtml";
    const io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const plan = io.plan || { pagesScanned: 0, highlights: [], skipped: [], stats: { verified: 0, skipped: 0 } };
    const taxonomy = io.taxonomy || { slots: [] };
    const pgz = window.AporiaPipelineGuideZotero || null;
    const rootEl = document.getElementById("tpt-preview-root");

    const resolveTheme = () => {
      try {
        if (pgz && typeof pgz.detectTheme === "function") return pgz.detectTheme(document);
        if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) return "light";
      } catch (_) {}
      return "dark";
    };
    const applyTheme = (nextTheme) => {
      const th = nextTheme === "light" || nextTheme === "dark" ? nextTheme : resolveTheme();
      if (document.documentElement) {
        document.documentElement.setAttribute("data-theme", th);
        document.documentElement.style.colorScheme = th;
      }
      if (rootEl) rootEl.setAttribute("data-theme", th);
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

    const createRockerControl = (opts) => {
      if (pgz && typeof pgz.createZoteroAvionicsRocker === "function") {
        return pgz.createZoteroAvionicsRocker(document, opts);
      }
      let isOn = Boolean(opts.checked);
      const btn = document.createElementNS(NS, "button");
      btn.type = "button";
      btn.className = "aa-rocker-switch is-compact" + (isOn ? " is-on" : "") + (opts.cls ? ` ${opts.cls}` : "");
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
        if (typeof opts.onChange === "function") opts.onChange(isOn, ev);
      });
      Object.defineProperty(btn, "checked", {
        configurable: true,
        get() { return isOn; },
        set(v) { isOn = Boolean(v); sync(); },
      });
      if (opts.parent) opts.parent.appendChild(btn);
      return btn;
    };

    for (const slot of Array.from(document.querySelectorAll(".tpt-rocker-slot"))) {
      const btn = createRockerControl({
        id: slot.getAttribute("data-id") || undefined,
        label: slot.getAttribute("data-label") || "",
        title: slot.getAttribute("title") || "",
        checked: slot.getAttribute("data-checked") === "true",
        compact: true,
      });
      if (btn && slot.parentNode) slot.parentNode.replaceChild(btn, slot);
    }
    if (pgz && typeof pgz.mountZoteroAvionicsSlots === "function") {
      pgz.mountZoteroAvionicsSlots(document, rootEl || document);
    }

    const pagesEl = document.getElementById("tpt-stat-pages");
    const verEl = document.getElementById("tpt-stat-verified");
    const skipEl = document.getElementById("tpt-stat-skipped");
    const auditBtn = document.getElementById("tpt-stat-audit");
    const slotsWrap = document.getElementById("tpt-slots-list");
    const skipDetails = document.getElementById("tpt-skipped-details");
    const skipSummary = document.getElementById("tpt-skipped-summary");
    const skipList = document.getElementById("tpt-skipped-list");

    const verifiedCount = plan.stats?.verified ?? (plan.highlights ? plan.highlights.length : 0);
    const skippedCount = plan.stats?.skipped ?? (plan.skipped ? plan.skipped.length : 0);

    if (pagesEl) pagesEl.textContent = String(plan.pagesScanned || 0);
    if (verEl) verEl.textContent = String(verifiedCount);
    if (skipEl) skipEl.textContent = String(skippedCount);
    const audit = io.audit || plan.audit || null;

    const openAuditHudOverlay = (auditObj, detailText) => {
      if (!rootEl) return;
      const existing = document.getElementById("tpt-preview-audit-backdrop");
      if (existing) existing.remove();
      const backdrop = document.createElementNS(NS, "div");
      backdrop.setAttribute("id", "tpt-preview-audit-backdrop");
      backdrop.className = "tpt-audit-backdrop";

      const dlg = document.createElementNS(NS, "div");
      dlg.className = "tpt-audit-dialog";
      dlg.setAttribute("role", "dialog");
      dlg.setAttribute("aria-modal", "true");

      const topRow = document.createElementNS(NS, "div");
      topRow.className = "tpt-audit-dlg-head";
      const hTitle = document.createElementNS(NS, "h3");
      hTitle.textContent = "SELF-AUDIT HEALTH TELEMETRY";
      topRow.appendChild(hTitle);
      const xBtn = document.createElementNS(NS, "button");
      xBtn.type = "button";
      xBtn.className = "tpt-mini-btn";
      xBtn.textContent = "×";
      xBtn.title = "Close Self-Audit Telemetry";
      xBtn.addEventListener("click", () => backdrop.remove());
      topRow.appendChild(xBtn);
      dlg.appendChild(topRow);

      const hudRow = document.createElementNS(NS, "div");
      hudRow.className = "tpt-audit-hud";
      const gaugeWrap = document.createElementNS(NS, "div");
      gaugeWrap.className = "tpt-audit-gauge";
      const totalTried = (auditObj?.verified || verifiedCount) + (auditObj?.skipped || skippedCount);
      const rawPrec = auditObj?.precisionPct != null
        ? Number(auditObj.precisionPct)
        : totalTried > 0
        ? Math.round(((auditObj?.verified ?? verifiedCount) / totalTried) * 100)
        : 100;
      const precNum = Number.isFinite(rawPrec) ? Math.max(0, Math.min(100, Math.round(rawPrec))) : 100;
      if (pgz && typeof pgz.renderZoteroSemicircularGaugeSvg === "function" && typeof pgz.mountZoteroAvionicsSvg === "function") {
        const svgStr = pgz.renderZoteroSemicircularGaugeSvg({
          value: precNum,
          max: 100,
          displayValue: `${precNum}%`,
          subLabel: "PRECISION",
          theme: resolveTheme(),
          width: 112,
          height: 66,
        });
        pgz.mountZoteroAvionicsSvg(document, gaugeWrap, svgStr);
      } else {
        gaugeWrap.textContent = `${precNum}% PRECISION`;
      }
      hudRow.appendChild(gaugeWrap);

      const grid = document.createElementNS(NS, "div");
      grid.className = "tpt-audit-lcd-grid";
      const bodyCov = auditObj?.bodyCovered ?? auditObj?.coveredBodyPages ?? 0;
      const bodyPages = auditObj?.bodyPages || plan.pagesScanned || 0;
      const covPct = Math.round(auditObj?.bodyCoveragePct ?? auditObj?.coveragePct ?? (bodyPages > 0 ? (bodyCov / bodyPages) * 100 : 100));
      const maxGap = auditObj?.maxGap ?? auditObj?.longestGapPages ?? 0;
      const tiles = [
        ["VERIFIED", String(auditObj?.verified ?? verifiedCount)],
        ["SKIPPED", String(auditObj?.skipped ?? skippedCount)],
        ["BODY COVERAGE", bodyPages > 0 ? `${bodyCov}/${bodyPages} (${covPct}%)` : `${plan.pagesScanned || 0}p`],
        ["MAX GAP", `${maxGap}p`],
      ];
      for (const [k, v] of tiles) {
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
      hudRow.appendChild(grid);
      dlg.appendChild(hudRow);

      const flagsWell = document.createElementNS(NS, "div");
      flagsWell.className = "tpt-audit-flags-well";
      const warnings = Array.isArray(auditObj?.warnings) ? auditObj.warnings : [];
      if (warnings.length) {
        for (const w of warnings) {
          const fRow = document.createElementNS(NS, "div");
          fRow.className = "tpt-audit-flag-item";
          fRow.textContent = `• [${String(w.severity || "warn").toUpperCase()}] ${w.message}`;
          flagsWell.appendChild(fRow);
        }
      } else {
        const okRow = document.createElementNS(NS, "div");
        okRow.className = "tpt-audit-flag-ok";
        okRow.textContent = "✓ All automated verbatim & body-coverage quality checks passed with zero flags.";
        flagsWell.appendChild(okRow);
      }
      dlg.appendChild(flagsWell);

      const foot = document.createElementNS(NS, "div");
      foot.className = "tpt-audit-dlg-foot";
      const copyBtn = document.createElementNS(NS, "button");
      copyBtn.type = "button";
      copyBtn.className = "tpt-mini-btn";
      copyBtn.textContent = "📋 Copy Report";
      copyBtn.addEventListener("click", () => {
        try {
          Components.classes["@mozilla.org/widget/clipboardhelper;1"]
            .getService(Components.interfaces.nsIClipboardHelper)
            .copyString(detailText);
          copyBtn.textContent = "✓ Copied";
        } catch (_) {}
      });
      foot.appendChild(copyBtn);

      if (pgz && typeof pgz.bindZoteroShareKitToggle === "function") {
        const skBtn = document.createElementNS(NS, "button");
        skBtn.type = "button";
        skBtn.className = "tpt-mini-btn aa-zshare-toggle-btn";
        const auditFile = "Triage_Self_Audit_Report.md";
        pgz.bindZoteroShareKitToggle(document, skBtn, {
          fileName: auditFile,
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage",
          buildAssets: () => [
            {
              id: "tpt_preview_audit_md",
              title: "Triage Self-Audit Telemetry",
              fileName: auditFile,
              ext: ".md",
              stageId: "l2",
              content: `# Triage Self-Audit Telemetry\n\n\`\`\`text\n${detailText}\n\`\`\`\n`,
            },
          ],
        });
        foot.appendChild(skBtn);
      }

      const closeBtn = document.createElementNS(NS, "button");
      closeBtn.type = "button";
      closeBtn.className = "tpt-mini-btn";
      closeBtn.textContent = "Close";
      closeBtn.addEventListener("click", () => backdrop.remove());
      foot.appendChild(closeBtn);
      dlg.appendChild(foot);

      backdrop.appendChild(dlg);
      backdrop.addEventListener("click", (ev) => {
        if (ev.target === backdrop) backdrop.remove();
      });
      rootEl.appendChild(backdrop);
    };

    if (auditBtn && audit) {
      const healthy = audit.ok === true || audit.status === "healthy";
      const bodyCov = audit.bodyCovered ?? audit.coveredBodyPages ?? 0;
      const covPct = Math.round(audit.bodyCoveragePct ?? audit.coveragePct ?? 0);
      const maxGap = audit.maxGap ?? audit.longestGapPages ?? 0;
      auditBtn.hidden = false;
      auditBtn.textContent = audit.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks");
      auditBtn.className = "tpt-pill tpt-audit-pill " + (healthy ? "tpt-audit-ok" : "tpt-audit-warn");
      const lines = [
        `Status: ${audit.summaryBadge || (healthy ? "✅ Healthy" : "⚠️ Checks flagged")}`,
        `Verified: ${audit.verified || 0} · Skipped: ${audit.skipped || 0} · Precision: ${audit.precisionPct != null ? audit.precisionPct + "%" : "n/a"}`,
        audit.bodyPages > 0 ? `Body Coverage: ${bodyCov}/${audit.bodyPages} (${covPct}%) · Max Gap: ${maxGap}p` : "",
        audit.autoHealedChunks > 0 ? `Auto-Healed Thin Chunks: ${audit.autoHealedChunks}` : "",
        ...(Array.isArray(audit.warnings) && audit.warnings.length
          ? ["", "Flags:", ...audit.warnings.map((w) => `• [${w.severity || "warn"}] ${w.message}`)]
          : ["", "All automated quality checks passed with zero flags."]),
      ].filter((x) => x !== "");
      const detailText = lines.join("\n");
      auditBtn.title = detailText;
      auditBtn.addEventListener("click", () => {
        openAuditHudOverlay(audit, detailText);
      });
    }

    const selected = new Set((taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));

    if (slotsWrap) {
      while (slotsWrap.firstChild) slotsWrap.removeChild(slotsWrap.firstChild);
      for (const s of taxonomy.slots || []) {
        const slotHl = (plan.highlights || []).filter((h) => String(h.slot) === String(s.num));
        if (!slotHl.length) continue;

        const card = document.createElementNS(NS, "div");
        card.className = "tpt-card";
        card.style.setProperty("--tpt-slot-accent", s.hex || "#38bdf8");

        const head = document.createElementNS(NS, "div");
        head.className = "tpt-card-head";

        const cb = createRockerControl({
          checked: selected.has(String(s.num)),
          compact: true,
          label: "Arm",
          title: `Include ${s.name || "Slot " + s.num} passages`,
          onChange: (isOn) => {
            if (isOn) selected.add(String(s.num));
            else selected.delete(String(s.num));
          },
        });
        head.appendChild(cb);

        const swatch = document.createElementNS(NS, "span");
        swatch.className = "tpt-swatch";
        swatch.style.backgroundColor = s.hex || "#FFD400";
        head.appendChild(swatch);

        const title = document.createElementNS(NS, "span");
        title.textContent = `${s.name || "Slot " + s.num} (${slotHl.length})`;
        head.appendChild(title);
        card.appendChild(head);

        if (s.label) {
          const lbl = document.createElementNS(NS, "div");
          lbl.className = "tpt-card-label";
          lbl.textContent = s.label;
          card.appendChild(lbl);
        }

        const ul = document.createElementNS(NS, "ul");
        ul.className = "tpt-quotes";
        for (const h of slotHl.slice(0, 3)) {
          const li = document.createElementNS(NS, "li");
          const txt = h.text.length > 160 ? h.text.slice(0, 157) + "…" : h.text;
          const reloc = h.relocatedFrom ? ` (relocated from p. ${h.relocatedFrom})` : "";
          li.textContent = `“${txt}” — p. ${h.pageLabel}${reloc}`;
          ul.appendChild(li);
        }
        if (slotHl.length > 3) {
          const more = document.createElementNS(NS, "li");
          more.className = "tpt-muted";
          more.textContent = `…and ${slotHl.length - 3} more verified passage(s)`;
          ul.appendChild(more);
        }
        card.appendChild(ul);
        slotsWrap.appendChild(card);
      }

      if (!plan.highlights || !plan.highlights.length) {
        const empty = document.createElementNS(NS, "div");
        empty.className = "tpt-muted";
        empty.textContent = "No passages passed verbatim verification. Scanned PDFs without an embedded text layer require OCR first.";
        slotsWrap.appendChild(empty);
      }
    }

    if (skipSummary) skipSummary.textContent = `Skipped / unverified proposals (${skippedCount})`;
    if (skipDetails && (!plan.skipped || !plan.skipped.length)) {
      skipDetails.hidden = true;
    } else if (skipList) {
      while (skipList.firstChild) skipList.removeChild(skipList.firstChild);
      for (const sk of plan.skipped || []) {
        const li = document.createElementNS(NS, "li");
        li.textContent = `[${sk.reason}] p.${sk.page || "?"} (slot ${sk.slot || "?"}): ${(sk.quote || "").slice(0, 100)}`;
        skipList.appendChild(li);
      }
    }

    const chkPdf = document.getElementById("tpt-chk-pdf");
    const chkSvg = document.getElementById("tpt-chk-svg");
    const chkHtmlBrief = document.getElementById("tpt-chk-html-brief");
    const chkDefenseQA = document.getElementById("tpt-chk-defense-qa");
    const chkRefiQda = document.getElementById("tpt-chk-refi-qda");
    const chkVisKey = document.getElementById("tpt-chk-vis-key");
    const chkVisBrief = document.getElementById("tpt-chk-vis-brief");
    const selLayout = document.getElementById("tpt-sel-layout");
    const selTheme = document.getElementById("tpt-sel-theme");
    const objList = document.getElementById("tpt-objectives-list");
    const btnObjGuide = document.getElementById("tpt-btn-obj-guide");
    const btnObjManage = document.getElementById("tpt-btn-obj-manage");
    const btnObjPresets = document.getElementById("tpt-btn-obj-presets");
    const btnObsidian = document.getElementById("tpt-btn-obsidian");

    const setMenuValue = (node, val) => {
      if (!node) return;
      const v = String(val ?? "");
      try { node.value = v; } catch (_) {}
    };

    const vbOpts = io.visualOpts || {};
    if (selTheme && Array.isArray(io.themeOptions) && io.themeOptions.length) {
      if (typeof selTheme.setAvionicsOptions === "function") {
        selTheme.setAvionicsOptions(io.themeOptions, vbOpts.theme || "dark");
      }
    }
    if (chkPdf) chkPdf.checked = vbOpts.pdfDefault !== false;
    if (chkSvg) chkSvg.checked = Boolean(vbOpts.svgDefault);
    if (chkHtmlBrief) chkHtmlBrief.checked = Boolean(vbOpts.htmlBriefDefault);
    if (chkDefenseQA) chkDefenseQA.checked = Boolean(vbOpts.defenseQADefault);
    if (chkRefiQda) chkRefiQda.checked = Boolean(vbOpts.refiQdaDefault);
    if (chkVisKey) chkVisKey.checked = Boolean(vbOpts.includeTaxonomyKey);
    if (chkVisBrief) chkVisBrief.checked = Boolean(vbOpts.includeObjectiveBrief);
    if (selLayout && vbOpts.layout) setMenuValue(selLayout, vbOpts.layout);
    if (selTheme && vbOpts.theme) setMenuValue(selTheme, vbOpts.theme);

    const ccBtn = document.getElementById("tpt-btn-command-center");
    if (ccBtn) {
      if (typeof io.onOpenCommandCenter === "function") {
        ccBtn.addEventListener("click", () => io.onOpenCommandCenter(window, "objectives"));
      } else {
        ccBtn.hidden = true;
      }
    }
    const aaBtn = document.getElementById("tpt-preview-aa-seal") || document.getElementById("tpt-preview-aa-mark");
    if (aaBtn) {
      aaBtn.addEventListener("click", () => {
        if (typeof io.onOpenCommandCenter === "function") io.onOpenCommandCenter(window, "objectives");
        else window.opener?.Zotero?.TaxonomyTriage?.api?.openCommandCenterWindow?.("objectives");
      });
    }
    const pBrandLeft = document.querySelector(".tpt-preview-brand-left");
    const pBrandRight = document.getElementById("tpt-preview-brand-right") || document.querySelector(".tpt-preview-brand-right");
    if (pgz) {
      const pTitle = pBrandLeft && pBrandLeft.querySelector("h1, h2");
      if (pTitle && typeof pgz.stackWorkspaceTitleAndStagePill === "function") {
        pgz.stackWorkspaceTitleAndStagePill(document, pTitle, "l2", { compact: true });
      } else if (pBrandLeft && typeof pgz.appendStagePill === "function") {
        pgz.appendStagePill(document, pBrandLeft, "l2");
      }
      if (typeof pgz.bindF4DoctorShortcut === "function") {
        pgz.bindF4DoctorShortcut(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage Preview (Zotero)",
        });
      }
      if (pBrandRight && aaBtn) {
        const prevOpts = {
          compact: true,
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage Preview (Zotero)",
        };
        if (typeof pgz.createBetaBadge === "function") {
          pBrandRight.insertBefore(pgz.createBetaBadge(document, prevOpts), aaBtn);
        }
        if (typeof pgz.createCaptureCartButton === "function") {
          pBrandRight.insertBefore(pgz.createCaptureCartButton(document, prevOpts), aaBtn);
        }
        if (typeof pgz.createDoctorIconButton === "function") {
          pBrandRight.insertBefore(pgz.createDoctorIconButton(document, prevOpts), aaBtn);
        }
        if (typeof pgz.createGuideIconButton === "function") {
          const gBtn = pgz.createGuideIconButton(document, {
            compact: true,
            title: "Open Taxonomy Triage Interactive Preview & Visual Book Guide",
            onClick: () => {
              if (typeof io.onShowGuide === "function") io.onShowGuide(window);
              else if (typeof pgz.openStudioGuideDialog === "function") {
                pgz.openStudioGuideDialog(document, "research-radar");
              }
            },
          });
          pBrandRight.insertBefore(gBtn, aaBtn);
        }
      }
    }

    let profiles = (Array.isArray(io.researchProfiles) ? io.researchProfiles : []).filter((p) => p && !p.archived);
    const selectedProfileIds = new Set(
      profiles.filter((p) => p && p.enabledInPreview !== false && p.enabled !== false).map((p) => String(p.id || ""))
    );
    if (!selectedProfileIds.size && io.activeResearchProfileId && profiles.some((p) => p.id === io.activeResearchProfileId)) {
      selectedProfileIds.add(String(io.activeResearchProfileId));
    }

    const renderObjectives = (rawList, { autoSelectNew = false, prevIds = null } = {}) => {
      if (!objList) return;
      const list = (Array.isArray(rawList) ? rawList : []).filter((p) => p && !p.archived);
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
      while (objList.firstChild) objList.removeChild(objList.firstChild);
      if (!list.length) {
        const hint = document.createElementNS(NS, "span");
        hint.className = "tpt-muted";
        hint.textContent = "None configured yet — click “⚙️ Manage / Create Objectives…” to add frameworks or working constructs.";
        objList.appendChild(hint);
        return;
      }
      for (const p of list) {
        const pid = String(p.id || "");
        const isArmed = selectedProfileIds.has(pid);
        const btn = document.createElementNS(NS, "button");
        btn.type = "button";
        btn.className = "tpt-obj-item" + (isArmed ? " is-armed" : "");
        btn.setAttribute("aria-pressed", isArmed ? "true" : "false");
        btn.style.setProperty("--tpt-obj-accent", p.color || "#FFD400");

        const led = document.createElementNS(NS, "span");
        led.className = "tpt-obj-led";
        btn.appendChild(led);

        const sw = document.createElementNS(NS, "span");
        sw.className = "tpt-swatch";
        sw.style.backgroundColor = p.color || "#FFD400";
        btn.appendChild(sw);

        const metaBits = [];
        const lensCount = Array.isArray(p.lensEntries) ? p.lensEntries.length : (Array.isArray(p.lenses) ? p.lenses.length : 0);
        if (lensCount) metaBits.push(`${lensCount} lens${lensCount === 1 ? "" : "es"}`);
        if (Array.isArray(p.sources) && p.sources.length) metaBits.push(`${p.sources.length} src`);
        if (p.contextBrief) metaBits.push("primed");
        const suffix = metaBits.length ? ` (${metaBits.join(", ")})` : "";
        const txt = document.createElementNS(NS, "span");
        txt.textContent = `${p.name || p.id || "Objective"}${suffix}`;
        btn.appendChild(txt);

        btn.addEventListener("click", () => {
          const next = !selectedProfileIds.has(pid);
          if (next) selectedProfileIds.add(pid);
          else selectedProfileIds.delete(pid);
          btn.classList.toggle("is-armed", next);
          btn.setAttribute("aria-pressed", next ? "true" : "false");
        });

        objList.appendChild(btn);
      }
    };

    renderObjectives(profiles);
    if (btnObjGuide && typeof io.onShowGuide === "function") {
      btnObjGuide.addEventListener("click", () => io.onShowGuide(window));
    }
    if (btnObjPresets && typeof io.onBrowsePresets === "function") {
      btnObjPresets.addEventListener("click", () => {
        const prevIds = new Set(profiles.map((p) => String(p.id || "")));
        const updated = io.onBrowsePresets(window);
        if (Array.isArray(updated)) {
          profiles = updated;
          io.researchProfiles = updated;
          renderObjectives(updated, { autoSelectNew: true, prevIds });
        }
      });
    }
    if (btnObjManage && typeof io.onManageObjectives === "function") {
      btnObjManage.addEventListener("click", () => {
        const prevIds = new Set(profiles.map((p) => String(p.id || "")));
        const updated = io.onManageObjectives(window);
        if (Array.isArray(updated)) {
          profiles = updated;
          io.researchProfiles = updated;
          renderObjectives(updated, { autoSelectNew: true, prevIds });
        }
      });
    }

    if (btnObsidian && io.obsidianUri) {
      btnObsidian.hidden = false;
      btnObsidian.addEventListener("click", () => {
        io.result = { action: "obsidian-excalidraw" };
        window.close();
      });
    }

    const closeWith = (action) => {
      const chosenIds = [...selectedProfileIds].filter(Boolean);
      io.result = {
        action,
        slots: [...selected],
        attachPdf: chkPdf ? chkPdf.checked : false,
        attachSvg: chkSvg ? chkSvg.checked : false,
        attachHtmlBrief: chkHtmlBrief ? chkHtmlBrief.checked : false,
        attachDefenseQA: chkDefenseQA ? chkDefenseQA.checked : false,
        exportRefiQda: chkRefiQda ? chkRefiQda.checked : false,
        includeVisualTaxonomyKey: chkVisKey ? chkVisKey.checked : false,
        includeVisualObjectiveBrief: chkVisBrief ? chkVisBrief.checked : false,
        layout: (selLayout && (selLayout.value || selLayout.getAttribute?.("value"))) || "bento",
        theme: (selTheme && (selTheme.value || selTheme.getAttribute?.("value"))) || "dark",
        profileId: chosenIds[0] || "",
        profileIds: chosenIds,
      };
      window.close();
    };

    const btnExportRefiQda = document.getElementById("tpt-btn-export-refi-qda");
    if (btnExportRefiQda) {
      btnExportRefiQda.disabled = verifiedCount === 0 || typeof io.onExportRefiQdaNow !== "function";
      btnExportRefiQda.addEventListener("click", async () => {
        if (typeof io.onExportRefiQdaNow !== "function") return;
        btnExportRefiQda.disabled = true;
        try {
          await io.onExportRefiQdaNow(window, {
            slots: [...selected],
            profileIds: [...selectedProfileIds].filter(Boolean),
          });
        } catch (e) {
          try { window.alert(`REFI-QDA export failed: ${e.message || e}`); } catch (_) {}
        } finally {
          btnExportRefiQda.disabled = verifiedCount === 0;
        }
      });
    }

    const btnShareKit = document.getElementById("tpt-btn-share-kit");
    if (btnShareKit && pgz && typeof pgz.bindZoteroShareKitToggle === "function") {
      const docSlug = String(io.docTitle || io.title || "Triage_Preview")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 48) || "Triage_Preview";
      const fileName = `${docSlug}_Triage_Preview.md`;
      pgz.bindZoteroShareKitToggle(document, btnShareKit, {
        fileName,
        stageId: "l2",
        sourcePluginId: "zotero-taxonomy-triage@asstrole",
        sourcePluginName: "Taxonomy Triage",
        buildAssets: () => {
          const mdLines = [
            `# Taxonomy Triage Preview — ${io.docTitle || io.title || "Verified Passages"}`,
            "",
            `- Pages scanned: ${plan.pagesScanned || 0}`,
            `- Verified passages: ${verifiedCount}`,
            `- Skipped proposals: ${skippedCount}`,
            "",
          ];
          for (const s of taxonomy.slots || []) {
            if (!selected.has(String(s.num))) continue;
            const slotHl = (plan.highlights || []).filter((h) => String(h.slot) === String(s.num));
            if (!slotHl.length) continue;
            mdLines.push(`## ${s.name || "Slot " + s.num} (${slotHl.length})`);
            for (const h of slotHl) {
              mdLines.push(`- "${h.text}" (p. ${h.pageLabel || "?"})`);
            }
            mdLines.push("");
          }
          return [
            {
              id: `tpt_prev_${docSlug}`,
              title: `Triage Preview — ${io.docTitle || io.title || "Paper"}`,
              fileName,
              ext: ".md",
              stageId: "l2",
              content: mdLines.join("\n"),
            },
          ];
        },
      });
    } else if (btnShareKit) {
      btnShareKit.hidden = true;
    }

    const btnCancel = document.getElementById("tpt-btn-cancel");
    const btnSummary = document.getElementById("tpt-btn-summary");
    const btnApply = document.getElementById("tpt-btn-apply");

    if (btnCancel) btnCancel.addEventListener("click", () => closeWith("cancel"));
    if (btnSummary) {
      btnSummary.disabled = verifiedCount === 0;
      btnSummary.addEventListener("click", () => closeWith("summary"));
    }
    if (btnApply) {
      btnApply.disabled = verifiedCount === 0;
      btnApply.addEventListener("click", () => closeWith("apply"));
    }
  },
};
