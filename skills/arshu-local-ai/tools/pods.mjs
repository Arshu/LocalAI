// pods.mjs: which RunPod pod the NVIDIA tab rents (.local/pods.json). "auto" is the cheapest one that holds the chosen model; the learner's
// own pods name a GPU, how many, for how long and the most to pay. Nothing here talks to RunPod or rents anything.
import fs from 'node:fs';
import path from 'node:path';

export const MINUTES = [30, 60, 120];
export const COUNTS = [1, 2, 4, 8];

const fileOf = (dir) => path.join(dir, 'pods.json');
export function loadPods(dir) {
  let d = {};
  try { d = JSON.parse(fs.readFileSync(fileOf(dir), 'utf8')); } catch { /* nothing saved: the default */ }
  const own = Array.isArray(d.own) ? d.own : [];
  return { chosen: own.some((p) => p.id === d.chosen) ? d.chosen : 'auto', minutes: MINUTES.includes(d.minutes) ? d.minutes : 60, own };
}
const save = (dir, data) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(fileOf(dir), JSON.stringify(data, null, 2)); };

export function choosePod(dir, id) {
  const d = loadPods(dir);
  if (id !== 'auto' && !d.own.some((p) => p.id === id)) throw new Error('Choose one of the listed pods.');
  save(dir, { ...d, chosen: id });
}
export function setMinutes(dir, minutes) {
  if (!MINUTES.includes(minutes)) throw new Error('Choose how long the pod may live.');
  save(dir, { ...loadPods(dir), minutes });
}
export function addPod(dir, pod) {
  const d = loadPods(dir);
  const name = String(pod?.name || '').trim(), gpu = String(pod?.gpu || '').trim(), gpuName = String(pod?.gpuName || '').trim();
  const count = Number(pod?.count), minutes = Number(pod?.minutes), maxPerHr = Number(pod?.maxPerHr);
  if (!name || name.length > 40) throw new Error('Give the pod a name of up to 40 characters.');
  if (!gpu || gpu.length > 100) throw new Error('Pick a GPU from the list.');
  if (!COUNTS.includes(count)) throw new Error('Choose how many GPUs.');
  if (!MINUTES.includes(minutes)) throw new Error('Choose how long the pod may live.');
  if (!(maxPerHr > 0 && maxPerHr <= 200)) throw new Error('Give the most you will pay an hour, in dollars.');
  if (d.own.some((p) => p.name === name)) throw new Error(`A pod named ${name} is already in the list.`);
  const id = `pod:${Date.now().toString(36)}`;
  save(dir, { ...d, own: [...d.own, { id, name, gpu, gpuName: gpuName.slice(0, 60) || gpu, count, minutes, maxPerHr }] });
}
export function removePod(dir, id) {
  const d = loadPods(dir);
  save(dir, { ...d, chosen: d.chosen === id ? 'auto' : d.chosen, own: d.own.filter((p) => p.id !== id) });
}

/** What would be rented now, from RunPod's offers (cheapest first). `problem` says why nothing may be rented; it is never swapped for another. */
export function planPod(dir, offers, model) {
  const d = loadPods(dir), mine = d.own.find((p) => p.id === d.chosen);
  if (!mine) {
    const o = offers.find((x) => x.memory >= model.podGb);
    if (!o) return { name: 'Cheapest that fits', minutes: d.minutes, problem: `No single GPU of ${model.podGb} GB or more is free now. Try later, or save a pod with more GPUs on Get set up.` };
    return { name: 'Cheapest that fits', gpu: o.id, gpuName: o.name, count: 1, memory: o.memory, minutes: d.minutes, perHr: o.perHr, problem: '' };
  }
  const o = offers.find((x) => x.id === mine.gpu);
  const plan = { name: mine.name, gpu: mine.gpu, gpuName: mine.gpuName, count: mine.count, minutes: mine.minutes, problem: '' };
  if (!o) return { ...plan, problem: `${mine.gpuName} is not free now. Try later, or choose another pod on Get set up.` };
  plan.memory = o.memory * mine.count;
  plan.perHr = o.perHr * mine.count;
  if (plan.perHr > mine.maxPerHr + 0.001) plan.problem = `It costs $${plan.perHr.toFixed(2)} an hour now, above your limit of $${mine.maxPerHr.toFixed(2)}.`;
  else if (plan.memory < model.podGb) plan.problem = `${model.name} needs ${model.podGb} GB of GPU memory and this pod has ${plan.memory} GB.`;
  return plan;
}
