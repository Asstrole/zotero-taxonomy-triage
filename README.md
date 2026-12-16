<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy PDF Triage icon"> Taxonomy PDF Triage for Zotero 7+</h1>

Optional, **verbatim-grounded AI first-pass PDF auto-highlighter**, **colored visual summary note builder**, and **standalone pure-vector Visual Board (`.svg`) & Shareable PDF Visual Book (`.pdf`) generator** for Zotero 7+ (zero Obsidian required). Reads your live custom color taxonomy from **[Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker)** (or falls back to a built-in 9-slot scholarly palette), verifies every proposed quote word-for-word against PDF.js text-layer coordinates, supports opt-in **Research Objectives / Project Lenses**, attaches crisp standalone `.pdf` and/or `.svg` Visual Books directly to your Zotero items, links all visual outputs inside `📊 AI Taxonomy Summary` child notes, builds **100% Offline Visual Boards from existing PDF annotations**, and optionally launches **1-click Obsidian Excalidraw Visual Books**.

> **Companion Research Suite:**
> - **[Taxonomy Note-Taker for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-notetaker)** — keyboard-first semantic note palette with customizable truncated swatches & tools, note fonts (`F`), colored summary box styling, and 1-click Obsidian launch.
> - **[Taxonomy PDF Triage for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-triage)** — identical verbatim-grounded AI triage & Visual Book engine (`triage-core.js` + `visual-book-core.js`) with native Excalidraw + Shareable PDF Visual Books.
> - **[Taxonomy Note-Taker for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker)** & **[ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge)** — complete cross-app Zotero 7 ⇄ Obsidian research workflow.

![60-Second Walkthrough Preview](docs/walkthrough-preview.gif)

> **Watch & Try It Out in 2 Minutes:**
> - **🎬 [Download Full 1080p Walkthrough Video (`walkthrough-demo.mp4`)](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest/download/walkthrough-demo.mp4)** — 50-second end-to-end visual tour of Research Objectives, Layout Previews, Batch Self-Audit, and Vector Visual Books.
> - **🎁 [Download Free CC-BY 4.0 Try-It-Out Starter Pack (`Taxonomy-Triage-Starter-Pack.zip`)](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest/download/Taxonomy-Triage-Starter-Pack.zip)** — 3 short open-access peer-reviewed PDFs + a ready-to-import dual-objective Methodology Pack so you can test every feature immediately.

![Standalone Zotero 7 Visual Taxonomy Board](docs/visual-board-svg.svg)

![Verbatim-Grounded AI PDF Triage Pipeline](docs/workflow.svg)

---

## Features

