@echo off
rem ANY-thing: one-step developer setup for Windows (installs Rust, Node.js, pnpm, C++ build tools if missing).
rem Runs scripts\setup.ps1 for this one call only, without changing the PowerShell script policy.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup.ps1"
if errorlevel 1 (echo. & echo Setup failed. See the message above. & pause & exit /b 1)
if "%1"=="" pause
