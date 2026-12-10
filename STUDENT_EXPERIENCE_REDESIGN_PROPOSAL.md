# Student Experience Redesign Proposal
## AI Lesson Studio — Phase: Student-Facing Presentation Slides

---

## 1. Current Design Audit

### 1.1 Strengths
| Area | Assessment |
|------|------------|
| **Theme system** | Well-structured CSS variables in `css/themes.css`; 3 themes with full color palettes; easy to extend |
| **Rendering architecture** | Clean separation: `renderer.js` + `registry.js` + `templates/*` — single source of truth for preview & export |
| **Responsive breakpoints** | Two-tier mobile fallback in `slides.css` (760px/520px, 420px) with static stacked view for export |
| **Interactions** | Shared `deckRuntime.js` handles flip cards, quiz checking, oral reveals, book toggles via event delegation |
| **Offline export** | Fully self-contained `presentation.html` with inlined Reveal.js, CSS, runtime; works on `file://` |
| **Accessibility basics** | ARIA labels on progress dots, buttons, roles on sections, `hidden` attribute for conditional content |
| **Type safety via JSDoc** | Templates and utils have clear signatures; registry pattern makes new slide types straightforward |

### 1.2 Weaknesses
| Area | Issue | File(s) |
|------|-------|---------|
| **Visual hierarchy** | All slides use similar card styling (`duo-card`, `duo-card-soft`); no clear distinction between *instructional* vs *interactive* vs *practice* slides | `slides.css:124-135` |
| **Typography scale** | Clamping is present but inconsistent; heading sizes vary across slide types; no modular scale | `slides.css:17-22, 165-171, 217-222, 446-451` |
| **Color semantics** | Accent colors tied to slide *type* (badge colors) rather than *meaning* (success/error/focus); "quiz" uses purple, "oral" uses orange — no semantic mapping | `themes.css:39-44, slides.css:106-122` |
| **Spacing system** | Ad-hoc padding values (`1rem`, `1.25rem`, `1.5rem`, `1.75rem`); no spacing tokens; inconsistent vertical rhythm | Throughout `slides.css` |
| **Shadow system** | 4 shadow variables but used inconsistently; some cards have `box-shadow: var(--shadow-soft)`, others none | `slides.css:128, 234, 469, 598` |
| **Animation vocabulary** | Only 2 keyframes (`quiz-shake`, `success-pulse`); flip card is only 3D transition; no entrance/exit, no micro-interactions | `slides.css:928-950` |
| **Audio feedback** | Web Audio API sine-wave beeps only in `deckRuntime.js:27-81`; no TTS integration, no voice variety | `deckRuntime.js:27-81` |
| **Gamification** | Zero — no streaks, XP, level progress, celebration moments | N/A |
| **Focus states** | Buttons have `:hover`/`:active` but weak `:focus-visible`; keyboard users get minimal feedback | `slides.css:624-631, 827-838` |
| **Empty states** | Word bank shows disabled "—" cards; other slides render empty lists silently | `wordBank.js:8-15, slides.css:404-411` |
| **Loading/transition** | Reveal.js `slide` transition only; no slide-specific entrance choreography | `deckRuntime.js:9-25` |

### 1.3 Inconsistencies
| Inconsistency | Examples |
|---------------|----------|
| **Badge placement** | Some slides: badge → title → intro; others: badge → title only | `reading.js:41-47` vs `grammar.js:61-67` |
| **Inner container class** | `.slide-reading-inner duo-card`, `.slide-grammar-inner` (no card), `.slide-quiz-inner`, `.slide-oral-inner` | Multiple templates |
| **Max-width** | Reading: 920px, Grammar: 900px, Quiz: 880px, List: 720px — no shared token | `slides.css:158, 211, 440, 763` |
| **Button styling** | `.oral-answer-btn`, `.quiz-check-btn`, `.book-toggle-btn` share 90% CSS but duplicated | `slides.css:606-660` |
| **Answer reveal** | `.gap-answer-reveal`, `.error-right`, `.duo-card-answer`, `.book-answers` — similar but separate classes | `slides.css:589-604, 1292-1301` |
| **Item numbering** | `.oral-item-label` (grid), `.speaking-num` (flex), `.book-num` (inline), `.mc-number` (inline) | `slides.css:557-570, 724-736` |
| **Icon usage** | Emoji (💡, ✓, ✗) mixed with CSS shapes; no icon system | Multiple |

---

## 2. Proposed Visual Identity

