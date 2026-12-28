// models.mjs: the models the lesson can use, the learner's own ones, and the choice (.local/model.json). The lesson's text is written for the
// default; a step that runs gets the chosen model's download address and file name in place of the default's.
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'Qwen2.5-7B-Instruct';   // the name in the lesson's commands
const qwen = (size) => `Qwen2.5-${size}-Instruct`;
const addressOf = (name) => `https://huggingface.co/bartowski/${name}-GGUF/resolve/main/${name}-Q4_K_M.gguf`;

// bytes: the file's size. gpuGb: the GPU memory to hold it all. podGb: the smallest rented GPU to offer. ramGb: a Mac's memory to run it comfortably.
const builtIn = (id, size, bytes, gpuGb, podGb, ramGb, about) => ({ id, name: qwen(size), file: `${qwen(size)}-Q4_K_M.gguf`, url: addressOf(qwen(size)), bytes, gpuGb, podGb, ramGb, about });
export const MODELS = [
  builtIn('3b', '3B', 1929903264, 4, 8, 8, 'Smallest: for Intel graphics or little free disk.'),
  builtIn('7b', '7B', 4683074240, 8, 8, 16, 'The default, which the lesson text describes: for 8 GB GPUs and 16 GB Macs.'),
  builtIn('14b', '14B', 8988110976, 12, 16, 24, 'Larger: needs a 12 GB GPU with little else on it, better 16 GB.'),
];

// The address goes into PowerShell and bash commands, so nothing but these characters gets through.
const PART = '[A-Za-z0-9][A-Za-z0-9._-]*';
const ADDRESS = new RegExp(`^https://huggingface\\.co/${PART}/${PART}/(?:resolve|blob)/main/(${PART}\\.gguf)$`);

const fileOf = (dir) => path.join(dir, 'model.json');
const load = (dir) => { try { return JSON.parse(fs.readFileSync(fileOf(dir), 'utf8')); } catch { return {}; } };
const save = (dir, data) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(fileOf(dir), JSON.stringify(data, null, 2)); };

/** A model of the learner's own, from its saved address and size. */
function custom({ url, bytes }) {
  const file = ADDRESS.exec(url || '')?.[1];
  if (!file || !(bytes > 0)) return null;
  const gib = bytes / 2 ** 30;
  return { id: `own:${file}`, name: file.replace(/\.gguf$/, ''), file, url, bytes, own: true,
    gpuGb: Math.ceil(gib + 1.5), podGb: Math.ceil(gib * 1.15 + 2), ramGb: Math.ceil(gib + 6), about: 'Your own model.' };
}

export const allModels = (dir) => [...MODELS, ...(load(dir).own || []).map(custom).filter(Boolean)];

export function chosenModel(dir) {
  const all = allModels(dir), id = load(dir).id;
  const m = all.find((x) => x.id === id) || all.find((x) => x.name === BASE);
  return { ...m, gb: m.bytes / 1e9, gib: m.bytes / 2 ** 30 };
}

export function chooseModel(dir, id) {
  if (!allModels(dir).some((m) => m.id === id)) throw new Error('Choose one of the listed models.');
  save(dir, { ...load(dir), id });
}

/** Adds a model from its Hugging Face address. Asks Hugging Face for the file's size; downloads nothing. */
export async function addModel(dir, address) {
  const given = String(address || '').trim().replace(/\?download=true$/, '');
  const file = ADDRESS.exec(given)?.[1];
  if (!file) throw new Error('Paste the address of one .gguf file on Hugging Face, like https://huggingface.co/<owner>/<repository>/resolve/main/<file>.gguf (files in sub-folders are not supported).');
  if (/-\d{5}-of-\d{5}\.gguf$/.test(file)) throw new Error('That model is split into several files. Only single-file models are supported.');
  if (allModels(dir).some((m) => m.file === file)) throw new Error(`A model with the file name ${file} is already in the list.`);
  const url = given.replace('/blob/main/', '/resolve/main/');
  const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(30000) });
  if (r.status === 401 || r.status === 403) throw new Error('That model needs a Hugging Face sign-in or licence approval, which the steps cannot give. Choose an open one.');
  if (!r.ok) throw new Error(`Hugging Face answered ${r.status} for that address.`);
  const bytes = Number(r.headers.get('content-length') || 0);
  if (!(bytes > 1e6)) throw new Error('Hugging Face did not give the size of that file.');
  const data = load(dir);
  save(dir, { ...data, own: [...(data.own || []), { url, bytes }] });
}

export function removeModel(dir, id) {
  const data = load(dir);
  save(dir, { id: data.id === id ? undefined : data.id, own: (data.own || []).filter((x) => custom(x)?.id !== id) });
}

export function withModel(text, model) {
  if (typeof text !== 'string') return text;
  const base = MODELS.find((m) => m.name === BASE);
  return text.replaceAll(base.url, () => model.url).replaceAll(base.file, () => model.file).replaceAll(base.name, () => model.name);
}
