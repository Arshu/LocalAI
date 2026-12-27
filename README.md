# Local AI Learning

<!-- disclaimer:start v=2 ai -->
> [!WARNING]
> **Fully vibe engineered and verified.** This software was written entirely with an AI coding assistant, Claude, and verified in two ways. [Behaviour Verification](https://launcher.arshucs.com/Verification/behaviour-report.html) is the screen recordings made with the [C# Launcher](https://launcher.arshucs.com), listed in the Verification Index, and the tests that apply. [Structure Verification](https://launcher.arshucs.com/Verification/structure-report.html) is the shape, proof and function shape checks against a backing Lean4 implementation. It comes with no warranty (see the [0BSD License](https://launcher.arshucs.com/license.html)): use it at your own risk.
>
> **Verification index:** [Verification/README.md](Verification/README.md) lists 32 scenarios, all passed on 2026-12-27, run and recorded by the skill itself: the run 13 min 29 s, the clips 11 min 47 s (GIF 52.9 MB, MP4 26.7 MB).
>
> **Working today, not perfect.** Verified here means it passed the checks we wrote, on the dates shown. A requirement or a check may be missing or wrong, so the honest claim is that it works as far as we know today; it will improve as issues are found. Read the [verification report](https://launcher.arshucs.com/Verification/verification-report.html).
>
> **Contributing:** code contributions are not accepted; see [Contributing](#contributing).
<!-- disclaimer:end -->

Learn to run a language model on your own GPU, measure how fast it is, and serve it to other programs. It works with an NVIDIA card
(CUDA) or Intel graphics (Vulkan), and if you have both, you get to compare them.

Each step asks you to guess what will happen, shows the command, explains why it is there, and then checks what you learned. You can
read it online at <https://localai.arshucs.com>, or let your AI assistant teach it with the [Arshu Launcher](https://launcher.arshucs.com):
the lesson opens in a browser beside the assistant, and each step runs on your own PC, inside one workspace folder.

This is the **Active Learning** example for Arshu Launcher. There is also **Active Browsing**
([arshu-hackernews](https://github.com/Arshu/arshu-hackernews)), and **Active Testing** is coming soon.

This is Module 0: running a model locally, on the GPU you already have.

## See it run

The measurements below are from my own laptop on 16 December 2026, with the skill running, so the Run on this PC button really runs each step. The laptop has both kinds of GPU, so there are all three tabs. The recordings of the steps are being re-made in Claude Desktop, one section at a time; the first, Start, is below.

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

### The steps

<details><summary><strong>Start</strong> (1 recording)</summary>

#### Introduction and Check my PC

The PC check spots both GPUs and tells you which tabs you can do.

![A recording of the workshop: the Introduction page, then Check my PC reporting that the PC is ready for Module 0](assets/localai-start.gif)

The workshop in the shared browser: the Introduction, then Check my PC, which looks at this PC and reports which parts of Module 0 it can run. The skill records this itself. (12 s, 1.4 MB)


</details>

<details><summary><strong>Common steps, done once for both GPUs</strong> (recording to follow)</summary>

#### S1. Make the module folder

Makes the lab folder. Running it a second time does no harm.


#### S2. Get the model

The 4.7 GB model was already on my disk, so this only checks it.


</details>

<details><summary><strong>NVIDIA, with CUDA</strong> (recording to follow)</summary>

#### 1. Meet your GPU

nvidia-smi shows the card, the driver, and how much memory is in use before we start.


#### 2. Choose and get the right llama.cpp build

Picks the CUDA build that suits the driver.


#### 3. Check that llama.cpp sees your GPU

llama.cpp finds the card as CUDA0.


#### 4. Get a model

Points at the model file from S2.


#### 5. Run it once

The first answer from the model. Watch the GPU memory jump.


#### 6. Measure its speed

The speed test: how fast it reads a prompt and how fast it writes.


#### 7. Serve it to other programs

llama-server on port 8080, answering a chat request.


#### 8. Stop the server

Stop it, and the GPU memory frees up again.


#### What you learned

The recap, filled in from the runs above.


</details>

<details><summary><strong>Intel, with Vulkan</strong> (recording to follow)</summary>

#### I1. Meet your Intel GPU

Windows lists both graphics chips in the laptop.


#### I2. Choose and get the right llama.cpp build

The Vulkan build. Nothing extra to install for Intel.


#### I3. Check that llama.cpp sees your Intel GPU

llama.cpp sees Vulkan0 (Intel) and Vulkan1 (NVIDIA).


#### I4. Get a model

The same model file, so only the GPU changes.


#### I5. Run it once

The same question on the Intel GPU, then on the processor alone. Clearly slower.


#### I6. Measure its speed

The same speed test on Intel.


#### I7. Serve it to other programs

A second server, this time on port 8081.


#### I8. Stop the server

Making sure nothing is left running.


#### What you learned

The Intel recap.


</details>

<details><summary><strong>Compare</strong> (recording to follow)</summary>

#### C1. Measure the NVIDIA GPU the same way

The NVIDIA card again, this time with Vulkan, so the comparison is fair.


#### C2. Put the three results side by side

All three results in one table: the numbers above.


#### What you compared

Wrapping up the comparison.


</details>

## What is in this repository

| Path | What |
|---|---|
| `content/00-local-inference.md` | the lesson text (original, written for this project) |
| `enhance/module-0.json` | predictions, explanations, warnings, questions, and which steps can run |
| `build/` | the builder (`build.mjs`), page script and styles, and the data files `lessons.json`, `about.json`, `event.json` |
| `tools/` | the local helper (`helper.mjs`), the PC check (`doctor.mjs`), the PowerShell session engine and its test |
| `skills/local-ai-learning/SKILL.md` | the skill the launcher starts |
| `runArshuLauncherLocalAI.cs` (`.bat`, `.sh`, `.command`) | the start scripts: they download the launcher and the published skill into `~/LocalAI` and start it |
| `site/` | the generated pages |
| `index.html`, `CNAME`, `.nojekyll` | the website's landing page (GitHub Pages, <https://localai.arshucs.com>) |

## Use

Needs Windows 11 with an NVIDIA or Intel GPU, and Claude Code installed and signed in.

**Walkthrough** (its own page, after Get set up) plays the tabs you tick and records them; the **Compare** tab lists every speed result from every machine.

**NVIDIA on another machine:** the NVIDIA tab offers **Local**, **SSH** (a computer with an NVIDIA GPU saved on Get set up: Linux, Ubuntu 24.04 or newer, or Windows with such a WSL distribution) and **RunPod** (a rented GPU: it needs a RunPod API key, from `RUNPOD_API_KEY` or added on Get set up, and it costs money while a pod exists). SSH and RunPod use the Linux steps L1 to L8. A pod is started only after you confirm its price, is removed when you press Remove the pod, and otherwise at the time limit you chose, as long as this PC stays on. Check the RunPod console if the PC slept or shut down.

**On a Mac with an Apple chip:** Module 0 has a **Mac (Local or SSH)** tab with the same eight steps, using Metal. Run the helper on the Mac itself (**Local**), or keep it on your PC and save the Mac on the Get set up page as a computer over SSH (an alias, a key file, or a password used once to add a key), then choose **SSH** and that computer in the tab. The same saved list is meant for later tabs that run on other servers (Linux or macOS). It keeps everything on that Mac in `~/local-ai-learning` and needs about 6 GB free. It is not part of Compare.

**From any folder**, in PowerShell (the launcher downloads the skill from this repository). `--newterminal` opens your assistant in a terminal of its
own, so the command also works from inside Claude Code:

```
mkdir $HOME\LocalAI -Force; cd $HOME\LocalAI
iwr https://raw.githubusercontent.com/Arshu/ArshuLauncher/main/csharp/Tools/ArshuLauncher/runArshuLauncher.cs -OutFile runArshuLauncher.cs
dotnet run runArshuLauncher.cs -- --harness claude --skill local-ai-learning --newterminal
```

Already have the launcher? Pick **local-ai-learning** on its first page. See
[Get set up](https://localai.arshucs.com/site/setup.html).

**With the start script:** double-click `runArshuLauncherLocalAI.bat` (macOS: `runArshuLauncherLocalAI.command`; a shell: `sh runArshuLauncherLocalAI.sh`). It needs the .NET SDK 10+ (`winget install --id Microsoft.DotNet.SDK.10 -e`) and Node.js 20+
(`winget install --id OpenJS.NodeJS.LTS -e`). It downloads `runArshuLauncher.cs` and the skill from GitHub into `~/LocalAI` (it uses the published skill, not the files in a clone), then runs there:

```
dotnet run runArshuLauncher.cs -- --harness claude --skill local-ai-learning
```

From inside an assistant session it adds `--newterminal`.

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
original.

NVIDIA and CUDA are trademarks of NVIDIA Corporation, and Intel is a trademark of Intel Corporation. This is an independent personal learning project, not
affiliated with or endorsed by either.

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
