# Changelog

## [1.32.12] - 2027-01-01

- Synced 17-way Visual Studio Guide catalog (api._rev = 5: new 4-tab Synthesis Matrix guide, upgraded Living Frontier, Bibliography Chaser & Suite Doctor guides) and updated GitHub README documentation.

## [1.32.11] - 2027-01-01

- Shared Zotero Avionics custom selector infrastructure (createZoteroAvionicsSelect / mountZoteroAvionicsSlots, zero native <select>/<menulist>), live Dark/Light overlay theme watcher, 4-Archetype de-pilling across Command Center & Radar, and 41-module in-suite Component Picker.

## [1.32.10] - 2026-12-31

- Guard cross-OS Windows linked-file attachmentFilename and IOUtils.exists calls across Command Center Assets, Share Kit .zip bundling, and modality page extraction against Zotero 11 PathUtils.filename NS_ERROR_FILE_UNRECOGNIZED_PATH throws.

## [1.32.9] - 2026-12-31

- Dual-Open ([Open | ⧉] & [Open Synthesis Note in Zotero | ⧉]) standalone window pop-out clusters across Command Center Assets & NotebookLM, 12-workspace L3 Synthesis Matrix Suite Menu integration, and Zero-Comment Study Chronicle Visual Peek.

## [1.32.8] - 2026-12-30

- Promoted global 📦 Package & Share console CTA (8 single-row domain tabs), 6-Bay Avionics Package Builder + live Qualitative Studio .qdc harvest, unified ProfD/QualitativeStudio fail-closed IRB loader, pre-scrub Executive Poster PDF, itemized 00_Contents.md Preview Guide, and Research Radar Ego-Graph pan/zoom HUD.

## [1.32.7] - 2026-12-30

- Added interactive Pop-Out Chart Lightbox, inline pan/zoom HUD, and one-click Share Kit vector chart staging in Zotero Command Center Analytics.

## [1.32.6] - 2026-12-29

- Avionics Suite Doctor (F4) pre-flight annunciator & rule headers, 18-repo Cockpit & Quick Palette Light-Mode parity, and Battery 05 fixes.

## [1.32.5] - 2026-12-29

- **Universal 2-Compartment `[🛒]` Atelier Cart Drawer (`🎁 Colleague Share Kit` | `📸 Diagnostic Snaps`):** Upgraded the top-right `[🛒 N]` header cart across all 17 UI plugins into a dual-compartment visual workbench with strict egress isolation, emerald-cyan Share Kit pulse cues, inline SVG/snippet previews, `👁️ Visual Peek` lightbox, pure-JS `.zip` export (`00_SHARE_KIT_MANIFEST.md`), fail-closed `IRB Shield` path & schema blocking, standalone cold-start operation without `Taxonomy Triage`, and bidirectional `Command Center → Share Kit` sync.

## [1.32.4] - 2026-12-29

- Wired native Zotero `Qualitative Studio` (`L1.5`) and `Evidence Loom` (`L3.5`) into Command Center Cockpit, Study Chronicle `↗ Open` stage launchers, Research Radar companion dock, `[Orb] Atelier` column, and 18-repo Zotero menus; fixed Zotero 11 `Research Radar` synchronous initial render, Item-Pane upward wheel scrolling (`overflow-x: clip`), and Zotero 11 `getSelectedLibraryIDs()` compatibility.

## [1.32.3] - 2026-12-29

- Hardened Zotero 11 & Flatpak/Wayland `obsidian://aporia-atelier` protocol launcher (`nsIHandlerInfo.launchWithURI` with `docShell` Wayland activation context, `clearMozillaVariables()`, active-vault routing without stale Note-Taker vault hijacking, and launch confirmation toast).

## [1.32.2] - 2026-12-29

- Upgraded `[Orb] Atelier` column (`AO` Organon pill, right-click Reading Tier switcher, auto-uncollapsing Research Radar, batch actions, and full `L0 → L5` Zotero + Obsidian submenus) plus complete 14-stage `L0 → L5` Zotero main menu (`Qualitative Studio`, `Evidence Loom`, `Zotero Desk`, `Synthesis Matrix`, `Vault Fleet Sync`, `YAML Property Map`).

## [1.32.1] - 2026-12-28

- Native `[Orb] Atelier` Zotero Item-Tree column header, optional `22px` bottom status bar & smart-sorted L0-L5 Violet Orb menu, two-tone Violet/Cyan `APORIA ATELIER COMMAND CENTER` header, `🔧 Run Handyman Sweep` yellow-orange launcher, and multi-hop Dark/Light Item-Pane refresh.

## [1.32.0] - 2026-12-25

- **Zotero 11 (`Firefox 153 ESR`) Compatibility, Multi-Window Active-Pane Resolution, Active Reader Page Telemetry & `Original Date` Write-Back (`2026-12-26`):** Bumped `strict_max_version` to `"11.*"`, migrated `bootstrap.js` and `ensurePipelineGuideLoaded` to `Services.scriptloader.loadSubScriptWithOptions(..., { allowUnsafeURL: true })` (with Zotero 7 fallback), resolved active Zotero 11 multi-window (`Ctrl+N`) and multi-tab (`Ctrl+T`) panes via `Zotero.getActiveZoteroPane()` and `zp.document?.defaultView`, enriched `/aporia-atelier/selection` with `zotero_version` and live `active_reader_pages` from `Zotero.Reader._readers`, and whitelisted `originalDate` + `citationKey` in `/aporia-atelier/sync-write` `patch-item` with `Extra: Original Date:` schema fallback (`144` offline assertions across `10` test files).
- **`SyncWriteEndpoint` v2 (`23` Capabilities), Fail-Closed Share Kit `.zip` IRB Scrubbing, Privacy Veil & Zero-`DeadObject` Lifecycle Hardening (`2026-12-26`):** Expanded `/aporia-atelier/sync-write` to v2 (`create-collection`, `rename-collection`, `delete-collection`, `create-item`, `add-by-identifier`, `import-text`, `trash-item`, `restore-item`, `trash-note`, `attach-uri`, `attach-file`, `rename-attachment`, `get-tag-colors`, `set-tag-color`, `rename-tag`, `delete-tag`, standalone `upsert-note`, and `Zotero.ItemFields`-validated bibliographic `patch-item` with `relationsAddKeys`/`relationsRemoveKeys`), enforced fail-closed punctuation-variant IRB scrubbing across Share Kit `.zip` entries/filenames, veiled open PDF Reader frames/tabs and Command Center tables during `📸 Snap`, fixed `source-picker.xhtml` badge spacing and Command Center `Ctrl+1..9` / Light-Mode guides, pruned dead Gecko wrappers in `SuiteRegistryAdapter` and `pipeline-guide-zotero.js` (`pagehide` teardown before `Cu.nukeSandbox`), and guarded Zotero `10+` `ItemTreeManager` column registration (`142` offline assertions across `9` test files).
- **Precision-Instrument UIX, Unified Zotero `7–10` `:root` Light/Dark Headers, Sticky `Apps ▾` Floating Docks & `110+`-Selector Capture Cart v2 (`2026-12-25` Public Beta):** Shipped recessed dark-slate `48×30` inline-`<svg>` `Research Radar` Item-Pane header with `Apps ▾` / `Apps ▴` sticky ON/OFF floating companion bar & live Light-Mode theme refresh, title-adjacent workspace `Apps ▾` sticky toggle, `Batch Triage` `L2 TRIAGE` micro-pill under `76×46` Bento, corporate-creator byline support, 8-Lamp `Study Chronicle` LED strip + active study header, recessed `PRE-FLIGHT DOSSIER` bezel, fail-closed IRB scrubbing across all 6 external exporters & `:23119` endpoints (with pre-fold `__proto__`/`constructor`/`prototype` key guards in `8`-way `irb-shield-core.js`), Zotero 10 Feed/top-level-PDF guards, `auto`-theme `matchMedia` live Gecko `10.0.10` sync, and WCAG AA Light-Mode `command-center.css`/`batch.css`/`objectives.css`/`source-picker.css`/`preview.css` inks; standardized `76×46` dialog & `48×30` inline-`<svg>` Item-Pane Bento headers (`:root` selectors matching all `17/17` `<window>`/`<vbox>` `.xhtml` documents, condensed ALL-CAPS stage-colored titles, micro `L0–L5` stage pills under Bento graphics, workspace nav docks, narrow `~315px` zero-clipping layout, `@media (prefers-color-scheme: light)` WCAG AA parity, `[BETA]` badge, `2px` `:focus-visible` outlines, `@media (prefers-reduced-motion: reduce)`), Gecko compartment-safe ES6 `Proxy` `Zotero.AporiaCaptureCartStore`, and Capture Cart v2 (`110+`-selector live `.aa-zdoc-privacy-veil-active` veil, `⚠️ Unredacted` AA badge + batch `✨ Smart Black-out (N)`, `⊞ 2-Col` Grid, `▲/▼` reorder, `aporia-irb-shield-v1` upload blocking, and Markdown breakout neutralization).
- **Wave 2 IRB Shield, `:23119` Bridge, Zotero `7–10` Lifecycle & UI Parity Hardening (`Battery 02`):** Fixed `pickQualitativeQdcForShareKit` IRB schema/Windows-path/XML-escaping & added fail-closed `irb-shield-core.js` protection across all 10 cloud `callLLM` calls (`extensions.taxonomy-triage.irb.keyPath`); fixed `clearAllTriage` `isGroupClear` crash + strict AI-summary check + recoverable Trash (`deleted = true`); added AI-only guarded `delete-note` + strict `libraryScope`/`feed`/`filesEditable`/EPUB+HTML `sortIndex`/`annotationPosition`/`dc:relation`/`Referer` validation to `SyncWriteEndpoint`; fixed `PreferencePanes.register`, live `consolidateMenus` pref observer, 9× Zotero 7 `FilePicker` fallbacks, read-only group/Reader guards, `SuiteIntelEndpoint` group URI prefix, portaled `#tpt-layout-popover`, `popupshowing` teardown, `objectives.css`/`source-picker.css`/`preview.css` Light-Mode & `.aa-zcart-icon-btn` fixes, and Handyman/CC overlay `[BETA] [🛒] [🩺]` parity (`Public Beta`).
- **Pre-Launch Triage Studio Overhaul, Context-Menu Parity, Inline-SVG Research Radar & Bridge Hardening (`Battery 01`):** Aligned Zotero Desktop ↔ Zotero Desk right-click menus & Item-Tree Reading Tier setter; upgraded Item-Pane `Research Radar` with inline Dark/Light reactive `<svg>` Bento/Orb headers and single-row `.tpt-zradar-chron` LED strip; redesigned Triage Studio with auto-growing/draggable `Research Objectives` & clamped `Layout` (`👁`) popover; upgraded Command Center with 6-folder Colleague Share Kits (`/06_Study_Chronicle/`) & zero-unzip `.zip` Chronicle loading; hardened `:23119` `/suite`, `/selection`, and `/sync-write` (lowercase `#rrggbb` `annotationColor`, `Origin`/`Host`/`2 MiB` caps, allowlist HTML sanitizer); and shipped 5-tab `Triage` + 4-tab `Objectives` + 10-tab `Command Center` + 4-tab `Radar` Dark/Light SVG Visual Studio Guides (`Public Beta`).
- **Study Chronicle (`L0 → L5`) & Unified Sidebar UX**: Added end-to-end `Study Chronicle` running reporting, pinnable run memory, surgical sync-zone Overall & Single-Level (`Study L0.md`..`L5.md`) Markdown saves, read-only `Inspect` vs. `Make Active` rollback safety, `🟢/🟠/⚫` project status lights with Library Sentinel `auto/on/off` staleness watch, toggleable Cross-App Zotero ↔ Obsidian sync, default-ON per-vault Study Chronicle isolation in Vault Fleet Sync, bold Orb-violet `?` help icons, Stethoscope Suite Doctor icons, and narrow-sidebar wrapping headers.