### 2.1 Design Principles (Duolingo-inspired, Original)
1. **Playful but purposeful** — delight serves learning, not decoration
2. **Clear visual hierarchy** — instructional vs. interactive vs. practice slides are instantly distinguishable
3. **Semantic color** — green = success/correct, red = error/incorrect, blue = focus/action, amber = hint/warning
4. **Consistent rhythm** — 4px base unit; spacing tokens: `xs(4)`, `sm(8)`, `md(16)`, `lg(24)`, `xl(32)`, `2xl(48)`
5. **Rounded friendliness** — 3 radius tokens: `sm(8)`, `md(16)`, `lg(24)`, `pill(9999)`
6. **Soft depth** — 3 shadow tokens: `sm` (focus rings), `md` (cards), `lg` (modals/celebration)
7. **Motion with meaning** — entrance stagger, feedback micro-animations, state transitions; respect `prefers-reduced-motion`

### 2.2 Color System (CSS Variables — light-modern only)

```css
/* === Core Semantic Colors (light-modern) === */
:root {
  /* Brand */
  --color-brand: #2E86FF;           /* Primary action, links, focus */
  --color-brand-soft: #E8F0FF;      /* Brand backgrounds */
  --color-brand-strong: #1A6BDD;    /* Hover/active */

  /* Semantic */
  --color-success: #10B981;         /* Correct, complete, positive */
  --color-success-soft: #D1FAE5;
  --color-error: #EF4444;           /* Incorrect, destructive */
  --color-error-soft: #FEE2E2;
  --color-warning: #F59E0B;         /* Hint, attention, partial */
  --color-warning-soft: #FEF3C7;
  --color-info: #3B82F6;            /* Neutral info, progress */
  --color-info-soft: #DBEAFE;

  /* Neutral */
  --color-bg: #FAFBFD;              /* Page background */
  --color-surface: #FFFFFF;         /* Card background */
  --color-surface-elevated: #FFFFFF;/* Elevated card */
  --color-border: #E4E7EC;          /* Default border */
  --color-border-strong: #D1D5DB;   /* Focused/active border */

  --color-text: #111827;            /* Primary text */
  --color-text-secondary: #6B7280;  /* Secondary text */
  --color-text-muted: #9CA3AF;      /* Muted/placeholder */
  --color-text-inverse: #FFFFFF;    /* On dark backgrounds */

  /* Highlight */
  --color-highlight: #FEF08A;       /* Inline mark background */
  --color-highlight-text: #713F12;  /* Inline mark text */
}

/* Preserve dark-academy and pink-girly variables in themes.css for future use,
   but do not expose them in the theme selector. Export uses light-modern only. */
```

### 2.3 Typography Scale
```css
:root {
  /* Font families — use system fonts for zero external dependencies */
  --font-display: "Segoe UI", "Helvetica Neue", system-ui, sans-serif;  /* Headlines, UI */
  --font-body: "Segoe UI", "Helvetica Neue", system-ui, sans-serif;     /* Body, UI */
  --font-mono: "SF Mono", "Fira Code", "Consolas", monospace;           /* Code, formulas */

  /* Modular scale (1.25 ratio) */
  --text-xs: 0.75rem;    /* 12px — badges, captions */
  --text-sm: 0.875rem;   /* 14px — intro, hints */
  --text-base: 1rem;     /* 16px — body */
  --text-lg: 1.125rem;   /* 18px — emphasized body */
  --text-xl: 1.25rem;    /* 20px — subheadings */
  --text-2xl: 1.5rem;    /* 24px — slide titles */
  --text-3xl: 2rem;      /* 32px — hero titles */
  --text-4xl: 2.5rem;    /* 40px — title slide */

  /* Line heights */
  --leading-tight: 1.15;
  --leading-snug: 1.35;
  --leading-normal: 1.55;
  --leading-relaxed: 1.7;
}
```

### 2.4 Spacing & Layout Tokens
```css
:root {
  --space-1: 4px;   --space-2: 8px;   --space-3: 12px;
  --space-4: 16px;  --space-5: 20px;  --space-6: 24px;
  --space-8: 32px;  --space-10: 40px; --space-12: 48px;

  /* Layout */
  --container-max: 880px;      /* Standard content width */
  --container-narrow: 720px;   /* Lists, focused content */
  --container-wide: 1040px;    /* Word bank grid */
  --gap-card: 16px;            /* Grid gap */
  --gap-inline: 8px;           /* Inline element gap */

  /* Radii */
  --radius-sm: 8px;
  --radius-md: 16px;
  --radius-lg: 24px;
  --radius-pill: 9999px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(17,24,39,0.06), 0 1px 3px rgba(17,24,39,0.1);
  --shadow-md: 0 4px 12px rgba(17,24,39,0.08), 0 2px 4px rgba(17,24,39,0.06);
  --shadow-lg: 0 12px 32px rgba(17,24,39,0.12), 0 4px 8px rgba(17,24,39,0.08);
  --shadow-focus: 0 0 0 3px var(--color-brand-soft);
}
```

