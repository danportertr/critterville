// The only server-side part of Critterville: somewhere to keep shared towns,
// so a share link can be short and there can be a page of towns to visit.
// They live in one SQLite database file (Node's built-in node:sqlite, so
// there are still no packages to install; it needs Node 22.5 or newer).
//
//   POST /api/towns        Authorization: Bearer <Google ID token>
//                          body: the packed town (text, as share.js makes it)
//                          -> { "id": "k3x9pq", "name": "Mossy Hollow" }
//   GET  /api/towns        -> the towns to visit, newest first
//   GET  /api/towns/<id>   -> the packed town, or 404
//   DELETE /api/towns/mine Authorization: as above -> takes your town down
//   GET  /t/<id>           -> the game's own page, with that town's name and mayor written into the
//                          title and description, so a link to a town shows what it is when it's
//                          sent in a message (the game then opens the town)
//   POST /api/session      Authorization: Bearer <Google ID token> -> { "session": "..." }
//                          a token of our own that stands in for the Google one for the next six months
//                          (send it as "Authorization: Session <token>"), so nobody has to sign in every time
//   DELETE /api/session    Authorization: Session <token> -> signs that browser out
//
// Sharing needs a Google sign-in so each person has one town on the page
// (sharing again replaces it, and the link stays the same). Nothing about the
// person is kept except a scrambled form of Google's ID for them: no name, no
// email. Shared towns are kept until their owner takes them down.
// Apache sits in front of this (see server/apache.conf) and passes /api/ on.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomInt, randomBytes, createHash, createPublicKey, verify } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkTown } from './safe.mjs';
import { mayorPicture } from './picture.mjs';

// (on the server the name list sits next to this file; in the repo it's the game's own copy)
const { isNameId, townName } = await import('./townNames.mjs').catch(() => import('../src/data/townNames.js'));

// every word the game can write (tools/words.mjs makes this): a shared town may contain no others
const WORDS = new Set(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'words.txt'), 'utf8').split('\n').filter(Boolean));
const PORT = +process.env.PORT || 8418;
const SITE_DIR = process.env.SITE_DIR || '/srv/www/critterville';   // where the game's index.html is
const ROOT = process.env.DATA_DIR || '/var/lib/critterville';
const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const CERTS_URL = process.env.GOOGLE_CERTS_URL || 'https://www.googleapis.com/oauth2/v3/certs';
const MAX_BYTES = 64 * 1024;             // a packed town is about 8 KB; this is plenty
const MAX_TOWNS = 200000;                // about 3 GB of towns: time to think again before then
const PER_HOUR = 30;                     // shares per address per hour
const PER_HOUR_EACH = +process.env.SHARES_PER_HOUR || 12;   // ...and per person
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';   // no l/1/i/o/0: these get read out and typed
const ID = /^[a-z0-9]{6,12}$/, PACKED = /^[\w-]+$/;