### Added
- **Local 2-Way Write Bridge (`POST /aporia-atelier/sync-write`):** Added localhost-only transactional write-back endpoint for Obsidian **Zotero Desk** (`ping`, `create-annotation`, `update-annotation`, `delete-annotation`, `upsert-note`, `upsert-obsidian-link`, `patch-item`) with `Zotero-Allowed-Request: 1` CSRF check, read-only Group Library `403` guard, `obsidian://` URI enforcement, XSS HTML sanitization, and clean `onShutdown()` teardown (advertised in `/aporia-atelier/suite`).
- **Native Zotero `Aporia Atelier` Item-Tree Column (Auto-Enabled on Install):** Clickable 1-click `Triage`, `VB`, `NLM`, `CON`, `PRV`, and instant mousedown `•••` suite pills directly inside Zotero's center item list, sortable by suite completion rank.
- **Unified `Aporia Atelier ▸` Menu Consolidation Bus & `Ctrl+Shift+K` Quick Command Palette:** Keyboard-first command palette spanning all 6 Zotero suite plugins.
- **Adaptive Cloud Chunking (`7 pp / 28k`), Semantic Slot Overlap Hint & IRB Share Kit Guard:** Balanced 9-slot discovery across long journal articles, zero-clipping dialog headers, and `_IRB_Key_Local_Only` leak protection.
- **Cockpit Sync Bridge Modal, Handyman Live 2-Way Sync Parity, Per-Plugin Settings & Narrow Sidebar Containment:** Added first-class **`⇄ Live 2-Way Sync & Local Bridge`** diagnostics and 1-click **`🔧 Enable Zotero Local API`** / **`⇄ Open Sync Bridge`** repairs to Zotero Handyman's Workbench (scanning `#obsidian-lit-note` / `#zotero-desk` notes and verifying `/aporia-atelier/sync-write` + `/aporia-atelier/suite` endpoints), added a branded `⇄ Sync Bridge` modal and `⚙️ Settings` buttons for every installed Zotero companion in Cockpit, cached Item-Tree suite signals (`suiteSignalsCache`), fixed cross-plugin launchers, contained Research Radar `inline-size` so the top-right Orb never clips in narrow Zotero sidebars, and added GitHub Actions CI.
- **Batched Plural Zotero Async Scans, Deterministic Offline 9-Slot Triage & Chromatic Matrix Core (`taxonomy-triage.js`, `triage-core.js`, `command-center-core.js`):** Replaced sequential per-item `Zotero.Items.getAsync(id)` loops in corpus saturation and asset scans with batched plural `Zotero.Items.getAsync(idsArray)` calls, and synced `runDeterministicOfflineTriage`, decimal-safe sentence splitting, and `computeNineSlotObjectiveMatrix`.


## [1.31.0] - 2026-12-21

- **Unified `Aporia Atelier ▸` Cascading Menus & `/aporia-atelier/suite` Loopback Endpoint:** Consolidates installed Zotero suite tools under clean `Aporia Atelier ▸` submenus in Tools, Item, and Collection menus and serves read-only suite health, 9-slot palette, Research Objectives, and coded PDF segments over loopback HTTP for `aporia-atelier-mcp v1.1.0`.
- **Unified `54×33` Research Radar Item-Pane Card & `28×28` Dialog Corner Seals:** Matched compact Item-Pane header geometry across all 4 docked Zotero plugins and added the redundant `28×28` (`22px` emblem) top-right corner badge across Command Center, Batch, Preview, Objectives, Source Picker, and Settings.

## v1.30.0 · 2026-12-21

- **FSRS-4.5 Spaced-Repetition Scheduler & Zero-CLI SQLite 3 Anki `.apkg` Export (`triage-core.js`, `taxonomy-triage.js`, `preview.*`):** Added pure-JS FSRS-4.5 card scheduling metadata and a zero-dependency SQLite 3 B-tree (`collection.anki2` + PKZIP `.apkg`) generator (`Aporia Atelier::Defense Prep` deck, `PRAGMA integrity_check === "ok"`) alongside `.md` and `.tsv` exports.
- **Loopback `/aporia-atelier/selection` Endpoint, SRT Speaker Underscore Support & Unified Bento Dialog Branding:** Registered `Zotero.Server.Endpoints["/aporia-atelier/selection"]` for out-of-the-box `aporia-atelier-mcp` live selection queries, preserved underscored speaker labels (`Curator_A:`) in SRT transcripts, and mounted Sky-Blue Bento SVG + clean non-emoji titles + clickable Aporia Atelier marks across `command-center.xhtml`, `batch.xhtml`, `preview.xhtml`, `objectives.xhtml`, and `source-picker.xhtml`.

## v1.29.0 · 2026-12-21

- **Pure-JS Full-Text NotebookLM Compiler (`command-center-core.js`, `command-center.js`, `taxonomy-triage.js`):** Synced byte-identical `command-center-core.js` with Obsidian `1.32.0`; added `hydrateZoteroItemsForFullTextNotebookLM()`, multi-bundle picker export, and **`⚡ Highlights Only` / `📖 Full-Text (350k Chunked)`** depth pills in Tab 7.
- **Full-Modality Ingest Adapters, Scanned-PDF Fallback & Cross-Lingual Mode (`triage-core.js`, `taxonomy-triage.js`, `prefs.js`, `preferences.xhtml`):** Synced byte-identical `triage-core.js`; added `extractModalityPages()` supporting EPUB, Zotero HTML Snapshots, `.vtt`, `.srt`, and Whisper JSON; opt-in `scannedPdf.fallback` (`skip` / `vision` / `ocrmypdf`); and Cross-Lingual `outputLanguage` + `[Gloss]` preferences keeping every `quote` strictly verbatim in the source language.

## v1.28.5 · 2026-12-21

- **Clickable Research Radar `Aporia Atelier` Seal (`addon/content/taxonomy-triage.js`):** Upgraded `.tpt-zradar-aa-mark` from a static `<span>` to a clickable `<button>` opening Command Center.
- **Layer 2 Naming Invariant Cleanup (`addon/content/taxonomy-triage.js`):** Updated the 60-Second Quick Start dialog heading to `"TAXONOMY TRIAGE — 60-SECOND QUICK START"`.

## v1.28.0 · 2026-12-20

- **Closed-Loop Layer 4 Provenance & Suite Health Parity (`addon/content/command-center.js`, `addon/content/taxonomy-triage.js`):** Added always-visible **`🛡️ Audit Claims & Quotes`** button in NotebookLM Studio Step 3 routing synthesis text/notes to `Citation Provenance Auditor`, made Research Radar audit health badges clickable to launch Layer 4 verification, updated `"PDF Triage"` label to **`Taxonomy Triage`**, and added `Provenance` + `Library Sentinel` to `getSuiteHealthStatus().companions`.

## v1.27.0 · 2026-12-20

- **Research Radar V2 — Bento Logo Header, Unified Core Parity & Interactive Item Pane (`command-center-core.js`, `taxonomy-triage.js`, `addon/content/icons/logo-radar.svg`, synced with Obsidian `1.27.0`):**
  - **Bespoke 76×46 Bento Logo:** Added `addon/content/icons/logo-radar.svg` (teal-cyan radar scope hub beaming into mini Ego-Constellation and 9-color ribbon tiles with adaptive light/dark CSS) matching `logo-handyman.svg` and `logo-time-machine.svg`, rendered at the top of the Zotero Item Pane Research Radar section.
  - **Signal & Metadata Fixes:** Enabled Radar when selecting child notes (`isNote() && parentID`), sorted candidate `#ai-summary` notes newest-first, switched summary blockquote and PDF annotation color mapping to fuzzy slot matching (`matchColorOrClassToSlot`) with `#7E8386` neutral-gray filtering, extracted `abstractNote`/authors/year/publication/DOI/Thesis/Methods/Open Gaps/audit health, detected linked Visual Book attachments, passed `notebookLMLedger` for sync status, and subscribed refreshes to `ResearcherSuiteRegistry.onChange`.
  - **Interactive Item Pane Expansions:** Added pre-triage Objective Screening on untriaged items, Audit Health & Objective Drift badges, `SUM · VB · NLM · CON` Coverage strip, collapsible Thesis/Methods/Gaps peek, clickable proportional 9-color ribbon + inline Quote Evidence Drawer with 1-click Copy Citation, Edge-Kind filter pills + `Show All (N)` (up to 8 nodes with clean top/bottom selected halo clearance), `‹ 1/N ›` stepper + ArrowLeft/ArrowRight navigation, Pivot pill, Copy Pair, and `📄 Summary` selection button.
  - **Post-Audit Hardening:** Preserved explicit Slot 9 white `data-tnt-ai="1"` inline marks in shared `extractRadarDocumentSignals`, added `Show All (N)` toggle parity to the Zotero Item Pane filter bar, and tuned `renderMiniEgoConstellationSVG` vertical clearance so selected top/bottom node halos never touch their label pills.

## v1.24.4 · 2026-12-19

- **Draggable Horizontal Dividers in All Stacked Views (`command-center.{js,css}`, synced with Obsidian `1.24.4`):**
  - Added draggable horizontal grab dividers (`.tpt-cc-resizer.is-horizontal`, `cursor: row-resize`, double-click to reset) across all three stacked (over/under) split-pane views: **Share & Diff → Package Builder** (`Available Library` ↔ `In This Share Kit`), **Research Assets** (`Assets Table` ↔ `Share Kit Cart`), and **Objectives** (`Objectives Matrix` ↔ `Authoring Studio`).

## v1.24.3 · 2026-12-19

- **Suite Cockpit — Full-Height Plugin Table & Section Hierarchy (`command-center.{js,css}`, `taxonomy-triage.js`, synced with Obsidian `1.24.3`):**
  - **Fixed Plugin Table Collapse on Shorter Windows:** Added `flex-shrink: 0` on `.tpt-cc-body-scroll > *` and `flex: 0 0 auto` on `.tpt-cc-body-scroll > .tpt-cc-table-wrap` (with `scrollbar-width: thin`, `overscroll-behavior: contain`, and bottom padding) so the Cockpit plugin matrix renders every plugin row at full height instead of squishing inside the flex column, scrolling cleanly when needed.
  - **Promoted Plugin Matrix Above Team & IRR:** Moved the **Zotero Aporia Atelier Plugin** table above **Team & IRR · Shared Zotero Group** so every suite plugin is immediately visible on open, and bumped the default Command Center dialog dimensions slightly (`1240×860`).

## v1.24.2 · 2026-12-19

- **Suite Cockpit — Vault Fleet Sync Companion Row (`taxonomy-triage.js`, `command-center.js`, synced with Obsidian `1.24.2`):**
  - Added **Vault Fleet Sync (Obsidian)** (`Multi-Vault`, `○ Obsidian Companion`) to the Command Center **Cockpit** plugin table with a direct **`↗ GitHub`** quick action so multi-vault Obsidian + Zotero researchers can discover and sync their Aporia Atelier setup across vaults.

## v1.24.1 · 2026-12-19

- **Snapshot Time-Machine Header Naming, Grid Scroll Parity & Archived Diff Clarity (`command-center.{js,css}`, synced with Obsidian `1.24.1`):**
  - **Clearer Non-Destructive Header Button Label:** Renamed `↩ Restore Snapshot (N)` → **`↩ Time-Machine… (N)`** so the `…` ellipsis clearly indicates opening the inspection dialog rather than executing an immediate rollback.
  - **Archived Pill in Objectives Diff:** Added a subtle muted `archived` badge on archived objective rows inside `OBJECTIVES DIFF`.
  - **Explicit Grid Row Sizing Parity:** Added explicit `grid-template-rows: minmax(0, 1fr)`, `flex-shrink: 0`, and `overscroll-behavior: contain` on Snapshot Time-Machine panes for rock-solid scrolling across all window heights.

## v1.24.0 · 2026-12-19

