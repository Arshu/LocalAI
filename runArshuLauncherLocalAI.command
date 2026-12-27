#!/bin/sh
# Double-click in Finder: runs runArshuLauncherLocalAI.sh beside this file.
cd "$(dirname "$0")" || exit 1
exec sh ./runArshuLauncherLocalAI.sh "$@"
