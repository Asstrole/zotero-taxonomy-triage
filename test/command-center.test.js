"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const isObsidianLayout = fs.existsSync(path.join(__dirname, "../src/core/command-center-core.js"));
const cc = require(
  isObsidianLayout
    ? "../src/core/command-center-core.js"
    : "../addon/content/command-center-core.js"
);
const triageCore = require(
  isObsidianLayout
    ? "../src/core/triage-core.js"
    : "../addon/content/triage-core.js"
);

const FLOWER_CHAR = "\uD83C\uDF38";

describe("command-center-core", () => {
  it("normalizes objective activation flags, tracks drift hashes, manages Study Packs, and rolls back 10-slot auto-snapshots losslessly", () => {
    // 1. Backwards-compatible legacy profile normalization + explicit overrides
    const legacyNormalized = cc.normalizeCommandCenterObjectives([
      {
        id: "obj_legacy",
        name: "Legacy Framework",
        enabled: true,
        color: "#38bdf8",
        objective: "Explore institutional durability",
        lenses: ["Governance: Local rule formation", "Legitimacy"],
      },
      {
        id: "obj_custom",
        name: "Track-A Bracketed Study",
        enabled: true,
        enabledInBatch: true,
        enabledInPreview: false,
        enabledInConstellation: false,
        studyTag: "Chapter 2",
        version: "1.2",
        color: "#E56EEE",
        objective: "Compare epistemic norms",
        lenses: ["Epistemic Calibration"],
      },
    ]);

    assert.equal(legacyNormalized.length, 2);
    assert.equal(legacyNormalized[0].enabledInBatch, true);
    assert.equal(legacyNormalized[0].enabledInPreview, true);
    assert.equal(legacyNormalized[0].enabledInConstellation, true);
    assert.equal(legacyNormalized[0].version, "1.0");
    assert.equal(legacyNormalized[1].enabledInBatch, true);
    assert.equal(legacyNormalized[1].enabledInPreview, false);
    assert.equal(legacyNormalized[1].enabledInConstellation, false);
    assert.equal(legacyNormalized[1].studyTag, "Chapter 2");
    assert.equal(legacyNormalized[1].version, "1.2");

    // Verify triageCore.normalizeResearchProfiles also preserves all extended Command Center fields
    const viaTriage = triageCore.normalizeResearchProfiles(legacyNormalized);
    assert.equal(viaTriage[1].enabledInPreview, false);
    assert.equal(viaTriage[1].enabledInConstellation, false);
    assert.equal(viaTriage[1].studyTag, "Chapter 2");
    assert.equal(viaTriage[1].version, "1.2");

    // 2. Drift hash, version bump, and fork
    assert.equal(cc.isObjectiveDrifted(legacyNormalized[0]), true, "unsaved objective starts drifted");
    legacyNormalized[0].lastSavedHash = cc.computeObjectiveContentHash(legacyNormalized[0]);
    assert.equal(cc.isObjectiveDrifted(legacyNormalized[0]), false, "saved hash matches content");
    legacyNormalized[0].objective = "Updated focus text";
    assert.equal(cc.isObjectiveDrifted(legacyNormalized[0]), true, "edited objective shows drift");

    assert.equal(cc.bumpSemverMinor("1.0"), "1.1");
    assert.equal(cc.bumpSemverMinor("2.9"), "2.10");
    const forked = cc.forkObjective(legacyNormalized[1], { nowISO: "2026-12-17T10:00:00.000Z" });
    assert.notEqual(forked.id, legacyNormalized[1].id);
    assert.ok(forked.name.includes("(Fork)"));
    assert.equal(forked.version, "1.0");
    assert.equal(forked.enabledInConstellation, true);
    assert.ok(cc.buildObjectiveRubricPreview(legacyNormalized[0]).includes("Pass 2 Grounding Guardrail"));

    // 3. Study Pack CRUD & Unified List (saved + vault + 5 built-in presets)
    const customPack = cc.createStudyPackFromWorkspace({
      name: "Dissertation Chapter 2",
      description: "Qualitative coding protocol",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: legacyNormalized,
      batchDefaults: { layout: "radial", theme: "dark", outputs: { refiQdaBridge: true } },
      nowISO: "2026-12-17T10:00:00.000Z",
    });
    assert.equal(customPack.schema, cc.STUDY_PACK_SCHEMA);
    let savedPacks = cc.upsertSavedPack([], customPack);
    assert.equal(savedPacks.length, 1);

    const unified = cc.listUnifiedPacks({
      savedPacks,
      builtinPacks: triageCore.BUILTIN_DISCIPLINE_PACKS,
      vaultPacks: [{ id: "vault_pack_1", name: "Vault Discovered Pack", palette: cc.DEFAULT_SLOTS, objectives: [] }],
    });
    assert.equal(unified.length, 7, "1 saved + 1 vault + 5 built-in discipline packs");
    assert.equal(unified.filter((p) => p.builtIn).length, 5);

    savedPacks = cc.removeSavedPack(savedPacks, customPack.id);
    assert.equal(savedPacks.length, 0);

    // 4. Rolling 10-slot Auto-Snapshots + Lossless Install & Rollback
    let snaps = [];
    for (let i = 0; i < 13; i++) {
      const pushed = cc.pushWorkspaceSnapshot(
        snaps,
        { palette: cc.DEFAULT_SLOTS, objectives: legacyNormalized, activeStudyPackId: `p_${i}` },
        { reason: `step-${i}`, nowISO: `2026-12-17T10:${String(i).padStart(2, "0")}:00.000Z` }
      );
      snaps = pushed.snapshots;
    }
    assert.equal(snaps.length, cc.MAX_SNAPSHOTS, "rolling snapshots cap strictly at 10");
    assert.equal(snaps[0].activeStudyPackId, "p_12", "newest snapshot is first");

    const origState = {
      palette: cc.DEFAULT_SLOTS,
      objectives: legacyNormalized,
      batchDefaults: { layout: "bento", theme: "dark" },
      activeStudyPackId: "orig_study",
    };
    const builtinTarget = unified.find((p) => p.builtIn);
    const installed = cc.installStudyPackWithSnapshot(origState, builtinTarget, {
      scope: "full",
      snapshots: [],
      nowISO: "2026-12-17T11:00:00.000Z",
    });
    assert.equal(installed.snapshots.length, 1);
    assert.equal(installed.state.activeStudyPackId, builtinTarget.id);
    assert.equal(installed.state.objectives.length, builtinTarget.objectives.length);

    const restored = cc.restoreWorkspaceSnapshot(installed.snapshots, installed.snapshots[0].id);
    assert.equal(restored.activeStudyPackId, "orig_study");
    assert.equal(restored.objectives.length, 2);
    assert.equal(restored.objectives[1].enabledInConstellation, false);
    assert.equal(restored.palette[0].hex, cc.DEFAULT_SLOTS[0].hex);
  });

  it("computes deterministic live Evidence Saturation metrics across saturated, growing, gap, and unstarted objectives", () => {
    const objectives = [
      {
        id: "obj_sat",
        name: "Provenance Audit",
        color: "#5FB236",
        lenses: [
          "Audit Calibration: Clinician trust adjustment via provenance citations",
          "Cognitive Forcing: Deliberative reflection prompts reducing automation bias",
        ],
      },
      {
        id: "obj_grow",
        name: "Institutional Memory",
        color: "#38BDF8",
        lenses: [
          "Archival Decay: Loss of metadata over decades",
          "Custodial Trust: Institutional stewardship obligations",
        ],
      },
      {
        id: "obj_gap",
        name: "Sparse Multi-Lens Study",
        color: "#F19837",
        lenses: ["Alpha Construct", "Beta Construct", "Gamma Construct", "Delta Construct"],
      },
      {
        id: "obj_zero",
        name: "Unstarted Exploratory Lens",
        color: "#E56EEE",
        lenses: ["Quantum Epistemology"],
      },
    ];

    const corpus = [
      {
        id: "paper1",
        title: "Alpha (2024)",
        readingTier: "tier1",
        passages: [
          "Audit calibration improved substantially when provenance citations were shown.",
          "Cognitive forcing prompts curbed over-reliance during diagnosis.",
        ],
      },
      {
        id: "paper2",
        title: "Beta (2025)",
        tags: ["#triage-tier-1"],
        passages: ["Audit calibration across teaching hospitals remained stable."],
      },
      {
        id: "paper3",
        title: "Gamma (2026)",
        readingTier: "tier2",
        passages: ["Cognitive forcing checklists prevented premature closure."],
      },
      {
        id: "paper4",
        title: "Delta (2025)",
        passages: ["Archival decay erodes digital provenance metadata across decades."],
      },
      {
        id: "paper5",
        title: "Epsilon (2025)",
        passages: ["Alpha construct showed modest convergence in preliminary fieldwork."],
      },
    ];

    const sat = cc.computeObjectiveSaturation(objectives, corpus);
    const byId = Object.fromEntries(sat.map((r) => [r.objectiveId, r]));

    assert.equal(byId.obj_sat.status, "saturated");
    assert.equal(byId.obj_sat.paperCount, 3);
    assert.equal(byId.obj_sat.coveredLenses, 2);
    assert.equal(byId.obj_sat.uncoveredLenses.length, 0);
    assert.equal(byId.obj_sat.saturationPct, 100);
    assert.equal(byId.obj_sat.tier1Count, 2);

    assert.equal(byId.obj_grow.status, "growing");
    assert.equal(byId.obj_grow.paperCount, 1);
    assert.equal(byId.obj_grow.coveredLenses, 1);
    assert.deepEqual(byId.obj_grow.uncoveredLenses, ["Custodial Trust"]);
    assert.equal(byId.obj_grow.saturationPct, 50);

    assert.equal(byId.obj_gap.status, "gap");
    assert.equal(byId.obj_gap.saturationPct, 25);
    assert.equal(byId.obj_gap.uncoveredLenses.length, 3);

    assert.equal(byId.obj_zero.status, "unstarted");
    assert.equal(byId.obj_zero.paperCount, 0);
    assert.equal(byId.obj_zero.passageCount, 0);

    const summary = cc.summarizeSaturationPortfolio(sat);
    assert.equal(summary.totalObjectives, 4);
    assert.equal(summary.saturatedCount, 1);
    assert.equal(summary.growingCount, 1);
    assert.equal(summary.gapCount, 1);
    assert.equal(summary.unstartedCount, 1);
  });

  it("diffs incoming co-author packs side-by-side and applies cherry-picked merges with lossless auto-snapshot", () => {
    const currentState = {
      palette: cc.DEFAULT_SLOTS.map((s) => Object.assign({}, s)),
      objectives: cc.normalizeCommandCenterObjectives([
        {
          id: "obj_shared",
          name: "Shared Phenomenology Lens",
          color: "#FFD400",
          objective: "Original goal",
          lenses: ["Lived Experience: First-person account", "Temporal Rupture: Disrupted timeline"],
        },
      ]),
      batchDefaults: cc.normalizeBatchDefaults({}),
    };

    const incomingSlots = cc.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
    incomingSlots[0] = Object.assign({}, incomingSlots[0], { hex: "#FACC15", name: "Amber Gold" }); // recolored
    incomingSlots[1] = Object.assign({}, incomingSlots[1], { name: "Ethical Tension" }); // renamed
    incomingSlots[2] = Object.assign({}, incomingSlots[2], { label: "Critical counter-claims and contradictions" }); // redefined

    const incomingPack = {
      title: "Co-Author Revision Pack",
      palette: incomingSlots,
      objectives: [
        {
          id: "obj_shared",
          name: "Shared Phenomenology Lens",
          color: "#FFD400",
          objective: "Original goal",
          lenses: [
            "Lived Experience: Updated richer phenomenological definition",
            "Material Mediation: Artifact agency in studio practice",
          ],
        },
        {
          id: "obj_brand_new",
          name: "Co-Author Secondary Lens",
          color: "#2DD4BF",
          objective: "Examine curatorial framing",
          lenses: ["Institutional Framing"],
        },
      ],
    };

    const diff = cc.diffMethodologyImport(currentState, incomingPack);
    assert.equal(diff.slots[0].status, "recolored");
    assert.equal(diff.slots[1].status, "renamed");
    assert.equal(diff.slots[2].status, "redefined");
    assert.equal(diff.slots[3].status, "unchanged");
    assert.equal(diff.summary.slotChanges, 3);
    assert.equal(diff.summary.modifiedObjectives, 1);
    assert.equal(diff.summary.newObjectives, 1);

    const modObj = diff.objectives.find((o) => o.id === "obj_shared");
    assert.equal(modObj.status, "modified");
    assert.deepEqual(modObj.addedLenses, ["Material Mediation"]);
    assert.deepEqual(modObj.removedLenses, ["Temporal Rupture"]);
    assert.deepEqual(modObj.modifiedLenses, ["Lived Experience"]);

    // Cherry-pick ONLY Slot 2 (renamed) and obj_brand_new (leaving Slot 1 & obj_shared untouched!)
    const merged = cc.applyCherryPickedMerge(
      currentState,
      diff,
      ["slot:2", "obj:obj_brand_new"],
      { snapshots: [], nowISO: "2026-12-17T12:00:00.000Z" }
    );

    assert.equal(merged.snapshots.length, 1, "auto-snapshot created before cherry-pick merge");
    assert.deepEqual(merged.appliedSlots, [2]);
    assert.deepEqual(merged.appliedObjectives, ["obj_brand_new"]);
    assert.equal(merged.state.palette[0].hex, "#FFD400", "unselected Slot 1 preserved");
    assert.equal(merged.state.palette[1].name, "Ethical Tension", "selected Slot 2 applied");
    assert.equal(merged.state.objectives.length, 2);
    assert.equal(
      merged.state.objectives.find((o) => o.id === "obj_shared").lensEntries.length,
      2,
      "unselected modified objective preserved"
    );
    assert.ok(merged.state.objectives.some((o) => o.id === "obj_brand_new"));
    // Original state must remain unmutated
    assert.equal(currentState.palette[1].name, "Orange");
    assert.equal(currentState.objectives.length, 1);
  });

  it("strips local paths, vault URIs, API keys, and sensitive fields in scrubForColleagueShare", () => {
    const fakeUnix = ["", "home", "scholar", "Documents", "Vault", "note.md"].join("/");
    const fakeMac = ["", "Users", "Scholar", "Research", "draft.md"].join("/");
    const fakeWin = ["C:", "Users", "Scholar", "Obsidian", "file.md"].join("\\");
    const fakeOpenAi = ["sk", "-", "a".repeat(26)].join("");
    const fakeGemini = ["AI", "za", "B".repeat(32)].join("");
    const fakeGh = ["gh", "p_", "C".repeat(30)].join("");
    const fakeObsUri = ["obsidian", "://open?vault=PrivateVault&file=SecretNote"].join("");

    const dirtyPayload = {
      name: "Shared Study Pack",
      description: `Notes in ${fakeUnix} and ${fakeWin} plus macOS ${fakeMac} (${fakeObsUri})`,
      apiKey: fakeOpenAi,
      geminiApiKey: fakeGemini,
      lastBatchCheckpoint: { remainingPaths: [fakeUnix] },
      sourcePath: fakeUnix,
      objectives: [
        {
          id: "obj_1",
          name: "Lens A",
          objective: `Token leak test ${fakeOpenAi} ${fakeGemini} ${fakeGh} inside PrivateVault ${FLOWER_CHAR}`,
          sources: [{ kind: "obsidian-note", title: "Ostrom (1990)", path: fakeUnix, excerpt: `Ref at ${fakeWin}` }],
        },
      ],
    };

    const res = cc.scrubForColleagueShare(dirtyPayload, { vaultName: "PrivateVault" });
    assert.equal(res.clean, true);
    assert.ok(res.strippedCount >= 10, `expected >= 10 stripped artifacts, got ${res.strippedCount}`);
    const jsonStr = JSON.stringify(res.scrubbed);
    assert.ok(!jsonStr.includes(fakeUnix), "Unix path stripped");
    assert.ok(!jsonStr.includes(fakeMac), "macOS path stripped");
    assert.ok(!jsonStr.includes(fakeWin), "Windows path stripped");
    assert.ok(!jsonStr.includes(fakeOpenAi), "OpenAI key stripped");
    assert.ok(!jsonStr.includes(fakeGemini), "Gemini key stripped");
    assert.ok(!jsonStr.includes(fakeGh), "GitHub token stripped");
    assert.ok(!jsonStr.includes("PrivateVault"), "Vault name stripped");
    assert.ok(!jsonStr.includes(FLOWER_CHAR), "Retired flower symbol stripped");
    assert.equal(res.scrubbed.apiKey, undefined);
    assert.equal(res.scrubbed.lastBatchCheckpoint, undefined);
    assert.equal(res.scrubbed.objectives[0].sources[0].title, "Ostrom (1990)", "scholarly title preserved");
    assert.equal(res.scrubbed.objectives[0].sources[0].path, "", "source local path stripped");
  });

  it("packages a valid 5-file Colleague Share Kit .zip verified by readZipEntries, unzip -t, XML parser, and OLED HTML checks", () => {
    const pack = cc.createStudyPackFromWorkspace({
      name: "Cognitive Provenance Study",
      description: "9-slot semantic palette and dual analytical lenses for collaborative screening.",
      version: "1.3",
      palette: cc.DEFAULT_SLOTS,
      objectives: [
        {
          id: "obj_prov",
          name: "Provenance & Trust",
          color: "#38BDF8",
          studyTag: "Paper 1",
          version: "1.3",
          objective: "Examine how verbatim provenance shapes human trust calibration.",
          contextBrief: "Builds on empirical verification research in high-stakes judgment.",
          lenses: [
            "Verification Accuracy: Rate of catching unsupported claims",
            "Over-Reliance Mitigation: Behavioral guards against automation bias",
          ],
        },
      ],
      nowISO: "2026-12-17T12:00:00.000Z",
    });

    const bundle = cc.buildColleagueShareBundle(pack, {
      triageCore,
      dateISO: "2026-12-17",
      includeQdc: true,
      includeHtml: true,
      includeJson: true,
    });

    assert.ok(bundle.zipBytes instanceof Uint8Array && bundle.zipBytes.length > 500);
    assert.equal(bundle.zipBytes[0], 0x50);
    assert.equal(bundle.zipBytes[1], 0x4b);
    assert.deepEqual(bundle.files, [
      "00_Contents.md",
      "Methodology_Pack.md",
      "Codebook_CAQDAS.qdc",
      "Methodology_Handout.html",
      "Palette_Only.json",
    ]);

    // 1. Round-trip via pure-JS readZipEntries
    const zipParsed = triageCore.readZipEntries(bundle.zipBytes);
    const entries = Array.isArray(zipParsed) ? zipParsed : zipParsed.entries;
    assert.equal(entries.length, 5);
    const byName = Object.fromEntries(entries.map((e) => [e.name, new TextDecoder("utf-8").decode(e.data)]));
    assert.ok(byName["00_Contents.md"].includes("Itemized File-by-File Guide"));
    assert.ok(byName["00_Contents.md"].includes("Opens with:"));
    assert.ok(byName["00_Contents.md"].includes("Where to Start (No Software Required)"));

    // 2. Round-trip via parseColleagueImportPayload into Co-Author Diff engine
    const reparsed = cc.parseColleagueImportPayload(bundle.zipBytes, { triageCore });
    assert.equal(reparsed.format, "colleague-zip-kit");
    assert.equal(reparsed.palette.length, 9);
    assert.equal(reparsed.objectives.length, 1);
    assert.equal(reparsed.objectives[0].name, "Provenance & Trust");

    // 3. Validate OLED #05070a Handout HTML, zero CDNs, zero flowers, valid inline script
    const html = byName["Methodology_Handout.html"];
    assert.ok(html.includes('data-theme="dark"') && html.includes("color-scheme: dark"));
    assert.ok(html.includes("--bg: #05070a;"), "OLED near-black default enforced");
    assert.ok(html.includes("@media print"), "print stylesheet present");
    assert.ok(html.includes("is-white-dot"), "white dot contrast ring present");
    assert.ok(!html.includes(FLOWER_CHAR), "zero retired flower symbols");
    assert.ok(!/<(?:script|link)[^>]+https?:\/\//i.test(html), "zero external CDN references");
    const scriptMatch = /<script>([\s\S]*?)<\/script>/i.exec(html);
    assert.ok(scriptMatch && scriptMatch[1].trim().length > 50, "inline script present");
    assert.doesNotThrow(() => new Function(scriptMatch[1]), "inline handout script compiles cleanly");

    // 4. Validate Palette_Only.json
    const palObj = JSON.parse(byName["Palette_Only.json"]);
    assert.equal(Object.keys(palObj.slots).length, 9);

    // 5. System unzip -t & Python xml.etree.ElementTree validation on Codebook_CAQDAS.qdc
    const tmpZip = path.join(os.tmpdir(), `cc-test-${Date.now()}.zip`);
    try {
      fs.writeFileSync(tmpZip, bundle.zipBytes);
      execFileSync("unzip", ["-t", tmpZip], { stdio: "pipe" });
      execFileSync(
        "python3",
        [
          "-c",
          "import sys, zipfile, xml.etree.ElementTree as ET; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; root=ET.fromstring(z.read('Codebook_CAQDAS.qdc')); assert root.tag.endswith('CodeBook')",
          tmpZip,
        ],
        { stdio: "pipe" }
      );
    } finally {
      if (fs.existsSync(tmpZip)) fs.unlinkSync(tmpZip);
    }
  });

  it("generates publication-ready Methods Transparency Boilerplate and runs Suite Registry drift & broadcast", async () => {
    const pack = cc.createStudyPackFromWorkspace({
      name: "Authentic Provenance Inquiry",
      version: "2.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [
        {
          id: "o1",
          name: "Constructivist Authenticity",
          color: "#FFD400",
          studyTag: "Chapter 3",
          version: "2.0",
          objective: "Examine interpretive criteria across curatorial discourse.",
          lenses: ["Provenance Discourse: How authenticity is articulated"],
        },
      ],
    });

    const methodsMd = cc.buildMethodsTransparencyMD(pack, {
      saturation: [
        { objectiveId: "o1", paperCount: 12, passageCount: 44, coveredLenses: 1, totalLenses: 1, saturationPct: 100 },
      ],
      corpusStats: { paperCount: 18, passageCount: 120, tier1Count: 7 },
      dateISO: "2026-12-17",
    });

    assert.ok(methodsMd.includes("Table 1. Semantic Coding Taxonomy Codebook"));
    assert.ok(methodsMd.includes("Verbatim Text-Layer Anchoring"));
    assert.ok(methodsMd.includes("REFI-QDA 1.0 XML"));
    assert.ok(methodsMd.includes("Constructivist Authenticity"));
    assert.ok(methodsMd.includes("12 papers, 44 passages"));
    assert.ok(methodsMd.includes("18 (7 prioritized for Tier 1"));
    assert.ok(!methodsMd.includes(FLOWER_CHAR));

    // Suite Registry + Palette Drift & Atomic Broadcast (works on both object and function/namespace hosts like Zotero)
    const fnHost = function ZoteroNamespace() {};
    const fnReg = cc.createSuiteRegistryAdapter(fnHost, "ResearcherSuiteRegistry");
    assert.strictEqual(fnHost.ResearcherSuiteRegistry, fnReg);
    const mockHost = {};
    const reg = cc.createSuiteRegistryAdapter(mockHost, "__researcherSuiteRegistry");
    assert.strictEqual(mockHost.__researcherSuiteRegistry, reg);

    const events = [];
    const unsub = reg.subscribe((ev) => events.push(ev));

    let peerSlots = cc.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
    peerSlots[0] = Object.assign({}, peerSlots[0], { hex: "#112233", name: "Drifted Slot" });

    reg.registerPlugin({
      id: "taxonomy-constellation",
      name: "Constellation",
      layer: 3,
      version: "1.2.0",
      getPalette: () => ({ slots: peerSlots }),
      applyPalette: async (slots) => {
        peerSlots = slots;
      },
    });
    reg.registerPlugin({
      id: "taxonomy-notetaker",
      name: "Note-Taker",
      layer: 1,
      version: "1.6.0",
      getPalette: () => ({ slots: cc.DEFAULT_SLOTS }),
    });
    reg.registerPlugin({
      id: "citation-provenance",
      name: "Citation Provenance",
      layer: 4,
      version: "1.0.0",
    });

    const ordered = reg.listPlugins();
    assert.deepEqual(
      ordered.map((p) => p.id),
      ["taxonomy-notetaker", "taxonomy-constellation", "citation-provenance"],
      "sorted by layer ascending"
    );

    const beforeDrift = reg.computeDrift(cc.DEFAULT_SLOTS);
    assert.equal(beforeDrift.syncedCount, 1);
    assert.equal(beforeDrift.driftedCount, 1);
    assert.equal(beforeDrift.missingCount, 1);
    assert.deepEqual(
      beforeDrift.peers.find((p) => p.id === "taxonomy-constellation").driftedSlots,
      [1]
    );

    const bRes = await reg.broadcastPalette(cc.DEFAULT_SLOTS);
    assert.deepEqual(bRes.appliedIds, ["taxonomy-constellation"]);
    assert.equal(bRes.errors.length, 0);

    const afterDrift = reg.computeDrift(cc.DEFAULT_SLOTS);
    assert.equal(afterDrift.driftedCount, 0);
    assert.equal(afterDrift.allSynced, true);

    assert.equal(reg.unregisterPlugin("taxonomy-constellation"), true);
    assert.equal(reg.listPlugins().length, 2);
    unsub();
    assert.ok(events.includes("register") && events.includes("broadcastPalette") && events.includes("unregister"));
  });

  it("v1.13.1 post-audit hardening: Codebook_CAQDAS.qdc preserves custom slots, colors, objectives & lenses inside Colleague Share Kit", () => {
    const customSlots = cc.DEFAULT_SLOTS.map((s) => Object.assign({}, s));
    customSlots[0] = Object.assign({}, customSlots[0], { name: "Custom Directive Alpha", hex: "#123456", label: "Custom slot 1 rubric" });
    const pack = {
      id: "pack-qdc-check",
      name: "Custom QDC Audit Study",
      version: "1.1",
      palette: customSlots,
      objectives: [
        {
          id: "obj-qdc",
          name: "Governance Lens Group",
          color: "#38BDF8",
          objective: "Evaluate governance rules.",
          lenses: ["Accountability Rules: Quarterly hearings", "Budget Continuity: Multi-year funding"],
        },
      ],
    };
    const bundle = cc.buildColleagueShareBundle(pack, {
      triageCore,
      dateISO: "2026-12-17",
      includeQdc: true,
      includeHtml: true,
      includeJson: true,
    });
    const zip = triageCore.readZipEntries(bundle.zipBytes);
    const qdcXml = zip.getText("Codebook_CAQDAS.qdc");
    assert.ok(qdcXml.includes('name="Custom Directive Alpha"') && qdcXml.includes('color="#123456"'), "Custom slot name & hex must be preserved in Codebook_CAQDAS.qdc");
    assert.ok(qdcXml.includes('name="Objective: Governance Lens Group"'), "Research Objective wrapper code must be exported in Codebook_CAQDAS.qdc");
    assert.ok(qdcXml.includes('name="Accountability Rules"') && qdcXml.includes('name="Budget Continuity"'), "Analytical lenses must be exported as child <Code> elements in Codebook_CAQDAS.qdc");
  });

  it("v1.14.0 classifies all 9 suite asset categories, groups sibling outputs by study run, and detects superseded duplicates accurately", () => {
    const samples = [
      { path: "_Triage_Reports/Batch Triage Report — Urban Climate Governance (2026-12-17 0915).md", sizeBytes: 18400, mtime: Date.parse("2026-12-17T09:15:00Z") },
      { path: "Visual Summaries/VS — Urban Climate Governance.excalidraw.md", sizeBytes: 64200, mtime: Date.parse("2026-12-17T09:16:00Z") },
      { path: "_Triage_Reports/Advisor Brief — Urban Climate Governance (2026-12-17).html", sizeBytes: 128000, mtime: Date.parse("2026-12-17T09:17:00Z") },
      { path: "_Triage_Reports/Literature Matrix — Urban Climate Governance (2026-12-17).csv", sizeBytes: 9500, mtime: Date.parse("2026-12-17T09:17:00Z") },
      { path: "_Triage_Reports/PRISMA Summary — Urban Climate Governance (2026-12-17).svg", sizeBytes: 14200, mtime: Date.parse("2026-12-17T09:17:00Z") },
      { path: "_Triage_Reports/NotebookLM Packet — Urban Climate Governance (2026-12-17).md", sizeBytes: 42100, mtime: Date.parse("2026-12-17T09:18:00Z") },
      { path: "_Triage_Reports/Defense Q&A — Urban Climate Governance (2026-12-17).md", sizeBytes: 22400, mtime: Date.parse("2026-12-17T09:18:00Z") },
      { path: "_Triage_Reports/Defense Q&A Anki — Urban Climate Governance (2026-12-17).tsv", sizeBytes: 15800, mtime: Date.parse("2026-12-17T09:18:00Z") },
      { path: "_Triage_Reports/REFI-QDA — Urban Climate Governance (2026-12-17).qdpx", sizeBytes: 245000, mtime: Date.parse("2026-12-17T09:19:00Z") },
      { path: "_Triage_Reports/Coded Excerpts — Urban Climate Governance (2026-12-17).csv", sizeBytes: 31000, mtime: Date.parse("2026-12-17T09:19:00Z") },
      { path: "_Constellation_Exports/Constellation Mural — Urban Climate Governance (2026-12-17).svg", sizeBytes: 91000, mtime: Date.parse("2026-12-17T09:20:00Z") },
      { path: "_Provenance_Reports/Citation Provenance — Urban Climate Governance (2026-12-17).md", sizeBytes: 12000, mtime: Date.parse("2026-12-17T09:21:00Z") },
      { path: "_Study_Chronicles/Urban Climate Governance - Study Chronicle.md", frontmatter: { aa_chronicle_schema: "aa-study-chronicle-v1", study_name: "Urban Climate Governance" }, sizeBytes: 7400, mtime: Date.parse("2026-12-17T09:22:00Z") },
      { path: "_Manuscripts/Urban Climate Governance.docx", sizeBytes: 42000, mtime: Date.parse("2026-12-17T09:23:00Z") },
      // Earlier duplicate runs of Triage Report — Ethics (2 older should be superseded, 1 newest kept)
      { path: "_Triage_Reports/Triage Report — Ethics (2026-12-10 0800).md", sizeBytes: 8000, mtime: Date.parse("2026-12-10T08:00:00Z") },
      { path: "_Triage_Reports/Triage Report — Ethics (2026-12-14 1430).md", sizeBytes: 11000, mtime: Date.parse("2026-12-14T14:30:00Z") },
      { path: "_Triage_Reports/Triage Report — Ethics (2026-12-16 1800).md", sizeBytes: 14000, mtime: Date.parse("2026-12-16T18:00:00Z") },
      // Standalone older visual book PDF
      { path: "Visual Summaries/Visual Book — Single Paper 2025.pdf", sizeBytes: 512000, mtime: Date.parse("2026-12-01T10:00:00Z") },
    ];

    const classified = samples.map((s) => cc.classifyResearchAsset(s));
    const seenCats = new Set(classified.map((c) => c.category));
    for (const expected of cc.ASSET_CATEGORY_ORDER) {
      assert.ok(seenCats.has(expected), `Expected category "${expected}" to be classified`);
    }
    const nonSuite = cc.classifyResearchAsset({ path: "Notes/Grocery List.md", sizeBytes: 120 });
    assert.equal(nonSuite.isSuiteAsset, false);

    // Superseded detection: keeps newest Ethics report & flags 2 older ones, WITHOUT falsely superseding sibling formats (.md vs .tsv, .qdpx vs .csv, Matrix vs PRISMA)
    const enriched = cc.detectSupersededAssets(classified);
    const superseded = enriched.filter((a) => a.isSuperseded);
    assert.equal(superseded.length, 2, "Only the 2 older Ethics Triage Reports should be flagged superseded");
    const newestEthics = enriched.find((a) => a.path.includes("2026-12-16 1800"));
    assert.equal(newestEthics.isSuperseded, false);
    assert.ok(superseded.every((s) => s.supersededById === newestEthics.id));

    // Study run grouping: Urban Climate Governance (14 linked) first, Ethics (3 linked) second, Single Paper (standalone) third
    const runs = cc.groupAssetsByStudyRun(enriched);
    assert.equal(runs.length, 3);
    assert.equal(runs[0].scopeName, "Urban Climate Governance");
    assert.equal(runs[0].isBundle, true);
    assert.equal(runs[0].assetCount, 14);
    assert.equal(runs[0].categoryChips.length, 11);
    assert.ok(runs[0].summaryLine.includes("Matrix") && runs[0].summaryLine.includes("PRISMA") && runs[0].summaryLine.includes(".qdpx"));
    assert.equal(runs[1].scopeName, "Ethics");
    assert.equal(runs[1].supersededCount, 2);
    assert.equal(runs[2].isBundle, false);

    // Filter & sort combinations
    const onlySup = cc.filterAndSortResearchAssets(enriched, { onlySuperseded: true, sortBy: "oldest" });
    assert.equal(onlySup.length, 2);
    assert.equal(onlySup[0].dateISO, "2026-12-10");

    const qdaOnly = cc.filterAndSortResearchAssets(enriched, { category: "refi_qda", sortBy: "largest" });
    assert.equal(qdaOnly.length, 2);
    assert.equal(qdaOnly[0].ext, ".qdpx");

    const byQuery = cc.filterAndSortResearchAssets(enriched, { query: "mural", sortBy: "name" });
    assert.equal(byQuery.length, 1);
    assert.equal(byQuery[0].category, "constellation");

    const byScope = cc.filterAndSortResearchAssets(enriched, { sortBy: "scope" });
    assert.equal(byScope[0].scopeName, "Ethics");
  });

  it("v1.14.0 packages mixed binary + text assets in buildAssetDeliveryBundle with CRC-32 integrity and zero local path leaks", () => {
    const fakeUnix = ["", "home", "researcher", "Vault", "_Triage_Reports", "Brief.html"].join("/");
    const fakeWin = ["C:", "Users", "Researcher", "Obsidian", "Study.qdpx"].join("\\");
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3]);
    const qdpxDummy = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x00, 0x00]);

    const selected = [
      {
        name: "Advisor Brief — Governance (2026-12-17).html",
        path: fakeUnix,
        scopeName: `Governance (${fakeUnix})`,
        dateISO: "2026-12-17",
        data: "<!DOCTYPE html><html><body><h1>Advisor Brief</h1></body></html>",
      },
      {
        name: "Visual Book — Governance.pdf",
        path: "Visual Summaries/Visual Book — Governance.pdf",
        scopeName: "Governance",
        dateISO: "2026-12-17",
        data: pdfBytes,
      },
      {
        name: "REFI-QDA — Governance (2026-12-17).qdpx",
        path: fakeWin,
        scopeName: "Governance",
        dateISO: "2026-12-17",
        data: qdpxDummy,
      },
      {
        // Intentional duplicate basename to test clean deduplication
        name: "Triage Report — Governance (2026-12-17).md",
        data: "# Triage Report\nVerified quotes.",
      },
      {
        name: "Triage Report — Governance (2026-12-17).md",
        data: "# Triage Report Copy",
      },
    ];

    const bundle = cc.buildAssetDeliveryBundle(selected, {
      scopeName: `Urban Governance ${fakeUnix} PrivateVault`,
      dateISO: "2026-12-17",
      triageCore,
      vaultName: "PrivateVault",
    });

    assert.ok(bundle.zipBytes instanceof Uint8Array && bundle.zipBytes.length > 200);
    assert.equal(bundle.files[0], "00_DELIVERY_MANIFEST.md");
    assert.equal(bundle.files.length, 6, "manifest + 5 deduplicated files");
    assert.ok(bundle.files.includes("Triage Report — Governance (2026-12-17)_2.md"));

    // Verify zero absolute local paths or vault name in 00_DELIVERY_MANIFEST.md
    assert.ok(!bundle.manifestMarkdown.includes(fakeUnix), "Unix path must be scrubbed from manifest");
    assert.ok(!bundle.manifestMarkdown.includes(fakeWin), "Windows path must be scrubbed from manifest");
    assert.ok(!bundle.manifestMarkdown.includes("PrivateVault"), "Vault name must be scrubbed from manifest");

    // Verify exact binary + text round-trip via pure-JS readZipEntries & system unzip -t
    const zip = triageCore.readZipEntries(bundle.zipBytes);
    assert.equal(zip.entries.length, 6);
    const pdfOut = zip.entries.find((e) => e.name === "Visual Book — Governance.pdf").data;
    assert.deepEqual(Array.from(pdfOut), Array.from(pdfBytes), "Binary PDF bytes preserved identically");
    const qdpxOut = zip.entries.find((e) => e.name === "REFI-QDA — Governance (2026-12-17).qdpx").data;
    assert.deepEqual(Array.from(qdpxOut), Array.from(qdpxDummy), "Binary QDPX bytes preserved identically");
    const manifestOut = zip.getText("00_DELIVERY_MANIFEST.md");
    assert.ok(manifestOut.includes("Research Asset Delivery Bundle"));

    const tmpZip = path.join(os.tmpdir(), `cc-delivery-${Date.now()}.zip`);
    try {
      fs.writeFileSync(tmpZip, bundle.zipBytes);
      execFileSync("unzip", ["-t", tmpZip], { stdio: "pipe" });
    } finally {
      if (fs.existsSync(tmpZip)) fs.unlinkSync(tmpZip);
    }
  });

  it("v1.14.0 computes corpus triage stats and renders valid XML pure-vector SVG & OLED HTML analytics with all 4 charts, zero flowers, and zero NaN", () => {
    const objectives = [
      {
        id: "obj_gov",
        name: "Urban Governance",
        color: "#38BDF8",
        lenses: [
          "Municipal Accountability: Oversight hearings and public audits",
          "Funding Continuity: Multi-year capital allocations",
          "Community Co-Design: Resident participatory workshops",
        ],
      },
      {
        id: "obj_res",
        name: "Adaptive Resilience",
        color: "#5FB236",
        lenses: [
          "Flood Mitigation: Permeable infrastructure and retention basins",
          "Heat Equity: Canopy distribution across neighborhoods",
        ],
      },
    ];

    const corpusItems = [
      {
        id: "p1",
        title: "Alvarez (2024)",
        dateISO: "2026-12-01",
        readingTier: "tier1",
        auditHealth: "Healthy",
        slotCounts: { "1": 3, "2": 2, "3": 1, "4": 6, "5": 4, "6": 3, "7": 0, "8": 1, "9": 1 },
        passages: [
          "Municipal accountability audits reduced project delays by 28%.",
          "Community co-design workshops reshaped green corridor routing.",
          "Flood mitigation basins absorbed peak runoff during storms.",
        ],
      },
      {
        id: "p2",
        title: "Bhattacharya (2025)",
        dateISO: "2026-12-06",
        readingTier: "tier1",
        auditHealth: "Healthy",
        slotCounts: { "1": 2, "2": 1, "3": 0, "4": 5, "5": 3, "6": 2, "7": 0, "8": 0, "9": 0 },
        passages: [
          "Municipal accountability hearings established clear maintenance metrics.",
          "Funding continuity across five-year budgets protected transit upgrades.",
        ],
      },
      {
        id: "p3",
        title: "Chen & Okafor (2026)",
        dateISO: "2026-12-12",
        readingTier: "tier2",
        auditHealth: "Healthy",
        slotCounts: { "1": 1, "2": 1, "3": 0, "4": 3, "5": 2, "6": 2, "7": 0, "8": 1, "9": 0 },
        passages: [
          "Municipal accountability paired with community co-design boosted adoption.",
          "Flood mitigation infrastructure cut insurance claims.",
        ],
      },
      {
        id: "p4",
        title: "Delgado (2026)",
        dateISO: "2026-12-17",
        readingTier: "tier3",
        auditHealth: "Needs review",
        slotCounts: { "1": 1, "2": 0, "3": 0, "4": 2, "5": 1, "6": 1, "7": 0, "8": 1, "9": 0 },
        passages: ["Community co-design remains under-tested in small municipalities."],
      },
    ];

    const assets = [
      cc.classifyResearchAsset({ path: "_Triage_Reports/Triage Report — Governance (2026-12-17).md", sizeBytes: 18000 }),
      cc.classifyResearchAsset({ path: "_Triage_Reports/Advisor Brief — Governance (2026-12-17).html", sizeBytes: 120000 }),
    ];

    const stats = cc.computeCorpusTriageStats({
      corpusItems,
      assets,
      objectives,
      taxonomy: { slots: cc.DEFAULT_SLOTS },
    });

    assert.equal(stats.totalPapers, 4);
    assert.equal(stats.tier1Count, 2);
    assert.equal(stats.tier2Count, 1);
    assert.equal(stats.tier3Count, 1);
    assert.equal(stats.auditHealthyPct, 75);
    assert.equal(stats.totalAssets, 2);
    assert.ok(stats.blindSpots.some((b) => b.includes("Slot 7")), "Zero-coded Slot 7 should be surfaced as a blind spot");
    assert.equal(stats.velocityTimeline.length, 4);

    for (const theme of ["dark", "light"]) {
      const svgRes = cc.renderTriageAnalyticsSVG(stats, {
        taxonomy: { slots: cc.DEFAULT_SLOTS },
        theme,
        scopeName: "Urban Climate Governance",
        dateISO: "2026-12-17",
      });
      const svg = svgRes.svg;
      assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"));
      assert.ok(svg.includes('data-section="coding-balance"'));
      assert.ok(svg.includes('data-section="prisma-tiers"'));
      assert.ok(svg.includes('data-section="objective-heatmap"'));
      assert.ok(svg.includes('data-section="velocity-sparkline"'));
      assert.ok(!svg.includes(FLOWER_CHAR), "Zero retired flower symbols in analytics SVG");
      assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(svg), `No NaN/Infinity/undefined coordinates in ${theme} SVG`);
      if (theme === "dark") assert.ok(svg.includes("#05070A"), "Dark SVG uses OLED #05070A canvas");

      // Validate strict XML well-formedness via Python ElementTree
      execFileSync(
        "python3",
        ["-c", "import sys, xml.etree.ElementTree as ET; root = ET.fromstring(sys.stdin.read()); assert root.tag.endswith('svg')"],
        { input: svg, stdio: ["pipe", "pipe", "pipe"] }
      );
    }

    // Empty corpus edge case must also render cleanly with zero NaN
    const emptyStats = cc.computeCorpusTriageStats({});
    const emptySvg = cc.renderTriageAnalyticsSVG(emptyStats, { theme: "dark" }).svg;
    assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(emptySvg));

    // Standalone OLED HTML Progress Report
    const html = cc.renderTriageAnalyticsHTML(stats, {
      taxonomy: { slots: cc.DEFAULT_SLOTS },
      scopeName: "Urban Climate Governance",
      dateISO: "2026-12-17",
    });
    assert.ok(html.includes('data-theme="dark"') && html.includes("--bg: #05070a;"));
    assert.ok(!/<(?:script|link)[^>]+https?:\/\//i.test(html), "Zero external CDNs");
    assert.ok(!html.includes(FLOWER_CHAR));
    const sm = /<script>([\s\S]*?)<\/script>/i.exec(html);
    assert.ok(sm && sm[1].trim().length > 30);
    assert.doesNotThrow(() => new Function(sm[1]));

    // Registry Asset Folder extension hook
    const host = {};
    const reg = cc.createSuiteRegistryAdapter(host, "__researcherSuiteRegistry");
    reg.registerPlugin({
      id: "taxonomy-constellation",
      name: "Constellation",
      layer: 3,
      assetFolders: ["_Constellation_Exports"],
    });
    reg.registerAssetFolder("_Provenance_Reports", { pluginId: "citation-provenance", category: "provenance" });
    const folders = reg.listAssetFolders().map((f) => f.path);
    assert.ok(folders.includes("_Constellation_Exports"));
    assert.ok(folders.includes("_Provenance_Reports"));
  });

  it("v1.15.0 Run Provenance Ledger (tpt-run-v1): immutable append, MD/HTML comment round-trip, diffTriageRuns & Pass-2 token savings", () => {
    const initial = [];
    const r1 = cc.createRunLedgerEntry({
      timestampISO: "2026-12-17T08:00:00.000Z",
      coderId: "R1",
      provider: "gemini",
      model: "gemini-3.8-flash",
      modelTier: "bulk",
      paletteHash: "abc12345",
      objectiveSnapshots: [
        { id: "obj_1", name: "Urban Canopy Equity", version: "1.0" },
        { id: "obj_2", name: "Municipal Governance", version: "1.0" },
      ],
      pass1Verified: 12,
      pass1Dropped: 3,
      bySlot: { "1": 4, "4": 5, "7": 1, "5": 2 },
      readingTier: "T2 · Targeted",
      thesis: "Initial synthesis -- highlights municipal tree-siting patterns & <cost> tradeoffs.",
      lensHits: ["Spatial Equity", "Budget Allocation"],
      auditHealth: "healthy",
      outputAssets: [{ kind: "visual_book", label: "Visual Book", ref: "VS — Demo.pdf" }],
      pass2Only: false,
    });

    const runs1 = cc.appendRunLedgerEntry(initial, r1);
    assert.equal(initial.length, 0, "appendRunLedgerEntry must be immutable");
    assert.equal(runs1.length, 1);
    assert.equal(runs1[0].version, "v1");
    assert.equal(runs1[0].parentRunId, null);

    const runs2 = cc.appendRunLedgerEntry(runs1, {
      timestampISO: "2026-12-17T09:15:00.000Z",
      coderId: "R1",
      provider: "anthropic",
      model: "claude-opus-4-6",
      modelTier: "frontier",
      paletteHash: "abc12345",
      objectiveSnapshots: [
        { id: "obj_1", name: "Urban Canopy Equity", version: "1.1" },
        { id: "obj_3", name: "Procedural Justice", version: "1.0" },
      ],
      pass1Verified: 14,
      pass1Dropped: 1,
      bySlot: { "1": 4, "4": 4, "7": 4, "5": 2 },
      readingTier: "T1 · Full Read",
      thesis: "Frontier Pass-2 synthesis reveals procedural veto barriers across district siting budgets.",
      lensHits: ["Spatial Equity", "Procedural Veto"],
      auditHealth: "healthy",
      pass2Only: true,
    });

    assert.equal(runs1.length, 1, "previous runs array remains unmutated");
    assert.equal(runs2.length, 2);
    assert.equal(runs2[1].version, "v2");
    assert.equal(runs2[1].parentRunId, runs2[0].runId);
    assert.equal(runs2[1].pass2Only, true);
    assert.equal(runs2[1].modelTier, "frontier");

    // Cap enforcement
    let capped = runs2;
    for (let i = 0; i < 30; i++) {
      capped = cc.appendRunLedgerEntry(capped, { thesis: `Run ${i}`, pass1Verified: 5 }, { maxEntries: 10 });
    }
    assert.equal(capped.length, 10, "Ledger history caps cleanly at maxEntries");
    assert.equal(capped[capped.length - 1].version, "v32", "Version counter continues monotonically");

    // Round-trip serialization through Markdown AND Zotero HTML (with `--` and `<>` escaping!)
    const serialized = cc.serializeRunLedgerBlock(runs2);
    assert.ok(serialized.startsWith("<!-- TPT_RUN_LEDGER_V1 ") && serialized.endsWith(" -->"));
    const inner = serialized.slice("<!-- TPT_RUN_LEDGER_V1 ".length, -" -->".length);
    assert.ok(!inner.includes("--"), "JSON payload must escape `--` inside HTML comment");
    assert.ok(!inner.includes("<") && !inner.includes(">"), "JSON payload must escape angle brackets inside HTML comment");

    const mdDoc = "# Summary Note\n\nBody text.\n";
    const mdWithLedger = cc.upsertRunLedgerBlock(mdDoc, runs2);
    const mdUpdatedAgain = cc.upsertRunLedgerBlock(mdWithLedger, runs2);
    assert.equal((mdUpdatedAgain.match(/TPT_RUN_LEDGER_V1/g) || []).length, 1, "Idempotent Markdown upsert");
    const parsedFromMd = cc.parseRunLedgerBlock(mdUpdatedAgain);
    assert.equal(parsedFromMd.length, 2);
    assert.equal(parsedFromMd[0].thesis, r1.thesis, "Lossless round-trip preserves `--` and `<cost>`");
    assert.equal(parsedFromMd[1].version, "v2");

    const zotHtml = '<div data-schema-version="9"><h1>📊 AI Taxonomy Summary — Demo</h1><p>Content</p></div>';
    const zotWithLedger = cc.upsertRunLedgerBlock(zotHtml, runs2);
    assert.ok(zotWithLedger.trimEnd().endsWith("</div>"), "Zotero HTML ledger sits cleanly inside root <div>");
    const parsedFromZot = cc.parseRunLedgerBlock(zotWithLedger);
    assert.equal(parsedFromZot.length, 2);
    assert.equal(parsedFromZot[1].model, "claude-opus-4-6");
    assert.deepEqual(cc.parseRunLedgerBlock("<!-- TPT_RUN_LEDGER_V1 {broken json -->"), [], "Malformed ledger comment degrades cleanly");

    // Deterministic diffTriageRuns
    const diff = cc.diffTriageRuns(runs2[0], runs2[1]);
    assert.equal(diff.fromVersion, "v1");
    assert.equal(diff.toVersion, "v2");
    assert.equal(diff.verifiedDelta, 2);
    assert.equal(diff.droppedDelta, -2);
    const slot7 = diff.slotDeltas.find((d) => d.slot === "7");
    const slot4 = diff.slotDeltas.find((d) => d.slot === "4");
    assert.deepEqual(slot7, { slot: "7", before: 1, after: 4, delta: 3 });
    assert.deepEqual(slot4, { slot: "4", before: 5, after: 4, delta: -1 });
    assert.equal(diff.tierChanged.changed, true);
    assert.equal(diff.tierChanged.before, "T2 · Targeted");
    assert.equal(diff.tierChanged.after, "T1 · Full Read");
    assert.deepEqual(diff.addedLenses, ["Procedural Veto"]);
    assert.deepEqual(diff.removedLenses, ["Budget Allocation"]);
    assert.equal(diff.modelChanged.changed, true);
    assert.equal(diff.modelChanged.afterTier, "frontier");
    assert.equal(diff.objectiveChanges.added.length, 1);
    assert.equal(diff.objectiveChanges.removed.length, 1);
    assert.equal(diff.objectiveChanges.versionBumped.length, 1);
    assert.equal(diff.objectiveChanges.versionBumped[0].afterVersion, "1.1");
    assert.equal(diff.thesisDiff.changed, true);
    assert.ok(diff.thesisDiff.addedTerms.includes("procedural"));

    // Pass-2 token savings estimator
    const savings = cc.estimatePass2TokenSavings(60000, 4800);
    assert.ok(savings.savingsPct >= 75 && savings.savingsPct <= 99, `Expected high savingsPct, got ${savings.savingsPct}`);
    assert.ok(savings.pass1Tokens > savings.pass2Tokens);
    const zeroSav = cc.estimatePass2TokenSavings(0, 0);
    assert.equal(zeroSav.savingsPct, 0);
    assert.ok(!Number.isNaN(zeroSav.savingsPct));
  });

  it("v1.15.0 Dual-Tier Model Escalation (resolveModelTierConfig): bulk default, frontier configured, same-provider key inheritance & graceful fallback", () => {
    const baseSettings = {
      provider: "gemini",
      geminiModel: "gemini-3.8-flash",
      geminiApiKey: "test-gem-key",
      frontierEnabled: true,
      frontierProvider: "gemini",
      frontierModel: "gemini-3.5-pro",
      frontierApiKey: "", // blank inherits geminiApiKey!
    };

    const bulkCfg = cc.resolveModelTierConfig(baseSettings, "bulk");
    assert.equal(bulkCfg.provider, "gemini");
    assert.equal(bulkCfg.model, "gemini-3.8-flash");
    assert.equal(bulkCfg.apiKey, "test-gem-key");
    assert.equal(bulkCfg.isEscalated, false);
    assert.equal(bulkCfg.fallbackUsed, false);

    const frontierSameProv = cc.resolveModelTierConfig(baseSettings, "frontier");
    assert.equal(frontierSameProv.provider, "gemini");
    assert.equal(frontierSameProv.model, "gemini-3.5-pro");
    assert.equal(frontierSameProv.apiKey, "test-gem-key", "Inherits same-provider primary API key when blank");
    assert.equal(frontierSameProv.isEscalated, true);
    assert.equal(frontierSameProv.fallbackUsed, false);

    const crossProv = cc.resolveModelTierConfig(
      Object.assign({}, baseSettings, {
        frontierProvider: "anthropic",
        frontierModel: "claude-opus-4-6",
        frontierApiKey: "test-anth-key",
      }),
      "frontier"
    );
    assert.equal(crossProv.provider, "anthropic");
    assert.equal(crossProv.model, "claude-opus-4-6");
    assert.equal(crossProv.apiKey, "test-anth-key");
    assert.equal(crossProv.isEscalated, true);
    assert.equal(crossProv.fallbackUsed, false);

    // Unconfigured / disabled / missing-key graceful fallback
    const disabledFallback = cc.resolveModelTierConfig(
      Object.assign({}, baseSettings, { frontierEnabled: false }),
      "frontier"
    );
    assert.equal(disabledFallback.model, "gemini-3.8-flash");
    assert.equal(disabledFallback.isEscalated, false);
    assert.equal(disabledFallback.fallbackUsed, true);

    const emptyModelFallback = cc.resolveModelTierConfig(
      Object.assign({}, baseSettings, { frontierModel: "" }),
      "frontier"
    );
    assert.equal(emptyModelFallback.model, "gemini-3.8-flash");
    assert.equal(emptyModelFallback.fallbackUsed, true);

    const missingKeyFallback = cc.resolveModelTierConfig(
      Object.assign({}, baseSettings, { frontierProvider: "anthropic", frontierModel: "claude-opus-4-6", frontierApiKey: "" }),
      "frontier"
    );
    assert.equal(missingKeyFallback.provider, "gemini");
    assert.equal(missingKeyFallback.fallbackUsed, true);
  });

  it("v1.15.0 Authoring Studio 2.0: Distill, Scaffold (pinnedSlots verbatim), Critique (+Apply version bump), Neoteric Fork & resilient prose fallbacks", () => {
    const sampleSources = [
      {
        title: "Municipal Canopy Governance (2024)",
        citekey: "okafor2024",
        text: "Community advisory boards often lack binding veto power over municipal tree-siting budgets, creating persistent spatial disparities.",
      },
      {
        title: "Participatory Budgeting & Maintenance (2025)",
        citekey: "patel2025",
        text: "Long-term survival of urban green infrastructure depends on co-managed maintenance compacts rather than one-off planting grants.",
      },
    ];
    const baseObj = cc.normalizeCommandCenterObjective({
      id: "obj_canopy",
      name: "Urban Canopy Governance",
      studyTag: "Chapter 2",
      version: "1.0",
      objective: "Examine how municipal rules shape urban tree canopy distribution.",
      lenses: ["Spatial Equity: Distribution across neighborhoods"],
    });

    // 1. Distill Full Objective (JSON + prose fallback)
    const distillPrompt = cc.buildFullObjectiveDistillPrompt(sampleSources, { existingObjective: baseObj });
    assert.ok(distillPrompt.system.includes("boundaryCriteria") && distillPrompt.user.includes("Municipal Canopy Governance"));
    assert.ok(distillPrompt.estimatedTokens > 50);

    const distilledJson = cc.parseFullObjectiveDistillResponse(
      JSON.stringify({
        title: "Co-Managed Urban Canopy Equity",
        researchQuestion: "How do participatory governance compacts shape long-term urban tree canopy equity?",
        contextBrief: "Synthesizes municipal governance, binding veto power, and maintenance compacts.",
        lenses: [
          { name: "Procedural Veto", description: "Binding resident authority over siting budgets", slotHint: "2" },
          { name: "Maintenance Compacts", description: "Multi-year stewardship agreements", slotHint: "4" },
        ],
        boundaryCriteria: "Include municipal urban forestry studies; exclude rural timber management.",
      })
    );
    assert.equal(distilledJson.parseMode, "json");
    assert.equal(distilledJson.lenses.length, 2);
    assert.equal(distilledJson.lenses[0].slotHint, "2");
    assert.ok(distilledJson.boundaryCriteria.includes("rural timber"));

    const distilledFallback = cc.parseFullObjectiveDistillResponse(
      "# Canopy Equity Framework\n\nExplore municipal co-governance.\n- Procedural Authority: Resident budget control\n- Stewardship Survival: Multi-year tree survival",
      { fallbackName: "Fallback" }
    );
    assert.equal(distilledFallback.parseMode, "fallback");
    assert.equal(distilledFallback.title, "Canopy Equity Framework");
    assert.equal(distilledFallback.lenses.length, 2);

    // 2. Fill-in-the-Blank Scaffold honoring pinnedSlots VERBATIM
    const pinnedSlots = { construct: "Binding Neighborhood Veto", boundary: "Mid-sized Rust Belt cities" };
    const scPrompt = cc.buildFillInBlankScaffoldPrompt(sampleSources, { existingObjective: baseObj, pinnedSlots });
    assert.ok(scPrompt.user.includes("Binding Neighborhood Veto") && scPrompt.user.includes("Mid-sized Rust Belt cities"));

    // Even if model drifts on a pinned slot, parser strictly enforces pinnedSlots verbatim!
    const scParsed = cc.parseFillInBlankScaffoldResponse(
      JSON.stringify({
        templateSegments: [
          { type: "text", value: "This study examines how " },
          { type: "blank", slotKey: "construct", label: "CONSTRUCT" },
          { type: "text", value: " operates through " },
          { type: "blank", slotKey: "mechanism", label: "MECHANISM" },
          { type: "text", value: " to shape " },
          { type: "blank", slotKey: "outcome", label: "OUTCOME" },
          { type: "text", value: " within " },
          { type: "blank", slotKey: "boundary", label: "BOUNDARY" },
          { type: "text", value: "." },
        ],
        chips: {
          constructs: ["Model Drift Value", "Advisory Power"],
          mechanisms: ["Co-managed maintenance compacts", "Annual planting grants"],
          outcomes: ["Five-year sapling survival", "Spatial equity"],
          boundaries: ["Global megacities"],
        },
      }),
      { pinnedSlots }
    );
    assert.equal(scParsed.selected.construct, "Binding Neighborhood Veto", "Pinned construct enforced verbatim");
    assert.equal(scParsed.selected.boundary, "Mid-sized Rust Belt cities", "Pinned boundary enforced verbatim");
    assert.equal(scParsed.pinnedSlots.construct, true);
    assert.equal(scParsed.pinnedSlots.mechanism, false);
    assert.equal(scParsed.selected.mechanism, "Co-managed maintenance compacts");
    assert.ok(scParsed.assembledPreview.includes("Binding Neighborhood Veto"));
    assert.ok(scParsed.assembledPreview.includes("Mid-sized Rust Belt cities"));

    const scFallback = cc.parseFillInBlankScaffoldResponse("Non-JSON response\n- Option A\n- Option B", { pinnedSlots });
    assert.equal(scFallback.parseMode, "fallback");
    assert.equal(scFallback.selected.construct, "Binding Neighborhood Veto");

    // 3. Diagnostic Critique + Immutable applyObjectiveCritiquePatch version bump
    const critPrompt = cc.buildObjectiveCritiquePrompt(baseObj, sampleSources, {
      siblingObjectives: [{ id: "obj_sib", name: "Municipal Finance", version: "1.0", objective: "Study city budgets", lenses: ["Budget"] }],
      corpusStats: { totalPapers: 12, totalPassages: 140, underSaturatedLenses: ["Spatial Equity"] },
    });
    assert.ok(critPrompt.user.includes("Municipal Finance") && critPrompt.user.includes("Under-saturated lenses"));

    const critParsed = cc.parseObjectiveCritiqueResponse(
      JSON.stringify({
        unaddressedConstructs: [
          {
            id: "u1",
            severity: "high",
            title: "Missing Maintenance Compacts lens",
            rationale: "Patel (2025) emphasizes post-planting stewardship.",
            sourceCitation: "patel2025",
            patch: { field: "lenses", action: "add_lens", value: "Maintenance Compacts: Post-planting co-stewardship agreements", label: "+ Add Lens" },
          },
        ],
        ambiguities: [],
        collisions: [],
        clarifications: [
          {
            id: "c1",
            severity: "medium",
            title: "Specify scope boundary",
            rationale: "Exclude rural silviculture.",
            patch: { field: "boundaryCriteria", action: "replace", value: "Municipal urban forestry only; exclude rural timber.", label: "+ Set Boundary" },
          },
        ],
      })
    );
    assert.equal(critParsed.parseMode, "json");
    assert.equal(critParsed.unaddressedConstructs.length, 1);

    const patched1 = cc.applyObjectiveCritiquePatch(baseObj, critParsed.unaddressedConstructs[0].patch, { nowISO: "2026-12-17T11:00:00.000Z" });
    assert.equal(baseObj.version, "1.0", "Original objective stays immutable");
    assert.equal(baseObj.lensEntries.length, 1);
    assert.equal(patched1.version, "1.1", "Minor version auto-bumped v1.0 → v1.1");
    assert.equal(patched1.lensEntries.length, 2);
    assert.ok(patched1.lenses.includes("Maintenance Compacts"));

    const patched2 = cc.applyObjectiveCritiquePatch(patched1, critParsed.clarifications[0].patch, { nowISO: "2026-12-17T11:05:00.000Z" });
    assert.equal(patched2.version, "1.2", "Second patch bumps v1.1 → v1.2");
    assert.equal(patched2.boundaryCriteria, "Municipal urban forestry only; exclude rural timber.");

    const critFallback = cc.parseObjectiveCritiqueResponse("Some plain prose:\n- Clarify binding vs advisory authority");
    assert.equal(critFallback.parseMode, "fallback");
    assert.equal(critFallback.clarifications.length, 1);

    // 4. Neoteric Avenues + forkNeotericAsObjective ready-to-save experimental Markdown
    const neoPrompt = cc.buildNeotericAvenuesPrompt(patched2, sampleSources, {
      slot7Gaps: ["Zero longitudinal studies tracking resident veto overrides past year 3"],
      constellationBridges: ["Bridge between urban forestry maintenance and civic commons governance"],
    });
    assert.ok(neoPrompt.user.includes("Slot 7 Knowledge Gaps") && neoPrompt.user.includes("Constellation Bridges"));

    const neoParsed = cc.parseNeotericAvenuesResponse(
      JSON.stringify({
        avenues: [
          {
            id: "neo_1",
            title: "Maintenance Fatigue as Governance Metric",
            conventionalAssumption: "Tree planting counts measure urban canopy equity.",
            neotericInversion: "Reframe canopy equity around multi-year stewardship retention under binding resident compacts.",
            groundingCitations: ["okafor2024", "patel2025"],
            experimentalLenses: [
              { name: "Stewardship Attrition", description: "Rates of unmaintained sapling loss after year 2" },
              { name: "Veto Enforceability", description: "Mechanisms preventing municipal override of resident siting" },
            ],
          },
        ],
      })
    );
    assert.equal(neoParsed.parseMode, "json");
    assert.equal(neoParsed.avenues.length, 1);

    const forkedExp = cc.forkNeotericAsObjective(neoParsed.avenues[0], patched2, {
      nowISO: "2026-12-17T11:10:00.000Z",
      dateISO: "2026-12-17",
    });
    assert.equal(forkedExp.version, "1.0");
    assert.equal(forkedExp.studyTag, "Chapter 2 · Experimental");
    assert.equal(forkedExp.experimentalFork, true);
    assert.equal(forkedExp.lenses.length, 2);
    assert.ok(forkedExp.fileName.endsWith(".md"));
    assert.ok(forkedExp.markdown.includes('tpt_schema: "research-objective-v1"'));
    assert.ok(forkedExp.markdown.includes("experimental_fork: true"));
    // Verify the generated experimental Markdown round-trips cleanly through triageCore parser!
    const reloaded = triageCore.parseResearchObjectiveMD(forkedExp.markdown);
    assert.equal(reloaded.length, 1);
    assert.equal(reloaded[0].name, "Maintenance Fatigue as Governance Metric");
    assert.equal(reloaded[0].lenses.length, 2);

    const neoFallback = cc.parseNeotericAvenuesResponse("Plain list:\n- Invert canopy planting metrics into stewardship durability");
    assert.equal(neoFallback.parseMode, "fallback");
    assert.equal(neoFallback.avenues.length, 1);
  });

  it("v1.15.1 post-audit hardening: never slices summaryBlock mid-delimiter/mid-tag, prevents recursive ledger nesting & strips heavy prefs blobs", () => {
    const validObsBlock = "<!-- TAXONOMY_TRIAGE_SUMMARY_START -->\n> [!summary] AI Triage\n> Key point\n<!-- TAXONOMY_TRIAGE_SUMMARY_END -->";
    const brokenObsBlock = "<!-- TAXONOMY_TRIAGE_SUMMARY_START -->\n> [!summary] Truncated without end marker";
    const validZotHtml = '<div data-schema-version="9"><h1>📊 AI Taxonomy Summary — Demo</h1><p>Complete</p></div>';
    const brokenZotHtml = '<div data-schema-version="9"><h1>📊 AI Taxonomy Summary — Demo</h1><blockquote style="border-left:';

    assert.equal(cc.isCompleteSummaryBlock(validObsBlock), true);
    assert.equal(cc.isCompleteSummaryBlock(brokenObsBlock), false);
    assert.equal(cc.isCompleteSummaryBlock(validZotHtml), true);
    assert.equal(cc.isCompleteSummaryBlock(brokenZotHtml), false);

    // Oversized summary block in serializeRunLedgerBlock must be omitted cleanly (NEVER sliced mid-stream!)
    const hugeObsBlock = `<!-- TAXONOMY_TRIAGE_SUMMARY_START -->\n${"x".repeat(4500)}\n<!-- TAXONOMY_TRIAGE_SUMMARY_END -->`;
    const runsWithHuge = cc.appendRunLedgerEntry([], {
      thesis: "Preserved thesis even when huge summary block is omitted",
      pass1Verified: 10,
      summarySnapshot: { thesis: "Preserved thesis", summaryBlock: hugeObsBlock },
    });
    const serializedHuge = cc.serializeRunLedgerBlock(runsWithHuge, { maxSummaryBlockChars: 3200 });
    const parsedHuge = cc.parseRunLedgerBlock(serializedHuge);
    assert.equal(parsedHuge.length, 1);
    assert.equal(parsedHuge[0].summarySnapshot.summaryBlock, undefined, "Oversized block must be omitted instead of sliced");
    assert.equal(parsedHuge[0].summarySnapshot.summaryBlockOmitted, true);
    assert.equal(parsedHuge[0].summarySnapshot.thesis, "Preserved thesis");

    // Nested TPT_RUN_LEDGER_V1 comment inside summaryBlock must be stripped to avoid recursive growth
    const nestedHtml = `${validZotHtml.replace("</div>", "")}\n<!-- TPT_RUN_LEDGER_V1 {"schema":"tpt-run-v1","runs":[]} -->\n</div>`;
    const cleanEntry = cc.createRunLedgerEntry({
      thesis: "Nested ledger stripped",
      summarySnapshot: { thesis: "Nested ledger stripped", summaryBlock: nestedHtml },
    });
    assert.ok(!cleanEntry.summarySnapshot.summaryBlock.includes("TPT_RUN_LEDGER_V1"));
    assert.equal(cc.isCompleteSummaryBlock(cleanEntry.summarySnapshot.summaryBlock), true);

    // stripHeavyRunSnapshotsForIndex keeps lightweight metadata & thesis while dropping heavy HTML blobs
    const slimMap = cc.stripHeavyRunSnapshotsForIndex({ "parent:ABC": [cleanEntry] });
    assert.equal(slimMap["parent:ABC"][0].summarySnapshot.summaryBlock, undefined);
    assert.equal(slimMap["parent:ABC"][0].summarySnapshot.summaryBlockOmitted, true);
    assert.equal(slimMap["parent:ABC"][0].summarySnapshot.thesis, "Nested ledger stripped");
    // Original entry stays unmutated
    assert.ok(cleanEntry.summarySnapshot.summaryBlock.length > 20);
  });
});

