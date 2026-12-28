// nvidia.mjs: where the NVIDIA tab runs. Local on Windows: the lesson's PowerShell steps, on this PC. Otherwise the Linux (bash) steps: on this
// computer when it runs Linux, on a computer saved for SSH, or on a rented RunPod pod.
import path from 'node:path';
import { MacTarget } from './mac.mjs';
import { chosenModel } from './models.mjs';

export class NvTarget extends MacTarget {
  constructor(localDir, book, pod) { super(localDir, book); this.file = path.join(localDir, 'nvidia.json'); this.pod = pod; }
  load() { return super.load() || (process.platform === 'darwin' ? null : { mode: 'local', ok: true }); }
  /** Which steps the tab shows: the Windows ones only for Local on Windows. */
  os(cfg = this.load()) { return process.platform === 'win32' && (cfg?.mode || 'local') === 'local' ? 'win' : 'linux'; }
  view() {
    const c = this.load() || {};
    const gone = (c.mode === 'ssh' && !this.book.get(c.computer)) || (c.mode === 'runpod' && !this.pod.ready());
    return { canLocal: process.platform !== 'darwin', platform: process.platform, os: this.os(c), mode: c.mode, computer: c.computer,
      ok: !!c.ok && !gone, notes: c.notes || [], problems: c.problems || [], computers: this.book.list().map((x) => ({ id: x.id, system: x.system })), runpod: this.pod.view() };
  }
  where(cfg = this.load()) { return !cfg?.mode ? '' : cfg.mode === 'local' ? 'this computer' : cfg.mode === 'runpod' ? 'the RunPod pod' : `the computer ${cfg.computer}`; }
  conn(cfg) {
    if (!cfg?.mode) throw new Error('Choose where the NVIDIA steps run: the box at the top of the NVIDIA tab.');
    if (cfg.mode === 'local') return null;
    if (cfg.mode === 'runpod') return this.pod.conn();
    const computer = this.book.get(cfg.computer);
    if (!computer) throw new Error('The chosen computer is not saved any more: choose one at the top of the NVIDIA tab.');
    return computer.conn;
  }

  /** Is that place ready for the tab? Only looks. Saves the choice with the result. */
  async check({ mode, computer }) {
    const id = computer || (super.load() || {}).computer;
    if (!['local', 'ssh', 'runpod'].includes(mode)) throw new Error('Choose Local, SSH or RunPod.');
    if (mode === 'local' && process.platform === 'darwin') throw new Error('A Mac has no NVIDIA GPU: choose SSH or RunPod.');
    if (mode === 'ssh' && !this.book.get(id)) throw new Error('Choose a saved computer (add one on the Get set up page).');
    const cfg = { mode, computer: id };
    const notes = [], problems = [];
    if (mode === 'local' && process.platform === 'win32') notes.push('The Windows steps run on this PC.');
    else {
      const model = chosenModel(this.dir);
      const r = await this.once([
        'echo "os=$(uname -s)"; echo "arch=$(uname -m)"',
        'echo "gpu=$(nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader 2>/dev/null | head -1)"',
        'echo "gpumib=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits 2>/dev/null | awk \'{s+=$1} END {print s}\')"',
        'echo "cuda=$(nvidia-smi 2>/dev/null | grep -o \'CUDA[^:]*Version: *[0-9.]*\' | grep -o \'[0-9.]*$\')"',
        'echo "freekb=$(df -k "$HOME" | awk \'NR==2 {print $4}\')"',
        `echo "model=$(stat -c%s "$HOME/local-ai-learning/lab/module-0/${model.file}" 2>/dev/null || echo 0)"`,
        'echo "glibc=$(ldd --version 2>/dev/null | head -1 | grep -o \'[0-9.]*$\')"',
        'for t in curl tar; do command -v $t > /dev/null || echo "missing=$t"; done',
      ].join('\n'), { cfg, timeoutMs: 30000 });
      const f = Object.fromEntries(r.out.split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)));
      if (!f.os) problems.push(`Could not log in: ${r.err.split('\n').pop() || 'no answer'}.`);
      else if (f.os !== 'Linux') problems.push(`That computer runs ${f.os === 'Darwin' ? 'macOS' : f.os}. The NVIDIA steps need Linux.`);
      else if (f.arch !== 'x86_64') problems.push(`That computer is ${f.arch}. The lesson uses the x86_64 build.`);
      else if (!f.gpu) problems.push('No NVIDIA GPU or driver was found there (nvidia-smi gives nothing).');
      else {
        const free = Number(f.freekb || 0) / 2 ** 20, haveModel = Number(f.model) >= model.bytes;
        const need = Math.ceil(model.gib + 3.5), gpuMiB = Number(f.gpumib || 0);   // all the GPUs: llama.cpp splits a model over them
        if (gpuMiB && gpuMiB < model.gpuGb * 1000) problems.push(`${model.name} needs a ${model.gpuGb} GB GPU: choose a smaller model on Get set up.`);
        notes.push(`${f.gpu}, CUDA ${f.cuda || 'unknown'}, ${free.toFixed(1)} GB free${haveModel ? ', the model is already there' : ''}.`);
        if (f.cuda && parseFloat(f.cuda) < 12.8) problems.push(`The driver supports CUDA ${f.cuda}. The Linux build needs 12.8 or newer: update the driver.`);
        if (!haveModel && free < need) problems.push(`Only ${free.toFixed(1)} GB is free and the model and llama.cpp need about ${need} GB.`);
        if (f.glibc && parseFloat(f.glibc) < 2.38) problems.push(`The system is too old for the build (glibc ${f.glibc}): it needs Ubuntu 24.04 or newer, or an equivalent.`);
        if (f.missing) problems.push(`${f.missing} was not found there.`);
      }
    }
    this.drop(); this.save({ ...cfg, ok: !problems.length, notes, problems, checked: new Date().toISOString() });
    return this.view();
  }
}