mkdirSync(ROOT, { recursive: true });
const db = new DatabaseSync(join(ROOT, 'towns.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS towns (
    id        TEXT PRIMARY KEY,      -- the six letters in the link
    owner     TEXT NOT NULL UNIQUE,  -- scrambled Google id: one town each
    name      TEXT NOT NULL,
    day       INTEGER NOT NULL,
    critters  INTEGER NOT NULL,
    packed    TEXT NOT NULL,         -- the town itself, as share.js packs it
    shared_at INTEGER NOT NULL,      -- when it was last shared (ms)
    visits    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS towns_newest ON towns (shared_at DESC);
`);
try { db.exec('ALTER TABLE towns ADD COLUMN mayor TEXT'); } catch (e) { /* it's already there */ }   // (added after the first towns were shared)
db.exec(`CREATE TABLE IF NOT EXISTS sessions (
    hash    TEXT PRIMARY KEY,     -- of the token (the token itself is only ever in the person's browser)
    owner   TEXT NOT NULL,        -- the same scrambled id the towns table uses
    expires INTEGER NOT NULL
  )`);
const SESSION_DAYS = 180, hashOf = t => createHash('sha256').update(t).digest('hex');
const q = {
  session: db.prepare('SELECT owner FROM sessions WHERE hash = ? AND expires > ?'),
  newSession: db.prepare('INSERT INTO sessions (hash, owner, expires) VALUES (?, ?, ?)'),
  endSession: db.prepare('DELETE FROM sessions WHERE hash = ?'),
  oldSessions: db.prepare('DELETE FROM sessions WHERE expires <= ?'),
  mine: db.prepare('SELECT id, day, shared_at AS at FROM towns WHERE owner = ?'),
  count: db.prepare('SELECT COUNT(*) AS n FROM towns'),
  add: db.prepare('INSERT INTO towns (id, owner, name, day, critters, mayor, packed, shared_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
  update: db.prepare('UPDATE towns SET name = ?, day = ?, critters = ?, mayor = ?, packed = ?, shared_at = ? WHERE owner = ?'),
  remove: db.prepare('DELETE FROM towns WHERE owner = ?'),
  about: db.prepare('SELECT name, day, critters, mayor, shared_at AS at FROM towns WHERE id = ?'),
  list: db.prepare('SELECT id, name, day, critters, mayor, shared_at AS at FROM towns ORDER BY shared_at DESC, rowid DESC LIMIT 200'),
  get: db.prepare('SELECT packed FROM towns WHERE id = ?'),
  visited: db.prepare('UPDATE towns SET visits = visits + 1 WHERE id = ?'),
};
const recent = new Map();                // address -> times of its recent shares
const pictures = new Map();              // town id + mayor -> its preview picture, once drawn

const newId = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
function tooMany(addr, most = PER_HOUR) {
  const now = Date.now(), times = (recent.get(addr) || []).filter(t => now - t < 3600e3);
  if (times.length >= most) { recent.set(addr, times); return true; }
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
/** Who is asking: by one of our own session tokens, or failing that by a Google sign-in. Returns a scrambled owner id, or null. */
async function owner(req) {
  const session = (/^Session ([\w-]{20,100})$/.exec(req.headers.authorization || '') || [])[1];
  if (session) { const row = q.session.get(hashOf(session), Date.now()); return row ? row.owner : null; }
  return googleOwner(req);
}
/** Check a Google ID token properly (signature, who it's for, not expired). Returns a scrambled owner id, or null. */
async function googleOwner(req) {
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
  const d = JSON.parse(inflateRawSync(Buffer.from(packed, 'base64url'), { maxOutputLength: 1e6 }).toString('utf8'));   // (a town unpacks to about 40 KB; a megabyte is the ceiling)
  if (!d || !Array.isArray(d.critters) || !Number.isFinite(d.clock)) throw new Error('not a town');
  if (!isNameId(d.nameId)) throw new Error('name');   // a number in our list, never text
  const odd = checkTown(d, WORDS);                      // and the whole of it has to be a plausible town, written in the game's own words
  if (odd) { console.log(`turned a town away: it has ${odd}`); throw new Error('text'); }
  // the mayor: one of the town's own critters, picked out by its number
  const who = d.critters.find(c => c && Number.isInteger(c.seed) && c.seed === d.mayor), hex = /^#[0-9a-f]{6}$/i;
  const mayor = who && typeof who.name === 'string' && hex.test(who.head) && hex.test(who.body) ? { name: who.name, seed: who.seed, head: who.head, body: who.body } : null;
  return { mayor: mayor && JSON.stringify(mayor), name: townName(d.nameId), day: Math.floor(d.clock / 300) + 1, critters: d.critters.length };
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
    if (tooMany(`who:${who}`, PER_HOUR_EACH)) return send(res, 429, { error: 'That is a lot of sharing. Try again in a while.' });
    let text, about;
    try { text = (await body(req)).trim(); } catch (e) { return send(res, 413, { error: 'That town is too big to share.' }); }
    try { if (!PACKED.test(text)) throw new Error('not packed'); about = describe(text); }
    catch (e) { return send(res, 400, { error: e.message === 'name' ? 'That town needs one of the names from the list.' : e.message === 'text' ? 'That town has something in it that the game did not put there.' : 'That does not look like a town.' }); }
    const had = q.mine.get(who), now = Date.now();
    let id = had && had.id;
    if (id) q.update.run(about.name, about.day, about.critters, about.mayor, text, now, who);   // sharing again: same link, newer town
    else {
      if (q.count.get().n >= MAX_TOWNS) return send(res, 507, { error: 'No room for more towns just now.' });
      for (let tries = 0; tries < 8 && !id; tries++) {
        const tryId = newId();
        try { q.add.run(tryId, who, about.name, about.day, about.critters, about.mayor, text, now); id = tryId; }
        catch (e) { if (!/UNIQUE/i.test(e.message) || q.mine.get(who)) throw e; }   // (those six letters are taken: try another six)
      }
    }
    if (!id) return send(res, 500, { error: 'Could not find a free name.' });
    // (say whether this replaced an older copy, and what that one was, so the game can tell the person it's been updated)
    return send(res, 201, { id, name: about.name, day: about.day, critters: about.critters, updated: !!had, was: had ? { day: had.day, at: had.at } : null });
  }
  if (req.method === 'POST' && path === '/api/session') {   // swap a Google sign-in for a token of our own that lasts
    const addr = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
    if (tooMany(`in:${addr}`)) return send(res, 429, { error: 'Too many sign-ins. Try again in a while.' });
    const who = await googleOwner(req);
    if (!who) return send(res, 401, { error: 'Please sign in again.' });
    const session = randomBytes(32).toString('base64url');
    q.newSession.run(hashOf(session), who, Date.now() + SESSION_DAYS * 864e5);
    return send(res, 201, { session, days: SESSION_DAYS });
  }
  if (req.method === 'DELETE' && path === '/api/session') {
    const session = (/^Session ([\w-]{20,100})$/.exec(req.headers.authorization || '') || [])[1];
    if (session) q.endSession.run(hashOf(session));
    return send(res, 200, { ok: true });
  }
  if (req.method === 'DELETE' && path === '/api/towns/mine') {
    const who = await owner(req);
    if (!who) return send(res, 401, { error: 'Please sign in again.' });
    return send(res, 200, { gone: q.remove.run(who).changes > 0 });
  }
  if (req.method === 'GET' && path === '/api/towns') {
    return send(res, 200, { towns: q.list.all().map(t => ({ ...t, mayor: t.mayor ? JSON.parse(t.mayor) : null })) });
  }
  const pic = /^\/t\/([a-z0-9]{6,12})\.png$/.exec(path);
  if (req.method === 'GET' && pic) {   // the picture for a town's link: its mayor, drawn here
    const town = q.about.get(pic[1]), look = town && town.mayor && JSON.parse(town.mayor);
    if (!look) { res.writeHead(302, { Location: '/assets/critter.png' }); return res.end(); }
    const key = `${pic[1]}:${town.mayor}`;
    if (!pictures.has(key)) { if (pictures.size > 300) pictures.clear(); pictures.set(key, mayorPicture(look)); }
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' });
    return res.end(pictures.get(key));
  }
  const t = /^\/t\/([^/]+)$/.exec(path);
  if (req.method === 'GET' && t) {   // a link to a town: the game's page, saying which town it is
    let page;
    try { page = readFileSync(join(SITE_DIR, 'index.html'), 'utf8'); } catch (e) { return send(res, 500, 'The game is missing.', 'text/plain'); }
    const town = ID.test(t[1]) && q.about.get(t[1]), esc = x => String(x).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
    page = page.replace('<head>', '<head>\n<base href="/">');   // (so its scripts and styles are still found from /t/...)
    if (town) {
      const mayor = town.mayor ? JSON.parse(town.mayor).name : null;
      const title = esc(`${town.name}, a town in Critterville`), about = esc(`${mayor ? `Mayor ${mayor} and ${town.critters - 1} other critters` : `${town.critters} critters`} live here. It's day ${town.day}. Come and visit.`);
      page = page.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
        .replace(/(<meta property="og:description" content=")[^"]*/, `$1${about}`)
        .replace(/(<meta name="description" content=")[^"]*/, `$1${about}`);
      if (mayor) page = page.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="https://critterville.town/t/${t[1]}.png?${town.at}">\n<meta property="og:image:width" content="600">\n<meta property="og:image:height" content="315">`).replace('content="summary"', 'content="summary_large_image"');
    }
    return send(res, 200, page, 'text/html');
  }
  const m = /^\/api\/towns\/([^/]+)$/.exec(path);
  if (req.method === 'GET' && m) {
    if (!ID.test(m[1])) return send(res, 404, { error: 'No such town.' });
    const town = q.get.get(m[1]);
    if (!town) return send(res, 404, { error: 'No such town (it may have been taken down).' });
    q.visited.run(m[1]);
    return send(res, 200, town.packed, 'text/plain');
  }
  if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true, towns: q.count.get().n, sharing: !!CLIENT_ID });
  send(res, 404, { error: 'Nothing here.' });
}

setInterval(() => { q.oldSessions.run(Date.now()); for (const [addr, times] of recent) if (!times.some(t => Date.now() - t < 3600e3)) recent.delete(addr); }, 3600e3).unref();

createServer((req, res) => { handle(req, res).catch(e => { console.error(e); if (!res.headersSent) send(res, 500, { error: 'Something went wrong.' }); }); })
  .listen(PORT, '127.0.0.1', () => console.log(`Critterville towns on 127.0.0.1:${PORT}, kept in ${ROOT}; sharing is ${CLIENT_ID ? 'on' : 'off (no GOOGLE_CLIENT_ID)'}`));
