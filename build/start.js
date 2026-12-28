(() => {
  const app = document.getElementById('app');
  const H = window.__HELPER;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = { ok: ['ic ok', '✔'], warn: ['ic warn', '!'], fail: ['ic fail', '✖'] };

  if (!H) {
    app.innerHTML = '<div class="hero warn"><h2>This page needs the workshop helper</h2><p>It checks <strong>your</strong> PC, so it cannot run from a plain web page. Start the workshop from the launcher (the <code>arshu-local-ai</code> skill): it opens this page with the helper running. See <a href="setup.html">Get set up</a>.</p><p>You can still <a href="lessons.html">read the lessons</a>.</p></div>';
    return;
  }
  const call = (p, method = 'GET') => fetch(p, { method, headers: { 'x-helper-token': H.token } }).then((r) => r.json());

  async function check() {
    const KEY = 'nvl:doctor-cache';
    let old = null; if (!H.offline) try { old = JSON.parse(localStorage.getItem(KEY)); } catch { old = null; }
    if (old && old.r) draw(old.r, old.at); else app.innerHTML = '<div class="hero"><h2>Checking your PC...</h2><p>This takes about 10 seconds. It only <strong>looks</strong>: it installs and changes nothing.</p></div>';
    let r;
    try { r = await call('/api/doctor', 'POST'); } catch (e) { app.innerHTML = '<div class="hero bad"><h2>The helper did not answer</h2><p>' + esc(e.message) + '</p></div>'; return; }
    if (!H.offline) try { localStorage.setItem(KEY, JSON.stringify({ r, at: Date.now() })); } catch { /* storage may be off */ }
    draw(r, null);
  }
  function draw(r, staleAt) {
    const blocked = Object.entries(r.lessons).filter(([, v]) => !v.ok);
    const local = ['module-0'];
    const localOk = local.every((id) => r.lessons[id].ok);
    const cls = r.summary.fail ? 'bad' : (r.summary.warn ? 'warn' : 'good');
    const head = r.summary.fail ? 'Something blocks part of the workshop' : (r.summary.warn ? 'Ready, with things worth a look' : 'Your PC is ready');
    const t = r.tabs;
    const which = !t ? '' : (t.nvidia && t.intel ? 'both tabs (NVIDIA and Intel), so Compare works too' : t.nvidia ? 'the NVIDIA tab' : t.intel ? 'the Intel tab' : 'neither tab');
    const sub = localOk ? 'Module 0 (running a model on your own GPU) can run on this PC' + (which ? ': it can run ' + which : '') + '.' : 'Module 0 cannot run on this PC yet: it needs an NVIDIA GPU or an Intel GPU with a working driver. See what to fix below.';
    const rows = r.checks.map((c) => {
      const [ic, ch] = icon[c.status];
      return '<div class="chk"><span class="' + ic + '">' + ch + '</span><div class="lbl">' + esc(c.label) + '</div><div class="det">' + esc(c.detail) + '</div>' + (c.fix && c.status !== 'ok' ? '<div class="fix"><strong>What to do:</strong> ' + esc(c.fix) + '</div>' : (c.fix ? '<div class="det">' + esc(c.fix) + '</div>' : '')) + '</div>';
    }).join('');
    app.innerHTML = (H.offline ? '<div class="hero"><h2>Simulated: a recorded check' + (r.at ? ' of ' + esc(r.at) : '') + '</h2><p>This is what the check found on the computer the recording was made on. Run the downloaded skill to check your own.</p></div>' : '') + (staleAt ? '<div class="hero"><h2>Checking again...</h2><p>This is the result of the last check, made at ' + esc(new Date(staleAt).toLocaleString()) + '. A fresh result replaces it in a few seconds.</p></div>' : '') + '<div class="hero ' + cls + '"><h2>' + head + '</h2><p>' + sub + ' ' + r.summary.ok + ' checks passed, ' + r.summary.warn + ' to look at, ' + r.summary.fail + ' blocking.</p></div>'
      + '<div class="box checks">' + rows + '</div>'
      + '<p class="meta"><span>Everything the lessons create goes in <code>' + esc(r.lab) + '</code> (inside your workspace). Nothing is put on your Desktop.</span></p>'
      + '<div class="row"><a class="btn" href="lessons.html">Continue to the lessons</a><button type="button" class="btn alt" id="again">Check again</button></div>';
    document.getElementById('again').addEventListener('click', check);
    if (blocked.length === 0) window.__doctorOk = true;
  }
  check();
})();
