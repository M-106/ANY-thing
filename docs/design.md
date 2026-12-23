# Design system

**Stunning, calm, fast**: closer to Things or Apple Notes than to a database tool. Every screen has one obvious main action. Tokens: `app/src/lib/design/tokens.css`; components: `app/src/lib/design/`; live showcase: `#/design`.

## Principles

1. **One thing at a time.** During a review there is only the card and the four answers.
2. **Content first.** Large, well-set card text, generous space; the chrome steps back.
3. **Motion explains** where things come from (150–320 ms, spring easing), and stops with *reduced motion*.
4. **Simple by default.** Defaults work without settings; advanced options sit one level deeper. Two project presets instead of many switches.
5. **Forgiving.** Undo instead of "Are you sure?" — except for deleting a project.
6. **Same everywhere.** The layout adapts to phone and desktop but behaves the same.

## Look

- **Aurora background:** 2–3 soft, slowly drifting colour blobs from the accent and the project colour (`Aurora.svelte`); static with reduced motion.
- **Glass, used deliberately** (owner decision): translucent surfaces only where they help orientation — sidebar, tab bar, sheets, menus, toasts, project tiles. **Never** for the review card, answer buttons, inputs or lists; learning content is always on a solid surface. Glass turns solid with *Settings → Transparency effects off*, `prefers-reduced-transparency`, or `prefers-contrast: more`. Never stack more than two glass layers.
- **Colour:** warm grey neutrals, accent "Iris" (`#6e56f8`), fixed rating colours *Again* red, *Hard* amber, *Good* green, *Easy* blue — always with a text label, never colour alone. The project colour tints the project page and the review progress bar.
- **Type:** system UI font stack; card text larger; CJK falls back to Noto/system fonts. On Windows, flag emoji come from a small Twemoji flag font (Windows shows only letters otherwise).
- **Icons:** Lucide.
- **Light and dark** themes via `[data-theme]`; *System* follows the OS.

## Layout and navigation

| Width | Layout |
|---|---|
| ≥ 768 px | Sidebar with logo, Library, projects, New project, Help, Settings, install button |
| < 768 px | Logo on top of the main screens; bottom tab bar **Home · + · Settings**; full-screen review |

Hash routes (work on GitHub Pages without rewrites): `#/` library · `#/new` · `#/p/:id` project · `/review` · `/add` · `/edit/:noteId` · `/read` · `/read/:textId` · `/words` · `#/settings` · `#/help/:topic` · `#/design`.

## Screens

| Screen | Essentials |
|---|---|
| **Library** | Greeting and cards due today, "Study …" button, project tiles (icon, due/new, location badge, play button), *New project*, *Open file*, *Add sample project*, link to the guide |
| **New project** | Kind (*A language* / *Anything else*), name, icon, colour, languages, storage (*In this browser* marked **Recommended**) |
| **Project** | Header with location, save status and buttons for *How to start* (lightbulb), export and settings; the *How to start* box shows by itself until the first card or text. Then two clearly separated modes: **Flashcards** (decks, New / Learning / Due and **Study now**, 14-day forecast, *Vocabulary* / *Flashcards* list with search, deck badges and *Move to a deck* on its own row) and, for language projects, **Reading** (Read and Words) at the bottom |
| **Review** | Progress bar, close, undo, typing toggle; card on a solid raised surface; **Show answer**; four rating buttons with intervals (keys 1–4); typed-answer diff; session end summary |
| **Add / Edit** | *Add word* / *Add card*; type chips (only if there are several), translated field names with *optional* badges, deck select with **New deck**, tags, live preview; after adding, a dialog: *Add another* / *Done* / *Undo*; Ctrl+Enter adds |
| **Read / Words** | Texts list and reader with tappable words and a side panel (sheet on phones); word list with filters and copy formats |
| **Settings** | Language, appearance, your data (storage manager), install steps, language tools (copy format, dictionary, AI helper), shortcuts, backups, about |
| **Help** | The user guide in three languages, linkable per topic |

## Interaction

- **Keys** (review): Space/Enter show answer, then Good or the suggested rating · 1–4 rate · U or Ctrl+Z undo · T typing on/off · R read aloud (question, then answer; Shift+R the question again) · Esc close.
- **Toasts** bottom centre (above the tab bar on phones), with *Undo* where possible.
- **Errors** in plain words with a way out ("Couldn't open the project — restore a backup").
- **Never a blank screen:** placeholders while loading, cached app shell offline.

## Accessibility

WCAG 2.2 AA contrast; full keyboard use and a visible focus ring; labels on every icon button; `lang` set per field so screen readers and text-to-speech use the right voice; touch targets ≥ 44 px; respects reduced motion, reduced transparency and high contrast.

## Languages of the interface

English, German (informal *du*) and Simplified Chinese. Each component keeps its texts next to it in `messages({ en, de, zh })` (`app/src/lib/i18n`); dates, numbers and intervals use `Intl` with the chosen locale. *Automatic* follows the browser language. New texts are always added in all three languages.

## Brand

Files in `assets/brand/` (SVG is the source, PNGs are exports): app icon, maskable icon (Android/PWA), favicon, horizontal logo for light and dark backgrounds, monochrome marks, `preview.png` with all variants.

- **Concept:** a bold rounded "A" standing on two tilted glass flashcards; a golden spark replaces the crossbar — the moment something is remembered. Background: the accent gradient `#7B61FF → #5B43E6 → #3B2BB8`.
- **Wordmark:** "ANY" extra-bold in the gradient `#7B61FF → #C04CF0`, "-thing" semibold in the text colour. Always write **ANY-thing**.
- **Rules:** below 48 px use the favicon; keep ¼ of the icon width as clear space; don't recolour, rotate or place the colour icon on busy photos (use the mono marks).
