// arshu-local-ai: runs the verification and records it. The Record Verification button of the first page starts it, or:
//   node record.mjs [part id ...]          (in the workspace folder, with the helper and the session's browser open)
// No assistant drives or answers it, so it costs no tokens. It plays the lessons in a new tab of the session's browser, pressing Run itself,
// and checks each part. What the helper kept before (PC check, step evidence, benchmark results) is set aside and put back, also after a
// failure. The workspace and user folders are masked in the recorded pages. Output: ArshuCaptures/la-verify/ (git-ignored).
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = process.cwd();
const LOCAL = path.join(WORKSPACE, '.local');
const OS = { win32: 'win64', darwin: 'osxarm64' }[process.platform] || 'linux64';
const STATUS = path.join(LOCAL, 'record.json');
const argv = process.argv.slice(2);
// --walkthrough: the short demonstration (the introduction and Check my PC), kept apart from the verification: the website's gif comes from it
const WALK = argv.includes('--walkthrough');
if (WALK) argv.splice(argv.indexOf('--walkthrough'), 1);
const OUT = path.join(WORKSPACE, 'ArshuCaptures', WALK ? 'la-walkthrough' : 'la-verify');
const option = (name) => { const i = argv.indexOf(`--${name}`); return i < 0 ? '' : argv.splice(i, 2)[1] || ''; };
const TABS = option('tabs').split(',').filter(Boolean);   // none named: every tab of this PC, as before
const MAC = option('mac');                                // 'local', or the saved computer the Mac tab runs on
const AMD = option('amd');                                // 'local', or the saved computer the AMD tab runs on
const NV = option('nvidia') || 'local';                   // 'local', 'runpod' or 'ssh:<saved computer>'
const NV_LINUX = NV !== 'local' || process.platform !== 'win32';
const only = WALK ? ['00'] : argv;
const tabOf = (p) => (p.checks || p.intro ? '' : p.gpu === 'intel' ? 'intel' : p.gpu === 'both' ? 'compare' : p.gpu === 'mac' ? 'mac' : p.gpu === 'amd' ? 'amd' : p.gpu === 'nvlinux' ? 'nvidia' : /^0[12]$/.test(p.id) ? 'common' : 'nvidia');
const wantedTab = (p) => {
  const t = tabOf(p);
  if (!t) return true;
  if (!TABS.length) return p.gpu !== 'mac' && p.gpu !== 'amd' && p.gpu !== 'nvlinux';
  if (t === 'common') return TABS.includes('intel') || (TABS.includes('nvidia') && !NV_LINUX);
  return TABS.includes(t) && (t !== 'nvidia' || (p.gpu === 'nvlinux') === NV_LINUX);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const status = (running, line) => { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(STATUS, JSON.stringify({ running, line, pid: process.pid })); console.log(line); };
const cell = (t) => String(t || '').replace(/\|/g, '/').replace(/\s+/g, ' ');
const pageName = (p) => `${p.id}-${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)}.md`;

function writePage(p, r) {
  const section = (title, text) => (text ? [`## ${title}`, text, ''] : []);
  const how = p.checks ? p.checks.map((c, i) => `${i + 1}. ${c.name}`) : p.intro ? ['1. the PC check answers'] : [
    '1. every Run of the step ends "Finished OK" (a server step: "Running and ready")', ...(p.answers ? ['2. the quiz answer is marked right'] : []), ...(p.evidence ? ['2. the part is shown as finished'] : [])];
  fs.mkdirSync(path.join(OUT, OS), { recursive: true });
  fs.writeFileSync(path.join(OUT, OS, r.page), [`# ${p.id} ${p.title}`, '',
    ...section('What it does', p.task), ...section('Cost', 'No assistant request is made.'), ...section('How to verify', how.join('\n')),
    ...section('Result', `${r.result}${r.note ? ` (${r.note})` : ''} on ${r.date}`),
    ...section('Evidence', r.media ? `- [page](media/${p.id}.gif) / [mp4](media/${p.id}.mp4)` : 'No recording: the check reads the helper, nothing shows on the page.'),
    '[Back to the index](../README.md)', ''].join('\n'));
}

function writeIndex(results) {
  const store = path.join(OUT, 'results.json');
  const kept = only.length || TABS.length ? readJson(store, []) : [];
  const rows = [...kept.filter((r) => !results.some((x) => x.id === r.id)), ...results].sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(store, JSON.stringify(rows, null, 2));
  const count = (k) => rows.filter((r) => r.result === k).length;
  const summary = `${count('pass')} passed, ${count('FAIL')} failed, ${count('skipped')} skipped`;
  const total = (k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const clock = (t) => `${Math.floor(t / 60)} min ${t % 60} s`;
  fs.writeFileSync(path.join(OUT, 'README.md'), ['# Verification: Local AI Learning', '',
    `Run by the skill itself in the session's browser, starting from a clean state: ${summary}.`, '',
    '## Scenarios', '', `Total: the run ${clock(total('seconds'))}, the clips ${clock(total('clip'))}.`, '',
    '| # | Task | Document | Media | Result | Run | Clip | Date |', '|---|------|----------|-------|--------|-----|------|------|',
    ...rows.map((r) => `| ${r.id} | ${cell(r.task)} | [${r.id} ${OS}](${OS}/${r.page}) | ${r.media ? `[media](#media-${r.id})` : ''} | ${OS}: ${r.result}${r.note ? ` (${cell(r.note)})` : ''} | ${r.seconds} s | ${r.clip === undefined ? '' : `${r.clip} s`} | ${OS}: ${r.date} |`), '',
    '## Media', '',
    ...rows.filter((r) => r.media).flatMap((r) => [`### Media ${r.id}`, '', '| OS | Links |', '|----|-------|', `| **${OS}** | [page](${OS}/media/${r.id}.gif) / [mp4](${OS}/media/${r.id}.mp4) |`, '']),
  ].join('\n'));
  return summary;
}

// ------------------------------------------------------------------ what the helper kept is set aside, so the run starts clean
const KEPT = ['.local/evidence.json', '.local/doctor.json', 'lab/module-0/results-intel.json', 'lab/module-0/results-nvidia-cuda.json', 'lab/module-0/results-nvidia-vulkan.json', '.local/mac.json', '.local/amd.json', '.local/nvidia.json'];
const ASIDE = path.join(LOCAL, 'record-aside');
function setAside() {
  if (fs.existsSync(path.join(ASIDE, 'files.json'))) putBack();   // a run that was killed: its saved files first
  fs.mkdirSync(ASIDE, { recursive: true });
  const had = KEPT.filter((f) => fs.existsSync(path.join(WORKSPACE, f)));
  for (const f of had) fs.copyFileSync(path.join(WORKSPACE, f), path.join(ASIDE, path.basename(f)));
  fs.writeFileSync(path.join(ASIDE, 'files.json'), JSON.stringify(had));
  for (const f of had) fs.rmSync(path.join(WORKSPACE, f));
}
function putBack() {
  const had = readJson(path.join(ASIDE, 'files.json'), null);
  if (!had) return;
  for (const f of KEPT) fs.rmSync(path.join(WORKSPACE, f), { force: true });
  for (const f of had) fs.copyFileSync(path.join(ASIDE, path.basename(f)), path.join(WORKSPACE, f));
  fs.rmSync(ASIDE, { recursive: true, force: true });
}

// ------------------------------------------------------------------ recording: DevTools screencast frames, joined by ffmpeg
const ffmpeg = spawnSync('ffmpeg', ['-version'], { windowsHide: true }).status === 0;
let frames = null;
function makeMedia(sent, end, base) {
  const list = sent.filter((f, i) => i === 0 || f.data !== sent[i - 1].data);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'la-frames-'));
  const lines = [];
  let length = 0;
  list.forEach((f, i) => {
    const name = `${String(i).padStart(5, '0')}.png`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(f.data, 'base64'));
    const seconds = Math.min(2.5, Math.max(0.04, ((list[i + 1]?.at ?? end) - f.at) / 1000));
    length += seconds;
    lines.push(`file '${name}'`, `duration ${seconds.toFixed(3)}`);
  });
  lines.push(`file '${String(list.length - 1).padStart(5, '0')}.png'`);
  fs.writeFileSync(path.join(dir, 'list.txt'), lines.join('\n'));
  const make = (...out) => {
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'list.txt', ...out], { cwd: dir, windowsHide: true, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('ffmpeg: ' + String(r.stderr).trim().split('\n')[0]);
  };
  // frames that differ by next to nothing (a blinking caret, a status line repainted) are one picture, which lasts at most 1.2 s; the end is held 1.5 s
  const still = "fps=8,mpdecimate=hi=3072:lo=640:frac=0.5,setpts='if(eq(N,0),0,PREV_OUTPTS+min(PTS-PREV_INPTS,1.2/TB))',fps=8,tpad=stop_mode=clone:stop_duration=1.5";
  try {
    make('-filter_complex', `${still},scale=800:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, `${base}.gif`);
    make('-vf', `${still},scale=trunc(iw/2)*2:-2`, '-pix_fmt', 'yuv420p', `${base}.mp4`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  return Math.round(Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${base}.mp4`], { windowsHide: true, encoding: 'utf8' }).stdout) || length);
}

