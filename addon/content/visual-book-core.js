/* Taxonomy Triage — Pure-JS Deterministic Excalidraw Visual Book Engine (MIT).
 * Zero DOM, Node, fs, or network dependencies (Desktop, Mobile & Zotero 7+ compatible).
 */
(function (factory) {
  const api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  else if (typeof globalThis !== "undefined") globalThis.TaxonomyVisualBookCore = api;
})(function () {
  "use strict";

  const HEX_RE = /^#[0-9a-f]{6}$/i;
  const EXCALIDRAW_SOURCE = "https://github.com/zsviczian/obsidian-excalidraw-plugin";
  const DEFAULT_FONT_FAMILY = 2; // Helvetica / clean sans-serif universally supported in Excalidraw v2

  // ── Color & Contrast Helpers (100% Dynamic, Zero Hardcoded Taxonomy) ─────

  function validHex(v, fallback = "#888888") {
    let s = String(v || "").trim();
    if (/^[0-9a-f]{6}$/i.test(s)) s = "#" + s;
    return HEX_RE.test(s) ? s.toUpperCase() : fallback;
  }

  function hexToRgb(hex) {
    const h = validHex(hex, "#888888").slice(1);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
    return (
      "#" +
      [clamp(r), clamp(g), clamp(b)]
        .map((c) => c.toString(16).padStart(2, "0"))
        .join("")
        .toLowerCase()
    );
  }

  function mixHex(hexA, hexB, weightA) {
    const w = Math.max(0, Math.min(1, Number(weightA)));
    const [r1, g1, b1] = hexToRgb(hexA);
    const [r2, g2, b2] = hexToRgb(hexB);
    return rgbToHex(r1 * w + r2 * (1 - w), g1 * w + g2 * (1 - w), b1 * w + b2 * (1 - w));
  }

  function relativeLuminance(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(hexA, hexB) {
    const l1 = relativeLuminance(hexA);
    const l2 = relativeLuminance(hexB);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function ensureContrast(fgHex, bgHex, minRatio = 4.6, darkFallback = "#0f172a", lightFallback = "#f8fafc") {
    if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;
    const cDark = contrastRatio(darkFallback, bgHex);
    const cLight = contrastRatio(lightFallback, bgHex);
    if (cDark >= minRatio && cLight >= minRatio) {
      return relativeLuminance(bgHex) > 0.35 ? darkFallback : lightFallback;
    }
    return cDark >= cLight ? darkFallback : lightFallback;
  }

  const VISUAL_BOOK_THEMES = [
    {
      id: "dark",
      label: "Dark",
      menuLabel: "🌙 Scholarly Dark",
      atelier: false,
      excalidrawTheme: "dark",
      description: "Deep slate scholarly canvas with luminous category accents.",
    },
    {
      id: "light",
      label: "Light",
      menuLabel: "☀️ Warm Paper Light",
      atelier: false,
      excalidrawTheme: "light",
      description: "Clean warm archival paper with high-contrast ink.",
    },
    {
      id: "cyanotype",
      label: "📐 1890s Blueprint Cyanotype",
      menuLabel: "📐 1890s Blueprint Cyanotype (Atelier)",
      atelier: true,
      excalidrawTheme: "dark",
      description: "Prussian-blue drafting paper, subtle architectural hairlines, crisp chalk-white ink & precision tick marks.",
    },
    {
      id: "parchment",
      label: "📜 Illuminated Manuscript Parchment",
      menuLabel: "📜 Illuminated Manuscript Parchment (Atelier)",
      atelier: true,
      excalidrawTheme: "light",
      description: "Warm archival vellum, deep sepia typography, rubricated margins & gold-leaf objective medallions.",
    },
    {
      id: "bauhaus",
      label: "🟥 Swiss Bauhaus Grid",
      menuLabel: "🟥 Swiss Bauhaus Grid (Atelier)",
      atelier: true,
      excalidrawTheme: "light",
      description: "High-contrast modernist grid rules, geometric primary accents & bold typographic hierarchy.",
    },
    {
      id: "synthwave",
      label: "🌃 Obsidian Synthwave",
      menuLabel: "🌃 Obsidian Synthwave (Atelier)",
      atelier: true,
      excalidrawTheme: "dark",
      description: "Midnight indigo slate with crisp cyan/magenta neon hairlines.",
    },
  ];

  const ATELIER_THEME_IDS = ["cyanotype", "parchment", "bauhaus", "synthwave"];

  function normalizeThemeName(themeName) {
    const raw = String(themeName || "dark").trim().toLowerCase();
    if (raw === "light" || raw === "cyanotype" || raw === "parchment" || raw === "bauhaus" || raw === "synthwave") {
      return raw;
    }
    return "dark";
  }

  function getCanvasTheme(themeName) {
    const mode = normalizeThemeName(themeName);
    if (mode === "cyanotype") {
      return {
        theme: "cyanotype",
        excalidrawTheme: "dark",
        isAtelier: true,
        cardRoundness: null,
        canvasBg: "#0a2948",
        gridMinor: "#103962",
        gridMajor: "#184c80",
        ornamentPrimary: "#7ec8fa",
        ornamentSecondary: "#2c6fa8",
        heroBg: "#0e355c",
        heroBorder: "#8ed0fc",
        heroAccent: "#e6f5ff",
        heroTitle: "#f5fbff",
        heroSubtitle: "#b6defa",
        thesisBg: "#12406e",
        thesisBorder: "#7ec8fa",
        thesisText: "#f5fbff",
        badgeBg: "#144677",
        badgeBorder: "#8ed0fc",
        badgeText: "#f2f9ff",
        linkBadgeBg: "#164d82",
        linkBadgeBorder: "#a8dcff",
        linkBadgeText: "#f5fbff",
        diagramBg: "#0c3054",
        diagramBorder: "#5698cf",
        diagramHeaderBg: "#12406e",
        diagramTitle: "#f5fbff",
        diagramMuted: "#aed8f5",
        arrowNeutral: "#9fd2f7",
        edgeLabelBg: "#0e355c",
        edgeLabelText: "#f2f9ff",
        footerBg: "#0c2f52",
        footerBorder: "#4583b8",
        footerText: "#ebf7ff",
        footerMuted: "#a8d4f2",
        objective: {
          border: "#dff2ff",
          cardBg: "#103b66",
          headerBg: "#174b80",
          quoteBg: "#0b2c4d",
          quoteBorder: "#6dbaf0",
          headerText: "#ffffff",
          bodyText: "#f0f9ff",
          mutedText: "#b8dff8",
          pillBg: "#1d5894",
          pillText: "#ffffff",
        },
      };
    }
    if (mode === "parchment") {
      return {
        theme: "parchment",
        excalidrawTheme: "light",
        isAtelier: true,
        cardRoundness: { type: 3 },
        canvasBg: "#f3e7ce",
        gridMinor: "#e6d6b5",
        gridMajor: "#d4be94",
        ornamentPrimary: "#9e2a2b",
        ornamentSecondary: "#c59b27",
        heroBg: "#fbf5e6",
        heroBorder: "#8c2d19",
        heroAccent: "#9e2a2b",
        heroTitle: "#241608",
        heroSubtitle: "#5c4024",
        thesisBg: "#f5ebd4",
        thesisBorder: "#b0821e",
        thesisText: "#291a0a",
        badgeBg: "#efe1c1",
        badgeBorder: "#9e7322",
        badgeText: "#2b1b0a",
        linkBadgeBg: "#f7ecd2",
        linkBadgeBorder: "#8c2d19",
        linkBadgeText: "#6e1d1b",
        diagramBg: "#faf3e3",
        diagramBorder: "#bfa577",
        diagramHeaderBg: "#efe2c4",
        diagramTitle: "#241608",
        diagramMuted: "#5c4024",
        arrowNeutral: "#6e4e2e",
        edgeLabelBg: "#fbf5e6",
        edgeLabelText: "#2b1b0a",
        footerBg: "#eadbc0",
        footerBorder: "#bfa577",
        footerText: "#2b1b0a",
        footerMuted: "#5c4024",
        objective: {
          border: "#a67812",
          cardBg: "#fcf5e1",
          headerBg: "#f2e0b1",
          quoteBg: "#fffdf7",
          quoteBorder: "#c59b27",
          headerText: "#4a2e05",
          bodyText: "#241608",
          mutedText: "#5e4019",
          pillBg: "#e8d196",
          pillText: "#3b2303",
        },
      };
    }
    if (mode === "bauhaus") {
      return {
        theme: "bauhaus",
        excalidrawTheme: "light",
        isAtelier: true,
        cardRoundness: null,
        canvasBg: "#f2f0e8",
        gridMinor: "#dedad0",
        gridMajor: "#111111",
        ornamentPrimary: "#d92b2b",
        ornamentSecondary: "#1b4db8",
        ornamentTertiary: "#f2b705",
        heroBg: "#ffffff",
        heroBorder: "#111111",
        heroAccent: "#d92b2b",
        heroTitle: "#111111",
        heroSubtitle: "#3f3f46",
        thesisBg: "#f7f5ee",
        thesisBorder: "#111111",
        thesisText: "#111111",
        badgeBg: "#111111",
        badgeBorder: "#111111",
        badgeText: "#ffffff",
        linkBadgeBg: "#eef2ff",
        linkBadgeBorder: "#1b4db8",
        linkBadgeText: "#153b8f",
        diagramBg: "#ffffff",
        diagramBorder: "#111111",
        diagramHeaderBg: "#ece9df",
        diagramTitle: "#111111",
        diagramMuted: "#3f3f46",
        arrowNeutral: "#18181b",
        edgeLabelBg: "#ffffff",
        edgeLabelText: "#111111",
        footerBg: "#e6e3d8",
        footerBorder: "#111111",
        footerText: "#111111",
        footerMuted: "#3f3f46",
        objective: {
          border: "#111111",
          cardBg: "#ffffff",
          headerBg: "#fde68a",
          quoteBg: "#f8f7f2",
          quoteBorder: "#111111",
          headerText: "#111111",
          bodyText: "#111111",
          mutedText: "#3f3f46",
          pillBg: "#d92b2b",
          pillText: "#ffffff",
        },
      };
    }
    if (mode === "synthwave") {
      return {
        theme: "synthwave",
        excalidrawTheme: "dark",
        isAtelier: true,
        cardRoundness: { type: 3 },
        canvasBg: "#0b0719",
        gridMinor: "#181036",
        gridMajor: "#2b1959",
        ornamentPrimary: "#00f0ff",
        ornamentSecondary: "#ff2a85",
        heroBg: "#140d2b",
        heroBorder: "#00f0ff",
        heroAccent: "#ff2a85",
        heroTitle: "#f8f5ff",
        heroSubtitle: "#c2b5e8",
        thesisBg: "#1c123b",
        thesisBorder: "#ff2a85",
        thesisText: "#f5f0ff",
        badgeBg: "#211545",
        badgeBorder: "#00f0ff",
        badgeText: "#e6fbff",
        linkBadgeBg: "#28134a",
        linkBadgeBorder: "#ff2a85",
        linkBadgeText: "#ffd1e6",
        diagramBg: "#110b24",
        diagramBorder: "#4e2f91",
        diagramHeaderBg: "#1b1238",
        diagramTitle: "#f8f5ff",
        diagramMuted: "#b9addb",
        arrowNeutral: "#00d9eb",
        edgeLabelBg: "#150e2e",
        edgeLabelText: "#f0ebff",
        footerBg: "#110a22",
        footerBorder: "#43277d",
        footerText: "#ede6ff",
        footerMuted: "#b3a5d6",
        objective: {
          border: "#ffb800",
          cardBg: "#1e132c",
          headerBg: "#2e1b3f",
          quoteBg: "#140c21",
          quoteBorder: "#d97706",
          headerText: "#ffe58f",
          bodyText: "#f8f2ff",
          mutedText: "#dfC896".toLowerCase(),
          pillBg: "#422352",
          pillText: "#ffe58f",
        },
      };
    }
    if (mode === "light") {
      return {
        theme: "light",
        excalidrawTheme: "light",
        isAtelier: false,
        cardRoundness: { type: 3 },
        canvasBg: "#f7f6f1",
        heroBg: "#ffffff",
        heroBorder: "#1e293b",
        heroAccent: "#334155",
        heroTitle: "#0f172a",
        heroSubtitle: "#475569",
        thesisBg: "#f1f5f9",
        thesisBorder: "#64748b",
        thesisText: "#1e293b",
        badgeBg: "#e2e8f0",
        badgeBorder: "#94a3b8",
        badgeText: "#1e293b",
        linkBadgeBg: "#eff6ff",
        linkBadgeBorder: "#3b82f6",
        linkBadgeText: "#1d4ed8",
        diagramBg: "#ffffff",
        diagramBorder: "#cbd5e1",
        diagramHeaderBg: "#f1f5f9",
        diagramTitle: "#0f172a",
        diagramMuted: "#475569",
        arrowNeutral: "#475569",
        edgeLabelBg: "#ffffff",
        edgeLabelText: "#334155",
        footerBg: "#efeee8",
        footerBorder: "#cbd5e1",
        footerText: "#334155",
        footerMuted: "#64748b",
        objective: {
          border: "#d97706",
          cardBg: "#fffbeb",
          headerBg: "#fef3c7",
          quoteBg: "#ffffff",
          quoteBorder: "#f59e0b",
          headerText: "#92400e",
          bodyText: "#1f2937",
          mutedText: "#78350f",
          pillBg: "#fde68a",
          pillText: "#78350f",
        },
      };
    }
    return {
      theme: "dark",
      excalidrawTheme: "dark",
      isAtelier: false,
      cardRoundness: { type: 3 },
      canvasBg: "#12151e",
      heroBg: "#1b2030",
      heroBorder: "#44506d",
      heroAccent: "#60a5fa",
      heroTitle: "#f8fafc",
      heroSubtitle: "#9aa8c2",
      thesisBg: "#232a3e",
      thesisBorder: "#56688f",
      thesisText: "#e8eef9",
      badgeBg: "#252c40",
      badgeBorder: "#4a5778",
      badgeText: "#cbd5e1",
      linkBadgeBg: "#1e2e4a",
      linkBadgeBorder: "#60a5fa",
      linkBadgeText: "#93c5fd",
      diagramBg: "#171c29",
      diagramBorder: "#38435e",
      diagramHeaderBg: "#20273a",
      diagramTitle: "#f1f5f9",
      diagramMuted: "#94a3b8",
      arrowNeutral: "#94a3b8",
      edgeLabelBg: "#1b2131",
      edgeLabelText: "#cbd5e1",
      footerBg: "#171b26",
      footerBorder: "#323b52",
      footerText: "#cbd5e1",
      footerMuted: "#8d9bb5",
      objective: {
        border: "#eab308",
        cardBg: "#231e12",
        headerBg: "#362c16",
        quoteBg: "#1c180f",
        quoteBorder: "#a16207",
        headerText: "#fde68a",
        bodyText: "#f5f0df",
        mutedText: "#d6c596",
        pillBg: "#4a3b18",
        pillText: "#fef08a",
      },
    };
  }

  function computeSlotPalette(slotHex, themeName) {
    const raw = validHex(slotHex, "#64748B");
    const mode = normalizeThemeName(themeName);
    const lum = relativeLuminance(raw);

    if (mode === "cyanotype") {
      // Harmonize slot pigment with chalk-cyan on Prussian drafting paper while preserving slot hue identity
      const border = lum < 0.20 ? mixHex(raw, "#bfe6ff", 0.42) : mixHex(raw, "#ccebff", 0.68);
      const cardBg = mixHex(border, "#0d3257", 0.11);
      const headerBg = mixHex(border, "#123f6d", 0.20);
      const quoteBg = "#092542";
      const quoteBorder = mixHex(border, "#27649b", 0.48);
      const headerText = ensureContrast(mixHex(border, "#ffffff", 0.28), headerBg, 5.2, "#071d33", "#f5fbff");
      const pillBg = mixHex(border, "#0f3861", 0.24);
      const pillText = ensureContrast("#f5fbff", pillBg, 4.8, "#071d33", "#f5fbff");
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#edf7ff",
        mutedText: "#b0daf7",
        pillBg,
        pillText,
      };
    }

    if (mode === "parchment") {
      // Translate slot hex into archival manuscript pigment with deep sepia legibility on warm vellum
      const border = lum > 0.72
        ? mixHex(raw, "#5c3a18", 0.38)
        : lum > 0.48
        ? mixHex(raw, "#4a2c11", 0.62)
        : mixHex(raw, "#3b230d", 0.78);
      const cardBg = lum > 0.92 ? "#fbf4e3" : mixHex(border, "#fcf6e8", 0.07);
      const headerBg = lum > 0.92 ? "#ede0c2" : mixHex(border, "#f2e5c9", 0.18);
      const quoteBg = "#fffdf7";
      const quoteBorder = mixHex(border, "#c9b38c", 0.52);
      const headerText = ensureContrast(mixHex(border, "#241608", 0.34), headerBg, 5.2, "#241608", "#fffdf7");
      const pillBg = mixHex(border, "#efe1c2", 0.22);
      const pillText = ensureContrast(headerText, pillBg, 4.8, "#241608", "#fffdf7");
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#241608",
        mutedText: "#593e22",
        pillBg,
        pillText,
      };
    }

    if (mode === "bauhaus") {
      // Stark modernist geometry: bold graphic border + crisp black ink + inverted counter pill
      const border = lum > 0.74
        ? mixHex(raw, "#111111", 0.42)
        : lum > 0.52
        ? mixHex(raw, "#111111", 0.68)
        : raw.toLowerCase();
      const cardBg = "#ffffff";
      const headerBg = lum > 0.90 ? "#eae7dc" : mixHex(raw, "#f7f5ee", 0.22);
      const quoteBg = "#f6f4ec";
      const quoteBorder = "#18181b";
      const headerText = ensureContrast("#111111", headerBg, 5.5, "#111111", "#ffffff");
      const pillBg = "#111111";
      const pillText = "#ffffff";
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#111111",
        mutedText: "#3f3f46",
        pillBg,
        pillText,
      };
    }

    if (mode === "synthwave") {
      // Luminous neon accents against midnight indigo slate
      const border = lum < 0.16 ? mixHex(raw, "#00f0ff", 0.46) : raw.toLowerCase();
      const cardBg = mixHex(border, "#140d2b", 0.11);
      const headerBg = mixHex(border, "#1d133d", 0.24);
      const quoteBg = "#0f0921";
      const quoteBorder = mixHex(border, "#352169", 0.48);
      const headerText = ensureContrast(mixHex(border, "#ffffff", 0.36), headerBg, 5.2, "#0b0719", "#f8f5ff");
      const pillBg = mixHex(border, "#170f33", 0.28);
      const pillText = ensureContrast("#f8f5ff", pillBg, 4.8, "#0b0719", "#f8f5ff");
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#f1ecff",
        mutedText: "#b8acd9",
        pillBg,
        pillText,
      };
    }

    if (mode === "light") {
      // Ensure borders & headers remain legible on warm paper even for #FFFFFF or bright yellow
      const border = lum > 0.72 ? mixHex(raw, "#334155", 0.44) : lum > 0.55 ? mixHex(raw, "#1e293b", 0.65) : raw.toLowerCase();
      const cardBg = lum > 0.92 ? "#f8fafc" : mixHex(raw, "#ffffff", 0.08);
      const headerBg = lum > 0.92 ? "#e2e8f0" : mixHex(raw, "#ffffff", 0.22);
      const quoteBg = "#ffffff";
      const quoteBorder = mixHex(border, "#cbd5e1", 0.55);
      let headerText = mixHex(raw, "#0f172a", 0.32);
      if (contrastRatio(headerText, headerBg) < 4.8) {
        headerText = "#0f172a";
      }
      const pillBg = mixHex(border, "#ffffff", 0.22);
      const pillText = contrastRatio(headerText, pillBg) >= 4.5 ? headerText : "#0f172a";
      return {
        accent: border,
        border,
        cardBg,
        headerBg,
        quoteBg,
        quoteBorder,
        headerText,
        bodyText: "#1e293b",
        mutedText: "#475569",
        pillBg,
        pillText,
      };
    }

    // Dark canvas: lift very dark user colors so borders & headings pop cleanly
    const border = lum < 0.14 ? mixHex(raw, "#cbd5e1", 0.45) : raw.toLowerCase();
    const cardBg = mixHex(border, "#181d29", 0.11);
    const headerBg = mixHex(border, "#1a202e", 0.24);
    const quoteBg = mixHex(border, "#131722", 0.07);
    const quoteBorder = mixHex(border, "#2b3347", 0.45);
    let headerText = mixHex(border, "#ffffff", 0.42);
    if (contrastRatio(headerText, headerBg) < 5.0) {
      headerText = "#f8fafc";
    }
    const pillBg = mixHex(border, "#12151e", 0.30);
    const pillText = contrastRatio("#f8fafc", pillBg) >= 4.5 ? "#f8fafc" : "#0f172a";
    return {
      accent: border,
      border,
      cardBg,
      headerBg,
      quoteBg,
      quoteBorder,
      headerText,
      bodyText: "#e6ebf4",
      mutedText: "#9aa6be",
      pillBg,
      pillText,
    };
  }

  // ── Pure-JS Deterministic Text Measurement & Word Wrapping ────────────────

  function estimateCharEm(ch) {
    if (!ch) return 0;
    const cp = ch.codePointAt(0);
    if (cp > 0x2000) {
      // CJK, emoji, wide symbols
      if (cp >= 0x2013 && cp <= 0x2022) return 0.72; // dashes, quotes, bullet
      return 1.12;
    }
    if (ch === " ") return 0.30;
    if ("ilIjtf|!.,:;'`".includes(ch)) return 0.34;
    if ("()[]{}-/\\1r".includes(ch)) return 0.42;
    if ("mw".includes(ch)) return 0.86;
    if ("MW".includes(ch)) return 0.94;
    if (ch >= "A" && ch <= "Z") return 0.70;
    if (ch >= "0" && ch <= "9") return 0.58;
    return 0.56;
  }

  function measureLineWidth(line, fontSize = 16) {
    const fs = Number(fontSize) || 16;
    let em = 0;
    for (const ch of Array.from(String(line || ""))) {
      em += estimateCharEm(ch);
    }
    // 1.06 safety factor prevents Excalidraw/SVG glyph clipping on wider system fonts
    return Math.ceil(em * fs * 1.06);
  }

  function sanitizeTextForExcalidraw(raw) {
    // Prevent lines starting with Markdown headings or ending with block-ref tokens from confusing Excalidraw's parsed mode
    return String(raw || "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((ln) => {
        let s = ln.replace(/^(\s*)(#{1,6}\s)/, "$1＃ ");
        s = s.replace(/\s+\^[A-Za-z0-9_-]+$/, "");
        return s;
      })
      .join("\n");
  }

  function wrapText(text, maxChars = 60) {
    const limit = Math.max(8, Math.floor(Number(maxChars) || 60));
    const paragraphs = sanitizeTextForExcalidraw(text).split("\n");
    const out = [];

    for (const para of paragraphs) {
      const trimmed = para.trim();
      if (!trimmed) {
        out.push("");
        continue;
      }
      const words = trimmed.split(/\s+/);
      let cur = "";
      for (const word of words) {
        if (!cur) {
          if (word.length <= limit) {
            cur = word;
          } else {
            let rem = word;
            while (rem.length > limit) {
              out.push(rem.slice(0, limit - 1) + "-");
              rem = rem.slice(limit - 1);
            }
            cur = rem;
          }
          continue;
        }
        if (cur.length + 1 + word.length <= limit) {
          cur += " " + word;
        } else {
          out.push(cur);
          if (word.length <= limit) {
            cur = word;
          } else {
            let rem = word;
            while (rem.length > limit) {
              out.push(rem.slice(0, limit - 1) + "-");
              rem = rem.slice(limit - 1);
            }
            cur = rem;
          }
        }
      }
      if (cur) out.push(cur);
    }
    return out.length ? out : [""];
  }

  function wrapTextToWidth(text, maxWidthPx, fontSize = 16, { prefix = "", hangingIndent = "" } = {}) {
    const maxW = Math.max(60, Number(maxWidthPx) || 300);
    const fs = Number(fontSize) || 16;
    const paragraphs = sanitizeTextForExcalidraw(text).split("\n");
    const out = [];

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const rawLine = paragraphs[pIdx].trim();
      if (!rawLine) {
        out.push("");
        continue;
      }
      const firstLead = pIdx === 0 ? prefix : hangingIndent;
      const words = rawLine.split(/\s+/);
      let cur = firstLead;
      let hasWord = false;

      const pushBrokenWord = (word) => {
        const chars = Array.from(word);
        let chunk = hasWord ? "" : cur;
        for (const ch of chars) {
          if (measureLineWidth(chunk + ch, fs) > maxW && chunk.length > (hasWord ? 0 : cur.length)) {
            out.push(chunk);
            chunk = hangingIndent + ch;
            hasWord = true;
          } else {
            chunk += ch;
          }
        }
        cur = chunk;
        hasWord = true;
      };

      for (const word of words) {
        const candidate = hasWord ? cur + " " + word : cur + word;
        if (measureLineWidth(candidate, fs) <= maxW) {
          cur = candidate;
          hasWord = true;
        } else if (!hasWord) {
          pushBrokenWord(word);
        } else {
          out.push(cur);
          cur = hangingIndent;
          hasWord = false;
          if (measureLineWidth(cur + word, fs) <= maxW) {
            cur = cur + word;
            hasWord = true;
          } else {
            pushBrokenWord(word);
          }
        }
      }
      if (hasWord || cur) out.push(cur);
    }
    return out.length ? out : [""];
  }

  function measureTextBlock(lines, fontSize = 16, lineHeight = 1.32) {
    const arr = Array.isArray(lines) ? lines : String(lines || "").split("\n");
    const fs = Number(fontSize) || 16;
    const lh = Number(lineHeight) || 1.32;
    let maxW = 0;
    for (const ln of arr) {
      const w = measureLineWidth(ln, fs);
      if (w > maxW) maxW = w;
    }
    const h = Math.ceil(Math.max(1, arr.length) * fs * lh);
    return { width: Math.max(12, maxW), height: h, lines: arr };
  }

  function measureBoxHeight(lines, fontSize = 16, lineHeight = 1.32, padding = 16) {
    const blk = measureTextBlock(lines, fontSize, lineHeight);
    const padTop = typeof padding === "object" && padding ? Number(padding.top || 0) : Number(padding) || 0;
    const padBottom = typeof padding === "object" && padding ? Number(padding.bottom || 0) : Number(padding) || 0;
    return blk.height + padTop + padBottom;
  }

  // ── Deterministic Hash & Manual-Edit Guard ────────────────────────────────

  function fnv1a32(str, seed) {
    let h = seed >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }

  function computeContentHash(bodyStr) {
    const norm = String(bodyStr || "").replace(/\r\n?/g, "\n").trim();
    return fnv1a32(norm, 0x811c9dc5) + fnv1a32(norm, 0x9e3779b9);
  }

  function extractExcalidrawBodyForHash(markdownText) {
    const norm = String(markdownText || "").replace(/\r\n?/g, "\n");
    const idx = norm.indexOf("# Excalidraw Data");
    return idx >= 0 ? norm.slice(idx).trim() : norm.trim();
  }

  function extractGeneratedHash(markdownText) {
    const norm = String(markdownText || "").replace(/\r\n?/g, "\n");
    const fm = /^---\n([\s\S]*?)\n---/.exec(norm);
    if (!fm) return "";
    const m = /^tpt_generated_hash:\s*["']?([0-9a-f]{8,64})["']?\s*$/im.exec(fm[1]);
    return m ? m[1].toLowerCase() : "";
  }

  function isUntouchedAutoGenerated(markdownText) {
    const storedHash = extractGeneratedHash(markdownText);
    const actualHash = computeContentHash(extractExcalidrawBodyForHash(markdownText));
    return {
      hasHash: Boolean(storedHash),
      storedHash,
      actualHash,
      untouched: Boolean(storedHash) && storedHash === actualHash,
    };
  }

  // ── Link Normalization & Element Builders ─────────────────────────────────

  function normalizeExcalidrawLink(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    const wiki = /^\[\[([^\]]+)\]\]$/.exec(s);
    if (wiki) {
      const target = wiki[1].split("|")[0].trim();
      return target ? `[[${target}]]` : null;
    }
    const md = /^\[[^\]]*\]\(([^)]+)\)$/.exec(s);
    if (md) {
      return md[1].trim() || null;
    }
    if (/^(?:zotero:|obsidian:|https?:)/i.test(s)) return s;
    // Bare vault path (e.g. folder/file.pdf#page=3 or notes/Paper.md)
    if (/\.(?:md|pdf)(?:#.*)?$/i.test(s) || s.includes("/")) {
      return `[[${s.replace(/\.md$/i, "")}]]`;
    }
    return s;
  }

  function createIdFactory(seedBase) {
    let state = (Number(seedBase) || 0x4a51c3d7) >>> 0;
    let counter = 0;
    const nextRand = () => {
      // Mulberry32 deterministic PRNG
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0);
    };
    const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    return {
      id(prefix = "e") {
        counter++;
        let suffix = "";
        for (let i = 0; i < 7; i++) {
          suffix += alpha[nextRand() % alpha.length];
        }
        return `${prefix}${counter.toString(36)}${suffix}`;
      },
      seed() {
        return nextRand() % 2000000000;
      },
      nonce() {
        return (nextRand() % 2000000000) + 1;
      },
    };
  }

  function createCanvasBuilder(themeName, seedBase) {
    const ids = createIdFactory(seedBase);
    const updatedTs = 1760000000000;
    const elements = [];
    const topLevelCards = [];
    const themeObj = getCanvasTheme(themeName);
    const defaultRoundness = themeObj.cardRoundness !== undefined ? themeObj.cardRoundness : { type: 3 };

    function addRect({
      x,
      y,
      width,
      height,
      strokeColor = "transparent",
      backgroundColor = "transparent",
      strokeWidth = 2,
      strokeStyle = "solid",
      fillStyle = "solid",
      roundness = defaultRoundness,
      opacity = 100,
      groupIds = [],
      link = null,
      boundElements = [],
      customData = undefined,
      topCardKind = "",
      locked = false,
    }) {
      const id = ids.id("r");
      const el = {
        id,
        type: "rectangle",
        x: Math.round(x),
        y: Math.round(y),
        width: Math.max(2, Math.round(width)),
        height: Math.max(2, Math.round(height)),
        angle: 0,
        strokeColor,
        backgroundColor,
        fillStyle,
        strokeWidth,
        strokeStyle,
        roughness: 0,
        opacity,
        groupIds: [...groupIds],
        frameId: null,
        roundness,
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [...boundElements],
        updated: updatedTs,
        link: normalizeExcalidrawLink(link),
        locked: Boolean(locked),
      };
      if (customData || topCardKind) {
        el.customData = Object.assign(
          {},
          customData || {},
          topCardKind ? { tptRole: "top-card", tptKind: topCardKind } : {}
        );
      }
      elements.push(el);
      if (topCardKind) {
        topLevelCards.push({
          id: el.id,
          kind: topCardKind,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
        });
      }
      return el;
    }

    function addEllipse({
      x,
      y,
      width,
      height,
      strokeColor = "transparent",
      backgroundColor = "transparent",
      strokeWidth = 1.5,
      strokeStyle = "solid",
      fillStyle = "solid",
      opacity = 100,
      groupIds = [],
      customData = undefined,
    }) {
      const id = ids.id("e");
      const el = {
        id,
        type: "ellipse",
        x: Math.round(x),
        y: Math.round(y),
        width: Math.max(4, Math.round(width)),
        height: Math.max(4, Math.round(height)),
        angle: 0,
        strokeColor,
        backgroundColor,
        fillStyle,
        strokeWidth,
        strokeStyle,
        roughness: 0,
        opacity,
        groupIds: [...groupIds],
        frameId: null,
        roundness: { type: 2 },
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [],
        updated: updatedTs,
        link: null,
        locked: false,
      };
      if (customData) el.customData = Object.assign({}, customData);
      elements.push(el);
      return el;
    }

    function addText({
      x,
      y,
      width,
      height,
      text,
      fontSize = 16,
      lineHeight = 1.32,
      strokeColor = "#e6ebf4",
      textAlign = "left",
      verticalAlign = "top",
      containerId = null,
      groupIds = [],
      link = null,
      customData = undefined,
    }) {
      const clean = sanitizeTextForExcalidraw(text);
      const id = ids.id("t");
      const el = {
        id,
        type: "text",
        x: Math.round(x),
        y: Math.round(y),
        width: Math.max(8, Math.round(width)),
        height: Math.max(12, Math.round(height)),
        angle: 0,
        strokeColor,
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 1,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [...groupIds],
        frameId: null,
        roundness: null,
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [],
        updated: updatedTs,
        link: normalizeExcalidrawLink(link),
        locked: false,
        text: clean,
        rawText: clean,
        originalText: clean,
        fontSize,
        fontFamily: DEFAULT_FONT_FAMILY,
        textAlign,
        verticalAlign,
        containerId,
        autoResize: true,
        lineHeight,
      };
      if (customData) el.customData = Object.assign({}, customData);
      elements.push(el);
      return el;
    }

    function addBoundPill({
      x,
      y,
      width,
      height,
      text,
      fontSize = 13,
      lineHeight = 1.25,
      strokeColor,
      backgroundColor,
      textColor,
      strokeWidth = 1.5,
      groupIds = [],
      link = null,
      customData = undefined,
    }) {
      const padX = 12;
      const padY = 6;
      const lines = wrapTextToWidth(text, Math.max(40, width - padX * 2), fontSize);
      const blk = measureTextBlock(lines, fontSize, lineHeight);
      const boxW = Math.max(width, blk.width + padX * 2);
      const boxH = Math.max(height, blk.height + padY * 2);
      const rect = addRect({
        x,
        y,
        width: boxW,
        height: boxH,
        strokeColor,
        backgroundColor,
        strokeWidth,
        roundness: defaultRoundness,
        groupIds,
        link,
        customData,
      });
      const txtX = rect.x + Math.max(padX, Math.floor((rect.width - blk.width) / 2));
      const txtY = rect.y + Math.max(padY, Math.floor((rect.height - blk.height) / 2));
      const textCustom = {};
      if (customData && typeof customData === "object") {
        if (customData.tptParentCardId) textCustom.tptParentCardId = customData.tptParentCardId;
        if (customData.tptFontWeight) textCustom.tptFontWeight = customData.tptFontWeight;
        if (customData.tptSwatchColor) textCustom.tptSwatchColor = customData.tptSwatchColor;
        if (customData.tptSwatchRing) textCustom.tptSwatchRing = customData.tptSwatchRing;
      }
      const txt = addText({
        x: txtX,
        y: txtY,
        width: Math.min(blk.width, rect.width - padX * 2),
        height: Math.min(blk.height, rect.height - padY * 2),
        text: lines.join("\n"),
        fontSize,
        lineHeight,
        strokeColor: textColor,
        textAlign: "center",
        verticalAlign: "middle",
        containerId: rect.id,
        groupIds,
        link,
        customData: Object.keys(textCustom).length ? textCustom : undefined,
      });
      rect.boundElements.push({ id: txt.id, type: "text" });
      return { rect, text: txt };
    }

    function addArrow({
      startX,
      startY,
      endX,
      endY,
      curveOffsetX = 0,
      curveOffsetY = 0,
      strokeColor = "#94a3b8",
      strokeWidth = 2,
      strokeStyle = "solid",
      startRect = null,
      endRect = null,
      groupIds = [],
    }) {
      const dx = Math.round(endX - startX);
      const dy = Math.round(endY - startY);
      const points =
        curveOffsetX || curveOffsetY
          ? [
              [0, 0],
              [Math.round(dx / 2 + curveOffsetX), Math.round(dy / 2 + curveOffsetY)],
              [dx, dy],
            ]
          : [
              [0, 0],
              [dx, dy],
            ];
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      const id = ids.id("a");
      const el = {
        id,
        type: "arrow",
        x: Math.round(startX),
        y: Math.round(startY),
        width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
        height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
        angle: 0,
        strokeColor,
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth,
        strokeStyle,
        roughness: 0,
        opacity: 92,
        groupIds: [...groupIds],
        frameId: null,
        roundness: { type: 2 },
        seed: ids.seed(),
        version: 1,
        versionNonce: ids.nonce(),
        isDeleted: false,
        boundElements: [],
        updated: updatedTs,
        link: null,
        locked: false,
        points,
        lastCommittedPoint: null,
        startBinding: startRect ? { elementId: startRect.id, focus: 0, gap: 6 } : null,
        endBinding: endRect ? { elementId: endRect.id, focus: 0, gap: 6 } : null,
        startArrowhead: null,
        endArrowhead: "arrow",
        elbowed: false,
      };
      elements.push(el);
      if (startRect) startRect.boundElements.push({ id, type: "arrow" });
      if (endRect) endRect.boundElements.push({ id, type: "arrow" });
      return el;
    }

    return {
      ids,
      elements,
      topLevelCards,
      addRect,
      addEllipse,
      addText,
      addBoundPill,
      addArrow,
      theme: themeObj,
    };
  }

  // ── Section Spec Measurement & Rendering ──────────────────────────────────

  function buildZoteroSelectLink(input) {
    if (!input || !input.zoteroParentKey) return null;
    const lib = input.zoteroLibPath && /^groups\/\d+$/i.test(input.zoteroLibPath) ? input.zoteroLibPath : "library";
    return `zotero://select/${lib}/items/${String(input.zoteroParentKey).trim().toUpperCase()}`;
  }

  function buildHeroCard(builder, input, x, y, width) {
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 28;
    const padTop = 22;
    const padBottom = 24;
    const innerW = width - padX * 2;

    // Quick-jump header links
    const jumpLinks = [];
    if (input.sourceNotePath) {
      jumpLinks.push({ label: "📝 Source Note", link: normalizeExcalidrawLink(input.sourceNotePath) });
    }
    if (input.pdfPath) {
      jumpLinks.push({ label: "📄 Open PDF", link: normalizeExcalidrawLink(input.pdfPath) });
    }
    const zSel = buildZoteroSelectLink(input);
    if (zSel) {
      jumpLinks.push({ label: "📚 Open in Zotero", link: zSel });
    }

    const modeBadgeText =
      input.stats && input.stats.mode === "offline"
        ? "🎨 Offline Highlights Visual Book"
        : "🧠 Taxonomy Visual Book";
    const badgeH = 30;
    const badgeGap = 10;

    // Compute pill row wrapping if narrow (e.g., radial center hub)
    const leftBadgeW = measureLineWidth(modeBadgeText, 13) + 26;
    const linkPills = jumpLinks.map((jl) => ({
      label: jl.label,
      link: jl.link,
      w: measureLineWidth(jl.label, 13) + 26,
    }));
    const totalLinksW = linkPills.reduce((acc, p) => acc + p.w + badgeGap, 0);
    const pillsTwoRows = leftBadgeW + 16 + totalLinksW > innerW && linkPills.length > 0;
    const pillBlockH = pillsTwoRows ? badgeH * 2 + 10 : badgeH;

    // Title
    const titleFs = width >= 900 ? 30 : 25;
    const titleLines = wrapTextToWidth(input.title || "Untitled Visual Book", innerW, titleFs);
    const titleBlk = measureTextBlock(titleLines, titleFs, 1.24);

    // Subtitle / Metadata
    const subParts = [];
    if (input.subtitle) subParts.push(input.subtitle);
    if (input.citekey) subParts.push(`@${String(input.citekey).replace(/^@/, "")}`);
    if (input.dateISO) subParts.push(input.dateISO);
    const subText = subParts.join("  ·  ");
    const subLines = subText ? wrapTextToWidth(subText, innerW, 15) : [];
    const subBlk = subLines.length ? measureTextBlock(subLines, 15, 1.3) : null;

    // Optional Core Thesis Ribbon
    const thesisText = String(input.thesis || "").trim();
    const thesisPadX = 18;
    const thesisPadY = 12;
    const thesisLines = thesisText
      ? wrapTextToWidth(`✦ Core Thesis: ${thesisText}`, innerW - thesisPadX * 2, 16)
      : [];
    const thesisBlk = thesisLines.length ? measureTextBlock(thesisLines, 16, 1.35) : null;
    const thesisBoxH = thesisBlk ? thesisBlk.height + thesisPadY * 2 : 0;

    let totalH = padTop + pillBlockH + 16 + titleBlk.height;
    if (subBlk) totalH += 8 + subBlk.height;
    if (thesisBoxH) totalH += 16 + thesisBoxH;
    totalH += padBottom;

    const primaryLink = zSel || normalizeExcalidrawLink(input.sourceNotePath) || normalizeExcalidrawLink(input.pdfPath);
    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.heroBorder,
      backgroundColor: T.heroBg,
      strokeWidth: 2.5,
      groupIds: [gid],
      topCardKind: "hero",
    });

    // Top accent rule inside hero banner
    if (T.theme === "bauhaus") {
      const wA = Math.floor((width - 4) * 0.46);
      const wB = Math.floor((width - 4) * 0.30);
      const wC = Math.max(8, width - 4 - wA - wB);
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: wA,
        height: 7,
        strokeColor: "transparent",
        backgroundColor: "#d92b2b",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2 + wA,
        y: y + 2,
        width: wB,
        height: 7,
        strokeColor: "transparent",
        backgroundColor: "#f2b705",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2 + wA + wB,
        y: y + 2,
        width: wC,
        height: 7,
        strokeColor: "transparent",
        backgroundColor: "#1b4db8",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    } else if (T.theme === "parchment") {
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: width - 4,
        height: 4,
        strokeColor: "transparent",
        backgroundColor: "#9e2a2b",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2,
        y: y + 6,
        width: width - 4,
        height: 3,
        strokeColor: "transparent",
        backgroundColor: "#c59b27",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    } else if (T.theme === "synthwave") {
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: width - 4,
        height: 3,
        strokeColor: "transparent",
        backgroundColor: "#00f0ff",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addRect({
        x: x + 2,
        y: y + 5,
        width: width - 4,
        height: 3,
        strokeColor: "transparent",
        backgroundColor: "#ff2a85",
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    } else {
      builder.addRect({
        x: x + 2,
        y: y + 2,
        width: width - 4,
        height: 6,
        strokeColor: "transparent",
        backgroundColor: T.heroAccent,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    let curY = y + padTop;

    // Mode badge pill on left
    builder.addBoundPill({
      x: x + padX,
      y: curY,
      width: leftBadgeW,
      height: badgeH,
      text: modeBadgeText,
      fontSize: 13,
      strokeColor: T.badgeBorder,
      backgroundColor: T.badgeBg,
      textColor: T.badgeText,
      groupIds: [gid],
      customData: { tptFontWeight: "bold", tptSwatchColor: T.heroAccent },
    });

    // Quick-jump link pills on right (or second row if narrow)
    if (linkPills.length) {
      let px;
      let py;
      if (pillsTwoRows) {
        px = x + padX;
        py = curY + badgeH + 10;
      } else {
        px = x + width - padX - (totalLinksW - badgeGap);
        py = curY;
      }
      for (const p of linkPills) {
        if (px + p.w > x + width - padX + 1) break;
        builder.addBoundPill({
          x: px,
          y: py,
          width: p.w,
          height: badgeH,
          text: p.label,
          fontSize: 13,
          strokeColor: T.linkBadgeBorder,
          backgroundColor: T.linkBadgeBg,
          textColor: T.linkBadgeText,
          groupIds: [gid],
          link: p.link,
          customData: { tptFontWeight: "bold", tptSwatchColor: T.linkBadgeBorder },
        });
        px += p.w + badgeGap;
      }
    }

    curY += pillBlockH + 16;

    // Title text
    builder.addText({
      x: x + padX,
      y: curY,
      width: Math.min(titleBlk.width, innerW),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: titleFs,
      lineHeight: 1.24,
      strokeColor: T.heroTitle,
      groupIds: [gid],
      link: primaryLink,
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
    });
    curY += titleBlk.height;

    if (subBlk) {
      curY += 8;
      builder.addText({
        x: x + padX,
        y: curY,
        width: Math.min(subBlk.width, innerW),
        height: subBlk.height,
        text: subLines.join("\n"),
        fontSize: 15,
        lineHeight: 1.3,
        strokeColor: T.heroSubtitle,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      curY += subBlk.height;
    }

    if (thesisBlk) {
      curY += 16;
      const thesisRect = builder.addRect({
        x: x + padX,
        y: curY,
        width: innerW,
        height: thesisBoxH,
        strokeColor: T.thesisBorder,
        backgroundColor: T.thesisBg,
        strokeWidth: 1.5,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
      builder.addText({
        x: thesisRect.x + thesisPadX,
        y: thesisRect.y + thesisPadY,
        width: Math.min(thesisBlk.width, innerW - thesisPadX * 2),
        height: thesisBlk.height,
        text: thesisLines.join("\n"),
        fontSize: 16,
        lineHeight: 1.35,
        strokeColor: T.thesisText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    return { rect: cardRect, height: totalH };
  }

  function buildDiagramCard(builder, diagram, slotMap, x, y, width) {
    const nodes = Array.isArray(diagram?.nodes) ? diagram.nodes.filter((n) => n && n.id && n.label).slice(0, 6) : [];
    if (nodes.length < 2) return null;
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 28;
    const padTop = 20;
    const padBottom = 26;
    const innerW = width - padX * 2;

    const titleText = `◈ ${diagram.title || "Conceptual Synthesis"}`;
    const titleLines = wrapTextToWidth(titleText, innerW, 18);
    const titleBlk = measureTextBlock(titleLines, 18, 1.25);

    const subText = String(diagram.subtitle || "").trim();
    const subLines = subText ? wrapTextToWidth(subText, innerW, 13) : [];
    const subBlk = subLines.length ? measureTextBlock(subLines, 13, 1.28) : null;

    const headerH = padTop + titleBlk.height + (subBlk ? 4 + subBlk.height : 0) + 14;

    // Choose 1 row (<= 4 nodes and wide enough) or 2 rows (5-6 nodes or narrow center hub)
    const maxPerRow = width < 820 ? Math.min(2, nodes.length) : nodes.length <= 4 ? nodes.length : Math.ceil(nodes.length / 2);
    const rows = [];
    for (let i = 0; i < nodes.length; i += maxPerRow) {
      rows.push(nodes.slice(i, i + maxPerRow));
    }

    const nodeGapX = width < 820 ? 72 : 84;
    const nodeGapY = rows.length >= 2 ? 124 : 96;
    const maxCols = Math.max(...rows.map((r) => r.length));
    const pillW = Math.min(320, Math.max(170, Math.floor((innerW - (maxCols - 1) * nodeGapX) / maxCols)));
    const pillPadX = 14;
    const pillPadY = 12;

    // Pre-measure every node pill height
    const measuredNodes = nodes.map((n) => {
      const slotObj =
        typeof n.slot === "object" && n.slot
          ? n.slot
          : slotMap.get(String(n.slot || "")) || null;
      const rawHex = slotObj ? validHex(slotObj.hex, "#64748B") : "#64748B";
      const slotPal = computeSlotPalette(rawHex, T.theme);
      const headLine = stripLeadingVisualGlyph(n.label) || String(n.label).trim();
      const fullText = n.sublabel ? `${headLine}\n${String(n.sublabel).trim()}` : headLine;
      const lines = wrapTextToWidth(fullText, pillW - pillPadX * 2, 14);
      const blk = measureTextBlock(lines, 14, 1.3);
      return {
        node: n,
        rawHex,
        pal: slotPal,
        lines,
        blk,
        width: pillW,
        height: Math.max(62, blk.height + pillPadY * 2),
      };
    });

    const rowHeights = rows.map((row) =>
      Math.max(...row.map((n) => measuredNodes.find((m) => m.node.id === n.id).height))
    );

    const validEdges = (Array.isArray(diagram.edges) ? diagram.edges : [])
      .filter((e) => e && e.from && e.to && e.from !== e.to && nodes.some((n) => n.id === e.from) && nodes.some((n) => n.id === e.to))
      .slice(0, 8);

    // Extra vertical space below bottom row if any same-row skip-node edge curves underneath
    let hasSkipArc = false;
    const posIndex = new Map();
    rows.forEach((row, rIdx) => row.forEach((n, cIdx) => posIndex.set(n.id, { row: rIdx, col: cIdx })));
    for (const e of validEdges) {
      const a = posIndex.get(e.from);
      const b = posIndex.get(e.to);
      if (a && b && a.row === b.row && Math.abs(a.col - b.col) > 1) hasSkipArc = true;
    }

    const contentH =
      rowHeights.reduce((a, b) => a + b, 0) +
      Math.max(0, rows.length - 1) * nodeGapY +
      (hasSkipArc ? 46 : 0);
    const totalH = headerH + 22 + contentH + padBottom;

    const frameRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.diagramBorder,
      backgroundColor: T.diagramBg,
      strokeWidth: 2,
      groupIds: [gid],
      topCardKind: "diagram",
    });

    // Header band inside diagram frame
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: width - 4,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: T.diagramHeaderBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: frameRect.id },
    });

    builder.addText({
      x: x + padX,
      y: y + padTop,
      width: Math.min(titleBlk.width, innerW),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: 18,
      lineHeight: 1.25,
      strokeColor: T.diagramTitle,
      groupIds: [gid],
      customData: { tptParentCardId: frameRect.id, tptFontWeight: "bold", tptSwatchColor: T.heroAccent },
    });
    if (subBlk) {
      builder.addText({
        x: x + padX,
        y: y + padTop + titleBlk.height + 4,
        width: Math.min(subBlk.width, innerW),
        height: subBlk.height,
        text: subLines.join("\n"),
        fontSize: 13,
        lineHeight: 1.28,
        strokeColor: T.diagramMuted,
        groupIds: [gid],
        customData: { tptParentCardId: frameRect.id },
      });
    }

    // Place node pills centered in each row
    const nodeRectById = new Map();
    let rowY = y + headerH + 22;
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      const rh = rowHeights[rIdx];
      const rowTotalW = row.length * pillW + (row.length - 1) * nodeGapX;
      let colX = x + Math.floor((width - rowTotalW) / 2);

      for (const n of row) {
        const m = measuredNodes.find((it) => it.node.id === n.id);
        const ny = rowY + Math.floor((rh - m.height) / 2);
        const nRect = builder.addRect({
          x: colX,
          y: ny,
          width: m.width,
          height: m.height,
          strokeColor: m.pal.border,
          backgroundColor: m.pal.headerBg,
          strokeWidth: 2,
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptNodeId: n.id },
        });
        builder.addEllipse({
          x: nRect.x + 8,
          y: nRect.y + 8,
          width: 8,
          height: 8,
          strokeColor: m.pal.border,
          backgroundColor: m.rawHex,
          strokeWidth: 1,
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptRole: "swatch-dot", tptExcalidrawOnly: true },
        });
        const txtX = nRect.x + Math.max(pillPadX, Math.floor((nRect.width - m.blk.width) / 2));
        const txtY = nRect.y + Math.max(pillPadY, Math.floor((nRect.height - m.blk.height) / 2));
        const nTxt = builder.addText({
          x: txtX,
          y: txtY,
          width: Math.min(m.blk.width, nRect.width - pillPadX * 2),
          height: Math.min(m.blk.height, nRect.height - pillPadY * 2),
          text: m.lines.join("\n"),
          fontSize: 14,
          lineHeight: 1.3,
          strokeColor: m.pal.headerText,
          textAlign: "center",
          verticalAlign: "middle",
          containerId: nRect.id,
          groupIds: [gid],
          customData: {
            tptParentCardId: frameRect.id,
            tptFirstLineBold: true,
            tptSwatchColor: m.rawHex,
            tptSwatchRing: m.pal.border,
          },
        });
        nRect.boundElements.push({ id: nTxt.id, type: "text" });
        nodeRectById.set(n.id, { rect: nRect, pal: m.pal, row: rIdx, col: posIndex.get(n.id).col });
        colX += pillW + nodeGapX;
      }
      rowY += rh + nodeGapY;
    }

    // Draw edges & non-overlapping labels cleanly
    const placedEdgeLabels = [];
    for (let eIdx = 0; eIdx < validEdges.length; eIdx++) {
      const edge = validEdges[eIdx];
      const fromInfo = nodeRectById.get(edge.from);
      const toInfo = nodeRectById.get(edge.to);
      if (!fromInfo || !toInfo) continue;

      const a = fromInfo.rect;
      const b = toInfo.rect;
      let sx, sy, ex, ey;
      let curveX = 0;
      let curveY = 0;
      let lblX, lblY;

      if (fromInfo.row === toInfo.row) {
        const rightDir = b.x > a.x;
        if (Math.abs(fromInfo.col - toInfo.col) === 1) {
          // Adjacent horizontal nodes
          sx = rightDir ? a.x + a.width + 4 : a.x - 4;
          sy = a.y + Math.floor(a.height / 2);
          ex = rightDir ? b.x - 4 : b.x + b.width + 4;
          ey = b.y + Math.floor(b.height / 2);
          lblX = Math.floor((sx + ex) / 2);
          lblY = sy - 22;
        } else {
          // Non-adjacent on same row: curve cleanly underneath to avoid crossing intermediate nodes
          sx = a.x + Math.floor(a.width / 2);
          sy = a.y + a.height + 4;
          ex = b.x + Math.floor(b.width / 2);
          ey = b.y + b.height + 4;
          curveY = 36 + (eIdx % 2) * 12;
          lblX = Math.floor((sx + ex) / 2);
          lblY = Math.max(sy, ey) + Math.floor(curveY * 0.56);
        }
      } else {
        // Cross-row edge (stagger diagonal label anchors so crossing X-edges never collide at center)
        const goingDown = b.y > a.y;
        sx = a.x + Math.floor(a.width / 2);
        sy = goingDown ? a.y + a.height + 4 : a.y - 4;
        ex = b.x + Math.floor(b.width / 2);
        ey = goingDown ? b.y - 4 : b.y + b.height + 4;
        const isDiagonal = fromInfo.col !== toInfo.col;
        const diagAnchors = [0.28, 0.72, 0.42, 0.58];
        const t = !isDiagonal
          ? 0.5
          : fromInfo.col < toInfo.col
          ? diagAnchors[eIdx % 2 === 0 ? 0 : 2]
          : diagAnchors[eIdx % 2 === 0 ? 1 : 3];
        lblX = Math.round(sx + (ex - sx) * t);
        lblY = Math.round(sy + (ey - sy) * t) - 8;
      }

      builder.addArrow({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        curveOffsetX: curveX,
        curveOffsetY: curveY,
        strokeColor: fromInfo.pal.border || T.arrowNeutral,
        strokeWidth: 2,
        startRect: a,
        endRect: b,
        groupIds: [gid],
      });

      const edgeLabel = String(edge.label || "").trim();
      if (edgeLabel) {
        const shortLbl = edgeLabel.length > 22 ? edgeLabel.slice(0, 19) + "…" : edgeLabel;
        const lw = Math.min(160, measureLineWidth(shortLbl, 11.5) + 10);
        const lh = Math.ceil(11.5 * 1.25);
        let lx = Math.max(x + 12, Math.min(x + width - 12 - lw, Math.round(lblX - lw / 2)));
        let ly = Math.max(y + headerH + 4, Math.min(y + totalH - 8 - lh, Math.round(lblY)));

        // De-collide against previously placed edge labels
        const overlapsPrev = (cx, cy) =>
          placedEdgeLabels.some(
            (p) => !(cx + lw + 4 <= p.x || p.x + p.w + 4 <= cx || cy + lh + 2 <= p.y || p.y + p.h + 2 <= cy)
          );
        for (let attempt = 0; attempt < 6 && overlapsPrev(lx, ly); attempt++) {
          const shift = (attempt % 2 === 0 ? 1 : -1) * (lh + 6) * (Math.floor(attempt / 2) + 1);
          const candY = Math.max(y + headerH + 4, Math.min(y + totalH - 8 - lh, ly + shift));
          if (!overlapsPrev(lx, candY)) {
            ly = candY;
            break;
          }
        }
        placedEdgeLabels.push({ x: lx, y: ly, w: lw, h: lh });

        // Crisp background mask pill behind edge labels so crossing arrows never strike through text
        builder.addRect({
          x: lx - 4,
          y: ly - 2,
          width: lw + 8,
          height: lh + 4,
          strokeColor: "transparent",
          backgroundColor: T.diagramBg,
          strokeWidth: 0,
          roundness: { type: 3 },
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptEdgeLabelBg: true },
        });

        builder.addText({
          x: lx,
          y: ly,
          width: lw,
          height: lh,
          text: shortLbl,
          fontSize: 11.5,
          lineHeight: 1.25,
          strokeColor: T.edgeLabelText,
          textAlign: "center",
          groupIds: [gid],
          customData: { tptParentCardId: frameRect.id, tptEdgeLabel: true },
        });
      }
    }

    return { rect: frameRect, height: totalH };
  }

  function measureCategoryCardSpec(group, width, themeName, maxQuotesPerCard = 12) {
    const slot = group.slot || { num: "1", hex: "#FFD400", name: "Category", label: "", emoji: "●" };
    const pal = computeSlotPalette(slot.hex, themeName);
    const padLeft = 26; // leaves room for 6px accent bar + breathing room
    const padRight = 22;
    const innerW = width - padLeft - padRight;

    const allQuotes = Array.isArray(group.quotes) ? group.quotes : [];
    const shownQuotes = allQuotes.slice(0, maxQuotesPerCard);
    const hiddenQuoteCount = Math.max(0, allQuotes.length - shownQuotes.length);
    const takeaways = Array.isArray(group.takeaways) ? group.takeaways : [];

    // Header measurement (20px reserved on left for true-color circular dot)
    const countText = `${allQuotes.length || takeaways.length}`;
    const countPillW = Math.max(36, measureLineWidth(countText, 13) + 20);
    const dotReserve = 20;
    const titleAvailW = Math.max(80, innerW - countPillW - 14 - dotReserve);
    const headerTitle = stripLeadingVisualGlyph(slot.name || "Slot " + slot.num) || ("Slot " + slot.num);
    const headerTitleLines = wrapTextToWidth(headerTitle, titleAvailW, 19);
    const headerTitleBlk = measureTextBlock(headerTitleLines, 19, 1.22);

    const headerSub = String(slot.label || "").trim();
    const headerSubLines = headerSub ? wrapTextToWidth(headerSub, innerW, 13) : [];
    const headerSubBlk = headerSubLines.length ? measureTextBlock(headerSubLines, 13, 1.28) : null;

    const headerPadTop = 14;
    const headerPadBottom = 12;
    const headerH = headerPadTop + headerTitleBlk.height + (headerSubBlk ? 4 + headerSubBlk.height : 0) + headerPadBottom;

    let bodyH = 16; // top gap below header
    const takeawaySpecs = [];
    if (takeaways.length) {
      bodyH += 22; // section kicker
      for (const tw of takeaways) {
        const twText = typeof tw === "string" ? tw : String(tw?.text || "").trim();
        if (!twText) continue;
        const pageSuffix =
          typeof tw === "object" && Array.isArray(tw.links) && tw.links.length
            ? ` (${tw.links.map((l) => l.label || "p.").join(", ")})`
            : "";
        const lines = wrapTextToWidth(twText + pageSuffix, innerW, 15, { prefix: "▸ ", hangingIndent: "  " });
        const blk = measureTextBlock(lines, 15, 1.34);
        const firstLink =
          typeof tw === "object" && Array.isArray(tw.links) && tw.links[0] ? tw.links[0].url : null;
        takeawaySpecs.push({ lines, blk, link: firstLink });
        bodyH += blk.height + 8;
      }
      if (shownQuotes.length) bodyH += 8;
    }

    const quoteSpecs = [];
    const qPadX = 14;
    const qPadY = 10;
    const qInnerW = innerW - qPadX * 2;
    if (shownQuotes.length) {
      if (takeaways.length) bodyH += 22; // section kicker
      for (const q of shownQuotes) {
        const qText = String(q?.text || "").trim();
        if (!qText) continue;
        const pageSuffix = q.pageLabel ? `  — p. ${String(q.pageLabel).replace(/^p\.?\s*/i, "")}` : "";
        const qLines = wrapTextToWidth(`❝ “${qText}”${pageSuffix}`, qInnerW, 14);
        const qBlk = measureTextBlock(qLines, 14, 1.34);
        const reasonStr = String(q.reason || "").trim();
        const rLines = reasonStr ? wrapTextToWidth(`↳ ${reasonStr}`, qInnerW, 12.5) : [];
        const rBlk = rLines.length ? measureTextBlock(rLines, 12.5, 1.3) : null;
        const boxH = qPadY + qBlk.height + (rBlk ? 6 + rBlk.height : 0) + qPadY;
        quoteSpecs.push({
          qLines,
          qBlk,
          rLines,
          rBlk,
          boxH,
          link: q.linkUrl || null,
        });
        bodyH += boxH + 10;
      }
    }

    let moreBlk = null;
    let moreLines = [];
    if (hiddenQuoteCount > 0) {
      moreLines = wrapTextToWidth(`+ ${hiddenQuoteCount} additional passage(s) in source note`, innerW, 13);
      moreBlk = measureTextBlock(moreLines, 13, 1.25);
      bodyH += moreBlk.height + 8;
    }

    const totalH = Math.max(headerH + 40, headerH + bodyH + 14);

    return {
      slot,
      pal,
      width,
      height: totalH,
      padLeft,
      padRight,
      innerW,
      countText,
      countPillW,
      headerH,
      headerPadTop,
      headerTitleLines,
      headerTitleBlk,
      headerSubLines,
      headerSubBlk,
      takeawaySpecs,
      quoteSpecs,
      qPadX,
      qPadY,
      moreLines,
      moreBlk,
    };
  }

  function renderCategoryCard(builder, spec, x, y) {
    const gid = builder.ids.id("grp");
    const pal = spec.pal;
    const cardRect = builder.addRect({
      x,
      y,
      width: spec.width,
      height: spec.height,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 2,
      groupIds: [gid],
      topCardKind: "category",
      customData: { tptSlotNum: String(spec.slot.num || "") },
    });

    // Header band inside card
    builder.addRect({
      x: x + 8,
      y: y + 2,
      width: spec.width - 10,
      height: spec.headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    // Left color accent bar strictly inside card
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 6,
      height: spec.height - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    // True-color vector circular swatch dot + Header title
    builder.addEllipse({
      x: x + spec.padLeft,
      y: y + spec.headerPadTop + 5,
      width: 12,
      height: 12,
      strokeColor: pal.border,
      backgroundColor: validHex(spec.slot.hex, pal.border),
      strokeWidth: 1.4,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptRole: "swatch-dot" },
    });
    builder.addText({
      x: x + spec.padLeft + 20,
      y: y + spec.headerPadTop,
      width: Math.min(spec.headerTitleBlk.width, Math.max(80, spec.innerW - spec.countPillW - 34)),
      height: spec.headerTitleBlk.height,
      text: spec.headerTitleLines.join("\n"),
      fontSize: 19,
      lineHeight: 1.22,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: {
        tptParentCardId: cardRect.id,
        tptFontWeight: "bold",
      },
    });

    // Count pill on right of header
    builder.addBoundPill({
      x: x + spec.width - spec.padRight - spec.countPillW,
      y: y + spec.headerPadTop - 2,
      width: spec.countPillW,
      height: 26,
      text: spec.countText,
      fontSize: 13,
      strokeColor: pal.border,
      backgroundColor: pal.pillBg,
      textColor: pal.pillText,
      strokeWidth: 1,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
    });

    // Optional semantic label subtitle
    if (spec.headerSubBlk) {
      builder.addText({
        x: x + spec.padLeft,
        y: y + spec.headerPadTop + spec.headerTitleBlk.height + 4,
        width: Math.min(spec.headerSubBlk.width, spec.innerW),
        height: spec.headerSubBlk.height,
        text: spec.headerSubLines.join("\n"),
        fontSize: 13,
        lineHeight: 1.28,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    let curY = y + spec.headerH + 16;

    // Takeaways
    if (spec.takeawaySpecs.length) {
      builder.addText({
        x: x + spec.padLeft,
        y: curY,
        width: Math.min(measureLineWidth("KEY TAKEAWAYS", 11.5), spec.innerW),
        height: 16,
        text: "KEY TAKEAWAYS",
        fontSize: 11.5,
        lineHeight: 1.2,
        strokeColor: pal.headerText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
      });
      curY += 22;
      for (const tw of spec.takeawaySpecs) {
        builder.addText({
          x: x + spec.padLeft,
          y: curY,
          width: Math.min(tw.blk.width, spec.innerW),
          height: tw.blk.height,
          text: tw.lines.join("\n"),
          fontSize: 15,
          lineHeight: 1.34,
          strokeColor: pal.bodyText,
          groupIds: [gid],
          link: tw.link,
          customData: { tptParentCardId: cardRect.id },
        });
        curY += tw.blk.height + 8;
      }
      if (spec.quoteSpecs.length) curY += 8;
    }

    // Clickable Quote Sub-Cards
    if (spec.quoteSpecs.length) {
      if (spec.takeawaySpecs.length) {
        builder.addText({
          x: x + spec.padLeft,
          y: curY,
          width: Math.min(measureLineWidth("ANCHORED PASSAGES", 11.5), spec.innerW),
          height: 16,
          text: "ANCHORED PASSAGES",
          fontSize: 11.5,
          lineHeight: 1.2,
          strokeColor: pal.headerText,
          groupIds: [gid],
          customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
        });
        curY += 22;
      }
      for (const q of spec.quoteSpecs) {
        const qGid = builder.ids.id("q");
        const qRect = builder.addRect({
          x: x + spec.padLeft,
          y: curY,
          width: spec.innerW,
          height: q.boxH,
          strokeColor: pal.quoteBorder,
          backgroundColor: pal.quoteBg,
          strokeWidth: 1,
          groupIds: [gid, qGid],
          link: q.link,
          customData: { tptParentCardId: cardRect.id, tptSubCard: "quote" },
        });
        builder.addText({
          x: qRect.x + spec.qPadX,
          y: qRect.y + spec.qPadY,
          width: Math.min(q.qBlk.width, spec.innerW - spec.qPadX * 2),
          height: q.qBlk.height,
          text: q.qLines.join("\n"),
          fontSize: 14,
          lineHeight: 1.34,
          strokeColor: pal.bodyText,
          groupIds: [gid, qGid],
          link: q.link,
          customData: { tptParentCardId: cardRect.id, tptQuoteRectId: qRect.id },
        });
        if (q.rBlk) {
          builder.addText({
            x: qRect.x + spec.qPadX,
            y: qRect.y + spec.qPadY + q.qBlk.height + 6,
            width: Math.min(q.rBlk.width, spec.innerW - spec.qPadX * 2),
            height: q.rBlk.height,
            text: q.rLines.join("\n"),
            fontSize: 12.5,
            lineHeight: 1.3,
            strokeColor: pal.mutedText,
            groupIds: [gid, qGid],
            link: q.link,
            customData: { tptParentCardId: cardRect.id, tptQuoteRectId: qRect.id },
          });
        }
        curY += q.boxH + 10;
      }
    }

    if (spec.moreBlk) {
      builder.addText({
        x: x + spec.padLeft,
        y: curY,
        width: Math.min(spec.moreBlk.width, spec.innerW),
        height: spec.moreBlk.height,
        text: spec.moreLines.join("\n"),
        fontSize: 13,
        lineHeight: 1.25,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id },
      });
    }

    return { rect: cardRect, height: spec.height, pal };
  }

  function resolveObjectivePalette(projectConnections, themeObj) {
    const customHex = validHex(projectConnections && projectConnections.color, "");
    if (!customHex) return themeObj.objective;
    const sp = computeSlotPalette(customHex, themeObj.theme);
    return {
      border: sp.border,
      cardBg: sp.cardBg,
      headerBg: sp.headerBg,
      headerText: sp.headerText,
      bodyText: sp.bodyText,
      quoteBg: sp.quoteBg,
      quoteBorder: sp.quoteBorder,
      pillBg: sp.pillBg,
      pillText: sp.pillText,
      rawHex: customHex,
    };
  }

  function getProjectConnectionsList(input) {
    if (Array.isArray(input && input.projectConnectionsList) && input.projectConnectionsList.length) {
      return input.projectConnectionsList.filter((p) => p && Array.isArray(p.items) && p.items.length);
    }
    if (input && input.projectConnections && Array.isArray(input.projectConnections.items) && input.projectConnections.items.length) {
      return [input.projectConnections];
    }
    return [];
  }

  function buildProjectConnectionsCard(builder, projectConnections, x, y, width) {
    const items = Array.isArray(projectConnections?.items)
      ? projectConnections.items.filter((it) => it && String(it.text || "").trim())
      : [];
    if (!items.length) return null;

    const pal = resolveObjectivePalette(projectConnections, builder.theme);
    const isParchment = builder.theme.theme === "parchment";
    const gid = builder.ids.id("grp");
    const padLeft = 28;
    const padRight = 24;
    const innerW = width - padLeft - padRight;
    const titleOffsetLeft = isParchment ? 26 : 0;

    const projectTitle = String(projectConnections.projectTitle || "Research Objectives").trim();
    const headerTitle = `🎯 Why It Matters — ${projectTitle}`;
    const countText = `${items.length} lens${items.length === 1 ? "" : "es"}`;
    const countPillW = measureLineWidth(countText, 13) + 22;
    const titleLines = wrapTextToWidth(headerTitle, innerW - countPillW - 16 - titleOffsetLeft, 19);
    const titleBlk = measureTextBlock(titleLines, 19, 1.22);
    const headerPadTop = 14;
    const headerH = headerPadTop + titleBlk.height + 14;

    const rowPadX = 16;
    const rowPadY = 10;
    const rowInnerW = innerW - rowPadX * 2;
    const rowSpecs = [];
    let bodyH = 16;

    for (const it of items) {
      const lensLabel = String(it.lens || "Project Lens").trim().toUpperCase();
      const linksArr = Array.isArray(it.links) ? it.links : [];
      const pageSuffix = linksArr.length
        ? ` (${linksArr.map((l) => (typeof l === "string" ? l : l.label || "p.")).join(", ")})`
        : "";
      const firstUrl = linksArr.length
        ? (typeof linksArr[0] === "string" ? null : linksArr[0].url || null)
        : null;
      const lines = wrapTextToWidth(`★ ${lensLabel} — ${String(it.text).trim()}${pageSuffix}`, rowInnerW, 15);
      const blk = measureTextBlock(lines, 15, 1.34);
      const boxH = blk.height + rowPadY * 2;
      rowSpecs.push({ lines, blk, boxH, link: firstUrl });
      bodyH += boxH + 10;
    }

    const totalH = headerH + bodyH + 12;
    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 2.5,
      groupIds: [gid],
      topCardKind: "project-connections",
    });

    // Header band
    builder.addRect({
      x: x + 8,
      y: y + 2,
      width: width - 10,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    // Left gold accent bar
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 6,
      height: totalH - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    if (isParchment) {
      // Concentric gold-leaf & vermilion illuminated objective medallion
      builder.addEllipse({
        x: x + padLeft,
        y: y + headerPadTop + 2,
        width: 18,
        height: 18,
        strokeColor: "#8c620a",
        backgroundColor: "#f2cd5c",
        strokeWidth: 1.6,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion" },
      });
      builder.addEllipse({
        x: x + padLeft + 5,
        y: y + headerPadTop + 7,
        width: 8,
        height: 8,
        strokeColor: "#8c620a",
        backgroundColor: "#9e2a2b",
        strokeWidth: 0.9,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion-core" },
      });
    }

    builder.addText({
      x: x + padLeft + titleOffsetLeft,
      y: y + headerPadTop,
      width: Math.min(titleBlk.width, innerW - countPillW - 16 - titleOffsetLeft),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: 19,
      lineHeight: 1.22,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: isParchment
        ? {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
          }
        : {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
            tptSwatchColor: pal.border,
            tptSwatchRing: pal.headerText,
          },
    });

    builder.addBoundPill({
      x: x + width - padRight - countPillW,
      y: y + headerPadTop - 2,
      width: countPillW,
      height: 26,
      text: countText,
      fontSize: 13,
      strokeColor: pal.border,
      backgroundColor: pal.pillBg,
      textColor: pal.pillText,
      strokeWidth: 1,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold" },
    });

    let curY = y + headerH + 16;
    for (const r of rowSpecs) {
      const rGid = builder.ids.id("obj");
      const rRect = builder.addRect({
        x: x + padLeft,
        y: curY,
        width: innerW,
        height: r.boxH,
        strokeColor: pal.quoteBorder,
        backgroundColor: pal.quoteBg,
        strokeWidth: 1,
        groupIds: [gid, rGid],
        link: r.link,
        customData: { tptParentCardId: cardRect.id, tptSubCard: "objective" },
      });
      builder.addText({
        x: rRect.x + rowPadX,
        y: rRect.y + rowPadY,
        width: Math.min(r.blk.width, rowInnerW),
        height: r.blk.height,
        text: r.lines.join("\n"),
        fontSize: 15,
        lineHeight: 1.34,
        strokeColor: pal.bodyText,
        groupIds: [gid, rGid],
        link: r.link,
        customData: { tptParentCardId: cardRect.id, tptQuoteRectId: rRect.id },
      });
      curY += r.boxH + 10;
    }

    return { rect: cardRect, height: totalH };
  }

  function buildTaxonomyKeyCard(builder, slots, x, y, width) {
    const list = (Array.isArray(slots) ? slots : []).filter((s) => s && s.enabled !== false && (s.name || s.label));
    if (!list.length) return null;
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 24;
    const padTop = 16;
    const padBottom = 18;
    const innerW = width - padX * 2;

    const headText = "🎨 Color Taxonomy Key";
    const headLines = wrapTextToWidth(headText, innerW, 16);
    const headBlk = measureTextBlock(headLines, 16, 1.25);

    const cols = width >= 1500 ? 3 : width >= 960 ? 2 : 1;
    const gapX = 14;
    const gapY = 10;
    const itemW = Math.floor((innerW - (cols - 1) * gapX) / cols);
    const itemPadX = 12;
    const itemPadY = 8;

    const specs = list.map((s) => {
      const hex = validHex(s.hex, "#64748B");
      const pal = computeSlotPalette(hex, T.theme);
      const cleanName = stripLeadingVisualGlyph(s.name || "Slot " + s.num) || ("Slot " + s.num);
      const titleLine = `${cleanName} (${hex})`;
      const fullTxt = s.label ? `${titleLine}\n${String(s.label).trim()}` : titleLine;
      const lines = wrapTextToWidth(fullTxt, Math.max(60, itemW - itemPadX * 2 - 20), 12.5);
      const blk = measureTextBlock(lines, 12.5, 1.28);
      return { slot: s, hex, pal, lines, blk, h: Math.max(42, blk.height + itemPadY * 2) };
    });

    const rows = [];
    for (let i = 0; i < specs.length; i += cols) {
      rows.push(specs.slice(i, i + cols));
    }
    const rowHs = rows.map((r) => Math.max(...r.map((it) => it.h)));
    const gridH = rowHs.reduce((a, b) => a + b, 0) + Math.max(0, rows.length - 1) * gapY;
    const totalH = padTop + headBlk.height + 12 + gridH + padBottom;

    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.footerBorder,
      backgroundColor: T.diagramBg,
      strokeWidth: 1.5,
      groupIds: [gid],
      topCardKind: "taxonomy-key",
    });

    builder.addText({
      x: x + padX,
      y: y + padTop,
      width: Math.min(headBlk.width, innerW),
      height: headBlk.height,
      text: headLines.join("\n"),
      fontSize: 16,
      lineHeight: 1.25,
      strokeColor: T.diagramTitle,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id, tptFontWeight: "bold", tptSwatchColor: T.heroAccent },
    });

    let curY = y + padTop + headBlk.height + 12;
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      const rh = rowHs[rIdx];
      for (let cIdx = 0; cIdx < row.length; cIdx++) {
        const it = row[cIdx];
        const ix = x + padX + cIdx * (itemW + gapX);
        const pillRect = builder.addRect({
          x: ix,
          y: curY,
          width: itemW,
          height: rh,
          strokeColor: it.pal.border,
          backgroundColor: it.pal.cardBg,
          strokeWidth: 1.2,
          groupIds: [gid],
          customData: { tptParentCardId: cardRect.id, tptSubCard: "key-item" },
        });
        builder.addEllipse({
          x: pillRect.x + itemPadX,
          y: pillRect.y + itemPadY + 3,
          width: 10,
          height: 10,
          strokeColor: it.pal.border,
          backgroundColor: it.hex,
          strokeWidth: 1.2,
          groupIds: [gid],
          customData: { tptParentCardId: cardRect.id, tptRole: "swatch-dot" },
        });
        builder.addText({
          x: pillRect.x + itemPadX + 16,
          y: pillRect.y + itemPadY,
          width: Math.min(it.blk.width, Math.max(40, itemW - itemPadX * 2 - 16)),
          height: it.blk.height,
          text: it.lines.join("\n"),
          fontSize: 12.5,
          lineHeight: 1.28,
          strokeColor: it.pal.bodyText,
          groupIds: [gid],
          customData: {
            tptParentCardId: cardRect.id,
            tptFirstLineBold: true,
          },
        });
      }
      curY += rh + gapY;
    }
    return { rect: cardRect, height: totalH };
  }

  function buildObjectiveBriefCard(builder, profile, x, y, width) {
    if (!profile || typeof profile !== "object") return null;
    const goal = String(profile.objective || "").trim();
    const brief = String(profile.contextBrief || "").trim();
    const lensEntries = Array.isArray(profile.lensEntries) && profile.lensEntries.length
      ? profile.lensEntries
      : (Array.isArray(profile.lenses) ? profile.lenses.map((n) => ({ name: String(n), description: "" })) : []);
    if (!goal && !brief && !lensEntries.length) return null;

    const T = builder.theme;
    const isParchment = T.theme === "parchment";
    const hex = validHex(profile.color, "#FFD400");
    const pal = computeSlotPalette(hex, T.theme);
    const gid = builder.ids.id("grp");
    const padLeft = 28;
    const padRight = 24;
    const innerW = width - padLeft - padRight;
    const titleOffsetLeft = isParchment ? 26 : 0;

    const titleText = `📋 Research Objective Brief — ${String(profile.name || "Research Objective").trim()}`;
    const titleLines = wrapTextToWidth(titleText, innerW - titleOffsetLeft, 18);
    const titleBlk = measureTextBlock(titleLines, 18, 1.25);
    const headerH = 16 + titleBlk.height + 14;

    const sections = [];
    if (goal) {
      const gl = wrapTextToWidth(`Goal: ${goal}`, innerW, 14);
      sections.push({ lines: gl, blk: measureTextBlock(gl, 14, 1.32), fontSize: 14, color: pal.headerText, boldFirst: true });
    }
    if (brief) {
      const bl = wrapTextToWidth(brief.replace(/\r?\n+/g, " "), innerW, 13.5);
      sections.push({ lines: bl, blk: measureTextBlock(bl, 13.5, 1.34), fontSize: 13.5, color: pal.bodyText, boldFirst: false });
    }
    if (lensEntries.length) {
      const lensText = lensEntries
        .map((l) => (l.description ? `• ${l.name}: ${l.description}` : `• ${l.name}`))
        .join("\n");
      const ll = wrapTextToWidth(lensText, innerW, 13, "  ");
      sections.push({ lines: ll, blk: measureTextBlock(ll, 13, 1.32), fontSize: 13, color: pal.mutedText, boldFirst: false });
    }
    const sources = Array.isArray(profile.sources) ? profile.sources.map((s) => s && (s.title || s.path || s.key)).filter(Boolean) : [];
    if (sources.length) {
      const sl = wrapTextToWidth(`Context Sources: ${sources.join(" · ")}`, innerW, 12);
      sections.push({ lines: sl, blk: measureTextBlock(sl, 12, 1.28), fontSize: 12, color: pal.mutedText, boldFirst: false });
    }

    const bodyH = sections.reduce((sum, s, i) => sum + s.blk.height + (i > 0 ? 10 : 0), 0);
    const totalH = headerH + 14 + bodyH + 20;

    const cardRect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 2,
      groupIds: [gid],
      topCardKind: "objective-brief",
    });

    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: width - 4,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 6,
      height: totalH - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: cardRect.id },
    });

    if (isParchment) {
      builder.addEllipse({
        x: x + padLeft,
        y: y + 17,
        width: 18,
        height: 18,
        strokeColor: "#8c620a",
        backgroundColor: "#f2cd5c",
        strokeWidth: 1.6,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion" },
      });
      builder.addEllipse({
        x: x + padLeft + 5,
        y: y + 22,
        width: 8,
        height: 8,
        strokeColor: "#8c620a",
        backgroundColor: "#9e2a2b",
        strokeWidth: 0.9,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptRole: "gold-medallion-core" },
      });
    }

    builder.addText({
      x: x + padLeft + titleOffsetLeft,
      y: y + 16,
      width: Math.min(titleBlk.width, innerW - titleOffsetLeft),
      height: titleBlk.height,
      text: titleLines.join("\n"),
      fontSize: 18,
      lineHeight: 1.25,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: isParchment
        ? {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
          }
        : {
            tptParentCardId: cardRect.id,
            tptFontWeight: "bold",
            tptSwatchColor: hex,
            tptSwatchRing: pal.headerText,
          },
    });

    let curY = y + headerH + 14;
    for (const sec of sections) {
      builder.addText({
        x: x + padLeft,
        y: curY,
        width: Math.min(sec.blk.width, innerW),
        height: sec.blk.height,
        text: sec.lines.join("\n"),
        fontSize: sec.fontSize,
        lineHeight: 1.32,
        strokeColor: sec.color,
        groupIds: [gid],
        customData: { tptParentCardId: cardRect.id, tptFirstLineBold: sec.boldFirst },
      });
      curY += sec.blk.height + 10;
    }

    return { rect: cardRect, height: totalH };
  }

  function buildFooterCard(builder, input, x, y, width) {
    const T = builder.theme;
    const gid = builder.ids.id("grp");
    const padX = 28;
    const padY = 16;
    const innerW = width - padX * 2;

    const citationStr = String(input.citation || "").trim();
    const citeLines = citationStr ? wrapTextToWidth(`📚 ${citationStr}`, innerW, 14) : [];
    const citeBlk = citeLines.length ? measureTextBlock(citeLines, 14, 1.3) : null;

    const st = input.stats || {};
    const metaParts = [];
    if (st.mode === "offline") {
      metaParts.push("Offline Highlights Mode (Zero AI)");
      if (typeof st.verified === "number") metaParts.push(`${st.verified} passages`);
    } else {
      if (typeof st.verified === "number") metaParts.push(`Verified verbatim: ${st.verified}`);
      if (typeof st.skipped === "number") metaParts.push(`Dropped unverified: ${st.skipped}`);
      if (typeof st.pagesScanned === "number" && st.pagesScanned > 0) metaParts.push(`Pages scanned: ${st.pagesScanned}`);
      if (input.modelLabel) metaParts.push(`Model: ${input.modelLabel}`);
    }
    if (input.dateISO) metaParts.push(`Generated: ${input.dateISO}`);
    metaParts.push("Verify print page numbers before citing");

    const metaLines = wrapTextToWidth(metaParts.join("  ·  "), innerW, 13);
    const metaBlk = measureTextBlock(metaLines, 13, 1.3);

    const totalH = padY + (citeBlk ? citeBlk.height + 8 : 0) + metaBlk.height + padY;
    const footerLink = buildZoteroSelectLink(input) || normalizeExcalidrawLink(input.sourceNotePath) || normalizeExcalidrawLink(input.pdfPath);

    const rect = builder.addRect({
      x,
      y,
      width,
      height: totalH,
      strokeColor: T.footerBorder,
      backgroundColor: T.footerBg,
      strokeWidth: 1.5,
      groupIds: [gid],
      link: footerLink,
      topCardKind: "footer",
    });

    let curY = y + padY;
    if (citeBlk) {
      builder.addText({
        x: x + padX,
        y: curY,
        width: Math.min(citeBlk.width, innerW),
        height: citeBlk.height,
        text: citeLines.join("\n"),
        fontSize: 14,
        lineHeight: 1.3,
        strokeColor: T.footerText,
        groupIds: [gid],
        link: footerLink,
        customData: { tptParentCardId: rect.id },
      });
      curY += citeBlk.height + 8;
    }

    builder.addText({
      x: x + padX,
      y: curY,
      width: Math.min(metaBlk.width, innerW),
      height: metaBlk.height,
      text: metaLines.join("\n"),
      fontSize: 13,
      lineHeight: 1.3,
      strokeColor: T.footerMuted,
      groupIds: [gid],
      link: footerLink,
      customData: { tptParentCardId: rect.id },
    });

    return { rect, height: totalH };
  }

  // ── 3 Selectable Topologies: bento | radial | flow ────────────────────────

  function layoutBento(builder, input, groups, slotMap, opts) {
    const W = 1920;
    const G = 32;
    let curY = 0;

    const hero = buildHeroCard(builder, input, 0, curY, W);
    curY += hero.height + G;

    if (input.diagram) {
      const diag = buildDiagramCard(builder, input.diagram, slotMap, 0, curY, W);
      if (diag) curY += diag.height + G;
    }

    if (groups.length === 1) {
      const spec = measureCategoryCardSpec(groups[0], W, builder.theme.theme, opts.maxQuotesPerCard);
      renderCategoryCard(builder, spec, 0, curY);
      curY += spec.height + G;
    } else if (groups.length > 1) {
      const colW = Math.floor((W - G) / 2);
      const colX = [0, colW + G];
      const colY = [curY, curY];
      for (const grp of groups) {
        const spec = measureCategoryCardSpec(grp, colW, builder.theme.theme, opts.maxQuotesPerCard);
        const col = colY[0] <= colY[1] ? 0 : 1;
        renderCategoryCard(builder, spec, colX[col], colY[col]);
        colY[col] += spec.height + G;
      }
      curY = Math.max(colY[0], colY[1]);
    }

    for (const pc of getProjectConnectionsList(input)) {
      const obj = buildProjectConnectionsCard(builder, pc, 0, curY, W);
      if (obj) curY += obj.height + G;
    }

    if (opts.includeObjectiveBrief && Array.isArray(input.objectiveBriefs)) {
      for (const prof of input.objectiveBriefs) {
        const ob = buildObjectiveBriefCard(builder, prof, 0, curY, W);
        if (ob) curY += ob.height + G;
      }
    }

    if (opts.includeTaxonomyKey) {
      const keySlots = Array.isArray(input.taxonomyKeySlots) && input.taxonomyKeySlots.length
        ? input.taxonomyKeySlots
        : groups.map((g) => g.slot).filter(Boolean);
      const tk = buildTaxonomyKeyCard(builder, keySlots, 0, curY, W);
      if (tk) curY += tk.height + G;
    }

    const footer = buildFooterCard(builder, input, 0, curY, W);
    curY += footer.height;
    return { width: W, height: curY };
  }

  function layoutRadial(builder, input, groups, slotMap, opts) {
    const wingW = 760;
    const hubW = 740;
    const hGap = 136;
    const vGap = 28;
    const leftX = 0;
    const centerX = wingW + hGap;
    const rightX = centerX + hubW + hGap;
    const totalW = rightX + wingW;

    // Measure every category card at wingW and partition greedily into height-balanced left/right wings
    const measured = groups.map((g) => measureCategoryCardSpec(g, wingW, builder.theme.theme, opts.maxQuotesPerCard));
    const leftSpecs = [];
    const rightSpecs = [];
    let leftTotalH = 0;
    let rightTotalH = 0;
    for (const spec of measured) {
      if (leftTotalH <= rightTotalH) {
        leftSpecs.push(spec);
        leftTotalH += spec.height + (leftSpecs.length > 1 ? vGap : 0);
      } else {
        rightSpecs.push(spec);
        rightTotalH += spec.height + (rightSpecs.length > 1 ? vGap : 0);
      }
    }

    // Measure central hero (+ optional diagram) by building on a temporary height estimate?
    // Even cleaner: render hero at provisional y=0, or precompute via a scratch builder to know exact hub stack height!
    const probe = createCanvasBuilder(builder.theme.theme, 1);
    const probeHero = buildHeroCard(probe, input, 0, 0, hubW);
    const probeDiag = input.diagram ? buildDiagramCard(probe, input.diagram, slotMap, 0, probeHero.height + 32, hubW) : null;
    const centerStackH = probeHero.height + (probeDiag ? 32 + probeDiag.height : 0);

    const bandH = Math.max(leftTotalH, rightTotalH, centerStackH);
    const leftStartY = Math.floor((bandH - leftTotalH) / 2);
    const rightStartY = Math.floor((bandH - rightTotalH) / 2);
    const centerStartY = Math.floor((bandH - centerStackH) / 2);

    const hero = buildHeroCard(builder, input, centerX, centerStartY, hubW);
    if (input.diagram) {
      buildDiagramCard(builder, input.diagram, slotMap, centerX, centerStartY + hero.height + 32, hubW);
    }

    // Render left wing & connect curved arrows from central hub left edge -> left card right edge
    let ly = leftStartY;
    for (let i = 0; i < leftSpecs.length; i++) {
      const rendered = renderCategoryCard(builder, leftSpecs[i], leftX, ly);
      const frac = leftSpecs.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (leftSpecs.length - 1);
      const sx = hero.rect.x - 6;
      const sy = hero.rect.y + Math.round(hero.rect.height * frac);
      const ex = rendered.rect.x + rendered.rect.width + 6;
      const ey = rendered.rect.y + Math.min(48, Math.round(rendered.rect.height / 2));
      builder.addArrow({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        curveOffsetX: 0,
        curveOffsetY: Math.round((ey - sy) * -0.18),
        strokeColor: rendered.pal.border,
        strokeWidth: 2,
        startRect: hero.rect,
        endRect: rendered.rect,
      });
      ly += leftSpecs[i].height + vGap;
    }

    // Render right wing & connect curved arrows from central hub right edge -> right card left edge
    let ry = rightStartY;
    for (let i = 0; i < rightSpecs.length; i++) {
      const rendered = renderCategoryCard(builder, rightSpecs[i], rightX, ry);
      const frac = rightSpecs.length === 1 ? 0.5 : 0.2 + (0.6 * i) / (rightSpecs.length - 1);
      const sx = hero.rect.x + hero.rect.width + 6;
      const sy = hero.rect.y + Math.round(hero.rect.height * frac);
      const ex = rendered.rect.x - 6;
      const ey = rendered.rect.y + Math.min(48, Math.round(rendered.rect.height / 2));
      builder.addArrow({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        curveOffsetX: 0,
        curveOffsetY: Math.round((ey - sy) * -0.18),
        strokeColor: rendered.pal.border,
        strokeWidth: 2,
        startRect: hero.rect,
        endRect: rendered.rect,
      });
      ry += rightSpecs[i].height + vGap;
    }

    let curY = bandH + 40;
    for (const pc of getProjectConnectionsList(input)) {
      const obj = buildProjectConnectionsCard(builder, pc, 0, curY, totalW);
      if (obj) curY += obj.height + 32;
    }
    if (opts.includeObjectiveBrief && Array.isArray(input.objectiveBriefs)) {
      for (const prof of input.objectiveBriefs) {
        const ob = buildObjectiveBriefCard(builder, prof, 0, curY, totalW);
        if (ob) curY += ob.height + 32;
      }
    }
    if (opts.includeTaxonomyKey) {
      const keySlots = Array.isArray(input.taxonomyKeySlots) && input.taxonomyKeySlots.length
        ? input.taxonomyKeySlots
        : groups.map((g) => g.slot).filter(Boolean);
      const tk = buildTaxonomyKeyCard(builder, keySlots, 0, curY, totalW);
      if (tk) curY += tk.height + 32;
    }
    const footer = buildFooterCard(builder, input, 0, curY, totalW);
    curY += footer.height;
    return { width: totalW, height: curY };
  }

  function layoutFlow(builder, input, groups, slotMap, opts) {
    const numCols = Math.min(4, Math.max(1, groups.length));
    const laneW = numCols === 1 ? 1400 : numCols === 2 ? 780 : numCols === 3 ? 600 : 540;
    const laneGap = 76;
    const vGap = 28;
    const totalW = Math.max(1400, numCols * laneW + (numCols - 1) * laneGap);
    const G = 32;

    let curY = 0;
    const hero = buildHeroCard(builder, input, 0, curY, totalW);
    curY += hero.height + G;

    if (input.diagram) {
      const diag = buildDiagramCard(builder, input.diagram, slotMap, 0, curY, totalW);
      if (diag) curY += diag.height + G;
    }

    // Distribute category groups sequentially across horizontal progression lanes
    const lanes = Array.from({ length: numCols }, () => []);
    for (let i = 0; i < groups.length; i++) {
      const laneIdx = Math.min(numCols - 1, Math.floor((i * numCols) / Math.max(1, groups.length)));
      lanes[laneIdx].push(groups[i]);
    }

    const lanesStartX = Math.floor((totalW - (numCols * laneW + (numCols - 1) * laneGap)) / 2);
    const topLaneCards = [];
    let maxLaneBottom = curY;

    for (let c = 0; c < numCols; c++) {
      const lx = lanesStartX + c * (laneW + laneGap);
      let ly = curY;
      for (let k = 0; k < lanes[c].length; k++) {
        const spec = measureCategoryCardSpec(lanes[c][k], laneW, builder.theme.theme, opts.maxQuotesPerCard);
        const rendered = renderCategoryCard(builder, spec, lx, ly);
        if (k === 0) topLaneCards.push(rendered);
        ly += spec.height + vGap;
      }
      if (ly > maxLaneBottom) maxLaneBottom = ly;
    }

    // Directional horizontal flow arrows between consecutive lanes
    for (let c = 0; c < topLaneCards.length - 1; c++) {
      const fromC = topLaneCards[c];
      const toC = topLaneCards[c + 1];
      const ay = curY + Math.min(48, Math.floor(Math.min(fromC.rect.height, toC.rect.height) / 2));
      builder.addArrow({
        startX: fromC.rect.x + fromC.rect.width + 8,
        startY: ay,
        endX: toC.rect.x - 8,
        endY: ay,
        strokeColor: fromC.pal.border,
        strokeWidth: 2.5,
        startRect: fromC.rect,
        endRect: toC.rect,
      });
    }

    curY = groups.length ? maxLaneBottom + 4 : curY;

    for (const pc of getProjectConnectionsList(input)) {
      const obj = buildProjectConnectionsCard(builder, pc, 0, curY, totalW);
      if (obj) curY += obj.height + G;
    }

    if (opts.includeObjectiveBrief && Array.isArray(input.objectiveBriefs)) {
      for (const prof of input.objectiveBriefs) {
        const ob = buildObjectiveBriefCard(builder, prof, 0, curY, totalW);
        if (ob) curY += ob.height + G;
      }
    }

    if (opts.includeTaxonomyKey) {
      const keySlots = Array.isArray(input.taxonomyKeySlots) && input.taxonomyKeySlots.length
        ? input.taxonomyKeySlots
        : groups.map((g) => g.slot).filter(Boolean);
      const tk = buildTaxonomyKeyCard(builder, keySlots, 0, curY, totalW);
      if (tk) curY += tk.height + G;
    }

    const footer = buildFooterCard(builder, input, 0, curY, totalW);
    curY += footer.height;
    return { width: totalW, height: curY };
  }

  // ── 4th Visual Topology: Seminar / Committee Slide Deck (16:9) ────────────

  const SLIDE_W = 1280;
  const SLIDE_H = 720;

  function pickSlideGroups(groups, regex, fallbackNums, usedNums) {
    const out = [];
    const seen = new Set();
    for (const g of groups) {
      if (!g || !g.slot) continue;
      const num = String(g.slot.num || "");
      const hay = `${g.slot.name || ""} ${g.slot.label || ""} ${g.slot.id || ""}`;
      if (regex && regex.test(hay) && !seen.has(num)) {
        seen.add(num);
        out.push(g);
      }
    }
    if (!out.length && Array.isArray(fallbackNums)) {
      for (const n of fallbackNums) {
        const g = groups.find((it) => it && it.slot && String(it.slot.num) === String(n));
        if (g && !seen.has(String(g.slot.num))) {
          seen.add(String(g.slot.num));
          out.push(g);
        }
      }
    }
    if (!out.length) {
      const next = groups.find((g) => g && g.slot && !usedNums.has(String(g.slot.num)));
      if (next) out.push(next);
    }
    for (const g of out) {
      if (g && g.slot) usedNums.add(String(g.slot.num));
    }
    return out;
  }

  function mergeSlideGroupBucket(groupList, fallbackTitle, fallbackHex) {
    const list = (Array.isArray(groupList) ? groupList : []).filter(Boolean);
    if (!list.length) {
      return {
        title: fallbackTitle,
        subtitle: "",
        hex: fallbackHex || "#64748B",
        count: 0,
        takeaways: [],
        quotes: [],
        slots: [],
      };
    }
    const primary = list[0].slot || {};
    const title =
      list.length === 1
        ? stripLeadingVisualGlyph(primary.name || fallbackTitle) || fallbackTitle
        : list.map((g) => stripLeadingVisualGlyph(g.slot?.name || "")).filter(Boolean).slice(0, 2).join(" & ") || fallbackTitle;
    const subtitle =
      list.length === 1
        ? String(primary.label || "").trim()
        : list.map((g) => String(g.slot?.label || "").trim()).filter(Boolean).slice(0, 2).join(" · ");
    const takeaways = [];
    const quotes = [];
    for (const g of list) {
      const gHex = validHex(g.slot?.hex, fallbackHex || "#64748B");
      const gName = stripLeadingVisualGlyph(g.slot?.name || "");
      for (const tw of Array.isArray(g.takeaways) ? g.takeaways : []) {
        const text = typeof tw === "string" ? tw : String(tw?.text || "").trim();
        if (!text) continue;
        takeaways.push({
          text,
          links: typeof tw === "object" && Array.isArray(tw.links) ? tw.links : [],
          hex: gHex,
          slotName: gName,
        });
      }
      for (const q of Array.isArray(g.quotes) ? g.quotes : []) {
        const text = String(q?.text || "").trim();
        if (!text) continue;
        quotes.push({
          text,
          reason: String(q?.reason || "").trim(),
          pageLabel: String(q?.pageLabel || "").trim(),
          linkUrl: q?.linkUrl || "",
          hex: gHex,
          slotName: gName,
        });
      }
    }
    return {
      title,
      subtitle,
      hex: validHex(primary.hex, fallbackHex || "#64748B"),
      count: quotes.length || takeaways.length,
      takeaways,
      quotes,
      slots: list.map((g) => g.slot).filter(Boolean),
    };
  }

  function buildSlideDeckModel(safeInput, groups) {
    const used = new Set();
    const frameworkGroups = pickSlideGroups(groups, /\b(?:theor|framework|concept|context|background|model)\b/i, ["5"], used);
    const methodsGroups = pickSlideGroups(groups, /\b(?:method|methods|methodology|design|data|sample|protocol|procedure)\b/i, ["6"], used);
    const findingsGroups = pickSlideGroups(groups, /\b(?:finding|findings|result|results|empirical|evidence|outcome)\b/i, ["4"], used);
    const claimsGroups = pickSlideGroups(groups, /\b(?:directive|claim|claims|argument|core|key|thesis)\b/i, ["1"], used);
    const gapsGroups = pickSlideGroups(groups, /\b(?:gap|gaps|future|open|unexplored|further)\b/i, ["7"], used);
    const tensionsGroups = pickSlideGroups(groups, /\b(?:tension|critiq|limit|caveat|imperative|action|implication|counter)\b/i, ["2", "3"], used);

    const remaining = groups.filter((g) => g && g.slot && !used.has(String(g.slot.num)));
    const tensionsAll = tensionsGroups.length ? tensionsGroups : remaining.slice(0, 2);

    const firstFallbackThesis = (() => {
      for (const grp of [...claimsGroups, ...findingsGroups, ...groups]) {
        if (!grp) continue;
        if (grp.takeaways && grp.takeaways.length) {
          const t = grp.takeaways[0];
          const txt = typeof t === "string" ? t : String(t?.text || "").trim();
          if (txt) return txt;
        }
        if (grp.quotes && grp.quotes.length && grp.quotes[0].text) {
          return String(grp.quotes[0].text).trim();
        }
      }
      return "Structured evidence overview synthesized from verified document passages.";
    })();

    const thesisText = String(safeInput.thesis || "").trim() || firstFallbackThesis;
    const objectiveBlocks = getProjectConnectionsList(safeInput);
    const flatObjectives = [];
    for (const blk of objectiveBlocks) {
      const col = validHex(blk.color, "#0D9488");
      const pTitle = String(blk.projectTitle || "Research Objective").trim();
      for (const it of Array.isArray(blk.items) ? blk.items : []) {
        if (!it || !String(it.text || "").trim()) continue;
        flatObjectives.push({
          projectTitle: pTitle,
          color: col,
          lens: String(it.lens || "Lens").trim(),
          text: String(it.text || "").trim(),
          links: Array.isArray(it.links) ? it.links : [],
        });
      }
    }

    return {
      thesisText,
      framework: mergeSlideGroupBucket(frameworkGroups, "Theoretical Framework", "#9933FF"),
      methods: mergeSlideGroupBucket(methodsGroups, "Research Methods", "#E67E22"),
      findings: mergeSlideGroupBucket(findingsGroups, "Empirical Findings", "#5FB236"),
      claims: mergeSlideGroupBucket(claimsGroups, "Core Claims & Directives", "#FFD400"),
      gaps: mergeSlideGroupBucket(gapsGroups, "Knowledge Gaps", "#E56EEE"),
      tensions: mergeSlideGroupBucket(tensionsAll, "Tensions & Implications", "#FF6666"),
      flatObjectives,
      diagram: safeInput.diagram && Array.isArray(safeInput.diagram.nodes) && safeInput.diagram.nodes.length >= 2 ? safeInput.diagram : null,
    };
  }

  function clipLinesToBudget(lines, maxLines) {
    if (!Array.isArray(lines) || lines.length <= maxLines) return lines || [];
    const clipped = lines.slice(0, Math.max(1, maxLines));
    const last = clipped[clipped.length - 1];
    clipped[clipped.length - 1] = last.length > 3 ? last.slice(0, last.length - 1).trimEnd() + "…" : last + "…";
    return clipped;
  }

  function renderSlideShell(builder, { slideNum, totalSlides, kicker, slideTitle, accentHex, safeInput, ox = 0, oy = 0 }) {
    const T = builder.theme;
    const gid = builder.ids.id("sl");
    const accent = validHex(accentHex, T.heroAccent);

    // Slide frame
    const frame = builder.addRect({
      x: ox,
      y: oy,
      width: SLIDE_W,
      height: SLIDE_H,
      strokeColor: T.footerBorder,
      backgroundColor: T.canvasBg,
      strokeWidth: 1.5,
      roundness: null,
      groupIds: [gid],
      topCardKind: "slide",
      customData: { tptSlideIndex: slideNum },
    });

    // Top 6px accent bar (Atelier-aware)
    if (T.theme === "bauhaus") {
      const wA = Math.floor(SLIDE_W * 0.46);
      const wB = Math.floor(SLIDE_W * 0.30);
      builder.addRect({ x: ox, y: oy, width: wA, height: 6, strokeColor: "transparent", backgroundColor: "#d92b2b", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox + wA, y: oy, width: wB, height: 6, strokeColor: "transparent", backgroundColor: "#f2b705", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox + wA + wB, y: oy, width: SLIDE_W - wA - wB, height: 6, strokeColor: "transparent", backgroundColor: "#1b4db8", strokeWidth: 0, roundness: null, groupIds: [gid] });
    } else if (T.theme === "parchment") {
      builder.addRect({ x: ox, y: oy, width: SLIDE_W, height: 4, strokeColor: "transparent", backgroundColor: "#9e2a2b", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox, y: oy + 4, width: SLIDE_W, height: 2, strokeColor: "transparent", backgroundColor: "#c59b27", strokeWidth: 0, roundness: null, groupIds: [gid] });
    } else if (T.theme === "synthwave") {
      builder.addRect({ x: ox, y: oy, width: SLIDE_W, height: 3, strokeColor: "transparent", backgroundColor: "#00f0ff", strokeWidth: 0, roundness: null, groupIds: [gid] });
      builder.addRect({ x: ox, y: oy + 3, width: SLIDE_W, height: 3, strokeColor: "transparent", backgroundColor: "#ff2a85", strokeWidth: 0, roundness: null, groupIds: [gid] });
    } else {
      builder.addRect({
        x: ox,
        y: oy,
        width: SLIDE_W,
        height: 6,
        strokeColor: "transparent",
        backgroundColor: accent,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
      });
    }

    // Subtle Atelier slide-body drafting/rubric rules behind panels
    if (T.theme === "cyanotype") {
      for (let gx = 120; gx < SLIDE_W - 60; gx += 120) {
        builder.addRect({ x: ox + gx, y: oy + 94, width: 1, height: SLIDE_H - 144, strokeColor: "transparent", backgroundColor: T.gridMinor, strokeWidth: 0, roundness: null, groupIds: [gid] });
        builder.addRect({ x: ox + gx, y: oy + 86, width: 1, height: 6, strokeColor: "transparent", backgroundColor: T.ornamentPrimary, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
      for (let gy = 170; gy < SLIDE_H - 60; gy += 100) {
        builder.addRect({ x: ox + 20, y: oy + gy, width: SLIDE_W - 40, height: 1, strokeColor: "transparent", backgroundColor: T.gridMinor, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
    } else if (T.theme === "parchment") {
      builder.addRect({ x: ox + 10, y: oy + 10, width: SLIDE_W - 20, height: SLIDE_H - 20, strokeColor: "#c59b27", backgroundColor: "transparent", strokeWidth: 1, roundness: null, groupIds: [gid] });
    } else if (T.theme === "synthwave") {
      for (let gx = 160; gx < SLIDE_W - 80; gx += 160) {
        builder.addRect({ x: ox + gx, y: oy + 94, width: 1, height: SLIDE_H - 144, strokeColor: "transparent", backgroundColor: T.gridMinor, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
      for (let gy = 180; gy < SLIDE_H - 60; gy += 110) {
        builder.addRect({ x: ox + 20, y: oy + gy, width: SLIDE_W - 40, height: 1, strokeColor: "transparent", backgroundColor: T.gridMajor, strokeWidth: 0, roundness: null, groupIds: [gid] });
      }
    }

    // Header band background
    builder.addRect({
      x: ox + 1,
      y: oy + 6,
      width: SLIDE_W - 2,
      height: 86,
      strokeColor: "transparent",
      backgroundColor: T.heroBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });

    // Kicker + Slide Title
    builder.addText({
      x: ox + 44,
      y: oy + 18,
      width: 960,
      height: 18,
      text: kicker,
      fontSize: 12,
      lineHeight: 1.2,
      strokeColor: accent,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });

    builder.addText({
      x: ox + 44,
      y: oy + 40,
      width: 1020,
      height: 36,
      text: slideTitle,
      fontSize: 26,
      lineHeight: 1.2,
      strokeColor: T.heroTitle,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });

    // Slide counter pill top-right (high-contrast on both Dark and Light themes)
    builder.addBoundPill({
      x: ox + SLIDE_W - 122,
      y: oy + 32,
      width: 78,
      height: 30,
      text: `${slideNum} / ${totalSlides}`,
      fontSize: 13,
      strokeColor: accent,
      backgroundColor: T.badgeBg,
      textColor: T.badgeText,
      strokeWidth: 1.2,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });

    // Header divider line
    builder.addRect({
      x: ox + 44,
      y: oy + 92,
      width: SLIDE_W - 88,
      height: 1.5,
      strokeColor: "transparent",
      backgroundColor: T.footerBorder,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });

    // Footer band
    builder.addRect({
      x: ox + 1,
      y: oy + SLIDE_H - 48,
      width: SLIDE_W - 2,
      height: 47,
      strokeColor: "transparent",
      backgroundColor: T.footerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });
    builder.addRect({
      x: ox + 44,
      y: oy + SLIDE_H - 48,
      width: SLIDE_W - 88,
      height: 1,
      strokeColor: "transparent",
      backgroundColor: T.footerBorder,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
    });

    const shortTitle = stripLeadingVisualGlyph(safeInput.title || "Untitled Document");
    const clippedTitle = shortTitle.length > 72 ? shortTitle.slice(0, 69).trimEnd() + "…" : shortTitle;
    const leftFooter = [clippedTitle, safeInput.citekey ? `@${String(safeInput.citekey).replace(/^@/, "")}` : ""]
      .filter(Boolean)
      .join("  ·  ");
    builder.addText({
      x: ox + 44,
      y: oy + SLIDE_H - 32,
      width: 820,
      height: 18,
      text: leftFooter,
      fontSize: 12,
      lineHeight: 1.2,
      strokeColor: T.footerMuted,
      groupIds: [gid],
    });

    const st = safeInput.stats || {};
    const rightFooterParts = [];
    if (typeof st.verified === "number" && st.verified > 0) rightFooterParts.push(`${st.verified} verified passages`);
    if (safeInput.dateISO) rightFooterParts.push(safeInput.dateISO);
    rightFooterParts.push(`Slide ${slideNum} of ${totalSlides}`);
    const rightFooter = rightFooterParts.join("  ·  ");
    const rfW = Math.min(360, measureLineWidth(rightFooter, 12) + 12);
    builder.addText({
      x: ox + SLIDE_W - 44 - rfW,
      y: oy + SLIDE_H - 32,
      width: rfW,
      height: 18,
      text: rightFooter,
      fontSize: 12,
      lineHeight: 1.2,
      strokeColor: T.footerMuted,
      groupIds: [gid],
    });

    return { frame, gid };
  }

  function renderSlidePanel(builder, bucket, x, y, width, height, { maxTakeaways = 3, maxQuotes = 3 } = {}) {
    const T = builder.theme;
    const gid = builder.ids.id("pnl");
    const hex = validHex(bucket.hex, "#64748B");
    const pal = computeSlotPalette(hex, T.theme);
    const padL = 22;
    const padR = 18;
    const innerW = width - padL - padR;
    const headerH = bucket.subtitle ? 64 : 48;

    const card = builder.addRect({
      x,
      y,
      width,
      height,
      strokeColor: pal.border,
      backgroundColor: pal.cardBg,
      strokeWidth: 1.8,
      groupIds: [gid],
      customData: { tptSlidePanel: true },
    });

    // Header band & left stripe
    builder.addRect({
      x: x + 7,
      y: y + 2,
      width: width - 9,
      height: headerH - 2,
      strokeColor: "transparent",
      backgroundColor: pal.headerBg,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: card.id },
    });
    builder.addRect({
      x: x + 2,
      y: y + 2,
      width: 5,
      height: height - 4,
      strokeColor: "transparent",
      backgroundColor: pal.border,
      strokeWidth: 0,
      roundness: null,
      groupIds: [gid],
      customData: { tptParentCardId: card.id },
    });

    // True-color vector circle swatch + panel title
    builder.addEllipse({
      x: x + padL,
      y: y + 16,
      width: 12,
      height: 12,
      strokeColor: pal.border,
      backgroundColor: hex,
      strokeWidth: 1.4,
      groupIds: [gid],
      customData: { tptParentCardId: card.id, tptRole: "swatch-dot" },
    });
    const countText = String(bucket.count || 0);
    const pillW = Math.max(34, measureLineWidth(countText, 12) + 18);
    const titleStr = bucket.title.length > 46 ? bucket.title.slice(0, 43).trimEnd() + "…" : bucket.title;
    builder.addText({
      x: x + padL + 20,
      y: y + 12,
      width: Math.max(80, innerW - pillW - 28),
      height: 22,
      text: titleStr,
      fontSize: 16.5,
      lineHeight: 1.2,
      strokeColor: pal.headerText,
      groupIds: [gid],
      customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
    });
    builder.addBoundPill({
      x: x + width - padR - pillW,
      y: y + 11,
      width: pillW,
      height: 24,
      text: countText,
      fontSize: 12,
      strokeColor: pal.border,
      backgroundColor: pal.pillBg,
      textColor: pal.pillText,
      strokeWidth: 1,
      groupIds: [gid],
      customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
    });

    if (bucket.subtitle) {
      const subStr = bucket.subtitle.length > 74 ? bucket.subtitle.slice(0, 71).trimEnd() + "…" : bucket.subtitle;
      builder.addText({
        x: x + padL,
        y: y + 38,
        width: innerW,
        height: 18,
        text: subStr,
        fontSize: 12,
        lineHeight: 1.2,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: card.id },
      });
    }

    let curY = y + headerH + 14;
    const bottomLimit = y + height - 14;

    // Takeaways
    const takeaways = (bucket.takeaways || []).slice(0, maxTakeaways);
    if (takeaways.length && curY + 26 < bottomLimit) {
      for (const tw of takeaways) {
        const pageBit = tw.links && tw.links.length ? ` (${tw.links.map((l) => l.label).slice(0, 2).join(", ")})` : "";
        const rawLines = wrapTextToWidth(`${tw.text}${pageBit}`, innerW, 13.5, { prefix: "• ", hangingIndent: "  " });
        const lines = clipLinesToBudget(rawLines, 3);
        const blk = measureTextBlock(lines, 13.5, 1.3);
        if (curY + blk.height > bottomLimit) break;
        builder.addText({
          x: x + padL,
          y: curY,
          width: innerW,
          height: blk.height,
          text: lines.join("\n"),
          fontSize: 13.5,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: tw.links && tw.links[0] ? tw.links[0].url : null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
        curY += blk.height + 8;
      }
      if (bucket.quotes && bucket.quotes.length) curY += 4;
    }

    // Anchored Quotes strictly within remaining height budget
    const quotes = (bucket.quotes || []).slice(0, maxQuotes);
    if (quotes.length && curY + 44 < bottomLimit) {
      for (const q of quotes) {
        const pfx = q.pageLabel ? ` — p. ${String(q.pageLabel).replace(/^p\.?\s*/i, "")}` : "";
        const maxQChars = width >= 640 ? 220 : 155;
        const trimmedQ = q.text.length > maxQChars ? q.text.slice(0, maxQChars - 1).trimEnd() + "…" : q.text;
        const qLines = clipLinesToBudget(wrapTextToWidth(`“${trimmedQ}”${pfx}`, innerW - 22, 12.5), 4);
        const qBlk = measureTextBlock(qLines, 12.5, 1.3);
        const boxH = qBlk.height + 16;
        if (curY + boxH > bottomLimit) break;

        const qRect = builder.addRect({
          x: x + padL,
          y: curY,
          width: innerW,
          height: boxH,
          strokeColor: pal.quoteBorder,
          backgroundColor: pal.quoteBg,
          strokeWidth: 1,
          link: q.linkUrl || null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptSubCard: "quote" },
        });
        builder.addText({
          x: qRect.x + 11,
          y: qRect.y + 8,
          width: innerW - 22,
          height: qBlk.height,
          text: qLines.join("\n"),
          fontSize: 12.5,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: q.linkUrl || null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptQuoteRectId: qRect.id },
        });
        curY += boxH + 10;
      }
    }

    if (!takeaways.length && !quotes.length) {
      builder.addText({
        x: x + padL,
        y: curY + 8,
        width: innerW,
        height: 22,
        text: "No passages classified into this category for this source.",
        fontSize: 13,
        lineHeight: 1.3,
        strokeColor: pal.mutedText,
        groupIds: [gid],
        customData: { tptParentCardId: card.id },
      });
    }
  }

  function renderSlideContent(builder, slideIndex, model, safeInput, groups, slotMap, ox = 0, oy = 0) {
    const T = builder.theme;
    const totalSlides = 5;
    const contentX = ox + 44;
    const contentY = oy + 112;
    const contentW = SLIDE_W - 88; // 1192

    if (slideIndex === 0) {
      // Slide 1: Title & Thesis
      const { gid } = renderSlideShell(builder, {
        slideNum: 1,
        totalSlides,
        kicker: "SEMINAR / COMMITTEE BRIEFING",
        slideTitle: "Title & Core Thesis",
        accentHex: T.heroAccent,
        safeInput,
        ox,
        oy,
      });

      const titleStr = stripLeadingVisualGlyph(safeInput.title || "Untitled Document");
      const titleLines = clipLinesToBudget(wrapTextToWidth(titleStr, contentW - 20, 30), 3);
      const titleBlk = measureTextBlock(titleLines, 30, 1.22);
      builder.addText({
        x: contentX,
        y: contentY + 4,
        width: contentW,
        height: titleBlk.height,
        text: titleLines.join("\n"),
        fontSize: 30,
        lineHeight: 1.22,
        strokeColor: T.heroTitle,
        groupIds: [gid],
        customData: { tptFontWeight: "bold" },
      });

      let curY = contentY + 4 + titleBlk.height + 10;
      const subStr = [safeInput.citation || safeInput.subtitle || "", safeInput.citekey ? `@${String(safeInput.citekey).replace(/^@/, "")}` : ""]
        .filter(Boolean)
        .join("  ·  ");
      if (subStr) {
        const subLines = clipLinesToBudget(wrapTextToWidth(subStr, contentW, 14.5), 2);
        const subBlk = measureTextBlock(subLines, 14.5, 1.3);
        builder.addText({
          x: contentX,
          y: curY,
          width: contentW,
          height: subBlk.height,
          text: subLines.join("\n"),
          fontSize: 14.5,
          lineHeight: 1.3,
          strokeColor: T.heroSubtitle,
          groupIds: [gid],
        });
        curY += subBlk.height + 18;
      } else {
        curY += 12;
      }

      // Prominent Core Thesis Card
      const thesisCardH = Math.min(200, Math.max(132, 480 - curY + oy));
      const thesisCard = builder.addRect({
        x: contentX,
        y: curY,
        width: contentW,
        height: thesisCardH,
        strokeColor: T.heroAccent,
        backgroundColor: T.thesisBg,
        strokeWidth: 2,
        groupIds: [gid],
      });
      builder.addRect({
        x: contentX + 2,
        y: curY + 2,
        width: 6,
        height: thesisCardH - 4,
        strokeColor: "transparent",
        backgroundColor: T.heroAccent,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: { tptParentCardId: thesisCard.id },
      });
      builder.addText({
        x: contentX + 26,
        y: curY + 18,
        width: 240,
        height: 18,
        text: "CORE THESIS",
        fontSize: 12,
        lineHeight: 1.2,
        strokeColor: T.heroAccent,
        groupIds: [gid],
        customData: { tptParentCardId: thesisCard.id, tptFontWeight: "bold" },
      });
      const maxThesisLines = Math.max(2, Math.floor((thesisCardH - 56) / (18 * 1.34)));
      const thesisLines = clipLinesToBudget(wrapTextToWidth(model.thesisText, contentW - 52, 18), maxThesisLines);
      const thesisBlk = measureTextBlock(thesisLines, 18, 1.34);
      builder.addText({
        x: contentX + 26,
        y: curY + 42,
        width: contentW - 52,
        height: thesisBlk.height,
        text: thesisLines.join("\n"),
        fontSize: 18,
        lineHeight: 1.34,
        strokeColor: T.thesisText,
        groupIds: [gid],
        customData: { tptParentCardId: thesisCard.id },
      });

      // Bottom Taxonomy Coverage & Metrics Strip
      const stripY = Math.max(curY + thesisCardH + 22, oy + 506);
      const stripH = oy + 654 - stripY;
      if (stripH >= 74) {
        builder.addRect({
          x: contentX,
          y: stripY,
          width: contentW,
          height: stripH,
          strokeColor: T.footerBorder,
          backgroundColor: T.footerBg,
          strokeWidth: 1.4,
          groupIds: [gid],
        });
        const st = safeInput.stats || {};
        const totalPassages = typeof st.verified === "number" ? st.verified : groups.reduce((s, g) => s + (g.quotes?.length || 0), 0);
        const metricStr = [
          `${totalPassages} Verified Passages`,
          st.pagesScanned ? `${st.pagesScanned} Pages Scanned` : "",
          `${groups.length} Active Slots`,
          model.flatObjectives.length ? `${model.flatObjectives.length} Grounded Lenses` : "",
          safeInput.readingTier && safeInput.readingTier.shortLabel ? safeInput.readingTier.shortLabel : "",
        ]
          .filter(Boolean)
          .join("   ·   ");
        builder.addText({
          x: contentX + 20,
          y: stripY + 14,
          width: contentW - 40,
          height: 20,
          text: metricStr,
          fontSize: 13.5,
          lineHeight: 1.2,
          strokeColor: T.heroTitle,
          groupIds: [gid],
          customData: { tptFontWeight: "bold" },
        });

        // True-color vector dot pills for populated slots
        let px = contentX + 20;
        let py = stripY + 44;
        const maxRight = contentX + contentW - 20;
        for (const g of groups.slice(0, 9)) {
          const hex = validHex(g.slot?.hex, "#64748B");
          const pal = computeSlotPalette(hex, T.theme);
          const lbl = `${stripLeadingVisualGlyph(g.slot?.name || "Slot " + g.slot?.num)} (${(g.quotes || []).length})`;
          const itemW = Math.min(240, Math.ceil(measureLineWidth(lbl, 12) + 34));
          if (px + itemW > maxRight) {
            px = contentX + 20;
            py += 30;
            if (py + 24 > stripY + stripH - 8) break;
          }
          builder.addRect({
            x: px,
            y: py,
            width: itemW,
            height: 24,
            strokeColor: pal.border,
            backgroundColor: pal.pillBg,
            strokeWidth: 1,
            groupIds: [gid],
          });
          builder.addEllipse({
            x: px + 8,
            y: py + 7,
            width: 10,
            height: 10,
            strokeColor: pal.border,
            backgroundColor: hex,
            strokeWidth: 1.1,
            groupIds: [gid],
            customData: { tptRole: "swatch-dot" },
          });
          builder.addText({
            x: px + 24,
            y: py + 5,
            width: itemW - 30,
            height: 16,
            text: lbl,
            fontSize: 12,
            lineHeight: 1.2,
            strokeColor: pal.pillText,
            groupIds: [gid],
          });
          px += itemW + 10;
        }
      }
      return;
    }

    if (slideIndex === 1) {
      // Slide 2: Framework & Methods (+ Conceptual Flow Mini-Strip)
      const { gid } = renderSlideShell(builder, {
        slideNum: 2,
        totalSlides,
        kicker: "SLIDE 2 · CONCEPTUAL ARCHITECTURE",
        slideTitle: "Framework & Methods",
        accentHex: model.framework.hex || "#9933FF",
        safeInput,
        ox,
        oy,
      });

      const hasDiag = Boolean(model.diagram);
      const colW = Math.floor((contentW - 28) / 2);
      const panelH = hasDiag ? 364 : 536;
      renderSlidePanel(builder, model.framework, contentX, contentY, colW, panelH, { maxTakeaways: hasDiag ? 2 : 3, maxQuotes: hasDiag ? 2 : 3 });
      renderSlidePanel(builder, model.methods, contentX + colW + 28, contentY, colW, panelH, { maxTakeaways: hasDiag ? 2 : 3, maxQuotes: hasDiag ? 2 : 3 });

      if (hasDiag) {
        const diagY = contentY + panelH + 18;
        const diagH = 154;
        const dFrame = builder.addRect({
          x: contentX,
          y: diagY,
          width: contentW,
          height: diagH,
          strokeColor: T.diagramBorder,
          backgroundColor: T.diagramBg,
          strokeWidth: 1.5,
          groupIds: [gid],
        });
        builder.addText({
          x: contentX + 20,
          y: diagY + 12,
          width: contentW - 40,
          height: 20,
          text: `CONCEPTUAL FLOW: ${stripLeadingVisualGlyph(model.diagram.title || "Synthesis")}`,
          fontSize: 12.5,
          lineHeight: 1.2,
          strokeColor: T.diagramTitle,
          groupIds: [gid],
          customData: { tptParentCardId: dFrame.id, tptFontWeight: "bold" },
        });

        const nodes = model.diagram.nodes.slice(0, 5);
        const nGap = 36;
        const availW = contentW - 40;
        const nodeW = Math.min(210, Math.floor((availW - (nodes.length - 1) * nGap) / nodes.length));
        const totalRowW = nodes.length * nodeW + (nodes.length - 1) * nGap;
        let nx = contentX + Math.floor((contentW - totalRowW) / 2);
        const ny = diagY + 46;
        const nodeH = 88;
        const rects = [];

        for (const n of nodes) {
          const sObj = typeof n.slot === "object" && n.slot ? n.slot : slotMap.get(String(n.slot || "")) || null;
          const nHex = validHex(sObj && sObj.hex, T.heroAccent);
          const nPal = computeSlotPalette(nHex, T.theme);
          const nRect = builder.addRect({
            x: nx,
            y: ny,
            width: nodeW,
            height: nodeH,
            strokeColor: nPal.border,
            backgroundColor: nPal.headerBg,
            strokeWidth: 1.6,
            groupIds: [gid],
            customData: { tptParentCardId: dFrame.id },
          });
          builder.addEllipse({
            x: nx + 10,
            y: ny + 12,
            width: 10,
            height: 10,
            strokeColor: nPal.border,
            backgroundColor: nHex,
            strokeWidth: 1.1,
            groupIds: [gid],
            customData: { tptParentCardId: dFrame.id, tptRole: "swatch-dot" },
          });
          const lblLines = clipLinesToBudget(wrapTextToWidth(stripLeadingVisualGlyph(n.label || ""), nodeW - 34, 13), 2);
          builder.addText({
            x: nx + 26,
            y: ny + 10,
            width: nodeW - 34,
            height: 36,
            text: lblLines.join("\n"),
            fontSize: 13,
            lineHeight: 1.22,
            strokeColor: nPal.headerText,
            groupIds: [gid],
            customData: { tptParentCardId: dFrame.id, tptFontWeight: "bold" },
          });
          if (n.sublabel) {
            const subL = clipLinesToBudget(wrapTextToWidth(String(n.sublabel).trim(), nodeW - 20, 11), 2);
            builder.addText({
              x: nx + 10,
              y: ny + 48,
              width: nodeW - 20,
              height: 30,
              text: subL.join("\n"),
              fontSize: 11,
              lineHeight: 1.24,
              strokeColor: nPal.mutedText,
              groupIds: [gid],
              customData: { tptParentCardId: dFrame.id },
            });
          }
          rects.push({ rect: nRect, border: nPal.border });
          nx += nodeW + nGap;
        }
        for (let i = 0; i < rects.length - 1; i++) {
          const a = rects[i].rect;
          const b = rects[i + 1].rect;
          builder.addArrow({
            startX: a.x + a.width + 4,
            startY: a.y + Math.floor(a.height / 2),
            endX: b.x - 4,
            endY: b.y + Math.floor(b.height / 2),
            strokeColor: rects[i].border || T.arrowNeutral,
            strokeWidth: 2,
            startRect: a,
            endRect: b,
            groupIds: [gid],
          });
        }
      }
      return;
    }

    if (slideIndex === 2) {
      // Slide 3: Key Findings
      renderSlideShell(builder, {
        slideNum: 3,
        totalSlides,
        kicker: "SLIDE 3 · EMPIRICAL EVIDENCE & CLAIMS",
        slideTitle: "Key Findings",
        accentHex: model.findings.hex || "#5FB236",
        safeInput,
        ox,
        oy,
      });

      const hasClaims = model.claims.count > 0 && model.claims.title !== model.findings.title;
      if (hasClaims) {
        const leftW = 708;
        const rightW = contentW - leftW - 28;
        renderSlidePanel(builder, model.findings, contentX, contentY, leftW, 536, { maxTakeaways: 3, maxQuotes: 4 });
        renderSlidePanel(builder, model.claims, contentX + leftW + 28, contentY, rightW, 536, { maxTakeaways: 3, maxQuotes: 3 });
      } else {
        renderSlidePanel(builder, model.findings, contentX, contentY, contentW, 536, { maxTakeaways: 4, maxQuotes: 5 });
      }
      return;
    }

    if (slideIndex === 3) {
      // Slide 4: Gaps & Implications
      renderSlideShell(builder, {
        slideNum: 4,
        totalSlides,
        kicker: "SLIDE 4 · CRITICAL EVALUATION",
        slideTitle: "Gaps & Implications",
        accentHex: model.gaps.hex || "#E56EEE",
        safeInput,
        ox,
        oy,
      });
      const colW = Math.floor((contentW - 28) / 2);
      renderSlidePanel(builder, model.gaps, contentX, contentY, colW, 536, { maxTakeaways: 3, maxQuotes: 3 });
      renderSlidePanel(builder, model.tensions, contentX + colW + 28, contentY, colW, 536, { maxTakeaways: 3, maxQuotes: 3 });
      return;
    }

    // Slide 5: Why It Matters
    const firstObjColor = model.flatObjectives[0]?.color || T.objective.border;
    const { gid } = renderSlideShell(builder, {
      slideNum: 5,
      totalSlides,
      kicker: "SLIDE 5 · RESEARCH SIGNIFICANCE & SYNTHESIS",
      slideTitle: "Why It Matters",
      accentHex: firstObjColor,
      safeInput,
      ox,
      oy,
    });

    const footerStripH = 74;
    const gridAvailH = 536 - footerStripH - 16; // 446

    if (model.flatObjectives.length) {
      const items = model.flatObjectives.slice(0, 6);
      const cols = items.length === 1 ? 1 : 2;
      const rowsCount = Math.ceil(items.length / cols);
      const gapX = 24;
      const gapY = 18;
      const cardW = cols === 1 ? contentW : Math.floor((contentW - gapX) / 2);
      const cardH = Math.floor((gridAvailH - (rowsCount - 1) * gapY) / rowsCount);

      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = contentX + col * (cardW + gapX);
        const cy = contentY + row * (cardH + gapY);
        const pal = computeSlotPalette(it.color, T.theme);
        const firstLink = it.links && it.links[0] ? it.links[0].url : null;
        const pageStr = it.links && it.links.length ? ` (${it.links.map((l) => l.label).slice(0, 3).join(", ")})` : "";

        const card = builder.addRect({
          x: cx,
          y: cy,
          width: cardW,
          height: cardH,
          strokeColor: pal.border,
          backgroundColor: pal.cardBg,
          strokeWidth: 1.6,
          link: firstLink,
          groupIds: [gid],
        });
        builder.addRect({
          x: cx + 2,
          y: cy + 2,
          width: 5,
          height: cardH - 4,
          strokeColor: "transparent",
          backgroundColor: pal.border,
          strokeWidth: 0,
          roundness: null,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
        builder.addEllipse({
          x: cx + 18,
          y: cy + 16,
          width: 10,
          height: 10,
          strokeColor: pal.border,
          backgroundColor: it.color,
          strokeWidth: 1.1,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptRole: "swatch-dot" },
        });
        const hdr = `${it.lens}  ·  ${it.projectTitle}`;
        const hdrClipped = hdr.length > 56 ? hdr.slice(0, 53).trimEnd() + "…" : hdr;
        builder.addText({
          x: cx + 35,
          y: cy + 12,
          width: cardW - 50,
          height: 20,
          text: hdrClipped,
          fontSize: 13.5,
          lineHeight: 1.2,
          strokeColor: pal.headerText,
          link: firstLink,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
        });

        const maxBodyLines = Math.max(2, Math.floor((cardH - 48) / (13 * 1.3)));
        const bodyLines = clipLinesToBudget(wrapTextToWidth(`${it.text}${pageStr}`, cardW - 36, 13), maxBodyLines);
        const bodyBlk = measureTextBlock(bodyLines, 13, 1.3);
        builder.addText({
          x: cx + 18,
          y: cy + 38,
          width: cardW - 36,
          height: bodyBlk.height,
          text: bodyLines.join("\n"),
          fontSize: 13,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: firstLink,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
      }
    } else {
      // Fallback: Cross-Slot Synthesis cards across top active groups
      const showGroups = groups.slice(0, 6);
      const cols = showGroups.length <= 1 ? 1 : 2;
      const rowsCount = Math.max(1, Math.ceil(showGroups.length / cols));
      const gapX = 24;
      const gapY = 18;
      const cardW = cols === 1 ? contentW : Math.floor((contentW - gapX) / 2);
      const cardH = Math.floor((gridAvailH - (rowsCount - 1) * gapY) / rowsCount);

      for (let idx = 0; idx < showGroups.length; idx++) {
        const g = showGroups[idx];
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = contentX + col * (cardW + gapX);
        const cy = contentY + row * (cardH + gapY);
        const hex = validHex(g.slot?.hex, "#64748B");
        const pal = computeSlotPalette(hex, T.theme);
        const topText =
          (g.takeaways && g.takeaways[0] && (typeof g.takeaways[0] === "string" ? g.takeaways[0] : g.takeaways[0].text)) ||
          (g.quotes && g.quotes[0] && `“${g.quotes[0].text}”`) ||
          "Verified passages captured.";
        const topLink = (g.quotes && g.quotes[0] && g.quotes[0].linkUrl) || null;

        const card = builder.addRect({
          x: cx,
          y: cy,
          width: cardW,
          height: cardH,
          strokeColor: pal.border,
          backgroundColor: pal.cardBg,
          strokeWidth: 1.5,
          link: topLink,
          groupIds: [gid],
        });
        builder.addEllipse({
          x: cx + 16,
          y: cy + 16,
          width: 10,
          height: 10,
          strokeColor: pal.border,
          backgroundColor: hex,
          strokeWidth: 1.1,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptRole: "swatch-dot" },
        });
        builder.addText({
          x: cx + 34,
          y: cy + 12,
          width: cardW - 50,
          height: 20,
          text: `${stripLeadingVisualGlyph(g.slot?.name || "Slot")} (${(g.quotes || []).length})`,
          fontSize: 13.5,
          lineHeight: 1.2,
          strokeColor: pal.headerText,
          groupIds: [gid],
          customData: { tptParentCardId: card.id, tptFontWeight: "bold" },
        });
        const maxBodyLines = Math.max(2, Math.floor((cardH - 46) / (12.5 * 1.3)));
        const lines = clipLinesToBudget(wrapTextToWidth(topText, cardW - 34, 12.5), maxBodyLines);
        const blk = measureTextBlock(lines, 12.5, 1.3);
        builder.addText({
          x: cx + 16,
          y: cy + 38,
          width: cardW - 34,
          height: blk.height,
          text: lines.join("\n"),
          fontSize: 12.5,
          lineHeight: 1.3,
          strokeColor: pal.bodyText,
          link: topLink,
          groupIds: [gid],
          customData: { tptParentCardId: card.id },
        });
      }
    }

    // Bottom Source & Provenance Strip
    const srcY = contentY + gridAvailH + 16;
    const srcLink = buildZoteroSelectLink(safeInput) || normalizeExcalidrawLink(safeInput.sourceNotePath) || normalizeExcalidrawLink(safeInput.pdfPath);
    builder.addRect({
      x: contentX,
      y: srcY,
      width: contentW,
      height: footerStripH,
      strokeColor: T.footerBorder,
      backgroundColor: T.footerBg,
      strokeWidth: 1.4,
      link: srcLink,
      groupIds: [gid],
    });
    const citeLine = safeInput.citation || safeInput.subtitle || safeInput.title || "Source Document";
    const clippedCite = citeLine.length > 120 ? citeLine.slice(0, 117).trimEnd() + "…" : citeLine;
    builder.addText({
      x: contentX + 20,
      y: srcY + 14,
      width: contentW - 40,
      height: 20,
      text: `Source: ${clippedCite}`,
      fontSize: 13,
      lineHeight: 1.25,
      strokeColor: T.footerText,
      link: srcLink,
      groupIds: [gid],
      customData: { tptFontWeight: "bold" },
    });
    const provLine = [
      safeInput.modelLabel ? `Model: ${safeInput.modelLabel}` : "Taxonomy Triage",
      safeInput.dateISO ? `Generated: ${safeInput.dateISO}` : "",
      "Verify verbatim quotations and print page numbers before citing.",
    ]
      .filter(Boolean)
      .join("  ·  ");
    builder.addText({
      x: contentX + 20,
      y: srcY + 40,
      width: contentW - 40,
      height: 18,
      text: provLine,
      fontSize: 12,
      lineHeight: 1.25,
      strokeColor: T.footerMuted,
      link: srcLink,
      groupIds: [gid],
    });
  }

  function layoutSlides(builder, input, groups, slotMap) {
    const model = buildSlideDeckModel(input, groups);
    const gap = 36;
    for (let i = 0; i < 5; i++) {
      renderSlideContent(builder, i, model, input, groups, slotMap, 0, i * (SLIDE_H + gap));
    }
    return { width: SLIDE_W, height: 5 * SLIDE_H + 4 * gap };
  }

  function formatSlideDotMd(hex) {
    const c = validHex(hex, "#64748B");
    const isWhite = c.toUpperCase() === "#FFFFFF";
    return isWhite
      ? `<span class="tnt-dot-glyph" style="color: ${c};">●</span>`
      : `<span style="color: ${c};">●</span>`;
  }

  function renderSlideDeckMarpMD(input, opts = {}) {
    const safeInput = input && typeof input === "object" ? input : {};
    const themeName = normalizeThemeName(opts.theme);
    const themeObj = getCanvasTheme(themeName);
    const groups = (Array.isArray(safeInput.groups) ? safeInput.groups : []).filter(
      (g) => g && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    const model = buildSlideDeckModel(safeInput, groups);
    const title = stripLeadingVisualGlyph(safeInput.title || "Untitled Document");
    const citekey = safeInput.citekey ? `@${String(safeInput.citekey).replace(/^@/, "")}` : "";
    const dateISO = safeInput.dateISO || new Date().toISOString().slice(0, 10);

    const fmtBucketBullets = (bucket, maxTw = 3, maxQ = 3) => {
      const out = [`### ${formatSlideDotMd(bucket.hex)} ${bucket.title}${bucket.subtitle ? ` — *${bucket.subtitle}*` : ""}`];
      const tws = (bucket.takeaways || []).slice(0, maxTw);
      for (const tw of tws) {
        const pg = tw.links && tw.links.length ? ` (${tw.links.map((l) => l.label).slice(0, 2).join(", ")})` : "";
        out.push(`- ${tw.text}${pg}`);
      }
      const qs = (bucket.quotes || []).slice(0, maxQ);
      for (const q of qs) {
        const pg = q.pageLabel ? ` — p. ${String(q.pageLabel).replace(/^p\.?\s*/i, "")}` : "";
        out.push(`> “${q.text}”${pg}`);
      }
      if (!tws.length && !qs.length) out.push("- *No passages captured for this category.*");
      return out.join("\n");
    };

    const slotPills = groups
      .map((g) => `${formatSlideDotMd(g.slot?.hex)} **${stripLeadingVisualGlyph(g.slot?.name || "Slot")}** (${(g.quotes || []).length})`)
      .join(" · ");

    const slide1 = [
      `# ${title}`,
      safeInput.citation || safeInput.subtitle ? `*${safeInput.citation || safeInput.subtitle}*` : "",
      citekey ? `**Citekey:** \`${citekey}\` · **Generated:** ${dateISO}` : `**Generated:** ${dateISO}`,
      "",
      "## Core Thesis",
      `> ${model.thesisText}`,
      "",
      slotPills ? `**Evidence Map:** ${slotPills}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const diagLines = model.diagram
      ? [
          "",
          `### Conceptual Flow — ${stripLeadingVisualGlyph(model.diagram.title || "Synthesis")}`,
          model.diagram.nodes
            .slice(0, 5)
            .map((n) => `**${stripLeadingVisualGlyph(n.label || "")}**`)
            .join(" → "),
        ].join("\n")
      : "";

    const slide2 = [
      "## Framework & Methods",
      "",
      fmtBucketBullets(model.framework, 2, 2),
      "",
      fmtBucketBullets(model.methods, 2, 2),
      diagLines,
    ]
      .filter(Boolean)
      .join("\n");

    const slide3 = [
      "## Key Findings",
      "",
      fmtBucketBullets(model.findings, 3, 3),
      model.claims.count > 0 && model.claims.title !== model.findings.title ? `\n${fmtBucketBullets(model.claims, 2, 2)}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const slide4 = [
      "## Gaps & Implications",
      "",
      fmtBucketBullets(model.gaps, 3, 2),
      "",
      fmtBucketBullets(model.tensions, 3, 2),
    ].join("\n");

    const objLines = model.flatObjectives.length
      ? model.flatObjectives.slice(0, 6).map((it) => {
          const pg = it.links && it.links.length ? ` (${it.links.map((l) => l.label).slice(0, 3).join(", ")})` : "";
          return `- ${formatSlideDotMd(it.color)} **${it.lens}** (*${it.projectTitle}*): ${it.text}${pg}`;
        })
      : groups.slice(0, 6).map((g) => {
          const lead =
            (g.takeaways && g.takeaways[0] && (typeof g.takeaways[0] === "string" ? g.takeaways[0] : g.takeaways[0].text)) ||
            (g.quotes && g.quotes[0] && `“${g.quotes[0].text}”`) ||
            "Verified passages captured.";
          return `- ${formatSlideDotMd(g.slot?.hex)} **${stripLeadingVisualGlyph(g.slot?.name || "Slot")}**: ${lead}`;
        });

    const slide5 = [
      "## Why It Matters",
      "",
      ...objLines,
      "",
      "---",
      `<sub>${safeInput.citation || title}${safeInput.modelLabel ? ` · ${safeInput.modelLabel}` : ""} · Verify print page numbers before citing.</sub>`,
    ].join("\n");

    const frontmatter = [
      "---",
      "marp: true",
      "paginate: true",
      "size: 16:9",
      "theme: default",
      themeObj.excalidrawTheme === "dark" ? "class: invert" : "",
      `tpt_theme: ${yamlQuote(themeName)}`,
      `title: ${yamlQuote(title)}`,
      citekey ? `citekey: ${yamlQuote(citekey.replace(/^@/, ""))}` : "",
      `generated: ${yamlQuote(dateISO)}`,
      "tpt_slide_deck: true",
      "---",
    ]
      .filter(Boolean)
      .join("\n");

    const markdown = `${frontmatter}\n\n${slide1}\n\n---\n\n${slide2}\n\n---\n\n${slide3}\n\n---\n\n${slide4}\n\n---\n\n${slide5}\n`;
    return {
      markdown,
      slideCount: 5,
      meta: { layout: "slides", theme: themeName, groupCount: groups.length, slideCount: 5 },
    };
  }

  // ── Full Excalidraw .excalidraw.md Assembler ──────────────────────────────

  function yamlQuote(v) {
    return `"${String(v == null ? "" : v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")}"`;
  }

  function prependAtelierBackdrop(builder, bounds, layout) {
    const T = builder.theme;
    if (!T || !T.isAtelier || layout === "slides") return;
    const W = Math.ceil(Number(bounds?.width) || 1200);
    const H = Math.ceil(Number(bounds?.height) || 900);
    const m = 28; // Outer margin frame [-28 .. W+28] x [-28 .. H+28], inside 56px SVG/PDF padding
    const splitIdx = builder.elements.length;
    const gid = builder.ids.id("atl");
    const cd = { tptRole: "atelier-ornament", tptAtelierTheme: T.theme };

    const addLineRect = (x, y, w, h, color) =>
      builder.addRect({
        x,
        y,
        width: w,
        height: h,
        strokeColor: "transparent",
        backgroundColor: color,
        strokeWidth: 0,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });

    if (T.theme === "cyanotype") {
      // Architectural blueprint drafting grid (80px minor, 240px major)
      for (let gx = 0; gx <= W; gx += 80) {
        addLineRect(gx, -m + 8, 1, H + (m - 8) * 2, gx % 240 === 0 ? T.gridMajor : T.gridMinor);
      }
      for (let gy = 0; gy <= H; gy += 80) {
        addLineRect(-m + 8, gy, W + (m - 8) * 2, 1, gy % 240 === 0 ? T.gridMajor : T.gridMinor);
      }
      // Double architectural drafting border
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: T.ornamentPrimary,
        backgroundColor: "transparent",
        strokeWidth: 2,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      builder.addRect({
        x: -m + 8,
        y: -m + 8,
        width: W + (m - 8) * 2,
        height: H + (m - 8) * 2,
        strokeColor: T.ornamentSecondary,
        backgroundColor: "transparent",
        strokeWidth: 1,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Precision architectural ruler tick marks along top, bottom, left, right margins
      for (let tx = 0; tx <= W; tx += 80) {
        const major = tx % 240 === 0;
        const tickLen = major ? 12 : 7;
        const tickW = major ? 2 : 1;
        addLineRect(tx, -m, tickW, tickLen, T.ornamentPrimary);
        addLineRect(tx, H + m - tickLen, tickW, tickLen, T.ornamentPrimary);
      }
      for (let ty = 0; ty <= H; ty += 80) {
        const major = ty % 240 === 0;
        const tickLen = major ? 12 : 7;
        const tickH = major ? 2 : 1;
        addLineRect(-m, ty, tickLen, tickH, T.ornamentPrimary);
        addLineRect(W + m - tickLen, ty, tickLen, tickH, T.ornamentPrimary);
      }
      // 4 Corner registration targets
      for (const [cx, cy] of [
        [-m, -m],
        [W + m, -m],
        [-m, H + m],
        [W + m, H + m],
      ]) {
        builder.addEllipse({
          x: cx - 7,
          y: cy - 7,
          width: 14,
          height: 14,
          strokeColor: T.ornamentPrimary,
          backgroundColor: T.canvasBg,
          strokeWidth: 1.5,
          groupIds: [gid],
          customData: cd,
        });
        addLineRect(cx - 10, cy, 20, 1, T.ornamentPrimary);
        addLineRect(cx, cy - 10, 1, 20, T.ornamentPrimary);
      }
    } else if (T.theme === "parchment") {
      // Rubricated vermilion & burnished gold double folio frame
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: T.ornamentPrimary,
        backgroundColor: "transparent",
        strokeWidth: 2.2,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      builder.addRect({
        x: -m + 8,
        y: -m + 8,
        width: W + (m - 8) * 2,
        height: H + (m - 8) * 2,
        strokeColor: T.ornamentSecondary,
        backgroundColor: "transparent",
        strokeWidth: 1.4,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Illuminated gold-leaf & vermilion corner rosette medallions
      for (const [cx, cy] of [
        [-m + 4, -m + 4],
        [W + m - 4, -m + 4],
        [-m + 4, H + m - 4],
        [W + m - 4, H + m - 4],
      ]) {
        builder.addEllipse({
          x: cx - 8,
          y: cy - 8,
          width: 16,
          height: 16,
          strokeColor: "#8c620a",
          backgroundColor: "#f2cd5c",
          strokeWidth: 1.5,
          groupIds: [gid],
          customData: cd,
        });
        builder.addEllipse({
          x: cx - 3,
          y: cy - 3,
          width: 6,
          height: 6,
          strokeColor: "#8c620a",
          backgroundColor: "#9e2a2b",
          strokeWidth: 0.8,
          groupIds: [gid],
          customData: cd,
        });
      }
    } else if (T.theme === "bauhaus") {
      // Swiss modernist structural grid lines behind cards
      for (let gx = 160; gx < W; gx += 160) {
        addLineRect(gx, -m, 1, H + m * 2, T.gridMinor);
      }
      for (let gy = 160; gy < H; gy += 160) {
        addLineRect(-m, gy, W + m * 2, 1, T.gridMinor);
      }
      // Stark 3px jet-black outer exhibition frame
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: "#111111",
        backgroundColor: "transparent",
        strokeWidth: 3,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Asymmetric primary geometric blocks in outer margin header & footer
      addLineRect(-m + 2, -m + 2, 96, 11, "#d92b2b");
      addLineRect(-m + 98, -m + 2, 68, 11, "#f2b705");
      addLineRect(-m + 166, -m + 2, 52, 11, "#1b4db8");
      builder.addEllipse({
        x: W + m - 22,
        y: -m + 5,
        width: 14,
        height: 14,
        strokeColor: "#111111",
        backgroundColor: "#d92b2b",
        strokeWidth: 1.8,
        groupIds: [gid],
        customData: cd,
      });
      addLineRect(W + m - 180, H + m - 13, 178, 11, "#1b4db8");
      addLineRect(W + m - 244, H + m - 13, 64, 11, "#f2b705");
    } else if (T.theme === "synthwave") {
      // Nocturnal horizon perspective grid behind cards
      for (let gx = 0; gx <= W; gx += 100) {
        addLineRect(gx, -m + 8, 1, H + (m - 8) * 2, gx % 300 === 0 ? T.gridMajor : T.gridMinor);
      }
      for (let gy = 0; gy <= H; gy += 100) {
        addLineRect(-m + 8, gy, W + (m - 8) * 2, 1, gy % 300 === 0 ? T.gridMajor : T.gridMinor);
      }
      // Dual neon-magenta + electric-cyan perimeter hairlines
      builder.addRect({
        x: -m,
        y: -m,
        width: W + m * 2,
        height: H + m * 2,
        strokeColor: T.ornamentSecondary,
        backgroundColor: "transparent",
        strokeWidth: 2,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      builder.addRect({
        x: -m + 8,
        y: -m + 8,
        width: W + (m - 8) * 2,
        height: H + (m - 8) * 2,
        strokeColor: T.ornamentPrimary,
        backgroundColor: "transparent",
        strokeWidth: 1.4,
        roundness: null,
        groupIds: [gid],
        customData: cd,
        locked: true,
      });
      // Electric-cyan corner laser brackets
      const bLen = 36;
      addLineRect(-m - 2, -m - 2, bLen, 4, T.ornamentPrimary);
      addLineRect(-m - 2, -m - 2, 4, bLen, T.ornamentPrimary);
      addLineRect(W + m - bLen + 2, -m - 2, bLen, 4, T.ornamentPrimary);
      addLineRect(W + m - 2, -m - 2, 4, bLen, T.ornamentPrimary);
      addLineRect(-m - 2, H + m - 2, bLen, 4, T.ornamentSecondary);
      addLineRect(-m - 2, H + m - bLen + 2, 4, bLen, T.ornamentSecondary);
      addLineRect(W + m - bLen + 2, H + m - 2, bLen, 4, T.ornamentSecondary);
      addLineRect(W + m - 2, H + m - bLen + 2, 4, bLen, T.ornamentSecondary);
    }

    const backdropEls = builder.elements.splice(splitIdx);
    if (backdropEls.length) {
      builder.elements.unshift(...backdropEls);
    }
  }

  function buildCanvasLayout(input, opts = {}) {
    const safeInput = input && typeof input === "object" ? input : {};
    const layoutRaw = String(opts.layout || "bento").toLowerCase();
    const layout = layoutRaw === "radial" || layoutRaw === "flow" || layoutRaw === "slides" ? layoutRaw : "bento";
    const themeName = normalizeThemeName(opts.theme);
    const maxQuotesPerCard = opts.maxQuotesPerCard === Infinity ? Infinity : Math.max(1, Number(opts.maxQuotesPerCard) || 12);

    const groups = (Array.isArray(safeInput.groups) ? safeInput.groups : []).filter(
      (g) => g && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    const slotMap = new Map();
    for (const g of groups) {
      if (g.slot && g.slot.num != null) slotMap.set(String(g.slot.num), g.slot);
    }

    const seedBase =
      opts.seedBase != null
        ? Number(opts.seedBase)
        : parseInt(computeContentHash(`${safeInput.title || ""}|${layout}|${themeName}`).slice(0, 8), 16);

    const builder = createCanvasBuilder(themeName, seedBase);
    const layoutOpts = {
      maxQuotesPerCard,
      includeTaxonomyKey: opts.includeTaxonomyKey != null ? Boolean(opts.includeTaxonomyKey) : Boolean(safeInput.includeTaxonomyKey),
      includeObjectiveBrief: opts.includeObjectiveBrief != null ? Boolean(opts.includeObjectiveBrief) : Boolean(safeInput.includeObjectiveBrief),
    };

    let bounds;
    if (layout === "radial") {
      bounds = layoutRadial(builder, safeInput, groups, slotMap, layoutOpts);
    } else if (layout === "flow") {
      bounds = layoutFlow(builder, safeInput, groups, slotMap, layoutOpts);
    } else if (layout === "slides") {
      bounds = layoutSlides(builder, safeInput, groups, slotMap, layoutOpts);
    } else {
      bounds = layoutBento(builder, safeInput, groups, slotMap, layoutOpts);
    }

    if (builder.theme.isAtelier && layout !== "slides") {
      prependAtelierBackdrop(builder, bounds, layout);
    }

    return { builder, bounds, layout, themeName, groups, safeInput };
  }

  function renderVisualBookFile(input, opts = {}) {
    const { builder, bounds, layout, themeName, groups, safeInput } = buildCanvasLayout(input, opts);

    const appState = {
      theme: builder.theme.excalidrawTheme || (builder.theme.theme === "light" ? "light" : "dark"),
      viewBackgroundColor: builder.theme.canvasBg,
      currentItemFontFamily: DEFAULT_FONT_FAMILY,
      gridSize: null,
    };

    const drawingJson = {
      type: "excalidraw",
      version: 2,
      source: EXCALIDRAW_SOURCE,
      elements: builder.elements,
      appState,
      files: {},
    };

    // Build ## Text Elements
    const textEntries = [];
    for (const el of builder.elements) {
      if (el.type === "text" && el.text) {
        textEntries.push(`${el.text} ^${el.id}`);
      }
    }

    // Build ## Element Links
    const linkEntries = [];
    for (const el of builder.elements) {
      if (el.link) {
        linkEntries.push(`${el.id}: ${el.link}`);
      }
    }

    // Build human-readable fallback header bar (clickable even without Excalidraw plugin)
    const fallbackLinks = [];
    if (safeInput.sourceNotePath) {
      const noteNorm = normalizeExcalidrawLink(safeInput.sourceNotePath);
      if (noteNorm) fallbackLinks.push(noteNorm);
    }
    if (safeInput.pdfPath) {
      const pdfNorm = normalizeExcalidrawLink(safeInput.pdfPath);
      if (pdfNorm) fallbackLinks.push(pdfNorm);
    }
    const zSel = buildZoteroSelectLink(safeInput);
    if (zSel) fallbackLinks.push(`[📚 Open in Zotero](${zSel})`);

    const excalidrawBodyParts = [
      "# Excalidraw Data",
      "",
      "## Text Elements",
      textEntries.join("\n\n"),
      "",
    ];
    if (linkEntries.length) {
      excalidrawBodyParts.push("## Element Links", linkEntries.join("\n\n"), "");
    }
    excalidrawBodyParts.push(
      "%%",
      "## Drawing",
      "```json",
      JSON.stringify(drawingJson, null, 2),
      "```",
      "%%"
    );

    const excalidrawBody = excalidrawBodyParts.join("\n");
    const hash = computeContentHash(excalidrawBody);

    const tags = Array.isArray(opts.tags) && opts.tags.length ? opts.tags : ["excalidraw", "visual-summary"];
    const fmLines = [
      "---",
      "excalidraw-plugin: parsed",
      "tags:",
      ...tags.map((t) => `  - ${yamlQuote(String(t).replace(/^#/, ""))}`),
      "tpt_visual_book: true",
      `tpt_layout: ${yamlQuote(layout)}`,
      `tpt_theme: ${yamlQuote(themeName)}`,
      `tpt_generated_hash: ${yamlQuote(hash)}`,
    ];
    if (safeInput.citekey) fmLines.push(`citekey: ${yamlQuote(String(safeInput.citekey).replace(/^@/, ""))}`);
    if (safeInput.zoteroParentKey) fmLines.push(`zotero_key: ${yamlQuote(String(safeInput.zoteroParentKey).toUpperCase())}`);
    if (safeInput.sourceNotePath) fmLines.push(`source_note: ${yamlQuote(safeInput.sourceNotePath)}`);
    if (safeInput.dateISO) fmLines.push(`generated: ${yamlQuote(safeInput.dateISO)}`);
    if (opts.extraFrontmatter && typeof opts.extraFrontmatter === "object") {
      for (const [k, v] of Object.entries(opts.extraFrontmatter)) {
        if (/^[A-Za-z0-9_-]+$/.test(k) && v != null && String(v).trim() !== "") {
          fmLines.push(`${k}: ${yamlQuote(v)}`);
        }
      }
    }
    fmLines.push("---");

    const noticeLine = "==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==";
    const headerParts = [fmLines.join("\n"), noticeLine];
    if (fallbackLinks.length) {
      headerParts.push("", `**Quick Links:** ${fallbackLinks.join("  ·  ")}`);
    }
    headerParts.push("", excalidrawBody, "");

    return {
      markdown: headerParts.join("\n"),
      hash,
      elements: builder.elements,
      appState,
      elementLinks: linkEntries,
      textElements: textEntries,
      bounds,
      topLevelCards: builder.topLevelCards,
      meta: { layout, theme: themeName, groupCount: groups.length },
    };
  }

  // ── Shared Vector Helpers (SVG & Pure-JS PDF 1.4) ─────────────────────────

  const EMOJI_STRIP_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0E}\u{FE0F}\u{200D}]+/gu;

  function stripLeadingVisualGlyph(str) {
    return String(str || "")
      .replace(/<span[^>]*>\s*[\u25CF\u25CB\u25AA\u25AB\u2022]?\s*<\/span>/gi, "")
      .replace(/^[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u25CF\u25CB\u25AA\u25AB\u25C8\u2022\uFE0E\uFE0F\u200D\s]+/u, "")
      .trim();
  }

  function escapeXml(s) {
    return String(s || "")
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function cleanVectorLine(line, { isFirstLine = false, hasSwatch = false } = {}) {
    let s = String(line || "");
    s = s.replace(/<span[^>]*>\s*[\u25CF\u25CB\u25AA\u25AB\u2022]?\s*<\/span>/gi, "");
    s = s.replace(/\uFF03/g, "#");
    s = s.replace(/\u275D\s*/g, ""); // ❝ (quote already starts with “)
    s = s.replace(/\u25B8\s*/g, "\u2022 "); // ▸ -> •
    s = s.replace(/\u21B3\s*/g, "\u203A "); // ↳ -> ›
    s = s.replace(/\u2605\s*/g, "\u2022 "); // ★ -> •
    s = s.replace(/\u2726\s*/g, "\u2022 "); // ✦ -> •
    s = s.replace(/\u25C8\s*/g, ""); // ◈ (rendered via vector swatch dot)
    s = s.replace(/[\u25CF\u25CB\u25AA\u25AB]\s*/g, ""); // ● ○ ▪ ▫ (rendered via vector circle dot)
    s = s.replace(EMOJI_STRIP_RE, "");
    if (isFirstLine && hasSwatch) {
      s = s.replace(/^\s+/, "");
    } else {
      // Preserve intentional hanging indent ("  ") while trimming orphaned space left by leading emoji
      s = s.replace(/^\s{1}(?=\S)/, "");
    }
    return s;
  }

  function resolveExternalUri(rawLink, opts = {}) {
    const s = String(rawLink || "").trim();
    if (!s) return null;
    if (/^(?:https?:|zotero:|obsidian:)/i.test(s)) return s;
    const wiki = /^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/.exec(s);
    if (wiki && opts.obsidianVaultName) {
      const target = wiki[1].split("#")[0].trim();
      if (target) {
        return `obsidian://open?vault=${encodeURIComponent(String(opts.obsidianVaultName))}&file=${encodeURIComponent(target)}`;
      }
    }
    return null;
  }

  function cornerRadiusForRect(el) {
    if (!el || !el.roundness) return 0;
    return Math.min(12, Math.floor(Math.min(el.width, el.height) * 0.24));
  }

  function computeArrowGeometry(el) {
    const pts = Array.isArray(el.points) && el.points.length >= 2 ? el.points : [[0, 0], [1, 0]];
    const p0 = [el.x + pts[0][0], el.y + pts[0][1]];
    const ctrl = pts.length >= 3 ? [el.x + pts[1][0], el.y + pts[1][1]] : null;
    const last = pts[pts.length - 1];
    const p2 = [el.x + last[0], el.y + last[1]];
    const ref = ctrl || p0;
    let dx = p2[0] - ref[0];
    let dy = p2[1] - ref[1];
    let len = Math.hypot(dx, dy);
    if (len < 0.001) {
      dx = p2[0] - p0[0];
      dy = p2[1] - p0[1];
      len = Math.hypot(dx, dy) || 1;
    }
    const ux = dx / len;
    const uy = dy / len;
    const headLen = 10;
    const headHalfW = 4.6;
    const lineEnd = [p2[0] - ux * (headLen * 0.68), p2[1] - uy * (headLen * 0.68)];
    const leftWing = [p2[0] - ux * headLen - uy * headHalfW, p2[1] - uy * headLen + ux * headHalfW];
    const rightWing = [p2[0] - ux * headLen + uy * headHalfW, p2[1] - uy * headLen - ux * headHalfW];
    return { p0, ctrl, p2, lineEnd, leftWing, rightWing };
  }

  function isInnerClippedBand(el) {
    return (
      el &&
      el.type === "rectangle" &&
      el.strokeWidth === 0 &&
      !el.roundness &&
      el.customData &&
      Boolean(el.customData.tptParentCardId)
    );
  }

  // ── Pure-JS Vector SVG Poster Renderer ────────────────────────────────────

  function renderVisualBoardSVG(input, opts = {}) {
    const { builder, bounds, layout, themeName, groups } = buildCanvasLayout(input, opts);
    const T = builder.theme;
    const defaultPad = T.isAtelier && layout !== "slides" ? 56 : 40;
    const pad = Math.max(16, Number(opts.padding) || defaultPad);
    const width = Math.ceil(bounds.width + pad * 2);
    const height = Math.ceil(bounds.height + pad * 2);
    const byId = new Map(builder.elements.map((e) => [e.id, e]));

    const defs = [];
    const clipIdMap = new Map();
    for (const el of builder.elements) {
      if (isInnerClippedBand(el)) {
        const pid = el.customData.tptParentCardId;
        if (!clipIdMap.has(pid)) {
          const parent = byId.get(pid);
          if (parent && parent.type === "rectangle") {
            const cid = `clip_${pid}`;
            const r = Math.max(0, cornerRadiusForRect(parent) - 1);
            defs.push(
              `<clipPath id="${cid}"><rect x="${parent.x + 1}" y="${parent.y + 1}" width="${Math.max(1, parent.width - 2)}" height="${Math.max(1, parent.height - 2)}" rx="${r}" ry="${r}"/></clipPath>`
            );
            clipIdMap.set(pid, cid);
          }
        }
      }
    }

    const fontStack = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
    const bodyParts = [];

    const wrapLink = (uri, inner) =>
      uri ? `<a href="${escapeXml(uri)}" xlink:href="${escapeXml(uri)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : inner;

    for (const el of builder.elements) {
      const uri = resolveExternalUri(el.link, opts);

      if (el.type === "rectangle") {
        const fill = el.backgroundColor && el.backgroundColor !== "transparent" ? el.backgroundColor : "none";
        const stroke =
          el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0 ? el.strokeColor : "none";
        const rx = cornerRadiusForRect(el);
        const clipAttr = isInnerClippedBand(el) && clipIdMap.has(el.customData.tptParentCardId)
          ? ` clip-path="url(#${clipIdMap.get(el.customData.tptParentCardId)})"`
          : "";
        const opAttr = el.opacity != null && el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : "";
        const rectTag = `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}"${rx > 0 ? ` rx="${rx}" ry="${rx}"` : ""} fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}"${stroke !== "none" ? ` stroke-width="${el.strokeWidth}"` : ""}${opAttr}${clipAttr}/>`;
        bodyParts.push(wrapLink(uri, rectTag));
        continue;
      }

      if (el.type === "ellipse") {
        if (el.customData && el.customData.tptExcalidrawOnly) continue;
        const fill = el.backgroundColor && el.backgroundColor !== "transparent" ? el.backgroundColor : "none";
        const stroke =
          el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0 ? el.strokeColor : "none";
        const cx = el.x + el.width / 2;
        const cy = el.y + el.height / 2;
        const rx = el.width / 2;
        const ry = el.height / 2;
        const opAttr = el.opacity != null && el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : "";
        if (Math.abs(rx - ry) < 0.25) {
          bodyParts.push(
            `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rx.toFixed(1)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}"${stroke !== "none" ? ` stroke-width="${el.strokeWidth}"` : ""}${opAttr}/>`
          );
        } else {
          bodyParts.push(
            `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}"${stroke !== "none" ? ` stroke-width="${el.strokeWidth}"` : ""}${opAttr}/>`
          );
        }
        continue;
      }

      if (el.type === "arrow") {
        const g = computeArrowGeometry(el);
        const stroke = el.strokeColor || T.arrowNeutral;
        const sw = el.strokeWidth || 2;
        const opAttr = el.opacity != null && el.opacity < 100 ? ` opacity="${(el.opacity / 100).toFixed(2)}"` : "";
        const d = g.ctrl
          ? `M ${g.p0[0].toFixed(1)} ${g.p0[1].toFixed(1)} Q ${g.ctrl[0].toFixed(1)} ${g.ctrl[1].toFixed(1)} ${g.lineEnd[0].toFixed(1)} ${g.lineEnd[1].toFixed(1)}`
          : `M ${g.p0[0].toFixed(1)} ${g.p0[1].toFixed(1)} L ${g.lineEnd[0].toFixed(1)} ${g.lineEnd[1].toFixed(1)}`;
        const ptsAttr = `${g.p2[0].toFixed(1)},${g.p2[1].toFixed(1)} ${g.leftWing[0].toFixed(1)},${g.leftWing[1].toFixed(1)} ${g.rightWing[0].toFixed(1)},${g.rightWing[1].toFixed(1)}`;
        bodyParts.push(
          `<g${opAttr}><path d="${d}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/><polygon points="${ptsAttr}" fill="${escapeXml(stroke)}"/></g>`
        );
        continue;
      }

      if (el.type === "text") {
        const cd = el.customData || {};
        const rawLines = String(el.text || "").split("\n");
        const fs = Number(el.fontSize) || 16;
        const lh = Number(el.lineHeight) || 1.32;
        const lineStep = fs * lh;
        const container = el.containerId ? byId.get(el.containerId) : null;
        const isCentered = el.textAlign === "center";
        const isBoldAll = cd.tptFontWeight === "bold";
        const isFirstBold = Boolean(cd.tptFirstLineBold);
        const swatchColor = cd.tptSwatchColor ? validHex(cd.tptSwatchColor, "") : "";
        const swatchRing = cd.tptSwatchRing ? validHex(cd.tptSwatchRing, swatchColor) : swatchColor;
        const dotR = fs >= 18 ? 6 : fs >= 14 ? 4.8 : 4;
        const dotAdvance = dotR * 2 + 7;

        const cleanLines = rawLines.map((ln, idx) =>
          cleanVectorLine(ln, { isFirstLine: idx === 0, hasSwatch: Boolean(swatchColor) })
        );

        const groupPieces = [];
        if (cd.tptEdgeLabel) {
          groupPieces.push(
            `<rect x="${el.x - 4}" y="${el.y - 2}" width="${el.width + 8}" height="${el.height + 4}" rx="4" ry="4" fill="${escapeXml(T.edgeLabelBg)}" opacity="0.94"/>`
          );
        }

        const blockH = cleanLines.length * lineStep;
        const startTopY =
          container && el.verticalAlign === "middle"
            ? container.y + (container.height - blockH) / 2
            : el.y;
        const centerX = container ? container.x + container.width / 2 : el.x + el.width / 2;

        for (let idx = 0; idx < cleanLines.length; idx++) {
          const line = cleanLines[idx];
          const baselineY = startTopY + idx * lineStep + fs * 0.86;
          const bold = isBoldAll || (isFirstBold && idx === 0);
          const weightAttr = bold ? ' font-weight="700"' : ' font-weight="400"';
          const drawDot = idx === 0 && Boolean(swatchColor);

          if (isCentered) {
            if (drawDot) {
              const estW = measureLineWidth(line, fs) * (bold ? 0.96 : 0.92);
              const totalW = dotAdvance + estW;
              const startX = centerX - totalW / 2;
              const dotCx = startX + dotR;
              const dotCy = baselineY - fs * 0.32;
              groupPieces.push(
                `<circle cx="${dotCx.toFixed(1)}" cy="${dotCy.toFixed(1)}" r="${dotR}" fill="${escapeXml(swatchColor)}" stroke="${escapeXml(swatchRing)}" stroke-width="1.2"/>`
              );
              groupPieces.push(
                `<text x="${(startX + dotAdvance).toFixed(1)}" y="${baselineY.toFixed(1)}" font-family="${fontStack}" font-size="${fs}"${weightAttr} fill="${escapeXml(el.strokeColor)}" text-anchor="start">${escapeXml(line)}</text>`
              );
            } else {
              groupPieces.push(
                `<text x="${centerX.toFixed(1)}" y="${baselineY.toFixed(1)}" font-family="${fontStack}" font-size="${fs}"${weightAttr} fill="${escapeXml(el.strokeColor)}" text-anchor="middle">${escapeXml(line)}</text>`
              );
            }
          } else {
            let textX = el.x;
            if (drawDot) {
              const dotCx = el.x + dotR + 1;
              const dotCy = baselineY - fs * 0.34;
              groupPieces.push(
                `<circle cx="${dotCx.toFixed(1)}" cy="${dotCy.toFixed(1)}" r="${dotR}" fill="${escapeXml(swatchColor)}" stroke="${escapeXml(swatchRing)}" stroke-width="1.4"/>`
              );
              textX = el.x + dotAdvance + 1;
            }
            groupPieces.push(
              `<text x="${textX.toFixed(1)}" y="${baselineY.toFixed(1)}" font-family="${fontStack}" font-size="${fs}"${weightAttr} fill="${escapeXml(el.strokeColor)}" text-anchor="start" xml:space="preserve">${escapeXml(line)}</text>`
            );
          }
        }

        const inner = groupPieces.length > 1 ? `<g>${groupPieces.join("")}</g>` : (groupPieces[0] || "");
        if (inner) bodyParts.push(wrapLink(uri, inner));
      }
    }

    const svg = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
      defs.length ? `<defs>${defs.join("")}</defs>` : "",
      `<rect x="0" y="0" width="${width}" height="${height}" fill="${escapeXml(T.canvasBg)}"/>`,
      `<g transform="translate(${pad},${pad})">`,
      bodyParts.join("\n"),
      `</g>`,
      `</svg>`,
    ]
      .filter(Boolean)
      .join("\n");

    return {
      svg,
      width,
      height,
      bounds,
      meta: { layout, theme: themeName, groupCount: groups.length },
    };
  }

  // ── Pure-JS Self-Contained PDF 1.4 Vector Generator (Zero Dependencies) ───

  // Standard Adobe Type1 Helvetica character widths (per 1000 em units, ASCII 32..126)
  const HELV_WIDTHS = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
  ];

  const WINANSI_EXTRA = {
    0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
    0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
    0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
    0x017E: 0x9E, 0x0178: 0x9F,
  };

  const SCHOLARLY_TRANSLIT = {
    "\u2192": "->",
    "\u2190": "<-",
    "\u2194": "<->",
    "\u21D2": "=>",
    "\u2265": ">=",
    "\u2264": "<=",
    "\u2260": "!=",
    "\u2248": "~",
    "\u2212": "-",
    "\u2010": "-",
    "\u2011": "-",
    "\u2012": "-",
    "\u2015": "\u2014",
    "\u00A0": " ",
    "\u2009": " ",
    "\u202F": " ",
    "\u200B": "",
    "\u00AD": "",
  };

  function toWinAnsiBytes(text) {
    const bytes = [];
    for (const ch of Array.from(String(text || ""))) {
      const repl = SCHOLARLY_TRANSLIT[ch];
      if (repl !== undefined) {
        for (const rch of Array.from(repl)) {
          const rcp = rch.codePointAt(0);
          if (rcp >= 0x20 && rcp <= 0x7E) bytes.push(rcp);
          else if (WINANSI_EXTRA[rcp] !== undefined) bytes.push(WINANSI_EXTRA[rcp]);
        }
        continue;
      }
      const cp = ch.codePointAt(0);
      if (cp >= 0x20 && cp <= 0x7E) {
        bytes.push(cp);
      } else if (cp >= 0xA0 && cp <= 0xFF) {
        bytes.push(cp);
      } else if (WINANSI_EXTRA[cp] !== undefined) {
        bytes.push(WINANSI_EXTRA[cp]);
      } else {
        // Decompose Latin Extended characters (e.g. č, ł, ō) cleanly to base ASCII
        const norm = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
        for (const nch of Array.from(norm)) {
          const ncp = nch.codePointAt(0);
          if (ncp >= 0x20 && ncp <= 0x7E) bytes.push(ncp);
          else if (ncp >= 0xA0 && ncp <= 0xFF) bytes.push(ncp);
        }
      }
    }
    return bytes;
  }

  function encodePdfLiteralFromBytes(bytes) {
    let out = "(";
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i] & 0xFF;
      if (b === 0x28) out += "\\(";
      else if (b === 0x29) out += "\\)";
      else if (b === 0x5C) out += "\\\\";
      else if (b >= 0x20 && b <= 0x7E) out += String.fromCharCode(b);
      else out += "\\" + b.toString(8).padStart(3, "0");
    }
    return out + ")";
  }

  function encodePdfInfoUtf16Hex(text) {
    const s = String(text || "");
    let hex = "FEFF";
    for (let i = 0; i < s.length; i++) {
      hex += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0");
    }
    return `<${hex}>`;
  }

  function encodePdfUriLiteral(uri) {
    let encoded;
    try {
      encoded = encodeURI(String(uri || "").trim());
    } catch (_) {
      encoded = String(uri || "").trim();
    }
    let out = "(";
    for (let i = 0; i < encoded.length; i++) {
      const c = encoded.charCodeAt(i);
      if (c === 0x28) out += "\\(";
      else if (c === 0x29) out += "\\)";
      else if (c === 0x5C) out += "\\\\";
      else if (c >= 0x20 && c <= 0x7E) out += encoded[i];
      else out += "%" + (c & 0xFF).toString(16).toUpperCase().padStart(2, "0");
    }
    return out + ")";
  }

  function measurePdfHelveticaWidth(bytes, fontSizePt, isBold) {
    let units = 0;
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (b >= 32 && b <= 126) units += HELV_WIDTHS[b - 32];
      else if (b === 0x85 || b === 0x97) units += 1000;
      else if (b === 0x91 || b === 0x92) units += 222;
      else if (b === 0x93 || b === 0x94 || b === 0x9B || b === 0x8B) units += 333;
      else if (b === 0x95) units += 350;
      else if (b === 0xB7) units += 278;
      else units += 556;
    }
    return (units / 1000) * fontSizePt * (isBold ? 1.055 : 1.0);
  }

  function pdfNum(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return Object.is(v, -0) ? "0" : String(v);
  }

  function pdfRgb(hex) {
    const [r, g, b] = hexToRgb(hex);
    return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
  }

  function pdfRoundedRectPath(x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    if (rad <= 0.1) {
      return `${pdfNum(x)} ${pdfNum(y)} ${pdfNum(w)} ${pdfNum(h)} re`;
    }
    const k = rad * 0.55228475;
    const x0 = x;
    const y0 = y;
    const x1 = x + w;
    const y1 = y + h;
    return [
      `${pdfNum(x0 + rad)} ${pdfNum(y0)} m`,
      `${pdfNum(x1 - rad)} ${pdfNum(y0)} l`,
      `${pdfNum(x1 - rad + k)} ${pdfNum(y0)} ${pdfNum(x1)} ${pdfNum(y0 + rad - k)} ${pdfNum(x1)} ${pdfNum(y0 + rad)} c`,
      `${pdfNum(x1)} ${pdfNum(y1 - rad)} l`,
      `${pdfNum(x1)} ${pdfNum(y1 - rad + k)} ${pdfNum(x1 - rad + k)} ${pdfNum(y1)} ${pdfNum(x1 - rad)} ${pdfNum(y1)} c`,
      `${pdfNum(x0 + rad)} ${pdfNum(y1)} l`,
      `${pdfNum(x0 + rad - k)} ${pdfNum(y1)} ${pdfNum(x0)} ${pdfNum(y1 - rad + k)} ${pdfNum(x0)} ${pdfNum(y1 - rad)} c`,
      `${pdfNum(x0)} ${pdfNum(y0 + rad)} l`,
      `${pdfNum(x0)} ${pdfNum(y0 + rad - k)} ${pdfNum(x0 + rad - k)} ${pdfNum(y0)} ${pdfNum(x0 + rad)} ${pdfNum(y0)} c`,
      "h",
    ].join(" ");
  }

  function pdfCirclePath(cx, cy, r) {
    const k = r * 0.55228475;
    return [
      `${pdfNum(cx + r)} ${pdfNum(cy)} m`,
      `${pdfNum(cx + r)} ${pdfNum(cy + k)} ${pdfNum(cx + k)} ${pdfNum(cy + r)} ${pdfNum(cx)} ${pdfNum(cy + r)} c`,
      `${pdfNum(cx - k)} ${pdfNum(cy + r)} ${pdfNum(cx - r)} ${pdfNum(cy + k)} ${pdfNum(cx - r)} ${pdfNum(cy)} c`,
      `${pdfNum(cx - r)} ${pdfNum(cy - k)} ${pdfNum(cx - k)} ${pdfNum(cy - r)} ${pdfNum(cx)} ${pdfNum(cy - r)} c`,
      `${pdfNum(cx + k)} ${pdfNum(cy - r)} ${pdfNum(cx + r)} ${pdfNum(cy - k)} ${pdfNum(cx + r)} ${pdfNum(cy)} c`,
      "h",
    ].join(" ");
  }

  function renderBuilderToPdfPage(builder, { pageW, pageH, scale, pad = 0, opts = {} }) {
    const T = builder.theme;
    const px = (cx) => (cx + pad) * scale;
    const py = (cy) => pageH - (cy + pad) * scale;
    const ps = (len) => len * scale;

    const byId = new Map(builder.elements.map((e) => [e.id, e]));
    const ops = [];

    // Background fill covering entire page
    ops.push(`${pdfRgb(T.canvasBg)} rg 0 0 ${pdfNum(pageW)} ${pdfNum(pageH)} re f`);

    // Collect clickable link annotations (deduplicated against overlapping identical URIs)
    const linkAnnots = [];
    const registerLink = (uri, rectPdf) => {
      if (!uri) return;
      const [x1, y1, x2, y2] = rectPdf;
      if (x2 <= x1 || y2 <= y1) return;
      const dup = linkAnnots.some(
        (a) =>
          a.uri === uri &&
          Math.min(a.rect[2], x2) > Math.max(a.rect[0], x1) &&
          Math.min(a.rect[3], y2) > Math.max(a.rect[1], y1)
      );
      if (!dup) linkAnnots.push({ uri, rect: [x1, y1, x2, y2] });
    };

    for (const el of builder.elements) {
      const uri = resolveExternalUri(el.link, opts);

      if (el.type === "rectangle") {
        const hasFill = Boolean(el.backgroundColor && el.backgroundColor !== "transparent");
        const hasStroke = Boolean(el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0);
        if (!hasFill && !hasStroke) continue;

        const rx = px(el.x);
        const ry = py(el.y + el.height);
        const rw = ps(el.width);
        const rh = ps(el.height);
        const rad = ps(cornerRadiusForRect(el));

        const clippedParent = isInnerClippedBand(el) ? byId.get(el.customData.tptParentCardId) : null;
        if (clippedParent && clippedParent.type === "rectangle") {
          const cx = px(clippedParent.x + 1);
          const cy = py(clippedParent.y + clippedParent.height - 1);
          const cw = ps(Math.max(1, clippedParent.width - 2));
          const ch = ps(Math.max(1, clippedParent.height - 2));
          const crad = ps(Math.max(0, cornerRadiusForRect(clippedParent) - 1));
          ops.push(`q ${pdfRoundedRectPath(cx, cy, cw, ch, crad)} W n`);
        }

        if (hasFill) ops.push(`${pdfRgb(el.backgroundColor)} rg`);
        if (hasStroke) ops.push(`${pdfRgb(el.strokeColor)} RG ${pdfNum(Math.max(0.5, ps(el.strokeWidth)))} w`);
        const paintOp = hasFill && hasStroke ? "B" : hasFill ? "f" : "S";
        ops.push(`${pdfRoundedRectPath(rx, ry, rw, rh, rad)} ${paintOp}`);

        if (clippedParent && clippedParent.type === "rectangle") {
          ops.push("Q");
        }

        if (uri) registerLink(uri, [rx, ry, rx + rw, ry + rh]);
        continue;
      }

      if (el.type === "ellipse") {
        if (el.customData && el.customData.tptExcalidrawOnly) continue;
        const hasFill = Boolean(el.backgroundColor && el.backgroundColor !== "transparent");
        const hasStroke = Boolean(el.strokeColor && el.strokeColor !== "transparent" && el.strokeWidth > 0);
        if (!hasFill && !hasStroke) continue;
        const cx = px(el.x + el.width / 2);
        const cy = py(el.y + el.height / 2);
        const r = ps(Math.min(el.width, el.height) / 2);
        if (hasFill) ops.push(`${pdfRgb(el.backgroundColor)} rg`);
        if (hasStroke) ops.push(`${pdfRgb(el.strokeColor)} RG ${pdfNum(Math.max(0.5, ps(el.strokeWidth)))} w`);
        const paintOp = hasFill && hasStroke ? "B" : hasFill ? "f" : "S";
        ops.push(`${pdfCirclePath(cx, cy, r)} ${paintOp}`);
        continue;
      }

      if (el.type === "arrow") {
        const g = computeArrowGeometry(el);
        const stroke = el.strokeColor || T.arrowNeutral;
        const sw = Math.max(0.75, ps(el.strokeWidth || 2));
        const p0x = px(g.p0[0]);
        const p0y = py(g.p0[1]);
        const e1x = px(g.lineEnd[0]);
        const e1y = py(g.lineEnd[1]);

        ops.push(`q ${pdfRgb(stroke)} RG ${pdfRgb(stroke)} rg ${pdfNum(sw)} w 1 J 1 j`);
        if (g.ctrl) {
          const qx = px(g.ctrl[0]);
          const qy = py(g.ctrl[1]);
          const c1x = p0x + (2 / 3) * (qx - p0x);
          const c1y = p0y + (2 / 3) * (qy - p0y);
          const c2x = e1x + (2 / 3) * (qx - e1x);
          const c2y = e1y + (2 / 3) * (qy - e1y);
          ops.push(`${pdfNum(p0x)} ${pdfNum(p0y)} m ${pdfNum(c1x)} ${pdfNum(c1y)} ${pdfNum(c2x)} ${pdfNum(c2y)} ${pdfNum(e1x)} ${pdfNum(e1y)} c S`);
        } else {
          ops.push(`${pdfNum(p0x)} ${pdfNum(p0y)} m ${pdfNum(e1x)} ${pdfNum(e1y)} l S`);
        }
        ops.push(
          `${pdfNum(px(g.p2[0]))} ${pdfNum(py(g.p2[1]))} m ${pdfNum(px(g.leftWing[0]))} ${pdfNum(py(g.leftWing[1]))} l ${pdfNum(px(g.rightWing[0]))} ${pdfNum(py(g.rightWing[1]))} l h f Q`
        );
        continue;
      }

      if (el.type === "text") {
        const cd = el.customData || {};
        const rawLines = String(el.text || "").split("\n");
        const fsCanvas = Number(el.fontSize) || 16;
        const fsPt = ps(fsCanvas);
        const lh = Number(el.lineHeight) || 1.32;
        const lineStepCanvas = fsCanvas * lh;
        const container = el.containerId ? byId.get(el.containerId) : null;
        const isCentered = el.textAlign === "center";
        const isBoldAll = cd.tptFontWeight === "bold";
        const isFirstBold = Boolean(cd.tptFirstLineBold);
        const swatchColor = cd.tptSwatchColor ? validHex(cd.tptSwatchColor, "") : "";
        const swatchRing = cd.tptSwatchRing ? validHex(cd.tptSwatchRing, swatchColor) : swatchColor;
        const dotRCanvas = fsCanvas >= 18 ? 6 : fsCanvas >= 14 ? 4.8 : 4;
        const dotAdvanceCanvas = dotRCanvas * 2 + 7;

        const cleanLines = rawLines.map((ln, idx) =>
          cleanVectorLine(ln, { isFirstLine: idx === 0, hasSwatch: Boolean(swatchColor) })
        );

        if (cd.tptEdgeLabel) {
          const bx = px(el.x - 4);
          const by = py(el.y + el.height + 2);
          const bw = ps(el.width + 8);
          const bh = ps(el.height + 4);
          ops.push(`${pdfRgb(T.edgeLabelBg)} rg ${pdfRoundedRectPath(bx, by, bw, bh, ps(4))} f`);
        }

        const blockHCanvas = cleanLines.length * lineStepCanvas;
        const startTopY =
          container && el.verticalAlign === "middle"
            ? container.y + (container.height - blockHCanvas) / 2
            : el.y;
        const centerXCanvas = container ? container.x + container.width / 2 : el.x + el.width / 2;
        const parentCard = cd.tptParentCardId ? byId.get(cd.tptParentCardId) : null;
        const availRightCanvas = container
          ? container.x + container.width - 8
          : parentCard
          ? parentCard.x + parentCard.width - 18
          : el.x + el.width + 20;

        for (let idx = 0; idx < cleanLines.length; idx++) {
          const lineStr = cleanLines[idx];
          const bytes = toWinAnsiBytes(lineStr);
          if (!bytes.length && !(idx === 0 && swatchColor)) continue;

          const baselineYCanvas = startTopY + idx * lineStepCanvas + fsCanvas * 0.85;
          const bold = isBoldAll || (isFirstBold && idx === 0);
          const fontTag = bold ? "/F2" : "/F1";
          const drawDot = idx === 0 && Boolean(swatchColor);
          const textWidthPt = measurePdfHelveticaWidth(bytes, fsPt, bold);
          const dotAdvPt = ps(dotAdvanceCanvas);
          const dotRPt = ps(dotRCanvas);

          let textXPt;
          let maxLineWPt;

          if (isCentered) {
            const boxMaxW = container ? ps(container.width - 16) : ps(Math.max(el.width, 40));
            if (drawDot) {
              const totalW = Math.min(boxMaxW, dotAdvPt + textWidthPt);
              const startX = px(centerXCanvas) - totalW / 2;
              const dotCx = startX + dotRPt;
              const dotCy = py(baselineYCanvas - fsCanvas * 0.32);
              ops.push(
                `${pdfRgb(swatchColor)} rg ${pdfRgb(swatchRing)} RG ${pdfNum(Math.max(0.5, ps(1.2)))} w ${pdfCirclePath(dotCx, dotCy, dotRPt)} B`
              );
              textXPt = startX + dotAdvPt;
              maxLineWPt = Math.max(20, boxMaxW - dotAdvPt);
            } else {
              const clampedW = Math.min(boxMaxW, textWidthPt);
              textXPt = px(centerXCanvas) - clampedW / 2;
              maxLineWPt = boxMaxW;
            }
          } else {
            let startCanvasX = el.x;
            if (drawDot) {
              const dotCx = px(el.x + dotRCanvas + 1);
              const dotCy = py(baselineYCanvas - fsCanvas * 0.34);
              ops.push(
                `${pdfRgb(swatchColor)} rg ${pdfRgb(swatchRing)} RG ${pdfNum(Math.max(0.5, ps(1.3)))} w ${pdfCirclePath(dotCx, dotCy, dotRPt)} B`
              );
              startCanvasX = el.x + dotAdvanceCanvas + 1;
            }
            textXPt = px(startCanvasX);
            maxLineWPt = Math.max(24, ps(availRightCanvas - startCanvasX));
          }

          if (bytes.length) {
            const tz = textWidthPt > maxLineWPt && textWidthPt > 0
              ? Math.max(76, Math.floor((maxLineWPt / textWidthPt) * 100))
              : 100;
            const tzCmd = tz < 100 ? `${tz} Tz ` : "";
            const resetTz = tz < 100 ? " 100 Tz" : "";
            ops.push(
              `BT ${fontTag} ${pdfNum(fsPt)} Tf ${pdfRgb(el.strokeColor)} rg ${tzCmd}1 0 0 1 ${pdfNum(textXPt)} ${pdfNum(py(baselineYCanvas))} Tm ${encodePdfLiteralFromBytes(bytes)} Tj${resetTz} ET`
            );
          }
        }

        if (uri) {
          registerLink(uri, [px(el.x), py(el.y + el.height), px(el.x + el.width), py(el.y)]);
        }
      }
    }

    return { contentStream: ops.join("\n") + "\n", linkAnnots, pageW, pageH };
  }

  function assembleMultiPagePdf(pageSpecs, { title = "Taxonomy Visual Book", subject = "Taxonomy Triage" } = {}) {
    const titleLiteral = encodePdfInfoUtf16Hex(cleanVectorLine(title));
    const subjectLiteral = encodePdfInfoUtf16Hex(cleanVectorLine(subject));

    // Reserve Obj 1..5: Catalog, Info, Pages (patched after building kids), Font F1, Font F2
    const objects = [
      "<< /Type /Catalog /Pages 3 0 R >>",
      `<< /Title ${titleLiteral} /Subject ${subjectLiteral} /Creator (Taxonomy Triage) /Producer (TaxonomyVisualBookCore PDF 1.4) >>`,
      "", // placeholder for Obj 3 (/Pages)
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    ];

    const pageObjIds = [];
    let totalLinks = 0;

    for (const pg of pageSpecs) {
      const streamObjId = objects.length + 1;
      objects.push(`<< /Length ${pg.contentStream.length} >>\nstream\n${pg.contentStream}endstream`);

      const pageObjId = objects.length + 1;
      pageObjIds.push(pageObjId);
      const annotStartId = pageObjId + 1;
      const annots = Array.isArray(pg.linkAnnots) ? pg.linkAnnots : [];
      totalLinks += annots.length;
      const annotRefs = annots.map((_, i) => `${annotStartId + i} 0 R`).join(" ");

      const pageDictParts = [
        "/Type /Page",
        "/Parent 3 0 R",
        `/MediaBox [0 0 ${pdfNum(pg.pageW)} ${pdfNum(pg.pageH)}]`,
        "/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >>",
        `/Contents ${streamObjId} 0 R`,
      ];
      if (annots.length) pageDictParts.push(`/Annots [${annotRefs}]`);
      objects.push(`<< ${pageDictParts.join(" ")} >>`);

      for (const a of annots) {
        const r = a.rect.map(pdfNum).join(" ");
        objects.push(
          `<< /Type /Annot /Subtype /Link /Rect [${r}] /Border [0 0 0] /A << /S /URI /URI ${encodePdfUriLiteral(a.uri)} >> >>`
        );
      }
    }

    objects[2] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>`;

    const chunks = [];
    let byteOffset = 0;
    const pushStr = (s) => {
      chunks.push(s);
      byteOffset += s.length;
    };

    pushStr("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(byteOffset);
      pushStr(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefOffset = byteOffset;
    pushStr(`xref\n0 ${objects.length + 1}\n`);
    pushStr("0000000000 65535 f \n");
    for (let i = 1; i < offsets.length; i++) {
      pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 2 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    const bytes = new Uint8Array(byteOffset);
    let pos = 0;
    for (const ch of chunks) {
      for (let i = 0; i < ch.length; i++) {
        bytes[pos++] = ch.charCodeAt(i) & 0xFF;
      }
    }

    return { bytes, pageCount: pageObjIds.length, linkCount: totalLinks };
  }

  function renderSlideDeckPDF(input, opts = {}) {
    const safeInput = input && typeof input === "object" ? input : {};
    const themeName = normalizeThemeName(opts.theme);
    const groups = (Array.isArray(safeInput.groups) ? safeInput.groups : []).filter(
      (g) => g && ((Array.isArray(g.quotes) && g.quotes.length) || (Array.isArray(g.takeaways) && g.takeaways.length))
    );
    const slotMap = new Map();
    for (const g of groups) {
      if (g.slot && g.slot.num != null) slotMap.set(String(g.slot.num), g.slot);
    }
    const model = buildSlideDeckModel(safeInput, groups);
    const scale = 0.75; // 1280x720 -> 960x540 pt exact 16:9 widescreen PDF
    const pageW = Math.round(SLIDE_W * scale * 100) / 100;
    const pageH = Math.round(SLIDE_H * scale * 100) / 100;

    const seedBase =
      opts.seedBase != null
        ? Number(opts.seedBase)
        : parseInt(computeContentHash(`${safeInput.title || ""}|slides|${themeName}`).slice(0, 8), 16);

    const pageSpecs = [];
    for (let i = 0; i < 5; i++) {
      const b = createCanvasBuilder(themeName, seedBase + i * 97);
      renderSlideContent(b, i, model, safeInput, groups, slotMap, 0, 0);
      pageSpecs.push(renderBuilderToPdfPage(b, { pageW, pageH, scale, pad: 0, opts }));
    }

    const pdf = assembleMultiPagePdf(pageSpecs, {
      title: safeInput.title || "Seminar Slide Deck",
      subject: `Seminar Slide Deck (16:9, ${themeName} theme) — Taxonomy Triage`,
    });

    return {
      bytes: pdf.bytes,
      widthPt: pageW,
      heightPt: pageH,
      pageCount: pdf.pageCount,
      bounds: { width: SLIDE_W, height: SLIDE_H },
      linkCount: pdf.linkCount,
      meta: { layout: "slides", theme: themeName, groupCount: groups.length, slideCount: pdf.pageCount },
    };
  }

  function renderVisualBookPDF(input, opts = {}) {
    if (String(opts.layout || "").toLowerCase() === "slides") {
      return renderSlideDeckPDF(input, opts);
    }
    const { builder, bounds, layout, themeName, groups, safeInput } = buildCanvasLayout(input, opts);
    const defaultPad = builder.theme.isAtelier && layout !== "slides" ? 56 : 40;
    const pad = Math.max(16, Number(opts.padding) || defaultPad);
    const canvasW = bounds.width + pad * 2;
    const canvasH = bounds.height + pad * 2;
    // Standard 96->72 DPI (0.75 pt/px) clamped strictly within PDF 1.4's 14400 pt page limit
    const scale = Math.min(0.75, 14000 / Math.max(canvasW, canvasH, 1));
    const pageW = Math.round(canvasW * scale * 100) / 100;
    const pageH = Math.round(canvasH * scale * 100) / 100;

    const pageSpec = renderBuilderToPdfPage(builder, { pageW, pageH, scale, pad, opts });
    const pdf = assembleMultiPagePdf([pageSpec], {
      title: safeInput.title || "Taxonomy Visual Book",
      subject: `${layout} layout (${themeName} theme) — Taxonomy Triage`,
    });

    return {
      bytes: pdf.bytes,
      widthPt: pageW,
      heightPt: pageH,
      pageCount: 1,
      bounds,
      linkCount: pdf.linkCount,
      meta: { layout, theme: themeName, groupCount: groups.length },
    };
  }

  // ── Plan & Offline Highlight Normalizers ──────────────────────────────────

  function buildVisualBookFromPlan({
    plan,
    taxonomy,
    title = "Document",
    subtitle = "",
    citekey = "",
    citation = "",
    sourceNotePath = "",
    pdfPath = "",
    zoteroParentKey = "",
    zoteroLibPath = "library",
    thesis = "",
    modelLabel = "",
    dateISO = "",
    linkFor = null,
    diagram = null,
    projectConnections = null,
    projectConnectionsList = null,
    includeSlots = null,
    activeProfiles = null,
    includeTaxonomyKey = false,
    includeObjectiveBrief = false,
  } = {}) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const includeSet = Array.isArray(includeSlots) ? new Set(includeSlots.map(String)) : null;
    const filteredHighlights = (plan?.highlights || []).filter((h) => !includeSet || includeSet.has(String(h.slot)));
    const byId = new Map(filteredHighlights.map((h) => [h.id, h]));

    const resolveUrl = (h) => {
      if (typeof linkFor === "function") return linkFor(h);
      return h.linkUrl || "";
    };

    const dedupeLinksByLabel = (links) => {
      const out = [];
      const seen = new Set();
      for (const ln of Array.isArray(links) ? links : []) {
        if (!ln || !ln.label) continue;
        const k = String(ln.label).trim().toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(ln);
      }
      return out;
    };

    const groups = [];
    for (const s of slots) {
      if (includeSet && !includeSet.has(String(s.num))) continue;
      const slotHl = filteredHighlights.filter((h) => String(h.slot) === String(s.num));
      if (!slotHl.length) continue;

      const slotTw = (plan?.takeaways || [])
        .filter((t) => String(t.slot) === String(s.num) && (t.highlightIds || []).some((id) => byId.has(id)))
        .map((t) => ({
          text: t.text,
          links: dedupeLinksByLabel(
            (t.highlightIds || [])
              .map((id) => byId.get(id))
              .filter(Boolean)
              .map((h) => ({ label: `p. ${h.pageLabel}`, url: resolveUrl(h) }))
          ),
        }));

      groups.push({
        slot: { num: s.num, hex: s.hex, name: s.name, label: s.label, emoji: s.emoji },
        takeaways: slotTw,
        quotes: slotHl.map((h) => ({
          text: h.text,
          reason: h.reason || "",
          pageLabel: h.pageLabel || "",
          linkUrl: resolveUrl(h),
        })),
      });
    }

    const rawSrcList =
      Array.isArray(projectConnectionsList) && projectConnectionsList.length
        ? projectConnectionsList
        : Array.isArray(plan?.projectConnectionsList) && plan.projectConnectionsList.length
        ? plan.projectConnectionsList
        : projectConnections || plan?.projectConnections
        ? [projectConnections || plan?.projectConnections]
        : [];

    const resolvedConnectionsList = [];
    for (const srcConn of rawSrcList) {
      if (!srcConn || !Array.isArray(srcConn.items) || !srcConn.items.length) continue;
      const items = srcConn.items
        .map((it) => {
          const validIds = (Array.isArray(it.highlightIds) ? it.highlightIds : []).filter((id) => byId.has(id));
          if (!validIds.length && (!Array.isArray(it.links) || !it.links.length)) return null;
          const links = dedupeLinksByLabel(
            validIds.length
              ? validIds.map((id) => {
                  const h = byId.get(id);
                  return { label: `p. ${h.pageLabel}`, url: resolveUrl(h) };
                })
              : it.links
          );
          return {
            lens: it.lens || "Project Lens",
            text: it.text,
            highlightIds: validIds,
            links,
          };
        })
        .filter(Boolean);
      if (items.length) {
        const entry = {
          profileId: srcConn.profileId || "",
          projectTitle: srcConn.projectTitle || "Research Objectives",
          items,
        };
        if (srcConn.color) entry.color = validHex(srcConn.color, "");
        resolvedConnectionsList.push(entry);
      }
    }
    const resolvedConnections = resolvedConnectionsList[0] || null;

    const taxonomyKeySlots = slots.filter((s) => s && s.enabled !== false && (!includeSet || includeSet.has(String(s.num))));
    const objectiveBriefs = Array.isArray(activeProfiles)
      ? activeProfiles.filter((p) => p && p.enabled !== false && !p.archived && (p.objective || p.contextBrief || (p.lensEntries && p.lensEntries.length) || (p.lenses && p.lenses.length)))
      : [];

    return {
      title,
      subtitle,
      citekey,
      citation,
      sourceNotePath,
      pdfPath,
      zoteroParentKey,
      zoteroLibPath,
      thesis,
      modelLabel,
      dateISO: dateISO || new Date().toISOString().slice(0, 10),
      stats: {
        verified: filteredHighlights.length,
        skipped: (plan?.skipped || []).length,
        pagesScanned: plan?.pagesScanned || 0,
        mode: "ai",
      },
      groups,
      diagram: diagram || plan?.diagram || null,
      projectConnections: resolvedConnections,
      projectConnectionsList: resolvedConnectionsList,
      taxonomyKeySlots,
      objectiveBriefs,
      includeTaxonomyKey: Boolean(includeTaxonomyKey),
      includeObjectiveBrief: Boolean(includeObjectiveBrief),
    };
  }

  // Offline / Zero-AI extractor for existing Markdown highlights, spans, ZotFlow callouts & [!tnt-N] callouts
  function parseColorHexLoose(raw) {
    const s = String(raw || "").trim();
    const hex8 = /^#([0-9a-f]{6})[0-9a-f]{2}$/i.exec(s);
    if (hex8) return "#" + hex8[1].toUpperCase();
    const hex6 = /^#?([0-9a-f]{6})$/i.exec(s);
    if (hex6) return "#" + hex6[1].toUpperCase();
    const hex3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
    if (hex3) return ("#" + hex3[1] + hex3[1] + hex3[2] + hex3[2] + hex3[3] + hex3[3]).toUpperCase();
    const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
    if (rgb) return rgbToHex(Number(rgb[1]), Number(rgb[2]), Number(rgb[3])).toUpperCase();
    return "";
  }

  function matchHexToActiveSlot(hex, markClass, slots) {
    const list = Array.isArray(slots) ? slots : [];
    if (markClass) {
      const m = /^hl-([a-z0-9-]+)$/i.exec(markClass.trim());
      if (m) {
        const key = m[1].toLowerCase();
        const byMark = list.find(
          (s) =>
            String(s.mark || "").toLowerCase() === `hl-${key}` ||
            String(s.id || "").toLowerCase() === key ||
            String(s.name || "").toLowerCase().includes(key)
        );
        if (byMark) return byMark;
      }
    }
    const norm = parseColorHexLoose(hex);
    if (!norm) return null;
    const exact = list.find((s) => validHex(s.hex, "") === norm);
    if (exact) return exact;
    const [r1, g1, b1] = hexToRgb(norm);
    let best = null;
    let bestD = Infinity;
    for (const s of list) {
      const [r2, g2, b2] = hexToRgb(s.hex);
      const d = Math.hypot(r1 - r2, g1 - g2, b1 - b2);
      if (d <= 85 && d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function stripTags(s) {
    return String(s || "")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractInlineLinkAndPage(str, fallbackLink = "") {
    const s = String(str || "");
    const md = /\[([^\]]+)\]\(((?:zotero:\/\/|obsidian:\/\/|https?:\/\/)[^)\s]+)\)/i.exec(s);
    if (md) {
      const pm = /(?:p\.?\s*|page[= ])([0-9ivxlcdm]+)/i.exec(md[1] + " " + md[2]);
      return { linkUrl: md[2], pageLabel: pm ? pm[1] : "" };
    }
    const wiki = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(s);
    if (wiki) {
      const pm = /(?:#page=|p\.?\s*)([0-9ivxlcdm]+)/i.exec(wiki[1] + " " + (wiki[2] || ""));
      return { linkUrl: `[[${wiki[1]}]]`, pageLabel: pm ? pm[1] : "" };
    }
    const bare = /((?:zotero:\/\/open-pdf\/|obsidian:\/\/zotflow\?)[^\s)\]<>"']+)/i.exec(s);
    if (bare) {
      const pm = /[?&]page=(\d+)/i.exec(bare[1]);
      return { linkUrl: bare[1], pageLabel: pm ? pm[1] : "" };
    }
    return { linkUrl: fallbackLink || "", pageLabel: "" };
  }

  function extractMarkdownHighlightsForOfflineBook(markdownText, taxonomy, { fallbackLinkUrl = "" } = {}) {
    const slots = taxonomy && Array.isArray(taxonomy.slots) ? taxonomy.slots : [];
    const slotByNum = new Map(slots.map((s) => [String(s.num), s]));
    const lines = String(markdownText || "").replace(/\r\n?/g, "\n").split("\n");
    const groupsMap = new Map();

    const ensureGroup = (slotObj) => {
      const key = String(slotObj.num || slotObj.hex || slotObj.name);
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          slot: {
            num: String(slotObj.num || "custom"),
            hex: validHex(slotObj.hex, "#64748B"),
            name: slotObj.name || "Highlighted",
            label: slotObj.label || "",
            emoji: slotObj.emoji || "●",
          },
          takeaways: [],
          quotes: [],
          _seen: new Set(),
        });
      }
      return groupsMap.get(key);
    };

    const addQuote = (slotObj, text, reason, pageLabel, linkUrl) => {
      const clean = String(text || "").trim();
      if (!clean || clean.length < 4) return;
      const grp = ensureGroup(slotObj);
      const dedup = clean.toLowerCase().slice(0, 120);
      if (grp._seen.has(dedup)) return;
      grp._seen.add(dedup);
      grp.quotes.push({
        text: clean,
        reason: String(reason || "").trim(),
        pageLabel: String(pageLabel || "").trim(),
        linkUrl: linkUrl || fallbackLinkUrl || "",
      });
    };

    const inlinePatterns = [
      { re: /<span\s+[^>]*style=["'](?:[^"']*;)?\s*background-color:\s*([^"';]+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi },
      { re: /<span\s+[^>]*style=["'](?:[^"']*;)?\s*color:\s*([^"';]+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi },
      { re: /<mark\s+[^>]*class=["']([^"']+)["'][^>]*>([\s\S]*?)<\/mark>/gi, isMark: true },
      { re: /<u\s+[^>]*style=["'](?:[^"']*;)?\s*text-decoration-color:\s*([^"';]+)[^"']*["'][^>]*>([\s\S]*?)<\/u>/gi },
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;

      // 1. Existing [!tnt-1..9] summary callouts
      const tntCallout = /^>\s*\[!tnt-([1-9])\][+-]?\s*(.*)$/i.exec(line);
      if (tntCallout) {
        const slot = slotByNum.get(tntCallout[1]);
        let j = i + 1;
        let inTakeaways = false;
        while (j < lines.length && /^>/.test(lines[j])) {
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
          if (slot && /^-\s+/.test(body)) {
            const rawItem = body.replace(/^-\s+/, "").trim();
            if (/^\*?\[Gloss[:\]]/i.test(rawItem) || /^<span\b[^>]*tnt-subcode-chip/i.test(rawItem)) {
              j++;
              continue;
            }
            const linkInfo = extractInlineLinkAndPage(rawItem, fallbackLinkUrl);
            const stripped = rawItem
              .replace(/<span\b[^>]*tnt-subcode-chip[^>]*>[\s\S]*?<\/span>/gi, "")
              .replace(/\s*\[Link:\s*[^\]]+\]\(zotero:\/\/[^)]+\)/gi, "")
              .replace(/\s*—\s*(?:\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|p\.\s*\S+)\s*$/i, "")
              .replace(/\s*\((?:\[\[[^\]]+\]\]|\[[^\]]+\]\([^)]+\)|p\.\s*\S+(?:,\s*[^)]+)?)\)\s*$/i, "")
              .replace(/^["“]+|["”]+$/g, "")
              .trim();
            if (inTakeaways) {
              const grp = ensureGroup(slot);
              if (stripped) {
                grp.takeaways.push({
                  text: stripped,
                  links: linkInfo.linkUrl ? [{ label: linkInfo.pageLabel ? `p. ${linkInfo.pageLabel}` : "Source", url: linkInfo.linkUrl }] : [],
                });
              }
            } else if (stripped && !/^\*\[AI\]/.test(stripped)) {
              const reasonParts = [];
              while (j + 1 < lines.length && /^>\s{2,}-\s+/.test(lines[j + 1])) {
                const sub = lines[j + 1].replace(/^>\s+-\s+/, "").trim();
                if (/^\*(?:\[AI\]|Note:)/i.test(sub)) {
                  reasonParts.push(sub.replace(/^\*(?:\[AI\]|Note:)?\s*/i, "").replace(/\*$/, "").trim());
                } else if (/^\*?\[Gloss[:\]]/i.test(sub)) {
                  const gClean = sub.replace(/^\*?\[Gloss(?::\s*|\])\s*/i, "").replace(/\*+$/, "").trim();
                  if (gClean) reasonParts.push(`[Gloss] ${gClean}`);
                }
                j++;
              }
              addQuote(slot, stripped, reasonParts.join(" · "), linkInfo.pageLabel, linkInfo.linkUrl);
            }
          }
          j++;
        }
        i = j - 1;
        continue;
      }

      // 2. ZotFlow literature-note callouts (> [!zotflow-highlight-#hex] ...)
      const zfCallout = /^>\s*\[!zotflow-(highlight|underline|note)-(#?[0-9a-f]{6})\]\s*(.*)$/i.exec(line);
      if (zfCallout) {
        const hex = parseColorHexLoose(zfCallout[2]);
        const linkInfo = extractInlineLinkAndPage(zfCallout[3], fallbackLinkUrl);
        const qParts = [];
        const cParts = [];
        let j = i + 1;
        while (j < lines.length && /^>/.test(lines[j])) {
          const body = lines[j].replace(/^>\s?/, "");
          if (/^<!--\s*ZF_ANNO_/.test(body.trim())) {
            j++;
            continue;
          }
          if (/^>\s*/.test(body)) {
            const q = body.replace(/^>\s?/, "").trim();
            if (q) qParts.push(q);
          } else if (body.trim()) {
            cParts.push(body.trim());
          }
          j++;
        }
        const text = stripTags(qParts.join(" ") || cParts.join(" "));
        const reason = qParts.length ? stripTags(cParts.join(" ")) : "";
        const slot = matchHexToActiveSlot(hex, "", slots) || {
          num: "custom",
          hex: hex || "#64748B",
          name: hex || "Highlight",
          label: "Manual Highlight",
          emoji: "🎨",
        };
        addQuote(slot, text, reason, linkInfo.pageLabel, linkInfo.linkUrl);
        i = j - 1;
        continue;
      }

      // 3. Inline Taxonomy Note-Taker spans, marks, and colored underlines
      if (!line.includes("<span") && !line.includes("<mark") && !line.includes("<u ")) continue;
      for (const pat of inlinePatterns) {
        pat.re.lastIndex = 0;
        let m;
        while ((m = pat.re.exec(line)) !== null) {
          const attr = m[1] || "";
          const inner = m[2] || "";
          const text = stripTags(inner);
          if (!text) continue;
          let slot = null;
          let fallbackHex = "";
          if (pat.isMark) {
            const markCls = attr.split(/\s+/).find((c) => c.startsWith("hl-")) || "";
            if (!markCls) continue;
            slot = matchHexToActiveSlot("", markCls, slots);
          } else {
            fallbackHex = parseColorHexLoose(attr);
            if (!fallbackHex) continue;
            slot = matchHexToActiveSlot(fallbackHex, "", slots);
          }
          const trailing = line.slice(m.index + m[0].length, m.index + m[0].length + 260);
          const linkInfo = extractInlineLinkAndPage(inner + " " + trailing, fallbackLinkUrl);
          addQuote(
            slot || {
              num: "custom",
              hex: fallbackHex || "#64748B",
              name: fallbackHex || "Highlight",
              label: "Manual Highlight",
              emoji: "🎨",
            },
            text,
            "",
            linkInfo.pageLabel,
            linkInfo.linkUrl
          );
        }
      }
    }

    // Preserve active taxonomy order, with custom colors at the end
    const order = slots.map((s) => String(s.num));
    return [...groupsMap.values()]
      .map(({ _seen, ...rest }) => rest)
      .sort((a, b) => {
        const ia = order.indexOf(String(a.slot.num));
        const ib = order.indexOf(String(b.slot.num));
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return String(a.slot.name).localeCompare(String(b.slot.name));
      });
  }

  return {
    VISUAL_BOOK_THEMES,
    ATELIER_THEME_IDS,
    normalizeThemeName,
    ensureContrast,
    validHex,
    hexToRgb,
    rgbToHex,
    mixHex,
    relativeLuminance,
    contrastRatio,
    getCanvasTheme,
    computeSlotPalette,
    measureLineWidth,
    wrapText,
    wrapTextToWidth,
    measureTextBlock,
    measureBoxHeight,
    computeContentHash,
    extractGeneratedHash,
    isUntouchedAutoGenerated,
    normalizeExcalidrawLink,
    renderVisualBookFile,
    renderVisualBoardSVG,
    renderVisualBookPDF,
    renderSlideDeckPDF,
    renderSlideDeckMarpMD,
    buildVisualBookFromPlan,
    extractMarkdownHighlightsForOfflineBook,
    matchHexToActiveSlot,
    parseColorHexLoose,
  };
});
