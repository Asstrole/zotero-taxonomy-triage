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
      "00_START_HERE.md",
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
});
