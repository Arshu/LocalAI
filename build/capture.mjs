#!/usr/bin/env node
// capture.mjs: keeps what recorded runs printed, for the website's simulated Run buttons. Reads .local/evidence.json (and
// doctor.json, results.json when there are) and writes build/replay.json with personal details replaced. A step captured
// before and not run since keeps its entry. It stops with an error if a personal detail is left.
// This file is the same, byte for byte, in Local AI Learning and Edge AI Learning: change both together.
//
//   node build/capture.mjs     then  npm run build
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'replay.json');
const read = (file, dflt) => { try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { if (e.code === 'ENOENT') return dflt; throw e; } };
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const runs = read(path.join(ROOT, 'site', 'runs.json'), null);
if (!runs) { console.error('site/runs.json is missing: run `npm run build` first.'); process.exit(1); }
const evidence = read(path.join(ROOT, '.local', 'evidence.json'), {});
const doctor = read(path.join(ROOT, '.local', 'doctor.json'), null);
const results = read(path.join(ROOT, '.local', 'results.json'), null);
const old = read(OUT, { steps: {} });

// names that identify this PC, its user and the computers saved for SSH
const ssh = read(path.join(ROOT, '.local', 'ssh.json'), {});
const hosts = [...JSON.stringify(ssh).matchAll(/"(?:id|host|user|alias)":"([^"]+)"/g)].map((m) => m[1]);
const secretNames = [...new Set([os.userInfo().username, os.hostname(), doctor?.host, ...hosts].filter((x) => x && x.length > 2 && x !== 'root'))];

function clean(text) {
  let s = String(text);
  // the workspace folder, however it was named when the run was made
  s = s.replace(/[A-Za-z]:\\[^\r\n"']*?\\(?:arshu-)?(?:local|edge)-ai(?:-learning)?(?=\\|\b)/gi, '<workspace>');
  s = s.replace(/([A-Za-z]:\\Users\\)[^\\\r\n"']+/g, '$1you').replace(/(\/(?:home|Users)\/)[\w.-]+/g, '$1you');
  s = s.replace(/GPU-[0-9a-f]{8}-[0-9a-f-]{20,}/gi, 'GPU-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx');
  for (const name of secretNames) s = s.replace(new RegExp(`(?<![A-Za-z0-9])${escape(name)}(?![A-Za-z0-9])`, 'gi'), 'you');
  return s;
}

const steps = { ...old.steps };
for (const [id, v] of Object.entries(evidence)) {
  if (!runs[id] || v.code !== 0 || v.edited) continue;
  steps[id] = { at: v.at.slice(0, 10), text: clean(v.text) };
}
for (const id of Object.keys(steps)) if (!runs[id]) delete steps[id];

const out = { steps: Object.fromEntries(Object.entries(steps).sort(([a], [b]) => (a < b ? -1 : 1))) };
if (doctor) {
  // the checks of computers saved over SSH name them: a fresh download has none, so the website shows none
  const checks = doctor.checks.filter((c) => !c.id.startsWith('ssh:')).map((c) => ({ ...c, detail: clean(c.detail), fix: clean(c.fix || '') }));
  const count = (status) => checks.filter((c) => c.status === status).length;
  const tabs = Object.fromEntries(Object.entries(doctor.tabs || {}).filter(([, v]) => typeof v === 'boolean'));
  out.doctor = { at: doctor.when.slice(0, 10), summary: { ok: count('ok'), warn: count('warn'), fail: count('fail') }, lessons: doctor.lessons, tabs, lab: '<workspace>\\lab', checks };
} else if (old.doctor) out.doctor = old.doctor;
const rows = results?.map?.((r) => ({ ...r, where: r.where.startsWith('SSH:') ? 'Another computer, over SSH' : r.where, gpu: clean(r.gpu), at: r.at.slice(0, 10) }));
if (rows || old.results) out.results = rows || old.results;

// GPU prices for the website's simulated pod: a free read of RunPod's catalogue with this computer's key, kept when there is none
const { RunPod } = await import('../tools/runpod.mjs');
const { SshBook } = await import('../tools/ssh.mjs');
const local = path.join(ROOT, '.local'), runpod = new RunPod(local, new SshBook(local));
// the list changes by the minute, so a recorded one is kept unless --prices asks for today's
if (runpod.view().source && (!old.offers || process.argv.includes('--prices'))) out.offers = { at: new Date().toISOString().slice(0, 10), list: (await runpod.offers()).map(({ id, name, memory, perHr }) => ({ id, name, memory, perHr })) };
else if (old.offers) out.offers = old.offers;

const text = JSON.stringify(out, null, 1) + '\n';
const left = secretNames.filter((n) => new RegExp(`(?<![A-Za-z0-9])${escape(n)}(?![A-Za-z0-9])`, 'i').test(text));
if (/(?:hf_|rpa_|sk-)[A-Za-z0-9]{16,}/.test(text)) left.push('an API key');
if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(text)) left.push('an e-mail address');
if (left.length) { console.error(`replay.json not written, personal details are left: ${left.length} (${left.map((x) => x.slice(0, 2) + '...').join(', ')})`); process.exit(1); }
fs.writeFileSync(OUT, text);
const runnable = Object.keys(runs).filter((k) => !k.startsWith('__'));
console.log(`Wrote build/replay.json: ${Object.keys(out.steps).length} of ${runnable.length} runnable steps captured.`);
