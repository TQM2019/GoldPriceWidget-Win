@echo off
echo Starting Gold Price Widget...
python gold_price_widget.py
if errorlevel 1 (
    echo.
    echo Error: Python not found or script failed.
    echo Please install Python from https://python.org
    pause
)
