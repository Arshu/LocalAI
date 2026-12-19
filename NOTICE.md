# Notice

## What the 0BSD license in `LICENSE` covers

Everything in this repository: the build, the local helper, the PC check, the page templates and styles, the lesson text in `content/`
and the enhancements in `enhance/`. All of it was written for this project.

## Where the ideas come from (acknowledgement)

The shape of this learning path (start with a model on your own GPU, look at the software underneath, move to a server, serve through an
OpenAI-compatible API, benchmark one GPU against two, add routing and an agent) follows the approach of the *Intel SG AI Workshop 2026* by
Chan, Malcolm Hao Xian ([workshop repository](https://github.com/malcolmchanhaoxian/Intel-SG-Workshop-2026), [author's GitHub profile](https://github.com/malcolmchanhaoxian)), which the author of this project attended. Its scope and order were used as guidance.

Where a step is a generic, standard use of a public tool (for example running `llama-server`, calling an OpenAI-compatible endpoint with
`curl`, or reading `nvidia-smi`), it is the same step anyone would write from that tool's own documentation. **The explanations, wording,
predictions, warnings and questions are original to this project**, and the technical steps are checked against the tools' public
documentation and by running them on NVIDIA and Intel hardware. The Intel and NVIDIA lessons are both part of this tool; the Intel workshop
stays an acknowledged, linked reference with no shared files. Its own licensing is a matter for its owner.

## Trademarks

NVIDIA and CUDA are trademarks of NVIDIA Corporation. Intel is a trademark of Intel Corporation. Other names and brands may be claimed as
the property of others. This is an independent personal learning project, not affiliated with or endorsed by NVIDIA or Intel.

## Never committed here, by design

Logins and passwords for any machine (they are typed into the local helper and kept in `.local/`, which is ignored), models and other large
files (`lab/`, `*.gguf`, `*.zip`, `*.exe`), and photographs or slides of anyone else's systems. The build fails if one of our files or a generated
page contains an IP address or a password-like value.
