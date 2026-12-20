#!/usr/bin/env sh
# This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
# One-step developer setup for macOS and Linux: installs Rust and pnpm if missing,
# then builds the core. Node.js 22+ must be installed (https://nodejs.org or your package manager).
set -eu
cd "$(dirname "$0")/.."

step() { printf '\n==> %s\n' "$1"; }

step "Rust"
if ! command -v rustup >/dev/null 2>&1; then
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal
  . "$HOME/.cargo/env"
fi
rustup show active-toolchain >/dev/null 2>&1 || rustup toolchain install

step "Node.js"
command -v node >/dev/null 2>&1 || { echo "Node.js is missing. Install Node.js 22 or newer, then run this again."; exit 1; }
node --version

step "pnpm"
command -v pnpm >/dev/null 2>&1 || npm install -g pnpm

step "JavaScript packages"
pnpm install

step "Building the Rust core to WebAssembly"
pnpm wasm

step "Building the Chinese-German dictionary (downloads about 15 MB once)"
node scripts/build-dict.mjs || echo "  The dictionary could not be built. Language projects work without it; retry later with: pnpm dict"

printf '\nSetup complete. Start the app with: pnpm dev\n'
