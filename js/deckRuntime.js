/**
 * Shared deck runtime for both live preview (index.html) and offline export
 * (presentation.html). Written as an IIFE so it runs identically via <script>
 * in the Studio and inlined in standalone file:// exports without build tools.
 */
(function (global) {
  "use strict";

  const REVEAL_OPTIONS = {
    hash: true,
    controls: false,
    progress: false,
    center: true,
    disableLayout: true,
    touch: true,
    keyboard: true,
    transition: "slide",
    transitionSpeed: "default",
    backgroundTransition: "fade",
    width: 1280,
    height: 720,
    margin: 0.08,
    minScale: 0.2,
    maxScale: 2.0,
  };

  function playSuccessSound() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [
        [523.25, 0, 0.12],
        [659.25, 0.07, 0.12],
        [783.99, 0.14, 0.12],
        [1046.5, 0.21, 0.22],
      ].forEach(([freq, offset, duration]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.22, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + duration + 0.06);
      });
      setTimeout(() => {
        ctx.close();
      }, 600);
    } catch (_) {}
  }

  function playErrorSound() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [
        [180, 0, 0.12],
        [140, 0.1, 0.15],
      ].forEach(([freq, offset, duration]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.14, now + offset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + duration + 0.06);
      });
      setTimeout(() => {
        ctx.close();
      }, 600);
    } catch (_) {}
  }

  function showQuizFeedback(item, message, kind) {
    const feedback = item.querySelector(".quiz-feedback");
    if (!feedback) return;
    feedback.hidden = false;
    feedback.textContent = message;
    feedback.className = "quiz-feedback " + kind;
  }

  function selectMcOption(optionBtn) {
    const item = optionBtn.closest(".mc-item");
    if (!item || item.classList.contains("is-locked")) return;

    item.querySelectorAll(".mc-option").forEach((btn) => {
      btn.classList.remove("is-selected");
      btn.setAttribute("aria-pressed", "false");
    });
    optionBtn.classList.add("is-selected");
    optionBtn.setAttribute("aria-pressed", "true");
  }

  function checkMcItem(item) {
    if (item.classList.contains("is-locked")) return;

    const selected = item.querySelector(".mc-option.is-selected");
    if (!selected) {
      showQuizFeedback(item, "Choose an answer first.", "is-neutral");
      return;
    }

    const chosen = parseInt(selected.dataset.optionIndex, 10);
    const correct = parseInt(item.dataset.correct, 10);
    const options = item.querySelectorAll(".mc-option");

    if (chosen === correct) {
      item.classList.add("is-locked");
      options.forEach((btn, i) => {
        btn.disabled = true;
        btn.classList.toggle("is-correct", i === correct);
      });
      item.querySelector(".quiz-check-btn").disabled = true;
      showQuizFeedback(item, "Correct!", "is-success");
      playSuccessSound();
    } else {
      selected.classList.add("is-wrong");
      showQuizFeedback(item, "Not quite — try again!", "is-error");
      playErrorSound();
      setTimeout(() => {
        if (!item.classList.contains("is-locked")) {
          selected.classList.remove("is-wrong");
        }
      }, 600);
    }
  }

  function handleQuizCheck(btn) {
    const item = btn.closest(".mc-item");
    if (!item) return;
    checkMcItem(item);
  }

  function revealOralAnswer(btn) {
    const item = btn.closest(".oral-item");
    if (!item) return;

    const answer = item.querySelector(".duo-card-answer");
    if (!answer) return;

    answer.hidden = false;
    btn.hidden = true;
    playSuccessSound();
  }

  function bindQuizInteractions(rootEl) {
    rootEl.addEventListener("click", (e) => {
      const oralAnswerBtn = e.target.closest(".oral-answer-btn");
      if (oralAnswerBtn && rootEl.contains(oralAnswerBtn)) {
        e.stopPropagation();
        revealOralAnswer(oralAnswerBtn);
        return;
      }

      const checkBtn = e.target.closest(".quiz-check-btn");
      if (checkBtn && rootEl.contains(checkBtn)) {
        e.stopPropagation();
        handleQuizCheck(checkBtn);
        return;
      }

      const mcOption = e.target.closest(".mc-option");
      if (mcOption && rootEl.contains(mcOption) && !mcOption.disabled) {
        e.stopPropagation();
        selectMcOption(mcOption);
      }
    });
  }

  function toggleBookAnswers(scopeEl) {
    const panel = scopeEl.querySelector(".book-answers");
    const btn = scopeEl.querySelector(".book-toggle-btn");
    if (!panel) return;

    const isHidden = panel.hidden;
    panel.hidden = !isHidden;

    if (btn) {
      btn.textContent = isHidden ? "Hide answers" : "Show answers";
      btn.setAttribute("aria-expanded", String(isHidden));
      if (isHidden) {
        playSuccessSound();
      }
    }
  }

  function toggleVocabCardFlip(card, moveFocus = false) {
    if (!card) return;
    const flipped = card.classList.toggle("is-flipped");
    card.querySelectorAll(".vocab-flip-trigger").forEach((trigger) => {
      trigger.setAttribute("aria-pressed", flipped ? "true" : "false");
    });

    if (moveFocus) {
      const targetTrigger = card.querySelector(
        flipped
          ? ".vocab-card-face.back .vocab-flip-trigger"
          : ".vocab-card-face.front .vocab-flip-trigger"
      );
      if (targetTrigger) {
        targetTrigger.focus({ preventScroll: true });
      }
    }
  }

  function speakVocabCard(rootEl, card, audioBtn, ttsState) {
    const ttsApi = global.LessonTTS;
    const tts = ttsApi && typeof ttsApi.getDefaultTTS === "function"
      ? ttsApi.getDefaultTTS()
      : null;
    if (!tts || !tts.isSupported()) return;

    const word = (audioBtn && audioBtn.dataset.ttsWord) || card.dataset.word || "";
    if (!word) return;

    rootEl.querySelectorAll(".vocab-audio-btn.is-speaking").forEach((btn) => {
      btn.classList.remove("is-speaking");
    });

    const token = ++ttsState.token;
    card.querySelectorAll(".vocab-audio-btn").forEach((btn) => {
      btn.classList.add("is-speaking");
    });

    Promise.resolve(tts.speak(word))
      .catch(() => {})
      .finally(() => {
        if (ttsState.token === token) {
          card.querySelectorAll(".vocab-audio-btn").forEach((btn) => {
            btn.classList.remove("is-speaking");
          });
        }
      });
  }

  function bindWordBankInteractions(rootEl) {
    const ttsApi = global.LessonTTS;
    const ttsSupported = Boolean(
      ttsApi && typeof ttsApi.isSupported === "function" && ttsApi.isSupported()
    );
    const ttsState = { token: 0 };

    if (!ttsSupported) {
      rootEl.querySelectorAll(".vocab-audio-btn").forEach((btn) => {
        btn.hidden = true;
        btn.disabled = true;
      });
    }

    rootEl.addEventListener("keydown", (e) => {
      if (
        (e.key === " " || e.key === "Enter") &&
        e.target.closest(".vocab-card:not(.empty) button")
      ) {
        e.stopPropagation();
      }
    });

    rootEl.addEventListener("click", (e) => {
      const audioBtn = e.target.closest(".vocab-audio-btn");
      if (audioBtn && rootEl.contains(audioBtn)) {
        e.stopPropagation();
        const card = audioBtn.closest(".vocab-card:not(.empty)");
        if (card) speakVocabCard(rootEl, card, audioBtn, ttsState);
        return;
      }

      const card = e.target.closest(".vocab-card:not(.empty)");
      if (!card || !rootEl.contains(card)) return;
      e.stopPropagation();
      const fromFlipTrigger = Boolean(e.target.closest(".vocab-flip-trigger"));
      toggleVocabCardFlip(card, fromFlipTrigger);
    });
  }

  /**
   * Bind flip-card, quiz, oral-reveal, and book-exercise interactions via event delegation.
   */
  function bindDeckInteractions(rootEl) {
    bindWordBankInteractions(rootEl);

    bindQuizInteractions(rootEl);

    rootEl.addEventListener("click", (e) => {
      const bookBtn = e.target.closest(".book-toggle-btn");
      if (bookBtn && rootEl.contains(bookBtn)) {
        e.stopPropagation();
        const slideScope = bookBtn.closest(".slide-book-exercise") || rootEl;
        toggleBookAnswers(slideScope);
      }
    });
  }

  function updateDeckProgress(rootEl, revealInstance) {
    const progressEl = rootEl.querySelector(".deck-progress");
    if (!progressEl) return;

    const textEl = progressEl.querySelector(".deck-progress-text");
    const dotsEl = progressEl.querySelector(".deck-progress-dots");
    let total = rootEl.querySelectorAll(".slides > section").length;
    let current = 1;
    let verticalIndex = 0;
    let verticalTotal = 0;

    try {
      if (typeof revealInstance?.getHorizontalSlides === "function") {
        total = revealInstance.getHorizontalSlides().length;
      }
      if (typeof revealInstance?.getIndices === "function") {
        const indices = revealInstance.getIndices();
        current = (indices.h || 0) + 1;
        verticalIndex = indices.v || 0;

        const stack = rootEl.querySelectorAll(".slides > section")[indices.h || 0];
        verticalTotal = stack ? stack.querySelectorAll(":scope > section").length : 0;
      }
    } catch {
      /* Reveal may not have finished its first layout yet. */
    }

    const safeTotal = Math.max(total, 1);
    const safeCurrent = Math.min(Math.max(current, 1), safeTotal);
    const isHiddenSlide = verticalIndex > 0;

    if (textEl) {
      textEl.textContent = isHiddenSlide
        ? `Extra ${verticalIndex} of ${Math.max(verticalTotal - 1, 1)}`
        : `Slide ${safeCurrent} of ${safeTotal}`;
    }
    if (dotsEl) {
      dotsEl.innerHTML = Array.from({ length: safeTotal }, (_, i) => {
        const slideNumber = i + 1;
        const isActive = slideNumber === safeCurrent;
        return `<span class="deck-progress-dot${isActive ? " is-active" : ""}" aria-label="Slide ${slideNumber}${isActive ? ", current" : ""}"></span>`;
      }).join("");
    }
    progressEl.setAttribute(
      "aria-label",
      `Presentation progress: slide ${safeCurrent} of ${safeTotal}`
    );
  }

  function bindDeckProgress(rootEl, revealInstance) {
    updateDeckProgress(rootEl, revealInstance);
    revealInstance.on("ready", () => updateDeckProgress(rootEl, revealInstance));
    revealInstance.on("slidechanged", () => {
      updateDeckProgress(rootEl, revealInstance);
      if (global.LessonTTS && typeof global.LessonTTS.getDefaultTTS === "function") {
        global.LessonTTS.getDefaultTTS().stop();
      }
      rootEl.querySelectorAll(".vocab-audio-btn.is-speaking").forEach((btn) => {
        btn.classList.remove("is-speaking");
      });
    });
  }

  function hideJsonViewer() {
    const overlay = document.getElementById("json-viewer-overlay");
    if (overlay) overlay.hidden = true;
  }

  function showJsonViewer(lesson) {
    const data = lesson || global.LESSON || {};
    let overlay = document.getElementById("json-viewer-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "json-viewer-overlay";
      overlay.className = "json-viewer-overlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-label", "Lesson JSON Viewer");
    }

    const mainText =
      typeof data._mainSlides === "string"
        ? data._mainSlides
        : JSON.stringify(data, null, 2);
    const hiddenText =
      typeof data._hiddenSlides === "string"
        ? data._hiddenSlides || "[]"
        : "[]";

    overlay.innerHTML =
      '<div class="json-viewer-panel">' +
        '<div class="json-viewer-header">' +
          "<span>Lesson JSON (Developer View)</span>" +
          '<div style="display:flex;gap:0.5rem;">' +
            '<button class="json-viewer-copy" aria-label="Copy main JSON">Copy</button>' +
            '<button class="json-viewer-copy json-viewer-copy--hidden" aria-label="Copy hidden JSON">Copy Hidden</button>' +
            '<button class="json-viewer-close" aria-label="Close">&times;</button>' +
          "</div>" +
        "</div>" +
        '<div class="json-viewer-panels">' +
          '<div class="json-viewer-panel-col">' +
            '<div class="json-viewer-panel-title">Main Slides</div>' +
            '<pre class="json-viewer-body json-viewer-body--main"></pre>' +
          "</div>" +
          '<div class="json-viewer-panel-col">' +
            '<div class="json-viewer-panel-title">Hidden Slides</div>' +
            '<pre class="json-viewer-body json-viewer-body--hidden"></pre>' +
          "</div>" +
        "</div>" +
      "</div>";

    overlay.querySelector(".json-viewer-body--main").textContent = mainText;
    overlay.querySelector(".json-viewer-body--hidden").textContent = hiddenText;
    document.body.appendChild(overlay);

    overlay.querySelector(".json-viewer-close").addEventListener("click", hideJsonViewer);
    const copyBtn = overlay.querySelector(".json-viewer-copy:not(.json-viewer-copy--hidden)");
    const copyHiddenBtn = overlay.querySelector(".json-viewer-copy--hidden");

    copyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(mainText).then(() => {
        copyBtn.textContent = "Copied!";
        setTimeout(() => { copyBtn.textContent = "Copy"; }, 1500);
      }).catch(() => {
        copyBtn.textContent = "Failed";
        setTimeout(() => { copyBtn.textContent = "Copy"; }, 1500);
      });
    });

    copyHiddenBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(hiddenText).then(() => {
        copyHiddenBtn.textContent = "Copied!";
        setTimeout(() => { copyHiddenBtn.textContent = "Copy Hidden"; }, 1500);
      }).catch(() => {
        copyHiddenBtn.textContent = "Failed";
        setTimeout(() => { copyHiddenBtn.textContent = "Copy Hidden"; }, 1500);
      });
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) hideJsonViewer();
    });

    overlay.hidden = false;
    overlay.querySelector(".json-viewer-close").focus();
  }

  /**
   * Hydrate pre-rendered deck markup in exported presentation.html and boot Reveal.js.
   */
  function bootLesson(lesson) {
    const root = document.getElementById("lesson-root");
    try {
      const template = document.getElementById("lesson-deck-template");
      if (!template) {
        throw new Error("Missing pre-rendered lesson deck template.");
      }

      document.documentElement.classList.add("presentation-enhanced");
      document.body.classList.add("presentation-enhanced");
      root.classList.add("is-enhanced");
      root.innerHTML = "";
      root.appendChild(template.content.cloneNode(true));

      const deck = root.querySelector(".lesson-deck");
      bindDeckInteractions(deck);

      const revealEl = deck.querySelector(".reveal");
      const instance = new global.Reveal(revealEl, REVEAL_OPTIONS);
      bindDeckProgress(deck, instance);
      instance.initialize();

      document.addEventListener("keydown", (e) => {
        if (e.key === "ArrowUp") {
          try {
            const indices = instance.getIndices();
            if (indices.h === 0 && indices.v === 0) {
              e.preventDefault();
              const overlay = document.getElementById("json-viewer-overlay");
              if (overlay && !overlay.hidden) hideJsonViewer();
              else showJsonViewer(lesson);
            }
          } catch (_) {}
        }
        if (e.key === "Escape") hideJsonViewer();
      });
    } catch (err) {
      root.innerHTML = "";
      const pre = document.createElement("pre");
      pre.style.cssText = "padding:2rem;color:#b91c1c;";
      pre.textContent = err.message || String(err);
      root.appendChild(pre);
      console.error(err);
    }
  }

  global.LessonDeckRuntime = {
    REVEAL_OPTIONS,
    playSuccessSound,
    playErrorSound,
    showQuizFeedback,
    selectMcOption,
    checkMcItem,
    handleQuizCheck,
    revealOralAnswer,
    bindQuizInteractions,
    toggleBookAnswers,
    toggleVocabCardFlip,
    bindWordBankInteractions,
    bindDeckInteractions,
    updateDeckProgress,
    bindDeckProgress,
    showJsonViewer,
    hideJsonViewer,
    bootLesson,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