### 2.5 Component Primitives (New Shared Classes)

```css
/* === Badge / Pill === */
.badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  font: 700 var(--text-xs) var(--font-display);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.badge--info    { background: var(--color-info-soft); color: var(--color-info); }
.badge--success { background: var(--color-success-soft); color: var(--color-success); }
.badge--warning { background: var(--color-warning-soft); color: var(--color-warning); }
.badge--error   { background: var(--color-error-soft); color: var(--color-error); }

/* === Card === */
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}
.card--elevated { box-shadow: var(--shadow-lg); }
.card--soft { background: var(--color-brand-soft); border-color: var(--color-brand); }
.card--success { background: var(--color-success-soft); border-color: var(--color-success); }
.card--error { background: var(--color-error-soft); border-color: var(--color-error); }

/* === Button === */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: var(--radius-pill);
  font: 700 var(--text-sm) var(--font-display);
  border: none;
  cursor: pointer;
  transition: transform 0.1s, filter 0.15s, box-shadow 0.15s;
}
.btn:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
.btn:active { transform: scale(0.98); }
.btn--primary { background: var(--color-brand); color: var(--color-text-inverse); }
.btn--primary:hover { filter: brightness(1.05); }
.btn--secondary { background: var(--color-surface); color: var(--color-text); border: 1px solid var(--color-border); }
.btn--secondary:hover { background: var(--color-border); }
.btn--ghost { background: transparent; color: var(--color-brand); }
.btn--ghost:hover { background: var(--color-brand-soft); }
.btn--success { background: var(--color-success); color: var(--color-text-inverse); }
.btn--danger { background: var(--color-error); color: var(--color-text-inverse); }

/* === Icon Button (circle) === */
.icon-btn {
  width: 40px; height: 40px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 50%; border: none; background: transparent;
  color: var(--color-text-secondary); cursor: pointer;
}
.icon-btn:hover { background: var(--color-border); color: var(--color-text); }
.icon-btn:focus-visible { box-shadow: var(--shadow-focus); }

/* === Input / Blank === */
.blank {
  display: inline-block;
  min-width: 48px;
  border-bottom: 2px dashed var(--color-brand);
  color: var(--color-text-muted);
  font-weight: 600;
  text-align: center;
  padding: 0 4px;
}
.blank--filled { border-bottom-style: solid; border-color: var(--color-success); color: var(--color-success); }

/* === Progress Dots === */
.progress-dots { display: flex; gap: 6px; }
.progress-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: var(--color-border);
  transition: width 0.2s ease, background 0.2s ease;
}
.progress-dot--active { width: 24px; border-radius: var(--radius-pill); background: var(--color-brand); }
```

### 2.6 Animation Vocabulary
```css
@keyframes fade-in-up {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes scale-in {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes slide-in-right {
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes pulse-soft {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.03); }
}
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-6px); }
  40% { transform: translateX(6px); }
  60% { transform: translateX(-4px); }
  80% { transform: translateX(4px); }
}
@keyframes celebration-burst {
  0% { opacity: 1; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.15); }
  100% { opacity: 0; transform: scale(1.5); }
}

/* Utility classes */
.animate-in { animation: fade-in-up 0.4s var(--ease-out) forwards; opacity: 0; }
.animate-in-delay-1 { animation-delay: 0.05s; }
.animate-in-delay-2 { animation-delay: 0.1s; }
.animate-in-delay-3 { animation-delay: 0.15s; }
.animate-in-delay-4 { animation-delay: 0.2s; }
.animate-scale-in { animation: scale-in 0.3s var(--ease-out) forwards; opacity: 0; }
.animate-shake { animation: shake 0.4s ease; }
.animate-pulse-soft { animation: pulse-soft 0.6s ease; }
```

---

## 3. Slide-by-Slide Redesign Recommendations

### 3.1 Title Slide (`title.js`)

**Current:** Centered title + subtitle + accent bar. Minimal.

**Redesign:**
- Clean centered layout with generous vertical padding
- Title in display font (`--text-4xl` / `--text-3xl` clamp), subtitle in `--text-xl` with `--color-text-secondary`
- Accent line uses `--color-brand`
- Progress dots hidden on title slide
- **Entrance:** Staggered fade-in-up: title (0ms) → subtitle (100ms) → accent line (200ms)
- **Architecture:** Update `title.js` template + add `.slide-title` styles in `slides.css`

