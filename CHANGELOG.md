# Changelog

## v1.1.1 — 2026-12-13

- **Updated Default Gemini Model (`gemini-3.5-flash-lite`):** Switched the default Gemini model ID from deprecated `gemini-2.5-flash` (which returns HTTP 404 for new Google AI Studio keys) to `gemini-3.5-flash-lite`, synced byte-identical `triage-core.js`, and updated the API key placeholder to reflect both `AIza...` and `AQ....` Google AI Studio keys.

## v1.1.0 — 2026-12-13

- **PDF Reader Toolbar & Annotation Context Menu:** Added a 1-click `🧠` **Analyze PDF…** button (`extensions.taxonomy-triage.toolbar.button`, default on) to the Zotero 7 PDF Reader toolbar right alongside Taxonomy Note-Taker's `📊` summary button, plus right-click actions on PDF annotations.
- **Colored Visual Summary Box Synergy:** Upgraded `formatZoteroSummaryHTML` to wrap each taxonomy slot inside a colored `<blockquote>` banner box matching `zotero-taxonomy-notetaker` v1.3.0's `.primary-editor blockquote:has(...)` visual card styling.
- **Gemini 2.5 Thinking & Local Ollama Reliability:** Increased Gemini `maxOutputTokens` to `8192`, filtered Gemini `thought` parts before JSON parsing, stripped `<think>...</think>` blocks for reasoning models (`qwen3`, `deepseek-r1`), added an explicit JSON skeleton for 7B/8B Ollama models, and automatically capped local Ollama (`localhost:11434`) chunks to `<= 3` pages / `10,000` chars so stock 4096-token Ollama installs never truncate the system prompt.
- **Byte-Identical Core Sync:** Kept `triage-core.js` byte-identical with `obsidian-taxonomy-triage` v1.1.0 (including `parseZotLitIndexedKey` and personal library ID normalization).

## v1.0.0 — 2026-12-13

- Initial standalone release for Zotero 7+.
- Native PDF.js text-layer coordinate extraction (`getPageData` primary + `getTextContent` fallback) with de-hyphenated & multi-column verbatim matching.
- Dynamic taxonomy inheritance from `zotero-taxonomy-notetaker` with built-in 9-slot fallback and Palette JSON sync.
- Bring Your Own Key (BYOK) support for Google Gemini API and OpenAI-compatible / local Ollama endpoints.
- Preview-first dialog, `#ai-first-pass` annotation isolation, `📊 AI Taxonomy Summary — <Title>` child notes, and 1-click **Clear `[AI]` First-Pass Highlights on This PDF**.
