# Development Guidelines

## Prerequisites

- **Node.js** (for `npx serve` and vendor install script)
- **Modern browser** with ES module support (Chrome 89+, Firefox 90+, Safari 15+, Edge 89+)
- **Local HTTP server** required — ES modules and `fetch()` for vendor assets fail on `file://` protocol

## Quick Start

```bash
# 1. Install vendor libraries (run from project root)
npm install reveal.js@5.2.1 monaco-editor@0.52.2 --no-save

# 2. Copy to vendor/ (or run scripts/setup-vendor.ps1 on Windows)
mkdir -p vendor/reveal vendor/monaco/min
cp -r node_modules/reveal.js/dist/* vendor/reveal/
cp -r node_modules/monaco-editor/min vendor/monaco/

# 3. Start local server
npx --yes serve -p 3000

# 4. Open http://localhost:3000
```

**Windows PowerShell:**
```powershell
# Run the setup script
.\scripts\setup-vendor.ps1

# Then start server
npx --yes serve -p 3000
```

## Project Conventions

### Code Style

- **Vanilla ES Modules** — No bundler, no transpiler. Code runs natively in browser.
- **No TypeScript** — Plain JavaScript with JSDoc comments for key functions.
- **Semicolons** — Used consistently.
- **Single quotes** — For strings.
- **2-space indentation** — No tabs.
- **Named exports** — All modules use `export function` / `export const`.
- **JSDoc for public APIs** — Especially render functions and utilities.

### File Organization

| Layer | Pattern |
|-------|---------|
| Templates | One file per slide type in `templates/`; exports `renderXxxSlide(slide, index, showAnswers?)` |
| Registry | `js/registry.js` imports all templates, exports `slideRegistry` object |
| Renderer | `js/renderer.js` imports registry + utils, orchestrates deck rendering |
| App | `js/app.js` wires UI, Monaco, preview, export |
| Utils | `js/utils.js` — pure functions only, no DOM dependencies |
| Styles | Component-scoped CSS in `css/slides.css`; themes in `css/themes.css` via CSS variables |

### Adding a New Slide Type

1. **Create template** — `templates/mySlide.js`
   ```javascript
   import { escapeHtml } from "../js/utils.js";

   export function renderMySlide(slide, index, showAnswers = false) {
     // Return HTML string for a <section>
   }
   ```

2. **Register** — Add to `slideRegistry` in `js/registry.js`:
   ```javascript
   import { renderMySlide } from "../templates/mySlide.js";
   export const slideRegistry = {
     // ...existing
     "my-slide": renderMySlide,
   };
   ```

3. **Add styles** — In `css/slides.css`, follow existing patterns:
   - Use CSS variables from `themes.css` (`var(--accent)`, `var(--bg)`, etc.)
   - Include responsive breakpoints at 760px/520px and 420px
   - Use `.slide-my-slide` class on `<section>`

4. **Add interactions (if needed)** — Extend `bindDeckInteractions()` in `js/deckRuntime.js` for click/keyboard handlers.

5. **Document in PROMPT_TEXT** — Add JSON schema to `PROMPT_TEXT` constant in `app.js` for AI prompt copying.

*(Note: Both live preview and offline export use `renderDeckMarkup()` + `slideRegistry` directly — no export runtime sync step is required.)*

### Theming

- **CSS Variables only** — All colors, spacing, fonts defined in `css/themes.css` as `--variable-name`
- **Three themes** — `light-modern` (default), `dark-academy`, `pink-girly`
- **Apply theme** — Set `data-theme="theme-name"` on `.lesson-deck` element
- **Override in editor** — Theme select dropdown calls `runPreview()` on change
- **Export respects theme** — `resolveTheme(lesson, override)` determines exported theme

### JSON Lesson Format

Root is either:
- **Array of slides** — `{ theme: "light-modern", slides: [...] }` (wrapped by `parseLessonJson`)
- **Object with slides array** — `{ theme: "...", slides: [...] }`
- **Single slide object** — Wrapped into single-slide lesson

Each slide requires `type` string matching a registered renderer.

Common optional fields:
- `badge` — Category label (shown as pill)
- `title` — Slide heading
- `intro` — Instructional text
- `hiddenSlides` — Array of vertical bonus slides (navigate with Arrow Down/Up)

### Hidden Slides

- Edited in separate Monaco tab ("Hidden Slides")
- Merged at preview/export into last `list` slide without existing `hiddenSlides`
- Rendered as vertical Reveal.js slides (parent horizontal, children vertical)
- Progress indicator shows "Extra X of Y" for hidden slides

## Development Workflow

### Making Changes

1. Edit source files directly — no build step
2. Refresh browser to see changes (ES modules cache-bust via query params if needed)
3. For CSS changes: hot-reload works automatically
4. For JS changes: full reload required (modules are cached)

### Testing

**No automated test suite exists.** Manual verification:

| Feature | Test Method |
|---------|-------------|
| Preview | Click "Preview" button; verify Reveal.js deck renders |
| Navigation | Arrow keys, progress dots, vertical (Arrow Down/Up) |
| Theme switch | Change dropdown; click Preview; verify colors |
| Export | Click "Download"; open downloaded `.html` offline |
| Mobile fallback | Resize browser < 760px; verify static scrollable view |
| Monaco editing | Type invalid JSON; verify error handling |
| Format JSON | Shift+Alt+F or Format button; verify pretty-print |
| Hidden slides | Add to Hidden tab; verify appear in preview/export |

### Debugging

- **Browser DevTools** — Console for errors, Network tab for asset loading
- **Monaco errors** — Shown in editor inline + status message
- **Reveal.js** — `Reveal` instance on `previewReveal` (in `app.js` scope)
- **Export issues** — Check status message; "Open this app via a local server" hint means `fetch()` failed (file:// protocol)

## Common Tasks

### Update Reveal.js / Monaco Version

1. Update versions in `scripts/setup-vendor.ps1` and README
2. Re-run setup script
3. Check for breaking changes in Reveal.js API (options, events)
4. Verify export still works (Reveal.js is inlined)

### Add a New Theme

1. Add new `[data-theme="theme-name"]` block in `css/themes.css`
2. Add `<option value="theme-name">Label</option>` in `index.html`
3. Add to `THEMES` array in `js/utils.js`
4. Test all slide types in new theme

### Modify Export Output

- **HTML structure** — Edit `generatePresentationHTML()` in `js/renderer.js`
- **Inlined assets** — Modify `preloadExportAssets()` in `js/exporter.js`
- **Shared deck runtime / boot** — Edit `js/deckRuntime.js` (used by both preview and export)
- **Mobile fallback CSS** — Inside `generatePresentationHTML()` template literal

## Known Constraints

| Constraint | Impact |
|------------|--------|
| No build step | Must run local server; no minification/bundling |
| No TypeScript | No compile-time type checking |
| Single-threaded | Large lessons may block main thread during render |
| Monaco worker | Requires `MonacoEnvironment.getWorkerUrl` workaround for local files |

## Git Practices

- **Vendor files ignored** — `.gitignore` excludes `vendor/`, `node_modules/`
- **Commit source only** — `css/`, `js/`, `templates/`, `data/`, `index.html`, `README.md`, `scripts/`
- **No package.json** — Dependencies managed via setup script, not npm