**Files:** `templates/title.js`, `css/slides.css` (lines 5-40)

---

### 3.2 Word Bank (`wordBank.js`) — **First Complete Prototype**

**Current:** 3×2 grid of flip cards. Flip on click. Empty cards show "—".

**Redesign:**
- **Card redesign:** Rounded `--radius-lg`, `--shadow-md`, front/back with clear visual distinction
- **Front:** Word (large, `--text-xl`), pronunciation (small, muted), speaker icon for TTS
- **Back:** Translation (prominent), synonyms (chips using `.badge--info`), example (italic)
- **Empty state:** "Add vocabulary" CTA card with `+` icon — invites teacher to fill
- **Interaction:** Click → flip (3D), **Keyboard:** Enter/Space → flip, **TTS:** Speaker button reads word (primary audio feature)
- **Progress:** Each card shows tiny mastery dot (gray → green when flipped)
- **Entrance:** Staggered scale-in (50ms delay per card)
- **Mobile static:** Show both sides stacked (front above back) with divider

**Files:** `templates/wordBank.js`, `css/slides.css` (lines 42-112, 346-411), `js/deckRuntime.js` (flip logic), `js/tts.js` (new)

---

### 3.3 Reading (`reading.js`)

**Current:** `duo-card` container, heading blocks, paragraphs with highlights.

**Redesign:**
- **Container:** Remove card wrapper; use page background directly for immersive reading
- **Typography:** `--font-body` for paragraphs (`--text-lg`, `--leading-relaxed`), `--font-display` for headings
- **Highlights:** Rounded `mark` with `--color-highlight` bg, `--color-highlight-text` text, subtle animate-in on scroll into view
- **Audio:** Deferred to later phase (karaoke highlighting)
- **Navigation:** Swipe/arrow keys work natively via Reveal.js

**Files:** `templates/reading.js`, `css/slides.css` (lines 147-198)

---

### 3.4 Grammar (`grammar.js`)

**Current:** Formula card, explanation, bullets, examples in soft cards, tip aside.

**Redesign:**
- **Formula:** Prominent "code block" style — monospace, `--color-brand-soft` background, copy button
- **Explanation:** Body text with inline "key term" chips (`.badge--info`)
- **Bullets:** Custom checkmark bullets (success green), animate-in stagger
- **Examples:** Side-by-side EN/RU cards with toggle (show/hide translation)
- **Tip:** Simple callout card (`.card--soft`) with lightbulb icon (CSS)
- **Visual distinction:** Grammar slides have subtle left border accent (`--color-brand`)

**Files:** `templates/grammar.js`, `css/slides.css` (lines 200-344)

---

### 3.5 Gap Fill (`gapFill.js`)

**Current:** Oral items with blank (dashed line), "Show answer" button, reveal below.

**Redesign:**
- **Item card:** `.card` with `--shadow-md`, numbered badge (circle, `--color-brand`)
- **Prompt:** Sentence with inline blanks (`.blank` component), hints as tooltip on hover/focus
- **Answer button:** `.btn--primary` with icon (eye), changes to "Next" after reveal
- **Reveal animation:** Blank fills with correct answer (green, `.animate-scale-in`), subtle celebration pulse
- **Audio:** Basic correct/incorrect Web Audio cues (secondary enhancement)
- **Keyboard:** Enter → reveal, Space → next item (if multiple)
- **Progress:** Mini progress dots per item (4 max)

**Files:** `templates/gapFill.js`, `css/slides.css` (lines 425-488, 589-604), `js/deckRuntime.js` (reveal logic)

---

### 3.6 Multiple Choice (`multipleChoice.js`)

**Current:** Up to 4 questions, 2×2 option grid, "Check" button, shake on wrong.

**Redesign:**
- **Question card:** `.card` per question, numbered
- **Options:** Full-width pills (`.btn--secondary`), single column on mobile, 2-col on desktop
- **Selection:** `.btn--primary` style when selected, subtle scale-in
- **Check button:** `.btn--success` (disabled until selection), becomes "Continue" after correct
- **Feedback:**
  - Correct: Option turns `.card--success`, success sound, subtle pulse
  - Incorrect: Selected shakes (`.animate-shake`), turns `.card--error`, correct option pulses green
- **Explanation:** Optional `explanation` field shown after correct (collapsible)
- **Progress:** Question progress bar (4 segments)

**Files:** `templates/multipleChoice.js`, `css/slides.css` (lines 865-950), `js/deckRuntime.js` (check logic)