- **🕰️ Snapshot Time-Machine Modal, Tab Hierarchy Reorder, Compact Assets Table, Cart Polish & Visual Audit Fixes (`command-center-core.js`, `command-center.{js,css}`, `taxonomy-triage.js`, synced `cmp -s` with Obsidian `1.24.0`):**
  - **Snapshot Time-Machine & Before/After Rollback Inspector Modal + Dismissible Banner:** Clicking `↩ Restore Snapshot (N)` (header or Study Packs tab) or `🔍 Inspect / Restore` in the rollback tray now opens a modal overlay instead of restoring silently. Displays the explicit Safety Guarantee callout, chronological timeline with 9-dot palette ribbons, live before/after diff preview (`computeSnapshotRollbackDiff`: palette slots, `+ Added` / `- Removed` / `↻ Armed/Disarmed` / `✎ Modified` / `✓ Unchanged` objectives, Active Study Pack diff), **`📸 Save Manual Snapshot Now`**, **`🗑️ Delete Snapshot`**, and automatic `"Before restore: <label>"` pre-restore safety snapshots (`restoreWorkspaceSnapshotWithSafety`). Added a crisp right-aligned **`×` Dismiss** button on the top status banner so notifications never stay pinned across tabs.
  - **Workflow Progression Tab Order:** Reordered the 8 Command Center tabs (`COMMAND_CENTER_TAB_ORDER`) to `Cockpit · Team & IRR` → `Palettes` → `Objectives` → `Study Packs` → `Research Assets` → `NotebookLM Studio` → `Share & Diff` → `Analytics & Posters` while keeping `objectives` as the default opening tab.
  - **Compact Research Assets Table & Visual De-Weighting:** Shortened `Published` column header to `Yr.` (tooltip `"Publication Year"`), stacked `Linked / Outputs` onto two tight lines, stacked `Visual Book` output pills onto two lines, added `formatCompactAssetDate` (`YYYY-MM-DD` → `MM-DD-YY` with full ISO tooltip/`aria-label`), and relaxed bold weights across parent paper titles, row action buttons, `Collapse Cart`, and `Stacked` / `Side-by-Side` controls.
  - **Share Kit Cart Drawer Polish & Overflow Fixes:** Bounded `.tpt-cc-cart-staged-list` so staging many items never pushes `WORKSPACE INGREDIENTS` off-screen, unbolded staged titles and ingredient pills, and expanded vertical breathing room in the ingredient grid and footer actions.
  - **Share Builder & Palette Studio Visual Audit Fixes:** Prevented `+ Add` button wrapping (`white-space: nowrap; flex-shrink: 0; min-width: 58px`), eliminated blank void below `Available Library` via flex column stretching, aligned `Top/Bottom` inline with `Source` / `Format` controls, and fixed 1-line clamp overflow on Palette Studio card descriptions (`.tpt-cc-slot-card` / `.tpt-cc-editable-desc`).

## v1.23.0 · 2026-12-19

- **🎛️ Command Center V2.5 — Assets Workbench, Live Share Kit Cart, Dedicated Analytics & Dual-Pane Share Studio (`command-center-core.js`, `command-center.{js,css}`, `taxonomy-triage.js`, synced `cmp -s` with Obsidian `1.23.0`):**
  - **Clean 8-Tab Split (`Research Assets` & `Analytics & Posters`):** Separated `Assets & Stats` into a dedicated full-viewport **`🗂️ Research Assets`** workbench (locked bulk selection action bar, sticky `<thead>`, vertically stacked 2-row row actions, **`✓ Select Latest Only`**, zero charts stacked above the table) and a dedicated **`📊 Analytics & Posters`** telemetry studio (5 KPI cards, recessed `CHART VIEWS` tray, 8 vector SVG/PDF charts, exports, and **`+ Stage Poster / Brief in Share Kit`**), each with bespoke dark/light Bento SVG banners.
  - **Global Live `🎁 Share Kit Cart` & Collapsible Resizable Right Drawer:** Added a persistent cross-tab cart with a glowing header counter badge (`🎁 Share Kit (N)`), plus a collapsible, resizable right Cart Drawer in `Research Assets` (draggable splitter with double-click reset, slim collapse rail, `⬓ Stacked` / `◫ Side-by-Side` toggle, live staged asset chips, workspace ingredient pills, Privacy Pre-Flight status, **`📦 Export .zip`**, **`✉️ Export & Draft Email`**, and **`Open Full Share Studio →`**).
  - **3-Sub-Tab `🎁 Share & Diff` & Dual-Pane Transfer Studio:** Split `Share & Diff` into recessed sub-tabs (`📦 Package Builder`, `🔀 Co-Author Diff & Merge`, `📝 Methods Boilerplate`). `Package Builder` features an always-visible resizable Dual-Pane Transfer Studio (Left/Right ↔ Top/Bottom toggle), fixed saved-pack counting (replaced broken `getSavedStudyPacks` call with `getSavedPacks()`), individual `×` / `Clear All`, and a collapsible live `.zip` Contents Tree Preview (`/01_Codebook/` through `/05_Analytics/`).
  - **One-Click Share Kit Recipes:** Added `🎓 Advisor Update`, `🤝 Co-Coder IRR Onboarding`, `📚 Peer-Review Methods Supplement`, and `🗂️ Custom Bundle` presets (`SHARE_KIT_RECIPES` / `applyShareKitRecipe`).
  - **Study Coverage Micro-Indicators & Quick Peek:** Added deterministic 4-chip coverage indicators (`VB · REP · NLM · CON`) with tooltips on grouped study rows plus a lightweight **`👁` Quick Peek** overlay showing study metadata, linked assets, and instant open/stage actions.

## v1.22.0 · 2026-12-18

- **🎛️ Command Center V2.4 — Study-Grouped Assets, Recessed Sub-Tab Trays, Comprehensive Share Kits & Save ALL Prompts (`command-center-core.js`, `command-center.{js,css}`, `taxonomy-triage.js`, synced `cmp -s` with Obsidian `1.22.0`):**
  - **Restored Study-Name Grouping & Toggleable `Published` Year Column (Tab 6):** Extracts parent study publication years from Zotero parent items (`year`/`date`), displays clean parent study names in `Group by Study Run`, stacks `Linked Outputs` + `(Click to Open)` onto two tight header lines, adds a **`📅 Published Col`** toggle, and supports `Sort: Study Name (A–Z)` / `Published (Newest/Oldest)`.
  - **Consistent Recessed Tab Trays (Tabs 6 & 7):** Restyled Tab 6 Asset Categories and Tab 7 NotebookLM 8-Template selectors into dark-gray recessed bottom-bordered tab trays matching `CHART VIEWS`.
  - **1-Click `📚 Save ALL Prompts (8)` (Tab 7):** Exports all 8 live context-aware NotebookLM prompts into one Markdown file in a single click.
  - **Comprehensive Share Kit Builder & Seamless Email Flow (Tab 4):** Added options to bundle **All Saved Study Packs**, **All 8 NotebookLM Prompts**, and **Selected Research Assets / Triaged Studies** (searchable picker synced with Tab 6 + **`📤 Add to Share Kit`**); **`✉️ Export Kit & Draft Email`** exports the `.zip`, highlights it in your file manager for 1-drag email attachment, and launches a pre-filled `mailto:` draft.
  - **Hover Outline Parity:** Added matching purple accent hover outline on the header **`🌌 Constellation`** button.

## v1.21.1 · 2026-12-18

- **🎛️ Tab 6 Dual Left Drawer Rail (Charts & Assets) + Layout Controls (`command-center.{js,css}`):**
  - Added an always-visible dual vertical left Drawer Rail (`◀`/`▶ Charts (8)` & `◀`/`▶ Assets (N)`) plus matching toolbar controls (`◧ Collapse Charts`, `◧ Collapse Assets`, `◫ Side-by-Side` / `⬓ Stacked View` with draggable splitter) so either the 8-Chart Analytics Gallery or the Research Assets Table can collapse to give the other 100% full-screen space (matching Tab 1 Objectives).
  - Styled Excalidraw Visual Book type badges cleanly as **`EXCAL`** in rose-violet.

## v1.21.0 · 2026-12-18

- **🎛️ Command Center V2.3 — Stacked-Default Studio, Always-Visible Left Drawer Rail, Color-Coded Asset Types & Visual Polish (`command-center.{js,css}`, `taxonomy-triage.js`):**
  - **Tab 1 Objectives Studio Defaults to Stacked View with Zero Gap & Always-Visible Left Drawer Rail:** Clicking `+ New Objective` or `Edit` now opens in Stacked View by default (keeping the full Objectives table visible directly above the editor with zero empty gap), paired with an always-visible slim left vertical drawer rail (`◀` / `▶ Objectives (N)`) to collapse or expand the table in one click in both Stacked and Side-by-Side modes.
  - **Tab 6 Assets Sub-Item Hierarchy & Tight Color-Coded `Type` Column:** Kept expand chevrons (`▸`/`▾`) and sub-item branch ticks (`↳`) strictly inline beside long titles, visually differentiated nested sub-item rows (soft tinted surface, left cyan guide bar, softer text, no redundant parent caption), and moved file formats into a tight color-coded **`Type`** column (`PDF`, `SVG`, `HTML`, `MD`, `NOTE`, `CSV`, `QDPX`) right beside **`Linked Outputs`**.
  - **Full-Tab Visual Audit Polish:** Fixed `? Visual Guide` button two-line border overlap (`white-space: nowrap`), tightened tab padding so all 7 tabs fit cleanly on one horizontal row, widened search inputs so placeholders never clip, added bottom clearance on Tab 3 Palette Studio cards, kept Tab 1 objective accent dots inline beside long titles, and formatted Tab 5 Cockpit's non-numeric status pill cleanly (`✓ Configured` instead of `✓ vconfigured`).
  - **In-Process `zotero://` URI Guard (`taxonomy-triage.js`):** Internal `zotero://open-pdf/...` and `zotero://select/...` URIs now resolve strictly in-process via `Zotero.Reader.open()` / `ZoteroPane.selectItem()` rather than calling `Zotero.launchURL()`, preventing Flatpak/Linux portal re-entry hangs.

## v1.20.1 · 2026-12-18

- **🐛 Hardened Constellation Launch, Uninstall Lifecycle & Tab 5 Cockpit Parity (`bootstrap.js`, `taxonomy-triage.js`, `command-center.js`):**
  - Wrapped `bootstrap.js` `shutdown()` in `try / catch / finally` so uninstall/disable/upgrade always removes `Zotero.TaxonomyTriage` and destroys `chromeHandle`.
  - Upgraded `isConstellationInstalled()` and `openConstellationWorkspace()` to verify `chrome://taxonomy-constellation/content/constellation.xhtml` resolves in `nsIChromeRegistry` and its backing `.xpi` exists on disk before launching, preventing ghost references from opening a blank `"Zotero"` `about:blank` dialog and showing a clear reinstall/restart prompt instead.
  - Anchored Constellation launches from Command Center to `Zotero.getMainWindow()` and made the header **`🌌 Constellation`** button strictly follow `api.isConstellationInstalled()` (auto-refreshing if unreachable).
  - Updated Tab 5 Suite Cockpit's **Zotero Taxonomy Constellation** row to remove the stale `"(future Zotero companion)"` label and expose live **`🌌 Open Synthesis Canvas`**, **`🧪 60s Demo Corpus`**, and **`⚙️ Preferences`** quick actions when installed.

## v1.20.0 · 2026-12-18

- **🐛 Fixed Zotero Startup Bytecode Cache Blank Pages & Constellation Launch (`bootstrap.js`, `taxonomy-triage.js`, `command-center.js`):**
  - Appended version cache-busting query tokens (`?v=<version>`) to every `Services.scriptloader.loadSubScript()` call and notified `startupcache-invalidate` on install/upgrade/downgrade so Gecko's `startupCache` never serves stale bytecode across manual or in-place `.xpi` upgrades.
  - Added defensive guards around Bento page banners and tab body renderers so Command Center never renders a silent blank screen.
  - Fixed `openConstellationWorkspace()` to pass the expected `{ parentWin }` options object to `Zotero.TaxonomyConstellation.api.openConstellationWindow()`, and ensured the **`🌌 Constellation`** header button renders whenever Taxonomy Constellation is installed.
- **🎛️ Command Center V2.2 & Batch Note Style Parity (`command-center-core.js` & `test/command-center.test.js` synced `cmp -s` with Obsidian `1.20.0`, `command-center.{js,css}`, `batch.{xhtml,js,css}`):**
  - Made the Pop-Out Authoring Studio modal resizable (`resize: both`), added matching **`⤢ Pop Out`** resizable editor overlays for **Methods-Section Transparency Boilerplate** and **NotebookLM Prompt / Synthesis**, moved **`🧬 Fork`** and **`📦 Archive` / `♻️ Restore`** up into the Studio header, added a distinct **`+ New Objective`** button on Tab 1's filter bar, enabled direct **`♻️ Restore`** and click-to-restore on archived rows, refined Tab 3 Palette Studio multi-line card wrapping, and added bottom clearance under the Privacy Pre-Flight banner.
  - Eliminated the empty ghost box in Batch Triage when only PDFs are queued (`[hidden] { display: none; }`) and added a compact **`📝 Note Coding Style & Live Preview`** toggle strip so note coding defaults remain discoverable and configurable on PDF-only queues.

