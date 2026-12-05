// The only server-side part of Critterville: somewhere to keep shared towns,
// so a share link can be short and there can be a page of towns to visit. No
// database, no packages: each town is a file.
//
//   POST /api/towns        Authorization: Bearer <Google ID token>
//                          body: the packed town (text, as share.js makes it)
//                          -> { "id": "k3x9pq", "name": "Mossy Hollow" }
//   GET  /api/towns        -> the towns to visit, newest first
//   GET  /api/towns/<id>   -> the packed town, or 404
//   DELETE /api/towns/mine Authorization: as above -> takes your town down
//
// Sharing needs a Google sign-in so each person has one town on the page
// (sharing again replaces it, and the link stays the same). Nothing about the
// person is kept except a scrambled form of Google's ID for them: no name, no
// email. A town is forgotten 90 days after it was last shared or visited.
// Apache sits in front of this (see server/apache.conf) and passes /api/ on.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile, readdir, stat, unlink, utimes } from 'node:fs/promises';
import { randomInt, createHash, createPublicKey, verify } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';

// (on the server the name list sits next to this file; in the repo it's the game's own copy)
const { isTownName } = await import('./townNames.mjs').catch(() => import('../src/data/townNames.js'));

const PORT = +process.env.PORT || 8418;
const ROOT = process.env.DATA_DIR || '/var/lib/critterville';
const TOWNS = join(ROOT, 'towns'), LISTED = join(ROOT, 'listed');
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const CERTS_URL = process.env.GOOGLE_CERTS_URL || 'https://www.googleapis.com/oauth2/v3/certs';
const MAX_BYTES = 200 * 1024;            // a packed town is 10-20 KB; this is plenty
const MAX_TOWNS = 50000;                 // and then no more until some expire
const KEEP_DAYS = 90;
const PER_HOUR = 30;                     // shares per address per hour
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';   // no l/1/i/o/0: these get read out and typed
const ID = /^[a-z0-9]{6,12}$/, PACKED = /^[\w-]+$/;

await mkdir(TOWNS, { recursive: true }); await mkdir(LISTED, { recursive: true });
/** owner -> { id, name, day, critters, at }: the towns page, kept in memory and mirrored in LISTED. */
const listed = new Map();
for (const f of await readdir(LISTED)) { try { listed.set(f.replace(/\.json$/, ''), JSON.parse(await readFile(join(LISTED, f), 'utf8'))); } catch (e) { /* a broken entry: skip it */ } }
const recent = new Map();                // address -> times of its recent shares

const newId = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' });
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

// ---- who is this? ----
let certs = { keys: [], at: 0 };
async function googleKey(kid) {
  for (let pass = 0; pass < 2; pass++) {
    const key = certs.keys.find(k => k.kid === kid);
    if (key) return key;
    if (Date.now() - certs.at < 60e3) break;                       // just asked: it really isn't one of Google's
    certs = { keys: (await (await fetch(CERTS_URL)).json()).keys || [], at: Date.now() };
  }
  return null;
}
/** Check a Google ID token properly (signature, who it's for, not expired). Returns a scrambled owner id, or null. */
async function owner(req) {
  const token = (/^Bearer (.+)$/.exec(req.headers.authorization || '') || [])[1];
  if (!token || !CLIENT_ID) return null;
  try {
    const [h, p, s] = token.split('.'), parse = x => JSON.parse(Buffer.from(x, 'base64url').toString('utf8'));
    const head = parse(h), claims = parse(p), key = head.alg === 'RS256' && await googleKey(head.kid);
    if (!key || !verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key, format: 'jwk' }), Buffer.from(s, 'base64url'))) return null;
    if (claims.aud !== CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) || !(claims.exp * 1000 > Date.now() - 60e3) || !claims.sub) return null;
    return createHash('sha256').update(`critterville:${claims.sub}`).digest('hex').slice(0, 32);
  } catch (e) { return null; }
}

// ---- what is this? ----
/** Unpack a town far enough to say what goes on the towns page. Throws if it isn't a town of ours. */
function describe(packed) {
  const d = JSON.parse(inflateRawSync(Buffer.from(packed, 'base64url'), { maxOutputLength: 4e6 }).toString('utf8'));
  if (!d || !Array.isArray(d.critters) || !d.critters.length || d.critters.length > 40 || !Number.isFinite(d.clock)) throw new Error('not a town');
  if (!isTownName(d.name)) throw new Error('name');
  return { name: d.name, day: Math.floor(d.clock / 300) + 1, critters: d.critters.length };
}

