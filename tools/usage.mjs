// usage.mjs: what the lessons used (.local/usage.jsonl, one line per event, kept on this PC). RunPod pods from start to removal, lesson
// steps wherever they ran, and connections to the learner's own SSH computers. Costs are estimates: the hourly price shown at rent time x time.
import fs from 'node:fs';
import path from 'node:path';

const fileOf = (dir) => path.join(dir, 'usage.jsonl');
/** Never throws: a lesson or the removal of a pod must not fail because the log could not be written. */
export function note(dir, event) {
  try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(fileOf(dir), JSON.stringify({ at: Date.now(), ...event }) + '\n'); } catch { /* not logged */ }
}
const events = (dir) => {
  let text = '';
  try { text = fs.readFileSync(fileOf(dir), 'utf8'); } catch { return []; }
  return text.split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : []; } catch { return []; } });
};

/** The lesson tab of a step, from its id: s Common, 1-8 and l NVIDIA, i Intel, m Mac, a AMD, c Compare. */
export const tabOf = (block) => (/^\d/.test(block) ? 'NVIDIA' : { s: 'Common', l: 'NVIDIA', i: 'Intel', m: 'Mac', a: 'AMD', c: 'Compare' }[block[0]] || 'Other');

/** Notes each pod the account lists, whoever started it, once: so a billed pod keeps its name and owner after it is gone. */
export function noteSeen(dir, pods) {
  const known = new Set(events(dir).filter((e) => e.kind === 'seen').map((e) => e.id));
  for (const p of pods) if (!known.has(p.id)) note(dir, { kind: 'seen', id: p.id, name: p.name, startedBy: p.startedBy, perHr: p.perHr, since: p.since });
}
export const seenPods = (dir) => new Map(events(dir).filter((e) => e.kind === 'seen').map((e) => [e.id, e]));

export function summary(dir, now = Date.now()) {
  const pods = new Map(), tabs = new Map(), ssh = new Map();
  for (const e of events(dir)) {
    if (e.kind === 'pod') pods.set(e.id, { id: e.id, name: e.name || '', gpu: e.gpu, perHr: e.perHr, start: e.at, end: null, estimated: false, steps: 0, stepSeconds: 0 });
    else if (e.kind === 'pod-end') { const p = pods.get(e.id); if (p && !p.end) Object.assign(p, { end: e.end || e.at, estimated: !!e.estimated }); }
    else if (e.kind === 'step') {
      const key = `${e.tab}\n${e.place}`;
      const t = tabs.get(key) || { tab: e.tab, place: e.place, steps: 0, failed: 0, seconds: 0, cost: 0 };
      const p = pods.get(e.podId);
      t.steps++; t.seconds += e.seconds; if (!e.ok) t.failed++;
      if (p) { p.steps++; p.stepSeconds += e.seconds; t.cost += (e.seconds / 3600) * p.perHr; }
      tabs.set(key, t);
    } else if (e.kind === 'ssh') {
      const c = ssh.get(e.computer) || { computer: e.computer, connects: 0, failed: 0, seconds: 0, last: 0 };
      c.connects++; c.seconds += e.seconds; c.last = e.at; if (!e.ok) c.failed++;
      ssh.set(e.computer, c);
    }
  }
  const list = [...pods.values()].map((p) => { const seconds = Math.max(0, ((p.end || now) - p.start) / 1000); return { ...p, running: !p.end, seconds, cost: (seconds / 3600) * p.perHr }; }).reverse();
  const sum = (a, k) => a.reduce((n, x) => n + x[k], 0);
  return {
    pods: list, tabs: [...tabs.values()].sort((a, b) => a.tab.localeCompare(b.tab) || a.place.localeCompare(b.place)), ssh: [...ssh.values()],
    total: { pods: list.length, seconds: sum(list, 'seconds'), cost: sum(list, 'cost'), stepSeconds: sum(list, 'stepSeconds') },
  };
}

/** Puts RunPod's own figures beside the pods of this log. A billed pod that is not in the log keeps an unknown owner. */
export function withBilling(u, bill, skill, seen = new Map()) {
  const byId = new Map(bill.map((b) => [b.id, b])), mine = new Set(u.pods.map((p) => p.id));
  return {
    ...u,
    pods: u.pods.map((p) => ({ ...p, billed: byId.get(p.id) || null })),
    bill: bill.map((b) => ({ ...b, name: seen.get(b.id)?.name || '', startedBy: seen.get(b.id)?.startedBy || (mine.has(b.id) ? skill : '') })),
  };
}
