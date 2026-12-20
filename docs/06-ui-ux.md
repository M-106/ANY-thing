# 06 — UI/UX and Design System

Goal: **stunning, calm, fast.** It should feel closer to Linear, Things 3 or Apple Notes than to a database tool. Every screen has one obvious primary action.

## 1. Design principles

1. **One thing at a time.** During review, nothing but the card and the four answers.
2. **Content is the hero.** Card text is large, beautifully set, generous whitespace; chrome recedes.
3. **Motion explains.** Every transition shows where something came from or went (card flips/slides, sheets rise from the bottom). Durations 150–280 ms, spring easing; all disabled with reduced motion.
4. **Progressive disclosure.** Defaults work without settings. Advanced options live behind "More".
5. **Forgiving.** Undo everywhere instead of "Are you sure?" dialogs (except irreversible file deletion).
6. **Same app everywhere.** Layout adapts (phone / tablet / desktop) but looks and behaves identically on web and native.

## 2. Visual language

### 2.1 Design tokens (`app/src/lib/design/tokens.css`)

```css
:root {
  /* Neutral scale (light) — warm grey */
  --n-0:#ffffff; --n-50:#f8f8f7; --n-100:#f1f1ef; --n-200:#e4e4e1; --n-300:#cfcfcb;
  --n-500:#8a8a85; --n-700:#45453f; --n-900:#1c1c19;
  /* Accent (user-selectable; default "Iris") */
  --accent-50:#f0efff; --accent-500:#6e56f8; --accent-600:#5b43e6; --accent-contrast:#ffffff;
  /* Semantic rating colours (stable across themes, AA on both) */
  --again:#e5484d; --hard:#f59e0b; --good:#30a46c; --easy:#0090ff;

  --bg: var(--n-50); --surface: var(--n-0); --surface-2: var(--n-100);
  --text: var(--n-900); --text-muted: var(--n-500); --border: var(--n-200);

  --radius-s:8px; --radius-m:14px; --radius-l:22px; --radius-xl:32px;
  --shadow-1: 0 1px 2px rgb(0 0 0 / .05), 0 1px 1px rgb(0 0 0 / .03);
  --shadow-2: 0 8px 24px -6px rgb(0 0 0 / .12), 0 2px 6px rgb(0 0 0 / .05);
  --shadow-card: 0 24px 60px -20px rgb(30 20 80 / .25);

  --font-ui: "Inter var", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-card: "Inter var", "Noto Sans SC", "Noto Sans JP", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;

  --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-5:24px; --space-6:32px; --space-8:48px;
  --ease-spring: cubic-bezier(.2,.9,.25,1.15); --ease-out: cubic-bezier(.16,1,.3,1);
  --dur-fast:150ms; --dur:220ms; --dur-slow:320ms;
}
[data-theme="dark"] {
  --n-0:#121214; --n-50:#0b0b0d; --n-100:#1a1a1e; --n-200:#26262c; --n-300:#34343c;
  --n-500:#8b8b96; --n-700:#c9c9d1; --n-900:#f3f3f6;
  --accent-500:#8b7bff; --accent-600:#a195ff;
  --shadow-card: 0 24px 60px -20px rgb(0 0 0 / .6);
}
```

- **Typography scale** (rem): 0.8125 / 0.875 / 1 / 1.125 / 1.375 / 1.75 / 2.25 / 3. UI weight 450/550/650. Card front text defaults to 2.25 rem, auto-shrinks for long content.
- **Surfaces**: see §2.3 "Glass, used deliberately" (decided by the owner 2026-12-20).
- **Project colour** tints the project header gradient and the review progress bar.
- **Iconography**: Lucide, 1.75 px stroke, 20 px default.
- **Illustrations**: simple duotone line illustrations using the accent for empty states (empty library, all done today).

### 2.3 Glass, used deliberately (style decision)

**Decision (owner, 2026-12-20): "Glas gezielt eingesetzt".** ANY-thing has a modern translucent "glass" look, but only where it helps orientation. Learning content is always on a solid, calm surface.

