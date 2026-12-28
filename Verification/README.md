# Verification: Local AI Learning

Run by the skill itself in the session's browser, starting from a clean state: 59 passed, 0 failed, 0 skipped.

The launcher's own verification reports are at <https://launcher.arshucs.com/Verification/verification-report.html>.

## Scenarios

Total: the run 32 min 51 s, the clips 23 min 8 s, recordings GIF 87.5 MB and MP4 45.7 MB.

| # | Task | Document | Media | Result | Run | Clip | GIF | MP4 | Date |
|---|------|----------|-------|--------|-----|------|-----|-----|------|
| 00 | The introduction, then Check my PC looks at this machine and reports which parts can run. | [00 win64](win64/00-introduction-check-my-pc.md) | [media](#media-00) | win64: pass | 14 s | 12 s | 1.4 MB | 544 KB | win64: 2026-12-27 |
| 01 | The module folder is made. | [01 win64](win64/01-s1-make-the-module-folder.md) | [media](#media-01) | win64: pass | 23 s | 32 s | 1.7 MB | 870 KB | win64: 2026-12-27 |
| 02 | The model is there (downloaded once). | [02 win64](win64/02-s2-get-the-model.md) | [media](#media-02) | win64: pass | 27 s | 38 s | 2.7 MB | 1.4 MB | win64: 2026-12-27 |
| 03 | nvidia-smi shows the GPU, driver, CUDA level and memory in use. | [03 win64](win64/03-1-meet-your-gpu.md) | [media](#media-03) | win64: pass | 25 s | 34 s | 2.7 MB | 1.3 MB | win64: 2026-12-27 |
| 04 | The llama.cpp build that fits this driver. | [04 win64](win64/04-2-choose-and-get-the-right-llamacpp-build.md) | [media](#media-04) | win64: pass | 46 s | 40 s | 3.6 MB | 1.7 MB | win64: 2026-12-27 |
| 05 | llama.cpp lists the NVIDIA GPU as CUDA0. | [05 win64](win64/05-3-check-that-llamacpp-sees-your-gpu.md) | [media](#media-05) | win64: pass | 25 s | 32 s | 2.0 MB | 1.1 MB | win64: 2026-12-27 |
| 06 | The model and its size. | [06 win64](win64/06-4-get-a-model.md) | [media](#media-06) | win64: pass | 20 s | 27 s | 1.4 MB | 657 KB | win64: 2026-12-27 |
| 07 | The model answers, with the GPU load and memory shown. | [07 win64](win64/07-5-run-it-once.md) | [media](#media-07) | win64: pass | 51 s | 41 s | 4.2 MB | 2.1 MB | win64: 2026-12-27 |
| 08 | The speed is measured: pp512 and tg128. | [08 win64](win64/08-6-measure-its-speed.md) | [media](#media-08) | win64: pass | 33 s | 31 s | 2.2 MB | 1.1 MB | win64: 2026-12-27 |
| 09 | The model server starts and answers a health check and a chat request. | [09 win64](win64/09-7-serve-it-to-other-programs.md) | [media](#media-09) | win64: pass | 33 s | 39 s | 3.1 MB | 1.6 MB | win64: 2026-12-27 |
| 10 | The server stops and the GPU memory goes back down. | [10 win64](win64/10-8-stop-the-server.md) | [media](#media-10) | win64: pass | 24 s | 31 s | 1.8 MB | 860 KB | win64: 2026-12-27 |
| 11 | The evidence list of the NVIDIA part is filled in from this run. | [11 win64](win64/11-what-you-learned.md) | [media](#media-11) | win64: pass | 10 s | 12 s | 942 KB | 452 KB | win64: 2026-12-27 |
| 12 | Both display adapters are listed. | [12 win64](win64/12-i1-meet-your-intel-gpu.md) | [media](#media-12) | win64: pass | 26 s | 33 s | 3.0 MB | 1.4 MB | win64: 2026-12-27 |
| 13 | The Vulkan build of llama.cpp. | [13 win64](win64/13-i2-choose-and-get-the-right-llamacpp-build.md) | [media](#media-13) | win64: pass | 30 s | 38 s | 3.7 MB | 1.8 MB | win64: 2026-12-27 |
| 14 | llama.cpp lists the Intel GPU among the Vulkan devices. | [14 win64](win64/14-i3-check-that-llamacpp-sees-your-intel-gpu.md) | [media](#media-14) | win64: pass | 25 s | 32 s | 2.5 MB | 1.2 MB | win64: 2026-12-27 |
| 15 | The model and its size. | [15 win64](win64/15-i4-get-a-model.md) | [media](#media-15) | win64: pass | 19 s | 27 s | 1.4 MB | 746 KB | win64: 2026-12-27 |
| 16 | The model answers on the Intel GPU and on the processor alone. | [16 win64](win64/16-i5-run-it-once.md) | [media](#media-16) | win64: pass | 68 s | 38 s | 3.6 MB | 2.0 MB | win64: 2026-12-27 |
| 17 | The Intel speed is measured: pp512 and tg128. | [17 win64](win64/17-i6-measure-its-speed.md) | [media](#media-17) | win64: pass | 142 s | 32 s | 2.2 MB | 1.2 MB | win64: 2026-12-27 |
| 18 | The server starts on port 8081 and answers a chat request. | [18 win64](win64/18-i7-serve-it-to-other-programs.md) | [media](#media-18) | win64: pass | 38 s | 39 s | 3.1 MB | 1.6 MB | win64: 2026-12-27 |
| 19 | No llama-server is left running. | [19 win64](win64/19-i8-stop-the-server.md) | [media](#media-19) | win64: pass | 26 s | 31 s | 1.8 MB | 957 KB | win64: 2026-12-27 |
| 20 | The evidence list of the Intel part is filled in from this run. | [20 win64](win64/20-what-you-learned-1.md) | [media](#media-20) | win64: pass | 11 s | 9 s | 299 KB | 204 KB | win64: 2026-12-27 |
| 21 | The NVIDIA GPU is measured the same way, giving three result files. | [21 win64](win64/21-c1-measure-the-nvidia-gpu-the-same-way.md) | [media](#media-21) | win64: pass | 41 s | 26 s | 1.7 MB | 1.0 MB | win64: 2026-12-27 |
| 22 | The three results are compared in one table. | [22 win64](win64/22-c2-put-the-three-results-side-by-side.md) | [media](#media-22) | win64: pass | 21 s | 25 s | 1.7 MB | 903 KB | win64: 2026-12-27 |
| 23 | The evidence list of the Compare part is filled in from this run. | [23 win64](win64/23-what-you-compared.md) | [media](#media-23) | win64: pass | 10 s | 8 s | 75 KB | 77 KB | win64: 2026-12-27 |
| 24 | The workshop pages come from a helper that listens on this PC's own address. | [24 win64](win64/24-the-helper-answers-on-this-pc-only.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 25 | A call to the helper without the page's token is refused; with the token it is answered. | [25 win64](win64/25-every-helper-call-needs-the-page-s-token.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 26 | Check my PC looks at this machine and reports its checks, a summary and each lesson's readiness. | [26 win64](win64/26-check-my-pc-reports-the-machine.md) |  | win64: pass | 21 s |  |  |  | win64: 2026-12-27 |
| 27 | The page cannot read the commands of the lessons: the file that holds them is never served. | [27 win64](win64/27-the-lesson-commands-stay-on-the-helper-s-side.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 28 | The helper runs only steps that the lesson text defines. | [28 win64](win64/28-a-step-that-is-not-in-the-lesson-cannot-be-run.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 29 | The helper serves only the workshop's own pages. | [29 win64](win64/29-a-path-outside-the-workshop-is-refused.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 30 | The lessons' commands run in a lab folder inside the workspace. | [30 win64](win64/30-the-lab-folder-is-inside-the-workspace.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 31 | The result of Check my PC is kept by the helper. | [31 win64](win64/31-the-helper-keeps-the-pc-check.md) |  | win64: pass | 0 s |  |  |  | win64: 2026-12-27 |
| 32 | The Mac's chip and memory. | [32 win64](win64/32-m1-meet-your-mac-gpu.md) | [media](#media-32) | win64: pass | 25 s | 26 s | 1.6 MB | 817 KB | win64: 2026-12-27 |
| 33 | The Metal build of llama.cpp. | [33 win64](win64/33-m2-choose-and-get-the-right-llamacpp-build.md) | [media](#media-33) | win64: pass | 24 s | 25 s | 1.3 MB | 721 KB | win64: 2026-12-27 |
| 34 | llama.cpp lists the Mac GPU as MTL0. | [34 win64](win64/34-m3-check-that-llamacpp-sees-your-mac-gpu.md) | [media](#media-34) | win64: pass | 28 s | 25 s | 1.1 MB | 565 KB | win64: 2026-12-27 |
| 35 | The model is on the Mac (downloaded once). | [35 win64](win64/35-m4-get-a-model.md) | [media](#media-35) | win64: pass | 24 s | 25 s | 1.2 MB | 673 KB | win64: 2026-12-27 |
| 36 | The model answers, with the GPU load shown, and on the processor alone. | [36 win64](win64/36-m5-run-it-once.md) | [media](#media-36) | win64: pass | 59 s | 31 s | 2.0 MB | 1.1 MB | win64: 2026-12-27 |
| 37 | The speed is measured: pp512 and tg128. | [37 win64](win64/37-m6-measure-its-speed.md) | [media](#media-37) | win64: pass | 46 s | 26 s | 1.2 MB | 640 KB | win64: 2026-12-27 |
| 38 | The server on the Mac starts and answers. | [38 win64](win64/38-m7-serve-it-to-other-programs.md) | [media](#media-38) | win64: pass | 31 s | 32 s | 2.0 MB | 1.2 MB | win64: 2026-12-27 |
| 39 | The server stops and none is left. | [39 win64](win64/39-m8-stop-the-server.md) | [media](#media-39) | win64: pass | 26 s | 25 s | 1.0 MB | 576 KB | win64: 2026-12-27 |
| 40 | The evidence list of the Mac part is filled in from this run. | [40 win64](win64/40-what-you-learned-2.md) | [media](#media-40) | win64: pass | 10 s | 8 s | 260 KB | 149 KB | win64: 2026-12-27 |
| 41 | The GPU and driver on Linux. | [41 win64](win64/41-l1-meet-your-nvidia-gpu-on-linux.md) | [media](#media-41) | win64: pass | 26 s | 27 s | 1.6 MB | 816 KB | win64: 2026-12-27 |
| 42 | The Linux CUDA build of llama.cpp. | [42 win64](win64/42-l2-choose-and-get-the-right-llamacpp-build.md) | [media](#media-42) | win64: pass | 23 s | 24 s | 1.4 MB | 708 KB | win64: 2026-12-27 |
| 43 | llama.cpp lists the GPU as CUDA0. | [43 win64](win64/43-l3-check-that-llamacpp-sees-your-gpu.md) | [media](#media-43) | win64: pass | 38 s | 26 s | 1.2 MB | 546 KB | win64: 2026-12-27 |
| 44 | The model is on that machine (downloaded once). | [44 win64](win64/44-l4-get-a-model.md) | [media](#media-44) | win64: pass | 24 s | 26 s | 1.5 MB | 817 KB | win64: 2026-12-27 |
| 45 | The model answers, with the GPU load shown, and on the processor alone. | [45 win64](win64/45-l5-run-it-once.md) | [media](#media-45) | win64: pass | 135 s | 33 s | 1.8 MB | 906 KB | win64: 2026-12-27 |
| 46 | The speed is measured: pp512 and tg128. | [46 win64](win64/46-l6-measure-its-speed.md) | [media](#media-46) | win64: pass | 46 s | 27 s | 1.3 MB | 659 KB | win64: 2026-12-27 |
| 47 | The server on that machine starts and answers. | [47 win64](win64/47-l7-serve-it-to-other-programs.md) | [media](#media-47) | win64: pass | 34 s | 31 s | 1.9 MB | 1.1 MB | win64: 2026-12-27 |
| 48 | The server stops and none is left. | [48 win64](win64/48-l8-stop-the-server.md) | [media](#media-48) | win64: pass | 26 s | 25 s | 1.2 MB | 722 KB | win64: 2026-12-27 |
| 49 | The evidence list of the Linux steps is filled in from this run. | [49 win64](win64/49-what-you-learned-3.md) | [media](#media-49) | win64: pass | 11 s | 10 s | 487 KB | 295 KB | win64: 2026-12-27 |
| 50 | The AMD GPU's name and memory. | [50 win64](win64/50-a1-meet-your-amd-gpu.md) | [media](#media-50) | win64: pass | 28 s | 26 s | 1.2 MB | 688 KB | win64: 2026-12-27 |
| 51 | The Linux Vulkan build of llama.cpp. | [51 win64](win64/51-a2-choose-and-get-the-right-llamacpp-build.md) | [media](#media-51) | win64: pass | 29 s | 27 s | 1.2 MB | 667 KB | win64: 2026-12-27 |
| 52 | llama.cpp lists the AMD GPU. | [52 win64](win64/52-a3-check-that-llamacpp-sees-your-amd-gpu.md) | [media](#media-52) | win64: pass | 29 s | 31 s | 1.5 MB | 808 KB | win64: 2026-12-27 |
| 53 | The model is on that computer (downloaded once). | [53 win64](win64/53-a4-get-a-model.md) | [media](#media-53) | win64: pass | 178 s | 25 s | 1.1 MB | 660 KB | win64: 2026-12-27 |
| 54 | The model answers, with the GPU load shown, and on the processor alone. | [54 win64](win64/54-a5-run-it-once.md) | [media](#media-54) | win64: pass | 75 s | 30 s | 1.9 MB | 1.0 MB | win64: 2026-12-27 |
| 55 | The speed is measured: pp512 and tg128. | [55 win64](win64/55-a6-measure-its-speed.md) | [media](#media-55) | win64: pass | 114 s | 26 s | 966 KB | 546 KB | win64: 2026-12-27 |
| 56 | The server on that computer starts and answers. | [56 win64](win64/56-a7-serve-it-to-other-programs.md) | [media](#media-56) | win64: pass | 36 s | 32 s | 1.5 MB | 939 KB | win64: 2026-12-27 |
| 57 | The server stops and none is left. | [57 win64](win64/57-a8-stop-the-server.md) | [media](#media-57) | win64: pass | 26 s | 24 s | 932 KB | 498 KB | win64: 2026-12-27 |
| 58 | The evidence list of the AMD steps is filled in from this run. | [58 win64](win64/58-what-you-learned-4.md) | [media](#media-58) | win64: pass | 11 s | 8 s | 255 KB | 154 KB | win64: 2026-12-27 |

## Media

### Media 00

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/00.gif) / [mp4](win64/media/00.mp4) |

### Media 01

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/01.gif) / [mp4](win64/media/01.mp4) |

### Media 02

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/02.gif) / [mp4](win64/media/02.mp4) |

### Media 03

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/03.gif) / [mp4](win64/media/03.mp4) |

### Media 04

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/04.gif) / [mp4](win64/media/04.mp4) |

### Media 05

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/05.gif) / [mp4](win64/media/05.mp4) |

### Media 06

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/06.gif) / [mp4](win64/media/06.mp4) |

### Media 07

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/07.gif) / [mp4](win64/media/07.mp4) |

### Media 08

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/08.gif) / [mp4](win64/media/08.mp4) |

### Media 09

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/09.gif) / [mp4](win64/media/09.mp4) |

### Media 10

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/10.gif) / [mp4](win64/media/10.mp4) |

### Media 11

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/11.gif) / [mp4](win64/media/11.mp4) |

### Media 12

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/12.gif) / [mp4](win64/media/12.mp4) |

### Media 13

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/13.gif) / [mp4](win64/media/13.mp4) |

### Media 14

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/14.gif) / [mp4](win64/media/14.mp4) |

### Media 15

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/15.gif) / [mp4](win64/media/15.mp4) |

### Media 16

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/16.gif) / [mp4](win64/media/16.mp4) |

### Media 17

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/17.gif) / [mp4](win64/media/17.mp4) |

### Media 18

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/18.gif) / [mp4](win64/media/18.mp4) |

### Media 19

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/19.gif) / [mp4](win64/media/19.mp4) |

### Media 20

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/20.gif) / [mp4](win64/media/20.mp4) |

### Media 21

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/21.gif) / [mp4](win64/media/21.mp4) |

### Media 22

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/22.gif) / [mp4](win64/media/22.mp4) |

### Media 23

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/23.gif) / [mp4](win64/media/23.mp4) |

### Media 32

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/32.gif) / [mp4](win64/media/32.mp4) |

### Media 33

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/33.gif) / [mp4](win64/media/33.mp4) |

### Media 34

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/34.gif) / [mp4](win64/media/34.mp4) |

### Media 35

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/35.gif) / [mp4](win64/media/35.mp4) |

### Media 36

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/36.gif) / [mp4](win64/media/36.mp4) |

### Media 37

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/37.gif) / [mp4](win64/media/37.mp4) |

### Media 38

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/38.gif) / [mp4](win64/media/38.mp4) |

### Media 39

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/39.gif) / [mp4](win64/media/39.mp4) |

### Media 40

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/40.gif) / [mp4](win64/media/40.mp4) |

### Media 41

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/41.gif) / [mp4](win64/media/41.mp4) |

### Media 42

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/42.gif) / [mp4](win64/media/42.mp4) |

### Media 43

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/43.gif) / [mp4](win64/media/43.mp4) |

### Media 44

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/44.gif) / [mp4](win64/media/44.mp4) |

### Media 45

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/45.gif) / [mp4](win64/media/45.mp4) |

### Media 46

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/46.gif) / [mp4](win64/media/46.mp4) |

### Media 47

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/47.gif) / [mp4](win64/media/47.mp4) |

### Media 48

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/48.gif) / [mp4](win64/media/48.mp4) |

### Media 49

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/49.gif) / [mp4](win64/media/49.mp4) |

### Media 50

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/50.gif) / [mp4](win64/media/50.mp4) |

### Media 51

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/51.gif) / [mp4](win64/media/51.mp4) |

### Media 52

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/52.gif) / [mp4](win64/media/52.mp4) |

### Media 53

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/53.gif) / [mp4](win64/media/53.mp4) |

### Media 54

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/54.gif) / [mp4](win64/media/54.mp4) |

### Media 55

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/55.gif) / [mp4](win64/media/55.mp4) |

### Media 56

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/56.gif) / [mp4](win64/media/56.mp4) |

### Media 57

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/57.gif) / [mp4](win64/media/57.mp4) |

### Media 58

| OS | Links |
|----|-------|
| **win64** | [page](win64/media/58.gif) / [mp4](win64/media/58.mp4) |