// hides the cost bar and the record button, and masks the workspace and user folders in the page's text
const masking = (pairs) => `(()=>{if(window.__laMask){window.__laMask.splice(0,Infinity,...${JSON.stringify(pairs)});return}const pairs=window.__laMask=${JSON.stringify(pairs)};
const fix=(n)=>{let t=n.nodeValue;for(const[a,b]of pairs)t=t.split(a).join(b);if(t!==n.nodeValue)n.nodeValue=t};
const walk=(root)=>{if(root.nodeType===3)return fix(root);const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))fix(n)};
const start=()=>{const s=document.createElement('style');s.textContent='#jc-costbar,#la-rec,.allres,button[data-clear],button[data-clear]+.rec-line{display:none!important}';document.documentElement.appendChild(s);walk(document.documentElement);
new MutationObserver((list)=>{for(const m of list){if(m.type==='characterData')fix(m.target);else m.addedNodes.forEach(walk)}}).observe(document.documentElement,{subtree:true,childList:true,characterData:true})};
document.documentElement?start():addEventListener('DOMContentLoaded',start)})()`;

// ------------------------------------------------------------------ main
// the parts: beside tools/ in the downloaded skill, under skills/ in a copy of the repository
const LIST = [path.join(HERE, '..', 'verification.json'), path.join(HERE, '..', 'skills', 'arshu-local-ai', 'verification.json')].find((f) => fs.existsSync(f));
const parts = JSON.parse(fs.readFileSync(LIST, 'utf8'));
const results = [];
let page, base, saved = false, stored = null, browser;

