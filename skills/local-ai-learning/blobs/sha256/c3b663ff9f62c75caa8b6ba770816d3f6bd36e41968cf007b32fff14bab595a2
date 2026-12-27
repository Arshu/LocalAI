---
name: local-ai-learning
description: Start the Local AI Learning workshop (Module 0, local inference). Starts its local helper, opens the lesson pages in the shared browser, and guides the learner through running, benchmarking and serving a language model with llama.cpp on their own NVIDIA (CUDA) or Intel (Vulkan) GPU, with a Compare part when the PC has both.
---

# Local AI Learning

A hands-on, self-paced workshop with one module: **local inference on the learner's own PC**. The lesson pages are served from the learner's own PC by a small local helper (`tools/helper.mjs`); the page asks before it runs anything, and everything a lesson creates stays inside this folder's `lab/` directory. You are the guide next to the learner: you start the pages, answer questions and help when a step fails. **The learner presses Run, never you.**

The workspace is the folder the launcher was started from. Run every command from there. The helper is in one of two places: in a clone of the workshop's repository it is `tools/helper.mjs` of the workspace; when the launcher downloaded this skill (`--skill local-ai-learning`), it is `tools/helper.mjs` beside this SKILL.md, in the skill's folder (for example `.claude/skills/local-ai-learning/`), with the lesson pages already built in `site/` beside it. Below, `<helper>` is that path.

## 0. Ready

1. **Dependencies.** Node.js 20 or newer is needed (`node --version`); if it is older, tell the learner and stop. In a clone only: if `node_modules/marked` is missing, run `npm install --omit=dev` and say so, and if `site/module-0.html` is missing, run `npm run build`. A downloaded skill needs neither.
2. **Start the helper in the background** (Bash tool with `run_in_background: true`; a foreground call hangs the session): `node <helper>`. It prints one ready line, `workshop-helper ready: http://127.0.0.1:<port>/start.html`. Read that line once for the port; do not poll its output. If a helper is already running (the port answers), reuse it.
3. **Open the pages.** Load the `arshu-browser` skill, run `node <arshu-browser skill folder>/browser.mjs status` (wait up to 30 seconds for the browser), start the cost bar (`costbar start`), then `goto http://127.0.0.1:<port>/index.html`.
4. **Tell the learner what comes next**, in two or three lines: read the Introduction, press **Check my PC** (it only looks), then start **Module 0**.

## The workshop in one paragraph

Module 0 runs a language model on the learner's own GPU with llama.cpp. It has four tabs: **Common** (make the module folder, download the model once), **NVIDIA** (CUDA build) and **Intel** (Vulkan build), each with the same eight steps (meet your GPU, choose and get the right llama.cpp build, check it sees the GPU, point at the model, run it once, measure pp/tg speed, serve it with `llama-server` on port 8080, stop the server), and **Compare**, which sets the two benchmarks side by side when the PC has both GPUs. Only one supported GPU is needed.

## Record the verification

The Introduction page has **Record Verification** (press it twice) and a link to the results. It plays every lesson step on the learner's GPU
(`tools/record.mjs`, parts in `verification.json`), checks each one and records it in `ArshuCaptures/la-verify/`. It takes about 15 minutes,
needs `ffmpeg` for the recordings, and uses no assistant tokens: do nothing while it runs, and do not use the lesson pages meanwhile.

Two buttons free disk space, each pressed twice: **Clear Recordings** (Introduction page) removes `ArshuCaptures/la-verify/`, and **Reset Cache**
(under Reset my progress in a lesson) removes the downloaded model and llama.cpp builds from `lab/`; the next run downloads them again, about
5 GB. Results, ticks and the repository's `Verification/` stay.

## Rules

- **Only stop what the workshop started.** The model server (`llama-server` on port 8080) is started and stopped from the page (step 7 and step 8, or the red bar at the top). Do not kill other processes, and do not delete anything outside `lab/`.
- **No secrets in files.** Local state lives in `.local/` (ignored by git). The build fails on an IP address or password-like value in files or pages.
- **Lesson text is the author's.** Do not rewrite lessons for the learner. If a lesson is wrong or unclear, say so and propose a change; edit `content/` or `enhance/` only when asked, then run `npm run build` and `npm run verify`.
- **Stuck on a step?** Read the step's output in the page, then `README.md`. Say plainly what failed and what you tried; do not retry a deterministic error.
