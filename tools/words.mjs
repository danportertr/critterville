// Writes server/words.txt: every word the game could ever write into a town.
//
// It reads the game's own source and collects the words in every piece of
// text there (diary lines, names of fish and songs and plays, colours' and
// shapes' names, all of it), plus every critter name. The server only accepts
// a shared town if all the text in it is made of these words (server/safe.mjs),
// so nobody can share a town with writing of their own in the diary.
//
//   node tools/words.mjs          rewrite the list (do this after changing any text in the game)
//   node tools/words.mjs --check  just say whether the list is up to date
import { parse } from 'espree';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAME_A, NAME_B } from '../src/config.js';
import { NAME_COUNT, townName } from '../src/data/townNames.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'server/words.txt');
const files = dir => readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : []; });
const words = new Set();
const take = text => { if (/googleusercontent\.com$/.test(text)) return;   // (the sign-in client ID in config.js is not something a town says)
  for (const w of String(text).toLowerCase().match(/\p{L}+/gu) || []) words.add(w); };
function walk(node) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'Literal' && typeof node.value === 'string') take(node.value);
  if (node.type === 'TemplateElement') take(node.value.cooked);
  if (node.type === 'Property' && node.key.type === 'Identifier' && !node.computed) take(node.key.name);   // labels count too: some are used as text (a doodle's kind, say)
  for (const k in node) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object' && k !== 'loc' && k !== 'range') walk(v);
  }
}
for (const f of files(join(root, 'src'))) walk(parse(readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }));
for (const a of NAME_A) for (const b of NAME_B) take(a + b);   // every critter there could be
for (let n = 0; n < NAME_COUNT; n++) take(townName(n));          // and every town (they turn up in the diary and in play titles)

const text = [...words].sort().join('\n') + '\n';
if (process.argv.includes('--check')) {
  let had = ''; try { had = readFileSync(out, 'utf8'); } catch (e) { /* not made yet */ }
  if (had !== text) { console.error('server/words.txt is out of date: run `npm run words` and commit it.'); process.exit(1); }
  console.log(`ok  the word list is up to date (${words.size} words)`);
} else { writeFileSync(out, text); console.log(`${words.size} words written to server/words.txt`); }
