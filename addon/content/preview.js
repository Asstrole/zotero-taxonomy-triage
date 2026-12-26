/* Taxonomy Triage — Preview Dialog */
/* global window, document */
"use strict";

window.TaxonomyTriagePreview = {
  init() {
    const io = window.arguments && window.arguments[0] ? window.arguments[0] : {};
    const plan = io.plan || { pagesScanned: 0, highlights: [], skipped: [], stats: { verified: 0, skipped: 0 } };
    const taxonomy = io.taxonomy || { slots: [] };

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
        if (typeof io.onShowAuditDetails === "function") {
          io.onShowAuditDetails(window, "Triage Plan", detailText);
        } else {
          try { window.alert(detailText); } catch (_) {}
        }
      });
    }

    const NS = "http://www.w3.org/1999/xhtml";
    const selected = new Set((taxonomy.slots || []).filter((s) => s.enabled !== false).map((s) => String(s.num)));

    if (slotsWrap) {
      while (slotsWrap.firstChild) slotsWrap.removeChild(slotsWrap.firstChild);
      for (const s of taxonomy.slots || []) {
        const slotHl = (plan.highlights || []).filter((h) => String(h.slot) === String(s.num));
        if (!slotHl.length) continue;

        const card = document.createElementNS(NS, "div");
        card.className = "tpt-card";

        const head = document.createElementNS(NS, "div");
        head.className = "tpt-card-head";

        const cb = document.createElementNS(NS, "input");
        cb.type = "checkbox";
        cb.checked = selected.has(String(s.num));
        cb.addEventListener("change", () => {
          if (cb.checked) selected.add(String(s.num));
          else selected.delete(String(s.num));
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
      if (node.value !== v) {
        for (const mi of node.querySelectorAll ? node.querySelectorAll("menuitem") : []) {
          if (mi.getAttribute("value") === v) {
            if ("selectedItem" in node) node.selectedItem = mi;
            node.setAttribute("value", v);
            node.setAttribute("label", mi.getAttribute("label") || v);
            break;
          }
        }
      }
    };

    const vbOpts = io.visualOpts || {};
    if (selTheme && Array.isArray(io.themeOptions) && io.themeOptions.length) {
      let popup = selTheme.menupopup || selTheme.querySelector("menupopup");
      if (popup) {
        while (popup.firstChild) popup.removeChild(popup.firstChild);
        for (const [val, lbl] of io.themeOptions) {
          const mi = document.createXULElement("menuitem");
          mi.setAttribute("value", val);
          mi.setAttribute("label", lbl);
          popup.appendChild(mi);
        }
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
    if (typeof window.AporiaPipelineGuideZotero !== "undefined") {
      const pTitle = pBrandLeft && pBrandLeft.querySelector("h1, h2");
      if (pTitle && typeof window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill === "function") {
        window.AporiaPipelineGuideZotero.stackWorkspaceTitleAndStagePill(document, pTitle, "l2", { compact: true });
      } else if (pBrandLeft && typeof window.AporiaPipelineGuideZotero.appendStagePill === "function") {
        window.AporiaPipelineGuideZotero.appendStagePill(document, pBrandLeft, "l2");
      }
      if (typeof window.AporiaPipelineGuideZotero.bindF4DoctorShortcut === "function") {
        window.AporiaPipelineGuideZotero.bindF4DoctorShortcut(document, {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage Preview (Zotero)",
        });
      }
      if (pBrandRight && aaBtn) {
        const prevOpts = {
          stageId: "l2",
          sourcePluginId: "zotero-taxonomy-triage@asstrole",
          sourcePluginName: "Taxonomy Triage Preview (Zotero)",
        };
        if (typeof window.AporiaPipelineGuideZotero.createBetaBadge === "function") {
          pBrandRight.insertBefore(window.AporiaPipelineGuideZotero.createBetaBadge(document, prevOpts), aaBtn);
        }
        if (typeof window.AporiaPipelineGuideZotero.createDoctorIconButton === "function") {
          pBrandRight.insertBefore(window.AporiaPipelineGuideZotero.createDoctorIconButton(document, prevOpts), aaBtn);
        }
        if (typeof window.AporiaPipelineGuideZotero.createGuideIconButton === "function") {
          const gBtn = window.AporiaPipelineGuideZotero.createGuideIconButton(document, {
            title: "Open Taxonomy Triage Interactive Preview & Visual Book Guide",
            onClick: () => {
              if (typeof io.onShowGuide === "function") io.onShowGuide(window);
              else if (typeof window.AporiaPipelineGuideZotero.openStudioGuideDialog === "function") {
                window.AporiaPipelineGuideZotero.openStudioGuideDialog(document, "research-radar");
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
        const lbl = document.createElementNS(NS, "label");
        lbl.className = "tpt-obj-item";
        const cb = document.createElementNS(NS, "input");
        cb.type = "checkbox";
        cb.checked = selectedProfileIds.has(String(p.id || ""));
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
        if (lensCount) metaBits.push(`${lensCount} lens${lensCount === 1 ? "" : "es"}`);
        if (Array.isArray(p.sources) && p.sources.length) metaBits.push(`${p.sources.length} src`);
        if (p.contextBrief) metaBits.push("primed");
        const suffix = metaBits.length ? ` (${metaBits.join(", ")})` : "";
        const txt = document.createElementNS(NS, "span");
        txt.textContent = `${p.name || p.id || "Objective"}${suffix}`;
        lbl.appendChild(txt);

        objList.appendChild(lbl);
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