---

### 3.7 Error Correction (`errorCorrection.js`)

**Current:** Wrong sentence with ✗, "Show correction" button, correct sentence with ✓.

**Redesign:**
- **Wrong sentence:** `.card--error` with subtle red left border
- **Hint:** Collapsible "Why?" section (optional field in JSON)
- **Correction reveal:** Animated diff — wrong fades out, correct fades in (green)
- **Audio:** Basic correct/incorrect Web Audio cues (secondary enhancement)
- **Interaction:** "Try again" resets to wrong state (for teacher-led repetition)

**Files:** `templates/errorCorrection.js`, `css/slides.css` (lines 679-692), `js/deckRuntime.js`

---

### 3.8 Guided Speaking (`guidedSpeaking.js`)

**Current:** Numbered prompts, duration badge, tips list.

**Redesign:**
- **Timer:** Visual timer ring (SVG, `--color-warning`) — teacher starts/pauses
- **Prompts:** Large cards (`--text-lg`), one at a time (carousel) or all stacked
- **Tips:** Expandable "Coach tips" section
- **Audio:** Deferred to later phase
- **Progress:** Prompt indicator (1 of 3)

**Files:** `templates/guidedSpeaking.js`, `css/slides.css` (lines 694-754), new timer component in `deckRuntime.js`

---

### 3.9 List Slide (`listSlide.js`)

**Current:** Flexible list (number/letter/bullet/icon), `duo-card-soft` items.

**Redesign:**
- **Styles per `listStyle`:**
  - `number`: Large circled numbers (`--color-brand` bg), bold text
  - `letter`: Rounded letter badges
  - `bullet`: Custom diamond bullets (brand color)
  - `icon`: Emoji/icon leading, no marker
  - `checklist`: Interactive checkboxes (teacher checks off)
- **Highlights:** Inline `mark` as before
- **Animation:** Staggered slide-in-right
- **Homework variant:** Special "Homework" badge (`.badge--warning`)

**Files:** `templates/listSlide.js`, `css/slides.css` (lines 760-811)

---

### 3.10 Book Exercise (`bookExercise.js`)

**Current:** Word pills at top, prompts with blanks, toggle answers.

**Redesign:**
- **Preserve existing interaction model** — no drag-and-drop
- **Word bank:** Horizontal scrolling pills (`.blank` style), visual only
- **Blanks:** Inline `.blank` components, answer reveal on "Show answers" toggle
- **Answer toggle:** "Show answers" / "Hide answers" — validates all, shows per-item feedback
- **Feedback:** Correct answers shown in green (`.blank--filled`); incorrect shake
- **Progress:** X of Y completed

**Files:** `templates/bookExercise.js`, `templates/fillBlank.js`, `css/slides.css` (lines 1227-1301)

---

### 3.11 Grammar Form (`grammarForm.js`)

**Current:** Similar to gap-fill but grammar-focused.

**Redesign:**
- **Unified with gap-fill:** Share component logic; differentiate via badge (grammar green vs practice orange)
- **Form focus:** Show grammatical form label (e.g., "Past Simple") as badge
- **Explanation toggle:** "Show rule" expands mini grammar card

**Files:** `templates/grammarForm.js`, `templates/fillBlank.js`

---

## 4. Interaction & Animation Principles

### 4.1 Core Principles
| Principle | Rule |
|-----------|------|
| **Motion serves meaning** | Every animation communicates state change, not decoration |
| **Stagger, don't stack** | Entrance animations cascade (50–100ms delay) |
| **Respect reduced motion** | `@media (prefers-reduced-motion: reduce)` → disable all non-essential animation |
| **60fps or nothing** | Use `transform`/`opacity` only; no layout-thrashing properties |
| **Feedback < 100ms** | Button press, selection, flip — immediate visual response |
| **Celebration ≤ 1.5s** | Success animations auto-dismiss; never block flow |

### 4.2 Animation Inventory
| Interaction | Animation | Duration | Easing |
|-------------|-----------|----------|--------|
| Slide entrance (elements) | `fade-in-up` stagger | 400ms | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Flip card | 3D rotateY | 550ms | `cubic-bezier(0.4, 0.2, 0.2, 1)` |
| Button press | `scale(0.98)` | 100ms | `ease-out` |
| Option select | `scale-in` + border color | 200ms | `ease-out` |
| Correct answer | `pulse-soft` + celebration burst | 600ms | `ease-out` |
| Incorrect answer | `shake` | 400ms | `ease-in-out` |
| Answer reveal | `scale-in` (blank fill) | 300ms | `cubic-bezier(0.16, 1, 0.3, 1)` |
| Timer ring | Stroke dasharray animate | 1s/frame | `linear` |

