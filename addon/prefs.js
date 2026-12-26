// Default preferences for Taxonomy Triage (extensions.taxonomy-triage.*)

// ── AI Provider (Bring Your Own Key) ────────────────────────────────────────
// "gemini" | "anthropic" | "openai"
pref("extensions.taxonomy-triage.provider", "gemini");
pref("extensions.taxonomy-triage.gemini.apiKey", "");
pref("extensions.taxonomy-triage.gemini.model", "gemini-3.8-flash");

pref("extensions.taxonomy-triage.anthropic.apiKey", "");
pref("extensions.taxonomy-triage.anthropic.model", "claude-sonnet-5-5");

pref("extensions.taxonomy-triage.openai.baseURL", "http://localhost:11434/v1");
pref("extensions.taxonomy-triage.openai.apiKey", "");
pref("extensions.taxonomy-triage.openai.model", "qwen2.5:7b");
pref("extensions.taxonomy-triage.openai.jsonMode", true);

// ── Semantic Taxonomy ───────────────────────────────────────────────────────
// "auto" | "own"
pref("extensions.taxonomy-triage.palette.source", "auto");
pref("extensions.taxonomy-triage.slots.enabled", "1,2,3,4,5,6,7,8,9");

pref("extensions.taxonomy-triage.color.1.hex", "#FFD400");
pref("extensions.taxonomy-triage.color.1.name", "Yellow");
pref("extensions.taxonomy-triage.color.1.label", "Noteworthy, Emphasis, Important, Directives");
pref("extensions.taxonomy-triage.color.2.hex", "#F19837");
pref("extensions.taxonomy-triage.color.2.name", "Orange");
pref("extensions.taxonomy-triage.color.2.label", "Questions, Ethics, Conflict, Doubt, Ambiguity, Speculation");
pref("extensions.taxonomy-triage.color.3.hex", "#FF6666");
pref("extensions.taxonomy-triage.color.3.name", "Red");
pref("extensions.taxonomy-triage.color.3.label", "Reserved, Consequential Emphasis, Imperatives");
pref("extensions.taxonomy-triage.color.4.hex", "#5FB236");
pref("extensions.taxonomy-triage.color.4.name", "Green");
pref("extensions.taxonomy-triage.color.4.label", "Results, Findings, Assertions, Outcomes, Effects");
pref("extensions.taxonomy-triage.color.5.hex", "#2EA8E5");
pref("extensions.taxonomy-triage.color.5.name", "Blue");
pref("extensions.taxonomy-triage.color.5.label", "Framework, Theories, Concepts, Variables, Terms");
pref("extensions.taxonomy-triage.color.6.hex", "#9956BE");
pref("extensions.taxonomy-triage.color.6.name", "Deep Violet");
pref("extensions.taxonomy-triage.color.6.label", "Purpose, Methods, Procedures, Research Questions, Hypotheses");
pref("extensions.taxonomy-triage.color.7.hex", "#E56EEE");
pref("extensions.taxonomy-triage.color.7.name", "Bright Magenta");
pref("extensions.taxonomy-triage.color.7.label", "Knowledge Gaps, Further Research");
pref("extensions.taxonomy-triage.color.8.hex", "#7E8386");
pref("extensions.taxonomy-triage.color.8.name", "Slate Gray");
pref("extensions.taxonomy-triage.color.8.label", "Manavelins, Literature Abstracts, Archival Context");
pref("extensions.taxonomy-triage.color.9.hex", "#FFFFFF");
pref("extensions.taxonomy-triage.color.9.name", "Pure White");
pref("extensions.taxonomy-triage.color.9.label", "Crisp White Standout Emphasis");

// ── Chunking & Highlight Behavior ───────────────────────────────────────────
pref("extensions.taxonomy-triage.chunk.pages", 4);
pref("extensions.taxonomy-triage.chunk.overlap", 1);
pref("extensions.taxonomy-triage.chunk.maxChars", 24000);
pref("extensions.taxonomy-triage.chunk.skipReferences", true);
pref("extensions.taxonomy-triage.maxPerPage", 3);

pref("extensions.taxonomy-triage.tag", "#ai-first-pass");
pref("extensions.taxonomy-triage.comment.prefix", true);
// "auto" | "pageData" | "textContent"
pref("extensions.taxonomy-triage.engine", "auto");
pref("extensions.taxonomy-triage.closeReaderAfter", true);
pref("extensions.taxonomy-triage.toolbar.button", true);

// ── Visual Boards, Shareable PDF Export & Obsidian Bridge ───────────────────
pref("extensions.taxonomy-triage.visualBoard.svgDefault", false);
pref("extensions.taxonomy-triage.visualBoard.pdfDefault", true);
// "bento" | "radial" | "flow" | "slides"
pref("extensions.taxonomy-triage.visualBoard.layout", "bento");
// "dark" | "light"
pref("extensions.taxonomy-triage.visualBoard.theme", "dark");
pref("extensions.taxonomy-triage.visualBoard.generateDiagram", true);
pref("extensions.taxonomy-triage.visualBoard.includeTaxonomyKey", false);
pref("extensions.taxonomy-triage.visualBoard.includeObjectiveBrief", false);
pref("extensions.taxonomy-triage.obsidian.vault", "");