// ── Pillar 3: Group Libraries, Coder Isolation, Lab Standard Pin & IRR (κ) ──

function unitsFromPairTable(table, slotsAxis, coders = ["aa", "bb"]) {
  const units = [];
  table.forEach((row, i) => {
    row.forEach((count, j) => {
      for (let k = 0; k < count; k++) {
        units.push({
          unitId: `u${units.length + 1}`,
          sourceKey: "SRC1",
          page: 1,
          quote: `Quote ${units.length + 1}`,
          ratings: { [coders[0]]: slotsAxis[i], [coders[1]]: slotsAxis[j] },
        });
      }
    });
  });
  return units;
}

function unitsFromFleissCounts(rows, slotsAxis) {
  const m = rows[0].reduce((a, b) => a + b, 0);
  const coders = Array.from({ length: m }, (_, i) => `c${String(i + 1).padStart(2, "0")}`);
  return rows.map((row, ui) => {
    const ratings = {};
    let r = 0;
    row.forEach((count, j) => {
      for (let k = 0; k < count; k++) ratings[coders[r++]] = slotsAxis[j];
    });
    return { unitId: `f${ui + 1}`, sourceKey: "SRC", page: ui + 1, quote: `Excerpt ${ui + 1}`, ratings };
  });
}

function assertWellFormedSvg(svg) {
  execFileSync(
    "python3",
    ["-c", "import sys, xml.etree.ElementTree as ET; root = ET.fromstring(sys.stdin.read()); assert root.tag.endswith('svg')"],
    { input: svg, stdio: ["pipe", "pipe", "pipe"] }
  );
}

