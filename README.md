# Beyyine

[![PWA Ready](https://img.shields.io/badge/PWA-Offline%20Ready-2ea44f)](#quick-start)
[![Storage](https://img.shields.io/badge/Storage-IndexedDB%20Local--Only-0078D4)](#privacy--local-storage)
[![Version](https://img.shields.io/badge/Version-v1.0.0-blue)](#features)
[![Tests](https://img.shields.io/badge/Tests-19%20Unit-2ea44f)](#tech-stack)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](#license)

**Live Demo:** [https://ismimberkay.github.io/beyyine/](https://ismimberkay.github.io/beyyine/)

**A local-first, offline-capable (PWA) Quran research and multi-translation comparison app in Turkish—search natural-language questions, Arabic roots, and direct `Surah:Ayah` references across 7 Turkish translations side by side with zero accounts and zero backend servers.**

Built with **React 19**, **TypeScript**, **Vite 6**, **Tailwind CSS v4**, **Zustand**, **MiniSearch**, and **IndexedDB (`idb`)**. Runs smoothly on desktop and mobile (`390px–1920px`), caches all 6,236 verses locally in IndexedDB, and includes an optional strict Quran-only AI synthesis layer supporting Google Gemini, OpenRouter (`:free` models), local Ollama, or a zero-API one-click prompt copy bridge.

> **Quick Start:** Open the [**Live Demo**](https://ismimberkay.github.io/beyyine/) directly in your browser (or install it as a PWA for offline use). Press `/` or `Ctrl+K` to search a question like `alkol abdesti bozar mı` or jump directly to `4:43`. All bookmarks, categories, notes, and optional API keys stay strictly on your device.

---

## Quick Navigation

**For Users:** [Why This App?](#why-this-app) · [Quick Start](#quick-start) · [Features](#features) · [Keyboard Shortcuts](#keyboard-shortcuts) · [Privacy & Local Storage](#privacy--local-storage)

**For Developers:** [Tech Stack](#tech-stack) · [Development](#development) · [Project Structure](#project-structure) · [Known Limitations](#known-limitations) · [License](#license)

---

## Why This App?

* **Quran-only comparative research:** Compares 7 Turkish translations (**Edip Yüksel**, **Erhan Aktaş**, **Yaşar Nuri Öztürk**, **Abdülaziz Bayındır**, **Hubeyb Öndeş**, **Bayraktar Bayraklı**, and **Mehmet Okuyan**) together inside every verse card so wording nuances stand out immediately.
* **Smart Turkish search without an API:** Normalizes Turkish casing/suffixes, expands 32 Quranic concept clusters to translation vocabulary and Arabic trilateral roots, and applies a `3.5×` multi-concept intersection boost so natural questions like `alkol abdesti bozar mı` rank key verses (`4:43`, `5:6`, `5:90`) at the top in milliseconds.
* **Never read out of context:** Click **Bağlam & Kökler** on any verse to open a slide-over inspector showing `±3` surrounding verses, word morphology / Arabic root cross-search, and personal notes.
* **100% local-first & offline-ready (PWA):** All 114 surahs and 6,236 verses cache locally in **IndexedDB** with a lightweight Service Worker shell. Bookmarks, color-coded categories, and notes support one-click JSON backup/restore and Markdown export.

---

## Quick Start

### Use Online or Install as PWA (Recommended)

1. Visit [**https://ismimberkay.github.io/beyyine/**](https://ismimberkay.github.io/beyyine/) in any modern desktop or mobile browser.
2. Wait ~1 second on first load while the 6,236-verse corpus caches into your browser's **IndexedDB**.
3. Optionally install it via your browser's **Add to Home Screen / Install App** prompt for standalone offline access.

### Optional AI Synthesis Setup

1. No API key is required by default—click **Hazır AI Promptunu Kopyala** above any search results to copy a strict verse-grounded Turkish prompt for ChatGPT, Gemini, or Claude.
2. To run synthesis directly in-app, open **AI & Ayarlar** in the sidebar and connect a free **Google Gemini** key, an **OpenRouter** `:free` model, or local **Ollama** (`OLLAMA_ORIGINS="*" ollama serve`).

---

## Features

### Search & 7-Translation Comparison
* **Natural-language & direct reference search:** Supports questions (`alkol abdesti bozar mı`), concept keywords, Arabic root tags, and direct references (`4:43`, `4/43`, `Nisa 43`, `Nisâ 4:43`, `Bakara 255`, `Bakara`).
* **Interactive concept & root chips:** Toggle expanded search terms on/off dynamically without retyping; matched terms are safely highlighted inside every translation.
* **7-translator filter bar & primary spotlight:** Toggle any combination of the 7 translators live, pin a primary translator, toggle Arabic script (`Amiri`) and font size, and copy formatted multi-translation excerpts in one click.
* **Search history & 5-query instant cache:** Stores up to 15 recent queries and caches the last 5 searches (including generated AI answers) in `localStorage` for instant zero-latency replay.

### Verse Inspector & Personal Library
* **Passage Context (`±3` verses):** Navigate seamlessly through surrounding verses with previous/next controls and highlighted target framing.
* **Word & Root Cross-Search:** Lazy-loads word morphology and lets you click any Arabic root or key term to cross-search across the entire Quran.
* **Categories, Notes & Backups:** Organize verses into custom color-coded categories with personal research notes in **IndexedDB**, undo accidental removals, and export/import as **JSON** or readable **Markdown (`.md`)**.

### Surah Reader & Strict Quran-Only AI
* **Sequential Surah Reader (`Sure Okuyucu`):** Browse all 114 surahs in **Mushaf** or **Revelation (İniş)** order with instant surah filter, ayah jump dropdown, live translator toggles, and `IntersectionObserver` progressive rendering for long surahs like Bakara.
* **Strict Quran-Only AI Synthesis:** Grounded strictly in the top matched verses with clickable `[Surah:Ayah]` citation chips that open the Verse Inspector directly, automatic text-model filtering/fallback for Gemini, and a live model list picker.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `/` or `Ctrl+K` / `Cmd+K` | Focus the main search bar |
| `Esc` | Close active drawer, modal, or bookmark popover |

---

## Privacy & Local Storage

* **Zero backend & zero telemetry:** Beyyine is a static client-side app with no user accounts, no analytics, and no server-side database.
* **Browser-local persistence:**
  * `quran-lens-db` (**IndexedDB**): Versioned cache for `surahs-meta.json`, `quran-corpus.json`, and lazy-loaded `quran-morphology.json`.
  * `beyyine-library-db` (**IndexedDB**): User categories, bookmarked verses, and personal notes.
  * `localStorage` (`beyyine-settings-v1`, `beyyine-ai-settings-v1`, `beyyine-search-cache-v2`): UI preferences, optional BYOK API keys, and recent search cache.
* **Outbound network calls:** Only occur when loading static corpus files on first visit/version update, loading Google Fonts, or when you explicitly trigger **Ayetlerle Sentezle** / **Bağlantıyı Test Et** / **Mevcut Modelleri Listele** with your own AI provider.

---

## Tech Stack

* **Build & PWA:** [Vite](https://vite.dev/) 6 · Custom lightweight Service Worker (`public/sw.js`) & Web App Manifest
* **UI:** [React](https://react.dev/) 19 · [TypeScript](https://www.typescriptlang.org/) (`strict: true`) · [Tailwind CSS](https://tailwindcss.com/) v4 · [Lucide](https://lucide.dev/) icons
* **State, Search & Storage:** [Zustand](https://zustand-demo.pmnd.rs/) 5 · [MiniSearch](https://lucaong.github.io/minisearch/) 7 · [`idb`](https://github.com/jakearchibald/idb) 8 (IndexedDB)
* **Testing:** [Vitest](https://vitest.dev/) 3 (19 unit tests across corpus integrity, search ranking/caching, library CRUD/export, AI prompt builder, and Gemini model filtering)

---

## Development

Requires **Node.js 20+** (tested on Node 22 / 24).

```bash
git clone https://github.com/ismimberkay/beyyine.git
cd beyyine
npm install
npm run dev
```

*(On Windows virtual/cloud drives that restrict symlinks, use `pnpm install --config.node-linker=hoisted`.)*

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle into `dist/` |
| `npm run preview` | Preview the built `dist/` bundle locally |
| `npx vitest run` | Run all 19 unit tests |
| `npm run corpus:build` | Rebuild `public/data/*.json` from open feeds / `ACIKKURAN_API_KEY` / local overrides |

---

## Project Structure

<details>
<summary><strong>View File Layout</strong></summary>

```text
beyyine/
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD workflow
├── index.html                     # SPA entry point, PWA & OpenGraph meta
├── public/
│   ├── favicon.svg                # Geometric Beyyine brand mark
│   ├── manifest.webmanifest       # Standalone PWA manifest
│   ├── sw.js                      # Lightweight offline shell Service Worker
│   ├── icons/                     # 192px, 512px & 180px Apple touch PNG icons
│   └── data/                      # Static surah meta, 6,236-verse corpus & morphology JSON
├── scripts/
│   ├── build-corpus.ts            # Corpus ingestion & normalization pipeline
│   ├── inspect-pdfs.ts            # Local PDF inspection utility
│   └── parse-meal-pdfs.ts         # Local PDF translation parser
├── src/
│   ├── components/
│   │   ├── inspector/             # VerseInspectorDrawer, ContextPassageTab, WordRootsTab, PersonalNoteTab
│   │   ├── layout/                # AppShell & responsive Sidebar
│   │   ├── library/               # SavedVersesView, BookmarkPopover, CategoryBadge
│   │   ├── reader/                # SurahReaderView (Mushaf/Revelation order)
│   │   ├── search/                # SearchBar, ConceptChips, TranslatorFilterBar, VerseResultCard, AiSynthesisPanel
│   │   └── settings/              # SettingsModal (Gemini/OpenRouter/Ollama & reading prefs)
│   ├── data/                      # 7-translator registry & 32-concept Turkish thesaurus
│   ├── services/
│   │   ├── ai/                    # Strict Quran-only prompt builder & multi-provider LLM client
│   │   ├── __tests__/             # Vitest unit test suite
│   │   ├── corpus-loader.ts       # Versioned IndexedDB corpus & lazy morphology loader
│   │   ├── library-db.ts          # IndexedDB personal library CRUD & JSON/Markdown export
│   │   ├── reference-parser.ts    # Direct Surah:Ayah & Turkish surah name parser
│   │   ├── search-engine.ts       # MiniSearch engine with 3.5× multi-concept intersection boost
│   │   └── turkish-normalizer.ts  # Turkish case folding, stop-words & lightweight stemming
│   ├── store/                     # Zustand stores (useSearchStore, useSettingsStore, useLibraryStore)
│   └── types/                     # Core Quran, Search, Library & AI TypeScript contracts
├── vite.config.ts
├── tsconfig.json
└── README.md
```

</details>

---

## Known Limitations

* **Word-level morphology coverage:** Detailed word-by-word Arabic morphology is bundled for key reference verses (`1:1`, `2:219`, `2:255`, `4:43`, `5:90`, `112:1`); other verses gracefully fall back to clickable tokenized Turkish terms for cross-search until full morphology data is hydrated via `ACIKKURAN_API_KEY`.
* **Google Fonts online dependency:** Core text, search, and Arabic reading work fully offline once cached, while Google Fonts (`Plus Jakarta Sans`, `Amiri`, `JetBrains Mono`) fall back to system fonts if opened offline on a fresh cache.

---

## License

MIT
