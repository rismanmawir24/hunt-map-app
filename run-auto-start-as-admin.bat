@echo off
REM Quick launcher untuk ensure-auto-start-all.ps1 dengan Administrator privileges
REM Dibuat: 16 Oktober 2025

echo ================================================================
echo   HUNT MAP AUTO-START CONFIGURATION
echo   Launching with Administrator privileges...
echo ================================================================
echo.

REM Check if already running as Administrator
net session >nul 2>&1
if %errorLevel% == 0 (
    echo Already running as Administrator. Starting script...
    echo.
    powershell.exe -ExecutionPolicy Bypass -File "%~dp0ensure-auto-start-all.ps1"
) else (
    echo Requesting Administrator privileges...
    echo.
    powershell.exe -Command "Start-Process powershell.exe -ArgumentList '-ExecutionPolicy Bypass -File \"%~dp0ensure-auto-start-all.ps1\"' -Verb RunAs"
)

exit
