// The Get set up page's list of computers reached over SSH, and the form that adds one. Only with the workshop helper: read online, the form stays hidden. The password goes to the
// helper on this PC once and is not kept, here or there.
(() => {
  const box = document.getElementById('ssh');
  const H = window.__HELPER;
  if (!box || !H) return;
  const $ = (s) => box.querySelector(s);
  const form = $('form'), state = $('.macstate'), trust = $('.mactrust');
  const call = (p, method = 'GET', body) => fetch(p, { method, headers: { 'x-helper-token': H.token, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).then((r) => r.json());
  const type = () => form.elements.type.value;
  const say = (text, cls) => { state.className = 'macstate ' + (cls || ''); state.textContent = text; };
  const showFields = () => { for (const el of box.querySelectorAll('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(type()); trust.hidden = true; };

  async function send(extra) {
    const f = form.elements;
    const body = { type: type(), host: (type() === 'alias' ? f.alias : f.host).value, user: f.user.value, port: f.port.value, keyPath: f.keyPath.value, secret: f.password.value, ...extra };
    trust.hidden = true; say('Connecting...');
    let r; try { r = await call('/api/ssh/connect', 'POST', body); } catch (e) { return say('The helper did not answer: ' + e.message, 'bad'); }
    if (r.error) return say(r.error, 'bad');
    if (r.trust) {
      say('This computer is new to this PC. Its fingerprint is ' + r.trust.fingerprint + '. To compare, run on that computer: ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub', '');
      trust.hidden = false; trust.onclick = () => send({ trust: r.trust.fingerprint });
      return;
    }
    f.password.value = '';
    say('Saved: ' + r.label + (r.system ? ' (' + r.system + ')' : '') + '.' + (r.installedKey ? ' A key was added to that computer and the password was not kept.' : '') + ' Next: Check my PC.', 'good');
    show();
  }

  box.hidden = false;
  form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  form.addEventListener('change', (e) => { if (e.target.name === 'type') showFields(); });
  async function show() {
    const list = $('.sshlist');
    const { computers = [] } = await call('/api/ssh');
    list.textContent = '';
    for (const c of computers) {
      const li = document.createElement('li'), dot = document.createElement('span'), name = document.createElement('span'), sys = document.createElement('span'), side = document.createElement('span'), rm = document.createElement('button');
      dot.className = 'dot'; name.className = 'name'; name.textContent = c.id; sys.className = 'desc'; sys.textContent = c.system || '';
      side.className = 'side-act'; rm.type = 'button'; rm.className = 'quiet'; rm.textContent = 'Remove';
      rm.addEventListener('click', async () => { await call('/api/ssh/remove', 'POST', { id: c.id }); show(); });
      side.append(rm); li.append(dot, name, sys, side); list.append(li);
    }
    $('.sshsaved').hidden = !computers.length;
    $('.macnext').hidden = !computers.length;
    document.dispatchEvent(new Event('isw:setup'));
  }
  show();
  showFields();
})();

// RunPod on the same page: which key is in use, and adding one. The key goes to the helper only and is never shown.
(() => {
  const H = window.__HELPER, box = document.getElementById('runpod');
  if (!H || !box) return;
  box.hidden = false;
  const state = box.querySelector('.rpstate'), form = box.querySelector('form'), forget = box.querySelector('.rpforget');
  const call = async (p, body) => (await fetch(p, { method: body ? 'POST' : 'GET', headers: { 'x-helper-token': H.token, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })).json();
  const show = (v, tested) => {
    forget.hidden = v.source !== 'added';
    state.className = 'macstate rpstate ' + (tested ? 'good' : '');
    state.textContent = v.source ? (v.source === 'env' ? 'Using RUNPOD_API_KEY from this computer.' : 'Using the key you added.') + (tested ? ' RunPod accepted it.' : ' Press Save and test to try it.') : 'No key yet.';
  };
  const bad = (m) => { state.className = 'macstate rpstate bad'; state.textContent = m; };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = form.apikey.value; form.apikey.value = '';
    state.className = 'macstate rpstate'; state.textContent = 'Asking RunPod...';
    const r = await call('/api/runpod/key', { key });
    if (r.error) bad(r.error); else show(r, true);
    document.dispatchEvent(new Event('isw:setup'));
  });
  forget.addEventListener('click', async () => { const r = await call('/api/runpod/forget', {}); if (r.error) bad(r.error); else show(r); document.dispatchEvent(new Event('isw:setup')); });
  call('/api/runpod').then((v) => show(v));
})();

// What the setup allows, on the same page; it follows every save and removal.
(() => {
  const H = window.__HELPER, box = document.getElementById('canrun');
  if (!H || !box) return;
  const list = box.querySelector('.canrun');
  const load = async () => {
    let tabs = [];
    try { tabs = (await (await fetch('/api/tabs', { headers: { 'x-helper-token': H.token } })).json()).lessons || []; } catch { return; }
    list.textContent = '';
    for (const x of tabs.filter((y) => y.id !== 'common')) {
      const li = document.createElement('li'), dot = document.createElement('span'), name = document.createElement('span'), why = document.createElement('span');
      dot.className = x.ok ? 'dot' : 'dot off'; name.className = 'name'; name.textContent = x.title; why.className = 'desc'; why.textContent = x.why;
      li.append(dot, name, why); list.append(li);
    }
    box.hidden = false;
  };
  document.addEventListener('isw:setup', load);
  load();
})();
