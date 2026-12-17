@echo off
setlocal
REM build-release.bat [path\to\deploy.local | path\to\defaults.toml]
REM A deployment directory contains client.toml and optional updater.json.
set "PROJECT_DIR=%~dp0"
set "UPDATER_BUILD_CONFIG="
set "DEPLOYMENT_DIR="

if "%~1"=="" goto prepare_build
if not exist "%~f1" (
    echo Deployment config not found: %~f1
    exit /b 1
)
if /i "%~x1"==".toml" (
    set "DEEPNOTIFIER_DEFAULT_CONFIG=%~f1"
    goto prepare_build
)
if not exist "%~f1\client.toml" (
    echo Missing client defaults: %~f1\client.toml
    exit /b 1
)
set "DEEPNOTIFIER_DEFAULT_CONFIG=%~f1\client.toml"
set "DEPLOYMENT_DIR=%~f1"
if not defined TAURI_SIGNING_PRIVATE_KEY if defined TAURI_SIGNING_PRIVATE_KEY_PATH (
    set "TAURI_SIGNING_PRIVATE_KEY=%TAURI_SIGNING_PRIVATE_KEY_PATH%"
)
if not defined TAURI_SIGNING_PRIVATE_KEY if exist "%DEPLOYMENT_DIR%\updater-private.key" (
    set "TAURI_SIGNING_PRIVATE_KEY=%DEPLOYMENT_DIR%\updater-private.key"
    set "TAURI_SIGNING_PRIVATE_KEY_PATH=%DEPLOYMENT_DIR%\updater-private.key"
    echo Using updater signing key from the deployment directory.
)
if defined TAURI_SIGNING_PRIVATE_KEY if not defined CI set "CI=true"
if not exist "%~f1\updater.json" goto prepare_build
set "UPDATER_BUILD_CONFIG=%PROJECT_DIR%target\deployment\tauri-updater.json"
node "%PROJECT_DIR%scripts\prepare-deployment.mjs" "%~f1" "%UPDATER_BUILD_CONFIG%"
if errorlevel 1 exit /b 1

:prepare_build
set PATH=%USERPROFILE%\.cargo\bin;%PATH%
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\Common7\Tools\VsDevCmd.bat" -arch=x64 -host_arch=x64
if errorlevel 1 exit /b 1
cd /d "%PROJECT_DIR%"
if defined UPDATER_BUILD_CONFIG npm run tauri build -- --config "%UPDATER_BUILD_CONFIG%"
if not defined UPDATER_BUILD_CONFIG npm run tauri build
exit /b %errorlevel%
