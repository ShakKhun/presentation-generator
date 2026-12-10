# Project Structure Document

## Directory Tree

```
presentation-generator-main/
├── index.html                    # Main HTML entry point
├── README.md                     # Project documentation
├── .gitignore                    # Git ignore rules
├── scripts/
│   └── setup-vendor.ps1          # PowerShell script to install vendor libs
├── vendor/                       # Vendored third-party libraries (not in git)
│   ├── reveal/                   # Reveal.js 5.2.1 (dist/*)
│   │   ├── reveal.js             # Main library (UMD)
│   │   ├── reveal.esm.js         # ES module build
│   │   ├── reveal.css            # Core styles
│   │   ├── reset.css             # CSS reset
│   │   └── theme/                # Reveal.js built-in themes (unused)
│   └── monaco/
│       └── min/
│           └── vs/               # Monaco Editor 0.52.2 (minified)
│               ├── loader.js     # AMD loader
│               ├── editor/       # Editor core
│               ├── language/     # Language support (TS, JSON, HTML, CSS, etc.)
│               ├── basic-languages/
│               └── nls/          # Localization messages
├── css/                          # Application stylesheets
│   ├── base.css                  # Layout, deck scaffolding, progress dots
│   ├── themes.css                # CSS variable theme definitions (3 themes)
│   ├── slides.css                # Slide-type specific styles (1300+ lines)
│   └── studio.css                # Editor chrome styles (not exported)
├── js/                           # Application JavaScript
│   ├── app.js                    # Main entry point; bootstrap, UI wiring
│   ├── renderer.js               # Shared slide-rendering pipeline (preview + pre-rendered export)
│   ├── registry.js               # Slide type registry (extension point)
│   ├── exporter.js               # Offline export asset loading + HTML generation
│   ├── deckRuntime.js            # Shared classic runtime (interactions, progress, export boot)
│   ├── utils.js                  # Shared utilities (parsing, escaping, theming)
│   └── lessonMeta.js             # Lesson metadata helpers (title extraction)
├── templates/                    # Slide renderers (pure functions)
│   ├── title.js                  # Title slide
│   ├── wordBank.js               # Vocabulary flip cards (6 cards)
│   ├── reading.js                # Reading passages with highlights
│   ├── grammar.js                # Grammar rule + examples (Duolingo-style)
│   ├── gapFill.js                # Fill-in-the-blank oral practice
│   ├── multipleChoice.js         # Multiple choice quiz (max 4 questions)
│   ├── errorCorrection.js        # Error correction oral practice
│   ├── guidedSpeaking.js         # Speaking prompts + tips
│   ├── listSlide.js              # Flexible lists (bullet/number/letter/none)
│   ├── bookExercise.js           # Word bank + fill-in-blank exercises
│   ├── fillBlank.js              # Shared fill-in-blank helpers
│   └── grammarForm.js            # Grammar form practice
├── data/
│   └── sampleLesson.json         # Starter lesson (13 slides)
└── monaco-editor-0.52.2.tgz      # Monaco editor tarball (unused?)
```

## Key Files and Responsibilities

### Entry Points

| File | Responsibility |
|------|----------------|
| `index.html` | Loads all CSS, Monaco loader, `js/deckRuntime.js`, and `js/app.js` as ES module. Defines editor/preview layout. |
| `js/app.js` | Bootstraps Monaco editors, loads sample lesson, wires toolbar buttons (Preview, Download, Format, Copy Prompt), handles theme switching, manages preview Reveal.js lifecycle. |

### Core Rendering Pipeline

| File | Responsibility |
|------|----------------|
| `js/renderer.js` | **Central rendering hub** — exports `renderDeckMarkup()` for preview and pre-rendered export, `generatePresentationHTML()` for standalone HTML, and delegates interaction/progress binding to `js/deckRuntime.js`. |
| `js/registry.js` | **Slide type registry** — maps slide type strings (e.g., "word-bank") to render functions. Single extension point for new slide types. Exports `slideRegistry` and `renderUnknownSlide()`. |
| `js/utils.js` | Shared utilities: `parseLessonJson()`, `escapeHtml()`, `resolveTheme()`, `applyHighlights()`, `applyTheme()`, `mergeHiddenSlides()`, constants (`WORD_BANK_SIZE`, `DEFAULT_THEME`, `THEMES`). |
| `js/lessonMeta.js` | `getLessonTitle()` — extracts title from first `type: "title"` slide. |

### Export System

| File | Responsibility |
|------|----------------|
| `js/exporter.js` | `preloadExportAssets()` — fetches vendor CSS/JS, lesson CSS, and `js/deckRuntime.js` once, caches in memory. `downloadPresentation()` — generates standalone HTML via `generatePresentationHTML()` and triggers browser download. |

### Shared Deck Runtime

