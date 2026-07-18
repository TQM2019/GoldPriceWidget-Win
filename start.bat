@echo off
chcp 65001 >nul
title Gold Price Widget

echo ========================================
echo   Gold Price Widget - Starting...
echo ========================================
echo.

:: Check if Python is available
python --version >nul 2>&1
if %errorlevel% equ 0 (
    echo Python found!
    goto :run
)

:: Check common Python paths
for %%P in (
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
    "C:\Python312\python.exe"
    "C:\Python311\python.exe"
    "C:\Python310\python.exe"
) do (
    if exist %%P (
        echo Found Python at: %%P
        set "PATH=%%~dpP;%PATH%"
        goto :run
    )
)

:: Python not found - need to install
echo.
echo [Info] Python is not installed.
echo.
echo Opening Python download page...
echo Please download and install Python, make sure to check "Add Python to PATH"
echo.
start https://www.python.org/downloads/

echo After installing Python, please run this script again.
echo.
pause
exit /b 1

:run
echo Starting Gold Price Widget...
echo.
python "%~dp0gold_price_widget.py"

if %errorlevel% neq 0 (
    echo.
    echo [Error] Failed to start program
    echo Please make sure gold_price_widget.py is in the same folder
    pause
)
