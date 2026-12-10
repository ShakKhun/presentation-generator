/**
 * Shared slide-rendering pipeline for preview and offline export.
 *
 * renderDeckMarkup(lesson, themeOverride) is the single source of truth for
 * deck HTML used by both the live preview host and pre-rendered offline export.
 */

import { slideRegistry, renderUnknownSlide } from "./registry.js";
import { resolveTheme, escapeHtml } from "./utils.js";
import { getLessonTitle } from "./lessonMeta.js";

function getRuntime() {
  const runtime = globalThis.LessonDeckRuntime;
  if (!runtime) {
    throw new Error("LessonDeckRuntime is not loaded. Ensure js/deckRuntime.js is included.");
  }
  return runtime;
}

export const REVEAL_OPTIONS = globalThis.LessonDeckRuntime?.REVEAL_OPTIONS;

export const PREVIEW_REVEAL_OPTIONS = {
  ...(REVEAL_OPTIONS || {}),
  embedded: true,
  keyboardCondition: "focused",
};

export function updateDeckProgress(rootEl, revealInstance) {
  return getRuntime().updateDeckProgress(rootEl, revealInstance);
}

export function bindDeckProgress(rootEl, revealInstance) {
  return getRuntime().bindDeckProgress(rootEl, revealInstance);
}

export function bindDeckInteractions(rootEl) {
  return getRuntime().bindDeckInteractions(rootEl);
}

export function renderSlide(slide, index) {
  const render = slideRegistry[slide.type];
  if (render) return render(slide, index);
  return renderUnknownSlide(slide, index);
}

export function getHiddenSlides(slide) {
  const hiddenSlides = slide?.hiddenSlides || slide?.bonusSlides || slide?.extraSlides;
  return Array.isArray(hiddenSlides) ? hiddenSlides : [];
}

export function renderSlideStack(slide, index) {
  const hiddenSlides = getHiddenSlides(slide);
  if (!hiddenSlides.length) return renderSlide(slide, index);

  return (
    `<section class="hidden-slide-stack" data-hidden-slides="${hiddenSlides.length}">` +
    renderSlide(slide, index) +
    hiddenSlides.map((hiddenSlide, i) => renderSlide(hiddenSlide, `${index}.${i + 1}`)).join("\n") +
    `</section>`
  );
}

export function renderSlides(slides) {
  if (!Array.isArray(slides)) return "";
  return slides.map((slide, i) => renderSlideStack(slide, i)).join("\n");
}

const MOBILE_STATIC_ANSWER_TYPES = new Set([
  "gap-fill",
  "multiple-choice",
  "error-correction",
]);

function addClassToSection(html, className) {
  return String(html).replace('<section class="', `<section class="${className} `);
}

function renderMobileStaticAnswerSlide(slide) {
  if (!MOBILE_STATIC_ANSWER_TYPES.has(slide?.type)) return "";

  const answerSlide = {
    ...slide,
    title: `${slide.title || "Answers"} · Answers`,
  };

  const render = slideRegistry[slide.type];
  if (!render) return "";

  return addClassToSection(render(answerSlide, null, true), "mobile-answer-slide");
}

function renderMobileStaticSlideGroup(slide, index) {
  return renderSlide(slide, index) + renderMobileStaticAnswerSlide(slide);
}

function renderMobileStaticSlideStack(slide, index) {
  const hiddenSlides = getHiddenSlides(slide);
  if (!hiddenSlides.length) return renderMobileStaticSlideGroup(slide, index);

  return (
    `<section class="hidden-slide-stack" data-hidden-slides="${hiddenSlides.length}">` +
    renderMobileStaticSlideGroup(slide, index) +
    hiddenSlides
      .map((hiddenSlide, i) => renderMobileStaticSlideGroup(hiddenSlide, `${index}.${i + 1}`))
      .join("\n") +
    `</section>`
  );
}

export function renderMobileStaticSlides(slides) {
  if (!Array.isArray(slides)) return "";
  return slides.map((slide, i) => renderMobileStaticSlideStack(slide, i)).join("\n");
}

