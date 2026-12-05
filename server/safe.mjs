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
