/* Taxonomy PDF Triage shared core (MIT). Pure JS; host injects http. */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.TaxonomyTriageCore = api;
})(function () {
  "use strict";

  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const MIN_KEY_LEN = 20;

  const DEFAULT_SLOTS = [
    { num: "1", id: "yellow",  emoji: "🟡", hex: "#FFD400", name: "Yellow",         label: "Noteworthy, Emphasis, Important, Directives",               mark: "hl-yellow" },
    { num: "2", id: "orange",  emoji: "🟠", hex: "#F19837", name: "Orange",         label: "Questions, Ethics, Conflict, Doubt, Ambiguity, Speculation", mark: "hl-orange" },
    { num: "3", id: "red",     emoji: "🔴", hex: "#FF6666", name: "Red",            label: "Reserved, Consequential Emphasis, Imperatives",             mark: "hl-red" },
    { num: "4", id: "green",   emoji: "🟢", hex: "#5FB236", name: "Green",          label: "Results, Findings, Assertions, Outcomes, Effects",          mark: "hl-green" },
    { num: "5", id: "blue",    emoji: "🔵", hex: "#2EA8E5", name: "Blue",           label: "Framework, Theories, Concepts, Variables, Terms",           mark: "hl-blue" },
    { num: "6", id: "violet",  emoji: "🟣", hex: "#9956BE", name: "Deep Violet",    label: "Purpose, Methods, Procedures, Research Questions, Hypotheses", mark: "hl-violet" },
    { num: "7", id: "magenta", emoji: "🌸", hex: "#E56EEE", name: "Bright Magenta", label: "Knowledge Gaps, Further Research",                          mark: "hl-magenta" },
    { num: "8", id: "gray",    emoji: "⚫", hex: "#7E8386", name: "Slate Gray",     label: "Manavelins, Literature Abstracts, Archival Context",        mark: "hl-gray" },
    { num: "9", id: "white",   emoji: "⚪", hex: "#FFFFFF", name: "Pure White",     label: "Crisp White Standout Emphasis",                             mark: "hl-white" },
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

  function nearestEmoji(hex) {
    const norm = validHex(hex, "");
    if (!norm) return "🏷️";
    const [r1, g1, b1] = hexToRgb(norm);
    let best = DEFAULT_SLOTS[0];
    let bestDist = Infinity;
    for (const s of DEFAULT_SLOTS) {
      const [r2, g2, b2] = hexToRgb(s.hex);
      const d = (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best.emoji;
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
        ? String(item.emoji).trim()
        : nearestEmoji(hex);
      slots.push({
        num,
        hex,
        name,
        label,
        emoji,
        enabled: enabledSet ? enabledSet.has(num) : true,
      });
    }
    return { source, slots };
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
      const objective = String(p.objective || "").trim();
      const rawLenses = Array.isArray(p.lenses)
        ? p.lenses
        : typeof p.lenses === "string"
        ? p.lenses.split(/[\n,]+/)
        : [];
      const lenses = rawLenses.map((x) => String(x || "").trim()).filter(Boolean);
      out.push({ id, name, objective, lenses });
    }
    return out;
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

  function splitColumnLines(page) {
    const items = page && Array.isArray(page.items) ? page.items : [];
    const lines = groupIntoLines(items);
    if (!lines.length) return { left: [], right: [], fullAbove: [], fullBelow: [], hasColumns: false };

    let mid;
    if (Array.isArray(page.view) && page.view.length >= 4 && page.view[2] > page.view[0]) {
      mid = (page.view[0] + page.view[2]) / 2;
    } else {
      const minX = Math.min(...lines.map((l) => l.x1));
      const maxX = Math.max(...lines.map((l) => l.x2));
      mid = (minX + maxX) / 2;
    }

    const left = [];
    const right = [];
    const full = [];
    for (const ln of lines) {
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

    const leftRange = left.length ? [Math.min(...left.map((l) => l.y1)), Math.max(...left.map((l) => l.y2))] : null;
    const rightRange = right.length ? [Math.min(...right.map((l) => l.y1)), Math.max(...right.map((l) => l.y2))] : null;
    const verticalOverlap = leftRange && rightRange && Math.min(leftRange[1], rightRange[1]) > Math.max(leftRange[0], rightRange[0]);
    const hasColumns = left.length >= 2 && right.length >= 2 && !!verticalOverlap;

    return { left, right, fullAbove, fullBelow, hasColumns };
  }

  function columnOrder(page) {
    const { left, right, fullAbove, fullBelow } = splitColumnLines(page);
    const out = [];
    for (const grp of [fullAbove, left, right, fullBelow]) {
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
    if (split.hasColumns) {
      const order = [];
      for (const grp of [split.fullAbove, split.left, split.right, split.fullBelow]) {
        for (const ln of grp) {
          for (const idx of ln.idxs) order.push(idx);
        }
      }
      return textForItems(items, order);
    }
    return textForItems(items, items.map((_, i) => i));
  }

  function effectiveChunkOpts(cfg, opts = {}) {
    const ppc = Math.max(1, Number(opts.pagesPerChunk) || 8);
    const ov = Math.max(0, opts.overlapPages != null ? Number(opts.overlapPages) : Number(opts.overlap ?? 1));
    const maxC = Math.max(500, Number(opts.maxCharsPerChunk != null ? opts.maxCharsPerChunk : opts.maxChars) || 60000);
    const maxPerPage = Math.max(1, Number(opts.maxPerPage) || 2);
    const isLocalOllama =
      cfg &&
      cfg.provider === "openai" &&
      /(?:localhost|127\.0\.0\.1|\[::1\]):11434\b/i.test(String(cfg.baseURL || ""));
    if (!isLocalOllama) {
      return { pagesPerChunk: ppc, overlapPages: ov, maxCharsPerChunk: maxC, maxPerPage };
    }
    const safePpc = Math.min(ppc, 3);
    const safeMaxC = Math.min(maxC, 10000);
    const safeOv = Math.min(ov, Math.max(0, safePpc - 1));
    return { pagesPerChunk: safePpc, overlapPages: safeOv, maxCharsPerChunk: safeMaxC, maxPerPage };
  }

  function chunkPages(pages, { pagesPerChunk = 8, overlap = 1, maxChars = 60000 } = {}) {
    const list = Array.isArray(pages) ? pages : [];
    if (!list.length) return [];
    const ppc = Math.max(1, Math.floor(pagesPerChunk));
    const ov = Math.max(0, Math.min(ppc - 1, Math.floor(overlap)));
    const budget = Math.max(500, Math.floor(maxChars));

    const prepared = list.map((p) => ({
      page: p,
      display: pageDisplayText(p),
    }));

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

  function buildPrompt(chunk, taxonomy, { maxPerPage = 2 } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    if (!activeSlots.length) {
      throw new Error("At least one taxonomy slot must be enabled");
    }

    const slotIds = activeSlots.map((s) => s.num);
    const catLines = activeSlots
      .map((s) => `- Slot "${s.num}" | ${s.name || "Slot " + s.num} | ${s.label || s.name}`)
      .join("\n");

    const system = [
      "You are an academic reading assistant performing an optional first-pass triage on PDF page text.",
      "Classify key passages using ONLY the user's active semantic taxonomy categories listed below:",
      catLines,
      "",
      "Strict rules:",
      "1. Copy quotes character-for-character verbatim from a single page's text below (1 to 3 sentences, 8 to 60 words). Do not use ellipses, do not paraphrase, and do not merge text across pages.",
      `2. Select at most ${Math.max(1, Number(maxPerPage) || 2)} highlights per page across all categories.`,
      `3. Use ONLY these exact slot IDs: ${slotIds.map((id) => `"${id}"`).join(", ")}.`,
      "4. Provide a concise reason (25 words or fewer) explaining why the quote fits that slot.",
      "5. Provide 1 to 3 synthesized takeaways per slot that actually has highlights, listing the exact `highlightIds` supporting each takeaway.",
      "6. Every highlight `id` must be a unique string (e.g. \"h1\", \"h2\").",
      "7. Return strictly valid JSON matching the requested schema.",
    ].join("\n");

    const pages = chunk && Array.isArray(chunk.pages) ? chunk.pages : [];
    const texts = chunk && Array.isArray(chunk.texts) ? chunk.texts : pages.map(pageDisplayText);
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
    const model = encodeURIComponent(String(cfg.model || "gemini-3.5-flash-lite").trim() || "gemini-3.5-flash-lite");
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
        maxOutputTokens: 8192,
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

  async function callLLM(cfg, prompt, http) {
    if (typeof http !== "function") throw new Error("http adapter is required");
    const provider = String(cfg && cfg.provider ? cfg.provider : "gemini").toLowerCase();
    const req = provider === "openai"
      ? buildOpenAIRequest(cfg, prompt)
      : buildGeminiRequest(cfg, prompt);

    let res;
    try {
      res = await http({
        url: req.url,
        method: req.method,
        headers: req.headers,
        body: req.body,
        responseType: "text",
      });
    } catch (e) {
      throw new Error(redactKey(e && e.message ? e.message : String(e), cfg && cfg.apiKey));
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
      throw new Error(`LLM request failed (${status}): ${redactKey(errMsg, cfg && cfg.apiKey)}`);
    }

    const outText = provider === "openai"
      ? extractOpenAIText(parsedJson)
      : extractGeminiText(parsedJson);
    if (!outText) {
      throw new Error("LLM returned an empty response");
    }
    return outText;
  }

  function parseLLMJson(text) {
    let s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const fence = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(s);
    if (fence) s = fence[1].trim();
    const first = s.indexOf("{");
    const last = s.lastIndexOf("}");
    if (first === -1 || last === -1 || last < first) {
      throw new Error("No JSON object found in LLM response");
    }
    const obj = JSON.parse(s.slice(first, last + 1));
    return {
      highlights: Array.isArray(obj.highlights) ? obj.highlights : [],
      takeaways: Array.isArray(obj.takeaways) ? obj.takeaways : [],
    };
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
    });

    const pageByNum = new Map();
    for (const p of pageList) {
      pageByNum.set((p.pageIndex || 0) + 1, p);
    }

    const highlights = [];
    const skipped = [];
    const verifiedById = new Map();
    const keptRangesByPage = new Map(); // pageIndex -> [{ start, end, order }]
    const takeawaysBySlot = new Map();
    let droppedTakeaways = 0;

    for (let k = 0; k < chunks.length; k++) {
      if (typeof isCancelled === "function" && isCancelled()) {
        throw new Error("Triage cancelled");
      }
      if (typeof onProgress === "function") {
        onProgress({ chunkIndex: k, totalChunks: chunks.length, pagesScanned: pageList.length });
      }
      const chunk = chunks[k];
      const prompt = buildPrompt(chunk, taxonomy, { maxPerPage: opts.maxPerPage });
      const raw = await llm(prompt, chunk);
      const parsed = parseLLMJson(raw);

      const idMap = new Map();
      const chunkPageSet = new Set(chunk.pages);

      for (const h of parsed.highlights) {
        if (!h || typeof h !== "object") continue;
        const slotNum = String(h.slot || "").trim();
        const quote = String(h.quote || "").trim();
        const claimedPageNum = Number(h.page) || 0;
        const rawId = String(h.id || "");
        const prefixedId = `c${k}_${rawId || String(highlights.length + skipped.length + 1)}`;

        if (!activeSlotMap.has(slotNum)) {
          skipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "disabled-or-unknown-slot" });
          continue;
        }
        if (normalizeKey(quote).length < MIN_KEY_LEN) {
          skipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "too-short" });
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
          skipped.push({ quote, page: claimedPageNum, slot: slotNum, reason: "not-verbatim" });
          continue;
        }

        const existingRanges = keptRangesByPage.get(matchedPage.pageIndex) || [];
        const isDup = existingRanges.some(
          (r) => r.order === matched.order && rangeOverlapRatio(r.start, r.end, matched.start, matched.end) >= 0.5
        );
        if (isDup) {
          skipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "duplicate" });
          continue;
        }

        const rects = rectsForItems(matchedPage.items, matched.itemIdxs);
        if (!rects.length) {
          skipped.push({ quote, page: matchedPage.pageIndex + 1, slot: slotNum, reason: "not-verbatim" });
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
        highlights.push(rec);
        verifiedById.set(prefixedId, rec);
        if (rawId) idMap.set(rawId, prefixedId);
      }

      for (const tw of parsed.takeaways) {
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
          const mapped = idMap.get(String(r)) || (verifiedById.has(`c${k}_${r}`) ? `c${k}_${r}` : null);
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

    return {
      pagesScanned: pageList.length,
      chunks: chunks.length,
      highlights,
      skipped,
      takeaways,
      stats: {
        verified: highlights.length,
        skipped: skipped.length,
        bySlot,
        droppedTakeaways,
      },
    };
  }

  // ── Conceptual Synthesis & Project Lens Grounding ─────────────────────────

  function buildSynthesisPrompt({ title = "Document", highlights = [], takeaways = [], taxonomy = null, activeProfile = null } = {}) {
    const activeSlots = (taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [])
      .filter((s) => s.enabled !== false);
    const slotIds = activeSlots.length ? activeSlots.map((s) => String(s.num)) : ["1"];
    const slotDesc = activeSlots
      .map((s) => `- Slot "${s.num}": ${s.name}${s.label ? " — " + s.label : ""}`)
      .join("\n");

    const hasProfile = !!(
      activeProfile &&
      typeof activeProfile === "object" &&
      (String(activeProfile.objective || "").trim() || (Array.isArray(activeProfile.lenses) && activeProfile.lenses.length))
    );

    const sysLines = [
      "You are an academic synthesis assistant building a compact conceptual overview from ALREADY-VERIFIED paper highlights.",
      "Do NOT invent claims or quotes. Rely ONLY on the verified highlights and takeaways provided below.",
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

    if (hasProfile) {
      const pName = String(activeProfile.name || "Research Project").trim();
      const pObj = String(activeProfile.objective || "").trim();
      const pLenses = Array.isArray(activeProfile.lenses) ? activeProfile.lenses.filter(Boolean) : [];
      sysLines.push(
        `5. \`projectConnections\`: Map ONLY genuine, evidence-backed connections to the user's research profile "${pName}":`
      );
      if (pObj) sysLines.push(`   - Overarching Objective: ${pObj}`);
      if (pLenses.length) sysLines.push(`   - Analytical Lenses: ${pLenses.join(", ")}`);
      sysLines.push(
        "   - Every item in `projectConnections` MUST cite 1 or more exact `highlightIds` from the verified list below. Omit any lens that has no real textual support; return [] if nothing genuinely connects."
      );
    }

    const hlLines = (Array.isArray(highlights) ? highlights : []).slice(0, 40).map((h) => {
      const snippet = String(h.text || "").slice(0, 320);
      return `- [${h.id}] (slot "${h.slot}", p. ${h.pageLabel || "?"}): "${snippet}"${h.reason ? ` — Note: ${h.reason}` : ""}`;
    });
    const twLines = (Array.isArray(takeaways) ? takeaways : []).slice(0, 20).map((t) => {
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

    if (hasProfile) {
      properties.projectConnections = {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            lens: { type: "STRING" },
            text: { type: "STRING" },
            highlightIds: { type: "ARRAY", items: { type: "STRING" } },
          },
          required: ["lens", "text", "highlightIds"],
        },
      };
      required.push("projectConnections");
    }

    const jsonExample = hasProfile
      ? 'Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}],"projectConnections":[{"lens":"Methodology","text":"Grounded connection","highlightIds":["c0_h1"]}]}.'
      : 'Respond ONLY with a single valid JSON object: {"thesis":"...","diagramTitle":"...","nodes":[{"id":"n1","label":"Concept","sublabel":"detail","slot":"1"}],"edges":[{"from":"n1","to":"n2","label":"shapes"}]}.';

    return {
      system: sysLines.join("\n"),
      user: userParts.join("\n"),
      schema: { type: "OBJECT", properties, required },
      jsonExample,
    };
  }

  function parseAndValidateSynthesis(rawText, { highlights = [], taxonomy = null, activeProfile = null } = {}) {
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

    const hasProfile = !!(
      activeProfile &&
      typeof activeProfile === "object" &&
      (String(activeProfile.objective || "").trim() || (Array.isArray(activeProfile.lenses) && activeProfile.lenses.length))
    );

    const verifiedIdSet = new Set((Array.isArray(highlights) ? highlights : []).map((h) => String(h.id)));
    const validConns = [];
    let droppedConnections = 0;

    if (hasProfile && Array.isArray(obj.projectConnections)) {
      for (const item of obj.projectConnections) {
        if (!item || typeof item !== "object") continue;
        const text = String(item.text || "").replace(/\s+/g, " ").trim();
        if (!text) {
          droppedConnections++;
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
          droppedConnections++;
          continue;
        }
        const lens = String(item.lens || "Project Lens").replace(/\s+/g, " ").trim().slice(0, 48) || "Project Lens";
        validConns.push({ lens, text, highlightIds: validIds });
      }
    }

    const projectConnections =
      hasProfile && validConns.length
        ? { projectTitle: String(activeProfile.name || "Research Project").trim() || "Research Project", items: validConns }
        : null;

    return { thesis, diagram, projectConnections, droppedConnections };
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

  function formatObsidianSummary(plan, taxonomy, { title = "Document", linkFor = null, provider = "", model = "", dateISO = "", includeSlots = null, projectConnections = null, visualLinks = null } = {}) {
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

    const blocks = [
      SUMMARY_START,
      headerLines.join("\n"),
    ];

    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan.takeaways || []).filter((t) => {
        if (String(t.slot) !== String(s.num)) return false;
        return (t.highlightIds || []).some((id) => byId.has(id));
      });

      const headingLabel = s.label ? `${s.name} — ${s.label}` : s.name;
      const lines = [
        `> [!tnt-${s.num}]+ ${s.emoji} ${headingLabel} (${slotHl.length})`,
      ];

      if (slotTw.length) {
        lines.push("> **Takeaways**");
        for (const tw of slotTw) {
          const links = (tw.highlightIds || [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((h) => mkLink(h));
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

    const projConn = projectConnections || (plan && plan.projectConnections) || null;
    if (projConn && Array.isArray(projConn.items) && projConn.items.length) {
      const validItems = projConn.items
        .map((it) => {
          const validLinks = (Array.isArray(it.highlightIds) ? it.highlightIds : [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((h) => mkLink(h));
          if (!validLinks.length) return null;
          return { lens: it.lens || "Project Lens", text: it.text, links: validLinks };
        })
        .filter(Boolean);
      if (validItems.length) {
        const pTitle = String(projConn.projectTitle || "Research Objectives").trim();
        const objLines = [`> [!tnt-objective]+ 🎯 Why It Matters — ${pTitle}`];
        for (const item of validItems) {
          objLines.push(`> - **${item.lens}:** ${item.text} (${item.links.join(", ")})`);
        }
        blocks.push(objLines.join("\n"));
      }
    }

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

  function formatZoteroSummaryHTML(plan, taxonomy, { title = "Document", linkFor = null, provider = "", model = "", dateISO = "", includeSlots = null, projectConnections = null, visualLinks = null } = {}) {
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
        `<blockquote><h2><span style="background-color: ${escapeHtml(bannerBg)}"><span style="color: ${escapeHtml(normHex)}">${escapeHtml(s.emoji)} ${escapeHtml(headingLabel)} (${slotHl.length})</span></span></h2>`
      );

      if (slotTw.length) {
        parts.push("<ul>");
        for (const tw of slotTw) {
          const refLinks = (tw.highlightIds || [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((h) => {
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

    const projConn = projectConnections || (plan && plan.projectConnections) || null;
    if (projConn && Array.isArray(projConn.items) && projConn.items.length) {
      const validItems = projConn.items
        .map((it) => {
          const refLinks = (Array.isArray(it.highlightIds) ? it.highlightIds : [])
            .map((id) => byId.get(id))
            .filter(Boolean)
            .map((h) => {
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
        parts.push(
          `<blockquote><h2><span style="background-color: #eab30830"><span style="color: #D97706">🎯 Why It Matters — ${escapeHtml(pTitle)}</span></span></h2><ul>`
        );
        for (const item of validItems) {
          parts.push(
            `<li><p><strong>${escapeHtml(item.lens)}:</strong> ${escapeHtml(item.text)} ${item.refLinks.join(" ")}</p></li>`
          );
        }
        parts.push("</ul></blockquote>");
      }
    }

    parts.push("</div>");
    return parts.join("");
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

  return {
    DEFAULT_SLOTS,
    MIN_KEY_LEN,
    validHex,
    hexToRgb,
    nearestEmoji,
    resolveTaxonomy,
    parsePaletteJSON,
    buildPaletteJSON,
    normalizeResearchProfiles,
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
    effectiveChunkOpts,
    chunkPages,
    buildPrompt,
    buildSynthesisPrompt,
    parseAndValidateSynthesis,
    buildGeminiRequest,
    extractGeminiText,
    buildOpenAIRequest,
    extractOpenAIText,
    callLLM,
    parseLLMJson,
    runTriage,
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
  };
});
