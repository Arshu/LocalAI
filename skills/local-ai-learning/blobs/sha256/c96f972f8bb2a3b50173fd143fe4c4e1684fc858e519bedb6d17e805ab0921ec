// doctor.mjs: the workshop's "is this PC ready?" check. READ-ONLY: it looks, it never installs or changes anything.
//
// Every check says what it found in plain words, and for a problem what to do about it. A check can block some lessons ("blocks") or only
// advise (warn). The result also says, per lesson, whether it can start. Everything the lessons create goes inside the workspace's `lab`
// folder (never the Desktop), so the disk check looks at the drive of that folder.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const LOCAL_LESSONS = ['module-0'];       // run on this PC
const ALL = [...LOCAL_LESSONS];

const isWindows = process.platform === 'win32';

delete process.env.PSModulePath;   // or Windows PowerShell loads PowerShell 7's modules (see session.mjs)

function run(file, args, opts = {}) {
  try {
    const r = spawnSync(file, args, { encoding: 'utf8', timeout: opts.timeout ?? 15000, shell: opts.shell ?? false, windowsHide: true });
    if (r.error) return { ok: false, out: '', err: String(r.error.message || r.error) };
    return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
  } catch (e) { return { ok: false, out: '', err: String(e.message || e) }; }
}

function powershellFacts() {
  if (!isWindows) return null;
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    '$os = Get-CimInstance Win32_OperatingSystem',
    '$cs = Get-CimInstance Win32_ComputerSystem',
    '$g = @(Get-CimInstance Win32_VideoController | ForEach-Object { [pscustomobject]@{ name=$_.Name; driver=$_.DriverVersion; date=("{0:yyyy-MM-dd}" -f $_.DriverDate) } })',
    '[pscustomobject]@{ caption=$os.Caption; build=[int]$os.BuildNumber; arch=$os.OSArchitecture; ramBytes=[int64]$cs.TotalPhysicalMemory; gpus=$g; psVersion=$PSVersionTable.PSVersion.ToString() } | ConvertTo-Json -Depth 4 -Compress',
  ].join('; ');
  const r = run('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { timeout: 30000 });
  try { return JSON.parse(r.out); } catch { return null; }
}

async function reach(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(7000) });
    return { ok: res.status < 500, detail: `HTTP ${res.status}` };
  } catch (e) { return { ok: false, detail: String(e.cause?.code || e.message || e) }; }
}

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', (e) => resolve({ free: false, why: e.code }));
    s.once('listening', () => s.close(() => resolve({ free: true })));
    s.listen(port, '127.0.0.1');
  });
}

function findBrowser() {
  const pf = [process.env['ProgramFiles'], process.env['ProgramFiles(x86)'], process.env['LOCALAPPDATA']].filter(Boolean);
  const rels = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'];
  for (const base of pf) for (const rel of rels) { const p = path.join(base, rel); if (fs.existsSync(p)) return p; }
  return null;
}

