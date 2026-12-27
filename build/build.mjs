#!/usr/bin/env node
// build.mjs: builds the lesson pages of one workshop pack (lessons.json, about.json, event.json, enhance/*.json).
//
//   node build.mjs              build artifact/site/*.html from the workshop repo (artifact/source) and artifact/enhance/*.json, then verify
//   node build.mjs --verify     the same, and print every check
//   node build.mjs --stamp      record, in each enhancement file, the hash of the source section it was written against
//
// What it guarantees (and verifies on every run):
//   1. VERBATIM. The workshop repo's text is never edited: a lesson's sections are an exact partition of the source file (their
//      concatenation is the file), each page carries each section's raw text, and every fenced code block shown (and copied by the
//      Copy button) equals the source's, character for character.
//   2. COVERAGE. Every source section has an enhancement entry (or an explicit "skip": true); an entry for a section that is gone is an error.
//   3. DRIFT. An enhancement written against another version of its section (sourceHash) is flagged, never silently kept.
// Enhancements (predict, explain, watch out, checks, recap) live in separate JSON files, so pulling a newer workshop repo and
// rebuilding loses none of them.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Marked } from 'marked';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ARGS = process.argv.slice(2);
const STAMP = ARGS.includes('--stamp');
const VERBOSE = ARGS.includes('--verify');
// NVL_SITE lets a test build write somewhere else (several people can build at once without touching the real site).
const SITE = process.env.NVL_SITE ? path.resolve(process.env.NVL_SITE) : path.resolve(HERE, '../site');
const errors = [];
const warnings = [];
const checks = [];

// ---------- helpers ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const hash = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12);
const check = (ok, what, detail = '') => { checks.push({ ok, what, detail }); if (!ok) errors.push(detail ? `${what}: ${detail}` : what); };

function readText(file) {
  // Line endings are folded to LF and a byte order mark dropped: the only normalisation, applied to the source before everything else.
  return fs.readFileSync(file, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
}

function slugOf(title) {
  return title.replace(/`/g, '').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s+/g, '-');
}

// ---------- the source file as sections ----------
/** Opens a fence? A backtick fence may not have a backtick later on its line (```code``` on one line is an inline span, not a fence): CommonMark. */
function opensFence(line, re) {
  const m = re.exec(line);
  return m && !(m[m.length - 1][0] === '`' && line.slice(m[0].length).includes('`')) ? m : null;
}

/** The lines of a fenced code block, with the fence markers: [{open, close}] line indexes, so a `# comment` inside a fence is no heading. */
function fenceMap(lines) {
  const inside = new Array(lines.length).fill(false);
  let marker = null;
  for (let i = 0; i < lines.length; i++) {
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(lines[i]);
    if (marker === null) {
      if (opensFence(lines[i], /^ {0,3}(`{3,}|~{3,})/)) { marker = { ch: m[1][0], len: m[1].length }; inside[i] = true; }
    } else {
      inside[i] = true;
      if (m && m[1][0] === marker.ch && m[1].length >= marker.len && lines[i].trim() === m[1]) marker = null;
    }
  }
  return inside;
}

/** Splits at every level 1 and 2 heading outside a fence. The sections partition the text: their concatenation is the text. */
function splitSections(text) {
  const lines = text.split('\n');
  const inside = fenceMap(lines);
  const starts = [];
  for (let i = 0; i < lines.length; i++) {
    const m = !inside[i] && /^(#{1,2})\s+(.+?)\s*#*\s*$/.exec(lines[i]);
    if (m) starts.push({ line: i, level: m[1].length, title: m[2].trim() });
  }
  if (starts.length === 0 || starts[0].line > 0) starts.unshift({ line: 0, level: 0, title: 'Introduction' });
  const offsets = [];
  let at = 0;
  for (const l of lines) { offsets.push(at); at += l.length + 1; }
  const used = new Map();
  return starts.map((s, i) => {
    const endLine = i + 1 < starts.length ? starts[i + 1].line : lines.length;
    const raw = text.slice(offsets[s.line], i + 1 < starts.length ? offsets[starts[i + 1].line] : text.length);
    let id = slugOf(s.title) || 'section';
    const seen = used.get(id) ?? 0;
    used.set(id, seen + 1);
    if (seen > 0) id = `${id}-${seen}`;
    return { id, title: s.title.replace(/`/g, ''), level: s.level, raw, firstLine: s.line + 1, lastLine: Math.max(s.line + 1, endLine), hash: hash(raw) };
  });
}

/** The fenced code blocks of a text, in order: what a reader copies. Indentation of the fence is removed from its lines, as markdown does. */
function fencedBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  let marker = null, cur = null;
  for (let i = 0; i < lines.length; i++) {
    const m = /^( {0,3})(`{3,}|~{3,})/.exec(lines[i]);
    if (marker === null) {
      if (opensFence(lines[i], /^( {0,3})(`{3,}|~{3,})/)) { marker = { ch: m[2][0], len: m[2].length, indent: m[1].length }; cur = []; }
    } else if (m && m[2][0] === marker.ch && m[2].length >= marker.len && lines[i].trim() === m[2]) {
      blocks.push(cur.join('\n'));
      marker = null;
    } else {
      cur.push(lines[i].replace(new RegExp(`^ {0,${marker.indent}}`), ''));
    }
  }
  return blocks;
}

// ---------- rendering ----------
function makeMarked(ctx) {
  const m = new Marked({ gfm: true, breaks: false });
  m.use({
    renderer: {
      code({ text, lang }) {
        ctx.n += 1;
        const id = `${ctx.prefix}${ctx.n}`;
        const stopFirst = ctx.blocks?.[id]?.stopFirst; // a Stop button for an earlier step's program goes above the code it comes before
        return (stopFirst ? stopbarMarkup(stopFirst) : '') + codeHtml(id, text, (lang || '').split(/\s+/)[0]) + runbarHtml(id, text, ctx);
      },
      link({ href, title, tokens }) {
        const url = fixHref(href, ctx);
        const external = /^https?:/i.test(url);
        return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${this.parser.parseInline(tokens)}</a>`;
      },
      image({ href, title, text }) {
        const url = fixHref(href, ctx, true);
        return `<img src="${esc(url)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
      },
    },
  });
  return m;
}

/** A relative link in the workshop repo's text points into that repo: it is made absolute at the pinned commit. */
function fixHref(href, ctx, asImage = false) {
  if (!href || /^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) return href;
  const rel = path.posix.normalize(path.posix.join(path.posix.dirname(ctx.file), decodeURI(href)));
  const encoded = rel.split('/').map(encodeURIComponent).join('/');
  return `https://github.com/${ctx.repo}/blob/${ctx.commit}/${encoded}${asImage ? '?raw=true' : ''}`;
}

