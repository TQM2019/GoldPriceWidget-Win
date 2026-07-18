@echo off
chcp 65001 >nul
title Build Gold Price Widget

echo ========================================
echo   Build GoldPriceWidget.exe
echo ========================================
echo.

:: Try common Python/pip paths
set PYTHON_FOUND=0

:: Check PATH first
where python >nul 2>&1
if %errorlevel% equ 0 (
    set PYTHON_FOUND=1
    goto :install_pyinstaller
)

:: Check common install locations
for %%P in (
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
    "C:\Python312\python.exe"
    "C:\Python311\python.exe"
    "C:\Python310\python.exe"
    "%ProgramFiles%\Python312\python.exe"
    "%ProgramFiles%\Python311\python.exe"
) do (
    if exist %%P (
        set PYTHON_PATH=%%~P
        set PYTHON_FOUND=1
        goto :install_pyinstaller
    )
)

echo [Error] Python not found!
echo.
echo Please run "start.bat" first to install Python,
echo or install manually from https://python.org/downloads/
echo Make sure to check "Add Python to PATH" during installation.
echo.
pause
exit /b 1

:install_pyinstaller
echo Using Python: %PYTHON_PATH%
echo.

if defined PYTHON_PATH (
    "%PYTHON_PATH%" -m pip install pyinstaller
    echo.
    echo Building exe...
    "%PYTHON_PATH%" -m PyInstaller --noconfirm --onefile --windowed --name "GoldPriceWidget" gold_price_widget.py
) else (
    python -m pip install pyinstaller
    echo.
    echo Building exe...
    python -m PyInstaller --noconfirm --onefile --windowed --name "GoldPriceWidget" gold_price_widget.py
)

echo.
if exist "dist\GoldPriceWidget.exe" (
    echo ========================================
    echo   Build SUCCESS!
    echo   exe file: dist\GoldPriceWidget.exe
    echo ========================================
    echo.
    echo You can now run dist\GoldPriceWidget.exe directly
) else (
    echo ========================================
    echo   Build FAILED
    echo ========================================
)

pause
