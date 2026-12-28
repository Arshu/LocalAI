#!/usr/bin/env node
// helper.mjs: the workshop's local helper. It serves the lesson pages and runs lesson commands on THIS PC, inside the workspace.
//
//   node helper.mjs --workspace <dir> --site <dir> [--port 8765]
//
// Safety, by construction:
//   * it listens on 127.0.0.1 only (never 0.0.0.0, so no firewall prompt and nothing else on the network can reach it);
//   * every /api call needs the token the helper put in the page it served, and a Host/Origin of its own (no cross-site calls);
//   * the page never sends a command: it sends a block id, and the helper looks the command up in runs.json, which the build made
//     from the workshop text (so a page cannot make it run anything else);
//   * commands run with the workspace's `lab` folder as their working folder; the lessons' paths are rewritten to it (the Desktop is not used);
//   * a lesson's commands run only after the PC check passed for that lesson.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runDoctor } from './doctor.mjs';
import { PsSession } from './session.mjs';
import { resultFile } from './results.mjs';
import { MacTarget } from './mac.mjs';
import { SshBook } from './ssh.mjs';
import { NvTarget } from './nvidia.mjs';
import { AmdTarget } from './amd.mjs';
import { RunPod } from './runpod.mjs';
import { loadPods, addPod, removePod, choosePod, setMinutes } from './pods.mjs';
import { Results } from './speeds.mjs';
import { allModels, addModel, removeModel, chosenModel, chooseModel, withModel } from './models.mjs';
import { note, summary, billing } from './usage.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : dflt; };
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(arg('workspace', process.cwd()));
const SITE = path.resolve(arg('site', path.join(HERE, '..', 'site')));
const LAB = path.join(WORKSPACE, 'lab');
const LOCAL = path.join(WORKSPACE, '.local');
const RUNDIR = path.join(LOCAL, 'run');
const TOKEN = crypto.randomBytes(16).toString('hex');
const START_PORT = Number(arg('port', '8765'));

fs.mkdirSync(LAB, { recursive: true });
fs.mkdirSync(LOCAL, { recursive: true });

const book = new SshBook(LOCAL);
const mac = new MacTarget(LOCAL, book);
const runpod = new RunPod(LOCAL, book);
const nv = new NvTarget(LOCAL, book, runpod);
/** A step with `where` runs through that tab's target; the others run in PowerShell on this PC. */
const amd = new AmdTarget(LOCAL, book);
const targets = { mac, nv, amd };
const results = new Results(LOCAL, LAB);
const gpuName = (id) => String(lastDoctor()?.checks?.find((c) => c.id === id && c.status === 'ok')?.detail || '').split(',')[0];
/** The lesson tab of a step, from its id: s Common, 1-8 and l NVIDIA, i Intel, m Mac, a AMD, c Compare. */
const tabOf = (block) => (/^\d/.test(block) ? 'NVIDIA' : { s: 'Common', l: 'NVIDIA', i: 'Intel', m: 'Mac', a: 'AMD', c: 'Compare' }[block[0]] || 'Other');
let billedAt = 0, billedError = '';
/** Where a step runs, for the Analysis tab: this PC, or what its tab has chosen (with the pod, so its cost can be counted). */
function placeOf(entry) {
  const cfg = entry.where ? targets[entry.where]?.load() : null;
  if (!cfg || cfg.mode === 'local') return { place: 'This PC' };
  if (cfg.mode === 'runpod') return { place: 'RunPod', podId: runpod.load().pod?.id };
  return { place: `SSH: ${cfg.computer}` };
}
/** A speed step that ran elsewhere than this PC's PowerShell: note what it printed, for Compare. */
function noteSpeed(block, entry, lines) {
  if (!entry.where || !/measure-its-speed\.c2$/.test(block)) return;
  const cfg = targets[entry.where].load(), gpu = String(cfg?.notes?.[0] || '').split(',')[0];
  if (entry.where === 'mac') return results.add({ tab: 'Mac', model: chosenModel(LOCAL).name, backend: 'Metal', where: cfg.mode === 'local' ? 'This Mac' : `SSH: ${cfg.computer}`, gpu }, lines);
  if (entry.where === 'amd') return results.add({ tab: 'AMD', model: chosenModel(LOCAL).name, backend: 'Vulkan', where: cfg.mode === 'local' ? 'This computer' : `SSH: ${cfg.computer}`, gpu }, lines);
  results.add({ tab: 'NVIDIA', model: chosenModel(LOCAL).name, backend: 'CUDA', where: cfg.mode === 'local' ? 'This computer' : cfg.mode === 'runpod' ? 'RunPod' : `SSH: ${cfg.computer}`, gpu }, lines);
}
const sessions = new Map();
function session(id) {
  if (!sessions.has(id)) sessions.set(id, new PsSession({ id, cwd: LAB, runDir: RUNDIR }));
  return sessions.get(id);
}
const runsFile = () => path.join(SITE, 'runs.json');
const loadRuns = () => { try { return JSON.parse(fs.readFileSync(runsFile(), 'utf8')); } catch { return {}; } };
const evidenceFile = path.join(LOCAL, 'evidence.json');
const loadEvidence = () => { try { return JSON.parse(fs.readFileSync(evidenceFile, 'utf8')); } catch { return {}; } };
const saveEvidence = (e) => fs.writeFileSync(evidenceFile, JSON.stringify(e, null, 2));
const portOpen = (port) => new Promise((resolve) => { const s = net.connect({ host: '127.0.0.1', port }); const t = setTimeout(() => { s.destroy(); resolve(false); }, 1500); s.once('connect', () => { clearTimeout(t); s.destroy(); resolve(true); }); s.once('error', () => { clearTimeout(t); resolve(false); }); });

