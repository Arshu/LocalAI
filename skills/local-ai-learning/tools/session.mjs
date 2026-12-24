// session.mjs: a long-lived PowerShell, driven one block at a time.
//
// The lessons assume ONE PowerShell window: `$Model = ...` in one step is used by the next, and `cd` stays. A session keeps one
// powershell.exe alive and runs each block in it, so that holds here too. A block is written to a file and dot-sourced, so what it
// defines stays in the session (a fresh process per block would forget it).
//
// Output: stdout and stderr are streamed as they come (a native program like llama-cli logs on stderr; PowerShell would dress that
// up as an error record if the two were merged inside it). The end of a block is marked on BOTH streams so no late line is lost.
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// PowerShell 7 passes its own module path on to every program it starts. Windows PowerShell 5.1 (powershell.exe, used here) would then
// load PowerShell 7's modules, and Expand-Archive fails. Without the variable it builds its own path.
delete process.env.PSModulePath;

const BOOT = String.raw`
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Console]::InputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8
$ProgressPreference = 'SilentlyContinue'
$ErrorView = 'ConciseView'
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $bar = $line.IndexOf('|')
  $token = $line.Substring(0, $bar)
  $file = $line.Substring($bar + 1)
  $global:LASTEXITCODE = 0
  $ok = $true
  $errorsBefore = $Error.Count
  try { . $file | Out-Host } catch { $ok = $false; [Console]::Error.WriteLine($_.Exception.Message) }
  # A PowerShell command that failed adds to $Error (a native program's stderr text does not): that is how a block is told to have failed.
  if ($Error.Count -gt $errorsBefore) { $ok = $false }
  $code = if ($LASTEXITCODE -ne 0) { $LASTEXITCODE } elseif (-not $ok) { 1 } else { 0 }
  [Console]::Out.WriteLine("@@END@@" + $token + "@@" + $code)
  [Console]::Out.Flush()
  [Console]::Error.WriteLine("@@END@@" + $token)
  [Console]::Error.Flush()
}
`;

const POSITION_NOISE = [/^At [A-Za-z]:\\.*\.ps1:\d+ char:\d+/, /^\s*\+ /, /^\s*\+ ~+/, /^\s*\+ (CategoryInfo|FullyQualifiedErrorId)/];

export class PsSession {
  constructor({ id, cwd, runDir }) {
    this.id = id; this.cwd = cwd; this.runDir = runDir;
    this.proc = null; this.queue = Promise.resolve(); this.current = null; this.count = 0;
  }

  get running() { return !!this.proc && this.proc.exitCode === null && !this.proc.killed; }

  start() {
    if (this.running) return;
    fs.mkdirSync(this.runDir, { recursive: true });
    fs.mkdirSync(this.cwd, { recursive: true });
    const boot = path.join(this.runDir, `boot-${this.id}.ps1`);
    fs.writeFileSync(boot, '﻿' + BOOT, 'utf8');
    this.proc = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', boot],
      { cwd: this.cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc.stdout.setEncoding('utf8'); this.proc.stderr.setEncoding('utf8');
    this.buf = { out: '', err: '' };
    this.proc.stdout.on('data', (d) => this.#feed('out', d));
    this.proc.stderr.on('data', (d) => this.#feed('err', d));
    this.proc.on('exit', () => { this.#finish({ code: -1, ended: true }); });
  }

  #feed(stream, chunk) {
    const b = this.buf;
    b[stream] += chunk;
    let m;
    // A line ends at \n, with any \r before it (\r\r\n too: a script that split text on `n alone prints each piece with its \r kept);
    // \r followed by more text is a program redrawing its progress line (curl does), passed on as "replace the last line".
    // \r at the end of what has arrived waits for the next chunk, which says which of the two it is.
    while ((m = /\r*\n|\r+(?=[^\r\n])/.exec(b[stream]))) {
      const line = b[stream].slice(0, m.index);
      const replace = !m[0].endsWith('\n');
      b[stream] = b[stream].slice(m.index + m[0].length);
      const cur = this.current;
      if (!cur) continue;
      const mark = `@@END@@${cur.token}`;
      if (line.startsWith(mark)) {
        if (stream === 'out') cur.code = Number(line.split('@@').pop());
        cur[stream === 'out' ? 'doneOut' : 'doneErr'] = true;
        if (cur.doneOut && cur.doneErr) this.#finish({ code: cur.code });
      } else if (stream === 'err' && POSITION_NOISE.some((re) => re.test(line))) {
        continue; // where in our temporary script PowerShell found the error: no help to a learner
      } else {
        cur.lines += 1;
        if (replace) cur.lines -= 1; // a redraw is not a new line
        if (cur.lines <= cur.maxLines) cur.onOut(line, stream, replace);
        else if (cur.lines === cur.maxLines + 1) cur.onOut('... (output truncated here)', 'err', false);
      }
    }
  }

  #finish(result) {
    const cur = this.current;
    if (!cur) return;
    this.current = null;
    clearTimeout(cur.timer);
    cur.resolve({ ...result, ms: Date.now() - cur.started });
  }

  /** Runs a script text in the session; resolves {code, ms}. One block at a time: later ones wait. */
  run(text, onOut, { timeoutMs = 0, maxLines = 4000 } = {}) {
    const job = () => new Promise((resolve) => {
      this.start();
      const token = crypto.randomBytes(6).toString('hex');
      const file = path.join(this.runDir, `${this.id}-${++this.count}.ps1`);
      fs.writeFileSync(file, '﻿' + text, 'utf8');
      this.current = { token, onOut, resolve, started: Date.now(), lines: 0, maxLines, code: 0, doneOut: false, doneErr: false };
      if (timeoutMs) this.current.timer = setTimeout(() => { onOut(`(stopped after ${Math.round(timeoutMs / 1000)} s)`, 'err'); this.kill(); }, timeoutMs);
      this.proc.stdin.write(`${token}|${file}\n`);
    });
    const next = this.queue.then(job, job);
    this.queue = next.catch(() => {});
    return next;
  }

  kill() {
    if (this.proc && this.proc.pid) spawnSync('taskkill', ['/PID', String(this.proc.pid), '/T', '/F'], { windowsHide: true });
    this.proc = null;
  }
}