const SHELLS = new Set(['powershell', 'pwsh', 'ps1', 'bash', 'sh', 'shell', 'cmd', 'bat', 'console', 'zsh', 'yaml', 'yml', 'json', 'dockerfile', 'env']);

function codeHtml(id, text, lang) {
  const isCommand = SHELLS.has(lang.toLowerCase());
  const fills = isCommand ? [...new Set(text.match(/<[A-Za-z][A-Za-z0-9 _-]*>/g) || [])] : [];
  const label = isCommand ? lang : (lang && lang !== 'text' ? lang : 'output / diagram');
  return `<figure class="code${isCommand ? ' cmd' : ''}" data-code-id="${esc(id)}">
<figcaption><span class="lang">${esc(label)}</span>${fills.length ? `<span class="fill" title="Replace these before you run it">fill in: ${fills.map(esc).join(', ')}</span>` : ''}<button type="button" class="copy" data-copy="${esc(id)}">Copy</button></figcaption>
<pre><code>${esc(text)}</code></pre>
</figure>`;
}

// ---------- running a block on this PC ----------
// A block runs only if the enhancement file says so, and what runs is the workshop's text with the SAME changes shown to the learner:
// `rules` (an exact find/replace, each must match once: when the workshop text changes and a rule no longer matches, the build
// fails instead of running something else), a working folder (`cwd`) and a `prefix`. {{LAB}} is the workspace's lab folder: nothing
// goes on the Desktop. The composed script goes to runs.json, which only the helper reads; the page only ever names a block id.
function composeScript(cfg, text, id, ctx) {
  let s = text;
  for (const rule of cfg.rules || []) {
    const n = s.split(rule.find).length - 1;
    check(n === 1, `${ctx.lesson}: rule for ${id} matches the workshop text exactly once`, `found ${n} times: ${String(rule.find).slice(0, 70)}`);
    if (n === 1) s = s.replace(rule.find, () => rule.replace);
  }
  const head = [];
  if (cfg.cwd && cfg.where !== 'server') head.push(`Set-Location -LiteralPath "${cfg.cwd}"`);
  for (const p of [].concat(cfg.prefix || [])) head.push(p);
  return head.length ? `${head.join('\n')}\n${s}` : s;
}

function runbarHtml(id, text, ctx) {
  const cfg = ctx.blocks?.[id];
  if (!cfg) return '';
  const note = cfg.note ? `<span class="runnote">${esc(cfg.note)}</span>` : '';
  const script = composeScript(cfg, text, id, ctx);
  if (cfg.copyOnly) return runbarMarkup(id, script, cfg, `<span class="runnote"><strong>Run it yourself:</strong> ${esc(cfg.copyOnly)}</span>${note}`, false);
  if (cfg.background) {
    ctx.runs[id] = { lesson: ctx.lesson, background: true, name: cfg.name || id, readyPort: cfg.readyPort || 0, readyUrl: cfg.readyUrl || '', script, requires: cfg.requires || [] };
    return bgbarMarkup(id, script, cfg, note);
  }
  ctx.runs[id] = { lesson: ctx.lesson, session: cfg.session ?? 1, script, requires: cfg.requires || [], timeoutSec: cfg.timeoutSec || 600, long: !!cfg.long, ...(cfg.where === 'server' ? { where: 'server' } : {}) };
  return runbarMarkup(id, script, cfg, note);
}

/** A Stop button for a program an earlier step started (stopFirst: its name), shown above the step's code block. */
function stopbarMarkup(name) {
  return `<div class="runbar bgbar stoponly" data-name="${esc(name)}">
<button type="button" class="btn danger bgstop" hidden disabled>Stop it</button><span class="bgstate runnote"></span></div>`;
}

/** A program the step starts and leaves running (a server): Start and Stop buttons, its state and the tail of its log. */
function bgbarMarkup(id, script, cfg, note) {
  return `<div class="runbar bgbar" data-bg="${esc(id)}" data-name="${esc(cfg.name || id)}" data-port="${cfg.readyPort || ''}">
<button type="button" class="btn bgstart" hidden>Start it on this PC</button><button type="button" class="btn danger bgstop" hidden disabled>Stop it</button><button type="button" class="btn ghost copyws" hidden>Copy for this workspace</button><span class="bgstate runnote"></span>${note}
<details class="preview"><summary>What will run</summary><pre><code class="script">${esc(script)}</code></pre></details>
<div class="out" hidden><div class="out-h"></div><pre></pre></div></div>`;
}

/** The completion list that ticks itself: each item is tied to a step that can run, and to what its output must show. */
function evidenceHtml(rules, lesson, runs, secId) {
  const key = lesson.evidenceUsed ? `${lesson.id}:${secId}` : lesson.id; lesson.evidenceUsed = true;
  runs[`__evidence:${key}`] = rules.map((r) => ({ label: r.label, block: r.block || '', contains: r.contains || [], codeZero: !!r.codeZero }));
  const items = rules.map((r, i) => `<li data-ev="${i}" data-manual="${r.block ? 0 : 1}"><span class="ic">&middot;</span> <span class="evl">${esc(r.label)}</span> <span class="evs"></span> <label class="evm"><input type="checkbox"> I saw it</label></li>`).join('');
  return `<div class="box evidence" data-evidence="${esc(key)}"><div class="box-h">Check what you have done</div>
<p class="about">With the workshop skill running, each item ticks itself when the step it comes from has run on this PC and its output shows it. Tick the box yourself for anything you saw on your own screen.</p><ul class="ev">${items}</ul><button type="button" class="btn evcheck" hidden>Check now</button></div>`;
}

function runbarMarkup(id, script, cfg, note, runnable = true) {
  return `<div class="runbar${runnable ? '' : ' copy-only'}" data-run="${esc(id)}" data-session="${cfg.session ?? 1}">
${runnable ? '<button type="button" class="btn run" hidden>Run on this PC</button>' : ''}<button type="button" class="btn ghost copyws" hidden>Copy for this workspace</button>${note}
<details class="preview"><summary>What will run</summary><pre><code class="script">${esc(script)}</code></pre></details>
<div class="out" hidden><div class="out-h"></div><pre></pre></div></div>`;
}

