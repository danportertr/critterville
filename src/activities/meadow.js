// More of the meadow: small things the critters make, grow, find and look
// after. Each one is modest by itself; together they give an ordinary day
// more in it.
//
//   the well        dug and built over a few sessions; then water gets fetched
//   the beehive     woven and set up; bees come, and now and then there's honey
//   the vegetables  a patch of earth with pumpkins, turnips, radishes, carrots
//   brambles        bushes that turn up by themselves, with berries to pick
//   acorns          drop under the trees, and get collected
//   a bird's nest   built in a tree by a bird; eggs, then chicks, then gone
//   chalk doodles   drawn on the ground; the rain washes them away
//   clover          somebody is always looking for one with four leaves
//   lanterns        hung outside finished houses, alight from dusk
import { S, dayNum, built, isNight, phase } from '../state.js';
import { DAY_LEN } from '../config.js';
import { rand, irand, pick, dist, hs } from '../util.js';
import { log } from '../ui.js';
import { note } from '../journal.js';
import { puff } from '../puffs.js';
import { news, nearby } from '../talk.js';
import { findSpot, freePoint, rebuildObs, inStream, inEllipse } from '../world/geometry.js';
import { goTo, setAct, say, tick } from '../sim/core.js';
import { box, blob } from '../draw/primitives.js';
import { nestAt, lanternAt, DOODLE_KINDS } from '../draw/meadow.js';
import { harvested, maybePlantAcorn } from './chain.js';

const VEG = ['pumpkin', 'turnip', 'radish', 'carrot'], SLOTS = [-30, -10, 10, 30].flatMap(dx => [-7, 9].map(dy => [dx, dy]));
const face = (c, o) => { c.dir = o.x > c.x ? 1 : -1; };
const onceADay = (key, yes, no) => { if (S[key] !== dayNum()) { S[key] = dayNum(); yes(); } else if (no) no(); };
const crouch = (c, p) => { p.bob = -7 - Math.sin(p.now * 7) * 1.2; p.hand(p.d, p.d * 15, -9); };

// ---- the well ----
export const well = {
  id: 'well',
  weight: () => S.well ? (S.well.progress < 1 ? 2.2 : 0) : (dayNum() >= 3 && S.houses.some(built) ? 0.7 : 0),
  start(c) {
    if (!S.well) {
      const p = findSpot(30, 22, 0);
      S.well = { kind: 'well', x: p.x, y: p.y, seed: irand(1e6), progress: 0 };
      rebuildObs(); note(`${c.name} has started digging a well.`);
    }
    const w = S.well;
    goTo(c, w.x + (c.x < w.x ? -26 : 26), w.y + 4, () => { face(c, w); c.strikeT = 0.4; setAct(c, 'wellwork', rand(4, 6)); });
  },
  states: {
    wellwork: {
      mood: 'small',
      update(c, dt) {
        const w = S.well;
        if (!w || w.progress >= 1) return setAct(c, 'idle', 0.5);
        w.progress = Math.min(1, w.progress + dt / 38);
        if ((c.strikeT -= dt) <= 0) { c.strikeT = rand(0.5, 0.9); puff(w.progress < 0.3 ? 'dirt' : 'chips', w.x, w.y - 10, c.x < w.x ? 1 : -1); }
        if (w.progress >= 1) { note('The well is finished. The water is very cold.'); news('the well is finished', nearby(w)); }
        tick(c, dt);
      },
      pose(c, p) { const k = Math.sin(p.now * 9); p.bob = -3 + k; p.hand(p.d, p.d * 20, -24 + k * 8); },
    },
  },
};
const bucket = (c, p) => box([[p.HR[0] - 5, p.HR[1] + 1], [p.HR[0] + 5, p.HR[1] + 1], [p.HR[0] + 4, p.HR[1] + 10], [p.HR[0] - 4, p.HR[1] + 10]], '#b9bcc8', c.seed + 50, 0.3, 2);
/** Fetch a bucket of water: for the vegetables if there are any, otherwise just for a drink. */
export const water = {
  id: 'water',
  weight: () => built(S.well) ? (S.veg.some(v => v.age < v.ripe) ? 1.3 : 0.35) : 0,
  start(c) {
    const w = S.well;
    goTo(c, w.x + 24, w.y + 4, () => { c.dir = -1; setAct(c, 'crank', 2.6); });
  },
  states: {
    crank: {   // winding the bucket up
      mood: 'small',
      update(c, dt) { if (S.well) S.well.crank = 0.3; tick(c, dt); },
      finish(c) {
        const v = S.veg.filter(o => o.age < o.ripe).sort((a, b) => (a.watered || 0) - (b.watered || 0))[0];
        if (!v) return void say(c, pick(['cold!', 'ahh', 'brr, lovely']), 1.5);
        c.carry = bucket;
        goTo(c, v.x + 12, v.y + 4, () => { c.carry = null; c.dir = -1; c.pouring = v; setAct(c, 'pour', 1.8); });
      },
      pose(c, p) { const a = p.now * 7; p.hand(-1, -6 + Math.cos(a) * 5, -34 + Math.sin(a) * 5); },
    },
    pour: {
      mood: 'smile',
      update(c, dt) { if (rand() < dt * 6) puff('water', c.x - 12, c.y - 12); tick(c, dt); },
      finish(c) { if (c.pouring) c.pouring.watered = S.clock + DAY_LEN * 0.6; c.pouring = null; },
      pose(c, p) { p.hand(-1, -16, -18); p.hand(1, -6, -26); },
      props(c, p) { box([[p.HL[0] - 6, p.HL[1] - 2], [p.HL[0] + 3, p.HL[1] - 6], [p.HL[0] + 7, p.HL[1] + 2], [p.HL[0] - 2, p.HL[1] + 6]], '#b9bcc8', c.seed + 50, 0.3, 2); },
    },
  },
};

