// Tests the shared-towns server (server/towns.mjs) for real: starts it against
// a temporary folder, with a stand-in for Google's sign-in keys, and shares,
// lists, visits and removes towns the way the game does.
//   node test/server.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CLIENT = 'test-client.apps.googleusercontent.com', PORT = 8497, KEYS = 8496;
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function tokenFor(sub, { key = privateKey, aud = CLIENT, exp = Date.now() / 1000 + 600 } = {}) {
  const head = `${b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' })}.${b64({ iss: 'https://accounts.google.com', aud, sub, exp })}`;
  return `${head}.${createSign('RSA-SHA256').update(head).sign(key).toString('base64url')}`;
}
const pack = town => deflateRawSync(Buffer.from(JSON.stringify(town))).toString('base64url');
const town = (nameId, critters = 7, clock = 3000) => pack({ v: 4, W: 900, H: 700, clock, critters: Array.from({ length: critters }, (_, i) => ({ seed: 100 + i, size: 1, head: '#ff8fc7', body: '#ffe66d', name: ['Bobo', 'Mimi', 'Pup', 'Tako', 'Lolu', 'Kiffy', 'Nuble', 'Fens', 'Zuzu'][i % 9] })), ...(typeof nameId === 'number' ? { nameId } : nameId) });

const MOSSY = 10, PICKLE = 53 * 50 + 18;   // Mossy Hollow and Pickle Nook, by their numbers in the list
const dir = mkdtempSync(join(tmpdir(), 'critterville-'));
const keys = createServer((req, res) => res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] }))).listen(KEYS);
const start = () => spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/towns.mjs'], { env: { ...process.env, PORT, DATA_DIR: dir, GOOGLE_CLIENT_ID: CLIENT, SITE_DIR: process.cwd(), SHARES_PER_HOUR: process.env.SHARES_PER_HOUR || 1000, GOOGLE_CERTS_URL: `http://127.0.0.1:${KEYS}/` }, stdio: ['ignore', 'pipe', 'inherit'] });
let server = start();
await new Promise(r => server.stdout.once('data', r));