describe("Pillar 3: group capabilities, coder isolation & lab standard pin", () => {
  it("evaluates all four library modes with exact capability flags and URIs", () => {
    const personal = cc.evaluateLibraryCapabilities({ isGroup: false, libraryID: 1, libraryName: "My Library", editable: true, filesEditable: true });
    assert.equal(personal.mode, "personal_rw");
    assert.equal(personal.uriPrefix, "library");
    assert.equal(personal.defaultClearScope, "all");
    assert.equal(personal.canAttachFiles, true);
    assert.equal(personal.fallbackExportMode, "attach_to_item");
    assert.equal(personal.badgeLabel, "Personal RW");

    const rw = cc.evaluateLibraryCapabilities({ isGroup: true, libraryID: 42, libraryName: "Lab", editable: true, filesEditable: true });
    assert.equal(rw.mode, "group_rw");
    assert.equal(rw.uriPrefix, "groups/42");
    assert.equal(rw.defaultClearScope, "coder_only");
    assert.equal(rw.canAttachFiles, true);
    assert.equal(rw.badgeLabel, "Group Editable");

    const notes = cc.evaluateLibraryCapabilities({ isGroup: true, libraryID: 7, groupID: 998877, editable: true, filesEditable: false });
    assert.equal(notes.mode, "group_notes_only");
    assert.equal(notes.uriPrefix, "groups/998877", "groupID takes precedence over libraryID for URIs");
    assert.equal(notes.canWriteNotes, true);
    assert.equal(notes.canWriteAnnotations, true);
    assert.equal(notes.canTag, true);
    assert.equal(notes.canAttachFiles, false);
    assert.equal(notes.fallbackExportMode, "local_file_picker");
    assert.equal(notes.badgeLabel, "Notes-Only");

    const ro = cc.evaluateLibraryCapabilities({ isGroup: true, libraryID: 9, editable: false, filesEditable: true });
    assert.equal(ro.mode, "group_readonly");
    assert.equal(ro.canWriteNotes, false);
    assert.equal(ro.canWriteAnnotations, false);
    assert.equal(ro.canAttachFiles, false);
    assert.equal(ro.canTag, false);
    assert.equal(ro.filesEditable, false, "filesEditable collapses when library is read-only");
    assert.equal(ro.fallbackExportMode, "local_export_only");
    assert.equal(ro.readOnlyTooltip, "Read-Only Zotero Group");
    for (const caps of [personal, rw, notes, ro]) {
      for (const k of ["isGroup", "libraryID", "libraryName", "editable", "filesEditable", "mode", "canWriteNotes", "canWriteAnnotations", "canAttachFiles", "canTag", "defaultClearScope", "uriPrefix", "fallbackExportMode", "badgeLabel", "advisoryText"]) {
        assert.ok(k in caps, `capability object exposes ${k}`);
      }
      assert.ok(!caps.advisoryText.includes(" \u2014 "), "no spaced em-dashes in advisory text");
    }

    assert.equal(cc.buildZoteroItemUri(notes, "abcd1234", { action: "open-pdf", page: 3, annotation: "ANN1" }), "zotero://open-pdf/groups/998877/items/ABCD1234?page=3&annotation=ANN1");
    assert.equal(cc.buildZoteroItemUri(rw, "KEY9"), "zotero://select/groups/42/items/KEY9");
    assert.equal(cc.buildZoteroItemUri(personal, "KEY9"), "zotero://select/library/items/KEY9");
    assert.equal(cc.buildZoteroItemUri("bogus/../x", "KEY9"), "zotero://select/library/items/KEY9");
  });

  it("normalizes coder identity and isolates per-coder clears in shared groups", () => {
    assert.equal(cc.normalizeCoderId(" ML "), "ml");
    assert.equal(cc.normalizeCoderId("#coder-SR"), "sr");
    assert.equal(cc.normalizeCoderId("D.K."), "dk");
    assert.equal(cc.normalizeCoderId("x"), "", "single char rejected");
    assert.equal(cc.normalizeCoderId("abcdefghijklmnop"), "abcdefghijkl", "capped at 12 chars");
    assert.equal(cc.formatCoderTag("ML"), "#coder-ml");
    assert.equal(cc.formatCoderPrefix("ml"), "[AI · ML]");
    assert.equal(cc.formatCoderPrefix(""), "[AI]");

    const mineTags = [{ tag: "#ai-first-pass" }, { tag: "#coder-a1" }];
    const theirsTags = ["#ai-first-pass", "#coder-b1"];
    const opts = { coderId: "a1", clearScope: "coder_only" };
    assert.equal(cc.shouldClearAnnotationInGroup(mineTags, "[AI · A1] Findings", opts), true);
    assert.equal(cc.shouldClearAnnotationInGroup(theirsTags, "[AI · B1] Findings", opts), false, "teammate #coder-b1 preserved");
    assert.equal(cc.shouldClearAnnotationInGroup(["#ai-first-pass"], "[AI · A1] tag lost but prefix present", opts), true);
    assert.equal(cc.shouldClearAnnotationInGroup(["#ai-first-pass"], "[AI] legacy", opts), false, "unattributed legacy kept in groups");
    assert.equal(cc.shouldClearAnnotationInGroup(["#ai-first-pass"], "[AI] legacy", Object.assign({ includeUnattributed: true }, opts)), true);
    assert.equal(cc.shouldClearAnnotationInGroup(theirsTags, "", { coderId: "", clearScope: "coder_only" }), false, "no coder id never clears in groups");
    assert.equal(cc.shouldClearAnnotationInGroup(theirsTags, "", { clearScope: "all" }), true);

    const part = cc.partitionClearTargets(
      [
        { key: "1", tags: mineTags, comment: "[AI · A1] x" },
        { key: "2", tags: theirsTags, comment: "[AI · B1] y" },
        { key: "3", tags: ["#coder-b1"], comment: "" },
        { key: "4", tags: ["#ai-first-pass"], comment: "[AI] old" },
      ],
      opts
    );
    assert.deepEqual(part.toClear.map((x) => x.key), ["1"]);
    assert.equal(part.preservedCount, 3);
    assert.deepEqual(part.preservedByCoder, { b1: 2, unattributed: 1 });
  });

  it("round-trips the #group-methodology-pin standard and detects drift", () => {
    const objectives = [
      { id: "obj_a", name: "Authenticity Framing", version: "2.1", color: "#38BDF8", objective: "Explore how collectors construct authenticity", lenses: ["Provenance", "Scarcity"] },
      { id: "obj_b", name: "Market Signals", version: "1.0", color: "#FFD400", objective: "Describe platform signals" },
    ];
    const pin = cc.serializeGroupStandardPin({
      packName: "Lab Codebook",
      version: "2.1",
      pinnedBy: "PI",
      dateISO: "2026-12-17",
      taxonomy: { slots: cc.DEFAULT_SLOTS },
      objectives,
    });
    assert.equal(pin.tag, "#group-methodology-pin");
    assert.ok(pin.html.includes("<!-- TPT_GROUP_STANDARD_V1 "));
    assert.ok(pin.markdown.includes("<!-- TPT_GROUP_STANDARD_V1 "));
    assert.ok(pin.html.includes("Lab Methodology Standard v2.1"));
    assert.ok(!pin.html.includes(FLOWER_CHAR) && !pin.markdown.includes(FLOWER_CHAR));
    assert.ok(pin.html.includes("●"));

    for (const body of [pin.html, pin.markdown]) {
      const parsed = cc.parseGroupStandardPin(body);
      assert.ok(parsed, "pin parses");
      assert.equal(parsed.version, "2.1");
      assert.equal(parsed.packName, "Lab Codebook");
      assert.equal(parsed.pinnedBy, "pi");
      assert.equal(parsed.slots.length, 9);
      assert.equal(parsed.objectives.length, 2);
      assert.equal(parsed.fingerprint, pin.payload.fingerprint);
    }
    // Zotero note-editor drops HTML comments: the <pre> JSON fallback must still parse
    const stripped = pin.html.replace(/<!--[\s\S]*?-->/g, "");
    const parsedFallback = cc.parseGroupStandardPin(stripped);
    assert.ok(parsedFallback && parsedFallback.fingerprint === pin.payload.fingerprint);
    assert.equal(cc.parseGroupStandardPin("<p>no pin here</p>"), null);
    // Hostile text inside an objective cannot break out of the HTML comment
    const hostile = cc.serializeGroupStandardPin({ version: "1.0", objectives: [{ id: "x", name: "A --> <b>", objective: "</pre><!-- y -->" }] });
    assert.equal((hostile.html.match(/-->/g) || []).length, 1);
    assert.equal(cc.parseGroupStandardPin(hostile.html).objectives[0].name, "A --> <b>");

    const inSync = cc.compareLocalVsGroupStandard({ slots: cc.DEFAULT_SLOTS }, objectives, pin.payload);
    assert.equal(inSync.inSync, true);
    assert.equal(inSync.bannerLabel, "");

    const driftedSlots = cc.DEFAULT_SLOTS.map((s) => (s.num === "2" ? Object.assign({}, s, { hex: "#000000" }) : s.num === "7" ? Object.assign({}, s, { label: "Personal gaps" }) : s));
    const driftedObjectives = [Object.assign({}, objectives[0], { objective: "A different framing" })];
    const drift = cc.compareLocalVsGroupStandard(driftedSlots, driftedObjectives, cc.parseGroupStandardPin(pin.html));
    assert.equal(drift.inSync, false);
    assert.equal(drift.paletteDriftCount, 2);
    assert.equal(drift.objectiveDriftCount, 2);
    assert.deepEqual(drift.objectiveDiffs.map((d) => d.status).sort(), ["changed", "missing"]);
    assert.equal(drift.bannerLabel, "📌 Lab Standard v2.1 available");

    const applied = cc.applyGroupStandardToLocal(pin.payload, { localObjectives: [...driftedObjectives, { id: "mine", name: "Personal Side Study", objective: "Mine" }], nowISO: "2026-12-17T00:00:00.000Z" });
    assert.equal(applied.objectives.length, 3, "local-only objectives are kept");
    const after = cc.compareLocalVsGroupStandard(applied.slots, applied.objectives, pin.payload);
    assert.equal(after.inSync, true, "sync brings local settings back in line");
  });
});

describe("Pillar 3: inter-rater reliability engine (exact κ)", () => {
  it("computes Cohen's κ exactly: perfect, chance, 0.60, 0.75 and a 3x3 hand-verified table", () => {
    const perfect = cc.computeInterRaterReliability(unitsFromPairTable([[5, 0, 0], [0, 4, 0], [0, 0, 3]], [1, 4, 6]));
    assert.equal(perfect.method, "cohen");
    assert.equal(perfect.kappa, 1);
    assert.equal(perfect.percentAgreement, 100);
    assert.equal(perfect.label, "Almost Perfect");

    const chance = cc.computeInterRaterReliability(unitsFromPairTable([[25, 25], [25, 25]], [4, 5]));
    assert.equal(chance.kappa.toFixed(4), "0.0000");
    assert.equal(chance.P_o, 0.5);
    assert.equal(chance.P_e, 0.5);

    const k60 = cc.computeInterRaterReliability(unitsFromPairTable([[40, 10], [10, 40]], [4, 5]));
    assert.equal(k60.kappa.toFixed(4), "0.6000");
    assert.equal(k60.kappaRounded, 0.6);
    assert.equal(k60.label, "Moderate");
    assert.equal(k60.N_units, 100);
    assert.equal(k60.matrix[3][3], 40);
    assert.equal(k60.matrix[3][4], 10);
    assert.equal(k60.matrix[4][3], 10);
    assert.equal(k60.disagreementCount, 20);

    const k75 = cc.computeInterRaterReliability(unitsFromPairTable([[35, 5], [5, 35]], [2, 7]));
    assert.equal(k75.kappa.toFixed(4), "0.7500");
    assert.equal(k75.label, "Substantial");

    // Po = 45/60 = .75; Pe = (25*24 + 20*24 + 15*12)/3600 = .35; κ = .40/.65 = .615385
    const k3 = cc.computeInterRaterReliability(unitsFromPairTable([[20, 5, 0], [3, 15, 2], [1, 4, 10]], [1, 2, 3]));
    assert.equal(k3.P_o.toFixed(4), "0.7500");
    assert.equal(k3.P_e.toFixed(4), "0.3500");
    assert.equal(k3.kappa.toFixed(4), "0.6154");
    assert.equal(k3.matrixRowCoder, "aa");
    assert.equal(k3.matrixColCoder, "bb");
    // Per-slot (binary collapse) κ for slot 1: a=20,b=5,c=4,d=31 → Po=51/60, Pe=(25*24+35*36)/3600
    const s1 = k3.perSlot.find((p) => p.slot === 1);
    const po1 = 51 / 60;
    const pe1 = (25 * 24 + 35 * 36) / 3600;
    assert.equal(s1.kappa.toFixed(6), ((po1 - pe1) / (1 - pe1)).toFixed(6));
    assert.equal(k3.perSlot.find((p) => p.slot === 9).kappa, null, "unused slots report null, never NaN");
    assert.equal(k3.perSlot.length, 9);

    // Units rated by one coder only are excluded and counted
    const withSingle = cc.computeInterRaterReliability(unitsFromPairTable([[40, 10], [10, 40]], [4, 5]).concat([{ unitId: "solo", ratings: { aa: 3 } }]));
    assert.equal(withSingle.N_units, 100);
    assert.equal(withSingle.unitsExcluded, 1);
    assert.equal(withSingle.kappa.toFixed(4), "0.6000");

    assert.equal(cc.computeInterRaterReliability([{ unitId: "x", ratings: { aa: 1 } }]).method, "none");
    assert.equal(cc.landisKochLabel(-0.1), "Poor");
    assert.equal(cc.landisKochLabel(0.2), "Slight");
    assert.equal(cc.landisKochLabel(0.81), "Almost Perfect");
  });

  it("computes Fleiss' κ exactly for a 3-coder matrix and the 14-rater textbook table", () => {
    // P̄ = 17/30, Pe = 308/900, κ = 202/592 = .341216
    const three = [[3, 0, 0], [0, 3, 0], [0, 0, 3], [2, 1, 0], [1, 2, 0], [0, 2, 1], [1, 1, 1], [3, 0, 0], [0, 1, 2], [2, 0, 1]];
    const r3 = cc.computeInterRaterReliability(unitsFromFleissCounts(three, [1, 5, 6]));
    assert.equal(r3.method, "fleiss");
    assert.equal(r3.N_coders, 3);
    assert.equal(r3.N_units, 10);
    assert.equal(r3.balanced, true);
    assert.equal(r3.P_o.toFixed(4), "0.5667");
    assert.equal(r3.P_e.toFixed(4), "0.3422");
    assert.equal(r3.kappa.toFixed(4), "0.3412");
    assert.equal(r3.kappa.toFixed(6), (202 / 592).toFixed(6));
    assert.equal(r3.unanimousPct, 40);
    assert.equal(r3.label, "Fair");
    // Per-category Fleiss κ_j = 1 - Σ n(m-n) / (N m (m-1) p q): slot 1 → 1 - 8/14.4 = .4444; slot 5 → .25
    assert.equal(r3.perSlot.find((p) => p.slot === 1).kappa.toFixed(4), "0.4444");
    assert.equal(r3.perSlot.find((p) => p.slot === 5).kappa.toFixed(4), "0.2500");
    assert.equal(r3.perSlot.find((p) => p.slot === 6).kappa.toFixed(4), "0.3182");
    const pairTotal = r3.matrix.reduce((a, row) => a + row.reduce((x, y) => x + y, 0), 0);
    assert.equal(pairTotal, 30, "3 coder pairs x 10 units");

    // Fleiss (1971) / Wikipedia worked example: N=10, n=14, k=5 → κ = 0.2099
    const wiki = [[0, 0, 0, 0, 14], [0, 2, 6, 4, 2], [0, 0, 3, 5, 6], [0, 3, 9, 2, 0], [2, 2, 8, 1, 1], [7, 7, 0, 0, 0], [3, 2, 6, 3, 0], [2, 5, 3, 2, 2], [6, 5, 2, 1, 0], [0, 2, 2, 3, 7]];
    const rw = cc.computeInterRaterReliability(unitsFromFleissCounts(wiki, [1, 2, 3, 4, 5]));
    assert.equal(rw.N_coders, 14);
    assert.equal(rw.P_o.toFixed(4), "0.3780");
    assert.equal(rw.P_e.toFixed(4), "0.2128");
    assert.equal(rw.kappa.toFixed(4), "0.2099");

    // Unbalanced (missing ratings) still computes with no NaN and flags balanced=false
    const unbalanced = unitsFromFleissCounts(three, [1, 5, 6]);
    delete unbalanced[0].ratings.c01;
    const ru = cc.computeInterRaterReliability(unbalanced);
    assert.equal(ru.balanced, false);
    assert.ok(Number.isFinite(ru.kappa));
  });

  it("builds the disagreement queue, adjudication records, progress and APA 7 paragraph", () => {
    const units = [
      { unitId: "u1", sourceKey: "S1", page: 2, quote: "Agreed", ratings: { ml: 4, sr: 4, dk: 4 } },
      { unitId: "u2", sourceKey: "S1", page: 3, quote: "Two-way split", ratings: { ml: 4, sr: 4, dk: 5 } },
      { unitId: "u3", sourceKey: "S2", page: 1, quote: "Three-way split", ratings: { ml: 1, sr: 6, dk: 9 } },
      { unitId: "u4", sourceKey: "S2", page: 5, quote: "Solo", ratings: { ml: 2 } },
    ];
    const queue = cc.extractDisagreementQueue(units, { taxonomy: { slots: cc.DEFAULT_SLOTS } });
    assert.deepEqual(queue.map((q) => q.unitId), ["u3", "u2"], "most conflicted first");
    assert.equal(queue[0].distinctSlots, 3);
    assert.equal(queue[0].majoritySlot, null);
    assert.equal(queue[1].majoritySlot, 4);
    assert.equal(queue[1].coders.find((c) => c.coderId === "dk").hex, "#2EA8E5");

    assert.equal(cc.buildAdjudicationRecord(queue[1], { consensusSlot: 12 }), null, "invalid consensus slot rejected");
    const rec = cc.buildAdjudicationRecord(queue[1], { consensusSlot: 4, rationale: "Reports an outcome", adjudicatedBy: "ML", dateISO: "2026-12-17" });
    assert.equal(rec.schema, "tpt-adjudication-v1");
    assert.deepEqual(rec.agreedWith, ["ml", "sr"]);
    assert.deepEqual(rec.overruled, ["dk"]);
    assert.equal(rec.adjudicatedBy, "ml");

    const remaining = cc.extractDisagreementQueue(units, { adjudications: [rec] });
    assert.deepEqual(remaining.map((q) => q.unitId), ["u3"]);
    const prog = cc.summarizeAdjudicationProgress(units, [rec]);
    assert.equal(prog.totalDisagreements, 2);
    assert.equal(prog.resolvedCount, 1);
    assert.equal(prog.remainingCount, 1);
    assert.equal(prog.coderAlignment.find((c) => c.coderId === "dk").pct, 50);

    const k60 = cc.computeInterRaterReliability(unitsFromPairTable([[40, 10], [10, 40]], [4, 5]));
    const apa = cc.buildApaIrrParagraph(k60, { studyName: "NFT Authenticity", standardVersion: "2.1", resolvedCount: 20, totalDisagreements: 20 });
    assert.ok(apa.startsWith("Two coders independently applied"));
    assert.ok(apa.includes("Cohen's kappa"));
    assert.ok(apa.includes("κ = .60"));
    assert.ok(apa.includes("80.0%"));
    assert.ok(apa.includes("moderate agreement (Landis & Koch, 1977)"));
    assert.ok(apa.includes("Lab Standard v2.1"));
    assert.ok(apa.includes("All 20 coding disagreements were resolved"));
    assert.ok(!apa.includes("\u2014"), "no em-dashes in APA boilerplate");
    assert.ok(!/\b(?:psychometric|confound|impact|influence|delve|pivotal)\b/i.test(apa));
    const fleissApa = cc.buildApaIrrParagraph(cc.computeInterRaterReliability(units), { resolvedCount: 0 });
    assert.ok(fleissApa.startsWith("Three coders"));
    assert.ok(fleissApa.includes("Fleiss' kappa"));
    assert.ok(fleissApa.includes("1 excerpt was coded by only one coder"));
    assert.ok(cc.buildApaIrrParagraph(null).includes("could not be computed"));
  });

  it("renders a well-formed Dark/Light confusion matrix SVG with zero NaN", () => {
    const r = cc.computeInterRaterReliability(unitsFromPairTable([[20, 5, 0], [3, 15, 2], [1, 4, 10]], [1, 2, 9]));
    for (const theme of ["dark", "light"]) {
      const out = cc.renderIrrConfusionMatrixSVG(r, { taxonomy: { slots: cc.DEFAULT_SLOTS }, theme, dateISO: "2026-12-17" });
      const svg = out.svg;
      assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"));
      for (const sec of ["irr-header", "irr-matrix", "irr-per-slot", "irr-legend"]) assert.ok(svg.includes(`data-section="${sec}"`));
      assert.ok(svg.includes('data-cell="1-1" data-kind="agree"'));
      assert.ok(svg.includes('data-cell="1-2" data-kind="disagree-high"'));
      assert.ok(svg.includes('data-cell="9-1" data-kind="disagree-low"'));
      assert.ok(svg.includes('stroke="#FFFFFF"'), "true-color dots carry the white ring");
      assert.ok(!svg.includes(FLOWER_CHAR));
      assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(svg));
      if (theme === "dark") assert.ok(svg.includes('fill="#05070A"'));
      else assert.ok(svg.includes('fill="#F8FAFC"'));
      assert.ok(out.fileName.endsWith(".svg"));
      assertWellFormedSvg(svg);
    }
    const empty = cc.renderIrrConfusionMatrixSVG(cc.computeInterRaterReliability([]), { theme: "dark" }).svg;
    assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(empty));
    assertWellFormedSvg(empty);
  });

  it("harvests multi-coder units from Zotero annotations, JSON bundles, REFI-QDA XML and Vault notes", () => {
    const anns = [
      { tags: ["#ai-first-pass", "#coder-ml"], comment: "[AI · ML] x", sourceKey: "ATT1", page: 4, text: "Collectors value provenance records over the image itself.", color: "#5FB236" },
      { tags: ["#coder-sr"], comment: "", sourceKey: "ATT1", page: 4, text: "collectors value provenance records over the image itself", color: "#2EA8E5" },
      { tags: ["#coder-dk"], sourceKey: "ATT1", page: 4, text: "Collectors value provenance records", slot: 4 },
      { tags: ["#coder-ml"], sourceKey: "ATT1", page: 5, text: "A solitary coded passage", color: "#FFD400" },
      { tags: [], sourceKey: "ATT1", page: 5, text: "no coder", color: "#FFD400" },
    ];
    const harvest = cc.buildCodedUnitsFromCodings(anns, { taxonomy: { slots: cc.DEFAULT_SLOTS } });
    assert.equal(harvest.units.length, 2);
    assert.equal(harvest.multiCoderUnits, 1);
    assert.equal(harvest.singletonUnits, 1);
    assert.equal(harvest.skipped, 1);
    assert.deepEqual(harvest.units[0].ratings, { ml: 4, sr: 5, dk: 4 });

    const b1 = cc.buildIrrCodingBundle({ coderId: "ML", codings: [{ sourceKey: "K1", page: 1, quote: "Shared quote one", slot: 4 }, { sourceKey: "K1", page: 2, quote: "Shared quote two", slot: 6 }] });
    const b2 = cc.buildIrrCodingBundle({ coderId: "SR", codings: [{ sourceKey: "K1", page: 1, quote: "Shared quote one", slot: 4 }, { sourceKey: "K1", page: 2, quote: "Shared quote two", slot: 7 }] });
    const parsed = cc.parseIrrCodingInput(JSON.stringify([b1, b2]));
    const fromBundles = cc.buildCodedUnitsFromCodings(parsed.codings);
    const irr = cc.computeInterRaterReliability(fromBundles.units);
    assert.equal(irr.N_units, 2);
    assert.equal(irr.percentAgreement, 50);

    const xml = [
      '<Project xmlns="urn:QDA-XML:project:1.0" name="T">',
      '<Users><User guid="U1" name="Coder ML" id="coder-ml"/><User guid="U2" name="Taxonomy Triage (AI · SR)" id="tpt-ai-sr"/></Users>',
      '<CodeBook><Codes><Code guid="C4" name="Green" isCodable="true" color="#5FB236"></Code><Code guid="C6" name="Deep Violet" isCodable="true" color="#9956BE"></Code></Codes></CodeBook>',
      '<Sources><PDFSource guid="S1" name="Paper A" path="x.pdf">',
      '<PDFSelection guid="P1" name="Shared finding text" page="2" creatingUser="U1"><Coding guid="G1" creatingUser="U1"><CodeRef targetGUID="C4"/></Coding></PDFSelection>',
      '<PDFSelection guid="P2" name="Shared finding text" page="2" creatingUser="U2"><Coding guid="G2" creatingUser="U2"><CodeRef targetGUID="C6"/></Coding></PDFSelection>',
      "</PDFSource></Sources></Project>",
    ].join("");
    const qc = cc.parseIrrCodingInput(xml, { taxonomy: { slots: cc.DEFAULT_SLOTS } }).codings;
    assert.deepEqual(qc.map((c) => [c.coderId, c.slot, c.page]), [["ml", 4, "3"], ["sr", 6, "3"]]);
    assert.deepEqual(cc.buildCodedUnitsFromCodings(qc).units[0].ratings, { ml: 4, sr: 6 });

    const md = '---\ntags:\n  - coder-dk\n---\nSome <mark class="hl-green" data-tnt-ai="1">coded finding</mark> and <span style="background-color: #9956BE80" data-tnt-ai="1">a method</span> plus ==manual== {slot 7}.';
    const mc = cc.extractCodingsFromMarkdownNote(md, { sourceKey: "Notes/A.md" });
    assert.deepEqual(mc.map((c) => [c.coderId, c.slot, c.quote]), [["dk", 4, "coded finding"], ["dk", 6, "a method"], ["dk", 7, "manual"]]);
    assert.deepEqual(cc.extractCodingsFromMarkdownNote("no coder tag <mark class=\"hl-green\">x</mark>"), []);
  });
});

