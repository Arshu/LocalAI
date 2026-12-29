# Local AI Learning

<!-- disclaimer:start v=2 ai -->
> [!WARNING]
> **Fully vibe engineered and verified.** Written entirely with an AI coding assistant (Claude) and checked by [behaviour](https://launcher.arshucs.com/Verification/behaviour-report.html) and [structure](https://launcher.arshucs.com/Verification/structure-report.html) verification. No warranty ([0BSD](https://launcher.arshucs.com/license.html)): use at your own risk.
>
> **Verification index:** [Verification/README.md](Verification/README.md) lists 59 scenarios, all passed on 2026-12-27.
>
> **Working today, not perfect.** Verified means it passed our checks on the dates shown; a check may be missing or wrong. [Verification report](https://launcher.arshucs.com/Verification/verification-report.html).
<!-- disclaimer:end -->

Learn to run, measure and serve a language model on your own GPU: NVIDIA (CUDA) or Intel (Vulkan), or over SSH on AMD, Mac or NVIDIA Linux, or on RunPod.

Each step asks you to guess, shows the command and checks what you learned. Read it at <https://localai.arshucs.com>, or have your assistant teach it with the [Arshu Launcher](https://launcher.arshucs.com), which runs each step on your PC.

This is the **Active Learning** example for Arshu Launcher. There is also **Active Browsing**
([arshu-hackernews](https://github.com/Arshu/arshu-hackernews)), and **Active Testing**
([arshu-launcher-verify](https://github.com/Arshu/arshu-launcher-verify), on request).

## See it run

Measured on my laptop (NVIDIA and Intel GPUs) on 16 December 2026. Every step is recorded below.

<sub>Intel Core i9-14900HX, 32 GB RAM, Windows 11. NVIDIA GeForce RTX 4070 Laptop GPU (8 GB, driver 610.62) and Intel UHD Graphics (driver 32.0.101.7092). Model: Qwen2.5-7B-Instruct Q4_K_M, 4.7 GB. llama.cpp build b12858.</sub>

### What I measured

Tokens per second from llama-bench, averaged over two runs; higher is better. Prompt is how fast it reads what you send, writing is how fast it answers, and vs Intel compares the writing speed.

| GPU | Back end | Prompt (pp512) | Writing (tg128) | vs Intel |
|---|---|--:|--:|--:|
| NVIDIA RTX 4070 | CUDA | 3418 | 52.4 | 12.5x |
| NVIDIA RTX 4070 | Vulkan | 3039 | 52.1 | 12.4x |
| Intel UHD (built in) | Vulkan | 45 | 4.2 | 1x |

The GPU matters far more than the back end.

Your numbers will be different. The Compare tab builds this table from your own runs.

### On other machines, over SSH

The same speed test and model (Qwen2.5-7B-Instruct Q4_K_M), run from the lesson pages on 27 December 2026.

| GPU | Back end | Prompt (pp512) | Writing (tg128) |
|---|---|--:|--:|
| NVIDIA RTX 3060 | CUDA | 2004 | 66.1 |
| Apple M4 | Metal | 246 | 21.6 |
| AMD Radeon (built into a Ryzen 9 9955HX) | Vulkan | 42 | 5.0 |

### The steps

Each step below links its recording, made by the skill itself (see the [verification index](Verification/README.md)).

<details><summary><strong>Start</strong> (1 recording)</summary>

#### Introduction and Check my PC

The PC check spots both GPUs and tells you which tabs you can do.

![A recording of the workshop: the Introduction page, then Check my PC reporting that the PC is ready for Module 0](assets/localai-start.gif)

The Introduction, then Check my PC reporting which parts of Module 0 this PC can run.


</details>

<details><summary><strong>Common steps, done once for both GPUs</strong></summary>

#### S1. Make the module folder

[Recording](Verification/win64/media/01.gif) ([mp4](Verification/win64/media/01.mp4))

Makes the lab folder. Running it a second time does no harm.


#### S2. Get the model

[Recording](Verification/win64/media/02.gif) ([mp4](Verification/win64/media/02.mp4))

The 4.7 GB model was already on my disk, so this only checks it.


</details>

<details><summary><strong>NVIDIA, with CUDA</strong></summary>

#### 1. Meet your GPU

[Recording](Verification/win64/media/03.gif) ([mp4](Verification/win64/media/03.mp4))

nvidia-smi shows the card, the driver, and how much memory is in use before we start.


#### 2. Choose and get the right llama.cpp build

[Recording](Verification/win64/media/04.gif) ([mp4](Verification/win64/media/04.mp4))

Picks the CUDA build that suits the driver.


#### 3. Check that llama.cpp sees your GPU

[Recording](Verification/win64/media/05.gif) ([mp4](Verification/win64/media/05.mp4))

llama.cpp finds the card as CUDA0.


#### 4. Get a model

[Recording](Verification/win64/media/06.gif) ([mp4](Verification/win64/media/06.mp4))

Points at the model file from S2.


#### 5. Run it once

[Recording](Verification/win64/media/07.gif) ([mp4](Verification/win64/media/07.mp4))

The first answer from the model. Watch the GPU memory jump.


#### 6. Measure its speed

[Recording](Verification/win64/media/08.gif) ([mp4](Verification/win64/media/08.mp4))

The speed test: how fast it reads a prompt and how fast it writes.


#### 7. Serve it to other programs

[Recording](Verification/win64/media/09.gif) ([mp4](Verification/win64/media/09.mp4))

llama-server on port 8080, answering a chat request.


#### 8. Stop the server

[Recording](Verification/win64/media/10.gif) ([mp4](Verification/win64/media/10.mp4))

Stop it, and the GPU memory frees up again.


#### What you learned

[Recording](Verification/win64/media/11.gif) ([mp4](Verification/win64/media/11.mp4))

The recap, filled in from the runs above.


</details>

<details><summary><strong>Intel, with Vulkan</strong></summary>

#### I1. Meet your Intel GPU

[Recording](Verification/win64/media/12.gif) ([mp4](Verification/win64/media/12.mp4))

Windows lists both graphics chips in the laptop.


#### I2. Choose and get the right llama.cpp build

[Recording](Verification/win64/media/13.gif) ([mp4](Verification/win64/media/13.mp4))

The Vulkan build. Nothing extra to install for Intel.


#### I3. Check that llama.cpp sees your Intel GPU

[Recording](Verification/win64/media/14.gif) ([mp4](Verification/win64/media/14.mp4))

llama.cpp sees Vulkan0 (Intel) and Vulkan1 (NVIDIA).


#### I4. Get a model

[Recording](Verification/win64/media/15.gif) ([mp4](Verification/win64/media/15.mp4))

The same model file, so only the GPU changes.


#### I5. Run it once

[Recording](Verification/win64/media/16.gif) ([mp4](Verification/win64/media/16.mp4))

The same question on the Intel GPU, then on the processor alone. Clearly slower.


#### I6. Measure its speed

[Recording](Verification/win64/media/17.gif) ([mp4](Verification/win64/media/17.mp4))

The same speed test on Intel.


#### I7. Serve it to other programs

[Recording](Verification/win64/media/18.gif) ([mp4](Verification/win64/media/18.mp4))

A second server, this time on port 8081.


#### I8. Stop the server

[Recording](Verification/win64/media/19.gif) ([mp4](Verification/win64/media/19.mp4))

Making sure nothing is left running.


#### What you learned

[Recording](Verification/win64/media/20.gif) ([mp4](Verification/win64/media/20.mp4))

The Intel recap.


</details>

<details><summary><strong>Compare</strong></summary>

#### C1. Measure the NVIDIA GPU the same way

[Recording](Verification/win64/media/21.gif) ([mp4](Verification/win64/media/21.mp4))

The NVIDIA card again, this time with Vulkan, so the comparison is fair.


#### C2. Put the three results side by side

[Recording](Verification/win64/media/22.gif) ([mp4](Verification/win64/media/22.mp4))

All three results in one table: the numbers above.


#### What you compared

[Recording](Verification/win64/media/23.gif) ([mp4](Verification/win64/media/23.mp4))

Wrapping up the comparison.


</details>

<details><summary><strong>Mac with an Apple chip, over SSH</strong></summary>

- The Mac's chip and memory. [Recording](Verification/win64/media/32.gif) ([mp4](Verification/win64/media/32.mp4))
- The Metal build of llama.cpp. [Recording](Verification/win64/media/33.gif) ([mp4](Verification/win64/media/33.mp4))
- llama.cpp lists the Mac GPU as MTL0. [Recording](Verification/win64/media/34.gif) ([mp4](Verification/win64/media/34.mp4))
- The model is on the Mac (downloaded once). [Recording](Verification/win64/media/35.gif) ([mp4](Verification/win64/media/35.mp4))
- The model answers, with the GPU load shown, and on the processor alone. [Recording](Verification/win64/media/36.gif) ([mp4](Verification/win64/media/36.mp4))
- The speed is measured: pp512 and tg128. [Recording](Verification/win64/media/37.gif) ([mp4](Verification/win64/media/37.mp4))
- The server on the Mac starts and answers. [Recording](Verification/win64/media/38.gif) ([mp4](Verification/win64/media/38.mp4))
- The server stops and none is left. [Recording](Verification/win64/media/39.gif) ([mp4](Verification/win64/media/39.mp4))
- The evidence list of the Mac part is filled in from this run. [Recording](Verification/win64/media/40.gif) ([mp4](Verification/win64/media/40.mp4))

</details>

<details><summary><strong>NVIDIA on Linux, over SSH</strong></summary>

- The GPU and driver on Linux. [Recording](Verification/win64/media/41.gif) ([mp4](Verification/win64/media/41.mp4))
- The Linux CUDA build of llama.cpp. [Recording](Verification/win64/media/42.gif) ([mp4](Verification/win64/media/42.mp4))
- llama.cpp lists the GPU as CUDA0. [Recording](Verification/win64/media/43.gif) ([mp4](Verification/win64/media/43.mp4))
- The model is on that machine (downloaded once). [Recording](Verification/win64/media/44.gif) ([mp4](Verification/win64/media/44.mp4))
- The model answers, with the GPU load shown, and on the processor alone. [Recording](Verification/win64/media/45.gif) ([mp4](Verification/win64/media/45.mp4))
- The speed is measured: pp512 and tg128. [Recording](Verification/win64/media/46.gif) ([mp4](Verification/win64/media/46.mp4))
- The server on that machine starts and answers. [Recording](Verification/win64/media/47.gif) ([mp4](Verification/win64/media/47.mp4))
- The server stops and none is left. [Recording](Verification/win64/media/48.gif) ([mp4](Verification/win64/media/48.mp4))
- The evidence list of the Linux steps is filled in from this run. [Recording](Verification/win64/media/49.gif) ([mp4](Verification/win64/media/49.mp4))

</details>

<details><summary><strong>AMD on Linux, over SSH</strong></summary>

- The AMD GPU's name and memory. [Recording](Verification/win64/media/50.gif) ([mp4](Verification/win64/media/50.mp4))
- The Linux Vulkan build of llama.cpp. [Recording](Verification/win64/media/51.gif) ([mp4](Verification/win64/media/51.mp4))
- llama.cpp lists the AMD GPU. [Recording](Verification/win64/media/52.gif) ([mp4](Verification/win64/media/52.mp4))
- The model is on that computer (downloaded once). [Recording](Verification/win64/media/53.gif) ([mp4](Verification/win64/media/53.mp4))
- The model answers, with the GPU load shown, and on the processor alone. [Recording](Verification/win64/media/54.gif) ([mp4](Verification/win64/media/54.mp4))
- The speed is measured: pp512 and tg128. [Recording](Verification/win64/media/55.gif) ([mp4](Verification/win64/media/55.mp4))
- The server on that computer starts and answers. [Recording](Verification/win64/media/56.gif) ([mp4](Verification/win64/media/56.mp4))
- The server stops and none is left. [Recording](Verification/win64/media/57.gif) ([mp4](Verification/win64/media/57.mp4))
- The evidence list of the AMD steps is filled in from this run. [Recording](Verification/win64/media/58.gif) ([mp4](Verification/win64/media/58.mp4))

</details>

## What is in this repository

| Path | What |
|---|---|
| `content/00-local-inference.md` | the lesson text (original, written for this project) |
| `enhance/module-0.json` | predictions, explanations, warnings, questions, and which steps can run |
| `build/` | the builder (`build.mjs`), page script and styles, and the data files `lessons.json`, `about.json`, `event.json` |
| `tools/` | the local helper (`helper.mjs`), the PC check (`doctor.mjs`), the PowerShell session engine and its test |
| `skills/arshu-local-ai/SKILL.md` | the skill the launcher starts |
| `site/` | the generated pages |
| `index.html`, `CNAME`, `.nojekyll` | the website's landing page (GitHub Pages, <https://localai.arshucs.com>) |

## Use

Needs Windows 11 with an NVIDIA or Intel GPU (or a machine below) and Claude Code, Codex or pi signed in (pass `--harness codex` or `pi`).

**Walkthrough** plays and records the tabs you tick. **Compare** lists speed results from every machine.

**Analysis** shows each RunPod pod's time and estimated cost, your steps and SSH connections, kept on your PC.

**NVIDIA elsewhere:** choose **SSH** (Ubuntu 24.04+ or WSL, saved on Get set up) or **RunPod** (needs `RUNPOD_API_KEY`; costs money while a pod exists). A pod starts after you confirm its price and is removed by Remove the pod or at your time limit, if this PC stays on. Check the RunPod console if it slept.

**Model:** Qwen2.5-7B-Instruct by default; on **Get set up** pick 3B, 14B or your own `.gguf` from Hugging Face.

**AMD:** the same eight steps with Vulkan on Linux. A GPU built into the processor may be no faster than the processor.

**Mac:** the same eight steps with Metal, on the Mac (**Local**) or from your PC (**SSH**, saved on Get set up). Files stay in `~/local-ai-learning` (about 6 GB). Not part of Compare.

**From any folder**, in PowerShell:

```
mkdir $HOME\LocalAI -Force; cd $HOME\LocalAI
iwr https://raw.githubusercontent.com/Arshu/ArshuLauncher/main/csharp/Tools/ArshuLauncher/runArshuLauncher.cs -OutFile runArshuLauncher.cs
dotnet run runArshuLauncher.cs -- --harness claude --skill arshu-local-ai --newterminal
```

Already have the launcher? Pick **arshu-local-ai** on its first page. See
[Get set up](https://localai.arshucs.com/site/setup.html).

For development:

```
npm install
npm run build      # builds site/ and checks it
npm test           # the PowerShell session engine test
node tools/helper.mjs   # serve the pages yourself, then open the printed URL
```

## The website is the skill, simulated

The pages in `site/` are the ones the skill serves. Online, `build/offline.js` stands in: Run replays a recorded run (`build/replay.json`), and key and password fields are locked. After a new run: `npm run capture` (replaces personal details), then `npm run build`.

## Reference and credit

The outline follows the **Intel SG AI Workshop 2026** by Chan, Malcolm Hao Xian:
<https://github.com/malcolmchanhaoxian/Intel-SG-Workshop-2026>. It stays an acknowledged, linked reference; all lesson text here is
original.

NVIDIA and CUDA are trademarks of NVIDIA Corporation, and Intel is a trademark of Intel Corporation. This is an independent personal learning project, not
affiliated with or endorsed by either, or by AMD, Apple or RunPod.

<!-- contributing:start v=1 ai -->
## Contributing

Free and open source under the [0BSD License](LICENSE).

**Code contributions are not accepted.** To suggest a change, fork the repository and open an issue with a link to your fork; report problems and ideas there too. A fork may be used as a reference (you are credited in the release notes) but is not merged. Unreviewed LLM-written contributions are not welcome. Issues are handled when time is available.
<!-- contributing:end -->

## License

[0BSD](LICENSE) © 2026 Sridharan Srinivasan
