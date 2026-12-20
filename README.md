<h1><img src="docs/icon.svg" width="38" align="absmiddle" alt="Taxonomy Triage icon"> Taxonomy Triage for Zotero 7+ (<code>v1.27.0</code>)</h1>

Optional, **verbatim-grounded AI first-pass PDF & Zotero Note highlighter**, **colored visual summary note builder**, **5-pack Curated Discipline Methodology gallery**, and **standalone pure-vector Visual Board (`.svg`) & Shareable PDF Visual Book + 16:9 Seminar Slide Deck (`.pdf`) generator** for Zotero 7+ (zero Obsidian required). Reads your live custom color taxonomy from **[Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker)** (or uses a built-in 9-slot scholarly palette), verifies every proposed quote word-for-word against PDF.js text-layer coordinates, supports opt-in **Research Objectives / Project Lenses**, attaches standalone `.pdf` and/or `.svg` Visual Books directly to your Zotero items, includes an **in-app 60-Second Zero-Download Live Playground (`🧪`)**, builds **100% Offline Visual Boards from existing PDF annotations**, and optionally launches **1-click Obsidian Excalidraw Visual Books**.

> **Asstrole Researcher Suite (Local-First Modular Architecture):**
> - **Layer 0 · [ZotLit + ZotFlow Bridge](https://github.com/Asstrole/obsidian-zotlit-zotflow-bridge) (`v3.0.1`):** Unified Zotero 7 ⇄ Obsidian split-pane PDF & note bridge.
> - **Layer 1 · [Taxonomy Note-Taker for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-notetaker) & [for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-notetaker) (`v1.11.1`):** Keyboard-first semantic note palette (`Alt+1..9`), customizable swatches & tools, note fonts (`F`), 60-Second Playground, and colored summary cards.
> - **Layer 2 · [Taxonomy Triage for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-triage) (`v1.27.0`):** Byte-identical verbatim-grounded AI triage, Visual Book, REFI-QDA `.qdpx`, and **Researcher Suite Command Center V2.6** (8-tab progression, Detached Research Assets & Live Share Kit Cart, Dual-Pane Share Studio, Snapshot Time-Machine, Handyman's Workbench V2 with dry-run diffs, Right-Sidebar `📡 Research Radar V2`, 8-Chart Analytics Gallery, NotebookLM Studio, Team IRR `κ`) (`triage-core.js` + `visual-book-core.js` + `command-center-core.js`) with native Excalidraw + Shareable PDF Visual Books.
> - **Layer 3 · [Taxonomy Constellation for Zotero 7](https://github.com/Asstrole/zotero-taxonomy-constellation) (`v1.2.2`) & [for Obsidian](https://github.com/Asstrole/obsidian-taxonomy-constellation) (`v1.6.0`):** Cross-corpus Louvain clusters, Swanson A-B-C structural-hole bridges, Gap-to-Finding matchmaker, Track A Objective-Guided vs. Track B Epoché synthesis, live Radar `getEgoNeighbors`/`focusPaper` bridge, and 5-Zone Panoramic Murals, directly connected via `Zotero.ResearcherSuiteRegistry` and `http://localhost:23119`.
> - **Layer 4 · [Citation Provenance Auditor](https://github.com/Asstrole/obsidian-citation-provenance) (`v1.1.1`):** Offline verbatim quote & paraphrase auditor for Obsidian manuscripts with opt-in Retraction Watch / CrossRef / OpenAlex integrity checks.
> - **Multi-Vault · [Vault Fleet Sync](https://github.com/Asstrole/obsidian-vault-fleet-sync) (`v1.6.0`):** Synchronize Obsidian community plugins, CSS snippets, themes, core plugins, hotkeys, and local `SecretStorage` API keys across multiple research vaults with opt-in Autopilot.

![Researcher Suite 4-Layer Architecture & Unified Suite Health Strip](docs/suite-architecture-onboarding.svg)

![Command Center V2.6 Walkthrough Preview](docs/walkthrough-preview.gif)

> **Try It Out Immediately (Zero Download or 3-PDF Starter Zip):**
> - **🧪 In-App 60-Second Live Playground (Zero Download):** Click **`🧪 Try 60-Second Live Playground`** in **Edit → Settings → Taxonomy Triage** (or **`Tools → Taxonomy Triage: 🧪 Launch 60-Second Live Playground Note`**) to create a self-contained CC-BY 4.0 sandbox note inside Zotero immediately.
> - **🎬 [Download Full 1080p Walkthrough Video (`walkthrough-demo.mp4`)](https://github.com/Asstrole/zotero-taxonomy-triage/releases/download/v1.24.4/walkthrough-demo.mp4):** 48-second 1080p visual tour of Command Center V2.6 (`v1.24.4`) — Authoring Studio 2.0, Detached Research Assets & Live Share Kit Cart, Dual-Pane Share Studio, Snapshot Time-Machine, 8-Chart Pure-Vector Analytics, and NotebookLM Studio.
> - **🎁 [Download Free CC-BY 4.0 Try-It-Out Starter Pack (`Taxonomy-Triage-Starter-Pack.zip`)](https://github.com/Asstrole/zotero-taxonomy-triage/releases/download/v1.24.4/Taxonomy-Triage-Starter-Pack.zip):** 3 short open-access peer-reviewed PDFs + a ready-to-import dual-objective Methodology Pack.

![Standalone Zotero 7 Visual Taxonomy Board](docs/visual-board-svg.svg)

![Unlockable Atelier Collector Visual Book Themes](docs/atelier-themes-gallery.svg)

![Verbatim-Grounded AI PDF Triage Pipeline](docs/workflow.svg)

---

## 🎛️ Visual Tour: Researcher Suite Command Center V2.6 & Native Zotero 7 `📡 Taxonomy Radar V2` (`v1.27.0`)

Both the stay-open **Researcher Suite Command Center V2.6** (**`Tools → 🎛️ Researcher Suite Command Center…`**, ordered along an 8-tab research workflow: `Cockpit · Team & IRR` → `Palettes` → `Objectives` → `Study Packs` → `Assets` → `NotebookLM` → `Share & Diff` → `Analytics & Posters`, with draggable Left/Right and Top/Bottom splitters) and the collapsible native Zotero 7 Item Pane **`📡 Taxonomy Radar V2`** section ship built-in directly inside **Taxonomy Triage for Zotero 7+** (powered by byte-identical `command-center-core.js`):

### 1. Authoring Studio 2.0 & Native Zotero 7 Item Pane `📡 Taxonomy Radar V2`
![Researcher Suite Command Center — Authoring Studio 2.0 & Live Taxonomy Radar](docs/command-center-authoring-radar.png)

- **Authoring Studio 2.0 (4 Grounded Modes):** **`🧪 Distill`** a full Objective from 1–8 attached Zotero items/notes, refine wording interactively with **`🧩 Fill-in-the-Blank Scaffold`** (clickable `[CHIP ↻]` cycling, **`📌 Pin/Lock`**, **`✎` edit** & **`🎲 Re-roll Unlocked`**), audit gaps with **`🩺 Diagnostic Critique`** (`+ Apply`), or fork contrarian leads via **`⚡ Neoteric Spark`** (`#research-objective` Zotero note).
- **Native Zotero 7 Item Pane `📡 Taxonomy Radar V2` (`Zotero.ItemPaneManager.registerSection`):** Collapsible right-hand Item Info section featuring a bespoke **teal-cyan Bento logo (`logo-radar.svg`)**, child-note parent resolution, newest-first `#ai-summary` detection + fuzzy color-to-slot PDF annotation matching, **Pre-Triage Objective Screening**, Audit Health & Objective Drift badges, **`SUM · VB · NLM · CON` Coverage strip**, collapsible **Thesis / Methods / Gaps** peek, **clickable proportional 9-color ribbon + Quote Evidence Drawer** (1-click Copy Citation), interactive **Mini Ego-Constellation SVG** (Edge-Kind filter pills, **`Show All (N)`** up to 8 nodes, `‹ 1/N ›` / `←`/`→` stepping, Pivot, `📋 Copy Pair`, **`↗ Select Neighbor`**, and **`📄 Summary`** jump), and 1-click launchers (`▶ AI Triage` / `🔄 Re-Synth`, `🌌 Constellation`, `🎛️ Command Center`).
- **Collection Context Menus & Targeted Batch Launch:** Right-click any Zotero Collection → **`▶ Open Collection in Command Center`** or **`📓 Compile Collection NotebookLM Packet`**, or click **`▶ Queue Targeted Batch`** on any Objective row!

### 2. Detached `Research Assets` Workbench & Collapsible Live Share Kit Cart (`V2.6`)
![Command Center V2.6 — Detached Research Assets Workbench & Collapsible Live Share Kit Cart](docs/command-center-assets-cart.png)

- Full-viewport Zotero asset workbench separated from Analytics with a **locked bulk-selection bar**, compact `Yr.` & `MM-DD-YY` columns, **`✓ Select Latest Only`** deduplication, color-coded output chips (`Visual Book (.svg / .pdf / .excalidraw)`, `Summary (.md)`, `HTML Brief`, `NotebookLM Packet`), and a **collapsible, resizable Side-by-Side or Top/Bottom Share Kit Cart drawer** with live one-click Recipes and zero-leak Privacy Pre-Flight checks.

### 3. Dual-Pane `Share & Diff` Studio, One-Click Recipes & Live `.zip` Preview (`V2.6`)
![Command Center V2.6 — Dual-Pane Share Studio, One-Click Recipes & Live Zip Tree Preview](docs/command-center-share-studio.png)

- Transfer-list **Package Builder** (`Available Library` ⇄ `In This Share Kit`) with draggable vertical **and** horizontal splitters (`Left/Right` or `Top/Bottom`), **One-Click Recipes** (*Advisor Update*, *Co-Coder IRR Onboarding*, *Peer-Review Methods Supplement*, *Custom Bundle*), toggleable workspace ingredients, a live expandable **`.zip` Contents Tree Preview**, **Co-Author Diff & Merge**, and **Methods Boilerplate**.

### 4. `Snapshot Time-Machine` & Before/After Rollback Inspector (`V2.6`)
![Command Center V2.6 — Snapshot Time-Machine & Before/After Rollback Inspector](docs/command-center-time-machine.png)

- Click **`↩ Time-Machine… (N)`** in the header anytime to inspect up to 10 automatic and manual checkpoints side-by-side before restoring — complete with an explicit **Safety Guarantee** (only workspace config changes; Zotero PDFs, annotations, notes, and Visual Books are never touched), **Active Study Pack**, **9-Slot Palette**, and **Objectives Diff** previews, plus an automatic pre-restore safety snapshot so every rollback is undoable.

### 5. Immutable Run History (`tpt-run-v1`), Side-by-Side Diff & Surgical Pass-2 Re-Synthesis
![Command Center — Immutable Run Provenance Ledger, Side-by-Side Diff & Surgical Pass-2 Re-Synthesis](docs/command-center-run-history.png)

- Persists `<!-- TPT_RUN_LEDGER_V1 {...} -->` provenance records inside Zotero `#ai-summary` notes. Compare any two versions side-by-side, switch between **`⚡ Bulk`** and **`🧠 Frontier`** reasoning tiers, run **1-click Surgical Pass-2 Re-Synthesis** directly from existing verified `#ai-first-pass` PDF annotations (zero PDF re-extraction), or **`↩ Restore Snapshot`** immutably.

### 6. Shared Zotero Group Libraries, Coder Isolation (`#coder-*`) & Team IRR (`κ`)
![Command Center — Shared Zotero Group Preflight, Coder Isolation & Inter-Rater Reliability Kappa](docs/command-center-groups-irr.png)

- Automatic live `library.editable` / `library.filesEditable` preflight across **Personal RW**, **Group Editable**, **Notes-Only Groups**, and **Read-Only Groups** (`groups/<groupID>` URIs + clean local export fallbacks), per-coder **`Clear MY pass (#coder-<id>) only`** isolation, **`📌 Pin Pack as Group Standard`** (`#group-methodology-pin`) sync banner, exact **Cohen's / Fleiss' `κ`** + **Disagreement Adjudication Queue (`✅ Lock Consensus`)**, and 1-click **APA 7 IRR boilerplate**.

### 7. `Analytics & Posters`: Modular 8-Chart Pure-Vector Gallery & `16:9` Executive Poster
![Command Center — Modular 8-Chart Pure-Vector SVG Analytics Gallery](docs/command-center-analytics-gallery.png)

![Command Center — Live Exported 16:9 Executive Research One-Pager Poster](docs/command-center-executive-poster.png)

- Switch interactively across 8 zero-CDN pure-vector charts in **OLED Dark (`#05070A`)** and **Light/Print** modes (**9-Color Coding Balance**, **PRISMA Funnel**, **Objective × Lens Heatmap**, **Velocity Sparkline**, **Publication Year × Taxonomy Drift**, **Author Concentration `N_eff` Donut**, **IRR `κ` Confusion Matrix**, and the **`16:9` Executive Research One-Pager Poster** shown above) — export via `nsIFilePicker` to **`.svg`**, vector **`.pdf`**, or offline **`.html`**.

### 8. `📓 NotebookLM Studio` & Grounded `[p. X | @citekey]` Prompt Workbench
![Command Center — NotebookLM Studio, Delta Sync Ledger & Grounded Prompt Workbench](docs/command-center-notebooklm-studio.png)

- Compiles citation-anchored `[p. X | @citekey]` Markdown packets across Libraries, Collections, Study Runs, or Constellation Clusters with an explicit **Delta Sync Ledger**, **8 context-aware prompt templates** (including *Audio Debate*, *Viva Examiner*, and *Track B Epoché*), and 1-click return capture as a clickable `#notebooklm-synthesis` Zotero Standalone Note.

### 9. `🔧 Handyman's Workbench` Diagnostics & Live Suite Registry
![Command Center — Handyman's Workbench Diagnostics & Connected Researcher Suite Registry](docs/command-center-handyman-workbench.png)

- Collapsible diagnostic pegboard with rotating workshop mottos (*"Measure twice, cite once."*), **`🩺 Run Suite Diagnostic Sweep`**, and 1-click Zotero-native safe repairs (**Backfill Legacy `#ai-summary` Ledgers**, **Repair Group vs. Personal `zotero://` URIs**, **Broadcast Canonical Palette**, and stale visual attachment inspection), plus live suite telemetry across Obsidian Bridge, Note-Taker, Triage, Constellation, Citation Provenance Auditor, and **[Vault Fleet Sync](https://github.com/Asstrole/obsidian-vault-fleet-sync)**.

---

<details>
<summary><strong>📜 Detailed Release Highlights Archive (<code>v1.10.0</code> → <code>v1.27.0</code> — click to expand full technical notes)</strong></summary>

## What's New in `v1.27.0` (Research Radar V2: Bento Logo Header, Fuzzy Signal Parity & Interactive Evidence Drawer)

- **📡 Bespoke Radar Bento Logo (`logo-radar.svg`):** Added an adaptive dark/light teal-cyan `76×46` Radar Bento logo matching `logo-handyman.svg` and `logo-time-machine.svg` in the Zotero 7 Item Pane Radar header.
- **🔎 Child-Note Resolution & Fuzzy Color Matching:** Selecting a child note now resolves automatically to its parent study item, sorts candidate `#ai-summary` notes newest-first, matches PDF/note highlight hexes fuzzily to active taxonomy slots (ignoring neutral dark-mode gray `#7E8386`), detects Visual Book attachments & NotebookLM sync state, and refreshes reactively via `Zotero.ResearcherSuiteRegistry.onChange`.
- **🧭 Interactive Evidence Drawer & 8-Node Ego-Constellation:** Added **Pre-Triage Objective Screening**, Audit Health & Objective Drift badges, `SUM · VB · NLM · CON` Coverage strip, collapsible **Thesis / Methods / Gaps** peek, clickable proportional 9-color ribbon + **Quote Evidence Drawer** (`📋 Copy`), Edge-Kind filter pills + **`Show All (N)`** toggle (up to 8 nodes with clean halo clearance), `‹ 1/N ›` / `←`/`→` keyboard stepping, Pivot pill, `📋 Copy Pair`, and **`📄 Summary`** quick-select.

---

## What's New in `v1.25.0` (Handyman's Workbench V2: Top-Bar Amber Launcher, Bento Modal & Dry-Run Diffs)

- **🔧 Elevated `Handyman's Workbench V2` (Amber Top-Bar Pill + Dedicated Split-Pane Overlay):**
  - Promoted Handyman from the bottom of Cockpit into a persistent warm-amber **`🔧 Handyman`** top-bar launcher pill (splitting real **Repairs** from reclaimable **Cleanup**) plus a compact Cockpit Health Strip.
  - Added a custom **Handyman Bento Header Banner** (pegboard wrench, glowing emerald spirit level & rotating workshop mottos), an emerald **Dry-Run Safety Guarantee** (honoring Group Library read-only locks), a grouped left category rail, and a scrollable checkable inspector with **live Before → After Dry-Run Diffs**, cherry-pick **Backfill / Repair / Trash** actions, and 1-click **Copy Diagnostic Report (`.md`)**.
- **🛡️ Accuracy & Layout Polish:**
  - Surfaced **🎯 Drifted Objectives**, expanded Zotero sweep cap from 250 to 1,000 notes per tag with transparent scan metadata, removed the 12-item display truncation, fixed blank duplicate labels & stale `"Tab 6"` copy, and shortened tabs (`Assets`, `NotebookLM`) so all 8 tabs align cleanly on one horizontal row.

---

## What's New in `v1.23.0` – `v1.24.4` (Command Center V2.6: 8-Tab Workflow, Live Share Kit Cart, Snapshot Time-Machine & Resizable Splitters)

- **🗂️ Detached Full-Viewport `Research Assets` & Collapsible Live Share Kit Cart (`v1.23.0`–`v1.24.0`):**
  - Separated `Research Assets` from `Analytics & Posters` into a clean 8-tab progression (`Cockpit · Team & IRR` → `Palettes` → `Objectives` → `Study Packs` → `Research Assets` → `NotebookLM Studio` → `Share & Diff` → `Analytics & Posters`).
  - Added a locked bulk-selection bar, compact `Yr.` and `MM-DD-YY` columns, **`✓ Select Latest Only`** deduplication, color-coded output badges, and a collapsible **Live Share Kit Cart** drawer with one-click Recipes.
- **🎁 Dual-Pane `Share & Diff` Studio & Draggable Vertical + Horizontal Splitters (`v1.23.0`, `v1.24.4`):**
  - Rebuilt Share Kit assembly into an `Available Library` ⇄ `In This Share Kit` transfer studio with live `.zip` contents tree preview, privacy pre-flight checks, and draggable split dividers in **both** Side-by-Side (`col-resize`) and stacked Top/Bottom (`row-resize`, double-click to reset) modes across `Share & Diff`, `Research Assets`, and `Objectives`.
- **🕰️ `Snapshot Time-Machine & Rollback Inspector` (`v1.24.0`–`v1.24.1`):**
  - Replaced blind one-click snapshot restore with a full visual before/after diff inspector (`↩ Time-Machine… (N)`), explicit Safety Guarantee banner, manual checkpoint creation/deletion, and automatic pre-restore safety backups.
- **🛰️ Zotero Cockpit & Window Layout (`v1.24.2`–`v1.24.3`):**
  - Added **[Vault Fleet Sync](https://github.com/Asstrole/obsidian-vault-fleet-sync)** companion row to Cockpit, positioned the full Researcher Suite plugin matrix cleanly above Team & IRR, fixed flex-container table collapse, and sized the default Command Center dialog to `1240×860` so the full suite table renders cleanly on open.

---

## What's New in `v1.18.1` (Native Zotero 7 Item Pane `📡 Taxonomy Radar`, Collection Context Menus & Direct Targeted Batch)

- **📡 Native Zotero 7 Item Pane `Taxonomy Radar` Section (`Zotero.ItemPaneManager.registerSection`):**
  - Collapsible right-hand Item Info section (`paneID: "taxonomy-research-radar"`, cleanly unregistered on shutdown with per-body async render sequence guards) showing the selected paper's **9-color highlight bar**, PRISMA reading tier, immutable **Run History count**, clickable **Objective Alignment chips**, interactive **Mini Ego-Constellation SVG** (hydrated live by `zotero-taxonomy-constellation v1.1.2+` via `Zotero.ResearcherSuiteRegistry.getEgoNeighbors`, with standalone per-library corpus-similarity fallback & lazy cache warming!), clickable **Dual-Quote micro-card** + **`↗ Select Neighbor`** (resolved by real 8-char Zotero item key), keyboard `Enter`/`Space` parity, and 1-click launchers (`▶ Triage` / `🔄 Re-Synth`, `🌌 Constellation`, `🎛️ Command Center`).
  - Automatically respects P13 **`inspectZoteroLibraryCapabilities`** inside Read-Only Zotero Group Libraries (zero write errors!).
- **📁 Zotero Collection Context Menus & Direct Targeted Batch Launch:**
  - Right-click any Zotero Collection → **`▶ Open Collection in Command Center`** or **`📓 Compile Collection NotebookLM Packet`**.
  - Click **`▶ Queue Targeted Batch`** on any Objective row in Command Center Tab 1 (`🎯 Objectives`) to launch Zotero Batch Triage pre-armed strictly with that Objective and its linked collection (or current ZoteroPane selection)!

## What's New in `v1.17.0` (8-Chart Pure-Vector Analytics Gallery, Tab 7 NotebookLM Studio & Handyman's Workbench)

- **📊 Tab 6 (`🗂️ Assets & Stats`) — Modular 8-Chart Pure-Vector SVG Analytics Gallery + 1-Click Executive One-Pager:**
  - Interactive pill selector across 8 zero-CDN pure-vector charts in OLED Dark (`#05070a`) and Light/Print mode: **1. 9-Color Coding Balance**, **2. PRISMA Screening Funnel**, **3. Objective × Lens Heatmap**, **4. Velocity Sparkline (`daily`/`weekly`)**, **5. Publication Year × Taxonomy Drift Stacked Ribbon**, **6. Author / Research Group Concentration Donut (`N_eff` echo-chamber detector)**, **7. Inter-Rater Reliability (`κ`) Confusion Matrix**, and **8. `16:9` Executive Research One-Pager Poster**.
  - Export any chart via `nsIFilePicker` as **`.svg`**, pure-JS vector **`.pdf`** (PDF 1.4), or offline **`#05070a` OLED Progress Brief (`.html`)** (respecting Group `filesEditable` capability preflight when indexing `#analytics-chart`).
- **📓 Tab 7 (`📓 NotebookLM Studio & Grounded Prompt Workbench`):**
  - Compile `[p. X | @citekey]` page-anchored Markdown packets across Zotero Libraries, Collections, Study Runs, or Constellation Clusters, backed by a **Delta Sync Ledger** (`⚡ Delta Packet (N new)` vs. `📚 Full Packet`) requiring explicit **`✓ Mark Synced After Upload`** confirmation.
  - **8 Live Context-Aware Prompt Templates** (*Audio Debate Steering*, *Qualifying Exam / Viva Examiner*, *Lens-Aligned Synthesis Matrix*, *Contradiction Audit*, *Gap-to-Contribution*, *Mind-Map Seed*, *Track B Epoché* [deliberately withholding user Objectives], and *Provenance-Ready Synthesis Contract*), pulling live Constellation Clashes & Swanson Bridges from `Zotero.ResearcherSuiteRegistry`.
  - **Return Verification & Standalone Zotero Note (`#notebooklm-synthesis`):** Paste NotebookLM responses to resolve `@citekey` tokens into clickable `zotero://select/...` links, flag unanchored direct quotes, and save as a Zotero Standalone Note in 1 click.
- **🔧 Tab 5 (`🛰️ Cockpit · 👥 Team & IRR`) — `Handyman's Workbench`:**
  - Collapsible diagnostic pegboard with toggleable workshop mottos (*"Measure twice, cite once."*), **`🩺 Run Suite Diagnostic Sweep`**, and 1-click Zotero-native safe repairs (**`🔧 Backfill Legacy #ai-summary Ledgers`**, **`🔧 Repair Group vs. Personal zotero:// URIs`**, **`🔧 Broadcast Canonical Palette`**, and click-to-select stale visual attachments).

---

## What's New in `v1.16.0` (Shared Zotero Group Libraries, Coder Isolation, Lab Standard Pinning & Team IRR `κ`)

- **👥 Zotero Group Library Capability Preflight, Per-Coder Clear Isolation (`#coder-<id>`) & Exact Cohen's / Fleiss' `κ`:** Automatic Personal RW / Group Editable / Notes-Only / Read-Only adaptation, `#group-methodology-pin` Lab Standard sync banner, multi-coder collection scanner, Dark/Light Confusion Matrix SVG, **Disagreement Adjudication Queue (`✅ Lock Consensus`)**, and **APA 7 IRR boilerplate**.

---

## What's New in `v1.15.0` (Command Center V2 Foundation: Run Provenance Ledger, Authoring Studio 2.0 & Dual-Tier Escalation)

- **🕰️ Immutable Run Provenance Ledger (`tpt-run-v1`), Side-by-Side Diff & 1-Click Surgical Pass-2 Re-Synthesis:**
  - Persists `<!-- TPT_RUN_LEDGER_V1 {...} -->` provenance records cleanly inside Zotero `#ai-summary` notes and `runLedger.json`, tracking model, tier, objective versions, slot counts, reading tier, thesis, and lens hits across iterations.
  - Open the inline **`🕰️ Run History & Diff`** drawer from Tab 6 (`🗂️ Assets & Stats`) to compare any two versions side-by-side (`diffTriageRuns`), run **1-click Surgical Pass-2 Re-Synthesis** reading existing verified `#ai-first-pass` PDF annotations directly from the child PDF attachment (zero PDF re-extraction, with live `%` token-savings estimate), or **`↩ Restore Snapshot`** immutably without deleting newer history.
- **🧬 Research Objective Authoring Studio 2.0 (4 Grounded Modes inside Tab 1):**
  - **`🧪 Distill Full Objective`:** Distill 1–8 attached Zotero items/notes into Title, Research Question, operationalized Lenses (with slot hints), Boundary Criteria & Framework Brief.
  - **`🧩 Fill-in-the-Blank Scaffold`:** Interactive clickable `[CHIP ↻]` options, **📌 Pin/Lock** on every chip, **double-click inline custom phrase editing**, **`🎲 Re-roll Unlocked Blanks`** honoring pinned wording verbatim, and **`💾 Lock into Objective`**.
  - **`🩺 Diagnostic Critique`:** Audits your Objective against attached Zotero sources, sibling armed Objectives, and corpus saturation with 1-click **`+ Apply to Objective`** patches bumping minor version (`v1.0 → v1.1`).
  - **`⚡ Neoteric Spark`:** Proposes 3–5 grounded novel/contrarian avenues with verbatim citations and **`🧬 Fork as Experimental Objective`** saving directly into active Objectives and as a reloadable `#research-objective` Zotero note.
- **🧠 Dual-Tier Model Escalation (`bulkModel` vs. `frontierModel`):**
  - Optional collapsible **🧠 Frontier Reasoning Model** controls in Preferences (same-provider key inheritance + graceful fallback to Standard) with live **`⚡ Standard` | `🧠 Frontier`** escalation pills and pre-flight token estimates across Authoring Studio 2.0 and Surgical Pass-2 Re-Synthesis.

---

## What's New in `v1.14.0` (Command Center Tab 6: Research Assets Hub & Pure-Vector Triage Analytics)

- **🗂️ Tab 6: `Assets & Stats` inside the Stay-Open Researcher Suite Command Center:**
  - **📊 Collapsible Corpus Triage Statistics & Pure-Vector Visuals Dashboard:** Zero-LLM, zero-CDN pure-JS telemetry displaying 5 live KPI cards plus 4 crisp pure-vector SVG charts (OLED Dark `#05070a` & Light toggle): **9-Color Taxonomy Coding Balance**, **PRISMA Reading-Tier Distribution**, **Objective × Lens Saturation Heatmap**, and **Triage Velocity Sparkline**, with 1-click **`📈 Export Analytics (.svg)`** and offline OLED **`🌐 Progress Report (.html)`** export via `nsIFilePicker`.
  - **📁 Native Zotero 7 Asset Hub Matrix:** Scans `📊 Triage Reports`, `🌌 Constellation Reports`, and library items tagged `#ai-visual-board-pdf`, `#ai-visual-board`, `#ai-advisor-brief-html`, `#ai-defense-qa-md`, `#ai-defense-qa-tsv`, `#ai-summary`, `#triage-report`, `#constellation-report`, and `🎨 Visual Book` across 9 suite categories, grouped cleanly into **📁 Study Run / Parent Paper Bundles** or **📄 Flat List** with subtype-aware **`● Superseded`** duplicate detection and 1-click **`🧹 Select Older Duplicates`**.
  - **Direct Zotero Actions & Bulk Delivery:** Jump directly with **`Select in Zotero`**, **`Open`** (Zotero PDF Reader / external browser / note editor), and **`Reveal File`** (`nsIFile.reveal()`); package checked attachments (`IOUtils.read`) and notes (`getNote()`) into a privacy-scrubbed pure-JS **Delivery `.zip`** via `nsIFilePicker`; or safely **`🗑️ Move Selected to Trash`** after confirmation (strictly guarded to generated outputs — never touches parent PDFs or manual annotations).

---

## What's New in `v1.13.0` (Researcher Suite Command Center, Study Switcher & Colleague Share Kit)

- **🎛️ Stay-Open Researcher Suite Command Center (`Tools → 🎛️ Researcher Suite Command Center…`):**
  - Powered by byte-identical pure-JS **`command-center-core.js`** (`cmp -s` MATCH with Obsidian `1.13.0`), accessible from Tools menu, Preferences, Batch Triage Workspace, and Preview Dialog.
  - **🎯 Research Objectives Matrix & Inline Authoring Studio:** Toggle activation for **Batch Queue**, **Preview**, and **Constellation**, save reloadable `#research-objective` Zotero notes with live drift dots, track deterministic corpus **Evidence Saturation** across `#ai-summary` & `#triage-tier-1..3` items, and author/version/fork objectives with Zotero Framework Sources + **`✨ Synthesize Framework Primer`** + **`👁️ Preview LLM Rubric`**.
  - **📦 Methodology Packs & Lossless Study Switcher:** Save Study Packs (`tpt-study-pack-v1`), switch studies from the Command Center or the **`📦 Study Pack…`** dropdown in `batch.xhtml`, and undo any switch via **10 rolling Auto-Snapshots** (`↩ Restore`).
  - **🎨 Taxonomy Palettes & Suite Registry (`Zotero.ResearcherSuiteRegistry`):** Compare named palettes against Zotero Taxonomy Note-Taker, PDF Triage, and future Zotero Constellation plugins with 1-click **`Broadcast →`**.
  - **📤 Colleague Share Kit (`.zip`), Co-Author Diff & Methods Boilerplate:** Package privacy-scrubbed 5-file **Colleague Share Kits** (`.zip`, `.md`, `.qdc`, offline OLED `#05070a`/Light/Print `.html` handout) via native `nsIFilePicker` + `IOUtils.write`, cherry-pick merge colleague diffs (auto-snapshotting prior state), and copy or save **Methods Transparency Boilerplate** as a `#methods-protocol` Zotero Note.

---

## Highlights From `v1.12.0` (Bidirectional REFI-QDA `.qdpx` / `.qdc` & Qualitative Coded-Excerpt `.csv` Bridge)

- **🔬 Bidirectional REFI-QDA 1.0 Project Export (`.qdpx`) & Codebook Export (`.qdc`):**
  - Export triaged Zotero PDFs and Notes directly into standards-compliant **REFI-QDA 1.0 (`.qdpx`)** archives (`xmlns="urn:QDA-XML:project:1.0"`) for institutional CAQDAS tools (**NVivo, ATLAS.ti, MAXQDA, and Taguette**) — packaged via a zero-dependency **pure-JS CRC-32 ZIP writer/reader** right inside byte-identical `triage-core.js`!
  - **Codebook & Lenses (`<CodeBook><Codes>`):** Maps every active Taxonomy Slot (`1..9`) plus optional Research Objective lenses into `<Code guid="..." name="..." isCodable="true" color="#HEX">` entries with `<Description>` populated from each slot's semantic rubric.
  - **Exact PDF Coordinates, Verbatim Offsets & Zotero Provenance:** Emits `<PDFSource>` + `<PDFSelection page="..." firstX="..." firstY="..." secondX="..." secondY="...">` directly from verified PDF.js `rects` alongside a companion `<TextSource>` verbatim transcript (so tools without PDF-rect support still import 100% of coded passages!), plus `<TextSource>` + `<PlainTextSelection startPosition="..." endPosition="...">` for triaged Zotero Notes, with `[AI]` / manual rationales and `zotero://` deep links preserved via `<NoteRef>`.
- **📊 Qualitative Coded-Excerpt Table Exporter (`.csv` / `.tsv`):**
  - Exports a strict RFC-4180 flat table (`Source_Title, Citekey, Year, Page, Slot_Num, Slot_Name, Slot_Hex, Code_Origin, Verbatim_Excerpt, Rationale_or_Memo, Provenance_URI`) via native file picker from both the **Batch Triage Workspace** and **Single-Paper Preview Dialog** — ready for R, SPSS, Excel, or reflexive thematic analysis.
- **📂 Import Colleague `.qdc` / `.qdpx` Codebooks Into Taxonomy Palette:**
  - Upgraded **Preferences → `📂 Import Shared Taxonomy (.md / .qdc / .qdpx)…`** to read colleague `.qdc` XML and `.qdpx` archives (supporting both STORE and RFC-1951 DEFLATE compression in pure JS) with a **slot-by-slot confirmation preview** and automatic sync to **[Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker)** (`tnt-palette-v1`), plus 1-click **`🔬 Export REFI-QDA (.qdc)`**.

---

## Highlights From `v1.11.0` (Standalone Interactive Advisor HTML Briefs & Grounded Defense / Viva Prep Q&A Decks)

- **🌐 Standalone Interactive Advisor / Committee HTML Brief (`.html` — Single-Paper & Batch):**
  - Generate a **100% offline, single-file interactive briefing document** (zero external CDNs, zero extra LLM calls) attached directly to Zotero items as `#ai-advisor-brief-html` (double-click in Zotero to open in any browser!) or exported for an entire batch via **`🌐 Advisor Brief (.html)`** in the Workspace footer.
  - Defaults to an **eye-safe OLED near-black canvas (`#05070a` page, `#0b0e14` surface, `#10141c` card, `#c2c7d0` soft prose, zero white flash)** with a **`☀️ Light / 🌙 Dark`** toggle and crisp light-paper **`@media print`** stylesheet.
  - Includes clickable true-color taxonomy slot filter pills with live counts, instant keyword search, collapsible verbatim quote drawers with printed pages, `[AI]` rationales, and clickable `zotero://open-pdf/...` deep links (gracefully optional for recipients without Zotero), a zoomable/pannable embedded pure-vector **SVG Visual Book**, and (in batch briefs) an **Executive Screening Summary Table** with 9-color sparkbars, Self-Audit badges, and an embedded **PRISMA Flow SVG**.
- **🎓 Verbatim-Grounded Defense / Qualifying Exam / Viva Prep Q&A Deck (`.md` + Anki `.tsv`):**
  - Builds targeted scholarly critique and recall flashcards across **4 doctoral defense archetypes**: *Operationalization & Construct* (`Slot 5`), *Methodological Scrutiny* (`Slot 6` + `Slot 2`), *Empirical Finding & Evidence* (`Slot 4`), and *Knowledge Gap & Committee Defense* (`Slot 7` + `🎯 Why It Matters`).
  - **Strict Provenance Grounding Guard:** Drops any Q&A card lacking a surviving verified Pass 1 `highlightId` and printed page label, backed by a **100% offline deterministic fallback** requiring zero LLM calls.
  - **Dual Export:** Attaches `#ai-defense-qa-md` + `#ai-defense-qa-tsv` child attachments (cleaned up cleanly by `🗑️ Clear Triage`) and offers 1-click post-batch **`🎓 Defense Q&A (.md)`** (Obsidian Spaced Repetition `#flashcards/triage`, `?` & `::`) and **`🎓 Anki Deck (.tsv)`** (5-column tab-separated HTML with `#tags column:4` and true-color dot badges) exports via file picker.

---

## Highlights From `v1.10.0` (Atelier Collector Themes, 5 Discipline Presets & Live Playground)

- **🎨 4 Unlockable "Atelier" Collector Visual Book Themes:** Press **`Alt+Shift+E`** (*Epoché!*) in Zotero or rapid-click any **`✨`** sparkle button 5 times (in Settings, Workspace, or Preview) to trigger a 1.5s prismatic shimmer and permanently unlock 4 museum-grade, WCAG contrast-verified themes across `.pdf` Visual Books, `.svg` Visual Boards, and 16:9 Seminar Slide Decks (synced automatically with Zotero Note-Taker and toggleable anytime in Settings):
  1. **📐 1890s Blueprint Cyanotype:** Prussian-blue drafting paper (`#0A2948`), architectural grid hairlines, corner tick marks, and crisp chalk-white ink.
  2. **📜 Illuminated Manuscript Parchment:** Warm archival vellum (`#F3E7CE`), deep sepia typography, rubricated margins, and gold-leaf objective medallions.
  3. **🟥 Swiss Bauhaus Grid:** High-contrast modernist zero-radius grid rules (`#111111`), geometric red/cobalt/yellow primary blocks, and bold typographic hierarchy.
  4. **🌃 Obsidian Synthwave:** Midnight indigo slate (`#0B0719`) with crisp cyan (`#00F0FF`) and magenta (`#FF2A85`) neon hairlines.
- **📚 5 Built-In Curated Discipline Methodology Packs (`📚 Browse Discipline Presets…`):** Accessible from **Tools → Taxonomy Triage: 📚 Browse Discipline Methodology Presets…**, Settings, the Stay-Open Triage Workspace, Preview Dialog, and Research Objectives Editor. Import **Both (Full Pack)**, **Objectives Only**, or **Taxonomy Only** across 5 zero-PII starter packs (9 tailored color slots + 2 pre-primed Research Objectives each):
  1. *🧠 Experimental & Cognitive Psychology*
  2. *🌿 Qualitative Phenomenology & Reflexive Thematic Analysis*
  3. *⚖️ Legal, Governance & Policy Analysis*
  4. *💻 Computer Science, AI & Human-Computer Interaction (HCI)*
  5. *🩺 Biomedical & Clinical Evidence Synthesis*
- **✦ Milestone Constellation Shimmer & Pure-WebAudio Studio Focus Chime:**
  - Completing your **10th, 50th, 100th, 250th, or 500th** triaged paper traces a 2-second golden constellation shimmer across the `✅ COMPLETE` workspace banner accompanied by a quiet rotating scholarly aphorism (dismissible and toggleable in Settings).
  - Optional **Pure-WebAudio Studio Focus Chime** synthesizes a warm 2-note Rhodes pentatonic chord (`C5+G5 -> E5+A5`, zero audio files, muted by default; click the `✅ COMPLETE 🔔/🔕` badge in the Workspace or `▶ Preview Chime` in Settings).
- **🧪 60-Second Live Playground & Unified Suite Health Strip:** Passive companion detector across Zotero Settings (`🟢/⚪ Note-Taker · PDF Triage · Obsidian Bridge`) with shared provider awareness and 1-click **`🔄 Sync Palette Across Suite`**.

</details>

---

## Features

| Feature | What it does |
|---|---|
| **Verbatim AI Semantic Highlighting for Zotero Notes ("Zing!" + Batch Notes)** | Brings your exact 9-color taxonomy directly to **Zotero Notes**. Right-click 1 or `2+` Zotero Notes (or drag notes onto the Workspace dropzone) → **✨ AI Semantic-Highlight Note(s)…** with a **Live Style Preview Box** rendered in your custom palette colors, or install **[Taxonomy Note-Taker `v1.10.0+`](https://github.com/Asstrole/zotero-taxonomy-notetaker)** for a 1-click **below-selection `✨ Zing` strip** inside Zotero's Note Editor. Supports **4 styling recipes** (**✨ Layered** in **Same-Color** or **⇄ Cross-Code**, **🖍️ Highlights**, **🎨 Text**, **🖊️ Underlines**), **`Sparse` / `Balanced` / `Thorough`** density, opt-in **`🔀 Layer Over Manual`**, citation/code/math/manual-highlight immunity, and lossless rollback. |
| **Zero External Dependencies** | Pure JavaScript using Zotero's built-in PDF.js text layer (`getPageData` primary + `getTextContent` fallback) and `Zotero.HTTP.request`. Zero Python, zero native binaries; works identically on Windows, macOS, and Linux. |
| **Dynamic Taxonomy Discovery & Suite Sync** | Automatically inherits your live custom hex colors, slot names, and semantic meanings from [Taxonomy Note-Taker](https://github.com/Asstrole/zotero-taxonomy-notetaker) when installed, or pushes any imported Discipline Preset across both Zotero plugins via 1-click **`🔄 Sync Palette Across Suite`**. |
| **Hard Verbatim Grounding & High-Recall Chunking** | Strips top/bottom running headers & page numbers from two-column PDFs, normalizes ligatures (`fi`/`fl`), curly quotes, soft hyphens, and line-wrap hyphens, skips pure References/Bibliography tail pages automatically, and matches each LLM quote against the PDF's actual text layer. Mis-paged quotes relocate automatically; any unverified quote is dropped. |
| **Standalone Visual Boards (`.svg`), Shareable PDF Books, 16:9 Slide Decks & 4 Atelier Themes** | Zero Obsidian required. Attach crisp, zero-overlap pure-vector **Shareable PDF Visual Books (`.pdf`, `#ai-visual-board-pdf`)** and/or **SVG Visual Boards (`.svg`, `#ai-visual-board`)** directly to parent items in **4 topologies** (**Scholarly Bento**, **Concept Hub**, **Research Flow**, and **`🎞️ Seminar / Committee Slide Deck`**, a paginated 5-slide 16:9 vector PDF) × **6 themes** (**Dark**, **Light**, plus 4 unlockable **Atelier Collector Themes**), with exact-hex vector circular dots (`<circle>` / `<span style="color: #HEX;">●</span>`). |
| **Living Literature Matrix (`.csv`), PRISMA Tiers (`#triage-tier-1..3`) & NotebookLM Packet (`.md`)** | Every screened paper receives an Objective-grounded **Auto-Reading-Tier** (`🔥 Tier 1 Full Read`, `⚡ Tier 2 Skim`, `💤 Tier 3 Parked` with rationale; optionally tagged `#triage-tier-1..3` on parent Zotero items). After any batch run, export 1-click **🗂️ Matrix (.csv)**, **📈 PRISMA (.svg)** vector screening summary card, and **📚 NotebookLM (.md)** flat synthesis packet strictly preserving `[p. X | @citekey]` verbatim anchors. |
| **Standalone Interactive Advisor HTML Brief (`.html`, `#ai-advisor-brief-html`)** | 100% offline single-file HTML brief (single-paper & full batch, zero extra LLM calls, zero external CDNs). Attaches cleanly to parent Zotero items or saves via file picker with OLED near-black `#05070a` default, `☀️ Light / 🌙 Dark` toggle, light `@media print` stylesheet, clickable true-color slot filters, instant search, collapsible verbatim quote drawers with `zotero://open-pdf/...` links, zoomable embedded SVG Visual Book, and batch PRISMA + sparkbar executive table. |
| **Defense / Qualifying Exam / Viva Prep Q&A Deck (`.md` + Anki `.tsv`)** | Generates verbatim-grounded critique & recall flashcards across 4 doctoral archetypes (*Operationalization*, *Methodological Scrutiny*, *Empirical Finding*, *Gap & Committee Defense*) with a strict grounding guard dropping any card missing a surviving `highlightId` + printed page number, plus a 100% offline fallback. Attaches `#ai-defense-qa-md` / `#ai-defense-qa-tsv` or saves combined batch decks as Obsidian Spaced Repetition `.md` (`#flashcards/triage`) and Anki `.tsv`. |
| **Bidirectional REFI-QDA (`.qdpx` / `.qdc`) & Coded Excerpts (`.csv`) Bridge** | Zero-dependency pure-JS REFI-QDA 1.0 archive builder & parser (STORE + RFC-1951 DEFLATE) exporting Taxonomy Codebooks, Research Objective lenses, verified PDF.js `<PDFSelection>` coordinates + companion verbatim transcripts, Zotero Note `<PlainTextSelection>` offsets, and `<NoteRef>` rationales for **NVivo, ATLAS.ti, MAXQDA, and Taguette**, plus RFC-4180 Coded Excerpts (`.csv`) via native file picker and `.qdc`/`.qdpx` colleague codebook import with confirmation preview. |
| **100% Offline Visual Boards (Zero AI)** | Click the **`🎨`** PDF Reader toolbar button or right-click any PDF/item → **🎨 Build Offline Visual Book (PDF / SVG) from Existing Annotations** to generate standalone PDF/SVG Visual Books from your manual PDF annotations with zero LLM calls. |
| **Source-Primed Research Objectives & 5 Built-In Discipline Presets** | Define reusable frameworks or novel working constructs (`⤢ Expand / ⤡ Compact`, `📋 Duplicate`, `📦 Archive / ♻️ Restore`), assign a **custom block color** per objective, attach **Zotero library articles or notes**, and click **✨ Distill Sources into Framework Brief**, or import any of the **5 Curated Discipline Methodology Presets** in 1 click. |
| **Unified Frosted-Glass Stay-Open Workspace & Full Batch Reports** | Single PDFs, multi-selections, notes, and collections launch into one non-modal stay-open **Triage Workspace** featuring **`+ Add to Triage…`**, drag-and-drop from Zotero, live **Provider / Model Switcher**, **Pre-Flight Estimator**, **crash-safe checkpointing & Resume**, **per-row 9-color stacked sparkbars**, **4-Card SVG Layout Preview Popover**, clickable **Self-Audit** & **PRISMA Tier** pills, **Milestone Shimmer**, **WebAudio Rhodes Focus Chime**, and auto-saved `#triage-report` notes. |
| **Strict Isolation & 1-Click Full or Highlight-Only Rollback** | Every AI highlight carries `#ai-first-pass`, summary notes carry `📊 AI Taxonomy Summary`, and Visual Books carry `#ai-visual-board-pdf` / `#ai-visual-board`. Use **🧹 Clear `[AI]` First-Pass Highlights Only** or **🗑️ Undo / Clear All Triage Assets…** anytime while leaving manual annotations, manual notes, and source PDFs untouched. |

![Taxonomy Triage Preview Dialog](docs/preview-dialog.svg)

---

## Bring Your Own Key (BYOK) & Privacy

- **Explicit Trigger Only:** PDF or note text is sent to your chosen endpoint **only** when you click **Analyze** or **Zing**. Offline Visual Boards, Discipline Presets, and the 60-Second Live Playground run 100% locally with zero network requests.
- **Three Provider Modes (+ Live `↻ Fetch Models`):**
  1. **Google Gemini API** (default `gemini-3.8-flash`, structured JSON schema output, thinking-part safe).
  2. **Anthropic Claude API** (`claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`).
  3. **OpenAI-Compatible / 100% Local Private LLM:** 1-click presets for **Local Ollama (`http://localhost:11434/v1`)**, **LM Studio**, **OpenAI**, **OpenRouter**, and **Groq** (leave API key blank for local Ollama/LM Studio so PDFs never leave your computer).
- **Credential Storage:** Zotero stores extension preferences in your local Zotero profile's `prefs.js`. Choose local Ollama or LM Studio if you prefer zero cloud API keys.

---

## Installation

1. Download `zotero-taxonomy-triage.xpi` from the [Latest GitHub Release](https://github.com/Asstrole/zotero-taxonomy-triage/releases/latest).
   - **Firefox users:** Right-click the `.xpi` asset link and choose **Save Link As…** so Firefox does not intercept it as a browser add-on.
2. In Zotero 7+, open **Tools → Plugins** → gear icon ⚙️ → **Install Plugin From File…**, and select `zotero-taxonomy-triage.xpi`.
3. Open **Edit → Settings → Taxonomy Triage** (macOS: **Zotero → Settings → Taxonomy Triage**), click **`📚 Discipline Presets…`** or **`🧪 Try 60-Second Live Playground`**, and configure Local Ollama or your BYOK key.

---

## Quick-Start Workflows

### 1. 60-Second Onboarding + Discipline Methodology Presets
1. Open **Edit → Settings → Taxonomy Triage** (or **Tools → Taxonomy Triage: 📚 Browse Discipline Methodology Presets…**).
2. Pick one of the 5 starter packs (*Psychology*, *Qualitative Phenomenology*, *Legal & Policy*, *CS/AI/HCI*, or *Biomedical*) and click **Import Both (Full Pack)** (automatically syncs your 9-slot palette with Zotero Taxonomy Note-Taker).
3. Press **`Alt+Shift+E`** (or click **`✨`** 5 times) to unlock the 4 **Atelier Collector Visual Book Themes** (*1890s Cyanotype*, *Illuminated Parchment*, *Swiss Bauhaus*, *Obsidian Synthwave*).
4. Click **`🧪 Try 60-Second Live Playground`** to test live coding immediately, or click the **`🎨`** toolbar button inside any annotated PDF to generate a 100% offline PDF/SVG Visual Book.

### 2. Stay-Open Collection Batch Triage → Matrix, PRISMA, HTML Briefs, Defense Q&A & REFI-QDA
1. Right-click any Zotero collection → **🧠 Taxonomy Triage: Batch Analyze Collection…** (or select `2+` items → **Batch Analyze N PDFs…**).
2. Choose your **Provider / Model** in the header, check your active **🎯 Research Objectives**, pick a **Layout** (`Scholarly Bento`, `Concept Hub`, `Research Flow`, or `🎞️ Seminar Slide Deck (16:9)`), optionally check **`🌐 Export Standalone HTML Brief (.html)`**, **`🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv)`**, and/or **`🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)`**, and click **▶ Start Batch**.
3. When the batch finishes (with optional Rhodes Focus Chime and Milestone Shimmer on your 10th/50th/100th paper), click **🗂️ Matrix (.csv)**, **📈 PRISMA (.svg)**, **📚 NotebookLM (.md)**, **🌐 Advisor Brief (.html)**, **🎓 Defense Q&A (.md)**, **🎓 Anki Deck (.tsv)**, **🔬 REFI-QDA (.qdpx)**, or **📊 Excerpts (.csv)** right in the Workspace footer.

---

## Interoperating with NVivo, ATLAS.ti & MAXQDA (REFI-QDA `.qdpx`)

Taxonomy Triage implements the open **REFI-QDA 1.0** exchange standard (`urn:QDA-XML:project:1.0` and `urn:QDA-XML:codebook:1.0`) inside byte-identical pure-JS `triage-core.js` with zero external libraries or system binaries — bridging Zotero 7 PDF/Note coding directly with institutional qualitative analysis software.

### Exporting Zotero PDFs & Notes to CAQDAS (`.qdpx` + `.csv`)
1. **From Single-Paper Preview Dialog:** Click **`🔬 Export .qdpx / .csv…`** directly in the action bar, or check **`🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)`** so the native file picker saves both files right after highlights and `zotero://open-pdf/...&annotation=...` links are written.
2. **From the Batch Triage Workspace:** Check **`🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)`** for automatic prompt on batch completion, or click **`🔬 REFI-QDA (.qdpx)`** and **`📊 Excerpts (.csv)`** in the post-batch footer at any time.
3. **Importing into Institutional Software:**
   - **NVivo 12/14/15:** *File → Open Project* (or *Import → Project*) → select **REFI-QDA Project (`.qdpx`)**. Your active Taxonomy color slots, Research Objective sub-codes, coded passages, and `[AI]` rationale memos import cleanly.
   - **ATLAS.ti 9/22/24:** *File → New → Import Project Bundle* → choose **QDPX (REFI-QDA Project)**.
   - **MAXQDA 2020/2022/24:** *Home → Open Project → REFI-QDA Project (`.qdpx`)* (or *Codes → Import Code System (`.qdc`)* for codebook-only sharing).
   - **Taguette:** Import the `.qdpx` archive directly — every PDF includes a verbatim companion `<TextSource>` transcript with exact `startPosition`/`endPosition` offsets alongside `<PDFSource>` coordinates so 100% of coded passages load cleanly.
   - **R / SPSS / Excel:** Open the accompanying **Coded Excerpts (`.csv`)** table (`Source_Title, Citekey, Year, Page, Slot_Num, Slot_Name, Slot_Hex, Code_Origin, Verbatim_Excerpt, Rationale_or_Memo, Provenance_URI`), complete with clickable `zotero://open-pdf/...` and `zotero://note/...` provenance URIs.

### Importing a Colleague's CAQDAS Codebook (`.qdc` / `.qdpx` → Taxonomy Palette)
1. Have your collaborator export their code system from NVivo, ATLAS.ti, MAXQDA, or Taguette as **REFI-QDA Codebook (`.qdc`)** or **REFI-QDA Project (`.qdpx`)**.
2. Open **Edit → Settings → Taxonomy Triage** and click **`📂 Import Shared Taxonomy (.md / .qdc / .qdpx)…`**.
3. Pick **🔬 Load `.qdc` / `.qdpx` / `.md` / `.json` File from Disk…** (or paste `.qdc` XML directly), review the **slot-by-slot confirmation preview** showing mapped `#HEX` colors, slot names, and descriptions (plus any overflow notice if > 9 top-level codes exist), and confirm. Imported slots conform to `tnt-palette-v1` and sync automatically with **Zotero Taxonomy Note-Taker** when installed.
4. Click **`🔬 Export REFI-QDA (.qdc)`** in Preferences anytime to hand your active Taxonomy Codebook + Research Objectives back to colleagues as a standalone `.qdc` file.

---

## Sample Output (`📊 AI Taxonomy Summary` Child Note)

```html
<h1>📊 AI Taxonomy Summary: Urban Commons &amp; Neighborhood Trust</h1>
<p><em>Verified highlights: 8 · Skipped: 1 · Pages scanned: 14 · Provider: openai (qwen2.5:7b)</em></p>
<p><strong>🎨 Visual Outputs:</strong> <a href="zotero://open-pdf/library/items/VB_PDF_KEY">📄 PDF Visual Book</a> · <a href="zotero://select/library/items/VB_SVG_KEY">🎨 SVG Visual Board</a></p>
<blockquote>
  <h2><span style="background-color: #5fb23630"><span style="color: #5FB236;">●</span> <span style="color: #5FB236">Green: Results, Findings, Assertions, Outcomes, Effects (3)</span></span></h2>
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
