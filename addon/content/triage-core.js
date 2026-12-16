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
      const color = validHex(p.color, DEFAULT_OBJECTIVE_COLOR);
      const objective = String(p.objective || "").trim();
      const contextBrief = String(p.contextBrief || "").trim();
      const sources = normalizeProfileSources(p.sources);
      const lensEntries = parseLensLines(
        Array.isArray(p.lensEntries) && p.lensEntries.length ? p.lensEntries : p.lenses
      );
      const lenses = lensEntries.map((l) => l.name);
      out.push({ id, name, enabled, archived, color, objective, contextBrief, sources, lensEntries, lenses });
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
      temperature: 0.2,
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

  async function callLLM(cfg, prompt, http, opts = {}) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String(cfg && cfg.provider ? cfg.provider : "gemini").toLowerCase();
    const req =
      provider === "openai"
        ? buildOpenAIRequest(cfg, prompt)
        : provider === "anthropic"
        ? buildAnthropicRequest(cfg, prompt)
        : buildGeminiRequest(cfg, prompt);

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
        archived: norm.archived,
        color: norm.color,
        objective: norm.objective,
        contextBrief: norm.contextBrief,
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
        archived: norm.archived,
        color: norm.color,
        objective: norm.objective,
        contextBrief: norm.contextBrief,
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
        archived: p.archived,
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

    // 5. Fallback: Markdown Taxonomy legend table
    try {
      const pal = parseTaxonomyCodebookMD(s);
      if (pal && pal.slots && pal.slots.length) {
        return { kind: "palette", palette: pal, objectives: [], title: "Taxonomy Codebook" };
      }
    } catch (_) {}

    throw new Error("Could not recognize a valid Methodology Pack, Research Objective, Triage Report, or Taxonomy Palette in the supplied text.");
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
      pluginVersion: "1.10.0",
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
  };
});