// ── Wave 6C (v1.17.0): Pillars 4, 6 & 7 — 8-Chart Gallery, NotebookLM Studio & Handyman's Workbench ──

describe("Pillar 4 (v1.17.0): 8-Chart Pure-Vector SVG Gallery, Vector PDF 1.4 Poster & OLED Progress Brief", () => {
  it("computes exact Herfindahl author concentration (N_eff) and renders all 8 charts cleanly in Dark & Light themes", () => {
    assert.equal(cc.ANALYTICS_CHARTS.length, 8);
    const expectedIds = [
      "coding_balance",
      "prisma_funnel",
      "objective_heatmap",
      "velocity_sparkline",
      "year_taxonomy_drift",
      "author_concentration",
      "irr_confusion",
      "executive_one_pager",
    ];
    assert.deepEqual(cc.ANALYTICS_CHARTS.map((c) => c.id), expectedIds);

    // Exact Herfindahl N_eff check: counts [4, 2, 1, 1] -> p = [0.5, 0.25, 0.125, 0.125], HHI = 0.34375 (0.3438), N_eff = 2.91 (< 5 -> echo risk)
    const acEcho = cc.computeAuthorConcentration({ Lindqvist: 4, Okafor: 2, Ferreira: 1, Nakamura: 1 }, { totalPapers: 8 });
    assert.equal(acEcho.totalAttributed, 8);
    assert.equal(acEcho.uniqueAuthors, 4);
    assert.equal(acEcho.hhi.toFixed(4), "0.3438");
    assert.equal(acEcho.nEff.toFixed(2), (1 / 0.34375).toFixed(2));
    assert.equal(acEcho.echoChamberRisk, true);

    // Healthy pluralism: 6 equal independent voices -> HHI = 1/6, N_eff = 6.0 (>= 5 -> healthy)
    const acHealthy = cc.computeAuthorConcentration({ A1: 2, A2: 2, A3: 2, A4: 2, A5: 2, A6: 2 }, { totalPapers: 12 });
    assert.equal(acHealthy.nEff.toFixed(2), "6.00");
    assert.equal(acHealthy.echoChamberRisk, false);

    const objectives = [
      {
        id: "obj_gov",
        name: "Institutional <Trust> & Governance",
        color: "#38BDF8",
        lenses: ["Appeal Rights & <Due Process>", "Auditability"],
      },
      {
        id: "obj_temp",
        name: "Frontline Temporality",
        color: "#34D399",
        lenses: ["Temporal Compression", "Override Logs"],
      },
    ];

    const corpusItems = [
      {
        id: "c1",
        citekey: "lindqvist2021",
        title: "Lindqvist & <Co> (2021)",
        year: 2021,
        authors: ["Lindqvist & Partners"],
        dateISO: "2026-12-01",
        readingTier: "tier1",
        auditHealth: "Healthy",
        slotCounts: { "1": 2, "2": 2, "3": 1, "4": 4, "5": 3, "6": 2, "7": 1, "8": 0, "9": 0 },
        passages: ["Appeal Rights & <Due Process> shape municipal auditability."],
      },
      {
        id: "c2",
        citekey: "okafor2023",
        title: "Okafor (2023)",
        year: 2023,
        authors: ["Okafor"],
        dateISO: "2026-12-09",
        readingTier: "tier1",
        auditHealth: "Healthy",
        slotCounts: { "1": 1, "2": 3, "3": 0, "4": 5, "5": 2, "6": 3, "7": 2, "8": 1, "9": 0 },
        passages: ["Temporal Compression constrains frontline discretion."],
      },
      {
        id: "c3",
        citekey: "ferreira2025",
        title: "Ferreira (2025)",
        year: 2025,
        authors: ["Ferreira"],
        dateISO: "2026-12-16",
        readingTier: "tier2",
        auditHealth: "Healthy",
        slotCounts: { "1": 1, "2": 1, "3": 1, "4": 3, "5": 1, "6": 2, "7": 3, "8": 0, "9": 1 },
        passages: ["Auditability requires immutable override logs."],
      },
      {
        id: "c4",
        citekey: "lindqvist2026",
        title: "Lindqvist (2026)",
        year: 2026,
        authors: ["Lindqvist & Partners"],
        dateISO: "2026-12-17",
        readingTier: "tier3",
        auditHealth: "Needs review",
        slotCounts: { "1": 0, "2": 2, "3": 0, "4": 2, "5": 1, "6": 1, "7": 2, "8": 1, "9": 1 },
        passages: ["Temporal Compression under rapid triage."],
      },
    ];

    const stats = cc.computeCorpusTriageStats({
      corpusItems,
      objectives,
      taxonomy: { slots: cc.DEFAULT_SLOTS },
      identifiedCount: 9,
    });
    assert.equal(Object.keys(stats.byYearSlot).length, 4);
    assert.ok(Array.isArray(stats.yearDriftSeries) && stats.yearDriftSeries.length === 4);
    assert.ok(stats.authorConcentration && stats.authorConcentration.totalAttributed === 4);

    const irrSample = cc.computeInterRaterReliability(unitsFromPairTable([[18, 2], [3, 17]], [4, 7]));
    const constellation = {
      available: true,
      clashes: [{ citekeyA: "lindqvist2021", citekeyB: "okafor2023", summary: "Appeal <rights> vs. 90s compression & load" }],
      bridges: [{ citekeyA: "okafor2023", citekeyB: "ferreira2025", summary: "Audit logs <-> frontline discretion" }],
      gaps: [{ citekey: "ferreira2025", quote: "Longitudinal retention > 6 months remains untested." }],
    };

    for (const chartId of expectedIds) {
      for (const theme of ["dark", "light"]) {
        const res = cc.renderAnalyticsChartSVG(chartId, stats, {
          theme,
          scopeName: "Governance & <Accountability> Study",
          studyVersion: "v1.17",
          dateISO: "2026-12-17",
          bucket: chartId === "velocity_sparkline" ? (theme === "dark" ? "daily" : "weekly") : "auto",
          irrResult: chartId === "irr_confusion" && theme === "light" ? null : irrSample,
          constellation,
        });
        assert.equal(res.chartId, chartId);
        assert.ok(res.svg.startsWith("<svg ") && res.svg.endsWith("</svg>"));
        assert.ok(!res.svg.includes(FLOWER_CHAR), `Zero retired flower symbols in ${chartId}`);
        assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(res.svg), `Zero NaN/Infinity/undefined in ${chartId} (${theme})`);
        if (theme === "dark") assert.ok(res.svg.includes("#05070A"), `${chartId} dark theme uses OLED #05070A`);
        else assert.ok(res.svg.includes("#F8FAFC"), `${chartId} light theme uses print-safe #F8FAFC`);
        if (chartId === "executive_one_pager") {
          assert.equal(res.width, 1280);
          assert.equal(res.height, 720);
        }
        assertWellFormedSvg(res.svg);
      }

      // Empty corpus + sparse-year fallback must also render valid XML with zero NaN
      const emptyStats = cc.computeCorpusTriageStats({});
      const emptyRes = cc.renderAnalyticsChartSVG(chartId, emptyStats, { theme: "dark", dateISO: "2026-12-17" });
      assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(emptyRes.svg));
      assertWellFormedSvg(emptyRes.svg);
    }

    // Vector PDF 1.4 Poster exporter (pure-JS, zero external compression deps, mobile-compatible)
    for (const chartId of ["coding_balance", "year_taxonomy_drift", "author_concentration", "executive_one_pager"]) {
      const pdfRes = cc.renderAnalyticsChartPDF(chartId, stats, {
        theme: "light",
        scopeName: "Governance Study",
        dateISO: "2026-12-17",
        constellation,
        irrResult: irrSample,
      });
      assert.ok(pdfRes.bytes instanceof Uint8Array);
      assert.ok(pdfRes.bytes.length > 800);
      assert.equal(pdfRes.pageCount, 1);
      assert.ok(pdfRes.fileName.endsWith(".pdf"));
      const pdfText = Buffer.from(pdfRes.bytes).toString("latin1");
      assert.ok(pdfText.startsWith("%PDF-1.4\n"));
      assert.ok(pdfText.trimEnd().endsWith("%%EOF"));
    }

    // Standalone OLED HTML Progress Brief
    const briefHtml = cc.renderAnalyticsBriefHTML(stats, {
      activeChartId: "executive_one_pager",
      scopeName: "Governance Study",
      dateISO: "2026-12-17",
      constellation,
      irrResult: irrSample,
    });
    assert.ok(briefHtml.includes('data-theme="dark"') && briefHtml.includes("--bg: #05070a;"));
    assert.ok(!/<(?:script|link)[^>]+https?:\/\//i.test(briefHtml), "Zero external CDNs in OLED brief");
    assert.ok(!briefHtml.includes(FLOWER_CHAR));
    const scriptMatch = /<script>([\s\S]*?)<\/script>/i.exec(briefHtml);
    assert.ok(scriptMatch && scriptMatch[1].length > 30);
    assert.doesNotThrow(() => new Function(scriptMatch[1]));
  });
});

describe("Pillar 6 (v1.17.0): Tab 7 NotebookLM Studio, Delta Sync Ledger, 8 Prompt Templates & Return Resolver", () => {
  it("generates all 8 context-aware prompts and strictly withholds user Objectives in Track B Epoche", () => {
    assert.equal(cc.NOTEBOOKLM_TEMPLATES.length, 8);
    const objectives = [
      {
        id: "obj_secret",
        name: "Municipal Algorithmic Veto Architecture",
        version: "1.2",
        objective: "Examine how statutory appeal thresholds shape street-level override discretion.",
        lenses: ["Statutory Appeal Thresholds", "Override Audit Trails"],
      },
    ];
    const ctxWithCon = {
      scopeName: "Algorithmic Governance Corpus",
      isDelta: true,
      deltaCount: 2,
      totalSources: 6,
      objectives,
      citekeys: ["lindqvist2021", "okafor2024", "ferreira2025"],
      slot2Limitations: [{ citekey: "lindqvist2021", page: "14", quote: "Sample restricted to metropolitan agencies." }],
      slot7Gaps: [{ citekey: "ferreira2025", page: "29", quote: "Post-override accountability past 6 months remains unmeasured." }],
      blindSpots: ["Slot 3 (Critique)", "Rural municipalities"],
      authorConcentration: { totalAttributed: 6, uniqueAuthors: 3, nEff: 2.65, hhi: 0.38, echoChamberRisk: true },
      constellation: {
        available: true,
        clashes: [{ citekeyA: "lindqvist2021", pageA: "12", citekeyB: "okafor2024", pageB: "8", summary: "Formal appeal rights vs. 90-second decision windows." }],
        bridges: [{ citekeyA: "okafor2024", pageA: "19", citekeyB: "ferreira2025", pageB: "22", summary: "Peer calibration logs bridge clinical & municipal audits." }],
      },
    };

    for (const tpl of cc.NOTEBOOKLM_TEMPLATES) {
      const prompt = cc.generateNotebookLMPrompt(tpl.id, ctxWithCon);
      assert.ok(typeof prompt === "string" && prompt.length > 180, `Template ${tpl.id} emits rich prompt`);
      assert.ok(prompt.includes("[p. ") || prompt.includes("@lindqvist2021"), `Template ${tpl.id} includes citekey/page grounding`);

      if (tpl.id === "track_b_epoche") {
        assert.ok(!prompt.includes("Municipal Algorithmic Veto Architecture"), "Track B Epoche MUST withhold Objective title");
        assert.ok(!prompt.includes("Statutory Appeal Thresholds"), "Track B Epoche MUST withhold Objective lenses");
        assert.ok(!prompt.includes("Override Audit Trails"), "Track B Epoche MUST withhold Objective lenses");
        assert.ok(prompt.includes("DELIBERATELY WITHHELD"), "Track B Epoche documents methodological bracketing");
      } else if (tpl.id === "synthesis_matrix") {
        assert.ok(prompt.includes("| Source (@citekey) | Statutory Appeal Thresholds | Override Audit Trails |"));
      } else if (tpl.id === "audio_debate") {
        assert.ok(prompt.includes("[p. 12 | @lindqvist2021]") && prompt.includes("[p. 8 | @okafor2024]"));
        assert.ok(prompt.includes("Swanson A-B-C Bridge"));
      } else if (tpl.id === "viva_examiner") {
        assert.ok(prompt.includes("N_eff = 2.65") && prompt.includes("[p. 14 | @lindqvist2021]") && prompt.includes("[p. 29 | @ferreira2025]"));
      } else if (tpl.id === "provenance_contract") {
        assert.ok(prompt.includes("Citation Provenance"));
      }
    }

    // Graceful fallback when Taxonomy Constellation has not run yet
    const promptNoCon = cc.generateNotebookLMPrompt("audio_debate", {
      scopeName: "Fresh Study",
      objectives,
      citekeys: ["alpha2023", "beta2024"],
      constellation: null,
    });
    assert.ok(promptNoCon.includes("Taxonomy Constellation has not run on this scope yet"));
  });

  it("tracks Delta Sync Ledger hashes without auto-marking on compile, and resolves return citations for Obsidian & Zotero", () => {
    const itemA = {
      itemKey: "KEY_AAA1",
      citekey: "lindqvist2021",
      title: "Lindqvist (2021)",
      year: 2021,
      readingTier: "Tier 1 Full Read",
      thesis: "Initial synthesis of municipal appeal thresholds.",
      highlights: [{ slot: "4", pageLabel: "14", text: "Formal appeal rights rarely pause automated dispatch." }],
    };
    const itemB = {
      itemKey: "KEY_BBB2",
      citekey: "okafor2024",
      title: "Okafor (2024)",
      year: 2024,
      readingTier: "Tier 2 Targeted",
      thesis: "Frontline temporal compression study.",
      highlights: [{ slot: "2", pageLabel: "8", text: "Caseworkers average 90 seconds per override review." }],
    };

    const emptyLedger = cc.normalizeNotebookLMLedger({ notebookId: "nlm_gov", label: "Governance Notebook" });
    const d0 = cc.computeNotebookLMDelta([itemA, itemB], emptyLedger);
    assert.equal(d0.newCount, 2);
    assert.equal(d0.updatedCount, 0);
    assert.equal(d0.unchangedCount, 0);

    // Compiling a packet MUST NEVER mutate or auto-mark the ledger synced
    const fullPkt = cc.compileNotebookLMStudioPacket([itemA, itemB], {
      scopeName: "Governance",
      notebookLabel: "Governance Notebook",
      mode: "full",
      ledger: emptyLedger,
      dateISO: "2026-12-17",
    });
    assert.equal(fullPkt.itemCount, 2);
    assert.ok(fullPkt.markdown.includes("=== METADATA BLOCK ==="));
    assert.ok(fullPkt.markdown.includes("[p. 14 | @lindqvist2021]"));
    assert.ok(fullPkt.markdown.includes("[p. 8 | @okafor2024]"));
    assert.deepEqual(emptyLedger.syncedHashes, {}, "Ledger remains untouched after packet compilation");

    // Explicit user confirmation marks items synced
    const syncedLedger = cc.recordNotebookLMSync(emptyLedger, [itemA, itemB], { nowISO: "2026-12-17T12:00:00.000Z" });
    assert.equal(Object.keys(syncedLedger.syncedHashes).length, 2);
    const d1 = cc.computeNotebookLMDelta([itemA, itemB], syncedLedger);
    assert.equal(d1.deltaCount, 0);
    assert.equal(d1.unchangedCount, 2);

    // Re-synthesizing itemB + adding itemC emits ONLY the 2 delta sources
    const itemBUpdated = Object.assign({}, itemB, { thesis: "Updated frontier Pass-2 synthesis on temporal compression." });
    const itemC = {
      itemKey: "KEY_CCC3",
      citekey: "ferreira2025",
      title: "Ferreira (2025)",
      year: 2025,
      highlights: [{ slot: "7", pageLabel: "29", text: "Six-month post-override retention remains unstudied." }],
    };
    const deltaPkt = cc.compileNotebookLMStudioPacket([itemA, itemBUpdated, itemC], {
      scopeName: "Governance",
      notebookLabel: "Governance Notebook",
      mode: "delta",
      ledger: syncedLedger,
      dateISO: "2026-12-17",
    });
    assert.equal(deltaPkt.isDelta, true);
    assert.equal(deltaPkt.itemCount, 2);
    assert.equal(deltaPkt.delta.newCount, 1);
    assert.equal(deltaPkt.delta.updatedCount, 1);
    assert.equal(deltaPkt.delta.unchangedCount, 1);
    assert.ok(!deltaPkt.markdown.includes("Formal appeal rights rarely pause automated dispatch."), "Unchanged itemA excluded from Delta Packet");
    assert.ok(deltaPkt.markdown.includes("[p. 8 | @okafor2024]") && deltaPkt.markdown.includes("[p. 29 | @ferreira2025]"));

    // Return-loop synthesis resolver (Obsidian + Zotero Personal/Group + bare-quote provenance warning)
    const rawSynthesis = [
      "Lindqvist shows that \"Formal appeal rights rarely pause automated dispatch.\" [p. 14 | @lindqvist2021].",
      "By contrast, @okafor2024 documents rapid caseworker compression [@ferreira2025, p. 29].",
      'However, one unattributed claim asserts "Automated scoring eliminates municipal discretion across every agency nationwide" without a locator.',
    ].join("\n\n");

    const obsResolved = cc.resolveNotebookLMSynthesisMarkdown(rawSynthesis, {
      platform: "obsidian",
      citekeyMap: { lindqvist2021: "Literature/Lindqvist 2021.md" },
      title: "Governance Synthesis",
      notebookLabel: "Governance Notebook",
      templateId: "provenance_contract",
      dateISO: "2026-12-17",
    });
    assert.ok(obsResolved.markdown.includes('source_tool: "notebooklm"'));
    assert.ok(obsResolved.markdown.includes("[[Literature/Lindqvist 2021|@lindqvist2021]] (p. 14)"));
    assert.ok(obsResolved.markdown.includes("[[@okafor2024]]"));
    assert.ok(obsResolved.markdown.includes("[[@ferreira2025]] (p. 29)"));
    assert.equal(obsResolved.hasUnverifiedQuotes, true);
    assert.equal(obsResolved.unverifiedBareQuotes.length, 1);
    assert.ok(obsResolved.markdown.includes("[!warning] Provenance Pre-Flight"));

    const zotGroupResolved = cc.resolveNotebookLMSynthesisMarkdown(rawSynthesis, {
      platform: "zotero",
      libraryPrefix: "groups/998877",
      citekeyMap: { lindqvist2021: "ABCD1234" },
      title: "Group Synthesis",
      dateISO: "2026-12-17",
    });
    assert.ok(zotGroupResolved.bodyMarkdown.includes("[@lindqvist2021, p. 14](zotero://select/groups/998877/items/ABCD1234)"));
    assert.ok(zotGroupResolved.zoteroHtml.includes('<a href="zotero://select/groups/998877/items/ABCD1234">@lindqvist2021, p. 14</a>'));
    assert.ok(zotGroupResolved.zoteroHtml.includes('data-source-tool="notebooklm"'));
  });
});

describe("Pillar 7 (v1.17.0): Handyman's Workbench mottos, 6-category diagnostic sweep & safe repairs", () => {
  it("rotates workshop mottos, detects all 6 diagnostic categories, repairs broken Zotero URIs & backfills frontmatter", () => {
    assert.equal(cc.HANDYMAN_MOTTOS.length, 8);
    assert.equal(cc.HANDYMAN_MOTTOS[0], "Measure twice, cite once.");
    assert.equal(cc.getHandymanMotto(0), "Measure twice, cite once.");
    assert.equal(cc.getHandymanMotto(8), "Measure twice, cite once.");

    const rawLoopbackUrl = `http://127.0.0.1${":23119"}/better-bibtex/export`;
    const repairedGroup = cc.repairBrokenZoteroUrisInText(
      `Source: ${rawLoopbackUrl} and [PDF](zotero://open-pdf/library/items/ab12cd34?page=5)`,
      { isGroup: true, groupId: "776655" }
    );
    assert.equal(repairedGroup.changed, true);
    assert.equal(repairedGroup.fixedCount, 2);
    assert.ok(repairedGroup.text.includes("http://localhost:23119/better-bibtex/export"));
    assert.ok(repairedGroup.text.includes("zotero://open-pdf/groups/776655/items/AB12CD34?page=5"));

    const repairedPersonal = cc.repairBrokenZoteroUrisInText(
      "Malformed: zotero://select/groups//items/ef56ab78",
      { isGroup: false }
    );
    assert.equal(repairedPersonal.changed, true);
    assert.ok(repairedPersonal.text.includes("zotero://select/library/items/EF56AB78"));

    // Legacy triaged note frontmatter backfill
    const legacyMd = [
      "<!-- TAXONOMY_TRIAGE_SUMMARY_START -->",
      "> [!summary] Reading Tier: Tier 1 · Full Read",
      "> [!tnt-4] Empirical Findings",
      '> - "Quote one" (p. 3)',
      '> - "Quote two" (p. 4)',
      "> [!tnt-7] Knowledge Gaps",
      '> - "Gap quote" (p. 9)',
      "<!-- TAXONOMY_TRIAGE_SUMMARY_END -->",
    ].join("\n");
    const bf = cc.deriveBackfillTriageFrontmatter(legacyMd, {});
    assert.equal(bf.needsBackfill, true);
    assert.equal(bf.patch.reading_tier, "Tier 1 Full Read");
    assert.equal(bf.patch.verified_count, 3);
    assert.equal(bf.patch.slots_used, 2);

    // Full 6-category diagnostic sweep
    const driftedPeerSlots = cc.DEFAULT_SLOTS.map((s) => (String(s.num) === "4" ? Object.assign({}, s, { hex: "#112233" }) : s));
    const audit = cc.runSuiteDiagnosticAudit({
      notes: [
        {
          id: "n_uri",
          path: "Notes/BadUri.md",
          content: `Broken link ${rawLoopbackUrl} and unbalanced <!-- TAXONOMY_TRIAGE_SUMMARY_START -->`,
          frontmatter: {},
        },
        {
          id: "n_zot",
          title: "Legacy Zotero Summary",
          isZoteroSummaryNote: true,
          hasLedger: false,
          content: "<div><h1>📊 AI Taxonomy Summary</h1></div>",
        },
      ],
      assets: [
        Object.assign(
          cc.classifyResearchAsset({ id: "a_old", path: "_Visual_Books/Visual Book — Demo (2026-12-10).pdf", mtimeMs: 1000, sizeBytes: 50000 }),
          { generatedHash: "aaaa1111", expectedHash: "bbbb2222" }
        ),
        cc.classifyResearchAsset({ id: "a_new", path: "_Visual_Books/Visual Book — Demo (2026-12-17).pdf", mtimeMs: 9000, sizeBytes: 54000 }),
      ],
      canonicalSlots: cc.DEFAULT_SLOTS,
      peerPalettes: [{ id: "constellation", name: "Taxonomy Constellation", slots: driftedPeerSlots }],
      currentObjectives: [],
      registryPlugins: [{ id: "taxonomy-pdf-triage", installed: true }],
    });

    assert.equal(audit.healthy, false);
    assert.ok(audit.byCategory.broken_zotero_uri.length >= 1);
    assert.ok(audit.byCategory.missing_triage_frontmatter.length >= 2);
    assert.ok(audit.byCategory.orphan_summary_callout.length >= 1);
    assert.ok(audit.byCategory.stale_visual_book_hash.length >= 1);
    assert.ok(audit.byCategory.superseded_clutter.length >= 1);
    assert.ok(audit.byCategory.palette_drift.length === 1);

    const cleanAudit = cc.runSuiteDiagnosticAudit({});
    assert.equal(cleanAudit.healthy, true);
    assert.equal(cleanAudit.totalIssues, 0);
  });
});

