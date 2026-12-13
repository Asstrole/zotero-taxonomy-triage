<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy PDF Triage icon"> Taxonomy PDF Triage for Zotero 7+</h1>

Optional, **verbatim-grounded AI first-pass PDF auto-highlighter**, **colored visual summary note builder**, and **standalone pure-vector Visual Board (`.svg`) & Shareable PDF Visual Book (`.pdf`) generator** for Zotero 7+ (zero Obsidian required). Reads your live custom color taxonomy from **[Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker)** (or falls back to a built-in 9-slot scholarly palette), verifies every proposed quote word-for-word against PDF.js text-layer coordinates, supports opt-in **Research Objectives / Project Lenses**, attaches crisp standalone `.pdf` and/or `.svg` Visual Books directly to your Zotero items, links all visual outputs inside `📊 AI Taxonomy Summary` child notes, builds **100% Offline Visual Boards from existing PDF annotations**, and optionally launches **1-click Obsidian Excalidraw Visual Books**.

> **Companion Research Suite:**
> - **[Taxonomy Note-Taker for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-notetaker)** — keyboard-first semantic note palette with customizable truncated swatches & tools, note fonts (`F`), colored summary box styling, and 1-click Obsidian launch.
> - **[Taxonomy PDF Triage for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-triage)** — identical verbatim-grounded AI triage & Visual Book engine (`triage-core.js` + `visual-book-core.js`) with native Excalidraw + Shareable PDF Visual Books.
> - **[Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** & **[ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge)** — complete cross-app Zotero 7 ⇄ Obsidian research workflow.

![Standalone Zotero 7 Visual Taxonomy Board](docs/visual-board-svg.svg)

![Verbatim-Grounded AI PDF Triage Pipeline](docs/workflow.svg)

---

## Features

| Feature | What it does |
|---|---|
| **Zero External Dependencies** | Pure JavaScript using Zotero's built-in PDF.js text layer (`getPageData` primary + `getTextContent` fallback) and `Zotero.HTTP.request`. Zero Python, zero native binaries; works identically on Windows, macOS, and Linux. |
| **Dynamic Taxonomy Discovery** | Automatically inherits your live custom hex colors, slot names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker) when installed (blank slots omitted), or uses the built-in 9-slot scholarly palette with full `{ version: 1, slots: { ... } }` Palette JSON import/export. |
| **Hard Verbatim Grounding & High-Recall Chunking** | Strips top/bottom running headers & page numbers from two-column PDFs, normalizes ligatures (`fi`/`fl`), curly quotes, soft hyphens, and line-wrap hyphens, skips pure References/Bibliography tail pages automatically, and matches each LLM quote against the PDF's actual text layer. Mis-paged quotes are relocated automatically; any unverified or fabricated quote is dropped. |
| **Standalone Visual Boards (`.svg`) & Shareable PDF Visual Books (`.pdf`)** | Zero Obsidian required! Attach crisp, zero-overlap pure-vector **Shareable PDF Visual Books (`.pdf`, `#ai-visual-board-pdf`)** — opening natively inside Zotero's built-in PDF viewer and shareable anywhere — and/or **SVG Visual Boards (`.svg`, `#ai-visual-board`)** directly to parent items in 3 topologies (**Scholarly Bento**, **Concept Hub**, **Research Flow**) × 2 themes (**Dark** / **Light**), replacing prior boards idempotently. |
| **100% Offline Visual Boards (Zero AI)** | Click the **`🎨`** PDF Reader toolbar button or right-click any PDF/item → **🎨 Build Offline Visual Book (PDF / SVG) from Existing Annotations** to generate standalone PDF/SVG Visual Books from your manual PDF annotations with zero LLM calls. |
| **Source-Primed, Multi-Color Research Objectives** | Define one or more frameworks or novel working constructs, assign a **custom block color** per objective (default warm yellow `#FFD400`), attach **Zotero library articles or notes** (`+ Attach Selected Zotero Item`, `+ Search Zotero Item / Note…`, or `🔎 Auto-Find Matches`), and click **✨ Distill Sources into Framework Brief** to prime conceptual synthesis. Each active objective renders as its own color-coded **🎯 Why It Matters** block in Summary Notes and Visual Books — anchored to surviving verified highlights (with an in-UI **? Guide & Example** dialog). |
| **1-Click Obsidian Excalidraw Bridge** | Automatically detects your configured Obsidian vault (with fallback to Taxonomy Note-Taker's vault setting) to offer **🎨 Open Visual Book in Obsidian** (when linked) or **🎨 Generate Excalidraw Visual Book in Obsidian…** via `obsidian://taxonomy-triage`. |
| **Stay-Open Batch Queue (Multi-Select & Collections)** | Select `2+` PDFs or right-click any **Zotero Collection** → **🧠 Batch Analyze Collection…** (or **🎨 Build Offline Visual Boards / PDFs for Collection…**) to open a non-modal stay-open Batch Queue window with live titlebar progress (`[3/10 · 30%]`), per-item progress bars, **Skip already-triaged items** (ON by default), automatic HTTP `429`/`503` retry backoff, zero-text scanned PDF skipping, zero tab pileup, and **Pause / Resume / Stop / Retry Failed** controls. |
| **3 Convenient Entrypoints** | Launch single-item or batch triage and offline Visual Boards from the **Library item menu** (`1` or `2+` PDFs), the **Collection right-click menu**, the **PDF Reader context menus**, or the **`🧠` (AI Triage)** and **`🎨` (Offline Visual Book)** PDF Reader toolbar buttons. |
| **Preview-First Dialog** | Inspect verified highlights grouped by color, check dropped/unverified counts, toggle individual categories, pick a Research Objective profile, choose **`.pdf` / `.svg` Visual Board layout & theme**, and click **Apply Highlights + Build Summary**, **Build Summary Only**, or **🎨 Visual Book Only**. |
| **Strict Isolation & 1-Click Rollback** | Every AI-created highlight carries `#ai-first-pass` (customizable) and an optional `[AI]` comment prefix. Click **🧹 Clear `[AI]` First-Pass Highlights on This PDF** anytime to delete only `#ai-first-pass` highlights while leaving all manual highlights untouched. |
| **Colored Summary Child Notes + Visual Output Links** | Creates or idempotently updates `📊 AI Taxonomy Summary — <Title>` using colored `<blockquote>` category banners, synthesized takeaways, verbatim quotes, `[AI]` rationales, clickable `zotero://open-pdf/...&annotation=` links, AND a **`🎨 Visual Outputs:`** link bar pointing straight to attached `.pdf` / `.svg` Visual Books and any linked Obsidian Excalidraw Visual Book. |

![Taxonomy PDF Triage Preview Dialog](docs/preview-dialog.svg)

---

## Bring Your Own Key (BYOK) & Privacy

- **Explicit Trigger Only:** PDF text is sent to your chosen endpoint **only** when you click **Analyze PDF…**. Nothing runs automatically in the background.
- **Three Provider Modes (+ Live `↻ Fetch Models`):**
  1. **Google Gemini API** (default `gemini-3.8-flash`, with Gemini 4 Hydrogen / Neon / Carbon & `gemini-3.5-flash-lite` presets) — structured JSON schema output (`responseMimeType: "application/json"`, thinking-part safe).
  2. **Anthropic Claude API** (`claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`) — native Messages API (`x-api-key`).
  3. **OpenAI-Compatible / 100% Local Private LLM** — 1-click presets for **Local Ollama (`http://localhost:11434/v1`)**, **LM Studio**, **OpenAI**, **OpenRouter**, and **Groq** (leave API key blank for local Ollama/LM Studio so PDFs never leave your computer).
- **Credential Storage:** Zotero stores extension preferences (including cloud API keys) in plain text inside your profile's `prefs.js`. Choose local Ollama or LM Studio if you prefer not to store cloud API keys.
- **Reader Tab Behavior:** Running **Analyze PDF…** from the library tree briefly opens the PDF in a reader tab to extract exact coordinates via PDF.js and closes it automatically afterward while restoring your previous tab (configurable in Settings).
- **Scanned PDFs:** PDFs without an embedded text layer yield zero verifiable highlights; run OCR before analyzing.

---

## Installation

1. Download `zotero-taxonomy-triage.xpi` from the [Latest GitHub Release](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest).
   - **Firefox users:** Right-click the `.xpi` asset link and choose **Save Link As…** so Firefox does not attempt to install it as a browser add-on.
2. In Zotero 7+, open **Tools → Plugins** (or **Add-ons**) → gear icon ⚙️ → **Install Plugin From File…**, and select `zotero-taxonomy-triage.xpi`.
3. Open **Edit → Settings → Taxonomy PDF Triage** (macOS: **Zotero → Settings → Taxonomy PDF Triage**).

---

## Quick-Start How-To

### Option 1 — 100% Local & Free with Ollama
1. Install [Ollama](https://ollama.com) and pull a strong structured-JSON model:
   ```bash
   ollama pull qwen2.5:7b
   ```
2. In Zotero **Settings → Taxonomy PDF Triage**:
   - **AI provider:** `OpenAI-compatible / Local Ollama / LM Studio`
   - **Base URL:** `http://localhost:11434/v1`
   - **Model:** `qwen2.5:7b` (leave API key blank)
   - Click **Test connection** to verify.
3. Open any PDF and click the **`🧠`** button in the Reader toolbar (or right-click an item → **🧠 Taxonomy PDF Triage: Analyze PDF…**).

### Option 2 — Google Gemini API or Anthropic Claude API
1. Generate a Google AI Studio key (`AIza...` or `AQ....`) or Anthropic API key (`sk-ant-...`).
2. In Zotero **Settings → Taxonomy PDF Triage**:
   - Choose **Google Gemini API** (`gemini-3.8-flash`, or pick a Gemini 4 tier / click **↻ Fetch Models**) or **Anthropic Claude API** (`claude-sonnet-5-5`), paste your key, and click **Test connection**.

### Inspect, Attach Visual Books, or Roll Back
1. Review verified quotes & dropped proposals in the **Preview** dialog.
2. Uncheck any taxonomy categories you want to exclude, optionally choose a **Research Objectives / Project Lens**, and select **📄 Attach Shareable Visual Book (.pdf)** and/or **🎨 Attach Visual Taxonomy Board (.svg)** with your preferred topology (`Scholarly Bento`, `Concept Hub`, `Research Flow`) and theme (`Dark` / `Light`).
3. Click **Apply Highlights + Build Colored Summary**, **Build Colored Summary Only**, or **🎨 Visual Book Only**. Attached `.pdf` / `.svg` Visual Books appear directly under the parent item and are cross-linked inside the `📊 AI Taxonomy Summary` note's `🎨 Visual Outputs:` bar.
4. Want to build a Visual Board from **manual highlights with zero AI**? Click the **`🎨`** button in the PDF Reader toolbar (or right-click any PDF/item → **🎨 Build Offline Visual Book (PDF / SVG) from Existing Annotations**).
5. Want a clean slate later? Right-click the item or open PDF → **🧹 Clear `[AI]` First-Pass Highlights on This PDF**. Your own manual highlights are never touched.

---

## Sample Output (`📊 AI Taxonomy Summary` Child Note)

```html
<h1>📊 AI Taxonomy Summary — Urban Commons &amp; Neighborhood Trust</h1>
<p><em>Verified highlights: 8 · Skipped: 1 · Pages scanned: 14 · Provider: openai (qwen2.5:7b)</em></p>
<p><strong>🎨 Visual Outputs:</strong> <a href="zotero://open-pdf/library/items/VB_PDF_KEY">📄 PDF Visual Book</a> · <a href="zotero://select/library/items/VB_SVG_KEY">🎨 SVG Visual Board</a></p>
<blockquote>
  <h2><span style="background-color: #5fb23630"><span style="color: #5FB236">🟢 Green — Results, Findings, Assertions, Outcomes, Effects (3)</span></span></h2>
  <ul>
    <li><p><strong>Takeaway:</strong> Weekly participation correlates strongly with perceived neighbor trust <a href="zotero://open-pdf/library/items/ATTKEY?page=1&amp;annotation=ANNKEY">[p. 101]</a></p></li>
    <li><p>“Survey responses from 212 gardeners indicate weekly participation raised neighbor trust.” <a href="zotero://open-pdf/library/items/ATTKEY?page=1&amp;annotation=ANNKEY">(p. 101)</a></p>
      <ul><li><p><em>[AI]</em> Primary empirical survey result linking participation cadence to social trust.</p></li></ul>
    </li>
  </ul>
</blockquote>
```

---

## Build From Source

```bash
git clone https://github.com/Asstrole/zotero-taxonomy-triage.git
cd zotero-taxonomy-triage
node --test test/*.test.js
python3 build.py
```

## License

[MIT](LICENSE)
