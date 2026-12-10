/**
 * Word-bank slide template — interactive six-card vocabulary grid with TTS.
 */

import { escapeHtml, WORD_BANK_SIZE } from "../js/utils.js";

const SPEAKER_ICON_SVG =
  '<svg class="vocab-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
  '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>' +
  '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>' +
  "</svg>";

function renderAudioButton(safeWord) {
  return `<button type="button" class="icon-btn vocab-audio-btn" data-tts-word="${safeWord}" aria-label="Pronounce ${safeWord}" title="Listen">${SPEAKER_ICON_SVG}</button>`;
}

function parseSynonyms(rawSynonyms) {
  if (Array.isArray(rawSynonyms)) {
    return rawSynonyms.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof rawSynonyms === "string") {
    return rawSynonyms
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function renderSynonyms(rawSynonyms) {
  const list = parseSynonyms(rawSynonyms);
  if (list.length === 0) return "";
  return (
    '<span class="vocab-synonyms-group">' +
    '<span class="vocab-section-label">Synonyms</span>' +
    '<span class="vocab-synonyms">' +
    list
      .map((item) => `<span class="vocab-synonym-chip">${escapeHtml(item)}</span>`)
      .join("") +
    "</span>" +
    "</span>"
  );
}

export function renderVocabCard(word, index) {
  if (!word || !word.word) {
    return (
      `<div class="vocab-card empty" role="listitem" data-card-index="${index}" aria-hidden="true">` +
      '<div class="vocab-card-inner">' +
      '<div class="vocab-card-face front card"><span>—</span></div>' +
      "</div></div>"
    );
  }

  const safeWord = escapeHtml(word.word);
  const pronunciation = word.pronunciation ? escapeHtml(word.pronunciation) : "";
  const meaning = escapeHtml(word.translation || word.definition || "");
  const synonymsHtml = renderSynonyms(word.synonyms);
  const example = word.example ? escapeHtml(word.example) : "";

  return (
    `<div class="vocab-card" role="listitem" data-card-index="${index}" data-word="${safeWord}">` +
    '<div class="vocab-card-inner">' +
    '<div class="vocab-card-face front card">' +
    `<button type="button" class="vocab-flip-trigger vocab-flip-trigger--front" aria-pressed="false" aria-label="Flip card for ${safeWord}">` +
    `<span class="word">${safeWord}</span>` +
    (pronunciation ? `<span class="pronunciation">${pronunciation}</span>` : "") +
    "</button>" +
    renderAudioButton(safeWord) +
    "</div>" +
    '<div class="vocab-card-face back card">' +
    '<div class="vocab-card-top">' +
    `<span class="word word-back">${safeWord}</span>` +
    renderAudioButton(safeWord) +
    "</div>" +
    `<button type="button" class="vocab-flip-trigger vocab-flip-trigger--back" aria-pressed="false" aria-label="Flip card back for ${safeWord}">` +
    (meaning
      ? `<span class="vocab-meaning"><span class="translation">${meaning}</span></span>`
      : "") +
    synonymsHtml +
    (example
      ? `<span class="vocab-example-box"><span class="example">${example}</span></span>`
      : "") +
    "</button>" +
    "</div>" +
    "</div></div>"
  );
}

export function renderWordBankSlide(slide) {
  const rawWords = Array.isArray(slide.words)
    ? slide.words.slice(0, WORD_BANK_SIZE)
    : [];
  const words = [...rawWords];
  while (words.length < WORD_BANK_SIZE) {
    words.push(null);
  }

  const cards = words.map((w, i) => renderVocabCard(w, i)).join("");
  const badgeText = escapeHtml(slide.badge || "Word Bank");
  const titleText = escapeHtml(slide.title || "Vocabulary");

  return (
    '<section class="slide-word-bank" data-slide-type="word-bank">' +
    '<div class="word-bank-header">' +
    '<div class="word-bank-heading">' +
    `<span class="badge badge--info">${badgeText}</span>` +
    `<h2 class="word-bank-title">${titleText}</h2>` +
    "</div>" +
    "</div>" +
    '<div class="word-bank-grid" role="list">' +
    cards +
    "</div></section>"
  );
}