describe("Pillar 5 (v1.18.0): Research Radar Snapshot, Mini Ego-Constellation SVG & Registry Delegation", () => {
  it("computes deterministic Radar snapshots with Priority 1 Constellation edges, Objective chips, Run badges, and standalone fallback", () => {
    const objectives = [
      {
        id: "obj_heat",
        name: "Heat Equity",
        color: "#38BDF8",
        lenses: ["Canopy Equity", "Participatory Governance", "Sensor Bias"],
        linkedFolder: "Literature/Climate",
        linkedCollection: "Climate Governance",
      },
      {
        id: "obj_disp",
        name: "Anti-Displacement",
        color: "#FB7185",
        lenses: ["Green Gentrification", "Community Land Trusts"],
      },
    ];
    const normObj = cc.normalizeCommandCenterObjectives(objectives);
    assert.equal(normObj[0].linkedFolder, "Literature/Climate");
    assert.equal(normObj[0].linkedCollection, "Climate Governance");

    const activeDoc = {
      id: "Notes/@chen2023equity.md",
      path: "Notes/@chen2023equity.md",
      citekey: "chen2023equity",
      title: "Urban Heat Equity & Civic Trust <Coastal>",
      readingTier: "Tier 1 Full Read",
      verifiedCount: 14,
      slotCounts: [5, 2, 0, 3, 1, 1, 2, 0, 0],
      lenses: ["Canopy Equity", "Participatory Governance", "Green Gentrification"],
      tags: ["climate", "equity", "coastal"],
      highlights: [
        { slot: "7", pageLabel: "226", text: "Longitudinal municipal canopy maintenance tracking remains unmeasured." },
        { slot: "4", pageLabel: "219", text: "Canopy expansion correlates with 11% rent acceleration in unprotected neighborhoods." },
      ],
      runHistory: [
        { runId: "r1", version: "v1", timestampISO: "2026-12-10T10:00:00Z", model: "gemini-2.5-flash", pass1Verified: 9 },
        { runId: "r2", version: "v2", timestampISO: "2026-12-14T10:00:00Z", model: "gemini-2.5-flash", pass1Verified: 12 },
        { runId: "r3", version: "v3", timestampISO: "2026-12-17T10:00:00Z", model: "claude-opus-4-6", pass1Verified: 14 },
      ],
    };

    const liveSnap = cc.computePaperRadarSnapshot(activeDoc, {
      activeObjectives: normObj,
      constellationEdges: [
        {
          citekey: "okafor2024governance",
          title: "Participatory Zoning",
          path: "Notes/@okafor2024governance.md",
          kind: "swanson-abc",
          score: 0.91,
          quoteActive: "Civic trust collapsed when tenant boards were bypassed.",
          quoteNeighbor: "Binding co-governance tripled maintenance retention.",
          pageActive: "214",
          pageNeighbor: "119",
        },
        {
          citekey: "vance2022heat",
          title: "Green Canopy Drift",
          path: "Notes/@vance2022heat.md",
          kind: "contradicts",
          score: 0.89,
          quoteActive: "Canopy expansion correlates with 11% rent acceleration.",
          quoteNeighbor: "No rent premium observed inside CLT districts.",
          pageActive: "219",
          pageNeighbor: "47",
        },
        {
          citekey: "patel2024zoning",
          title: "Municipal Capital Ledger",
          path: "Notes/@patel2024zoning.md",
          kind: "gap-resolved",
          score: 0.84,
          quoteActive: "Longitudinal budget tracking remains unmeasured.",
          quoteNeighbor: "10-year municipal capital ledger dataset published.",
          pageActive: "226",
          pageNeighbor: "88",
        },
        {
          // Self-edge must be filtered out automatically
          citekey: "chen2023equity",
          title: "Self",
          kind: "swanson-abc",
          score: 1.0,
        },
      ],
    });

    assert.equal(liveSnap.isTriaged, true);
    assert.equal(liveSnap.tierKey, "tier1");
    assert.equal(liveSnap.latestRunVersion, "v3");
    assert.equal(liveSnap.runCount, 3);
    assert.equal(liveSnap.latestRunBadge, "v3 · Dec 17");
    assert.equal(liveSnap.verifiedCount, 14);
    assert.deepEqual(liveSnap.slotCounts, [5, 2, 0, 3, 1, 1, 2, 0, 0]);
    assert.equal(liveSnap.objectiveAlignments.length, 2);
    assert.equal(liveSnap.objectiveAlignments[0].name, "Heat Equity");
    assert.equal(liveSnap.objectiveAlignments[0].scorePct, 67);
    assert.equal(liveSnap.neighborSource, "constellation");
    assert.equal(liveSnap.egoNeighbors.length, 3, "Self edge excluded cleanly");
    assert.equal(liveSnap.egoNeighbors[0].kind, "contradicts", "Dialectical Clash prioritized first");
    assert.equal(liveSnap.egoNeighbors[0].dashed, true);
    assert.equal(liveSnap.egoNeighbors[0].color, "#FB7185");
    assert.ok(liveSnap.egoNeighbors[0].quoteActive.includes("(p. 219)"));
    assert.ok(liveSnap.egoNeighbors[0].quoteNeighbor.includes("(p. 47)"));
    assert.equal(liveSnap.egoNeighbors[1].label, "@okafor2024", "Long citekey compacts cleanly without trailing fragment");
    assert.equal(liveSnap.egoNeighbors[2].kind, "gap-resolved");

    // Priority 2: Graceful standalone fallback when Constellation has not been run yet
    const fallbackSnap = cc.computePaperRadarSnapshot(activeDoc, {
      activeObjectives: normObj,
      constellationEdges: [],
      corpusItems: [
        activeDoc,
        {
          id: "Notes/@patel2024zoning.md",
          path: "Notes/@patel2024zoning.md",
          citekey: "patel2024zoning",
          title: "Municipal Capital Ledger for Cooling Equity",
          slotCounts: [4, 0, 0, 5, 1, 0, 0, 0, 0],
          lenses: ["Canopy Equity", "Participatory Governance"],
          tags: ["climate", "equity"],
          highlights: [{ slot: "4", pageLabel: "88", text: "10-year capital maintenance ledger tracks canopy budgets across 18 cities." }],
        },
        {
          id: "Notes/@kim2025method.md",
          path: "Notes/@kim2025method.md",
          citekey: "kim2025method",
          title: "Mixed-Methods Urban Coastal Evaluation",
          slotCounts: [1, 0, 0, 1, 0, 4, 0, 0, 0],
          lenses: ["Canopy Equity"],
          tags: ["coastal"],
          highlights: [{ slot: "6", pageLabel: "14", text: "Staggered DiD paired with qualitative process tracing." }],
        },
      ],
    });
    assert.equal(fallbackSnap.neighborSource, "fallback");
    assert.equal(fallbackSnap.egoNeighbors.length, 2);
    assert.equal(fallbackSnap.egoNeighbors[0].citekey, "patel2024zoning");
    assert.equal(fallbackSnap.egoNeighbors[0].kind, "gap-resolved");
    assert.ok(fallbackSnap.egoNeighbors[0].quoteNeighbor.includes("p. 88"));

    // Untriaged & null doc graceful handling
    const untriaged = cc.computePaperRadarSnapshot({ path: "Inbox/RawNote.md", title: "Scratchpad" });
    assert.equal(untriaged.isTriaged, false);
    assert.equal(untriaged.neighborSource, "none");
    const emptySnap = cc.computePaperRadarSnapshot(null);
    assert.equal(emptySnap.isTriaged, false);
    assert.deepEqual(emptySnap.slotCounts, [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("renders valid Dark & Light Mini Ego-Constellation SVGs with data-neighbor-index, zero onclick, zero flowers, and strict XML escaping", () => {
    const snap = cc.computePaperRadarSnapshot(
      {
        citekey: "chen2023equity",
        title: "Heat & Trust <Coastal> \"Test\"",
        readingTier: "Tier 1",
        slotCounts: [5, 1, 0, 2, 0, 0, 1, 0, 0],
      },
      {
        constellationEdges: [
          { citekey: "vance2022heat", title: "Clash <A & B>", kind: "contradicts", score: 0.9, quoteActive: "A", quoteNeighbor: "B" },
          { citekey: "okafor2024gov", title: "Bridge", kind: "swanson-abc", score: 0.85, quoteActive: "A", quoteNeighbor: "B" },
          { citekey: "patel2024zone", title: "Gap", kind: "gap-resolved", score: 0.8, quoteActive: "A", quoteNeighbor: "B" },
        ],
      }
    );

    const dark = cc.renderMiniEgoConstellationSVG(snap, { width: 288, height: 186, selectedIndex: 0, theme: "dark" });
    const light = cc.renderMiniEgoConstellationSVG(snap, { width: 288, height: 186, selectedIndex: 1, theme: "light" });

    assert.equal(dark.width, 288);
    assert.equal(dark.height, 186);
    assert.equal(dark.neighborCount, 3);
    assert.equal(dark.selectedIndex, 0);
    assert.ok(dark.svg.includes('fill="#05070A"'), "OLED dark background");
    assert.ok(dark.svg.includes('stroke="#FFFFFF"'), "Dark mode true-color white dot ring");
    assert.ok(dark.svg.includes('stroke-dasharray="4 3"'), "Dialectical Clash dashed spoke");
    assert.ok(dark.svg.includes('data-neighbor-index="0"'));
    assert.ok(dark.svg.includes('data-neighbor-index="1"'));
    assert.ok(dark.svg.includes('data-neighbor-index="2"'));
    assert.ok(!/onclick\s*=/i.test(dark.svg), "Zero inline onclick attributes");
    assert.ok(!/\u{1F338}/u.test(dark.svg), "Zero flower glyphs");
    assert.ok(!/NaN|undefined/.test(dark.svg), "Zero NaN or undefined tokens");
    assert.ok(!dark.svg.includes("<Coastal>"), "Raw angle brackets strictly escaped");

    assert.ok(light.svg.includes('fill="#F8FAFC"'), "Light mode canvas");
    assert.ok(light.svg.includes('stroke="#0F172A"'), "Light mode crisp dark dot outline");
    assert.ok(!/onclick\s*=/i.test(light.svg));
    assert.ok(!/\u{1F338}/u.test(light.svg));

    // Empty state SVG renders cleanly
    const emptySvg = cc.renderMiniEgoConstellationSVG(cc.computePaperRadarSnapshot({ citekey: "solo2025", readingTier: "Tier 2", slotCounts: [2, 0, 0, 0, 0, 0, 0, 0, 0] }));
    assert.equal(emptySvg.neighborCount, 0);
    assert.ok(emptySvg.svg.includes("Run Constellation or triage peers"));
    assert.ok(!/NaN|undefined/.test(emptySvg.svg));
  });

  it("upgrades Suite Registry adapter v1.2 with getEgoNeighbors and focusPaper delegation", () => {
    const host = {};
    const reg = cc.createSuiteRegistryAdapter(host, "__testSuiteReg");
    assert.equal(reg.version, "1.2");
    assert.deepEqual(reg.getEgoNeighbors("chen2023"), []);
    assert.equal(reg.focusPaper("chen2023"), false);

    let focusedKey = "";
    reg.registerPlugin({
      id: "taxonomy-constellation",
      name: "Taxonomy Constellation",
      layer: 3,
      version: "1.3.0",
      getEgoNeighbors: (k) => (k === "chen2023" ? [{ citekey: "vance2022", kind: "contradicts" }] : []),
      focusPaper: (k) => {
        focusedKey = k;
        return true;
      },
    });
    const hits = reg.getEgoNeighbors("chen2023");
    assert.equal(hits.length, 1);
    assert.equal(hits[0].citekey, "vance2022");
    assert.equal(reg.focusPaper("chen2023"), true);
    assert.equal(focusedKey, "chen2023");

    // Backwards-compatible upgrade of an older v1.0 registry instance
    const legacyPlugins = new Map();
    const legacyHost = {
      __legacyReg: {
        version: "1.0",
        registerPlugin(d) { legacyPlugins.set(d.id, d); return d; },
        listPlugins() { return [...legacyPlugins.values()]; },
      },
    };
    const upgraded = cc.createSuiteRegistryAdapter(legacyHost, "__legacyReg");
    upgraded.registerPlugin({
      id: "constellation",
      getEgoNeighbors: () => [{ citekey: "okafor2024", kind: "swanson-abc" }],
      focusPaper: () => true,
    });
    assert.equal(upgraded.getEgoNeighbors("any").length, 1);
    assert.equal(upgraded.focusPaper("any"), true);
  });

  it("v1.18.1 fallback neighbors prefer zoteroItemKey/parentKey over @citekey display itemKey", () => {
    const active = {
      id: "101",
      key: "ACTV1111",
      itemKey: "ACTV1111",
      citekey: "okafor2024",
      title: "Polycentric Governance",
      readingTier: "tier1",
      lenses: ["Governance"],
      slotCounts: [3, 0, 0, 4, 0, 0, 2, 0, 0],
    };
    const corpusItems = [
      {
        id: "202",
        itemKey: "@patel2025",
        parentKey: "PTL22222",
        zoteroItemKey: "PTL22222",
        citekey: "patel2025",
        title: "Rural Microgrid Cooling",
        lenses: ["Governance"],
        slotCounts: [2, 0, 0, 5, 0, 0, 0, 0, 0],
      },
      {
        id: "303",
        itemKey: "@chen2022",
        parentKey: "CHN33333",
        citekey: "chen2022",
        title: "Centralized Grids",
        lenses: ["Governance"],
        slotCounts: [1, 0, 0, 3, 0, 0, 1, 0, 0],
      },
    ];
    const snap = cc.computePaperRadarSnapshot(active, { corpusItems });
    assert.equal(snap.neighborSource, "fallback");
    assert.equal(snap.egoNeighbors.length, 2);
    const byCk = Object.fromEntries(snap.egoNeighbors.map((n) => [n.citekey, n]));
    assert.equal(byCk.patel2025.itemKey, "PTL22222", "uses zoteroItemKey instead of @patel2025");
    assert.equal(byCk.chen2022.itemKey, "CHN33333", "falls back to parentKey instead of @chen2022");
  });
});

describe("Command Center V2.1 (v1.19.0): Pack Deactivate/Uninstall, Interactive Palette Studio & Bento SVG Headers", () => {
  it("deactivateStudyPackWithSnapshot cleanly uninstalls/deactivates pack slices and restores prior state with rollback snapshot", () => {
    const baseState = {
      palette: cc.DEFAULT_SLOTS,
      objectives: [
        cc.normalizeCommandCenterObjective({ id: "obj_user", name: "User Core Objective", objective: "Study authenticity" }),
      ],
      batchDefaults: { layout: "bento", theme: "dark" },
      activeStudyPackId: "",
    };
    const pack = cc.normalizeStudyPack({
      id: "pack_phenom",
      name: "Phenomenology & Qualitative",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS.map((s) => (s.num === "1" ? Object.assign({}, s, { hex: "#F59E0B", name: "Lived Meaning" }) : s)),
      objectives: [
        { id: "obj_phenom_1", name: "Lifeworld Horizon", objective: "Track horizon shifts" },
        { id: "obj_phenom_2", name: "Intentionality", objective: "Track intentional acts" },
      ],
      batchDefaults: { layout: "flow", theme: "dark" },
    });

    const installed = cc.installStudyPackWithSnapshot(baseState, pack, { scope: "full", snapshots: [] });
    assert.equal(installed.state.activeStudyPackId, "pack_phenom");
    assert.equal(installed.state.objectives.filter((o) => !o.archived).length, 2);
    assert.equal(installed.state.palette[0].name, "Lived Meaning");

    // Deactivate objectives only -> archives pack objectives cleanly & pushes snapshot
    const deactObj = cc.deactivateStudyPackWithSnapshot(installed.state, pack, {
      scope: "objectives",
      snapshots: installed.snapshots,
    });
    assert.equal(deactObj.state.objectives.filter((o) => !o.archived).length, 0);
    assert.equal(deactObj.snapshots.length, 2);

    // Uninstall full pack -> restores prior snapshot palette, objectives, batchDefaults & clears activeStudyPackId
    const uninstalled = cc.deactivateStudyPackWithSnapshot(installed.state, pack, {
      scope: "full",
      snapshots: installed.snapshots,
    });
    assert.equal(uninstalled.restoredFromPriorSnapshot, true);
    assert.equal(uninstalled.state.activeStudyPackId, "");
    assert.equal(uninstalled.state.palette[0].name, cc.DEFAULT_SLOTS[0].name);
    assert.equal(uninstalled.state.objectives.filter((o) => !o.archived)[0].id, "obj_user");
    assert.equal(uninstalled.state.batchDefaults.layout, "bento");
  });

  it("supports parking swatches, enforcing >=1 active slot, drag-reordering, dragging parked back in, and inline field edits", () => {
    let slots = cc.normalizePaletteSlots(cc.DEFAULT_SLOTS);

    // Park slots 6..9 to make a purpose-built 5-color palette
    for (const n of ["6", "7", "8", "9"]) {
      const r = cc.setPaletteSlotEnabled(slots, n, false);
      assert.equal(r.changed, true);
      slots = r.slots;
    }
    assert.equal(slots.filter((s) => s.enabled !== false).length, 5);
    assert.equal(slots.filter((s) => s.enabled === false).length, 4);

    // Try parking down to 0 -> refuses the last active swatch
    let lean = slots;
    for (const n of ["2", "3", "4", "5"]) lean = cc.setPaletteSlotEnabled(lean, n, false).slots;
    assert.equal(lean.filter((s) => s.enabled !== false).length, 1);
    const refuseLast = cc.setPaletteSlotEnabled(lean, "1", false);
    assert.equal(refuseLast.changed, false);
    assert.ok(refuseLast.reason.includes("At least 1 active swatch"));

    // Inline edit slot 1 color, name & keywords
    const edited = cc.updatePaletteSlotFields(slots, "1", {
      hex: "#ffaa00",
      name: "Core Claim",
      label: "Primary thesis, authenticity construct, new keyword",
    });
    assert.equal(edited.changed, true);
    assert.equal(edited.slots[0].hex, "#FFAA00");
    assert.equal(edited.slots[0].name, "Core Claim");
    assert.ok(edited.slots[0].label.includes("new keyword"));

    // Drag active slot 4 into slot 1 position -> re-indexes 1..9 contiguously
    const moved = cc.reorderPaletteSlots(edited.slots, "4", "1");
    assert.equal(moved.changed, true);
    assert.equal(moved.slots[0].num, "1");
    assert.equal(moved.slots[0].name, cc.DEFAULT_SLOTS[3].name);
    assert.equal(moved.slots[1].num, "2");
    assert.equal(moved.slots[1].name, "Core Claim");

    // Drag parked slot 9 back onto slot 2 position with forceEnable -> re-enables and inserts cleanly
    const draggedBack = cc.reorderPaletteSlots(moved.slots, "9", "2", { forceEnable: true });
    assert.equal(draggedBack.changed, true);
    assert.equal(draggedBack.slots[1].enabled, true);
    assert.equal(draggedBack.slots.filter((s) => s.enabled !== false).length, 6);
  });

  it("renders valid pure-vector Bento SVG page headers & guide schematics for all 7 tabs with zero NaN and zero flowers", () => {
    const tabIds = ["objectives", "packs", "palettes", "share", "cockpit", "assets", "notebooklm"];
    for (const tabId of tabIds) {
      assert.ok(cc.COMMAND_CENTER_TAB_GUIDES[tabId], `Missing guide metadata for ${tabId}`);
      for (const theme of ["dark", "light"]) {
        for (const variant of ["banner", "guide"]) {
          const svg = cc.renderTabBentoBannerSVG(tabId, { theme, variant });
          assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"), `Invalid SVG wrapper for ${tabId}/${theme}/${variant}`);
          assert.ok(!svg.includes("NaN"), `Found NaN in ${tabId}/${theme}/${variant}`);
          assert.ok(!svg.includes("\u{1F338}"), `Found flower emoji in ${tabId}/${theme}/${variant}`);
        }
      }
    }
    assert.ok(
      cc.COMMAND_CENTER_TAB_GUIDES.notebooklm.summary.includes("8 live context-aware"),
      "NotebookLM guide summary matches the 8 live prompt templates"
    );
  });

  it("renders Executive One-Pager 9-Color Coding Balance labels up to 29 chars without premature truncation", () => {
    const slots = cc.DEFAULT_SLOTS.map((s, i) =>
      Object.assign({}, s, {
        name: i === 1 ? "Confounds & Moderators" : i === 2 ? "Nulls & Replication Risk" : s.name,
        count: i + 1,
        sharePct: 11,
      })
    );
    const { svg } = cc.renderAnalyticsChartSVG(
      "executive_one_pager",
      {
        scopeName: "Test",
        totalPapers: 5,
        totalPassages: 45,
        totalSlotCoded: 45,
        slotDistribution: slots,
      },
      { taxonomy: { slots }, theme: "dark" }
    );
    assert.ok(svg.includes("2. Confounds &amp; Moderators"), "Full Slot 2 name preserved");
    assert.ok(svg.includes("3. Nulls &amp; Replication Risk"), "Full Slot 3 name preserved");
  });

  it("v1.22.0 strips VS/citekey noise into clean Study Names, extracts publishedYear, groups by citekey & bundles extended Share Kits", () => {
    const a1 = cc.classifyResearchAsset({
      id: "_Visual_Summaries/VS — Vance 2023 (vanceSyntheticCorpus2023).excalidraw.md",
      path: "_Visual_Summaries/VS — Vance 2023 (vanceSyntheticCorpus2023).excalidraw.md",
      fileName: "VS — Vance 2023 (vanceSyntheticCorpus2023).excalidraw.md",
      ext: ".excalidraw.md",
      frontmatter: { citekey: "vanceSyntheticCorpus2023", short_cite: "Vance (2023)", year: "2023" },
      mtime: Date.parse("2026-12-10T12:00:00Z"),
      sizeBytes: 32000,
    });
    const a2 = cc.classifyResearchAsset({
      id: "_Triage_Reports/Vance 2023 AI Taxonomy Summary.md",
      path: "_Triage_Reports/Vance 2023 AI Taxonomy Summary.md",
      fileName: "Vance 2023 AI Taxonomy Summary.md",
      ext: ".md",
      parentTitle: "Vance (2023) — Synthetic Corpus Study",
      frontmatter: { citekey: "vanceSyntheticCorpus2023", year: "2023" },
      mtime: Date.parse("2026-12-15T12:00:00Z"),
      sizeBytes: 12000,
    });
    const a3 = cc.classifyResearchAsset({
      id: "_Visual_Summaries/VS — Alvarez 2024 (alvarezGuideResearchers2024).excalidraw.md",
      path: "_Visual_Summaries/VS — Alvarez 2024 (alvarezGuideResearchers2024).excalidraw.md",
      fileName: "VS — Alvarez 2024 (alvarezGuideResearchers2024).excalidraw.md",
      ext: ".excalidraw.md",
      frontmatter: { citekey: "alvarezGuideResearchers2024", short_cite: "Alvarez (2024)", year: "2024" },
      mtime: Date.parse("2026-12-17T12:00:00Z"),
      sizeBytes: 34000,
    });

    assert.equal(a1.publishedYear, "2023");
    assert.equal(a3.publishedYear, "2024");
    assert.ok(!a1.scopeName.startsWith("VS"), `scopeName should not start with VS: ${a1.scopeName}`);
    assert.ok(!a3.scopeName.includes("alvarezGuide"), `scopeName should strip citekey parens: ${a3.scopeName}`);

    const runsByName = cc.groupAssetsByStudyRun([a3, a1, a2], { sortBy: "name" });
    assert.equal(runsByName.length, 2, "Sibling assets sharing a citekey must group into 1 Study Run");
    assert.equal(runsByName[0].scopeName, "Alvarez 2024");
    assert.equal(runsByName[1].scopeName, "Vance (2023) — Synthetic Corpus Study");
    assert.equal(runsByName[1].assetCount, 2);
    assert.equal(runsByName[1].publishedYear, "2023");
    assert.equal(runsByName[0].publishedYear, "2024");

    const runsByPub = cc.groupAssetsByStudyRun([a1, a2, a3], { sortBy: "published_newest" });
    assert.equal(runsByPub[0].publishedYear, "2024");
    assert.equal(runsByPub[1].publishedYear, "2023");

    // Extended Colleague Share Kit bundling packs + NotebookLM prompts + research assets
    const basePack = cc.normalizeStudyPack({
      name: "Pilot Study",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "o1", name: "Obj 1", objective: "Test goal" }],
    });
    const extraPack = cc.normalizeStudyPack({
      name: "Secondary Pack",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "o2", name: "Obj 2", objective: "Second goal" }],
    });
    const kit = cc.buildColleagueShareBundle(basePack, {
      triageCore,
      dateISO: "2026-12-18",
      extraPacks: [extraPack],
      notebookLMPrompts: [{ id: "audio_debate", label: "Audio Debate", text: "Prompt body here" }],
      extraAssets: [{ fileName: "Summary.md", textContent: "Findings from obsidian://open?vault=MySecretVault&file=note" }],
      vaultName: "MySecretVault",
    });
    assert.equal(kit.includedCounts.studyPacks, 1);
    assert.equal(kit.includedCounts.notebookLMPrompts, 1);
    assert.equal(kit.includedCounts.researchAssets, 1);
    assert.ok(kit.files.some((f) => f.startsWith("Study_Packs/")));
    assert.ok(kit.files.some((f) => f.startsWith("NotebookLM_Prompts/")));
    assert.ok(kit.files.some((f) => f.startsWith("Research_Assets/")));
  });

  it("v1.23.0 Share Kit Recipes preserve staged assets and switch exact deliverable presets", () => {
    assert.equal(cc.SHARE_KIT_RECIPES.length, 4);
    const ids = cc.SHARE_KIT_RECIPES.map((r) => r.id);
    assert.deepEqual(ids, ["advisor_update", "co_coder_irr", "peer_review_supplement", "custom_bundle"]);

    let cart = cc.createDefaultShareKitCart({ stagedAssetIds: ["a1", "a2"] });
    cart = cc.applyShareKitRecipe(cart, "advisor_update");
    assert.equal(cart.activeRecipe, "advisor_update");
    assert.deepEqual(cart.stagedAssetIds, ["a1", "a2"]);
    assert.equal(cart.ingredients.includeObjectives, true);
    assert.equal(cart.ingredients.includeOledBrief, true);
    assert.equal(cart.ingredients.includeExecutivePoster, true);
    assert.equal(cart.ingredients.includeQdc, false);

    cart = cc.applyShareKitRecipe(cart, "co_coder_irr");
    assert.equal(cart.activeRecipe, "co_coder_irr");
    assert.deepEqual(cart.stagedAssetIds, ["a1", "a2"]);
    assert.equal(cart.ingredients.includeQdc, true);
    assert.equal(cart.ingredients.includeJson, true);
    assert.equal(cart.ingredients.includeHtml, true);
    assert.equal(cart.ingredients.includeOledBrief, false);

    cart = cc.applyShareKitRecipe(cart, "peer_review_supplement");
    assert.equal(cart.activeRecipe, "peer_review_supplement");
    assert.deepEqual(cart.stagedAssetIds, ["a1", "a2"]);
    assert.equal(cart.ingredients.includeQdc, true);
    assert.equal(cart.ingredients.includeMethodsBoilerplate, true);
    assert.equal(cart.ingredients.includePrismaFunnel, true);
    assert.equal(cart.ingredients.includeExecutivePoster, true);
    assert.equal(cart.ingredients.includeNlmPrompts, true);
    assert.equal(cart.ingredients.includeAssets, false);

    // Custom Bundle preserves whatever toggles the user had set
    cart = cc.applyShareKitRecipe(cart, "custom_bundle");
    assert.equal(cart.activeRecipe, "custom_bundle");
    assert.equal(cart.ingredients.includeMethodsBoilerplate, true);
    assert.deepEqual(cart.stagedAssetIds, ["a1", "a2"]);
  });

  it("v1.23.0 builds accurate structured 5-folder .zip tree preview, round-trips cleanly & counts study packs accurately", () => {
    const basePack = cc.normalizeStudyPack({
      name: "Vance Urban Synthesis",
      version: "1.2",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "obj1", name: "Institutional Trust", objective: "Compare trust mechanisms." }],
    });
    const extraPack = cc.normalizeStudyPack({
      name: "Alvarez Field Pack",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "obj2", name: "Field Ethics", objective: "Examine reciprocity." }],
    });

    const preview = cc.buildShareKitZipPreviewTree(basePack, {
      dateISO: "2026-12-19",
      includeObjectives: true,
      includeQdc: true,
      includeHtml: true,
      includeJson: true,
      includeMethodsBoilerplate: true,
      extraPacks: [extraPack],
      includeNlmPrompts: true,
      selectedAssets: [{ id: "s1", fileName: "Vance (2024) Summary.md", sizeBytes: 4096 }],
      includeExecutivePoster: true,
      includeOledBrief: true,
      includePrismaFunnel: true,
    });
    assert.equal(preview.rootFile, "00_Contents.md");
    assert.deepEqual(preview.folders.map((f) => f.path), [
      "/01_Codebook/",
      "/02_Objectives/",
      "/03_Prompts/",
      "/04_Triaged_Studies/",
      "/05_Analytics/",
      "/06_Study_Chronicle/",
    ]);
    assert.ok(preview.allPaths.includes("01_Codebook/Methods_Coding_Protocol.md"));
    assert.ok(preview.allPaths.includes("02_Objectives/Institutional Trust.md"));
    assert.ok(preview.allPaths.includes("02_Objectives/Study_Packs/Alvarez Field Pack.md"));
    assert.equal(preview.folders.find((f) => f.id === "prompts").files.length, 8);
    assert.ok(preview.allPaths.includes("04_Triaged_Studies/Vance (2024) Summary.md"));
    assert.equal(preview.folders.find((f) => f.id === "analytics").files.length, 3);

    // Structured ZIP bundle matches tree paths 1-for-1 and round-trips into Diff engine
    const prompts = cc.NOTEBOOKLM_TEMPLATES.map((t) => ({ id: t.id, label: t.label, text: "Grounded prompt body." }));
    const analyticsFiles = [
      { fileName: "Executive_Poster_2026-12-19.pdf", bytes: new Uint8Array([37, 80, 68, 70]) },
      { fileName: "OLED_Progress_Brief_2026-12-19.html", textContent: "<html><body>Brief</body></html>" },
      { fileName: "PRISMA_Funnel_2026-12-19.svg", textContent: "<svg></svg>" },
    ];
    const structuredKit = cc.buildColleagueShareBundle(basePack, {
      triageCore,
      dateISO: "2026-12-19",
      structuredLayout: true,
      includeQdc: true,
      includeHtml: true,
      includeJson: true,
      includeObjectives: true,
      includeMethodsBoilerplate: true,
      extraPacks: [extraPack],
      notebookLMPrompts: prompts,
      extraAssets: [{ fileName: "Vance (2024) Summary.md", textContent: "Test summary from MyTestVault" }],
      analyticsFiles,
      vaultName: "MyTestVault",
    });
    assert.equal(structuredKit.structuredLayout, true);
    assert.deepEqual(structuredKit.files, preview.allPaths);
    const parsedBack = cc.parseColleagueImportPayload(structuredKit.zipBytes, { triageCore });
    assert.equal(parsedBack.format, "colleague-zip-kit");
    assert.equal(parsedBack.palette.length, 9);
    assert.equal(parsedBack.objectives[0].name, "Institutional Trust");

    // Accurate study pack counts (0 saved + 5 built-in = 5 total; 2 saved + 5 built-in = 7 total)
    const builtins = triageCore.BUILTIN_DISCIPLINE_PACKS || [];
    const sumZero = cc.summarizeAvailableStudyPacks({ savedPacks: [], builtinPacks: builtins });
    assert.equal(sumZero.userCount, 0);
    assert.equal(sumZero.builtinCount, builtins.length);
    assert.equal(sumZero.totalCount, builtins.length);

    const sumTwo = cc.summarizeAvailableStudyPacks({
      savedPacks: [basePack, extraPack],
      builtinPacks: builtins,
      activeStudyPackId: basePack.id,
    });
    assert.equal(sumTwo.userCount, 2);
    assert.equal(sumTwo.totalCount, builtins.length + 2);
    assert.equal(sumTwo.activePack.id, basePack.id);
  });

  it("v1.23.0 computes VB/REP/NLM/CON coverage chips, cart counts & Select Latest Only cleanly", () => {
    const aVB = cc.classifyResearchAsset({
      id: "v1",
      fileName: "VS — Vance 2024 (vance2024).excalidraw.md",
      ext: ".excalidraw.md",
      frontmatter: { citekey: "vance2024", year: "2024" },
      sizeBytes: 2048,
      mtime: Date.parse("2026-12-10T10:00:00Z"),
    });
    const aRepOld = cc.classifyResearchAsset({
      id: "r1",
      fileName: "Vance 2024 AI Taxonomy Summary.md",
      ext: ".md",
      frontmatter: { citekey: "vance2024", year: "2024" },
      sizeBytes: 1024,
      mtime: Date.parse("2026-12-09T10:00:00Z"),
      isSuperseded: true,
    });
    const aRepNew = cc.classifyResearchAsset({
      id: "r2",
      fileName: "Vance 2024 AI Taxonomy Summary.md",
      ext: ".md",
      frontmatter: { citekey: "vance2024", year: "2024" },
      sizeBytes: 1536,
      mtime: Date.parse("2026-12-11T10:00:00Z"),
    });
    const aNlm = cc.classifyResearchAsset({
      id: "n1",
      fileName: "NotebookLM Synthesis — Alvarez (2025).md",
      ext: ".md",
      frontmatter: { citekey: "alvarez2025", year: "2025" },
      sizeBytes: 512,
      mtime: Date.parse("2026-12-12T10:00:00Z"),
    });
    const aArch = cc.classifyResearchAsset({
      id: "x1",
      path: "_Triage_Reports/_Archive/Old.md",
      fileName: "Old.md",
      ext: ".md",
      sizeBytes: 300,
      isArchived: true,
    });

    const runs = cc.groupAssetsByStudyRun([aVB, aRepOld, aRepNew, aNlm], { sortBy: "name" });
    const vanceRun = runs.find((r) => r.citekey === "vance2024");
    const alvarezRun = runs.find((r) => r.citekey === "alvarez2025");
    assert.equal(vanceRun.coverage.VB.present, true);
    assert.equal(vanceRun.coverage.REP.present, true);
    assert.equal(vanceRun.coverage.REP.count, 2);
    assert.equal(vanceRun.coverage.REP.currentCount, 1);
    assert.equal(vanceRun.coverage.NLM.present, false);
    assert.equal(vanceRun.coverage.CON.present, false);
    assert.equal(vanceRun.coverage.presentCount, 2);
    assert.equal(vanceRun.coverage.coveragePct, 50);
    assert.equal(alvarezRun.coverage.NLM.present, true);
    assert.equal(alvarezRun.coverage.VB.present, false);

    // Select Latest Only excludes superseded & archived
    const latest = cc.selectLatestOnlyAssets([aVB, aRepOld, aRepNew, aNlm, aArch]);
    assert.deepEqual(latest.ids, ["v1", "r2", "n1"]);
    assert.equal(latest.count, 3);
    assert.equal(latest.totalSizeBytes, 2048 + 1536 + 512);

    // Cart staging / unstaging / counting
    let cart = cc.createDefaultShareKitCart();
    cart = cc.stageAssetsInCart(cart, ["v1", "r2", "v1"]);
    assert.deepEqual(cart.stagedAssetIds, ["v1", "r2"]);
    const counts1 = cc.countShareKitCartItems(cart, { assets: [aVB, aRepNew, aNlm] });
    assert.equal(counts1.stagedAssetsCount, 2);
    assert.equal(counts1.stagedIngredientsCount, 3); // qdc + html + json by default
    assert.equal(counts1.totalStagedCount, 5);
    assert.equal(counts1.stagedAssetsBytes, 2048 + 1536);

    cart = cc.unstageAssetsFromCart(cart, ["v1"]);
    assert.deepEqual(cart.stagedAssetIds, ["r2"]);
  });

  it("v1.23.0 renders valid distinct pure-vector Bento SVG banners & guides for all 9 tabs (dark & light, zero NaN, zero flowers)", () => {
    const tabIds = ["objectives", "chronicle", "packs", "palettes", "share", "cockpit", "assets", "analytics", "notebooklm"];
    for (const tabId of tabIds) {
      assert.ok(cc.COMMAND_CENTER_TAB_GUIDES[tabId], `Missing guide metadata for ${tabId}`);
      for (const theme of ["dark", "light"]) {
        for (const variant of ["banner", "guide"]) {
          const svg = cc.renderTabBentoBannerSVG(tabId, { theme, variant });
          assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"), `Invalid SVG wrapper for ${tabId}/${theme}/${variant}`);
          assert.ok(!svg.includes("NaN"), `Found NaN in ${tabId}/${theme}/${variant}`);
          assert.ok(!svg.includes("\u{1F338}"), `Found flower emoji in ${tabId}/${theme}/${variant}`);
        }
      }
    }
    const assetsSvg = cc.renderTabBentoBannerSVG("assets", { theme: "dark", variant: "banner" });
    const analyticsSvg = cc.renderTabBentoBannerSVG("analytics", { theme: "dark", variant: "banner" });
    assert.notEqual(assetsSvg, analyticsSvg, "Research Assets and Analytics & Posters banners must be visually distinct");
  });

  it("v1.24.0 exports COMMAND_CENTER_TAB_ORDER as the 8 domain tabs in workflow progression order (Package & Share promoted to global CTA)", () => {
    assert.deepEqual(cc.COMMAND_CENTER_TAB_ORDER, [
      "cockpit",
      "palettes",
      "objectives",
      "packs",
      "assets",
      "notebooklm",
      "analytics",
      "chronicle",
    ]);
    const studioSpec = cc.getStudioGuideSpec ? cc.getStudioGuideSpec("command-center") : null;
    if (studioSpec && Array.isArray(studioSpec.tabs)) {
      assert.ok(studioSpec.tabs.some((t) => t.id === "share"), "Studio Guide still includes Package & Share guide tab");
    }
  });

  it("v1.33.1 integrates Study Chronicle & per-level L0-L5 slices into Share Kit Cart, /06_Study_Chronicle/ ZIP & Asset classifier", () => {
    const basePack = cc.normalizeStudyPack({
      name: "Chronicle Share Test",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "obj1", name: "Authenticity", objective: "Evaluate provenance." }],
    });
    let cart = cc.createDefaultShareKitCart();
    assert.equal(cart.ingredients.includeStudyChronicle, false);
    assert.equal(cart.ingredients.includeChronicleSlices, false);
    assert.deepEqual(cart.chronicleSliceLevels, []);

    cart = cc.toggleChronicleSliceInCart(cart, "L2");
    cart = cc.toggleChronicleSliceInCart(cart, "L4");
    assert.deepEqual(cart.chronicleSliceLevels, ["L2", "L4"]);
    const countsWithSlices = cc.countShareKitCartItems(cart, { assets: [] });
    assert.equal(countsWithSlices.stagedChronicleSlicesCount, 2);
    assert.equal(countsWithSlices.stagedIngredientsCount, 5); // qdc + html + json + L2 + L4

    cart = cc.toggleChronicleSliceInCart(cart, "L2");
    assert.deepEqual(cart.chronicleSliceLevels, ["L4"]);

    cart = cc.applyShareKitRecipe(cart, "advisor_update");
    assert.equal(cart.ingredients.includeStudyChronicle, true);
    assert.equal(cart.ingredients.includeChronicleSlices, false);

    cart = cc.applyShareKitRecipe(cart, "peer_review_supplement");
    assert.equal(cart.ingredients.includeStudyChronicle, true);
    assert.equal(cart.ingredients.includeChronicleSlices, true);

    const chronicleFiles = [
      { fileName: "NFT Authenticity - Study Chronicle.md", textContent: "# Chronicle\nVault: obsidian://open?vault=SecretVault&file=a" },
      { fileName: "NFT_Authenticity_Executive_Funnel_2026-12-24.svg", textContent: "<svg></svg>" },
      { fileName: "NFT Authenticity L2.md", subFolder: "Stage_Slices", textContent: "# L2 Slice" },
    ];
    const preview = cc.buildShareKitZipPreviewTree(basePack, {
      dateISO: "2026-12-24",
      includeStudyChronicle: true,
      includeChronicleSlices: true,
      chronicleFiles,
    });
    const chronFolder = preview.folders.find((f) => f.id === "chronicle");
    assert.ok(chronFolder);
    assert.equal(chronFolder.path, "/06_Study_Chronicle/");
    assert.equal(chronFolder.files.length, 3);
    assert.ok(preview.allPaths.includes("06_Study_Chronicle/NFT Authenticity - Study Chronicle.md"));
    assert.ok(preview.allPaths.includes("06_Study_Chronicle/Stage_Slices/NFT Authenticity L2.md"));

    const kit = cc.buildColleagueShareBundle(basePack, {
      triageCore,
      dateISO: "2026-12-24",
      structuredLayout: true,
      chronicleFiles,
      vaultName: "SecretVault",
    });
    assert.equal(kit.includedCounts.chronicleFiles, 3);
    assert.ok(kit.files.includes("06_Study_Chronicle/NFT Authenticity - Study Chronicle.md"));
    assert.ok(kit.files.includes("06_Study_Chronicle/Stage_Slices/NFT Authenticity L2.md"));

    // Verify Study Chronicle overall + L0 + L2 slices classify cleanly without false superseding
    const cOverall = cc.classifyResearchAsset({
      id: "sc0",
      path: "_Study_Chronicles/NFT Authenticity - Study Chronicle.md",
      frontmatter: { aa_chronicle_schema: "aa-study-chronicle-v1", study_name: "NFT Authenticity" },
      sizeBytes: 5000,
      mtime: 1000,
    });
    const cL0 = cc.classifyResearchAsset({
      id: "sc1",
      path: "_Study_Chronicles/NFT Authenticity L0.md",
      frontmatter: { aa_chronicle_schema: "aa-study-chronicle-v1", aa_chronicle_level: "L0", study_name: "NFT Authenticity" },
      sizeBytes: 2100,
      mtime: 2000,
    });
    const cL2 = cc.classifyResearchAsset({
      id: "sc2",
      path: "_Study_Chronicles/NFT Authenticity L2.md",
      frontmatter: { aa_chronicle_schema: "aa-study-chronicle-v1", aa_chronicle_level: "L2", study_name: "NFT Authenticity" },
      sizeBytes: 3400,
      mtime: 3000,
    });
    assert.equal(cOverall.category, "study_chronicle");
    assert.equal(cL0.category, "study_chronicle");
    assert.equal(cL2.category, "study_chronicle");
    assert.notEqual(cL0.subtypeKey, cL2.subtypeKey);
    const sup = cc.detectSupersededAssets([cOverall, cL0, cL2]);
    assert.equal(sup.filter((a) => a.isSuperseded).length, 0, "Distinct L0/L2/Overall Study Chronicle files must never falsely supersede each other");

    // Verify Qualitative Studio (_QDA_Exports/) & Evidence Loom (_Manuscripts/) classify cleanly without false superseding
    const qQdpx = cc.classifyResearchAsset({ id: "q1", path: "_QDA_Exports/Dev-2026-12-24.qdpx", sizeBytes: 18000, mtime: 1000 });
    const qQdc = cc.classifyResearchAsset({ id: "q2", path: "_QDA_Exports/codebook-2026-12-24.qdc", sizeBytes: 2400, mtime: 2000 });
    const qTri = cc.classifyResearchAsset({ id: "q3", path: "_QDA_Exports/Triangulation/Triangulation-authenticity.md", sizeBytes: 3100, mtime: 3000 });
    assert.equal(qQdpx.category, "refi_qda");
    assert.equal(qQdc.category, "refi_qda");
    assert.equal(qTri.category, "refi_qda");
    assert.equal(cc.detectSupersededAssets([qQdpx, qQdc, qTri]).filter((a) => a.isSuperseded).length, 0);

    const mDocx = cc.classifyResearchAsset({ id: "m1", path: "_Manuscripts/Chapter-2-Synthesis.docx", sizeBytes: 44000, mtime: 1000 });
    const mTex = cc.classifyResearchAsset({ id: "m2", path: "_Manuscripts/Chapter-2-Synthesis.tex", sizeBytes: 12000, mtime: 2000 });
    const mBib = cc.classifyResearchAsset({ id: "m3", path: "_Manuscripts/references.bib", sizeBytes: 5000, mtime: 3000 });
    const mReb = cc.classifyResearchAsset({ id: "m4", path: "_Manuscripts/Chapter-2-Synthesis-response-to-reviewers.docx", sizeBytes: 28000, mtime: 4000 });
    assert.equal(mDocx.category, "manuscript");
    assert.equal(mTex.category, "manuscript");
    assert.equal(mBib.category, "manuscript");
    assert.equal(mReb.category, "manuscript");
    assert.equal(cc.detectSupersededAssets([mDocx, mTex, mBib, mReb]).filter((a) => a.isSuperseded).length, 0);

    // Verify graceful wrong-file diagnostics in parseColleagueImportPayload
    assert.throws(
      () => cc.parseColleagueImportPayload("---\naa_chronicle_schema: \"aa-study-chronicle-v1\"\n---\n# My Study", { triageCore }),
      (err) => err && err.code === "WRONG_FILE_STUDY_CHRONICLE" && /Study Chronicle/i.test(err.message)
    );
    assert.throws(
      () => cc.parseColleagueImportPayload("# Regular Reading Notes\nJust prose with no palette or objectives.", { triageCore }),
      /No palette slots or Research Objectives/i
    );
    assert.throws(
      () => cc.parseColleagueImportPayload(new Uint8Array([0x25, 0x50, 0x44, 0x46]), { triageCore }),
      /not a valid \.zip or \.qdpx archive/i
    );
    const fakeDocx = triageCore.buildZipBytes([
      { name: "word/document.xml", data: new TextEncoder().encode("<w:document/>") },
    ]);
    assert.throws(
      () => cc.parseColleagueImportPayload(fakeDocx, { triageCore }),
      /Word \(\.docx\) manuscript/i
    );
  });

  it("v1.24.0 formatCompactAssetDate converts ISO dates cleanly and handles edge cases", () => {
    assert.equal(cc.formatCompactAssetDate("2026-12-14"), "12-14-26");
    assert.equal(cc.formatCompactAssetDate("2026-01-05T09:30:00Z"), "01-05-26");
    assert.equal(cc.formatCompactAssetDate(""), "—");
    assert.equal(cc.formatCompactAssetDate(null), "—");
    assert.equal(cc.formatCompactAssetDate(undefined), "—");
    assert.equal(cc.formatCompactAssetDate("12-14-26"), "12-14-26");
    assert.equal(cc.formatCompactAssetDate("2026"), "2026");
  });

  it("v1.24.0 computeSnapshotRollbackDiff, safety restore & delete handle all diff classes accurately", () => {
    const baseSlots = cc.DEFAULT_SLOTS.map((s) => Object.assign({ enabled: true }, s));
    const snapSlots = baseSlots.map((s) =>
      s.num === "2"
        ? Object.assign({}, s, { hex: "#123456", name: "Ethics Alt", enabled: false })
        : s.num === "5"
        ? Object.assign({}, s, { label: "Updated framework terms" })
        : s
    );

    const objStay = { id: "o_stay", name: "Unchanged Lens", color: "#FFD400", objective: "Same text", enabled: true, enabledInBatch: true, enabledInPreview: true, enabledInConstellation: true };
    const objArmCur = { id: "o_arm", name: "Arming Lens", color: "#38BDF8", objective: "Same goal", enabled: true, enabledInBatch: true, enabledInPreview: true, enabledInConstellation: true };
    const objArmSnap = { id: "o_arm", name: "Arming Lens", color: "#38BDF8", objective: "Same goal", enabled: true, enabledInBatch: false, enabledInPreview: true, enabledInConstellation: true };
    const objModCur = { id: "o_mod", name: "Policy Lens", color: "#5FB236", objective: "Original inquiry", enabled: true, enabledInBatch: true, enabledInPreview: true, enabledInConstellation: true };
    const objModSnap = { id: "o_mod", name: "Policy Lens v2", color: "#5FB236", objective: "Expanded inquiry", lensEntries: [{ name: "Trust", description: "Checks" }], enabled: true, enabledInBatch: true, enabledInPreview: true, enabledInConstellation: true };
    const objRemovedCur = { id: "o_rem", name: "Current-Only Lens", color: "#FF6666", objective: "Extra current lens", enabled: true, enabledInBatch: true, enabledInPreview: true, enabledInConstellation: true };
    const objAddedSnap = { id: "o_add", name: "Snapshot-Only Lens", color: "#E56EEE", objective: "Restored lens", enabled: true, enabledInBatch: true, enabledInPreview: true, enabledInConstellation: true };

    const currentState = {
      palette: baseSlots,
      objectives: [objStay, objArmCur, objModCur, objRemovedCur],
      batchDefaults: { layout: "bento", theme: "dark" },
      activeStudyPackId: "pack_current",
    };

    const packs = [
      { id: "pack_current", name: "Vance Urban Pack" },
      { id: "pack_prev", name: "Alvarez Field Pack" },
    ];

    // Unchanged state returns zero diffs
    const sameSnap = cc.createWorkspaceSnapshot(currentState, { id: "snap_same", label: "Identical", nowISO: "2026-12-19T12:00:00.000Z" });
    const sameDiff = cc.computeSnapshotRollbackDiff(currentState, sameSnap, { packs });
    assert.equal(sameDiff.hasAnyChange, false);
    assert.equal(sameDiff.paletteSlotsChanged.length, 0);
    assert.equal(sameDiff.objectivesAdded.length, 0);
    assert.equal(sameDiff.objectivesRemoved.length, 0);
    assert.equal(sameDiff.objectivesChanged.length, 0);
    assert.equal(sameDiff.packChanged, false);
    assert.match(sameDiff.summaryLine, /No differences/i);

    // Rich diff detects added, removed, arming, modified, palette slots & pack change
    const targetSnap = cc.createWorkspaceSnapshot(
      {
        palette: snapSlots,
        objectives: [objStay, objArmSnap, objModSnap, objAddedSnap],
        batchDefaults: { layout: "bento", theme: "dark" },
        activeStudyPackId: "pack_prev",
      },
      { id: "snap_prev", label: "Before Vance Install", nowISO: "2026-12-19T10:00:00.000Z" }
    );
    const richDiff = cc.computeSnapshotRollbackDiff(currentState, targetSnap, { packs });
    assert.equal(richDiff.hasAnyChange, true);
    assert.equal(richDiff.packChanged, true);
    assert.equal(richDiff.activePackBeforeName, "Vance Urban Pack");
    assert.equal(richDiff.activePackAfterName, "Alvarez Field Pack");
    assert.equal(richDiff.paletteSlotsChanged.length, 2);
    assert.deepEqual(richDiff.paletteSlotsChanged.map((c) => c.num), ["2", "5"]);
    assert.equal(richDiff.paletteSlotsChanged[0].hexChanged, true);
    assert.equal(richDiff.paletteSlotsChanged[0].nameChanged, true);
    assert.equal(richDiff.paletteSlotsChanged[0].enabledChanged, true);
    assert.equal(richDiff.paletteSlotsChanged[1].labelChanged, true);
    assert.equal(richDiff.objectivesAdded.length, 1);
    assert.equal(richDiff.objectivesAdded[0].id, "o_add");
    assert.equal(richDiff.objectivesRemoved.length, 1);
    assert.equal(richDiff.objectivesRemoved[0].id, "o_rem");
    assert.equal(richDiff.objectivesChanged.length, 2);
    const armDiff = richDiff.objectivesChanged.find((o) => o.id === "o_arm");
    const modDiff = richDiff.objectivesChanged.find((o) => o.id === "o_mod");
    assert.equal(armDiff.kind, "arming");
    assert.equal(modDiff.kind, "modified");
    assert.equal(richDiff.objectivesUnchanged.length, 1);
    assert.equal(richDiff.objectivesUnchanged[0].id, "o_stay");
    assert.ok(richDiff.summaryLine.includes("2 palette slots"));
    assert.ok(richDiff.summaryLine.includes("+1 obj added"));
    assert.ok(richDiff.summaryLine.includes("1 obj removed"));
    assert.ok(!richDiff.summaryLine.includes("-1 obj removed"));
    assert.ok(richDiff.summaryLine.includes("pack changed"));

    // restoreWorkspaceSnapshotWithSafety preserves pre-restore state with distinct id
    const restored = cc.restoreWorkspaceSnapshotWithSafety(currentState, [targetSnap], targetSnap.id, {
      nowISO: "2026-12-19T10:00:00.000Z",
    });
    assert.equal(restored.activeStudyPackId, "pack_prev");
    assert.equal(restored.snapshots.length, 2);
    assert.ok(restored.safetySnapshot.label.startsWith("Before restore:"));
    assert.notEqual(restored.safetySnapshot.id, targetSnap.id);
    assert.equal(restored.safetySnapshot.activeStudyPackId, "pack_current");

    // deleteWorkspaceSnapshot removes only targeted snapshot
    const deleted = cc.deleteWorkspaceSnapshot(restored.snapshots, targetSnap.id);
    assert.equal(deleted.removed.id, targetSnap.id);
    assert.equal(deleted.snapshots.length, 1);
    assert.equal(deleted.snapshots[0].id, restored.safetySnapshot.id);
  });

  it("Handyman V2 Bento SVG, repair vs cleanup tiering, dry-run previews, and safe group URI checks", () => {
    // 1. Handyman Bento SVG renders cleanly in dark/light and banner/guide variants
    assert.ok(cc.COMMAND_CENTER_TAB_GUIDES.handyman);
    const darkSvg = cc.renderTabBentoBannerSVG("handyman", { theme: "dark", variant: "banner" });
    const lightSvg = cc.renderTabBentoBannerSVG("handyman", { theme: "light", variant: "banner" });
    const guideSvg = cc.renderTabBentoBannerSVG("handyman", { theme: "dark", variant: "guide" });
    assert.ok(darkSvg.startsWith("<svg") && darkSvg.includes("#f59e0b") && darkSvg.includes("#34d399"));
    assert.ok(lightSvg.startsWith("<svg") && lightSvg.includes("#f8fafc"));
    assert.ok(guideSvg.includes("Dry-Run"));

    // 2. Mixed Personal + Group links in a regular (non-Group-scoped) note MUST NOT flag personal links
    const mixedNote = {
      id: "notes/research-questions.md",
      path: "notes/research-questions.md",
      title: "Research Questions",
      content: "See [A](zotero://open-pdf/groups/4488267/items/ABCD1234) and [B](zotero://open-pdf/library/items/EFGH5678).",
      isGroup: false,
      groupId: "",
    };
    // Group-scoped note with personal link + loopback SHOULD flag and provide dry-run preview
    const groupNote = {
      id: "notes/group-paper.md",
      path: "notes/group-paper.md",
      title: "Group Paper",
      content: "Link zotero://open-pdf/library/items/ZZZZ9999 and http://127.0.0.1:23119/api",
      isGroup: true,
      groupId: "4488267",
    };
    const audit = cc.runSuiteDiagnosticAudit({
      notes: [mixedNote, groupNote],
      assets: [
        { id: "vb_hand", path: "VisualBooks/Edited.excalidraw.md", title: "Edited VB", isHandEdited: true, sizeBytes: 4096 },
        { id: "dup_old", path: "Reports/DupOld.pdf", title: "", fileName: "", isSuiteAsset: true, normalizedScope: "urban_heat", category: "visual_book", subtypeKey: "pdf", mtime: 1000, sizeBytes: 102400 },
        { id: "dup_new", path: "Reports/DupNew.pdf", title: "DupNew.pdf", isSuiteAsset: true, normalizedScope: "urban_heat", category: "visual_book", subtypeKey: "pdf", mtime: 2000, sizeBytes: 104000 },
      ],
      driftedObjectives: [{ id: "obj_1", name: "Climate Equity", filePath: "_Research_Objectives/Climate.md", missingFile: true }],
      scanMeta: { scannedNotesCount: 2, totalNotesCount: 2, truncated: false },
    });

    // Only groupNote flagged for broken_zotero_uri, never mixedNote!
    assert.equal(audit.byCategory.broken_zotero_uri.length, 1);
    assert.equal(audit.byCategory.broken_zotero_uri[0].targetLabel, "Group Paper");
    assert.equal(audit.byCategory.broken_zotero_uri[0].preview.fixableCount, 2);
    assert.equal(audit.byCategory.broken_zotero_uri[0].preview.samples.length, 2);

    // Hand-edited Visual Book goes to protected_edited_visual (info tier), not stale_visual_book_hash
    assert.equal(audit.byCategory.protected_edited_visual.length, 1);
    assert.equal(audit.byCategory.stale_visual_book_hash.length, 0);

    // Superseded duplicate gets non-blank fallback targetLabel ("DupOld.pdf") and cleanup tier
    assert.equal(audit.byCategory.superseded_clutter.length, 1);
    assert.equal(audit.byCategory.superseded_clutter[0].targetLabel, "DupOld.pdf");
    assert.equal(audit.cleanupCount, 1);
    assert.equal(audit.infoCount, 1);
    assert.equal(audit.repairCount, 2); // 1 broken_zotero_uri + 1 objective_drift
    assert.equal(audit.plumbAndSquare, false);

    // Passive header pill badge reflects repairs vs cleanup vs ok
    const pillWarn = cc.computeHandymanPassiveBadge({ audit });
    assert.equal(pillWarn.tone, "warn");
    assert.ok(pillWarn.label.includes("(2)"));

    const cleanOnlyAudit = cc.runSuiteDiagnosticAudit({
      assets: [
        { id: "dup_old", path: "Reports/DupOld.pdf", fileName: "DupOld.pdf", isSuiteAsset: true, normalizedScope: "urban_heat", category: "visual_book", subtypeKey: "pdf", mtime: 1000, sizeBytes: 2048 },
        { id: "dup_new", path: "Reports/DupNew.pdf", fileName: "DupNew.pdf", isSuiteAsset: true, normalizedScope: "urban_heat", category: "visual_book", subtypeKey: "pdf", mtime: 2000, sizeBytes: 2048 },
      ],
    });
    assert.equal(cleanOnlyAudit.plumbAndSquare, true);
    const pillClean = cc.computeHandymanPassiveBadge({ audit: cleanOnlyAudit });
    assert.equal(pillClean.tone, "cleanup");
    assert.ok(pillClean.label.includes("1 old"));

    // Markdown report builder produces clean structured output
    const reportMd = cc.buildHandymanDiagnosticReportMD(audit, { workspaceName: "TestVault", platform: "Obsidian", dateISO: "2026-12-20" });
    assert.ok(reportMd.includes("Handyman's Workbench Diagnostic Report"));
    assert.ok(reportMd.includes("Group Paper"));
    assert.ok(reportMd.includes("DupOld.pdf"));

    // Technical/spec Obsidian notes documenting loopback URLs in backticks or mentioning "📊 AI Taxonomy Summary" produce 0 false positives
    const specDoc = {
      id: "specs/Blueprint.md",
      path: "specs/Blueprint.md",
      title: "Blueprint",
      content: "Spec mentions `http://127.0.0.1:23119/api` in code and discusses 📊 AI Taxonomy Summary notes.\n```txt\nhttp://127.0.0.1:23119\n```\n",
      isGroup: false,
      groupId: "",
    };
    const specAudit = cc.runSuiteDiagnosticAudit({ notes: [specDoc] });
    assert.equal(specAudit.byCategory.broken_zotero_uri.length, 0);
    assert.equal(specAudit.byCategory.missing_triage_frontmatter.length, 0);
    assert.equal(specAudit.repairCount, 0);
  });

  it("Handyman V2.1 Live 2-Way Sync & Local Bridge parity diagnostics (Obsidian + Zotero + Sync Zones)", () => {
    assert.ok(cc.HANDYMAN_CATEGORIES.some((c) => c.id === "live_sync_health" && c.tier === "repair"));

    // Obsidian: pending queue + inactive write bridge + unbalanced ZOTERO_DESK_SYNC markers
    const obsAudit = cc.runSuiteDiagnosticAudit({
      notes: [
        {
          id: "Lit/Paper.md",
          path: "Lit/Paper.md",
          title: "Paper",
          content: "<!-- ZOTERO_DESK_SYNC_START -->\nSynced highlights without end marker\n",
        },
      ],
      liveSyncStatus: {
        platform: "obsidian",
        localPort: 23119,
        useLocalApi: true,
        zoteroLocalOnline: true,
        writeBridgeOnline: false,
        enableWriteBack: true,
        backgroundAutoSync: false,
        hasWebApiFallback: false,
        pendingCount: 3,
      },
    });
    const obsSyncIssues = obsAudit.byCategory.live_sync_health;
    assert.equal(obsSyncIssues.length, 4);
    assert.ok(obsSyncIssues.some((i) => i.repairAction === "flush_live_sync_queue" && i.message.includes("3 local edits")));
    assert.ok(obsSyncIssues.some((i) => i.id === "sync_write_bridge_inactive"));
    assert.ok(obsSyncIssues.some((i) => i.id === "sync_bg_autosync_off"));
    assert.ok(obsSyncIssues.some((i) => i.message.includes("Unbalanced Zotero Desk sync-zone markers")));

    // Zotero: disabled Local API + unregistered bridge + duplicate data-tnt-sync-zone
    const zotAudit = cc.runSuiteDiagnosticAudit({
      notes: [
        {
          id: "znote_7",
          itemID: 7,
          kind: "zotero-note",
          title: "Synced Lit Note",
          html: '<div data-tnt-sync-zone="1">A</div><div data-tnt-sync-zone="1">B</div>',
        },
      ],
      liveSyncStatus: {
        platform: "zotero",
        localApiEnabled: false,
        writeEndpointRegistered: false,
        suiteEndpointRegistered: true,
      },
    });
    const zotSyncIssues = zotAudit.byCategory.live_sync_health;
    assert.equal(zotSyncIssues.length, 3);
    assert.ok(zotSyncIssues.some((i) => i.repairAction === "enable_zotero_local_api" && i.preview.autoRepairable === true));
    assert.ok(zotSyncIssues.some((i) => i.id === "zot_write_bridge_unregistered"));
    assert.ok(zotSyncIssues.some((i) => i.message.includes("Duplicate sync-zone containers")));

    // Healthy live sync produces 0 issues
    const healthyAudit = cc.runSuiteDiagnosticAudit({
      liveSyncStatus: {
        platform: "obsidian",
        localPort: 23119,
        useLocalApi: true,
        zoteroLocalOnline: true,
        writeBridgeOnline: true,
        enableWriteBack: true,
        backgroundAutoSync: true,
        pendingCount: 0,
      },
    });
    assert.equal(healthyAudit.byCategory.live_sync_health.length, 0);
    assert.equal(healthyAudit.repairCount, 0);
  });
});