### 4.3 Keyboard Navigation
- **Tab order:** Logical (badge → title → interactive elements → progress)
- **Focus visible:** `--shadow-focus` ring (3px, brand color)
- **Shortcuts:**
  - `Enter` / `Space` — activate focused button, flip card, reveal answer
  - `Arrow Left/Right` — navigate slides (Reveal.js default)
  - `Arrow Down/Up` — hidden slides (Reveal.js default)

---

## 5. Audio Experience Recommendations

### 5.1 Browser TTS Integration (Word Bank Only — Phase 1)
```javascript
// js/tts.js (new module)
export class TTSManager {
  constructor() {
    this.voice = null;
    this.utterance = null;
    this.isPlaying = false;
  }

  async init() {
    const voices = speechSynthesis.getVoices();
    // Prefer natural, friendly voices
    this.voice = voices.find(v => v.lang.startsWith('en') && v.name.includes('Neural')) ||
                 voices.find(v => v.lang.startsWith('en') && v.localService) ||
                 voices.find(v => v.lang.startsWith('en')) ||
                 voices[0];
  }

  speak(text, options = {}) {
    return new Promise((resolve, reject) => {
      if (this.isPlaying) this.stop();
      this.utterance = new SpeechSynthesisUtterance(text);
      this.utterance.voice = this.voice;
      this.utterance.rate = options.rate || 0.95;
      this.utterance.pitch = options.pitch || 1.0;
      this.utterance.volume = options.volume || 1.0;
      this.utterance.lang = options.lang || 'en-US';
      this.utterance.onend = () => { this.isPlaying = false; resolve(); };
      this.utterance.onerror = (e) => { this.isPlaying = false; reject(e); };
      this.isPlaying = true;
      speechSynthesis.speak(this.utterance);
    });
  }

  stop() {
    speechSynthesis.cancel();
    this.isPlaying = false;
  }
}
```

### 5.2 Audio Cues (Web Audio API — Enhance Existing)
| Cue | Frequency Pattern | Use |
|-----|-------------------|-----|
| **Success** | Major triad (C5-E5-G5-C6) | Correct answer, completion |
| **Error** | Descending minor (G4-Eb4-C4) | Wrong answer, validation fail |

*Keep existing `playSuccessSound`/`playErrorSound` in `deckRuntime.js`, refine frequencies.*

### 5.3 TTS Placement (Phased)
| Phase | Slide | TTS Triggers |
|-------|-------|--------------|
| 1 | Word Bank | Speaker icon per card → reads word + translation |
| 2+ | Reading | "Listen" per paragraph → karaoke highlight (deferred) |
| 2+ | Grammar | Speaker on formula, examples (deferred) |
| 2+ | Gap Fill | Speaker on prompt; on reveal → reads full sentence (deferred) |
| 2+ | Multiple Choice | Speaker on prompt + each option (deferred) |

### 5.4 Audio Settings
- Stored in `localStorage`: `ttsEnabled`, `sfxEnabled`, `sfxVolume`
- Accessible via gear icon in progress bar (preview-only)
- Exported presentations respect defaults (ttsEnabled=true, sfxEnabled=true)

---

## 6. Gamification — Lightweight (Initial Phase)

### 6.1 Philosophy
- **No student accounts** — all state is session-only, teacher controls pace
- **Opt-in** — teacher enables via lesson JSON (`gamification: { enabled: true }`)
- **Lightweight** — no backend, no persistence beyond session
- **Scope:** Clear progress indicators, immediate feedback, small completion celebrations, optional lightweight XP

### 6.2 Mechanics (Initial)
| Mechanic | Implementation | Trigger |
|----------|----------------|---------|
| **Progress Dots** | Already exist — enhance visual clarity | Slide navigation |
| **Item Progress** | Mini dots per quiz/practice item | Gap fill, MC, error correction |
| **Completion Pulse** | Subtle scale pulse on slide complete | All items answered correctly |
| **Optional XP** | Small +XP toast on correct answer | Quiz/practice interactions |

### 6.3 Data Model (Lesson JSON Extension)
```json
{
  "theme": "light-modern",
  "gamification": {
    "enabled": true,
    "showXP": true
  },
  "slides": [...]
}
```

### 6.4 Runtime Integration
- Add lightweight `GamificationEngine` in `js/gamification.js` (new)
- Hooks into `checkMcItem`, `revealOralAnswer`
- Updates progress bar DOM (XP toast only, no persistent bars)
- Triggers celebration pulse (CSS only, no particles)
- All state in memory; reset on deck reload