## v1.19.0 · 2026-12-18

- **🎛️ Command Center V2.1 — Bespoke Bento Page Headers, Interactive Palette Studio, Resizable Objectives Studio & Study Pack Toggle/Uninstall (`command-center-core.js` & `test/command-center.test.js` synced `cmp -s` with Obsidian `1.19.0`, `command-center.{js,css}`, `taxonomy-triage.js`):**
  - **Bespoke Mini Bento SVG Page Headers + `? Visual Guide` on All 7 Tabs:** Every Command Center page now displays a custom pure-vector Bento graphic header, purpose summary, and a **`? Visual Guide`** visual workflow dialog.
  - **Distinct Page Tabs, Quick `🌌 Constellation` Launcher & Vault-Fleet-Sync Pill Parity:** Elevated the 7 page tabs with bottom-accent indicators, added a 1-click **`🌌 Constellation`** header launcher when installed, and applied crisp bordered emerald & dashed violet capsule pills across all tables.
  - **Tab 1 Resizable Split / Drawer / Stack / Pop-Out Studio & Zero Scaffold Bleed:** Stacked Row Actions, added a draggable `col-resize` splitter, collapsible left table drawer (`◧`), Side-by-Side ↔ Stacked toggle, standalone **`⤢ Pop Out`** authoring overlay, and wrapping Scaffold chips.
  - **Tab 2 Study Packs Real Toggle / Uninstall & Prominent Undo:** Clicking active Palette/Objectives pills cleanly deactivates; active packs switch to **`✕ Uninstall Full Pack`**; prominent **`↩ Undo Last Install (N)`** sits right in the toolbar.
  - **Tab 3 Interactive Palette Studio + Left `🅿️ Parked Swatches` Tray:** Added **`✨ + New / Build Palette`**, inline color picker + name + keywords editing, drag-and-drop card reordering (`←`/`→` fallback), delete-to-left **`🅿️ Parked Swatches`** tray with drag-back-over restore, tooltip on saved-palette delete (`×`), and **`↩ Undo Delete`** banner.
  - **Tab 6 Elevated `CHART VIEWS` Bar & Subtle Colored KPI Accents.**

## v1.18.2 · 2026-12-17

