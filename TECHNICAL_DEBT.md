# Technical Debt & Assessment

## Executive Summary

AI Lesson Studio is a well-structured client-side application with a clean separation of concerns (registry → templates → renderer → app). However, as a zero-build, vanilla JS project that has grown organically, it carries several categories of technical debt that would impact maintainability, scalability, and developer experience if the project grows.

---

## 1. Architectural Problems

### 1.1 Manual Runtime Synchronization (Resolved)
**Location:** Previously `js/renderer.js` (`buildStandaloneRuntimeScript()`)

**Resolution:** Eliminated via export-time pre-rendering (`renderDeckMarkup()` baked into `<template id="lesson-deck-template">` inside `generatePresentationHTML()`) and the shared classic runtime `js/deckRuntime.js` used by both live preview and offline export. Slide templates, `slideRegistry`, and per-template `MAX_*` constants now have a single source of truth.

### 1.2 No Build System / Module Bundling
**Impact:**
- ES modules loaded via network (slow on cold start, fails on `file://`)
- No tree-shaking — entire Monaco Editor (200+ files) and Reveal.js loaded
- No minification in production
- No dead code elimination
- No TypeScript/type checking
- No linting/formatting enforcement

### 1.3 Single-Threaded Rendering
Large lessons (20+ slides) block the main thread during `renderDeckMarkup()` and `generatePresentationHTML()`. No Web Worker offloading for HTML generation.

### 1.4 No State Management Pattern
Application state scattered across:
- `slidesEditor`, `hiddenSlidesEditor` (Monaco instances)
- `previewReveal`, `previewDeckRoot` (Reveal.js instances)
- `assetCache` (module-level variable in `exporter.js`)
- `window.__exportAssetsReady`, `window.__previewResizeBound` (global flags)

No centralized store, no reactivity, no undo/redo.

---

## 2. Potential Bugs & Security Concerns

### 2.1 XSS via Lesson JSON (High)
**Location:** All template render functions use `escapeHtml()` but...

**Vectors:**
- `slide.title`, `slide.subtitle`, `slide.badge` — escaped ✓
- `slide.words[].example`, `synonyms`, `translation` — escaped ✓
- `slide.blocks[].text`, `highlights` — escaped via `applyHighlights()` ✓
- **But:** `slide.intro` in some templates — verify all use `escapeHtml()`
- **Hidden slides** merged from separate editor — same parsing path ✓

**Gap:** `data/sampleLesson.json` contains Russian text — ensure UTF-8 handling in export (appears fine, `JSON.stringify` preserves Unicode).

### 2.2 Prototype Pollution in `parseLessonJson()`
**Location:** `js/utils.js:23-53`

```javascript
data = JSON.parse(text);  // User-controlled input
// No validation of prototype properties
```

If JSON contains `__proto__` or `constructor` keys, could pollute `Object.prototype`. Mitigated by browser's JSON parser (ignores `__proto__` in modern engines), but not explicitly guarded.

### 2.3 `fetch()` in `exporter.js` Requires HTTP Server
**Location:** `js/exporter.js:13-24`

```javascript
const response = await fetch(url);  // Fails on file:// protocol
```

Error message in `app.js:133-136` hints at this but user may not understand. No graceful fallback or clear instruction in UI.

### 2.4 Monaco Worker Configuration Fragile
**Location:** `js/app.js:337-356`

Custom `MonacoEnvironment.getWorkerUrl` uses `data:` URL with inline script. Breaks if:
- CSP blocks `data:` workers
- Base URL calculation incorrect (subdirectory deployment)
- Monaco version changes worker entry point

### 2.5 No Content Security Policy
No CSP headers/meta tag. Inline scripts in export (`<script>var LESSON=...</script>`) and Monaco's `data:` worker would violate strict CSP.

---

## 3. Code Duplication

### 3.1 Template Rendering Patterns
Multiple templates duplicate similar structures:

| Pattern | Occurrences |
|---------|-------------|
| `badge` rendering | 11 templates |
| `title` + `intro` wrapper | 10 templates |
| `duo-card` / `duo-card-soft` container | 8 templates |
| `oral-list` + `oral-item` grid | 4 templates (`gap-fill`, `error-correction`, `guided-speaking`, `grammar-form`) |
| `quiz-item` + `mc-options` grid | 1 template but similar to oral |

