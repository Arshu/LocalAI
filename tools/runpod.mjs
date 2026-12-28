// runpod.mjs: a rented NVIDIA GPU pod for the NVIDIA tab. It costs money, so: a pod is started only after the learner has seen its price and
// confirmed, only one at a time, with a time limit that a separate process enforces even if the helper is closed, and only pods named by this
// workshop are ever removed. The API key is the RUNPOD_API_KEY variable, or one added on the Get set up page (kept in .local, never shown).
//
//   node runpod.mjs reap <.local folder> <pod id> <epoch seconds>     (started by the helper: removes that pod at that time)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planPod } from './pods.mjs';
import { note, noteSeen } from './usage.mjs';

const API = 'https://api.runpod.io/v2';
const PREFIX = 'local-ai-learning-';
const IMAGE = 'runpod/pytorch:1.0.2-cu1281-torch280-ubuntu2404';

/** Which skill started a pod, from its name. */
export const startedBy = (name) => [['local-ai-learning-', 'Local AI Learning'], ['edge-ai-learning-', 'Edge AI Learning']].find(([p]) => String(name || '').startsWith(p))?.[1] || 'Not a workshop';

export class RunPod {
  constructor(localDir, book) { this.dir = localDir; this.file = path.join(localDir, 'runpod.json'); this.book = book; this.fromUser = undefined; }
  load() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { return {}; } }
  save(data) { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(this.file, JSON.stringify(data, null, 2), { mode: 0o600 }); }
  envKey() {
    if (process.env.RUNPOD_API_KEY) return process.env.RUNPOD_API_KEY;
    if (process.platform !== 'win32') return '';
    if (this.fromUser === undefined) {
      const r = spawnSync('reg.exe', ['query', 'HKCU\\Environment', '/v', 'RUNPOD_API_KEY'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
      this.fromUser = /RUNPOD_API_KEY\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/m.exec(r.stdout || '')?.[1] || '';
    }
    return this.fromUser;
  }
  /** A key added on the page is the learner's explicit choice, so it comes before the variable. */
  key() { return this.load().key || this.envKey(); }
  source() { return this.load().key ? 'added' : this.envKey() ? 'env' : ''; }

  async api(method, p, body, key = this.key()) {
    if (!key) throw new Error('No RunPod API key: add one on the Get set up page, or set RUNPOD_API_KEY.');
    const r = await fetch(API + p, { method, headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
    const t = await r.text();
    let j = {}; try { j = t ? JSON.parse(t) : {}; } catch { j = { detail: t.slice(0, 200) }; }
    if (!r.ok) {
      const e = new Error(r.status === 401 || r.status === 403 ? 'RunPod refused the API key.' : r.status === 402 ? 'The RunPod balance is too low.' : `RunPod said ${r.status}: ${JSON.stringify(j.detail || j.error || j.message || j).split(key).join('<key>').slice(0, 250)}`);
      e.status = r.status; throw e;
    }
    return j;
  }
  async mine() { return ((await this.api('GET', '/pods')).pods || []).filter((x) => String(x.name || '').startsWith(PREFIX)); }

  /** Every pod on the account now, whoever started it. Read only: Remove the pod still removes this workshop's pods only. */
  async account() {
    if (!this.key()) return [];
    const pods = ((await this.api('GET', '/pods')).pods || []).map((x) => ({ id: x.id, name: String(x.name || ''), startedBy: startedBy(x.name), perHr: Number(x.cost) || 0, since: Date.parse(x.startedAt || x.createdAt) || 0 }));
    noteSeen(this.dir, pods);
    return pods;
  }

  /** What RunPod itself billed, per pod, over the last 30 days (free, read only). Records arrive some minutes after the use. */
  async billing() {
    if (!this.key()) return [];
    if (this.billed && Date.now() - this.billed.at < 60000) return this.billed.pods;
    const pods = new Map();
    for (const x of (await this.api('GET', '/billing/pods?bucketSize=day&lastN=30')).records || []) {
      const p = pods.get(x.podId) || { id: x.podId, day: x.startTime, usd: 0, seconds: 0 };
      p.usd += Number(x.totalAmount) || 0; p.seconds += (Number(x.timeBilledMs) || 0) / 1000;
      if (x.startTime < p.day) p.day = x.startTime;
      pods.set(x.podId, p);
    }
    this.billed = { at: Date.now(), pods: [...pods.values()].sort((a, b) => b.day.localeCompare(a.day)) };
    return this.billed.pods;
  }

  /** The key works (a free, read-only call). Adds it when one is given. */
  async setKey(key) {
    const given = String(key || '').trim();
    if (given && !/^[A-Za-z0-9_-]{10,200}$/.test(given)) throw new Error('That does not look like a RunPod API key.');
    await this.api('GET', '/pods', null, given || this.key());
    if (given) this.save({ ...this.load(), key: given });
    return this.view();
  }
  forgetKey() { const d = this.load(); if (d.pod) throw new Error('Remove the pod first: the key is needed to remove it.'); delete d.key; this.save(d); return this.view(); }

  /** What the page may see: never the key. */
  view() {
    const p = this.load().pod;
    return { source: this.source(), pod: p ? { id: p.id, gpu: p.gpu, perHr: p.perHr, until: p.until, ready: !!p.conn } : null };
  }
  ready() { return !!this.load().pod?.conn; }
  conn() {
    const p = this.load().pod;
    if (!p) throw new Error('No pod is running: start one in the box at the top of the NVIDIA tab.');
    if (!p.conn) throw new Error('The pod is still starting. Wait until it says ready.');
    return p.conn;
  }

  /** NVIDIA GPUs that can be rented now with a new enough CUDA, cheapest first; the price is for one. Rents nothing. */
  async offers() {
    const all = (await this.api('GET', '/catalog/gpus?include=AVAILABILITY&product=POD')).gpus || [];
    return all.filter((g) => g.manufacturer === 'NVIDIA' && g.secure && g.price?.secure > 0 && g.availability !== 'NONE' && g.memory >= 8
      && (g.cudaVersions || []).some((c) => c.available && parseFloat(c.version) >= 12.8))
      .sort((a, b) => a.price.secure - b.price.secure).map((g) => ({ id: g.id, name: g.name, memory: g.memory, perHr: g.price.secure }));
  }

  /** What Start a pod would rent now, for the pod chosen on Get set up and this model. Rents nothing. */
  async plan(model) { return planPod(this.dir, await this.offers(), model); }

  /** Rents one pod. The caller has shown the price (maxPerHr) and the learner has confirmed. */
  async start({ model, maxPerHr }) {
    if (this.load().pod) throw new Error('A pod is already running. Remove it first.');
    const plan = await this.plan(model);
    if (plan.problem) throw new Error(plan.problem);
    if (!(plan.perHr <= maxPerHr + 0.001)) throw new Error(`The price is now $${plan.perHr.toFixed(2)} an hour. Look at it again.`);
    const left = await this.mine();
    if (left.length) throw new Error(`A pod of this workshop already exists on the account (${left.map((x) => x.id).join(', ')}). Press Remove the pod first.`);
    const publicKey = this.book.makeKey();
    fs.rmSync(path.join(this.dir, 'pod_known_hosts'), { force: true });
    const until = Date.now() + plan.minutes * 60000;
    const pod = await this.api('POST', '/pods', { name: `${PREFIX}${until.toString(36)}`, image: IMAGE, cloud: 'SECURE', gpu: { id: plan.gpu, count: plan.count, minCudaVersion: '12.8' }, ports: ['22/tcp'], env: { PUBLIC_KEY: publicKey }, disk: Math.max(30, Math.ceil(model.gib) + 20) });
    // saved at once, so it can be removed whatever happens next
    this.save({ ...this.load(), pod: { id: pod.id, gpu: plan.count > 1 ? `${plan.count} x ${plan.gpuName}` : plan.gpuName, perHr: plan.perHr, until } });
    note(this.dir, { kind: 'pod', id: pod.id, name: `${PREFIX}${until.toString(36)}`, gpu: plan.count > 1 ? `${plan.count} x ${plan.gpuName}` : plan.gpuName, perHr: plan.perHr });
    spawn(process.execPath, [fileURLToPath(import.meta.url), 'reap', this.dir, pod.id, String(Math.floor(until / 1000))], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
    return this.view();
  }

  /** Follows the pod: notes its SSH address once it has one, forgets it once it is gone, removes it after its time. */
  async refresh() {
    const p = this.load().pod;
    if (!p) return this.view();
    if (Date.now() > p.until) return this.remove();
    let pod;
    try { pod = await this.api('GET', `/pods/${encodeURIComponent(p.id)}`); } catch (e) { if (e.status !== 404) throw e; this.clear(Math.min(Date.now(), p.until), true); return this.view(); }
    const ssh = pod.ssh?.direct;
    if (ssh?.host && ssh.port && !p.conn) {
      const conn = { type: 'key', pod: true, host: ssh.host, port: Number(ssh.port), user: ssh.username || 'root', keyFile: this.book.keyFile };
      // the address shows before sshd answers: ready means a command ran
      if ((await this.book.once(conn, 'true', 15000)).code === 0) this.save({ ...this.load(), pod: { ...p, conn } });
    }
    return this.view();
  }
  clear(end = Date.now(), estimated = false) {
    const d = this.load();
    if (d.pod) note(this.dir, { kind: 'pod-end', id: d.pod.id, end, estimated });
    delete d.pod; this.save(d);
  }

  /** Terminates every pod of this workshop on the account, and only those. */
  async remove() {
    for (const x of await this.mine()) await this.api('DELETE', `/pods/${encodeURIComponent(x.id)}`).catch((e) => { if (e.status !== 404) throw e; });
    const left = await this.mine();
    if (left.length) throw new Error(`RunPod still lists ${left.map((x) => x.id).join(', ')}. Check the RunPod console.`);
    this.clear();
    return this.view();
  }
}

// the watchdog: its own process, so closing the helper does not leave a pod running past its time
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === 'reap') {
  const [dir, id, at] = process.argv.slice(3);
  const pod = new RunPod(dir, null);
  const tick = async () => {
    if (pod.load().pod?.id !== id) process.exit(0);
    if (Date.now() / 1000 >= Number(at)) { try { await pod.remove(); process.exit(0); } catch { /* try again next tick */ } }
  };
  setInterval(tick, 30000);
}
