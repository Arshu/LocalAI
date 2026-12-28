// Assembles the downloadable skill: skills/local-ai-learning/ gets the built lesson pages (site/) and the helper with what it imports
// (tools/helper.mjs, doctor.mjs, session.mjs), copied (no links), and a skill.json that lists every file of the folder with its SHA-256.
// The Arshu Launcher downloads the folder by that list (kind node: it asks before it runs JavaScript on the learner's PC) and checks each
// file's hash before it writes anything. Run after `npm run build`: `npm run skill`. The format is the one ArshuBuildAST --skill-manifest
// writes (paths sorted, two-space indent, LF), so either tool gives the same file.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = path.join(ROOT, 'skills', 'local-ai-learning');
const TOOLS = ['helper.mjs', 'doctor.mjs', 'session.mjs', 'results.mjs', 'record.mjs', 'mac.mjs', 'ssh.mjs', 'nvidia.mjs', 'runpod.mjs', 'speeds.mjs', 'models.mjs', 'amd.mjs', 'pods.mjs', 'usage.mjs'];

if (!fs.existsSync(path.join(ROOT, 'site', 'module-0.html'))) {
  console.error('site/module-0.html is missing: run `npm run build` first.');
  process.exit(1);
}
fs.rmSync(path.join(SKILL, 'site'), { recursive: true, force: true });
fs.rmSync(path.join(SKILL, 'tools'), { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'site'), path.join(SKILL, 'site'), { recursive: true });
fs.mkdirSync(path.join(SKILL, 'tools'), { recursive: true });
for (const file of TOOLS) fs.copyFileSync(path.join(ROOT, 'tools', file), path.join(SKILL, 'tools', file));

/** Every file under the skill's folder but skill.json, as a path with `/`. */
function filesOf(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesOf(path.join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`]);
}
// skill.json itself and the OCI image layout beside it (manifest.json + blobs/, ArshuBuildAST --skill-oci) are not files of the skill.
const files = filesOf(SKILL).filter((f) => f !== 'skill.json' && f !== 'manifest.json' && !f.startsWith('blobs/')).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
let bytes = 0;
const lines = files.map((f) => {
  const data = fs.readFileSync(path.join(SKILL, f));
  bytes += data.length;
  return `    "${f}": "${crypto.createHash('sha256').update(data).digest('hex')}"`;
});
if (files.length > 50 || bytes > 10 * 1024 * 1024) {
  console.error(`The skill is too large for the launcher's download: ${files.length} files, ${bytes} bytes (at most 50 files and 10 MB).`);
  process.exit(1);
}
fs.writeFileSync(path.join(SKILL, 'skill.json'), `{\n  "kind": "node",\n  "files": {\n${lines.join(',\n')}\n  }\n}\n`);
console.log(`Wrote skills/local-ai-learning/skill.json: ${files.length} files, ${bytes} bytes.`);
