// The Analysis tab: the pods on the account now, and what the lessons used. Read from the helper every 10 seconds.
// This file is the same, byte for byte, in Local AI Learning and Edge AI Learning: change both together.
(() => {
  const H = window.__HELPER, box = document.getElementById('usage');
  if (!H || !box) return;
  box.hidden = false;
  document.querySelector('.usageoffline').hidden = true;
  const get = async (url) => (await fetch(url, { headers: { 'x-helper-token': H.token } })).json();
  const time = (s) => (s < 90 ? Math.round(s) + ' s' : s < 5400 ? (s / 60).toFixed(1) + ' min' : (s / 3600).toFixed(1) + ' h');
  const money = (n) => '$' + (n < 0.1 ? n.toFixed(3) : n.toFixed(2));
  const when = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');
  const count = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
  const fill = (name, rows, empty) => {
    const body = box.querySelector('[data-table=' + name + '] tbody'), columns = box.querySelectorAll('[data-table=' + name + '] th').length;
    body.textContent = '';
    for (const row of rows.length ? rows : [[empty]]) {
      const tr = document.createElement('tr');
      for (const v of row) { const td = document.createElement('td'); td.textContent = v; if (!rows.length) td.colSpan = columns; tr.append(td); }
      body.append(tr);
    }
  };

  async function account() {
    const checked = box.querySelector('.podchecked');
    let a;
    try { a = await get('/api/runpod/account'); } catch { checked.textContent = 'The helper did not answer.'; return; }
    checked.textContent = (a.error ? 'Check failed at ' : 'Last checked at ') + new Date().toLocaleTimeString() + '.';
    box.querySelector('.accountsays').textContent = a.error ? 'RunPod could not be asked: ' + a.error : !a.key ? 'No RunPod key is saved: add one on Get set up.' : count(a.pods.length, 'pod') + ' on the account.';
    const age = (p) => (!p.since ? 'unknown' : time((Date.now() - p.since) / 1000) + (Date.now() - p.since > 3600000 ? ' : over an hour, is it still needed?' : ''));
    fill('account', a.pods.map((p) => [p.name, p.startedBy, p.gpu || '-', money(p.perHr), when(p.since), age(p)]), a.error || !a.key ? 'Not known.' : 'No pod is running.');
  }

  async function usage(fresh) {
    let u;
    try { u = await get('/api/usage' + (fresh ? '?fresh=1' : '')); } catch { return; }
    const t = u.total;
    box.querySelector('.usagetotal').textContent = (t.pods
      ? count(t.pods, 'pod') + ' started here, ' + time(t.seconds) + ' in all, estimated ' + money(t.cost) + '. Billed by RunPod: ' + (t.billedPods ? money(t.billed) + (t.billedPods < t.pods ? ' for ' + t.billedPods + ' of them so far' : '') : 'nothing posted yet') + '. Lesson steps ran on them for ' + time(t.stepSeconds) + '.'
      : 'No pod has been started here yet.')
      + (t.monthPods ? ' Over the last 30 days RunPod billed ' + money(t.monthBilled) + ' for ' + count(t.monthPods, 'pod') + ', ' + time(t.monthSeconds) + ', whoever started them.' : '')
      + (u.billedError ? ' RunPod billing could not be read: ' + u.billedError : '');
    const existed = (p) => (p.seconds === null ? '-' : p.estimated ? time(p.seconds) + ' (at most)' : time(p.seconds) + (p.running ? ' (running)' : ''));
    // a pod that was not seen being removed has no estimate worth showing: its time limit is not what was used
    const estimate = (p) => (p.cost === null ? '-' : p.estimated ? 'at most ' + money(p.cost) : money(p.cost));
    fill('pods', u.pods.map((p) => [
      when(p.start), p.name || p.id, p.startedBy || 'Not recorded here', p.gpu ? (p.count > 1 ? p.count + ' x ' : '') + p.gpu : '-',
      p.perHr === null ? '-' : money(p.perHr), p.limitMinutes ? p.limitMinutes + ' min, up to ' + money(p.upTo) : '-', existed(p), estimate(p),
      p.billed === null ? 'not posted yet' : money(p.billed) + ' (' + time(p.billedSeconds) + ')', p.here ? p.steps + ' in ' + time(p.stepSeconds) : '-',
    ]), 'Nothing yet.');
    fill('steps', u.steps.map((s) => [s.group.replace('module-', 'Module '), s.place, String(s.steps), String(s.failed), time(s.seconds), s.cost ? money(s.cost) : '-']), 'No step has been run yet.');
    fill('ssh', u.ssh.map((c) => [c.computer, String(c.connects), String(c.failed), time(c.seconds), when(c.last)]), 'No computer has been connected to yet.');
  }

  const button = box.querySelector('.podcheck');
  button.addEventListener('click', async () => {
    button.disabled = true;
    box.querySelector('.podchecked').textContent = 'Checking.';
    await Promise.all([account(), usage(true)]);
    button.disabled = false;
  });
  account(); setInterval(account, 30000);
  usage(); setInterval(usage, 10000);
})();
