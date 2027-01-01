---
name: arshu-local-ai
description: Start the Local AI Learning workshop (Module 0, local inference). Starts its local helper, opens the lesson pages in the shared browser, and guides the learner through running, benchmarking and serving a language model with llama.cpp on their own NVIDIA (CUDA) or Intel (Vulkan) GPU, on a Linux NVIDIA machine over SSH or a rented RunPod pod, or on a Mac with an Apple chip (Metal; this Mac or one over SSH), with a Compare part when the PC has both NVIDIA and Intel.
---

# Local AI Learning

A hands-on, self-paced workshop with one module: **local inference on the learner's own PC**. The lesson pages are served from the learner's own PC by a small local helper (`tools/helper.mjs`); the page asks before it runs anything, and everything a lesson creates stays inside this folder's `lab/` directory. You are the guide next to the learner: you start the pages, answer questions and help when a step fails. **The learner presses Run, never you.**

The workspace is the folder the launcher was started from. Run every command from there. The helper is in one of two places: in a clone of the workshop's repository it is `tools/helper.mjs` of the workspace; when the launcher downloaded this skill (`--skill arshu-local-ai`), it is `tools/helper.mjs` beside this SKILL.md, in the skill's folder (for example `.claude/skills/arshu-local-ai/`), with the lesson pages already built in `site/` beside it. Below, `<helper>` is that path.

## 0. Ready

1. **Dependencies.** Node.js 20 or newer is needed (`node --version`); if it is older, tell the learner and stop. In a clone only: if `node_modules/marked` is missing, run `npm install --omit=dev` and say so, and if `site/module-0.html` is missing, run `npm run build`. A downloaded skill needs neither.
2. **Start the helper in the background** (Bash tool with `run_in_background: true`; a foreground call hangs the session): `node <helper>`. It prints one ready line, `workshop-helper ready: http://127.0.0.1:<port>/start.html`. Read that line once for the port; do not poll its output. If a helper is already running (the port answers), reuse it.
3. **Open the pages.** Load the browser skill (`browserSkill` of `.agent-session/session.json`, else `arshu-browser`), run `node <browser skill folder>/browser.mjs status` (wait up to 30 seconds for the browser), start the cost bar (`costbar start`), then `open http://127.0.0.1:<port>/index.html --name arshu-local-ai` (the workshop keeps one tab of its own; never `goto`, which would take over the tab another skill is using).
4. **Tell the learner what comes next**, in two or three lines: read the Introduction, press **Check my PC** (it only looks), then start **Module 0**.

## The workshop in one paragraph

Module 0 runs a language model on the learner's own GPU with llama.cpp. It has four tabs: **Common** (make the module folder, download the model once), **NVIDIA** (CUDA build) and **Intel** (Vulkan build), each with the same eight steps (meet your GPU, choose and get the right llama.cpp build, check it sees the GPU, point at the model, run it once, measure pp/tg speed, serve it with `llama-server` on port 8080, stop the server), and **Compare**, which sets the two benchmarks side by side when the PC has both GPUs. Only one supported GPU is needed.

The **NVIDIA (Local, SSH or RunPod)** tab has a box to choose where it runs. **Local** on Windows uses the PowerShell steps 1 to 8. **SSH** (a saved Linux computer with an NVIDIA GPU, Ubuntu 24.04 or newer; a Windows computer works through its WSL) and **RunPod** use the Linux steps L1 to L8, which keep everything in `~/local-ai-learning` there and need neither Common nor the PC check. RunPod needs a key (the `RUNPOD_API_KEY` variable or one the learner adds on **Get set up**) and **costs money while a pod exists**. **Never press Start a pod, never enter or read a key, and remind the learner to press Remove the pod when they finish.**

**Mac (Local or SSH)** is one more tab with the same eight steps, for a Mac with an Apple chip. For a Mac over SSH the learner first saves that computer on **Get set up** (a generic list of computers over SSH, for any tab that runs elsewhere) (an SSH config alias, a key file, or a password that is used once to add a key and not kept); **Check my PC** then shows a row for each saved computer, and at the top of the tab they choose **Local** (only when the helper runs on a Mac) or **SSH** and the computer. Everything on that Mac stays in `~/local-ai-learning`. The Mac tab needs neither Common nor the PC check. **Never type the learner's connection details or password, and never press Save or Trust for them**, and never put a host name in a lesson file.

## Choosing the model

On **Get set up**, the learner picks the model every tab uses: Qwen2.5 3B, **7B (default, which the lesson text names)** or 14B, or their own, added by the Hugging Face address of one `.gguf` file (open models only, no split files). The steps, the disk and GPU memory checks and the RunPod list follow the choice; the Compare table names the model of each result.

## Choosing the pod and the AMD tab

On **Get set up**, **Which RunPod pod?** says what **Start a pod** rents: the cheapest single GPU that holds the model (default), or a pod the learner saved (GPU, how many, time limit, most to pay an hour). One that is not free or too dear is refused, never swapped. The NVIDIA tab offers only Local, SSH or RunPod. Looking up prices is free; **renting is the learner's press.**

**AMD (Local or SSH)** is a tab with the same eight steps (A1 to A8), using llama.cpp's Vulkan build on a Linux computer with an AMD GPU.

The **Analysis** page shows what the lessons used: RunPod pods with their estimated cost, steps by tab and place, and SSH connections (kept in `.local/usage.jsonl`).

The helper prints a `RunPod pod running:` line for every pod on the account, whoever started it. Tell the learner about each one; remove none yourself unless they ask.

## Record the walkthrough and the verification

The **Walkthrough** page has two recording buttons, each pressed twice. **Record Walkthrough** records the introduction and Check my PC
(about a minute) in `ArshuCaptures/la-walkthrough/`: the website's picture comes from it. **Record Verification** has a link to the results. It plays every lesson step on the learner's GPU
(`tools/record.mjs`, parts in `verification.json`), checks each one and records it in `ArshuCaptures/la-verify/`. It takes about 15 minutes,
needs `ffmpeg` for the recordings, and uses no assistant tokens: do nothing while it runs, and do not use the lesson pages meanwhile.

Two buttons free disk space, each pressed twice: **Clear Recordings** (Walkthrough page) removes `ArshuCaptures/la-verify/` and `la-walkthrough/`, and **Reset Cache**
(under Reset my progress in a lesson) removes the downloaded model and llama.cpp builds from `lab/`; the next run downloads them again, about
5 GB. Results, ticks and the repository's `Verification/` stay.

## Rules

- **Only stop what the workshop started.** The model server (`llama-server` on port 8080) is started and stopped from the page (step 7 and step 8, or the red bar at the top). Do not kill other processes, and do not delete anything outside `lab/`.
- **No secrets in files.** Local state lives in `.local/` (ignored by git). The build fails on an IP address or password-like value in files or pages.
- **Lesson text is the author's.** Do not rewrite lessons for the learner. If a lesson is wrong or unclear, say so and propose a change; edit `content/` or `enhance/` only when asked, then run `npm run build` and `npm run verify`.
- **Stuck on a step?** Read the step's output in the page, then `README.md`. Say plainly what failed and what you tried; do not retry a deterministic error.
