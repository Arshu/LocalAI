// Reading online: there is no helper, so this stands in for it and simulates it. The pages then look and behave as in the skill:
// Run replays what a recorded run printed, a pod is "started" and "removed" at recorded prices, a server starts and stops, the
// model and pod choices are kept. All of it lives in this browser tab: nothing runs, is rented or costs anything. The fields that
// take a key or a password stay locked. With the skill running, the helper has set window.__HELPER and this does nothing.
// This file is the same, byte for byte, in Local AI Learning and Edge AI Learning: change both together.
(() => {
  if (window.__HELPER) return;
  const R = window.__REPLAY || { steps: {}, site: {} }, site = R.site || {};
  window.__HELPER = { token: '', offline: true };
  const NO_SECRETS = 'Locked on the website: never type a key or password here. Available when you run the downloaded skill.';

  // what the visitor has done in this tab
  const KEY = 'sim:' + (site.name || '');
  const fresh = () => ({ pod: null, pods: [], own: [], ran: {}, bg: {}, model: site.modelView?.chosen, small: site.modelView?.small, choice: site.pods?.chosen, minutes: 60, nv: '', record: null });
  let S;
  try { S = JSON.parse(sessionStorage.getItem(KEY)); } catch { S = null; }
  S = { ...fresh(), ...S };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage off: the page still works */ } };

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const READY_MS = 8000;
  const model = () => { const m = (site.modelView?.models || []).find((x) => x.id === S.model) || site.model || {}; return { ...m, gb: (m.bytes || 0) / 1e9 }; };
  const offers = () => R.offers?.list || [];

  // ---- the pod ----
  const podView = () => {
    if (S.pod && Date.now() >= S.pod.until) removePod();
    if (S.pod) S.pod.ready = Date.now() - S.pod.since >= READY_MS;
    return { source: 'added', pod: S.pod };
  };
  function removePod() {
    const p = S.pod;
    if (!p) return;
    const h = S.pods.find((x) => x.id === p.id);
    if (h) h.end = Math.min(Date.now(), p.until);
    S.pod = null; save();
  }
  function plan(role) {
    const need = role === 'multi' ? 2 : 1, chosen = typeof S.choice === 'string' ? S.choice : S.choice?.[role || 'single'];
    const mine = S.own.find((p) => p.id === chosen), m = model();
    if (mine) return { name: mine.name, gpu: mine.gpu, gpuName: mine.gpuName, count: mine.count, minutes: mine.minutes, perHr: (offers().find((o) => o.id === mine.gpu)?.perHr || 0) * mine.count, problem: '' };
    const o = offers().find((x) => x.memory >= (m.podGb || 0));
    if (!o) return { name: 'Cheapest that fits', minutes: S.minutes, problem: 'No recorded GPU holds this model.' };
    return { name: 'Cheapest that fits', gpu: o.id, gpuName: o.name, count: need, memory: o.memory, minutes: S.minutes, perHr: o.perHr * need, problem: '' };
  }
  function startPod(body) {
    const p = plan(body.role);
    if (p.problem) return { error: p.problem };
    if (S.pod) return { error: 'A pod is running already. Remove it first.' };
    const now = Date.now(), id = 'sim-' + now.toString(36);
    S.pod = { id, gpu: p.gpuName, count: p.count, perHr: p.perHr, since: now, until: now + p.minutes * 60000, ready: false };
    S.pods.unshift({ id, gpu: p.gpuName, count: p.count, perHr: p.perHr, start: now, limitMinutes: p.minutes, end: 0, steps: 0 });
    save();
    return podView();
  }
  function usage() {
    const pods = S.pods.map((p) => {
      const seconds = ((p.end || Date.now()) - p.start) / 1000, cost = p.perHr * seconds / 3600;
      return { ...p, name: 'simulated', startedBy: site.title, seconds, estimated: false, running: !p.end, cost, upTo: p.perHr * p.limitMinutes / 60, billed: null, here: true, stepSeconds: p.steps * 3 };
    });
    const sum = (k) => pods.reduce((n, p) => n + p[k], 0);
    const groups = {};
    for (const [id, r] of Object.entries(S.ran)) {
      const g = (groups[r.lesson] ||= { group: r.lesson, place: r.pod ? 'RunPod' : 'This PC', steps: 0, failed: 0, seconds: 0, cost: 0 });
      g.steps++; g.seconds += 3; if (r.pod) g.cost += r.pod * 3 / 3600;
    }
    return { total: { pods: pods.length, seconds: sum('seconds'), cost: sum('cost'), billed: 0, billedPods: 0, stepSeconds: sum('stepSeconds'), monthPods: 0 }, pods, steps: Object.values(groups), ssh: [] };
  }

  // ---- a step: the recorded output, streamed line by line as the helper streams a real one ----
  function replay(id) {
    const step = R.steps[id], info = site.steps?.[id] || {};
    if (info.server || (S.nv === 'runpod' && info.where === 'nv')) {
      const p = podView().pod;
      if (!p?.ready) return json({ error: p ? 'The pod is still starting. Wait until it says ready.' : 'No pod is running: start one in the box at the top of the lesson.' }, 412);
      if (info.gpus > p.count) return json({ error: `This lesson needs ${info.gpus} GPUs and the running pod has ${p.count}. Remove it and start the pod offered at the top of the lesson.` }, 412);
    }
    if (!step) return json({ error: 'No run of this step was recorded, so it cannot be simulated. It runs in the downloaded skill.' }, 404);
    const lines = step.text.split('\n'), enc = new TextEncoder();
    let i = 0;
    return new Response(new ReadableStream({
      async pull(c) {
        await wait(Math.min(120, 2500 / lines.length));
        if (i < lines.length) return c.enqueue(enc.encode(JSON.stringify({ t: 'out', s: lines[i++] }) + '\n'));
        S.ran[id] = { lesson: info.lesson || 'module', pod: S.pod && (info.server || S.nv === 'runpod') ? S.pod.perHr : 0 };
        const h = S.pod && S.pods.find((x) => x.id === S.pod.id);
        if (h && S.ran[id].pod) h.steps++;
        save();
        c.enqueue(enc.encode(JSON.stringify({ t: 'end', code: 0, ms: 0, at: step.at }) + '\n')); c.close();
      },
    }));
  }

  // ---- a program a step leaves running (the model server) ----
  const bgStatus = () => Object.fromEntries(Object.entries(S.bg).map(([name, b]) => [name, { running: b.running, ready: b.running && Date.now() - b.since > 4000, port: b.port, code: 0, url: '',
    tail: b.running && R.steps[b.block] ? ['Simulated: the log of a recorded run. No server was started on any computer.', ...R.steps[b.block].text.split('\n').slice(-12)]
      : ['Simulated: no server was started on any computer.', b.running ? 'The downloaded skill shows the server\'s own log here.' : 'Stopped.'] }]));

  const nvView = () => ({ canLocal: true, platform: 'win32', computers: [], runpod: podView(), mode: S.nv || undefined, ok: !!S.nv, os: S.nv === 'runpod' ? 'linux' : 'win', notes: [], problems: [] });
  const walkTabs = () => (site.walkTabs || []).map((t) => ({ ...t, ok: true, why: 'As in the skill.', places: t.places || [], chosen: 'local' }));
  const pods = () => ({ chosen: S.choice, minutes: S.minutes, own: S.own });
  const models = () => ({ chosen: S.model, small: S.small, models: site.modelView?.models || [] });

  const answers = {
    '/api/state': () => ({ helper: true, offline: true, workspace: '<workspace>', lab: '<workspace>\\lab', platform: 'win32', model: model(), doctor: null, mac: { computers: [] }, amd: { computers: [] }, nvidia: nvView() }),
    '/api/doctor': async () => { await wait(1500); return R.doctor || { summary: { ok: 0, warn: 0, fail: 0 }, checks: [], lessons: {}, lab: '<workspace>\\lab' }; },
    '/api/model': (b) => { if (b.id) S.model = b.id; if (b.small) S.small = b.small; save(); return b.add || b.remove ? { error: NO_SECRETS.replace('Locked on the website: never type a key or password here. ', '') } : models(); },
    '/api/pods': (b) => {
      if (b.add) S.own.push({ ...b.add, id: 'pod:' + Date.now().toString(36) });
      else if (b.remove) S.own = S.own.filter((p) => p.id !== b.remove);
      else if (b.minutes) S.minutes = b.minutes;
      else if (b.id) S.choice = b.role ? { ...S.choice, [b.role]: b.id } : b.id;
      save(); return pods();
    },
    '/api/nvidia': (b) => { if (b.mode) { S.nv = b.mode; save(); } return nvView(); },
    '/api/runpod': () => podView(),
    '/api/runpod/account': () => ({ key: true, pods: podView().pod ? [{ id: S.pod.id, name: site.prefix + 'simulated', startedBy: site.title, gpu: S.pod.gpu, perHr: S.pod.perHr, since: S.pod.since }] : [] }),
    '/api/runpod/offers': () => ({ offers: offers() }),
    '/api/runpod/plan': (b) => ({ plan: plan(b.role) }),
    '/api/runpod/start': async (b) => { await wait(1500); return startPod(b); },
    '/api/runpod/remove': async () => { await wait(800); removePod(); return podView(); },
    '/api/ssh': () => ({ computers: [] }),
    '/api/tabs': () => ({ lessons: site.lessonTabs || [], tabs: walkTabs() }),
    '/api/results': () => ({ rows: R.results || [] }),
    '/api/usage': () => usage(),
    '/api/ran': (b) => Object.fromEntries((b.blocks || []).map((id) => [id, !!S.ran[id]])),
    '/api/evidence': (b) => (site.evidence?.[b.lesson] || []).map((r) => ({ ok: !!(r.block && S.ran[r.block]), why: r.block && !S.ran[r.block] ? 'Run that step here first.' : '' })),
    '/api/record': (b) => {
      if ('walkthrough' in b || b.tabs) S.record = { since: Date.now(), walkthrough: b.walkthrough === true };
      if (b.walkthrough === true && site.tour) { S.tour = 'intro'; setTimeout(tour, 600); }
      save();
      if (S.tour) return { running: true, line: 'playing the walkthrough (simulated)' };
      const age = S.record ? Date.now() - S.record.since : Infinity;
      if (age < 9000) return { running: true, line: (age < 3000 ? 'opening the introduction' : age < 6000 ? 'Check my PC' : 'saving the recording') + ' (simulated)' };
      return { running: false, line: S.record ? 'finished (simulated): nothing was recorded on your computer' : '' };
    },
    '/api/recordings': () => ({ size: 0 }),
    '/api/cache': () => ({ size: 0 }),
    '/api/reset': () => ({ ok: true }),
    '/api/bg/status': () => bgStatus(),
    '/api/bg/start': (b) => { const info = site.steps?.[b.block] || {}; S.bg[info.name || b.block] = { block: b.block, running: true, since: Date.now(), port: info.port || 8080 }; S.ran[b.block] = { lesson: info.lesson || 'module', pod: 0 }; save(); return { ok: true }; },
    '/api/bg/stop': (b) => { if (S.bg[b.name]) S.bg[b.name].running = false; save(); return { ok: true }; },
  };
  const real = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!url.startsWith('/api/')) return real(input, init);
    const path = url.split('?')[0], body = init.body ? JSON.parse(init.body) : {};
    if (path === '/api/run') return replay(body.block);
    if (!answers[path]) return json({ error: 'Available when you run the downloaded skill.' }, 409);
    const out = await answers[path](body);
    return json(out, out?.error && !('pods' in out) ? 409 : 200);
  };

  // ---- the walkthrough: the same steps record.mjs plays for the skill (the introduction, then the next page), played in this tab ----
  const here = () => location.pathname.split('/').pop() || 'index.html';
  const stopped = () => !S.tour;
  function endTour() { S.tour = null; save(); document.getElementById('sim-tour')?.remove(); document.getElementById('sim-pointer')?.remove(); }
  function saying(text) {
    let bar = document.getElementById('sim-tour');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'sim-tour';
      bar.style.cssText = 'position:fixed;left:50%;bottom:40px;transform:translateX(-50%);z-index:2147483646;background:#14202e;color:#fff;border-radius:10px;padding:10px 16px;display:flex;gap:14px;align-items:center;box-shadow:0 4px 18px #0005';
      const line = document.createElement('span'), stop = document.createElement('button');
      stop.type = 'button'; stop.textContent = 'Stop'; stop.addEventListener('click', endTour);
      bar.append(line, stop); document.body.append(bar);
    }
    bar.firstChild.textContent = 'Walkthrough, simulated: ' + text;
  }
  async function find(want) {
    for (let i = 0; i < 50 && !stopped(); i++) {
      const el = want.sel ? document.querySelector(want.sel)
        : [...document.querySelectorAll('h1,h2,h3,h4,a,button,summary,td,th,li,span,strong,b,div,p')].find((e) => !e.closest('#sim-tour') && e.offsetParent && e.textContent.includes(want.text) && ![...e.children].some((c) => c.textContent.includes(want.text)));
      if (el) return el;
      await wait(200);
    }
    return null;
  }
  async function glide(el, block = 'center') { el.scrollIntoView({ block, behavior: 'smooth' }); await wait(900); }
  async function point(el) {
    const r = el.getBoundingClientRect();
    let dot = document.getElementById('sim-pointer');
    if (!dot) { dot = document.createElement('div'); dot.id = 'sim-pointer'; dot.style.cssText = 'position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px;border-radius:50%;border:3px solid #d00;pointer-events:none;transition:left .4s,top .4s;left:50%;top:50%'; document.body.append(dot); }
    dot.getBoundingClientRect(); dot.style.left = r.left + r.width / 2 + 'px'; dot.style.top = r.top + r.height / 2 + 'px';
    await wait(700);
  }
  async function tour() {
    const t = site.tour;
    if (!t || !S.tour) return;
    if (S.tour === 'intro') {
      if (here() !== 'index.html') return void (location.href = 'index.html');
      saying('the introduction'); await wait(1400);
      const what = await find({ text: 'What you will do' });
      if (what && !stopped()) { await glide(what); await wait(900); }
      window.scrollTo({ top: 0, behavior: 'smooth' }); await wait(900);
      const link = await find({ sel: `.topnav a[href="${t.page}"]` });
      if (stopped() || !link) return endTour();
      saying('opening ' + t.label); await point(link);
      if (stopped()) return;
      S.tour = 'next'; save(); link.click();
      return;
    }
    if (here() !== t.page) return endTour();
    saying(t.label);
    await find(t.ready); await wait(1400);
    for (const want of t.look) {
      const el = stopped() ? null : await find(want);
      if (el) { await glide(el, want.block); await wait(1400); }
    }
    if (stopped()) return;
    saying('finished'); await wait(1600);
    if (stopped()) return;
    endTour(); location.href = 'walk.html';
  }

  // nothing on a public page takes a key, a password or an address to connect to; adding a model asks another site, so it is off too
  const LOCKED = '#runpod input, #runpod button, #ssh input, #ssh button, .modeladd input, .modeladd button';
  const PANELS = 'section.ui, #la-rec, .podtarget, .mactarget';
  function lock() {
    for (const el of document.querySelectorAll(LOCKED)) if (!el.disabled) { el.disabled = true; el.title = NO_SECRETS; }
    for (const panel of document.querySelectorAll(PANELS)) {
      if (panel.querySelector(':scope > .simnote')) continue;
      const note = document.createElement('p'); note.className = 'simnote';
      note.textContent = panel.id === 'runpod' || panel.id === 'ssh' ? NO_SECRETS : 'Simulated: it behaves as in the skill, but nothing runs, is rented or costs anything.';
      panel.prepend(note);
    }
    const key = document.querySelector('#runpod .rpstate'), said = 'Simulated: no key is needed or stored on this website.';
    if (key && key.textContent !== said) { key.textContent = said; key.className = 'macstate rpstate'; }
    for (const a of document.querySelectorAll('a.la-results')) if (site.results && a.getAttribute('href') !== site.results) a.href = site.results;
    // the walkthrough the skill recorded, shown when the visitor "records" one
    const rec = document.getElementById('la-rec');
    if (rec && site.walkGif && S.record?.walkthrough && !S.tour && !rec.querySelector('.simgif')) {
      const fig = document.createElement('figure'); fig.className = 'simgif';
      const img = document.createElement('img'); img.src = site.walkGif; img.alt = 'A walkthrough recorded by the skill'; img.style.maxWidth = '100%';
      const cap = document.createElement('figcaption'); cap.textContent = 'A walkthrough the skill recorded earlier. Yours is recorded on your computer.';
      fig.append(img, cap); rec.append(fig);
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('offline');
    lock();
    new MutationObserver(lock).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'href'] });
    tour();
  });
})();