**Background ("aurora").** The app background is not flat: a soft, slowly drifting gradient made of 2–3 blurred colour blobs derived from the current project colour and the accent (on the Library: accent + the colours of the first projects). Very low saturation in light mode, deeper in dark mode. Static (no drift) with reduced motion. Implemented as CSS gradients on a fixed layer (no canvas/WebGL needed).

**Glass is used for:**
- Top bar, bottom tab bar, desktop sidebar
- Bottom sheets / side sheets, menus, context menus, command palette, toasts
- Project tiles on the Library (glass card over the aurora, tinted with the project colour)
- The floating rich-text toolbar in the editor

**Glass is NOT used for:**
- The review card and the answer area (solid `--surface`, best readability for long text and CJK)
- Answer buttons (solid, semantic colours)
- Text inputs and the editor fields (solid)
- Tables/lists in Browse (solid; glass only on their header bar)

**Glass tokens**

```css
:root {
  --glass-bg: rgb(255 255 255 / .55);
  --glass-bg-strong: rgb(255 255 255 / .72);      /* sheets, menus */
  --glass-border: rgb(255 255 255 / .6);          /* 1px inner highlight */
  --glass-edge: rgb(0 0 0 / .06);                 /* 1px outer hairline */
  --glass-blur: 24px; --glass-saturate: 1.6;
  --glass-shadow: 0 8px 32px -8px rgb(30 20 80 / .18);
}
[data-theme="dark"] {
  --glass-bg: rgb(28 28 34 / .55);
  --glass-bg-strong: rgb(28 28 34 / .75);
  --glass-border: rgb(255 255 255 / .10);
  --glass-edge: rgb(0 0 0 / .4);
}
.glass {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  border: 1px solid var(--glass-border);
  box-shadow: inset 0 1px 0 var(--glass-border), 0 0 0 1px var(--glass-edge), var(--glass-shadow);
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass { background: var(--surface); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: var(--glass-bg-strong); }
}
```

**Rules**
- Text on glass must meet WCAG AA against the *worst case* background behind it; check in light and dark with the aurora at its most saturated. If in doubt, use `--glass-bg-strong`.
- Never stack more than 2 glass layers (e.g. sheet over tab bar); blur is costly on low-end phones.
- Settings → Appearance has a toggle **"Transparency effects"** (default on; auto-off when the OS asks for reduced transparency). Off = all `.glass` render as solid surfaces.
- Performance budget: scrolling the Library with 30 glass tiles stays at 60 fps on a mid-range Android phone; otherwise tiles fall back to solid with a tinted gradient.

### 2.2 Components (build these first, in a `/design` showcase route)

Button (primary, secondary, ghost, danger; sizes s/m/l), IconButton, Input, Textarea, Select, Toggle, Segmented control, Slider, Checkbox, Tag/Chip, Badge (location, status), Card surface, ListRow (with swipe actions on touch), Sheet (bottom sheet on mobile, side sheet ≥ 900 px), Dialog, Toast (with Undo action), Tooltip, Menu/Context menu, Tabs, Progress ring, Progress bar, Heatmap, Bar chart, Empty state, Skeleton loader, Command palette (`Ctrl/Cmd+K`), Keyboard-key hint (`<Kbd>`).

## 3. Layout and navigation

| Width | Layout |
|---|---|
| < 640 px (phone) | Bottom tab bar: **Home**, **Add** (centre, prominent), **Browse**, **Files**; Settings via avatar/gear on Home. Full-screen review. |
| 640–1024 px (tablet) | Collapsible left rail with icons + labels on hover. |
| ≥ 1024 px (desktop) | Persistent left sidebar: Library projects list, then Browse, Files, Stats, Settings. Command palette. |

Routes (hash router, works on GitHub Pages):
`#/` Home/Library · `#/p/:id` Project overview · `#/p/:id/review` · `#/p/:id/add` · `#/p/:id/browse` · `#/p/:id/stats` · `#/p/:id/settings` · `#/files` · `#/settings` · `#/open?url=` · `#/onboarding`.