- **🐛 Anthropic Claude `temperature` Compatibility Hotfix (`triage-core.js`, synced `cmp -s` with Obsidian `1.18.2` — fixes #1):**
  - Removed hardcoded `temperature: 0.2` from `buildAnthropicRequest()` so newer Anthropic Claude models (e.g., `claude-sonnet-5-5`, Opus 4.7+) no longer fail with HTTP 400 (`temperature is deprecated for this model`).
  - Added automatic self-healing 1-shot retry without `temperature` in `callLLM()` whenever any provider/model returns HTTP 400/422 rejecting `temperature` (also covering reasoning models such as OpenAI o-series / GPT-5).

## v1.18.1 · 2026-12-17

- **🐛 Post-Audit Remediation (`P15` Live Zotero Boundary & Concurrency Fixes):**
  - **Collection NotebookLM Packet Export (`taxonomy-triage.js`):** Fixed reversed arguments in `compileCollectionNotebookLMPacket()` (`exportNotebookLMPacketViaPicker(win, compiled)`).
  - **Command Center Targeted Batch Launch (`taxonomy-triage.js`):** Resolved `ZoteroPane` from `Zotero.getMainWindow()` when launched from the Command Center window, passed selected items through canonical `resolveTargetPDFs(sel)` descriptors instead of raw attachment items, and checked library write capabilities against the resolved target collection/item library.
  - **Item Pane Radar Standalone Neighbors & Library Isolation (`command-center-core.js` — `cmp -s` synced with Obsidian `1.18.1`, `taxonomy-triage.js`):** Stored `zoteroItemKey` + `libraryID` on corpus saturation items, resolved real Zotero item keys (never `@citekey`) for `↗ Select Neighbor`, filtered fallback peers strictly to the active item's library, and added single-flight lazy corpus cache warming on cold start or library switch.
  - **Item Pane Radar Concurrency, Keyboard & Feedback (`taxonomy-triage.js`):** Added per-`body` sequence guards in `onRender`/`onAsyncRender` to prevent stale async overwrites during rapid item-tree scrolling, added `keydown` (`Enter`/`Space`) neighbor selection parity on SVG nodes, and added busy state, error alerts, and post-run Radar refresh to **`🔄 Re-Synth`**.

## v1.18.0 · 2026-12-17

- **📡 Pillar 5 — Zotero 7 Native Item Pane `Taxonomy Radar` Section, Collection Context Menus & Direct Targeted Batch Launch (`command-center-core.js` — `cmp -s` Byte-Identical with Obsidian `1.18.0`, `taxonomy-triage.js`, `command-center.{js,css}`, `batch.js`, `bootstrap.js`, `locale/en-US/taxonomy-triage.ftl`):**
  - **Native Zotero 7 Item Pane `📡 Taxonomy Radar` (`Zotero.ItemPaneManager.registerSection`):**
    - Registers a collapsible right-hand Item Info section (`paneID: "taxonomy-research-radar"`, localized via Fluent `taxonomy-triage.ftl` + adaptive `icons/radar.svg`) that cleanly unregisters via `Zotero.ItemPaneManager.unregisterSection(sectionID)` and strips injected styles on plugin shutdown (`JS=0`, `deprecations=0`).
    - Displays the selected paper's 9-color highlight bar, PRISMA reading tier pill, immutable Run History count & latest version badge, clickable Objective Alignment chips, interactive Dark/Light **Mini Ego-Constellation SVG** (consuming live bridges & dialectical clashes from `Zotero.ResearcherSuiteRegistry.getEgoNeighbors` when `zotero-taxonomy-constellation v1.1.1+` is active, else graceful corpus-similarity fallback!), Dual-Quote micro-card with **`↗ Select Neighbor`**, and 1-click launchers (`▶ Triage` / `🔄 Re-Synth`, `🌌 Constellation`, `🎛️ Command Center`).
    - Strictly respects P13 `inspectZoteroLibraryCapabilities` in Read-Only Zotero Group Libraries (displays `🔒 Read-Only` badge and disables mutating actions cleanly while keeping Constellation & Command Center launchers active).
  - **Zotero Collection Context Menus & Direct Targeted Batch Instantiation:**
    - Added **`▶ Open Collection in Command Center`** and **`📓 Compile Collection NotebookLM Packet`** to `zotero-collectionmenu` (cleanly removed on window unload & shutdown).
    - Added **`▶ Queue Targeted Batch`** on every active Objective row inside Command Center Tab 1 (`🎯 Objectives`), plus optional `Linked Zotero Collection Name or Key` in the Objective Studio, launching Zotero's Batch Triage Queue pre-armed strictly with that Objective (`io.preArmedProfileIds`)!

## v1.17.0 · 2026-12-17

- **📊 Pillar 4 — Modular 8-Chart Pure-Vector SVG Analytics Gallery, Vector PDF 1.4 Poster & OLED Progress Brief (`command-center-core.js` — `cmp -s` Byte-Identical with Obsidian `1.17.0`, `command-center.{js,css}`, `taxonomy-triage.js`):**
  - Upgraded Tab 6 (`🗂️ Assets & Stats`) into an interactive **8-Chart Pure-Vector SVG Gallery** (OLED `#05070A` Dark & `#F8FAFC` Light/Print themes, true-color circular dots, zero ``U+1F338``, zero external CDNs):
    1. `coding_balance` — **9-Color Taxonomy Coding Balance**
    2. `prisma_funnel` — **PRISMA Screening & Reading-Tier Funnel**
    3. `objective_heatmap` — **Objective × Lens Saturation Heatmap**
    4. `velocity_sparkline` — **Triage Velocity & Momentum Sparkline** (`auto` / `daily` / `weekly`)
    5. `year_taxonomy_drift` — **Publication Year × Taxonomy Drift Stacked Ribbon**
    6. `author_concentration` — **Author / Research Group Concentration Donut (`N_eff = 1 / sum(p_i^2)`)** with `< 5.0` echo-chamber risk detection
    7. `irr_confusion` — **Inter-Rater Reliability (`κ`) Confusion Matrix SVG**
    8. `executive_one_pager` — **`16:9` Executive Research One-Pager Poster (`1280×720`)**
  - Added 1-click **`⬇️ Export Chart (.svg)`**, **`📄 Export Poster (.pdf)`** (pure-JS PDF 1.4 vector exporter), and **`🌐 Export OLED Progress Brief (.html)`** via `nsIFilePicker`, automatically indexing `#analytics-chart` linked attachments into `📊 Triage Reports` when P13 `filesEditable` capability preflight permits.
- **📓 Pillar 6 — Tab 7: `NotebookLM Studio & Grounded Prompt Workbench` (`command-center-core.js`, `command-center.{js,css}`, `taxonomy-triage.js`, `prefs.js`):**
  - **Zotero Collection / Study Run Packet Compiler & Delta Sync Ledger:** Compiles `[p. X | @citekey]` page-anchored Markdown packets across Zotero Libraries, Collections, Study Runs, or Constellation Clusters; persists per-notebook sync ledgers in Zotero preferences (`notebooklm.ledgers.json`); toggles **`⚡ Delta Packet (N new)`** vs. **`📚 Full Packet`** without ever auto-marking synced on compile (requires explicit **`✓ Mark Synced After Upload`** confirmation).
  - **8 Live Context-Aware Prompt Templates:** `audio_debate`, `viva_examiner`, `synthesis_matrix`, `contradiction_audit`, `gap_to_contribution`, `mindmap_seed`, `track_b_epoche` (strictly withholding user Objectives), and `provenance_contract`, pulling live Constellation Clashes & Swanson Bridges from `Zotero.ResearcherSuiteRegistry` when `zotero-taxonomy-constellation` is installed.
  - **Return Verification & Standalone Zotero Note Capture:** Resolves `@citekey` and `[p. X | @citekey]` tokens into clickable `zotero://select/library/items/...` or `zotero://select/groups/<id>/items/...` links, flags bare unanchored quotes, and saves **`📥 Save Synthesis as Zotero Standalone Note (#notebooklm-synthesis)`** (respecting Read-Only Group local-export fallbacks and `#coder-<id>` stamping in Groups).
- **🔧 Pillar 7 — `Handyman's Workbench` inside Tab 5 (`🛰️ Cockpit · 👥 Team & IRR`):**
  - Added collapsible pegboard with 8 rotating/dismissible workshop mottos (*"Measure twice, cite once."*, toggleable in Preferences), **`🩺 Run Suite Diagnostic Sweep`**, and 1-click Zotero-native safe repairs (**`🔧 Backfill Legacy #ai-summary Ledgers`**, **`🔧 Repair Group vs. Personal zotero:// URIs`**, **`🔧 Broadcast Canonical Palette`**, and click-to-select stale visual attachments).

## v1.16.0 · 2026-12-17

- **👥 Shared Zotero Group Libraries, Coder Isolation, Lab Standard Pinning & Inter-Rater Reliability (`κ`) Engine (`command-center-core.js`, `triage-core.js`, `taxonomy-triage.js`, `command-center.{js,css}`, `preferences.xhtml`, `prefs.js`):**
  - **Live Zotero Group Library Capability Preflight (`inspectZoteroLibraryCapabilities`):** Inspects `library.editable`, `library.filesEditable`, and `library.libraryType === "group"` before every write, attachment, or Clear Triage action; enforces `groups/<groupID>` URIs universally; degrades gracefully in **Notes-Only Groups** (`filesEditable: false` → routes `.pdf`/`.html`/`.svg` outputs cleanly to a one-time `nsIFilePicker` folder with zero errors) and **Read-Only Groups** (`editable: false` → disables mutating menus with `"Read-Only Zotero Group"` tooltips while supporting preview & local `.qdpx`/`.csv` export).
  - **Coder Identity (`coderId`) & Per-Coder Clear Isolation (`#coder-<id>`):** Stamps AI annotations, summary notes, and visual attachments with `#coder-<id>` + `[AI · ID]` in shared groups, enables independent multi-coder highlighting on the same PDF passages for IRR, makes `#triage-tier-*` tags additive in groups, and defaults **`🗑️ Clear Triage`** strictly to **`Clear MY pass (#coder-<id>) only`** (reporting exact teammate items preserved!).
  - **Pinned Group Methodology Standard (`#group-methodology-pin`):** Added **`📌 Pin Pack as Group Standard`** (with comment + `<pre>` JSON fallback surviving Zotero editor saves), **`🔄 Sync from Group Lab Standard`** (with automatic reversible pre-sync workspace snapshot), and a live Zotero items-pane **`📌 Lab Standard vX.Y available [Sync]`** banner (cleanly attached after `Zotero.uiReadyPromise` below `#zotero-toolbar-item-tree` and detached cleanly on shutdown).
  - **Command Center `🛰️ Cockpit · 👥 Team & IRR` Workbench:** Live Group Capability Pill, Coder Identity editor, 1-click **`🔍 Scan Collection for Multi-Coder IRR`**, multi-select `.json`/`.qdpx`/`.qde` importer, **`⬆️ Export My Coding Bundle`**, exact **Cohen's `κ` (2 coders) / Fleiss' `κ` (3+ coders)** KPIs + per-slot bars + Dark/Light **Confusion Matrix SVG**, interactive **Disagreement Adjudication Queue (`✅ Lock Consensus`)**, **`📋 Copy APA 7 IRR Paragraph`**, and **`📝 Save Adjudication Log as Zotero Note`** (`#irr-adjudication`).

## v1.15.1 · 2026-12-17

- **🛡️ Post-Audit Hardening (`command-center-core.js`, `command-center.js`, `taxonomy-triage.js`):**
  - **Scaffold Chip Double-Click & 1-Click Edit Fix:** Debounced single-click chip cycling (`220 ms`, cancelled on `dblclick`) so double-click inline custom editing fires cleanly without DOM-node destruction races, and added a 1-click `✎` edit button beside `📌` on every chip.
  - **Lean Zotero `prefs.js` Index & Safe HTML Snapshot Restore:** Stripped heavy HTML `summaryBlock` blobs from `extensions.taxonomy-triage.runLedger.json` via canonical `stripHeavyRunSnapshotsForIndex`, stripped nested `TPT_RUN_LEDGER_V1` comments to prevent recursive growth, and guarded `restoreRunSnapshotForZoteroItem` with `isCompleteSummaryBlock` so mid-tag truncated HTML can never be written to a Zotero note.
  - **Run Diff Drawer Parity:** Added the missing `Objectives` diff row (`+ Added`, `↑ v1.0→v1.1`, `− Removed`) inside Zotero's side-by-side Run Diff drawer to match Obsidian 100%.

## v1.15.0 · 2026-12-17

- **🎛️ Aporia Atelier Command Center V2 Foundation — Run Provenance Ledger, Authoring Studio 2.0 & Dual-Tier Model Escalation (`command-center-core.js` & `triage-core.js` — `cmp -s` Byte-Identical with Obsidian `1.15.0`):**
  - **Immutable Run Provenance Ledger (`tpt-run-v1`), Side-by-Side Diff & 1-Click Surgical Pass-2 Re-Synthesis:**
    - Persists `<!-- TPT_RUN_LEDGER_V1 {...} -->` provenance blocks cleanly inside Zotero `#ai-summary` notes and mirrors history in `extensions.taxonomy-triage.runLedger.json`.
    - Added **`🕰️ Run History, Diff & Surgical Pass-2 Re-Synthesis`** drawer inside Command Center Tab 6 (`🗂️ Assets & Stats`), reading verified Pass-1 `#ai-first-pass` PDF annotations directly from the item's child PDF attachment (zero PDF re-extraction!), showing `%` token savings, interactive 2-version `diffTriageRuns` comparison, optional PDF Visual Book regeneration, and 1-click **`↩ Restore Snapshot`** rollback preserving complete immutable history.
  - **Research Objective Authoring Studio 2.0 (4 Grounded Modes inside Tab 1):**
    - **`🧪 Distill Full Objective`:** Distills 1–8 attached Zotero items/notes into Title, Research Question, operationalized Lenses (with slot hints), Boundary Criteria, and Primed Framework Brief.
    - **`🧩 Fill-in-the-Blank Scaffold`:** Interactive clickable `[CHIP ↻]` cycling chips, **📌 Pin/Lock toggle on every chip**, **double-click inline custom phrase editing**, **`🎲 Re-roll Unlocked Blanks`** preserving pinned wording verbatim, and **`💾 Lock into Objective`**.
    - **`🩺 Diagnostic Critique`:** Audits the Objective against attached Zotero sources, sibling armed Objectives, and live library corpus saturation across 4 categorized diagnostics with 1-click **`+ Apply to Objective`** version bumps (`v1.0 → v1.1`).
    - **`⚡ Neoteric Spark`:** Generates 3–5 grounded novel/contrarian research avenues with verbatim citations and **`🧬 Fork as Experimental Objective`** saving directly into active Research Objectives and as a reloadable Zotero `#research-objective` note.
  - **Dual-Tier Model Escalation (`bulkModel` vs. `frontierModel`):**
    - Added optional collapsible **🧠 Frontier Reasoning Model** controls in Preferences (`frontier.*` prefs, live Fetch & Test Frontier, automatic same-provider key inheritance, graceful fallback to Standard when unconfigured) and live **`⚡ Standard` | `🧠 Frontier`** escalation pills with pre-flight token estimates across Authoring Studio 2.0 and Surgical Pass-2 Re-Synthesis.

## v1.14.0 · 2026-12-17

- **🗂️ Aporia Atelier Command Center — Tab 6: `Assets & Stats` (`command-center-core.js` — `cmp -s` Byte-Identical with Obsidian `1.14.0`, `command-center.{js,css}`, `taxonomy-triage.js`):**
  - **Synced Pure-JS Asset & Analytics Core (`command-center-core.js`):**
    - Added 9-category `ASSET_CATEGORIES` & `classifyResearchAsset`, collapsible **Study Run Bundle** grouping (`groupAssetsByStudyRun`), subtype-aware `detectSupersededAssets`, instant `filterAndSortResearchAssets`, mixed binary+text pure-JS CRC-32 `buildAssetDeliveryBundle` (with privacy-scrubbed `00_DELIVERY_MANIFEST.md`), zero-LLM `computeCorpusTriageStats`, 4-chart pure-vector `renderTriageAnalyticsSVG` (OLED `#05070a` Dark & Light, zero ``U+1F338``), standalone `renderTriageAnalyticsHTML`, and `registerAssetFolder` / `listAssetFolders` on `Zotero.ResearcherSuiteRegistry`.
  - **Native Zotero 7 Asset Scanner & Engagement UI:**
    - Added Tab 6 (`🗂️ Assets & Stats (N)`), single-row 6-tab navigation, live header KPI asset/superseded count, and collapsible **`📊 Corpus Triage Statistics & Visuals`** deck with safe `DOMParser` SVG rendering and 1-click **`📈 Export Analytics (.svg)`** / **`🌐 Progress Report (.html)`** via `nsIFilePicker`.
    - Added `scanZoteroResearchAssets` scanning `📊 Triage Reports`, `🌌 Constellation Reports`, and generated output tags (`#ai-visual-board-pdf`, `#ai-visual-board`, `#ai-advisor-brief-html`, `#ai-defense-qa-md`, `#ai-defense-qa-tsv`, `#ai-summary`, `#triage-report`, `#constellation-report`, `🎨 Visual Book`), plus upgraded `scanLibraryCorpusForSaturation` (per-slot counts, Tier 1/2/3, dates, audit health).
    - Added direct **`Select in Zotero`** (`ZoteroPane.selectItem`), **`Open`** (`Zotero.Reader.open` / `Zotero.launchFile` / note editor), **`Reveal File`** (`file.reveal()`), multi-select **`📦 Bundle & Share (.zip)`** (`IOUtils.read` + `getNote()` via `nsIFilePicker`), and confirmed **`🗑️ Move Selected to Trash`** (`item.deleted = true; saveTx()` with strict generated-output safety guard preserving source PDFs and manual annotations).
    - Fixed standalone `format === "qdc"` argument forwarding in `exportColleagueShareKitViaPicker`.

## v1.13.1 · 2026-12-17

- **Post-Audit Shared Core Hardening (`command-center-core.js` — `cmp -s` Byte-Identical with Obsidian `1.13.1`):**
  - Fixed `buildColleagueShareBundle` argument forwarding to `TriageCore.buildRefiQdaCodebookXML(taxonomy, { activeProfiles, origin, dateISO })` so `Codebook_CAQDAS.qdc` inside Colleague Share Kits preserves custom user taxonomy slot names/colors and exports Research Objectives and analytical lenses as hierarchical REFI-QDA `<Code>` entries.

## v1.13.0 · 2026-12-17

- **🎛️ Aporia Atelier Command Center (`addon/content/command-center.{xhtml,js,css}` — Stay-Open Control Matrix):**
  - Synced byte-identical pure-JS **`command-center-core.js`** and **`triage-core.js`** (`cmp -s` MATCH with Obsidian Triage `1.13.0`), exposing `ResearcherCommandCenterCore` and registering with extensible **`Zotero.ResearcherSuiteRegistry`**.
  - **5-Tab Control Matrix (Native Zotero Dark/Light Adaptive):**
    1. **🎯 Research Objectives:** Interactive `Batch Queue`, `Preview`, `Constellation`, and `Zotero Note` (`#research-objective`) pill cells, deterministic live corpus **Evidence Saturation** scanning `#ai-summary` & `#triage-tier-1..3` items, and a full **Inline Slide-Over Objective Authoring Studio** with Zotero Framework Source picker, `✨ Synthesize Framework Primer`, `👁️ Preview LLM Rubric`, `Version +0.1`, and `🧬 Fork`.
    2. **📦 Methodology Packs & Study Switcher:** Manage saved `tpt-study-pack-v1` packs alongside the 5 Built-In Discipline Presets and `#methodology-pack` Zotero notes with 9-dot ribbons, lossless **10-slot Auto-Snapshots & `↩ Restore`** rollback tray, and a live **`📦 Study Pack…`** switcher wired directly into `batch.xhtml`.
    3. **🎨 Taxonomy Palettes & Drift:** Save named palettes and inspect/broadcast across `Zotero Taxonomy Note-Taker`, `PDF Triage`, future `Zotero Taxonomy Constellation`, and registered suite plugins in 1 click.
    4. **📤 Colleague Share, Diff & Methods:** Export privacy-scrubbed **Colleague Share Kits** (pure-JS `.zip`, `.md`, `.qdc`, offline OLED `#05070a` / Light / Print `.html` handout) via native `nsIFilePicker` + `IOUtils.write`, inspect side-by-side **Co-Author Diffs** from `.zip`/`.qdpx`/`.qdc`/`.md`/`.json` with cherry-picked merge (auto-snapshot protected), and copy or save **Methods Transparency Boilerplate** as a `#methods-protocol` Zotero Note.
    5. **🛰️ Suite Cockpit & Registry:** Live health matrix of Zotero suite plugins + Obsidian Bridge via `Zotero.ResearcherSuiteRegistry`, plus 1-click launchers and Atelier/Focus Chime controls.
  - **Launchers & Persisted Prefs:** Added `Tools → 🎛️ Researcher Suite Command Center…`, Preferences header button, `batch.xhtml` Study Pack dropdown + launcher + live change sync, `preview.xhtml` launcher, and `packs.json` / `snapshots.json` / `palettes.json` / `activeStudyPackId` in `addon/prefs.js`.

## v1.12.0 · 2026-12-16

- **🔬 Bidirectional REFI-QDA 1.0 (`.qdpx` / `.qdc`) & Qualitative Coded-Excerpt (`.csv`) Bridge (`triage-core.js` — `cmp -s` Byte-Identical with Obsidian `1.12.0`):**
  - Added pure-JS zero-dependency IEEE CRC-32 (`crc32Bytes`), STORE ZIP writer (`buildZipBytes`), RFC-1951 raw DEFLATE decompressor (`inflateRawBytes`), and Central-Directory ZIP reader (`readZipEntries`).
  - Added standards-compliant REFI-QDA 1.0 XML emitters (`buildRefiQdaCodebookXML`, `buildRefiQdaProject`, `exportRefiQdaQDPX`) exporting active Taxonomy Slots (`1..9`), optional Research Objective lenses, verified PDF.js `<PDFSelection>` coordinates + companion verbatim `<TextSource>` transcripts, Zotero Note `<PlainTextSelection>` exact character offsets, and `<NoteRef>` rationales with `zotero://` deep links for **NVivo, ATLAS.ti, MAXQDA, and Taguette**.
  - Added flat RFC-4180 Qualitative Coded Excerpts table exporter (`buildCodedExcerptsRows`, `formatCodedExcerptsCSV`) with 11 analysis-ready columns (`Source_Title, Citekey, Year, Page, Slot_Num, Slot_Name, Slot_Hex, Code_Origin, Verbatim_Excerpt, Rationale_or_Memo, Provenance_URI`).
  - Added bidirectional REFI-QDA `.qdc` / `.qdpx` codebook importer (`parseRefiQdaCodebookXML`, `parseRefiQdaArchive`) supporting STORE & DEFLATE archives, sub-code descriptions, and >9 overflow notices.
- **Zotero 7 UI & Note-Taker Compatibility:**
  - Added `saveBinaryFileViaPicker` (`IOUtils.write`), `loadTaxonomyFileViaPicker` (`IOUtils.read` ZIP/text auto-detection), `exportRefiQdaViaPicker`, `exportRefiQdaCodebookViaPicker`, `importFromRefiQdaBytes`, and `extensions.taxonomy-triage.refiQda.default`.
  - Wired **`🔬 Export REFI-QDA Project (.qdpx) & Excerpts (.csv)`** into **Single-Paper Preview Dialog** (checkbox + direct **`🔬 Export .qdpx / .csv…`** button), **Batch Triage Workspace** (checkbox + post-batch **`🔬 REFI-QDA (.qdpx)`** & **`📊 Excerpts (.csv)`** file-picker buttons), and **Preferences**.
  - Upgraded **Preferences → `📂 Import Shared Taxonomy (.md / .qdc / .qdpx)…`** with slot-by-slot confirmation preview and automatic **Taxonomy Note-Taker** palette sync (`tnt-palette-v1`), plus **`🔬 Export REFI-QDA (.qdc)`**.

## v1.11.1 · 2026-12-16

- **Post-Audit Shared Core Hardening (`triage-core.js` — `cmp -s` Byte-Identical with Obsidian `1.11.1`):**
  - Eliminated double-period (`..`) punctuation artifacts on offline Defense Q&A cards (`buildOfflineDefenseQADeck`) when Pass 1 highlight rationales end with terminal punctuation.
  - Improved Light-Mode and `@media print` WCAG contrast on the Batch Advisor Brief `Verified Passages` KPI via theme-aware `--kpi-gold` (`#ffd400` dark / `#b45309` light).

## v1.11.0 · 2026-12-16

- **🌐 Standalone Interactive Advisor / Committee HTML Brief (`renderAdvisorBriefHTML` — Byte-Identical Shared Core via `cmp -s`):**
  - Synced canonical `triage-core.js` byte-for-byte with Obsidian `1.11.0`, adding single-paper and full-batch 100% offline interactive HTML briefs (zero external CDNs, zero extra LLM calls).
  - Defaults to eye-safe OLED near-black (`#05070a` page, `#0b0e14` surface, `#10141c` card, `#c2c7d0` soft prose, inline `color-scheme: dark` with zero white flash) with a **`☀️ Light / 🌙 Dark`** toggle and clean light-paper **`@media print`** stylesheet.
  - Features clickable true-color taxonomy slot filter pills with live counts, instant keyword search, collapsible verbatim quote drawers with printed pages, `[AI]` rationales, and clickable `zotero://open-pdf/...` deep links, zoomable embedded SVG Visual Book, and (for batches) an Executive Screening Summary table with 9-color sparkbars, Self-Audit badges, and embedded PRISMA Flow SVG.
  - Wired **`🌐 Export Standalone HTML Brief (.html)`** into `preview.xhtml`, `batch.xhtml`, and Preferences (`extensions.taxonomy-triage.advisorBrief.default`), attaching `#ai-advisor-brief-html` child attachments to parent items (with full `🗑️ Clear Triage` cleanup) plus a 1-click post-batch **`🌐 Advisor Brief (.html)`** file-picker export button.
- **🎓 Verbatim-Grounded Defense / Qualifying Exam / Viva Prep Q&A Deck (`buildDefenseQAPrompt`, `parseAndValidateDefenseQA`, `buildOfflineDefenseQADeck`, `generateDefenseQADeck`, `formatDefenseQAMarkdown`, `formatDefenseQAAnkiTSV`):**
  - Generates scholarly critique & recall cards across 4 doctoral archetypes (*Operationalization & Construct* `Slot 5`, *Methodological Scrutiny* `Slot 6` + `Slot 2`, *Empirical Finding & Evidence* `Slot 4`, *Knowledge Gap & Committee Defense* `Slot 7` + `🎯 Why It Matters`) with a strict grounding guard dropping any card missing a surviving verified Pass 1 `highlightId` + printed `pageLabel`, plus a 100% offline deterministic fallback.
  - Wired **`🎓 Export Defense / Exam Prep Q&A Deck (.md / Anki .tsv)`** into `preview.xhtml`, `batch.xhtml`, and Preferences (`extensions.taxonomy-triage.defenseQA.default`), attaching `#ai-defense-qa-md` & `#ai-defense-qa-tsv` child attachments (cleaned up by `🗑️ Clear Triage`) plus post-batch **`🎓 Defense Q&A (.md)`** (Obsidian Spaced Repetition `#flashcards/triage`) and **`🎓 Anki Deck (.tsv)`** (5-column HTML TSV with `#tags column:4` and true-color dot badges) file-picker export buttons.

## v1.10.0 · 2026-12-16

- **4 Unlockable "Atelier" Collector Visual Book Themes (`visual-book-core.js`, `cmp -s` Byte-Identical):**
  - Synced canonical `visual-book-core.js` and `triage-core.js` byte-for-byte with Obsidian `1.10.0`, adding 4 WCAG contrast-verified collector themes across `.pdf` Visual Books, `.svg` Visual Boards, and 16:9 Seminar Slide Decks: **📐 1890s Blueprint Cyanotype**, **📜 Illuminated Manuscript Parchment**, **🟥 Swiss Bauhaus Grid**, and **🌃 Obsidian Synthwave**.
  - **Scholar Unlock Easter Egg (*Epoché!*):** Rapid 5× click on any **`✨`** sparkle button (in Settings, Stay-Open Workspace, or Preview) or pressing **`Alt+Shift+E`** triggers a 1.5s prismatic shimmer and unlocks all 4 Atelier themes across Zotero Triage and Note-Taker (with a Settings show/hide toggle).
- **5 Built-In Curated Discipline Methodology Packs (`📚 Browse Discipline Presets…`):**
  - Added 5 zero-PII starter Methodology Packs accessible from `Tools -> Taxonomy Triage: 📚 Browse Discipline Methodology Presets…`, Settings, Workspace, Preview, and Research Objectives dialogs (*Experimental & Cognitive Psychology*, *Qualitative Phenomenology & RTA*, *Legal, Governance & Policy Analysis*, *Computer Science, AI & HCI*, and *Biomedical & Clinical Evidence Synthesis*), supporting selective **Full Pack**, **Objectives Only**, or **Taxonomy Only** import.
- **Milestone Constellation Shimmer & Pure-WebAudio Studio Focus Chime:**
  - Completing your **10th, 50th, 100th, 250th, or 500th** triaged paper illuminates a 2-second golden constellation shimmer across the `✅ COMPLETE` workspace banner with a rotating philosophy-of-science aphorism (dismissible & toggleable).
  - Added a zero-file **Pure-WebAudio Studio Focus Chime** synthesizing a warm 2-note Rhodes pentatonic chord (`C5+G5 -> E5+A5`, muted by default; toggleable by clicking `#tpt-batch-complete-badge` or in Settings).
- **In-App 60-Second Live Playground (`🧪`) & Unified Suite Health Strip:**
  - Added 1-click **`🧪 Try 60-Second Live Playground`** creating a self-contained CC-BY 4.0 Zotero sample note (`#taxonomy-playground`) and upgraded Settings with a passive Suite Health Strip (`Note-Taker · PDF Triage · Obsidian Bridge`) and 1-click Cross-Suite Palette Sync.

## v1.9.0 — 2026-12-16

- **Universal True-Color Circular Dot Standard & Shared Core Parity (`cmp -s`):**
  - Synced canonical `triage-core.js` and `visual-book-core.js` byte-for-byte with Obsidian `1.9.0`, standardizing all outputs, Zotero HTML summaries, legends, reports, SVG boards, and PDF Visual Books on exact-hex circular dots (`<span style="color: #HEX;">●</span>` / vector `<circle>`), with backwards-compatible legacy import parsing.
- **Confirmed Batch Report Fixes, `+ Add to Triage…` Live Queue Picker & Palette Sync Badge:**
  - Fixed `formatBatchTriageReportMD` & `HTML` Markdown/note `slotCounts` (eliminating `0 | 0%` distributions) and dynamic `PDF(s)` / `note(s)` totals.
  - Added **`+ Add to Triage…`** live multi-select queue picker next to `🗑️ Clear Triage (Selected)` inside `batch.xhtml` (reusing `source-picker.xhtml`, full parity with Obsidian).
  - Added a live **Palette Sync Badge** in Preferences & Workspace (`🔗 Inherited from Note-Taker` vs. `⚠️ Custom Override Differs on N Slot(s) [Sync Now]`).
- **Pre-Flight Estimator, Crash-Safe Checkpointing & Per-Row 9-Color Sparkbars:**
  - Added live **Pre-Flight Token / Time / Cost Estimator**, crash-safe per-item queue checkpointing (`batch.checkpoint`) with 1-click *Resume N Remaining*, and **per-row 9-color stacked distribution sparkbars** on completed rows.
- **4 High-ROI New Triage Outputs:**
  1. **Living Literature Matrix (`.csv`):** 1-click post-batch export with `title`, `citekey`, `year`, `thesis`, `methods`, `findings_count`, `open_gaps`, `lens_alignment`, `reading_tier`, and `audit_health`.
  2. **PRISMA Screening Scorecard, Auto-Reading-Tier & Optional `#triage-tier-1..3` Parent Tags:** Objective-grounded tier badges (`🔥 T1`, `⚡ T2`, `💤 T3`) with rationale, optional automatic Zotero parent tagging (`#triage-tier-1..3`), report scorecard section, and 1-click vector **PRISMA Screening Summary Card (`.svg`)** export.
  3. **NotebookLM / Synthesis Anchor Packet (`.md`):** 1-click clean flat Markdown export stripping all HTML/callout chrome while strictly preserving `[p. X | @citekey]` verbatim anchors.
  4. **4th Visual Topology — `🎞️ Seminar / Committee Slide Deck`:** Paginated 5-slide 16:9 pure-JS vector PDF (`960 × 540 pt`) attached directly to Zotero items, plus the 4th wireframe card inside the interactive hover **Layout Preview Popover**.

## v1.8.2 — 2026-12-15

- **Opt-In `🔀 Layer Over Manual` (Permit Orthogonal Layering on Manual Highlights):**
  - Synced shared `triage-core.js` byte-for-byte with Obsidian `1.8.3` and added opt-in **`extensions.taxonomy-triage.note.permitLayering`** (default `false`) + **`🔀 Layer Over Manual`** checkbox inside the Unified Triage Workspace's Note Coding Style deck.
  - When enabled, AI analyzes text inside existing manual note highlights and wraps only an **orthogonal style** (`<u style="text-decoration-color: …">` over manual background highlights, or background highlight/underline inside manual text colors) tagged `data-tnt-ai="1"` so manual highlights stay 100% intact and `🧹 Clear [AI]` removes only AI layers.
- **Upgraded Frosted-Glass `TRIAGE QUEUE` Card (Amber → Emerald):**
  - Moved the **Queue** panel directly beneath **`TRIAGE PROGRESS`** in `batch.xhtml` and styled it as a matching frosted-glass card with an **amber-orange** left accent border and uppercase **`TRIAGE QUEUE`** kicker that turns **emerald green** in lockstep with `TRIAGE PROGRESS` upon clean completion.

## v1.8.1 — 2026-12-15

- **Smart Pasted Dark-Mode / NotebookLM Color Filter (`applyNoteHtmlHighlights`):**
  - Added chroma + opacity detection (`isSemanticManualColor`) when scanning existing note HTML for manual highlights so notes pasted from dark-mode web apps (e.g., NotebookLM neutral gray text `rgb(126, 131, 134)` on opaque dark canvas `rgb(29, 31, 33)`) are no longer mistaken for intentional manual highlights and skipped.
- **Compact Colored Category Toggle Pills & Sharper Local-Model Layered Underlines:**
  - Replaced bulky taxonomy checkboxes inside the Unified Triage Workspace (`batch.xhtml`) with sleek clickable **colored toggle pills** (`.tpt-cat-pill`), 1-click **`All`** / **`None`** controls, and a live `N/M` active counter matching Obsidian `1.8.2`.
  - Synced shared `triage-core.js` byte-for-byte with Obsidian `1.8.2` (`jsonExample` now explicitly demonstrates both `"base"` and `"anchor"` emphasis spans so local Ollama models emit layered highlights + anchor underlines reliably).

## v1.8.0 — 2026-12-15

- **Verbatim AI Semantic Highlighting for Zotero Notes ("Zing!" Bridge + Multi-Note Batch Workspace):**
  - Synced shared `triage-core.js` byte-for-byte with Obsidian `1.8.1`, adding the pure-JS verbatim semantic coding engine for notes (`Layered` with `Same-Color Emphasis` or `Cross-Category Dual-Coding`, `Highlights`, `Text Color`, `Underlines`, plus `Sparse` / `Balanced` / `Thorough` density controls and optional HTML hover rationales).
  - Right-click any standalone or child Zotero Note (or `2+` selected notes, or drag notes onto the Workspace dropzone!) → **`✨ Taxonomy Triage: AI Semantic-Highlight Note(s)…`** opens the unified frosted-glass **Triage Workspace** with a **Live Style Preview Box** rendered in your custom taxonomy colors, preserving citations, code, math, links, and manual highlights untouched, plus 1-click **`🧹 Clear [AI] Inline Highlights`** rollback.
  - Exposes `autoHighlightNoteText`, `applyNoteHtmlHighlights`, `stripAINoteHtmlHighlights`, and `getNoteCodingStatus` on `Zotero.TaxonomyTriage.api` so **`Taxonomy Note-Taker v1.6.0+`** passively unlocks its below-selection frosted-glass **AI Zing Strip** directly inside Zotero's Note Editor using your active Gemini, Claude, OpenAI, or local Ollama model with zero duplicate API keys.
- **Unified Workspace UI Polish (100% Parity with Obsidian `1.8.1`):**
  - Differentiated the top progress panel with a crisp **`TRIAGE PROGRESS`** kicker label and sky-blue frosted left accent border.
  - Separated **Active Taxonomy Categories** and **🎯 Research Objectives / Project Lenses** into two independent rounded frosted-glass cards.

## v1.7.2 — 2026-12-14

- **Single-Dialog Live Multi-Select Zotero Context Source Picker (`source-picker.xhtml`):**
  - Replaced the old two-dialog prompt + fixed-height dropdown inside Research Objectives and Settings with a sleek, resizable frosted-glass **Live Search & Multi-Select Source Picker**.
  - Dragging the bottom edge of the window smoothly expands the results list; type in the live search bar tucked above the list (with `All / 📚 Articles / 📝 Notes` filter pills) to query and refine searches continuously without reopening.
  - Supports **Click**, **`Ctrl/Cmd+Click`**, **`Shift+Click`** range selection, **`Double-Click`** instant attach, and a stay-open **`+ Add Selected (N)`** button (marking attached sources live with emerald `✓ Attached` badges) plus **`Add & Close`** and **`Done`**.
  - Upgraded **`+ Attach Selected Zotero Item(s)`** to attach all currently selected Zotero items in one click.
- **Drag & Drop From Zotero Library Into Unified Triage Workspace & Research Objectives:**
  - Drag one or more **items, PDFs, or entire collections** directly from Zotero's main window behind the open **Triage Workspace** onto the Queue list (with a clear inline drop hint, glowing drop overlay, automatic duplicate skipping, and hover `×` row removal).
  - Opened **Research Objectives** non-modally with live sync back to the open Triage Workspace, and enabled dragging Zotero articles or notes directly onto any Objective card to attach them as Context Sources.

## v1.7.1 — 2026-12-14

- **Audit Hardening (`triage-core.js`, byte-identical with Obsidian `1.7.1`):**
  - Tightened Pass 1 Rule 3 to curb local-model Slot-7 (`Knowledge Gaps`) drift: explicitly instructs models to place hypotheses being tested, power/sample-size analyses, replications, and empirical p-value findings under **Methods** or **Results**, reserving `Knowledge Gaps` strictly for explicit unresolved gaps or future-study calls.
  - Added ResearchGate cover-sheet (`See discussions, stats, and author profiles…`, `All content following this page was uploaded by…`) and publisher legal/data-restriction boilerplate filters to `sanitizePromptPageText()` and `isNoiseHighlight()`.
  - Fixed `Elapsed:` formatting inside Full Batch Triage Reports (both Markdown & Zotero HTML) so `elapsedMs` renders cleanly as human-readable duration (e.g. `2m 14s`, `1h 18m 28s`).
- **Onboarding — CC-BY 4.0 Try-It-Out Starter Pack & 60-Second Walkthrough:**
  - Added a 100% open-access **CC-BY 4.0 Try-It-Out Starter Pack** (`Taxonomy-Triage-Starter-Pack.zip`: 3 verified peer-reviewed CC-BY 4.0 PDFs on Human-AI Trust + pre-primed dual-objective `Starter_Methodology_Pack.md`) and a **60-second walkthrough demo** (`walkthrough-demo.mp4` + auto-playing README GIF), linked directly from both the README and the in-app **`? Quick Start`** guide.

## v1.7.0 — 2026-12-14

- **Reorganized Unified Triage Workspace (Single PDF, Multi-Select & Collections):**
  - Clicking **`🧠 Analyze PDF…`** on a single article (Library pane, PDF Reader context menu, or `🧠` Reader toolbar) now opens the same rich **Triage Workspace** so you can inspect/toggle Research Objectives, switch Models, choose Visual Layouts, watch live progress bars, or click **`🎯 Re-Synthesize`** — with a 1-click **`🔍 Step-by-Step Preview…`** button preserved in the footer for single-PDF highlight-by-highlight review.
  - Reorganized the control layout top-to-bottom: **Taxonomy Categories & Research Objectives** sit above the scrollable Queue, while **Outputs & Visual Book Style** and **Run Execution** (`Mode`, `Pacing`, `Skip`) sit cleanly separated directly above the **`Close` / `🎯 Re-Synthesize` / `▶ Start Batch`** buttons.
- **Unmistakable Green Completion Feedback & Fixed Emerald Self-Audit Badges:**
  - When a run finishes cleanly (`0 errors`), the top progress panel transforms with a prominent **`✅ COMPLETE`** green celebration banner and emerald progress bar; every completed paper row turns emerald green with a matching green title, green progress bar, and crisp single-line green **`✅ Healthy`** Self-Audit pill (`triage-core.js` `ok` flag + accurate coverage/gap details).
- **Interactive Hover Visual Schematic Preview for Layouts (`Scholarly Bento` / `Concept Hub` / `Research Flow`):**
  - Hovering over **`Layout:`** (or clicking `👁`) displays a crisp pure-vector schematic comparison card of all 3 diagram topologies — click any schematic directly to select it.
- **Local Ollama Auto-Fetch & Zero Ghost Cloud Models:**
  - Local Ollama / LM Studio endpoints (`localhost` / `127.0.0.1`) now auto-fetch `/v1/models` on open and provider switch, listing **only** models actually installed locally (preventing bogus `404: model 'llama-3.3-70b-versatile' not found` errors from cloud presets).
- **Frosted Glass Workspace Theme (`batch.css`, `objectives.css`, `preview.css`):**
  - Upgraded all Triage dialogs with a sleek dark translucent glassmorphism aesthetic (frosted glass cards, subtle top-edge specular borders, luminous emerald/sky/amber status surfaces, tabular counters, and subtle live row pulse).
- **Contextual Hover Explainer Tooltips & Built-In `? Quick Start` Walkthrough:**
  - Added plain-English hover tooltips to every button, dropdown, and checkbox across both the Triage Workspace and the Research Objectives editor (including `Pacing` rate-limit guidance), plus a **`? Quick Start`** button in the Workspace header.

## v1.6.1 — 2026-12-14

- **Smart `🎯 Re-Synthesize (N Triaged)` Batch Action Button:**
  - Automatically surfaces a dedicated **`🎯 Re-Synthesize (N Triaged)`** button directly next to **`▶ Start Batch`** in the Batch Queue footer whenever one or more selected PDFs are already triaged — no hunting through the `Mode:` dropdown.
  - When **all** selected PDFs are already triaged and **Skip already-triaged items** is checked, **`🎯 Re-Synthesize`** automatically promotes to the highlighted primary action while **`▶ Start Batch (0 untriaged)`** disables with a clear tooltip so you can never accidentally trigger an all-skipped run.
  - In mixed selections (both fresh and triaged PDFs), both **`🎯 Re-Synthesize (M Triaged)`** and **`▶ Start Batch (K Untriaged)`** appear side-by-side.
- **No Empty Batch Triage Reports on All-Skipped Runs:**
  - Avoids saving an empty `0 highlights / all skipped` report note to `📊 Triage Reports` when zero PDFs were actually processed.

## v1.6.0 — 2026-12-14

- **Self-Documenting, Round-Trippable Research Objectives & Methodology Packs:**
  - Upgraded the Research Objectives dialog (`objectives.xhtml`, `900×800`) and Settings pane with much taller `resize: vertical` textareas for Goal, Analytical Lenses, and Primed Framework Brief plus a per-card **`⤢ Expand` / `⤡ Compact`** toggle.
  - Added a reusable **Saved Objectives Preset Library** with **`📋 Duplicate`**, **`📦 Archive` / `♻️ Restore`**, and **`Show Archived (N)`** so past objectives remain saved without cluttering active Batch Queue checkboxes.
  - Added per-objective **`📄 Save Objective (.md)`**, **`📝 Save as Zotero Note`** (`#research-objective`), and **`📋 Copy Objective (.md)`**, plus **`📦 Export Methodology Pack (.md)`** (bundling your live Color Taxonomy + active Research Objectives into one shareable Markdown file) and a smart **`📂 Import (.md / Note / Pack / JSON)…`** loader (File / Saved Zotero Note / Paste) that auto-detects Objectives, Taxonomy, or Full Packs and lets you pick **Import Both**, **Objectives Only**, or **Taxonomy Only**.
- **Full Batch Triage Run Report + Embedded Reloadable Methodology Pack:**
  - Added opt-in **`📊 Save Full Triage Report Note`** in the Batch Queue (saves a standalone Zotero note tagged `#triage-report` + `#methodology-pack` inside a configurable collection, default `📊 Triage Reports`) plus a 1-click **`📄 Export Report (.md)`** button in the footer. Every report logs timestamp, plugin version, provider/model, mode, elapsed time, per-PDF Self-Audit table, aggregate slot distribution, AND the complete reloadable Methodology Pack (`tpt-methodology-pack-v1`).
- **Live Model Switcher & Re-Synthesize Objectives Mode in Batch Queue:**
  - Added a live **Provider & Model Switcher** (with `↻` Fetch Models) right inside the Batch Queue header — persists to Settings and automatically adjusts local (`0s`) vs. cloud (`2s`) pacing. Also added an inline Ollama hint when local Ollama returns `<= 1` pulled model.
  - Added **`🎯 Re-Synthesize Objectives & Visuals Only (Reuse Existing Highlights)`** mode in Batch Queue so you can test a new Research Objective or regenerate Visual Books across already-triaged PDFs in seconds without clearing or re-running Pass 1.
- **Opt-In Color Taxonomy Key & Research Objective Brief in Outputs:**
  - Added opt-in **Color Taxonomy Key (Legend)** and **Research Objective Brief** placement (`Off` | `Top` | `Bottom`) inside `📊 AI Taxonomy Summary` notes, PLUS opt-in **Color Taxonomy Key** pill cards and **Research Objective Brief** context cards inside `.pdf` and `.svg` Visual Books across all 3 topologies (`Bento`, `Radial`, `Flow`).
- **On-the-Fly Self-Audit & Thin-Chunk Auto-Heal (`triage-core.js`):**
  - Added a millisecond deterministic self-auditor (`auditTriagePlan`) surfacing clickable health badges (`✅ Healthy` / `⚠️ N checks`) on every Batch Queue row and Preview dialog, checking verbatim precision, body-page coverage, longest unhighlighted gap, slot skew, gap-slot drift, Pass 2 lens grounding, and repeated anchor sets.
  - Added 1-shot **Thin-Chunk Auto-Heal** inside `runTriage()` when a dense body chunk (`>= 1800` chars) yields `0` verified highlights due to paraphrasing/omission, plus automatic deduplication of repeated `(p. X) (p. X)` page anchors on takeaway and `Why It Matters` bullets.

## v1.5.1 — 2026-12-14

- **Multi-Style Bibliography & Mid-Page Reference Trimming (`triage-core.js`):** Extended bibliography detection beyond APA `(YYYY)` / `Last, F.` formats to recognize **Chicago, MDPI, Taylor & Francis, and Economics/AER** (`Last, First. YYYY.`, `[CrossRef]`, `Available online:`) reference lists while preserving 100% of Law Review body pages containing dense footnote URLs. When a `References` / `Bibliography` heading starts mid-page, concluding body prose above the heading is preserved while trailing citations are trimmed.
- **Boilerplate & Noise Highlight Guard (`triage-core.js`):** Strips APA side-margin copyright watermarks, ProQuest/Wolters Kluwer copyright disclaimers, and `No potential conflict of interest` / `Funding:` / `Data Availability` boilerplate before prompting, and rejects any leaked boilerplate, pure bibliography entries, pure numeric/CFA loading tables, or ultra-short `< 6`-word title fragments during verification while keeping genuine APA statistical prose intact.
- **De-Biased Pass 1 Prompt & Stricter Pass 2 Concept Boundaries (`triage-core.js`):** Removed implicit 5-category quota bias in Pass 1 (preventing smaller local models like 7B Ollama models from forcing ordinary results/methods into `Knowledge Gaps / Future Research` while starving `Noteworthy/Emphasis`, `Context`, and `Standout`), and added explicit Pass 2 guardrails prohibiting models from attributing target-article concepts to the user's Research Objective framework or drifting from defined lens meanings.
- **Diagram Edge-Label Readability (`visual-book-core.js`):** Added subtle background halo pills behind mini-diagram edge labels and slightly wider 2-row spacing so crossing arrows on 5–6 node diagrams never strike through edge label text.

## v1.5.0 — 2026-12-13

- **1-Click Undo / Clear All Triage Assets (Single PDF, Multi-Select, Entire Collection & Inside Batch Queue):**
  - Added **`🗑️ Undo / Clear All Triage Assets…`** across **single PDF right-click**, **multi-selected PDFs (`2+`)**, **entire Collection right-click (`zotero-collectionmenu`)**, **PDF Reader context menus**, and a **`🗑️ Clear Triage (Selected)`** button right inside the stay-open **Batch Queue** window.
  - Displays an exact pre-deletion inventory before confirming (`#ai-first-pass` highlights, `📊 AI Taxonomy Summary` child notes, `📄 Visual Book (.pdf)` `#ai-visual-board-pdf` attachments, and `🎨 Visual Board (.svg)` `#ai-visual-board` attachments) while guaranteeing **100% preservation of all manual PDF annotations, manual notes, and source PDFs**.
  - Clearing from inside the Batch Queue immediately removes `Triaged` badges and resets rows to `⏳ Queued` so you can tweak Research Objectives or palette settings and re-run the batch without even closing the window.
  - Kept **`🧹 Clear [AI] First-Pass Highlights Only`** alongside full rollback for highlight-only cleanup.

## v1.4.3 — 2026-12-13

- **Fixed Linux KDE/Wayland Batch Window Stacking (`dialog,dependent`):** Removed `dialog=no` from `openBatchDialog()` window features so Gecko/GTK3 registers the non-modal Batch Queue window as a genuine Wayland transient child (`xdg_toplevel.set_parent`) of Zotero's main window — keeping it visible in front of Zotero whenever temporary PDF reader tabs open/close during batch extraction.

## v1.4.2 — 2026-12-13

- **Fixed `+ Attach Selected Zotero Item` Inside Standalone Objectives Dialog:** Passed `Zotero`, `Services`, `Components`, and `getSelectedItems` cleanly into `objectives.xhtml` via dialog arguments (fixing `Attach failed: Zotero is not defined` inside the modal Research Objectives dialog), and added a quick item selector when multiple library items are currently selected (e.g., when opened from a multi-select Batch Queue).
- **Fixed Batch Queue Slipping Behind Zotero During PDF Extraction:** Marked the Batch Queue and Objectives windows `dependent` on Zotero's main window (transient parent on Linux Wayland/KDE, X11, macOS, and Windows) and gently restores Batch Queue focus after each temporary PDF reader tab closes ONLY when Zotero itself is the active application (never stealing focus from other apps).
- **Resilient Dense-Paper JSON Parsing & Clickable Error Diagnostics (`triage-core.js`):** Raised Gemini `maxOutputTokens` from `8192` → `32768` (preventing thinking models like `gemini-3.8-flash` from truncating JSON mid-array on dense policy papers) and Anthropic `max_tokens` to `16384`, added graceful truncated-JSON highlight salvage + 1 automatic chunk retry on malformed JSON, and made Batch error rows clickable (`Details…`) with a 1-click **Copy Error Details** button.

## v1.4.1 — 2026-12-13

- **Fixed Zotero 7 XUL Dropdown Overflow Glitch:** Replaced all `<html:select>` elements across `batch.xhtml`, `preview.xhtml`, and `preferences.xhtml` with native Zotero XUL `<menulist><menupopup><menuitem>` controls (with `chrome://global/skin/global.css`), eliminating option text bleed/overlap on Linux Wayland/KDE, macOS, and Windows.
- **In-Dialog `⚙️ Manage / Create Objectives…` Editor (`objectives.xhtml`):** Always shows the **🎯 Research Objectives / Project Lenses** section inside both the **Batch Queue** and **Preview** dialogs (even before any objectives exist) with a 1-click **`⚙️ Manage / Create Objectives…`** button opening the full multi-color, source-primed Research Objectives editor right inside the workflow and live-refreshing the checkboxes upon closing.
- **Smarter Context Source Filtering & Expanded GitHub How-Tos:** Prevents auto-generated `📊 AI Taxonomy Summary` notes from appearing in `Auto-Find Matches`, and adds complete step-by-step How-Tos in `README.md` for Batch Triage, Source-Primed Research Objectives (Pass 1 vs. Pass 2 worked example), Offline Visual Boards, and Cross-App Obsidian sync.

## v1.4.0 — 2026-12-13

- **Stay-Open Batch Triage Queue (Multi-Select & Collection-Wide):** Added a dedicated non-modal stay-open Batch Queue window (`batch.xhtml`) with live OS titlebar progress (`[3/10 · 30%]`), overall & per-item progress bars, elapsed timer, live counters (`Done`, `Highlights`, `Notes`, `Visuals`, `Skipped`, `Errors`), pre-run queue checklist with `Triaged` badges, **Skip already-triaged items** (ON by default), Mode selector (`Highlights + Summary`, `Summary Only`, `AI Visual Books Only`, `Offline Visual Boards / PDFs`), Visual Book layout/theme & Multi-Color Research Objectives checklists, configurable pacing (`0s` local Ollama / `2s` cloud), and **Pause / Resume / Stop / Retry Failed** controls.
- **Auto-Adapting Multi-Selection & Collection Context Menus:** Selecting `2+` PDFs in the library switches right-click actions cleanly to **🧠 Batch Analyze N PDFs…**, **🎨 Batch Build Offline Visual Boards / PDFs (N PDFs)…**, and **🧹 Batch Clear `[AI]` Highlights (N PDFs)**. Right-clicking any Zotero collection offers **🧠 Batch Analyze Collection…** and **🎨 Build Offline Visual Boards / PDFs for Collection…** (automatically ignoring generated `#ai-visual-board-pdf` attachments).
- **Resilient LLM Retries, Scanned-PDF Guard & Single-Item Pass 2 Progress:** Added automatic exponential backoff retry honoring `Retry-After` on HTTP `429` / `503` / `529` errors (`triage-core.js`, byte-identical with Obsidian `1.4.0`), pre-flight zero-text scanned PDF skipping (`hasExtractableText`), and a live `Zotero.ProgressWindow` during single-item Pass 2 apply/synthesis/Visual Book generation.

## v1.3.0 — 2026-12-13

- **High-Recall Triage, Two-Column Header Filtering & Auto-Skip References:** Upgraded default chunking to `4` pages / `24,000` chars with `maxPerPage: 3`, automatic detection/skipping of pure References/Bibliography tail pages (`chunk.skipReferences`, preserving prose before a `References` heading), full-coverage multi-category Pass 1 prompting (explicitly targeting Knowledge Gaps / Future Directions and active Research Objectives reading cues), top/bottom running header & page-number filtering in two-column PDFs, and punctuation spacing cleanup.
- **Multi-Provider BYOK AI + Live Model Fetching:** Added first-class **Anthropic Claude API** (`claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`), upgraded default Gemini model to **`gemini-3.8-flash`** (with Gemini 4 Hydrogen / Neon / Carbon presets), added 1-click OpenAI-compatible endpoint presets (**Local Ollama**, **LM Studio**, **OpenAI**, **OpenRouter**, **Groq**), and added live **`↻ Fetch Models`** lookup across all three providers.
- **Zotero Library Source-Primed, Multi-Color Research Objectives (`🎯 Why It Matters`):**
  - Assign a custom **block color** to each Research Objective (default warm yellow `#FFD400`) and enable **multiple objectives simultaneously** in Settings and the Preview dialog; each renders as its own color-coded `<blockquote>` in `📊 AI Taxonomy Summary` notes and its own color-coded card in `.pdf` / `.svg` Visual Books.
  - Point any Research Objective directly at **Zotero library articles and/or notes** (`+ Attach Selected Item`, `+ Search & Attach Item / Note…`, or `🔎 Auto-Find Matches` via `Zotero.Search`), click **`✨ Distill Sources into Framework Brief`** to build an editable ~300-word primer stored on the profile, and define rich per-lens descriptions (`Lens Name: definition…`) including novel working constructs.
  - Added an in-UI **`? Guide & Example`** dialog explaining Pass 1 (Verbatim Grounding) vs. Pass 2 (Conceptual Synthesis), plus transparent status notices if an objective yields zero grounded connections.

## v1.2.0 — 2026-12-13

- **Standalone Pure-Vector SVG Visual Boards (`.svg`) & Shareable PDF Visual Books (`.pdf`):** Bundled shared byte-identical `visual-book-core.js` inside Zotero 7 (zero Obsidian required!). Attach infinitely sharp vector `.pdf` Visual Books (tagged `#ai-visual-board-pdf`, opens natively in Zotero's built-in PDF viewer) and/or `.svg` Visual Taxonomy Boards (tagged `#ai-visual-board`) across 3 topologies (**Scholarly Bento**, **Concept Hub**, **Research Flow**) and **Dark / Light** themes with idempotent re-run replacement.
- **Visual Output Links Inside `📊 AI Taxonomy Summary` Notes:** Automatically inserts a clickable **🎨 Visual Outputs** link bar directly beneath the summary title linking to attached `.pdf` (`zotero://open-pdf/...`), `.svg` (`zotero://select/...`), and any existing Obsidian Excalidraw Visual Book (`obsidian://open?...`).
- **Offline Annotation Visual Board / PDF Builder (Zero AI):** Added right-click and PDF Reader toolbar (`🎨`) actions to render existing PDF highlights & notes directly into a standalone `.pdf` / `.svg` Visual Book without calling any LLM.
- **Research Objectives / Project Lenses:** Added opt-in Research Profiles settings (empty by default, 1-click Objectives JSON copy/import matching Obsidian `1.2.x`) mapping only verbatim-verified highlights into a dedicated **🎯 Why It Matters** panel.
- **1-Click Zotero → Obsidian Excalidraw Bridge:** Auto-detects Obsidian vault name (own override or fallback to Taxonomy Note-Taker) and adds 1-click **🎨 Open Visual Book in Obsidian** / **🎨 Generate Excalidraw Visual Book in Obsidian…** (`obsidian://taxonomy-triage?action=visual-book&...`) across library menus, PDF Reader, and Preview dialog.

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