const urlOk = async (url) => { try { return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok; } catch { return false; } };

// ---- background programs a lesson starts and leaves running (the model server): started here, listed, and stopped from the page ----
// Only a program THIS helper started can be stopped by it; a port that is already taken is never "freed" by killing whatever holds it.
const bgs = new Map();
function bgStart(name, entry) {
  const cur = bgs.get(name);
  if (cur && cur.proc.exitCode === null) return { error: 'It is already running. Stop it first if you want to start it again.' };
  fs.mkdirSync(RUNDIR, { recursive: true });
  const logFile = path.join(RUNDIR, `bg-${name}.log`);
  const at = targets[entry.where];
  let proc;
  if (at) proc = at.background(entry.script);
  else {
    const file = path.join(RUNDIR, `bg-${name}.ps1`);
    fs.writeFileSync(file, '\uFEFF$ProgressPreference = "SilentlyContinue"\n' + resolve(entry.script), 'utf8');
    proc = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', file], { cwd: LAB, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  }
  const rec = { proc, at, lines: [], started: Date.now(), port: entry.readyPort || 0, url: entry.readyUrl || '', ready: false, code: null };
  const take = (d) => { for (const l of String(d).replace(/\r/g, '\n').split('\n')) if (l.trim()) { rec.lines.push(l); if (rec.lines.length > 300) rec.lines.shift(); } try { fs.appendFileSync(logFile, String(d)); } catch { /* the log is a convenience */ } };
  proc.stdout.on('data', take); proc.stderr.on('data', take);
  proc.on('exit', (c) => { rec.code = c; });
  bgs.set(name, rec);
  return { ok: true };
}
async function bgStatus() {
  const out = {};
  for (const [name, r] of bgs) {
    const running = r.proc.exitCode === null;
    // Ready means the program answers, not only that its port is open: a model server opens the port while the model is still loading.
    if (running && !r.ready) r.ready = r.at ? await r.at.urlOk(r.url) : (r.url ? await urlOk(r.url) : (r.port ? await portOpen(r.port) : false));
    if (!running) r.ready = false;
    out[name] = { running, ready: r.ready, port: r.port, url: r.url || '', code: r.stoppedByUser ? 0 : r.code, stoppedByUser: !!r.stoppedByUser, since: r.started, tail: r.lines.slice(-12) };
  }
  return out;
}
function bgStop(name) {
  const r = bgs.get(name);
  if (!r) return false;
  r.stoppedByUser = true;
  if (r.proc.exitCode === null && r.at) r.proc.stop();
  else if (r.proc.exitCode === null && r.proc.pid) spawnSync('taskkill', ['/PID', String(r.proc.pid), '/T', '/F'], { windowsHide: true });
  return true;
}

const doctorFile = path.join(LOCAL, 'doctor.json');
const lastDoctor = () => { try { return JSON.parse(fs.readFileSync(doctorFile, 'utf8')); } catch { return null; } };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };

