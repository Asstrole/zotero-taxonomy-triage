# Taxonomy PDF Triage for Zotero 7+

Optional, verbatim-grounded AI first-pass PDF auto-highlighter and colored visual summary note builder for Zotero 7+.

## Features

- **Zero External Dependencies:** Pure JavaScript using Zotero's built-in PDF.js text layer (`getPageData` with `getTextContent` fallback) and `Zotero.HTTP.request`. Zero Python, zero native binaries, works across Windows, macOS, and Linux.
- **Dynamic Taxonomy Discovery:** Automatically inherits your live custom colors, names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker) when installed, or falls back to the built-in 9-slot scholarly palette with `{ version: 1, slots: { ... } }` Palette JSON import/export.
- **Hard Verbatim Grounding:** Every proposed quote is normalized (ligatures, curly quotes, soft hyphens, line-wrap hyphens) and verified against the PDF's actual text layer and column reading order. Any quote that cannot be verified verbatim is dropped automatically.
- **Preview-First Dialog:** Inspect verified highlights grouped by color, check skipped/unverified proposals, toggle categories, and choose:
  - **Apply Highlights + Build Colored Summary**
  - **Build Colored Summary Only (No PDF Highlights)**
  - **Cancel**
- **Strict Isolation & 1-Click Rollback:** Every AI-created highlight carries `#ai-first-pass` and an optional `[AI]` comment prefix. Use **🧹 Clear [AI] First-Pass Highlights on This PDF** in the library item menu or PDF reader context menu to remove only `#ai-first-pass` annotations while leaving all manual highlights untouched.
- **Colored Summary Child Note:** Creates or updates `📊 AI Taxonomy Summary — <Title>` with color-accented category headers, synthesized takeaways, and clickable `zotero://open-pdf/...` page/annotation back-links.

## Bring Your Own Key & Privacy Disclosure

- **Explicit User Trigger Only:** PDF text is sent to your chosen LLM endpoint **only** when you explicitly click **Analyze PDF…**. Nothing runs automatically in the background.
- **Supported Providers:**
  - **Google Gemini API** (e.g., `gemini-2.5-flash`) with structured JSON schema output.
  - **OpenAI-Compatible Endpoints** (OpenAI, OpenRouter, Groq, or **100% local private Ollama / LM Studio** at `http://localhost:11434/v1` so PDF text never leaves your computer).
- **Credential Storage:** Zotero stores extension preferences (including API keys) in plain text inside your profile's `prefs.js` file. Use local Ollama/LM Studio if you prefer not to store cloud API keys.
- **Scanned PDFs:** Scanned PDFs without an embedded text layer produce zero verifiable highlights; run OCR before analyzing.

## Installation

1. Download `zotero-taxonomy-triage.xpi` from the latest [GitHub Release](https://github.com/Asstrole/zotero-taxonomy-triage/releases) (right-click → *Save Link As…* if installing from Firefox).
2. In Zotero 7+, open **Tools → Add-ons → ⚙️ → Install Add-on From File…** and select the `.xpi`.

## License

MIT