## 4. Screens

### 4.1 Home / Library
- Greeting line ("Good morning — 47 cards due") + global **Study all due** primary button + streak flame + daily goal ring.
- Grid of **project tiles** (2 columns phone, 3–4 desktop): big emoji/icon on a soft gradient of the project colour, name, "23 due · 5 new", location badge, sync dot. Tap → project overview; play button on tile → start review directly.
- "+ New project" tile, "Open file…" secondary action.
- Empty state: illustration + "Create your first project" + "Try a sample (German ↔ Chinese)".

### 4.2 Project overview
- Header with project colour gradient, icon, name, location + sync status.
- Three big numbers: **New**, **Learning**, **Due** → primary button **Study now (35)**.
- Secondary: Add cards, Browse, Stats, Settings, Share.
- Mini 14-day forecast sparkline.

### 4.3 Review (the heart of the app)
- Top: thin progress bar in project colour, close (×), undo, card menu (edit, flag, suspend, bury, info).
- Centre: card on a raised surface (`--shadow-card`, `--radius-xl`), max width 720 px, vertically centred.
- Question state: single large button **Show answer** (Space/Enter/tap anywhere on card).
- Answer reveal animation: answer section expands below a hairline divider (220 ms), or 3D flip if user chose "Flip" style in settings.
- Four answer buttons in a row (phone: full-width row, thumb zone), each coloured with its semantic colour at low saturation, label + next interval ("Good · 4d"). Keys 1–4.
- Swipe gestures (optional): the card tilts and tints with the target rating colour while dragging; release past threshold commits.
- TTS speaker button on fields with `tts`; auto-play option.
- Type-the-answer: input below the question; on reveal shows diff (green correct, red wrong, strike-through missing).
- Session end: celebratory but tasteful screen (confetti burst ≤ 1 s unless reduced motion), stats, "Study more" / "Back to library".

### 4.4 Add / Edit note
- Note type selector (segmented chips for the 3 most used + "More").
- One field per row, label left (desktop) or above (mobile). Rich-text toolbar appears on focus (floating). Ruby/pinyin button for CJK fields; mic button for audio; image button/paste/drop.
- Live **card preview** (desktop: right column; mobile: "Preview" tab) showing all generated cards.
- Tags input with autocomplete.
- Primary: **Add** (Ctrl/Cmd+Enter). After add: toast "Added · Undo", fields cleared, focus first field, sticky fields keep content if pinned (pin icon on field).

### 4.5 Browse
- Search bar with query syntax hints and filter chips (Due, New, Suspended, Flagged, Leech, tag picker).
- Virtualized table (desktop) / list (mobile): sort field, card template, due, interval, ease/difficulty, lapses.
- Selecting a row opens editor in side sheet. Multi-select with Shift/Ctrl or long-press → bulk action bar.

