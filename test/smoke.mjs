// Smoke test: boot the real game with a pretend browser, then fast-forward a
// few brand new towns through several weeks at different screen sizes. It
// fails if anything throws, if a critter ends up somewhere impossible, or if a
// town won't survive being saved and loaded again.
//
//   npm test                     the usual run
//   node test/smoke.mjs 60 7     60 days per town, random seed 7
//
// There's no real canvas or page here: every drawing and DOM call lands on a
// stand-in that accepts anything. So this catches crashes and stuck logic, not
// things that merely look wrong.
const DAYS = +process.argv[2] || 30, SEED = +process.argv[3] || 1;
const SIZES = [[390, 844, 'phone'], [1280, 800, 'laptop'], [820, 1180, 'tablet']];
const STEP = 1 / 30, DAY = 300;

// ---- a pretend browser ----
// One object that can be called, read, written and looped over, and always
// hands back itself (or something harmless).
const fake = new Proxy(function () {}, {
  get(_, k) {
    if (k === Symbol.toPrimitive) return hint => (hint === 'number' ? 0 : '');
    if (k === Symbol.iterator) return function* () {};
    if (k === 'then') return undefined;                 // not a promise
    if (k === 'width' || k === 'height' || k === 'length') return 0;
    if (k === 'toDataURL') return () => 'data:,';
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'hidden') return false;
    return fake;
  },
  set: () => true,
  apply: () => fake,
  construct: () => fake,
});
const listeners = {};
const store = new Map();
Object.assign(globalThis, {
  window: globalThis, document: fake, Audio: fake, AudioContext: fake, Image: fake,
  location: { search: '', href: 'http://localhost/', reload() {} },
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => void store.set(k, String(v)), removeItem: k => void store.delete(k) },
  addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
  removeEventListener() {},
  requestAnimationFrame() {},          // the test drives time itself
  fetch: () => new Promise(() => {}),  // no network
  devicePixelRatio: 2, innerWidth: SIZES[0][0], innerHeight: SIZES[0][1],
});

// The same "random" numbers every run, so a failure can be reproduced.
let seed = SEED;
Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- the real game ----
await import('../src/main.js');
const { S } = await import('../src/state.js');
const { updateWorld } = await import('../src/sim/world.js');
const { render } = await import('../src/draw/render.js');
const { newTown } = await import('../src/world/town.js');
const { save, load, snapshot: snapshotOf } = await import('../src/world/save.js');
const { checkTown } = await import('../server/safe.mjs');
const { forSharing } = await import('../src/share.js');
const WORDS = new Set((await import('node:fs')).readFileSync(new URL('../server/words.txt', import.meta.url), 'utf8').split('\n').filter(Boolean));
const { startDiary } = await import('../src/journal.js');

const day = () => Math.floor(S.clock / DAY) + 1;
function fail(what, err) {
  console.error(`\nFAILED on day ${day()} (${S.W | 0}x${S.H | 0}, seed ${SEED}): ${what}`);
  if (err) console.error(err.stack || err);
  process.exit(1);
}
const about = c => `${c.name} [${c.act}${c.leaving ? ' leaving' : ''}${c.hidden ? ' hidden' : ''}${c.luggage ? ' ' + c.luggage : ''}${c.then ? ' then' : ''}] at ${c.x | 0},${c.y | 0} heading for ${c.tx | 0},${c.ty | 0}${process.env.DEBUG ? ` walkT ${c.walkT} jump ${JSON.stringify(c.jump)} path ${JSON.stringify(c.path)} then ${String(c.then).slice(0, 400)}` : ''}`;
function check() {
  for (const c of S.critters) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) fail(`${c.name} is at ${c.x},${c.y} while doing "${c.act}"`);
    if (c.leaving || c.luggage) continue;   // setting off on a journey, or just back from one: allowed to be off the edge
    if (c.x < -60 || c.x > S.W + 60 || c.y < -60 || c.y > S.H + 60) fail(`left the screen: ${about(c)}`);
  }
  for (const b of [S.ball, ...S.extraBalls]) if (b && !(Number.isFinite(b.x) && Number.isFinite(b.y))) fail('a ball is nowhere');
}

