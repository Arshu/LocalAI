// speeds.mjs: the speed results for the Compare tab. This PC's Windows steps already save theirs as files in the lab folder; the steps that
// run elsewhere (Mac, SSH, RunPod) are noted from what they print. Kept in .local/results.json, one row for each tab and place.
import fs from 'node:fs';
import path from 'node:path';

export class Results {
  constructor(localDir, lab) { this.file = path.join(localDir, 'results.json'); this.lab = lab; }
  load() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { return []; } }
  /** Notes a speed step's output: lines such as "pp512  246.3" and "tg128  21.9". */
  add(row, lines) {
    const n = {};
    for (const l of lines) { const m = /^\s*(pp|tg)\d+\s+([0-9]+(?:\.[0-9]+)?)\s*$/.exec(l); if (m) n[m[1]] = Number(m[2]); }
    if (!n.pp || !n.tg) return;
    const named = (r) => r.model || 'Qwen2.5-7B-Instruct';   // rows from before the choice
    const rows = this.load().filter((r) => !(r.tab === row.tab && r.where === row.where && named(r) === row.model));
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify([...rows, { ...row, ...n, at: new Date().toISOString() }], null, 2));
  }
  /** This PC's saved benchmark files. */
  local(gpus) {
    const out = [];
    for (const [file, tab, backend, gpu] of [['results-nvidia-cuda.json', 'NVIDIA', 'CUDA', gpus.nvidia], ['results-intel.json', 'Intel', 'Vulkan', gpus.intel], ['results-nvidia-vulkan.json', 'NVIDIA', 'Vulkan', gpus.nvidia]]) {
      try {
        const p = path.join(this.lab, 'module-0', file);
        const tests = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
        const pp = tests.find((t) => !t.n_gen)?.avg_ts, tg = tests.find((t) => t.n_gen)?.avg_ts;
        const model = String(tests[0].model_filename || '').split(/[\\/]/).pop().replace(/(-Q4_K_M)?\.gguf$/, '');
        if (pp && tg) out.push({ tab, model, backend, where: 'This PC', gpu: gpu || '', pp, tg, at: fs.statSync(p).mtime.toISOString() });
      } catch { /* not measured yet */ }
    }
    return out;
  }
  all(gpus) { return [...this.local(gpus), ...this.load().map((r) => ({ ...r, model: r.model || 'Qwen2.5-7B-Instruct' }))].sort((a, b) => b.tg - a.tg); }
}
