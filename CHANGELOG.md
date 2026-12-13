# Changelog

## v1.0.0 — 2026-12-13

- Initial standalone release for Zotero 7+.
- Native PDF.js text-layer coordinate extraction (`getPageData` primary + `getTextContent` fallback) with de-hyphenated & multi-column verbatim matching.
- Dynamic taxonomy inheritance from `zotero-taxonomy-notetaker` with built-in 9-slot fallback and Palette JSON sync.
- Bring Your Own Key (BYOK) support for Google Gemini API and OpenAI-compatible / local Ollama endpoints.
- Preview-first dialog, `#ai-first-pass` annotation isolation, `📊 AI Taxonomy Summary — <Title>` child notes, and 1-click **Clear `[AI]` First-Pass Highlights on This PDF**.
