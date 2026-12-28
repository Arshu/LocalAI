# Local AI Learning

<!-- disclaimer:start v=2 ai -->
> [!WARNING]
> **Fully vibe engineered and verified.** This software was written entirely with an AI coding assistant, Claude, and verified in two ways. [Behaviour Verification](https://launcher.arshucs.com/Verification/behaviour-report.html) is the screen recordings made with the [C# Launcher](https://launcher.arshucs.com), listed in the Verification Index, and the tests that apply. [Structure Verification](https://launcher.arshucs.com/Verification/structure-report.html) is the shape, proof and function shape checks against a backing Lean4 implementation. It comes with no warranty (see the [0BSD License](https://launcher.arshucs.com/license.html)): use it at your own risk.
>
> **Verification index:** [Verification/README.md](Verification/README.md) lists 59 scenarios, all passed on 2026-12-27, run and recorded by the skill itself: the run 32 min 51 s, the clips 23 min 8 s (GIF 87.5 MB, MP4 45.7 MB).
>
> **Working today, not perfect.** Verified here means it passed the checks we wrote, on the dates shown. A requirement or a check may be missing or wrong, so the honest claim is that it works as far as we know today; it will improve as issues are found. Read the [verification report](https://launcher.arshucs.com/Verification/verification-report.html).
>
> **Contributing:** code contributions are not accepted; see [Contributing](#contributing).
<!-- disclaimer:end -->

Learn to run a language model on your own GPU, measure how fast it is, and serve it to other programs. It works with an NVIDIA card
(CUDA) or Intel graphics (Vulkan), and if you have both, you get to compare them. The same steps also run over SSH on an AMD GPU
(Vulkan, Linux) and a Mac with an Apple chip (Metal), and the NVIDIA ones on a Linux computer over SSH or a rented RunPod pod.

Each step asks you to guess what will happen, shows the command, explains why it is there, and then checks what you learned. You can
read it online at <https://localai.arshucs.com>, or let your AI assistant teach it with the [Arshu Launcher](https://launcher.arshucs.com):
the lesson opens in a browser beside the assistant, and each step runs on your own PC, inside one workspace folder.

This is the **Active Learning** example for Arshu Launcher. There is also **Active Browsing**
([arshu-hackernews](https://github.com/Arshu/arshu-hackernews)), and **Active Testing** is coming soon.

This is Module 0: running a model locally, on the GPU you already have.

## See it run

The measurements below are from my own laptop on 16 December 2026, with the skill running, so the Run on this PC button really runs each step. The laptop has both kinds of GPU, so there are all three tabs. Every step is also recorded and listed further down; the first, Start, is shown below.

<sub>Intel Core i9-14900HX, 32 GB RAM, Windows 11. NVIDIA GeForce RTX 4070 Laptop GPU (8 GB, driver 610.62) and Intel UHD Graphics (driver 32.0.101.7092). Model: Qwen2.5-7B-Instruct Q4_K_M, 4.7 GB. llama.cpp build b12858.</sub>

### What I measured

Tokens per second from llama-bench, averaged over two runs; higher is better. Prompt is how fast it reads what you send, writing is how fast it answers, and vs Intel compares the writing speed.

| GPU | Back end | Prompt (pp512) | Writing (tg128) | vs Intel |
|---|---|--:|--:|--:|
| NVIDIA RTX 4070 | CUDA | 3418 | 52.4 | 12.5x |
| NVIDIA RTX 4070 | Vulkan | 3039 | 52.1 | 12.4x |
| Intel UHD (built in) | Vulkan | 45 | 4.2 | 1x |

The NVIDIA card reads a prompt about 76 times faster than the built-in Intel graphics, and writes about 12 times faster. On the NVIDIA card, CUDA and Vulkan write at the same speed; CUDA is about 12% quicker at reading. So the GPU you have matters far more than which back end you pick.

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

The workshop in the shared browser: the Introduction, then Check my PC, which looks at this PC and reports which parts of Module 0 it can run. The skill records this itself. (12 s, 1.5 MB)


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
| `runArshuLauncherLocalAI.cs` (`.bat`, `.sh`, `.command`) | the start scripts: they download the launcher and the published skill into `~/LocalAI` and start it |
| `site/` | the generated pages |
| `index.html`, `CNAME`, `.nojekyll` | the website's landing page (GitHub Pages, <https://localai.arshucs.com>) |

## Use

Needs Windows 11 with an NVIDIA or Intel GPU (or one of the other machines below), and Claude Code installed and signed in.

**Walkthrough** (its own page, after Get set up) plays the tabs you tick and records them; the **Compare** tab lists every speed result from every machine.

**Analysis** (its own page) shows the time and estimated cost of every RunPod pod, the steps you ran by tab and place, and your connections
over SSH. It is kept on your PC only.

**NVIDIA on another machine:** the NVIDIA tab offers **Local**, **SSH** (a computer with an NVIDIA GPU saved on Get set up: Linux, Ubuntu 24.04 or newer, or Windows with such a WSL distribution) and **RunPod** (a rented GPU: it needs a RunPod API key, from `RUNPOD_API_KEY` or added on Get set up, and it costs money while a pod exists). SSH and RunPod use the Linux steps L1 to L8. A pod is started only after you confirm its price, is removed when you press Remove the pod, and otherwise at the time limit you chose, as long as this PC stays on. Check the RunPod console if the PC slept or shut down.

**Choosing the model:** the lesson uses Qwen2.5-7B-Instruct. On **Get set up** you can pick the 3B or 14B instead, or add your own by the Hugging Face address of a single `.gguf` file, which is useful on a bigger GPU over SSH or on RunPod.

**With an AMD GPU:** Module 0 has an **AMD (Local or SSH)** tab with the same eight steps, using Vulkan, on a Linux computer. A small GPU built into the processor runs them, but may be no faster than the processor.

**On a Mac with an Apple chip:** Module 0 has a **Mac (Local or SSH)** tab with the same eight steps, using Metal. Run the helper on the Mac itself (**Local**), or keep it on your PC and save the Mac on the Get set up page as a computer over SSH (an alias, a key file, or a password used once to add a key), then choose **SSH** and that computer in the tab. The same saved list is meant for later tabs that run on other servers (Linux or macOS). It keeps everything on that Mac in `~/local-ai-learning` and needs about 6 GB free. It is not part of Compare.

**From any folder**, in PowerShell (the launcher downloads the skill from this repository). `--newterminal` opens your assistant in a terminal of its
own, so the command also works from inside Claude Code:

```
mkdir $HOME\LocalAI -Force; cd $HOME\LocalAI
iwr https://raw.githubusercontent.com/Arshu/ArshuLauncher/main/csharp/Tools/ArshuLauncher/runArshuLauncher.cs -OutFile runArshuLauncher.cs
dotnet run runArshuLauncher.cs -- --harness claude --skill arshu-local-ai --newterminal
```

Already have the launcher? Pick **arshu-local-ai** on its first page. See
[Get set up](https://localai.arshucs.com/site/setup.html).

**With the start script:** double-click `runArshuLauncherLocalAI.bat` (macOS: `runArshuLauncherLocalAI.command`; a shell: `sh runArshuLauncherLocalAI.sh`). It needs the .NET SDK 10+ (`winget install --id Microsoft.DotNet.SDK.10 -e`) and Node.js 20+
(`winget install --id OpenJS.NodeJS.LTS -e`). It downloads `runArshuLauncher.cs` and the skill from GitHub into `~/LocalAI` (it uses the published skill, not the files in a clone), then runs there:

```
dotnet run runArshuLauncher.cs -- --harness claude --skill arshu-local-ai
```

From inside an assistant session it adds `--newterminal`.

For development:

```
npm install
npm run build      # builds site/ and checks it
npm test           # the PowerShell session engine test
node tools/helper.mjs   # serve the pages yourself, then open the printed URL
```

## The website is the skill, simulated

The published pages in `site/` are the ones the skill serves. With no helper behind them, `build/offline.js` stands in: Run replays the output a recorded
run printed (`build/replay.json`), a pod or server starts and stops in the browser tab only, and the fields that take a key or a password are locked.
After a new recorded run, `npm run capture` keeps what it printed (personal details replaced, and it stops if one is left), then `npm run build`.

## Reference and credit

The outline follows the **Intel SG AI Workshop 2026** by Chan, Malcolm Hao Xian:
<https://github.com/malcolmchanhaoxian/Intel-SG-Workshop-2026>. It stays an acknowledged, linked reference; all lesson text here is
original.

NVIDIA and CUDA are trademarks of NVIDIA Corporation, and Intel is a trademark of Intel Corporation. This is an independent personal learning project, not
affiliated with or endorsed by either, or by AMD, Apple or RunPod.

<!-- contributing:start v=1 ai -->
## Contributing

This is a free and open source project under the [0BSD License](LICENSE). You are free to use, share and change it, even in a paid service.

**Code contributions are not accepted.** Only the maintainer changes this repository.

If you want to change something:

1. **Fork** the repository and make the change in your fork.
2. Open an issue in this repository with a link to your fork, so others can find it. You can also use an issue to suggest a feature or report a problem.

Your fork may be used as a reference when the maintainer works on the issue (you will be credited in the release notes), but it will not be merged as it is. Contributions written by an LLM without your own review are not welcome.

Issues for bug fixes and fine-tuning are handled when time is available, so please be patient.
<!-- contributing:end -->

## License

0BSD, see `LICENSE`.
