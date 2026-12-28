// ssh.mjs: computers reached over SSH, for any lesson tab that runs somewhere else (the Mac tab today).
//
// The learner saves each computer once on the Get set up page: an alias from ~/.ssh/config, a key file, or a password. A password is used
// one time, to add a key made here to that computer, and is then forgotten: it is never written to a file or a log. Commands are run by the
// system's `ssh` (or a local `bash`), fed to `bash -s`; the other computer needs Linux or macOS.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** A host alias, a name or user@name. It may not start with a dash (ssh would read it as an option). */
export const validHost = (h) => typeof h === 'string' && /^(?:[A-Za-z0-9._-]+@)?[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(h) && h.length <= 200;

const slash = (p) => p.replaceAll('\\', '/');

/** The computers saved on the Get set up page. */
export class SshBook {
  constructor(localDir) {
    this.dir = localDir; this.file = path.join(localDir, 'ssh.json');
    this.keyFile = path.join(localDir, 'ssh_ed25519'); this.knownFile = path.join(localDir, 'ssh_known_hosts');
  }
  list() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')).computers || []; } catch { return []; } }
  write(computers) { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(this.file, JSON.stringify({ computers }, null, 2)); }
  get(id) { return this.list().find((c) => c.id === id) || null; }
  remove(id) { this.write(this.list().filter((c) => c.id !== id)); return this.view(); }
  /** What the page may see. There is no password to hide: none is kept. */
  view() { return { computers: this.list() }; }
  label(conn) { return conn.type === 'alias' ? conn.host : `${conn.user}@${conn.host}${conn.port === 22 ? '' : `:${conn.port}`}`; }

  /** ssh's options and destination for a saved connection. */
  sshArgs(conn) {
    const base = ['-T', '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=15'];
    // hosts trusted on the Get set up page are kept beside the learner's own known_hosts, which is still read
    const known = ['-o', `UserKnownHostsFile="${slash(path.join(os.homedir(), '.ssh', 'known_hosts'))}" "${slash(this.knownFile)}"`];
    // a rented pod is new every time, so its identity is accepted on first use and kept apart from the learner's computers
    if (conn.pod) return [...base, '-o', 'StrictHostKeyChecking=accept-new', '-o', `UserKnownHostsFile="${slash(path.join(this.dir, 'pod_known_hosts'))}"`, '-i', conn.keyFile, '-o', 'IdentitiesOnly=yes', '-p', String(conn.port), `${conn.user}@${conn.host}`];
    if (conn.type === 'alias') return [...base, ...known, conn.host];
    return [...base, ...known, '-i', conn.keyFile, '-o', 'IdentitiesOnly=yes', '-p', String(conn.port), `${conn.user}@${conn.host}`];
  }

  /** The command on the other side that reads a script. On Windows it is bash inside a WSL distribution. */
  remoteBash(conn) { return conn.wsl ? `wsl.exe -d ${conn.wsl} -e bash -s` : conn.windows ? 'wsl.exe -e bash -s' : '/bin/bash -s'; }

  /** A Windows computer: the WSL distribution to use, new enough for the lesson's build and seeing the GPU when one does. */
  async findWsl(conn) {
    const names = await new Promise((resolve) => {
      const proc = spawn('ssh', ['-o', 'BatchMode=yes', ...this.sshArgs(conn), 'wsl.exe -l -q'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      const chunks = [], timer = setTimeout(() => proc.kill(), 30000);
      proc.stdout.on('data', (d) => chunks.push(d));
      proc.on('error', () => resolve([]));
      // wsl.exe writes UTF-16
      proc.on('close', () => { clearTimeout(timer); resolve(Buffer.concat(chunks).toString('utf8').replaceAll('\0', '').split(/\r?\n/).map((x) => x.trim()).filter((x) => /^[A-Za-z0-9._-]+$/.test(x))); });
    });
    let best = null, score = -1;
    for (const name of names) {
      const r = await this.once({ ...conn, wsl: name }, 'echo "$(ldd --version 2>/dev/null | head -1 | grep -o "[0-9.]*$") $(command -v curl >/dev/null && echo curl) $(nvidia-smi -L 2>/dev/null | head -1)"', 40000);
      if (r.code !== 0) continue;
      const n = (parseFloat(r.out) >= 2.38 ? 4 : 0) + (/GPU 0/.test(r.out) ? 2 : 0) + (/ curl/.test(r.out) ? 1 : 0);
      if (n > score) { best = name; score = n; }
    }
    return best;
  }

  /** A `bash -s` with its input open: here (conn null), or on that computer. */
  bash(conn) {
    const [file, args] = conn ? ['ssh', ['-o', 'BatchMode=yes', ...this.sshArgs(conn), this.remoteBash(conn)]] : ['/bin/bash', ['-s']];
    const proc = spawn(file, args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    proc.stdout.setEncoding('utf8'); proc.stderr.setEncoding('utf8');
    proc.stdin.on('error', () => { /* the program ended first: its exit says why */ });
    return proc;
  }

  /** One command, in a shell of its own: {code, out, err}. */
  once(conn, script, timeoutMs = 20000) {
    return new Promise((resolve) => {
      let proc; try { proc = this.bash(conn); } catch (e) { return resolve({ code: -1, out: '', err: e.message }); }
      let out = '', err = '';
      const timer = setTimeout(() => proc.kill(), timeoutMs);
      proc.stdout.on('data', (d) => { out += d; }); proc.stderr.on('data', (d) => { err += d; });
      proc.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out, err: e.message }); });
      proc.on('close', (code) => { clearTimeout(timer); resolve({ code: code ?? -1, out: out.trim(), err: err.trim() }); });
      proc.stdin.end(`${script}\n`);
    });
  }

  /** What a computer is, for any tab and for Check my PC. Only looks: {ok, os, arch, text, err}. */
  async probe(conn) {
    const r = await this.once(conn, [
      'S=$(uname -s); echo "os=$S"; echo "arch=$(uname -m)"',
      'if [ "$S" = Darwin ]; then echo "name=macOS $(sw_vers -productVersion)"; echo "cpu=$(sysctl -n machdep.cpu.brand_string)"; echo "ram=$(( $(sysctl -n hw.memsize) / 1024 ))"',
      'else echo "name=$(. /etc/os-release 2>/dev/null; echo "$PRETTY_NAME")"; echo "cpu=$(sed -n \'s/^model name[^:]*: //p\' /proc/cpuinfo | head -1)"; echo "ram=$(awk \'/MemTotal/ {print $2}\' /proc/meminfo)"',
      '  echo "gpu=$({ nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null || lspci 2>/dev/null | grep -Ei \'vga|3d|display\' | sed -E \'s/^[^ ]* [^:]*: //; s/ \\(rev [^)]*\\)//; s/Advanced Micro Devices, Inc\\. \\[AMD\\/ATI\\]/AMD/\'; } | head -1)"; fi',
      'echo "freekb=$(df -k "$HOME" | awk \'NR==2 {print $4}\')"',
    ].join('\n'), 30000);
    const f = Object.fromEntries(r.out.split('\n').map((l) => l.split(/=(.*)/s).slice(0, 2)));
    const gb = (kb) => (Number(kb || 0) / 2 ** 20).toFixed(1);
    if (!f.os) return { ok: false, err: r.err.split('\n').pop() || 'no answer', text: '' };
    return { ok: true, os: f.os, arch: f.arch, text: [f.name, f.cpu, f.gpu, `${Math.round(Number(f.ram || 0) / 2 ** 20)} GB memory`, `${gb(f.freekb)} GB free`].filter(Boolean).join(', ') };
  }

  /** Check my PC's rows: one per saved computer. They never block a lesson of this PC. */
  async rows() {
    return Promise.all(this.list().map(async (c) => {
      const p = await this.probe(c.conn);
      return { id: `ssh:${c.id}`, label: `Computer over SSH: ${c.id}`, status: p.ok ? 'ok' : 'warn', blocks: [],
        detail: p.ok ? p.text : `Could not log in: ${p.err}`, fix: p.ok ? 'A lesson tab that runs over SSH can use it.' : 'Save it again on the Get set up page, or check that it is on and reachable.' };
    }));
  }

  // ---- setting up the SSH connection ----
  /** Where ssh would really connect for a destination (an alias is resolved by ssh itself). */
  resolved(conn) {
    const args = conn.type === 'alias' ? ['-G', conn.host] : ['-G', '-p', String(conn.port), `${conn.user}@${conn.host}`];
    const out = spawnSync('ssh', args, { encoding: 'utf8', windowsHide: true, timeout: 10000 }).stdout || '';
    const get = (k) => new RegExp(`^${k} (.+)$`, 'm').exec(out)?.[1].trim();
    return { host: get('hostname') || conn.host, port: Number(get('port')) || conn.port || 22, alias: get('hostkeyalias') };
  }
  /** The host's ed25519 identity as it answers now: {fingerprint, line} for a known_hosts file, or null. */
  scan(conn) {
    const at = this.resolved(conn);
    const out = spawnSync('ssh-keyscan', ['-T', '8', '-t', 'ed25519', '-p', String(at.port), at.host], { encoding: 'utf8', windowsHide: true, timeout: 15000 }).stdout || '';
    const row = out.split('\n').find((l) => l && !l.startsWith('#'));
    if (!row) return null;
    const [, type, blob] = row.trim().split(/\s+/);
    const name = at.alias || (at.port === 22 ? at.host : `[${at.host}]:${at.port}`);
    return { fingerprint: 'SHA256:' + crypto.createHash('sha256').update(Buffer.from(blob, 'base64')).digest('base64').replace(/=+$/, ''), line: `${name} ${type} ${blob}` };
  }

  /** One login that runs `script`. With a password, ssh asks a small program made here, which reads it from this one child's environment. */
  login(conn, script, password) {
    const env = { ...process.env };
    let auth = ['-o', 'BatchMode=yes'];
    if (password !== undefined) {
      fs.mkdirSync(this.dir, { recursive: true });
      const js = path.join(this.dir, 'askpass.cjs'), win = process.platform === 'win32';
      const run = path.join(this.dir, win ? 'askpass.cmd' : 'askpass.sh');
      fs.writeFileSync(js, 'process.stdout.write((process.env.ARSHU_SSH_PW || "") + "\\n");\n');
      fs.writeFileSync(run, win ? `@"${process.execPath}" "${js}"\r\n` : `#!/bin/sh\nexec "${process.execPath}" "${js}"\n`, { mode: 0o700 });
      Object.assign(env, { SSH_ASKPASS: run, SSH_ASKPASS_REQUIRE: 'force', DISPLAY: env.DISPLAY || ':0', ARSHU_SSH_PW: password });
      auth = ['-o', 'PubkeyAuthentication=no', '-o', 'PreferredAuthentications=password,keyboard-interactive', '-o', 'NumberOfPasswordPrompts=1'];
    }
    return new Promise((resolve) => {
      const proc = spawn('ssh', [...auth, ...this.sshArgs(conn), this.remoteBash(conn)], { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '', err = '';
      const timer = setTimeout(() => proc.kill(), 30000);
      proc.stdout.on('data', (d) => { out += d; }); proc.stderr.on('data', (d) => { err += d; });
      proc.stdin.on('error', () => {});
      proc.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, out, err: e.message }); });
      proc.on('close', (code) => { clearTimeout(timer); resolve({ ok: code === 0, out, err: err.trim() }); });
      proc.stdin.end(`${script}\n`);
    });
  }

  makeKey() {
    if (!fs.existsSync(this.keyFile)) {
      fs.mkdirSync(this.dir, { recursive: true });
      const k = spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'local-ai-learning', '-f', this.keyFile], { windowsHide: true });
      if (k.status !== 0) throw new Error('A key could not be made: ssh-keygen is needed (the OpenSSH client).');
    }
    return fs.readFileSync(this.keyFile + '.pub', 'utf8').trim();
  }

  /**
   * Saves the SSH connection after one login worked. Returns {saved:true, label}, or {trust:{fingerprint}} when the host is new and the
   * learner has to say so first (send it back as `trust`), or throws with what to do.
   * A computer saved again under the same name replaces the earlier one.
   */
  async connect({ type, host, user, port, keyPath, secret, trust }) {
    host = String(host || '').trim(); user = String(user || '').trim(); port = Number(port) || 22;
    if (!['alias', 'key', 'password'].includes(type)) throw new Error('Choose how to connect.');
    if (!validHost(host) || (type !== 'alias' && host.includes('@'))) throw new Error(type === 'alias' ? 'Give the alias as it is named in your SSH config.' : 'Give the host name or address of the computer.');
    if (type !== 'alias' && !/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(user)) throw new Error('Give the user name on that computer.');
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('The port is a number from 1 to 65535 (usually 22).');
    const conn = type === 'alias' ? { type, host } : { type: 'key', host, user, port };
    if (type === 'key') {
      let file = String(keyPath || '').trim().replace(/^"(.*)"$/, '$1');
      if (/^~[\\/]/.test(file)) file = path.join(os.homedir(), file.slice(2));
      if (!path.isAbsolute(file)) throw new Error('Give the full path of the key file, for example ~/.ssh/id_ed25519.');
      let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch { throw new Error(`There is no readable file at ${file}.`); }
      if (!/PRIVATE KEY/.test(text)) throw new Error('That file is not a private key (it is the one without .pub).');
      conn.keyFile = file;
    }
    if (type === 'password') { if (!secret) throw new Error('Type the password of the user on that computer.'); conn.keyFile = this.keyFile; this.makeKey(); }

    if (trust) {
      const now = this.scan(conn);
      if (!now || now.fingerprint !== trust) throw new Error('The computer answered with a different identity than the one you were shown. Nothing was saved.');
      fs.mkdirSync(this.dir, { recursive: true }); fs.appendFileSync(this.knownFile, now.line + '\n');
    }
    const pub = type === 'password' ? this.makeKey() : '';
    const script = type === 'password'
      ? `umask 077; mkdir -p ~/.ssh; touch ~/.ssh/authorized_keys; grep -qxF '${pub}' ~/.ssh/authorized_keys || printf '\\n%s\\n' '${pub}' >> ~/.ssh/authorized_keys`
      : 'true';
    let r = await this.login(conn, script, type === 'password' ? String(secret) : undefined);
    // a Windows computer whose SSH shell has no /bin/bash: go through WSL
    if (!r.ok && type !== 'password' && !/Permission denied|Host key verification|IDENTIFICATION HAS CHANGED|Could not resolve|timed out|refused/i.test(r.err)) {
      const again = await this.login({ ...conn, windows: true }, script);
      if (again.ok) { conn.windows = true; r = again; }
    }
    if (!r.ok) {
      if (/REMOTE HOST IDENTIFICATION HAS CHANGED/.test(r.err)) throw new Error('The identity of this host is different from the one saved before. Do not continue unless you know it was reinstalled; then remove its old line from your known_hosts file.');
      if (/Host key verification failed/.test(r.err)) {
        const seen = this.scan(conn);
        if (seen) return { trust: { fingerprint: seen.fingerprint } };
      }
      const why = r.err.split('\n').filter(Boolean).pop() || 'no answer';
      if (type === 'password' && /Permission denied \((?![^)]*(password|keyboard-interactive))/.test(why)) throw new Error('This Mac does not accept password logins, only keys. Use an alias or a key file, or allow password login on that computer.');
      throw new Error(/Permission denied/.test(why)
        ? (type === 'password' ? 'The user name or password was refused.' : 'The computer refused the key. Check the user name and that this key is allowed there. A key with a passphrase must be loaded in ssh-agent first.')
        : `Could not connect: ${why}. Check that its SSH server is on (on a Mac: System Settings, General, Sharing, Remote Login).`);
    }
    if (type === 'password' && !(await this.login(conn, 'true')).ok) throw new Error('The key was added, but logging in with it still failed. Check that the computer allows key logins.');
    let system = await this.probe(conn);
    if (!system.ok || !['Linux', 'Darwin'].includes(system.os)) {
      const wsl = await this.findWsl(conn);
      if (wsl) {
        conn.wsl = wsl;
        system = await this.probe(conn);
        system.text = `Windows, WSL ${wsl}: ${system.text}`;
      } else if (!system.ok || conn.windows || /^(MINGW|MSYS|CYGWIN)/.test(system.os || '')) throw new Error('That is a Windows computer without a usable WSL Linux. Install one there (for example: wsl --install Ubuntu-24.04), then save it again.');
    }
    const id = this.label(conn);
    this.write([...this.list().filter((c) => c.id !== id), { id, conn, system: system.text }]);
    return { saved: true, id, label: id, system: system.text, installedKey: type === 'password' };
  }
}

