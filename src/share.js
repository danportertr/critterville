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
import { isTownName } from './data/townNames.js';
import { el, openDialog, closeDialog, pickName } from './dialog.js';

const ROUND = new Set(['x', 'y', 'tx', 'ty', 'rx', 'ry', 'bobx', 'boby']);
/** A snapshot with the bulky bits taken out (photographs, the older diary pages, needless decimal places), so the link is as short as it can be. */
function slim(d) {
  const out = { ...d, plays: (d.plays || []).map(p => ({ ...p, photos: [] })), journal: { ...d.journal, diary: d.journal.diary.slice(-30) } };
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
const linkTo = id => `${onSite ? location.origin : SITE}/#t=${id}`;

const inHash = name => typeof location.hash === 'string' && (new RegExp(`[#&]${name}=([\\w-]+)`).exec(location.hash) || [])[1];
/** Did this page open from somebody's share link? (#t=... is a short one, #town=... carries the whole town.) */
export const hasLink = () => !!(inHash('t') || inHash('town'));
/** The town in the link, or null if it can't be read. */
export async function readLink() {
  try {
    const id = inHash('t');
    if (!id) return await decodeTown(inHash('town'));
    const res = await fetch(`${API}/towns/${id}`);
    return res.ok ? await decodeTown((await res.text()).trim()) : null;
  } catch (e) { return null; }
}

// ---- signing in ----
let token = null, tokenUntil = 0;
function loadGoogle() {
  return new Promise((resolve, reject) => {
    if (window.google && window.google.accounts) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => resolve(); s.onerror = () => reject(new Error("couldn't reach Google"));
    document.head.append(s);
  });
}
/** A Google sign-in that's still good, asking for one if need be. Resolves to null if they close the question. */
async function signIn() {
  if (token && Date.now() < tokenUntil) return token;
  await loadGoogle();
  return new Promise(resolve => {
    let got = null;
    const $b = openDialog('Sign in to share', () => resolve(got));
    $b.append(el('p', '', `Sharing puts ${S.name} on the page of towns anyone can visit, so it needs to know which town is yours.`));
    const $g = el('div', 'google');
    $b.append($g, el('p', 'meta', "Your name and email address aren't kept or shown anywhere: only the town is."));
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: r => {
        got = token = r.credential;
        try { tokenUntil = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 - 60000; } catch (e) { tokenUntil = Date.now() + 30 * 60000; }
        closeDialog();
      },
    });
    window.google.accounts.id.renderButton($g, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with' });
  });
}

// ---- sharing ----
/** Towns from before names were chosen are all called Critterville: pick a proper one before going on the page. */
async function nameFirst() {
  if (isTownName(S.name)) return true;
  const name = await pickName('First, a name for your town', 'Every town on the towns page has its own name. Pick one for yours (it keeps it from now on).');
  if (!name) return false;
  if (S.townName === S.name) { S.townName = name; setTownName(name); }   // (unless the prankster has been at the sign)
  S.name = name; save();
  return true;
}
/** Say where the town now is, with the link to copy or send. (A fresh click, so the browser allows it.) */
function showLink(url, heading, lede) {
  const $b = openDialog(heading);
  $b.append(el('p', '', lede));
  const row = el('div', 'row'), $in = el('input'), copy = el('button', '', 'copy link');
  $in.value = url; $in.readOnly = true; $in.addEventListener('focus', () => $in.select());
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(url); } catch (e) { $in.focus(); $in.select(); try { document.execCommand('copy'); } catch (e2) { return; } }
    copy.textContent = 'copied!';
  });
  row.append($in, copy);
  if (navigator.share) {
    const send = el('button', '', 'send it…');
    send.addEventListener('click', () => navigator.share({ title: S.name, text: `Come and visit ${S.name} (day ${dayNum()})`, url }).catch(() => {}));
    row.append(send);
  }
  $b.append(row);
}
async function share() {
  const packed = await encodeTown(snapshot());
  if (!GOOGLE_CLIENT_ID) {   // sharing by sign-in isn't set up: the link carries the whole town instead
    return showLink(`${location.origin}${location.pathname}#town=${packed}`, 'A link to your town', "Whoever opens this visits your town as it is right now. (It's a long one: the whole town is inside it.)");
  }
  if (!await nameFirst()) return;
  const who = await signIn();
  if (!who) return;
  const res = await fetch(`${API}/towns`, { method: 'POST', headers: { Authorization: `Bearer ${who}` }, body: await encodeTown(snapshot()) });
  if (res.status === 401) token = null;
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))).error) || `the server said ${res.status}`);
  const { id } = await res.json();
  showLink(linkTo(id), `${S.name} is on the towns page`, 'Anyone can visit it from the towns button, or with this link. They see it as it is right now; share again whenever you want to bring it up to date.');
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
  $lede.textContent = towns.length ? 'Towns other people have shared. Visiting one never changes it, or yours.' : 'Nobody has shared a town yet. Yours could be the first: press share.';
  for (const t of towns) {
    const row = el('div', 'town'), text = el('div'), go = el('button', '', 'visit');
    text.append(el('h4', '', t.name), el('p', '', `Day ${t.day} · ${t.critters} critters · shared ${ago(t.at)}`));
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
  $visiting.querySelector('span').textContent = isTownName(S.name) ? S.name : "a friend's town";
  const $home = $visiting.querySelector('button');
  $home.textContent = hasSave() ? 'back to my town' : 'start my own town';
  $home.addEventListener('click', goHome);
}
function goHome() { history.replaceState(null, '', location.pathname + location.search); location.reload(); }
// A link opened (or pasted, or picked from the towns page) while the page is already running: start again from it.
addEventListener('hashchange', () => { if (hasLink()) location.reload(); });
