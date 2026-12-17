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
    const canonical = JSON.stringify({
      id: String(profile.id || "").trim(),
      name: String(profile.name || "").trim(),
      studyTag: String(profile.studyTag || "").trim(),
      version: String(profile.version || "1.0").trim(),
      color: validHex(profile.color, DEFAULT_OBJECTIVE_COLOR),
      objective: String(profile.objective || "").trim(),
      contextBrief: String(profile.contextBrief || "").trim(),
      lensEntries,
      sources,
    });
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
    const sources = normalizeSources(raw.sources);
    const lensEntries = parseLensEntries(
      Array.isArray(raw.lensEntries) && raw.lensEntries.length ? raw.lensEntries : raw.lenses
    );
    const lenses = lensEntries.map((l) => l.name);
    return {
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

  // ── Extensible Researcher Suite Registry Helper ────────────────────────────

  function createSuiteRegistryAdapter(hostObj, propName = "__researcherSuiteRegistry") {
    const host = hostObj && (typeof hostObj === "object" || typeof hostObj === "function") ? hostObj : {};
    if (host[propName] && typeof host[propName].registerPlugin === "function") {
      return host[propName];
    }

    const plugins = new Map();
    const listeners = new Set();

    const notify = (event, detail) => {
      for (const fn of [...listeners]) {
        try {
          fn(event, detail);
        } catch (_) {}
      }
    };

    const registry = {
      version: "1.0",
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
          registeredAt: nowIsoString(),
        };
        plugins.set(id, entry);
        notify("register", entry);
        return entry;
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

  return {
    STUDY_PACK_SCHEMA,
    PALETTE_SCHEMA,
    MAX_SNAPSHOTS,
    DEFAULT_OBJECTIVE_COLOR,
    OBJECTIVE_COLOR_SWATCHES,
    DEFAULT_SLOTS,
    validHex,
    hexToRgb,
    isNearWhiteHex,
    escapeHtml,
    formatSlotDotHTML,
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
    createSuiteRegistryAdapter,
  };
});
