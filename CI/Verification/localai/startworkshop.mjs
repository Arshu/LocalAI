// node startworkshop.mjs <runfolder>: starts the workshop helper of the skill installed in <runfolder>\skills\local-ai-learning in the background,
// reads its ready line for the port, and opens the workshop's first page in a new tab of the open session's shared browser.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const folder = process.argv[2];
const helper = path.join(folder, 'skills', 'local-ai-learning', 'tools', 'helper.mjs');
const log = path.join(folder, '.arshu', 'workshop-helper.log'); fs.mkdirSync(path.dirname(log), { recursive: true });
const fd = fs.openSync(log, 'w');
const child = spawn(process.execPath, [helper], { cwd: folder, detached: true, stdio: ['ignore', fd, fd] }); child.unref();
let port = '';
for (let i = 0; i < 120 && !port; i++) { await new Promise(r => setTimeout(r, 500)); const m = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(fs.readFileSync(log, 'utf8')); if (m) port = m[1]; }
if (!port) { console.log('the helper printed no ready line in 60 s'); process.exit(1); }
const s = JSON.parse(fs.readFileSync(path.join(folder, '.arshu', 'arshu-launcher', 'session.json'), 'utf8'));
const r = await fetch(`${s.cdp}/json/new?http://127.0.0.1:${port}/start.html`, { method: 'PUT' });
console.log('helper on', port, 'page', r.status); process.exit(r.ok ? 0 : 1);
