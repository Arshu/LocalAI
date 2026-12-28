#!/bin/sh
# Arshu Launcher, Local AI Learning workshop: runs runArshuLauncherLocalAI.cs (downloaded if it is not in this folder).
# Usage: curl -fsSL <this file> | sh   or: sh runArshuLauncherLocalAI.sh [claude|codex|pi]
set -eu
case "$0" in */*) cd "$(dirname "$0")" ;; esac
command -v dotnet >/dev/null 2>&1 && [ "$(dotnet --version | cut -d. -f1)" -ge 10 ] || { echo ".NET 10 or newer is needed: see https://launcher.arshucs.com/docs/INSTALL-WITH-CLAUDE.html (paste its text into your assistant)."; exit 1; }
cs=runArshuLauncherLocalAI.cs
[ -f "$cs" ] || curl -fsSLO "https://raw.githubusercontent.com/Arshu/arshu-local-ai/main/$cs"
exec dotnet run "$cs" -- "$@"