/** The workshop's step with the chosen model in place of the one its text names. */
function modelled(entry) {
  if (!entry) return entry;
  const m = chosenModel(LOCAL);
  return { ...entry, script: withModel(entry.script, m), requires: (entry.requires || []).map((n) => ({ ...n, ...(n.file ? { file: withModel(n.file, m) } : {}), ...(n.say ? { say: withModel(n.say, m) } : {}) })) };
}

/** The learner's saved, edited version of a step replaces its script for this one run (the step's checks, limits and place still come from the workshop). */
function takeEdited(entry, text) {
  if (text == null) return { entry };
  if (typeof text !== 'string' || !text.trim() || text.length > 20000 || text.includes(' ')) return { error: 'The edited version of this step is not valid (empty, too long or binary). Restore it and try again.' };
  return { entry: { ...entry, script: text, edited: true } };
}

/** Why a step may not run yet, or ''. A Mac step needs the Mac check; the others need the PC check. */
function gate(entry) {
  if (entry.where === 'mac') return mac.load()?.ok ? '' : 'Check your Mac first: choose it in the box at the top of the Mac tab.';
  if (entry.where === 'nv') { const v = nv.view(); return v.ok && v.os === 'linux' ? '' : 'Choose where the Linux steps run: the box at the top of the NVIDIA tab.'; }
  if (entry.where === 'amd') return amd.load()?.ok ? '' : 'Check the computer first: choose it in the box at the top of the AMD tab.';
  const doctor = lastDoctor();
  if (!doctor) return 'Check your PC first (the "Check my PC" page): the lesson commands run only after it passed.';
  const lesson = doctor.lessons?.[entry.lesson];
  return lesson && !lesson.ok ? `This lesson is blocked by the PC check (${lesson.blockedBy.join(', ')}). Fix that first.` : '';
}

