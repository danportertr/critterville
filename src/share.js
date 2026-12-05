// Sharing and visiting.
//
// "share" packs the town up and leaves it with the little server at
// critterville.town (server/towns.mjs), which puts it on the page of towns to
// visit and gives back a short link, like critterville.town/#t=k3x9pq. You
// sign in with Google to do it, so that each person has one town on the page
// (sharing again replaces it); nothing about you is kept or shown.
//
// "towns" lists what's been shared. Whoever opens a town visits a copy of it
// as it was when it was shared, which then carries on by itself while they
// watch. Their own town is left alone.
import { S, dayNum } from './state.js';
import { GOOGLE_CLIENT_ID } from './config.js';
import { snapshot, hasSave, save } from './world/save.js';
import { log, setTownName } from './ui.js';
import { townName, signText } from './data/townNames.js';
import { el, openDialog, closeDialog, pickName } from './dialog.js';
import { portrait } from './draw/portrait.js';
import { note } from './journal.js';

const ROUND = new Set(['x', 'y', 'tx', 'ty', 'rx', 'ry', 'bobx', 'boby']);
/**
 * What gets shared: the town as it stands, without its past. The journal (the diary, the fish book, the
 * night sky), the plays, the news going round and the post all stay at home, which keeps a shared town small
 * and leaves much less writing in it. Needless decimal places go too.
 */
export function forSharing(d) {
  return JSON.parse(slim(d));
}
function slim(d) {
  const out = { ...d, journal: { fish: {}, sky: {}, diary: [] }, plays: [], news: [], mail: [], rumour: null, critters: d.critters.map(c => ({ ...c, knows: {} })) };
  return JSON.stringify(out, (k, v) => typeof v !== 'number' || Number.isInteger(v) ? v : ROUND.has(k) ? Math.round(v) : Math.round(v * 100) / 100);
}
const pipe = async (bytes, through) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(through)).arrayBuffer());
/** Town data -> the text that goes in the link. */
export async function encodeTown(data) {
  const bytes = await pipe(new TextEncoder().encode(slim(data)), new CompressionStream('deflate-raw'));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** ...and back again. Throws if it's been cut short or mangled on the way. */
export async function decodeTown(text) {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = await pipe(Uint8Array.from(bin, ch => ch.charCodeAt(0)), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes));
}

// Where shared towns are kept. (Run from anywhere else, e.g. a dev server, it still talks to the real one;
// ?api=http://... points it somewhere else for testing.)
const SITE = 'https://critterville.town';
const onSite = typeof location.hostname === 'string' && /(^|\.)critterville\.town$/.test(location.hostname);
const API = (typeof location.search === 'string' && new URLSearchParams(location.search).get('api')) || (onSite ? '/api' : `${SITE}/api`);
const linkTo = id => `${onSite ? location.origin : SITE}/t/${id}`;   // (a real address, not a #: so the server can say which town it is when the link is sent in a message)

const inHash = name => typeof location.hash === 'string' && (new RegExp(`[#&]${name}=([\\w-]+)`).exec(location.hash) || [])[1];
/** The town this page was opened for, if any: critterville.town/t/k3x9pq (or the older #t=k3x9pq, which the towns list still uses). */
const linkedId = () => inHash('t') || (typeof location.pathname === 'string' && (/^\/t\/([a-z0-9]+)\/?$/.exec(location.pathname) || [])[1]);
/** Did this page open from somebody's share link? */
export const hasLink = () => !!linkedId();
/** The town in the link, or null if it can't be read. */
export async function readLink() {
  try {
    const res = await fetch(`${API}/towns/${linkedId()}`);
    return res.ok ? await decodeTown((await res.text()).trim()) : null;
  } catch (e) { return null; }
}