// ---- the beehive ----
export const hive = {
  id: 'hive',
  weight: () => S.hive ? (S.hive.progress < 1 ? 2 : S.hive.honey >= 1 && !isNight() ? 1.4 : 0) : (dayNum() >= 5 && S.flowers.length >= 6 && S.houses.some(built) ? 0.5 : 0),
  start(c) {
    if (!S.hive) {
      const p = findSpot(20, 22, 0);
      S.hive = { kind: 'hive', x: p.x, y: p.y, seed: irand(1e6), progress: 0, honey: 0 };
      rebuildObs(); note(`${c.name} is making a beehive.`);
    }
    const h = S.hive;
    goTo(c, h.x + (c.x < h.x ? -22 : 22), h.y + 4, () => { face(c, h); setAct(c, h.progress < 1 ? 'weave' : 'honey', h.progress < 1 ? rand(4, 6) : 3); });
  },
  states: {
    weave: {
      mood: 'small',
      update(c, dt) {
        const h = S.hive;
        if (!h || h.progress >= 1) return setAct(c, 'idle', 0.5);
        h.progress = Math.min(1, h.progress + dt / 16);
        if (h.progress >= 1) note('The beehive is ready, and the bees have found it already.');
        tick(c, dt);
      },
      pose(c, p) { const k = Math.sin(p.now * 8); p.hand(p.d, p.d * 16 + k * 2, -22); p.hand(-p.d, p.d * 10 - k * 2, -26); },
    },
    honey: {   // carefully, carefully
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        if (!S.hive) return;
        S.hive.honey = 0; c.hopV = 90; S.honeyJar = 3;   // a jar of it, for the crumpets
        say(c, rand() < 0.3 ? pick(['ow!', 'ouch! worth it']) : pick(['honey!', 'mmm', 'sticky']), 1.6);
        onceADay('honeyDay', () => note(`${c.name} collected honey from the hive.`), () => log(`${c.name} got some honey.`));
      },
      pose(c, p) { p.bob = -2; p.hand(p.d, p.d * 17, -18 + Math.sin(p.now * 3)); },
    },
  },
};