### 4.6 Files
See [05-storage-and-sync.md §4](05-storage-and-sync.md#4-the-file-manager-files-screen).

### 4.7 Stats
Forecast bars (30 d), review heatmap (GitHub-style, 1 year, project colour scale), retention line, card state donut, "FSRS: optimize parameters" button with result.

### 4.8 Settings
Sections: Appearance (theme, accent, transparency effects on/off, card style flip/slide, font size, reduced motion), Study (default limits, day start hour, swipe gestures, auto-play audio, show intervals on buttons), Accounts (connected clouds, disconnect), Backups (list, restore), Language, Keyboard shortcuts, About (version, licence, diagnostics copy, links).

### 4.9 Onboarding (≤ 3 steps)
1. "Learn anything. Remember everything." — hero illustration, **Get started**.
2. "Where should your projects live?" — big location cards (see 05 §4) with one-line explanation each; recommended option highlighted per platform.
3. "Start with…" — *Empty project* / *Sample: German ↔ Chinese* / *Import a file* (incl. Anki).

## 5. Interaction details

- **Keyboard map** (desktop/web): `Space` reveal/Good, `1–4` answer, `U` or `Ctrl+Z` undo, `E` edit current card, `S` suspend, `B` bury, `F` flag menu, `R` replay audio, `A` add, `/` search, `Ctrl/Cmd+K` command palette, `?` shortcut sheet, `Esc` back.
- **Haptics** (mobile native): light tap on reveal, medium on answer, success pattern at session end.
- **Loading**: never a blank screen; skeletons for library tiles; review starts from cache instantly.
- **Errors**: inline, human language, with an action ("Couldn't reach Google Drive. You're offline — your work is saved on this device and will sync later.").
- **Toasts** bottom-centre (mobile above tab bar), auto-dismiss 4 s, Undo where applicable.

## 6. Accessibility

- WCAG 2.2 AA contrast for all text; rating buttons also carry text labels (not colour only).
- Full keyboard operability; visible focus ring (2 px accent + 2 px offset).
- Screen readers: card content announced on reveal via `aria-live="polite"`; answer buttons announce interval.
- Respect `prefers-reduced-motion`, `prefers-contrast`, `prefers-reduced-transparency`; user font scaling.
- `lang` attribute set per field so screen readers and TTS use the right voice; CJK line breaking (`word-break: keep-all` off for zh/ja, `line-break: strict`).
- Touch targets ≥ 44 × 44 px.

## 7. Internationalization

- UI strings: Paraglide JS message files `en.json`, `de.json`, `zh-Hans.json`. No string concatenation; ICU plural rules.
- Dates/numbers via `Intl`.
- Layout supports RTL (logical CSS properties everywhere: `margin-inline-start`, etc.).

## 8. Design deliverables (phase 1 task)

Before building screens, produce in the repo:
- `/design` route: living style guide with all components in light/dark.
- High-fidelity mockups for Home, Review (question/answer), Add, Files on phone and desktop (Figma or Penpot, exported PNGs into `docs/design/`).
- App icon and logo: **done (2026-12-20)**, see `assets/brand/` and §9.

## 9. Brand: logo and app icon

Files in `assets/brand/` (SVG is the source; PNGs are exports):

| File | Use |
|---|---|
| `anything-icon.svg` | App icon (rounded square), PWA icon, store icon |
| `anything-icon-maskable.svg` | Full-bleed version for PWA `purpose: maskable` and Android adaptive icons (the A and the spark stay inside the 80 % safe zone; card corners may be cropped slightly by round masks) |
| `favicon.svg` | Simplified icon for browser tabs (no glass cards, thicker strokes) |
| `anything-logo-light.svg` / `anything-logo-dark.svg` | Horizontal logo (icon + wordmark) for light / dark backgrounds: README, landing page, store graphics |
| `anything-mono-black.svg` / `anything-mono-white.svg` | Single-colour mark for print, notifications, monochrome OS icons |
| `png/` | `icon-512`, `icon-192`, `icon-maskable-512`, `apple-touch-icon-180`, `favicon-32`, `logo-light-1200`, `logo-dark-1200` |
| `preview.png` | Overview of all variants |

**Concept.** A bold rounded "A" (for ANY-thing) stands on two tilted glass flashcards; the crossbar of the A is replaced by a golden spark, the moment something is remembered. Background is the accent gradient (#7B61FF → #5B43E6 → #3B2BB8) with soft pink and sky-blue light blobs, matching the "aurora" background and the glass style in §2.3.

**Wordmark.** "ANY" in Inter Display ExtraBold with the accent gradient (#7B61FF → #C04CF0), "-thing" in Inter Display SemiBold in the text colour (#1C1C19 light, #F3F3F6 dark). Text is converted to outlines, so no font is needed to display the logo. Always write the name as **ANY-thing**.

**Rules.** Minimum size 16 px (use `favicon.svg` below 48 px). Keep clear space of at least ¼ of the icon width around the logo. Don't recolour the gradient, rotate, or put the full-colour icon on busy photos; use the mono versions there.
