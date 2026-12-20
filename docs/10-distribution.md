# 10 — Hosting, Distribution and Self-Hosting

## 1. Web app on GitHub Pages

- Repository `M-106/ANY-thing`, workflow `.github/workflows/pages.yml` builds `app/` (`pnpm build`) including the WASM core and deploys with `actions/deploy-pages` on every push to `main` that passes CI (and on release tags for the "stable" channel).
- URL initially `https://m-106.github.io/ANY-thing/`; recommended: a custom domain (e.g. `any-thing.app`, ~10–15 €/year) with `CNAME`, HTTPS enforced. A custom domain lets hosting move later without breaking users' installed PWAs, stored file handles or OAuth redirect URIs.
- Vite `base` must match the path (`/ANY-thing/` without custom domain, `/` with).
- Hash-based routing (`#/…`) so deep links work without server rewrites.
- **Service worker** (Workbox or hand-written): precache app shell, WASM, fonts subset; `stale-while-revalidate` for others; update prompt "New version available — Reload". Never cache user data or cloud API responses in the service worker.
- `manifest.webmanifest`: name, icons (incl. maskable), `display: standalone`, `theme_color`, **`file_handlers`** for `.anything`/`.anypack` (Chromium installed PWA can open files from the OS), **`share_target`** to receive files on Android.
- Limits (GitHub docs): published site ≤ 1 GB, soft bandwidth ≈ 100 GB/month, soft 10 builds/hour. With a ~2 MB compressed app cached by the service worker this supports tens of thousands of monthly users. User data never touches GitHub.
- **Migration path** if limits are reached: deploy the same `dist/` to Cloudflare Pages or Netlify; switch DNS of the custom domain. Zero code change. Add the new origin to OAuth redirect URIs beforehand.
- Two channels: `/` = stable (from tags), `/next/` = preview (from `main`).

## 2. Optional native apps (Tauri 2)

The website is the product; these apps are optional extras built in roadmap track A1–A3.

| Platform | Artifacts | Channel | Signing |
|---|---|---|---|
| Windows | `.msi` + NSIS `.exe` (x64, arm64) | GitHub Releases, **winget**, later Microsoft Store (free developer registration for individuals) | Code signing cert (or Azure Trusted Signing) to avoid SmartScreen warnings; unsigned acceptable for early betas |
| Linux | AppImage, `.deb`, `.rpm`, **Flatpak** | GitHub Releases, **Flathub** | — |
| macOS | `.dmg` universal | GitHub Releases, later Mac App Store | Apple Developer ID + notarization |
| Android | `.aab` (Play), `.apk` (direct/F-Droid) | **Google Play** (one-time 25 USD), **F-Droid** (reproducible build, no proprietary deps), GitHub Releases | Upload key in GitHub secrets |
| iOS/iPadOS | `.ipa` | **App Store** / TestFlight | Apple Developer Program 99 USD/year; build on `macos-latest` runner |

- Auto-update on desktop via `tauri-plugin-updater` against signed GitHub Release manifests (can be disabled; not used in store builds).
- File associations: `.anything`, `.anypack` on all platforms; Android intent filters (`ACTION_VIEW`, `ACTION_SEND`); iOS `CFBundleDocumentTypes` + `UTExportedTypeDeclarations` (`app.anything.project`, conforming to `public.zip-archive`).
- Deep link scheme `anything://` for OAuth callbacks on mobile and "Open in app" from the website.
- `release.yml` uses `tauri-apps/tauri-action` matrix (windows-latest, ubuntu-22.04, macos-latest) + Android job + iOS job.

## 3. OAuth app registrations (owner tasks)

| Provider | Where | Redirects to register |
|---|---|---|
| Google | Google Cloud Console → OAuth consent (External, scope `drive.file`) → Web client + Android + iOS + Desktop clients | Pages origin(s), `http://127.0.0.1` loopback (desktop), app package/bundle ids |
| Microsoft | Entra ID app registration, "Personal + work accounts" | SPA: Pages origin(s); Mobile/desktop: `anything://auth`, `http://localhost` |
| Dropbox | Dropbox App Console, App folder | Pages origin(s), `anything://auth`, loopback |

Client IDs are public and go in `app/src/lib/storage/config.ts`. No secrets in the repo.

## 4. Self-hosted server: `anything-server` (phase 5)

Purpose: a school, family, club or privacy-minded user runs ANY-thing entirely on their own machine/network, without GitHub, Google or Microsoft.

- Single static Rust binary (axum + tokio), web app embedded with `rust-embed`.
- Features:
  - Serves the PWA on `http://0.0.0.0:8787` (configurable), optional TLS (rustls, self-provided cert or ACME via `rustls-acme`).
  - Optional **WebDAV storage** at `/dav/<user>/` (using `dav-server` crate) with Basic auth over TLS, users in `anything-server.toml` with Argon2id hashes (`anything-server user add lena`).
  - The web app served from this server automatically offers "This server" as a location (it detects `/.well-known/anything-server`).
  - CORS restricted to its own origin plus configured extra origins.
  - Quotas per user; nightly backup snapshot of the data dir (keep N).
- Distribution: GitHub Releases binaries (Windows/Linux/macOS, x64/arm64 incl. Raspberry Pi), Docker image `ghcr.io/m-106/anything-server`, a `docker-compose.yml` example.
- Also bundled as an option inside the desktop app later ("Share on my local network" → starts the server on the LAN so phones in the same Wi-Fi can sync) — post-1.0 (C priority).

Example config:

```toml
[server]
bind = "0.0.0.0:8787"
data_dir = "./data"
public_url = "https://learn.example.org"

[tls]
mode = "off"          # off | files | acme

[[users]]
name = "lena"
password_hash = "$argon2id$v=19$m=19456,t=2,p=1$…"
quota_mb = 2048
```

## 5. Cost overview

| Item | Cost |
|---|---|
| GitHub repo, Actions (public repo), Pages | free |
| Custom domain (optional, recommended) | ~10–15 €/year |
| Google Play | 25 USD once |
| Apple Developer Program (iOS/macOS) | 99 USD/year |
| Windows code signing (optional) | ~0–10 USD/month (Azure Trusted Signing) or skip |
| Servers | none |
