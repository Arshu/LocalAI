@echo off
rem Copies the last Record Verification run into Verification\ and the website. Options: --force [ids]. See runPublish.cs.
dotnet run "%~dp0runPublish.cs" -- %*
set "rc=%errorlevel%"
rem A double-clicked window closes when the script exits: keep it open so the result can be read.
echo %cmdcmdline% | "%SystemRoot%\System32\find.exe" /i "%~0" >nul && pause
exit /b %rc%
