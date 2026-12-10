# Local AI Learning

A hands-on learning path for running, benchmarking and serving a language model on **your own GPU** (NVIDIA with CUDA, or Intel with
Vulkan), built as a skill for the [Arshu Launcher](https://launcher.arshucs.com). Each step asks you to predict, shows the command,
explains why it exists, runs it for you on your own machine (inside one workspace folder, never the Desktop) and checks what you learned.

> **Status: published.** Website: <https://localai.arshucs.com>. Extracted on 2026-12-10 from `edge-ai-learning` (Module 0 only:
> local inference, with NVIDIA, Intel and Compare tabs). The server modules (1 to 5: SSH, vLLM, RunPod, WSL) stay in `edge-ai-learning`.

## See it run

Recorded on 2026-12-10 on a laptop with both GPUs (NVIDIA GeForce RTX 4070 Laptop and Intel UHD Graphics), with the skill running, so each
step's **Run on this PC** button runs it and shows the output.

### Introduction and Check my PC

The PC check finds both GPUs and says which tabs can run.

![Introduction and Check my PC](media/01-introduction-check-my-pc.gif)

### Common

Make the module folder and get the model (already downloaded, so it only checks).

![Common](media/02-common.gif)

### NVIDIA 1 to 4

Meet the GPU, get the CUDA build of llama.cpp, check it sees the GPU, point at the model.

![NVIDIA steps 1 to 4](media/03-nvidia-1-4.gif)

### NVIDIA 5 to 8

Run it once, measure pp/tg speed, serve it with `llama-server` and call it, stop the server.

![NVIDIA steps 5 to 8](media/04-nvidia-5-8.gif)

### Intel I1 to I4

The same four steps with the Vulkan build on the Intel GPU.

![Intel steps I1 to I4](media/05-intel-1-4.gif)

### Intel I5 to I8

Run, measure, serve and stop on the Intel GPU.

![Intel steps I5 to I8](media/06-intel-5-8.gif)

### Compare

Measure the NVIDIA GPU the same way and set the results side by side.

![Compare](media/07-compare.gif)

## What is in this repository

| Path | What |
|---|---|
| `content/00-local-inference.md` | the lesson text (original, written for this project) |
| `enhance/module-0.json` | predictions, explanations, warnings, questions, and which steps can run |
| `build/` | the builder (`build.mjs`), page script and styles, and the data files `lessons.json`, `about.json`, `event.json` |
| `tools/` | the local helper (`helper.mjs`), the PC check (`doctor.mjs`), the PowerShell session engine and its test |
| `skills/local-ai-learning/SKILL.md` | the skill the launcher starts |
| `runLocalAIWorkshop.bat` | the startup script: checks Node and .NET, gets the launcher source file once, starts it on the skill |
| `site/` | the generated pages |
| `index.html`, `CNAME`, `.nojekyll` | the website's landing page (GitHub Pages, <https://localai.arshucs.com>) |
| `media/` | the GIFs recorded from a run of the workshop |

## Use

Double-click `runLocalAIWorkshop.bat`. It needs the .NET SDK 10+ (`winget install --id Microsoft.DotNet.SDK.10 -e`) and Node.js 20+
(`winget install --id OpenJS.NodeJS.LTS -e`). It downloads `runJointLauncher.cs` from the launcher's repository once, then runs:

```
dotnet run runJointLauncher.cs -- --harness claude --skill local-ai-learning
```

For development:

```
npm install
npm run build      # builds site/ and checks it
npm test           # the PowerShell session engine test
node tools/helper.mjs   # serve the pages yourself, then open the printed URL
```

## Reference and credit

The outline follows the **Intel SG AI Workshop 2026** by Chan, Malcolm Hao Xian:
<https://github.com/malcolmchanhaoxian/Intel-SG-Workshop-2026>. It stays an acknowledged, linked reference; all lesson text here is
original. See `NOTICE.md`.

## License

MIT, see `LICENSE`.
