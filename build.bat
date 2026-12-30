@echo off
setlocal
set "PSModulePath=%SystemRoot%\System32\WindowsPowerShell\v1.0\Modules"
pushd "%~dp0" || exit /b 1
powershell.exe -NoProfile -File ".\build.ps1"
set "result=%errorlevel%"
popd
if not "%result%"=="0" (
  echo Build failed. Check Node.js, .NET Framework and network access.
  if not defined GOLD_NO_PAUSE pause
)
exit /b %result%

