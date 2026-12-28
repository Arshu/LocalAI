(() => {
  const lesson = document.body.dataset.lesson;
  const KEY = 'nvl:' + lesson;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  let state = load();
  state.done = state.done || {}; state.answers = state.answers || {}; state.notes = state.notes || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: the page still works */ } };

  // ---- Copy: the text is the code block's own text, exactly what the workshop repo has ----
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button.copy');
    if (!b) return;
    const code = b.closest('figure.code').querySelector('pre code').textContent;
    const ok = await copyText(code);
    const old = 'Copy';
    b.textContent = ok ? 'Copied' : 'Copy failed: select the text';
    b.classList.toggle('ok', ok);
    window.__lastCopied = ok ? code : window.__lastCopied;
    setTimeout(() => { b.textContent = old; b.classList.remove('ok'); }, 1600);
  });

  // ---- progress: sections marked done ----
  const sections = [...document.querySelectorAll('section.sec[data-sec]')];
  function paint() {
    const vis = sections.filter((s) => !s.classList.contains('grp-off'));
    const n = vis.filter((s) => state.done[s.dataset.sec]).length;
    for (const s of sections) s.classList.toggle('is-done', !!state.done[s.dataset.sec]);
    for (const m of document.querySelectorAll('[data-mirror]')) m.checked = !!state.done[m.dataset.mirror];
    for (const c of document.querySelectorAll('input[data-done]')) c.checked = !!state.done[c.dataset.done];
    const bar = document.getElementById('bar'), t = document.getElementById('bar-t');
    if (bar) bar.style.width = (vis.length ? Math.round(100 * n / vis.length) : 0) + '%';
    if (t) t.textContent = n + ' of ' + vis.length + ' sections done';
  }
  document.addEventListener('nvl:group', paint);
  document.addEventListener('change', (e) => {
    const c = e.target.closest('input[data-done]');
    if (!c) return;
    state.done[c.dataset.done] = c.checked;
    // The introduction is counted in every part's "N of M sections done": a learner who finishes a step has passed it, so it is ticked
    // too (unless they unticked it themselves), and a finished part reads M of M.
    if (c.checked) for (const s of sections) if (!s.dataset.group && state.done[s.dataset.sec] === undefined) state.done[s.dataset.sec] = true;
    save(); paint();
  });

  // ---- predict: the guess is kept, the expectation revealed on request ----
  for (const box of document.querySelectorAll('[data-predict]')) {
    const id = box.dataset.predict, ta = box.querySelector('textarea');
    ta.value = state.notes['p:' + id] || '';
    ta.addEventListener('input', () => { state.notes['p:' + id] = ta.value; save(); });
    box.querySelector('.reveal').addEventListener('click', () => { box.querySelector('.expect').hidden = false; });
  }
  for (const ta of document.querySelectorAll('textarea[data-reflect]')) {
    ta.value = state.notes['r:' + ta.dataset.reflect] || '';
    ta.addEventListener('input', () => { state.notes['r:' + ta.dataset.reflect] = ta.value; save(); });
  }

  // ---- questions: pick one, press Check ----
  function showQ(q, pick) {
    const right = Number(q.dataset.answer) === pick;
    q.classList.remove('right', 'wrong'); q.classList.add(right ? 'right' : 'wrong');
    q.querySelectorAll('.choice').forEach((c, i) => c.classList.toggle('picked', i === pick));
    q.querySelector('.why').hidden = false;
  }
  for (const q of document.querySelectorAll('.q[data-q]')) {
    const id = q.dataset.q, saved = state.answers[id];
    if (Number.isInteger(saved)) { const r = q.querySelector(`input[value="${saved}"]`); if (r) r.checked = true; showQ(q, saved); }
    q.querySelector('.check').addEventListener('click', () => {
      const r = q.querySelector('input:checked');
      if (!r) return;
      const pick = Number(r.value);
      state.answers[id] = pick; save(); showQ(q, pick);
    });
  }

  // ---- sidebar follows the reading position ----
  const nav = new Map([...document.querySelectorAll('[data-nav]')].map((a) => [a.dataset.nav, a]));
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { nav.forEach((a) => a.classList.remove('on')); nav.get(en.target.id)?.classList.add('on'); }
  }, { rootMargin: '-10% 0px -80% 0px' });
  document.querySelectorAll('section.sec').forEach((s) => io.observe(s));

  // ---- running commands on this PC (only through the local helper, and only after the PC check passed) ----
  const H = window.__HELPER;
  const banner = document.getElementById('helper-banner');
  let helper = null;
  let ready = false;      // this PC passed its check
  const call = (p, method = 'GET', body) => fetch(p, { method, headers: { 'x-helper-token': H.token, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const fill = (t) => (helper ? t.replaceAll('{{LAB}}', helper.lab).replaceAll('{{WORKSPACE}}', helper.workspace) : t);

  // the lesson's commands name the default model: show the chosen one, as the helper runs it
  const withModel = (t) => {
    const base = 'Qwen2.5-7B-Instruct', file = base + '-Q4_K_M.gguf', m = helper.model;
    return t.replaceAll('https://huggingface.co/bartowski/' + base + '-GGUF/resolve/main/' + file, () => m.url).replaceAll(file, () => m.file).replaceAll(base, () => m.name);
  };

  function say(html, cls) { if (banner) { banner.className = 'banner ' + (cls || ''); banner.innerHTML = html; } }

  async function sayServer() {
    let v = {}; try { v = await (await call('/api/server')).json(); } catch { v = {}; }
    const clean = (x) => String(x || '').replace(/[&<>"]/g, '');
    const where = !v.saved ? null : v.provider === 'wsl' ? 'Ubuntu on this PC (free)' : v.provider === 'runpod' ? 'a rented RunPod pod (it starts when you run the first step, after you agree to its price)' : 'your own server ' + clean(v.host);
    if (!where) say('The steps in this lesson run on a <strong>server</strong>, and none is chosen yet. <a href="server.html">Choose one on the Server page</a>.', 'warn');
    else say('Ready. The steps in this lesson run on <strong>' + where + '</strong>, not in your Windows PowerShell. <a href="server.html">Change the server</a>.');
  }

  // ---- the Mac tab: Local or SSH (the SSH connection itself is set up on the Get set up page) ----
  /** A chooser of saved computers; true when there is one to choose. */
  function fillHosts(list, computers, chosen, none) {
    list.textContent = '';
    for (const x of computers) { const o = document.createElement('option'); o.value = x.id; o.textContent = x.id + (x.system ? ' (' + x.system.split(',')[0] + ')' : ''); list.append(o); }
    if (!computers.length) { const o = document.createElement('option'); o.textContent = none; list.append(o); }
    if (computers.some((x) => x.id === chosen)) list.value = chosen;
    return !!computers.length;
  }

  // ---- Compare: the table of every speed result ----
  function initResults() {
    const box = document.querySelector('.allres .restable');
    if (!box || !helper) return;
    const cell = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
    const load = async () => {
      let rows = []; try { rows = (await (await call('/api/results')).json()).rows || []; } catch { return; }
      if (!rows.length) { box.textContent = 'Nothing measured yet. Run a "Measure its speed" step on any tab.'; return; }
      const table = document.createElement('table'), head = document.createElement('tr');
      for (const t of ['Tab', 'Ran on', 'GPU or chip', 'Model', 'pp512', 'tg128', 'Measured']) head.append(cell('th', t));
      table.append(head);
      const best = { pp: Math.max(...rows.map((r) => r.pp)), tg: Math.max(...rows.map((r) => r.tg)) };
      for (const r of rows) {
        const tr = document.createElement('tr');
        tr.append(cell('td', r.tab + ' (' + r.backend + ')'), cell('td', r.where), cell('td', r.gpu), cell('td', String(r.model || '').replace('-Instruct', '')), cell('td', r.pp.toFixed(1), r.pp === best.pp ? 'num best' : 'num'), cell('td', r.tg.toFixed(1), r.tg === best.tg ? 'num best' : 'num'), cell('td', new Date(r.at).toLocaleDateString()));
        table.append(tr);
      }
      box.replaceChildren(table);
    };
    load();
    document.addEventListener('isw:ran', load);
  }

  // the Mac tab and the AMD tab: the same box, Local or a saved computer
  function initMac() {
    initPlace('.mactarget:not(.nvtarget):not(.amdtarget)', 'mac', /^macOS/, { it: 'the Mac', steps: 'Mac steps', local: 'this Mac', localWhy: 'Only when the workshop runs on a Mac.', none: 'no Mac saved yet', save: 'Save your Mac on the Get set up page first.' });
    initPlace('.amdtarget', 'amd', /Radeon|AMD\/ATI|Instinct/i, { it: 'the computer', steps: 'AMD steps', local: 'this computer', localWhy: 'Only when the workshop runs on Linux.', none: 'no computer with an AMD GPU saved', save: 'Save a computer with an AMD GPU on the Get set up page first.' });
  }

  function initPlace(selector, kind, systems, words) {
    const box = document.querySelector(selector);
    if (!box || !helper) return;
    const state = box.querySelector('.macstate'), btn = box.querySelector('.maccheck');
    const radio = (v) => box.querySelector(`input[name="${kind}mode"][value="${v}"]`);
    const list = box.querySelector('.machost');
    const show = (m) => {
      const has = fillHosts(list, (m.computers || []).filter((x) => systems.test(x.system || '')), m.computer, words.none);
      radio('local').disabled = !m.canLocal; radio('ssh').disabled = !has; list.disabled = !has;
      box.querySelector('.maclocalwhy').textContent = m.canLocal ? 'This computer.' : words.localWhy;
      for (const v of ['local', 'ssh']) radio(v).closest('.row-opt').classList.toggle('off', radio(v).disabled);
      if (m.mode && !radio(m.mode).disabled) radio(m.mode).checked = true;
      btn.disabled = !m.mode;
      const said = [...(m.notes || []), ...(m.problems || [])].join(' ');
      state.className = 'macstate ' + (m.ok ? 'good' : (said ? 'bad' : ''));
      state.textContent = m.ok ? 'Ready. The ' + words.steps + ' run on ' + (m.mode === 'local' ? words.local : words.it + ' ' + m.computer) + '. ' + said
        : said ? 'Not ready. ' + said : (has || m.canLocal ? 'Choose where the ' + words.steps + ' run.' : words.save);
    };
    const pick = async () => {
      const mode = box.querySelector(`input[name="${kind}mode"]:checked`)?.value;
      if (!mode) return;
      btn.disabled = true; state.className = 'macstate'; state.textContent = 'Checking ' + words.it + '...';
      try { const r = await (await call('/api/' + kind, 'POST', { mode, computer: list.disabled ? undefined : list.value })).json(); if (r.error) { state.className = 'macstate bad'; state.textContent = r.error; } else show(r); }
      catch (e) { state.className = 'macstate bad'; state.textContent = 'The helper did not answer: ' + e.message; }
      btn.disabled = false;
      document.dispatchEvent(new Event('isw:ran'));
    };
    show(helper[kind] || {});
    for (const r of box.querySelectorAll(`input[name="${kind}mode"]`)) r.addEventListener('change', pick);
    list.addEventListener('change', () => { radio('ssh').checked = true; pick(); });
    btn.addEventListener('click', pick);
  }

  // Run buttons: the Mac's steps show whenever the helper runs (it refuses until the Mac is checked), the PC's only after the PC check.
  // ---- the NVIDIA tab: Local, SSH or a RunPod pod. The choice also says which steps show: Windows or Linux. ----
  function initNvidia() {
    const box = document.querySelector('.nvtarget');
    if (!box || !helper) return;
    const setOs = (os) => { document.body.dataset.os = os; document.dispatchEvent(new Event('isw:os')); };
    const state = box.querySelector('.nvstate'), btn = box.querySelector('.maccheck'), list = box.querySelector('.nvhost');
    const panel = box.querySelector('.podpanel'), podState = box.querySelector('.podstate'), line = box.querySelector('.podplan'), start = box.querySelector('.podstart');
    const radio = (v) => box.querySelector(`input[name="nvmode"][value="${v}"]`);
    const picked = () => box.querySelector('input[name="nvmode"]:checked')?.value;
    let view = helper.nvidia || {}, plan = null, timer = 0, armed = 0;
    const clock = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const say2 = (el, cls, text) => { el.className = 'macstate ' + (el === podState ? 'podstate ' : 'nvstate ') + cls; el.textContent = text; };
    // pods on the account that are not the one in this box, so nobody removes one another workshop is using
    const others = async (own) => {
      const el = box.querySelector('.podothers');
      let a;
      try { a = await (await call('/api/runpod/account')).json(); } catch { return; }
      const rest = (a.pods || []).filter((x) => x.id !== own);
      el.hidden = !rest.length;
      el.textContent = rest.length ? 'Also on your RunPod account: ' + rest.map((x) => x.name + ' (started by ' + x.startedBy + ', $' + x.perHr.toFixed(2) + ' an hour)').join('; ') + '.' : '';
    };
    const pod = (rp) => {
      const p = rp?.pod;
      if (rp?.source) others(p?.id);
      panel.hidden = picked() !== 'runpod' && !p;
      box.querySelector('.podnew').hidden = !!p;
      box.querySelector('.podlive').hidden = !p;
      if (p) box.querySelector('.podsays').textContent = 'Started by Local AI Learning: ' + p.gpu + ' at $' + p.perHr.toFixed(2) + ' an hour. ' + (p.ready ? 'Ready.' : 'Starting: this takes a few minutes.') + ' Removed at ' + clock(p.until) + ' at the latest.';
      clearTimeout(timer);
      if (p && !p.ready) timer = setTimeout(async () => { view.runpod = await (await call('/api/runpod')).json(); if (view.runpod.pod?.ready && picked() === 'runpod') pick(); else pod(view.runpod); }, 10000);
    };
    const show = (m) => {
      view = m;
      const has = fillHosts(list, (m.computers || []).filter((x) => !/^macOS/.test(x.system || '')), m.computer, 'no Linux computer saved');
      radio('local').disabled = !m.canLocal; radio('ssh').disabled = !has; list.disabled = !has; radio('runpod').disabled = !m.runpod?.source;
      box.querySelector('.nvlocalwhy').textContent = !m.canLocal ? 'A Mac has no NVIDIA GPU.' : m.platform === 'win32' ? "This PC's NVIDIA GPU (Windows steps)." : "This computer's NVIDIA GPU (Linux steps).";
      for (const v of ['local', 'ssh', 'runpod']) radio(v).closest('.row-opt').classList.toggle('off', radio(v).disabled);
      if (m.mode && !radio(m.mode).disabled) radio(m.mode).checked = true;
      setOs(m.os || 'win');
      btn.disabled = !m.mode;
      const said = [...(m.notes || []), ...(m.problems || [])].join(' ');
      if (m.ok && m.os === 'win') say2(state, 'good', 'The Windows steps run on this PC.');
      else if (m.ok) say2(state, 'good', 'Ready. The Linux steps run on ' + (m.mode === 'ssh' ? m.computer : m.mode === 'runpod' ? 'the RunPod pod' : 'this computer') + '. ' + said);
      else say2(state, said ? 'bad' : '', said ? 'Not ready. ' + said : 'Choose where the NVIDIA steps run.');
      pod(m.runpod);
    };
    async function pick() {
      const mode = picked();
      if (!mode) return;
      if (mode === 'runpod') {
        view.runpod = await (await call('/api/runpod')).json();
        if (!view.runpod.pod?.ready) { pod(view.runpod); setOs('linux'); say2(state, '', view.runpod.pod ? 'Waiting for the pod to be ready.' : 'Start a pod first. The Linux steps are shown below to read.'); return; }
      }
      btn.disabled = true; say2(state, '', 'Checking...');
      try { const r = await (await call('/api/nvidia', 'POST', { mode, computer: list.disabled ? undefined : list.value })).json(); if (r.error) say2(state, 'bad', r.error); else show(r); }
      catch (e) { say2(state, 'bad', 'The helper did not answer: ' + e.message); }
      btn.disabled = false;
      document.dispatchEvent(new Event('isw:ran'));
    }
    show(view);
    const look = async () => {
      armed = 0; plan = null; start.disabled = true; start.textContent = 'Start a pod';
      line.textContent = 'Looking up what would be rented...';
      const r = await (await call('/api/runpod/plan', 'POST', {})).json();
      if (r.error) { line.textContent = ''; return say2(podState, 'bad', r.error); }
      plan = r.plan;
      line.textContent = plan.name + ': ' + (plan.gpuName ? (plan.count > 1 ? plan.count + ' x ' : '') + plan.gpuName + (plan.memory ? ', ' + plan.memory + ' GB' : '') + (plan.perHr ? ', $' + plan.perHr.toFixed(2) + ' an hour' : '') + ', ' : '') + 'removed after ' + plan.minutes + ' minutes.';
      start.disabled = !!plan.problem;
      say2(podState, plan.problem ? 'bad' : '', plan.problem || 'Price now. Nothing is rented yet.');
    };
    for (const r of box.querySelectorAll('input[name="nvmode"]')) r.addEventListener('change', async () => { pod(view.runpod); await pick(); if (picked() === 'runpod' && !view.runpod?.pod) look(); });
    list.addEventListener('change', () => { radio('ssh').checked = true; pod(view.runpod); pick(); });
    btn.addEventListener('click', pick);

    box.querySelector('.podprices').addEventListener('click', look);
    // renting costs money: the first press says what it will cost, the second rents
    start.addEventListener('click', async () => {
      if (!plan || plan.problem) return;
      if (Date.now() >= armed) { armed = Date.now() + 8000; start.textContent = 'Press again to rent: up to $' + (plan.perHr * plan.minutes / 60).toFixed(2); setTimeout(() => { if (Date.now() >= armed) start.textContent = 'Start a pod'; }, 8100); return; }
      armed = 0; start.textContent = 'Start a pod'; start.disabled = true; say2(podState, '', 'Renting...');
      const r = await (await call('/api/runpod/start', 'POST', { maxPerHr: plan.perHr })).json();
      start.disabled = false;
      if (r.error) return say2(podState, 'bad', r.error);
      say2(podState, '', ''); view.runpod = r; pod(r); document.dispatchEvent(new Event('isw:podnew'));
    });
    const gone = (r) => { view.runpod = r; pod(r); document.dispatchEvent(new Event('isw:podnew')); if (picked() === 'runpod') say2(state, '', 'Start a pod first. The Linux steps are shown below to read.'); };
    box.querySelector('.podremove').addEventListener('click', async () => {
      say2(podState, '', 'Removing...');
      const r = await (await call('/api/runpod/remove', 'POST', {})).json();
      if (r.error) return say2(podState, 'bad', r.error);
      say2(podState, 'good', 'The pod is removed.'); gone(r);
    });
    document.addEventListener('isw:pod', async () => { gone(await (await call('/api/runpod')).json()); });
    if (picked() === 'runpod') pick().then(() => { if (!view.runpod?.pod) look(); });
  }

  function showBars() {
    for (const code of document.querySelectorAll('.runbar code.script')) code.textContent = withModel(fill(code.textContent));
    for (const bar of document.querySelectorAll('.runbar[data-run]')) {
      if (!bar.dataset.where && !ready) continue;   // a step that runs elsewhere is gated by the helper
      const runBtn = bar.querySelector('.run');
      if (runBtn) runBtn.hidden = false;
      bar.querySelector('.copyws').hidden = false;
      bar.querySelector('.copyws').addEventListener('click', async (e) => {
        const text = bar.querySelector('code.script').textContent, ok = await copyText(text), b = e.currentTarget;
        b.textContent = ok ? 'Copied' : 'Copy failed'; if (ok) window.__lastCopiedWs = text;
        setTimeout(() => { b.textContent = 'Copy for this workspace'; }, 1600);
      });
      if (runBtn) runBtn.addEventListener('click', () => runBlock(bar));
    }
  }

  async function initHelper() {
    if (!H) { say('Read-only view: you can read, answer and copy here. To <strong>run</strong> the commands on your PC, open this lesson from the workshop launcher.', 'info'); return; }
    try { helper = await (await call('/api/state')).json(); } catch { say('The workshop helper is not answering. Start the lesson again from the launcher.', 'bad'); return; }
    initMac();
    initNvidia();
    initResults();
    const chosen = document.createElement('p');
    chosen.className = 'runnote';
    chosen.textContent = 'Model: ' + helper.model.name + ' (' + helper.model.gb.toFixed(1) + ' GB). ';
    const change = document.createElement('a'); change.href = 'setup.html#model'; change.textContent = 'Change it on Get set up';
    chosen.append(change); banner?.after(chosen);
    if (H.offline) {
      say('Simulated: <strong>Run</strong> replays what a recorded run printed. In the downloaded skill it runs on your own computer.', 'info');
      for (const b of document.querySelectorAll('.runbar .run')) b.textContent += ' (simulated)';
      ready = true; return;
    }
    const d = helper.doctor, mine = d && d.lessons ? d.lessons[lesson] : null;
    if (helper.platform !== 'win32') { say('The helper is running on this computer. The Windows steps need a Windows PC: use the <strong>Mac</strong> tab, or the Linux steps of the <strong>NVIDIA</strong> tab.', 'info'); return; }
    if (!d) { say('Before you can run the NVIDIA or Intel steps, <a href="start.html">check your PC</a> (it takes about 10 seconds).', 'warn'); return; }
    if (mine && !mine.ok) { say('Your PC check found something that blocks this lesson (' + mine.blockedBy.join(', ') + '). <a href="start.html">See what to fix</a>.', 'bad'); return; }
    if (document.body.dataset.server === '1') await sayServer(); else say('Ready. Commands you run here run on <strong>this PC</strong>, in your workspace folder <code>' + helper.lab + '</code>. Nothing is put on the Desktop. <button type="button" class="linkbtn" id="resetwin">Start a fresh PowerShell window</button>', 'good');
    ready = true;
    const resetWin = document.getElementById('resetwin');
    if (resetWin) resetWin.addEventListener('click', async () => { await call('/api/reset', 'POST', { session: 1 }); await call('/api/reset', 'POST', { session: 2 }); say('A fresh PowerShell window will be used for the next command (variables from earlier steps are gone).', 'info'); });
  }

  // A "Do it for me" step downloads or changes things: ask once, in the page, before it runs.
  function askFirst(bar, box) {
    return new Promise((resolve) => {
      let ask = bar.querySelector('.confirm');
      if (ask) ask.remove();
      ask = document.createElement('div'); ask.className = 'confirm';
      const about = box.querySelector('.about');
      ask.innerHTML = '<p></p><button type="button" class="btn go">Yes, do it</button> <button type="button" class="btn ghost no">Cancel</button>';
      ask.querySelector('p').textContent = (about ? about.textContent : 'This runs a command on your PC.') + ' Go ahead?';
      bar.insertBefore(ask, bar.querySelector('.preview'));
      ask.querySelector('.go').addEventListener('click', () => { ask.remove(); resolve(true); });
      ask.querySelector('.no').addEventListener('click', () => { ask.remove(); resolve(false); });
    });
  }

  // A server step needs a pod that does not exist yet (or is too small): say what it costs and start it only when the learner agrees.
  function askPod(head, gate) {
    const q = gate.quote;
    return new Promise((resolve) => {
      const wrap = document.createElement('div'); wrap.className = 'confirm';
      const p = document.createElement('p');
      p.textContent = (gate.replace ? 'This step needs a bigger pod than the one running. The running pod would be removed, and what you set up on it is lost: the skill prepares the new one with what this module needs. ' : 'This step runs on a server, and none is running yet. ')
        + 'Start a rented pod: ' + q.count + 'x ' + q.gpu + ', about $' + q.perHr.toFixed(2) + ' per hour. You remove it yourself when you finish (the last step of the lesson has a button, and a banner shows while it runs). The price listed here can be lower than what RunPod really charges, so it is checked once the pod exists, and the pod is removed at once if a ' + q.minutes + '-minute run would cost more than $' + q.usdCap.toFixed(2) + '.';
      const idleRow = document.createElement('p');
      const idleLabel = document.createElement('label'); idleLabel.textContent = 'If no step runs for ';
      const idleInput = document.createElement('input'); idleInput.type = 'number'; idleInput.min = '5'; idleInput.max = '120'; idleInput.size = 4; idleInput.value = String(gate.idleMinutes || 30);
      idleLabel.append(idleInput, document.createTextNode(' minutes, remove the pod automatically (you can change this; it never goes above ' + q.minutes + ' minutes in total, whatever happens). '));
      idleRow.append(idleLabel);
      const go = document.createElement('button'); go.type = 'button'; go.className = 'btn go'; go.textContent = 'Yes, start the pod';
      const no = document.createElement('button'); no.type = 'button'; no.className = 'btn ghost no'; no.textContent = 'Cancel';
      wrap.append(p, idleRow, go, document.createTextNode(' '), no); head.after(wrap);
      go.addEventListener('click', async () => {
        const idleMinutes = Math.min(120, Math.max(5, Number(idleInput.value) || 30));
        wrap.remove(); head.className = 'out-h'; head.textContent = 'Starting the pod and signing in... usually one to three minutes.';
        const r = await call('/api/runpod/up', 'POST', { tier: q.tier, usd: q.usdCap, replace: !!gate.replace, idleMinutes }).then((x) => x.json()).catch((e) => ({ error: e.message }));
        if (r.error) { head.className = 'out-h bad'; head.textContent = r.error; resolve(false); } else resolve(true);
      });
      no.addEventListener('click', () => { wrap.remove(); head.className = 'out-h'; head.textContent = 'Cancelled. Nothing was started and nothing costs money.'; resolve(false); });
    });
  }

  async function runBlock(bar, skipAsk) {
    const id = bar.dataset.run, btn = bar.querySelector('.run'), out = bar.querySelector('.out'), pre = out.querySelector('pre'), head = out.querySelector('.out-h');
    const box = bar.closest('.box.action');
    let again = false;
    if (box && !skipAsk && !(await askFirst(bar, box))) return;
    out.hidden = false; pre.textContent = ''; head.className = 'out-h'; head.textContent = H.offline ? 'Replaying a recorded run...' : 'Running...'; btn.disabled = true;
    const lineEls = []; let lastWasRedraw = false;
    const add = (text, isErr, redraw) => {
      if (redraw && lastWasRedraw && lineEls.length) { lineEls[lineEls.length - 1].textContent = text + '\n'; return; }
      const span = document.createElement('span'); span.className = isErr ? 'err' : ''; span.textContent = text + '\n'; pre.appendChild(span); lineEls.push(span);
      lastWasRedraw = !!redraw; pre.scrollTop = pre.scrollHeight;
    };
    try {
      const r = await call('/api/run', 'POST', { block: id, script: (window.__nvlEdited && window.__nvlEdited(id)) || undefined });
      if (!r.ok) {
        const e = await r.json().catch(() => ({}));
        if (e.needsPod) { head.className = 'out-h'; head.textContent = e.error; again = await askPod(head, e.needsPod); return; }
        head.className = 'out-h bad'; head.textContent = e.error || ('The helper refused (' + r.status + ')'); return;
      }
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.t === 'out') add(ev.s, ev.e, ev.r);
          else if (ev.t === 'end' && H.offline) { head.className = 'out-h good'; head.textContent = 'Simulated: what a recorded run printed on ' + ev.at + '. Nothing ran on your computer. Run the downloaded skill to see your own results.'; }
          else if (ev.t === 'end') { const secs = (ev.ms / 1000).toFixed(1); head.className = 'out-h ' + (ev.code === 0 ? 'good' : 'bad'); head.textContent = ev.code === 0 ? 'Finished OK (' + secs + ' s)' : 'Finished with a problem (code ' + ev.code + ', ' + secs + ' s): read the output above'; }
        }
      }
    } catch (e) { head.className = 'out-h bad'; head.textContent = 'Lost the connection to the helper: ' + e.message; }
    finally { btn.disabled = false; document.dispatchEvent(new Event('isw:ran')); if (again) setTimeout(() => runBlock(bar, true), 0); }
  }

  // ---- steps that start a program and leave it running (the model server) ----
  function initBg() {
    if (!H || !helper) return;
    const bars = [...document.querySelectorAll('.bgbar')].filter((b) => ready || b.dataset.where);
    if (!bars.length) return;
    for (const bar of bars) {
      const name = bar.dataset.name, start = bar.querySelector('.bgstart'), stop = bar.querySelector('.bgstop'), st = bar.querySelector('.bgstate');
      for (const code of bar.querySelectorAll('code.script')) code.textContent = fill(code.textContent);
      stop.hidden = false; stop.disabled = true;
      stop.addEventListener('click', async () => { stop.disabled = true; await call('/api/bg/stop', 'POST', { name }); st.textContent = 'Stopping...'; setTimeout(poll, 800); });
      if (!start) continue; // a Stop button only, for a program an earlier step started
      start.hidden = false;
      const cw = bar.querySelector('.copyws'); cw.hidden = false;
      cw.addEventListener('click', async () => { const text = bar.querySelector('code.script').textContent, ok = await copyText(text); cw.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => { cw.textContent = 'Copy for this workspace'; }, 1600); });
      start.addEventListener('click', async () => {
        const r = await call('/api/bg/start', 'POST', { block: bar.dataset.bg, script: (window.__nvlEdited && window.__nvlEdited(bar.dataset.bg)) || undefined }), j = await r.json().catch(() => ({}));
        if (!r.ok) { st.textContent = j.error || ('Could not start (' + r.status + ')'); return; }
        st.textContent = 'Starting...'; poll();
      });
    }
    async function poll() {
      let all = {};
      try { all = await (await call('/api/bg/status')).json(); } catch { return; }
      for (const bar of bars) {
        const s = all[bar.dataset.name], st = bar.querySelector('.bgstate');
        const startB = bar.querySelector('.bgstart'), stopB = bar.querySelector('.bgstop'), live = !!(s && s.running);
        stopB.disabled = !live;
        if (!startB) { st.textContent = live ? 'The server is running: press Stop it, then run the check below.' : (s ? 'Stopped. Now run the check below.' : 'No server is running: run the check below.'); continue; }
        startB.disabled = live;
        const out = bar.querySelector('.out'), pre = out.querySelector('pre'), head = out.querySelector('.out-h');
        if (!s) { if (!/refus|already|Could not|Check your PC|blocked/.test(st.textContent)) st.textContent = 'Not running.'; continue; }
        out.hidden = false; pre.textContent = s.tail.join('\n'); pre.scrollTop = pre.scrollHeight;
        if (s.running && s.ready) { st.textContent = 'Running and ready on ' + (s.url ? s.url.split('/health')[0] : 'http://127.0.0.1:' + s.port) + '. Leave it running for the next steps; stop it when you are done.'; head.className = 'out-h good'; head.textContent = 'Server is up'; }
        else if (s.running) { st.textContent = 'Starting: loading the model onto the GPU (this can take a minute)...'; head.className = 'out-h'; head.textContent = 'Starting'; }
        else { st.textContent = 'Stopped' + (s.code !== null && s.code !== 0 ? ' (it ended with code ' + s.code + ': read the log below)' : '.'); head.className = 'out-h ' + (s.code ? 'bad' : ''); head.textContent = 'Stopped'; }
      }
    }
    poll(); setInterval(poll, 2000);
  }

  // ---- the completion list that ticks itself from what ran here ----
  function initEvidence() { document.querySelectorAll('[data-evidence]').forEach(initEvidenceBox); }
  function initEvidenceBox(box) {
    const nk = (i) => (box.dataset.evidence === lesson ? 'ev:' + i : 'ev:' + box.dataset.evidence + ':' + i);
    const items = [...box.querySelectorAll('li[data-ev]')], btn = box.querySelector('.evcheck');
    let last = null;
    const paint = () => items.forEach((li, i) => {
      const r = last ? last[i] : null, cb = li.querySelector('.evm input'), ic = li.querySelector('.ic'), s = li.querySelector('.evs');
      const mine = !!state.notes[nk(i)], auto = !!(r && r.ok);
      cb.checked = mine;
      ic.textContent = (mine || auto) ? '\u2714' : '\u00b7'; ic.className = 'ic' + ((mine || auto) ? ' ok' : '');
      s.textContent = auto ? '(shown by the output of the step you ran here)' : (r && r.why ? '(' + r.why + ')' : '');
    });
    async function refresh() {
      if (H && helper) { try { last = await (await call('/api/evidence', 'POST', { lesson: box.dataset.evidence })).json(); } catch { last = null; } }
      paint();
    }
    items.forEach((li, i) => li.querySelector('.evm input').addEventListener('change', (e) => { state.notes[nk(i)] = e.target.checked; save(); paint(); }));
    if (btn && H && helper) { btn.hidden = false; btn.addEventListener('click', refresh); }
    document.addEventListener('isw:ran', refresh);
    refresh();
  }

  initHelper().then(() => { showBars(); initBg(); initEvidence(); });

  document.getElementById('reset')?.addEventListener('click', () => {
    if (!confirm('Forget what you ticked, answered and wrote on this lesson?')) return;
    state = { done: {}, answers: {}, notes: {} }; save(); location.reload();
  });
  paint();
})();
