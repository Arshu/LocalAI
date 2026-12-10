@echo off
rem Starts the Local AI Learning workshop: the Arshu Launcher (https://launcher.arshucs.com) opens your AI assistant (Claude Code)
rem with a browser beside it, on the workshop skill. Double-click this file, or run it from a terminal. Extra options go to the launcher.
setlocal
pushd "%~dp0"

where dotnet >nul 2>&1
if errorlevel 1 (
  echo The .NET SDK 10 or newer is needed to run the launcher. Install it with:  winget install --id Microsoft.DotNet.SDK.10 -e
  echo Then close this window and run this file again.
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20 or newer is needed. Install it with:  winget install --id OpenJS.NodeJS.LTS -e
  echo Then run this file again.
  pause
  exit /b 1
)

if not exist "node_modules\marked" (
  echo Installing the workshop helper's packages ^(one time^)...
  call npm install --omit=dev
  if errorlevel 1 (
    echo The packages could not be installed. Check your internet connection and run this file again.
    pause
    exit /b 1
  )
)

if not exist "site\module-0.html" (
  call npm run build
)

if not exist "runJointLauncher.cs" (
  echo Downloading the launcher source file ^(one time^)...
  powershell -NoProfile -Command "iwr https://raw.githubusercontent.com/Arshu/ArshuLauncher/main/csharp/Tools/ArshuLauncher/runJointLauncher.cs -OutFile runJointLauncher.cs"
  if errorlevel 1 (
    echo The launcher could not be downloaded. Check your internet connection and run this file again.
    pause
    exit /b 1
  )
)

rem --newterminal: a double-clicked window cannot be moved, so the launcher opens a terminal of its own and places it beside the browser.
dotnet run runJointLauncher.cs -- --harness claude --skill local-ai-learning --newterminal --position left:right --ratio 1:2 %*
set "rc=%errorlevel%"
popd
rem A double-clicked window closes when the launcher exits: on a failure, keep it open so the message can be read.
if not "%rc%"=="0" pause
exit /b %rc%
