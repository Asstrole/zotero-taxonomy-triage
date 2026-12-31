/* Aporia Atelier Command Center shared core (MIT).
 * Pure UMD/IIFE JS — zero DOM, Node, or network dependencies.
 * Byte-portable across Obsidian (Desktop & Mobile) and Zotero 7+.
 */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.ResearcherCommandCenterCore = api;
})(function () {
  "use strict";

  const _AA_FM_FALLBACK_DEFAULTS = {
    citekey: ["citekey", "citationKey", "citation-key", "citation_key", "aporia_citekey"],
    zoteroKey: ["zotero-key", "zotero_key", "aporia_zotero_key"],
    readingTier: ["reading_tier", "aporia_reading_tier", "tpt_reading_tier"],
    thesis: ["thesis", "aporia_thesis", "tpt_thesis"],
    methods: ["methods", "aporia_methods", "tpt_methods"],
    findingsCount: ["findings_count", "aporia_findings_count", "tpt_findings_count"],
    verifiedCount: ["verified_count", "aporia_verified_count", "tpt_verified_count"],
    slotsUsed: ["slots_used", "aporia_slots_used", "tpt_slots_used", "tpt_slots_covered"],
    lensAlignment: ["lens_alignment", "aporia_lens_alignment", "tpt_lens_alignment"],
    openGaps: ["open_gaps", "aporia_open_gaps", "tpt_open_gaps", "tct_open_gaps"],
    visualBook: ["visual_book", "aporia_visual_book", "tpt_visual_book"],
    slideDeck: ["slide_deck", "aporia_slide_deck", "tpt_slide_deck"],
    cluster: ["cluster", "aporia_cluster", "tct_cluster"],
    studyDesign: ["study_design", "aporia_study_design", "tct_design"],
    sampleN: ["sample_n", "aporia_sample_n", "tct_sample_n"],
    maverick: ["maverick", "aporia_maverick", "tct_maverick"],
    stance: ["stance", "aporia_stance", "tct_stance"],
    auditStatus: ["audit_status", "aporia_audit_status", "tct_audit", "tpt_audit_health", "audit_health"],
    auditScore: ["audit_score", "aporia_audit_score", "tct_audit_score"],
    auditDate: ["audit_date", "aporia_audit_date", "tct_audit_date"],
  };

  function _aaResolveFmKey(fieldId, overrideMap) {
    const g = typeof globalThis !== "undefined" ? globalThis : null;
    if (g && g.AporiaPipelineGuideCore && typeof g.AporiaPipelineGuideCore.resolveFrontmatterKey === "function") {
      return g.AporiaPipelineGuideCore.resolveFrontmatterKey(fieldId, overrideMap);
    }
    const mapSrc = overrideMap || (g && g.__aporiaFrontmatterPropertyMap);
    const keysObj = mapSrc && typeof mapSrc === "object" ? (mapSrc.keys && typeof mapSrc.keys === "object" ? mapSrc.keys : mapSrc) : null;
    if (keysObj && typeof keysObj[fieldId] === "string" && keysObj[fieldId].trim()) {
      return keysObj[fieldId].trim();
    }
    const list = _AA_FM_FALLBACK_DEFAULTS[fieldId];
    return (list && list[0]) || fieldId;
  }

  function _aaListFmKeys(fieldId, overrideMap) {
    const g = typeof globalThis !== "undefined" ? globalThis : null;
    if (g && g.AporiaPipelineGuideCore && typeof g.AporiaPipelineGuideCore.listFrontmatterCandidateKeys === "function") {
      return g.AporiaPipelineGuideCore.listFrontmatterCandidateKeys(fieldId, overrideMap);
    }
    const active = _aaResolveFmKey(fieldId, overrideMap);
    const base = _AA_FM_FALLBACK_DEFAULTS[fieldId] || [fieldId];
    const out = [active];
    for (let i = 0; i < base.length; i++) {
      if (out.indexOf(base[i]) === -1) out.push(base[i]);
    }
    return out;
  }

  function _aaReadFm(fmObj, fieldId, overrideMap) {
    if (!fmObj || typeof fmObj !== "object") return undefined;
    const cands = _aaListFmKeys(fieldId, overrideMap);
    for (let i = 0; i < cands.length; i++) {
      const k = cands[i];
      if (Object.prototype.hasOwnProperty.call(fmObj, k)) {
        const v = fmObj[k];
        if (v !== undefined && v !== null && v !== "") return v;
      }
    }
    return undefined;
  }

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

  let _ccSvgUid = 0;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeXml(str) {
    return String(str == null ? "" : str)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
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
    const linkedFolder = String(raw.linkedFolder || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
    const linkedCollection = String(raw.linkedCollection || "").trim();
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
    if (linkedFolder) out.linkedFolder = linkedFolder;
    if (linkedCollection) out.linkedCollection = linkedCollection;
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
    const snapId = id || `snap_${stamp.replace(/[^0-9]/g, "").slice(0, 14)}_${fnv1aHash(stamp + cleanReason + String(label || "") + objectives.length).slice(0, 6)}`;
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

  function deleteWorkspaceSnapshot(snapshots, snapshotId) {
    const list = Array.isArray(snapshots) ? snapshots.filter((s) => s && typeof s === "object" && s.id) : [];
    const targetId = String(snapshotId || "");
    const found = targetId ? list.find((s) => String(s.id) === targetId) || null : null;
    const nextList = found ? list.filter((s) => String(s.id) !== targetId) : list.slice();
    return {
      snapshots: nextList,
      removed: found ? cloneDeep(found) : null,
    };
  }

  function restoreWorkspaceSnapshotWithSafety(currentState, snapshots, snapshotId = "", { nowISO = "" } = {}) {
    const restored = restoreWorkspaceSnapshot(snapshots, snapshotId);
    const target = restored.restoredSnapshot;
    const targetLabel = String((target && (target.label || target.id)) || "snapshot");
    const safetyOpts = {
      reason: `restore "${targetLabel}"`,
      label: `Before restore: ${targetLabel}`,
      nowISO,
    };
    const previewSafety = createWorkspaceSnapshot(currentState, safetyOpts);
    if (String(previewSafety.id) === String(target.id)) {
      safetyOpts.id = `${previewSafety.id}_safe`;
    }
    const { snapshots: nextSnapshots, snapshot: safetySnapshot } = pushWorkspaceSnapshot(
      snapshots,
      currentState,
      safetyOpts
    );
    return {
      palette: restored.palette,
      objectives: restored.objectives,
      batchDefaults: restored.batchDefaults,
      activeStudyPackId: restored.activeStudyPackId,
      restoredSnapshot: target,
      snapshots: nextSnapshots,
      safetySnapshot,
    };
  }

  function computeSnapshotRollbackDiff(currentState, targetSnapshot, { packs = [] } = {}) {
    const cur = currentState && typeof currentState === "object" ? currentState : {};
    const tgt = targetSnapshot && typeof targetSnapshot === "object" ? targetSnapshot : {};
    const curSlots = normalizePaletteSlots(cur.palette || cur.slots);
    const tgtSlots = normalizePaletteSlots(tgt.palette || tgt.slots);
    const curRawObjs = Array.isArray(cur.objectives || cur.researchProfiles) ? (cur.objectives || cur.researchProfiles) : [];
    const tgtRawObjs = Array.isArray(tgt.objectives || tgt.researchProfiles) ? (tgt.objectives || tgt.researchProfiles) : [];
    const curObjs = normalizeCommandCenterObjectives(curRawObjs);
    const tgtObjs = normalizeCommandCenterObjectives(tgtRawObjs);
    const curBatch = normalizeBatchDefaults(cur.batchDefaults);
    const tgtBatch = normalizeBatchDefaults(tgt.batchDefaults);

    const packMap = new Map();
    if (Array.isArray(packs)) {
      for (const p of packs) {
        if (p && p.id) packMap.set(String(p.id), String(p.name || p.id));
      }
    }

    const paletteSlotsChanged = [];
    for (let i = 0; i < 9; i++) {
      const c = curSlots[i];
      const t = tgtSlots[i];
      const num = String(i + 1);
      const cHex = validHex(c && c.hex, DEFAULT_SLOTS[i].hex);
      const tHex = validHex(t && t.hex, DEFAULT_SLOTS[i].hex);
      const cName = String((c && c.name) || DEFAULT_SLOTS[i].name);
      const tName = String((t && t.name) || DEFAULT_SLOTS[i].name);
      const cLabel = String((c && c.label) || "");
      const tLabel = String((t && t.label) || "");
      const cEnabled = c ? c.enabled !== false : true;
      const tEnabled = t ? t.enabled !== false : true;
      const hexChanged = cHex !== tHex;
      const nameChanged = cName !== tName;
      const labelChanged = cLabel !== tLabel;
      const enabledChanged = cEnabled !== tEnabled;
      if (hexChanged || nameChanged || labelChanged || enabledChanged) {
        paletteSlotsChanged.push({
          num,
          before: { num, hex: cHex, name: cName, label: cLabel, enabled: cEnabled },
          after: { num, hex: tHex, name: tName, label: tLabel, enabled: tEnabled },
          hexChanged,
          nameChanged,
          labelChanged,
          enabledChanged,
        });
      }
    }

    const curById = new Map();
    const curByName = new Map();
    curObjs.forEach((o, idx) => {
      const idKey = String(o.id || "");
      const rawHasId = Boolean(curRawObjs[idx] && String(curRawObjs[idx].id || "").trim());
      if (idKey) curById.set(idKey, o);
      if (!rawHasId && o.name) curByName.set(String(o.name).trim().toLowerCase(), o);
    });
    const matchedCurIds = new Set();

    const objectivesAdded = [];
    const objectivesRemoved = [];
    const objectivesChanged = [];
    const objectivesUnchanged = [];

    tgtObjs.forEach((tgtObj, idx) => {
      const idKey = String(tgtObj.id || "");
      const rawHasId = Boolean(tgtRawObjs[idx] && String(tgtRawObjs[idx].id || "").trim());
      let curObj = idKey && curById.has(idKey) ? curById.get(idKey) : null;
      if (!curObj && !rawHasId && tgtObj.name) {
        const byName = curByName.get(String(tgtObj.name).trim().toLowerCase());
        if (byName && !matchedCurIds.has(byName.id)) curObj = byName;
      }
      if (!curObj) {
        objectivesAdded.push({
          id: tgtObj.id,
          name: tgtObj.name,
          color: tgtObj.color,
          archived: Boolean(tgtObj.archived),
          enabledInBatch: tgtObj.enabledInBatch !== false,
          enabledInPreview: tgtObj.enabledInPreview !== false,
          enabledInConstellation: tgtObj.enabledInConstellation !== false,
          objective: cloneDeep(tgtObj),
        });
        return;
      }
      matchedCurIds.add(curObj.id);
      const archivedChanged = Boolean(curObj.archived) !== Boolean(tgtObj.archived);
      const armingChanged =
        Boolean(curObj.enabled) !== Boolean(tgtObj.enabled) ||
        Boolean(curObj.enabledInBatch) !== Boolean(tgtObj.enabledInBatch) ||
        Boolean(curObj.enabledInPreview) !== Boolean(tgtObj.enabledInPreview) ||
        Boolean(curObj.enabledInConstellation) !== Boolean(tgtObj.enabledInConstellation);
      const nameChanged = String(curObj.name || "") !== String(tgtObj.name || "");
      const colorChanged =
        validHex(curObj.color, DEFAULT_OBJECTIVE_COLOR) !== validHex(tgtObj.color, DEFAULT_OBJECTIVE_COLOR);
      const lensChanged = JSON.stringify(curObj.lensEntries || []) !== JSON.stringify(tgtObj.lensEntries || []);
      const contentChanged =
        computeObjectiveContentHash(curObj) !== computeObjectiveContentHash(tgtObj) ||
        String(curObj.objective || "") !== String(tgtObj.objective || "") ||
        String(curObj.contextBrief || "") !== String(tgtObj.contextBrief || "");

      const changes = [];
      if (archivedChanged) changes.push("archived");
      if (armingChanged) changes.push("arming");
      if (nameChanged) changes.push("name");
      if (colorChanged) changes.push("color");
      if (lensChanged) changes.push("lenses");
      if (contentChanged) changes.push("content");

      if (changes.length > 0) {
        objectivesChanged.push({
          id: tgtObj.id,
          nameBefore: curObj.name,
          nameAfter: tgtObj.name,
          colorBefore: curObj.color,
          colorAfter: tgtObj.color,
          archivedBefore: Boolean(curObj.archived),
          archivedAfter: Boolean(tgtObj.archived),
          armingBefore: {
            enabled: curObj.enabled !== false,
            batch: curObj.enabledInBatch !== false,
            preview: curObj.enabledInPreview !== false,
            constellation: curObj.enabledInConstellation !== false,
          },
          armingAfter: {
            enabled: tgtObj.enabled !== false,
            batch: tgtObj.enabledInBatch !== false,
            preview: tgtObj.enabledInPreview !== false,
            constellation: tgtObj.enabledInConstellation !== false,
          },
          changes,
          kind:
            (archivedChanged || armingChanged) && !(nameChanged || colorChanged || lensChanged || contentChanged)
              ? "arming"
              : "modified",
          before: cloneDeep(curObj),
          after: cloneDeep(tgtObj),
        });
      } else {
        objectivesUnchanged.push({
          id: tgtObj.id,
          name: tgtObj.name,
          color: tgtObj.color,
          archived: Boolean(tgtObj.archived),
        });
      }
    });

    for (const curObj of curObjs) {
      if (!matchedCurIds.has(curObj.id)) {
        objectivesRemoved.push({
          id: curObj.id,
          name: curObj.name,
          color: curObj.color,
          archived: Boolean(curObj.archived),
          enabledInBatch: curObj.enabledInBatch !== false,
          enabledInPreview: curObj.enabledInPreview !== false,
          enabledInConstellation: curObj.enabledInConstellation !== false,
          objective: cloneDeep(curObj),
        });
      }
    }

    const activePackBefore = String(cur.activeStudyPackId || "").trim();
    const activePackAfter = String(tgt.activeStudyPackId || "").trim();
    const packChanged = activePackBefore !== activePackAfter;
    const activePackBeforeName = packMap.get(activePackBefore) || activePackBefore || "Custom / None";
    const activePackAfterName = packMap.get(activePackAfter) || activePackAfter || "Custom / None";
    const batchDefaultsChanged = JSON.stringify(curBatch) !== JSON.stringify(tgtBatch);

    const hasAnyChange = Boolean(
      objectivesAdded.length ||
        objectivesRemoved.length ||
        objectivesChanged.length ||
        paletteSlotsChanged.length ||
        packChanged ||
        batchDefaultsChanged
    );

    let summaryLine = "No differences — current workspace matches this snapshot.";
    if (hasAnyChange) {
      const parts = [];
      if (paletteSlotsChanged.length) {
        parts.push(`${paletteSlotsChanged.length} palette slot${paletteSlotsChanged.length === 1 ? "" : "s"}`);
      }
      if (objectivesAdded.length) parts.push(`+${objectivesAdded.length} obj added`);
      if (objectivesRemoved.length) parts.push(`${Math.abs(objectivesRemoved.length)} obj removed`);
      if (objectivesChanged.length) parts.push(`${objectivesChanged.length} obj changed`);
      if (packChanged) parts.push("pack changed");
      if (batchDefaultsChanged) parts.push("batch defaults changed");
      summaryLine = parts.join(" · ");
    }

    return {
      objectivesAdded,
      objectivesRemoved,
      objectivesChanged,
      objectivesUnchanged,
      paletteSlotsChanged,
      activePackBefore,
      activePackAfter,
      activePackBeforeName,
      activePackAfterName,
      packChanged,
      batchDefaultsChanged,
      hasAnyChange,
      summaryLine,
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

  /**
   * Cleanly deactivates or uninstalls an active Study Pack (or its palette / objectives slice),
   * automatically snapshotting the current state so deactivation is itself 1-click undoable.
   */
  function deactivateStudyPackWithSnapshot(currentState, pack, { scope = "full", snapshots = [], nowISO = "" } = {}) {
    const normPack = normalizeStudyPack(pack);
    if (!normPack) throw new Error("Invalid study pack to deactivate");
    const curPalette = normalizePaletteSlots(currentState && (currentState.palette || currentState.slots));
    const curObjectives = normalizeCommandCenterObjectives(
      currentState && (currentState.objectives || currentState.researchProfiles)
    );
    const curBatch = normalizeBatchDefaults(currentState && currentState.batchDefaults);
    const curActivePackId = String((currentState && currentState.activeStudyPackId) || "");

    const { snapshots: nextSnapshots, snapshot } = pushWorkspaceSnapshot(
      snapshots,
      {
        palette: curPalette,
        objectives: curObjectives,
        batchDefaults: curBatch,
        activeStudyPackId: curActivePackId,
      },
      {
        reason: `deactivate "${normPack.name}" (${scope})`,
        nowISO,
      }
    );

    const priorSnap = (Array.isArray(snapshots) ? snapshots : []).find(
      (s) => s && typeof s.label === "string" && s.label.toLowerCase().includes(`install "${normPack.name.toLowerCase()}"`)
    );

    let nextPalette = curPalette;
    if (scope === "full" || scope === "palette") {
      if (priorSnap && Array.isArray(priorSnap.palette) && priorSnap.palette.length) {
        nextPalette = normalizePaletteSlots(priorSnap.palette);
      } else {
        nextPalette = DEFAULT_SLOTS.map((d) => Object.assign({ enabled: true }, d));
      }
    }

    let nextObjectives = curObjectives;
    if (scope === "full" || scope === "objectives") {
      const packObjIds = new Set((normPack.objectives || []).map((o) => String(o.id)));
      const remaining = curObjectives.map((o) => {
        if (!packObjIds.has(String(o.id))) return o;
        return Object.assign({}, o, {
          archived: true,
          enabled: false,
          enabledInBatch: false,
          enabledInPreview: false,
          enabledInConstellation: false,
          updatedAt: nowIsoString(nowISO),
        });
      });
      const hasAnyActive = remaining.some((o) => !o.archived);
      if (!hasAnyActive && scope === "full" && priorSnap && Array.isArray(priorSnap.objectives)) {
        const priorActive = normalizeCommandCenterObjectives(priorSnap.objectives).filter((o) => !o.archived);
        if (priorActive.length > 0) {
          const priorIds = new Set(priorActive.map((o) => String(o.id)));
          const extraArchived = remaining.filter((o) => !priorIds.has(String(o.id)));
          nextObjectives = [...priorActive, ...extraArchived];
        } else {
          nextObjectives = remaining;
        }
      } else {
        nextObjectives = remaining;
      }
    }

    const nextBatch =
      scope === "full" && priorSnap && priorSnap.batchDefaults
        ? normalizeBatchDefaults(priorSnap.batchDefaults)
        : curBatch;

    const nextActivePackId =
      scope === "full" || curActivePackId === normPack.id
        ? scope === "full" && priorSnap
          ? String(priorSnap.activeStudyPackId || "")
          : ""
        : curActivePackId;

    return {
      state: {
        palette: nextPalette,
        objectives: nextObjectives,
        batchDefaults: nextBatch,
        activeStudyPackId: nextActivePackId,
      },
      snapshots: nextSnapshots,
      snapshot,
      deactivatedPack: normPack,
      scope,
      restoredFromPriorSnapshot: Boolean(priorSnap),
    };
  }

  /**
   * Re-indexes a 9-slot palette cleanly so slot numbers stay contiguous "1".."9"
   * while preserving each slot's hex, name, label, and enabled/parked flag.
   */
  function reindexPaletteSlots(list) {
    const base = Array.isArray(list) ? list.slice(0, 9) : [];
    while (base.length < 9) {
      const def = DEFAULT_SLOTS[base.length];
      base.push(Object.assign({ enabled: true }, def));
    }
    return base.map((s, idx) => {
      const num = String(idx + 1);
      const def = DEFAULT_SLOTS[idx];
      return {
        num,
        hex: validHex(s && s.hex, def.hex),
        name: String((s && s.name) || def.name).trim() || def.name,
        label: String(s && s.label !== undefined ? s.label : def.label).trim(),
        mark: `hl-slot-${num}`,
        enabled: s ? s.enabled !== false : true,
      };
    });
  }

  function setPaletteSlotEnabled(slots, slotNum, enabled) {
    const norm = normalizePaletteSlots(slots);
    const targetNum = String(slotNum || "").trim();
    const activeCount = norm.filter((s) => s.enabled !== false).length;
    if (!enabled && activeCount <= 1) {
      const target = norm.find((s) => s.num === targetNum);
      if (target && target.enabled !== false) {
        return { slots: norm, changed: false, reason: "At least 1 active swatch must remain in the codebook." };
      }
    }
    let changed = false;
    const next = norm.map((s) => {
      if (s.num !== targetNum) return Object.assign({}, s);
      const nextEnabled = Boolean(enabled);
      if (s.enabled !== nextEnabled) changed = true;
      return Object.assign({}, s, { enabled: nextEnabled });
    });
    return { slots: next, changed, reason: "" };
  }

  function reorderPaletteSlots(slots, fromNum, toNum, { forceEnable = false } = {}) {
    const norm = normalizePaletteSlots(slots).map((s) => Object.assign({}, s));
    const fromIdx = norm.findIndex((s) => s.num === String(fromNum || "").trim());
    if (fromIdx < 0) return { slots: norm, changed: false };
    const [moved] = norm.splice(fromIdx, 1);
    if (forceEnable) moved.enabled = true;
    let toIdx = norm.findIndex((s) => s.num === String(toNum || "").trim());
    if (toIdx < 0) toIdx = norm.length;
    norm.splice(toIdx, 0, moved);
    return { slots: reindexPaletteSlots(norm), changed: true };
  }

  function updatePaletteSlotFields(slots, slotNum, patch = {}) {
    const norm = normalizePaletteSlots(slots);
    const targetNum = String(slotNum || "").trim();
    let changed = false;
    const next = norm.map((s) => {
      if (s.num !== targetNum) return Object.assign({}, s);
      const out = Object.assign({}, s);
      if (patch.hex !== undefined) {
        const cleanHex = validHex(patch.hex, out.hex);
        if (cleanHex !== out.hex) { out.hex = cleanHex; changed = true; }
      }
      if (patch.name !== undefined) {
        const cleanName = String(patch.name || "").trim() || out.name;
        if (cleanName !== out.name) { out.name = cleanName; changed = true; }
      }
      if (patch.label !== undefined) {
        const cleanLabel = String(patch.label || "").trim();
        if (cleanLabel !== out.label) { out.label = cleanLabel; changed = true; }
      }
      if (patch.enabled !== undefined) {
        const nextEn = Boolean(patch.enabled);
        if (nextEn !== out.enabled) { out.enabled = nextEn; changed = true; }
      }
      return out;
    });
    return { slots: next, changed };
  }

  // ── Command Center V2.1 Bespoke Bento Page Headers & Visual Tab Guides ─────

  const COMMAND_CENTER_TAB_ORDER = [
    "cockpit",
    "palettes",
    "objectives",
    "packs",
    "assets",
    "notebooklm",
    "analytics",
    "chronicle",
  ];

  const COMMAND_CENTER_TAB_GUIDES = {
    chronicle: {
      id: "chronicle",
      title: "Study Chronicle & Run Library",
      kicker: "L0 → L5 RUNNING STUDY LEDGER",
      accent: "#818cf8",
      summary: "Inspect end-to-end L0–L5 stage results, 🟢/🟠/⚫ project status lights, Sentinel cohort staleness alerts, pinnable run history, surgical Overall & Single-Level Markdown saves, 1-click /06_Study_Chronicle/ Share Kit staging, and safe Read-Only Inspect vs. Make-Active switching.",
      guideHeadline: "Cohesive L0 → L5 Study Reporting, Share Kit Staging & Safe Activation",
      guideCards: [
        { title: "Overall, Slices & Share Kit", svgSummary: "Surgical .md saves + /06_Study_Chronicle/ kit", desc: "Save the whole L0–L5 Study Chronicle (preserving manual prose outside sync zones), export single-stage slices (Study L0.md … L5.md), or click 🎁 + Share Kit." },
        { title: "Inspect Mode vs. Make Active", svgSummary: "Safe Read-Only Inspect + 1-click Rollback", desc: "Vault and disk (.md/.zip) Chronicles open in Read-Only Inspect Mode by default so reviewing a colleague study never alters your workspace until you click Make Active." },
        { title: "Traffic Lights & Sentinel Watch", svgSummary: "🟢 Fresh · 🟠 Ripple/Sentinel · ⚫ Unrun", desc: "Monitor 🟢 Fresh, 🟠 Stale (upstream stage updated or Library Sentinel 6-check cohort alert), and ⚫ Unrun stages — plus toggle Cross-App Zotero ↔ Obsidian sync." },
      ],
      quickTip: "Pin milestone runs (📌) in Run History so key checkpoints never age out of the rolling 50-run buffer, or click ↩ Undo Activation to restore your prior workspace.",
    },
    objectives: {
      id: "objectives",
      title: "Research Objectives & Authoring Studio",
      kicker: "TRACK A LENS CONTROL",
      accent: "#38bdf8",
      summary: "Arm objectives across Triage Studio's resizable (X/Y armed) tray, Single Preview, and Constellation Track A — or author, scaffold, critique, and fork new lines of inquiry.",
      guideHeadline: "How Research Objectives Power the Suite",
      guideCards: [
        { title: "1-Click Channel Arming & Triage Tray", svgSummary: "Arm (X/Y armed) Batch, Preview & Track A", desc: "Toggle Batch Queue, Single Preview, and Constellation Track A pills live — synced directly with Triage Studio's resizable (X/Y armed) tray and 4-tab ? Objectives Guide." },
        { title: "Interactive AI Studio 2.0", svgSummary: "Distill notes, pin scaffolds & critique", desc: "Distill source notes into a full draft, click-cycle & pin a Fill-in-the-Blank Scaffold, run Diagnostic Critique, or fork Neoteric inversions." },
        { title: "Flexible Workspace Split", svgSummary: "Drag splitter, Stack view, or Pop Out", desc: "Drag the center splitter, collapse the left matrix drawer, switch Split/Stack layouts, or Pop Out the Studio into a spacious authoring dialog." },
      ],
      quickTip: "Click any objective's Vault .md pill to sync standalone reloadable Markdown notes; hover Saturation pills to spot uncovered lenses.",
    },
    packs: {
      id: "packs",
      title: "Methodology & Study Packs",
      kicker: "ATOMIC RESEARCH PROFILES",
      accent: "#a78bfa",
      summary: "Switch complete research setups — 9-slot color taxonomy, armed objectives, and batch defaults — in one click with automatic rollback snapshots.",
      guideHeadline: "Managing Study & Discipline Packs",
      guideCards: [
        { title: "Install or Deactivate Cleanly", svgSummary: "1-click discipline profile install/remove", desc: "Click Install Full Pack to arm an entire discipline setup, or click Uninstall / green ✓ Active pills to deactivate back to your prior state." },
        { title: "Built-In, Saved & Vault .md", svgSummary: "5 discipline presets + custom .md packs", desc: "Mix the 5 curated Academic Discipline Presets with your own custom Study Packs or colleague-shared .md files." },
        { title: "Zero-Risk Undo Snapshots", svgSummary: "Rolling pre-install workspace rollback", desc: "Every install or deactivation auto-saves a rolling workspace snapshot — use ↩ Undo Last Install anytime." },
      ],
      quickTip: "Use Diff on any pack row to cherry-pick individual colors or objectives before committing.",
    },
    palettes: {
      id: "palettes",
      title: "Taxonomy Palette Studio & Suite Sync",
      kicker: "UNIVERSAL TRUE-COLOR CODEBOOK",
      accent: "#34d399",
      summary: "Build custom or purpose-built smaller palettes, edit colors and keywords inline, drag cards to reorder, park unused swatches, and broadcast suite-wide.",
      guideHeadline: "Visual Codebook Authoring & Sync",
      guideCards: [
        { title: "Inline Click-to-Edit & Color Picker", svgSummary: "Edit swatch hex, names & keywords live", desc: "Click any card's swatch dot for a color picker, or click its Name or Keywords directly to edit in place." },
        { title: "Drag Reorder & Parked Swatches", svgSummary: "Reorder Alt+1..9 or park unused slots", desc: "Drag cards to rearrange Alt+1..9 order; click × on any card to move it to the left Parked Swatches tray, then drag it back anytime." },
        { title: "New Palette + 1-Click Broadcast", svgSummary: "Sync atomically to Note-Taker & Graph", desc: "Create custom named palettes right here, recover deletions via ↩ Undo Delete, and Broadcast atomically to Note-Taker & Constellation." },
      ],
      quickTip: "Build lean 4- or 5-color study palettes by parking unneeded colors on the left — parked colors stay safely preserved for later.",
    },
    share: {
      id: "share",
      title: "6-Bay Package Builder, Global Cart & Co-Author Diff",
      kicker: "AVIONICS L0 → L5 PAYLOAD CONSOLE · 2-COMPARTMENT [🛒] ATELIER CART",
      accent: "#f59e0b",
      summary: "Assemble 6-bay reproducibility packages (/01_Codebook/ through /06_Study_Chronicle/) via Mission Profiles, live L0–L5 Studio Harvesters, and LED Bay Rocker Switches — bidirectionally synced with the universal [🛒] Atelier Cart's 🎁 Colleague Share Kit compartment (strictly isolated from 📸 Diagnostic Snaps).",
      guideHeadline: "6-Bay Avionics Package Builder, Global [🛒] Cart Sync & Co-Author Diff",
      guideCards: [
        { title: "6-Bay Console & Live L0–L5 Harvesters", svgTitle: "6-Bay Console & Harvesters", svgSummary: "Mission Profiles + LED Bay Rockers + L0–L5", desc: "Arm Advisor Update, Co-Coder IRR, or Peer-Review Mission Profiles, toggle individual Bay 01–06 LED rockers, and harvest live L0–L5 deliverables synced 1:1 with [🛒] 🎁 Colleague Share Kit." },
        { title: "Co-Author Diff & Inductive Tree Preview", svgTitle: "Co-Author Diff & Tree Merge", svgSummary: "Diff .zip/.md/.qdpx/.qdc + tree status pills", desc: "Drop any colleague .zip, .md, .qdpx/.qdc, or .json to preview slot, objective, and inductive .qdc tree diffs (added, renamed, recolored, deleted) — or redirect Chronicles in 1 click." },
        { title: "Fail-Closed IRB Shield & Methods Prose", svgTitle: "Fail-Closed IRB & Methods", svgSummary: "Scrubs pseudonyms, paths & blocks IRB keys", desc: "Enforces fail-closed IRB pseudonym scrubbing, blocks _IRB_Key_Local_Only files, redacts local paths, obsidian:// URIs, and API keys across all 6 bays, and generates APA / PRISMA coding methods prose." },
      ],
      quickTip: "Launch Package Builder in 1 click from any [Ⓐ] Suite Orb menu or directly from the [🛒] Global Cart Drawer anywhere across Obsidian and Zotero.",
    },
    cockpit: {
      id: "cockpit",
      title: "Suite Cockpit · Team & IRR",
      kicker: "FLEET TELEMETRY & RELIABILITY",
      accent: "#2ea8e5",
      summary: "Monitor Zotero Desktop :23119 Local API & direct ZOTERO PDF triage bridge, all 9 Obsidian plugins, all 8 Zotero companions, 33-tool Aporia Atelier MCP Server, multi-coder Cohen's/Fleiss' κ reliability, and Handyman diagnostics.",
      guideHeadline: "Birds-Eye 18-Repo Suite Health & Team Coding",
      guideCards: [
        { title: "Full 18-Repo Fleet & :23119 Bridge", svgSummary: "9 Obsidian + 8 Zotero + :23119 ZOTERO PDF", desc: "Verifies Zotero 7–11 :23119 Local API & Write Bridge (powering direct zero-import Zotero Desk ZOTERO PDF triage), detects all 18 suite components, and repairs palette drift in 1 click." },
        { title: "Inter-Rater Reliability (IRR)", svgSummary: "Cohen's & Fleiss' κ + 9×9 confusion matrix", desc: "Compute Cohen's κ and Fleiss' κ across #coder-ID notes, tpt-irr-bundle-v1 JSON, or REFI-QDA (.qdpx) exports, inspect confusion matrices, and adjudicate disagreements." },
        { title: "Handyman's Workbench", svgSummary: "Dry-run URI, YAML & sync diagnostics", desc: "Run 1-click diagnostics, fix malformed zotero:// URIs, and backfill frontmatter metadata across your vault." },
      ],
      quickTip: "If Zotero Desktop is running but shows a warning badge, enable Local API under Zotero → Settings → Advanced.",
    },
    assets: {
      id: "assets",
      title: "Research Assets Workbench",
      kicker: "11-CATEGORY OUTPUT HUB & 2-COMPARTMENT [🛒] ATELIER CART",
      accent: "#14b8a6",
      summary: "Browse all 11 indexed suite deliverable categories — including 📜 Study Chronicle, 🔬 REFI-QDA (.qdpx/.qdc), ✍️ Manuscript & R&R (.docx/.tex/.qmd/.typ), 🛡️ Provenance, and 🌌 Constellation — with 👁️ Visual Peek and live sync to the universal [🛒] 🎁 Colleague Share Kit compartment.",
      guideHeadline: "11-Category Output Workbench & 2-Compartment [🛒] Share Kit Sync",
      guideCards: [
        { title: "All 11 Suite Categories Indexed", svgSummary: "Chronicle, REFI-QDA, Manuscripts & more", desc: "Automatically indexes Triage Reports, Visual Books, HTML Briefs, Matrices, NotebookLM, Defense Q&A, Constellation, Provenance Audits, REFI-QDA, Manuscripts, and Study Chronicles." },
        { title: "2-Compartment [🛒] Colleague Share Kit", svgSummary: "🎁 Share Kit .zip + 👁️ Visual Peek (0 bleed)", desc: "Check rows or stage virtual/file exports from any L0–L5 studio into [🛒] 🎁 Colleague Share Kit (with inline SVG/.qdc/.md previews, 👁️ Visual Peek lightbox, standalone .zip export, and strict egress isolation from 📸 Diagnostic Snaps)." },
        { title: "Format-Safe Superseding & Cleanup", svgSummary: "Select Latest Only without false collisions", desc: "Select Latest Only stages current deliverables (keeping distinct L0..L5 slices and .docx/.tex/R&R formats side-by-side) while flagging older dated runs." },
      ],
      quickTip: "Click the Quick Peek eye button on any row (or 👁️ Visual Peek inside [🛒]) to inspect outputs, sizes, and stage badges without losing your scroll position.",
    },
    analytics: {
      id: "analytics",
      title: "Analytics & Publication Posters",
      kicker: "PURE-VECTOR TELEMETRY STUDIO",
      accent: "#f472b6",
      summary: "Explore 8 publication-grade pure-vector SVG/PDF analytics charts, monitor corpus diversity & saturation, export OLED briefs, or stage posters directly into your Share Kit Cart.",
      guideHeadline: "Telemetry Studio & Deliverable Staging",
      guideCards: [
        { title: "8 Pure-Vector Charts", svgSummary: "Balance, PRISMA, Heatmap, N_eff & IRR", desc: "Switch seamlessly between Taxonomy Balance, PRISMA Funnel, Objective Saturation, Temporal Heatmap, Velocity, Author N_eff, IRR, and Executive One-Pager." },
        { title: "SVG, PDF 1.4 & OLED Brief Export", svgSummary: "Dark OLED (#05070a) & Light Print PDF", desc: "Export crisp vector charts for slides or papers with dark OLED (#05070a) and print-ready Light themes." },
        { title: "1-Click Share Kit Staging", svgSummary: "Bundle posters in /05_Analytics/", desc: "Stage the Executive Poster (.pdf), OLED Progress Brief (.html), or PRISMA Funnel (.svg) straight into your global Share Kit Cart." },
      ],
      quickTip: "Click + Stage Poster / Brief in Share Kit to bundle live analytics alongside your triaged studies in /05_Analytics/.",
    },
    notebooklm: {
      id: "notebooklm",
      title: "NotebookLM Grounded Prompt Studio",
      kicker: "VERIFIED CITATION PACKETS & FSRS EXPORT",
      accent: "#fbbf24",
      summary: "Compile delta-synced Highlights-Only or 350k Full-Text Chunked source packets with [p. X | @citekey] page anchors, generate 8 live context-aware Track A / Track B NotebookLM prompts, or export offline Defense Q&A FSRS .apkg decks.",
      guideHeadline: "Traceable Grounded Synthesis & Viva Prep",
      guideCards: [
        { title: "Highlights-Only & 350k Full-Text Delta", svgSummary: "FNV-1a delta sync up to 350k words", desc: "Switch between compact highlight packets and 350,000-word chunked full-text bundles; FNV-1a delta tracking compiles only new/changed items." },
        { title: "Track A & Track B Prompt Templates", svgSummary: "6 Track A lens prompts + Track B Epoché", desc: "Generate Track A (Objective-Guided) Audio Debate, Viva, Matrix, Contradiction, Gap & Mind-Map prompts, Track B Epoché (#7), and Provenance Contract (#8)." },
        { title: "Unbroken Provenance & Offline .apkg", svgSummary: "[p. X | @citekey] anchors + SQLite Anki", desc: "Preserves [p. X | @citekey] anchors end-to-end and exports pure-JS SQLite Anki .apkg decks (with FSRS metadata) for oral defense prep." },
      ],
      quickTip: "Mark your packet synced in the ledger only after uploading or pasting it into Google NotebookLM.",
    },
    handyman: {
      id: "handyman",
      title: "Handyman's Workbench",
      kicker: "SUITE DIAGNOSTICS & SAFE REPAIRS",
      accent: "#f59e0b",
      summary: "Dry-run diagnostic sweep with exact before/after previews and non-destructive 1-click repairs across Live 2-Way Sync & Local Bridge, triaged notes, zotero:// links, YAML metadata, Visual Books, Objectives, and superseded duplicates.",
      guideHeadline: "Plumb & Square Workspace Maintenance",
      guideCards: [
        { title: "Repairs vs. Cleanup Split", svgSummary: "Structural repairs separated from duplicates", desc: "Separates real structural issues (Live 2-Way Sync queues/bridge, broken links, palette drift, missing metadata) from reclaimable duplicates and protected hand-edited Visual Books." },
        { title: "Dry-Run Before/After Diffs", svgSummary: "Preview every rewrite before applying", desc: "Inspect exact link rewrites, YAML patches, and 9-slot palette diffs with per-item checkboxes before writing a single byte." },
        { title: "Non-Destructive Guardrails", svgSummary: "Archives duplicates safely to _Archive/", desc: "Never deletes parent PDFs, manual annotations, or prose — archiving moves superseded outputs to _Archive/ while preserving wiki-links." },
      ],
      quickTip: "Click 🔧 Handyman in the Command Center top bar from any tab to run a live workspace sweep, or copy a clean Markdown diagnostic report from the footer.",
    },
  };

  function renderTabBentoBannerSVG(tabId, { theme = "dark", variant = "banner" } = {}) {
    const id = COMMAND_CENTER_TAB_GUIDES[tabId] ? tabId : "objectives";
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#0b101b";
    const cell = isLight ? "#ffffff" : "#111827";
    const cell2 = isLight ? "#f1f5f9" : "#162033";
    const stroke = isLight ? "#cbd5e1" : "#24324a";
    const fg = isLight ? "#0f172a" : "#e2e8f0";
    const muted = isLight ? "#64748b" : "#94a3b8";
    const rawAcc = COMMAND_CENTER_TAB_GUIDES[id].accent || "#38bdf8";
    const acc = isLight && (id === "notebooklm" || id === "share" || id === "handyman")
      ? "#d97706"
      : isLight && id === "palettes"
      ? "#059669"
      : rawAcc;
    const w = variant === "guide" ? 480 : 144;
    const h = variant === "guide" ? 120 : 62;

    const wrapSvgWords = (str, maxChars, maxLines) => {
      const words = String(str || "").trim().split(/\s+/).filter(Boolean);
      const lines = [];
      let cur = "";
      for (const word of words) {
        const next = cur ? `${cur} ${word}` : word;
        if (next.length <= maxChars || !cur) {
          cur = next;
        } else {
          lines.push(cur);
          cur = word;
          if (lines.length >= maxLines) break;
        }
      }
      if (cur && lines.length < maxLines) lines.push(cur);
      if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length + 2) {
        lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(4, maxChars - 1)).replace(/[,;:.-\s]+$/, "") + "…";
      }
      return lines;
    };

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escapeHtml(COMMAND_CENTER_TAB_GUIDES[id].title)} graphic">`,
      `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
    ];

    if (variant === "banner") {
      if (id === "objectives") {
        parts.push(`<rect x="6" y="6" width="60" height="50" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<circle cx="13" cy="15" r="3" fill="#FFD400"/><rect x="19" y="13" width="24" height="4" rx="2" fill="${fg}" opacity="0.8"/><rect x="46" y="12.5" width="16" height="5" rx="2.5" fill="#10b981" opacity="0.3" stroke="#34d399" stroke-width="0.8"/>`);
        parts.push(`<circle cx="13" cy="27" r="3" fill="#38bdf8"/><rect x="19" y="25" width="21" height="4" rx="2" fill="${muted}" opacity="0.75"/><rect x="46" y="24.5" width="16" height="5" rx="2.5" fill="#10b981" opacity="0.3" stroke="#34d399" stroke-width="0.8"/>`);
        parts.push(`<circle cx="13" cy="39" r="3" fill="#a78bfa"/><rect x="19" y="37" width="23" height="4" rx="2" fill="${muted}" opacity="0.6"/><rect x="46" y="36.5" width="16" height="5" rx="2.5" fill="none" stroke="#a78bfa" stroke-width="0.8" stroke-dasharray="2 1.5"/>`);
        parts.push(`<line x1="70" y1="10" x2="70" y2="52" stroke="${acc}" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>`);
        parts.push(`<rect x="74" y="6" width="64" height="50" rx="6" fill="${cell2}" stroke="${acc}" stroke-opacity="0.55"/>`);
        parts.push(`<rect x="80" y="12" width="28" height="4" rx="2" fill="${acc}"/><rect x="80" y="20" width="52" height="10" rx="4" fill="${cell}" stroke="${acc}" stroke-opacity="0.45"/><rect x="84" y="23" width="20" height="4" rx="2" fill="${acc}" opacity="0.55"/><rect x="108" y="23" width="18" height="4" rx="2" fill="#34d399" opacity="0.55"/>`);
        parts.push(`<rect x="80" y="35" width="22" height="5" rx="2.5" fill="#a78bfa" opacity="0.35"/><rect x="106" y="35" width="24" height="5" rx="2.5" fill="#34d399" opacity="0.35"/><rect x="80" y="44" width="46" height="4" rx="2" fill="${muted}" opacity="0.45"/>`);
      } else if (id === "packs") {
        parts.push(`<rect x="10" y="10" width="76" height="44" rx="6" fill="${cell2}" stroke="${stroke}" opacity="0.7"/>`);
        parts.push(`<rect x="6" y="6" width="76" height="44" rx="6" fill="${cell}" stroke="${acc}" stroke-opacity="0.65"/>`);
        parts.push(`<rect x="13" y="13" width="40" height="5" rx="2.5" fill="${acc}"/><rect x="13" y="22" width="56" height="3.5" rx="1.75" fill="${muted}" opacity="0.6"/>`);
        const dots = ["#FFD400", "#FF6666", "#2EA8E5", "#5FB236", "#A28AE5", "#F19837", "#EC4899", "#2DD4BF", "#E2E8F0"];
        dots.forEach((c, i) => parts.push(`<circle cx="${16 + i * 7.2}" cy="34" r="2.5" fill="${c}"/>`));
        parts.push(`<rect x="13" y="41" width="24" height="4.5" rx="2.2" fill="#10b981" opacity="0.35" stroke="#34d399" stroke-width="0.7"/>`);
        parts.push(`<rect x="92" y="6" width="46" height="23" rx="6" fill="${cell}" stroke="#34d399" stroke-opacity="0.55"/>`);
        parts.push(`<rect x="99" y="14" width="32" height="6" rx="3" fill="#10b981" opacity="0.28" stroke="#34d399" stroke-width="0.8"/>`);
        parts.push(`<rect x="92" y="33" width="46" height="23" rx="6" fill="${cell2}" stroke="${stroke}"/>`);
        parts.push(`<path d="M107 47 C107 41 123 41 123 47" fill="none" stroke="${acc}" stroke-width="1.6" stroke-linecap="round"/><path d="M104 44 L107 48 L111 45" fill="none" stroke="${acc}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`);
      } else if (id === "palettes") {
        parts.push(`<rect x="6" y="6" width="28" height="50" rx="6" fill="${cell2}" stroke="${stroke}" stroke-dasharray="3 2"/>`);
        parts.push(`<circle cx="20" cy="18" r="4" fill="#A28AE5" opacity="0.7"/><circle cx="20" cy="31" r="4" fill="#F19837" opacity="0.7"/><circle cx="20" cy="44" r="4" fill="#2DD4BF" opacity="0.7"/>`);
        parts.push(`<path d="M35 31 L42 31" stroke="${acc}" stroke-width="1.5" stroke-linecap="round"/>`);
        const gridCols = ["#FFD400", "#FF6666", "#2EA8E5", "#5FB236", "#EC4899", "#F59E0B", "#38BDF8", "#A78BFA", "#F8FAFC"];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const gx = 45 + c * 31;
            const gy = 6 + r * 17;
            const col = gridCols[r * 3 + c];
            const boxStroke = isLight && col === "#F8FAFC" ? "#94a3b8" : col;
            const dotRing = isLight && col === "#F8FAFC" ? ` stroke="#64748b" stroke-width="0.9"` : "";
            parts.push(`<rect x="${gx}" y="${gy}" width="28" height="14" rx="4" fill="${cell}" stroke="${boxStroke}" stroke-opacity="0.65"/>`);
            parts.push(`<circle cx="${gx + 7}" cy="${gy + 7}" r="3" fill="${col}"${dotRing}/><rect x="${gx + 13}" y="${gy + 5.5}" width="11" height="3" rx="1.5" fill="${muted}" opacity="0.7"/>`);
          }
        }
      } else if (id === "share") {
        parts.push(`<rect x="6" y="6" width="58" height="50" rx="6" fill="${cell}" stroke="${acc}" stroke-opacity="0.6"/>`);
        parts.push(`<rect x="12" y="13" width="32" height="5" rx="2.5" fill="${acc}"/><rect x="12" y="23" width="44" height="8" rx="4" fill="#10b981" opacity="0.22" stroke="#34d399" stroke-width="0.8"/><rect x="12" y="36" width="20" height="12" rx="3" fill="${cell2}" stroke="${stroke}"/><rect x="36" y="36" width="22" height="12" rx="3" fill="${cell2}" stroke="${stroke}"/>`);
        parts.push(`<rect x="70" y="6" width="68" height="23" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<rect x="76" y="12" width="24" height="4" rx="2" fill="#34d399" opacity="0.8"/><rect x="76" y="19" width="42" height="4" rx="2" fill="${acc}" opacity="0.7"/>`);
        parts.push(`<rect x="70" y="33" width="68" height="23" rx="6" fill="${cell2}" stroke="${stroke}"/>`);
        parts.push(`<rect x="76" y="39" width="48" height="3.5" rx="1.75" fill="${muted}" opacity="0.75"/><rect x="76" y="46" width="36" height="3.5" rx="1.75" fill="${muted}" opacity="0.5"/>`);
      } else if (id === "cockpit") {
        parts.push(`<rect x="6" y="6" width="70" height="50" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<line x1="22" y1="22" x2="58" y2="22" stroke="${acc}" stroke-width="1.2" opacity="0.55"/><line x1="22" y1="22" x2="40" y2="42" stroke="#a78bfa" stroke-width="1.2" opacity="0.55"/><line x1="58" y1="22" x2="40" y2="42" stroke="#34d399" stroke-width="1.2" opacity="0.55"/>`);
        parts.push(`<circle cx="22" cy="22" r="5" fill="#FFD400"/><circle cx="58" cy="22" r="5" fill="${acc}"/><circle cx="40" cy="42" r="5.5" fill="#a78bfa"/>`);
        parts.push(`<rect x="82" y="6" width="56" height="23" rx="6" fill="${cell2}" stroke="#34d399" stroke-opacity="0.6"/>`);
        parts.push(`<circle cx="91" cy="17.5" r="3.2" fill="#34d399"/><rect x="98" y="15.5" width="32" height="4" rx="2" fill="${fg}" opacity="0.75"/>`);
        parts.push(`<rect x="82" y="33" width="56" height="23" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<rect x="88" y="40" width="44" height="5" rx="2.5" fill="${cell2}"/><rect x="88" y="40" width="34" height="5" rx="2.5" fill="${acc}"/><rect x="88" y="48" width="26" height="3" rx="1.5" fill="${muted}" opacity="0.6"/>`);
      } else if (id === "chronicle") {
        // Study Chronicle Bento SVG: left 8-light L0..L5 ledger tile, indigo divider, top-right Inspect/Active pills, bottom-right longitudinal run sparkline
        parts.push(`<rect x="6" y="6" width="68" height="50" rx="6" fill="${cell}" stroke="${acc}" stroke-opacity="0.65"/>`);
        parts.push(`<rect x="12" y="12" width="38" height="4.5" rx="2.2" fill="${acc}"/>`);
        const lamps = ["#10b981", "#10b981", "#10b981", "#10b981", "#f97316", "#10b981", "#10b981", muted];
        lamps.forEach((lc, li) => {
          parts.push(`<circle cx="${14.5 + li * 7.2}" cy="24" r="2.4" fill="${lc}" opacity="${lc === muted ? "0.38" : "0.95"}"/>`);
        });
        parts.push(`<rect x="12" y="32" width="54" height="3.5" rx="1.75" fill="${fg}" opacity="0.78"/>`);
        parts.push(`<rect x="12" y="39" width="44" height="3.5" rx="1.75" fill="${muted}" opacity="0.65"/>`);
        parts.push(`<rect x="12" y="46" width="30" height="3.5" rx="1.75" fill="#34d399" opacity="0.65"/>`);
        parts.push(`<line x1="78" y1="10" x2="78" y2="52" stroke="${acc}" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>`);
        parts.push(`<rect x="82" y="6" width="56" height="23" rx="6" fill="${cell2}" stroke="#34d399" stroke-opacity="0.58"/>`);
        parts.push(`<circle cx="91" cy="17.5" r="3.1" fill="#10b981"/><rect x="98" y="14.5" width="33" height="6" rx="3" fill="#10b981" opacity="0.24" stroke="#34d399" stroke-width="0.8"/>`);
        parts.push(`<rect x="82" y="33" width="56" height="23" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<path d="M89 49 L99 44 L109 46 L120 39 L131 38" fill="none" stroke="${acc}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`);
      } else if (id === "assets") {
        // Workbench Bento SVG: left study rows + VB/REP/NLM/CON dots, vertical teal splitter, right Share Kit Cart drawer
        parts.push(`<rect x="6" y="6" width="84" height="50" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<rect x="11" y="10" width="74" height="6" rx="2" fill="${cell2}"/>`);
        const rows = [
          { y: 21, dots: ["#a855f7", "#38bdf8", "#6366f1", "#8b5cf6"] },
          { y: 33, dots: ["#a855f7", "#38bdf8", muted, "#8b5cf6"] },
          { y: 45, dots: [muted, "#38bdf8", "#6366f1", muted] },
        ];
        rows.forEach((rw, ri) => {
          parts.push(`<rect x="12" y="${rw.y}" width="32" height="3.5" rx="1.75" fill="${ri === 0 ? fg : muted}" opacity="${ri === 0 ? "0.85" : "0.65"}"/>`);
          rw.dots.forEach((dc, di) => {
            parts.push(`<circle cx="${52 + di * 7}" cy="${rw.y + 1.8}" r="2.2" fill="${dc}" opacity="${dc === muted ? "0.3" : "0.95"}"/>`);
          });
          parts.push(`<rect x="78" y="${rw.y - 0.5}" width="7" height="4.5" rx="2" fill="${acc}" opacity="${ri === 0 ? "0.65" : "0.25"}"/>`);
        });
        parts.push(`<line x1="94" y1="10" x2="94" y2="52" stroke="${acc}" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>`);
        parts.push(`<rect x="98" y="6" width="40" height="50" rx="6" fill="${cell2}" stroke="${acc}" stroke-opacity="0.65"/>`);
        parts.push(`<rect x="104" y="12" width="22" height="4" rx="2" fill="${acc}"/>`);
        parts.push(`<circle cx="131" cy="14" r="3" fill="#a78bfa"/>`);
        parts.push(`<rect x="104" y="21" width="28" height="6" rx="3" fill="${cell}" stroke="#a78bfa" stroke-opacity="0.6"/>`);
        parts.push(`<rect x="104" y="30" width="28" height="6" rx="3" fill="${cell}" stroke="${acc}" stroke-opacity="0.5"/>`);
        parts.push(`<rect x="104" y="42" width="28" height="8" rx="4" fill="#8b5cf6" opacity="0.35" stroke="#a78bfa" stroke-width="0.8"/>`);
      } else if (id === "analytics") {
        parts.push(`<rect x="6" y="6" width="54" height="50" rx="6" fill="${cell}" stroke="${acc}" stroke-opacity="0.55"/>`);
        const bars = [
          { x: 13, h: 20, c: "#FFD400" },
          { x: 22, h: 32, c: "#38bdf8" },
          { x: 31, h: 26, c: "#34d399" },
          { x: 40, h: 36, c: "#f472b6" },
          { x: 49, h: 16, c: "#a78bfa" },
        ];
        bars.forEach((b) => parts.push(`<rect x="${b.x}" y="${50 - b.h}" width="6" height="${b.h}" rx="2" fill="${b.c}"/>`));
        parts.push(`<rect x="65" y="6" width="36" height="23" rx="6" fill="${cell2}" stroke="${stroke}"/>`);
        parts.push(`<rect x="71" y="11" width="24" height="3.5" rx="1.75" fill="#38bdf8"/><rect x="74" y="16.5" width="18" height="3.5" rx="1.75" fill="#a78bfa"/><rect x="78" y="22" width="10" height="3.5" rx="1.75" fill="#34d399"/>`);
        parts.push(`<rect x="105" y="6" width="33" height="23" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<circle cx="121.5" cy="17.5" r="7.5" fill="none" stroke="#38bdf8" stroke-width="3"/><circle cx="121.5" cy="17.5" r="7.5" fill="none" stroke="#f472b6" stroke-width="3" stroke-dasharray="16 32"/>`);
        parts.push(`<rect x="65" y="33" width="73" height="23" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<path d="M72 49 L85 41 L98 45 L112 38 L130 40" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
      } else if (id === "handyman") {
        // Handyman Bento SVG: left pegboard + warm amber wrench & square ticks, vertical amber accent bar, top-right emerald bubble spirit level, bottom-right diagnostic checklist
        parts.push(`<rect x="6" y="6" width="60" height="50" rx="6" fill="${cell}" stroke="${acc}" stroke-opacity="0.65"/>`);
        // Subtle pegboard holes
        for (let py = 13; py <= 49; py += 12) {
          for (let px = 14; px <= 58; px += 11) {
            parts.push(`<circle cx="${px}" cy="${py}" r="1.15" fill="${muted}" opacity="0.28"/>`);
          }
        }
        // Corner carpenter's square mark
        parts.push(`<path d="M12 49 L12 37 M12 49 L26 49" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>`);
        // Stylized amber wrench silhouette (box-end ring + open jaw aligned cleanly at 45°)
        parts.push(`<path d="M23.5 41.5 L42 23" stroke="${acc}" stroke-width="4.2" stroke-linecap="round"/>`);
        parts.push(`<circle cx="22" cy="43" r="4.2" fill="${acc}"/><circle cx="22" cy="43" r="1.8" fill="${cell}"/>`);
        parts.push(`<circle cx="45" cy="20" r="6.6" fill="${acc}"/>`);
        parts.push(`<rect x="44" y="17.2" width="7.5" height="5.4" rx="1" transform="rotate(-45 45 20)" fill="${cell}"/>`);
        // Vertical amber accent rule
        parts.push(`<line x1="70" y1="10" x2="70" y2="52" stroke="${acc}" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>`);
        // Top-right tile: Glowing emerald spirit-level vial ("plumb & square")
        parts.push(`<rect x="74" y="6" width="64" height="23" rx="6" fill="${cell2}" stroke="#34d399" stroke-opacity="0.6"/>`);
        parts.push(`<rect x="81" y="13" width="50" height="9" rx="4.5" fill="#10b981" opacity="0.2" stroke="#34d399" stroke-width="1"/>`);
        parts.push(`<line x1="99" y1="13.5" x2="99" y2="21.5" stroke="${acc}" stroke-width="1" opacity="0.85"/><line x1="113" y1="13.5" x2="113" y2="21.5" stroke="${acc}" stroke-width="1" opacity="0.85"/>`);
        parts.push(`<rect x="101.5" y="15" width="9" height="5" rx="2.5" fill="#34d399"/>`);
        // Bottom-right tile: Diagnostic checklist with emerald ticks & amber indicator
        parts.push(`<rect x="74" y="33" width="64" height="23" rx="6" fill="${cell}" stroke="${stroke}"/>`);
        parts.push(`<circle cx="83" cy="40.5" r="2.4" fill="#34d399"/><rect x="89" y="38.8" width="28" height="3.4" rx="1.7" fill="${fg}" opacity="0.8"/><rect x="121" y="38.8" width="11" height="3.4" rx="1.7" fill="#34d399" opacity="0.5"/>`);
        parts.push(`<circle cx="83" cy="48.5" r="2.4" fill="${acc}"/><rect x="89" y="46.8" width="23" height="3.4" rx="1.7" fill="${muted}" opacity="0.75"/><rect x="116" y="46.8" width="16" height="3.4" rx="1.7" fill="${acc}" opacity="0.45"/>`);
      } else {
        parts.push(`<rect x="6" y="6" width="46" height="50" rx="6" fill="${cell}" stroke="${acc}" stroke-opacity="0.6"/>`);
        parts.push(`<rect x="12" y="13" width="26" height="4" rx="2" fill="${acc}"/><rect x="12" y="21" width="34" height="3.5" rx="1.75" fill="${muted}" opacity="0.65"/><rect x="12" y="28" width="28" height="3.5" rx="1.75" fill="${muted}" opacity="0.65"/><rect x="12" y="39" width="32" height="9" rx="4" fill="#fbbf24" opacity="0.2" stroke="${acc}" stroke-width="0.8"/>`);
        parts.push(`<path d="M54 31 L63 31" stroke="${acc}" stroke-width="1.6" stroke-linecap="round"/>`);
        parts.push(`<rect x="65" y="6" width="73" height="50" rx="6" fill="${cell2}" stroke="${stroke}"/>`);
        parts.push(`<rect x="71" y="12" width="28" height="16" rx="4" fill="${cell}" stroke="#38bdf8" stroke-opacity="0.5"/><rect x="103" y="12" width="29" height="16" rx="4" fill="${cell}" stroke="#a78bfa" stroke-opacity="0.5"/>`);
        parts.push(`<rect x="71" y="33" width="61" height="17" rx="4" fill="${cell}" stroke="#34d399" stroke-opacity="0.5"/><rect x="77" y="39" width="38" height="4" rx="2" fill="#34d399" opacity="0.65"/>`);
      }
    } else {
      const guide = COMMAND_CENTER_TAB_GUIDES[id];
      const cards = guide.guideCards || [];
      cards.slice(0, 3).forEach((gc, idx) => {
        const cx = 12 + idx * 155;
        const cw = 144;
        parts.push(`<g class="cc-guide-svg-step" data-guide-step="${idx + 1}">`);
        parts.push(`<rect x="${cx}" y="12" width="${cw}" height="96" rx="8" fill="${cell}" stroke="${idx === 0 ? acc : stroke}" stroke-opacity="${idx === 0 ? "0.8" : "1"}"/>`);
        parts.push(`<circle cx="${cx + 16}" cy="28" r="8.5" fill="${acc}" opacity="${idx === 0 ? "0.28" : "0.16"}" stroke="${acc}" stroke-width="1"/>`);
        parts.push(`<text x="${cx + 16}" y="31.5" text-anchor="middle" font-size="9.5" font-weight="700" fill="${fg}">${idx + 1}</text>`);
        const tLines = wrapSvgWords(gc.title, 20, 2);
        tLines.forEach((tl, ti) => {
          parts.push(`<text x="${cx + 10}" y="${49 + ti * 12}" font-size="9.5" font-weight="700" fill="${fg}">${escapeHtml(tl)}</text>`);
        });
        const dStartY = tLines.length > 1 ? 74 : 66;
        const dLines = wrapSvgWords(gc.svgSummary || gc.desc, 25, 2);
        dLines.forEach((dl, di) => {
          parts.push(`<text x="${cx + 10}" y="${dStartY + di * 11.5}" font-size="8.2" fill="${muted}">${escapeHtml(dl)}</text>`);
        });
        parts.push(`</g>`);
        if (idx < 2) {
          parts.push(`<path d="M${cx + cw + 2} 60 L${cx + cw + 9} 60" stroke="${acc}" stroke-width="1.8" stroke-linecap="round"/>`);
        }
      });
    }

    parts.push("</svg>");
    return parts.join("");
  }

  const COMMAND_CENTER_STUDIO_EXTRA_CARDS = {
    cockpit: {
      title: "Live Local API & Suite Registry Sync",
      desc: "Probes `localhost:23119` (`/aporia-atelier/suite` + Write Bridge) and keeps all 9 Obsidian plugins, 8 Zotero companions, and 33-tool MCP aligned.",
    },
    palettes: {
      title: "WCAG AA & CIE76 E-Ink Safety",
      desc: "Preserves legibility across Dark and Light themes while broadcasting your active 9-slot palette atomically across Note-Taker, Triage, and Constellation.",
    },
    objectives: {
      title: "9×N Chromatic Saturation Matrix",
      desc: "Cross-tabulates your 9 color slots against every armed Objective lens so thin or uncovered dissertation dimensions stand out before drafting.",
    },
    packs: {
      title: "Cherry-Pick Slot & Lens Diffs",
      desc: "Click `Diff` on any built-in or colleague `.md` pack to preview and import selected colors or objectives without overwriting your full setup.",
    },
    assets: {
      title: "Quick Peek & Provenance Links",
      desc: "Click the Quick Peek eye icon on any deliverable row to inspect file sizes, dates, coverage badges, and jump straight to the parent study.",
    },
    notebooklm: {
      title: "Sync Ledger & Viva Readiness",
      desc: "Tracks synced packet hashes so you only upload changed studies to Google NotebookLM, while keeping `[p. X | @citekey]` citations verifiable.",
    },
    share: {
      title: "00_Contents.md Itemized Reader's Guide",
      svgTitle: "00_Contents.md Reader's Guide",
      desc: "Every 6-bay `.zip` kit auto-generates an itemized `00_Contents.md` manifest & plain-English reader's guide explaining every file and how to open or re-import it.",
    },
    analytics: {
      title: "Corpus Diversity & Author N_eff",
      desc: "Quantifies effective author diversity (`N_eff`), temporal publication spread, and PRISMA tier funnels so single-author echo chambers are caught early.",
    },
    chronicle: {
      title: "Pinnable 50-Run History & Undo",
      desc: "Pin milestone runs in the rolling 50-run ledger so dissertation checkpoints never age out, and use `Undo Activation` anytime for 1-click rollback.",
    },
    handyman: {
      title: "Markdown Diagnostic Audit Report",
      desc: "Export or copy a clean, privacy-safe Markdown health report summarizing bridge status, broken `zotero://` repairs, YAML backfills, and archived duplicates.",
    },
  };

  const COMMAND_CENTER_STUDIO_LABELS = {
    cockpit: { label: "1 · Cockpit & IRR", light: "#0284c7", pills: ["L0–L5 Suite Matrix", "Cohen κ + Kripp α", "60s Live Micro-Study", ":23119 + 33-Tool MCP"] },
    palettes: { label: "2 · Palette Studio", light: "#059669", pills: ["9 Semantic Slots", "1-Click Broadcast", "JSON + REFI-QDA .qdc", "WCAG AA + E-Ink Safe"] },
    objectives: { label: "3 · Objectives", light: "#0284c7", pills: ["Batch · Preview · L3", "Distill + Critique", "Split · Stack · Pop", "9×N Saturation Grid"] },
    packs: { label: "4 · Study Packs", light: "#6d28d9", pills: ["9 Built-In + Custom", "Time-Machine Undo", "Portable .md Packs", "Cherry-Pick Diffs"] },
    assets: { label: "5 · Assets & Cart", light: "#0d9488", pills: ["11 Output Categories", "6-Lamp Study Coverage", "+ Share Kit Staging", "Quick Peek Provenance"] },
    notebooklm: { label: "6 · NotebookLM", light: "#b45309", pills: ["350k-Word Compiler", "8 Grounded Prompts", "[p. X | @citekey]", "Delta Sync Ledger"] },
    analytics: { label: "7 · Analytics", light: "#be185d", pills: ["Vector SVG · PDF", "OLED Dark/Light HTML", "PRISMA Tier Funnel", "Author N_eff Index"] },
    chronicle: { label: "8 · Chronicle", light: "#4338ca", pills: ["8-Lamp L0–L5 Strip", "Multi-Study Ledger", "Transitive DAG Watch", "50-Run Pin + Undo"] },
    share: { label: "9 · Package & Share", light: "#b45309", pills: ["4 Mission Profiles", "6-Bay .zip Console", "Fail-Closed IRB Scrub", "00_Contents.md"] },
    handyman: { label: "10 · Handyman", light: "#b45309", pills: ["Dry-Run Preview Diff", "zotero:// + YAML Fix", "Reclaim Superseded", "Clean Audit .md"] },
  };

  function stripSvgEmojiText(raw) {
    return String(raw || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
      .replace(/\(\s*\)/g, "")
      .replace(/\[\s*\]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function resolveCommandCenterTabGuide(tabId, opts = {}) {
    const id = COMMAND_CENTER_TAB_GUIDES[tabId] ? tabId : "objectives";
    const base = COMMAND_CENTER_TAB_GUIDES[id];
    if (!base) return null;
    const rawPort = Number(opts && opts.zoteroPort);
    const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 23119;
    if (id !== "cockpit" || port === 23119) return base;
    const rep = (s) => String(s == null ? "" : s).replace(/:23119\b/g, `:${port}`);
    return Object.assign({}, base, {
      summary: rep(base.summary),
      guideCards: Array.isArray(base.guideCards)
        ? base.guideCards.map((c) =>
            Object.assign({}, c, {
              title: rep(c.title),
              svgTitle: c.svgTitle ? rep(c.svgTitle) : c.svgTitle,
              svgSummary: c.svgSummary ? rep(c.svgSummary) : c.svgSummary,
              desc: rep(c.desc),
            })
          )
        : base.guideCards,
    });
  }

  function renderCommandCenterStudioGuideTabSVG(tabId, theme = "dark", opts = {}) {
    const id = COMMAND_CENTER_TAB_GUIDES[tabId] ? tabId : "objectives";
    const g = resolveCommandCenterTabGuide(id, opts) || COMMAND_CENTER_TAB_GUIDES[id];
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#0b111c";
    const card = isLight ? "#ffffff" : "#131c2e";
    const cardAlt = isLight ? "#f1f5f9" : "#182338";
    const bd = isLight ? "#cbd5e1" : "#26354d";
    const fg = isLight ? "#0f172a" : "#f1f5f9";
    const muted = isLight ? "#475569" : "#94a3b8";
    const meta = COMMAND_CENTER_STUDIO_LABELS[id] || { light: "#0284c7" };
    const acc = isLight ? meta.light : (g.accent || "#38bdf8");
    const font = "Inter, system-ui, -apple-system, sans-serif";
    const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

    const rawPort = Number(opts && opts.zoteroPort);
    const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 23119;
    const rawExtra = COMMAND_CENTER_STUDIO_EXTRA_CARDS[id];
    const extra = rawExtra && id === "cockpit" && port !== 23119
      ? Object.assign({}, rawExtra, { desc: String(rawExtra.desc || "").replace(/:23119\b/g, `:${port}`) })
      : rawExtra;
    const cards = [...(g.guideCards || []).slice(0, 3), extra].filter(Boolean);
    const wrapWords = (str, maxC, maxLines = 3) => {
      const clean = stripSvgEmojiText(String(str || "").replace(/`+/g, ""));
      const words = clean.split(" ").filter(Boolean);
      const lines = [];
      let cur = "";
      for (let wi = 0; wi < words.length; wi++) {
        const w = words[wi];
        const cand = cur ? `${cur} ${w}` : w;
        if (cand.length > maxC && cur) {
          if (lines.length === maxLines - 1) {
            const clipped = cur.length > maxC - 1 ? `${cur.slice(0, Math.max(4, maxC - 1)).replace(/[.,;:]+$/, "")}…` : `${cur}…`;
            lines.push(clipped);
            cur = "";
            break;
          }
          lines.push(cur);
          cur = w;
        } else {
          cur = cand;
        }
      }
      if (cur && lines.length < maxLines) lines.push(cur);
      return lines;
    };

    const cleanKicker = stripSvgEmojiText(g.kicker).toUpperCase();
    const cleanHead = stripSvgEmojiText(g.guideHeadline || g.title).toUpperCase();
    const fullHeaderKicker =
      `${cleanKicker} — ${cleanHead}`.length <= 82
        ? `${cleanKicker} — ${cleanHead}`
        : cleanKicker.length <= 82
        ? cleanKicker
        : `${cleanKicker.slice(0, 79).trim()}…`;
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 176" width="100%" role="img" aria-label="${escapeHtml(stripSvgEmojiText(g.title))} Architecture Diagram">`,
      `<rect x="1" y="1" width="758" height="174" rx="11" fill="${bg}" stroke="${bd}"/>`,
      `<text x="18" y="23" font-family="${mono}" font-size="9.3" font-weight="800" letter-spacing="0.07em" fill="${acc}">${escapeHtml(fullHeaderKicker)}</text>`,
    ];

    cards.slice(0, 4).forEach((c, idx) => {
      const x = 16 + idx * 184;
      const w = 172;
      const isPrimary = idx === 0;
      parts.push(`<g class="aa-sguide-svg-step" data-guide-step="${idx + 1}">`);
      parts.push(`<rect x="${x}" y="34" width="${w}" height="126" rx="9" fill="${card}" stroke="${isPrimary ? acc : bd}" stroke-width="${isPrimary ? "1.5" : "1.2"}"/>`);
      parts.push(`<rect x="${x}" y="34" width="${w}" height="5" rx="2.5" fill="${acc}" opacity="${isPrimary ? "0.95" : "0.55"}"/>`);
      parts.push(`<circle cx="${x + 18}" cy="55" r="9" fill="${acc}" opacity="0.18" stroke="${acc}" stroke-width="1.2"/>`);
      parts.push(`<text x="${x + 18}" y="58.5" text-anchor="middle" font-family="${mono}" font-size="9.8" font-weight="800" fill="${acc}">${idx + 1}</text>`);
      const tLines = wrapWords(c.svgTitle || c.title, 21, 2);
      tLines.forEach((ln, li) => {
        parts.push(`<text x="${x + 32}" y="${53 + li * 12}" font-family="${font}" font-size="9.6" font-weight="700" fill="${fg}">${escapeHtml(ln)}</text>`);
      });
      parts.push(`<rect x="${x + 10}" y="76" width="${w - 20}" height="1" fill="${bd}" opacity="0.7"/>`);
      const sLines = wrapWords(c.svgSummary || c.desc, 25, 3);
      sLines.forEach((ln, li) => {
        parts.push(`<text x="${x + 11}" y="${91 + li * 12}" font-family="${font}" font-size="9" fill="${muted}">${escapeHtml(ln)}</text>`);
      });
      parts.push(`<rect x="${x + 10}" y="133" width="${w - 20}" height="18" rx="5" fill="${cardAlt}" stroke="${acc}" stroke-opacity="0.45"/>`);
      const pillList = Array.isArray(meta.pills) ? meta.pills : [];
      const tagTxt = stripSvgEmojiText(pillList[idx] || c.title).slice(0, 23);
      parts.push(`<text x="${x + Math.round(w / 2)}" y="145" text-anchor="middle" font-family="${mono}" font-size="8.2" font-weight="700" fill="${acc}">${escapeHtml(tagTxt)}</text>`);
      parts.push(`</g>`);
      if (idx < 3) {
        const ax = x + w + 2;
        parts.push(`<line x1="${ax}" y1="97" x2="${ax + 7}" y2="97" stroke="${acc}" stroke-width="1.6" stroke-linecap="round"/>`);
        parts.push(`<polygon points="${ax + 9},97 ${ax + 4},93.8 ${ax + 4},100.2" fill="${acc}"/>`);
      }
    });

    parts.push(`</svg>`);
    return parts.join("");
  }

  function buildCommandCenterStudioGuideSpec(opts = {}) {
    const order = [...COMMAND_CENTER_TAB_ORDER, "share", "handyman"];
    const tabs = order
      .filter((id) => Boolean(COMMAND_CENTER_TAB_GUIDES[id]))
      .map((id) => {
        const g = COMMAND_CENTER_TAB_GUIDES[id];
        const meta = COMMAND_CENTER_STUDIO_LABELS[id] || { label: g.title, light: "#0284c7" };
        const rawPort = Number(opts && opts.zoteroPort);
    const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 23119;
    const rawExtra = COMMAND_CENTER_STUDIO_EXTRA_CARDS[id];
    const extra = rawExtra && id === "cockpit" && port !== 23119
      ? Object.assign({}, rawExtra, { desc: String(rawExtra.desc || "").replace(/:23119\b/g, `:${port}`) })
      : rawExtra;
        const rawCards = [...(g.guideCards || []), extra].filter(Boolean);
        return {
          id,
          label: meta.label,
          dotColorDark: g.accent || "#38bdf8",
          dotColorLight: meta.light,
          kicker: g.kicker,
          badge: id === "handyman" ? "Dry-Run Diagnostics" : "Command Center Tab",
          title: stripSvgEmojiText(g.title),
          summary: g.summary,
          cards: rawCards.map((c, idx) => ({
            num: idx + 1,
            heading: stripSvgEmojiText(c.title),
            body: c.desc,
          })),
          tip: g.quickTip || "",
        };
      });
    return {
      id: "command-center",
      stageId: "l2",
      pluginId: "taxonomy-pdf-triage",
      zoteroPluginId: "zotero-taxonomy-triage@asstrole",
      pluginName: "Aporia Atelier Command Center",
      title: "Aporia Atelier Command Center — Complete 10-Tab Studio Guide",
      subtitle: "Unified APORIA ATELIER COMMAND CENTER control plane (micro L2 TRIAGE stage pill beneath the 76×46 Bento) across Suite Cockpit & IRR, 9-Slot Palettes, Research Objectives, Study Packs, 11-Category Assets, NotebookLM, 6-Folder Share Kits, Vector Analytics, Study Chronicle, and Handyman.",
      accentDark: "#38bdf8",
      accentLight: "#0284c7",
      tabs,
      customTabSvg: (tab, theme) => renderCommandCenterStudioGuideTabSVG(tab.id, theme),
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

  function extractChronicleMarkdownFromZipBytes(input, triageCoreOrOpts) {
    const tc =
      (triageCoreOrOpts && typeof triageCoreOrOpts.readZipEntries === "function" && triageCoreOrOpts) ||
      (triageCoreOrOpts && triageCoreOrOpts.triageCore && typeof triageCoreOrOpts.triageCore.readZipEntries === "function" && triageCoreOrOpts.triageCore) ||
      (typeof globalThis !== "undefined" && globalThis.TriageCore && typeof globalThis.TriageCore.readZipEntries === "function" && globalThis.TriageCore) ||
      null;
    if (!input || !tc || typeof tc.readZipEntries !== "function") return null;
    const bytes = ArrayBuffer.isView(input)
      ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
      : Object.prototype.toString.call(input) === "[object ArrayBuffer]"
      ? new Uint8Array(input)
      : null;
    if (!bytes || bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) return null;
    const zipRes = tc.readZipEntries(bytes);
    const entries = Array.isArray(zipRes) ? zipRes : zipRes && Array.isArray(zipRes.entries) ? zipRes.entries : [];
    const findEntry = (re) => entries.find((e) => e && re.test(String(e.name || "")));
    const chronEntry =
      findEntry(/(?:^|\/)(?:06_Study_Chronicle|Study_Chronicle)\/[^/]*Study Chronicle[^/]*\.md$/i) ||
      findEntry(/Study Chronicle[^/]*\.md$/i) ||
      findEntry(/(?:^|\/)(?:06_Study_Chronicle|Study_Chronicle)\/Stage_Slices\/[^/]+\.md$/i) ||
      findEntry(/(?:^|\/)(?:06_Study_Chronicle|Study_Chronicle)\/(?!.*Methods_Appendix)[^/]+\.md$/i);
    if (!chronEntry) return null;
    return {
      entryName: String(chronEntry.name || ""),
      fileName: String(chronEntry.name || "").split("/").pop() || "Study Chronicle.md",
      markdown: decodeUtf8Bytes(chronEntry.data),
    };
  }

  function unescapeBasicXml(str) {
    const raw = String(str == null ? "" : str);
    const cdataParts = [];
    const withPlaceholders = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, inner) => {
      const token = `\u0000CDATA${cdataParts.length}\u0000`;
      cdataParts.push(inner);
      return token;
    });
    const decoded = withPlaceholders
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        const cp = parseInt(hex, 16);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const cp = parseInt(dec, 10);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
      })
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    if (!cdataParts.length) return decoded;
    return decoded.replace(/\u0000CDATA(\d+)\u0000/g, (_, idx) => cdataParts[Number(idx)] || "");
  }

  function parseXmlAttrMap(attrText) {
    const out = {};
    const s = String(attrText || "");
    const re = /([A-Za-z_][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(s)) !== null) {
      out[m[1]] = unescapeBasicXml(m[2] !== undefined ? m[2] : m[3]);
    }
    return out;
  }

  function parseInductiveRefiQdaCodesFromXml(xmlText) {
    const raw = String(xmlText || "").trim();
    if (!raw || !/<(?:[a-zA-Z0-9_-]+:)?(?:CodeBook|Project)\b/i.test(raw)) {
      return { isRefiQdaXml: false, isQualitativeStudioOrigin: false, hasTriageSlotHints: false, title: "", origin: "", codes: [], inductiveCodes: [] };
    }
    const rootM = /<(?:[a-zA-Z0-9_-]+:)?(Project|CodeBook)\b([^>]*)>/i.exec(raw);
    const rootAttrs = parseXmlAttrMap(rootM ? rootM[2] : "");
    const origin = String(rootAttrs.origin || "").trim();
    const isQualitativeStudioOrigin = /Qualitative\s+Studio/i.test(origin);
    const title = String(rootAttrs.name || origin || "REFI-QDA Codebook").trim();
    const codesMatch = /<(?:[a-zA-Z0-9_-]+:)?Codes\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?Codes\s*>/i.exec(raw);
    const codesXml = codesMatch ? codesMatch[1] : raw;
    const codes = [];
    const tokenRe = /<(\/?)\s*(?:[a-zA-Z0-9_-]+:)?Code\b([^>]*?)(\/?)>|<(?:[a-zA-Z0-9_-]+:)?Description>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?Description>/gi;
    const stack = [];
    let m;
    while ((m = tokenRe.exec(codesXml)) !== null) {
      if (m[4] !== undefined) {
        const top = stack.length > 0 ? stack[stack.length - 1] : null;
        if (top && !top.description) {
          top.description = unescapeBasicXml(m[4]).trim();
        }
        continue;
      }
      const isClose = m[1] === "/";
      const isSelfClose = m[3] === "/";
      if (isClose) {
        stack.pop();
        continue;
      }
      const attrs = parseXmlAttrMap(m[2]);
      const name = String(attrs.name || "").trim();
      if (!name) {
        if (!isSelfClose) stack.push(null);
        continue;
      }
      let parentRec = null;
      let validDepth = 0;
      for (let si = 0; si < stack.length; si++) {
        if (stack[si]) {
          parentRec = stack[si];
          validDepth++;
        }
      }
      const parentPath = parentRec ? parentRec.path : "";
      const fullPath = parentPath ? `${parentPath}/${name}` : name;
      const rec = {
        guid: String(attrs.guid || fullPath),
        name,
        path: fullPath,
        parentPath,
        depth: validDepth,
        color: attrs.color && /^#[0-9a-f]{6}$/i.test(attrs.color) ? attrs.color.toUpperCase() : "#E879F9",
        description: "",
      };
      codes.push(rec);
      if (!isSelfClose) stack.push(rec);
    }
    const hasTriageSlotHints = codes.some(
      (c) => /^Slot\s+[1-9]\s*[:\-–—]/i.test(c.description || "") || /^slot-[1-9]$/i.test(c.guid || "")
    );
    const isSyntheticTriageCode = (c) => {
      if (isQualitativeStudioOrigin) return false;
      const g = String(c.guid || "").toLowerCase();
      const n = String(c.name || "");
      const d = String(c.description || "");
      if (/^slot-[1-9]$/.test(g)) return true;
      if (/^Slot\s+[1-9]\s*[:\-–—]/i.test(d)) return true;
      if (/^Objective:\s+/i.test(n) || /^\[Research Objective\]/i.test(d)) return true;
      return false;
    };
    const inductiveCodes = hasTriageSlotHints && !isQualitativeStudioOrigin
      ? []
      : codes.filter((c) => !isSyntheticTriageCode(c));
    return {
      isRefiQdaXml: true,
      isQualitativeStudioOrigin,
      hasTriageSlotHints,
      title,
      origin,
      codes,
      inductiveCodes,
    };
  }

  function parseQualitativeCodebookMarkdown(mdText) {
    const raw = String(mdText || "");
    if (!/Qualitative\s+Studio[\s\S]{0,120}Codebook/i.test(raw)) return null;
    const codes = [];
    const lines = raw.split(/\r?\n/);
    for (const ln of lines) {
      const m = /^\|\s*(?:`#([^`|]+)`|#([^`|\s]+))\s*\|\s*`?(#[0-9A-Fa-f]{6})`?\s*\|\s*\d+\s*\|\s*\d+\s*\|\s*(.*?)\s*\|$/.exec(ln.trim());
      if (!m) continue;
      const path = (m[1] || m[2] || "").trim().replace(/^#+/, "");
      if (!path) continue;
      const parts = path.split("/").filter(Boolean);
      const desc = m[4].trim() === "—" ? "" : m[4].trim().replace(/\\\|/g, "|");
      codes.push({
        guid: `qs-md-${path.toLowerCase()}`,
        name: parts[parts.length - 1] || path,
        path,
        parentPath: parts.length > 1 ? parts.slice(0, -1).join("/") : "",
        depth: Math.max(0, parts.length - 1),
        color: m[3].toUpperCase(),
        description: desc,
      });
    }
    if (!codes.length) return null;
    // Build flat/nested REFI-QDA 1.0 XML so downstream Qualitative Studio / Zotero save receives standard .qdc XML
    const byPath = new Map();
    const roots = [];
    for (const c of codes) {
      const parts = c.path.split("/").filter(Boolean);
      let curPath = "";
      let parentNode = null;
      for (let i = 0; i < parts.length; i++) {
        curPath = curPath ? `${curPath}/${parts[i]}` : parts[i];
        const key = curPath.toLowerCase();
        if (!byPath.has(key)) {
          const isLeaf = i === parts.length - 1;
          const n = {
            guid: isLeaf ? c.guid : `qs-md-${key}`,
            name: parts[i],
            path: curPath,
            color: isLeaf ? c.color : "#E879F9",
            description: isLeaf ? c.description : "",
            children: [],
          };
          byPath.set(key, n);
          if (parentNode) parentNode.children.push(n);
          else roots.push(n);
        } else if (i === parts.length - 1) {
          const ex = byPath.get(key);
          ex.color = c.color || ex.color;
          ex.description = c.description || ex.description;
        }
        parentNode = byPath.get(key);
      }
    }
    const emitXml = (nodes, indent, out) => {
      for (const n of nodes) {
        if (!n.children.length && !n.description) {
          out.push(`${indent}<Code guid="${escapeXml(n.guid)}" name="${escapeXml(n.name)}" isCodable="true" color="${escapeXml(n.color)}"/>`);
        } else {
          out.push(`${indent}<Code guid="${escapeXml(n.guid)}" name="${escapeXml(n.name)}" isCodable="true" color="${escapeXml(n.color)}">`);
          if (n.description) out.push(`${indent}  <Description>${escapeXml(n.description)}</Description>`);
          if (n.children.length) emitXml(n.children, indent + "  ", out);
          out.push(`${indent}</Code>`);
        }
      }
    };
    const xmlLines = [];
    emitXml(roots, "    ", xmlLines);
    const xml = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<CodeBook xmlns="urn:QDA-XML:codebook:1.0" origin="Qualitative Studio (Aporia Atelier)">',
      "  <Codes>",
      ...xmlLines,
      "  </Codes>",
      "</CodeBook>",
      "",
    ].join("\n");
    return { codes, xml };
  }

  function parseColleagueImportPayload(input, { triageCore = null } = {}) {
    if (input == null) throw new Error("Empty import payload");

    // Binary ZIP (.zip Colleague Share Kit OR .qdpx REFI-QDA archive)
    const isBinary =
      (ArrayBuffer.isView && ArrayBuffer.isView(input)) ||
      Object.prototype.toString.call(input) === "[object ArrayBuffer]";

    if (isBinary) {
      const bytes = ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : new Uint8Array(input);
      if (!triageCore || typeof triageCore.readZipEntries !== "function") {
        throw new Error("triageCore.readZipEntries is required to inspect binary .zip / .qdpx archives");
      }
      if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
        throw new Error(
          "This file is a PDF document (.pdf) and is not a valid .zip or .qdpx archive. Choose a Colleague Share Kit (.zip), REFI-QDA (.qdpx/.qdc), Methodology Pack (.md), or Palette (.json)."
        );
      }
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error(
          "This file is not a valid .zip or .qdpx archive (missing ZIP header). Choose a Colleague Share Kit (.zip), REFI-QDA (.qdpx/.qdc), Methodology Pack (.md), or Palette (.json)."
        );
      }
      const zipRes = triageCore.readZipEntries(bytes);
      const entries = Array.isArray(zipRes) ? zipRes : zipRes && Array.isArray(zipRes.entries) ? zipRes.entries : [];
      const findEntry = (re) => entries.find((e) => e && re.test(String(e.name || "")));

      if (findEntry(/^word\/document\.xml$/i)) {
        throw new Error(
          "This is a Microsoft Word (.docx) manuscript, not a Share Kit .zip or .qdpx. To import advisor comments from a .docx, open Evidence Loom → Import .docx Comments."
        );
      }

      const chronExtracted = extractChronicleMarkdownFromZipBytes(bytes, triageCore);
      const bundledChronicleMd = chronExtracted ? chronExtracted.markdown : "";
      const bundledChronicleName = chronExtracted ? chronExtracted.fileName : "";

      // 1. Look for Methodology_Pack.md inside Colleague Share Kit
      const packMdEntry =
        findEntry(/(?:^|\/)Methodology_Pack\.md$/i) ||
        entries.find(
          (e) =>
            e &&
            /\.md$/i.test(String(e.name || "")) &&
            !/(?:^|\/)(?:00_Contents|Contents|00_START_HERE|00_SHARE_KIT_MANIFEST|06_Study_Chronicle|Study_Chronicle)\b|Study Chronicle\.md$|Qualitative_Codebook_Index\.md$/i.test(
              String(e.name || "")
            )
        );
      const palJsonEntry = findEntry(/(?:^|\/)Palette_Only\.json$/i);
      const qualQdcEntry =
        findEntry(/(?:^|\/)Qualitative_Studio_Codebook\.qdc$/i) ||
        entries.find((e) => e && /\.qdc$/i.test(String(e.name || "")) && !/(?:^|\/)Codebook_CAQDAS\.qdc$/i.test(String(e.name || "")));
      const qdcEntry = qualQdcEntry || findEntry(/\.qdc$/i);
      const qdeEntry = findEntry(/(?:^|\/)project\.qde$/i);

      let bundledQualCodes = [];
      let bundledQualXml = "";
      if (qualQdcEntry) {
        const qXml = decodeUtf8Bytes(qualQdcEntry.data);
        const qParsed = parseInductiveRefiQdaCodesFromXml(qXml);
        if (qParsed.inductiveCodes.length > 0) {
          bundledQualCodes = qParsed.inductiveCodes;
          bundledQualXml = qXml;
        }
      } else if (qdeEntry) {
        const qXml = decodeUtf8Bytes(qdeEntry.data);
        const qParsed = parseInductiveRefiQdaCodesFromXml(qXml);
        if (qParsed.inductiveCodes.length > 0) {
          bundledQualCodes = qParsed.inductiveCodes;
          bundledQualXml = qXml;
        }
      }

      if (packMdEntry) {
        const mdText = decodeUtf8Bytes(packMdEntry.data);
        try {
          const parsed = parseColleagueImportPayload(mdText, { triageCore });
          return Object.assign({}, parsed, {
            format: "colleague-zip-kit",
            zipFiles: entries.map((e) => e.name),
            bundledChronicleMd,
            bundledChronicleName,
            qualitativeCodes: bundledQualCodes.length ? bundledQualCodes : parsed.qualitativeCodes || [],
            qualitativeCodebookXml: bundledQualXml || parsed.qualitativeCodebookXml || "",
          });
        } catch (_) {
          // Fall through to .qdc / .json / .qde
        }
      }
      if (qdeEntry) {
        const qdeXml = decodeUtf8Bytes(qdeEntry.data);
        const qParsed = parseInductiveRefiQdaCodesFromXml(qdeXml);
        if (qParsed.isQualitativeStudioOrigin && qParsed.inductiveCodes.length > 0) {
          return {
            format: "refi-qda-qdpx",
            title: qParsed.title || "Qualitative Studio Project (.qdpx)",
            palette: null,
            objectives: [],
            batchDefaults: null,
            qualitativeCodes: qParsed.inductiveCodes,
            qualitativeCodebookXml: qdeXml,
            zipFiles: entries.map((e) => e.name),
            bundledChronicleMd,
            bundledChronicleName,
          };
        }
        if (typeof triageCore.parseRefiQdaArchive === "function") {
          const qda = triageCore.parseRefiQdaArchive(bytes);
          return {
            format: "refi-qda-qdpx",
            title: qda.title || "REFI-QDA Project Archive",
            palette: qda.palette && qda.palette.slots ? normalizePaletteSlots(qda.palette.slots) : null,
            objectives: normalizeCommandCenterObjectives(qda.objectives || []),
            batchDefaults: null,
            qualitativeCodes: qParsed.inductiveCodes,
            qualitativeCodebookXml: qParsed.inductiveCodes.length ? qdeXml : "",
            zipFiles: entries.map((e) => e.name),
            bundledChronicleMd,
            bundledChronicleName,
          };
        }
      }
      if (qdcEntry) {
        return Object.assign(
          parseColleagueImportPayload(decodeUtf8Bytes(qdcEntry.data), { triageCore }),
          { format: "refi-qda-qdc-zip", zipFiles: entries.map((e) => e.name), bundledChronicleMd, bundledChronicleName }
        );
      }
      if (palJsonEntry) {
        return Object.assign(
          parseColleagueImportPayload(decodeUtf8Bytes(palJsonEntry.data), { triageCore }),
          { format: "palette-json-zip", zipFiles: entries.map((e) => e.name), bundledChronicleMd, bundledChronicleName }
        );
      }
      if (chronExtracted || findEntry(/(?:^|\/)(?:06_Study_Chronicle|Study_Chronicle)\//i) || findEntry(/Study Chronicle\.md$/i)) {
        const err = new Error(
          "This archive contains a Study Chronicle (.md) without a Methodology Pack. Open the Study Chronicle .md in Command Center → Study Chronicle to inspect it safely (Read-Only Inspect Mode)."
        );
        err.code = "WRONG_FILE_STUDY_CHRONICLE";
        if (bundledChronicleMd) err.rawText = bundledChronicleMd;
        throw err;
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

    // Graceful detection when a Study Chronicle, Visual Book, or regular note is selected by mistake
    if (/<!--\s*AA_CHRONICLE_(?:STATE_JSON|SINGLE_META|LEVEL_DATA)/i.test(rawText) || /^aa_chronicle_schema\s*:/m.test(rawText)) {
      const err = new Error(
        "This file is a Study Chronicle (.md), not a Methodology Pack. Open it in Command Center → Study Chronicle to inspect safely in Read-Only Inspect Mode."
      );
      err.code = "WRONG_FILE_STUDY_CHRONICLE";
      throw err;
    }
    if (/excalidraw-plugin:|"type"\s*:\s*"excalidraw"/i.test(rawText)) {
      throw new Error(
        "This file is an Excalidraw Visual Book, not a Methodology Pack (.md). Choose a Share Kit (.zip), Methodology Pack (.md), REFI-QDA (.qdpx/.qdc), or Palette (.json)."
      );
    }

    if (/^tpt_schema\s*:\s*"?tpt-batch-report-v1"?/m.test(rawText) || /^(?:reading_tier|aporia_reading_tier|tpt_reading_tier)\s*:/m.test(rawText)) {
      throw new Error(
        "This file is a Triage Report or Literature Note, not a Methodology Pack (.md). Choose a Share Kit (.zip), Methodology Pack (.md), REFI-QDA (.qdpx/.qdc), or Palette (.json)."
      );
    }

    // Detect Qualitative Studio REFI-QDA 1.0 XML (.qdc / .qde) or Markdown Codebook Index (.md)
    const refiInductive = parseInductiveRefiQdaCodesFromXml(rawText);
    if (refiInductive.isRefiQdaXml && refiInductive.isQualitativeStudioOrigin && refiInductive.inductiveCodes.length > 0) {
      return {
        format: "qualitative-studio-qdc",
        title: refiInductive.title || "Qualitative Studio Inductive Codebook",
        palette: null,
        objectives: [],
        batchDefaults: null,
        qualitativeCodes: refiInductive.inductiveCodes,
        qualitativeCodebookXml: rawText,
      };
    }
    const mdQual = parseQualitativeCodebookMarkdown(rawText);
    if (mdQual && mdQual.codes.length > 0) {
      return {
        format: "qualitative-codebook-md",
        title: "Qualitative Studio Inductive Codebook (.md)",
        palette: null,
        objectives: [],
        batchDefaults: null,
        qualitativeCodes: mdQual.codes,
        qualitativeCodebookXml: mdQual.xml,
      };
    }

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
      let parsed;
      try {
        parsed = triageCore.parseMethodologyPack(rawText);
      } catch (e) {
        if (refiInductive.isRefiQdaXml && refiInductive.inductiveCodes.length > 0) {
          return {
            format: "refi-qda-qdc",
            title: refiInductive.title || "REFI-QDA Inductive Codebook",
            palette: null,
            objectives: [],
            batchDefaults: null,
            qualitativeCodes: refiInductive.inductiveCodes,
            qualitativeCodebookXml: rawText,
          };
        }
        throw new Error(
          "No palette slots or Research Objectives were found in this file. Choose a Colleague Share Kit (.zip), Methodology Pack (.md), REFI-QDA (.qdpx/.qdc), or Palette (.json)."
        );
      }
      const palSlots = parsed.palette && Array.isArray(parsed.palette.slots) && parsed.palette.slots.length
        ? normalizePaletteSlots(parsed.palette.slots)
        : null;
      const normObjs = normalizeCommandCenterObjectives(parsed.objectives || []);
      if (!palSlots && !normObjs.length && !extractedBatchDefaults && !refiInductive.inductiveCodes.length) {
        throw new Error(
          "No palette slots or Research Objectives were found in this Markdown note. Choose a Colleague Share Kit (.zip), Methodology Pack (.md), REFI-QDA (.qdpx/.qdc), or Palette (.json)."
        );
      }
      return {
        format: parsed.kind || "methodology-pack",
        title: parsed.title || "Imported Methodology Pack",
        palette: palSlots,
        objectives: normObjs,
        batchDefaults: extractedBatchDefaults,
        qualitativeCodes: refiInductive.inductiveCodes,
        qualitativeCodebookXml: refiInductive.inductiveCodes.length ? rawText : "",
      };
    }

    if (refiInductive.isRefiQdaXml && refiInductive.inductiveCodes.length > 0) {
      return {
        format: "refi-qda-qdc",
        title: refiInductive.title || "REFI-QDA Inductive Codebook",
        palette: null,
        objectives: [],
        batchDefaults: null,
        qualitativeCodes: refiInductive.inductiveCodes,
        qualitativeCodebookXml: rawText,
      };
    }

    // Minimal pure fallback JSON parser if triageCore is not supplied
    let obj;
    try {
      obj = JSON.parse(rawText);
    } catch (_) {
      throw new Error(
        "Could not recognize a Methodology Pack, REFI-QDA codebook, or Palette JSON in this file. Choose a .zip Share Kit, .md Methodology Pack, .qdpx/.qdc, or .json palette."
      );
    }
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

  function synthesizeQualitativeCodebookMarkdownIndex(codes, { title = "Qualitative Studio — Inductive Hierarchical Codebook" } = {}) {
    const list = Array.isArray(codes) ? codes : [];
    if (!list.length) return "";
    const lines = [
      `# ${String(title || "Qualitative Studio — Inductive Hierarchical Codebook").trim()}`,
      "",
      "| Code Path | Color | Direct | Subtree | Description |",
      "| :--- | :---: | :---: | :---: | :--- |",
    ];
    for (const c of list) {
      if (!c || (!c.path && !c.name)) continue;
      const cleanPath = String(c.path || c.name).replace(/^#+/, "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
      if (!cleanPath) continue;
      const hex = validHex(c.color, "#E879F9").toUpperCase();
      const direct = Math.max(0, Number(c.directCount || 0) || 0);
      const subtree = Math.max(direct, Number(c.subtreeCount || direct) || 0);
      const desc = String(c.description || "").replace(/\r?\n/g, " ").replace(/\|/g, "\\|").trim() || "—";
      lines.push(`| \`#${cleanPath}\` | \`${hex}\` | ${direct} | ${subtree} | ${desc} |`);
    }
    if (lines.length <= 4) return "";
    lines.push("");
    return lines.join("\n");
  }

  function diffInductiveQualitativeCodes(currentCodesInput, incomingCodesInput, { incomingHasCodebook = false } = {}) {
    const normCodeList = (raw) => {
      if (typeof raw === "string" && raw.trim()) {
        const parsedXml = parseInductiveRefiQdaCodesFromXml(raw);
        if (parsedXml.isRefiQdaXml && parsedXml.inductiveCodes.length) raw = parsedXml.inductiveCodes;
        else {
          const parsedMd = parseQualitativeCodebookMarkdown(raw);
          raw = parsedMd && Array.isArray(parsedMd.codes) ? parsedMd.codes : [];
        }
      }
      const arr = Array.isArray(raw) ? raw : [];
      const out = [];
      const seen = new Set();
      for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        const cleanPath = String(item.path || item.name || "")
          .replace(/^#+/, "")
          .replace(/\\/g, "/")
          .replace(/^\/+|\/+$/g, "")
          .trim();
        if (!cleanPath) continue;
        const keyPath = cleanPath.toLowerCase();
        if (seen.has(keyPath)) continue;
        seen.add(keyPath);
        const parts = cleanPath.split("/").filter(Boolean);
        const guid = String(item.guid || "").trim();
        const isSyntheticGuid = !guid || guid.toLowerCase() === keyPath || /^qs-md-/i.test(guid);
        out.push({
          guid: guid || cleanPath,
          isSyntheticGuid,
          name: parts[parts.length - 1] || cleanPath,
          path: cleanPath,
          keyPath,
          parentPath: parts.length > 1 ? parts.slice(0, -1).join("/") : "",
          depth: Math.max(0, parts.length - 1),
          color: validHex(item.color, "#E879F9").toUpperCase(),
          description: String(item.description || "").trim(),
        });
      }
      return out;
    };

    const curList = normCodeList(currentCodesInput);
    const incList = normCodeList(incomingCodesInput);
    const hasIncoming = Boolean(incomingHasCodebook || incList.length > 0);
    if (!hasIncoming) {
      return {
        items: [],
        counts: { added: 0, renamed: 0, recolored: 0, redefined: 0, deleted: 0, unchanged: 0, totalChanges: 0 },
      };
    }

    const curByGuid = new Map();
    const curByPath = new Map();
    for (const c of curList) {
      if (!c.isSyntheticGuid && !curByGuid.has(c.guid)) curByGuid.set(c.guid, c);
      curByPath.set(c.keyPath, c);
    }

    const matchedCurPaths = new Set();
    const matchedIncToCur = new Map();
    // Pass 1: exact non-synthetic GUID matches first so new codes at old paths cannot steal an existing GUID
    for (let i = 0; i < incList.length; i++) {
      const inc = incList[i];
      if (!inc.isSyntheticGuid && curByGuid.has(inc.guid)) {
        const cand = curByGuid.get(inc.guid);
        if (!matchedCurPaths.has(cand.keyPath)) {
          matchedCurPaths.add(cand.keyPath);
          matchedIncToCur.set(i, cand);
        }
      }
    }
    // Pass 2: match remaining incoming codes by exact case-insensitive path
    for (let i = 0; i < incList.length; i++) {
      if (matchedIncToCur.has(i)) continue;
      const inc = incList[i];
      if (curByPath.has(inc.keyPath)) {
        const cand = curByPath.get(inc.keyPath);
        if (!matchedCurPaths.has(cand.keyPath)) {
          matchedCurPaths.add(cand.keyPath);
          matchedIncToCur.set(i, cand);
        }
      }
    }

    const items = [];
    const counts = { added: 0, renamed: 0, recolored: 0, redefined: 0, deleted: 0, unchanged: 0, totalChanges: 0 };

    for (let i = 0; i < incList.length; i++) {
      const inc = incList[i];
      const cur = matchedIncToCur.get(i) || null;

      if (!cur) {
        counts.added += 1;
        items.push({
          key: `qdc:${inc.keyPath}`,
          guid: inc.guid,
          name: inc.name,
          path: inc.path,
          previousPath: "",
          depth: inc.depth,
          color: inc.color,
          previousColor: "",
          description: inc.description,
          previousDescription: "",
          status: "added",
          changedFields: ["added"],
          current: null,
          incoming: cloneDeep(inc),
        });
        continue;
      }

      const pathDiff = cur.path !== inc.path;
      const colorDiff = cur.color !== inc.color;
      const descDiff = cur.description !== inc.description;
      const changedFields = [];
      if (pathDiff) changedFields.push("path");
      if (colorDiff) changedFields.push("color");
      if (descDiff) changedFields.push("description");

      let status = "unchanged";
      if (pathDiff) {
        status = "renamed";
        counts.renamed += 1;
      } else if (colorDiff) {
        status = "recolored";
        counts.recolored += 1;
      } else if (descDiff) {
        status = "redefined";
        counts.redefined += 1;
      } else {
        counts.unchanged += 1;
      }

      items.push({
        key: `qdc:${inc.keyPath}`,
        guid: inc.guid,
        name: inc.name,
        path: inc.path,
        previousPath: cur.path,
        depth: inc.depth,
        color: inc.color,
        previousColor: cur.color,
        description: inc.description,
        previousDescription: cur.description,
        status,
        changedFields,
        current: cloneDeep(cur),
        incoming: cloneDeep(inc),
      });
    }

    for (const cur of curList) {
      if (matchedCurPaths.has(cur.keyPath)) continue;
      counts.deleted += 1;
      items.push({
        key: `qdc:${cur.keyPath}`,
        guid: cur.guid,
        name: cur.name,
        path: cur.path,
        previousPath: cur.path,
        depth: cur.depth,
        color: cur.color,
        previousColor: cur.color,
        description: cur.description,
        previousDescription: cur.description,
        status: "deleted",
        changedFields: ["deleted"],
        current: cloneDeep(cur),
        incoming: null,
      });
    }

    items.sort((a, b) => a.path.localeCompare(b.path, undefined, { sensitivity: "base" }));
    counts.totalChanges = counts.added + counts.renamed + counts.recolored + counts.redefined + counts.deleted;
    return { items, counts };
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

    const qualCodes = Array.isArray(inc.qualitativeCodes) ? cloneDeep(inc.qualitativeCodes) : [];
    const qualXml = typeof inc.qualitativeCodebookXml === "string" ? inc.qualitativeCodebookXml : "";
    const curQualSource =
      currentState && Array.isArray(currentState.qualitativeCodes)
        ? currentState.qualitativeCodes
        : currentState && typeof currentState.qualitativeCodebookXml === "string"
        ? currentState.qualitativeCodebookXml
        : [];
    const incHasQualCodebook = Boolean(
      qualCodes.length > 0 ||
        (qualXml && qualXml.trim()) ||
        /qdc|qualitative-codebook/i.test(String(inc.format || ""))
    );
    const qualDiff = diffInductiveQualitativeCodes(curQualSource, qualCodes.length ? qualCodes : qualXml, {
      incomingHasCodebook: incHasQualCodebook,
    });
    const qualChanges = qualDiff.counts.totalChanges;

    return {
      incomingTitle: String(inc.title || inc.name || "Incoming Pack").trim(),
      incomingFormat: String(inc.format || inc.schema || "methodology-pack").trim(),
      slots: slotDiffs,
      objectives: objectiveDiffs,
      batchDefaults: inc.batchDefaults ? normalizeBatchDefaults(inc.batchDefaults) : null,
      qualitativeCodes: qualCodes,
      qualitativeCodebookXml: qualXml,
      qualitativeCodeDiffs: qualDiff.items,
      qualitativeDiffSummary: qualDiff.counts,
      summary: {
        slotChanges,
        objectiveChanges,
        newObjectives,
        modifiedObjectives,
        qualitativeCodeCount: qualCodes.length,
        qualitativeChanges: qualChanges,
        qualitativeAdded: qualDiff.counts.added,
        qualitativeRenamed: qualDiff.counts.renamed,
        qualitativeRecolored: qualDiff.counts.recolored,
        qualitativeRedefined: qualDiff.counts.redefined,
        qualitativeDeleted: qualDiff.counts.deleted,
        totalChanges: slotChanges + objectiveChanges + qualChanges,
        hasChanges: slotChanges + objectiveChanges + qualChanges > 0 || qualCodes.length > 0,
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
    if (Array.isArray(selectedIds) || (selectedIds && typeof selectedIds[Symbol.iterator] === "function" && typeof selectedIds !== "string")) {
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
  const UNIX_SEG_NO_SPACE = "[^\\s\"'`<>|),;{}/\\\\]+";
  const UNIX_DIR_SPACED = "[^\\s\"'`<>|),;{}/\\\\:.]+(?: [^\\s\"'`<>|),;{}/\\\\:.]+){1,5}/";
  const UNIX_DIR_SEG = "(?:" + UNIX_DIR_SPACED + "|" + UNIX_SEG_NO_SPACE + "/)";
  const UNIX_FILE_SPACED = "[^\\s\"'`<>|),;{}/\\\\:.]+(?: [^\\s\"'`<>|),;{}/\\\\:.]+){1,5}(?:\\.[A-Za-z0-9]{1,12}){1,2}(?=[\\s\"'`<>|),;{}.!?]|$)";
  const UNIX_TAIL = "(?:" + UNIX_FILE_SPACED + "|" + UNIX_SEG_NO_SPACE + ")";
  const RX_UNIX_HOME = new RegExp(
    "/(?:var/home|home|Users|root|run/media|media|mnt)/(?:(?:" + UNIX_DIR_SEG + ")+(?:" + UNIX_TAIL + ")?|" + UNIX_TAIL + ")",
    "gi"
  );
  const TILDE_DIR_SEG = "(?:[^\\s\"'`<>|),;{}/\\\\:.]+(?: [^\\s\"'`<>|),;{}/\\\\:.]+){1,5}|" + UNIX_SEG_NO_SPACE + ")[\\\\/]";
  const RX_TILDE_HOME = new RegExp(
    "(^|[\\s\"'`<>|(\\[{:,;=])~[\\\\/](?:(?:" + TILDE_DIR_SEG + ")+(?:" + UNIX_TAIL + ")?|" + UNIX_TAIL + ")",
    "gi"
  );
  const WIN_SEG_NO_SPACE = "[^\\s\"'`<>|),;{}/\\\\*?]+";
  const WIN_DIR_SPACED = "[^\\s\"'`<>|),;{}/\\\\*?:.]+(?: [^\\s\"'`<>|),;{}/\\\\*?:.]+){1,5}[\\\\/]";
  const WIN_DIR_SEG = "(?:" + WIN_DIR_SPACED + "|" + WIN_SEG_NO_SPACE + "[\\\\/])";
  const WIN_FILE_SPACED = "[^\\s\"'`<>|),;{}/\\\\*?:.]+(?: [^\\s\"'`<>|),;{}/\\\\*?:.]+){1,5}(?:\\.[A-Za-z0-9]{1,12}){1,2}(?=[\\s\"'`<>|),;{}.!?]|$)";
  const WIN_TAIL = "(?:" + WIN_FILE_SPACED + "|" + WIN_SEG_NO_SPACE + ")";
  const RX_WIN_USER = new RegExp(
    "(?:[A-Za-z]:[\\\\/](?![\\\\/])(?:(?:" + WIN_DIR_SEG + ")+(?:" + WIN_TAIL + ")?|" + WIN_TAIL + ")|\\\\\\\\[A-Za-z0-9._-]+\\\\(?:(?:" + WIN_DIR_SEG + ")+(?:" + WIN_TAIL + ")?|" + WIN_TAIL + "))",
    "gi"
  );
  const RX_FILE_URI = new RegExp("file://[^\\s\"'`<>|),;{}]+", "gi");
  const RX_OBSIDIAN_URI = new RegExp("obsidian://[^\\s\"'`<>|)]+", "gi");
  const RX_API_KEYS = new RegExp(
    "(?:sk-(?:ant-|proj-|or-v1-|live-|test-)?[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|gsk_[0-9A-Za-z_]{20,}|(?:xai|pplx)-[0-9A-Za-z_-]{20,}|hf_[0-9A-Za-z]{20,}|AQ\\.[A-Za-z0-9._-]{20,}|gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\\.eyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}|Bearer\\s+[A-Za-z0-9._-]{16,})",
    "g"
  );
  const RX_IRB_KEY_PATH = new RegExp(
    "(?:[^\\s\"'`<>|),;{}]*_irb_key_local_only(?:/[^\\s\"'`<>|),;{}]*)?|\\bpseudonyms\\.json(?:\\.(?:bak|tmp|old|backup|\\d+))?\\b)",
    "gi"
  );
  const RX_IRB_JSON_PROP_HEAD = new RegExp(
    '"(?:pseudonymMap|pseudonyms|irbShieldRules|participantMap|participantKey|irbKey|irb_key)"\\s*:\\s*([{\\[])',
    "gi"
  );
  const RX_IRB_SCHEMA_PROP = new RegExp('"schema"\\s*:\\s*"aporia-irb-shield-v1"', "gi");
  const SENSITIVE_KEY_RE = /^(?:(?:[a-z0-9_-]*)(?:apikey|api_key|secret|password|privatekey|private_key)|(?:[a-z0-9_-]*)token|pat|github_?pat|[a-z0-9_-]+_pat|authorization|credentials|vaultpath|vault_path|localpath|local_path|lastbatchcheckpoint|_internal|sourcepath|source_path|pseudonymmap|pseudonyms|irbshieldrules|irbkey|irb_key|participantkey|participant_key|participantmap|participant_map|realname|real_name|real|original)$/i;
  const SCRUBBABLE_TEXT_EXT_RE = /\.(?:md|html|htm|svg|json|csv|tsv|txt|qdc|xml|tex|bib|qmd|typ)$/i;

  function findBalancedJsonCloser(text, openIdx) {
    if (openIdx < 0 || openIdx >= text.length) return -1;
    const openCh = text[openIdx];
    if (openCh !== "{" && openCh !== "[") return -1;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = openIdx; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) {
          esc = false;
        } else if (ch === "\\") {
          esc = true;
        } else if (ch === "\"") {
          inStr = false;
        }
        continue;
      }
      if (ch === "\"") {
        inStr = true;
      } else if (ch === "{" || ch === "[") {
        depth++;
      } else if (ch === "}" || ch === "]") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function redactIrbJsonBlocksInString(str, onRedact) {
    let s = String(str || "");
    if (!s) return s;

    // 1. Redact entire JSON objects declaring schema === "aporia-irb-shield-v1"
    if (s.toLowerCase().indexOf("aporia-irb-shield-v1") !== -1) {
      let guard = 0;
      while (guard++ < 32) {
        RX_IRB_SCHEMA_PROP.lastIndex = 0;
        const sm = RX_IRB_SCHEMA_PROP.exec(s);
        if (!sm) break;
        const braceStack = [];
        let inStr = false;
        let esc = false;
        for (let i = 0; i < sm.index; i++) {
          const ch = s[i];
          if (inStr) {
            if (esc) esc = false;
            else if (ch === "\\") esc = true;
            else if (ch === "\"") inStr = false;
            continue;
          }
          if (ch === "\"") inStr = true;
          else if (ch === "{") braceStack.push(i);
          else if (ch === "}" && braceStack.length) braceStack.pop();
        }
        if (braceStack.length) {
          const openIdx = braceStack[braceStack.length - 1];
          const closeIdx = findBalancedJsonCloser(s, openIdx);
          const endIdx = closeIdx !== -1 ? closeIdx + 1 : s.length;
          s = s.slice(0, openIdx) + '{"irb_redacted":"[IRB_LOCAL_ONLY_REDACTED]"}' + s.slice(endIdx);
          if (typeof onRedact === "function") onRedact("Redacted local-only IRB Shield pseudonym store object");
        } else {
          s = s.slice(0, sm.index) + '"irb_redacted":"[IRB_LOCAL_ONLY_REDACTED]"' + s.slice(sm.index + sm[0].length);
          if (typeof onRedact === "function") onRedact("Redacted local-only IRB Shield pseudonym store object");
        }
      }
    }

    // 2. Balanced brace/bracket scan for IRB mapping properties (supports arbitrary nesting)
    let out = "";
    let cursor = 0;
    RX_IRB_JSON_PROP_HEAD.lastIndex = 0;
    let m;
    while ((m = RX_IRB_JSON_PROP_HEAD.exec(s)) !== null) {
      if (m.index < cursor) continue;
      const openIdx = m.index + m[0].length - 1;
      const closeIdx = findBalancedJsonCloser(s, openIdx);
      let endIdx;
      if (closeIdx !== -1) {
        endIdx = closeIdx + 1;
      } else {
        const fenceIdx = s.indexOf("```", openIdx);
        endIdx = fenceIdx !== -1 ? fenceIdx : s.length;
      }
      out += s.slice(cursor, m.index) + '"irb_redacted":"[IRB_LOCAL_ONLY_REDACTED]"';
      cursor = endIdx;
      RX_IRB_JSON_PROP_HEAD.lastIndex = cursor;
      if (typeof onRedact === "function") onRedact("Redacted IRB pseudonym mapping block");
    }
    if (cursor === 0) return s;
    return out + s.slice(cursor);
  }

  function isIrbLocalOnlyPath(pathOrName) {
    let raw = String(pathOrName || "").trim();
    if (!raw) return false;
    for (let i = 0; i < 4; i++) {
      try {
        const dec = decodeURIComponent(raw);
        if (dec === raw) break;
        raw = dec;
      } catch (_) {
        const partial = raw.replace(/%([0-9A-Fa-f]{2})/g, (m, hex) => {
          const code = parseInt(hex, 16);
          return code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : m;
        });
        if (partial === raw) break;
        raw = partial;
      }
    }
    const p = raw.replace(/[?#].*$/, "").replace(/\\/g, "/").trim().toLowerCase();
    if (!p) return false;
    return (
      p.indexOf("_irb_key_local_only") !== -1 ||
      /(?:^|\/)pseudonyms\.json(?:\.(?:bak|tmp|old|backup|\d+))?$/.test(p) ||
      /irb[-_]?key/.test(p)
    );
  }

  const COMMON_ACADEMIC_VAULT_WORDS = new Set([
    "phd", "edd", "md", "ma", "ms", "msc", "ba", "bs", "bsc", "mfa", "jd", "llm",
    "dev", "test", "qa", "work", "main", "home", "docs", "doc", "notes", "note",
    "vault", "research", "study", "studies", "thesis", "dissertation", "paper", "papers",
    "manuscript", "manuscripts", "draft", "drafts", "literature", "knowledge", "library",
    "archive", "project", "projects", "lab", "science", "academic", "scholar", "university",
    "art", "law", "bio", "med", "psych", "psychology", "history", "philosophy", "book", "books",
  ]);

  function isDistinctiveVaultIdentifier(cleanVault) {
    if (!cleanVault || cleanVault.length < 6) return false;
    const low = cleanVault.toLowerCase();
    if (COMMON_ACADEMIC_VAULT_WORDS.has(low)) return false;
    // Multi-token, CamelCase, digits, or non-generic custom names (e.g. PrivateVault, SecretVault, Smith_Lab_2026)
    return true;
  }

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
    const escapedVault = cleanVault ? cleanVault.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "";
    const vaultPathRx = cleanVault && cleanVault.length >= 2
      ? new RegExp(`([/\\\\]Vault[/\\\\])${escapedVault}(?=[/\\\\\"'\`\\s)|,;]|$)`, "gi")
      : null;
    const vaultQueryRx = cleanVault && cleanVault.length >= 2
      ? new RegExp(`([?&]vault=)(?:${escapedVault}|${encodeURIComponent(cleanVault).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?=[&#\"'\`\\s)|,;]|$)`, "gi")
      : null;
    const vaultFrontmatterRx = cleanVault && cleanVault.length >= 2
      ? new RegExp(`^(\\s*["']?(?:vault|vault_name|vaultName)["']?\\s*:\\s*["']?)${escapedVault}(["']?\\s*,?\\s*)$`, "gim")
      : null;
    const vaultJsonFieldRx = cleanVault && cleanVault.length >= 2
      ? new RegExp(`(["'](?:vault|vault_name|vaultName)["']\\s*:\\s*["'])${escapedVault}(["'])(?=\\s*[,}\\]\\r\\n]|$)`, "gi")
      : null;
    const distinctiveVaultRx = isDistinctiveVaultIdentifier(cleanVault)
      ? new RegExp(`\\b${escapedVault}\\b`, "gi")
      : null;

    const scrubString = (str) => {
      let s = String(str);
      s = s.replace(RX_API_KEYS, () => {
        strippedCount++;
        addWarning("Stripped credential/API token string");
        return "[REDACTED_KEY]";
      });
      s = s.replace(RX_IRB_KEY_PATH, () => {
        strippedCount++;
        addWarning("Redacted local-only IRB key path reference");
        return "[IRB_LOCAL_ONLY_REDACTED]";
      });
      s = redactIrbJsonBlocksInString(s, (warnMsg) => {
        strippedCount++;
        addWarning(warnMsg);
      });
      s = s.replace(RX_UNIX_HOME, () => {
        strippedCount++;
        addWarning("Stripped local Unix user path");
        return "[LOCAL_PATH]";
      });
      s = s.replace(RX_TILDE_HOME, (_m, p1) => {
        strippedCount++;
        addWarning("Stripped local home (~/) path");
        return `${p1}[LOCAL_PATH]`;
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
      if (vaultPathRx) {
        s = s.replace(vaultPathRx, (_m, p1) => {
          strippedCount++;
          addWarning("Stripped local vault directory path");
          return `${p1}[VAULT]`;
        });
      }
      if (vaultQueryRx) {
        s = s.replace(vaultQueryRx, (_m, p1) => {
          strippedCount++;
          addWarning("Stripped local vault URI query parameter");
          return `${p1}[VAULT]`;
        });
      }
      if (vaultFrontmatterRx) {
        s = s.replace(vaultFrontmatterRx, (_m, p1, p2) => {
          strippedCount++;
          addWarning("Stripped frontmatter vault field");
          return `${p1}[VAULT]${p2}`;
        });
      }
      if (vaultJsonFieldRx) {
        s = s.replace(vaultJsonFieldRx, (_m, p1, p2) => {
          strippedCount++;
          addWarning("Stripped JSON vault metadata field");
          return `${p1}[VAULT]${p2}`;
        });
      }
      if (distinctiveVaultRx) {
        s = s.replace(distinctiveVaultRx, () => {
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
      return s;
    };

    const walk = (node, keyName = "") => {
      if (node == null) return node;
      if (typeof node === "string") return scrubString(node);
      if (typeof node !== "object") return node;
      if (Array.isArray(node)) {
        return node.map((item) => walk(item, ""));
      }
      if (typeof node.schema === "string" && node.schema.trim().toLowerCase() === "aporia-irb-shield-v1") {
        strippedCount++;
        addWarning("Redacted local-only IRB Shield pseudonym store object");
        return { irb_redacted: "[IRB_LOCAL_ONLY_REDACTED]" };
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
        if (/^(?:vault|vaultName|vault_name)$/i.test(k) && typeof node[k] === "string" && node[k].trim()) {
          strippedCount++;
          addWarning("Stripped local vault name metadata");
          out[k] = "[VAULT]";
          continue;
        }
        if (k === "scopeLabel" && cleanVault && typeof node[k] === "string" && node[k].trim().toLowerCase() === cleanVault.toLowerCase()) {
          strippedCount++;
          addWarning("Generalized local vault root scope label");
          out[k] = "Workspace Corpus";
          continue;
        }
        // In source references, strip local filesystem path and keep only basename/title
        if (keyName === "sources" && k === "path" && typeof node[k] === "string" && node[k].trim()) {
          strippedCount++;
          addWarning("Stripped local source file path from objective reference");
          out.path = "";
          continue;
        }
        if (
          k === "path" &&
          typeof node[k] === "string" &&
          (RX_UNIX_HOME.test(node[k]) || RX_TILDE_HOME.test(node[k]) || RX_WIN_USER.test(node[k]) || isIrbLocalOnlyPath(node[k]))
        ) {
          RX_UNIX_HOME.lastIndex = 0;
          RX_TILDE_HOME.lastIndex = 0;
          RX_WIN_USER.lastIndex = 0;
          strippedCount++;
          addWarning("Stripped local path field");
          out.path = "";
          continue;
        }
        RX_UNIX_HOME.lastIndex = 0;
        RX_TILDE_HOME.lastIndex = 0;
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

  function scrubTextOrJsonContent(rawText, fileName, { vaultName = "" } = {}) {
    const str = String(rawText == null ? "" : rawText);
    if (/\.json$/i.test(String(fileName || ""))) {
      try {
        const parsedObj = JSON.parse(str);
        const cleanedObj = scrubForColleagueShare(parsedObj, { vaultName });
        return {
          text: JSON.stringify(cleanedObj.scrubbed, null, 2) + "\n",
          privacy: cleanedObj,
        };
      } catch (_) {
        const cleaned = scrubForColleagueShare(str, { vaultName });
        return {
          text: String(cleaned.scrubbed == null ? "" : cleaned.scrubbed),
          privacy: cleaned,
        };
      }
    }
    const cleaned = scrubForColleagueShare(str, { vaultName });
    return {
      text: String(cleaned.scrubbed == null ? "" : cleaned.scrubbed),
      privacy: cleaned,
    };
  }

  function scrubPayloadBytesIfText(rawBytes, fileName, { vaultName = "" } = {}) {
    if (!SCRUBBABLE_TEXT_EXT_RE.test(String(fileName || ""))) {
      return { bytes: rawBytes, privacy: null };
    }
    const decoded = decodeUtf8Bytes(rawBytes);
    const cleaned = scrubTextOrJsonContent(decoded, fileName, { vaultName });
    return {
      bytes: encodeUtf8Bytes(cleaned.text),
      privacy: cleaned.privacy,
    };
  }

  function scrubMarkdownString(text, opts = {}) {
    const res = scrubForColleagueShare(String(text == null ? "" : text), opts);
    return {
      text: String(res.scrubbed == null ? "" : res.scrubbed),
      scrubbed: String(res.scrubbed == null ? "" : res.scrubbed),
      strippedCount: res.strippedCount,
      warnings: res.warnings,
      clean: res.clean,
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
      ".cc-chip { display: inline-flex; align-items: center; gap: 5px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-variant-numeric: tabular-nums; font-size: 0.75rem; font-weight: 700; padding: 3px 8px; border-radius: 4.5px; background: var(--surface); border: 1px solid var(--border); color: var(--muted); cursor: default; }",
      ".cc-chip.is-ok { background: var(--ok-bg); color: var(--ok-fg); border-color: var(--ok-bd); }",
      ".cc-chip.is-muted { opacity: 0.65; }",
      ".cc-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }",
      ".cc-btn { border: 1px solid var(--border); background: var(--surface); color: var(--heading); padding: 7px 13px; border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer; }",
      ".cc-btn:hover { border-color: var(--accent); }",
      ".cc-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }",
      ".cc-filter { flex: 1 1 260px; max-width: 420px; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--heading); font-size: 0.9rem; }",
      ".cc-section-title { font-size: 1.15rem; color: var(--heading); margin: 26px 0 12px; display: flex; align-items: center; gap: 8px; }",
      ".cc-ribbon { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 4.5px; background: var(--surface); border: 1px solid var(--border); cursor: default; }",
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
      "    <span>Prepared with Aporia Atelier Command Center · 100% offline standalone handout</span>",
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

  // ── Share Kit Recipes, Global Cart State & .zip Contents Tree Preview ──────

  const SHARE_KIT_RECIPES = [
    {
      id: "advisor_update",
      icon: "🎓",
      label: "Advisor Update",
      shortSubtitle: "Objectives, OLED Brief, Poster, Chronicle & staged studies",
      bays: ["01", "02", "04", "05", "06"],
      baysLabel: "BAYS 01·02·04·05·06",
      accent: "#38bdf8",
      description: "Active Objectives + OLED Progress Brief + Executive Poster + Study Chronicle + staged studies.",
      ingredients: {
        includeObjectives: true,
        includeQdc: false,
        includeHtml: false,
        includeJson: false,
        includeSavedPacks: false,
        includeNlmPrompts: false,
        includeMethodsBoilerplate: false,
        includeExecutivePoster: true,
        includeOledBrief: true,
        includePrismaFunnel: false,
        includeStudyChronicle: true,
        includeChronicleSlices: false,
        includeAssets: true,
      },
    },
    {
      id: "co_coder_irr",
      icon: "🤝",
      label: "Co-Coder IRR Onboarding",
      shortSubtitle: "REFI-QDA .qdc, Palette .json, Handout & blind #coder-* studies",
      bays: ["01", "02", "04"],
      baysLabel: "BAYS 01·02·04",
      accent: "#34d399",
      description: "Codebook .qdc + Palette .json + Active Objectives + OLED Handout + staged studies for blind #coder-* coding.",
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
    },
    {
      id: "peer_review_supplement",
      icon: "📚",
      label: "Peer-Review Methods Supplement",
      shortSubtitle: ".qdc, Methods Protocol, PRISMA, 8 Prompts & L0–L5 Chronicle",
      bays: ["01", "02", "03", "05", "06"],
      baysLabel: "BAYS 01·02·03·05·06",
      accent: "#a78bfa",
      description: "Codebook .qdc + Methods Transparency Boilerplate + PRISMA Funnel + Executive Poster + All 8 NotebookLM Prompts + Study Chronicle & L0–L5 Slices.",
      ingredients: {
        includeObjectives: true,
        includeQdc: true,
        includeHtml: false,
        includeJson: false,
        includeSavedPacks: false,
        includeNlmPrompts: true,
        includeMethodsBoilerplate: true,
        includeExecutivePoster: true,
        includeOledBrief: false,
        includePrismaFunnel: true,
        includeStudyChronicle: true,
        includeChronicleSlices: true,
        includeAssets: false,
      },
    },
    {
      id: "custom_bundle",
      icon: "🗂️",
      label: "Custom Bundle",
      shortSubtitle: "Manual bay switchboard across L0–L5 studios & Global Cart",
      bays: ["01", "02", "03", "04", "05", "06"],
      baysLabel: "MANUAL 01–06",
      accent: "#f59e0b",
      description: "Manual selection of workspace ingredients, study packs, prompts, analytics, Study Chronicle, and staged studies.",
      ingredients: null,
    },
  ];

  function inferResearchAssetStageCode(asset) {
    if (!asset || typeof asset !== "object") return { code: "L2", tone: "l2", label: "Taxonomy Triage" };
    const rawStage = String(asset.stageId || asset.stageCode || "").trim().toLowerCase();
    if (
      rawStage === "l0_5" ||
      rawStage === "l0-l5" ||
      rawStage === "l0–l5" ||
      rawStage === "l0l5" ||
      rawStage === "chronicle" ||
      rawStage === "study_chronicle"
    ) {
      return { code: "L0–L5", tone: "l3", label: "Study Chronicle" };
    }
    if (rawStage === "l0" || rawStage === "sentinel") return { code: "L0", tone: "l0", label: "Library Sentinel" };
    if (rawStage === "zotero") return { code: "L0", tone: "l0", label: "Zotero Desk" };
    if (rawStage === "l1" || rawStage === "notetaker") return { code: "L1", tone: "l1", label: "Taxonomy Note-Taker" };
    if (rawStage === "l15" || rawStage === "l1.5" || rawStage === "qual" || rawStage === "qualitative") return { code: "L1.5", tone: "l15", label: "Qualitative Studio" };
    if (rawStage === "l2" || rawStage === "triage" || rawStage === "radar") return { code: "L2", tone: "l2", label: "Taxonomy Triage" };
    if (rawStage === "l3" || rawStage === "constellation") return { code: "L3", tone: "l3", label: "Constellation" };
    if (rawStage === "l35" || rawStage === "l3.5" || rawStage === "loom") return { code: "L3.5", tone: "l35", label: "Evidence Loom" };
    if (rawStage === "l4" || rawStage === "provenance") return { code: "L4", tone: "l4", label: "Citation Provenance" };
    if (rawStage === "l5" || rawStage === "l5-ai" || rawStage === "l5-fleet" || rawStage === "organon") return { code: "L5", tone: "l5", label: "Atelier Organon" };

    const cat = String(asset.category || "").toLowerCase();
    const fnLow = String(asset.fileName || asset.path || asset.filePath || "").trim().toLowerCase();
    const hay = `${asset.path || ""} ${asset.filePath || ""} ${asset.fileName || ""} ${asset.title || ""} ${asset.collection || ""} ${(Array.isArray(asset.tags) ? asset.tags.join(" ") : "")}`.toLowerCase();
    if (cat === "study_chronicle" || /study[-_\s]?chronicle|aa_chronicle|\bl0[–-]l5\b/.test(hay)) {
      return { code: "L0–L5", tone: "l3", label: "Study Chronicle" };
    }
    if (cat === "refi_qda" || /_qda_exports|qualitative_studio|sankey|cooccurrence|co-occurrence|\.qdpx\b|\.qdc\b/.test(hay)) {
      return { code: "L1.5", tone: "l15", label: "Qualitative Studio" };
    }
    if (cat === "manuscript" || /_manuscripts|evidence[_ -]?loom|r_and_r|response[_ -]?matrix|rebuttal|manuscript|\bchained[\s_-]*l35\b|\.(?:docx|tex|qmd|typ)\b/.test(hay)) {
      return { code: "L3.5", tone: "l35", label: "Evidence Loom" };
    }
    if (/_provenance|provenance[\s_-]+audits|provenance[_ -]?audit|tct_audit|retraction|quote[_ -]?audit/.test(hay)) {
      return { code: "L4", tone: "l4", label: "Citation Provenance" };
    }
    if (/_organon|atelier[_ -]?organon|blueprint|synthesis[_ -]?thread/.test(hay)) {
      return { code: "L5", tone: "l5", label: "Atelier Organon" };
    }
    if (/_constellation|constellation|synthesis_matrix\.base|swanson/.test(hay)) {
      return { code: "L3", tone: "l3", label: "Constellation" };
    }
    if (/sentinel|hygiene|frontier[_ -]?digest|citation[_ -]?chaser/.test(hay)) {
      return { code: "L0", tone: "l0", label: "Library Sentinel" };
    }
    if (/_literature_notes/.test(hay) || /(?:^|[\\/])@[a-z0-9_.:-]+\.md$/i.test(fnLow)) {
      return { code: "L0", tone: "l0", label: "Zotero Desk" };
    }
    if (/digest|notetaker|9-slot[_ -]?card/.test(hay)) {
      return { code: "L1", tone: "l1", label: "Taxonomy Note-Taker" };
    }
    return { code: "L2", tone: "l2", label: "Taxonomy Triage" };
  }

  function renderPackageBuilderTelemetrySVG(
    previewTree,
    { theme = "dark", strippedCount = 0, blockedIrbCount = 0, irbStatus = "", irbTokenCount = 0 } = {}
  ) {
    const isLight = theme === "light";
    const folders = Array.isArray(previewTree && previewTree.folders) ? previewTree.folders : [];
    const totalBays = 6;
    const armedBays = Math.max(
      0,
      Math.min(totalBays, folders.filter((f) => f && Array.isArray(f.files) && f.files.length > 0).length)
    );
    const rawTotal = previewTree && previewTree.totalFiles !== undefined ? Number(previewTree.totalFiles) : 1;
    const totalFiles = Math.max(0, Number.isFinite(rawTotal) ? rawTotal : 0);
    const ratio = totalBays > 0 ? armedBays / totalBays : 0;

    const bg = isLight ? "#f8fafc" : "#070c16";
    const stroke = isLight ? "#cbd5e1" : "#1e293b";
    const track = isLight ? "#e2e8f0" : "#172236";
    const accent = armedBays >= 4 ? (isLight ? "#059669" : "#34d399") : (isLight ? "#0284c7" : "#38bdf8");
    const textMain = isLight ? "#0f172a" : "#f1f5f9";
    const textMuted = isLight ? "#64748b" : "#94a3b8";
    const isCorruptIrb = irbStatus === "corrupt";
    const isActiveIrb = irbStatus === "active";
    const shieldCol = isCorruptIrb
      ? (isLight ? "#b91c1c" : "#f87171")
      : isActiveIrb
      ? (isLight ? "#b45309" : "#fbbf24")
      : (isLight ? "#047857" : "#34d399");
    const shieldBg = isCorruptIrb
      ? (isLight ? "#fee2e2" : "#310d13")
      : isActiveIrb
      ? (isLight ? "#fef3c7" : "#2d1f06")
      : (isLight ? "#d1fae5" : "#062c24");

    // Semi-circle arc from 180 deg (left: x=14, y=54) to 0 deg (right: x=62, y=54), center (38, 54), r=24
    const cx = 38;
    const cy = 54;
    const r = 24;
    const endAngle = Math.PI * (1 - Math.max(0, Math.min(1, ratio)));
    const ex = Number((cx + r * Math.cos(endAngle)).toFixed(2));
    const ey = Number((cy - r * Math.sin(endAngle)).toFixed(2));
    const nx = Number((cx + (r - 5) * Math.cos(endAngle)).toFixed(2));
    const ny = Number((cy - (r - 5) * Math.sin(endAngle)).toFixed(2));

    const tickLines = [];
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (1 - i / 6);
      const x1 = (cx + (r + 2) * Math.cos(a)).toFixed(2);
      const y1 = (cy - (r + 2) * Math.sin(a)).toFixed(2);
      const x2 = (cx + (r + 5) * Math.cos(a)).toFixed(2);
      const y2 = (cy - (r + 5) * Math.sin(a)).toFixed(2);
      const lit = i <= armedBays;
      tickLines.push(
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${lit ? accent : track}" stroke-width="1.4" stroke-linecap="round"/>`
      );
    }

    const activeArc =
      armedBays > 0
        ? `<path d="M ${(cx - r).toFixed(2)} ${cy} A ${r} ${r} 0 0 1 ${ex} ${ey}" fill="none" stroke="${accent}" stroke-width="4.2" stroke-linecap="round"/>`
        : "";
    const scrubNote = isCorruptIrb
      ? "LOCKED"
      : isActiveIrb
      ? `${Math.max(1, Number(irbTokenCount) || 1)} MAP`
      : Number(strippedCount) > 0 || Number(blockedIrbCount) > 0
      ? `${Number(strippedCount) || 0} SCRUB`
      : "0 LEAKS";
    const fullIrbLabel = `IRB · ${scrubNote}`;
    const filesLabel = `${totalFiles} FILE${totalFiles === 1 ? "" : "S"}`;
    const filesFontSize = String(totalFiles).length >= 3 ? "12.4" : "15.0";
    const filesFitAttr = String(totalFiles).length >= 3 ? ' textLength="72" lengthAdjust="spacingAndGlyphs"' : "";
    const irbFitAttr = fullIrbLabel.length >= 12 ? ' textLength="58" lengthAdjust="spacingAndGlyphs"' : "";

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 156 72" width="156" height="72" role="img" aria-label="Package Builder Payload Telemetry: ${armedBays} of 6 bays armed, ${totalFiles} files">`,
      `<rect x="0.5" y="0.5" width="155" height="71" rx="8" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
      `<path d="M ${(cx - r).toFixed(2)} ${cy} A ${r} ${r} 0 0 1 ${(cx + r).toFixed(2)} ${cy}" fill="none" stroke="${track}" stroke-width="4.2" stroke-linecap="round"/>`,
      activeArc,
      tickLines.join(""),
      `<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="${accent}" stroke-width="1.9" stroke-linecap="round"/>`,
      `<circle cx="${cx}" cy="${cy}" r="3" fill="${accent}"/>`,
      `<text x="${cx}" y="66" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="7.5" font-weight="700" fill="${textMuted}">${armedBays}/6 BAYS</text>`,
      `<text x="76" y="18" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="7.5" font-weight="800" letter-spacing="0.6" fill="${textMuted}">FLIGHT PAYLOAD</text>`,
      `<text x="76" y="36" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="${filesFontSize}" font-weight="800" fill="${textMain}"${filesFitAttr}>${filesLabel}</text>`,
      `<rect x="76" y="45" width="75" height="17" rx="4" fill="${shieldBg}" stroke="${shieldCol}" stroke-opacity="0.55" stroke-width="0.9"/>`,
      `<circle cx="83" cy="53.5" r="2.2" fill="${shieldCol}"/>`,
      `<text x="88.5" y="56.2" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="6.8" font-weight="800" fill="${shieldCol}"${irbFitAttr}>${escapeXml(fullIrbLabel)}</text>`,
      `</svg>`,
    ].join("");
  }

  function createDefaultShareKitCart(overrides = {}) {
    const ov = overrides && typeof overrides === "object" ? overrides : {};
    const ovIng = ov.ingredients && typeof ov.ingredients === "object" ? ov.ingredients : {};
    const validRecipe = SHARE_KIT_RECIPES.some((r) => r.id === ov.activeRecipe) ? ov.activeRecipe : "custom_bundle";
    const packScope = ["all", "user", "active"].includes(ov.packScope) ? ov.packScope : "all";
    return {
      activeRecipe: validRecipe,
      stagedAssetIds: [...new Set((Array.isArray(ov.stagedAssetIds) ? ov.stagedAssetIds : []).map((x) => String(x || "").trim()).filter(Boolean))],
      selectedPackIds: [...new Set((Array.isArray(ov.selectedPackIds) ? ov.selectedPackIds : []).map((x) => String(x || "").trim()).filter(Boolean))],
      chronicleSliceLevels: [...new Set((Array.isArray(ov.chronicleSliceLevels) ? ov.chronicleSliceLevels : []).map((x) => String(x || "").trim().toUpperCase()).filter(Boolean))],
      packScope,
      ingredients: {
        includeObjectives: ovIng.includeObjectives !== undefined ? Boolean(ovIng.includeObjectives) : true,
        includeQdc: ovIng.includeQdc !== undefined ? Boolean(ovIng.includeQdc) : true,
        includeHtml: ovIng.includeHtml !== undefined ? Boolean(ovIng.includeHtml) : true,
        includeJson: ovIng.includeJson !== undefined ? Boolean(ovIng.includeJson) : true,
        includeSavedPacks: Boolean(ovIng.includeSavedPacks),
        includeNlmPrompts: Boolean(ovIng.includeNlmPrompts),
        includeMethodsBoilerplate: Boolean(ovIng.includeMethodsBoilerplate),
        includeExecutivePoster: Boolean(ovIng.includeExecutivePoster),
        includeOledBrief: Boolean(ovIng.includeOledBrief),
        includePrismaFunnel: Boolean(ovIng.includePrismaFunnel),
        includeStudyChronicle: Boolean(ovIng.includeStudyChronicle),
        includeChronicleSlices: Boolean(ovIng.includeChronicleSlices),
        includeAssets: ovIng.includeAssets !== undefined ? Boolean(ovIng.includeAssets) : true,
      },
    };
  }

  function applyShareKitRecipe(cartState, recipeId) {
    const base = createDefaultShareKitCart(cartState);
    const rawId = String(recipeId || "").trim().toLowerCase();
    const aliasMap = {
      advisor_briefing: "advisor_update",
      advisor: "advisor_update",
      peer_review_appendix: "peer_review_supplement",
      peer_review: "peer_review_supplement",
      cocoder: "co_coder_irr",
      co_coder: "co_coder_irr",
      custom: "custom_bundle",
      custom_bays: "custom_bundle",
    };
    const resolvedId = aliasMap[rawId] || rawId;
    const matched = resolvedId ? SHARE_KIT_RECIPES.find((r) => r.id === resolvedId) : null;
    const recipe = matched || SHARE_KIT_RECIPES[SHARE_KIT_RECIPES.length - 1];
    const nextIngredients = recipe.ingredients
      ? Object.assign({}, base.ingredients, recipe.ingredients)
      : Object.assign({}, base.ingredients);
    const nextSlices = recipe.ingredients ? [] : base.chronicleSliceLevels.slice();
    return {
      activeRecipe: recipe.id,
      unknownRecipeId: rawId && !matched ? rawId : "",
      stagedAssetIds: base.stagedAssetIds.slice(),
      selectedPackIds: base.selectedPackIds.slice(),
      chronicleSliceLevels: nextSlices,
      packScope: base.packScope,
      ingredients: nextIngredients,
    };
  }

  function stageAssetsInCart(cartState, assetIds) {
    const base = createDefaultShareKitCart(cartState);
    const toAdd = (Array.isArray(assetIds) ? assetIds : [assetIds])
      .map((x) => String(x || "").trim())
      .filter((x) => Boolean(x) && !isIrbLocalOnlyPath(x));
    const nextIds = [...new Set([...base.stagedAssetIds.filter((x) => !isIrbLocalOnlyPath(x)), ...toAdd])];
    return {
      activeRecipe: base.activeRecipe,
      stagedAssetIds: nextIds,
      selectedPackIds: base.selectedPackIds.slice(),
      chronicleSliceLevels: base.chronicleSliceLevels.slice(),
      packScope: base.packScope,
      ingredients: Object.assign({}, base.ingredients, toAdd.length > 0 ? { includeAssets: true } : {}),
    };
  }

  function unstageAssetsFromCart(cartState, assetIds) {
    const base = createDefaultShareKitCart(cartState);
    const removeSet = new Set(
      (Array.isArray(assetIds) ? assetIds : [assetIds]).map((x) => String(x || "").trim()).filter(Boolean)
    );
    return {
      activeRecipe: base.activeRecipe,
      stagedAssetIds: base.stagedAssetIds.filter((id) => !removeSet.has(id)),
      selectedPackIds: base.selectedPackIds.slice(),
      chronicleSliceLevels: base.chronicleSliceLevels.slice(),
      packScope: base.packScope,
      ingredients: Object.assign({}, base.ingredients),
    };
  }

  function toggleChronicleSliceInCart(cartState, levelCode) {
    const base = createDefaultShareKitCart(cartState);
    const lvl = String(levelCode || "").trim().toUpperCase();
    if (!lvl) return base;
    const exists = base.chronicleSliceLevels.includes(lvl);
    const nextLevels = exists
      ? base.chronicleSliceLevels.filter((c) => c !== lvl)
      : [...base.chronicleSliceLevels, lvl];
    return {
      activeRecipe: "custom_bundle",
      stagedAssetIds: base.stagedAssetIds.slice(),
      selectedPackIds: base.selectedPackIds.slice(),
      chronicleSliceLevels: nextLevels,
      packScope: base.packScope,
      ingredients: Object.assign({}, base.ingredients),
    };
  }

  function selectLatestOnlyAssets(assets) {
    const latest = (Array.isArray(assets) ? assets : []).filter(
      (a) => a && typeof a === "object" && !a.isSuperseded && !a.isArchived
    );
    const totalSizeBytes = latest.reduce((acc, a) => acc + Math.max(0, Number(a.sizeBytes || 0)), 0);
    return {
      assets: latest,
      ids: latest.map((a) => String(a.id || "")).filter(Boolean),
      count: latest.length,
      totalSizeBytes,
      totalSizeLabel: formatBytesHuman(totalSizeBytes),
    };
  }

  function summarizeAvailableStudyPacks({ savedPacks = [], vaultPacks = [], builtinPacks = [], activeStudyPackId = "" } = {}) {
    const allPacks = listUnifiedPacks({ savedPacks, vaultPacks, builtinPacks });
    const userPacks = allPacks.filter((p) => !p.builtIn);
    const builtInList = allPacks.filter((p) => p.builtIn);
    const actId = String(activeStudyPackId || "").trim();
    const activePack = actId ? allPacks.find((p) => p.id === actId) || null : null;
    return {
      allPacks,
      userPacks,
      builtinPacks: builtInList,
      activePack,
      totalCount: allPacks.length,
      userCount: userPacks.length,
      builtinCount: builtInList.length,
    };
  }

  function countShareKitCartItems(cartState, { assets = [], recordedChronicleLevels = null } = {}) {
    const base = createDefaultShareKitCart(cartState);
    const ing = base.ingredients;
    const stagedSet = new Set(base.stagedAssetIds.filter((id) => !isIrbLocalOnlyPath(id)));
    const matchedAssets = (Array.isArray(assets) ? assets : []).filter((a) => a && !isIrbLocalOnlyPath(a.path || a.fileName || a.id) && stagedSet.has(String(a.id || "")));
    const stagedAssetsBytes = matchedAssets.reduce((acc, a) => acc + Math.max(0, Number(a.sizeBytes || 0)), 0);
    const stagedAssetsCount = matchedAssets.length || stagedSet.size;
    const ingFlags = [
      ing.includeQdc,
      ing.includeHtml,
      ing.includeJson,
      ing.includeSavedPacks,
      ing.includeNlmPrompts,
      ing.includeMethodsBoilerplate,
      ing.includeExecutivePoster,
      ing.includeOledBrief,
      ing.includePrismaFunnel,
      ing.includeStudyChronicle,
    ];
    let sliceIngredientCount = 0;
    let stagedChronicleSlicesCount = base.chronicleSliceLevels.length;
    if (ing.includeChronicleSlices) {
      if (Array.isArray(recordedChronicleLevels)) {
        const union = new Set([
          ...recordedChronicleLevels.map((x) => String(x || "").trim().toUpperCase()).filter(Boolean),
          ...base.chronicleSliceLevels,
        ]);
        stagedChronicleSlicesCount = union.size;
        sliceIngredientCount = Math.max(1, union.size);
      } else {
        sliceIngredientCount = 1 + base.chronicleSliceLevels.length;
      }
    } else {
      sliceIngredientCount = base.chronicleSliceLevels.length;
    }
    const stagedIngredientsCount = ingFlags.filter(Boolean).length + sliceIngredientCount;
    return {
      stagedAssetsCount,
      matchedAssetsCount: matchedAssets.length,
      stagedAssetsBytes,
      stagedAssetsSizeLabel: formatBytesHuman(stagedAssetsBytes),
      stagedChronicleSlicesCount,
      stagedIngredientsCount,
      totalStagedCount: stagedAssetsCount + stagedIngredientsCount,
    };
  }

  function allocateUniqueZipPath(seenLower, folderPrefix, rawFileName, fallback = "item.txt") {
    const safeLeaf = sanitizeArchiveEntryName(rawFileName, fallback);
    const base = folderPrefix ? `${folderPrefix}/${safeLeaf}` : safeLeaf;
    let candidate = base;
    let seq = 2;
    while (seenLower.has(candidate.toLowerCase())) {
      const dot = base.lastIndexOf(".");
      candidate = dot > (folderPrefix ? folderPrefix.length + 1 : 0)
        ? `${base.slice(0, dot)}_${seq}${base.slice(dot)}`
        : `${base}_${seq}`;
      seq++;
    }
    seenLower.add(candidate.toLowerCase());
    return candidate;
  }

  function formatObjectiveStandaloneMD(obj, dateStr) {
    const norm = normalizeCommandCenterObjective(obj, 0);
    if (!norm) return "";
    const lines = [
      "---",
      `objective_id: "${norm.id.replace(/"/g, '\\"')}"`,
      `name: "${norm.name.replace(/"/g, '\\"')}"`,
      `version: "${norm.version.replace(/"/g, '\\"')}"`,
      `color: "${norm.color}"`,
      `updated: "${dateStr}"`,
      "---",
      "",
      `# ${norm.name} (v${norm.version})`,
      "",
    ];
    if (norm.studyTag) lines.push(`**Study Tag:** ${norm.studyTag}`, "");
    if (norm.objective) lines.push(`## Overarching Goal`, "", norm.objective, "");
    if (norm.lensEntries.length) {
      lines.push("## Analytical Lenses", "");
      for (const l of norm.lensEntries) {
        lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
      }
      lines.push("");
    }
    if (norm.contextBrief) lines.push("## Primed Framework Brief", "", norm.contextBrief, "");
    if (norm.boundaryCriteria) lines.push("## Boundary & Scope Criteria", "", norm.boundaryCriteria, "");
    return lines.join("\n");
  }

  function buildShareKitZipPreviewTree(
    pack,
    {
      dateISO = "",
      includeObjectives = true,
      includeQdc = true,
      includeHtml = true,
      includeJson = true,
      includeMethodsBoilerplate = false,
      extraPacks = [],
      includeNlmPrompts = false,
      notebookLMPrompts = [],
      selectedAssets = [],
      extraAssets = [],
      includeExecutivePoster = false,
      includeOledBrief = false,
      includePrismaFunnel = false,
      analyticsFiles = null,
      includeStudyChronicle = false,
      includeChronicleSlices = false,
      chronicleSliceLevels = [],
      chronicleStudyName = "",
      chronicleFiles = null,
      qualitativeCodebook = null,
    } = {}
  ) {
    const norm = normalizeStudyPack(pack) || createStudyPackFromWorkspace({});
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const seen = new Set(["00_contents.md"]);

    const folders = [
      { id: "codebook", path: "/01_Codebook/", label: "01_Codebook", files: [] },
      { id: "objectives", path: "/02_Objectives/", label: "02_Objectives", files: [] },
      { id: "prompts", path: "/03_Prompts/", label: "03_Prompts", files: [] },
      { id: "studies", path: "/04_Triaged_Studies/", label: "04_Triaged_Studies", files: [] },
      { id: "analytics", path: "/05_Analytics/", label: "05_Analytics", files: [] },
      { id: "chronicle", path: "/06_Study_Chronicle/", label: "06_Study_Chronicle", files: [] },
    ];
    const byId = Object.fromEntries(folders.map((f) => [f.id, f]));
    let estimatedBytes = 2400; // 00_Contents.md

    const pushFile = (folderKey, subFolder, rawName, sizeBytes = 0, fallback = "item.txt") => {
      const fObj = byId[folderKey];
      const prefix = subFolder ? `${fObj.label}/${subFolder}` : fObj.label;
      const fullPath = allocateUniqueZipPath(seen, prefix, rawName, fallback);
      const sz = Math.max(0, Number(sizeBytes || 0));
      estimatedBytes += sz;
      fObj.files.push({
        name: fullPath.slice(fObj.label.length + 1),
        fullPath,
        sizeBytes: sz,
        sizeLabel: sz > 0 ? formatBytesHuman(sz) : "",
      });
    };

    // 01_Codebook
    pushFile("codebook", "", "Methodology_Pack.md", 4200);
    if (includeQdc) {
      pushFile("codebook", "", "Codebook_CAQDAS.qdc", 3600);
      if (
        qualitativeCodebook &&
        typeof qualitativeCodebook.qdcXml === "string" &&
        qualitativeCodebook.qdcXml.trim() &&
        (Number(qualitativeCodebook.codeCount) > 0 || /<Code\b/i.test(qualitativeCodebook.qdcXml))
      ) {
        pushFile("codebook", "", "Qualitative_Studio_Codebook.qdc", encodeUtf8Bytes(qualitativeCodebook.qdcXml).length);
        const previewMdIdx =
          typeof qualitativeCodebook.markdownIndex === "string" && qualitativeCodebook.markdownIndex.trim()
            ? qualitativeCodebook.markdownIndex
            : synthesizeQualitativeCodebookMarkdownIndex(
                parseInductiveRefiQdaCodesFromXml(qualitativeCodebook.qdcXml).inductiveCodes
              );
        if (previewMdIdx) {
          pushFile("codebook", "", "Qualitative_Codebook_Index.md", encodeUtf8Bytes(previewMdIdx).length);
        }
      }
    }
    if (includeHtml) pushFile("codebook", "", "Methodology_Handout.html", 18500);
    if (includeJson) pushFile("codebook", "", "Palette_Only.json", 1400);
    if (includeMethodsBoilerplate) pushFile("codebook", "", "Methods_Coding_Protocol.md", 5100);

    // 02_Objectives
    if (includeObjectives) {
      for (const obj of (norm.objectives || []).filter((o) => o && !o.archived)) {
        const stem = sanitizeArchiveEntryName(obj.name || obj.id || "Objective", "Objective").replace(/\.md$/i, "");
        pushFile("objectives", "", `${stem}.md`, 2400);
      }
    }
    for (const spRaw of Array.isArray(extraPacks) ? extraPacks : []) {
      const spNorm = normalizeStudyPack(spRaw);
      if (!spNorm) continue;
      const spStem = sanitizeArchiveEntryName(spNorm.name || spNorm.id || "Study_Pack", "Study_Pack").replace(/\.md$/i, "");
      pushFile("objectives", "Study_Packs", `${spStem}.md`, 4800);
    }

    // 03_Prompts
    const promptList = Array.isArray(notebookLMPrompts) && notebookLMPrompts.length
      ? notebookLMPrompts
      : includeNlmPrompts
      ? NOTEBOOKLM_TEMPLATES.map((t) => ({ id: t.id, label: t.label, sizeBytes: 2200 }))
      : [];
    for (const prm of promptList) {
      if (!prm) continue;
      const pid = sanitizeArchiveEntryName(prm.id || prm.label || "prompt", "prompt").replace(/\.md$/i, "");
      const sz = prm.text ? encodeUtf8Bytes(String(prm.text)).length + 120 : Number(prm.sizeBytes || 2200);
      pushFile("prompts", "", `${pid}.md`, sz);
    }

    // 04_Triaged_Studies
    const assetList = Array.isArray(selectedAssets) && selectedAssets.length ? selectedAssets : Array.isArray(extraAssets) ? extraAssets : [];
    for (const asset of assetList) {
      if (!asset) continue;
      const fname = String(asset.fileName || asset.title || "asset.txt");
      if (isIrbLocalOnlyPath(asset.path || asset.filePath || fname)) continue;
      const sz = ArrayBuffer.isView(asset.bytes)
        ? asset.bytes.byteLength
        : typeof asset.textContent === "string"
        ? encodeUtf8Bytes(asset.textContent).length
        : Number(asset.sizeBytes || 0);
      pushFile("studies", "", fname, sz);
    }

    // 05_Analytics
    if (Array.isArray(analyticsFiles)) {
      for (const af of analyticsFiles) {
        if (!af) continue;
        const sz = ArrayBuffer.isView(af.bytes)
          ? af.bytes.byteLength
          : typeof af.textContent === "string"
          ? encodeUtf8Bytes(af.textContent).length
          : Number(af.sizeBytes || 0);
        pushFile("analytics", "", af.fileName || "chart.svg", sz);
      }
    } else {
      if (includeExecutivePoster) pushFile("analytics", "", `Executive_Poster_${dateStr}.pdf`, 28000);
      if (includeOledBrief) pushFile("analytics", "", `OLED_Progress_Brief_${dateStr}.html`, 42000);
      if (includePrismaFunnel) pushFile("analytics", "", `PRISMA_Funnel_${dateStr}.svg`, 9500);
    }

    // 06_Study_Chronicle
    if (Array.isArray(chronicleFiles)) {
      for (const cf of chronicleFiles) {
        if (!cf) continue;
        const fname = cf.fileName || "Study Chronicle.md";
        if (isIrbLocalOnlyPath(cf.path || fname)) continue;
        const sz = ArrayBuffer.isView(cf.bytes)
          ? cf.bytes.byteLength
          : typeof cf.textContent === "string"
          ? encodeUtf8Bytes(cf.textContent).length
          : Number(cf.sizeBytes || 0);
        pushFile("chronicle", cf.subFolder || "", fname, sz);
      }
    } else if (includeStudyChronicle || includeChronicleSlices || (Array.isArray(chronicleSliceLevels) && chronicleSliceLevels.length > 0)) {
      const cStem = sanitizeArchiveEntryName(chronicleStudyName || norm.name || "Active Study", "Active Study").replace(/\.md$/i, "");
      if (includeStudyChronicle) {
        pushFile("chronicle", "", `${cStem} - Study Chronicle.md`, 6500);
        pushFile("chronicle", "", `${cStem}_Executive_Funnel_${dateStr}.svg`, 9200);
        pushFile("chronicle", "", `${cStem}_Methods_Appendix_${dateStr}.md`, 3800);
      }
      const sliceLvls = Array.isArray(chronicleSliceLevels) ? chronicleSliceLevels.filter(Boolean) : [];
      if (includeChronicleSlices) {
        if (sliceLvls.length > 0) {
          for (const lvl of sliceLvls) pushFile("chronicle", "Stage_Slices", `${cStem} ${lvl}.md`, 2600);
        } else {
          pushFile("chronicle", "Stage_Slices", `${cStem}_L0-L5_Stage_Slices.md`, 4800);
        }
      } else if (sliceLvls.length > 0) {
        for (const lvl of sliceLvls) pushFile("chronicle", "Stage_Slices", `${cStem} ${lvl}.md`, 2600);
      }
    }

    const allPaths = ["00_Contents.md"];
    for (const f of folders) {
      for (const fi of f.files) allPaths.push(fi.fullPath);
    }
    const nonEmptyFolders = folders.filter((f) => f.files.length > 0);
    return {
      rootFile: "00_Contents.md",
      folders,
      nonEmptyFolders,
      allPaths,
      totalFiles: allPaths.length,
      estimatedBytes,
      estimatedSizeLabel: formatBytesHuman(estimatedBytes),
    };
  }

  // ── Colleague Share Kit ZIP Packager ───────────────────────────────────────

  function describeColleagueZipEntry(entryPath, ctx = {}) {
    const p = String(entryPath || "").replace(/\\/g, "/").replace(/^\/+/, "");
    const base = p.split("/").pop() || p;
    const lower = p.toLowerCase();
    const lowerBase = base.toLowerCase();
    const activeSlots = Number(ctx.activeSlots || 9);
    const activeObjs = Number(ctx.activeObjs || 0);
    const qualCodes = Number(ctx.qualCodeCount || 0);

    if (/^(?:00_contents|contents|00_start_here|00_share_kit_manifest)\.md$/i.test(lowerBase)) {
      return {
        bay: "Root Guide",
        stage: "KIT",
        role: "Itemized Package Contents & Reader's Guide",
        desc: "At-a-glance manifest table and plain-English explanation of every file in this archive.",
        opensWith: "Any Markdown or plain-text viewer",
      };
    }
    if (/methodology_pack\.md$/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L2",
        role: "Master 9-Slot Taxonomy & Research Objectives Pack",
        desc: `Portable methodology specification defining ${activeSlots}/9 semantic highlight slots and ${activeObjs} Research Objective lens${activeObjs === 1 ? "" : "es"}.`,
        opensWith: "Any Markdown reader, or re-import in Obsidian / Zotero Command Center → Co-Author Diff & Merge",
      };
    }
    if (/codebook_caqdas\.qdc$/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L1–L2",
        role: "Deductive 9-Slot & Objective Codebook (REFI-QDA 1.0 XML)",
        desc: "Standard QDA-XML codebook mapping the 9 semantic highlight colors and armed Research Objectives for cross-platform qualitative coding.",
        opensWith: "NVivo, ATLAS.ti, MAXQDA, Dedoose, Taguette, Quirkos, or Aporia Atelier Qualitative Studio",
      };
    }
    if (/qualitative_studio_codebook.*\.qdc$/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L1.5",
        role: "Inductive Qualitative Codebook (REFI-QDA 1.0 XML)",
        desc: `Hierarchical inductive qualitative codebook${qualCodes > 0 ? ` (${qualCodes} codes)` : ""} with code colors, parent-child paths, and definitions.`,
        opensWith: "NVivo, ATLAS.ti, MAXQDA, Taguette, or Qualitative Studio → REFI-QDA (.qdpx)",
      };
    }
    if (/qualitative_codebook_index\.md$/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L1.5",
        role: "Human-Readable Qualitative Codebook Dictionary",
        desc: "Formatted Markdown dictionary of all inductive qualitative codes, hierarchy paths, and analytical definitions.",
        opensWith: "Any Markdown or plain-text viewer",
      };
    }
    if (/methodology_handout\.html$/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L2",
        role: "Standalone Visual Methodology Handout (Zero-Install HTML)",
        desc: "Self-contained offline HTML5 briefing displaying the 9-slot color palette, WCAG swatches, and Research Objective rubrics with Dark/Light & Print support.",
        opensWith: "Any web browser (Chrome, Firefox, Safari, Edge) — double-click to open",
      };
    }
    if (/palette_only\.json$/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L1",
        role: "9-Slot Chromatic Palette Schema (JSON)",
        desc: "Machine-readable 9-slot hex color and semantic meaning definition for 1-click palette synchronization.",
        opensWith: "Any text/JSON viewer or Command Center → Palettes",
      };
    }
    if (/methods_coding_protocol\.md$|methods_transparency_protocol/i.test(lowerBase)) {
      return {
        bay: "Bay 01 · Codebook",
        stage: "L2",
        role: "Methods Section Transparency Boilerplate",
        desc: "Draft methodological transparency prose documenting coding architecture, corpus saturation thresholds, and reflexive audit controls.",
        opensWith: "Any Markdown reader or Word processor",
      };
    }
    if (lower.startsWith("02_objectives/study_packs/") || lower.startsWith("study_packs/")) {
      return {
        bay: "Bay 02 · Objectives",
        stage: "L2",
        role: "Saved Comparative Study Pack",
        desc: "Reusable study pack snapshot bundling palette slots, objective lenses, and batch triage defaults.",
        opensWith: "Any Markdown reader or Command Center → Study Packs",
      };
    }
    if (lower.startsWith("02_objectives/")) {
      return {
        bay: "Bay 02 · Objectives",
        stage: "L2",
        role: "Research Objective Lens Specification",
        desc: "Standalone specification for an individual Research Objective, its guiding analytical rubric, and sub-lenses.",
        opensWith: "Any Markdown or plain-text viewer",
      };
    }
    if (lower.startsWith("03_prompts/") || lower.startsWith("notebooklm_prompts/")) {
      return {
        bay: "Bay 03 · Prompts",
        stage: "L2",
        role: "Citation-Grounded Synthesis Prompt",
        desc: "Structured prompt engineered to preserve verbatim `[p. X | @citekey]` page anchors in Google NotebookLM or LLM literature synthesis.",
        opensWith: "Any text editor; paste into Google NotebookLM or Atelier Organon",
      };
    }
    if (lower.startsWith("05_analytics/") || lower.startsWith("analytics/")) {
      if (/executive_poster.*\.pdf$/i.test(lowerBase)) {
        return {
          bay: "Bay 05 · Analytics",
          stage: "L2",
          role: "Single-Page Executive Progress Poster (PDF)",
          desc: "Print-ready vector PDF poster summarizing corpus coding balance, objective saturation, and diversity metrics.",
          opensWith: "Any PDF reader",
        };
      }
      if (/oled_progress_brief.*\.html$/i.test(lowerBase)) {
        return {
          bay: "Bay 05 · Analytics",
          stage: "L2",
          role: "Interactive OLED Corpus Analytics & Saturation Brief (HTML)",
          desc: "Self-contained browser dashboard presenting corpus saturation matrices, 9-slot balance, and screening metrics.",
          opensWith: "Any web browser — double-click to open offline",
        };
      }
      if (/prisma.*\.svg$/i.test(lowerBase)) {
        return {
          bay: "Bay 05 · Analytics",
          stage: "L2",
          role: "PRISMA Corpus Screening Funnel (Vector SVG)",
          desc: "Publication-grade vector diagram tracking corpus intake, tier screening, and triaged inclusion counts.",
          opensWith: "Any web browser, Inkscape, Illustrator, or Word/LaTeX",
        };
      }
      return {
        bay: "Bay 05 · Analytics",
        stage: "L2",
        role: "Corpus Analytics Visualization",
        desc: "Quantitative/chromatic synthesis chart summarizing coded corpus distribution.",
        opensWith: /\.svg$/i.test(lowerBase) ? "Any web browser or vector editor" : "Standard document viewer",
      };
    }
    if (lower.startsWith("06_study_chronicle/") || lower.startsWith("study_chronicle/")) {
      if (/executive_funnel.*\.svg$/i.test(lowerBase)) {
        return {
          bay: "Bay 06 · Chronicle",
          stage: "L0–L5",
          role: "L0 → L5 Pipeline Executive Funnel Diagram (SVG)",
          desc: "End-to-end visual pipeline diagram summarizing stage completion from library hygiene (L0) to synthesis (L5).",
          opensWith: "Any web browser or vector graphics editor",
        };
      }
      if (/methods_appendix.*\.md$/i.test(lowerBase)) {
        return {
          bay: "Bay 06 · Chronicle",
          stage: "L0–L5",
          role: "Study Chronicle Methods Appendix",
          desc: "Structured methodological appendix derived from recorded L0 → L5 pipeline stage runs.",
          opensWith: "Any Markdown reader or Word processor",
        };
      }
      if (lower.includes("/stage_slices/")) {
        return {
          bay: "Bay 06 · Chronicle",
          stage: "L0–L5",
          role: "Single-Stage Pipeline Provenance Slice",
          desc: "Focused provenance ledger and metrics snapshot for an individual L0 → L5 research pipeline stage.",
          opensWith: "Any Markdown reader or Command Center → Study Chronicle (Read-Only Inspect Mode)",
        };
      }
      return {
        bay: "Bay 06 · Chronicle",
        stage: "L0–L5",
        role: "Master L0 → L5 Study Chronicle & Audit Ledger",
        desc: "Chronological multi-stage research provenance record linking L0 library hygiene through L5 synthesis.",
        opensWith: "Any Markdown reader or Command Center → Study Chronicle (Read-Only Inspect Mode)",
      };
    }

    // Bay 04 / Staged Deliverables smart classification
    if (/\.excalidraw\.md$/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L2",
        role: "Excalidraw Visual Book Board",
        desc: "Spatial visual summary board mapping coded passages and objective findings for an individual source.",
        opensWith: "Obsidian Excalidraw or any Markdown viewer",
      };
    }
    if (/\.qdpx$/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L1.5",
        role: "REFI-QDA Full Qualitative Project Archive (.qdpx)",
        desc: "Complete REFI-QDA 1.0 project archive bundling codebook, source texts, coded segments, and analytical memos.",
        opensWith: "NVivo, ATLAS.ti, MAXQDA, Dedoose, Quirkos, or Qualitative Studio",
      };
    }
    if (/\.qdc$/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L1.5",
        role: "REFI-QDA Qualitative Codebook (.qdc)",
        desc: "Standard QDA-XML qualitative codebook exchange file.",
        opensWith: "NVivo, ATLAS.ti, MAXQDA, Taguette, or Qualitative Studio",
      };
    }
    if (/\.svg$/i.test(lowerBase)) {
      const isSankey = /sankey/i.test(lowerBase);
      const isHeatmap = /heatmap|cooccur/i.test(lowerBase);
      const isVb = /^vs\s*[—_-]|visual[_ -]?book/i.test(lowerBase);
      return {
        bay: "Bay 04 · Studies",
        stage: isSankey || isHeatmap ? "L1.5–L2" : "L2",
        role: isSankey
          ? "Lincoln & Guba Codebook Evolution Sankey (SVG)"
          : isHeatmap
          ? "Co-Occurrence / Saturation Matrix Diagram (SVG)"
          : isVb
          ? "Vector Visual Book Summary Diagram (SVG)"
          : "Vector Research Analytical Diagram (SVG)",
        desc: "Crisp scalable vector graphic exported from the study workspace for inspection or manuscript figures.",
        opensWith: "Any web browser, Inkscape, Illustrator, or Word/LaTeX",
      };
    }
    if (/\.pdf$/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L2",
        role: "Portable PDF Visual Summary / Report",
        desc: "Print-ready vector PDF summary deliverable.",
        opensWith: "Any PDF viewer",
      };
    }
    if (/certificate|provenance|retraction/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L4",
        role: "Citation Provenance & Verbatim Quote Audit Deliverable",
        desc: "Forensic audit report verifying verbatim quotation accuracy, page locators, and DOI retraction status.",
        opensWith: /\.html$/i.test(lowerBase) ? "Any web browser" : /\.csv$/i.test(lowerBase) ? "Excel / LibreOffice Calc" : "Any Markdown viewer",
      };
    }
    if (/frontier|sentinel|hygiene/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L0",
        role: "Library Hygiene & OpenAlex Living Frontier Digest",
        desc: "Bibliographic hygiene audit or OpenAlex frontier literature discovery digest.",
        opensWith: "Any Markdown or plain-text viewer",
      };
    }
    if (/constellation|\.base$/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L3",
        role: "Cross-Corpus Epistemic Synthesis / Matrix",
        desc: "Cross-paper synthesis brief mapping convergent claims, dialectical clashes, and structural bridges.",
        opensWith: /\.base$/i.test(lowerBase) ? "Obsidian Bases or YAML/text viewer" : "Any Markdown viewer",
      };
    }
    if (/loom|rebuttal|\.(?:docx|tex|qmd|typ)$/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L3.5",
        role: "Woven Manuscript / Peer-Review Rebuttal Deliverable",
        desc: "Citation-anchored manuscript draft or point-by-point reviewer rebuttal matrix compiled in Evidence Loom.",
        opensWith: /\.docx$/i.test(lowerBase) ? "Microsoft Word or LibreOffice Writer" : "Any Markdown / LaTeX / Typst editor",
      };
    }
    if (/organon|thread|blueprint/i.test(lowerBase)) {
      return {
        bay: "Bay 04 · Studies",
        stage: "L5",
        role: "Grounded Synthesis Thread / Blueprint Deliverable",
        desc: "Citation-anchored analytical synthesis exported from Atelier Organon.",
        opensWith: "Any Markdown or plain-text viewer",
      };
    }
    return {
      bay: "Bay 04 · Studies",
      stage: "L1–L2",
      role: "Coded Literature Note / Triaged Study Deliverable",
      desc: "Structured scholarly study note with semantic highlights, bibliographic metadata, and page-anchored excerpts.",
      opensWith: /\.html$/i.test(lowerBase) ? "Any web browser" : "Any Markdown or plain-text viewer",
    };
  }

  function buildColleagueContentsMD(
    pack,
    { dateISO = "", files = [], qualitativeCodebook = null, irbOmittedFiles = [], omittedFiles = [] } = {}
  ) {
    const norm = normalizeStudyPack(pack);
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const activeSlots = norm.palette.filter((s) => s.enabled !== false).length;
    const activeObjs = norm.objectives.filter((o) => !o.archived).length;
    const qualCodeCount = Number((qualitativeCodebook && qualitativeCodebook.codeCount) || 0);
    const cleanFiles = Array.isArray(files) && files.length > 0 ? files.map(String) : ["00_Contents.md"];
    const cleanIrbOmitted = Array.isArray(irbOmittedFiles) ? irbOmittedFiles.map(String).filter(Boolean) : [];
    const cleanOtherOmitted = Array.isArray(omittedFiles) ? omittedFiles.map(String).filter(Boolean) : [];
    const ctx = { activeSlots, activeObjs, qualCodeCount };

    const findFirst = (re) => cleanFiles.find((f) => re.test(f));
    const handoutFile = findFirst(/Methodology_Handout\.html$/i);
    const oledBriefFile = findFirst(/OLED_Progress_Brief.*\.html$/i);
    const posterPdfFile = findFirst(/Executive_Poster.*\.pdf$/i);
    const chronMainFile = findFirst(/Study Chronicle\.md$/i);

    const quickOpenLines = [];
    if (handoutFile) {
      quickOpenLines.push(`- **Visual Methodology & 9-Slot Palette Handout:** Double-click \`${handoutFile}\` in **any web browser** (100% offline; includes Dark/Light toggle & print-ready layout).`);
    }
    if (oledBriefFile) {
      quickOpenLines.push(`- **Interactive Corpus Analytics & Saturation Brief:** Double-click \`${oledBriefFile}\` in **any web browser** to inspect visual coding balance and objective saturation.`);
    }
    if (posterPdfFile) {
      quickOpenLines.push(`- **Single-Page Executive Poster:** Open \`${posterPdfFile}\` in **any PDF viewer**.`);
    }
    if (chronMainFile) {
      quickOpenLines.push(`- **End-to-End L0 → L5 Research Audit Trail:** Open \`${chronMainFile}\` in **any Markdown or text reader** to trace every pipeline stage.`);
    }
    quickOpenLines.push("- **Universal Formats:** Every `.md` file is plain UTF-8 Markdown (readable in any text editor, GitHub, Word, or Obsidian); every `.svg` figure opens directly in any web browser; every `.qdc` / `.qdpx` file follows the open **REFI-QDA 1.0** standard for NVivo, ATLAS.ti, MAXQDA, Dedoose, and Taguette.");

    const tableLines = [
      "| # | Stage | File | Deliverable Role | Opens With |",
      "| :-: | :---: | :--- | :--- | :--- |",
    ];
    cleanFiles.forEach((fp, idx) => {
      const meta = describeColleagueZipEntry(fp, ctx);
      const safeFp = fp.replace(/\|/g, "\\|");
      tableLines.push(`| ${idx + 1} | \`${meta.stage}\` | \`${safeFp}\` | **${meta.role}** | ${meta.opensWith} |`);
    });

    const bayOrder = [
      "Root Guide",
      "Bay 01 · Codebook",
      "Bay 02 · Objectives",
      "Bay 03 · Prompts",
      "Bay 04 · Studies",
      "Bay 05 · Analytics",
      "Bay 06 · Chronicle",
    ];
    const grouped = new Map();
    for (const fp of cleanFiles) {
      const meta = describeColleagueZipEntry(fp, ctx);
      if (!grouped.has(meta.bay)) grouped.set(meta.bay, []);
      grouped.get(meta.bay).push({ fp, meta });
    }
    const itemizedLines = [];
    for (const bayName of bayOrder) {
      const bucket = grouped.get(bayName);
      if (!bucket || bucket.length === 0) continue;
      itemizedLines.push(`### ${bayName} (${bucket.length} file${bucket.length === 1 ? "" : "s"})`);
      itemizedLines.push("");
      for (const { fp, meta } of bucket) {
        itemizedLines.push(`- **\`${fp}\`** — *${meta.role}* (\`${meta.stage}\`)`);
        itemizedLines.push(`  - **What it contains:** ${meta.desc}`);
        itemizedLines.push(`  - **Opens with:** ${meta.opensWith}`);
      }
      itemizedLines.push("");
    }

    return [
      `# 📋 Package Contents & Reader's Guide — ${norm.name}`,
      "",
      `> **Version:** v${norm.version} · **Exported:** ${dateStr} · **Taxonomy:** ${activeSlots}/9 active slots · **Objectives:** ${activeObjs} · **Files:** ${cleanFiles.length}`,
      `> **Privacy & IRB Attestation:** Local colleague Share Kit scrubbed of OS file paths, vault URIs, API keys, and restricted IRB Local-Only / pseudonym-key files.`,
      "",
      norm.description ? `${norm.description}\n` : "",
      "## 🚀 Where to Start (No Software Required)",
      "",
      ...quickOpenLines,
      "",
      "## 🗂️ At-a-Glance Manifest",
      "",
      ...tableLines,
      "",
      "## 📖 Itemized File-by-File Guide",
      "",
      ...itemizedLines,
      ...(cleanIrbOmitted.length > 0
        ? [
            "## 🛡️ IRB-Omitted Binaries",
            "",
            `> **IRB Shield Active:** Omitted ${cleanIrbOmitted.length} binary attachment(s) that cannot be text-scrubbed locally:`,
            "",
            ...cleanIrbOmitted.map((fn) => `- \`${fn.replace(/`/g, "")}\``),
            "",
          ]
        : []),
      ...(cleanOtherOmitted.length > 0
        ? [
            "## ⚠️ Omitted Items",
            "",
            `> Omitted ${cleanOtherOmitted.length} unavailable or unreadable item(s) during packaging:`,
            "",
            ...cleanOtherOmitted.map((fn) => `- \`${fn.replace(/`/g, "")}\``),
            "",
          ]
        : []),
      "## 🔄 60-Second Co-Author & Software Import Guide",
      "",
      "### 1. Obsidian (`Taxonomy Triage` / `Taxonomy Note-Taker` / `Taxonomy Constellation`)",
      "1. Open **🎛️ Aporia Atelier Command Center** → click the global **📦 Package & Share** console button → **🔀 Co-Author Diff & Merge**.",
      "2. Click **Load Colleague Kit / Pack** and choose either this `.zip` archive or `Methodology_Pack.md`.",
      "3. Review the side-by-side color & lens diff, check the items you want, and click **Merge Selected (Auto-Snapshot)** (your previous setup is backed up automatically for 1-click rollback).",
      "",
      "### 2. Zotero 7–11 (`Zotero Taxonomy Triage` / `Zotero Taxonomy Note-Taker`)",
      "1. Open **Tools → 🎛️ Aporia Atelier Command Center…** → click **📦 Package & Share** → **🔀 Co-Author Diff & Merge**.",
      "2. Load this `.zip` or `Methodology_Pack.md` to preview and selectively merge palette slots and Research Objectives.",
      "",
      "### 3. CAQDAS (NVivo, ATLAS.ti, MAXQDA, Taguette, Qualitative Studio)",
      "1. Import `Codebook_CAQDAS.qdc` (9-slot deductive palette & Research Objectives in standard REFI-QDA 1.0 XML).",
      ...(cleanFiles.some((f) => /Qualitative_Studio_Codebook\.qdc$/i.test(String(f)))
        ? [
            "2. Import `Qualitative_Studio_Codebook.qdc` into **Qualitative Studio** (**REFI-QDA (.qdpx)** tab or **Command Center → Package & Share → Co-Author Diff**) or any REFI-QDA 1.0 CAQDAS suite to load the hierarchical inductive qualitative codebook.",
          ]
        : []),
      "",
      ...(cleanFiles.some((f) => /^(?:06_Study_Chronicle|Study_Chronicle)\//.test(String(f)))
        ? [
            "### 4. Re-Importing the Study Chronicle (`L0–L5`)",
            "1. Open **Aporia Atelier Command Center** → **📜 Study Chronicle** (Obsidian or Zotero) and load `<Study Name> - Study Chronicle.md` or any file in `Stage_Slices/`.",
            "2. Loaded Chronicles default strictly to **👁️ Read-Only Inspect Mode** so your active workspace stays untouched until you explicitly click **⚡ Make Entire Chronicle Active** (with 1-click **↩ Undo Activation**).",
            "",
          ]
        : []),
    ].join("\n");
  }

  function buildColleagueStartHereMD(pack, opts = {}) {
    return buildColleagueContentsMD(pack, opts);
  }

  function buildColleagueShareBundle(
    pack,
    {
      triageCore = null,
      dateISO = "",
      includeQdc = true,
      includeHtml = true,
      includeJson = true,
      includeObjectives = true,
      includeMethodsBoilerplate = false,
      methodsMarkdown = "",
      extraPacks = [],
      notebookLMPrompts = [],
      extraAssets = [],
      analyticsFiles = [],
      chronicleFiles = [],
      qualitativeCodebook = null,
      structuredLayout = false,
      vaultName = "",
      irbScrubber = null,
      irbOmittedFiles = [],
      omittedFiles = [],
    } = {}
  ) {
    if (!triageCore || typeof triageCore.buildZipBytes !== "function") {
      throw new Error("triageCore.buildZipBytes is required to package a Colleague Share Kit .zip");
    }
    const invokeIrbScrubber = (rawText) => {
      const base = String(rawText == null ? "" : rawText);
      if (!base || typeof irbScrubber !== "function") return base;
      const out = irbScrubber(base);
      if (typeof out === "string") return out;
      if (out && typeof out.text === "string") return out.text;
      return base;
    };
    const applyIrbNameScrub = (rawName) => {
      let s = String(rawName || "");
      const priv = scrubForColleagueShare(s, { vaultName });
      if (priv && typeof priv.scrubbed === "string") s = priv.scrubbed;
      return invokeIrbScrubber(s);
    };
    const privacyReport = scrubForColleagueShare(pack, { vaultName });
    const mergePrivacy = (subReport) => {
      if (!subReport || typeof subReport !== "object") return;
      privacyReport.strippedCount += Number(subReport.strippedCount || 0);
      for (const w of subReport.warnings || []) {
        if (!privacyReport.warnings.includes(w)) privacyReport.warnings.push(w);
      }
    };
    let scrubbedPackObj = privacyReport.scrubbed;
    if (typeof irbScrubber === "function" && scrubbedPackObj && typeof scrubbedPackObj === "object") {
      try {
        scrubbedPackObj = JSON.parse(invokeIrbScrubber(JSON.stringify(scrubbedPackObj)));
      } catch (_) {}
    }
    const scrubbedPack = normalizeStudyPack(scrubbedPackObj);
    if (!scrubbedPack) throw new Error("Invalid study pack");
    const dateStr = dateISO || nowIsoString().slice(0, 10);

    const codebookPrefix = structuredLayout ? "01_Codebook" : "";
    const objPrefix = structuredLayout ? "02_Objectives" : "";
    const packSubPrefix = structuredLayout ? "02_Objectives/Study_Packs" : "Study_Packs";
    const promptPrefix = structuredLayout ? "03_Prompts" : "NotebookLM_Prompts";
    const assetPrefix = structuredLayout ? "04_Triaged_Studies" : "Research_Assets";
    const analyticsPrefix = structuredLayout ? "05_Analytics" : "Analytics";
    const chroniclePrefix = structuredLayout ? "06_Study_Chronicle" : "Study_Chronicle";

    const fileList = ["00_Contents.md"];
    const entries = [];
    const seenZipNames = new Set(fileList.map((n) => n.toLowerCase()));
    const addUniqueEntry = (folderPrefix, rawFileName, dataBytes) => {
      const cleanedFileName = applyIrbNameScrub(rawFileName);
      const candidate = allocateUniqueZipPath(seenZipNames, folderPrefix, cleanedFileName, "item.txt");
      let finalBytes = dataBytes;
      if (
        typeof irbScrubber === "function" &&
        finalBytes &&
        /\.(?:md|markdown|txt|json|jsonl|csv|tsv|xml|qdc|html?|svg|yaml|yml|bib|ris|csl)$/i.test(candidate)
      ) {
        try {
          const decoded = typeof TextDecoder === "function"
            ? new TextDecoder("utf-8").decode(finalBytes)
            : String.fromCharCode.apply(null, Array.from(finalBytes));
          finalBytes = encodeUtf8Bytes(invokeIrbScrubber(decoded));
        } catch (_) {}
      }
      fileList.push(candidate);
      entries.push({ name: candidate, data: finalBytes });
      return candidate;
    };

    const packMd = formatStudyPackMD(scrubbedPack, { triageCore, dateISO: dateStr });
    addUniqueEntry(codebookPrefix, "Methodology_Pack.md", encodeUtf8Bytes(packMd));

    if (includeQdc) {
      let qdcXml = "";
      if (typeof triageCore.buildRefiQdaCodebookXML === "function") {
        qdcXml = triageCore.buildRefiQdaCodebookXML(
          { slots: scrubbedPack.palette },
          {
            activeProfiles: scrubbedPack.objectives,
            origin: scrubbedPack.name || "Aporia Atelier Command Center",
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
      addUniqueEntry(codebookPrefix, "Codebook_CAQDAS.qdc", encodeUtf8Bytes(qdcXml));
      if (
        qualitativeCodebook &&
        typeof qualitativeCodebook.qdcXml === "string" &&
        qualitativeCodebook.qdcXml.trim() &&
        (Number(qualitativeCodebook.codeCount) > 0 || /<Code\b/i.test(qualitativeCodebook.qdcXml))
      ) {
        const cleanedQdc = scrubForColleagueShare(String(qualitativeCodebook.qdcXml), { vaultName });
        mergePrivacy(cleanedQdc);
        addUniqueEntry(codebookPrefix, "Qualitative_Studio_Codebook.qdc", encodeUtf8Bytes(String(cleanedQdc.scrubbed || "")));
        const rawMdIdx =
          typeof qualitativeCodebook.markdownIndex === "string" && qualitativeCodebook.markdownIndex.trim()
            ? String(qualitativeCodebook.markdownIndex)
            : synthesizeQualitativeCodebookMarkdownIndex(
                parseInductiveRefiQdaCodesFromXml(String(cleanedQdc.scrubbed || "")).inductiveCodes
              );
        if (rawMdIdx && rawMdIdx.trim()) {
          const cleanedIdx = scrubForColleagueShare(rawMdIdx, { vaultName });
          mergePrivacy(cleanedIdx);
          addUniqueEntry(codebookPrefix, "Qualitative_Codebook_Index.md", encodeUtf8Bytes(String(cleanedIdx.scrubbed || "")));
        }
      }
    }

    if (includeHtml) {
      const handoutHtml = renderColleagueHandoutHTML(scrubbedPack, { dateISO: dateStr });
      addUniqueEntry(codebookPrefix, "Methodology_Handout.html", encodeUtf8Bytes(handoutHtml));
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
      addUniqueEntry(codebookPrefix, "Palette_Only.json", encodeUtf8Bytes(JSON.stringify(palJson, null, 2) + "\n"));
    }

    let bundledMethodsCount = 0;
    if (includeMethodsBoilerplate) {
      const rawMeth = methodsMarkdown || buildMethodsTransparencyMD(scrubbedPack, { dateISO: dateStr });
      const cleanedMeth = scrubForColleagueShare(String(rawMeth || ""), { vaultName });
      mergePrivacy(cleanedMeth);
      addUniqueEntry(codebookPrefix, "Methods_Coding_Protocol.md", encodeUtf8Bytes(String(cleanedMeth.scrubbed || "")));
      bundledMethodsCount = 1;
    }

    let bundledObjectivesCount = 0;
    if (structuredLayout && includeObjectives) {
      for (const obj of scrubbedPack.objectives.filter((o) => o && !o.archived)) {
        const objStem = sanitizeArchiveEntryName(obj.name || obj.id || "Objective", "Objective").replace(/\.md$/i, "");
        const objMd = formatObjectiveStandaloneMD(obj, dateStr);
        addUniqueEntry(objPrefix, `${objStem}.md`, encodeUtf8Bytes(objMd));
        bundledObjectivesCount++;
      }
    }

    let bundledStudyPacksCount = 0;
    for (const spRaw of Array.isArray(extraPacks) ? extraPacks : []) {
      const spNorm = normalizeStudyPack(spRaw);
      if (!spNorm) continue;
      const scrubbedSp = scrubForColleagueShare(spNorm, { vaultName });
      mergePrivacy(scrubbedSp);
      const spMd = formatStudyPackMD(scrubbedSp.scrubbed, { triageCore, dateISO: dateStr });
      const spStem = sanitizeArchiveEntryName(spNorm.name || spNorm.id || "Study_Pack", "Study_Pack").replace(/\.md$/i, "");
      addUniqueEntry(packSubPrefix, `${spStem}.md`, encodeUtf8Bytes(spMd));
      bundledStudyPacksCount++;
    }

    let bundledPromptsCount = 0;
    for (const prm of Array.isArray(notebookLMPrompts) ? notebookLMPrompts : []) {
      if (!prm || !prm.text) continue;
      const pid = sanitizeArchiveEntryName(prm.id || prm.label || "prompt", "prompt").replace(/\.md$/i, "");
      const scrubbedLabel = scrubForColleagueShare(String(prm.label || pid), { vaultName });
      const scrubbedText = scrubForColleagueShare(String(prm.text).trim(), { vaultName });
      mergePrivacy(scrubbedLabel);
      mergePrivacy(scrubbedText);
      const body = `# 📓 ${scrubbedLabel.scrubbed}\n\n\`\`\`text\n${scrubbedText.scrubbed}\n\`\`\`\n`;
      addUniqueEntry(promptPrefix, `${pid}.md`, encodeUtf8Bytes(body));
      bundledPromptsCount++;
    }

    let bundledAssetsCount = 0;
    for (const asset of Array.isArray(extraAssets) ? extraAssets : []) {
      if (!asset) continue;
      const fname = String(asset.fileName || asset.title || "asset.txt");
      if (isIrbLocalOnlyPath(asset.path || asset.filePath || fname) || isIrbLocalOnlyPath(fname)) continue;
      let bytes = null;
      if (ArrayBuffer.isView(asset.bytes) || Object.prototype.toString.call(asset.bytes) === "[object ArrayBuffer]") {
        const rawBytes = ArrayBuffer.isView(asset.bytes)
          ? new Uint8Array(asset.bytes.buffer, asset.bytes.byteOffset, asset.bytes.byteLength)
          : new Uint8Array(asset.bytes);
        const scrubbedRes = scrubPayloadBytesIfText(rawBytes, fname, { vaultName });
        if (scrubbedRes.privacy) mergePrivacy(scrubbedRes.privacy);
        bytes = scrubbedRes.bytes;
      } else if (typeof asset.textContent === "string") {
        const cleaned = scrubTextOrJsonContent(asset.textContent, fname, { vaultName });
        mergePrivacy(cleaned.privacy);
        bytes = encodeUtf8Bytes(cleaned.text);
      }
      if (!bytes) continue;
      addUniqueEntry(assetPrefix, fname, bytes);
      bundledAssetsCount++;
    }

    let bundledAnalyticsCount = 0;
    for (const af of Array.isArray(analyticsFiles) ? analyticsFiles : []) {
      if (!af) continue;
      const fname = String(af.fileName || "chart.svg");
      if (isIrbLocalOnlyPath(af.path || af.filePath || fname) || isIrbLocalOnlyPath(fname)) continue;
      let bytes = null;
      if (typeof irbScrubber === "function" && af.posterSpec && typeof af.posterSpec === "object") {
        try {
          const scrubbedSpec = JSON.parse(invokeIrbScrubber(JSON.stringify(af.posterSpec)));
          const regen = renderAnalyticsChartPDF(
            scrubbedSpec.chartId || "executive_one_pager",
            scrubbedSpec.stats || null,
            Object.assign({}, scrubbedSpec.opts || {}, { irbScrubber: invokeIrbScrubber })
          );
          if (regen && regen.bytes) bytes = regen.bytes;
        } catch (_) {}
      }
      if (!bytes && (ArrayBuffer.isView(af.bytes) || Object.prototype.toString.call(af.bytes) === "[object ArrayBuffer]")) {
        const rawBytes = ArrayBuffer.isView(af.bytes)
          ? new Uint8Array(af.bytes.buffer, af.bytes.byteOffset, af.bytes.byteLength)
          : new Uint8Array(af.bytes);
        const scrubbedRes = scrubPayloadBytesIfText(rawBytes, fname, { vaultName });
        if (scrubbedRes.privacy) mergePrivacy(scrubbedRes.privacy);
        bytes = scrubbedRes.bytes;
      } else if (!bytes && typeof af.textContent === "string") {
        const cleaned = scrubTextOrJsonContent(af.textContent, fname, { vaultName });
        mergePrivacy(cleaned.privacy);
        bytes = encodeUtf8Bytes(cleaned.text);
      }
      if (!bytes) continue;
      addUniqueEntry(analyticsPrefix, fname, bytes);
      bundledAnalyticsCount++;
    }

    let bundledChronicleCount = 0;
    for (const cf of Array.isArray(chronicleFiles) ? chronicleFiles : []) {
      if (!cf) continue;
      const fname = String(cf.fileName || "Study Chronicle.md");
      if (isIrbLocalOnlyPath(cf.path || cf.filePath || fname) || isIrbLocalOnlyPath(fname)) continue;
      let bytes = null;
      if (ArrayBuffer.isView(cf.bytes) || Object.prototype.toString.call(cf.bytes) === "[object ArrayBuffer]") {
        const rawBytes = ArrayBuffer.isView(cf.bytes)
          ? new Uint8Array(cf.bytes.buffer, cf.bytes.byteOffset, cf.bytes.byteLength)
          : new Uint8Array(cf.bytes);
        const scrubbedRes = scrubPayloadBytesIfText(rawBytes, fname, { vaultName });
        if (scrubbedRes.privacy) mergePrivacy(scrubbedRes.privacy);
        bytes = scrubbedRes.bytes;
      } else if (typeof cf.textContent === "string") {
        const cleaned = scrubTextOrJsonContent(cf.textContent, fname, { vaultName });
        mergePrivacy(cleaned.privacy);
        bytes = encodeUtf8Bytes(cleaned.text);
      }
      if (!bytes) continue;
      const targetPrefix = cf.subFolder
        ? `${chroniclePrefix}/${sanitizeArchiveEntryName(cf.subFolder, "Stage_Slices")}`
        : chroniclePrefix;
      addUniqueEntry(targetPrefix, fname, bytes);
      bundledChronicleCount++;
    }

    let startHereMd = buildColleagueContentsMD(scrubbedPack, {
      dateISO: dateStr,
      files: fileList,
      qualitativeCodebook: includeQdc ? qualitativeCodebook : null,
      irbOmittedFiles: Array.isArray(irbOmittedFiles) ? irbOmittedFiles.map(applyIrbNameScrub) : [],
      omittedFiles: Array.isArray(omittedFiles) ? omittedFiles.map(applyIrbNameScrub) : [],
    });
    startHereMd = invokeIrbScrubber(startHereMd);
    entries.unshift({ name: "00_Contents.md", data: encodeUtf8Bytes(startHereMd) });

    const zipBytes = triageCore.buildZipBytes(entries, { date: new Date(`${dateStr}T12:00:00Z`) });
    const fileName = `${sanitizeFileName(applyIrbNameScrub(scrubbedPack.name), "Colleague_Share_Kit")}_Share_Kit_${dateStr}.zip`;
    return {
      zipBytes,
      fileName,
      files: entries.map((e) => e.name),
      entries,
      privacyReport,
      scrubbedPack,
      structuredLayout: Boolean(structuredLayout),
      includedCounts: {
        objectives: bundledObjectivesCount,
        methodsBoilerplate: bundledMethodsCount,
        studyPacks: bundledStudyPacksCount,
        notebookLMPrompts: bundledPromptsCount,
        researchAssets: bundledAssetsCount,
        analyticsFiles: bundledAnalyticsCount,
        chronicleFiles: bundledChronicleCount,
        qualitativeCodes:
          includeQdc &&
          qualitativeCodebook &&
          typeof qualitativeCodebook.qdcXml === "string" &&
          qualitativeCodebook.qdcXml.trim()
            ? Number(qualitativeCodebook.codeCount || 0)
            : 0,
      },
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
        `| ${s.num} | ● | **${escapeMdCell(s.name)}** | \`${s.hex}\` | ${escapeMdCell(s.label || "—")} |`
      );
    }

    lines.push("", "### Active Research Objectives & Analytical Lenses", "");
    if (!activeObjs.length) {
      lines.push("*(Coding was conducted using the semantic taxonomy codebook without additional project-specific lens overlays.)*", "");
    } else {
      for (const o of activeObjs) {
        const sat = satMap.get(o.id);
        const metaParts = [`v${o.version}`];
        if (o.color) metaParts.push(`\`${o.color}\``);
        if (o.studyTag) metaParts.push(o.studyTag);
        if (sat && sat.paperCount > 0) {
          metaParts.push(`${sat.paperCount} paper${sat.paperCount === 1 ? "" : "s"}, ${sat.passageCount} passage${sat.passageCount === 1 ? "" : "s"}, ${sat.coveredLenses}/${sat.totalLenses} lenses (${sat.saturationPct}%)`);
        }
        lines.push(`#### ● ${o.name} *(${metaParts.join(" · ")})*`, "");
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
    "study_chronicle",
    "manuscript",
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
    study_chronicle: {
      id: "study_chronicle",
      icon: "📜",
      label: "Study Chronicle",
      shortLabel: "Chronicle",
      badgeColor: "#818CF8",
      order: 10,
    },
    manuscript: {
      id: "manuscript",
      icon: "✍️",
      label: "Manuscript & R&R",
      shortLabel: "Manuscript",
      badgeColor: "#F43F5E",
      order: 11,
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

  function formatCompactAssetDate(dateISO) {
    if (dateISO === null || dateISO === undefined) return "—";
    const s = String(dateISO).trim();
    if (!s || s === "—") return "—";
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(s);
    if (m) return `${m[2]}-${m[3]}-${m[1].slice(2)}`;
    return s;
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

  function extractAssetPublishedYear(meta, candidates = []) {
    const m = meta && typeof meta === "object" ? meta : {};
    const fm = m.frontmatter && typeof m.frontmatter === "object" ? m.frontmatter : null;
    const directCandidates = [
      m.publishedYear,
      m.parentYear,
      m.parentDate,
      fm && fm.year,
      fm && fm.published,
      fm && fm.issued,
      fm && fm.pub_year,
      fm && fm.short_cite,
      m.citekey,
      fm && fm.citekey,
      ...candidates,
    ];
    for (const raw of directCandidates) {
      if (raw === undefined || raw === null) continue;
      const str = String(raw).trim();
      if (!str) continue;
      const scrubbed = str.replace(/\b20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\b/g, " ");
      const mYr = /\b((?:18|19|20)\d{2})\b/.exec(scrubbed) || /((?:18|19|20)\d{2})(?!\d)/.exec(scrubbed);
      if (mYr) {
        const y = Number(mYr[1]);
        if (y >= 1800 && y <= 2099) return String(y);
      }
    }
    return "";
  }

  function inferAssetScopeName(meta, fileName, title) {
    const explicit = String((meta && (meta.parentTitle || meta.scopeName)) || "").trim();
    if (explicit) return explicit;
    const fm = meta && meta.frontmatter && typeof meta.frontmatter === "object" ? meta.frontmatter : null;
    if (fm && fm.aa_chronicle_schema && typeof fm.study_name === "string" && fm.study_name.trim()) {
      return fm.study_name.trim();
    }
    if (fm && typeof fm.title === "string" && fm.title.trim()) return fm.title.trim();
    if (fm && typeof fm.scope === "string" && fm.scope.trim()) return fm.scope.trim();

    let raw = String(title || fileName || "").trim();
    raw = raw
      .replace(/\.excalidraw\.md$/i, "")
      .replace(/\.(?:md|pdf|svg|html|htm|csv|tsv|base|qdpx|qdc|zip|json|txt|docx|tex|qmd|typ|bib)$/i, "");
    raw = raw.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, "").trim();

    const prefixPatterns = [
      /^(?:batch\s+)?triage\s+report\s*(?:—|–|:|-|_)+\s*/i,
      /^triangulation\s*(?:—|–|:|-|_)+\s*/i,
      /^(?:literature|evidence)\s+matrix\s*(?:—|–|:|-|_)+\s*/i,
      /^prisma(?:\s+(?:summary|flow))?\s*(?:—|–|:|-|_)+\s*/i,
      /^notebooklm(?:\s+(?:packet|synthesis|prompt|all\s+\d+\s+prompts))?\s*(?:—|–|:|-|_)+\s*/i,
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
      /^analytics\s+chart\s*(?:—|–|:|-|_)+\s*/i,
      /^executive\s+one[-_\s]?pager\s*(?:—|–|:|-|_)+\s*/i,
      /^oled\s+progress\s+brief\s*(?:—|–|:|-|_)+\s*/i,
      /^methods[_\s]coding[_\s]protocol\s*(?:—|–|:|-|_)+\s*/i,
    ];
    for (const rx of prefixPatterns) {
      if (rx.test(raw)) {
        raw = raw.replace(rx, "").trim();
        break;
      }
    }

    raw = raw
      .replace(/\s*\(\s*20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*\)\s*$/i, "")
      .replace(/[\s_-]+20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*$/i, "")
      .replace(/\s+ai\s+taxonomy\s+summary$/i, "")
      .replace(/\s*(?:-|—|–)\s*study\s+chronicle$/i, "")
      .replace(/\s+l(?:0|1\.5|1|2|3\.5|3|4|5)$/i, "")
      .replace(/[-_\s]+response[-_\s]to[-_\s]reviewers$/i, "")
      .replace(/\s*[_-]*(?:share[_\s-]?kit|handout|anki)$/i, "")
      .replace(/\s*\(\s*20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*\)\s*$/i, "")
      .replace(/[\s_-]+20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*$/i, "")
      .replace(/\s*\(v\d+(?:\.\d+)*\)\s*$/i, "")
      .replace(/\s*\([a-z][a-zA-Z0-9_-]{6,}(?:19|20)\d{2}[a-z]?\)\s*$/, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (fm && typeof fm.short_cite === "string" && fm.short_cite.trim() && (!raw || raw.length < 3)) {
      return fm.short_cite.trim();
    }
    return raw || (fm && fm.short_cite ? String(fm.short_cite).trim() : "") || String(title || fileName || "Untitled Study").trim();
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
      if (fileNameLower.includes("triangulation")) return "triangulation_md";
      if (cleanExt === "qdc") return "codebook_qdc";
      if (cleanExt === "csv" || cleanExt === "tsv" || fileNameLower.includes("coded")) return "excerpts_csv";
      return "project_qdpx";
    }
    if (category === "notebooklm") {
      if (fileNameLower.includes("synthesis")) return "synthesis_md";
      if (fileNameLower.includes("prompt")) return "prompt_md";
      return "packet_md";
    }
    if (category === "visual_book") {
      if (cleanExt === "excalidraw.md" || fileNameLower.endsWith(".excalidraw.md")) return "excalidraw";
      if (fileNameLower.includes("seminar deck")) return "seminar_deck";
      if (fileNameLower.includes("executive one-pager") || fileNameLower.includes("executive_one_pager")) {
        return `analytics_one_pager_${cleanExt || "svg"}`;
      }
      const chartTag = /chart[_\s-]+([a-z0-9_]+)/i.exec(fileNameLower);
      if (chartTag) return `analytics_${chartTag[1].toLowerCase()}_${cleanExt || "svg"}`;
      if (cleanExt === "svg") return "svg_board";
      if (cleanExt === "pdf") return "pdf_book";
      return cleanExt || "visual";
    }
    if (category === "triage_report") {
      if (fileNameLower.includes("ai taxonomy summary")) return "paper_summary";
      return "report_md";
    }
    if (category === "study_chronicle") {
      if (cleanExt === "svg" || fileNameLower.includes("funnel")) return "chronicle_funnel_svg";
      if (fileNameLower.includes("appendix")) return "chronicle_appendix_md";
      const lvlM = /(?:\b|[_-])(l(?:0|1\.5|1|2|3\.5|3|4|5))(?:\s*\(\s*20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?\s*\)|[\s_-]+20\d{2}-\d{2}-\d{2}(?:[\sT_-]\d{2}:?\d{2})?)?\.md$/i.exec(fileNameLower);
      if (lvlM) return `chronicle_slice_${lvlM[1].toLowerCase().replace(".", "_")}`;
      return "chronicle_overall_md";
    }
    if (category === "manuscript") {
      const isRebuttal = /(?:response[-_\s]to[-_\s]reviewers|rebuttal)/i.test(fileNameLower);
      if (isRebuttal) return `rebuttal_${cleanExt || "docx"}`;
      if (cleanExt === "bib") return "references_bib";
      return `manuscript_${cleanExt || "docx"}`;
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

    // Strict deterministic precedence across the 11 suite categories:
    // 0. Study Chronicle (Overall Chronicle & Single-Level L0–L5 Slices, including dated copies)
    if (
      pathLower.includes("_study_chronicles/") ||
      pathLower.startsWith("_study_chronicles/") ||
      /(?:^|\/|-\s*)study\s+chronicle(?:\s*\(\s*20\d{2}-\d{2}-\d{2}[^)]*\)|[\s_-]+20\d{2}-\d{2}-\d{2})?\.md$/i.test(fileName) ||
      /\s-\s*study\s+chronicle(?:\s*\(\s*20\d{2}-\d{2}-\d{2}[^)]*\))?$/i.test(title) ||
      /(?:chronicle_executive_funnel|chronicle_methods_appendix)/i.test(fileName) ||
      (fm && (fm.aa_chronicle_schema || fm.aa_chronicle_level || fm.aa_chronicle_kind)) ||
      hasTagPrefix("#study-chronicle")
    ) {
      category = "study_chronicle";
    }
    // 0.5. Explicit Manuscript folder & compiled manuscript formats (.docx / .tex / .qmd / .typ / .bib)
    // Checked BEFORE loose filename keywords so _Manuscripts/Triangulation-Chapter.docx or Constellation-Review.docx never misclassify.
    else if (
      pathLower.includes("_manuscripts/") ||
      pathLower.startsWith("_manuscripts/") ||
      ext === ".docx" ||
      ext === ".tex" ||
      ext === ".qmd" ||
      ext === ".typ" ||
      ext === ".bib" ||
      /(?:response[-_\s]to[-_\s]reviewers|rebuttal|evidence[-_\s]loom)/i.test(fileName) ||
      hasTagPrefix("#evidence-loom") ||
      hasTagPrefix("#rebuttal")
    ) {
      category = "manuscript";
    }
    // 1. Provenance (including default "Provenance Audits" & "_Provenance_Reports")
    else if (
      pathLower.includes("_provenance_reports/") ||
      pathLower.startsWith("_provenance_reports/") ||
      pathLower.includes("provenance audits/") ||
      pathLower.startsWith("provenance audits/") ||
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
    // 3. REFI-QDA (Qualitative Studio CAQDAS exports, .qdpx, .qdc, Triangulation memos)
    else if (
      ext === ".qdpx" ||
      ext === ".qdc" ||
      pathLower.includes("_qda_exports/") ||
      pathLower.startsWith("_qda_exports/") ||
      /^(?:🔬\s*)?(?:refi[-_\s]?qda|coded[_\s]excerpts|triangulation[-_\s])/i.test(fileName) ||
      /^(?:🔬\s*)?(?:refi[-_\s]?qda|coded[_\s]excerpts|triangulation[-_\s])/i.test(title) ||
      hasTagPrefix("#refi-qda") ||
      hasTagPrefix("#qualitative-studio")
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
      /^(?:[📚📓]\s*)?notebooklm(?:\s+(?:packet|synthesis|prompt))?/i.test(fileName) ||
      /^(?:[📚📓]\s*)?notebooklm(?:\s+(?:packet|synthesis|prompt))?/i.test(title) ||
      hasTagPrefix("#notebooklm-") ||
      tagSet.has("#notebooklm") ||
      (fm && (fm.source_tool === "notebooklm" || fm.tpt_schema === "tpt-notebooklm-synthesis-v1"))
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
      (/(?:advisor\s+brief|methodology[_\s]handout|handout|triage\s+analytics|oled\s+progress\s+brief|executive\s+one[-_\s]?pager)/i.test(fileName) ||
        /(?:advisor\s+brief|methodology[_\s]handout|triage\s+analytics|oled\s+progress\s+brief|executive\s+one[-_\s]?pager)/i.test(title) ||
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
      /^(?:📊\s*)?(?:analytics\s+chart|executive\s+one[-_\s]?pager)/i.test(fileName) ||
      /^(?:📊\s*)?(?:analytics\s+chart|executive\s+one[-_\s]?pager)/i.test(title) ||
      hasTagPrefix("#ai-visual-board") ||
      hasTagPrefix("#analytics-chart") ||
      tagSet.has("#🎨 visual book") ||
      tags.some((t) => t.includes("visual book")) ||
      ((ext === ".svg" || ext === ".pdf") && /(?:triage\s+analytics|analytics\s+chart|executive\s+one[-_\s]?pager)/i.test(fileName))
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
      (fm && (fm.tpt_schema === "tpt-batch-report-v1" || _aaReadFm(fm, "readingTier"))) ||
      collectionLower.includes("triage reports")
    ) {
      category = "triage_report";
    }
    // 10. Manuscript & R&R (Evidence Loom compiled .docx/.tex/.qmd/.typ/.bib/.md & Rebuttal packets)
    else if (
      pathLower.includes("_manuscripts/") ||
      pathLower.startsWith("_manuscripts/") ||
      ext === ".docx" ||
      ext === ".tex" ||
      ext === ".qmd" ||
      ext === ".typ" ||
      ext === ".bib" ||
      /(?:response[-_\s]to[-_\s]reviewers|rebuttal|evidence[-_\s]loom)/i.test(fileName) ||
      hasTagPrefix("#evidence-loom") ||
      hasTagPrefix("#rebuttal")
    ) {
      category = "manuscript";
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
    const publishedYear = extractAssetPublishedYear(m, [title, fileName]);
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
    const readingTier = String(m.readingTier || _aaReadFm(fm, "readingTier") || "").trim();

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
      publishedYear,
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

  const STUDY_COVERAGE_SPECS = [
    { key: "VB", category: "visual_book", label: "Visual Book", color: "#A855F7" },
    { key: "REP", category: "triage_report", label: "Triage Report / Summary", color: "#38BDF8" },
    { key: "NLM", category: "notebooklm", label: "NotebookLM Packet / Synthesis", color: "#6366F1" },
    { key: "CON", category: "constellation", label: "Constellation Synthesis", color: "#8B5CF6" },
  ];

  function computeStudyRunCoverage(assetsOrRun) {
    const rawList = Array.isArray(assetsOrRun)
      ? assetsOrRun
      : assetsOrRun && Array.isArray(assetsOrRun.assets)
      ? assetsOrRun.assets
      : [];
    const list = rawList.filter((a) => a && typeof a === "object");
    const chips = STUDY_COVERAGE_SPECS.map((spec) => {
      const matching = list.filter((a) => a.category === spec.category);
      const current = matching.filter((a) => !a.isSuperseded && !a.isArchived);
      const latest = current[0] || matching[0] || null;
      const present = matching.length > 0;
      const tooltip = present
        ? `${spec.label}: ${matching.length} linked (${current.length} current)${latest && latest.dateISO ? ` · latest ${latest.dateISO}` : ""}`
        : `${spec.label}: Missing`;
      return {
        key: spec.key,
        category: spec.category,
        label: spec.label,
        color: spec.color,
        present,
        count: matching.length,
        currentCount: current.length,
        latestAssetId: latest ? String(latest.id || "") : "",
        tooltip,
      };
    });
    const byKey = Object.fromEntries(chips.map((c) => [c.key, c]));
    const presentCount = chips.filter((c) => c.present).length;
    return {
      chips,
      VB: byKey.VB,
      REP: byKey.REP,
      NLM: byKey.NLM,
      CON: byKey.CON,
      presentCount,
      totalSlots: chips.length,
      coveragePct: Math.round((presentCount / chips.length) * 100),
    };
  }

  function groupAssetsByStudyRun(assets, { groupByDate = false, sortBy = "newest" } = {}) {
    const list = (Array.isArray(assets) ? assets : []).map((raw) =>
      raw && raw.category && raw.normalizedScope !== undefined ? raw : classifyResearchAsset(raw)
    );

    const groups = new Map();
    for (const asset of list) {
      const ck = String(asset.citekey || "").trim().toLowerCase();
      const baseScope = ck ? `ck:${ck}` : asset.normalizedScope || normalizeScopeKey(asset.title || asset.id);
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
      const publishedYear =
        sorted.map((a) => String(a.publishedYear || "").trim()).find(Boolean) || "";
      const citekey =
        sorted.map((a) => String(a.citekey || "").trim()).find(Boolean) || "";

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
      const preferredScopeAsset =
        sorted.find((a) => a.parentTitle) ||
        sorted.find((a) => a.scopeName && !/^vs\s*(?:—|–|-)/i.test(a.scopeName)) ||
        newest;
      const scopeName = preferredScopeAsset.parentTitle || preferredScopeAsset.scopeName || newest.title || "Untitled Study";
      const summaryLine =
        assetCount >= 2
          ? `${assetCount} linked assets: ${chipLabels.join(" · ")}`
          : `1 asset: ${chipLabels.join(" · ")}`;

      out.push({
        id: `run_${fnv1aHash(g.key)}`,
        scopeName,
        normalizedScope: newest.normalizedScope || baseScopeFallback(scopeName),
        citekey,
        publishedYear,
        latestDateISO: newest.dateISO || "",
        latestMtime: Number(newest.mtime || 0),
        totalSizeBytes,
        totalSizeLabel: formatBytesHuman(totalSizeBytes),
        assetCount,
        supersededCount,
        isBundle: assetCount >= 2,
        categories: categoryChips.map((c) => c.category),
        categoryChips,
        coverage: computeStudyRunCoverage(sorted),
        summaryLine,
        assets: sorted,
      });
    }

    const mode = String(sortBy || "newest").trim().toLowerCase();
    out.sort((a, b) => {
      if (mode === "oldest") {
        const mt = Number(a.latestMtime || 0) - Number(b.latestMtime || 0);
        if (mt !== 0) return mt;
        return String(a.latestDateISO || "").localeCompare(String(b.latestDateISO || ""));
      }
      if (mode === "largest") {
        const sz = Number(b.totalSizeBytes || 0) - Number(a.totalSizeBytes || 0);
        if (sz !== 0) return sz;
      }
      if (mode === "name" || mode === "scope") {
        const nm = String(a.scopeName || "").localeCompare(String(b.scopeName || ""), undefined, { sensitivity: "base" });
        if (nm !== 0) return nm;
      }
      if (mode === "published_newest") {
        const ya = Number(a.publishedYear || 0);
        const yb = Number(b.publishedYear || 0);
        if (yb !== ya) return yb - ya;
        return String(a.scopeName || "").localeCompare(String(b.scopeName || ""), undefined, { sensitivity: "base" });
      }
      if (mode === "published_oldest") {
        const ya = Number(a.publishedYear || 9999);
        const yb = Number(b.publishedYear || 9999);
        if (ya !== yb) return ya - yb;
        return String(a.scopeName || "").localeCompare(String(b.scopeName || ""), undefined, { sensitivity: "base" });
      }
      const mt = Number(b.latestMtime || 0) - Number(a.latestMtime || 0);
      if (mt !== 0) return mt;
      const dt = String(b.latestDateISO || "").localeCompare(String(a.latestDateISO || ""));
      if (dt !== 0) return dt;
      return String(a.scopeName || "").localeCompare(String(b.scopeName || ""), undefined, { sensitivity: "base" });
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
        : category && typeof category.has === "function" && typeof category.size === "number"
        ? category
        : String(category || "all").trim();

    const filtered = (Array.isArray(assets) ? assets : []).filter((a) => {
      if (!a || typeof a !== "object") return false;
      if (onlySuperseded && !a.isSuperseded) return false;
      if (catFilter && typeof catFilter.has === "function" && typeof catFilter.size === "number") {
        if (catFilter.size > 0 && !catFilter.has(a.category)) return false;
      } else if (catFilter && catFilter !== "all" && a.category !== catFilter) {
        return false;
      }
      if (q) {
        const hay = [
          a.title,
          a.parentTitle,
          a.fileName,
          a.scopeName,
          a.path,
          a.citekey,
          a.publishedYear,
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
        return String(a.scopeName || a.title || a.fileName || "").localeCompare(
          String(b.scopeName || b.title || b.fileName || ""),
          undefined,
          { sensitivity: "base" }
        );
      }
      if (mode === "scope") {
        const sc = String(a.scopeName || "").localeCompare(String(b.scopeName || ""), undefined, { sensitivity: "base" });
        if (sc !== 0) return sc;
        return compareAssetsNewestFirst(a, b);
      }
      if (mode === "published_newest") {
        const ya = Number(a.publishedYear || 0);
        const yb = Number(b.publishedYear || 0);
        if (yb !== ya) return yb - ya;
        return String(a.scopeName || a.title || "").localeCompare(String(b.scopeName || b.title || ""), undefined, { sensitivity: "base" });
      }
      if (mode === "published_oldest") {
        const ya = Number(a.publishedYear || 9999);
        const yb = Number(b.publishedYear || 9999);
        if (ya !== yb) return ya - yb;
        return String(a.scopeName || a.title || "").localeCompare(String(b.scopeName || b.title || ""), undefined, { sensitivity: "base" });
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
    const excludedIrbFiles = [];
    let payloadStrippedCount = 0;
    const payloadWarnings = [];
    let totalBytes = 0;

    for (let i = 0; i < items.length; i++) {
      const raw = items[i];
      const rawPath = raw.path || raw.filePath || "";
      const rawName = raw.name || raw.fileName || "";
      if (isIrbLocalOnlyPath(rawPath || rawName) || isIrbLocalOnlyPath(rawName)) {
        const excludedLabel = sanitizeArchiveEntryName(rawName || rawPath, "irb_local_only_file");
        excludedIrbFiles.push(excludedLabel);
        payloadStrippedCount++;
        payloadWarnings.push("Excluded local-only IRB pseudonym key file from delivery bundle");
        continue;
      }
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
      if (ArrayBuffer.isView && ArrayBuffer.isView(raw.data)) {
        const rawBytes = new Uint8Array(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength);
        const scrubbedRes = scrubPayloadBytesIfText(rawBytes, finalName, { vaultName });
        if (scrubbedRes.privacy) {
          payloadStrippedCount += Number(scrubbedRes.privacy.strippedCount || 0);
          for (const w of scrubbedRes.privacy.warnings || []) payloadWarnings.push(w);
        }
        dataBytes = scrubbedRes.bytes;
      } else if (Object.prototype.toString.call(raw.data) === "[object ArrayBuffer]") {
        const rawBytes = new Uint8Array(raw.data);
        const scrubbedRes = scrubPayloadBytesIfText(rawBytes, finalName, { vaultName });
        if (scrubbedRes.privacy) {
          payloadStrippedCount += Number(scrubbedRes.privacy.strippedCount || 0);
          for (const w of scrubbedRes.privacy.warnings || []) payloadWarnings.push(w);
        }
        dataBytes = scrubbedRes.bytes;
      } else {
        const cleaned = scrubTextOrJsonContent(String(raw.data == null ? "" : raw.data), finalName, { vaultName });
        payloadStrippedCount += Number(cleaned.privacy.strippedCount || 0);
        for (const w of cleaned.privacy.warnings || []) payloadWarnings.push(w);
        dataBytes = encodeUtf8Bytes(cleaned.text);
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
      "> **Privacy Pre-Flight:** Verified clean — local filesystem paths, vault names, API credentials, and IRB key files scrubbed from manifest and text assets.",
      "",
      "## Included Research Outputs",
      "",
      "| # | Category | File | Study Scope | Date | Size |",
      "| :---: | :--- | :--- | :--- | :---: | :---: |",
      ...prepared.map(
        (p, idx) =>
          `| ${idx + 1} | ${escapeMdCell(p.categoryLabel)} | \`${escapeMdCell(p.archiveName)}\` | ${escapeMdCell(p.scopeLabel)} | ${escapeMdCell(p.dateLabel)} | ${escapeMdCell(p.sizeLabel)} |`
      ),
      ...(excludedIrbFiles.length
        ? [
            "",
            "## Privacy Exclusions (Local-Only IRB Files Blocked)",
            "",
            ...excludedIrbFiles.map(
              (fn) => `- Blocked \`${escapeMdCell(fn)}\` (local-only IRB pseudonym key file excluded from colleague delivery)`
            ),
          ]
        : []),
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
      excludedIrbFiles,
      privacyReport: {
        strippedCount: scopeScrub.strippedCount + manifestPrivacy.strippedCount + payloadStrippedCount,
        warnings: [...new Set([...scopeScrub.warnings, ...manifestPrivacy.warnings, ...payloadWarnings])],
        excludedIrbFiles,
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
    if (item == null) return "unclassified";
    const isPrim = typeof item === "string" || typeof item === "number";
    if (!isPrim && typeof item !== "object") return "unclassified";
    const tier = String(isPrim ? item : item.readingTier || item.tier || "").trim().toLowerCase();
    const tags = !isPrim && Array.isArray(item.tags) ? item.tags.map((t) => String(t).toLowerCase()) : [];
    if (
      tier === "tier1" ||
      tier === "tier-1" ||
      tier === "1" ||
      tier === "full" ||
      tier.includes("tier 1") ||
      tier.includes("full read") ||
      tier.includes("deep read") ||
      /\bfull\b/.test(tier) ||
      tags.some((t) => t.includes("triage-tier-1") || t === "#tier-1")
    ) {
      return "tier1";
    }
    if (
      tier === "tier2" ||
      tier === "tier-2" ||
      tier === "2" ||
      tier === "skim" ||
      tier.includes("tier 2") ||
      tier.includes("selective") ||
      tier.includes("targeted") ||
      /\bskim\b/.test(tier) ||
      tags.some((t) => t.includes("triage-tier-2") || t === "#tier-2")
    ) {
      return "tier2";
    }
    if (
      tier === "tier3" ||
      tier === "tier-3" ||
      tier === "3" ||
      tier === "parked" ||
      tier.includes("tier 3") ||
      tier.includes("reference") ||
      tier.includes("park") ||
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
    const byYearSlot = {};
    const authorCounts = {};
    let unattributedAuthorCount = 0;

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
      const itemBySlot = {};
      for (const s of normSlots) itemBySlot[String(s.num)] = 0;

      if (it.slotCounts && typeof it.slotCounts === "object") {
        for (const [k, v] of Object.entries(it.slotCounts)) {
          const sk = String(k).trim();
          const n = Math.max(0, Math.floor(safeNum(v, 0)));
          if (Object.prototype.hasOwnProperty.call(slotCounts, sk)) {
            slotCounts[sk] += n;
            itemBySlot[sk] += n;
            itemPassages += n;
          }
        }
      } else if (it.bySlot && typeof it.bySlot === "object") {
        for (const [k, v] of Object.entries(it.bySlot)) {
          const sk = String(k).trim();
          const n = Math.max(0, Math.floor(safeNum(v, 0)));
          if (Object.prototype.hasOwnProperty.call(slotCounts, sk)) {
            slotCounts[sk] += n;
            itemBySlot[sk] += n;
            itemPassages += n;
          }
        }
      } else if (Array.isArray(it.highlights) && it.highlights.length) {
        for (const hl of it.highlights) {
          if (!hl || typeof hl !== "object") continue;
          const sk = String(hl.slot || hl.slotNum || "").trim();
          if (Object.prototype.hasOwnProperty.call(slotCounts, sk)) {
            slotCounts[sk]++;
            itemBySlot[sk]++;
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

      // Publication year x taxonomy slot bucket
      const pubYear = extractPublicationYearFromItem(it);
      if (pubYear) {
        if (!byYearSlot[pubYear]) {
          const init = { papers: 0, total: 0 };
          for (const s of normSlots) init[String(s.num)] = 0;
          byYearSlot[pubYear] = init;
        }
        const yb = byYearSlot[pubYear];
        yb.papers += 1;
        let yrCoded = 0;
        for (const s of normSlots) {
          const k = String(s.num);
          yb[k] += itemBySlot[k] || 0;
          yrCoded += itemBySlot[k] || 0;
        }
        yb.total += yrCoded;
      }

      // Author / Research group attribution
      const leadVoice = extractLeadAuthorFromItem(it);
      if (leadVoice) {
        authorCounts[leadVoice] = (authorCounts[leadVoice] || 0) + 1;
      } else {
        unattributedAuthorCount++;
      }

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

    // Chronological velocity timeline (always compute both daily & weekly buckets)
    const sortedDays = [...dateBuckets.values()].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    const velocityDaily = sortedDays.map((d) => ({
      bucket: d.dateISO,
      label: d.dateISO.slice(5),
      papers: d.papers,
      passages: d.passages,
    }));
    const weekMapAll = new Map();
    for (const d of sortedDays) {
      const dt = new Date(`${d.dateISO}T12:00:00Z`);
      const dayOfWeek = (dt.getUTCDay() + 6) % 7; // Mon=0
      const mon = new Date(dt.getTime() - dayOfWeek * 86400000);
      const wkKey = mon.toISOString().slice(0, 10);
      if (!weekMapAll.has(wkKey)) weekMapAll.set(wkKey, { bucket: wkKey, label: wkKey.slice(5), papers: 0, passages: 0 });
      const wb = weekMapAll.get(wkKey);
      wb.papers += d.papers;
      wb.passages += d.passages;
    }
    const velocityWeekly = [...weekMapAll.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));

    const velocityGranularity = sortedDays.length > 14 ? "week" : "day";
    const velocityTimeline = velocityGranularity === "week" ? velocityWeekly : velocityDaily;

    const peakPapers = velocityTimeline.reduce((m, v) => Math.max(m, v.papers), 0);
    const peakPassages = velocityTimeline.reduce((m, v) => Math.max(m, v.passages), 0);

    const yearDriftSeries = normalizeByYearSlotSeries(byYearSlot, normSlots);
    const authorConcentration = computeAuthorConcentration(authorCounts, {
      unattributedCount: unattributedAuthorCount,
      totalPapers: items.length,
    });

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
      velocityDaily,
      velocityWeekly,
      peakPapers,
      peakPassages,
      byYearSlot,
      yearDriftSeries,
      authorCounts,
      authorConcentration,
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

    const svgUid = ++_ccSvgUid;
    const sparkGradId = `tptSparkGrad-${svgUid}`;
    const prismaClipId = `tptPrismaBarClip-${svgUid}`;
    const out = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeHtml(title)}">`,
      `  <title>${escapeHtml(title)}</title>`,
      `  <desc>Pure-vector corpus triage statistics: 9-color taxonomy balance, PRISMA reading tiers, Objective x Lens saturation heatmap, and triage velocity sparkline.</desc>`,
      `  <defs>`,
      `    <linearGradient id="${sparkGradId}" x1="0" y1="0" x2="0" y2="1">`,
      `      <stop offset="0%" stop-color="${pal.accent}" stop-opacity="0.34"/>`,
      `      <stop offset="100%" stop-color="${pal.accent}" stop-opacity="0.02"/>`,
      `    </linearGradient>`,
      `    <clipPath id="${prismaClipId}">`,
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
    const barTrackX = p1X + 236;
    const barTrackW = 198;
    slots.slice(0, 9).forEach((s, idx) => {
      const rowY = p1Y + 50 + idx * 25;
      const hex = validHex(s.hex, "#888888");
      const count = safeNum(s.count, 0);
      const pct = safeNum(s.sharePct, 0);
      const fillW = count > 0 ? Math.max(11, Math.round((count / maxSlotCount) * barTrackW)) : 0;
      const strokeAttr = isNearWhiteHex(hex) ? ` stroke="${pal.whiteStroke}" stroke-width="1.2"` : "";
      const barStroke = isNearWhiteHex(hex) ? ` stroke="${pal.whiteStroke}" stroke-width="0.9"` : "";
      const lbl = clipSvgLabel(`${s.num}. ${s.name}`, 29);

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

      out.push(`    <g clip-path="url(#${prismaClipId})">`);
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
        `    <polygon points="${areaPoints}" fill="url(#${sparkGradId})"/>`,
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
        `    <text x="${p3X + Math.round(p3W / 2)}" y="${p3Y + 138}" font-family="${font}" font-size="13" fill="${pal.muted}" text-anchor="middle">Add Research Objectives in the Objectives tab to visualize live Objective x Lens saturation coverage.</text>`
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
      `  <text x="28" y="${H - 22}" font-family="${font}" font-size="10.5" fill="${pal.muted}">Aporia Atelier Command Center · Verbatim-Verified Corpus Telemetry</text>`,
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

  // ── Extensible Aporia Atelier Suite Registry Helper ────────────────────────

  function createSuiteRegistryAdapter(hostObj, propName = "__researcherSuiteRegistry") {
    const host = hostObj && (typeof hostObj === "object" || typeof hostObj === "function") ? hostObj : {};
    if (host[propName] && typeof host[propName].registerPlugin === "function") {
      // Backwards-compatible upgrade of pre-existing registry stub with reactive notifications,
      // full descriptor capability preservation, Asset Hub folder discovery, and ego-graph delegation.
      const existing = host[propName];
      const extraListeners = new Set();
      const isDeadFn = (fn) => {
        try {
          return typeof Components !== "undefined" && Components.utils && typeof Components.utils.isDeadWrapper === "function" && Components.utils.isDeadWrapper(fn);
        } catch (_) {
          return false;
        }
      };
      const notifyExtra = (event, detail) => {
        for (const fn of [...extraListeners]) {
          if (isDeadFn(fn)) {
            extraListeners.delete(fn);
            continue;
          }
          try {
            fn(event, detail);
          } catch (e) {
            if (/dead object/i.test(String((e && e.message) || e || "")) || isDeadFn(fn)) {
              extraListeners.delete(fn);
            }
          }
        }
      };

      if (typeof existing.subscribe !== "function" && typeof existing.onChange !== "function") {
        const polyListeners = new Set();
        const notifyPoly = (event, detail) => {
          for (const fn of [...polyListeners]) {
            if (isDeadFn(fn)) {
              polyListeners.delete(fn);
              continue;
            }
            try {
              fn(event, detail);
            } catch (e) {
              if (/dead object/i.test(String((e && e.message) || e || "")) || isDeadFn(fn)) {
                polyListeners.delete(fn);
              }
            }
          }
        };
        existing.subscribe = function (listener) {
          if (typeof listener !== "function") return () => {};
          polyListeners.add(listener);
          extraListeners.add(listener);
          return () => {
            polyListeners.delete(listener);
            extraListeners.delete(listener);
          };
        };
        existing.onChange = existing.subscribe;
        if (!existing._ccNotifyingWrapped) {
          existing._ccNotifyingWrapped = true;
          const rawReg = existing.registerPlugin;
          const origRegister = rawReg.bind(existing);
          existing.registerPlugin = function (descriptor) {
            const res = origRegister(descriptor);
            if (res && typeof res === "object" && descriptor && typeof descriptor === "object") {
              try {
                for (const k of Object.keys(descriptor)) {
                  if (!(k in res)) res[k] = descriptor[k];
                }
              } catch (_) {}
            }
            notifyPoly("register", res || descriptor);
            return res;
          };
          if (existing.register === rawReg) existing.register = existing.registerPlugin;
          if (typeof existing.unregisterPlugin === "function") {
            const rawUnreg = existing.unregisterPlugin;
            const origUnregister = rawUnreg.bind(existing);
            existing.unregisterPlugin = function (id) {
              const res = origUnregister(id);
              notifyPoly("unregister", { id: String(id || "").trim() });
              return res;
            };
            if (existing.unregister === rawUnreg) existing.unregister = existing.unregisterPlugin;
          }
        }
      } else {
        if (typeof existing.subscribe !== "function" && typeof existing.onChange === "function") {
          existing.subscribe = existing.onChange;
        }
        if (typeof existing.onChange !== "function" && typeof existing.subscribe === "function") {
          existing.onChange = existing.subscribe;
        }
        if (!existing._ccExtraSubWrapped && typeof existing.subscribe === "function") {
          existing._ccExtraSubWrapped = true;
          const origSub = existing.subscribe.bind(existing);
          const wrappedSub = function (listener) {
            if (typeof listener !== "function") return () => {};
            extraListeners.add(listener);
            const unsubOrig = origSub(listener);
            return () => {
              extraListeners.delete(listener);
              if (typeof unsubOrig === "function") unsubOrig();
            };
          };
          existing.subscribe = wrappedSub;
          existing.onChange = wrappedSub;
        }
        if (!existing._ccCapPreservedWrapped) {
          existing._ccCapPreservedWrapped = true;
          const rawReg = existing.registerPlugin;
          const origRegister = rawReg.bind(existing);
          existing.registerPlugin = function (descriptor) {
            const res = origRegister(descriptor);
            if (res && typeof res === "object" && descriptor && typeof descriptor === "object") {
              try {
                for (const k of Object.keys(descriptor)) {
                  if (!(k in res)) res[k] = descriptor[k];
                }
              } catch (_) {}
            }
            return res;
          };
          if (existing.register === rawReg) existing.register = existing.registerPlugin;
        }
      }

      if (typeof existing.getPlugin !== "function") {
        existing.getPlugin = function (id) {
          const cleanId = String(id || "").trim();
          const list = typeof existing.listPlugins === "function" ? existing.listPlugins() : [];
          return list.find((p) => p && String(p.id || "").trim() === cleanId) || null;
        };
      }

      if (typeof existing.registerAssetFolder !== "function" || typeof existing.listAssetFolders !== "function") {
        const extraFolders = new Map();
        if (typeof existing.registerAssetFolder !== "function") {
          existing.registerAssetFolder = function (folderPath, meta = {}) {
            const clean = String(folderPath || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").trim();
            if (!clean) return false;
            extraFolders.set(clean.toLowerCase(), Object.assign({ path: clean }, meta || {}));
            notifyExtra("registerAssetFolder", { path: clean });
            return true;
          };
        }
        if (typeof existing.listAssetFolders !== "function") {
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
      }
      if (typeof existing.getEgoNeighbors !== "function") {
        existing.getEgoNeighbors = function (keyOrPath, opts = {}) {
          const list = typeof existing.listPlugins === "function" ? existing.listPlugins() : [];
          for (const p of list) {
            if (p && typeof p.getEgoNeighbors === "function") {
              try {
                const res = p.getEgoNeighbors(keyOrPath, opts);
                if (Array.isArray(res) && res.length) return res;
              } catch (_) {}
            }
          }
          return [];
        };
      }
      if (typeof existing.focusPaper !== "function") {
        existing.focusPaper = function (keyOrPath, opts = {}) {
          const list = typeof existing.listPlugins === "function" ? existing.listPlugins() : [];
          for (const p of list) {
            if (p && typeof p.focusPaper === "function") {
              try {
                return p.focusPaper(keyOrPath, opts);
              } catch (_) {}
            }
          }
          return false;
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
          if (typeof Components !== "undefined" && Components.utils && typeof Components.utils.isDeadWrapper === "function" && Components.utils.isDeadWrapper(fn)) {
            listeners.delete(fn);
            continue;
          }
          fn(event, detail);
        } catch (e) {
          if (/dead object/i.test(String((e && e.message) || e || ""))) {
            listeners.delete(fn);
          }
        }
      }
    };

    const registry = {
      version: "1.2",
      registerPlugin(descriptor) {
        if (!descriptor || typeof descriptor !== "object" || !descriptor.id) {
          throw new Error("Suite plugin descriptor requires a non-empty id");
        }
        const id = String(descriptor.id).trim();
        const entry = Object.assign({}, descriptor, {
          id,
          name: String(descriptor.name || id).trim(),
          layer: Number.isFinite(Number(descriptor.layer)) ? Number(descriptor.layer) : 99,
          version: String(descriptor.version || "").trim(),
          getHealth: typeof descriptor.getHealth === "function" ? descriptor.getHealth : null,
          getPalette: typeof descriptor.getPalette === "function" ? descriptor.getPalette : null,
          applyPalette: typeof descriptor.applyPalette === "function" ? descriptor.applyPalette : null,
          getActions: typeof descriptor.getActions === "function" ? descriptor.getActions : null,
          getEgoNeighbors: typeof descriptor.getEgoNeighbors === "function" ? descriptor.getEgoNeighbors : null,
          focusPaper: typeof descriptor.focusPaper === "function" ? descriptor.focusPaper : null,
          assetFolders: Array.isArray(descriptor.assetFolders) ? descriptor.assetFolders.slice() : [],
          getAssetFolders: typeof descriptor.getAssetFolders === "function" ? descriptor.getAssetFolders : null,
          registeredAt: nowIsoString(),
        });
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

      onChange(listener) {
        return registry.subscribe(listener);
      },

      getEgoNeighbors(keyOrPath, opts = {}) {
        for (const p of registry.listPlugins()) {
          if (p && typeof p.getEgoNeighbors === "function") {
            try {
              const res = p.getEgoNeighbors(keyOrPath, opts);
              if (Array.isArray(res) && res.length) return res;
            } catch (_) {}
          }
        }
        return [];
      },

      focusPaper(keyOrPath, opts = {}) {
        for (const p of registry.listPlugins()) {
          if (p && typeof p.focusPaper === "function") {
            try {
              return p.focusPaper(keyOrPath, opts);
            } catch (_) {}
          }
        }
        return false;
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
            profileName: String(b.profileName || b.projectTitle || "").trim().slice(0, 120),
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
    const rowLabel = r.matrixMode === "cohen-2-coder" ? `Rows: ${String(r.matrixRowCoder || "Coder A").toUpperCase()}` : "Rows: earlier coder in pair";
    const colLabel = r.matrixMode === "cohen-2-coder" ? `Columns: ${String(r.matrixColCoder || "Coder B").toUpperCase()}` : "Columns: later coder in pair";
    const kVal = r.kappa != null && r.kappa !== "" && Number.isFinite(Number(r.kappa)) ? Number(r.kappa) : null;
    const pctVal = r.percentAgreement != null && r.percentAgreement !== "" && Number.isFinite(Number(r.percentAgreement)) ? Number(r.percentAgreement) : null;
    const nCoders = Math.max(0, Math.round(safeNum(r.N_coders, 0)));
    const nUnits = Math.max(0, Math.round(safeNum(r.N_units, 0)));
    const kTxt = kVal == null ? "n/a" : kVal.toFixed(3);
    const pctTxt = pctVal == null ? "n/a" : `${pctVal.toFixed(1)}%`;
    const irrLabel = String(r.label || (kVal == null ? "Insufficient data" : landisKochLabel(kVal)));
    const parts = [];
    parts.push(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif" role="img" aria-label="${escapeXmlAttr(title)}">`
    );
    parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${pal.bg}"/>`);
    parts.push(`<g data-section="irr-header">`);
    parts.push(`<text x="32" y="44" font-size="22" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(title, 60))}</text>`);
    parts.push(
      `<text x="32" y="72" font-size="13" fill="${pal.muted}">${escapeHtml(r.methodLabel || "No IRR method")} · ${nCoders} coders · ${nUnits} units · ${escapeHtml(dateStr)}</text>`
    );
    parts.push(`<rect x="32" y="88" width="210" height="44" rx="10" fill="${pal.card}" stroke="${pal.border}"/>`);
    parts.push(`<text x="46" y="116" font-size="15" font-weight="700" fill="${pal.agree}">κ = ${kTxt}</text>`);
    parts.push(`<text x="130" y="116" font-size="12" fill="${pal.text}">${escapeHtml(irrLabel)}</text>`);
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
      const ps = perSlot.find((p) => p && p.slot === i + 1);
      const cy = top + i * cell + cell / 2;
      const k = ps && ps.kappa != null && ps.kappa !== "" && Number.isFinite(Number(ps.kappa)) ? Number(ps.kappa) : null;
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

  const _xmlAttrReCache = new Map();
  function xmlAttr(tagText, name) {
    let re = _xmlAttrReCache.get(name);
    if (!re) {
      re = new RegExp(`\\s${name}="([^"]*)"`);
      _xmlAttrReCache.set(name, re);
    }
    const m = re.exec(tagText);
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
    const isBytes =
      (ArrayBuffer.isView && ArrayBuffer.isView(input)) ||
      Object.prototype.toString.call(input) === "[object ArrayBuffer]";
    if (isBytes) {
      const bytes = ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : new Uint8Array(input);
      if (bytes.length === 0) {
        throw new Error("Empty file — choose a Multi-Coder IRR Bundle (.json) or REFI-QDA project (.qdpx).");
      }
      if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
        throw new Error("This is a PDF document (.pdf), not a Multi-Coder IRR Bundle (.json) or REFI-QDA project (.qdpx).");
      }
      if (!triageCore || typeof triageCore.readZipEntries !== "function") throw new Error("QDPX parsing requires triageCore.readZipEntries");
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
        throw new Error("Not a valid .qdpx ZIP archive — choose a Multi-Coder IRR Bundle (.json), REFI-QDA (.qdpx / .qde), or click Scan Vault for #coder-ID Notes.");
      }
      const zip = triageCore.readZipEntries(bytes);
      const entries = Array.isArray(zip) ? zip : (zip && Array.isArray(zip.entries) ? zip.entries : []);
      if (entries.some((e) => /^word\/document\.xml$/i.test(e.name))) {
        throw new Error("This is a Microsoft Word (.docx) manuscript, not an IRR Coder Bundle (.json / .qdpx). Open .docx manuscripts in Evidence Loom.");
      }
      const entry = entries.find((e) => /(?:^|\/)project\.qde$/i.test(e.name)) || entries.find((e) => /\.qde$/i.test(e.name));
      if (!entry) {
        if (entries.some((e) => /(?:^|\/)(?:00_Contents|Contents|00_START_HERE|00_SHARE_KIT_MANIFEST)\.md$/i.test(e.name) || /Methodology_Pack\.md$/i.test(e.name))) {
          throw new Error("This is a Colleague Share Kit (.zip), not an IRR Coder Bundle. Open Share Kit .zip files in Command Center → Share & Diff.");
        }
        throw new Error("No project.qde found inside QDPX archive — choose a REFI-QDA project (.qdpx) with coded selections or a tpt-irr-bundle-v1 (.json) file.");
      }
      return { codings: parseRefiQdaCodingsXML(entry.text(), { taxonomy }), units: [] };
    }
    if (typeof input === "string") {
      const t = input.trim();
      if (!t) {
        throw new Error("Empty Coder Bundle — choose a Multi-Coder IRR Bundle (.json) or REFI-QDA (.qdpx / .qde), or click Scan Vault for #coder-ID Notes.");
      }
      if (t.startsWith("PK\u0003\u0004") || /^PK[\x03\x05\x07][\x04\x06\x08]/.test(t)) {
        throw new Error("Binary ZIP archive detected — select the .qdpx archive via the file picker (or open Share Kit .zip files in Share & Diff).");
      }
      if (t.startsWith("%PDF-")) {
        throw new Error("This is a PDF document (.pdf), not a Multi-Coder IRR Bundle (.json / .qdpx).");
      }
      if (/<!--\s*AA_CHRONICLE_|^aa_chronicle_schema\s*:/im.test(t)) {
        throw new Error("This file is a Study Chronicle (.md), not an IRR Coder Bundle. Open it in Command Center → Study Chronicle.");
      }
      if (/tpt-methodology-pack-v1|tpt-study-pack-v1|#methodology-pack/i.test(t)) {
        throw new Error("This file is a Methodology / Study Pack (.md), not an IRR Coder Bundle. Open it in Command Center → Share & Diff.");
      }
      if (t.startsWith("<")) {
        if (/<CodeBook\b/i.test(t) && !/<NoteSelection\b|<PlainTextSelection\b|<PDFSelection\b|<Coding\b/i.test(t)) {
          throw new Error("This is a codebook-only REFI-QDA (.qdc) file with 0 coded excerpts. Import a full .qdpx project (project.qde) or a tpt-irr-bundle-v1 (.json) bundle.");
        }
        return { codings: parseRefiQdaCodingsXML(t, { taxonomy }), units: [] };
      }
      if (/^---\r?\n|^#\s+\S/m.test(t) && t[0] !== "{" && t[0] !== "[") {
        if (/#coder-[a-z0-9]{2,12}\b|^coder(?:_?id)?\s*:/im.test(t)) {
          const mdCodings = extractCodingsFromMarkdownNote(t, { taxonomy });
          if (mdCodings.length > 0) return { codings: mdCodings, units: [] };
        }
        throw new Error("This is a Markdown (.md) note, not a JSON Coder Bundle. Tag teammate notes with #coder-ID and click Scan for Multi-Coder IRR, or select a .json / .qdpx bundle.");
      }
      let parsedJson;
      try {
        parsedJson = JSON.parse(t);
      } catch (_err) {
        throw new Error("Malformed JSON in Coder Bundle — verify the file is a complete tpt-irr-bundle-v1 (.json) export or REFI-QDA (.qdpx) project.");
      }
      return parseIrrCodingInput(parsedJson, { taxonomy, triageCore });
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
    if (codings.length === 0 && units.length === 0 && input && typeof input === "object" && !Array.isArray(input)) {
      if (input.slots || input.schema === PALETTE_SCHEMA) {
        throw new Error("This JSON file is a 9-Slot Taxonomy Palette (Palette_Only.json), not a Multi-Coder IRR Bundle. Import palettes in Palettes or Share & Diff.");
      }
      if (Array.isArray(input.researchProfiles) || Array.isArray(input.objectives)) {
        throw new Error("This JSON file contains Research Objectives, not a Multi-Coder IRR Bundle. Import objectives in Objectives or Share & Diff.");
      }
      if (Array.isArray(input.blueprints)) {
        throw new Error("This JSON file is an Atelier Organon Blueprint Pack, not a Multi-Coder IRR Bundle. Import it in Atelier Organon → Blueprint Studio.");
      }
      if (input.schema !== IRR_BUNDLE_SCHEMA && !Array.isArray(input.codings) && !Array.isArray(input.units) && !Array.isArray(input.bundles)) {
        throw new Error("No multi-coder ratings or tpt-irr-bundle-v1 codings found in this JSON file.");
      }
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

  // ── Pillar 4 (v1.17.0): Modular 8-Chart Pure-Vector SVG / PDF / OLED HTML Analytics Engine ──

  const ANALYTICS_CHARTS = [
    {
      id: "coding_balance",
      num: 1,
      shortLabel: "1. Balance",
      title: "9-Color Taxonomy Coding Balance",
      caption: "Horizontal distribution of verbatim-verified passages across all 9 taxonomy slots with proportional share and target balance guide.",
    },
    {
      id: "prisma_funnel",
      num: 2,
      shortLabel: "2. PRISMA Funnel",
      title: "PRISMA Screening & Reading-Tier Funnel",
      caption: "Screening disposition from identified corpus records to triaged sources and Tier 1 Full Read, Tier 2 Targeted, and Tier 3 Reference queues.",
    },
    {
      id: "objective_heatmap",
      num: 3,
      shortLabel: "3. Objective x Lens",
      title: "Objective x Lens Saturation Heatmap",
      caption: "Evidence density across active Research Objectives and operationalized lenses, highlighting saturated cells, growing lenses, and blind spots.",
    },
    {
      id: "velocity_sparkline",
      num: 4,
      shortLabel: "4. Velocity",
      title: "Triage Velocity & Momentum Sparkline",
      caption: "Chronological momentum of triaged papers and verified passages across daily or weekly research sessions.",
    },
    {
      id: "year_taxonomy_drift",
      num: 5,
      shortLabel: "5. Year x Drift",
      title: "Publication Year x Taxonomy Drift Stacked Ribbon",
      caption: "Chronological shifts in findings, theories, methods, limitations, and knowledge gaps across publication years in the corpus.",
    },
    {
      id: "author_concentration",
      num: 6,
      shortLabel: "6. Author N_eff",
      title: "Author / Research Group Concentration Donut (N_eff)",
      caption: "Inverse Herfindahl effective author diversity (N_eff = 1 / sum(p_i^2)) flagging potential echo-chamber dominance when N_eff < 5.",
    },
    {
      id: "irr_confusion",
      num: 7,
      shortLabel: "7. IRR kappa Matrix",
      title: "Inter-Rater Reliability (kappa) Confusion Matrix",
      caption: "Pairwise and multi-coder slot agreement matrix visualizing exact diagonal consensus and off-diagonal coding confusion.",
    },
    {
      id: "executive_one_pager",
      num: 8,
      shortLabel: "8. Executive One-Pager",
      title: "Executive Research One-Pager Poster (16:9)",
      caption: "Widescreen 16:9 briefing poster combining 4 KPI tiles, 9-Color Taxonomy Balance, PRISMA split, active Objectives, and top Constellation & Gap discoveries.",
    },
  ];

  const ANALYTICS_CHART_ALIASES = {
    balance: "coding_balance",
    "1": "coding_balance",
    prisma: "prisma_funnel",
    "2": "prisma_funnel",
    heatmap: "objective_heatmap",
    "3": "objective_heatmap",
    velocity: "velocity_sparkline",
    "4": "velocity_sparkline",
    drift: "year_taxonomy_drift",
    year_drift: "year_taxonomy_drift",
    "5": "year_taxonomy_drift",
    author: "author_concentration",
    neff: "author_concentration",
    "6": "author_concentration",
    irr: "irr_confusion",
    irr_matrix: "irr_confusion",
    "7": "irr_confusion",
    onepager: "executive_one_pager",
    one_pager: "executive_one_pager",
    poster: "executive_one_pager",
    "8": "executive_one_pager",
  };

  function normalizeAnalyticsChartId(chartId) {
    const raw = String(chartId || "coding_balance").trim().toLowerCase();
    if (ANALYTICS_CHARTS.some((c) => c.id === raw)) return raw;
    return ANALYTICS_CHART_ALIASES[raw] || "coding_balance";
  }

  function extractPublicationYearFromItem(item) {
    if (!item || typeof item !== "object") return "";
    const fm = item.frontmatter && typeof item.frontmatter === "object" ? item.frontmatter : null;
    const directCandidates = [
      item.year,
      item.pubYear,
      item.publicationYear,
      fm && fm.year,
      fm && fm.publication_year,
    ];
    for (const cand of directCandidates) {
      if (cand == null) continue;
      const s = String(cand).trim();
      const m = /\b(1[89]\d{2}|20\d{2})\b/.exec(s);
      if (m) return m[1];
    }
    const ck = String(item.citekey || item.citationKey || (fm && (fm.citekey || fm.citationKey)) || "").trim();
    if (ck) {
      const cm = /(1[89]\d{2}|20\d{2})/.exec(ck);
      if (cm) return cm[1];
    }
    const cit = String(item.citation || (fm && fm.citation) || "").trim();
    if (cit) {
      const ym = /\b(1[89]\d{2}|20\d{2})\b/.exec(cit);
      if (ym) return ym[1];
    }
    const title = String(item.title || "").trim();
    if (title && !/^20\d{2}-\d{2}-\d{2}/.test(title)) {
      const tm = /\(\s*(1[89]\d{2}|20\d{2})[a-z]?\s*\)/.exec(title) || /\b(19\d{2}|20[0-2]\d)\b/.exec(title);
      if (tm) return tm[1];
    }
    return "";
  }

  function titleCaseName(raw) {
    const clean = String(raw || "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    if (/[A-Z]/.test(clean.slice(1))) return clean;
    return clean
      .split(" ")
      .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ""))
      .join(" ");
  }

  function extractLeadAuthorFromItem(item) {
    if (!item || typeof item !== "object") return "";
    const fm = item.frontmatter && typeof item.frontmatter === "object" ? item.frontmatter : null;
    const directGroup = item.authorGroup || item.researchGroup || item.firstAuthor || (fm && (fm.author_group || fm.first_author));
    if (directGroup && String(directGroup).trim()) {
      return clipSvgLabel(String(directGroup).trim(), 36);
    }
    const creators = item.creators || item.authors || (fm && (fm.authors || fm.author || fm.creators));
    if (Array.isArray(creators) && creators.length > 0) {
      const first = creators[0];
      if (first && typeof first === "object") {
        const name = String(first.lastName || first.family || first.name || "").trim();
        if (name) return clipSvgLabel(name, 36);
      } else if (typeof first === "string" && first.trim()) {
        const rawFirst = first.trim();
        const surname = rawFirst.includes(",") ? rawFirst.split(",")[0].trim() : rawFirst.split(/\s+/).slice(-1)[0].trim();
        if (surname) return clipSvgLabel(surname, 36);
      }
    } else if (typeof creators === "string" && creators.trim()) {
      const firstPart = creators.split(/;|(?:\s+and\s+)|&/i)[0].trim();
      if (firstPart) {
        const surname = firstPart.includes(",") ? firstPart.split(",")[0].trim() : firstPart;
        if (surname) return clipSvgLabel(surname, 36);
      }
    }
    if (typeof item.author === "string" && item.author.trim()) {
      const a = item.author.split(/;|(?:\s+and\s+)|&/i)[0].trim();
      if (a) return clipSvgLabel(a.includes(",") ? a.split(",")[0].trim() : a, 36);
    }
    const ck = String(item.citekey || item.citationKey || (fm && (fm.citekey || fm.citationKey)) || "")
      .replace(/^@/, "")
      .trim();
    if (ck) {
      const m = /^([A-Za-z][A-Za-z'-]{1,28}?)(?:_|1[89]\d{2}|20\d{2})/.exec(ck);
      if (m && !/^(?:source|item|note|paper|doc|batch|triage|report|pack)$/i.test(m[1])) {
        return titleCaseName(m[1]);
      }
    }
    const cit = String(item.citation || "").trim();
    if (cit) {
      const cm = /^([A-Z][A-Za-z'-]{1,28})(?:,|\s+et\s+al\.|\s+&|\s+\()/.exec(cit);
      if (cm) return cm[1];
    }
    return "";
  }

  function normalizeByYearSlotSeries(byYearSlot, slots = null) {
    const normSlots = normalizePaletteSlots(slots || DEFAULT_SLOTS);
    const src = byYearSlot && typeof byYearSlot === "object" ? byYearSlot : {};
    const years = Object.keys(src)
      .filter((y) => /^\d{4}$/.test(String(y).trim()))
      .sort((a, b) => Number(a) - Number(b));
    return years.map((yr) => {
      const row = src[yr] && typeof src[yr] === "object" ? src[yr] : {};
      const slotMap = {};
      let sum = 0;
      for (const s of normSlots) {
        const k = String(s.num);
        const v = Math.max(0, Math.floor(safeNum(row[k] !== undefined ? row[k] : row.bySlot && row.bySlot[k], 0)));
        slotMap[k] = v;
        sum += v;
      }
      const papers = Math.max(0, Math.floor(safeNum(row.papers, sum > 0 ? 1 : 0)));
      const total = Math.max(sum, Math.floor(safeNum(row.total, sum)));
      return {
        year: String(yr),
        papers,
        total,
        codedTotal: sum,
        bySlot: slotMap,
      };
    });
  }

  function computeAuthorConcentration(authorInput, { unattributedCount = 0, totalPapers = 0 } = {}) {
    const countsMap = new Map();
    if (Array.isArray(authorInput)) {
      for (const entry of authorInput) {
        if (!entry) continue;
        if (typeof entry === "string") {
          const k = entry.trim();
          if (k) countsMap.set(k, (countsMap.get(k) || 0) + 1);
        } else if (typeof entry === "object") {
          const k = String(entry.name || entry.author || "").trim();
          const c = Math.max(0, safeNum(entry.count !== undefined ? entry.count : 1, 0));
          if (k && c > 0) countsMap.set(k, (countsMap.get(k) || 0) + c);
        }
      }
    } else if (authorInput && typeof authorInput === "object") {
      if (typeof authorInput.nEff === "number" && Array.isArray(authorInput.topAuthors)) {
        return authorInput;
      }
      for (const [k, v] of Object.entries(authorInput)) {
        const cleanK = String(k || "").trim();
        const c = Math.max(0, safeNum(v, 0));
        if (cleanK && c > 0) countsMap.set(cleanK, (countsMap.get(cleanK) || 0) + c);
      }
    }

    const entries = [...countsMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .filter((e) => e.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const totalAttributed = entries.reduce((acc, e) => acc + e.count, 0);
    if (totalAttributed <= 0) {
      return {
        totalAttributed: 0,
        unattributedCount: Math.max(0, safeNum(unattributedCount, totalPapers)),
        uniqueAuthors: 0,
        hhi: 0,
        nEff: 0,
        echoChamberRisk: false,
        status: "empty",
        topAuthors: [],
        tailCount: 0,
        tailAuthorsCount: 0,
        tailSharePct: 0,
      };
    }

    let hhi = 0;
    for (const e of entries) {
      const p = e.count / totalAttributed;
      hhi += p * p;
    }
    const rawNeff = hhi > 0 ? 1 / hhi : 0;
    const nEff = Math.round(rawNeff * 100) / 100;
    const echoChamberRisk = nEff < 5;
    const status = echoChamberRisk ? "echo_chamber" : nEff < 10 ? "moderate" : "diverse";

    const topSlice = entries.slice(0, 5).map((e) => ({
      name: e.name,
      count: e.count,
      share: e.count / totalAttributed,
      sharePct: Math.round((e.count / totalAttributed) * 1000) / 10,
    }));
    const tailEntries = entries.slice(5);
    const tailCount = tailEntries.reduce((acc, e) => acc + e.count, 0);
    const tailSharePct = tailCount > 0 ? Math.round((tailCount / totalAttributed) * 1000) / 10 : 0;

    return {
      totalAttributed,
      unattributedCount: Math.max(0, safeNum(unattributedCount, 0)),
      uniqueAuthors: entries.length,
      hhi: Math.round(hhi * 10000) / 10000,
      nEff,
      echoChamberRisk,
      status,
      topAuthors: topSlice,
      tailCount,
      tailAuthorsCount: tailEntries.length,
      tailSharePct,
    };
  }

  function getAnalyticsThemePalette(theme = "dark") {
    const isLight = String(theme || "dark").toLowerCase() === "light";
    return isLight
      ? {
          isLight: true,
          bg: "#F8FAFC",
          panel: "#FFFFFF",
          card: "#F1F5F9",
          inset: "#F8FAFC",
          border: "#CBD5E1",
          heading: "#0F172A",
          text: "#334155",
          muted: "#64748B",
          track: "#E2E8F0",
          accent: "#0284C7",
          violet: "#7C3AED",
          ok: "#059669",
          okBg: "#ECFDF5",
          warn: "#D97706",
          warnBg: "#FFFBEB",
          rose: "#E11D48",
          roseBg: "#FFF1F2",
          tier1: "#EA580C",
          tier1Bg: "#FFF7ED",
          tier2: "#0284C7",
          tier2Bg: "#F0F9FF",
          tier3: "#475569",
          tier3Bg: "#F1F5F9",
          dotRing: "#FFFFFF",
          whiteOuterRing: "#475569",
        }
      : {
          isLight: false,
          bg: "#05070A",
          panel: "#0B0E14",
          card: "#101520",
          inset: "#080C13",
          border: "#1E2738",
          heading: "#EEF2F7",
          text: "#C5CDD8",
          muted: "#8B96A9",
          track: "#172030",
          accent: "#38BDF8",
          violet: "#A78BFA",
          ok: "#34D399",
          okBg: "#0B241E",
          warn: "#FBBF24",
          warnBg: "#261E0E",
          rose: "#FB7185",
          roseBg: "#291219",
          tier1: "#F97316",
          tier1Bg: "#27170E",
          tier2: "#38BDF8",
          tier2Bg: "#0D2235",
          tier3: "#94A3B8",
          tier3Bg: "#141B26",
          dotRing: "#FFFFFF",
          whiteOuterRing: "#64748B",
        };
  }

  function renderSvgTrueColorDot(cx, cy, r, hex, pal) {
    const clean = validHex(hex, "#888888");
    const outer = isNearWhiteHex(clean)
      ? `<circle cx="${cx}" cy="${cy}" r="${(r + 1.4).toFixed(1)}" fill="none" stroke="${pal.whiteOuterRing}" stroke-width="1"/>`
      : "";
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${clean}" stroke="${pal.dotRing}" stroke-width="1.4"/>${outer}`;
  }

  function renderSvgRibbonMedallion(xRight, yTop, slots, pal) {
    const list = Array.isArray(slots) && slots.length ? slots.slice(0, 9) : DEFAULT_SLOTS;
    const ribW = list.length * 16 + 18;
    const rx = xRight - ribW;
    const parts = [
      `<rect x="${rx}" y="${yTop}" width="${ribW}" height="26" rx="13" fill="${pal.card}" stroke="${pal.border}" stroke-width="1"/>`,
    ];
    list.forEach((s, idx) => {
      parts.push(renderSvgTrueColorDot(rx + 17 + idx * 16, yTop + 13, 4.8, s.hex, pal));
    });
    return parts.join("");
  }

  /**
   * Builds an exact cubic-Bezier annular sector SVG path (`M ... C ... L ... C ... Z`).
   * Splits sweeps > 90 deg into <= 90 deg segments so 100% single-voice donuts never degenerate
   * and convert 1:1 into native PDF 1.4 cubic Bezier curves.
   */
  function buildDonutSliceSvgPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
    const nCx = Number(cx);
    const nCy = Number(cy);
    const nROuter = Number(rOuter);
    const nRInner = Number(rInner);
    const nStart = Number(startAngle);
    const nEnd = Number(endAngle);
    if (
      !Number.isFinite(nCx) ||
      !Number.isFinite(nCy) ||
      !Number.isFinite(nROuter) ||
      !Number.isFinite(nRInner) ||
      !Number.isFinite(nStart) ||
      !Number.isFinite(nEnd) ||
      nROuter <= 0 ||
      nRInner < 0
    ) {
      return "";
    }
    const outerR = Math.max(nROuter, nRInner);
    const innerR = Math.min(nROuter, nRInner);
    const rawSweep = nEnd - nStart;
    if (!Number.isFinite(rawSweep) || rawSweep <= 0.0001) return "";
    const sweep = Math.min(Math.PI * 2, rawSweep);
    const segCount = Math.max(1, Math.ceil(sweep / (Math.PI / 2)));
    const dTheta = sweep / segCount;
    const k = (4 / 3) * Math.tan(dTheta / 4);
    const fmt = (n) => (Number.isFinite(n) ? (Math.round(n * 100) / 100).toString() : "0");

    const cmds = [];
    for (let i = 0; i < segCount; i++) {
      const a0 = nStart + i * dTheta;
      const a1 = a0 + dTheta;
      const cos0 = Math.cos(a0);
      const sin0 = Math.sin(a0);
      const cos1 = Math.cos(a1);
      const sin1 = Math.sin(a1);
      const x0 = nCx + outerR * cos0;
      const y0 = nCy + outerR * sin0;
      const x1 = nCx + outerR * cos1;
      const y1 = nCy + outerR * sin1;
      const c1x = x0 - k * outerR * sin0;
      const c1y = y0 + k * outerR * cos0;
      const c2x = x1 + k * outerR * sin1;
      const c2y = y1 - k * outerR * cos1;
      if (i === 0) cmds.push(`M ${fmt(x0)} ${fmt(y0)}`);
      cmds.push(`C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(x1)} ${fmt(y1)}`);
    }

    for (let i = segCount - 1; i >= 0; i--) {
      const a1 = nStart + (i + 1) * dTheta;
      const a0 = nStart + i * dTheta;
      const cos1 = Math.cos(a1);
      const sin1 = Math.sin(a1);
      const cos0 = Math.cos(a0);
      const sin0 = Math.sin(a0);
      const x1 = nCx + innerR * cos1;
      const y1 = nCy + innerR * sin1;
      const x0 = nCx + innerR * cos0;
      const y0 = nCy + innerR * sin0;
      const c1x = x1 + k * innerR * sin1;
      const c1y = y1 - k * innerR * cos1;
      const c2x = x0 - k * innerR * sin0;
      const c2y = y0 + k * innerR * cos0;
      if (i === segCount - 1) cmds.push(`L ${fmt(x1)} ${fmt(y1)}`);
      cmds.push(`C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(x0)} ${fmt(y0)}`);
    }
    cmds.push("Z");
    return cmds.join(" ");
  }

  function renderAnalyticsChartSVG(
    chartId,
    stats = null,
    {
      taxonomy = null,
      theme = "dark",
      title = "",
      scopeName = "",
      dateISO = "",
      bucket = "auto",
      identifiedCount = null,
      irrResult = null,
      constellation = null,
      studyVersion = "",
    } = {}
  ) {
    const id = normalizeAnalyticsChartId(chartId);
    const meta = ANALYTICS_CHARTS.find((c) => c.id === id) || ANALYTICS_CHARTS[0];
    const st = stats && typeof stats === "object" ? stats : computeCorpusTriageStats({ taxonomy });
    const pal = getAnalyticsThemePalette(theme);
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const scopeLabel = clipSvgLabel(scopeName || "Workspace Corpus", 44);
    const font = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
    const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

    const normSlots = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS);
    const slots =
      Array.isArray(st.slotDistribution) && st.slotDistribution.length
        ? st.slotDistribution
        : normSlots.map((s) => ({
            num: String(s.num),
            name: s.name,
            hex: s.hex,
            label: s.label,
            enabled: s.enabled !== false,
            count: safeNum(st.slotCounts && st.slotCounts[s.num], 0),
            sharePct: 0,
            isBlindSpot: false,
          }));

    const chartTitle = title || meta.title;
    const baseFileName = sanitizeFileName(
      `Analytics Chart ${meta.num} ${id} — ${scopeLabel} (${dateStr})`,
      `Analytics_Chart_${id}`
    );

    // ── Chart 7: IRR Confusion Matrix (delegates cleanly to P13 renderer or helpful empty-state) ──
    if (id === "irr_confusion") {
      const effIrr = irrResult || st.irrResult || null;
      if (effIrr && typeof effIrr === "object" && safeNum(effIrr.N_coders, 0) >= 2 && safeNum(effIrr.N_units, 0) > 0) {
        const delegated = renderIrrConfusionMatrixSVG(effIrr, {
          taxonomy: { slots: normSlots },
          theme,
          title: chartTitle,
          dateISO: dateStr,
        });
        return {
          chartId: id,
          title: chartTitle,
          caption: meta.caption,
          svg: delegated.svg,
          width: delegated.width,
          height: delegated.height,
          fileName: `${baseFileName}.svg`,
        };
      }
      const W = 900;
      const H = 360;
      const parts = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 56))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · ${dateStr} · Cohen's & Fleiss' kappa Multi-Coder Diagnostics`)}</text>`,
        `  ${renderSvgRibbonMedallion(W - 34, 26, slots, pal)}`,
        `  <rect x="34" y="88" width="${W - 68}" height="224" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1.2" stroke-dasharray="5 4"/>`,
        `  <text x="${W / 2}" y="146" text-anchor="middle" font-family="${font}" font-size="16" font-weight="700" fill="${pal.heading}">No Multi-Coder Ratings Loaded Yet (N_coders &lt; 2)</text>`,
        `  <text x="${W / 2}" y="176" text-anchor="middle" font-family="${font}" font-size="13" fill="${pal.text}">To populate the 9x9 Inter-Rater Reliability (kappa) confusion matrix:</text>`,
        `  <text x="${W / 2}" y="206" text-anchor="middle" font-family="${font}" font-size="12.5" fill="${pal.muted}">1. Set each teammate's Coder ID (#coder-xx) in Settings or Shared Zotero Group Library.</text>`,
        `  <text x="${W / 2}" y="230" text-anchor="middle" font-family="${font}" font-size="12.5" fill="${pal.muted}">2. Open Cockpit · Team &amp; IRR and click Scan for Multi-Coder IRR or Import Coder Bundles (.json / .qdpx).</text>`,
        `  <text x="${W / 2}" y="254" text-anchor="middle" font-family="${font}" font-size="12.5" fill="${pal.muted}">3. Return here to export your publication-ready 9x9 Confusion Matrix (.svg / .pdf) and APA 7 reliability report.</text>`,
        `  <text x="34" y="${H - 18}" font-family="${font}" font-size="11" fill="${pal.muted}">Aporia Atelier Command Center · Pure-Vector IRR Diagnostics</text>`,
        `  <text x="${W - 34}" y="${H - 18}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`,
      ];
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: parts.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 1: 9-Color Taxonomy Coding Balance ─────────────────────────────
    if (id === "coding_balance") {
      const W = 900;
      const H = 416;
      const totalCoded = Math.max(
        safeNum(st.totalSlotCoded, 0),
        slots.reduce((a, s) => a + safeNum(s.count, 0), 0)
      );
      const activeSlotCount = Math.max(1, slots.filter((s) => s.enabled !== false).length);
      const targetSharePct = Math.round((100 / activeSlotCount) * 10) / 10;
      const targetCount = totalCoded > 0 ? totalCoded / activeSlotCount : 1;
      const maxCount = Math.max(1, targetCount * 1.35, ...slots.map((s) => safeNum(s.count, 0)));
      const barX = 278;
      const barW = 436;
      const guideX = Math.round(barX + Math.min(1, targetCount / maxCount) * barW);

      const out = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 54))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · ${totalCoded} Verified Coded Passages · ${dateStr}`)}</text>`,
        `  ${renderSvgRibbonMedallion(W - 34, 26, slots, pal)}`,
        `  <rect x="34" y="82" width="${W - 68}" height="296" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
        `  <line x1="${guideX}" y1="108" x2="${guideX}" y2="362" stroke="${pal.accent}" stroke-width="1.4" stroke-dasharray="4 4" opacity="0.8"/>`,
        `  <text x="${Math.min(W - 150, Math.max(barX + 6, guideX + 6))}" y="102" font-family="${font}" font-size="10.5" font-weight="700" fill="${pal.accent}">${escapeHtml(`Target Guide (${targetSharePct}%)`)}</text>`,
      ];

      slots.slice(0, 9).forEach((s, idx) => {
        const rowY = 124 + idx * 27;
        const cnt = safeNum(s.count, 0);
        const pct = totalCoded > 0 ? Math.round((cnt / totalCoded) * 100) : safeNum(s.sharePct, 0);
        const fillW = cnt > 0 ? Math.max(8, Math.round((cnt / maxCount) * barW)) : 0;
        const hex = validHex(s.hex, "#888888");
        const barStroke = isNearWhiteHex(hex) ? ` stroke="${pal.whiteOuterRing}" stroke-width="1"` : "";
        const labelStr = clipSvgLabel(`${s.num}. ${s.name}`, 25);
        const statTxt = s.isBlindSpot && cnt === 0 ? "0 (0% · gap)" : `${cnt} (${pct}%)`;
        const statCol = s.isBlindSpot ? pal.warn : pal.text;

        out.push(
          `  ${renderSvgTrueColorDot(54, rowY - 4, 5.5, hex, pal)}`,
          `  <text x="68" y="${rowY}" font-family="${font}" font-size="12.5" font-weight="600" fill="${pal.heading}">${escapeHtml(labelStr)}</text>`,
          `  <rect x="${barX}" y="${rowY - 11}" width="${barW}" height="13" rx="6.5" fill="${pal.track}"/>`
        );
        if (fillW > 0) {
          out.push(`  <rect x="${barX}" y="${rowY - 11}" width="${fillW}" height="13" rx="6.5" fill="${hex}"${barStroke}/>`);
        }
        out.push(
          `  <text x="${W - 52}" y="${rowY}" text-anchor="end" font-family="${mono}" font-size="11.5" font-weight="600" fill="${statCol}">${escapeHtml(statTxt)}</text>`
        );
      });

      out.push(
        `  <text x="34" y="${H - 16}" font-family="${font}" font-size="11" fill="${pal.muted}">Aporia Atelier Command Center · 9-Color Semantic Taxonomy Telemetry</text>`,
        `  <text x="${W - 34}" y="${H - 16}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`
      );
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: out.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 2: PRISMA Screening & Reading-Tier Funnel ──────────────────────
    if (id === "prisma_funnel") {
      const W = 900;
      const H = 416;
      const triaged = Math.max(0, safeNum(st.totalPapers, 0));
      const t1 = Math.max(0, safeNum(st.tier1Count, 0));
      const t2 = Math.max(0, safeNum(st.tier2Count, 0));
      const t3 = Math.max(0, safeNum(st.tier3Count, 0));
      const uncls = Math.max(0, safeNum(st.unclassifiedTierCount, 0));
      const tieredTotal = t1 + t2 + t3;
      const identified = Math.max(
        triaged,
        identifiedCount != null ? safeNum(identifiedCount, triaged) : safeNum(st.identifiedPapers, triaged)
      );
      const pct = (n, d) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "0%");

      const out = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 54))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · Identified ${identified} -> Triaged ${triaged} · ${dateStr}`)}</text>`,
        `  ${renderSvgRibbonMedallion(W - 34, 26, slots, pal)}`,
        // Stage 1 trapezoid
        `  <polygon points="120,86 780,86 730,140 170,140" fill="${pal.accent}" fill-opacity="0.18" stroke="${pal.accent}" stroke-width="1.6"/>`,
        `  <text x="${W / 2}" y="110" text-anchor="middle" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">${escapeHtml(`1. Identified Corpus Records: ${identified} Paper${identified === 1 ? "" : "s"}`)}</text>`,
        `  <text x="${W / 2}" y="129" text-anchor="middle" font-family="${font}" font-size="11.5" fill="${pal.muted}">Candidate literature records indexed in study scope</text>`,
        // Stage 2 trapezoid
        `  <polygon points="175,152 725,152 675,206 225,206" fill="${pal.violet}" fill-opacity="0.20" stroke="${pal.violet}" stroke-width="1.6"/>`,
        `  <text x="${W / 2}" y="176" text-anchor="middle" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">${escapeHtml(`2. Verbatim-Triaged & Audited: ${triaged} Paper${triaged === 1 ? "" : "s"} (${pct(triaged, identified)})`)}</text>`,
        `  <text x="${W / 2}" y="195" text-anchor="middle" font-family="${font}" font-size="11.5" fill="${pal.muted}">${escapeHtml(`${safeNum(st.totalPassages, 0)} verified passages · ${safeNum(st.auditHealthyPct, 100)}% self-audit health`)}</text>`,
        // Connector lines to 3 tier cards
        `  <line x1="${W / 2}" y1="206" x2="${W / 2}" y2="226" stroke="${pal.border}" stroke-width="1.6"/>`,
        `  <line x1="172" y1="226" x2="728" y2="226" stroke="${pal.border}" stroke-width="1.6"/>`,
        `  <line x1="172" y1="226" x2="172" y2="244" stroke="${pal.border}" stroke-width="1.6"/>`,
        `  <line x1="450" y1="226" x2="450" y2="244" stroke="${pal.border}" stroke-width="1.6"/>`,
        `  <line x1="728" y1="226" x2="728" y2="244" stroke="${pal.border}" stroke-width="1.6"/>`,
      ];

      const tierCards = [
        { x: 44, label: "Tier 1 · Full Read", tag: "#triage-tier-1", count: t1, share: pct(t1, tieredTotal || triaged), col: pal.tier1, bg: pal.tier1Bg },
        { x: 322, label: "Tier 2 · Targeted", tag: "#triage-tier-2", count: t2, share: pct(t2, tieredTotal || triaged), col: pal.tier2, bg: pal.tier2Bg },
        { x: 600, label: "Tier 3 · Reference", tag: "#triage-tier-3", count: t3, share: pct(t3, tieredTotal || triaged), col: pal.tier3, bg: pal.tier3Bg },
      ];
      for (const tc of tierCards) {
        out.push(
          `  <rect x="${tc.x}" y="244" width="256" height="122" rx="11" fill="${tc.bg}" stroke="${tc.col}" stroke-width="1.6"/>`,
          `  ${renderSvgTrueColorDot(tc.x + 22, 268, 5.5, tc.col, pal)}`,
          `  <text x="${tc.x + 36}" y="273" font-family="${font}" font-size="13.5" font-weight="700" fill="${pal.heading}">${escapeHtml(tc.label)}</text>`,
          `  <text x="${tc.x + 22}" y="316" font-family="${mono}" font-size="28" font-weight="700" fill="${tc.col}">${tc.count}</text>`,
          `  <text x="${tc.x + 236}" y="314" text-anchor="end" font-family="${mono}" font-size="13" font-weight="700" fill="${pal.text}">${escapeHtml(`${tc.share} share`)}</text>`,
          `  <text x="${tc.x + 22}" y="348" font-family="${mono}" font-size="11" fill="${pal.muted}">${escapeHtml(tc.tag)}</text>`
        );
      }

      const footLeft =
        uncls > 0
          ? `Aporia Atelier Command Center · PRISMA Funnel (${uncls} paper${uncls === 1 ? "" : "s"} pending tier tag)`
          : "Aporia Atelier Command Center · PRISMA Reading-Tier Disposition";
      out.push(
        `  <text x="34" y="${H - 16}" font-family="${font}" font-size="11" fill="${pal.muted}">${escapeHtml(footLeft)}</text>`,
        `  <text x="${W - 34}" y="${H - 16}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`
      );
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: out.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 3: Objective x Lens Saturation Heatmap ─────────────────────────
    if (id === "objective_heatmap") {
      const objRows = Array.isArray(st.objectiveMatrix) ? st.objectiveMatrix.slice(0, 8) : [];
      const W = 940;
      const bodyRowsH = objRows.length > 0 ? objRows.length * 60 + 28 : 190;
      const H = 128 + bodyRowsH;

      const out = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 52))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · ${objRows.length} Active Objective${objRows.length === 1 ? "" : "s"} · ${dateStr}`)}</text>`,
        // Legend pills top right
        `  ${renderSvgTrueColorDot(W - 332, 46, 5, pal.ok, pal)}`,
        `  <text x="${W - 320}" y="50" font-family="${font}" font-size="11.5" fill="${pal.text}">Saturated (3+)</text>`,
        `  ${renderSvgTrueColorDot(W - 216, 46, 5, pal.warn, pal)}`,
        `  <text x="${W - 204}" y="50" font-family="${font}" font-size="11.5" fill="${pal.text}">Growing (1-2)</text>`,
        `  ${renderSvgTrueColorDot(W - 106, 46, 5, pal.rose, pal)}`,
        `  <text x="${W - 94}" y="50" font-family="${font}" font-size="11.5" fill="${pal.text}">Blind Spot</text>`,
        `  <rect x="34" y="84" width="${W - 68}" height="${bodyRowsH}" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      ];

      if (objRows.length === 0) {
        out.push(
          `  <text x="${W / 2}" y="172" text-anchor="middle" font-family="${font}" font-size="14.5" font-weight="700" fill="${pal.heading}">No Active Research Objectives Configured Yet</text>`,
          `  <text x="${W / 2}" y="198" text-anchor="middle" font-family="${font}" font-size="12.5" fill="${pal.muted}">Author or install Research Objectives in the Objectives tab to inspect per-lens saturation and blind spots.</text>`
        );
      } else {
        const leftColW = 248;
        const cellStartX = 34 + leftColW + 16;
        const cellTotalW = W - 68 - leftColW - 34;

        objRows.forEach((obj, rIdx) => {
          const ry = 104 + rIdx * 60;
          const objHex = validHex(obj.color, DEFAULT_OBJECTIVE_COLOR);
          const stCol =
            obj.status === "saturated"
              ? pal.ok
              : obj.status === "growing"
              ? pal.warn
              : obj.status === "gap"
              ? pal.rose
              : pal.muted;

          out.push(
            `  ${renderSvgTrueColorDot(54, ry + 16, 5.5, objHex, pal)}`,
            `  <text x="68" y="${ry + 20}" font-family="${font}" font-size="12.5" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(obj.objectiveName, 26))}</text>`,
            `  <text x="68" y="${ry + 38}" font-family="${mono}" font-size="11" fill="${stCol}">${escapeHtml(`${obj.saturationPct}% · ${obj.paperCount}p · ${obj.passageCount}q`)}</text>`
          );

          const cells = Array.isArray(obj.cells) ? obj.cells.slice(0, 6) : [];
          if (!cells.length) {
            out.push(
              `  <rect x="${cellStartX}" y="${ry + 2}" width="${cellTotalW}" height="46" rx="8" fill="${pal.card}" stroke="${pal.border}" stroke-dasharray="4 3"/>`,
              `  <text x="${cellStartX + 14}" y="${ry + 29}" font-family="${font}" font-size="11.5" fill="${pal.muted}">${escapeHtml(`No operationalized lenses defined (${obj.paperCount} matched papers)`)}</text>`
            );
          } else {
            const gap = 8;
            const cw = Math.floor((cellTotalW - gap * (cells.length - 1)) / cells.length);
            const maxLensChars = Math.max(8, Math.floor((cw - 16) / 6.8));
            cells.forEach((cell, cIdx) => {
              const cx = cellStartX + cIdx * (cw + gap);
              const isSat = cell.level === "saturated";
              const isGrow = cell.level === "growing";
              const bgCol = isSat ? pal.okBg : isGrow ? pal.warnBg : pal.roseBg;
              const bdCol = isSat ? pal.ok : isGrow ? pal.warn : pal.rose;
              const statusWord = isSat ? "Saturated" : isGrow ? "Growing" : "Blind Spot";
              const dash = !isSat && !isGrow ? ` stroke-dasharray="3 2"` : "";

              out.push(
                `  <rect x="${cx}" y="${ry + 2}" width="${cw}" height="46" rx="8" fill="${bgCol}" stroke="${bdCol}" stroke-width="1.2"${dash}/>`,
                `  <text x="${cx + 10}" y="${ry + 20}" font-family="${font}" font-size="11.5" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(cell.lensName, maxLensChars))}</text>`,
                `  <text x="${cx + 10}" y="${ry + 38}" font-family="${font}" font-size="10.5" fill="${bdCol}">${escapeHtml(statusWord)}</text>`,
                `  <text x="${cx + cw - 10}" y="${ry + 38}" text-anchor="end" font-family="${mono}" font-size="11.5" font-weight="700" fill="${bdCol}">${cell.count}q</text>`
              );
            });
          }
        });
      }

      out.push(
        `  <text x="34" y="${H - 16}" font-family="${font}" font-size="11" fill="${pal.muted}">Aporia Atelier Command Center · Objective x Lens Saturation Matrix</text>`,
        `  <text x="${W - 34}" y="${H - 16}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`
      );
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: out.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 4: Triage Velocity & Momentum Sparkline (Daily / Weekly) ───────
    if (id === "velocity_sparkline") {
      const W = 900;
      const H = 396;
      const reqBucket = String(bucket || "auto").toLowerCase();
      let useWeekly = st.velocityGranularity === "week";
      if (reqBucket === "weekly" || reqBucket === "week") useWeekly = true;
      else if (reqBucket === "daily" || reqBucket === "day") useWeekly = false;

      let series = useWeekly && Array.isArray(st.velocityWeekly) && st.velocityWeekly.length
        ? st.velocityWeekly
        : !useWeekly && Array.isArray(st.velocityDaily) && st.velocityDaily.length
        ? st.velocityDaily
        : Array.isArray(st.velocityTimeline)
        ? st.velocityTimeline
        : [];

      if (useWeekly && (!Array.isArray(st.velocityWeekly) || !st.velocityWeekly.length) && series.length > 0) {
        const wkMap = new Map();
        for (const d of series) {
          const rawB = String(d.bucket || d.dateISO || "");
          if (/^\d{4}-\d{2}-\d{2}$/.test(rawB)) {
            const dt = new Date(`${rawB}T12:00:00Z`);
            const dow = (dt.getUTCDay() + 6) % 7;
            const mon = new Date(dt.getTime() - dow * 86400000).toISOString().slice(0, 10);
            if (!wkMap.has(mon)) wkMap.set(mon, { bucket: mon, label: mon.slice(5), papers: 0, passages: 0 });
            const w = wkMap.get(mon);
            w.papers += safeNum(d.papers, 0);
            w.passages += safeNum(d.passages, 0);
          }
        }
        if (wkMap.size > 0) series = [...wkMap.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));
      }

      const modeLabel = useWeekly ? "Weekly Buckets" : "Daily Buckets";
      const maxPass = Math.max(1, ...series.map((x) => safeNum(x.passages, 0)));
      const maxPap = Math.max(1, ...series.map((x) => safeNum(x.papers, 0)));
      const usePassages = series.some((x) => safeNum(x.passages, 0) > 0);
      const primaryMax = usePassages ? maxPass : maxPap;

      const plotX = 82;
      const plotY = 112;
      const plotW = W - 130;
      const plotH = 204;
      const baseY = plotY + plotH;

      const out = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 50))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · ${modeLabel} (${series.length} active) · ${dateStr}`)}</text>`,
        `  <rect x="${W - 252}" y="28" width="218" height="30" rx="8" fill="${pal.card}" stroke="${pal.border}"/>`,
        `  <text x="${W - 143}" y="47" text-anchor="middle" font-family="${mono}" font-size="11.5" font-weight="700" fill="${pal.accent}">${escapeHtml(`Peak: ${maxPap}p / ${maxPass}q`)}</text>`,
        `  <rect x="34" y="82" width="${W - 68}" height="274" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
        // Gridlines & Y-axis labels
        `  <line x1="${plotX}" y1="${plotY}" x2="${plotX + plotW}" y2="${plotY}" stroke="${pal.border}" stroke-dasharray="3 3"/>`,
        `  <line x1="${plotX}" y1="${plotY + Math.round(plotH / 2)}" x2="${plotX + plotW}" y2="${plotY + Math.round(plotH / 2)}" stroke="${pal.border}" stroke-dasharray="3 3"/>`,
        `  <line x1="${plotX}" y1="${baseY}" x2="${plotX + plotW}" y2="${baseY}" stroke="${pal.border}" stroke-width="1.2"/>`,
        `  <text x="${plotX - 12}" y="${plotY + 4}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${primaryMax}</text>`,
        `  <text x="${plotX - 12}" y="${plotY + Math.round(plotH / 2) + 4}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${Math.round(primaryMax / 2)}</text>`,
        `  <text x="${plotX - 12}" y="${baseY + 4}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">0</text>`,
      ];

      if (series.length === 0) {
        out.push(
          `  <text x="${W / 2}" y="${plotY + 104}" text-anchor="middle" font-family="${font}" font-size="13.5" fill="${pal.muted}">Triage PDFs or Markdown notes to chart ${useWeekly ? "weekly" : "daily"} research velocity.</text>`
        );
      } else if (series.length === 1) {
        const cx = plotX + Math.round(plotW / 2);
        const val = usePassages ? safeNum(series[0].passages, 0) : safeNum(series[0].papers, 0);
        const topY = plotY + 24;
        out.push(
          `  <rect x="${cx - 24}" y="${topY}" width="48" height="${baseY - topY}" rx="7" fill="${pal.accent}" fill-opacity="0.22" stroke="${pal.accent}" stroke-width="1.6"/>`,
          `  ${renderSvgTrueColorDot(cx, topY, 5.5, pal.accent, pal)}`,
          `  <text x="${cx}" y="${topY - 10}" text-anchor="middle" font-family="${mono}" font-size="12" font-weight="700" fill="${pal.heading}">${val}${usePassages ? "q" : "p"}</text>`,
          `  <text x="${cx}" y="${baseY + 22}" text-anchor="middle" font-family="${mono}" font-size="11.5" fill="${pal.text}">${escapeHtml(series[0].label || series[0].bucket)}</text>`
        );
      } else {
        const pts = series.map((item, idx) => {
          const val = usePassages ? safeNum(item.passages, 0) : safeNum(item.papers, 0);
          const px = Math.round(plotX + (idx / (series.length - 1)) * plotW);
          const py = Math.round(baseY - (val / primaryMax) * (plotH - 18));
          return { x: px, y: py, val, papers: safeNum(item.papers, 0), label: String(item.label || item.bucket || "") };
        });
        const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
        out.push(
          `  <polygon points="${pts[0].x},${baseY} ${poly} ${pts[pts.length - 1].x},${baseY}" fill="${pal.accent}" fill-opacity="0.16"/>`,
          `  <polyline points="${poly}" fill="none" stroke="${pal.accent}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"/>`
        );
        if (usePassages && maxPap > 0) {
          const papPoly = series
            .map((item, idx) => {
              const px = Math.round(plotX + (idx / (series.length - 1)) * plotW);
              const py = Math.round(baseY - (safeNum(item.papers, 0) / maxPap) * (plotH - 22));
              return `${px},${py}`;
            })
            .join(" ");
          out.push(`  <polyline points="${papPoly}" fill="none" stroke="${pal.violet}" stroke-width="1.8" stroke-dasharray="5 3" opacity="0.85"/>`);
        }

        const labelStep = Math.max(1, Math.ceil(pts.length / 9));
        pts.forEach((p, idx) => {
          out.push(`  ${renderSvgTrueColorDot(p.x, p.y, 4.5, pal.accent, pal)}`);
          if (pts.length <= 10 || idx % labelStep === 0 || idx === pts.length - 1) {
            out.push(
              `  <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-family="${mono}" font-size="10.5" font-weight="600" fill="${pal.heading}">${p.val}</text>`,
              `  <text x="${p.x}" y="${baseY + 22}" text-anchor="middle" font-family="${mono}" font-size="11" fill="${pal.muted}">${escapeHtml(clipSvgLabel(p.label, 10))}</text>`
            );
          }
        });
      }

      out.push(
        `  <text x="34" y="${H - 16}" font-family="${font}" font-size="11" fill="${pal.muted}">${escapeHtml(`Solid line: ${usePassages ? "Verified Passages" : "Papers Triaged"} · Dashed line: Papers per bucket`)}</text>`,
        `  <text x="${W - 34}" y="${H - 16}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`
      );
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: out.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 5: Publication Year x Taxonomy Drift Stacked Ribbon ────────────
    if (id === "year_taxonomy_drift") {
      const W = 960;
      const H = 440;
      const series =
        Array.isArray(st.yearDriftSeries) && st.yearDriftSeries.length
          ? st.yearDriftSeries
          : normalizeByYearSlotSeries(st.byYearSlot, normSlots);
      const nonEmptyYears = series.filter((y) => y.codedTotal > 0);

      const plotX = 82;
      const plotY = 104;
      const plotW = 584;
      const plotH = 248;
      const baseY = plotY + plotH;
      const legX = 706;
      const legW = 220;

      const yearSpanTxt =
        nonEmptyYears.length >= 2
          ? `${nonEmptyYears[0].year}-${nonEmptyYears[nonEmptyYears.length - 1].year} (${nonEmptyYears.length} publication years)`
          : nonEmptyYears.length === 1
          ? `Single publication year (${nonEmptyYears[0].year})`
          : "Awaiting publication year metadata";

      const out = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 54))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · ${yearSpanTxt} · ${dateStr}`)}</text>`,
        `  <rect x="34" y="84" width="656" height="316" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
        `  <rect x="${legX}" y="84" width="${legW}" height="316" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
        `  <text x="${legX + 16}" y="110" font-family="${font}" font-size="12.5" font-weight="700" fill="${pal.heading}">9-Slot Legend</text>`,
      ];

      // Right-hand dedicated legend (never overlaps plot area)
      const slotYearTotals = {};
      for (const s of normSlots) slotYearTotals[String(s.num)] = 0;
      for (const yr of nonEmptyYears) {
        for (const s of normSlots) {
          slotYearTotals[String(s.num)] += safeNum(yr.bySlot[String(s.num)], 0);
        }
      }
      normSlots.slice(0, 9).forEach((s, idx) => {
        const ly = 136 + idx * 28;
        const cnt = nonEmptyYears.length ? slotYearTotals[String(s.num)] : safeNum(slots[idx] && slots[idx].count, 0);
        out.push(
          `  ${renderSvgTrueColorDot(legX + 20, ly - 4, 5, s.hex, pal)}`,
          `  <text x="${legX + 34}" y="${ly}" font-family="${font}" font-size="11.5" font-weight="600" fill="${pal.text}">${escapeHtml(clipSvgLabel(`${s.num}. ${s.name}`, 21))}</text>`,
          `  <text x="${legX + legW - 14}" y="${ly}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${cnt}</text>`
        );
      });

      // Y-axis share gridlines (0%, 25%, 50%, 75%, 100%)
      for (const pctTick of [0, 25, 50, 75, 100]) {
        const gy = Math.round(baseY - (pctTick / 100) * plotH);
        const dash = pctTick === 0 || pctTick === 100 ? "" : ` stroke-dasharray="3 3"`;
        out.push(
          `  <line x1="${plotX}" y1="${gy}" x2="${plotX + plotW}" y2="${gy}" stroke="${pal.border}" stroke-width="1"${dash}/>`,
          `  <text x="${plotX - 10}" y="${gy + 4}" text-anchor="end" font-family="${mono}" font-size="10.5" fill="${pal.muted}">${pctTick}%</text>`
        );
      }

      if (nonEmptyYears.length === 0) {
        out.push(
          `  <rect x="${plotX + 24}" y="${plotY + 46}" width="${plotW - 48}" height="152" rx="10" fill="${pal.card}" stroke="${pal.border}" stroke-dasharray="4 4"/>`,
          `  <text x="${plotX + Math.round(plotW / 2)}" y="${plotY + 112}" text-anchor="middle" font-family="${font}" font-size="14" font-weight="700" fill="${pal.heading}">Sparse Chronological Metadata (0 Publication Years Indexed)</text>`,
          `  <text x="${plotX + Math.round(plotW / 2)}" y="${plotY + 138}" text-anchor="middle" font-family="${font}" font-size="12" fill="${pal.muted}">Include year frontmatter or @authorYYYY citekeys across 2+ years to chart taxonomy drift.</text>`
        );
      } else if (nonEmptyYears.length === 1) {
        const only = nonEmptyYears[0];
        const colW = 116;
        const colX = plotX + Math.round((plotW - colW) / 2);
        let curBottom = baseY;
        for (const s of normSlots) {
          const val = safeNum(only.bySlot[String(s.num)], 0);
          if (val <= 0) continue;
          const segH = Math.max(2, Math.round((val / only.codedTotal) * plotH));
          const topY = Math.max(plotY, curBottom - segH);
          const hex = validHex(s.hex, "#888888");
          const stAttr = isNearWhiteHex(hex) ? ` stroke="${pal.whiteOuterRing}" stroke-width="1"` : "";
          out.push(`  <rect x="${colX}" y="${topY}" width="${colW}" height="${curBottom - topY}" fill="${hex}" fill-opacity="0.82"${stAttr}/>`);
          curBottom = topY;
        }
        out.push(
          `  <text x="${colX + colW / 2}" y="${baseY + 20}" text-anchor="middle" font-family="${mono}" font-size="12" font-weight="700" fill="${pal.heading}">${escapeHtml(only.year)}</text>`,
          `  <text x="${colX + colW / 2}" y="${baseY + 35}" text-anchor="middle" font-family="${mono}" font-size="10.5" fill="${pal.muted}">${escapeHtml(`n=${only.papers}p (${only.codedTotal}q)`)}</text>`,
          `  <text x="${plotX + 14}" y="${plotY + 20}" font-family="${font}" font-size="11" fill="${pal.muted}">Single-year snapshot — triage sources from additional years for multi-year drift ribbons.</text>`
        );
      } else {
        const nY = nonEmptyYears.length;
        const xAt = (i) => Math.round(plotX + (i / (nY - 1)) * plotW);
        const cumShares = nonEmptyYears.map(() => 0);

        for (const s of normSlots) {
          const sk = String(s.num);
          const hasAny = nonEmptyYears.some((yr) => safeNum(yr.bySlot[sk], 0) > 0);
          if (!hasAny) continue;

          const lowerPts = nonEmptyYears.map((_, i) => {
            const y = Math.round(baseY - cumShares[i] * plotH);
            return { x: xAt(i), y };
          });
          const upperPts = nonEmptyYears.map((yr, i) => {
            const inc = yr.codedTotal > 0 ? safeNum(yr.bySlot[sk], 0) / yr.codedTotal : 0;
            cumShares[i] = Math.min(1, cumShares[i] + inc);
            const y = Math.round(baseY - cumShares[i] * plotH);
            return { x: xAt(i), y };
          });

          const polyStr = [
            ...upperPts.map((p) => `${p.x},${p.y}`),
            ...lowerPts.slice().reverse().map((p) => `${p.x},${p.y}`),
          ].join(" ");
          const topLine = upperPts.map((p) => `${p.x},${p.y}`).join(" ");
          const hex = validHex(s.hex, "#888888");
          const strokeHex = isNearWhiteHex(hex) ? pal.whiteOuterRing : hex;
          out.push(
            `  <polygon points="${polyStr}" fill="${hex}" fill-opacity="0.72"/>`,
            `  <polyline points="${topLine}" fill="none" stroke="${strokeHex}" stroke-width="1.3" opacity="0.95"/>`
          );
        }

        const tickStep = Math.max(1, Math.ceil(nY / 9));
        nonEmptyYears.forEach((yr, idx) => {
          const tx = xAt(idx);
          out.push(`  <line x1="${tx}" y1="${baseY}" x2="${tx}" y2="${baseY + 5}" stroke="${pal.muted}" stroke-width="1"/>`);
          if (nY <= 9 || idx % tickStep === 0 || idx === nY - 1) {
            out.push(
              `  <text x="${tx}" y="${baseY + 20}" text-anchor="middle" font-family="${mono}" font-size="11.5" font-weight="700" fill="${pal.heading}">${escapeHtml(yr.year)}</text>`,
              `  <text x="${tx}" y="${baseY + 35}" text-anchor="middle" font-family="${mono}" font-size="10" fill="${pal.muted}">${escapeHtml(`n=${yr.papers}`)}</text>`
            );
          }
        });
      }

      out.push(
        `  <text x="34" y="${H - 14}" font-family="${font}" font-size="11" fill="${pal.muted}">Aporia Atelier Command Center · 100%-Normalized Stacked Publication Year x Taxonomy Drift</text>`,
        `  <text x="${W - 34}" y="${H - 14}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`
      );
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: out.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 6: Author / Research Group Concentration Donut (N_eff) ─────────
    if (id === "author_concentration") {
      const W = 940;
      const H = 432;
      const ac =
        st.authorConcentration && typeof st.authorConcentration === "object"
          ? st.authorConcentration
          : computeAuthorConcentration(st.authorCounts || {}, { totalPapers: safeNum(st.totalPapers, 0) });

      const sliceColors = [pal.accent, pal.violet, pal.ok, pal.warn, pal.rose, "#2DD4BF"];
      const cx = 196;
      const cy = 238;
      const rOuter = 108;
      const rInner = 72;

      const out = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(chartTitle)}">`,
        `  <title>${escapeHtml(chartTitle)}</title>`,
        `  <rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${pal.bg}"/>`,
        `  <text x="34" y="42" font-family="${font}" font-size="20" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(chartTitle, 54))}</text>`,
        `  <text x="34" y="64" font-family="${font}" font-size="12.5" fill="${pal.muted}">${escapeHtml(`${scopeLabel} · Effective Voices N_eff = 1 / sum(p_i^2) · ${dateStr}`)}</text>`,
        `  ${renderSvgRibbonMedallion(W - 34, 26, slots, pal)}`,
        `  <rect x="34" y="84" width="324" height="308" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
        `  <rect x="374" y="84" width="${W - 408}" height="308" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      ];

      // Donut base ring
      const fullRingPath = buildDonutSliceSvgPath(cx, cy, rOuter, rInner, -Math.PI / 2, (3 * Math.PI) / 2);
      out.push(`  <path d="${fullRingPath}" fill="${pal.track}"/>`);

      if (ac.totalAttributed <= 0) {
        out.push(
          `  <text x="${cx}" y="${cy - 6}" text-anchor="middle" font-family="${mono}" font-size="18" font-weight="700" fill="${pal.muted}">N_eff n/a</text>`,
          `  <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-family="${font}" font-size="11.5" fill="${pal.muted}">0 Attributed</text>`,
          `  <text x="396" y="132" font-family="${font}" font-size="14.5" font-weight="700" fill="${pal.heading}">No Author / Citekey Attribution Detected Yet</text>`,
          `  <text x="396" y="160" font-family="${font}" font-size="12.5" fill="${pal.muted}">Add Zotero creators, YAML author fields, or @authorYYYY citekeys to measure</text>`,
          `  <text x="396" y="182" font-family="${font}" font-size="12.5" fill="${pal.muted}">effective voice diversity (N_eff) and check for single-lab echo-chamber risk.</text>`
        );
      } else {
        const slices = ac.topAuthors.map((a, idx) => ({
          label: a.name,
          count: a.count,
          share: a.count / ac.totalAttributed,
          sharePct: a.sharePct,
          color: sliceColors[idx % sliceColors.length],
        }));
        if (ac.tailCount > 0) {
          slices.push({
            label: `${ac.tailAuthorsCount} Independent Voices`,
            count: ac.tailCount,
            share: ac.tailCount / ac.totalAttributed,
            sharePct: ac.tailSharePct,
            color: sliceColors[5],
          });
        }

        let angle = -Math.PI / 2;
        for (const sl of slices) {
          const nextAngle = angle + sl.share * Math.PI * 2;
          const dPath = buildDonutSliceSvgPath(cx, cy, rOuter, rInner, angle, nextAngle);
          if (dPath) {
            out.push(`  <path d="${dPath}" fill="${sl.color}" stroke="${pal.panel}" stroke-width="1.5"/>`);
          }
          angle = nextAngle;
        }

        const badgeCol = ac.echoChamberRisk ? pal.rose : pal.ok;
        const statusShort = ac.echoChamberRisk ? "Echo Risk (<5)" : "Healthy (>=5)";
        out.push(
          `  <text x="${cx}" y="${cy - 18}" text-anchor="middle" font-family="${font}" font-size="11.5" font-weight="600" fill="${pal.muted}">Effective N_eff</text>`,
          `  <text x="${cx}" y="${cy + 8}" text-anchor="middle" font-family="${mono}" font-size="25" font-weight="700" fill="${pal.heading}">${ac.nEff.toFixed(1)}</text>`,
          `  <text x="${cx}" y="${cy + 29}" text-anchor="middle" font-family="${font}" font-size="11.5" font-weight="700" fill="${badgeCol}">${escapeHtml(statusShort)}</text>`
        );

        // Right-hand breakdown card
        out.push(
          `  <text x="396" y="112" font-family="${font}" font-size="14" font-weight="700" fill="${pal.heading}">${escapeHtml(`Corpus Voice Concentration (${ac.totalAttributed} papers · ${ac.uniqueAuthors} distinct · HHI = ${ac.hhi.toFixed(2)})`)}</text>`
        );

        const bannerBg = ac.echoChamberRisk ? pal.roseBg : pal.okBg;
        const bannerBd = ac.echoChamberRisk ? pal.rose : pal.ok;
        const bannerTxt = ac.echoChamberRisk
          ? `Echo-Chamber Alert: N_eff = ${ac.nEff.toFixed(2)} (< 5.0) · top voices dominate; add independent groups.`
          : `Healthy Epistemic Pluralism: N_eff = ${ac.nEff.toFixed(2)} (>= 5.0) across ${ac.uniqueAuthors} research groups.`;

        out.push(
          `  <rect x="396" y="124" width="${W - 440}" height="34" rx="8" fill="${bannerBg}" stroke="${bannerBd}" stroke-width="1.1"/>`,
          `  <text x="408" y="145" font-family="${font}" font-size="10.8" font-weight="600" fill="${bannerBd}">${escapeHtml(clipSvgLabel(bannerTxt, 94))}</text>`
        );

        const maxSliceCount = Math.max(1, ...slices.map((s) => s.count));
        slices.slice(0, 6).forEach((sl, idx) => {
          const ry = 186 + idx * 32;
          const bw = Math.max(8, Math.round((sl.count / maxSliceCount) * 144));
          out.push(
            `  ${renderSvgTrueColorDot(406, ry - 4, 5.5, sl.color, pal)}`,
            `  <text x="422" y="${ry}" font-family="${font}" font-size="12.5" font-weight="600" fill="${pal.heading}">${escapeHtml(clipSvgLabel(sl.label, 28))}</text>`,
            `  <rect x="646" y="${ry - 10}" width="144" height="11" rx="5.5" fill="${pal.track}"/>`,
            `  <rect x="646" y="${ry - 10}" width="${bw}" height="11" rx="5.5" fill="${sl.color}"/>`,
            `  <text x="${W - 52}" y="${ry}" text-anchor="end" font-family="${mono}" font-size="11.5" font-weight="600" fill="${pal.text}">${escapeHtml(`${sl.count} (${Math.round(sl.sharePct)}%)`)}</text>`
          );
        });
      }

      out.push(
        `  <text x="34" y="${H - 14}" font-family="${font}" font-size="11" fill="${pal.muted}">Aporia Atelier Command Center · Herfindahl Author Diversity &amp; Echo-Chamber Audit</text>`,
        `  <text x="${W - 34}" y="${H - 14}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${pal.isLight ? "Light Print" : "OLED Dark #05070A"}</text>`,
        `</svg>`
      );
      return {
        chartId: id,
        title: chartTitle,
        caption: meta.caption,
        svg: out.join("\n"),
        width: W,
        height: H,
        fileName: `${baseFileName}.svg`,
      };
    }

    // ── Chart 8: Executive Research One-Pager Poster (16:9 Vector 1280x720) ──
    const W = 1280;
    const H = 720;
    const ac =
      st.authorConcentration && typeof st.authorConcentration === "object"
        ? st.authorConcentration
        : computeAuthorConcentration(st.authorCounts || {}, { totalPapers: safeNum(st.totalPapers, 0) });
    const totalCoded = Math.max(
      safeNum(st.totalSlotCoded, 0),
      slots.reduce((a, s) => a + safeNum(s.count, 0), 0)
    );
    const slot7Entry = slots.find((s) => String(s.num) === "7") || slots[6] || { count: 0, name: "Knowledge Gaps" };
    const slot7Count = safeNum(slot7Entry.count, 0);
    const con = constellation && typeof constellation === "object" ? constellation : {};
    const clashes = Array.isArray(con.clashes) ? con.clashes : [];
    const bridges = Array.isArray(con.bridges) ? con.bridges : [];
    const conGaps = Array.isArray(con.gaps) ? con.gaps : [];
    const posterTitle = title || `EXECUTIVE RESEARCH BRIEF — ${scopeLabel}${studyVersion ? ` (${studyVersion})` : ""}`;
    const posterFileName = sanitizeFileName(`Executive One-Pager — ${scopeLabel} (${dateStr})`, "Executive_One_Pager");

    const effIrr = irrResult || st.irrResult || null;
    const irrBit =
      effIrr && effIrr.kappa != null && Number.isFinite(effIrr.kappa)
        ? ` · ${effIrr.methodLabel || "IRR"} = ${effIrr.kappa.toFixed(2)}`
        : "";
    const subHeader = `Aporia Atelier Command Center · ${safeNum(st.totalPapers, 0)} Papers · ${safeNum(st.totalPassages, 0)} Verified Passages${irrBit} · ${dateStr}`;

    const out = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(posterTitle)}">`,
      `  <title>${escapeHtml(posterTitle)}</title>`,
      `  <rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="${pal.bg}" stroke="${pal.border}" stroke-width="1.5"/>`,
      `  <rect x="1" y="1" width="${W - 2}" height="88" rx="15" fill="${pal.accent}" fill-opacity="0.12"/>`,
      `  <line x1="0" y1="89" x2="${W}" y2="89" stroke="${pal.border}" stroke-width="1"/>`,
      `  <text x="36" y="40" font-family="${font}" font-size="22" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(posterTitle, 74))}</text>`,
      `  <text x="36" y="66" font-family="${font}" font-size="13" fill="${pal.muted}">${escapeHtml(clipSvgLabel(subHeader, 132))}</text>`,
      `  ${renderSvgRibbonMedallion(W - 36, 31, slots, pal)}`,
    ];

    // 4 KPI Tiles (y=104..188)
    const kpiTiles = [
      {
        label: "TIER 1 FULL READS",
        val: `${safeNum(st.tier1Count, 0)} / ${safeNum(st.totalPapers, 0)}`,
        sub: `Tier 2: ${safeNum(st.tier2Count, 0)} · Tier 3: ${safeNum(st.tier3Count, 0)}`,
        col: pal.tier1,
      },
      {
        label: "GROUNDING INTEGRITY",
        val: `${safeNum(st.auditHealthyPct, 100)}%`,
        sub: `${safeNum(st.totalPassages, 0)} verbatim quotes (${safeNum(st.avgPassagesPerPaper, 0)}/paper)`,
        col: pal.ok,
      },
      {
        label: "AUTHOR DIVERSITY (N_EFF)",
        val: ac.totalAttributed > 0 ? `N_eff ${ac.nEff.toFixed(1)}` : "N_eff n/a",
        sub:
          ac.totalAttributed > 0
            ? ac.echoChamberRisk
              ? `Echo-chamber alert (<5.0 · ${ac.uniqueAuthors} voices)`
              : `Healthy diversity (${ac.uniqueAuthors} voices · HHI ${ac.hhi.toFixed(2)})`
            : "Add citekeys/authors to compute N_eff",
        col: ac.echoChamberRisk ? pal.rose : pal.violet,
      },
      {
        label: "BRIDGES, CLASHES & GAPS",
        val: bridges.length || clashes.length ? `${bridges.length}B · ${clashes.length}C` : `${slot7Count} Gaps`,
        sub:
          bridges.length || clashes.length
            ? `${slot7Count} Slot-7 Knowledge Gaps indexed`
            : "Open Constellation to map cross-silo bridges",
        col: pal.accent,
      },
    ];

    kpiTiles.forEach((kt, idx) => {
      const kx = 36 + idx * 306;
      out.push(
        `  <rect x="${kx}" y="104" width="288" height="84" rx="11" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
        `  ${renderSvgTrueColorDot(kx + 18, 124, 4.5, kt.col, pal)}`,
        `  <text x="${kx + 30}" y="128" font-family="${font}" font-size="11" font-weight="700" fill="${pal.muted}">${escapeHtml(kt.label)}</text>`,
        `  <text x="${kx + 18}" y="158" font-family="${mono}" font-size="23" font-weight="700" fill="${kt.col}">${escapeHtml(kt.val)}</text>`,
        `  <text x="${kx + 18}" y="177" font-family="${font}" font-size="11.5" fill="${pal.text}">${escapeHtml(clipSvgLabel(kt.sub, 44))}</text>`
      );
    });

    // Left Top Panel: Mini 9-Color Taxonomy Balance (x=36..626, y=204..482)
    const lpX = 36;
    const lpW = 590;
    out.push(
      `  <rect x="${lpX}" y="204" width="${lpW}" height="278" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `  <text x="${lpX + 20}" y="232" font-family="${font}" font-size="14.5" font-weight="700" fill="${pal.heading}">9-Color Taxonomy Coding Balance</text>`,
      `  <text x="${lpX + lpW - 20}" y="232" text-anchor="end" font-family="${mono}" font-size="11.5" fill="${pal.muted}">${totalCoded} coded</text>`
    );
    const maxSlot = Math.max(1, ...slots.map((s) => safeNum(s.count, 0)));
    const miniBarX = lpX + 250;
    const miniBarW = 230;
    slots.slice(0, 9).forEach((s, idx) => {
      const ry = 258 + idx * 24;
      const cnt = safeNum(s.count, 0);
      const pct = totalCoded > 0 ? Math.round((cnt / totalCoded) * 100) : safeNum(s.sharePct, 0);
      const fw = cnt > 0 ? Math.max(6, Math.round((cnt / maxSlot) * miniBarW)) : 0;
      const hex = validHex(s.hex, "#888888");
      const bs = isNearWhiteHex(hex) ? ` stroke="${pal.whiteOuterRing}" stroke-width="0.9"` : "";
      out.push(
        `  ${renderSvgTrueColorDot(lpX + 24, ry - 4, 4.5, hex, pal)}`,
        `  <text x="${lpX + 36}" y="${ry}" font-family="${font}" font-size="11.5" font-weight="600" fill="${pal.text}">${escapeHtml(clipSvgLabel(`${s.num}. ${s.name}`, 29))}</text>`,
        `  <rect x="${miniBarX}" y="${ry - 9}" width="${miniBarW}" height="10" rx="5" fill="${pal.track}"/>`
      );
      if (fw > 0) {
        out.push(`  <rect x="${miniBarX}" y="${ry - 9}" width="${fw}" height="10" rx="5" fill="${hex}"${bs}/>`);
      }
      out.push(
        `  <text x="${lpX + lpW - 20}" y="${ry}" text-anchor="end" font-family="${mono}" font-size="11" fill="${pal.muted}">${escapeHtml(`${cnt} (${pct}%)`)}</text>`
      );
    });

    // Left Bottom Panel: PRISMA Reading-Tier Split (x=36..626, y=496..674)
    const td = st.tierDistribution || {
      tier1: { count: safeNum(st.tier1Count, 0), pct: 0 },
      tier2: { count: safeNum(st.tier2Count, 0), pct: 0 },
      tier3: { count: safeNum(st.tier3Count, 0), pct: 0 },
      total: safeNum(st.tier1Count, 0) + safeNum(st.tier2Count, 0) + safeNum(st.tier3Count, 0),
    };
    out.push(
      `  <rect x="${lpX}" y="496" width="${lpW}" height="178" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `  <text x="${lpX + 20}" y="524" font-family="${font}" font-size="14.5" font-weight="700" fill="${pal.heading}">PRISMA Screening &amp; Reading-Tier Split</text>`,
      `  <text x="${lpX + lpW - 20}" y="524" text-anchor="end" font-family="${mono}" font-size="11.5" fill="${pal.muted}">${safeNum(td.total, 0)} tiered</text>`,
      `  <rect x="${lpX + 20}" y="538" width="${lpW - 40}" height="18" rx="6" fill="${pal.track}"/>`
    );
    if (safeNum(td.total, 0) > 0) {
      let cxBar = lpX + 20;
      const totBarW = lpW - 40;
      const segs = [
        { count: td.tier1.count, col: pal.tier1 },
        { count: td.tier2.count, col: pal.tier2 },
        { count: td.tier3.count, col: pal.tier3 },
      ].filter((x) => x.count > 0);
      segs.forEach((seg, sIdx) => {
        const isLast = sIdx === segs.length - 1;
        const w = isLast ? Math.max(4, lpX + 20 + totBarW - cxBar) : Math.max(4, Math.round((seg.count / td.total) * totBarW));
        out.push(`  <rect x="${cxBar}" y="538" width="${w}" height="18" rx="4" fill="${seg.col}"/>`);
        cxBar += w;
      });
    }
    const miniTiers = [
      { label: "Tier 1 Full Read", val: `${td.tier1.count} (${td.tier1.pct}%)`, col: pal.tier1, bg: pal.tier1Bg },
      { label: "Tier 2 Targeted", val: `${td.tier2.count} (${td.tier2.pct}%)`, col: pal.tier2, bg: pal.tier2Bg },
      { label: "Tier 3 Reference", val: `${td.tier3.count} (${td.tier3.pct}%)`, col: pal.tier3, bg: pal.tier3Bg },
    ];
    miniTiers.forEach((mt, idx) => {
      const tx = lpX + 20 + idx * 186;
      out.push(
        `  <rect x="${tx}" y="572" width="178" height="84" rx="9" fill="${mt.bg}" stroke="${mt.col}" stroke-width="1.2"/>`,
        `  <text x="${tx + 14}" y="596" font-family="${font}" font-size="11.5" font-weight="700" fill="${pal.heading}">${escapeHtml(mt.label)}</text>`,
        `  <text x="${tx + 14}" y="632" font-family="${mono}" font-size="19" font-weight="700" fill="${mt.col}">${escapeHtml(mt.val)}</text>`
      );
    });

    // Right Top Panel: Active Research Objectives (x=648..1244, y=204..428)
    const rpX = 648;
    const rpW = 596;
    const objRows = Array.isArray(st.objectiveMatrix) ? st.objectiveMatrix.slice(0, 4) : [];
    out.push(
      `  <rect x="${rpX}" y="204" width="${rpW}" height="224" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `  <text x="${rpX + 20}" y="232" font-family="${font}" font-size="14.5" font-weight="700" fill="${pal.heading}">Active Research Objectives &amp; Lens Coverage</text>`,
      `  <text x="${rpX + rpW - 20}" y="232" text-anchor="end" font-family="${mono}" font-size="11.5" fill="${pal.muted}">${escapeHtml(`Avg ${safeNum(st.saturationPortfolio && st.saturationPortfolio.avgSaturationPct, 0)}% sat`)}</text>`
    );
    if (objRows.length === 0) {
      out.push(
        `  <rect x="${rpX + 20}" y="252" width="${rpW - 40}" height="152" rx="9" fill="${pal.card}" stroke="${pal.border}" stroke-dasharray="4 3"/>`,
        `  <text x="${rpX + rpW / 2}" y="324" text-anchor="middle" font-family="${font}" font-size="13" font-weight="600" fill="${pal.heading}">No Active Research Objectives Configured</text>`,
        `  <text x="${rpX + rpW / 2}" y="348" text-anchor="middle" font-family="${font}" font-size="11.5" fill="${pal.muted}">Add Objectives in the Objectives tab to display live lens saturation bars on this poster.</text>`
      );
    } else {
      objRows.forEach((obj, idx) => {
        const oy = 262 + idx * 42;
        const pct = Math.max(0, Math.min(100, safeNum(obj.saturationPct, 0)));
        const progX = rpX + 382;
        const progW = 132;
        const fillW = pct > 0 ? Math.max(6, Math.round((pct / 100) * progW)) : 0;
        const barCol = pct >= 70 ? pal.ok : pct >= 30 ? pal.warn : pal.rose;
        const gapsInObj = (obj.cells || []).filter((c) => c.count === 0).length;
        const subNote = `${obj.paperCount}p · ${obj.passageCount}q${gapsInObj > 0 ? ` · ${gapsInObj} gap lens` : " · all covered"}`;

        out.push(
          `  ${renderSvgTrueColorDot(rpX + 26, oy - 3, 5, obj.color, pal)}`,
          `  <text x="${rpX + 40}" y="${oy + 1}" font-family="${font}" font-size="12.5" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(obj.objectiveName, 48))}</text>`,
          `  <text x="${rpX + 40}" y="${oy + 17}" font-family="${mono}" font-size="10.5" fill="${pal.muted}">${escapeHtml(clipSvgLabel(subNote, 44))}</text>`,
          `  <rect x="${progX}" y="${oy - 7}" width="${progW}" height="11" rx="5.5" fill="${pal.track}"/>`
        );
        if (fillW > 0) {
          out.push(`  <rect x="${progX}" y="${oy - 7}" width="${fillW}" height="11" rx="5.5" fill="${barCol}"/>`);
        }
        out.push(
          `  <text x="${rpX + rpW - 20}" y="${oy + 3}" text-anchor="end" font-family="${mono}" font-size="12" font-weight="700" fill="${barCol}">${pct}%</text>`
        );
      });
    }

    // Right Bottom Panel: Top Constellation & Blind-Spot Discoveries (x=648..1244, y=442..674)
    out.push(
      `  <rect x="${rpX}" y="442" width="${rpW}" height="232" rx="12" fill="${pal.panel}" stroke="${pal.border}" stroke-width="1"/>`,
      `  <text x="${rpX + 20}" y="470" font-family="${font}" font-size="14.5" font-weight="700" fill="${pal.heading}">Top Constellation Clashes, Bridges &amp; Blind-Spot Discoveries</text>`
    );

    const topClash = clashes[0];
    const topBridge = bridges[0];
    const topGap = conGaps[0];
    const slot2Entry = slots.find((s) => String(s.num) === "2") || { count: 0, name: "Questions & Conflict" };

    const discoveries = [
      topClash
        ? {
            col: pal.rose,
            head: `Dialectical Clash: ${topClash.citekeyA || "Source A"} vs. ${topClash.citekeyB || "Source B"}`,
            body: topClash.summary || topClash.title || "Cross-corpus empirical tension detected across cited passages.",
          }
        : {
            col: pal.rose,
            head: `Dialectical Tensions & Limitations (Slot 2: ${safeNum(slot2Entry.count, 0)} passages)`,
            body:
              safeNum(slot2Entry.count, 0) > 0
                ? `${safeNum(slot2Entry.count, 0)} conflict/limitation passages coded — open Taxonomy Constellation to pair cross-paper clashes.`
                : "Run Taxonomy Constellation on this study scope to surface cross-paper dialectical clashes.",
          },
      topBridge
        ? {
            col: pal.accent,
            head: `Swanson Bridge: ${topBridge.citekeyA || "Cluster A"} <-> ${topBridge.citekeyB || "Cluster B"}`,
            body: topBridge.summary || topBridge.sharedConcept || "Non-citing literatures connected via shared intermediate construct.",
          }
        : {
            col: pal.accent,
            head: `Cross-Corpus Synthesis & Method Pluralism`,
            body:
              safeNum(st.totalPapers, 0) > 0
                ? `${safeNum(st.totalPapers, 0)} triaged papers ready for Louvain clustering & Swanson A-B-C structural-hole discovery.`
                : "Triage 3+ sources to unlock cross-cluster Swanson A-B-C bridge detection.",
          },
      topGap
        ? {
            col: pal.ok,
            head: `Open Knowledge Gap: ${topGap.citekey || "Slot 7 Frontier"}`,
            body: topGap.quote || topGap.summary || "Unresolved empirical question ready for Literature Review positioning.",
          }
        : {
            col: pal.warn,
            head: `Knowledge Gaps & Thin Slots (Slot 7: ${slot7Count} gaps)`,
            body:
              st.blindSpots && st.blindSpots.length
                ? `Thin taxonomy coverage in: ${st.blindSpots.slice(0, 3).join(", ")}.`
                : `${slot7Count} Slot-7 Knowledge Gap passage${slot7Count === 1 ? "" : "s"} anchored for Chapter 2 contribution framing.`,
          },
    ];

    discoveries.forEach((d, idx) => {
      const dy = 486 + idx * 58;
      out.push(
        `  <rect x="${rpX + 20}" y="${dy}" width="${rpW - 40}" height="50" rx="8" fill="${pal.card}" stroke="${pal.border}" stroke-width="1"/>`,
        `  ${renderSvgTrueColorDot(rpX + 36, dy + 17, 4.8, d.col, pal)}`,
        `  <text x="${rpX + 50}" y="${dy + 21}" font-family="${font}" font-size="12" font-weight="700" fill="${pal.heading}">${escapeHtml(clipSvgLabel(d.head, 68))}</text>`,
        `  <text x="${rpX + 50}" y="${dy + 39}" font-family="${font}" font-size="11" fill="${pal.muted}">${escapeHtml(clipSvgLabel(d.body, 88))}</text>`
      );
    });

    out.push(
      `  <text x="36" y="700" font-family="${font}" font-size="11.5" fill="${pal.muted}">Aporia Atelier Command Center · Verbatim-Verified Executive Briefing Poster (16:9 Vector)</text>`,
      `  <text x="${W - 36}" y="700" text-anchor="end" font-family="${mono}" font-size="11.5" fill="${pal.muted}">${pal.isLight ? "Light Print Theme" : "OLED Dark #05070A"}</text>`,
      `</svg>`
    );

    return {
      chartId: id,
      title: posterTitle,
      caption: meta.caption,
      svg: out.join("\n"),
      width: W,
      height: H,
      fileName: `${posterFileName}.svg`,
    };
  }

  // ── Pure-JS Native Vector PDF 1.4 Exporter for All 8 Analytics Charts ─────

  const ANALYTICS_PDF_HELV_WIDTHS = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
  ];

  const ANALYTICS_PDF_TRANSLIT = {
    "\u03BA": "kappa",
    "\u2192": "->",
    "\u2190": "<-",
    "\u2194": "<->",
    "\u2265": ">=",
    "\u2264": "<=",
    "\u00D7": "x",
    "\u25CF": "\u2022",
    "\u2014": "-",
    "\u2013": "-",
    "\u2026": "...",
    "\u00B7": "\u00B7",
  };

  function pdfWinAnsiBytes(str) {
    const out = [];
    const decoded = decodeHtmlEntities(String(str || ""));
    for (const ch of Array.from(decoded)) {
      const repl = ANALYTICS_PDF_TRANSLIT[ch];
      if (repl !== undefined) {
        for (const rch of Array.from(repl)) {
          const cp = rch.codePointAt(0);
          if (cp === 0x2022) out.push(0x95);
          else if (cp >= 0x20 && cp <= 0x7e) out.push(cp);
          else if (cp >= 0xa0 && cp <= 0xff) out.push(cp);
        }
        continue;
      }
      const cp = ch.codePointAt(0);
      if (cp >= 0x20 && cp <= 0x7e) out.push(cp);
      else if (cp >= 0xa0 && cp <= 0xff) out.push(cp);
      else if (cp === 0x2022) out.push(0x95);
      else {
        const norm = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
        for (const nch of Array.from(norm)) {
          const ncp = nch.codePointAt(0);
          if (ncp >= 0x20 && ncp <= 0x7e) out.push(ncp);
        }
      }
    }
    return out;
  }

  function pdfMeasureWidth(bytes, fsPt, isBold, isMono) {
    if (isMono) return bytes.length * fsPt * 0.6;
    let u = 0;
    for (const b of bytes) {
      if (b >= 32 && b <= 126) u += ANALYTICS_PDF_HELV_WIDTHS[b - 32];
      else if (b === 0x95) u += 350;
      else if (b === 0xb7) u += 278;
      else u += 556;
    }
    return (u / 1000) * fsPt * (isBold ? 1.05 : 1.0);
  }

  function pdfLiteral(bytes) {
    let s = "(";
    for (const b of bytes) {
      if (b === 0x28) s += "\\(";
      else if (b === 0x29) s += "\\)";
      else if (b === 0x5c) s += "\\\\";
      else if (b >= 0x20 && b <= 0x7e) s += String.fromCharCode(b);
      else s += "\\" + (b & 0xff).toString(8).padStart(3, "0");
    }
    return s + ")";
  }

  function fmtPdfN(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return Object.is(v, -0) ? "0" : String(v);
  }

  function parseSvgColorToRgbStr(raw, fallbackHex = "#888888") {
    const s = String(raw || "").trim();
    if (!s || s === "none" || s === "transparent") return null;
    const rgbaM = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(s);
    if (rgbaM) {
      const r = Math.min(255, Number(rgbaM[1])) / 255;
      const g = Math.min(255, Number(rgbaM[2])) / 255;
      const b = Math.min(255, Number(rgbaM[3])) / 255;
      const a = rgbaM[4] !== undefined ? Math.max(0, Math.min(1, Number(rgbaM[4]))) : 1;
      return { rgb: `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`, alpha: a };
    }
    if (/^#[0-9a-f]{3,6}$/i.test(s)) {
      const [r, g, b] = hexToRgb(validHex(s, fallbackHex));
      return { rgb: `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`, alpha: 1 };
    }
    return null;
  }

  function pdfRoundedRectOps(x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    if (rad <= 0.1) return `${fmtPdfN(x)} ${fmtPdfN(y)} ${fmtPdfN(w)} ${fmtPdfN(h)} re`;
    const k = rad * 0.55228475;
    const x1 = x + w;
    const y1 = y + h;
    return [
      `${fmtPdfN(x + rad)} ${fmtPdfN(y)} m`,
      `${fmtPdfN(x1 - rad)} ${fmtPdfN(y)} l`,
      `${fmtPdfN(x1 - rad + k)} ${fmtPdfN(y)} ${fmtPdfN(x1)} ${fmtPdfN(y + rad - k)} ${fmtPdfN(x1)} ${fmtPdfN(y + rad)} c`,
      `${fmtPdfN(x1)} ${fmtPdfN(y1 - rad)} l`,
      `${fmtPdfN(x1)} ${fmtPdfN(y1 - rad + k)} ${fmtPdfN(x1 - rad + k)} ${fmtPdfN(y1)} ${fmtPdfN(x1 - rad)} ${fmtPdfN(y1)} c`,
      `${fmtPdfN(x + rad)} ${fmtPdfN(y1)} l`,
      `${fmtPdfN(x + rad - k)} ${fmtPdfN(y1)} ${fmtPdfN(x)} ${fmtPdfN(y1 - rad + k)} ${fmtPdfN(x)} ${fmtPdfN(y1 - rad)} c`,
      `${fmtPdfN(x)} ${fmtPdfN(y + rad)} l`,
      `${fmtPdfN(x)} ${fmtPdfN(y + rad - k)} ${fmtPdfN(x + rad - k)} ${fmtPdfN(y)} ${fmtPdfN(x + rad)} ${fmtPdfN(y)} c h`,
    ].join(" ");
  }

  function pdfCircleOps(cx, cy, r) {
    const k = r * 0.55228475;
    return [
      `${fmtPdfN(cx + r)} ${fmtPdfN(cy)} m`,
      `${fmtPdfN(cx + r)} ${fmtPdfN(cy + k)} ${fmtPdfN(cx + k)} ${fmtPdfN(cy + r)} ${fmtPdfN(cx)} ${fmtPdfN(cy + r)} c`,
      `${fmtPdfN(cx - k)} ${fmtPdfN(cy + r)} ${fmtPdfN(cx - r)} ${fmtPdfN(cy + k)} ${fmtPdfN(cx - r)} ${fmtPdfN(cy)} c`,
      `${fmtPdfN(cx - r)} ${fmtPdfN(cy - k)} ${fmtPdfN(cx - k)} ${fmtPdfN(cy - r)} ${fmtPdfN(cx)} ${fmtPdfN(cy - r)} c`,
      `${fmtPdfN(cx + k)} ${fmtPdfN(cy - r)} ${fmtPdfN(cx + r)} ${fmtPdfN(cy - k)} ${fmtPdfN(cx + r)} ${fmtPdfN(cy)} c h`,
    ].join(" ");
  }

  function convertSvgPathToPdfOps(d, px, py) {
    const tokens = String(d || "").match(/[MLCZmlcz]|-?\d+(?:\.\d+)?/g) || [];
    const ops = [];
    let i = 0;
    while (i < tokens.length) {
      const cmd = tokens[i++];
      if (cmd === "M") {
        const x = Number(tokens[i++]);
        const y = Number(tokens[i++]);
        ops.push(`${fmtPdfN(px(x))} ${fmtPdfN(py(y))} m`);
      } else if (cmd === "L") {
        const x = Number(tokens[i++]);
        const y = Number(tokens[i++]);
        ops.push(`${fmtPdfN(px(x))} ${fmtPdfN(py(y))} l`);
      } else if (cmd === "C") {
        const x1 = Number(tokens[i++]);
        const y1 = Number(tokens[i++]);
        const x2 = Number(tokens[i++]);
        const y2 = Number(tokens[i++]);
        const x = Number(tokens[i++]);
        const y = Number(tokens[i++]);
        ops.push(`${fmtPdfN(px(x1))} ${fmtPdfN(py(y1))} ${fmtPdfN(px(x2))} ${fmtPdfN(py(y2))} ${fmtPdfN(px(x))} ${fmtPdfN(py(y))} c`);
      } else if (cmd === "Z" || cmd === "z") {
        ops.push("h");
      }
    }
    return ops.join(" ");
  }

  /**
   * Pure-JS native vector PDF 1.4 exporter for any of the 8 analytics charts.
   * Works identically on Obsidian Desktop, Obsidian Mobile (iOS/Android), and Zotero 7+.
   */
  function renderAnalyticsChartPDF(chartId, stats = null, opts = {}) {
    const applyPdfScrub = (rawStr) => {
      const s = String(rawStr == null ? "" : rawStr);
      if (!s || typeof opts.irbScrubber !== "function") return s;
      const res = opts.irbScrubber(s);
      return typeof res === "string" ? res : (res && typeof res.text === "string" ? res.text : s);
    };
    const svgRes = renderAnalyticsChartSVG(chartId, stats, opts);
    const svgText = applyPdfScrub(String(svgRes.svg || ""));
    const cleanPdfTitle = applyPdfScrub(svgRes.title);
    const scale = 0.75; // 1280x720 -> 960x540 pt exact 16:9 widescreen PDF
    const pageW = Math.round(svgRes.width * scale * 100) / 100;
    const pageH = Math.round(svgRes.height * scale * 100) / 100;
    const px = (x) => Number(x) * scale;
    const py = (y) => pageH - Number(y) * scale;
    const ps = (len) => Number(len) * scale;

    const gsMap = new Map();
    const getGsName = (fillAlpha, strokeAlpha) => {
      const fa = Math.round(Math.max(0, Math.min(1, fillAlpha)) * 1000) / 1000;
      const sa = Math.round(Math.max(0, Math.min(1, strokeAlpha)) * 1000) / 1000;
      if (fa >= 0.999 && sa >= 0.999) return "";
      const key = `${fa}_${sa}`;
      if (!gsMap.has(key)) gsMap.set(key, { name: `GS${gsMap.size + 1}`, fa, sa });
      return gsMap.get(key).name;
    };

    const ops = [];
    const tagRe = /<(rect|circle|line|polygon|polyline|path)\b([^>]*?)\/>|<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    let m;
    while ((m = tagRe.exec(svgText)) !== null) {
      if (m[1]) {
        const tag = m[1];
        const attrs = `<x ${m[2]}>`;
        const fillCol = parseSvgColorToRgbStr(xmlAttr(attrs, "fill"), "");
        const strokeCol = parseSvgColorToRgbStr(xmlAttr(attrs, "stroke"), "");
        const baseOp = xmlAttr(attrs, "opacity") ? Number(xmlAttr(attrs, "opacity")) : 1;
        const fillOp = (xmlAttr(attrs, "fill-opacity") ? Number(xmlAttr(attrs, "fill-opacity")) : 1) * baseOp * (fillCol ? fillCol.alpha : 1);
        const strokeOp = (xmlAttr(attrs, "stroke-opacity") ? Number(xmlAttr(attrs, "stroke-opacity")) : 1) * baseOp * (strokeCol ? strokeCol.alpha : 1);
        const sw = xmlAttr(attrs, "stroke-width") ? Number(xmlAttr(attrs, "stroke-width")) : strokeCol ? 1 : 0;
        const dashRaw = xmlAttr(attrs, "stroke-dasharray");
        const hasFill = Boolean(fillCol);
        const hasStroke = Boolean(strokeCol && sw > 0);
        if (!hasFill && !hasStroke) continue;

        let pathOp = "";
        let isClosed = true;
        if (tag === "rect") {
          const x = Number(xmlAttr(attrs, "x") || 0);
          const y = Number(xmlAttr(attrs, "y") || 0);
          const w = Number(xmlAttr(attrs, "width") || 0);
          const h = Number(xmlAttr(attrs, "height") || 0);
          const rx = Number(xmlAttr(attrs, "rx") || 0);
          if (w <= 0 || h <= 0) continue;
          pathOp = pdfRoundedRectOps(px(x), py(y + h), ps(w), ps(h), ps(rx));
        } else if (tag === "circle") {
          const cx = Number(xmlAttr(attrs, "cx") || 0);
          const cy = Number(xmlAttr(attrs, "cy") || 0);
          const r = Number(xmlAttr(attrs, "r") || 0);
          if (r <= 0) continue;
          pathOp = pdfCircleOps(px(cx), py(cy), ps(r));
        } else if (tag === "line") {
          const x1 = Number(xmlAttr(attrs, "x1") || 0);
          const y1 = Number(xmlAttr(attrs, "y1") || 0);
          const x2 = Number(xmlAttr(attrs, "x2") || 0);
          const y2 = Number(xmlAttr(attrs, "y2") || 0);
          pathOp = `${fmtPdfN(px(x1))} ${fmtPdfN(py(y1))} m ${fmtPdfN(px(x2))} ${fmtPdfN(py(y2))} l`;
          isClosed = false;
        } else if (tag === "polygon" || tag === "polyline") {
          const ptsRaw = String(xmlAttr(attrs, "points") || "").trim();
          const pairs = ptsRaw
            .split(/\s+/)
            .map((p) => p.split(",").map(Number))
            .filter((p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
          if (pairs.length < 2) continue;
          const segs = pairs.map((pt, idx) => `${fmtPdfN(px(pt[0]))} ${fmtPdfN(py(pt[1]))} ${idx === 0 ? "m" : "l"}`);
          if (tag === "polygon") segs.push("h");
          pathOp = segs.join(" ");
          isClosed = tag === "polygon";
        } else if (tag === "path") {
          pathOp = convertSvgPathToPdfOps(xmlAttr(attrs, "d"), px, py);
          if (!pathOp) continue;
        }

        ops.push("q");
        const gs = getGsName(hasFill ? fillOp : 1, hasStroke ? strokeOp : 1);
        if (gs) ops.push(`/${gs} gs`);
        if (dashRaw && dashRaw !== "none") {
          const nums = dashRaw
            .split(/[\s,]+/)
            .map((n) => ps(Number(n)))
            .filter((n) => Number.isFinite(n) && n > 0)
            .map(fmtPdfN);
          if (nums.length) ops.push(`[${nums.join(" ")}] 0 d`);
        }
        if (hasFill) ops.push(`${fillCol.rgb} rg`);
        if (hasStroke) ops.push(`${strokeCol.rgb} RG ${fmtPdfN(Math.max(0.4, ps(sw)))} w 1 J 1 j`);
        const paint = hasFill && hasStroke && isClosed ? "B" : hasFill && isClosed ? "f" : "S";
        ops.push(`${pathOp} ${paint} Q`);
      } else {
        // <text>
        const attrs = `<x ${m[3]}>`;
        const content = m[4].replace(/<[^>]+>/g, "");
        const bytes = pdfWinAnsiBytes(content);
        if (!bytes.length) continue;
        const x = Number(xmlAttr(attrs, "x") || 0);
        const y = Number(xmlAttr(attrs, "y") || 0);
        const fsSvg = Number(xmlAttr(attrs, "font-size") || 12);
        const fsPt = ps(fsSvg);
        const fw = String(xmlAttr(attrs, "font-weight") || "");
        const ff = String(xmlAttr(attrs, "font-family") || "").toLowerCase();
        const isBold = fw === "700" || fw === "600" || fw === "bold";
        const isMono = ff.includes("mono");
        const anchor = String(xmlAttr(attrs, "text-anchor") || "start");
        const fillCol = parseSvgColorToRgbStr(xmlAttr(attrs, "fill"), "#EEF2F7") || { rgb: "0.933 0.949 0.969", alpha: 1 };
        const fontRef = isMono ? (isBold ? "/F4" : "/F3") : isBold ? "/F2" : "/F1";
        const wPt = pdfMeasureWidth(bytes, fsPt, isBold, isMono);
        let xPt = px(x);
        if (anchor === "middle") xPt -= wPt / 2;
        else if (anchor === "end") xPt -= wPt;
        const yPt = py(y);
        ops.push(`BT ${fontRef} ${fmtPdfN(fsPt)} Tf ${fillCol.rgb} rg 1 0 0 1 ${fmtPdfN(xPt)} ${fmtPdfN(yPt)} Tm ${pdfLiteral(bytes)} Tj ET`);
      }
    }

    const stream = ops.join("\n") + "\n";
    const gsEntries = [];
    const objetos = [
      "<< /Type /Catalog /Pages 3 0 R >>",
      `<< /Title ${pdfLiteral(pdfWinAnsiBytes(cleanPdfTitle))} /Creator (Aporia Atelier Command Center) /Producer (ResearcherCommandCenterCore PDF 1.4) >>`,
      "<< /Type /Pages /Kids [8 0 R] /Count 1 >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>",
      "", // placeholder Obj 8 (/Page)
      `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    ];

    for (const g of gsMap.values()) {
      const objId = objetos.length + 1;
      objetos.push(`<< /Type /ExtGState /ca ${g.fa} /CA ${g.sa} >>`);
      gsEntries.push(`/${g.name} ${objId} 0 R`);
    }

    const extGStateDict = gsEntries.length ? ` /ExtGState << ${gsEntries.join(" ")} >>` : "";
    objetos[7] = `<< /Type /Page /Parent 3 0 R /MediaBox [0 0 ${fmtPdfN(pageW)} ${fmtPdfN(pageH)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >>${extGStateDict} >> /Contents 9 0 R >>`;

    const chunks = ["%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"];
    let offset = chunks[0].length;
    const offsets = [0];
    for (let i = 0; i < objetos.length; i++) {
      offsets.push(offset);
      const s = `${i + 1} 0 obj\n${objetos[i]}\nendobj\n`;
      chunks.push(s);
      offset += s.length;
    }
    const xrefOffset = offset;
    chunks.push(`xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i < offsets.length; i++) {
      chunks.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    chunks.push(`trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 2 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    const fullStr = chunks.join("");
    const bytes = new Uint8Array(fullStr.length);
    for (let i = 0; i < fullStr.length; i++) bytes[i] = fullStr.charCodeAt(i) & 0xff;

    return {
      chartId: svgRes.chartId,
      title: svgRes.title,
      bytes,
      widthPt: pageW,
      heightPt: pageH,
      pageCount: 1,
      fileName: svgRes.fileName.replace(/\.svg$/i, ".pdf"),
    };
  }

  /**
   * Self-contained #05070a OLED Dark-first standalone HTML Progress Brief
   * embedding active chart + Executive One-Pager + interactive 8-chart switcher & Light/Print mode.
   */
  function renderAnalyticsBriefHTML(
    stats,
    {
      activeChartId = "executive_one_pager",
      taxonomy = null,
      title = "OLED Research Progress Brief",
      scopeName = "",
      dateISO = "",
      irrResult = null,
      constellation = null,
      studyVersion = "",
    } = {}
  ) {
    const st = stats && typeof stats === "object" ? stats : computeCorpusTriageStats({ taxonomy });
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const primaryId = normalizeAnalyticsChartId(activeChartId);
    const chartIdsToEmbed = [...new Set([primaryId, "executive_one_pager", "coding_balance", "prisma_funnel", "year_taxonomy_drift", "author_concentration"])];

    const panelsHtml = chartIdsToEmbed
      .map((cid) => {
        const meta = ANALYTICS_CHARTS.find((c) => c.id === cid) || ANALYTICS_CHARTS[0];
        const darkSvg = renderAnalyticsChartSVG(cid, st, {
          taxonomy,
          theme: "dark",
          scopeName,
          dateISO: dateStr,
          irrResult,
          constellation,
          studyVersion,
        }).svg;
        const lightSvg = renderAnalyticsChartSVG(cid, st, {
          taxonomy,
          theme: "light",
          scopeName,
          dateISO: dateStr,
          irrResult,
          constellation,
          studyVersion,
        }).svg;
        return [
          `<section class="ab-card" data-chart-panel="${escapeHtml(cid)}">`,
          `  <div class="ab-card-head"><h2>${escapeHtml(meta.title)}</h2><span class="ab-cap">${escapeHtml(meta.caption)}</span></div>`,
          `  <div class="svg-host svg-dark">${darkSvg}</div>`,
          `  <div class="svg-host svg-light">${lightSvg}</div>`,
          `</section>`,
        ].join("\n");
      })
      .join("\n");

    const ac = st.authorConcentration || computeAuthorConcentration(st.authorCounts || {});
    const inlineScript = [
      "(function(){",
      '  var root = document.documentElement;',
      '  var btn = document.getElementById("ab-theme-btn");',
      '  var pBtn = document.getElementById("ab-print-btn");',
      '  function sync(){ if(btn) btn.textContent = root.getAttribute("data-theme")==="light" ? "OLED Dark" : "Light Mode"; }',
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
      ":root, html[data-theme='dark'] { color-scheme: dark; --bg: #05070a; --surface: #0b0e14; --card: #101520; --border: #1e2738; --heading: #eef2f7; --text: #c5cdd8; --muted: #8b96a9; --accent: #38bdf8; }",
      "html[data-theme='light'] { color-scheme: light; --bg: #f8fafc; --surface: #ffffff; --card: #ffffff; --border: #cbd5e1; --heading: #0f172a; --text: #334155; --muted: #64748b; --accent: #0284c7; }",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; }",
      ".wrap { max-width: 1220px; margin: 0 auto; padding: 24px 20px 52px; display: flex; flex-direction: column; gap: 18px; }",
      ".top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }",
      ".top h1 { margin: 0; font-size: 1.4rem; color: var(--heading); }",
      ".sub { font-size: 0.88rem; color: var(--muted); margin-top: 3px; }",
      ".btns { display: flex; gap: 8px; }",
      ".btn { border: 1px solid var(--border); background: var(--surface); color: var(--heading); padding: 7px 13px; border-radius: 8px; font-weight: 600; font-size: 0.85rem; cursor: pointer; }",
      ".btn:hover { border-color: var(--accent); }",
      ".kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }",
      ".kpi { background: var(--card); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }",
      ".kpi-l { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 700; }",
      ".kpi-v { font-size: 1.35rem; font-weight: 700; color: var(--heading); margin: 4px 0 2px; }",
      ".kpi-s { font-size: 0.8rem; color: var(--muted); }",
      ".ab-card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; break-inside: avoid; }",
      ".ab-card-head { margin-bottom: 10px; }",
      ".ab-card-head h2 { margin: 0 0 3px; font-size: 1.05rem; color: var(--heading); }",
      ".ab-cap { font-size: 0.82rem; color: var(--muted); }",
      ".svg-host svg { width: 100%; height: auto; display: block; border-radius: 12px; }",
      "html[data-theme='dark'] .svg-light { display: none; }",
      "html[data-theme='light'] .svg-dark { display: none; }",
      "@media print { html, body { background: #ffffff; color: #0f172a; } .btns { display: none; } .svg-dark { display: none; } .svg-light { display: block; } }",
      "</style>",
      "</head>",
      "<body>",
      '<main class="wrap">',
      '  <header class="top">',
      "    <div>",
      `      <h1>${escapeHtml(title)}${scopeName ? ` — ${escapeHtml(scopeName)}` : ""}</h1>`,
      `      <div class="sub">Exported ${escapeHtml(dateStr)} · 100% Offline Pure-Vector OLED Research Brief (Zero External CDNs)</div>`,
      "    </div>",
      '    <div class="btns">',
      '      <button id="ab-theme-btn" type="button" class="btn">Light Mode</button>',
      '      <button id="ab-print-btn" type="button" class="btn">Print / PDF</button>',
      "    </div>",
      "  </header>",
      '  <section class="kpis">',
      `    <div class="kpi"><div class="kpi-l">Papers Triaged</div><div class="kpi-v">${safeNum(st.totalPapers, 0)}</div><div class="kpi-s">Tier 1: ${safeNum(st.tier1Count, 0)} · Tier 2: ${safeNum(st.tier2Count, 0)} · Tier 3: ${safeNum(st.tier3Count, 0)}</div></div>`,
      `    <div class="kpi"><div class="kpi-l">Verified Passages</div><div class="kpi-v">${safeNum(st.totalPassages, 0)}</div><div class="kpi-s">Avg ${safeNum(st.avgPassagesPerPaper, 0)} / paper · ${safeNum(st.auditHealthyPct, 100)}% audit health</div></div>`,
      `    <div class="kpi"><div class="kpi-l">Objective Saturation</div><div class="kpi-v">${safeNum(st.saturationPortfolio && st.saturationPortfolio.avgSaturationPct, 0)}%</div><div class="kpi-s">${safeNum(st.saturationPortfolio && st.saturationPortfolio.saturatedCount, 0)} saturated · ${safeNum(st.saturationPortfolio && st.saturationPortfolio.growingCount, 0)} growing</div></div>`,
      `    <div class="kpi"><div class="kpi-l">Author Diversity (N_eff)</div><div class="kpi-v">${ac.totalAttributed > 0 ? ac.nEff.toFixed(1) : "n/a"}</div><div class="kpi-s">${ac.totalAttributed > 0 ? (ac.echoChamberRisk ? "Echo-chamber risk (<5.0)" : `${ac.uniqueAuthors} distinct research voices`) : "Add author/citekey metadata"}</div></div>`,
      "  </section>",
      panelsHtml,
      "</main>",
      `<script>${inlineScript}</script>`,
      "</body>",
      "</html>",
    ].join("\n");
  }

  // ── Pillar 6 (v1.17.0): Pure-JS NotebookLM Studio, Delta Sync Ledger & Return Resolver ──

  const NOTEBOOKLM_LEDGER_SCHEMA = "tpt-nlm-ledger-v1";
  const NOTEBOOKLM_SYNTHESIS_SCHEMA = "tpt-notebooklm-synthesis-v1";
  const NOTEBOOKLM_DEFAULT_MAX_WORDS = 350000;

  const NOTEBOOKLM_TEMPLATES = [
    {
      id: "audio_debate",
      icon: "🎙️",
      shortLabel: "🎙️ Audio Debate",
      label: "🎙️ Audio Overview Debate Steering",
      description: "Steers NotebookLM's two-host Audio Overview to debate live Constellation Dialectical Clashes and Swanson Bridges by @citekey and [p. X].",
    },
    {
      id: "viva_examiner",
      icon: "🎓",
      shortLabel: "🎓 Viva Examiner",
      label: "🎓 Qualifying Exam / Viva Hostile Examiner",
      description: "Generates adversarial committee questions targeting active Objectives, Slot 2 Limitations, Slot 7 Gaps, and Author Concentration N_eff.",
    },
    {
      id: "synthesis_matrix",
      icon: "📊",
      shortLabel: "📊 Synthesis Matrix",
      label: "📊 Lens-Aligned Synthesis Matrix",
      description: "Builds a strict [p. X | @citekey] comparison table dynamically matched to your active Research Objective lenses.",
    },
    {
      id: "contradiction_audit",
      icon: "⚔️",
      shortLabel: "⚔️ Contradiction Audit",
      label: "⚔️ Contradiction & Boundary-Condition Audit",
      description: "Probes detected Dialectical Friction pairs to isolate methodological, temporal, or institutional boundary conditions.",
    },
    {
      id: "gap_to_contribution",
      icon: "🕳️",
      shortLabel: "🕳️ Gap-to-Contribution",
      label: "🕳️ Gap-to-Contribution Framing",
      description: "Transforms Slot 7 Knowledge Gaps and Epoché blind spots into Literature Review contribution positioning.",
    },
    {
      id: "mindmap_seed",
      icon: "🗺️",
      shortLabel: "🗺️ Mind-Map Seed",
      label: "🗺️ Mind-Map & Seminar Narrative Seed",
      description: "Emits a 3-level citekey-anchored concept hierarchy tailored for NotebookLM Mind Map and Seminar Briefing Docs.",
    },
    {
      id: "track_b_epoche",
      icon: "🔭",
      shortLabel: "🔭 Track B Epoché",
      label: "🔭 Track B Epoché — Anti-Confirmation-Bias",
      description: "Deliberately withholds your Research Objectives so NotebookLM surfaces unframed themes, rival variables, and blind spots.",
    },
    {
      id: "provenance_contract",
      icon: "🛡️",
      shortLabel: "🛡️ Provenance Contract",
      label: "🛡️ Provenance-Ready Synthesis Contract",
      description: "Enforces character-exact verbatim quotes and [p. X | @citekey] anchors on every claim for downstream verification in Citation Provenance.",
    },
  ];

  const NOTEBOOKLM_TEMPLATE_ALIASES = {
    audio: "audio_debate",
    viva: "viva_examiner",
    matrix: "synthesis_matrix",
    clash: "contradiction_audit",
    gaps: "gap_to_contribution",
    mindmap: "mindmap_seed",
    epoche: "track_b_epoche",
    contract: "provenance_contract",
  };

  function normalizeNotebookLMTemplateId(templateId) {
    const raw = String(templateId || "audio_debate").trim().toLowerCase();
    if (NOTEBOOKLM_TEMPLATES.some((t) => t.id === raw)) return raw;
    return NOTEBOOKLM_TEMPLATE_ALIASES[raw] || "audio_debate";
  }

  function formatCiteAnchor(citekey, pageLabel = "") {
    const ck = String(citekey || "source").replace(/^@+/, "").trim() || "source";
    const pg = String(pageLabel || "").replace(/^pp?\.?\s*/i, "").trim();
    return pg ? `[p. ${pg} | @${ck}]` : `[@${ck}]`;
  }

  function generateNotebookLMPrompt(templateId, context = {}) {
    const id = normalizeNotebookLMTemplateId(templateId);
    const ctx = context && typeof context === "object" ? context : {};
    const scopeName = String(ctx.scopeName || "Active Study Corpus").trim();
    const isDelta = Boolean(ctx.isDelta);
    const deltaCount = safeNum(ctx.deltaCount, 0);
    const totalSources = safeNum(ctx.totalSources, Array.isArray(ctx.items) ? ctx.items.length : 0);
    const packetDesc = isDelta
      ? `DELTA SYNC PACKET (${deltaCount} newly triaged/updated source${deltaCount === 1 ? "" : "s"} out of ${totalSources} total)`
      : `FULL CORPUS PACKET (${totalSources} synced source${totalSources === 1 ? "" : "s"})`;

    const rawObjs = Array.isArray(ctx.objectives) ? ctx.objectives : [];
    const activeObjs = normalizeCommandCenterObjectives(rawObjs).filter((o) => !o.archived && o.enabled !== false);
    const primaryObj = activeObjs[0] || null;
    const allLenses = [];
    for (const o of activeObjs) {
      for (const l of o.lensEntries || []) {
        if (l && l.name && !allLenses.some((x) => x.toLowerCase() === l.name.toLowerCase())) {
          allLenses.push(l.name);
        }
      }
    }

    const con = ctx.constellation && typeof ctx.constellation === "object" ? ctx.constellation : null;
    const hasCon = Boolean(con && (con.available || (Array.isArray(con.clashes) && con.clashes.length) || (Array.isArray(con.bridges) && con.bridges.length)));
    const clashes = Array.isArray(con && con.clashes) ? con.clashes : [];
    const bridges = Array.isArray(con && con.bridges) ? con.bridges : [];

    const slot2Items = Array.isArray(ctx.slot2Limitations) ? ctx.slot2Limitations : [];
    const slot7Items = Array.isArray(ctx.slot7Gaps) ? ctx.slot7Gaps : [];
    const epocheBlindSpots = Array.isArray(ctx.blindSpots) ? ctx.blindSpots : [];
    const ac =
      ctx.authorConcentration && typeof ctx.authorConcentration === "object"
        ? ctx.authorConcentration
        : ctx.stats && ctx.stats.authorConcentration
        ? ctx.stats.authorConcentration
        : null;

    const citekeys = (Array.isArray(ctx.citekeys) ? ctx.citekeys : (Array.isArray(ctx.items) ? ctx.items.map((x) => x && (x.citekey || x.id)) : []))
      .map((c) => String(c || "").replace(/^@+/, "").trim())
      .filter(Boolean);
    const sampleCkA = citekeys[0] || "sourceA";
    const sampleCkB = citekeys[1] || citekeys[0] || "sourceB";

    const constellationNotice = hasCon
      ? `Constellation Graph Telemetry: ${clashes.length} Dialectical Clash(es) and ${bridges.length} Swanson A-B-C Bridge(s) injected from live registry.`
      : "Constellation Note: Taxonomy Constellation has not run on this scope yet; prompt falls back cleanly to verified Triage passages (run Constellation anytime to inject live cross-cluster clashes & Swanson bridges).";

    if (id === "track_b_epoche") {
      // STRICT GUARDRAIL: Explicitly withhold ALL user Research Objective titles, questions, and lenses!
      const sourceLine = citekeys.length
        ? `Uploaded Corpus Citekeys (${citekeys.length}): ${citekeys.slice(0, 14).map((c) => `@${c}`).join(", ")}${citekeys.length > 14 ? ", ..." : ""}`
        : `Uploaded Scope: ${scopeName} (${packetDesc})`;
      return [
        "=== NOTEBOOKLM TRACK B EPOCHE (ANTI-CONFIRMATION-BIAS) PROMPT ===",
        `Corpus Scope: ${scopeName} · ${packetDesc}`,
        sourceLine,
        "",
        "METHODOLOGICAL EPOCHE DIRECTIVE (USER OBJECTIVES DELIBERATELY WITHHELD):",
        "My pre-existing Research Objectives and theoretical lenses have been intentionally withheld from this prompt to prevent confirmation bias.",
        "Read ONLY the verbatim evidence in the uploaded packet with unprimed eyes and deliver:",
        "1. Three Emergent Unframed Themes: Major empirical patterns or mechanisms recurring across sources that stand independently of any single author's framing.",
        "2. Hidden Methodological or Measurement Tensions: Unacknowledged operational, sampling, or scale discrepancies dividing the uploaded studies.",
        "3. Silences & Unasked Questions: Populations, boundary conditions, or temporal horizons missing across the uploaded sources.",
        "",
        "STRICT PROVENANCE RULE:",
        "- Anchor every single claim and quotation using exact [p. X | @citekey] markers from the packet.",
        "- Enclose direct quotations in double quotes character-for-character as they appear in the source packet.",
      ].join("\n");
    }

    const objHeaderLines = activeObjs.length
      ? activeObjs.map(
          (o) =>
            `- ${o.name} (v${o.version}): ${o.objective || "Analytical lens evaluation"}${o.lensEntries.length ? ` [Lenses: ${o.lensEntries.map((l) => l.name).join(", ")}]` : ""}`
        )
      : ["- General 9-Color Semantic Taxonomy Synthesis (no specific Objective armed — arm an Objective in the Objectives tab to specialize)"];

    if (id === "audio_debate") {
      const clashLines = clashes.length
        ? clashes.slice(0, 3).map(
            (c, i) =>
              `  ${i + 1}. Dialectical Clash — ${formatCiteAnchor(c.citekeyA || sampleCkA, c.pageA)} vs. ${formatCiteAnchor(c.citekeyB || sampleCkB, c.pageB)}: ${c.summary || c.title || "Competing empirical claims"}`
          )
        : [
            `  1. Primary Empirical Tension — compare competing claims and boundary conditions across @${sampleCkA} and @${sampleCkB} using their Slot 2 (Questions/Conflict) and Slot 4 (Findings) passages.`,
          ];
      const bridgeLines = bridges.length
        ? bridges.slice(0, 2).map(
            (b, i) =>
              `  ${i + 1}. Swanson A-B-C Bridge — ${formatCiteAnchor(b.citekeyA || sampleCkA, b.pageA)} <-> ${formatCiteAnchor(b.citekeyB || sampleCkB, b.pageB)}: ${b.summary || b.sharedConcept || "Cross-silo bridge"}`
          )
        : [
            "  1. Cross-Study Synthesis Bridge — connect non-citing empirical findings and theoretical mechanisms across the uploaded packet.",
          ];
      const gapAnchor = slot7Items[0]
        ? `${formatCiteAnchor(slot7Items[0].citekey || sampleCkA, slot7Items[0].page)}: "${clipSvgLabel(slot7Items[0].quote || slot7Items[0].text, 140)}"`
        : `the highest-priority Slot 7 Knowledge Gap in the uploaded packet`;

      return [
        "=== NOTEBOOKLM AUDIO OVERVIEW DEBATE STEERING ===",
        `Active Study Scope: ${scopeName} · ${packetDesc}`,
        constellationNotice,
        "Armed Research Objectives:",
        ...objHeaderLines,
        "",
        "INSTRUCTIONS FOR THE TWO AUDIO HOSTS:",
        "Stage a rigorous, engaging scholarly debate structured around our verified corpus discoveries:",
        "- Opening Clash (Host A vs. Host B):",
        ...clashLines,
        "- Mid-Episode Structural Synthesis (Swanson Bridges):",
        ...bridgeLines,
        `- Closing Research Frontier: Conclude by debating how to resolve ${gapAnchor}.`,
        "",
        "GROUNDING RULE: Cite explicit author @citekey and printed page numbers [p. X | @citekey] whenever referencing empirical findings—never invent extrapolated examples outside the packet.",
      ].join("\n");
    }

    if (id === "viva_examiner") {
      const limLines = slot2Items.length
        ? slot2Items.slice(0, 3).map((it, i) => `  ${i + 1}. ${formatCiteAnchor(it.citekey || sampleCkA, it.page)} — "${clipSvgLabel(it.quote || it.text, 130)}"`)
        : [`  1. Methodological limitations and construct ambiguities coded in Slot 2 across @${sampleCkA} and @${sampleCkB}.`];
      const gapLines = slot7Items.length
        ? slot7Items.slice(0, 3).map((it, i) => `  ${i + 1}. ${formatCiteAnchor(it.citekey || sampleCkB, it.page)} — "${clipSvgLabel(it.quote || it.text, 130)}"`)
        : [`  1. Unresolved Slot 7 Knowledge Gaps across the uploaded packet.`];
      const neffLine =
        ac && ac.totalAttributed > 0
          ? ac.echoChamberRisk
            ? `Author Concentration Alert: Effective author diversity N_eff = ${ac.nEff.toFixed(2)} (< 5.0 across ${ac.uniqueAuthors} groups) — challenge potential single-lab echo-chamber bias!`
            : `Author Concentration Telemetry: Effective author diversity N_eff = ${ac.nEff.toFixed(2)} across ${ac.uniqueAuthors} distinct research groups (HHI = ${ac.hhi.toFixed(2)}).`
          : "Author Concentration Check: Evaluate whether the uploaded packet over-relies on a narrow set of research groups or geographies.";

      return [
        "=== QUALIFYING EXAM / VIVA HOSTILE EXAMINER PROMPT ===",
        `Active Study Scope: ${scopeName} · ${packetDesc}`,
        "Target Research Framework:",
        ...objHeaderLines,
        neffLine,
        "",
        "Slot 2 Coded Limitations & Tensions to Probe:",
        ...limLines,
        "Slot 7 Coded Knowledge Gaps to Probe:",
        ...gapLines,
        "",
        "EXAMINER TASK:",
        "Act as an incisive doctoral committee examiner. Using ONLY the uploaded verbatim packet:",
        "1. Pose 5 escalating adversarial defense questions testing construct validity, methodological vulnerability, rival explanations, and author concentration (N_eff).",
        "2. Under each question, draft a model defensible response anchored strictly to [p. X | @citekey] citations and verbatim double-quoted evidence.",
      ].join("\n");
    }

    if (id === "synthesis_matrix") {
      const cols = allLenses.length
        ? allLenses.slice(0, 6)
        : ["Core Thesis & Construct", "Methodology & Sample", "Key Empirical Findings", "Open Knowledge Gaps"];
      const tableHeader = `| Source (@citekey) | ${cols.join(" | ")} |`;
      const tableSep = `| :--- | ${cols.map(() => ":---").join(" | ")} |`;

      return [
        "=== LENS-ALIGNED SYNTHESIS MATRIX PROMPT ===",
        `Active Study Scope: ${scopeName} · ${packetDesc}`,
        "Active Objectives Driving Matrix Columns:",
        ...objHeaderLines,
        "",
        "MATRIX CONSTRUCTION TASK:",
        "Build a comprehensive Markdown comparison matrix across EVERY uploaded source using these exact lens-aligned columns:",
        tableHeader,
        tableSep,
        "",
        "CELL VERIFICATION RULES:",
        "1. Every populated cell MUST include at least one exact [p. X | @citekey] page anchor.",
        '2. If an uploaded source contains no evidence for a column lens, write "Not addressed in source" (never guess or extrapolate).',
        "3. Below the table, list 3 cross-column synthesis takeaways highlighting saturated lenses versus under-evidenced blind spots.",
      ].join("\n");
    }

    if (id === "contradiction_audit") {
      const pairLines = clashes.length
        ? clashes.slice(0, 4).map(
            (c, i) =>
              `- Pair ${i + 1}: ${formatCiteAnchor(c.citekeyA || sampleCkA, c.pageA)} vs. ${formatCiteAnchor(c.citekeyB || sampleCkB, c.pageB)} — ${c.summary || c.title || "Divergent findings"}`
          )
        : [
            `- Scan all uploaded sources (starting with @${sampleCkA} and @${sampleCkB}) for conflicting empirical effects, incompatible theoretical definitions, or divergent policy/clinical outcomes.`,
          ];

      return [
        "=== CONTRADICTION & BOUNDARY-CONDITION AUDIT ===",
        `Active Study Scope: ${scopeName} · ${packetDesc}`,
        constellationNotice,
        "",
        "Detected Dialectical Friction Pairs to Audit:",
        ...pairLines,
        "",
        "AUDIT PROTOCOL:",
        "For each contradiction pair:",
        "1. Quote both competing claims verbatim inside double quotes with exact [p. X | @citekey] anchors.",
        "2. Isolate the exact boundary conditions (sample population, measurement instrument, institutional context, or publication period) that explain why the studies diverge.",
        "3. Propose a concrete empirical or interpretive reconciliation testable in my study.",
      ].join("\n");
    }

    if (id === "gap_to_contribution") {
      const gapList = slot7Items.length
        ? slot7Items.slice(0, 5).map((g, i) => `- Gap ${i + 1}: ${formatCiteAnchor(g.citekey || sampleCkA, g.page)} "${clipSvgLabel(g.quote || g.text, 145)}"`)
        : [`- Extract all Slot 7 (Knowledge Gaps & Further Research) passages anchored across the uploaded packet.`];
      const blindList = epocheBlindSpots.length
        ? epocheBlindSpots.slice(0, 4).map((b) => `- Blind Spot: ${b}`)
        : ["- Cross-check uncovered Objective lenses and under-coded taxonomy categories."];

      return [
        "=== GAP-TO-CONTRIBUTION FRAMING PROMPT ===",
        `Active Study Scope: ${scopeName} · ${packetDesc}`,
        "Active Research Objectives:",
        ...objHeaderLines,
        "",
        "Verified Slot 7 Knowledge Gaps:",
        ...gapList,
        "Corpus & Epoché Blind Spots:",
        ...blindList,
        "",
        "LITERATURE REVIEW POSITIONING TASK:",
        "Synthesize these verified gaps and blind spots into 3 crisp scholarly contribution statements:",
        "1. Documented Literature Limitation (what prior work leaves unresolved, anchored to [p. X | @citekey]).",
        "2. Consequences of the Gap (why leaving this gap open distorts theory or practice, anchored to [p. X | @citekey]).",
        `3. Study Contribution Positioning (how ${primaryObj ? `"${primaryObj.name}"` : "our active study"} directly addresses this gap without overstating causal claims).`,
      ].join("\n");
    }

    if (id === "mindmap_seed") {
      const rootLabel = primaryObj ? `${primaryObj.name} (${scopeName})` : scopeName;
      const branches = allLenses.length
        ? allLenses.slice(0, 4).map((l, i) => `  - Level 1 Branch ${i + 1}: ${l}`)
        : [
            "  - Level 1 Branch 1: Theoretical & Conceptual Foundations (Slot 5)",
            "  - Level 1 Branch 2: Methodological Designs & Contexts (Slot 6)",
            "  - Level 1 Branch 3: Convergent & Divergent Findings (Slots 2 & 4)",
            "  - Level 1 Branch 4: Open Knowledge Gaps & Next Steps (Slot 7)",
          ];

      return [
        "=== MIND-MAP & SEMINAR NARRATIVE SEED ===",
        `Active Study Scope: ${scopeName} · ${packetDesc}`,
        "",
        "HIERARCHICAL CONCEPT MAP SPECIFICATION (3 LEVELS):",
        `- Root Node: ${rootLabel}`,
        ...branches,
        "  - Level 2 Sub-Nodes: Group specific mechanisms, competing schools, and empirical contexts under each branch.",
        "  - Level 3 Evidence Leaves: Attach exact [p. X | @citekey] anchors and 1-sentence findings to every leaf node.",
        "",
        "Follow the hierarchy with a 300-word Seminar Narrative Walkthrough guiding a reader from foundational constructs through key dialectical tensions to open gaps.",
      ].join("\n");
    }

    // 8. provenance_contract
    return [
      "=== PROVENANCE-READY SYNTHESIS CONTRACT (FOR CITATION PROVENANCE) ===",
      `Active Study Scope: ${scopeName} · ${packetDesc}`,
      "Target Research Objectives:",
      ...objHeaderLines,
      "",
      "DRAFTING TASK:",
      `Write a rigorous 500-700 word thematic synthesis addressing ${primaryObj ? `"${primaryObj.name}"` : "the active study framework"} using ONLY the uploaded verbatim packet.`,
      "",
      "NON-NEGOTIABLE VERIFICATION CONTRACT:",
      "1. Every factual or interpretive assertion MUST end with an explicit [p. X | @citekey] anchor.",
      "2. Every direct quotation MUST be enclosed in double quotes (\"...\") and match the source packet character-for-character (zero silent ellipses or word substitutions).",
      "3. Never blend claims from two papers into an unattributed sentence—tag each source separately ([p. X | @sourceA]; [p. Y | @sourceB]).",
      "4. Never cite works that are not present in the uploaded Source Manifest.",
      "(This synthesis will be pasted directly into Command Center NotebookLM tab -> Citation Provenance for automated character-level quote and page verification.)",
    ].join("\n");
  }

  function normalizeNotebookLMLedger(raw, idx = 0) {
    const src = raw && typeof raw === "object" ? raw : {};
    const label = String(src.label || src.name || "").trim() || `Study Notebook ${idx + 1}`;
    const notebookId = String(src.notebookId || src.id || slugifyId(label, "nlm")).trim();
    const url = String(src.url || "").trim();
    const lastSyncedISO = String(src.lastSyncedISO || "").trim();
    const rawHashes = src.syncedHashes && typeof src.syncedHashes === "object" ? src.syncedHashes : {};
    const syncedHashes = {};
    for (const [k, v] of Object.entries(rawHashes)) {
      const ck = String(k || "").trim();
      const cv = String(v || "").trim();
      if (ck && cv) syncedHashes[ck] = cv;
    }
    return {
      schema: NOTEBOOKLM_LEDGER_SCHEMA,
      notebookId,
      label,
      url,
      lastSyncedISO,
      syncedHashes,
    };
  }

  function getNotebookLMItemKey(item, fallbackIdx = 0) {
    if (!item || typeof item !== "object") return `item_${fallbackIdx}`;
    const raw =
      item.itemKey ||
      item.key ||
      (item.citekey ? `@${String(item.citekey).replace(/^@+/, "")}` : "") ||
      item.path ||
      item.id ||
      item.title ||
      `item_${fallbackIdx}`;
    return String(raw).trim();
  }

  function _fnv1a32Hex(str, seed = 0x811c9dc5) {
    let h = seed >>> 0;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }

  function _sampleLongText(str) {
    const s = String(str || "");
    if (s.length <= 2400) return s;
    const mid = Math.floor(s.length / 2);
    return `${s.slice(0, 800)}|${s.slice(mid - 400, mid + 400)}|${s.slice(-800)}`;
  }

  function _normalizeFullTextRaw(item) {
    if (!item || typeof item !== "object") return "";
    if (typeof item.fullText === "string" && item.fullText) return item.fullText;
    if (Array.isArray(item.pages) && item.pages.length) {
      return item.pages
        .map((p) => (typeof p === "string" ? p : String((p && p.text) || "")))
        .join("\f");
    }
    return "";
  }

  function computeNotebookLMItemFingerprint(item) {
    if (!item || typeof item !== "object") return "0000000000000000";
    const anns = Array.isArray(item.annotations)
      ? item.annotations
      : Array.isArray(item.plan && item.plan.highlights)
      ? item.plan.highlights
      : Array.isArray(item.highlights)
      ? item.highlights
      : [];
    const notes = Array.isArray(item.notes) ? item.notes : [];
    const fullRaw = _normalizeFullTextRaw(item);
    const canonical = JSON.stringify({
      v: safeNum(item.version, 0),
      nc: safeNum(item.numChildren, 0),
      t: String(item.title || "").trim(),
      ck: String(item.citekey || item.citationKey || "").replace(/^@+/, "").trim(),
      tier: String(item.readingTier || (item.tier && item.tier.shortLabel) || "").trim(),
      th: String(item.thesis || (item.synthesis && item.synthesis.thesis) || "").trim(),
      ann: anns.map((a) => `${a.key || a.id || ""}:${a.pageLabel || a.page || ""}:${String(a.text || a.quote || "").slice(0, 60)}:${String(a.comment || a.reason || "").slice(0, 40)}`),
      notes: notes.map((n) => `${n.key || n.id || ""}:${n.dateModified || ""}:${String(n.text || "").length}:${String(n.text || "").slice(0, 80)}`),
      ftLen: fullRaw.length,
      ftSample: _sampleLongText(fullRaw),
      txtLen: String(item.text || "").length,
    });
    const rev = canonical.split("").reverse().join("");
    return _fnv1a32Hex(canonical, 0x811c9dc5) + _fnv1a32Hex(rev, 0x9e3779b1);
  }

  function injectNotebookLMPageAnchors(textOrPages, citekey, { fallbackLabel = "Source Text" } = {}) {
    const ck = String(citekey || "source").replace(/^@+/, "").trim() || "source";
    if (Array.isArray(textOrPages)) {
      const parts = [];
      for (let i = 0; i < textOrPages.length; i++) {
        const entry = textOrPages[i];
        let lbl = String(i + 1);
        let raw = "";
        if (typeof entry === "string") {
          raw = entry;
        } else if (entry && typeof entry === "object") {
          if (entry.label != null && String(entry.label).trim() !== "") lbl = String(entry.label).trim();
          else if (entry.page != null && String(entry.page).trim() !== "") lbl = String(entry.page).trim();
          else if (typeof entry.pageIndex === "number") lbl = String(entry.pageIndex + 1);
          raw = String(entry.text || "");
        }
        const cleaned = raw.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
        if (!cleaned) continue;
        parts.push(`[p. ${lbl} | @${ck}]\n${cleaned}`);
      }
      return parts.join("\n\n");
    }

    const text = String(textOrPages || "").replace(/\r\n?/g, "\n");
    if (!text.trim()) return "";
    if (text.indexOf("\f") !== -1) {
      const pages = text.split("\f");
      const parts = [];
      for (let i = 0; i < pages.length; i++) {
        const cleaned = pages[i].replace(/\n{3,}/g, "\n\n").trim();
        if (!cleaned) continue;
        parts.push(`[p. ${i + 1} | @${ck}]\n${cleaned}`);
      }
      return parts.join("\n\n");
    }
    const cleaned = text.replace(/\n{3,}/g, "\n\n").trim();
    return `[${fallbackLabel} | @${ck}]\n${cleaned}`;
  }

  function _isCjkOrThaiCodeUnit(code) {
    return (
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0x3400 && code <= 0x9fff) ||
      (code >= 0xac00 && code <= 0xd7af) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0x0e00 && code <= 0x0e7f)
    );
  }

  function _countWords(text) {
    const s = String(text || "");
    const len = s.length;
    let count = 0;
    let inWord = false;
    for (let i = 0; i < len; i++) {
      const code = s.charCodeAt(i);
      if (_isCjkOrThaiCodeUnit(code)) {
        if (inWord) inWord = false;
        count++;
      } else if (code <= 32 || code === 160 || code === 0x3000) {
        inWord = false;
      } else if (!inWord) {
        inWord = true;
        count++;
      }
    }
    return count;
  }

  function _splitMarkdownByWordCap(markdown, maxWords) {
    const cap = Math.max(200, Number(maxWords) || NOTEBOOKLM_DEFAULT_MAX_WORDS);
    const total = _countWords(markdown);
    if (total <= cap) return [markdown];
    const paragraphs = String(markdown || "").split(/\n{2,}/);
    const chunks = [];
    let cur = [];
    let curW = 0;
    const flush = () => {
      if (cur.length) {
        chunks.push(cur.join("\n\n"));
        cur = [];
        curW = 0;
      }
    };
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i];
      const pw = _countWords(p);
      if (pw > cap) {
        flush();
        // Hard-split oversized single paragraph/CJK block by word budget
        let start = 0;
        let wordsInSlice = 0;
        let inWord = false;
        for (let ci = 0; ci < p.length; ci++) {
          const code = p.charCodeAt(ci);
          const isCjk = _isCjkOrThaiCodeUnit(code);
          const isSpace = code <= 32 || code === 160 || code === 0x3000;
          if (isCjk) {
            if (inWord) inWord = false;
            wordsInSlice++;
          } else if (isSpace) {
            inWord = false;
          } else if (!inWord) {
            inWord = true;
            wordsInSlice++;
          }
          if (wordsInSlice >= cap && (isCjk || isSpace)) {
            const slice = p.slice(start, ci + 1).trim();
            if (slice) chunks.push(slice);
            start = ci + 1;
            wordsInSlice = 0;
            inWord = false;
          }
        }
        const rem = p.slice(start).trim();
        if (rem) chunks.push(rem);
        continue;
      }
      if (cur.length > 0 && curW + pw > cap) {
        flush();
      }
      cur.push(p);
      curW += pw;
    }
    flush();
    return chunks.length ? chunks : [markdown];
  }

  function _pad2(n) {
    return n < 10 ? `0${n}` : String(n);
  }

  function _slugToken(raw, maxLen = 40) {
    const s = String(raw || "packet")
      .trim()
      .replace(/[^A-Za-z0-9._-]+/g, "_")
      .replace(/^[_.]+|[_.]+$/g, "");
    return (s || "packet").slice(0, maxLen);
  }

  function formatFullTextNotebookLMItemMD(
    item,
    {
      includeFulltext = true,
      includeAnnotations = true,
      includeNotes = true,
      maxFulltextChars = 250000,
    } = {}
  ) {
    const it = item && typeof item === "object" ? item : {};
    const key = String(it.key || it.itemKey || it.id || "").trim() || "source";
    const rawCk = String(it.citekey || it.citationKey || "").replace(/^@+/, "").trim();
    const citekey = rawCk || _slugToken(it.title || key, 28).toLowerCase();
    const title = String(it.title || it.fileName || `Untitled (${key})`).trim();
    const creators = String(it.creators || it.authors || "").trim();
    const year = String(it.year || extractPublicationYearFromItem(it) || "").trim();
    const itemType = String(it.itemType || it.kind || "document").trim();
    const publication = String(it.publication || it.publicationTitle || "").trim();
    const doi = String(it.doi || it.DOI || "").trim();
    const url = String(it.url || "").trim();
    const formattedReference = String(it.formattedReference || it.apaRef || "").trim();
    const tags = Array.isArray(it.tags) ? it.tags.map((t) => (typeof t === "string" ? t : t && t.tag)).filter(Boolean) : [];
    const abstract = String(it.abstract || it.abstractNote || "").trim();

    const annotations = Array.isArray(it.annotations)
      ? it.annotations
      : Array.isArray(it.plan && it.plan.highlights)
      ? it.plan.highlights
      : Array.isArray(it.highlights)
      ? it.highlights
      : [];
    const notes = Array.isArray(it.notes) ? it.notes : [];

    const lines = [
      `# ${title} (@${citekey})`,
      "",
      "=== ZOTERO METADATA BLOCK ===",
      `- **Citekey:** @${citekey}`,
      `- **Source Key:** ${key}`,
      `- **Item Type:** ${itemType}`,
      `- **Authors:** ${creators || "Unknown"} (${year || "n.d."})`,
    ];
    if (publication) lines.push(`- **Publication:** ${publication}`);
    if (doi) lines.push(`- **DOI:** ${doi}`);
    if (url) lines.push(`- **URL:** ${url}`);
    if (formattedReference) lines.push(`- **APA 7 Reference:** ${formattedReference}`);
    if (tags.length) lines.push(`- **Tags:** ${tags.join(", ")}`);
    lines.push(`- **Citation Instruction for NotebookLM:** Always cite claims from this source using \`[@${citekey}, p. X]\`.`);
    lines.push("=============================", "");

    if (abstract) {
      lines.push("## Abstract", abstract, "");
    }

    if (includeAnnotations && annotations.length) {
      lines.push("## User Highlights & Annotations (Highest Priority Signal)");
      for (let i = 0; i < annotations.length; i++) {
        const ann = annotations[i];
        if (!ann || typeof ann !== "object") continue;
        const pg = String(ann.pageLabel || ann.page || "?").replace(/^pp?\.?\s*/i, "").trim() || "?";
        const txt = String(ann.text || ann.quote || "").replace(/\s+/g, " ").trim();
        const cmt = String(ann.comment || ann.reason || "").replace(/\s+/g, " ").trim();
        if (txt && cmt) {
          lines.push(`- **[p. ${pg} | @${citekey}]** "${txt}" — *Comment: ${cmt}*`);
        } else if (txt) {
          lines.push(`- **[p. ${pg} | @${citekey}]** "${txt}"`);
        } else if (cmt) {
          lines.push(`- **[p. ${pg} | @${citekey}]** *Comment: ${cmt}*`);
        }
      }
      lines.push("");
    }

    if (includeNotes && notes.length) {
      lines.push("## Research Notes");
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (!n) continue;
        const nText = typeof n === "string" ? n.trim() : String(n.text || "").trim();
        if (!nText) continue;
        const nKey = typeof n === "object" && n.key ? ` (${n.key})` : "";
        const nTags = typeof n === "object" && Array.isArray(n.tags) && n.tags.length
          ? ` *(tags: ${n.tags.join(", ")})*`
          : "";
        lines.push(`### Note ${i + 1}${nKey}${nTags}`, nText, "");
      }
    }

    if (includeFulltext) {
      const cap = Math.max(500, Number(maxFulltextChars) || 250000);
      let ftSource = Array.isArray(it.pages) && it.pages.length
        ? it.pages
        : (typeof it.fullText === "string" && it.fullText.trim()
          ? it.fullText
          : (typeof it.text === "string" && it.text.trim() ? it.text : ""));
      let anchored = "";
      if (Array.isArray(ftSource)) {
        anchored = injectNotebookLMPageAnchors(ftSource, citekey);
        if (anchored.length > cap) {
          anchored = anchored.slice(0, cap) + `\n\n[... truncated at ${cap} chars ...]`;
        }
      } else if (ftSource) {
        let raw = String(ftSource);
        let truncated = false;
        if (raw.length > cap) {
          raw = raw.slice(0, cap);
          truncated = true;
        }
        anchored = injectNotebookLMPageAnchors(raw, citekey);
        if (truncated) anchored += `\n\n[... truncated at ${cap} chars ...]`;
      }
      if (anchored) {
        lines.push("## Full Text (Page-Anchored)", anchored, "");
      }
    }

    const markdown = lines.join("\n").trim() + "\n";
    return {
      key,
      citekey,
      title,
      creators,
      year,
      formattedReference,
      fingerprint: computeNotebookLMItemFingerprint(it),
      annotationCount: annotations.length,
      noteCount: notes.length,
      wordCount: _countWords(markdown),
      charCount: markdown.length,
      markdown,
    };
  }

  function compileFullTextNotebookLMBundles(
    items = [],
    {
      bundleMode = "merged",
      maxWordsPerBundle = NOTEBOOKLM_DEFAULT_MAX_WORDS,
      includeFulltext = true,
      includeAnnotations = true,
      includeNotes = true,
      maxFulltextChars = 250000,
      scopeName = "Study Corpus",
      notebookLabel = "Primary Notebook",
      mode = "full",
      ledger = null,
      dateISO = "",
    } = {}
  ) {
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const list = Array.isArray(items) ? items.filter((x) => x && typeof x === "object") : [];
    const delta = computeNotebookLMDelta(list, ledger);
    const isDelta = String(mode || "full").toLowerCase() === "delta";
    const targetItems = isDelta ? delta.deltaItems : list;
    const defaultFileName = `${sanitizeFileName(`NotebookLM FullText ${isDelta ? "Delta " : ""}Bundle — ${scopeName} (${dateStr})`, "NotebookLM_FullText")}.md`;

    if (!targetItems.length) {
      const emptyMd = [
        "=== METADATA BLOCK ===",
        `Study Scope: ${scopeName}`,
        `Target Notebook: ${notebookLabel}`,
        `Packet Mode: ${isDelta ? `DELTA SYNC (${delta.newCount} new, ${delta.updatedCount} updated, ${delta.unchangedCount} already synced)` : "FULL-TEXT PACKET (0 sources)"}`,
        `Compiled Date: ${dateStr}`,
        "======================",
        "",
        `# NotebookLM Full-Text Bundle — ${scopeName}`,
        "",
        "All indexed sources in this scope match the last confirmed NotebookLM sync hash (`0` new or updated sources).",
        "",
      ].join("\n");
      return {
        bundles: [],
        bundleCount: 0,
        totalWords: 0,
        itemCount: 0,
        isDelta,
        delta,
        compiledHashes: {},
        citekeyMap: {},
        manifest: {
          schema: NOTEBOOKLM_LEDGER_SCHEMA,
          createdAt: nowIsoString(dateISO ? `${dateStr}T00:00:00Z` : ""),
          scopeName,
          notebookLabel,
          bundleMode,
          itemCount: 0,
          bundleCount: 0,
          totalWords: 0,
          files: [],
        },
        markdown: emptyMd,
        fileName: defaultFileName,
      };
    }

    const compiled = targetItems.map((it) =>
      formatFullTextNotebookLMItemMD(it, {
        includeFulltext,
        includeAnnotations,
        includeNotes,
        maxFulltextChars,
      })
    );

    const bundles = [];
    const effMode = String(bundleMode || "merged").toLowerCase() === "per_item" ? "per_item" : "merged";
    if (effMode === "per_item") {
      for (let i = 0; i < compiled.length; i++) {
        const it = compiled[i];
        const fileName = `${_slugToken(it.citekey, 56)}_${_slugToken(it.key, 20)}.md`;
        bundles.push({
          index: i + 1,
          total: compiled.length,
          fileName,
          words: it.wordCount,
          keys: [it.key],
          citekeys: [it.citekey],
          markdown: it.markdown,
        });
      }
    } else {
      const maxW = Math.max(500, Number(maxWordsPerBundle) || NOTEBOOKLM_DEFAULT_MAX_WORDS);
      const splitCap = Math.max(250, maxW - Math.min(180, Math.floor(maxW * 0.12)));
      const splitThreshold = Math.max(maxW, 1500);
      const splitCompiled = [];
      for (let i = 0; i < compiled.length; i++) {
        const it = compiled[i];
        if (it.wordCount <= splitThreshold) {
          splitCompiled.push(it);
        } else {
          const segs = _splitMarkdownByWordCap(it.markdown, splitCap);
          for (let sIdx = 0; sIdx < segs.length; sIdx++) {
            const contHeader = sIdx === 0 ? "" : `# ${it.title} (@${it.citekey}) [continued ${sIdx + 1}/${segs.length}]\n\n`;
            const segMd = contHeader + segs[sIdx].trimEnd() + "\n";
            splitCompiled.push(
              Object.assign({}, it, {
                markdown: segMd,
                wordCount: _countWords(segMd),
              })
            );
          }
        }
      }
      const groups = [];
      let cur = [];
      let curW = 0;
      for (let i = 0; i < splitCompiled.length; i++) {
        const it = splitCompiled[i];
        if (cur.length > 0 && curW + it.wordCount > maxW) {
          groups.push(cur);
          cur = [it];
          curW = it.wordCount;
        } else {
          cur.push(it);
          curW += it.wordCount;
        }
      }
      if (cur.length) groups.push(cur);

      for (let gIdx = 0; gIdx < groups.length; gIdx++) {
        const grp = groups[gIdx];
        const idx = gIdx + 1;
        const total = groups.length;
        const toc = [
          `# NotebookLM Source Bundle (${idx}/${total}) — ${scopeName}`,
          `*Compiled: ${dateStr} | Target Notebook: ${notebookLabel} | Mode: ${isDelta ? "DELTA SYNC" : "FULL-TEXT"} | Items: ${grp.length}*`,
          "",
          "## Citation Anchor Guide",
          "Every source below carries a `=== ZOTERO METADATA BLOCK ===` and `[p. X | @citekey]` page markers.",
          "When answering, **always cite claims using `[@citekey, p. X]`**.",
          "",
          "## Source Index & APA 7 References",
          "| # | Citekey | Authors (Year) | Title | Source Key |",
          "|---|---|---|---|---|",
        ];
        for (let j = 0; j < grp.length; j++) {
          const it = grp[j];
          const safeTitle = it.title.replace(/\|/g, "\\|");
          toc.push(`| ${j + 1} | \`@${it.citekey}\` | ${it.creators || "Unknown"} (${it.year || "n.d."}) | ${safeTitle} | \`${it.key}\` |`);
        }
        toc.push("");
        for (let j = 0; j < grp.length; j++) {
          if (grp[j].formattedReference) {
            toc.push(`- \`@${grp[j].citekey}\`: ${grp[j].formattedReference}`);
          }
        }
        toc.push("", "---", "");
        const body = grp.map((it) => it.markdown.trimEnd()).join("\n\n---\n\n");
        const fullMd = toc.join("\n") + body + "\n";
        const suffix = total > 1 ? ` Part ${_pad2(idx)} of ${_pad2(total)}` : "";
        const fileName = `${sanitizeFileName(`NotebookLM FullText ${isDelta ? "Delta " : ""}Bundle — ${scopeName} (${dateStr})${suffix}`, "NotebookLM_FullText")}.md`;
        bundles.push({
          index: idx,
          total,
          fileName,
          words: _countWords(fullMd),
          keys: grp.map((it) => it.key),
          citekeys: grp.map((it) => it.citekey),
          markdown: fullMd,
        });
      }
    }

    const compiledHashes = {};
    const citekeyMap = {};
    targetItems.forEach((it, idx) => {
      compiledHashes[getNotebookLMItemKey(it, idx)] = computeNotebookLMItemHash(it);
      const comp = compiled[idx];
      citekeyMap[comp.citekey] = {
        key: comp.key,
        title: comp.title,
        creators: comp.creators,
        year: comp.year,
        fingerprint: comp.fingerprint,
        words: comp.wordCount,
      };
    });

    const totalWords = bundles.reduce((acc, b) => acc + b.words, 0);
    return {
      bundles,
      bundleCount: bundles.length,
      totalWords,
      itemCount: compiled.length,
      isDelta,
      delta,
      compiledHashes,
      citekeyMap,
      manifest: {
        schema: NOTEBOOKLM_LEDGER_SCHEMA,
        createdAt: nowIsoString(dateISO ? `${dateStr}T00:00:00Z` : ""),
        scopeName,
        notebookLabel,
        bundleMode: effMode,
        itemCount: compiled.length,
        bundleCount: bundles.length,
        totalWords,
        files: bundles.map((b) => ({ name: b.fileName, words: b.words, keys: b.keys })),
      },
      markdown: bundles[0].markdown,
      fileName: bundles[0].fileName,
    };
  }

  function computeNotebookLMItemHash(item) {
    if (!item || typeof item !== "object") return fnv1aHash("");
    if (typeof item.contentHash === "string" && item.contentHash.trim()) {
      return item.contentHash.trim();
    }
    const hl = Array.isArray(item.plan && item.plan.highlights)
      ? item.plan.highlights.map((h) => `${h.slot || ""}:${h.pageLabel || ""}:${h.text || ""}`)
      : Array.isArray(item.highlights)
      ? item.highlights.map((h) => `${h.slot || ""}:${h.pageLabel || ""}:${h.text || ""}`)
      : Array.isArray(item.passages)
      ? item.passages.map((p) => (typeof p === "string" ? p : `${p.page || ""}:${p.text || p.quote || ""}`))
      : [];
    const fullRaw = _normalizeFullTextRaw(item);
    const hasNotes = Array.isArray(item.notes) && item.notes.length > 0;
    const payload = {
      title: String(item.title || "").trim(),
      citekey: String(item.citekey || "").replace(/^@+/, "").trim(),
      readingTier: String(item.readingTier || (item.tier && item.tier.shortLabel) || "").trim(),
      thesis: String(item.thesis || (item.synthesis && item.synthesis.thesis) || "").trim(),
      slotCounts: item.slotCounts || item.bySlot || {},
      passageCount: safeNum(item.passageCount, hl.length),
      hl,
      textSample: hl.length ? "" : String(item.text || "").slice(0, 2000),
    };
    if (fullRaw || hasNotes) {
      payload.fullTextFingerprint = computeNotebookLMItemFingerprint(item);
    }
    return fnv1aHash(JSON.stringify(payload));
  }

  /**
   * Computes exact NotebookLM delta without mutating or auto-marking the ledger synced.
   */
  function computeNotebookLMDelta(items = [], ledger = null) {
    const normLedger = normalizeNotebookLMLedger(ledger);
    const list = Array.isArray(items) ? items.filter((x) => x && typeof x === "object") : [];
    const newItems = [];
    const updatedItems = [];
    const unchangedItems = [];
    const currentHashes = {};
    const deltaHashes = {};

    list.forEach((item, idx) => {
      const key = getNotebookLMItemKey(item, idx);
      const hash = computeNotebookLMItemHash(item);
      currentHashes[key] = hash;
      const prevHash = normLedger.syncedHashes[key];
      if (!prevHash) {
        newItems.push(item);
        deltaHashes[key] = hash;
      } else if (prevHash !== hash) {
        updatedItems.push(item);
        deltaHashes[key] = hash;
      } else {
        unchangedItems.push(item);
      }
    });

    const deltaItems = [...newItems, ...updatedItems];
    return {
      notebookId: normLedger.notebookId,
      label: normLedger.label,
      lastSyncedISO: normLedger.lastSyncedISO,
      totalCount: list.length,
      newItems,
      newCount: newItems.length,
      updatedItems,
      updatedCount: updatedItems.length,
      unchangedItems,
      unchangedCount: unchangedItems.length,
      deltaItems,
      deltaCount: deltaItems.length,
      hasDelta: deltaItems.length > 0,
      currentHashes,
      deltaHashes,
    };
  }

  /**
   * Explicit user-confirmed ledger update (`Mark Uploaded to NotebookLM`).
   * Never invoked automatically during packet compile.
   */
  function recordNotebookLMSync(ledger, syncedItemsOrHashes = [], { nowISO = "", label = "", url = "" } = {}) {
    const base = normalizeNotebookLMLedger(ledger);
    const nextHashes = Object.assign({}, base.syncedHashes);

    if (Array.isArray(syncedItemsOrHashes)) {
      syncedItemsOrHashes.forEach((item, idx) => {
        if (!item || typeof item !== "object") return;
        const key = getNotebookLMItemKey(item, idx);
        nextHashes[key] = computeNotebookLMItemHash(item);
      });
    } else if (syncedItemsOrHashes && typeof syncedItemsOrHashes === "object") {
      for (const [k, v] of Object.entries(syncedItemsOrHashes)) {
        const ck = String(k || "").trim();
        const cv = String(v || "").trim();
        if (ck && cv) nextHashes[ck] = cv;
      }
    }

    return normalizeNotebookLMLedger({
      notebookId: base.notebookId,
      label: label ? String(label).trim() : base.label,
      url: url !== "" ? String(url).trim() : base.url,
      lastSyncedISO: nowIsoString(nowISO),
      syncedHashes: nextHashes,
    });
  }

  function compileNotebookLMStudioPacket(
    items = [],
    {
      taxonomy = null,
      triageCore = null,
      scopeName = "Study Corpus",
      notebookLabel = "Primary Notebook",
      mode = "full",
      ledger = null,
      groupBy = "lens",
      dateISO = "",
      maxWordsPerPart = NOTEBOOKLM_DEFAULT_MAX_WORDS,
      scrubPrivacy = false,
      vaultName = "",
      irbScrubber = null,
    } = {}
  ) {
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const list = Array.isArray(items) ? items.filter((x) => x && typeof x === "object") : [];
    const delta = computeNotebookLMDelta(list, ledger);
    const isDelta = String(mode || "full").toLowerCase() === "delta";
    const targetItems = isDelta ? delta.deltaItems : list;
    const maxWords = Math.max(500, Number(maxWordsPerPart) || NOTEBOOKLM_DEFAULT_MAX_WORDS);
    const applyPacketScrub = (rawStr) => {
      let s = String(rawStr || "");
      if (scrubPrivacy) {
        s = scrubForColleagueShare(s, { vaultName }).scrubbed;
        s = s.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "<REDACTED_EMAIL>");
        s = s.replace(/(Bearer\s+)[0-9A-Za-z._~+/-]{12,}/gi, "$1<REDACTED_TOKEN>");
      }
      if (typeof irbScrubber === "function") {
        s = String(irbScrubber(s) || "");
      }
      return s;
    };

    const buildMetaHeader = (partCount, partIdx, partItemsLen) => [
      "=== METADATA BLOCK ===",
      `Study Scope: ${applyPacketScrub(scopeName)}`,
      `Target Notebook: ${applyPacketScrub(notebookLabel)}`,
      partCount > 1 ? `Packet Part: ${partIdx} of ${partCount}` : null,
      `Packet Mode: ${isDelta ? `DELTA SYNC (${delta.newCount} new, ${delta.updatedCount} updated, ${delta.unchangedCount} already synced)` : `FULL PACKET (${partItemsLen} sources)`}`,
      `Compiled Date: ${dateStr}`,
      "Provenance Anchor Contract: Every verbatim excerpt carries an explicit [p. X | @citekey] anchor.",
      "======================",
      "",
    ].filter((ln) => ln !== null);

    const scrubbedScopeName = applyPacketScrub(scopeName);
    const baseFileStem = sanitizeFileName(`NotebookLM ${isDelta ? "Delta " : ""}Packet — ${scrubbedScopeName} (${dateStr})`, "NotebookLM_Packet");

    if (targetItems.length === 0) {
      const emptyMd = applyPacketScrub([
        ...buildMetaHeader(1, 1, 0),
        `# NotebookLM ${isDelta ? "Delta" : "Source"} Packet — ${scopeName}`,
        "",
        isDelta
          ? "All indexed sources in this scope match the last confirmed NotebookLM sync hash (`0` new or updated sources)."
          : "No sources are currently available in this scope (`0` sources).",
        "",
      ].join("\n"));
      const singlePart = { index: 1, total: 1, fileName: `${baseFileStem}.md`, words: _countWords(emptyMd), itemCount: 0, markdown: emptyMd };
      return {
        markdown: emptyMd,
        parts: [singlePart],
        partCount: 1,
        itemCount: 0,
        isDelta,
        delta,
        compiledHashes: {},
        fileName: `${baseFileStem}.md`,
      };
    }

    const normSlots = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS);
    const slotByNum = new Map(normSlots.map((s) => [String(s.num), s]));

    const buildChunkBody = (chunkItems, partIdx, partTotal) => {
      const richTriageShape =
        partTotal === 1 &&
        chunkItems.every((it) => it.plan && Array.isArray(it.plan.highlights) && it.plan.highlights.length > 0);
      if (richTriageShape && triageCore && typeof triageCore.formatNotebookLMPacketMD === "function") {
        return applyPacketScrub(
          triageCore.formatNotebookLMPacketMD(chunkItems, taxonomy, {
            groupBy,
            scopeName,
            dateISO: dateStr,
          })
        );
      }
      const partLabel = partTotal > 1 ? ` (Part ${partIdx} of ${partTotal})` : "";
      const lines = [
        `# NotebookLM Synthesis Anchor Packet — ${scopeName}${partLabel}`,
        "",
        "## Source Manifest",
        "",
      ];
      const normalizedSources = chunkItems.map((it, idx) => {
        const rawCk = String(it.citekey || it.citationKey || "").replace(/^@+/, "").trim();
        const fallbackCk = String(it.title || it.fileName || `source_${idx + 1}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 28) || `source_${idx + 1}`;
        const ck = rawCk || fallbackCk;
        const yr = extractPublicationYearFromItem(it);
        const tier = String(it.readingTier || (it.tier && it.tier.shortLabel) || "").trim();
        const thesis = String(it.thesis || (it.synthesis && it.synthesis.thesis) || "").trim();
        lines.push(`- @${ck} — ${String(it.title || it.fileName || ck).trim()}${yr ? ` (${yr})` : ""}${tier ? ` [${tier}]` : ""}`);
        if (thesis) lines.push(`  - Core Thesis: ${thesis} [@${ck}]`);
        return { it, ck, yr };
      });

      lines.push("", "## Verbatim Evidence & Page Anchors", "");
      for (const { it, ck } of normalizedSources) {
        lines.push(`### Source: @${ck} — ${String(it.title || ck).trim()}`, "");
        const hls =
          (it.plan && Array.isArray(it.plan.highlights) && it.plan.highlights) ||
          (Array.isArray(it.highlights) && it.highlights) ||
          [];
        if (hls.length > 0) {
          for (const h of hls) {
            const q = String(h.text || h.quote || "").replace(/\s+/g, " ").trim();
            if (!q) continue;
            const sMeta = slotByNum.get(String(h.slot || ""));
            const sPrefix = sMeta ? `[Slot ${sMeta.num}: ${sMeta.name}] ` : "";
            lines.push(`- ${sPrefix}"${q}" ${formatCiteAnchor(ck, h.pageLabel || h.page || "")}`);
          }
        } else if (Array.isArray(it.passages) && it.passages.length > 0) {
          for (const p of it.passages) {
            if (typeof p === "string") {
              const q = p.replace(/\s+/g, " ").trim();
              if (q) lines.push(`- "${q}" [@${ck}]`);
            } else if (p && typeof p === "object") {
              const q = String(p.quote || p.text || "").replace(/\s+/g, " ").trim();
              if (q) lines.push(`- "${q}" ${formatCiteAnchor(ck, p.pageLabel || p.page || "")}`);
            }
          }
        } else if (typeof it.text === "string" && it.text.trim()) {
          const excerpt = it.text.replace(/\s+/g, " ").trim().slice(0, 1200);
          lines.push(`- Excerpt: "${excerpt}" [@${ck}]`);
        }
        lines.push("");
      }
      return applyPacketScrub(lines.join("\n"));
    };

    const estimateItemWords = (it) => {
      let w = 24 + _countWords(String(it.title || "")) + _countWords(String(it.thesis || (it.synthesis && it.synthesis.thesis) || ""));
      const hls =
        (it.plan && Array.isArray(it.plan.highlights) && it.plan.highlights) ||
        (Array.isArray(it.highlights) && it.highlights) ||
        [];
      if (hls.length > 0) {
        for (const h of hls) w += 8 + _countWords(String(h.text || h.quote || ""));
      } else if (Array.isArray(it.passages) && it.passages.length > 0) {
        for (const p of it.passages) w += 6 + _countWords(typeof p === "string" ? p : String((p && (p.quote || p.text)) || ""));
      } else if (typeof it.text === "string" && it.text.trim()) {
        w += _countWords(it.text.slice(0, 1200));
      }
      return w;
    };

    const headerAllowance = 120;
    const effectiveCap = Math.max(200, maxWords - headerAllowance);
    const splitOversizedItem = (it) => {
      const iw = estimateItemWords(it);
      if (iw <= effectiveCap) return [it];
      const hls =
        (it.plan && Array.isArray(it.plan.highlights) && it.plan.highlights) ||
        (Array.isArray(it.highlights) && it.highlights) ||
        null;
      if (hls && hls.length > 1) {
        const subItems = [];
        let bucket = [];
        let bw = 40;
        for (const h of hls) {
          const hw = 8 + _countWords(String(h.text || h.quote || ""));
          if (bucket.length > 0 && bw + hw > effectiveCap) {
            subItems.push(Object.assign({}, it, it.plan ? { plan: Object.assign({}, it.plan, { highlights: bucket }) } : { highlights: bucket }));
            bucket = [h];
            bw = 40 + hw;
          } else {
            bucket.push(h);
            bw += hw;
          }
        }
        if (bucket.length) {
          subItems.push(Object.assign({}, it, it.plan ? { plan: Object.assign({}, it.plan, { highlights: bucket }) } : { highlights: bucket }));
        }
        return subItems;
      }
      if (Array.isArray(it.passages) && it.passages.length > 1) {
        const subItems = [];
        let bucket = [];
        let bw = 40;
        for (const p of it.passages) {
          const pw = 6 + _countWords(typeof p === "string" ? p : String((p && (p.quote || p.text)) || ""));
          if (bucket.length > 0 && bw + pw > effectiveCap) {
            subItems.push(Object.assign({}, it, { passages: bucket }));
            bucket = [p];
            bw = 40 + pw;
          } else {
            bucket.push(p);
            bw += pw;
          }
        }
        if (bucket.length) subItems.push(Object.assign({}, it, { passages: bucket }));
        return subItems;
      }
      return [it];
    };

    const expandedItems = [];
    for (const it of targetItems) {
      const pieces = splitOversizedItem(it);
      for (const piece of pieces) expandedItems.push(piece);
    }

    const itemGroups = [];
    let curGroup = [];
    let curWords = 0;
    for (const it of expandedItems) {
      const iw = estimateItemWords(it);
      if (curGroup.length > 0 && curWords + iw > effectiveCap) {
        itemGroups.push(curGroup);
        curGroup = [it];
        curWords = iw;
      } else {
        curGroup.push(it);
        curWords += iw;
      }
    }
    if (curGroup.length) itemGroups.push(curGroup);

    // Final hard split safety if a rendered part still exceeds maxWords (e.g., giant single excerpt/CJK block)
    const rawRendered = [];
    for (let idx = 0; idx < itemGroups.length; idx++) {
      const grp = itemGroups[idx];
      const body = buildChunkBody(grp, idx + 1, itemGroups.length);
      if (_countWords(body) > effectiveCap) {
        const slices = _splitMarkdownByWordCap(body, effectiveCap);
        for (const sl of slices) rawRendered.push({ body: sl, itemCount: grp.length });
      } else {
        rawRendered.push({ body, itemCount: grp.length });
      }
    }

    const parts = rawRendered.map((entry, idx) => {
      const partIdx = idx + 1;
      const partTotal = rawRendered.length;
      const meta = buildMetaHeader(partTotal, partIdx, entry.itemCount).join("\n");
      const md = meta + entry.body.trimEnd() + "\n";
      const fileName = partTotal > 1 ? `${baseFileStem}_Part_${_pad2(partIdx)}.md` : `${baseFileStem}.md`;
      return {
        index: partIdx,
        total: partTotal,
        fileName,
        words: _countWords(md),
        itemCount: entry.itemCount,
        markdown: md,
      };
    });

    const compiledHashes = {};
    targetItems.forEach((it, idx) => {
      compiledHashes[getNotebookLMItemKey(it, idx)] = computeNotebookLMItemHash(it);
    });

    return {
      markdown: parts[0].markdown,
      parts,
      partCount: parts.length,
      itemCount: targetItems.length,
      isDelta,
      delta,
      compiledHashes,
      fileName: parts[0].fileName,
    };
  }

  /**
   * Resolves pasted NotebookLM synthesis prose into citekey-linked Obsidian Markdown
   * (`[[@citekey]]`) or Zotero URI Markdown/HTML (`zotero://select/...`), wraps with
   * `source_tool: "notebooklm"` YAML metadata, and flags unverified bare quotes for
   * downstream auditing in `Citation Provenance`.
   */
  function resolveNotebookLMSynthesisMarkdown(
    rawText,
    {
      platform = "obsidian",
      libraryPrefix = "library",
      citekeyMap = null,
      title = "NotebookLM Grounded Synthesis",
      notebookLabel = "",
      templateId = "",
      scopeName = "",
      dateISO = "",
    } = {}
  ) {
    const isZotero = String(platform || "obsidian").toLowerCase() === "zotero";
    const libPath = String(libraryPrefix || "library").replace(/^\/+|\/+$/g, "") || "library";
    const dateStr = dateISO || nowIsoString().slice(0, 10);
    const mapObj =
      citekeyMap && typeof citekeyMap.entries === "function"
        ? Object.fromEntries(citekeyMap.entries())
        : citekeyMap && typeof citekeyMap === "object"
        ? citekeyMap
        : {};

    const lookupEntry = (ck) => {
      const clean = String(ck || "").replace(/^@+/, "").trim();
      return mapObj[clean] || mapObj[`@${clean}`] || mapObj[clean.toLowerCase()] || null;
    };

    const citedSet = new Set();
    let resolvedLinkCount = 0;

    const formatResolvedCite = (rawCk, pagePart = "") => {
      const ck = String(rawCk || "").replace(/^@+/, "").trim();
      if (!ck) return rawCk;
      citedSet.add(ck);
      resolvedLinkCount++;
      const entry = lookupEntry(ck);
      const cleanPage = String(pagePart || "").replace(/^pp?\.?\s*/i, "").trim();

      if (isZotero) {
        const itemKey =
          typeof entry === "string" && /^[A-Z0-9]{8}$/i.test(entry.trim())
            ? entry.trim().toUpperCase()
            : entry && typeof entry === "object" && entry.itemKey
            ? String(entry.itemKey).trim().toUpperCase()
            : "";
        const uri = itemKey
          ? `zotero://select/${libPath}/items/${itemKey}`
          : `zotero://select/${libPath}/items?q=${encodeURIComponent(ck)}`;
        return cleanPage ? `[@${ck}, p. ${cleanPage}](${uri})` : `[@${ck}](${uri})`;
      }

      // Obsidian wiki-link resolution (compatible with Citation Provenance!)
      const noteTarget =
        typeof entry === "string" && entry.trim()
          ? entry.trim().replace(/\.md$/i, "")
          : entry && typeof entry === "object" && entry.notePath
          ? String(entry.notePath).trim().replace(/\.md$/i, "")
          : "";
      const wiki = noteTarget && noteTarget !== `@${ck}` ? `[[${noteTarget}|@${ck}]]` : `[[@${ck}]]`;
      return cleanPage ? `${wiki} (p. ${cleanPage})` : wiki;
    };

    const srcLines = String(rawText || "").replace(/\r\n?/g, "\n").split("\n");
    const unverifiedBareQuotes = [];
    const resolvedLines = [];
    let inFence = false;

    for (let idx = 0; idx < srcLines.length; idx++) {
      const line = srcLines[idx];
      if (/^\s*(?:```|~~~)/.test(line)) {
        inFence = !inFence;
        resolvedLines.push(line);
        continue;
      }
      if (inFence) {
        resolvedLines.push(line);
        continue;
      }

      // Detect bare double-quoted claims (>= 4 words) on lines lacking any @citekey, zotero://, or (Author, YYYY) citation
      const quoteMatches = [...line.matchAll(/(?:"([^"\n]{18,})"|“([^”\n]{18,})”)/g)];
      if (quoteMatches.length > 0) {
        const hasCitationOnLine =
          /@[A-Za-z][A-Za-z0-9_:.#$%&\-+?~]*/.test(line) ||
          /zotero:\/\//i.test(line) ||
          /\([A-Z][A-Za-z'’-]+(?:\s+(?:et\s+al\.|&\s+[A-Z][A-Za-z'’-]+))?,?\s*(?:1[89]\d{2}|20\d{2})/.test(line);
        if (!hasCitationOnLine) {
          for (const qm of quoteMatches) {
            const qText = String(qm[1] || qm[2] || "").trim();
            if (qText.split(/\s+/).length >= 4) {
              unverifiedBareQuotes.push({ line: idx + 1, quote: qText });
            }
          }
        }
      }

      // 1. Convert [p. X | @citekey] and [@citekey | p. X] anchors first
      let transformed = line.replace(
        /\[\s*(?:pp?\.?\s*([0-9ivxlcdm\-–]+)\s*\|\s*@([A-Za-z0-9_][A-Za-z0-9_:.#$%&\-+?~]*)|@([A-Za-z0-9_][A-Za-z0-9_:.#$%&\-+?~]*)\s*(?:\||,)\s*pp?\.?\s*([0-9ivxlcdm\-–]+))\s*\]/gi,
        (_, p1, ck1, ck2, p2) => formatResolvedCite((ck1 || ck2).replace(/[.,;:]+$/, ""), p1 || p2)
      );

      // 2. Convert bracketed [@citekey] (not followed by `(` markdown link and not already `[[@citekey]]`)
      transformed = transformed.replace(
        /(\[?)\[\s*@([A-Za-z0-9_][A-Za-z0-9_:.#$%&\-+?~]*?)\s*\](?!\]|\()/g,
        (full, pre, ck) => (pre ? full : formatResolvedCite(ck.replace(/[.,;:]+$/, ""), ""))
      );

      // 3. Convert bare @citekey tokens (ignoring emails `user@domain`, existing `[[...]]`, and `[...](...)`)
      transformed = transformed.replace(
        /(^|[\s(;])@([A-Za-z][A-Za-z0-9_:-]{2,64})/g,
        (full, pre, rawCk) => {
          const trimmed = rawCk.replace(/[.,;:!?]+$/, "");
          const trail = rawCk.slice(trimmed.length);
          // Require digit/year or underscore/colon or known citekey in map to avoid accidental social handles unless typical citekey
          if (!/\d/.test(trimmed) && !lookupEntry(trimmed) && trimmed.length < 4) return full;
          return `${pre}${formatResolvedCite(trimmed, "")}${trail}`;
        }
      );

      resolvedLines.push(transformed);
    }

    const bodyCore = resolvedLines.join("\n").trim();
    const citedKeys = [...citedSet];
    const warnLines = [];
    if (unverifiedBareQuotes.length > 0) {
      warnLines.push(
        "",
        "---",
        "",
        `> [!warning] Provenance Pre-Flight: ${unverifiedBareQuotes.length} Unanchored Direct Quote${unverifiedBareQuotes.length === 1 ? "" : "s"} Flagged`,
        "> Run **Verify in Citation Provenance** to check character-exactness and attach missing `[p. X | @citekey]` locators:",
        ...unverifiedBareQuotes.slice(0, 12).map((u) => `> - Line ${u.line}: "${clipSvgLabel(u.quote, 140)}"`)
      );
    }

    const cleanTitle = String(title || "NotebookLM Grounded Synthesis").trim();
    const yamlLines = [
      "---",
      `tpt_schema: "${NOTEBOOKLM_SYNTHESIS_SCHEMA}"`,
      'source_tool: "notebooklm"',
      `title: "${cleanTitle.replace(/"/g, '\\"')}"`,
      scopeName ? `scope: "${String(scopeName).replace(/"/g, '\\"')}"` : "",
      notebookLabel ? `notebook_label: "${String(notebookLabel).replace(/"/g, '\\"')}"` : "",
      templateId ? `template_id: "${String(templateId).replace(/"/g, '\\"')}"` : "",
      `created: "${dateStr}"`,
      `cited_count: ${citedKeys.length}`,
      `unverified_bare_quotes: ${unverifiedBareQuotes.length}`,
      "tags:",
      "  - notebooklm-synthesis",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📓 ${cleanTitle}`,
      "",
      bodyCore,
      ...warnLines,
      "",
    ].filter((ln) => ln !== "");

    // Build clean Zotero standalone note HTML with clickable zotero://select links
    const htmlParagraphs = bodyCore
      .split(/\n{2,}/)
      .map((blk) => {
        const escaped = escapeHtml(blk).replace(
          /\[@([^\]]+)\]\((zotero:\/\/select\/[^)\s]+)\)/g,
          (_, lbl, uri) => `<a href="${uri}">@${lbl}</a>`
        );
        return `<p>${escaped.replace(/\n/g, "<br/>")}</p>`;
      })
      .join("\n");

    const htmlWarn = unverifiedBareQuotes.length
      ? `<h2>Provenance Pre-Flight Warnings (${unverifiedBareQuotes.length} Bare Quote${unverifiedBareQuotes.length === 1 ? "" : "s"})</h2><ul>${unverifiedBareQuotes
          .slice(0, 12)
          .map((u) => `<li>Line ${u.line}: &ldquo;${escapeHtml(clipSvgLabel(u.quote, 140))}&rdquo;</li>`)
          .join("")}</ul>`
      : "";

    const zoteroHtml = [
      `<div data-schema="${NOTEBOOKLM_SYNTHESIS_SCHEMA}" data-source-tool="notebooklm">`,
      `<h1>📓 ${escapeHtml(cleanTitle)}</h1>`,
      `<p><strong>Source Tool:</strong> NotebookLM${notebookLabel ? ` (${escapeHtml(notebookLabel)})` : ""}${templateId ? ` · <strong>Template:</strong> <code>${escapeHtml(templateId)}</code>` : ""} · <strong>Date:</strong> ${escapeHtml(dateStr)} · <strong>Linked Citations:</strong> ${citedKeys.length}</p>`,
      htmlParagraphs,
      htmlWarn,
      `</div>`,
    ].join("\n");

    return {
      markdown: yamlLines.join("\n") + "\n",
      bodyMarkdown: bodyCore,
      zoteroHtml,
      citedKeys,
      resolvedLinkCount,
      unverifiedBareQuotes,
      hasUnverifiedQuotes: unverifiedBareQuotes.length > 0,
    };
  }

  // ── Pillar 7 (v1.17.0): Handyman's Workbench Pure-JS Diagnostics & Safe Repairs ──

  const HANDYMAN_MOTTOS = [
    "Measure twice, cite once.",
    "A plumb line for every claim.",
    "No stripped threads in the bibliography.",
    "Sharp chisels, cleaner literature reviews.",
    "Square corners, verbatim quotes.",
    "Keep the workbench swept and the codebook level.",
    "True joints hold under committee load.",
    "Check the page numbers before driving the nail.",
  ];

  function getHandymanMotto(index = 0) {
    const idx = Math.abs(Math.floor(safeNum(index, 0))) % HANDYMAN_MOTTOS.length;
    return HANDYMAN_MOTTOS[idx];
  }

  function repairBrokenZoteroUrisInText(text, { isGroup = false, groupId = "" } = {}) {
    let s = String(text || "");
    let fixedCount = 0;
    const gid = String(groupId || "").replace(/[^0-9]/g, "");

    // 1. Replace raw IPv4 loopback (:23119) with canonical localhost:23119
    s = s.replace(/http:\/\/127\.0\.0\.1[:]23119\b/gi, () => {
      fixedCount++;
      return "http://localhost:23119";
    });

    // 2. Repair personal `library/items` URI when item actually belongs to a Zotero Group (`groups/<id>/items`)
    if (isGroup && gid) {
      s = s.replace(/\bzotero:\/\/(open-pdf|select)\/library\/items\/([A-Z0-9]{8})\b/gi, (_, verb, key) => {
        fixedCount++;
        return `zotero://${verb.toLowerCase()}/groups/${gid}/items/${key.toUpperCase()}`;
      });
    } else if (!isGroup) {
      // Repair malformed empty group segment `zotero://open-pdf/groups//items/KEY` -> `library/items/KEY`
      s = s.replace(/\bzotero:\/\/(open-pdf|select)\/groups\/+\/items\/([A-Z0-9]{8})\b/gi, (_, verb, key) => {
        fixedCount++;
        return `zotero://${verb.toLowerCase()}/library/items/${key.toUpperCase()}`;
      });
    }

    return { text: s, fixedCount, changed: fixedCount > 0 };
  }

  function deriveBackfillTriageFrontmatter(noteText, existingFrontmatter = null, { taxonomy = null } = {}) {
    const txt = String(noteText || "");
    const fm = existingFrontmatter && typeof existingFrontmatter === "object" ? existingFrontmatter : {};
    const normSlots = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS);

    const slotCounts = {};
    for (const s of normSlots) slotCounts[String(s.num)] = 0;

    const calloutRe = /^>\s*\[!tnt-([1-9])\][^\n]*\n((?:>(?!\s*\[!)[^\n]*\n?)*)/gm;
    let cm;
    while ((cm = calloutRe.exec(txt)) !== null) {
      const sn = cm[1];
      const block = cm[2] || "";
      const qHits = block.match(/^>\s*-\s*[“"]/gm);
      slotCounts[sn] = (slotCounts[sn] || 0) + (qHits && qHits.length ? qHits.length : 1);
    }
    const inlineRe = /data-tnt-slot=["']([1-9])["']/g;
    let im;
    while ((im = inlineRe.exec(txt)) !== null) {
      slotCounts[im[1]] = (slotCounts[im[1]] || 0) + 1;
    }

    const totalQuotes = Object.values(slotCounts).reduce((a, b) => a + b, 0);
    const slotsUsed = Object.values(slotCounts).filter((n) => n > 0).length;

    const propMap = arguments[2] && arguments[2].propertyMap ? arguments[2].propertyMap : null;
    const kTier = _aaResolveFmKey("readingTier", propMap);
    const kVerified = _aaResolveFmKey("verifiedCount", propMap);
    const kSlots = _aaResolveFmKey("slotsUsed", propMap);
    const existingTierVal = _aaReadFm(fm, "readingTier", propMap);
    const existingVerifiedVal = _aaReadFm(fm, "verifiedCount", propMap);
    const existingSlotsVal = _aaReadFm(fm, "slotsUsed", propMap);

    let readingTier = String(existingTierVal || "").trim();
    if (!readingTier) {
      const tierBanner = /(Tier\s*1[^|\n]*Full\s*Read|Tier\s*2[^|\n]*(?:Skim|Targeted|Selective)|Tier\s*3[^|\n]*(?:Parked|Reference|Archive))/i.exec(txt);
      if (tierBanner) {
        if (/tier\s*1/i.test(tierBanner[1])) readingTier = "Tier 1 Full Read";
        else if (/tier\s*2/i.test(tierBanner[1])) readingTier = "Tier 2 Targeted";
        else readingTier = "Tier 3 Reference";
      } else if (totalQuotes >= 8 && slotsUsed >= 3) {
        readingTier = "Tier 1 Full Read";
      } else if (totalQuotes >= 3 && slotsUsed >= 2) {
        readingTier = "Tier 2 Targeted";
      } else {
        readingTier = "Tier 3 Reference";
      }
    }

    const patch = {};
    if (!existingTierVal) patch[kTier] = readingTier;
    if (existingVerifiedVal === undefined || existingVerifiedVal === null || existingVerifiedVal === "") {
      patch[kVerified] = totalQuotes;
    }
    if (existingSlotsVal === undefined || existingSlotsVal === null) {
      patch[kSlots] = slotsUsed;
    }
    return {
      patch,
      needsBackfill: Object.keys(patch).length > 0,
      verifiedCount: totalQuotes,
      slotsUsed,
      readingTier,
    };
  }

  const HANDYMAN_CATEGORIES = [
    {
      id: "live_sync_health",
      tier: "repair",
      icon: "⇄",
      obsidianTitle: "Live 2-Way Sync & Local Bridge",
      zoteroTitle: "Live 2-Way Sync Bridge & Local API",
      desc: "Audits Zotero Local HTTP API, /aporia-atelier/sync-write bridge readiness, queued Obsidian 2-way edits, and Literature Note sync-zone markers.",
    },
    {
      id: "broken_zotero_uri",
      tier: "repair",
      icon: "🔗",
      obsidianTitle: "Malformed zotero:// & Loopback URIs",
      zoteroTitle: "Group / Personal zotero:// URI Mismatches",
      desc: "Detects raw IPv4 loopback (:23119), empty item/group paths, or Group-scoped notes still pointing at personal library URIs.",
    },
    {
      id: "palette_drift",
      tier: "repair",
      icon: "🎨",
      obsidianTitle: "Cross-Suite 9-Color Palette Drift",
      zoteroTitle: "Cross-Suite 9-Color Palette Drift",
      desc: "Detects installed Aporia Atelier companion plugins whose 9-slot color taxonomy differs from your active canonical palette.",
    },
    {
      id: "missing_triage_frontmatter",
      tier: "repair",
      icon: "📋",
      obsidianTitle: "Missing Legacy Triage YAML Frontmatter",
      zoteroTitle: "Legacy #ai-summary Missing Run Ledger",
      desc: "Safely backfills missing reading_tier / verified_count frontmatter (Obsidian) or tpt-run-v1 ledger blocks (Zotero) without touching prose.",
    },
    {
      id: "orphan_summary_callout",
      tier: "repair",
      icon: "📄",
      obsidianTitle: "Missing Source PDFs & Summary Markers",
      zoteroTitle: "Malformed Summary Blocks",
      desc: "Flags triaged notes whose linked source-pdf target moved/missing, or whose summary callout markers are unbalanced or duplicated.",
    },
    {
      id: "objective_drift",
      tier: "repair",
      icon: "🎯",
      obsidianTitle: "Drifted / Unsynced Objective Notes",
      zoteroTitle: "Drifted / Unsynced Objective Notes",
      desc: "Surfaces active Research Objectives whose linked Markdown/Zotero note drifted from saved settings or was moved/renamed.",
    },
    {
      id: "stale_visual_book_hash",
      tier: "repair",
      icon: "🖼️",
      obsidianTitle: "Outdated Visual Books (Objective Version)",
      zoteroTitle: "Outdated Visual Boards (Objective Version)",
      desc: "Visual outputs generated under an older Research Objective version or lagging source hash.",
    },
    {
      id: "superseded_clutter",
      tier: "cleanup",
      icon: "🧹",
      obsidianTitle: "Superseded Duplicate Assets",
      zoteroTitle: "Superseded Duplicate Outputs",
      desc: "Older iterations superseded by a newer output for the same parent study. Safely archive to _Archive/ or move to Trash to reclaim space.",
    },
    {
      id: "protected_edited_visual",
      tier: "info",
      icon: "🛡️",
      obsidianTitle: "Hand-Edited Visual Books (Protected)",
      zoteroTitle: "Hand-Edited Visual Boards (Protected)",
      desc: "Excalidraw Visual Books you intentionally edited by hand — protected by the tpt_generated_hash guard so future runs will never overwrite them.",
    },
  ];

  function extractZoteroUriRepairPreview(text, { isGroup = false, groupId = "", maxSamples = 4 } = {}) {
    const s = String(text || "");
    const gid = String(groupId || "").replace(/[^0-9]/g, "");
    const samples = [];
    const seen = new Set();
    const pushSample = (before, after) => {
      const key = `${before}=>${after}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (samples.length < maxSamples) samples.push({ before, after });
    };

    let m;
    const reLoop = /http:\/\/127\.0\.0\.1[:]23119\b/gi;
    while ((m = reLoop.exec(s)) !== null) {
      pushSample(m[0], "http://localhost:23119");
    }
    if (isGroup && gid) {
      const rePers = /\bzotero:\/\/(open-pdf|select)\/library\/items\/([A-Z0-9]{8})\b/gi;
      while ((m = rePers.exec(s)) !== null) {
        pushSample(m[0], `zotero://${m[1].toLowerCase()}/groups/${gid}/items/${m[2].toUpperCase()}`);
      }
    } else if (!isGroup) {
      const reEmpty = /\bzotero:\/\/(open-pdf|select)\/groups\/+\/items\/([A-Z0-9]{8})\b/gi;
      while ((m = reEmpty.exec(s)) !== null) {
        pushSample(m[0], `zotero://${m[1].toLowerCase()}/library/items/${m[2].toUpperCase()}`);
      }
    }
    const res = repairBrokenZoteroUrisInText(s, { isGroup, groupId: gid });
    return {
      samples,
      fixableCount: res.fixedCount,
      autoRepairable: res.changed,
    };
  }

  function stripMarkdownCodeForDiagnostics(text) {
    let s = String(text || "");
    // Remove fenced code blocks (```...``` or ~~~...~~~) and inline backtick code spans (`...`)
    s = s.replace(/(^|\n)[ \t]*(?:```+|~~~+)[^\n]*\n[\s\S]*?\n[ \t]*(?:```+|~~~+)[ \t]*(?=\n|$)/g, "\n");
    s = s.replace(/`[^`\n]+`/g, "");
    return s;
  }

  function safeNonEmptyAssetLabel(obj, fallback = "Unnamed item") {
    if (!obj || typeof obj !== "object") return fallback;
    const pathBase = String(obj.path || "").split("/").filter(Boolean).pop() || "";
    const candidates = [obj.fileName, obj.title, pathBase, obj.name, obj.id, obj.itemKey];
    for (const c of candidates) {
      const cleaned = String(c || "").trim();
      if (cleaned) return cleaned;
    }
    return fallback;
  }

  /**
   * Pure-JS Handyman's Workbench Diagnostic Auditor (V2).
   * Categorizes actionable issues across:
   * - `broken_zotero_uri` (tier: repair)
   * - `palette_drift` (tier: repair)
   * - `missing_triage_frontmatter` (tier: repair)
   * - `orphan_summary_callout` (tier: repair)
   * - `objective_drift` (tier: repair)
   * - `stale_visual_book_hash` (tier: repair)
   * - `superseded_clutter` (tier: cleanup)
   * - `protected_edited_visual` (tier: info)
   */
  function runSuiteDiagnosticAudit({
    notes = [],
    assets = [],
    canonicalSlots = null,
    peerPalettes = [],
    currentObjectives = [],
    driftedObjectives = [],
    registryPlugins = [],
    liveSyncStatus = null,
    defaultIsGroup = false,
    defaultGroupId = "",
    scanMeta = null,
  } = {}) {
    const byCategory = {
      live_sync_health: [],
      broken_zotero_uri: [],
      stale_visual_book_hash: [],
      missing_triage_frontmatter: [],
      palette_drift: [],
      superseded_clutter: [],
      orphan_summary_callout: [],
      objective_drift: [],
      protected_edited_visual: [],
    };
    const tierByCategory = {};
    for (const c of HANDYMAN_CATEGORIES) tierByCategory[c.id] = c.tier;

    const issues = [];
    const addIssue = (issue) => {
      const cat = issue.category;
      const enriched = Object.assign({ tier: tierByCategory[cat] || "repair" }, issue);
      if (!byCategory[cat]) byCategory[cat] = [];
      byCategory[cat].push(enriched);
      issues.push(enriched);
    };

    const normObjectives = normalizeCommandCenterObjectives(currentObjectives);
    const activeObjById = new Map(normObjectives.filter((o) => !o.archived).map((o) => [o.id, o]));

    // 1. Scan notes for broken zotero:// URIs, missing frontmatter/ledger, and orphan summary callouts
    const noteList = Array.isArray(notes) ? notes.filter((n) => n && typeof n === "object") : [];
    for (const note of noteList) {
      const refId = String(note.id || note.path || note.itemKey || note.title || "note").trim();
      const label = safeNonEmptyAssetLabel(note, refId || "Untitled note");
      const content = String(note.content || note.text || note.html || "");
      const isZoteroNoteKind = Boolean(note.isZoteroSummaryNote || note.kind === "zotero-note");
      // For Markdown notes, ignore fenced code blocks & inline backtick spans so technical docs/specs
      // documenting `http://127.0.0.1:23119` or callout syntax are never flagged as broken links.
      const scanContent = isZoteroNoteKind ? content : stripMarkdownCodeForDiagnostics(content);
      const fm = note.frontmatter && typeof note.frontmatter === "object" ? note.frontmatter : {};
      const isGroup = note.isGroup !== undefined ? Boolean(note.isGroup) : Boolean(defaultIsGroup);
      const groupId = String(note.groupId || defaultGroupId || "").replace(/[^0-9]/g, "");

      // Check 1A: Broken zotero:// URIs or raw IPv4 loopback (:23119)
      const badLoopback = /http:\/\/127\.0\.0\.1[:]23119\b/i.test(scanContent);
      const emptyItemUri = /\bzotero:\/\/(?:open-pdf|select)\/(?:library|groups\/\d*)\/items\/(?=[?#\s)"'>]|$)/i.test(scanContent);
      const emptyGroupUri = /\bzotero:\/\/(?:open-pdf|select)\/groups\/+\/items\//i.test(scanContent);
      const personalInGroup =
        isGroup && Boolean(groupId) && /\bzotero:\/\/(?:open-pdf|select)\/library\/items\/[A-Z0-9]{8}\b/i.test(scanContent);
      const wrongGroupId =
        isGroup &&
        Boolean(groupId) &&
        (() => {
          const gm = /\bzotero:\/\/(?:open-pdf|select)\/groups\/(\d+)\/items\/[A-Z0-9]{8}\b/i.exec(scanContent);
          return Boolean(gm && gm[1] !== groupId);
        })();

      if (badLoopback || emptyItemUri || emptyGroupUri || personalInGroup || wrongGroupId) {
        const reason = personalInGroup
          ? `Personal zotero://.../library/items URI inside Group ${groupId}`
          : wrongGroupId
          ? `Mismatched Group ID in zotero:// URI (expected groups/${groupId})`
          : badLoopback
          ? "Uses raw IPv4 loopback (:23119) instead of http://localhost:23119"
          : "Malformed zotero:// deep-link URI";
        const uriPreview = extractZoteroUriRepairPreview(scanContent, { isGroup, groupId });
        addIssue({
          id: `uri_${fnv1aHash(refId)}`,
          category: "broken_zotero_uri",
          severity: "warn",
          targetId: refId,
          targetLabel: label,
          path: String(note.path || ""),
          itemID: note.itemID || null,
          isGroup,
          groupId,
          preview: uriPreview,
          message: `${label}: ${reason}`,
          repairAction: "repair_zotero_uri",
        });
      }

      // Check 1B: Missing legacy triage YAML frontmatter (Obsidian) or missing Run Ledger (Zotero #ai-summary)
      const hasObsSummary =
        !isZoteroNoteKind &&
        (scanContent.includes("<!-- TAXONOMY_TRIAGE_SUMMARY_START -->") ||
          /^>\s*\[!tnt-[1-9]\]/m.test(scanContent) ||
          /AI Taxonomy Summary$/i.test(label));
      const isZoteroAiSummary = Boolean(
        note.isZoteroSummaryNote || (note.kind === "zotero-note" && content.includes("📊 AI Taxonomy Summary"))
      );

      if (isZoteroAiSummary) {
        const hasLedger = content.includes(RUN_LEDGER_MARKER_PREFIX) || Boolean(note.hasLedger);
        if (!hasLedger) {
          addIssue({
            id: `fm_${fnv1aHash(refId)}`,
            category: "missing_triage_frontmatter",
            severity: "warn",
            targetId: refId,
            targetLabel: label,
            itemID: note.itemID || null,
            preview: {
              autoRepairable: true,
              addSummary: "Appends non-destructive <!-- TPT_RUN_LEDGER_V1 --> metadata block",
            },
            message: `${label}: Legacy #ai-summary note missing tpt-run-v1 provenance ledger block`,
            repairAction: "backfill_zotero_ledger",
          });
        }
      } else if (hasObsSummary) {
        const kTierHm = _aaResolveFmKey("readingTier");
        const kVerifiedHm = _aaResolveFmKey("verifiedCount");
        const missingTier = !_aaReadFm(fm, "readingTier");
        const exVer = _aaReadFm(fm, "verifiedCount");
        const missingCount = exVer === undefined || exVer === null || exVer === "";
        if (missingTier || missingCount) {
          const missingFields = [missingTier ? kTierHm : "", missingCount ? kVerifiedHm : ""].filter(Boolean);
          const derived = deriveBackfillTriageFrontmatter(scanContent, fm, { taxonomy: canonicalSlots });
          addIssue({
            id: `fm_${fnv1aHash(refId)}`,
            category: "missing_triage_frontmatter",
            severity: "warn",
            targetId: refId,
            targetLabel: label,
            path: String(note.path || ""),
            missingFields,
            preview: {
              autoRepairable: derived.needsBackfill,
              patch: derived.patch,
            },
            message: `${label}: Legacy triaged note missing YAML ${missingFields.join(" & ")}`,
            repairAction: "backfill_frontmatter",
          });
        }
      }

      // Check 1C: Orphan or broken summary callout markers / missing source-pdf
      const starts = (scanContent.match(/<!--\s*TAXONOMY_TRIAGE_SUMMARY_START\s*-->/g) || []).length;
      const ends = (scanContent.match(/<!--\s*TAXONOMY_TRIAGE_SUMMARY_END\s*-->/g) || []).length;
      if (starts !== ends || starts > 1 || Boolean(note.missingSourcePdf)) {
        const why =
          starts !== ends
            ? `Unbalanced summary markers (${starts} start vs ${ends} end)`
            : starts > 1
            ? `Duplicate summary blocks (${starts} blocks)`
            : `Missing source-pdf target${note.missingSourcePdfTarget ? ` (${note.missingSourcePdfTarget})` : ""}`;
        addIssue({
          id: `orph_${fnv1aHash(refId)}`,
          category: "orphan_summary_callout",
          severity: "warn",
          targetId: refId,
          targetLabel: label,
          path: String(note.path || ""),
          itemID: note.itemID || null,
          preview: {
            autoRepairable: false,
            detail: why,
          },
          message: `${label}: ${why}`,
          repairAction: "inspect_orphan_summary",
        });
      }

      // Check 1D: Unbalanced or duplicate Zotero Desk Literature Note sync-zone markers
      if (!isZoteroNoteKind) {
        const zdStarts = (scanContent.match(/<!--\s*ZOTERO_DESK_SYNC_START\s*-->/g) || []).length;
        const zdEnds = (scanContent.match(/<!--\s*ZOTERO_DESK_SYNC_END\s*-->/g) || []).length;
        if (zdStarts !== zdEnds || zdStarts > 1) {
          const whySync =
            zdStarts !== zdEnds
              ? `Unbalanced Zotero Desk sync-zone markers (${zdStarts} start vs ${zdEnds} end)`
              : `Duplicate Zotero Desk sync-zone blocks (${zdStarts} blocks)`;
          addIssue({
            id: `syncz_${fnv1aHash(refId)}`,
            category: "live_sync_health",
            severity: "warn",
            targetId: refId,
            targetLabel: label,
            path: String(note.path || ""),
            preview: {
              autoRepairable: false,
              detail: `${whySync} — inspect note before running next 2-way Literature Note sync so your Synthesis prose stays safe`,
            },
            message: `${label}: ${whySync}`,
            repairAction: "open_sync_settings",
          });
        }
      } else {
        const tntZones = (content.match(/data-tnt-sync-zone\s*=\s*["']1["']/gi) || []).length;
        if (tntZones > 1) {
          addIssue({
            id: `syncz_${fnv1aHash(refId)}`,
            category: "live_sync_health",
            severity: "warn",
            targetId: refId,
            targetLabel: label,
            itemID: note.itemID || null,
            preview: {
              autoRepairable: false,
              detail: `Duplicate data-tnt-sync-zone="1" containers (${tntZones}) detected in Zotero note HTML`,
            },
            message: `${label}: Duplicate sync-zone containers (${tntZones})`,
            repairAction: "open_sync_bridge",
          });
        }
      }
    }

    // 1E. Live 2-Way Sync & Local Bridge Health Diagnostics (Obsidian Zotero Desk & Zotero Loopback)
    if (liveSyncStatus && typeof liveSyncStatus === "object") {
      const readProbeHealth = (baseKey) => {
        const probeObj = liveSyncStatus[`${baseKey}Probe`];
        const healthyFlag = liveSyncStatus[`${baseKey}Healthy`];
        const okFlag = liveSyncStatus[`${baseKey}Ok`];
        const rawStatus = probeObj && probeObj.status != null ? probeObj.status : liveSyncStatus[`${baseKey}Status`];
        const statusCode = rawStatus != null && rawStatus !== "" && Number.isFinite(Number(rawStatus)) ? Number(rawStatus) : null;
        const timedOut = Boolean((probeObj && probeObj.timedOut) || liveSyncStatus[`${baseKey}TimedOut`]);
        const errMsg = String((probeObj && probeObj.error) || liveSyncStatus[`${baseKey}Error`] || "").trim();
        const provided =
          Boolean(probeObj && typeof probeObj === "object") ||
          typeof healthyFlag === "boolean" ||
          typeof okFlag === "boolean" ||
          statusCode !== null ||
          timedOut;
        if (!provided) return { provided: false, failed: false, statusCode: null, timedOut: false, error: "", reason: "" };
        const okFromObj = probeObj && typeof probeObj === "object" && typeof probeObj.ok === "boolean" ? probeObj.ok : null;
        const okFromStatus = statusCode !== null ? statusCode >= 200 && statusCode < 300 : null;
        const failed = timedOut || okFromObj === false || healthyFlag === false || okFlag === false || okFromStatus === false;
        let reason = "";
        if (timedOut) {
          reason = `HTTP probe timed out${statusCode != null && statusCode > 0 ? ` (HTTP ${statusCode})` : ""}${errMsg ? ` — ${errMsg}` : ""}`;
        } else if (statusCode !== null && (statusCode < 200 || statusCode >= 300)) {
          reason = `HTTP ${statusCode}${errMsg ? ` — ${errMsg}` : ""}`;
        } else {
          reason = `HTTP probe failed${errMsg ? ` — ${errMsg}` : ""}`;
        }
        return { provided: true, failed, statusCode, timedOut, error: errMsg, reason };
      };
      const suiteProbe = readProbeHealth("suiteEndpoint");
      const selectionProbe = readProbeHealth("selectionEndpoint");
      const writeProbe = readProbeHealth("writeEndpoint");

      const plat = String(liveSyncStatus.platform || "").toLowerCase();
      const port = safeNum(liveSyncStatus.localPort, 23119) || 23119;
      if (plat === "obsidian") {
        const pending = safeNum(liveSyncStatus.pendingCount, 0);
        const online = Boolean(liveSyncStatus.zoteroLocalOnline);
        const wbOnline = Boolean(liveSyncStatus.writeBridgeOnline);
        const hasFallback = Boolean(liveSyncStatus.hasWebApiFallback);
        const useLocal = liveSyncStatus.useLocalApi !== false;
        const enableWb = liveSyncStatus.enableWriteBack !== false;

        if (pending > 0) {
          const canFlushNow = (online && wbOnline) || hasFallback;
          addIssue({
            id: "sync_pending_queue",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-desk-sync-queue",
            targetLabel: `Zotero Desk Pending 2-Way Queue (${pending})`,
            preview: {
              autoRepairable: canFlushNow,
              detail: canFlushNow
                ? `${pending} local edit${pending === 1 ? "" : "s"} queued (PDF annotations, notes, or suite assets) — Local Write Bridge ready for 1-click flush.`
                : `${pending} local edit${pending === 1 ? "" : "s"} waiting in offline queue — start Zotero Desktop (:23119) or enable Web API v3 fallback in Sync Settings.`,
            },
            message: `Zotero Desk Pending 2-Way Queue (${pending}): ${pending} local edit${pending === 1 ? "" : "s"} awaiting flush to Zotero`,
            repairAction: "flush_live_sync_queue",
          });
        }
        if (useLocal && !online) {
          addIssue({
            id: "sync_local_api_offline",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-local-api",
            targetLabel: `Zotero Local HTTP API (localhost:${port})`,
            preview: {
              autoRepairable: false,
              detail: `Cannot reach localhost:${port} — start Zotero Desktop and verify Settings → Advanced → "Allow other applications on this computer to communicate with Zotero".`,
            },
            message: `Zotero Local HTTP API (localhost:${port}): Offline — Zotero Desk live delta sync & local write-back paused`,
            repairAction: "open_sync_settings",
          });
        } else if (useLocal && online && enableWb && !wbOnline && !hasFallback) {
          addIssue({
            id: "sync_write_bridge_inactive",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-write-bridge",
            targetLabel: "Local 2-Way Write Bridge (/aporia-atelier/sync-write)",
            preview: {
              autoRepairable: false,
              detail: `Zotero Local API is online (read-only), but /aporia-atelier/sync-write did not respond on port ${port}. Install or restart Zotero Taxonomy Triage, or enable Web API v3 fallback in Sync Settings.`,
            },
            message: "Local 2-Way Write Bridge (/aporia-atelier/sync-write): Inactive — PDF highlights & edits remain queued until enabled",
            repairAction: "open_sync_settings",
          });
        }
        if (useLocal && online && suiteProbe.provided && suiteProbe.failed) {
          addIssue({
            id: "sync_suite_endpoint_unhealthy",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-suite-endpoint",
            targetLabel: "Suite Intel Endpoint (/aporia-atelier/suite)",
            preview: {
              autoRepairable: false,
              detail: `Live HTTP probe to http://localhost:${port}/aporia-atelier/suite failed (${suiteProbe.reason}) — update or restart Zotero Taxonomy Triage so Cockpit & MCP can query Zotero suite telemetry.`,
            },
            message: `Suite Intel Endpoint (/aporia-atelier/suite): Live HTTP probe failed (${suiteProbe.reason})`,
            repairAction: "open_sync_settings",
          });
        }
        if (useLocal && online && selectionProbe.provided && selectionProbe.failed) {
          addIssue({
            id: "sync_selection_endpoint_unhealthy",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-selection-endpoint",
            targetLabel: "Selection Endpoint (/aporia-atelier/selection)",
            preview: {
              autoRepairable: false,
              detail: `Live HTTP probe to http://localhost:${port}/aporia-atelier/selection failed (${selectionProbe.reason}) — update or restart Zotero Taxonomy Triage so active Zotero selection lookup responds promptly.`,
            },
            message: `Selection Endpoint (/aporia-atelier/selection): Live HTTP probe failed (${selectionProbe.reason})`,
            repairAction: "open_sync_settings",
          });
        }
        if (pending > 0 && liveSyncStatus.backgroundAutoSync === false) {
          addIssue({
            id: "sync_bg_autosync_off",
            category: "live_sync_health",
            severity: "info",
            targetId: "zotero-desk-autosync",
            targetLabel: "Background Auto-Sync Paused",
            preview: {
              autoRepairable: false,
              detail: "Background auto-sync is turned off in Zotero Desk while local edits are pending — open Sync Settings to re-enable heartbeat cadence or flush manually.",
            },
            message: "Background Auto-Sync Paused: Local edits require manual flush until background auto-sync is enabled",
            repairAction: "open_sync_settings",
          });
        }
      } else if (plat === "zotero") {
        if (liveSyncStatus.localApiEnabled === false) {
          addIssue({
            id: "zot_local_api_disabled",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-local-api-pref",
            targetLabel: "Zotero Local HTTP API Disabled",
            preview: {
              autoRepairable: true,
              detail: "Sets extensions.zotero.httpServer.localAPI.enabled = true (strictly localhost:23119, zero cloud traffic) so Obsidian Zotero Desk & MCP can connect.",
            },
            message: "Zotero Local HTTP API Disabled: Obsidian Zotero Desk & Aporia Atelier MCP cannot sync while Local API is off",
            repairAction: "enable_zotero_local_api",
          });
        }
        if (liveSyncStatus.writeEndpointRegistered === false) {
          addIssue({
            id: "zot_write_bridge_unregistered",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-sync-write-endpoint",
            targetLabel: "Write Bridge (/aporia-atelier/sync-write)",
            preview: {
              autoRepairable: false,
              detail: "Endpoint /aporia-atelier/sync-write is not registered in Zotero.Server.Endpoints — restart Zotero Desktop to restore 2-way Obsidian write-back.",
            },
            message: "Write Bridge (/aporia-atelier/sync-write): Endpoint not registered",
            repairAction: "open_sync_bridge",
          });
        } else if (writeProbe.provided && writeProbe.failed) {
          addIssue({
            id: "zot_write_bridge_unhealthy",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-sync-write-endpoint",
            targetLabel: "Write Bridge (/aporia-atelier/sync-write)",
            preview: {
              autoRepairable: false,
              detail: `Endpoint /aporia-atelier/sync-write is registered, but live HTTP probe on localhost:${port} failed (${writeProbe.reason}).`,
            },
            message: `Write Bridge (/aporia-atelier/sync-write): Registered but failing live HTTP probe (${writeProbe.reason})`,
            repairAction: "open_sync_bridge",
          });
        }
        if (liveSyncStatus.suiteEndpointRegistered === false) {
          addIssue({
            id: "zot_suite_endpoint_unregistered",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-suite-endpoint",
            targetLabel: "Suite Intel Endpoint (/aporia-atelier/suite)",
            preview: {
              autoRepairable: false,
              detail: "Endpoint /aporia-atelier/suite is not registered — restart Zotero Desktop so Obsidian Cockpit & MCP can query Zotero suite state.",
            },
            message: "Suite Intel Endpoint (/aporia-atelier/suite): Endpoint not registered",
            repairAction: "open_sync_bridge",
          });
        } else if (suiteProbe.provided && suiteProbe.failed) {
          addIssue({
            id: "zot_suite_endpoint_unhealthy",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-suite-endpoint",
            targetLabel: "Suite Intel Endpoint (/aporia-atelier/suite)",
            preview: {
              autoRepairable: false,
              detail: `Endpoint /aporia-atelier/suite is registered, but live HTTP probe on localhost:${port} failed (${suiteProbe.reason}) — Obsidian Cockpit & MCP cannot read Zotero suite telemetry until resolved.`,
            },
            message: `Suite Intel Endpoint (/aporia-atelier/suite): Registered but failing live HTTP probe (${suiteProbe.reason})`,
            repairAction: "open_sync_bridge",
          });
        }
        if (liveSyncStatus.selectionEndpointRegistered === false) {
          addIssue({
            id: "zot_selection_endpoint_unregistered",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-selection-endpoint",
            targetLabel: "Selection Endpoint (/aporia-atelier/selection)",
            preview: {
              autoRepairable: false,
              detail: "Endpoint /aporia-atelier/selection is not registered — restart Zotero Desktop so MCP get_selected_in_zotero can query active Zotero selection.",
            },
            message: "Selection Endpoint (/aporia-atelier/selection): Endpoint not registered",
            repairAction: "open_sync_bridge",
          });
        } else if (selectionProbe.provided && selectionProbe.failed) {
          addIssue({
            id: "zot_selection_endpoint_unhealthy",
            category: "live_sync_health",
            severity: "warn",
            targetId: "zotero-selection-endpoint",
            targetLabel: "Selection Endpoint (/aporia-atelier/selection)",
            preview: {
              autoRepairable: false,
              detail: `Endpoint /aporia-atelier/selection is registered, but live HTTP probe on localhost:${port} failed (${selectionProbe.reason}) — MCP get_selected_in_zotero will hang or fail until resolved.`,
            },
            message: `Selection Endpoint (/aporia-atelier/selection): Registered but failing live HTTP probe (${selectionProbe.reason})`,
            repairAction: "open_sync_bridge",
          });
        }
      }
    }

    // 2. Stale Visual Book / Visual Board hashes + Protected Hand-Edited Visual Books + Superseded Clutter
    const assetList = Array.isArray(assets) ? assets.filter((a) => a && typeof a === "object") : [];
    const assetById = new Map();
    for (const a of assetList) {
      if (a && a.id) assetById.set(String(a.id), a);
    }

    for (const asset of assetList) {
      const refId = String(asset.id || asset.path || asset.itemKey || asset.title || "asset").trim();
      const label = safeNonEmptyAssetLabel(asset, refId || "Visual output");
      const fm = asset.frontmatter && typeof asset.frontmatter === "object" ? asset.frontmatter : {};
      const genHash = String(asset.generatedHash || asset.tpt_generated_hash || fm.tpt_generated_hash || "").trim();
      const expHash = String(asset.expectedHash || "").trim();

      if (Boolean(asset.isHandEdited)) {
        addIssue({
          id: `edit_${fnv1aHash(refId)}`,
          category: "protected_edited_visual",
          severity: "info",
          targetId: refId,
          targetLabel: label,
          path: String(asset.path || ""),
          itemID: asset.itemID || null,
          preview: {
            autoRepairable: false,
            detail: String(asset.staleReason || "Manually edited — overwrite guard active (future runs will not clobber your edits)"),
          },
          message: `${label}: Hand-edited Visual Book protected by hash guard`,
          repairAction: "inspect_protected_visual",
        });
        continue;
      }

      let objStale = false;
      let staleDetail = "";
      if (genHash && expHash && genHash !== expHash) {
        objStale = true;
        staleDetail = `tpt_generated_hash (${genHash.slice(0, 8)}) lags source/objective hash (${expHash.slice(0, 8)})`;
      } else if (asset.objectiveId && asset.objectiveVersion && activeObjById.has(String(asset.objectiveId))) {
        const liveObj = activeObjById.get(String(asset.objectiveId));
        if (String(liveObj.version) !== String(asset.objectiveVersion)) {
          objStale = true;
          staleDetail = `Built with ${liveObj.name} v${asset.objectiveVersion} (current is v${liveObj.version})`;
        }
      } else if (Boolean(asset.isStaleHash)) {
        objStale = true;
        staleDetail = String(asset.staleReason || "Visual output hash predates latest objective/highlight edit");
      }

      if (objStale) {
        addIssue({
          id: `hash_${fnv1aHash(refId)}`,
          category: "stale_visual_book_hash",
          severity: "warn",
          targetId: refId,
          targetLabel: label,
          path: String(asset.path || ""),
          itemID: asset.itemID || null,
          preview: {
            autoRepairable: false,
            detail: staleDetail,
          },
          message: `${label}: ${staleDetail}`,
          repairAction: "inspect_stale_visual",
        });
      }
    }

    const enrichedAssets = detectSupersededAssets(assetList);
    const superseded = enrichedAssets.filter((a) => a.isSuperseded);
    let reclaimBytes = 0;
    if (superseded.length > 0) {
      reclaimBytes = superseded.reduce((acc, a) => acc + safeNum(a.sizeBytes, 0), 0);
      for (const sup of superseded) {
        const refId = String(sup.id || sup.path || sup.title || "sup").trim();
        const label = safeNonEmptyAssetLabel(sup, refId || "Superseded output");
        const newer = sup.supersededById ? assetById.get(String(sup.supersededById)) : null;
        const newerLabel = newer ? safeNonEmptyAssetLabel(newer, "") : "";
        const sizeLabel = formatBytesHuman(sup.sizeBytes);
        addIssue({
          id: `sup_${fnv1aHash(refId)}`,
          category: "superseded_clutter",
          severity: "info",
          targetId: refId,
          assetId: String(sup.id || ""),
          targetLabel: label,
          path: String(sup.path || ""),
          itemID: sup.itemID || null,
          sizeBytes: safeNum(sup.sizeBytes, 0),
          sizeLabel,
          reclaimBytesTotal: reclaimBytes,
          supersededById: sup.supersededById || "",
          supersededByLabel: newerLabel,
          preview: {
            autoRepairable: true,
            detail: newerLabel
              ? `Superseded by ${newerLabel} (${sizeLabel})`
              : `Older duplicate (${sizeLabel})`,
          },
          message: `${label}: Superseded duplicate (${sizeLabel})`,
          repairAction: "archive_superseded",
        });
      }
    }

    // 3. Cross-Suite 9-Color Palette Drift
    if (canonicalSlots && Array.isArray(peerPalettes) && peerPalettes.length > 0) {
      const drift = computeSuitePaletteDrift(canonicalSlots, peerPalettes);
      for (const peer of drift.peers) {
        if (peer.status === "drifted") {
          addIssue({
            id: `pal_${fnv1aHash(peer.id)}`,
            category: "palette_drift",
            severity: "warn",
            targetId: peer.id,
            targetLabel: peer.name,
            driftedSlots: peer.driftedSlots,
            preview: {
              autoRepairable: true,
              driftedSlots: peer.driftedSlots,
              peerName: peer.name,
            },
            message: `${peer.name}: Differs from canonical 9-slot palette on slot(s) ${peer.driftedSlots.join(", ")}`,
            repairAction: "broadcast_palette",
          });
        }
      }
    }

    // 4. Drifted / Missing Objective Note Links
    const rawDriftedObjs = Array.isArray(driftedObjectives) ? driftedObjectives : [];
    const seenObjDrift = new Set();
    for (const dObj of rawDriftedObjs) {
      if (!dObj || typeof dObj !== "object") continue;
      const oid = String(dObj.id || dObj.name || "").trim();
      if (!oid || seenObjDrift.has(oid)) continue;
      seenObjDrift.add(oid);
      const label = String(dObj.name || oid).trim();
      const reason = dObj.missingFile
        ? `Linked objective file missing (${dObj.filePath || dObj.notePath || "unknown path"})`
        : "Saved settings differ from linked objective note on disk";
      const fileHint = String(dObj.filePath || dObj.notePath || "").trim();
      addIssue({
        id: `obj_${fnv1aHash(oid)}`,
        category: "objective_drift",
        severity: "warn",
        targetId: oid,
        targetLabel: label,
        path: fileHint,
        itemID: dObj.itemID || null,
        preview: {
          autoRepairable: false,
          detail: fileHint
            ? `Linked note: ${fileHint} — open Drifted Objectives to sync or reload`
            : "Open Drifted Objectives to save settings to note or reload from disk",
        },
        message: `${label}: ${reason}`,
        repairAction: "inspect_objective_drift",
      });
    }

    const regList = Array.isArray(registryPlugins) ? registryPlugins : [];
    const installedCount = regList.filter((p) => p && p.installed !== false).length;

    const repairCount = issues.filter((i) => i.tier === "repair").length;
    const cleanupCount = issues.filter((i) => i.tier === "cleanup").length;
    const infoCount = issues.filter((i) => i.tier === "info").length;
    const reclaimLabel = formatBytesHuman(reclaimBytes);
    const plumbAndSquare = repairCount === 0;

    let summaryLabel = "Suite 100% square — 0 diagnostic issues detected.";
    if (repairCount > 0 && cleanupCount > 0) {
      summaryLabel = `${repairCount} repair${repairCount === 1 ? "" : "s"} needed · ${cleanupCount} superseded duplicate${cleanupCount === 1 ? "" : "s"} (${reclaimLabel} reclaimable).`;
    } else if (repairCount > 0) {
      summaryLabel = `${repairCount} repair${repairCount === 1 ? "" : "s"} needed across workspace.`;
    } else if (cleanupCount > 0) {
      summaryLabel = `Plumb & square (0 repairs) · ${cleanupCount} superseded duplicate${cleanupCount === 1 ? "" : "s"} (${reclaimLabel} reclaimable).`;
    } else if (infoCount > 0) {
      summaryLabel = `Plumb & square (0 repairs) · ${infoCount} hand-edited Visual Book${infoCount === 1 ? "" : "s"} protected.`;
    }

    const normScanMeta = {
      filesCheckedCount: safeNum(scanMeta && scanMeta.filesCheckedCount, safeNum(scanMeta && scanMeta.scannedNotesCount, noteList.length)),
      scannedNotesCount: safeNum(scanMeta && scanMeta.scannedNotesCount, noteList.length),
      totalNotesCount: safeNum(scanMeta && scanMeta.totalNotesCount, noteList.length),
      scannedAssetsCount: assetList.length,
      truncated: Boolean(scanMeta && scanMeta.truncated),
    };

    return {
      totalIssues: issues.length,
      repairCount,
      cleanupCount,
      infoCount,
      reclaimBytes,
      reclaimLabel,
      plumbAndSquare,
      healthy: issues.length === 0,
      byCategory,
      issues,
      summaryLabel,
      scanMeta: normScanMeta,
      registrySummary: {
        totalPlugins: regList.length,
        installedCount,
      },
    };
  }

  function computeHandymanPassiveBadge({ audit = null, driftInfo = null, assets = [], objectiveDriftCount = 0 } = {}) {
    if (audit && typeof audit === "object") {
      const repairs = safeNum(audit.repairCount, 0);
      const cleanup = safeNum(audit.cleanupCount, 0);
      if (repairs > 0) {
        return {
          tone: "warn",
          label: `🔧 Handyman (${repairs})`,
          shortStatus: `${repairs} repair${repairs === 1 ? "" : "s"}${cleanup > 0 ? ` · ${cleanup} cleanup` : ""}`,
          tooltip: `Handyman's Workbench — ${audit.summaryLabel}`,
        };
      }
      if (cleanup > 0) {
        return {
          tone: "cleanup",
          label: `🔧 Handyman · ${cleanup} old`,
          shortStatus: `✓ 0 repairs · ${cleanup} superseded (${audit.reclaimLabel || "0 B"})`,
          tooltip: `Handyman's Workbench — ${audit.summaryLabel}`,
        };
      }
      return {
        tone: "ok",
        label: "🔧 Handyman ✓",
        shortStatus: "✓ Plumb & square — 0 repairs",
        tooltip: `Handyman's Workbench — ${audit.summaryLabel}`,
      };
    }
    const drifted = safeNum(driftInfo && driftInfo.driftedCount, 0) + safeNum(objectiveDriftCount, 0);
    const superseded = (Array.isArray(assets) ? assets : []).filter((a) => a && a.isSuperseded).length;
    if (drifted > 0) {
      return {
        tone: "warn",
        label: `🔧 Handyman (${drifted})`,
        shortStatus: `${drifted} drift item${drifted === 1 ? "" : "s"} detected (run sweep for full audit)`,
        tooltip: "Open Handyman's Workbench to inspect palette/objective drift and run a full workspace sweep",
      };
    }
    if (superseded > 0) {
      return {
        tone: "cleanup",
        label: `🔧 Handyman · ${superseded} old`,
        shortStatus: `${superseded} superseded duplicate${superseded === 1 ? "" : "s"} ready to review`,
        tooltip: "Open Handyman's Workbench to sweep workspace diagnostics and clean superseded duplicates",
      };
    }
    return {
      tone: "idle",
      label: "🔧 Handyman",
      shortStatus: "Click to run a full workspace diagnostic sweep",
      tooltip: "Open Handyman's Workbench — dry-run diagnostics, safe 1-click repairs & duplicate cleanup",
    };
  }

  function buildHandymanDiagnosticReportMD(audit, { workspaceName = "Workspace", platform = "Obsidian", dateISO = "" } = {}) {
    const dt = String(dateISO || new Date().toISOString().slice(0, 10));
    if (!audit || typeof audit !== "object") {
      return `# 🔧 Handyman's Workbench Diagnostic Report\n\n- **Workspace:** ${workspaceName} (${platform})\n- **Date:** ${dt}\n- **Status:** No diagnostic sweep recorded yet.\n`;
    }
    const lines = [
      `# 🔧 Handyman's Workbench Diagnostic Report`,
      ``,
      `- **Workspace:** ${workspaceName} (${platform})`,
      `- **Date:** ${dt}`,
      `- **Summary:** ${audit.summaryLabel}`,
      `- **Repairs Needed:** ${safeNum(audit.repairCount, 0)}`,
      `- **Superseded Duplicates:** ${safeNum(audit.cleanupCount, 0)} (${audit.reclaimLabel || "0 B"} reclaimable)`,
      `- **Protected Hand-Edited Visual Books:** ${safeNum(audit.infoCount, 0)}`,
      `- **Scan Scope:** ${audit.scanMeta?.scannedNotesCount || 0} notes · ${audit.scanMeta?.scannedAssetsCount || 0} assets${audit.scanMeta?.truncated ? " (capped)" : ""}`,
      ``,
    ];
    for (const cat of HANDYMAN_CATEGORIES) {
      const list = audit.byCategory?.[cat.id] || [];
      if (!list.length) continue;
      const title = platform === "Zotero" ? cat.zoteroTitle : cat.obsidianTitle;
      lines.push(`## ${cat.icon} ${title} (${list.length})`);
      for (const item of list.slice(0, 100)) {
        lines.push(`- **${item.targetLabel || item.targetId}:** ${item.message.replace(`${item.targetLabel}: `, "")}`);
      }
      if (list.length > 100) {
        lines.push(`- *…and ${list.length - 100} additional item(s).*`);
      }
      lines.push(``);
    }
    return lines.join("\n");
  }

  // ── Pillar 5: Live Research Radar Snapshot & Mini Ego-Constellation SVG ──

  /**
   * Pure-vector 76x46 "logo" bento for Research Radar:
   * a teal-cyan radar scope hub beaming into a mini Ego-Constellation tile and a 9-color coding ribbon card.
   */
  function renderResearchRadarLogoBentoSVG(theme = "dark") {
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const bg = isLight ? "#f8fafc" : "#0b101b";
    const cell = isLight ? "#ffffff" : "#111827";
    const stroke = isLight ? "#cbd5e1" : "#24324a";
    const acc = isLight ? "#0891b2" : "#22d3ee";
    const sky = isLight ? "#0284c7" : "#38bdf8";
    const rose = isLight ? "#e11d48" : "#fb7185";
    const amber = isLight ? "#d97706" : "#fbbf24";
    const violet = isLight ? "#7c3aed" : "#a78bfa";
    const ok = isLight ? "#059669" : "#34d399";
    const gradId = `tpt-radar-logo-hub-${isLight ? "light" : "dark"}-${++_ccSvgUid}`;
    const hubTop = isLight ? "#06b6d4" : "#22d3ee";
    const hubBottom = isLight ? "#115e59" : "#0f766e";

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 46" width="76" height="46" role="img" aria-label="Research Radar logo">`,
      `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1">`,
      `<stop offset="0" stop-color="${hubTop}"/><stop offset="1" stop-color="${hubBottom}"/>`,
      `</linearGradient></defs>`,
      `<rect x="0.5" y="0.5" width="75" height="45" rx="10" fill="${bg}" stroke="${stroke}" stroke-width="1"/>`,
      `<rect x="5" y="5" width="28" height="36" rx="7" fill="url(#${gradId})"/>`,
      // Radar scope rings & crosshairs
      `<circle cx="19" cy="23" r="9.5" fill="none" stroke="#ffffff" stroke-opacity="0.42" stroke-width="1.2"/>`,
      `<circle cx="19" cy="23" r="5.4" fill="none" stroke="#ffffff" stroke-opacity="0.72" stroke-width="1.1" stroke-dasharray="2 1.8"/>`,
      `<line x1="9.5" y1="23" x2="28.5" y2="23" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.9"/>`,
      `<line x1="19" y1="13.5" x2="19" y2="32.5" stroke="#ffffff" stroke-opacity="0.24" stroke-width="0.9"/>`,
      // Sweep wedge & beam
      `<path d="M19 23 L19 13.8 A9.2 9.2 0 0 1 26.2 16.5 Z" fill="#ffffff" opacity="0.2"/>`,
      `<line x1="19" y1="23" x2="26.2" y2="16.5" stroke="#ffffff" stroke-width="1.65" stroke-linecap="round"/>`,
      `<circle cx="19" cy="23" r="1.6" fill="#ffffff"/>`,
      // Radar blips
      `<circle cx="24.5" cy="17.8" r="1.6" fill="${ok}" stroke="#ffffff" stroke-width="0.6"/>`,
      `<circle cx="13.8" cy="27.6" r="1.5" fill="${rose}" stroke="#ffffff" stroke-width="0.6"/>`,
      `<circle cx="23.8" cy="27.8" r="1.4" fill="${amber}" stroke="#ffffff" stroke-width="0.5"/>`,
      // Connector beams into right bento tiles
      `<path d="M33 17 C36.5 17 36.5 13.5 40 13.5 M33 29 C36.5 29 36.5 33 40 33" fill="none" stroke="${acc}" stroke-width="1.25" stroke-linecap="round" opacity="0.85"/>`,
      `<circle cx="36.2" cy="23" r="1.4" fill="${ok}"/>`,
      // Right top tile: mini Ego-Constellation
      `<rect x="40" y="5" width="31" height="17" rx="4.5" fill="${cell}" stroke="${acc}" stroke-opacity="0.58"/>`,
      `<line x1="55.5" y1="13.5" x2="64.8" y2="9.6" stroke="${rose}" stroke-width="1.2" stroke-dasharray="2 1.4"/>`,
      `<line x1="55.5" y1="13.5" x2="46.2" y2="9.6" stroke="${sky}" stroke-width="1.2"/>`,
      `<line x1="55.5" y1="13.5" x2="47.2" y2="17.8" stroke="${ok}" stroke-width="1.2"/>`,
      `<line x1="55.5" y1="13.5" x2="63.8" y2="17.8" stroke="${violet}" stroke-width="1.2"/>`,
      `<circle cx="64.8" cy="9.6" r="1.9" fill="${rose}"/>`,
      `<circle cx="46.2" cy="9.6" r="1.9" fill="${sky}"/>`,
      `<circle cx="47.2" cy="17.8" r="1.9" fill="${ok}"/>`,
      `<circle cx="63.8" cy="17.8" r="1.9" fill="${violet}"/>`,
      `<circle cx="55.5" cy="13.5" r="2.2" fill="${acc}" stroke="${isLight ? "#0f172a" : "#ffffff"}" stroke-width="0.7"/>`,
      // Right bottom tile: 9-color ribbon + objective bar + verified dot
      `<rect x="40" y="25" width="31" height="16" rx="4.5" fill="${cell}" stroke="${ok}" stroke-opacity="0.52"/>`,
      `<rect x="44" y="28.8" width="4.4" height="3.2" rx="1" fill="#ffd400"/>`,
      `<rect x="49" y="28.8" width="3.8" height="3.2" rx="1" fill="#f19837"/>`,
      `<rect x="53.4" y="28.8" width="3.8" height="3.2" rx="1" fill="${ok}"/>`,
      `<rect x="57.8" y="28.8" width="3.4" height="3.2" rx="1" fill="${sky}"/>`,
      `<rect x="61.8" y="28.8" width="2.8" height="3.2" rx="1" fill="${violet}"/>`,
      `<rect x="65.1" y="28.8" width="1.9" height="3.2" rx="0.9" fill="${rose}"/>`,
      `<rect x="44" y="34.6" width="15" height="2.4" rx="1.2" fill="${acc}" opacity="0.82"/>`,
      `<circle cx="65.2" cy="35.8" r="2.2" fill="${ok}"/>`,
      `</svg>`,
    ].join("");
  }

  function parseLooseColorToHex(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const hexM = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
    if (hexM) {
      let h = hexM[1].toUpperCase();
      if (h.length === 3) {
        h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      } else if (h.length === 8) {
        h = h.slice(0, 6);
      }
      return `#${h}`;
    }
    const rgbM = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
    if (rgbM) {
      const a = rgbM[4] !== undefined ? Number(rgbM[4]) : 1;
      if (!Number.isFinite(a) || a <= 0.05) return "";
      const toHex = (v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0))).toString(16).padStart(2, "0").toUpperCase();
      return `#${toHex(rgbM[1])}${toHex(rgbM[2])}${toHex(rgbM[3])}`;
    }
    return "";
  }

  function isNeutralIgnoredColor(hex, { forBackground = false, forInlineText = false } = {}) {
    const norm = parseLooseColorToHex(hex);
    if (!norm) return true;
    const [r, g, b] = hexToRgb(norm);
    // Reject Zotero dark-mode neutral readable text gray (#7E8386) and near matches
    if (Math.hypot(r - 0x7e, g - 0x83, b - 0x86) <= 6) return true;
    if (forBackground || forInlineText) {
      // Reject pure/opaque white and pure/opaque black copy-paste wrappers
      if (r >= 240 && g >= 240 && b >= 240) return true;
      if (r <= 24 && g <= 24 && b <= 24) return true;
    }
    return false;
  }

  function matchColorOrClassToSlot(hex, markClass, slotsArr, { allowFuzzy = true } = {}) {
    const list = Array.isArray(slotsArr) ? slotsArr : [];
    const mc = String(markClass || "").trim();
    if (mc) {
      const slotNumM = /^hl-slot-([1-9])$/i.exec(mc);
      if (slotNumM) {
        const hit = list.find((s) => String(s.num) === slotNumM[1]);
        if (hit) return hit;
      }
      const m = /^hl-([a-z0-9-]+)$/i.exec(mc);
      if (m) {
        const key = m[1].toLowerCase();
        const byMark = list.find(
          (s) =>
            String(s.mark || "").toLowerCase() === `hl-${key}` ||
            String(s.id || "").toLowerCase() === key ||
            String(s.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").includes(key)
        );
        if (byMark) return byMark;
      }
    }
    const norm = parseLooseColorToHex(hex);
    if (!norm) return null;
    const exact = list.find((s) => validHex(s.hex, "").toUpperCase() === norm);
    if (exact) return exact;
    if (!allowFuzzy) return null;
    const [r1, g1, b1] = hexToRgb(norm);
    let best = null;
    let bestD = Infinity;
    for (const s of list) {
      const [r2, g2, b2] = hexToRgb(validHex(s.hex, "#FFD400"));
      const d = Math.hypot(r1 - r2, g1 - g2, b1 - b2);
      if (d <= 85 && d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function stripRadarHtmlTags(str) {
    return String(str || "")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#x26;|&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractRadarInlineLinkAndPage(str, fallbackLink = "") {
    const s = String(str || "");
    const md = /\[([^\]]+)\]\(((?:zotero:\/\/|obsidian:\/\/|https?:\/\/)[^)\s]+)\)/i.exec(s);
    if (md) {
      const pm = /(?:pp?\.?\s*|page[= ])([0-9ivxlcdm\-–]+)/i.exec(`${md[1]} ${md[2]}`);
      return { linkUrl: md[2], pageLabel: pm ? pm[1].trim() : "" };
    }
    const wiki = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(s);
    if (wiki) {
      const pm = /(?:#page=|pp?\.?\s*)([0-9ivxlcdm\-–]+)/i.exec(`${wiki[1]} ${wiki[2] || ""}`);
      return { linkUrl: `[[${wiki[1]}]]`, pageLabel: pm ? pm[1].trim() : "" };
    }
    const bare = /((?:zotero:\/\/open-pdf\/|zotero:\/\/select\/|obsidian:\/\/zotflow\?)[^\s)\]<>"']+)/i.exec(s);
    if (bare) {
      const pm = /[?&]page=([0-9ivxlcdm]+)/i.exec(bare[1]);
      return { linkUrl: bare[1], pageLabel: pm ? pm[1].trim() : "" };
    }
    const plainPg = /(?:\bpp?\.?\s*([0-9ivxlcdm]+(?:[–-][0-9ivxlcdm]+)?)\b)/i.exec(s);
    return { linkUrl: fallbackLink || "", pageLabel: plainPg ? plainPg[1].trim() : "" };
  }

  /**
   * Unified cross-plugin signal extractor for Research Radar.
   * Recognizes [!tnt-1..9] summary callouts, ZotFlow callouts, legacy data-tnt-slot spans,
   * and Taxonomy Triage / Note-Taker inline <mark>, <span style="background-color/color">, and <u> marks.
   * Filters Zotero dark-mode neutral readable text gray (#7E8386) and opaque white/black paste wrappers.
   */
  function extractRadarDocumentSignals(markdownText, taxonomy = null) {
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS);
    const slotByNum = new Map(slotsArr.map((s) => [String(s.num), s]));
    const src = String(markdownText || "").replace(/\r\n?/g, "\n");
    const slotCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0, "8": 0, "9": 0 };
    const highlights = [];
    const seenBySlot = new Map();
    let aiSpanCount = 0;
    let manualSpanCount = 0;

    const recordHighlight = (slotNum, text, { pageLabel = "", linkUrl = "", origin = "manual", reason = "", countSlot = true } = {}) => {
      const sn = String(slotNum || "");
      if (!/^[1-9]$/.test(sn)) return false;
      const clean = stripRadarHtmlTags(text);
      if (!clean || clean.length < 4) return false;
      const dedupeKey = `${sn}|${clean.toLowerCase().slice(0, 120)}`;
      if (seenBySlot.has(dedupeKey)) return false;
      seenBySlot.set(dedupeKey, true);
      if (countSlot) {
        slotCounts[sn] += 1;
        if (origin === "ai") aiSpanCount += 1;
        else manualSpanCount += 1;
      }
      if (highlights.length < 120) {
        highlights.push({
          slot: sn,
          text: clean.slice(0, 420),
          pageLabel: String(pageLabel || "").trim(),
          linkUrl: String(linkUrl || "").trim(),
          origin: origin === "ai" ? "ai" : "manual",
          reason: String(reason || "").trim(),
        });
      }
      return true;
    };

    const lines = src.split("\n");
    const handledLineIdx = new Set();

    // 1. [!tnt-1..9] AI summary callouts
    for (let i = 0; i < lines.length; i++) {
      const tntM = /^>\s*\[!tnt-([1-9])\][+-]?\s*(.*)$/i.exec(lines[i]);
      if (!tntM) continue;
      const sn = tntM[1];
      handledLineIdx.add(i);
      let j = i + 1;
      let addedQuotes = 0;
      let inTakeaways = false;
      while (j < lines.length && /^>/.test(lines[j])) {
        handledLineIdx.add(j);
        const body = lines[j].replace(/^>\s?/, "").trim();
        if (/^\*\*Takeaways\*\*/i.test(body)) {
          inTakeaways = true;
          j++;
          continue;
        }
        if (/^\*\*Verified passages\*\*/i.test(body)) {
          inTakeaways = false;
          j++;
          continue;
        }
        if (!inTakeaways && /^-\s+/.test(body)) {
          const rawItem = body.replace(/^-\s+/, "").trim();
          const qLine = /^[“"]([^”"\n]{8,480})[”"](.*)$/.exec(rawItem);
          if (qLine) {
            const li = extractRadarInlineLinkAndPage(qLine[2] || "");
            let reason = "";
            if (j + 1 < lines.length && /^>\s+-\s+\*(?:\[AI\]|Note:)/i.test(lines[j + 1])) {
              handledLineIdx.add(j + 1);
              reason = lines[j + 1].replace(/^>\s+-\s+\*(?:\[AI\]|Note:)?\s*/i, "").replace(/\*$/, "").trim();
              j++;
            }
            if (recordHighlight(sn, qLine[1], { pageLabel: li.pageLabel, linkUrl: li.linkUrl, origin: "ai", reason })) {
              addedQuotes += 1;
            }
          } else if (!/^\*\[AI\]/i.test(rawItem)) {
            const li = extractRadarInlineLinkAndPage(rawItem);
            const stripped = rawItem
              .replace(/\s*—\s*(?:\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|pp?\.\s*\S+)\s*$/i, "")
              .replace(/\s*\((?:\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|pp?\.\s*\S+(?:,\s*[^)]+)?)\)\s*$/i, "")
              .replace(/^[“"]|[”"]$/g, "")
              .trim();
            if (stripped.length >= 10 && recordHighlight(sn, stripped, { pageLabel: li.pageLabel, linkUrl: li.linkUrl, origin: "ai" })) {
              addedQuotes += 1;
            }
          }
        }
        j++;
      }
      if (addedQuotes === 0 && slotByNum.has(sn)) {
        slotCounts[sn] += 1;
        aiSpanCount += 1;
      }
      i = j - 1;
    }

    // 2. ZotFlow literature-note callouts (> [!zotflow-highlight-#hex] ...)
    for (let i = 0; i < lines.length; i++) {
      if (handledLineIdx.has(i)) continue;
      const zfM = /^>\s*\[!zotflow-(highlight|underline|note)-(#?[0-9a-f]{6})\]\s*(.*)$/i.exec(lines[i]);
      if (!zfM) continue;
      handledLineIdx.add(i);
      const rawHex = parseLooseColorToHex(zfM[2]);
      const headLink = extractRadarInlineLinkAndPage(zfM[3]);
      const qParts = [];
      const cParts = [];
      let j = i + 1;
      while (j < lines.length && /^>/.test(lines[j])) {
        handledLineIdx.add(j);
        const body = lines[j].replace(/^>\s?/, "");
        if (/^<!--\s*ZF_ANNO_/.test(body.trim()) || /^\^?[A-Z0-9]{8}$/.test(body.trim())) {
          j++;
          continue;
        }
        if (/^>\s*/.test(body)) {
          const q = body.replace(/^>\s?/, "").trim();
          if (q) qParts.push(q);
        } else if (body.trim() && !/^#[A-Za-z0-9_/-]+(?:\s+#[A-Za-z0-9_/-]+)*$/.test(body.trim())) {
          cParts.push(body.trim());
        }
        j++;
      }
      if (rawHex && !isNeutralIgnoredColor(rawHex)) {
        const slot = matchColorOrClassToSlot(rawHex, "", slotsArr);
        if (slot) {
          const text = stripRadarHtmlTags(qParts.join(" ") || cParts.join(" "));
          const reason = qParts.length ? stripRadarHtmlTags(cParts.join(" ")) : "";
          if (text) {
            recordHighlight(slot.num, text, { pageLabel: headLink.pageLabel, linkUrl: headLink.linkUrl, origin: "manual", reason });
          }
        }
      }
      i = j - 1;
    }

    // 3. Legacy data-tnt-slot="1..9" elements
    const legacySlotRe = /<([a-z0-9]+)\b([^>]*\bdata-tnt-slot=["']([1-9])["'][^>]*)>([\s\S]*?)<\/\1>/gi;
    let lm;
    while ((lm = legacySlotRe.exec(src)) !== null) {
      const attrs = lm[2] || "";
      const sn = lm[3];
      const inner = lm[4] || "";
      const origin = /data-tnt-ai=["']1["']/i.test(attrs) ? "ai" : "manual";
      const text = stripRadarHtmlTags(inner);
      if (text) {
        const li = extractRadarInlineLinkAndPage(inner);
        recordHighlight(sn, text, { pageLabel: li.pageLabel, linkUrl: li.linkUrl, origin });
      }
    }

    // 4. Inline Taxonomy Triage / Note-Taker marks, colored spans, and underlines
    const tdColorProp = ["text", "decoration", "color"].join("-");
    const inlinePatterns = [
      { re: /<mark\b([^>]*\bclass=["']([^"']+)["'][^>]*)>([\s\S]*?)<\/mark>/gi, kind: "mark" },
      { re: /<span\b([^>]*\bstyle=["'](?:[^"']*;)?\s*background-color:\s*([^"';]+)[^"']*["'][^>]*)>([\s\S]*?)<\/span>/gi, kind: "bg" },
      { re: /<span\b([^>]*\bstyle=["'](?:[^"']*;)?\s*color:\s*([^"';]+)[^"']*["'][^>]*)>([\s\S]*?)<\/span>/gi, kind: "text" },
      { re: new RegExp(`<u\\b([^>]*\\bstyle=["'](?:[^"']*;)?\\s*${tdColorProp}:\\s*([^"';]+)[^"']*["'][^>]*)>([\\s\\S]*?)<\\/u>`, "gi"), kind: "underline" },
    ];
    for (let i = 0; i < lines.length; i++) {
      if (handledLineIdx.has(i)) continue;
      const line = lines[i];
      if (!line || (!line.includes("<span") && !line.includes("<mark") && !line.includes("<u "))) continue;
      for (const pat of inlinePatterns) {
        pat.re.lastIndex = 0;
        let m;
        while ((m = pat.re.exec(line)) !== null) {
          const fullAttrs = m[1] || "";
          if (/\bdata-tnt-slot=["']?[1-9]/.test(fullAttrs)) continue; // already counted above
          const token = m[2] || "";
          const inner = m[3] || "";
          const text = stripRadarHtmlTags(inner);
          if (!text || text.length < 4) continue;
          const isAiInline = /\bdata-tnt-ai=["']1["']/i.test(fullAttrs);
          let slot = null;
          if (pat.kind === "mark") {
            const markCls = token.split(/\s+/).find((c) => /^hl-/i.test(c)) || "";
            if (!markCls) continue;
            slot = matchColorOrClassToSlot("", markCls, slotsArr);
          } else {
            const hex = parseLooseColorToHex(token);
            if (!hex) continue;
            if (!isAiInline) {
              if (pat.kind === "bg" && isNeutralIgnoredColor(hex, { forBackground: true })) continue;
              if (pat.kind === "text" && isNeutralIgnoredColor(hex, { forInlineText: true })) continue;
              if (pat.kind === "underline" && isNeutralIgnoredColor(hex)) continue;
            }
            slot = matchColorOrClassToSlot(hex, "", slotsArr);
          }
          if (!slot) continue;
          const origin = isAiInline ? "ai" : "manual";
          const trailing = line.slice(m.index + m[0].length, m.index + m[0].length + 240);
          const li = extractRadarInlineLinkAndPage(`${inner} ${trailing}`);
          recordHighlight(slot.num, text, { pageLabel: li.pageLabel, linkUrl: li.linkUrl, origin });
        }
      }
    }

    const slotTotal = Object.values(slotCounts).reduce((a, b) => a + b, 0);
    const hasAiMarkers = Boolean(
      src.includes("TAXONOMY_TRIAGE_SUMMARY_START") ||
        src.includes("TPT_RUN_LEDGER_V1") ||
        />\s*\[!tnt-[1-9]\]/i.test(src) ||
        /\bdata-tnt-ai=["']1["']/i.test(src)
    );
    const hasSummaryMarkers = Boolean(hasAiMarkers || slotTotal > 0);
    const triageOrigin =
      aiSpanCount > 0 && manualSpanCount > 0
        ? "hybrid"
        : hasAiMarkers || aiSpanCount > 0
        ? "ai"
        : manualSpanCount > 0 || slotTotal > 0
        ? "highlights"
        : "none";

    return {
      slotCounts,
      slotTotal,
      highlights,
      aiSpanCount,
      manualSpanCount,
      hasSummaryMarkers,
      hasAiMarkers,
      triageOrigin,
    };
  }

  /**
   * Formats a single Radar quote into a clean Markdown blockquote with citation & page anchor.
   */
  function formatRadarQuoteCitation(quoteObj, snapshot = null) {
    const q = quoteObj && typeof quoteObj === "object" ? quoteObj : { text: String(quoteObj || "") };
    const text = stripRadarHtmlTags(q.text || q.quote || "").replace(/^[“"]|[”"]$/g, "");
    if (!text) return "";
    const ck = String((snapshot && snapshot.citekey) || "").replace(/^@+/, "").trim();
    const title = String((snapshot && snapshot.title) || "").trim();
    const page = String(q.pageLabel || q.page || "").replace(/^pp?\.?\s*/i, "").trim();
    const refParts = [];
    if (ck) refParts.push(`@${ck}`);
    else if (title) refParts.push(title);
    if (page) refParts.push(`p. ${page}`);
    return refParts.length ? `> "${text}" (${refParts.join(", ")})` : `> "${text}"`;
  }

  /**
   * Formats an active↔neighbor Radar edge into a synthesis-ready Markdown comparison block.
   */
  function formatRadarNeighborComparisonMD(snapshot, neighbor) {
    if (!neighbor || typeof neighbor !== "object") return "";
    const aLabel = String((snapshot && snapshot.displayLabel) || (snapshot && snapshot.citekey ? `@${snapshot.citekey}` : "Active Paper")).trim();
    const bLabel = String(neighbor.label || (neighbor.citekey ? `@${neighbor.citekey}` : neighbor.title || "Neighbor")).trim();
    const edgeType = String(neighbor.edgeType || "Related").trim();
    const lines = [`**${edgeType}:** ${aLabel} ↔ ${bLabel}`];
    if (neighbor.pivot) lines.push(`- **Pivot:** ${neighbor.pivot}`);
    if (neighbor.quoteActive) lines.push(`- **${aLabel}:** ${stripRadarHtmlTags(neighbor.quoteActive)}`);
    if (neighbor.quoteNeighbor) lines.push(`- **${bLabel}:** ${stripRadarHtmlTags(neighbor.quoteNeighbor)}`);
    return lines.join("\n");
  }

  function formatCompactAuthorByline(authors = [], year = "", publication = "") {
    const list = (Array.isArray(authors) ? authors : []).map((a) => String(a || "").trim()).filter(Boolean);
    let authStr = "";
    if (list.length === 1) {
      authStr = list[0].includes(",") ? list[0].split(",")[0].trim() : list[0].split(/\s+/).pop();
    } else if (list.length === 2) {
      const last = (s) => (s.includes(",") ? s.split(",")[0].trim() : s.split(/\s+/).pop());
      authStr = `${last(list[0])} & ${last(list[1])}`;
    } else if (list.length >= 3) {
      const first = list[0].includes(",") ? list[0].split(",")[0].trim() : list[0].split(/\s+/).pop();
      authStr = `${first} et al.`;
    }
    const parts = [];
    if (authStr) parts.push(authStr);
    const yr = String(year || "").trim();
    if (yr) parts.push(yr);
    const pub = String(publication || "").trim();
    if (pub) parts.push(clipSvgLabel(pub, 28));
    return parts.join(" · ");
  }

  function normalizeAuditHealthState(raw) {
    const s = String(raw || "").trim().toLowerCase();
    if (!s) return "unknown";
    if (/healthy|pass|passed|clean|ok|verified|100%/.test(s)) return "healthy";
    if (/warn|warning|review|issue|flag|drift|fail|mismatch|unverified/.test(s)) return "warn";
    return "unknown";
  }

  const RADAR_EDGE_STYLES = {
    "swanson-abc": { edgeType: "Swanson Bridge", kind: "swanson-abc", color: "#38BDF8", dashed: false, priority: 5 },
    contradicts: { edgeType: "Dialectical Clash", kind: "contradicts", color: "#FB7185", dashed: true, priority: 6 },
    friction: { edgeType: "Dialectical Clash", kind: "friction", color: "#FB7185", dashed: true, priority: 5 },
    "gap-resolved": { edgeType: "Gap → Finding", kind: "gap-resolved", color: "#34D399", dashed: false, priority: 4 },
    "gap-partial": { edgeType: "Gap → Finding", kind: "gap-partial", color: "#34D399", dashed: false, priority: 4 },
    "method-twin": { edgeType: "Method Twin", kind: "method-twin", color: "#A78BFA", dashed: false, priority: 3 },
    converges: { edgeType: "Method Twin", kind: "converges", color: "#A78BFA", dashed: false, priority: 3 },
    "shared-lens": { edgeType: "Shared Lens", kind: "shared-lens", color: "#38BDF8", dashed: false, priority: 2 },
    "taxonomy-twin": { edgeType: "Taxonomy Twin", kind: "taxonomy-twin", color: "#A78BFA", dashed: false, priority: 1 },
    "direct-citation": { edgeType: "Citation Link", kind: "direct-citation", color: "#FBBF24", dashed: false, priority: 2 },
  };

  function normalizeRadarEdgeKind(rawKind, rawEdgeType = "") {
    const k = String(rawKind || "").trim().toLowerCase();
    const t = String(rawEdgeType || "").trim().toLowerCase();
    const probe = k || t;
    if (RADAR_EDGE_STYLES[probe]) return RADAR_EDGE_STYLES[probe];
    if (/clash|contradict|friction|conflict/i.test(probe)) return RADAR_EDGE_STYLES.contradicts;
    if (/swanson|bridge|a-b-c/i.test(probe)) return RADAR_EDGE_STYLES["swanson-abc"];
    if (/gap/i.test(probe)) return RADAR_EDGE_STYLES["gap-resolved"];
    if (/method|converg/i.test(probe)) return RADAR_EDGE_STYLES["method-twin"];
    if (/cite|citation/i.test(probe)) return RADAR_EDGE_STYLES["direct-citation"];
    if (/taxonomy|slot/i.test(probe)) return RADAR_EDGE_STYLES["taxonomy-twin"];
    return RADAR_EDGE_STYLES["shared-lens"];
  }

  function normalizeRadarSlotCounts(rawSlotCounts, highlights = null) {
    const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (Array.isArray(rawSlotCounts)) {
      for (let i = 0; i < 9; i++) {
        counts[i] = Math.max(0, Math.round(safeNum(rawSlotCounts[i], 0)));
      }
    } else if (rawSlotCounts && typeof rawSlotCounts === "object") {
      for (let i = 0; i < 9; i++) {
        const key = String(i + 1);
        const val = rawSlotCounts[key] !== undefined ? rawSlotCounts[key] : rawSlotCounts[i + 1];
        counts[i] = Math.max(0, Math.round(safeNum(val, 0)));
      }
    }
    const sum = counts.reduce((a, b) => a + b, 0);
    if (sum === 0 && Array.isArray(highlights) && highlights.length) {
      for (const h of highlights) {
        const sn = Number(h && (h.slot || h.slotNum || h.categorySlot));
        if (Number.isFinite(sn) && sn >= 1 && sn <= 9) {
          counts[sn - 1] += 1;
        }
      }
    }
    return counts;
  }

  function normalizeRadarTier(rawTier) {
    const s = String(rawTier || "").trim();
    if (!s) return { tierKey: "", readingTier: "" };
    if (/tier[\s_-]*1|full[\s_-]*read|🔥/i.test(s)) {
      return { tierKey: "tier1", readingTier: "🔥 Tier 1 · Full Read" };
    }
    if (/tier[\s_-]*2|target/i.test(s)) {
      return { tierKey: "tier2", readingTier: "⚡ Tier 2 · Targeted" };
    }
    if (/tier[\s_-]*3|archive|background|skip|💤/i.test(s)) {
      return { tierKey: "tier3", readingTier: "💤 Tier 3 · Archive" };
    }
    return { tierKey: "custom", readingTier: s };
  }

  function formatCompactRadarDate(isoStr) {
    const s = String(isoStr || "").trim();
    if (!s) return "";
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return s.slice(0, 12);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mo = Math.max(1, Math.min(12, Number(m[2]) || 1));
    const dy = Number(m[3]) || 1;
    return `${months[mo - 1]} ${dy}`;
  }

  function normalizeRadarIdentityTokens(doc) {
    const out = new Set();
    if (!doc || typeof doc !== "object") return out;
    const add = (val) => {
      const s = String(val || "").trim().toLowerCase();
      if (!s) return;
      out.add(s);
      const noAt = s.replace(/^@+/, "");
      if (noAt) out.add(noAt);
      const base = noAt.replace(/\.md$/i, "").replace(/\.pdf$/i, "");
      if (base) out.add(base);
    };
    add(doc.id);
    add(doc.sourceId);
    add(doc.key);
    add(doc.itemKey);
    add(doc.zoteroItemKey);
    add(doc.citekey);
    add(doc.path);
    add(doc.notePath);
    if (doc.path && String(doc.path).includes("/")) {
      add(String(doc.path).slice(String(doc.path).lastIndexOf("/") + 1));
    }
    if (doc.title) {
      const normTitle = String(doc.title).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (normTitle.length >= 6) out.add(`title:${normTitle}`);
    }
    return out;
  }

  function tokenizeRadarText(text) {
    const tokens = new Set();
    const raw = String(text || "").toLowerCase().match(/[a-z][a-z0-9_-]{3,}/g) || [];
    for (const w of raw) {
      if (!STOP_WORDS.has(w)) tokens.add(w);
    }
    return tokens;
  }

  function extractDocQuoteStrings(doc) {
    const out = [];
    if (!doc || typeof doc !== "object") return out;
    if (Array.isArray(doc.highlights)) {
      for (const h of doc.highlights) {
        if (!h) continue;
        const txt = typeof h === "string" ? h : String(h.text || h.quote || h.verbatimQuote || "").trim();
        if (!txt) continue;
        const pg = typeof h === "object" && h.pageLabel ? String(h.pageLabel).trim() : "";
        const slot = typeof h === "object" ? String(h.slot || h.slotNum || "") : "";
        out.push({ text: txt, page: pg, slot });
      }
    }
    if (Array.isArray(doc.quotes)) {
      for (const q of doc.quotes) {
        if (!q) continue;
        const txt = typeof q === "string" ? q : String(q.text || q.quote || q.verbatimQuote || "").trim();
        if (!txt) continue;
        const pg = typeof q === "object" && (q.page || q.pageLabel) ? String(q.page || q.pageLabel).trim() : "";
        const slot = typeof q === "object" ? String(q.slot || q.slotNum || "") : "";
        out.push({ text: txt, page: pg, slot });
      }
    }
    return out;
  }

  function formatRadarQuoteSnippet(quote, pageLabel = "", maxLen = 165) {
    const clean = String(quote || "").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    const clipped = clipSvgLabel(clean, maxLen);
    const pg = String(pageLabel || "").trim();
    if (!pg) return clipped;
    if (/\bp{1,2}\.?\s*[0-9ivxlcdm]+/i.test(clipped)) return clipped;
    return `${clipped} (p. ${pg})`;
  }

  function formatCompactRadarLabel(citekey, title, path = "") {
    const ck = String(citekey || "").replace(/^@+/, "").trim();
    if (ck) {
      if (ck.length <= 15) return `@${ck}`;
      const ayM = /^([A-Za-z][A-Za-z0-9_-]{1,10}(?:19|20)\d{2}(?:[a-z](?![a-z]))?)/.exec(ck);
      if (ayM) return `@${ayM[1]}`;
      return `@${clipSvgLabel(ck, 15)}`;
    }
    const rawTitle = String(title || "").trim();
    if (rawTitle) {
      const cleaned = rawTitle.replace(/\s*[-—–]\s*AI Taxonomy Summary$/i, "").trim();
      return clipSvgLabel(cleaned || rawTitle, 16);
    }
    const p = String(path || "").trim();
    if (p) {
      const base = p.split("/").pop().replace(/\.md$/i, "").replace(/\.pdf$/i, "");
      return clipSvgLabel(base, 16);
    }
    return "Paper";
  }

  function cosineSlotVector(a, b) {
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < 9; i++) {
      const va = safeNum(a[i], 0);
      const vb = safeNum(b[i], 0);
      dot += va * vb;
      magA += va * va;
      magB += vb * vb;
    }
    if (magA <= 0 || magB <= 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  function computePaperRadarSnapshot(
    activeDoc,
    {
      corpusItems = [],
      constellationEdges = [],
      activeObjectives = [],
      taxonomy = null,
      runHistory = null,
      maxNeighbors = 5,
      notebookLMLedger = null,
    } = {}
  ) {
    const slotsArr = normalizePaletteSlots(taxonomy && taxonomy.slots ? taxonomy.slots : taxonomy || DEFAULT_SLOTS);
    const limit = Math.max(1, Math.min(8, Math.round(safeNum(maxNeighbors, 5))));
    const catalogLimit = Math.max(limit, 12);

    if (!activeDoc || typeof activeDoc !== "object") {
      return {
        isTriaged: false,
        triageOrigin: "none",
        id: "",
        key: "",
        itemKey: "",
        path: "",
        title: "",
        citekey: "",
        displayLabel: "No Active Paper",
        fileKind: "",
        authors: [],
        authorByline: "",
        year: "",
        publication: "",
        doi: "",
        thesis: "",
        methods: "",
        openGaps: "",
        auditHealth: "",
        auditHealthState: "unknown",
        readingTier: "",
        tierKey: "",
        latestRunVersion: "",
        latestRunDate: "",
        latestRunModel: "",
        latestRunBadge: "",
        runCount: 0,
        verifiedCount: 0,
        slotCounts: [0, 0, 0, 0, 0, 0, 0, 0, 0],
        slotTotal: 0,
        slotBreakdown: slotsArr.map((s) => ({
          num: String(s.num),
          name: s.name,
          hex: s.hex,
          label: s.label,
          count: 0,
          pct: 0,
        })),
        dominantSlot: null,
        highlights: [],
        objectiveAlignments: [],
        objectiveDriftWarning: { drifted: false, driftedObjectiveNames: [], reason: "" },
        notebookLMStatus: "unknown",
        coverage: {
          summary: false,
          visualBook: false,
          notebookLM: false,
          notebookLMStale: false,
          constellation: false,
          sourcePdf: false,
        },
        egoNeighbors: [],
        allEgoNeighbors: [],
        totalNeighborCount: 0,
        edgeKindCounts: {},
        neighborSource: "none",
        constellationEdgeCount: 0,
        zoteroUri: "",
        zoteroItemKey: "",
        zoteroGroupID: null,
        visualBookPath: "",
        sourcePdfPath: "",
      };
    }

    const runsRaw = Array.isArray(runHistory)
      ? runHistory
      : Array.isArray(activeDoc.runHistory)
      ? activeDoc.runHistory
      : [];
    const runs = runsRaw.filter((r) => r && typeof r === "object");
    const latestRun = runs.length ? runs[runs.length - 1] : null;

    const slotCounts = normalizeRadarSlotCounts(
      activeDoc.slotCounts || (latestRun && latestRun.bySlot) || null,
      activeDoc.highlights || activeDoc.quotes || null
    );
    const slotTotal = slotCounts.reduce((a, b) => a + b, 0);

    const tierInfo = normalizeRadarTier(activeDoc.readingTier || (latestRun && latestRun.readingTier) || "");
    const rawVer = String(
      activeDoc.latestRunVersion ||
        (latestRun && latestRun.version) ||
        (runs.length ? `v${runs.length}` : "")
    ).trim();
    const latestRunVersion = rawVer ? (/^v/i.test(rawVer) ? rawVer : `v${rawVer}`) : "";
    const latestRunDate = String(
      activeDoc.latestRunDate || (latestRun && latestRun.timestampISO) || ""
    ).trim();
    const latestRunModel = String(
      activeDoc.latestRunModel || (latestRun && latestRun.model) || ""
    ).trim();
    const compactDate = formatCompactRadarDate(latestRunDate);
    const latestRunBadge =
      latestRunVersion && compactDate
        ? `${latestRunVersion} · ${compactDate}`
        : latestRunVersion || (compactDate ? `v1 · ${compactDate}` : "");

    const rawHighlights = Array.isArray(activeDoc.highlights) ? activeDoc.highlights : [];
    const normalizedHighlights = rawHighlights
      .map((h) => {
        if (!h) return null;
        if (typeof h === "string") {
          const txt = h.trim();
          return txt ? { slot: "", text: txt, pageLabel: "", linkUrl: "", origin: "manual", reason: "" } : null;
        }
        const txt = String(h.text || h.quote || h.verbatimQuote || "").trim();
        if (!txt) return null;
        return {
          slot: String(h.slot || h.slotNum || h.categorySlot || "").trim(),
          text: txt,
          pageLabel: String(h.pageLabel || h.page || "").trim(),
          linkUrl: String(h.linkUrl || h.url || "").trim(),
          origin: h.origin === "ai" ? "ai" : "manual",
          reason: String(h.reason || "").trim(),
        };
      })
      .filter(Boolean);

    const explicitVerified = safeNum(activeDoc.verifiedCount, NaN);
    const runVerified = latestRun ? safeNum(latestRun.pass1Verified, NaN) : NaN;
    const verifiedCount = Number.isFinite(explicitVerified) && explicitVerified > 0
      ? Math.round(explicitVerified)
      : Number.isFinite(runVerified) && runVerified > 0
      ? Math.round(runVerified)
      : Math.max(slotTotal, normalizedHighlights.length);

    const runCount = Math.max(
      runs.length,
      Math.round(safeNum(activeDoc.runCount, 0)),
      latestRunVersion ? 1 : 0
    );

    const isTriaged = Boolean(
      activeDoc.isTriaged === true ||
        tierInfo.readingTier ||
        verifiedCount > 0 ||
        slotTotal > 0 ||
        runCount > 0
    );

    const triageOrigin = (() => {
      const explicit = String(activeDoc.triageOrigin || "").trim().toLowerCase();
      if (["ai", "hybrid", "highlights", "none"].includes(explicit)) return explicit;
      if (!isTriaged) return "none";
      const hasAi = Boolean(
        runCount > 0 ||
          tierInfo.readingTier ||
          activeDoc.hasAiMarkers ||
          normalizedHighlights.some((h) => h.origin === "ai")
      );
      const hasManual = normalizedHighlights.some((h) => h.origin === "manual");
      if (hasAi && hasManual) return "hybrid";
      if (hasAi) return "ai";
      return slotTotal > 0 || normalizedHighlights.length > 0 ? "highlights" : "ai";
    })();

    const slotBreakdown = slotsArr.map((s, idx) => {
      const count = slotCounts[idx] || 0;
      const pct = slotTotal > 0 ? Math.round((count / slotTotal) * 1000) / 10 : 0;
      return {
        num: String(s.num),
        name: s.name,
        hex: s.hex,
        label: s.label,
        count,
        pct,
      };
    });
    let dominantSlot = null;
    for (const sb of slotBreakdown) {
      if (sb.count > 0 && (!dominantSlot || sb.count > dominantSlot.count)) {
        dominantSlot = sb;
      }
    }

    // Objective Alignments (also uses abstract/thesis/methods/openGaps for pre-triage screening)
    const normObjectives = normalizeCommandCenterObjectives(activeObjectives).filter((o) => !o.archived);
    const docExplicitLenses = new Set(
      [
        ...(Array.isArray(activeDoc.lenses) ? activeDoc.lenses : []),
        ...(Array.isArray(activeDoc.matchedLenses) ? activeDoc.matchedLenses : []),
        ...(Array.isArray(activeDoc.lensHits) ? activeDoc.lensHits : []),
        ...(latestRun && Array.isArray(latestRun.lensHits) ? latestRun.lensHits : []),
      ]
        .map((x) => String(x || "").trim().toLowerCase())
        .filter(Boolean)
    );
    const docQuotes = extractDocQuoteStrings(activeDoc);
    const thesis = clipSvgLabel(String(activeDoc.thesis || "").replace(/\s+/g, " ").trim(), 320);
    const methods = clipSvgLabel(String(activeDoc.methods || "").replace(/\s+/g, " ").trim(), 320);
    const openGaps = clipSvgLabel(String(activeDoc.openGaps || "").replace(/\s+/g, " ").trim(), 320);
    const abstractText = String(activeDoc.abstract || "").trim();

    const docCorpusBlob = [
      String(activeDoc.title || ""),
      abstractText,
      thesis,
      methods,
      openGaps,
      String(activeDoc.text || ""),
      String(activeDoc.summary || ""),
      ...(Array.isArray(activeDoc.tags) ? activeDoc.tags.map((t) => String(t || "")) : []),
      ...docQuotes.map((q) => q.text),
      ...[...docExplicitLenses],
    ]
      .join(" ")
      .toLowerCase();
    const docTokens = tokenizeRadarText(docCorpusBlob);

    const docExplicitLensesArr = Array.from(docExplicitLenses);
    const objectiveAlignments = [];
    for (const obj of normObjectives) {
      const lenses = Array.isArray(obj.lensEntries) ? obj.lensEntries : [];
      const matchedLenses = [];
      let lensScoreSum = 0;

      for (const lens of lenses) {
        const lName = String(lens.name || "").trim();
        if (!lName) continue;
        const lLow = lName.toLowerCase();
        const exactHit =
          docExplicitLenses.has(lLow) ||
          docExplicitLensesArr.some((dl) => dl.includes(lLow) || lLow.includes(dl)) ||
          docCorpusBlob.includes(lLow);
        if (exactHit) {
          matchedLenses.push(lName);
          lensScoreSum += 1;
          continue;
        }
        const kw = tokenizeRadarText(`${lName} ${lens.description || ""}`);
        if (kw.size > 0) {
          let hits = 0;
          for (const tok of kw) {
            if (docTokens.has(tok)) hits += 1;
          }
          const ratio = hits / Math.min(kw.size, 5);
          if (hits >= 2 || ratio >= 0.45) {
            matchedLenses.push(lName);
            lensScoreSum += Math.min(1, 0.55 + ratio * 0.45);
          }
        }
      }

      let scorePct = 0;
      if (lenses.length > 0) {
        scorePct = Math.round(Math.min(100, (lensScoreSum / lenses.length) * 100));
      } else {
        const objKw = tokenizeRadarText(`${obj.name} ${obj.objective || ""} ${obj.studyTag || ""}`);
        if (objKw.size > 0) {
          let hits = 0;
          for (const tok of objKw) {
            if (docTokens.has(tok)) hits += 1;
          }
          if (hits >= 2) {
            scorePct = Math.round(Math.min(100, (hits / Math.min(objKw.size, 6)) * 100));
          }
        }
      }

      const tagMatch =
        obj.studyTag &&
        Array.isArray(activeDoc.tags) &&
        activeDoc.tags.some((t) => String(t || "").toLowerCase().includes(obj.studyTag.toLowerCase()));
      if (tagMatch && scorePct < 55) scorePct = 55;

      if (scorePct > 0 || matchedLenses.length > 0) {
        objectiveAlignments.push({
          id: obj.id,
          name: obj.name,
          color: obj.color || DEFAULT_OBJECTIVE_COLOR,
          scorePct: Math.max(15, Math.min(100, scorePct)),
          matchedLenses,
          totalLenses: lenses.length,
        });
      }
    }
    objectiveAlignments.sort(
      (a, b) =>
        b.scorePct - a.scorePct ||
        b.matchedLenses.length - a.matchedLenses.length ||
        a.name.localeCompare(b.name)
    );

    // Objective Drift Detection (checks aligned objectives for saved hash drift or newer updatedAt)
    const objById = new Map(normObjectives.map((o) => [o.id, o]));
    const latestRunTs = latestRunDate ? Date.parse(latestRunDate) : NaN;
    const driftedObjectiveNames = [];
    if (isTriaged) {
      for (const oa of objectiveAlignments) {
        const obj = objById.get(oa.id);
        if (!obj) continue;
        const hashDrifted = Boolean(obj.lastSavedHash && isObjectiveDrifted(obj));
        const objUpdatedTs = obj.updatedAt ? Date.parse(obj.updatedAt) : NaN;
        const newerThanRun = Number.isFinite(latestRunTs) && Number.isFinite(objUpdatedTs) && objUpdatedTs > latestRunTs;
        if (hashDrifted || newerThanRun) {
          driftedObjectiveNames.push(obj.name);
        }
      }
    }
    const objectiveDriftWarning = {
      drifted: driftedObjectiveNames.length > 0,
      driftedObjectiveNames,
      reason: driftedObjectiveNames.length
        ? `Aligned objective${driftedObjectiveNames.length === 1 ? "" : "s"} updated: ${driftedObjectiveNames.join(", ")}`
        : "",
    };

    // Group-aware Zotero URI builder helper
    const resolveUri = (itemKeyVal, groupIDVal, explicitUri = "") => {
      const exp = String(explicitUri || "").trim();
      if (exp) return exp;
      const ik = String(itemKeyVal || "").trim();
      if (!ik || ik.startsWith("@") || ik.includes("/") || ik.includes(".")) return "";
      const gid = groupIDVal != null && String(groupIDVal).trim() !== "" ? String(groupIDVal).trim() : "";
      const prefix = gid ? `groups/${gid}` : "library";
      return buildZoteroItemUri(prefix, ik, { action: "select" });
    };

    const docZoteroKey = String(activeDoc.zoteroItemKey || activeDoc.itemKey || "").trim();
    const docGroupID = activeDoc.zoteroGroupID != null ? activeDoc.zoteroGroupID : null;
    const docZoteroUri = resolveUri(docZoteroKey, docGroupID, activeDoc.zoteroUri);

    // Ego-Constellation Neighbors with identity-token deduplication
    const selfTokens = normalizeRadarIdentityTokens(activeDoc);
    const matchesSelf = (candObj) => {
      if (!candObj) return false;
      if (typeof candObj === "string") {
        const low = candObj.trim().toLowerCase().replace(/^@+/, "");
        return Boolean(low && (selfTokens.has(low) || selfTokens.has(`@${low}`)));
      }
      const cToks = normalizeRadarIdentityTokens(candObj);
      for (const t of cToks) {
        if (selfTokens.has(t)) return true;
      }
      return false;
    };

    const neighborEntries = [];
    const putNeighbor = (nb) => {
      if (!nb) return;
      const nbTokens = normalizeRadarIdentityTokens(nb);
      if (!nbTokens.size) return;
      let existingIdx = -1;
      for (let i = 0; i < neighborEntries.length; i++) {
        const eToks = neighborEntries[i].tokens;
        for (const t of nbTokens) {
          if (eToks.has(t)) {
            existingIdx = i;
            break;
          }
        }
        if (existingIdx !== -1) break;
      }
      if (existingIdx === -1) {
        neighborEntries.push({ nb, tokens: nbTokens });
        return;
      }
      const prev = neighborEntries[existingIdx].nb;
      const replace =
        (nb.source === "constellation" && prev.source !== "constellation") ||
        (nb.source === prev.source && (nb._priority > prev._priority || (nb._priority === prev._priority && nb.score > prev.score)));
      const winner = replace ? nb : prev;
      const loser = replace ? prev : nb;
      // Preserve missing identifiers/metadata from the secondary match
      const merged = Object.assign({}, winner, {
        itemKey: winner.itemKey || loser.itemKey || "",
        path: winner.path || loser.path || "",
        citekey: winner.citekey || loser.citekey || "",
        zoteroUri: winner.zoteroUri || loser.zoteroUri || "",
        zoteroGroupID: winner.zoteroGroupID != null ? winner.zoteroGroupID : loser.zoteroGroupID != null ? loser.zoteroGroupID : null,
        sharedLenses: winner.sharedLenses && winner.sharedLenses.length ? winner.sharedLenses : loser.sharedLenses || [],
      });
      const mergedTokens = new Set([...neighborEntries[existingIdx].tokens, ...nbTokens]);
      neighborEntries[existingIdx] = { nb: merged, tokens: mergedTokens };
    };

    // Priority 1: Live Constellation edges (pre-oriented OR raw discoveryEdges)
    const rawEdges = Array.isArray(constellationEdges) ? constellationEdges : [];
    for (const e of rawEdges) {
      if (!e || typeof e !== "object") continue;
      const style = normalizeRadarEdgeKind(e.kind || e.edgeKind, e.edgeType || e.title);

      const isOriented =
        e.neighborKey !== undefined ||
        e.neighborCitekey !== undefined ||
        e.quoteNeighbor !== undefined ||
        (e.sourceA === undefined && e.sourceB === undefined && (e.citekey || e.title || e.path || e.itemKey || e.key));

      if (isOriented) {
        const cand = {
          id: String(e.id || e.neighborId || e.itemKey || e.path || e.citekey || "").trim(),
          key: String(e.key || e.neighborKey || e.itemKey || e.citekey || "").trim(),
          itemKey: String(e.itemKey || e.zoteroItemKey || "").trim(),
          path: String(e.path || e.notePath || "").trim(),
          citekey: String(e.citekey || e.neighborCitekey || "").replace(/^@+/, "").trim(),
          title: String(e.title || e.neighborTitle || "").trim(),
        };
        if (matchesSelf(cand)) continue;
        const label = formatCompactRadarLabel(cand.citekey, cand.title, cand.path);
        const pageA = String(e.pageActive || e.pageA || "").trim();
        const pageB = String(e.pageNeighbor || e.pageB || "").trim();
        const qA = formatRadarQuoteSnippet(e.quoteActive || e.quoteA || e.summary || "", pageA);
        const qB = formatRadarQuoteSnippet(e.quoteNeighbor || e.quoteB || e.summary || "", pageB);
        const nbGroupID = e.zoteroGroupID != null ? e.zoteroGroupID : docGroupID;
        putNeighbor({
          id: cand.id || label,
          key: cand.key || cand.citekey || cand.path,
          itemKey: cand.itemKey,
          path: cand.path,
          citekey: cand.citekey,
          title: cand.title || label,
          label,
          edgeType: String(e.edgeType || style.edgeType),
          kind: style.kind,
          color: validHex(e.color, style.color),
          dashed: e.dashed !== undefined ? Boolean(e.dashed) : style.dashed,
          score: Math.round(safeNum(e.score, 0.85) * 1000) / 1000,
          source: "constellation",
          quoteActive: qA || String(e.summary || style.edgeType),
          quoteNeighbor: qB || String(e.summary || style.edgeType),
          pageActive: pageA,
          pageNeighbor: pageB,
          summary: String(e.summary || "").trim(),
          pivot: String(e.pivot || e.pivotB || "").trim(),
          sharedLenses: Array.isArray(e.sharedLenses) ? e.sharedLenses.slice() : [],
          zoteroGroupID: nbGroupID,
          zoteroUri: resolveUri(cand.itemKey, nbGroupID, e.zoteroUri),
          _priority: style.priority,
        });
        continue;
      }

      const sideA = {
        id: e.sourceA,
        sourceId: e.sourceA,
        citekey: e.sourceACitekey || e.citekeyA,
        title: e.sourceATitle || e.titleA,
        path: e.sourceAPath || e.pathA,
        itemKey: e.sourceAItemKey || e.itemKeyA,
      };
      const sideB = {
        id: e.sourceB,
        sourceId: e.sourceB,
        citekey: e.sourceBCitekey || e.citekeyB,
        title: e.sourceBTitle || e.titleB,
        path: e.sourceBPath || e.pathB,
        itemKey: e.sourceBItemKey || e.itemKeyB,
      };
      const aIsSelf = matchesSelf(sideA);
      const bIsSelf = matchesSelf(sideB);
      if (!aIsSelf && !bIsSelf) continue;
      if (aIsSelf && bIsSelf) continue;
      const other = aIsSelf ? sideB : sideA;
      const pageA = String(aIsSelf ? e.pageA || e.pageActive || "" : e.pageB || e.pageActive || "").trim();
      const pageB = String(aIsSelf ? e.pageB || e.pageNeighbor || "" : e.pageA || e.pageNeighbor || "").trim();
      const rawQA = aIsSelf ? e.quoteA || e.quoteActive || "" : e.quoteB || e.quoteActive || "";
      const rawQB = aIsSelf ? e.quoteB || e.quoteNeighbor || "" : e.quoteA || e.quoteNeighbor || "";
      const ck = String(other.citekey || "").replace(/^@+/, "").trim();
      const label = formatCompactRadarLabel(ck, other.title, other.path);
      const nbGroupID = e.zoteroGroupID != null ? e.zoteroGroupID : docGroupID;
      putNeighbor({
        id: String(other.id || other.itemKey || other.path || ck || label).trim(),
        key: String(other.itemKey || ck || other.path || other.id || "").trim(),
        itemKey: String(other.itemKey || "").trim(),
        path: String(other.path || "").trim(),
        citekey: ck,
        title: String(other.title || label).trim(),
        label,
        edgeType: style.edgeType,
        kind: style.kind,
        color: style.color,
        dashed: style.dashed,
        score: Math.round(safeNum(e.score, 0.8) * 1000) / 1000,
        source: "constellation",
        quoteActive: formatRadarQuoteSnippet(rawQA, pageA) || String(e.summary || style.edgeType),
        quoteNeighbor: formatRadarQuoteSnippet(rawQB, pageB) || String(e.summary || style.edgeType),
        pageActive: pageA,
        pageNeighbor: pageB,
        summary: String(e.summary || "").trim(),
        pivot: String(e.pivotB || e.pivot || "").trim(),
        sharedLenses: [],
        zoteroGroupID: nbGroupID,
        zoteroUri: resolveUri(other.itemKey, nbGroupID, ""),
        _priority: style.priority,
      });
    }

    const constellationCount = neighborEntries.length;

    // Priority 2: Graceful Standalone Fallback across corpusItems
    const fallbackTarget = Math.max(limit, 8);
    if (neighborEntries.length < fallbackTarget && Array.isArray(corpusItems) && corpusItems.length) {
      const activeTags = new Set(
        (Array.isArray(activeDoc.tags) ? activeDoc.tags : [])
          .map((t) => String(t || "").replace(/^#/, "").trim().toLowerCase())
          .filter((t) => t && !/^triage-tier|^ai-summary|^coder-/.test(t))
      );
      const activeLensSet = new Set(
        [
          ...docExplicitLenses,
          ...objectiveAlignments.flatMap((oa) => oa.matchedLenses.map((l) => l.toLowerCase())),
        ].filter(Boolean)
      );

      const fallbackCandidates = [];
      for (const item of corpusItems) {
        if (!item || typeof item !== "object") continue;
        if (matchesSelf(item)) continue;
        const itemSlots = normalizeRadarSlotCounts(item.slotCounts, item.highlights || item.quotes);
        const itemQuotes = extractDocQuoteStrings(item);
        const itemLenses = new Set(
          [
            ...(Array.isArray(item.lenses) ? item.lenses : []),
            ...(Array.isArray(item.matchedLenses) ? item.matchedLenses : []),
            ...(Array.isArray(item.lensHits) ? item.lensHits : []),
          ]
            .map((x) => String(x || "").trim().toLowerCase())
            .filter(Boolean)
        );
        const itemTags = new Set(
          (Array.isArray(item.tags) ? item.tags : [])
            .map((t) => String(t || "").replace(/^#/, "").trim().toLowerCase())
            .filter((t) => t && !/^triage-tier|^ai-summary|^coder-/.test(t))
        );
        const itemTokens = tokenizeRadarText(
          `${item.title || ""} ${item.text || ""} ${itemQuotes.map((q) => q.text).join(" ")} ${[...itemLenses, ...itemTags].join(" ")}`
        );

        const sharedLenses = [...activeLensSet].filter((l) => itemLenses.has(l));
        const sharedTags = [...activeTags].filter((t) => itemTags.has(t));
        let sharedTokCount = 0;
        const sharedToks = [];
        for (const tok of docTokens) {
          if (itemTokens.has(tok)) {
            sharedTokCount += 1;
            if (sharedToks.length < 4) sharedToks.push(tok);
          }
        }
        const unionTok = Math.max(1, docTokens.size + itemTokens.size - sharedTokCount);
        const tokJaccard = sharedTokCount / unionTok;
        const lensSim =
          activeLensSet.size && itemLenses.size
            ? sharedLenses.length / Math.max(1, Math.min(activeLensSet.size, itemLenses.size))
            : 0;
        const tagSim =
          activeTags.size && itemTags.size
            ? sharedTags.length / Math.max(1, Math.min(activeTags.size, itemTags.size))
            : 0;
        const slotCos = cosineSlotVector(slotCounts, itemSlots);

        const combined = lensSim * 0.42 + slotCos * 0.28 + Math.max(tagSim, tokJaccard) * 0.30;
        if (combined < 0.08 && sharedLenses.length === 0 && sharedTags.length === 0 && sharedTokCount < 2) {
          continue;
        }

        const activeHasGap = slotCounts[6] > 0 && (itemSlots[3] > 0 || itemSlots[0] > 0);
        const neighborHasGap = itemSlots[6] > 0 && (slotCounts[3] > 0 || slotCounts[0] > 0);
        const hasGapFinding = (activeHasGap || neighborHasGap) && (sharedLenses.length > 0 || sharedTokCount >= 2);
        const hasMethodTwin =
          slotCounts[5] > 0 && itemSlots[5] > 0 && (slotCounts[5] >= 2 || itemSlots[5] >= 2) && (sharedLenses.length > 0 || slotCos >= 0.45);
        const style = hasGapFinding
          ? RADAR_EDGE_STYLES["gap-resolved"]
          : hasMethodTwin
          ? RADAR_EDGE_STYLES["method-twin"]
          : sharedLenses.length > 0 || sharedTags.length > 0
          ? RADAR_EDGE_STYLES["shared-lens"]
          : RADAR_EDGE_STYLES["taxonomy-twin"];

        const pickQuote = (qList, preferredSlots, fallbackText) => {
          for (const ps of preferredSlots) {
            const found = qList.find((q) => String(q.slot) === String(ps));
            if (found) return formatRadarQuoteSnippet(found.text, found.page);
          }
          if (qList.length) return formatRadarQuoteSnippet(qList[0].text, qList[0].page);
          return fallbackText;
        };

        const overlapSummary = sharedLenses.length
          ? `Shared lens: ${sharedLenses.slice(0, 2).join(", ")}`
          : sharedTags.length
          ? `Shared tags: ${sharedTags.slice(0, 3).map((t) => `#${t}`).join(", ")}`
          : sharedToks.length
          ? `Shared terms: ${sharedToks.join(", ")}`
          : `Taxonomy coding cosine ${(slotCos * 100).toFixed(0)}%`;

        const activePreferredSlots = hasGapFinding
          ? activeHasGap
            ? ["7", "4", "1"]
            : ["4", "1", "7"]
          : hasMethodTwin
          ? ["6", "3"]
          : ["4", "1"];
        const neighborPreferredSlots = hasGapFinding
          ? activeHasGap
            ? ["4", "1", "7"]
            : ["7", "4", "1"]
          : hasMethodTwin
          ? ["6", "3"]
          : ["4", "1"];

        const ck = String(item.citekey || "").replace(/^@+/, "").trim();
        const rawItemKey = String(item.itemKey || "").trim();
        const resolvedZotKey = String(
          item.zoteroItemKey ||
            item.parentKey ||
            (rawItemKey && !rawItemKey.startsWith("@") ? rawItemKey : "")
        ).trim();
        const nbGroupID = item.zoteroGroupID != null ? item.zoteroGroupID : docGroupID;
        const label = formatCompactRadarLabel(ck, item.title, item.path);
        fallbackCandidates.push({
          id: String(item.id || resolvedZotKey || item.path || ck || label).trim(),
          key: String(resolvedZotKey || item.key || ck || item.path || "").trim(),
          itemKey: resolvedZotKey,
          path: String(item.path || "").trim(),
          citekey: ck,
          title: String(item.title || label).trim(),
          label,
          edgeType: style.edgeType,
          kind: style.kind,
          color: style.color,
          dashed: style.dashed,
          score: Math.round(combined * 1000) / 1000,
          source: "fallback",
          quoteActive: pickQuote(docQuotes, activePreferredSlots, overlapSummary),
          quoteNeighbor: pickQuote(itemQuotes, neighborPreferredSlots, overlapSummary),
          pageActive: "",
          pageNeighbor: "",
          summary: overlapSummary,
          pivot: sharedLenses[0] || sharedTags[0] || sharedToks[0] || "",
          sharedLenses,
          zoteroGroupID: nbGroupID,
          zoteroUri: resolveUri(resolvedZotKey, nbGroupID, item.zoteroUri),
          _priority: style.priority,
        });
      }

      fallbackCandidates.sort((a, b) => b.score - a.score || b._priority - a._priority || a.label.localeCompare(b.label));
      for (const fc of fallbackCandidates) {
        if (neighborEntries.length >= fallbackTarget) break;
        putNeighbor(fc);
      }
    }

    const allEgoNeighbors = neighborEntries
      .map((entry) => entry.nb)
      .sort((a, b) => {
        const srcA = a.source === "constellation" ? 1 : 0;
        const srcB = b.source === "constellation" ? 1 : 0;
        if (srcB !== srcA) return srcB - srcA;
        if (b._priority !== a._priority) return b._priority - a._priority;
        if (b.score !== a.score) return b.score - a.score;
        return a.label.localeCompare(b.label);
      })
      .slice(0, catalogLimit)
      .map(({ _priority, ...clean }) => clean);

    const egoNeighbors = allEgoNeighbors.slice(0, limit);
    const edgeKindCounts = {};
    for (const nb of allEgoNeighbors) {
      edgeKindCounts[nb.kind] = (edgeKindCounts[nb.kind] || 0) + 1;
    }

    const hasConst = egoNeighbors.some((n) => n.source === "constellation");
    const hasFall = egoNeighbors.some((n) => n.source === "fallback");
    const neighborSource =
      hasConst && hasFall ? "hybrid" : hasConst ? "constellation" : hasFall ? "fallback" : "none";

    const cleanCitekey = String(activeDoc.citekey || "").replace(/^@+/, "").trim();
    const title = String(activeDoc.title || cleanCitekey || activeDoc.path || "Untitled Paper").trim();
    const authors = (Array.isArray(activeDoc.authors) ? activeDoc.authors : [])
      .map((a) => String(a || "").trim())
      .filter(Boolean);
    const rawYear = String(activeDoc.year || "").trim();
    const yearMatch = /\b(1[89]\d{2}|20\d{2})\b/.exec(rawYear) || /\b(1[89]\d{2}|20\d{2})\b/.exec(cleanCitekey);
    const year = yearMatch ? yearMatch[1] : "";
    const publication = String(activeDoc.publication || "").trim();
    const doi = String(activeDoc.doi || "").trim();
    const authorByline = formatCompactAuthorByline(authors, year, publication);
    const auditHealth = String(activeDoc.auditHealth || "").trim();
    const auditHealthState = normalizeAuditHealthState(auditHealth);

    // NotebookLM sync status against optional ledger
    let notebookLMStatus = "unknown";
    if (notebookLMLedger && typeof notebookLMLedger === "object") {
      const normLedger = normalizeNotebookLMLedger(notebookLMLedger);
      const hashes = normLedger.syncedHashes || {};
      const candidateKeys = [
        getNotebookLMItemKey(activeDoc),
        cleanCitekey ? `@${cleanCitekey}` : "",
        cleanCitekey,
        String(activeDoc.path || "").trim(),
        docZoteroKey,
      ].filter(Boolean);
      let prevHash = "";
      for (const ck of candidateKeys) {
        if (hashes[ck]) {
          prevHash = hashes[ck];
          break;
        }
      }
      if (prevHash) {
        if (normalizedHighlights.length || activeDoc.text || activeDoc.contentHash) {
          const curHash = computeNotebookLMItemHash({
            contentHash: activeDoc.contentHash,
            title,
            citekey: cleanCitekey,
            readingTier: tierInfo.readingTier,
            thesis,
            slotCounts,
            passageCount: verifiedCount,
            highlights: normalizedHighlights,
            text: activeDoc.text || "",
          });
          notebookLMStatus = curHash === prevHash ? "synced" : "stale";
        } else {
          notebookLMStatus = "synced";
        }
      } else {
        notebookLMStatus = "unsynced";
      }
    }

    const visualBookPath = String(activeDoc.visualBookPath || "").trim();
    const sourcePdfPath = String(activeDoc.sourcePdfPath || "").trim();
    const coverage = {
      summary: Boolean(isTriaged && triageOrigin !== "highlights"),
      visualBook: Boolean(visualBookPath),
      notebookLM: notebookLMStatus === "synced",
      notebookLMStale: notebookLMStatus === "stale",
      constellation: constellationCount > 0,
      sourcePdf: Boolean(sourcePdfPath),
    };

    return {
      isTriaged,
      triageOrigin,
      id: String(activeDoc.id || activeDoc.itemKey || activeDoc.path || cleanCitekey || "").trim(),
      key: String(activeDoc.key || activeDoc.itemKey || cleanCitekey || activeDoc.path || "").trim(),
      itemKey: String(activeDoc.itemKey || activeDoc.zoteroItemKey || "").trim(),
      path: String(activeDoc.path || "").trim(),
      title,
      citekey: cleanCitekey,
      displayLabel: formatCompactRadarLabel(cleanCitekey, title, activeDoc.path),
      fileKind: String(activeDoc.fileKind || "").trim(),
      authors,
      authorByline,
      year,
      publication,
      doi,
      thesis,
      methods,
      openGaps,
      auditHealth,
      auditHealthState,
      readingTier: tierInfo.readingTier,
      tierKey: tierInfo.tierKey,
      latestRunVersion,
      latestRunDate,
      latestRunModel,
      latestRunBadge,
      runCount,
      verifiedCount,
      slotCounts,
      slotTotal,
      slotBreakdown,
      dominantSlot,
      highlights: normalizedHighlights,
      objectiveAlignments,
      objectiveDriftWarning,
      notebookLMStatus,
      coverage,
      egoNeighbors,
      allEgoNeighbors,
      totalNeighborCount: allEgoNeighbors.length,
      edgeKindCounts,
      neighborSource,
      constellationEdgeCount: constellationCount,
      zoteroUri: docZoteroUri,
      zoteroItemKey: docZoteroKey,
      zoteroGroupID: docGroupID,
      visualBookPath,
      sourcePdfPath,
    };
  }

  function renderMiniEgoConstellationSVG(
    snapshot,
    { width = 288, height = 186, selectedIndex = 0, theme = "dark", neighborsOverride = null, maxVisible = 5 } = {}
  ) {
    const W = Math.max(220, Math.round(safeNum(width, 288)));
    const H = Math.max(148, Math.round(safeNum(height, 186)));
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const pal = isLight
      ? {
          bg: "#F8FAFC",
          border: "#CBD5E1",
          ringGuide: "#E2E8F0",
          text: "#0F172A",
          muted: "#475569",
          pillBg: "#FFFFFF",
          pillStroke: "#CBD5E1",
          centerAccent: "#0284C7",
          dotStroke: "#0F172A",
        }
      : {
          bg: "#05070A",
          border: "#1E2636",
          ringGuide: "#151D2B",
          text: "#E6EDF7",
          muted: "#8FA1BA",
          pillBg: "#0B0F17",
          pillStroke: "#1E2636",
          centerAccent: "#38BDF8",
          dotStroke: "#FFFFFF",
        };

    const snap = snapshot && typeof snapshot === "object" ? snapshot : computePaperRadarSnapshot(null);
    const cap = Math.max(1, Math.min(8, Math.round(safeNum(maxVisible, 5))));
    const rawPool = Array.isArray(neighborsOverride)
      ? neighborsOverride
      : Array.isArray(snap.egoNeighbors)
      ? snap.egoNeighbors
      : [];
    const neighbors = rawPool.slice(0, cap);
    const n = neighbors.length;
    const selIdx = n > 0 ? Math.max(0, Math.min(n - 1, Math.round(safeNum(selectedIndex, 0)))) : -1;

    const cx = Math.round(W / 2);
    const cy = n >= 5 ? Math.round(H * 0.535) : Math.round(H * 0.505);
    const rawCenterColor = (snap.dominantSlot && validHex(snap.dominantSlot.hex, pal.centerAccent)) || pal.centerAccent;
    const centerColor = isLight && isNearWhiteHex(rawCenterColor) ? pal.centerAccent : rawCenterColor;
    const centerLabel = clipSvgLabel(snap.displayLabel || "Active Paper", 16);
    const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    const sans = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

    const rx = Math.min(Math.round(W * 0.34), Math.max(60, cx - 44));
    const ry = Math.min(Math.round(H * 0.30), Math.max(40, cy - 38));
    const clampX = (x) => Math.max(46, Math.min(W - 46, Math.round(x)));
    const clampY = (y, above = false) => Math.max(above ? 38 : 26, Math.min(H - 34, Math.round(y)));

    let positions = [];
    if (n === 1) {
      positions = [{ x: clampX(cx + rx), y: clampY(cy - Math.round(ry * 0.32)), labelAbove: false }];
    } else if (n === 2) {
      positions = [
        { x: clampX(cx - rx), y: clampY(cy - Math.round(ry * 0.35)), labelAbove: false },
        { x: clampX(cx + rx), y: clampY(cy - Math.round(ry * 0.35)), labelAbove: false },
      ];
    } else if (n === 3) {
      positions = [
        { x: clampX(cx), y: clampY(cy - Math.round(ry * 1.08), true), labelAbove: true },
        { x: clampX(cx - rx), y: clampY(cy + Math.round(ry * 0.78)), labelAbove: false },
        { x: clampX(cx + rx), y: clampY(cy + Math.round(ry * 0.78)), labelAbove: false },
      ];
    } else if (n === 4) {
      positions = [
        { x: clampX(cx - rx), y: clampY(cy - Math.round(ry * 0.86)), labelAbove: false },
        { x: clampX(cx + rx), y: clampY(cy - Math.round(ry * 0.86)), labelAbove: false },
        { x: clampX(cx - Math.round(rx * 0.94)), y: clampY(cy + Math.round(ry * 0.84)), labelAbove: false },
        { x: clampX(cx + Math.round(rx * 0.94)), y: clampY(cy + Math.round(ry * 0.84)), labelAbove: false },
      ];
    } else if (n === 5) {
      positions = [
        { x: clampX(cx), y: clampY(cy - Math.round(ry * 1.12), true), labelAbove: true },
        { x: clampX(cx - rx), y: clampY(cy - Math.round(ry * 0.56)), labelAbove: false },
        { x: clampX(cx + rx), y: clampY(cy - Math.round(ry * 0.56)), labelAbove: false },
        { x: clampX(cx - Math.round(rx * 0.88)), y: clampY(cy + Math.round(ry * 0.84)), labelAbove: false },
        { x: clampX(cx + Math.round(rx * 0.88)), y: clampY(cy + Math.round(ry * 0.84)), labelAbove: false },
      ];
    } else if (n >= 6) {
      const startAngle = -Math.PI / 2;
      const ringRx = Math.min(Math.round(W * 0.35), Math.max(62, cx - 44));
      const ringRy = Math.min(Math.round(H * 0.34), Math.max(44, cy - 38));
      positions = [];
      for (let i = 0; i < n; i++) {
        const ang = startAngle + (i * 2 * Math.PI) / n;
        const above = Math.sin(ang) < -0.55;
        const px = clampX(cx + Math.cos(ang) * ringRx);
        const py = clampY(cy + Math.sin(ang) * ringRy, above);
        positions.push({ x: px, y: py, labelAbove: above });
      }
    }

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXmlAttr(`Mini Ego-Constellation for ${centerLabel}`)}">`,
      `  <title>${escapeHtml(`Mini Ego-Constellation — ${centerLabel}`)}</title>`,
      `  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${pal.bg}" stroke="${pal.border}" stroke-width="1"/>`,
      `  <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(W, H) * 0.24)}" fill="none" stroke="${pal.ringGuide}" stroke-width="1" stroke-dasharray="2 3"/>`,
      `  <circle cx="${cx}" cy="${cy}" r="${Math.round(Math.min(W, H) * 0.43)}" fill="none" stroke="${pal.ringGuide}" stroke-width="1" stroke-dasharray="2 4"/>`,
    ];

    for (let i = 0; i < n; i++) {
      const nb = neighbors[i];
      const pos = positions[i];
      const isSel = i === selIdx;
      const col = validHex(nb.color, "#38BDF8");
      const dashAttr = nb.dashed ? ` stroke-dasharray="4 3"` : "";
      parts.push(
        `  <line x1="${cx}" y1="${cy}" x2="${pos.x}" y2="${pos.y}" stroke="${col}" stroke-width="${isSel ? "2.4" : "1.4"}"${dashAttr} stroke-opacity="${isSel ? "0.96" : "0.62"}" data-edge-index="${i}" data-edge-kind="${escapeXmlAttr(nb.kind || "shared-lens")}"/>`
      );
    }

    const centerPillW = Math.min(W - 24, Math.max(66, Math.round(centerLabel.length * 6.0 + 16)));
    const centerPillY = Math.min(H - 19, cy + 17);
    parts.push(
      `  <g class="tpt-ego-center" data-center-node="true">`,
      `    <circle cx="${cx}" cy="${cy}" r="18" fill="${centerColor}" fill-opacity="0.18" stroke="${centerColor}" stroke-width="1.8"/>`,
      `    <circle cx="${cx}" cy="${cy}" r="6.5" fill="${centerColor}" stroke="${pal.dotStroke}" stroke-width="1.6"/>`,
      `    <rect x="${Math.round(cx - centerPillW / 2)}" y="${centerPillY}" width="${centerPillW}" height="15" rx="4" fill="${pal.pillBg}" fill-opacity="0.92" stroke="${pal.pillStroke}" stroke-width="0.8"/>`,
      `    <text x="${cx}" y="${centerPillY + 10.8}" text-anchor="middle" fill="${pal.text}" font-size="9.5" font-weight="700" font-family="${mono}">${escapeHtml(centerLabel)}</text>`,
      `  </g>`
    );

    for (let i = 0; i < n; i++) {
      const nb = neighbors[i];
      const pos = positions[i];
      const isSel = i === selIdx;
      const col = validHex(nb.color, "#38BDF8");
      const maxChars = n >= 6 ? 12 : 16;
      const lbl = clipSvgLabel(nb.label || nb.citekey || nb.title || `Neighbor ${i + 1}`, maxChars);
      const pillW = Math.min(n >= 6 ? 82 : 96, Math.max(44, Math.round(lbl.length * 5.5 + 11)));
      const pillX = Math.max(4, Math.min(W - pillW - 4, Math.round(pos.x - pillW / 2)));
      const rawPillY = pos.labelAbove ? pos.y - (isSel ? 33 : 29) : pos.y + (isSel ? 17 : 12);
      const pillY = Math.max(3, Math.min(H - 17, rawPillY));
      const aria = `${lbl} — ${nb.edgeType || "Neighbor"}`;

      parts.push(
        `  <g class="tpt-ego-node${isSel ? " is-selected" : ""}" data-neighbor-index="${i}" data-edge-kind="${escapeXmlAttr(nb.kind || "shared-lens")}" role="button" tabindex="0" aria-label="${escapeXmlAttr(aria)}">`,
        `    <circle cx="${pos.x}" cy="${pos.y}" r="17" fill="transparent" data-neighbor-index="${i}"/>`,
        isSel
          ? `    <circle cx="${pos.x}" cy="${pos.y}" r="15" fill="none" stroke="${col}" stroke-opacity="0.28" stroke-width="1.4" data-neighbor-index="${i}"/>`
          : "",
        `    <circle cx="${pos.x}" cy="${pos.y}" r="${isSel ? "12" : "9.5"}" fill="${col}" fill-opacity="${isSel ? "0.32" : "0.18"}" stroke="${col}" stroke-width="${isSel ? "2.1" : "1.3"}" data-neighbor-index="${i}"/>`,
        `    <circle cx="${pos.x}" cy="${pos.y}" r="4.5" fill="${col}" stroke="${pal.dotStroke}" stroke-width="1.3" data-neighbor-index="${i}"/>`,
        `    <rect x="${pillX}" y="${pillY}" width="${pillW}" height="14" rx="4" fill="${pal.pillBg}" fill-opacity="0.92" stroke="${isSel ? col : pal.pillStroke}" stroke-width="${isSel ? "1.1" : "0.7"}" data-neighbor-index="${i}"/>`,
        `    <text x="${Math.round(pillX + pillW / 2)}" y="${pillY + 10.2}" text-anchor="middle" fill="${pal.text}" font-size="${n >= 6 ? "8.2" : "8.9"}" font-weight="${isSel ? "700" : "500"}" font-family="${mono}" data-neighbor-index="${i}">${escapeHtml(lbl)}</text>`,
        `  </g>`
      );
    }

    if (n === 0) {
      parts.push(
        `  <text x="${cx}" y="${H - 14}" text-anchor="middle" fill="${pal.muted}" font-size="9.5" font-family="${sans}">${escapeHtml("Run Constellation or triage peers to link neighbors")}</text>`
      );
    }

    parts.push(`</svg>`);
    return {
      svg: parts.filter(Boolean).join("\n"),
      width: W,
      height: H,
      neighborCount: n,
      selectedIndex: selIdx,
      theme: isLight ? "light" : "dark",
    };
  }

  // ── Wave C1: Living Micro-Study 1-Click Suite Sandbox ──

  const LIVING_MICRO_STUDY_DIR = "_Aporia_Demo_Study";

  function buildLivingMicroStudyFiles(rootFolder) {
    const dir = String(rootFolder || LIVING_MICRO_STUDY_DIR).replace(/^\/+|\/+$/g, "") || LIVING_MICRO_STUDY_DIR;
    return [
      {
        path: `${dir}/00_START_HERE_Micro_Study.md`,
        content: [
          "---",
          "title: Aporia Atelier Living Micro-Study Sandbox",
          "tags: [aporia-demo, micro-study]",
          "---",
          "# Aporia Atelier — 60-Second Living Micro-Study",
          "",
          "This self-contained, zero-PII CC-BY 4.0 sandbox exercises every layer of the Aporia Atelier Scholarly Research Suite:",
          "- **Layer 0/1 (Zotero Desk & Note-Taker):** Open `@rivera2025provenance.md` and `@chen2025verisimilitude.md` to test `Alt+1..9` and `#subcode` chips.",
          "- **Layer 1.5 (Qualitative Studio):** Scan this folder to inspect coded transcripts, analytical memos, co-occurrence, and REFI-QDA `.qdpx` export.",
          "- **Layer 2/3 (Taxonomy Triage & Constellation):** Harvest this folder to inspect Gold cross-PDF links, Swanson bridges via `@kato2024archives`, and contrasting stances.",
          "- **Layer 3.5/4 (Evidence Loom & Citation Provenance):** Audit `Draft_Chapter_With_Citation_Traps.md` to catch deliberate page-mismatch and missing-locator traps, then compile to `.docx`.",
          "",
        ].join("\n"),
      },
      {
        path: `${dir}/@rivera2025provenance.md`,
        content: [
          "---",
          "citekey: rivera2025provenance",
          "title: Institutional Custody and Indexical Trust in Digital Editions",
          "authors: [Rivera, M., Solis, K.]",
          "year: 2025",
          "stance: supporting",
          "tags: [theory/authenticity/indexical, methods/phenomenology/ipa]",
          "---",
          "# Rivera & Solis (2025) — Institutional Custody and Indexical Trust",
          "",
          "> [!tnt-1] Core Thesis",
          "> \"Institutional chain-of-custody records anchor viewer authenticity judgments even when surface pixels remain indistinguishable.\" (p. 14) ^ann-riv14",
          "",
          "> [!tnt-4] Empirical Finding",
          "> - <span class=\"tzs-dot\" style=\"color: #5FB236;\">●</span> \"Curators verified provenance ledgers before assessing stylistic fidelity in 84% of contested acquisitions.\" (p. 22) #provenance/custody/chain ^ann-riv22",
          "",
          "> [!tnt-7] Knowledge Gap",
          "> \"Longitudinal evidence on how collectors reconcile conflicting archival timestamps remains scarce.\" (p. 31) #provenance/custody/oracle-problem",
          "",
        ].join("\n"),
      },
      {
        path: `${dir}/@chen2025verisimilitude.md`,
        content: [
          "---",
          "citekey: chen2025verisimilitude",
          "title: Perceptual Verisimilitude Over Ledger Provenance in Gallery Reception",
          "authors: [Chen, L.]",
          "year: 2025",
          "stance: contrasting",
          "tags: [theory/authenticity/iconic, methods/experimental/eye-tracking]",
          "---",
          "# Chen (2025) — Perceptual Verisimilitude Over Ledger Provenance",
          "",
          "> [!tnt-2] Critical Tension",
          "> \"Gallery visitors privileged spatial lighting and perceptual verisimilitude over cryptographic provenance records during unprompted viewing.\" (p. 48) [Link: Contrasts -> Rivera 2025 p. 14](zotero://open-pdf/library/items/RIVERA25?page=14&annotation=ANNRIV14) #theory/authenticity/iconic",
          "",
          "> [!tnt-4] Empirical Finding",
          "> \"Fixation duration diverged significantly only after didactic wall labels disclosed studio lineage.\" (p. 53) #methods/experimental/eye-tracking",
          "",
        ].join("\n"),
      },
      {
        path: `${dir}/@kato2024archives.md`,
        content: [
          "---",
          "citekey: kato2024archives",
          "title: Framing Didactic Labels as Authenticating Adjuvants",
          "authors: [Kato, H.]",
          "year: 2024",
          "stance: extending",
          "tags: [theory/authenticity/indexical, theory/authenticity/iconic, methods/ethnography]",
          "---",
          "# Kato (2024) — Framing Didactic Labels as Authenticating Adjuvants",
          "",
          "> [!tnt-5] Theoretical Bridge",
          "> \"Didactic wall labels act as an authenticating adjuvant bridging institutional custody records with immediate perceptual reception.\" (p. 19) #provenance/custody/chain #theory/authenticity/iconic",
          "",
        ].join("\n"),
      },
      {
        path: `${dir}/Interview_P01_Coded_Sample.md`,
        content: [
          "---",
          "title: Interview P01 — Archival Curator Field Transcript",
          "participant: P01",
          "tags: [qualitative/interview, provenance/custody/chain]",
          "---",
          "# Interview P01 — Archival Curator Field Transcript",
          "",
          "## [00:00:14] Opening on Provenance Verification",
          "[00:00:14] Curator_P01: <mark class=\"hl-slot-4\" data-tnt-slot=\"4\" data-tnt-subcode=\"provenance/custody/chain\">We always trace the studio ledger before trusting a digital certificate on screen.</mark> #provenance/custody/chain",
          "",
          "[00:01:02] Curator_P01: ==When the wall label is removed, visitors react almost purely to scale and surface luminosity.== #theory/authenticity/iconic",
          "",
          "> [!memo] Emerging Contrast Between Expert Custody and Visitor Reception",
          "> Notice how P01 spontaneously echoes both Rivera (2025) on institutional ledgers and Chen (2025) on unprompted perceptual viewing. #provenance/custody/chain #theory/authenticity/iconic",
          "",
        ].join("\n"),
      },
      {
        path: `${dir}/Memo_Authenticity_Reflexive.md`,
        content: [
          "---",
          "qs_type: analytical-memo",
          "title: Reflexive Memo — Indexical Custody vs Perceptual Verisimilitude",
          "linked_codes: [provenance/custody/chain, theory/authenticity/iconic]",
          "---",
          "# Reflexive Memo — Indexical Custody vs Perceptual Verisimilitude",
          "",
          "Across `[[Interview_P01_Coded_Sample]]`, `[[@rivera2025provenance]]`, and `[[@chen2025verisimilitude]]`, didactic framing (`[[@kato2024archives]]`) mediates whether viewers invoke archival custody or perceptual verisimilitude.",
          "",
        ].join("\n"),
      },
      {
        path: `${dir}/Draft_Chapter_With_Citation_Traps.md`,
        content: [
          "---",
          "title: Sample Draft Section — Authenticity & Framing (Provenance Demo)",
          "---",
          "# Sample Draft Section — Authenticity & Framing",
          "",
          "Empirical archival research underscores that \"Institutional chain-of-custody records anchor viewer authenticity judgments even when surface pixels remain indistinguishable\" [@rivera2025provenance, p. 14]. %% Advisor Note: Expand how this interacts with museum wall labels. %%",
          "",
          "In contrast, gallery studies report that \"Gallery visitors privileged spatial lighting and perceptual verisimilitude over cryptographic provenance records during unprompted viewing\" [@chen2025verisimilitude, p. 99].",
          "",
          "Bridging both traditions, Kato observes that \"Didactic wall labels act as an authenticating adjuvant bridging institutional custody records with immediate perceptual reception\" [@kato2024archives].",
          "",
          "## References",
          "- Chen, L. (2025). Perceptual Verisimilitude Over Ledger Provenance in Gallery Reception.",
          "- Kato, H. (2024). Framing Didactic Labels as Authenticating Adjuvants.",
          "- Rivera, M., & Solis, K. (2025). Institutional Custody and Indexical Trust in Digital Editions.",
          "",
        ].join("\n"),
      },
    ];
  }

  // ── Unified Suite Item-Tree Column Signals (Obsidian & Zotero Parity) ─────
  function computeSuiteColumnSignals(input) {
    const opts = input && typeof input === "object" ? input : {};
    const rawTags = Array.isArray(opts.tags) ? opts.tags : [];
    const noteTags = Array.isArray(opts.noteTags) ? opts.noteTags : [];
    const attTags = Array.isArray(opts.attachmentTags) ? opts.attachmentTags : [];
    const attTitles = Array.isArray(opts.attachmentTitles) ? opts.attachmentTitles : [];
    const tagLows = [...rawTags, ...noteTags]
      .map((t) => String(typeof t === "string" ? t : (t && t.tag) || "").replace(/^#+/, "").trim().toLowerCase())
      .filter(Boolean);
    const attTagLows = attTags
      .map((t) => String(typeof t === "string" ? t : (t && t.tag) || "").replace(/^#+/, "").trim().toLowerCase())
      .filter(Boolean);
    const hasTag = (...cands) => cands.some((c) => tagLows.includes(String(c).toLowerCase()));

    let triageTier = "";
    let triageLabel = "";
    let triageTone = "";
    let triageRank = 0;

    if (
      hasTag("triage-tier-1", "triage-full-read", "phd full read", "full read") ||
      tagLows.some((t) => /(?:triage[-_ ]?)?tier[-_ ]?1(?:[-_ ]|$)/i.test(t))
    ) {
      triageTier = "Full Read";
      triageLabel = "Full";
      triageTone = "is-full";
      triageRank = 40;
    } else if (
      hasTag("triage-tier-2", "triage-skim", "phd skim") ||
      tagLows.some((t) => /(?:triage[-_ ]?)?tier[-_ ]?2(?:[-_ ]|$)/i.test(t))
    ) {
      triageTier = "Targeted Skim";
      triageLabel = "Skim";
      triageTone = "is-skim";
      triageRank = 30;
    } else if (
      hasTag("triage-tier-3", "triage-parked") ||
      tagLows.some((t) => /(?:triage[-_ ]?)?tier[-_ ]?3(?:[-_ ]|$)/i.test(t))
    ) {
      triageTier = "Parked";
      triageLabel = "Park";
      triageTone = "is-park";
      triageRank = 20;
    } else if (
      Boolean(opts.hasRunLedger) ||
      Boolean(opts.hasSummaryNote) ||
      hasTag("ai-first-pass", "ai-summary", "ai-triaged", "ai-note-triaged")
    ) {
      triageTier = "Triaged";
      triageLabel = "Triaged";
      triageTone = "is-triaged";
      triageRank = 25;
    }

    let hasVisualBook = Boolean(opts.hasVisualBook);
    let visualBookKind = String(opts.visualBookKind || "");
    if (!hasVisualBook) {
      const vbTitle = attTitles.find((t) => /visual[\s_-]*(?:book|board)/i.test(String(t || "")));
      if (vbTitle) {
        hasVisualBook = true;
        visualBookKind = /\.svg$/i.test(vbTitle) ? "svg" : (/\.excalidraw/i.test(vbTitle) ? "excal" : "pdf");
      } else if (attTagLows.some((t) => /ai-visual-board|visual[\s_-]*(?:book|board)/i.test(t)) || hasTag("visual book", "visual-book", "ai-visual-board")) {
        hasVisualBook = true;
        visualBookKind = visualBookKind || "pdf";
      }
    }

    const rawProv = String(opts.provenanceStatus || "").trim().toLowerCase();
    const provScoreNum = opts.provenanceScore !== undefined && opts.provenanceScore !== null && opts.provenanceScore !== ""
      ? Number(opts.provenanceScore)
      : null;
    const provenanceScore = Number.isFinite(provScoreNum) ? Math.round(provScoreNum) : null;
    let provenanceStatus = "";
    let provenanceTone = "";
    if (rawProv || hasTag("cpa-verified", "cpa-healthy", "cpa-warn", "cpa-issues", "cpa-retracted")) {
      if (/retract|fail|error|bad|critical|issue/i.test(rawProv) || hasTag("cpa-retracted", "cpa-issues")) {
        provenanceStatus = rawProv || "Issues";
        provenanceTone = "is-bad";
      } else if (/warn|review|variance|partial/i.test(rawProv) || hasTag("cpa-warn")) {
        provenanceStatus = rawProv || "Review";
        provenanceTone = "is-warn";
      } else {
        provenanceStatus = rawProv || "Verified";
        provenanceTone = "is-ok";
      }
    }

    const hasOrganonNote =
      Boolean(opts.hasOrganonNote) ||
      hasTag("atelier-organon", "organon-synthesis");
    const hasObsidianNote =
      Boolean(opts.hasObsidianNote) ||
      hasTag("obsidian-literature-note", "obsidian-lit-note");

    const parts = [];
    if (triageLabel) parts.push(triageLabel);
    if (hasVisualBook) parts.push("VB");
    if (provenanceStatus) {
      parts.push(
        provenanceTone === "is-bad"
          ? "✕"
          : provenanceTone === "is-warn"
            ? "⚠"
            : (provenanceScore !== null ? ("✓ " + provenanceScore) : "✓")
      );
    }
    if (hasOrganonNote) parts.push("AO");

    const tipParts = [];
    if (triageTier) tipParts.push("Taxonomy Triage: " + triageTier);
    if (hasVisualBook) tipParts.push("Visual Book (" + (visualBookKind || "pdf").toUpperCase() + ")");
    if (provenanceStatus) tipParts.push("Provenance: " + provenanceStatus + (provenanceScore !== null ? " (" + provenanceScore + "/100)" : ""));
    if (hasOrganonNote) tipParts.push("Atelier Organon: Synthesis Note");
    if (hasObsidianNote) tipParts.push("Obsidian: Linked Literature Note");

    const rank =
      triageRank +
      (hasVisualBook ? 10 : 0) +
      (provenanceStatus ? 5 : 0) +
      (hasOrganonNote ? 4 : 0);
    return {
      triageTier,
      triageLabel,
      triageTone,
      hasVisualBook,
      visualBookKind,
      provenanceStatus,
      provenanceTone,
      provenanceScore,
      hasOrganonNote,
      hasObsidianNote,
      hasPdf: Boolean(opts.hasPdf),
      hasAny: parts.length > 0,
      rank,
      sortText: parts.join(" · "),
      summaryTip: tipParts.length ? tipParts.join(" · ") : "Untriaged — click + for Aporia Atelier actions",
    };
  }

  // ── 9-Slot × Multi-Objective Chromatic Alignment Matrix & Bento SVG ───────
  function computeNineSlotObjectiveMatrix(highlightsOrRecords, taxonomyOrOpts, activeProfiles) {
    const rawTaxonomy =
      taxonomyOrOpts && (Array.isArray(taxonomyOrOpts) || Array.isArray(taxonomyOrOpts.slots))
        ? taxonomyOrOpts
        : taxonomyOrOpts && taxonomyOrOpts.palette
        ? taxonomyOrOpts.palette
        : null;
    const rawObjectives =
      activeProfiles !== undefined
        ? activeProfiles
        : taxonomyOrOpts && Array.isArray(taxonomyOrOpts.objectives)
        ? taxonomyOrOpts.objectives
        : [];
    const slots = normalizePaletteSlots(rawTaxonomy && (rawTaxonomy.slots || rawTaxonomy)).filter((s) => s.enabled !== false);
    const objectives = normalizeCommandCenterObjectives(rawObjectives).filter((o) => o.enabled !== false);
    const rawInput = Array.isArray(highlightsOrRecords) ? highlightsOrRecords.filter(Boolean) : [];
    const list = [];
    for (const entry of rawInput) {
      if (entry && Array.isArray(entry.highlights)) {
        for (const h of entry.highlights) if (h) list.push(h);
      } else if (entry) {
        list.push(entry);
      }
    }

    const cells = {};
    const slotTotals = {};
    const objectiveTotals = {};
    for (const s of slots) {
      slotTotals[String(s.num)] = 0;
      cells[String(s.num)] = {};
      for (const o of objectives) {
        cells[String(s.num)][o.id] = 0;
      }
    }
    for (const o of objectives) objectiveTotals[o.id] = 0;

    const objKeywordMap = new Map();
    for (const o of objectives) {
      const words = `${o.name || ""} ${o.objective || ""} ${o.contextBrief || ""} ${(o.lensEntries || []).map((l) => l.name).join(" ")}`
        .toLowerCase()
        .match(/[a-z][a-z0-9-]{3,}/g) || [];
      objKeywordMap.set(o.id, [...new Set(words)]);
    }

    let maxCellCount = 0;
    for (const h of list) {
      const sNum = String(h.slot || h.slotNum || "");
      if (!(sNum in slotTotals)) continue;
      slotTotals[sNum] += 1;

      let matchedObjIds = Array.isArray(h.objectiveIds) ? h.objectiveIds.filter((id) => id in objectiveTotals) : [];
      if (!matchedObjIds.length && objectives.length) {
        const hay = `${h.quote || h.text || ""} ${h.reason || ""} ${h.comment || ""}`.toLowerCase();
        for (const o of objectives) {
          const kws = objKeywordMap.get(o.id) || [];
          let hits = 0;
          for (const kw of kws) {
            if (hay.includes(kw)) {
              hits++;
              if (hits >= 2) break;
            }
          }
          if (hits >= 2) matchedObjIds.push(o.id);
        }
      }
      for (const oid of matchedObjIds) {
        cells[sNum][oid] = (cells[sNum][oid] || 0) + 1;
        objectiveTotals[oid] = (objectiveTotals[oid] || 0) + 1;
        if (cells[sNum][oid] > maxCellCount) maxCellCount = cells[sNum][oid];
      }
    }

    const coveredSlots = slots.filter((s) => slotTotals[String(s.num)] > 0).map((s) => String(s.num));
    const missingSlots = slots.filter((s) => slotTotals[String(s.num)] === 0).map((s) => String(s.num));
    const coveredObjectives = objectives.filter((o) => objectiveTotals[o.id] > 0).map((o) => o.id);
    const blindSpotObjectives = objectives.filter((o) => objectiveTotals[o.id] === 0).map((o) => o.name);

    return {
      slots: slots.map((s) => ({ num: String(s.num), name: s.name, label: s.label, hex: s.hex, count: slotTotals[String(s.num)] || 0 })),
      objectives: objectives.map((o) => ({ id: o.id, name: o.name, color: o.color || DEFAULT_OBJECTIVE_COLOR, count: objectiveTotals[o.id] || 0 })),
      cells,
      maxCellCount,
      totalHighlights: list.length,
      chromaticCoveragePct: slots.length ? Math.round((coveredSlots.length / slots.length) * 100) : 0,
      objectiveCoveragePct: objectives.length ? Math.round((coveredObjectives.length / objectives.length) * 100) : 100,
      coveredSlots,
      missingSlots,
      blindSpotObjectives,
    };
  }

  function renderChromaticObjectiveMatrixSVG(matrix, { theme = "dark", title = "9-Slot × Multi-Objective Chromatic Alignment" } = {}) {
    const isLight = theme === "light";
    const bg = isLight ? "#f8fafc" : "#090e19";
    const cardBg = isLight ? "#ffffff" : "#111827";
    const border = isLight ? "#cbd5e1" : "#24324a";
    const fg = isLight ? "#0f172a" : "#f8fafc";
    const muted = isLight ? "#475569" : "#94a3b8";
    const slots = (matrix && Array.isArray(matrix.slots)) ? matrix.slots : [];
    const objs = (matrix && Array.isArray(matrix.objectives) && matrix.objectives.length)
      ? matrix.objectives
      : [{ id: "_all", name: "Corpus Passages", color: "#38bdf8", count: (matrix && matrix.totalHighlights) || 0 }];

    const leftPad = 168;
    const colW = 54;
    const rowH = 26;
    const topPad = 62;
    const W = Math.max(540, leftPad + slots.length * colW + 76);
    const H = topPad + objs.length * rowH + 46;
    const maxVal = Math.max(1, Number(matrix && matrix.maxCellCount) || 1);

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeHtml(title)}">`,
      `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="${bg}" stroke="${border}"/>`,
      `<text x="14" y="22" fill="${fg}" font-family="Inter, system-ui, sans-serif" font-size="11.5" font-weight="700">${escapeHtml(title)}</text>`,
      `<text x="14" y="37" fill="${muted}" font-family="ui-monospace, monospace" font-size="9.5">Palette Coverage: ${Number(matrix && matrix.chromaticCoveragePct) || 0}% (${(matrix && matrix.coveredSlots ? matrix.coveredSlots.length : 0)}/${slots.length} slots) · Objective Alignment: ${Number(matrix && matrix.objectiveCoveragePct) || 0}% · Passages: ${Number(matrix && matrix.totalHighlights) || 0}</text>`,
    ];

    for (let c = 0; c < slots.length; c++) {
      const s = slots[c];
      const cx = leftPad + c * colW + Math.round(colW / 2);
      const dotHex = isLight && isNearWhiteHex(s.hex) ? "#64748b" : validHex(s.hex, "#38bdf8");
      parts.push(
        `<circle cx="${cx - 10}" cy="50" r="3.8" fill="${dotHex}"/>`,
        `<text x="${cx + 3}" y="53" text-anchor="middle" fill="${fg}" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">S${escapeHtml(s.num)}</text>`
      );
    }
    parts.push(`<text x="${leftPad + slots.length * colW + 34}" y="53" text-anchor="middle" fill="${muted}" font-family="ui-monospace, monospace" font-size="9" font-weight="700">TOTAL</text>`);

    for (let r = 0; r < objs.length; r++) {
      const o = objs[r];
      const ry = topPad + r * rowH;
      const lbl = String(o.name || o.id).length > 22 ? String(o.name || o.id).slice(0, 20) + "…" : String(o.name || o.id);
      const oCol = validHex(o.color, "#38bdf8");
      parts.push(
        `<circle cx="18" cy="${ry + 12}" r="3.5" fill="${oCol}"/>`,
        `<text x="27" y="${ry + 15}" fill="${fg}" font-family="Inter, system-ui, sans-serif" font-size="10" font-weight="600">${escapeHtml(lbl)}</text>`
      );
      for (let c = 0; c < slots.length; c++) {
        const s = slots[c];
        const val = o.id === "_all"
          ? Number(s.count || 0)
          : Number((matrix && matrix.cells && matrix.cells[s.num] && matrix.cells[s.num][o.id]) || 0);
        const x = leftPad + c * colW + 3;
        const sHex = isLight && isNearWhiteHex(s.hex) ? "#475569" : validHex(s.hex, "#38bdf8");
        const op = val > 0 ? Math.min(0.82, 0.20 + (val / maxVal) * 0.58).toFixed(2) : "0.04";
        parts.push(
          `<rect x="${x}" y="${ry + 2}" width="${colW - 6}" height="${rowH - 5}" rx="5" fill="${val > 0 ? sHex : cardBg}" fill-opacity="${op}" stroke="${val > 0 ? sHex : border}" stroke-opacity="${val > 0 ? "0.85" : "0.55"}"/>`,
          `<text x="${x + Math.round((colW - 6) / 2)}" y="${ry + 15}" text-anchor="middle" fill="${fg}" font-family="ui-monospace, monospace" font-size="9.5" font-weight="${val > 0 ? "700" : "400"}">${val}</text>`
        );
      }
      parts.push(
        `<text x="${leftPad + slots.length * colW + 34}" y="${ry + 15}" text-anchor="middle" fill="${fg}" font-family="ui-monospace, monospace" font-size="10" font-weight="700">${Number(o.count || 0)}</text>`
      );
    }

    const footY = topPad + objs.length * rowH + 22;
    parts.push(`<text x="14" y="${footY}" fill="${muted}" font-family="ui-monospace, monospace" font-size="9">SLOT TOTALS</text>`);
    for (let c = 0; c < slots.length; c++) {
      const s = slots[c];
      const cx = leftPad + c * colW + Math.round(colW / 2);
      parts.push(`<text x="${cx}" y="${footY}" text-anchor="middle" fill="${fg}" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700">${Number(s.count || 0)}</text>`);
    }

    parts.push(`</svg>`);
    return parts.join("\n");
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
    formatCompactAssetDate,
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
    reindexPaletteSlots,
    setPaletteSlotEnabled,
    reorderPaletteSlots,
    updatePaletteSlotFields,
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
    deleteWorkspaceSnapshot,
    restoreWorkspaceSnapshotWithSafety,
    computeSnapshotRollbackDiff,
    installStudyPackWithSnapshot,
    deactivateStudyPackWithSnapshot,
    COMMAND_CENTER_TAB_ORDER,
    COMMAND_CENTER_TAB_GUIDES,
    resolveCommandCenterTabGuide,
    LIVING_MICRO_STUDY_DIR,
    buildLivingMicroStudyFiles,
    renderTabBentoBannerSVG,
    computeObjectiveSaturation,
    summarizeSaturationPortfolio,
    parseColleagueImportPayload,
    diffMethodologyImport,
    applyCherryPickedMerge,
    scrubForColleagueShare,
    scrubMarkdownString,
    renderColleagueHandoutHTML,
    describeColleagueZipEntry,
    buildColleagueContentsMD,
    buildColleagueStartHereMD,
    buildColleagueShareBundle,
    SHARE_KIT_RECIPES,
    inferResearchAssetStageCode,
    renderPackageBuilderTelemetrySVG,
    createDefaultShareKitCart,
    applyShareKitRecipe,
    stageAssetsInCart,
    unstageAssetsFromCart,
    toggleChronicleSliceInCart,
    selectLatestOnlyAssets,
    summarizeAvailableStudyPacks,
    countShareKitCartItems,
    buildShareKitZipPreviewTree,
    buildMethodsTransparencyMD,
    STUDY_COVERAGE_SPECS,
    computeStudyRunCoverage,
    classifyResearchAsset,
    detectSupersededAssets,
    groupAssetsByStudyRun,
    filterAndSortResearchAssets,
    buildAssetDeliveryBundle,
    computeCorpusTriageStats,
    renderTriageAnalyticsSVG,
    renderTriageAnalyticsHTML,
    ANALYTICS_CHARTS,
    normalizeAnalyticsChartId,
    normalizeByYearSlotSeries,
    computeAuthorConcentration,
    buildDonutSliceSvgPath,
    renderAnalyticsChartSVG,
    renderAnalyticsChartPDF,
    renderAnalyticsBriefHTML,
    NOTEBOOKLM_LEDGER_SCHEMA,
    NOTEBOOKLM_SYNTHESIS_SCHEMA,
    NOTEBOOKLM_TEMPLATES,
    normalizeNotebookLMTemplateId,
    generateNotebookLMPrompt,
    normalizeNotebookLMLedger,
    computeNotebookLMItemHash,
    computeNotebookLMDelta,
    NOTEBOOKLM_DEFAULT_MAX_WORDS,
    injectNotebookLMPageAnchors,
    computeNotebookLMItemFingerprint,
    formatFullTextNotebookLMItemMD,
    compileFullTextNotebookLMBundles,
    recordNotebookLMSync,
    compileNotebookLMStudioPacket,
    resolveNotebookLMSynthesisMarkdown,
    HANDYMAN_MOTTOS,
    HANDYMAN_CATEGORIES,
    getHandymanMotto,
    repairBrokenZoteroUrisInText,
    extractZoteroUriRepairPreview,
    deriveBackfillTriageFrontmatter,
    runSuiteDiagnosticAudit,
    computeHandymanPassiveBadge,
    buildHandymanDiagnosticReportMD,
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
    RADAR_EDGE_STYLES,
    normalizeRadarEdgeKind,
    normalizeRadarSlotCounts,
    renderResearchRadarLogoBentoSVG,
    extractRadarDocumentSignals,
    formatRadarQuoteCitation,
    formatRadarNeighborComparisonMD,
    parseLooseColorToHex,
    isNeutralIgnoredColor,
    matchColorOrClassToSlot,
    computePaperRadarSnapshot,
    renderMiniEgoConstellationSVG,
    computeSuiteColumnSignals,
    computeNineSlotObjectiveMatrix,
    renderChromaticObjectiveMatrixSVG,
    isIrbLocalOnlyPath,
    extractChronicleMarkdownFromZipBytes,
    parseInductiveRefiQdaCodesFromXml,
    parseQualitativeCodebookMarkdown,
    synthesizeQualitativeCodebookMarkdownIndex,
    diffInductiveQualitativeCodes,
    classifyReadingTierKey,
    renderCommandCenterStudioGuideTabSVG,
    buildCommandCenterStudioGuideSpec,
  };
});
