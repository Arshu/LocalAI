// amd.mjs: the AMD tab. Its Linux commands run on the computer this helper runs on (Local) or on one saved for SSH (ssh.mjs), with llama.cpp's
// Vulkan build. The folder (~/local-ai-learning/lab there) and the shell are the Mac tab's.
import { MacTarget } from './mac.mjs';
import { chosenModel } from './models.mjs';
import path from 'node:path';

export class AmdTarget extends MacTarget {
  constructor(localDir, book) { super(localDir, book); this.file = path.join(localDir, 'amd.json'); }
  view() { return { ...super.view(), canLocal: process.platform === 'linux' }; }
  where(cfg = this.load()) { return !cfg?.mode ? '' : cfg.mode === 'local' ? 'this computer' : `the computer ${cfg.computer}`; }
  conn(cfg) {
    if (!cfg?.mode) throw new Error('Choose Local or SSH first: the box at the top of the AMD tab.');
    if (cfg.mode === 'local') return null;
    const computer = this.book.get(cfg.computer);
    if (!computer) throw new Error('The chosen computer is not saved any more: choose one at the top of the AMD tab.');
    return computer.conn;
  }

  /** Is that computer ready for the tab? Only looks. Saves the choice with the result. */
  async check({ mode, computer }) {
    const saved = this.load() || {};
    const id = computer || saved.computer;
    if (mode === 'local') { if (process.platform !== 'linux') throw new Error('The AMD steps need Linux: choose SSH.'); }
    else if (mode !== 'ssh') throw new Error('Choose Local or SSH.');
    else if (!this.book.get(id)) throw new Error('Choose a saved computer (add one on the Get set up page).');
    const cfg = { ...saved, mode, computer: id };
    const model = chosenModel(this.dir);
    const r = await this.once([
      'echo "os=$(uname -s)"; echo "arch=$(uname -m)"',
      // 0x1002 is AMD's vendor number; lspci, when it is there, gives the name
      'for c in /sys/class/drm/card*/device; do [ "$(cat $c/vendor 2>/dev/null)" = 0x1002 ] && echo "amd=yes"; done',
      `echo "gpu=$(lspci 2>/dev/null | grep -Ei 'vga|3d|display' | grep -Ei 'amd|ati' | head -1 | sed -E 's/^[^ ]* [^:]*: //; s/ \\(rev [^)]*\\)//')"`,
      'for n in /dev/dri/renderD*; do [ -r "$n" ] && [ -w "$n" ] && echo "render=yes"; done',
      'PATH="$PATH:/sbin:/usr/sbin"; for l in libvulkan.so.1 libgomp.so.1; do ldconfig -p 2>/dev/null | grep -q "$l" || echo "nolib=$l"; done',
      'ls /usr/share/vulkan/icd.d/radeon* /usr/share/vulkan/icd.d/amd* 2>/dev/null | head -1 | sed "s/^/icd=/"',
      'echo "ram=$(awk \'/MemTotal/ {print $2}\' /proc/meminfo 2>/dev/null)"',
      'echo "freekb=$(df -k "$HOME" | awk \'NR==2 {print $4}\')"',
      `echo "model=$(stat -c%s "$HOME/local-ai-learning/lab/module-0/${model.file}" 2>/dev/null || echo 0)"`,
      'echo "glibc=$(ldd --version 2>/dev/null | head -1 | grep -o \'[0-9.]*$\')"',
      'for t in curl tar; do command -v $t > /dev/null || echo "missing=$t"; done',
    ].join('\n'), { cfg, timeoutMs: 30000 });
    const fact = Object.fromEntries(r.out.split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)));
    const problems = [], notes = [];
    if (!fact.os) problems.push(mode === 'ssh' ? `Could not log in: ${r.err.split('\n').pop() || 'no answer'}. Save the computer again on the Get set up page.` : `bash did not answer: ${r.err}`);
    else if (fact.os !== 'Linux') problems.push(`That computer runs ${fact.os === 'Darwin' ? 'macOS' : fact.os}. The AMD steps need Linux.`);
    else if (fact.arch !== 'x86_64') problems.push(`That computer is ${fact.arch}. The lesson uses the x86_64 build.`);
    else if (!fact.amd) problems.push('No AMD GPU was found there.');
    else {
      const free = Number(fact.freekb || 0) / 2 ** 20, ram = Number(fact.ram || 0) / 2 ** 20, haveModel = Number(fact.model) >= model.bytes;
      const need = Math.ceil(model.gib + 1.5);
      notes.push(`${fact.gpu || 'AMD GPU'}, ${ram.toFixed(0)} GB memory, ${free.toFixed(1)} GB free${haveModel ? ', the model is already there' : ''}.`);
      if (!fact.render) problems.push('Your user may not use the GPU there: add it to the render group (sudo usermod -aG render $USER), then log in again.');
      if (fact.nolib) problems.push(`${fact.nolib} is missing there: install libvulkan1, mesa-vulkan-drivers and libgomp1.`);
      else if (!fact.icd) problems.push('The AMD Vulkan driver is missing there: install mesa-vulkan-drivers.');
      if (!haveModel && free < need) problems.push(`Only ${free.toFixed(1)} GB is free and the model needs about ${need} GB.`);
      if (ram && ram < model.gib + 3) problems.push(`${model.name} needs more memory than that computer has: choose a smaller model on Get set up.`);
      if (fact.glibc && parseFloat(fact.glibc) < 2.38) problems.push(`The system is too old for the build (glibc ${fact.glibc}): it needs Ubuntu 24.04 or newer, or an equivalent.`);
      if (fact.missing) problems.push(`${fact.missing} was not found there.`);
    }
    this.drop(); this.save({ ...cfg, ok: !problems.length, notes, problems, checked: new Date().toISOString() });
    return this.view();
  }
}