/** {{LAB}} and {{WORKSPACE}} in a lesson command become this PC's real folders. */
function resolve(text) {
  return text.replaceAll('{{LAB}}', LAB).replaceAll('{{WORKSPACE}}', WORKSPACE);
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((ok, bad) => {
    let s = '';
    req.on('data', (d) => { s += d; if (s.length > 1e6) { bad(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } });
  });
}

function sameOrigin(req, port) {
  const host = req.headers.host || '';
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return false;
  const origin = req.headers.origin;
  return !origin || origin === `http://127.0.0.1:${port}` || origin === `http://localhost:${port}`;
}

// the last run of record.mjs, as it says itself; one that was killed is not running
const recordFile = path.join(LOCAL, 'record.json');
const runningOn = (list) => list.some((t) => t.busy() || [...bgs.values()].some((r) => r.at === t && r.proc.exitCode === null));

function recording() {
  let r = {};
  try { r = JSON.parse(fs.readFileSync(recordFile, 'utf8')); } catch { return { running: false, line: '' }; }
  if (r.running && r.pid) { try { process.kill(r.pid, 0); } catch { r.running = false; r.line = 'the run stopped before its end'; } }
  return r;
}

// what Clear Recordings and Reset Cache remove: the runs' recordings, and what the lessons downloaded (never results, never outside these)
const RECORDINGS = ['la-verify', 'la-walkthrough'].map((d) => path.join(WORKSPACE, 'ArshuCaptures', d));
const MODULE = path.join(LAB, 'module-0');
const downloads = () => { try { return fs.readdirSync(MODULE).filter((f) => /\.(gguf|zip)(\..*)?$/i.test(f) || /^llama-(cuda|vulkan)$/.test(f)).map((f) => path.join(MODULE, f)); } catch { return []; } };
const sizeOf = (p) => { try { const s = fs.statSync(p); return s.isDirectory() ? fs.readdirSync(p).reduce((n, f) => n + sizeOf(path.join(p, f)), 0) : s.size; } catch { return 0; } };
const STORES = { recordings: () => RECORDINGS, cache: downloads };

/** Why nothing may be removed now, or '' when it may. */
function busy() {
  if (recording().running) return 'A verification run is going.';
  if ([...bgs.values()].some((r) => r.proc.exitCode === null)) return 'A model server is running: stop it first.';
  if ([...sessions.values()].some((s) => s.running) || mac.busy() || nv.busy() || amd.busy()) return 'A lesson step is running.';
  return '';
}

/** The tabs a walkthrough can play from here, and why the others cannot. A walkthrough never rents anything: RunPod needs a pod that is ready. */
function walkTabs() {
  const found = lastDoctor()?.tabs, win = process.platform === 'win32';
  const gpu = (ok, name) => !win ? [false, 'Needs a Windows PC.'] : !found ? [false, 'Run Check my PC first.'] : ok ? [true, `On this PC's ${name} GPU.`] : [false, `Check my PC found no usable ${name} GPU here.`];
  const tab = (id, title, [ok, why], more = {}) => ({ id, title, ok, why, ...more });
  const view = mac.view(), n = nv.view();
  const macs = view.computers.filter((c) => /^macOS/.test(c.system || '')).map((c) => ({ id: c.id, label: `SSH: ${c.id}` }));
  if (view.canLocal) macs.unshift({ id: 'local', label: 'Local' });
  const places = [];
  const a = amd.view();
  const amds = a.computers.filter((c) => /Radeon|AMD\/ATI|Instinct/i.test(c.system || '')).map((c) => ({ id: c.id, label: `SSH: ${c.id}` }));
  if (a.canLocal) amds.unshift({ id: 'local', label: 'Local' });
  if (win ? found?.nvidia : n.canLocal) places.push({ id: 'local', label: 'Local' });
  for (const c of n.computers) if (!/^macOS/.test(c.system || '')) places.push({ id: `ssh:${c.id}`, label: `SSH: ${c.id}` });
  if (n.runpod.pod?.ready) places.push({ id: 'runpod', label: 'RunPod pod' });
  const chosen = n.mode === 'ssh' ? `ssh:${n.computer}` : n.mode;
  return [
    tab('nvidia', 'NVIDIA (Local, SSH or RunPod)', places.length ? [true, n.runpod.pod ? 'Choose where to run it.' : 'Choose where to run it. RunPod appears once you have started a pod.'] : [false, win && !found ? 'Run Check my PC first, or save a Linux computer on Get set up.' : 'No NVIDIA GPU here: save a Linux computer on Get set up, or start a RunPod pod.'], { places, chosen }),
    tab('intel', 'Intel (Local)', gpu(found?.intel, 'Intel')),
    tab('mac', 'Mac (Local or SSH)', macs.length ? [true, view.canLocal ? 'On this Mac, or on a saved one.' : 'On a Mac saved on Get set up.'] : [false, 'Save a Mac on Get set up first.'], { places: macs, chosen: view.mode === 'ssh' ? view.computer : view.mode }),
    tab('amd', 'AMD (Local or SSH)', amds.length ? [true, 'On a Linux computer with an AMD GPU.'] : [false, 'Save a Linux computer with an AMD GPU on Get set up first.'], { places: amds, chosen: a.mode === 'ssh' ? a.computer : a.mode }),
    tab('compare', 'Compare', found?.compare ? [true, 'Needs NVIDIA (Local) and Intel ticked too, or their results from before.'] : [false, 'Needs both an NVIDIA and an Intel GPU on this PC.']),
  ];
}

/** Which lesson tabs the setup allows. A PC not checked yet counts as "may have the GPU". */
function lessonTabs() {
  const found = lastDoctor()?.tabs, win = process.platform === 'win32', view = mac.view(), n = nv.view();
  const has = (v) => !found || !!v;
  const linux = n.computers.filter((c) => !/^macOS/.test(c.system || ''));
  const macs = view.computers.filter((c) => /^macOS/.test(c.system || ''));
  const nvLocal = win ? has(found?.nvidia) : n.canLocal, intel = win && has(found?.intel);
  const ways = [nvLocal && 'this PC', linux.length && `SSH (${linux.map((c) => c.id).join(', ')})`, n.runpod.source && 'RunPod'].filter(Boolean);
  const macWays = [view.canLocal && 'this Mac', macs.length && `SSH (${macs.map((c) => c.id).join(', ')})`].filter(Boolean);
  const amds = [amd.view().canLocal && 'this computer', ...linux.filter((c) => /Radeon|AMD\/ATI|Instinct/i.test(c.system || '')).map((c) => `SSH (${c.id})`)].filter(Boolean);
  const measured = results.all({}).length;
  const tab = (id, title, ok, why) => ({ id, title, ok: !!ok, why });
  return [
    tab('nvidia', 'NVIDIA', ways.length, ways.length ? `Runs on ${ways.join(', ')}.` : 'No NVIDIA GPU on this PC. Save a Linux computer or add a RunPod key on Get set up.'),
    tab('intel', 'Intel', intel, intel ? "Runs on this PC." : win ? 'Check my PC found no Intel GPU here.' : 'Needs a Windows PC.'),
    tab('mac', 'Mac', macWays.length, macWays.length ? `Runs on ${macWays.join(', ')}.` : 'Save a Mac on Get set up first.'),
    tab('amd', 'AMD', amds.length, amds.length ? `Runs on ${amds.join(', ')}.` : 'Save a Linux computer with an AMD GPU on Get set up first.'),
    tab('common', 'Common', nvLocal || intel, nvLocal || intel ? 'For the Windows NVIDIA and Intel steps.' : 'Only the Windows NVIDIA and Intel steps need it.'),
    tab('compare', 'Compare', found?.compare || measured, found?.compare || measured ? 'Sets your results side by side.' : 'Nothing to compare yet: measure a speed first.'),
  ];
}

function staticFile(req, res, port) {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  if (rel.startsWith('/results/')) {
    if (!sameOrigin(req, port)) return send(res, 403, 'forbidden', 'text/plain');
    const r = resultFile(path.join(WORKSPACE, 'ArshuCaptures', 'la-verify'), rel.slice('/results/'.length));
    return send(res, r.status, r.body, r.contentType);
  }
  const file = path.resolve(SITE, '.' + rel);
  if (file !== SITE && !file.startsWith(SITE + path.sep)) return send(res, 403, 'forbidden', 'text/plain');
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'not found', 'text/plain');
  if (path.basename(file) === 'runs.json') return send(res, 404, 'not found', 'text/plain'); // the commands stay server-side
  const ext = path.extname(file).toLowerCase();
  let body = fs.readFileSync(file);
  if (ext === '.html') {
    body = Buffer.from(body.toString('utf8').replace('</head>', `<script>window.__HELPER=${JSON.stringify({ token: TOKEN })}</script></head>`), 'utf8');
  }
  send(res, 200, body, MIME[ext] || 'application/octet-stream');
}