| File | Responsibility |
|------|----------------|
| `js/deckRuntime.js` | Classic IIFE script shared by Studio preview and exported `presentation.html`. Handles card flip, multiple-choice selection/check, oral answer reveal, book exercise toggle, Web Audio feedback, Reveal progress updates, JSON viewer overlay, and pre-rendered deck boot (`bootLesson()`). |

### Slide Templates (templates/)

Each template exports one or more pure render functions: `(slide, index, showAnswers?) → HTML string`.

| Template | Slide Types | Key Features |
|----------|-------------|--------------|
| `title.js` | `title` | Hero slide with title/subtitle |
| `wordBank.js` | `word-bank` | 6 flip cards (front: word+pronunciation, back: translation+synonyms+example) |
| `reading.js` | `reading` | Headings + paragraphs with `<mark>` highlights |
| `grammar.js` | `grammar` | Formula box, explanation, bullets, bilingual examples, tip |
| `gapFill.js` | `gap-fill` | Oral practice: prompt with blanks + hints → "Show answer" reveals filled sentence |
| `multipleChoice.js` | `multiple-choice` | Up to 4 questions, radio-style options, "Check" button with feedback |
| `errorCorrection.js` | `error-correction` | Shows incorrect sentence → "Show correction" reveals correct version |
| `guidedSpeaking.js` | `guided-speaking` | Numbered prompts + optional duration badge + tips |
| `listSlide.js` | `list` | Flexible markers: bullet, number, letter, none; items can be strings or `{text, icon, highlights}` |
| `bookExercise.js` | `book-exercise` | Word bank pills + fill-in-blank sentences + "Show answers" toggle |
| `fillBlank.js` | (shared) | Helpers for `book-exercise` and `grammar-form` |
| `grammarForm.js` | `grammar-form` | Grammar form practice (prompts with blanks + answers) |

### Stylesheets

| File | Scope | Exported? |
|------|-------|-----------|
| `base.css` | Deck layout, stage sizing, progress dots, responsive breakpoints | Yes |
| `themes.css` | CSS variable definitions for 3 themes (applied via `[data-theme]`) | Yes |
| `slides.css` | All slide-type specific styles (1300+ lines) | Yes |
| `studio.css` | Editor chrome (header, panels, toolbar, Monaco integration) | **No** — not included in export |

### Data

| File | Purpose |
|------|---------|
| `data/sampleLesson.json` | 13-slide starter lesson demonstrating all slide types |

### Vendor (Generated, Not in Git)

| Path | Source |
|------|--------|
| `vendor/reveal/*` | `npm install reveal.js@5.2.1` → `node_modules/reveal.js/dist/*` |
| `vendor/monaco/min/*` | `npm install monaco-editor@0.52.2` → `node_modules/monaco-editor/min/*` |

Installed via `scripts/setup-vendor.ps1`.

## Module Dependency Graph

```
index.html
  ├─► js/deckRuntime.js (classic IIFE → window.LessonDeckRuntime)
  └─► js/app.js (ES module)
        ├─► js/utils.js
        ├─► js/renderer.js
        │     ├─► js/registry.js
        │     │     ├─► templates/title.js
        │     │     ├─► templates/wordBank.js
        │     │     ├─► templates/reading.js
        │     │     ├─► templates/grammar.js
        │     │     ├─► templates/gapFill.js
        │     │     ├─► templates/multipleChoice.js
        │     │     ├─► templates/errorCorrection.js
        │     │     ├─► templates/guidedSpeaking.js
        │     │     ├─► templates/listSlide.js
        │     │     ├─► templates/bookExercise.js
        │     │     └─► templates/grammarForm.js
        │     ├─► js/utils.js
        │     └─► js/lessonMeta.js
        ├─► js/exporter.js
        │     ├─► js/renderer.js (generatePresentationHTML)
        │     └─► js/deckRuntime.js (fetched as standalone runtime)
        └─► js/lessonMeta.js
```

## Important Notes

1. **No build step** — ES modules load directly in browser. Requires local HTTP server (`npx serve`) for CORS/module loading.

2. **Vendor files not committed** — `.gitignore` excludes `vendor/` and `node_modules/`. Run `scripts/setup-vendor.ps1` (or manual npm install + copy) to populate.

3. **Export inlines everything** — `generatePresentationHTML()` embeds all CSS, Reveal.js, and runtime JS into a single `.html` file for offline use.

4. **Studio styles excluded from export** — `css/studio.css` is only for the editor UI; not included in `lessonCss` asset bundle.

5. **Monaco configuration** — `initMonaco()` in `app.js` sets up `MonacoEnvironment` for worker loading from local `vendor/monaco/min/vs`.

6. **Hidden slides** — Stored in separate Monaco editor tab, merged into last `list` slide at preview/export time via `getLessonFromEditor()`.