async function smooth(loc, block = 'center') {
  await loc.evaluate((e, b) => e.scrollIntoView({ block: b, behavior: 'smooth' }), block);
  for (let i = 0, last = null; i < 30; i++) {
    await sleep(120);
    const at = await loc.evaluate((e) => Math.round(e.getBoundingClientRect().top));
    if (at === last) break;
    last = at;
  }
  await sleep(200);
}
// a pointer drawn into the page: a page capture has no system pointer
async function click(loc) {
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (box) await page.evaluate(([x, y]) => {
    let dot = document.getElementById('la-pointer');
    if (!dot) { dot = document.createElement('div'); dot.id = 'la-pointer'; dot.style.cssText = 'position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px;border-radius:50%;border:3px solid #d00;pointer-events:none;transition:left .4s,top .4s;left:50%;top:50%'; document.documentElement.append(dot); }
    const zoom = Number(document.documentElement.style.zoom) || 1;
    dot.getBoundingClientRect(); dot.style.left = x / zoom + 'px'; dot.style.top = y / zoom + 'px';
  }, [box.x + box.width / 2, box.y + box.height / 2]);
  await sleep(500);
  await loc.click();
}
// a wait for a command or a server is not shown: of the frames that arrived during it only the last is kept
async function cut(wait) {
  await sleep(800);
  const from = frames?.length || 0;
  await wait();
  if (frames && frames.length > from) frames.splice(from, frames.length - from - 1);
}

