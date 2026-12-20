# 01 — Vision

## Problem

People who learn languages, medicine, law, programming or any fact-heavy subject benefit enormously from spaced repetition. The best-known tool, Anki, is powerful but looks dated, has a steep learning curve, and its sync depends on a central server. Commercial alternatives (Quizlet, Memrise, Brainscape) are polished but lock data into their clouds and charge subscriptions.

## Vision statement

> **ANY-thing lets anyone learn and remember anything, beautifully, for free, with their knowledge stored in files they own.**

## Principles

1. **Your data, your files.** One project = one file. Copy it, email it, put it on a USB stick, keep it in your own cloud. The app never holds data hostage.
2. **Free forever because it costs nothing to run.** No servers, no accounts. Hosting is static files.
3. **Stunning and calm.** A modern, fluid, beautiful interface that makes daily review a pleasure, not a chore. Few options visible at a time; power features one level deeper.
4. **Stable above all.** Never lose a review. Autosave, atomic writes, automatic backups, deterministic merge.
5. **Works everywhere, starting with the browser.** The website is the product and runs on every PC and phone. Optional apps for Windows, Linux, macOS, Android and iOS look and behave the same and open the same files.
6. **Science-based.** Modern scheduling (FSRS) out of the box, with no settings required.

## Target users (personas)

| Persona | Need | Key features |
|---|---|---|
| **Lena, 24, learns Chinese** (German native) | Vocabulary with hanzi, pinyin, audio, explanations; reviews on phone during commute, adds cards on laptop | Language note type with pinyin ruby, TTS, both-direction cards, phone + PC on the same file via Google Drive |
| **Jonas, 19, medical student** | Thousands of cards, images, cloze deletions, imports from Anki | Cloze, image occlusion (post-1.0), Anki import, fast review |
| **Ms. Weber, teacher** | Makes a project for her class and shares it | Share as file/link, read-only "template" projects, pack export |
| **Ahmed, 35, self-hoster** | Keeps everything on his Nextcloud / home server | WebDAV, `anything-server`, no third-party cloud |

## What success looks like (1.0)

- A new user goes from opening the website to reviewing their first self-made card in **under 2 minutes**, without reading documentation.
- A daily learner can use phone and PC on the same project via their cloud with **zero data loss** and no manual conflict handling in the normal case.
- Anki users can import their `.apkg` decks.
- The app scores ≥ 95 on Lighthouse accessibility and performance; reviews respond to a key press in < 50 ms.
- Rated "beautiful" spontaneously in user feedback (qualitative goal; validated through 5+ usability sessions before 1.0).

## Non-goals (for 1.0)

- Real-time collaborative editing of the same project by many people.
- A public shared-deck marketplace hosted by us (sharing happens via files and links; a community index on GitHub may come later).
- Accounts, social features, leaderboards.
- AI card generation built-in (may come as an optional, bring-your-own-key plugin later).
- Monetization of any kind.
