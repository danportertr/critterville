// Is all the writing in a town the game's own?
//
// A shared town is data that came from somebody's browser, so it could have
// been edited on the way. Everything a visitor might read (the diary, names
// of critters, songs, plays, games) is text inside it. This goes through the
// whole town and checks that every piece of text is made only of words from
// server/words.txt, the list of every word the game itself can write (made by
// tools/words.mjs). Numbers and ordinary punctuation are fine; anything else,
// a single unknown word, a link, a symbol, and the town is turned away.
const COLOUR = /^#[0-9a-f]{3,8}$/i;
const ALLOWED = /^[\p{L}\p{N}\s.,!?'’‘“”":;()\-–—…♪♫♥·%&/+*#=~]*$/u;
const MAX_TEXT = 400, MAX_NODES = 60000, MAX_DEPTH = 12;

/**
 * Returns null if the town is fine, or a short description of the first thing
 * that isn't. `words` is a Set of lower-case words.
 */
export function unsafeText(town, words) {
  let nodes = 0;
  const bad = (value, depth) => {
    if (++nodes > MAX_NODES) return 'too much in it';
    if (depth > MAX_DEPTH) return 'nested too deep';
    if (typeof value === 'string') {
      if (value.length > MAX_TEXT) return `a very long piece of text (${value.length} characters)`;
      if (COLOUR.test(value)) return null;
      if (!ALLOWED.test(value)) return `text with a character the game never writes: ${JSON.stringify(value.slice(0, 60))}`;
      for (const w of value.toLowerCase().match(/\p{L}+/gu) || []) if (!words.has(w)) return `a word the game never writes, “${w}”, in ${JSON.stringify(value.slice(0, 60))}`;
      return null;
    }
    if (value === null || typeof value === 'number' || typeof value === 'boolean') return null;
    if (Array.isArray(value)) { for (const v of value) { const b = bad(v, depth + 1); if (b) return b; } return null; }
    if (typeof value === 'object') {
      for (const k of Object.keys(value)) {
        if (k.length > 40 || !/^[\w$-]+$/.test(k)) return `an odd label: ${JSON.stringify(k.slice(0, 40))}`;
        const b = bad(value[k], depth + 1); if (b) return b;
      }
      return null;
    }
    return 'something that is not data';
  };
  return bad(town, 0);
}

// ---- is this a plausible town at all? ----
// The parts a town is made of. Anything else at the top level, and it isn't one of ours.
const PARTS = new Set(('v W H clock journal pond stream tank nextEvent away nameId silly mayor pranked songs songId well hive patch kettleDay teaHerb flour honeyJar larder soupDay jack mill burrow veg brambles acorns nest doodles shrooms puddles ' +
  'plays games lights theatre news newsId mail rumour lostHat cairns monument recent lastCart visitor hammocks stones rings ducks bridge pool fire swing houses trees flowers arts ball critters').split(' '));
// The most there can sensibly be of each kind of thing (a real town has far fewer).
const MOST = { critters: 14, away: 6, houses: 8, trees: 30, flowers: 160, arts: 40, songs: 12, games: 8, stones: 30, rings: 12, cairns: 12, hammocks: 6, veg: 12, brambles: 6, acorns: 12, doodles: 10, shrooms: 30, puddles: 10 };
const HEX = /^#[0-9a-f]{6}$/i, CRITTER = /^[A-Z][a-z]{1,8}$/;

/**
 * Everything the server asks of a shared town before keeping it. Returns null
 * if it's fine, or a short description of what's wrong. This is deliberately
 * strict: a town made by the game passes easily (the tests run whole simulated
 * towns through it), and anything else has little room to hide.
 */
export function checkTown(d, words) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return 'something that is not a town';
  for (const k of Object.keys(d)) if (!PARTS.has(k)) return `a part towns don't have: ${JSON.stringify(k.slice(0, 30))}`;
  if (!(d.W >= 200 && d.W <= 6000 && d.H >= 200 && d.H <= 6000)) return 'an impossible size';
  if (!(d.clock >= 0 && d.clock < 3e7)) return 'an impossible age';   // (that's about 270 years of leaving it running)
  for (const [k, most] of Object.entries(MOST)) {
    if (d[k] == null) continue;
    if (!Array.isArray(d[k])) return `${k} that isn't a list`;
    if (d[k].length > most) return `too many ${k} (${d[k].length})`;
  }
  if (!Array.isArray(d.critters) || !d.critters.length) return 'nobody living in it';
  for (const c of [...d.critters, ...(d.away || []).map(a => a && a.who)]) {
    if (!c || typeof c !== 'object') return 'a critter that is not a critter';
    if (typeof c.name !== 'string' || !CRITTER.test(c.name)) return 'a critter with an odd name';
    if (!Number.isInteger(c.seed) || !HEX.test(c.head) || !HEX.test(c.body) || !(c.size > 0.4 && c.size < 1.6)) return `a critter (${c.name}) that doesn't add up`;
  }
  if (d.journal && ((d.journal.diary && d.journal.diary.length) || Object.keys(d.journal.fish || {}).length || Object.keys(d.journal.sky || {}).length)) return 'its journal (that stays at home)';
  for (const k of ['plays', 'news', 'mail']) if (d[k] && d[k].length) return `its ${k} (those stay at home)`;
  for (const s of d.songs || []) if (!s || !Array.isArray(s.melody) || s.melody.length > 240) return 'a song that goes on too long';
  // every number anywhere has to be an ordinary one, and nothing may be absurdly far off the edge of the town
  let odd = null;
  const far = Math.max(d.W, d.H) + 400;
  (function walk(v, key) {
    if (odd) return;
    if (typeof v === 'number') {
      if (!Number.isFinite(v) || Math.abs(v) > 1e8) odd = 'a number that is not a sensible number';
      else if ((key === 'x' || key === 'y') && Math.abs(v) > far) odd = 'something a very long way outside the town';
    } else if (Array.isArray(v)) { if (v.length > 400) odd = 'a very long list'; else for (const o of v) walk(o, key); }
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], k);
  })(d);
  return odd || unsafeText(d, words);
}
