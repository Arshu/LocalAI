// The Analysis tab: what the lessons used, read from the helper every 10 seconds.
(() => {
  const H = window.__HELPER, box = document.getElementById('usage');
  if (!H || !box) return;
  box.hidden = false;
  document.querySelector('.usageoffline').hidden = true;
  const time = (s) => (s < 90 ? Math.round(s) + ' s' : s < 5400 ? (s / 60).toFixed(1) + ' min' : (s / 3600).toFixed(1) + ' h');
  const money = (n) => '$' + (n < 0.1 ? n.toFixed(3) : n.toFixed(2));
  const when = (t) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fill = (name, rows, empty) => {
    const body = box.querySelector('[data-table=' + name + '] tbody'), columns = box.querySelectorAll('[data-table=' + name + '] th').length;
    body.textContent = '';
    for (const row of rows.length ? rows : [[empty]]) {
      const tr = document.createElement('tr');
      for (const v of row) { const td = document.createElement('td'); td.textContent = v; if (!rows.length) td.colSpan = columns; tr.append(td); }
      body.append(tr);
    }
  };
  async function show(fresh) {
    let u;
    try { u = await (await fetch('/api/usage' + (fresh === true ? '?fresh=1' : ''), { headers: { 'x-helper-token': H.token } })).json(); } catch { return; }
    const t = u.total, bill = u.bill || [];
    const sum = (key) => bill.reduce((n, x) => n + x[key], 0);
    box.querySelector('.usagetotal').textContent = t.pods ? t.pods + (t.pods === 1 ? ' pod' : ' pods') + ' started here. Lesson steps ran on them for ' + time(t.stepSeconds) + '.' : 'No pod has been started here since this tab was added.';
    // cost is what RunPod billed; before its record arrives, only a pod seen running or seen removed gets an estimate
    const cost = (p) => p.billed ? money(p.billed.usd) + ' billed' : p.running ? 'about ' + money(p.cost) + ' so far' : p.estimated ? 'waiting for RunPod' : 'about ' + money(p.cost) + ', not billed yet';
    const lasted = (p) => p.billed ? time(p.billed.seconds) : p.estimated ? 'not seen' : time(p.seconds) + (p.running ? ' (running)' : '');
    fill('pods', u.pods.map((p) => [when(p.start), p.gpu, money(p.perHr), lasted(p), cost(p), p.steps + ' in ' + time(p.stepSeconds)]), 'Nothing yet.');
    box.querySelector('.billsays').textContent = u.billError ? 'RunPod could not be asked: ' + u.billError : bill.length ? money(sum('usd')) + ' billed for ' + bill.length + (bill.length === 1 ? ' pod' : ' pods') + ', ' + time(sum('seconds')) + ' in all.' : 'RunPod has no pod records for your key yet.';
    fill('bill', bill.map((x) => [new Date(x.day).toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' }), x.name || x.id, x.startedBy || 'Not recorded here', time(x.seconds), money(x.usd)]), 'Nothing yet.');
    fill('tabs', u.tabs.map((l) => [l.tab, l.place, String(l.steps), String(l.failed), time(l.seconds), l.cost ? money(l.cost) : 'none']), 'No step has been run yet.');
    fill('ssh', u.ssh.map((c) => [c.computer, String(c.connects), String(c.failed), time(c.seconds), when(c.last)]), 'No computer has been connected to yet.');
  }
  async function account() {
    let a;
    const checked = box.querySelector('.podchecked');
    try { a = await (await fetch('/api/runpod/account', { headers: { 'x-helper-token': H.token } })).json(); } catch { checked.textContent = 'The helper did not answer.'; return; }
    checked.textContent = (a.error ? 'Check failed at ' : 'Last checked at ') + new Date().toLocaleTimeString() + '.';
    box.querySelector('.accountsays').textContent = a.error ? 'RunPod could not be asked: ' + a.error : !a.key ? 'No RunPod key is saved: add one on Get set up.' : a.pods.length + (a.pods.length === 1 ? ' pod' : ' pods') + ' on the account.';
    fill('account', a.pods.map((p) => [p.name, p.startedBy, money(p.perHr), p.since ? when(p.since) : 'unknown', p.since ? time((Date.now() - p.since) / 1000) + (Date.now() - p.since > 3600000 ? ' : over an hour, is it still needed?' : '') : 'unknown']), a.error || !a.key ? 'Not known.' : 'No pod is running.');
  }
  const button = box.querySelector('.podcheck');
  button.addEventListener('click', async () => {
    button.disabled = true;
    box.querySelector('.podchecked').textContent = 'Checking.';
    await Promise.all([account(), show(true)]);
    button.disabled = false;
  });
  show(); setInterval(show, 10000);
  account(); setInterval(account, 30000);
})();