### 6.5 Export Considerations
- Gamification state **not** persisted in exported HTML (fresh session each open)
- Teacher enables via JSON; students see it automatically
- No external dependencies

---

## 7. Prioritized Implementation Roadmap

### Phase 0: Foundation — Design Tokens & Component Primitives (Week 1)
| Task | Files | Notes |
|------|-------|-------|
| Add design token CSS variables to `themes.css` (light-modern only) | `css/themes.css` | Extend existing light-modern; keep dark/pink variables but unused |
| Create `css/components.css` for shared primitives | `css/components.css` (new) | Badge, Card, Button, Blank, Progress, IconBtn |
| Add animation keyframes + utilities to `slides.css` | `css/slides.css` | Append; guarded by `@media (prefers-reduced-motion: no-preference)` |
| Add TTS manager module | `js/tts.js` (new) | Wrapper around SpeechSynthesis |
| Update `renderer.js` to include new CSS/JS in export | `js/renderer.js`, `js/exporter.js` | Inline `components.css`, `tts.js` |
| Disable theme selector in Studio UI | `index.html`, `js/app.js` | Hide dropdown; force light-modern |

**Validation:** All existing slides render identically; export works; no console errors; theme selector hidden.

---

### Phase 1: Word Bank — Complete Redesign Prototype (Week 2)
| Task | Files | Notes |
|------|-------|-------|
| Apply design tokens to Word Bank cards | `templates/wordBank.js`, `css/slides.css` | Use `.card`, `.badge`, `.btn`, `.icon-btn` |
| Implement TTS speaker button per card | `templates/wordBank.js`, `js/deckRuntime.js`, `js/tts.js` | Primary audio feature |
| Redesign empty state CTA card | `templates/wordBank.js` | "Add vocabulary" with + icon |
| Add mastery dots (flipped state indicator) | `templates/wordBank.js`, `css/slides.css` | Gray → green |
| Staggered entrance animation | `css/slides.css` | `.animate-in-delay-*` |
| Mobile static fallback: stacked front/back | `css/slides.css` | Media query |

**Validation:** Word Bank fully redesigned; TTS works; flip + keyboard + mobile all functional; export includes TTS.

---

### Phase 2: Visual System Rollout — Remaining Slides (Week 3)
| Slide Type | Changes | Files |
|------------|---------|-------|
| **All** | Replace ad-hoc padding/margin with spacing tokens; unify max-width to `--container-max`; standardize badge usage | `css/slides.css`, all templates |
| **Title** | New layout, staggered entrance (no mascot) | `templates/title.js`, `css/slides.css` |
| **Reading** | Immersive layout, highlight animate-in | `templates/reading.js`, `css/slides.css` |
| **Grammar** | Formula code block, example cards, tip callout | `templates/grammar.js`, `css/slides.css` |

**Validation:** Visual consistency across 4 slide types; light-modern only; mobile fallback intact.

---

### Phase 3: Interactive Slides — Quiz & Practice (Week 4)
| Slide Type | Changes | Files |
|------------|---------|-------|
| **Gap Fill** | Blank component, answer animation, keyboard, basic audio cues | `templates/gapFill.js`, `css/slides.css`, `js/deckRuntime.js` |
| **Multiple Choice** | Option pills, selection state, feedback animation, explanation | `templates/multipleChoice.js`, `css/slides.css`, `js/deckRuntime.js` |
| **Error Correction** | Diff animation, hint collapsible, basic audio cues | `templates/errorCorrection.js`, `css/slides.css`, `js/deckRuntime.js` |
| **Guided Speaking** | Timer ring, prompt carousel | `templates/guidedSpeaking.js`, `css/slides.css`, `js/deckRuntime.js` |

**Validation:** All interactions work via keyboard + mouse; audio cues play; export includes updated runtime.

---

### Phase 4: List & Exercise Slides (Week 5)
| Slide Type | Changes | Files |
|------------|---------|-------|
| **List** | Style variants, checklist mode, homework badge | `templates/listSlide.js`, `css/slides.css` |
| **Book Exercise** | Preserve toggle model; visual polish with tokens | `templates/bookExercise.js`, `templates/fillBlank.js`, `css/slides.css` |
| **Grammar Form** | Unify with gap-fill, form badge, rule toggle | `templates/grammarForm.js`, `templates/fillBlank.js` |

**Validation:** List variants render correctly; Book Exercise toggle works; no DnD.

---