async function runBar(bar, isLast) {
  await smooth(bar);
  await sleep(600);
  const bg = await bar.getAttribute('data-bg');
  const id = bg || await bar.getAttribute('data-run');
  if (bg) {
    await click(bar.locator('.bgstart'));
    await cut(async () => {
      for (let i = 0; ; i++) {
        const s = await bar.locator('.bgstate').innerText();
        if (/Running and ready/.test(s)) return;
        if (i > 600 || /Stopped|Could not|refus|already|blocked/.test(s)) throw new Error(`${id}: ${s}`);
        await sleep(500);
      }
    });
    await sleep(500); await smooth(bar.locator('.bgstate')); await sleep(1200);
    return;
  }
  await click(bar.locator('button.run'));
  const yes = bar.locator('.confirm .go');
  if (await yes.count()) await click(yes);
  const head = bar.locator('.out-h');
  await cut(async () => {
    for (let i = 0; i < 2400; i++) {
      const s = await head.innerText().catch(() => '');
      if (s && !/^Running/.test(s)) return;
      await sleep(500);
    }
    throw new Error(`${id}: still running after 20 minutes`);
  });
  await sleep(250);
  const out = bar.locator('.out');
  const tall = await out.evaluate((e) => e.getBoundingClientRect().height > innerHeight * 0.75);
  await smooth(out, tall ? 'end' : 'center');
  const said = await head.innerText();
  if (!/^Finished OK/.test(said)) throw new Error(`${id}: ${said}`);
  await sleep(id.startsWith('c2-') ? 3000 : isLast ? 1200 : 800);
}

async function lesson(p) {
  const sec = page.locator(`section[id="${p.section}"]`);
  await sleep(1000);
  if (p.predict) {
    const box = sec.locator('.box.predict').first();
    const ta = box.locator('textarea');
    await click(ta); await ta.pressSequentially(p.predict, { delay: 30 });
    await sleep(400); await click(box.locator('.reveal')); await sleep(1200);
  }
  if (p.evidence) {
    const ev = sec.locator('.box.evidence');
    await smooth(ev); await sleep(800);
    await click(ev.locator('.evcheck')); await sleep(1400);
  }
  if (p.preview) { const d = sec.locator('details.preview').first(); await smooth(d); await click(d.locator('summary')); await sleep(1400); }
  const stop = sec.locator('.runbar.stoponly');
  if (await stop.count()) {
    await smooth(stop); await sleep(900);
    await click(stop.locator('.bgstop'));
    await cut(() => stop.locator('.bgstate').filter({ hasText: 'Stopped' }).waitFor({ timeout: 60000 }));
    await sleep(1200);
  }
  const bars = sec.locator('.runbar[data-run]:not(.box.action .runbar), .runbar[data-bg]');
  const n = await bars.count();
  for (let i = 0; i < n; i++) await runBar(bars.nth(i), i === n - 1);
  for (const answer of p.answers || []) {
    const q = sec.locator('.q[data-q]').filter({ hasText: answer });
    await smooth(q); await sleep(500);
    await click(q.locator('.choice').filter({ hasText: answer })); await sleep(400);
    await click(q.locator('.check')); await sleep(1000);
    if (!/\bright\b/.test(await q.getAttribute('class'))) throw new Error('answer not marked correct: ' + answer);
  }
  const box = sec.locator(`.sec-f input[data-done="${p.section}"]`);
  await smooth(box);
  await sleep(300); await click(box); await sleep(1200);
  if (p.evidence) {   // the last step of a part: the sidebar must say the part is finished
    const said = await page.locator('#bar-t').innerText(), m = /(\d+) of (\d+)/.exec(said);
    if (!m || m[1] !== m[2]) throw new Error('the part is not shown as finished: ' + said);
  }
}