describe("Research Radar V2 (v1.27.0): Bento Logo, Unified Signal Extraction, Dedup, Drift & Quote Formatting", () => {
  it("renders valid dark & light 76x46 Research Radar bento logo SVGs with zero unsafe handlers", () => {
    const dark = cc.renderResearchRadarLogoBentoSVG("dark");
    const light = cc.renderResearchRadarLogoBentoSVG("light");
    assert.ok(dark.includes('viewBox="0 0 76 46"'));
    assert.ok(dark.includes('aria-label="Research Radar logo"'));
    assert.ok(dark.includes("tpt-radar-logo-hub-dark"));
    assert.ok(dark.includes("#0b101b"));
    assert.ok(dark.includes("#22d3ee"));
    assert.ok(!/onclick\s*=/i.test(dark));
    assert.ok(!/NaN|undefined/.test(dark));

    assert.ok(light.includes("tpt-radar-logo-hub-light"));
    assert.ok(light.includes("#f8fafc"));
    assert.ok(light.includes("#0891b2"));
    assert.ok(!/onclick\s*=/i.test(light));
    assert.ok(!/NaN|undefined/.test(light));
  });

  it("extractRadarDocumentSignals parses [!tnt-], ZotFlow callouts, inline marks, legacy data-tnt-slot & ignores #7E8386 neutral gray", () => {
    const zfMd = [
      "> [!zotflow-highlight-#ffd400] [Chen et al., p.142](obsidian://zotflow?type=open-annotation&libraryID=1234567&key=AAAA1111)",
      "> > Municipal cooling investments yielded stronger gains when residents co-designed maintenance schedules.",
      ">",
      "> <!-- ZF_ANNO_BEG_AAAA1111 -->",
      "> Governance note",
      "> <!-- ZF_ANNO_END_AAAA1111 -->",
      "^AAAA1111",
      "",
      "> [!zotflow-highlight-#5fb236] [Chen et al., p.159](obsidian://zotflow?type=open-annotation&libraryID=1234567&key=BBBB2222)",
      "> > Both pilot districts reported measurable surface-temperature reductions over three summers.",
      "",
      '<span style="color: rgb(126, 131, 134);">Neutral dark-mode readable text must never be counted as Slot 9.</span>',
      '<span style="background-color: #ffffff;">Opaque white paste wrapper must be ignored.</span>',
    ].join("\n");
    const zfSig = cc.extractRadarDocumentSignals(zfMd, cc.DEFAULT_SLOTS);
    assert.equal(zfSig.triageOrigin, "highlights");
    assert.equal(zfSig.hasAiMarkers, false);
    assert.equal(zfSig.hasSummaryMarkers, true);
    assert.equal(zfSig.slotTotal, 2, "Only 2 real ZotFlow highlights counted; #7E8386 & white ignored");
    assert.ok(zfSig.highlights.some((h) => h.pageLabel === "142" && h.origin === "manual"));
    assert.ok(zfSig.highlights.some((h) => h.pageLabel === "159" && h.origin === "manual"));
    assert.ok(!zfSig.highlights.some((h) => h.text.includes("Neutral dark-mode")));

    const inlineAiMd = [
      '<mark class="hl-slot-4" data-tnt-ai="1" title="[AI] Findings">Empirical effect held across three replication samples.</mark> (p. 14)',
      '<u style="text-decoration-color: #ff6666" data-tnt-ai="1">Longitudinal tracking remains missing from current benchmarks.</u> (p. 29)',
      '<span style="background-color: #ffffff" data-tnt-ai="1">Slot 9 white inline AI definition must remain preserved.</span> (p. 31)',
    ].join("\n");
    const aiSig = cc.extractRadarDocumentSignals(inlineAiMd, cc.DEFAULT_SLOTS);
    assert.equal(aiSig.triageOrigin, "ai");
    assert.equal(aiSig.hasAiMarkers, true);
    assert.equal(aiSig.slotTotal, 3);
    assert.equal(aiSig.slotCounts["4"], 1);
    assert.equal(aiSig.slotCounts["9"], 1, "Explicit data-tnt-ai=1 white Slot 9 highlight preserved");
    assert.ok(aiSig.highlights.every((h) => h.origin === "ai"));

    const hybridMd = [
      "> [!tnt-1] Core Thesis",
      '> - "Primary thesis quote from summary box." ([[Paper.pdf#page=3|p. 3]])',
      "",
      '<span style="background-color: #5fb23680">Manual reader highlight in the margin.</span>',
      '<span data-tnt-slot="6">Legacy data-tnt-slot span text here.</span>',
    ].join("\n");
    const hybSig = cc.extractRadarDocumentSignals(hybridMd, cc.DEFAULT_SLOTS);
    assert.equal(hybSig.triageOrigin, "hybrid");
    assert.ok(hybSig.slotTotal >= 3);
    assert.equal(hybSig.slotCounts["6"], 1);

    const emptySig = cc.extractRadarDocumentSignals("Just plain prose with no highlights.", cc.DEFAULT_SLOTS);
    assert.equal(emptySig.triageOrigin, "none");
    assert.equal(emptySig.slotTotal, 0);
    assert.equal(emptySig.hasSummaryMarkers, false);
  });

  it("handles identity-token dedup, directional Gap->Finding pairing, pre-triage abstract match, drift warning, NotebookLM status, group URIs & 7-node SVG", () => {
    const obj = cc.normalizeCommandCenterObjective({
      id: "obj_gov",
      name: "Civic Trust",
      color: "#38BDF8",
      lenses: ["Participatory Governance", "Canopy Equity"],
      updatedAt: "2026-12-19T12:00:00Z",
    });
    // Ensure hash matches so only updatedAt > latestRunDate triggers drift
    obj.lastSavedHash = cc.computeObjectiveContentHash(obj);

    const activeDoc = {
      id: "Notes/@active2024.md",
      path: "Notes/@active2024.md",
      citekey: "active2024",
      title: "Cooling Equity Findings",
      authors: ["Maria Chen", "David Okafor", "Priya Patel"],
      year: "2024",
      publication: "Urban Studies Quarterly",
      zoteroItemKey: "ACTV9999",
      zoteroGroupID: "54321",
      readingTier: "Tier 1",
      auditHealth: "Healthy",
      thesis: "Co-governance improves canopy survival.",
      methods: "Multi-site ethnography",
      openGaps: "Long-term fiscal stability",
      slotCounts: [4, 0, 0, 5, 0, 0, 0, 0, 0], // Findings heavy, NO slot 7 gap
      lenses: ["Participatory Governance", "Canopy Equity"],
      highlights: [
        { slot: "4", pageLabel: "112", text: "Binding tenant boards tripled 5-year tree survival rates." },
      ],
      runHistory: [{ runId: "r1", version: "v1", timestampISO: "2026-12-10T10:00:00Z", pass1Verified: 9 }],
      visualBookPath: "Visual Books/active2024.excalidraw.md",
      sourcePdfPath: "PDFs/active2024.pdf",
    };

    const ledger = cc.normalizeNotebookLMLedger({
      notebookId: "nb1",
      label: "Main Notebook",
      syncedHashes: { "@active2024": "stale_old_hash" },
    });

    const snap = cc.computePaperRadarSnapshot(activeDoc, {
      activeObjectives: [obj],
      notebookLMLedger: ledger,
      constellationEdges: [
        {
          citekey: "smith2023gap",
          title: "Unmeasured Canopy Budgets",
          path: "Notes/@smith2023gap.md",
          itemKey: "SMTH1111",
          kind: "contradicts",
          score: 0.92,
          quoteActive: "Ten-year outcomes held steady.",
          quoteNeighbor: "No municipal budget data exists.",
        },
      ],
      corpusItems: [
        // Duplicate of smith2023gap via itemKey — must NOT appear twice!
        {
          id: "dup_smith",
          itemKey: "SMTH1111",
          citekey: "smith2023gap_alt",
          title: "Unmeasured Canopy Budgets",
          path: "Notes/@smith2023gap.md",
          slotCounts: [0, 0, 0, 0, 0, 0, 3, 0, 0],
          lenses: ["Canopy Equity"],
        },
        // Directional Gap->Finding peer: NEIGHBOR has slot 7 gap, ACTIVE has slot 4 finding
        {
          id: "Notes/@gapper2025.md",
          path: "Notes/@gapper2025.md",
          citekey: "gapper2025",
          title: "Canopy Gap Review",
          slotCounts: [0, 0, 0, 0, 0, 0, 4, 0, 0],
          lenses: ["Canopy Equity", "Participatory Governance"],
          highlights: [
            { slot: "7", pageLabel: "44", text: "Whether binding boards improve 5-year tree survival remains unknown." },
          ],
        },
        ...Array.from({ length: 6 }, (_, i) => ({
          id: `Notes/@peer${i}.md`,
          path: `Notes/@peer${i}.md`,
          citekey: `peer${i}2025`,
          title: `Urban Peer ${i}`,
          slotCounts: [2, 1, 0, 3, 0, 0, 0, 0, 0],
          lenses: ["Canopy Equity"],
        })),
      ],
    });

    assert.equal(snap.authorByline, "Chen et al. · 2024 · Urban Studies Quarterly");
    assert.equal(snap.auditHealthState, "healthy");
    assert.equal(snap.notebookLMStatus, "stale");
    assert.equal(snap.coverage.visualBook, true);
    assert.equal(snap.coverage.notebookLMStale, true);
    assert.equal(snap.coverage.constellation, true);
    assert.equal(snap.objectiveDriftWarning.drifted, true);
    assert.deepEqual(snap.objectiveDriftWarning.driftedObjectiveNames, ["Civic Trust"]);
    assert.ok(snap.zoteroUri.startsWith("zotero://select/groups/54321/items/ACTV9999"));

    // No duplicate smith2023gap
    const smithMatches = snap.allEgoNeighbors.filter((n) => n.itemKey === "SMTH1111" || n.path === "Notes/@smith2023gap.md");
    assert.equal(smithMatches.length, 1, "Identity-token deduplication merges Constellation + Fallback duplicates");
    assert.equal(smithMatches[0].source, "constellation");

    // Directional Gap->Finding pairing
    const gapNb = snap.allEgoNeighbors.find((n) => n.citekey === "gapper2025");
    assert.ok(gapNb);
    assert.equal(gapNb.kind, "gap-resolved");
    assert.ok(gapNb.quoteActive.includes("tripled 5-year tree survival"), "Active slot 4 finding paired against Neighbor gap");
    assert.ok(gapNb.quoteNeighbor.includes("remains unknown"), "Neighbor slot 7 gap paired against Active finding");

    // Edge-kind counts & total > 5
    assert.ok(snap.totalNeighborCount >= 7);
    assert.equal(snap.egoNeighbors.length, 5, "Default egoNeighbors remains capped at 5");
    assert.ok(snap.edgeKindCounts.contradicts === 1);

    // Pre-triage objective screening from abstract on untriaged doc
    const untriagedAbstractSnap = cc.computePaperRadarSnapshot(
      {
        path: "Inbox/NewPaper.md",
        title: "Untitled Preprint",
        abstract: "We investigate participatory governance mechanisms and canopy equity outcomes in coastal cities.",
      },
      { activeObjectives: [obj] }
    );
    assert.equal(untriagedAbstractSnap.isTriaged, false);
    assert.equal(untriagedAbstractSnap.objectiveAlignments.length, 1);
    assert.equal(untriagedAbstractSnap.objectiveAlignments[0].scorePct, 100);

    // Quote & pair formatters
    const qFmt = cc.formatRadarQuoteCitation(activeDoc.highlights[0], snap);
    assert.equal(qFmt, '> "Binding tenant boards tripled 5-year tree survival rates." (@active2024, p. 112)');
    const pairFmt = cc.formatRadarNeighborComparisonMD(snap, gapNb);
    assert.ok(pairFmt.includes("**Gap → Finding:** @active2024 ↔ @gapper2025"));

    // 7-node SVG renders cleanly with zero NaN/undefined and supports neighborsOverride
    const svg7 = cc.renderMiniEgoConstellationSVG(snap, {
      width: 288,
      height: 204,
      selectedIndex: 0,
      theme: "dark",
      neighborsOverride: snap.allEgoNeighbors.slice(0, 7),
      maxVisible: 7,
    });
    assert.equal(svg7.neighborCount, 7);
    assert.ok(svg7.svg.includes('data-neighbor-index="6"'));
    assert.ok(!/NaN|undefined/.test(svg7.svg));
  });

  it("Sprint 3: pure-JS full-text [p. X | @citekey] NotebookLM compiler, delta fingerprints & bundle splitting", () => {
    assert.equal(cc.NOTEBOOKLM_DEFAULT_MAX_WORDS, 350000);
    const anchoredStr = cc.injectNotebookLMPageAnchors("Page one prose.\f\n\n\nPage two prose.", "@smith2024");
    assert.equal(anchoredStr, "[p. 1 | @smith2024]\nPage one prose.\n\n[p. 2 | @smith2024]\nPage two prose.");

    const anchoredArr = cc.injectNotebookLMPageAnchors([
      { pageIndex: 0, label: "iv", text: "Preface text." },
      { pageIndex: 1, label: "12", text: "Chapter prose." },
    ], "jones2025");
    assert.match(anchoredArr, /\[p\. iv \| @jones2025\]\nPreface text\./);
    assert.match(anchoredArr, /\[p\. 12 \| @jones2025\]\nChapter prose\./);

    const itemA = {
      key: "AAA11111",
      citekey: "smith2024",
      title: "Authenticity Signals",
      creators: "Smith, A.",
      year: "2024",
      formattedReference: "Smith, A. (2024). Authenticity signals. Art Journal.",
      annotations: [{ key: "ANN1", pageLabel: "4", text: "Origin anchors value.", comment: "Key claim" }],
      notes: [{ key: "NOTE1", dateModified: "2026-12-01", text: "Follow up on replications." }],
      fullText: "word ".repeat(350) + "\f" + "detail ".repeat(300),
    };
    const itemB = {
      key: "BBB22222",
      citekey: "lee2025",
      title: "Digital Provenance",
      creators: "Lee, B.",
      year: "2025",
      fullText: "finding ".repeat(400),
    };
    const fp1 = cc.computeNotebookLMItemFingerprint(itemA);
    assert.equal(fp1.length, 16);
    const fp2 = cc.computeNotebookLMItemFingerprint(Object.assign({}, itemA, { fullText: itemA.fullText + " edited sentence" }));
    assert.notEqual(fp1, fp2);

    const h1 = cc.computeNotebookLMItemHash(itemA);
    const h2 = cc.computeNotebookLMItemHash(Object.assign({}, itemA, { notes: [{ key: "NOTE1", dateModified: "2026-12-02", text: "Updated note!" }] }));
    assert.notEqual(h1, h2);

    const formatted = cc.formatFullTextNotebookLMItemMD(itemA, { maxFulltextChars: 500 });
    assert.match(formatted.markdown, /=== ZOTERO METADATA BLOCK ===/);
    assert.match(formatted.markdown, /\[p\. 4 \| @smith2024\]/);
    assert.match(formatted.markdown, /\[\.\.\. truncated at 500 chars \.\.\.\]/);

    // Merged multi-bundle split respecting maxWordsPerBundle (min clamp 500)
    const splitRes = cc.compileFullTextNotebookLMBundles([itemA, itemB], {
      bundleMode: "merged",
      maxWordsPerBundle: 550,
      scopeName: "Test Corpus",
      dateISO: "2026-12-21",
    });
    assert.equal(splitRes.bundleCount, 2);
    assert.equal(splitRes.itemCount, 2);
    assert.match(splitRes.bundles[0].fileName, /Part 01 of 02/);
    assert.match(splitRes.bundles[0].markdown, /NotebookLM Source Bundle \(1\/2\)/);
    assert.match(splitRes.bundles[0].markdown, /\[p\. 1 \| @smith2024\]/);

    // per_item mode
    const perItem = cc.compileFullTextNotebookLMBundles([itemA, itemB], { bundleMode: "per_item" });
    assert.equal(perItem.bundleCount, 2);
    assert.match(perItem.bundles[0].fileName, /smith2024_AAA11111\.md$/);

    // Delta mode without auto-marking synced
    const ledger = cc.recordNotebookLMSync({ label: "Primary" }, [itemA], { nowISO: "2026-12-21T00:00:00Z" });
    const deltaRes = cc.compileFullTextNotebookLMBundles([itemA, itemB], { mode: "delta", ledger });
    assert.equal(deltaRes.isDelta, true);
    assert.equal(deltaRes.itemCount, 1);
    assert.equal(deltaRes.bundles[0].citekeys[0], "lee2025");
    assert.equal(Object.keys(ledger.syncedHashes).length, 1);
  });

  it("Audit #2 cross-realm safety: ZIP, Set, Map, and Date objects from separate VM realms survive intact", () => {
    const vm = require("node:vm");
    const tc = require(isObsidianLayout ? "../src/core/triage-core.js" : "../addon/content/triage-core.js");
    const foreignBytes = vm.runInNewContext('new Uint8Array([104, 101, 108, 108, 111])');
    const foreignDate = vm.runInNewContext('new Date("2026-06-15T12:00:00Z")');
    const zipBytes = tc.buildZipBytes([{ name: "hello.txt", data: foreignBytes }], { date: foreignDate });
    const foreignZipBuf = vm.runInNewContext('((arr) => { const b = new ArrayBuffer(arr.length); new Uint8Array(b).set(arr); return b; })')(zipBytes);
    const entries = tc.readZipEntries(foreignZipBuf);
    assert.equal(entries.getText("hello.txt"), "hello");

    const foreignMap = vm.runInNewContext('new Map([["smith2024", "Literature/Smith 2024.md"]])');
    const resolved = cc.resolveNotebookLMSynthesisMarkdown("See [p. 12 | @smith2024].", { citekeyMap: foreignMap, platform: "obsidian" });
    assert.ok(resolved.markdown.includes("[[Literature/Smith 2024|@smith2024]] (p. 12)"));

    const foreignSet = vm.runInNewContext('new Set(["visual-book"])');
    const filtered = cc.filterAndSortResearchAssets([{ id: "1", category: "visual-book", title: "A" }, { id: "2", category: "report", title: "B" }], { category: foreignSet });
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, "1");
  });

  it("runDeterministicOfflineTriage, 9-Slot x Multi-Objective Chromatic Matrix SVG, and hardened Share Scrubber work end-to-end", () => {
    const pages = [
      {
        index: 1,
        label: "101",
        text: [
          "Crucially, our central thesis contends that archival provenance ledgers reorganize aesthetic judgment.",
          "However, a sharp paradox and skeptical tension emerges when token hashes lack curatorial verification.",
          "Institutions must never treat unverified hashes as proof because spoofing represents an irreversible risk.",
          "Empirical findings demonstrate a significant increase in perceived agency (p < 0.001, d = 0.72).",
          "We define our conceptual framework around authenticating adjuvants and indexical chain-of-custody.",
        ].join(" "),
      },
      {
        index: 2,
        label: "102",
        text: [
          "Methodologically, our procedure recruited participants (N = 240) for semi-structured interviews and protocol coding.",
          "Future research must address unexplored longitudinal conservation gaps across non-Western collections.",
          "Historically, prior literature and earlier scholarship treated material aura as unrepeatable presence.",
          "Ultimately, the standout anchor takeaway is that custodial verification and perceptual reception co-constitute trust.",
        ].join(" "),
      },
    ];
    const objectives = cc.normalizeCommandCenterObjectives([
      { id: "obj_custody", name: "Custody & Ledgers", enabled: true, objective: "Examine archival provenance ledgers and spoofing risks", lenses: ["Chain of Custody", "Spoofing Risk"] },
      { id: "obj_agency", name: "Perceived Agency", enabled: true, objective: "Explore perceived agency, interviews, and longitudinal gaps", lenses: ["Agency Attribution", "Conservation Gaps"] },
    ]);
    const nineSlots = cc.DEFAULT_SLOTS.map((s) => Object.assign({}, s, { enabled: true }));
    const palette = { name: "Nine Slot Test", slots: nineSlots };
    const triaged = triageCore.runDeterministicOfflineTriage(pages, palette, {
      researchObjectives: objectives,
      maxHighlights: 18,
      maxPerPage: 9,
      ensureSlotCoverage: true,
    });
    assert.ok(triaged.highlights.length >= 9);
    assert.equal(triaged.stats.slotsCovered, 9, "All 9 semantic slots activated deterministically");
    assert.ok(triaged.highlights.every((h) => typeof h.text === "string" && h.text.length > 15 && h.text === h.quote));

    const deck = triageCore.buildOfflineDefenseQADeck(triaged, { citekey: "kato2026", title: "Provenance Ledgers", year: "2026" });
    assert.ok(deck.cards.length >= 3, "Defense Q&A deck builds non-empty cards from deterministic offline triage");

    const matrix = cc.computeNineSlotObjectiveMatrix(
      [{ citekey: "kato2026", highlights: triaged.highlights }],
      { slots: nineSlots, objectives }
    );
    assert.equal(matrix.chromaticCoveragePct, 100);
    assert.equal(matrix.objectiveCoveragePct, 100);

    const svgDark = cc.renderChromaticObjectiveMatrixSVG(matrix, { theme: "dark" });
    const svgLight = cc.renderChromaticObjectiveMatrixSVG(matrix, { theme: "light" });
    assert.ok(svgDark.startsWith("<svg") && svgDark.includes("</svg>"));
    assert.ok(svgLight.startsWith("<svg") && svgLight.includes("</svg>"));
    assert.equal(svgDark.includes(FLOWER_CHAR), false);

    const fakeUnixPath = ["", "var", "home", "sampleuser", "Vault"].join("/");
    const fakeWinPath = ["C:", "Users", "SampleUser", "Docs"].join("\\");
    const fakeGsk = "gsk" + "_" + "A".repeat(32);
    const fakeHf = "hf" + "_" + "B".repeat(32);
    const dirty = `Path ${fakeUnixPath} and ${fakeWinPath} with ${fakeGsk} and ${fakeHf}`;
    const scrubbedRes = cc.scrubForColleagueShare(dirty);
    const scrubbed = typeof scrubbedRes === "string" ? scrubbedRes : String(scrubbedRes.scrubbed || "");
    assert.equal(scrubbed.includes("sampleuser"), false);
    assert.equal(scrubbed.includes("SampleUser"), false);
    assert.equal(scrubbed.includes(fakeGsk), false);
    assert.equal(scrubbed.includes(fakeHf), false);
  });

  it("Wave 1 Repair Sprint (W1-SK-01..18, W1-U-01/17/22, W1-HX-24): privacy scrubber, IRB hard-exclusion, cart counts, wrong-file guards & Chronicle zip extraction", () => {
    const pgCore = require(
      isObsidianLayout
        ? "../src/core/pipeline-guide-core.js"
        : "../addon/content/pipeline-guide-core.js"
    );

    // 1. W1-SK-01: Common academic vault names ("PhD", "Dev") stay intact in prose/study_id/filenames while paths/URIs/vault metadata scrub
    const sampleLocalPath = ["", "var", "home", "sampleuser", "Vault", "PhD", "Notes", "Memo.md"].join("/");
    const phdNote = [
      "---",
      'study_id: "phd_urban_canopy_2026"',
      'vault: "PhD"',
      "---",
      "Our PhD committee reviewed the Dev prototype and doctoral fieldwork memo.",
      "Open link: obsidian://open?vault=PhD&file=Notes%2FMemo",
      `Local path: ${sampleLocalPath}`,
    ].join("\n");
    const scrubbedPhd = cc.scrubMarkdownString(phdNote, { vaultName: "PhD" });
    assert.ok(scrubbedPhd.text.includes('study_id: "phd_urban_canopy_2026"'), "study_id preserved");
    assert.ok(scrubbedPhd.text.includes("Our PhD committee reviewed the Dev prototype"), "scholarly prose PhD preserved");
    assert.ok(!scrubbedPhd.text.includes("vault=PhD"), "obsidian:// vault param scrubbed");
    assert.ok(!scrubbedPhd.text.includes('vault: "PhD"'), "frontmatter vault field scrubbed");
    assert.ok(!scrubbedPhd.text.includes("sampleuser"), "local path scrubbed");

    const distinctiveNote = "Notes inside PrivateVault99 and obsidian://open?vault=PrivateVault99&file=test";
    const scrubbedDist = cc.scrubMarkdownString(distinctiveNote, { vaultName: "PrivateVault99" });
    assert.equal(scrubbedDist.text.includes("PrivateVault99"), false, "Distinctive vault identifier scrubbed everywhere");

    // 2. W1-SK-02 + W1-SK-03 + W1-SK-18: /03_Prompts/ scrubbing, 6-folder privacyReport aggregation, _IRB_Key_Local_Only hard exclusion, and bundled Chronicle extraction
    assert.equal(cc.isIrbLocalOnlyPath("_IRB_Key_Local_Only/irb_pseudonym_backup.json"), true);
    assert.equal(cc.isIrbLocalOnlyPath("01_Fieldwork/_IRB_Key_Local_Only/pseudonyms.json"), true);
    assert.equal(cc.isIrbLocalOnlyPath("_Triage_Reports/Summary.md"), false);

    let irbCart = cc.createDefaultShareKitCart();
    irbCart = cc.stageAssetsInCart(irbCart, [
      "_Triage_Reports/Safe_Report.md",
      "_IRB_Key_Local_Only/irb_secret_map.json",
    ]);
    assert.deepEqual(irbCart.stagedAssetIds, ["_Triage_Reports/Safe_Report.md"], "IRB key file blocked at cart staging");

    const chronObj = pgCore.createEmptyStudyChronicle("PhD Field Study");
    chronObj.levels.L2 = {
      levelCode: "L2",
      hasRun: true,
      lastRunAt: "2026-12-23T12:00:00Z",
      headline: "12 papers triaged",
      metrics: { papersTriaged: 12, verifiedPassages: 84 },
    };
    const chronMd = pgCore.formatOverallStudyChronicleMD(chronObj);

    const sharePack = cc.normalizeStudyPack({
      name: "PhD Urban Governance Pack",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "o1", name: "PhD Canopy Lens", objective: "Examine PhD municipal evaluation." }],
    });
    const fakeKey = "sk-" + "Z".repeat(36);
    const bundle = cc.buildColleagueShareBundle(sharePack, {
      triageCore,
      dateISO: "2026-12-23",
      structuredLayout: true,
      vaultName: "PhD",
      notebookLMPrompts: [
        {
          id: "audio_debate",
          label: "Audio Debate",
          text: `Inspect PhD findings from obsidian://open?vault=PhD&file=Note using key ${fakeKey}`,
        },
      ],
      extraAssets: [
        {
          path: "_IRB_Key_Local_Only/irb_backup.json",
          fileName: "irb_backup.json",
          textContent: '{"irbShieldRules":[{"real":"Jane Doe","pseudo":"P01"}]}',
        },
        {
          path: "_Triage_Reports/renamed_map.json",
          fileName: "renamed_map.json",
          textContent: '{"pseudonymMap":{"Jane Doe":"P01"}}',
        },
        {
          path: "_Triage_Reports/PhD_Summary.md",
          fileName: "PhD_Summary.md",
          textContent: `PhD fieldwork summary stored at ${sampleLocalPath}`,
        },
      ],
      chronicleFiles: [
        {
          fileName: "PhD Field Study - Study Chronicle.md",
          textContent: chronMd,
        },
      ],
    });

    assert.equal(bundle.files.some((f) => f.includes("irb_backup")), false, "IRB path excluded from ZIP entries");
    assert.ok(bundle.files.some((f) => f.includes("PhD_Summary.md")), "PhD filename preserved intact");
    assert.ok(bundle.privacyReport.strippedCount >= 3, "Aggregated privacyReport counts scrubbed tokens across folders");

    const zipParsed = triageCore.readZipEntries(bundle.zipBytes);
    const promptEntry = bundle.files.find((f) => f.startsWith("03_Prompts/"));
    const promptBody = zipParsed.getText(promptEntry);
    assert.equal(promptBody.includes("vault=PhD"), false, "/03_Prompts/ obsidian:// vault scrubbed");
    assert.equal(promptBody.includes(fakeKey), false, "/03_Prompts/ API key scrubbed");
    assert.ok(promptBody.includes("Inspect PhD findings"), "/03_Prompts/ PhD prose preserved");

    const redactedJsonEntry = bundle.files.find((f) => f.endsWith("renamed_map.json"));
    const redactedBody = zipParsed.getText(redactedJsonEntry);
    assert.equal(redactedBody.includes("Jane Doe"), false, "Renamed pseudonym map content redacted");

    const extractedChron = cc.extractChronicleMarkdownFromZipBytes(bundle.zipBytes, { triageCore });
    assert.ok(extractedChron && extractedChron.markdown.includes("PhD Field Study"), "Chronicle extracted from Share Kit .zip");
    const importedKit = cc.parseColleagueImportPayload(bundle.zipBytes, { triageCore });
    assert.ok(importedKit.bundledChronicleMd.includes("PhD Field Study"), "parseColleagueImportPayload exposes bundledChronicleMd");

    // 3. W1-SK-05 + W1-SK-06: Recipe preset slice reset & monotonic recordedChronicleLevels cart badge count
    let sliceCart = cc.createDefaultShareKitCart();
    sliceCart = cc.toggleChronicleSliceInCart(sliceCart, "L2");
    sliceCart = cc.toggleChronicleSliceInCart(sliceCart, "L4");
    assert.deepEqual(sliceCart.chronicleSliceLevels, ["L2", "L4"]);
    const afterCustom = cc.applyShareKitRecipe(sliceCart, "custom_bundle");
    assert.deepEqual(afterCustom.chronicleSliceLevels, ["L2", "L4"], "custom_bundle preserves custom stage slices");
    const afterAdvisor = cc.applyShareKitRecipe(sliceCart, "advisor_update");
    assert.deepEqual(afterAdvisor.chronicleSliceLevels, [], "preset recipe resets stale chronicleSliceLevels");

    const allSlicesCart = Object.assign({}, cc.createDefaultShareKitCart(), {
      ingredients: Object.assign({}, cc.createDefaultShareKitCart().ingredients, { includeChronicleSlices: true }),
    });
    const cAll3 = cc.countShareKitCartItems(allSlicesCart, { recordedChronicleLevels: ["L0", "L2", "L4"] });
    const twoSlicesCart = Object.assign({}, allSlicesCart, {
      chronicleSliceLevels: ["L0", "L4"],
      ingredients: Object.assign({}, allSlicesCart.ingredients, { includeChronicleSlices: false }),
    });
    const cRem2 = cc.countShareKitCartItems(twoSlicesCart, { recordedChronicleLevels: ["L0", "L2", "L4"] });
    assert.equal(cRem2.totalStagedCount, cAll3.totalStagedCount - 1, "Unstaging 1 of 3 recorded slices decrements badge by 1");

    // 4. W1-SK-11 + W1-SK-12: .docx manuscript classification, _Provenance_Audits classification & dated Chronicle supersede grouping
    const docxMs = cc.classifyResearchAsset({
      id: "ms_docx",
      path: "_Manuscripts/Ch4-Triangulation-Draft.docx",
      fileName: "Ch4-Triangulation-Draft.docx",
      ext: ".docx",
      sizeBytes: 24576,
    });
    assert.equal(docxMs.isSuiteAsset, true);
    assert.equal(docxMs.category, "manuscript");

    const provAudit = cc.classifyResearchAsset({
      id: "prov_md",
      path: "_Provenance_Audits/Provenance Certificate — Ch4.md",
      fileName: "Provenance Certificate — Ch4.md",
      ext: ".md",
      sizeBytes: 4096,
    });
    assert.equal(provAudit.isSuiteAsset, true);
    assert.equal(provAudit.category, "provenance");

    const chronDay1 = cc.classifyResearchAsset({
      id: "c_old",
      path: "_Study_Chronicles/Canopy Study - Study Chronicle (2026-12-20).md",
      fileName: "Canopy Study - Study Chronicle (2026-12-20).md",
      ext: ".md",
      mtime: Date.parse("2026-12-20T10:00:00Z"),
    });
    const chronDay2 = cc.classifyResearchAsset({
      id: "c_new",
      path: "_Study_Chronicles/Canopy Study - Study Chronicle (2026-12-23).md",
      fileName: "Canopy Study - Study Chronicle (2026-12-23).md",
      ext: ".md",
      mtime: Date.parse("2026-12-23T10:00:00Z"),
    });
    const dedupedChron = cc.detectSupersededAssets([chronDay1, chronDay2]);
    assert.equal(dedupedChron.find((a) => a.id === "c_old").isSuperseded, true);
    assert.equal(dedupedChron.find((a) => a.id === "c_new").isSuperseded, false);

    // 5. W1-SK-14: Wrong-file binary guards on parseIrrCodingInput & parseStudyChronicleMD
    assert.throws(() => cc.parseIrrCodingInput("%PDF-1.7\n1 0 obj"), /PDF document/i);
    assert.throws(() => cc.parseIrrCodingInput(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])), /PDF document/i);
    const badPdfChron = pgCore.parseStudyChronicleMD("%PDF-1.7 binary");
    assert.equal(badPdfChron.ok, false);
    assert.match(badPdfChron.error, /PDF/i);

    const corruptJsonNoBlocks = [
      "# Empty Corrupt Study",
      "<!-- AA_CHRONICLE_STATE_JSON",
      "{bad json!!",
      "-->",
    ].join("\n");
    const badJsonChron = pgCore.parseStudyChronicleMD(corruptJsonNoBlocks);
    assert.equal(badJsonChron.ok, false);

    // 6. W1-U-01 + W1-U-17 + W1-U-22 + W1-HX-24: Zero-activity Methods Appendix omission, tier classification, lastDeltaSummary & guide step hooks
    const chronWithZeroL15 = pgCore.createEmptyStudyChronicle("Zero Stage Check");
    chronWithZeroL15.levels["L1.5"] = {
      levelCode: "L1.5",
      hasRun: true,
      lastRunAt: "2026-12-23T10:00:00Z",
      metrics: { codebookEntries: 0, codedSegments: 0, analyticalMemos: 0 },
    };
    chronWithZeroL15.levels.L2 = {
      levelCode: "L2",
      hasRun: true,
      lastRunAt: "2026-12-23T11:00:00Z",
      headline: "5 papers triaged",
      metrics: { papersTriaged: 5, verifiedPassages: 30 },
    };
    const appendixMd = pgCore.buildChronicleMethodsAppendixMD(chronWithZeroL15, pgCore.computeChronicleTrafficLights(chronWithZeroL15));
    assert.equal(appendixMd.includes("- L1.5 ("), false, "Zero-activity L1.5 omitted from Methods Appendix");
    assert.ok(appendixMd.includes("- L2 ("), "Active L2 included in Methods Appendix");

    assert.equal(cc.classifyReadingTierKey("Tier 1: Deep Read"), "tier1");
    assert.equal(cc.classifyReadingTierKey("Selective Skim"), "tier2");
    assert.equal(cc.classifyReadingTierKey("Reference Only"), "tier3");

    let deltaStore = pgCore.createEmptyChronicleStore();
    deltaStore = pgCore.recordChronicleRunToStore(deltaStore, {
      levelCode: "L2",
      hasRun: true,
      runAt: "2026-12-22T11:00:00Z",
      metrics: { papersTriaged: 3, verifiedPassages: 18 },
    }, { forceRecord: true }).store;
    const secondRec = pgCore.recordChronicleRunToStore(deltaStore, {
      levelCode: "L2",
      hasRun: true,
      runAt: "2026-12-23T11:00:00Z",
      metrics: { papersTriaged: 5, verifiedPassages: 30 },
    }, { forceRecord: true });
    assert.match(secondRec.chronicle.levels.L2.lastDeltaSummary, /3 → 5/);

    const guideSvg = cc.renderTabBentoBannerSVG("share", { theme: "dark", variant: "guide" });
    assert.ok(guideSvg.includes('data-guide-step="1"'), "Guide SVG exposes interactive step hooks");
  });
});

