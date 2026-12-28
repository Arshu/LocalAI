// Edit, Restore and Save beside Copy on every command. Run and Copy use the SAVED version if there is one, otherwise the original;
// text typed but not saved never runs. Saved versions live in this browser only (localStorage), one per step, per mode (reading / helper).
(() => {
  const H = !!window.__HELPER && !window.__HELPER.offline, MODE = H ? 'h' : 'r';
  const page = location.pathname.split('/').pop() || 'index.html';
  const key = (id) => 'nvl-edit:' + page + ':' + MODE + ':' + id;
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } }, del: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } } };
  const saved = {};
  window.__nvlEdited = (id) => (saved[id] == null ? null : saved[id]);
  for (const fig of document.querySelectorAll('figure.code.cmd[data-code-id]')) {
    const id = fig.dataset.codeId, cap = fig.querySelector('figcaption'), pre = fig.querySelector('pre'), code = pre.querySelector('code'), copy = cap.querySelector('button.copy');
    const figOriginal = code.textContent;
    const bar = document.querySelector('[data-run="' + id + '"], [data-bg="' + id + '"]');
    const original = () => { const s = H && bar && bar.querySelector('code.script'); return s ? s.textContent : figOriginal; };
    const mk = (txt, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'editbtn ' + cls; b.textContent = txt; return b; };
    const bEdit = mk('Edit', 'ed'), bRestore = mk('Restore', 'rs'), bSave = mk('Save', 'sv');
    bEdit.title = 'Change this command'; bRestore.title = 'Go back to the original text'; bSave.title = 'Keep your version: Run and Copy then use it';
    const badge = document.createElement('span'); badge.className = 'editedbadge'; badge.hidden = true; badge.textContent = 'edited (saved)';
    cap.insertBefore(badge, copy); cap.insertBefore(bEdit, copy); cap.insertBefore(bSave, copy); cap.insertBefore(bRestore, copy);
    let area = null;
    const refresh = () => { const has = saved[id] != null; badge.hidden = !has; bRestore.disabled = !has; bSave.disabled = !area; bEdit.textContent = area ? 'Close' : 'Edit'; code.textContent = has ? saved[id] : figOriginal; fig.classList.toggle('edited', has); };
    const close = () => { if (area) { area.remove(); area = null; pre.hidden = false; const n = fig.querySelector('.editnote'); if (n) n.remove(); } refresh(); };
    const stored = ls.get(key(id)); if (stored != null) saved[id] = stored;
    bEdit.addEventListener('click', () => {
      if (area) { close(); return; }
      area = document.createElement('textarea'); area.className = 'editarea'; area.spellcheck = false;
      area.value = saved[id] != null ? saved[id] : original(); area.rows = Math.min(24, Math.max(3, area.value.split('\n').length + 1));
      const note = document.createElement('div'); note.className = 'editnote';
      note.textContent = H && bar && bar.querySelector('code.script') ? 'This is exactly what Run will run, including the lines the page adds. Run and Copy use the saved version; text you have not saved is not used.' : 'Run and Copy use the saved version; text you have not saved is not used.';
      pre.hidden = true; fig.insertBefore(note, pre); fig.insertBefore(area, pre); area.focus(); refresh();
    });
    bSave.addEventListener('click', () => {
      if (!area) return;
      const v = area.value.replace(/\r\n/g, '\n');
      if (!v.trim() || v === original() || v === figOriginal) { delete saved[id]; ls.del(key(id)); } else { saved[id] = v; ls.set(key(id), v); }
      close();
    });
    bRestore.addEventListener('click', () => { delete saved[id]; ls.del(key(id)); if (area) area.value = original(); close(); });
    refresh();
  }
})();
