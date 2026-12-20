# 12 — Android app

The Android app is the web app inside a native shell (Tauri 2, `src-tauri/`). Everything (core, UI, storage, journal, backups) is the same code as the website; only these differ inside the app:

- no service worker or install prompt (the app's files are on the device),
- there is no "where to save" choice: projects are stored in the app ("In the app"),
- **Export file** opens Android's "Save as" picker (a WebView cannot download),
- **Open file** uses Android's file picker without a type filter (it doesn't know `.anything`),
- **Read aloud** and **Copy** use Android's own text-to-speech and clipboard, because the WebView has neither. `MainActivity.kt` provides them to the page as `window.AnythingAndroid` (`speak`, `stop`, `isSpeaking`, `copy`); `app/src/lib/language/speech.ts` and `copy.ts` use it when it is there.
- the page is kept clear of the status bar, navigation bar and keyboard by `MainActivity.kt` (window insets).

`src-tauri/gen/android` is generated once by `android.cmd init` and then committed, because it contains these changes (`MainActivity.kt`, `AndroidManifest.xml`, signing in `app/build.gradle.kts`). `android.cmd init` refuses to overwrite it.

Projects live in the app's private storage (like "This browser" on the website). Uninstalling the app deletes them — export important projects first. Use **Export file** / **Open file** to move projects between phone and computer.

## 1. One-time setup (Windows)

| Tool | How |
|---|---|
| JDK 17 | `winget install Microsoft.OpenJDK.17` |
| Android command-line tools | from developer.android.com → *Command line tools only*, unpack to `%USERPROFILE%\Android\Sdk\cmdline-tools\latest` |
| SDK packages | `android sdk install platform-tools platforms/android-36 build-tools/36.1.0 ndk/29.0.14206865` (add `emulator system-images/android-36/google_apis/x86_64` for an emulator) |
| Rust targets | `rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android` |
| Environment | `JAVA_HOME` = the JDK folder, `ANDROID_HOME` = `%USERPROFILE%\Android\Sdk` (`android.cmd` finds both and the NDK by itself if they are in the default places) |

Run Gradle builds in a normal terminal (PowerShell or cmd).

## 2. Build

```powershell
.\android.cmd emulator   # debug APK for the emulator (x86_64)
.\android.cmd apk        # release APK for phones (arm64 + armv7), for testing or F-Droid
.\android.cmd aab        # release App Bundle (.aab) for Google Play
```

Output: `src-tauri\gen\android\app\build\outputs\` (`apk\…` or `bundle\…`).

The first build takes 10–20 minutes (Rust for Android, Gradle downloads); later builds take 2–3 minutes.

### Try it in the emulator

Create a virtual phone once (needs the `emulator` and `system-images/...` SDK packages):

```powershell
avdmanager create avd -n anything_pixel -k "system-images;android-36;google_apis;x86_64" -d pixel_7
```

Start it (a phone window opens), then build and install:

```powershell
& "$env:ANDROID_HOME\emulator\emulator.exe" -avd anything_pixel
```
```powershell
.\android.cmd emulator
```
```powershell
adb install -r src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk
```

The app is then in the emulator's app list as **ANY-thing**.

### On your own phone

Turn on *Developer options → USB debugging* on the phone, connect it by USB, then run `.\android.cmd apk` and `adb install -r` with the APK from `apk\universal\release\` (it must be signed, see §3). To debug the page, open `chrome://inspect` in Chrome on the PC while a debug build runs.

## 3. Signing (release builds)

Google Play and every phone need the release build signed with **your** key. Create it once and keep it safe — an app on Google Play can only be updated with the same upload key (Play App Signing can reset a lost *upload* key, but plan not to need that).

```powershell
keytool -genkey -v -keystore "$env:USERPROFILE\anything-upload.jks" -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Then create `src-tauri\gen\android\keystore.properties` (ignored by git):

```properties
storePassword=…
keyPassword=…
keyAlias=upload
storeFile=C:\\Users\\<you>\\anything-upload.jks
```

`src-tauri/gen/android/app/build.gradle.kts` reads this file for release builds (see the `signingConfigs` block). Never commit the key or the passwords.

## 4. Publishing on Google Play

1. **Developer account** at play.google.com/console as a *personal* account: one-time fee (25 USD), identity check with your ID. No company needed.
2. **Trader status (EU):** a free app without income and without business intent can be declared *non-trader*; then no address is shown publicly. (Not legal advice.)
3. **Create the app:** name "ANY-thing", free, category *Education*. Package name `io.github.m106.anything` — it can never change after the first upload.
4. **Store listing:** short and full description, icon 512×512 (`assets/brand/png/icon-512.png`), feature graphic 1024×500, at least 2 phone screenshots.
5. **Privacy policy URL** (required): a page saying the app collects no data, projects stay on the device, and the optional AI helper sends the chosen word and sentence to the AI service the user configured with their own key.
6. **App content forms:** Data safety (no data collected or shared; the AI request goes from the device to the user's chosen service), content rating questionnaire, target audience, no ads.
7. **Closed test first:** new personal accounts must run a closed test with at least 12 testers for 14 days before production. Upload the `.aab` there, invite testers by email, then apply for production.
8. **Release:** upload `app-universal-release.aab`, write release notes, roll out.

Every update: raise `version` in `src-tauri/tauri.conf.json` (Tauri derives the Android `versionCode` from it), build `.\android.cmd aab`, upload.

## 5. F-Droid (optional, free)

F-Droid builds open-source apps from source. Requirements: a public repository, a tagged release, no proprietary dependencies (ANY-thing has none). The dictionary download in the build would need a pinned source and checksum. Submit a merge request to `fdroiddata` with the build recipe.