export function renderProgressDots(total) {
  const count = Math.max(Number(total) || 1, 1);
  return Array.from({ length: count }, (_, i) => {
    const slideNumber = i + 1;
    return `<span class="deck-progress-dot${i === 0 ? " is-active" : ""}" aria-label="Slide ${slideNumber}${i === 0 ? ", current" : ""}"></span>`;
  }).join("");
}

/**
 * Deck markup shared by live preview and pre-rendered offline export.
 */
export function renderDeckMarkup(lesson, themeOverride) {
  const theme = resolveTheme(lesson, themeOverride);
  const slidesHtml = renderSlides(lesson.slides);
  const slideCount = Array.isArray(lesson.slides) ? lesson.slides.length : 1;

  return (
    `<div class="lesson-deck" data-theme="${escapeHtml(theme)}">` +
    `<div class="deck-stage">` +
    `<div class="reveal">` +
    `<div class="slides">${slidesHtml}</div>` +
    `</div>` +
    `</div>` +
    `<div class="deck-progress" role="status" aria-live="polite">` +
    `<span class="deck-progress-dots" aria-hidden="true">${renderProgressDots(slideCount)}</span>` +
    `<span class="deck-progress-text">Slide 1 of ${slideCount}</span>` +
    `</div>` +
    `</div>`
  );
}

/** Prevent inline script from breaking out of <script> tags in exported HTML. */
function escapeScriptForHtml(code) {
  return String(code).replace(/<\/script/gi, "<\\/script");
}

/**
 * Full offline HTML document — pre-renders deck HTML via renderDeckMarkup().
 *
 * @param {object} lessonData - Parsed lesson JSON
 * @param {object} assets - Inlined vendor + app assets
 * @param {string} assets.resetCss
 * @param {string} assets.revealCss
 * @param {string} assets.revealJs
 * @param {string} assets.lessonCss - base + themes + components + slides
 * @param {string} [assets.ttsJs] - reusable SpeechSynthesis TTS manager
 * @param {string} assets.runtimeJs - shared deckRuntime.js script
 */
