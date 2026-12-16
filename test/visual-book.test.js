"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const core = require("../addon/content/triage-core.js");
const vb = require("../addon/content/visual-book-core.js");

function parseDrawingFromMarkdown(md) {
  const m = /## Drawing\s*\n```json\n([\s\S]*?)\n```/.exec(md);
  assert.ok(m, "expected uncompressed ```json block under ## Drawing");
  return JSON.parse(m[1]);
}

function rectsOverlap(a, b) {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

function assertStrictlyInside(child, parent, label, tol = 1) {
  assert.ok(
    child.x >= parent.x - tol,
    `${label}: child.x (${child.x}) < parent.x (${parent.x})`
  );
  assert.ok(
    child.y >= parent.y - tol,
    `${label}: child.y (${child.y}) < parent.y (${parent.y})`
  );
  assert.ok(
    child.x + child.width <= parent.x + parent.width + tol,
    `${label}: child right (${child.x + child.width}) > parent right (${parent.x + parent.width})`
  );
  assert.ok(
    child.y + child.height <= parent.y + parent.height + tol,
    `${label}: child bottom (${child.y + child.height}) > parent bottom (${parent.y + parent.height})`
  );
}

function makeRichFixtureInput() {
  return {
    title: "Urban Commons, Civic Memory, and Collaborative Land Stewardship",
    subtitle: "Chen & Patel (2025) · Journal of Civic Ecology · 18 pages",
    citekey: "chenPatel2025UrbanCommons",
    citation: "Chen, L., & Patel, R. (2025). Urban commons, civic memory, and collaborative land stewardship. Journal of Civic Ecology, 14(2), 101–124.",
    sourceNotePath: "Literature/@chenPatel2025UrbanCommons.md",
    pdfPath: "Papers/chen-patel-2025.pdf",
    zoteroParentKey: "ABCD1234",
    zoteroLibPath: "library",
    thesis: "Neighborhood stewardship endures when everyday material maintenance practices reinforce shared governance norms rather than relying on short-term municipal grants.",
    modelLabel: "qwen2.5:7b",
    dateISO: "2026-12-13",
    stats: { verified: 7, skipped: 1, pagesScanned: 18, mode: "ai" },
    diagram: {
      title: "Stewardship Persistence Mechanism",
      subtitle: "Synthesized from verified highlights across methods, theory, and empirical findings",
      nodes: [
        { id: "n1", label: "Shared Plots", sublabel: "Weekly maintenance rituals", slot: "6" },
        { id: "n2", label: "Relational Trust", sublabel: "Third-place reciprocity", slot: "5" },
        { id: "n3", label: "Governance Norms", sublabel: "Durable local stewardship", slot: "4" },
        { id: "n4", label: "Water & Lease Risk", sublabel: "Municipal precarity", slot: "2" },
      ],
      edges: [
        { from: "n1", to: "n2", label: "builds" },
        { from: "n2", to: "n3", label: "stabilizes" },
        { from: "n4", to: "n3", label: "threatens" },
        { from: "n1", to: "n3", label: "reinforces" },
      ],
    },
    groups: [
      {
        slot: { num: "6", hex: "#9956BE", name: "Methods & Scope", label: "Design, sample, and analytical procedures", emoji: "🟣" },
        takeaways: [
          {
            text: "Three-year longitudinal ethnography paired with structured household surveys across twelve districts.",
            links: [{ label: "p. 104", url: "zotero://open-pdf/library/items/PDFKEY11?page=4" }],
          },
        ],
        quotes: [
          {
            text: "We tracked twelve neighborhood garden cooperatives over thirty-six months using field journals and annual resident surveys.",
            reason: "Specifies longitudinal sample and mixed field methodology.",
            pageLabel: "104",
            linkUrl: "zotero://open-pdf/library/items/PDFKEY11?page=4&annotation=ANN001",
          },
        ],
      },
      {
        slot: { num: "5", hex: "#2EA8E5", name: "Framework & Concepts", label: "Core theoretical constructs and definitions", emoji: "🔵" },
        takeaways: [
          {
            text: "Reframes urban plots as infrastructural third places linking material care with civic accountability.",
            links: [{ label: "p. 107", url: "[[Papers/chen-patel-2025.pdf#page=7]]" }],
          },
        ],
        quotes: [
          {
            text: "Civic stewardship operates as an infrastructural third place where material care visibly anchors collective accountability.",
            reason: "Defines primary conceptual construct.",
            pageLabel: "107",
            linkUrl: "[[Papers/chen-patel-2025.pdf#page=7]]",
          },
          {
            text: "Reciprocal maintenance schedules sustain trust even when formal neighborhood associations undergo leadership turnover.",
            reason: "Explains mechanism of institutional continuity.",
            pageLabel: "108",
            linkUrl: "[[Papers/chen-patel-2025.pdf#page=8]]",
          },
        ],
      },
      {
        slot: { num: "4", hex: "#5FB236", name: "Empirical Findings", label: "Observed outcomes and evidence", emoji: "🟢" },
        takeaways: [
          {
            text: "Weekly hands-on participation correlated with higher perceived neighbor reliability across all surveyed cohorts.",
            links: [{ label: "p. 114", url: "zotero://open-pdf/library/items/PDFKEY11?page=14" }],
          },
        ],
        quotes: [
          {
            text: "Survey responses from 212 participating households showed sustained increases in perceived neighbor reliability over three seasons.",
            reason: "Core quantitative survey outcome.",
            pageLabel: "114",
            linkUrl: "zotero://open-pdf/library/items/PDFKEY11?page=14&annotation=ANN002",
          },
          {
            text: "Sites retaining self-managed tool libraries weathered two municipal funding freezes without losing core volunteer cohorts.",
            reason: "Demonstrates resilience independent of grant cycles.",
            pageLabel: "116",
            linkUrl: "zotero://open-pdf/library/items/PDFKEY11?page=16&annotation=ANN003",
          },
        ],
      },
      {
        slot: { num: "2", hex: "#F19837", name: "Tensions & Limits", label: "Contradictions, friction, and constraints", emoji: "🟠" },
        takeaways: [
          {
            text: "Short-term land leases and seasonal water shutoffs repeatedly destabilize newly formed cooperatives.",
            links: [{ label: "p. 119", url: "zotero://open-pdf/library/items/PDFKEY11?page=19" }],
          },
        ],
        quotes: [
          {
            text: "Gardeners consistently named insecure annual land permits and metered water fees as the primary threats to continuity.",
            reason: "Highlights practical institutional friction.",
            pageLabel: "119",
            linkUrl: "zotero://open-pdf/library/items/PDFKEY11?page=19&annotation=ANN004",
          },
        ],
      },
      {
        slot: { num: "7", hex: "#E56EEE", name: "Open Questions", label: "Future directions and research gaps", emoji: "●" },
        takeaways: [],
        quotes: [
          {
            text: "Future research should examine whether digital coordination platforms strengthen or dilute face-to-face reciprocity in younger cohorts.",
            reason: "Explicit future inquiry direction.",
            pageLabel: "122",
            linkUrl: "zotero://open-pdf/library/items/PDFKEY11?page=22&annotation=ANN005",
          },
        ],
      },
    ],
    projectConnections: {
      projectTitle: "Civic Ecology Grant",
      items: [
        {
          lens: "Governance",
          text: "Tool-library self-management directly informs our community charter design for municipal resilience.",
          highlightIds: ["c0_h4"],
          links: [{ label: "p. 116", url: "zotero://open-pdf/library/items/PDFKEY11?page=16&annotation=ANN003" }],
        },
        {
          lens: "Policy Risk",
          text: "Annual permit precarity underscores why our pilot requires multi-year land-trust covenants.",
          highlightIds: ["c0_h5"],
          links: [{ label: "p. 119", url: "zotero://open-pdf/library/items/PDFKEY11?page=19&annotation=ANN004" }],
        },
      ],
    },
  };
}

describe("visual-book-core geometry, themes, and topologies", () => {
  for (const layout of ["bento", "radial", "flow"]) {
    for (const theme of ["dark", "light"]) {
      it(`renders valid zero-overlap Excalidraw Visual Book for layout=${layout}, theme=${theme}`, () => {
        const input = makeRichFixtureInput();
        const result = vb.renderVisualBookFile(input, { layout, theme });

        // 1. Valid frontmatter & sections
        assert.match(result.markdown, /^---\n[\s\S]*excalidraw-plugin: parsed[\s\S]*\n---/);
        assert.match(result.markdown, /tpt_generated_hash: "[0-9a-f]{16}"/);
        assert.ok(result.markdown.includes("# Excalidraw Data"));
        assert.ok(result.markdown.includes("## Text Elements"));
        assert.ok(result.markdown.includes("## Element Links"));
        assert.ok(result.markdown.includes("🎯 Why It Matters — Civic Ecology Grant"));

        // 2. Valid JSON drawing
        const drawing = parseDrawingFromMarkdown(result.markdown);
        assert.equal(drawing.type, "excalidraw");
        assert.equal(drawing.version, 2);
        assert.equal(drawing.appState.theme, theme);
        assert.ok(Array.isArray(drawing.elements) && drawing.elements.length > 20);

        const byId = new Map(drawing.elements.map((e) => [e.id, e]));

        // 3. Every text element appears in ## Text Elements and has required Excalidraw fields
        for (const el of drawing.elements) {
          assert.equal(el.isDeleted, false);
          assert.equal(el.roughness, 0);
          assert.ok(typeof el.version === "number" && el.version >= 1);
          assert.ok(typeof el.versionNonce === "number");
          if (el.type === "text") {
            assert.ok(result.markdown.includes(`^${el.id}`), `missing text element ^${el.id}`);
          }
          if (el.link) {
            assert.ok(result.markdown.includes(`${el.id}: ${el.link}`), `missing element link for ${el.id}`);
          }
        }

        // 4. Automated Geometry Collision Assertion: 0 overlapping top-level cards!
        const topCards = drawing.elements.filter(
          (e) => e.type === "rectangle" && e.customData && e.customData.tptRole === "top-card"
        );
        assert.ok(topCards.length >= 7, `expected hero + diagram + 5 categories + objective + footer, got ${topCards.length}`);

        for (let i = 0; i < topCards.length; i++) {
          for (let j = i + 1; j < topCards.length; j++) {
            const a = topCards[i];
            const b = topCards[j];
            assert.equal(
              rectsOverlap(a, b),
              false,
              `[${layout}/${theme}] Top-level cards overlapped: ${a.customData.tptKind}(${a.x},${a.y},${a.width}x${a.height}) vs ${b.customData.tptKind}(${b.x},${b.y},${b.width}x${b.height})`
            );
          }
        }

        // 5. Every bound text element fits strictly inside its container rectangle
        for (const el of drawing.elements) {
          if (el.type === "text" && el.containerId) {
            const parent = byId.get(el.containerId);
            assert.ok(parent, `missing container ${el.containerId} for text ${el.id}`);
            assertStrictlyInside(el, parent, `bound text ${el.id} inside ${parent.id}`);
          }
        }

        // 6. Every text element owned by a top-level card fits strictly inside that parent card
        for (const el of drawing.elements) {
          if (el.type === "text" && el.customData?.tptParentCardId) {
            const parentCard = byId.get(el.customData.tptParentCardId);
            assert.ok(parentCard, `missing parent card ${el.customData.tptParentCardId}`);
            assertStrictlyInside(el, parentCard, `text ${el.id} inside top-card ${parentCard.customData.tptKind}`);
          }
          if (el.type === "text" && el.customData?.tptQuoteRectId) {
            const qRect = byId.get(el.customData.tptQuoteRectId);
            assert.ok(qRect, `missing quote rect ${el.customData.tptQuoteRectId}`);
            assertStrictlyInside(el, qRect, `quote text ${el.id} inside quote sub-card ${qRect.id}`);
          }
        }

        // 7. Diagram concept pills & edge labels never overlap each other
        const nodeRects = drawing.elements.filter((e) => e.type === "rectangle" && e.customData?.tptNodeId);
        assert.equal(nodeRects.length, 4);
        for (let i = 0; i < nodeRects.length; i++) {
          for (let j = i + 1; j < nodeRects.length; j++) {
            assert.equal(rectsOverlap(nodeRects[i], nodeRects[j]), false, "diagram pills must not overlap");
          }
        }
        const edgeLabels = drawing.elements.filter((e) => e.type === "text" && e.customData?.tptEdgeLabel);
        for (let i = 0; i < edgeLabels.length; i++) {
          for (let j = i + 1; j < edgeLabels.length; j++) {
            assert.equal(
              rectsOverlap(edgeLabels[i], edgeLabels[j]),
              false,
              `[${layout}/${theme}] diagram edge labels overlapped: "${edgeLabels[i].text}" vs "${edgeLabels[j].text}"`
            );
          }
        }

        // 8. Layout-specific arrow sanity checks
        const arrows = drawing.elements.filter((e) => e.type === "arrow");
        if (layout === "radial") {
          assert.ok(arrows.length >= 5, "radial hub must draw arrows to category wing cards");
        } else if (layout === "flow") {
          assert.ok(arrows.length >= 3, "flow layout must draw horizontal arrows between lanes");
        }
      });
    }
  }

  it("uses 100% custom user taxonomy colors and names with zero built-in leaks and readable contrast", () => {
    const customInput = {
      title: "Custom Archival Survey",
      dateISO: "2026-12-13",
      groups: [
        {
          slot: { num: "1", hex: "#0E4D64", name: "Field Notes", label: "On-site observations", emoji: "🧭" },
          takeaways: [{ text: "Observed recurring spatial pattern." }],
          quotes: [{ text: "Every workshop bench faced the central courtyard window.", pageLabel: "12", linkUrl: "[[archive.pdf#page=12]]" }],
        },
        {
          slot: { num: "2", hex: "#FFFFFF", name: "Archival White", label: "Pure white custom slot test", emoji: "⚪" },
          takeaways: [],
          quotes: [{ text: "Ledger entries remained complete through 1984.", pageLabel: "19", linkUrl: "[[archive.pdf#page=19]]" }],
        },
      ],
    };

    for (const theme of ["dark", "light"]) {
      const res = vb.renderVisualBookFile(customInput, { layout: "bento", theme });
      assert.ok(res.markdown.includes("Field Notes"));
      assert.ok(res.markdown.includes("Archival White"));
      assert.ok(!res.markdown.includes("Deep Violet"));
      assert.ok(!res.markdown.includes("Bright Magenta"));
      assert.ok(!res.markdown.includes("Slate Gray"));

      const pal1 = vb.computeSlotPalette("#0E4D64", theme);
      const palWhite = vb.computeSlotPalette("#FFFFFF", theme);
      assert.ok(vb.contrastRatio(pal1.headerText, pal1.headerBg) >= 4.5);
      assert.ok(vb.contrastRatio(palWhite.headerText, palWhite.headerBg) >= 4.5);
    }
  });

  it("enforces manual-edit safety guard via tpt_generated_hash", () => {
    const res = vb.renderVisualBookFile(makeRichFixtureInput(), { layout: "bento", theme: "dark" });
    const checkFresh = vb.isUntouchedAutoGenerated(res.markdown);
    assert.equal(checkFresh.hasHash, true);
    assert.equal(checkFresh.untouched, true);
    assert.equal(checkFresh.storedHash, res.hash);

    const edited = res.markdown.replace("Urban Commons, Civic Memory", "Hand-Edited Custom Title");
    const checkEdited = vb.isUntouchedAutoGenerated(edited);
    assert.equal(checkEdited.hasHash, true);
    assert.equal(checkEdited.untouched, false);

    const legacy = "---\nexcalidraw-plugin: parsed\n---\n# Excalidraw Data\n";
    const checkLegacy = vb.isUntouchedAutoGenerated(legacy);
    assert.equal(checkLegacy.hasHash, false);
    assert.equal(checkLegacy.untouched, false);
  });

  it("extracts offline highlights from Markdown (marks, spans, ZotFlow & [!tnt-N] callouts) with zero AI", () => {
    const tax = core.resolveTaxonomy();
    const md = [
      "# Reading Note",
      "",
      '<mark class="hl-green">Empirical survey results showed a 34% gain in retention.</mark> ([[paper.pdf#page=4|p. 4]])',
      '<span style="background-color: #2ea8e580">Symbolic framing bridges institutional trust and local norms.</span> ([p. 7](zotero://open-pdf/library/items/ATT1?page=7))',
      "",
      "> [!zotflow-highlight-#9956be] [Study, p. 9](obsidian://zotflow?type=open-annotation&libraryID=100&key=ANN9)",
      "> > Longitudinal interviews were conducted across four seasonal waves.",
      "> Key methodological justification.",
      "",
      '> [!tnt-7]+ <span style="color: #E56EEE;">●</span> Bright Magenta — Knowledge Gaps, Further Research (1)',
      "> **Verified passages**",
      '> - "Cross-regional replication remains an open empirical question." — [[paper.pdf#page=18|p. 18]]',
    ].join("\n");

    const groups = vb.extractMarkdownHighlightsForOfflineBook(md, tax);
    assert.equal(groups.length, 4);
    const rendered = vb.renderVisualBookFile(
      {
        title: "Offline Paper Synthesis",
        dateISO: "2026-12-13",
        stats: { verified: 4, mode: "offline" },
        groups,
      },
      { layout: "bento", theme: "dark" }
    );
    assert.ok(rendered.markdown.includes("Offline Highlights Mode (Zero AI)"));
    assert.ok(rendered.markdown.includes("Empirical survey results showed a 34% gain in retention."));
    assert.ok(rendered.markdown.includes("zotero://open-pdf/library/items/ATT1?page=7"));
    assert.ok(rendered.markdown.includes("[[paper.pdf#page=4]]"));
  });
});

describe("research objectives synthesis grounding & Zotero Visual Book linking", () => {
  it("grounds projectConnections strictly in verified highlightIds and renders Why It Matters in Markdown & Zotero HTML", () => {
    const tax = core.resolveTaxonomy();
    const plan = {
      pagesScanned: 10,
      chunks: 1,
      highlights: [
        { id: "c0_h1", pageIndex: 0, pageLabel: "101", slot: "4", text: "Verified empirical result on page one.", reason: "Main outcome" },
        { id: "c0_h2", pageIndex: 2, pageLabel: "103", slot: "5", text: "Verified theoretical construct on page three.", reason: "Core lens" },
      ],
      skipped: [],
      takeaways: [{ slot: "4", text: "Confirmed empirical gain.", highlightIds: ["c0_h1"] }],
    };

    const profile = {
      id: "grant1",
      name: "Civic Grant 2026",
      objective: "Evaluate how shared maintenance sustains urban resilience.",
      lenses: ["Governance", "Sustainability"],
    };

    const prompt = core.buildSynthesisPrompt({
      title: "Civic Study",
      highlights: plan.highlights,
      takeaways: plan.takeaways,
      taxonomy: tax,
      activeProfile: profile,
    });
    assert.ok(prompt.system.includes("Civic Grant 2026"));
    assert.ok(prompt.system.includes("Governance, Sustainability"));
    assert.ok(prompt.schema.properties.projectConnections);

    // Ensure OpenAI request uses synthesis jsonExample rather than triage example
    const oaiReq = core.buildOpenAIRequest({ baseURL: "http://localhost:11434/v1", model: "qwen2.5:7b" }, prompt);
    const oaiBody = JSON.parse(oaiReq.body);
    assert.ok(oaiBody.messages[0].content.includes("diagramTitle"));
    assert.ok(oaiBody.messages[0].content.includes("projectConnections"));

    const rawSynthesis = JSON.stringify({
      thesis: "Shared routines cultivate durable local trust.",
      diagramTitle: "Trust Loop",
      nodes: [
        { id: "n1", label: "Routine", sublabel: "Weekly care", slot: "5" },
        { id: "n2", label: "Trust", sublabel: "Verified gain", slot: "4" },
      ],
      edges: [
        { from: "n1", to: "n2", label: "strengthens" },
        { from: "n1", to: "nonexistent", label: "dropped" },
      ],
      projectConnections: [
        { lens: "Governance", text: "Directly supports our community charter hypothesis.", highlightIds: ["c0_h1", "FAKE_ID"] },
        { lens: "Hallucinated", text: "Unsupported connection with fabricated ID.", highlightIds: ["NOT_REAL"] },
      ],
    });

    const validated = core.parseAndValidateSynthesis(rawSynthesis, {
      highlights: plan.highlights,
      taxonomy: tax,
      activeProfile: profile,
    });

    assert.equal(validated.thesis, "Shared routines cultivate durable local trust.");
    assert.equal(validated.diagram.nodes.length, 2);
    assert.equal(validated.diagram.edges.length, 1);
    assert.equal(validated.droppedConnections, 1);
    assert.equal(validated.projectConnections.items.length, 1);
    assert.deepEqual(validated.projectConnections.items[0].highlightIds, ["c0_h1"]);

    // Inactive when profile has no objective/lenses
    const noProfileRes = core.parseAndValidateSynthesis(rawSynthesis, {
      highlights: plan.highlights,
      taxonomy: tax,
      activeProfile: { id: "empty", name: "Blank", objective: "", lenses: [] },
    });
    assert.equal(noProfileRes.projectConnections, null);

    // Renders in Markdown & Zotero HTML
    const md = core.formatObsidianSummary(plan, tax, {
      title: "Civic Study",
      linkFor: (h) => `[[study.pdf#page=${h.pageIndex + 1}|p. ${h.pageLabel}]]`,
      projectConnections: validated.projectConnections,
    });
    assert.ok(md.includes("> [!tnt-objective]+ 🎯 Why It Matters — Civic Grant 2026"));
    assert.ok(md.includes("**Governance:** Directly supports our community charter hypothesis. ([[study.pdf#page=1|p. 101]])"));
    assert.ok(!md.includes("Hallucinated"));

    const html = core.formatZoteroSummaryHTML(plan, tax, {
      title: "Civic Study",
      linkFor: (h) => `zotero://open-pdf/library/items/ATT1?page=${h.pageIndex + 1}`,
      projectConnections: validated.projectConnections,
    });
    assert.ok(html.includes("🎯 Why It Matters — Civic Grant 2026"));
    assert.ok(html.includes("<strong>Governance:</strong>"));
    assert.ok(!html.includes("Hallucinated"));

    // Renders into Excalidraw Visual Book via buildVisualBookFromPlan
    const vbInput = vb.buildVisualBookFromPlan({
      plan,
      taxonomy: tax,
      title: "Civic Study",
      thesis: validated.thesis,
      diagram: validated.diagram,
      projectConnections: validated.projectConnections,
      linkFor: (h) => `[[study.pdf#page=${h.pageIndex + 1}]]`,
    });
    const rendered = vb.renderVisualBookFile(vbInput, { layout: "bento", theme: "dark" });
    assert.ok(rendered.markdown.includes("🎯 Why It Matters — Civic Grant 2026"));
  });

  it("creates, skips identically, and patches Zotero Visual Book linked_url attachments idempotently", async () => {
    const children = [];
    const calls = [];
    const fakeHttp = async (req) => {
      calls.push(req);
      if (req.method === "GET" && req.url.includes("/children?itemType=attachment")) {
        return { status: 200, headers: {}, json: children.slice() };
      }
      if (req.method === "POST" && req.url.endsWith("/items")) {
        const arr = JSON.parse(req.body);
        const created = { key: "VBATT001", version: 10, data: Object.assign({ key: "VBATT001", version: 10 }, arr[0]) };
        children.push(created);
        return { status: 200, headers: {}, json: { successful: { "0": { key: "VBATT001" } } } };
      }
      if (req.method === "PATCH" && req.url.endsWith("/items/VBATT001")) {
        const patch = JSON.parse(req.body);
        Object.assign(children[0].data, patch);
        children[0].version = 11;
        children[0].data.version = 11;
        return { status: 204, headers: {}, text: "" };
      }
      return { status: 200, headers: {}, json: {} };
    };

    const url1 = "obsidian://open?vault=Research&file=Visual%20Summaries%2FVS%20%E2%80%94%20Study.excalidraw.md";
    const r1 = await core.zoteroUpsertVisualBookAttachment(fakeHttp, {
      apiKey: "k",
      libPrefix: "users/999",
      parentKey: "PAR12345",
      title: "VS — Study",
      url: url1,
      tag: "🎨 Visual Book",
    });
    assert.equal(r1.action, "created");
    assert.equal(r1.key, "VBATT001");
    assert.equal(children[0].data.linkMode, "linked_url");
    assert.equal(children[0].data.title, "🎨 Visual Book (Excalidraw): VS — Study");
    assert.deepEqual(children[0].data.tags, [{ tag: "🎨 Visual Book" }]);

    // Second identical call skips cleanly
    const r2 = await core.zoteroUpsertVisualBookAttachment(fakeHttp, {
      apiKey: "k",
      libPrefix: "users/999",
      parentKey: "PAR12345",
      title: "VS — Study",
      url: url1,
      tag: "🎨 Visual Book",
    });
    assert.equal(r2.action, "unchanged");
    assert.equal(calls.filter((c) => c.method === "POST").length, 1);
    assert.equal(calls.filter((c) => c.method === "PATCH").length, 0);

    // Third call with moved path updates via PATCH with If-Unmodified-Since-Version
    const url2 = "obsidian://open?vault=Research&file=Visual%20Books%2FVS%20%E2%80%94%20Study.excalidraw.md";
    const r3 = await core.zoteroUpsertVisualBookAttachment(fakeHttp, {
      apiKey: "k",
      libPrefix: "users/999",
      parentKey: "PAR12345",
      title: "VS — Study",
      url: url2,
      tag: "🎨 Visual Book",
    });
    assert.equal(r3.action, "updated");
    const patchCall = calls.find((c) => c.method === "PATCH");
    assert.ok(patchCall);
    assert.equal(patchCall.headers["If-Unmodified-Since-Version"], "10");
    assert.equal(children[0].data.url, url2);
    assert.equal(children.length, 1);
  });

  it("upserts Visual Book link banner idempotently and round-trips Research Objectives JSON", () => {
    const doc = "---\ntitle: Paper\n---\n\n# Notes\nBody text.\n";
    const once = core.upsertVisualBookLinkBanner(doc, "🎨 [[Visual Summaries/VS — Paper.excalidraw|Open Visual Book]]");
    assert.ok(once.includes(core.VISUAL_BOOK_LINK_START));
    assert.ok(once.includes("Open Visual Book"));
    const twice = core.upsertVisualBookLinkBanner(once, "🎨 [[Visual Summaries/VS — Paper v2.excalidraw|Open Visual Book]]");
    assert.equal(twice.split(core.VISUAL_BOOK_LINK_START).length - 1, 1);
    assert.ok(twice.includes("VS — Paper v2.excalidraw"));

    const objJson = core.buildObjectivesJSON([
      { id: "p1", name: "Literature Review", objective: "Compare qualitative paradigms", lenses: "Methods, Epistemology" },
    ]);
    const parsed = core.parseObjectivesJSON(objJson);
    assert.equal(parsed.length, 1);
    assert.deepEqual(parsed[0].lenses, ["Methods", "Epistemology"]);
  });

  it("renders visualLinks inside both Obsidian Markdown summary callout and Zotero HTML summary note", () => {
    const tax = core.resolveTaxonomy();
    const plan = {
      pagesScanned: 4,
      chunks: 1,
      highlights: [
        { id: "c0_h1", pageIndex: 0, pageLabel: "1", slot: "4", text: "Verified finding text here.", reason: "Outcome" },
      ],
      skipped: [],
      takeaways: [],
    };
    const md = core.formatObsidianSummary(plan, tax, {
      title: "Visual Links Study",
      visualLinks: [
        { label: "Excalidraw Visual Book", markdownLink: "🎨 [[Visual Summaries/VS — Study.excalidraw|Excalidraw Visual Book]]" },
        { label: "PDF Visual Book", markdownLink: "📄 [[Visual Summaries/VS — Study.pdf|PDF Visual Book]]" },
      ],
    });
    assert.ok(
      md.includes("> **Visual Outputs:** 🎨 [[Visual Summaries/VS — Study.excalidraw|Excalidraw Visual Book]] · 📄 [[Visual Summaries/VS — Study.pdf|PDF Visual Book]]"),
      "expected Visual Outputs line inside top [!info] callout"
    );

    const html = core.formatZoteroSummaryHTML(plan, tax, {
      title: "Visual Links Study",
      visualLinks: [
        { label: "📄 Open PDF Visual Book", href: "zotero://open-pdf/library/items/PDFVB123" },
        { label: "🎨 Select SVG Visual Board", href: "zotero://select/library/items/SVGVB456" },
      ],
    });
    assert.ok(html.includes("<p><strong>🎨 Visual Outputs:</strong>"), "expected Visual Outputs link bar in Zotero HTML");
    assert.ok(html.includes('href="zotero://open-pdf/library/items/PDFVB123"'));
    assert.ok(html.includes('href="zotero://select/library/items/SVGVB456"'));
  });
});

describe("pure-JS vector SVG & self-contained PDF 1.4 Visual Book renderers", () => {
  for (const layout of ["bento", "radial", "flow"]) {
    for (const theme of ["dark", "light"]) {
      it(`renders well-formed SVG and byte-accurate PDF 1.4 for layout=${layout}, theme=${theme}`, () => {
        const input = makeRichFixtureInput();

        // 1. SVG Vector Poster
        const svgRes = vb.renderVisualBoardSVG(input, { layout, theme, obsidianVaultName: "ResearchVault" });
        assert.ok(svgRes.svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
        assert.ok(svgRes.svg.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
        assert.ok(svgRes.svg.trim().endsWith("</svg>"));
        assert.ok(svgRes.width > 1000 && svgRes.height > 600);
        assert.ok(svgRes.svg.includes("<circle "), "SVG should render crisp vector circular swatch dots");
        assert.ok(svgRes.svg.includes('href="zotero://open-pdf/library/items/PDFKEY11?page=4&amp;annotation=ANN001"'), "SVG should embed clickable XML-escaped zotero:// links");
        assert.ok(svgRes.svg.includes("Why It Matters"), "SVG should include Why It Matters panel");
        assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(svgRes.svg), "SVG text should strip raw emoji glyphs in favor of vector dots");

        // 2. Pure-JS PDF 1.4 Vector Poster
        const pdfRes = vb.renderVisualBookPDF(input, { layout, theme, obsidianVaultName: "ResearchVault" });
        assert.ok(pdfRes.bytes instanceof Uint8Array);
        assert.ok(pdfRes.bytes.length > 5000);
        assert.ok(pdfRes.widthPt > 0 && pdfRes.widthPt <= 14400);
        assert.ok(pdfRes.heightPt > 0 && pdfRes.heightPt <= 14400);
        assert.ok(pdfRes.linkCount >= 8, `expected clickable PDF URI link annotations, got ${pdfRes.linkCount}`);

        const raw = Buffer.from(pdfRes.bytes).toString("latin1");
        assert.ok(raw.startsWith("%PDF-1.4\n"), "PDF must start with %PDF-1.4 header");
        assert.ok(raw.includes("/BaseFont /Helvetica /Encoding /WinAnsiEncoding"));
        assert.ok(raw.includes("/BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding"));
        assert.ok(raw.includes("/Subtype /Link"));
        assert.ok(raw.includes("/URI (zotero://open-pdf/library/items/PDFKEY11?page=4&annotation=ANN001)"));
        assert.ok(raw.trimEnd().endsWith("%%EOF"));

        // Verify startxref and every single xref byte offset points cleanly to its indirect object!
        const startXrefMatch = /startxref\n(\d+)\n%%EOF\s*$/.exec(raw);
        assert.ok(startXrefMatch, "PDF must contain startxref before %%EOF");
        const xrefPos = Number(startXrefMatch[1]);
        assert.equal(raw.slice(xrefPos, xrefPos + 4), "xref", "startxref byte offset must point directly to xref");

        const xrefBlock = raw.slice(xrefPos);
        const objOffsets = [...xrefBlock.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
        assert.ok(objOffsets.length >= 7);
        for (let i = 0; i < objOffsets.length; i++) {
          const expectedHeader = `${i + 1} 0 obj\n`;
          assert.equal(
            raw.slice(objOffsets[i], objOffsets[i] + expectedHeader.length),
            expectedHeader,
            `xref entry ${i + 1} byte offset mismatch`
          );
        }
      });
    }
  }

  it("synthesizes and renders multiple custom-colored Research Objectives across Notes, Excalidraw, SVG, and PDF with zero overlaps", () => {
    const tax = core.resolveTaxonomy();
    const plan = {
      pagesScanned: 6,
      chunks: 1,
      highlights: [
        { id: "c0_h1", pageIndex: 0, pageLabel: "101", slot: "4", text: "Weekly participation raised neighbor reliability.", reason: "Main finding" },
        { id: "c0_h2", pageIndex: 2, pageLabel: "103", slot: "5", text: "Online coordination tools supplemented in-person workdays.", reason: "Hybrid mechanism" },
      ],
      skipped: [],
      takeaways: [{ slot: "4", text: "Participation builds trust.", highlightIds: ["c0_h1"] }],
    };

    const profiles = core.normalizeResearchProfiles([
      {
        id: "obj_gov",
        name: "Governance Lens",
        color: "#FFD400",
        enabled: true,
        objective: "Institutional durability",
        lenses: ["Institutional: Rules and charters"],
      },
      {
        id: "obj_dig",
        name: "Digital Mediation",
        color: "#38BDF8",
        enabled: true,
        objective: "Hybrid digital-physical coordination",
        lenses: ["Civic-Digital: Online/offline synergy"],
      },
    ]);

    const synPrompt = core.buildSynthesisPrompt({
      title: "Hybrid Commons Study",
      highlights: plan.highlights,
      takeaways: plan.takeaways,
      taxonomy: tax,
      activeProfiles: profiles,
    });
    assert.ok(synPrompt.schema.properties.objectiveBlocks);
    assert.ok(synPrompt.system.includes("Governance Lens"));
    assert.ok(synPrompt.system.includes("Digital Mediation"));

    const synRaw = JSON.stringify({
      thesis: "Shared physical routines paired with light digital coordination reinforce trust.",
      diagramTitle: "Hybrid Trust Loop",
      nodes: [
        { id: "n1", label: "Workdays", sublabel: "Physical care", slot: "4" },
        { id: "n2", label: "Digital Tools", sublabel: "Async scheduling", slot: "5" },
      ],
      edges: [{ from: "n2", to: "n1", label: "coordinates" }],
      objectiveBlocks: [
        { profileId: "obj_gov", items: [{ lens: "Institutional", text: "Weekly cadence anchors governance norms.", highlightIds: ["c0_h1"] }] },
        { profileId: "obj_dig", items: [{ lens: "Civic-Digital", text: "Online scheduling supplements face-to-face reciprocity.", highlightIds: ["c0_h2"] }] },
      ],
    });
    const syn = core.parseAndValidateSynthesis(synRaw, {
      highlights: plan.highlights,
      taxonomy: tax,
      activeProfiles: profiles,
    });
    assert.equal(syn.projectConnectionsList.length, 2);
    assert.equal(syn.projectConnectionsList[0].color, "#FFD400");
    assert.equal(syn.projectConnectionsList[1].color, "#38BDF8");

    const md = core.formatObsidianSummary(plan, tax, {
      title: "Hybrid Commons Study",
      projectConnectionsList: syn.projectConnectionsList,
    });
    assert.ok(md.includes("> [!tnt-objective]+ 🎯 Why It Matters — Governance Lens"));
    assert.ok(md.includes("> [!tnt-objective-2]+ 🎯 Why It Matters — Digital Mediation"));

    const html = core.formatZoteroSummaryHTML(plan, tax, {
      title: "Hybrid Commons Study",
      projectConnectionsList: syn.projectConnectionsList,
    });
    assert.ok(html.includes('style="color: #FFD400">🎯 Why It Matters — Governance Lens'));
    assert.ok(html.includes('style="color: #38BDF8">🎯 Why It Matters — Digital Mediation'));

    const vbInput = vb.buildVisualBookFromPlan({
      plan,
      taxonomy: tax,
      title: "Hybrid Commons Study",
      thesis: syn.thesis,
      diagram: syn.diagram,
      projectConnectionsList: syn.projectConnectionsList,
      linkFor: (h) => `zotero://open-pdf/library/items/ATT1?page=${h.pageIndex + 1}`,
    });
    for (const layout of ["bento", "radial", "flow"]) {
      const rendered = vb.renderVisualBookFile(vbInput, { layout, theme: "dark" });
      const objCards = rendered.topLevelCards.filter((c) => c.kind === "project-connections");
      assert.equal(objCards.length, 2, `${layout}: expected 2 separate objective cards`);
      assert.ok(!rectsOverlap(objCards[0], objCards[1]), `${layout}: objective cards must not overlap`);
      const svgRes = vb.renderVisualBoardSVG(vbInput, { layout, theme: "dark" });
      assert.ok(svgRes.svg.includes("Governance Lens") && svgRes.svg.includes("Digital Mediation"));
      const pdfRes = vb.renderVisualBookPDF(vbInput, { layout, theme: "dark" });
      assert.ok(pdfRes.bytes instanceof Uint8Array && pdfRes.bytes.length > 1000);
    }

    // 5-node 2-row diagram renders background mask pills behind edge labels so crossing arrows never strike through text
    const fiveNodeInput = vb.buildVisualBookFromPlan({
      plan,
      taxonomy: tax,
      title: "Five-Node Diagram Check",
      thesis: "Core conceptual flow across five dimensions.",
      diagram: {
        title: "Five-Node Conceptual Flow",
        nodes: [
          { id: "n1", label: "Physical", sublabel: "Format", slot: "4" },
          { id: "n2", label: "Digital", sublabel: "Format", slot: "4" },
          { id: "n3", label: "Ownership", sublabel: "Finding", slot: "4" },
          { id: "n4", label: "Mechanism", sublabel: "Framework", slot: "5" },
          { id: "n5", label: "Routine", sublabel: "Method", slot: "6" },
        ],
        edges: [
          { from: "n1", to: "n4", label: "shapes" },
          { from: "n2", to: "n4", label: "contrasts" },
          { from: "n3", to: "n4", label: "contributes" },
          { from: "n1", to: "n5", label: "reinforces" },
          { from: "n2", to: "n5", label: "alters" },
        ],
      },
    });
    const fiveRendered = vb.renderVisualBookFile(fiveNodeInput, { layout: "bento", theme: "dark" });
    const labelBgs = fiveRendered.elements.filter((el) => el.customData && el.customData.tptEdgeLabelBg);
    assert.equal(labelBgs.length, 5, "Each labeled diagram edge should have a backdrop mask pill");

    // v1.6.0: Opt-in Color Taxonomy Key + Research Objective Context Panel across all 3 layouts x 2 themes (zero overlaps!)
    const richInput = vb.buildVisualBookFromPlan({
      plan,
      taxonomy: tax,
      title: "Visual Book With Key & Objective Brief",
      thesis: syn.thesis,
      diagram: syn.diagram,
      projectConnectionsList: syn.projectConnectionsList,
      activeProfiles: [
        {
          id: "g1",
          name: "Governance Lens",
          enabled: true,
          color: "#FFD400",
          objective: "Evaluate institutional durability across community stewardship studies.",
          contextBrief: "Institutional durability combines rule clarity, mutual monitoring, and participatory governance across shared commons.",
          lensEntries: [
            { name: "Institutional", description: "Lease rules and municipal charters" },
            { name: "Relational", description: "Reciprocity and social trust" },
          ],
        },
      ],
      includeTaxonomyKey: true,
      includeObjectiveBrief: true,
      linkFor: (h) => `zotero://open-pdf/library/items/ATT1?page=${h.pageIndex + 1}`,
    });
    for (const layout of ["bento", "radial", "flow"]) {
      for (const theme of ["dark", "light"]) {
        const res = vb.renderVisualBookFile(richInput, { layout, theme });
        const keyCard = res.topLevelCards.find((c) => c.kind === "taxonomy-key");
        const briefCard = res.topLevelCards.find((c) => c.kind === "objective-brief");
        assert.ok(keyCard, `${layout}/${theme}: expected taxonomy-key card`);
        assert.ok(briefCard, `${layout}/${theme}: expected objective-brief card`);
        for (let i = 0; i < res.topLevelCards.length; i++) {
          for (let j = i + 1; j < res.topLevelCards.length; j++) {
            assert.ok(
              !rectsOverlap(res.topLevelCards[i], res.topLevelCards[j]),
              `${layout}/${theme}: top cards ${res.topLevelCards[i].kind} and ${res.topLevelCards[j].kind} must not overlap`
            );
          }
        }
        const svgOut = vb.renderVisualBoardSVG(richInput, { layout, theme });
        assert.ok(svgOut.svg.includes("Color Taxonomy Key") && svgOut.svg.includes("Research Objective Brief"));
        const pdfOut = vb.renderVisualBookPDF(richInput, { layout, theme });
        assert.ok(pdfOut.bytes instanceof Uint8Array && pdfOut.bytes.length > 2000);
      }
    }
  });

  it("v1.9.0 4th Visual Topology: renders paginated 5-slide 16:9 Seminar Slide Deck PDF, SVG storyboard, Excalidraw & Marp .md", () => {
    const input = makeRichFixtureInput();
    input.citekey = "sample2025";
    input.readingTier = { tier: 1, label: "🔥 Tier 1 Full Read", shortLabel: "Tier 1" };

    for (const theme of ["dark", "light"]) {
      const pdf = vb.renderVisualBookPDF(input, { layout: "slides", theme });
      assert.ok(pdf.bytes instanceof Uint8Array && pdf.bytes.length > 4000, `${theme}: Slide deck PDF must be non-trivial`);
      assert.equal(pdf.pageCount, 5, `${theme}: Slide deck must have exactly 5 pages`);
      assert.equal(pdf.widthPt, 960, `${theme}: 16:9 widthPt must be 960 pt`);
      assert.equal(pdf.heightPt, 540, `${theme}: 16:9 heightPt must be 540 pt`);

      const pdfStr = Buffer.from(pdf.bytes).toString("latin1");
      assert.ok(pdfStr.startsWith("%PDF-1.4\n"), "Valid PDF 1.4 header");
      assert.ok(pdfStr.includes("/Count 5"), "Pages dict must declare /Count 5");
      assert.ok(pdfStr.includes("/MediaBox [0 0 960 540]"), "Every slide must declare exact 16:9 MediaBox");
      assert.ok(pdfStr.includes("Title & Core Thesis"));
      assert.ok(pdfStr.includes("Framework & Methods"));
      assert.ok(pdfStr.includes("Key Findings"));
      assert.ok(pdfStr.includes("Gaps & Implications"));
      assert.ok(pdfStr.includes("Why It Matters"));
      assert.ok(!pdfStr.includes("\u{1F338}"), "PDF stream must contain zero flower emojis");

      // Verify exact byte-offset xref integrity
      const startxrefMatch = /startxref\n(\d+)\n%%EOF/.exec(pdfStr);
      assert.ok(startxrefMatch, "startxref must be present");
      const xrefPos = Number(startxrefMatch[1]);
      assert.equal(pdfStr.slice(xrefPos, xrefPos + 4), "xref", "startxref offset must land on exact 'xref' byte");

      // Storyboard SVG & Excalidraw support for layout="slides"
      const svgOut = vb.renderVisualBoardSVG(input, { layout: "slides", theme });
      assert.ok(svgOut.svg.includes("<circle ") && svgOut.svg.includes("Title &amp; Core Thesis") && !svgOut.svg.includes("\u{1F338}"));
      const excOut = vb.renderVisualBookFile(input, { layout: "slides", theme });
      assert.equal(excOut.meta.layout, "slides");
      assert.ok(excOut.topLevelCards.filter((c) => c.kind === "slide").length === 5);

      // Marp / Obsidian Slides Markdown export
      const marp = vb.renderSlideDeckMarpMD(input, { theme });
      assert.equal(marp.slideCount, 5);
      assert.ok(marp.markdown.includes("marp: true") && marp.markdown.includes("size: 16:9"));
      assert.ok(marp.markdown.includes("## Framework & Methods") && marp.markdown.includes("## Why It Matters"));
      assert.ok(marp.markdown.includes('<span style="color: #'), "Marp deck must emit true-color circular dot spans");
      assert.ok(!marp.markdown.includes("\u{1F338}"), "Marp deck must contain zero flower emojis");
    }
  });

  it("v1.10.0 Atelier Collector Themes: renders zero-overlap Excalidraw, SVG & PDF 1.4 with WCAG contrast across cyanotype, parchment, bauhaus & synthwave", () => {
    assert.deepEqual(vb.ATELIER_THEME_IDS, ["cyanotype", "parchment", "bauhaus", "synthwave"]);
    assert.equal(vb.VISUAL_BOOK_THEMES.length, 6);

    const sampleHexes = ["#FFD400", "#F19837", "#FF6666", "#5FB236", "#2EA8E5", "#9956BE", "#E56EEE", "#7E8386", "#FFFFFF", "#000000"];

    for (const theme of vb.ATELIER_THEME_IDS) {
      const T = vb.getCanvasTheme(theme);
      assert.equal(T.theme, theme);
      assert.equal(T.isAtelier, true);

      // WCAG AA/AAA theme-level contrast checks
      assert.ok(vb.contrastRatio(T.heroTitle, T.heroBg) >= 7.0, `${theme}: heroTitle contrast < 7:1`);
      assert.ok(vb.contrastRatio(T.heroSubtitle, T.heroBg) >= 4.5, `${theme}: heroSubtitle contrast < 4.5:1`);
      assert.ok(vb.contrastRatio(T.thesisText, T.thesisBg) >= 7.0, `${theme}: thesisText contrast < 7:1`);
      assert.ok(vb.contrastRatio(T.badgeText, T.badgeBg) >= 4.5, `${theme}: badgeText contrast < 4.5:1`);
      assert.ok(vb.contrastRatio(T.linkBadgeText, T.linkBadgeBg) >= 4.5, `${theme}: linkBadgeText contrast < 4.5:1`);
      assert.ok(vb.contrastRatio(T.diagramTitle, T.diagramHeaderBg) >= 7.0, `${theme}: diagramTitle contrast < 7:1`);
      assert.ok(vb.contrastRatio(T.footerText, T.footerBg) >= 4.5, `${theme}: footerText contrast < 4.5:1`);
      assert.ok(vb.contrastRatio(T.objective.headerText, T.objective.headerBg) >= 4.5, `${theme}: objective headerText contrast < 4.5:1`);
      assert.ok(vb.contrastRatio(T.objective.bodyText, T.objective.quoteBg) >= 7.0, `${theme}: objective bodyText contrast < 7:1`);
      assert.ok(vb.contrastRatio(T.objective.pillText, T.objective.pillBg) >= 4.5, `${theme}: objective pillText contrast < 4.5:1`);

      // WCAG contrast across all 10 slot colors (including pure #FFFFFF and #000000)
      for (const hex of sampleHexes) {
        const pal = vb.computeSlotPalette(hex, theme);
        assert.ok(vb.contrastRatio(pal.headerText, pal.headerBg) >= 4.5, `${theme}/${hex}: headerText contrast < 4.5:1`);
        assert.ok(vb.contrastRatio(pal.bodyText, pal.cardBg) >= 7.0, `${theme}/${hex}: bodyText vs cardBg contrast < 7:1`);
        assert.ok(vb.contrastRatio(pal.bodyText, pal.quoteBg) >= 7.0, `${theme}/${hex}: bodyText vs quoteBg contrast < 7:1`);
        assert.ok(vb.contrastRatio(pal.mutedText, pal.cardBg) >= 4.5, `${theme}/${hex}: mutedText vs cardBg contrast < 4.5:1`);
        assert.ok(vb.contrastRatio(pal.pillText, pal.pillBg) >= 4.5, `${theme}/${hex}: pillText vs pillBg contrast < 4.5:1`);
      }

      const input = makeRichFixtureInput();
      for (const layout of ["bento", "radial", "flow", "slides"]) {
        const res = vb.renderVisualBookFile(input, { layout, theme });
        assert.equal(res.meta.theme, theme);
        assert.match(res.markdown, new RegExp(`tpt_theme: "${theme}"`));

        const drawing = parseDrawingFromMarkdown(res.markdown);
        assert.equal(drawing.appState.theme, T.excalidrawTheme);
        assert.equal(drawing.appState.viewBackgroundColor, T.canvasBg);

        if (layout !== "slides") {
          const ornaments = drawing.elements.filter((e) => e.customData?.tptRole === "atelier-ornament");
          assert.ok(ornaments.length >= 6, `${layout}/${theme}: expected Atelier backdrop ornaments`);
          const firstTopIdx = drawing.elements.findIndex((e) => e.customData?.tptRole === "top-card");
          const lastOrnIdx = drawing.elements.map((e) => e.customData?.tptRole).lastIndexOf("atelier-ornament");
          assert.ok(lastOrnIdx < firstTopIdx, `${layout}/${theme}: Atelier backdrop must render behind top-level cards`);
        }

        if (theme === "parchment" && layout !== "slides") {
          const medallions = drawing.elements.filter((e) => e.customData?.tptRole === "gold-medallion");
          assert.ok(medallions.length >= 1, "parchment theme must render gold-leaf objective medallion");
        }

        // Zero overlapping top-level cards across all 4 layouts
        const topCards = drawing.elements.filter((e) => e.type === "rectangle" && e.customData?.tptRole === "top-card");
        for (let i = 0; i < topCards.length; i++) {
          for (let j = i + 1; j < topCards.length; j++) {
            assert.equal(
              rectsOverlap(topCards[i], topCards[j]),
              false,
              `[${layout}/${theme}] Top-level cards overlapped: ${topCards[i].customData.tptKind} vs ${topCards[j].customData.tptKind}`
            );
          }
        }

        const svgOut = vb.renderVisualBoardSVG(input, { layout, theme });
        assert.equal(svgOut.meta.theme, theme);
        assert.ok(svgOut.svg.includes(T.canvasBg), `${layout}/${theme}: SVG must use theme canvasBg`);

        const pdfOut = vb.renderVisualBookPDF(input, { layout, theme });
        assert.equal(pdfOut.meta.theme, theme);
        assert.equal(pdfOut.pageCount, layout === "slides" ? 5 : 1);
        assert.ok(pdfOut.bytes instanceof Uint8Array && pdfOut.bytes.length > 2500);
      }
    }
  });
});