const api = `http://127.0.0.1:${PORT}/api`;
const post = (body, token) => fetch(`${api}/towns`, { method: 'POST', body, headers: token ? { Authorization: `Bearer ${token}` } : {} });
let failed = 0;
function expect(what, got, want) {
  if (JSON.stringify(got) === JSON.stringify(want)) return;
  failed++; console.error(`FAIL  ${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}
try {
  const ann = tokenFor('ann'), bob = tokenFor('bob');
  expect('sharing without signing in', (await post(town(MOSSY))).status, 401);
  expect('a token signed by somebody else', (await post(town(MOSSY), tokenFor('ann', { key: stranger }))).status, 401);
  expect('a token meant for another site', (await post(town(MOSSY), tokenFor('ann', { aud: 'other' }))).status, 401);
  expect('a token that has run out', (await post(town(MOSSY), tokenFor('ann', { exp: Date.now() / 1000 - 3600 }))).status, 401);
  expect('a made-up town name', (await post(town({ name: 'Rude Wordville', townName: 'Rude Wordville' }), ann)).status, 400);
  expect('a made-up name alongside a real number', (await post(town({ nameId: PICKLE, name: 'Rude Wordville', townName: 'Rude Wordville' }), ann)).status, 400);
  const diary = text => town({ nameId: MOSSY, songs: [{ name: text, melody: [] }] });   // (a song's name: about the only free text a shared town still has)
  expect('a town that brings its diary along', (await post(town({ nameId: MOSSY, journal: { diary: [{ day: 3, text: 'Blilu caught a fish in the pond.' }] } }), ann)).status, 400);
  expect('writing in the game\'s own words', (await post(diary('Blilu caught a fish in the pond.'), tokenFor('eve'))).status, 201);
  await fetch(`${api}/towns/mine`, { method: 'DELETE', headers: { Authorization: `Bearer ${tokenFor('eve')}` } });
  expect('writing with a made-up word', (await post(diary('Blilu says buy cheap watches'), ann)).status, 400);
  expect('writing with a link', (await post(diary('visit https://example.com/pond'), ann)).status, 400);
  expect('writing with markup', (await post(diary('<b>pond</b>'), ann)).status, 400);
  expect('a critter with a made-up name', (await post(town({ nameId: MOSSY, critters: [{ name: 'Rudeword' }] }), ann)).status, 400);
  expect('a very long piece of text', (await post(diary('pond '.repeat(200)), ann)).status, 400);
  expect('a town with far too many critters', (await post(town(MOSSY, 40), ann)).status, 400);
  expect('a town with a part towns do not have', (await post(town({ nameId: MOSSY, extras: [1, 2, 3] }), ann)).status, 400);
  expect('a town with something miles outside it', (await post(town({ nameId: MOSSY, trees: [{ x: 99999, y: 10, seed: 1 }] }), ann)).status, 400);
  expect('a town with a ridiculous number in it', (await post(town({ nameId: MOSSY, fire: { x: 10, y: 10, progress: 1e300 } }), ann)).status, 400);
  expect('a town with a thousand flowers', (await post(town({ nameId: MOSSY, flowers: Array.from({ length: 1000 }, (_, i) => ({ x: i % 800, y: 100, seed: i })) }), ann)).status, 400);
  expect('a number off the end of the list', (await post(town(5000), ann)).status, 400);
  expect('a number that is not whole', (await post(town(12.5), ann)).status, 400);
  expect('something that is not a town', (await post('hello_there_this_is_not_a_town', ann)).status, 400);

  const first = await post(town(MOSSY, 7, 3000), ann);
  expect('sharing a town', first.status, 201);
  const { id, name } = await first.json();
  expect('the name that comes back', name, 'Mossy Hollow');
  expect('visiting it', await (await fetch(`${api}/towns/${id}`)).text(), town(MOSSY, 7, 3000));
  const again = await (await post(town(MOSSY, 9, 6100), ann)).json();
  expect('sharing again keeps the same link', again.id, id);
  expect('...and says it replaced the older copy', [again.updated, again.was && again.was.day, again.day, again.critters], [true, 11, 21, 9]);
  await post(town(PICKLE, 6, 900), bob);
  const list = (await (await fetch(`${api}/towns`)).json()).towns;
  expect('the towns page', list.map(t => [t.name, t.day, t.critters]), [['Pickle Nook', 4, 6], ['Mossy Hollow', 21, 9]]);
  expect('the towns page says nothing about who', Object.keys(list[0]).sort(), ['at', 'critters', 'day', 'id', 'mayor', 'name']);
  expect('a town shared without a mayor has none', list[0].mayor, null);
  await post(town({ nameId: PICKLE, mayor: 102 }, 6, 900), bob);
  expect('the mayor on the towns page', (await (await fetch(`${api}/towns`)).json()).towns[0].mayor, { name: 'Pup', seed: 102, head: '#ff8fc7', body: '#ffe66d' });
  await post(town({ nameId: PICKLE, mayor: 999 }, 6, 900), bob);
  expect('a mayor who is not one of the critters', (await (await fetch(`${api}/towns`)).json()).towns[0].mayor, null);
  expect('taking a town down', (await (await fetch(`${api}/towns/mine`, { method: 'DELETE', headers: { Authorization: `Bearer ${ann}` } })).json()).gone, true);
  expect('...and it is gone', (await fetch(`${api}/towns/${id}`)).status, 404);
  expect('...from the page too', (await (await fetch(`${api}/towns`)).json()).towns.length, 1);
  // stop the server and start it again: is everything still there?
  server.kill(); await new Promise(r => server.once('exit', r));
  server = start(); await new Promise(r => server.stdout.once('data', r));
  expect('still on the page after a restart', (await (await fetch(`${api}/towns`)).json()).towns.map(t => t.name), ['Pickle Nook']);
  // a link to a town says which town it is
  const bobs = (await (await fetch(`${api}/towns`)).json()).towns[0], page = await (await fetch(`http://127.0.0.1:${PORT}/t/${bobs.id}`)).text();
  expect('a town link names the town', /<meta property="og:title" content="Pickle Nook, a town in Critterville"/.test(page), true);
  const withMayor = (await (await post(town({ nameId: PICKLE, mayor: 102 }, 6, 900), bob)).json()).id;
  const png = await fetch(`http://127.0.0.1:${PORT}/t/${withMayor}.png`), bytes = Buffer.from(await png.arrayBuffer());
  expect('a town with a mayor has a picture', [png.status, png.headers.get('content-type'), bytes.subarray(1, 4).toString(), bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [200, 'image/png', 'PNG', 600, 315]);
  expect('...and its link points at it', (await (await fetch(`http://127.0.0.1:${PORT}/t/${withMayor}`)).text()).includes(`og:image" content="https://critterville.town/t/${withMayor}.png`), true);
  expect('...and is still the game', page.includes('src/main.js') && page.includes('<base href="/">'), true);
  expect('a link to no town is just the game', /<meta property="og:title" content="Critterville"/.test(await (await fetch(`http://127.0.0.1:${PORT}/t/zzzzzz`)).text()), true);
  // staying signed in
  const made = await fetch(`${api}/session`, { method: 'POST', headers: { Authorization: `Bearer ${bob}` } });
  expect('swapping a Google sign-in for a lasting one', made.status, 201);
  const { session } = await made.json(), asBob = { Authorization: `Session ${session}` };
  expect('no lasting sign-in without a Google one', (await fetch(`${api}/session`, { method: 'POST' })).status, 401);
  const reshare = await fetch(`${api}/towns`, { method: 'POST', body: town(PICKLE, 8, 1500), headers: asBob });
  expect('sharing again with just the lasting sign-in', reshare.status, 201);
  expect('...which updates the same town', (await (await fetch(`${api}/towns`)).json()).towns.map(t => [t.name, t.critters]), [['Pickle Nook', 8]]);
  expect('a made-up lasting sign-in', (await fetch(`${api}/towns`, { method: 'POST', body: town(PICKLE), headers: { Authorization: 'Session aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' } })).status, 401);
  await fetch(`${api}/session`, { method: 'DELETE', headers: asBob });
  expect('after signing out it no longer works', (await fetch(`${api}/towns`, { method: 'POST', body: town(PICKLE), headers: asBob })).status, 401);
  expect('a path that tries to climb out', (await fetch(`${api}/towns/..%2F..%2Fetc`)).status, 404);
} finally { server.kill(); keys.close(); rmSync(dir, { recursive: true, force: true }); }
if (failed) process.exit(1);
console.log('ok  the towns server shares, lists, visits and removes towns, and turns away bad sign-ins and made-up names');