// ---- vegetables ----
export const veg = {
  id: 'veg',
  weight: () => S.veg.some(v => v.age >= v.ripe && !v.claimed) ? 2 : S.patch ? (S.veg.length < SLOTS.length ? 0.9 : 0) : (dayNum() >= 2 && built(S.fire) ? 0.6 : 0),
  start(c) {
    if (!S.patch) {
      const p = findSpot(54, 24, 0);
      S.patch = { x: p.x, y: p.y, seed: irand(1e6) };
      note(`${c.name} dug over a patch of earth for vegetables.`);
    }
    const ripe = S.veg.filter(v => v.age >= v.ripe && !v.claimed).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (ripe) {
      ripe.claimed = true; c.cleanup = () => { ripe.claimed = false; ripe.tug = false; };
      return void goTo(c, ripe.x + 12, ripe.y + 3, () => { c.dir = -1; c.pulling = ripe; ripe.tug = true; setAct(c, 'tug', 2.4); });
    }
    const free = SLOTS.map((s, i) => i).filter(i => !S.veg.some(v => v.slot === i));
    if (!free.length) return false;
    const slot = pick(free), [dx, dy] = SLOTS[slot];
    goTo(c, S.patch.x + dx + 12, S.patch.y + dy + 3, () => { c.dir = -1; c.sowing = slot; setAct(c, 'sow', 2.4); });
  },
  states: {
    sow: {
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        if (!S.patch || S.veg.some(v => v.slot === c.sowing)) return;
        const [dx, dy] = SLOTS[c.sowing], seed = irand(1e6), kind = pick(VEG);
        S.veg.push({ slot: c.sowing, kind, x: S.patch.x + dx, y: S.patch.y + dy, seed, age: 0, ripe: DAY_LEN * rand(1.6, 2.4), giant: kind === 'pumpkin' && hs(seed, 7) < 0.15 });
        if (rand() < 0.25) log(`${c.name} sowed some seeds.`);
      },
      pose: crouch,
    },
    tug: {   // it doesn't want to come out
      mood: 'small',
      update(c, dt) { if (!S.veg.includes(c.pulling)) return setAct(c, 'idle', 0.5); tick(c, dt); },
      finish(c) {
        const v = c.pulling, i = S.veg.indexOf(v);
        if (i >= 0) S.veg.splice(i, 1);
        c.pulling = null; c.cleanup = null; c.hopV = 120; puff('dirt', v.x, v.y - 4);
        say(c, v.giant ? 'look at the size of it!' : `a ${v.kind}!`, 1.8);
        if (v.giant) { note(`${c.name} grew an enormous pumpkin.`); news('an enormous pumpkin!', nearby(c)); return harvested(c, v); }
        harvested(c, v);
        onceADay('vegDay', () => note(`${c.name} pulled up a ${v.kind} from the vegetable patch.`), () => log(`${c.name} pulled up a ${v.kind}.`));
      },
      pose(c, p) { const k = Math.sin(p.now * 12); p.bob = -5 + k; p.rock = -0.08 + k * 0.03; p.hand(-1, -14, -8); p.hand(1, -9, -10); },
    },
  },
};

// ---- brambles ----
export const berries = {
  id: 'berries',
  weight: () => S.brambles.some(b => b.berries >= 1 && !b.claimed) ? 1.5 : 0,
  start(c) {
    const b = S.brambles.filter(o => o.berries >= 1 && !o.claimed).sort((p, q) => dist(p, c) - dist(q, c))[0];
    if (!b) return false;
    b.claimed = true; c.cleanup = () => { b.claimed = false; };
    goTo(c, b.x + (c.x < b.x ? -24 : 24), b.y + 3, () => { face(c, b); c.bush = b; setAct(c, 'berrying', rand(3, 4.5)); });
  },
  states: {
    berrying: {
      mood: 'smile',
      update(c, dt) { if (c.bush) c.bush.berries = Math.max(0, c.bush.berries - dt / 4); tick(c, dt); },
      finish(c) {
        if (c.bush) c.bush.claimed = false;
        c.bush = null; c.cleanup = null; c.stained = S.clock + 150;   // it shows
        say(c, pick(['blackberries!', 'mmm', 'one for me...', 'purple fingers']), 1.6);
        onceADay('berryDay', () => note(`${c.name} went blackberrying and came back purple round the mouth.`));
      },
      pose(c, p) { const k = Math.sin(p.now * 6); p.hand(p.d, p.d * 18, -22 + k * 5); if (k > 0.6) p.mouth = 'oh'; },
    },
  },
};