// ---- signing in ----
// After signing in with Google once, the server gives this browser a token of its own that lasts six months,
// so sharing again doesn't mean signing in again. It's kept in this browser's storage and nowhere else.
const SESSION_KEY = 'critterville-session';
const stored = () => { try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; } };
const forget = () => { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* nothing kept anyway */ } };
// When this browser last sent its town to the towns page (0 if it never has, or the town has been taken down).
const SHARED_KEY = 'critterville-shared';
const lastShared = () => { try { return +localStorage.getItem(SHARED_KEY) || 0; } catch (e) { return 0; } };
const setShared = t => { try { if (t) localStorage.setItem(SHARED_KEY, String(t)); else localStorage.removeItem(SHARED_KEY); } catch (e) { /* never mind */ } };
function loadGoogle() {
  return new Promise((resolve, reject) => {
    if (window.google && window.google.accounts) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => resolve(); s.onerror = () => reject(new Error("couldn't reach Google"));
    document.head.append(s);
  });
}
/** What to put in the Authorization header: the remembered sign-in, or a new one. Resolves to null if they close the question. */
async function signIn() {
  if (stored()) return `Session ${stored()}`;
  await loadGoogle();
  return new Promise(resolve => {
    let got = null;
    const $b = openDialog('Sign in to share', () => resolve(got));
    $b.append(el('p', '', `Sharing puts ${S.name} on the page of towns anyone can visit, so it needs to know which town is yours.`));
    const $g = el('div', 'google');
    const small = el('p', 'meta', "Your name and email address aren't kept or shown anywhere: only the town is. ");
    const more = el('a', '', 'More about that.'); more.href = 'privacy.html'; more.target = '_blank'; more.rel = 'noopener';
    small.append(more); $b.append($g, small);
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async r => {
        try {   // swap Google's short-lived sign-in for our own lasting one
          const res = await fetch(`${API}/session`, { method: 'POST', headers: { Authorization: `Bearer ${r.credential}` } });
          if (res.ok) { const { session } = await res.json(); try { localStorage.setItem(SESSION_KEY, session); } catch (e) { /* private window: it'll just ask again next time */ } got = `Session ${session}`; }
          else got = `Bearer ${r.credential}`;
        } catch (e) { got = `Bearer ${r.credential}`; }
        closeDialog();
      },
    });
    window.google.accounts.id.renderButton($g, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with' });
  });
}

