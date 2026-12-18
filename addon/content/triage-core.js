/* Taxonomy PDF Triage shared core (MIT). Pure JS; host injects http. */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.TaxonomyTriageCore = api;
})(function () {
  "use strict";

  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const MIN_KEY_LEN = 20;
  const DEFAULT_OBJECTIVE_COLOR = "#FFD400";
  const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
  const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";

  const GEMINI_MODEL_PRESETS = [
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Recommended — fast & thorough)" },
    { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Next-gen fast)" },
    { id: "gemini-4-neon", label: "Gemini 4 Neon (High-depth research)" },
    { id: "gemini-4-carbon", label: "Gemini 4 Carbon (Maximum reasoning)" },
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra-low-cost)" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (Legacy)" },
  ];

  const ANTHROPIC_MODEL_PRESETS = [
    { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (Recommended)" },
    { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (Fast & economical)" },
    { id: "claude-opus-5-5", label: "Claude Opus 5.5 (Deep synthesis)" },
  ];

  const OPENAI_ENDPOINT_PRESETS = [
    { id: "ollama", label: "Local Ollama", baseURL: "http://localhost:11434/v1", model: "qwen2.5:7b", needsKey: false },
    { id: "lmstudio", label: "LM Studio (Local)", baseURL: "http://localhost:1234/v1", model: "local-model", needsKey: false },
    { id: "openai", label: "OpenAI", baseURL: "https://api.openai.com/v1", model: "gpt-4o-mini", needsKey: true },
    { id: "openrouter", label: "OpenRouter", baseURL: "https://openrouter.ai/api/v1", model: "anthropic/claude-sonnet-4", needsKey: true },
    { id: "groq", label: "Groq", baseURL: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", needsKey: true },
  ];

  const RESEARCH_OBJECTIVES_GUIDE = {
    title: "How Research Objectives & Project Lenses Work",
    sections: [
      {
        heading: "1. Verbatim Quotes vs. Conceptual Connections (Two-Pass Grounding)",
        body: "Taxonomy PDF Triage separates evidence extraction from interpretive synthesis so you get rich conceptual analysis without fabricated quotes:\n• Pass 1 (Verbatim Highlighting): Every highlighted passage in the PDF must appear character-for-character in the PDF text layer so coordinates stay accurate and zero quotes are invented. Active Research Objectives act as a soft reading-priority cue so relevant passages are captured.\n• Pass 2 (Conceptual Synthesis — Why It Matters): Your theoretical frameworks, research questions, and novel working constructs do NOT need to appear verbatim in the target article. The AI bridges the article's verified findings, mechanisms, and gaps to each of your lenses, anchoring every insight to real verified highlight page links.",
      },
      {
        heading: "2. Priming With Reference Articles, Notes & Novel Working Constructs",
        body: "Writing a bare term (especially a novel or working construct) is rarely enough on its own. For deep, accurate synthesis:\n• Attach 1 or more foundational reference items or concept notes from your library/vault as Context Sources.\n• Click 'Distill Sources into Framework Brief' once to build a concise, editable ~300-word primer stored on the profile (fast & cheap on every future triage).\n• Define each lens using 'Lens Name: clear definition or what to look for' (one per line) so even brand-new working constructs are applied faithfully.",
      },
      {
        heading: "3. Multiple Objectives & Per-Objective Colors",
        body: "Assign a distinct color to each Research Objective (for example, warm yellow #FFD400 for your core theoretical framework and cyan #2EA8E5 for a methods/grant lens) and check all objectives you want evaluated together. Each active objective renders as its own color-coded 'Why It Matters' block in Summary Notes, Excalidraw canvases, SVG Visual Boards, and Shareable PDF Visual Books.",
      },
      {
        heading: "Example Research Objective Setup",
        body: "Name: Urban Commons Governance Framework\nColor: #FFD400 (Yellow)\nObjective: Evaluate how empirical community-stewardship studies inform institutional durability, social trust, and hybrid digital coordination.\nContext Sources: [Attached: Ostrom (1990) Governing the Commons] + [Attached Note: Working Construct — Civic-Digital Stewardship]\nLenses (one per line, Name: definition):\n  Institutional: Rules, lease tenure, municipal charters, and sanctioning structures\n  Relational: Face-to-face reciprocity, neighbor reliability, and shared maintenance rituals\n  Civic-Digital (Working Construct): Hybrid coordination where online platforms mediate physical commons participation without eroding offline trust",
      },
    ],
  };

  const DEFAULT_SLOTS = [
    { num: "1", id: "yellow",  emoji: "●", hex: "#FFD400", name: "Yellow",         label: "Noteworthy, Emphasis, Important, Directives",               mark: "hl-yellow" },
    { num: "2", id: "orange",  emoji: "●", hex: "#F19837", name: "Orange",         label: "Questions, Ethics, Conflict, Doubt, Ambiguity, Speculation", mark: "hl-orange" },
    { num: "3", id: "red",     emoji: "●", hex: "#FF6666", name: "Red",            label: "Reserved, Consequential Emphasis, Imperatives",             mark: "hl-red" },
    { num: "4", id: "green",   emoji: "●", hex: "#5FB236", name: "Green",          label: "Results, Findings, Assertions, Outcomes, Effects",          mark: "hl-green" },
    { num: "5", id: "blue",    emoji: "●", hex: "#2EA8E5", name: "Blue",           label: "Framework, Theories, Concepts, Variables, Terms",           mark: "hl-blue" },
    { num: "6", id: "violet",  emoji: "●", hex: "#9956BE", name: "Deep Violet",    label: "Purpose, Methods, Procedures, Research Questions, Hypotheses", mark: "hl-violet" },
    { num: "7", id: "magenta", emoji: "●", hex: "#E56EEE", name: "Bright Magenta", label: "Knowledge Gaps, Further Research",                          mark: "hl-magenta" },
    { num: "8", id: "gray",    emoji: "●", hex: "#7E8386", name: "Slate Gray",     label: "Manavelins, Literature Abstracts, Archival Context",        mark: "hl-gray" },
    { num: "9", id: "white",   emoji: "●", hex: "#FFFFFF", name: "Pure White",     label: "Crisp White Standout Emphasis",                             mark: "hl-white" },
  ];

  function validHex(v, fallback) {
    let s = String(v || "").trim();
    if (/^[0-9a-f]{6}$/i.test(s)) s = "#" + s;
    return HEX_RE.test(s) ? s.toUpperCase() : (fallback !== undefined ? fallback : "");
  }

  function hexToRgb(hex) {
    const h = validHex(hex, "#888888").slice(1);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function isNearWhiteHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.88;
  }

  function formatSlotDotHTML(hex, { includeClass = true } = {}) {
    const norm = validHex(hex, "#888888");
    if (includeClass && isNearWhiteHex(norm)) {
      return `<span class="tnt-dot-glyph" style="color: ${norm};">●</span>`;
    }
    return `<span style="color: ${norm};">●</span>`;
  }

  function nearestEmoji(hex) {
    const norm = validHex(hex, "");
    return norm ? "●" : "●";
  }

  function normalizeSlotEmoji(rawEmoji) {
    const s = String(rawEmoji || "").trim();
    // Auto-upgrade legacy color circle emojis & historical Slot-7 flower to crisp ●
    if (!s || /^[\u{1F338}\u{1F7E0}-\u{1F7EB}\u{1FA76}\u26AA\u26AB\u25CF\u25CB\u25AA\u25AB\uFE0F]+$/u.test(s)) {
      return "●";
    }
    return s;
  }

  function resolveTaxonomy({ external = null, own = null, enabled = null } = {}) {
    const hasExternal = Array.isArray(external);
    const source = hasExternal ? "taxonomy-notetaker" : "built-in";
    const rawList = hasExternal ? external : (Array.isArray(own) ? own : DEFAULT_SLOTS);
    const enabledSet = Array.isArray(enabled) ? new Set(enabled.map((x) => String(x))) : null;

    const slots = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      if (!item || typeof item !== "object") continue;
      const num = String(item.num != null ? item.num : i + 1).trim();
      if (num === "soft" || !/^[1-9]$/.test(num)) continue;
      const hex = validHex(item.hex, "");
      if (!hex) continue;
      const name = String(item.name || "").trim();
      const label = String(item.label || "").trim();
      if (!name && !label) continue;
      const emoji = item.emoji && String(item.emoji).trim()
        ? normalizeSlotEmoji(item.emoji)
        : nearestEmoji(hex);
      const defSlot = DEFAULT_SLOTS.find((d) => d.num === num);
      const mark =
        item.mark && String(item.mark).trim()
          ? String(item.mark).trim()
          : defSlot && defSlot.mark
          ? defSlot.mark
          : `hl-slot-${num}`;
      slots.push({
        num,
        hex,
        name,
        label,
        emoji,
        mark,
        enabled: enabledSet ? enabledSet.has(num) : true,
      });
    }
    return { source, slots };
  }

  function comparePalettes(activeSlots, noteTakerSlots, { paletteSource = "auto" } = {}) {
    const hasNoteTaker = Array.isArray(noteTakerSlots) && noteTakerSlots.length > 0;
    if (!hasNoteTaker) {
      return {
        hasNoteTaker: false,
        inSync: true,
        diffCount: 0,
        diffs: [],
        status: "standalone",
        badgeText: "🎨 Built-in / Standalone Palette",
      };
    }
    if (paletteSource === "auto") {
      return {
        hasNoteTaker: true,
        inSync: true,
        diffCount: 0,
        diffs: [],
        status: "inherited",
        badgeText: "🔗 Inherited from Note-Taker",
      };
    }
    const ntMap = new Map();
    for (const s of noteTakerSlots) {
      if (s && /^[1-9]$/.test(String(s.num))) {
        ntMap.set(String(s.num), {
          hex: validHex(s.hex, ""),
          name: String(s.name || "").trim(),
          label: String(s.label || "").trim(),
        });
      }
    }
    const actMap = new Map();
    for (const s of Array.isArray(activeSlots) ? activeSlots : []) {
      if (s && /^[1-9]$/.test(String(s.num))) {
        actMap.set(String(s.num), {
          hex: validHex(s.hex, ""),
          name: String(s.name || "").trim(),
          label: String(s.label || "").trim(),
        });
      }
    }
    const diffs = [];
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      const a = actMap.get(k);
      const b = ntMap.get(k);
      if (!a && !b) continue;
      if (
        !a ||
        !b ||
        a.hex !== b.hex ||
        a.name !== b.name ||
        a.label !== b.label
      ) {
        diffs.push({
          num: k,
          localHex: a ? a.hex : "",
          ntHex: b ? b.hex : "",
          localName: a ? a.name : "",
          ntName: b ? b.name : "",
          localLabel: a ? a.label : "",
          ntLabel: b ? b.label : "",
        });
      }
    }
    if (!diffs.length) {
      return {
        hasNoteTaker: true,
        inSync: true,
        diffCount: 0,
        diffs: [],
        status: "synced",
        badgeText: "🔗 Custom Override Matches Note-Taker",
      };
    }
    return {
      hasNoteTaker: true,
      inSync: false,
      diffCount: diffs.length,
      diffs,
      status: "drifted",
      badgeText: `⚠️ Custom Override Differs on ${diffs.length} Slot${diffs.length === 1 ? "" : "s"}`,
    };
  }

  function parsePaletteJSON(obj) {
    if (!obj || typeof obj !== "object") throw new Error("Expected a JSON object");
    const src = obj.slots && typeof obj.slots === "object" ? obj.slots : obj;
    const out = {};
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      const inc = Array.isArray(src)
        ? src.find((x) => x && String(x.num) === k)
        : src[k];
      if (!inc || typeof inc !== "object") continue;
      const hex = validHex(inc.hex, "");
      if (!hex) continue;
      const name = typeof inc.name === "string" ? inc.name.trim() : "";
      const label = typeof inc.label === "string" ? inc.label.trim() : "";
      out[k] = { hex, name, label };
    }
    if (Object.keys(out).length === 0) {
      throw new Error("No valid numbered slots (1..9) found in Palette JSON");
    }
    return out;
  }

  function parseLensLines(raw) {
    let entries = [];
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item) continue;
        if (typeof item === "object") {
          const name = String(item.name || item.lens || "").trim();
          const description = String(item.description || item.desc || "").trim();
          if (name) entries.push({ name, description });
        } else {
          const s = String(item).trim();
          if (!s) continue;
          const sep = /^([^:\n—–]{1,60}?)\s*(?::|—|–)\s+(.+)$/.exec(s);
          if (sep && !/^https?$/i.test(sep[1].trim())) {
            entries.push({ name: sep[1].trim(), description: sep[2].trim() });
          } else {
            entries.push({ name: s, description: "" });
          }
        }
      }
    } else if (typeof raw === "string") {
      const str = raw.replace(/\r\n?/g, "\n").trim();
      if (!str) return [];
      const useLines = str.includes("\n") || /[^:\n]{1,60}:\s+\S/.test(str);
      const parts = useLines ? str.split("\n") : str.split(",");
      for (const part of parts) {
        const s = part.replace(/^[\s•\-\*▸★]+/, "").trim();
        if (!s) continue;
        const sep = /^([^:\n—–]{1,60}?)\s*(?::|—|–)\s+(.+)$/.exec(s);
        if (sep && !/^https?$/i.test(sep[1].trim())) {
          entries.push({ name: sep[1].trim(), description: sep[2].trim() });
        } else {
          entries.push({ name: s, description: "" });
        }
      }
    }
    const seen = new Set();
    return entries.filter((e) => {
      const k = e.name.toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function formatLensLines(lensEntries) {
    const list = parseLensLines(lensEntries);
    return list
      .map((l) => (l.description ? `${l.name}: ${l.description}` : l.name))
      .join("\n");
  }

  function normalizeProfileSources(raw) {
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
      const dedupeKey = `${kind}:${(key || path || title).toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      out.push({ kind, key, path, title, excerpt });
    }
    return out;
  }

  function normalizeResearchProfiles(raw) {
    const list = Array.isArray(raw) ? raw : [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p || typeof p !== "object") continue;
      const id = String(p.id || `profile_${i + 1}`).trim() || `profile_${i + 1}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const name = String(p.name || "").trim() || `Project ${out.length + 1}`;
      const archived = Boolean(p.archived);
      const enabled = archived ? false : p.enabled !== false;
      const enabledInBatch = archived ? false : (p.enabledInBatch !== undefined ? Boolean(p.enabledInBatch) : enabled);
      const enabledInPreview = archived ? false : (p.enabledInPreview !== undefined ? Boolean(p.enabledInPreview) : enabled);
      const enabledInConstellation = archived ? false : (p.enabledInConstellation !== undefined ? Boolean(p.enabledInConstellation) : enabled);
      const studyTag = String(p.studyTag || "").trim();
      const version = String(p.version || "1.0").trim() || "1.0";
      const updatedAt = String(p.updatedAt || "").trim();
      const lastSavedHash = String(p.lastSavedHash || "").trim();
      const color = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
      const objective = String(p.objective || "").trim();
      const contextBrief = String(p.contextBrief || "").trim();
      const boundaryCriteria = String(p.boundaryCriteria || "").trim();
      const sources = normalizeProfileSources(p.sources);
      const lensEntries = parseLensLines(
        Array.isArray(p.lensEntries) && p.lensEntries.length ? p.lensEntries : p.lenses
      );
      const lenses = lensEntries.map((l) => l.name);
      const normalizedObj = {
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
      if (boundaryCriteria) normalizedObj.boundaryCriteria = boundaryCriteria;
      out.push(normalizedObj);
    }
    return out;
  }

  function buildFrameworkPrimerPrompt(profile, sourceBlocks = []) {
    const pName = String((profile && profile.name) || "Research Objective").trim();
    const pObj = String((profile && profile.objective) || "").trim();
    const existingLenses = parseLensLines(profile && (profile.lensEntries || profile.lenses));
    const chunks = [];
    for (const src of Array.isArray(sourceBlocks) ? sourceBlocks : []) {
      if (!src) continue;
      const title = String(src.title || src.path || src.key || "Reference Source").trim();
      const text = String(src.text || src.excerpt || "").trim().slice(0, 8000);
      if (!text) continue;
      chunks.push(`### Source: ${title}\n${text}`);
    }
    const system = [
      "You are a scholarly research assistant distilling reference material into a compact, high-precision theoretical framework brief.",
      "Rely ONLY on the supplied reference sources, notes, and user objective below. Do NOT invent citations or claims.",
      "Produce strictly valid JSON containing:",
      "1. `contextBrief`: A dense, clear 180-350 word scholarly summary defining the core framework, its constructs/dimensions, operational criteria, and any working or novel constructs described in the sources, so an analyst can apply this framework accurately when evaluating future papers.",
      "2. `suggestedLenses`: An array of 2 to 6 structured analytical lenses (`{ name, description }`) extracted from the framework and user objective (each `description` 12-35 words defining what mechanisms, evidence, or tensions to look for in target articles).",
    ].join("\n");

    const userParts = [`Research Profile: ${pName}`];
    if (pObj) userParts.push(`User Objective / Goal: ${pObj}`);
    if (existingLenses.length) {
      userParts.push(`Existing Lenses:\n${formatLensLines(existingLenses)}`);
    }
    userParts.push("", "Attached Reference Sources & Notes:", chunks.join("\n\n") || "(No source text provided — summarize strictly from the user objective and lenses above.)");

    const schema = {
      type: "OBJECT",
      properties: {
        contextBrief: { type: "STRING" },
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
      required: ["contextBrief", "suggestedLenses"],
    };

    const jsonExample =
      'Respond ONLY with a single valid JSON object: {"contextBrief":"...","suggestedLenses":[{"name":"Dimension","description":"What to examine in target articles"}]}.';

    return { system, user: userParts.join("\n"), schema, jsonExample };
  }

  function parseFrameworkPrimerResponse(rawText) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) {
      throw new Error("No JSON object found in framework primer response");
    }
    const obj = JSON.parse(s.slice(first, last + 1));
    const contextBrief = String(obj.contextBrief || "").replace(/\r\n?/g, "\n").trim().slice(0, 3000);
    const suggestedLenses = parseLensLines(Array.isArray(obj.suggestedLenses) ? obj.suggestedLenses : []);
    return { contextBrief, suggestedLenses };
  }

  function buildPaletteJSON(slots, { researchProfiles = null } = {}) {
    const map = {};
    const list = Array.isArray(slots) ? slots : DEFAULT_SLOTS;
    for (const s of list) {
      if (!s || !/^[1-9]$/.test(String(s.num))) continue;
      const hex = validHex(s.hex, "");
      if (!hex) continue;
      map[String(s.num)] = {
        hex,
        name: String(s.name || "").trim(),
        label: String(s.label || "").trim(),
      };
    }
    const payload = { version: 1, slots: map };
    const normProfs = normalizeResearchProfiles(researchProfiles);
    if (normProfs.length) {
      payload.objectives = normProfs;
    }
    return payload;
  }

  function buildObjectivesJSON(researchProfiles) {
    return {
      version: 1,
      objectives: normalizeResearchProfiles(researchProfiles),
    };
  }

  function parseObjectivesJSON(obj) {
    if (!obj || typeof obj !== "object") throw new Error("Expected a JSON object");
    const raw = Array.isArray(obj) ? obj : Array.isArray(obj.objectives) ? obj.objectives : Array.isArray(obj.researchProfiles) ? obj.researchProfiles : null;
    if (!raw) throw new Error("No objectives array found in JSON");
    return normalizeResearchProfiles(raw);
  }

  // ── PDF Text Extraction Normalization ─────────────────────────────────────

  function itemsFromTextContent(textContent) {
    const rawItems = Array.isArray(textContent)
      ? textContent
      : (textContent && Array.isArray(textContent.items) ? textContent.items : []);
    const out = [];
    let prevRight = null;
    let prevF = null;
    let prevH = null;
    let prevStr = "";
    let prevHasEOL = false;

    for (let idx = 0; idx < rawItems.length; idx++) {
      const item = rawItems[idx];
      if (!item) continue;
      const str = typeof item.str === "string" ? item.str : "";
      const hasEOL = !!item.hasEOL;

      if (!str) {
        if (hasEOL && out.length > 0) {
          out[out.length - 1].sep = "\n";
          prevHasEOL = true;
        }
        continue;
      }

      const t = Array.isArray(item.transform) && item.transform.length >= 6
        ? item.transform
        : [1, 0, 0, 1, 0, 0];
      const e = Number(t[4]) || 0;
      const f = Number(t[5]) || 0;
      const h = (Number(item.height) || Math.hypot(Number(t[2]) || 0, Number(t[3]) || 0) || Math.hypot(Number(t[0]) || 0, Number(t[1]) || 0) || 10);
      const width = Number(item.width) || 0;

      if (out.length > 0) {
        const last = out[out.length - 1];
        const maxH = Math.max(h, prevH || h);
        const gap = prevRight !== null ? (e - prevRight) : 0;
        if (prevHasEOL || (prevF !== null && Math.abs(f - prevF) > 0.5 * maxH)) {
          last.sep = "\n";
        } else if (prevRight !== null && gap > 1.5 * maxH) {
          last.sep = "\n";
        } else if (prevRight !== null && gap > 0.15 * maxH) {
          if (!/\s$/.test(prevStr) && !/^\s/.test(str)) {
            last.sep = " ";
          }
        }
      }

      const chars = Array.from(str);
      const len = chars.length || 1;
      for (let k = 0; k < chars.length; k++) {
        const x0 = e + width * (k / len);
        const x1 = e + width * ((k + 1) / len);
        out.push({
          str: chars[k],
          rect: [x0, f - 0.2 * h, x1, f + 0.8 * h],
          sep: "",
        });
      }

      if (hasEOL && out.length > 0) {
        out[out.length - 1].sep = "\n";
      }

      if (str.trim().length > 0) {
        prevRight = e + width;
        prevF = f;
        prevH = h;
        prevStr = str;
      }
      prevHasEOL = hasEOL;
    }
    return out;
  }

  function itemsFromZoteroPageData(pageData) {
    const chars = pageData && Array.isArray(pageData.chars) ? pageData.chars : [];
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (!ch) continue;
      const raw = ch.u != null ? String(ch.u) : (ch.c != null ? String(ch.c) : "");
      const sep = (ch.lineBreakAfter || ch.paragraphBreakAfter)
        ? "\n"
        : ((ch.spaceAfter || ch.wordBreakAfter) ? " " : "");
      if (!raw) {
        if (sep && out.length > 0 && out[out.length - 1].sep !== "\n") {
          out[out.length - 1].sep = sep;
        }
        continue;
      }
      const r = Array.isArray(ch.rect) && ch.rect.length >= 4
        ? [Number(ch.rect[0]) || 0, Number(ch.rect[1]) || 0, Number(ch.rect[2]) || 0, Number(ch.rect[3]) || 0]
        : [0, 0, 0, 0];
      if (out.length > 0 && raw.trim().length > 0) {
        const prev = out[out.length - 1];
        const h = Math.max(r[3] - r[1], prev.rect[3] - prev.rect[1]) || 10;
        if (prev.sep !== "\n" && Math.abs(r[1] - prev.rect[1]) <= 0.5 * h && (r[0] - prev.rect[2]) > 1.5 * h) {
          prev.sep = "\n";
        }
      }
      const item = { str: raw, rect: r, sep };
      if (typeof ch.offset === "number") item.offset = ch.offset;
      out.push(item);
    }
    return out;
  }

  // ── Verbatim Key Space & Matching ─────────────────────────────────────────

  const DASH_RE = /[\u00AD\-\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g;
  const SQUOTE_RE = /[\u2018\u2019\u201A\u201B]/g;
  const DQUOTE_RE = /[\u201C\u201D\u201E\u201F]/g;

  function normalizeKey(str) {
    return String(str || "")
      .normalize("NFKC")
      .replace(SQUOTE_RE, "'")
      .replace(DQUOTE_RE, '"')
      .replace(DASH_RE, "")
      .replace(/\s+/g, "");
  }

  function buildPageIndex(items, order = null) {
    const parts = [];
    const keyMap = [];
    const seqMap = [];
    const seq = Array.isArray(order) ? order : items.map((_, i) => i);
    for (let s = 0; s < seq.length; s++) {
      const idx = seq[s];
      const it = items[idx];
      if (!it || !it.str) continue;
      const k = normalizeKey(it.str);
      if (!k) continue;
      parts.push(k);
      for (let c = 0; c < k.length; c++) {
        keyMap.push(idx);
        seqMap.push(s);
      }
    }
    return { key: parts.join(""), keyMap, seqMap, seq };
  }

  function groupIntoLines(items) {
    const lines = [];
    let cur = [];
    for (let i = 0; i < items.length; i++) {
      cur.push(i);
      if (items[i].sep === "\n" || i === items.length - 1) {
        let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
        for (const idx of cur) {
          const r = items[idx].rect;
          if (!r || r.length < 4) continue;
          if (r[0] < x1) x1 = r[0];
          if (r[1] < y1) y1 = r[1];
          if (r[2] > x2) x2 = r[2];
          if (r[3] > y2) y2 = r[3];
        }
        if (x1 === Infinity) {
          x1 = y1 = x2 = y2 = 0;
        }
        lines.push({ idxs: cur, x1, y1, x2, y2 });
        cur = [];
      }
    }
    return lines;
  }

  function linePlainText(items, idxs) {
    let out = "";
    for (let i = 0; i < idxs.length; i++) {
      const it = items[idxs[i]];
      if (!it) continue;
      out += it.str || "";
      if (i < idxs.length - 1 && it.sep) out += it.sep === "\n" ? " " : it.sep;
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function isRunningHeaderOrFooterLine(ln, items, page, viewBottom, viewTop, totalLines) {
    if (totalLines < 5) return false;
    const viewH = Math.max(100, viewTop - viewBottom);
    const inTopBand = ln.y1 >= viewTop - 0.075 * viewH;
    const inBottomBand = ln.y2 <= viewBottom + 0.065 * viewH;
    if (!inTopBand && !inBottomBand) return false;
    const txt = linePlainText(items, ln.idxs);
    if (!txt) return true;
    const lbl = String((page && page.label) || "").trim();
    if (/^\d{1,4}$/.test(txt) || (lbl && txt === lbl) || /^[ivxlcdm]{1,6}$/i.test(txt)) {
      return true;
    }
    if (txt.length <= 72 && !/[.?!]$/.test(txt)) {
      return true;
    }
    if (txt.length <= 55 && /\bet\s+al\./i.test(txt)) {
      return true;
    }
    return false;
  }

  function splitColumnLines(page) {
    const items = page && Array.isArray(page.items) ? page.items : [];
    const lines = groupIntoLines(items);
    if (!lines.length) {
      return { left: [], right: [], fullAbove: [], fullBelow: [], headersFooters: [], hasColumns: false };
    }

    const hasView = Array.isArray(page.view) && page.view.length >= 4 && page.view[2] > page.view[0];
    const viewBottom = hasView ? Number(page.view[1]) : Math.min(...lines.map((l) => l.y1));
    const viewTop = hasView ? Number(page.view[3]) : Math.max(...lines.map((l) => l.y2));

    let mid;
    if (hasView) {
      mid = (page.view[0] + page.view[2]) / 2;
    } else {
      const minX = Math.min(...lines.map((l) => l.x1));
      const maxX = Math.max(...lines.map((l) => l.x2));
      mid = (minX + maxX) / 2;
    }

    const headersFooters = [];
    const bodyLines = [];
    for (const ln of lines) {
      if (isRunningHeaderOrFooterLine(ln, items, page, viewBottom, viewTop, lines.length)) {
        headersFooters.push(ln);
      } else {
        bodyLines.push(ln);
      }
    }

    const left = [];
    const right = [];
    const full = [];
    for (const ln of bodyLines) {
      if (ln.x2 <= mid + 5) left.push(ln);
      else if (ln.x1 >= mid - 5) right.push(ln);
      else full.push(ln);
    }

    const colLines = [...left, ...right];
    const colTopY = colLines.length ? Math.max(...colLines.map((l) => l.y2)) : Infinity;
    const fullAbove = [];
    const fullBelow = [];
    for (const ln of full) {
      const cy = (ln.y1 + ln.y2) / 2;
      if (colLines.length && cy >= colTopY - 2) fullAbove.push(ln);
      else if (!colLines.length) fullAbove.push(ln);
      else fullBelow.push(ln);
    }

    const byTopDesc = (a, b) => (b.y2 - a.y2) || (a.x1 - b.x1);
    fullAbove.sort(byTopDesc);
    left.sort(byTopDesc);
    right.sort(byTopDesc);
    fullBelow.sort(byTopDesc);
    headersFooters.sort(byTopDesc);

    const leftRange = left.length ? [Math.min(...left.map((l) => l.y1)), Math.max(...left.map((l) => l.y2))] : null;
    const rightRange = right.length ? [Math.min(...right.map((l) => l.y1)), Math.max(...right.map((l) => l.y2))] : null;
    const verticalOverlap = leftRange && rightRange && Math.min(leftRange[1], rightRange[1]) > Math.max(leftRange[0], rightRange[0]);
    const hasColumns = left.length >= 2 && right.length >= 2 && !!verticalOverlap;

    return { left, right, fullAbove, fullBelow, headersFooters, hasColumns };
  }

  function columnOrder(page) {
    const { left, right, fullAbove, fullBelow, headersFooters } = splitColumnLines(page);
    const out = [];
    for (const grp of [fullAbove, left, right, fullBelow, headersFooters]) {
      for (const ln of grp) {
        for (const idx of ln.idxs) out.push(idx);
      }
    }
    return out;
  }

  function sliceSeqIdxs(indexObj, start, end) {
    const firstSeq = indexObj.seqMap[start];
    const lastSeq = indexObj.seqMap[end - 1];
    return indexObj.seq.slice(firstSeq, lastSeq + 1);
  }

  function matchQuote(page, quote) {
    const qKey = normalizeKey(quote);
    if (qKey.length < MIN_KEY_LEN) return null;
    const items = page && Array.isArray(page.items) ? page.items : [];
    if (!items.length) return null;

    const nativeIdx = page._nativeIdx || (page._nativeIdx = buildPageIndex(items));
    const pos = nativeIdx.key.indexOf(qKey);
    if (pos !== -1) {
      const end = pos + qKey.length;
      return {
        start: pos,
        end,
        itemIdxs: sliceSeqIdxs(nativeIdx, pos, end),
        order: "native",
      };
    }

    const colIdx = page._colIdx || (page._colIdx = buildPageIndex(items, columnOrder(page)));
    const cpos = colIdx.key.indexOf(qKey);
    if (cpos !== -1) {
      const end = cpos + qKey.length;
      return {
        start: cpos,
        end,
        itemIdxs: sliceSeqIdxs(colIdx, cpos, end),
        order: "columns",
      };
    }

    return null;
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function rectsForItems(items, idxs) {
    if (!Array.isArray(idxs) || !idxs.length) return [];
    const merged = [];
    for (const idx of idxs) {
      const it = items[idx];
      if (!it || !Array.isArray(it.rect) || it.rect.length < 4) continue;
      const r = it.rect;
      if (!(r[2] > r[0]) && !(r[3] > r[1])) continue;
      if (r[2] - r[0] <= 0 && /^\s*$/.test(it.str || "")) continue;

      if (!merged.length) {
        merged.push([r[0], r[1], r[2], r[3]]);
        continue;
      }
      const prev = merged[merged.length - 1];
      const overlapY = Math.min(prev[3], r[3]) - Math.max(prev[1], r[1]);
      const minH = Math.min(prev[3] - prev[1], r[3] - r[1]);
      if ((minH > 0 && overlapY > 0.5 * minH) || (minH === 0 && Math.abs(prev[1] - r[1]) < 0.5)) {
        prev[0] = Math.min(prev[0], r[0]);
        prev[1] = Math.min(prev[1], r[1]);
        prev[2] = Math.max(prev[2], r[2]);
        prev[3] = Math.max(prev[3], r[3]);
      } else {
        merged.push([r[0], r[1], r[2], r[3]]);
      }
    }
    merged.sort((a, b) => (b[3] - a[3]) || (a[0] - b[0]));
    return merged.map((r) => [round3(r[0]), round3(r[1]), round3(r[2]), round3(r[3])]);
  }

  function textForItems(items, idxs) {
    if (!Array.isArray(idxs) || !idxs.length) return "";
    let raw = "";
    for (let i = 0; i < idxs.length; i++) {
      const it = items[idxs[i]];
      if (!it) continue;
      raw += it.str || "";
      if (i < idxs.length - 1 && it.sep) {
        raw += it.sep;
      }
    }
    return raw
      .replace(/([A-Za-z\u00C0-\u024F])[\-\u00AD]\n([a-z\u00DF-\u00F6\u00F8-\u00FF])/g, "$1$2")
      .replace(/\u00AD\n/g, "")
      .replace(/\s+/g, " ")
      .replace(/\s+([,.;:?!)}\]])(?=\s|$|[,.;:?!)}\]])/g, "$1")
      .replace(/([(\[{])\s+/g, "$1")
      .trim();
  }

  function sortIndexFor(pageIndex, offset, rects, view) {
    const p = String(Math.max(0, Math.floor(Number(pageIndex) || 0))).padStart(5, "0");
    const o = String(Math.max(0, Math.floor(Number(offset) || 0))).padStart(6, "0");
    const maxY = Array.isArray(rects) && rects.length
      ? Math.max(...rects.map((r) => r[3]))
      : 0;
    const viewTop = Array.isArray(view) && view.length >= 4 ? Number(view[3]) : 792;
    const top = Math.max(0, Math.floor(viewTop - maxY));
    const t = String(top).padStart(5, "0");
    return `${p}|${o}|${t}`;
  }

  function pageDisplayText(page) {
    const items = page && Array.isArray(page.items) ? page.items : [];
    if (!items.length) return "";
    const split = splitColumnLines(page);
    if (split.hasColumns || split.headersFooters.length) {
      const order = [];
      for (const grp of [split.fullAbove, split.left, split.right, split.fullBelow]) {
        for (const ln of grp) {
          for (const idx of ln.idxs) order.push(idx);
        }
      }
      if (order.length) return textForItems(items, order);
    }
    return textForItems(items, items.map((_, i) => i));
  }

  const BOILERPLATE_PATTERNS = [
    /This\s+document\s+is\s+copyrighted\s+by\s+the\s+American\s+Psychological\s+Association\s+or\s+one\s+of\s+its\s+allied\s+publishers\.?/gi,
    /This\s+article\s+is\s+intended\s+solely\s+for\s+the\s+personal\s+use\s+of\s+the\s+individual\s+user\s+and\s+is\s+not\s+to\s+be\s+disseminated\s+broadly\.?/gi,
    /Reproduced\s+with\s+permission\s+of\s+copyright\s+owner\.\s*Further\s+reproduction\s+prohibited\s+without\s+permission\.?/gi,
    /Copyright\s+of\s+[^.]{3,140}\s+is\s+the\s+property\s+of\s+[^.]{3,280}\.(?:\s*However,\s*users\s+may\s+print[^.]*\.)?(?:\s*This\s+article\s+may\s+be\s+used[^.]*\.)?/gi,
    /No\s+potential\s+confl?i?ct\s+of\s+interest\s+was\s+reported\s+by\s+the\s+author(?:\s*\(s\)|s)?\.?/gi,
    /Conflicts?\s+of\s+Interest:\s*The\s+authors?\s+declares?\s+no\s+confl?i?ct\s+of\s+interest\.?/gi,
    /Funding:\s*This\s+research\s+received\s+no\s+external\s+funding\.?/gi,
    /Institutional\s+Review\s+Board\s+Statement:\s*Not\s+applicable\.?/gi,
    /Informed\s+Consent\s+Statement:\s*Not\s+applicable\.?/gi,
    /Data\s+Availability\s+Statement:\s*(?:Not\s+applicable|No\s+new\s+data\s+were\s+created)[^.]*\.?/gi,
    /Publisher['’]s\s+Note:\s*MDPI\s+stays\s+neutral[^.]*\.?/gi,
    /See\s+discussions,\s*stats,\s*and\s+author\s+profiles\s+for\s+this\s+publication\s+at:\s*\S+/gi,
    /All\s+content\s+following\s+this\s+page\s+was\s+uploaded\s+by\s+[^.\n]{2,120}\.?/gi,
    /https?\s*:\s*\/\s*\/\s*(?:www\.\s*)?researchgate\.\s*net\s*\/\s*publication\b[^\n]*/gi,
    /(?:All\s+rights\s+reserved\.\s*No\s+part\s+of\s+this\s+(?:article|publication|document)|may\s+not\s+be\s+reproduced\s+or\s+transmitted\s+in\s+any\s+form)[^.]*\.?/gi,
    /(?:legal\s+restrictions\s+on\s+the\s+use\s+of\s+(?:the\s+)?(?:research\s+)?data|for\s+personal\s+use\s+only;\s*commercial\s+use\s+is\s+prohibited)[^.]*\.?/gi,
  ];

  function sanitizePromptPageText(text) {
    let s = String(text || "");
    if (!s) return "";
    for (const re of BOILERPLATE_PATTERNS) {
      s = s.replace(re, " ");
    }
    return s.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }

  function findReferencesHeadingOffset(text) {
    const s = String(text || "");
    if (!s) return -1;
    // Match Title-Case or ALL-CAPS bibliography headings either on their own line or directly preceding citation entries
    const lineRe = /(?:^|\n)[ \t]*(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)[ \t]*(?:\n|$)/g;
    let m = lineRe.exec(s);
    if (m) return m.index;

    const inlineRe = /(?:^|[\n.!?]\s+|\d+\s+|[a-z0-9*)]\s+)(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)\s+(?=[A-Z][a-zA-Z'\u2019-]+,\s*(?:[A-Z]\.|[A-Z][a-z]{2,})|\[?\d+\]?\s+[A-Z])/g;
    m = inlineRe.exec(s);
    if (m) {
      const headPos = m[0].search(/(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)/);
      return m.index + Math.max(0, headPos);
    }
    return -1;
  }

  function hasReferencesHeadingInText(text) {
    return findReferencesHeadingOffset(text) >= 0;
  }

  function trimReferencesTail(text, { pageIndex = 0, totalPages = 1 } = {}) {
    const s = String(text || "");
    if (!s || totalPages < 3) return { text: s, trimmed: false };
    if (pageIndex < Math.floor(totalPages * 0.4)) return { text: s, trimmed: false };
    const off = findReferencesHeadingOffset(s);
    if (off < 0) return { text: s, trimmed: false };
    // Verify text after heading actually looks bibliographic (protects against prose mentioning "References")
    const tail = s.slice(off);
    const tailYearParen = (tail.match(/\(\s*(?:18|19|20)\d{2}[a-z]?\s*\)/g) || []).length;
    const tailAuthorYear = (tail.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*(?:[A-Z][a-zA-Z'\u2019-]+(?:\s+[A-Z]\.?)?|[A-Z]\.(?:\s*[A-Z]\.)?)\.?\s*(?:18|19|20)\d{2}[a-z]?\b/g) || []).length;
    const tailAuthorComma = (tail.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*[A-Z][a-zA-Z'\u2019.-]+/g) || []).length;
    const tailDoiUrl = (tail.match(/(?:https?:\/\/|doi\.org|doi:\s*10\.|\[CrossRef\]|Available\s+online:)/gi) || []).length;
    const tailAuthorInit = (tail.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*[A-Z]\./g) || []).length;
    if (tailYearParen >= 2 || tailAuthorYear >= 2 || tailAuthorInit >= 2 || tailDoiUrl >= 1 || tailAuthorComma >= 3 || tail.length < 300) {
      return { text: s.slice(0, off).trim(), trimmed: true };
    }
    return { text: s, trimmed: false };
  }

  function isBibliographyPageText(text, { pageIndex = 0, totalPages = 1, seenReferences = false } = {}) {
    const s = String(text || "").trim();
    if (!s || totalPages < 3) return false;
    if (pageIndex < Math.floor(totalPages * 0.4)) return false;

    const head = s.slice(0, 180);
    const startsWithRefs = /(?:^|\n|\s)(?:References|REFERENCES|Bibliography|BIBLIOGRAPHY|Works\s+Cited|WORKS\s+CITED|Literature\s+Cited|LITERATURE\s+CITED)\b/.test(head);
    const yearCiteCount = (s.match(/\(\s*(?:18|19|20)\d{2}[a-z]?\s*\)/g) || []).length;
    const doiOrUrlCount = (s.match(/(?:https?:\/\/|doi\.org|doi:\s*10\.|10\.\d{4,9}\/|\[CrossRef\]|Available\s+online:)/gi) || []).length;
    const authorInitCount = (s.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*[A-Z]\./g) || []).length;
    // Chicago / MDPI / Taylor & Francis / AER style: "Last, First. 2020." or "Last, First M. 1986." or "Last, A. N. 2019."
    const authorYearEntryCount = (
      s.match(/\b[A-Z][a-zA-Z'\u2019-]+,\s*(?:[A-Z][a-zA-Z'\u2019-]+(?:\s+[A-Z]\.?)?|[A-Z]\.(?:\s*[A-Z]\.)?)\.?\s*(?:18|19|20)\d{2}[a-z]?\b/g) || []
    ).length;
    // Strong bibliography-only markers (never bare https:// alone, which appears in law-review footnotes)
    const bibOnlyMarkerCount = (
      s.match(/(?:\[CrossRef\]|Available\s+online:|Accessed\s+on\s+\d|doi:\s*10\.|(?:Spring|Summer|Autumn|Fall|Winter)\s+(?:18|19|20)\d{2},\s*\d+\(\d+\))/gi) || []
    ).length;

    const hasAppendixProse = /\b(?:appendix(?:\s+[a-z0-9])?|supplementary\s+material)\b/i.test(head);

    if (
      startsWithRefs &&
      (yearCiteCount >= 4 || authorInitCount >= 4 || authorYearEntryCount >= 3 || doiOrUrlCount >= 2 || bibOnlyMarkerCount >= 2)
    ) {
      return true;
    }
    if (
      seenReferences &&
      !hasAppendixProse &&
      (yearCiteCount >= 5 ||
        authorInitCount >= 5 ||
        authorYearEntryCount >= 2 ||
        (yearCiteCount >= 3 && doiOrUrlCount >= 2) ||
        (bibOnlyMarkerCount >= 2 && (authorYearEntryCount >= 1 || authorInitCount >= 1 || doiOrUrlCount >= 2)) ||
        (s.length < 1400 && (authorYearEntryCount >= 1 || authorInitCount >= 2) && (doiOrUrlCount >= 1 || /\b(?:18|19|20)\d{2}\b/.test(s))))
    ) {
      return true;
    }
    // Back-half pure bibliography pages even if heading lacked standard formatting (strictly requires structured Author, First. YYYY. entries so law-review footnotes never false-positive)
    if (
      !hasAppendixProse &&
      pageIndex >= Math.floor(totalPages * 0.55) &&
      (authorYearEntryCount >= 5 || (authorYearEntryCount >= 3 && bibOnlyMarkerCount >= 3))
    ) {
      return true;
    }
    return false;
  }

  function isNoiseHighlight(text) {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s) return "too-short";

    // Reject ultra-short proper-noun / heading fragments (< 6 words)
    const words = s.split(/\s+/).filter((w) => /[A-Za-z0-9\u00C0-\u024F]/.test(w));
    if (words.length < 6) return "too-short";

    // Reject publisher copyright watermarks, COI, funding, and ethics boilerplate
    for (const re of BOILERPLATE_PATTERNS) {
      re.lastIndex = 0;
      if (re.test(s)) return "boilerplate";
    }
    if (/^\s*Copyright\s*(?:©|\(c\))?\s*(?:19|20)\d{2}\b/i.test(s)) return "boilerplate";

    // Reject pure bibliography entries (MDPI / Chicago / APA / CrossRef / URL-only reference rows)
    const hasBibMarker = /\[CrossRef\]|Available\s+online:\s*https?\s*:|doi:\s*10\.\d{4,9}\//i.test(s);
    const startsLikeBibEntry =
      /^(?:[A-Z][a-zA-Z]+\s+\d{4},\s*\d+,\s*\d+\s+\d+\s+of\s+\d+\s+)?[A-Z][a-zA-Z'\u2019-]+,\s+(?:[A-Z][a-zA-Z'\u2019-]+(?:\s+[A-Z]\.?)?|[A-Z]\.(?:\s*[A-Z]\.)?)\.?\s*(?:\(?\s*(?:18|19|20)\d{2}[a-z]?\s*\)?)\./.test(s);
    if (startsLikeBibEntry || (hasBibMarker && /\b(?:18|19|20)\d{2}\b/.test(s))) {
      return "bibliography-entry";
    }

    // Reject pure numerical tables / factor-loading dumps (e.g., CFA loading rows)
    const numTokens = words.filter((w) => /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)[%.,;:)\]]*$/.test(w)).length;
    if (numTokens >= 8 && numTokens / words.length >= 0.45) {
      return "numeric-table";
    }

    return null;
  }

  function isLocalLLM(cfg) {
    if (!cfg || String(cfg.provider || "").toLowerCase() !== "openai") return false;
    return /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(String(cfg.baseURL || "").trim());
  }

  function hasExtractableText(pages, { minChars = 40 } = {}) {
    const list = Array.isArray(pages) ? pages : [];
    let totalChars = 0;
    let nonEmptyPages = 0;
    for (const p of list) {
      const txt = pageDisplayText(p).replace(/\s+/g, " ").trim();
      const nonSpace = txt.replace(/\s+/g, "").length;
      totalChars += txt.length;
      if (nonSpace >= 10) nonEmptyPages++;
    }
    const threshold = Math.max(1, Number(minChars) || 40);
    return {
      hasText: totalChars >= threshold,
      totalChars,
      nonEmptyPages,
      pageCount: list.length,
    };
  }

  function effectiveChunkOpts(cfg, opts = {}) {
    const ppc = Math.max(1, Number(opts.pagesPerChunk) || 4);
    const ov = Math.max(0, opts.overlapPages != null ? Number(opts.overlapPages) : Number(opts.overlap ?? 1));
    const maxC = Math.max(500, Number(opts.maxCharsPerChunk != null ? opts.maxCharsPerChunk : opts.maxChars) || 24000);
    const maxPerPage = Math.max(1, Number(opts.maxPerPage) || 3);
    const skipReferences = opts.skipReferences !== false;
    const isLocalOllama =
      cfg &&
      cfg.provider === "openai" &&
      /(?:localhost|127\.0\.0\.1|\[::1\]):11434\b/i.test(String(cfg.baseURL || ""));
    if (!isLocalOllama) {
      return { pagesPerChunk: ppc, overlapPages: ov, maxCharsPerChunk: maxC, maxPerPage, skipReferences };
    }
    const safePpc = Math.min(ppc, 3);
    const safeMaxC = Math.min(maxC, 10000);
    const safeOv = Math.min(ov, Math.max(0, safePpc - 1));
    return { pagesPerChunk: safePpc, overlapPages: safeOv, maxCharsPerChunk: safeMaxC, maxPerPage, skipReferences };
  }

  function chunkPages(pages, { pagesPerChunk = 4, overlap = 1, maxChars = 24000, skipReferences = true } = {}) {
    const list = Array.isArray(pages) ? pages : [];
    if (!list.length) return [];
    const ppc = Math.max(1, Math.floor(pagesPerChunk));
    const ov = Math.max(0, Math.min(ppc - 1, Math.floor(overlap)));
    const budget = Math.max(500, Math.floor(maxChars));

    let seenReferences = false;
    const prepared = [];
    for (let idx = 0; idx < list.length; idx++) {
      const p = list[idx];
      const rawDisplay = pageDisplayText(p);
      let display = sanitizePromptPageText(rawDisplay);
      if (skipReferences) {
        // First trim any mid-page References tail so concluding prose above References is preserved!
        const trimmed = trimReferencesTail(display, { pageIndex: idx, totalPages: list.length });
        if (trimmed.trimmed) {
          seenReferences = true;
          display = trimmed.text;
          if (display.length < 45) continue;
        } else if (isBibliographyPageText(display, { pageIndex: idx, totalPages: list.length, seenReferences })) {
          seenReferences = true;
          continue;
        }
      } else if (hasReferencesHeadingInText(display)) {
        seenReferences = true;
      }
      // Skip pure publisher-copyright pages that become near-empty after boilerplate stripping
      if (rawDisplay.length >= 80 && display.length < 60) {
        continue;
      }
      prepared.push({ page: p, display });
    }
    if (!prepared.length) {
      for (const p of list) prepared.push({ page: p, display: sanitizePromptPageText(pageDisplayText(p)) || pageDisplayText(p) });
    }

    const chunks = [];
    let i = 0;
    while (i < prepared.length) {
      let end = i;
      let chars = 0;
      const chunkItems = [];
      while (end < prepared.length && chunkItems.length < ppc) {
        const entry = prepared[end];
        const addLen = entry.display.length + 32;
        if (chunkItems.length > 0 && chars + addLen > budget) break;
        chunkItems.push(entry);
        chars += addLen;
        end++;
      }
      chunks.push({
        index: chunks.length,
        pages: chunkItems.map((e) => e.page),
        texts: chunkItems.map((e) => e.display),
      });
      if (end >= prepared.length) break;
      i = Math.max(i + 1, end - ov);
    }
    return chunks;
  }

  // ── Prompt & Schema Builder ───────────────────────────────────────────────

  function buildPrompt(chunk, taxonomy, { maxPerPage = 3, activeProfiles = null } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    if (!activeSlots.length) {
      throw new Error("At least one taxonomy slot must be enabled");
    }

    const pages = chunk && Array.isArray(chunk.pages) ? chunk.pages : [];
    const texts = chunk && Array.isArray(chunk.texts) ? chunk.texts : pages.map(pageDisplayText);
    const cap = Math.max(1, Number(maxPerPage) || 3);
    const nPages = Math.max(1, pages.length);
    const minTarget = Math.min(nPages * cap, Math.max(3, nPages));
    const maxTarget = nPages * cap;

    const slotIds = activeSlots.map((s) => s.num);
    const catLines = activeSlots
      .map((s) => `- Slot "${s.num}" | ${s.name || "Slot " + s.num} | ${s.label || s.name}`)
      .join("\n");

    const focusProfiles = normalizeResearchProfiles(activeProfiles).filter(
      (p) => p.enabled !== false && (p.objective || p.contextBrief || p.lensEntries.length)
    );
    const focusLines = [];
    if (focusProfiles.length) {
      focusLines.push(
        "",
        "Researcher Reading Focus (optional priority cue — quotes MUST still be strictly verbatim from the page text and assigned to the best-fitting taxonomy slot above):"
      );
      for (const fp of focusProfiles.slice(0, 4)) {
        const lensTxt = fp.lensEntries
          .slice(0, 6)
          .map((l) => (l.description ? `${l.name} (${l.description.slice(0, 90)})` : l.name))
          .join("; ");
        const briefSnippet = (fp.contextBrief || fp.objective || "").replace(/\s+/g, " ").slice(0, 260);
        focusLines.push(
          `- ${fp.name}: ${briefSnippet}${lensTxt ? ` | Lenses: ${lensTxt}` : ""}`
        );
      }
    }

    const system = [
      "You are an academic reading assistant performing a thorough first-pass scholarly triage on PDF page text.",
      "Classify high-signal passages across the entire chunk using ONLY the user's active semantic taxonomy categories listed below:",
      catLines,
      ...focusLines,
      "",
      "Strict rules:",
      "1. Copy quotes character-for-character verbatim from a single page's body prose (1 to 3 complete sentences, 8 to 65 words). Never use ellipses, never paraphrase, never merge text across pages, and never include article titles, author bylines, running headers/footers, publisher copyright notices, COI/funding disclosures, numerical tables, or bibliography entries.",
      `2. Scan EVERY substantive body page in this chunk from first to last. Do NOT stop after the first page or two: aim for 1 to ${cap} high-signal highlights on every substantive page (typically ${minTarget} to ${maxTarget} highlights across this ${nPages}-page chunk when substantive text is present).`,
      `3. Match each quote STRICTLY to the single enabled slot whose label genuinely describes that passage's role. Use ONLY these exact slot IDs: ${slotIds.map((id) => `"${id}"`).join(", ")}. NEVER force a quote into a category just to use that slot (for example, ONLY assign Knowledge Gaps / Future Research when the authors explicitly state an unresolved gap, limitation, or call for future study — NEVER tag hypotheses being tested, experimental manipulations, replications, power/sample-size analyses, alternative model tests, or empirical p-value findings as Knowledge Gaps; classify study designs/tests under Methods and statistical outcomes under Results). Use ALL enabled slots naturally whenever passages fit (including Noteworthy/Emphasis, Context/Background, and Standout Emphasis when enabled).`,
      "4. Provide a concise reason (25 words or fewer) explaining why the quote fits that slot.",
      "5. Provide 1 to 3 synthesized takeaways per slot that actually has highlights, listing the exact `highlightIds` supporting each takeaway.",
      "6. Every highlight `id` must be a unique string (e.g. \"h1\", \"h2\").",
      "7. Return strictly valid JSON matching the requested schema.",
    ].join("\n");

    const userParts = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pageNum = (p.pageIndex || 0) + 1;
      const lbl = p.label != null && String(p.label).trim() !== "" ? String(p.label) : String(pageNum);
      userParts.push(`[[PAGE ${pageNum} | label ${lbl}]]\n${texts[i] || ""}`);
    }
    const user = userParts.join("\n\n");

    const schema = {
      type: "OBJECT",
      properties: {
        highlights: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              id: { type: "STRING" },
              page: { type: "INTEGER" },
              slot: { type: "STRING", enum: slotIds },
              quote: { type: "STRING" },
              reason: { type: "STRING" },
            },
            required: ["id", "page", "slot", "quote", "reason"],
          },
        },
        takeaways: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              slot: { type: "STRING", enum: slotIds },
              text: { type: "STRING" },
              highlightIds: { type: "ARRAY", items: { type: "STRING" } },
            },
            required: ["slot", "text", "highlightIds"],
          },
        },
      },
      required: ["highlights", "takeaways"],
    };

    return { system, user, schema };
  }

  // ── BYOK LLM Adapter ──────────────────────────────────────────────────────

  function redactKey(text, apiKey) {
    let out = String(text || "");
    if (apiKey && String(apiKey).length >= 4) {
      out = out.split(String(apiKey)).join("[REDACTED]");
    }
    return out;
  }

  function buildGeminiRequest(cfg, prompt) {
    const model = encodeURIComponent(String(cfg.model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const headers = {
      "Content-Type": "application/json",
      "x-goog-api-key": String(cfg.apiKey || ""),
    };
    const body = {
      systemInstruction: {
        parts: [{ text: prompt.system }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: prompt.user }],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 32768,
        responseMimeType: "application/json",
        responseSchema: prompt.schema,
      },
    };
    return { url, method: "POST", headers, body: JSON.stringify(body) };
  }

  function extractGeminiText(json) {
    const cand = json && Array.isArray(json.candidates) ? json.candidates[0] : null;
    const parts = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts : [];
    const nonThought = parts.filter((p) => p && !p.thought && typeof p.text === "string");
    const chosen = nonThought.length ? nonThought : parts.filter((p) => p && typeof p.text === "string");
    return chosen.map((p) => p.text).join("").trim();
  }

  function buildAnthropicRequest(cfg, prompt) {
    const base = String(cfg.baseURL || "https://api.anthropic.com").trim().replace(/\/+$/, "");
    const url = /\/v1\/messages$/i.test(base) ? base : `${base}/v1/messages`;
    const headers = {
      "Content-Type": "application/json",
      "x-api-key": String(cfg.apiKey || ""),
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    };
    const jsonExample =
      (prompt && typeof prompt.jsonExample === "string" && prompt.jsonExample.trim()) ||
      'Respond ONLY with a single valid JSON object in this exact shape: {"highlights":[{"id":"h1","page":1,"slot":"1","quote":"verbatim sentence from page","reason":"brief explanation"}],"takeaways":[{"slot":"1","text":"synthesized takeaway","highlightIds":["h1"]}]}.';
    const bodyObj = {
      model: String(cfg.model || DEFAULT_ANTHROPIC_MODEL).trim() || DEFAULT_ANTHROPIC_MODEL,
      max_tokens: 16384,
      system: prompt.system + "\n\n" + jsonExample,
      messages: [
        { role: "user", content: prompt.user },
      ],
    };
    return { url, method: "POST", headers, body: JSON.stringify(bodyObj) };
  }

  function extractAnthropicText(json) {
    const blocks = json && Array.isArray(json.content) ? json.content : [];
    return blocks
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text)
      .join("")
      .trim();
  }

  function buildOpenAIRequest(cfg, prompt) {
    const base = String(cfg.baseURL || "http://localhost:11434/v1").trim().replace(/\/+$/, "");
    const url = `${base}/chat/completions`;
    const headers = {
      "Content-Type": "application/json",
    };
    const apiKey = String(cfg.apiKey || "").trim();
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    const jsonExample =
      (prompt && typeof prompt.jsonExample === "string" && prompt.jsonExample.trim()) ||
      'Respond ONLY with a single valid JSON object in this exact shape: {"highlights":[{"id":"h1","page":1,"slot":"1","quote":"verbatim sentence from page","reason":"brief explanation"}],"takeaways":[{"slot":"1","text":"synthesized takeaway","highlightIds":["h1"]}]}.';
    const bodyObj = {
      model: String(cfg.model || "llama3.1").trim() || "llama3.1",
      temperature: 0.2,
      messages: [
        { role: "system", content: prompt.system + "\n\n" + jsonExample },
        { role: "user", content: prompt.user },
      ],
    };
    if (cfg.jsonMode) {
      bodyObj.response_format = { type: "json_object" };
    }
    return { url, method: "POST", headers, body: JSON.stringify(bodyObj) };
  }

  function extractOpenAIText(json) {
    const choice = json && Array.isArray(json.choices) ? json.choices[0] : null;
    const msg = choice && choice.message ? choice.message : null;
    return msg && typeof msg.content === "string" ? msg.content.trim() : "";
  }

  async function listProviderModels(cfg, http) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String((cfg && cfg.provider) || "gemini").toLowerCase();
    const apiKey = String((cfg && cfg.apiKey) || "").trim();
    let req;
    if (provider === "gemini") {
      if (!apiKey) throw new Error("Enter a Gemini API key first.");
      req = {
        url: "https://generativelanguage.googleapis.com/v1beta/models?pageSize=100",
        method: "GET",
        headers: { "x-goog-api-key": apiKey },
        responseType: "text",
      };
    } else if (provider === "anthropic") {
      if (!apiKey) throw new Error("Enter an Anthropic API key first.");
      const base = String((cfg && cfg.baseURL) || "https://api.anthropic.com").trim().replace(/\/+$/, "");
      req = {
        url: `${base}/v1/models`,
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        responseType: "text",
      };
    } else {
      const base = String((cfg && cfg.baseURL) || "http://localhost:11434/v1").trim().replace(/\/+$/, "");
      const headers = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      req = { url: `${base}/models`, method: "GET", headers, responseType: "text" };
    }

    const res = await http(req);
    const status = res && typeof res.status === "number" ? res.status : 0;
    let parsed = res && res.json ? res.json : null;
    if (!parsed && res && typeof res.text === "string") {
      try { parsed = JSON.parse(res.text); } catch (_) { parsed = null; }
    }
    if (status < 200 || status >= 300) {
      const msg = (parsed && parsed.error && (parsed.error.message || JSON.stringify(parsed.error))) || `HTTP ${status}`;
      throw new Error(redactKey(msg, apiKey));
    }

    if (provider === "gemini") {
      const models = Array.isArray(parsed && parsed.models) ? parsed.models : [];
      return models
        .filter((m) => {
          const methods = Array.isArray(m && m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
          if (!methods.includes("generateContent")) return false;
          const id = String(m.name || "").replace(/^models\//, "");
          if (/(?:tts|image|embedding|lyria|transcribe|computer-use|aqa|robotics|veo|imagen)/i.test(id)) return false;
          return /^gemini-/i.test(id);
        })
        .map((m) => ({
          id: String(m.name || "").replace(/^models\//, ""),
          label: String(m.displayName || m.name || "").replace(/^models\//, ""),
        }));
    }

    const list = Array.isArray(parsed && parsed.data)
      ? parsed.data
      : Array.isArray(parsed && parsed.models)
      ? parsed.models
      : [];
    return list
      .map((m) => {
        const id = String((m && (m.id || m.name)) || "").trim();
        const label = String((m && (m.display_name || m.displayName || m.id || m.name)) || id).trim();
        return id ? { id, label } : null;
      })
      .filter(Boolean);
  }

  const RETRYABLE_HTTP_STATUS = new Set([429, 500, 502, 503, 504, 529]);
  const RETRYABLE_ERR_RE = /timeout|timed out|network|econnreset|socket|temporar|failed to fetch|ns_error_net|rate.?limit|overloaded/i;

  function parseRetryAfterMs(headers, maxDelayMs) {
    const raw = headerValue(headers, "Retry-After").trim();
    if (!raw) return null;
    if (/^\d+(?:\.\d+)?$/.test(raw)) {
      return Math.min(maxDelayMs, Math.max(0, Math.round(Number(raw) * 1000)));
    }
    const ts = Date.parse(raw);
    if (Number.isFinite(ts)) {
      return Math.min(maxDelayMs, Math.max(0, ts - Date.now()));
    }
    return null;
  }

  async function sleepCancelable(ms, isCancelled, customSleep) {
    const wait = Math.max(0, Number(ms) || 0);
    if (typeof isCancelled === "function" && isCancelled()) {
      throw new Error("Triage cancelled");
    }
    if (wait <= 0) return;
    if (typeof customSleep === "function") {
      await customSleep(wait);
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      return;
    }
    const deadline = Date.now() + wait;
    while (Date.now() < deadline) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      const slice = Math.min(150, Math.max(1, deadline - Date.now()));
      await new Promise((r) => setTimeout(r, slice));
    }
    if (typeof isCancelled === "function" && isCancelled()) {
      throw new Error("Triage cancelled");
    }
  }

  function isTemperatureUnsupportedError(status, msg) {
    if (status !== 400 && status !== 422) return false;
    const s = String(msg || "");
    return /temperature/i.test(s) && /(deprecat|unsupport|not\s+support|does\s+not\s+support|invalid|unrecognized|not\s+allowed|forbidden)/i.test(s);
  }

  function stripTemperatureFromBody(bodyStr) {
    if (typeof bodyStr !== "string" || !bodyStr.includes("temperature")) return null;
    try {
      const obj = JSON.parse(bodyStr);
      if (!obj || typeof obj !== "object") return null;
      let changed = false;
      if (Object.prototype.hasOwnProperty.call(obj, "temperature")) {
        delete obj.temperature;
        changed = true;
      }
      if (obj.generationConfig && typeof obj.generationConfig === "object" && Object.prototype.hasOwnProperty.call(obj.generationConfig, "temperature")) {
        delete obj.generationConfig.temperature;
        changed = true;
      }
      return changed ? JSON.stringify(obj) : null;
    } catch (_) {
      return null;
    }
  }

  async function callLLM(cfg, prompt, http, opts = {}) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String(cfg && cfg.provider ? cfg.provider : "gemini").toLowerCase();
    const req =
      provider === "openai"
        ? buildOpenAIRequest(cfg, prompt)
        : provider === "anthropic"
        ? buildAnthropicRequest(cfg, prompt)
        : buildGeminiRequest(cfg, prompt);
    let strippedTemp = false;

    const maxRetriesRaw =
      opts && opts.maxRetries != null
        ? opts.maxRetries
        : cfg && cfg.maxRetries != null
        ? cfg.maxRetries
        : 2;
    const maxRetries = Math.max(0, Math.min(6, Math.floor(Number(maxRetriesRaw) || 0)));
    const baseDelayMs = opts && opts.baseDelayMs != null ? Math.max(0, Number(opts.baseDelayMs)) : 1500;
    const maxDelayMs = opts && opts.maxDelayMs != null ? Math.max(baseDelayMs, Number(opts.maxDelayMs)) : 30000;
    const isCancelled = opts && typeof opts.isCancelled === "function" ? opts.isCancelled : null;
    const onRetry = opts && typeof opts.onRetry === "function" ? opts.onRetry : null;
    const customSleep = opts && typeof opts.sleep === "function" ? opts.sleep : null;

    for (let attempt = 0; ; attempt++) {
      if (isCancelled && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      let res = null;
      let transportErr = null;
      try {
        res = await http({
          url: req.url,
          method: req.method,
          headers: req.headers,
          body: req.body,
          responseType: "text",
        });
      } catch (e) {
        transportErr = new Error(redactKey(e && e.message ? e.message : String(e), cfg && cfg.apiKey));
      }

      if (transportErr) {
        const retryable = attempt < maxRetries && RETRYABLE_ERR_RE.test(transportErr.message);
        if (!retryable) throw transportErr;
        const delayMs =
          baseDelayMs === 0
            ? 0
            : Math.min(maxDelayMs, Math.round(baseDelayMs * Math.pow(2, attempt) + Math.random() * Math.min(350, baseDelayMs * 0.2)));
        if (onRetry) {
          onRetry({ attempt: attempt + 1, maxRetries, delayMs, status: 0, reason: transportErr.message });
        }
        await sleepCancelable(delayMs, isCancelled, customSleep);
        continue;
      }

      const status = res && typeof res.status === "number" ? res.status : 0;
      let parsedJson = res && res.json ? res.json : null;
      if (!parsedJson && res && typeof res.text === "string") {
        try { parsedJson = JSON.parse(res.text); } catch (_) { parsedJson = null; }
      }

      if (status < 200 || status >= 300) {
        const errMsg = (parsedJson && parsedJson.error && (parsedJson.error.message || JSON.stringify(parsedJson.error)))
          || (res && res.text ? res.text.slice(0, 300) : "")
          || `HTTP ${status}`;
        const safeMsg = redactKey(errMsg, cfg && cfg.apiKey);
        if (!strippedTemp && isTemperatureUnsupportedError(status, safeMsg)) {
          const nextBody = stripTemperatureFromBody(req.body);
          if (nextBody) {
            req.body = nextBody;
            strippedTemp = true;
            attempt--;
            continue;
          }
        }
        if (attempt < maxRetries && (RETRYABLE_HTTP_STATUS.has(status) || status === 0)) {
          const retryAfter = parseRetryAfterMs(res && res.headers, maxDelayMs);
          const backoff =
            baseDelayMs === 0
              ? 0
              : Math.min(maxDelayMs, Math.round(baseDelayMs * Math.pow(2, attempt) + Math.random() * Math.min(350, baseDelayMs * 0.2)));
          const delayMs = retryAfter != null ? retryAfter : backoff;
          if (onRetry) {
            onRetry({ attempt: attempt + 1, maxRetries, delayMs, status, reason: safeMsg });
          }
          await sleepCancelable(delayMs, isCancelled, customSleep);
          continue;
        }
        throw new Error(`LLM request failed (${status}): ${safeMsg}`);
      }

      const outText =
        provider === "openai"
          ? extractOpenAIText(parsedJson)
          : provider === "anthropic"
          ? extractAnthropicText(parsedJson)
          : extractGeminiText(parsedJson);
      if (!outText) {
        throw new Error("LLM returned an empty response");
      }
      return outText;
    }
  }

  function extractBalancedObjectsFromArray(src, keyName) {
    const keyRe = new RegExp(`"${keyName}"\\s*:\\s*\\[`);
    const m = keyRe.exec(src);
    if (!m) return [];
    let i = m.index + m[0].length;
    const items = [];
    let inStr = false;
    let esc = false;
    let objStart = -1;
    let depth = 0;

    for (; i < src.length; i++) {
      const ch = src[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === "{") {
        if (depth === 0) objStart = i;
        depth++;
      } else if (ch === "}") {
        if (depth > 0) {
          depth--;
          if (depth === 0 && objStart !== -1) {
            try {
              const parsed = JSON.parse(src.slice(objStart, i + 1));
              if (parsed && typeof parsed === "object") items.push(parsed);
            } catch (_) {}
            objStart = -1;
          }
        }
      } else if (ch === "]" && depth === 0) {
        break;
      }
    }
    return items;
  }

  function parseLLMJson(text) {
    let s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    else if (/^```(?:json)?\s*/i.test(s)) {
      s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    }
    const first = s.indexOf("{");
    if (first === -1) {
      throw new Error("No JSON object found in LLM response");
    }
    const last = s.lastIndexOf("}");
    let parseErr = null;
    if (last >= first) {
      try {
        const obj = JSON.parse(s.slice(first, last + 1));
        return {
          highlights: Array.isArray(obj.highlights) ? obj.highlights : [],
          takeaways: Array.isArray(obj.takeaways) ? obj.takeaways : [],
        };
      } catch (e) {
        parseErr = e;
      }
    } else {
      parseErr = new Error("Truncated JSON response (missing closing brace)");
    }

    // Graceful salvage for truncated JSON (e.g., MAX_TOKENS cut off mid-array)
    const slice = s.slice(first);
    const salvagedHl = extractBalancedObjectsFromArray(slice, "highlights").filter(
      (h) => h && typeof h.quote === "string" && h.quote.trim() && h.slot != null
    );
    const salvagedTw = extractBalancedObjectsFromArray(slice, "takeaways").filter(
      (t) => t && typeof t.text === "string" && t.text.trim() && t.slot != null
    );
    if (salvagedHl.length > 0) {
      return {
        highlights: salvagedHl,
        takeaways: salvagedTw,
        salvaged: true,
      };
    }
    throw parseErr || new Error("Malformed JSON in LLM response");
  }

  // ── Verbatim Triage Pipeline ──────────────────────────────────────────────

  function rangeOverlapRatio(aStart, aEnd, bStart, bEnd) {
    const inter = Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
    const minLen = Math.min(aEnd - aStart, bEnd - bStart);
    return minLen > 0 ? inter / minLen : 0;
  }

  async function runTriage({ pages, taxonomy, llm, opts = {}, onProgress = null, isCancelled = null } = {}) {
    const pageList = Array.isArray(pages) ? pages : [];
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    const activeSlotMap = new Map(activeSlots.map((s) => [String(s.num), s]));

    const chunks = chunkPages(pageList, {
      pagesPerChunk: opts.pagesPerChunk,
      overlap: opts.overlapPages != null ? opts.overlapPages : opts.overlap,
      maxChars: opts.maxCharsPerChunk != null ? opts.maxCharsPerChunk : opts.maxChars,
      skipReferences: opts.skipReferences !== false,
    });

    const pageByNum = new Map();
    for (const p of pageList) {
      pageByNum.set((p.pageIndex || 0) + 1, p);
    }

    const highlights = [];
    const skipped = [];
    const verifiedById = new Map();
    const keptRangesByPage = new Map(); // pageIndex -> [{ start, end, order }]
    const keptTextKeys = new Set(); // intra-document exact quote dedup across pages
    const takeawaysBySlot = new Map();
    let droppedTakeaways = 0;
    let autoHealedChunks = 0;
    const enableAutoHeal = opts.autoHealThinChunks !== false;

    for (let k = 0; k < chunks.length; k++) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      if (typeof onProgress === "function") {
        onProgress({ chunkIndex: k, totalChunks: chunks.length, pagesScanned: pageList.length });
      }
      const chunk = chunks[k];
      const basePrompt = buildPrompt(chunk, taxonomy, {
        maxPerPage: opts.maxPerPage,
        activeProfiles: opts.activeProfiles || null,
      });
      const chunkBodyChars = (Array.isArray(chunk.texts) ? chunk.texts : []).reduce(
        (sum, t) => sum + String(t || "").trim().length,
        0
      );

      const processChunkPass = async (promptObj, passSuffix) => {
        let parsed = null;
        for (let parseTry = 0; parseTry < 2; parseTry++) {
          if (typeof isCancelled === "function" && isCancelled()) {
            throw new Error("Triage cancelled");
          }
          const raw = await llm(promptObj, chunk);
          try {
            parsed = parseLLMJson(raw);
            break;
          } catch (parseErr) {
            if (parseTry === 1) {
              throw new Error(`Chunk ${k + 1}/${chunks.length} returned malformed/truncated JSON: ${parseErr.message || parseErr}`);
            }
          }
        }

        const idMap = new Map();
        const chunkPageSet = new Set(chunk.pages);
        const passVerified = [];
        const passSkipped = [];

        for (const h of parsed.highlights) {
          if (!h || typeof h !== "object") continue;
          const slotNum = String(h.slot || "").trim();
          const quote = String(h.quote || "").trim();
          const claimedPageNum = Number(h.page) || 0;
          const rawId = String(h.id || "");
          const prefixedId = `c${k}${passSuffix}_${rawId || String(highlights.length + passVerified.length + skipped.length + passSkipped.length + 1)}`;

          if (!activeSlotMap.has(slotNum)) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "disabled-or-unknown-slot" });
            continue;
          }
          const qNormKey = normalizeKey(quote);
          if (qNormKey.length < MIN_KEY_LEN) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "too-short" });
            continue;
          }
          const noiseReason = isNoiseHighlight(quote);
          if (noiseReason) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: noiseReason });
            continue;
          }
          if (keptTextKeys.has(qNormKey)) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "duplicate" });
            continue;
          }

          const searchOrder = [];
          const claimedPage = pageByNum.get(claimedPageNum);
          if (claimedPage) searchOrder.push(claimedPage);
          for (const cp of chunk.pages) {
            if (cp !== claimedPage) searchOrder.push(cp);
          }
          for (const ap of pageList) {
            if (!chunkPageSet.has(ap) && ap !== claimedPage) searchOrder.push(ap);
          }

          let matched = null;
          let matchedPage = null;
          for (const candidate of searchOrder) {
            const m = matchQuote(candidate, quote);
            if (m) {
              matched = m;
              matchedPage = candidate;
              break;
            }
          }

          if (!matched || !matchedPage) {
            passSkipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "not-verbatim" });
            continue;
          }

          const existingRanges = keptRangesByPage.get(matchedPage.pageIndex) || [];
          const isDup = existingRanges.some(
            (r) => r.order === matched.order && rangeOverlapRatio(r.start, r.end, matched.start, matched.end) >= 0.5
          );
          if (isDup) {
            passSkipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "duplicate" });
            continue;
          }

          const rects = rectsForItems(matchedPage.items, matched.itemIdxs);
          if (!rects.length) {
            passSkipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "not-verbatim" });
            continue;
          }

          const text = textForItems(matchedPage.items, matched.itemIdxs);
          const firstItem = matchedPage.items[matched.itemIdxs[0]];
          const offset = firstItem && typeof firstItem.offset === "number" ? firstItem.offset : matched.itemIdxs[0];
          const sortIndex = sortIndexFor(matchedPage.pageIndex, offset, rects, matchedPage.view);
          const pageLabel = matchedPage.label != null && String(matchedPage.label).trim() !== ""
            ? String(matchedPage.label)
            : String(matchedPage.pageIndex + 1);
          const actualPageNum = matchedPage.pageIndex + 1;
          const relocatedFrom = claimedPageNum && claimedPageNum !== actualPageNum ? claimedPageNum : null;

          existingRanges.push({ start: matched.start, end: matched.end, order: matched.order });
          keptRangesByPage.set(matchedPage.pageIndex, existingRanges);
          keptTextKeys.add(qNormKey);

          const rec = {
            id: prefixedId,
            pageIndex: matchedPage.pageIndex,
            pageLabel,
            slot: slotNum,
            quote,
            text,
            rects,
            sortIndex,
            reason: String(h.reason || "").trim(),
            order: matched.order,
            relocatedFrom,
          };
          passVerified.push(rec);
          verifiedById.set(prefixedId, rec);
          if (rawId) idMap.set(rawId, prefixedId);
        }

        return { parsed, idMap, passVerified, passSkipped };
      };

      let passRes = await processChunkPass(basePrompt, "");
      const notVerbatimCount = passRes.passSkipped.filter((s) => s.reason === "not-verbatim").length;
      if (
        enableAutoHeal &&
        chunkBodyChars >= 1800 &&
        passRes.passVerified.length === 0 &&
        (passRes.parsed.highlights.length === 0 || notVerbatimCount >= 2)
      ) {
        const healPrompt = Object.assign({}, basePrompt, {
          system:
            basePrompt.system +
            "\n\nSELF-CORRECTION: Your previous pass over this substantive chunk yielded 0 exact verbatim matches (quotes were either missing or paraphrased). Copy 2 to 6 exact, unmodified complete sentences character-for-character verbatim from the page text below (zero paraphrasing, zero ellipses).",
        });
        try {
          const retryRes = await processChunkPass(healPrompt, "r");
          if (retryRes.passVerified.length > 0) {
            autoHealedChunks++;
            passRes = retryRes;
          }
        } catch (_) {
          // Keep original pass result if heal pass errors
        }
      }

      highlights.push(...passRes.passVerified);
      skipped.push(...passRes.passSkipped);

      for (const tw of passRes.parsed.takeaways) {
        if (!tw || typeof tw !== "object") continue;
        const slotNum = String(tw.slot || "").trim();
        const twText = String(tw.text || "").trim();
        if (!activeSlotMap.has(slotNum) || !twText) {
          droppedTakeaways++;
          continue;
        }
        const refs = Array.isArray(tw.highlightIds) ? tw.highlightIds : [];
        const validRefs = [];
        for (const r of refs) {
          const mapped =
            passRes.idMap.get(String(r)) ||
            (verifiedById.has(`c${k}_${r}`) ? `c${k}_${r}` : null) ||
            (verifiedById.has(`c${k}r_${r}`) ? `c${k}r_${r}` : null);
          if (mapped && !validRefs.includes(mapped)) {
            validRefs.push(mapped);
          }
        }
        if (!validRefs.length) {
          droppedTakeaways++;
          continue;
        }
        if (!takeawaysBySlot.has(slotNum)) takeawaysBySlot.set(slotNum, []);
        const arr = takeawaysBySlot.get(slotNum);
        if (arr.length < 5) {
          arr.push({ slot: slotNum, text: twText, highlightIds: validRefs });
        }
      }
    }

    const takeaways = [];
    for (const s of activeSlots) {
      const list = takeawaysBySlot.get(s.num);
      if (list) takeaways.push(...list);
    }

    const bySlot = {};
    for (const h of highlights) {
      bySlot[h.slot] = (bySlot[h.slot] || 0) + 1;
    }

    const bodyPagesCount = new Set(chunks.flatMap((c) => c.pages.map((p) => p.pageIndex))).size;

    return {
      pagesScanned: pageList.length,
      bodyPagesScanned: bodyPagesCount,
      chunks: chunks.length,
      highlights,
      skipped,
      takeaways,
      stats: {
        verified: highlights.length,
        skipped: skipped.length,
        bySlot,
        droppedTakeaways,
        autoHealedChunks,
      },
    };
  }

  // ── Lightweight On-the-Fly Self-Auditor (Zero Extra LLM Cost) ─────────────

  function auditTriagePlan(plan, { pages = null, taxonomy = null, synthesis = null, activeProfiles = null } = {}) {
    const hl = Array.isArray(plan && plan.highlights) ? plan.highlights : [];
    const sk = Array.isArray(plan && plan.skipped) ? plan.skipped : [];
    const verified = hl.length;
    const skipped = sk.length;
    const precisionPct = verified + skipped > 0 ? Math.round((1000 * verified) / (verified + skipped)) / 10 : 100;

    // Identify substantive body pages
    let bodyPageIndices = [];
    if (Array.isArray(pages) && pages.length) {
      let seenRefs = false;
      for (let idx = 0; idx < pages.length; idx++) {
        const raw = pageDisplayText(pages[idx]);
        let disp = sanitizePromptPageText(raw);
        const trimmed = trimReferencesTail(disp, { pageIndex: idx, totalPages: pages.length });
        if (trimmed.trimmed) {
          seenRefs = true;
          disp = trimmed.text;
          if (disp.length >= 45) bodyPageIndices.push(pages[idx].pageIndex);
          continue;
        }
        if (isBibliographyPageText(disp, { pageIndex: idx, totalPages: pages.length, seenReferences: seenRefs })) {
          seenRefs = true;
          continue;
        }
        if (disp.length >= 300) bodyPageIndices.push(pages[idx].pageIndex);
      }
      if (!bodyPageIndices.length) bodyPageIndices = pages.map((p) => p.pageIndex);
    } else {
      const total = Math.max(1, Number((plan && (plan.bodyPagesScanned || plan.pagesScanned)) || 0));
      for (let i = 0; i < total; i++) bodyPageIndices.push(i);
    }

    const coveredSet = new Set(hl.map((h) => Number(h.pageIndex)));
    const bodyPages = bodyPageIndices.length;
    const bodyCovered = bodyPageIndices.filter((pi) => coveredSet.has(pi)).length;
    const bodyCoveragePct = bodyPages > 0 ? Math.round((1000 * bodyCovered) / bodyPages) / 10 : 100;

    // Longest consecutive unhighlighted body-page gap
    let maxGap = 0;
    let maxGapRange = null;
    let runStart = null;
    let runLen = 0;
    for (let i = 0; i < bodyPageIndices.length; i++) {
      const pi = bodyPageIndices[i];
      if (!coveredSet.has(pi)) {
        if (runLen === 0) runStart = pi + 1;
        runLen++;
        if (runLen > maxGap) {
          maxGap = runLen;
          maxGapRange = [runStart, pi + 1];
        }
      } else {
        runLen = 0;
      }
    }

    // Slot balance & gap-slot drift heuristic
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s.enabled !== false
    );
    const slotByNum = new Map(activeSlots.map((s) => [String(s.num), s]));
    const bySlot = {};
    let suspectedGapDriftCount = 0;
    const gapCueRe = /\b(?:future|further|gap|gaps|remain|remains|unclear|unknown|unexplored|limit|limitation|limitations|challenge|challenges|hurdle|unresolved|open\s+question|warrant|merit|need\s+(?:for|to)|caveat|shortcoming|debate|question|tension|paradox|lack(?:s|ing)?)\b/i;

    for (const h of hl) {
      const k = String(h.slot);
      bySlot[k] = (bySlot[k] || 0) + 1;
      const slotMeta = slotByNum.get(k);
      if (slotMeta && /\b(?:gap|further\s+research|future)\b/i.test(String(slotMeta.label || ""))) {
        if (!gapCueRe.test(String(h.text || ""))) {
          suspectedGapDriftCount++;
        }
      }
    }
    const slotsUsed = Object.keys(bySlot).length;
    let dominantSlot = null;
    let dominantCount = 0;
    for (const [k, v] of Object.entries(bySlot)) {
      if (v > dominantCount) {
        dominantCount = v;
        dominantSlot = k;
      }
    }
    const dominantPct = verified > 0 ? Math.round((1000 * dominantCount) / verified) / 10 : 0;

    // Pass 2 lens grounding & identical anchor-set check
    const profiles = resolveActiveProfilesArg(null, activeProfiles);
    const connList = Array.isArray(synthesis && synthesis.projectConnectionsList)
      ? synthesis.projectConnectionsList
      : Array.isArray(plan && plan.projectConnectionsList)
      ? plan.projectConnectionsList
      : [];
    const expectedLenses = profiles.reduce((sum, p) => sum + (p.lenses ? p.lenses.length : 0), 0);
    const groundedLenses = connList.reduce((sum, blk) => sum + (Array.isArray(blk.items) ? blk.items.length : 0), 0);
    let identicalAnchorSets = 0;
    for (const blk of connList) {
      const items = Array.isArray(blk.items) ? blk.items : [];
      if (items.length >= 3) {
        const sigs = items.map((it) => (Array.isArray(it.highlightIds) ? [...it.highlightIds].sort().join(",") : ""));
        if (sigs[0] && sigs.every((sg) => sg === sigs[0])) {
          identicalAnchorSets++;
        }
      }
    }

    const warnings = [];
    if (verified === 0) {
      warnings.push({ code: "zero-highlights", severity: "warn", message: "0 verified highlights produced." });
    } else {
      if (verified + skipped >= 5 && precisionPct < 60) {
        warnings.push({
          code: "low-precision",
          severity: "warn",
          message: `Low verbatim precision (${precisionPct}% — ${skipped} candidates dropped). Consider a stronger model or cleaner OCR.`,
        });
      }
      if (bodyPages >= 6 && bodyCoveragePct < 55) {
        warnings.push({
          code: "low-coverage",
          severity: "warn",
          message: `Low body-page coverage (${bodyCovered}/${bodyPages} pages, ${bodyCoveragePct}%).`,
        });
      }
      if (maxGap >= 4 && maxGapRange) {
        warnings.push({
          code: "page-gap",
          severity: "warn",
          message: `${maxGap} consecutive unhighlighted body pages (pp. ${maxGapRange[0]}–${maxGapRange[1]}).`,
        });
      }
      if (bodyPages >= 6 && verified / bodyPages < 0.45) {
        warnings.push({
          code: "low-yield",
          severity: "warn",
          message: `Thin highlight density (${verified} highlights across ${bodyPages} body pages).`,
        });
      }
      if (verified >= 10 && activeSlots.length >= 4 && dominantPct >= 50) {
        const domName = (slotByNum.get(dominantSlot) && slotByNum.get(dominantSlot).name) || `Slot ${dominantSlot}`;
        warnings.push({
          code: "slot-skew",
          severity: "warn",
          message: `Heavy category skew: ${dominantPct}% of highlights concentrated in ${domName}.`,
        });
      }
      if (suspectedGapDriftCount >= 3) {
        warnings.push({
          code: "gap-slot-drift",
          severity: "warn",
          message: `${suspectedGapDriftCount} Knowledge Gaps highlights lack explicit gap/future-study language — spot-check slot assignment.`,
        });
      }
      if (identicalAnchorSets > 0) {
        warnings.push({
          code: "identical-lens-anchors",
          severity: "info",
          message: "All lenses in a Why It Matters block cited the exact same passage set — verify lens specificity.",
        });
      }
    }

    const autoHealed = Number((plan && plan.stats && plan.stats.autoHealedChunks) || 0);
    const warnCount = warnings.filter((w) => w.severity === "warn").length;
    const status = warnCount > 0 ? "warn" : "healthy";
    const summaryBadge =
      status === "healthy"
        ? `✅ Healthy · ${Math.round(bodyCoveragePct)}% cov · ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}${autoHealed ? ` · ${autoHealed} healed` : ""}`
        : `⚠️ ${warnCount} check${warnCount === 1 ? "" : "s"} · ${Math.round(bodyCoveragePct)}% cov · ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}`;

    return {
      ok: status === "healthy",
      status,
      verified,
      skipped,
      precisionPct,
      bodyPages,
      bodyCovered,
      bodyCoveragePct,
      maxGap,
      maxGapRange,
      slotsUsed,
      activeSlotCount: activeSlots.length,
      bySlot,
      dominantSlot,
      dominantPct,
      suspectedGapDriftCount,
      lensStats: {
        expectedLenses,
        groundedLenses,
        droppedConnections: Number((synthesis && synthesis.droppedConnections) || 0),
        identicalAnchorSets,
      },
      autoHealedChunks: autoHealed,
      warnings,
      summaryBadge,
    };
  }

  // ── Conceptual Synthesis & Multi-Objective Project Lens Grounding ─────────

  function resolveActiveProfilesArg(activeProfile, activeProfiles) {
    const rawList = Array.isArray(activeProfiles) && activeProfiles.length
      ? activeProfiles
      : activeProfile
      ? [activeProfile]
      : [];
    return normalizeResearchProfiles(rawList).filter(
      (p) => p.enabled !== false && (p.objective || p.contextBrief || p.lensEntries.length || p.sources.length)
    );
  }

  function buildSynthesisPrompt({ title = "Document", highlights = [], takeaways = [], taxonomy = null, activeProfile = null, activeProfiles = null } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    const slotIds = activeSlots.length ? activeSlots.map((s) => String(s.num)) : ["1"];
    const slotDesc = activeSlots
      .map((s) => `- Slot "${s.num}": ${s.name}${s.label ? " — " + s.label : ""}`)
      .join("\n");

    const profiles = resolveActiveProfilesArg(activeProfile, activeProfiles);
    const hasProfiles = profiles.length > 0;
    const isMultiProfile = profiles.length > 1;

    const sysLines = [
      "You are an academic synthesis assistant building a conceptual overview from ALREADY-VERIFIED paper highlights.",
      "Never fabricate claims or quotes about what the target article says. Anchor every claim in the verified highlights and takeaways provided below.",
      "",
      "Active taxonomy slots:",
      slotDesc || '- Slot "1": General',
      "",
      "Produce strictly valid JSON containing:",
      "1. `thesis`: One crisp 1-2 sentence synthesis of the document's core argument.",
      "2. `diagramTitle`: Short descriptive title (3-7 words) for a conceptual flow diagram.",
      "3. `nodes`: 3 to 5 concise concept nodes ({ id, label (<= 32 chars), sublabel (<= 48 chars), slot (exact active slot ID) }).",
      "4. `edges`: 2 to 6 directed relationships between node IDs ({ from, to, label (<= 22 chars) }).",
    ];

    if (hasProfiles) {
      sysLines.push(
        isMultiProfile
          ? "5. `objectiveBlocks`: Perform deep conceptual bridging for EACH of the user's active Research Objectives below."
          : `5. \`projectConnections\`: Perform deep conceptual bridging for the user's active Research Objective "${profiles[0].name}":`,
        "   - IMPORTANT: The user's theoretical framework terms, external citation names, or novel working constructs do NOT need to appear verbatim in the target article!",
        "   - Your job is scholarly interpretive synthesis: examine how the verified findings, psychological/social mechanisms, tensions, methods, or gaps in THIS article inform, support, challenge, parallel, or contextualize each lens.",
        "   - STRICT CONCEPT BOUNDARY: Keep the user's Research Objective framework and the target article's concepts strictly distinct. NEVER attribute a concept, variable, model assumption, or statistical condition from the target article to the user's framework.",
        "   - RESPECT LENS DEFINITIONS: Interpret each lens strictly according to its definition in the Research Objective / Primed Theoretical Context — NOT by generic everyday dictionary meanings of a single word (for example, do not conflate 'historical authenticity' [provenance/origin] with general history, or 'values authenticity' [moral/expressive integrity] with monetary price).",
        isMultiProfile
          ? "   - Return one entry in `objectiveBlocks` per active objective (`{ profileId, items: [{ lens, text, highlightIds }] }`)."
          : "   - Return an array of `{ lens, text, highlightIds }` items inside `projectConnections`.",
        "   - For every lens that connects substantively, write a crisp, insightful 1-2 sentence synthesis in `text` explaining the concrete conceptual link, and cite 1 or more exact `highlightIds` from the verified list below as empirical anchor. If a lens has NO genuine, substantive link to this article's verified evidence, OMIT that lens rather than forcing a strained or fabricated parallel."
      );
      for (const prof of profiles) {
        sysLines.push("", `   === Research Objective [profileId="${prof.id}"]: ${prof.name} ===`);
        if (prof.objective) sysLines.push(`   Overarching Goal / Framework: ${prof.objective}`);
        if (prof.boundaryCriteria) sysLines.push(`   Boundary / Scope Criteria: ${prof.boundaryCriteria}`);
        const sourceExcerpts = !prof.contextBrief && prof.sources.length
          ? prof.sources
              .map((s) => `[${s.title}] ${s.excerpt || ""}`.trim())
              .filter(Boolean)
              .join(" | ")
              .slice(0, 1400)
          : "";
        const primer = prof.contextBrief || sourceExcerpts;
        if (primer) {
          sysLines.push(`   Primed Theoretical Context: ${primer.slice(0, 2200)}`);
        }
        if (prof.lensEntries.length) {
          sysLines.push(`   Analytical Lenses (${prof.lenses.join(", ")}):`);
          for (const l of prof.lensEntries) {
            sysLines.push(l.description ? `     - ${l.name}: ${l.description}` : `     - ${l.name}`);
          }
        }
      }
    }

    const hlLines = (Array.isArray(highlights) ? highlights : []).slice(0, 50).map((h) => {
      const snippet = String(h.text || "").slice(0, 340);
      return `- [${h.id}] (slot "${h.slot}", p. ${h.pageLabel || "?"}): "${snippet}"${h.reason ? ` — Note: ${h.reason}` : ""}`;
    });
    const twLines = (Array.isArray(takeaways) ? takeaways : []).slice(0, 24).map((t) => {
      const refs = Array.isArray(t.highlightIds) ? t.highlightIds.join(", ") : "";
      return `- (slot "${t.slot}", refs: ${refs}): ${t.text}`;
    });

    const userParts = [`Document: ${title}`, "", "Verified Highlights:", hlLines.join("\n") || "(none)"];
    if (twLines.length) {
      userParts.push("", "Takeaways:", twLines.join("\n"));
    }

    const properties = {
      thesis: { type: "STRING" },
      diagramTitle: { type: "STRING" },
      nodes: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            id: { type: "STRING" },
            label: { type: "STRING" },
            sublabel: { type: "STRING" },
            slot: { type: "STRING", enum: slotIds },
          },
          required: ["id", "label", "slot"],
        },
      },
      edges: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            from: { type: "STRING" },
            to: { type: "STRING" },
            label: { type: "STRING" },
          },
          required: ["from", "to", "label"],
        },
      },
    };
    const required = ["thesis", "diagramTitle", "nodes", "edges"];

    if (hasProfiles) {
      const connItemSchema = {
        type: "OBJECT",
        properties: {
          lens: { type: "STRING" },
          text: { type: "STRING" },
          highlightIds: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["lens", "text", "highlightIds"],
      };
      if (isMultiProfile) {
        properties.objectiveBlocks = {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              profileId: { type: "STRING" },
              items: { type: "ARRAY", items: connItemSchema },
            },
            required: ["profileId", "items"],
          },
        };
        required.push("objectiveBlocks");
      } else {
        properties.projectConnections = {
          type: "ARRAY",
          items: connItemSchema,
        };
        required.push("projectConnections");
      }
    }

    const jsonExample = !hasProfiles
      ? 'Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}]}.'
      : isMultiProfile
      ? `Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}],"objectiveBlocks":[{"profileId":"${profiles[0].id}","items":[{"lens":"Lens","text":"Grounded conceptual connection","highlightIds":["c0_h1"]}]}]}.`
      : 'Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}],"projectConnections":[{"lens":"Lens","text":"Grounded conceptual connection","highlightIds":["c0_h1"]}]}.';

    return {
      system: sysLines.join("\n"),
      user: userParts.join("\n"),
      schema: { type: "OBJECT", properties, required },
      jsonExample,
    };
  }

  function parseAndValidateSynthesis(rawText, { highlights = [], taxonomy = null, activeProfile = null, activeProfiles = null } = {}) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) {
      throw new Error("No JSON object found in synthesis response");
    }
    const obj = JSON.parse(s.slice(first, last + 1));

    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const activeSlotIds = new Set(slots.filter((sl) => sl.enabled !== false).map((sl) => String(sl.num)));
    const fallbackSlot = slots[0] ? String(slots[0].num) : "1";

    const thesis = String(obj.thesis || "").replace(/\s+/g, " ").trim().slice(0, 420);
    const diagramTitle = String(obj.diagramTitle || "Conceptual Synthesis").replace(/\s+/g, " ").trim().slice(0, 80);

    const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : [];
    const nodes = [];
    const seenIds = new Set();
    for (const n of rawNodes) {
      if (!n || typeof n !== "object") continue;
      const id = String(n.id || "").trim();
      const label = String(n.label || "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (!id || !label || seenIds.has(id)) continue;
      seenIds.add(id);
      const rawSlot = String(n.slot || "").trim();
      const slot = activeSlotIds.has(rawSlot) ? rawSlot : fallbackSlot;
      const sublabel = String(n.sublabel || "").replace(/\s+/g, " ").trim().slice(0, 90);
      nodes.push({ id, label, sublabel, slot });
      if (nodes.length >= 6) break;
    }

    const rawEdges = Array.isArray(obj.edges) ? obj.edges : [];
    const edges = [];
    for (const e of rawEdges) {
      if (!e || typeof e !== "object") continue;
      const from = String(e.from || "").trim();
      const to = String(e.to || "").trim();
      if (!from || !to || from === to || !seenIds.has(from) || !seenIds.has(to)) continue;
      const label = String(e.label || "").replace(/\s+/g, " ").trim().slice(0, 40);
      edges.push({ from, to, label });
      if (edges.length >= 8) break;
    }

    const diagram = nodes.length >= 2 ? { title: diagramTitle, nodes, edges } : null;

    const profiles = resolveActiveProfilesArg(activeProfile, activeProfiles);
    const verifiedIdSet = new Set((Array.isArray(highlights) ? highlights : []).map((h) => String(h.id)));
    let droppedConnections = 0;

    const validateItems = (rawItems) => {
      const valid = [];
      let dropped = 0;
      for (const item of Array.isArray(rawItems) ? rawItems : []) {
        if (!item || typeof item !== "object") continue;
        const text = String(item.text || "").replace(/\s+/g, " ").trim();
        if (!text) {
          dropped++;
          continue;
        }
        const refs = Array.isArray(item.highlightIds) ? item.highlightIds : [];
        const validIds = [];
        for (const r of refs) {
          const idStr = String(r || "").trim();
          if (verifiedIdSet.has(idStr) && !validIds.includes(idStr)) {
            validIds.push(idStr);
          }
        }
        if (!validIds.length) {
          dropped++;
          continue;
        }
        const lens = String(item.lens || "Project Lens").replace(/\s+/g, " ").trim().slice(0, 64) || "Project Lens";
        valid.push({ lens, text, highlightIds: validIds });
      }
      droppedConnections += dropped;
      return { valid, dropped };
    };

    const projectConnectionsList = [];
    const objectiveDiagnostics = [];

    if (profiles.length) {
      const rawBlocks = Array.isArray(obj.objectiveBlocks) ? obj.objectiveBlocks : [];
      const legacyItems = Array.isArray(obj.projectConnections) ? obj.projectConnections : [];

      for (let idx = 0; idx < profiles.length; idx++) {
        const prof = profiles[idx];
        let matchedBlock = rawBlocks.find(
          (b) => b && String(b.profileId || "").trim() === prof.id
        );
        if (!matchedBlock && rawBlocks.length === profiles.length && rawBlocks[idx]) {
          matchedBlock = rawBlocks[idx];
        }
        const rawItems = matchedBlock && Array.isArray(matchedBlock.items)
          ? matchedBlock.items
          : idx === 0 && legacyItems.length
          ? legacyItems
          : [];
        const { valid, dropped } = validateItems(rawItems);
        objectiveDiagnostics.push({
          profileId: prof.id,
          projectTitle: prof.name,
          color: prof.color,
          kept: valid.length,
          dropped,
        });
        if (valid.length) {
          projectConnectionsList.push({
            profileId: prof.id,
            projectTitle: prof.name,
            color: prof.color,
            items: valid,
          });
        }
      }
    }

    const projectConnections = projectConnectionsList[0] || null;
    return {
      thesis,
      diagram,
      projectConnections,
      projectConnectionsList,
      droppedConnections,
      objectiveDiagnostics,
    };
  }

  // ── Formatters & Utilities ────────────────────────────────────────────────

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeMd(s) {
    return String(s || "").replace(/([\\`*_{}\[\]()#+\-.!|>])/g, "\\$1");
  }

  function sanitizeFileName(name) {
    return String(name || "Summary")
      .replace(/[\\/:*?"<>|#^[\]]+/g, "-")
      .replace(/\s+/g, " ")
      .trim() || "Summary";
  }

  const SUMMARY_START = "<!-- TNT_AI_SUMMARY_START -->";
  const SUMMARY_END = "<!-- TNT_AI_SUMMARY_END -->";
  const VISUAL_BOOK_LINK_START = "<!-- TNT_VISUAL_BOOK_LINK_START -->";
  const VISUAL_BOOK_LINK_END = "<!-- TNT_VISUAL_BOOK_LINK_END -->";

  function upsertVisualBookLinkBanner(doc, bannerContent) {
    const s = String(doc || "");
    const block = `${VISUAL_BOOK_LINK_START}\n${String(bannerContent || "").trim()}\n${VISUAL_BOOK_LINK_END}`;
    const startIdx = s.indexOf(VISUAL_BOOK_LINK_START);
    const endIdx = s.indexOf(VISUAL_BOOK_LINK_END);
    if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
      return s.slice(0, startIdx) + block + s.slice(endIdx + VISUAL_BOOK_LINK_END.length);
    }
    const fm = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(s);
    if (fm) {
      const rest = s.slice(fm[0].length).replace(/^\r?\n+/, "");
      return `${fm[0]}\n${block}\n\n${rest}`;
    }
    return s ? `${block}\n\n${s}` : `${block}\n`;
  }

  function dedupeHighlightsByPage(highlights) {
    const out = [];
    const seen = new Set();
    for (const h of Array.isArray(highlights) ? highlights : []) {
      if (!h) continue;
      const key = String(h.pageLabel != null && String(h.pageLabel).trim() !== "" ? h.pageLabel : (h.pageIndex || 0) + 1);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(h);
    }
    return out;
  }

  function buildObsidianTaxonomyKeyBlock(taxonomy, includeSet = null) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s.enabled !== false && (!includeSet || includeSet.has(String(s.num)))
    );
    if (!slots.length) return "";
    const lines = [
      "> [!info]- 🎨 Color Taxonomy Key",
      "> | Slot | Color | Meaning |",
      "> | :---: | :--- | :--- |",
    ];
    for (const s of slots) {
      const hex = validHex(s.hex, "#888888");
      const name = String(s.name || `Slot ${s.num}`).replace(/\|/g, "/");
      const label = String(s.label || "").replace(/\|/g, "/");
      lines.push(`> | \`${s.num}\` | ${formatSlotDotHTML(hex)} **${name}** (\`${hex}\`) | ${label} |`);
    }
    return lines.join("\n");
  }

  function buildObsidianObjectiveBriefBlocks(profiles) {
    const list = normalizeResearchProfiles(profiles).filter(
      (p) => p.enabled !== false && !p.archived && (p.objective || p.contextBrief || p.lensEntries.length)
    );
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const calloutType = i === 0 ? "tnt-objective" : `tnt-objective-${i + 1}`;
      const lines = [`> [!${calloutType}]- 📋 Research Objective Brief — ${p.name}`];
      if (p.objective) lines.push(`> **Overarching Framework / Goal:** ${p.objective}`);
      if (p.contextBrief) {
        lines.push(">", `> **Primed Framework Brief:** ${p.contextBrief.replace(/\r?\n+/g, " ")}`);
      }
      if (p.lensEntries.length) {
        lines.push(">", "> **Analytical Lenses:**");
        for (const l of p.lensEntries) {
          lines.push(l.description ? `> - **${l.name}:** ${l.description}` : `> - **${l.name}**`);
        }
      }
      if (p.sources.length) {
        const srcNames = p.sources.map((s) => s.title || s.path || s.key).filter(Boolean);
        if (srcNames.length) lines.push(">", `> **Context Sources:** ${srcNames.join(" · ")}`);
      }
      out.push(lines.join("\n"));
    }
    return out;
  }

  function buildZoteroTaxonomyKeyHTML(taxonomy, includeSet = null) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s.enabled !== false && (!includeSet || includeSet.has(String(s.num)))
    );
    if (!slots.length) return "";
    const rows = slots.map((s) => {
      const hex = validHex(s.hex, "#888888");
      const bg = `${hex.toLowerCase() === "#ffffff" ? "#999999" : hex.toLowerCase()}30`;
      const name = s.name || `Slot ${s.num}`;
      const meaning = s.label ? ` — ${escapeHtml(s.label)}` : "";
      return `<li><p><span style="background-color: ${escapeHtml(bg)}">${formatSlotDotHTML(hex, { includeClass: false })} <span style="color: ${escapeHtml(hex)}"><strong>${escapeHtml(name)}</strong></span></span> <code>${escapeHtml(hex)}</code>${meaning}</p></li>`;
    });
    return `<blockquote><h2>🎨 Color Taxonomy Key</h2><ul>${rows.join("")}</ul></blockquote>`;
  }

  function buildZoteroObjectiveBriefHTML(profiles) {
    const list = normalizeResearchProfiles(profiles).filter(
      (p) => p.enabled !== false && !p.archived && (p.objective || p.contextBrief || p.lensEntries.length)
    );
    const blocks = [];
    for (const p of list) {
      const hex = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
      const bg = `${hex.toLowerCase() === "#ffffff" ? "#999999" : hex.toLowerCase()}30`;
      const inner = [
        `<blockquote><h2><span style="background-color: ${escapeHtml(bg)}"><span style="color: ${escapeHtml(hex)}">📋 Research Objective Brief — ${escapeHtml(p.name)}</span></span></h2>`,
      ];
      if (p.objective) inner.push(`<p><strong>Overarching Framework / Goal:</strong> ${escapeHtml(p.objective)}</p>`);
      if (p.contextBrief) inner.push(`<p><strong>Primed Framework Brief:</strong> ${escapeHtml(p.contextBrief)}</p>`);
      if (p.lensEntries.length) {
        const lRows = p.lensEntries.map((l) =>
          l.description
            ? `<li><p><strong>${escapeHtml(l.name)}:</strong> ${escapeHtml(l.description)}</p></li>`
            : `<li><p><strong>${escapeHtml(l.name)}</strong></p></li>`
        );
        inner.push(`<p><strong>Analytical Lenses:</strong></p><ul>${lRows.join("")}</ul>`);
      }
      if (p.sources.length) {
        const srcNames = p.sources.map((s) => s.title || s.path || s.key).filter(Boolean);
        if (srcNames.length) inner.push(`<p><strong>Context Sources:</strong> ${escapeHtml(srcNames.join(" · "))}</p>`);
      }
      inner.push("</blockquote>");
      blocks.push(inner.join(""));
    }
    return blocks.join("");
  }

  function formatObsidianSummary(
    plan,
    taxonomy,
    {
      title = "Document",
      linkFor = null,
      provider = "",
      model = "",
      dateISO = "",
      includeSlots = null,
      projectConnections = null,
      projectConnectionsList = null,
      visualLinks = null,
      includeTaxonomyKey = "off",
      includeObjectiveBrief = "off",
      activeProfiles = null,
      audit = null,
    } = {}
  ) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : []);
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHighlights = (plan.highlights || []).filter(
      (h) => !includeSet || includeSet.has(String(h.slot))
    );
    const byId = new Map(filteredHighlights.map((h) => [h.id, h]));

    const mkLink = (h) => {
      if (typeof linkFor === "function") return linkFor(h);
      return `p. ${h.pageLabel}`;
    };

    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const metaParts = [];
    if (provider) metaParts.push(provider);
    if (model) metaParts.push(model);
    metaParts.push(dateStr);
    metaParts.push(`${filteredHighlights.length} verified`);
    metaParts.push(`${(plan.skipped || []).length} skipped`);
    if (audit && audit.summaryBadge) metaParts.push(audit.summaryBadge);
    metaParts.push("AI first pass: verify before citing");

    const validVisualLinks = (Array.isArray(visualLinks) ? visualLinks : [])
      .map((v) => {
        if (!v || typeof v !== "object") return "";
        if (v.markdownLink && String(v.markdownLink).trim()) return String(v.markdownLink).trim();
        if (v.url && String(v.url).trim()) {
          const lbl = String(v.label || "Visual Output").trim();
          return `[${lbl}](${String(v.url).trim()})`;
        }
        return "";
      })
      .filter(Boolean);

    const headerLines = [
      `> [!info] 📊 AI Taxonomy Summary — ${title}`,
      `> ${metaParts.join(" · ")}`,
    ];
    if (validVisualLinks.length) {
      headerLines.push(`> **Visual Outputs:** ${validVisualLinks.join(" · ")}`);
    }

    const keyPos = String(includeTaxonomyKey || "off").toLowerCase();
    const briefPos = String(includeObjectiveBrief || "off").toLowerCase();
    const taxKeyBlock = keyPos === "top" || keyPos === "bottom" ? buildObsidianTaxonomyKeyBlock(taxonomy, includeSet) : "";
    const briefBlocks = briefPos === "top" || briefPos === "bottom" ? buildObsidianObjectiveBriefBlocks(activeProfiles) : [];

    const blocks = [
      SUMMARY_START,
      headerLines.join("\n"),
    ];
    if (keyPos === "top" && taxKeyBlock) blocks.push(taxKeyBlock);
    if (briefPos === "top" && briefBlocks.length) blocks.push(...briefBlocks);

    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan.takeaways || []).filter((t) => {
        if (String(t.slot) !== String(s.num)) return false;
        return (t.highlightIds || []).some((id) => byId.has(id));
      });

      const headingLabel = s.label ? `${s.name} — ${s.label}` : s.name;
      const normHex = validHex(s.hex, "#FFD400");
      const lines = [
        `> [!tnt-${s.num}]+ ${formatSlotDotHTML(normHex)} ${headingLabel} (${slotHl.length})`,
      ];

      if (slotTw.length) {
        lines.push("> **Takeaways**");
        for (const tw of slotTw) {
          const uniqHl = dedupeHighlightsByPage((tw.highlightIds || []).map((id) => byId.get(id)).filter(Boolean));
          const links = uniqHl.map((h) => mkLink(h));
          const suffix = links.length ? ` (${links.join(", ")})` : "";
          lines.push(`> - ${tw.text}${suffix}`);
        }
        lines.push(">");
      }

      lines.push("> **Verified passages**");
      for (const h of slotHl) {
        lines.push(`> - "${h.text}" — ${mkLink(h)}`);
        if (h.reason) {
          lines.push(`>   - *[AI] ${h.reason}*`);
        }
      }

      blocks.push(lines.join("\n"));
    }

    const rawObjList =
      Array.isArray(projectConnectionsList) && projectConnectionsList.length
        ? projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : projectConnections || (plan && plan.projectConnections)
        ? [projectConnections || (plan && plan.projectConnections)]
        : [];

    for (let oIdx = 0; oIdx < rawObjList.length; oIdx++) {
      const projConn = rawObjList[oIdx];
      if (!projConn || !Array.isArray(projConn.items) || !projConn.items.length) continue;
      const validItems = projConn.items
        .map((it) => {
          const uniqHl = dedupeHighlightsByPage(
            (Array.isArray(it.highlightIds) ? it.highlightIds : []).map((id) => byId.get(id)).filter(Boolean)
          );
          const validLinks = uniqHl.map((h) => mkLink(h));
          if (!validLinks.length) return null;
          return { lens: it.lens || "Project Lens", text: it.text, links: validLinks };
        })
        .filter(Boolean);
      if (validItems.length) {
        const pTitle = String(projConn.projectTitle || "Research Objectives").trim();
        const calloutType = oIdx === 0 ? "tnt-objective" : `tnt-objective-${oIdx + 1}`;
        const objLines = [`> [!${calloutType}]+ 🎯 Why It Matters — ${pTitle}`];
        for (const item of validItems) {
          objLines.push(`> - **${item.lens}:** ${item.text} (${item.links.join(", ")})`);
        }
        blocks.push(objLines.join("\n"));
      }
    }

    if (briefPos === "bottom" && briefBlocks.length) blocks.push(...briefBlocks);
    if (keyPos === "bottom" && taxKeyBlock) blocks.push(taxKeyBlock);

    blocks.push(SUMMARY_END);
    return blocks.join("\n\n");
  }

  function upsertSummaryBlock(doc, block) {
    const s = String(doc || "");
    const startIdx = s.indexOf(SUMMARY_START);
    const endIdx = s.indexOf(SUMMARY_END);
    if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
      return null;
    }
    return s.slice(0, startIdx) + block + s.slice(endIdx + SUMMARY_END.length);
  }

  function formatZoteroSummaryHTML(
    plan,
    taxonomy,
    {
      title = "Document",
      linkFor = null,
      provider = "",
      model = "",
      dateISO = "",
      includeSlots = null,
      projectConnections = null,
      projectConnectionsList = null,
      visualLinks = null,
      includeTaxonomyKey = "off",
      includeObjectiveBrief = "off",
      activeProfiles = null,
      audit = null,
    } = {}
  ) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : []);
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHighlights = (plan.highlights || []).filter(
      (h) => !includeSet || includeSet.has(String(h.slot))
    );
    const byId = new Map(filteredHighlights.map((h) => [h.id, h]));

    const mkHref = (h) => (typeof linkFor === "function" ? linkFor(h) : "");

    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const metaParts = [];
    if (provider) metaParts.push(provider);
    if (model) metaParts.push(model);
    metaParts.push(dateStr);
    metaParts.push(`${filteredHighlights.length} verified`);
    metaParts.push(`${(plan.skipped || []).length} skipped`);
    if (audit && audit.summaryBadge) metaParts.push(audit.summaryBadge);
    metaParts.push("AI first pass: verify before citing");

    const parts = [
      `<div data-schema-version="9">`,
      `<h1>📊 AI Taxonomy Summary — ${escapeHtml(title)}</h1>`,
      `<p>${escapeHtml(metaParts.join(" · "))}</p>`,
    ];

    const validVisualLinks = (Array.isArray(visualLinks) ? visualLinks : [])
      .filter((v) => v && typeof v === "object" && (v.href || v.url))
      .map((v) => {
        const href = String(v.href || v.url).trim();
        const label = String(v.label || "Visual Output").trim();
        return `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
      });
    if (validVisualLinks.length) {
      parts.push(`<p><strong>🎨 Visual Outputs:</strong> ${validVisualLinks.join(" · ")}</p>`);
    }

    const keyPos = String(includeTaxonomyKey || "off").toLowerCase();
    const briefPos = String(includeObjectiveBrief || "off").toLowerCase();
    const taxKeyHtml = keyPos === "top" || keyPos === "bottom" ? buildZoteroTaxonomyKeyHTML(taxonomy, includeSet) : "";
    const briefHtml = briefPos === "top" || briefPos === "bottom" ? buildZoteroObjectiveBriefHTML(activeProfiles) : "";

    if (keyPos === "top" && taxKeyHtml) parts.push(taxKeyHtml);
    if (briefPos === "top" && briefHtml) parts.push(briefHtml);

    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan.takeaways || []).filter((t) => {
        if (String(t.slot) !== String(s.num)) return false;
        return (t.highlightIds || []).some((id) => byId.has(id));
      });

      const headingLabel = s.label ? `${s.name} — ${s.label}` : s.name;
      const normHex = validHex(s.hex, "#FFD400");
      const hexLower = normHex.toLowerCase();
      const bannerBg = `${hexLower === "#ffffff" ? "#999999" : hexLower}30`;
      parts.push(
        `<blockquote><h2><span style="background-color: ${escapeHtml(bannerBg)}">${formatSlotDotHTML(normHex, { includeClass: false })} <span style="color: ${escapeHtml(normHex)}">${escapeHtml(headingLabel)} (${slotHl.length})</span></span></h2>`
      );

      if (slotTw.length) {
        parts.push("<ul>");
        for (const tw of slotTw) {
          const uniqHl = dedupeHighlightsByPage((tw.highlightIds || []).map((id) => byId.get(id)).filter(Boolean));
          const refLinks = uniqHl.map((h) => {
            const href = mkHref(h);
            const lbl = `(p. ${escapeHtml(h.pageLabel)})`;
            return href ? `<a href="${escapeHtml(href)}">${lbl}</a>` : lbl;
          });
          const suffix = refLinks.length ? ` ${refLinks.join(" ")}` : "";
          parts.push(`<li><p><strong>Takeaway:</strong> ${escapeHtml(tw.text)}${suffix}</p></li>`);
        }
        parts.push("</ul>");
      }

      parts.push("<ul>");
      for (const h of slotHl) {
        const href = mkHref(h);
        const pageTag = href
          ? `<a href="${escapeHtml(href)}">(p. ${escapeHtml(h.pageLabel)})</a>`
          : `(p. ${escapeHtml(h.pageLabel)})`;
        const reasonBlock = h.reason ? `<ul><li><p><em>[AI]</em> ${escapeHtml(h.reason)}</p></li></ul>` : "";
        parts.push(`<li><p>“${escapeHtml(h.text)}” ${pageTag}</p>${reasonBlock}</li>`);
      }
      parts.push("</ul></blockquote>");
    }

    const rawObjList =
      Array.isArray(projectConnectionsList) && projectConnectionsList.length
        ? projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : projectConnections || (plan && plan.projectConnections)
        ? [projectConnections || (plan && plan.projectConnections)]
        : [];

    for (const projConn of rawObjList) {
      if (!projConn || !Array.isArray(projConn.items) || !projConn.items.length) continue;
      const validItems = projConn.items
        .map((it) => {
          const uniqHl = dedupeHighlightsByPage(
            (Array.isArray(it.highlightIds) ? it.highlightIds : []).map((id) => byId.get(id)).filter(Boolean)
          );
          const refLinks = uniqHl.map((h) => {
            const href = mkHref(h);
            const lbl = `(p. ${escapeHtml(h.pageLabel)})`;
            return href ? `<a href="${escapeHtml(href)}">${lbl}</a>` : lbl;
          });
          if (!refLinks.length) return null;
          return { lens: it.lens || "Project Lens", text: it.text, refLinks };
        })
        .filter(Boolean);
      if (validItems.length) {
        const pTitle = String(projConn.projectTitle || "Research Objectives").trim();
        const objHex = validHex(projConn.color, DEFAULT_OBJECTIVE_COLOR);
        const objLower = objHex.toLowerCase();
        const objBg = `${objLower === "#ffffff" ? "#999999" : objLower}30`;
        parts.push(
          `<blockquote><h2><span style="background-color: ${escapeHtml(objBg)}"><span style="color: ${escapeHtml(objHex)}">🎯 Why It Matters — ${escapeHtml(pTitle)}</span></span></h2><ul>`
        );
        for (const item of validItems) {
          parts.push(
            `<li><p><strong>${escapeHtml(item.lens)}:</strong> ${escapeHtml(item.text)} ${item.refLinks.join(" ")}</p></li>`
          );
        }
        parts.push("</ul></blockquote>");
      }
    }

    if (briefPos === "bottom" && briefHtml) parts.push(briefHtml);
    if (keyPos === "bottom" && taxKeyHtml) parts.push(taxKeyHtml);

    parts.push("</div>");
    return parts.join("");
  }

  // ── Round-Trippable Codebooks, Research Objectives, Methodology Packs & Reports ─

  function unescapeHtmlLoose(s) {
    return String(s || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6]|pre|code)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  }

  function extractTaggedJsonBlock(rawText, tagNames) {
    const raw = String(rawText || "");
    const candidates = [raw];
    if (/<[a-z][^>]*>/i.test(raw)) {
      candidates.push(unescapeHtmlLoose(raw));
    }
    const tags = Array.isArray(tagNames) ? tagNames : [tagNames];
    for (const text of candidates) {
      for (const tag of tags) {
        const escTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // 1. HTML comment marker <!-- TAG_START --> ... <!-- TAG_END -->
        const cmRe = new RegExp(`<!--\\s*${escTag}\\s*-->([\\s\\S]*?)<!--\\s*\\/${escTag}\\s*-->`, "i");
        const cm = cmRe.exec(text);
        if (cm) {
          const inner = cm[1].replace(/^[\s\S]*?```(?:json)?\s*/i, "").replace(/\s*```[\s\S]*$/, "").trim();
          try {
            return JSON.parse(inner);
          } catch (_) {}
        }
        // 2. Fenced code block right after tag label (e.g. inside <details><summary>...tag...</summary>)
        const detRe = new RegExp(`${escTag}[\\s\\S]{0,160}?\`\`\`(?:json)?\\s*([\\s\\S]*?)\\s*\`\`\``, "i");
        const dm = detRe.exec(text);
        if (dm) {
          try {
            return JSON.parse(dm[1].trim());
          } catch (_) {}
        }
      }
      // 3. Any fenced json block whose parsed object carries a matching schema field
      const fenceRe = /```(?:json)?\s*(\{[\s\S]*?\})\s*```/gi;
      let fm;
      while ((fm = fenceRe.exec(text)) !== null) {
        try {
          const obj = JSON.parse(fm[1]);
          if (obj && typeof obj === "object") {
            const sch = String(obj.schema || obj.tpt_schema || "").toLowerCase();
            if (!tags.length || tags.some((t) => sch === t.toLowerCase()) || obj.palette || obj.slots || obj.objectives || obj.objective) {
              return obj;
            }
          }
        } catch (_) {}
      }
    }
    return null;
  }

  function formatTaxonomyCodebookMD(taxonomy, { title = "Semantic Color Taxonomy Codebook", dateISO = "", softSlot = null } = {}) {
    const slots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : Array.isArray(taxonomy) ? taxonomy : DEFAULT_SLOTS);
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const payload = buildPaletteJSON(slots);
    payload.schema = "tnt-palette-v1";
    // Include enabled flags cleanly for Note-Taker 1.4+ compatibility
    for (const s of slots) {
      if (payload.slots[String(s.num)]) {
        payload.slots[String(s.num)].enabled = s.enabled !== false;
      }
    }
    if (softSlot && typeof softSlot === "object" && validHex(softSlot.hex, "")) {
      payload.softSlot = {
        hex: validHex(softSlot.hex, "#8E939A"),
        name: String(softSlot.name || "Soft Gray").trim(),
        label: String(softSlot.label || "Subtle / Default Gray").trim(),
        enabled: softSlot.enabled !== false,
      };
    }

    const lines = [
      "---",
      'tpt_schema: "tnt-palette-v1"',
      `title: "${String(title).replace(/"/g, '\\"')}"`,
      `updated: "${dateStr}"`,
      "tags:",
      "  - taxonomy-codebook",
      "  - taxonomy-notetaker",
      "---",
      "",
      `# 🎨 ${title}`,
      "",
      `> Shareable semantic color palette exported on ${dateStr}. Import directly into **Taxonomy Note-Taker** or **Taxonomy PDF Triage** (Obsidian or Zotero).`,
      "",
      "| Slot | Color | Hex | Meaning / Semantic Role | Active |",
      "| :---: | :--- | :---: | :--- | :---: |",
    ];
    for (const s of slots) {
      if (!s || !/^[1-9]$/.test(String(s.num))) continue;
      const hex = validHex(s.hex, "#888888");
      const name = String(s.name || `Slot ${s.num}`).replace(/\|/g, "/");
      const label = String(s.label || "").replace(/\|/g, "/");
      lines.push(`| \`${s.num}\` | ${formatSlotDotHTML(hex)} **${name}** | \`${hex}\` | ${label} | ${s.enabled !== false ? "✅" : "⬜"} |`);
    }
    if (payload.softSlot) {
      lines.push(
        `| \`soft\` | ${formatSlotDotHTML(payload.softSlot.hex)} **${payload.softSlot.name.replace(/\|/g, "/")}** | \`${payload.softSlot.hex}\` | ${payload.softSlot.label.replace(/\|/g, "/")} | ${payload.softSlot.enabled ? "✅" : "⬜"} |`
      );
    }
    lines.push(
      "",
      "<details>",
      "<summary>Machine-Readable Palette (tnt-palette-v1 — do not delete if re-importing)</summary>",
      "",
      "```json",
      JSON.stringify(payload, null, 2),
      "```",
      "",
      "</details>",
      ""
    );
    return lines.join("\n");
  }

  function paletteObjToSlotsArray(palObj) {
    const map = parsePaletteJSON(palObj);
    const src = palObj && palObj.slots && typeof palObj.slots === "object" ? palObj.slots : palObj;
    const arr = [];
    for (let i = 1; i <= 9; i++) {
      const k = String(i);
      if (!map[k]) continue;
      const rawEntry = Array.isArray(src) ? src.find((x) => x && String(x.num) === k) : src && src[k];
      const enabled = rawEntry && typeof rawEntry.enabled === "boolean" ? rawEntry.enabled : true;
      arr.push({
        num: k,
        hex: map[k].hex,
        name: map[k].name,
        label: map[k].label,
        emoji: nearestEmoji(map[k].hex),
        enabled,
      });
    }
    return { slots: arr, slotsMap: map, raw: palObj };
  }

  function parseTaxonomyCodebookMD(rawText) {
    const s = String(rawText || "").trim();
    if (!s) throw new Error("Empty taxonomy input");

    // 1. Direct JSON object
    if (s.startsWith("{")) {
      const obj = JSON.parse(s);
      const pal = obj.palette && obj.palette.slots ? obj.palette : obj;
      return paletteObjToSlotsArray(pal);
    }

    // 2. Embedded machine-readable JSON block inside Markdown / Methodology Pack / Report / HTML note
    const embedded = extractTaggedJsonBlock(s, ["tnt-palette-v1", "tpt-methodology-pack-v1"]);
    if (embedded) {
      const palObj = embedded.palette && embedded.palette.slots ? embedded.palette : embedded;
      if (palObj && palObj.slots) {
        return paletteObjToSlotsArray(palObj);
      }
    }

    // 3. Fallback: parse human-readable Markdown legend table rows containing hex codes
    const plain = /<[a-z][^>]*>/i.test(s) ? unescapeHtmlLoose(s) : s;
    const rows = [];
    for (const line of plain.split(/\r?\n/)) {
      if (!line.trim().startsWith("|")) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 3) continue;
      const numMatch = /^`?([1-9])`?$/.exec(cells[0]);
      if (!numMatch) continue;
      const hexMatch = /#[0-9a-f]{6}/i.exec(cells.join(" "));
      if (!hexMatch) continue;
      const num = numMatch[1];
      const hex = validHex(hexMatch[0], "");
      const nameCell = cells[1]
        .replace(/<[^>]+>/g, "")
        .replace(/`#[0-9a-f]{6}`|\(#[0-9a-f]{6}\)/gi, "")
        .replace(/\*\*/g, "")
        .replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u25CF\u25CB\u25AA\u25AB\u2022\uFE0F\s]+/u, "")
        .replace(/^[^\w]+/, "")
        .trim();
      const meaningCell = (cells.length >= 4 && !/^`?#[0-9a-f]{6}`?$/i.test(cells[3]) ? cells[3] : cells[2] || "")
        .replace(/`#[0-9a-f]{6}`/gi, "")
        .trim();
      const activeCell = cells[cells.length - 1] || "";
      const enabled = !/^(?:⬜|no|false|off|disabled)$/i.test(activeCell);
      rows.push({ num, hex, name: nameCell || `Slot ${num}`, label: meaningCell, emoji: nearestEmoji(hex), enabled });
    }
    if (rows.length) {
      return { slots: rows, raw: buildPaletteJSON(rows) };
    }
    throw new Error("No valid Taxonomy Palette JSON or Markdown codebook table found");
  }

  function formatResearchObjectiveMD(profile, { dateISO = "" } = {}) {
    const norm = normalizeResearchProfiles([profile])[0];
    if (!norm) throw new Error("Invalid research objective profile");
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const machine = {
      schema: "research-objective-v1",
      version: 1,
      objective: {
        id: norm.id,
        name: norm.name,
        enabled: norm.enabled,
        enabledInBatch: norm.enabledInBatch,
        enabledInPreview: norm.enabledInPreview,
        enabledInConstellation: norm.enabledInConstellation,
        archived: norm.archived,
        studyTag: norm.studyTag || "",
        version: norm.version || "1.0",
        updatedAt: norm.updatedAt || dateStr,
        color: norm.color,
        objective: norm.objective,
        contextBrief: norm.contextBrief,
        boundaryCriteria: norm.boundaryCriteria || "",
        lensEntries: norm.lensEntries,
        lenses: norm.lenses,
        sources: norm.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      },
    };

    const lines = [
      "---",
      'tpt_schema: "research-objective-v1"',
      `id: "${norm.id.replace(/"/g, '\\"')}"`,
      `name: "${norm.name.replace(/"/g, '\\"')}"`,
      `color: "${norm.color}"`,
      `updated: "${dateStr}"`,
      "tags:",
      "  - research-objective",
      "  - taxonomy-triage",
      "---",
      "",
      `# 🎯 Research Objective — ${norm.name}`,
      "",
      `> **Color:** \`${norm.color}\` · **Lenses:** ${norm.lensEntries.length} · **Updated:** ${dateStr}`,
      "",
    ];
    if (norm.objective) {
      lines.push("## Overarching Framework / Goal", "", norm.objective, "");
    }
    if (norm.lensEntries.length) {
      lines.push("## Analytical Lenses", "");
      for (const l of norm.lensEntries) {
        lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
      }
      lines.push("");
    }
    if (norm.contextBrief) {
      lines.push("## Primed Framework Brief", "", norm.contextBrief, "");
    }
    if (norm.boundaryCriteria) {
      lines.push("## Boundary & Scope Criteria", "", norm.boundaryCriteria, "");
    }
    if (norm.sources.length) {
      lines.push("## Context Sources", "");
      for (const s of norm.sources) {
        lines.push(`- ${s.title || s.path || s.key}${s.kind ? ` *(${s.kind})*` : ""}`);
      }
      lines.push("");
    }
    lines.push(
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
    return lines.join("\n");
  }

  function formatResearchObjectiveHTML(profile, { dateISO = "" } = {}) {
    const norm = normalizeResearchProfiles([profile])[0];
    if (!norm) throw new Error("Invalid research objective profile");
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const hex = validHex(norm.color, DEFAULT_OBJECTIVE_COLOR);
    const bg = `${hex.toLowerCase() === "#ffffff" ? "#999999" : hex.toLowerCase()}30`;
    const machine = {
      schema: "research-objective-v1",
      version: 1,
      objective: {
        id: norm.id,
        name: norm.name,
        enabled: norm.enabled,
        enabledInBatch: norm.enabledInBatch,
        enabledInPreview: norm.enabledInPreview,
        enabledInConstellation: norm.enabledInConstellation,
        archived: norm.archived,
        studyTag: norm.studyTag || "",
        version: norm.version || "1.0",
        updatedAt: norm.updatedAt || dateStr,
        color: norm.color,
        objective: norm.objective,
        contextBrief: norm.contextBrief,
        boundaryCriteria: norm.boundaryCriteria || "",
        lensEntries: norm.lensEntries,
        lenses: norm.lenses,
        sources: norm.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      },
    };
    const parts = [
      `<div data-schema-version="9">`,
      `<h1><span style="background-color: ${escapeHtml(bg)}"><span style="color: ${escapeHtml(hex)}">🎯 Research Objective — ${escapeHtml(norm.name)}</span></span></h1>`,
      `<p><strong>Color:</strong> <code>${escapeHtml(hex)}</code> · <strong>Lenses:</strong> ${norm.lensEntries.length} · <strong>Updated:</strong> ${escapeHtml(dateStr)}</p>`,
    ];
    if (norm.objective) parts.push(`<h2>Overarching Framework / Goal</h2><p>${escapeHtml(norm.objective)}</p>`);
    if (norm.lensEntries.length) {
      const lis = norm.lensEntries.map((l) =>
        l.description
          ? `<li><p><strong>${escapeHtml(l.name)}:</strong> ${escapeHtml(l.description)}</p></li>`
          : `<li><p><strong>${escapeHtml(l.name)}</strong></p></li>`
      );
      parts.push(`<h2>Analytical Lenses</h2><ul>${lis.join("")}</ul>`);
    }
    if (norm.contextBrief) parts.push(`<h2>Primed Framework Brief</h2><p>${escapeHtml(norm.contextBrief)}</p>`);
    if (norm.boundaryCriteria) parts.push(`<h2>Boundary &amp; Scope Criteria</h2><p>${escapeHtml(norm.boundaryCriteria)}</p>`);
    if (norm.sources.length) {
      const slis = norm.sources.map((s) => `<li><p>${escapeHtml(s.title || s.path || s.key)}</p></li>`);
      parts.push(`<h2>Context Sources</h2><ul>${slis.join("")}</ul>`);
    }
    parts.push(
      `<hr/><p><em>Machine-Readable Objective (research-objective-v1 — reloadable via Taxonomy PDF Triage Import):</em></p>`,
      `<pre><code>${escapeHtml(JSON.stringify(machine, null, 2))}</code></pre>`,
      `</div>`
    );
    return parts.join("");
  }

  function parseResearchObjectiveMD(rawText) {
    const pack = parseMethodologyPack(rawText);
    if (!pack.objectives || !pack.objectives.length) {
      throw new Error("No Research Objective found in input");
    }
    return pack.objectives;
  }

  function formatMethodologyPackMD({ taxonomy = null, profiles = [], title = "Research Methodology Pack (Taxonomy & Objectives)", dateISO = "" } = {}) {
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const normSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : Array.isArray(taxonomy) ? taxonomy : DEFAULT_SLOTS);
    const normProfs = normalizeResearchProfiles(profiles);
    const palPayload = buildPaletteJSON(normSlots);
    for (const s of normSlots) {
      if (palPayload.slots[String(s.num)]) {
        palPayload.slots[String(s.num)].enabled = s.enabled !== false;
      }
    }
    const machine = {
      schema: "tpt-methodology-pack-v1",
      version: 1,
      title,
      updated: dateStr,
      palette: palPayload,
      objectives: normProfs.map((p) => ({
        id: p.id,
        name: p.name,
        enabled: p.enabled,
        enabledInBatch: p.enabledInBatch,
        enabledInPreview: p.enabledInPreview,
        enabledInConstellation: p.enabledInConstellation,
        archived: p.archived,
        studyTag: p.studyTag || "",
        version: p.version || "1.0",
        updatedAt: p.updatedAt || dateStr,
        color: p.color,
        objective: p.objective,
        contextBrief: p.contextBrief,
        lensEntries: p.lensEntries,
        lenses: p.lenses,
        sources: p.sources.map((s) => ({
          kind: s.kind,
          key: s.key,
          path: s.path,
          title: s.title,
          excerpt: (s.excerpt || "").slice(0, 1200),
        })),
      })),
    };

    const lines = [
      "---",
      'tpt_schema: "tpt-methodology-pack-v1"',
      `title: "${String(title).replace(/"/g, '\\"')}"`,
      `updated: "${dateStr}"`,
      `objectives_count: ${normProfs.length}`,
      "tags:",
      "  - methodology-pack",
      "  - taxonomy-triage",
      "---",
      "",
      `# 📦 ${title}`,
      "",
      `> Exported ${dateStr} · **${normSlots.filter((s) => s.enabled !== false).length}** active taxonomy categories · **${normProfs.length}** research objective${normProfs.length === 1 ? "" : "s"}. Re-import into **Taxonomy PDF Triage** (Full Pack, Objectives Only, or Taxonomy Only) or **Taxonomy Note-Taker** (Taxonomy Only).`,
      "",
      "## 1. Color Taxonomy Codebook",
      "",
      "| Slot | Color | Hex | Meaning / Semantic Role | Active |",
      "| :---: | :--- | :---: | :--- | :---: |",
    ];
    for (const s of normSlots) {
      if (!s || !/^[1-9]$/.test(String(s.num))) continue;
      const hex = validHex(s.hex, "#888888");
      lines.push(
        `| \`${s.num}\` | ${formatSlotDotHTML(hex)} **${String(s.name || "Slot " + s.num).replace(/\|/g, "/")}** | \`${hex}\` | ${String(s.label || "").replace(/\|/g, "/")} | ${s.enabled !== false ? "✅" : "⬜"} |`
      );
    }

    lines.push("", "## 2. Research Objectives & Analytical Lenses", "");
    if (!normProfs.length) {
      lines.push("*(No research objectives included.)*", "");
    } else {
      for (const p of normProfs) {
        lines.push(`### 🎯 ${p.name} (\`${p.color}\`${p.enabled ? "" : ", inactive"})`, "");
        if (p.objective) lines.push(`**Overarching Framework / Goal:** ${p.objective}`, "");
        if (p.lensEntries.length) {
          lines.push("**Analytical Lenses:**");
          for (const l of p.lensEntries) {
            lines.push(l.description ? `- **${l.name}:** ${l.description}` : `- **${l.name}**`);
          }
          lines.push("");
        }
        if (p.contextBrief) lines.push("**Primed Framework Brief:**", "", p.contextBrief, "");
        if (p.sources.length) {
          lines.push(`**Context Sources:** ${p.sources.map((s) => s.title || s.path || s.key).filter(Boolean).join(" · ")}`, "");
        }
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

  function parseMethodologyPack(rawText) {
    const s = String(rawText || "").trim();
    if (!s) throw new Error("Empty import input");

    const parseJsonCandidate = (obj) => {
      if (!obj || typeof obj !== "object") return null;
      let palette = null;
      let objectives = [];
      let kind = "unknown";

      if (Array.isArray(obj)) {
        objectives = normalizeResearchProfiles(obj);
        kind = "objectives";
      } else {
        if (obj.palette && obj.palette.slots) {
          palette = paletteObjToSlotsArray(obj.palette);
        } else if (obj.slots && typeof obj.slots === "object") {
          palette = paletteObjToSlotsArray(obj);
        }
        if (Array.isArray(obj.objectives) && obj.objectives.length) {
          objectives = normalizeResearchProfiles(obj.objectives);
        } else if (Array.isArray(obj.researchProfiles) && obj.researchProfiles.length) {
          objectives = normalizeResearchProfiles(obj.researchProfiles);
        } else if (obj.objective && typeof obj.objective === "object" && (obj.objective.name || obj.objective.objective || obj.objective.contextBrief)) {
          objectives = normalizeResearchProfiles([obj.objective]);
        } else if (obj.name && (obj.objective || obj.contextBrief || Array.isArray(obj.lenses) || Array.isArray(obj.lensEntries))) {
          objectives = normalizeResearchProfiles([obj]);
        }
        if (palette && objectives.length) kind = "methodology-pack";
        else if (objectives.length) kind = "objectives";
        else if (palette) kind = "palette";
      }

      if (!palette && !objectives.length) return null;
      return { kind, palette, objectives, title: String(obj.title || (objectives[0] && objectives[0].name) || "").trim() };
    };

    // 1. Direct JSON
    if (s.startsWith("{") || s.startsWith("[")) {
      try {
        const res = parseJsonCandidate(JSON.parse(s));
        if (res) return res;
      } catch (_) {}
    }

    // 2. Embedded JSON block inside Markdown / HTML Zotero Note / Triage Report
    const plain = /<[a-z][^>]*>/i.test(s) ? unescapeHtmlLoose(s) : s;
    const embedded = extractTaggedJsonBlock(s, ["tpt-methodology-pack-v1", "research-objective-v1", "tnt-palette-v1"]);
    if (embedded) {
      const res = parseJsonCandidate(embedded);
      if (res) return res;
    }

    // 3. Also inspect any <pre><code>{...}</code></pre> block (Zotero HTML notes)
    const preRe = /<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi;
    let pm;
    while ((pm = preRe.exec(s)) !== null) {
      try {
        const res = parseJsonCandidate(JSON.parse(unescapeHtmlLoose(pm[1]).trim()));
        if (res) return res;
      } catch (_) {}
    }

    // 4. Fallback: parse human-authored Markdown Research Objective with YAML frontmatter + ## headings
    const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(plain);
    if (fmMatch || /^#\s+.*Research Objective/im.test(plain)) {
      const fm = fmMatch ? fmMatch[1] : "";
      const getFm = (k) => {
        const m = new RegExp(`^${k}:\\s*["']?([^"'\\r\\n]+)["']?\\s*$`, "im").exec(fm);
        return m ? m[1].trim() : "";
      };
      const nameFromH1 = /^#\s+(?:🎯\s*)?(?:Research Objective\s*[—-]\s*)?(.+)$/im.exec(plain);
      const name = getFm("name") || (nameFromH1 ? nameFromH1[1].trim() : "");
      const color = validHex(getFm("color"), DEFAULT_OBJECTIVE_COLOR);
      const id = getFm("id") || `prof_${Date.now().toString(36)}`;
      const section = (headingRe) => {
        const m = new RegExp(`^##\\s+${headingRe}[^\\r\\n]*\\r?\\n([\\s\\S]*?)(?=\\r?\\n##\\s+|\\r?\\n<details|$(?![\\r\\n]))`, "im").exec(plain);
        return m ? m[1].trim() : "";
      };
      const objective = section("(?:Overarching|Research Goal|Framework)");
      const contextBrief = section("(?:Primed Framework Brief|Framework Brief|Context Brief)");
      const lensSec = section("(?:Analytical Lenses|Lenses)");
      const lensLines = lensSec
        .split(/\r?\n/)
        .map((ln) => ln.replace(/^\s*[-*]\s+/, "").replace(/\*\*/g, "").trim())
        .filter(Boolean);
      const lensEntries = parseLensLines(lensLines);
      if (name && (objective || contextBrief || lensEntries.length)) {
        const prof = normalizeResearchProfiles([
          { id, name, enabled: true, color, objective, contextBrief, lensEntries, lenses: lensEntries.map((l) => l.name) },
        ]);
        return { kind: "objectives", palette: null, objectives: prof, title: name };
      }
    }

    // 4b. REFI-QDA 1.0 Codebook (.qdc) or Project (.qde) XML
    if (s.startsWith("<") && /<(?:[a-zA-Z0-9_-]+:)?(?:CodeBook|Project)\b/i.test(s) && /<(?:[a-zA-Z0-9_-]+:)?Code\b/i.test(s)) {
      try {
        const qda = parseRefiQdaCodebookXML(s);
        if (qda && qda.palette && qda.palette.slots && qda.palette.slots.length) {
          return {
            kind: "refi-qda-codebook",
            palette: qda.palette,
            objectives: Array.isArray(qda.objectives) ? qda.objectives : [],
            title: qda.title || "REFI-QDA Codebook",
            refiQda: qda,
          };
        }
      } catch (_) {}
    }

    // 5. Fallback: Markdown Taxonomy legend table
    try {
      const pal = parseTaxonomyCodebookMD(s);
      if (pal && pal.slots && pal.slots.length) {
        return { kind: "palette", palette: pal, objectives: [], title: "Taxonomy Codebook" };
      }
    } catch (_) {}

    throw new Error("Could not recognize a valid Methodology Pack, Research Objective, Triage Report, REFI-QDA Codebook (.qdc/.qdpx), or Taxonomy Palette in the supplied text.");
  }

  function estimateBatchPreflight({
    itemCount = 0,
    pdfCount = 0,
    noteCount = 0,
    totalBytes = 0,
    pagesPerChunk = 4,
    provider = "gemini",
    model = "",
    isLocal = false,
    delayMs = 0,
    mode = "highlights+summary",
    activeProfileCount = 0,
  } = {}) {
    const nItems = Math.max(0, Number(itemCount) || (Number(pdfCount) + Number(noteCount)));
    const nPdf = Math.max(0, Number(pdfCount) || (noteCount ? 0 : nItems));
    const nNote = Math.max(0, Number(noteCount) || 0);
    const fmtDur = (sec) => {
      const s = Math.max(1, Math.round(sec));
      if (s >= 3600) return `~${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
      if (s >= 60) return `~${Math.floor(s / 60)}m ${s % 60}s`;
      return `~${s}s`;
    };
    const fmtTok = (t) => (t >= 1000000 ? `${(t / 1000000).toFixed(1)}M` : t >= 1000 ? `${(t / 1000).toFixed(1)}k` : String(t));

    if (!nItems) {
      return {
        itemCount: 0,
        estPages: 0,
        estChunks: 0,
        estInputTokens: 0,
        estOutputTokens: 0,
        estTotalTokens: 0,
        estSeconds: 0,
        estTimeLabel: "0s",
        costLabel: "$0",
        summaryText: "Pre-flight: 0 items selected",
      };
    }

    if (mode === "offline-visuals") {
      const sec = Math.max(2, nItems * 2);
      return {
        itemCount: nItems,
        estPages: 0,
        estChunks: 0,
        estInputTokens: 0,
        estOutputTokens: 0,
        estTotalTokens: 0,
        estSeconds: sec,
        estTimeLabel: fmtDur(sec),
        costLabel: "$0 (Offline)",
        summaryText: `⚡ Pre-flight: ${nItems} item${nItems === 1 ? "" : "s"} · 0 LLM tokens · ${fmtDur(sec)} · $0 (Offline)`,
      };
    }

    const ppc = Math.max(1, Number(pagesPerChunk) || 4);
    const avgPagesPerPdf =
      nPdf > 0 && totalBytes > 0
        ? Math.max(5, Math.min(45, Math.round(totalBytes / nPdf / 85000)))
        : 14;
    const estPages = nPdf * avgPagesPerPdf;
    const pdfChunks = nPdf > 0 ? nPdf * Math.max(1, Math.ceil(avgPagesPerPdf / ppc)) : 0;
    const noteChunks = nNote * 2;
    const isResynth = mode === "resynthesize-objectives";
    const pass1Chunks = isResynth ? 0 : pdfChunks + noteChunks;
    const needsPass2 = mode !== "inline-only" && (mode !== "summary" || activeProfileCount > 0);
    const pass2Calls = isResynth ? nItems : needsPass2 ? nItems : 0;

    const estInputTokens = pass1Chunks * 4800 + pass2Calls * (2200 + activeProfileCount * 600);
    const estOutputTokens = pass1Chunks * 1100 + pass2Calls * (900 + activeProfileCount * 350);
    const estTotalTokens = estInputTokens + estOutputTokens;

    const secPerChunk = isLocal ? 12 : 4.5;
    const secPerPass2 = isLocal ? 8 : 3.5;
    const pacingSec = Math.max(0, nItems - 1) * (Math.max(0, Number(delayMs) || 0) / 1000);
    const estSeconds = Math.max(3, Math.round(pass1Chunks * secPerChunk + pass2Calls * secPerPass2 + pacingSec));
    const estTimeLabel = fmtDur(estSeconds);

    let costLabel = "$0 (Local)";
    if (!isLocal) {
      const prov = String(provider || "").toLowerCase();
      const mod = String(model || "").toLowerCase();
      // Approximate blended $/1M rates (input/output)
      let inRate = 0.25;
      let outRate = 1.0;
      if (prov === "anthropic" || mod.includes("claude")) {
        inRate = mod.includes("opus") ? 15 : mod.includes("haiku") ? 0.8 : 3.0;
        outRate = mod.includes("opus") ? 75 : mod.includes("haiku") ? 4.0 : 15.0;
      } else if (prov === "gemini" || mod.includes("gemini")) {
        inRate = mod.includes("pro") || mod.includes("carbon") ? 1.25 : 0.15;
        outRate = mod.includes("pro") || mod.includes("carbon") ? 5.0 : 0.6;
      } else {
        inRate = 0.5;
        outRate = 1.5;
      }
      const usd = (estInputTokens / 1e6) * inRate + (estOutputTokens / 1e6) * outRate;
      costLabel = usd < 0.01 ? "<$0.01" : `~$${usd.toFixed(2)}`;
    }

    const scopeBit =
      nPdf > 0 && nNote > 0
        ? `${nPdf} PDF${nPdf === 1 ? "" : "s"} + ${nNote} note${nNote === 1 ? "" : "s"}`
        : nNote > 0
        ? `${nNote} note${nNote === 1 ? "" : "s"}`
        : `${nPdf} PDF${nPdf === 1 ? "" : "s"} (~${estPages} pp)`;
    const summaryText = `⏱️ Pre-flight: ${scopeBit} · ${pass1Chunks + pass2Calls} LLM call${pass1Chunks + pass2Calls === 1 ? "" : "s"} · ~${fmtTok(estTotalTokens)} tok · ${estTimeLabel} · ${costLabel}`;

    return {
      itemCount: nItems,
      estPages,
      estChunks: pass1Chunks + pass2Calls,
      estInputTokens,
      estOutputTokens,
      estTotalTokens,
      estSeconds,
      estTimeLabel,
      costLabel,
      summaryText,
    };
  }

  function formatReportElapsed(report = {}) {
    if (report && typeof report.elapsed === "string" && report.elapsed.trim()) {
      return report.elapsed.trim();
    }
    const ms = Number(report && report.elapsedMs);
    if (!Number.isFinite(ms) || ms <= 0) return "—";
    const totalSec = Math.round(ms / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  }

  function classifyBatchReportItems(items, mode = "") {
    const list = Array.isArray(items) ? items : [];
    const hasExplicitKind = list.some(
      (it) => it && (it.kind != null || it.sourceKind != null || typeof it.isMarkdown === "boolean")
    );
    const defaultNote = !hasExplicitKind && String(mode || "").toLowerCase() === "inline-only";
    let pdfCount = 0;
    let noteCount = 0;
    for (const it of list) {
      if (!it) continue;
      const k = String(it.kind || it.sourceKind || "").toLowerCase();
      const isNote = k === "note" || k === "markdown" || k === "md" || it.isMarkdown === true || defaultNote;
      if (isNote) noteCount++;
      else pdfCount++;
    }
    let label = "0 items";
    if (pdfCount > 0 && noteCount > 0) label = `${pdfCount} PDF(s) · ${noteCount} note(s)`;
    else if (noteCount > 0) label = `${noteCount} note(s)`;
    else if (pdfCount > 0) label = `${pdfCount} PDF(s)`;
    return { pdfCount, noteCount, label };
  }

  function collectBatchAggregateSlots(items, report = {}) {
    const aggSlots = {};
    const addMap = (m) => {
      if (!m || typeof m !== "object") return;
      for (const [k, v] of Object.entries(m)) {
        const n = Number(v || 0);
        if (n > 0) aggSlots[String(k)] = (aggSlots[String(k)] || 0) + n;
      }
    };
    for (const it of Array.isArray(items) ? items : []) {
      if (!it) continue;
      const src =
        (it.bySlot && Object.keys(it.bySlot).length && it.bySlot) ||
        (it.slotCounts && Object.keys(it.slotCounts).length && it.slotCounts) ||
        (it.audit && it.audit.bySlot && Object.keys(it.audit.bySlot).length && it.audit.bySlot) ||
        null;
      if (src) {
        addMap(src);
      } else if (Array.isArray(it.spans) && it.spans.length) {
        for (const sp of it.spans) {
          if (sp && sp.slot != null) {
            const k = String(sp.slot);
            aggSlots[k] = (aggSlots[k] || 0) + 1;
          }
        }
      }
    }
    if (!Object.keys(aggSlots).length) {
      addMap(report.aggregateBySlot || report.slotCounts);
    }
    return aggSlots;
  }

  function formatBatchTriageReportMD(report = {}) {
    const dateStr = report.dateISO || new Date().toISOString().slice(0, 10);
    const timeStr = report.timestamp || report.timestampISO || new Date().toISOString().replace("T", " ").slice(0, 19);
    const elapsedStr = formatReportElapsed(report);
    const scopeName = String(report.scopeName || "Batch Run").trim();
    const items = Array.isArray(report.items) ? report.items : [];
    const taxonomy = report.taxonomy || resolveTaxonomy();
    const activeProfiles = normalizeResearchProfiles(report.activeProfiles || []);

    let totVer = 0;
    let totSkip = 0;
    let totNotes = 0;
    let totVisuals = 0;
    let totErr = 0;
    for (const it of items) {
      totVer += Number(it.verified || 0);
      totSkip += Number(it.skipped || 0);
      if (it.noteCreated) totNotes++;
      totVisuals += Number(it.visualsCreated || 0);
      if (it.status === "error") totErr++;
    }
    const aggSlots = collectBatchAggregateSlots(items, report);
    const aggSlotTotal = Object.values(aggSlots).reduce((a, b) => a + b, 0);
    const slotShareDenom = totVer > 0 ? totVer : aggSlotTotal;
    const aggPrec = totVer + totSkip > 0 ? Math.round((1000 * totVer) / (totVer + totSkip)) / 10 : 100;
    const itemCounts = classifyBatchReportItems(items, report.mode);
    const perItemHeading = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0
      ? "## 2. Per-Note Self-Audit & Coverage Summary"
      : itemCounts.noteCount > 0
      ? "## 2. Per-Source Self-Audit & Coverage Summary"
      : "## 2. Per-PDF Self-Audit & Coverage Summary";
    const colLabel = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0 ? "Note" : itemCounts.noteCount > 0 ? "Source" : "Paper";
    const unitsColLabel = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0 ? "Sections" : itemCounts.noteCount > 0 ? "Pages / Sec" : "Pages";

    const lines = [
      "---",
      'tpt_schema: "tpt-batch-report-v1"',
      `scope: "${scopeName.replace(/"/g, '\\"')}"`,
      `date: "${dateStr}"`,
      `provider: "${String(report.provider || "").replace(/"/g, '\\"')}"`,
      `model: "${String(report.model || "").replace(/"/g, '\\"')}"`,
      `plugin_version: "${String(report.pluginVersion || "").replace(/"/g, '\\"')}"`,
      "tags:",
      "  - triage-report",
      "  - methodology-pack",
      "---",
      "",
      `# 📊 Full Triage Run Report — ${scopeName}`,
      "",
      "## 1. Run Configuration & Technical Metadata",
      "",
      "| Parameter | Value |",
      "| :--- | :--- |",
      `| **Timestamp** | ${timeStr} |`,
      `| **Host / Version** | ${report.host || "Taxonomy PDF Triage"} ${report.pluginVersion || ""} |`,
      `| **Provider & Model** | \`${report.provider || "unknown"} · ${report.model || "unknown"}\` |`,
      `| **Mode** | ${report.mode || "highlights+summary"} |`,
      `| **Visual Layout / Theme** | ${report.layout || "bento"} / ${report.theme || "dark"} |`,
      `| **Elapsed Time** | ${elapsedStr} |`,
      `| **Totals** | ${itemCounts.label} · **${totVer}** verified / **${totSkip}** dropped (**${aggPrec}%** precision) · ${totNotes} summaries · ${totVisuals} visuals · ${totErr} errors |`,
      "",
      perItemHeading,
      "",
      `| ${colLabel} | ${unitsColLabel} | Verified / Drop (Prec%) | Body Cov | Slots | Lenses | Self-Audit Health |`,
      "| :--- | :---: | :---: | :---: | :---: | :---: | :--- |",
    ];

    const allWarnings = [];
    for (const it of items) {
      const a = it.audit || {};
      const statusStr =
        it.status === "error"
          ? `⚠️ Error: ${String(it.error || "failed").slice(0, 80)}`
          : it.status === "skipped"
          ? `⏭ Skipped (${it.skipReason || "already triaged"})`
          : a.summaryBadge || "✅ Done";
      const ver = it.verified != null ? it.verified : a.verified || 0;
      const skp = it.skipped != null ? it.skipped : a.skipped || 0;
      const prec = ver + skp > 0 ? `${Math.round((1000 * ver) / (ver + skp)) / 10}%` : "—";
      const cov = a.bodyPages ? `${a.bodyCovered}/${a.bodyPages} (${a.bodyCoveragePct}%)` : "—";
      const sl = a.slotsUsed != null ? `${a.slotsUsed}/${a.activeSlotCount || 9}` : "—";
      const ln = a.lensStats && a.lensStats.expectedLenses ? `${a.lensStats.groundedLenses}/${a.lensStats.expectedLenses}` : "—";
      lines.push(
        `| ${String(it.title || "Untitled").replace(/\|/g, "/")} | ${it.pagesScanned || "—"} | ${ver} / ${skp} (${prec}) | ${cov} | ${sl} | ${ln} | ${statusStr.replace(/\|/g, "/")} |`
      );
      if (Array.isArray(a.warnings) && a.warnings.length) {
        for (const w of a.warnings) {
          allWarnings.push(`- **${it.title || "Untitled"}** [${w.code}]: ${w.message}`);
        }
      }
    }

    if (allWarnings.length) {
      lines.push("", "### ⚠️ Self-Audit Checkpoints", "", ...allWarnings);
    }

    // Aggregate slot breakdown
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS);
    lines.push("", "## 3. Aggregate Taxonomy Slot Distribution", "", "| Slot | Color | Highlights | Share |", "| :---: | :--- | :---: | :---: |");
    for (const s of activeSlots) {
      const cnt = aggSlots[String(s.num)] || 0;
      if (!cnt && s.enabled === false) continue;
      const pct = slotShareDenom > 0 ? `${Math.round((1000 * cnt) / slotShareDenom) / 10}%` : "0%";
      const hex = validHex(s.hex, "#888888");
      lines.push(`| \`${s.num}\` | ${formatSlotDotHTML(hex)} ${String(s.name || "").replace(/\|/g, "/")} | ${cnt} | ${pct} |`);
    }

    // Optional PRISMA Screening Scorecard (when any item carries a reading tier)
    const hasTiers = items.some((it) => it && it.tier && it.tier.tier);
    if (hasTiers || report.includePrismaScorecard) {
      const prismaMd = formatPrismaScorecardMD(report);
      if (prismaMd) lines.push("", prismaMd);
    }

    // Embed full reloadable Research Methodology Pack
    const packMd = formatMethodologyPackMD({
      taxonomy,
      profiles: activeProfiles,
      title: `Embedded Research Methodology Pack — ${scopeName}`,
      dateISO: dateStr,
    });
    const packBody = packMd.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
    lines.push("", "---", "", packBody, "");
    return lines.join("\n");
  }

  function formatBatchTriageReportHTML(report = {}) {
    const md = formatBatchTriageReportMD(report);
    const dateStr = report.dateISO || new Date().toISOString().slice(0, 10);
    const scopeName = String(report.scopeName || "Batch Run").trim();
    const items = Array.isArray(report.items) ? report.items : [];
    const taxonomy = report.taxonomy || resolveTaxonomy();
    const activeProfiles = normalizeResearchProfiles(report.activeProfiles || []);

    let totVer = 0;
    let totSkip = 0;
    for (const it of items) {
      totVer += Number(it.verified || 0);
      totSkip += Number(it.skipped || 0);
    }
    const aggSlots = collectBatchAggregateSlots(items, report);
    const aggSlotTotal = Object.values(aggSlots).reduce((a, b) => a + b, 0);
    const slotShareDenom = totVer > 0 ? totVer : aggSlotTotal;
    const aggPrec = totVer + totSkip > 0 ? Math.round((1000 * totVer) / (totVer + totSkip)) / 10 : 100;
    const itemCounts = classifyBatchReportItems(items, report.mode);
    const perItemHeadingHtml = itemCounts.noteCount > 0 && itemCounts.pdfCount === 0
      ? "Per-Note Self-Audit &amp; Coverage"
      : itemCounts.noteCount > 0
      ? "Per-Source Self-Audit &amp; Coverage"
      : "Per-PDF Self-Audit &amp; Coverage";

    const parts = [
      `<div data-schema-version="9">`,
      `<h1>📊 Full Triage Run Report — ${escapeHtml(scopeName)}</h1>`,
      `<p><strong>Date:</strong> ${escapeHtml(report.timestamp || report.timestampISO || dateStr)} · <strong>Model:</strong> <code>${escapeHtml(report.provider || "")} · ${escapeHtml(report.model || "")}</code> · <strong>Version:</strong> ${escapeHtml(report.pluginVersion || "")} · <strong>Mode:</strong> ${escapeHtml(report.mode || "")} · <strong>Elapsed:</strong> ${escapeHtml(formatReportElapsed(report))}</p>`,
      `<p><strong>Totals:</strong> ${escapeHtml(itemCounts.label)} · <strong>${totVer}</strong> verified / <strong>${totSkip}</strong> dropped (${aggPrec}% precision)</p>`,
      `<h2>${perItemHeadingHtml}</h2><ul>`,
    ];

    for (const it of items) {
      const a = it.audit || {};
      const badge =
        it.status === "error"
          ? `⚠️ Error: ${it.error || "failed"}`
          : it.status === "skipped"
          ? `⏭ Skipped (${it.skipReason || "already triaged"})`
          : a.summaryBadge || "✅ Done";
      const cov = a.bodyPages ? `${a.bodyCovered}/${a.bodyPages} pp (${a.bodyCoveragePct}%)` : "";
      const warnLis =
        Array.isArray(a.warnings) && a.warnings.length
          ? `<ul>${a.warnings.map((w) => `<li><p><em>[${escapeHtml(w.code)}]</em> ${escapeHtml(w.message)}</p></li>`).join("")}</ul>`
          : "";
      parts.push(
        `<li><p><strong>${escapeHtml(it.title || "Untitled")}</strong> — ${it.verified || 0} ver / ${it.skipped || 0} drop${cov ? ` · ${escapeHtml(cov)}` : ""} · ${escapeHtml(badge)}</p>${warnLis}</li>`
      );
    }
    parts.push("</ul>");

    // Aggregate Taxonomy Slot Distribution in Zotero HTML too
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS);
    const slotLis = [];
    for (const s of activeSlots) {
      const cnt = aggSlots[String(s.num)] || 0;
      if (!cnt && s.enabled === false) continue;
      const pct = slotShareDenom > 0 ? `${Math.round((1000 * cnt) / slotShareDenom) / 10}%` : "0%";
      const hex = validHex(s.hex, "#888888");
      slotLis.push(
        `<li><p>${formatSlotDotHTML(hex, { includeClass: false })} <strong>${escapeHtml(s.name || "Slot " + s.num)}</strong>: ${cnt} (${pct})</p></li>`
      );
    }
    if (slotLis.length) {
      parts.push(`<h2>Aggregate Taxonomy Slot Distribution</h2><ul>${slotLis.join("")}</ul>`);
    }

    // PRISMA Screening Scorecard in Zotero HTML when reading tiers are present
    const hasHtmlTiers = items.some((it) => it && it.tier && it.tier.tier);
    if (hasHtmlTiers || report.includePrismaScorecard) {
      const ps = summarizePrismaScreening(items);
      const tierLis = items
        .filter((it) => it && it.tier && it.tier.tier)
        .map((it) => {
          const t = it.tier;
          return `<li><p>${formatSlotDotHTML(t.colorHex || "#64748B", { includeClass: false })} <strong>${escapeHtml(it.title || "Untitled")}</strong> — <strong>${escapeHtml(t.label)}</strong>${t.rationale ? `: ${escapeHtml(t.rationale)}` : ""}</p></li>`;
        });
      parts.push(
        `<h2>PRISMA Screening Scorecard &amp; Reading Tiers</h2>`,
        `<p><strong>Identified:</strong> ${ps.identified} · <strong>Screened:</strong> ${ps.screened} · ${formatSlotDotHTML("#E8590C", { includeClass: false })} <strong>Tier 1 Full Read:</strong> ${ps.tier1} · ${formatSlotDotHTML("#F59F00", { includeClass: false })} <strong>Tier 2 Skim:</strong> ${ps.tier2} · ${formatSlotDotHTML("#64748B", { includeClass: false })} <strong>Tier 3 Parked:</strong> ${ps.tier3}${ps.skipped || ps.errors ? ` · <strong>Skipped/Errors:</strong> ${ps.skipped + ps.errors}` : ""}</p>`,
        tierLis.length ? `<ul>${tierLis.join("")}</ul>` : ""
      );
    }

    parts.push(buildZoteroTaxonomyKeyHTML(taxonomy));
    if (activeProfiles.length) parts.push(buildZoteroObjectiveBriefHTML(activeProfiles));

    // Extract machine-readable methodology pack JSON from md so the Zotero report note is 100% reloadable!
    const packObj = extractTaggedJsonBlock(md, ["tpt-methodology-pack-v1"]);
    if (packObj) {
      parts.push(
        `<hr/><p><em>Machine-Readable Research Methodology Pack (tpt-methodology-pack-v1 — reloadable via Taxonomy PDF Triage &amp; Taxonomy Note-Taker Import):</em></p>`,
        `<pre><code>${escapeHtml(JSON.stringify(packObj, null, 2))}</code></pre>`
      );
    }
    parts.push("</div>");
    return parts.join("");
  }

  // ── Section D Outputs: PRISMA Screening, Literature Matrix & NotebookLM ───

  const LITERATURE_MATRIX_COLUMNS = [
    "title",
    "citekey",
    "year",
    "thesis",
    "methods",
    "findings_count",
    "open_gaps",
    "lens_alignment",
    "reading_tier",
    "audit_health",
  ];

  const READING_TIER_META = {
    1: { tier: 1, label: "🔥 Tier 1 Full Read", shortLabel: "Tier 1", colorHex: "#E8590C", zoteroTag: "#triage-tier-1" },
    2: { tier: 2, label: "⚡ Tier 2 Skim", shortLabel: "Tier 2", colorHex: "#F59F00", zoteroTag: "#triage-tier-2" },
    3: { tier: 3, label: "💤 Tier 3 Parked", shortLabel: "Tier 3", colorHex: "#64748B", zoteroTag: "#triage-tier-3" },
  };

  function findSlotNumbersMatching(taxonomy, regex, fallbackNums = []) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS;
    const hits = new Set();
    for (const s of slots) {
      if (!s) continue;
      const hay = `${s.name || ""} ${s.label || ""} ${s.id || ""}`;
      if (regex.test(hay)) hits.add(String(s.num));
    }
    if (!hits.size) {
      for (const n of fallbackNums) hits.add(String(n));
    }
    return hits;
  }

  function computeReadingTier(plan = null, { synthesis = null, activeProfiles = null, audit = null, taxonomy = null } = {}) {
    const hl = Array.isArray(plan && plan.highlights) ? plan.highlights : [];
    const verified = hl.length || Number((audit && audit.verified) || (plan && plan.stats && plan.stats.verified) || 0);
    const bySlot = {};
    const rawBySlot =
      (audit && audit.bySlot && Object.keys(audit.bySlot).length && audit.bySlot) ||
      (plan && plan.stats && plan.stats.bySlot && Object.keys(plan.stats.bySlot).length && plan.stats.bySlot) ||
      null;
    if (rawBySlot) {
      for (const [k, v] of Object.entries(rawBySlot)) {
        if (Number(v) > 0) bySlot[String(k)] = Number(v);
      }
    } else {
      for (const h of hl) {
        if (h && h.slot != null) {
          const k = String(h.slot);
          bySlot[k] = (bySlot[k] || 0) + 1;
        }
      }
    }
    const slotsUsed = Object.values(bySlot).filter((n) => n > 0).length || Number((audit && audit.slotsUsed) || 0);
    const findingNums = findSlotNumbersMatching(taxonomy, /\b(?:finding|findings|result|results|empirical|evidence|outcome)\b/i, ["4"]);
    let findingsCount = 0;
    for (const n of findingNums) findingsCount += Number(bySlot[n] || 0);

    const profiles = resolveActiveProfilesArg(null, activeProfiles);
    const expectedLenses =
      profiles.reduce((sum, p) => sum + ((p.lensEntries && p.lensEntries.length) || (p.lenses && p.lenses.length) || 0), 0) ||
      Number((audit && audit.lensStats && audit.lensStats.expectedLenses) || 0);

    const connList =
      (Array.isArray(synthesis && synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
        ? synthesis.projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : synthesis && synthesis.projectConnections
        ? [synthesis.projectConnections]
        : plan && plan.projectConnections
        ? [plan.projectConnections]
        : []);
    const groundedLenses =
      connList.reduce((sum, blk) => sum + (Array.isArray(blk && blk.items) ? blk.items.length : 0), 0) ||
      Number((audit && audit.lensStats && audit.lensStats.groundedLenses) || 0);

    let tierNum = 3;
    let score = 0;
    let rationale = "";

    if (verified === 0 && groundedLenses === 0) {
      tierNum = 3;
      score = 0;
      rationale = "No verified passages or objective lens connections extracted.";
    } else if (expectedLenses > 0) {
      const lensRatio = groundedLenses / Math.max(1, expectedLenses);
      score = Math.round(lensRatio * 60 + Math.min(25, verified * 1.5) + Math.min(15, slotsUsed * 3));
      if ((groundedLenses >= 2 || (lensRatio >= 0.5 && groundedLenses >= 1)) && (verified >= 6 || (verified >= 4 && slotsUsed >= 3))) {
        tierNum = 1;
        rationale = `Grounds ${groundedLenses}/${expectedLenses} objective lens${expectedLenses === 1 ? "" : "es"} across ${verified} verified passages (${slotsUsed} slots${findingsCount ? `, ${findingsCount} findings` : ""}).`;
      } else if (groundedLenses >= 1 || (verified >= 5 && slotsUsed >= 2)) {
        tierNum = 2;
        rationale =
          groundedLenses >= 1
            ? `Partial objective match (${groundedLenses}/${expectedLenses} lens${expectedLenses === 1 ? "" : "es"}, ${verified} verified passages across ${slotsUsed} slots).`
            : `0/${expectedLenses} objective lenses grounded, but substantive taxonomy yield (${verified} passages across ${slotsUsed} slots).`;
      } else {
        tierNum = 3;
        rationale = `0/${expectedLenses} objective lenses grounded with low passage yield (${verified} passage${verified === 1 ? "" : "s"}, ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}).`;
      }
    } else {
      score = Math.round(Math.min(55, verified * 3.5) + Math.min(30, slotsUsed * 6) + Math.min(15, findingsCount * 4));
      if ((verified >= 10 && slotsUsed >= 4) || (verified >= 8 && slotsUsed >= 3 && findingsCount >= 2)) {
        tierNum = 1;
        rationale = `High multi-slot evidence density (${verified} verified passages across ${slotsUsed} slots${findingsCount ? `, ${findingsCount} findings` : ""}).`;
      } else if (verified >= 4 && slotsUsed >= 2) {
        tierNum = 2;
        rationale = `Moderate taxonomy signal (${verified} verified passages across ${slotsUsed} slots).`;
      } else {
        tierNum = 3;
        rationale = `Sparse taxonomy signal (${verified} verified passage${verified === 1 ? "" : "s"} across ${slotsUsed} slot${slotsUsed === 1 ? "" : "s"}).`;
      }
    }

    const meta = READING_TIER_META[tierNum];
    return {
      ...meta,
      score,
      rationale,
      groundedLenses,
      expectedLenses,
      verified,
      slotsUsed,
      findingsCount,
    };
  }

  function summarizePrismaScreening(items = []) {
    const list = Array.isArray(items) ? items : [];
    let identified = list.length;
    let screened = 0;
    let tier1 = 0;
    let tier2 = 0;
    let tier3 = 0;
    let skipped = 0;
    let errors = 0;
    let unassigned = 0;

    for (const it of list) {
      if (!it) continue;
      if (it.status === "error") {
        errors++;
        continue;
      }
      if (it.status === "skipped") {
        skipped++;
        continue;
      }
      screened++;
      const tNum = Number((it.tier && it.tier.tier) || it.readingTierNum || 0);
      if (tNum === 1) tier1++;
      else if (tNum === 2) tier2++;
      else if (tNum === 3) tier3++;
      else unassigned++;
    }

    return {
      identified,
      screened,
      included: tier1 + tier2,
      parked: tier3,
      tier1,
      tier2,
      tier3,
      skipped,
      errors,
      unassigned,
    };
  }

  function formatPrismaScorecardMD(report = {}) {
    const items = Array.isArray(report.items) ? report.items : [];
    const st = summarizePrismaScreening(items);
    const pct = (n, d) => (d > 0 ? `${Math.round((1000 * n) / d) / 10}%` : "0%");
    const lines = [
      "## 4. PRISMA Screening Scorecard & Reading Tiers",
      "",
      "| Screening Stage | Count | Share |",
      "| :--- | :---: | :---: |",
      `| **Records Identified** | ${st.identified} | 100% |`,
      `| **Records Screened** | ${st.screened} | ${pct(st.screened, st.identified)} |`,
      `| ${formatSlotDotHTML("#E8590C")} **🔥 Tier 1 Full Read** | ${st.tier1} | ${pct(st.tier1, st.screened)} |`,
      `| ${formatSlotDotHTML("#F59F00")} **⚡ Tier 2 Skim** | ${st.tier2} | ${pct(st.tier2, st.screened)} |`,
      `| ${formatSlotDotHTML("#64748B")} **💤 Tier 3 Parked** | ${st.tier3} | ${pct(st.tier3, st.screened)} |`,
    ];
    if (st.skipped > 0 || st.errors > 0) {
      lines.push(`| **Skipped / Errors** | ${st.skipped + st.errors} (${st.skipped} skipped · ${st.errors} err) | ${pct(st.skipped + st.errors, st.identified)} |`);
    }

    const tiered = items.filter((it) => it && it.tier && it.tier.tier);
    if (tiered.length) {
      lines.push(
        "",
        "| Paper | Reading Tier | Tag | Rationale |",
        "| :--- | :--- | :---: | :--- |"
      );
      for (const it of tiered) {
        const t = it.tier;
        lines.push(
          `| ${String(it.title || "Untitled").replace(/\|/g, "/")} | ${formatSlotDotHTML(t.colorHex || "#64748B")} ${t.label} | \`${t.zoteroTag}\` | ${String(t.rationale || "").replace(/\|/g, "/")} |`
        );
      }
    }
    return lines.join("\n");
  }

  function renderPrismaFlowSVG(stats = {}, { theme = "dark", title = "PRISMA Screening Summary", scopeName = "", dateISO = "" } = {}) {
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const bg = isLight ? "#F8FAFC" : "#0F172A";
    const cardBg = isLight ? "#FFFFFF" : "#1E293B";
    const border = isLight ? "#CBD5E1" : "#334155";
    const titleCol = isLight ? "#0F172A" : "#F8FAFC";
    const mutedCol = isLight ? "#475569" : "#94A3B8";
    const arrowCol = isLight ? "#64748B" : "#94A3B8";
    const fontStack = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

    const identified = Math.max(0, Number(stats.identified || 0));
    const screened = Math.max(0, Number(stats.screened || 0));
    const tier1 = Math.max(0, Number(stats.tier1 || 0));
    const tier2 = Math.max(0, Number(stats.tier2 || 0));
    const tier3 = Math.max(0, Number(stats.tier3 || 0));
    const skipped = Math.max(0, Number(stats.skipped || 0));
    const errors = Math.max(0, Number(stats.errors || 0));
    const excluded = skipped + errors;
    const included = tier1 + tier2;
    const pct = (n, d) => (d > 0 ? `${Math.round((100 * n) / d)}%` : "0%");

    const esc = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const W = 780;
    const H = 440;
    const subParts = [];
    if (scopeName) subParts.push(scopeName);
    if (dateISO) subParts.push(dateISO);
    subParts.push(`Included (T1+T2): ${included}/${screened || identified}`);
    const subtitle = subParts.join(" · ");

    const tiers = [
      { x: 34, label: "Tier 1: Full Read", sub: "#triage-tier-1", count: tier1, share: pct(tier1, screened), hex: "#E8590C", tint: isLight ? "#FFF4ED" : "#2D1810" },
      { x: 278, label: "Tier 2: Skim", sub: "#triage-tier-2", count: tier2, share: pct(tier2, screened), hex: "#F59F00", tint: isLight ? "#FFFBEB" : "#2A210D" },
      { x: 522, label: "Tier 3: Parked", sub: "#triage-tier-3", count: tier3, share: pct(tier3, screened), hex: "#64748B", tint: isLight ? "#F1F5F9" : "#1C2433" },
    ];

    const parts = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
      `<rect x="0" y="0" width="${W}" height="${H}" rx="14" fill="${bg}" stroke="${border}" stroke-width="1.5"/>`,
      `<text x="34" y="40" font-family="${fontStack}" font-size="20" font-weight="700" fill="${titleCol}">${esc(title)}</text>`,
      `<text x="34" y="62" font-family="${fontStack}" font-size="12.5" fill="${mutedCol}">${esc(subtitle)}</text>`,
      `<line x1="34" y1="76" x2="${W - 34}" y2="76" stroke="${border}" stroke-width="1"/>`,

      // Stage 1: Records Identified
      `<rect x="230" y="94" width="320" height="58" rx="10" fill="${cardBg}" stroke="#3B82F6" stroke-width="2"/>`,
      `<circle cx="252" cy="123" r="6" fill="#3B82F6"/>`,
      `<text x="268" y="119" font-family="${fontStack}" font-size="14" font-weight="700" fill="${titleCol}">Records Identified</text>`,
      `<text x="268" y="138" font-family="${fontStack}" font-size="12" fill="${mutedCol}">Total batch queue records</text>`,
      `<text x="530" y="131" font-family="${fontStack}" font-size="22" font-weight="700" fill="#3B82F6" text-anchor="end">${identified}</text>`,

      // Arrow 1 -> 2
      `<line x1="390" y1="152" x2="390" y2="180" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="390,186 384,176 396,176" fill="${arrowCol}"/>`,

      // Stage 2: Records Screened
      `<rect x="230" y="186" width="320" height="58" rx="10" fill="${cardBg}" stroke="#10B981" stroke-width="2"/>`,
      `<circle cx="252" cy="215" r="6" fill="#10B981"/>`,
      `<text x="268" y="211" font-family="${fontStack}" font-size="14" font-weight="700" fill="${titleCol}">Records Screened</text>`,
      `<text x="268" y="230" font-family="${fontStack}" font-size="12" fill="${mutedCol}">${pct(screened, identified)} of identified records</text>`,
      `<text x="530" y="223" font-family="${fontStack}" font-size="22" font-weight="700" fill="#10B981" text-anchor="end">${screened}</text>`,
    ];

    if (excluded > 0) {
      parts.push(
        `<line x1="550" y1="215" x2="582" y2="215" stroke="${arrowCol}" stroke-width="2" stroke-dasharray="4 3"/>`,
        `<polygon points="588,215 578,210 578,220" fill="${arrowCol}"/>`,
        `<rect x="588" y="186" width="158" height="58" rx="10" fill="${cardBg}" stroke="#EF4444" stroke-width="1.5"/>`,
        `<circle cx="606" cy="208" r="5" fill="#EF4444"/>`,
        `<text x="618" y="212" font-family="${fontStack}" font-size="12.5" font-weight="700" fill="${titleCol}">Skipped / Err</text>`,
        `<text x="602" y="231" font-family="${fontStack}" font-size="11.5" fill="${mutedCol}">${skipped} skip · ${errors} err</text>`,
        `<text x="734" y="213" font-family="${fontStack}" font-size="16" font-weight="700" fill="#EF4444" text-anchor="end">${excluded}</text>`
      );
    }

    // Fan-out connector from Stage 2 to 3 tier cards
    parts.push(
      `<line x1="390" y1="244" x2="390" y2="268" stroke="${arrowCol}" stroke-width="2"/>`,
      `<line x1="146" y1="268" x2="634" y2="268" stroke="${arrowCol}" stroke-width="2"/>`,
      `<line x1="146" y1="268" x2="146" y2="288" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="146,294 140,284 152,284" fill="${arrowCol}"/>`,
      `<line x1="390" y1="268" x2="390" y2="288" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="390,294 384,284 396,284" fill="${arrowCol}"/>`,
      `<line x1="634" y1="268" x2="634" y2="288" stroke="${arrowCol}" stroke-width="2"/>`,
      `<polygon points="634,294 628,284 640,284" fill="${arrowCol}"/>`
    );

    for (const t of tiers) {
      parts.push(
        `<rect x="${t.x}" y="294" width="224" height="104" rx="10" fill="${t.tint}" stroke="${t.hex}" stroke-width="2"/>`,
        `<circle cx="${t.x + 20}" cy="318" r="6" fill="${t.hex}"/>`,
        `<text x="${t.x + 34}" y="323" font-family="${fontStack}" font-size="14" font-weight="700" fill="${titleCol}">${esc(t.label)}</text>`,
        `<text x="${t.x + 20}" y="364" font-family="${fontStack}" font-size="30" font-weight="700" fill="${t.hex}">${t.count}</text>`,
        `<text x="${t.x + 204}" y="360" font-family="${fontStack}" font-size="13" font-weight="600" fill="${mutedCol}" text-anchor="end">${t.share} of screened</text>`,
        `<text x="${t.x + 20}" y="385" font-family="${fontStack}" font-size="11.5" fill="${mutedCol}">${esc(t.sub)}</text>`
      );
    }

    parts.push(
      `<text x="34" y="422" font-family="${fontStack}" font-size="11.5" fill="${mutedCol}">Taxonomy PDF Triage · Objective-grounded PRISMA screening disposition</text>`,
      `</svg>`
    );

    return { svg: parts.join("\n"), width: W, height: H, stats: { identified, screened, included, tier1, tier2, tier3, skipped, errors } };
  }

  function clipMatrixText(str, maxLen = 240) {
    const clean = String(str || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return "";
    return clean.length > maxLen ? clean.slice(0, maxLen - 1).trimEnd() + "…" : clean;
  }

  function summarizeSlotEvidence(plan, slotNumSet, maxLen = 240) {
    const tw = (Array.isArray(plan && plan.takeaways) ? plan.takeaways : [])
      .filter((t) => t && slotNumSet.has(String(t.slot)) && String(t.text || "").trim())
      .map((t) => String(t.text).trim());
    if (tw.length) return clipMatrixText(tw.slice(0, 2).join(" · "), maxLen);
    const hl = (Array.isArray(plan && plan.highlights) ? plan.highlights : [])
      .filter((h) => h && slotNumSet.has(String(h.slot)) && String(h.text || "").trim())
      .map((h) => String(h.text).trim());
    if (hl.length) return clipMatrixText(hl.slice(0, 2).join(" · "), maxLen);
    return "";
  }

  function deriveCitekeyFromItem(item = {}) {
    const direct = String(item.citekey || item.citationKey || "").replace(/^@/, "").trim();
    if (direct) return direct;
    const raw = String(item.title || item.sourceName || "source")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32);
    return raw || "source";
  }

  function deriveYearFromItem(item = {}) {
    const direct = String(item.year || "").trim();
    if (/^\d{4}$/.test(direct)) return direct;
    const hay = `${item.year || ""} ${item.citation || ""} ${item.citekey || ""} ${item.title || ""}`;
    const m = /\b(19\d{2}|20\d{2})\b/.exec(hay);
    return m ? m[1] : "";
  }

  function extractLiteratureMatrixRow(item = {}, { taxonomy = null, activeProfiles = null } = {}) {
    const plan = item.plan || null;
    const synthesis = item.synthesis || null;
    const audit = item.audit || (plan && plan.audit) || null;
    const tax = taxonomy || resolveTaxonomy();

    const methodSlots = findSlotNumbersMatching(tax, /\b(?:method|methods|methodology|design|data|protocol|sample)\b/i, ["6"]);
    const findingSlots = findSlotNumbersMatching(tax, /\b(?:finding|findings|result|results|empirical|evidence|outcome)\b/i, ["4"]);
    const gapSlots = findSlotNumbersMatching(tax, /\b(?:gap|gaps|future|limitation|limitations|open|unexplored)\b/i, ["7"]);
    const thesisSlots = findSlotNumbersMatching(tax, /\b(?:directive|claim|argument|thesis|core|key)\b/i, ["1", "3"]);

    const bySlot =
      (item.bySlot && Object.keys(item.bySlot).length && item.bySlot) ||
      (item.slotCounts && Object.keys(item.slotCounts).length && item.slotCounts) ||
      (audit && audit.bySlot && Object.keys(audit.bySlot).length && audit.bySlot) ||
      (plan && plan.stats && plan.stats.bySlot) ||
      {};
    let findingsCount = 0;
    if (plan && Array.isArray(plan.highlights) && plan.highlights.length) {
      findingsCount = plan.highlights.filter((h) => h && findingSlots.has(String(h.slot))).length;
    } else {
      for (const n of findingSlots) findingsCount += Number(bySlot[n] || 0);
    }

    const thesis =
      clipMatrixText(item.thesis || (synthesis && synthesis.thesis) || "", 260) ||
      summarizeSlotEvidence(plan, thesisSlots, 240);
    const methods = clipMatrixText(item.methods || "", 240) || summarizeSlotEvidence(plan, methodSlots, 240);
    const openGaps = clipMatrixText(item.open_gaps || item.openGaps || "", 240) || summarizeSlotEvidence(plan, gapSlots, 240);

    const connList =
      (Array.isArray(synthesis && synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
        ? synthesis.projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : synthesis && synthesis.projectConnections
        ? [synthesis.projectConnections]
        : plan && plan.projectConnections
        ? [plan.projectConnections]
        : []);
    const lensParts = [];
    for (const blk of connList) {
      for (const conn of Array.isArray(blk && blk.items) ? blk.items : []) {
        if (!conn || !conn.lens) continue;
        const cnt = Array.isArray(conn.highlightIds) ? conn.highlightIds.length : 1;
        lensParts.push(`${conn.lens} (${cnt})`);
      }
    }
    const lensAlignment = item.lens_alignment || (lensParts.length ? lensParts.join("; ") : "None");

    const tier = item.tier || computeReadingTier(plan, { synthesis, activeProfiles, audit, taxonomy: tax });
    const auditHealth =
      item.status === "error"
        ? `⚠️ Error: ${clipMatrixText(item.error || "failed", 60)}`
        : item.status === "skipped"
        ? `⏭ Skipped`
        : (audit && audit.summaryBadge) || "✅ Healthy";

    return {
      title: String(item.title || "Untitled").trim(),
      citekey: deriveCitekeyFromItem(item),
      year: deriveYearFromItem(item),
      thesis,
      methods,
      findings_count: findingsCount,
      open_gaps: openGaps,
      lens_alignment: lensAlignment,
      reading_tier: tier.label,
      audit_health: auditHealth,
      _tier: tier,
    };
  }

  function csvEscapeField(val, delimiter = ",") {
    const s = val == null ? "" : String(val);
    if (s.includes(delimiter) || s.includes('"') || s.includes("\n") || s.includes("\r")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function formatLiteratureMatrixCSV(rows = [], { delimiter = ",", includeHeader = true } = {}) {
    const del = delimiter === "\t" ? "\t" : ",";
    const lines = [];
    if (includeHeader) {
      lines.push(LITERATURE_MATRIX_COLUMNS.map((c) => csvEscapeField(c, del)).join(del));
    }
    for (const r of Array.isArray(rows) ? rows : []) {
      if (!r || typeof r !== "object") continue;
      lines.push(LITERATURE_MATRIX_COLUMNS.map((col) => csvEscapeField(r[col] != null ? r[col] : "", del)).join(del));
    }
    return lines.join("\n") + "\n";
  }

  function formatObsidianLiteratureBase({ folder = "", scopeName = "Literature Matrix", dateISO = "" } = {}) {
    const safeScope = String(scopeName || "Literature Matrix").replace(/"/g, '\\"');
    const cleanFolder = String(folder || "").replace(/^\/+|\/+$/g, "");
    const filterLines = [
      '    - \'file.ext == "md"\'',
      "    - 'note.tpt_reading_tier != null'",
    ];
    if (cleanFolder) {
      filterLines.push(`    - 'file.inFolder("${cleanFolder.replace(/"/g, '\\"')}")'`);
    }
    return [
      `# Taxonomy PDF Triage — Living Literature Matrix (${safeScope}${dateISO ? ` · ${dateISO}` : ""})`,
      "filters:",
      "  and:",
      ...filterLines,
      "properties:",
      "  title:",
      "    displayName: Title",
      "  citekey:",
      "    displayName: Citekey",
      "  year:",
      "    displayName: Year",
      "  tpt_reading_tier:",
      "    displayName: Reading Tier",
      "  tpt_thesis:",
      "    displayName: Core Thesis",
      "  tpt_methods:",
      "    displayName: Methods",
      "  tpt_findings_count:",
      "    displayName: Findings",
      "  tpt_open_gaps:",
      "    displayName: Open Gaps",
      "  tpt_lens_alignment:",
      "    displayName: Lens Alignment",
      "  tpt_audit_health:",
      "    displayName: Audit Health",
      "views:",
      "  - type: table",
      `    name: "${safeScope}"`,
      "    order:",
      "      - file.name",
      "      - citekey",
      "      - year",
      "      - tpt_reading_tier",
      "      - tpt_thesis",
      "      - tpt_methods",
      "      - tpt_findings_count",
      "      - tpt_open_gaps",
      "      - tpt_lens_alignment",
      "      - tpt_audit_health",
      "    sort:",
      "      - property: tpt_reading_tier",
      "        direction: ASC",
      "      - property: tpt_findings_count",
      "        direction: DESC",
      "  - type: table",
      '    name: "Tier 1 Full Read Queue"',
      "    filters:",
      "      and:",
      '        - \'note.tpt_reading_tier.contains("Tier 1")\'',
      "    order:",
      "      - file.name",
      "      - citekey",
      "      - year",
      "      - tpt_thesis",
      "      - tpt_lens_alignment",
      "      - tpt_open_gaps",
      "",
    ].join("\n");
  }

  function formatYamlScalar(val) {
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "boolean") return val ? "true" : "false";
    const s = String(val == null ? "" : val)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\r?\n/g, " ")
      .trim();
    return `"${s}"`;
  }

  function upsertFrontmatterProperties(markdownDoc, props = {}) {
    const src = String(markdownDoc || "");
    const entries = Object.entries(props || {}).filter(
      ([k, v]) => /^[A-Za-z0-9_-]+$/.test(k) && v !== undefined && v !== null && String(v).trim() !== ""
    );
    if (!entries.length) return src;

    const fmRe = /^---(\r?\n)([\s\S]*?)(\r?\n)---(\r?\n|$)/;
    const m = fmRe.exec(src);
    if (!m) {
      const yamlLines = entries.map(([k, v]) => `${k}: ${formatYamlScalar(v)}`);
      return `---\n${yamlLines.join("\n")}\n---\n\n${src.replace(/^\r?\n+/, "")}`;
    }

    const eol = m[1] || "\n";
    const bodyLines = m[2].split(/\r?\n/);
    const remaining = new Map(entries);
    const outLines = [];

    for (const line of bodyLines) {
      const keyMatch = /^([A-Za-z0-9_-]+)\s*:/.exec(line);
      if (keyMatch && remaining.has(keyMatch[1])) {
        const k = keyMatch[1];
        outLines.push(`${k}: ${formatYamlScalar(remaining.get(k))}`);
        remaining.delete(k);
      } else {
        outLines.push(line);
      }
    }
    for (const [k, v] of remaining.entries()) {
      outLines.push(`${k}: ${formatYamlScalar(v)}`);
    }

    const rest = src.slice(m[0].length);
    return `---${eol}${outLines.join(eol)}${m[3]}---${m[4]}${rest}`;
  }

  function stripNotebookLMChrome(text) {
    return String(text || "")
      .replace(/<span[^>]*>\s*[●○▪▫•]?\s*<\/span>/gi, "")
      .replace(/<[^>]+>/g, "")
      .replace(/^>\s*\[![^\]]+\][+-]?\s*/gm, "")
      .replace(/^>\s?/gm, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function formatAnchorTag(pageLabel, citekey) {
    const ck = String(citekey || "source").replace(/^@/, "").trim() || "source";
    const rawP = String(pageLabel || "").replace(/^p\.?\s*/i, "").trim();
    return rawP ? `[p. ${rawP} | @${ck}]` : `[@${ck}]`;
  }

  function formatNotebookLMPacketMD(
    items = [],
    taxonomy = null,
    { groupBy = "lens", scopeName = "Synthesis Packet", dateISO = "", includeTakeaways = true } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS).filter((s) => s.enabled !== false);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const mode = String(groupBy || "lens").toLowerCase() === "slot" ? "slot" : "lens";

    const normalizedItems = (Array.isArray(items) ? items : [])
      .filter((it) => it && it.status !== "error" && it.status !== "skipped")
      .map((it) => {
        const ck = deriveCitekeyFromItem(it);
        const yr = deriveYearFromItem(it);
        const plan = it.plan || {};
        const hl = Array.isArray(plan.highlights) ? plan.highlights : [];
        const byId = new Map(hl.map((h) => [String(h.id), h]));
        const connList =
          (Array.isArray(it.synthesis && it.synthesis.projectConnectionsList) && it.synthesis.projectConnectionsList.length
            ? it.synthesis.projectConnectionsList
            : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
            ? plan.projectConnectionsList
            : it.synthesis && it.synthesis.projectConnections
            ? [it.synthesis.projectConnections]
            : plan.projectConnections
            ? [plan.projectConnections]
            : []);
        return {
          title: stripNotebookLMChrome(it.title || "Untitled"),
          citekey: ck,
          year: yr,
          citation: stripNotebookLMChrome(it.citation || ""),
          thesis: stripNotebookLMChrome(it.thesis || (it.synthesis && it.synthesis.thesis) || ""),
          tierLabel: it.tier && it.tier.shortLabel ? it.tier.shortLabel : "",
          highlights: hl,
          byId,
          takeaways: Array.isArray(plan.takeaways) ? plan.takeaways : [],
          connList,
        };
      });

    const lines = [
      `# NotebookLM Synthesis Anchor Packet — ${stripNotebookLMChrome(scopeName)}`,
      "",
      `Generated: ${dateStr} | Sources: ${normalizedItems.length} | Grouping: ${mode === "lens" ? "Research Objective Lens" : "Taxonomy Slot"}`,
      "Anchor Format: Every verbatim quotation carries a traceable `[p. X | @citekey]` provenance anchor.",
      "",
      "## Source Manifest",
      "",
    ];

    for (const src of normalizedItems) {
      const yrBit = src.year ? ` (${src.year})` : "";
      const tierBit = src.tierLabel ? ` [${src.tierLabel}]` : "";
      lines.push(`- @${src.citekey} — ${src.title}${yrBit}${tierBit}`);
      if (src.thesis) lines.push(`  - Core Thesis: ${src.thesis} [@${src.citekey}]`);
    }

    const citedGlobalKeys = new Set();

    if (mode === "lens") {
      // Group across all sources by Research Objective -> Lens
      const objMap = new Map();
      for (const src of normalizedItems) {
        for (const blk of src.connList) {
          const objTitle = stripNotebookLMChrome(blk.projectTitle || "Research Objectives");
          if (!objMap.has(objTitle)) objMap.set(objTitle, new Map());
          const lensMap = objMap.get(objTitle);
          for (const conn of Array.isArray(blk.items) ? blk.items : []) {
            if (!conn || !conn.lens) continue;
            const lensName = stripNotebookLMChrome(conn.lens);
            if (!lensMap.has(lensName)) lensMap.set(lensName, []);
            const anchoredQuotes = [];
            for (const hid of Array.isArray(conn.highlightIds) ? conn.highlightIds : []) {
              const h = src.byId.get(String(hid));
              if (!h) continue;
              citedGlobalKeys.add(`${src.citekey}::${h.id}`);
              anchoredQuotes.push(h);
            }
            lensMap.get(lensName).push({
              citekey: src.citekey,
              title: src.title,
              synthesisText: stripNotebookLMChrome(conn.text || ""),
              quotes: anchoredQuotes,
            });
          }
        }
      }

      if (objMap.size > 0) {
        for (const [objTitle, lensMap] of objMap.entries()) {
          lines.push("", `## Objective: ${objTitle}`);
          for (const [lensName, entries] of lensMap.entries()) {
            lines.push("", `### Lens: ${lensName}`, "");
            for (const entry of entries) {
              const firstPage = entry.quotes[0] ? entry.quotes[0].pageLabel : "";
              if (entry.synthesisText) {
                lines.push(`- Synthesis: ${entry.synthesisText} ${formatAnchorTag(firstPage, entry.citekey)}`);
              }
              for (const q of entry.quotes) {
                const cleanQ = stripNotebookLMChrome(q.text);
                if (!cleanQ) continue;
                const slotMeta = slotByNum.get(String(q.slot));
                const slotTag = slotMeta ? `${slotMeta.name}: ` : "";
                lines.push(`  - ${slotTag}"${cleanQ}" ${formatAnchorTag(q.pageLabel, entry.citekey)}`);
              }
            }
          }
        }
      }
    }

    // Emit Taxonomy Slot sections (either primary in mode === "slot", or remaining unmapped passages in mode === "lens")
    const slotBuckets = new Map();
    for (const src of normalizedItems) {
      for (const h of src.highlights) {
        if (!h || !h.text) continue;
        if (mode === "lens" && citedGlobalKeys.has(`${src.citekey}::${h.id}`)) continue;
        const sk = String(h.slot);
        if (!slotBuckets.has(sk)) slotBuckets.set(sk, { takeaways: [], quotes: [] });
        slotBuckets.get(sk).quotes.push({ src, h });
      }
      if (includeTakeaways) {
        for (const tw of src.takeaways) {
          if (!tw || !tw.text) continue;
          const sk = String(tw.slot);
          if (!slotBuckets.has(sk)) slotBuckets.set(sk, { takeaways: [], quotes: [] });
          const firstH = (Array.isArray(tw.highlightIds) ? tw.highlightIds : [])
            .map((id) => src.byId.get(String(id)))
            .find(Boolean);
          slotBuckets.get(sk).takeaways.push({
            src,
            text: stripNotebookLMChrome(tw.text),
            pageLabel: firstH ? firstH.pageLabel : "",
          });
        }
      }
    }

    if (slotBuckets.size > 0) {
      if (mode === "lens" && citedGlobalKeys.size > 0) {
        lines.push("", "## Additional Verified Evidence (By Taxonomy Slot)");
      }
      const orderedKeys = [
        ...slots.map((s) => String(s.num)).filter((k) => slotBuckets.has(k)),
        ...[...slotBuckets.keys()].filter((k) => !slotByNum.has(k)),
      ];
      for (const sk of orderedKeys) {
        const bucket = slotBuckets.get(sk);
        if (!bucket || (!bucket.quotes.length && !bucket.takeaways.length)) continue;
        const sMeta = slotByNum.get(sk);
        const sHeading = sMeta
          ? `Slot ${sMeta.num}: ${sMeta.name}${sMeta.label ? ` — ${sMeta.label}` : ""}`
          : `Slot ${sk}`;
        lines.push("", mode === "lens" && citedGlobalKeys.size > 0 ? `### ${sHeading}` : `## ${sHeading}`, "");
        if (includeTakeaways && bucket.takeaways.length) {
          for (const tw of bucket.takeaways) {
            if (!tw.text) continue;
            lines.push(`- Key Takeaway: ${tw.text} ${formatAnchorTag(tw.pageLabel, tw.src.citekey)}`);
          }
        }
        for (const { src, h } of bucket.quotes) {
          const cleanQ = stripNotebookLMChrome(h.text);
          if (!cleanQ) continue;
          const reason = stripNotebookLMChrome(h.reason || "");
          const noteBit = reason ? ` (Note: ${reason})` : "";
          lines.push(`- "${cleanQ}" ${formatAnchorTag(h.pageLabel, src.citekey)}${noteBit}`);
        }
      }
    }

    return lines.join("\n").trimEnd() + "\n";
  }

  // ── Zotero Web API v3 Helpers ─────────────────────────────────────────────

  function buildWebAnnotation(h, slot, { parentKey, tag = "#ai-first-pass", commentPrefix = true } = {}) {
    const hex = validHex(slot && slot.hex, "#FFD400").toLowerCase();
    const reason = String(h.reason || "").trim();
    const comment = reason ? (commentPrefix ? `[AI] ${reason}` : reason) : (commentPrefix ? "[AI]" : "");
    const tags = tag ? [{ tag: String(tag) }] : [];
    return {
      itemType: "annotation",
      parentItem: String(parentKey || ""),
      annotationType: "highlight",
      annotationText: String(h.text || ""),
      annotationComment: comment,
      annotationColor: hex,
      annotationPageLabel: String(h.pageLabel || ""),
      annotationSortIndex: String(h.sortIndex || ""),
      annotationPosition: JSON.stringify({
        pageIndex: Number(h.pageIndex) || 0,
        rects: Array.isArray(h.rects) ? h.rects : [],
      }),
      tags,
    };
  }

  function zoteroHeaders(apiKey, extra = {}) {
    return Object.assign(
      {
        "Zotero-API-Key": String(apiKey || ""),
        "Zotero-API-Version": "3",
      },
      extra
    );
  }

  function headerValue(headers, name) {
    if (!headers || typeof headers !== "object") return "";
    if (typeof headers.get === "function") {
      try {
        const v = headers.get(name) || headers.get(String(name).toLowerCase());
        if (v != null && String(v) !== "") return String(v);
      } catch (_) {}
    }
    const target = String(name).toLowerCase();
    for (const k of Object.keys(headers)) {
      if (String(k).toLowerCase() === target) return String(headers[k]);
    }
    return "";
  }

  function parseZotLitIndexedKey(raw) {
    const s = String(raw || "").trim();
    const m = /^([A-Z0-9]{8})(?:g(\d+))?$/i.exec(s);
    if (!m) return null;
    return { key: m[1].toUpperCase(), groupID: m[2] ? m[2] : null };
  }

  function libPrefixFor(libraryId, userID) {
    const lib = String(libraryId || "").trim();
    const uid = String(userID || "").trim();
    if (!lib || lib === "0" || lib === "1" || (uid && lib === uid)) return `users/${uid || lib}`;
    return `groups/${lib}`;
  }

  function randomWriteToken() {
    let out = "";
    for (let i = 0; i < 32; i++) {
      out += Math.floor(Math.random() * 16).toString(16);
    }
    return out;
  }

  async function zoteroRequest(http, { url, method = "GET", apiKey, headers = {}, body = undefined, responseType = "text" }) {
    const res = await http({
      url,
      method,
      headers: zoteroHeaders(apiKey, headers),
      body,
      responseType,
    });
    const status = res && typeof res.status === "number" ? res.status : 0;
    if (status < 200 || status >= 300) {
      const msg = (res && res.text ? res.text.slice(0, 250) : "") || `HTTP ${status}`;
      throw new Error(`Zotero Web API failed (${status}): ${redactKey(msg, apiKey)}`);
    }
    return res;
  }

  async function zoteroGetKeyInfo(http, apiKey) {
    const res = await zoteroRequest(http, {
      url: "https://api.zotero.org/keys/current",
      apiKey,
    });
    return res.json || JSON.parse(res.text);
  }

  async function zoteroFindPdfAttachment(http, { apiKey, libPrefix, key }) {
    const base = `https://api.zotero.org/${libPrefix}`;
    const itemRes = await zoteroRequest(http, {
      url: `${base}/items/${encodeURIComponent(key)}`,
      apiKey,
    });
    const item = itemRes.json || JSON.parse(itemRes.text);
    const data = item && item.data ? item.data : item;
    if (data && data.itemType === "attachment" && data.contentType === "application/pdf") {
      return item;
    }
    const chRes = await zoteroRequest(http, {
      url: `${base}/items/${encodeURIComponent(key)}/children`,
      apiKey,
    });
    const children = chRes.json || JSON.parse(chRes.text);
    if (Array.isArray(children)) {
      const pdf = children.find((c) => c && c.data && c.data.itemType === "attachment" && c.data.contentType === "application/pdf");
      if (pdf) return pdf;
    }
    return null;
  }

  async function zoteroDownloadFile(http, { apiKey, libPrefix, attKey }) {
    const res = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(attKey)}/file`,
      apiKey,
      responseType: "arraybuffer",
    });
    return res.arrayBuffer;
  }

  async function zoteroCreateItems(http, { apiKey, libPrefix, items }) {
    const list = Array.isArray(items) ? items : [];
    const created = {};
    for (let i = 0; i < list.length; i += 50) {
      const batch = list.slice(i, i + 50);
      const res = await zoteroRequest(http, {
        url: `https://api.zotero.org/${libPrefix}/items`,
        method: "POST",
        apiKey,
        headers: {
          "Content-Type": "application/json",
          "Zotero-Write-Token": randomWriteToken(),
        },
        body: JSON.stringify(batch),
      });
      const json = res.json || JSON.parse(res.text || "{}");
      if (json && json.successful) {
        for (const idx of Object.keys(json.successful)) {
          const entry = json.successful[idx];
          if (entry && entry.key) {
            created[i + Number(idx)] = entry.key;
          }
        }
      } else if (json && json.success) {
        for (const idx of Object.keys(json.success)) {
          created[i + Number(idx)] = json.success[idx];
        }
      }
    }
    return created;
  }

  async function zoteroListTaggedChildKeys(http, { apiKey, libPrefix, attKey, tag = "#ai-first-pass" }) {
    const encTag = encodeURIComponent(tag);
    const res = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(attKey)}/children?itemType=annotation&tag=${encTag}&format=keys`,
      apiKey,
    });
    const keys = String(res.text || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const version = headerValue(res.headers, "Last-Modified-Version");
    return { keys, version };
  }

  function buildZoteroVisualBookAttachment({ parentKey, title, url, tag = "🎨 Visual Book" } = {}) {
    const cleanTitle = String(title || "Visual Book").trim();
    const fullTitle = /^🎨\s*Visual Book/i.test(cleanTitle)
      ? cleanTitle
      : `🎨 Visual Book (Excalidraw): ${cleanTitle}`;
    return {
      itemType: "attachment",
      linkMode: "linked_url",
      parentItem: String(parentKey || "").trim().toUpperCase(),
      title: fullTitle,
      url: String(url || "").trim(),
      tags: tag ? [{ tag: String(tag).trim() }] : [],
    };
  }

  async function zoteroGetItem(http, { apiKey, libPrefix, key }) {
    const res = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(key)}`,
      apiKey,
    });
    return res.json || JSON.parse(res.text || "{}");
  }

  async function zoteroUpsertVisualBookAttachment(http, { apiKey, libPrefix, parentKey, title, url, tag = "🎨 Visual Book" } = {}) {
    const pKey = String(parentKey || "").trim().toUpperCase();
    if (!pKey) throw new Error("Zotero parentItem key is required to attach Visual Book");
    const payload = buildZoteroVisualBookAttachment({ parentKey: pKey, title, url, tag });

    const chRes = await zoteroRequest(http, {
      url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(pKey)}/children?itemType=attachment`,
      apiKey,
    });
    const children = chRes.json || JSON.parse(chRes.text || "[]");
    const list = Array.isArray(children) ? children : [];

    const hasTargetTag = (d) =>
      tag && Array.isArray(d.tags) && d.tags.some((t) => t && String(t.tag || "").trim() === String(tag).trim());

    const linkedAtts = list.filter((c) => c && c.data && c.data.linkMode === "linked_url");
    let existing =
      linkedAtts.find((c) => String(c.data.url || "").trim() === payload.url) ||
      linkedAtts.find((c) => String(c.data.title || "").trim() === payload.title) ||
      linkedAtts.find((c) => hasTargetTag(c.data));

    if (existing) {
      const d = existing.data;
      const alreadyHasTag = !tag || hasTargetTag(d);
      if (String(d.url || "").trim() === payload.url && String(d.title || "").trim() === payload.title && alreadyHasTag) {
        return { action: "unchanged", key: existing.key || d.key || "" };
      }
      const nextTags = Array.isArray(d.tags) ? d.tags.map((t) => Object.assign({}, t)) : [];
      if (tag && !alreadyHasTag) nextTags.push({ tag: String(tag).trim() });
      const ver = existing.version != null ? existing.version : d.version;
      const headers = { "Content-Type": "application/json" };
      if (ver !== undefined && ver !== null && String(ver) !== "") {
        headers["If-Unmodified-Since-Version"] = String(ver);
      }
      await zoteroRequest(http, {
        url: `https://api.zotero.org/${libPrefix}/items/${encodeURIComponent(existing.key || d.key)}`,
        method: "PATCH",
        apiKey,
        headers,
        body: JSON.stringify({
          title: payload.title,
          url: payload.url,
          tags: nextTags,
        }),
      });
      return { action: "updated", key: existing.key || d.key || "" };
    }

    const created = await zoteroCreateItems(http, { apiKey, libPrefix, items: [payload] });
    return { action: "created", key: created[0] || "" };
  }

  async function zoteroDeleteItems(http, { apiKey, libPrefix, keys, version }) {
    const list = Array.isArray(keys) ? keys : [];
    let currentVersion = version;
    let deleted = 0;
    for (let i = 0; i < list.length; i += 50) {
      const batch = list.slice(i, i + 50);
      const headers = {};
      if (currentVersion !== undefined && currentVersion !== null && String(currentVersion) !== "") {
        headers["If-Unmodified-Since-Version"] = String(currentVersion);
      }
      const res = await zoteroRequest(http, {
        url: `https://api.zotero.org/${libPrefix}/items?itemKey=${batch.map(encodeURIComponent).join(",")}`,
        method: "DELETE",
        apiKey,
        headers,
      });
      const nextVer = headerValue(res.headers, "Last-Modified-Version");
      if (nextVer) currentVersion = nextVer;
      deleted += batch.length;
    }
    return deleted;
  }

  // ── Verbatim Markdown Semantic Highlighting Engine ("Zing" + Batch .md Triage) ──

  const MD_HIGHLIGHT_STYLES = ["layered", "highlight", "text", "underline"];
  const MD_DENSITY_PRESETS = ["sparse", "balanced", "thorough"];
  const MD_LAYERED_MODES = ["same-color", "cross-code"];

  function escapeHtmlAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\r?\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function mergeIntervals(intervals) {
    if (!intervals.length) return [];
    const sorted = intervals
      .filter((r) => Array.isArray(r) && r[1] > r[0])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (!sorted.length) return [];
    const out = [sorted[0].slice()];
    for (let i = 1; i < sorted.length; i++) {
      const cur = sorted[i];
      const prev = out[out.length - 1];
      if (cur[0] <= prev[1]) {
        if (cur[1] > prev[1]) prev[1] = cur[1];
      } else {
        out.push(cur.slice());
      }
    }
    return out;
  }

  function scanProtectedMarkdownRanges(text, { permitLayeringOnManual = false } = {}) {
    const src = String(text || "");
    const ranges = [];
    const addRegex = (re) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src)) !== null) {
        if (m[0].length > 0) {
          ranges.push([m.index, m.index + m[0].length]);
        } else {
          re.lastIndex++;
        }
      }
    };

    // 1. YAML frontmatter at start of document
    const fm = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(src);
    if (fm) ranges.push([0, fm[0].length]);

    // 2. Generated TNT AI summary & visual-book banner blocks
    addRegex(/<!--\s*TNT_AI_SUMMARY_START\s*-->[\s\S]*?<!--\s*TNT_AI_SUMMARY_END\s*-->/g);
    addRegex(/<!--\s*TNT_VISUAL_BOOK_LINK_START\s*-->[\s\S]*?<!--\s*TNT_VISUAL_BOOK_LINK_END\s*-->/g);
    addRegex(/<!--\s*TNT_METHODOLOGY_PACK_START\s*-->[\s\S]*?<!--\s*TNT_METHODOLOGY_PACK_END\s*-->/g);

    // 3. Fenced code blocks & inline code
    addRegex(/(^|\r?\n)[ \t]*(```+|~~~+)[^\n]*\r?\n[\s\S]*?\r?\n[ \t]*\2[ \t]*(?=\r?\n|$)/g);
    addRegex(/`[^`\r\n]+`/g);

    // 4. LaTeX display & inline math
    addRegex(/\$\$[\s\S]*?\$\$/g);
    addRegex(/(?<!\\)\$(?!\s)[^$\r\n]+?(?<!\s)\$/g);

    // 5. Existing styled tags (preserve manual Note-Taker & ZotFlow highlights intact unless Permit Layering is on) + raw HTML tags
    if (!permitLayeringOnManual) {
      addRegex(/<mark\b[^>]*>[\s\S]*?<\/mark>/gi);
      addRegex(/<span\b[^>]*style=["'][^"']*(?:background-color|color)\s*:[^"']*["'][^>]*>[\s\S]*?<\/span>/gi);
      addRegex(/<u\b[^>]*style=["'][^"']*text-decoration-color\s*:[^"']*["'][^>]*>[\s\S]*?<\/u>/gi);
    }
    addRegex(/<!--[\s\S]*?-->/g);
    // Raw HTML tags themselves are ALWAYS protected so matches never straddle tag boundaries or break HTML nesting
    addRegex(/<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[^<>]*)?\/?>/g);

    // 6. Wikilinks, embeds, Markdown links/images, bare URLs
    addRegex(/!?\[\[[^\]\r\n]+\]\]/g);
    addRegex(/!?\[[^\]\r\n]*\]\([^)\r\n]+\)/g);
    addRegex(/(?:https?|zotero|obsidian):\/\/[^\s<>)\]]+/gi);

    // 7. Markdown structural prefixes (callout headers, ATX heading prefixes, blockquotes, list markers, table separators, block-refs)
    addRegex(/(^|\r?\n)[ \t]*>[ \t]*\[![^\]\r\n]+\][+-]?[^\r\n]*/g);
    addRegex(/(^|\r?\n)[ \t]*#{1,6}[ \t]+/g);
    addRegex(/(^|\r?\n)[ \t]*(?:>+[ \t]*|[-*+][ \t]+|\d+\.[ \t]+)(?:\[[ xX]\][ \t]+)?/g);
    addRegex(/(^|\r?\n)[ \t]*\|?(?:[ \t]*:?-{3,}:?[ \t]*\|)+[ \t]*:?-{3,}:?[ \t]*\|?[ \t]*(?=\r?\n|$)/g);
    addRegex(/[ \t]+\^[A-Za-z0-9_-]+(?=[ \t]*(?:\r?\n|$))/g);

    return mergeIntervals(ranges);
  }

  function intervalOverlapsAny(start, end, protectedRanges) {
    for (let i = 0; i < protectedRanges.length; i++) {
      const r = protectedRanges[i];
      if (r[0] >= end) break;
      if (r[1] > start && r[0] < end) return true;
    }
    return false;
  }

  function hasAIMarkdownHighlights(text) {
    return /data-tnt-ai=["']1["']/i.test(String(text || ""));
  }

  function stripAIMarkdownHighlights(text) {
    let out = String(text || "");
    const re = /<(mark|span|u)\b(?=[^>]*\bdata-tnt-ai=["']1["'])[^>]*>([\s\S]*?)<\/\1>/gi;
    // Unwrap nested AI tags (e.g. <mark data-tnt-ai="1"><u data-tnt-ai="1">...</u></mark>) cleanly
    for (let pass = 0; pass < 6; pass++) {
      const next = out.replace(re, "$2");
      if (next === out) break;
      out = next;
    }
    return out;
  }

  function chunkMarkdownForTriage(text, maxChars = 10000) {
    const src = String(text || "");
    const budget = Math.max(1500, Number(maxChars) || 10000);
    let bodyStart = 0;
    const fm = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(src);
    if (fm) bodyStart = fm[0].length;

    const summaryIdx = src.indexOf(SUMMARY_START, bodyStart);
    const summaryEndIdx = summaryIdx >= 0 ? src.indexOf(SUMMARY_END, summaryIdx) : -1;
    const skipRanges = [];
    if (summaryIdx >= 0 && summaryEndIdx > summaryIdx) {
      skipRanges.push([summaryIdx, summaryEndIdx + SUMMARY_END.length]);
    }

    const lineStarts = [0];
    for (let i = 0; i < src.length; i++) {
      if (src[i] === "\n") lineStarts.push(i + 1);
    }
    const lineNumAt = (pos) => {
      let lo = 0;
      let hi = lineStarts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStarts[mid] <= pos) lo = mid;
        else hi = mid - 1;
      }
      return lo + 1;
    };

    const segments = [];
    let pos = bodyStart;
    let activeHeading = "";
    const paraRe = /\r?\n[ \t]*\r?\n/g;
    paraRe.lastIndex = bodyStart;
    const pushSeg = (s, e) => {
      if (e <= s) return;
      for (const sr of skipRanges) {
        if (s < sr[1] && e > sr[0]) {
          if (s < sr[0]) pushSeg(s, sr[0]);
          if (e > sr[1]) pushSeg(sr[1], e);
          return;
        }
      }
      const slice = src.slice(s, e);
      const hMatch = /^\s*#{1,6}\s+(.+?)\s*$/m.exec(slice);
      if (hMatch) activeHeading = hMatch[1].trim();
      if (!slice.trim()) return;
      segments.push({ start: s, end: e, text: slice, heading: activeHeading, line: lineNumAt(s) });
    };

    let m;
    while ((m = paraRe.exec(src)) !== null) {
      pushSeg(pos, m.index);
      pos = m.index + m[0].length;
    }
    pushSeg(pos, src.length);

    if (!segments.length) return [];

    const chunks = [];
    let curStart = segments[0].start;
    let curEnd = segments[0].end;
    let curHeading = segments[0].heading;
    let curLine = segments[0].line;

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      const combinedLen = seg.end - curStart;
      const jumpsOverSkip = skipRanges.some((sr) => sr[0] >= curEnd && sr[1] <= seg.start);
      if (!jumpsOverSkip && combinedLen <= budget) {
        curEnd = seg.end;
      } else {
        chunks.push({
          startOffset: curStart,
          endOffset: curEnd,
          text: src.slice(curStart, curEnd),
          heading: curHeading,
          startLine: curLine,
        });
        curStart = seg.start;
        curEnd = seg.end;
        curHeading = seg.heading;
        curLine = seg.line;
      }
    }
    chunks.push({
      startOffset: curStart,
      endOffset: curEnd,
      text: src.slice(curStart, curEnd),
      heading: curHeading,
      startLine: curLine,
    });
    return chunks;
  }

  function buildMarkdownCodingPrompt(
    text,
    taxonomy,
    {
      style = "layered",
      density = "balanced",
      layeredMode = "same-color",
      includeSlots = null,
      isWholeNote = false,
      permitLayeringOnManual = false,
    } = {}
  ) {
    const effStyle = MD_HIGHLIGHT_STYLES.includes(String(style || "").toLowerCase())
      ? String(style).toLowerCase()
      : "layered";
    const effDensity = MD_DENSITY_PRESETS.includes(String(density || "").toLowerCase())
      ? String(density).toLowerCase()
      : "balanced";
    const effLayered = MD_LAYERED_MODES.includes(String(layeredMode || "").toLowerCase())
      ? String(layeredMode).toLowerCase()
      : "same-color";

    const includeSet = Array.isArray(includeSlots) && includeSlots.length ? new Set(includeSlots.map(String)) : null;
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS).filter(
      (s) => s && s.enabled !== false && (!includeSet || includeSet.has(String(s.num)))
    );

    const slotLines = activeSlots.map(
      (s) => `- Slot "${s.num}" (${s.name}${s.hex ? ` ${s.hex}` : ""}): ${s.label || s.name}`
    );

    const densityGuide =
      effDensity === "sparse"
        ? "SPARSE density (~15-25% of prose): Select ONLY the highest-signal claims, key concepts, or critical terms. Leave most sentences unmarked so the page stays calm and scannable — NEVER turn the passage into a wall of color."
        : effDensity === "thorough"
        ? "THOROUGH density (~50-65% of prose): Perform detailed qualitative coding of substantive clauses, arguments, evidence, methods, and caveats across the passage while still skipping filler transitions and boilerplate."
        : "BALANCED density (~30-45% of prose): Highlight the meaningful core claims, concepts, findings, methods, and tensions while keeping routine transitions unmarked so the visual hierarchy stays crisp (avoid turning the entire paragraph into a rainbow).";

    const layeredGuide =
      effStyle !== "layered"
        ? 'Set "emphasis" to "base" for all spans and leave "secondarySlot" as "".'
        : effLayered === "cross-code"
        ? [
            'LAYERED CROSS-CODE MODE: For standard coded clauses, set "emphasis": "base" and "secondarySlot": "".',
            'For the 1-3 highest-salience anchor phrases (which may be standalone OR a crisp key phrase nested inside a longer "base" quote), set "emphasis": "anchor" so it receives BOTH a highlight AND a bright colored underline.',
            'When a passage genuinely embodies TWO distinct taxonomy categories simultaneously (e.g., an empirical finding that also defines a core theoretical construct), set "emphasis": "anchor" and set "secondarySlot" to the second active slot number (different from "slot") so it gets a contrasting secondary-color underline. Only use "secondarySlot" when a dual-category overlap is genuinely substantive — otherwise leave "secondarySlot": "" for same-color emphasis.',
          ].join(" ")
        : [
            'LAYERED SAME-COLOR EMPHASIS MODE: For standard coded sentences/clauses, set "emphasis": "base" (soft highlight).',
            'For the 1-3 most pivotal thesis terms, anchor phrases, or standout findings (which may be standalone OR a short crisp phrase nested INSIDE a longer "base" quote!), set "emphasis": "anchor" so it receives BOTH a highlight AND a bright matching-color underline for 2-tier visual hierarchy. Leave "secondarySlot": "".',
          ].join(" ");

    const system = [
      "You are an expert scholarly qualitative coder applying a user's custom semantic color taxonomy to Markdown research prose.",
      "",
      "ACTIVE TAXONOMY SLOTS (use ONLY these slot numbers):",
      ...slotLines,
      "",
      "STRICT RULES:",
      "1. HARD VERBATIM REQUIREMENT: Every `quote` MUST be copied character-for-character verbatim from the provided Markdown text. Never paraphrase, never fix typos, never merge non-contiguous text with ellipses.",
      permitLayeringOnManual
        ? "2. SYNTAX BOUNDARIES (PERMIT LAYERING ON MANUAL HIGHLIGHTS): Never copy across blank lines, YAML frontmatter, fenced code blocks, inline `code`, `$math$`, `[[wikilinks]]`, `[markdown](links)`, URLs, `#` heading markers, `> [!callout]` headers, or HTML tag syntax itself. You MAY quote clean inner prose inside existing manual `<mark>`, `<span>`, or `<u>` highlights (stay wholly inside the inner text without including `<...>` tags) so semantic coding layers cleanly alongside the user's manual highlight."
        : "2. SYNTAX BOUNDARIES: Never copy across blank lines, YAML frontmatter, fenced code blocks, inline `code`, `$math$`, `[[wikilinks]]`, `[markdown](links)`, URLs, `#` heading markers, `> [!callout]` headers, or existing HTML tags (`<mark>`, `<span>`, `<u>`). Keep every quote purely inside normal prose text.",
      `3. DENSITY DISCIPLINE: ${densityGuide}`,
      `4. EMPHASIS & LAYERING: ${layeredGuide}`,
      "5. SLOT DISCIPLINE: Match each slot's exact semantic meaning. Reserve Knowledge Gaps / Further Research strictly for explicit unresolved gaps or future-study calls (never for empirical findings or methods being reported).",
      "6. RATIONALE: Include a concise `reason` (<= 14 words) explaining why this quote belongs to its slot.",
      isWholeNote
        ? "7. TAKEAWAYS: Also include up to 6 concise slot-grouped `takeaways` summarizing the note's main themes."
        : "7. FOCUS: Return ONLY the `spans` array for the selected passage.",
    ].join("\n");

    const user = [
      isWholeNote
        ? "Code the following Markdown research note verbatim using the active taxonomy:"
        : "Code the following selected Markdown passage verbatim using the active taxonomy:",
      "",
      "<<<MARKDOWN_TEXT",
      String(text || ""),
      "MARKDOWN_TEXT>>>",
    ].join("\n");

    const spanProps = {
      quote: { type: "STRING" },
      slot: { type: "STRING" },
      emphasis: { type: "STRING" },
      secondarySlot: { type: "STRING" },
      reason: { type: "STRING" },
    };

    const schema = {
      type: "OBJECT",
      properties: {
        spans: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: spanProps,
            required: ["quote", "slot", "emphasis", "reason"],
          },
        },
        ...(isWholeNote
          ? {
              takeaways: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    slot: { type: "STRING" },
                    text: { type: "STRING" },
                  },
                  required: ["slot", "text"],
                },
              },
            }
          : {}),
      },
      required: ["spans"],
    };

    const spanExample =
      effStyle !== "layered"
        ? '{"quote":"exact verbatim phrase","slot":"1","emphasis":"base","secondarySlot":"","reason":"brief rationale"}'
        : effLayered === "cross-code"
        ? '{"quote":"exact verbatim clause","slot":"1","emphasis":"base","secondarySlot":"","reason":"primary claim"},{"quote":"key dual-coded phrase","slot":"1","emphasis":"anchor","secondarySlot":"5","reason":"pivotal theoretical anchor"}'
        : '{"quote":"exact verbatim clause","slot":"1","emphasis":"base","secondarySlot":"","reason":"supporting detail"},{"quote":"most pivotal phrase","slot":"1","emphasis":"anchor","secondarySlot":"","reason":"core standout anchor (gets highlight + underline)"}';

    const jsonExample = isWholeNote
      ? `Respond ONLY with a single valid JSON object: {"spans":[${spanExample}],"takeaways":[{"slot":"1","text":"concise takeaway"}]}.`
      : `Respond ONLY with a single valid JSON object: {"spans":[${spanExample}]}.`;

    return { system, user, schema, jsonExample };
  }

  function parseMarkdownCodingResponse(rawText, taxonomy) {
    let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    else if (/^```(?:json)?\s*/i.test(s)) {
      s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    }
    const first = s.indexOf("{");
    if (first === -1) {
      throw new Error("No JSON object found in LLM response");
    }
    const last = s.lastIndexOf("}");
    let parsed = null;
    if (last >= first) {
      try {
        parsed = JSON.parse(s.slice(first, last + 1));
      } catch (_) {
        parsed = null;
      }
    }
    if (!parsed) {
      const slice = s.slice(first);
      const salvagedSpans = extractBalancedObjectsFromArray(slice, "spans");
      const salvagedHl = salvagedSpans.length ? salvagedSpans : extractBalancedObjectsFromArray(slice, "highlights");
      const salvagedTw = extractBalancedObjectsFromArray(slice, "takeaways");
      if (!salvagedHl.length) {
        throw new Error("Failed to parse Markdown coding JSON response");
      }
      parsed = { spans: salvagedHl, takeaways: salvagedTw };
    }

    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS;
    const validSlotNums = new Set(slots.filter((sl) => sl && sl.enabled !== false).map((sl) => String(sl.num)));

    const rawSpans = Array.isArray(parsed?.spans)
      ? parsed.spans
      : Array.isArray(parsed?.highlights)
      ? parsed.highlights
      : [];
    const spans = [];
    for (const item of rawSpans) {
      if (!item || typeof item !== "object") continue;
      const quote = String(item.quote || item.text || "").trim();
      const slot = String(item.slot || "").trim();
      if (!quote || quote.length < 4 || !validSlotNums.has(slot)) continue;
      const emphasis = String(item.emphasis || "base").toLowerCase() === "anchor" ? "anchor" : "base";
      const rawSec = String(item.secondarySlot || "").trim();
      const secondarySlot = rawSec && rawSec !== slot && validSlotNums.has(rawSec) ? rawSec : "";
      const reason = String(item.reason || "").trim().slice(0, 180);
      spans.push({ quote, slot, emphasis, secondarySlot, reason });
    }

    const rawTw = Array.isArray(parsed?.takeaways) ? parsed.takeaways : [];
    const takeaways = [];
    for (const tw of rawTw) {
      if (!tw || typeof tw !== "object") continue;
      const slot = String(tw.slot || "").trim();
      const txt = String(tw.text || "").trim();
      if (!txt || !validSlotNums.has(slot)) continue;
      takeaways.push({ slot, text: txt });
    }

    return { spans, takeaways };
  }

  function findQuoteInMarkdown(src, quote, protectedRanges, usedExactStarts) {
    const q = String(quote || "").trim();
    if (!q || q.length < 4) return null;

    let from = 0;
    while (from <= src.length - q.length) {
      const idx = src.indexOf(q, from);
      if (idx < 0) break;
      const end = idx + q.length;
      const key = `${idx}:${end}`;
      if (!usedExactStarts.has(key) && !/\r?\n[ \t]*\r?\n/.test(src.slice(idx, end)) && !intervalOverlapsAny(idx, end, protectedRanges)) {
        return { start: idx, end, matchedText: src.slice(idx, end) };
      }
      from = idx + 1;
    }

    const parts = q.split(/\s+/).filter(Boolean).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (parts.length >= 2) {
      const rx = new RegExp(parts.join("[ \\t]+(?:\\r?\\n[ \\t]*)?"), "g");
      let m;
      while ((m = rx.exec(src)) !== null) {
        const idx = m.index;
        const end = idx + m[0].length;
        const key = `${idx}:${end}`;
        if (!usedExactStarts.has(key) && !/\r?\n[ \t]*\r?\n/.test(m[0]) && !intervalOverlapsAny(idx, end, protectedRanges)) {
          return { start: idx, end, matchedText: m[0] };
        }
      }
    }
    return null;
  }

  function matchMarkdownSpans(text, proposedSpans, { protectedRanges = null, permitLayeringOnManual = false } = {}) {
    const src = String(text || "");
    const prot = Array.isArray(protectedRanges)
      ? protectedRanges
      : scanProtectedMarkdownRanges(src, { permitLayeringOnManual });
    const usedKeys = new Set();
    const matched = [];
    const dropped = [];

    for (const sp of Array.isArray(proposedSpans) ? proposedSpans : []) {
      const hit = findQuoteInMarkdown(src, sp.quote, prot, usedKeys);
      if (!hit) {
        dropped.push({ quote: sp.quote, slot: sp.slot, reason: "unverified-or-protected" });
        continue;
      }
      usedKeys.add(`${hit.start}:${hit.end}`);
      matched.push({
        start: hit.start,
        end: hit.end,
        text: hit.matchedText,
        slot: sp.slot,
        emphasis: sp.emphasis || "base",
        secondarySlot: sp.secondarySlot || "",
        reason: sp.reason || "",
        nestedAnchors: [],
      });
    }

    matched.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

    const accepted = [];
    for (const cand of matched) {
      const container = accepted.find((ex) => cand.start >= ex.start && cand.end <= ex.end);
      if (container) {
        if (cand.start === container.start && cand.end === container.end) {
          if (cand.emphasis === "anchor") {
            container.emphasis = "anchor";
            if (cand.secondarySlot) container.secondarySlot = cand.secondarySlot;
          }
          continue;
        }
        if (cand.emphasis === "anchor") {
          const overlapsInner = container.nestedAnchors.some((n) => cand.start < n.end && cand.end > n.start);
          if (!overlapsInner) {
            container.nestedAnchors.push(cand);
            continue;
          }
        }
        dropped.push({ quote: cand.text, slot: cand.slot, reason: "overlapping-span" });
        continue;
      }

      const partialOverlap = accepted.some((ex) => cand.start < ex.end && cand.end > ex.start);
      if (partialOverlap) {
        dropped.push({ quote: cand.text, slot: cand.slot, reason: "partial-overlap" });
        continue;
      }
      accepted.push(cand);
    }

    accepted.sort((a, b) => a.start - b.start);
    return { verified: accepted, dropped };
  }

  function scanManualStyleEnclosures(text) {
    const src = String(text || "");
    const out = [];
    const add = (re, kind) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(src)) !== null) {
        if (!/data-tnt-ai=["']1["']/i.test(m[0])) {
          out.push({ start: m.index, end: m.index + m[0].length, kind });
        }
      }
    };
    add(/<mark\b[^>]*>[\s\S]*?<\/mark>/gi, "bg");
    add(/<span\b[^>]*style=["'][^"']*background-color\s*:[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, "bg");
    add(/<span\b[^>]*style=["'](?:[^"']*[;\s])?color\s*:[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, "text");
    add(/<u\b[^>]*style=["'][^"']*text-decoration-color\s*:[^"']*["'][^>]*>[\s\S]*?<\/u>/gi, "underline");
    return out;
  }

  function applyMarkdownHighlights(
    text,
    verifiedSpans,
    taxonomy,
    {
      style = "layered",
      layeredMode = "same-color",
      includeTooltips = true,
      highlightFormat = "mark",
      backgroundAlpha = "80",
      permitLayeringOnManual = false,
    } = {}
  ) {
    const src = String(text || "");
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : DEFAULT_SLOTS;
    const slotMap = new Map(slots.map((s) => [String(s.num), s]));
    const effStyle = MD_HIGHLIGHT_STYLES.includes(String(style || "").toLowerCase())
      ? String(style).toLowerCase()
      : "layered";
    const effLayered = MD_LAYERED_MODES.includes(String(layeredMode || "").toLowerCase())
      ? String(layeredMode).toLowerCase()
      : "same-color";
    const useSpanBg = String(highlightFormat || "mark").toLowerCase() === "span";
    const alpha = /^[0-9a-f]{2}$/i.test(String(backgroundAlpha || "")) ? String(backgroundAlpha).toLowerCase() : "80";

    const buildTitleAttr = (slotObj, reason, secSlotObj) => {
      if (!includeTooltips) return "";
      const parts = [`[AI] ${slotObj?.name || "Taxonomy"}`];
      if (secSlotObj) parts[0] += ` + ${secSlotObj.name}`;
      if (reason) parts.push(reason);
      return ` title="${escapeHtmlAttr(parts.join(": "))}"`;
    };

    const wrapHighlight = (inner, slotObj, titleAttr) => {
      const hex = validHex(slotObj?.hex, "#FFD400");
      if (useSpanBg) {
        return `<span style="background-color: ${hex}${alpha}" data-tnt-ai="1"${titleAttr}>${inner}</span>`;
      }
      const cls = slotObj?.mark || `hl-slot-${slotObj?.num || "1"}`;
      return `<mark class="${escapeHtmlAttr(cls)}" data-tnt-ai="1"${titleAttr}>${inner}</mark>`;
    };

    const wrapTextColor = (inner, slotObj, titleAttr) => {
      const hex = validHex(slotObj?.hex, "#FFD400");
      return `<span style="color: ${hex}" data-tnt-ai="1"${titleAttr}>${inner}</span>`;
    };

    const wrapUnderline = (inner, hex, titleAttr) => {
      const c = validHex(hex, "#FFD400");
      return `<u style="text-decoration-color: ${c}" data-tnt-ai="1"${titleAttr}>${inner}</u>`;
    };

    const manualEnclosures = permitLayeringOnManual ? scanManualStyleEnclosures(src) : [];
    const enclosingKinds = (s, e) => {
      let bg = false;
      let txt = false;
      let ul = false;
      for (const enc of manualEnclosures) {
        if (s >= enc.start && e <= enc.end) {
          if (enc.kind === "bg") bg = true;
          else if (enc.kind === "text") txt = true;
          else if (enc.kind === "underline") ul = true;
        }
      }
      return { bg, txt, ul };
    };

    const ordered = (Array.isArray(verifiedSpans) ? verifiedSpans : [])
      .slice()
      .sort((a, b) => b.start - a.start);

    let out = src;
    let appliedCount = 0;

    for (const sp of ordered) {
      if (sp.start < 0 || sp.end > out.length || sp.end <= sp.start) continue;
      const slotObj = slotMap.get(String(sp.slot));
      if (!slotObj) continue;
      const secSlotObj =
        effStyle === "layered" && effLayered === "cross-code" && sp.secondarySlot
          ? slotMap.get(String(sp.secondarySlot)) || null
          : null;
      const enc = permitLayeringOnManual ? enclosingKinds(sp.start, sp.end) : { bg: false, txt: false, ul: false };

      let inner = out.slice(sp.start, sp.end);

      if (effStyle === "layered" && !enc.bg && Array.isArray(sp.nestedAnchors) && sp.nestedAnchors.length) {
        const nested = sp.nestedAnchors.slice().sort((a, b) => b.start - a.start);
        for (const n of nested) {
          const relStart = n.start - sp.start;
          const relEnd = n.end - sp.start;
          if (relStart < 0 || relEnd > inner.length || relEnd <= relStart) continue;
          const nSlotObj = slotMap.get(String(n.slot)) || slotObj;
          const nSecObj = effLayered === "cross-code" && n.secondarySlot ? slotMap.get(String(n.secondarySlot)) : null;
          const uHex = effLayered === "cross-code" ? (nSecObj || nSlotObj).hex : slotObj.hex;
          const nTitle = buildTitleAttr(nSlotObj, n.reason, nSecObj);
          inner =
            inner.slice(0, relStart) +
            wrapUnderline(inner.slice(relStart, relEnd), uHex, nTitle) +
            inner.slice(relEnd);
        }
      }

      const titleAttr = buildTitleAttr(slotObj, sp.reason, secSlotObj);
      let wrapped = inner;
      if (effStyle === "text") {
        wrapped = enc.txt ? wrapUnderline(inner, slotObj.hex, titleAttr) : wrapTextColor(inner, slotObj, titleAttr);
      } else if (effStyle === "underline") {
        wrapped = enc.ul ? wrapHighlight(inner, slotObj, titleAttr) : wrapUnderline(inner, slotObj.hex, titleAttr);
      } else if (effStyle === "highlight") {
        if (enc.bg) {
          wrapped = enc.ul ? wrapTextColor(inner, slotObj, titleAttr) : wrapUnderline(inner, slotObj.hex, titleAttr);
        } else {
          wrapped = wrapHighlight(inner, slotObj, titleAttr);
        }
      } else {
        // "layered"
        if (enc.bg) {
          const uHex = secSlotObj ? secSlotObj.hex : slotObj.hex;
          wrapped = enc.ul ? wrapTextColor(inner, slotObj, titleAttr) : wrapUnderline(inner, uHex, titleAttr);
        } else if (sp.emphasis === "anchor" && (!sp.nestedAnchors || !sp.nestedAnchors.length)) {
          const uHex = secSlotObj ? secSlotObj.hex : slotObj.hex;
          wrapped = enc.ul ? wrapHighlight(inner, slotObj, titleAttr) : wrapHighlight(wrapUnderline(inner, uHex, ""), slotObj, titleAttr);
        } else {
          wrapped = wrapHighlight(inner, slotObj, titleAttr);
        }
      }

      out = out.slice(0, sp.start) + wrapped + out.slice(sp.end);
      appliedCount++;
    }

    return { text: out, appliedCount, spans: verifiedSpans };
  }

  function markdownSpansToTriagePlan(text, verifiedSpans, taxonomy, { takeaways = [], dropped = [], chunksScanned = 1 } = {}) {
    const src = String(text || "");
    const lineStarts = [0];
    for (let i = 0; i < src.length; i++) {
      if (src[i] === "\n") lineStarts.push(i + 1);
    }
    const lineAt = (offset) => {
      let lo = 0;
      let hi = lineStarts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStarts[mid] <= offset) lo = mid;
        else hi = mid - 1;
      }
      return lo + 1;
    };

    const highlights = [];
    let hid = 1;
    for (const sp of Array.isArray(verifiedSpans) ? verifiedSpans : []) {
      const ln = lineAt(sp.start || 0);
      highlights.push({
        id: `m${hid++}`,
        slot: String(sp.slot),
        pageIndex: Math.max(0, ln - 1),
        pageLabel: `L${ln}`,
        line: ln,
        start: typeof sp.start === "number" ? sp.start : null,
        end: typeof sp.end === "number" ? sp.end : null,
        text: sp.text,
        reason: sp.reason || "",
        emphasis: sp.emphasis || "base",
        secondarySlot: sp.secondarySlot || "",
        rects: [],
      });
    }

    const bySlotIds = new Map();
    for (const h of highlights) {
      if (!bySlotIds.has(h.slot)) bySlotIds.set(h.slot, []);
      bySlotIds.get(h.slot).push(h.id);
    }

    const mappedTakeaways = (Array.isArray(takeaways) ? takeaways : [])
      .map((tw) => {
        const ids = bySlotIds.get(String(tw.slot)) || [];
        if (!ids.length) return null;
        return { slot: String(tw.slot), text: tw.text, highlightIds: ids.slice(0, 3) };
      })
      .filter(Boolean);

    const totalLines = Math.max(1, lineStarts.length);
    const plan = {
      highlights,
      takeaways: mappedTakeaways,
      skipped: Array.isArray(dropped) ? dropped : [],
      pagesScanned: chunksScanned || 1,
      bodyPages: Math.max(1, Math.min(totalLines, chunksScanned || 1)),
      totalPages: Math.max(1, chunksScanned || 1),
      sourceKind: "markdown",
      sourceText: src,
    };

    const verifiedCount = highlights.length;
    const droppedCount = plan.skipped.length;
    const denom = verifiedCount + droppedCount;
    const precisionPct = denom > 0 ? Math.round((verifiedCount / denom) * 1000) / 10 : 100;
    const activeSlotsUsed = new Set(highlights.map((h) => h.slot)).size;
    const warnings = [];
    if (verifiedCount === 0) {
      warnings.push({ severity: "warn", message: "No verifiable Markdown spans were matched." });
    } else if (precisionPct < 75) {
      warnings.push({ severity: "warn", message: `Low verbatim match precision (${precisionPct}%).` });
    }
    const status = warnings.length ? "warn" : "healthy";
    plan.audit = {
      ok: status === "healthy",
      status,
      verified: verifiedCount,
      skipped: droppedCount,
      precisionPct,
      bodyPages: plan.bodyPages,
      bodyCovered: verifiedCount > 0 ? plan.bodyPages : 0,
      bodyCoveragePct: verifiedCount > 0 ? 100 : 0,
      maxGap: 0,
      slotsUsed: activeSlotsUsed,
      warnings,
      summaryBadge:
        status === "healthy"
          ? `✅ Healthy · ${verifiedCount} spans · ${activeSlotsUsed} slot${activeSlotsUsed === 1 ? "" : "s"}`
          : `⚠️ ${warnings.length} check${warnings.length === 1 ? "" : "s"} · ${verifiedCount} spans`,
    };
    return plan;
  }

  async function runMarkdownTriage({
    text,
    taxonomy,
    llmConfig,
    http,
    style = "layered",
    density = "balanced",
    layeredMode = "same-color",
    includeTooltips = true,
    highlightFormat = "mark",
    backgroundAlpha = "80",
    includeSlots = null,
    isWholeNote = false,
    permitLayeringOnManual = false,
    onProgress = null,
    isCancelled = null,
    llmOverride = null,
  } = {}) {
    const src = String(text || "");
    const maxChars = isLocalLLM(llmConfig) ? 7500 : 14000;
    const chunks = isWholeNote
      ? chunkMarkdownForTriage(src, maxChars)
      : [{ startOffset: 0, endOffset: src.length, text: src, heading: "", startLine: 1 }];

    if (!chunks.length) {
      return {
        text: src,
        appliedCount: 0,
        droppedCount: 0,
        spans: [],
        plan: markdownSpansToTriagePlan(src, [], taxonomy, { chunksScanned: 0 }),
        chunksScanned: 0,
      };
    }

    const fullProt = scanProtectedMarkdownRanges(src, { permitLayeringOnManual });
    const allVerified = [];
    const allDropped = [];
    const allTakeaways = [];

    for (let i = 0; i < chunks.length; i++) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      const ch = chunks[i];
      if (typeof onProgress === "function") {
        onProgress({
          stage: "coding",
          chunkIndex: i + 1,
          totalChunks: chunks.length,
          message:
            chunks.length > 1
              ? `Coding section ${i + 1}/${chunks.length}${ch.heading ? ` (${ch.heading})` : ""}…`
              : "Coding passage…",
        });
      }

      const prompt = buildMarkdownCodingPrompt(ch.text, taxonomy, {
        style,
        density,
        layeredMode,
        includeSlots,
        isWholeNote,
        permitLayeringOnManual,
      });

      const raw =
        typeof llmOverride === "function"
          ? await llmOverride(prompt, { chunkIndex: i, totalChunks: chunks.length })
          : await callLLM(llmConfig, prompt, http, { isCancelled });

      const parsed = parseMarkdownCodingResponse(raw, taxonomy);
      const localProt = fullProt
        .filter((r) => r[1] > ch.startOffset && r[0] < ch.endOffset)
        .map((r) => [Math.max(0, r[0] - ch.startOffset), Math.min(ch.text.length, r[1] - ch.startOffset)]);

      const matched = matchMarkdownSpans(ch.text, parsed.spans, {
        protectedRanges: localProt,
        permitLayeringOnManual,
      });
      for (const sp of matched.verified) {
        allVerified.push({
          ...sp,
          start: sp.start + ch.startOffset,
          end: sp.end + ch.startOffset,
          nestedAnchors: (sp.nestedAnchors || []).map((n) => ({
            ...n,
            start: n.start + ch.startOffset,
            end: n.end + ch.startOffset,
          })),
        });
      }
      allDropped.push(...matched.dropped);
      allTakeaways.push(...parsed.takeaways);
    }

    const applied = applyMarkdownHighlights(src, allVerified, taxonomy, {
      style,
      layeredMode,
      includeTooltips,
      highlightFormat,
      backgroundAlpha,
      permitLayeringOnManual,
    });

    const plan = markdownSpansToTriagePlan(src, allVerified, taxonomy, {
      takeaways: allTakeaways,
      dropped: allDropped,
      chunksScanned: chunks.length,
    });

    return {
      text: applied.text,
      appliedCount: applied.appliedCount,
      droppedCount: allDropped.length,
      spans: allVerified,
      plan,
      audit: plan.audit,
      chunksScanned: chunks.length,
    };
  }

  // ── v1.10.0 Curated Zero-PII Discipline Methodology Packs, Milestones & Playground ──

  const BUILTIN_DISCIPLINE_PACKS = [
    {
      id: "experimental-cognitive-psychology",
      icon: "🧠",
      name: "Experimental & Cognitive Psychology",
      discipline: "Psychology & Behavioral Sciences",
      summary: "9-slot experimental coding palette + 2 pre-primed objectives for cognitive mechanisms, internal validity, power, and replication boundaries.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Core Hypothesis", label: "Primary directional predictions, preregistered aims, and central claims" },
        { num: "2", hex: "#F19837", name: "Confounds & Moderators", label: "Boundary conditions, demand characteristics, and alternative explanations" },
        { num: "3", hex: "#FF6666", name: "Nulls & Replication Risk", label: "Failed replications, underpowered cells, and reversal warnings" },
        { num: "4", hex: "#5FB236", name: "Empirical Effects", label: "Observed effect sizes, confidence intervals, manipulation checks, and outcomes" },
        { num: "5", hex: "#2EA8E5", name: "Cognitive Mechanism", label: "Latent constructs, process models, mediators, and theoretical architecture" },
        { num: "6", hex: "#9956BE", name: "Design & Stimuli", label: "Sample size, randomization, task paradigm, stimuli, and exclusion rules" },
        { num: "7", hex: "#E56EEE", name: "Ecological & Open Gaps", label: "Unresolved mechanism questions, cross-cultural transfer, and longitudinal gaps" },
        { num: "8", hex: "#7E8386", name: "Prior Paradigm Context", label: "Classic benchmark tasks, meta-analytic baselines, and historical lineage" },
        { num: "9", hex: "#FFFFFF", name: "Operational Definition", label: "Exact measurement scale, response-time cutoffs, and scoring formulas" },
      ],
      profiles: [
        {
          id: "preset_psych_mechanism",
          name: "Cognitive Mechanism & Internal Validity",
          enabled: true,
          color: "#2EA8E5",
          objective: "Evaluate how experimental manipulations isolate the target cognitive process from task artifacts and competing explanations.",
          contextBrief: "Prioritizes clear causal chain evidence: whether manipulation checks confirm construct activation, whether process-tracing or mediation distinguishes competing cognitive models, and whether stimulus controls rule out perceptual or response-bias confounds.",
          lensEntries: [
            { name: "Construct & Manipulation Fidelity", description: "How cleanly the experimental task operationalizes the target cognitive construct" },
            { name: "Process & Mediator Evidence", description: "Behavioral, computational, or physiological evidence isolating the underlying mechanism" },
            { name: "Competing Explanations", description: "Rival accounts such as speed-accuracy trade-offs, demand effects, or stimulus familiarity" },
          ],
        },
        {
          id: "preset_psych_replication",
          name: "Statistical Power & Generalizability",
          enabled: true,
          color: "#5FB236",
          objective: "Assess effect stability, sample adequacy, and boundary conditions across populations and ecological settings.",
          contextBrief: "Examines statistical precision (sample power, effect-size intervals, multiple-comparison discipline) alongside external validity constraints across participant demographics, task modalities, and naturalistic decision environments.",
          lensEntries: [
            { name: "Power & Effect Precision", description: "Sample adequacy, effect magnitude, variance, and sensitivity analyses" },
            { name: "Boundary Moderators", description: "Task parameters or individual differences where the effect attenuates or reverses" },
            { name: "Ecological Transfer", description: "Extent to which laboratory task performance generalizes to real-world settings" },
          ],
        },
      ],
    },
    {
      id: "qualitative-phenomenology-rta",
      icon: "🪶",
      name: "Qualitative Phenomenology & Reflexive Thematic Analysis",
      discipline: "Qualitative Inquiry & Interpretive Social Science",
      summary: "Interpretive 9-slot palette + 2 pre-primed objectives for lived-experience meaning-making, positionality, thick description, and negative cases.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Salient Lived Anchor", label: "Core experiential turning points and central interpretive insights" },
        { num: "2", hex: "#F19837", name: "Tensions & Reflexivity", label: "Ambivalence, researcher positionality, contradiction, and interpretive doubt" },
        { num: "3", hex: "#FF6666", name: "Rupture & Divergent Case", label: "Disconfirming accounts, negative cases, and structural breakdowns" },
        { num: "4", hex: "#5FB236", name: "Emergent Themes", label: "Developed thematic patterns, situated meanings, and cross-participant resonances" },
        { num: "5", hex: "#2EA8E5", name: "Sensitizing Concepts", label: "Phenomenological, hermeneutic, or sociocultural theoretical lenses" },
        { num: "6", hex: "#9956BE", name: "Elicitation & Analytic Craft", label: "Interview/ethnographic design, purposive sampling, coding, and bracketing" },
        { num: "7", hex: "#E56EEE", name: "Silences & Unasked Openings", label: "Unvoiced populations, temporal blind spots, and directions for deeper inquiry" },
        { num: "8", hex: "#7E8386", name: "Lifeworld & Archive Context", label: "Institutional setting, historical milieu, and situated background" },
        { num: "9", hex: "#FFFFFF", name: "Verbatim Voice Standout", label: "Vivid participant idioms, metaphors, and direct experiential expressions" },
      ],
      profiles: [
        {
          id: "preset_qual_lifeworld",
          name: "Lived Experience & Situated Meaning-Making",
          enabled: true,
          color: "#E56EEE",
          objective: "Explore how participants construct, negotiate, and narrate meaning within their concrete social and material lifeworlds.",
          contextBrief: "Focuses on rich experiential texture rather than variable reduction: how embodied routines, institutional encounters, and intersubjective norms shape participants' lived sense-making, identity work, and moments of aporia or transition.",
          lensEntries: [
            { name: "Embodied Lifeworld Texture", description: "Concrete sensory, temporal, and relational dimensions of participants' accounts" },
            { name: "Identity & Meaning Negotiation", description: "How participants interpret tensions between personal agency and social expectations" },
            { name: "Divergent & Negative Voices", description: "Accounts that complicate or resist the dominant thematic narrative" },
          ],
        },
        {
          id: "preset_qual_trustworthiness",
          name: "Methodological Integrity & Reflexive Depth",
          enabled: true,
          color: "#F19837",
          objective: "Examine analytic transparency, researcher reflexivity, and contextual transferability across qualitative interpretations.",
          contextBrief: "Evaluates qualitative rigor on constructivist terms: reflexive accounting of researcher positionality, clarity of theme development beyond topic summaries, and thick contextual grounding supporting reader transferability.",
          lensEntries: [
            { name: "Reflexivity & Bracketing", description: "Explicit reflection on how researcher standpoint and elicitation shaped data co-construction" },
            { name: "Analytic Depth vs. Topic Summary", description: "Whether themes capture shared latent meaning rather than surface interview questions" },
            { name: "Thick Contextual Grounding", description: "Sufficiency of setting and participant context to judge transferability" },
          ],
        },
      ],
    },
    {
      id: "legal-governance-policy",
      icon: "⚖️",
      name: "Legal, Governance & Policy Analysis",
      discipline: "Law, Regulation & Public Policy",
      summary: "Doctrinal & regulatory 9-slot palette + 2 pre-primed objectives for statutory rules, jurisdictional splits, enforcement, and distributional equity.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Holding & Mandate", label: "Controlling legal holding, statutory command, or primary policy directive" },
        { num: "2", hex: "#F19837", name: "Doctrinal Friction", label: "Circuit splits, constitutional tensions, ambiguity, and competing canons" },
        { num: "3", hex: "#FF6666", name: "Prohibitions & Remedies", label: "Mandatory exclusions, sanctions, injunctive relief, and liability thresholds" },
        { num: "4", hex: "#5FB236", name: "Compliance & Policy Effects", label: "Empirical regulatory outcomes, institutional behavior, and enforcement yield" },
        { num: "5", hex: "#2EA8E5", name: "Doctrinal Test & Standard", label: "Multi-prong legal tests, standards of review, and statutory definitions" },
        { num: "6", hex: "#9956BE", name: "Jurisdiction & Posture", label: "Forum, standing, procedural posture, agency mandate, and evidentiary record" },
        { num: "7", hex: "#E56EEE", name: "Regulatory Gaps & Reform", label: "Statutory loopholes, emerging technology gaps, and de lege ferenda proposals" },
        { num: "8", hex: "#7E8386", name: "Precedent & Legislative History", label: "Foundational cases, treaty lineage, committee reports, and prior rulemaking" },
        { num: "9", hex: "#FFFFFF", name: "Operative Clause", label: "Exact statutory text, treaty article, or contractual provision" },
      ],
      profiles: [
        {
          id: "preset_law_doctrine",
          name: "Doctrinal Architecture & Institutional Authority",
          enabled: true,
          color: "#FFD400",
          objective: "Analyze the controlling legal standard, allocation of institutional competence, and remedial scope across authorities.",
          contextBrief: "Maps how courts, legislatures, and administrative agencies allocate interpretive authority, define multi-factor doctrinal tests, resolve jurisdictional overlaps, and structure enforceable remedies.",
          lensEntries: [
            { name: "Controlling Standard & Elements", description: "Exact legal test, burden allocation, and threshold definitions" },
            { name: "Institutional Competence", description: "Allocation of authority among courts, agencies, states, and private actors" },
            { name: "Enforcement & Remedies", description: "Sanctions, safe harbors, private rights of action, and compliance mechanisms" },
          ],
        },
        {
          id: "preset_law_equity",
          name: "Regulatory Implementation & Distributional Impact",
          enabled: true,
          color: "#FF6666",
          objective: "Examine administrative feasibility, compliance evasion risks, and distributional consequences across affected stakeholders.",
          contextBrief: "Bridges black-letter rules with real-world governance: administrative capacity bottlenecks, strategic regulatory arbitrage, and asymmetric compliance burdens on smaller or marginalized constituencies.",
          lensEntries: [
            { name: "Administrative Feasibility", description: "Agency monitoring capacity, evidentiary burdens, and implementation costs" },
            { name: "Arbitrage & Loophole Risk", description: "Where statutory drafting leaves room for formal compliance that defeats substantive intent" },
            { name: "Distributional & Civic Equity", description: "Differential effects across stakeholders, market entrants, and vulnerable groups" },
          ],
        },
      ],
    },
    {
      id: "cs-ai-hci",
      icon: "💻",
      name: "Computer Science, AI & Human-Computer Interaction (HCI)",
      discipline: "Computing, Machine Learning & Interactive Systems",
      summary: "Systems & HCI 9-slot palette + 2 pre-primed objectives for architectural novelty, ablation rigor, compute trade-offs, and human-AI calibration.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Core Contribution", label: "Primary algorithmic, architectural, or interaction design breakthrough" },
        { num: "2", hex: "#F19837", name: "Failure Modes & Risks", label: "Hallucinations, adversarial fragility, overreliance, and socio-technical trade-offs" },
        { num: "3", hex: "#FF6666", name: "Hard Bounds & Safety", label: "Complexity lower bounds, threat models, privacy invariants, and critical constraints" },
        { num: "4", hex: "#5FB236", name: "Benchmarks & User Outcomes", label: "Quantitative metrics, ablation deltas, latency/throughput, and user study findings" },
        { num: "5", hex: "#2EA8E5", name: "Architecture & Formalism", label: "Model components, objective functions, data structures, and interaction abstractions" },
        { num: "6", hex: "#9956BE", name: "Evaluation & Baselines", label: "Datasets, baseline configurations, hyperparameters, and user-study protocols" },
        { num: "7", hex: "#E56EEE", name: "Scaling & Open Bottlenecks", label: "Out-of-distribution limits, deployment bottlenecks, and open research problems" },
        { num: "8", hex: "#7E8386", name: "Prior Systems & Baselines", label: "Comparative systems, prior SOTA benchmarks, and design lineage" },
        { num: "9", hex: "#FFFFFF", name: "Reproducibility Spec", label: "Exact loss terms, hardware budget, prompt/interface specs, and open-source artifacts" },
      ],
      profiles: [
        {
          id: "preset_cs_architecture",
          name: "Algorithmic Novelty & Ablation Rigor",
          enabled: true,
          color: "#2EA8E5",
          objective: "Separate genuine architectural or algorithmic gains from compute scaling, data leakage, or weak baseline tuning.",
          contextBrief: "Scrutinizes technical attribution: which specific component drives the ablation delta, whether baselines received matched tuning and compute budgets, and how memory, latency, and tail-case behavior scale under realistic workloads.",
          lensEntries: [
            { name: "Component Attribution (Ablations)", description: "Evidence isolating which module or design choice produces the observed gain" },
            { name: "Baseline Parity & Leakage Guards", description: "Fairness of baseline tuning, dataset contamination checks, and variance reporting" },
            { name: "Systems Efficiency & Scaling", description: "Compute, memory, latency, and cost trade-offs as input size or traffic grows" },
          ],
        },
        {
          id: "preset_cs_hci",
          name: "Human-Centered Interaction, Agency & Robustness",
          enabled: true,
          color: "#9956BE",
          objective: "Evaluate how interactive systems shape user mental models, error recovery, calibrated trust, and real-world workflow fit.",
          contextBrief: "Examines human-in-the-loop dynamics: how interface affordances communicate uncertainty, preserve user agency and inspectability, mitigate automation bias, and hold up outside short laboratory sessions.",
          lensEntries: [
            { name: "Mental Models & Inspectability", description: "How clearly users can inspect provenance, system state, and failure boundaries" },
            { name: "Calibrated Reliance & Recovery", description: "Support for detecting system errors and recovering gracefully without workflow lock-in" },
            { name: "Longitudinal Workflow Ecological Fit", description: "Evidence beyond novelty effects in realistic domain tasks" },
          ],
        },
      ],
    },
    {
      id: "biomedical-clinical-evidence",
      icon: "🩺",
      name: "Biomedical & Clinical Evidence Synthesis",
      discipline: "Medicine, Public Health & Translational Science",
      summary: "PICO & GRADE-aligned 9-slot palette + 2 pre-primed objectives for primary clinical endpoints, mechanistic biomarkers, risk of bias, and safety.",
      slots: [
        { num: "1", hex: "#FFD400", name: "Clinical Takeaway", label: "Practice-changing conclusion, guideline implication, or primary trial verdict" },
        { num: "2", hex: "#F19837", name: "Adverse Events & Bias", label: "Toxicity signals, attrition, unblinding, confounding, and risk-of-bias flags" },
        { num: "3", hex: "#FF6666", name: "Contraindications & Safety", label: "Severe adverse events, stopping rules, black-box warnings, and exclusion hazards" },
        { num: "4", hex: "#5FB236", name: "Clinical Endpoints", label: "Primary/secondary efficacy outcomes, hazard/odds ratios, CIs, and NNT/NNH" },
        { num: "5", hex: "#2EA8E5", name: "Mechanism & Biomarkers", label: "Pathophysiology, molecular target engagement, pharmacokinetics, and surrogates" },
        { num: "6", hex: "#9956BE", name: "PICO & Trial Design", label: "Cohort inclusion criteria, randomization, dosing regimen, comparator, and follow-up" },
        { num: "7", hex: "#E56EEE", name: "Translational & Follow-Up Gaps", label: "Long-term durability unknowns, underrepresented cohorts, and next-phase trial needs" },
        { num: "8", hex: "#7E8386", name: "Prior Trials & Standard of Care", label: "Historical standard-of-care benchmarks, prior phase results, and systematic reviews" },
        { num: "9", hex: "#FFFFFF", name: "Protocol & Dosing Threshold", label: "Exact assay cutoff, dosing schedule, staging criteria, or diagnostic threshold" },
      ],
      profiles: [
        {
          id: "preset_biomed_pico",
          name: "PICO Efficacy & Clinical Magnitude",
          enabled: true,
          color: "#5FB236",
          objective: "Evaluate clinical versus statistical significance across PICO elements, comparator fidelity, and prespecified subgroups.",
          contextBrief: "Distinguishes surrogate shifts from patient-centered clinical benefit: whether comparator arms reflect current standard of care, whether absolute risk reductions and confidence intervals cross minimal clinically important differences, and whether subgroup claims are prespecified.",
          lensEntries: [
            { name: "Cohort & Comparator Fidelity", description: "Representativeness of enrolled patients and appropriateness of the control arm" },
            { name: "Clinical Effect Magnitude", description: "Absolute risk difference, confidence interval precision, and patient-relevant endpoints" },
            { name: "Subgroup & Biomarker Stratification", description: "Credibility of responder heterogeneity and target-engagement biomarkers" },
          ],
        },
        {
          id: "preset_biomed_safety",
          name: "Risk of Bias, Safety & Translational Readiness",
          enabled: true,
          color: "#F19837",
          objective: "Assess internal risk of bias (randomization, attrition, selective reporting), adverse-event profile, and real-world care feasibility.",
          contextBrief: "Applies structured critical appraisal: completeness of follow-up, intention-to-treat vs. per-protocol divergence, grade 3+ or delayed adverse events, and practical monitoring requirements in routine clinical settings.",
          lensEntries: [
            { name: "Internal Risk of Bias", description: "Allocation concealment, blinding integrity, missing-data handling, and outcome switching" },
            { name: "Safety & Tolerability Profile", description: "Adverse-event incidence, treatment discontinuation, and dose-limiting toxicities" },
            { name: "Clinical Implementation Feasibility", description: "Diagnostic prerequisites, monitoring burden, and generalizability to routine care" },
          ],
        },
      ],
    },
  ];

  function getBuiltinDisciplinePacks() {
    return BUILTIN_DISCIPLINE_PACKS.map((p) => {
      const slots = p.slots.map((s) => ({
        num: String(s.num),
        id: `slot-${s.num}`,
        enabled: true,
        hex: validHex(s.hex, "#FFD400"),
        name: s.name,
        label: s.label,
        emoji: "●",
      }));
      const profiles = normalizeResearchProfiles(JSON.parse(JSON.stringify(p.profiles)));
      return {
        id: p.id,
        icon: p.icon,
        name: p.name,
        title: p.name,
        discipline: p.discipline,
        summary: p.summary,
        slots,
        taxonomy: {
          source: "preset",
          slots,
        },
        profiles,
        objectives: profiles,
      };
    });
  }

  function getDisciplinePackById(packId) {
    const id = String(packId || "").trim().toLowerCase();
    return getBuiltinDisciplinePacks().find((p) => p.id === id) || null;
  }

  function buildDisciplinePackMarkdown(packId) {
    const pack = typeof packId === "object" && packId ? packId : getDisciplinePackById(packId);
    if (!pack) return "";
    return formatMethodologyPackMD({
      title: `${pack.name} — Methodology Pack`,
      taxonomy: pack.taxonomy,
      profiles: pack.profiles,
      pluginVersion: "1.11.0",
    });
  }

  const MILESTONE_THRESHOLDS = [10, 50, 100, 250, 500];

  const MILESTONE_APHORISMS = {
    10: [
      "10 papers triaged. A pattern is no longer an anecdote, though Reviewer 2 still has follow-up questions.",
      "10 papers triaged. Your margin notes have officially outgrown the back of an envelope.",
    ],
    50: [
      "50 papers triaged. Popper still wants to know what would falsify it.",
      "50 papers triaged. Kuhn would call this normal science; your literature matrix calls it progress.",
    ],
    100: [
      "100 papers triaged. Lakatos would admire the protective belt around your research programme.",
      "100 papers triaged. At this altitude, even the footnotes start citing one another.",
    ],
    250: [
      "250 papers triaged. Borges envisioned an infinite library; you are indexing yours with page numbers.",
    ],
    500: [
      "500 papers triaged. Your synthesis corpus now qualifies as its own epistemic archive.",
    ],
    swanson: [
      "First Swanson A-B-C bridge discovered: two non-citing literatures just connected across an unshared concept.",
      "Swanson A-B-C bridge mapped: Don Swanson linked dietary fish oil and Raynaud syndrome this way in 1986.",
    ],
  };

  function resolveTriageMilestone(prevTotal, nextTotal, alreadyShown = [], rotationSeed = 0) {
    const prev = Math.max(0, Math.floor(Number(prevTotal) || 0));
    const next = Math.max(0, Math.floor(Number(nextTotal) || 0));
    if (next <= prev) return null;
    const seen = new Set((Array.isArray(alreadyShown) ? alreadyShown : []).map((x) => Number(x)));
    let hit = null;
    for (const m of MILESTONE_THRESHOLDS) {
      if (prev < m && next >= m && !seen.has(m)) {
        hit = m;
      }
    }
    if (!hit) return null;
    const pool = MILESTONE_APHORISMS[hit] || MILESTONE_APHORISMS[50];
    const idx = Math.abs(Math.floor(Number(rotationSeed) || 0)) % pool.length;
    return {
      milestone: hit,
      totalTriaged: next,
      aphorism: pool[idx],
    };
  }

  function buildPlaygroundSampleMarkdown({ taxonomy = null, dateISO = "" } = {}) {
    const tax = taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length ? taxonomy : resolveTaxonomy();
    const slotHex = (num, fb) => {
      const found = tax.slots.find((s) => String(s.num) === String(num));
      return validHex(found && found.hex, fb);
    };
    const h4 = slotHex("4", "#5FB236").toLowerCase();
    const h5 = slotHex("5", "#2EA8E5").toLowerCase();
    const h2 = slotHex("2", "#F19837").toLowerCase();
    const h7 = slotHex("7", "#E56EEE").toLowerCase();
    const iso = dateISO || new Date().toISOString().slice(0, 10);

    return [
      "---",
      'title: "60-Second Live Playground — Urban Microclimate Sensors & Civic Adaptation"',
      'citekey: "sandbox2026microclimate"',
      "year: 2026",
      `created: "${iso}"`,
      "tags:",
      "  - taxonomy-playground",
      "  - cc-by-sandbox",
      "---",
      "",
      "# 🧪 60-Second Researcher Suite Playground (CC-BY 4.0 Sandbox)",
      "",
      "> [!tip]+ Try Every Feature Right Here in 60 Seconds (Zero Downloads Required)",
      "> 1. **10s — Manual Palette (`Alt+1..9`):** Highlight any sentence in **Paragraph 1** below to pop up the floating 9-color semantic palette (or press `Alt+6` for Methods, `Alt+4` for Findings, `Alt+7` for Gaps).",
      "> 2. **25s — AI Semantic Zing (`✨ Zing`):** Select **Paragraph 2** (60+ characters) and click **`✨ Zing`** below your selection (uses local Ollama or your BYOK key).",
      "> 3. **40s — Summary Card & Offline Visual Book (Works Offline Right Now!):** Paragraph 3 is already pre-coded below. Run **`Taxonomy Note-Taker: Insert/update taxonomy summary card`** or **`Taxonomy PDF Triage: Build offline Excalidraw visual book from current note`** (or open **Taxonomy Constellation**) to generate a full visual synthesis immediately with **zero API key**!",
      "> 4. **55s — Collector Easter Egg (*Epoché!*):** Press **`Alt+Shift+E`** (or rapid-click the **`✨`** sparkle icon 5×) to unlock the 4 museum-grade **Atelier Visual Book Themes** (*1890s Cyanotype*, *Illuminated Parchment*, *Swiss Bauhaus*, and *Obsidian Synthwave*).",
      "",
      "## 1. Methods & Deployment Scope *(Select a sentence here to test `Alt+1..9`)*",
      "",
      "Across fourteen consecutive months, eighteen solar-powered microclimate sensor nodes were co-deployed with public branch libraries and neighborhood cooling coalitions across three dense transit corridors (N = 18 stations, 5-minute sampling intervals) [p. 14]. Calibration audits paired low-cost aspirated thermistors against reference meteorological stations while resident stewards logged canopy shade, pavement albedo, and evening plaza occupancy in shared field ledgers [p. 15].",
      "",
      "## 2. Empirical Cooling & Governance Dynamics *(Select this paragraph to test `✨ Zing`)*",
      "",
      " Block-level street-tree corridors combined with permeable courtyard surfacing reduced nocturnal ambient temperatures by a mean of 2.4 °C compared with adjacent unshaded arterial blocks during four July heat-advisory waves (95% CI: 1.9–2.8 °C) [p. 19]. Crucially, sensor stations co-maintained by library youth fellows and tenant associations achieved 96.4% continuous data uptime, outperforming contractor-only municipal kiosks by twenty-two percentage points while directly informing hyperlocal misting-station hours [p. 21].",
      "",
      "## 3. Pre-Coded Synthesis Paragraph *(Ready right now for Summary Card, Offline Visual Book & Constellation!)*",
      "",
      `<span style="background-color: ${h5}40" title="Framework & Concepts">Civic microclimate commons treat environmental sensing not merely as passive telemetry, but as accountable public infrastructure linking neighborhood observation to municipal adaptation budgets</span> [p. 22]. <span style="background-color: ${h4}40" title="Empirical Findings">Neighborhoods that paired open telemetry dashboards with quarterly cooling-charter hearings secured three times as many shade-corridor retrofits within a single budget cycle</span> [p. 23]. <span style="background-color: ${h2}40" title="Tensions & Limits">However, short-term grant horizons and fragmented liability rules around sidewalk hardware repeatedly delayed sensor mounting on privately owned commercial facades</span> [p. 24]. <span style="background-color: ${h7}40" title="Knowledge Gaps">Future longitudinal studies should examine whether participatory thermal mapping sustains municipal maintenance funding across multi-year administrative transitions</span> [p. 26].`,
      "",
    ].join("\n");
  }

  function buildPlaygroundSampleZoteroHTML({ taxonomy = null } = {}) {
    const tax = taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length ? taxonomy : resolveTaxonomy();
    const slotHex = (num, fb) => {
      const found = tax.slots.find((s) => String(s.num) === String(num));
      return validHex(found && found.hex, fb);
    };
    const h4 = slotHex("4", "#5FB236").toLowerCase();
    const h5 = slotHex("5", "#2EA8E5").toLowerCase();
    const h2 = slotHex("2", "#F19837").toLowerCase();
    const h7 = slotHex("7", "#E56EEE").toLowerCase();

    return [
      "<h1>🧪 60-Second Researcher Suite Playground (CC-BY 4.0 Sandbox)</h1>",
      "<blockquote>",
      "<p><strong>Try Every Feature Right Here in 60 Seconds (Zero Downloads Required):</strong></p>",
      "<ol>",
      "<li><p><strong>10s — Manual Palette (Alt+1..9):</strong> Select any sentence in <em>Section 1</em> below to pop up the floating 9-color palette (or press <code>Alt+6</code> for Methods, <code>Alt+4</code> for Findings, <code>Alt+7</code> for Gaps).</p></li>",
      "<li><p><strong>25s — AI Semantic Zing (✨ Zing):</strong> Select <em>Section 2</em> (60+ chars) to surface the frosted-glass <strong>✨ Zing</strong> strip below your selection (when Taxonomy PDF Triage is installed).</p></li>",
      "<li><p><strong>40s — Summary Card:</strong> Click the <strong>📊 Card</strong> button on the floating palette to compile Section 3's pre-coded highlights into a structured summary block immediately!</p></li>",
      "<li><p><strong>55s — Atelier Easter Egg (Epoché!):</strong> Press <strong>Alt+Shift+E</strong> (or rapid-click the <strong>✨</strong> sparkle icon 5×) to shimmer-unlock the 4 museum-grade <strong>Atelier Visual Book Themes</strong>.</p></li>",
      "</ol>",
      "</blockquote>",
      "<h2>1. Methods &amp; Deployment Scope (Select text here to test Alt+1..9)</h2>",
      "<p>Across fourteen consecutive months, eighteen solar-powered microclimate sensor nodes were co-deployed with public branch libraries and neighborhood cooling coalitions across three dense transit corridors (N = 18 stations, 5-minute sampling intervals) [p. 14]. Calibration audits paired low-cost aspirated thermistors against reference meteorological stations while resident stewards logged canopy shade, pavement albedo, and evening plaza occupancy in shared field ledgers [p. 15].</p>",
      "<h2>2. Empirical Cooling &amp; Governance Dynamics (Select this paragraph to test ✨ Zing)</h2>",
      "<p>Block-level street-tree corridors combined with permeable courtyard surfacing reduced nocturnal ambient temperatures by a mean of 2.4 °C compared with adjacent unshaded arterial blocks during four July heat-advisory waves (95% CI: 1.9–2.8 °C) [p. 19]. Crucially, sensor stations co-maintained by library youth fellows and tenant associations achieved 96.4% continuous data uptime, outperforming contractor-only municipal kiosks by twenty-two percentage points [p. 21].</p>",
      "<h2>3. Pre-Coded Synthesis Paragraph (Ready for 📊 Summary Card!)</h2>",
      `<p><span style="background-color: ${h5}80">Civic microclimate commons treat environmental sensing not merely as passive telemetry, but as accountable public infrastructure linking neighborhood observation to municipal adaptation budgets</span> [p. 22]. <span style="background-color: ${h4}80">Neighborhoods that paired open telemetry dashboards with quarterly cooling-charter hearings secured three times as many shade-corridor retrofits within a single budget cycle</span> [p. 23]. <span style="background-color: ${h2}80">However, short-term grant horizons and fragmented liability rules around sidewalk hardware repeatedly delayed sensor mounting on privately owned commercial facades</span> [p. 24]. <span style="background-color: ${h7}80">Future longitudinal studies should examine whether participatory thermal mapping sustains municipal maintenance funding across multi-year administrative transitions</span> [p. 26].</p>`,
    ].join("");
  }

  // ── Wave 4A Output #5: Standalone Interactive Advisor / Committee HTML Brief ──

  function stripFlowerGlyph(str) {
    return String(str || "").replace(/\uD83C\uDF38/g, "●");
  }

  function safeBriefHref(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    if (/^zotero:\/\//i.test(u) || /^#[A-Za-z0-9_-]+$/.test(u)) return u;
    return "";
  }

  function sanitizeInlineSvg(raw) {
    const s = String(raw || "")
      .replace(/<\?xml[\s\S]*?\?>/gi, "")
      .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
      .replace(/<script\b[\s\S]*?<\/script>/gi, "")
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\b(?:href|xlink:href)\s*=\s*(?:"(?:https?:|javascript:)[^"]*"|'(?:https?:|javascript:)[^']*')/gi, "")
      .trim();
    if (!s.includes("<svg") || !s.includes("</svg>")) return "";
    return stripFlowerGlyph(s);
  }

  function formatBriefDotHTML(hex) {
    const clean = validHex(hex, "#888888");
    const cls = isNearWhiteHex(clean) ? "tpt-dot tpt-dot-light" : "tpt-dot";
    return `<span class="${cls}" style="color:${clean};" aria-hidden="true">●</span>`;
  }

  function renderCompactTaxonomySvg({
    title = "Taxonomy Evidence Profile",
    subtitle = "",
    slots = [],
    counts = {},
    total = 0,
    activeProfiles = [],
    theme = "dark",
  } = {}) {
    const isLight = String(theme || "dark").toLowerCase() === "light";
    const bg = isLight ? "#FFFFFF" : "#0B0E14";
    const cardBg = isLight ? "#F8FAFC" : "#10141C";
    const border = isLight ? "#CBD5E1" : "#1E2636";
    const titleCol = isLight ? "#0F172A" : "#EEF2F7";
    const textCol = isLight ? "#334155" : "#C2C7D0";
    const mutedCol = isLight ? "#64748B" : "#8B95A5";
    const trackCol = isLight ? "#E2E8F0" : "#182030";
    const fontStack = "ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

    const activeSlots = (Array.isArray(slots) && slots.length ? slots : DEFAULT_SLOTS)
      .filter((s) => s && (Number(counts[String(s.num)] || 0) > 0 || s.enabled !== false))
      .slice(0, 9);
    const maxCnt = Math.max(1, ...activeSlots.map((s) => Number(counts[String(s.num)] || 0)));
    const denom = Math.max(1, Number(total) || activeSlots.reduce((acc, s) => acc + Number(counts[String(s.num)] || 0), 0));
    const profs = Array.isArray(activeProfiles) ? activeProfiles.filter(Boolean).slice(0, 4) : [];

    const W = 880;
    const rowH = 34;
    const topY = 92;
    const barsEndY = topY + Math.max(1, activeSlots.length) * rowH + 14;
    const profBlockH = profs.length ? 48 : 0;
    const H = barsEndY + profBlockH + 34;

    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeHtml(stripFlowerGlyph(title))}">`,
      `<rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="${bg}" stroke="${border}" stroke-width="1.5"/>`,
      `<text x="28" y="38" font-family="${fontStack}" font-size="18" font-weight="700" fill="${titleCol}">${escapeHtml(stripFlowerGlyph(title))}</text>`,
      `<text x="28" y="60" font-family="${fontStack}" font-size="12" fill="${mutedCol}">${escapeHtml(stripFlowerGlyph(subtitle || `${denom} verified passage(s) across ${activeSlots.length} taxonomy slots`))}</text>`,
      `<line x1="28" y1="74" x2="${W - 28}" y2="74" stroke="${border}" stroke-width="1"/>`,
    ];

    const labelX = 48;
    const barX = 270;
    const barW = 470;
    for (let i = 0; i < activeSlots.length; i++) {
      const s = activeSlots[i];
      const num = String(s.num);
      const cnt = Number(counts[num] || 0);
      const pct = denom > 0 ? Math.round((1000 * cnt) / denom) / 10 : 0;
      const hex = validHex(s.hex, "#38BDF8");
      const y = topY + i * rowH;
      const fillW = cnt > 0 ? Math.max(8, Math.round((cnt / maxCnt) * barW)) : 0;
      const dotStroke = isNearWhiteHex(hex) ? ` stroke="#64748B" stroke-width="1"` : "";
      const sName = stripFlowerGlyph(s.name || `Slot ${num}`).slice(0, 26);

      parts.push(
        `<circle cx="34" cy="${y + 11}" r="6" fill="${hex}"${dotStroke}/>`,
        `<text x="${labelX}" y="${y + 15}" font-family="${fontStack}" font-size="12.5" font-weight="600" fill="${textCol}">${escapeHtml(sName)}</text>`,
        `<rect x="${barX}" y="${y + 3}" width="${barW}" height="16" rx="8" fill="${trackCol}"/>`,
        fillW > 0
          ? `<rect x="${barX}" y="${y + 3}" width="${fillW}" height="16" rx="8" fill="${hex}" fill-opacity="0.88"${dotStroke}/>`
          : "",
        `<text x="${W - 28}" y="${y + 15}" font-family="${fontStack}" font-size="12" font-weight="600" fill="${titleCol}" text-anchor="end">${cnt} (${pct}%)</text>`
      );
    }

    if (profs.length) {
      const py = barsEndY + 8;
      parts.push(`<rect x="28" y="${py}" width="${W - 56}" height="34" rx="8" fill="${cardBg}" stroke="${border}" stroke-width="1"/>`);
      let px = 42;
      parts.push(`<text x="${px}" y="${py + 21}" font-family="${fontStack}" font-size="11.5" font-weight="700" fill="${mutedCol}">OBJECTIVES:</text>`);
      px += 86;
      for (const p of profs) {
        const pHex = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
        const rawPName = stripFlowerGlyph(p.name || "Objective").trim();
        const pName = rawPName.length > 36 ? rawPName.slice(0, 35).trimEnd() + "…" : rawPName;
        const chipW = Math.min(260, Math.max(92, pName.length * 6.5 + 26));
        if (px + chipW > W - 36) break;
        parts.push(
          `<circle cx="${px + 6}" cy="${py + 17}" r="4.5" fill="${pHex}"/>`,
          `<text x="${px + 16}" y="${py + 21}" font-family="${fontStack}" font-size="11.5" font-weight="600" fill="${textCol}">${escapeHtml(pName)}</text>`
        );
        px += chipW + 10;
      }
    }

    parts.push(
      `<text x="28" y="${H - 12}" font-family="${fontStack}" font-size="11" fill="${mutedCol}">Taxonomy PDF Triage · Pure-Vector Offline Synthesis Map</text>`,
      `</svg>`
    );
    return parts.filter(Boolean).join("\n");
  }

  function renderSparkbarHTML(bySlot, slots) {
    const list = Array.isArray(slots) && slots.length ? slots : DEFAULT_SLOTS;
    const segs = [];
    let total = 0;
    for (const s of list) {
      const cnt = Number((bySlot && bySlot[String(s.num)]) || 0);
      if (cnt > 0) {
        total += cnt;
        segs.push({ slot: s, cnt });
      }
    }
    if (!total) return `<span class="tpt-muted-sm">—</span>`;
    const bars = segs
      .map(({ slot, cnt }) => {
        const w = Math.max(3, Math.round((1000 * cnt) / total) / 10);
        const hex = validHex(slot.hex, "#38BDF8");
        const title = `${stripFlowerGlyph(slot.name || `Slot ${slot.num}`)}: ${cnt}`;
        return `<span class="tpt-spark-seg" style="width:${w}%;background:${hex};" title="${escapeHtml(title)}"></span>`;
      })
      .join("");
    return `<div class="tpt-spark" aria-label="Taxonomy slot distribution">${bars}</div>`;
  }

  function renderAdvisorBriefHTML(data = {}, opts = {}) {
    const src = data && typeof data === "object" ? data : {};
    const options = opts && typeof opts === "object" ? opts : {};
    const isBatch =
      options.mode === "batch" ||
      (options.mode !== "single" && Array.isArray(src.items));
    const taxonomy = options.taxonomy || src.taxonomy || resolveTaxonomy();
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length
      ? taxonomy.slots
      : DEFAULT_SLOTS
    ).map((s) => ({
      ...s,
      num: String(s.num),
      hex: validHex(s.hex, "#38BDF8"),
      name: stripFlowerGlyph(s.name || `Slot ${s.num}`),
      label: stripFlowerGlyph(s.label || ""),
      emoji: "●",
    }));
    const slotByNum = new Map(activeSlots.map((s) => [s.num, s]));
    const activeProfiles = normalizeResearchProfiles(options.activeProfiles || src.activeProfiles || []);
    const dateISO = String(options.dateISO || src.dateISO || new Date().toISOString().slice(0, 10));
    const provider = String(options.provider || src.provider || "").trim();
    const model = String(options.model || src.model || "").trim();
    const includeColorKey = options.includeColorKey !== false;
    const includeObjectiveBriefs = options.includeObjectiveBriefs !== false;

    const normalizeSingleItem = (rawItem, idx) => {
      const it = rawItem && typeof rawItem === "object" ? rawItem : {};
      const plan = it.plan && typeof it.plan === "object" ? it.plan : {};
      const synthesis = it.synthesis && typeof it.synthesis === "object" ? it.synthesis : {};
      const highlights = Array.isArray(plan.highlights)
        ? plan.highlights
        : Array.isArray(it.highlights)
        ? it.highlights
        : [];
      const takeaways = Array.isArray(plan.takeaways)
        ? plan.takeaways
        : Array.isArray(it.takeaways)
        ? it.takeaways
        : [];
      const byId = new Map(highlights.map((h) => [String(h.id), h]));
      const bySlot = {};
      const rawBySlot =
        (it.bySlot && Object.keys(it.bySlot).length && it.bySlot) ||
        (it.slotCounts && Object.keys(it.slotCounts).length && it.slotCounts) ||
        (it.audit && it.audit.bySlot && Object.keys(it.audit.bySlot).length && it.audit.bySlot) ||
        (plan.stats && plan.stats.bySlot && Object.keys(plan.stats.bySlot).length && plan.stats.bySlot) ||
        null;
      if (rawBySlot) {
        for (const [k, v] of Object.entries(rawBySlot)) {
          if (Number(v) > 0) bySlot[String(k)] = Number(v);
        }
      } else {
        for (const h of highlights) {
          if (h && h.slot != null) {
            const k = String(h.slot);
            bySlot[k] = (bySlot[k] || 0) + 1;
          }
        }
      }
      const audit =
        it.audit ||
        plan.audit ||
        (highlights.length
          ? auditTriagePlan(plan, { taxonomy, synthesis, activeProfiles })
          : null);
      const tier =
        it.tier ||
        (it.status !== "error" && it.status !== "skipped"
          ? computeReadingTier(plan, { synthesis, activeProfiles, audit, taxonomy })
          : null);
      const connList =
        (Array.isArray(synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
          ? synthesis.projectConnectionsList
          : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
          ? plan.projectConnectionsList
          : synthesis.projectConnections
          ? [synthesis.projectConnections]
          : plan.projectConnections
          ? [plan.projectConnections]
          : []);
      const linkForFn = typeof it.linkFor === "function" ? it.linkFor : typeof options.linkFor === "function" ? options.linkFor : null;
      const resolveLink = (h) => {
        if (!h) return "";
        if (h.zoteroUri) return safeBriefHref(h.zoteroUri);
        if (h.linkUrl) return safeBriefHref(h.linkUrl);
        if (linkForFn) {
          try {
            return safeBriefHref(linkForFn(h));
          } catch (_) {}
        }
        return "";
      };

      const verifiedCount = Number(
        it.verified != null ? it.verified : highlights.length || (plan.stats && plan.stats.verified) || 0
      );
      const skippedCount = Number(
        it.skipped != null ? it.skipped : (plan.skipped && plan.skipped.length) || (plan.stats && plan.stats.skipped) || 0
      );

      return {
        paperIndex: idx,
        paperAnchor: `paper-${idx + 1}`,
        title: stripFlowerGlyph(it.title || "Untitled Document"),
        subtitle: stripFlowerGlyph(it.subtitle || ""),
        citekey: deriveCitekeyFromItem(it),
        year: deriveYearFromItem(it),
        citation: stripFlowerGlyph(it.citation || ""),
        status: it.status || "done",
        error: stripFlowerGlyph(it.error || ""),
        pagesScanned: Number(it.pagesScanned || plan.pagesScanned || 0),
        verified: verifiedCount,
        skipped: skippedCount,
        thesis: stripFlowerGlyph(it.thesis || synthesis.thesis || ""),
        highlights,
        takeaways,
        byId,
        bySlot,
        audit,
        tier,
        connList,
        visualBookSvg: sanitizeInlineSvg(it.visualBookSvg || ""),
        resolveLink,
        rawPlan: plan,
        rawSynthesis: synthesis,
      };
    };

    const items = isBatch
      ? (Array.isArray(src.items) ? src.items : []).map((it, idx) => normalizeSingleItem(it, idx))
      : [normalizeSingleItem(src, 0)];

    const doneItems = items.filter((it) => it.status !== "error" && it.status !== "skipped");

    const briefTitle = stripFlowerGlyph(
      options.title ||
        (isBatch
          ? `Advisor Research Brief — ${src.scopeName || src.title || "Batch Triage"}`
          : `Advisor Research Brief — ${items[0] ? items[0].title : "Document"}`)
    );
    const briefSubtitle = stripFlowerGlyph(
      options.subtitle ||
        (isBatch
          ? `${doneItems.length}/${items.length} source${items.length === 1 ? "" : "s"} triaged · ${dateISO}${model ? ` · ${provider ? `${provider} / ` : ""}${model}` : ""}`
          : [
              items[0] && items[0].citation ? items[0].citation : items[0] && items[0].citekey ? `@${items[0].citekey}${items[0].year ? ` (${items[0].year})` : ""}` : "",
              dateISO,
              model ? `${provider ? `${provider} / ` : ""}${model}` : "",
            ]
              .filter(Boolean)
              .join(" · "))
    );

    const aggSlotCounts = {};
    let totalHighlights = 0;
    for (const it of doneItems) {
      if (it.highlights.length) {
        for (const h of it.highlights) {
          const sk = String(h.slot);
          aggSlotCounts[sk] = (aggSlotCounts[sk] || 0) + 1;
          totalHighlights++;
        }
      } else {
        for (const [sk, cnt] of Object.entries(it.bySlot || {})) {
          const n = Number(cnt || 0);
          if (n > 0) {
            aggSlotCounts[sk] = (aggSlotCounts[sk] || 0) + n;
            totalHighlights += n;
          }
        }
      }
    }

    let primarySvg = sanitizeInlineSvg(options.visualBookSvg || src.visualBookSvg || "");
    if (!primarySvg && !isBatch && items[0] && items[0].highlights.length && options.visualBookCore) {
      try {
        const vb = options.visualBookCore;
        if (typeof vb.buildVisualBookFromPlan === "function" && typeof vb.renderVisualBoardSVG === "function") {
          const p0 = items[0];
          const vbInput = vb.buildVisualBookFromPlan({
            plan: p0.rawPlan,
            taxonomy,
            title: p0.title,
            subtitle: p0.subtitle,
            citekey: p0.citekey,
            citation: p0.citation,
            thesis: p0.thesis,
            modelLabel: model ? `${provider ? `${provider} (` : ""}${model}${provider ? ")" : ""}` : "",
            dateISO,
            diagram: p0.rawSynthesis && p0.rawSynthesis.diagram ? p0.rawSynthesis.diagram : null,
            projectConnections: p0.rawSynthesis && p0.rawSynthesis.projectConnections ? p0.rawSynthesis.projectConnections : null,
            projectConnectionsList: p0.connList,
            taxonomyKeySlots: activeSlots,
            objectiveBriefs: activeProfiles,
            includeTaxonomyKey: includeColorKey,
            includeObjectiveBrief: includeObjectiveBriefs,
            linkFor: p0.resolveLink,
          });
          const res = vb.renderVisualBoardSVG(vbInput, {
            layout: options.layout || src.layout || "bento",
            theme: options.visualTheme || "dark",
            includeTaxonomyKey: includeColorKey,
            includeObjectiveBrief: includeObjectiveBriefs,
          });
          primarySvg = sanitizeInlineSvg(res && res.svg);
        }
      } catch (_) {}
    }
    if (!primarySvg) {
      primarySvg = sanitizeInlineSvg(
        renderCompactTaxonomySvg({
          title: isBatch ? `${src.scopeName || "Batch"} — Corpus Taxonomy Distribution` : `${items[0] ? items[0].title : "Paper"} — Evidence Map`,
          subtitle: `${totalHighlights} verified passage${totalHighlights === 1 ? "" : "s"} · ${doneItems.length} source${doneItems.length === 1 ? "" : "s"}`,
          slots: activeSlots,
          counts: aggSlotCounts,
          total: totalHighlights,
          activeProfiles,
          theme: "dark",
        })
      );
    }

    const prismaStats = isBatch ? summarizePrismaScreening(items) : null;
    let prismaSvg = "";
    if (isBatch) {
      prismaSvg = sanitizeInlineSvg(
        options.prismaSvg ||
          src.prismaSvg ||
          renderPrismaFlowSVG(prismaStats, {
            theme: "dark",
            title: "PRISMA Screening Flow",
            scopeName: src.scopeName || "Batch Screening",
            dateISO,
          }).svg
      );
    }

    const renderAuditPillHTML = (audit, status, errMsg) => {
      if (status === "error") {
        return `<span class="tpt-badge tpt-badge-err" title="${escapeHtml(errMsg || "Error")}">⚠ Error</span>`;
      }
      if (status === "skipped") {
        return `<span class="tpt-badge tpt-badge-muted" title="${escapeHtml(errMsg || "Skipped")}">⏭ Skipped</span>`;
      }
      if (!audit) return `<span class="tpt-badge tpt-badge-ok">✓ Verified</span>`;
      const healthy = audit.ok === true || audit.status === "healthy";
      const warns = Array.isArray(audit.warnings) ? audit.warnings : [];
      const tip = warns.length
        ? warns.map((w) => `[${w.severity || "warn"}] ${w.message}`).join(" | ")
        : `Precision: ${audit.precisionPct != null ? audit.precisionPct + "%" : "100%"} · All checks passed`;
      return `<span class="tpt-badge ${healthy ? "tpt-badge-ok" : "tpt-badge-warn"}" title="${escapeHtml(tip)}">${escapeHtml(stripFlowerGlyph(audit.summaryBadge || (healthy ? "✓ Healthy" : "⚠ Checks")))}</span>`;
    };

    const renderTierPillHTML = (tier) => {
      if (!tier || !tier.label) return "";
      const hex = validHex(tier.colorHex, "#64748B");
      return `<span class="tpt-badge tpt-tier-badge" style="border-color:${hex};" title="${escapeHtml(tier.rationale || tier.label)}">${formatBriefDotHTML(hex)} ${escapeHtml(stripFlowerGlyph(tier.label))}</span>`;
    };

    const renderObjectiveConnectionsHTML = (item) => {
      if (!item.connList || !item.connList.length) return "";
      const blocks = [];
      for (const blk of item.connList) {
        if (!blk || !Array.isArray(blk.items) || !blk.items.length) continue;
        const pHex = validHex(blk.projectColor, DEFAULT_OBJECTIVE_COLOR);
        const rows = blk.items
          .map((c) => {
            const pages = (Array.isArray(c.highlightIds) ? c.highlightIds : [])
              .map((hid) => item.byId.get(String(hid)))
              .filter(Boolean)
              .map((h) => {
                const href = item.resolveLink(h);
                const pTxt = `p. ${h.pageLabel || h.pageIndex + 1}`;
                return href
                  ? `<a class="tpt-page-chip" href="${escapeHtml(href)}" title="Optional — opens highlight in Zotero if installed">${escapeHtml(pTxt)} ↗</a>`
                  : `<span class="tpt-page-chip">${escapeHtml(pTxt)}</span>`;
              });
            const uniquePages = [...new Set(pages)];
            const searchBlob = `${c.lens || ""} ${c.text || ""} ${blk.projectTitle || ""} ${item.title}`.toLowerCase();
            return `<li class="tpt-conn-item" data-search="${escapeHtml(searchBlob)}"><strong>${escapeHtml(stripFlowerGlyph(c.lens || "Lens"))}:</strong> ${escapeHtml(stripFlowerGlyph(c.text || ""))}${uniquePages.length ? ` <span class="tpt-chip-row">${uniquePages.join(" ")}</span>` : ""}</li>`;
          })
          .join("");
        blocks.push(
          `<div class="tpt-obj-conn" style="border-left-color:${pHex};">` +
            `<div class="tpt-obj-conn-head">${formatBriefDotHTML(pHex)} <span>Why It Matters — ${escapeHtml(stripFlowerGlyph(blk.projectTitle || "Research Objective"))}</span></div>` +
            `<ul class="tpt-conn-list">${rows}</ul>` +
          `</div>`
        );
      }
      return blocks.join("");
    };

    const renderPaperQuoteDrawersHTML = (item) => {
      const grouped = new Map();
      for (const h of item.highlights) {
        const sk = String(h.slot);
        if (!grouped.has(sk)) grouped.set(sk, { quotes: [], takeaways: [] });
        grouped.get(sk).quotes.push(h);
      }
      for (const tw of item.takeaways) {
        const sk = String(tw.slot);
        if (!grouped.has(sk)) grouped.set(sk, { quotes: [], takeaways: [] });
        grouped.get(sk).takeaways.push(tw);
      }

      const orderedSlotNums = [
        ...activeSlots.map((s) => s.num).filter((n) => grouped.has(n)),
        ...[...grouped.keys()].filter((k) => !slotByNum.has(k)),
      ];

      if (!orderedSlotNums.length) {
        return `<p class="tpt-muted-sm">No verbatim passages recorded for this source.</p>`;
      }

      const drawers = [];
      for (const sk of orderedSlotNums) {
        const bucket = grouped.get(sk);
        const slot = slotByNum.get(sk) || { num: sk, hex: "#38BDF8", name: `Slot ${sk}`, label: "" };
        const hex = validHex(slot.hex, "#38BDF8");

        const twHtml = bucket.takeaways.length
          ? `<div class="tpt-takeaways"><div class="tpt-sub-kicker">Key Takeaways</div><ul>${bucket.takeaways
              .map((tw) => {
                const text = stripFlowerGlyph(tw.text || "");
                const searchBlob = `${text} ${slot.name} ${item.title} ${item.citekey}`.toLowerCase();
                return `<li class="tpt-takeaway-item" data-slot="${escapeHtml(sk)}" data-paper="${escapeHtml(item.paperAnchor)}" data-search="${escapeHtml(searchBlob)}">${escapeHtml(text)}</li>`;
              })
              .join("")}</ul></div>`
          : "";

        const quotesHtml = bucket.quotes
          .map((h) => {
            const qText = stripFlowerGlyph(h.text || "");
            const reason = stripFlowerGlyph(h.reason || "").trim();
            const pageLabel = String(h.pageLabel || (h.pageIndex != null ? h.pageIndex + 1 : "")).trim();
            const href = item.resolveLink(h);
            const searchBlob = `${qText} ${reason} ${pageLabel} ${slot.name} ${item.title} ${item.citekey}`.toLowerCase();
            return (
              `<article class="tpt-quote-card" style="border-left-color:${hex};" data-slot="${escapeHtml(sk)}" data-paper="${escapeHtml(item.paperAnchor)}" data-search="${escapeHtml(searchBlob)}">` +
                `<div class="tpt-quote-meta">` +
                  `<span class="tpt-quote-slot">${formatBriefDotHTML(hex)} ${escapeHtml(slot.name)}</span>` +
                  (pageLabel ? `<span class="tpt-page-pill">p. ${escapeHtml(pageLabel)}</span>` : "") +
                  (href
                    ? `<a class="tpt-zot-link no-print" href="${escapeHtml(href)}" title="Optional — opens highlight directly in Zotero if installed locally; full quote is displayed verbatim here">Open in Zotero ↗</a>`
                    : "") +
                `</div>` +
                `<blockquote class="tpt-quote-text">“${escapeHtml(qText)}”</blockquote>` +
                (reason
                  ? `<div class="tpt-quote-reason"><span class="tpt-ai-tag">[AI]</span> ${escapeHtml(reason)}</div>`
                  : "") +
              `</article>`
            );
          })
          .join("");

        drawers.push(
          `<details class="tpt-drawer" open data-slot="${escapeHtml(sk)}" data-paper="${escapeHtml(item.paperAnchor)}">` +
            `<summary class="tpt-drawer-head">` +
              `<span class="tpt-drawer-title">${formatBriefDotHTML(hex)} <strong>${escapeHtml(slot.name)}</strong>${slot.label ? ` <span class="tpt-drawer-sub">— ${escapeHtml(slot.label)}</span>` : ""}</span>` +
              `<span class="tpt-drawer-count" data-base-count="${bucket.quotes.length}">${bucket.quotes.length} passage${bucket.quotes.length === 1 ? "" : "s"}</span>` +
            `</summary>` +
            `<div class="tpt-drawer-body">${twHtml}<div class="tpt-quote-grid">${quotesHtml}</div></div>` +
          `</details>`
        );
      }
      return drawers.join("");
    };

    const slotPillsHtml = [
      `<button type="button" class="tpt-slot-pill is-active" data-slot="all" aria-pressed="true"><span class="tpt-dot" style="color:var(--accent);" aria-hidden="true">●</span> All <span class="tpt-pill-count">${totalHighlights}</span></button>`,
      ...activeSlots
        .filter((s) => Number(aggSlotCounts[s.num] || 0) > 0)
        .map((s) => {
          const cnt = Number(aggSlotCounts[s.num] || 0);
          return `<button type="button" class="tpt-slot-pill" data-slot="${escapeHtml(s.num)}" style="--pill-hex:${s.hex};" aria-pressed="false" title="${escapeHtml(s.label || s.name)}">${formatBriefDotHTML(s.hex)} ${escapeHtml(s.name)} <span class="tpt-pill-count">${cnt}</span></button>`;
        }),
    ].join("");

    let objectiveBriefsHtml = "";
    if (includeObjectiveBriefs && activeProfiles.length) {
      const cards = activeProfiles
        .map((p) => {
          const pHex = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
          const lenses = (Array.isArray(p.lensEntries) && p.lensEntries.length
            ? p.lensEntries
            : (Array.isArray(p.lenses) ? p.lenses : []).map((name) => ({ name, description: "" }))
          )
            .map(
              (l) =>
                `<li><strong>${escapeHtml(stripFlowerGlyph(l.name))}</strong>${l.description ? `: ${escapeHtml(stripFlowerGlyph(l.description))}` : ""}</li>`
            )
            .join("");
          return (
            `<div class="tpt-obj-card" style="border-left-color:${pHex};">` +
              `<div class="tpt-obj-card-title">${formatBriefDotHTML(pHex)} ${escapeHtml(stripFlowerGlyph(p.name || "Research Objective"))}</div>` +
              (p.objective ? `<p class="tpt-obj-goal">${escapeHtml(stripFlowerGlyph(p.objective))}</p>` : "") +
              (p.contextBrief ? `<p class="tpt-obj-brief">${escapeHtml(stripFlowerGlyph(p.contextBrief))}</p>` : "") +
              (lenses ? `<ul class="tpt-lens-list">${lenses}</ul>` : "") +
            `</div>`
          );
        })
        .join("");
      objectiveBriefsHtml =
        `<section class="tpt-section" id="sec-objectives">` +
          `<h2 class="tpt-sec-title">Research Objectives &amp; Analytical Lenses</h2>` +
          `<div class="tpt-obj-grid">${cards}</div>` +
        `</section>`;
    }

    let batchExecHtml = "";
    if (isBatch) {
      const healthyCount = doneItems.filter((it) => !it.audit || it.audit.ok === true || it.audit.status === "healthy").length;
      const kpis = [
        { label: "Sources Identified", val: prismaStats.identified, accent: "#38BDF8" },
        { label: "Screened / Triaged", val: prismaStats.screened, accent: "#22C55E" },
        { label: "Verified Passages", val: totalHighlights, accent: "var(--kpi-gold)" },
        { label: "Tier 1 Full Read", val: prismaStats.tier1, accent: "#E8590C" },
        { label: "Tier 2 Skim", val: prismaStats.tier2, accent: "#F59F00" },
        { label: "Tier 3 Parked", val: prismaStats.tier3, accent: "#64748B" },
        { label: "Self-Audit Healthy", val: `${healthyCount}/${doneItems.length}`, accent: "#10B981" },
      ]
        .map(
          (k) =>
            `<div class="tpt-kpi"><div class="tpt-kpi-val" style="color:${k.accent};">${escapeHtml(String(k.val))}</div><div class="tpt-kpi-lbl">${escapeHtml(k.label)}</div></div>`
        )
        .join("");

      const tableRows = items
        .map((it) => {
          const searchBlob = `${it.title} ${it.citekey} ${it.year} ${it.thesis} ${it.tier ? it.tier.label : ""}`.toLowerCase();
          return (
            `<tr class="tpt-batch-row" data-paper="${escapeHtml(it.paperAnchor)}" data-search="${escapeHtml(searchBlob)}">` +
              `<td><a class="tpt-paper-jump" href="#${escapeHtml(it.paperAnchor)}">${escapeHtml(it.title)}</a>` +
                `<div class="tpt-row-meta">@${escapeHtml(it.citekey)}${it.year ? ` · ${escapeHtml(it.year)}` : ""}${it.pagesScanned ? ` · ${it.pagesScanned} pp` : ""}</div></td>` +
              `<td>${renderTierPillHTML(it.tier) || `<span class="tpt-muted-sm">—</span>`}</td>` +
              `<td class="tpt-num">${it.verified}</td>` +
              `<td class="tpt-spark-cell">${renderSparkbarHTML(it.bySlot, activeSlots)}</td>` +
              `<td>${renderAuditPillHTML(it.audit, it.status, it.error)}</td>` +
            `</tr>`
          );
        })
        .join("");

      batchExecHtml =
        `<section class="tpt-section" id="sec-executive">` +
          `<h2 class="tpt-sec-title">Executive Batch Screening Summary</h2>` +
          `<div class="tpt-kpi-grid">${kpis}</div>` +
          `<div class="tpt-table-wrap">` +
            `<table class="tpt-exec-table">` +
              `<thead><tr><th>Source</th><th>PRISMA Tier</th><th class="tpt-num">Passages</th><th>Taxonomy Distribution</th><th>Self-Audit Health</th></tr></thead>` +
              `<tbody>${tableRows}</tbody>` +
            `</table>` +
          `</div>` +
          (prismaSvg
            ? `<details class="tpt-drawer tpt-svg-drawer" open><summary class="tpt-drawer-head"><span class="tpt-drawer-title">PRISMA Screening Flow Diagram</span><span class="tpt-drawer-count">${prismaStats.included}/${prismaStats.screened} included</span></summary><div class="tpt-prisma-box">${prismaSvg}</div></details>`
            : "") +
        `</section>`;
    }

    const visualMapHtml = primarySvg
      ? `<section class="tpt-section" id="sec-visual">` +
          `<div class="tpt-sec-head">` +
            `<h2 class="tpt-sec-title">Visual Synthesis Map</h2>` +
            `<div class="tpt-zoom-bar no-print" role="toolbar" aria-label="SVG zoom controls">` +
              `<button type="button" class="tpt-btn" data-zoom="out" title="Zoom out">−</button>` +
              `<span class="tpt-zoom-readout" id="tpt-zoom-pct">100%</span>` +
              `<button type="button" class="tpt-btn" data-zoom="in" title="Zoom in">+</button>` +
              `<button type="button" class="tpt-btn" data-zoom="reset" title="Fit to width">Fit</button>` +
            `</div>` +
          `</div>` +
          `<div class="tpt-svg-viewport" id="tpt-svg-viewport" tabindex="0" aria-label="Zoomable vector visual book">` +
            `<div class="tpt-svg-stage" id="tpt-svg-stage">${primarySvg}</div>` +
          `</div>` +
        `</section>`
      : "";

    const paperSelectHtml =
      isBatch && doneItems.length > 1
        ? `<select id="tpt-paper-filter" class="tpt-select" aria-label="Filter by paper">` +
            `<option value="all">All Papers (${doneItems.length})</option>` +
            doneItems
              .map((it) => `<option value="${escapeHtml(it.paperAnchor)}">${escapeHtml(it.title.slice(0, 72))}</option>`)
              .join("") +
          `</select>`
        : "";

    const papersHtml = doneItems
      .map((it) => {
        const singleHeader = isBatch
          ? `<div class="tpt-paper-head">` +
              `<div><h3 class="tpt-paper-title">${escapeHtml(it.title)}</h3>` +
                `<div class="tpt-paper-sub">@${escapeHtml(it.citekey)}${it.year ? ` (${escapeHtml(it.year)})` : ""}${it.citation ? ` · ${escapeHtml(it.citation)}` : ""}</div>` +
              `</div>` +
              `<div class="tpt-badge-group">${renderTierPillHTML(it.tier)}${renderAuditPillHTML(it.audit, it.status, it.error)}</div>` +
            `</div>`
          : "";
        const thesisHtml = it.thesis
          ? `<div class="tpt-thesis-card"><div class="tpt-sub-kicker">Core Thesis</div><p>${escapeHtml(it.thesis)}</p></div>`
          : "";
        const perPaperSvgHtml =
          isBatch && it.visualBookSvg
            ? `<details class="tpt-drawer tpt-svg-drawer"><summary class="tpt-drawer-head"><span class="tpt-drawer-title">Visual Book Map — ${escapeHtml(it.title)}</span><span class="tpt-drawer-count">Vector SVG</span></summary><div class="tpt-prisma-box">${it.visualBookSvg}</div></details>`
            : "";
        return (
          `<section class="tpt-paper-section" id="${escapeHtml(it.paperAnchor)}" data-paper="${escapeHtml(it.paperAnchor)}">` +
            singleHeader +
            thesisHtml +
            renderObjectiveConnectionsHTML(it) +
            perPaperSvgHtml +
            renderPaperQuoteDrawersHTML(it) +
          `</section>`
        );
      })
      .join("");

    const topBadgesHtml = !isBatch && items[0]
      ? `<div class="tpt-badge-group">` +
          renderTierPillHTML(items[0].tier) +
          renderAuditPillHTML(items[0].audit, items[0].status, items[0].error) +
          `<span class="tpt-badge tpt-badge-muted">${items[0].verified} verified · ${items[0].pagesScanned || 0} pp</span>` +
        `</div>`
      : `<div class="tpt-badge-group">` +
          `<span class="tpt-badge tpt-badge-muted">${doneItems.length} source${doneItems.length === 1 ? "" : "s"} · ${totalHighlights} passages</span>` +
        `</div>`;

    const colorKeyHtml = includeColorKey
      ? `<section class="tpt-section tpt-key-section" id="sec-key">` +
          `<h2 class="tpt-sec-title">Color Taxonomy Codebook</h2>` +
          `<div class="tpt-key-grid">` +
            activeSlots
              .map(
                (s) =>
                  `<div class="tpt-key-item">${formatBriefDotHTML(s.hex)} <div><strong>${escapeHtml(s.name)}</strong>${s.label ? `<div class="tpt-muted-sm">${escapeHtml(s.label)}</div>` : ""}</div></div>`
              )
              .join("") +
          `</div>` +
        `</section>`
      : "";

    const css = [
      `:root,[data-theme="dark"]{color-scheme:dark;--bg-page:#05070a;--bg-surface:#0b0e14;--bg-card:#10141c;--bg-elev:#151b26;--bg-input:#0d1118;--text-primary:#eef2f7;--text-prose:#c2c7d0;--text-muted:#8b95a5;--border:#1e2636;--border-strong:#2c374d;--accent:#38bdf8;--kpi-gold:#ffd400;--ok:#22c55e;--warn:#f59e0b;--err:#ef4444;}`,
      `[data-theme="light"]{color-scheme:light;--bg-page:#f6f8fb;--bg-surface:#ffffff;--bg-card:#ffffff;--bg-elev:#f1f5f9;--bg-input:#ffffff;--text-primary:#0f172a;--text-prose:#334155;--text-muted:#64748b;--border:#e2e8f0;--border-strong:#cbd5e1;--accent:#0284c7;--kpi-gold:#b45309;--ok:#15803d;--warn:#b45309;--err:#b91c1c;}`,
      `*,*::before,*::after{box-sizing:border-box;}`,
      `html,body{margin:0;padding:0;background:var(--bg-page);color:var(--text-prose);font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.58;-webkit-font-smoothing:antialiased;}`,
      `a{color:var(--accent);text-decoration:none;}a:hover{text-decoration:underline;}`,
      `.tpt-topbar{position:sticky;top:0;z-index:20;background:var(--bg-surface);border-bottom:1px solid var(--border);backdrop-filter:blur(10px);}`,
      `.tpt-topbar-inner{max-width:1180px;margin:0 auto;padding:14px 22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;}`,
      `.tpt-title-block h1{margin:0;font-size:1.28rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.01em;}`,
      `.tpt-subtitle{font-size:0.84rem;color:var(--text-muted);margin-top:3px;}`,
      `.tpt-top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}`,
      `.tpt-btn{appearance:none;background:var(--bg-card);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:8px;padding:6px 11px;font-size:0.82rem;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s;}`,
      `.tpt-btn:hover{background:var(--bg-elev);border-color:var(--accent);}`,
      `.tpt-main{max-width:1180px;margin:0 auto;padding:22px 22px 56px;display:flex;flex-direction:column;gap:22px;}`,
      `.tpt-section{background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;}`,
      `.tpt-sec-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;}`,
      `.tpt-sec-title{margin:0 0 12px;font-size:1.02rem;font-weight:700;color:var(--text-primary);letter-spacing:-0.01em;}`,
      `.tpt-sec-head .tpt-sec-title{margin-bottom:0;}`,
      `.tpt-badge-group{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}`,
      `.tpt-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:0.76rem;font-weight:600;border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text-primary);}`,
      `.tpt-badge-ok{border-color:rgba(34,197,94,.45);color:var(--ok);}`,
      `.tpt-badge-warn{border-color:rgba(245,158,11,.5);color:var(--warn);}`,
      `.tpt-badge-err{border-color:rgba(239,68,68,.5);color:var(--err);}`,
      `.tpt-badge-muted{color:var(--text-muted);}`,
      `.tpt-dot{display:inline-block;font-size:0.95em;line-height:1;vertical-align:baseline;}`,
      `.tpt-dot-light{text-shadow:0 0 1px #475569,0 0 2px #475569;}`,
      `.tpt-kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px;}`,
      `.tpt-kpi{background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:12px 14px;}`,
      `.tpt-kpi-val{font-size:1.45rem;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums;}`,
      `.tpt-kpi-lbl{font-size:0.75rem;color:var(--text-muted);margin-top:4px;}`,
      `.tpt-table-wrap{overflow-x:auto;border:1px solid var(--border);border-radius:10px;margin-bottom:14px;}`,
      `.tpt-exec-table{width:100%;border-collapse:collapse;font-size:0.86rem;}`,
      `.tpt-exec-table th,.tpt-exec-table td{padding:10px 12px;border-bottom:1px solid var(--border);text-align:left;vertical-align:middle;}`,
      `.tpt-exec-table th{background:var(--bg-card);color:var(--text-muted);font-size:0.75rem;text-transform:uppercase;letter-spacing:0.04em;}`,
      `.tpt-exec-table tr:last-child td{border-bottom:none;}`,
      `.tpt-exec-table tr.is-hidden{display:none;}`,
      `.tpt-num{text-align:right;font-variant-numeric:tabular-nums;font-weight:600;}`,
      `.tpt-paper-jump{color:var(--text-primary);font-weight:600;}`,
      `.tpt-row-meta{font-size:0.76rem;color:var(--text-muted);margin-top:2px;}`,
      `.tpt-spark-cell{min-width:130px;}`,
      `.tpt-spark{display:flex;height:9px;border-radius:999px;overflow:hidden;background:var(--bg-elev);border:1px solid var(--border);}`,
      `.tpt-spark-seg{display:block;height:100%;}`,
      `.tpt-zoom-bar{display:inline-flex;align-items:center;gap:6px;}`,
      `.tpt-zoom-readout{font-size:0.8rem;color:var(--text-muted);min-width:44px;text-align:center;font-variant-numeric:tabular-nums;}`,
      `.tpt-svg-viewport{overflow:auto;background:var(--bg-card);border:1px solid var(--border);border-radius:10px;padding:12px;max-height:72vh;cursor:grab;}`,
      `.tpt-svg-viewport:active{cursor:grabbing;}`,
      `.tpt-svg-stage{transform-origin:0 0;transition:transform .08s ease-out;display:inline-block;min-width:100%;}`,
      `.tpt-svg-stage svg,.tpt-prisma-box svg{max-width:100%;height:auto;display:block;margin:0 auto;}`,
      `.tpt-prisma-box{padding:12px;overflow-x:auto;}`,
      `.tpt-toolbar{background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;padding:14px 18px;display:flex;flex-direction:column;gap:12px;}`,
      `.tpt-filter-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;}`,
      `.tpt-search-wrap{display:flex;align-items:center;gap:8px;flex:1 1 280px;}`,
      `.tpt-search{width:100%;background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:8px;padding:8px 12px;font-size:0.88rem;}`,
      `.tpt-search:focus{outline:2px solid var(--accent);outline-offset:1px;}`,
      `.tpt-select{background:var(--bg-input);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:8px;padding:8px 10px;font-size:0.84rem;max-width:280px;}`,
      `.tpt-pills{display:flex;flex-wrap:wrap;gap:7px;}`,
      `.tpt-slot-pill{appearance:none;display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;background:var(--bg-card);color:var(--text-prose);border:1px solid var(--border-strong);font-size:0.8rem;font-weight:600;cursor:pointer;transition:all .15s;}`,
      `.tpt-slot-pill:hover{background:var(--bg-elev);}`,
      `.tpt-slot-pill.is-active{background:var(--bg-elev);color:var(--text-primary);border-color:var(--pill-hex,var(--accent));box-shadow:0 0 0 1px var(--pill-hex,var(--accent));}`,
      `.tpt-pill-count{font-size:0.74rem;color:var(--text-muted);font-variant-numeric:tabular-nums;}`,
      `.tpt-match-status{font-size:0.8rem;color:var(--text-muted);}`,
      `.tpt-obj-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;}`,
      `.tpt-obj-card{background:var(--bg-card);border:1px solid var(--border);border-left:4px solid var(--accent);border-radius:10px;padding:14px 16px;}`,
      `.tpt-obj-card-title{font-weight:700;color:var(--text-primary);font-size:0.95rem;margin-bottom:6px;}`,
      `.tpt-obj-goal{margin:0 0 6px;font-size:0.87rem;color:var(--text-primary);}`,
      `.tpt-obj-brief{margin:0 0 8px;font-size:0.83rem;color:var(--text-prose);}`,
      `.tpt-lens-list{margin:0;padding-left:18px;font-size:0.82rem;color:var(--text-prose);}`,
      `.tpt-lens-list li{margin-bottom:4px;}`,
      `.tpt-paper-section{background:var(--bg-surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:14px;scroll-margin-top:84px;}`,
      `.tpt-paper-section.is-hidden{display:none;}`,
      `.tpt-paper-head{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--border);}`,
      `.tpt-paper-title{margin:0;font-size:1.08rem;color:var(--text-primary);}`,
      `.tpt-paper-sub{font-size:0.8rem;color:var(--text-muted);margin-top:2px;}`,
      `.tpt-thesis-card{background:var(--bg-card);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:10px;padding:12px 15px;}`,
      `.tpt-thesis-card p{margin:4px 0 0;color:var(--text-primary);font-size:0.93rem;}`,
      `.tpt-sub-kicker{font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);}`,
      `.tpt-obj-conn{background:var(--bg-card);border:1px solid var(--border);border-left:4px solid var(--accent);border-radius:10px;padding:12px 15px;}`,
      `.tpt-obj-conn-head{font-weight:700;color:var(--text-primary);font-size:0.9rem;margin-bottom:8px;display:flex;align-items:center;gap:6px;}`,
      `.tpt-conn-list{margin:0;padding-left:18px;font-size:0.87rem;display:flex;flex-direction:column;gap:6px;}`,
      `.tpt-conn-item.is-hidden{display:none;}`,
      `.tpt-chip-row{display:inline-flex;flex-wrap:wrap;gap:4px;margin-left:4px;}`,
      `.tpt-page-chip{display:inline-block;padding:1px 6px;border-radius:6px;font-size:0.75rem;background:var(--bg-elev);border:1px solid var(--border-strong);color:var(--accent);font-variant-numeric:tabular-nums;}`,
      `.tpt-drawer{background:var(--bg-card);border:1px solid var(--border);border-radius:10px;overflow:hidden;}`,
      `.tpt-drawer.is-hidden{display:none;}`,
      `.tpt-drawer-head{list-style:none;cursor:pointer;padding:11px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--bg-elev);user-select:none;}`,
      `.tpt-drawer-head::-webkit-details-marker{display:none;}`,
      `.tpt-drawer-title{font-size:0.9rem;color:var(--text-primary);display:flex;align-items:center;gap:7px;flex-wrap:wrap;}`,
      `.tpt-drawer-sub{font-size:0.79rem;color:var(--text-muted);font-weight:400;}`,
      `.tpt-drawer-count{font-size:0.76rem;color:var(--text-muted);white-space:nowrap;font-variant-numeric:tabular-nums;}`,
      `.tpt-drawer-body{padding:12px 14px;display:flex;flex-direction:column;gap:10px;}`,
      `.tpt-takeaways{background:var(--bg-surface);border:1px solid var(--border);border-radius:8px;padding:10px 12px;}`,
      `.tpt-takeaways ul{margin:6px 0 0;padding-left:18px;font-size:0.86rem;}`,
      `.tpt-takeaway-item.is-hidden{display:none;}`,
      `.tpt-quote-grid{display:flex;flex-direction:column;gap:10px;}`,
      `.tpt-quote-card{background:var(--bg-surface);border:1px solid var(--border);border-left:3px solid var(--accent);border-radius:8px;padding:11px 14px;break-inside:avoid;}`,
      `.tpt-quote-card.is-hidden{display:none;}`,
      `.tpt-quote-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px;font-size:0.78rem;}`,
      `.tpt-quote-slot{font-weight:600;color:var(--text-primary);display:inline-flex;align-items:center;gap:5px;}`,
      `.tpt-page-pill{padding:1px 7px;border-radius:6px;background:var(--bg-elev);border:1px solid var(--border-strong);color:var(--text-primary);font-weight:600;font-variant-numeric:tabular-nums;}`,
      `.tpt-zot-link{margin-left:auto;font-size:0.76rem;color:var(--accent);font-weight:600;}`,
      `.tpt-quote-text{margin:0;padding:0;font-size:0.9rem;color:var(--text-prose);}`,
      `.tpt-quote-reason{margin-top:7px;font-size:0.81rem;color:var(--text-muted);}`,
      `.tpt-ai-tag{font-weight:700;color:var(--accent);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.75rem;}`,
      `.tpt-key-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;}`,
      `.tpt-key-item{display:flex;align-items:flex-start;gap:8px;background:var(--bg-card);border:1px solid var(--border);border-radius:8px;padding:9px 11px;font-size:0.83rem;}`,
      `.tpt-muted-sm{font-size:0.8rem;color:var(--text-muted);}`,
      `.tpt-footer{text-align:center;font-size:0.78rem;color:var(--text-muted);padding-top:12px;border-top:1px solid var(--border);}`,
      `@media print{`,
      `  :root,[data-theme="dark"],[data-theme="light"]{color-scheme:light;--bg-page:#ffffff;--bg-surface:#ffffff;--bg-card:#ffffff;--bg-elev:#f8fafc;--text-primary:#111827;--text-prose:#1f2937;--text-muted:#4b5563;--border:#d1d5db;--border-strong:#9ca3af;--accent:#0369a1;--kpi-gold:#b45309;}`,
      `  html,body{background:#ffffff;color:#1f2937;print-color-adjust:exact;-webkit-print-color-adjust:exact;}`,
      `  .no-print{display:none;}`,
      `  .tpt-topbar{position:static;border-bottom:2px solid #d1d5db;}`,
      `  .tpt-main{max-width:none;padding:12px 0;}`,
      `  .tpt-section,.tpt-paper-section,.tpt-drawer,.tpt-quote-card{break-inside:avoid;}`,
      `  .tpt-svg-viewport{max-height:none;overflow:visible;border:none;padding:0;}`,
      `  .tpt-svg-stage{transform:none;}`,
      `}`,
    ].join("\n");

    const script = `(function(){
  var root = document.documentElement;
  var themeBtn = document.getElementById("tpt-theme-btn");
  function applyTheme(t) {
    var mode = t === "light" ? "light" : "dark";
    root.setAttribute("data-theme", mode);
    root.style.colorScheme = mode;
    root.style.background = mode === "light" ? "#f6f8fb" : "#05070a";
    if (themeBtn) themeBtn.textContent = mode === "dark" ? "☀️ Light" : "🌙 Dark";
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var cur = root.getAttribute("data-theme") || "dark";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
  }
  var printBtn = document.getElementById("tpt-print-btn");
  if (printBtn) {
    printBtn.addEventListener("click", function () { window.print(); });
  }

  var activeSlot = "all";
  var searchEl = document.getElementById("tpt-search");
  var paperEl = document.getElementById("tpt-paper-filter");
  var matchEl = document.getElementById("tpt-match-status");
  var pills = Array.prototype.slice.call(document.querySelectorAll(".tpt-slot-pill"));
  var quotes = Array.prototype.slice.call(document.querySelectorAll(".tpt-quote-card"));
  var takeaways = Array.prototype.slice.call(document.querySelectorAll(".tpt-takeaway-item"));
  var drawers = Array.prototype.slice.call(document.querySelectorAll(".tpt-drawer[data-slot]"));
  var papers = Array.prototype.slice.call(document.querySelectorAll(".tpt-paper-section"));
  var batchRows = Array.prototype.slice.call(document.querySelectorAll(".tpt-batch-row"));

  function applyFilters() {
    var q = (searchEl && searchEl.value ? searchEl.value : "").trim().toLowerCase();
    var pFilter = paperEl ? paperEl.value : "all";
    var visibleQuotes = 0;

    for (var i = 0; i < quotes.length; i++) {
      var el = quotes[i];
      var slotOk = activeSlot === "all" || el.getAttribute("data-slot") === activeSlot;
      var paperOk = pFilter === "all" || el.getAttribute("data-paper") === pFilter;
      var textOk = !q || (el.getAttribute("data-search") || "").indexOf(q) !== -1;
      var show = slotOk && paperOk && textOk;
      el.classList.toggle("is-hidden", !show);
      if (show) visibleQuotes++;
    }
    for (var t = 0; t < takeaways.length; t++) {
      var tw = takeaways[t];
      var twSlotOk = activeSlot === "all" || tw.getAttribute("data-slot") === activeSlot;
      var twPaperOk = pFilter === "all" || tw.getAttribute("data-paper") === pFilter;
      var twTextOk = !q || (tw.getAttribute("data-search") || "").indexOf(q) !== -1;
      tw.classList.toggle("is-hidden", !(twSlotOk && twPaperOk && twTextOk));
    }
    for (var d = 0; d < drawers.length; d++) {
      var dr = drawers[d];
      var drSlotOk = activeSlot === "all" || dr.getAttribute("data-slot") === activeSlot;
      var drPaperOk = pFilter === "all" || dr.getAttribute("data-paper") === pFilter;
      var visInDr = dr.querySelectorAll(".tpt-quote-card:not(.is-hidden)").length;
      var visTwInDr = dr.querySelectorAll(".tpt-takeaway-item:not(.is-hidden)").length;
      var showDr = drSlotOk && drPaperOk && (visInDr > 0 || visTwInDr > 0);
      dr.classList.toggle("is-hidden", !showDr);
      var cntEl = dr.querySelector(".tpt-drawer-count");
      if (cntEl) cntEl.textContent = visInDr + " passage" + (visInDr === 1 ? "" : "s");
    }
    for (var p = 0; p < papers.length; p++) {
      var sec = papers[p];
      var pid = sec.getAttribute("data-paper");
      var hideSec = pFilter !== "all" && pid !== pFilter;
      sec.classList.toggle("is-hidden", hideSec);
    }
    for (var r = 0; r < batchRows.length; r++) {
      var row = batchRows[r];
      var rPaperOk = pFilter === "all" || row.getAttribute("data-paper") === pFilter;
      var rTextOk = !q || (row.getAttribute("data-search") || "").indexOf(q) !== -1;
      row.classList.toggle("is-hidden", !(rPaperOk && rTextOk));
    }
    if (matchEl) {
      matchEl.textContent = "Showing " + visibleQuotes + " of " + quotes.length + " verified passage" + (quotes.length === 1 ? "" : "s");
    }
  }

  pills.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var val = btn.getAttribute("data-slot") || "all";
      activeSlot = activeSlot === val && val !== "all" ? "all" : val;
      pills.forEach(function (b) {
        var isOn = (b.getAttribute("data-slot") || "all") === activeSlot;
        b.classList.toggle("is-active", isOn);
        b.setAttribute("aria-pressed", String(isOn));
      });
      applyFilters();
    });
  });
  if (searchEl) {
    searchEl.addEventListener("input", applyFilters);
    searchEl.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { searchEl.value = ""; applyFilters(); }
    });
  }
  if (paperEl) paperEl.addEventListener("change", applyFilters);

  var expBtn = document.getElementById("tpt-expand-all");
  var colBtn = document.getElementById("tpt-collapse-all");
  if (expBtn) expBtn.addEventListener("click", function () {
    document.querySelectorAll(".tpt-drawer").forEach(function (d) { d.open = true; });
  });
  if (colBtn) colBtn.addEventListener("click", function () {
    document.querySelectorAll(".tpt-drawer").forEach(function (d) { d.open = false; });
  });

  var vp = document.getElementById("tpt-svg-viewport");
  var stage = document.getElementById("tpt-svg-stage");
  var pctEl = document.getElementById("tpt-zoom-pct");
  var scale = 1;
  function setZoom(next) {
    scale = Math.max(0.4, Math.min(3.5, Math.round(next * 100) / 100));
    if (stage) stage.style.transform = "scale(" + scale + ")";
    if (pctEl) pctEl.textContent = Math.round(scale * 100) + "%";
  }
  document.querySelectorAll("[data-zoom]").forEach(function (b) {
    b.addEventListener("click", function () {
      var act = b.getAttribute("data-zoom");
      if (act === "in") setZoom(scale + 0.2);
      else if (act === "out") setZoom(scale - 0.2);
      else setZoom(1);
    });
  });
  if (vp) {
    vp.addEventListener("wheel", function (ev) {
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
        setZoom(scale + (ev.deltaY < 0 ? 0.15 : -0.15));
      }
    }, { passive: false });
    var dragging = false, sx = 0, sy = 0, sl = 0, st = 0;
    vp.addEventListener("mousedown", function (ev) {
      if (ev.button !== 0) return;
      dragging = true;
      sx = ev.clientX; sy = ev.clientY;
      sl = vp.scrollLeft; st = vp.scrollTop;
    });
    window.addEventListener("mousemove", function (ev) {
      if (!dragging) return;
      vp.scrollLeft = sl - (ev.clientX - sx);
      vp.scrollTop = st - (ev.clientY - sy);
    });
    window.addEventListener("mouseup", function () { dragging = false; });
  }
  applyFilters();
})();`;

    const html = [
      `<!DOCTYPE html>`,
      `<html lang="en" data-theme="dark" style="color-scheme:dark;background:#05070a;">`,
      `<head>`,
      `<meta charset="utf-8">`,
      `<meta name="viewport" content="width=device-width,initial-scale=1">`,
      `<meta name="color-scheme" content="dark light">`,
      `<title>${escapeHtml(briefTitle)}</title>`,
      `<style>${css}</style>`,
      `</head>`,
      `<body>`,
      `<header class="tpt-topbar">`,
      `  <div class="tpt-topbar-inner">`,
      `    <div class="tpt-title-block">`,
      `      <h1>${escapeHtml(briefTitle)}</h1>`,
      `      <div class="tpt-subtitle">${escapeHtml(briefSubtitle)}</div>`,
      `    </div>`,
      `    <div class="tpt-top-actions">`,
      `      ${topBadgesHtml}`,
      `      <button type="button" class="tpt-btn no-print" id="tpt-print-btn" title="Print or save as crisp light-paper PDF">🖨️ Print / PDF</button>`,
      `      <button type="button" class="tpt-btn no-print" id="tpt-theme-btn" title="Switch between OLED Dark and Light Paper themes">☀️ Light</button>`,
      `    </div>`,
      `  </div>`,
      `</header>`,
      `<main class="tpt-main">`,
      batchExecHtml,
      visualMapHtml,
      objectiveBriefsHtml,
      `<section class="tpt-toolbar no-print" aria-label="Evidence filters">`,
      `  <div class="tpt-filter-row">`,
      `    <div class="tpt-search-wrap">`,
      `      <input type="search" id="tpt-search" class="tpt-search" placeholder="Search verbatim quotes, rationales, pages, or concepts…" aria-label="Search verbatim quotes">`,
      `      ${paperSelectHtml}`,
      `    </div>`,
      `    <div class="tpt-top-actions">`,
      `      <button type="button" class="tpt-btn" id="tpt-expand-all">Expand All</button>`,
      `      <button type="button" class="tpt-btn" id="tpt-collapse-all">Collapse All</button>`,
      `    </div>`,
      `  </div>`,
      `  <div class="tpt-pills" role="group" aria-label="Filter by taxonomy category">${slotPillsHtml}</div>`,
      `  <div class="tpt-match-status" id="tpt-match-status">Showing ${totalHighlights} of ${totalHighlights} verified passage${totalHighlights === 1 ? "" : "s"}</div>`,
      `</section>`,
      papersHtml,
      colorKeyHtml,
      `<footer class="tpt-footer">100% offline self-contained research brief · Generated by Taxonomy PDF Triage (${escapeHtml(dateISO)}) · Every passage verified verbatim against source text layers.</footer>`,
      `</main>`,
      `<script>${script}</script>`,
      `</body>`,
      `</html>`,
    ]
      .filter(Boolean)
      .join("\n");

    return stripFlowerGlyph(html);
  }

  // ── Wave 4A Output #6: Verbatim-Grounded Defense / Qualifying Exam / Viva Prep Q&A Deck ──

  const DEFENSE_QA_ARCHETYPES = {
    operationalization: {
      id: "operationalization",
      label: "Operationalization & Construct",
      shortLabel: "Operationalization",
      tag: "operationalization",
      defaultSlots: ["5"],
      promptHint: "How did the author define, conceptualize, or operationalize a key construct or variable?",
    },
    methodology: {
      id: "methodology",
      label: "Methodological Scrutiny",
      shortLabel: "Methodology",
      tag: "methodology",
      defaultSlots: ["6", "2"],
      promptHint: "What research design choice, sampling boundary, ethical tension, or limitation constrains the claim?",
    },
    finding: {
      id: "finding",
      label: "Empirical Finding & Evidence",
      shortLabel: "Finding",
      tag: "finding",
      defaultSlots: ["4"],
      promptHint: "What core empirical finding, effect, or evidence did the author report on the cited page?",
    },
    gap_defense: {
      id: "gap_defense",
      label: "Knowledge Gap & Committee Defense",
      shortLabel: "Gap & Defense",
      tag: "gap-defense",
      defaultSlots: ["7"],
      promptHint: "What open knowledge gap remains for our study, and how might an exam committee probe or challenge it?",
    },
  };

  function normalizeDefenseArchetype(raw, slotNum = "") {
    const k = String(raw || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (DEFENSE_QA_ARCHETYPES[k]) return DEFENSE_QA_ARCHETYPES[k];
    if (/operat|construct|defin|concept|framework|theor/.test(k)) return DEFENSE_QA_ARCHETYPES.operationalization;
    if (/method|scrutin|design|limit|ethic|tension|sample/.test(k)) return DEFENSE_QA_ARCHETYPES.methodology;
    if (/find|empir|result|evid|outcome/.test(k)) return DEFENSE_QA_ARCHETYPES.finding;
    if (/gap|defen|viva|committee|future|matter|lens/.test(k)) return DEFENSE_QA_ARCHETYPES.gap_defense;
    const sn = String(slotNum || "");
    if (sn === "5") return DEFENSE_QA_ARCHETYPES.operationalization;
    if (sn === "6" || sn === "2") return DEFENSE_QA_ARCHETYPES.methodology;
    if (sn === "4") return DEFENSE_QA_ARCHETYPES.finding;
    if (sn === "7") return DEFENSE_QA_ARCHETYPES.gap_defense;
    return DEFENSE_QA_ARCHETYPES.finding;
  }

  function sanitizeAnkiTagToken(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36) || "slot";
  }

  function tsvEscapeField(val) {
    return stripFlowerGlyph(String(val == null ? "" : val))
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "")
      .replace(/\t+/g, " ")
      .replace(/\n/g, "<br>")
      .trim();
  }

  function formatSourceAuthorYear(item = {}) {
    const ck = deriveCitekeyFromItem(item);
    const yr = deriveYearFromItem(item);
    const cit = stripFlowerGlyph(item.citation || "").trim();
    if (cit && cit.length <= 42) return cit;
    if (ck && ck !== "source") {
      return yr && !ck.includes(yr) ? `@${ck} (${yr})` : `@${ck}`;
    }
    const t = stripFlowerGlyph(item.title || "Source").trim();
    const shortT = t.length > 44 ? t.slice(0, 41).trimEnd() + "…" : t;
    return yr ? `${shortT} (${yr})` : shortT;
  }

  function extractClozePromptCue(text, reason = "") {
    const cleanReason = stripFlowerGlyph(reason || "").replace(/^\[AI\]\s*/i, "").trim();
    const cleanText = stripFlowerGlyph(text || "").replace(/\s+/g, " ").trim();
    if (cleanReason && cleanReason.length >= 12 && cleanReason.length <= 120) {
      return cleanReason.replace(/[.?!]+$/, "");
    }
    // Pick a salient clause or noun phrase from the verbatim quote
    const firstSentence = cleanText.split(/(?<=[.!?])\s+/)[0] || cleanText;
    if (firstSentence.length <= 110) return firstSentence.replace(/[.?!]+$/, "");
    return firstSentence.slice(0, 100).replace(/\s+\S*$/, "").trim() + "…";
  }

  function buildClozeSnippet(quote) {
    const clean = stripFlowerGlyph(quote || "").replace(/\s+/g, " ").trim();
    if (!clean) return { clozeText: "", clozeTerm: "" };
    // Prefer a quantitative stat or quoted/capitalized multi-word phrase, else a mid-sentence 2-4 word span
    const statM = /\b(\d+(?:\.\d+)?\s*(?:%|°C|ms|pp|times|fold|SD|CI|p\s*[<>=]\s*0?\.\d+|N\s*=\s*\d+))\b/i.exec(clean);
    if (statM && statM[1]) {
      return {
        clozeTerm: statM[1],
        clozeText: clean.replace(statM[1], `==${statM[1]}==`),
      };
    }
    const words = clean.split(" ");
    if (words.length >= 8) {
      const startIdx = Math.min(words.length - 4, Math.max(2, Math.floor(words.length * 0.35)));
      const span = words.slice(startIdx, startIdx + 3).join(" ").replace(/^[,;:"'()]+|[,;:"'().!?]+$/g, "");
      if (span.length >= 6) {
        return {
          clozeTerm: span,
          clozeText: clean.replace(span, `==${span}==`),
        };
      }
    }
    return { clozeTerm: "", clozeText: clean };
  }

  function buildDefenseQAPrompt({
    title = "Untitled",
    citation = "",
    citekey = "",
    year = "",
    plan = null,
    highlights = null,
    takeaways = null,
    synthesis = null,
    taxonomy = null,
    activeProfiles = [],
    maxCards = 8,
  } = {}) {
    const tax = taxonomy || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const hlList = (Array.isArray(highlights) ? highlights : Array.isArray(plan && plan.highlights) ? plan.highlights : [])
      .filter((h) => h && h.id && String(h.text || "").trim() && String(h.pageLabel || "").trim());
    const twList = Array.isArray(takeaways) ? takeaways : Array.isArray(plan && plan.takeaways) ? plan.takeaways : [];
    const connList =
      (Array.isArray(synthesis && synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
        ? synthesis.projectConnectionsList
        : Array.isArray(plan && plan.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : synthesis && synthesis.projectConnections
        ? [synthesis.projectConnections]
        : plan && plan.projectConnections
        ? [plan.projectConnections]
        : []);
    const profiles = normalizeResearchProfiles(activeProfiles || []);

    const sourceLabel = formatSourceAuthorYear({ title, citation, citekey, year });
    const evidenceLines = hlList.slice(0, 60).map((h) => {
      const s = slotByNum.get(String(h.slot));
      const sName = s ? stripFlowerGlyph(s.name) : `Slot ${h.slot}`;
      const rBit = h.reason ? ` | Note: ${stripFlowerGlyph(h.reason).slice(0, 140)}` : "";
      return `- [${h.id}] (Slot ${h.slot}: ${sName} | p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).slice(0, 320)}"${rBit}`;
    });

    const connLines = [];
    for (const blk of connList) {
      if (!blk || !Array.isArray(blk.items)) continue;
      for (const c of blk.items) {
        if (!c || !c.text) continue;
        const ids = Array.isArray(c.highlightIds) ? c.highlightIds.join(", ") : "";
        connLines.push(
          `- [${stripFlowerGlyph(blk.projectTitle || "Objective")} / ${stripFlowerGlyph(c.lens || "Lens")}] (IDs: ${ids}): ${stripFlowerGlyph(c.text)}`
        );
      }
    }

    const twLines = twList.slice(0, 12).map((tw) => {
      const ids = Array.isArray(tw.highlightIds) ? tw.highlightIds.join(", ") : "";
      return `- (Slot ${tw.slot} | IDs: ${ids}): ${stripFlowerGlyph(tw.text)}`;
    });

    const limit = Math.max(2, Math.min(16, Number(maxCards) || 8));

    return [
      `You are preparing a doctoral Qualifying Exam / Dissertation Defense / Viva Voce Q&A study deck for the paper "${stripFlowerGlyph(title)}" (${sourceLabel}).`,
      "",
      "STRICT GROUNDING RULES (NON-NEGOTIABLE):",
      "1. EVERY card MUST cite one or more exact highlightIds from the VERIFIED PASSAGES list below.",
      "2. Cards without a valid surviving highlightId or without a verified printed page number are AUTOMATICALLY DISCARDED.",
      "3. Never fabricate statistics, findings, methods, or page numbers not explicitly present in the verified passages.",
      `4. Return at most ${limit} high-leverage scholarly critique & recall cards covering these 4 archetypes where evidence exists:`,
      '   - "operationalization" (Slot 5 / Constructs): How did the author define, conceptualize, or operationalize a key construct or variable?',
      '   - "methodology" (Slot 6 + Slot 2 / Design & Limitations): What design choice, boundary condition, ethical tension, or methodological limitation constrains the claim?',
      '   - "finding" (Slot 4 / Empirical Results): What core empirical finding or evidence did the author report on the cited page?',
      '   - "gap_defense" (Slot 7 + Why It Matters): What open knowledge gap remains for our study, and how might a committee member probe or challenge it?',
      "",
      "Return ONLY valid JSON matching this schema:",
      "{",
      '  "cards": [',
      "    {",
      '      "archetype": "operationalization" | "methodology" | "finding" | "gap_defense",',
      '      "slot": "5",',
      '      "question": "Specific exam/defense question referencing Author (Year) and construct/page",',
      '      "answer": "Concise, rigorous, evidence-backed answer grounded strictly in the cited passage(s)",',
      '      "committeeProbe": "One sharp follow-up question an examiner or Reviewer #2 might ask next",',
      '      "highlightIds": ["h1"]',
      "    }",
      "  ]",
      "}",
      "",
      profiles.length
        ? `ACTIVE RESEARCH OBJECTIVES:\n${profiles.map((p) => `- ${stripFlowerGlyph(p.name)}: ${stripFlowerGlyph(p.objective || "")}`).join("\n")}\n`
        : "",
      connLines.length ? `GROUNDED "WHY IT MATTERS" CONNECTIONS:\n${connLines.join("\n")}\n` : "",
      twLines.length ? `SYNTHESIZED TAKEAWAYS:\n${twLines.join("\n")}\n` : "",
      `VERIFIED PASSAGES (${hlList.length} total):`,
      evidenceLines.join("\n"),
    ]
      .filter((x) => x !== "")
      .join("\n");
  }

  function parseAndValidateDefenseQA(
    rawText,
    {
      plan = null,
      highlights = null,
      taxonomy = null,
      title = "Untitled",
      citekey = "",
      year = "",
      citation = "",
      linkFor = null,
      pdfPath = "",
    } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const hlList = Array.isArray(highlights) ? highlights : Array.isArray(plan && plan.highlights) ? plan.highlights : [];
    const byId = new Map();
    for (const h of hlList) {
      if (h && h.id != null) byId.set(String(h.id), h);
    }

    let parsed = null;
    if (rawText && typeof rawText === "object") {
      parsed = rawText;
    } else {
      try {
        let s = String(rawText || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        const fence = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(s);
        if (fence) s = fence[1].trim();
        const firstObj = s.indexOf("{");
        const lastObj = s.lastIndexOf("}");
        const firstArr = s.indexOf("[");
        const lastArr = s.lastIndexOf("]");
        if (firstArr !== -1 && lastArr > firstArr && (firstObj === -1 || firstArr < firstObj)) {
          parsed = JSON.parse(s.slice(firstArr, lastArr + 1));
        } else if (firstObj !== -1 && lastObj > firstObj) {
          parsed = JSON.parse(s.slice(firstObj, lastObj + 1));
        }
      } catch (_) {
        parsed = null;
      }
    }

    const rawCards = Array.isArray(parsed)
      ? parsed
      : parsed && Array.isArray(parsed.cards)
      ? parsed.cards
      : parsed && Array.isArray(parsed.qa)
      ? parsed.qa
      : [];

    const ck = deriveCitekeyFromItem({ title, citekey, citation });
    const yr = deriveYearFromItem({ title, citekey, year, citation });
    const srcAuthorYear = formatSourceAuthorYear({ title, citekey: ck, year: yr, citation });
    const cards = [];
    const dropped = [];
    const seenKeys = new Set();

    const resolveBacklink = (h) => {
      if (!h) return "";
      if (h.zoteroUri && /^zotero:\/\//i.test(String(h.zoteroUri))) return String(h.zoteroUri);
      if (h.linkUrl && /^(?:zotero:\/\/|\[\[)/i.test(String(h.linkUrl))) return String(h.linkUrl);
      if (typeof linkFor === "function") {
        try {
          const u = String(linkFor(h) || "").trim();
          if (u) return u;
        } catch (_) {}
      }
      if (pdfPath && h.pageIndex != null) {
        return `[[${pdfPath}#page=${Number(h.pageIndex) + 1}]]`;
      }
      return "";
    };

    for (let i = 0; i < rawCards.length; i++) {
      const c = rawCards[i];
      if (!c || typeof c !== "object") {
        dropped.push({ reason: "invalid_entry", index: i });
        continue;
      }
      const question = stripFlowerGlyph(c.question || c.front || c.q || "").replace(/[ \t\r\n]+/g, " ").trim();
      const answer = stripFlowerGlyph(c.answer || c.back || c.a || "")
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((ln) => ln.replace(/[ \t]+/g, " ").trim())
        .filter(Boolean)
        .join("\n")
        .trim();
      if (!question || !answer) {
        dropped.push({ reason: "empty_qa", question, answer });
        continue;
      }

      const rawIds = Array.isArray(c.highlightIds)
        ? c.highlightIds
        : c.highlightId != null
        ? [c.highlightId]
        : Array.isArray(c.highlight_ids)
        ? c.highlight_ids
        : [];
      const surviving = [];
      const seenHids = new Set();
      for (const rid of rawIds) {
        const key = String(rid || "").trim();
        if (!key || seenHids.has(key)) continue;
        const found = byId.get(key);
        if (found) {
          seenHids.add(key);
          surviving.push(found);
        }
      }

      if (!surviving.length) {
        dropped.push({
          reason: "ungrounded_highlight_id",
          question,
          proposedIds: rawIds.map(String),
        });
        continue;
      }

      const pageLabels = [
        ...new Set(
          surviving
            .map((h) => String(h.pageLabel || "").trim())
            .filter(Boolean)
        ),
      ];
      if (!pageLabels.length) {
        dropped.push({
          reason: "missing_page_citation",
          question,
          highlightIds: surviving.map((h) => String(h.id)),
        });
        continue;
      }

      const firstH = surviving[0];
      const slotNum =
        c.slot != null && surviving.some((h) => String(h.slot) === String(c.slot))
          ? String(c.slot)
          : String(firstH.slot || "1");
      const slotMeta = slotByNum.get(slotNum) || { num: slotNum, hex: "#38BDF8", name: `Slot ${slotNum}`, label: "" };
      const arch = normalizeDefenseArchetype(c.archetype || c.type, slotNum);
      const dedupKey = `${arch.id}::${question.toLowerCase().slice(0, 96)}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);

      const cloze = buildClozeSnippet(firstH.text);
      cards.push({
        id: `qa_${cards.length + 1}`,
        archetype: arch.id,
        archetypeLabel: arch.label,
        archetypeTag: arch.tag,
        slot: slotNum,
        slotName: stripFlowerGlyph(slotMeta.name || `Slot ${slotNum}`),
        slotHex: validHex(slotMeta.hex, "#38BDF8"),
        question,
        answer,
        committeeProbe: stripFlowerGlyph(c.committeeProbe || c.probe || "").replace(/\s+/g, " ").trim(),
        clozeTerm: stripFlowerGlyph(c.clozeTerm || cloze.clozeTerm || "").trim(),
        clozeText: cloze.clozeText,
        highlightIds: surviving.map((h) => String(h.id)),
        pageLabels,
        quotes: surviving.map((h) => ({
          id: String(h.id),
          slot: String(h.slot),
          pageLabel: String(h.pageLabel).trim(),
          text: stripFlowerGlyph(h.text || "").trim(),
          reason: stripFlowerGlyph(h.reason || "").trim(),
          backlink: resolveBacklink(h),
        })),
        citekey: ck,
        year: yr,
        sourceTitle: stripFlowerGlyph(title || "Untitled").trim(),
        citation: stripFlowerGlyph(citation || "").trim(),
        authorYear: srcAuthorYear,
        backlink: resolveBacklink(firstH),
        grounded: true,
        mode: "llm",
      });
    }

    return {
      cards,
      dropped,
      stats: {
        totalProposed: rawCards.length,
        grounded: cards.length,
        dropped: dropped.length,
      },
      mode: "llm",
    };
  }

  function buildOfflineDefenseQADeck(input = {}, opts = {}) {
    const options = opts && typeof opts === "object" ? opts : {};
    const tax = options.taxonomy || (input && input.taxonomy) || resolveTaxonomy();
    const slots = (tax && Array.isArray(tax.slots) ? tax.slots : DEFAULT_SLOTS);
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const maxCardsPerPaper = Math.max(1, Math.min(24, Number(options.maxCardsPerPaper) || 12));

    const opSlots = findSlotNumbersMatching(tax, /\b(?:framework|theor|concept|variable|term|construct|operat|defin|mechanism|standard|formalism)\b/i, ["5"]);
    const methSlots = findSlotNumbersMatching(tax, /\b(?:method|design|procedure|protocol|sample|question|hypothes|ethic|conflict|doubt|ambigu|tension|confound|bias|risk|posture|evaluation)\b/i, ["6", "2"]);
    const findSlots = findSlotNumbersMatching(tax, /\b(?:finding|result|empirical|evidence|outcome|effect|theme|benchmark|endpoint)\b/i, ["4"]);
    const gapSlots = findSlotNumbersMatching(tax, /\b(?:gap|future|open|unexplored|silence|bottleneck|loophole|translational)\b/i, ["7"]);

    const rawItems = Array.isArray(input)
      ? input
      : input && Array.isArray(input.items)
      ? input.items
      : [input];

    const cards = [];
    const dropped = [];

    for (const rawIt of rawItems) {
      if (!rawIt || typeof rawIt !== "object") continue;
      if (rawIt.status === "error" || rawIt.status === "skipped") continue;
      const plan = rawIt.plan && typeof rawIt.plan === "object" ? rawIt.plan : rawIt;
      const synthesis = rawIt.synthesis && typeof rawIt.synthesis === "object" ? rawIt.synthesis : {};
      const allHl = Array.isArray(plan.highlights) ? plan.highlights : Array.isArray(rawIt.highlights) ? rawIt.highlights : [];
      const validHl = allHl.filter((h) => h && h.id != null && String(h.text || "").trim() && String(h.pageLabel || "").trim());
      if (!validHl.length) continue;

      const byId = new Map(validHl.map((h) => [String(h.id), h]));
      const title = stripFlowerGlyph(rawIt.title || options.title || "Untitled").trim();
      const ck = deriveCitekeyFromItem(rawIt);
      const yr = deriveYearFromItem(rawIt);
      const citation = stripFlowerGlyph(rawIt.citation || "").trim();
      const authorYear = formatSourceAuthorYear({ title, citekey: ck, year: yr, citation });
      const pdfPath = String(rawIt.pdfPath || options.pdfPath || "").trim();
      const linkForFn = typeof rawIt.linkFor === "function" ? rawIt.linkFor : typeof options.linkFor === "function" ? options.linkFor : null;

      const resolveBacklink = (h) => {
        if (!h) return "";
        if (h.zoteroUri && /^zotero:\/\//i.test(String(h.zoteroUri))) return String(h.zoteroUri);
        if (h.linkUrl && /^(?:zotero:\/\/|\[\[)/i.test(String(h.linkUrl))) return String(h.linkUrl);
        if (linkForFn) {
          try {
            const u = String(linkForFn(h) || "").trim();
            if (u) return u;
          } catch (_) {}
        }
        if (pdfPath && h.pageIndex != null) return `[[${pdfPath}#page=${Number(h.pageIndex) + 1}]]`;
        return "";
      };

      const paperCards = [];
      const usedHids = new Set();

      const pushOfflineCard = (archetypeId, hlArr, { question, answer, committeeProbe = "" }) => {
        if (paperCards.length >= maxCardsPerPaper) return;
        const surviving = (Array.isArray(hlArr) ? hlArr : [hlArr]).filter(Boolean);
        if (!surviving.length) return;
        const pageLabels = [...new Set(surviving.map((h) => String(h.pageLabel || "").trim()).filter(Boolean))];
        if (!pageLabels.length) return;
        const firstH = surviving[0];
        const slotNum = String(firstH.slot || "1");
        const slotMeta = slotByNum.get(slotNum) || { num: slotNum, hex: "#38BDF8", name: `Slot ${slotNum}`, label: "" };
        const arch = DEFENSE_QA_ARCHETYPES[archetypeId] || normalizeDefenseArchetype(archetypeId, slotNum);
        const cloze = buildClozeSnippet(firstH.text);
        for (const h of surviving) usedHids.add(String(h.id));
        paperCards.push({
          id: `qa_${cards.length + paperCards.length + 1}`,
          archetype: arch.id,
          archetypeLabel: arch.label,
          archetypeTag: arch.tag,
          slot: slotNum,
          slotName: stripFlowerGlyph(slotMeta.name || `Slot ${slotNum}`),
          slotHex: validHex(slotMeta.hex, "#38BDF8"),
          question: stripFlowerGlyph(question).replace(/\s+/g, " ").trim(),
          answer: stripFlowerGlyph(answer).replace(/\s+/g, " ").trim(),
          committeeProbe: stripFlowerGlyph(committeeProbe).replace(/\s+/g, " ").trim(),
          clozeTerm: cloze.clozeTerm,
          clozeText: cloze.clozeText,
          highlightIds: surviving.map((h) => String(h.id)),
          pageLabels,
          quotes: surviving.map((h) => ({
            id: String(h.id),
            slot: String(h.slot),
            pageLabel: String(h.pageLabel).trim(),
            text: stripFlowerGlyph(h.text || "").trim(),
            reason: stripFlowerGlyph(h.reason || "").trim(),
            backlink: resolveBacklink(h),
          })),
          citekey: ck,
          year: yr,
          sourceTitle: title,
          citation,
          authorYear,
          backlink: resolveBacklink(firstH),
          grounded: true,
          mode: "offline",
        });
      };

      const cleanReasonLead = (raw) =>
        stripFlowerGlyph(raw || "")
          .replace(/^\[AI\]\s*/i, "")
          .trim()
          .replace(/[.?!]+$/, "");

      // 1. Operationalization & Construct (Slot 5)
      for (const h of validHl.filter((x) => opSlots.has(String(x.slot))).slice(0, 3)) {
        const cue = extractClozePromptCue(h.text, h.reason);
        const rClean = cleanReasonLead(h.reason);
        pushOfflineCard("operationalization", [h], {
          question: `How does ${authorYear} define or operationalize the construct highlighted on p. ${h.pageLabel} (${cue})?`,
          answer: rClean
            ? `${rClean}. Verbatim evidence (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
            : `On p. ${h.pageLabel}, ${authorYear} specifies: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `How does this operationalization align with—or diverge from—the construct definition used in your own study?`,
        });
      }

      // 2. Methodological Scrutiny (Slot 6 + Slot 2)
      const methHl = validHl.filter((x) => methSlots.has(String(x.slot)));
      for (const h of methHl.slice(0, 3)) {
        const isLim = String(h.slot) === "2";
        const rClean = cleanReasonLead(h.reason);
        pushOfflineCard("methodology", [h], {
          question: isLim
            ? `What boundary tension, ethical constraint, or limitation does ${authorYear} surface on p. ${h.pageLabel}?`
            : `What methodological design or analytic choice in ${authorYear} (p. ${h.pageLabel}) shapes or constrains their conclusions?`,
          answer: rClean
            ? `${rClean}. Verbatim record (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
            : `Documented on p. ${h.pageLabel}: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `If a committee member asks whether this design choice threatens transferability or validity, how would you evaluate it?`,
        });
      }

      // 3. Empirical Finding & Evidence (Slot 4)
      for (const h of validHl.filter((x) => findSlots.has(String(x.slot))).slice(0, 3)) {
        const rClean = cleanReasonLead(h.reason);
        const cue = extractClozePromptCue(h.text, h.reason);
        pushOfflineCard("finding", [h], {
          question: `What core empirical finding or outcome does ${authorYear} report on p. ${h.pageLabel} regarding ${cue}?`,
          answer: rClean
            ? `${rClean}. Reported verbatim on p. ${h.pageLabel}: "${stripFlowerGlyph(h.text).trim()}"`
            : `On p. ${h.pageLabel}, ${authorYear} reports: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `What methodological assumptions or sample conditions bound this finding, and which other studies corroborate or contradict it?`,
        });
      }

      // 4. Knowledge Gap & Committee Defense (Slot 7 + Grounded Why It Matters connections)
      const connList =
        (Array.isArray(synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
          ? synthesis.projectConnectionsList
          : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
          ? plan.projectConnectionsList
          : synthesis.projectConnections
          ? [synthesis.projectConnections]
          : plan.projectConnections
          ? [plan.projectConnections]
          : []);
      for (const blk of connList) {
        if (!blk || !Array.isArray(blk.items)) continue;
        for (const c of blk.items.slice(0, 2)) {
          const matchedH = (Array.isArray(c.highlightIds) ? c.highlightIds : [])
            .map((id) => byId.get(String(id)))
            .filter(Boolean);
          if (!matchedH.length) continue;
          const pList = [...new Set(matchedH.map((h) => `p. ${h.pageLabel}`))].join(", ");
          const lensName = stripFlowerGlyph(c.lens || blk.projectTitle || "our analytical lens");
          pushOfflineCard("gap_defense", matchedH, {
            question: `How does ${authorYear} (${pList}) inform or leave an open gap for "${lensName}", and how would you defend your positioning before a committee?`,
            answer: `${stripFlowerGlyph(c.text || "").trim()} (Grounded in ${pList}: "${stripFlowerGlyph(matchedH[0].text).trim()}")`,
            committeeProbe: `What disconfirming evidence from ${authorYear} would a skeptical reviewer raise against your interpretation of "${lensName}"?`,
          });
        }
      }
      for (const h of validHl.filter((x) => gapSlots.has(String(x.slot))).slice(0, 3)) {
        if (usedHids.has(String(h.id))) continue;
        const rClean = cleanReasonLead(h.reason);
        pushOfflineCard("gap_defense", [h], {
          question: `What open knowledge gap or future research need does ${authorYear} identify on p. ${h.pageLabel}, and how does our inquiry address it?`,
          answer: rClean
            ? `${rClean}. Verbatim gap statement (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
            : `On p. ${h.pageLabel}, ${authorYear} notes: "${stripFlowerGlyph(h.text).trim()}"`,
          committeeProbe: `Why has this gap remained unresolved, and what concrete evidence in your study will answer it?`,
        });
      }

      // Fallback for remaining active slots (e.g., Slot 1/3/8/9) if paper yielded fewer than 3 cards
      if (paperCards.length < 3) {
        for (const h of validHl) {
          if (paperCards.length >= Math.min(6, maxCardsPerPaper)) break;
          if (usedHids.has(String(h.id))) continue;
          const slotMeta = slotByNum.get(String(h.slot));
          const sName = slotMeta ? stripFlowerGlyph(slotMeta.name) : `Slot ${h.slot}`;
          const rClean = cleanReasonLead(h.reason);
          pushOfflineCard("finding", [h], {
            question: `What key scholarly point (${sName}) does ${authorYear} make on p. ${h.pageLabel}?`,
            answer: rClean
              ? `${rClean}. Verbatim passage (p. ${h.pageLabel}): "${stripFlowerGlyph(h.text).trim()}"`
              : `On p. ${h.pageLabel}: "${stripFlowerGlyph(h.text).trim()}"`,
            committeeProbe: `How does this claim connect to the paper's central thesis and your broader synthesis?`,
          });
        }
      }

      cards.push(...paperCards);
    }

    return {
      cards,
      dropped,
      stats: {
        totalProposed: cards.length,
        grounded: cards.length,
        dropped: 0,
      },
      mode: "offline",
    };
  }

  async function generateDefenseQADeck(
    input = {},
    {
      taxonomy = null,
      activeProfiles = [],
      llm = null,
      offlineOnly = false,
      maxCards = 8,
      linkFor = null,
      pdfPath = "",
    } = {}
  ) {
    const tax = taxonomy || (input && input.taxonomy) || resolveTaxonomy();
    const isBatch = Array.isArray(input) || (input && Array.isArray(input.items));
    if (offlineOnly || typeof llm !== "function" || isBatch) {
      return buildOfflineDefenseQADeck(input, { taxonomy: tax, linkFor, pdfPath, maxCardsPerPaper: maxCards });
    }
    try {
      const prompt = buildDefenseQAPrompt({
        title: input.title,
        citation: input.citation,
        citekey: input.citekey,
        year: input.year,
        plan: input.plan || input,
        synthesis: input.synthesis || null,
        taxonomy: tax,
        activeProfiles,
        maxCards,
      });
      const raw = await llm(prompt);
      const validated = parseAndValidateDefenseQA(raw, {
        plan: input.plan || input,
        taxonomy: tax,
        title: input.title,
        citekey: input.citekey,
        year: input.year,
        citation: input.citation,
        linkFor,
        pdfPath,
      });
      if (validated.cards.length > 0) return validated;
    } catch (_) {}
    return buildOfflineDefenseQADeck(input, { taxonomy: tax, linkFor, pdfPath, maxCardsPerPaper: maxCards });
  }

  function resolveDeckCards(deckOrInput, taxonomy, opts = {}) {
    if (Array.isArray(deckOrInput)) {
      return { cards: deckOrInput.filter((c) => c && c.question && c.answer && Array.isArray(c.highlightIds) && c.highlightIds.length), mode: "custom" };
    }
    if (deckOrInput && Array.isArray(deckOrInput.cards)) {
      return {
        cards: deckOrInput.cards.filter((c) => c && c.question && c.answer && Array.isArray(c.highlightIds) && c.highlightIds.length),
        mode: deckOrInput.mode || "llm",
      };
    }
    return buildOfflineDefenseQADeck(deckOrInput, Object.assign({ taxonomy }, opts));
  }

  function formatCardPageLinkMD(card, fallbackPdfPath = "") {
    const pStr = Array.isArray(card.pageLabels) && card.pageLabels.length
      ? card.pageLabels.map((p) => `p. ${p}`).join(", ")
      : "p. ?";
    const link = String(card.backlink || "").trim();
    if (/^zotero:\/\//i.test(link)) {
      return `[${pStr}](${link})`;
    }
    if (/^\[\[/.test(link)) {
      const inner = link.replace(/^\[\[|\]\]$/g, "").split("|")[0];
      return `[[${inner}|${pStr}]]`;
    }
    if (fallbackPdfPath && card.pageLabels && card.pageLabels[0]) {
      const pNum = String(card.pageLabels[0]).replace(/[^\d]/g, "");
      if (pNum) return `[[${fallbackPdfPath}#page=${pNum}|${pStr}]]`;
    }
    return pStr;
  }

  function formatDefenseQAMarkdown(
    deckOrInput,
    taxonomy = null,
    {
      scopeName = "Defense Prep Deck",
      dateISO = "",
      pdfPath = "",
      includeInlineCloze = true,
      tag = "#flashcards/triage",
    } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const { cards, mode } = resolveDeckCards(deckOrInput, tax, { pdfPath });
    const dateStr = dateISO || new Date().toISOString().slice(0, 10);
    const safeScope = stripFlowerGlyph(scopeName || "Defense Prep Deck").trim();
    const uniqueSources = [...new Set(cards.map((c) => c.citekey || c.sourceTitle).filter(Boolean))];
    const deckTag = String(tag || "#flashcards/triage").startsWith("#") ? String(tag || "#flashcards/triage") : `#${tag}`;
    const yamlTag = deckTag.replace(/^#/, "");

    const lines = [
      "---",
      `title: "Defense & Exam Prep Q&A — ${safeScope.replace(/"/g, '\\"')}"`,
      `generated: "${dateStr}"`,
      `qa_mode: "${mode}"`,
      `cards_count: ${cards.length}`,
      `sources_count: ${uniqueSources.length}`,
      "tags:",
      `  - ${yamlTag}`,
      "  - defense-prep",
      "---",
      "",
      `# 🎓 Defense / Qualifying Exam Q&A Deck — ${safeScope}`,
      "",
      `${deckTag}`,
      "",
      `> **Grounded Study Deck** · ${cards.length} verified card${cards.length === 1 ? "" : "s"} across ${uniqueSources.length} source${uniqueSources.length === 1 ? "" : "s"} · Mode: \`${mode}\` · Every card is strictly anchored to a surviving verbatim Pass 1 highlight ID and printed page number.`,
      "",
    ];

    if (!cards.length) {
      lines.push("*No verbatim-grounded Q&A cards available yet. Run Taxonomy PDF Triage with verified Pass 1 highlights first.*");
      return lines.join("\n") + "\n";
    }

    lines.push("## 1. Deep Critique & Committee Defense Cards (`?` Multi-Line Spaced Repetition)", "");

    for (const card of cards) {
      const dot = formatSlotDotHTML(card.slotHex || "#38BDF8");
      const pLink = formatCardPageLinkMD(card, pdfPath);
      const qLine = `${dot} **${stripFlowerGlyph(card.archetypeLabel || "Defense Q&A")}** · \`${stripFlowerGlyph(card.authorYear || card.citekey || "Source")}\` — ${stripFlowerGlyph(card.question)}`;
      lines.push(qLine);
      lines.push("?");
      lines.push(`**Grounded Answer:** ${stripFlowerGlyph(card.answer)}`);
      for (const q of (Array.isArray(card.quotes) ? card.quotes : []).slice(0, 2)) {
        const qLink = q.backlink && /^zotero:\/\//i.test(q.backlink)
          ? `[p. ${q.pageLabel}](${q.backlink})`
          : q.backlink && /^\[\[/.test(q.backlink)
          ? `[[${q.backlink.replace(/^\[\[|\]\]$/g, "").split("|")[0]}|p. ${q.pageLabel}]]`
          : pLink;
        lines.push(`> “${stripFlowerGlyph(q.text)}” — ${qLink}`);
      }
      if (card.committeeProbe) {
        lines.push(`**Committee Probe:** ${stripFlowerGlyph(card.committeeProbe)}`);
      }
      lines.push(
        `*Source:* \`@${card.citekey || "source"}\` · *Slot:* ${dot} ${stripFlowerGlyph(card.slotName || `Slot ${card.slot}`)} · *Verified IDs:* \`${card.highlightIds.join(", ")}\``
      );
      lines.push("");
    }

    if (includeInlineCloze) {
      lines.push("## 2. Rapid-Recall Cards (`::` Single-Line Spaced Repetition)", "");
      for (const card of cards) {
        const dot = formatSlotDotHTML(card.slotHex || "#38BDF8");
        const pLink = formatCardPageLinkMD(card, pdfPath);
        const flatQ = stripFlowerGlyph(card.question).replace(/::/g, ":").replace(/\r?\n/g, " ");
        const flatA = stripFlowerGlyph(card.answer).replace(/::/g, ":").replace(/\r?\n/g, " ");
        lines.push(`${dot} [${stripFlowerGlyph(card.authorYear || card.citekey)}] ${flatQ} :: ${flatA} (${pLink})`);
      }
      lines.push("");
    }

    return stripFlowerGlyph(lines.join("\n").trimEnd()) + "\n";
  }

  function formatDefenseQAAnkiTSV(
    deckOrInput,
    taxonomy = null,
    { includeAnkiDirectives = true, pdfPath = "" } = {}
  ) {
    const tax = taxonomy || resolveTaxonomy();
    const { cards } = resolveDeckCards(deckOrInput, tax, { pdfPath });
    const lines = [];
    if (includeAnkiDirectives) {
      lines.push("#separator:tab");
      lines.push("#html:true");
      lines.push("#columns:Front\tBack\tSource Citation\tTaxonomy Slot Tag\tSlot Badge");
      lines.push("#tags column:4");
    }

    for (const card of cards) {
      const hex = validHex(card.slotHex, "#38BDF8");
      const dotHtml = `<span style="color:${hex};">●</span>`;
      const pagesStr = (Array.isArray(card.pageLabels) ? card.pageLabels : []).map((p) => `p. ${p}`).join(", ");
      const archLabel = escapeHtml(stripFlowerGlyph(card.archetypeLabel || "Defense Q&A"));
      const qHtml = escapeHtml(stripFlowerGlyph(card.question));
      const srcShort = escapeHtml(stripFlowerGlyph(card.authorYear || `@${card.citekey || "source"}`));

      const front = `${dotHtml} <strong>${archLabel}</strong> — ${qHtml} <em>(${srcShort}${pagesStr ? `, ${escapeHtml(pagesStr)}` : ""})</em>`;

      const backParts = [`<div><strong>Answer:</strong> ${escapeHtml(stripFlowerGlyph(card.answer))}</div>`];
      for (const q of (Array.isArray(card.quotes) ? card.quotes : []).slice(0, 2)) {
        const zHref = q.backlink && /^zotero:\/\//i.test(q.backlink) ? q.backlink : "";
        const pChip = zHref
          ? `<a href="${escapeHtml(zHref)}">p. ${escapeHtml(q.pageLabel)} ↗</a>`
          : `p. ${escapeHtml(q.pageLabel)}`;
        backParts.push(`<blockquote>“${escapeHtml(stripFlowerGlyph(q.text))}” — ${pChip}</blockquote>`);
      }
      if (card.committeeProbe) {
        backParts.push(`<div><strong>Committee Probe:</strong> ${escapeHtml(stripFlowerGlyph(card.committeeProbe))}</div>`);
      }
      const back = backParts.join(" ");

      const sourceCitation = `${card.citekey ? `@${card.citekey} · ` : ""}${stripFlowerGlyph(card.sourceTitle || "Untitled")}${card.year ? ` (${card.year})` : ""}${pagesStr ? ` [${pagesStr}]` : ""}`;
      const slotSlug = sanitizeAnkiTagToken(card.slotName || `slot-${card.slot}`);
      const archSlug = sanitizeAnkiTagToken(card.archetypeTag || card.archetype || "defense");
      const tagCol = `triage::slot-${card.slot}-${slotSlug} triage::${archSlug} triage::defense-prep`;
      const badgeCol = `${dotHtml} ${escapeHtml(stripFlowerGlyph(card.slotName || `Slot ${card.slot}`))}`;

      lines.push(
        [front, back, sourceCitation, tagCol, badgeCol].map(tsvEscapeField).join("\t")
      );
    }

    return stripFlowerGlyph(lines.join("\n")) + "\n";
  }

  // ── Wave 4B Output #7: Bidirectional REFI-QDA 1.0 (.qdpx / .qdc) & Qualitative Coded-Excerpt Bridge ──

  const REFI_QDA_PROJECT_NS = "urn:QDA-XML:project:1.0";
  const REFI_QDA_CODEBOOK_NS = "urn:QDA-XML:codebook:1.0";

  const CODED_EXCERPTS_COLUMNS = [
    "Source_Title",
    "Citekey",
    "Year",
    "Page",
    "Slot_Num",
    "Slot_Name",
    "Slot_Hex",
    "Code_Origin",
    "Verbatim_Excerpt",
    "Rationale_or_Memo",
    "Provenance_URI",
  ];

  function utf8EncodeBytes(str) {
    const s = String(str == null ? "" : str);
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(s);
    }
    const out = [];
    for (let i = 0; i < s.length; i++) {
      let cp = s.charCodeAt(i);
      if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < s.length) {
        const lo = s.charCodeAt(i + 1);
        if (lo >= 0xdc00 && lo <= 0xdfff) {
          cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
          i++;
        }
      }
      if (cp < 0x80) {
        out.push(cp);
      } else if (cp < 0x800) {
        out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
      } else if (cp < 0x10000) {
        out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        out.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      }
    }
    return new Uint8Array(out);
  }

  function utf8DecodeBytes(bytes) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8").decode(u8);
    }
    let out = "";
    let i = 0;
    while (i < u8.length) {
      const b0 = u8[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if ((b0 & 0xe0) === 0xc0 && i < u8.length) {
        const b1 = u8[i++];
        out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
      } else if ((b0 & 0xf0) === 0xe0 && i + 1 < u8.length) {
        const b1 = u8[i++];
        const b2 = u8[i++];
        out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
      } else if ((b0 & 0xf8) === 0xf0 && i + 2 < u8.length) {
        const b1 = u8[i++];
        const b2 = u8[i++];
        const b3 = u8[i++];
        let cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      } else {
        out += "\uFFFD";
      }
    }
    return out;
  }

  let CRC32_TABLE = null;
  function getCrc32Table() {
    if (CRC32_TABLE) return CRC32_TABLE;
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tbl[n] = c >>> 0;
    }
    CRC32_TABLE = tbl;
    return tbl;
  }

  function crc32Bytes(data) {
    const u8 =
      typeof data === "string"
        ? utf8EncodeBytes(data)
        : data instanceof Uint8Array
        ? data
        : new Uint8Array(data || 0);
    const tbl = getCrc32Table();
    let crc = 0xffffffff;
    for (let i = 0; i < u8.length; i++) {
      crc = tbl[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function toDosDateTime(dateInput) {
    const d = dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
      ? dateInput
      : new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    const yr = Math.max(1980, Math.min(2107, d.getUTCFullYear()));
    const dosTime =
      ((d.getUTCHours() & 0x1f) << 11) |
      ((d.getUTCMinutes() & 0x3f) << 5) |
      ((d.getUTCSeconds() >> 1) & 0x1f);
    const dosDate =
      (((yr - 1980) & 0x7f) << 9) |
      (((d.getUTCMonth() + 1) & 0x0f) << 5) |
      (d.getUTCDate() & 0x1f);
    return { dosTime, dosDate };
  }

  function writeU16LE(buf, off, val) {
    buf[off] = val & 0xff;
    buf[off + 1] = (val >>> 8) & 0xff;
  }

  function writeU32LE(buf, off, val) {
    buf[off] = val & 0xff;
    buf[off + 1] = (val >>> 8) & 0xff;
    buf[off + 2] = (val >>> 16) & 0xff;
    buf[off + 3] = (val >>> 24) & 0xff;
  }

  function readU16LE(buf, off) {
    return buf[off] | (buf[off + 1] << 8);
  }

  function readU32LE(buf, off) {
    return (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0;
  }

  /**
   * Pure-JS zero-dependency STORE (method 0) ZIP archive writer with IEEE CRC-32 & UTF-8 filenames.
   * Safe for Obsidian mobile (`isDesktopOnly: false`), Desktop, Zotero 7, and Node.
   */
  function buildZipBytes(entries = [], { date = null } = {}) {
    const { dosTime, dosDate } = toDosDateTime(date);
    const prepared = [];
    let localTotal = 0;
    let cdTotal = 0;

    for (const raw of Array.isArray(entries) ? entries : []) {
      if (!raw || !raw.name) continue;
      const cleanName = String(raw.name)
        .replace(/\\/g, "/")
        .replace(/^\/+/, "");
      if (!cleanName) continue;
      const nameBytes = utf8EncodeBytes(cleanName);
      const dataBytes =
        typeof raw.data === "string"
          ? utf8EncodeBytes(raw.data)
          : raw.data instanceof Uint8Array
          ? raw.data
          : raw.data instanceof ArrayBuffer
          ? new Uint8Array(raw.data)
          : new Uint8Array(0);
      const crc = crc32Bytes(dataBytes);
      const localOffset = localTotal;
      localTotal += 30 + nameBytes.length + dataBytes.length;
      cdTotal += 46 + nameBytes.length;
      prepared.push({
        name: cleanName,
        nameBytes,
        dataBytes,
        crc,
        localOffset,
      });
    }

    const totalSize = localTotal + cdTotal + 22;
    const out = new Uint8Array(totalSize);
    let pos = 0;

    // 1. Local file headers + raw STORE payloads
    for (const item of prepared) {
      const nLen = item.nameBytes.length;
      const dLen = item.dataBytes.length;
      writeU32LE(out, pos, 0x04034b50); // Local file header signature
      writeU16LE(out, pos + 4, 20); // Version needed (2.0)
      writeU16LE(out, pos + 6, 0x0800); // General purpose flag: UTF-8 filename
      writeU16LE(out, pos + 8, 0); // Compression method: 0 (STORE)
      writeU16LE(out, pos + 10, dosTime);
      writeU16LE(out, pos + 12, dosDate);
      writeU32LE(out, pos + 14, item.crc);
      writeU32LE(out, pos + 18, dLen);
      writeU32LE(out, pos + 22, dLen);
      writeU16LE(out, pos + 26, nLen);
      writeU16LE(out, pos + 28, 0); // Extra field length
      pos += 30;
      out.set(item.nameBytes, pos);
      pos += nLen;
      out.set(item.dataBytes, pos);
      pos += dLen;
    }

    const cdStart = pos;

    // 2. Central directory headers
    for (const item of prepared) {
      const nLen = item.nameBytes.length;
      const dLen = item.dataBytes.length;
      const isDir = item.name.endsWith("/");
      const extAttr = isDir ? 0x41ed0010 : 0x81a40000;
      writeU32LE(out, pos, 0x02014b50); // Central directory signature
      writeU16LE(out, pos + 4, (3 << 8) | 20); // Version made by: Unix + 2.0
      writeU16LE(out, pos + 6, 20); // Version needed
      writeU16LE(out, pos + 8, 0x0800); // UTF-8 filename flag
      writeU16LE(out, pos + 10, 0); // Method: STORE
      writeU16LE(out, pos + 12, dosTime);
      writeU16LE(out, pos + 14, dosDate);
      writeU32LE(out, pos + 16, item.crc);
      writeU32LE(out, pos + 20, dLen);
      writeU32LE(out, pos + 24, dLen);
      writeU16LE(out, pos + 28, nLen);
      writeU16LE(out, pos + 30, 0); // Extra length
      writeU16LE(out, pos + 32, 0); // Comment length
      writeU16LE(out, pos + 34, 0); // Disk number start
      writeU16LE(out, pos + 36, 0); // Internal file attributes
      writeU32LE(out, pos + 38, extAttr); // External file attributes
      writeU32LE(out, pos + 42, item.localOffset);
      pos += 46;
      out.set(item.nameBytes, pos);
      pos += nLen;
    }

    const cdSize = pos - cdStart;

    // 3. End of Central Directory record (EOCD)
    writeU32LE(out, pos, 0x06054b50);
    writeU16LE(out, pos + 4, 0); // Disk number
    writeU16LE(out, pos + 6, 0); // Start disk
    writeU16LE(out, pos + 8, prepared.length);
    writeU16LE(out, pos + 10, prepared.length);
    writeU32LE(out, pos + 12, cdSize);
    writeU32LE(out, pos + 16, cdStart);
    writeU16LE(out, pos + 20, 0); // Comment length

    return out;
  }

  /**
   * Pure-JS RFC 1951 raw DEFLATE decompressor so `.qdpx` archives exported by
   * NVivo, ATLAS.ti, MAXQDA, and Taguette (which use method 8 DEFLATE) import cleanly
   * with zero Node `zlib` or browser `DecompressionStream` dependencies.
   */
  const INFLATE_LEN_BASE = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
    35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
  ];
  const INFLATE_LEN_EXTRA = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
    3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ];
  const INFLATE_DIST_BASE = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
    257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
  ];
  const INFLATE_DIST_EXTRA = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13,
  ];
  const INFLATE_CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

  function buildHuffmanTable(lengths) {
    let maxBits = 0;
    const blCount = new Int32Array(16);
    for (let i = 0; i < lengths.length; i++) {
      const len = lengths[i] || 0;
      if (len > 0) {
        if (len > 15) throw new Error("Invalid Huffman code length");
        blCount[len]++;
        if (len > maxBits) maxBits = len;
      }
    }
    const nextCode = new Int32Array(16);
    let code = 0;
    for (let bits = 1; bits <= maxBits; bits++) {
      code = (code + blCount[bits - 1]) << 1;
      nextCode[bits] = code;
    }
    const map = new Map();
    for (let sym = 0; sym < lengths.length; sym++) {
      const len = lengths[sym] || 0;
      if (len > 0) {
        const c = nextCode[len]++;
        map.set((len << 16) | c, sym);
      }
    }
    return { map, maxBits };
  }

  let FIXED_LIT_TABLE = null;
  let FIXED_DIST_TABLE = null;
  function getFixedHuffmanTables() {
    if (!FIXED_LIT_TABLE) {
      const litLens = new Int32Array(288);
      for (let i = 0; i <= 143; i++) litLens[i] = 8;
      for (let i = 144; i <= 255; i++) litLens[i] = 9;
      for (let i = 256; i <= 279; i++) litLens[i] = 7;
      for (let i = 280; i <= 287; i++) litLens[i] = 8;
      FIXED_LIT_TABLE = buildHuffmanTable(litLens);
      const distLens = new Int32Array(32);
      for (let i = 0; i < 32; i++) distLens[i] = 5;
      FIXED_DIST_TABLE = buildHuffmanTable(distLens);
    }
    return { lit: FIXED_LIT_TABLE, dist: FIXED_DIST_TABLE };
  }

  function inflateRawBytes(input) {
    const src = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
    let bytePos = 0;
    let bitBuf = 0;
    let bitCount = 0;

    const readBits = (n) => {
      while (bitCount < n) {
        if (bytePos >= src.length) throw new Error("Unexpected end of DEFLATE stream");
        bitBuf |= src[bytePos++] << bitCount;
        bitCount += 8;
      }
      const val = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCount -= n;
      return val;
    };

    const decodeSym = (tbl) => {
      let code = 0;
      for (let len = 1; len <= tbl.maxBits; len++) {
        code = (code << 1) | readBits(1);
        const sym = tbl.map.get((len << 16) | code);
        if (sym !== undefined) return sym;
      }
      throw new Error("Invalid Huffman code in DEFLATE stream");
    };

    const out = [];
    let bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      const btype = readBits(2);
      if (btype === 0) {
        bitBuf = 0;
        bitCount = 0;
        if (bytePos + 4 > src.length) throw new Error("Truncated stored DEFLATE block");
        const len = src[bytePos] | (src[bytePos + 1] << 8);
        const nlen = src[bytePos + 2] | (src[bytePos + 3] << 8);
        bytePos += 4;
        if (((len ^ nlen) & 0xffff) !== 0xffff) {
          throw new Error("Corrupt stored DEFLATE block length");
        }
        if (bytePos + len > src.length) throw new Error("Truncated stored DEFLATE payload");
        for (let i = 0; i < len; i++) out.push(src[bytePos++]);
      } else if (btype === 1 || btype === 2) {
        let litTbl;
        let distTbl;
        if (btype === 1) {
          const fixed = getFixedHuffmanTables();
          litTbl = fixed.lit;
          distTbl = fixed.dist;
        } else {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          const clLens = new Int32Array(19);
          for (let i = 0; i < hclen; i++) {
            clLens[INFLATE_CL_ORDER[i]] = readBits(3);
          }
          const clTbl = buildHuffmanTable(clLens);
          const totalLens = hlit + hdist;
          const allLens = new Int32Array(totalLens);
          let idx = 0;
          while (idx < totalLens) {
            const sym = decodeSym(clTbl);
            if (sym < 16) {
              allLens[idx++] = sym;
            } else if (sym === 16) {
              if (idx === 0) throw new Error("Invalid repeat-previous length code");
              const rep = 3 + readBits(2);
              const prev = allLens[idx - 1];
              for (let r = 0; r < rep && idx < totalLens; r++) allLens[idx++] = prev;
            } else if (sym === 17) {
              const rep = 3 + readBits(3);
              for (let r = 0; r < rep && idx < totalLens; r++) allLens[idx++] = 0;
            } else if (sym === 18) {
              const rep = 11 + readBits(7);
              for (let r = 0; r < rep && idx < totalLens; r++) allLens[idx++] = 0;
            } else {
              throw new Error("Invalid code-length symbol in DEFLATE stream");
            }
          }
          litTbl = buildHuffmanTable(allLens.subarray(0, hlit));
          distTbl = buildHuffmanTable(allLens.subarray(hlit, totalLens));
        }

        while (true) {
          const sym = decodeSym(litTbl);
          if (sym < 256) {
            out.push(sym);
          } else if (sym === 256) {
            break;
          } else if (sym <= 285) {
            const lIdx = sym - 257;
            const len = INFLATE_LEN_BASE[lIdx] + (INFLATE_LEN_EXTRA[lIdx] ? readBits(INFLATE_LEN_EXTRA[lIdx]) : 0);
            const dSym = decodeSym(distTbl);
            if (dSym > 29) throw new Error("Invalid distance symbol in DEFLATE stream");
            const dist = INFLATE_DIST_BASE[dSym] + (INFLATE_DIST_EXTRA[dSym] ? readBits(INFLATE_DIST_EXTRA[dSym]) : 0);
            if (dist <= 0 || dist > out.length) throw new Error("Invalid back-reference distance in DEFLATE stream");
            for (let k = 0; k < len; k++) {
              out.push(out[out.length - dist]);
            }
          } else {
            throw new Error("Invalid literal/length symbol in DEFLATE stream");
          }
        }
      } else {
        throw new Error("Invalid DEFLATE block type (3)");
      }
    }
    return new Uint8Array(out);
  }

  /**
   * Pure-JS zero-dependency ZIP reader supporting STORE (0) and DEFLATE (8)
   * with full Central Directory parsing and IEEE CRC-32 verification.
   */
  function readZipEntries(input) {
    const u8 =
      input instanceof Uint8Array
        ? input
        : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : null;
    if (!u8 || u8.length < 22) {
      throw new Error("Invalid ZIP/QDPX archive: file is too small");
    }

    // Locate End of Central Directory (EOCD) signature 0x06054b50
    const minOff = Math.max(0, u8.length - 65557);
    let eocdOff = -1;
    for (let i = u8.length - 22; i >= minOff; i--) {
      if (readU32LE(u8, i) === 0x06054b50) {
        const commentLen = readU16LE(u8, i + 20);
        if (i + 22 + commentLen <= u8.length) {
          eocdOff = i;
          break;
        }
      }
    }
    if (eocdOff < 0) {
      throw new Error("Invalid ZIP/QDPX archive: End of Central Directory not found");
    }

    const totalEntries = readU16LE(u8, eocdOff + 10);
    const cdSize = readU32LE(u8, eocdOff + 12);
    const cdOffset = readU32LE(u8, eocdOff + 16);
    if (cdOffset + cdSize > u8.length) {
      throw new Error("Invalid ZIP/QDPX archive: Central Directory out of bounds");
    }

    const entries = [];
    const byName = new Map();
    let ptr = cdOffset;
    for (let idx = 0; idx < totalEntries; idx++) {
      if (ptr + 46 > u8.length || readU32LE(u8, ptr) !== 0x02014b50) {
        throw new Error(`Invalid ZIP Central Directory header at entry ${idx}`);
      }
      const method = readU16LE(u8, ptr + 10);
      const expectedCrc = readU32LE(u8, ptr + 16);
      const compSize = readU32LE(u8, ptr + 20);
      const uncompSize = readU32LE(u8, ptr + 24);
      const nameLen = readU16LE(u8, ptr + 28);
      const extraLen = readU16LE(u8, ptr + 30);
      const commentLen = readU16LE(u8, ptr + 32);
      const localOff = readU32LE(u8, ptr + 42);
      const name = utf8DecodeBytes(u8.subarray(ptr + 46, ptr + 46 + nameLen)).replace(/\\/g, "/");
      ptr += 46 + nameLen + extraLen + commentLen;

      if (localOff + 30 > u8.length || readU32LE(u8, localOff) !== 0x04034b50) {
        throw new Error(`Invalid ZIP Local File Header for "${name}"`);
      }
      const lNameLen = readU16LE(u8, localOff + 26);
      const lExtraLen = readU16LE(u8, localOff + 28);
      const dataStart = localOff + 30 + lNameLen + lExtraLen;
      const dataEnd = dataStart + compSize;
      if (dataEnd > u8.length) {
        throw new Error(`Truncated ZIP entry payload for "${name}"`);
      }

      const rawSlice = u8.subarray(dataStart, dataEnd);
      let data;
      if (method === 0) {
        data = rawSlice.slice();
      } else if (method === 8) {
        data = inflateRawBytes(rawSlice);
      } else {
        throw new Error(`Unsupported ZIP compression method (${method}) for "${name}"`);
      }

      if (data.length !== uncompSize) {
        throw new Error(`ZIP size mismatch for "${name}" (expected ${uncompSize}, got ${data.length})`);
      }
      const actualCrc = crc32Bytes(data);
      if (actualCrc !== expectedCrc) {
        throw new Error(`ZIP CRC-32 mismatch for "${name}" (expected 0x${expectedCrc.toString(16)}, got 0x${actualCrc.toString(16)})`);
      }

      const entry = {
        name,
        method,
        crc32: actualCrc,
        size: data.length,
        data,
        text() {
          return utf8DecodeBytes(this.data);
        },
      };
      entries.push(entry);
      byName.set(name, entry);
      byName.set(name.toLowerCase(), entry);
    }

    return {
      entries,
      byName,
      getBytes(name) {
        const hit = byName.get(name) || byName.get(String(name || "").toLowerCase());
        return hit ? hit.data : null;
      },
      getText(name) {
        const hit = byName.get(name) || byName.get(String(name || "").toLowerCase());
        return hit ? hit.text() : null;
      },
    };
  }

  function deterministicUuid(seed) {
    const bytes = utf8EncodeBytes(String(seed || "refi-qda"));
    const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
    const out = new Uint8Array(16);
    for (let r = 0; r < 4; r++) {
      let h = seeds[r] >>> 0;
      for (let i = 0; i < bytes.length; i++) {
        h ^= bytes[i] ^ ((r + 1) * 31);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      h ^= h >>> 16;
      h = Math.imul(h, 0x7feb352d) >>> 0;
      h ^= h >>> 15;
      h = Math.imul(h, 0x846ca68b) >>> 0;
      h ^= h >>> 16;
      out[r * 4] = (h >>> 24) & 0xff;
      out[r * 4 + 1] = (h >>> 16) & 0xff;
      out[r * 4 + 2] = (h >>> 8) & 0xff;
      out[r * 4 + 3] = h & 0xff;
    }
    // RFC 4122 version 5 & variant 1 bits
    out[6] = (out[6] & 0x0f) | 0x50;
    out[8] = (out[8] & 0x3f) | 0x80;
    const hex = Array.from(out, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  }

  function escapeXml(str) {
    return stripFlowerGlyph(str == null ? "" : String(str))
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function unescapeXml(str) {
    return String(str == null ? "" : str)
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
        const cp = parseInt(h, 16);
        return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
      })
      .replace(/&#(\d+);/g, (_, d) => {
        const cp = parseInt(d, 10);
        return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
      })
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&gt;/g, ">")
      .replace(/&lt;/g, "<")
      .replace(/&amp;/g, "&");
  }

  function normalizeRefiColor(raw, fallback = "") {
    const s = String(raw || "").trim();
    if (!s) return fallback;
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toUpperCase();
    if (/^[0-9a-f]{6}$/i.test(s)) return `#${s.toUpperCase()}`;
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toUpperCase();
    }
    if (/^#[0-9a-f]{8}$/i.test(s)) {
      // Handle both #RRGGBBAA and #AARRGGBB (NVivo/Windows sometimes emits #FFRRGGBB)
      if (/^#FF[0-9a-f]{6}$/i.test(s)) return `#${s.slice(3, 9).toUpperCase()}`;
      return `#${s.slice(1, 7).toUpperCase()}`;
    }
    const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(s);
    if (rgb) {
      const toH = (v) => Math.max(0, Math.min(255, Number(v) || 0)).toString(16).padStart(2, "0");
      return `#${toH(rgb[1])}${toH(rgb[2])}${toH(rgb[3])}`.toUpperCase();
    }
    return fallback;
  }

  function formatRefiIsoDateTime(dateInput) {
    const d = dateInput instanceof Date && !Number.isNaN(dateInput.getTime())
      ? dateInput
      : typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())
      ? new Date(`${dateInput.trim()}T00:00:00Z`)
      : typeof dateInput === "string" && !Number.isNaN(Date.parse(dateInput))
      ? new Date(dateInput)
      : new Date();
    return d.toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  function resolveRefiActiveSlots(taxonomy) {
    const raw =
      taxonomy && Array.isArray(taxonomy.slots) && taxonomy.slots.length
        ? taxonomy.slots
        : Array.isArray(taxonomy) && taxonomy.length
        ? taxonomy
        : DEFAULT_SLOTS;
    const enabled = raw.filter((s) => s && s.enabled !== false && /^[1-9]$/.test(String(s.num)));
    const list = enabled.length ? enabled : raw.filter((s) => s && /^[1-9]$/.test(String(s.num)));
    return list.map((s) => ({
      num: String(s.num),
      hex: validHex(s.hex, "#38BDF8"),
      name: stripFlowerGlyph(s.name || `Slot ${s.num}`).trim() || `Slot ${s.num}`,
      label: stripFlowerGlyph(s.label || "").trim(),
      emoji: "●",
      enabled: s.enabled !== false,
    }));
  }

  function normalizeRefiInputItems(data = {}, opts = {}) {
    const src = data && typeof data === "object" ? data : {};
    const options = opts && typeof opts === "object" ? opts : {};
    const rawItems = Array.isArray(src.items)
      ? src.items
      : Array.isArray(data)
      ? data
      : [src];
    const taxonomy = options.taxonomy || src.taxonomy || resolveTaxonomy();
    const activeSlots = resolveRefiActiveSlots(taxonomy);
    const slotByNum = new Map(activeSlots.map((s) => [s.num, s]));
    for (const d of DEFAULT_SLOTS) {
      if (!slotByNum.has(d.num)) slotByNum.set(d.num, d);
    }
    const activeProfiles = normalizeResearchProfiles(options.activeProfiles || src.activeProfiles || []);

    const items = [];
    for (let idx = 0; idx < rawItems.length; idx++) {
      const it = rawItems[idx];
      if (!it || typeof it !== "object") continue;
      if (it.status === "error" || it.status === "skipped") continue;
      const plan = it.plan && typeof it.plan === "object" ? it.plan : {};
      const synthesis = it.synthesis && typeof it.synthesis === "object" ? it.synthesis : {};
      const highlights = Array.isArray(plan.highlights)
        ? plan.highlights
        : Array.isArray(it.highlights)
        ? it.highlights
        : [];
      const linkForFn =
        typeof it.linkFor === "function"
          ? it.linkFor
          : typeof options.linkFor === "function"
          ? options.linkFor
          : null;

      const connList =
        (Array.isArray(synthesis.projectConnectionsList) && synthesis.projectConnectionsList.length
          ? synthesis.projectConnectionsList
          : Array.isArray(plan.projectConnectionsList) && plan.projectConnectionsList.length
          ? plan.projectConnectionsList
          : synthesis.projectConnections
          ? [synthesis.projectConnections]
          : plan.projectConnections
          ? [plan.projectConnections]
          : []);

      // Map highlightId -> [{ profileId, projectTitle, lens }]
      const lensByHighlightId = new Map();
      for (const blk of connList) {
        if (!blk || !Array.isArray(blk.items)) continue;
        for (const conn of blk.items) {
          if (!conn || !conn.lens) continue;
          const ids = Array.isArray(conn.highlightIds) ? conn.highlightIds : [];
          for (const hid of ids) {
            const k = String(hid);
            if (!lensByHighlightId.has(k)) lensByHighlightId.set(k, []);
            lensByHighlightId.get(k).push({
              profileId: String(blk.profileId || ""),
              projectTitle: String(blk.projectTitle || "").trim(),
              lens: String(conn.lens || "").trim(),
            });
          }
        }
      }

      const rawSourceText =
        typeof it.sourceText === "string"
          ? it.sourceText
          : typeof plan.sourceText === "string"
          ? plan.sourceText
          : "";
      const hasPdfRects = highlights.some((h) => Array.isArray(h && h.rects) && h.rects.length > 0);
      const declaredKind = String(it.sourceKind || plan.sourceKind || it.kind || "").toLowerCase();
      const isTextNote =
        declaredKind === "markdown" ||
        declaredKind === "note" ||
        declaredKind === "text" ||
        (!hasPdfRects && Boolean(rawSourceText) && declaredKind !== "pdf");

      const pageTexts = Array.isArray(it.pageTexts)
        ? it.pageTexts
        : Array.isArray(plan.pageTexts)
        ? plan.pageTexts
        : Array.isArray(it.pages)
        ? it.pages.map((p) => ({
            pageIndex: p.pageIndex || 0,
            label: p.label != null ? String(p.label) : String((p.pageIndex || 0) + 1),
            text: typeof p.text === "string" ? p.text : pageDisplayText(p),
          }))
        : null;

      const title = stripFlowerGlyph(it.title || plan.title || `Source ${idx + 1}`).trim() || `Source ${idx + 1}`;
      const citekey = deriveCitekeyFromItem(it);
      const year = deriveYearFromItem(it);
      const pdfPath = String(it.pdfPath || it.path || it.filePath || "").trim();
      const baseUri = String(it.provenanceUri || it.zoteroUri || (pdfPath ? `[[${pdfPath}]]` : "")).trim();

      const resolveProvenanceUri = (h) => {
        if (h && h.zoteroUri) return String(h.zoteroUri).trim();
        if (h && h.linkUrl) return String(h.linkUrl).trim();
        if (h && h.provenanceUri) return String(h.provenanceUri).trim();
        if (linkForFn) {
          try {
            const u = linkForFn(h, it);
            if (u) return String(u).trim();
          } catch (_) {}
        }
        if (pdfPath) {
          const pNum = h && h.pageLabel ? String(h.pageLabel).replace(/^L/i, "") : h && typeof h.pageIndex === "number" ? String(h.pageIndex + 1) : "";
          return isTextNote
            ? `[[${pdfPath}]]`
            : pNum
            ? `[[${pdfPath}#page=${pNum}]]`
            : `[[${pdfPath}]]`;
        }
        return baseUri;
      };

      const resolveOrigin = (h) => {
        if (!h) return "AI";
        const explicit = String(h.codeOrigin || h.origin || "").trim().toLowerCase();
        if (explicit === "manual" || explicit === "human" || explicit === "researcher") return "Manual";
        if (explicit === "ai" || explicit === "llm" || explicit === "auto") return "AI";
        if (h.isManual === true || h.manual === true) return "Manual";
        return "AI";
      };

      items.push({
        idx,
        title,
        citekey,
        year,
        pdfPath,
        baseUri,
        isTextNote,
        sourceKind: isTextNote ? "text" : "pdf",
        sourceText: rawSourceText,
        pageTexts,
        thesis: stripFlowerGlyph(it.thesis || synthesis.thesis || "").trim(),
        audit: it.audit || plan.audit || null,
        highlights,
        lensByHighlightId,
        resolveProvenanceUri,
        resolveOrigin,
      });
    }

    return { items, taxonomy, activeSlots, slotByNum, activeProfiles };
  }

  function buildRefiCodebookEntries(activeSlots, activeProfiles = [], nsPrefix = "refi-qda") {
    const slotCodeGuids = new Map();
    const lensCodeGuids = new Map();
    const lines = [];

    for (const s of activeSlots) {
      const guid = deterministicUuid(`${nsPrefix}|code|slot|${s.num}|${s.name}`);
      slotCodeGuids.set(s.num, guid);
      const desc = s.label ? `Slot ${s.num}: ${s.label}` : `Slot ${s.num}`;
      lines.push(
        `      <Code guid="${guid}" name="${escapeXml(s.name)}" isCodable="true" color="${escapeXml(s.hex)}">`,
        `        <Description>${escapeXml(desc)}</Description>`,
        `      </Code>`
      );
    }

    for (const prof of activeProfiles) {
      if (!prof || prof.archived || prof.enabled === false) continue;
      const pName = stripFlowerGlyph(prof.name || prof.id || "Research Objective").trim();
      if (!pName) continue;
      const pHex = validHex(prof.color, DEFAULT_OBJECTIVE_COLOR);
      const pGuid = deterministicUuid(`${nsPrefix}|code|objective|${prof.id || pName}`);
      const pDescParts = ["[Research Objective]"];
      if (prof.objective) pDescParts.push(stripFlowerGlyph(prof.objective));
      if (prof.contextBrief) pDescParts.push(`Framework Brief: ${stripFlowerGlyph(prof.contextBrief)}`);
      const lenses = Array.isArray(prof.lensEntries) && prof.lensEntries.length
        ? prof.lensEntries
        : parseLensLines(prof.lenses || []);

      lines.push(
        `      <Code guid="${pGuid}" name="${escapeXml(`Objective: ${pName}`)}" isCodable="true" color="${escapeXml(pHex)}">`,
        `        <Description>${escapeXml(pDescParts.join(" "))}</Description>`
      );
      for (const l of lenses) {
        const lName = stripFlowerGlyph(l.name || "").trim();
        if (!lName) continue;
        const lGuid = deterministicUuid(`${nsPrefix}|code|lens|${prof.id || pName}|${lName}`);
        lensCodeGuids.set(`${String(prof.id || "")}::${lName.toLowerCase()}`, lGuid);
        lensCodeGuids.set(`::${lName.toLowerCase()}`, lGuid);
        lines.push(
          `        <Code guid="${lGuid}" name="${escapeXml(lName)}" isCodable="true" color="${escapeXml(pHex)}">`
        );
        if (l.description) {
          lines.push(`          <Description>${escapeXml(stripFlowerGlyph(l.description))}</Description>`);
        }
        lines.push(`        </Code>`);
      }
      lines.push(`      </Code>`);
    }

    return { xmlLines: lines, slotCodeGuids, lensCodeGuids };
  }

  function buildRefiQdaCodebookXML(
    taxonomy = null,
    { activeProfiles = [], origin = "Taxonomy PDF Triage", dateISO = "" } = {}
  ) {
    const activeSlots = resolveRefiActiveSlots(taxonomy || resolveTaxonomy());
    const normProfs = normalizeResearchProfiles(activeProfiles || []);
    const { xmlLines } = buildRefiCodebookEntries(activeSlots, normProfs);
    const out = [
      '<?xml version="1.0" encoding="utf-8"?>',
      `<CodeBook xmlns="${REFI_QDA_CODEBOOK_NS}" origin="${escapeXml(origin)}">`,
      "  <Codes>",
      ...xmlLines.map((ln) => ln.replace(/^  /, "")),
      "  </Codes>",
      "</CodeBook>",
    ];
    return out.join("\n") + "\n";
  }

  function findExactOrNormalizedSpan(haystack, needle, cursor = 0) {
    const src = String(haystack || "");
    const q = String(needle || "");
    if (!src || !q) return null;
    let idx = src.indexOf(q, Math.max(0, cursor));
    if (idx < 0 && cursor > 0) idx = src.indexOf(q);
    if (idx >= 0) return { start: idx, end: idx + q.length };

    // Case-insensitive exact-length fallback
    const lowerSrc = src.toLowerCase();
    const lowerQ = q.toLowerCase();
    idx = lowerSrc.indexOf(lowerQ, Math.max(0, cursor));
    if (idx < 0 && cursor > 0) idx = lowerSrc.indexOf(lowerQ);
    if (idx >= 0) return { start: idx, end: idx + q.length };

    // Whitespace-collapsed offset-mapped match
    const normChars = [];
    const normMap = [];
    let prevWs = false;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (/\s/.test(ch)) {
        if (!prevWs) {
          normChars.push(" ");
          normMap.push(i);
          prevWs = true;
        }
      } else {
        normChars.push(ch.toLowerCase());
        normMap.push(i);
        prevWs = false;
      }
    }
    const normSrc = normChars.join("");
    const normQ = q.replace(/\s+/g, " ").trim().toLowerCase();
    if (!normQ) return null;
    const nIdx = normSrc.indexOf(normQ);
    if (nIdx >= 0) {
      const start = normMap[nIdx];
      const endPosIdx = nIdx + normQ.length - 1;
      const end = (normMap[endPosIdx] != null ? normMap[endPosIdx] : start) + 1;
      return { start, end };
    }
    return null;
  }

  function boundingBoxForRects(rects) {
    if (!Array.isArray(rects) || !rects.length) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let count = 0;
    for (const r of rects) {
      if (!Array.isArray(r) || r.length < 4) continue;
      const x1 = Number(r[0]);
      const y1 = Number(r[1]);
      const x2 = Number(r[2]);
      const y2 = Number(r[3]);
      if (![x1, y1, x2, y2].every(Number.isFinite)) continue;
      minX = Math.min(minX, x1, x2);
      minY = Math.min(minY, y1, y2);
      maxX = Math.max(maxX, x1, x2);
      maxY = Math.max(maxY, y1, y2);
      count++;
    }
    if (!count) return null;
    return {
      firstX: Math.round(minX),
      firstY: Math.round(minY),
      secondX: Math.round(maxX),
      secondY: Math.round(maxY),
    };
  }

  /**
   * Builds a standards-compliant REFI-QDA 1.0 XML project (`project.qde`) +
   * UTF-8 `/sources/*.txt` companion files for NVivo, ATLAS.ti, MAXQDA, and Taguette.
   */
  function buildRefiQdaProject(data = {}, opts = {}) {
    const options = opts && typeof opts === "object" ? opts : {};
    const { items, activeSlots, slotByNum, activeProfiles } = normalizeRefiInputItems(data, options);
    const creationDateTime = formatRefiIsoDateTime(options.dateTime || options.dateISO || (data && data.dateISO));
    const origin = String(options.origin || "Taxonomy PDF Triage").trim();
    const projectName = stripFlowerGlyph(
      options.projectName ||
        options.scopeName ||
        (data && (data.scopeName || data.title)) ||
        (items.length === 1 ? items[0].title : "Taxonomy Triage QDA Project")
    ).trim() || "Taxonomy Triage QDA Project";

    // Optional coder identity (shared groups / multi-coder IRR exchange): users become
    // "Taxonomy PDF Triage (AI · ML)" / "Coder ML" so merged projects keep coder attribution.
    const coderId = String(options.coderId || "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12);
    const hasCoder = coderId.length >= 2;
    const aiUserId = hasCoder ? `tpt-ai-${coderId}` : "tpt-ai";
    const manualUserId = hasCoder ? `coder-${coderId}` : "tpt-manual";
    const aiUserName = hasCoder ? `Taxonomy PDF Triage (AI · ${coderId.toUpperCase()})` : "Taxonomy PDF Triage (AI)";
    const manualUserName = hasCoder ? `Coder ${coderId.toUpperCase()}` : "Researcher (Manual)";
    const aiUserGuid = deterministicUuid(`refi-qda|user|${aiUserId}`);
    const manualUserGuid = deterministicUuid(`refi-qda|user|${manualUserId}`);
    const { xmlLines: codeLines, slotCodeGuids, lensCodeGuids } = buildRefiCodebookEntries(
      activeSlots,
      activeProfiles,
      "refi-qda"
    );

    const sourceXmlBlocks = [];
    const noteXmlBlocks = [];
    const files = [];
    let pdfSourceCount = 0;
    let textSourceCount = 0;
    let pdfSelectionCount = 0;
    let textSelectionCount = 0;
    let noteCount = 0;

    const addNote = (seed, name, content, userGuid) => {
      const cleanContent = stripFlowerGlyph(content || "").trim();
      if (!cleanContent) return "";
      const nGuid = deterministicUuid(seed);
      noteCount++;
      noteXmlBlocks.push(
        `    <Note guid="${nGuid}" name="${escapeXml(name)}" creatingUser="${userGuid}" creationDateTime="${creationDateTime}" modifiedUser="${userGuid}" modifiedDateTime="${creationDateTime}">`,
        `      <PlainTextContent>${escapeXml(cleanContent)}</PlainTextContent>`,
        `    </Note>`
      );
      return nGuid;
    };

    const resolveTargetCodeGuids = (h, item) => {
      const targets = [];
      const sNum = String(h && h.slot != null ? h.slot : "1");
      const sGuid = slotCodeGuids.get(sNum);
      if (sGuid) targets.push(sGuid);
      if (h && h.secondarySlot) {
        const secGuid = slotCodeGuids.get(String(h.secondarySlot));
        if (secGuid && !targets.includes(secGuid)) targets.push(secGuid);
      }
      const linkedLenses = (h && h.id && item.lensByHighlightId.get(String(h.id))) || [];
      for (const ln of linkedLenses) {
        const lGuid =
          lensCodeGuids.get(`${ln.profileId}::${ln.lens.toLowerCase()}`) ||
          lensCodeGuids.get(`::${ln.lens.toLowerCase()}`);
        if (lGuid && !targets.includes(lGuid)) targets.push(lGuid);
      }
      return targets;
    };

    const renderCodingsAndNote = (indent, seedBase, targetGuids, noteGuid, userGuid) => {
      const out = [];
      for (let cIdx = 0; cIdx < targetGuids.length; cIdx++) {
        const cGuid = deterministicUuid(`${seedBase}|coding|${cIdx}|${targetGuids[cIdx]}`);
        out.push(
          `${indent}<Coding guid="${cGuid}" creatingUser="${userGuid}" creationDateTime="${creationDateTime}">`,
          `${indent}  <CodeRef targetGUID="${targetGuids[cIdx]}"/>`,
          `${indent}</Coding>`
        );
      }
      if (noteGuid) {
        out.push(`${indent}<NoteRef targetGUID="${noteGuid}"/>`);
      }
      return out;
    };

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const metaDescParts = [];
      if (item.citekey) metaDescParts.push(`Citekey: @${item.citekey}`);
      if (item.year) metaDescParts.push(`Year: ${item.year}`);
      if (item.baseUri) metaDescParts.push(`Provenance: ${item.baseUri}`);
      if (item.thesis) metaDescParts.push(`Core Thesis: ${item.thesis}`);
      const metaDesc = metaDescParts.join(" | ");

      // Pre-create rationale notes per highlight so PDFSelection and TextSource companion share NoteRefs cleanly
      const hlMeta = item.highlights.map((h, hIdx) => {
        const originLabel = item.resolveOrigin(h);
        const userGuid = originLabel === "Manual" ? manualUserGuid : aiUserGuid;
        const pageStr = String(h.pageLabel || (typeof h.pageIndex === "number" ? h.pageIndex + 1 : 1));
        const slotObj = slotByNum.get(String(h.slot)) || DEFAULT_SLOTS[0];
        const rawReason = stripFlowerGlyph(h.reason || h.comment || "").trim();
        const provenanceUri = item.resolveProvenanceUri(h);
        const noteBodyParts = [];
        if (rawReason) {
          const prefixed = originLabel === "AI" && !/^\[AI\]/i.test(rawReason) ? `[AI] ${rawReason}` : rawReason;
          noteBodyParts.push(prefixed);
        }
        if (provenanceUri) {
          noteBodyParts.push(`Provenance: ${provenanceUri}`);
        }
        const noteGuid = rawReason
          ? addNote(
              `refi-qda|note|${i}|${hIdx}|${h.id || hIdx}`,
              `${slotObj.name} (${item.citekey ? `@${item.citekey} ` : ""}p. ${pageStr})`,
              noteBodyParts.join("\n"),
              userGuid
            )
          : "";
        return {
          h,
          hIdx,
          originLabel,
          userGuid,
          pageStr,
          slotObj,
          rawReason,
          provenanceUri,
          noteGuid,
          targetGuids: resolveTargetCodeGuids(h, item),
        };
      });

      if (item.isTextNote) {
        // Markdown / Zotero Note -> <TextSource> with exact verbatim UTF-8 plain text + <PlainTextSelection>
        const srcGuid = deterministicUuid(`refi-qda|textsource|${i}|${item.title}|${item.citekey}`);
        const internalFile = `${srcGuid}.txt`;
        const cleanNoteBase = String(item.sourceText || "").replace(/\r\n/g, "\n");
        let finalText = cleanNoteBase;
        let cursor = 0;
        const selections = [];
        const fallbackBlocks = [];

        for (const m of hlMeta) {
          const excerpt = stripFlowerGlyph(m.h.text || m.h.quote || "").trim();
          if (!excerpt) continue;
          let span = null;
          if (
            typeof m.h.start === "number" &&
            typeof m.h.end === "number" &&
            m.h.start >= 0 &&
            m.h.end > m.h.start &&
            m.h.end <= cleanNoteBase.length &&
            cleanNoteBase.slice(m.h.start, m.h.end) === excerpt
          ) {
            span = { start: m.h.start, end: m.h.end };
          } else if (cleanNoteBase) {
            span = findExactOrNormalizedSpan(cleanNoteBase, excerpt, cursor);
          }

          if (span) {
            cursor = Math.max(cursor, span.end);
            selections.push({ meta: m, start: span.start, end: span.end, excerpt: cleanNoteBase.slice(span.start, span.end) });
          } else {
            fallbackBlocks.push({ meta: m, excerpt });
          }
        }

        if (fallbackBlocks.length) {
          const chunks = finalText ? [finalText.trimEnd(), "", "--- Coded Excerpts ---"] : [`Title: ${item.title}`];
          if (!finalText && metaDesc) chunks.push(metaDesc);
          let buf = chunks.join("\n");
          for (const fb of fallbackBlocks) {
            buf += `\n\n[${fb.meta.pageStr} | ${fb.meta.slotObj.name}]\n`;
            const start = buf.length;
            buf += fb.excerpt;
            const end = buf.length;
            selections.push({ meta: fb.meta, start, end, excerpt: fb.excerpt });
          }
          finalText = buf + "\n";
        } else if (!finalText.endsWith("\n")) {
          finalText += "\n";
        }

        files.push({ name: `sources/${internalFile}`, data: finalText });
        textSourceCount++;

        const block = [
          `    <TextSource guid="${srcGuid}" name="${escapeXml(item.title)}" plainTextPath="internal://${internalFile}" creatingUser="${aiUserGuid}" creationDateTime="${creationDateTime}" modifiedUser="${aiUserGuid}" modifiedDateTime="${creationDateTime}">`,
        ];
        if (metaDesc) {
          block.push(`      <Description>${escapeXml(metaDesc)}</Description>`);
        }
        for (const sel of selections) {
          const selGuid = deterministicUuid(`refi-qda|ptsel|${i}|${sel.meta.hIdx}|${sel.start}|${sel.end}`);
          const selName = `${sel.meta.slotObj.name} (${sel.meta.pageStr})`;
          textSelectionCount++;
          block.push(
            `      <PlainTextSelection guid="${selGuid}" name="${escapeXml(selName)}" startPosition="${sel.start}" endPosition="${sel.end}" creatingUser="${sel.meta.userGuid}" creationDateTime="${creationDateTime}" modifiedUser="${sel.meta.userGuid}" modifiedDateTime="${creationDateTime}">`,
            ...renderCodingsAndNote("        ", `refi-qda|ptsel|${i}|${sel.meta.hIdx}`, sel.meta.targetGuids, sel.meta.noteGuid, sel.meta.userGuid),
            `      </PlainTextSelection>`
          );
        }
        block.push(`    </TextSource>`);
        sourceXmlBlocks.push(block.join("\n"));
      } else {
        // PDF Source -> 1) <PDFSource> + <PDFSelection> mapped directly from verified PDF.js rects
        const pdfGuid = deterministicUuid(`refi-qda|pdfsource|${i}|${item.title}|${item.citekey}`);
        const relPdfPath = item.pdfPath
          ? `relative://${item.pdfPath.replace(/\\/g, "/").replace(/^\/+/, "")}`
          : `relative://${sanitizeFileName(item.title)}.pdf`;
        pdfSourceCount++;

        const pdfBlock = [
          `    <PDFSource guid="${pdfGuid}" name="${escapeXml(item.title)}" path="${escapeXml(relPdfPath)}" creatingUser="${aiUserGuid}" creationDateTime="${creationDateTime}" modifiedUser="${aiUserGuid}" modifiedDateTime="${creationDateTime}">`,
        ];
        if (metaDesc) {
          pdfBlock.push(`      <Description>${escapeXml(metaDesc)}</Description>`);
        }
        for (const m of hlMeta) {
          const bbox = boundingBoxForRects(m.h.rects);
          if (!bbox) continue;
          const page0 = Math.max(0, Math.round(Number(m.h.pageIndex || 0)));
          const selGuid = deterministicUuid(`refi-qda|pdfsel|${i}|${m.hIdx}|${page0}|${bbox.firstX}|${bbox.firstY}`);
          const excerpt = stripFlowerGlyph(m.h.text || m.h.quote || "").trim();
          const selName = `${m.slotObj.name} (p. ${m.pageStr})`;
          pdfSelectionCount++;
          pdfBlock.push(
            `      <PDFSelection guid="${selGuid}" name="${escapeXml(selName)}" page="${page0}" firstX="${bbox.firstX}" firstY="${bbox.firstY}" secondX="${bbox.secondX}" secondY="${bbox.secondY}" creatingUser="${m.userGuid}" creationDateTime="${creationDateTime}" modifiedUser="${m.userGuid}" modifiedDateTime="${creationDateTime}">`,
            `        <Description>${escapeXml(`p. ${m.pageStr}: ${excerpt}`)}</Description>`,
            ...renderCodingsAndNote("        ", `refi-qda|pdfsel|${i}|${m.hIdx}`, m.targetGuids, m.noteGuid, m.userGuid),
            `      </PDFSelection>`
          );
        }
        pdfBlock.push(`    </PDFSource>`);
        sourceXmlBlocks.push(pdfBlock.join("\n"));

        // 2) Companion <TextSource> transcript with 100% exact verbatim character offsets
        //    (ensures Taguette, QualCoder, and QDA tools without PDF-rect support import 100% of coded passages cleanly!)
        const txtGuid = deterministicUuid(`refi-qda|pdftranscript|${i}|${item.title}|${item.citekey}`);
        const internalFile = `${txtGuid}.txt`;
        const headerLines = [`Title: ${item.title}`];
        if (item.citekey) headerLines.push(`Citekey: @${item.citekey}`);
        if (item.year) headerLines.push(`Year: ${item.year}`);
        if (item.baseUri) headerLines.push(`Provenance: ${item.baseUri}`);
        if (item.thesis) headerLines.push(`Core Thesis: ${item.thesis}`);
        headerLines.push("----------------------------------------");

        let transcript = headerLines.join("\n");
        const companionSelections = [];

        if (Array.isArray(item.pageTexts) && item.pageTexts.length) {
          const pageOffsets = new Map();
          for (const pt of item.pageTexts) {
            const pIdx = Number(pt.pageIndex || 0);
            const pLbl = pt.label != null ? String(pt.label) : String(pIdx + 1);
            transcript += `\n\n[Page ${pLbl}]\n`;
            const pStart = transcript.length;
            const cleanPg = stripFlowerGlyph(pt.text || "").replace(/\r\n/g, "\n");
            transcript += cleanPg;
            pageOffsets.set(pIdx, { start: pStart, text: cleanPg });
          }
          const unmatched = [];
          for (const m of hlMeta) {
            const excerpt = stripFlowerGlyph(m.h.text || m.h.quote || "").trim();
            if (!excerpt) continue;
            const pgInfo = pageOffsets.get(Number(m.h.pageIndex || 0));
            const localSpan = pgInfo ? findExactOrNormalizedSpan(pgInfo.text, excerpt, 0) : null;
            if (localSpan && pgInfo) {
              companionSelections.push({
                meta: m,
                start: pgInfo.start + localSpan.start,
                end: pgInfo.start + localSpan.end,
              });
            } else {
              unmatched.push({ meta: m, excerpt });
            }
          }
          if (unmatched.length) {
            transcript += "\n\n--- Verified Coded Passages ---";
            for (const u of unmatched) {
              transcript += `\n\n[Page ${u.meta.pageStr} | ${u.meta.slotObj.name}]\n`;
              const start = transcript.length;
              transcript += u.excerpt;
              const end = transcript.length;
              companionSelections.push({ meta: u.meta, start, end });
            }
          }
        } else {
          for (const m of hlMeta) {
            const excerpt = stripFlowerGlyph(m.h.text || m.h.quote || "").trim();
            if (!excerpt) continue;
            transcript += `\n\n[Page ${m.pageStr} | Slot ${m.slotObj.num}: ${m.slotObj.name}]\n`;
            const start = transcript.length;
            transcript += excerpt;
            const end = transcript.length;
            companionSelections.push({ meta: m, start, end });
          }
        }
        transcript += "\n";

        files.push({ name: `sources/${internalFile}`, data: transcript });
        textSourceCount++;

        const txtBlock = [
          `    <TextSource guid="${txtGuid}" name="${escapeXml(`${item.title} (Coded Transcript)`)}" plainTextPath="internal://${internalFile}" creatingUser="${aiUserGuid}" creationDateTime="${creationDateTime}" modifiedUser="${aiUserGuid}" modifiedDateTime="${creationDateTime}">`,
        ];
        if (metaDesc) {
          txtBlock.push(`      <Description>${escapeXml(`Companion verbatim transcript for ${item.title}. ${metaDesc}`)}</Description>`);
        }
        for (const sel of companionSelections) {
          const selGuid = deterministicUuid(`refi-qda|pdfptsel|${i}|${sel.meta.hIdx}|${sel.start}|${sel.end}`);
          const selName = `${sel.meta.slotObj.name} (p. ${sel.meta.pageStr})`;
          textSelectionCount++;
          txtBlock.push(
            `      <PlainTextSelection guid="${selGuid}" name="${escapeXml(selName)}" startPosition="${sel.start}" endPosition="${sel.end}" creatingUser="${sel.meta.userGuid}" creationDateTime="${creationDateTime}" modifiedUser="${sel.meta.userGuid}" modifiedDateTime="${creationDateTime}">`,
            ...renderCodingsAndNote("        ", `refi-qda|pdfptsel|${i}|${sel.meta.hIdx}`, sel.meta.targetGuids, sel.meta.noteGuid, sel.meta.userGuid),
            `      </PlainTextSelection>`
          );
        }
        txtBlock.push(`    </TextSource>`);
        sourceXmlBlocks.push(txtBlock.join("\n"));
      }
    }

    const qdeLines = [
      '<?xml version="1.0" encoding="utf-8"?>',
      `<Project xmlns="${REFI_QDA_PROJECT_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" name="${escapeXml(projectName)}" origin="${escapeXml(origin)}" creatingUserGUID="${aiUserGuid}" creationDateTime="${creationDateTime}" modifiedUserGUID="${aiUserGuid}" modifiedDateTime="${creationDateTime}">`,
      "  <Users>",
      `    <User guid="${aiUserGuid}" name="${escapeXml(aiUserName)}" id="${aiUserId}"/>`,
      `    <User guid="${manualUserGuid}" name="${escapeXml(manualUserName)}" id="${manualUserId}"/>`,
      "  </Users>",
      "  <CodeBook>",
      "    <Codes>",
      ...codeLines,
      "    </Codes>",
      "  </CodeBook>",
      "  <Sources>",
      ...sourceXmlBlocks,
      "  </Sources>",
    ];
    if (noteXmlBlocks.length) {
      qdeLines.push("  <Notes>", ...noteXmlBlocks, "  </Notes>");
    }
    qdeLines.push(
      `  <Description>${escapeXml(`Exported by ${origin} (${items.length} document${items.length === 1 ? "" : "s"}, ${activeSlots.length} active taxonomy slots, ${pdfSelectionCount} PDF selections, ${textSelectionCount} plain-text selections).`)}</Description>`,
      "</Project>"
    );

    const projectQde = qdeLines.join("\n") + "\n";
    const allFiles = [{ name: "project.qde", data: projectQde }, ...files];

    return {
      projectName,
      creationDateTime,
      projectQde,
      files: allFiles,
      stats: {
        documentCount: items.length,
        codeCount: activeSlots.length,
        objectiveCodeCount: activeProfiles.filter((p) => p && !p.archived && p.enabled !== false).length,
        pdfSourceCount,
        textSourceCount,
        sourceCount: pdfSourceCount + textSourceCount,
        pdfSelectionCount,
        textSelectionCount,
        selectionCount: pdfSelectionCount + textSelectionCount,
        noteCount,
      },
    };
  }

  function exportRefiQdaQDPX(data = {}, opts = {}) {
    const proj = buildRefiQdaProject(data, opts);
    const zipDate = opts && opts.date instanceof Date
      ? opts.date
      : new Date(proj.creationDateTime);
    const bytes = buildZipBytes(proj.files, { date: zipDate });
    const dateISO = String((opts && opts.dateISO) || (data && data.dateISO) || proj.creationDateTime.slice(0, 10));
    const fileName = `${sanitizeFileName(proj.projectName)} (${dateISO}).qdpx`;
    return {
      bytes,
      projectQde: proj.projectQde,
      files: proj.files,
      stats: proj.stats,
      projectName: proj.projectName,
      fileName,
    };
  }

  function parseXmlAttributes(attrStr) {
    const attrs = {};
    const re = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = re.exec(String(attrStr || ""))) !== null) {
      const fullKey = m[1];
      const localKey = fullKey.includes(":") ? fullKey.split(":").pop() : fullKey;
      const val = unescapeXml(m[2] != null ? m[2] : m[3] != null ? m[3] : "");
      attrs[localKey] = val;
      attrs[localKey.toLowerCase()] = val;
    }
    return attrs;
  }

  /**
   * Parses a REFI-QDA 1.0 Codebook (`.qdc`) or Project (`project.qde`) XML document,
   * extracting hierarchical `<Code>` entries and mapping top-level codes into a
   * Taxonomy Note-Taker & Triage compatible `tnt-palette-v1` palette (slots 1..9).
   */
  function parseRefiQdaCodebookXML(xmlText) {
    const raw = String(xmlText || "").trim();
    if (!raw) throw new Error("Empty REFI-QDA XML input");

    // Extract root metadata
    const rootMatch = /<(?:[a-zA-Z0-9_-]+:)?(Project|CodeBook)\b([^>]*)>/i.exec(raw);
    if (!rootMatch) {
      throw new Error("Not a valid REFI-QDA XML document (missing <Project> or <CodeBook> root element)");
    }
    const rootTag = rootMatch[1];
    const rootAttrs = parseXmlAttributes(rootMatch[2]);
    const title = stripFlowerGlyph(rootAttrs.name || "REFI-QDA Codebook").trim() || "REFI-QDA Codebook";
    const origin = stripFlowerGlyph(rootAttrs.origin || "").trim();

    // Narrow to <Codes>...</Codes> when present so <Code> elsewhere cannot interfere
    const codesBlockMatch = /<(?:[a-zA-Z0-9_-]+:)?Codes\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?Codes\s*>/i.exec(raw);
    const scopeXml = codesBlockMatch ? codesBlockMatch[1] : raw;

    // Walk nested <Code> and <Description> tokens deterministically
    const tokenRe = /<(\/?)\s*(?:[a-zA-Z0-9_-]+:)?(Code|Description)\b([^>]*?)(\/?)>/gi;
    const stack = [];
    const topLevelCodes = [];
    let descOpen = null;
    let m;

    while ((m = tokenRe.exec(scopeXml)) !== null) {
      const isClose = m[1] === "/";
      const tag = m[2].toLowerCase();
      const attrRaw = m[3] || "";
      const isSelfClose = m[4] === "/";

      if (tag === "code") {
        if (!isClose) {
          const attrs = parseXmlAttributes(attrRaw);
          const node = {
            guid: attrs.guid || "",
            name: stripFlowerGlyph(attrs.name || "").trim(),
            color: normalizeRefiColor(attrs.color, ""),
            isCodable: String(attrs.iscodable || "true").toLowerCase() !== "false",
            description: "",
            children: [],
          };
          if (stack.length === 0) {
            topLevelCodes.push(node);
          } else {
            stack[stack.length - 1].children.push(node);
          }
          if (!isSelfClose) {
            stack.push(node);
          }
        } else if (stack.length > 0) {
          stack.pop();
        }
      } else if (tag === "description") {
        if (!isClose && !isSelfClose) {
          if (stack.length > 0) {
            descOpen = { node: stack[stack.length - 1], start: tokenRe.lastIndex };
          }
        } else if (isClose && descOpen) {
          const inner = scopeXml.slice(descOpen.start, m.index);
          if (!descOpen.node.description) {
            descOpen.node.description = stripFlowerGlyph(unescapeXml(inner)).trim();
          }
          descOpen = null;
        }
      }
    }

    if (!topLevelCodes.length) {
      throw new Error("No <Code> elements found in REFI-QDA codebook XML");
    }

    // Separate exported Objective wrapper codes (when present) from taxonomy slot codes
    const objectiveNodes = [];
    const taxonomyCandidates = [];
    for (const node of topLevelCodes) {
      const isObjWrapper =
        /^Objective:\s+/i.test(node.name) ||
        /^\[Research Objective\]/i.test(node.description || "");
      if (isObjWrapper) {
        objectiveNodes.push(node);
      } else {
        taxonomyCandidates.push(node);
      }
    }

    const candidates = taxonomyCandidates.length ? taxonomyCandidates : topLevelCodes;

    // Preserve explicit "Slot N:" numbering when re-importing a Triage-exported codebook;
    // otherwise map top-level colleague codes cleanly into slots 1..9 in document order.
    const slotAssignments = new Map();
    const unnumbered = [];
    for (const node of candidates) {
      const slotHint = /^Slot\s+([1-9])\s*[:\-–—]\s*(.*)$/i.exec(node.description || "");
      if (slotHint && !slotAssignments.has(slotHint[1])) {
        slotAssignments.set(slotHint[1], {
          node,
          cleanedDesc: slotHint[2].trim(),
        });
      } else {
        unnumbered.push({ node, cleanedDesc: node.description || "" });
      }
    }

    const overflowNames = [];
    let nextSlotNum = 1;
    for (const item of unnumbered) {
      while (nextSlotNum <= 9 && slotAssignments.has(String(nextSlotNum))) {
        nextSlotNum++;
      }
      if (nextSlotNum <= 9) {
        slotAssignments.set(String(nextSlotNum), item);
        nextSlotNum++;
      } else {
        overflowNames.push(item.node.name || "(unnamed)");
      }
    }

    const slots = [];
    const slotsMap = {};
    for (let n = 1; n <= 9; n++) {
      const k = String(n);
      const assigned = slotAssignments.get(k);
      if (!assigned) continue;
      const def = DEFAULT_SLOTS[n - 1] || DEFAULT_SLOTS[0];
      const hex = normalizeRefiColor(assigned.node.color, def.hex);
      const name = assigned.node.name || def.name;
      let label = assigned.cleanedDesc;
      if (!label && assigned.node.children.length) {
        label = `Sub-codes: ${assigned.node.children.map((c) => c.name).filter(Boolean).join(", ")}`;
      }
      if (!label) label = name;
      slotsMap[k] = { hex, name, label };
      slots.push({
        num: k,
        hex,
        name,
        label,
        emoji: "●",
        mark: def.mark || `hl-slot-${k}`,
        enabled: true,
        guid: assigned.node.guid || "",
        subCodes: assigned.node.children.map((c) => c.name).filter(Boolean),
      });
    }

    if (!slots.length) {
      throw new Error("Could not map any valid REFI-QDA codes into Taxonomy slots");
    }

    const objectives = objectiveNodes.map((objNode, idx) => {
      const cleanName = objNode.name.replace(/^Objective:\s*/i, "").trim() || `Objective ${idx + 1}`;
      const cleanDesc = (objNode.description || "").replace(/^\[Research Objective\]\s*/i, "").trim();
      const lenses = objNode.children
        .filter((c) => c && c.name)
        .map((c) => (c.description ? `${c.name}: ${c.description}` : c.name));
      return {
        id: objNode.guid || `refi_obj_${idx + 1}`,
        name: cleanName,
        enabled: true,
        color: normalizeRefiColor(objNode.color, DEFAULT_OBJECTIVE_COLOR),
        objective: cleanDesc,
        lenses,
      };
    });

    const rawPal = buildPaletteJSON(slots);
    for (const s of slots) {
      if (rawPal.slots[s.num]) rawPal.slots[s.num].enabled = true;
    }

    return {
      kind: "refi-qda-codebook",
      rootTag,
      title,
      origin,
      topLevelCodes,
      codes: candidates,
      palette: {
        slots,
        slotsMap,
        raw: rawPal,
      },
      objectives: objectives.length ? normalizeResearchProfiles(objectives) : [],
      totalTopLevelCodes: candidates.length,
      mappedCount: slots.length,
      overflowCount: overflowNames.length,
      overflowNames,
    };
  }

  function parseRefiQdaArchive(zipBytes) {
    const zip = readZipEntries(zipBytes);
    const xmlEntry =
      zip.entries.find((e) => /(?:^|\/)project\.qde$/i.test(e.name)) ||
      zip.entries.find((e) => /\.qdc$/i.test(e.name)) ||
      zip.entries.find((e) => /\.qde$/i.test(e.name)) ||
      zip.entries.find((e) => /\.xml$/i.test(e.name));
    if (!xmlEntry) {
      throw new Error("No REFI-QDA project.qde or .qdc codebook XML found inside archive");
    }
    const parsed = parseRefiQdaCodebookXML(xmlEntry.text());
    const sourceFileCount = zip.entries.filter((e) => /^sources\//i.test(e.name) && !e.name.endsWith("/")).length;
    return {
      ...parsed,
      kind: "refi-qda-archive",
      xmlEntryName: xmlEntry.name,
      archiveEntryCount: zip.entries.length,
      sourceFileCount,
    };
  }

  /**
   * Builds flat qualitative coded-excerpt rows ready for R, SPSS, Excel, or reflexive thematic analysis.
   */
  function buildCodedExcerptsRows(data = {}, opts = {}) {
    const { items, slotByNum } = normalizeRefiInputItems(data, opts);
    const rows = [];
    for (const item of items) {
      for (const h of item.highlights) {
        if (!h) continue;
        const excerpt = stripFlowerGlyph(h.text || h.quote || "").trim();
        if (!excerpt) continue;
        const slotNum = String(h.slot != null ? h.slot : "1");
        const slotObj = slotByNum.get(slotNum) || DEFAULT_SLOTS[0];
        const pageStr = String(h.pageLabel || (typeof h.pageIndex === "number" ? h.pageIndex + 1 : ""));
        const originLabel = item.resolveOrigin(h);
        const rawMemo = stripFlowerGlyph(h.reason || h.comment || "").replace(/^\[AI\]\s*/i, "").trim();
        const linkedLenses = (h.id && item.lensByHighlightId.get(String(h.id))) || [];
        const lensNote = linkedLenses.length
          ? `[Lens: ${linkedLenses.map((l) => l.lens).join(", ")}]`
          : "";
        const memo = [rawMemo, lensNote].filter(Boolean).join(" ").trim();
        rows.push({
          Source_Title: item.title,
          Citekey: item.citekey,
          Year: item.year,
          Page: pageStr,
          Slot_Num: slotNum,
          Slot_Name: slotObj.name || `Slot ${slotNum}`,
          Slot_Hex: validHex(slotObj.hex, "#38BDF8"),
          Code_Origin: originLabel,
          Verbatim_Excerpt: excerpt,
          Rationale_or_Memo: memo,
          Provenance_URI: item.resolveProvenanceUri(h),
        });
      }
    }
    return rows;
  }

  function formatCodedExcerptsCSV(
    dataOrRows,
    { delimiter = ",", includeHeader = true, includeBom = false, ...restOpts } = {}
  ) {
    const del = delimiter === "\t" ? "\t" : ",";
    const isPrebuiltRows =
      Array.isArray(dataOrRows) &&
      dataOrRows.length > 0 &&
      dataOrRows[0] &&
      typeof dataOrRows[0] === "object" &&
      Object.prototype.hasOwnProperty.call(dataOrRows[0], "Verbatim_Excerpt");
    const rows = isPrebuiltRows ? dataOrRows : buildCodedExcerptsRows(dataOrRows, restOpts);

    const lines = [];
    if (includeHeader) {
      lines.push(CODED_EXCERPTS_COLUMNS.map((c) => csvEscapeField(c, del)).join(del));
    }
    for (const r of rows) {
      if (!r || typeof r !== "object") continue;
      lines.push(
        CODED_EXCERPTS_COLUMNS.map((col) => csvEscapeField(r[col] != null ? r[col] : "", del)).join(del)
      );
    }
    const body = stripFlowerGlyph(lines.join("\n")) + "\n";
    return includeBom ? "\uFEFF" + body : body;
  }

  return {
    DEFAULT_SLOTS,
    DEFAULT_OBJECTIVE_COLOR,
    DEFAULT_GEMINI_MODEL,
    DEFAULT_ANTHROPIC_MODEL,
    GEMINI_MODEL_PRESETS,
    ANTHROPIC_MODEL_PRESETS,
    OPENAI_ENDPOINT_PRESETS,
    RESEARCH_OBJECTIVES_GUIDE,
    MIN_KEY_LEN,
    validHex,
    hexToRgb,
    isNearWhiteHex,
    formatSlotDotHTML,
    nearestEmoji,
    normalizeSlotEmoji,
    resolveTaxonomy,
    comparePalettes,
    parsePaletteJSON,
    buildPaletteJSON,
    parseLensLines,
    formatLensLines,
    normalizeProfileSources,
    normalizeResearchProfiles,
    buildFrameworkPrimerPrompt,
    parseFrameworkPrimerResponse,
    buildObjectivesJSON,
    parseObjectivesJSON,
    itemsFromTextContent,
    itemsFromZoteroPageData,
    normalizeKey,
    buildPageIndex,
    columnOrder,
    matchQuote,
    rectsForItems,
    textForItems,
    sortIndexFor,
    pageDisplayText,
    sanitizePromptPageText,
    findReferencesHeadingOffset,
    trimReferencesTail,
    isBibliographyPageText,
    hasReferencesHeadingInText,
    isNoiseHighlight,
    isLocalLLM,
    hasExtractableText,
    effectiveChunkOpts,
    chunkPages,
    buildPrompt,
    buildSynthesisPrompt,
    parseAndValidateSynthesis,
    buildGeminiRequest,
    extractGeminiText,
    buildAnthropicRequest,
    extractAnthropicText,
    buildOpenAIRequest,
    extractOpenAIText,
    listProviderModels,
    callLLM,
    parseLLMJson,
    runTriage,
    auditTriagePlan,
    escapeHtml,
    escapeMd,
    sanitizeFileName,
    SUMMARY_START,
    SUMMARY_END,
    VISUAL_BOOK_LINK_START,
    VISUAL_BOOK_LINK_END,
    upsertVisualBookLinkBanner,
    formatObsidianSummary,
    upsertSummaryBlock,
    formatZoteroSummaryHTML,
    formatTaxonomyCodebookMD,
    parseTaxonomyCodebookMD,
    formatResearchObjectiveMD,
    formatResearchObjectiveHTML,
    parseResearchObjectiveMD,
    formatMethodologyPackMD,
    parseMethodologyPack,
    formatBatchTriageReportMD,
    formatBatchTriageReportHTML,
    estimateBatchPreflight,
    LITERATURE_MATRIX_COLUMNS,
    READING_TIER_META,
    computeReadingTier,
    summarizePrismaScreening,
    formatPrismaScorecardMD,
    renderPrismaFlowSVG,
    extractLiteratureMatrixRow,
    formatLiteratureMatrixCSV,
    formatObsidianLiteratureBase,
    upsertFrontmatterProperties,
    formatNotebookLMPacketMD,
    buildWebAnnotation,
    buildZoteroVisualBookAttachment,
    parseZotLitIndexedKey,
    zoteroGetKeyInfo,
    zoteroGetItem,
    libPrefixFor,
    zoteroFindPdfAttachment,
    zoteroDownloadFile,
    zoteroCreateItems,
    zoteroUpsertVisualBookAttachment,
    zoteroListTaggedChildKeys,
    zoteroDeleteItems,
    MD_HIGHLIGHT_STYLES,
    MD_DENSITY_PRESETS,
    MD_LAYERED_MODES,
    scanProtectedMarkdownRanges,
    hasAIMarkdownHighlights,
    stripAIMarkdownHighlights,
    chunkMarkdownForTriage,
    buildMarkdownCodingPrompt,
    parseMarkdownCodingResponse,
    matchMarkdownSpans,
    applyMarkdownHighlights,
    markdownSpansToTriagePlan,
    runMarkdownTriage,
    BUILTIN_DISCIPLINE_PACKS,
    getBuiltinDisciplinePacks,
    getDisciplinePackById,
    buildDisciplinePackMarkdown,
    MILESTONE_THRESHOLDS,
    MILESTONE_APHORISMS,
    resolveTriageMilestone,
    buildPlaygroundSampleMarkdown,
    buildPlaygroundSampleZoteroHTML,
    renderAdvisorBriefHTML,
    DEFENSE_QA_ARCHETYPES,
    buildDefenseQAPrompt,
    parseAndValidateDefenseQA,
    buildOfflineDefenseQADeck,
    generateDefenseQADeck,
    formatDefenseQAMarkdown,
    formatDefenseQAAnkiTSV,
    REFI_QDA_PROJECT_NS,
    REFI_QDA_CODEBOOK_NS,
    CODED_EXCERPTS_COLUMNS,
    crc32Bytes,
    buildZipBytes,
    inflateRawBytes,
    readZipEntries,
    buildRefiQdaCodebookXML,
    buildRefiQdaProject,
    exportRefiQdaQDPX,
    parseRefiQdaCodebookXML,
    parseRefiQdaArchive,
    buildCodedExcerptsRows,
    formatCodedExcerptsCSV,
  };
});