async function api(req, res, port) {
  if (!sameOrigin(req, port)) return send(res, 403, { error: 'This page is not allowed to call the helper.' });
  if (req.headers['x-helper-token'] !== TOKEN) return send(res, 401, { error: 'Open the lesson from the workshop launcher: this page has no helper token.' });
  const url = new URL(req.url, 'http://x').pathname;

  if (url === '/api/state') {
    return send(res, 200, { helper: true, workspace: WORKSPACE, lab: LAB, platform: process.platform, mac: mac.view(), nvidia: nv.view(), amd: amd.view(), model: chosenModel(LOCAL), doctor: lastDoctor(), sessions: [...sessions].map(([id, s]) => ({ id, running: s.running })) });
  }
  if (url === '/api/doctor' && req.method === 'POST') {
    const result = await runDoctor({ workspace: WORKSPACE, model: chosenModel(LOCAL) });
    for (const row of await book.rows()) { result.checks.push(row); result.summary[row.status] += 1; }
    fs.writeFileSync(doctorFile, JSON.stringify(result, null, 2));
    return send(res, 200, result);
  }
  if (url === '/api/model') {
    if (req.method === 'POST') {
      const why = busy();
      if (why) return send(res, 409, { error: why });
      try {
        const body = await readBody(req);
        if (body.add) await addModel(LOCAL, body.add);
        else if (body.remove) removeModel(LOCAL, String(body.remove));
        else chooseModel(LOCAL, String(body.id));
      } catch (e) { return send(res, 400, { error: e.message }); }
      // a fresh shell forgets the old model, and the places checked for it are checked again for this one
      for (const s of sessions.values()) s.kill();
      sessions.clear(); mac.drop(); nv.drop(); amd.drop();
      for (const at of [mac, nv, amd]) {
        const c = at.load();
        if (c?.checked && c.mode !== 'runpod') await at.check(c).catch(() => {});
      }
    }
    return send(res, 200, { chosen: chosenModel(LOCAL).id, models: allModels(LOCAL) });
  }
  if (url === '/api/mac' && req.method === 'GET') return send(res, 200, mac.view());
  if (url === '/api/amd' && req.method === 'GET') return send(res, 200, amd.view());
  if (url === '/api/nvidia' && req.method === 'GET') return send(res, 200, nv.view());
  if (url === '/api/ssh' && req.method === 'GET') return send(res, 200, book.view());
  if (['/api/mac', '/api/nvidia', '/api/amd', '/api/ssh/connect', '/api/ssh/remove'].includes(url) && req.method === 'POST') {
    const at = url === '/api/mac' ? mac : url === '/api/nvidia' ? nv : url === '/api/amd' ? amd : null;
    if (runningOn(at ? [at] : [mac, nv, amd])) return send(res, 409, { error: 'Something is running there: stop it first.' });
    let computer = '';
    const began = Date.now(), logged = (ok) => { if (computer) note(LOCAL, { kind: 'ssh', computer, seconds: (Date.now() - began) / 1000, ok }); };
    try {
      const body = await readBody(req);
      if (at) return send(res, 200, await at.check(body));
      mac.drop(); nv.drop(); amd.drop();
      if (url === '/api/ssh/remove') return send(res, 200, book.remove(String(body.id)));
      computer = [body.user, body.host].filter(Boolean).join('@').slice(0, 80); // never the password
      const r = await book.connect(body);
      if (!r.trust) logged(true); // a question about the host's identity is not a connection yet
      return send(res, 200, r);
    } catch (e) { logged(false); return send(res, 400, { error: e.message }); }
  }
  if (url === '/api/pods') {
    if (req.method === 'POST') {
      try {
        const body = await readBody(req);
        if (body.add) addPod(LOCAL, body.add);
        else if (body.remove) removePod(LOCAL, String(body.remove));
        else if (body.minutes) setMinutes(LOCAL, Number(body.minutes));
        else choosePod(LOCAL, String(body.id));
      } catch (e) { return send(res, 400, { error: e.message }); }
    }
    return send(res, 200, loadPods(LOCAL));
  }
  if (url === '/api/runpod' && req.method === 'GET') {
    try { return send(res, 200, await runpod.refresh()); } catch (e) { return send(res, 200, { ...runpod.view(), error: e.message }); }
  }
  if (url === '/api/runpod/account' && req.method === 'GET') {
    try { return send(res, 200, { key: !!runpod.key(), pods: await runpod.account() }); } catch (e) { return send(res, 200, { key: true, pods: [], error: e.message }); }
  }
  if (url.startsWith('/api/runpod/') && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (url === '/api/runpod/key') return send(res, 200, await runpod.setKey(body.key));
      if (url === '/api/runpod/forget') return send(res, 200, runpod.forgetKey());
      if (url === '/api/runpod/offers') return send(res, 200, { offers: await runpod.offers() });
      if (url === '/api/runpod/plan') return send(res, 200, { plan: await runpod.plan(chosenModel(LOCAL)) });
      if (url === '/api/runpod/start') return send(res, 200, await runpod.start({ model: chosenModel(LOCAL), maxPerHr: Number(body.maxPerHr) }));
      if (url === '/api/runpod/remove') {
        if (nv.load()?.mode === 'runpod') { nv.drop(); for (const [name, r] of bgs) if (r.at === nv) bgStop(name); }
        return send(res, 200, await runpod.remove());
      }
    } catch (e) { return send(res, 400, { error: e.message }); }
  }
  if (url === '/api/usage') {
    // RunPod's billing is asked at most once a minute, or when the page's check button asks
    if (runpod.key() && (new URL(req.url, 'http://x').searchParams.has('fresh') || Date.now() - billedAt > 60000)) {
      billedAt = Date.now();
      try { await billing(LOCAL, (from, to) => runpod.billed(from, to)); billedError = ''; } catch (e) { billedError = e.message; }
    }
    return send(res, 200, { ...summary(LOCAL), billedError });
  }
  if (url === '/api/results') return send(res, 200, { rows: results.all({ nvidia: gpuName('gpu'), intel: gpuName('intelgpu') }) });
  if (url === '/api/tabs') return send(res, 200, { tabs: walkTabs(), lessons: lessonTabs() });
  if (url === '/api/record' && req.method === 'POST') {
    if (recording().running) return send(res, 409, { error: 'A run is already going.' });
    const { tabs, places, walkthrough } = await readBody(req);
    const can = walkTabs().filter((t) => t.ok), args = walkthrough === true ? ['--walkthrough'] : [];
    if (walkthrough !== true && tabs !== undefined) {
      const picked = can.filter((t) => Array.isArray(tabs) && tabs.includes(t.id));
      if (!picked.length) return send(res, 400, { error: 'Tick at least one tab that can run here.' });
      args.push('--tabs', picked.map((t) => t.id).join(','));
      for (const t of picked.filter((x) => x.places)) {
        const id = String(places?.[t.id] || '');
        if (!t.places.some((p) => p.id === id)) return send(res, 400, { error: `Choose where ${t.title} runs.` });
        if (t.id === 'nvidia' && picked.some((x) => x.id === 'compare') && id !== 'local') return send(res, 400, { error: 'Compare needs NVIDIA run on this PC (Local).' });
        args.push(t.id === 'mac' ? '--mac' : t.id === 'amd' ? '--amd' : '--nvidia', id);
      }
    }
    const log = fs.openSync(path.join(LOCAL, 'record.log'), 'w');
    fs.writeFileSync(recordFile, JSON.stringify({ running: true, line: 'starting' }));
    const child = spawn(process.execPath, [path.join(HERE, 'record.mjs'), ...args], { cwd: WORKSPACE, detached: true, windowsHide: true, stdio: ['ignore', log, log] });
    fs.writeFileSync(recordFile, JSON.stringify({ running: true, line: 'starting', pid: child.pid }));
    child.unref(); fs.closeSync(log);
    return send(res, 200, { ok: true });
  }
  if (url === '/api/record') return send(res, 200, recording());
  const store = /^\/api\/(recordings|cache)$/.exec(url)?.[1];
  if (store) {
    if (req.method === 'POST') {
      const why = busy();
      if (why) return send(res, 409, { error: why });
      if (store === 'cache') { for (const s of sessions.values()) s.kill(); sessions.clear(); }
      try { for (const p of STORES[store]()) fs.rmSync(p, { recursive: true, force: true }); } catch (e) { return send(res, 409, { error: 'Not everything could be removed: ' + e.message }); }
    }
    return send(res, 200, { size: STORES[store]().reduce((n, p) => n + sizeOf(p), 0) });
  }
  if (url === '/api/reset' && req.method === 'POST') {
    const { session: id = '1' } = await readBody(req);
    sessions.get(String(id))?.kill(); sessions.delete(String(id));
    mac.drop(); nv.drop(); amd.drop();
    return send(res, 200, { ok: true });
  }
  if (url === '/api/run' && req.method === 'POST') {
    const { block, script: edited } = await readBody(req);
    let entry = modelled(loadRuns()[block]);
    if (!entry) return send(res, 404, { error: 'That step cannot be run from here: copy it instead.' });
    const own = takeEdited(entry, edited); if (own.error) return send(res, 400, { error: own.error }); entry = own.entry;
    const at = targets[entry.where];
    const blocked = gate(entry);
    if (blocked) return send(res, 412, { error: blocked });
    for (const need of entry.requires || []) {
      if (need.url) { if (!(await (at ? at.urlOk(need.url) : urlOk(need.url)))) return send(res, 412, { error: need.say || `${need.url} does not answer yet. Start the earlier step and wait until it is ready.` }); continue; }
      if (need.port) { if (!(await portOpen(need.port))) return send(res, 412, { error: need.say || `Nothing is listening on port ${need.port} yet. Start the earlier step first.` }); continue; }
      const p = resolve(need.file);
      if (!fs.existsSync(p)) return send(res, 412, { error: need.say || `Not ready yet: ${p} does not exist. Do the earlier step first.` });
    }
    if (entry.where === 'server') return send(res, 400, { error: 'This workshop has Module 0 only: steps that run on a GPU server are not part of it.' });
    res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    const emit = (o) => res.write(JSON.stringify(o) + '\n');
    emit({ t: 'start', block, session: entry.session, cwd: at ? at.where() : LAB });
    if (entry.edited) emit({ t: 'out', s: 'Running your saved (edited) version of this step.', e: false });
    const s = at ? at.shell(String(entry.session ?? 1)) : session(String(entry.session ?? 1));
    const seen = [], began = Date.now(), place = placeOf(entry);
    const result = await s.run(at ? entry.script : resolve(entry.script), (line, stream, replace) => { if (!replace) { seen.push(line); if (seen.length > 400) seen.shift(); } emit({ t: 'out', s: line, e: stream === 'err', r: !!replace }); }, { timeoutMs: (entry.timeoutSec || 600) * 1000 });
    const ev = loadEvidence(); ev[block] = { ...(entry.edited ? { edited: true } : {}), code: result.code, at: new Date().toISOString(), text: seen.join('\n').slice(-24000) }; saveEvidence(ev);
    note(LOCAL, { kind: 'step', group: tabOf(block), ...place, block, seconds: (Date.now() - began) / 1000, ok: result.code === 0 });
    if (result.code === 0) noteSpeed(block, entry, seen);
    emit({ t: 'end', code: result.code, ms: result.ms });
    return res.end();
  }
  if (url === '/api/bg/start' && req.method === 'POST') {
    const { block, script: edited } = await readBody(req);
    let entry = modelled(loadRuns()[block]);
    if (!entry || !entry.background) return send(res, 404, { error: 'That step cannot be started from here: copy it instead.' });
    const own = takeEdited(entry, edited); if (own.error) return send(res, 400, { error: own.error }); entry = own.entry;
    const blocked = gate(entry);
    if (blocked) return send(res, 412, { error: blocked });
    for (const need of entry.requires || []) {
      if (need.port || need.url) continue;
      if (!fs.existsSync(resolve(need.file))) return send(res, 412, { error: need.say || `Not ready yet: ${resolve(need.file)} does not exist.` });
    }
    const up = bgs.get(entry.name)?.proc.exitCode === null;
    if (targets[entry.where] && !up && entry.readyUrl && await targets[entry.where].urlOk(entry.readyUrl)) return send(res, 409, { error: 'A server already answers on that port there. Stop it first: this helper will not stop a program it did not start.' });
    if (entry.readyPort && await portOpen(entry.readyPort) && !(bgs.get(entry.name)?.proc.exitCode === null)) return send(res, 409, { error: `Port ${entry.readyPort} is already in use by another program. Close it first: this helper will not stop a program it did not start.` });
    const r = bgStart(entry.name, entry);
    return send(res, r.error ? 409 : 200, r);
  }
  if (url === '/api/bg/status') return send(res, 200, await bgStatus());
  if (url === '/api/bg/stop' && req.method === 'POST') {
    const { name } = await readBody(req);
    return send(res, 200, { stopped: bgStop(String(name)) });
  }
  if (url === '/api/ran' && req.method === 'POST') {
    const { blocks } = await readBody(req); const ev = loadEvidence();
    return send(res, 200, Object.fromEntries((Array.isArray(blocks) ? blocks : []).map((b) => [String(b), !!ev[b] && ev[b].code === 0])));
  }
  if (url === '/api/evidence' && req.method === 'POST') {
    const { lesson } = await readBody(req);
    const rules = loadRuns()[`__evidence:${lesson}`] || [];
    const ev = loadEvidence();
    return send(res, 200, rules.map((r) => {
      if (!r.block) return { manual: true };
      const e = ev[r.block];
      if (!e) return { ok: false, why: 'Run that step here first.' };
      if (r.codeZero && e.code !== 0) return { ok: false, why: 'The step ran but reported a problem.' };
      const missing = (r.contains || []).filter((c) => !e.text.includes(c));
      return missing.length ? { ok: false, why: `The output does not show "${missing[0]}".` } : { ok: true, at: e.at };
    }));
  }
  return send(res, 404, { error: 'unknown call' });
}