// ---- acorns ----
export const acorns = {
  id: 'acorns',
  weight: () => S.acorns.some(a => a.dying === undefined && !a.claimed) ? 0.9 : 0,
  start(c) {
    const a = S.acorns.filter(o => o.dying === undefined && !o.claimed).sort((p, q) => dist(p, c) - dist(q, c))[0];
    if (!a) return false;
    a.claimed = true; c.cleanup = () => { a.claimed = false; };
    goTo(c, a.x + (c.x < a.x ? -12 : 12), a.y + 2, () => { face(c, a); c.acorn = a; setAct(c, 'acorn', 1.4); });
  },
  states: {
    acorn: {
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        const i = S.acorns.indexOf(c.acorn);
        if (i >= 0) S.acorns.splice(i, 1);
        c.acorn = null; c.cleanup = null;
        if (maybePlantAcorn(c)) { say(c, 'I know just the spot', 1.6); return true; }   // (off to plant it: still busy)
        say(c, pick(['an acorn', 'for my collection', 'a good one']), 1.4);
        if (rand() < 0.2) log(`${c.name} is collecting acorns.`);
      },
      pose: crouch,
    },
  },
};

// ---- the nest ----
export const nestWatch = {
  id: 'nest',
  weight: () => S.nest && (S.nest.stage === 'eggs' || S.nest.stage === 'chicks') && !isNight() ? 0.8 : 0,
  start(c) {
    const at = nestAt(S.nest);
    if (!at) return false;
    goTo(c, at.t.x + (c.x < at.t.x ? -40 : 40), at.t.y + 10, () => { face(c, at.t); setAct(c, 'birdwatch', rand(4, 7)); say(c, S.nest && S.nest.stage === 'chicks' ? pick(['cheep cheep', 'so hungry!', 'three of them']) : pick(['eggs!', 'shh', 'three eggs']), 1.6); });
  },
  states: { birdwatch: { mood: 'smile', pose(c, p) { p.bob = 1; p.hand(p.d, p.d * 9, -62); } } },   // a hand up to shade the eyes
};

// ---- chalk ----
export const doodle = {
  id: 'doodle',
  weight: () => S.doodles.length < 4 && !isNight() && !(S.event && S.event.def.id === 'rain') ? 0.55 : 0,
  start(c) {
    const p = freePoint(30);
    if (S.doodles.some(d => dist(d, p) < 70) || (S.patch && dist(S.patch, p) < 70)) return false;
    goTo(c, p.x + 16, p.y + 2, () => { c.dir = -1; c.drawing = { x: p.x, y: p.y, seed: irand(1e6), kind: pick(DOODLE_KINDS), age: 0, done: 0, by: c.name }; S.doodles.push(c.drawing); setAct(c, 'chalk', rand(4, 6)); });
  },
  states: {
    chalk: {
      mood: 'small',
      update(c, dt) { const d = c.drawing; if (!d || !S.doodles.includes(d)) return setAct(c, 'idle', 0.5); d.done = Math.min(1, d.done + dt / 4); tick(c, dt); },
      finish(c) { if (c.drawing) c.drawing.done = 1; c.drawing = null; if (rand() < 0.35) log(`${c.name} drew on the ground with chalk.`); },
      pose(c, p) { p.bob = -7; p.hand(-1, -16 + Math.sin(p.now * 9) * 5, -8 + Math.cos(p.now * 7) * 2); },
    },
  },
};

// ---- clover ----
export const clover = {
  id: 'clover',
  weight: () => S.sprigs && S.sprigs.some(s => s.kind === 'clover') ? 0.45 : 0,
  start(c) {
    const s = pick(S.sprigs.filter(o => o.kind === 'clover'));
    if (!s) return false;
    goTo(c, s.x + 14, s.y + 2, () => { c.dir = -1; setAct(c, 'searching', rand(3, 5)); });
  },
  states: {
    searching: {
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        if (rand() > 0.07) return void (rand() < 0.4 && say(c, pick(['three... three... three', 'not this one', 'hmm']), 1.6));
        c.hopV = 170; say(c, 'four leaves!!', 2.2);
        note(`${c.name} found a four-leaf clover.`); news(`${c.name} found a four-leaf clover`, nearby(c, 400));
      },
      pose: crouch,
    },
  },
};