async function intro() {
  await sleep(1200);
  await smooth(page.getByRole('heading', { name: 'What you will do' })); await sleep(1200);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(900);
  await click(page.locator('.topnav').first().getByRole('link', { name: 'Check my PC' }));
  await cut(() => page.getByRole('button', { name: 'Check again' }).waitFor({ timeout: 120000 }));
  await sleep(1400);
  for (const [text, block] of [['NVIDIA GPU and driver', 'center'], ['Module 0 on this PC', 'start']]) {
    const row = page.getByText(text).first();
    if (await row.count()) { await smooth(row, block); await sleep(1400); }
  }
}

// the lesson page as a learner has it at this step: earlier steps ticked, this one and later ones untouched
async function openAt(section) {
  if (!page.url().includes('module-0.html')) await page.goto(base + 'module-0.html');
  await page.evaluate((a) => {
    const k = 'nvl:module-0', s = JSON.parse(localStorage.getItem(k) || '{}');
    s.done = {}; s.notes = s.notes || {}; s.answers = s.answers || {};
    const ids = [...document.querySelectorAll('section.sec[data-sec]')].map((e) => e.dataset.sec), at = ids.indexOf(a);
    ids.forEach((id, i) => { if (i < at) s.done[id] = true; else { delete s.notes['p:' + id]; for (const q of Object.keys(s.answers)) if (q.startsWith(id + '.')) delete s.answers[q]; } });
    localStorage.setItem(k, JSON.stringify(s));
  }, section);
  await page.reload(); await page.waitForLoadState('networkidle'); await sleep(500);
  await page.evaluate(() => { document.documentElement.style.zoom = '0.9'; });
  await page.evaluate((a) => {
    if (location.hash !== '#' + a) location.hash = '#' + a;
    const nav = document.querySelector('.topnav');
    setTimeout(() => window.scrollTo({ top: scrollY + document.getElementById(a).getBoundingClientRect().top - (nav ? nav.getBoundingClientRect().height : 60) - 8, behavior: 'instant' }), 150);
  }, section);
  await sleep(1200);
}