**Example:** `renderGapFillSlide`, `renderErrorCorrectionSlide`, `renderGuidedSpeakingSlide` all produce nearly identical outer structure.

### 3.2 `fillBlank.js` vs `gapFill.js` vs `errorCorrection.js`
Shared logic for "prompt with blanks → show answer" duplicated across:
- `templates/fillBlank.js` (helpers)
- `templates/gapFill.js` (own implementation)
- `templates/errorCorrection.js` (similar but different icons)
- `templates/bookExercise.js` (uses `fillBlank.js` helpers)
- `templates/grammarForm.js` (uses `fillBlank.js` helpers)

### 3.3 CSS Duplication in `slides.css`
- `.slide-quiz-inner`, `.slide-oral-inner`, `.slide-speaking-inner`, `.slide-list-inner` — identical rules repeated
- Responsive breakpoints (760px/520px, 420px) duplicated across 15+ slide type blocks
- `.vocab-card-face` styles repeated in media queries

### 3.4 Export Runtime Duplication (Resolved)
Previously `buildStandaloneRuntimeScript()` duplicated the rendering pipeline in `js/renderer.js`. Replaced by export-time pre-rendering in `generatePresentationHTML()` and shared `js/deckRuntime.js`.

---

## 4. Performance Bottlenecks

### 4.1 Monaco Editor Load Time
- Loads `vendor/monaco/min/vs/loader.js` + `editor.main.js` + language workers
- ~2-3 MB JS parsed on startup
- No code splitting — loads TypeScript, JSON, HTML, CSS, YAML, etc. workers even though only JSON is used

### 4.2 Reveal.js Initialization on Every Preview
`mountPreview()` destroys and recreates Reveal.js instance on every "Preview" click:
```javascript
destroyPreviewReveal();  // previewReveal.destroy()
previewHost.innerHTML = renderDeckMarkup(...);
previewReveal = new Reveal(...);
previewReveal.initialize();
```
For large lessons, this causes visible flash and re-layout.

### 4.3 Export Asset Fetching on Every Download
`preloadExportAssets()` caches in memory but:
- First download triggers 6 parallel `fetch()` calls (blocking)
- No Service Worker / Cache API for offline asset caching
- Assets re-fetched on page reload

### 4.4 `applyHighlights()` O(n²) for Many Highlights
```javascript
for (const phrase of phrases) {  // phrases sorted by length desc
  html = html.replace(new RegExp(pattern, "gi"), ...);
}
```
Each phrase creates new RegExp and scans entire string. Fine for <10 highlights, slows with 50+.

### 4.5 Large Inline Script in Export
`generatePresentationHTML()` produces HTML with ~50 KB inline `<script>` (runtime) + ~200 KB Reveal.js + ~50 KB CSS. Total export ~300 KB+. Parsing this on mobile may be slow.

---

## 5. Maintainability Issues

### 5.1 No Type Definitions
- No TypeScript
- No JSDoc `@typedef` for lesson/slide shapes
- IDE autocomplete limited to runtime inference
- Adding slide type: easy to miss required fields

### 5.2 Inconsistent Error Handling
| Location | Pattern |
|----------|---------|
| `app.js:runPreview()` | `try/catch` → `setStatus(err.message)` |
| `app.js:runDownload()` | `try/catch` → `setStatus(err.message + hint)` |
| `utils.js:parseLessonJson()` | Throws `Error` with messages |
| `exporter.js:fetchText()` | Throws `Error` with status |
| Templates | Return error HTML (e.g., `oral-item-error`) |

No unified error type, no error codes, no logging.

### 5.3 Magic Numbers Scattered
| Constant | Location | Should Be |
|----------|----------|-----------|
| `WORD_BANK_SIZE = 6` | `utils.js` | Single source (already imported by `wordBank.js`) |
| `MAX_GAP_ITEMS = 4` | `gapFill.js` | Central config |
| `MAX_MC_QUESTIONS = 4` | `multipleChoice.js` | Central config |
| `MAX_ERROR_ITEMS = 4` | `errorCorrection.js` | Central config |
| `MAX_SPEAKING_PROMPTS = 6` | `guidedSpeaking.js` | Central config |
| `MAX_LIST_ITEMS = 12` | `listSlide.js` | Central config |
| `MAX_BOOK_ITEMS = 10` | `bookExercise.js` | Central config |
| `MAX_GRAMMAR_ITEMS = 8` | `grammarForm.js` | Central config |