| Feature | What it does |
|---|---|
| **Verbatim AI Semantic Highlighting for Zotero Notes ("Zing!" + Batch Notes)** | Brings your exact 9-color taxonomy directly to **Zotero Notes**! Right-click 1 or `2+` Zotero Notes (or drag notes onto the Workspace dropzone) → **✨ AI Semantic-Highlight Note(s)…** with a **Live Style Preview Box** rendered in your custom palette colors — OR install **[Taxonomy Note-Taker `v1.6.0+`](https://github.com/Asstrole/zotero-taxonomy-notetaker)** for a 1-click **below-selection `✨ Zing` strip** + auto-displayed **Live Style Sample Card** inside Zotero's Note Editor! Supports **4 styling recipes** (**✨ Layered** in **Same-Color** or **⇄ Cross-Code**, **🖍️ Highlights**, **🎨 Text**, **🖊️ Underlines**), **`Sparse` / `Balanced` / `Thorough`** density, opt-in **`🔀 Layer Over Manual`** (orthogonal AI layering on existing manual highlights without altering them), citation/code/math/manual-highlight immunity, and lossless rollback. |
| **Zero External Dependencies** | Pure JavaScript using Zotero's built-in PDF.js text layer (`getPageData` primary + `getTextContent` fallback) and `Zotero.HTTP.request`. Zero Python, zero native binaries; works identically on Windows, macOS, and Linux. |
| **Dynamic Taxonomy Discovery** | Automatically inherits your live custom hex colors, slot names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker) when installed (blank slots omitted), or uses the built-in 9-slot scholarly palette with full `{ version: 1, slots: { ... } }` Palette JSON import/export. |
| **Hard Verbatim Grounding & High-Recall Chunking** | Strips top/bottom running headers & page numbers from two-column PDFs, normalizes ligatures (`fi`/`fl`), curly quotes, soft hyphens, and line-wrap hyphens, skips pure References/Bibliography tail pages automatically, and matches each LLM quote against the PDF's actual text layer. Mis-paged quotes are relocated automatically; any unverified or fabricated quote is dropped. |
| **Standalone Visual Boards (`.svg`), Shareable PDF Books & 16:9 Seminar Slide Decks (`.pdf`)** | Zero Obsidian required! Attach crisp, zero-overlap pure-vector **Shareable PDF Visual Books (`.pdf`, `#ai-visual-board-pdf`)** and/or **SVG Visual Boards (`.svg`, `#ai-visual-board`)** directly to parent items in **4 topologies** (**Scholarly Bento**, **Concept Hub**, **Research Flow**, and **`🎞️ Seminar / Committee Slide Deck`** — a paginated 5-slide 16:9 vector PDF with *Title & Thesis*, *Framework & Methods*, *Key Findings*, *Gaps & Implications*, and *Why It Matters*) × 2 themes (**Dark** / **Light**), with exact-hex vector circular dots (`<circle>` / `<span style="color: #HEX;">●</span>`). |
| **Living Literature Matrix (`.csv`), PRISMA Tiers (`#triage-tier-1..3`) & NotebookLM Packet (`.md`)** | Every screened paper receives an Objective-grounded **Auto-Reading-Tier** (`🔥 Tier 1 Full Read`, `⚡ Tier 2 Skim`, `💤 Tier 3 Parked` with rationale; optionally tagged `#triage-tier-1..3` on parent Zotero items). After any batch run, export 1-click **🗂️ Matrix (.csv)**, **📈 PRISMA (.svg)** vector screening summary card, and **📚 NotebookLM (.md)** flat synthesis packet strictly preserving `[p. X | @citekey]` verbatim anchors. |
| **100% Offline Visual Boards (Zero AI)** | Click the **`🎨`** PDF Reader toolbar button or right-click any PDF/item → **🎨 Build Offline Visual Book (PDF / SVG) from Existing Annotations** to generate standalone PDF/SVG Visual Books from your manual PDF annotations with zero LLM calls. |
| **Source-Primed, Multi-Color & Self-Documenting Research Objectives** | Define reusable frameworks or novel working constructs in a spacious expandable editor (`⤢ Expand / ⤡ Compact`, `📋 Duplicate`, `📦 Archive / ♻️ Restore`), assign a **custom block color** per objective, attach **Zotero library articles or notes**, and click **✨ Distill Sources into Framework Brief**. Save any objective as a reloadable **`.md` file** or **Zotero Note (`#research-objective`)**, export a full **Research Methodology Pack (`.md`)** (Taxonomy + Objectives), or import any `.md` / Zotero Note / Pack / JSON with selective scope (**Import Both**, **Objectives Only**, **Taxonomy Only**). |
| **Full Batch Triage Reports & On-the-Fly Self-Audit** | Every batch run can auto-save a **Full Triage Run Report** note (`#triage-report`, `#methodology-pack`, default collection `📊 Triage Reports`) and/or export `.md` capturing timestamp, plugin version, LLM provider/model, elapsed time, per-PDF **Self-Audit** health badges (`✅ Healthy` / `⚠️ N checks` checking verbatim precision, body-page coverage, longest gap, slot skew, and lens grounding), 1-shot **Thin-Chunk Auto-Heal**, AND the complete reloadable Methodology Pack. |
| **Unified Frosted-Glass Workspace, `+ Add to Triage…`, Pre-Flight Estimator & Sparkbars** | Single PDFs, multi-selections, notes, and collections launch into one stay-open frosted-glass **Triage Workspace** featuring **`+ Add to Triage…`** live multi-select library picker, live **Provider / Model Switcher**, live **Palette Sync/Drift Badge** (`🔗 Inherited` / `⚠️ Differs on N Slot(s) [Sync Now]`), **Pre-Flight Token/Time Estimator**, **crash-safe per-item checkpointing & Resume**, **per-row 9-color stacked distribution sparkbars**, **4-Card SVG Layout Preview Popover**, clickable **Self-Audit** & **PRISMA Tier** pills, promoted **`🎯 Re-Synthesize`** button, and **Pause / Resume / Stop / Retry Failed**. |
| **1-Click Obsidian Excalidraw Bridge** | Automatically detects your configured Obsidian vault (with fallback to Taxonomy Note-Taker's vault setting) to offer **🎨 Open Visual Book in Obsidian** (when linked) or **🎨 Generate Excalidraw Visual Book in Obsidian…** via `obsidian://taxonomy-triage`. |
| **3 Convenient Entrypoints** | Launch single-item or batch triage and offline Visual Boards from the **Library item menu** (`1` or `2+` PDFs), the **Collection right-click menu**, the **PDF Reader context menus**, or the **`🧠` (AI Triage)** and **`🎨` (Offline Visual Book)** PDF Reader toolbar buttons. |
| **Preview-First Dialog** | Inspect verified highlights grouped by color, check dropped/unverified counts, toggle individual categories, pick a Research Objective profile, choose **`.pdf` / `.svg` Visual Board layout & theme**, and click **Apply Highlights + Build Summary**, **Build Summary Only**, or **🎨 Visual Book Only**. |
| **Strict Isolation & 1-Click Full or Highlight-Only Rollback** | Every AI highlight carries `#ai-first-pass`, summary notes carry `📊 AI Taxonomy Summary`, and Visual Books carry `#ai-visual-board-pdf` / `#ai-visual-board`. Use **🧹 Clear `[AI]` First-Pass Highlights Only** or **🗑️ Undo / Clear All Triage Assets…** (on a single PDF, `2+` selected PDFs, an entire Zotero Collection, or directly inside the Batch Queue) to wipe a misconfigured triage run and re-run cleanly — all manual annotations, manual notes, and source PDFs remain completely untouched. |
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

## 🎁 Try-It-Out Starter Pack (2-Minute CC-BY 4.0 Sandbox)

New to Taxonomy PDF Triage or want to test your LLM setup (Gemini, Claude, OpenAI, or local Ollama) before running on your own library? Download the copyright-safe **[`Taxonomy-Triage-Starter-Pack.zip`](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest/download/Taxonomy-Triage-Starter-Pack.zip)** (3.3 MB):

- **3 Open-Access CC-BY 4.0 Peer-Reviewed PDFs** (*Human-AI Trust & Decision-Making*):
  1. `01_Framework_Li_et_al_2024_Trustworthy_AI.pdf` — *Frontiers in Psychology* (foundational framework paper)
  2. `02_Target_Kozak_Fel_2024_Trust_AI.pdf` — *Scientific Reports* (empirical target paper)
  3. `03_Target_Lacroux_2022_AI_Recruiting_Trust.pdf` — *Frontiers in Psychology* (empirical target paper)
- **`methodology/Starter_Methodology_Pack.md`** — 1-click importable 9-color scholarly palette + **2 pre-primed, color-coded Research Objectives** (Gold *Trustworthy AI Triad* + Sky Blue *Decision Reliance, Bias & Governance*), plus standalone objective `.md` files and `START_HERE.md`.

**3-Step Quick Test:**
1. Create a temporary test collection in Zotero (`Triage Starter Pack`) and drag in the 3 PDFs from `pdfs/`.
2. Right-click the collection → **🧠 Batch Analyze Collection…** → click **`⚙️ Manage / Create / Import Objectives…`** → **`📂 Import (.md / Note / Pack / JSON)…`** → pick `Starter_Methodology_Pack.md`.
3. Hover the **👁 Layout Preview** icon to pick `Scholarly Bento`, `Concept Hub`, or `Research Flow`, check **Attach Visual Book (.pdf)** / **(.svg)**, and click **▶ Start Batch** — inspect verified highlights, dual-color `🎯 Why It Matters` blocks, Self-Audit Health badges, and the Full Batch Triage Report!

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

### Inspect, Attach Visual Books, or Roll Back (Single PDF)
1. Open any PDF and click the **`🧠`** button in the Reader toolbar, or right-click a single item → **🧠 Taxonomy PDF Triage: Analyze PDF…**.
2. Review verified quotes & dropped proposals in the **Preview** dialog.
3. Uncheck any taxonomy categories you want to exclude, check one or more **Research Objectives / Project Lenses** (or click **`⚙️ Manage / Create Objectives…`** right from Preview!), and choose **📄 Attach Shareable Visual Book (.pdf)** and/or **🎨 Attach Visual Taxonomy Board (.svg)** with your preferred topology (`Scholarly Bento`, `Concept Hub`, `Research Flow`) and theme (`Dark` / `Light`).
4. Click **Apply Highlights + Build Colored Summary**, **Build Colored Summary Only**, or **🎨 Excalidraw in Obsidian…**. A live progress window tracks highlight writing, synthesis, and Visual Book generation. Attached `.pdf` / `.svg` Visual Books appear directly under the parent item and are cross-linked inside the `📊 AI Taxonomy Summary` note's `🎨 Visual Outputs:` bar.
5. Want to build a Visual Board from **manual highlights with zero AI**? Click the **`🎨`** button in the PDF Reader toolbar (or right-click any PDF/item → **🎨 Build Offline Visual Board / PDF (From Annotations)**).
6. Want a clean slate later? Right-click the item or open PDF → **🧹 Clear `[AI]` First-Pass Highlights on This PDF**. Your own manual highlights are never touched.

---

## Batch Triage How-To (Multi-Select & Entire Collections)

Process `2`, `10`, or an entire Zotero collection sequentially in a dedicated **non-modal stay-open Batch Queue window** (you can continue browsing Zotero while it runs):

1. **Launch a Batch:**
   - **Multi-Select:** Hold `Ctrl`/`Cmd` or `Shift` to select `2+` items in your library, right-click → **🧠 Taxonomy PDF Triage: Batch Analyze N PDFs…** (or **🎨 Batch Build Offline Visual Boards / PDFs (N PDFs)…** / **🧹 Batch Clear `[AI]` Highlights (N PDFs)**).
   - **Entire Collection:** Right-click any Zotero collection in the left pane → **🧠 Taxonomy PDF Triage: Batch Analyze Collection…** (or **🎨 Build Offline Visual Boards / PDFs for Collection…**). Generated `#ai-visual-board-pdf` Visual Books are excluded automatically so they are never re-triaged.
2. **Configure Your Batch:**
   - **Drag & Drop From Zotero:** While the stay-open Triage Workspace is open, you can drag & drop additional **items, PDF attachments, or entire collections** straight from Zotero's main window behind it onto the Queue list to add them (duplicates skip automatically; click `×` on any row to remove).
   - **Live Provider / Model Switcher:** Switch between **Gemini**, **Claude**, or **OpenAI / Local Ollama** (and click `↻` to fetch live models) right in the Batch Queue header — Pacing automatically adapts (`0s` local vs. `2s` cloud).
   - **Queue Checklist:** Review every detected PDF. Items that already have `#ai-first-pass` highlights or a `📊 AI Taxonomy Summary` note display a green **`Triaged`** badge, and **⏭ Skip already-triaged items** is checked **ON by default** (use **Select All**, **Untriaged Only**, or **Select None** anytime).
   - **Mode:** Choose `Highlights + Summary Note`, **`🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)`** (re-runs Pass 2 only on already-highlighted PDFs in seconds — no need to clear Pass 1 highlights!), `Summary Note Only`, `AI Visual Books Only`, or `Offline Visual Boards / PDFs (Zero AI)`.
   - **Documentation & Full Batch Reports:** Toggle **🎨 Color Key in Visuals**, **📋 Objective Brief in Visuals**, and **📊 Save Full Triage Report Note** (saves a standalone `#triage-report` + `#methodology-pack` note in `📊 Triage Reports`, plus a footer **📄 Export Report (.md)** button).
   - **Visual Outputs & Objectives:** Toggle `.pdf` / `.svg` attachments, Layout, Theme, Active Taxonomy Categories, and checked **🎯 Research Objectives** — or click **`⚙️ Manage / Create / Import Objectives…`** directly inside the Batch window!
3. **Monitor, Self-Audit & Control Live:**
   - Watch live overall progress in the **window titlebar** (`[3/10 · 30%] Taxonomy PDF Triage — Batch Queue`), overall & per-PDF progress bars, elapsed timer, and live totals. Every completed row displays a clickable **Self-Audit Health Badge** (`✅ Healthy` / `⚠️ N check(s)`) inspecting verbatim precision, body-page coverage, longest unhighlighted gap, slot balance, and lens grounding.
   - Use **⏸ Pause / ▶ Resume**, **⏹ Stop**, **↻ Retry Failed**, and **📄 Export Report (.md)** anytime.
   - **New `1.9.0` Outputs (Literature Matrix, PRISMA Tags & SVG, NotebookLM Packet & 16:9 Slide Deck):** Check **🏷️ Write `#triage-tier-1..3` Tags** to automatically tag parent items by reading tier, choose **`🎞️ Seminar Slide Deck (16:9)`** in the Layout menu (or 4th card of the **👁 Layout Preview Popover**) for paginated 5-slide committee PDFs, and after batch completion click **🗂️ Matrix (.csv)**, **📈 PRISMA (.svg)**, or **📚 NotebookLM (.md)** (clean flat Markdown strictly preserving `[p. X | @citekey]` anchors) right in the footer!
   - **Built-In Safeguards:** PDFs are extracted strictly 1-by-1 (closing each temporary reader tab cleanly — zero tab pileup), scanned 0-text PDFs skip cleanly (`⏭ No Text`) without wasting API tokens, and transient HTTP `429` / `503` / `529` errors automatically back off and retry (honoring `Retry-After`).

---

## Research Objectives / Project Lenses — Step-by-Step Guide

> **Key Distinction — Pass 1 (Verbatim) vs. Pass 2 (Conceptual Synthesis):**
> - **Pass 1 (PDF Highlights)** is **strictly verbatim**: every highlight written to the PDF must exist word-for-word in the PDF's text layer so coordinates and quotes can never be fabricated.
> - **Pass 2 (`🎯 Why It Matters`)** performs **conceptual synthesis**: it bridges the paper's verified Pass 1 passages to your overarching framework, analytical lenses, and novel working constructs. **Your framework terms do NOT need to appear verbatim in the target PDF** — Pass 2 explains *how* the paper's verified findings support, extend, complicate, or expose gaps in your framework, anchored to clickable verified page/annotation links.

### How to Set Up a Source-Primed, Color-Coded Objective
1. Open the editor from **Settings → Taxonomy PDF Triage → Research Objectives** *or* click **`⚙️ Manage / Create Objectives…`** directly inside the **Batch Queue** or **Preview** dialog (click **`? Guide & Example`** anytime for the built-in walkthrough).
2. Click **`+ Add Objective`**, pick a **custom block color** (e.g., warm gold `#FFD400` for your main theoretical framework, sky blue `#38BDF8` for a secondary grant or chapter lens), and name it.
3. Fill in **Research goal / overarching framework** (e.g., *"Evaluate how institutional design principles sustain long-term trust in shared urban commons"*).
4. Define **Analytical lenses & working construct definitions** (`Lens Name: clear definition`, one per line) — especially helpful for **novel or working constructs** that no single paper defines yet:
   ```text
   Institutional Boundaries: Clear membership rules, leases, and governance rights
   Relational Trust: Day-to-day interpersonal reciprocity built through routine contact
   Civic-Digital Stewardship: Hybrid construct describing how online coordination supports (without replacing) physical shared care
   ```
5. **Prime With Foundational Zotero Sources:**
   - Click **`+ Attach Selected Zotero Item(s)`**, **`+ Search Zotero Item / Note…`** (opens a single resizable frosted-glass **Live Search & Multi-Select Picker** supporting `Ctrl/Cmd+Click`, `Shift+Click`, `All / Articles / Notes` filtering, and a stay-open **`+ Add Selected`** button so you can run multiple searches without reopening), **`🔎 Auto-Find Matches`**, or simply **drag & drop Zotero articles or notes** straight onto any objective card.
   - Click **`✨ Distill Sources into Framework Brief`** to synthesize a crisp, editable ~250–350 word primer stored directly on the objective (you can edit or paste your own primer anytime).
6. Check one or more objectives before running single-item or batch triage. Every checked objective renders as its own color-coded **`🎯 Why It Matters — <Objective Name>`** block inside `📊 AI Taxonomy Summary` notes and `.pdf` / `.svg` Visual Books (and you can optionally embed the **Color Taxonomy Key** and **Research Objective Brief** at the top or bottom of Summary Notes and inside Visual Books!).
7. **Save, Archive, Share & Reload (`v1.6.0`):**
   - Click **`⤢ Expand`** on any objective card for spacious editing, **`📋 Duplicate`** to branch a variant, or **`📦 Archive` / `♻️ Restore`** to keep past project objectives saved without cluttering your active Batch checkboxes.
   - Click **`📄 Save Objective (.md)`** or **`📝 Save as Zotero Note`** (`#research-objective`) to archive and share any objective in human-readable + machine-reloadable format.
   - Click **`📦 Export Methodology Pack (.md)`** to bundle your active Color Taxonomy + Research Objectives into one shareable file, or **`📂 Import (.md / Note / Pack / JSON)…`** to load any saved Objective `.md`, Methodology Pack, Full Triage Report, Zotero Note, or JSON (choosing **Import Both**, **Objectives Only**, or **Taxonomy Only** when a full pack is detected).
   - Want to test a new Research Objective on already-triaged PDFs? Open the Batch Queue and select **`🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)`** — zero need to delete and re-run Pass 1!

---

## Troubleshooting & Tips

- **Scanned / Image-Only PDFs:** PDFs without an embedded text layer cannot be verbatim-verified (Batch mode skips them automatically as `⏭ No Text`). Run OCR first (e.g., `ocrmypdf`) and re-run triage.
- **Rate Limits (`HTTP 429`) on Cloud Keys:** Both single-item and batch runs automatically back off and retry up to 2 times (honoring `Retry-After`). For free-tier Gemini keys on large batches, set **Pacing** to `2s` or `4s` — or switch to local **Ollama** (`0s` pacing, zero rate limits).
- **Finding New Models (Cloud & Local Ollama):** Click **`↻ Fetch Models`** in Settings or right inside the Batch Queue header to query live models. Note that local **Ollama** only reports models already pulled onto your machine — run `ollama pull qwen2.5:14b` (or another model) in your terminal to add more local models.
- **Clean Rollback (Single PDF, Multi-Select, Collection, or Inside Batch Queue):**
  - **Highlights only:** Use **🧹 Clear `[AI]` First-Pass Highlights Only** (`#ai-first-pass`) on 1 PDF or `2+` selected PDFs.
  - **Full Undo (Highlights + Summary Note + PDF/SVG Visual Books):** Right-click 1 PDF, `2+` selected PDFs, or an entire **Zotero Collection** → **🗑️ Undo / Clear All Triage Assets…** — or click **🗑️ Clear Triage (Selected)** right inside the open **Batch Queue** window to wipe a mistaken Research Objective run, clear `Triaged` badges live, adjust your objectives, and click **▶ Start Batch** again. Every confirmation shows the exact inventory and never touches manual annotations, manual notes, or source PDFs.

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
