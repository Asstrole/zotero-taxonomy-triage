"use strict";

/**
 * Aporia Atelier — IRB-Safe Local Pseudonymization & Redaction Shield (Pure JS, Zero Dependencies)
 * - Strictly offline, zero network calls, zero regex lookbehinds, cross-realm safe.
 * - Local key file: _IRB_Key_Local_Only/pseudonyms.json (auto-blocked by MCP, Share Kits, Fleet Sync).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === "object") {
    root.AporiaIrbShieldCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CORE_VERSION = "1.0.0";
  const IRB_SCHEMA = "aporia-irb-shield-v1";
  const IRB_RECEIPT_SCHEMA = "aporia-irb-receipt-v1";
  const IRB_KEY_FOLDER = "_IRB_Key_Local_Only";
  const IRB_KEY_PATH = "_IRB_Key_Local_Only/pseudonyms.json";

  function fnv1aHex(str) {
    let h = 0x811c9dc5;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return ("00000000" + (h >>> 0).toString(16)).slice(-8);
  }

  function nfc(str) {
    const s = String(str == null ? "" : str);
    return typeof s.normalize === "function" ? s.normalize("NFC") : s;
  }

  function normalizeRealKey(str) {
    return nfc(str)
      .replace(/[\s_]+/g, " ")
      .trim()
      .replace(/[\u2018\u2019]/g, "'")
      .toLowerCase();
  }

  const WORD_CHAR_RE = /[\p{L}\p{N}]/u;
  const UNSPACED_SCRIPT_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}]/u;
  const TRAILING_SPACED_BOUNDARY = "(?:(?![\\p{L}\\p{N}])|(?=[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}]))";

  function codePointStrAt(str, idx) {
    if (idx < 0 || idx >= str.length) return "";
    const cp = str.codePointAt(idx);
    if (cp >= 0xdc00 && cp <= 0xdfff && idx > 0) {
      const prev = str.codePointAt(idx - 1);
      if (prev > 0xffff) return String.fromCodePoint(prev);
    }
    return String.fromCodePoint(cp);
  }

  function isSpacedWordCharAt(str, idx) {
    const ch = codePointStrAt(str, idx);
    if (!ch) return false;
    return WORD_CHAR_RE.test(ch) && !UNSPACED_SCRIPT_RE.test(ch);
  }

  function escapeRegex(s) {
    return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function buildRealPattern(real) {
    const clean = nfc(real).trim();
    const exactParts = clean
      .split(/[\s_]+/)
      .filter(Boolean)
      .map((part) => escapeRegex(part).replace(/['\u2018\u2019]/g, "['\\u2018\\u2019]?"));
    const exactPat = exactParts.join("[\\s_]+");
    const wordTokens = clean
      .replace(/['\u2018\u2019]/g, "")
      .split(/[\s_.\-"/\\,;:+]+/)
      .filter(Boolean);
    const wordTokensSplitApos = clean
      .split(/[\s_.\-'"\u2018\u2019/\\,;:+]+/)
      .filter(Boolean);
    const variants = [];
    if (exactPat) variants.push(exactPat);
    const addTokenVariant = (toks) => {
      if (toks.length < 2) return;
      const totalChars = toks.reduce((sum, t) => sum + t.length, 0);
      if (totalChars < 4) return;
      const pat = toks.map((w) => escapeRegex(w)).join("[\\s_.\\-'\"\\u2018\\u2019/\\\\,;:+]+");
      if (pat && !variants.includes(pat)) variants.push(pat);
    };
    addTokenVariant(wordTokens);
    addTokenVariant(wordTokensSplitApos);
    if (!variants.length) return "";
    return variants.length === 1 ? variants[0] : `(?:${variants.join("|")})`;
  }

  function isIrbKeyPath(relPath) {
    const norm = String(relPath || "").replace(/\\/g, "/").toLowerCase();
    return norm.indexOf("_irb_key_local_only") !== -1 || /(?:^|\/)pseudonyms\.json$/.test(norm);
  }

  const BAD_IRB_KEYS = new Set(["__proto__", "constructor", "prototype"]);

  function normalizePseudonymStore(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const list = [];
    const pushArr = (arr) => {
      if (Array.isArray(arr)) {
        for (let k = 0; k < arr.length; k++) list.push(arr[k]);
      }
    };
    const pushMapObj = (obj, invert) => {
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return;
      const keys = Object.keys(obj);
      for (let k = 0; k < keys.length; k++) {
        const keyName = keys[k];
        if (!keyName || BAD_IRB_KEYS.has(keyName.toLowerCase())) continue;
        const val = obj[keyName];
        if (val == null || typeof val === "object") continue;
        if (invert) {
          list.push({ real: String(val), pseudonym: String(keyName) });
        } else {
          list.push({ real: String(keyName), pseudonym: String(val) });
        }
      }
    };

    if (Array.isArray(raw)) {
      pushArr(raw);
    } else {
      pushArr(src.entries);
      pushArr(src.participants);
      pushArr(src.pseudonyms);
      if (Array.isArray(src.rules)) pushArr(src.rules);
      else pushMapObj(src.rules, false);
      if (Array.isArray(src.mappings)) pushArr(src.mappings);
      else pushMapObj(src.mappings, false);
      pushMapObj(src.realToPseudo, false);
      pushMapObj(src.pseudoToReal, true);
    }

    const seenReal = new Set();
    const entries = [];
    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      if (!row || typeof row !== "object") continue;
      if (row.enabled === false) continue;
      const pseudonym = String(row.pseudonym || row.pseudo || row.token || row.code || row.replacement || row.replace || "").trim();
      const category = String(row.category || "person").trim().toLowerCase();
      if (!pseudonym) continue;
      const rawVariants = [
        row.real,
        row.find,
        row.original,
        row.realName,
        row.pattern,
        row.match,
        ...(Array.isArray(row.aliases) ? row.aliases : []),
      ];
      for (let j = 0; j < rawVariants.length; j++) {
        const real = nfc(rawVariants[j] || "").trim();
        if (!real || real.length < 2 || BAD_IRB_KEYS.has(real.toLowerCase())) continue;
        const key = normalizeRealKey(real);
        if (!key || BAD_IRB_KEYS.has(key) || seenReal.has(key)) continue;
        seenReal.add(key);
        entries.push({ real, pseudonym, category });
      }
    }
    return {
      schema: IRB_SCHEMA,
      enabled: src.enabled !== false,
      peekRealNamesLocally: Boolean(src.peekRealNamesLocally),
      updatedAt: String(src.updatedAt || new Date().toISOString()),
      entries,
    };
  }

  function nextTokenFromUsedSet(used, category) {
    const cat = String(category || "person").toLowerCase();
    if (cat === "site" || cat === "org") {
      const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      for (let i = 0; i < 100; i++) {
        const suffix = i < letters.length ? letters[i] : String(i + 1);
        const tok = cat === "site" ? `[Site-${suffix}]` : `[Org-${i + 1}]`;
        if (!used.has(tok)) return tok;
      }
    }
    const prefix = cat === "email" ? "Email-" : cat === "phone" ? "Phone-" : "P";
    for (let n = 1; n <= 9999; n++) {
      const pad = n < 10 ? "0" + n : String(n);
      const tok = `[${prefix}${pad}]`;
      if (!used.has(tok)) return tok;
    }
    return `[${prefix}${Date.now()}]`;
  }

  function nextTokenForCategory(store, category) {
    const used = new Set(((store && store.entries) || []).map((e) => e.pseudonym));
    return nextTokenFromUsedSet(used, category);
  }

  function upsertMapping(store, real, pseudonym, category) {
    const norm = normalizePseudonymStore(store);
    const cleanReal = nfc(real || "").trim();
    if (!cleanReal || cleanReal.length < 2 || BAD_IRB_KEYS.has(cleanReal.toLowerCase())) return norm;
    const lower = normalizeRealKey(cleanReal);
    if (!lower || BAD_IRB_KEYS.has(lower)) return norm;
    const cat = String(category || "person").trim().toLowerCase() || "person";
    const tok = String(pseudonym || "").trim() || nextTokenForCategory(norm, cat);
    const idx = norm.entries.findIndex((e) => normalizeRealKey(e.real) === lower);
    if (idx >= 0) {
      norm.entries[idx] = { real: cleanReal, pseudonym: tok, category: cat };
    } else {
      norm.entries.push({ real: cleanReal, pseudonym: tok, category: cat });
    }
    norm.updatedAt = new Date().toISOString();
    return norm;
  }

  function removeMapping(store, real) {
    const norm = normalizePseudonymStore(store);
    const lower = normalizeRealKey(real || "");
    norm.entries = norm.entries.filter((e) => normalizeRealKey(e.real) !== lower);
    norm.updatedAt = new Date().toISOString();
    return norm;
  }

  function detectCandidateEntities(text, existingStore, opts) {
    const src = nfc(text || "");
    const store = normalizePseudonymStore(existingStore);
    const known = new Set(store.entries.map((e) => normalizeRealKey(e.real)));
    const usedTokens = new Set(store.entries.map((e) => e.pseudonym));
    const seen = new Set();
    const out = [];
    const pushCand = (real, category, reason) => {
      const clean = nfc(real || "").trim().replace(/\s+/g, " ");
      if (!clean || clean.length < 3) return;
      const lower = normalizeRealKey(clean);
      if (known.has(lower) || seen.has(lower)) return;
      seen.add(lower);
      const suggestedPseudonym = nextTokenFromUsedSet(usedTokens, category);
      usedTokens.add(suggestedPseudonym);
      out.push({
        real: clean,
        category,
        reason,
        suggestedPseudonym,
      });
    };

    // 1. Emails
    const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    let m;
    while ((m = emailRe.exec(src)) !== null) pushCand(m[0], "email", "Email address");

    // 2. Phone numbers (US/Intl)
    const phoneRe = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g;
    while ((m = phoneRe.exec(src)) !== null) pushCand(m[0], "phone", "Phone number");

    // 3. Titled human names (Dr., Prof., Ms., Mrs., Mr., Mx.) — Unicode letters, hyphens, apostrophes, single or multi-word surnames (zero lookbehinds)
    const titledRe = /(?:^|[^\p{L}\p{N}_])((?:Dr|Prof|Professor|Ms|Mrs|Mr|Mx)\.?[ \t]+[\p{Lu}][\p{L}'\u2019-]{1,32}(?:[ \t]+[\p{Lu}][\p{L}'\u2019-]{1,32}){0,2})(?=$|[^\p{L}\p{N}_])/gu;
    while ((m = titledRe.exec(src)) !== null) pushCand(m[1], "person", "Titled person name");

    // 4. Clinical / institutional / gallery site names — Unicode letters (zero lookbehinds)
    const siteRe = /(?:^|[^\p{L}\p{N}_])((?:St\.?[ \t]+[\p{Lu}][\p{L}'\u2019-]+|[\p{Lu}][\p{L}'\u2019-]+(?:[ \t]+[\p{Lu}][\p{L}'\u2019-]+){0,2})[ \t]+(?:Hospital|Clinic|Gallery|Museum|Foundation|University|Institute|Center|Centre|Archive))(?=$|[^\p{L}\p{N}_])/gu;
    while ((m = siteRe.exec(src)) !== null) pushCand(m[1], "site", "Institution / site name");

    // 5. Optional extra custom names (e.g. from local Ollama NER or user list)
    const extra = opts && Array.isArray(opts.extraEntities) ? opts.extraEntities : [];
    for (let i = 0; i < extra.length; i++) {
      const ex = extra[i];
      if (typeof ex === "string") pushCand(ex, "person", "Custom entity");
      else if (ex && ex.real) pushCand(ex.real, ex.category || "person", ex.reason || "NER candidate");
    }

    return out;
  }

  let _lastFlatSig = "";
  let _lastCompiled = null;

  function _compileStoreMatchers(norm) {
    const entries = norm.entries || [];
    if (!entries.length) return null;
    const sig = entries.map((e) => e.real + "\u0000" + e.pseudonym).join("\u0001");
    if (_lastCompiled && _lastFlatSig === sig) return _lastCompiled;
    const byReal = entries.slice().sort((a, b) => b.real.length - a.real.length);
    const realMap = new Map();
    const realParts = [];
    const fallbackEntries = [];
    for (let i = 0; i < byReal.length; i++) {
      const k = normalizeRealKey(byReal[i].real);
      if (!realMap.has(k)) {
        const pat = buildRealPattern(byReal[i].real);
        if (!pat) continue;
        const cleanReal = nfc(byReal[i].real).trim();
        const needsTrail = isSpacedWordCharAt(cleanReal, cleanReal.length - 1);
        realMap.set(k, byReal[i].pseudonym);
        realParts.push(needsTrail ? `(?:${pat})${TRAILING_SPACED_BOUNDARY}` : pat);
        fallbackEntries.push({
          rx: new RegExp("^(?:" + pat + ")$", "iu"),
          pseudonym: byReal[i].pseudonym,
        });
      }
    }
    const byPseudo = entries.slice().sort((a, b) => b.pseudonym.length - a.pseudonym.length);
    const pseudoMap = new Map();
    const pseudoParts = [];
    for (let i = 0; i < byPseudo.length; i++) {
      const k = byPseudo[i].pseudonym;
      if (!pseudoMap.has(k)) {
        pseudoMap.set(k, byPseudo[i].real);
        pseudoParts.push(escapeRegex(k));
      }
    }
    const compiled = {
      realRx: realParts.length ? new RegExp(realParts.join("|"), "giu") : null,
      realMap,
      fallbackEntries,
      pseudoRx: pseudoParts.length ? new RegExp(pseudoParts.join("|"), "g") : null,
      pseudoMap,
    };
    _lastFlatSig = sig;
    _lastCompiled = compiled;
    return compiled;
  }

  function scrubTextWithShield(text, store, opts) {
    const raw = String(text == null ? "" : text);
    const norm = normalizePseudonymStore(store);
    const force = Boolean(opts && opts.force);
    if ((!norm.enabled && !force) || !norm.entries.length || !raw) {
      return {
        text: raw,
        scrubbed: false,
        replacements: 0,
        matchedTokens: [],
        receipt: {
          schema: IRB_RECEIPT_SCHEMA,
          timestamp: new Date().toISOString(),
          replacementCount: 0,
          uniqueTokenCount: 0,
          outputDigest: fnv1aHex(raw),
        },
      };
    }
    const compiled = _compileStoreMatchers(norm);
    const src = nfc(raw);
    let out = src;
    let total = 0;
    const matched = new Set();
    if (compiled && compiled.realRx) {
      const rx = compiled.realRx;
      rx.lastIndex = 0;
      const chunks = [];
      let lastEnd = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        const match = m[0];
        const offset = m.index;
        if (!match) {
          rx.lastIndex = offset + 1;
          continue;
        }
        // Enforce Unicode word boundaries without lookbehinds (iOS/Safari safe);
        // skip boundary rejection for unspaced scripts (CJK/Thai/Lao/Khmer) and underscores.
        if (isSpacedWordCharAt(match, 0) && offset > 0 && isSpacedWordCharAt(src, offset - 1)) {
          const step = src.codePointAt(offset) > 0xffff ? 2 : 1;
          rx.lastIndex = offset + step;
          continue;
        }
        const afterIdx = offset + match.length;
        if (isSpacedWordCharAt(match, match.length - 1) && afterIdx < src.length && isSpacedWordCharAt(src, afterIdx)) {
          const step = src.codePointAt(offset) > 0xffff ? 2 : 1;
          rx.lastIndex = offset + step;
          continue;
        }
        const normKey = normalizeRealKey(match);
        let rep = compiled.realMap.get(normKey);
        if (rep === undefined && compiled.fallbackEntries) {
          for (let i = 0; i < compiled.fallbackEntries.length; i++) {
            if (compiled.fallbackEntries[i].rx.test(match)) {
              rep = compiled.fallbackEntries[i].pseudonym;
              break;
            }
          }
        }
        if (rep === undefined) rep = "[REDACTED]";
        chunks.push(src.slice(lastEnd, offset), rep);
        lastEnd = afterIdx;
        total++;
        matched.add(rep);
      }
      if (chunks.length) {
        chunks.push(src.slice(lastEnd));
        out = chunks.join("");
      }
    }
    return {
      text: out,
      scrubbed: total > 0,
      replacements: total,
      matchedTokens: Array.from(matched),
      receipt: {
        schema: IRB_RECEIPT_SCHEMA,
        timestamp: new Date().toISOString(),
        replacementCount: total,
        uniqueTokenCount: matched.size,
        outputDigest: fnv1aHex(out),
      },
    };
  }

  function unscrubTextForLocalPeek(text, store) {
    const raw = String(text == null ? "" : text);
    if (!raw) return raw;
    const norm = normalizePseudonymStore(store);
    if (!norm.entries.length) return raw;
    const compiled = _compileStoreMatchers(norm);
    if (!compiled || !compiled.pseudoRx) return raw;
    return raw.replace(compiled.pseudoRx, (m) => {
      const rep = compiled.pseudoMap.get(m);
      return rep !== undefined ? rep : m;
    });
  }

  function containsUnscrubbedRealEntities(text, store, opts) {
    const raw = String(text == null ? "" : text);
    if (!raw) return false;
    const res = scrubTextWithShield(raw, store, Object.assign({ force: true }, opts || {}));
    return Boolean(res && res.replacements > 0);
  }

  return {
    CORE_VERSION,
    IRB_SCHEMA,
    IRB_RECEIPT_SCHEMA,
    IRB_KEY_FOLDER,
    IRB_KEY_PATH,
    isIrbKeyPath,
    normalizePseudonymStore,
    nextTokenForCategory,
    upsertMapping,
    removeMapping,
    detectCandidateEntities,
    scrubTextWithShield,
    containsUnscrubbedRealEntities,
    unscrubTextForLocalPeek,
  };
});
