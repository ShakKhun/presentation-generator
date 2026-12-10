# Architecture Document

## Overview

AI Lesson Studio is a **client-side only** single-page application (SPA) for creating ESL/IELTS lesson presentations. It runs entirely in the browser with no backend, database, or external API dependencies. The application uses a local-first architecture where all data processing, rendering, and export happen in the browser.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                         │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐        ┌──────────────────────────────┐  │
│  │  Editor Panel    │        │     Preview Panel            │  │
│  │  (Monaco Editor) │◄──────►│     (Reveal.js Deck)         │  │
│  │                  │  JSON  │                              │  │
│  │ • Slides tab     │        │ • Live preview               │  │
│  │ • Hidden Slides  │        │ • Keyboard navigation        │  │
│  │   tab            │        │ • Progress indicator         │  │
│  └────────┬─────────┘        └──────────────┬───────────────┘  │
│           │                                 │                  │
│           │                                 │                  │
│           ▼                                 ▼                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Shared Rendering Pipeline                    │  │
│  │  (js/renderer.js + js/registry.js + templates/*)         │  │
│  │  • slideRegistry: Maps slide type → render function       │  │
│  │  • renderDeckMarkup(): Generates Reveal.js HTML           │  │
│  │  • generatePresentationHTML(): Pre-renders offline export │  │
│  └──────────────────────────────────────────────────────────┘  │
│           │                                                     │
│           ▼                                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │          Shared Runtime & Export System                   │  │
│  │  (js/deckRuntime.js + js/exporter.js)                     │  │
│  │  • deckRuntime.js: Shared interactions, progress & boot   │  │
│  │  • preloadExportAssets(): Fetches vendor CSS/JS + runtime │  │
│  │  • downloadPresentation(): Creates standalone .html       │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## Component Interaction Diagram

```
User Input (JSON in Monaco)
         │
         ▼
┌────────────────────────────────────────────────────────────────┐
│  app.js: getLessonFromEditor()                                 │
│  • Parses slides JSON (parseLessonJson)                        │
│  • Merges hidden slides from separate editor                   │
│  • Returns complete lesson object                              │
└────────────────────────────────────────────────────────────────┘
         │
         ▼
┌────────────────────────────────────────────────────────────────┐
│  renderer.js: mountPreview() / runDownload()                   │
│  • renderDeckMarkup(lesson, themeOverride)                     │
│    └─► renderSlides()                                          │
│        └─► renderSlideStack()                                  │
│            └─► slideRegistry[slide.type](slide, index)         │
│                └─► templates/*.js render functions             │
│  • Creates Reveal.js instance with PREVIEW_REVEAL_OPTIONS     │
│  • Binds interactions (bindDeckInteractions)                   │
└────────────────────────────────────────────────────────────────┘
         │
         ▼ (Preview)          ▼ (Export)
    Reveal.js Deck       generatePresentationHTML()
                              │
                              ▼
                      Inlines all assets:
                      • vendor/reveal/reset.css
                      • vendor/reveal/reveal.css
                      • vendor/reveal/reveal.js
                      • css/base.css + themes.css + slides.css
                      • js/deckRuntime.js
                      • Pre-rendered deck HTML (<template>)
                              │
                              ▼
                      Creates Blob → Downloads .html file
```

## Data Flow

### 1. Preview Flow
```
JSON Editor → parseLessonJson() → Lesson Object → renderDeckMarkup() 
    → HTML string → previewHost.innerHTML → Reveal.js initialize()
```

### 2. Export Flow
```
JSON Editor → getLessonFromEditor() → Lesson Object
    → preloadExportAssets() (fetches vendor files + js/deckRuntime.js once)
    → generatePresentationHTML(lesson, assets)
        → Pre-renders deck HTML via renderDeckMarkup(lesson) into <template>
        → Pre-renders mobile no-JS fallback via renderMobileStaticSlides()
        → Builds complete HTML document with:
            - Inlined CSS (reset + reveal + lesson styles)
            - Inlined Reveal.js library
            - Inlined shared runtime (js/deckRuntime.js)
            - Lesson JSON embedded as `var LESSON = {...}` (for JSON viewer)
        → Blob → File download
```

### 3. Hidden Slides Flow
```
Hidden Slides Editor (JSON array) → getHiddenSlidesFromJson()
    → Appended to last "list" slide without existing hiddenSlides
    → Rendered as vertical Reveal.js slides (Arrow Down to navigate)
```

## Key Architectural Patterns

### 1. Registry Pattern (js/registry.js)
- Central registry mapping slide type strings to render functions
- Extension point: Add new slide type by registering in `slideRegistry`
- Unknown types fall back to `renderUnknownSlide()` showing error UI

### 2. Shared Rendering Pipeline
- Single source of truth: `renderDeckMarkup()` (backed by `slideRegistry` + `templates/*`) renders slides for both live preview and pre-rendered offline export
- Templates are pure functions: `(slide, index, showAnswers?) → HTML string`
- No side effects in render functions; interactions and Reveal progress are bound via the shared `js/deckRuntime.js` runtime

### 3. Theme System (CSS Variables)
- Themes defined as CSS custom properties in `css/themes.css`
- Applied via `data-theme` attribute on `.lesson-deck`
- Three themes: `light-modern` (default), `dark-academy`, `pink-girly`
- Override via `<select id="theme-select">` in editor toolbar

### 4. Offline-First Export
- Export produces completely self-contained `presentation.html`
- No CDN dependencies; all vendor assets inlined
- Includes mobile fallback (static scrollable slides) for small screens
- Includes developer JSON viewer (Arrow Up on first slide)

## External Dependencies

| Dependency | Version | Purpose | Loading |
|------------|---------|---------|---------|
| Reveal.js | 5.2.1 | Presentation framework | Vendored in `vendor/reveal/` |
| Monaco Editor | 0.52.2 | JSON code editor | Vendored in `vendor/monaco/min/` |

Both are copied locally via `scripts/setup-vendor.ps1` — no CDN usage in production.

## Entry Points

| File | Role |
|------|------|
| `index.html` | Main HTML document; loads styles and `js/app.js` as ES module |
| `js/app.js` | Application bootstrap: Monaco init, event handlers, preview/export triggers |
| `js/renderer.js` | Core slide-rendering pipeline (shared by preview + export) |
| `js/deckRuntime.js` | Shared classic runtime for deck interactions, progress, and export boot |
| `js/exporter.js` | Asset preloading and offline HTML generation |

## Non-Goals / Out of Scope

- No backend API, authentication, or user accounts
- No database or persistent storage (lessons exist only in editor)
- No real-time collaboration
- No server-side rendering
- No build step (ES modules run directly in browser)