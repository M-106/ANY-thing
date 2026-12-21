# Publishing

How the website goes online, how the Android app would go to the stores, and what that means legally and for licences.

## Website on GitHub Pages

**How it works:** on every push to `main`, `.github/workflows/pages.yml` first runs the full CI; only if it passes does it build the dictionary and the app, removes source maps and deploys `app/dist` to https://m-106.github.io/ANY-thing/. If any check fails, the old version stays online.

**One-time setup:** repository *Settings → Pages → Source: GitHub Actions*, then re-run the latest "Deploy to GitHub Pages" job.

Good to know:

- **Hash routes** (`#/…`) make deep links work without server rewrites; the build uses relative paths, so the same `dist/` works under `/ANY-thing/` or a custom domain.
- **Service worker** (generated from `app/src/pwa/sw-template.js`): precaches the app shell and WASM, so the app opens offline; the dictionary (~6 MB) is cached on first use and kept across updates. Its version is a hash of all built files; a new deploy shows "New version available — Reload". User data is never cached there.
- **Manifest** (`app/public/manifest.webmanifest`): name, icons including maskable, standalone display.
- **Limits:** 1 GB site size, about 100 GB traffic per month. The app is well under 1 MB compressed and cached after the first visit, so this serves tens of thousands of monthly users. User data never touches GitHub.
- **Custom domain** (optional, ~10–15 €/year): add `CNAME` and enforce HTTPS. It lets hosting move later (Cloudflare Pages, Netlify: same `dist/`) without breaking installed apps or stored file permissions. Do it before cloud sign-in exists, because OAuth redirect URIs are tied to the origin.

## App stores

| Store | Status | Needs |
|---|---|---|
| **Google Play** | the Android build works in the emulator; publishing on hold | personal developer account (25 USD once, ID check), signed `.aab`, closed test with ≥ 12 testers for 14 days |
| **F-Droid** | possible, free | public repository, tagged release, reproducible build (the dictionary download needs a pinned source and checksum) |
| **Apple App Store** | not started | Apple Developer Program (99 USD/year, no fee waiver for private persons), a Mac or cloud Mac for building, a real native app (Apple rejects plain website wrappers) |
| **Without a store** | works today | users install the website from the browser (*Install app* / *Add to Home Screen*) |

### Android build (Tauri 2, `src-tauri/`)

Same web app inside a native shell. Differences inside the app: no service worker and no storage choice (projects are stored *In the app*); *Export file* uses Android's "Save as" picker; `MainActivity.kt` provides text-to-speech, clipboard and safe-area insets to the page. `src-tauri/gen/android` is committed because it contains these changes; `android.cmd init` refuses to overwrite it.

One-time setup on Windows: JDK 17 (`winget install Microsoft.OpenJDK.17`), Android command-line tools in `%USERPROFILE%\Android\Sdk\cmdline-tools\latest`, SDK packages (`platform-tools`, `platforms;android-36`, `build-tools;36.1.0`, `ndk;29.0.14206865`, plus `emulator` and a system image for testing), Rust targets `aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android`. `android.cmd` finds JDK, SDK and NDK in their default places.

```powershell
.\android.cmd emulator   # debug APK for the emulator (x86_64)
.\android.cmd apk        # release APK for phones (arm64 + armv7)
.\android.cmd aab        # release App Bundle for Google Play
```

Output: `src-tauri\gen\android\app\build\outputs\`. The first build takes 10–20 minutes, later ones 2–3. Install on the emulator or a phone with USB debugging: `adb install -r <apk>`; debug the page via `chrome://inspect`.

**Signing:** create your upload key once and keep it safe — Play only accepts updates signed with it:

```powershell
keytool -genkey -v -keystore "$env:USERPROFILE\anything-upload.jks" -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Then put `storePassword`, `keyPassword`, `keyAlias=upload` and `storeFile` into `src-tauri\gen\android\keystore.properties` (ignored by git). Never commit the key or passwords.

**Google Play steps:** create the app (free, *Education*, package `io.github.m106.anything` — fixed forever) → store listing (texts, icon `assets/brand/png/icon-512.png`, 1024×500 feature graphic, ≥ 2 screenshots) → privacy policy URL → data-safety form (no data collected; the optional AI request goes from the device to the user's chosen service) → content rating → closed test → production. For every update raise `version` in `src-tauri/tauri.conf.json` (the Android version code follows it).

## Legal notes for a free app from Germany

*General information, not legal advice.*

- **No company needed.** Both stores accept private individuals; a free app without any income normally needs no business registration (Gewerbe).
- **EU trader status (Digital Services Act):** a free app without business intent can usually be declared *non-trader*; then address and phone number are not shown publicly.
- **Impressum:** the duty mainly targets commercial services; for a purely private, free app it is not clear-cut, so a simple contact page is a safe choice.
- **Privacy policy:** required by the stores. Content: ANY-thing collects no data; projects stay on the device; the optional AI helper sends the chosen word and sentence to the service the user configured.
- **Name:** don't use "Anki" in the app name or store texts; naming the copy format "for Anki / Excel" is fine.

## Licences

- **ANY-thing:** MPL-2.0 (see [architecture.md](architecture.md#decisions), decision D8). Compatible with all stores.
- **Bundled software:** about 110 Rust crates and the npm packages in the bundle are MIT, Apache-2.0, BSD, ISC, Zlib, Unicode-3.0 or MPL-2.0 — no GPL. Their notices are required: every build writes `licenses.txt` (*Settings → About → Open-source licences*) from what the build actually contains (`scripts/notices.mjs` for Rust, a Vite plugin for npm).
- **Dictionary:** HanDeDict (CC BY-SA 3.0), CC-CEDICT (CC BY-SA 4.0) and german-nouns from the German Wiktionary (CC BY-SA 4.0, articles and plurals). Not in the repository; `pnpm dict` downloads and converts them, and the derived `zh-de-1.json` (common words, loaded first) and `zh-de-2.json` (the rest, loaded in the background) are published under the same licence with attribution in the app, the README and `app/public/dict/LICENSE.txt`.
- **Flag font:** Twemoji flags (CC BY 4.0) via `country-flag-emoji-polyfill` (MIT).

## Costs

| Item | Cost |
|---|---|
| GitHub repository, Actions, Pages | free |
| Custom domain (optional) | ~10–15 €/year |
| Google Play | 25 USD once |
| Apple Developer Program | 99 USD/year |
| Servers | none |

## Planned: self-hosting (`anything-server`)

For schools, families or privacy-minded users: one Rust binary (axum) that serves the web app and optional WebDAV storage at `/dav/<user>/` with Argon2id passwords in a TOML config, optional TLS (own certificate or ACME), quotas and nightly snapshots. Released as binaries for Windows, Linux, macOS and Raspberry Pi and as a Docker image `ghcr.io/m-106/anything-server`. The app detects it and offers "This server" as a location.