// ── Output Documentation & Batch Triage Reports ─────────────────────────────
// "off" | "top" | "bottom"
pref("extensions.taxonomy-triage.note.includeTaxonomyKey", "off");
pref("extensions.taxonomy-triage.note.includeObjectiveBrief", "off");
pref("extensions.taxonomy-triage.batch.saveReportNote", true);
pref("extensions.taxonomy-triage.batch.reportCollection", "📊 Triage Reports");
pref("extensions.taxonomy-triage.batch.checkpoint", "");
pref("extensions.taxonomy-triage.batch.writeReadingTierTags", false);
pref("extensions.taxonomy-triage.advisorBrief.default", false);
pref("extensions.taxonomy-triage.defenseQA.default", false);
pref("extensions.taxonomy-triage.refiQda.default", false);

// ── Research Objectives / Project Lenses (Opt-In, Empty By Default) ─────────
pref("extensions.taxonomy-triage.objectives.json", "[]");
pref("extensions.taxonomy-triage.objectives.activeId", "");

// ── AI Note Semantic Highlighting ("Zing!" & Batch Notes) ───────────────────
// "layered" | "highlight" | "text" | "underline"
pref("extensions.taxonomy-triage.note.style", "layered");
// "same-color" | "cross-code"
pref("extensions.taxonomy-triage.note.layeredMode", "same-color");
// "sparse" | "balanced" | "thorough"
pref("extensions.taxonomy-triage.note.density", "balanced");
pref("extensions.taxonomy-triage.note.includeTooltips", true);
pref("extensions.taxonomy-triage.note.permitLayering", false);

// ── v1.10.0 Atelier Collector Themes, Milestones & Studio Focus Chime ───────
pref("extensions.taxonomy-triage.atelier.unlocked", false);
pref("extensions.taxonomy-triage.atelier.showThemes", true);
pref("extensions.taxonomy-triage.milestone.totalTriaged", 0);
pref("extensions.taxonomy-triage.milestone.shown", "[]");
pref("extensions.taxonomy-triage.milestone.enabled", true);
pref("extensions.taxonomy-triage.batch.focusChime", false);

// ── v1.13.0 Researcher Suite Command Center ─────────────────────────────────
pref("extensions.taxonomy-triage.packs.json", "[]");
pref("extensions.taxonomy-triage.snapshots.json", "[]");
pref("extensions.taxonomy-triage.palettes.json", "[]");
pref("extensions.taxonomy-triage.activeStudyPackId", "");

// ── v1.15.0 Dual-Tier Frontier Reasoning Model & Run Provenance Ledger ──────
pref("extensions.taxonomy-triage.frontier.enabled", false);
pref("extensions.taxonomy-triage.frontier.provider", "gemini");
pref("extensions.taxonomy-triage.frontier.model", "");
pref("extensions.taxonomy-triage.frontier.apiKey", "");
pref("extensions.taxonomy-triage.frontier.baseURL", "");
pref("extensions.taxonomy-triage.frontier.defaultHighCognitionTier", "bulk");
pref("extensions.taxonomy-triage.runLedger.json", "{}");

// ── Shared Group Libraries & Team IRR (v1.16.0) ─────────────────────────────
// Coder identity stamped as #coder-<id> on AI annotations/notes in shared groups.
// Empty = derived from the signed-in Zotero account (never hardcoded).
pref("extensions.taxonomy-triage.coderId", "");
// Optional default folder for outputs when a group disallows file editing.
pref("extensions.taxonomy-triage.group.localExportDir", "");
pref("extensions.taxonomy-triage.irr.adjudications", "{}");

// ── v1.17.0 8-Chart Analytics Gallery, Tab 7 NotebookLM Studio & Handyman's Workbench ──
pref("extensions.taxonomy-triage.analytics.activeChartId", "coding_balance");
pref("extensions.taxonomy-triage.analytics.velocityBucket", "auto");
pref("extensions.taxonomy-triage.notebooklm.ledgers", "[]");
pref("extensions.taxonomy-triage.notebooklm.activeLedgerId", "");
pref("extensions.taxonomy-triage.handyman.showMottos", true);
pref("extensions.taxonomy-triage.handyman.mottoIndex", 0);

// ── Full-Modality, Scanned PDF Fallback, Cross-Lingual & Full-Text NotebookLM (v1.29.0) ──
pref("extensions.taxonomy-triage.scannedPdf.fallback", "skip");
pref("extensions.taxonomy-triage.ocr.language", "eng");
pref("extensions.taxonomy-triage.ocr.binaryPath", "ocrmypdf");
pref("extensions.taxonomy-triage.crossLingual.outputLanguage", "match-source");
pref("extensions.taxonomy-triage.crossLingual.includeGloss", true);
pref("extensions.taxonomy-triage.notebooklm.defaultDepth", "highlights");
pref("extensions.taxonomy-triage.notebooklm.maxWordsPerBundle", 350000);
// ── FSRS Active Retention & Native Anki `.apkg` Export (v1.30.0) ──
pref("extensions.taxonomy-triage.defense.exportApkg", true);
pref("extensions.taxonomy-triage.defense.fsrsEnabled", true);
pref("extensions.taxonomy-triage.defense.fsrsRetention", "0.90");
// ── Unified Menu Consolidation Bus & Ctrl+Shift+K Quick Command Palette (v1.32.0) ──
pref("extensions.taxonomy-triage.consolidateMenus", false);
pref("extensions.taxonomy-triage.enableQuickPalette", true);
pref("extensions.taxonomy-triage.enableSuiteColumn", true);
// ── Optional IRB Pseudonym Shield Key Path (Local-Only Fail-Closed Scrub, v1.34.0) ──
pref("extensions.taxonomy-triage.irb.keyPath", "");