export function generatePresentationHTML(lessonData, assets) {
  const title = getLessonTitle(lessonData);
  const lessonJson = JSON.stringify(lessonData).replace(/</g, "\\u003c");
  const staticTheme = resolveTheme(lessonData);
  const staticSlidesHtml = renderMobileStaticSlides(lessonData.slides);
  const deckHtml = renderDeckMarkup(lessonData).replace(/<\/template/gi, "&lt;/template");

  return (
    `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
${assets.resetCss}
${assets.revealCss}
${assets.lessonCss}
html, body { margin: 0; min-height: 100%; background: var(--deck-shell, #ede8df); }
html.presentation-enhanced, body.presentation-enhanced { height: 100%; overflow: hidden; }
#lesson-root { width: 100vw; min-height: 100vh; position: relative; background: var(--deck-shell, #ede8df); }
#lesson-root.is-enhanced { height: 100vh; overflow: hidden; }
#lesson-root.is-enhanced .lesson-deck { position: absolute; inset: 0; width: 100%; height: 100%; }
.presentation-loading {
  min-height: 100%;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  box-sizing: border-box;
  color: #1a2b3c;
  font: 600 1rem/1.5 "Segoe UI", system-ui, sans-serif;
  text-align: center;
}
.presentation-loading p {
  max-width: 30rem;
  margin: 0;
}
.mobile-static-deck {
  display: none;
}
@media (max-width: 760px), (max-height: 520px) {
  #lesson-root:not(.is-enhanced) {
    width: 100%;
    min-height: 100vh;
    overflow: visible;
  }

  #lesson-root:not(.is-enhanced) .presentation-loading {
    display: none;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: 100%;
    min-height: 100vh;
    padding: 0.55rem;
    box-sizing: border-box;
    background: var(--deck-shell, #ede8df);
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck > section.hidden-slide-stack {
    display: contents !important;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck section {
    width: 100%;
    min-height: calc(100dvh - 1.1rem);
    box-sizing: border-box;
    border-radius: 14px;
    background: var(--bg);
    box-shadow: 0 10px 24px rgba(26, 43, 60, 0.12);
    overflow: hidden;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck .vocab-card {
    cursor: default;
    pointer-events: none;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck .oral-answer-btn,
  #lesson-root:not(.is-enhanced) .mobile-static-deck .quiz-check-btn {
    display: none;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck .vocab-card-inner {
    min-height: 0;
    transform: none;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck .vocab-card-face.front {
    display: none;
  }

  #lesson-root:not(.is-enhanced) .mobile-static-deck .vocab-card-face.back {
    position: static;
    transform: none;
    min-height: 100%;
  }
}
  </style>
  <style>
    .json-viewer-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.75);
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      box-sizing: border-box;
    }

    .json-viewer-overlay[hidden] {
      display: none;
    }

    .json-viewer-panel {
      background: #fff;
      border-radius: 12px;
      width: 100%;
      max-width: 860px;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
    }

    .json-viewer-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.85rem 1.25rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.08);
      background: #fafafa;
    }

    .json-viewer-header span {
      font: 700 0.95rem/1.2 "Segoe UI", system-ui, sans-serif;
      color: #1a2b3c;
    }

    .json-viewer-close {
      background: transparent;
      border: none;
      font-size: 1.5rem;
      line-height: 1;
      color: #6b7280;
      cursor: pointer;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      transition: background 0.15s, color 0.15s;
    }

    .json-viewer-close:hover {
      background: rgba(0, 0, 0, 0.06);
      color: #111827;
    }

    .json-viewer-copy {
      background: #1a2b3c;
      border: none;
      font: 700 0.78rem/1.2 "Segoe UI", system-ui, sans-serif;
      color: #fff;
      cursor: pointer;
      padding: 0.35rem 0.75rem;
      border-radius: 6px;
      letter-spacing: 0.02em;
      transition: filter 0.15s;
    }

    .json-viewer-copy:hover {
      filter: brightness(1.15);
    }

    .json-viewer-body {
      margin: 0;
      padding: 1.25rem;
      overflow: auto;
      font: 400 0.85rem/1.6 "SF Mono", "Fira Code", "Consolas", monospace;
      color: #1f2937;
      background: #fff;
      flex: 1;
    }

    .json-viewer-panels {
      display: flex;
      flex: 1;
      min-height: 0;
      overflow: hidden;
      border-top: 1px solid rgba(0, 0, 0, 0.08);
    }

    .json-viewer-panel-col {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .json-viewer-panel-col + .json-viewer-panel-col {
      border-left: 1px solid rgba(0, 0, 0, 0.08);
    }

    .json-viewer-panel-title {
      padding: 0.45rem 1.25rem;
      font: 700 0.78rem/1.2 "Segoe UI", system-ui, sans-serif;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      background: #fafafa;
      border-bottom: 1px solid rgba(0, 0, 0, 0.06);
      flex-shrink: 0;
    }

    .json-viewer-panel-col .json-viewer-body {
      padding-top: 1rem;
    }
  </style>
</head>
<body>
  <div id="lesson-root">
    <div class="presentation-loading">
      <p>Loading presentation... If this message stays visible, open the file in Safari from a web link or local server. Some iPhone file previews block presentation scripts.</p>
    </div>
    <noscript>
      <div class="presentation-loading">
        <p>JavaScript is required to show this presentation.</p>
      </div>
    </noscript>
    <div class="lesson-deck mobile-static-deck" data-theme="${escapeHtml(staticTheme)}" aria-label="Mobile presentation preview">
${staticSlidesHtml}
    </div>
    <template id="lesson-deck-template">
${deckHtml}
    </template>
  </div>
  <script>
${escapeScriptForHtml(assets.revealJs)}
  <\/script>
  <script>
${assets.ttsJs ? escapeScriptForHtml(assets.ttsJs) + "\n" : ""}${escapeScriptForHtml(assets.runtimeJs)}
var LESSON = ${lessonJson};
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () { LessonDeckRuntime.bootLesson(LESSON); });
} else {
  LessonDeckRuntime.bootLesson(LESSON);
}
  <\/script>
</body>
</html>`
  );
}
