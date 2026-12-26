"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../addon/content/triage-core.js");

function makeLinePage(pageIndex, label, lines, view = [0, 0, 612, 792]) {
  const tcItems = [];
  let y = 700;
  for (const ln of lines) {
    tcItems.push({
      str: ln.str,
      transform: [10, 0, 0, 10, ln.x ?? 54, ln.y ?? y],
      width: ln.width ?? ln.str.length * 5,
      height: 10,
      hasEOL: true,
    });
    y -= 13;
  }
  return {
    pageIndex,
    label: label ?? String(pageIndex + 1),
    view,
    items: core.itemsFromTextContent({ items: tcItems }),
  };
}

describe("triage-core", () => {
  it("normalizes ligatures, curly quotes, soft hyphens, and dashes in key space", () => {
    const k = core.normalizeKey("ﬁgure\u00ADs \u201Cself\u2013efficacy\u201D \u2018test\u2019 — flow");
    assert.equal(k, 'figures"selfefficacy"\'test\'flow');
  });

  it("matches a line-wrap hyphenated quote and returns 2 line rects + de-hyphenated text", () => {
    const page = makeLinePage(0, "101", [
      { str: "They often anchor the social trans-", x: 54, y: 700, width: 175 },
      { str: "formation of vacant urban lots into places.", x: 54, y: 687, width: 210 },
    ]);
    const m = core.matchQuote(page, "They often anchor the social transformation of vacant urban lots into places.");
    assert.ok(m);
    assert.equal(m.order, "native");
    const rects = core.rectsForItems(page.items, m.itemIdxs);
    assert.equal(rects.length, 2);
    assert.ok(rects[0][3] > rects[1][3], "top rect has larger y in PDF coordinates");
    const txt = core.textForItems(page.items, m.itemIdxs);
    assert.equal(txt, "They often anchor the social transformation of vacant urban lots into places.");
  });

  it("computes proportional x bounds on a mid-item partial match", () => {
    const full = "Alpha beta gamma delta epsilon zeta";
    // length = 35; "Alpha beta " = 11 chars; "gamma delta epsilon zeta" = 24 chars (key len 21 >= 20)
    const tc = {
      items: [
        { str: full, transform: [10, 0, 0, 10, 100, 700], width: 350, height: 10, hasEOL: true },
      ],
    };
    const page = {
      pageIndex: 0,
      label: "1",
      view: [0, 0, 612, 792],
      items: core.itemsFromTextContent(tc),
    };
    const quote = "gamma delta epsilon zeta";
    const m = core.matchQuote(page, quote);
    assert.ok(m);
    const rects = core.rectsForItems(page.items, m.itemIdxs);
    assert.equal(rects.length, 1);
    // starts at 100 + 350*(11/35) = 210; ends at 450
    assert.ok(Math.abs(rects[0][0] - 210) < 0.01, `expected x1=210, got ${rects[0][0]}`);
    assert.ok(Math.abs(rects[0][2] - 450) < 0.01, `expected x2=450, got ${rects[0][2]}`);
  });

  it("falls back to columnOrder when two-column lines are interleaved", () => {
    const tc = {
      items: [
        { str: "Left column first sentence starts", transform: [10, 0, 0, 10, 54, 700], width: 180, height: 10, hasEOL: true },
        { str: "Right column unrelated sentence one", transform: [10, 0, 0, 10, 318, 700], width: 180, height: 10, hasEOL: true },
        { str: "right here and continues cleanly.", transform: [10, 0, 0, 10, 54, 687], width: 180, height: 10, hasEOL: true },
        { str: "Right column continues over here.", transform: [10, 0, 0, 10, 318, 687], width: 180, height: 10, hasEOL: true },
      ],
    };
    const page = {
      pageIndex: 1,
      label: "102",
      view: [0, 0, 612, 792],
      items: core.itemsFromTextContent(tc),
    };
    const m = core.matchQuote(page, "Left column first sentence starts right here and continues cleanly.");
    assert.ok(m);
    assert.equal(m.order, "columns");
    const rects = core.rectsForItems(page.items, m.itemIdxs);
    assert.equal(rects.length, 2);
    assert.ok(rects.every((r) => r[2] < 306));
  });

  it("treats wide same-baseline gaps with hasEOL:false as column breaks", () => {
    const tc = {
      items: [
        { str: "Left line one starts cleanly", transform: [10, 0, 0, 10, 54, 700], width: 150, height: 10, hasEOL: false },
        { str: " ", transform: [10, 0, 0, 10, 204, 700], width: 0, height: 10, hasEOL: false },
        { str: "Right line one unrelated", transform: [10, 0, 0, 10, 318, 700], width: 150, height: 10, hasEOL: true },
        { str: "and continues on line two.", transform: [10, 0, 0, 10, 54, 687], width: 140, height: 10, hasEOL: false },
        { str: " ", transform: [10, 0, 0, 10, 194, 687], width: 0, height: 10, hasEOL: false },
        { str: "Right line two unrelated.", transform: [10, 0, 0, 10, 318, 687], width: 150, height: 10, hasEOL: true },
      ],
    };
    const page = {
      pageIndex: 1,
      label: "102",
      view: [0, 0, 612, 792],
      items: core.itemsFromTextContent(tc),
    };
    const m = core.matchQuote(page, "Left line one starts cleanly and continues on line two.");
    assert.ok(m);
    assert.equal(m.order, "columns");
    const rects = core.rectsForItems(page.items, m.itemIdxs);
    assert.equal(rects.length, 2);
    assert.ok(rects.every((r) => r[2] < 306));
  });

  it("treats wide same-baseline spaceAfter gaps in Zotero pageData chars as column breaks", () => {
    const mkRowChars = (leftStr, rightStr, y) => {
      const chars = [];
      for (let i = 0; i < leftStr.length; i++) {
        const isLast = i === leftStr.length - 1;
        chars.push({
          u: leftStr[i],
          rect: [54 + i * 5, y, 54 + (i + 1) * 5, y + 10],
          spaceAfter: isLast,
          lineBreakAfter: false,
        });
      }
      for (let i = 0; i < rightStr.length; i++) {
        const isLast = i === rightStr.length - 1;
        chars.push({
          u: rightStr[i],
          rect: [318 + i * 5, y, 318 + (i + 1) * 5, y + 10],
          spaceAfter: false,
          lineBreakAfter: isLast,
        });
      }
      return chars;
    };
    const chars = [
      ...mkRowChars("Left column row one starts here", "Right column row one text", 700),
      ...mkRowChars("and finishes cleanly on row two.", "Right column row two text.", 687),
    ];
    const page = {
      pageIndex: 1,
      label: "102",
      view: [0, 0, 612, 792],
      items: core.itemsFromZoteroPageData({ chars }),
    };
    const m = core.matchQuote(page, "Left column row one starts here and finishes cleanly on row two.");
    assert.ok(m);
    assert.equal(m.order, "columns");
    const rects = core.rectsForItems(page.items, m.itemIdxs);
    assert.equal(rects.length, 2);
    assert.ok(rects.every((r) => r[2] < 306));
  });

  it("returns null for fabricated or too-short quotes", () => {
    const page = makeLinePage(0, "1", [
      { str: "Observed participant trust increased across neighborhood plots.", x: 54, y: 700 },
    ]);
    assert.equal(core.matchQuote(page, "Observed composting doubled vegetable yields everywhere."), null);
    assert.equal(core.matchQuote(page, "trust increased"), null);
  });

  it("relocates quotes, drops duplicates, drops disabled slots, and drops orphaned takeaways in runTriage", async () => {
    const p1 = makeLinePage(0, "101", [
      { str: "Survey responses from 212 gardeners indicate weekly participation.", x: 54, y: 700 },
    ]);
    const p2 = makeLinePage(1, "102", [
      { str: "Theoretical framing draws on the concept of third places today.", x: 54, y: 700 },
      { str: "Gardeners named water access as the pressing practical constraint.", x: 54, y: 687 },
    ]);
    const taxonomy = core.resolveTaxonomy({ enabled: ["1", "4", "5"] });

    const plan = await core.runTriage({
      pages: [p1, p2],
      taxonomy,
      llm: async () => JSON.stringify({
        highlights: [
          { id: "h1", page: 1, slot: "4", quote: "Survey responses from 212 gardeners indicate weekly participation.", reason: "Main survey finding." },
          { id: "h2", page: 1, slot: "5", quote: "Theoretical framing draws on the concept of third places today.", reason: "Core theoretical frame." },
          { id: "h3", page: 1, slot: "4", quote: "Survey responses from 212 gardeners indicate weekly participation.", reason: "Duplicate quote." },
          { id: "h4", page: 2, slot: "9", quote: "Gardeners named water access as the pressing practical constraint.", reason: "Disabled slot." },
          { id: "h5", page: 2, slot: "1", quote: "short quote", reason: "Too short." },
          { id: "h6", page: 2, slot: "4", quote: "Fabricated claim not present anywhere in the document text.", reason: "Hallucinated." },
        ],
        takeaways: [
          { slot: "4", text: "Weekly participation shows measurable effect.", highlightIds: ["h1", "h6"] },
          { slot: "1", text: "Orphaned takeaway with no verified highlights.", highlightIds: ["h5", "h6"] },
        ],
      }),
    });

    assert.equal(plan.stats.verified, 2);
    assert.equal(plan.stats.skipped, 4);
    assert.equal(plan.stats.droppedTakeaways, 1);
    assert.equal(plan.takeaways.length, 1);
    assert.deepEqual(plan.takeaways[0].highlightIds, ["c0_h1"]);

    const h2 = plan.highlights.find((h) => h.slot === "5");
    assert.equal(h2.pageIndex, 1);
    assert.equal(h2.relocatedFrom, 1);

    const reasons = plan.skipped.map((s) => s.reason);
    assert.ok(reasons.includes("duplicate"));
    assert.ok(reasons.includes("disabled-or-unknown-slot"));
    assert.ok(reasons.includes("too-short"));
    assert.ok(reasons.includes("not-verbatim"));
  });

  it("resolves taxonomy from external slots, filters blank slots, falls back to built-in, and filters enabled", () => {
    const ext = [
      { num: "1", hex: "#112233", name: "Custom One", label: "Meaning One" },
      { num: "2", hex: "#445566", name: "", label: "" },
      { num: "3", hex: "badhex", name: "Broken", label: "Broken" },
    ];
    const taxExt = core.resolveTaxonomy({ external: ext, enabled: ["1"] });
    assert.equal(taxExt.source, "taxonomy-notetaker");
    assert.equal(taxExt.slots.length, 1);
    assert.equal(taxExt.slots[0].name, "Custom One");
    assert.equal(taxExt.slots[0].enabled, true);

    const taxBuiltin = core.resolveTaxonomy({ external: null, enabled: ["4", "5"] });
    assert.equal(taxBuiltin.source, "built-in");
    assert.equal(taxBuiltin.slots.length, 9);
    assert.equal(taxBuiltin.slots.find((s) => s.num === "4").enabled, true);
    assert.equal(taxBuiltin.slots.find((s) => s.num === "1").enabled, false);
  });

  it("round-trips full TNT Palette JSON schema cleanly", () => {
    const tntFull = {
      version: 1,
      prose: { enabled: true, color: "#B0B4BC", boldColor: "#D0D4DC" },
      backgroundAlpha: "80",
      underlineThickness: "2px",
      slots: {
        "1": { hex: "#FFD400", name: "Gold", label: "Primary claim" },
        "4": { hex: "#5FB236", name: "Emerald", label: "Empirical evidence" },
        soft: { hex: "#B0B4BC", name: "Soft Gray", label: "Ignored here" },
      },
    };
    const parsed = core.parsePaletteJSON(tntFull);
    assert.equal(parsed["1"].name, "Gold");
    assert.equal(parsed["4"].hex, "#5FB236");
    assert.equal(parsed.soft, undefined);

    const rebuilt = core.buildPaletteJSON([
      { num: "1", hex: parsed["1"].hex, name: parsed["1"].name, label: parsed["1"].label },
      { num: "4", hex: parsed["4"].hex, name: parsed["4"].name, label: parsed["4"].label },
    ]);
    assert.equal(rebuilt.version, 1);
    assert.equal(rebuilt.slots["4"].name, "Emerald");
  });

  it("builds prompts using only active custom slot names without leaking built-in names", () => {
    const tax = core.resolveTaxonomy({
      external: [{ num: "1", hex: "#123456", name: "Rhetoric", label: "Persuasive devices" }],
    });
    const page = makeLinePage(0, "1", [{ str: "Sample sentence on page one for prompt checking.", x: 54, y: 700 }]);
    const prompt = core.buildPrompt({ pages: [page], texts: [core.pageDisplayText(page)] }, tax);
    assert.ok(prompt.system.includes("Rhetoric"));
    assert.ok(prompt.system.includes("Persuasive devices"));
    assert.ok(!prompt.system.includes("Deep Violet"));
    assert.ok(prompt.user.includes("[[PAGE 1 | label 1]]"));
  });

  it("builds compliant Gemini and OpenAI-compatible requests and parses fenced JSON", () => {
    const prompt = { system: "Sys", user: "Usr", schema: { type: "OBJECT", properties: {} } };
    const gem = core.buildGeminiRequest({ apiKey: "AIzaSecretKey123", model: "gemini-2.5-flash" }, prompt);
    assert.equal(gem.url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent");
    assert.equal(gem.headers["x-goog-api-key"], "AIzaSecretKey123");
    assert.ok(!gem.body.includes("AIzaSecretKey123"));
    const gemBody = JSON.parse(gem.body);
    assert.equal(gemBody.generationConfig.responseMimeType, "application/json");

    const oaiNoKey = core.buildOpenAIRequest({ baseURL: "http://localhost:11434/v1/", model: "llama3.1", jsonMode: true }, prompt);
    assert.equal(oaiNoKey.url, "http://localhost:11434/v1/chat/completions");
    assert.equal(oaiNoKey.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(oaiNoKey.body).response_format, { type: "json_object" });

    const parsed = core.parseLLMJson("Here is JSON:\n```json\n{\"highlights\":[],\"takeaways\":[]}\n```");
    assert.deepEqual(parsed, { highlights: [], takeaways: [] });
  });

  it("chunks 40 pages with expected overlap and maxChars budget", () => {
    const pages = [];
    for (let i = 0; i < 40; i++) {
      pages.push(makeLinePage(i, String(i + 1), [{ str: `Page ${i + 1} `.repeat(20), x: 54, y: 700 }]));
    }
    const chunks = core.chunkPages(pages, { pagesPerChunk: 8, overlap: 1, maxChars: 60000 });
    assert.equal(chunks.length, 6);
    assert.equal(chunks[0].pages[chunks[0].pages.length - 1].pageIndex, chunks[1].pages[0].pageIndex);

    const tight = core.chunkPages(pages, { pagesPerChunk: 8, overlap: 1, maxChars: 600 });
    assert.ok(tight.length > 6);
    assert.ok(tight.every((c) => c.pages.length >= 1));
  });

  it("formats sortIndex, Obsidian callouts with idempotent upsert, and escaped Zotero HTML", () => {
    const sIdx = core.sortIndexFor(3, 42, [[54, 680, 200, 700]], [0, 0, 612, 792]);
    assert.match(sIdx, /^\d{5}\|\d{6}\|\d{5}$/);
    assert.equal(sIdx, "00003|000042|00092");

    const tax = core.resolveTaxonomy();
    const plan = {
      pagesScanned: 2,
      chunks: 1,
      highlights: [
        {
          id: "c0_h1",
          pageIndex: 0,
          pageLabel: "101",
          slot: "4",
          text: "Weekly participation increased trust <greatly> & measurably.",
          reason: "Direct empirical finding",
          rects: [[54, 680, 200, 700]],
          sortIndex: sIdx,
        },
      ],
      skipped: [{ quote: "bad", page: 1, slot: "4", reason: "not-verbatim" }],
      takeaways: [{ slot: "4", text: "Participation correlates with trust.", highlightIds: ["c0_h1"] }],
    };

    const md = core.formatObsidianSummary(plan, tax, {
      title: "Garden Study",
      linkFor: (h) => `[[study.pdf#page=${h.pageIndex + 1}|p. ${h.pageLabel}]]`,
      provider: "gemini",
      model: "gemini-2.5-flash",
      dateISO: "2026-12-13",
    });
    assert.ok(md.includes(core.SUMMARY_START));
    assert.ok(md.includes(core.SUMMARY_END));
    assert.ok(md.includes('> [!tnt-4]+ <span style="color: #5FB236;">●</span> Green — Results, Findings, Assertions, Outcomes, Effects (1)'));
    assert.ok(md.includes("[[study.pdf#page=1|p. 101]]"));

    const doc = "# Notes\n\n" + md + "\n\nTail";
    const md2 = core.formatObsidianSummary(plan, tax, {
      title: "Garden Study Updated",
      linkFor: (h) => `[[study.pdf#page=${h.pageIndex + 1}|p. ${h.pageLabel}]]`,
      provider: "gemini",
      model: "gemini-2.5-flash",
      dateISO: "2026-12-13",
    });
    const upserted = core.upsertSummaryBlock(doc, md2);
    assert.ok(upserted.includes("Garden Study Updated"));
    assert.equal(upserted.split(core.SUMMARY_START).length - 1, 1);

    const html = core.formatZoteroSummaryHTML(plan, tax, {
      title: "Study <1>",
      linkFor: (h) => `zotero://open-pdf/library/items/ATT1?page=${h.pageIndex + 1}`,
      provider: "gemini",
      model: "gemini-2.5-flash",
      dateISO: "2026-12-13",
    });
    assert.ok(html.includes("Study &lt;1&gt;"));
    assert.ok(html.includes("&lt;greatly&gt; &amp; measurably."));
    assert.ok(html.includes("zotero://open-pdf/library/items/ATT1?page=1"));
  });

  it("builds Zotero Web API annotation payloads and batches requests cleanly", async () => {
    const slot = core.DEFAULT_SLOTS[3];
    const ann = core.buildWebAnnotation(
      {
        text: "Matched text",
        reason: "Why it matters",
        pageLabel: "101",
        sortIndex: "00000|000010|00092",
        pageIndex: 0,
        rects: [[54, 690, 200, 700]],
      },
      slot,
      { parentKey: "ATT12345", tag: "#ai-first-pass", commentPrefix: true }
    );
    assert.equal(ann.itemType, "annotation");
    assert.equal(ann.parentItem, "ATT12345");
    assert.equal(ann.annotationColor, "#5fb236");
    assert.equal(ann.annotationComment, "[AI] Why it matters");
    assert.deepEqual(ann.tags, [{ tag: "#ai-first-pass" }]);

    assert.equal(core.libPrefixFor("999", "999"), "users/999");
    assert.equal(core.libPrefixFor("1", "999"), "users/999");
    assert.equal(core.libPrefixFor("0", "999"), "users/999");
    assert.equal(core.libPrefixFor("", "999"), "users/999");
    assert.equal(core.libPrefixFor("777", "999"), "groups/777");

    const calls = [];
    const fakeHttp = async (req) => {
      calls.push(req);
      if (req.method === "POST") {
        const arr = JSON.parse(req.body);
        const successful = {};
        arr.forEach((_, idx) => { successful[String(idx)] = { key: `K${calls.length}_${idx}` }; });
        return { status: 200, headers: {}, json: { successful } };
      }
      if (req.method === "GET" && req.url.includes("format=keys")) {
        return { status: 200, headers: { "last-modified-version": "42" }, text: "A1\nA2\n" };
      }
      if (req.method === "DELETE") {
        return { status: 204, headers: { "last-modified-version": "43" }, text: "" };
      }
      return { status: 200, headers: {}, json: {} };
    };

    const many = Array.from({ length: 120 }, (_, i) => ({ idx: i }));
    const created = await core.zoteroCreateItems(fakeHttp, { apiKey: "k", libPrefix: "users/1", items: many });
    assert.equal(Object.keys(created).length, 120);
    assert.equal(calls.filter((c) => c.method === "POST").length, 3);

    const listed = await core.zoteroListTaggedChildKeys(fakeHttp, { apiKey: "k", libPrefix: "users/1", attKey: "ATT1" });
    assert.deepEqual(listed, { keys: ["A1", "A2"], version: "42" });

    const delKeys = Array.from({ length: 55 }, (_, i) => `D${i}`);
    const deleted = await core.zoteroDeleteItems(fakeHttp, { apiKey: "k", libPrefix: "users/1", keys: delKeys, version: "42" });
    assert.equal(deleted, 55);
    const delCalls = calls.filter((c) => c.method === "DELETE");
    assert.equal(delCalls.length, 2);
    assert.equal(delCalls[0].headers["If-Unmodified-Since-Version"], "42");
    assert.equal(delCalls[1].headers["If-Unmodified-Since-Version"], "43");
  });

  it("handles Gemini thought parts, reasoning <think> blocks, colored Zotero <blockquote> boxes, and ZotLit indexedKeys", () => {
    const gemReq = core.buildGeminiRequest({ apiKey: "k", model: "gemini-2.5-flash" }, { system: "s", user: "u", schema: { type: "OBJECT" } });
    assert.equal(JSON.parse(gemReq.body).generationConfig.maxOutputTokens, 32768);

    const gemText = core.extractGeminiText({
      candidates: [
        {
          content: {
            parts: [
              { thought: true, text: "Internal reasoning about the paper..." },
              { text: "{\"highlights\":[],\"takeaways\":[]}" },
            ],
          },
        },
      ],
    });
    assert.equal(gemText, "{\"highlights\":[],\"takeaways\":[]}");

    const stripped = core.parseLLMJson("<think>reasoning here</think>\n{\"highlights\":[],\"takeaways\":[]}");
    assert.deepEqual(stripped, { highlights: [], takeaways: [] });

    assert.deepEqual(core.parseZotLitIndexedKey("ART2FULL"), { key: "ART2FULL", groupID: null });
    assert.deepEqual(core.parseZotLitIndexedKey("art2fullg4488267"), { key: "ART2FULL", groupID: "4488267" });
    assert.equal(core.parseZotLitIndexedKey("invalid"), null);

    const tax = core.resolveTaxonomy();
    const html = core.formatZoteroSummaryHTML(
      {
        pagesScanned: 1,
        chunks: 1,
        highlights: [
          { id: "c0_h1", pageIndex: 0, pageLabel: "1", slot: "4", text: "Empirical claim verified on page one.", reason: "Key finding" },
        ],
        skipped: [],
        takeaways: [{ slot: "4", text: "Confirmed result.", highlightIds: ["c0_h1"] }],
      },
      tax,
      { title: "Test", provider: "openai", model: "qwen2.5:7b", dateISO: "2026-12-13" }
    );
    assert.ok(html.includes('<blockquote><h2><span style="background-color: #5fb23630"><span style="color: #5FB236;">●</span> <span style="color: #5FB236">'));
    assert.ok(html.includes("</ul></blockquote>"));

    const ollamaOpts = core.effectiveChunkOpts(
      { provider: "openai", baseURL: "http://localhost:11434/v1" },
      { pagesPerChunk: 8, overlapPages: 1, maxCharsPerChunk: 60000, maxPerPage: 2 }
    );
    assert.equal(ollamaOpts.pagesPerChunk, 3);
    assert.equal(ollamaOpts.maxCharsPerChunk, 10000);
    const geminiOpts = core.effectiveChunkOpts(
      { provider: "gemini" },
      { pagesPerChunk: 8, overlapPages: 1, maxCharsPerChunk: 60000, maxPerPage: 2 }
    );
    assert.equal(geminiOpts.pagesPerChunk, 8);
    assert.equal(geminiOpts.maxCharsPerChunk, 60000);
  });

  it("strips top-margin running page numbers from two-column flow, cleans punctuation spacing, and skips reference pages", () => {
    const tc = {
      items: [
        { str: "Author et al.", transform: [9, 0, 0, 9, 60, 748], width: 55, height: 9, hasEOL: true },
        { str: "Left col top sentence opens the section cleanly.", transform: [10, 0, 0, 10, 60, 700], width: 220, height: 10, hasEOL: true },
        { str: "Left col second line continues right down here.", transform: [10, 0, 0, 10, 60, 686], width: 220, height: 10, hasEOL: true },
        { str: "The current review mainly focuses on cognitive", transform: [10, 0, 0, 10, 60, 64], width: 220, height: 10, hasEOL: true },
        { str: "181", transform: [9, 0, 0, 9, 545, 748], width: 15, height: 9, hasEOL: true },
        { str: "factors influencing general trust across domains.", transform: [10, 0, 0, 10, 320, 700], width: 220, height: 10, hasEOL: true },
        { str: "Trust , in this broad sense , promotes cooperation .", transform: [10, 0, 0, 10, 320, 686], width: 220, height: 10, hasEOL: true },
      ],
    };
    const page = {
      pageIndex: 1,
      label: "181",
      view: [0, 0, 603, 783],
      items: core.itemsFromTextContent(tc),
    };
    const disp = core.pageDisplayText(page);
    assert.ok(!disp.includes("cognitive 181 factors"), "running page number should not interleave mid-sentence");
    assert.ok(disp.includes("cognitive factors influencing general trust"));
    assert.ok(disp.includes("Trust, in this broad sense, promotes cooperation."));

    const m = core.matchQuote(page, "The current review mainly focuses on cognitive factors influencing general trust across domains.");
    assert.ok(m, "cross-column quote should match cleanly without stray header token");
    assert.equal(m.order, "columns");

    // Bibliography auto-skip test
    const bodyPage = (i) =>
      makeLinePage(i, String(i + 1), [
        { str: `Substantive empirical discussion on page ${i + 1} evaluating governance norms and trust.`, x: 54, y: 700 },
      ]);
    const refHeadPage = makeLinePage(4, "5", [
      { str: "Discussion and Future Directions examine ecological validity across urban communities.", x: 54, y: 700 },
      { str: "References", x: 54, y: 650 },
      { str: "Adams, R. (2021). Community trust. Journal of Ecology, 12(1), 1-14.", x: 54, y: 635 },
    ]);
    const pureRefPage = makeLinePage(5, "6", [
      { str: "Baker, T. (2019). Civic norms. https://doi.org/10.1000/a1", x: 54, y: 700 },
      { str: "Chen, L. (2020). Urban plots. https://doi.org/10.1000/a2", x: 54, y: 685 },
      { str: "Diaz, M. (2021). Shared gardens. https://doi.org/10.1000/a3", x: 54, y: 670 },
      { str: "Evans, K. (2022). Local rules. https://doi.org/10.1000/a4", x: 54, y: 655 },
      { str: "Foster, P. (2023). Trust scales. https://doi.org/10.1000/a5", x: 54, y: 640 },
      { str: "Gomez, S. (2024). Public parks. https://doi.org/10.1000/a6", x: 54, y: 625 },
    ]);
    const chunksSkip = core.chunkPages([bodyPage(0), bodyPage(1), bodyPage(2), bodyPage(3), refHeadPage, pureRefPage], {
      pagesPerChunk: 4,
      overlap: 1,
      maxChars: 24000,
      skipReferences: true,
    });
    const coveredIdxs = new Set(chunksSkip.flatMap((c) => c.pages.map((p) => p.pageIndex)));
    assert.ok(coveredIdxs.has(4), "page with prose before References heading must be kept");
    assert.ok(!coveredIdxs.has(5), "pure bibliography tail page must be skipped");
  });

  it("supports Anthropic Claude requests, live model listing, rich lens definitions, and framework primer prompts", async () => {
    const anthReq = core.buildAnthropicRequest(
      { apiKey: "sk-ant-secret", model: "claude-sonnet-5-5" },
      { system: "Sys", user: "Usr", jsonExample: '{"ok":true}' }
    );
    assert.equal(anthReq.url, "https://api.anthropic.com/v1/messages");
    assert.equal(anthReq.headers["x-api-key"], "sk-ant-secret");
    assert.equal(anthReq.headers["anthropic-version"], "2023-06-01");
    const anthBody = JSON.parse(anthReq.body);
    assert.equal(Object.prototype.hasOwnProperty.call(anthBody, "temperature"), false, "Anthropic requests omit deprecated temperature");
    assert.equal(core.extractAnthropicText({ content: [{ type: "text", text: '{"ok":true}' }] }), '{"ok":true}');

    // Auto-retry without temperature if any OpenAI/compatible model rejects temperature (HTTP 400)
    const seenBodies = [];
    const retryText = await core.callLLM(
      { provider: "openai", baseURL: "https://api.openai.com/v1", apiKey: "k", model: "o3-mini" },
      { system: "Sys", user: "Usr", jsonExample: '{"ok":true}' },
      async (req) => {
        seenBodies.push(JSON.parse(req.body));
        if (seenBodies.length === 1) {
          return { status: 400, json: { error: { message: "temperature is deprecated for this model" } } };
        }
        return { status: 200, json: { choices: [{ message: { content: '{"ok":true}' } }] } };
      },
      { maxRetries: 0 }
    );
    assert.equal(retryText, '{"ok":true}');
    assert.equal(seenBodies.length, 2);
    assert.equal(Object.prototype.hasOwnProperty.call(seenBodies[0], "temperature"), true);
    assert.equal(Object.prototype.hasOwnProperty.call(seenBodies[1], "temperature"), false);

    const gemModels = await core.listProviderModels(
      { provider: "gemini", apiKey: "k" },
      async () => ({
        status: 200,
        json: {
          models: [
            { name: "models/gemini-3.8-flash", displayName: "Gemini 3.8 Flash", supportedGenerationMethods: ["generateContent"] },
            { name: "models/gemini-3.8-flash-tts", displayName: "TTS", supportedGenerationMethods: ["generateContent"] },
          ],
        },
      })
    );
    assert.equal(gemModels.length, 1);
    assert.equal(gemModels[0].id, "gemini-3.8-flash");

    const oaiModels = await core.listProviderModels(
      { provider: "openai", baseURL: "http://localhost:11434/v1" },
      async () => ({ status: 200, json: { data: [{ id: "qwen2.5:7b" }, { id: "llama3.1" }] } })
    );
    assert.deepEqual(oaiModels.map((m) => m.id), ["qwen2.5:7b", "llama3.1"]);

    const profiles = core.normalizeResearchProfiles([
      {
        id: "p1",
        name: "Commons Governance",
        color: "#38bdf8",
        enabled: true,
        objective: "Evaluate institutional durability",
        contextBrief: "Ostrom's polycentric governance highlights nested local rules.",
        sources: [{ kind: "zotero-item", key: "ITEM0001", title: "Ostrom (1990)", excerpt: "Design principles..." }],
        lenses: "Institutional: Local rules and leases\nHybrid-Digital: Mediated participation without losing offline trust",
      },
    ]);
    assert.equal(profiles[0].color, "#38BDF8");
    assert.equal(profiles[0].lensEntries.length, 2);
    assert.equal(profiles[0].lensEntries[1].name, "Hybrid-Digital");
    assert.ok(profiles[0].lensEntries[1].description.includes("offline trust"));
    assert.deepEqual(profiles[0].lenses, ["Institutional", "Hybrid-Digital"]);
    assert.ok(core.formatLensLines(profiles[0].lensEntries).includes("Hybrid-Digital: Mediated"));

    const primerPrompt = core.buildFrameworkPrimerPrompt(profiles[0], [{ title: "Ostrom (1990)", text: "Long-enduring commons share eight design principles." }]);
    assert.ok(primerPrompt.user.includes("Ostrom (1990)"));
    const primerParsed = core.parseFrameworkPrimerResponse(
      JSON.stringify({
        contextBrief: "Polycentric governance relies on clear boundaries and local sanctioning.",
        suggestedLenses: [{ name: "Boundaries", description: "Clear resource membership and lease scope" }],
      })
    );
    assert.ok(primerParsed.contextBrief.includes("Polycentric"));
    assert.equal(primerParsed.suggestedLenses[0].name, "Boundaries");
  });

  it("retries transient HTTP 429/503 LLM errors with Retry-After, honors cancellation, and detects zero-text scanned PDFs", async () => {
    const prompt = { system: "Sys", user: "Usr", schema: { type: "OBJECT" } };
    const delays = [];
    const retries = [];
    let calls = 0;
    const out = await core.callLLM(
      { provider: "gemini", apiKey: "AIzaSecretRetryKey", model: "gemini-2.5-flash" },
      prompt,
      async () => {
        calls++;
        if (calls === 1) {
          return {
            status: 429,
            headers: { get: (k) => (String(k).toLowerCase() === "retry-after" ? "3" : "") },
            text: '{"error":{"message":"Quota exceeded"}}',
          };
        }
        if (calls === 2) {
          return { status: 503, headers: {}, text: '{"error":{"message":"Service temporarily unavailable"}}' };
        }
        return { status: 200, headers: {}, json: { candidates: [{ content: { parts: [{ text: '{"highlights":[],"takeaways":[]}' }] } }] } };
      },
      {
        maxRetries: 2,
        baseDelayMs: 50,
        sleep: async (ms) => { delays.push(ms); },
        onRetry: (info) => { retries.push(info); },
      }
    );
    assert.equal(calls, 3);
    assert.equal(out, '{"highlights":[],"takeaways":[]}');
    assert.equal(retries.length, 2);
    assert.equal(retries[0].status, 429);
    assert.equal(delays[0], 3000, "Retry-After: 3 should schedule 3000ms wait");
    assert.equal(retries[1].status, 503);
    assert.ok(delays[1] >= 100, "Second attempt should apply exponential backoff");

    // Non-retryable 400 fails immediately without retrying
    let badCalls = 0;
    await assert.rejects(
      () =>
        core.callLLM(
          { provider: "gemini", apiKey: "AIzaSecretBadKey" },
          prompt,
          async () => {
            badCalls++;
            return { status: 400, headers: {}, text: '{"error":{"message":"Invalid key AIzaSecretBadKey"}}' };
          },
          { maxRetries: 2, baseDelayMs: 10, sleep: async () => {} }
        ),
      (err) => err.message.includes("400") && !err.message.includes("AIzaSecretBadKey")
    );
    assert.equal(badCalls, 1);

    // Cancellation during retry backoff aborts cleanly
    let cancelled = false;
    await assert.rejects(
      () =>
        core.callLLM(
          { provider: "gemini", apiKey: "k" },
          prompt,
          async () => ({ status: 429, headers: {}, text: "rate limited" }),
          {
            maxRetries: 2,
            baseDelayMs: 100,
            isCancelled: () => cancelled,
            sleep: async () => { cancelled = true; },
          }
        ),
      /Triage cancelled/
    );

    // Zero-text scanned PDF detection & local provider check
    const emptyPages = [
      { pageIndex: 0, label: "1", view: [0, 0, 612, 792], items: [] },
      { pageIndex: 1, label: "2", view: [0, 0, 612, 792], items: [] },
    ];
    const scanCheck = core.hasExtractableText(emptyPages);
    assert.equal(scanCheck.hasText, false);
    assert.equal(scanCheck.totalChars, 0);
    assert.equal(scanCheck.nonEmptyPages, 0);

    const textPage = makeLinePage(0, "1", [
      { str: "Substantive scholarly findings from a multi-year longitudinal evaluation of governance.", x: 54, y: 700 },
    ]);
    const okCheck = core.hasExtractableText([textPage]);
    assert.equal(okCheck.hasText, true);
    assert.equal(okCheck.nonEmptyPages, 1);

    assert.equal(core.isLocalLLM({ provider: "openai", baseURL: "http://localhost:11434/v1" }), true);
    assert.equal(core.isLocalLLM({ provider: "openai", baseURL: "http://127.0.0.1:1234/v1" }), true);
    assert.equal(core.isLocalLLM({ provider: "openai", baseURL: "https://api.openai.com/v1" }), false);
    assert.equal(core.isLocalLLM({ provider: "gemini" }), false);

    // Truncated JSON salvage (e.g., Gemini MAX_TOKENS cut off mid-array)
    const truncated = `{
      "highlights": [
        {"id":"h1","page":1,"slot":"4","quote":"Survey responses from 212 gardeners confirm trust gains.","reason":"Key empirical finding"},
        {"id":"h2","page":2,"slot":"7","quote":"Future studies should test longitudinal durability.","reason":"Future direction"},
        {"id":"h3","page":2,"slot":"2","quote":"Incomplete truncated sentence`;
    const salvaged = core.parseLLMJson(truncated);
    assert.equal(salvaged.salvaged, true);
    assert.equal(salvaged.highlights.length, 2);
    assert.equal(salvaged.highlights[0].id, "h1");
    assert.equal(salvaged.highlights[1].slot, "7");

    // runTriage automatically retries once on completely broken chunk JSON
    let jsonTries = 0;
    const retryPlan = await core.runTriage({
      pages: [textPage],
      taxonomy: core.resolveTaxonomy(),
      llm: async () => {
        jsonTries++;
        if (jsonTries === 1) return '{"highlights": [BROKEN';
        return JSON.stringify({
          highlights: [
            { id: "h1", page: 1, slot: "4", quote: "Substantive scholarly findings from a multi-year longitudinal evaluation of governance.", reason: "Main finding" },
          ],
          takeaways: [],
        });
      },
    });
    assert.equal(jsonTries, 2);
    assert.equal(retryPlan.highlights.length, 1);
  });

  it("v1.5.1 hardening: multi-style bibliography, mid-page trim, boilerplate & noise guards, law-review safety, and prompt rules", async () => {
    // 1. Mid-page References trimming preserves concluding prose and drops trailing bibliography + subsequent MDPI/Chicago/AER pages
    const mkPage = (idx, text) => makeLinePage(idx, String(idx + 1), [{ str: text, x: 54, y: 700 }]);
    const mdpiPaper = [
      mkPage(0, "Introduction to coastal stewardship governance across twenty municipalities."),
      mkPage(1, "Methods included semi-structured interviews and longitudinal archival coding."),
      mkPage(2, "Findings reveal strong reciprocity among community watershed councils."),
      mkPage(3, "Discussion highlights how municipal bylaws shape civic durability. Future research should compare rural and urban cohorts.\nReferences\nGomez, Elena. 2020. Coastal Governance Today. Civic Press. Available online: https://example.org/a [CrossRef]\nPatel, Vikram. 2021. Water Commons Law. Harbor Review 14: 12-44."),
      mkPage(4, "Journal 2023, 12, 44 5 of 6\nChen, Thomas. 2019. Urban Streams. Policy Press. Available online: https://example.org/b [CrossRef]\nSilva, Clara. 2022. Municipal Charters. Civic Law 8: 90-112. Available online: https://example.org/c [CrossRef]\nOkafor, David. 2018. Shared Rivers. Press. Available online: https://example.org/d [CrossRef]\nKwon, Min. 2020. Civic Trusts. Press. Available online: https://example.org/e [CrossRef]"),
      mkPage(5, "Reproduced with permission of copyright owner. Further reproduction prohibited without permission."),
    ];
    const chunks = core.chunkPages(mdpiPaper, { pagesPerChunk: 2, overlap: 0, skipReferences: true });
    const keptNums = chunks.flatMap((c) => c.pages.map((p) => p.pageIndex + 1));
    assert.deepEqual(keptNums, [1, 2, 3, 4], "Should preserve p.4 conclusion above References and skip p.5 MDPI refs & p.6 copyright page");
    const p4PromptText = chunks.find((c) => c.pages.some((p) => p.pageIndex === 3)).texts.slice(-1)[0];
    assert.ok(p4PromptText.includes("Future research should compare rural and urban cohorts."), "Concluding body prose above References must stay intact");
    assert.ok(!p4PromptText.includes("Gomez, Elena. 2020."), "Trailing References block on p.4 must be trimmed from prompt");

    // 2. Law-review body pages with heavy footnote URLs MUST NOT false-positive as bibliography pages
    const lawPages = Array.from({ length: 10 }, (_, idx) =>
      mkPage(
        idx,
        `Substantive legal analysis on page ${idx + 1} evaluating municipal charter durability across jurisdictions. ` +
          "1. See Civic Report (2022), https://example.org/fn1. 2. See Harbor Commission, https://example.org/fn2. " +
          "3. See Municipal Review, https://example.org/fn3. 4. See Charter Archive, https://example.org/fn4. " +
          "5. See Public Ledger, https://example.org/fn5. 6. See Policy Brief, https://example.org/fn6."
      )
    );
    const lawChunks = core.chunkPages(lawPages, { pagesPerChunk: 4, overlap: 0, skipReferences: true });
    assert.equal(lawChunks.flatMap((c) => c.pages).length, 10, "Law-review pages with footnote URLs must all be kept");

    // 3. Boilerplate sanitization strips APA side-margin copyright, EBSCO/Wolters Kluwer disclaimer, and COI disclosures
    const dirtyApa =
      "This document is copyrighted by the American Psychological Association or one of its allied publishers. " +
      "This article is intended solely for the personal use of the individual user and is not to be disseminated broadly. " +
      "Empirical findings show that community trust rises with transparent budgeting. No potential conflict of interest was reported by the author(s).";
    const cleanedApa = core.sanitizePromptPageText(dirtyApa);
    assert.ok(!cleanedApa.includes("American Psychological Association"));
    assert.ok(!cleanedApa.includes("conflict of interest"));
    assert.ok(cleanedApa.includes("Empirical findings show that community trust rises"));

    const copyrightOnly =
      "Copyright of Municipal Law Journal is the property of Academic Legal Publishers and its content may not be copied or emailed. However, users may print, download, or email articles for individual use.";
    assert.equal(core.sanitizePromptPageText(copyrightOnly), "");

    // 4. Post-verification isNoiseHighlight blocks boilerplate, bib entries, numeric tables, and <6-word fragments while passing real APA stats
    assert.equal(core.isNoiseHighlight("This article is intended solely for the personal use of the individual user and is not to be disseminated broadly."), "boilerplate");
    assert.equal(core.isNoiseHighlight("No potential conflict of interest was reported by the author(s)."), "boilerplate");
    assert.equal(core.isNoiseHighlight("Gomez, Elena. 2020. Coastal Governance Today. Civic Press. Available online: https://example.org/a [CrossRef]"), "bibliography-entry");
    assert.equal(core.isNoiseHighlight("Condition Item CFA loading. 60. 73. 79. 50. 88. 90. 76. 74. 60. 98. 70. 82. 87. 79."), "numeric-table");
    assert.equal(core.isNoiseHighlight("Harbor Civic Signature Gallery."), "too-short");
    assert.equal(
      core.isNoiseHighlight("A one-way ANOVA yielded a significant effect of format on perceived legitimacy (M = 5.67, SD = 1.26 vs. M = 4.64, SD = 1.82, F(1, 218) = 24.33, p < .001)."),
      null,
      "Real APA statistical findings prose must pass isNoiseHighlight cleanly"
    );

    // 5. Pass 1 & Pass 2 prompt guardrails against slot quota bias and framework-concept bleed
    const tax = core.resolveTaxonomy();
    const p1 = core.buildPrompt(chunks[0], tax, { maxPerPage: 3 });
    assert.ok(p1.system.includes("NEVER force a quote into a category"), "Pass 1 prompt must forbid forced category quotas");
    assert.ok(p1.system.includes("Noteworthy/Emphasis"), "Pass 1 prompt must remind model to use all enabled slots naturally");

    const synPrompt = core.buildSynthesisPrompt({
      title: "Coastal Governance",
      highlights: [{ id: "c0_h1", slot: "4", pageLabel: "3", text: "Findings reveal strong reciprocity.", reason: "Main result" }],
      taxonomy: tax,
      activeProfile: {
        id: "p1",
        name: "Commons Lens",
        objective: "Evaluate institutional durability",
        lenses: ["Institutional", "Relational"],
      },
    });
    assert.ok(synPrompt.system.includes("STRICT CONCEPT BOUNDARY"), "Pass 2 prompt must enforce concept boundary guardrail");
    assert.ok(synPrompt.system.includes("RESPECT LENS DEFINITIONS"), "Pass 2 prompt must enforce anti-lexical-drift guardrail");
    assert.ok(synPrompt.system.includes("OMIT that lens rather than forcing"), "Pass 2 prompt must instruct honest omission");
  });

  it("v1.6.0: auto-heal thin chunks, deterministic self-auditor, deduped page links, embedded key/brief, codebooks, methodology packs & batch reports", async () => {
    const tax = core.resolveTaxonomy();
    // 1. Thin-chunk 1-shot auto-heal on dense >= 1800 char chunk
    const filler = "Empirical observations across coastal municipal cooperatives demonstrate durable stewardship norms and reciprocal accountability mechanisms across diverse socio-ecological settings. ".repeat(14);
    const targetSentence = "Community governance councils consistently outperformed private contractors in long-term watershed preservation metrics.";
    const densePage = makeLinePage(0, "1", [{ str: filler + " " + targetSentence, x: 54, y: 700 }]);
    let healCalls = 0;
    const healedPlan = await core.runTriage({
      pages: [densePage],
      taxonomy: tax,
      llm: async () => {
        healCalls++;
        if (healCalls === 1) {
          return JSON.stringify({
            highlights: [
              { id: "h1", page: 1, slot: "4", quote: "Paraphrased sentence one that is not verbatim in the text at all.", reason: "Paraphrased" },
              { id: "h2", page: 1, slot: "5", quote: "Paraphrased sentence two that also fails exact verbatim matching.", reason: "Paraphrased" },
            ],
            takeaways: [],
          });
        }
        return JSON.stringify({
          highlights: [
            { id: "h1", page: 1, slot: "4", quote: targetSentence, reason: "Key empirical outcome." },
          ],
          takeaways: [{ slot: "4", text: "Councils outperformed contractors.", highlightIds: ["h1"] }],
        });
      },
    });
    assert.equal(healCalls, 2, "Dense chunk with 0 verified + >=2 paraphrased candidates should trigger 1 auto-heal retry");
    assert.equal(healedPlan.stats.autoHealedChunks, 1);
    assert.equal(healedPlan.highlights.length, 1);

    // 2. Deterministic self-auditor detects gaps, skew, gap-slot drift & identical lens anchors
    const multiPages = Array.from({ length: 8 }, (_, idx) =>
      makeLinePage(idx, String(idx + 1), [
        { str: `Substantive empirical discussion on page ${idx + 1} `.repeat(15), x: 54, y: 700 },
      ])
    );
    const skewedPlan = {
      pagesScanned: 8,
      highlights: [
        { id: "h1", pageIndex: 0, pageLabel: "1", slot: "7", text: "ANOVA showed M = 5.4, SD = 1.1 across all experimental trials.", reason: "Result" },
        { id: "h2", pageIndex: 0, pageLabel: "1", slot: "7", text: "Participants completed a twelve-item survey instrument online.", reason: "Method" },
        { id: "h3", pageIndex: 0, pageLabel: "1", slot: "7", text: "Mean scores differed reliably between treatment groups.", reason: "Result" },
        { id: "h4", pageIndex: 7, pageLabel: "8", slot: "4", text: "The concluding synthesis confirms durable civic trust effects.", reason: "Finding" },
      ],
      skipped: [{ reason: "not-verbatim" }, { reason: "not-verbatim" }, { reason: "not-verbatim" }, { reason: "not-verbatim" }],
      stats: { verified: 4, skipped: 4, autoHealedChunks: 0 },
    };
    const profiles = core.normalizeResearchProfiles([
      {
        id: "obj_1",
        name: "Civic Governance Lens",
        enabled: true,
        color: "#FFD400",
        objective: "Examine institutional durability and trust in shared civic spaces.",
        contextBrief: "Institutional durability combines rule clarity, local accountability, and participatory legitimacy across urban commons.",
        lensEntries: [
          { name: "Institutional", description: "Formal bylaws and sanctioning structures" },
          { name: "Relational", description: "Neighbor reciprocity and social capital" },
          { name: "Adaptive", description: "Feedback capacity under ecological stress" },
        ],
      },
    ]);
    const synIdentical = {
      projectConnectionsList: [
        {
          profileId: "obj_1",
          projectTitle: "Civic Governance Lens",
          color: "#FFD400",
          items: [
            { lens: "Institutional", text: "Links to h1.", highlightIds: ["h1", "h2"] },
            { lens: "Relational", text: "Links to h1.", highlightIds: ["h1", "h2"] },
            { lens: "Adaptive", text: "Links to h1.", highlightIds: ["h1", "h2"] },
          ],
        },
      ],
    };
    const audit = core.auditTriagePlan(skewedPlan, { pages: multiPages, taxonomy: tax, synthesis: synIdentical, activeProfiles: profiles });
    assert.equal(audit.status, "warn");
    const codes = audit.warnings.map((w) => w.code);
    assert.ok(codes.includes("low-precision"), "Should warn on 50% precision");
    assert.ok(codes.includes("low-coverage"), "Should warn on 2/8 page coverage");
    assert.ok(codes.includes("page-gap"), "Should warn on 6-page gap pp.2-7");
    assert.ok(codes.includes("gap-slot-drift"), "Should flag 3 non-gap quotes in Knowledge Gaps slot");
    assert.ok(codes.includes("identical-lens-anchors"), "Should flag identical anchor set across 3 lenses");

    // 3. Embedded Color Key + Objective Brief + deduplicated page links in Obsidian & Zotero summary notes
    const mdSum = core.formatObsidianSummary(skewedPlan, tax, {
      title: "Watershed Study",
      provider: "gemini",
      model: "gemini-3.8-flash",
      projectConnectionsList: synIdentical.projectConnectionsList,
      includeTaxonomyKey: "bottom",
      includeObjectiveBrief: "top",
      activeProfiles: profiles,
      audit,
    });
    assert.ok(mdSum.includes("> [!tnt-objective]- 📋 Research Objective Brief — Civic Governance Lens"));
    assert.ok(mdSum.includes("> [!info]- 🎨 Color Taxonomy Key"));
    assert.ok(mdSum.includes("Institutional durability combines rule clarity"));
    // Both h1 & h2 are on page 1 -> deduplicated to a single "p. 1" (not "p. 1, p. 1")!
    assert.ok(mdSum.includes("(p. 1)"), "Should include p. 1 link");
    assert.ok(!mdSum.includes("(p. 1, p. 1)"), "Duplicate page references on same bullet must be deduplicated");

    const htmlSum = core.formatZoteroSummaryHTML(skewedPlan, tax, {
      title: "Watershed Study",
      projectConnectionsList: synIdentical.projectConnectionsList,
      includeTaxonomyKey: "top",
      includeObjectiveBrief: "bottom",
      activeProfiles: profiles,
      audit,
    });
    assert.ok(htmlSum.includes("🎨 Color Taxonomy Key"));
    assert.ok(htmlSum.includes("📋 Research Objective Brief — Civic Governance Lens"));
    assert.ok(!htmlSum.includes("(p. 1) (p. 1)"), "Duplicate HTML page links must be deduplicated");

    // 4. Round-trip Taxonomy Codebook MD (both JSON block and table-only fallback)
    const cbMd = core.formatTaxonomyCodebookMD(tax, { title: "Custom Codebook" });
    const parsedCb = core.parseTaxonomyCodebookMD(cbMd);
    assert.equal(parsedCb.slots.length, 9);
    const tableOnlyMd = cbMd.split("<details>")[0];
    const parsedTable = core.parseTaxonomyCodebookMD(tableOnlyMd);
    assert.equal(parsedTable.slots.length, 9, "Markdown table fallback without JSON block must parse all 9 slots");

    // 5. Round-trip Research Objective MD, HTML Note, and human-authored Markdown fallback
    const objMd = core.formatResearchObjectiveMD(profiles[0]);
    const reObjMd = core.parseResearchObjectiveMD(objMd);
    assert.equal(reObjMd.length, 1);
    assert.equal(reObjMd[0].name, "Civic Governance Lens");
    assert.equal(reObjMd[0].lensEntries.length, 3);
    assert.equal(reObjMd[0].color, "#FFD400");

    const objHtml = core.formatResearchObjectiveHTML(profiles[0]);
    const reObjHtml = core.parseResearchObjectiveMD(objHtml);
    assert.equal(reObjHtml.length, 1);
    assert.equal(reObjHtml[0].contextBrief, profiles[0].contextBrief);

    const noJsonObjMd = objMd.split("<details>")[0];
    const reHumanObj = core.parseResearchObjectiveMD(noJsonObjMd);
    assert.equal(reHumanObj.length, 1);
    assert.equal(reHumanObj[0].name, "Civic Governance Lens");
    assert.equal(reHumanObj[0].lensEntries.length, 3);

    // 6. Round-trip Unified Methodology Pack & Full Batch Triage Report (MD + HTML)
    const packMd = core.formatMethodologyPackMD({ taxonomy: tax, profiles, title: "Study Pack" });
    const parsedPack = core.parseMethodologyPack(packMd);
    assert.equal(parsedPack.kind, "methodology-pack");
    assert.equal(parsedPack.palette.slots.length, 9);
    assert.equal(parsedPack.objectives.length, 1);

    const reportInput = {
      scopeName: "Coastal Governance Batch",
      provider: "gemini",
      model: "gemini-3.8-flash",
      pluginVersion: "1.6.0",
      mode: "highlights+summary",
      layout: "bento",
      theme: "dark",
      elapsed: "02:14",
      taxonomy: tax,
      activeProfiles: profiles,
      items: [{ title: "Watershed Study", pagesScanned: 8, verified: 4, skipped: 4, noteCreated: true, visualsCreated: 2, bySlot: { 4: 1, 7: 3 }, audit }],
    };
    const repMd = core.formatBatchTriageReportMD(reportInput);
    const repHtml = core.formatBatchTriageReportHTML(reportInput);
    assert.ok(repMd.includes("# 📊 Full Triage Run Report — Coastal Governance Batch"));
    assert.ok(repHtml.includes("Full Triage Run Report — Coastal Governance Batch"));
    const reFromRepMd = core.parseMethodologyPack(repMd);
    assert.equal(reFromRepMd.kind, "methodology-pack");
    assert.equal(reFromRepMd.objectives[0].name, "Civic Governance Lens");
    const reFromRepHtml = core.parseMethodologyPack(repHtml);
    assert.equal(reFromRepHtml.kind, "methodology-pack");
    assert.equal(reFromRepHtml.palette.slots.length, 9);
  });

  it("v1.7.1 audit fixes: ResearchGate & legal boilerplate guards, elapsedMs report formatting, and tighter Slot-7 Pass 1 rules", () => {
    const rgText =
      "See discussions, stats, and author profiles for this publication at: https://www.researchgate.net/publication/123456\nAll content following this page was uploaded by Jane Doe on 01 Jan 2024.\nThis empirical study examines calibration under uncertainty.";
    assert.equal(core.isNoiseHighlight("See discussions, stats, and author profiles for this publication at: https://www.researchgate.net/publication/123456"), "boilerplate");
    assert.equal(core.isNoiseHighlight("The legal restrictions on the use of the research data are strictly enforced by the archive."), "boilerplate");
    const cleaned = core.sanitizePromptPageText(rgText);
    assert.ok(!/researchgate\.net/i.test(cleaned), "ResearchGate banner must be stripped before prompting");
    assert.ok(cleaned.includes("calibration under uncertainty"), "Substantive prose must remain intact");

    const tax = core.resolveTaxonomy();
    const pr = core.buildPrompt(
      { pages: [{ pageIndex: 0, label: "1", view: [0, 0, 612, 792], items: [] }], texts: ["Sample prose."] },
      tax
    );
    assert.ok(pr.system.includes("power/sample-size analyses"), "Pass 1 prompt must warn against tagging power analyses / methods as Knowledge Gaps");

    const repHtmlMs = core.formatBatchTriageReportHTML({
      scopeName: "Elapsed Test",
      provider: "openai",
      model: "qwen2.5:14b",
      elapsedMs: 4708000,
      taxonomy: tax,
      items: [],
    });
    assert.ok(repHtmlMs.includes("1h 18m 28s"), "elapsedMs must format cleanly in HTML Triage Report");
    const repMdMs = core.formatBatchTriageReportMD({
      scopeName: "Elapsed Test",
      provider: "gemini",
      model: "gemini-3.8-flash",
      elapsedMs: 134000,
      taxonomy: tax,
      items: [],
    });
    assert.ok(repMdMs.includes("2m 14s"), "elapsedMs must format cleanly in Markdown Triage Report");
  });

  it("v1.8.0 Markdown semantic highlighting engine: protected syntax immunity, 4 styles, layered same-color & cross-code, tooltips, and lossless AI rollback", async () => {
    const tax = core.resolveTaxonomy();
    const note = [
      "---",
      "title: Trust Calibration Notes",
      "tags: [research, ai]",
      "---",
      "",
      "# Empirical Notes",
      "",
      "Human reliance on AI systems depends on calibrated transparency and verifiable accountability. See [[Trust Framework]] and [Study](https://example.org/paper) plus `code_token` and $x + y = 1$.",
      "",
      "Users already highlighted <mark class=\"hl-yellow\">this manual passage</mark> earlier. Longitudinal field data remains scarce for high-stakes medical triage.",
      "",
      "```js",
      "const calibrated = true;",
      "```",
    ].join("\n");

    const llmJson = JSON.stringify({
      spans: [
        // Valid outer base span + nested anchor span inside it!
        {
          quote: "Human reliance on AI systems depends on calibrated transparency and verifiable accountability.",
          slot: "1",
          emphasis: "base",
          secondarySlot: "",
          reason: "Central thesis on human-AI reliance",
        },
        {
          quote: "calibrated transparency",
          slot: "1",
          emphasis: "anchor",
          secondarySlot: "5",
          reason: "Core conceptual mechanism",
        },
        // Standalone anchor span (cross-code test: slot 4 Green + slot 5 Blue)
        {
          quote: "Longitudinal field data remains scarce for high-stakes medical triage.",
          slot: "7",
          emphasis: "anchor",
          secondarySlot: "4",
          reason: "Explicit longitudinal gap",
        },
        // Protected / forbidden targets that MUST be dropped cleanly!
        { quote: "Trust Calibration Notes", slot: "1", emphasis: "base", reason: "Frontmatter must be skipped" },
        { quote: "[[Trust Framework]]", slot: "5", emphasis: "base", reason: "Wikilink must be protected" },
        { quote: "this manual passage", slot: "4", emphasis: "base", reason: "Manual highlight must not be overwritten" },
        { quote: "const calibrated = true;", slot: "6", emphasis: "base", reason: "Code block must be protected" },
        { quote: "completely fabricated nonexistent sentence", slot: "1", emphasis: "base", reason: "Hallucinated" },
      ],
      takeaways: [
        { slot: "1", text: "Calibrated transparency drives human-AI reliance." },
        { slot: "7", text: "Longitudinal medical triage studies remain an open gap." },
      ],
    });

    // 1. Layered same-color mode
    const resSame = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini", model: "gemini-3.8-flash" },
      style: "layered",
      density: "balanced",
      layeredMode: "same-color",
      includeTooltips: true,
      isWholeNote: true,
      llmOverride: async () => llmJson,
    });
    assert.equal(resSame.appliedCount, 2, "Only 2 outer verified spans should wrap (with 1 nested anchor inside span 1)");
    assert.equal(resSame.droppedCount, 5, "All 5 protected/fabricated spans must be dropped");
    assert.ok(resSame.text.includes('data-tnt-ai="1"'), "AI marker must be present");
    assert.ok(resSame.text.includes('title="[AI] Yellow: Central thesis on human-AI reliance"'), "Hover rationale tooltip must be embedded");
    assert.ok(
      resSame.text.includes('<u style="text-decoration-color: #FFD400" data-tnt-ai="1"'),
      "Same-color layered mode must underline nested anchor in matching Yellow hex"
    );
    assert.ok(
      resSame.text.includes('<mark class="hl-magenta" data-tnt-ai="1" title="[AI] Bright Magenta: Explicit longitudinal gap"><u style="text-decoration-color: #E56EEE" data-tnt-ai="1">Longitudinal field data remains scarce for high-stakes medical triage.</u></mark>'),
      "Standalone anchor must receive highlight + matching bright underline"
    );
    assert.ok(resSame.text.includes('title: Trust Calibration Notes'), "Frontmatter untouched");
    assert.ok(resSame.text.includes('[[Trust Framework]]'), "Wikilink untouched");
    assert.ok(resSame.text.includes('<mark class="hl-yellow">this manual passage</mark>'), "Manual highlight untouched");
    assert.equal(core.hasAIMarkdownHighlights(resSame.text), true);
    assert.equal(resSame.plan.highlights.length, 2);
    assert.equal(resSame.plan.takeaways.length, 2);
    assert.equal(resSame.audit.ok, false, "Precision < 75% because 5 dummy bad quotes were dropped — audit flags accurately");

    // 2. Lossless rollback: stripAIMarkdownHighlights restores EXACT original text & keeps manual highlight!
    const stripped = core.stripAIMarkdownHighlights(resSame.text);
    assert.equal(stripped, note, "Stripping AI highlights must restore original Markdown character-for-character");
    assert.equal(core.hasAIMarkdownHighlights(stripped), false);

    // 3. Layered cross-code mode: nested & standalone anchors use secondarySlot hex!
    const resCross = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini", model: "gemini-3.8-flash" },
      style: "layered",
      layeredMode: "cross-code",
      includeTooltips: true,
      isWholeNote: true,
      llmOverride: async () => llmJson,
    });
    assert.ok(
      resCross.text.includes('<u style="text-decoration-color: #2EA8E5" data-tnt-ai="1"'),
      "Cross-code layered mode must underline nested anchor with secondary slot 5 Blue (#2EA8E5)"
    );
    assert.ok(
      resCross.text.includes('<u style="text-decoration-color: #5FB236" data-tnt-ai="1">Longitudinal field data remains scarce for high-stakes medical triage.</u>'),
      "Cross-code standalone anchor must underline with secondary slot 4 Green (#5FB236)"
    );
    assert.equal(core.stripAIMarkdownHighlights(resCross.text), note, "Cross-code rollback must also be lossless");

    // 4. Text-only, Underline-only, and ZotFlow span highlightFormat
    const resText = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini" },
      style: "text",
      includeTooltips: false,
      llmOverride: async () => llmJson,
    });
    assert.ok(resText.text.includes('<span style="color: #FFD400" data-tnt-ai="1">Human reliance'));
    assert.ok(!resText.text.includes('title="['), "includeTooltips=false must omit title attributes");
    assert.equal(core.stripAIMarkdownHighlights(resText.text), note);

    const resSpanBg = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini" },
      style: "highlight",
      highlightFormat: "span",
      backgroundAlpha: "80",
      llmOverride: async () => llmJson,
    });
    assert.ok(resSpanBg.text.includes('<span style="background-color: #FFD40080" data-tnt-ai="1"'));
    assert.equal(core.stripAIMarkdownHighlights(resSpanBg.text), note);
  });

  it("v1.8.3 permitLayeringOnManual layers orthogonally inside manual highlights without touching manual tags and strips losslessly", async () => {
    const tax = core.resolveTaxonomy();
    const note = [
      'Manual mark: <mark class="hl-yellow">calibrated reliance drives governance trust</mark>.',
      'Manual color: <span style="color: #FFD400">longitudinal evidence remains limited across cohorts</span>.',
      'Code stays safe: `const calibrated = true;`.',
    ].join("\n\n");

    const llmJson = JSON.stringify({
      spans: [
        { quote: "calibrated reliance", slot: "5", emphasis: "base", reason: "Key concept inside manual highlight" },
        { quote: "longitudinal evidence remains limited", slot: "7", emphasis: "base", reason: "Gap inside manual text color" },
        { quote: "const calibrated = true;", slot: "6", emphasis: "base", reason: "Code must remain protected" },
      ],
      takeaways: [],
    });

    // 1. Default (permitLayeringOnManual: false) skips BOTH manual-highlighted passages
    const resDefault = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini" },
      style: "layered",
      permitLayeringOnManual: false,
      llmOverride: async () => llmJson,
    });
    assert.equal(resDefault.appliedCount, 0, "Default mode must protect text inside manual highlights");
    assert.equal(resDefault.text, note);

    // 2. permitLayeringOnManual: true layers orthogonal underline inside manual <mark> and highlight inside manual color <span>!
    const resLayer = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini" },
      style: "layered",
      permitLayeringOnManual: true,
      includeTooltips: true,
      llmOverride: async () => llmJson,
    });
    assert.equal(resLayer.appliedCount, 2, "Should layer onto both manual passages while still blocking inline code");
    assert.ok(
      resLayer.text.includes('<mark class="hl-yellow"><u style="text-decoration-color: #2EA8E5" data-tnt-ai="1" title="[AI] Blue: Key concept inside manual highlight">calibrated reliance</u> drives governance trust</mark>'),
      `Manual <mark> must remain intact with orthogonal AI underline inside. Got: ${resLayer.text}`
    );
    assert.ok(
      resLayer.text.includes('<span style="color: #FFD400"><mark class="hl-magenta" data-tnt-ai="1" title="[AI] Bright Magenta: Gap inside manual text color">longitudinal evidence remains limited</mark> across cohorts</span>'),
      `Manual color <span> must remain intact with orthogonal AI <mark> inside. Got: ${resLayer.text}`
    );
    assert.ok(resLayer.text.includes("`const calibrated = true;`"), "Inline code remains strictly untouched");

    // 3. Text style inside manual text color falls back cleanly to orthogonal colored underline
    const resTextInColor = await core.runMarkdownTriage({
      text: note,
      taxonomy: tax,
      llmConfig: { provider: "gemini" },
      style: "text",
      permitLayeringOnManual: true,
      includeTooltips: false,
      llmOverride: async () => llmJson,
    });
    assert.ok(
      resTextInColor.text.includes('<span style="color: #FFD400"><u style="text-decoration-color: #E56EEE" data-tnt-ai="1">longitudinal evidence remains limited</u> across cohorts</span>'),
      `AI text style inside manual text color must layer orthogonally as colored underline. Got: ${resTextInColor.text}`
    );

    // 4. Lossless rollback restores EXACT original manual highlights!
    assert.equal(core.stripAIMarkdownHighlights(resLayer.text), note, "Stripping layered AI spans must leave manual highlights 100% identical");
    assert.equal(core.stripAIMarkdownHighlights(resTextInColor.text), note, "Stripping orthogonal AI underlines must restore exact original note");
  });

  it("v1.9.0 true-color dots, fixed Markdown batch slotCounts, palette drift, preflight, Literature Matrix (.csv/.tsv/.base + FM), PRISMA Scorecard/SVG, and NotebookLM packet", () => {
    const tax = core.resolveTaxonomy();

    // 1. True-color dot standard & zero U+1F338 in defaults/outputs
    for (const s of core.DEFAULT_SLOTS) {
      assert.equal(s.emoji, "●");
      assert.ok(!String(s.emoji).includes("\u{1F338}"));
    }
    assert.equal(core.formatSlotDotHTML("#E56EEE"), '<span style="color: #E56EEE;">●</span>');
    assert.ok(core.formatSlotDotHTML("#FFFFFF").includes('class="tnt-dot-glyph"'));
    assert.equal(core.formatSlotDotHTML("#FFFFFF", { includeClass: false }), '<span style="color: #FFFFFF;">●</span>');
    assert.equal(core.nearestEmoji("#E56EEE"), "●");

    // Backwards-compatible import of legacy U+1F338 codebook
    const legacyParsed = core.parseTaxonomyCodebookMD(
      "| Slot | Color | Meaning |\n| :---: | :--- | :--- |\n| `7` | \u{1F338} **Bright Magenta** (`#E56EEE`) | Future Gaps |"
    );
    assert.equal(legacyParsed.slots[0].hex, "#E56EEE");
    assert.equal(legacyParsed.slots[0].label, "Future Gaps");

    // 2. Fixed Markdown inline-only batch report slotCounts & dynamic PDF(s)/note(s) totals
    const mdOnlyReport = core.formatBatchTriageReportMD({
      scopeName: "Literature Notes Batch",
      dateISO: "2026-12-16",
      provider: "gemini",
      model: "gemini-3.8-flash",
      mode: "inline-only",
      taxonomy: tax,
      items: [
        { title: "Note A", kind: "note", status: "done", pagesScanned: 2, verified: 3, skipped: 0, bySlot: { "1": 2, "7": 1 } },
        { title: "Note B", kind: "note", status: "done", pagesScanned: 1, verified: 2, skipped: 1, slotCounts: { "4": 2 } },
      ],
    });
    assert.ok(mdOnlyReport.includes("2 note(s)"), "Markdown-only batch must format totals as '2 note(s)' instead of 'PDFs'");
    assert.ok(!mdOnlyReport.includes("2 PDF(s)"), "Must not hardcode PDFs for note-only batch");
    assert.ok(mdOnlyReport.includes("## 2. Per-Note Self-Audit & Coverage Summary"));
    assert.ok(mdOnlyReport.includes('| `1` | <span style="color: #FFD400;">●</span> Yellow | 2 | 40% |'));
    assert.ok(mdOnlyReport.includes('| `4` | <span style="color: #5FB236;">●</span> Green | 2 | 40% |'));
    assert.ok(mdOnlyReport.includes('| `7` | <span style="color: #E56EEE;">●</span> Bright Magenta | 1 | 20% |'));
    assert.ok(!mdOnlyReport.includes("\u{1F338}"), "Batch report MD must never emit U+1F338");

    const mixedHtml = core.formatBatchTriageReportHTML({
      scopeName: "Mixed Corpus",
      dateISO: "2026-12-16",
      mode: "summary+visuals",
      taxonomy: tax,
      items: [
        { title: "Paper 1", kind: "pdf", status: "done", verified: 4, skipped: 0, bySlot: { "4": 4 } },
        { title: "Note 1", kind: "note", status: "done", verified: 2, skipped: 0, bySlot: { "7": 2 } },
      ],
    });
    assert.ok(mixedHtml.includes("1 PDF(s) · 1 note(s)"), "Mixed batch HTML must report both PDFs and notes");
    assert.ok(mixedHtml.includes('<span style="color: #E56EEE;">●</span>'), "Zotero HTML must use true-color dot spans");
    assert.ok(!mixedHtml.includes("\u{1F338}"));

    // 3. Palette drift comparison & Pre-Flight estimator
    const altSlots = tax.slots.map((s) => (s.num === "7" ? { ...s, hex: "#FF00AA", label: "Changed Gap" } : s));
    const inherited = core.comparePalettes(tax.slots, altSlots, { paletteSource: "auto" });
    assert.equal(inherited.inSync, true);
    const diff = core.comparePalettes(altSlots, tax.slots, { paletteSource: "own" });
    assert.equal(diff.inSync, false);
    assert.equal(diff.diffCount, 1);
    assert.equal(diff.diffs[0].num, "7");
    const pf = core.estimateBatchPreflight({ itemCount: 5, pdfCount: 5, totalBytes: 5 * 850000, provider: "gemini", model: "gemini-3.8-flash" });
    assert.ok(pf.estTotalTokens > 0 && pf.estSeconds > 0 && pf.summaryText.includes("Pre-flight:"));

    // 4. PRISMA Screening Scorecard, Auto-Reading-Tier & Vector PRISMA SVG
    const activeProfiles = [
      { id: "p1", name: "Digital Authenticity", enabled: true, objective: "Trace provenance cues", lenses: ["Provenance", "Intent"] },
    ];
    const planHigh = {
      highlights: [
        { id: "h1", slot: "4", pageLabel: "12", text: "Empirical cohort finding showed strong provenance weighting.", reason: "Main result" },
        { id: "h2", slot: "4", pageLabel: "13", text: "Second finding confirmed stability across viewers.", reason: "Replication" },
        { id: "h3", slot: "6", pageLabel: "9", text: "Mixed-method think-aloud elicitation protocol with 42 participants.", reason: "Method" },
        { id: "h4", slot: "7", pageLabel: "21", text: "Longitudinal platform migration remains an unexplored gap.", reason: "Gap" },
        { id: "h5", slot: "1", pageLabel: "2", text: "Core claim on relational legitimacy.", reason: "Claim" },
        { id: "h6", slot: "5", pageLabel: "5", text: "Grounded in socio-material boundary object theory.", reason: "Theory" },
      ],
      takeaways: [
        { slot: "6", text: "Think-aloud interviews (N=42).", highlightIds: ["h3"] },
        { slot: "7", text: "Longitudinal custody changes unstudied.", highlightIds: ["h4"] },
      ],
      skipped: [],
    };
    const synthHigh = {
      thesis: "Provenance records operate as relational authenticating cues.",
      projectConnectionsList: [
        {
          profileId: "p1",
          projectTitle: "Digital Authenticity",
          color: "#0D9488",
          items: [
            { lens: "Provenance", text: "Directly anchors provenance weighting.", highlightIds: ["h1", "h2"] },
            { lens: "Intent", text: "Links relational legitimacy to artistic intent.", highlightIds: ["h5"] },
          ],
        },
      ],
    };
    const tier1 = core.computeReadingTier(planHigh, { synthesis: synthHigh, activeProfiles, taxonomy: tax });
    assert.equal(tier1.tier, 1);
    assert.equal(tier1.zoteroTag, "#triage-tier-1");
    assert.ok(tier1.label.includes("Tier 1 Full Read"));

    const tier3 = core.computeReadingTier({ highlights: [{ id: "x1", slot: "1", pageLabel: "1", text: "Minor passing mention." }], skipped: [] }, { activeProfiles, taxonomy: tax });
    assert.equal(tier3.tier, 3);
    assert.equal(tier3.zoteroTag, "#triage-tier-3");

    const batchItems = [
      { title: 'Study, "Alpha"', citekey: "alpha2025", year: "2025", status: "done", plan: planHigh, synthesis: synthHigh, tier: tier1, audit: { summaryBadge: "✅ Healthy · 90% cov · 5 slots" } },
      { title: "Study Beta", citekey: "beta2024", year: "2024", status: "done", plan: { highlights: [{ id: "b1", slot: "1", pageLabel: "4", text: "Brief note." }], skipped: [] }, tier: tier3, audit: { summaryBadge: "⚠️ 1 check" } },
      { title: "Scanned PDF", status: "skipped" },
    ];
    const prismaStats = core.summarizePrismaScreening(batchItems);
    assert.deepEqual({ identified: prismaStats.identified, screened: prismaStats.screened, tier1: prismaStats.tier1, tier3: prismaStats.tier3, skipped: prismaStats.skipped }, { identified: 3, screened: 2, tier1: 1, tier3: 1, skipped: 1 });
    const prismaSvg = core.renderPrismaFlowSVG(prismaStats, { theme: "dark", scopeName: "Test Batch", dateISO: "2026-12-16" });
    assert.ok(prismaSvg.svg.startsWith("<?xml") && prismaSvg.svg.includes("PRISMA Screening Summary") && prismaSvg.svg.includes("#triage-tier-1"));

    // 5. Living Literature Matrix (.csv, .tsv, Obsidian .base, non-destructive YAML frontmatter hydration)
    const rows = batchItems.filter((i) => i.status === "done").map((it) => core.extractLiteratureMatrixRow(it, { taxonomy: tax, activeProfiles }));
    assert.equal(rows[0].citekey, "alpha2025");
    assert.equal(rows[0].year, "2025");
    assert.equal(rows[0].findings_count, 2);
    assert.ok(rows[0].methods.includes("Think-aloud interviews"));
    assert.ok(rows[0].open_gaps.includes("Longitudinal"));
    assert.ok(rows[0].lens_alignment.includes("Provenance (2)"));
    assert.ok(rows[0].reading_tier.includes("Tier 1"));

    const csv = core.formatLiteratureMatrixCSV(rows, { delimiter: "," });
    assert.ok(csv.startsWith("title,citekey,year,thesis,methods,findings_count,open_gaps,lens_alignment,reading_tier,audit_health\n"));
    assert.ok(csv.includes('"Study, ""Alpha"""'), "RFC-4180 CSV must quote & double-escape commas and quotes");
    const tsv = core.formatLiteratureMatrixCSV(rows, { delimiter: "\t" });
    assert.ok(tsv.split("\n")[0].includes("title\tcitekey\tyear"));

    const baseYaml = core.formatObsidianLiteratureBase({ scopeName: "Dissertation Matrix", dateISO: "2026-12-16" });
    assert.ok(baseYaml.includes("views:") && baseYaml.includes("tpt_reading_tier") && baseYaml.includes("Tier 1 Full Read Queue"));

    const existingNote = "---\ntitle: Original\ntags:\n  - lit\ntpt_reading_tier: old\n---\n\nBody text.\n";
    const hydrated = core.upsertFrontmatterProperties(existingNote, { tpt_reading_tier: tier1.label, tpt_findings_count: 2, citekey: "alpha2025" });
    assert.ok(hydrated.includes("title: Original") && hydrated.includes("  - lit"), "Existing frontmatter keys & arrays preserved");
    assert.ok(hydrated.includes(`tpt_reading_tier: "${tier1.label}"`) && !hydrated.includes("tpt_reading_tier: old"), "Existing key updated in place");
    assert.ok(hydrated.includes("tpt_findings_count: 2") && hydrated.includes('citekey: "alpha2025"'));
    const prepended = core.upsertFrontmatterProperties("# Plain Note\nBody", { tpt_reading_tier: tier1.label });
    assert.ok(prepended.startsWith("---\ntpt_reading_tier:"));

    // 6. NotebookLM Synthesis Anchor Packet (strict [p. X | @citekey] anchors, zero UI callout/HTML chrome)
    const nlmLens = core.formatNotebookLMPacketMD(batchItems, tax, { groupBy: "lens", scopeName: "Test Synthesis", dateISO: "2026-12-16" });
    assert.ok(nlmLens.includes("## Objective: Digital Authenticity"));
    assert.ok(nlmLens.includes("### Lens: Provenance"));
    assert.ok(nlmLens.includes("[p. 12 | @alpha2025]"), "Verbatim quote must carry exact [p. X | @citekey] anchor");
    assert.ok(nlmLens.includes("[p. 21 | @alpha2025]"), "Unmapped slot passages must also be retained with anchors");
    assert.ok(!nlmLens.includes("> [!tnt-"), "NotebookLM packet must strip Obsidian callout chrome");
    assert.ok(!/<span|<mark/i.test(nlmLens), "NotebookLM packet must strip HTML span/mark tags");

    const nlmSlot = core.formatNotebookLMPacketMD(batchItems, tax, { groupBy: "slot", scopeName: "Test Synthesis", dateISO: "2026-12-16" });
    assert.ok(nlmSlot.includes("## Slot 4: Green") && nlmSlot.includes("[p. 12 | @alpha2025]"));
  });

  it("v1.10.0 Curated Discipline Methodology Packs, Milestone Aphorisms & 60-Second Playground round-trip cleanly", () => {
    const packs = core.getBuiltinDisciplinePacks();
    assert.equal(packs.length, 5);
    const expectedIds = [
      "experimental-cognitive-psychology",
      "qualitative-phenomenology-rta",
      "legal-governance-policy",
      "cs-ai-hci",
      "biomedical-clinical-evidence",
    ];
    assert.deepEqual(packs.map((p) => p.id), expectedIds);

    for (const pack of packs) {
      assert.equal(pack.taxonomy.slots.length, 9);
      assert.equal(pack.profiles.length, 2);
      const md = core.buildDisciplinePackMarkdown(pack.id);
      assert.ok(md.includes("tpt-methodology-pack-v1"), `${pack.id} must serialize as reloadable tpt-methodology-pack-v1`);
      assert.ok(!md.includes("\u{1F338}"), `${pack.id} must contain zero flower glyphs`);
      const parsed = core.parseMethodologyPack(md);
      assert.equal(parsed.kind, "methodology-pack");
      assert.equal(parsed.objectives.length, 2);
      assert.ok(Array.isArray(parsed.palette.slots) ? parsed.palette.slots.length === 9 : Object.keys(parsed.palette.slots).length === 9);
    }

    // Milestone detection across 10, 50, 100 papers
    assert.equal(core.resolveTriageMilestone(8, 9, []), null);
    const m10 = core.resolveTriageMilestone(9, 10, [], 0);
    assert.equal(m10.milestone, 10);
    assert.ok(m10.aphorism.includes("10 papers triaged"));
    assert.equal(core.resolveTriageMilestone(9, 12, [10]), null);
    const m50 = core.resolveTriageMilestone(48, 52, [10], 0);
    assert.equal(m50.milestone, 50);
    assert.ok(m50.aphorism.includes("Popper"));
    const m100 = core.resolveTriageMilestone(99, 100, [10, 50], 1);
    assert.equal(m100.milestone, 100);

    // 60-Second Live Playground sample note (Obsidian Markdown + Zotero HTML)
    const sampleMd = core.buildPlaygroundSampleMarkdown({ dateISO: "2026-12-16" });
    assert.ok(sampleMd.includes("sandbox2026microclimate"));
    assert.ok(sampleMd.includes("Alt+Shift+E"));
    assert.ok(sampleMd.includes("background-color:"));
    const sampleHtml = core.buildPlaygroundSampleZoteroHTML();
    assert.ok(sampleHtml.includes("60-Second Aporia Atelier Playground"));
    assert.equal(sampleHtml.includes("Researcher Suite"), false);
    assert.equal(sampleMd.includes("Researcher Suite"), false);
    assert.ok(sampleHtml.includes("background-color:"));

    // B2-W1-TT-05, B2-W1-TT-11 & B2-W1-TT-12: $0.00 offline provider preflight, wantVisuals Pass-2 accuracy, and Visual Guide SVG hygiene
    const offPf = core.estimateBatchPreflight({ itemCount: 4, pdfCount: 3, noteCount: 1, provider: "offline", activeProfileCount: 2 });
    assert.equal(offPf.estTotalTokens, 0);
    assert.ok(offPf.costLabel.includes("$0.00") && offPf.summaryText.includes("0 API calls"));
    const noVisPf = core.estimateBatchPreflight({ itemCount: 2, pdfCount: 2, provider: "gemini", mode: "summary+visuals", activeProfileCount: 0, wantVisuals: false });
    const withVisPf = core.estimateBatchPreflight({ itemCount: 2, pdfCount: 2, provider: "gemini", mode: "summary+visuals", activeProfileCount: 0, wantVisuals: true });
    assert.ok(withVisPf.estTotalTokens > noVisPf.estTotalTokens, "wantVisuals=true accounts for Pass-2 visual synthesis even with 0 objectives");
    const bridgeSvg = core.renderObjectivesBridgeSVG("light");
    assert.ok(bridgeSvg.includes('viewBox="0 0 760 180"') && !bridgeSvg.includes("-&gt;"));
    assert.equal(core.RESEARCH_OBJECTIVES_GUIDE_TABS[0].kicker.includes("->"), false);
    const orthLightSvg = core.renderTriageStudioGuideSVG("orthogonal", "light");
    assert.ok(orthLightSvg.includes('stroke="#64748b"'));
    const modesDarkSvg = core.renderTriageStudioGuideSVG("modes", "dark");
    assert.ok(modesDarkSvg.includes("1-CLICK PRESET:") && modesDarkSvg.includes("Full &amp; CAQDAS"));
  });

  it("v1.11.0 Wave 4A: renderAdvisorBriefHTML renders offline OLED dark single & batch briefs with SVG, zero CDNs, zero flowers & strict escaping", () => {
    const tax = core.resolveTaxonomy();
    const activeProfiles = core.normalizeResearchProfiles([
      {
        id: "obj_trust",
        name: "Civic Trust & Epistemic Calibration",
        enabled: true,
        color: "#2EA8E5",
        objective: "Examine how transparent provenance cues shape evaluator trust.",
        contextBrief: "Distinguishes calibrated reliance from blind deference.",
        lenses: ["Provenance Transparency: Disclosure of data lineage", "Ecological Validity: Field vs lab behavior"],
      },
    ]);

    const xssTitle = 'Study <script>alert("xss")</script> & "Quotes" \u{1F338}';
    const planA = {
      pagesScanned: 18,
      bodyPages: 16,
      highlights: [
        {
          id: "h1",
          slot: "5",
          pageIndex: 2,
          pageLabel: "3",
          text: "Provenance calibration is defined as alignment between perceived source lineage and verified audit trails.",
          reason: "Core construct operationalization <img src=x onerror=alert(1)>",
          zoteroUri: "zotero://open-pdf/library/items/ATT00001?page=3&annotation=ANN001",
        },
        {
          id: "h2",
          slot: "6",
          pageIndex: 5,
          pageLabel: "6",
          text: "We conducted 24 semi-structured think-aloud sessions across three municipal archives.",
          reason: "Qualitative elicitation design",
          zoteroUri: "zotero://open-pdf/library/items/ATT00001?page=6&annotation=ANN002",
        },
        {
          id: "h3",
          slot: "4",
          pageIndex: 9,
          pageLabel: "10",
          text: "Inspectable audit metadata raised calibrated agreement by 34% compared with opaque summaries.",
          reason: "Primary empirical finding",
          zoteroUri: "zotero://open-pdf/library/items/ATT00001?page=10&annotation=ANN003",
        },
        {
          id: "h4",
          slot: "7",
          pageIndex: 14,
          pageLabel: "15",
          text: "Longitudinal durability across turnover cycles remains unexamined in field deployments.",
          reason: "Open gap for future study \u{1F338}",
          linkUrl: "javascript:alert(99)",
        },
      ],
      takeaways: [
        { slot: "4", text: "Transparent provenance trails measurably improve decision calibration.", highlightIds: ["h3"] },
      ],
      skipped: [],
      stats: { verified: 4, skipped: 0, bySlot: { "5": 1, "6": 1, "4": 1, "7": 1 } },
    };
    const synthA = {
      thesis: "Inspectable provenance trails foster calibrated institutional trust without slowing review.",
      projectConnectionsList: [
        {
          projectId: "obj_trust",
          projectTitle: "Civic Trust & Epistemic Calibration",
          projectColor: "#2EA8E5",
          items: [
            {
              lens: "Provenance Transparency",
              text: "Directly links explicit audit trails to 34% higher calibration.",
              highlightIds: ["h1", "h3"],
            },
          ],
        },
      ],
    };
    const auditA = core.auditTriagePlan(planA, { taxonomy: tax, synthesis: synthA, activeProfiles });
    const tierA = core.computeReadingTier(planA, { synthesis: synthA, activeProfiles, audit: auditA, taxonomy: tax });

    // 1. Single-paper Standalone Interactive HTML Brief (with VisualBookCore SVG)
    const vbCore = (() => {
      try { return require("../src/core/visual-book-core.js"); } catch (_) { return require("../addon/content/visual-book-core.js"); }
    })();
    const singleHtml = core.renderAdvisorBriefHTML(
      {
        title: xssTitle,
        citekey: "alpha2026",
        year: "2026",
        citation: "Alpha & Beta (2026)",
        plan: planA,
        synthesis: synthA,
        audit: auditA,
        tier: tierA,
        taxonomy: tax,
        activeProfiles,
        provider: "openai",
        model: "qwen2.5:14b",
        dateISO: "2026-12-16",
      },
      { visualBookCore: vbCore, layout: "bento", visualTheme: "dark" }
    );

    assert.ok(singleHtml.startsWith("<!DOCTYPE html>"));
    assert.ok(singleHtml.includes('data-theme="dark"'), "Must default to dark theme");
    assert.ok(singleHtml.includes("color-scheme:dark") && singleHtml.includes("#05070a"), "Must default to eye-safe OLED near-black #05070a with zero white flash");
    assert.ok(singleHtml.includes("--bg-surface:#0b0e14") && singleHtml.includes("--bg-card:#10141c") && singleHtml.includes("--text-prose:#c2c7d0"));
    assert.ok(singleHtml.includes('id="tpt-theme-btn"') && singleHtml.includes("☀️ Light") && singleHtml.includes("🌙 Dark"), "Must include Light/Dark toggle");
    assert.ok(singleHtml.includes("@media print"), "Must include light-paper print stylesheet");
    const singleWithoutXmlns = singleHtml
      .replace(/xmlns(?::xlink)?="http:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xlink)"/gi, "");
    assert.ok(!/https?:\/\//i.test(singleWithoutXmlns), "Must contain zero external CDN / http(s) URLs outside standard SVG xmlns");
    assert.ok(!/<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)\s*=/i.test(singleHtml), "Must contain zero external script/stylesheet/image tags");
    assert.ok(!singleHtml.includes("\u{1F338}"), "Must contain zero flower glyphs");
    assert.ok(singleHtml.includes("<svg ") && singleHtml.includes("</svg>"), "Must embed pure-vector SVG Visual Book");
    assert.ok(singleHtml.includes("tpt-slot-pill") && singleHtml.includes('id="tpt-search"') && singleHtml.includes("<details class=\"tpt-drawer\""), "Must include clickable slot pills, search, and collapsible quote drawers");
    assert.ok(singleHtml.includes("zotero://open-pdf/library/items/ATT00001?page=3&amp;annotation=ANN001"), "Must preserve safe zotero:// links");
    assert.ok(!singleHtml.includes("javascript:alert"), "Must block unsafe javascript: URIs");
    assert.ok(!singleHtml.includes('<script>alert("xss")</script>') && singleHtml.includes("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"), "Must escape HTML/script payloads");
    assert.ok(!singleHtml.includes("<img src=x onerror=alert(1)>") && singleHtml.includes("&lt;img src=x onerror=alert(1)&gt;"));

    // 2. Batch Standalone Interactive HTML Brief (without passing VisualBookCore — exercises built-in vector fallback + PRISMA SVG)
    const planB = {
      pagesScanned: 10,
      highlights: [
        {
          id: "b1",
          slot: "2",
          pageIndex: 3,
          pageLabel: "4",
          text: "Small convenience samples limit generalizability outside urban municipal cohorts.",
          reason: "Sampling boundary condition",
        },
      ],
      takeaways: [],
      skipped: [],
      stats: { verified: 1, skipped: 0, bySlot: { "2": 1 } },
    };
    const tierB = core.computeReadingTier(planB, { activeProfiles, taxonomy: tax });
    const batchHtml = core.renderAdvisorBriefHTML({
      scopeName: "Dissertation Corpus Wave 4A",
      dateISO: "2026-12-16",
      provider: "gemini",
      model: "gemini-3.8-flash",
      taxonomy: tax,
      activeProfiles,
      items: [
        {
          title: "Alpha Calibration Study",
          citekey: "alpha2026",
          year: "2026",
          status: "done",
          pagesScanned: 18,
          verified: 4,
          skipped: 0,
          bySlot: { "5": 1, "6": 1, "4": 1, "7": 1 },
          audit: auditA,
          tier: tierA,
          plan: planA,
          synthesis: synthA,
        },
        {
          title: "Beta Replication Critique",
          citekey: "beta2025",
          year: "2025",
          status: "done",
          pagesScanned: 10,
          verified: 1,
          skipped: 0,
          bySlot: { "2": 1 },
          tier: tierB,
          plan: planB,
          synthesis: { thesis: "Convenience sampling constrains policy transfer." },
        },
        { title: "Scanned Image PDF", status: "skipped", error: "No text layer" },
      ],
    });

    assert.ok(batchHtml.includes("Executive Batch Screening Summary"));
    assert.ok(batchHtml.includes("tpt-exec-table") && batchHtml.includes("tpt-spark-seg"), "Batch brief must render executive table and 9-color sparkbars");
    assert.ok(batchHtml.includes("PRISMA Screening Flow") && batchHtml.includes("tpt-tier-badge"), "Batch brief must embed PRISMA SVG and tier badges");
    assert.ok(batchHtml.includes('id="tpt-paper-filter"') && batchHtml.includes("Alpha Calibration Study") && batchHtml.includes("Beta Replication Critique"));
    const batchWithoutXmlns = batchHtml
      .replace(/xmlns(?::xlink)?="http:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xlink)"/gi, "");
    assert.ok(!/https?:\/\//i.test(batchWithoutXmlns) && !batchHtml.includes("\u{1F338}") && batchHtml.includes("#05070a"));
  });

  it("v1.11.0 Wave 4A: Defense / Exam Prep Q&A enforces strict highlightId/page grounding, offline fallback, Obsidian SR .md & Anki .tsv escaping", async () => {
    const tax = core.resolveTaxonomy();
    const activeProfiles = core.normalizeResearchProfiles([
      {
        id: "obj_trust",
        name: "Civic Trust & Epistemic Calibration",
        enabled: true,
        color: "#2EA8E5",
        objective: "Examine how transparent provenance cues shape evaluator trust.",
        lenses: ["Provenance Transparency: Disclosure of data lineage"],
      },
    ]);

    const plan = {
      pagesScanned: 18,
      highlights: [
        {
          id: "h1",
          slot: "5",
          pageIndex: 2,
          pageLabel: "3",
          text: "Provenance calibration is defined as alignment between perceived lineage and audit trails.",
          reason: "Construct operationalization",
          zoteroUri: "zotero://open-pdf/library/items/ATT00001?page=3&annotation=ANN001",
        },
        {
          id: "h2",
          slot: "6",
          pageIndex: 5,
          pageLabel: "6",
          text: "Twenty-four think-aloud sessions were conducted across three urban archives.",
          reason: "Qualitative sample and design",
          zoteroUri: "zotero://open-pdf/library/items/ATT00001?page=6&annotation=ANN002",
        },
        {
          id: "h3",
          slot: "2",
          pageIndex: 7,
          pageLabel: "8",
          text: "Single-city recruitment limits cross-jurisdictional transferability of institutional trust norms.",
          reason: "Methodological boundary limitation",
        },
        {
          id: "h4",
          slot: "4",
          pageIndex: 9,
          pageLabel: "10",
          text: "Inspectable audit metadata raised calibrated agreement by 34% relative to opaque summaries.",
          reason: "Core empirical finding",
          zoteroUri: "zotero://open-pdf/library/items/ATT00001?page=10&annotation=ANN004",
        },
        {
          id: "h5",
          slot: "7",
          pageIndex: 14,
          pageLabel: "15",
          text: "Longitudinal durability across administrative turnover remains unexamined.",
          reason: "Open longitudinal gap \u{1F338}",
        },
        {
          id: "h_nopage",
          slot: "4",
          pageIndex: 0,
          pageLabel: "",
          text: "Quote missing printed page label for grounding guard test.",
          reason: "Should be dropped when pageLabel is absent",
        },
      ],
      takeaways: [{ slot: "4", text: "Audit metadata improves calibrated agreement.", highlightIds: ["h4"] }],
    };
    const synthesis = {
      thesis: "Inspectable provenance trails strengthen calibrated institutional trust.",
      projectConnectionsList: [
        {
          projectId: "obj_trust",
          projectTitle: "Civic Trust & Epistemic Calibration",
          projectColor: "#2EA8E5",
          items: [
            {
              lens: "Provenance Transparency",
              text: "Audit trails increase calibration by 34%, leaving longitudinal turnover open for our fieldwork.",
              highlightIds: ["h4", "h5"],
            },
          ],
        },
      ],
    };

    // 1. Prompt builder includes all 4 archetypes & surviving verified IDs (excluding h_nopage)
    const prompt = core.buildDefenseQAPrompt({
      title: "Alpha Calibration Study",
      citekey: "alpha2026",
      year: "2026",
      plan,
      synthesis,
      taxonomy: tax,
      activeProfiles,
    });
    assert.ok(prompt.includes("operationalization") && prompt.includes("methodology") && prompt.includes("finding") && prompt.includes("gap_defense"));
    assert.ok(prompt.includes("[h1]") && prompt.includes("[h5]") && !prompt.includes("[h_nopage]"));

    // 2. Strict Grounding Guard: drops fake IDs, empty IDs, missing pageLabel, and empty Q/A
    const llmPayload = JSON.stringify({
      cards: [
        {
          archetype: "operationalization",
          slot: "5",
          question: "How does Alpha (2026)\tdefine provenance calibration?",
          answer: "Alignment between perceived lineage\nand verified audit trails.",
          committeeProbe: "Does this measure capture tacit skepticism?",
          highlightIds: ["h1"],
        },
        {
          archetype: "finding",
          slot: "4",
          question: "Hallucinated card with nonexistent ID",
          answer: "Fabricated 99% accuracy claim.",
          highlightIds: ["FAKE_999"],
        },
        {
          archetype: "methodology",
          slot: "6",
          question: "Card with empty highlightIds array",
          answer: "Ungrounded answer.",
          highlightIds: [],
        },
        {
          archetype: "finding",
          slot: "4",
          question: "Card citing highlight without printed page label",
          answer: "Must drop due to missing page citation.",
          highlightIds: ["h_nopage"],
        },
        {
          archetype: "gap_defense",
          slot: "7",
          question: "",
          answer: "Empty question must drop.",
          highlightIds: ["h5"],
        },
      ],
    });
    const validated = core.parseAndValidateDefenseQA(llmPayload, {
      plan,
      taxonomy: tax,
      title: "Alpha Calibration Study",
      citekey: "alpha2026",
      year: "2026",
    });
    assert.equal(validated.cards.length, 1, "Only the strictly grounded card with surviving highlightId + pageLabel should survive");
    assert.equal(validated.dropped.length, 4, "All 4 ungrounded/invalid cards must be dropped cleanly");
    assert.deepEqual(
      validated.dropped.map((d) => d.reason),
      ["ungrounded_highlight_id", "ungrounded_highlight_id", "missing_page_citation", "empty_qa"]
    );
    assert.deepEqual(validated.cards[0].highlightIds, ["h1"]);
    assert.deepEqual(validated.cards[0].pageLabels, ["3"]);

    // 3. 100% Offline Deterministic Fallback covers all 4 archetypes with zero LLM calls
    const offlineDeck = core.buildOfflineDefenseQADeck(
      { title: "Alpha Calibration Study", citekey: "alpha2026", year: "2026", plan, synthesis, pdfPath: "Papers/Alpha2026.pdf" },
      { taxonomy: tax }
    );
    assert.equal(offlineDeck.mode, "offline");
    assert.ok(offlineDeck.cards.length >= 4, `expected >= 4 offline cards, got ${offlineDeck.cards.length}`);
    const archetypes = new Set(offlineDeck.cards.map((c) => c.archetype));
    for (const reqArch of ["operationalization", "methodology", "finding", "gap_defense"]) {
      assert.ok(archetypes.has(reqArch), `offline fallback must cover archetype ${reqArch}`);
    }
    for (const c of offlineDeck.cards) {
      assert.ok(c.grounded === true && c.highlightIds.length >= 1 && c.pageLabels.length >= 1);
      assert.ok(!c.highlightIds.includes("h_nopage"), "offline fallback must skip highlights lacking printed page labels");
    }

    // 4. Async generateDefenseQADeck falls back automatically when LLM returns 0 grounded cards
    const autoFallback = await core.generateDefenseQADeck(
      { title: "Alpha Calibration Study", citekey: "alpha2026", year: "2026", plan, synthesis },
      { taxonomy: tax, llm: async () => JSON.stringify({ cards: [{ question: "Fake?", answer: "Fake.", highlightIds: ["NOPE"] }] }) }
    );
    assert.equal(autoFallback.mode, "offline");
    assert.ok(autoFallback.cards.length >= 4);

    // 5. Obsidian Spaced Repetition Markdown (.md) formatting
    const md = core.formatDefenseQAMarkdown(offlineDeck, tax, {
      scopeName: "Alpha Calibration Study",
      dateISO: "2026-12-16",
      pdfPath: "Papers/Alpha2026.pdf",
    });
    assert.ok(md.includes("#flashcards/triage"), "Must include #flashcards/triage tag");
    assert.ok(md.includes("\n?\n"), "Must emit standard Obsidian Spaced Repetition multi-line ? cards");
    assert.ok(md.includes(" :: "), "Must emit rapid-recall :: inline cards");
    assert.ok(md.includes("zotero://open-pdf/library/items/ATT00001?page=3&annotation=ANN001"), "Must preserve clickable zotero:// back-links");
    assert.ok(md.includes("[[Papers/Alpha2026.pdf#page="), "Must emit [[PDF#page=X]] back-links when no Zotero URI exists");
    assert.ok(md.includes('<span style="color: #'), "Must use true-color circular dots");
    assert.ok(!md.includes("\u{1F338}"), "Must contain zero flower glyphs");

    // 6. Anki Importable .tsv formatting & tab/newline escaping
    const tsv = core.formatDefenseQAAnkiTSV(validated, tax);
    const tsvLines = tsv.trimEnd().split("\n");
    assert.equal(tsvLines[0], "#separator:tab");
    assert.equal(tsvLines[1], "#html:true");
    assert.ok(tsvLines[2].startsWith("#columns:Front\tBack\tSource Citation\tTaxonomy Slot Tag\tSlot Badge"));
    assert.equal(tsvLines[3], "#tags column:4");
    const dataRows = tsvLines.filter((l) => !l.startsWith("#"));
    assert.equal(dataRows.length, 1, "Raw newline inside LLM answer must be escaped to <br>, never splitting a TSV row");
    const cols = dataRows[0].split("\t");
    assert.equal(cols.length, 5, "Raw tab inside LLM question must be sanitized so exact 5 columns are preserved");
    assert.ok(cols[0].includes('<span style="color:#2EA8E5;">●</span>') && cols[0].includes("define provenance calibration?"));
    assert.ok(cols[1].includes("verified audit trails.") && cols[1].includes("<br>") && cols[1].includes("zotero://open-pdf/library/items/ATT00001"));
    assert.ok(cols[2].includes("@alpha2026") && cols[2].includes("[p. 3]"));
    assert.ok(cols[3].includes("triage::slot-5-") && cols[3].includes("triage::operationalization"));
    assert.ok(cols[4].includes('<span style="color:#2EA8E5;">●</span>'));
    assert.ok(!tsv.includes("\u{1F338}"), "Anki TSV must contain zero flower glyphs");
  });

  it("v1.11.1 post-audit hardening: eliminates double-period offline Q&A artifacts and uses theme-aware KPI gold contrast", () => {
    const tax = core.resolveTaxonomy();
    const plan = {
      pagesScanned: 10,
      highlights: [
        { id: "h1", slot: "5", pageIndex: 1, pageLabel: "2", text: "Construct X captures iterative verification loops.", reason: "Explicit construct operationalization." },
        { id: "h2", slot: "2", pageIndex: 3, pageLabel: "4", text: "Convenience sampling restricts cross-sector generalizability.", reason: "Critical methodological boundary!" },
        { id: "h3", slot: "4", pageIndex: 5, pageLabel: "6", text: "Teams reduced review latency by 41% across three cohorts.", reason: "Primary empirical finding." },
        { id: "h4", slot: "7", pageIndex: 7, pageLabel: "8", text: "Multi-year drift remains untested under staffing turnover.", reason: "Unresolved longitudinal gap?" },
      ],
      takeaways: [],
      stats: { verified: 4, skipped: 0, bySlot: { "5": 1, "2": 1, "4": 1, "7": 1 } },
    };
    const deck = core.buildOfflineDefenseQADeck(
      { title: "Punctuation & Contrast Test", citekey: "punct2026", year: "2026", plan },
      { taxonomy: tax }
    );
    assert.ok(deck.cards.length >= 4);
    for (const c of deck.cards) {
      assert.ok(!c.answer.includes(".."), `Offline card answer must never emit double periods: ${c.answer}`);
    }
    const md = core.formatDefenseQAMarkdown(deck, tax, { scopeName: "Punctuation Test", dateISO: "2026-12-16" });
    const tsv = core.formatDefenseQAAnkiTSV(deck, tax);
    assert.ok(!md.includes(".. "), "Defense Q&A Markdown must contain zero '.. ' artifacts");
    assert.ok(!tsv.includes(".. "), "Defense Q&A Anki TSV must contain zero '.. ' artifacts");

    const batchHtml = core.renderAdvisorBriefHTML(
      {
        scopeName: "Contrast Check",
        items: [{ title: "Paper A", citekey: "a2026", status: "done", plan, pagesScanned: 10, verified: 4 }],
      },
      { mode: "batch", taxonomy: tax, dateISO: "2026-12-16" }
    );
    assert.ok(batchHtml.includes("--kpi-gold:#ffd400"), "Dark theme must retain vibrant #ffd400 KPI gold");
    assert.ok(batchHtml.includes("--kpi-gold:#b45309"), "Light & print themes must switch KPI gold to WCAG-readable #b45309");
    assert.ok(batchHtml.includes("color:var(--kpi-gold)"), "Verified Passages KPI must use var(--kpi-gold)");
  });

  it("v1.12.0 Wave 4B: pure-JS ZIP writer/reader verifies magic bytes, IEEE CRC-32, corrupt-CRC rejection & RFC-1951 DEFLATE", () => {
    const zlib = require("node:zlib");

    // 1. Canonical IEEE 802.3 CRC-32 check value ("123456789" -> 0xCBF43926)
    assert.equal(core.crc32Bytes("123456789"), 0xcbf43926);

    // 2. Pure-JS STORE ZIP build & round-trip extraction (including UTF-8 filenames & empty entry)
    const sampleXml = '<?xml version="1.0" encoding="utf-8"?><CodeBook xmlns="urn:QDA-XML:codebook:1.0"/>\n';
    const sampleTxt = "Verbatim qualitative excerpt with café, naïve & em-dash — verified.\n";
    const zipBytes = core.buildZipBytes([
      { name: "project.qde", data: sampleXml },
      { name: "sources/café-note.txt", data: sampleTxt },
      { name: "sources/empty.txt", data: "" },
    ]);
    assert.ok(zipBytes instanceof Uint8Array);
    // ZIP Local File Header magic: PK\x03\x04
    assert.equal(zipBytes[0], 0x50);
    assert.equal(zipBytes[1], 0x4b);
    assert.equal(zipBytes[2], 0x03);
    assert.equal(zipBytes[3], 0x04);
    // UTF-8 filename bit 11 (0x0800) set in general purpose flag
    const gpFlag = zipBytes[6] | (zipBytes[7] << 8);
    assert.equal(gpFlag & 0x0800, 0x0800);

    const parsedZip = core.readZipEntries(zipBytes);
    assert.equal(parsedZip.entries.length, 3);
    assert.equal(parsedZip.getText("project.qde"), sampleXml);
    assert.equal(parsedZip.getText("sources/café-note.txt"), sampleTxt);
    assert.equal(parsedZip.getText("sources/empty.txt"), "");
    assert.equal(parsedZip.entries[0].crc32, core.crc32Bytes(sampleXml));

    // 3. Corrupt byte inside payload must throw CRC-32 mismatch error
    const tampered = zipBytes.slice();
    const firstPayloadByte = 30 + "project.qde".length + 5;
    tampered[firstPayloadByte] ^= 0xff;
    assert.throws(() => core.readZipEntries(tampered), /CRC-32 mismatch/i);

    // 4. Pure-JS RFC-1951 DEFLATE decompression on real DEFLATE-compressed ZIP entries (NVivo/ATLAS.ti/MAXQDA compat)
    const buildDeflateZip = (entries) => {
      const chunks = [];
      const cdChunks = [];
      let offset = 0;
      for (const e of entries) {
        const nameB = Buffer.from(e.name, "utf8");
        const rawB = Buffer.from(e.data, "utf8");
        const compB = zlib.deflateRawSync(rawB);
        const crc = core.crc32Bytes(new Uint8Array(rawB));
        const lh = Buffer.alloc(30 + nameB.length);
        lh.writeUInt32LE(0x04034b50, 0);
        lh.writeUInt16LE(20, 4);
        lh.writeUInt16LE(0x0800, 6);
        lh.writeUInt16LE(8, 8); // DEFLATE
        lh.writeUInt32LE(crc, 14);
        lh.writeUInt32LE(compB.length, 18);
        lh.writeUInt32LE(rawB.length, 22);
        lh.writeUInt16LE(nameB.length, 26);
        nameB.copy(lh, 30);
        chunks.push(lh, compB);

        const cd = Buffer.alloc(46 + nameB.length);
        cd.writeUInt32LE(0x02014b50, 0);
        cd.writeUInt16LE(20, 4);
        cd.writeUInt16LE(20, 6);
        cd.writeUInt16LE(0x0800, 8);
        cd.writeUInt16LE(8, 10);
        cd.writeUInt32LE(crc, 16);
        cd.writeUInt32LE(compB.length, 20);
        cd.writeUInt32LE(rawB.length, 24);
        cd.writeUInt16LE(nameB.length, 28);
        cd.writeUInt32LE(offset, 42);
        nameB.copy(cd, 46);
        cdChunks.push(cd);
        offset += lh.length + compB.length;
      }
      const cdBuf = Buffer.concat(cdChunks);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(entries.length, 8);
      eocd.writeUInt16LE(entries.length, 10);
      eocd.writeUInt32LE(cdBuf.length, 12);
      eocd.writeUInt32LE(offset, 16);
      return new Uint8Array(Buffer.concat([...chunks, cdBuf, eocd]));
    };

    const bigXml = core.buildRefiQdaCodebookXML(core.resolveTaxonomy(), {
      origin: "External CAQDAS Test " + "long-description-token ".repeat(40),
    });
    const deflZip = buildDeflateZip([{ name: "project.qde", data: bigXml }]);
    const extracted = core.readZipEntries(deflZip);
    assert.equal(extracted.entries[0].method, 8);
    assert.equal(extracted.getText("project.qde"), bigXml);
    const parsedDefl = core.parseRefiQdaArchive(deflZip);
    assert.equal(parsedDefl.palette.slots.length, 9);
  });

  it("v1.12.0 Wave 4B: REFI-QDA 1.0 .qdpx emits valid schema, UUIDs, exact PDF rects, verbatim offsets, NoteRefs & XML escaping", () => {
    const tax = core.resolveTaxonomy();
    const profiles = core.normalizeResearchProfiles([
      {
        id: "obj1",
        name: "Civic Trust & Governance",
        color: "#FFD400",
        objective: "Examine institutional & relational trust.",
        lenses: ["Relational Trust: Reciprocal care across cohorts"],
      },
    ]);

    const mdText = "Intro paragraph.\n\nCommunity stewardship relies on transparent <rules> & \"shared\" norms.\n\nEnd.";
    const mdSpanStart = mdText.indexOf("Community stewardship");
    const mdSpanText = 'Community stewardship relies on transparent <rules> & "shared" norms.';
    const mdPlan = core.markdownSpansToTriagePlan(
      mdText,
      [{ slot: "5", start: mdSpanStart, end: mdSpanStart + mdSpanText.length, text: mdSpanText, reason: "Core framework & definition" }],
      tax
    );
    assert.equal(mdPlan.sourceText, mdText);
    assert.equal(mdPlan.highlights[0].start, mdSpanStart);
    assert.equal(mdPlan.highlights[0].end, mdSpanStart + mdSpanText.length);

    const pdfExcerpt1 = "Survey responses from 212 gardeners indicate higher neighbor trust.";
    const pdfExcerpt2 = 'Future work should test rural settings & "edge" <cases> \u{1F338}.';
    const batchData = {
      scopeName: "Mixed Pilot <Study> & Corpus",
      dateISO: "2026-12-16",
      taxonomy: tax,
      activeProfiles: profiles,
      items: [
        {
          title: "Urban Gardens & Trust",
          citekey: "gardens2024",
          year: "2024",
          status: "done",
          pdfPath: "Papers/gardens2024.pdf",
          plan: {
            highlights: [
              {
                id: "c0_h1",
                slot: "4",
                pageIndex: 0,
                pageLabel: "101",
                text: pdfExcerpt1,
                reason: "Main empirical finding",
                rects: [[54.2, 620.4, 290.6, 645.1], [54.1, 600.2, 210.3, 618.4]],
                zoteroUri: "zotero://open-pdf/library/items/PDFKEY1?page=1&annotation=ANN1",
              },
              {
                id: "c0_h2",
                slot: "7",
                pageIndex: 2,
                pageLabel: "103",
                text: pdfExcerpt2,
                reason: "Open gap noted by author",
                isManual: true,
                rects: [[310.0, 500.0, 540.0, 522.0]],
              },
            ],
          },
          synthesis: {
            thesis: "Shared plots sustain neighborly reciprocity.",
            projectConnectionsList: [
              {
                profileId: "obj1",
                projectTitle: "Civic Trust & Governance",
                items: [{ lens: "Relational Trust", text: "Empirical support", highlightIds: ["c0_h1"] }],
              },
            ],
          },
        },
        {
          title: "Field Memo 01",
          citekey: "memo2026",
          year: "2026",
          status: "done",
          pdfPath: "Notes/Field_Memo_01.md",
          sourceKind: "markdown",
          plan: mdPlan,
        },
      ],
    };

    const qdpx = core.exportRefiQdaQDPX(batchData, { taxonomy: tax, activeProfiles: profiles, dateISO: "2026-12-16" });
    const zip = core.readZipEntries(qdpx.bytes);
    const qde = zip.getText("project.qde");
    assert.ok(qde, "Archive must contain project.qde");
    assert.ok(qde.includes('xmlns="urn:QDA-XML:project:1.0"'), "Must declare REFI-QDA 1.0 project namespace");
    assert.ok(!qde.includes("\u{1F338}"), "Must contain zero flower glyphs");
    assert.ok(qde.includes("&lt;Study&gt; &amp; Corpus"), "Must XML-escape title entities");
    assert.ok(qde.includes('color="#5FB236"') && qde.includes('color="#E56EEE"'), "Must preserve exact taxonomy hex colors");

    // Every guid & targetGUID must be a valid RFC-4122 UUID
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const definedGuids = new Set();
    for (const gm of qde.matchAll(/\bguid="([^"]+)"/g)) {
      assert.match(gm[1], uuidRe, `Invalid guid UUID: ${gm[1]}`);
      definedGuids.add(gm[1]);
    }
    assert.ok(definedGuids.size >= 15);
    for (const tm of qde.matchAll(/\btargetGUID="([^"]+)"/g)) {
      assert.match(tm[1], uuidRe, `Invalid targetGUID UUID: ${tm[1]}`);
      assert.ok(definedGuids.has(tm[1]), `Dangling targetGUID ${tm[1]} not found in project.qde`);
    }

    // Verify PDFSelection coordinates mapped accurately from verified PDF.js rects
    assert.ok(
      qde.includes('<PDFSelection ') &&
      qde.includes('page="0" firstX="54" firstY="600" secondX="291" secondY="645"'),
      "Must emit rounded bounding-box PDFSelection coordinates from verified rects"
    );
    assert.ok(qde.includes('page="2" firstX="310" firstY="500" secondX="540" secondY="522"'));

    // Verify exact startPosition/endPosition substring fidelity across EVERY TextSource in archive
    const expectedExcerpts = [
      pdfExcerpt1,
      'Future work should test rural settings & "edge" <cases> ●.',
      mdSpanText,
    ];
    const matchedExcerpts = [];
    const tsRe = /<TextSource\b[^>]*plainTextPath="internal:\/\/([^"]+)"[^>]*>([\s\S]*?)<\/TextSource>/g;
    let tsm;
    while ((tsm = tsRe.exec(qde)) !== null) {
      const srcTxt = zip.getText(`sources/${tsm[1]}`);
      assert.ok(typeof srcTxt === "string" && srcTxt.length > 0, `Missing internal source sources/${tsm[1]}`);
      const selRe = /<PlainTextSelection\b[^>]*startPosition="(\d+)"[^>]*endPosition="(\d+)"[^>]*>/g;
      let sm;
      while ((sm = selRe.exec(tsm[2])) !== null) {
        const start = Number(sm[1]);
        const end = Number(sm[2]);
        assert.ok(end > start && end <= srcTxt.length);
        matchedExcerpts.push(srcTxt.slice(start, end));
      }
    }
    assert.deepEqual(matchedExcerpts, expectedExcerpts);

    // Verify Research Objective lens cross-coding produced 2 <Coding> entries on c0_h1
    assert.ok(qde.includes('name="Objective: Civic Trust &amp; Governance"'));
    assert.ok(qde.includes('name="Relational Trust"'));
    assert.equal(qdpx.stats.pdfSourceCount, 1);
    assert.equal(qdpx.stats.textSourceCount, 2);
    assert.equal(qdpx.stats.pdfSelectionCount, 2);
    assert.equal(qdpx.stats.textSelectionCount, 3);
    assert.equal(qdpx.stats.noteCount, 3);
  });

  it("v1.12.0 Wave 4B: REFI-QDA .qdc & .qdpx codebook import round-trips cleanly and handles external CAQDAS sub-codes & >9 overflow", () => {
    const customSlots = core.DEFAULT_SLOTS.map((s) =>
      s.num === "4"
        ? { ...s, hex: "#22C55E", name: "Empirical Evidence", label: "Quantitative & qualitative outcomes" }
        : s
    );
    const tax = core.resolveTaxonomy({ own: customSlots });
    const profiles = core.normalizeResearchProfiles([
      { id: "p1", name: "Policy Lens", color: "#38BDF8", objective: "Track governance shifts", lenses: ["Accountability: Formal oversight"] },
    ]);

    // 1. Standalone .qdc round-trip + auto-detection in parseMethodologyPack
    const qdcXml = core.buildRefiQdaCodebookXML(tax, { activeProfiles: profiles });
    assert.ok(qdcXml.includes('xmlns="urn:QDA-XML:codebook:1.0"'));
    const parsedPack = core.parseMethodologyPack(qdcXml);
    assert.equal(parsedPack.kind, "refi-qda-codebook");
    assert.equal(parsedPack.palette.slots.length, 9);
    const s4 = parsedPack.palette.slots.find((s) => s.num === "4");
    assert.equal(s4.hex, "#22C55E");
    assert.equal(s4.name, "Empirical Evidence");
    assert.equal(s4.label, "Quantitative & qualitative outcomes");
    assert.equal(parsedPack.objectives.length, 1);
    assert.equal(parsedPack.objectives[0].name, "Policy Lens");

    // 2. Full .qdpx archive round-trip
    const qdpx = core.exportRefiQdaQDPX({ title: "Roundtrip Test", plan: { highlights: [] } }, { taxonomy: tax, activeProfiles: profiles });
    const archiveParsed = core.parseRefiQdaArchive(qdpx.bytes);
    assert.equal(archiveParsed.kind, "refi-qda-archive");
    assert.equal(archiveParsed.palette.slots.length, 9);
    assert.equal(archiveParsed.palette.slots.find((s) => s.num === "4").name, "Empirical Evidence");

    // 3. External colleague NVivo/ATLAS.ti/MAXQDA .qdc codebook (11 top-level codes, #RGB, #FFRRGGBB, missing color, nested sub-codes)
    const colleagueQdc = `<?xml version="1.0" encoding="utf-8"?>
<CodeBook xmlns="urn:QDA-XML:codebook:1.0" origin="NVivo 14">
  <Codes>
    <Code guid="11111111-1111-4111-8111-111111111101" name="Agency &amp; Power" isCodable="true" color="#f0a">
      <Description>Institutional &amp; personal agency</Description>
    </Code>
    <Code guid="11111111-1111-4111-8111-111111111102" name="Affect" isCodable="true" color="#FF12AB34">
      <Code guid="11111111-1111-4111-8111-111111111199" name="Joy" isCodable="true" color="#00FF00"/>
      <Code guid="11111111-1111-4111-8111-111111111198" name="Dread" isCodable="true" color="#FF0000"/>
    </Code>
    <Code guid="11111111-1111-4111-8111-111111111103" name="No Color Code" isCodable="true"/>
    <Code guid="11111111-1111-4111-8111-111111111104" name="Code 4" isCodable="true" color="#112233"/>
    <Code guid="11111111-1111-4111-8111-111111111105" name="Code 5" isCodable="true" color="#223344"/>
    <Code guid="11111111-1111-4111-8111-111111111106" name="Code 6" isCodable="true" color="#334455"/>
    <Code guid="11111111-1111-4111-8111-111111111107" name="Code 7" isCodable="true" color="#445566"/>
    <Code guid="11111111-1111-4111-8111-111111111108" name="Code 8" isCodable="true" color="#556677"/>
    <Code guid="11111111-1111-4111-8111-111111111109" name="Code 9" isCodable="true" color="#667788"/>
    <Code guid="11111111-1111-4111-8111-111111111110" name="Overflow Ten" isCodable="true" color="#778899"/>
    <Code guid="11111111-1111-4111-8111-111111111111" name="Overflow Eleven" isCodable="true" color="#8899AA"/>
  </Codes>
</CodeBook>`;
    const parsedExt = core.parseRefiQdaCodebookXML(colleagueQdc);
    assert.equal(parsedExt.origin, "NVivo 14");
    assert.equal(parsedExt.totalTopLevelCodes, 11);
    assert.equal(parsedExt.mappedCount, 9);
    assert.equal(parsedExt.overflowCount, 2);
    assert.deepEqual(parsedExt.overflowNames, ["Overflow Ten", "Overflow Eleven"]);
    assert.equal(parsedExt.palette.slots[0].name, "Agency & Power");
    assert.equal(parsedExt.palette.slots[0].hex, "#FF00AA");
    assert.equal(parsedExt.palette.slots[0].label, "Institutional & personal agency");
    assert.equal(parsedExt.palette.slots[1].hex, "#12AB34");
    assert.equal(parsedExt.palette.slots[1].label, "Sub-codes: Joy, Dread");
    assert.match(parsedExt.palette.slots[2].hex, /^#[0-9A-F]{6}$/);
    // Must validate cleanly under parsePaletteJSON (Note-Taker tnt-palette-v1 schema compat!)
    const tntValid = core.parsePaletteJSON(parsedExt.palette.raw);
    assert.equal(Object.keys(tntValid).length, 9);
  });

  it("v1.12.0 Wave 4B: Qualitative Coded-Excerpt Table (.csv / .tsv) enforces exact 11 columns & strict RFC-4180 quoting", () => {
    const tax = core.resolveTaxonomy();
    const trickyQuote = 'Participants said, "trust grows slowly,\nline two stays quoted" in urban sites.';
    const trickyMemo = 'Manual memo with "quotes", commas, and\nmultiline note.';
    const data = {
      items: [
        {
          title: 'Study A: "Fieldwork", Vol. 2',
          citekey: "smith2025",
          year: "2025",
          status: "done",
          plan: {
            highlights: [
              {
                id: "h1",
                slot: "4",
                pageIndex: 3,
                pageLabel: "14",
                text: trickyQuote,
                reason: "[AI] Empirical quote with, comma",
                zoteroUri: "zotero://open-pdf/library/items/ATT1?page=4&annotation=ANN1",
              },
              {
                id: "h2",
                slot: "2",
                pageIndex: 4,
                pageLabel: "15",
                text: "Manual ethical reflection excerpt.",
                reason: trickyMemo,
                isManual: true,
                zoteroUri: "zotero://open-pdf/library/items/ATT1?page=5&annotation=ANN2",
              },
            ],
          },
        },
      ],
    };

    const csv = core.formatCodedExcerptsCSV(data, { taxonomy: tax });
    assert.ok(!csv.includes("\u{1F338}"), "CSV must contain zero flower glyphs");

    // Strict RFC-4180 CSV parser verifying exact fields despite embedded commas, quotes & newlines
    const parseRfc4180 = (text) => {
      const rows = [];
      let row = [];
      let field = "";
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
          if (ch === '"') {
            if (text[i + 1] === '"') {
              field += '"';
              i++;
            } else {
              inQuotes = false;
            }
          } else {
            field += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(field);
          field = "";
        } else if (ch === "\n") {
          row.push(field);
          if (row.length > 1 || row[0] !== "") rows.push(row);
          row = [];
          field = "";
        } else if (ch !== "\r") {
          field += ch;
        }
      }
      if (field || row.length) {
        row.push(field);
        rows.push(row);
      }
      return rows;
    };

    const parsedRows = parseRfc4180(csv);
    assert.equal(parsedRows.length, 3, "Header + 2 data rows despite embedded newlines");
    assert.deepEqual(parsedRows[0], core.CODED_EXCERPTS_COLUMNS);
    assert.equal(parsedRows[1].length, 11);
    assert.equal(parsedRows[1][0], 'Study A: "Fieldwork", Vol. 2');
    assert.equal(parsedRows[1][1], "smith2025");
    assert.equal(parsedRows[1][2], "2025");
    assert.equal(parsedRows[1][3], "14");
    assert.equal(parsedRows[1][4], "4");
    assert.equal(parsedRows[1][6], "#5FB236");
    assert.equal(parsedRows[1][7], "AI");
    assert.equal(parsedRows[1][8], trickyQuote);
    assert.equal(parsedRows[1][9], "Empirical quote with, comma");
    assert.equal(parsedRows[1][10], "zotero://open-pdf/library/items/ATT1?page=4&annotation=ANN1");

    assert.equal(parsedRows[2][7], "Manual");
    assert.equal(parsedRows[2][9], trickyMemo);

    // TSV & UTF-8 BOM option check
    const tsv = core.formatCodedExcerptsCSV(data, { taxonomy: tax, delimiter: "\t", includeBom: true });
    assert.ok(tsv.startsWith("\uFEFFSource_Title\tCitekey\tYear\t"));
  });

  it("Sprint 3: EPUB, HTML snapshot, VTT/SRT/Whisper, OCR/Vision & Cross-Lingual mode", async () => {
    const epubBytes = core.buildZipBytes([
      { name: "META-INF/container.xml", data: '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>' },
      { name: "OEBPS/content.opf", data: '<package><metadata><dc:title>Test Monograph</dc:title></metadata><manifest><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>' },
      { name: "OEBPS/ch1.xhtml", data: '<html><body><h1>Intro</h1><p>Empirical authenticity judgments depend on perceived causal history and provenance chains.</p></body></html>' },
    ]);
    const epub = core.extractPagesFromEpubBytes(epubBytes);
    assert.equal(epub.chapterCount, 1);
    const snap = core.extractPagesFromHtmlSnapshot('<html lang="en"><body><script>bad()</script><article><h1>Title</h1><p>' + 'Substantive archival prose about provenance verification across institutional repositories. '.repeat(3) + '</p></article></body></html>');
    assert.equal(snap.modality, "html-snapshot");
    const vtt = core.extractPagesFromTranscript("WEBVTT\n\n00:00:05.000 --> 00:00:12.000\n<v Speaker>Authenticity requires provenance.</v>");
    assert.equal(vtt.cueCount, 1);
    const ocrPrompt = core.buildVisionOcrPrompt([{ pageNumber: 1, dataUrl: "data:image/jpeg;base64,AAAA" }]);
    assert.equal(JSON.parse(core.buildGeminiRequest({ apiKey: "k" }, ocrPrompt).body).contents[0].parts[1].inlineData.mimeType, "image/jpeg");
    assert.deepEqual(core.buildOcrMyPdfArgs("a.pdf", "b.pdf", { language: "eng+por" }), ["--skip-text", "--deskew", "-l", "eng+por", "a.pdf", "b.pdf"]);
    assert.deepEqual(core.buildOcrMyPdfArgs("a.pdf", "b.pdf", { language: "eng", sidecarPath: "b.txt" }), ["--skip-text", "--deskew", "--sidecar", "b.txt", "-l", "eng", "a.pdf", "b.pdf"]);
    const tax = { slots: core.DEFAULT_SLOTS.slice(0, 5) };
    const ptPages = core.buildSyntheticPagesFromBlocks([{ label: "7", text: "A autenticidade percebida depende da proveniencia verificavel." }]);
    const xlPlan = await core.runTriage({
      pages: ptPages,
      taxonomy: tax,
      opts: { outputLanguage: "English", includeGloss: true },
      llm: async () => JSON.stringify({
        highlights: [{ id: "h1", page: 1, slot: "4", quote: "A autenticidade percebida depende da proveniencia verificavel.", reason: "Main finding", gloss: "Perceived authenticity depends on verifiable provenance." }],
        takeaways: [],
      }),
    });
    assert.match(xlPlan.highlights[0].gloss, /Perceived authenticity/);
  });

  it("Sprint 4: FSRS-4.5, Obsidian SR Markdown, Anki TSV & real sqlite3 .apkg integrity", () => {
    const fs = require("node:fs");
    const os = require("node:os");
    const path = require("node:path");
    const { execFileSync } = require("node:child_process");

    const sGood = core.computeFsrsInitialState({ rating: 3, desiredRetention: 0.9, dateISO: "2026-12-21" });
    const next = core.projectFsrsNextReview(sGood, 3, sGood.intervalDays);
    assert.ok(next.stability > sGood.stability);

    const card = {
      slot: "4", slotHex: "#5FB236", slotName: "Findings", archetype: "claim", archetypeLabel: "Key Finding",
      question: "What does provenance signal?", answer: "Institutional continuity.",
      quotes: [{ text: "Verifiable provenance signals institutional continuity across editions.", pageLabel: "9", backlink: "zotero://open-pdf/library/items/ABCD1234?page=9" }],
      pageLabels: ["9"], citekey: "doe2025", authorYear: "Doe 2025", sourceTitle: "Study", year: 2025, highlightIds: ["h1"],
    };
    const md = core.formatDefenseQAMarkdown({ cards: [card] }, null, { scopeName: "Zot", dateISO: "2026-12-21" });
    assert.match(md, /fsrs_scheduler: "FSRS-4\.5"/);
    assert.match(md, /<!--SR:!\d{4}-\d{2}-\d{2},\d+,250-->/);
    const tsv = core.formatDefenseQAAnkiTSV({ cards: [card] }, null, { deckName: "Aporia Atelier::Zot" });
    assert.match(tsv, /^#deck:Aporia Atelier::Zot/m);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ztpt-apkg-"));
    try {
      const pkg = core.exportDefenseQAAnkiAPKG({ cards: [card] }, null, { scopeName: "Zot", dateISO: "2026-12-21" });
      const outPath = path.join(tmpDir, "zot.apkg");
      fs.writeFileSync(outPath, pkg.bytes);
      const out = execFileSync("python3", [
        "-c",
        `import sqlite3, zipfile, tempfile, os, sys
with zipfile.ZipFile(sys.argv[1], "r") as z:
    assert z.testzip() is None
    db = z.read("collection.anki2")
fd, p = tempfile.mkstemp(suffix=".anki2"); os.write(fd, db); os.close(fd)
try:
    c = sqlite3.connect(p)
    assert c.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    assert c.execute("SELECT COUNT(*) FROM notes").fetchone()[0] == 1
    assert c.execute("SELECT COUNT(*) FROM cards").fetchone()[0] == 1
    c.close()
finally:
    os.remove(p)
print("OK")`,
        outPath,
      ], { encoding: "utf8" }).trim();
      assert.equal(out, "OK");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("Visual Studio Guide SVGs and Objectives Bridge SVG render valid Dark & Light diagrams", () => {
    assert.ok(Array.isArray(core.TRIAGE_STUDIO_GUIDE_TABS) && core.TRIAGE_STUDIO_GUIDE_TABS.length === 5);
    for (const tab of core.TRIAGE_STUDIO_GUIDE_TABS) {
      for (const theme of ["dark", "light"]) {
        const svg = core.renderTriageStudioGuideSVG(tab.id, theme);
        assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"));
      }
    }
    assert.ok(Array.isArray(core.RESEARCH_OBJECTIVES_GUIDE_TABS) && core.RESEARCH_OBJECTIVES_GUIDE_TABS.length === 4);
    for (const tab of core.RESEARCH_OBJECTIVES_GUIDE_TABS) {
      for (const theme of ["dark", "light"]) {
        const oSvg = core.renderObjectivesGuideTabSVG(tab.id, theme);
        assert.ok(oSvg.startsWith("<svg ") && oSvg.endsWith("</svg>"));
      }
    }
    assert.ok(core.renderObjectivesBridgeSVG("dark").startsWith("<svg "));
    assert.ok(core.renderObjectivesBridgeSVG("light").startsWith("<svg "));
    assert.ok(core.RESEARCH_OBJECTIVES_VISUAL_SPEC && core.RESEARCH_OBJECTIVES_VISUAL_SPEC.workedExample);
  });
});
