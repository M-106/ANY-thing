@echo off
rem ANY-thing Android app (Tauri 2). Usage:
rem   android.cmd init       create src-tauri\gen\android (once)
rem   android.cmd emulator   build a debug APK for the emulator (x86_64)
rem   android.cmd apk        build a release APK for phones (arm64, armv7)
rem   android.cmd aab        build a release App Bundle for Google Play
rem Needs JDK 17, the Android SDK + NDK and the Rust Android targets (see docs/12-android.md).
setlocal
cd /d "%~dp0"

if not defined JAVA_HOME for /d %%J in ("C:\Program Files\Microsoft\jdk-17*") do set "JAVA_HOME=%%~J"
if not defined ANDROID_HOME set "ANDROID_HOME=%USERPROFILE%\Android\Sdk"
if not defined NDK_HOME for /d %%N in ("%ANDROID_HOME%\ndk\*") do set "NDK_HOME=%%~N"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"

if not exist "%JAVA_HOME%\bin\java.exe" (echo JDK 17 not found. Set JAVA_HOME. & exit /b 1)
if not exist "%ANDROID_HOME%" (echo Android SDK not found. Set ANDROID_HOME. & exit /b 1)
if not exist "%NDK_HOME%" (echo Android NDK not found in %ANDROID_HOME%\ndk. & exit /b 1)

if "%1"=="init" (
  rem gen\android is committed and contains our own changes (MainActivity.kt, signing).
  if exist "src-tauri\gen\android" (echo src-tauri\gen\android already exists - not overwriting it. & exit /b 1)
  call pnpm.cmd exec tauri android init --ci
  exit /b %ERRORLEVEL%
)
if not exist "src-tauri\gen\android" call pnpm.cmd exec tauri android init --ci || exit /b 1
if "%1"=="emulator" (
  call pnpm.cmd exec tauri android build --debug --apk --target x86_64
  exit /b %ERRORLEVEL%
)
if "%1"=="apk" (
  call pnpm.cmd exec tauri android build --apk --target aarch64 armv7
  exit /b %ERRORLEVEL%
)
if "%1"=="aab" (
  call pnpm.cmd exec tauri android build --aab --target aarch64 armv7 x86_64
  exit /b %ERRORLEVEL%
)
echo Usage: android.cmd init ^| emulator ^| apk ^| aab
exit /b 1
