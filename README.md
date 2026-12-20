# ANY-thing
ANY-thing is platform to learn and remember knowledge similiar to ANKI. The idea is to have a website or app where knowledge is localy or in the cloud saved (externally), so this app can be for free.

## Status

Version 0.1.0: phase 0 and phase 1 of [docs/09-roadmap](docs/). The web app runs fully in the browser and stores each project as a `.anything` file, either in browser storage (OPFS) or as a local file.

## Development

Requirements: Rust stable (with the `wasm32-unknown-unknown` target), Node.js 22+ and pnpm.

```sh
pnpm install
pnpm wasm      # build the Rust core to WebAssembly
pnpm dev       # start the web app at http://localhost:5173
pnpm test      # Vitest
cargo test     # Rust core tests
pnpm build     # production build in app/dist
```

CLI: `cargo run -p anything-cli -- validate <file.anything>` or `info <file.anything>`.

## Layout

- `crates/anything-core`: data model, file format, FSRS scheduling, queue, templates, sanitizer (no I/O)
- `crates/anything-wasm`: WebAssembly bindings for the web app
- `crates/anything-cli`: command-line tool for checking `.anything` files
- `app`: Svelte 5 + TypeScript + Vite PWA
