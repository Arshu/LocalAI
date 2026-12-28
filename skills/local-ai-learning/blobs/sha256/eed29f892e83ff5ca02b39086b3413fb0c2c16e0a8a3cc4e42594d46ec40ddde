// mac.mjs: the Mac tab. Its commands run on the Mac this helper runs on (Local) or on a computer saved for SSH (ssh.mjs). The commands, the
// folder (~/local-ai-learning/lab on that Mac) and the results are the same either way.
import fs from 'node:fs';
import path from 'node:path';
import { BashShell } from './ssh.mjs';
import { chosenModel } from './models.mjs';

export class MacTarget {
  constructor(localDir, book) { this.dir = localDir; this.file = path.join(localDir, 'mac.json'); this.book = book; this.shells = new Map(); }
  load() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { return null; } }
  save(cfg) { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(this.file, JSON.stringify(cfg, null, 2)); }
  /** What the page may see. canLocal: this helper itself runs on a Mac. */
  view() {
    const c = this.load() || {};
    const gone = c.mode === 'ssh' && !this.book.get(c.computer);
    return { canLocal: process.platform === 'darwin', mode: c.mode, computer: c.computer, ok: !!c.ok && !gone, notes: c.notes || [], problems: c.problems || [], computers: this.book.list().map((x) => ({ id: x.id, system: x.system })) };
  }
  where(cfg = this.load()) { return !cfg?.mode ? '' : cfg.mode === 'local' ? 'this Mac' : `the Mac ${cfg.computer}`; }

  /** The saved connection the choice points at; null is this computer. Throws what to do when there is no choice. */
  conn(cfg) {
    if (!cfg?.mode) throw new Error('Choose Local or SSH first: the box at the top of the Mac tab.');
    if (cfg.mode === 'local') return null;
    const computer = this.book.get(cfg.computer);
    if (!computer) throw new Error('The chosen computer is not saved any more: choose one at the top of the Mac tab.');
    return computer.conn;
  }
  /** A new `bash -s` there. */
  bash(cfg = this.load()) { return this.book.bash(this.conn(cfg)); }

  shell(id) {
    if (!this.shells.has(id)) this.shells.set(id, new BashShell(this));
    return this.shells.get(id);
  }
  drop() { for (const s of this.shells.values()) s.kill(); this.shells.clear(); }
  busy() { return [...this.shells.values()].some((s) => s.current); }

  /** One command there: {code, out, err}. */
  once(script, { cfg = this.load(), timeoutMs = 20000 } = {}) {
    let conn = null;
    try { conn = this.conn(cfg); } catch (e) { return Promise.resolve({ code: -1, out: '', err: e.message }); }
    return this.book.once(conn, script, timeoutMs);
  }

  urlOk(url) { return this.once(`curl -sf -m 2 '${String(url).replaceAll("'", '')}' > /dev/null`, { timeoutMs: 15000 }).then((r) => r.code === 0); }

  /** Is the Mac ready for the tab, reached the given way? Only looks. Saves the choice with the result. */
  async check({ mode, computer }) {
    const saved = this.load() || {};
    const id = computer || saved.computer;
    if (mode === 'local') { if (process.platform !== 'darwin') throw new Error('This PC is not a Mac: choose SSH.'); }
    else if (mode !== 'ssh') throw new Error('Choose Local or SSH.');
    else if (!this.book.get(id)) throw new Error('Choose a saved computer (add one on the Get set up page).');
    const cfg = { ...saved, mode, computer: id };
    const model = chosenModel(this.dir);
    const r = await this.once([
      'echo "os=$(uname -s)"; echo "arch=$(uname -m)"; echo "macos=$(sw_vers -productVersion 2>/dev/null)"',
      'echo "chip=$(sysctl -n machdep.cpu.brand_string 2>/dev/null)"; echo "ram=$(sysctl -n hw.memsize 2>/dev/null)"',
      'echo "freekb=$(df -k "$HOME" | awk \'NR==2 {print $4}\')"',
      `echo "model=$(stat -f%z "$HOME/local-ai-learning/lab/module-0/${model.file}" 2>/dev/null || echo 0)"`,
      'for t in curl tar; do command -v $t > /dev/null || echo "missing=$t"; done',
    ].join('\n'), { cfg, timeoutMs: 30000 });
    const fact = Object.fromEntries(r.out.split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)));
    const problems = [], notes = [];
    if (!fact.os) problems.push(mode === 'ssh' ? `Could not log in: ${r.err.split('\n').pop() || 'no answer'}. Save the computer again on the Get set up page.` : `bash did not answer: ${r.err}`);
    else if (fact.os !== 'Darwin') problems.push(`That machine runs ${fact.os}, not macOS.`);
    else if (fact.arch !== 'arm64') problems.push('This Mac has an Intel processor. The Mac tab needs an Apple chip (M1 or later).');
    const gb = (n, unit) => Number(n || 0) * unit / 2 ** 30;
    if (!problems.length) {
      const free = gb(fact.freekb, 1024), ram = gb(fact.ram, 1), haveModel = Number(fact.model) >= model.bytes;
      const need = Math.ceil(model.gib + 1.5);
      notes.push(`${fact.chip}, macOS ${fact.macos}, ${ram.toFixed(0)} GB memory, ${free.toFixed(1)} GB free${haveModel ? ', the model is already there' : ''}.`);
      if (!haveModel && free < need) problems.push(`Only ${free.toFixed(1)} GB is free and the model needs about ${need} GB. Free up space on the Mac.`);
      else if (!haveModel && free < need + 2) notes.push('Disk space is tight: the model leaves little room.');
      if (ram < model.ramGb - 0.5) notes.push(`Under ${model.ramGb} GB of memory: ${model.name} may run slowly or not fit. Close other programs first, or choose a smaller model.`);
      if (fact.missing) problems.push(`${fact.missing} was not found on the Mac.`);
    }
    const result = { ...cfg, ok: !problems.length, notes, problems, checked: new Date().toISOString() };
    this.drop(); this.save(result);
    return this.view();
  }

  /** A program that keeps running (the model server). It ends when `stop()` closes the input, and also if this helper dies. */
  background(script) {
    const proc = this.bash();
    proc.stdin.write(['{', 'exec 3<&0', '(', script, ') < /dev/null &', 'P=$!',
      '( cat <&3 > /dev/null; pkill -P $P; kill $P ) 2> /dev/null &', 'W=$!', 'wait $P; C=$?',
      'pkill -P $W 2> /dev/null; kill $W 2> /dev/null', 'exit $C', '}', ''].join('\n'));
    proc.stop = () => { proc.stdin.end(); const t = setTimeout(() => proc.kill(), 8000); proc.on('exit', () => clearTimeout(t)); };
    return proc;
  }
}