// ---- sharing ----
/** Towns from before names were chosen are all called Critterville: pick a proper one before going on the page. */
async function nameFirst() {
  if (S.nameId !== null) return true;
  const name = await pickName('First, a name for your town', 'Every town on the towns page has its own name. Pick one for yours (it keeps it from now on).');
  if (name === null) return false;
  S.nameId = name; S.name = townName(name); S.townName = signText(name, S.silly); setTownName(S.townName); save();
  return true;
}
/** Every shared town has a mayor: one of its critters, chosen the first time it's shared (and again if the mayor moves away). */
function mayorFirst() {
  if (S.critters.some(c => c.seed === S.mayor)) return Promise.resolve(true);
  return new Promise(resolve => {
    let done = false;
    const $b = openDialog(`Who is the mayor of ${S.name}?`, () => resolve(done));
    $b.append(el('p', 'lede', 'Every town on the towns page has a mayor, so people can tell them apart. Whoever you pick gets a sash to wear.'));
    const grid = el('div', 'names');
    for (const c of S.critters.filter(o => !o.leaving)) {
      const b = el('button', 'who');
      b.append(portrait(c), el('span', '', c.name));
      b.addEventListener('click', () => { S.mayor = c.seed; done = true; c.hopV = 170; note(`${c.name} is the new mayor of ${S.name}.`); save(); closeDialog(); });
      grid.append(b);
    }
    $b.append(grid);
  });
}
/** Say where the town now is, with the link to copy or send. (A fresh click, so the browser allows it.) */
function showLink(url, heading, lede) {
  const again = () => showLink(url, heading, lede);
  const $b = openDialog(heading);
  $b.append(el('p', '', lede));
  const row = el('div', 'row'), $in = el('input'), copy = el('button', 'main', 'copy link');
  $in.value = url; $in.readOnly = true; $in.addEventListener('focus', () => $in.select());
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); } catch (e) { $in.focus(); $in.select(); try { document.execCommand('copy'); } catch (e2) { return; } }
    copy.textContent = 'copied!';
  });
  row.append($in, copy);
  if (navigator.share) {
    const send = el('button', 'plain', 'send it…');
    send.addEventListener('click', () => navigator.share({ title: S.name, text: `Come and visit ${S.name} (day ${dayNum()})`, url }).catch(() => {}));
    row.append(send);
  }
  $b.append(row);
  // ...and a way to change your mind
  // (one quiet line of small print, so the link and its button are the only things asking to be pressed)
  const foot = el('p', 'small'), down = el('button', 'linkish', 'take it down'), dot = () => document.createTextNode(' · ');
  down.addEventListener('click', async () => {
    try {
      const who = await signIn();
      if (!who) return again();
      const res = await fetch(`${API}/towns/mine`, { method: 'DELETE', headers: { Authorization: who } });
      if (res.status === 401) forget();
      if (!res.ok) throw new Error(`the server said ${res.status}`);
      setShared(0);   // (and it won't put itself back)
      openDialog('Taken down').append(el('p', '', `${S.name} is off the towns page, and its link no longer works. Your own town is just as it was.`));
    } catch (e) { log(`Couldn't take it down just now (${e.message}).`); }
  });
  down.title = 'Removes it from the towns page'; foot.append(down);
  if (stored()) {   // signed in on this browser: a way to undo that
    const out = el('button', 'linkish', 'sign out');
    out.addEventListener('click', async () => {
      try { await fetch(`${API}/session`, { method: 'DELETE', headers: { Authorization: `Session ${stored()}` } }); } catch (e) { /* forgotten here either way */ }
      forget(); out.replaceWith(document.createTextNode('signed out'));
    });
    foot.append(dot(), out);
  }
  for (const [text, href] of [['privacy', 'privacy.html'], ['terms', 'terms.html']]) { const a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; foot.append(dot(), a); }
  $b.append(foot);
}
async function share() {
  if (!GOOGLE_CLIENT_ID) return log("Sharing isn't switched on yet.");
  if (!await nameFirst() || !await mayorFirst()) return;
  let who = await signIn();
  if (!who) return;
  openDialog('Sharing…').append(el('p', 'lede', `Sending ${S.name} to the towns page…`));
  let res = await fetch(`${API}/towns`, { method: 'POST', headers: { Authorization: who }, body: await encodeTown(snapshot()) });
  if (res.status === 401 && stored()) {   // the remembered sign-in has run out (or was signed out elsewhere): ask once more
    forget(); who = await signIn();
    if (!who) return;
    openDialog('Sharing…').append(el('p', 'lede', `Sending ${S.name} to the towns page…`));
    res = await fetch(`${API}/towns`, { method: 'POST', headers: { Authorization: who }, body: await encodeTown(snapshot()) });
  }
  if (!res.ok) { closeDialog(); throw new Error(((await res.json().catch(() => ({}))).error) || `the server said ${res.status}`); }
  const { id, updated, was, day, critters } = await res.json();
  setShared(Date.now());
  if (updated && was) showLink(linkTo(id), `${S.name} has been updated`, `The towns page now shows it as it is today: day ${day}, with ${critters} critters. Until just now it showed day ${was.day}, from ${ago(was.at)}. The link is the same as before, and it keeps itself up to date about once a day while the game is open.`);
  else showLink(linkTo(id), `${S.name} is on the towns page`, 'Anyone can visit it from the towns button, or with this link. They see it as it is right now. From here on it keeps itself up to date about once a day while the game is open; press share again to do it sooner.');
  log(updated ? `${S.name} has been updated on the towns page.` : `${S.name} is on the towns page.`);
}

