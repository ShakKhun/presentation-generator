/**
 * Reusable browser Text-to-Speech (SpeechSynthesis) manager for both live preview
 * (index.html) and offline export (presentation.html).
 *
 * Written as an IIFE so it runs identically via <script> and inlined in
 * standalone file:// exports without build tools or external dependencies.
 */
(function (global) {
  "use strict";

  let defaultInstance = null;

  class TTSManager {
    /**
     * @param {object} [options]
     * @param {string} [options.lang='en-US']
     * @param {number} [options.rate=0.95]
     * @param {number} [options.pitch=1.0]
     * @param {number} [options.volume=1.0]
     * @param {boolean} [options.enabled=true]
     */
    constructor(options = {}) {
      this.voice = null;
      this.utterance = null;
      this.isPlaying = false;
      this.lang = options.lang || "en-US";
      this.rate = typeof options.rate === "number" ? options.rate : 0.95;
      this.pitch = typeof options.pitch === "number" ? options.pitch : 1.0;
      this.volume = typeof options.volume === "number" ? options.volume : 1.0;
      this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
      this._initialized = false;
      this._initPromise = null;
      this._speakToken = 0;
    }

    static isSupported() {
      return Boolean(
        global.speechSynthesis &&
          typeof global.SpeechSynthesisUtterance === "function"
      );
    }

    isSupported() {
      return TTSManager.isSupported();
    }

    isEnabled() {
      return this.enabled;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      if (!this.enabled) {
        this.stop();
      }
    }

    getVoices() {
      if (!this.isSupported()) return [];
      try {
        return global.speechSynthesis.getVoices() || [];
      } catch (_) {
        return [];
      }
    }

    selectPreferredVoice(voices, lang = this.lang) {
      if (!Array.isArray(voices) || voices.length === 0) return null;

      const targetLang = String(lang || "en-US").toLowerCase();
      const langPrefix = targetLang.split("-")[0];
      const matchingVoices = voices.filter(
        (v) => v && typeof v.lang === "string" && v.lang.toLowerCase().startsWith(langPrefix)
      );
      const pool = matchingVoices.length > 0 ? matchingVoices : voices;

      return (
        pool.find(
          (v) =>
            typeof v.name === "string" &&
            (v.name.includes("Neural") || v.name.includes("Natural"))
        ) ||
        pool.find((v) => v.localService && v.lang?.toLowerCase() === targetLang) ||
        pool.find((v) => v.localService) ||
        pool.find((v) => v.lang?.toLowerCase() === targetLang) ||
        pool[0] ||
        null
      );
    }

    /**
     * Load available voices (handles async voiceschanged in Chromium/Safari).
     * Resolves to selected SpeechSynthesisVoice or null if unsupported/unavailable.
     */
    init(options = {}) {
      if (!this.isSupported()) {
        this._initialized = true;
        this.voice = null;
        return Promise.resolve(null);
      }

      if (this._initialized && this.voice) {
        return Promise.resolve(this.voice);
      }

      if (this._initPromise) {
        return this._initPromise;
      }

      const immediateVoices = this.getVoices();
      if (immediateVoices.length > 0) {
        this.voice = this.selectPreferredVoice(immediateVoices, options.lang || this.lang);
        this._initialized = true;
        return Promise.resolve(this.voice);
      }

      const timeoutMs = typeof options.timeoutMs === "number" ? options.timeoutMs : 500;
      const synth = global.speechSynthesis;

      this._initPromise = new Promise((resolve) => {
        let settled = false;
        let timerId = null;

        const finish = () => {
          if (settled) return;
          settled = true;
          if (timerId !== null) clearTimeout(timerId);
          if (typeof synth.removeEventListener === "function") {
            synth.removeEventListener("voiceschanged", onVoicesChanged);
          }
          const voices = this.getVoices();
          this.voice = this.selectPreferredVoice(voices, options.lang || this.lang);
          this._initialized = true;
          this._initPromise = null;
          resolve(this.voice);
        };

        const onVoicesChanged = () => {
          if (this.getVoices().length > 0) {
            finish();
          }
        };

        if (typeof synth.addEventListener === "function") {
          synth.addEventListener("voiceschanged", onVoicesChanged);
        }
        timerId = setTimeout(finish, timeoutMs);
      });

      return this._initPromise;
    }

    /**
     * Speak text using SpeechSynthesis.
     * Resolves to true when finished, false if skipped/unsupported/interrupted.
     */
    async speak(text, options = {}) {
      const cleanText = text == null ? "" : String(text).trim();
      if (!cleanText || !this.enabled || !this.isSupported()) {
        return false;
      }

      if (!this._initialized) {
        await this.init({ lang: options.lang || this.lang });
      }

      if (
        this.isPlaying ||
        global.speechSynthesis.speaking ||
        global.speechSynthesis.pending
      ) {
        this.stop();
      }

      const token = ++this._speakToken;

      return new Promise((resolve, reject) => {
        try {
          const utterance = new global.SpeechSynthesisUtterance(cleanText);
          const lang = options.lang || this.lang;
          const voice =
            options.voice !== undefined
              ? options.voice
              : options.lang && options.lang !== this.lang
                ? this.selectPreferredVoice(this.getVoices(), lang) || this.voice
                : this.voice;

          if (voice) utterance.voice = voice;
          utterance.lang = lang;
          utterance.rate = typeof options.rate === "number" ? options.rate : this.rate;
          utterance.pitch = typeof options.pitch === "number" ? options.pitch : this.pitch;
          utterance.volume = typeof options.volume === "number" ? options.volume : this.volume;

          utterance.onend = () => {
            if (token === this._speakToken) {
              this.isPlaying = false;
              this.utterance = null;
            }
            resolve(true);
          };

          utterance.onerror = (event) => {
            if (token === this._speakToken) {
              this.isPlaying = false;
              this.utterance = null;
            }
            const errCode = event && event.error;
            if (errCode === "interrupted" || errCode === "canceled") {
              resolve(false);
              return;
            }
            reject(event);
          };

          this.utterance = utterance;
          this.isPlaying = true;
          global.speechSynthesis.speak(utterance);
        } catch (err) {
          if (token === this._speakToken) {
            this.isPlaying = false;
            this.utterance = null;
          }
          reject(err);
        }
      });
    }

    stop() {
      this._speakToken += 1;
      this.isPlaying = false;
      this.utterance = null;
      if (this.isSupported()) {
        try {
          global.speechSynthesis.cancel();
        } catch (_) {}
      }
    }
  }

  function createTTS(options) {
    return new TTSManager(options);
  }

  function getDefaultTTS() {
    if (!defaultInstance) {
      defaultInstance = new TTSManager();
    }
    return defaultInstance;
  }

  const exported = {
    TTSManager,
    createTTS,
    getDefaultTTS,
    isSupported: TTSManager.isSupported,
  };

  global.TTSManager = TTSManager;
  global.LessonTTS = exported;

  if (typeof module === "object" && module && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
