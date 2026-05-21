@echo off
REM DaoShu AI Local Installer (Enhanced Version)

chcp 65001 >nul 2>&1
setlocal enabledelayedexpansion

echo.
echo ========================================
echo   DaoShu AI Local Installer v3.0
echo   (Enhanced - Custom Password Setup)
echo ========================================
echo.

set "SCRIPT_DIR=%~dp0"
set "PS_SCRIPT=%SCRIPT_DIR%install-daoshu-enhanced.ps1"

if not exist "%PS_SCRIPT%" (
    echo [ERROR] Installation script not found
    pause
    exit /b 1
)

echo [INFO] Starting installer...
echo.

powershell -ExecutionPolicy Bypass -NoProfile -File "%PS_SCRIPT%"

if errorlevel 1 (
    echo.
    echo [ERROR] Installation error occurred
    pause
    exit /b 1
)

echo.
pause