/** A step the workshop describes in words ("download and extract ...") as a command, made by us: its source URLs must still be in the workshop text. */
function actionHtml(sec, a, i, ctx, enhFile) {
  const id = `${sec.id}.a${i + 1}`;
  for (const url of a.sourceUrls || []) check(sec.raw.includes(url), `${ctx.lesson}: action ${id} uses a link that is in the workshop text`, url);
  const script = composeScript({ cwd: a.cwd, prefix: a.prefix }, a.script, id, ctx);
  if (a.copyOnly) return `<div class="box action"><div class="box-h">Try it yourself</div><p><strong>${esc(a.title)}</strong></p>${a.about ? `<p class="about">${esc(a.about)}</p>` : ''}${runbarMarkup(id, script, a, `<span class="runnote"><strong>Run it yourself:</strong> ${esc(a.copyOnly)}</span>`, false)}</div>`;
  ctx.runs[id] = { lesson: ctx.lesson, session: a.session ?? 1, script, requires: a.requires || [], timeoutSec: a.timeoutSec || 900, long: !!a.long };
  return `<div class="box action"><div class="box-h">Do it for me</div><p><strong>${esc(a.title)}</strong></p>${a.about ? `<p class="about">${esc(a.about)}</p>` : ''}${runbarMarkup(id, script, a, '')}</div>`;
}

function renderMd(md, ctx) {
  return makeMarked(ctx).parse(md);
}

function sectionHtml(sec, index, total, enh, lesson, src, enhFile, runs) {
  const ctx = { n: 0, prefix: `${sec.id}.c`, file: lesson.file, repo: src.repo, commit: src.commit, lesson: lesson.id, blocks: enhFile.blocks || {}, runs };
  const body = renderMd(sec.raw, ctx);
  const ectx = { n: 0, prefix: `${sec.id}.e`, file: lesson.file, repo: src.repo, commit: src.commit };
  const parts = [];
  parts.push(`<header class="sec-h"><span class="kicker">${(() => { const m = /^([A-Z]?\d+)\.\s/.exec(sec.title || ''), gi = lesson.groupInfo && lesson.groupInfo[sec.id]; return m ? `Step ${gi ? gi.ordinal : m[1]}${(gi ? gi.total : lesson.stepTotal) ? ` of ${gi ? gi.total : lesson.stepTotal}` : ''}` : (index === 0 ? 'Introduction' : 'Summary'); })()}</span><label class="done"><input type="checkbox" data-done="${esc(sec.id)}"> I have done this</label></header>`);
  if (enh?.predict) {
    parts.push(`<div class="box predict" data-predict="${esc(sec.id)}"><div class="box-h">Predict first</div><p>${esc(enh.predict.q)}</p>
<textarea rows="2" placeholder="Your guess (kept on this computer)"></textarea>
<button type="button" class="btn reveal">Show what to expect</button><div class="expect" hidden>${renderMd(enh.predict.expect, ectx)}</div></div>`);
  }
  const where = `${esc(path.posix.basename(lesson.file))} lines ${sec.firstLine}-${sec.lastLine}`;
  const link = src.repo && src.public ? `https://github.com/${src.repo}/blob/${src.commit}/${lesson.file.split('/').map(encodeURIComponent).join('/')}#L${sec.firstLine}-L${sec.lastLine}` : '';
  parts.push(`<!--src--><div class="src"><div class="src-h"><span>${esc(index.sourceLabel || 'Lesson text')}</span>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${where}</a>` : ''}</div>
<div class="md">${body}</div><template class="srcraw" data-section="${esc(sec.id)}">${esc(sec.raw)}</template></div><!--/src-->`);
  (enh?.actions || []).forEach((a, i) => parts.push(actionHtml(sec, a, i, ctx, enhFile)));
  for (const w of enh?.watch || []) parts.push(`<div class="box watch"><div class="box-h">Watch out</div>${renderMd(w, ectx)}</div>`);
  if (enh?.explain) parts.push(`<div class="box explain"><div class="box-h">In plain words</div>${renderMd(enh.explain, ectx)}</div>`);
  if (enh?.evidence) parts.push(evidenceHtml(enh.evidence, lesson, runs, sec.id));
  if (enh?.checks?.length) parts.push(checksHtml(enh.checks, sec.id, 'Check yourself'));
  // The same tick again where the section ends, so finishing a step needs no scroll back to its top; both stay in step (client.js paints every input[data-done]).
  parts.push(`<footer class="sec-f"><label class="done"><input type="checkbox" data-done="${esc(sec.id)}"> I have done this</label></footer>`);
  return `<section class="sec" id="${esc(sec.id)}" data-sec="${esc(sec.id)}"${lesson.groupInfo && lesson.groupInfo[sec.id] ? ` data-group="${esc(lesson.groupInfo[sec.id].id)}"` : ''}>\n${parts.join('\n')}\n</section>`;
}

function checksHtml(list, scope, heading) {
  const items = list.map((c, i) => {
    const id = `${scope}.q${i + 1}`;
    return `<div class="q" data-q="${esc(id)}" data-answer="${c.answer}"><p class="qt">${esc(c.q)}</p>
${c.choices.map((ch, k) => `<label class="choice"><input type="radio" name="${esc(id)}" value="${k}"> <span>${esc(ch)}</span></label>`).join('\n')}
<button type="button" class="btn check">Check</button><div class="why" hidden>${esc(c.why)}</div></div>`;
  });
  return `<div class="box checks"><div class="box-h">${esc(heading)}</div>${items.join('\n')}</div>`;
}

// ---------- page ----------
function lessonPage(lesson, sections, enhFile, src, css, js, index, runs) {
  const total = sections.length;
  const groups = enhFile.groups && enhFile.groups.length ? enhFile.groups : null;
  lesson.groupInfo = {};
  for (const g of groups || []) {
    const nums = g.sections.filter((id) => /^[A-Z]?\d+\.\s/.test(sections.find((s) => s.id === id)?.title || ''));
    for (const id of g.sections) lesson.groupInfo[id] = { id: g.id, ordinal: nums.indexOf(id) + 1, total: nums.length };
  }
  const navLi = (s) => `<li><a href="#${esc(s.id)}" data-nav="${esc(s.id)}"><input type="checkbox" tabindex="-1" disabled data-mirror="${esc(s.id)}"> ${esc(s.title)}</a></li>`;
  const side = groups
    ? sections.filter((s) => !lesson.groupInfo[s.id]).map(navLi).join('\n') + groups.map((g) => `<li class="grp" data-grp="${esc(g.id)}"><button type="button" class="grp-h" aria-expanded="false">${esc(g.title)}</button><ol class="grp-l">${g.sections.map((id) => sections.find((s) => s.id === id)).filter(Boolean).map(navLi).join('\n')}${g.recap && enhFile.recap ? '<li><a href="#recap" data-nav="recap">Recap</a></li>' : ''}</ol></li>`).join('\n')
    : sections.map(navLi).join('\n');
  const recapGroup = groups && groups.find((g) => g.recap);
  const tabsHtml = groups ? `<div class="grptabs" role="tablist" aria-label="Parts of this lesson">${groups.map((g) => `<button type="button" role="tab" class="grptab" data-tab="${esc(g.id)}"${g.needs ? ` data-needs="${esc(JSON.stringify(g.needs))}"` : ''}${g.hint ? ` data-hint="${esc(g.hint)}"` : ''}>${esc(g.title)}</button>`).join('')}</div><div class="grpnote" id="grpnote" hidden></div>` : '';
  lesson.stepTotal = sections.filter((s) => /^\d+\.\s/.test(s.title || '')).length;
  const body = sections.map((s, i) => sectionHtml(s, i, total, enhFile.sections?.[s.id], lesson, src, enhFile, runs)).join('\n');
  const recap = enhFile.recap ? `<section class="sec recap" id="recap"${recapGroup ? ` data-group="${esc(recapGroup.id)}"` : ''}><header class="sec-h"><span class="kicker">Wrap-up</span></header>
${checksHtml(enhFile.recap.questions, 'recap', 'Recap: five questions')}
${enhFile.recap.reflect ? `<div class="box predict"><div class="box-h">Reflect</div><p>${esc(enhFile.recap.reflect)}</p><textarea rows="3" data-reflect="recap" placeholder="Kept on this computer"></textarea></div>` : ''}</section>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(lesson.title)} | ${esc(index.title)}</title><link rel="icon" href="data:,"><style>${css}</style></head>
<body class="lesson" data-lesson="${esc(lesson.id)}"${lesson.pod ? ' data-server="1"' : ''}>
<header class="topnav"><span class="brand">${esc(index.title)}</span><nav>${navHtml('lessons.html')}</nav></header>
<div class="bars" id="bars"><div class="podbar" id="podbar" hidden></div><div class="podbar" id="bgbar" hidden></div></div>
<div class="shell">
<nav class="side" aria-label="Sections"><a class="home" href="lessons.html">All lessons</a><div class="side-t">${esc(lesson.short)}</div>
<div class="bar"><div class="bar-i" id="bar"></div></div><div class="bar-t" id="bar-t"></div>
<ol>${side}${groups ? '' : '<li><a href="#recap" data-nav="recap">Recap</a></li>'}</ol><button type="button" class="btn ghost" id="reset">Reset my progress</button><button type="button" class="btn ghost" data-clear="cache" data-label="Reset Cache" hidden>Reset Cache</button></nav>
<main>
<header class="top"><p class="eyebrow">${esc(index.eyebrow || index.title)}</p><h1>${esc(lesson.title)}</h1>
<p class="meta"><span>Runs on: ${esc(lesson.runsOn)}</span><span>About ${lesson.minutes} minutes${lesson.minutesNote && lesson.minutesNote !== 'estimate' ? ` (${esc(lesson.minutesNote)})` : ''}</span><span>Outcome: ${esc(lesson.outcome)}</span></p>
<div class="banner" id="helper-banner">Lesson text. Run buttons appear when the workshop helper is running on your PC.</div></header>
${tabsHtml}
${body}
${recap}