### Phase 5: Gamification & Polish (Week 6)
| Feature | Files |
|---------|-------|
| Lightweight gamification engine (XP toast, completion pulse) | `js/gamification.js` (new), `js/deckRuntime.js` |
| Audio settings panel (preview only) | `js/app.js`, `css/studio.css` |
| Focus-visible audit across all components | `css/components.css`, `css/slides.css` |
| Accessibility audit (ARIA, contrast, landmarks) | All templates, `css/*.css` |
| Celebration burst animation (CSS only) | `css/slides.css` |

**Validation:** Gamification works end-to-end; a11y passes axe-core; export includes all.

---

### Phase 6: Export & Documentation (Week 7)
| Task | Files |
|------|-------|
| Verify exported HTML includes all new assets inline | `js/exporter.js`, `js/renderer.js` |
| Test `file://` on Windows, macOS, iOS Safari, Android Chrome | Manual |
| Update `DEVELOPMENT_GUIDELINES.md` with new patterns | `DEVELOPMENT_GUIDELINES.md` |
| Update `PROMPT_TEXT` in `app.js` with new slide fields | `js/app.js` |

---

## 8. Architectural Implications Summary

| Change | Impact | Mitigation |
|--------|--------|------------|
| New CSS variables in `themes.css` | light-modern extended; dark/pink preserved but unused | Fallback values in `:root` |
| `components.css` + `tts.js` + `gamification.js` | Export bundle size increases ~6KB gzipped | Acceptable; all essential |
| `deckRuntime.js` grows | Single shared runtime for preview + export | Keep modules small; lazy-load TTS only when speaker clicked |
| TTS depends on `speechSynthesis` | Not available in all browsers (e.g., older Safari) | Graceful degradation: hide speaker icons if unsupported |
| Gamification state in-memory | Not persisted across reloads | By design — teacher-led session |
| Theme selector disabled | Studio UI simplified | `index.html` + `js/app.js` changes only |

---

## 9. File Change Map (Quick Reference)

| File | Phase | Change Type |
|------|-------|-------------|
| `css/themes.css` | 0 | Extend light-modern variables |
| `css/components.css` | 0 | New file |
| `css/slides.css` | 0-5 | Major refactor |
| `js/tts.js` | 0 | New file |
| `js/gamification.js` | 5 | New file |
| `js/deckRuntime.js` | 0-5 | Extend interactions |
| `js/renderer.js` | 0, 6 | Update export inlining |
| `js/exporter.js` | 0, 6 | Preload new assets |
| `js/app.js` | 0, 5, 6 | Hide theme selector, settings panel, PROMPT_TEXT |
| `templates/title.js` | 2 | Redesign |
| `templates/wordBank.js` | 1 | **First prototype** |
| `templates/reading.js` | 2 | Redesign |
| `templates/grammar.js` | 2 | Redesign |
| `templates/gapFill.js` | 3 | Redesign |
| `templates/multipleChoice.js` | 3 | Redesign |
| `templates/errorCorrection.js` | 3 | Redesign |
| `templates/guidedSpeaking.js` | 3 | Redesign |
| `templates/listSlide.js` | 4 | Redesign |
| `templates/bookExercise.js` | 4 | Redesign (no DnD) |
| `templates/fillBlank.js` | 4 | Redesign |
| `templates/grammarForm.js` | 4 | Redesign |
| `index.html` | 0 | Link `components.css`, hide theme selector |

---

## 10. Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Export bundle too large | Low | Medium | Gzip keeps total < 100KB; all assets text-based |
| TTS unreliable on mobile Safari | Medium | Low | Hide speaker if `!speechSynthesis`; teacher reads aloud |
| Reveal.js conflicts with new animations | Low | High | Test each slide transition; use `data-auto-animate` if needed |
| Theme migration breaks existing lessons | Low | High | Provide fallback defaults; test light-modern thoroughly |
| Performance on low-end devices | Low | Medium | `will-change` only on animating elements; respect reduced motion |
| Audio cues annoying in classroom | Medium | Low | Default `sfxEnabled=true` but teacher can disable via settings |

---

## 11. Success Metrics (Post-Launch)

| Metric | Target |
|--------|--------|
| Export HTML size (gzipped) | < 100 KB |
| Time to interactive (preview) | < 800 ms on 3G |
| Animation frame rate | 60 fps on 5-year-old hardware |
| Accessibility (axe-core) | 0 violations, 0 serious |
| Word Bank TTS usage | > 60% of lessons with word bank |
| Teacher feedback | "Cohesive, polished, engaging" |

---

*End of Proposal*  
*Prepared for AI Lesson Studio — Student Experience Redesign Phase*  
*Revised per product decisions 2026-12-10*