@echo off
rem ANY-thing: start the development server and open the app in the browser.
cd /d "%~dp0"
if not exist "app\src\lib\core-wasm\anything_wasm.js" (call pnpm.cmd wasm || exit /b 1)
if not exist "app\public\dict\zh-de.json" (node scripts\build-dict.mjs || echo The dictionary could not be built - language projects work without it.)
call pnpm.cmd --filter app exec vite --open
