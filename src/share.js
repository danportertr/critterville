// Sharing: "share" makes a link with the whole town packed into it (after the
// #), so there's no server involved and nothing is uploaded anywhere. Whoever
// opens the link visits a copy of the town as it was at that moment, which
// then carries on by itself while they watch. Their own town is left alone.
import { S, dayNum } from './state.js';
import { snapshot, hasSave } from './world/save.js';
import { log } from './ui.js';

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

const linked = () => typeof location.hash === 'string' && (/[#&]town=([\w-]+)/.exec(location.hash) || [])[1];
/** Did this page open from somebody's share link? */
export const hasLink = () => !!linked();
/** The town in the link, or null if it can't be read. */
export async function readLink() {
  try { return await decodeTown(linked()); } catch (e) { return null; }
}

const $share = document.getElementById('share-btn'), $visiting = document.getElementById('visiting');
const can = typeof CompressionStream === 'function';
if ($share) {
  $share.hidden = !can;
  $share.addEventListener('click', async () => {
    try {
      const url = `${location.origin}${location.pathname}#town=${await encodeTown(snapshot())}`;
      if (navigator.share) {
        try { await navigator.share({ title: S.townName, text: `Come and visit my town (day ${dayNum()})`, url }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }   // closed the share sheet: fine. Anything else: fall back to copying
      }
      await navigator.clipboard.writeText(url);
      log('A link to your town has been copied. Paste it into a message.');
    } catch (e) { log("Couldn't make a link here, sorry."); }
  });
}
/** Show that this is somebody else's town, with a way home. */
export function showVisiting() {
  if (!$visiting) return;
  $visiting.hidden = false;
  document.body.classList.add('visiting');
  const $home = $visiting.querySelector('button');
  $home.textContent = hasSave() ? 'back to my town' : 'start my own town';
  $home.addEventListener('click', goHome);
}
function goHome() { history.replaceState(null, '', location.pathname); location.reload(); }
// A link opened (or pasted) while the page is already running: start again from it.
addEventListener('hashchange', () => { if (hasLink()) location.reload(); });
