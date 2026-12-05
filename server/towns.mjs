// The only server-side part of Critterville: somewhere to keep shared towns so
// a share link can be short. No database, no packages: each town is a file.
//
//   POST /api/towns        body: the packed town (text, as share.js makes it)
//                          -> { "id": "k3x9pq" }
//   GET  /api/towns/<id>   -> the packed town, or 404
//
// A town is forgotten 90 days after anyone last opened its link. Apache sits in
// front of this (see server/apache.conf) and passes /api/ through.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile, readdir, stat, unlink, utimes } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { join } from 'node:path';

const PORT = +process.env.PORT || 8418;
const DIR = process.env.TOWNS_DIR || '/var/lib/critterville/towns';
const MAX_BYTES = 200 * 1024;            // a packed town is 10-20 KB; this is plenty
const MAX_TOWNS = 50000;                 // and then no more until some expire
const KEEP_DAYS = 90;
const PER_HOUR = 30;                     // shares per address per hour
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';   // no l/1/i/o/0: these get read out and typed
const ID = /^[a-z0-9]{6,12}$/, PACKED = /^[\w-]+$/;

await mkdir(DIR, { recursive: true });
let count = (await readdir(DIR)).length;
const recent = new Map();                // address -> times of its recent shares

const newId = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
function tooMany(addr) {
  const now = Date.now(), times = (recent.get(addr) || []).filter(t => now - t < 3600e3);
  if (times.length >= PER_HOUR) { recent.set(addr, times); return true; }
  times.push(now); recent.set(addr, times);
  return false;
}
function body(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > MAX_BYTES) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handle(req, res) {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '');
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (req.method === 'POST' && path === '/api/towns') {
    const addr = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
    if (tooMany(addr)) return send(res, 429, { error: 'That is a lot of sharing. Try again in a while.' });
    if (count >= MAX_TOWNS) return send(res, 507, { error: 'No room for more towns just now.' });
    let text;
    try { text = (await body(req)).trim(); } catch (e) { return send(res, 413, { error: 'That town is too big to share.' }); }
    if (text.length < 20 || !PACKED.test(text)) return send(res, 400, { error: 'That does not look like a town.' });
    for (let tries = 0; tries < 8; tries++) {
      const id = newId();
      try { await writeFile(join(DIR, id), text, { flag: 'wx' }); count++; return send(res, 201, { id }); }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    return send(res, 500, { error: 'Could not find a free name.' });
  }
  const m = /^\/api\/towns\/([^/]+)$/.exec(path);
  if (req.method === 'GET' && m) {
    if (!ID.test(m[1])) return send(res, 404, { error: 'No such town.' });
    const file = join(DIR, m[1]);
    try {
      const text = await readFile(file, 'utf8');
      const now = new Date(); utimes(file, now, now).catch(() => {});   // opened today: keep it another 90 days
      return send(res, 200, text, 'text/plain');
    } catch (e) { return send(res, 404, { error: 'No such town (it may have been forgotten).' }); }
  }
  if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true, towns: count });
  send(res, 404, { error: 'Nothing here.' });
}

/** Forget towns nobody has opened for a long time. */
async function sweep() {
  const old = Date.now() - KEEP_DAYS * 864e5;
  const names = await readdir(DIR);
  for (const name of names) { try { if ((await stat(join(DIR, name))).mtimeMs < old) await unlink(join(DIR, name)); } catch (e) { /* gone already */ } }
  count = (await readdir(DIR)).length;
  for (const [addr, times] of recent) if (!times.some(t => Date.now() - t < 3600e3)) recent.delete(addr);
}
setInterval(() => sweep().catch(e => console.error(e)), 6 * 3600e3).unref();
sweep().catch(e => console.error(e));

createServer((req, res) => { handle(req, res).catch(e => { console.error(e); if (!res.headersSent) send(res, 500, { error: 'Something went wrong.' }); }); })
  .listen(PORT, '127.0.0.1', () => console.log(`Critterville towns on 127.0.0.1:${PORT}, keeping them in ${DIR}`));
