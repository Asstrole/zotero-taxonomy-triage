<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy PDF Triage icon"> Taxonomy PDF Triage for Zotero 7+</h1>

Optional, **verbatim-grounded AI first-pass PDF auto-highlighter** and **colored visual summary note builder** for Zotero 7+. Reads your live custom color taxonomy from **[Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker)** (or falls back to a built-in 9-slot scholarly palette), verifies every proposed quote word-for-word against PDF.js text-layer coordinates, shows a **Preview-First** dialog before writing anything, tags AI highlights with `#ai-first-pass` for 1-click rollback, and builds colored `📊 AI Taxonomy Summary` child notes with clickable `zotero://open-pdf/...` page/annotation back-links.

> **Companion Research Suite:**
> - **[Taxonomy Note-Taker for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-notetaker)** — keyboard-first semantic note palette, note fonts (`F`), colored summary box styling, and 1-click Obsidian launch.
> - **[Taxonomy PDF Triage for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-triage)** — identical verbatim-grounded AI triage engine (`triage-core.js`) for Obsidian vault PDFs, ZotLit, and ZotFlow.
> - **[Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** & **[ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge)** — complete cross-app Zotero 7 ⇄ Obsidian research workflow.

![Verbatim-Grounded AI PDF Triage Pipeline](docs/workflow.svg)

---

## Features

| Feature | What it does |
|---|---|
| **Zero External Dependencies** | Pure JavaScript using Zotero's built-in PDF.js text layer (`getPageData` primary + `getTextContent` fallback) and `Zotero.HTTP.request`. Zero Python, zero native binaries; works identically on Windows, macOS, and Linux. |
| **Dynamic Taxonomy Discovery** | Automatically inherits your live custom hex colors, slot names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker) when installed (blank slots omitted), or uses the built-in 9-slot scholarly palette with full `{ version: 1, slots: { ... } }` Palette JSON import/export. |
| **Hard Verbatim Grounding** | Normalizes ligatures (`fi`/`fl`), curly quotes, soft hyphens, and line-wrap hyphens, then matches each LLM quote against the PDF's actual text layer with two-column reading-order fallback. Mis-paged quotes are relocated automatically; any unverified or fabricated quote is dropped. |
| **3 Convenient Entrypoints** | Launch from the **Library item right-click menu**, the **PDF Reader right-click / annotation context menu**, or the 1-click **`🧠` PDF Reader toolbar button** (right next to Taxonomy Note-Taker's `📊` button). |
| **Preview-First Dialog** | Inspect verified highlights grouped by color, check dropped/unverified counts, toggle individual categories on or off, and choose **Apply Highlights + Build Colored Summary**, **Build Colored Summary Only (No Highlights)**, or **Cancel**. |
| **Strict Isolation & 1-Click Rollback** | Every AI-created highlight carries `#ai-first-pass` (customizable) and an optional `[AI]` comment prefix. Click **🧹 Clear `[AI]` First-Pass Highlights on This PDF** anytime to delete only `#ai-first-pass` highlights while leaving all manual highlights untouched. |
| **Colored Visual Summary Child Notes** | Creates or idempotently updates `📊 AI Taxonomy Summary — <Title>` using colored `<blockquote>` category banners (matching Taxonomy Note-Taker v1.3.0 styling), synthesized takeaways, verbatim quotes, `[AI]` rationales, and clickable `zotero://open-pdf/...&annotation=` links. |

![Taxonomy PDF Triage Preview Dialog](docs/preview-dialog.svg)

---

## Bring Your Own Key (BYOK) & Privacy

- **Explicit Trigger Only:** PDF text is sent to your chosen endpoint **only** when you click **Analyze PDF…**. Nothing runs automatically in the background.
- **Two Provider Modes:**
  1. **Google Gemini API** (e.g., `gemini-3.5-flash-lite`) — structured JSON schema output (`responseMimeType: "application/json"`, thinking-part safe).
  2. **OpenAI-Compatible / 100% Local Private LLM** — works with OpenAI, OpenRouter, Groq, or **local Ollama (`http://localhost:11434/v1`) / LM Studio** with zero API key so PDFs never leave your computer.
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

### Option 2 — Google Gemini API (Fast Cloud Triage)
1. Generate a Gemini API key in Google AI Studio.
2. In Zotero **Settings → Taxonomy PDF Triage**:
   - **AI provider:** `Google Gemini API`
   - **Gemini API key:** paste your Google AI Studio key (`AIza...` or `AQ....`)
   - **Gemini model:** `gemini-3.5-flash-lite`
   - Click **Test connection**.

### Inspect, Apply, or Roll Back
1. Review verified quotes & dropped proposals in the **Preview** dialog.
2. Uncheck any taxonomy categories you want to exclude.
3. Click **Apply Highlights + Build Colored Summary** (or **Build Colored Summary Only** to leave the PDF completely clean).
4. Want a clean slate later? Right-click the item or open PDF → **🧹 Clear `[AI]` First-Pass Highlights on This PDF**. Your own manual highlights are never touched.

---

## Sample Output (`📊 AI Taxonomy Summary` Child Note)

```html
<h1>📊 AI Taxonomy Summary — Urban Commons &amp; Neighborhood Trust</h1>
<p><em>Verified highlights: 8 · Skipped: 1 · Pages scanned: 14 · Provider: openai (qwen2.5:7b)</em></p>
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
