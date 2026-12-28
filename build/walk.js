// The Introduction page's walkthrough: which tabs can run from here (the helper says why not), then record.mjs plays the ticked ones.
(() => {
  const H = window.__HELPER, box = document.getElementById('la-rec');
  if (!H || !box) return;
  box.hidden = false;
  box.querySelector('.la-results').href = 'results/README.md';   // the helper serves it; the published pages have no such file
  const off = document.querySelector('.walkoffline'); if (off) off.hidden = true;
  const b = box.querySelector('#la-record'), line = box.querySelector('.rec-line'), list = box.querySelector('.rec-tabs');
  const head = { 'x-helper-token': H.token, 'content-type': 'application/json' };
  const w = box.querySelector('#la-walk');
  let until = 0, walkUntil = 0, running = false;
  const picked = () => [...list.querySelectorAll('input:checked')].map((i) => i.value);
  const label = () => { b.textContent = Date.now() < until ? 'Press again to start' : 'Record Verification'; b.disabled = running || !picked().length; w.textContent = Date.now() < walkUntil ? 'Press again to start' : 'Record Walkthrough'; w.disabled = running; };

  function row(t) {
    const el = document.createElement('label'); el.className = 'row-opt' + (t.ok ? '' : ' off');
    const c = document.createElement('input'); c.type = 'checkbox'; c.value = t.id; c.checked = t.ok; c.disabled = !t.ok; c.addEventListener('change', label);
    const name = document.createElement('span'); name.className = 'name'; name.textContent = t.title;
    const why = document.createElement('span'); why.className = 'desc'; why.textContent = t.why;
    el.append(c, name, why);
    if (t.places && t.places.length) {
      const side = document.createElement('span'); side.className = 'side-act';
      const pick = document.createElement('select'); pick.className = 'rec-place'; pick.dataset.tab = t.id; pick.setAttribute('aria-label', 'Where to run ' + t.title);
      for (const x of t.places) { const o = document.createElement('option'); o.value = x.id; o.textContent = x.label; pick.append(o); }
      if (t.places.some((x) => x.id === t.chosen)) pick.value = t.chosen;
      side.append(pick); el.append(side);
    }
    return el;
  }
  async function tabs() {
    try { const r = await (await fetch('/api/tabs', { headers: head })).json(); list.replaceChildren(...r.tabs.map(row)); } catch (e) { line.textContent = 'The helper did not answer: ' + e.message; }
    label();
  }
  async function poll() {
    try { const s = await (await fetch('/api/record', { headers: head })).json(); running = !!s.running; if (s.line) line.textContent = 'Recording: ' + s.line; } catch (e) { /* the next poll tries again */ }
    label();
  }
  b.addEventListener('click', async () => {
    if (Date.now() >= until) { until = Date.now() + 3000; label(); setTimeout(label, 3050); return; }
    until = 0; running = true; label();
    const places = Object.fromEntries([...list.querySelectorAll('.rec-place')].map((s) => [s.dataset.tab, s.value]));
    const r = await fetch('/api/record', { method: 'POST', headers: head, body: JSON.stringify({ tabs: picked(), places }) });
    if (!r.ok) line.textContent = (await r.json()).error;
    poll();
  });
  // two presses, as above
  w.addEventListener('click', async () => {
    if (Date.now() >= walkUntil) { walkUntil = Date.now() + 3000; label(); setTimeout(label, 3050); return; }
    walkUntil = 0; running = true; label();
    const r = await fetch('/api/record', { method: 'POST', headers: head, body: JSON.stringify({ walkthrough: true }) });
    if (!r.ok) line.textContent = (await r.json()).error;
    poll();
  });
  tabs(); poll(); setInterval(poll, 3000);
})();
