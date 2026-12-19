# 01 Local AI workshop started in the Claude desktop app

## What it does
The local-ai-learning skill used from the Claude desktop app (claudeapp): the launcher starts inside the app, the assistant starts the workshop page in the shared browser and presses Check my PC.

## Who gets it
Anyone who learns to run a model on their own PC with an assistant beside them in the Claude desktop app.

## Cost
The assistant's own usage; the AI cost bar at the bottom of the page shows it.

## How to verify
1. the launcher opened its browser beside the app
2. the workshop page is open and shows Check my PC

## What must NOT happen
The launcher must not open a terminal of its own, and nothing is downloaded: Check my PC only reads the machine.

## Evidence
- claudeapp: [page](media/launcher-claudeapp-01-page.gif) / [mp4](media/launcher-claudeapp-01.mp4)

Recording: generated 2026-12-19 by runToolsLocal from CI/Scenarios.json (scenario LA): one film of the run, cut between the marks of the steps; only an agent whose every step passed is written.

## Automated check
CI/Verification/localai/01-start.json (UI Automation, the page read through its DevTools port)
