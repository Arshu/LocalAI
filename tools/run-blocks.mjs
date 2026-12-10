#!/usr/bin/env node
// run-blocks.mjs: run lesson steps through a RUNNING helper, as the page's Run button does, and print what each printed.
//   node tools/run-blocks.mjs <port> <token> [--tail N] <blockId> [<blockId> ...]
// A development and test aid: it sends block ids only; the helper still looks the commands up itself.
import http from 'node:http';
const [port, token, ...rest] = process.argv.slice(2);
let tail = 6;
const ids = [];
for (let i = 0; i < rest.length; i += 1) { if (rest[i] === '--tail') { tail = Number(rest[++i]); continue; } ids.push(rest[i]); }
const headers = { 'x-helper-token': token, origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json' };
const base = `http://127.0.0.1:${port}`;
await fetch(`${base}/api/doctor`, { method: 'POST', headers }).then((r) => r.json()).catch(() => ({}));
let failed = 0;
for (const block of ids) {
  const res = await new Promise((resolve, reject) => {
    const rq = http.request(`${base}/api/run`, { method: 'POST', headers }, (rs) => { let t = ''; rs.on('data', (d) => { t += d; }); rs.on('end', () => resolve({ status: rs.statusCode, type: String(rs.headers['content-type'] || ''), text: t })); });
    rq.on('error', reject); rq.setTimeout(0); rq.end(JSON.stringify({ block }));
  });
  if (res.status !== 200 || !res.type.includes('ndjson')) { console.log(`== ${block} -> not started: ${res.text.slice(0, 200)}`); failed += 1; continue; }
  const lines = []; let end = null;
  for (const l of res.text.split('\n').filter(Boolean)) { const o = JSON.parse(l); if (o.t === 'out') lines.push(o.s); if (o.t === 'end') end = o; }
  const ok = end && end.code === 0; if (!ok) failed += 1;
  console.log(`== ${block} -> ${ok ? 'OK' : `PROBLEM (code ${end?.code})`} (${((end?.ms || 0) / 1000).toFixed(1)} s)`);
  for (const l of lines.slice(-tail)) console.log('   ' + l.slice(0, 170));
}
process.exit(failed ? 1 : 0);