try {
  status(true, 'starting');
  const helper = readJson(path.join(LOCAL, 'helper.json'), null);
  if (!helper) throw new Error('no helper: start the workshop first');
  base = helper.url;
  const session = readJson(process.env.SKILL_SESSION || '', null)
    ?? readJson(path.join(WORKSPACE, '.agent-session', 'session.json'), null)
    ?? readJson(path.join(WORKSPACE, '.arshu', 'arshu-launcher', 'session.json'), null);
  const cdp = process.env.ARSHU_CDP || session?.cdp;
  if (!cdp) throw new Error('no session browser: start the launcher first');
  for (const port of [8080, 8081]) {
    const busy = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false);
    if (busy) throw new Error(`a model server already answers on port ${port}: stop it first`);
  }
  const { chromium } = createRequire(import.meta.url)(path.join(session?.playwright || path.join(os.homedir(), '.arshu-browser', 'node'), 'node_modules', 'playwright-core'));
  browser = await chromium.connectOverCDP(cdp);
  setAside(); saved = true;
  page = await browser.contexts()[0].newPage();
  await page.emulateMedia({ colorScheme: null });   // or attaching turns a dark browser's page light
  const pairs = [[WORKSPACE, '<workspace>'], [WORKSPACE.replace(/\\/g, '/'), '<workspace>'], [os.homedir(), '<home>'], [os.homedir().replace(/\\/g, '/'), '<home>']];
  // the names of the saved SSH computers are the learner's own: not recorded
  for (const c of readJson(path.join(LOCAL, 'ssh.json'), null)?.computers || []) pairs.push([`Computer over SSH: ${c.id}`, 'Computer over SSH: <name>']);
  await page.addInitScript(masking(pairs));
  await page.goto(base + 'index.html');
  await page.bringToFront();
  stored = await page.evaluate(() => { const own = Object.entries(localStorage).filter(([k]) => k.startsWith('nvl:')); for (const [k] of own) localStorage.removeItem(k); return own; });
  // a fresh PowerShell for the lessons: no variable is left from before
  await page.evaluate(async () => { for (const session of [1, 2]) await fetch('/api/reset', { method: 'POST', headers: { 'x-helper-token': window.__HELPER.token, 'content-type': 'application/json' }, body: JSON.stringify({ session }) }); });
  const cdpSession = await page.context().newCDPSession(page);
  cdpSession.on('Page.screencastFrame', (f) => { frames?.push({ data: f.data, at: Date.now() }); cdpSession.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });

  const wanted = only.length ? new Set(only.flatMap((id) => [...(parts.find((p) => p.id === id)?.needs || []), id])) : null;
  const run = parts.filter((p) => (wanted ? wanted.has(p.id) : wantedTab(p)));
  if (!run.length) throw new Error('no such part: ' + only.join(' '));
  fs.mkdirSync(path.join(OUT, OS, 'media'), { recursive: true });
  const takes = [];
  let tabs = null, n = 0;
  // the lesson page shows its GPU tabs only after a PC check, which part 00 makes: a run without it asks the helper here
  if (run.some((p) => p.gpu === 'mac')) {
    const checked = await page.evaluate(async (m) => (await (await fetch('/api/mac', { method: 'POST', headers: { 'x-helper-token': window.__HELPER.token, 'content-type': 'application/json' }, body: JSON.stringify(m === 'local' ? { mode: 'local' } : { mode: 'ssh', computer: m }) })).json()), MAC);
    if (!checked.ok) throw new Error('the Mac is not ready: ' + (checked.error || (checked.problems || []).join(' ')));
    // what names the learner's computer or account is not recorded
    if (MAC !== 'local') pairs.push([`the Mac ${MAC}`, 'the Mac <name>'], [`${MAC} (`, '<name> (']);
    await page.addInitScript(masking(pairs));
    await page.reload();
  }
  if (run.some((p) => p.gpu === 'amd')) {
    const checked = await page.evaluate(async (m) => (await (await fetch('/api/amd', { method: 'POST', headers: { 'x-helper-token': window.__HELPER.token, 'content-type': 'application/json' }, body: JSON.stringify(m === 'local' ? { mode: 'local' } : { mode: 'ssh', computer: m }) })).json()), AMD);
    if (!checked.ok) throw new Error('the AMD computer is not ready: ' + (checked.error || (checked.problems || []).join(' ')));
    if (AMD !== 'local') pairs.push([`the computer ${AMD}`, 'the computer <name>'], [`run on ${AMD}`, 'run on <name>'], [`${AMD} (`, '<name> (']);
    await page.addInitScript(masking(pairs));
    await page.reload();
  }
  // the NVIDIA tab remembers its choice: set it for this run, Local when the Windows steps are played
  if (run.some((p) => tabOf(p) === 'nvidia')) {
    const body = NV.startsWith('ssh:') ? { mode: 'ssh', computer: NV.slice(4) } : { mode: NV };
    const checked = await page.evaluate(async (b) => (await (await fetch('/api/nvidia', { method: 'POST', headers: { 'x-helper-token': window.__HELPER.token, 'content-type': 'application/json' }, body: JSON.stringify(b) })).json()), body);
    if (!checked.ok) throw new Error('the NVIDIA tab is not ready: ' + (checked.error || (checked.problems || []).join(' ')));
    if (body.computer) pairs.push([`run on ${body.computer}`, 'run on <name>'], [`${body.computer} (`, '<name> (']);
    await page.addInitScript(masking(pairs));
    await page.reload();
  }
  if (!run.some((p) => p.intro)) tabs = await page.evaluate(async () => (await (await fetch('/api/doctor', { method: 'POST', headers: { 'x-helper-token': window.__HELPER.token } })).json()).tabs);
  for (const p of run) {
    status(true, `${++n}/${run.length} ${p.id} ${p.title}`);
    const r = { id: p.id, title: p.title, task: p.task, page: pageName(p), result: 'pass', media: false, clean: true, note: '', date: new Date().toISOString().slice(0, 10) };
    results.push(r);
    const started = Date.now();
    try {
      if (p.gpu && p.gpu !== 'mac' && p.gpu !== 'amd' && p.gpu !== 'nvlinux' && tabs && !(p.gpu === 'both' ? tabs.intel && tabs.nvidia : tabs[p.gpu])) { r.result = 'skipped'; r.note = `this PC has not the GPU for it (${p.gpu})`; }
      else if (p.checks) {
        if (!page.url().startsWith(base)) await page.goto(base + 'index.html');
        for (const c of p.checks) if (!(await page.evaluate(c.eval))) throw new Error('not so: ' + c.name);
      } else {
        if (p.intro) { await page.goto(base + 'index.html'); await page.evaluate(() => { document.documentElement.style.zoom = '0.9'; }); }
        else await openAt(p.section);
        if (ffmpeg) { frames = []; await cdpSession.send('Page.startScreencast', { format: 'png', maxWidth: 1280, maxHeight: 800 }); }
        if (p.intro) await intro(); else await lesson(p);
        await sleep(800);
      }
      if (p.intro || !tabs) tabs = readJson(path.join(LOCAL, 'doctor.json'), null)?.tabs || tabs;
    } catch (e) { r.result = 'FAIL'; r.note = e.message.split('\n')[0]; console.log(e.message.slice(0, 900)); }
    if (frames) {
      await cdpSession.send('Page.stopScreencast').catch(() => {});
      if (frames.length) takes.push({ p, r, taken: frames, end: Date.now() });
      frames = null;
    }
    r.seconds = Math.round((Date.now() - started) / 1000);
    if (r.result === 'FAIL') console.log(r.note);
  }
  status(true, 'making the GIFs and videos');
  for (const { p, r, taken, end } of takes) {
    try { r.clip = makeMedia(taken, end, path.join(OUT, OS, 'media', p.id)); r.media = true; } catch (e) { r.note += ` ${e.message}`; }
  }
  for (const p of run) { const r = results.find((x) => x.id === p.id); if (r) writePage(p, r); }
} catch (e) {
  results.length = 0;
  status(false, e.message.split('\n')[0]);
  process.exitCode = 1;
} finally {
  if (page) {
    // no model server is left running, and the learner's own ticks and answers come back
    for (const b of await page.locator('.bgstop:visible:not([disabled])').all().catch(() => [])) await b.click().catch(() => {});
    if (stored) await page.evaluate((own) => { for (const k of Object.keys(localStorage)) if (k.startsWith('nvl:')) localStorage.removeItem(k); for (const [k, v] of own) localStorage.setItem(k, v); }, stored).catch(() => {});
    await page.close().catch(() => {});
  }
  if (saved) putBack();
  if (browser) await browser.close().catch(() => {});   // a browser connected to is only disconnected
  if (results.length) {
    fs.mkdirSync(OUT, { recursive: true });
    status(false, writeIndex(results));
    process.exitCode = results.some((r) => r.result === 'FAIL') ? 1 : 0;
  }
}