<footer class="foot">${esc(index.footer || '')}${src.public && src.repo ? ` Source: <a href="https://github.com/${esc(src.repo)}/tree/${esc(src.commit)}" target="_blank" rel="noopener noreferrer">${esc(src.repo)}</a> at commit <code>${esc(src.commit.slice(0, 7))}</code>.` : ''}</footer>
</main></div>
<script>${js}</script><script>${CLEAR_JS}</script><script>${POD_BAR_JS}</script><script>${fs.readFileSync(path.join(HERE, 'edit.js'), 'utf8')}</script><script>${fs.readFileSync(path.join(HERE, 'groups.js'), 'utf8')}</script></body></html>`;
}

function startPage(index, css, js) {
  const body = `<p class="eyebrow">${esc(index.eyebrow || index.title)}</p><h1>Check my PC</h1>
<p class="lead">Before the lessons, a quick look at this computer: Windows, your GPU (NVIDIA, Intel or both) and its driver, which Module 0 parts this PC can run, memory, disk space, internet and a few tools. Each problem comes with what to do about it.</p>
<div id="app"></div>`;
  return chrome('Check my PC', index, css, body, 'start.html', js);
}

// ---------- the intro (home) and setup pages: they read about.json, nothing is guessed ----------
const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;


const POD_BAR_JS = [
  '(() => { const H = window.__HELPER; if (!H) return;',
  'function setStick() { const nav = document.querySelector(".topnav"), bars = document.getElementById("bars"); document.documentElement.style.setProperty("--stick", ((nav ? nav.offsetHeight : 0) + (bars ? bars.offsetHeight : 0)) + "px"); }',
  'window.addEventListener("resize", setStick); setStick();',
  'const bg = document.getElementById("bgbar");',
  'async function pollBg() { if (!bg) return; let all = {}; try { all = await (await fetch("/api/bg/status", { headers: hd })).json(); } catch (e) { return; }',
  '  const live = Object.entries(all).filter((e) => e[1].running);',
  '  if (!live.length) { bg.hidden = true; setStick(); return; }',
  '  bg.hidden = false; bg.innerHTML = live.map((e) => "<strong>" + esc(e[0]) + " is running</strong>" + (e[1].url ? " (" + esc(e[1].url.split("/health")[0]) + ")" : "") + ". It keeps using your GPU until you stop it. <button type=\\"button\\" class=\\"btn danger\\" data-stop=\\"" + esc(e[0]) + "\\">Stop it</button>").join(" ");',
  '  bg.querySelectorAll("[data-stop]").forEach((x) => x.addEventListener("click", async () => { x.disabled = true; await fetch("/api/bg/stop", { method: "POST", headers: Object.assign({ "content-type": "application/json" }, hd), body: JSON.stringify({ name: x.dataset.stop }) }); setTimeout(pollBg, 800); }));',
  '  setStick();',
  '}',
  'pollBg(); setInterval(pollBg, 3000);',
  '})();',
].join('\n');

const NAV_LINKS = [['index.html', 'Introduction'], ['setup.html', 'Get set up'], ['start.html', 'Check my PC'], ['lessons.html', 'Lessons']];
const navHtml = (active) => NAV_LINKS.map(([h, t]) => `<a href="${h}"${h === active ? ' class="on"' : ''}>${t}</a>`).join('');
function chrome(title, index, css, body, active, extraScript = '') {
  const nav = [['index.html', 'Introduction'], ['setup.html', 'Get set up'], ['start.html', 'Check my PC'], ['lessons.html', 'Lessons']]
    .map(([h, t]) => `<a href="${h}"${h === active ? ' class="on"' : ''}>${t}</a>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | ${esc(index.title)}</title><link rel="icon" href="data:,"><style>${css}</style></head>
