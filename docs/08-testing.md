# 08 — Testing and Quality

"Stable" is a top requirement. The test strategy is weighted toward the core, where data integrity lives.

## 1. Test pyramid

| Layer | Tool | What | Target |
|---|---|---|---|
| Core unit tests | `cargo test` | model, template rendering, sanitizer, search parser, scheduler wrapper, queue | ≥ 85 % line coverage (`cargo llvm-cov`) |
| Property tests | `proptest` | merge laws, file round-trip, HLC monotonicity, replay determinism | thousands of cases per run |
| Fuzzing | `cargo-fuzz` (libFuzzer) | `.anything`/`.anypack` reader, Anki importer, CSV importer, HTML sanitizer, search parser | nightly CI job 10 min/target; corpus in repo |
| Golden/fixture tests | `insta` snapshots | rendering of every built-in note type; Anki import of fixture decks; file format v1 fixtures | |
| WASM parity | `wasm-bindgen-test` (headless Chrome + Firefox) | scheduling vectors and save/load produce identical bytes/results to native | |
| UI component tests | Vitest + Testing Library | components, stores, bridge mocks | critical components |
| E2E | Playwright (Chromium, Firefox, WebKit; mobile viewports) | user flows listed below | all M-requirements of each phase |
| Native smoke | Tauri WebDriver (desktop), Android emulator via `tauri android dev` + Maestro/Appium | open file, review, save, reopen | per release |
| Accessibility | `@axe-core/playwright` + manual screen reader pass (NVDA, VoiceOver, TalkBack) | no serious/critical axe violations | per release |
| Performance | Lighthouse CI, custom bench (`criterion`) for open/save/queue on 20k-card fixture | budgets from N-PERF-* | CI fails on > 10 % regression |
| Visual regression | Playwright screenshots of `/design` and key screens, light/dark | | |

## 2. Required property tests (data safety)

1. **Round-trip**: `open(save(p)) == p` for arbitrary generated projects (including unknown `extra` fields, unicode, emojis, RTL, empty fields).
2. **Merge laws**: for arbitrary divergent edit sequences from a common base on 2–3 simulated devices with skewed clocks (±10 min):
   - commutative `merge(a,b) == merge(b,a)`
   - associative `merge(merge(a,b),c) == merge(a,merge(b,c))`
   - idempotent `merge(a,a) == a`
   - no review lost: `reviews(merge(a,b)) == reviews(a) ∪ reviews(b)`
3. **Replay determinism**: card state after live answering == `replay(history)`.
4. **HLC**: stamps strictly increasing per device even if wall clock goes backwards.
5. **Journal recovery**: kill at random command index → reopen with journal → state equals uninterrupted state minus at most the in-flight command.

## 3. Fault injection

A `FaultyStorageProvider` test double that can: fail writes, return conflicts, return stale revisions, truncate bytes, delay, go offline. E2E scenarios run against it:
- Write fails mid-session → status "Offline – will sync" → recovery uploads, nothing lost.
- Two simulated devices (two browser contexts) review the same cloud project offline, then reconnect → both review sets present, no dialog.
- Remote file replaced by corrupt bytes → local kept, user warned.

## 4. E2E flows (Playwright), mapped to requirements

| Flow | Requirements |
|---|---|
| First run → onboarding → sample project → review 5 cards → close → reopen → progress persisted | F-APP-04, F-REV-01, F-STO-02, F-LIB-03 |
| Create project → add 3 Language notes with Chinese + pinyin → both directions generated → review | F-LIB-01, F-NOTE-01, F-NOTE-04 |
| Browse: search `tag:hsk1 is:new`, bulk suspend, undo | F-NOTE-07/08/09 |
| Export `.anything` → import as new → identical counts; export `.anypack` with 3 projects → import selection | F-STO-06 |
| Share without progress → resulting file has 0 reviews, `template:true`, new projectId | F-STO-07 |
| CSV import with mapping | F-STO-12 |
| Cloud provider flows with mocked OAuth + mocked provider HTTP (MSW) | F-STO-04/08/10 |
| Keyboard-only review session | F-APP-03, N-A11Y-01 |

Real cloud providers are tested manually before each release using dedicated test accounts (checklist in `docs/release-checklist.md`, created in phase 4).

## 5. CI gates (GitHub Actions)

`ci.yml` on every PR:
1. `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test --workspace`, `cargo llvm-cov` (fail < 85 % in `anything-core`).
2. `wasm-pack test --headless --chrome --firefox crates/anything-wasm`.
3. `pnpm lint` (ESLint + Prettier + `svelte-check`), `pnpm test` (Vitest), `pnpm build`.
4. Playwright E2E (3 browsers) against `vite preview`.
5. Bundle size check (N-PERF-04) via `size-limit`.
6. `cargo deny check` (licences compatible with MPL-2.0, no GPL/AGPL; advisories), `pnpm audit --prod`.

Nightly: fuzzing, Lighthouse CI, Tauri builds for all desktop targets + Android debug APK.

## 6. Definition of Done (every task)

- Requirement IDs referenced in the PR description.
- Tests added/updated; CI green.
- No new `TODO` without an issue link.
- UI changes: works in light + dark, phone + desktop widths, keyboard-only; screenshots in the PR.
- User-facing strings in all three locales (machine translation acceptable as placeholder, marked `needs-review`).
- Docs in `/docs` updated if behaviour or format changed.

## 7. Release checklist (summary)

Version bump (SemVer) in `Cargo.toml`, `package.json`, `tauri.conf.json` → CHANGELOG → tag `vX.Y.Z` → `release.yml` builds and signs all artifacts → manual smoke on Windows, Linux, Android, iOS, Chrome, Firefox, Safari → publish GitHub Release → deploy Pages → submit stores.
