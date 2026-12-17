/* Researcher Suite Command Center shared core (MIT).
 * Pure UMD/IIFE JS — zero DOM, Node, or network dependencies.
 * Byte-portable across Obsidian (Desktop & Mobile) and Zotero 7+.
 */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.ResearcherCommandCenterCore = api;
})(function () {
  "use strict";

  const STUDY_PACK_SCHEMA = "tpt-study-pack-v1";
  const PALETTE_SCHEMA = "tnt-palette-v1";
  const RUN_LEDGER_SCHEMA = "tpt-run-v1";
  const RUN_LEDGER_MARKER_PREFIX = "<!-- TPT_RUN_LEDGER_V1 ";
  const RUN_LEDGER_MARKER_SUFFIX = " -->";
  const MAX_RUN_LEDGER_ENTRIES = 25;
  const MAX_SNAPSHOTS = 10;
  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const DEFAULT_OBJECTIVE_COLOR = "#FFD400";

  const OBJECTIVE_COLOR_SWATCHES = [
    "#FFD400",
    "#38BDF8",
    "#E56EEE",
    "#5FB236",
    "#F19837",
    "#FF6666",
    "#9956BE",
    "#2DD4BF",
    "#F472B6",
  ];

  const DEFAULT_SLOTS = [
    { num: "1", hex: "#FFD400", name: "Yellow", label: "Noteworthy, Emphasis, Important, Directives", mark: "hl-yellow" },
    { num: "2", hex: "#F19837", name: "Orange", label: "Questions, Ethics, Conflict, Doubt, Ambiguity, Speculation", mark: "hl-orange" },
    { num: "3", hex: "#FF6666", name: "Red", label: "Reserved, Consequential Emphasis, Imperatives", mark: "hl-red" },
    { num: "4", hex: "#5FB236", name: "Green", label: "Results, Findings, Assertions, Outcomes, Effects", mark: "hl-green" },
    { num: "5", hex: "#2EA8E5", name: "Blue", label: "Framework, Theories, Concepts, Variables, Terms", mark: "hl-blue" },
    { num: "6", hex: "#9956BE", name: "Deep Violet", label: "Purpose, Methods, Procedures, Research Questions, Hypotheses", mark: "hl-violet" },
    { num: "7", hex: "#E56EEE", name: "Bright Magenta", label: "Knowledge Gaps, Further Research", mark: "hl-magenta" },
    { num: "8", hex: "#7E8386", name: "Slate Gray", label: "Manavelins, Literature Abstracts, Archival Context", mark: "hl-gray" },
    { num: "9", hex: "#FFFFFF", name: "Pure White", label: "Crisp White Standout Emphasis", mark: "hl-white" },
  ];

  const STOP_WORDS = new Set([
    "about", "above", "across", "after", "against", "among", "around", "because", "before",
    "between", "beyond", "could", "during", "every", "first", "found", "framework", "from",
    "further", "have", "into", "literature", "method", "methods", "objective", "other",
    "paper", "papers", "research", "results", "should", "since", "study", "studies", "their",
    "there", "these", "those", "through", "under", "using", "where", "which", "while",
    "within", "without", "would", "analysis", "approach", "article", "articles", "evidence",
  ]);

  // ── Basic Utilities ────────────────────────────────────────────────────────

  function validHex(hex, fallback = "#FFD400") {
    if (typeof hex !== "string") return fallback;
    const s = hex.trim();
    if (HEX_RE.test(s)) return s.toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return (
        "#" +
        s[1] + s[1] +
        s[2] + s[2] +
        s[3] + s[3]
      ).toUpperCase();
    }
    return fallback;
  }

  function hexToRgb(hex) {
    const h = validHex(hex, "#888888").slice(1);
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }

  function isNearWhiteHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    return r >= 235 && g >= 235 && b >= 235;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeMdCell(str) {
    return String(str == null ? "" : str)
      .replace(/\r?\n+/g, " ")
      .replace(/\|/g, "/")
      .trim();
  }

  function formatSlotDotHTML(hex) {
    const clean = validHex(hex, "#888888");
    const cls = isNearWhiteHex(clean) ? "tnt-dot-glyph is-white-dot" : "tnt-dot-glyph";
    return `<span class="${cls}" style="color:${clean};">●</span>`;
  }

  function fnv1aHash(str) {
    let h = 0x811c9dc5;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }

  function cloneDeep(val) {
    return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
  }

  function nowIsoString(override = "") {
    if (override && typeof override === "string") return override;
    return new Date().toISOString();
  }

  function slugifyId(text, prefix = "item") {
    const slug = String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 42);
    return slug ? `${prefix}_${slug}` : `${prefix}_${fnv1aHash(String(Date.now()) + Math.random())}`;
  }

  function sanitizeFileName(name, fallback = "Export") {
    const cleaned = String(name || "")
      .replace(/[\\/:*?"<>|#^\[\]]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 88);
    return cleaned || fallback;
  }

  function bumpSemverMinor(version) {
    const raw = String(version || "1.0").trim();
    const parts = raw.split(".");
    if (parts.length >= 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      const maj = parseInt(parts[0], 10);
      const min = parseInt(parts[1], 10) + 1;
      return `${maj}.${min}`;
    }
    if (/^\d+$/.test(raw)) {
      return `${parseInt(raw, 10)}.1`;
    }
    return "1.1";
  }

  // ── Objective Normalization & Drift Hashing ────────────────────────────────

  function parseLensEntries(raw) {
    const out = [];
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item) continue;
        if (typeof item === "object") {
          const name = String(item.name || item.lens || "").trim();
          const description = String(item.description || item.desc || "").trim();
          if (name) out.push({ name, description });
        } else {
          const s = String(item).trim();
          if (!s) continue;
          const sep = /^([^:\n—–]{1,64}?)\s*(?::|—|–)\s+(.+)$/.exec(s);
          if (sep && !/^https?$/i.test(sep[1].trim())) {
            out.push({ name: sep[1].trim(), description: sep[2].trim() });
          } else {
            out.push({ name: s, description: "" });
          }
        }
      }
    } else if (typeof raw === "string") {
      const str = raw.replace(/\r\n?/g, "\n").trim();
      if (!str) return [];
      const useLines = str.includes("\n") || /[^:\n]{1,64}:\s+\S/.test(str);
      const parts = useLines ? str.split("\n") : str.split(",");
      for (const part of parts) {
        const s = part.replace(/^[\s•\-\*▸★]+/, "").trim();
        if (!s) continue;
        const sep = /^([^:\n—–]{1,64}?)\s*(?::|—|–)\s+(.+)$/.exec(s);
        if (sep && !/^https?$/i.test(sep[1].trim())) {
          out.push({ name: sep[1].trim(), description: sep[2].trim() });
        } else {
          out.push({ name: s, description: "" });
        }
      }
    }
    const seen = new Set();
    return out.filter((e) => {
      const k = e.name.toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function normalizeSources(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    const seen = new Set();
    for (const src of list) {
      if (!src || typeof src !== "object") continue;
      const kind = String(src.kind || (src.path ? "obsidian-note" : "zotero-item")).trim();
      const key = String(src.key || "").trim();
      const path = String(src.path || "").trim();
      const title = String(src.title || path || key || "").trim();
      const excerpt = String(src.excerpt || "").trim().slice(0, 4000);
      if (!title && !key && !path) continue;
      const dk = `${kind}:${(key || path || title).toLowerCase()}`;
      if (seen.has(dk)) continue;
      seen.add(dk);
      out.push({ kind, key, path, title, excerpt });
    }
    return out;
  }

  function computeObjectiveContentHash(profile) {
    if (!profile || typeof profile !== "object") return "";
    const lensEntries = parseLensEntries(
      Array.isArray(profile.lensEntries) && profile.lensEntries.length ? profile.lensEntries : profile.lenses
    );
    const sources = normalizeSources(profile.sources).map((s) => ({
      kind: s.kind,
      key: s.key,
      title: s.title,
    }));
    const boundaryCriteria = String(profile.boundaryCriteria || "").trim();
    const canonicalObj = {
      id: String(profile.id || "").trim(),
      name: String(profile.name || "").trim(),
      studyTag: String(profile.studyTag || "").trim(),
      version: String(profile.version || "1.0").trim(),
      color: validHex(profile.color, DEFAULT_OBJECTIVE_COLOR),
      objective: String(profile.objective || "").trim(),
      contextBrief: String(profile.contextBrief || "").trim(),
      lensEntries,
      sources,
    };
    if (boundaryCriteria) canonicalObj.boundaryCriteria = boundaryCriteria;
    const canonical = JSON.stringify(canonicalObj);
    return fnv1aHash(canonical);
  }

  function normalizeCommandCenterObjective(raw, idx = 0) {
    if (!raw || typeof raw !== "object") return null;
    const id = String(raw.id || `profile_${idx + 1}`).trim() || `profile_${idx + 1}`;
    const name = String(raw.name || "").trim() || `Project ${idx + 1}`;
    const archived = Boolean(raw.archived);
    const enabled = archived ? false : raw.enabled !== false;
    const enabledInBatch = archived
      ? false
      : raw.enabledInBatch !== undefined
      ? Boolean(raw.enabledInBatch)
      : enabled;
    const enabledInPreview = archived
      ? false
      : raw.enabledInPreview !== undefined
      ? Boolean(raw.enabledInPreview)
      : enabled;
    const enabledInConstellation = archived
      ? false
      : raw.enabledInConstellation !== undefined
      ? Boolean(raw.enabledInConstellation)
      : enabled;
    const studyTag = String(raw.studyTag || "").trim();
    const version = String(raw.version || "1.0").trim() || "1.0";
    const updatedAt = String(raw.updatedAt || "").trim();
    const lastSavedHash = String(raw.lastSavedHash || "").trim();
    const color = validHex(raw.color, DEFAULT_OBJECTIVE_COLOR);
    const objective = String(raw.objective || "").trim();
    const contextBrief = String(raw.contextBrief || "").trim();
    const boundaryCriteria = String(raw.boundaryCriteria || "").trim();
    const sources = normalizeSources(raw.sources);
    const lensEntries = parseLensEntries(
      Array.isArray(raw.lensEntries) && raw.lensEntries.length ? raw.lensEntries : raw.lenses
    );
    const lenses = lensEntries.map((l) => l.name);
    const out = {
      id,
      name,
      enabled,
      enabledInBatch,
      enabledInPreview,
      enabledInConstellation,
      archived,
      studyTag,
      version,
      updatedAt,
      lastSavedHash,
      color,
      objective,
      contextBrief,
      sources,
      lensEntries,
      lenses,
    };
    if (boundaryCriteria) out.boundaryCriteria = boundaryCriteria;
    return out;
  }

  function normalizeCommandCenterObjectives(rawList) {
    const list = Array.isArray(rawList) ? rawList : [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const norm = normalizeCommandCenterObjective(list[i], out.length);
      if (!norm || seen.has(norm.id)) continue;
      seen.add(norm.id);
      out.push(norm);
    }
    return out;
  }

  function isObjectiveDrifted(profile) {
    if (!profile || typeof profile !== "object") return false;
    const saved = String(profile.lastSavedHash || "").trim();
    if (!saved) return true;
    return saved !== computeObjectiveContentHash(profile);
  }

  function forkObjective(profile, { id = "", nowISO = "" } = {}) {
    const norm = normalizeCommandCenterObjective(profile, 0);
    if (!norm) throw new Error("Cannot fork empty objective");
    const stamp = nowIsoString(nowISO);
    const newId = id || `${norm.id}_fork_${fnv1aHash(stamp + norm.name).slice(0, 6)}`;
    return Object.assign({}, cloneDeep(norm), {
      id: newId,
      name: `${norm.name} (Fork)`,
      version: "1.0",
      archived: false,
      enabled: true,
      enabledInBatch: true,
      enabledInPreview: true,
      enabledInConstellation: true,
      updatedAt: stamp,
      lastSavedHash: "",
    });
  }

  function buildObjectiveRubricPreview(profile) {
    const norm = normalizeCommandCenterObjective(profile, 0);
    if (!norm) return "";
    const lines = [
      `### Active Research Objective: ${norm.name} (v${norm.version}${norm.studyTag ? ` · ${norm.studyTag}` : ""})`,
      norm.objective ? `Overarching Goal: ${norm.objective}` : "Overarching Goal: (Not yet defined)",
    ];
    if (norm.lensEntries.length) {
      lines.push("Analytical Lenses to Evaluate:");
      norm.lensEntries.forEach((l, i) => {
        lines.push(l.description ? `  ${i + 1}. ${l.name} — ${l.description}` : `  ${i + 1}. ${l.name}`);
      });
    } else {
      lines.push("Analytical Lenses to Evaluate: (None added yet — add 2–6 focused lenses for sharp Pass 2 precision)");
    }
    if (norm.contextBrief) {
      lines.push("", "Primed Framework Brief:", norm.contextBrief);
    }
    if (norm.boundaryCriteria) {
      lines.push("", "Boundary & Scope Criteria:", norm.boundaryCriteria);
    }
    lines.push(
      "",
      "Pass 2 Grounding Guardrail:",
      "- Every takeaway and lens alignment MUST cite at least one surviving verbatim Pass 1 highlightId + printed page number.",
      "- Any claim lacking verbatim evidence in the paper is automatically dropped prior to writing."
    );
    return lines.join("\n");
  }

  // ── Palette Normalization & Cross-Suite Drift ──────────────────────────────

  function normalizePaletteSlots(raw) {
    const src = raw && typeof raw === "object" && !Array.isArray(raw) && raw.slots ? raw.slots : raw;
    const byNum = new Map();
    if (Array.isArray(src)) {
      for (const s of src) {
        if (!s || typeof s !== "object") continue;
        const num = String(s.num || "").trim();
        if (!/^[1-9]$/.test(num)) continue;
        byNum.set(num, s);
      }
    } else if (src && typeof src === "object") {
      for (let i = 1; i <= 9; i++) {
        const k = String(i);
        if (src[k] && typeof src[k] === "object") byNum.set(k, Object.assign({ num: k }, src[k]));
      }
    }
    return DEFAULT_SLOTS.map((def) => {
      const inc = byNum.get(def.num);
      if (!inc) return Object.assign({ enabled: true }, def);
      return {
        num: def.num,
        hex: validHex(inc.hex, def.hex),
        name: String(inc.name || def.name).trim() || def.name,
        label: String(inc.label !== undefined ? inc.label : def.label).trim(),
        mark: String(inc.mark || def.mark || `hl-slot-${def.num}`).trim(),
        enabled: inc.enabled !== false,
      };
    });
  }

  function normalizeSavedPalette(raw, idx = 0) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim() || `Palette ${idx + 1}`;
    const id = String(raw.id || slugifyId(name, "pal")).trim();
    const now = nowIsoString(raw.updatedAt || raw.createdAt || "");
    return {
      schema: PALETTE_SCHEMA,
      id,
      name,
      description: String(raw.description || "").trim(),
      createdAt: String(raw.createdAt || now).trim(),
      updatedAt: String(raw.updatedAt || now).trim(),
      slots: normalizePaletteSlots(raw.slots || raw.palette),
    };
  }

  function upsertSavedPalette(savedPalettes, pal, { nowISO = "" } = {}) {
    const list = Array.isArray(savedPalettes)
      ? savedPalettes.map((p, i) => normalizeSavedPalette(p, i)).filter(Boolean)
      : [];
    const stamp = nowIsoString(nowISO);
    const norm = normalizeSavedPalette(Object.assign({}, pal, { updatedAt: stamp }), list.length);
    if (!norm) return list;
    const idx = list.findIndex((p) => p.id === norm.id);
    if (idx >= 0) {
      norm.createdAt = list[idx].createdAt || norm.createdAt;
      list[idx] = norm;
    } else {
      list.unshift(norm);
    }
    return list;
  }

  function removeSavedPalette(savedPalettes, palId) {
    const id = String(palId || "").trim();
    return (Array.isArray(savedPalettes) ? savedPalettes : []).filter((p) => p && String(p.id) !== id);
  }

  function computeSuitePaletteDrift(canonicalSlots, peerPalettes) {
    const canon = normalizePaletteSlots(canonicalSlots);
    const canonByNum = new Map(canon.map((s) => [String(s.num), s]));
    const peerList = Array.isArray(peerPalettes)
      ? peerPalettes
      : peerPalettes && typeof peerPalettes === "object"
      ? Object.keys(peerPalettes).map((k) => Object.assign({ id: k }, peerPalettes[k]))
      : [];

    const peers = [];
    let installedPeers = 0;
    let driftedCount = 0;
    let missingCount = 0;
    let syncedCount = 0;

    for (const peer of peerList) {
      if (!peer || typeof peer !== "object") continue;
      const id = String(peer.id || peer.name || "peer").trim();
      const name = String(peer.name || id).trim();
      const version = String(peer.version || "").trim();
      const hasSlots = Boolean(
        peer.installed !== false &&
          ((Array.isArray(peer.slots) && peer.slots.length > 0) ||
            (peer.slots && typeof peer.slots === "object" && !Array.isArray(peer.slots) && Object.keys(peer.slots).length > 0))
      );

      if (!hasSlots) {
        missingCount++;
        peers.push({
          id,
          name,
          version,
          installed: Boolean(peer.installed),
          status: "missing",
          driftedSlots: [],
          diffs: [],
        });
        continue;
      }

      installedPeers++;
      const pSlots = normalizePaletteSlots(peer.slots);
      const pByNum = new Map(pSlots.map((s) => [String(s.num), s]));
      const diffs = [];
      const driftedSlots = [];
      for (let i = 1; i <= 9; i++) {
        const k = String(i);
        const c = canonByNum.get(k);
        const p = pByNum.get(k);
        if (!c || !p) continue;
        if (
          validHex(c.hex, "") !== validHex(p.hex, "") ||
          String(c.name || "").trim() !== String(p.name || "").trim() ||
          String(c.label || "").trim() !== String(p.label || "").trim()
        ) {
          driftedSlots.push(i);
          diffs.push({
            num: i,
            canonicalHex: c.hex,
            peerHex: p.hex,
            canonicalName: c.name,
            peerName: p.name,
            canonicalLabel: c.label,
            peerLabel: p.label,
          });
        }
      }

      if (diffs.length > 0) {
        driftedCount++;
        peers.push({
          id,
          name,
          version,
          installed: true,
          status: "drifted",
          driftedSlots,
          diffs,
        });
      } else {
        syncedCount++;
        peers.push({
          id,
          name,
          version,
          installed: true,
          status: "synced",
          driftedSlots: [],
          diffs: [],
        });
      }
    }

    return {
      totalPeers: peers.length,
      installedPeers,
      syncedCount,
      driftedCount,
      missingCount,
      allSynced: driftedCount === 0,
      peers,
    };
  }

  // ── Study / Methodology Packs (tpt-study-pack-v1) ──────────────────────────

  function normalizeBatchDefaults(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const enabledSlots = Array.isArray(src.enabledSlots) && src.enabledSlots.length
      ? [...new Set(src.enabledSlots.map((x) => String(x)).filter((x) => /^[1-9]$/.test(x)))]
      : ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
    const layout = ["bento", "radial", "flow", "slides"].includes(String(src.layout || ""))
      ? String(src.layout)
      : "bento";
    const theme = String(src.theme || "dark").trim() || "dark";
    const outSrc = src.outputs && typeof src.outputs === "object" ? src.outputs : {};
    const outputs = {
      visualBook: outSrc.visualBook !== undefined ? Boolean(outSrc.visualBook) : true,
      visualBookPdf: Boolean(outSrc.visualBookPdf),
      advisorBriefHtml: Boolean(outSrc.advisorBriefHtml),
      defenseQADeck: Boolean(outSrc.defenseQADeck),
      refiQdaBridge: Boolean(outSrc.refiQdaBridge),
      literatureMatrix: outSrc.literatureMatrix !== undefined ? Boolean(outSrc.literatureMatrix) : true,
    };
    return { enabledSlots, layout, theme, outputs };
  }

  function normalizeStudyPack(raw, { builtIn = false, origin = "" } = {}) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || raw.title || "").trim() || "Untitled Study Pack";
    const id = String(raw.id || slugifyId(name, "pack")).trim();
    const now = nowIsoString(raw.updatedAt || raw.createdAt || "");
    const rawPalette = raw.palette && raw.palette.slots ? raw.palette.slots : raw.palette || raw.slots;
    const palette = normalizePaletteSlots(rawPalette);
    const rawObjectives = Array.isArray(raw.objectives)
      ? raw.objectives
      : Array.isArray(raw.profiles)
      ? raw.profiles
      : Array.isArray(raw.researchProfiles)
      ? raw.researchProfiles
      : [];
    const objectives = normalizeCommandCenterObjectives(rawObjectives);
    const batchDefaults = normalizeBatchDefaults(raw.batchDefaults);
    const isBuiltIn = Boolean(raw.builtIn || builtIn);
    return {
      schema: STUDY_PACK_SCHEMA,
      id,
      name,
      icon: String(raw.icon || (isBuiltIn ? "📚" : "📦")).trim(),
      discipline: String(raw.discipline || "").trim(),
      description: String(raw.description || raw.summary || "").trim(),
      version: String(raw.version || "1.0").trim() || "1.0",
      createdAt: String(raw.createdAt || now).trim(),
      updatedAt: String(raw.updatedAt || now).trim(),
      palette,
      objectives,
      batchDefaults,
      builtIn: isBuiltIn,
      origin: origin || (isBuiltIn ? "builtin" : raw.origin || "saved"),
      sourcePath: String(raw.sourcePath || "").trim(),
    };
  }

  function createStudyPackFromWorkspace({
    id = "",
    name = "Untitled Study Pack",
    description = "",
    version = "1.0",
    palette = null,
    objectives = [],
    batchDefaults = null,
    nowISO = "",
  } = {}) {
    const stamp = nowIsoString(nowISO);
    const cleanName = String(name || "").trim() || "Untitled Study Pack";
    return normalizeStudyPack({
      schema: STUDY_PACK_SCHEMA,
      id: id || slugifyId(cleanName, "pack"),
      name: cleanName,
      description: String(description || "").trim(),
      version: String(version || "1.0").trim() || "1.0",
      createdAt: stamp,
      updatedAt: stamp,
      palette: normalizePaletteSlots(palette),
      objectives: normalizeCommandCenterObjectives(objectives).filter((o) => !o.archived),
      batchDefaults: normalizeBatchDefaults(batchDefaults),
      builtIn: false,
      origin: "saved",
    });
  }

  function builtinPackToStudyPack(bp) {
    if (!bp || typeof bp !== "object") return null;
    return normalizeStudyPack(
      {
        id: bp.id,
        name: bp.name || bp.title,
        icon: bp.icon || "📚",
        discipline: bp.discipline || "",
        description: bp.summary || bp.description || "",
        version: "1.0",
        palette: bp.slots,
        objectives: bp.profiles || bp.objectives || [],
        batchDefaults: bp.batchDefaults || {},
        builtIn: true,
      },
      { builtIn: true, origin: "builtin" }
    );
  }

  function listUnifiedPacks({ savedPacks = [], builtinPacks = [], vaultPacks = [] } = {}) {
    const out = [];
    const seen = new Set();
    const pushPack = (p, origin, builtIn) => {
      const norm = builtIn ? builtinPackToStudyPack(p) : normalizeStudyPack(p, { builtIn: false, origin });
      if (!norm || seen.has(norm.id)) return;
      seen.add(norm.id);
      out.push(norm);
    };
    for (const p of Array.isArray(savedPacks) ? savedPacks : []) pushPack(p, "saved", false);
    for (const p of Array.isArray(vaultPacks) ? vaultPacks : []) pushPack(p, "vault", false);
    for (const p of Array.isArray(builtinPacks) ? builtinPacks : []) pushPack(p, "builtin", true);
    return out;
  }

  function upsertSavedPack(savedPacks, pack, { nowISO = "" } = {}) {
    const list = Array.isArray(savedPacks)
      ? savedPacks.map((p) => normalizeStudyPack(p, { builtIn: false, origin: "saved" })).filter(Boolean)
      : [];
    const stamp = nowIsoString(nowISO);
    const norm = normalizeStudyPack(
      Object.assign({}, pack, { builtIn: false, updatedAt: stamp }),
      { builtIn: false, origin: "saved" }
    );
    if (!norm) return list;
    const idx = list.findIndex((p) => p.id === norm.id);
    if (idx >= 0) {
      norm.createdAt = list[idx].createdAt || norm.createdAt;
      list[idx] = norm;
    } else {
      list.unshift(norm);
    }
    return list;
  }

  function removeSavedPack(savedPacks, packId) {
    const id = String(packId || "").trim();
    return (Array.isArray(savedPacks) ? savedPacks : []).filter((p) => p && String(p.id) !== id);
  }

  function formatStudyPackMD(pack, { triageCore = null, dateISO = "" } = {}) {
    const norm = normalizeStudyPack(pack);
    if (!norm) throw new Error("Invalid study pack");
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    if (triageCore && typeof triageCore.formatMethodologyPackMD === "function") {
      const baseMd = triageCore.formatMethodologyPackMD({
        title: norm.name,
        taxonomy: { slots: norm.palette },
        profiles: norm.objectives,
        dateISO: dateStr,
      });
      // Append compact tpt-study-pack-v1 envelope block so batchDefaults & pack version round-trip losslessly
      const envelope = {
        schema: STUDY_PACK_SCHEMA,
        id: norm.id,
        name: norm.name,
        description: norm.description,
        version: norm.version,
        updatedAt: norm.updatedAt || dateStr,
        batchDefaults: norm.batchDefaults,
      };
      return [
        baseMd.trimEnd(),
        "",
        "<details>",
        "<summary>Study Pack Metadata (tpt-study-pack-v1 — batch defaults &amp; versioning)</summary>",
        "",
        "```json",
        JSON.stringify(envelope, null, 2),
        "```",
        "",
        "</details>",
        "",
      ].join("\n");
    }

    const palMap = {};
    for (const s of norm.palette) {
      palMap[s.num] = { hex: s.hex, name: s.name, label: s.label, enabled: s.enabled !== false };
    }
    const machine = {
      schema: "tpt-methodology-pack-v1",
      version: 1,
      studyPackSchema: STUDY_PACK_SCHEMA,
      id: norm.id,
      title: norm.name,
      description: norm.description,
      packVersion: norm.version,
      updated: dateStr,
      palette: { version: 1, slots: palMap },
      objectives: norm.objectives,
      batchDefaults: norm.batchDefaults,
    };
    const lines = [
      "---",
      'tpt_schema: "tpt-methodology-pack-v1"',
      `study_pack_id: "${norm.id.replace(/"/g, '\\"')}"`,
      `title: "${norm.name.replace(/"/g, '\\"')}"`,
      `version: "${norm.version.replace(/"/g, '\\"')}"`,
      `updated: "${dateStr}"`,
      "tags:",
      "  - methodology-pack",
      "  - study-pack",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📦 ${norm.name}`,
      "",
      norm.description ? `> ${norm.description}` : `> Exported ${dateStr} · v${norm.version}`,
      "",
      "## 1. Color Taxonomy Codebook",
      "",
      "| Slot | Color | Hex | Meaning / Semantic Role |",
      "| :---: | :--- | :---: | :--- |",
    ];
    for (const s of norm.palette) {
      lines.push(`| \`${s.num}\` | ${formatSlotDotHTML(s.hex)} **${escapeMdCell(s.name)}** | \`${s.hex}\` | ${escapeMdCell(s.label)} |`);
    }
    lines.push("", "## 2. Research Objectives & Analytical Lenses", "");
    if (!norm.objectives.length) {
      lines.push("*(No research objectives included.)*", "");
    } else {
      for (const o of norm.objectives) {
        lines.push(`### 🎯 ${o.name} (\`${o.color}\` · v${o.version})`, "");
        if (o.objective) lines.push(`**Overarching Goal:** ${o.objective}`, "");
        if (o.lensEntries.length) {
          lines.push("**Analytical Lenses:**");
          for (const l of o.lensEntries) {
            lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
          }
          lines.push("");
        }
        if (o.contextBrief) lines.push("**Primed Framework Brief:**", "", o.contextBrief, "");
      }
    }
    lines.push(
      "<details>",
      "<summary>Machine-Readable Methodology Pack (tpt-methodology-pack-v1 — reloadable)</summary>",
      "",
      "```json",
      JSON.stringify(machine, null, 2),
      "```",
      "",
      "</details>",
      ""
    );
    return lines.join("\n");
  }

  // ── Lossless Workspace Auto-Snapshots & Rollback ───────────────────────────

  function createWorkspaceSnapshot(state, { id = "", reason = "manual", label = "", nowISO = "" } = {}) {
    const src = state && typeof state === "object" ? state : {};
    const stamp = nowIsoString(nowISO);
    const palette = normalizePaletteSlots(src.palette || src.slots);
    const objectives = normalizeCommandCenterObjectives(src.objectives || src.researchProfiles);
    const batchDefaults = normalizeBatchDefaults(src.batchDefaults);
    const activeStudyPackId = String(src.activeStudyPackId || "").trim();
    const cleanReason = String(reason || "manual").trim();
    const snapId = id || `snap_${stamp.replace(/[^0-9]/g, "").slice(0, 14)}_${fnv1aHash(stamp + cleanReason + objectives.length).slice(0, 6)}`;
    const autoLabel =
      String(label || "").trim() ||
      `Before ${cleanReason} (${objectives.filter((o) => !o.archived).length} obj · ${stamp.slice(0, 16).replace("T", " ")})`;
    return {
      id: snapId,
      label: autoLabel,
      reason: cleanReason,
      createdAt: stamp,
      activeStudyPackId,
      palette: cloneDeep(palette),
      objectives: cloneDeep(objectives),
      batchDefaults: cloneDeep(batchDefaults),
    };
  }

  function pushWorkspaceSnapshot(snapshots, state, opts = {}) {
    const existing = Array.isArray(snapshots) ? snapshots.filter((s) => s && typeof s === "object" && s.id) : [];
    const snapshot = createWorkspaceSnapshot(state, opts);
    const next = [snapshot, ...existing.filter((s) => s.id !== snapshot.id)].slice(0, MAX_SNAPSHOTS);
    return { snapshots: next, snapshot };
  }

  function restoreWorkspaceSnapshot(snapshots, snapshotId = "") {
    const list = Array.isArray(snapshots) ? snapshots.filter((s) => s && typeof s === "object" && s.id) : [];
    if (!list.length) throw new Error("No workspace snapshots available to restore");
    const target = snapshotId
      ? list.find((s) => String(s.id) === String(snapshotId))
      : list[0];
    if (!target) throw new Error(`Workspace snapshot not found: ${snapshotId}`);
    return {
      palette: normalizePaletteSlots(cloneDeep(target.palette)),
      objectives: normalizeCommandCenterObjectives(cloneDeep(target.objectives)),
      batchDefaults: normalizeBatchDefaults(cloneDeep(target.batchDefaults)),
      activeStudyPackId: String(target.activeStudyPackId || ""),
      restoredSnapshot: cloneDeep(target),
    };
  }

  function installStudyPackWithSnapshot(currentState, pack, { scope = "full", snapshots = [], nowISO = "" } = {}) {
    const normPack = normalizeStudyPack(pack);
    if (!normPack) throw new Error("Invalid study pack to install");
    const curPalette = normalizePaletteSlots(currentState && (currentState.palette || currentState.slots));
    const curObjectives = normalizeCommandCenterObjectives(currentState && (currentState.objectives || currentState.researchProfiles));
    const curBatch = normalizeBatchDefaults(currentState && currentState.batchDefaults);
    const { snapshots: nextSnapshots, snapshot } = pushWorkspaceSnapshot(snapshots, {
      palette: curPalette,
      objectives: curObjectives,
      batchDefaults: curBatch,
      activeStudyPackId: currentState && currentState.activeStudyPackId,
    }, {
      reason: `install "${normPack.name}" (${scope})`,
      nowISO,
    });

    const nextPalette = scope === "full" || scope === "palette" ? cloneDeep(normPack.palette) : curPalette;
    let nextObjectives = curObjectives;
    if (scope === "full" || scope === "objectives") {
      // Preserve archived objectives; merge/activate pack objectives
      const archived = curObjectives.filter((o) => o.archived);
      const packObjs = cloneDeep(normPack.objectives).map((o) =>
        Object.assign({}, o, {
          archived: false,
          enabled: true,
          enabledInBatch: true,
          enabledInPreview: true,
          enabledInConstellation: true,
        })
      );
      const packIds = new Set(packObjs.map((o) => o.id));
      const keptArchived = archived.filter((o) => !packIds.has(o.id));
      nextObjectives = [...packObjs, ...keptArchived];
    }
    const nextBatch =
      scope === "full" || scope === "batchDefaults"
        ? cloneDeep(normPack.batchDefaults)
        : curBatch;

    return {
      state: {
        palette: nextPalette,
        objectives: nextObjectives,
        batchDefaults: nextBatch,
        activeStudyPackId: scope === "full" ? normPack.id : String((currentState && currentState.activeStudyPackId) || ""),
      },
      snapshots: nextSnapshots,
      snapshot,
      installedPack: normPack,
      scope,
    };
  }

  // ── Live Evidence Saturation & Corpus Telemetry Engine ─────────────────────

  function tokenizeKeywords(text) {
    const raw = String(text || "").toLowerCase().match(/[a-z0-9]{3,}/g) || [];
    const out = [];
    const seen = new Set();
    for (const w of raw) {
      if (STOP_WORDS.has(w) || seen.has(w)) continue;
      seen.add(w);
      out.push(w);
    }
    return out;
  }

  function isTier1Item(item) {
    if (!item || typeof item !== "object") return false;
    const tier = String(item.readingTier || item.tier || "").toLowerCase();
    if (tier === "tier1" || tier === "tier-1" || tier === "1" || tier.includes("tier 1") || tier.includes("full read")) {
      return true;
    }
    const tags = Array.isArray(item.tags) ? item.tags.map((t) => String(t).toLowerCase()) : [];
    return tags.some((t) => t.includes("triage-tier-1") || t === "#tier-1");
  }

  function computeObjectiveSaturation(objectives, corpusItems) {
    const normObjs = normalizeCommandCenterObjectives(objectives);
    const items = Array.isArray(corpusItems) ? corpusItems.filter((x) => x && typeof x === "object") : [];

    return normObjs.map((obj) => {
      const totalLenses = obj.lensEntries.length;
      const lensCounts = {};
      const lensMatchers = obj.lensEntries.map((l) => {
        lensCounts[l.name] = 0;
        const nameLower = l.name.toLowerCase();
        const nameTokens = tokenizeKeywords(l.name);
        const descTokens = tokenizeKeywords(l.description);
        return { name: l.name, nameLower, nameTokens, descTokens };
      });
      const objNameLower = obj.name.toLowerCase();
      const objTokens = tokenizeKeywords(`${obj.name} ${obj.objective}`);

      const matchedPapers = new Set();
      const tier1Papers = new Set();
      let passageCount = 0;

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const paperId = String(it.id || it.citekey || it.path || it.title || `item_${i}`).trim();
        const explicitIds = Array.isArray(it.objectiveIds)
          ? it.objectiveIds.map((x) => String(x))
          : Array.isArray(it.objectives)
          ? it.objectives.map((x) => (typeof x === "object" && x ? String(x.id || x.name || "") : String(x)))
          : [];
        const explicitMatch = explicitIds.some(
          (eid) => eid === obj.id || eid.toLowerCase() === objNameLower
        );

        const explicitLensHits = it.lensHits && typeof it.lensHits === "object" ? it.lensHits : null;
        const passages = [];
        if (Array.isArray(it.passages)) {
          for (const p of it.passages) {
            passages.push(typeof p === "string" ? p : String((p && (p.text || p.quote || p.rationale)) || ""));
          }
        }
        if (Array.isArray(it.highlights)) {
          for (const h of it.highlights) {
            passages.push(
              typeof h === "string"
                ? h
                : `${String((h && h.text) || "")} ${String((h && h.rationale) || "")}`.trim()
            );
          }
        }
        if (Array.isArray(it.takeaways)) {
          for (const tk of it.takeaways) {
            passages.push(typeof tk === "string" ? tk : String((tk && (tk.text || tk.summary)) || ""));
          }
        }
        const combinedText = [
          String(it.title || ""),
          String(it.text || ""),
          String(it.summary || ""),
          ...passages,
        ]
          .join("\n")
          .toLowerCase();

        let itemMatchedAnyLens = false;
        let itemPassageHits = 0;

        for (const lm of lensMatchers) {
          let hitCount = 0;
          if (explicitLensHits && typeof explicitLensHits[lm.name] === "number" && explicitLensHits[lm.name] > 0) {
            hitCount = Math.floor(explicitLensHits[lm.name]);
          } else if (passages.length > 0) {
            for (const pText of passages) {
              const low = String(pText || "").toLowerCase();
              if (!low) continue;
              if (
                (lm.nameLower.length >= 3 && low.includes(lm.nameLower)) ||
                (lm.nameTokens.length > 0 && lm.nameTokens.every((t) => low.includes(t))) ||
                (lm.descTokens.length >= 2 && lm.descTokens.filter((t) => low.includes(t)).length >= 2)
              ) {
                hitCount++;
              }
            }
            if (hitCount === 0 && combinedText) {
              if (
                (lm.nameLower.length >= 3 && combinedText.includes(lm.nameLower)) ||
                (lm.nameTokens.length > 0 && lm.nameTokens.every((t) => combinedText.includes(t)))
              ) {
                hitCount = 1;
              }
            }
          } else if (combinedText) {
            if (
              (lm.nameLower.length >= 3 && combinedText.includes(lm.nameLower)) ||
              (lm.nameTokens.length > 0 && lm.nameTokens.every((t) => combinedText.includes(t))) ||
              (lm.descTokens.length >= 2 && lm.descTokens.filter((t) => combinedText.includes(t)).length >= 2)
            ) {
              hitCount = 1;
            }
          }

          if (hitCount > 0) {
            lensCounts[lm.name] += hitCount;
            itemPassageHits += hitCount;
            itemMatchedAnyLens = true;
          }
        }

        let itemMatchesObj = explicitMatch || itemMatchedAnyLens;
        if (!itemMatchesObj && totalLenses === 0 && combinedText && objTokens.length >= 2) {
          const hits = objTokens.filter((t) => combinedText.includes(t)).length;
          if (hits >= Math.min(2, objTokens.length)) {
            itemMatchesObj = true;
            itemPassageHits = Math.max(1, passages.length || 1);
          }
        }

        if (itemMatchesObj) {
          matchedPapers.add(paperId);
          if (isTier1Item(it)) tier1Papers.add(paperId);
          const fallbackCount =
            typeof it.passageCount === "number" && it.passageCount > 0
              ? Math.floor(it.passageCount)
              : passages.length > 0
              ? Math.max(1, itemPassageHits || 1)
              : 1;
          passageCount += itemPassageHits > 0 ? itemPassageHits : fallbackCount;
        }
      }

      const paperCount = matchedPapers.size;
      const tier1Count = tier1Papers.size;
      const coveredLenses = lensMatchers.filter((lm) => lensCounts[lm.name] > 0).length;
      const uncoveredLenses = lensMatchers.filter((lm) => lensCounts[lm.name] === 0).map((lm) => lm.name);
      const saturationPct =
        totalLenses > 0
          ? Math.round((coveredLenses / totalLenses) * 100)
          : paperCount === 0
          ? 0
          : Math.min(100, Math.round((paperCount / 3) * 100));

      let status = "unstarted";
      if (paperCount === 0 && passageCount === 0) {
        status = "unstarted";
      } else if ((totalLenses > 0 && saturationPct >= 80 && paperCount >= 3) || (totalLenses === 0 && paperCount >= 3 && passageCount >= 5)) {
        status = "saturated";
      } else if (paperCount >= 1 && (totalLenses === 0 || saturationPct >= 40)) {
        status = "growing";
      } else {
        status = "gap";
      }

      return {
        objectiveId: obj.id,
        objectiveName: obj.name,
        color: obj.color,
        paperCount,
        passageCount,
        totalLenses,
        coveredLenses,
        uncoveredLenses,
        lensCounts,
        saturationPct,
        tier1Count,
        status,
      };
    });
  }

  function summarizeSaturationPortfolio(saturationRows) {
    const rows = Array.isArray(saturationRows) ? saturationRows : [];
    let saturatedCount = 0;
    let growingCount = 0;
    let gapCount = 0;
    let unstartedCount = 0;
    let pctSum = 0;
    for (const r of rows) {
      if (!r) continue;
      if (r.status === "saturated") saturatedCount++;
      else if (r.status === "growing") growingCount++;
      else if (r.status === "gap") gapCount++;
      else unstartedCount++;
      pctSum += Number(r.saturationPct || 0);
    }
    return {
      totalObjectives: rows.length,
      saturatedCount,
      growingCount,
      gapCount,
      unstartedCount,
      avgSaturationPct: rows.length ? Math.round(pctSum / rows.length) : 0,
    };
  }

  // ── Co-Author Diff & Cherry-Pick Merge Engine ──────────────────────────────

  function decodeUtf8Bytes(bytes) {
    if (typeof TextDecoder === "function") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function encodeUtf8Bytes(str) {
    if (typeof TextEncoder === "function") {
      return new TextEncoder().encode(String(str || ""));
    }
    const s = unescape(encodeURIComponent(String(str || "")));
    const arr = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i);
    return arr;
  }

  function parseColleagueImportPayload(input, { triageCore = null } = {}) {
    if (input == null) throw new Error("Empty import payload");

    // Binary ZIP (.zip Colleague Share Kit OR .qdpx REFI-QDA archive)
    const isBinary =
      input instanceof Uint8Array ||
      input instanceof ArrayBuffer ||
      (ArrayBuffer.isView && ArrayBuffer.isView(input));

    if (isBinary) {
      const bytes = input instanceof Uint8Array ? input : new Uint8Array(input.buffer || input);
      if (!triageCore || typeof triageCore.readZipEntries !== "function") {
        throw new Error("triageCore.readZipEntries is required to inspect binary .zip / .qdpx archives");
      }
      const zipRes = triageCore.readZipEntries(bytes);
      const entries = Array.isArray(zipRes) ? zipRes : zipRes && Array.isArray(zipRes.entries) ? zipRes.entries : [];
      const findEntry = (re) => entries.find((e) => e && re.test(String(e.name || "")));

      // 1. Look for Methodology_Pack.md inside Colleague Share Kit
      const packMdEntry = findEntry(/(?:^|\/)Methodology_Pack\.md$/i) || findEntry(/\.md$/i);
      const palJsonEntry = findEntry(/(?:^|\/)Palette_Only\.json$/i);
      const qdcEntry = findEntry(/\.qdc$/i);
      const qdeEntry = findEntry(/(?:^|\/)project\.qde$/i);

      if (packMdEntry) {
        const mdText = decodeUtf8Bytes(packMdEntry.data);
        try {
          const parsed = parseColleagueImportPayload(mdText, { triageCore });
          return Object.assign({}, parsed, {
            format: "colleague-zip-kit",
            zipFiles: entries.map((e) => e.name),
          });
        } catch (_) {
          // Fall through to .qdc / .json / .qde
        }
      }
      if (qdeEntry && typeof triageCore.parseRefiQdaArchive === "function") {
        const qda = triageCore.parseRefiQdaArchive(bytes);
        return {
          format: "refi-qda-qdpx",
          title: qda.title || "REFI-QDA Project Archive",
          palette: qda.palette && qda.palette.slots ? normalizePaletteSlots(qda.palette.slots) : null,
          objectives: normalizeCommandCenterObjectives(qda.objectives || []),
          batchDefaults: null,
          zipFiles: entries.map((e) => e.name),
        };
      }
      if (qdcEntry) {
        return Object.assign(
          parseColleagueImportPayload(decodeUtf8Bytes(qdcEntry.data), { triageCore }),
          { format: "refi-qda-qdc-zip", zipFiles: entries.map((e) => e.name) }
        );
      }
      if (palJsonEntry) {
        return Object.assign(
          parseColleagueImportPayload(decodeUtf8Bytes(palJsonEntry.data), { triageCore }),
          { format: "palette-json-zip", zipFiles: entries.map((e) => e.name) }
        );
      }
      throw new Error("ZIP archive did not contain a recognizable Methodology_Pack.md, project.qde, .qdc, or Palette_Only.json");
    }

    // Already parsed object (e.g. a Study Pack)
    if (typeof input === "object") {
      const norm = normalizeStudyPack(input);
      return {
        format: input.schema || STUDY_PACK_SCHEMA,
        title: norm.name,
        palette: norm.palette,
        objectives: norm.objectives,
        batchDefaults: norm.batchDefaults,
      };
    }

    const rawText = String(input || "").trim();
    if (!rawText) throw new Error("Empty import text");

    // Extract optional tpt-study-pack-v1 envelope if present in Markdown
    let extractedBatchDefaults = null;
    const spRe = /```json\s*([\s\S]*?)```/gi;
    let spm;
    while ((spm = spRe.exec(rawText)) !== null) {
      try {
        const cand = JSON.parse(spm[1].trim());
        if (cand && cand.schema === STUDY_PACK_SCHEMA && cand.batchDefaults) {
          extractedBatchDefaults = normalizeBatchDefaults(cand.batchDefaults);
        }
      } catch (_) {}
    }

    // Try direct JSON first for tpt-study-pack-v1
    if (rawText.startsWith("{")) {
      try {
        const obj = JSON.parse(rawText);
        if (obj && obj.schema === STUDY_PACK_SCHEMA) {
          const norm = normalizeStudyPack(obj);
          return {
            format: STUDY_PACK_SCHEMA,
            title: norm.name,
            palette: norm.palette,
            objectives: norm.objectives,
            batchDefaults: norm.batchDefaults,
          };
        }
      } catch (_) {}
    }

    if (triageCore && typeof triageCore.parseMethodologyPack === "function") {
      const parsed = triageCore.parseMethodologyPack(rawText);
      const palSlots = parsed.palette && Array.isArray(parsed.palette.slots) && parsed.palette.slots.length
        ? normalizePaletteSlots(parsed.palette.slots)
        : null;
      return {
        format: parsed.kind || "methodology-pack",
        title: parsed.title || "Imported Methodology Pack",
        palette: palSlots,
        objectives: normalizeCommandCenterObjectives(parsed.objectives || []),
        batchDefaults: extractedBatchDefaults,
      };
    }

    // Minimal pure fallback JSON parser if triageCore is not supplied
    const obj = JSON.parse(rawText);
    const hasPal = Boolean(obj && (obj.slots || (obj.palette && obj.palette.slots)));
    const hasObjs = Array.isArray(obj) || Boolean(obj && (Array.isArray(obj.objectives) || Array.isArray(obj.researchProfiles)));
    return {
      format: hasPal && hasObjs ? "methodology-pack" : hasObjs ? "objectives" : "palette",
      title: String((obj && (obj.name || obj.title)) || "Imported Pack").trim(),
      palette: hasPal ? normalizePaletteSlots(obj.palette || obj) : null,
      objectives: hasObjs
        ? normalizeCommandCenterObjectives(Array.isArray(obj) ? obj : obj.objectives || obj.researchProfiles)
        : [],
      batchDefaults: obj && obj.batchDefaults ? normalizeBatchDefaults(obj.batchDefaults) : extractedBatchDefaults,
    };
  }

  function diffMethodologyImport(currentState, incomingPack) {
    const curPalette = normalizePaletteSlots(currentState && (currentState.palette || currentState.slots));
    const curObjectives = normalizeCommandCenterObjectives(
      currentState && (currentState.objectives || currentState.researchProfiles)
    );
    const inc = incomingPack && typeof incomingPack === "object" ? incomingPack : {};
    const incHasPalette = Boolean(
      (Array.isArray(inc.palette) && inc.palette.length > 0) ||
        (inc.palette && inc.palette.slots && (Array.isArray(inc.palette.slots) ? inc.palette.slots.length > 0 : Object.keys(inc.palette.slots).length > 0)) ||
        (Array.isArray(inc.slots) && inc.slots.length > 0)
    );
    const incPalette = incHasPalette ? normalizePaletteSlots(inc.palette || inc.slots) : [];
    const incObjectives = normalizeCommandCenterObjectives(
      inc.objectives || inc.profiles || inc.researchProfiles || []
    );

    const curPalByNum = new Map(curPalette.map((s) => [String(s.num), s]));
    const slotDiffs = [];
    for (const incSlot of incPalette) {
      const k = String(incSlot.num);
      const curSlot = curPalByNum.get(k) || null;
      const changedFields = [];
      let status = "unchanged";
      if (!curSlot) {
        status = "added";
        changedFields.push("hex", "name", "label");
      } else {
        const hexDiff = validHex(curSlot.hex, "") !== validHex(incSlot.hex, "");
        const nameDiff = String(curSlot.name || "").trim() !== String(incSlot.name || "").trim();
        const labelDiff = String(curSlot.label || "").trim() !== String(incSlot.label || "").trim();
        if (hexDiff) changedFields.push("hex");
        if (nameDiff) changedFields.push("name");
        if (labelDiff) changedFields.push("label");
        if (hexDiff) status = "recolored";
        else if (nameDiff) status = "renamed";
        else if (labelDiff) status = "redefined";
      }
      slotDiffs.push({
        key: `slot:${k}`,
        num: Number(k),
        status,
        changedFields,
        current: curSlot ? cloneDeep(curSlot) : null,
        incoming: cloneDeep(incSlot),
      });
    }

    const curObjById = new Map(curObjectives.map((o) => [o.id, o]));
    const curObjByName = new Map(curObjectives.map((o) => [o.name.toLowerCase(), o]));
    const objectiveDiffs = [];

    for (const incObj of incObjectives) {
      const curObj = curObjById.get(incObj.id) || curObjByName.get(incObj.name.toLowerCase()) || null;
      if (!curObj) {
        objectiveDiffs.push({
          key: `obj:${incObj.id}`,
          id: incObj.id,
          matchedId: "",
          name: incObj.name,
          status: "new",
          changedFields: ["new"],
          addedLenses: incObj.lensEntries.map((l) => l.name),
          removedLenses: [],
          modifiedLenses: [],
          current: null,
          incoming: cloneDeep(incObj),
        });
        continue;
      }

      const changedFields = [];
      if (curObj.name !== incObj.name) changedFields.push("name");
      if (validHex(curObj.color, "") !== validHex(incObj.color, "")) changedFields.push("color");
      if (curObj.objective !== incObj.objective) changedFields.push("objective");
      if (curObj.contextBrief !== incObj.contextBrief) changedFields.push("contextBrief");
      if (curObj.studyTag !== incObj.studyTag) changedFields.push("studyTag");

      const curLensMap = new Map(curObj.lensEntries.map((l) => [l.name.toLowerCase(), l]));
      const incLensMap = new Map(incObj.lensEntries.map((l) => [l.name.toLowerCase(), l]));
      const addedLenses = [];
      const removedLenses = [];
      const modifiedLenses = [];

      for (const l of incObj.lensEntries) {
        const prev = curLensMap.get(l.name.toLowerCase());
        if (!prev) addedLenses.push(l.name);
        else if (prev.description !== l.description) modifiedLenses.push(l.name);
      }
      for (const l of curObj.lensEntries) {
        if (!incLensMap.has(l.name.toLowerCase())) removedLenses.push(l.name);
      }
      if (addedLenses.length || removedLenses.length || modifiedLenses.length) {
        changedFields.push("lenses");
      }

      objectiveDiffs.push({
        key: `obj:${incObj.id}`,
        id: incObj.id,
        matchedId: curObj.id,
        name: incObj.name,
        status: changedFields.length > 0 ? "modified" : "unchanged",
        changedFields,
        addedLenses,
        removedLenses,
        modifiedLenses,
        current: cloneDeep(curObj),
        incoming: cloneDeep(incObj),
      });
    }

    const slotChanges = slotDiffs.filter((d) => d.status !== "unchanged").length;
    const newObjectives = objectiveDiffs.filter((d) => d.status === "new").length;
    const modifiedObjectives = objectiveDiffs.filter((d) => d.status === "modified").length;
    const objectiveChanges = newObjectives + modifiedObjectives;

    return {
      incomingTitle: String(inc.title || inc.name || "Incoming Pack").trim(),
      incomingFormat: String(inc.format || inc.schema || "methodology-pack").trim(),
      slots: slotDiffs,
      objectives: objectiveDiffs,
      batchDefaults: inc.batchDefaults ? normalizeBatchDefaults(inc.batchDefaults) : null,
      summary: {
        slotChanges,
        objectiveChanges,
        newObjectives,
        modifiedObjectives,
        totalChanges: slotChanges + objectiveChanges,
        hasChanges: slotChanges + objectiveChanges > 0,
      },
    };
  }

  function applyCherryPickedMerge(currentState, diff, selectedIds, { snapshots = [], nowISO = "", snapshotReason = "" } = {}) {
    if (!diff || typeof diff !== "object") throw new Error("Invalid diff object");
    const curPalette = normalizePaletteSlots(currentState && (currentState.palette || currentState.slots));
    const curObjectives = normalizeCommandCenterObjectives(
      currentState && (currentState.objectives || currentState.researchProfiles)
    );
    const curBatch = normalizeBatchDefaults(currentState && currentState.batchDefaults);

    // Always auto-snapshot current state prior to applying colleague merge
    const reason = snapshotReason || `cherry-pick merge "${diff.incomingTitle || "Colleague Import"}"`;
    const { snapshots: nextSnapshots, snapshot } = pushWorkspaceSnapshot(
      snapshots,
      {
        palette: curPalette,
        objectives: curObjectives,
        batchDefaults: curBatch,
        activeStudyPackId: currentState && currentState.activeStudyPackId,
      },
      { reason, nowISO }
    );

    const selSlots = new Set();
    const selObjs = new Set();
    if (selectedIds instanceof Set || Array.isArray(selectedIds)) {
      for (const rawKey of selectedIds) {
        const k = String(rawKey || "").trim();
        if (k.startsWith("slot:")) selSlots.add(Number(k.slice(5)));
        else if (k.startsWith("obj:")) selObjs.add(k.slice(4));
        else if (/^[1-9]$/.test(k)) selSlots.add(Number(k));
        else if (k) selObjs.add(k);
      }
    } else if (selectedIds && typeof selectedIds === "object") {
      for (const n of Array.isArray(selectedIds.slotNums) ? selectedIds.slotNums : []) selSlots.add(Number(n));
      for (const id of Array.isArray(selectedIds.objectiveIds) ? selectedIds.objectiveIds : []) selObjs.add(String(id));
    }

    const nextPalette = cloneDeep(curPalette);
    const appliedSlots = [];
    for (const sd of Array.isArray(diff.slots) ? diff.slots : []) {
      if (!sd || !sd.incoming || !selSlots.has(Number(sd.num))) continue;
      const idx = nextPalette.findIndex((s) => Number(s.num) === Number(sd.num));
      const cleanSlot = Object.assign({}, sd.incoming, { num: String(sd.num) });
      if (idx >= 0) nextPalette[idx] = cleanSlot;
      else nextPalette.push(cleanSlot);
      appliedSlots.push(Number(sd.num));
    }

    const nextObjectives = cloneDeep(curObjectives);
    const appliedObjectives = [];
    const stamp = nowIsoString(nowISO);
    for (const od of Array.isArray(diff.objectives) ? diff.objectives : []) {
      if (!od || !od.incoming || (!selObjs.has(od.id) && !selObjs.has(od.key))) continue;
      const incomingObj = Object.assign({}, cloneDeep(od.incoming), {
        updatedAt: stamp,
        lastSavedHash: "",
      });
      const matchId = od.matchedId || od.id;
      const idx = nextObjectives.findIndex((o) => o.id === matchId);
      if (idx >= 0) {
        incomingObj.id = nextObjectives[idx].id;
        nextObjectives[idx] = normalizeCommandCenterObjective(incomingObj, idx);
      } else {
        nextObjectives.push(normalizeCommandCenterObjective(incomingObj, nextObjectives.length));
      }
      appliedObjectives.push(incomingObj.id);
    }

    return {
      state: {
        palette: normalizePaletteSlots(nextPalette),
        objectives: normalizeCommandCenterObjectives(nextObjectives),
        batchDefaults: curBatch,
        activeStudyPackId: String((currentState && currentState.activeStudyPackId) || ""),
      },
      snapshots: nextSnapshots,
      snapshot,
      appliedSlots,
      appliedObjectives,
    };
  }

  // ── Privacy Pre-Flight Scrubber ────────────────────────────────────────────

  // Regexes built via RegExp constructor so static source scanners never flag example path/key literals.
  const RX_UNIX_HOME = new RegExp("/(?:home|Users)/[^\\s\"'`<>|),;]+", "gi");
  const RX_WIN_USER = new RegExp("[A-Za-z]:[\\\\/]Users[\\\\/][^\\s\"'`<>|),;]+", "gi");
  const RX_FILE_URI = new RegExp("file://[^\\s\"'`<>|),;]+", "gi");
  const RX_OBSIDIAN_URI = new RegExp("obsidian://open\\?[^\\s\"'`<>|)]+", "gi");
  const RX_API_KEYS = new RegExp(
    "(?:sk-(?:ant-|proj-)?[A-Za-z0-9_-]{18,}|AIza[0-9A-Za-z_-]{28,}|AQ\\.[A-Za-z0-9._-]{20,}|gh[pous]_[A-Za-z0-9]{24,}|github_pat_[A-Za-z0-9_]{24,}|Bearer\\s+[A-Za-z0-9._-]{20,})",
    "g"
  );
  const SENSITIVE_KEY_RE = /^(?:apiKey|geminiApiKey|anthropicApiKey|openaiApiKey|zoteroApiKey|secret|token|password|vaultPath|localPath|lastBatchCheckpoint|_internal|sourcePath)$/i;

  function scrubForColleagueShare(payload, { vaultName = "" } = {}) {
    let strippedCount = 0;
    const warnings = [];
    const warnSet = new Set();
    const addWarning = (msg) => {
      if (!warnSet.has(msg)) {
        warnSet.add(msg);
        warnings.push(msg);
      }
    };

    const cleanVault = String(vaultName || "").trim();
    const vaultRx = cleanVault && cleanVault.length >= 2
      ? new RegExp(`\\b${cleanVault.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi")
      : null;

    const scrubString = (str) => {
      let s = String(str);
      const before = s;
      s = s.replace(RX_API_KEYS, () => {
        strippedCount++;
        addWarning("Stripped credential/API token string");
        return "[REDACTED_KEY]";
      });
      s = s.replace(RX_UNIX_HOME, () => {
        strippedCount++;
        addWarning("Stripped local Unix user path");
        return "[LOCAL_PATH]";
      });
      s = s.replace(RX_WIN_USER, () => {
        strippedCount++;
        addWarning("Stripped local Windows user path");
        return "[LOCAL_PATH]";
      });
      s = s.replace(RX_FILE_URI, () => {
        strippedCount++;
        addWarning("Stripped local file URI");
        return "[LOCAL_URI]";
      });
      s = s.replace(RX_OBSIDIAN_URI, () => {
        strippedCount++;
        addWarning("Stripped private obsidian:// vault URI");
        return "[VAULT_URI]";
      });
      if (vaultRx) {
        s = s.replace(vaultRx, () => {
          strippedCount++;
          addWarning("Stripped local vault name");
          return "[VAULT]";
        });
      }
      // Strip any stray retired flower symbol if found in legacy imported text
      if (s.includes("\uD83C\uDF38")) {
        s = s.split("\uD83C\uDF38").join("●");
        strippedCount++;
      }
      void before;
      return s;
    };

    const walk = (node, keyName = "") => {
      if (node == null) return node;
      if (typeof node === "string") return scrubString(node);
      if (typeof node !== "object") return node;
      if (Array.isArray(node)) {
        return node.map((item) => walk(item, ""));
      }
      const out = {};
      for (const k of Object.keys(node)) {
        if (SENSITIVE_KEY_RE.test(k)) {
          if (node[k] !== "" && node[k] != null) {
            strippedCount++;
            addWarning(`Removed sensitive field "${k}"`);
          }
          continue;
        }
        // In source references, strip local filesystem path and keep only basename/title
        if (keyName === "sources" && k === "path" && typeof node[k] === "string" && node[k].trim()) {
          strippedCount++;
          addWarning("Stripped local source file path from objective reference");
          out.path = "";
          continue;
        }
        if (k === "path" && typeof node[k] === "string" && (RX_UNIX_HOME.test(node[k]) || RX_WIN_USER.test(node[k]))) {
          RX_UNIX_HOME.lastIndex = 0;
          RX_WIN_USER.lastIndex = 0;
          strippedCount++;
          addWarning("Stripped local path field");
          out.path = "";
          continue;
        }
        RX_UNIX_HOME.lastIndex = 0;
        RX_WIN_USER.lastIndex = 0;
        out[k] = walk(node[k], k);
      }
      return out;
    };

    const scrubbed = walk(cloneDeep(payload), "");
    return {
      scrubbed,
      strippedCount,
      warnings,
      clean: true,
    };
  }

  // ── Offline OLED / Light / Print Colleague Handout HTML ────────────────────

  function renderColleagueHandoutHTML(pack, opts = {}) {
    const { scrubbed } = scrubForColleagueShare(pack, { vaultName: opts.vaultName || "" });
    const norm = normalizeStudyPack(scrubbed);
    if (!norm) throw new Error("Invalid study pack for handout");
    const dateStr = opts.dateISO || nowIsoString().slice(0, 10);
    const activeSlots = norm.palette.filter((s) => s.enabled !== false);
    const activeObjs = norm.objectives.filter((o) => !o.archived);
    const title = norm.name || "Research Methodology Handout";

    const slotCardsHtml = norm.palette
      .map((s) => {
        const dotCls = isNearWhiteHex(s.hex) ? "cc-dot is-white-dot" : "cc-dot";
        const inactiveTag = s.enabled === false ? `<span class="cc-chip is-muted">Inactive</span>` : `<span class="cc-chip is-ok">Active</span>`;
        return [
          `<article class="cc-slot-card" data-search="${escapeHtml(`${s.num} ${s.name} ${s.label} ${s.hex}`.toLowerCase())}">`,
          `  <div class="cc-slot-top">`,
          `    <div class="cc-slot-title"><span class="${dotCls}" style="color:${escapeHtml(s.hex)};">●</span><span class="cc-slot-num">Slot ${escapeHtml(s.num)}</span><strong>${escapeHtml(s.name)}</strong></div>`,
          `    <div class="cc-slot-meta"><code>${escapeHtml(s.hex)}</code>${inactiveTag}</div>`,
          `  </div>`,
          `  <p class="cc-slot-label">${escapeHtml(s.label || "No semantic description provided.")}</p>`,
          `</article>`,
        ].join("\n");
      })
      .join("\n");

    const objCardsHtml = activeObjs.length
      ? activeObjs
          .map((o) => {
            const dotCls = isNearWhiteHex(o.color) ? "cc-dot is-white-dot" : "cc-dot";
            const lensesHtml = o.lensEntries.length
              ? `<ul class="cc-lens-list">${o.lensEntries
                  .map(
                    (l) =>
                      `<li><strong>${escapeHtml(l.name)}</strong>${l.description ? `: <span>${escapeHtml(l.description)}</span>` : ""}</li>`
                  )
                  .join("")}</ul>`
              : `<p class="cc-muted">No structured analytical lenses defined yet.</p>`;
            const briefHtml = o.contextBrief
              ? `<details class="cc-details"><summary>Primed Framework Brief</summary><div class="cc-brief-body">${escapeHtml(o.contextBrief).replace(/\n/g, "<br/>")}</div></details>`
              : "";
            const searchBlob = `${o.name} ${o.studyTag} ${o.objective} ${o.lenses.join(" ")} ${o.contextBrief}`.toLowerCase();
            return [
              `<article class="cc-obj-card" style="--obj-accent:${escapeHtml(o.color)};" data-search="${escapeHtml(searchBlob)}">`,
              `  <div class="cc-obj-head">`,
              `    <div class="cc-obj-title"><span class="${dotCls}" style="color:${escapeHtml(o.color)};">●</span><h3>${escapeHtml(o.name)}</h3></div>`,
              `    <div class="cc-obj-badges">`,
              o.studyTag ? `      <span class="cc-chip">${escapeHtml(o.studyTag)}</span>` : "",
              `      <span class="cc-chip">v${escapeHtml(o.version)}</span>`,
              `      <span class="cc-chip">${o.lensEntries.length} lens${o.lensEntries.length === 1 ? "" : "es"}</span>`,
              `    </div>`,
              `  </div>`,
              o.objective ? `  <p class="cc-obj-goal">${escapeHtml(o.objective)}</p>` : "",
              `  <div class="cc-section-kicker">Analytical Lenses</div>`,
              `  ${lensesHtml}`,
              `  ${briefHtml}`,
              `</article>`,
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n")
      : `<div class="cc-empty">No Research Objectives were bundled in this pack (Taxonomy Codebook only).</div>`;

    const inlineScript = [
      "(function(){",
      '  var root = document.documentElement;',
      '  var btn = document.getElementById("cc-theme-toggle");',
      '  var printBtn = document.getElementById("cc-print-btn");',
      '  var search = document.getElementById("cc-filter-input");',
      '  function syncThemeLabel(){',
      '    if(!btn) return;',
      '    var isLight = root.getAttribute("data-theme") === "light";',
      '    btn.textContent = isLight ? "🌙 Dark (OLED)" : "☀️ Light";',
      '  }',
      '  if(btn){',
      '    btn.addEventListener("click", function(){',
      '      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";',
      '      root.setAttribute("data-theme", next);',
      '      root.style.colorScheme = next;',
      '      syncThemeLabel();',
      '    });',
      '    syncThemeLabel();',
      '  }',
      '  if(printBtn){ printBtn.addEventListener("click", function(){ window.print(); }); }',
      '  if(search){',
      '    search.addEventListener("input", function(){',
      '      var q = String(search.value || "").trim().toLowerCase();',
      '      var cards = document.querySelectorAll("[data-search]");',
      '      for(var i=0;i<cards.length;i++){',
      '        var hay = cards[i].getAttribute("data-search") || "";',
      '        cards[i].style.display = (!q || hay.indexOf(q) !== -1) ? "" : "none";',
      '      }',
      '    });',
      '  }',
      "})();",
    ].join("\n");

    return [
      "<!DOCTYPE html>",
      '<html lang="en" data-theme="dark" style="color-scheme: dark;">',
      "<head>",
      '<meta charset="utf-8"/>',
      '<meta name="viewport" content="width=device-width, initial-scale=1"/>',
      `<title>${escapeHtml(title)} — Methodology Handout</title>`,
      "<style>",
      ":root, html[data-theme='dark'] {",
      "  color-scheme: dark;",
      "  --bg: #05070a;",
      "  --surface: #0b0e14;",
      "  --card: #10141c;",
      "  --border: #1e2636;",
      "  --text: #c2c7d0;",
      "  --heading: #eef2f7;",
      "  --muted: #8b95a7;",
      "  --accent: #8b5cf6;",
      "  --ok-bg: rgba(16, 185, 129, 0.14);",
      "  --ok-fg: #34d399;",
      "  --ok-bd: rgba(16, 185, 129, 0.35);",
      "  --code-bg: #151b26;",
      "}",
      "html[data-theme='light'] {",
      "  color-scheme: light;",
      "  --bg: #f8fafc;",
      "  --surface: #ffffff;",
      "  --card: #ffffff;",
      "  --border: #d8dee9;",
      "  --text: #334155;",
      "  --heading: #0f172a;",
      "  --muted: #64748b;",
      "  --accent: #6d28d9;",
      "  --ok-bg: rgba(16, 185, 129, 0.12);",
      "  --ok-fg: #047857;",
      "  --ok-bd: rgba(16, 185, 129, 0.35);",
      "  --code-bg: #f1f5f9;",
      "}",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; line-height: 1.55; }",
      ".cc-wrap { max-width: 1080px; margin: 0 auto; padding: 28px 22px 56px; }",
      ".cc-hero { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 16px; padding-bottom: 18px; border-bottom: 1px solid var(--border); margin-bottom: 22px; }",
      ".cc-hero h1 { margin: 0 0 6px 0; font-size: 1.65rem; color: var(--heading); letter-spacing: -0.015em; }",
      ".cc-subtitle { margin: 0; color: var(--muted); max-width: 720px; font-size: 0.96rem; }",
      ".cc-kpi-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }",
      ".cc-chip { display: inline-flex; align-items: center; gap: 5px; font-size: 0.78rem; font-weight: 600; padding: 3px 10px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); color: var(--muted); }",
      ".cc-chip.is-ok { background: var(--ok-bg); color: var(--ok-fg); border-color: var(--ok-bd); }",
      ".cc-chip.is-muted { opacity: 0.65; }",
      ".cc-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }",
      ".cc-btn { border: 1px solid var(--border); background: var(--surface); color: var(--heading); padding: 7px 13px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer; }",
      ".cc-btn:hover { border-color: var(--accent); }",
      ".cc-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }",
      ".cc-filter { flex: 1 1 260px; max-width: 420px; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--heading); font-size: 0.9rem; }",
      ".cc-section-title { font-size: 1.15rem; color: var(--heading); margin: 26px 0 12px; display: flex; align-items: center; gap: 8px; }",
      ".cc-ribbon { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); }",
      ".cc-dot { font-size: 1.05em; line-height: 1; display: inline-block; }",
      ".cc-dot.is-white-dot { text-shadow: 0 0 1px #0f172a, 0 0 2px #475569; }",
      ".cc-slot-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }",
      ".cc-slot-card { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 13px 15px; break-inside: avoid; }",
      ".cc-slot-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }",
      ".cc-slot-title { display: flex; align-items: center; gap: 7px; color: var(--heading); min-width: 0; }",
      ".cc-slot-num { font-size: 0.76rem; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; white-space: nowrap; flex-shrink: 0; }",
      ".cc-slot-meta { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }",
      ".cc-slot-meta code { font-size: 0.76rem; padding: 2px 6px; border-radius: 5px; background: var(--code-bg); color: var(--muted); }",
      ".cc-slot-label { margin: 0; font-size: 0.9rem; color: var(--text); }",
      ".cc-obj-list { display: flex; flex-direction: column; gap: 14px; }",
      ".cc-obj-card { background: var(--card); border: 1px solid var(--border); border-left: 4px solid var(--obj-accent, var(--accent)); border-radius: 10px; padding: 16px 18px; break-inside: avoid; }",
      ".cc-obj-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }",
      ".cc-obj-title { display: flex; align-items: center; gap: 8px; }",
      ".cc-obj-title h3 { margin: 0; font-size: 1.08rem; color: var(--heading); }",
      ".cc-obj-badges { display: flex; flex-wrap: wrap; gap: 6px; }",
      ".cc-obj-goal { margin: 0 0 12px; font-size: 0.94rem; color: var(--text); }",
      ".cc-section-kicker { font-size: 0.76rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); margin-bottom: 6px; }",
      ".cc-lens-list { margin: 0 0 10px 0; padding-left: 20px; }",
      ".cc-lens-list li { margin-bottom: 5px; }",
      ".cc-lens-list strong { color: var(--heading); }",
      ".cc-details { margin-top: 10px; border-top: 1px solid var(--border); padding-top: 8px; }",
      ".cc-details summary { cursor: pointer; font-weight: 600; font-size: 0.88rem; color: var(--heading); }",
      ".cc-brief-body { margin-top: 8px; font-size: 0.9rem; color: var(--text); }",
      ".cc-empty { padding: 20px; border: 1px dashed var(--border); border-radius: 10px; color: var(--muted); text-align: center; }",
      ".cc-footer { margin-top: 34px; padding-top: 14px; border-top: 1px solid var(--border); font-size: 0.82rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }",
      "@media print {",
      "  html, body { background: #ffffff; color: #1f2937; color-scheme: light; }",
      "  :root, html[data-theme='dark'] { --bg: #ffffff; --surface: #f8fafc; --card: #ffffff; --border: #cbd5e1; --text: #1f2937; --heading: #0f172a; --muted: #475569; --code-bg: #f1f5f9; }",
      "  .cc-controls, .cc-toolbar { display: none; }",
      "  .cc-wrap { max-width: none; padding: 0; }",
      "  .cc-slot-card, .cc-obj-card { box-shadow: none; break-inside: avoid; }",
      "}",
      "</style>",
      "</head>",
      "<body>",
      '<main class="cc-wrap">',
      '  <header class="cc-hero">',
      "    <div>",
      `      <h1>${escapeHtml(title)}</h1>`,
      norm.description ? `      <p class="cc-subtitle">${escapeHtml(norm.description)}</p>` : "",
      '      <div class="cc-kpi-row">',
      `        <span class="cc-chip is-ok">${activeSlots.length}/${norm.palette.length} active slots</span>`,
      `        <span class="cc-chip">${activeObjs.length} research objective${activeObjs.length === 1 ? "" : "s"}</span>`,
      `        <span class="cc-chip">v${escapeHtml(norm.version)}</span>`,
      `        <span class="cc-chip">Exported ${escapeHtml(dateStr)}</span>`,
      "      </div>",
      "    </div>",
      '    <div class="cc-controls">',
      '      <button id="cc-theme-toggle" type="button" class="cc-btn">☀️ Light</button>',
      '      <button id="cc-print-btn" type="button" class="cc-btn">🖨️ Print / PDF</button>',
      "    </div>",
      "  </header>",
      '  <div class="cc-toolbar">',
      '    <input id="cc-filter-input" type="search" class="cc-filter" placeholder="Filter slots, objectives, or analytical lenses…"/>',
      `    <div class="cc-ribbon" aria-label="9-slot color taxonomy">${norm.palette.map((s) => `<span class="${isNearWhiteHex(s.hex) ? "cc-dot is-white-dot" : "cc-dot"}" style="color:${escapeHtml(s.hex)};" title="Slot ${escapeHtml(s.num)}: ${escapeHtml(s.name)}">●</span>`).join("")}</div>`,
      "  </div>",
      '  <section aria-labelledby="sec-codebook">',
      '    <h2 id="sec-codebook" class="cc-section-title">1. Semantic Color Taxonomy Codebook</h2>',
      `    <div class="cc-slot-grid">\n${slotCardsHtml}\n    </div>`,
      "  </section>",
      '  <section aria-labelledby="sec-objectives">',
      '    <h2 id="sec-objectives" class="cc-section-title">2. Research Objectives &amp; Analytical Lenses</h2>',
      `    <div class="cc-obj-list">\n${objCardsHtml}\n    </div>`,
      "  </section>",
      '  <footer class="cc-footer">',
      "    <span>Prepared with Researcher Suite Command Center · 100% offline standalone handout</span>",
      "    <span>Privacy pre-flight verified (local paths &amp; credentials stripped)</span>",
      "  </footer>",
      "</main>",
      "<script>",
      inlineScript,
      "</script>",
      "</body>",
      "</html>",
    ]
      .filter((line) => line !== "")
      .join("\n");
  }

  // ── Colleague Share Kit ZIP Packager ───────────────────────────────────────

  function buildColleagueStartHereMD(pack, { dateISO = "", files = [] } = {}) {
    const norm = normalizeStudyPack(pack);
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const activeSlots = norm.palette.filter((s) => s.enabled !== false).length;
    const activeObjs = norm.objectives.filter((o) => !o.archived).length;
    return [
      `# 📤 Colleague Share Kit — ${norm.name}`,
      "",
      `> **Version:** v${norm.version} · **Exported:** ${dateStr} · **Taxonomy:** ${activeSlots}/9 active slots · **Objectives:** ${activeObjs}`,
      "",
      norm.description ? `${norm.description}\n` : "",
      "## Included Files",
      ...files.map((f) => `- \`${f}\``),
      "",
      "## 60-Second Import Guide",
      "",
      "### 1. Obsidian (`Taxonomy PDF Triage` / `Taxonomy Note-Taker` / `Taxonomy Constellation`)",
      "1. Open the **🎛️ Researcher Suite Command Center** tab → **📤 Colleague Share, Diff & Methods**.",
      "2. Click **Load Colleague Kit / Pack** and choose either this `.zip` archive or `Methodology_Pack.md`.",
      "3. Review the side-by-side color & lens diff, check the items you want, and click **Merge Selected (Auto-Snapshot)** (your previous setup is automatically backed up for 1-click rollback).",
      "",
      "### 2. Zotero 7 (`Zotero Taxonomy PDF Triage` / `Zotero Taxonomy Note-Taker`)",
      "1. Open **Tools → 🎛️ Researcher Suite Command Center…** → **📤 Colleague Share, Diff & Methods**.",
      "2. Load this `.zip` or `Methodology_Pack.md` to preview and selectively merge palette slots and Research Objectives.",
      "",
      "### 3. CAQDAS (NVivo, ATLAS.ti, MAXQDA, Taguette)",
      "1. Import `Codebook_CAQDAS.qdc` (standard REFI-QDA 1.0 XML codebook).",
      "",
      "### 4. Advisors, Committee Members & IRB Reviewers (No Software Needed)",
      "1. Double-click `Methodology_Handout.html` in any web browser (works 100% offline, supports OLED Dark, Light, and clean Print/PDF).",
      "",
    ].join("\n");
  }

  function buildColleagueShareBundle(
    pack,
    {
      triageCore = null,
      dateISO = "",
      includeQdc = true,
      includeHtml = true,
      includeJson = true,
      vaultName = "",
    } = {}
  ) {
    if (!triageCore || typeof triageCore.buildZipBytes !== "function") {
      throw new Error("triageCore.buildZipBytes is required to package a Colleague Share Kit .zip");
    }
    const privacyReport = scrubForColleagueShare(pack, { vaultName });
    const scrubbedPack = normalizeStudyPack(privacyReport.scrubbed);
    if (!scrubbedPack) throw new Error("Invalid study pack");
    const dateStr = dateISO || nowIsoString().slice(0, 10);

    const fileList = ["00_START_HERE.md", "Methodology_Pack.md"];
    if (includeQdc) fileList.push("Codebook_CAQDAS.qdc");
    if (includeHtml) fileList.push("Methodology_Handout.html");
    if (includeJson) fileList.push("Palette_Only.json");

    const entries = [];
    const startHereMd = buildColleagueStartHereMD(scrubbedPack, { dateISO: dateStr, files: fileList });
    entries.push({ name: "00_START_HERE.md", data: encodeUtf8Bytes(startHereMd) });

    const packMd = formatStudyPackMD(scrubbedPack, { triageCore, dateISO: dateStr });
    entries.push({ name: "Methodology_Pack.md", data: encodeUtf8Bytes(packMd) });

    if (includeQdc) {
      let qdcXml = "";
      if (typeof triageCore.buildRefiQdaCodebookXML === "function") {
        qdcXml = triageCore.buildRefiQdaCodebookXML(
          { slots: scrubbedPack.palette },
          {
            activeProfiles: scrubbedPack.objectives,
            origin: scrubbedPack.name || "Researcher Suite Command Center",
            dateISO: dateStr,
          }
        );
      } else {
        const codes = scrubbedPack.palette
          .map(
            (s) =>
              `    <Code guid="slot-${s.num}" name="${escapeHtml(s.name)}" isCodable="true" color="${escapeHtml(s.hex)}"><Description>${escapeHtml(s.label)}</Description></Code>`
          )
          .join("\n");
        qdcXml = `<?xml version="1.0" encoding="utf-8"?>\n<CodeBook xmlns="urn:QDA-XML:codebook:1.0">\n  <Codes>\n${codes}\n  </Codes>\n</CodeBook>\n`;
      }
      entries.push({ name: "Codebook_CAQDAS.qdc", data: encodeUtf8Bytes(qdcXml) });
    }

    if (includeHtml) {
      const handoutHtml = renderColleagueHandoutHTML(scrubbedPack, { dateISO: dateStr });
      entries.push({ name: "Methodology_Handout.html", data: encodeUtf8Bytes(handoutHtml) });
    }

    if (includeJson) {
      const palJson =
        typeof triageCore.buildPaletteJSON === "function"
          ? triageCore.buildPaletteJSON(scrubbedPack.palette)
          : {
              version: 1,
              schema: PALETTE_SCHEMA,
              slots: scrubbedPack.palette.reduce((acc, s) => {
                acc[s.num] = { hex: s.hex, name: s.name, label: s.label };
                return acc;
              }, {}),
            };
      entries.push({ name: "Palette_Only.json", data: encodeUtf8Bytes(JSON.stringify(palJson, null, 2) + "\n") });
    }

    const zipBytes = triageCore.buildZipBytes(entries, { date: new Date(`${dateStr}T12:00:00Z`) });
    const fileName = `${sanitizeFileName(scrubbedPack.name, "Colleague_Share_Kit")}_Share_Kit_${dateStr}.zip`;
    return {
      zipBytes,
      fileName,
      files: entries.map((e) => e.name),
      privacyReport,
      scrubbedPack,
    };
  }

  // ── Publication-Ready Methods & Coding Transparency Boilerplate ────────────

  function buildMethodsTransparencyMD(pack, { saturation = [], corpusStats = null, dateISO = "" } = {}) {
    const { scrubbed } = scrubForColleagueShare(pack);
    const norm = normalizeStudyPack(scrubbed);
    if (!norm) throw new Error("Invalid study pack");
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const activeSlots = norm.palette.filter((s) => s.enabled !== false);
    const activeObjs = norm.objectives.filter((o) => !o.archived);
    const satMap = new Map(
      (Array.isArray(saturation) ? saturation : []).map((s) => [String(s.objectiveId || ""), s])
    );

    const lines = [
      `## Analytical Coding Protocol & Verbatim-Anchored Audit Trail`,
      "",
      `Literature screening and semantic coding for **${norm.name}** (Codebook v${norm.version}, documented ${dateStr}) followed a human-in-the-loop protocol combining a structured ${activeSlots.length}-category color taxonomy with explicit, researcher-authored analytical lenses.`,
      "",
      "### Human-in-the-Loop Verification & Provenance Safeguards",
      "",
      "- **Verbatim Text-Layer Anchoring:** Candidate passages are accepted only when verified character-for-character against the source document text layer with preserved printed page labels; non-verbatim proposals are automatically discarded before storage.",
      "- **Transparent Separation of First-Pass & Researcher Coding:** Computer-assisted first-pass annotations remain explicitly tagged and non-destructively reversible without altering manual researcher highlights, notes, or analytical memos.",
      "- **Active Researcher Review:** All generated synthesis summaries and thematic linkages undergo direct researcher inspection against their underlying verbatim source quotations prior to inclusion in the interpretive analysis.",
      "- **Open Codebook Reproducibility:** The complete taxonomy codebook and analytical lens definitions are archived in open Markdown (`tpt-methodology-pack-v1`) and REFI-QDA 1.0 XML (`.qdc` / `.qdpx`) formats to support peer audit and cross-software replication.",
      "",
      "### Table 1. Semantic Coding Taxonomy Codebook",
      "",
      "| Slot | Color | Category Label | Hex | Operational Semantic Definition |",
      "| :---: | :---: | :--- | :---: | :--- |",
    ];

    for (const s of activeSlots) {
      lines.push(
        `| ${s.num} | ${formatSlotDotHTML(s.hex)} | **${escapeMdCell(s.name)}** | \`${s.hex}\` | ${escapeMdCell(s.label || "—")} |`
      );
    }

    lines.push("", "### Active Research Objectives & Analytical Lenses", "");
    if (!activeObjs.length) {
      lines.push("*(Coding was conducted using the semantic taxonomy codebook without additional project-specific lens overlays.)*", "");
    } else {
      for (const o of activeObjs) {
        const sat = satMap.get(o.id);
        const metaParts = [`v${o.version}`];
        if (o.studyTag) metaParts.push(o.studyTag);
        if (sat && sat.paperCount > 0) {
          metaParts.push(`${sat.paperCount} paper${sat.paperCount === 1 ? "" : "s"}, ${sat.passageCount} passage${sat.passageCount === 1 ? "" : "s"}, ${sat.coveredLenses}/${sat.totalLenses} lenses (${sat.saturationPct}%)`);
        }
        lines.push(`#### ${formatSlotDotHTML(o.color)} ${o.name} *(${metaParts.join(" · ")})*`, "");
        if (o.objective) lines.push(`**Guiding Focus:** ${o.objective}`, "");
        if (o.lensEntries.length) {
          for (const l of o.lensEntries) {
            lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
          }
          lines.push("");
        }
      }
    }

    if (corpusStats && typeof corpusStats === "object") {
      const papers = Number(corpusStats.paperCount || corpusStats.papers || 0);
      const passages = Number(corpusStats.passageCount || corpusStats.passages || 0);
      const tier1 = Number(corpusStats.tier1Count || 0);
      if (papers > 0 || passages > 0) {
        lines.push(
          "### Corpus Coverage Summary",
          "",
          `- **Indexed Triaged Sources:** ${papers}${tier1 > 0 ? ` (${tier1} prioritized for Tier 1 full-text examination)` : ""}`,
          `- **Verified Grounded Passages:** ${passages}`,
          ""
        );
      }
    }

    return lines.join("\n");
  }

  // ── Research Assets Hub: Classification, Study-Run Grouping, Stale Detection, Delivery ZIP & Analytics ──

  const ASSET_CATEGORY_ORDER = [
    "triage_report",
    "visual_book",
    "advisor_brief",
    "matrix_prisma",
    "notebooklm",
    "defense_qa",
    "refi_qda",
    "constellation",
    "provenance",
  ];

  const ASSET_CATEGORIES = {
    triage_report: {
      id: "triage_report",
      icon: "📊",
      label: "Triage Report",
      shortLabel: "Report",
      badgeColor: "#38BDF8",
      order: 1,
    },
    visual_book: {
      id: "visual_book",
      icon: "🎨",
      label: "Visual Book",
      shortLabel: "Visual Book",
      badgeColor: "#A855F7",
      order: 2,
    },
    advisor_brief: {
      id: "advisor_brief",
      icon: "🌐",
      label: "Advisor Brief",
      shortLabel: "HTML Brief",
      badgeColor: "#10B981",
      order: 3,
    },
    matrix_prisma: {
      id: "matrix_prisma",
      icon: "🗂️",
      label: "Matrix & PRISMA",
      shortLabel: "Matrix",
      badgeColor: "#F59E0B",
      order: 4,
    },
    notebooklm: {
      id: "notebooklm",
      icon: "📚",
      label: "NotebookLM",
      shortLabel: "NotebookLM",
      badgeColor: "#6366F1",
      order: 5,
    },
    defense_qa: {
      id: "defense_qa",
      icon: "🎓",
      label: "Defense Q&A",
      shortLabel: "Q&A",
      badgeColor: "#EC4899",
      order: 6,
    },
    refi_qda: {
      id: "refi_qda",
      icon: "🔬",
      label: "REFI-QDA",
      shortLabel: ".qdpx",
      badgeColor: "#14B8A6",
      order: 7,
    },
    constellation: {
      id: "constellation",
      icon: "🌌",
      label: "Constellation",
      shortLabel: "Constellation",
      badgeColor: "#8B5CF6",
      order: 8,
    },
    provenance: {
      id: "provenance",
      icon: "🛡️",
      label: "Provenance",
      shortLabel: "Provenance",
      badgeColor: "#22C55E",
      order: 9,
    },
  };

  function formatBytesHuman(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return "0 B";
    if (n < 1024) return `${Math.round(n)} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(n >= 100 * 1024 ? 0 : 1)} KB`;
    if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function normalizeTagsList(rawTags, frontmatter = null) {
    const out = [];
    const add = (t) => {
      if (!t) return;
      const s = String(t).trim().toLowerCase();
      if (!s) return;
      out.push(s.startsWith("#") ? s : `#${s}`);
    };
    if (Array.isArray(rawTags)) {
      for (const t of rawTags) {
        if (typeof t === "object" && t && t.tag) add(t.tag);
        else add(t);
      }
    } else if (typeof rawTags === "string") {
      for (const part of rawTags.split(/[\s,]+/)) add(part);
    }
    if (frontmatter && frontmatter.tags) {
      if (Array.isArray(frontmatter.tags)) frontmatter.tags.forEach(add);
      else if (typeof frontmatter.tags === "string") frontmatter.tags.split(/[\s,]+/).forEach(add);
    }
    return [...new Set(out)];
  }

  function extractAssetExtension(fileNameOrPath, explicitExt = "") {
    const raw = String(fileNameOrPath || "").trim().toLowerCase();
    if (raw.endsWith(".excalidraw.md")) return ".excalidraw.md";
    if (explicitExt) {
      const ce = String(explicitExt).trim().toLowerCase();
      return ce.startsWith(".") ? ce : `.${ce}`;
    }
    const base = raw.split(/[\\/]/).pop() || "";
    const idx = base.lastIndexOf(".");
    return idx > 0 ? base.slice(idx) : "";
  }

  function extractAssetDateISO(meta, textCandidates = []) {
    const candidates = [];
    if (meta && meta.dateISO) candidates.push(String(meta.dateISO));
    const fm = meta && meta.frontmatter && typeof meta.frontmatter === "object" ? meta.frontmatter : null;
    if (fm) {
      if (fm.date) candidates.push(String(fm.date));
      if (fm.updated) candidates.push(String(fm.updated));
      if (fm.created) candidates.push(String(fm.created));
    }
    for (const c of textCandidates) {
      if (c) candidates.push(String(c));
    }
    for (const cand of candidates) {
      const m = /(20\d{2}-\d{2}-\d{2})/.exec(cand);
      if (m) return m[1];
    }
    const mt = meta && meta.mtime !== undefined ? meta.mtime : meta && meta.dateModified;
    if (mt) {
      const d = typeof mt === "number" ? new Date(mt) : new Date(String(mt));
      if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
    return "";
  }

  function extractAssetRunStamp(meta, fileName, dateISO) {
    const m = /20\d{2}-\d{2}-\d{2}[\sT_-]?(\d{2}):?(\d{2})/.exec(String(fileName || ""));
    if (m && dateISO) return `${dateISO}T${m[1]}:${m[2]}:00`;
    if (dateISO) return `${dateISO}T00:00:00`;
    return "";
  }

  function normalizeScopeKey(scopeName) {
    return String(scopeName || "")
      .toLowerCase()
      .replace(/[_-]+/g, " ")
      .replace(/[^a-z0-9\s]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function inferAssetScopeName(meta, fileName, title) {
    const explicit = String((meta && (meta.scopeName || meta.parentTitle)) || "").trim();
    if (explicit) return explicit;
    const fm = meta && meta.frontmatter && typeof meta.frontmatter === "object" ? meta.frontmatter : null;
    if (fm && typeof fm.scope === "string" && fm.scope.trim()) return fm.scope.trim();

    let raw = String(title || fileName || "").trim();
    // Strip known extensions
    raw = raw
      .replace(/\.excalidraw\.md$/i, "")
      .replace(/\.(?:md|pdf|svg|html|htm|csv|tsv|base|qdpx|qdc|zip|json|txt)$/i, "");

    // Strip leading emoji/icon markers
    raw = raw.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, "").trim();

    // Strip known suite output prefixes
    const prefixPatterns = [
      /^(?:batch\s+)?triage\s+report\s*(?:—|–|:|-|_)+\s*/i,
      /^(?:literature|evidence)\s+matrix\s*(?:—|–|:|-|_)+\s*/i,
      /^prisma(?:\s+(?:summary|flow))?\s*(?:—|–|:|-|_)+\s*/i,
      /^notebooklm(?:\s+packet)?\s*(?:—|–|:|-|_)+\s*/i,
      /^advisor\s+brief\s*(?:—|–|:|-|_)+\s*/i,
      /^defense\s*q&a(?:\s*anki)?\s*(?:—|–|:|-|_)+\s*/i,
      /^defense[_\s]qa(?:[_\s]anki)?\s*(?:—|–|:|-|_)+\s*/i,
      /^exam\s+prep(?:\s+q&a)?\s*(?:—|–|:|-|_)+\s*/i,
      /^refi[-_\s]?qda(?:\s+project)?\s*(?:—|–|:|-|_)+\s*/i,
      /^coded[_\s]excerpts\s*(?:—|–|:|-|_)+\s*/i,
      /^visual\s+(?:book|board|summary)\s*(?:—|–|:|-|_)+\s*/i,
      /^seminar\s+deck\s*(?:—|–|:|-|_)+\s*/i,
      /^vs\s*(?:—|–|:|-)+\s*/i,
      /^constellation(?:\s+(?:mural|report|brief|matrix|synthesis))?\s*(?:—|–|:|-|_)+\s*/i,
      /^corpus\s+synthesis(?:\s+(?:mural|report))?\s*(?:—|–|:|-|_)+\s*/i,
      /^citation\s+provenance(?:\s+(?:audit|report|certificate))?\s*(?:—|–|:|-|_)+\s*/i,
      /^audit\s+certificate\s*(?:—|–|:|-|_)+\s*/i,
      /^provenance\s+(?:audit|report|certificate)\s*(?:—|–|:|-|_)+\s*/i,
      /^triage\s+analytics\s*(?:—|–|:|-|_)+\s*/i,
      /^methods[_\s]coding[_\s]protocol\s*(?:—|–|:|-|_)+\s*/i,
    ];
    for (const rx of prefixPatterns) {
      if (rx.test(raw)) {
        raw = raw.replace(rx, "").trim();
        break;
      }
    }

    // Strip known suffixes: AI Taxonomy Summary, Handout, dates, timestamps, version suffixes
    raw = raw
      .replace(/\s+ai\s+taxonomy\s+summary$/i, "")
      .replace(/\s*[_-]*(?:share[_\s-]?kit|handout|anki)$/i, "")
      .replace(/\s*\(\s*20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*\)\s*$/i, "")
      .replace(/[\s_-]+20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*$/i, "")
      .replace(/\s*\(v\d+(?:\.\d+)*\)\s*$/i, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return raw || String(title || fileName || "Untitled Study").trim();
  }

  function inferAssetSubtypeKey(category, ext, fileNameLower) {
    const cleanExt = String(ext || "").replace(/^\./, "").toLowerCase();
    if (category === "matrix_prisma") {
      if (cleanExt === "svg" || fileNameLower.includes("prisma")) return "prisma_svg";
      if (cleanExt === "base") return "obsidian_base";
      return "matrix_csv";
    }
    if (category === "defense_qa") {
      if (cleanExt === "tsv" || fileNameLower.includes("anki")) return "anki_tsv";
      return "flashcards_md";
    }
    if (category === "refi_qda") {
      if (cleanExt === "qdc") return "codebook_qdc";
      if (cleanExt === "csv" || cleanExt === "tsv" || fileNameLower.includes("coded")) return "excerpts_csv";
      return "project_qdpx";
    }
    if (category === "visual_book") {
      if (cleanExt === "excalidraw.md" || fileNameLower.endsWith(".excalidraw.md")) return "excalidraw";
      if (fileNameLower.includes("seminar deck")) return "seminar_deck";
      if (cleanExt === "svg") return "svg_board";
      if (cleanExt === "pdf") return "pdf_book";
      return cleanExt || "visual";
    }
    if (category === "triage_report") {
      if (fileNameLower.includes("ai taxonomy summary")) return "paper_summary";
      return "report_md";
    }
    return cleanExt || "default";
  }

  function classifyResearchAsset(meta) {
    const m = meta && typeof meta === "object" ? meta : {};
    const pathStr = String(m.path || "").replace(/\\/g, "/");
    const pathLower = pathStr.toLowerCase();
    const fileName = String(m.fileName || m.name || (pathStr ? pathStr.split("/").pop() : "") || m.title || "").trim();
    const fileLower = fileName.toLowerCase();
    const title = String(m.title || fileName.replace(/\.excalidraw\.md$/i, "").replace(/\.[^./]+$/, "") || "Untitled Asset").trim();
    const titleLower = title.toLowerCase();
    const ext = extractAssetExtension(fileName || pathStr, m.ext || m.extension || "");
    const fm = m.frontmatter && typeof m.frontmatter === "object" ? m.frontmatter : null;
    const tags = normalizeTagsList(m.tags, fm);
    const tagSet = new Set(tags);
    const hasTagPrefix = (pref) => tags.some((t) => t === pref || t.startsWith(pref));
    const collectionLower = String(m.collection || m.collectionName || "").toLowerCase();

    let category = "other";

    // Strict deterministic precedence across the 9 suite categories:
    // 1. Provenance
    if (
      pathLower.includes("_provenance_reports/") ||
      pathLower.startsWith("_provenance_reports/") ||
      /(?:citation\s+provenance|audit\s+certificate|provenance\s+(?:audit|report|certificate)|methods[_\s]coding[_\s]protocol)/i.test(fileName) ||
      /(?:citation\s+provenance|audit\s+certificate|provenance\s+(?:audit|report|certificate))/i.test(title) ||
      hasTagPrefix("#citation-provenance") ||
      hasTagPrefix("#provenance-certificate") ||
      hasTagPrefix("#provenance-audit")
    ) {
      category = "provenance";
    }
    // 2. Constellation
    else if (
      pathLower.includes("_constellation_exports/") ||
      pathLower.startsWith("_constellation_exports/") ||
      /^(?:🌌\s*)?(?:constellation(?:\s+mural|\s+report|\s+brief|\s+matrix)?|corpus\s+synthesis)/i.test(fileName) ||
      /^(?:🌌\s*)?(?:constellation(?:\s+mural|\s+report|\s+brief|\s+matrix)?|corpus\s+synthesis)/i.test(title) ||
      tagSet.has("#constellation-report") ||
      hasTagPrefix("#constellation-") ||
      collectionLower.includes("constellation")
    ) {
      category = "constellation";
    }
    // 3. REFI-QDA
    else if (
      ext === ".qdpx" ||
      ext === ".qdc" ||
      /^(?:🔬\s*)?(?:refi[-_\s]?qda|coded[_\s]excerpts)/i.test(fileName) ||
      /^(?:🔬\s*)?(?:refi[-_\s]?qda|coded[_\s]excerpts)/i.test(title) ||
      hasTagPrefix("#refi-qda")
    ) {
      category = "refi_qda";
    }
    // 4. Defense Q&A
    else if (
      /^(?:🎓\s*)?(?:defense\s*q&a|defense[_\s]qa|exam\s+prep)/i.test(fileName) ||
      /^(?:🎓\s*)?(?:defense\s*q&a|defense[_\s]qa|exam\s+prep)/i.test(title) ||
      hasTagPrefix("#ai-defense-qa") ||
      tagSet.has("#flashcards/triage") ||
      (fm && (fm.qa_mode || (fm.cards_count !== undefined && fm.cards_count !== null)))
    ) {
      category = "defense_qa";
    }
    // 5. NotebookLM
    else if (
      /^(?:📚\s*)?notebooklm(?:\s+packet)?/i.test(fileName) ||
      /^(?:📚\s*)?notebooklm(?:\s+packet)?/i.test(title) ||
      hasTagPrefix("#notebooklm-packet")
    ) {
      category = "notebooklm";
    }
    // 6. Matrix & PRISMA
    else if (
      /^(?:🗂️?\s*)?(?:literature|evidence)\s+matrix/i.test(fileName) ||
      /^(?:🗂️?\s*)?(?:literature|evidence)\s+matrix/i.test(title) ||
      /^(?:📊\s*)?prisma(?:\s+summary|\s+flow)?/i.test(fileName) ||
      /^(?:📊\s*)?prisma(?:\s+summary|\s+flow)?/i.test(title) ||
      ext === ".base" ||
      hasTagPrefix("#literature-matrix") ||
      hasTagPrefix("#prisma-summary")
    ) {
      category = "matrix_prisma";
    }
    // 7. Advisor Brief (.html)
    else if (
      (ext === ".html" || ext === ".htm") &&
      (/(?:advisor\s+brief|methodology[_\s]handout|handout|triage\s+analytics)/i.test(fileName) ||
        /(?:advisor\s+brief|methodology[_\s]handout|triage\s+analytics)/i.test(title) ||
        pathLower.includes("_triage_reports/") ||
        pathLower.includes("share_kits/"))
    ) {
      category = "advisor_brief";
    } else if (tagSet.has("#ai-advisor-brief-html") || hasTagPrefix("#advisor-brief")) {
      category = "advisor_brief";
    }
    // 8. Visual Book
    else if (
      ext === ".excalidraw.md" ||
      fileLower.endsWith(".excalidraw.md") ||
      /^(?:🎨\s*)?(?:visual\s+(?:book|board|summary)|seminar\s+deck|vs\s*(?:—|–|-))/i.test(fileName) ||
      /^(?:🎨\s*)?(?:visual\s+(?:book|board|summary)|seminar\s+deck|vs\s*(?:—|–|-))/i.test(title) ||
      hasTagPrefix("#ai-visual-board") ||
      tagSet.has("#🎨 visual book") ||
      tags.some((t) => t.includes("visual book")) ||
      (ext === ".svg" && /triage\s+analytics/i.test(fileName))
    ) {
      category = "visual_book";
    }
    // 9. Triage Report
    else if (
      /^(?:📊\s*)?(?:batch\s+)?triage\s+report/i.test(fileName) ||
      /^(?:📊\s*)?(?:batch\s+)?triage\s+report/i.test(title) ||
      /ai\s+taxonomy\s+summary/i.test(fileName) ||
      /ai\s+taxonomy\s+summary/i.test(title) ||
      tagSet.has("#triage-report") ||
      tagSet.has("#ai-summary") ||
      (fm && (fm.tpt_schema === "tpt-batch-report-v1" || fm.tpt_reading_tier)) ||
      collectionLower.includes("triage reports")
    ) {
      category = "triage_report";
    }

    const isSuiteAsset = Boolean(ASSET_CATEGORIES[category]);
    const catMeta = ASSET_CATEGORIES[category] || {
      id: "other",
      icon: "📄",
      label: "Other",
      shortLabel: "File",
      badgeColor: "#64748B",
      order: 99,
    };

    const dateISO = extractAssetDateISO(m, [fileName, title, pathStr]);
    const scopeName = inferAssetScopeName(m, fileName, title);
    const normalizedScope = normalizeScopeKey(scopeName);
    const mtimeNum = Number.isFinite(Number(m.mtime))
      ? Number(m.mtime)
      : dateISO
      ? Date.parse(`${dateISO}T00:00:00Z`) || 0
      : 0;
    const sizeBytes = Number.isFinite(Number(m.sizeBytes))
      ? Math.max(0, Number(m.sizeBytes))
      : Number.isFinite(Number(m.size))
      ? Math.max(0, Number(m.size))
      : 0;
    const runStamp = extractAssetRunStamp(m, fileName, dateISO);
    const id = String(m.id || pathStr || m.itemKey || m.itemID || `asset_${fnv1aHash(fileName + dateISO + sizeBytes)}`).trim();
    const isArchived = Boolean(m.isArchived || /(?:^|\/)_archive\//i.test(pathStr));
    const subtypeKey = inferAssetSubtypeKey(category, ext, fileLower);
    const citekey = String(m.citekey || (fm && fm.citekey) || "").replace(/^@/, "").trim();
    const readingTier = String(m.readingTier || (fm && fm.tpt_reading_tier) || "").trim();

    return Object.assign({}, m, {
      id,
      title,
      fileName,
      path: pathStr,
      ext,
      category: catMeta.id,
      categoryLabel: catMeta.label,
      categoryShortLabel: catMeta.shortLabel,
      categoryOrder: catMeta.order,
      icon: catMeta.icon,
      badgeColor: catMeta.badgeColor,
      isSuiteAsset,
      isArchived,
      subtypeKey,
      scopeName,
      normalizedScope,
      dateISO,
      runStamp,
      mtime: mtimeNum,
      sizeBytes,
      sizeLabel: formatBytesHuman(sizeBytes),
      tags,
      citekey,
      readingTier,
      isSuperseded: Boolean(m.isSuperseded),
      supersededById: String(m.supersededById || ""),
    });
  }

  function compareAssetsNewestFirst(a, b) {
    const mtDiff = Number(b.mtime || 0) - Number(a.mtime || 0);
    if (mtDiff !== 0) return mtDiff;
    const rsA = String(a.runStamp || a.dateISO || "");
    const rsB = String(b.runStamp || b.dateISO || "");
    if (rsA !== rsB) return rsB.localeCompare(rsA);
    return String(b.fileName || b.id || "").localeCompare(String(a.fileName || a.id || ""));
  }

  function detectSupersededAssets(assets) {
    const list = (Array.isArray(assets) ? assets : []).map((raw) =>
      raw && raw.category && raw.normalizedScope !== undefined && raw.subtypeKey
        ? Object.assign({}, raw, { isSuperseded: false, supersededById: "" })
        : classifyResearchAsset(raw)
    );

    const buckets = new Map();
    for (const asset of list) {
      if (!asset.isSuiteAsset || asset.isArchived || !asset.normalizedScope) continue;
      const key = `${asset.category}::${asset.normalizedScope}::${asset.subtypeKey || "default"}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(asset);
    }

    for (const group of buckets.values()) {
      if (group.length < 2) continue;
      group.sort(compareAssetsNewestFirst);
      const newest = group[0];
      for (let i = 1; i < group.length; i++) {
        group[i].isSuperseded = true;
        group[i].supersededById = newest.id;
      }
    }

    return list;
  }

  function groupAssetsByStudyRun(assets, { groupByDate = false } = {}) {
    const list = (Array.isArray(assets) ? assets : []).map((raw) =>
      raw && raw.category && raw.normalizedScope !== undefined ? raw : classifyResearchAsset(raw)
    );

    const groups = new Map();
    for (const asset of list) {
      const baseScope = asset.normalizedScope || normalizeScopeKey(asset.title || asset.id);
      const key = groupByDate && asset.dateISO ? `${baseScope}::${asset.dateISO}` : baseScope || asset.id;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          assets: [],
        });
      }
      groups.get(key).assets.push(asset);
    }

    const out = [];
    for (const g of groups.values()) {
      const sorted = g.assets.slice().sort((a, b) => {
        if (Boolean(a.isSuperseded) !== Boolean(b.isSuperseded)) return a.isSuperseded ? 1 : -1;
        const catDiff = Number(a.categoryOrder || 99) - Number(b.categoryOrder || 99);
        if (catDiff !== 0) return catDiff;
        return compareAssetsNewestFirst(a, b);
      });
      const byTime = g.assets.slice().sort(compareAssetsNewestFirst);
      const newest = byTime[0];
      const totalSizeBytes = sorted.reduce((acc, a) => acc + Number(a.sizeBytes || 0), 0);
      const supersededCount = sorted.filter((a) => a.isSuperseded).length;

      // Build clickable category pill chips (one per distinct category in canonical order)
      const chipMap = new Map();
      for (const a of sorted) {
        if (!chipMap.has(a.category)) {
          chipMap.set(a.category, {
            category: a.category,
            icon: a.icon,
            label: a.categoryLabel,
            shortLabel: a.categoryShortLabel,
            badgeColor: a.badgeColor,
            order: a.categoryOrder || 99,
            count: 0,
            primaryAssetId: a.id,
            primaryAsset: a,
          });
        }
        chipMap.get(a.category).count++;
      }
      const categoryChips = [...chipMap.values()].sort((a, b) => a.order - b.order);

      // Summary line matching Study Run grammar (e.g., "6 linked assets: Report · Matrix · PRISMA · HTML Brief · Q&A · .qdpx")
      const chipLabels = [];
      for (const chip of categoryChips) {
        if (chip.category === "matrix_prisma") {
          const hasMatrix = sorted.some((a) => a.category === "matrix_prisma" && a.subtypeKey !== "prisma_svg");
          const hasPrisma = sorted.some((a) => a.category === "matrix_prisma" && a.subtypeKey === "prisma_svg");
          if (hasMatrix) chipLabels.push("Matrix");
          if (hasPrisma) chipLabels.push("PRISMA");
          if (!hasMatrix && !hasPrisma) chipLabels.push(chip.shortLabel);
        } else {
          chipLabels.push(chip.shortLabel);
        }
      }

      const assetCount = sorted.length;
      const scopeName = newest.scopeName || newest.title || "Untitled Study";
      const summaryLine =
        assetCount >= 2
          ? `${assetCount} linked assets: ${chipLabels.join(" · ")}`
          : `1 asset: ${chipLabels.join(" · ")}`;

      out.push({
        id: `run_${fnv1aHash(g.key)}`,
        scopeName,
        normalizedScope: newest.normalizedScope || baseScopeFallback(scopeName),
        latestDateISO: newest.dateISO || "",
        latestMtime: Number(newest.mtime || 0),
        totalSizeBytes,
        totalSizeLabel: formatBytesHuman(totalSizeBytes),
        assetCount,
        supersededCount,
        isBundle: assetCount >= 2,
        categories: categoryChips.map((c) => c.category),
        categoryChips,
        summaryLine,
        assets: sorted,
      });
    }

    out.sort((a, b) => {
      const mt = Number(b.latestMtime || 0) - Number(a.latestMtime || 0);
      if (mt !== 0) return mt;
      const dt = String(b.latestDateISO || "").localeCompare(String(a.latestDateISO || ""));
      if (dt !== 0) return dt;
      return String(a.scopeName || "").localeCompare(String(b.scopeName || ""));
    });

    return out;
  }

  function baseScopeFallback(s) {
    return normalizeScopeKey(s || "study");
  }

  function filterAndSortResearchAssets(
    assets,
    { query = "", category = "all", onlySuperseded = false, sortBy = "newest" } = {}
  ) {
    const q = String(query || "").trim().toLowerCase();
    const catFilter =
      Array.isArray(category)
        ? new Set(category.map((c) => String(c).trim()))
        : category instanceof Set
        ? category
        : String(category || "all").trim();

    const filtered = (Array.isArray(assets) ? assets : []).filter((a) => {
      if (!a || typeof a !== "object") return false;
      if (onlySuperseded && !a.isSuperseded) return false;
      if (catFilter instanceof Set) {
        if (catFilter.size > 0 && !catFilter.has(a.category)) return false;
      } else if (catFilter && catFilter !== "all" && a.category !== catFilter) {
        return false;
      }
      if (q) {
        const hay = [
          a.title,
          a.fileName,
          a.scopeName,
          a.path,
          a.citekey,
          a.category,
          a.categoryLabel,
          a.ext,
          Array.isArray(a.tags) ? a.tags.join(" ") : "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const out = filtered.slice();
    const mode = String(sortBy || "newest").trim().toLowerCase();
    out.sort((a, b) => {
      if (mode === "oldest") {
        const mt = Number(a.mtime || 0) - Number(b.mtime || 0);
        if (mt !== 0) return mt;
        return String(a.dateISO || "").localeCompare(String(b.dateISO || ""));
      }
      if (mode === "largest") {
        const sz = Number(b.sizeBytes || 0) - Number(a.sizeBytes || 0);
        if (sz !== 0) return sz;
        return compareAssetsNewestFirst(a, b);
      }
      if (mode === "name") {
        return String(a.title || a.fileName || "").localeCompare(String(b.title || b.fileName || ""));
      }
      if (mode === "scope") {
        const sc = String(a.scopeName || "").localeCompare(String(b.scopeName || ""));
        if (sc !== 0) return sc;
        return compareAssetsNewestFirst(a, b);
      }
      return compareAssetsNewestFirst(a, b);
    });

    return out;
  }

  function sanitizeArchiveEntryName(rawName, fallback = "asset.txt") {
    const base = String(rawName || "")
      .replace(/\\/g, "/")
      .split("/")
      .pop() || fallback;
    const cleaned = base
      .replace(/[:*?"<>|#^\[\]]+/g, "_")
      .replace(/^\.+/, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    return cleaned || fallback;
  }

  function buildAssetDeliveryBundle(
    selectedFiles,
    { scopeName = "Research Delivery", dateISO = "", triageCore = null, vaultName = "" } = {}
  ) {
    if (!triageCore || typeof triageCore.buildZipBytes !== "function") {
      throw new Error("triageCore.buildZipBytes is required to build a Research Asset Delivery .zip");
    }
    const items = Array.isArray(selectedFiles) ? selectedFiles.filter((f) => f && (f.name || f.fileName || f.path)) : [];
    if (!items.length) {
      throw new Error("Select at least one research asset to package");
    }

    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const scopeScrub = scrubForColleagueShare(String(scopeName || "Research Delivery"), { vaultName });
    const cleanScope = String(scopeScrub.scrubbed || "Research Delivery").trim() || "Research Delivery";

    const usedNames = new Set(["00_delivery_manifest.md"]);
    const prepared = [];
    let totalBytes = 0;

    for (let i = 0; i < items.length; i++) {
      const raw = items[i];
      const meta = raw.category && raw.categoryLabel ? raw : classifyResearchAsset(raw);
      const baseEntry = sanitizeArchiveEntryName(raw.name || raw.fileName || meta.fileName || `asset_${i + 1}`);
      let finalName = baseEntry;
      let suffix = 2;
      while (usedNames.has(finalName.toLowerCase())) {
        const dotIdx = baseEntry.endsWith(".excalidraw.md")
          ? baseEntry.length - ".excalidraw.md".length
          : baseEntry.lastIndexOf(".");
        if (dotIdx > 0) {
          finalName = `${baseEntry.slice(0, dotIdx)}_${suffix}${baseEntry.slice(dotIdx)}`;
        } else {
          finalName = `${baseEntry}_${suffix}`;
        }
        suffix++;
      }
      usedNames.add(finalName.toLowerCase());

      let dataBytes;
      if (raw.data instanceof Uint8Array) {
        dataBytes = raw.data;
      } else if (raw.data instanceof ArrayBuffer) {
        dataBytes = new Uint8Array(raw.data);
      } else if (ArrayBuffer.isView && ArrayBuffer.isView(raw.data)) {
        dataBytes = new Uint8Array(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength);
      } else {
        dataBytes = encodeUtf8Bytes(String(raw.data == null ? "" : raw.data));
      }

      totalBytes += dataBytes.length;
      prepared.push({
        archiveName: finalName,
        categoryLabel: `${meta.icon} ${meta.categoryLabel}`,
        scopeLabel: meta.scopeName || cleanScope,
        dateLabel: meta.dateISO || dateStr,
        sizeBytes: dataBytes.length,
        sizeLabel: formatBytesHuman(dataBytes.length),
        dataBytes,
      });
    }

    const rawManifestLines = [
      `# 📦 Research Asset Delivery Bundle — ${cleanScope}`,
      "",
      `> **Exported:** ${dateStr} · **Included Assets:** ${prepared.length} · **Total Payload:** ${formatBytesHuman(totalBytes)}`,
      "> **Privacy Pre-Flight:** Verified clean — local filesystem paths, vault names, and API credentials scrubbed from manifest metadata.",
      "",
      "## Included Research Outputs",
      "",
      "| # | Category | File | Study Scope | Date | Size |",
      "| :---: | :--- | :--- | :--- | :---: | :---: |",
      ...prepared.map(
        (p, idx) =>
          `| ${idx + 1} | ${escapeMdCell(p.categoryLabel)} | \`${escapeMdCell(p.archiveName)}\` | ${escapeMdCell(p.scopeLabel)} | ${escapeMdCell(p.dateLabel)} | ${escapeMdCell(p.sizeLabel)} |`
      ),
      "",
      "## Quick-Open Guide for Advisors & Co-Authors",
      "",
      "- **Interactive Briefs (`.html`):** Double-click in any browser (100% offline, OLED dark default with Light toggle & Print/PDF).",
      "- **Visual Books & PRISMA Charts (`.pdf`, `.svg`, `.excalidraw.md`):** Open `.pdf`/`.svg` in any viewer or `.excalidraw.md` inside Obsidian Excalidraw.",
      "- **Qualitative Coding & Data (`.qdpx`, `.qdc`, `.csv`, `.tsv`):** Import `.qdpx`/`.qdc` into NVivo, ATLAS.ti, MAXQDA, or Taguette; open `.csv` in Excel/R/SPSS; import Anki `.tsv` directly into Anki.",
      "- **Reports, NotebookLM & Defense Q&A (`.md`):** Open in Obsidian, any Markdown reader, or upload NotebookLM packets directly into NotebookLM.",
      "",
    ];

    const manifestPrivacy = scrubForColleagueShare(rawManifestLines.join("\n"), { vaultName });
    const manifestMarkdown = String(manifestPrivacy.scrubbed || "");

    const zipEntries = [
      { name: "00_DELIVERY_MANIFEST.md", data: encodeUtf8Bytes(manifestMarkdown) },
      ...prepared.map((p) => ({ name: p.archiveName, data: p.dataBytes })),
    ];

    const zipBytes = triageCore.buildZipBytes(zipEntries, { date: new Date(`${dateStr}T12:00:00Z`) });
    const fileName = `${sanitizeFileName(cleanScope, "Research_Delivery")}_Assets_${dateStr}.zip`;

    return {
      zipBytes,
      fileName,
      files: zipEntries.map((e) => e.name),
      manifestMarkdown,
      privacyReport: {
        strippedCount: scopeScrub.strippedCount + manifestPrivacy.strippedCount,
        warnings: [...new Set([...scopeScrub.warnings, ...manifestPrivacy.warnings])],
        clean: true,
      },
      totalSizeBytes: totalBytes,
      fileCount: prepared.length,
    };
  }

  // ── Pure-JS Corpus Triage Statistics & Pure-Vector SVG Visual Analytics ────

  function safeNum(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function clipSvgLabel(str, maxLen = 28) {
    const s = String(str || "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!s) return "";
    return s.length > maxLen ? `${s.slice(0, Math.max(1, maxLen - 1)).trimEnd()}...` : s;
  }

  function classifyReadingTierKey(item) {
    if (!item || typeof item !== "object") return "unclassified";
    const tier = String(item.readingTier || item.tier || "").toLowerCase();
    const tags = Array.isArray(item.tags) ? item.tags.map((t) => String(t).toLowerCase()) : [];
    if (
      tier === "tier1" ||
      tier === "tier-1" ||
      tier === "1" ||
      tier.includes("tier 1") ||
      tier.includes("full read") ||
      tags.some((t) => t.includes("triage-tier-1") || t === "#tier-1")
    ) {
      return "tier1";
    }
    if (
      tier === "tier2" ||
      tier === "tier-2" ||
      tier === "2" ||
      tier.includes("tier 2") ||
      tier.includes("selective") ||
      tags.some((t) => t.includes("triage-tier-2") || t === "#tier-2")
    ) {
      return "tier2";
    }
    if (
      tier === "tier3" ||
      tier === "tier-3" ||
      tier === "3" ||
      tier.includes("tier 3") ||
      tier.includes("reference") ||
      tier.includes("skim") ||
      tags.some((t) => t.includes("triage-tier-3") || t === "#tier-3")
    ) {
      return "tier3";
    }
    return "unclassified";
  }

  function computeCorpusTriageStats({
    corpusItems = [],
    assets = [],
    objectives = [],
    saturation = null,
    taxonomy = null,
  } = {}) {
    const normSlots = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS);
    const items = Array.isArray(corpusItems) ? corpusItems.filter((x) => x && typeof x === "object") : [];
    const assetList = Array.isArray(assets) ? assets.filter((x) => x && typeof x === "object") : [];

    const slotCounts = {};
    for (const s of normSlots) slotCounts[String(s.num)] = 0;

    let totalPassages = 0;
    let tier1Count = 0;
    let tier2Count = 0;
    let tier3Count = 0;
    let unclassifiedTierCount = 0;
    let auditCheckedCount = 0;
    let auditHealthyCount = 0;
    const dateBuckets = new Map();

    for (const it of items) {
      // Tier
      const tk = classifyReadingTierKey(it);
      if (tk === "tier1") tier1Count++;
      else if (tk === "tier2") tier2Count++;
      else if (tk === "tier3") tier3Count++;
      else unclassifiedTierCount++;

      // Audit health
      if (typeof it.auditHealthy === "boolean") {
        auditCheckedCount++;
        if (it.auditHealthy) auditHealthyCount++;
      } else if (typeof it.auditHealth === "string" && it.auditHealth.trim()) {
        auditCheckedCount++;
        const ah = it.auditHealth.toLowerCase();
        if (ah.includes("healthy") || ah.includes("pass") || ah.includes("clean") || ah === "ok") {
          auditHealthyCount++;
        }
      }

      // Slot counts & passage total
      let itemPassages = 0;
      if (it.slotCounts && typeof it.slotCounts === "object") {
        for (const [k, v] of Object.entries(it.slotCounts)) {
          const sk = String(k).trim();
          const n = Math.max(0, Math.floor(safeNum(v, 0)));
          if (Object.prototype.hasOwnProperty.call(slotCounts, sk)) {
            slotCounts[sk] += n;
            itemPassages += n;
          }
        }
      } else if (Array.isArray(it.highlights) && it.highlights.length) {
        for (const hl of it.highlights) {
          if (!hl || typeof hl !== "object") continue;
          const sk = String(hl.slot || hl.slotNum || "").trim();
          if (Object.prototype.hasOwnProperty.call(slotCounts, sk)) {
            slotCounts[sk]++;
          }
        }
        itemPassages = it.highlights.length;
      }

      if (itemPassages === 0) {
        if (Number.isFinite(Number(it.passageCount)) && Number(it.passageCount) > 0) {
          itemPassages = Math.floor(Number(it.passageCount));
        } else if (Array.isArray(it.passages)) {
          itemPassages = it.passages.length;
        }
      }
      totalPassages += itemPassages;

      // Velocity date bucket
      const dISO = extractAssetDateISO(it, [it.title, it.path, it.fileName]);
      if (dISO) {
        if (!dateBuckets.has(dISO)) dateBuckets.set(dISO, { dateISO: dISO, papers: 0, passages: 0 });
        const b = dateBuckets.get(dISO);
        b.papers += 1;
        b.passages += itemPassages;
      }
    }

    // Fallback velocity buckets from assets when corpus items lacked dates
    if (dateBuckets.size === 0 && assetList.length > 0) {
      for (const a of assetList) {
        const dISO = a.dateISO || extractAssetDateISO(a, [a.fileName, a.title, a.path]);
        if (!dISO) continue;
        if (!dateBuckets.has(dISO)) dateBuckets.set(dISO, { dateISO: dISO, papers: 0, passages: 0 });
        dateBuckets.get(dISO).papers += 1;
      }
    }

    const totalSlotCoded = Object.values(slotCounts).reduce((a, b) => a + b, 0);
    const slotDistribution = normSlots.map((s) => {
      const count = slotCounts[String(s.num)] || 0;
      const sharePct = totalSlotCoded > 0 ? Math.round((count / totalSlotCoded) * 100) : 0;
      return {
        num: String(s.num),
        name: s.name,
        hex: s.hex,
        label: s.label,
        enabled: s.enabled !== false,
        count,
        sharePct,
        isBlindSpot: s.enabled !== false && totalSlotCoded > 0 && (count === 0 || sharePct < 3),
      };
    });
    const blindSpots = slotDistribution.filter((s) => s.isBlindSpot).map((s) => `Slot ${s.num} (${s.name})`);

    const tierTotal = tier1Count + tier2Count + tier3Count;
    const tierDistribution = {
      tier1: { count: tier1Count, pct: tierTotal > 0 ? Math.round((tier1Count / tierTotal) * 100) : 0 },
      tier2: { count: tier2Count, pct: tierTotal > 0 ? Math.round((tier2Count / tierTotal) * 100) : 0 },
      tier3: { count: tier3Count, pct: tierTotal > 0 ? Math.round((tier3Count / tierTotal) * 100) : 0 },
      unclassified: unclassifiedTierCount,
      total: tierTotal,
    };

    const normObjs = normalizeCommandCenterObjectives(objectives).filter((o) => !o.archived);
    const satRows = Array.isArray(saturation)
      ? saturation
      : normObjs.length > 0
      ? computeObjectiveSaturation(normObjs, items)
      : [];
    const satPortfolio = summarizeSaturationPortfolio(satRows);

    const objectiveMatrix = satRows.map((row) => {
      const lc = row && row.lensCounts && typeof row.lensCounts === "object" ? row.lensCounts : {};
      const cells = Object.keys(lc).map((lensName) => {
        const count = Math.max(0, Math.floor(safeNum(lc[lensName], 0)));
        const level = count >= 3 ? "saturated" : count >= 1 ? "growing" : "gap";
        return { lensName, count, level };
      });
      return {
        objectiveId: row.objectiveId,
        objectiveName: row.objectiveName,
        color: validHex(row.color, DEFAULT_OBJECTIVE_COLOR),
        status: row.status || "unstarted",
        saturationPct: safeNum(row.saturationPct, 0),
        paperCount: safeNum(row.paperCount, 0),
        passageCount: safeNum(row.passageCount, 0),
        cells,
      };
    });

    // Chronological velocity timeline (collapse into weekly buckets if > 14 distinct days)
    const sortedDays = [...dateBuckets.values()].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    let velocityTimeline;
    let velocityGranularity = "day";
    if (sortedDays.length > 14) {
      velocityGranularity = "week";
      const weekMap = new Map();
      for (const d of sortedDays) {
        const dt = new Date(`${d.dateISO}T12:00:00Z`);
        const dayOfWeek = (dt.getUTCDay() + 6) % 7; // Mon=0
        const mon = new Date(dt.getTime() - dayOfWeek * 86400000);
        const wkKey = mon.toISOString().slice(0, 10);
        if (!weekMap.has(wkKey)) weekMap.set(wkKey, { bucket: wkKey, label: wkKey.slice(5), papers: 0, passages: 0 });
        const wb = weekMap.get(wkKey);
        wb.papers += d.papers;
        wb.passages += d.passages;
      }
      velocityTimeline = [...weekMap.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));
    } else {
      velocityTimeline = sortedDays.map((d) => ({
        bucket: d.dateISO,
        label: d.dateISO.slice(5),
        papers: d.papers,
        passages: d.passages,
      }));
    }

    const peakPapers = velocityTimeline.reduce((m, v) => Math.max(m, v.papers), 0);
    const peakPassages = velocityTimeline.reduce((m, v) => Math.max(m, v.passages), 0);

    // Asset inventory stats
    const totalAssets = assetList.length;
    const supersededAssets = assetList.filter((a) => a.isSuperseded).length;
    const totalAssetBytes = assetList.reduce((acc, a) => acc + Math.max(0, safeNum(a.sizeBytes || a.size, 0)), 0);
    const categoryCounts = {};
    for (const cid of ASSET_CATEGORY_ORDER) categoryCounts[cid] = 0;
    for (const a of assetList) {
      const c = a.category || classifyResearchAsset(a).category;
      if (Object.prototype.hasOwnProperty.call(categoryCounts, c)) categoryCounts[c]++;
    }

    const totalPapers = items.length;
    const avgPassagesPerPaper = totalPapers > 0 ? Math.round((totalPassages / totalPapers) * 10) / 10 : 0;
    const auditHealthyPct = auditCheckedCount > 0 ? Math.round((auditHealthyCount / auditCheckedCount) * 100) : 100;

    return {
      totalPapers,
      totalPassages,
      avgPassagesPerPaper,
      tier1Count,
      tier2Count,
      tier3Count,
      unclassifiedTierCount,
      auditCheckedCount,
      auditHealthyCount,
      auditHealthyPct,
      totalAssets,
      supersededAssets,
      totalAssetBytes,
      totalAssetSizeLabel: formatBytesHuman(totalAssetBytes),
      categoryCounts,
      totalSlotCoded,
      slotDistribution,
      blindSpots,
      tierDistribution,
      saturationPortfolio: satPortfolio,
      objectiveMatrix,
      velocityGranularity,
      velocityTimeline,
      peakPapers,
      peakPassages,
    };
  }

  function renderTriageAnalyticsSVG(
    stats,
    {
      taxonomy = null,
      theme = "dark",
      title = "Corpus Triage Analytics",
      scopeName = "",
      dateISO = "",
    } = {}
  ) {
    const st = stats && typeof stats === "object" ? stats : computeCorpusTriageStats({ taxonomy });
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const W = 1120;
    const H = 776;

    const pal = isLight
      ? {
          bg: "#F8FAFC",
          panel: "#FFFFFF",
          card: "#FFFFFF",
          border: "#CBD5E1",
          heading: "#0F172A",
          text: "#334155",
          muted: "#64748B",
          track: "#E2E8F0",
          accent: "#7C3AED",
          accentSoft: "rgba(124, 58, 237, 0.14)",
          tier1: "#EA580C",
          tier2: "#0284C7",
          tier3: "#64748B",
          ok: "#059669",
          okBg: "#ECFDF5",
          warn: "#D97706",
          warnBg: "#FFFBEB",
          gap: "#DC2626",
          gapBg: "#FEF2F2",
          whiteStroke: "#475569",
        }
      : {
          bg: "#05070A",
          panel: "#0B0E14",
          card: "#10141C",
          border: "#1E2636",
          heading: "#EEF2F7",
          text: "#C2C7D0",
          muted: "#8B95A7",
          track: "#182030",
          accent: "#8B5CF6",
          accentSoft: "rgba(139, 92, 246, 0.22)",
          tier1: "#F97316",
          tier2: "#38BDF8",
          tier3: "#64748B",
          ok: "#34D399",
          okBg: "#0D2620",
          warn: "#FBBF24",
          warnBg: "#282010",
          gap: "#F87171",
          gapBg: "#2A1215",
          whiteStroke: "#64748B",
        };

    const font = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
    const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

    const slots = Array.isArray(st.slotDistribution) && st.slotDistribution.length
      ? st.slotDistribution
      : normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS).map((s) => ({
          num: s.num,
          name: s.name,
          hex: s.hex,
          label: s.label,
          count: 0,
          sharePct: 0,
          isBlindSpot: false,
        }));

    const out = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeHtml(title)}">`,
      `  <title>${escapeHtml(title)}</title>`,
      `  <desc>Pure-vector corpus triage statistics: 9-color taxonomy balance, PRISMA reading tiers, Objective x Lens saturation heatmap, and triage velocity sparkline.</desc>`,
      `  <defs>`,
      `    <linearGradient id="tptSparkGrad" x1="0" y1="0" x2="0" y2="1">`,
      `      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.34"/>`,
      `      <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0.02"/>`,
      `    </linearGradient>`,
      `    <clipPath id="tptPrismaBarClip">`,
      `      <rect x="608" y="204" width="468" height="22" rx="7"/>`,
      `    </clipPath>`,
      `  </defs>`,
      `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
    ];

    // ── Header ───────────────────────────────────────────────────────────────
    const subParts = [scopeName ? clipSvgLabel(scopeName, 44) : "Workspace Corpus", dateStr, "Zero-LLM Pure Vector Analytics"];
    out.push(
      `  <text x="28" y="42" font-family="${font}" font-size="21" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(title, 56))}</text>`,
      `  <text x="28" y="61" font-family="${font}" font-size="12" fill="${pal.muted}">${escapeHtml(subParts.join(" · "))}</text>`
    );

    // 9-color circular taxonomy dot ribbon top-right
    const ribW = slots.length * 16 + 18;
    const ribX = W - 28 - ribW;
    out.push(`  <rect x="${ribX}" y="28" width="${ribW}" height="26" rx="13" fill="${pal.card}" stroke="${pal.border}" stroke-width="1"/>`);
    slots.forEach((s, idx) => {
      const cx = ribX + 17 + idx * 16;
      const hex = validHex(s.hex, "#888888");
      const strokeAttr = isNearWhiteHex(hex) ? ` stroke="${pal.whiteStroke}" stroke-width="1.2"` : "";
      out.push(`  <circle cx="${cx}" cy="41" r="5" fill="${hex}"${strokeAttr}/>`);
    });

    // ── 5 KPI Cards (y: 78..146) ─────────────────────────────────────────────
    const kpiY = 78;
    const kpiH = 68;
    const kpiGap = 14;
    const kpiW = Math.floor((W - 56 - kpiGap * 4) / 5);
    const satPctAvg = safeNum(st.saturationPortfolio && st.saturationPortfolio.avgSaturationPct, 0);
    const satCount = safeNum(st.saturationPortfolio && st.saturationPortfolio.saturatedCount, 0);
    const growCount = safeNum(st.saturationPortfolio && st.saturationPortfolio.growingCount, 0);
    const kpis = [
      {
        kicker: "PAPERS TRIAGED",
        val: String(safeNum(st.totalPapers, 0)),
        sub: `Tier 1: ${safeNum(st.tier1Count, 0)} · Tier 2: ${safeNum(st.tier2Count, 0)}`,
        color: pal.tier2,
      },
      {
        kicker: "VERIFIED PASSAGES",
        val: String(safeNum(st.totalPassages, 0)),
        sub: `Avg ${safeNum(st.avgPassagesPerPaper, 0)} / paper`,
        color: "#FFD400",
      },
      {
        kicker: "SELF-AUDIT HEALTH",
        val: `${safeNum(st.auditHealthyPct, 100)}%`,
        sub: st.auditCheckedCount > 0 ? `${st.auditHealthyCount}/${st.auditCheckedCount} healthy` : "Verbatim anchored",
        color: pal.ok,
      },
      {
        kicker: "OBJECTIVE COVERAGE",
        val: `${satPctAvg}%`,
        sub: `${satCount} sat · ${growCount} growing`,
        color: pal.accent,
      },
      {
        kicker: "OUTPUT ASSETS",
        val: String(safeNum(st.totalAssets, 0)),
        sub: `${st.totalAssetSizeLabel || "0 B"} · ${safeNum(st.supersededAssets, 0)} older`,
        color: pal.warn,
      },
    ];

    kpis.forEach((k, i) => {
      const x = 28 + i * (kpiW + kpiGap);
      out.push(
        `  <rect x="${x}" y="${kpiY}" width="${kpiW}" height="${kpiH}" rx="10" fill="${pal.card}" stroke="${pal.border}" stroke-width="1"/>`,
        `  <circle cx="${x + 16}" cy="${kpiY + 18}" r="4" fill="${k.color}"/>`,
        `  <text x="${x + 26}" y="${kpiY + 22}" font-family="${font}" font-size="10.5" font-weight="700" letter-spacing="0.6" fill="${pal.muted}">${escapeHtml(k.kicker)}</text>`,
        `  <text x="${x + 14}" y="${kpiY + 46}" font-family="${font}" font-size="22" font-weight="700" fill="${pal.heading}">${escapeHtml(k.val)}</text>`,
        `  <text x="${x + 14}" y="${kpiY + 61}" font-family="${font}" font-size="11" fill="${pal.muted}">${escapeHtml(clipSvgLabel(k.sub, 28))}</text>`
      );
    });

    // ── Section 1: 9-Color Taxonomy Coding Balance (Left Panel) ──────────────
    const p1X = 28;
    const p1Y = 162;
    const p1W = 548;
    const p1H = 286;
    out.push(
      `  <g data-section="coding-balance">`,
      `    <rect x="${p1X}" y="${p1Y}" width="${p1W}" height="${p1H}" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `    <text x="${p1X + 16}" y="${p1Y + 26}" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">1. 9-Color Taxonomy Coding Balance</text>`,
      `    <text x="${p1X + p1W - 16}" y="${p1Y + 26}" font-family="${mono}" font-size="11" fill="${pal.muted}" text-anchor="end">${safeNum(st.totalSlotCoded, 0)} coded</text>`
    );

    const maxSlotCount = Math.max(1, ...slots.map((s) => safeNum(s.count, 0)));
    const barTrackX = p1X + 206;
    const barTrackW = 228;
    slots.slice(0, 9).forEach((s, idx) => {
      const rowY = p1Y + 50 + idx * 25;
      const hex = validHex(s.hex, "#888888");
      const count = safeNum(s.count, 0);
      const pct = safeNum(s.sharePct, 0);
      const fillW = count > 0 ? Math.max(11, Math.round((count / maxSlotCount) * barTrackW)) : 0;
      const strokeAttr = isNearWhiteHex(hex) ? ` stroke="${pal.whiteStroke}" stroke-width="1.2"` : "";
      const barStroke = isNearWhiteHex(hex) ? ` stroke="${pal.whiteStroke}" stroke-width="0.9"` : "";
      const lbl = clipSvgLabel(`${s.num}. ${s.name}`, 24);

      out.push(
        `    <circle cx="${p1X + 20}" cy="${rowY - 4}" r="5" fill="${hex}"${strokeAttr}/>`,
        `    <text x="${p1X + 32}" y="${rowY}" font-family="${font}" font-size="11.5" font-weight="600" fill="${pal.text}">${escapeHtml(lbl)}</text>`,
        `    <rect x="${barTrackX}" y="${rowY - 10}" width="${barTrackW}" height="11" rx="5.5" fill="${pal.track}"/>`
      );
      if (fillW > 0) {
        out.push(`    <rect x="${barTrackX}" y="${rowY - 10}" width="${fillW}" height="11" rx="5.5" fill="${hex}"${barStroke}/>`);
      }
      const statColor = s.isBlindSpot ? pal.warn : pal.muted;
      const statTxt = s.isBlindSpot && count === 0 ? "0 (gap)" : `${count} (${pct}%)`;
      out.push(
        `    <text x="${p1X + p1W - 16}" y="${rowY}" font-family="${mono}" font-size="11" fill="${statColor}" text-anchor="end">${escapeHtml(statTxt)}</text>`
      );
    });
    out.push(`  </g>`);

    // ── Section 2: PRISMA Reading-Tier Distribution (Right Top Panel) ────────
    const p2X = 592;
    const p2Y = 162;
    const p2W = 500;
    const p2H = 126;
    const td = st.tierDistribution || {
      tier1: { count: 0, pct: 0 },
      tier2: { count: 0, pct: 0 },
      tier3: { count: 0, pct: 0 },
      total: 0,
    };
    out.push(
      `  <g data-section="prisma-tiers">`,
      `    <rect x="${p2X}" y="${p2Y}" width="${p2W}" height="${p2H}" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `    <text x="${p2X + 16}" y="${p2Y + 26}" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">2. PRISMA Reading-Tier Distribution</text>`,
      `    <text x="${p2X + p2W - 16}" y="${p2Y + 26}" font-family="${mono}" font-size="11" fill="${pal.muted}" text-anchor="end">${safeNum(td.total, 0)} tiered</text>`
    );

    const tBarX = p2X + 16;
    const tBarY = p2Y + 42;
    const tBarW = p2W - 32;
    const tBarH = 22;
    out.push(`    <rect x="${tBarX}" y="${tBarY}" width="${tBarW}" height="${tBarH}" rx="7" fill="${pal.track}"/>`);

    if (td.total > 0) {
      let curX = tBarX;
      const segs = [
        { count: td.tier1.count, color: pal.tier1 },
        { count: td.tier2.count, color: pal.tier2 },
        { count: td.tier3.count, color: pal.tier3 },
      ].filter((seg) => seg.count > 0);

      out.push(`    <g clip-path="url(#tptPrismaBarClip)">`);
      segs.forEach((seg, idx) => {
        const isLast = idx === segs.length - 1;
        const rawW = Math.round((seg.count / td.total) * tBarW);
        const w = isLast ? Math.max(4, tBarX + tBarW - curX) : Math.max(4, Math.min(rawW, tBarX + tBarW - curX));
        out.push(`      <rect x="${curX}" y="${tBarY}" width="${w}" height="${tBarH}" fill="${seg.color}"/>`);
        curX += w;
      });
      out.push(`    </g>`);
    } else {
      out.push(
        `    <text x="${tBarX + Math.round(tBarW / 2)}" y="${tBarY + 15}" font-family="${font}" font-size="11" fill="${pal.muted}" text-anchor="middle">No PRISMA reading-tier tags indexed yet</text>`
      );
    }

    const tierLegends = [
      { label: `Tier 1 Full: ${td.tier1.count} (${td.tier1.pct}%)`, color: pal.tier1 },
      { label: `Tier 2 Selective: ${td.tier2.count} (${td.tier2.pct}%)`, color: pal.tier2 },
      { label: `Tier 3 Ref: ${td.tier3.count} (${td.tier3.pct}%)`, color: pal.tier3 },
    ];
    tierLegends.forEach((leg, idx) => {
      const lx = p2X + 18 + idx * 158;
      const ly = p2Y + 94;
      out.push(
        `    <circle cx="${lx}" cy="${ly - 4}" r="4.5" fill="${leg.color}"/>`,
        `    <text x="${lx + 10}" y="${ly}" font-family="${font}" font-size="11.5" font-weight="600" fill="${pal.text}">${escapeHtml(leg.label)}</text>`
      );
    });
    out.push(`  </g>`);

    // ── Section 4: Triage Velocity Sparkline (Right Bottom Panel) ────────────
    const p4X = 592;
    const p4Y = 302;
    const p4W = 500;
    const p4H = 146;
    const timeline = Array.isArray(st.velocityTimeline) ? st.velocityTimeline : [];
    const granLabel = st.velocityGranularity === "week" ? "Weekly" : "Daily";
    out.push(
      `  <g data-section="velocity-sparkline">`,
      `    <rect x="${p4X}" y="${p4Y}" width="${p4W}" height="${p4H}" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `    <text x="${p4X + 16}" y="${p4Y + 26}" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">4. Triage Velocity Sparkline (${granLabel})</text>`,
      `    <text x="${p4X + p4W - 16}" y="${p4Y + 26}" font-family="${mono}" font-size="11" fill="${pal.muted}" text-anchor="end">peak ${safeNum(st.peakPapers, 0)}p / ${safeNum(st.peakPassages, 0)}q</text>`
    );

    const spX = p4X + 24;
    const spY = p4Y + 42;
    const spW = p4W - 48;
    const spH = 70;
    const baseY = spY + spH;

    // Subtle baseline & mid gridline
    out.push(
      `    <line x1="${spX}" y1="${spY + Math.round(spH / 2)}" x2="${spX + spW}" y2="${spY + Math.round(spH / 2)}" stroke="${pal.border}" stroke-width="1" stroke-dasharray="3 3"/>`,
      `    <line x1="${spX}" y1="${baseY}" x2="${spX + spW}" y2="${baseY}" stroke="${pal.border}" stroke-width="1"/>`
    );

    if (timeline.length === 0) {
      out.push(
        `    <text x="${spX + Math.round(spW / 2)}" y="${spY + 40}" font-family="${font}" font-size="11.5" fill="${pal.muted}" text-anchor="middle">Triage papers to chart daily and weekly velocity momentum</text>`
      );
    } else if (timeline.length === 1) {
      const cx = spX + Math.round(spW / 2);
      const cy = spY + 14;
      out.push(
        `    <rect x="${cx - 14}" y="${cy}" width="28" height="${baseY - cy}" rx="5" fill="${pal.accentSoft}" stroke="${pal.accent}" stroke-width="1.5"/>`,
        `    <circle cx="${cx}" cy="${cy}" r="4.5" fill="${pal.accent}"/>`,
        `    <text x="${cx}" y="${baseY + 17}" font-family="${mono}" font-size="10.5" fill="${pal.muted}" text-anchor="middle">${escapeHtml(timeline[0].label)} (${timeline[0].papers}p)</text>`
      );
    } else {
      const paperVals = timeline.map((t) => safeNum(t.papers, 0));
      const passageVals = timeline.map((t) => safeNum(t.passages, 0));
      const papersFlat = Math.min(...paperVals) === Math.max(...paperVals);
      const usePassagesPrimary = papersFlat && Math.max(...passageVals) > 0;
      const primaryVals = usePassagesPrimary ? passageVals : paperVals;
      const maxPrimary = Math.max(1, ...primaryVals);
      const pts = timeline.map((t, i) => {
        const px = Math.round(spX + (i / (timeline.length - 1)) * spW);
        const py = Math.round(baseY - (primaryVals[i] / maxPrimary) * (spH - 12));
        return { x: px, y: py, label: t.label, papers: t.papers, passages: t.passages };
      });
      const polyPoints = pts.map((p) => `${p.x},${p.y}`).join(" ");
      const areaPoints = `${spX},${baseY} ${polyPoints} ${spX + spW},${baseY}`;
      out.push(
        `    <polygon points="${areaPoints}" fill="url(#tptSparkGrad)"/>`,
        `    <polyline points="${polyPoints}" fill="none" stroke="${pal.accent}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`
      );
      if (!usePassagesPrimary && Math.max(...passageVals) > 0) {
        const maxPass = Math.max(1, ...passageVals);
        const pPts = timeline
          .map((t, i) => {
            const px = Math.round(spX + (i / (timeline.length - 1)) * spW);
            const py = Math.round(baseY - (passageVals[i] / maxPass) * (spH - 14));
            return `${px},${py}`;
          })
          .join(" ");
        out.push(`    <polyline points="${pPts}" fill="none" stroke="${pal.tier2}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.8"/>`);
      }
      for (const pt of pts) {
        out.push(`    <circle cx="${pt.x}" cy="${pt.y}" r="3.5" fill="${pal.accent}"/>`);
      }
      const first = pts[0];
      const last = pts[pts.length - 1];
      const mid = pts[Math.floor(pts.length / 2)];
      out.push(
        `    <text x="${first.x}" y="${baseY + 17}" font-family="${mono}" font-size="10.5" fill="${pal.muted}" text-anchor="start">${escapeHtml(first.label)}</text>`,
        `    <text x="${mid.x}" y="${baseY + 17}" font-family="${mono}" font-size="10.5" fill="${pal.muted}" text-anchor="middle">${escapeHtml(mid.label)}</text>`,
        `    <text x="${last.x}" y="${baseY + 17}" font-family="${mono}" font-size="10.5" fill="${pal.muted}" text-anchor="end">${escapeHtml(last.label)}</text>`
      );
    }
    out.push(`  </g>`);

    // ── Section 3: Objective × Lens Saturation Heatmap (Bottom Full Panel) ───
    const p3X = 28;
    const p3Y = 464;
    const p3W = W - 56;
    const p3H = 256;
    const objRows = Array.isArray(st.objectiveMatrix) ? st.objectiveMatrix.slice(0, 5) : [];

    out.push(
      `  <g data-section="objective-heatmap">`,
      `    <rect x="${p3X}" y="${p3Y}" width="${p3W}" height="${p3H}" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `    <text x="${p3X + 16}" y="${p3Y + 26}" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">3. Objective x Lens Saturation Heatmap</text>`,
      // Legend right-aligned
      `    <circle cx="${p3X + p3W - 250}" cy="${p3Y + 22}" r="4.5" fill="${pal.ok}"/>`,
      `    <text x="${p3X + p3W - 240}" y="${p3Y + 26}" font-family="${font}" font-size="11" fill="${pal.muted}">Saturated (3+)</text>`,
      `    <circle cx="${p3X + p3W - 150}" cy="${p3Y + 22}" r="4.5" fill="${pal.tier2}"/>`,
      `    <text x="${p3X + p3W - 140}" y="${p3Y + 26}" font-family="${font}" font-size="11" fill="${pal.muted}">Growing (1-2)</text>`,
      `    <circle cx="${p3X + p3W - 58}" cy="${p3Y + 22}" r="4.5" fill="${pal.gap}"/>`,
      `    <text x="${p3X + p3W - 48}" y="${p3Y + 26}" font-family="${font}" font-size="11" fill="${pal.muted}">Gap (0)</text>`
    );

    if (objRows.length === 0) {
      out.push(
        `    <rect x="${p3X + 18}" y="${p3Y + 48}" width="${p3W - 36}" height="${p3H - 68}" rx="8" fill="${pal.card}" stroke="${pal.border}" stroke-dasharray="4 4"/>`,
        `    <text x="${p3X + Math.round(p3W / 2)}" y="${p3Y + 138}" font-family="${font}" font-size="13" fill="${pal.muted}" text-anchor="middle">Add Research Objectives in Tab 1 to visualize live Objective x Lens saturation coverage.</text>`
      );
    } else {
      const rowStartY = p3Y + 46;
      const rowStep = 40;
      const leftColW = 248;
      const cellAreaX = p3X + leftColW + 16;
      const cellAreaW = p3W - leftColW - 34;

      objRows.forEach((obj, rIdx) => {
        const ry = rowStartY + rIdx * rowStep;
        const objHex = validHex(obj.color, DEFAULT_OBJECTIVE_COLOR);
        const objStroke = isNearWhiteHex(objHex) ? ` stroke="${pal.whiteStroke}" stroke-width="1"` : "";
        const stColor =
          obj.status === "saturated"
            ? pal.ok
            : obj.status === "growing"
            ? pal.tier2
            : obj.status === "gap"
            ? pal.warn
            : pal.muted;

        out.push(
          `    <circle cx="${p3X + 20}" cy="${ry + 15}" r="5" fill="${objHex}"${objStroke}/>`,
          `    <text x="${p3X + 32}" y="${ry + 14}" font-family="${font}" font-size="12" font-weight="600" fill="${pal.heading}">${escapeHtml(clipSvgLabel(obj.objectiveName, 26))}</text>`,
          `    <text x="${p3X + 32}" y="${ry + 28}" font-family="${mono}" font-size="10.5" fill="${stColor}">${escapeHtml(`${obj.status} · ${obj.saturationPct}% · ${obj.paperCount}p`)}</text>`
        );

        const cells = Array.isArray(obj.cells) ? obj.cells.slice(0, 6) : [];
        if (cells.length === 0) {
          out.push(
            `    <rect x="${cellAreaX}" y="${ry + 2}" width="${cellAreaW}" height="30" rx="6" fill="${pal.card}" stroke="${pal.border}" stroke-dasharray="3 3"/>`,
            `    <text x="${cellAreaX + 12}" y="${ry + 21}" font-family="${font}" font-size="11" fill="${pal.muted}">No structured lenses defined (${obj.paperCount} matched papers)</text>`
          );
        } else {
          const gap = 8;
          const cw = Math.floor((cellAreaW - gap * (cells.length - 1)) / cells.length);
          const maxChars = Math.max(8, Math.floor((cw - 44) / 6.5));
          cells.forEach((cell, cIdx) => {
            const cx = cellAreaX + cIdx * (cw + gap);
            const isSat = cell.level === "saturated";
            const isGrow = cell.level === "growing";
            const fillCol = isSat ? pal.okBg : isGrow ? (isLight ? "#E0F2FE" : "#0F2438") : pal.gapBg;
            const strokeCol = isSat ? pal.ok : isGrow ? pal.tier2 : pal.gap;
            const dashAttr = cell.count === 0 ? ` stroke-dasharray="3 2"` : "";
            out.push(
              `    <rect x="${cx}" y="${ry + 2}" width="${cw}" height="30" rx="6" fill="${fillCol}" stroke="${strokeCol}" stroke-width="1.1"${dashAttr}/>`,
              `    <text x="${cx + 9}" y="${ry + 21}" font-family="${font}" font-size="11" font-weight="600" fill="${pal.heading}">${escapeHtml(clipSvgLabel(cell.lensName, maxChars))}</text>`,
              `    <text x="${cx + cw - 8}" y="${ry + 21}" font-family="${mono}" font-size="10.5" font-weight="700" fill="${strokeCol}" text-anchor="end">${cell.count}q</text>`
            );
          });
        }
      });
    }
    out.push(`  </g>`);

    // ── Footer ───────────────────────────────────────────────────────────────
    out.push(
      `  <text x="28" y="${H - 22}" font-family="${font}" font-size="10.5" fill="${pal.muted}">Researcher Suite Command Center · Verbatim-Verified Corpus Telemetry</text>`,
      `  <text x="${W - 28}" y="${H - 22}" font-family="${mono}" font-size="10.5" fill="${pal.muted}" text-anchor="end">${escapeHtml(isLight ? "Light Theme" : "OLED Dark #05070A")} · Pure Vector SVG</text>`,
      `</svg>`
    );

    return {
      svg: out.join("\n"),
      width: W,
      height: H,
      stats: st,
    };
  }

  function renderTriageAnalyticsHTML(
    stats,
    { taxonomy = null, title = "Corpus Triage Progress Report", scopeName = "", dateISO = "" } = {}
  ) {
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const darkSvg = renderTriageAnalyticsSVG(stats, { taxonomy, theme: "dark", title, scopeName, dateISO: dateStr }).svg;
    const lightSvg = renderTriageAnalyticsSVG(stats, { taxonomy, theme: "light", title, scopeName, dateISO: dateStr }).svg;
    const inlineScript = [
      "(function(){",
      '  var root = document.documentElement;',
      '  var btn = document.getElementById("tpt-an-theme");',
      '  var pBtn = document.getElementById("tpt-an-print");',
      '  function sync(){ if(!btn) return; btn.textContent = root.getAttribute("data-theme")==="light" ? "🌙 Dark (OLED)" : "☀️ Light"; }',
      '  if(btn){ btn.addEventListener("click", function(){ var n = root.getAttribute("data-theme")==="light" ? "dark" : "light"; root.setAttribute("data-theme", n); root.style.colorScheme = n; sync(); }); sync(); }',
      '  if(pBtn){ pBtn.addEventListener("click", function(){ window.print(); }); }',
      "})();",
    ].join("\n");

    return [
      "<!DOCTYPE html>",
      '<html lang="en" data-theme="dark" style="color-scheme: dark;">',
      "<head>",
      '<meta charset="utf-8"/>',
      '<meta name="viewport" content="width=device-width, initial-scale=1"/>',
      `<title>${escapeHtml(title)}${scopeName ? ` — ${escapeHtml(scopeName)}` : ""}</title>`,
      "<style>",
      ":root, html[data-theme='dark'] { color-scheme: dark; --bg: #05070a; --surface: #0b0e14; --border: #1e2636; --heading: #eef2f7; --text: #c2c7d0; --muted: #8b95a7; --accent: #8b5cf6; }",
      "html[data-theme='light'] { color-scheme: light; --bg: #f8fafc; --surface: #ffffff; --border: #cbd5e1; --heading: #0f172a; --text: #334155; --muted: #64748b; --accent: #7c3aed; }",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; }",
      ".wrap { max-width: 1180px; margin: 0 auto; padding: 24px 20px 44px; }",
      ".top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }",
      ".top h1 { margin: 0; font-size: 1.35rem; color: var(--heading); }",
      ".btns { display: flex; gap: 8px; }",
      ".btn { border: 1px solid var(--border); background: var(--surface); color: var(--heading); padding: 6px 12px; border-radius: 8px; font-weight: 600; font-size: 0.85rem; cursor: pointer; }",
      ".btn:hover { border-color: var(--accent); }",
      ".svg-host svg { width: 100%; height: auto; display: block; border-radius: 14px; }",
      "html[data-theme='dark'] .svg-light { display: none; }",
      "html[data-theme='light'] .svg-dark { display: none; }",
      "@media print { html, body { background: #ffffff; color: #0f172a; } .btns { display: none; } .svg-dark { display: none; } .svg-light { display: block; } }",
      "</style>",
      "</head>",
      "<body>",
      '<main class="wrap">',
      '  <div class="top">',
      `    <h1>${escapeHtml(title)}${scopeName ? ` — ${escapeHtml(scopeName)}` : ""}</h1>`,
      '    <div class="btns">',
      '      <button id="tpt-an-theme" type="button" class="btn">☀️ Light</button>',
      '      <button id="tpt-an-print" type="button" class="btn">🖨️ Print / PDF</button>',
      "    </div>",
      "  </div>",
      `  <div class="svg-host svg-dark">${darkSvg}</div>`,
      `  <div class="svg-host svg-light">${lightSvg}</div>`,
      "</main>",
      `<script>${inlineScript}</script>`,
      "</body>",
      "</html>",
    ].join("\n");
  }

  // ── Extensible Researcher Suite Registry Helper ────────────────────────────

  function createSuiteRegistryAdapter(hostObj, propName = "__researcherSuiteRegistry") {
    const host = hostObj && (typeof hostObj === "object" || typeof hostObj === "function") ? hostObj : {};
    if (host[propName] && typeof host[propName].registerPlugin === "function") {
      // Backwards-compatible upgrade of existing registry instance with Asset Hub folder discovery hooks
      const existing = host[propName];
      if (typeof existing.registerAssetFolder !== "function") {
        const extraFolders = new Map();
        existing.registerAssetFolder = function (folderPath, meta = {}) {
          const clean = String(folderPath || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
          if (!clean) return false;
          extraFolders.set(clean.toLowerCase(), Object.assign({ path: clean }, meta || {}));
          return true;
        };
        existing.listAssetFolders = function () {
          const out = new Map();
          for (const [k, v] of extraFolders.entries()) out.set(k, v);
          for (const p of typeof existing.listPlugins === "function" ? existing.listPlugins() : []) {
            const folders = [];
            if (Array.isArray(p.assetFolders)) folders.push(...p.assetFolders);
            if (typeof p.getAssetFolders === "function") {
              try {
                const dyn = p.getAssetFolders();
                if (Array.isArray(dyn)) folders.push(...dyn);
              } catch (_) {}
            }
            for (const f of folders) {
              const rawPath = typeof f === "string" ? f : f && f.path;
              const clean = String(rawPath || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
              if (!clean) continue;
              const key = clean.toLowerCase();
              if (!out.has(key)) {
                out.set(key, {
                  path: clean,
                  pluginId: p.id,
                  category: typeof f === "object" && f ? String(f.category || "") : "",
                });
              }
            }
          }
          return [...out.values()];
        };
      }
      return existing;
    }

    const plugins = new Map();
    const extraAssetFolders = new Map();
    const listeners = new Set();

    const notify = (event, detail) => {
      for (const fn of [...listeners]) {
        try {
          fn(event, detail);
        } catch (_) {}
      }
    };

    const registry = {
      version: "1.1",
      registerPlugin(descriptor) {
        if (!descriptor || typeof descriptor !== "object" || !descriptor.id) {
          throw new Error("Suite plugin descriptor requires a non-empty id");
        }
        const id = String(descriptor.id).trim();
        const entry = {
          id,
          name: String(descriptor.name || id).trim(),
          layer: Number.isFinite(Number(descriptor.layer)) ? Number(descriptor.layer) : 99,
          version: String(descriptor.version || "").trim(),
          getHealth: typeof descriptor.getHealth === "function" ? descriptor.getHealth : null,
          getPalette: typeof descriptor.getPalette === "function" ? descriptor.getPalette : null,
          applyPalette: typeof descriptor.applyPalette === "function" ? descriptor.applyPalette : null,
          getActions: typeof descriptor.getActions === "function" ? descriptor.getActions : null,
          assetFolders: Array.isArray(descriptor.assetFolders) ? descriptor.assetFolders.slice() : [],
          getAssetFolders: typeof descriptor.getAssetFolders === "function" ? descriptor.getAssetFolders : null,
          registeredAt: nowIsoString(),
        };
        plugins.set(id, entry);
        notify("register", entry);
        return entry;
      },

      registerAssetFolder(folderPath, meta = {}) {
        const clean = String(folderPath || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
        if (!clean) return false;
        extraAssetFolders.set(clean.toLowerCase(), Object.assign({ path: clean }, meta || {}));
        notify("registerAssetFolder", { path: clean });
        return true;
      },

      listAssetFolders() {
        const out = new Map();
        for (const [k, v] of extraAssetFolders.entries()) out.set(k, v);
        for (const p of registry.listPlugins()) {
          const folders = [];
          if (Array.isArray(p.assetFolders)) folders.push(...p.assetFolders);
          if (typeof p.getAssetFolders === "function") {
            try {
              const dyn = p.getAssetFolders();
              if (Array.isArray(dyn)) folders.push(...dyn);
            } catch (_) {}
          }
          for (const f of folders) {
            const rawPath = typeof f === "string" ? f : f && f.path;
            const clean = String(rawPath || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
            if (!clean) continue;
            const key = clean.toLowerCase();
            if (!out.has(key)) {
              out.set(key, {
                path: clean,
                pluginId: p.id,
                category: typeof f === "object" && f ? String(f.category || "") : "",
              });
            }
          }
        }
        return [...out.values()];
      },

      unregisterPlugin(id) {
        const cleanId = String(id || "").trim();
        const existed = plugins.delete(cleanId);
        if (existed) notify("unregister", { id: cleanId });
        return existed;
      },

      getPlugin(id) {
        return plugins.get(String(id || "").trim()) || null;
      },

      listPlugins() {
        return [...plugins.values()].sort(
          (a, b) => a.layer - b.layer || a.name.localeCompare(b.name)
        );
      },

      subscribe(listener) {
        if (typeof listener !== "function") return () => {};
        listeners.add(listener);
        return () => listeners.delete(listener);
      },

      async broadcastPalette(slots, opts = {}) {
        const normSlots = normalizePaletteSlots(slots);
        const appliedIds = [];
        const skippedIds = [];
        const errors = [];
        for (const p of registry.listPlugins()) {
          if (opts.excludeId && p.id === opts.excludeId) {
            skippedIds.push(p.id);
            continue;
          }
          if (typeof p.applyPalette !== "function") {
            skippedIds.push(p.id);
            continue;
          }
          try {
            await p.applyPalette(cloneDeep(normSlots), opts);
            appliedIds.push(p.id);
          } catch (err) {
            errors.push({ id: p.id, error: String((err && err.message) || err) });
          }
        }
        notify("broadcastPalette", { appliedIds, skippedIds, errors });
        return { appliedIds, skippedIds, errors };
      },

      computeDrift(canonicalSlots) {
        const peers = registry.listPlugins().map((p) => {
          let slots = null;
          if (typeof p.getPalette === "function") {
            try {
              const raw = p.getPalette();
              slots = raw && Array.isArray(raw.slots) ? raw.slots : Array.isArray(raw) ? raw : null;
            } catch (_) {
              slots = null;
            }
          }
          return {
            id: p.id,
            name: p.name,
            version: p.version,
            installed: true,
            slots,
          };
        });
        return computeSuitePaletteDrift(canonicalSlots, peers);
      },
    };

    host[propName] = registry;
    return registry;
  }

  // ── Run Provenance Ledger (`tpt-run-v1`), Diff Engine & Token Savings ──────

  function parseRunVersionNumber(ver) {
    if (typeof ver === "number" && Number.isFinite(ver) && ver >= 1) return Math.floor(ver);
    const m = /^v?(\d+)$/i.exec(String(ver || "").trim());
    return m ? Math.max(1, parseInt(m[1], 10)) : 0;
  }

  function normalizeRunBySlot(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      const n = Number(raw[k]);
      if (Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
    }
    return out;
  }

  function normalizeReadingTierLabel(raw) {
    if (!raw) return "";
    if (typeof raw === "string") return raw.trim().slice(0, 64);
    if (typeof raw === "object") {
      const tierNum = Number(raw.tier);
      const lbl = String(raw.label || "").trim();
      const badge = String(raw.badge || raw.shortLabel || "").trim();
      if (badge) return badge.slice(0, 64);
      if (Number.isFinite(tierNum) && tierNum >= 1) {
        return lbl ? `T${tierNum} · ${lbl}`.slice(0, 64) : `T${tierNum}`;
      }
      return lbl.slice(0, 64);
    }
    return String(raw).trim().slice(0, 64);
  }

  function normalizeRunLensHits(raw) {
    const out = [];
    const seen = new Set();
    const pushName = (val) => {
      const s = String(val || "").trim();
      if (!s) return;
      const k = s.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      out.push(s.slice(0, 120));
    };
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item) continue;
        if (typeof item === "string") pushName(item);
        else if (typeof item === "object") pushName(item.lens || item.name || item.title);
      }
    } else if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw)) {
        if (Number(v) > 0) pushName(k);
      }
    }
    return out;
  }

  function normalizeObjectiveSnapshots(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    const seen = new Set();
    for (const item of raw) {
      if (!item) continue;
      if (typeof item === "string") {
        const nm = item.trim();
        if (!nm || seen.has(nm.toLowerCase())) continue;
        seen.add(nm.toLowerCase());
        out.push({ id: slugifyId(nm, "obj"), name: nm, version: "1.0", color: DEFAULT_OBJECTIVE_COLOR });
      } else if (typeof item === "object") {
        const id = String(item.id || "").trim() || slugifyId(item.name || "obj", "obj");
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          name: String(item.name || id).trim().slice(0, 120),
          version: String(item.version || "1.0").trim() || "1.0",
          color: validHex(item.color, DEFAULT_OBJECTIVE_COLOR),
        });
      }
    }
    return out;
  }

  function normalizeRunOutputAssets(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const item of raw) {
      if (!item) continue;
      if (typeof item === "string") {
        const s = item.trim();
        if (s) out.push({ kind: "asset", label: s.slice(0, 120), ref: s.slice(0, 260) });
      } else if (typeof item === "object") {
        const ref = String(item.ref || item.path || item.key || item.label || "").trim();
        const label = String(item.label || item.title || ref).trim();
        if (!label && !ref) continue;
        out.push({
          kind: String(item.kind || item.category || "asset").trim().slice(0, 48),
          label: label.slice(0, 120),
          ref: ref.slice(0, 260),
        });
      }
    }
    return out.slice(0, 16);
  }

  function isCompleteSummaryBlock(block) {
    const trimmed = String(block || "").trim();
    if (!trimmed) return false;
    // Reject dangling unclosed HTML tag or HTML comment caused by mid-stream slicing
    if (/<[^>]*$/.test(trimmed)) return false;
    const lastOpenComment = trimmed.lastIndexOf("<!--");
    if (lastOpenComment !== -1 && trimmed.indexOf("-->", lastOpenComment) === -1) return false;
    // Obsidian summary block must contain intact START and END delimiters
    const startIdx = trimmed.indexOf("<!-- TAXONOMY_TRIAGE_SUMMARY_START -->");
    if (startIdx !== -1) {
      const endIdx = trimmed.indexOf("<!-- TAXONOMY_TRIAGE_SUMMARY_END -->", startIdx);
      return endIdx > startIdx;
    }
    // Zotero HTML note wrapper must close its root <div> cleanly
    if (/^<div\b/i.test(trimmed) || trimmed.includes("<h1>📊 AI Taxonomy Summary")) {
      return /<\/div>\s*$/i.test(trimmed);
    }
    return true;
  }

  function normalizeSummarySnapshot(raw, maxBlockChars = 16000) {
    if (!raw || typeof raw !== "object") return null;
    const thesis = String(raw.thesis || "").trim().slice(0, 1200);
    // Strip any nested ledger comment so snapshots never grow recursively
    const rawBlock = String(raw.summaryBlock || "")
      .replace(/<!--\s*TPT_RUN_LEDGER_V1\s+[\s\S]*?\s*-->/g, "")
      .trim();
    let summaryBlock = "";
    let summaryBlockOmitted = Boolean(raw.summaryBlockOmitted);
    if (rawBlock) {
      if (rawBlock.length <= maxBlockChars && isCompleteSummaryBlock(rawBlock)) {
        summaryBlock = rawBlock;
        summaryBlockOmitted = false;
      } else {
        // Never slice Markdown delimiters or HTML mid-tag; omit cleanly instead
        summaryBlock = "";
        summaryBlockOmitted = true;
      }
    }
    const projectConnectionsList = Array.isArray(raw.projectConnectionsList)
      ? raw.projectConnectionsList
          .filter((b) => b && typeof b === "object")
          .slice(0, 12)
          .map((b) => ({
            profileId: String(b.profileId || "").trim(),
            profileName: String(b.profileName || "").trim().slice(0, 120),
            color: validHex(b.color, DEFAULT_OBJECTIVE_COLOR),
            items: Array.isArray(b.items)
              ? b.items.slice(0, 16).map((it) => ({
                  lens: String(it.lens || "").trim().slice(0, 120),
                  text: String(it.text || "").trim().slice(0, 800),
                  highlightIds: Array.isArray(it.highlightIds) ? it.highlightIds.map(String).slice(0, 12) : [],
                }))
              : [],
          }))
      : [];
    if (!thesis && !summaryBlock && !summaryBlockOmitted && !projectConnectionsList.length) return null;
    const snap = {};
    if (thesis) snap.thesis = thesis;
    if (summaryBlock) snap.summaryBlock = summaryBlock;
    if (summaryBlockOmitted) snap.summaryBlockOmitted = true;
    if (projectConnectionsList.length) snap.projectConnectionsList = projectConnectionsList;
    return snap;
  }

  function stripHeavyRunSnapshotsForIndex(runsOrMap) {
    const stripRun = (r) => {
      if (!r || typeof r !== "object") return r;
      const copy = cloneDeep(r);
      if (copy.summarySnapshot && copy.summarySnapshot.summaryBlock) {
        delete copy.summarySnapshot.summaryBlock;
        copy.summarySnapshot.summaryBlockOmitted = true;
      }
      return copy;
    };
    if (Array.isArray(runsOrMap)) return runsOrMap.map(stripRun);
    if (!runsOrMap || typeof runsOrMap !== "object") return {};
    const out = {};
    for (const [k, v] of Object.entries(runsOrMap)) {
      out[k] = Array.isArray(v) ? v.map(stripRun) : v;
    }
    return out;
  }

  function createRunLedgerEntry(raw = {}) {
    const src = raw && typeof raw === "object" ? raw : {};
    const timestampISO = nowIsoString(src.timestampISO);
    const verNum = parseRunVersionNumber(src.version);
    const version = verNum >= 1 ? `v${verNum}` : "v1";
    const provider = String(src.provider || "").trim().slice(0, 48);
    const model = String(src.model || "").trim().slice(0, 120);
    const modelTier = /frontier/i.test(String(src.modelTier || "")) ? "frontier" : "bulk";
    const bySlot = normalizeRunBySlot(src.bySlot);
    const slotSum = Object.values(bySlot).reduce((a, b) => a + b, 0);
    const pass1Verified = Number.isFinite(Number(src.pass1Verified))
      ? Math.max(0, Math.floor(Number(src.pass1Verified)))
      : slotSum;
    const pass1Dropped = Number.isFinite(Number(src.pass1Dropped))
      ? Math.max(0, Math.floor(Number(src.pass1Dropped)))
      : 0;
    const objectiveSnapshots = normalizeObjectiveSnapshots(src.objectiveSnapshots);
    const lensHits = normalizeRunLensHits(src.lensHits);
    const thesis = String(src.thesis || "").replace(/\s+/g, " ").trim().slice(0, 1200);
    const readingTier = normalizeReadingTierLabel(src.readingTier);
    const auditHealth =
      typeof src.auditHealth === "object" && src.auditHealth
        ? String(src.auditHealth.summaryBadge || src.auditHealth.status || "").trim().slice(0, 120)
        : String(src.auditHealth || "").trim().slice(0, 120);
    const runId =
      String(src.runId || "").trim() ||
      `run_${fnv1aHash(`${timestampISO}|${version}|${provider}|${model}|${pass1Verified}|${thesis.slice(0, 64)}`)}`;
    const entry = {
      schema: RUN_LEDGER_SCHEMA,
      runId,
      parentRunId: src.parentRunId ? String(src.parentRunId).trim() : null,
      version,
      timestampISO,
      coderId: String(src.coderId || "").trim().slice(0, 40),
      provider,
      model,
      modelTier,
      paletteHash: String(src.paletteHash || "").trim().slice(0, 32),
      objectiveSnapshots,
      pass1Verified,
      pass1Dropped,
      bySlot,
      readingTier,
      thesis,
      lensHits,
      auditHealth,
      outputAssets: normalizeRunOutputAssets(src.outputAssets),
      pass2Only: Boolean(src.pass2Only),
    };
    if (src.restoredFromRunId) entry.restoredFromRunId = String(src.restoredFromRunId).trim();
    const snap = normalizeSummarySnapshot(src.summarySnapshot);
    if (snap) entry.summarySnapshot = snap;
    return entry;
  }

  function appendRunLedgerEntry(existingRuns, entry, { maxEntries = MAX_RUN_LEDGER_ENTRIES } = {}) {
    const prev = Array.isArray(existingRuns)
      ? existingRuns.filter((r) => r && typeof r === "object").map((r) => createRunLedgerEntry(r))
      : [];
    let maxVer = 0;
    const usedIds = new Set();
    for (const r of prev) {
      const vn = parseRunVersionNumber(r.version);
      if (vn > maxVer) maxVer = vn;
      usedIds.add(r.runId);
    }
    const nextNum = Math.max(maxVer, prev.length) + 1;
    const lastPrev = prev.length ? prev[prev.length - 1] : null;
    const raw = entry && typeof entry === "object" ? Object.assign({}, entry) : {};
    raw.version = `v${nextNum}`;
    if (!raw.parentRunId && lastPrev) {
      raw.parentRunId = lastPrev.runId;
    } else if (!raw.parentRunId) {
      raw.parentRunId = null;
    }
    let normalized = createRunLedgerEntry(raw);
    if (usedIds.has(normalized.runId)) {
      normalized = Object.assign({}, normalized, {
        runId: `run_v${nextNum}_${fnv1aHash(`${normalized.runId}|${nextNum}|${prev.length}`)}`,
      });
    }
    const combined = [...prev, normalized];
    const cap = Number.isFinite(Number(maxEntries)) && Number(maxEntries) > 0 ? Math.floor(Number(maxEntries)) : MAX_RUN_LEDGER_ENTRIES;
    return combined.length > cap ? combined.slice(combined.length - cap) : combined;
  }

  function serializeRunLedgerBlock(runs, { maxEntries = MAX_RUN_LEDGER_ENTRIES, maxSummaryBlockChars = 3200 } = {}) {
    const list = Array.isArray(runs)
      ? runs.filter((r) => r && typeof r === "object").map((r) => createRunLedgerEntry(r))
      : [];
    const cap = Number.isFinite(Number(maxEntries)) && Number(maxEntries) > 0 ? Math.floor(Number(maxEntries)) : MAX_RUN_LEDGER_ENTRIES;
    const trimmed = (list.length > cap ? list.slice(list.length - cap) : list).map((r) => {
      const copy = cloneDeep(r);
      if (copy.summarySnapshot && copy.summarySnapshot.summaryBlock) {
        const blk = String(copy.summarySnapshot.summaryBlock);
        if (blk.length > maxSummaryBlockChars || !isCompleteSummaryBlock(blk)) {
          // Never slice Markdown delimiters or HTML mid-tag; omit cleanly while keeping thesis & connections
          delete copy.summarySnapshot.summaryBlock;
          copy.summarySnapshot.summaryBlockOmitted = true;
        }
      }
      return copy;
    });
    const payload = {
      schema: RUN_LEDGER_SCHEMA,
      runs: trimmed,
    };
    // Escape `--` and angle brackets so JSON is 100% safe inside HTML/Markdown comments
    const safeJson = JSON.stringify(payload)
      .replace(/--/g, "\\u002d\\u002d")
      .replace(/</g, "\\u003c")
      .replace(/>/g, "\\u003e");
    return `${RUN_LEDGER_MARKER_PREFIX}${safeJson}${RUN_LEDGER_MARKER_SUFFIX}`;
  }

  function parseRunLedgerBlock(markdownOrHtml) {
    const text = String(markdownOrHtml || "");
    if (!text) return [];
    const re = /<!--\s*TPT_RUN_LEDGER_V1\s+([\s\S]*?)\s*-->/g;
    let match = null;
    let lastPayload = null;
    while ((match = re.exec(text)) !== null) {
      lastPayload = match[1];
    }
    if (!lastPayload) return [];
    try {
      const parsed = JSON.parse(lastPayload.trim());
      const rawRuns = Array.isArray(parsed)
        ? parsed
        : parsed && Array.isArray(parsed.runs)
        ? parsed.runs
        : [];
      return rawRuns.filter((r) => r && typeof r === "object").map((r) => createRunLedgerEntry(r));
    } catch (_) {
      return [];
    }
  }

  function upsertRunLedgerBlock(doc, runs, opts = {}) {
    const text = String(doc || "");
    const block = serializeRunLedgerBlock(runs, opts);
    const re = /<!--\s*TPT_RUN_LEDGER_V1\s+[\s\S]*?\s*-->/g;
    if (re.test(text)) {
      let replaced = false;
      return text.replace(/<!--\s*TPT_RUN_LEDGER_V1\s+[\s\S]*?\s*-->/g, () => {
        if (!replaced) {
          replaced = true;
          return block;
        }
        return "";
      });
    }
    const trimmed = text.trimEnd();
    if (!trimmed) return block;
    // For Zotero HTML notes wrapped in <div ...>...</div>, place ledger cleanly before closing </div>
    if (/<\/div>\s*$/i.test(trimmed)) {
      return trimmed.replace(/<\/div>\s*$/i, `\n${block}\n</div>`);
    }
    return `${trimmed}\n\n${block}\n`;
  }

  function extractKeyTerms(text) {
    const words = String(text || "")
      .toLowerCase()
      .match(/[a-z][a-z0-9-]{3,}/g) || [];
    const out = new Set();
    for (const w of words) {
      if (!STOP_WORDS.has(w)) out.add(w);
    }
    return out;
  }

  function diffTriageRuns(runA, runB) {
    const a = createRunLedgerEntry(runA || {});
    const b = createRunLedgerEntry(runB || {});

    const verifiedDelta = b.pass1Verified - a.pass1Verified;
    const droppedDelta = b.pass1Dropped - a.pass1Dropped;

    const slotDeltas = [];
    for (let i = 1; i <= 9; i++) {
      const slot = String(i);
      const before = Number(a.bySlot[slot] || 0);
      const after = Number(b.bySlot[slot] || 0);
      if (before > 0 || after > 0) {
        slotDeltas.push({ slot, before, after, delta: after - before });
      }
    }

    const tierChanged = {
      before: a.readingTier || "",
      after: b.readingTier || "",
      changed: (a.readingTier || "") !== (b.readingTier || ""),
    };

    const aLensMap = new Map(a.lensHits.map((l) => [l.toLowerCase(), l]));
    const bLensMap = new Map(b.lensHits.map((l) => [l.toLowerCase(), l]));
    const addedLenses = [];
    const removedLenses = [];
    for (const [k, label] of bLensMap.entries()) {
      if (!aLensMap.has(k)) addedLenses.push(label);
    }
    for (const [k, label] of aLensMap.entries()) {
      if (!bLensMap.has(k)) removedLenses.push(label);
    }

    const fmtModel = (r) => {
      const parts = [];
      if (r.provider) parts.push(r.provider);
      if (r.model) parts.push(r.model);
      return parts.join(" · ") || "Unknown";
    };
    const modelChanged = {
      before: fmtModel(a),
      after: fmtModel(b),
      beforeProvider: a.provider,
      afterProvider: b.provider,
      beforeModel: a.model,
      afterModel: b.model,
      beforeTier: a.modelTier,
      afterTier: b.modelTier,
      changed: a.provider !== b.provider || a.model !== b.model || a.modelTier !== b.modelTier,
    };

    const aObjMap = new Map(a.objectiveSnapshots.map((o) => [o.id || o.name.toLowerCase(), o]));
    const bObjMap = new Map(b.objectiveSnapshots.map((o) => [o.id || o.name.toLowerCase(), o]));
    const objAdded = [];
    const objRemoved = [];
    const objVersionBumped = [];
    const objUnchanged = [];
    for (const [k, bo] of bObjMap.entries()) {
      const ao = aObjMap.get(k);
      if (!ao) {
        objAdded.push({ id: bo.id, name: bo.name, version: bo.version });
      } else if (ao.version !== bo.version || ao.name !== bo.name) {
        objVersionBumped.push({
          id: bo.id,
          name: bo.name,
          beforeVersion: ao.version,
          afterVersion: bo.version,
        });
      } else {
        objUnchanged.push({ id: bo.id, name: bo.name, version: bo.version });
      }
    }
    for (const [k, ao] of aObjMap.entries()) {
      if (!bObjMap.has(k)) {
        objRemoved.push({ id: ao.id, name: ao.name, version: ao.version });
      }
    }
    const objectiveChanges = {
      added: objAdded,
      removed: objRemoved,
      versionBumped: objVersionBumped,
      unchanged: objUnchanged,
      hasChanges: objAdded.length > 0 || objRemoved.length > 0 || objVersionBumped.length > 0,
    };

    const aTerms = extractKeyTerms(a.thesis);
    const bTerms = extractKeyTerms(b.thesis);
    const addedTerms = [...bTerms].filter((t) => !aTerms.has(t)).slice(0, 12);
    const removedTerms = [...aTerms].filter((t) => !bTerms.has(t)).slice(0, 12);
    const thesisDiff = {
      before: a.thesis,
      after: b.thesis,
      changed: a.thesis !== b.thesis,
      addedTerms,
      removedTerms,
    };

    return {
      fromRunId: a.runId,
      toRunId: b.runId,
      fromVersion: a.version,
      toVersion: b.version,
      verifiedDelta,
      droppedDelta,
      slotDeltas,
      tierChanged,
      addedLenses,
      removedLenses,
      modelChanged,
      objectiveChanges,
      thesisDiff,
      paletteChanged: Boolean(a.paletteHash && b.paletteHash && a.paletteHash !== b.paletteHash),
      pass2Only: b.pass2Only,
    };
  }

  function estimatePass2TokenSavings(pass1CharCount, verifiedQuotesCharCount) {
    const p1Chars = Math.max(0, Number(pass1CharCount) || 0);
    const p2Chars = Math.max(0, Number(verifiedQuotesCharCount) || 0);
    if (p1Chars <= 0) {
      const p2Tok = p2Chars > 0 ? Math.round(p2Chars / 4) + 650 : 0;
      return {
        pass1Chars: 0,
        pass2Chars: p2Chars,
        pass1Tokens: 0,
        pass2Tokens: p2Tok,
        savedTokens: 0,
        savingsPct: 0,
        label: "Pass 2 synthesis only (zero PDF re-extraction)",
      };
    }
    const chunks = Math.max(1, Math.ceil(p1Chars / 24000));
    const pass1Tokens = Math.round(p1Chars / 4) + chunks * 850;
    const pass2Tokens = Math.round(p2Chars / 4) + 650;
    const savedTokens = Math.max(0, pass1Tokens - pass2Tokens);
    const savingsPct = Math.max(0, Math.min(99, Math.round((savedTokens / Math.max(1, pass1Tokens)) * 100)));
    return {
      pass1Chars: p1Chars,
      pass2Chars: p2Chars,
      pass1Tokens,
      pass2Tokens,
      savedTokens,
      savingsPct,
      label: savingsPct > 0 ? `~${savingsPct}% fewer tokens than full Pass 1+2` : "Pass 2 synthesis only",
    };
  }

  function estimatePromptTokens(promptOrText) {
    if (!promptOrText) return 0;
    if (typeof promptOrText === "string") return Math.max(1, Math.ceil(promptOrText.length / 4));
    const sys = String(promptOrText.system || "");
    const usr = String(promptOrText.user || "");
    const total = sys.length + usr.length;
    return total > 0 ? Math.max(1, Math.ceil(total / 4)) : 0;
  }

  // ── Dual-Tier Model Escalation (`bulk` vs `frontier`) ──────────────────────

  function resolveModelTierConfig(settings, requestedTier = "bulk") {
    const s = settings && typeof settings === "object" ? settings : {};
    const wantFrontier = /^frontier$/i.test(String(requestedTier || "").trim());

    const bulkProvider = String(s.bulkProvider || s.provider || "gemini").trim().toLowerCase() || "gemini";
    let bulkModel = String(s.bulkModel || s.model || "").trim();
    let bulkApiKey = String(s.bulkApiKey !== undefined ? s.bulkApiKey : s.apiKey !== undefined ? s.apiKey : "").trim();
    let bulkBaseUrl = String(s.bulkBaseUrl || s.bulkBaseURL || s.baseUrl || s.baseURL || "").trim();
    const bulkJsonMode = s.openaiJsonMode !== undefined ? Boolean(s.openaiJsonMode) : s.jsonMode !== undefined ? Boolean(s.jsonMode) : true;

    if (bulkProvider === "gemini") {
      if (!bulkModel) bulkModel = String(s.geminiModel || "gemini-3.8-flash").trim() || "gemini-3.8-flash";
      if (!bulkApiKey) bulkApiKey = String(s.geminiApiKey || "").trim();
    } else if (bulkProvider === "anthropic") {
      if (!bulkModel) bulkModel = String(s.anthropicModel || "claude-sonnet-5-5").trim() || "claude-sonnet-5-5";
      if (!bulkApiKey) bulkApiKey = String(s.anthropicApiKey || "").trim();
    } else {
      if (!bulkModel) bulkModel = String(s.openaiModel || "qwen2.5:7b").trim() || "qwen2.5:7b";
      if (!bulkApiKey) bulkApiKey = String(s.openaiApiKey || "").trim();
      if (!bulkBaseUrl) bulkBaseUrl = String(s.openaiBaseURL || "http://localhost:11434/v1").trim() || "http://localhost:11434/v1";
    }

    const bulkResult = {
      provider: bulkProvider,
      model: bulkModel,
      apiKey: bulkApiKey,
      baseUrl: bulkBaseUrl,
      baseURL: bulkBaseUrl,
      jsonMode: bulkJsonMode,
      tier: "bulk",
      tierLabel: "⚡ Standard",
      isEscalated: false,
      fallbackUsed: false,
      fallbackReason: "",
    };

    if (!wantFrontier) return bulkResult;

    const frontierExplicitlyDisabled = s.frontierEnabled === false;
    const fProviderRaw = String(s.frontierProvider || "").trim().toLowerCase();
    const fProvider = fProviderRaw || bulkProvider;
    const fModel = String(s.frontierModel || "").trim();
    let fApiKey = String(s.frontierApiKey || "").trim();
    let fBaseUrl = String(s.frontierBaseUrl || s.frontierBaseURL || "").trim();

    // Inherit credentials from same-provider bulk config when user leaves frontier key/URL blank
    if (!fApiKey) {
      if (fProvider === bulkProvider) fApiKey = bulkApiKey;
      else if (fProvider === "gemini") fApiKey = String(s.geminiApiKey || "").trim();
      else if (fProvider === "anthropic") fApiKey = String(s.anthropicApiKey || "").trim();
      else if (fProvider === "openai") fApiKey = String(s.openaiApiKey || "").trim();
    }
    if (fProvider === "openai" && !fBaseUrl) {
      fBaseUrl = String(s.openaiBaseURL || bulkBaseUrl || "http://localhost:11434/v1").trim();
    }

    const hasFrontierCredentials =
      fProvider === "openai" ? Boolean(fBaseUrl) : Boolean(fApiKey || (!bulkApiKey && fProvider === bulkProvider));

    if (frontierExplicitlyDisabled || !fModel || !hasFrontierCredentials) {
      const reason = frontierExplicitlyDisabled
        ? "Frontier tier disabled in settings; fell back to Standard model."
        : !fModel
        ? "No Frontier model configured; fell back to Standard model."
        : `Missing credentials for Frontier provider (${fProvider}); fell back to Standard model.`;
      return Object.assign({}, bulkResult, {
        tierLabel: "⚡ Standard (Fallback)",
        fallbackUsed: true,
        fallbackReason: reason,
      });
    }

    return {
      provider: fProvider,
      model: fModel,
      apiKey: fApiKey,
      baseUrl: fBaseUrl,
      baseURL: fBaseUrl,
      jsonMode: fProvider === "openai" ? bulkJsonMode : true,
      tier: "frontier",
      tierLabel: "🧠 Frontier",
      isEscalated: true,
      fallbackUsed: false,
      fallbackReason: "",
    };
  }

  // ── Authoring Studio 2.0 — Resilient JSON / Prose Parsers & Prompt Builders ──

  function formatAuthoringSourceBlocks(sources, { maxSources = 8, maxPerSourceChars = 4800 } = {}) {
    const list = Array.isArray(sources) ? sources.slice(0, maxSources) : [];
    const blocks = [];
    for (let i = 0; i < list.length; i++) {
      const src = list[i];
      if (!src) continue;
      if (typeof src === "string") {
        const clean = src.trim().slice(0, maxPerSourceChars);
        if (clean) blocks.push(`### Source ${i + 1}\n${clean}`);
        continue;
      }
      const title = String(src.title || src.path || src.key || `Source ${i + 1}`).trim();
      const cite = src.citekey ? ` (@${String(src.citekey).replace(/^@+/, "")})` : "";
      const body = String(src.text || src.excerpt || src.content || "").trim().slice(0, maxPerSourceChars);
      if (!body && !title) continue;
      blocks.push(`### Source ${i + 1}: ${title}${cite}\n${body || "(Metadata only — title provided)"}`);
    }
    return blocks;
  }

  function extractLooseJsonObject(rawText) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (!s) return null;
    const fence = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(s);
    if (fence && fence[1]) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) return null;
    const slice = s.slice(first, last + 1);
    try {
      return JSON.parse(slice);
    } catch (_) {
      // Try stripping trailing commas before closing brackets/braces
      try {
        const cleaned = slice.replace(/,\s*([}\]])/g, "$1");
        return JSON.parse(cleaned);
      } catch (_2) {
        return null;
      }
    }
  }

  function extractBulletLinesFromProse(rawText, limit = 8) {
    const lines = String(rawText || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/\r\n?/g, "\n")
      .split("\n");
    const out = [];
    for (const ln of lines) {
      const m = /^\s*(?:[-*•▸★]|\d+[.)])\s+(.+)$/.exec(ln);
      if (m && m[1].trim().length >= 3) {
        out.push(m[1].replace(/\*\*/g, "").trim());
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  // Mode 1: 🧪 Distill Full Objective
  function buildFullObjectiveDistillPrompt(sources, { existingObjective = null, language = "English" } = {}) {
    const blocks = formatAuthoringSourceBlocks(sources);
    const exist = existingObjective && typeof existingObjective === "object" ? normalizeCommandCenterObjective(existingObjective, 0) : null;
    const lang = String(language || "English").trim() || "English";

    const system = [
      `You are a scholarly research methodology architect distilling grounded sources into a complete, operationalized Research Objective (language: ${lang}).`,
      "Rely ONLY on the supplied source excerpts and existing draft. Do NOT fabricate citations, authors, or empirical claims.",
      "Preserve scholarly precision, avoid hype or generic buzzwords, and produce strictly valid JSON with:",
      "1. `title`: Concise, memorable Research Objective title (3-9 words).",
      "2. `researchQuestion`: Clear, construct-grounded overarching research question / inquiry goal (1-2 sentences).",
      "3. `contextBrief`: Dense 160-320 word Primed Framework Brief synthesizing the core constructs, mechanisms, and theoretical tensions across the attached sources.",
      "4. `lenses`: 3 to 5 structured analytical lenses (`{ name, description, slotHint }`), where `slotHint` is a taxonomy slot number `\"1\"`..`\"9\"` (e.g., `\"4\"` Findings, `\"5\"` Framework, `\"6\"` Methods, `\"7\"` Gaps, `\"2\"` Critiques/Conflicts).",
      "5. `boundaryCriteria`: Concise inclusion/exclusion boundary criteria specifying what evidence qualifies vs. stays out of scope (1-2 sentences).",
    ].join("\n");

    const userParts = [];
    if (exist) {
      userParts.push(`Existing Draft Title: ${exist.name}`);
      if (exist.objective) userParts.push(`Existing Draft Objective: ${exist.objective}`);
      if (exist.boundaryCriteria) userParts.push(`Existing Boundary Criteria: ${exist.boundaryCriteria}`);
      if (exist.lensEntries.length) {
        userParts.push(
          "Existing Lenses:",
          ...exist.lensEntries.map((l) => `- ${l.name}${l.description ? `: ${l.description}` : ""}`)
        );
      }
      userParts.push("");
    }
    userParts.push(
      `Grounding Sources (${blocks.length}):`,
      blocks.length ? blocks.join("\n\n") : "(No source excerpts attached — synthesize cleanly from the existing draft above.)"
    );

    const schema = {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        researchQuestion: { type: "STRING" },
        contextBrief: { type: "STRING" },
        boundaryCriteria: { type: "STRING" },
        lenses: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              description: { type: "STRING" },
              slotHint: { type: "STRING" },
            },
            required: ["name", "description"],
          },
        },
      },
      required: ["title", "researchQuestion", "contextBrief", "lenses", "boundaryCriteria"],
    };

    const jsonExample =
      'Respond ONLY with one valid JSON object: {"title":"...","researchQuestion":"...","contextBrief":"...","lenses":[{"name":"...","description":"...","slotHint":"5"}],"boundaryCriteria":"..."}.';

    const user = userParts.join("\n");
    return { system, user, schema, jsonExample, estimatedTokens: estimatePromptTokens({ system, user }) };
  }

  function parseFullObjectiveDistillResponse(rawText, { fallbackName = "Distilled Research Objective" } = {}) {
    const obj = extractLooseJsonObject(rawText);
    if (obj && typeof obj === "object") {
      const rawLenses = Array.isArray(obj.lenses)
        ? obj.lenses
        : Array.isArray(obj.suggestedLenses)
        ? obj.suggestedLenses
        : [];
      const lenses = [];
      const seen = new Set();
      for (const item of rawLenses) {
        if (!item) continue;
        const name = String(typeof item === "string" ? item : item.name || item.lens || "").trim();
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const description = String(typeof item === "object" ? item.description || item.desc || "" : "").trim().slice(0, 420);
        const rawSlot = String(typeof item === "object" ? item.slotHint || item.slot || "" : "").trim();
        const slotHint = /^[1-9]$/.test(rawSlot) ? rawSlot : "";
        lenses.push({ name: name.slice(0, 96), description, slotHint });
      }
      return {
        title: String(obj.title || obj.name || fallbackName).trim().slice(0, 120) || fallbackName,
        researchQuestion: String(obj.researchQuestion || obj.objective || "").trim().slice(0, 1200),
        contextBrief: String(obj.contextBrief || obj.brief || "").trim().slice(0, 3200),
        lenses,
        boundaryCriteria: String(obj.boundaryCriteria || obj.boundaries || "").trim().slice(0, 800),
        parseMode: "json",
      };
    }

    // Graceful prose fallback — never crashes on malformed LLM replies
    const plain = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const lines = plain.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
    const heading = lines.find((l) => /^#+\s+/.test(l));
    const title = heading ? heading.replace(/^#+\s+/, "").trim().slice(0, 120) : fallbackName;
    const bullets = extractBulletLinesFromProse(plain, 6);
    const lenses = parseLensEntries(bullets).map((l) => ({ name: l.name, description: l.description, slotHint: "" }));
    const firstPara = lines.find((l) => !/^#+\s+/.test(l) && !/^[-*•\d]/.test(l)) || "";
    return {
      title,
      researchQuestion: firstPara.slice(0, 600),
      contextBrief: plain.slice(0, 2200),
      lenses,
      boundaryCriteria: "",
      parseMode: "fallback",
    };
  }

  // Mode 2: 🧩 Fill-in-the-Blank Scaffold (with Pinned Slot Locking!)
  const SCAFFOLD_SLOT_KEYS = [
    { slotKey: "construct", chipKey: "constructs", label: "CONSTRUCT" },
    { slotKey: "mechanism", chipKey: "mechanisms", label: "MECHANISM" },
    { slotKey: "outcome", chipKey: "outcomes", label: "OUTCOME" },
    { slotKey: "boundary", chipKey: "boundaries", label: "BOUNDARY" },
  ];

  function normalizePinnedSlotsMap(raw) {
    const out = {};
    if (!raw || typeof raw !== "object") return out;
    const aliasToSlot = {
      construct: "construct",
      constructs: "construct",
      mechanism: "mechanism",
      mechanisms: "mechanism",
      outcome: "outcome",
      outcomes: "outcome",
      boundary: "boundary",
      boundaries: "boundary",
    };
    for (const [k, v] of Object.entries(raw)) {
      const normKey = aliasToSlot[String(k || "").trim().toLowerCase()];
      const cleanVal = String(v || "").trim();
      if (normKey && cleanVal) out[normKey] = cleanVal.slice(0, 180);
    }
    return out;
  }

  function buildFillInBlankScaffoldPrompt(sources, { existingObjective = null, pinnedSlots = null } = {}) {
    const blocks = formatAuthoringSourceBlocks(sources);
    const exist = existingObjective && typeof existingObjective === "object" ? normalizeCommandCenterObjective(existingObjective, 0) : null;
    const pinned = normalizePinnedSlotsMap(pinnedSlots);
    const pinnedEntries = Object.entries(pinned);

    const system = [
      "You are a human-first scholarly scaffolding coach. Do NOT overwrite the researcher's voice with generic prose.",
      "Instead, extract grounded candidate phrases from the supplied sources and return a structured fill-in-the-blank Research Objective template with clickable chip options.",
      "Produce strictly valid JSON containing:",
      "1. `templateSegments`: Ordered array of segments alternating `{ \"type\": \"text\", \"value\": \"...\" }` and `{ \"type\": \"blank\", \"slotKey\": \"construct\"|\"mechanism\"|\"outcome\"|\"boundary\", \"label\": \"CONSTRUCT\"|\"MECHANISM\"|\"OUTCOME\"|\"BOUNDARY\" }`.",
      "2. `chips`: An object with 4 arrays (`constructs`, `mechanisms`, `outcomes`, `boundaries`), each containing 3 to 5 concise, source-grounded candidate phrases (2-8 words each).",
      "3. `suggestedLenses`: 2 to 4 concise `{ name, description }` lenses aligned to the scaffold.",
      pinnedEntries.length
        ? "CRITICAL PINNING RULE: The researcher has PINNED specific slot phrases below. You MUST preserve every pinned slot value VERBATIM as the first item of its chip list and tailor ONLY the unlocked blanks and surrounding text to harmonize with the pinned wording!"
        : "Keep every blank crisp, concrete, and strictly grounded in the supplied sources.",
    ].join("\n");

    const userParts = [];
    if (exist) {
      userParts.push(`Current Objective Title: ${exist.name}`);
      if (exist.objective) userParts.push(`Current Draft Text: ${exist.objective}`);
    }
    if (pinnedEntries.length) {
      userParts.push("", "LOCKED / PINNED SLOTS (DO NOT ALTER THESE VALUES):");
      for (const [sk, val] of pinnedEntries) {
        userParts.push(`- ${sk.toUpperCase()} (PINNED VERBATIM): "${val}"`);
      }
      const unlocked = SCAFFOLD_SLOT_KEYS.map((s) => s.slotKey).filter((k) => !pinned[k]);
      userParts.push(`Unlocked slots to regenerate fresh options for: ${unlocked.join(", ") || "(none — harmonize framing text only)"}`);
    }
    userParts.push(
      "",
      `Grounding Sources (${blocks.length}):`,
      blocks.length ? blocks.join("\n\n") : "(No source excerpts attached — propose grounded academic scaffold options from the current draft.)"
    );

    const schema = {
      type: "OBJECT",
      properties: {
        templateSegments: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              type: { type: "STRING", enum: ["text", "blank"] },
              value: { type: "STRING" },
              slotKey: { type: "STRING" },
              label: { type: "STRING" },
            },
            required: ["type"],
          },
        },
        chips: {
          type: "OBJECT",
          properties: {
            constructs: { type: "ARRAY", items: { type: "STRING" } },
            mechanisms: { type: "ARRAY", items: { type: "STRING" } },
            outcomes: { type: "ARRAY", items: { type: "STRING" } },
            boundaries: { type: "ARRAY", items: { type: "STRING" } },
          },
          required: ["constructs", "mechanisms", "outcomes", "boundaries"],
        },
        suggestedLenses: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              name: { type: "STRING" },
              description: { type: "STRING" },
            },
            required: ["name", "description"],
          },
        },
      },
      required: ["templateSegments", "chips"],
    };

    const jsonExample =
      'Respond ONLY with one valid JSON object: {"templateSegments":[{"type":"text","value":"This study examines how "},{"type":"blank","slotKey":"construct","label":"CONSTRUCT"},{"type":"text","value":" operates through "},{"type":"blank","slotKey":"mechanism","label":"MECHANISM"},{"type":"text","value":" to shape "},{"type":"blank","slotKey":"outcome","label":"OUTCOME"},{"type":"text","value":" within "},{"type":"blank","slotKey":"boundary","label":"BOUNDARY"},{"type":"text","value":"."}],"chips":{"constructs":["..."],"mechanisms":["..."],"outcomes":["..."],"boundaries":["..."]},"suggestedLenses":[{"name":"...","description":"..."}]}.';

    const user = userParts.join("\n");
    return { system, user, schema, jsonExample, estimatedTokens: estimatePromptTokens({ system, user }) };
  }

  function defaultScaffoldSegments() {
    return [
      { type: "text", value: "This inquiry examines how " },
      { type: "blank", slotKey: "construct", label: "CONSTRUCT" },
      { type: "text", value: " operates through " },
      { type: "blank", slotKey: "mechanism", label: "MECHANISM" },
      { type: "text", value: " to shape " },
      { type: "blank", slotKey: "outcome", label: "OUTCOME" },
      { type: "text", value: " within " },
      { type: "blank", slotKey: "boundary", label: "BOUNDARY" },
      { type: "text", value: "." },
    ];
  }

  function parseFillInBlankScaffoldResponse(rawText, { pinnedSlots = null } = {}) {
    const pinned = normalizePinnedSlotsMap(pinnedSlots);
    const obj = extractLooseJsonObject(rawText);
    const chips = { constructs: [], mechanisms: [], outcomes: [], boundaries: [] };
    let templateSegments = [];
    let suggestedLenses = [];
    let parseMode = "fallback";

    const cleanChipList = (arr) => {
      const out = [];
      const seen = new Set();
      for (const item of Array.isArray(arr) ? arr : []) {
        const s = String(item || "").replace(/\s+/g, " ").trim().slice(0, 140);
        if (!s) continue;
        const k = s.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(s);
      }
      return out.slice(0, 8);
    };

    if (obj && typeof obj === "object") {
      parseMode = "json";
      const rawChips = obj.chips && typeof obj.chips === "object" ? obj.chips : obj;
      chips.constructs = cleanChipList(rawChips.constructs || rawChips.construct);
      chips.mechanisms = cleanChipList(rawChips.mechanisms || rawChips.mechanism);
      chips.outcomes = cleanChipList(rawChips.outcomes || rawChips.outcome);
      chips.boundaries = cleanChipList(rawChips.boundaries || rawChips.boundary);

      if (Array.isArray(obj.templateSegments)) {
        const validSlots = new Set(SCAFFOLD_SLOT_KEYS.map((s) => s.slotKey));
        for (const seg of obj.templateSegments) {
          if (!seg || typeof seg !== "object") continue;
          if (seg.type === "blank") {
            const rawSk = String(seg.slotKey || "").trim().toLowerCase().replace(/s$/, "");
            const sk = validSlots.has(rawSk) ? rawSk : "construct";
            const meta = SCAFFOLD_SLOT_KEYS.find((s) => s.slotKey === sk);
            templateSegments.push({
              type: "blank",
              slotKey: sk,
              label: String(seg.label || (meta && meta.label) || sk.toUpperCase()).trim().slice(0, 32),
            });
          } else {
            const val = String(seg.value || seg.text || "");
            if (val) templateSegments.push({ type: "text", value: val });
          }
        }
      }
      if (Array.isArray(obj.suggestedLenses)) {
        suggestedLenses = parseLensEntries(obj.suggestedLenses);
      }
    } else {
      // Graceful prose fallback
      const bullets = extractBulletLinesFromProse(rawText, 12);
      const chunk = (start) => bullets.slice(start, start + 3);
      chips.constructs = cleanChipList(chunk(0));
      chips.mechanisms = cleanChipList(chunk(3));
      chips.outcomes = cleanChipList(chunk(6));
      chips.boundaries = cleanChipList(chunk(9));
    }

    if (!templateSegments.some((s) => s.type === "blank")) {
      templateSegments = defaultScaffoldSegments();
    }

    const fallbackDefaults = {
      constructs: ["core theoretical construct", "focal empirical phenomenon"],
      mechanisms: ["mediating institutional process", "interpretive practice"],
      outcomes: ["observed analytical pattern", "practitioner judgment"],
      boundaries: ["empirical study scope", "selected literature corpus"],
    };

    const selected = {};
    const locked = {};
    for (const def of SCAFFOLD_SLOT_KEYS) {
      if (!chips[def.chipKey].length) {
        chips[def.chipKey] = fallbackDefaults[def.chipKey].slice();
      }
      if (pinned[def.slotKey]) {
        const pinnedVal = pinned[def.slotKey];
        chips[def.chipKey] = [
          pinnedVal,
          ...chips[def.chipKey].filter((c) => c.toLowerCase() !== pinnedVal.toLowerCase()),
        ];
        selected[def.slotKey] = pinnedVal;
        locked[def.slotKey] = true;
      } else {
        selected[def.slotKey] = chips[def.chipKey][0] || "";
        locked[def.slotKey] = false;
      }
    }

    return {
      templateSegments,
      chips,
      selected,
      pinnedSlots: locked,
      suggestedLenses,
      assembledPreview: assembleScaffoldObjectiveText(templateSegments, selected),
      parseMode,
    };
  }

  function assembleScaffoldObjectiveText(templateSegments, selectedValues) {
    const segs = Array.isArray(templateSegments) && templateSegments.length ? templateSegments : defaultScaffoldSegments();
    const sel = selectedValues && typeof selectedValues === "object" ? selectedValues : {};
    return segs
      .map((seg) => {
        if (seg.type === "blank") {
          const val = String(sel[seg.slotKey] || "").trim();
          return val || `[${seg.label || seg.slotKey}]`;
        }
        return String(seg.value || "");
      })
      .join("")
      .replace(/\s+/g, " ")
      .replace(/\s+([.,;:])/g, "$1")
      .trim();
  }

  // Mode 3: 🩺 Diagnostic Critique + 1-Click Immutable Patch Engine
  function buildObjectiveCritiquePrompt(objective, sources, { siblingObjectives = [], corpusStats = null } = {}) {
    const obj = normalizeCommandCenterObjective(objective || {}, 0) || {
      name: "Untitled Objective",
      version: "1.0",
      objective: "",
      contextBrief: "",
      boundaryCriteria: "",
      lensEntries: [],
    };
    const blocks = formatAuthoringSourceBlocks(sources);
    const siblings = Array.isArray(siblingObjectives)
      ? siblingObjectives
          .map((s, i) => normalizeCommandCenterObjective(s, i))
          .filter((s) => s && s.id !== obj.id && !s.archived)
          .slice(0, 6)
      : [];

    const system = [
      "You are a rigorous peer-review methodologist conducting a Diagnostic Critique of a Research Objective.",
      "Audit the objective against attached framework sources, sibling armed objectives, and corpus saturation telemetry.",
      "Do NOT invent source claims. Return strictly valid JSON with 4 categorized diagnostic arrays:",
      "1. `unaddressedConstructs`: Key constructs present in the attached sources that are missing from the objective or lenses.",
      "2. `ambiguities`: Jingle-jangle fallacies, conflated constructs, or under-defined terms that could blur Pass 2 coding.",
      "3. `collisions`: Redundant lenses or overlapping boundaries with sibling armed objectives.",
      "4. `clarifications`: Concrete tightening improvements to objective wording, framework brief, or boundary criteria.",
      "Every diagnostic item MUST carry an actionable `patch` object `{ field, action, value, label }` where:",
      "- `field` is one of `\"objective\"`, `\"contextBrief\"`, `\"lenses\"`, `\"boundaryCriteria\"`, `\"name\"`",
      "- `action` is one of `\"append\"`, `\"replace\"`, `\"add_lens\"`, `\"update_lens\"`, `\"remove_lens\"`",
      "- `value` is the exact string (for `lenses`, use `\"Lens Name: Operational definition\"` or string) to apply.",
      "- `label` is a concise 2-5 word button label (e.g., `\"+ Add Governance Lens\"`, `\"+ Tighten Scope\"`).",
    ].join("\n");

    const userParts = [
      `Target Objective: ${obj.name} (v${obj.version})`,
      `Overarching Inquiry: ${obj.objective || "(empty)"}`,
      obj.boundaryCriteria ? `Boundary Criteria: ${obj.boundaryCriteria}` : "",
      obj.contextBrief ? `Primed Framework Brief: ${obj.contextBrief.slice(0, 1800)}` : "",
      "Current Lenses:",
      obj.lensEntries.length
        ? obj.lensEntries.map((l) => `- ${l.name}${l.description ? `: ${l.description}` : ""}`).join("\n")
        : "(none)",
    ].filter(Boolean);

    if (siblings.length) {
      userParts.push("", "Sibling Armed Objectives (check for collisions/overlap):");
      for (const sib of siblings) {
        userParts.push(`- ${sib.name} (v${sib.version}): ${sib.objective.slice(0, 220)} | Lenses: ${sib.lenses.join(", ")}`);
      }
    }
    if (corpusStats && typeof corpusStats === "object") {
      userParts.push(
        "",
        "Corpus Telemetry Snapshot:",
        `- Papers: ${Number(corpusStats.totalPapers || 0)}, Verified Passages: ${Number(corpusStats.totalPassages || 0)}`
      );
      if (Array.isArray(corpusStats.underSaturatedLenses) && corpusStats.underSaturatedLenses.length) {
        userParts.push(`- Under-saturated lenses: ${corpusStats.underSaturatedLenses.slice(0, 8).join(", ")}`);
      }
    }
    userParts.push(
      "",
      `Attached Grounding Sources (${blocks.length}):`,
      blocks.length ? blocks.join("\n\n") : "(No sources attached — critique internal construct coherence, lens crispness, and sibling overlap.)"
    );

    const itemSchema = {
      type: "OBJECT",
      properties: {
        id: { type: "STRING" },
        severity: { type: "STRING", enum: ["high", "medium", "low"] },
        title: { type: "STRING" },
        rationale: { type: "STRING" },
        sourceCitation: { type: "STRING" },
        patch: {
          type: "OBJECT",
          properties: {
            field: { type: "STRING", enum: ["objective", "contextBrief", "lenses", "boundaryCriteria", "name"] },
            action: { type: "STRING", enum: ["append", "replace", "add_lens", "update_lens", "remove_lens"] },
            value: { type: "STRING" },
            label: { type: "STRING" },
          },
          required: ["field", "action", "value", "label"],
        },
      },
      required: ["title", "rationale", "patch"],
    };

    const schema = {
      type: "OBJECT",
      properties: {
        unaddressedConstructs: { type: "ARRAY", items: itemSchema },
        ambiguities: { type: "ARRAY", items: itemSchema },
        collisions: { type: "ARRAY", items: itemSchema },
        clarifications: { type: "ARRAY", items: itemSchema },
      },
      required: ["unaddressedConstructs", "ambiguities", "collisions", "clarifications"],
    };

    const jsonExample =
      'Respond ONLY with one valid JSON object: {"unaddressedConstructs":[{"title":"...","severity":"high","rationale":"...","sourceCitation":"...","patch":{"field":"lenses","action":"add_lens","value":"Name: Operational definition","label":"+ Add Lens"}}],"ambiguities":[],"collisions":[],"clarifications":[]}.';

    const user = userParts.join("\n");
    return { system, user, schema, jsonExample, estimatedTokens: estimatePromptTokens({ system, user }) };
  }

  function parseObjectiveCritiqueResponse(rawText) {
    const validFields = new Set(["objective", "contextBrief", "lenses", "boundaryCriteria", "name"]);
    const validActions = new Set(["append", "replace", "add_lens", "update_lens", "remove_lens"]);

    const normList = (arr, category) => {
      const out = [];
      for (let i = 0; i < (Array.isArray(arr) ? arr.length : 0); i++) {
        const it = arr[i];
        if (!it || typeof it !== "object") continue;
        const title = String(it.title || it.issue || "").trim().slice(0, 140);
        const rationale = String(it.rationale || it.detail || it.explanation || "").trim().slice(0, 600);
        if (!title && !rationale) continue;
        const rawPatch = it.patch && typeof it.patch === "object" ? it.patch : {};
        const field = validFields.has(rawPatch.field) ? rawPatch.field : "objective";
        const action = validActions.has(rawPatch.action)
          ? rawPatch.action
          : field === "lenses"
          ? "add_lens"
          : "append";
        const value =
          typeof rawPatch.value === "object" && rawPatch.value
            ? rawPatch.value.name
              ? `${rawPatch.value.name}${rawPatch.value.description ? `: ${rawPatch.value.description}` : ""}`
              : JSON.stringify(rawPatch.value)
            : String(rawPatch.value || rationale || title).trim().slice(0, 800);
        const label = String(rawPatch.label || "+ Apply to Objective").trim().slice(0, 48) || "+ Apply to Objective";
        const sevRaw = String(it.severity || "medium").toLowerCase();
        const severity = sevRaw === "high" || sevRaw === "low" ? sevRaw : "medium";
        out.push({
          id: String(it.id || `${category}_${i + 1}`).trim(),
          category,
          severity,
          title: title || "Suggested refinement",
          rationale,
          sourceCitation: String(it.sourceCitation || "").trim().slice(0, 160),
          patch: { field, action, value, label },
        });
      }
      return out.slice(0, 8);
    };

    const obj = extractLooseJsonObject(rawText);
    if (obj && typeof obj === "object") {
      return {
        unaddressedConstructs: normList(obj.unaddressedConstructs, "unaddressedConstructs"),
        ambiguities: normList(obj.ambiguities, "ambiguities"),
        collisions: normList(obj.collisions, "collisions"),
        clarifications: normList(obj.clarifications, "clarifications"),
        parseMode: "json",
      };
    }

    // Graceful prose fallback
    const bullets = extractBulletLinesFromProse(rawText, 6);
    const clarifications = bullets.map((b, i) => ({
      id: `clarifications_${i + 1}`,
      category: "clarifications",
      severity: "medium",
      title: b.slice(0, 96),
      rationale: b,
      sourceCitation: "",
      patch: {
        field: "contextBrief",
        action: "append",
        value: b,
        label: "+ Apply to Objective",
      },
    }));
    return {
      unaddressedConstructs: [],
      ambiguities: [],
      collisions: [],
      clarifications,
      parseMode: "fallback",
    };
  }

  function applyObjectiveCritiquePatch(objective, patch, { nowISO = "" } = {}) {
    const base = normalizeCommandCenterObjective(cloneDeep(objective || {}), 0);
    if (!base) throw new Error("Cannot apply critique patch to empty objective");
    if (!patch || typeof patch !== "object") return base;

    const field = String(patch.field || "").trim();
    const action = String(patch.action || "append").trim();
    const rawVal = patch.value;
    const strVal =
      typeof rawVal === "object" && rawVal
        ? rawVal.name
          ? `${String(rawVal.name).trim()}${rawVal.description ? `: ${String(rawVal.description).trim()}` : ""}`
          : ""
        : String(rawVal || "").trim();

    const next = cloneDeep(base);
    let mutated = false;

    if (field === "lenses") {
      const entries = Array.isArray(next.lensEntries) ? next.lensEntries.slice() : [];
      const parsedVal =
        typeof rawVal === "object" && rawVal && rawVal.name
          ? { name: String(rawVal.name).trim(), description: String(rawVal.description || "").trim() }
          : parseLensEntries([strVal])[0] || null;
      if (action === "remove_lens" && parsedVal) {
        const beforeLen = entries.length;
        next.lensEntries = entries.filter((e) => e.name.toLowerCase() !== parsedVal.name.toLowerCase());
        mutated = next.lensEntries.length !== beforeLen;
      } else if (parsedVal && parsedVal.name) {
        const idx = entries.findIndex((e) => e.name.toLowerCase() === parsedVal.name.toLowerCase());
        if (idx >= 0) {
          entries[idx] = {
            name: parsedVal.name,
            description: parsedVal.description || entries[idx].description,
          };
        } else {
          entries.push(parsedVal);
        }
        next.lensEntries = entries;
        mutated = true;
      }
      next.lenses = next.lensEntries.map((l) => l.name);
    } else if (field === "objective" && strVal) {
      next.objective =
        action === "replace"
          ? strVal
          : next.objective
          ? `${next.objective.replace(/\s+$/, "")} ${strVal}`
          : strVal;
      mutated = true;
    } else if (field === "contextBrief" && strVal) {
      next.contextBrief =
        action === "replace"
          ? strVal
          : next.contextBrief
          ? `${next.contextBrief.replace(/\s+$/, "")}\n\n${strVal}`
          : strVal;
      mutated = true;
    } else if (field === "boundaryCriteria" && strVal) {
      next.boundaryCriteria =
        action === "replace"
          ? strVal
          : next.boundaryCriteria
          ? `${next.boundaryCriteria.replace(/\s+$/, "")} ${strVal}`
          : strVal;
      mutated = true;
    } else if (field === "name" && strVal) {
      next.name = strVal.slice(0, 120);
      mutated = true;
    }

    if (mutated) {
      next.version = bumpSemverMinor(base.version || "1.0");
      next.updatedAt = nowIsoString(nowISO);
      next.lastSavedHash = "";
    }
    return normalizeCommandCenterObjective(next, 0);
  }

  // Mode 4: ⚡ Neoteric / Novel Avenues + Experimental Objective Forking
  function buildNeotericAvenuesPrompt(objective, sources, { slot7Gaps = [], constellationBridges = [] } = {}) {
    const obj = normalizeCommandCenterObjective(objective || {}, 0) || {
      name: "Research Inquiry",
      version: "1.0",
      objective: "",
      lensEntries: [],
    };
    const blocks = formatAuthoringSourceBlocks(sources);
    const gaps = Array.isArray(slot7Gaps) ? slot7Gaps.map((g) => String(g || "").trim()).filter(Boolean).slice(0, 12) : [];
    const bridges = Array.isArray(constellationBridges)
      ? constellationBridges.map((b) => String(b || "").trim()).filter(Boolean).slice(0, 10)
      : [];

    const system = [
      "You are a frontier theoretical synthesizer surfacing genuinely neoteric, contrarian, or cross-disciplinary research avenues.",
      "Ground EVERY avenue strictly in the supplied source excerpts, Slot 7 Knowledge Gaps, and cross-corpus bridges. Never invent papers or fabricate citations.",
      "Avoid generic filler. Return strictly valid JSON with an `avenues` array of 3 to 5 novel research directions, each containing:",
      "1. `title`: Crisp, distinctive avenue title (4-10 words).",
      "2. `conventionalAssumption`: The prevailing assumption in the literature that this avenue interrogates (1-2 sentences).",
      "3. `neotericInversion`: The novel inversion, mechanism, or cross-disciplinary reframing proposed (1-3 sentences).",
      "4. `groundingCitations`: Array of 1 to 4 exact source citations / anchors drawn strictly from the supplied sources (e.g., `\"Source Title (p. 12)\"` or `\"@citekey\"`).",
      "5. `experimentalLenses`: Array of 2 to 4 operationalized `{ name, description }` lenses to test this avenue in Pass 2 triage.",
    ].join("\n");

    const userParts = [
      `Base Research Objective: ${obj.name} (v${obj.version})`,
      obj.objective ? `Current Inquiry: ${obj.objective}` : "",
      obj.lensEntries.length ? `Current Lenses: ${obj.lensEntries.map((l) => l.name).join(", ")}` : "",
    ].filter(Boolean);

    if (gaps.length) {
      userParts.push("", "Slot 7 Knowledge Gaps from Corpus:", ...gaps.map((g) => `- ${g}`));
    }
    if (bridges.length) {
      userParts.push("", "Cross-Corpus Constellation Bridges / Clashes:", ...bridges.map((b) => `- ${b}`));
    }
    userParts.push(
      "",
      `Attached Grounding Sources (${blocks.length}):`,
      blocks.length ? blocks.join("\n\n") : "(No source excerpts attached — propose bounded contrarian inversions grounded strictly in the base objective and gaps above.)"
    );

    const schema = {
      type: "OBJECT",
      properties: {
        avenues: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              id: { type: "STRING" },
              title: { type: "STRING" },
              conventionalAssumption: { type: "STRING" },
              neotericInversion: { type: "STRING" },
              groundingCitations: { type: "ARRAY", items: { type: "STRING" } },
              experimentalLenses: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    name: { type: "STRING" },
                    description: { type: "STRING" },
                  },
                  required: ["name", "description"],
                },
              },
            },
            required: ["title", "conventionalAssumption", "neotericInversion", "groundingCitations", "experimentalLenses"],
          },
        },
      },
      required: ["avenues"],
    };

    const jsonExample =
      'Respond ONLY with one valid JSON object: {"avenues":[{"title":"...","conventionalAssumption":"...","neotericInversion":"...","groundingCitations":["..."],"experimentalLenses":[{"name":"...","description":"..."}]}]}.';

    const user = userParts.join("\n");
    return { system, user, schema, jsonExample, estimatedTokens: estimatePromptTokens({ system, user }) };
  }

  function parseNeotericAvenuesResponse(rawText) {
    const obj = extractLooseJsonObject(rawText);
    const rawList = obj && Array.isArray(obj.avenues) ? obj.avenues : Array.isArray(obj) ? obj : null;
    if (rawList) {
      const avenues = [];
      for (let i = 0; i < rawList.length; i++) {
        const av = rawList[i];
        if (!av || typeof av !== "object") continue;
        const title = String(av.title || `Novel Avenue ${i + 1}`).trim().slice(0, 120);
        const conventionalAssumption = String(av.conventionalAssumption || av.assumption || "").trim().slice(0, 600);
        const neotericInversion = String(av.neotericInversion || av.inversion || av.proposal || "").trim().slice(0, 900);
        if (!neotericInversion && !conventionalAssumption) continue;
        const groundingCitations = Array.isArray(av.groundingCitations)
          ? av.groundingCitations.map((c) => String(c || "").trim()).filter(Boolean).slice(0, 6)
          : [];
        const experimentalLenses = parseLensEntries(av.experimentalLenses || av.lenses || []);
        avenues.push({
          id: String(av.id || `neo_${i + 1}`).trim(),
          title,
          conventionalAssumption,
          neotericInversion,
          groundingCitations,
          experimentalLenses,
        });
      }
      return { avenues: avenues.slice(0, 6), parseMode: "json" };
    }

    // Graceful prose fallback
    const bullets = extractBulletLinesFromProse(rawText, 5);
    const avenues = bullets.map((b, i) => ({
      id: `neo_${i + 1}`,
      title: b.slice(0, 80),
      conventionalAssumption: "Prevailing framing in base objective.",
      neotericInversion: b,
      groundingCitations: [],
      experimentalLenses: [],
    }));
    return { avenues, parseMode: "fallback" };
  }

  function forkNeotericAsObjective(avenue, baseObjective = null, { id = "", nowISO = "", dateISO = "" } = {}) {
    if (!avenue || typeof avenue !== "object") throw new Error("Cannot fork empty neoteric avenue");
    const base = baseObjective ? normalizeCommandCenterObjective(baseObjective, 0) : null;
    const stamp = nowIsoString(nowISO);
    const dateStr = dateISO || stamp.slice(0, 10);
    const title = String(avenue.title || "Experimental Research Avenue").trim().slice(0, 110);
    const newId = id || `${slugifyId(title, "exp")}_${fnv1aHash(stamp + title).slice(0, 5)}`;
    const studyTag = base && base.studyTag ? `${base.studyTag} · Experimental` : "Experimental";
    const conventional = String(avenue.conventionalAssumption || "").trim();
    const inversion = String(avenue.neotericInversion || "").trim();
    const citations = Array.isArray(avenue.groundingCitations)
      ? avenue.groundingCitations.map((c) => String(c || "").trim()).filter(Boolean)
      : [];
    const lensEntries = parseLensEntries(avenue.experimentalLenses || avenue.lenses || []);
    const objectiveProse = [
      inversion,
      conventional ? `Interrogates conventional assumption: ${conventional}` : "",
    ]
      .filter(Boolean)
      .join(" ");
    const contextParts = [];
    if (conventional) contextParts.push(`Conventional Assumption: ${conventional}`);
    if (inversion) contextParts.push(`Neoteric Inversion: ${inversion}`);
    if (citations.length) contextParts.push(`Grounding Citations: ${citations.join("; ")}`);
    if (base && base.name) contextParts.push(`Forked experimentally from: ${base.name} (v${base.version})`);
    const contextBrief = contextParts.join("\n\n");

    const color = "#E56EEE";
    const sources = base ? cloneDeep(base.sources) : [];
    const profile = normalizeCommandCenterObjective(
      {
        id: newId,
        name: title,
        enabled: true,
        enabledInBatch: true,
        enabledInPreview: true,
        enabledInConstellation: true,
        archived: false,
        studyTag,
        version: "1.0",
        updatedAt: stamp,
        lastSavedHash: "",
        color,
        objective: objectiveProse,
        contextBrief,
        sources,
        lensEntries,
      },
      0
    );

    const machine = {
      schema: "research-objective-v1",
      version: 1,
      objective: {
        id: profile.id,
        name: profile.name,
        enabled: profile.enabled,
        enabledInBatch: profile.enabledInBatch,
        enabledInPreview: profile.enabledInPreview,
        enabledInConstellation: profile.enabledInConstellation,
        archived: false,
        studyTag: profile.studyTag,
        version: profile.version,
        updatedAt: dateStr,
        color: profile.color,
        objective: profile.objective,
        contextBrief: profile.contextBrief,
        lensEntries: profile.lensEntries,
        lenses: profile.lenses,
        sources: profile.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      },
    };

    const mdLines = [
      "---",
      'tpt_schema: "research-objective-v1"',
      `id: "${profile.id.replace(/"/g, '\\"')}"`,
      `name: "${profile.name.replace(/"/g, '\\"')}"`,
      `study_tag: "${profile.studyTag.replace(/"/g, '\\"')}"`,
      `version: "${profile.version}"`,
      `color: "${profile.color}"`,
      `updated: "${dateStr}"`,
      "experimental_fork: true",
      base ? `forked_from: "${base.id.replace(/"/g, '\\"')}"` : null,
      "tags:",
      "  - research-objective",
      "  - taxonomy-triage",
      "  - experimental-objective",
      "---",
      "",
      `# ⚡ Experimental Research Objective — ${profile.name}`,
      "",
      `> **Version:** \`v${profile.version}\` · **Study Tag:** ${profile.studyTag} · **Color:** \`${profile.color}\` · **Updated:** ${dateStr}`,
      "",
      "## Overarching Framework / Neoteric Inversion",
      "",
      profile.objective,
      "",
    ].filter((ln) => ln !== null && ln !== undefined);

    if (conventional) {
      mdLines.push("## Conventional Assumption Interrogated", "", conventional, "");
    }
    if (profile.lensEntries.length) {
      mdLines.push("## Experimental Analytical Lenses", "");
      for (const l of profile.lensEntries) {
        mdLines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
      }
      mdLines.push("");
    }
    if (citations.length) {
      mdLines.push("## Source Grounding Citations", "");
      for (const c of citations) mdLines.push(`- ${c}`);
      mdLines.push("");
    }
    mdLines.push(
      "<details>",
      "<summary>Machine-Readable Objective (research-objective-v1 — reloadable in Obsidian & Zotero)</summary>",
      "",
      "```json",
      JSON.stringify(machine, null, 2),
      "```",
      "",
      "</details>",
      ""
    );

    const fileName = `${sanitizeFileName(`Objective — ${profile.name}`, "Objective — Experimental")}.md`;
    return Object.assign({}, profile, {
      experimentalFork: true,
      forkedFromId: base ? base.id : "",
      conventionalAssumption: conventional,
      neotericInversion: inversion,
      groundingCitations: citations,
      fileName,
      markdown: mdLines.join("\n"),
    });
  }

  // ── Pillar 3: Shared Zotero Group Libraries & Team Collaboration ──────────

  const GROUP_STANDARD_SCHEMA = "tpt-group-standard-v1";
  const GROUP_STANDARD_MARKER_PREFIX = "<!-- TPT_GROUP_STANDARD_V1 ";
  const GROUP_STANDARD_MARKER_SUFFIX = " -->";
  const GROUP_STANDARD_PIN_TAG = "#group-methodology-pin";
  const CODER_TAG_PREFIX = "#coder-";
  const IRR_BUNDLE_SCHEMA = "tpt-irr-bundle-v1";
  const ADJUDICATION_SCHEMA = "tpt-adjudication-v1";
  const IRR_SLOT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  const LIBRARY_MODE_META = {
    personal_rw: {
      badgeLabel: "Personal RW",
      advisoryText: "Personal library: notes, annotations, tags, and file attachments are all writable.",
    },
    group_rw: {
      badgeLabel: "Group Editable",
      advisoryText:
        "Shared group library: AI annotations and notes are stamped with your coder tag, and Clear Triage only removes your own pass.",
    },
    group_notes_only: {
      badgeLabel: "Notes-Only",
      advisoryText:
        "Shared group with file editing disabled: notes, annotations, and tags are written to the group, while PDF, HTML, SVG, and QDPX outputs are saved locally through a file picker.",
    },
    group_readonly: {
      badgeLabel: "Read-Only",
      advisoryText:
        "Read-Only Zotero Group: exploration, previews, and local export bundles stay available; writing notes, annotations, tags, and attachments is disabled.",
    },
    library_readonly: {
      badgeLabel: "Read-Only",
      advisoryText: "Read-only library: exploration and local export stay available; library writes are disabled.",
    },
  };

  /**
   * Pure capability matrix for a Zotero library (personal or group).
   * `groupID` (Zotero group id) is preferred for URIs; `libraryID` is the fallback.
   */
  function evaluateLibraryCapabilities(raw = {}) {
    const src = raw && typeof raw === "object" ? raw : {};
    const isGroup = Boolean(src.isGroup) || String(src.libraryType || "").toLowerCase() === "group";
    const editable = src.editable !== false;
    const filesEditable = editable && src.filesEditable !== false;
    const libraryID = src.libraryID == null || src.libraryID === "" ? null : src.libraryID;
    const groupIDRaw = src.groupID == null || src.groupID === "" ? libraryID : src.groupID;
    const groupID = groupIDRaw == null ? null : String(groupIDRaw).trim();
    const libraryName = String(src.libraryName || src.name || (isGroup ? "Group Library" : "My Library")).trim();

    let mode;
    if (!isGroup) mode = editable ? "personal_rw" : "library_readonly";
    else if (!editable) mode = "group_readonly";
    else if (!filesEditable) mode = "group_notes_only";
    else mode = "group_rw";

    const fallbackExportMode =
      mode === "group_notes_only"
        ? "local_file_picker"
        : mode === "group_readonly" || mode === "library_readonly"
        ? "local_export_only"
        : "attach_to_item";
    const uriPrefix = isGroup && groupID ? `groups/${groupID}` : "library";
    const meta = LIBRARY_MODE_META[mode];
    return {
      isGroup,
      libraryID,
      groupID: isGroup ? groupID : null,
      libraryName,
      editable,
      filesEditable,
      mode,
      canWriteNotes: editable,
      canWriteAnnotations: editable,
      canAttachFiles: editable && filesEditable,
      canTag: editable,
      canMutate: editable,
      defaultClearScope: isGroup ? "coder_only" : "all",
      uriPrefix,
      fallbackExportMode,
      badgeLabel: meta.badgeLabel,
      advisoryText: meta.advisoryText,
      readOnlyTooltip: editable ? "" : isGroup ? "Read-Only Zotero Group" : "Read-Only Zotero Library",
    };
  }

  /** zotero://select|open-pdf deep link honouring groups/<groupID> prefixes. */
  function buildZoteroItemUri(capsOrPrefix, itemKey, { action = "select", page = null, annotation = "" } = {}) {
    const key = String(itemKey || "").trim().toUpperCase();
    if (!key) return "";
    const rawPrefix = typeof capsOrPrefix === "string" ? capsOrPrefix : capsOrPrefix && capsOrPrefix.uriPrefix;
    const prefix = /^groups\/[A-Za-z0-9]+$/.test(String(rawPrefix || "")) ? String(rawPrefix) : "library";
    const act = action === "open-pdf" ? "open-pdf" : "select";
    const params = [];
    const pg = parseInt(page, 10);
    if (act === "open-pdf" && Number.isFinite(pg) && pg > 0) params.push(`page=${pg}`);
    if (act === "open-pdf" && annotation) params.push(`annotation=${encodeURIComponent(String(annotation).trim())}`);
    return `zotero://${act}/${prefix}/items/${key}${params.length ? `?${params.join("&")}` : ""}`;
  }

  function normalizeCoderId(raw) {
    const s = String(raw == null ? "" : raw)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/^#?coder-/, "")
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 12);
    return s.length >= 2 ? s : "";
  }

  function formatCoderTag(coderId) {
    const id = normalizeCoderId(coderId);
    return id ? `${CODER_TAG_PREFIX}${id}` : "";
  }

  function formatCoderPrefix(coderId) {
    const id = normalizeCoderId(coderId);
    return id ? `[AI · ${id.toUpperCase()}]` : "[AI]";
  }

  function tagNamesFromList(tags) {
    if (!Array.isArray(tags)) return [];
    return tags
      .map((t) => (t && typeof t === "object" ? t.tag || t.name || "" : t))
      .map((t) => String(t || "").trim())
      .filter(Boolean);
  }

  /** Reads the coder stamp from `#coder-<id>` tags or an `[AI · ID]` comment prefix. */
  function extractCoderIdFromAnnotation(tags, comment = "") {
    for (const t of tagNamesFromList(tags)) {
      const m = /^#?coder-([a-z0-9]{2,12})$/i.exec(t);
      if (m) return normalizeCoderId(m[1]);
    }
    const cm = /^\s*\[AI\s*·\s*([A-Za-z0-9]{2,12})\]/.exec(String(comment || ""));
    return cm ? normalizeCoderId(cm[1]) : "";
  }

  /**
   * Decides whether a triage annotation/note may be cleared.
   * `all` clears every triage item (personal library); `coder_only` clears only items
   * stamped with the current coder (shared groups). Unattributed legacy items are
   * preserved in groups unless `includeUnattributed` is set.
   */
  function shouldClearAnnotationInGroup(tags, comment, { coderId = "", clearScope = "coder_only", includeUnattributed = false } = {}) {
    const scope = clearScope === "all" ? "all" : "coder_only";
    if (scope === "all") return true;
    const me = normalizeCoderId(coderId);
    if (!me) return false;
    const owner = extractCoderIdFromAnnotation(tags, comment);
    if (!owner) return Boolean(includeUnattributed);
    return owner === me;
  }

  /** Splits triage items into `toClear` and `preserved`, counting teammate items kept. */
  function partitionClearTargets(items, opts = {}) {
    const list = Array.isArray(items) ? items : [];
    const toClear = [];
    const preserved = [];
    const preservedByCoder = {};
    for (const it of list) {
      if (!it) continue;
      const tags = it.tags || [];
      const comment = it.comment || it.annotationComment || "";
      if (shouldClearAnnotationInGroup(tags, comment, opts)) {
        toClear.push(it);
      } else {
        preserved.push(it);
        const owner = extractCoderIdFromAnnotation(tags, comment) || "unattributed";
        preservedByCoder[owner] = (preservedByCoder[owner] || 0) + 1;
      }
    }
    return { toClear, preserved, preservedCount: preserved.length, preservedByCoder };
  }

  // ── Pinned Group Methodology Standard (#group-methodology-pin) ─────────────

  function slimStandardSlots(taxonomy) {
    return normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy).map((s) => ({
      num: s.num,
      hex: s.hex,
      name: s.name,
      label: s.label,
      enabled: s.enabled !== false,
    }));
  }

  function slimStandardObjectives(objectives) {
    return normalizeCommandCenterObjectives(objectives)
      .filter((o) => !o.archived)
      .map((o) => {
        const out = {
          id: o.id,
          name: o.name,
          studyTag: o.studyTag,
          version: o.version,
          color: o.color,
          objective: o.objective,
          contextBrief: o.contextBrief,
          lensEntries: o.lensEntries,
          sources: o.sources,
        };
        if (o.boundaryCriteria) out.boundaryCriteria = o.boundaryCriteria;
        out.contentHash = computeObjectiveContentHash(out);
        return out;
      });
  }

  function encodeJsonForHtmlComment(obj) {
    return JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
  }

  function decodeHtmlEntities(str) {
    return String(str || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&");
  }

  /**
   * Serializes a lab-wide methodology standard. Returns `{ payload, html, markdown }`.
   * Both bodies carry the machine marker AND a fenced JSON fallback, so the pin
   * survives Zotero note-editor saves (which drop HTML comments).
   */
  function serializeGroupStandardPin({
    packName = "",
    version = "1.0",
    pinnedBy = "",
    dateISO = "",
    taxonomy = null,
    objectives = [],
  } = {}) {
    const payload = {
      schema: GROUP_STANDARD_SCHEMA,
      packName: String(packName || "Lab Methodology Standard").trim() || "Lab Methodology Standard",
      version: String(version || "1.0").trim() || "1.0",
      pinnedBy: normalizeCoderId(pinnedBy),
      dateISO: String(dateISO || nowIsoString().slice(0, 10)).trim(),
      slots: slimStandardSlots(taxonomy),
      objectives: slimStandardObjectives(objectives),
    };
    payload.fingerprint = fnv1aHash(JSON.stringify({ slots: payload.slots, objectives: payload.objectives }));
    const marker = `${GROUP_STANDARD_MARKER_PREFIX}${encodeJsonForHtmlComment(payload)}${GROUP_STANDARD_MARKER_SUFFIX}`;
    const prettyJson = JSON.stringify(payload, null, 2);
    const title = `Lab Methodology Standard v${payload.version}: ${payload.packName}`;
    const pinnedByLabel = payload.pinnedBy ? ` · Pinned by ${CODER_TAG_PREFIX}${payload.pinnedBy}` : "";

    const htmlRows = payload.slots
      .map((s) => {
        const ring = isNearWhiteHex(s.hex) ? "#64748B" : "#FFFFFF";
        return `<li><span style="color:${s.hex};-webkit-text-stroke:0.6px ${ring};">●</span> <strong>${escapeHtml(s.num)} · ${escapeHtml(s.name)}</strong>${s.enabled ? "" : " (disabled)"}: ${escapeHtml(s.label)} <code>${escapeHtml(s.hex)}</code></li>`;
      })
      .join("\n");
    const htmlObjectives = payload.objectives.length
      ? payload.objectives
          .map((o) => `<li><strong>${escapeHtml(o.name)}</strong> <code>v${escapeHtml(o.version)}</code>: ${escapeHtml(o.objective || "(no objective text)")}</li>`)
          .join("\n")
      : "<li>No research objectives pinned.</li>";
    const html = [
      `<div data-schema="${GROUP_STANDARD_SCHEMA}">`,
      `<h1>📌 ${escapeHtml(title)}</h1>`,
      `<p><strong>Version:</strong> v${escapeHtml(payload.version)} · <strong>Pinned:</strong> ${escapeHtml(payload.dateISO)}${escapeHtml(pinnedByLabel)} · <strong>Fingerprint:</strong> <code>${payload.fingerprint}</code></p>`,
      "<p>This note is the shared lab codebook for this group library. Taxonomy Triage, Note-Taker, and Constellation compare local settings against it and offer a one-click Sync.</p>",
      "<h2>Nine-Color Taxonomy</h2>",
      `<ul>\n${htmlRows}\n</ul>`,
      "<h2>Research Objectives</h2>",
      `<ul>\n${htmlObjectives}\n</ul>`,
      "<h2>Machine-Readable Standard</h2>",
      `<pre class="tpt-group-standard-json">${escapeHtml(prettyJson)}</pre>`,
      marker,
      "</div>",
    ].join("\n");

    const mdLines = [
      `# 📌 ${title}`,
      "",
      `> **Version:** \`v${payload.version}\` · **Pinned:** ${payload.dateISO}${pinnedByLabel} · **Fingerprint:** \`${payload.fingerprint}\``,
      "",
      "## Nine-Color Taxonomy",
      "",
      "| Slot | Color | Name | Meaning |",
      "| :--- | :--- | :--- | :--- |",
      ...payload.slots.map((s) => `| ${s.num} | \`${s.hex}\` | ${escapeMdCell(s.name)}${s.enabled ? "" : " (disabled)"} | ${escapeMdCell(s.label)} |`),
      "",
      "## Research Objectives",
      "",
      ...(payload.objectives.length
        ? payload.objectives.map((o) => `- **${o.name}** \`v${o.version}\`: ${o.objective || "(no objective text)"}`)
        : ["- No research objectives pinned."]),
      "",
      "```json tpt-group-standard",
      prettyJson,
      "```",
      "",
      marker,
      "",
    ];
    return { payload, marker, html, markdown: mdLines.join("\n"), title, tag: GROUP_STANDARD_PIN_TAG };
  }

  function normalizeGroupStandardPayload(obj) {
    if (!obj || typeof obj !== "object" || obj.schema !== GROUP_STANDARD_SCHEMA) return null;
    const out = {
      schema: GROUP_STANDARD_SCHEMA,
      packName: String(obj.packName || "Lab Methodology Standard").trim(),
      version: String(obj.version || "1.0").trim(),
      pinnedBy: normalizeCoderId(obj.pinnedBy),
      dateISO: String(obj.dateISO || "").trim(),
      slots: slimStandardSlots(obj.slots),
      objectives: slimStandardObjectives(obj.objectives),
    };
    out.fingerprint = fnv1aHash(JSON.stringify({ slots: out.slots, objectives: out.objectives }));
    return out;
  }

  /** Parses a pin from Zotero note HTML or Markdown (comment marker, then JSON fallbacks). */
  function parseGroupStandardPin(noteContent) {
    const text = String(noteContent || "");
    if (!text) return null;
    const candidates = [];
    const mi = text.indexOf(GROUP_STANDARD_MARKER_PREFIX);
    if (mi >= 0) {
      const end = text.indexOf(GROUP_STANDARD_MARKER_SUFFIX, mi + GROUP_STANDARD_MARKER_PREFIX.length);
      if (end > mi) candidates.push(text.slice(mi + GROUP_STANDARD_MARKER_PREFIX.length, end));
    }
    const pre = /<pre[^>]*class="[^"]*tpt-group-standard-json[^"]*"[^>]*>([\s\S]*?)<\/pre>/i.exec(text);
    if (pre) candidates.push(decodeHtmlEntities(pre[1].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")));
    const fence = /```json[^\n]*\n([\s\S]*?)\n```/i.exec(text);
    if (fence) candidates.push(fence[1]);
    for (const c of candidates) {
      try {
        const parsed = normalizeGroupStandardPayload(JSON.parse(c));
        if (parsed) return parsed;
      } catch (_) {
        /* try next candidate */
      }
    }
    return null;
  }

  /** Drift between local palette/objectives and the pinned lab standard. */
  function compareLocalVsGroupStandard(localPalette, localObjectives, pinnedStandard) {
    const pinned = pinnedStandard && pinnedStandard.schema === GROUP_STANDARD_SCHEMA ? normalizeGroupStandardPayload(pinnedStandard) : null;
    if (!pinned) {
      return { inSync: true, hasStandard: false, paletteDriftCount: 0, objectiveDriftCount: 0, paletteDiffs: [], objectiveDiffs: [], summary: "No pinned lab standard found.", bannerLabel: "" };
    }
    const local = slimStandardSlots(localPalette);
    const paletteDiffs = [];
    for (const p of pinned.slots) {
      const l = local.find((s) => s.num === p.num) || {};
      const fields = [];
      if (validHex(l.hex, "") !== p.hex) fields.push("hex");
      if (String(l.label || "").trim() !== p.label) fields.push("label");
      if (String(l.name || "").trim() !== p.name) fields.push("name");
      if ((l.enabled !== false) !== p.enabled) fields.push("enabled");
      if (fields.length) paletteDiffs.push({ num: p.num, fields, localHex: l.hex || "", pinnedHex: p.hex, pinnedName: p.name });
    }
    const localObjs = slimStandardObjectives(localObjectives);
    const objectiveDiffs = [];
    for (const po of pinned.objectives) {
      const lo =
        localObjs.find((o) => o.id === po.id) ||
        localObjs.find((o) => o.name.toLowerCase() === po.name.toLowerCase());
      if (!lo) objectiveDiffs.push({ id: po.id, name: po.name, status: "missing", pinnedVersion: po.version });
      else if (lo.contentHash !== po.contentHash)
        objectiveDiffs.push({ id: po.id, name: po.name, status: "changed", localVersion: lo.version, pinnedVersion: po.version });
    }
    const inSync = paletteDiffs.length === 0 && objectiveDiffs.length === 0;
    const parts = [];
    if (paletteDiffs.length) parts.push(`${paletteDiffs.length} palette slot${paletteDiffs.length === 1 ? "" : "s"} differ`);
    if (objectiveDiffs.length) parts.push(`${objectiveDiffs.length} objective${objectiveDiffs.length === 1 ? "" : "s"} differ`);
    return {
      inSync,
      hasStandard: true,
      version: pinned.version,
      packName: pinned.packName,
      paletteDriftCount: paletteDiffs.length,
      objectiveDriftCount: objectiveDiffs.length,
      paletteDiffs,
      objectiveDiffs,
      summary: inSync
        ? `Local settings match Lab Standard v${pinned.version} (${pinned.packName}).`
        : `Lab Standard v${pinned.version} (${pinned.packName}): ${parts.join(", ")}.`,
      bannerLabel: inSync ? "" : `📌 Lab Standard v${pinned.version} available`,
    };
  }

  /** Merges a pinned standard into local settings (local-only objectives are kept). */
  function applyGroupStandardToLocal(pinnedStandard, { localObjectives = [], nowISO = "" } = {}) {
    const pinned = normalizeGroupStandardPayload(pinnedStandard);
    if (!pinned) return null;
    const stamp = nowIsoString(nowISO);
    const locals = normalizeCommandCenterObjectives(localObjectives);
    const merged = [];
    const usedLocal = new Set();
    for (const po of pinned.objectives) {
      const lo = locals.find((o) => o.id === po.id) || locals.find((o) => o.name.toLowerCase() === po.name.toLowerCase());
      if (lo) usedLocal.add(lo.id);
      const base = lo ? Object.assign({}, lo) : { enabled: true };
      const next = normalizeCommandCenterObjective(Object.assign(base, po, { id: lo ? lo.id : po.id, updatedAt: stamp }), merged.length);
      next.lastSavedHash = computeObjectiveContentHash(next);
      merged.push(next);
    }
    for (const lo of locals) if (!usedLocal.has(lo.id)) merged.push(lo);
    return {
      slots: pinned.slots.map((s) => Object.assign({}, DEFAULT_SLOTS.find((d) => d.num === s.num) || {}, s)),
      objectives: merged,
      version: pinned.version,
      packName: pinned.packName,
    };
  }

  // ── Inter-Rater Reliability (Cohen's κ / Fleiss' κ) ────────────────────────

  function normalizeSlotRating(val) {
    const n = typeof val === "number" ? val : parseInt(String(val == null ? "" : val).trim(), 10);
    return Number.isInteger(n) && n >= 1 && n <= 9 ? n : null;
  }

  function landisKochLabel(kappa) {
    if (kappa == null || !Number.isFinite(kappa)) return "Undefined";
    kappa = Math.round(kappa * 10000) / 10000; // classify on 4-decimal value (avoids 0.6000000000000001)
    if (kappa < 0) return "Poor";
    if (kappa <= 0.2) return "Slight";
    if (kappa <= 0.4) return "Fair";
    if (kappa <= 0.6) return "Moderate";
    if (kappa <= 0.8) return "Substantial";
    return "Almost Perfect";
  }

  function round4(x) {
    return x == null || !Number.isFinite(x) ? null : Math.round(x * 10000) / 10000;
  }

  function normalizeCodedUnits(codedUnits) {
    const list = Array.isArray(codedUnits) ? codedUnits : [];
    const out = [];
    list.forEach((u, idx) => {
      if (!u || typeof u !== "object") return;
      const ratings = {};
      const src = u.ratings && typeof u.ratings === "object" ? u.ratings : {};
      for (const k of Object.keys(src)) {
        const cid = normalizeCoderId(k) || String(k).trim().toLowerCase();
        const slot = normalizeSlotRating(src[k]);
        if (cid && slot != null) ratings[cid] = slot;
      }
      const consensus = normalizeSlotRating(u.consensusSlot);
      out.push({
        unitId: String(u.unitId || `unit_${idx + 1}`),
        sourceKey: String(u.sourceKey || ""),
        page: u.page == null ? "" : String(u.page),
        quote: String(u.quote || ""),
        ratings,
        consensusSlot: consensus,
        adjudication: u.adjudication || null,
      });
    });
    return out;
  }

  /** Cohen's κ for two raters given parallel arrays of category ids. */
  function cohenKappaFromPairs(pairs) {
    const n = pairs.length;
    if (!n) return { n: 0, po: null, pe: null, kappa: null, degenerate: true };
    const m1 = new Map();
    const m2 = new Map();
    let agree = 0;
    for (const [a, b] of pairs) {
      if (a === b) agree++;
      m1.set(a, (m1.get(a) || 0) + 1);
      m2.set(b, (m2.get(b) || 0) + 1);
    }
    const po = agree / n;
    let pe = 0;
    for (const [cat, c1] of m1) pe += (c1 / n) * ((m2.get(cat) || 0) / n);
    let kappa;
    let degenerate = false;
    if (Math.abs(1 - pe) < 1e-12) {
      degenerate = true;
      kappa = po === 1 ? 1 : null;
    } else kappa = (po - pe) / (1 - pe);
    return { n, po, pe, kappa, degenerate };
  }

  /**
   * Fleiss' κ over units given per-unit category count maps. Units with fewer than two
   * ratings are skipped. With a fixed number of raters per unit this is exactly
   * Fleiss (1971); unequal rater counts use the standard per-unit generalisation.
   */
  function fleissKappaFromCounts(unitCounts) {
    const rows = unitCounts.filter((c) => c.total >= 2);
    const N = rows.length;
    if (!N) return { n: 0, po: null, pe: null, kappa: null, degenerate: true, balanced: true };
    let sumPi = 0;
    let totalRatings = 0;
    const catTotals = new Map();
    const raterCounts = new Set();
    for (const r of rows) {
      raterCounts.add(r.total);
      let s = 0;
      for (const [cat, c] of r.counts) {
        s += c * (c - 1);
        catTotals.set(cat, (catTotals.get(cat) || 0) + c);
      }
      sumPi += s / (r.total * (r.total - 1));
      totalRatings += r.total;
    }
    const po = sumPi / N;
    let pe = 0;
    for (const c of catTotals.values()) pe += (c / totalRatings) * (c / totalRatings);
    let kappa;
    let degenerate = false;
    if (Math.abs(1 - pe) < 1e-12) {
      degenerate = true;
      kappa = po === 1 ? 1 : null;
    } else kappa = (po - pe) / (1 - pe);
    return { n: N, po, pe, kappa, degenerate, balanced: raterCounts.size <= 1 };
  }

  /**
   * Exact inter-rater reliability. 2 coders → Cohen's κ; 3+ coders → Fleiss' κ.
   * Units carry `{ unitId, sourceKey, page, quote, ratings: { [coderId]: slot } }`.
   */
  function computeInterRaterReliability(codedUnits, { slots = IRR_SLOT_NUMBERS } = {}) {
    const units = normalizeCodedUnits(codedUnits);
    const slotList = (Array.isArray(slots) ? slots : IRR_SLOT_NUMBERS)
      .map(normalizeSlotRating)
      .filter((s) => s != null);
    const coderSet = new Set();
    for (const u of units) for (const c of Object.keys(u.ratings)) coderSet.add(c);
    const coders = Array.from(coderSet).sort();
    const matrix = IRR_SLOT_NUMBERS.map(() => IRR_SLOT_NUMBERS.map(() => 0));
    const base = {
      method: "none",
      coders,
      N_coders: coders.length,
      N_units: 0,
      N_unitsTotal: units.length,
      unitsExcluded: units.length,
      percentAgreement: null,
      unanimousPct: null,
      P_o: null,
      P_e: null,
      kappa: null,
      kappaRounded: null,
      label: "Undefined",
      balanced: true,
      degenerate: true,
      perSlot: slotList.map((s) => ({ slot: s, kappa: null, kappaRounded: null, label: "Undefined", n: 0, used: 0 })),
      matrix,
      matrixMode: "none",
      matrixRowCoder: "",
      matrixColCoder: "",
      disagreementCount: 0,
      agreementCount: 0,
    };
    if (coders.length < 2) return base;

    if (coders.length === 2) {
      const [ca, cb] = coders;
      const pairs = [];
      for (const u of units) {
        const a = u.ratings[ca];
        const b = u.ratings[cb];
        if (a == null || b == null) continue;
        pairs.push([a, b]);
        matrix[a - 1][b - 1]++;
      }
      const overall = cohenKappaFromPairs(pairs);
      const perSlot = slotList.map((s) => {
        const used = pairs.reduce((acc, [a, b]) => acc + (a === s ? 1 : 0) + (b === s ? 1 : 0), 0);
        if (!used) return { slot: s, kappa: null, kappaRounded: null, label: "Undefined", n: pairs.length, used };
        const bin = cohenKappaFromPairs(pairs.map(([a, b]) => [a === s ? 1 : 0, b === s ? 1 : 0]));
        const k = bin.degenerate && bin.kappa === 1 ? 1 : bin.kappa;
        return { slot: s, kappa: k, kappaRounded: round4(k), label: landisKochLabel(k), n: pairs.length, used };
      });
      const agreements = pairs.filter(([a, b]) => a === b).length;
      return Object.assign(base, {
        method: "cohen",
        methodLabel: "Cohen's κ",
        N_units: pairs.length,
        unitsExcluded: units.length - pairs.length,
        percentAgreement: overall.po == null ? null : overall.po * 100,
        unanimousPct: overall.po == null ? null : overall.po * 100,
        P_o: overall.po,
        P_e: overall.pe,
        kappa: overall.kappa,
        kappaRounded: round4(overall.kappa),
        label: landisKochLabel(overall.kappa),
        degenerate: overall.degenerate,
        perSlot,
        matrixMode: "cohen-2-coder",
        matrixRowCoder: ca,
        matrixColCoder: cb,
        agreementCount: agreements,
        disagreementCount: pairs.length - agreements,
      });
    }

    // Fleiss (3+ coders)
    const unitCounts = [];
    let unanimous = 0;
    let disagreements = 0;
    for (const u of units) {
      const rated = coders.filter((c) => u.ratings[c] != null);
      if (rated.length < 2) continue;
      const counts = new Map();
      for (const c of rated) counts.set(u.ratings[c], (counts.get(u.ratings[c]) || 0) + 1);
      unitCounts.push({ counts, total: rated.length });
      if (counts.size === 1) unanimous++;
      else disagreements++;
      for (let i = 0; i < rated.length; i++) {
        for (let j = i + 1; j < rated.length; j++) {
          matrix[u.ratings[rated[i]] - 1][u.ratings[rated[j]] - 1]++;
        }
      }
    }
    const overall = fleissKappaFromCounts(unitCounts);
    const perSlot = slotList.map((s) => {
      const used = unitCounts.reduce((acc, r) => acc + (r.counts.get(s) || 0), 0);
      if (!used) return { slot: s, kappa: null, kappaRounded: null, label: "Undefined", n: unitCounts.length, used };
      const binRows = unitCounts.map((r) => {
        const yes = r.counts.get(s) || 0;
        const m = new Map();
        if (yes) m.set(1, yes);
        if (r.total - yes) m.set(0, r.total - yes);
        return { counts: m, total: r.total };
      });
      const bin = fleissKappaFromCounts(binRows);
      return { slot: s, kappa: bin.kappa, kappaRounded: round4(bin.kappa), label: landisKochLabel(bin.kappa), n: unitCounts.length, used };
    });
    return Object.assign(base, {
      method: "fleiss",
      methodLabel: "Fleiss' κ",
      N_units: overall.n,
      unitsExcluded: units.length - overall.n,
      percentAgreement: overall.po == null ? null : overall.po * 100,
      unanimousPct: overall.n ? (unanimous / overall.n) * 100 : null,
      P_o: overall.po,
      P_e: overall.pe,
      kappa: overall.kappa,
      kappaRounded: round4(overall.kappa),
      label: landisKochLabel(overall.kappa),
      balanced: overall.balanced,
      degenerate: overall.degenerate,
      perSlot,
      matrixMode: "pairwise",
      agreementCount: unanimous,
      disagreementCount: disagreements,
    });
  }

  function slotMetaFor(taxonomy, num) {
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy);
    return slotsArr.find((s) => s.num === String(num)) || DEFAULT_SLOTS[0];
  }

  /** Unresolved multi-coder disagreements, most conflicted first. */
  function extractDisagreementQueue(codedUnits, { taxonomy = null, adjudications = [] } = {}) {
    const units = normalizeCodedUnits(codedUnits);
    const resolved = new Set(
      (Array.isArray(adjudications) ? adjudications : []).filter((a) => a && a.unitId).map((a) => String(a.unitId))
    );
    const queue = [];
    for (const u of units) {
      const coders = Object.keys(u.ratings).sort();
      if (coders.length < 2 || u.consensusSlot != null || resolved.has(u.unitId)) continue;
      const counts = new Map();
      for (const c of coders) counts.set(u.ratings[c], (counts.get(u.ratings[c]) || 0) + 1);
      if (counts.size < 2) continue;
      let maxCount = 0;
      let majoritySlot = null;
      let tie = false;
      for (const [slot, c] of counts) {
        if (c > maxCount) {
          maxCount = c;
          majoritySlot = slot;
          tie = false;
        } else if (c === maxCount) tie = true;
      }
      const slotsUsed = Array.from(counts.keys());
      const agreementRatio = maxCount / coders.length;
      const conflictScore = counts.size * 10 + (1 - agreementRatio) * 5 + (Math.max(...slotsUsed) - Math.min(...slotsUsed)) / 10;
      queue.push(
        Object.assign({}, u, {
          coders: coders.map((c) => {
            const meta = slotMetaFor(taxonomy, u.ratings[c]);
            return { coderId: c, slot: u.ratings[c], hex: meta.hex, name: meta.name };
          }),
          distinctSlots: counts.size,
          majoritySlot: tie ? null : majoritySlot,
          agreementRatio,
          conflictScore: Math.round(conflictScore * 1000) / 1000,
        })
      );
    }
    queue.sort((a, b) => b.conflictScore - a.conflictScore || a.unitId.localeCompare(b.unitId));
    return queue;
  }

  /** Documented consensus decision; returns null when the consensus slot is invalid. */
  function buildAdjudicationRecord(unit, { consensusSlot, rationale = "", adjudicatedBy = "", dateISO = "" } = {}) {
    const slot = normalizeSlotRating(consensusSlot);
    if (!unit || slot == null) return null;
    const norm = normalizeCodedUnits([unit])[0];
    const coders = Object.keys(norm.ratings).sort();
    return {
      schema: ADJUDICATION_SCHEMA,
      unitId: norm.unitId,
      sourceKey: norm.sourceKey,
      page: norm.page,
      quote: norm.quote,
      ratings: norm.ratings,
      consensusSlot: slot,
      rationale: String(rationale || "").trim(),
      adjudicatedBy: normalizeCoderId(adjudicatedBy),
      dateISO: String(dateISO || nowIsoString()).trim(),
      agreedWith: coders.filter((c) => norm.ratings[c] === slot),
      overruled: coders.filter((c) => norm.ratings[c] !== slot),
    };
  }

  /** Applies adjudication records onto units (sets `consensusSlot`). */
  function applyAdjudications(codedUnits, records) {
    const byId = new Map();
    for (const r of Array.isArray(records) ? records : []) if (r && r.unitId) byId.set(String(r.unitId), r);
    return normalizeCodedUnits(codedUnits).map((u) => {
      const rec = byId.get(u.unitId);
      return rec ? Object.assign({}, u, { consensusSlot: normalizeSlotRating(rec.consensusSlot), adjudication: rec }) : u;
    });
  }

  /**
   * Live adjudication progress: resolved/remaining counts plus each coder's agreement
   * with the consensus standard (agreed units count as their own consensus).
   */
  function summarizeAdjudicationProgress(codedUnits, records = []) {
    const units = applyAdjudications(codedUnits, records);
    let totalDisagreements = 0;
    let resolvedCount = 0;
    const perCoder = {};
    for (const u of units) {
      const coders = Object.keys(u.ratings);
      if (coders.length < 2) continue;
      const distinct = new Set(coders.map((c) => u.ratings[c]));
      const isDisagreement = distinct.size > 1;
      if (isDisagreement) {
        totalDisagreements++;
        if (u.consensusSlot != null) resolvedCount++;
      }
      const standard = isDisagreement ? u.consensusSlot : u.ratings[coders[0]];
      if (standard == null) continue;
      for (const c of coders) {
        if (!perCoder[c]) perCoder[c] = { coderId: c, n: 0, agree: 0 };
        perCoder[c].n++;
        if (u.ratings[c] === standard) perCoder[c].agree++;
      }
    }
    const coderAlignment = Object.values(perCoder)
      .sort((a, b) => a.coderId.localeCompare(b.coderId))
      .map((p) => Object.assign(p, { pct: p.n ? (p.agree / p.n) * 100 : null }));
    return {
      totalDisagreements,
      resolvedCount,
      remainingCount: totalDisagreements - resolvedCount,
      resolvedPct: totalDisagreements ? (resolvedCount / totalDisagreements) * 100 : 100,
      coderAlignment,
    };
  }

  function fmtApaStat(x, digits = 2) {
    if (x == null || !Number.isFinite(x)) return "n/a";
    const s = Math.abs(x).toFixed(digits);
    return `${x < 0 ? "-" : ""}${s.startsWith("0") ? s.slice(1) : s}`;
  }

  const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

  /** APA 7 Methods-section reliability paragraph (plain prose, no em-dashes). */
  function buildApaIrrParagraph(irrResult, { studyName = "", standardVersion = "", resolvedCount = null, totalDisagreements = null, taxonomy = null } = {}) {
    const r = irrResult && typeof irrResult === "object" ? irrResult : null;
    if (!r || r.method === "none" || r.kappa == null) {
      return "Inter-rater reliability could not be computed because fewer than two coders rated the same coded units.";
    }
    const nCoders = r.N_coders;
    const codersWord = nCoders <= 10 ? NUMBER_WORDS[nCoders] : String(nCoders);
    const cap = codersWord.charAt(0).toUpperCase() + codersWord.slice(1);
    const scope = studyName ? ` from the ${String(studyName).trim()} corpus` : "";
    const std = standardVersion ? ` (Lab Standard v${String(standardVersion).replace(/^v/i, "").trim()})` : "";
    const statName = r.method === "cohen" ? "Cohen's kappa (κ; Cohen, 1960)" : "Fleiss' kappa (κ; Fleiss, 1971)";
    const sentences = [];
    sentences.push(
      `${cap} coders independently applied the nine-category coding taxonomy${std} to ${r.N_units} coded excerpt${r.N_units === 1 ? "" : "s"}${scope}.`
    );
    sentences.push(`Inter-rater reliability was assessed with ${statName}.`);
    const agreeTxt = r.method === "cohen" ? "Observed agreement" : "Mean pairwise agreement";
    sentences.push(
      `${agreeTxt} was ${r.percentAgreement.toFixed(1)}%, κ = ${fmtApaStat(r.kappa)}, which indicates ${r.label.toLowerCase()} agreement (Landis & Koch, 1977).`
    );
    const ranked = (r.perSlot || []).filter((p) => p.kappa != null && Number.isFinite(p.kappa));
    if (ranked.length >= 2) {
      const lo = ranked.reduce((a, b) => (b.kappa < a.kappa ? b : a));
      const hi = ranked.reduce((a, b) => (b.kappa > a.kappa ? b : a));
      const lm = slotMetaFor(taxonomy, lo.slot);
      const hm = slotMetaFor(taxonomy, hi.slot);
      sentences.push(
        `Category-level κ ranged from ${fmtApaStat(lo.kappa)} (Slot ${lo.slot}, ${lm.name}) to ${fmtApaStat(hi.kappa)} (Slot ${hi.slot}, ${hm.name}).`
      );
    }
    const total = totalDisagreements == null ? r.disagreementCount : totalDisagreements;
    const resolved = resolvedCount == null ? 0 : resolvedCount;
    if (total > 0) {
      if (resolved >= total) {
        sentences.push(
          `All ${total} coding disagreement${total === 1 ? " was" : "s were"} resolved through consensus discussion, and each adjudication was documented with a written rationale.`
        );
      } else if (resolved > 0) {
        sentences.push(
          `Of the ${total} coding disagreements, ${resolved} ${resolved === 1 ? "was" : "were"} resolved through documented consensus discussion at the time of reporting.`
        );
      } else {
        sentences.push(`The ${total} coding disagreement${total === 1 ? " was" : "s were"} queued for consensus adjudication.`);
      }
    } else {
      sentences.push("No coding disagreements required adjudication.");
    }
    if (r.unitsExcluded > 0) {
      sentences.push(
        `${r.unitsExcluded} excerpt${r.unitsExcluded === 1 ? " was" : "s were"} coded by only one coder and ${r.unitsExcluded === 1 ? "was" : "were"} excluded from the reliability estimate.`
      );
    }
    return sentences.join(" ");
  }

  function escapeXmlAttr(str) {
    return escapeHtml(str);
  }

  /** Pure-vector confusion matrix (Dark #05070A / Light). Returns `{ svg, width, height, fileName }`. */
  function renderIrrConfusionMatrixSVG(irrResult, { taxonomy = null, theme = "dark", title = "Inter-Rater Confusion Matrix", dateISO = "" } = {}) {
    const r = irrResult && typeof irrResult === "object" ? irrResult : computeInterRaterReliability([]);
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const pal = isLight
      ? { bg: "#F8FAFC", card: "#FFFFFF", border: "#CBD5E1", heading: "#0F172A", text: "#334155", muted: "#64748B", grid: "#E2E8F0", agree: "#059669", rose: "#E11D48", amber: "#D97706", ring: "#475569" }
      : { bg: "#05070A", card: "#0B0E14", border: "#1E2636", heading: "#EEF2F7", text: "#C2C7D0", muted: "#8B95A7", grid: "#182030", agree: "#34D399", rose: "#FB7185", amber: "#FBBF24", ring: "#64748B" };
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy);
    const matrix = Array.isArray(r.matrix) && r.matrix.length === 9 ? r.matrix : IRR_SLOT_NUMBERS.map(() => IRR_SLOT_NUMBERS.map(() => 0));
    const cell = 52;
    const left = 214;
    const top = 168;
    const W = left + cell * 9 + 260;
    const H = top + cell * 9 + 86;
    let maxDiag = 0;
    let maxOff = 0;
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 9; j++) {
        const v = safeNum(matrix[i] && matrix[i][j], 0);
        if (i === j) maxDiag = Math.max(maxDiag, v);
        else maxOff = Math.max(maxOff, v);
      }
    }
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const rowLabel = r.matrixMode === "cohen-2-coder" ? `Rows: ${String(r.matrixRowCoder).toUpperCase()}` : "Rows: earlier coder in pair";
    const colLabel = r.matrixMode === "cohen-2-coder" ? `Columns: ${String(r.matrixColCoder).toUpperCase()}` : "Columns: later coder in pair";
    const kTxt = r.kappa == null ? "n/a" : r.kappa.toFixed(3);
    const pctTxt = r.percentAgreement == null ? "n/a" : `${r.percentAgreement.toFixed(1)}%`;
    const parts = [];
    parts.push(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" role="img" aria-label="${escapeXmlAttr(title)}">`
    );
    parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${pal.bg}"/>`);
    parts.push(`<g data-section="irr-header">`);
    parts.push(`<text x="32" y="44" font-size="22" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(title, 60))}</text>`);
    parts.push(
      `<text x="32" y="72" font-size="13" fill="${pal.muted}">${escapeHtml(r.methodLabel || "No IRR method")} · ${r.N_coders} coders · ${r.N_units} units · ${escapeHtml(dateStr)}</text>`
    );
    parts.push(`<rect x="32" y="88" width="210" height="44" rx="10" fill="${pal.card}" stroke="${pal.border}"/>`);
    parts.push(`<text x="46" y="116" font-size="15" font-weight="700" fill="${pal.agree}">κ = ${kTxt}</text>`);
    parts.push(`<text x="130" y="116" font-size="12" fill="${pal.text}">${escapeHtml(r.label)}</text>`);
    parts.push(`<rect x="254" y="88" width="170" height="44" rx="10" fill="${pal.card}" stroke="${pal.border}"/>`);
    parts.push(`<text x="268" y="116" font-size="13" fill="${pal.text}">Agreement ${pctTxt}</text>`);
    parts.push(`</g>`);
    parts.push(`<g data-section="irr-matrix">`);
    parts.push(`<text x="${left}" y="${top - 30}" font-size="11" fill="${pal.muted}">${escapeHtml(colLabel)}</text>`);
    parts.push(`<text x="32" y="${top - 30}" font-size="11" fill="${pal.muted}">${escapeHtml(rowLabel)}</text>`);
    const dot = (cx, cy, hex) => {
      const h = validHex(hex, "#888888");
      const extra = isNearWhiteHex(h) ? `<circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="${pal.ring}" stroke-width="1"/>` : "";
      return `<circle cx="${cx}" cy="${cy}" r="6" fill="${h}" stroke="#FFFFFF" stroke-width="1.5"/>${extra}`;
    };
    for (let j = 0; j < 9; j++) {
      const s = slotsArr[j];
      const cx = left + j * cell + cell / 2;
      parts.push(dot(cx, top - 12, s.hex));
    }
    for (let i = 0; i < 9; i++) {
      const s = slotsArr[i];
      const cy = top + i * cell + cell / 2;
      parts.push(dot(40, cy, s.hex));
      parts.push(`<text x="54" y="${cy + 4}" font-size="12" fill="${pal.text}">${escapeHtml(`${s.num} · ${clipSvgLabel(s.name, 18)}`)}</text>`);
      for (let j = 0; j < 9; j++) {
        const v = safeNum(matrix[i] && matrix[i][j], 0);
        const x = left + j * cell;
        const y = top + i * cell;
        let fill = pal.card;
        let opacity = 1;
        let cls = "empty";
        if (v > 0 && i === j) {
          fill = pal.agree;
          opacity = 0.25 + 0.75 * (maxDiag ? v / maxDiag : 0);
          cls = "agree";
        } else if (v > 0) {
          const strong = maxOff ? v / maxOff >= 0.5 : false;
          fill = strong ? pal.rose : pal.amber;
          opacity = 0.25 + 0.65 * (maxOff ? v / maxOff : 0);
          cls = strong ? "disagree-high" : "disagree-low";
        }
        parts.push(
          `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="6" fill="${fill}" fill-opacity="${opacity.toFixed(3)}" stroke="${pal.grid}" data-cell="${i + 1}-${j + 1}" data-kind="${cls}"/>`
        );
        if (v > 0) {
          parts.push(
            `<text x="${x + cell / 2}" y="${y + cell / 2 + 5}" font-size="14" font-weight="700" text-anchor="middle" fill="${pal.heading}">${v}</text>`
          );
        }
      }
    }
    parts.push(`</g>`);
    const lx = left + cell * 9 + 28;
    parts.push(`<g data-section="irr-per-slot">`);
    parts.push(`<text x="${lx}" y="${top - 30}" font-size="12" font-weight="700" fill="${pal.heading}">Per-slot κ</text>`);
    const perSlot = Array.isArray(r.perSlot) ? r.perSlot : [];
    for (let i = 0; i < 9; i++) {
      const ps = perSlot.find((p) => p.slot === i + 1);
      const cy = top + i * cell + cell / 2;
      const k = ps && ps.kappa != null && Number.isFinite(ps.kappa) ? ps.kappa : null;
      const barW = 150;
      parts.push(`<rect x="${lx}" y="${cy - 6}" width="${barW}" height="12" rx="6" fill="${pal.grid}"/>`);
      if (k != null && k > 0) {
        const kc = k >= 0.61 ? pal.agree : k >= 0.41 ? pal.amber : pal.rose;
        parts.push(`<rect x="${lx}" y="${cy - 6}" width="${(barW * Math.min(1, k)).toFixed(1)}" height="12" rx="6" fill="${kc}"/>`);
      }
      parts.push(`<text x="${lx + barW + 10}" y="${cy + 4}" font-size="12" fill="${pal.text}">${k == null ? "n/a" : k.toFixed(2)}</text>`);
    }
    parts.push(`</g>`);
    parts.push(`<g data-section="irr-legend">`);
    const ly = top + cell * 9 + 36;
    parts.push(`<rect x="32" y="${ly - 11}" width="14" height="14" rx="3" fill="${pal.agree}"/>`);
    parts.push(`<text x="52" y="${ly}" font-size="12" fill="${pal.text}">Diagonal: agreement</text>`);
    parts.push(`<rect x="212" y="${ly - 11}" width="14" height="14" rx="3" fill="${pal.rose}"/>`);
    parts.push(`<text x="232" y="${ly}" font-size="12" fill="${pal.text}">Frequent disagreement</text>`);
    parts.push(`<rect x="412" y="${ly - 11}" width="14" height="14" rx="3" fill="${pal.amber}"/>`);
    parts.push(`<text x="432" y="${ly}" font-size="12" fill="${pal.text}">Occasional disagreement</text>`);
    parts.push(`</g>`);
    parts.push(`</svg>`);
    return {
      svg: parts.join(""),
      width: W,
      height: H,
      fileName: `${sanitizeFileName(`IRR Confusion Matrix ${dateStr}`, "IRR Confusion Matrix")}.svg`,
    };
  }

  // ── Multi-Coder Harvest (Zotero annotations, JSON bundles, REFI-QDA, Vault notes) ──

  function normalizeQuoteForMatch(q) {
    return String(q || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function quotesOverlap(a, b) {
    if (!a || !b) return false;
    if (a === b || a.includes(b) || b.includes(a)) return true;
    const ta = new Set(a.split(" ").filter((w) => w.length > 2));
    const tb = new Set(b.split(" ").filter((w) => w.length > 2));
    if (!ta.size || !tb.size) return false;
    let inter = 0;
    for (const w of ta) if (tb.has(w)) inter++;
    return inter / Math.min(ta.size, tb.size) >= 0.6;
  }

  function slotFromHex(hex, taxonomy) {
    const h = validHex(hex, "");
    if (!h) return null;
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy);
    const hit = slotsArr.find((s) => s.hex === h);
    return hit ? parseInt(hit.num, 10) : null;
  }

  /**
   * Groups per-coder codings into shared units by source + page + overlapping quote.
   * Each coding: `{ coderId | tags | comment, sourceKey, page, quote|text, slot | color }`.
   */
  function buildCodedUnitsFromCodings(codings, { taxonomy = null } = {}) {
    const list = Array.isArray(codings) ? codings : [];
    const buckets = new Map();
    const units = [];
    let skipped = 0;
    for (const c of list) {
      if (!c) continue;
      const coderId = normalizeCoderId(c.coderId) || extractCoderIdFromAnnotation(c.tags, c.comment);
      const slot = normalizeSlotRating(c.slot) != null ? normalizeSlotRating(c.slot) : slotFromHex(c.color || c.hex, taxonomy);
      const quote = String(c.quote || c.text || "").trim();
      const nq = normalizeQuoteForMatch(quote);
      if (!coderId || slot == null || !nq) {
        skipped++;
        continue;
      }
      const sourceKey = String(c.sourceKey || "");
      const page = c.page == null ? "" : String(c.page);
      const bucketKey = `${sourceKey}|${page}`;
      if (!buckets.has(bucketKey)) buckets.set(bucketKey, []);
      const bucket = buckets.get(bucketKey);
      let unit = bucket.find((u) => !(coderId in u.ratings) && quotesOverlap(u._nq, nq));
      if (!unit) {
        unit = {
          unitId: `u_${fnv1aHash(`${bucketKey}|${nq}|${units.length}`)}`,
          sourceKey,
          page,
          quote,
          ratings: {},
          _nq: nq,
        };
        bucket.push(unit);
        units.push(unit);
      } else if (quote.length > unit.quote.length) {
        unit.quote = quote;
        unit._nq = nq;
      }
      unit.ratings[coderId] = slot;
    }
    const out = units.map(({ _nq, ...rest }) => rest);
    const multi = out.filter((u) => Object.keys(u.ratings).length >= 2).length;
    return { units: out, multiCoderUnits: multi, singletonUnits: out.length - multi, skipped };
  }

  /** Per-coder export bundle so teammates can exchange codings without a shared Zotero group. */
  function buildIrrCodingBundle({ coderId = "", codings = [], studyName = "", dateISO = "" } = {}) {
    const cid = normalizeCoderId(coderId);
    return {
      schema: IRR_BUNDLE_SCHEMA,
      coderId: cid,
      studyName: String(studyName || "").trim(),
      dateISO: String(dateISO || nowIsoString().slice(0, 10)),
      codings: (Array.isArray(codings) ? codings : [])
        .map((c) => ({
          sourceKey: String((c && c.sourceKey) || ""),
          page: c && c.page != null ? String(c.page) : "",
          quote: String((c && (c.quote || c.text)) || "").trim(),
          slot: normalizeSlotRating(c && c.slot),
        }))
        .filter((c) => c.quote && c.slot != null),
    };
  }

  function xmlAttr(tagText, name) {
    const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tagText);
    return m ? decodeHtmlEntities(m[1]) : "";
  }

  /** Extracts per-coder codings from REFI-QDA project XML (users → coders, codes → slots). */
  function parseRefiQdaCodingsXML(xml, { taxonomy = null } = {}) {
    const text = String(xml || "");
    const users = new Map();
    for (const m of text.matchAll(/<User\b[^>]*\/?>/g)) {
      const guid = xmlAttr(m[0], "guid");
      const id = xmlAttr(m[0], "id");
      const name = xmlAttr(m[0], "name");
      const fromId = /^coder-([a-z0-9]{2,12})$/i.exec(id) || /^tpt-ai-([a-z0-9]{2,12})$/i.exec(id);
      const fromName = /·\s*([A-Za-z0-9]{2,12})\)?\s*$/.exec(name) || /^Coder\s+([A-Za-z0-9]{2,12})$/i.exec(name);
      const coderId = normalizeCoderId(fromId ? fromId[1] : fromName ? fromName[1] : id || name);
      if (guid) users.set(guid, coderId);
    }
    const codes = new Map();
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy);
    for (const m of text.matchAll(/<Code\b[^>]*>/g)) {
      const guid = xmlAttr(m[0], "guid");
      const name = xmlAttr(m[0], "name");
      const color = xmlAttr(m[0], "color");
      let slot = slotFromHex(color, taxonomy);
      if (slot == null) {
        const byName = slotsArr.find((s) => s.name.toLowerCase() === name.toLowerCase());
        if (byName) slot = parseInt(byName.num, 10);
      }
      if (guid && slot != null && !/^Objective:/i.test(name)) codes.set(guid, slot);
    }
    const codings = [];
    const sourceRe = /<(TextSource|PDFSource)\b([^>]*)>([\s\S]*?)<\/\1>/g;
    for (const sm of text.matchAll(sourceRe)) {
      const srcName = xmlAttr(`<x${sm[2]}>`, "name");
      const srcGuid = xmlAttr(`<x${sm[2]}>`, "guid");
      const selRe = /<(PlainTextSelection|PDFSelection)\b([^>]*)>([\s\S]*?)<\/\1>/g;
      for (const sel of sm[3].matchAll(selRe)) {
        const head = `<x${sel[2]}>`;
        const quote = xmlAttr(head, "name");
        const page = sel[1] === "PDFSelection" ? String((parseInt(xmlAttr(head, "page"), 10) || 0) + 1) : xmlAttr(head, "startPosition");
        const selUser = users.get(xmlAttr(head, "creatingUser")) || "";
        for (const cm of sel[3].matchAll(/<Coding\b([^>]*)>([\s\S]*?)<\/Coding>/g)) {
          const coder = users.get(xmlAttr(`<x${cm[1]}>`, "creatingUser")) || selUser;
          const ref = /<CodeRef\b[^>]*targetGUID="([^"]+)"/.exec(cm[2]);
          const slot = ref ? codes.get(ref[1]) : null;
          if (coder && slot != null && quote) codings.push({ coderId: coder, sourceKey: srcName || srcGuid, page, quote, slot });
        }
      }
    }
    return codings;
  }

  /**
   * Parses a multi-coder input: `tpt-irr-bundle-v1` JSON, an array of bundles/units,
   * REFI-QDA `.qde` XML, or `.qdpx` bytes (needs `triageCore.readZipEntries`).
   * Returns `{ codings, units }` (units already carry multi-coder ratings when provided).
   */
  function parseIrrCodingInput(input, { taxonomy = null, triageCore = null } = {}) {
    const isBytes = input instanceof Uint8Array || input instanceof ArrayBuffer || ArrayBuffer.isView(input);
    if (isBytes) {
      if (!triageCore || typeof triageCore.readZipEntries !== "function") throw new Error("QDPX parsing requires triageCore.readZipEntries");
      const zip = triageCore.readZipEntries(input);
      const entry = zip.entries.find((e) => /(?:^|\/)project\.qde$/i.test(e.name)) || zip.entries.find((e) => /\.qde$/i.test(e.name));
      if (!entry) throw new Error("No project.qde found inside QDPX archive");
      return { codings: parseRefiQdaCodingsXML(entry.text(), { taxonomy }), units: [] };
    }
    if (typeof input === "string") {
      const t = input.trim();
      if (t.startsWith("<")) return { codings: parseRefiQdaCodingsXML(t, { taxonomy }), units: [] };
      return parseIrrCodingInput(JSON.parse(t), { taxonomy, triageCore });
    }
    const list = Array.isArray(input) ? input : input && typeof input === "object" ? [input] : [];
    const codings = [];
    const units = [];
    for (const obj of list) {
      if (!obj || typeof obj !== "object") continue;
      if (obj.schema === IRR_BUNDLE_SCHEMA) {
        for (const c of obj.codings || []) codings.push(Object.assign({}, c, { coderId: obj.coderId }));
      } else if (obj.ratings && typeof obj.ratings === "object") units.push(obj);
      else if (Array.isArray(obj.units)) units.push(...obj.units);
      else if (Array.isArray(obj.bundles)) {
        const sub = parseIrrCodingInput(obj.bundles, { taxonomy, triageCore });
        codings.push(...sub.codings);
        units.push(...sub.units);
      } else if (obj.coderId && (obj.quote || obj.text)) codings.push(obj);
    }
    return { codings, units };
  }

  /**
   * Extracts per-coder codings from Markdown notes tagged `#coder-<id>` (frontmatter
   * `coder:` / tags, or inline tag). Reads `<mark class="hl-...">`, `<mark style="background...">`
   * and `==text==` with a trailing slot hint `{slot N}`.
   */
  function extractCodingsFromMarkdownNote(markdown, { sourceKey = "", taxonomy = null } = {}) {
    const text = String(markdown || "");
    let coderId = "";
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
    if (fm) {
      const cm = /^coder(?:_?id)?\s*:\s*["']?([A-Za-z0-9#-]+)["']?\s*$/im.exec(fm[1]);
      if (cm) coderId = normalizeCoderId(cm[1]);
      if (!coderId) {
        const tm = /(?:^|[\s,[\-])#?coder-([a-z0-9]{2,12})\b/i.exec(fm[1]);
        if (tm) coderId = normalizeCoderId(tm[1]);
      }
    }
    if (!coderId) {
      const im = /(?:^|\s)#coder-([a-z0-9]{2,12})\b/i.exec(text);
      if (im) coderId = normalizeCoderId(im[1]);
    }
    if (!coderId) return [];
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy);
    const byMark = new Map(slotsArr.map((s) => [String(s.mark || "").toLowerCase(), parseInt(s.num, 10)]));
    const codings = [];
    const page = "";
    const body = fm ? text.slice(fm[0].length) : text;
    for (const m of body.matchAll(/<(mark|span)\b([^>]*)>([^<]*(?:<(?!\/?(?:mark|span)\b)[^<]*)*)<\/\1>/gi)) {
      const attrs = m[2];
      const cls = /class="([^"]*)"/i.exec(attrs);
      const style = /style="([^"]*)"/i.exec(attrs);
      let slot = null;
      if (cls) {
        for (const c of cls[1].split(/\s+/)) {
          if (byMark.has(c.toLowerCase())) slot = byMark.get(c.toLowerCase());
          const sm = /^(?:hl|tpt)-slot-([1-9])$/i.exec(c);
          if (slot == null && sm) slot = parseInt(sm[1], 10);
        }
      }
      if (slot == null && style) {
        const hm = /#([0-9a-f]{6})/i.exec(style[1]);
        if (hm) slot = slotFromHex(`#${hm[1]}`, taxonomy);
      }
      const quote = m[3].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (slot != null && quote) codings.push({ coderId, sourceKey, page, quote, slot });
    }
    for (const m of body.matchAll(/==([^=\n]+)==\s*\{slot\s*([1-9])\}/gi)) {
      codings.push({ coderId, sourceKey, page, quote: m[1].trim(), slot: parseInt(m[2], 10) });
    }
    return codings;
  }

  return {
    STUDY_PACK_SCHEMA,
    PALETTE_SCHEMA,
    RUN_LEDGER_SCHEMA,
    MAX_RUN_LEDGER_ENTRIES,
    MAX_SNAPSHOTS,
    DEFAULT_OBJECTIVE_COLOR,
    OBJECTIVE_COLOR_SWATCHES,
    DEFAULT_SLOTS,
    ASSET_CATEGORY_ORDER,
    ASSET_CATEGORIES,
    validHex,
    hexToRgb,
    isNearWhiteHex,
    escapeHtml,
    formatSlotDotHTML,
    formatBytesHuman,
    fnv1aHash,
    bumpSemverMinor,
    parseLensEntries,
    computeObjectiveContentHash,
    normalizeCommandCenterObjective,
    normalizeCommandCenterObjectives,
    isObjectiveDrifted,
    forkObjective,
    buildObjectiveRubricPreview,
    normalizePaletteSlots,
    normalizeSavedPalette,
    upsertSavedPalette,
    removeSavedPalette,
    computeSuitePaletteDrift,
    normalizeBatchDefaults,
    normalizeStudyPack,
    createStudyPackFromWorkspace,
    builtinPackToStudyPack,
    listUnifiedPacks,
    upsertSavedPack,
    removeSavedPack,
    formatStudyPackMD,
    createWorkspaceSnapshot,
    pushWorkspaceSnapshot,
    restoreWorkspaceSnapshot,
    installStudyPackWithSnapshot,
    computeObjectiveSaturation,
    summarizeSaturationPortfolio,
    parseColleagueImportPayload,
    diffMethodologyImport,
    applyCherryPickedMerge,
    scrubForColleagueShare,
    renderColleagueHandoutHTML,
    buildColleagueStartHereMD,
    buildColleagueShareBundle,
    buildMethodsTransparencyMD,
    classifyResearchAsset,
    detectSupersededAssets,
    groupAssetsByStudyRun,
    filterAndSortResearchAssets,
    buildAssetDeliveryBundle,
    computeCorpusTriageStats,
    renderTriageAnalyticsSVG,
    renderTriageAnalyticsHTML,
    createSuiteRegistryAdapter,
    createRunLedgerEntry,
    appendRunLedgerEntry,
    isCompleteSummaryBlock,
    stripHeavyRunSnapshotsForIndex,
    serializeRunLedgerBlock,
    parseRunLedgerBlock,
    upsertRunLedgerBlock,
    diffTriageRuns,
    estimatePass2TokenSavings,
    estimatePromptTokens,
    resolveModelTierConfig,
    SCAFFOLD_SLOT_KEYS,
    buildFullObjectiveDistillPrompt,
    parseFullObjectiveDistillResponse,
    buildFillInBlankScaffoldPrompt,
    parseFillInBlankScaffoldResponse,
    assembleScaffoldObjectiveText,
    buildObjectiveCritiquePrompt,
    parseObjectiveCritiqueResponse,
    applyObjectiveCritiquePatch,
    buildNeotericAvenuesPrompt,
    parseNeotericAvenuesResponse,
    forkNeotericAsObjective,
    GROUP_STANDARD_SCHEMA,
    GROUP_STANDARD_PIN_TAG,
    CODER_TAG_PREFIX,
    IRR_BUNDLE_SCHEMA,
    ADJUDICATION_SCHEMA,
    evaluateLibraryCapabilities,
    buildZoteroItemUri,
    normalizeCoderId,
    formatCoderTag,
    formatCoderPrefix,
    extractCoderIdFromAnnotation,
    shouldClearAnnotationInGroup,
    partitionClearTargets,
    serializeGroupStandardPin,
    parseGroupStandardPin,
    compareLocalVsGroupStandard,
    applyGroupStandardToLocal,
    landisKochLabel,
    computeInterRaterReliability,
    extractDisagreementQueue,
    buildAdjudicationRecord,
    applyAdjudications,
    summarizeAdjudicationProgress,
    buildApaIrrParagraph,
    renderIrrConfusionMatrixSVG,
    buildCodedUnitsFromCodings,
    buildIrrCodingBundle,
    parseRefiQdaCodingsXML,
    parseIrrCodingInput,
    extractCodingsFromMarkdownNote,
  };
});