<body class="menu"><header class="topnav"><span class="brand">${esc(index.title)}</span><nav>${nav}</nav></header>
<div class="modebar" id="modebar">Workshop pages. The PC check and the Run buttons need the workshop helper running on your PC.</div>
<div class="bars" id="bars"><div class="podbar" id="podbar" hidden></div><div class="podbar" id="bgbar" hidden></div></div>
<main class="wrap">${body}</main>
<script>(() => { const bar = document.getElementById('modebar'), H = window.__HELPER; if (H) { bar.className = 'modebar local'; bar.innerHTML = '<strong>Workshop skill running on this PC.</strong> The PC check, saving your logins and running the lesson steps are switched on.'; } else { bar.className = 'modebar online'; bar.innerHTML = '<strong>Reading online.</strong> You can read everything, answer questions and copy commands. To run the steps on your own PC, follow <a href="setup.html">Get set up</a>.'; } for (const b of document.querySelectorAll('button.copy')) b.addEventListener('click', async () => { const t = b.closest('figure').querySelector('code').textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Select and copy'; } setTimeout(() => { b.textContent = 'Copy'; }, 1500); }); })();</script><script>${POD_BAR_JS}</script><script>${fs.readFileSync(path.join(HERE, 'edit.js'), 'utf8')}</script>${extraScript ? `<script>${extraScript}</script>` : ''}</body></html>`;
}

function personLine(p) {
  const who = p.profileUrl ? `<a href="${esc(p.profileUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>` : esc(p.name);
  const more = [p.role, p.organisation].filter(Boolean).map(esc).join(', ');
  return more ? `${who} (${more})` : who;
}

// Record Verification (tools/record.mjs), shown only where the helper runs. A run takes minutes and uses the GPU: the first click only
// adds "?", a second click within 3 s starts it.
const CLEAR_JS = [
  '(() => { const H = window.__HELPER; if (!H) return; const hd = { "x-helper-token": H.token };',
  'for (const b of document.querySelectorAll("button[data-clear]")) { const name = b.dataset.label, url = "/api/" + b.dataset.clear, note = document.createElement("p"); note.className = "rec-line"; b.after(note); b.hidden = false; let size = 0, until = 0;',
  '  const label = () => { b.textContent = name + (size ? " (" + (size >= 1e9 ? (size / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(size / 1e6)) + " MB") + ")" : "") + (Date.now() < until ? "?" : ""); b.disabled = !size; };',
  '  const poll = async () => { try { size = (await (await fetch(url, { headers: hd })).json()).size; label(); } catch (e) {} };',
  '  b.addEventListener("click", async () => { if (Date.now() >= until) { until = Date.now() + 3000; label(); setTimeout(label, 3050); return; }',
  '    until = 0; b.disabled = true; const r = await fetch(url, { method: "POST", headers: hd }), j = await r.json(); note.textContent = r.ok ? name + ": done." : j.error; poll(); });',
  '  poll(); setInterval(poll, 5000); }',
  '})();',
].join('\n');

const RECORD_JS = [
  '(() => { const H = window.__HELPER, box = document.getElementById("la-rec"); if (!H || !box) return; box.hidden = false;',
  'const b = box.querySelector("#la-record"), line = box.querySelector(".rec-line"), hd = { "x-helper-token": H.token }; let until = 0;',
  'const label = () => { b.textContent = "Record Verification" + (Date.now() < until ? "?" : ""); };',
  'async function poll() { try { const s = await (await fetch("/api/record", { headers: hd })).json(); b.disabled = !!s.running; if (s.line) line.textContent = "Verification: " + s.line; } catch (e) {} }',
  'b.addEventListener("click", async () => { if (Date.now() >= until) { until = Date.now() + 3000; label(); setTimeout(label, 3050); return; }',
  '  until = 0; label(); b.disabled = true; const r = await fetch("/api/record", { method: "POST", headers: hd }); if (!r.ok) line.textContent = (await r.json()).error; poll(); });',
  'poll(); setInterval(poll, 3000); })();',
].join('\n');

function introPage(about, index, css) {
  const w = about.workshop, o = about.owner, ev = about.event;
  const modeLabel = { online: 'Online, self-paced', 'in-person': 'In person', hybrid: 'In person, with an online option' }[ev.mode] || ev.mode;
  const when = [ev.date, ev.time].filter(Boolean).join(', ');
  const prep = ev.preparation?.length ? ev.preparation : about.preparation;
  const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
  const facts = [
    `<strong>Format:</strong> ${esc(modeLabel)}`,
    when && `<strong>When:</strong> ${esc(when)}`,
    ev.venue && `<strong>Where:</strong> ${esc(ev.venue)}`,
    ev.conductors?.length && `<strong>${ev.mode === 'online' ? 'Guided by' : 'Conducted by'}:</strong> ${ev.conductors.map(personLine).join('; ')}`,
    ev.contact && `<strong>Contact:</strong> ${esc(ev.contact)}`,
    ev.registrationUrl && `<strong>Register:</strong> ${link(ev.registrationUrl, ev.registrationUrl)}`,
    o.name && `<strong>${esc(o.role || 'Author')}:</strong> ${personLine(o)}${o.github ? `, GitHub ${link(o.profileUrl, '@' + o.github)}` : ''}`,
    w.repoUrl && `<strong>${esc(w.repoLabel || 'Material')}:</strong> ${link(w.repoUrl, w.sourceRepo)}${w.repoNote ? ` (${esc(w.repoNote)})` : ''}`,
  ].filter(Boolean);
  const history = ev.previous?.length ? `<h2>Earlier sessions</h2>${list(ev.previous.map((p) => [p.date, p.time, p.venue, p.format].filter(Boolean).map(esc).join(', ')))}` : '';
  const hero = ev.mode === 'online' ? about.edition.text : [ev.kind, when && `${when}.`, ev.venue && `${ev.venue}.`].filter(Boolean).join(' ');
  const body = `
<p class="eyebrow">${esc(ev.mode === 'online' ? about.edition.title : modeLabel)}</p>
<h1>${esc(ev.title || w.title)}</h1>
<p class="lead">${esc(w.title)}: ${esc(w.subtitle)}</p>
<div class="hero good"><p>${esc(hero)}</p></div>
${ev.notes?.length ? list(ev.notes.map(esc)) : ''}

<h2>What you will do</h2>
<p>${esc(about.overview.text)}${ev.mode === 'online' ? '' : ` ${esc(about.edition.text)}`}</p>
${list((about.overview.modules || []).map((m) => `<strong>${esc(m.name)}</strong>: ${esc(m.text)}`))}

<h2>About this session and the workshop</h2>${list(facts)}
${about.branding?.text ? `<p class="meta"><span>${esc(about.branding.text)}</span></p>` : ''}
${history}

<h2>Before you start</h2>
${list(prep.map((p) => `<strong>${esc(p.title)}.</strong> ${esc(p.text)}`))}

<h2>Two ways to take it</h2>
<p>Everything runs on your own PC and its GPU: NVIDIA (CUDA) or Intel (Vulkan), with a Compare part when you have both. No server and no cloud account are needed.</p>
<div class="two">
<div class="card static"><h3>Read online</h3><p>Open the pages in any browser. Read each lesson (written for this project), predict, answer the check questions and copy commands. Nothing runs on your computer and nothing is saved except your answers, in your own browser.</p></div>
<div class="card static"><h3>With the workshop skill</h3><p>Install the launcher and the skill (see <a href="setup.html">Get set up</a>). The same pages then open from your own PC: it <strong>checks your computer</strong>, lets you <strong>save your workshop logins</strong> on your PC, and adds a <strong>Run</strong> button to each step. Everything is created inside one workspace folder, never on your Desktop.</p></div>
</div>

<div class="row"><a class="btn" href="setup.html">Get set up</a><a class="btn alt" href="lessons.html">Browse the lessons</a></div>
<div id="la-rec" hidden><h2>Verify it on this PC</h2>
<p>Plays every lesson step on your GPU, checks it and records it (about 15 minutes; no assistant tokens). Leave the browser window in view while it runs.</p>
<div class="row"><button type="button" class="btn ghost" data-clear="recordings" data-label="Clear Recordings" hidden>Clear Recordings</button></div>
<div class="row"><button type="button" class="btn" id="la-record">Record Verification</button><a class="btn alt" href="results/README.md" target="_blank">Verification results</a></div>
<p class="rec-line"></p></div>
<p class="foot">${esc(about.legal || '')}</p>`;
  return chrome('Introduction', index, css, body, 'index.html', RECORD_JS + '\n' + CLEAR_JS);
}

function setupPage(about, index, css) {
  const L = about.launcher;
  const body = `
<p class="eyebrow">${esc(about.workshop.title)}</p><h1>Get set up</h1>
<p class="lead">Follow this once to run the lessons on your own PC. You do not need it just to read them.</p>

<h2>1. Check your preparation</h2>
${list(about.preparation.map((p) => `<strong>${esc(p.title)}.</strong> ${esc(p.text)}`))}
<p>The workshop skill checks most of this for you in step 4 and tells you what to fix.</p>

<h2>2. Get the launcher</h2>
<p>The <a href="https://launcher.arshucs.com" target="_blank" rel="noopener noreferrer">Arshu Launcher</a> opens a browser beside your AI assistant, downloads the skill files it needs and shows the AI cost bar. Its source file runs with .NET: <strong>install the .NET SDK, version 10 or later, first</strong> (<code>winget install --id Microsoft.DotNet.SDK.10 -e</code>; check with <code>dotnet --version</code>). Put it in a new folder that will be your workshop workspace, for example <code>LocalAI</code> in your home folder.</p>
<figure class="code cmd"><figcaption><span class="lang">powershell</span><button type="button" class="copy">Copy</button></figcaption><pre><code>mkdir $HOME\\LocalAI -Force; cd $HOME\\LocalAI
iwr ${esc(L.source)} -OutFile runArshuLauncher.cs
dotnet run runArshuLauncher.cs -- --doctor</code></pre></figure>
<p>Every line of <code>--doctor</code> should say <code>[ok]</code>; it names anything missing (Claude Code, Node.js 20 or newer, a browser) with the fix. The first run takes longer while .NET compiles the file.</p>

<h2>3. Start the workshop skill</h2>
<p>In the workshop folder, double-click <code>runLocalAIWorkshop.bat</code>, or run:</p>
<figure class="code cmd"><figcaption><span class="lang">powershell</span><button type="button" class="copy">Copy</button></figcaption><pre><code>dotnet run runArshuLauncher.cs -- --newterminal --harness claude --skill ${esc(about.skillName)}</code></pre></figure>
<p>The first run downloads what it needs and opens a browser window with these pages, served from your own PC. The skill itself comes from <a href="${esc(about.skillRepo)}" target="_blank" rel="noopener noreferrer">the project's GitHub repository</a>.</p>

<h2>4. What changes when the skill is running</h2>
${list([
    '<strong>Check my PC</strong> looks at your Windows, your GPU (NVIDIA, Intel or both) and its driver, memory, disk, internet and tools, says which Module 0 parts your PC can run, and says what to do about any problem. It changes nothing.',
    '<strong>Run buttons</strong> appear on the steps that can run, after the PC check passed. They run inside your workspace folder, in one PowerShell window that keeps its variables from step to step, as the lessons assume.',
      ])}
<div class="row"><a class="btn" href="start.html">Check my PC</a><a class="btn alt" href="lessons.html">Browse the lessons</a></div>`;
  return chrome('Get set up', index, css, body, 'setup.html');
}

function lessonsPage(index, lessons, css) {
  const podNote = {
    tiny: 'On a rented pod: the smallest GPU, at most $0.25 per hour. Free with Ubuntu (WSL) on a PC with an NVIDIA GPU.',
    small: 'On a rented pod: one 16 GB GPU, at most $0.40 per hour. Free with Ubuntu (WSL) on a PC with an NVIDIA GPU.',
    verify: 'Needs a rented pod with two GPUs, at most $1.20 per hour at the listed price. Ubuntu on your PC cannot do this one.',
  };
  const cards = lessons.map((l) => `<a class="card" href="${esc(l.id)}.html"><h2>${esc(l.title)}</h2><p>${esc(l.outcome)}</p>
<p class="meta"><span>Runs on: ${esc(l.runsOn)}</span><span>About ${l.minutes} minutes${l.minutesNote && l.minutesNote !== 'estimate' ? ` (${esc(l.minutesNote)})` : ''}</span></p>${l.pod ? `<p class="meta"><span>${esc(podNote[l.pod])}</span></p>` : ''}<p class="prog" data-prog="${esc(l.id)}">Not started</p></a>`).join('\n');
  const body = `<p class="eyebrow">${esc(index.eyebrow || index.title)}</p><h1>Lessons</h1>
<p class="lead">Each lesson is written for this project, with a prediction before, plain-words explanations after, and questions to check yourself. Module 0 needs only your own PC and one NVIDIA or Intel GPU. Do <a href="start.html">Check my PC</a> first.</p>
<div class="cards">${cards}</div>`;
  const script = `(async () => { const H = window.__HELPER; if (!H) return;
const hd = { 'x-helper-token': H.token };
try {
  const s = await (await fetch('/api/state', { headers: hd })).json(); const d = s.doctor;
  for (const a of document.querySelectorAll('a.card')) {
    const id = a.getAttribute('href').replace('.html', ''); const b = document.createElement('span');
    if (!d) { b.className = 'badge'; b.textContent = 'check your PC first'; }
    else if (d.lessons[id] && !d.lessons[id].ok) { b.className = 'badge bad'; b.textContent = 'blocked: see the PC check'; }
    else if (id === 'module-0') { b.className = 'badge ok'; b.textContent = 'ready'; }
    a.querySelector('h2').appendChild(b);
  }
} catch (e) { /* the list still works */ }
})();
for (const el of document.querySelectorAll('[data-prog]')) { try { const s = JSON.parse(localStorage.getItem('nvl:' + el.dataset.prog) || '{}'); const n = Object.values(s.done || {}).filter(Boolean).length; if (n) { el.textContent = 'In progress: ' + n + ' section(s) done'; el.classList.add('on'); } } catch (e) { /* not started */ } }`;
  return chrome('Lessons', index, css, body, 'lessons.html', script);
}

// ---------- verification of what was written ----------
/** The text of every code block in a lexed section, depth first in document order (lists and quotes hold blocks of their own). */
function codeTokens(tokens) {
  const out = [];
  for (const t of tokens) {
    if (t.type === 'code') out.push(t.text);
    else if (t.type === 'list') for (const item of t.items) out.push(...codeTokens(item.tokens || []));
    else if (t.tokens) out.push(...codeTokens(t.tokens));
  }
  return out;
}
const marked = new Marked({ gfm: true, breaks: false });

function verifyLesson(lesson, srcText, sections, enhFile, siteFile) {
  const tag = lesson.id;
  check(sections.map((s) => s.raw).join('') === srcText, `${tag}: the sections partition the source file exactly`, 'their concatenation differs from the file');
  const html = fs.readFileSync(siteFile, 'utf8');
  const raws = [...html.matchAll(/<template class="srcraw" data-section="([^"]+)">([\s\S]*?)<\/template>/g)].map((m) => [m[1], unesc(m[2])]);
  check(raws.length === sections.length, `${tag}: the page carries every section's source text`, `${raws.length} of ${sections.length}`);
  check(raws.map((r) => r[1]).join('') === srcText, `${tag}: the page's source text, joined, is the source file`, 'the text on the page differs from the file');
  const shown = [...html.matchAll(/<figure class="code[^"]*" data-code-id="([^"]+)">[\s\S]*?<pre><code>([\s\S]*?)<\/code><\/pre>/g)]
    .filter((m) => /\.c\d+$/.test(m[1])).map((m) => unesc(m[2]));
  // The code blocks the markdown parser finds in each section, in order (fenced, indented, and fenced inside a list item or a quote):
  // exactly what the page shows and the Copy button copies.
  const want = sections.flatMap((s) => codeTokens(marked.lexer(s.raw)));
  check(shown.length === want.length && shown.every((t, i) => t === want[i]), `${tag}: every code block shown and copied equals the source's (${want.length} blocks)`,
    `page ${shown.length} vs source ${want.length}${shown.length === want.length ? ', first difference at block ' + (shown.findIndex((t, i) => t !== want[i]) + 1) : ''}`);
  // An independent look: the top-level fences found without the parser. The parser may find more (indented or nested ones), never fewer.
  const topLevel = fencedBlocks(srcText);
  check(want.length >= topLevel.length && topLevel.every((t) => want.includes(t)), `${tag}: every top-level fenced block in the file is among them (${topLevel.length} of ${want.length})`, 'a fenced block of the file is not on the page');
  for (const g of enhFile.groups || []) check(g.sections.every((id) => sections.some((s) => s.id === id)), `${tag}: every section of the group ${g.id} exists`, g.sections.filter((id) => !sections.some((s) => s.id === id)).join(', '));
  // Vendor tabs (groups marked "vendor") are the same lesson for different GPUs: same number of steps, same closing title.
  const vendors = (enhFile.groups || []).filter((g) => g.vendor);
  if (vendors.length > 1) {
    const shape = (g) => { const ss = g.sections.map((id) => sections.find((s) => s.id === id)).filter(Boolean); return { steps: ss.filter((s) => /^[A-Z]?\d+\.\s/.test(s.title || '')).length, closing: ss.length ? ss[ss.length - 1].title : '' }; };
    const first = shape(vendors[0]);
    for (const g of vendors.slice(1)) {
      const sh = shape(g);
      check(sh.steps === first.steps, `${tag}: the vendor tabs ${vendors[0].id} and ${g.id} have the same number of steps`, `${first.steps} against ${sh.steps}`);
      check(sh.closing === first.closing, `${tag}: the vendor tabs ${vendors[0].id} and ${g.id} close with the same section title`, `"${first.closing}" against "${sh.closing}"`);
    }
  }
  const unknownBlocks = Object.keys(enhFile.blocks || {}).filter((id) => !html.includes(`data-code-id="${id}"`));
  check(unknownBlocks.length === 0, `${tag}: every block named in the enhancements is a block of the workshop text`, `not found: ${unknownBlocks.join(', ')}`);
  for (const s of Object.values(enhFile.sections || {})) for (const r of s.evidence || []) if (r.block) check(html.includes(`data-run="${r.block}"`), `${tag}: the evidence item "${r.label}" is tied to a step that can run`, r.block);
  const entries = enhFile.sections || {};
  const missing = sections.filter((s) => !entries[s.id]);
  check(missing.length === 0, `${tag}: every section has an enhancement or an explicit skip`, `missing: ${missing.map((s) => s.id).join(', ')}`);
  const stale = Object.keys(entries).filter((id) => !sections.some((s) => s.id === id));
  check(stale.length === 0, `${tag}: no enhancement is for a section that is gone`, `stale: ${stale.join(', ')}`);
  for (const s of sections) {
    const e = entries[s.id];
    if (!e) continue;
    if (!e.sourceHash) warnings.push(`${tag}/${s.id}: no sourceHash (run --stamp once the enhancement is reviewed)`);
    else if (e.sourceHash !== s.hash) warnings.push(`${tag}/${s.id}: the workshop text changed since this enhancement was written (${e.sourceHash} -> ${s.hash}): review it, then --stamp`);
    for (const c of e.checks || []) {
      check(Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.choices.length, `${tag}/${s.id}: question answer is one of its choices`, c.q);
    }
  }
}

// ---------- no secrets, no addresses in what we publish ----------
// Our own files and the generated pages (outside the owner's text, which carries its own documented example addresses) must hold no IP
// address and no password-like value: logins are typed into the local helper and kept in artifact/.local, never in a file we ship.
function scanSecrets() {
  const ip = /\b(?!127\.0\.0\.1\b|0\.0\.0\.0\b)(?:\d{1,3}\.){3}\d{1,3}\b/;
  const pw = /\b(?:p\/w|passwd|password|pwd)\b\s*[:=]\s*["'`]?(?![<{$"'`\s]|student(?:NN|\d\d)\b)[^\s"'`,;)]{3,}/i;
  const files = [];
  const walk = (dir, filter) => { for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) { const f = path.join(dir, e.name); if (e.isDirectory()) { if (!['node_modules', '.local', 'source'].includes(e.name)) walk(f, filter); } else if (filter(f)) files.push(f); } };
  walk(path.resolve(HERE, '../enhance'), (f) => f.endsWith('.json'));
  walk(path.resolve(HERE, '../site'), (f) => /\.(html|json)$/.test(f));
  for (const f of ['about.json', 'event.json', 'lessons.json']) files.push(path.join(HERE, f));
  const bad = [];
  for (const f of files) {
    let text = fs.readFileSync(f, 'utf8');
    text = text.replace(/<!--src-->[\s\S]*?<!--\/src-->/g, '');
    if (path.basename(f) === 'runs.json') continue; // commands the helper runs, made from the owner's text: scanned as source
    const m = ip.exec(text) || pw.exec(text);
    if (m) bad.push(`${path.relative(path.resolve(HERE, '..'), f)}: ${m[0].slice(0, 12)}...`);
  }
  check(bad.length === 0, 'no IP address and no password-like value in our files or the generated pages', bad.join('; '));
}

// ---------- main ----------
function main() {
  const index = JSON.parse(readText(path.join(HERE, 'lessons.json')));
  const srcDir = path.resolve(HERE, index.source.dir);
  const local = index.source.kind === 'local';
  let commit = 'working-tree';
  if (!local) {
    try { commit = execFileSync('git', ['-C', srcDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { commit = ''; }
    check(/^[0-9a-f]{40}$/.test(commit), 'the source is a git clone with a known commit', srcDir);
    const dirty = (() => { try { return execFileSync('git', ['-C', srcDir, 'status', '--porcelain'], { encoding: 'utf8' }).trim(); } catch { return 'unknown'; } })();
    check(dirty === '', 'the source clone has no local changes (it must be the published text)', dirty.split('\n')[0]);
  }
  const src = { repo: index.source.repo || '', commit, public: !local };
  const css = readText(path.join(HERE, 'style.css'));
  const allRuns = {};
  const js = readText(path.join(HERE, 'client.js'));
  fs.mkdirSync(SITE, { recursive: true });
  for (const lesson of index.lessons) {
    const srcText = readText(path.join(srcDir, lesson.file));
    const sections = splitSections(srcText);
    if (ARGS.includes('--sections')) {
      console.log(`# ${lesson.id}: ${sections.length} sections (id | source lines | code blocks)`);
      for (const s of sections) console.log(`${s.id} | ${s.firstLine}-${s.lastLine} | ${codeTokens(marked.lexer(s.raw)).length}`);
      continue;
    }
    // `enhance` is one file or a list of files (so several authors can work on one lesson): sections and blocks are merged by id, a later file
    // adds to an earlier one, and the same section or block in two files is an error.
    const enhPaths = [].concat(lesson.enhance).map((f) => path.resolve(HERE, f));
    const parts = enhPaths.map((f) => (fs.existsSync(f) ? JSON.parse(readText(f)) : { sections: {} }));
    const enhFile = { sections: {}, blocks: {} };
    parts.forEach((part, k) => {
      for (const [id, v] of Object.entries(part.sections || {})) { check(!(id in enhFile.sections), `${lesson.id}: section ${id} is in one enhancement file only`, path.basename(enhPaths[k])); enhFile.sections[id] = v; }
      for (const [id, v] of Object.entries(part.blocks || {})) { check(!(id in enhFile.blocks), `${lesson.id}: block ${id} is in one enhancement file only`, path.basename(enhPaths[k])); enhFile.blocks[id] = v; }
      if (part.recap) enhFile.recap = part.recap;
      if (part.groups) enhFile.groups = part.groups;
    });
    if (STAMP) {
      parts.forEach((part, k) => {
        for (const s of sections) if (part.sections?.[s.id]) part.sections[s.id].sourceHash = s.hash;
        fs.writeFileSync(enhPaths[k], JSON.stringify(part, null, 2) + '\n');
      });
      console.log(`stamped ${lesson.id}: ${sections.length} sections in ${enhPaths.length} file(s)`);
      continue;
    }
    const siteFile = path.join(SITE, `${lesson.id}.html`);
    const runs = {};
    fs.writeFileSync(siteFile, lessonPage(lesson, sections, enhFile, src, css, js, index, runs));
    Object.assign(allRuns, runs);
    verifyLesson(lesson, srcText, sections, enhFile, siteFile);
    console.log(`built ${path.relative(process.cwd(), siteFile)} (${sections.length} sections, ${fencedBlocks(srcText).length} code blocks)`);
  }
  if (STAMP) return 0;
  const about = JSON.parse(readText(path.join(HERE, 'about.json')));
  about.event = JSON.parse(readText(path.join(HERE, 'event.json')));
  check(['online', 'in-person', 'hybrid'].includes(about.event.mode), 'event.json: mode is online, in-person or hybrid', String(about.event.mode));
  fs.writeFileSync(path.join(SITE, 'lessons.html'), lessonsPage(index, index.lessons, css));
  fs.writeFileSync(path.join(SITE, 'index.html'), introPage(about, index, css));
  fs.writeFileSync(path.join(SITE, 'setup.html'), setupPage(about, index, css));
  if (!about.event.conductors?.length) console.log('  [info] event.json: no conductors given, none shown');
  if (!about.event.contact) console.log('  [info] event.json: no contact given, none shown');
  if (about.event.mode !== 'online' && !(about.event.date && about.event.venue)) console.log('  [info] event.json: an in-person session without a date and venue');
  fs.writeFileSync(path.join(SITE, 'start.html'), startPage(index, css, readText(path.join(HERE, 'start.js'))));
  fs.writeFileSync(path.join(SITE, 'runs.json'), JSON.stringify(allRuns, null, 2));
  scanSecrets();
  check(Object.keys(allRuns).length > 0, 'runs.json lists the blocks that can run', 'none');
  if (VERBOSE) for (const c of checks) console.log(`  [${c.ok ? 'PASS' : 'FAIL'}] ${c.what}${c.ok || !c.detail ? '' : ' -- ' + c.detail}`);
  for (const w of warnings) console.log(`  [warn] ${w}`);
  const failed = checks.filter((c) => !c.ok).length;
  console.log(failed === 0 ? `PASS: ${checks.length} checks, ${warnings.length} warning(s)` : `FAIL: ${failed} of ${checks.length} checks`);
  if (failed) for (const e of errors) console.log(`  - ${e}`);
  return failed === 0 ? 0 : 1;
}

process.exitCode = main();
