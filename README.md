# Local AI Learning — Active Learning with Arshu Launcher

A hands-on learning path for running, benchmarking and serving a language model on **your own GPU** (NVIDIA with CUDA, or Intel with
Vulkan), built as a skill for the [Arshu Launcher](https://launcher.arshucs.com). Each step asks you to predict, shows the command,
explains why it exists, runs it for you on your own machine (inside one workspace folder, never the Desktop) and checks what you learned.

This is the **Active Learning** example of [Arshu Launcher](https://github.com/Arshu/ArshuLauncher), which puts your AI assistant's
terminal and a shared browser side by side: the assistant teaches the lesson in the browser beside it and checks each step on your PC.
The other examples are **Active Browsing** ([joint-hackernews](https://github.com/Arshu/joint-hackernews)) and **Active Testing**
(coming soon).

> **Status: published.** Website: <https://localai.arshucs.com>. Extracted on 2026-12-10 from `edge-ai-learning` (Module 0 only:
> local inference, with NVIDIA, Intel and Compare tabs). The server modules (1 to 5: SSH, vLLM, RunPod, WSL) stay in `edge-ai-learning`.

## See it run

Recorded on 2026-12-16 with the skill running on a laptop with both GPUs: Intel Core i9-14900HX, 32 GB, NVIDIA GeForce RTX 4070 Laptop GPU (8 GB, driver 610.62) and Intel UHD Graphics (driver 32.0.101.7092), Windows 11. Model Qwen2.5-7B-Instruct Q4_K_M (4.7 GB), llama.cpp b12858. Every clip is one step of the lesson: predict, run on this PC, check, done.

### Your results: NVIDIA against Intel

Measured by step C2 with `llama-bench`: tokens per second, the average of two runs; higher is better.

| GPU | Back end | Read a prompt (pp512) | Write tokens (tg128) | Writes vs Intel |
|---|---|--:|--:|--:|
| NVIDIA GeForce RTX 4070 Laptop | CUDA | 3418.1 | 52.4 | 12.5x |
| NVIDIA GeForce RTX 4070 Laptop | Vulkan | 3039.1 | 52.1 | 12.4x |
| Intel UHD Graphics (integrated) | Vulkan | 45.0 | 4.2 | 1.0x |

The NVIDIA GPU reads a prompt about 76 times and writes about 12 times faster than the Intel integrated GPU. On the same NVIDIA GPU, CUDA and Vulkan write at the same speed; CUDA reads prompts about 12% faster. The GPU matters far more than the back end.

### The tutorial, step by step

Open a group to see its clips.

<details><summary><strong>Start</strong>: Open the lessons and check the PC. (1 clip)</summary>

#### Introduction and Check my PC

The PC check finds both GPUs and says which tabs can run here.

![Introduction and Check my PC](media/tutorial/00-introduction-check-my-pc.gif)

</details>

<details><summary><strong>Common</strong>: Done once; both GPU tabs start from here. (2 clips)</summary>

#### S1. Make the module folder

Predict, then run: the lab folder is made, and running it again is safe.

![S1. Make the module folder](media/tutorial/01-s1-make-the-module-folder.gif)

#### S2. Get the model

The 4.7 GB Qwen2.5-7B model file is checked (already downloaded, so nothing is fetched).

![S2. Get the model](media/tutorial/02-s2-get-the-model.gif)

</details>

<details><summary><strong>NVIDIA (CUDA)</strong>: Eight steps on the NVIDIA GeForce RTX 4070 Laptop GPU. (9 clips)</summary>

#### 1. Meet your GPU

nvidia-smi shows the GPU, its driver, the CUDA version it supports and the memory in use.

![1. Meet your GPU](media/tutorial/03-1-meet-your-gpu.gif)

#### 2. Choose and get the right llama.cpp build

The CUDA build that matches the driver is picked and checked.

![2. Choose and get the right llama.cpp build](media/tutorial/04-2-choose-and-get-the-right-llamacpp-build.gif)

#### 3. Check that llama.cpp sees your GPU

llama.cpp lists CUDA0: the NVIDIA GPU.

![3. Check that llama.cpp sees your GPU](media/tutorial/05-3-check-that-llamacpp-sees-your-gpu.gif)

#### 4. Get a model

The same model file from S2, found and sized.

![4. Get a model](media/tutorial/06-4-get-a-model.gif)

#### 5. Run it once

The model answers a question while GPU load and memory rise.

![5. Run it once](media/tutorial/07-5-run-it-once.gif)

#### 6. Measure its speed

llama-bench measures reading a prompt (pp512) and writing tokens (tg128).

![6. Measure its speed](media/tutorial/08-6-measure-its-speed.gif)

#### 7. Serve it to other programs

llama-server answers health and chat requests on 127.0.0.1:8080.

![7. Serve it to other programs](media/tutorial/09-7-serve-it-to-other-programs.gif)

#### 8. Stop the server

The server stops and the GPU memory comes back down.

![8. Stop the server](media/tutorial/10-8-stop-the-server.gif)

#### What you learned

The summary, filled in with evidence from your own runs.

![What you learned](media/tutorial/11-nvidia-what-you-learned.gif)

</details>

<details><summary><strong>Intel (Vulkan)</strong>: The same eight steps on the Intel integrated GPU. (9 clips)</summary>

#### I1. Meet your Intel GPU

Both graphics adapters of the laptop are listed.

![I1. Meet your Intel GPU](media/tutorial/12-i1-meet-your-intel-gpu.gif)

#### I2. Choose and get the right llama.cpp build

The Vulkan build, which needs nothing extra installed on Intel.

![I2. Choose and get the right llama.cpp build](media/tutorial/13-i2-choose-and-get-the-right-llamacpp-build.gif)

#### I3. Check that llama.cpp sees your Intel GPU

llama.cpp lists Vulkan0 (Intel) and Vulkan1 (NVIDIA).

![I3. Check that llama.cpp sees your Intel GPU](media/tutorial/14-i3-check-that-llamacpp-sees-your-intel-gpu.gif)

#### I4. Get a model

The same model file, so the only difference is the GPU.

![I4. Get a model](media/tutorial/15-i4-get-a-model.gif)

#### I5. Run it once

The model answers on the Intel GPU, then on the processor alone.

![I5. Run it once](media/tutorial/16-i5-run-it-once.gif)

#### I6. Measure its speed

The Intel pp512 and tg128 numbers.

![I6. Measure its speed](media/tutorial/17-i6-measure-its-speed.gif)

#### I7. Serve it to other programs

A second server on port 8081 answers health and chat requests.

![I7. Serve it to other programs](media/tutorial/18-i7-serve-it-to-other-programs.gif)

#### I8. Stop the server

No llama-server is left running.

![I8. Stop the server](media/tutorial/19-i8-stop-the-server.gif)

#### What you learned

The summary, with evidence from the Intel runs.

![What you learned](media/tutorial/20-intel-what-you-learned.gif)

</details>

<details><summary><strong>Compare</strong>: NVIDIA against Intel, on the same model file. (3 clips)</summary>

#### C1. Measure the NVIDIA GPU the same way

The NVIDIA GPU is measured with the Vulkan build too, so the back end and the GPU can be told apart.

![C1. Measure the NVIDIA GPU the same way](media/tutorial/21-c1-measure-the-nvidia-gpu-the-same-way.gif)

#### C2. Put the three results side by side

The comparison table above, made from the three result files.

![C2. Put the three results side by side](media/tutorial/22-c2-put-the-three-results-side-by-side.gif)

#### What you compared

The summary of the comparison.

![What you compared](media/tutorial/23-compare-what-you-compared.gif)

</details>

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
| `media/tutorial/` | one GIF per step, recorded from a run of the workshop on 2026-12-16 |

## Use

Needs Windows 11 with an NVIDIA or Intel GPU, and Claude Code installed and signed in.

**From any folder**, in PowerShell (the launcher downloads the skill from this repository):

```
mkdir $HOME\LocalAI -Force; cd $HOME\LocalAI
iwr https://raw.githubusercontent.com/Arshu/ArshuLauncher/main/csharp/Tools/ArshuLauncher/runJointLauncher.cs -OutFile runJointLauncher.cs
dotnet run runJointLauncher.cs -- --harness claude --skill local-ai-learning
```

Already have the launcher? Pick **local-ai-learning** on its first page. No .NET? Use the single-file program; see
[Get set up](https://localai.arshucs.com/site/setup.html).

**From a clone of this repository:** double-click `runLocalAIWorkshop.bat`. It needs the .NET SDK 10+ (`winget install --id Microsoft.DotNet.SDK.10 -e`) and Node.js 20+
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
