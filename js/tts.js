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
      this.rate = typeof options.rate === "number" ? options.rate : 1.0;
      this.pitch = typeof options.pitch === "number" ? options.pitch : 1.0;
      this.volume = typeof options.volume === "number" ? options.volume : 1.0;
      this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
      this._initialized = false;
      this._initPromise = null;
      this._speakToken = 0;
      this._voicesBound = false;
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

    _normalizeLang(lang) {
      return String(lang || "en-US")
        .trim()
        .replace(/_/g, "-")
        .toLowerCase();
    }

    _scoreVoice(voice, targetLang) {
      if (!voice || typeof voice.lang !== "string") return -1;

      const vLang = this._normalizeLang(voice.lang);
      const target = this._normalizeLang(targetLang);
      const targetPrefix = target.split("-")[0];
      const name = typeof voice.name === "string" ? voice.name.toLowerCase() : "";

      let score = 0;

      // Language match
      if (vLang === target) {
        score += 100;
      } else if (vLang === targetPrefix || vLang.startsWith(targetPrefix + "-")) {
        score += 60;
      }

      // Voice naturalness / quality tier (higher quality network/neural voices beat legacy OS SAPI5)
      if (name.includes("natural") || name.includes("neural")) {
        score += 200;
        if (name.includes("aria") || name.includes("jenny") || name.includes("guy") || name.includes("sonia")) {
          score += 10;
        }
      } else if (name.includes("premium") || name.includes("enhanced") || name.includes("siri")) {
        score += 160;
      } else if (name.includes("google")) {
        score += 120;
      } else {
        score += 20;
      }

      // Prefer clearer local/default voices only as a tie-breaker within the same tier
      if (voice.localService) score += 5;
      if (voice.default) score += 2;

      return score;
    }

    selectPreferredVoice(voices, lang = this.lang) {
      if (!Array.isArray(voices) || voices.length === 0) return null;

      const targetLang = this._normalizeLang(lang);
      const targetPrefix = targetLang.split("-")[0];
      const matchingVoices = voices.filter((v) => {
        if (!v || typeof v.lang !== "string") return false;
        const vLang = this._normalizeLang(v.lang);
        return vLang === targetPrefix || vLang.startsWith(targetPrefix + "-");
      });
      const pool = matchingVoices.length > 0 ? matchingVoices : voices;

      let bestVoice = null;
      let bestScore = -Infinity;
      for (const candidate of pool) {
        const score = this._scoreVoice(candidate, targetLang);
        if (score > bestScore) {
          bestScore = score;
          bestVoice = candidate;
        }
      }

      return bestVoice;
    }

    _bindVoicesChanged(lang) {
      if (this._voicesBound || !this.isSupported()) return;
      const synth = global.speechSynthesis;
      if (typeof synth.addEventListener !== "function") return;
      this._voicesBound = true;
      synth.addEventListener("voiceschanged", () => {
        const updated = this.selectPreferredVoice(this.getVoices(), lang || this.lang);
        if (updated) {
          this.voice = updated;
        }
      });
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

      const targetLang = options.lang || this.lang;
      this._bindVoicesChanged(targetLang);

      const immediateVoices = this.getVoices();
      if (immediateVoices.length > 0) {
        this.voice = this.selectPreferredVoice(immediateVoices, targetLang);
        this._initialized = true;
        return Promise.resolve(this.voice);
      }

      if (this._initPromise) {
        return this._initPromise;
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
          this.voice = this.selectPreferredVoice(voices, targetLang);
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
          const refreshedVoice = this.selectPreferredVoice(this.getVoices(), lang);
          const voice =
            options.voice !== undefined
              ? options.voice
              : refreshedVoice || this.voice;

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
