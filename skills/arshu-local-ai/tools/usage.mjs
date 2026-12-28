// usage.mjs: what the lessons used (.local/usage.jsonl, one JSON line per event, kept on this PC). This file is the same, byte for byte, in
// Local AI Learning and Edge AI Learning: change both together.
//
// Every line: { v: 1, at, skill, kind, ... }
//   pod      { id, name, gpu, count, perHr, limitMinutes }     a pod started here
//   pod-end  { id, end, estimated }                            it was removed (estimated: found gone, the time is the latest it can be)
//   seen     { id, name, startedBy, gpu, perHr, since }        a pod the account listed, whoever started it
//   bill     { id, amount, seconds, start }                    what RunPod billed for a pod, noted when new or larger
//   step     { podId?, group, place, block, seconds, ok }      a lesson step; group is the module or tab
//   ssh      { computer, seconds, ok }                         a connection to the learner's own computer (never a password)
// Two costs per pod: estimated (the hourly price x the time it existed) and billed (RunPod's own record, which it posts later).
import fs from 'node:fs';
import path from 'node:path';

const NAMES = { 'local-ai-learning': 'Local AI Learning', 'edge-ai-learning': 'Edge AI Learning' };
let skill = '';
export const setSkill = (name) => { skill = name; };
/** Which skill started a pod, from its name. */
export const startedBy = (name) => Object.entries(NAMES).find(([p]) => String(name || '').startsWith(p + '-'))?.[1] || 'Not a workshop';

const fileOf = (dir) => path.join(dir, 'usage.jsonl');
/** Never throws: a lesson or the removal of a pod must not fail because the log could not be written. */
export function note(dir, event) {
  try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(fileOf(dir), JSON.stringify({ v: 1, at: Date.now(), skill, ...event }) + '\n'); } catch { /* not logged */ }
}
const events = (dir) => {
  let text = '';
  try { text = fs.readFileSync(fileOf(dir), 'utf8'); } catch { return []; }
  return text.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
};

/** Notes each pod the account lists once, so a pod keeps its name and owner after it is gone. */
export function noteSeen(dir, pods) {
  const known = new Set(events(dir).filter((e) => e.kind === 'seen').map((e) => e.id));
  for (const p of pods) if (!known.has(p.id)) note(dir, { kind: 'seen', id: p.id, name: p.name, startedBy: p.startedBy, gpu: p.gpu, perHr: p.perHr, since: p.since });
}

export function summary(dir, now = Date.now()) {
  const here = new Map(), seen = new Map(), bills = new Map(), steps = new Map(), ssh = new Map();
  for (const e of events(dir)) {
    if (e.kind === 'pod') here.set(e.id, { ...e, limitMinutes: e.limitMinutes ?? e.minutes ?? 0, start: e.at, end: null, estimated: false, steps: 0, stepSeconds: 0 });
    else if (e.kind === 'pod-end') { const p = here.get(e.id); if (p && !p.end) Object.assign(p, { end: e.end || e.at, estimated: !!e.estimated }); }
    else if (e.kind === 'seen') seen.set(e.id, e);
    else if (e.kind === 'bill') bills.set(e.id, e);
    else if (e.kind === 'step') {
      const group = e.group || e.tab || e.lesson || '', place = e.place || (e.podId ? 'RunPod' : 'This PC'), key = group + '\n' + place;
      const s = steps.get(key) || { group, place, steps: 0, failed: 0, seconds: 0, cost: 0 };
      const p = here.get(e.podId);
      s.steps++; s.seconds += e.seconds; if (!e.ok) s.failed++;
      if (p) { p.steps++; p.stepSeconds += e.seconds; s.cost += (e.seconds / 3600) * p.perHr; }
      steps.set(key, s);
    } else if (e.kind === 'ssh') {
      const c = ssh.get(e.computer) || { computer: e.computer, connects: 0, failed: 0, seconds: 0, last: 0 };
      c.connects++; c.seconds += e.seconds; c.last = e.at; if (!e.ok) c.failed++;
      ssh.set(e.computer, c);
    }
  }
  // one row per pod: started here, seen on the account, or billed
  const rows = [...new Set([...here.keys(), ...seen.keys(), ...bills.keys()])].map((id) => {
    const p = here.get(id), s = seen.get(id), b = bills.get(id);
    const name = p?.name || s?.name || '';
    const row = {
      id, name, startedBy: s?.startedBy || (p ? NAMES[p.skill || skill] || '' : ''), here: !!p,
      gpu: p?.gpu || s?.gpu || '', count: p?.count || 1, perHr: p?.perHr ?? s?.perHr ?? null,
      start: p?.start || s?.since || b?.start || 0, limitMinutes: p?.limitMinutes || 0,
      running: !!p && !p.end, estimated: !!p?.estimated, seconds: null, cost: null,
      billed: b ? b.amount : null, billedSeconds: b ? b.seconds : 0, steps: p?.steps || 0, stepSeconds: p?.stepSeconds || 0,
    };
    row.upTo = row.limitMinutes ? (row.limitMinutes / 60) * row.perHr : null;
    if (p) { row.seconds = Math.max(0, ((p.end || now) - p.start) / 1000); row.cost = (row.seconds / 3600) * p.perHr; }
    return row;
  }).sort((a, b) => b.start - a.start);
  const mine = rows.filter((r) => r.here), month = rows.filter((r) => r.billed !== null && r.start > now - 31 * 86400e3);
  const sum = (a, k) => a.reduce((n, x) => n + (x[k] || 0), 0);
  return {
    pods: rows, steps: [...steps.values()].sort((a, b) => a.group.localeCompare(b.group) || a.place.localeCompare(b.place)), ssh: [...ssh.values()],
    total: {
      pods: mine.length, seconds: sum(mine, 'seconds'), cost: sum(mine, 'cost'), stepSeconds: sum(mine, 'stepSeconds'),
      billedPods: mine.filter((r) => r.billed !== null).length, billed: sum(mine, 'billed'),
      monthPods: month.length, monthBilled: sum(month, 'billed'), monthSeconds: sum(month, 'billedSeconds'),
    },
  };
}

/**
 * Asks RunPod what it billed and notes what is new or has grown. It asks about the last 30 days, and further back while a pod started here
 * still has no figure. `fetchBills(from, to)` returns a Map of pod id to { amount, seconds, start }. Bills arrive late and grow.
 */
export async function billing(dir, fetchBills, now = Date.now()) {
  const known = new Map(events(dir).filter((e) => e.kind === 'bill').map((e) => [e.id, e.amount]));
  const waiting = summary(dir, now).pods.filter((p) => p.here && p.billed === null).map((p) => p.start);
  const from = Math.floor(Math.min(now - 30 * 86400e3, ...waiting) / 3600e3) * 3600e3;
  for (const [id, b] of await fetchBills(from, now)) {
    // larger only: a pod at the edge of the window is reported in part
    if (!known.has(id) || b.amount > known.get(id) + 1e-6) note(dir, { kind: 'bill', id, amount: b.amount, seconds: b.seconds, start: b.start });
  }
}