// The loop bash runs: a token line, the block's lines, an end line. `eval` keeps variables and `cd` for the next block; the block's input
// is /dev/null so a program in it cannot eat the next block. Both streams get an end mark, so no late line is lost.
const BOOT = [
  'echo "@@PID@@$$"',
  'while IFS= read -r T; do',
  '  S=""; while IFS= read -r L; do [ "$L" = "@@EOF@@$T" ] && break; S="$S$L"$\'\\n\'; done',
  '  eval "$S" < /dev/null; C=$?',
  '  printf \'\\n@@END@@%s@@%d\\n\' "$T" "$C"; printf \'\\n@@END@@%s\\n\' "$T" >&2',
  'done',
].join('\n');

/** The bash twin of PsSession: one long-lived shell, one block at a time, on whatever `target` points at. */
export class BashShell {
  constructor(target) { this.target = target; this.proc = null; this.queue = Promise.resolve(); this.current = null; this.pid = 0; }
  get running() { return !!this.proc && this.proc.exitCode === null && !this.proc.killed; }

  start() {
    if (this.running) return;
    this.cfg = this.target.load();
    const proc = this.target.bash(this.cfg);
    this.proc = proc; this.buf = { out: '', err: '' };
    proc.stdout.on('data', (d) => this.#feed(proc, 'out', d));
    proc.stderr.on('data', (d) => this.#feed(proc, 'err', d));
    proc.on('error', (e) => { this.current?.onOut(e.message, 'err', false); this.#finish(proc, -1); });
    proc.on('close', () => this.#finish(proc, -1));
    proc.stdin.write(`${BOOT}\n`);
  }

  #feed(proc, stream, chunk) {
    if (proc !== this.proc) return;
    const b = this.buf;
    b[stream] += chunk;
    let m;
    while ((m = /\r*\n|\r+(?=[^\r\n])/.exec(b[stream]))) {
      const line = b[stream].slice(0, m.index);
      const replace = !m[0].endsWith('\n');
      b[stream] = b[stream].slice(m.index + m[0].length);
      if (line.startsWith('@@PID@@')) { this.pid = Number(line.slice(7)) || 0; continue; }
      const cur = this.current;
      if (!cur) continue;
      if (line.startsWith(`@@END@@${cur.token}`)) {
        if (stream === 'out') cur.code = Number(line.split('@@').pop());
        cur[stream === 'out' ? 'doneOut' : 'doneErr'] = true;
        if (cur.doneOut && cur.doneErr) this.#finish(proc, cur.code);
        continue;
      }
      // blank lines wait: the one just before an end mark is ours, not the program's
      if (!line) { cur.blank[stream] += 1; continue; }
      const emit = (text, redraw) => { if (!redraw) cur.lines += 1; if (cur.lines <= cur.maxLines) cur.onOut(text, stream, redraw); else if (cur.lines === cur.maxLines + 1) cur.onOut('... (output truncated here)', 'err', false); };
      for (; cur.blank[stream] > 0; cur.blank[stream] -= 1) emit('', false);
      emit(line, replace);
    }
  }

  #finish(proc, code) {
    const cur = this.current;
    if (!cur || proc !== this.proc) return;
    this.current = null;
    clearTimeout(cur.timer);
    cur.resolve({ code, ms: Date.now() - cur.started });
  }

  run(text, onOut, { timeoutMs = 0, maxLines = 4000 } = {}) {
    const job = () => new Promise((resolve) => {
      try { this.start(); } catch (e) { onOut(e.message, 'err', false); return resolve({ code: -1, ms: 0 }); }
      const token = crypto.randomBytes(6).toString('hex');
      this.current = { token, onOut, resolve, started: Date.now(), lines: 0, maxLines, code: 0, doneOut: false, doneErr: false, blank: { out: 0, err: 0 } };
      if (timeoutMs) this.current.timer = setTimeout(() => { onOut(`(stopped after ${Math.round(timeoutMs / 1000)} s)`, 'err'); this.kill(); }, timeoutMs);
      this.proc.stdin.write(`${token}\n${text}\n@@EOF@@${token}\n`);
    });
    const next = this.queue.then(job, job);
    this.queue = next.catch(() => {});
    return next;
  }

  /** Ends the shell and whatever it is running: over SSH, closing the connection alone would leave the program going on the Mac. */
  kill() {
    const proc = this.proc;
    if (!proc) return;
    if (this.pid && this.current) this.target.once(`pkill -P ${this.pid}; kill ${this.pid}`, { cfg: this.cfg });
    proc.stdin.end();
    this.#finish(proc, -1);
    this.proc = null; this.pid = 0;
    setTimeout(() => proc.kill(), 3000).unref();
  }
}
