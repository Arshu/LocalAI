# Verification: Local AI Learning

The step-by-step screen recordings of the course (one per step, on the author's PC) were made before the launcher was renamed Arshu and before it worked inside Claude Desktop and Codex Desktop, so they were removed. They are being re-recorded with the current launcher, mainly in Claude Desktop. Until a step is recorded again it is not claimed here.

What the workshop does is described in the [README](../README.md) and the [website](https://localai.arshucs.com). The launcher's own verification reports are at <https://launcher.arshucs.com/Verification/verification-report.html>.

## Scenarios

Each row is a scenario that ran in the Claude desktop app (`claudeapp`) and passed, with its recording and the date. A scenario that is not listed has not been verified again yet.

| # | Task | Document | Media | Result | Date |
|---|------|----------|-------|--------|------|
| 01 | In the Claude desktop app the person asks to start the Local AI workshop and press Check my PC. | [01 win64](win64/01-local-ai-start.md) | [media](#media-01) | win64: recorded (claudeapp); asserted by runToolsLocal | win64: 2026-12-19 |
| 02 | The workshop pages come from a helper that listens on this PC's own address. | [02 win64](win64/02-the-helper-answers-on-this-pc-only.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 03 | A call to the helper without the page's token is refused; with the token it is answered. | [03 win64](win64/03-every-helper-call-needs-the-page-s-token.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 04 | Check my PC looks at this machine and reports its checks, a summary and each lesson's readiness. | [04 win64](win64/04-check-my-pc-reports-the-machine.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 05 | The page cannot read the commands of the lessons: the file that holds them is never served. | [05 win64](win64/05-the-lesson-commands-stay-on-the-helper-s-side.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 06 | The helper runs only steps that the lesson text defines. | [06 win64](win64/06-a-step-that-is-not-in-the-lesson-cannot-be-run.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 07 | The helper serves only the workshop's own pages. | [07 win64](win64/07-a-path-outside-the-workshop-is-refused.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 08 | The lessons' commands run in a lab folder inside the workspace. | [08 win64](win64/08-the-lab-folder-is-inside-the-workspace.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 09 | The first lesson page offers Check my PC. | [09 win64](win64/09-the-check-my-pc-step-is-on-the-first-page.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 10 | When the assistant pressed Check my PC, the helper kept the result. | [10 win64](win64/10-the-assistant-s-check-of-the-pc-was-kept-by-the-he.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 11 | Ending the session frees the port and closes the browser. | [11 win64](win64/11-end-the-session-closes-and-nothing-is-left.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 12 | The first lesson step makes the module folder in the lab and finishes cleanly. | [12 win64](win64/12-lesson-s1-make-the-module-folder.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 13 | Step 1 of the NVIDIA lesson shows the GPU with the vendor's own tool. | [13 win64](win64/13-lesson-nvidia-1-meet-your-gpu.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 14 | The second command of step 1 reads the GPU's name, driver and memory. | [14 win64](win64/14-lesson-nvidia-1-the-gpu-s-name-driver-and-memory.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |
| 15 | Step 2 reads which CUDA version the driver supports, to pick the right build. | [15 win64](win64/15-lesson-nvidia-2-the-driver-s-cuda-level.md) | | win64: checked on the open page; asserted by runToolsLocal | win64: 2026-12-20 |

## Media

<!-- media:start -->

### Media 01

| OS | Harness | Links |
|----|---------|-------|
| **win64** | `claudeapp` | [page](win64/media/launcher-claudeapp-01-page.gif) / [mp4](win64/media/launcher-claudeapp-01.mp4) |

<!-- media:end -->

## Timings

Seconds each scenario took (the sum of its steps), per platform and harness; written by runToolsLocal after every run.

<!-- timings:start -->

| Scenario | win64 claude | win64 claudeapp |
|---|---|---|
| LA | 114.5 s FAIL | 118.7 s |
| LA02 | 6.1 s | 0.3 s |
| LA03 | 0.0 s | 0.0 s |
| LA04 | 2.6 s | 3.0 s |
| LA05 | 0.0 s | 0.0 s |
| LA06 | 0.0 s | 0.2 s |
| LA07 | 0.0 s | 0.0 s |
| LA08 | 0.0 s | 0.0 s |
| LA09 | 0.0 s | 0.0 s |
| LA10 | 0.0 s | 0.0 s |
| LA11 | 4.4 s | 1.0 s |
| LA12 | 0.3 s | 0.5 s |
| LA13 | 0.7 s | 0.9 s |
| LA14 | 0.1 s | 0.1 s |
| LA15 | 0.2 s | 0.5 s |
| **total** | 2.1 min (15 of 15) | 2.1 min (15 of 15) |
| measured | 2026-12-20 I9PC | 2026-12-19 I9PC |

<!-- timings:end -->