if (!S.critters.length) fail('the game booted without a town');
let total = 0;
for (const [w, h, name] of SIZES) {
  globalThis.innerWidth = w; globalThis.innerHeight = h;
  for (const fn of listeners.resize || []) fn();
  S.visiting = false;   // (the page starts behind its splash screen, where nothing is kept)
  newTown(); startDiary();
  const seen = new Set(), events = new Set(), stuck = new Map(), ballGames = new Set(), crowds = [];
  const lights = [];   // how each set of lights went: the phases it passed through
  let crowd = -1;
  const t0 = Date.now();
  for (let i = 0; i < DAYS * DAY / STEP; i++) {
    S.now += STEP; S.boil = Math.floor(S.now * 5);
    try { updateWorld(STEP); } catch (e) { fail('the simulation threw', e); }
    for (const g of S.ballGames) ballGames.add(g);
    if (i % 15 === 0) {
      try { render(); } catch (e) { fail('drawing threw', e); }
      check();
      for (const c of S.critters) seen.add(c.act);
      if (S.event) events.add(S.event.def.id);
      if (S.lights) { if (S.lights.seed !== lights.cur) { lights.cur = S.lights.seed; lights.push([]); } /* (by seed: loading a save makes a new object) */ const l = lights[lights.length - 1]; if (l[l.length - 1] !== S.lights.phase) l.push(S.lights.phase); }
      // how many turned up to watch each play (the biggest audience it had)
      if (S.theatre && S.theatre.phase === 'show') crowd = Math.max(crowd, S.critters.filter(c => c.act === 'audience').length);
      else if (crowd >= 0) { crowds.push(crowd); crowd = -1; }
    }
    if (i % 900 === 0) {   // every half minute: is anybody doing the same thing in the same place as two days ago?
      for (const c of S.critters) {
        const key = `${c.act}@${c.x | 0},${c.y | 0}`, was = stuck.get(c);
        if (was && was.key === key) { if (S.clock - was.since > 2 * DAY) fail(`stuck for two days: ${about(c)}`); }
        else stuck.set(c, { key, since: S.clock });
      }
    }
    if (i % (5 * DAY / STEP) === 0 && i) {   // every five days: put the town away and get it out again
      const before = { clock: S.clock, critters: S.critters.filter(c => !c.leaving).length, houses: S.houses.length };   // (someone in the middle of moving away isn't saved)
      try { save(); if (!load()) fail('a saved town would not load'); } catch (e) { fail('saving and loading threw', e); }
      if (S.critters.length !== before.critters || S.houses.length !== before.houses) fail(`loading changed the town: ${JSON.stringify(before)} became ${S.critters.length} critters, ${S.houses.length} houses`);
    }
  }
  // Would the server take this town if it were shared? (All its text has to be made of the game's own words.)
  const odd = checkTown(forSharing(snapshotOf()), WORDS);
  if (odd) fail(`the town has ${odd}, which the server would turn away: add the word to the game's text, or run \`npm run words\``);
  if (crowds.length >= 3 && crowds.reduce((a, b) => a + b, 0) / crowds.length < 2.5) fail(`hardly anyone watches the plays (audiences: ${crowds.join(' ')})`);
  for (const l of lights.slice(0, -1)) if (l.join() !== 'up,on,down') fail(`a set of lights went ${l.join(' > ')} instead of up > on > down`);
  total += seen.size;
  console.log(`ok  ${name.padEnd(7)} ${w}x${h}  ${DAYS} days in ${((Date.now() - t0) / 1000).toFixed(1)}s  ${S.critters.length} critters, ${S.houses.length} houses, ${S.plays.length} plays (audiences: ${crowds.join(' ') || 'none'}), ${S.games.length} games invented (${[...ballGames].filter(g => g.named).length} of ${ballGames.size} ball games were one of the town's own), ${seen.size} kinds of activity, events: ${[...events].join(' ') || 'none'}`);
}

// Sharing: pack the last town up the way share does, unpack it, and move in.
{
  const { encodeTown, decodeTown } = await import('../src/share.js');
  const { snapshot, restore } = await import('../src/world/save.js');
  const before = { critters: S.critters.filter(c => !c.leaving).map(c => c.name).join(), houses: S.houses.length, day: Math.floor(S.clock / DAY) };
  const text = await encodeTown(snapshot());
  let ok = false;
  try { ok = restore(await decodeTown(text)); } catch (e) { fail('a shared town would not open', e); }
  if (!ok) fail('a shared town was not usable');
  const after = { critters: S.critters.map(c => c.name).join(), houses: S.houses.length, day: Math.floor(S.clock / DAY) };
  if (JSON.stringify(before) !== JSON.stringify(after)) fail(`the town in the link isn't the one that was shared: ${JSON.stringify(before)} became ${JSON.stringify(after)}`);
  for (let i = 0; i < DAY / STEP; i++) { S.now += STEP; try { updateWorld(STEP); if (i % 15 === 0) render(); } catch (e) { fail('a visited town threw', e); } }
  if (text.length > 150000) fail(`a packed town is ${text.length} characters, which is too big for the server`);
  console.log(`ok  sharing a ${before.day}-day town packs it into ${text.length} characters, and it unpacks and runs`);
}

// Songs: make up a few dozen (every style comes round at least twice) and check that each part of each one makes sense.
{
  const { makeSong, partFor, kindOf } = await import('../src/data/music.js');
  const kinds = new Set();
  S.songs = [];
  for (let i = 0; i < 42; i++) {
    const song = makeSong({ name: 'Tester' });
    S.songs.push(song); kinds.add(kindOf(song));
    const bars = song.beats / song.meter;
    if (bars !== song.chords.length) fail(`“${song.name}” (${kindOf(song)}) has ${song.chords.length} chords for ${bars} bars`);
    let end = 0;
    for (const n of song.melody) { if (n.b < end - 0.01 || n.d <= 0) fail(`“${song.name}” (${kindOf(song)}) has notes on top of each other at beat ${n.b}`); end = n.b + n.d; }
    if (Math.abs(end - song.beats) > 0.01) fail(`“${song.name}” (${kindOf(song)}) ends at beat ${end} of ${song.beats}`);
    for (const role of ['melody', 'harmony', 'bass', 'counter', 'rhythm']) {
      const part = partFor(song, role);
      if (!part.length) fail(`nothing to play for the ${role} of ${kindOf(song)}`);
      for (const n of part) if (!(n.b >= 0 && n.b < song.beats && n.d > 0 && n.vel > 0) || (typeof n.midi === 'number' ? !(n.midi > 20 && n.midi < 110) : !['kick', 'tap', 'shake'].includes(n.midi))) fail(`a bad note in the ${role} of ${kindOf(song)}: ${JSON.stringify(n)}`);
    }
  }
  console.log(`ok  songs   ${S.songs.length} made up, ${kinds.size} kinds: ${[...kinds].map(k => k.replace(/^a /, '')).join(', ')}`);
}
if (total < 30) fail('hardly anything happened, which is suspicious');
console.log('\nAll towns ran without trouble.');
process.exit(0);
