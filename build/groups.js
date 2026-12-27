// Parts of a lesson (for example NVIDIA / Intel / Compare) shown as tabs: only the chosen part's sections are visible, the sidebar opens
// the same part, and the choice is remembered. A part can name steps ("needs") that must have run on this PC before it makes sense.
(() => {
  const tabs = [...document.querySelectorAll('.grptabs [data-tab]')];
  if (!tabs.length) return;
  const lesson = document.body.dataset.lesson, KEY = 'nvl-tab:' + lesson, H = window.__HELPER;
  const secs = [...document.querySelectorAll('section.sec[data-group], .mactarget[data-group], .allres[data-group]')];
  const ids = tabs.map((t) => t.dataset.tab);
  let active = null;
  try { active = localStorage.getItem(KEY); } catch { /* private mode */ }
  if (!ids.includes(active)) active = ids[0];
  const note = document.getElementById('grpnote');

  async function ran(blocks) {
    if (!H) return null;
    try { return await (await fetch('/api/ran', { method: 'POST', headers: { 'x-helper-token': H.token, 'content-type': 'application/json' }, body: JSON.stringify({ blocks }) })).json(); } catch { return null; }
  }
  async function refreshNotes() {
    for (const t of tabs) {
      if (!t.dataset.needs) continue;
      const needs = JSON.parse(t.dataset.needs), r = await ran(needs.map((n) => n.block));
      const missing = r ? needs.filter((n) => !r[n.block]).map((n) => n.say) : needs.map((n) => n.say);
      t.classList.toggle('ready', !!r && !missing.length);
      t.dataset.missing = missing.join(' and ');
      t.dataset.known = r ? '1' : '';
    }
    showNote();
  }
  function showNote() {
    const t = tabs.find((x) => x.dataset.tab === active);
    if (!note) return;
    if (t && t.dataset.needs && t.dataset.missing) {
      note.hidden = false;
      note.textContent = t.dataset.known ? 'This part compares results you measure yourself. Still to run on this PC: ' + t.dataset.missing + '. The steps below tell you the same when you press Run.' : 'This part compares results measured with the workshop skill running on this PC (' + t.dataset.missing + ').';
    } else if (t && t.dataset.hint) { note.hidden = false; note.textContent = t.dataset.hint; }
    else note.hidden = true;
  }
  function apply(id) {
    active = id;
    try { localStorage.setItem(KEY, id); } catch { /* ignore */ }
    for (const t of tabs) { const on = t.dataset.tab === id; t.setAttribute('aria-selected', String(on)); t.classList.toggle('on', on); }
    const os = document.body.dataset.os || 'win';
    for (const s of secs) s.classList.toggle('grp-off', s.dataset.group !== id || (!!s.dataset.os && s.dataset.os !== os));
    for (const li of document.querySelectorAll('.side li[data-os]')) li.hidden = li.dataset.os !== os;
    for (const li of document.querySelectorAll('li.grp')) { const on = li.dataset.grp === id; li.classList.toggle('open', on); li.querySelector('.grp-h').setAttribute('aria-expanded', String(on)); }
    document.dispatchEvent(new Event('nvl:group'));
    showNote();
  }
  function fromHash() {
    const id = decodeURIComponent(location.hash.slice(1)), el = id && document.getElementById(id);
    if (el && el.dataset.group && el.dataset.group !== active) { apply(el.dataset.group); el.scrollIntoView(); }
  }
  tabs.forEach((t) => t.addEventListener('click', () => apply(t.dataset.tab)));
  document.querySelectorAll('.grp-h').forEach((b) => b.addEventListener('click', () => apply(b.closest('li.grp').dataset.grp)));
  window.addEventListener('hashchange', fromHash);
  document.addEventListener('isw:os', () => apply(active));
  document.addEventListener('isw:ran', refreshNotes);
  // Tabs the setup does not allow are greyed out, with the reason. Read online (no helper), every tab stays readable.
  async function allowed() {
    if (!H) return;
    let list = [];
    try { list = (await (await fetch('/api/tabs', { headers: { 'x-helper-token': H.token } })).json()).lessons || []; } catch { return; }
    for (const t of tabs) {
      const a = list.find((x) => x.id === t.dataset.tab);
      if (!a) continue;
      t.disabled = !a.ok; t.title = a.why;
      const head = document.querySelector('li.grp[data-grp="' + t.dataset.tab + '"] .grp-h');
      if (head) { head.disabled = !a.ok; head.title = a.why; }
    }
    const first = tabs.find((t) => !t.disabled && t.dataset.tab !== 'common') || tabs.find((t) => !t.disabled);
    if (first && tabs.find((t) => t.dataset.tab === active)?.disabled) apply(first.dataset.tab);
  }
  document.addEventListener('isw:ran', allowed);
  apply(active); fromHash(); refreshNotes(); allowed();
})();