*(Runtime duplication of these constants in `buildStandaloneRuntimeScript()` has been removed; each constant now exists only in its template or `utils.js`.)*

### 5.4 Hardcoded Theme List
`THEMES = ["light-modern", "dark-academy", "pink-girly"]` in `utils.js` + `index.html` `<select>` + `themes.css` — three places to update.

### 5.5 No Automated Tests
Zero test coverage. Regression risk high for:
- JSON parsing edge cases
- Hidden slides merging logic
- Theme resolution
- Export HTML validity
- Mobile fallback rendering

### 5.6 Accessibility Gaps
- Monaco editor: `aria-label` present but no live region for errors
- Reveal.js deck: keyboard navigation works but ARIA labels minimal
- Vocabulary cards: `aria-pressed` toggled but no `role="switch"` 
- Progress dots: `aria-label` present but not announced on change
- Export download: no confirmation/announcement for screen readers

### 5.7 Browser Compatibility Risks
- `Array.from({ length })` — OK (all modern browsers)
- `String.prototype.replaceAll` — NOT used (good)
- `crypto.randomUUID` — NOT used
- `navigator.clipboard` — Used in `copyPrompt()`; fails on insecure contexts (HTTP localhost OK, file:// fails)
- `AudioContext` — Used for sounds; requires user gesture (click handler satisfies)
- `fetch()` — Required for export; fails on `file://`

---

## 6. Improvement Opportunities (Prioritized)

### P0 — Critical (Blockers for Production Use)
1. ~~**Eliminate runtime duplication**~~ *(Done — resolved via export-time pre-rendering + `js/deckRuntime.js`)*
2. **Add build system** — Optional future step if TypeScript, minification, or CSP-compatible bundling is needed
3. **Fix `file://` export** — Either document clearly or use Service Worker to cache assets

### P1 — High (Significant Risk Reduction)
4. **Centralize slide limits** — Single config object imported by templates + runtime
5. **Unify error handling** — Custom error classes, centralized `handleError()` in app
6. **Add JSON Schema / TypeScript types** — For lesson/slide validation and IDE support
7. **Consolidate oral-practice templates** — Shared base renderer for gap-fill, error-correction, guided-speaking, grammar-form

### P2 — Medium (Developer Experience)
8. **Add unit tests** — Vitest/Jest for utils, parsing, rendering pure functions
9. **Extract shared CSS** — Reduce `slides.css` duplication via shared utility classes
10. **Monaco optimization** — Load only JSON language worker; lazy-load editor
11. **Theme config centralization** — Single source for theme list

### P3 — Low (Polish)
12. **Accessibility audit** — ARIA roles, live regions, focus management
13. **Performance monitoring** — Measure render time for large lessons
14. **Undo/redo in editor** — Monaco supports it; wire up toolbar buttons
15. **Lesson validation** — Schema validation on parse with friendly errors

---

## 7. Risk Assessment Matrix

| Area | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Export/preview drift | High | High | Build-time bundling (P0) |
| XSS via lesson JSON | Low | High | Audit all `escapeHtml()` calls; add CSP |
| Monaco worker failure | Medium | Medium | Test on target browsers; document CSP |
| Large lesson performance | Medium | Medium | Web Worker for render; virtual scrolling |
| Theme/config drift | Medium | Low | Centralize constants (P1) |
| Template duplication | High | Low | Refactor shared base (P1) |
| No tests regression | High | Medium | Add test suite (P2) |

---

## 8. Recommended Next Steps for New Developer

1. **Run the app locally** — Follow README + DEVELOPMENT_GUIDELINES
2. **Read ARCHITECTURE.md** — Understand data flow (editor → renderer → preview/export)
3. **Trace a slide type** — Pick `word-bank`: `templates/wordBank.js` → `registry.js` → `renderer.js` → `app.js`
4. **Try adding a dummy slide type** — Follow "Adding a New Slide Type" in DEVELOPMENT_GUIDELINES
5. **Inspect export output** — Download a presentation, open in text editor, see inlined runtime
6. **Identify one P1 item** — e.g., centralize `MAX_*` constants — and implement as learning exercise