async function handle(req, res) {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/+$/, '');
  if (req.method === 'OPTIONS') return send(res, 204, '');

  if (req.method === 'POST' && path === '/api/towns') {
    if (!CLIENT_ID) return send(res, 503, { error: 'Sharing is not switched on yet.' });
    const addr = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
    if (tooMany(addr)) return send(res, 429, { error: 'That is a lot of sharing. Try again in a while.' });
    const who = await owner(req);
    if (!who) return send(res, 401, { error: 'Please sign in again.' });
    let text, about;
    try { text = (await body(req)).trim(); } catch (e) { return send(res, 413, { error: 'That town is too big to share.' }); }
    try { if (!PACKED.test(text)) throw new Error('not packed'); about = describe(text); }
    catch (e) { return send(res, 400, { error: e.message === 'name' ? 'That town needs one of the names from the list.' : 'That does not look like a town.' }); }
    const had = listed.get(who);
    if (!had && listed.size >= MAX_TOWNS) return send(res, 507, { error: 'No room for more towns just now.' });
    let id = had && had.id;
    if (id) await writeFile(join(TOWNS, id), text);                 // sharing again: same link, newer town
    else for (let tries = 0; tries < 8 && !id; tries++) {
      const tryId = newId();
      try { await writeFile(join(TOWNS, tryId), text, { flag: 'wx' }); id = tryId; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    if (!id) return send(res, 500, { error: 'Could not find a free name.' });
    const entry = { id, ...about, at: Date.now() };
    listed.set(who, entry); await writeFile(join(LISTED, `${who}.json`), JSON.stringify(entry));
    return send(res, 201, { id, name: about.name });
  }
  if (req.method === 'DELETE' && path === '/api/towns/mine') {
    const who = await owner(req);
    if (!who) return send(res, 401, { error: 'Please sign in again.' });
    const had = listed.get(who);
    if (had) { listed.delete(who); await unlink(join(LISTED, `${who}.json`)).catch(() => {}); await unlink(join(TOWNS, had.id)).catch(() => {}); }
    return send(res, 200, { gone: !!had });
  }
  if (req.method === 'GET' && path === '/api/towns') {
    const towns = [...listed.values()].sort((a, b) => b.at - a.at).slice(0, 200);
    return send(res, 200, { towns });
  }
  const m = /^\/api\/towns\/([^/]+)$/.exec(path);
  if (req.method === 'GET' && m) {
    if (!ID.test(m[1])) return send(res, 404, { error: 'No such town.' });
    const file = join(TOWNS, m[1]);
    try {
      const text = await readFile(file, 'utf8');
      const now = new Date(); utimes(file, now, now).catch(() => {});   // visited today: keep it another 90 days
      return send(res, 200, text, 'text/plain');
    } catch (e) { return send(res, 404, { error: 'No such town (it may have been forgotten).' }); }
  }
  if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true, towns: listed.size, sharing: !!CLIENT_ID });
  send(res, 404, { error: 'Nothing here.' });
}

/** Forget towns nobody has shared or visited for a long time. */
async function sweep() {
  const old = Date.now() - KEEP_DAYS * 864e5;
  for (const name of await readdir(TOWNS)) { try { if ((await stat(join(TOWNS, name))).mtimeMs < old) await unlink(join(TOWNS, name)); } catch (e) { /* gone already */ } }
  const left = new Set(await readdir(TOWNS));
  for (const [who, entry] of listed) if (!left.has(entry.id)) { listed.delete(who); await unlink(join(LISTED, `${who}.json`)).catch(() => {}); }
  for (const [addr, times] of recent) if (!times.some(t => Date.now() - t < 3600e3)) recent.delete(addr);
}
setInterval(() => sweep().catch(e => console.error(e)), 6 * 3600e3).unref();
sweep().catch(e => console.error(e));

createServer((req, res) => { handle(req, res).catch(e => { console.error(e); if (!res.headersSent) send(res, 500, { error: 'Something went wrong.' }); }); })
  .listen(PORT, '127.0.0.1', () => console.log(`Critterville towns on 127.0.0.1:${PORT}, kept in ${ROOT}; sharing is ${CLIENT_ID ? 'on' : 'off (no GOOGLE_CLIENT_ID)'}`));