describe("Wave 2 Hardening Sprint (W2-ZP-05/20, W2-FA-04/05/28/61/74)", () => {
  it("W2-ZP-05: createSuiteRegistryAdapter preserves all custom descriptor capabilities and wires subscribe/onChange on fresh & upgraded stubs", () => {
    // 1. Fresh registry preserves arbitrary plugin capabilities + notifies both subscribe() and onChange()
    const freshHost = {};
    const reg = cc.createSuiteRegistryAdapter(freshHost);
    assert.equal(freshHost.__researcherSuiteRegistry, reg, "internal registry key preserved");
    assert.equal(typeof reg.subscribe, "function");
    assert.equal(typeof reg.onChange, "function");
    assert.equal(typeof reg.registerAssetFolder, "function");
    assert.equal(typeof reg.listAssetFolders, "function");
    assert.equal(typeof reg.getEgoNeighbors, "function");
    assert.equal(typeof reg.focusPaper, "function");

    const subEvents = [];
    const changeEvents = [];
    const unsub1 = reg.subscribe((ev, detail) => subEvents.push(`${ev}:${detail.id || detail.path || ""}`));
    const unsub2 = reg.onChange((ev, detail) => changeEvents.push(`${ev}:${detail.id || detail.path || ""}`));

    const auditFn = () => ({ issues: 0 });
    const openFn = () => true;
    const queryFn = (q) => `ok:${q}`;
    const chronFn = () => ({ levelCode: "L0", hasRun: true });
    reg.registerPlugin({
      id: "zotero-library-sentinel",
      name: "Library Sentinel",
      layer: 0,
      version: "1.3.0",
      auditLibrary: auditFn,
      openWindow: openFn,
      runQuery: queryFn,
      getChronicleLevelReport: chronFn,
    });
    const stored = reg.getPlugin("zotero-library-sentinel");
    assert.equal(stored.auditLibrary, auditFn);
    assert.equal(stored.openWindow, openFn);
    assert.equal(stored.runQuery, queryFn);
    assert.equal(stored.getChronicleLevelReport, chronFn);

    reg.registerAssetFolder("_Triage_Reports", { category: "triage" });
    reg.unregisterPlugin("zotero-library-sentinel");
    assert.deepEqual(subEvents, [
      "register:zotero-library-sentinel",
      "registerAssetFolder:_Triage_Reports",
      "unregister:zotero-library-sentinel",
    ]);
    assert.deepEqual(changeEvents, subEvents);
    unsub1();
    unsub2();

    // 2. Upgrading a minimal Gecko load-order stub (Organon/Sentinel/Note-Taker loaded first without subscribe/onChange)
    const stubMap = new Map();
    const stubHost = {
      ResearcherSuiteRegistry: {
        plugins: stubMap,
        registerPlugin(spec) {
          // Deliberately simulate a legacy stub that returns a stripped entry
          const stripped = { id: spec.id, name: spec.name || spec.id };
          stubMap.set(spec.id, stripped);
          return stripped;
        },
        unregisterPlugin(id) {
          return stubMap.delete(id);
        },
        getPlugin(id) {
          return stubMap.get(id) || null;
        },
        listPlugins() {
          return [...stubMap.values()];
        },
      },
    };
    const upgraded = cc.createSuiteRegistryAdapter(stubHost, "ResearcherSuiteRegistry");
    assert.equal(typeof upgraded.subscribe, "function");
    assert.equal(typeof upgraded.onChange, "function");
    assert.equal(typeof upgraded.registerAssetFolder, "function");
    assert.equal(typeof upgraded.listAssetFolders, "function");
    assert.equal(typeof upgraded.getEgoNeighbors, "function");
    assert.equal(typeof upgraded.focusPaper, "function");

    const stubEvents = [];
    const unsubStub = upgraded.onChange((ev, detail) => stubEvents.push(`${ev}:${detail.id || detail.path || ""}`));
    upgraded.registerPlugin({
      id: "zotero-atelier-organon",
      name: "Atelier Organon",
      runQuery: queryFn,
      openWindow: openFn,
      getEgoNeighbors: () => [{ citekey: "smith2024", kind: "supports" }],
      focusPaper: () => true,
    });
    const organonStored = upgraded.getPlugin("zotero-atelier-organon");
    assert.equal(organonStored.runQuery, queryFn, "upgraded stub restores custom capabilities");
    assert.equal(organonStored.openWindow, openFn);
    assert.equal(upgraded.getEgoNeighbors("smith2024").length, 1);
    assert.equal(upgraded.focusPaper("smith2024"), true);
    upgraded.registerAssetFolder("_Organon_Runs");
    upgraded.unregisterPlugin("zotero-atelier-organon");
    assert.deepEqual(stubEvents, [
      "register:zotero-atelier-organon",
      "registerAssetFolder:_Organon_Runs",
      "unregister:zotero-atelier-organon",
    ]);
    unsubStub();
  });

  it("W2-ZP-20: Handyman live_sync_health reports actual HTTP probe failures on /suite and /selection beyond registration presence", () => {
    const zotFailing = cc.runSuiteDiagnosticAudit({
      liveSyncStatus: {
        platform: "zotero",
        localPort: 23119,
        localApiEnabled: true,
        writeEndpointRegistered: true,
        suiteEndpointRegistered: true,
        selectionEndpointRegistered: true,
        suiteEndpointProbe: { ok: false, status: 500, error: "ReferenceError: qs is not defined" },
        selectionEndpointProbe: { ok: false, status: 0, timedOut: true, error: "Timeout > 8000ms" },
      },
    });
    const issues = zotFailing.byCategory.live_sync_health;
    assert.equal(issues.length, 2);
    const suiteIssue = issues.find((i) => i.id === "zot_suite_endpoint_unhealthy");
    const selIssue = issues.find((i) => i.id === "zot_selection_endpoint_unhealthy");
    assert.ok(suiteIssue && suiteIssue.message.includes("HTTP 500"), "reports /suite HTTP 500 even when registered");
    assert.ok(selIssue && selIssue.message.includes("timed out"), "reports /selection timeout even when registered");

    const zotHealthy = cc.runSuiteDiagnosticAudit({
      liveSyncStatus: {
        platform: "zotero",
        localPort: 23119,
        localApiEnabled: true,
        writeEndpointRegistered: true,
        suiteEndpointRegistered: true,
        selectionEndpointRegistered: true,
        writeEndpointProbe: { ok: true, status: 200 },
        suiteEndpointProbe: { ok: true, status: 200 },
        selectionEndpointProbe: { ok: true, status: 200 },
      },
    });
    assert.equal(zotHealthy.byCategory.live_sync_health.length, 0);

    const obsProbesFail = cc.runSuiteDiagnosticAudit({
      liveSyncStatus: {
        platform: "obsidian",
        localPort: 23119,
        useLocalApi: true,
        zoteroLocalOnline: true,
        writeBridgeOnline: true,
        enableWriteBack: true,
        pendingCount: 0,
        suiteEndpointStatus: 500,
        selectionEndpointTimedOut: true,
      },
    });
    assert.ok(obsProbesFail.byCategory.live_sync_health.some((i) => i.id === "sync_suite_endpoint_unhealthy"));
    assert.ok(obsProbesFail.byCategory.live_sync_health.some((i) => i.id === "sync_selection_endpoint_unhealthy"));
  });

  it("W2-FA-05: Colleague Share Scrubber defeats encoded IRB paths, broad secret keys, aporia-irb-shield-v1, spaced/tilde/LaTeX paths, vault JSON & nested IRB blocks", () => {
    // 1. Encoded/query/backup IRB path detection
    assert.equal(cc.isIrbLocalOnlyPath("%5FIRB_Key_Local_Only/notes.md"), true);
    assert.equal(cc.isIrbLocalOnlyPath("%255FIRB_Key_Local_Only/notes.md"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json.bak"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json.tmp"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json.old"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json.backup"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json.1"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json?v=1"), true);
    assert.equal(cc.isIrbLocalOnlyPath("notes/pseudonyms.json#anchor"), true);
    assert.equal(cc.isIrbLocalOnlyPath("private/irb-key-map.json"), true);
    assert.equal(cc.isIrbLocalOnlyPath("private/irb_key.txt"), true);
    assert.equal(cc.isIrbLocalOnlyPath("_Triage_Reports/IRB_Protocol_Approval.md"), false);

    // 2. Broad sensitive keys + schema === "aporia-irb-shield-v1" full object redaction
    const dirtyObj = {
      frontierApiKey: "sk-proj-" + "a".repeat(24),
      customApiKey: "ck-123",
      groqApiKey: "gsk_" + "b".repeat(24),
      openrouterApiKey: "sk-or-v1-" + "c".repeat(24),
      perplexityApiKey: "pplx-" + "d".repeat(24),
      zotero_api_key: "zotkey123",
      api_key: "rawkey",
      access_token: "acc123",
      refresh_token: "ref123",
      authToken: "auth123",
      pat: "pat123",
      githubPat: "ghp_" + "e".repeat(24),
      privateKey: "pem-body",
      clientSecret: "sec123",
      authorization: "Bearer " + "f".repeat(24),
      credentials: { user: "alice" },
      real: "Jane Doe",
      original: "John Roe",
      customToken: "tok",
      dbPassword: "pw",
      vendorSecret: "vs",
      vault: "PhD",
      title: "PhD Urban Fieldwork",
      savedTokens: 1200,
      patch: { op: "keep" },
      nestedShield: {
        schema: "aporia-irb-shield-v1",
        entries: [{ participant: "Jane Doe", code: "P01" }],
      },
    };
    const objRes = cc.scrubForColleagueShare(dirtyObj, { vaultName: "PhD" });
    assert.equal(objRes.scrubbed.vault, "[VAULT]");
    assert.equal(objRes.scrubbed.title, "PhD Urban Fieldwork", "W1-SK-01 scholarly PhD prose preserved");
    assert.equal(objRes.scrubbed.savedTokens, 1200, "plural token count preserved");
    assert.deepEqual(objRes.scrubbed.patch, { op: "keep" }, "patch field not misclassified as pat");
    assert.deepEqual(objRes.scrubbed.nestedShield, { irb_redacted: "[IRB_LOCAL_ONLY_REDACTED]" });
    const objStr = JSON.stringify(objRes.scrubbed);
    for (const forbidden of ["Jane Doe", "John Roe", "P01", "zotkey123", "pem-body", "sec123", "acc123", "pat123", "ck-123"]) {
      assert.equal(objStr.includes(forbidden), false, `must strip ${forbidden}`);
    }

    // 3. Broadened obsidian:// URIs, spaced Unix/Windows paths, ~/..., LaTeX braces, JSON vault & nested IRB JSON
    const fakeSpacedUnix = ["", "home", "alice", "Google Drive", "PhD", "Secret Note.md"].join("/");
    const fakeSpacedWin = ["C:", "Users", "Jane Doe", "OneDrive - University", "file.docx"].join("\\");
    const fakeBibPath = ["", "Users", "alice", "Vault", "PhD", "refs"].join("/");
    const dirtyText = [
      `Spaced Unix: ${fakeSpacedUnix}`,
      `Spaced Win: ${fakeSpacedWin}`,
      "Tilde home: ~/Documents/Google Drive/Secret Note.md",
      `\\bibliography{${fakeBibPath}}`,
      'JSON vault: {"vault": "PhD", "x": 1} and {"vault": "PhD"}',
      "URI 1: obsidian://zotflow?vault=SecretVault&key=ABC",
      "URI 2: obsidian://advanced-uri?vault=PhD&filepath=Private.md",
      'Nested IRB: {"meta":1,"pseudonyms":[{"real":"Jane Doe","nested":{"note":"brace } inside"}}],"ok":true}',
      "Our PhD cohort discussed Dev tooling in the seminar.",
    ].join("\n");
    const txtRes = cc.scrubMarkdownString(dirtyText, { vaultName: "PhD" });
    assert.equal(txtRes.text.includes("Google Drive"), false);
    assert.equal(txtRes.text.includes("Secret Note.md"), false);
    assert.equal(txtRes.text.includes("Jane Doe"), false);
    assert.equal(txtRes.text.includes("OneDrive - University"), false);
    assert.equal(txtRes.text.includes("file.docx"), false);
    assert.equal(txtRes.text.includes("~/Documents"), false);
    assert.ok(txtRes.text.includes("\\bibliography{[LOCAL_PATH]}"), "LaTeX closing brace preserved");
    assert.ok(txtRes.text.includes('{"vault": "[VAULT]", "x": 1}'), "JSON vault with trailing comma scrubbed");
    assert.ok(txtRes.text.includes('{"vault": "[VAULT]"}'), "JSON vault with closing brace scrubbed");
    assert.equal(txtRes.text.includes("obsidian://zotflow"), false);
    assert.equal(txtRes.text.includes("obsidian://advanced-uri"), false);
    assert.ok(txtRes.text.includes("Our PhD cohort discussed Dev tooling"), "W1-SK-01 prose preserved");
  });

  it("W2-FA-04 & W2-FA-28: buildAssetDeliveryBundle and buildColleagueShareBundle block IRB paths and scrub string & Uint8Array text payloads", () => {
    const fakeKey = "sk-ant-api03-" + "X".repeat(26);
    const fakeHome = ["", "home", "alice", "Google Drive", "PhD", "Secret Note.md"].join("/");
    const enc = (s) => new TextEncoder().encode(s);
    const pdfMagic = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x00, 0xff]);

    // W2-FA-04: buildAssetDeliveryBundle
    const delivery = cc.buildAssetDeliveryBundle(
      [
        {
          name: "pseudonyms.json",
          path: "_IRB_Key_Local_Only/pseudonyms.json",
          data: JSON.stringify({ real: "Jane Doe", home: fakeHome, key: fakeKey }),
        },
        {
          name: "backup_map.json",
          path: "%5FIRB_Key_Local_Only/backup_map.json",
          data: '{"real":"John Roe"}',
        },
        {
          name: "settings_export.json",
          path: "_Triage_Reports/settings_export.json",
          data: enc(JSON.stringify({ frontierApiKey: fakeKey, vault: "PhD", note: `See ${fakeHome}`, keep: "PhD study" })),
        },
        {
          name: "notes.md",
          path: "_Triage_Reports/notes.md",
          data: `PhD summary referencing ${fakeHome} with ${fakeKey}`,
        },
        {
          name: "poster.pdf",
          path: "_Visual_Books/poster.pdf",
          data: pdfMagic,
        },
      ],
      { scopeName: "Fieldwork", dateISO: "2026-12-24", triageCore, vaultName: "PhD" }
    );
    assert.equal(delivery.files.some((f) => /pseudonyms|backup_map/i.test(f)), false, "IRB files excluded from ZIP");
    assert.equal(delivery.excludedIrbFiles.length, 2);
    assert.ok(delivery.manifestMarkdown.includes("Privacy Exclusions"));
    const delZip = triageCore.readZipEntries(delivery.zipBytes);
    const scrubbedJson = delZip.getText("settings_export.json");
    assert.equal(scrubbedJson.includes(fakeKey), false);
    assert.equal(scrubbedJson.includes("Google Drive"), false);
    assert.ok(scrubbedJson.includes('"vault": "[VAULT]"'));
    assert.ok(scrubbedJson.includes('"keep": "PhD study"'));
    const scrubbedMd = delZip.getText("notes.md");
    assert.equal(scrubbedMd.includes(fakeKey), false);
    assert.equal(scrubbedMd.includes("Google Drive"), false);
    assert.deepEqual(Array.from(delZip.getBytes("poster.pdf")), Array.from(pdfMagic), "binary PDF preserved");

    // W2-FA-28: buildColleagueShareBundle scrubs Uint8Array text assets across extraAssets, analyticsFiles, chronicleFiles
    const pack = cc.normalizeStudyPack({
      name: "Urban Canopy Pack",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "o1", name: "Canopy", objective: "Evaluate urban canopy governance." }],
    });
    const shareKit = cc.buildColleagueShareBundle(pack, {
      triageCore,
      dateISO: "2026-12-24",
      structuredLayout: true,
      vaultName: "PhD",
      extraAssets: [
        {
          fileName: "u8_config.json",
          bytes: enc(JSON.stringify({ schema: "aporia-irb-shield-v1", entries: [{ real: "Jane Doe" }] })),
        },
        {
          fileName: "u8_memo.md",
          bytes: enc(`Path ${fakeHome} key ${fakeKey} uri obsidian://zotflow?vault=PhD&key=1`),
        },
        {
          fileName: "u8_binary.pdf",
          bytes: pdfMagic,
        },
      ],
      analyticsFiles: [
        {
          fileName: "chart.svg",
          bytes: enc(`<svg><text>${fakeHome} ${fakeKey}</text></svg>`),
        },
      ],
      chronicleFiles: [
        {
          fileName: "Study Chronicle.md",
          bytes: enc(`# Chronicle\nLocal: ${fakeHome}\n`),
        },
      ],
    });
    const shareZip = triageCore.readZipEntries(shareKit.zipBytes);
    const u8Json = shareZip.getText(shareKit.files.find((f) => f.endsWith("u8_config.json")));
    const u8Md = shareZip.getText(shareKit.files.find((f) => f.endsWith("u8_memo.md")));
    const u8Svg = shareZip.getText(shareKit.files.find((f) => f.endsWith("chart.svg")));
    const u8Chron = shareZip.getText(shareKit.files.find((f) => f.endsWith("Study Chronicle.md")));
    assert.equal(u8Json.includes("Jane Doe"), false, "Uint8Array .json IRB store redacted");
    assert.equal(u8Md.includes(fakeKey) || u8Md.includes("Google Drive") || u8Md.includes("obsidian://"), false, "Uint8Array .md scrubbed");
    assert.equal(u8Svg.includes(fakeKey) || u8Svg.includes("Google Drive"), false, "Uint8Array .svg scrubbed");
    assert.equal(u8Chron.includes("Google Drive"), false, "Uint8Array chronicle .md scrubbed");
    assert.deepEqual(
      Array.from(shareZip.getBytes(shareKit.files.find((f) => f.endsWith("u8_binary.pdf")))),
      Array.from(pdfMagic),
      "Uint8Array binary .pdf untouched"
    );
  });

  it("W2-FA-61 & W2-FA-74: Aporia Atelier branding across SVGs/PDFs/Handyman and NaN-safe IRR & Donut SVG math", () => {
    const stats = cc.computeCorpusTriageStats({ papers: [], taxonomy: { slots: cc.DEFAULT_SLOTS } });
    const legacyChart = cc.renderTriageAnalyticsSVG(stats, { theme: "dark", dateISO: "2026-12-24" });
    assert.ok(legacyChart.svg.includes("Aporia Atelier Command Center"));
    assert.equal(/Researcher Suite/i.test(legacyChart.svg), false);

    for (const ch of cc.ANALYTICS_CHARTS) {
      const rendered = cc.renderAnalyticsChartSVG(ch.id, stats, { taxonomy: { slots: cc.DEFAULT_SLOTS }, theme: "dark", dateISO: "2026-12-24" });
      assert.equal(/Researcher Suite/i.test(rendered.svg), false, `${ch.id} has zero legacy Researcher Suite text`);
    }
    const pdfRes = cc.renderAnalyticsChartPDF("coding_balance", stats, { taxonomy: { slots: cc.DEFAULT_SLOTS }, dateISO: "2026-12-24" });
    const pdfStr = new TextDecoder("latin1").decode(pdfRes.bytes);
    assert.ok(pdfStr.includes("Aporia Atelier Command Center"));
    assert.equal(/Researcher Suite/i.test(pdfStr), false);
    assert.equal(cc.HANDYMAN_CATEGORIES.some((c) => /Researcher Suite/i.test(c.desc)), false);

    // W2-FA-74: Defensive SVG math on empty/malformed IRR & Donut inputs
    const emptyIrr = cc.renderIrrConfusionMatrixSVG({});
    assert.equal(/NaN|undefined|Infinity/.test(emptyIrr.svg), false, "renderIrrConfusionMatrixSVG({}) emits zero NaN/undefined");
    const nanIrr = cc.renderIrrConfusionMatrixSVG({
      kappa: NaN,
      percentAgreement: Infinity,
      N_coders: undefined,
      N_units: NaN,
      matrixMode: "cohen-2-coder",
      perSlot: [null, { slot: 1, kappa: NaN }, { slot: 2, kappa: Infinity }],
    });
    assert.equal(/NaN|undefined|Infinity/.test(nanIrr.svg), false, "malformed IRR object emits zero NaN/undefined");

    assert.equal(cc.buildDonutSliceSvgPath(NaN, 100, 50, 20, 0, Math.PI), "");
    assert.equal(cc.buildDonutSliceSvgPath(100, Infinity, 50, 20, 0, Math.PI), "");
    assert.equal(cc.buildDonutSliceSvgPath(100, 100, 50, 20, NaN, Math.PI), "");
    assert.equal(cc.buildDonutSliceSvgPath(100, 100, -10, 5, 0, Math.PI), "");
    const goodDonut = cc.buildDonutSliceSvgPath(100, 100, 50, 20, 0, Math.PI);
    assert.ok(goodDonut.startsWith("M ") && goodDonut.endsWith("Z") && !/NaN|Infinity/.test(goodDonut));
  });

  it("Qualitative Studio inductive .qdc & .md codebook bundles into /01_Codebook/ and parses cleanly in Co-Author Diff without slot collision", () => {
    const sampleQdc = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<CodeBook xmlns="urn:QDA-XML:codebook:1.0" origin="Qualitative Studio (Aporia Atelier)">',
      "  <Codes>",
      '    <Code guid="c1" name="authenticity" isCodable="true" color="#E879F9">',
      "      <Description>Perceptual &amp; indexical authenticity cues</Description>",
      '      <Code guid="c2" name="verisimilitude" isCodable="true" color="#38BDF8"/>',
      "    </Code>",
      '    <Code guid="c3" name="curatorial_trust" isCodable="true" color="#34D399"/>',
      "  </Codes>",
      "</CodeBook>",
      "",
    ].join("\n");
    const sampleMdIdx = [
      "# Qualitative Studio — Inductive Hierarchical Codebook",
      "",
      "| Code Path | Color | Direct | Subtree | Description |",
      "| :--- | :---: | :---: | :---: | :--- |",
      "| `#authenticity` | `#E879F9` | 4 | 6 | Perceptual & indexical authenticity cues |",
      "| `#authenticity/verisimilitude` | `#38BDF8` | 2 | 2 | — |",
      "| `#curatorial_trust` | `#34D399` | 5 | 5 | Institutional custody |",
      "",
    ].join("\n");

    // 1. Standalone Qualitative Studio .qdc parses without throwing "No palette slots found" and does NOT overwrite 9-slot palette
    const parsedStandalone = cc.parseColleagueImportPayload(sampleQdc, { triageCore });
    assert.equal(parsedStandalone.format, "qualitative-studio-qdc");
    assert.equal(parsedStandalone.palette, null);
    assert.equal(parsedStandalone.qualitativeCodes.length, 3);
    assert.equal(parsedStandalone.qualitativeCodes[1].path, "authenticity/verisimilitude");

    const diffStandalone = cc.diffMethodologyImport({ palette: cc.DEFAULT_SLOTS, objectives: [] }, parsedStandalone);
    assert.equal(diffStandalone.slots.length, 0);
    assert.equal(diffStandalone.qualitativeCodes.length, 3);
    assert.equal(diffStandalone.summary.qualitativeCodeCount, 3);
    assert.equal(diffStandalone.summary.hasChanges, true);

    // 2. Markdown Codebook Index (.md) also parses cleanly into qualitativeCodes + REFI-QDA XML
    const parsedMd = cc.parseColleagueImportPayload(sampleMdIdx, { triageCore });
    assert.equal(parsedMd.format, "qualitative-codebook-md");
    assert.equal(parsedMd.qualitativeCodes.length, 3);
    assert.ok(parsedMd.qualitativeCodebookXml.includes("<CodeBook"));

    // 3. Share Kit preview + ZIP bundle includes Qualitative_Studio_Codebook.qdc & Qualitative_Codebook_Index.md in /01_Codebook/
    const basePack = cc.normalizeStudyPack({
      name: "Mixed Methods Authenticity Study",
      version: "1.0",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "o1", name: "Provenance Cueing", objective: "Explore framing." }],
    });
    const qualPayload = { codeCount: 3, qdcXml: sampleQdc, markdownIndex: sampleMdIdx };
    const preview = cc.buildShareKitZipPreviewTree(basePack, {
      dateISO: "2026-12-24",
      includeQdc: true,
      qualitativeCodebook: qualPayload,
    });
    assert.ok(preview.allPaths.includes("01_Codebook/Codebook_CAQDAS.qdc"));
    assert.ok(preview.allPaths.includes("01_Codebook/Qualitative_Studio_Codebook.qdc"));
    assert.ok(preview.allPaths.includes("01_Codebook/Qualitative_Codebook_Index.md"));

    const bundle = cc.buildColleagueShareBundle(basePack, {
      triageCore,
      dateISO: "2026-12-24",
      structuredLayout: true,
      includeQdc: true,
      qualitativeCodebook: qualPayload,
    });
    assert.equal(bundle.includedCounts.qualitativeCodes, 3);
    assert.ok(bundle.files.includes("01_Codebook/Qualitative_Studio_Codebook.qdc"));
    assert.ok(bundle.files.includes("01_Codebook/Qualitative_Codebook_Index.md"));

    // 4. Round-trip Colleague Share Kit .zip carries BOTH 9-slot/Objectives AND Qualitative Studio inductive codes
    const roundTrip = cc.parseColleagueImportPayload(bundle.zipBytes, { triageCore });
    assert.equal(roundTrip.format, "colleague-zip-kit");
    assert.equal(roundTrip.palette.length, 9);
    assert.equal(roundTrip.objectives.length, 1);
    assert.equal(roundTrip.qualitativeCodes.length, 3);
    assert.ok(roundTrip.qualitativeCodebookXml.includes('name="verisimilitude"'));
  });

  it("B2-W1-QL-01, B2-W1-QL-08 & B2-W1-ZM-08: auto-synthesizes Qualitative_Codebook_Index.md, diffs inductive .qdc trees (added/renamed/recolored/deleted), and chunks 350k+ NotebookLM packets with full scrubbing", () => {
    const curQdc = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<CodeBook xmlns="urn:QDA-XML:codebook:1.0" origin="Qualitative Studio (Aporia Atelier)">',
      "  <Codes>",
      '    <Code guid="guid-auth-1" name="authenticity" isCodable="true" color="#E879F9">',
      "      <Description>Core authenticity framing</Description>",
      '      <Code guid="guid-prov-2" name="provenance" isCodable="true" color="#38BDF8"/>',
      '      <Code guid="guid-obs-3" name="obsolete_branch" isCodable="true" color="#94A3B8"/>',
      "    </Code>",
      "  </Codes>",
      "</CodeBook>",
    ].join("\n");
    const incQdc = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<CodeBook xmlns="urn:QDA-XML:codebook:1.0" origin="Qualitative Studio (Aporia Atelier)">',
      "  <Codes>",
      '    <Code guid="guid-auth-1" name="authenticity" isCodable="true" color="#10B981">',
      "      <Description>Core authenticity framing</Description>",
      '      <Code guid="guid-prov-2" name="chain-of-custody" isCodable="true" color="#38BDF8"/>',
      '      <Code guid="guid-ai-4" name="ai-disclosure" isCodable="true" color="#F59E0B"/>',
      "    </Code>",
      "  </Codes>",
      "</CodeBook>",
    ].join("\n");

    // 1. B2-W1-QL-01: Zotero raw .qdc without markdownIndex auto-synthesizes Qualitative_Codebook_Index.md in preview & ZIP
    const basePack = cc.normalizeStudyPack({ name: "Zotero Parity Pack", palette: cc.DEFAULT_SLOTS, objectives: [] });
    const zotPreview = cc.buildShareKitZipPreviewTree(basePack, {
      dateISO: "2026-12-24",
      includeQdc: true,
      qualitativeCodebook: { codeCount: 3, qdcXml: incQdc },
    });
    assert.ok(zotPreview.allPaths.includes("01_Codebook/Qualitative_Studio_Codebook.qdc"));
    assert.ok(zotPreview.allPaths.includes("01_Codebook/Qualitative_Codebook_Index.md"));
    const zotBundle = cc.buildColleagueShareBundle(basePack, {
      triageCore,
      dateISO: "2026-12-24",
      structuredLayout: true,
      includeQdc: true,
      qualitativeCodebook: { codeCount: 3, qdcXml: incQdc },
    });
    assert.ok(zotBundle.files.includes("01_Codebook/Qualitative_Codebook_Index.md"));
    const zEntries = triageCore.readZipEntries(zotBundle.zipBytes);
    const synthMd = zEntries.getText("01_Codebook/Qualitative_Codebook_Index.md");
    assert.ok(synthMd.includes("`#authenticity/chain-of-custody`") && synthMd.includes("`#10B981`"));

    // 2. B2-W1-QL-08: Inductive .qdc diff classifies recolored, renamed (by guid), added, and deleted
    const parsedInc = cc.parseColleagueImportPayload(incQdc, { triageCore });
    const diffRes = cc.diffMethodologyImport(
      { palette: cc.DEFAULT_SLOTS, objectives: [], qualitativeCodebookXml: curQdc },
      parsedInc
    );
    assert.equal(diffRes.qualitativeDiffSummary.recolored, 1);
    assert.equal(diffRes.qualitativeDiffSummary.renamed, 1);
    assert.equal(diffRes.qualitativeDiffSummary.added, 1);
    assert.equal(diffRes.qualitativeDiffSummary.deleted, 1);
    assert.equal(diffRes.summary.qualitativeChanges, 4);
    assert.equal(diffRes.summary.totalChanges, 4);

    // Non-.qdc palette import must NOT report existing local inductive codes as deleted
    const palOnlyDiff = cc.diffMethodologyImport(
      { palette: cc.DEFAULT_SLOTS, objectives: [], qualitativeCodebookXml: curQdc },
      { format: "palette-json", title: "Palette Only", palette: cc.DEFAULT_SLOTS, objectives: [] }
    );
    assert.equal(palOnlyDiff.summary.qualitativeChanges, 0);
    assert.equal(palOnlyDiff.qualitativeCodeDiffs.length, 0);

    // 3. B2-W1-ZM-08: 120-item (>350k words) NotebookLM compilation splits <=350k per part and scrubs paths/emails/keys/IRB
    const bigPassage = new Array(660).fill("empirical provenance verification boundary artifact").join(" ");
    const fakeSk = "sk-ant-" + "api03-SECRETTOKEN1234567890ABCDEF";
    const fakePath = "/" + "Users/Jane Doe/Secret Vault/interview.md";
    const nlmItems = Array.from({ length: 120 }, (_, i) => ({
      citekey: `scholar${2000 + i}study`,
      title: `Paper ${i + 1} (${fakePath})`,
      highlights: [
        {
          slot: "4",
          pageLabel: String((i % 25) + 1),
          text: `${bigPassage} Contact alice.researcher@example.org token ${fakeSk} Participant Maria Santos.`,
        },
      ],
    }));
    const nlmRes = cc.compileNotebookLMStudioPacket(nlmItems, {
      taxonomy: { slots: cc.DEFAULT_SLOTS },
      scopeName: "Large Collection",
      maxWordsPerPart: 350000,
      scrubPrivacy: true,
      irbScrubber: (txt) => txt.replace(/Maria Santos/g, "[P04]"),
      dateISO: "2026-12-24",
    });
    assert.ok(nlmRes.parts.length >= 2, "390k+ word collection splits into >=2 parts");
    for (const pt of nlmRes.parts) {
      assert.ok(pt.words <= 350000, `Part ${pt.index} words (${pt.words}) <= 350,000`);
      assert.equal(pt.markdown.includes("Jane Doe"), false, "Spaced user path scrubbed");
      assert.equal(pt.markdown.includes("alice.researcher@example.org"), false, "Email scrubbed");
      assert.equal(pt.markdown.includes("SECRETTOKEN1234567890"), false, "API key scrubbed");
      assert.equal(pt.markdown.includes("Maria Santos"), false, "IRB participant pseudonymized");
      assert.ok(/\[p\.\s*\d+\s*\|\s*@scholar\d+study\]/.test(pt.markdown), "[p. X | @citekey] anchor preserved");
    }
  });

  it("Avionics Package Builder: inferResearchAssetStageCode classifies L0..L5 stages & renderPackageBuilderTelemetrySVG renders pure-vector 6-bay arc gauge", () => {
    assert.equal(typeof cc.inferResearchAssetStageCode, "function");
    assert.equal(typeof cc.renderPackageBuilderTelemetrySVG, "function");

    for (const rec of cc.SHARE_KIT_RECIPES) {
      assert.ok(rec.shortSubtitle && rec.baysLabel && Array.isArray(rec.bays), `Recipe ${rec.id} carries Avionics metadata`);
    }

    assert.deepEqual(cc.inferResearchAssetStageCode({ category: "refi_qda", ext: ".qdc" }), { code: "L1.5", tone: "l15", label: "Qualitative Studio" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ category: "matrix_prisma", fileName: "Synthesis_Matrix.base" }), { code: "L3", tone: "l3", label: "Constellation" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ category: "manuscript", ext: ".docx" }), { code: "L3.5", tone: "l35", label: "Evidence Loom" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ category: "study_chronicle", fileName: "Chronicle.md" }), { code: "L0–L5", tone: "l3", label: "Study Chronicle" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ fileName: "Citation_Provenance_Audit.md" }), { code: "L4", tone: "l4", label: "Citation Provenance" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ fileName: "Atelier_Organon_Debate.md" }), { code: "L5", tone: "l5", label: "Atelier Organon" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ fileName: "Sentinel_Hygiene_Report.md" }), { code: "L0", tone: "l0", label: "Library Sentinel" });
    assert.deepEqual(cc.inferResearchAssetStageCode({ category: "visual_book", ext: ".svg" }), { code: "L2", tone: "l2", label: "Taxonomy Triage" });
    assert.equal(cc.applyShareKitRecipe(cc.createDefaultShareKitCart(), "advisor_briefing").activeRecipe, "advisor_update");
    assert.equal(cc.applyShareKitRecipe(cc.createDefaultShareKitCart(), "peer_review_appendix").activeRecipe, "peer_review_supplement");

    const basePack = cc.normalizeStudyPack({
      name: "Avionics Flight Test",
      palette: cc.DEFAULT_SLOTS,
      objectives: [{ id: "o1", name: "Lens A", color: "#38BDF8", enabled: true }],
    });
    const fullTree = cc.buildShareKitZipPreviewTree(basePack, {
      dateISO: "2026-12-30",
      includeQdc: true,
      includeHtml: true,
      includeObjectives: true,
      includeNlmPrompts: true,
      selectedAssets: [{ id: "a1", fileName: "Study1.md", scopeName: "Study 1", sizeBytes: 4096 }],
      includeExecutivePoster: true,
      includeStudyChronicle: true,
      chronicleFiles: [{ name: "Active_Study_Chronicle.md", sizeBytes: 3200 }],
    });
    const svgDark = cc.renderPackageBuilderTelemetrySVG(fullTree, { theme: "dark", strippedCount: 3, blockedIrbCount: 0 });
    const svgLight = cc.renderPackageBuilderTelemetrySVG({ folders: [], totalFiles: 1 }, { theme: "light" });

    assert.ok(svgDark.startsWith("<svg") && svgDark.includes('viewBox="0 0 156 72"'));
    assert.ok(svgDark.includes("6/6 BAYS"));
    assert.ok(svgDark.includes("3 SCRUB"));
    assert.ok(!/NaN|undefined|onclick\s*=/i.test(svgDark));

    assert.ok(svgLight.startsWith("<svg") && svgLight.includes("0/6 BAYS"));
    assert.ok(svgLight.includes("IRB · 0 LEAKS"));
    assert.ok(!/NaN|undefined|onclick\s*=/i.test(svgLight));
  });
});
