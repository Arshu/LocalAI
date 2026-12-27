// local-ai-learning: serves the result pages record.mjs writes (markdown shown as HTML, GIF and MP4 as they are).
import fs from 'node:fs';
import path from 'node:path';

const escape = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// links are relative ones of the result folder or an anchor: anything with a scheme stays plain text
const inline = (t) => escape(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, (all, text, to) => (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(to) ? all : `<a href="${to}">${text}</a>`));
const cells = (line) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

// only what the result pages use: headings, tables, lists, paragraphs
export function toHtml(markdown) {
  const out = [];
  let open = '';
  const close = (next = '') => { if (open !== next) { if (open) out.push(`</${open}>`); if (next) out.push(`<${next}>`); open = next; } };
  for (const line of markdown.split(/\r?\n/)) {
    const head = /^(#{1,3}) (.*)$/.exec(line), item = /^(?:- |\d+\. )(.*)$/.exec(line);
    if (head) { close(); const id = head[2].toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-'); out.push(`<h${head[1].length} id="${id}">${inline(head[2])}</h${head[1].length}>`); }
    else if (line.startsWith('|')) {
      if (/^\|[\s|:-]+$/.test(line)) continue;
      const first = open !== 'table';
      close('table'); const tag = first ? 'th' : 'td';
      out.push(`<tr>${cells(line).map((c) => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`);
    } else if (item) { close(/^\d/.test(line) ? 'ol' : 'ul'); out.push(`<li>${inline(item[1])}</li>`); }
    else { close(); if (line.trim()) out.push(`<p>${inline(line)}</p>`); }
  }
  close();
  return out.join('\n');
}

const STYLE = 'body{font:14px/1.5 system-ui,sans-serif;max-width:1100px;margin:24px auto;padding:0 16px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left;vertical-align:top}';
const TYPES = { '.gif': 'image/gif', '.mp4': 'video/mp4' };
const html = (status, body) => ({ status, contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><title>Local AI Learning results</title><style>${STYLE}</style>${body}` });

export function resultFile(root, name) {
  const file = path.resolve(root, name);
  if (!file.startsWith(root + path.sep) || !/\.(md|gif|mp4)$/.test(file) || !fs.existsSync(file)) {
    return html(404, '<p>Nothing here yet: press Record Verification on the Introduction page first.</p>');
  }
  const type = TYPES[path.extname(file)];
  if (type) return { status: 200, contentType: type, body: fs.readFileSync(file) };
  return html(200, toHtml(fs.readFileSync(file, 'utf8')));
}