function listen(port, attempt = 0) {
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    (p.startsWith('/api/') ? api(req, res, server.address().port) : Promise.resolve(staticFile(req, res, server.address().port)))
      .catch((e) => { try { send(res, 500, { error: String(e.message || e) }); } catch { /* connection gone */ } });
  });
  server.on('error', (e) => { if (e.code === 'EADDRINUSE' && attempt < 50) listen(port + 1, attempt + 1); else { console.error(`helper: ${e.message}`); process.exit(1); } });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}/`;
    fs.writeFileSync(path.join(LOCAL, 'helper.json'), JSON.stringify({ url, pid: process.pid, started: new Date().toISOString() }));
    // every pod on the account, noted and said even when no page is open, so a forgotten one is not left billing unseen
    const look = () => runpod.account().then((pods) => { for (const p of pods) console.log(`RunPod pod running: ${p.name}, started by ${p.startedBy}, $${p.perHr.toFixed(2)} an hour, for ${Math.round((Date.now() - p.since) / 60000)} min`); }).catch(() => {});
    look(); setInterval(look, 300000).unref();
    console.log(`workshop-helper ready: ${url}start.html   (workspace ${WORKSPACE}; lab ${LAB})`);
  });
  const stop = () => { mac.drop(); nv.drop(); amd.drop(); for (const s of sessions.values()) s.kill(); for (const name of bgs.keys()) bgStop(name); server.close(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}

listen(START_PORT);