// ---- lanterns ----
export const lantern = {
  id: 'lantern',
  weight: () => S.houses.some(h => built(h) && !h.lantern) && phase() > 0.3 ? 0.6 : 0,
  start(c) {
    const h = S.houses.find(o => built(o) && !o.lantern), p = lanternAt(h);
    goTo(c, p.x + 14, p.y + 4, () => { c.dir = -1; c.house = h; setAct(c, 'lanterning', 2.8); });
  },
  states: {
    lanterning: {
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) { const h = c.house; c.house = null; if (!h || h.lantern) return; h.lantern = true; c.hopV = 70; note(`${c.name} put up a lantern outside one of the houses.`); },
      pose(c, p) { p.bob = 2; p.hand(-1, -12, -44 + Math.sin(p.now * 8) * 2); },
      props(c, p) { blob(p.HL[0], p.HL[1] - 2, 4, 5, '#e8eef5', c.seed + 51, 7, 0.05, 0.2, 2); },
    },
  },
};

export const MEADOW = [well, water, hive, veg, berries, acorns, nestWatch, doodle, clover, lantern];

/** The rain rubs out whatever has been chalked on the ground. */
export function washDoodles() { for (const d of S.doodles) if (d.dying === undefined) d.dying = 1; }

let slow = 0;
/** Called every frame from sim/world.js: the things that happen by themselves. */
export function updateMeadow(dt) {
  if (S.well && S.well.crank > 0) S.well.crank -= dt;
  if (built(S.hive)) S.hive.honey = Math.min(1, S.hive.honey + dt / (DAY_LEN * 1.2));
  for (const v of S.veg) v.age += dt * (v.watered > S.clock ? 1.7 : 1);
  for (const b of S.brambles) if (!b.claimed) b.berries = Math.min(1, b.berries + dt / (DAY_LEN * 1.1));
  for (const list of [S.acorns, S.doodles]) for (let i = list.length - 1; i >= 0; i--) {
    const o = list[i];
    o.age += dt;
    if (o.dying === undefined && o.age > DAY_LEN * 2) o.dying = 1;
    if (o.dying !== undefined && (o.dying -= dt / 4) <= 0) list.splice(i, 1);
  }
  const n = S.nest;
  if (n) {
    const days = (S.clock - n.since) / DAY_LEN;
    if (!S.trees[n.tree]) S.nest = null;
    else if (n.stage === 'building' && days > 0.5) { n.stage = 'eggs'; n.since = S.clock; note('There are three eggs in the nest.'); }
    else if (n.stage === 'eggs' && days > 1.5) { n.stage = 'chicks'; n.since = S.clock; note('The eggs have hatched! Three chicks, all shouting.'); news('the eggs hatched!', nearby(nestAt(n), 400)); }
    else if (n.stage === 'chicks' && days > 2) { n.stage = 'flown'; n.since = S.clock; note('The young birds have flown the nest.'); }
    else if (n.stage === 'flown' && days > 3) S.nest = null;
  }
  if ((slow -= dt) > 0) return;
  slow = 20;   // every so often: does anything new turn up?
  const grown = S.trees.map((t, i) => [t, i]).filter(([t]) => t.grow === undefined && !t.topiary);
  if (!S.nest && dayNum() >= 4 && grown.length && rand() < 0.04 && !isNight()) {
    S.nest = { tree: pick(grown)[1], seed: irand(1e6), stage: 'building', since: S.clock };
    note('A bird is building a nest in one of the trees.');
  }
  if (S.brambles.length < 2 && dayNum() >= 2 && rand() < 0.05) {
    const p = findSpot(26, 20, 0);
    S.brambles.push({ x: p.x, y: p.y, seed: irand(1e6), berries: 0.2 });
    rebuildObs(); note('A bramble has come up at the edge of the meadow.');
  }
  if (S.acorns.length < 5 && grown.length && rand() < 0.25) {
    const [t] = pick(grown), a = { x: t.x + rand(-34, 34) * t.size, y: t.y + rand(3, 15), seed: irand(1e6), age: 0 };
    if (a.x > 12 && a.x < S.W - 12 && a.y < S.H - 6 && !inStream(a.x, a.y, 4) && !S.obs.some(o => inEllipse(a.x, a.y, o, 1))) S.acorns.push(a);
  }
}