/**
 * Once a town has been shared, it keeps the towns page up to date by itself: about once a day, while the
 * game is open and this browser is still signed in, it quietly sends the town again. Taking the town down
 * or signing out stops it.
 */
const DAILY = 20 * 3600e3;
export async function autoShare() {
  const session = stored();
  if (typeof session !== 'string' || !lastShared() || Date.now() - lastShared() < DAILY) return;
  if (S.visiting || S.nameId === null || !S.critters.some(c => c.seed === S.mayor)) return;   // (not while visiting; and it needs its name and a mayor still in town)
  try {
    const res = await fetch(`${API}/towns`, { method: 'POST', headers: { Authorization: `Session ${session}` }, body: await encodeTown(snapshot()) });
    if (res.ok) { setShared(Date.now()); log(`${S.name} has been brought up to date on the towns page.`); }
    else setShared(Date.now() - DAILY + 3600e3);   // didn't take (signed out elsewhere, say): leave it an hour before trying again
  } catch (e) { /* offline: the next look will do */ }
}
if (GOOGLE_CLIENT_ID && typeof CompressionStream === 'function' && typeof document.hidden === 'boolean') {
  setTimeout(autoShare, 90 * 1000);
  setInterval(autoShare, 15 * 60 * 1000);
}

// ---- the towns page ----
function ago(t) {
  const d = Math.floor((Date.now() - t) / 864e5), h = Math.floor((Date.now() - t) / 36e5);
  return d > 1 ? `${d} days ago` : d === 1 ? 'yesterday' : h >= 1 ? `${h} hour${h > 1 ? 's' : ''} ago` : 'just now';
}
export async function showTowns() {
  const $b = openDialog('Towns to visit');
  const $lede = el('p', 'lede', 'Looking for towns…');
  $b.append($lede);
  let towns;
  try { towns = (await (await fetch(`${API}/towns`)).json()).towns; } catch (e) { $lede.textContent = "Couldn't reach the towns page just now."; return; }
  if (!$lede.isConnected) return;   // closed while it was loading
  $lede.textContent = towns.length ? 'Towns other people have shared.' : 'Nobody has shared a town yet. Yours could be the first: press share.';
  for (const t of towns) {
    const row = el('div', 'town'), text = el('div'), go = el('button', '', 'visit');
    if (t.mayor) row.append(portrait(t.mayor, 50, 54));
    text.append(el('h4', '', t.name), el('p', '', `${t.mayor ? `Mayor ${t.mayor.name} · ` : ''}day ${t.day} · ${t.critters} critters · shared ${ago(t.at)}`));
    go.addEventListener('click', () => { location.hash = `t=${t.id}`; });   // (the hashchange below starts the visit)
    row.append(text, go); $b.append(row);
  }
}

const $share = document.getElementById('share-btn'), $towns = document.getElementById('towns-btn'), $visiting = document.getElementById('visiting');
if ($share) {
  $share.hidden = typeof CompressionStream !== 'function';
  $share.addEventListener('click', () => share().catch(e => log(`Couldn't share just now (${e.message}).`)));
}
if ($towns) $towns.addEventListener('click', showTowns);
/** Show that this is somebody else's town, with a way home. */
export function showVisiting() {
  if (!$visiting) return;
  $visiting.hidden = false;
  document.body.classList.add('visiting');
  document.getElementById('journal-btn').hidden = true;   // (the journal stays at home: a shared town comes without it)
  $visiting.querySelector('span').textContent = S.nameId !== null ? S.name : "a friend's town";
  const $home = $visiting.querySelector('button');
  $home.textContent = hasSave() ? 'back to my town' : 'start my own town';
  $home.addEventListener('click', goHome);
}
function goHome() { history.replaceState(null, '', (/^\/t\//.test(location.pathname) ? '/' : location.pathname) + location.search); location.reload(); }
// A link opened (or pasted, or picked from the towns page) while the page is already running: start again from it.
addEventListener('hashchange', () => { if (inHash('t')) location.reload(); });
