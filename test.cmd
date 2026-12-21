@echo off
rem ANY-thing: run every check that CI runs.
cd /d "%~dp0"
cargo fmt --all --check || exit /b 1
cargo clippy --workspace --all-targets -- -D warnings || exit /b 1
cargo test --workspace || exit /b 1
call pnpm.cmd wasm || exit /b 1
call pnpm.cmd check || exit /b 1
call pnpm.cmd test || exit /b 1
call pnpm.cmd --filter app build || exit /b 1
node scripts\size-check.mjs app\dist 850 || exit /b 1
rem Browser tests with the installed Microsoft Edge (no download needed).
call pnpm.cmd e2e || exit /b 1
echo. & echo All checks passed.
