@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "app=GoldPriceWidget-v2.1.2.exe"
if not exist "%app%" call ".\build.bat"
if not exist "%app%" (
  popd
  exit /b 1
)
start "" "%app%"
popd
