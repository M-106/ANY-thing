# This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
# One-step developer setup for Windows. Run it via setup.cmd (double-click or `.\setup.cmd`).
# Installs what is missing (Rust, Node.js, pnpm, C++ build tools), then builds the core.
# Safe to run again: anything already installed is skipped.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Update-PathFromRegistry {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}

function Test-Tool([string]$name) {
  return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

function Install-WithWinget([string]$id, [string]$what, [string[]]$extra = @()) {
  if (-not (Test-Tool 'winget')) {
    throw "winget is missing. Install '$what' manually, or install 'App Installer' from the Microsoft Store, then run setup again."
  }
  Write-Host "  Installing $what (a Windows permission prompt may appear) ..." -ForegroundColor Yellow
  $wingetArgs = @('install', '--id', $id, '-e', '--silent', '--accept-source-agreements', '--accept-package-agreements') + $extra
  & winget @wingetArgs
  if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) { # -1978335189 = already installed
    throw "Installing $what failed (winget exit code $LASTEXITCODE)."
  }
  Update-PathFromRegistry
}

function Step([string]$text) { Write-Host "`n==> $text" -ForegroundColor Cyan }

Write-Host 'ANY-thing developer setup' -ForegroundColor Magenta
Update-PathFromRegistry

Step 'C++ build tools (needed by Rust on Windows)'
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$hasVc = (Test-Path $vswhere) -and (& $vswhere -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath)
if ($hasVc) { Write-Host '  found' } else {
  Install-WithWinget 'Microsoft.VisualStudio.2022.BuildTools' 'Visual Studio C++ Build Tools (about 3-6 GB)' @(
    '--override', '--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended')
}

Step 'Rust'
if (Test-Tool 'rustup') { Write-Host "  found: $(rustc --version)" } else { Install-WithWinget 'Rustlang.Rustup' 'Rust (rustup)' }
# rust-toolchain.toml selects the toolchain, the wasm32 target and components.
rustup show active-toolchain | Out-Null
if ($LASTEXITCODE -ne 0) { rustup toolchain install }

Step 'Node.js'
if (Test-Tool 'node') { Write-Host "  found: node $(node --version)" } else { Install-WithWinget 'OpenJS.NodeJS.LTS' 'Node.js LTS' }

Step 'pnpm'
if (Test-Tool 'pnpm.cmd') { Write-Host "  found: pnpm $(pnpm.cmd --version)" } else {
  npm.cmd install -g pnpm
  Update-PathFromRegistry
}

Step 'JavaScript packages'
pnpm.cmd install
if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed.' }

Step 'Building the Rust core to WebAssembly'
pnpm.cmd wasm
if ($LASTEXITCODE -ne 0) { throw 'Building the WebAssembly core failed.' }

Step 'Building the Chinese-German dictionary (downloads about 15 MB once)'
node scripts/build-dict.mjs
if ($LASTEXITCODE -ne 0) { Write-Host '  The dictionary could not be built. Language projects work without it; retry later with: pnpm.cmd dict' -ForegroundColor Yellow }

Write-Host "`nSetup complete." -ForegroundColor Green
Write-Host 'Start the app:   .\start.cmd      (opens http://localhost:5173)'
Write-Host 'Run all tests:   .\test.cmd'