/** @returns {Promise<{when:string, workspace:string, lab:string, checks:object[], lessons:Record<string,{ok:boolean,blockedBy:string[]}>, summary:{ok:number,warn:number,fail:number}}>} */
export async function runDoctor({ workspace, model }) {
  const lab = path.join(workspace, 'lab');
  const checks = [];
  const add = (c) => checks.push({ status: 'ok', blocks: [], fix: '', ...c });
  let hasNvidia = null;   // does Windows see an NVIDIA GPU? (null: not known)
  let moduleTabs = null;  // which Module 0 tabs this PC can run

  // ---- this computer ----
  const facts = powershellFacts();
  if (process.platform === 'darwin') {
    add({ id: 'os', label: 'This computer', status: 'ok', detail: 'macOS. The NVIDIA and Intel tabs are for Windows; the Mac tab checks this Mac itself.',
      fix: 'Open Module 0, choose the Mac tab, then "This Mac" and Check this Mac.' });
  } else if (!isWindows) {
    add({ id: 'os', label: 'Windows 11 (64-bit)', status: 'fail', blocks: LOCAL_LESSONS,
      detail: `This is ${process.platform}. Module 0 is written for Windows 11 with PowerShell.`,
      fix: 'Run Module 0 on a Windows 11 PC.' });
  } else if (!facts) {
    add({ id: 'os', label: 'Windows 11 (64-bit)', status: 'warn', detail: 'Could not read the Windows version (PowerShell did not answer).', fix: 'Open PowerShell yourself and run: winver' });
  } else {
    const win11 = facts.build >= 22000;
    const x64 = /64/.test(facts.arch) && !/ARM/i.test(facts.arch);
    add({ id: 'os', label: 'Windows 11 (64-bit)', status: win11 && x64 ? 'ok' : (x64 ? 'warn' : 'fail'), blocks: win11 && x64 ? [] : (x64 ? [] : LOCAL_LESSONS),
      detail: `${facts.caption} (build ${facts.build}), ${facts.arch}`,
      fix: !x64 ? 'The llama.cpp download in Module 0 is for 64-bit x86 Windows.' : (win11 ? '' : 'The workshop was validated on Windows 11. Windows 10 may work but is not tested.') });
    add({ id: 'powershell', label: 'PowerShell', detail: `Windows PowerShell ${facts.psVersion}`, status: 'ok' });

    // ---- graphics, per vendor. Each row says which Module 0 tab it enables. Only the summary row below can block Module 0. ----
    const nv = (facts.gpus || []).filter((g) => /nvidia/i.test(g.name));
    const smi = run('nvidia-smi', ['--query-gpu=name,driver_version,memory.total', '--format=csv,noheader']);
    const smiRows = smi.ok ? smi.out.split('\n').filter(Boolean).map((l) => l.split(',').map((x) => x.trim())) : [];
    const intelGpu = (facts.gpus || []).filter((g) => /intel/i.test(g.name));
    const vulkanDll = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'vulkan-1.dll');
    const nvidiaOk = smiRows.length > 0;
    const intelOk = intelGpu.length > 0 && fs.existsSync(vulkanDll);
    hasNvidia = nv.length > 0 || nvidiaOk;
    const twoChips = intelGpu.length > 0 && hasNvidia;
    const chipHint = twoChips ? ' Your PC has more than one graphics chip (common in laptops): the NVIDIA tab uses the NVIDIA chip and the Intel tab uses the Intel chip.' : '';

    // NVIDIA: enables the NVIDIA tab (and the NVIDIA half of Compare). Also what the server modules need if you use Ubuntu on this PC.
    if (nvidiaOk) {
      add({ id: 'gpu', label: 'NVIDIA GPU and driver (enables the NVIDIA tab)', status: 'ok',
        detail: smiRows.map((r) => `${r[0]}, driver ${r[1]}, ${r[2]}`).join('; '), fix: 'The NVIDIA tab of Module 0 can run here.' });
    } else if (nv.length) {
      add({ id: 'gpu', label: 'NVIDIA GPU and driver (enables the NVIDIA tab)', status: 'warn',
        detail: `${nv[0].name} is present, but nvidia-smi did not answer (${(smi.err || smi.out || 'no output').split('\n')[0]}).`,
        fix: 'Install or repair the NVIDIA driver (from nvidia.com/drivers or GeForce Experience), restart, and check again. Until then the NVIDIA tab and the NVIDIA half of Compare will not work.' });
    } else {
      add({ id: 'gpu', label: 'NVIDIA GPU and driver (enables the NVIDIA tab)', status: 'ok',
        detail: 'No NVIDIA GPU found on this PC.',
        fix: 'Nothing to fix: the NVIDIA tab needs an NVIDIA GPU, and the Intel tab does not.' });
    }

    // Intel: enables the Intel tab (Vulkan build of llama.cpp).
    if (intelOk) {
      add({ id: 'intelgpu', label: 'Intel GPU with Vulkan (enables the Intel tab)', status: 'ok',
        detail: `${intelGpu.map((g) => `${g.name}, driver ${g.driver}`).join('; ')}. Vulkan is installed.`,
        fix: 'The Intel tab of Module 0 can run here.' });
    } else if (intelGpu.length) {
      add({ id: 'intelgpu', label: 'Intel GPU with Vulkan (enables the Intel tab)', status: 'warn',
        detail: `${intelGpu[0].name} is present, but the Vulkan library (vulkan-1.dll) was not found.`,
        fix: 'Update the Intel graphics driver (from your computer maker or intel.com/content/www/us/en/support/detect.html), restart, and check again. Until then the Intel tab will not work.' });
    } else {
      add({ id: 'intelgpu', label: 'Intel GPU with Vulkan (enables the Intel tab)', status: 'ok',
        detail: 'No Intel graphics adapter found.',
        fix: 'Nothing to fix: the Intel tab needs an Intel GPU (built into most Intel processors), and the NVIDIA tab does not.' });
    }

    // Summary: which Module 0 tabs this PC can run. Blocks Module 0 only when neither can.
    const tabs = { nvidia: nvidiaOk, intel: intelOk, compare: nvidiaOk && intelOk };
    const canRun = nvidiaOk && intelOk ? 'both tabs (NVIDIA and Intel), so Compare works too' : nvidiaOk ? 'the NVIDIA tab' : intelOk ? 'the Intel tab' : 'neither tab';
    const seen = (facts.gpus || []).length ? `Found: ${(facts.gpus || []).map((x) => x.name).join(', ')}.` : 'No graphics adapter was reported.';
    add({ id: 'tabs', label: 'Module 0 on this PC', status: nvidiaOk || intelOk ? 'ok' : 'fail', blocks: nvidiaOk || intelOk ? [] : LOCAL_LESSONS,
      detail: `This PC can run: ${canRun}. ${nvidiaOk || intelOk ? '' : seen}`.trim(),
      fix: nvidiaOk || intelOk ? chipHint.trim() : 'Module 0 needs an NVIDIA GPU with its driver, or an Intel GPU with an up-to-date graphics driver (Vulkan). Fix the driver in the rows above if a GPU is listed, or use another PC.' });
    moduleTabs = tabs;

    // ---- memory ----
    const gb = facts.ramBytes / 2 ** 30;
    add({ id: 'ram', label: 'Memory (RAM)', detail: `${gb.toFixed(1)} GB`, status: gb >= 15.5 ? 'ok' : 'warn',
      fix: gb >= 15.5 ? '' : 'Model files and the work around them need memory. A smaller model still runs; close other programs first, and expect it to be slower.' });
  }

  // ---- disk: the lab folder's drive ----
  try {
    fs.mkdirSync(workspace, { recursive: true });
    const st = fs.statfsSync(workspace);
    const free = (st.bavail * st.bsize) / 2 ** 30;
    const need = model ? Math.ceil(model.gib + 1.5) : 6;
    add({ id: 'disk', label: 'Free disk space for the lab folder', detail: `${free.toFixed(1)} GB free on the drive of ${lab} (Module 0 needs about ${need} GB)`,
      status: free >= need + 2 ? 'ok' : (free >= need ? 'warn' : 'fail'), blocks: free >= need ? [] : LOCAL_LESSONS,
      fix: free >= need + 2 ? '' : `Module 0 downloads the model and the llama.cpp program, so it needs about ${need} GB, and a little more is comfortable. Free up space, choose a smaller model on Get set up, or move this workspace folder to a bigger drive.` });
  } catch (e) {
    add({ id: 'disk', label: 'Free disk space for the lab folder', status: 'warn', detail: `Could not read free space (${e.message}).`, fix: 'Make sure you have at least 8 GB free on this drive (Module 0 needs about 6 GB).' });
  }

  // ---- internet ----
  const targets = [['GitHub', 'https://github.com'], ['Hugging Face', 'https://huggingface.co']];
  const results = await Promise.all(targets.map(([n, u]) => reach(u).then((r) => ({ n, ...r }))));
  const down = results.filter((r) => !r.ok);
  add({ id: 'internet', label: 'Internet access (GitHub, Hugging Face)', status: down.length === 0 ? 'ok' : (down.length === results.length ? 'fail' : 'warn'),
    blocks: down.length === results.length ? LOCAL_LESSONS : [],
    detail: results.map((r) => `${r.n}: ${r.ok ? 'reachable' : 'not reachable (' + r.detail + ')'}`).join('; '),
    fix: down.length ? 'The llama.cpp program comes from GitHub and the model from Hugging Face. Check your network, VPN or proxy.' : '' });

  // ---- tools ----
  const git = run('git', ['--version']);
  add({ id: 'git', label: 'Git', status: git.ok ? 'ok' : 'warn', detail: git.ok ? git.out : 'not found',
    fix: git.ok ? '' : 'Install it with: winget install --id Git.Git -e   (you need it to get the workshop files)' });
  const browser = findBrowser();
  add({ id: 'browser', label: 'A modern web browser', status: browser ? 'ok' : 'warn', detail: browser || 'Chrome or Edge not found in the usual places',
    fix: browser ? '' : 'Install Chrome or use Edge (Windows has it built in).' });
  const code = isWindows ? run('cmd.exe', ['/d', '/c', 'code', '--version']) : run('code', ['--version']);
  add({ id: 'editor', label: 'A code editor (optional)', status: 'ok', detail: code.ok ? `Visual Studio Code ${code.out.split('\n')[0]}` : 'Visual Studio Code not found (optional)',
    fix: '' });

  // ---- ports ----
  const p8080 = await portFree(8080);
  add({ id: 'port8080', label: 'Port 8080 is free (the local model server uses it)', status: p8080.free ? 'ok' : 'warn',
    detail: p8080.free ? 'free' : `in use (${p8080.why})`, fix: p8080.free ? '' : 'Another program is using port 8080. Close it before you start llama-server in Module 0.' });
  add({ id: 'node', label: 'Node.js (runs this workshop helper)', detail: process.version, status: Number(process.versions.node.split('.')[0]) >= 20 ? 'ok' : 'fail', blocks: ALL,
    fix: Number(process.versions.node.split('.')[0]) >= 20 ? '' : 'Node.js 20 or newer is needed: winget install --id OpenJS.NodeJS.LTS -e' });

  // ---- which lessons can start ----
  const lessons = Object.fromEntries(ALL.map((id) => {
    const blockedBy = checks.filter((c) => c.status === 'fail' && c.blocks.includes(id)).map((c) => c.id);
    return [id, { ok: blockedBy.length === 0, blockedBy }];
  }));
  const summary = { ok: checks.filter((c) => c.status === 'ok').length, warn: checks.filter((c) => c.status === 'warn').length, fail: checks.filter((c) => c.status === 'fail').length };
  return { when: new Date().toISOString(), workspace, lab, host: os.hostname(), checks, tabs: moduleTabs, lessons, summary };
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('doctor.mjs')) {
  const workspace = path.resolve(process.argv[2] || process.cwd());
  runDoctor({ workspace }).then((r) => {
    for (const c of r.checks) console.log(`[${c.status.toUpperCase().padEnd(4)}] ${c.label}: ${c.detail}${c.fix ? `\n         -> ${c.fix}` : ''}`);
    console.log(`\n${r.summary.ok} ok, ${r.summary.warn} to look at, ${r.summary.fail} blocking. Lessons that can start: ${Object.entries(r.lessons).filter(([, v]) => v.ok).map(([k]) => k).join(', ') || 'none'}`);
  });
}
