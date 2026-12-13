/* Taxonomy PDF Triage — Preview Dialog */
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
    const slotsWrap = document.getElementById("tpt-slots-list");
    const skipDetails = document.getElementById("tpt-skipped-details");
    const skipSummary = document.getElementById("tpt-skipped-summary");
    const skipList = document.getElementById("tpt-skipped-list");

    const verifiedCount = plan.stats?.verified ?? (plan.highlights ? plan.highlights.length : 0);
    const skippedCount = plan.stats?.skipped ?? (plan.skipped ? plan.skipped.length : 0);

    if (pagesEl) pagesEl.textContent = String(plan.pagesScanned || 0);
    if (verEl) verEl.textContent = String(verifiedCount);
    if (skipEl) skipEl.textContent = String(skippedCount);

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
        title.textContent = `${s.emoji || ""} ${s.name || "Slot " + s.num} (${slotHl.length})`;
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
    const selLayout = document.getElementById("tpt-sel-layout");
    const selTheme = document.getElementById("tpt-sel-theme");
    const profWrap = document.getElementById("tpt-profile-wrap");
    const selProfile = document.getElementById("tpt-sel-profile");
    const btnObsidian = document.getElementById("tpt-btn-obsidian");

    const vbOpts = io.visualOpts || {};
    if (chkPdf) chkPdf.checked = vbOpts.pdfDefault !== false;
    if (chkSvg) chkSvg.checked = Boolean(vbOpts.svgDefault);
    if (selLayout && vbOpts.layout) selLayout.value = vbOpts.layout;
    if (selTheme && vbOpts.theme) selTheme.value = vbOpts.theme;

    const profiles = Array.isArray(io.researchProfiles) ? io.researchProfiles : [];
    if (profWrap && selProfile && profiles.length) {
      profWrap.hidden = false;
      while (selProfile.firstChild) selProfile.removeChild(selProfile.firstChild);
      const optNone = document.createElementNS(NS, "option");
      optNone.value = "";
      optNone.textContent = "None — General Reading";
      selProfile.appendChild(optNone);
      for (const p of profiles) {
        const opt = document.createElementNS(NS, "option");
        opt.value = String(p.id || "");
        opt.textContent = String(p.name || p.id || "Profile");
        selProfile.appendChild(opt);
      }
      if (io.activeResearchProfileId && profiles.some((p) => p.id === io.activeResearchProfileId)) {
        selProfile.value = io.activeResearchProfileId;
      }
    }

    if (btnObsidian && io.obsidianUri) {
      btnObsidian.hidden = false;
      btnObsidian.addEventListener("click", () => {
        io.result = { action: "obsidian-excalidraw" };
        window.close();
      });
    }

    const closeWith = (action) => {
      io.result = {
        action,
        slots: [...selected],
        attachPdf: chkPdf ? chkPdf.checked : false,
        attachSvg: chkSvg ? chkSvg.checked : false,
        layout: selLayout ? selLayout.value : "bento",
        theme: selTheme ? selTheme.value : "dark",
        profileId: selProfile && !profWrap?.hidden ? selProfile.value : "",
      };
      window.close();
    };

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
