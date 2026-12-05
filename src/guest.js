// When you visit somebody's town, one of your own critters comes too: your
// mayor if you have one, otherwise whoever felt like the walk. They wander
// in from the edge, go round shaking hands, and join in with whatever is
// going on. They're only there for your visit; the town itself isn't changed.
import { S } from './state.js';
import { SAVE_KEY } from './config.js';
import { rand, pick, dist } from './util.js';
import { log } from './ui.js';
import { townName } from './data/townNames.js';
import { hydrate } from './world/town.js';
import { freePoint } from './world/geometry.js';
import { goTo, setAct, say, release } from './sim/core.js';
import { keep } from './events/journeys.js';

/** Bring a critter over from your own saved town, if you have one. Called when a visit begins. */
export function sendGuest() {
  let mine;
  try { mine = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return; }
  if (!mine || !Array.isArray(mine.critters) || !mine.critters.length) return;
  const who = mine.critters.find(c => c.seed === mine.mayor) || pick(mine.critters), from = townName(mine.nameId);
  const side = rand() < 0.5 ? -1 : 1, p = freePoint(30);
  const c = hydrate({ ...keep(who), ribbon: who.ribbon, x: side < 0 ? -30 : S.W + 30, y: p.y, home: -1 });
  Object.assign(c, { guest: true, from, mayorAtHome: who.seed === mine.mayor, friends: {}, knows: {}, met: [] });
  S.critters.push(c);
  goTo(c, p.x, p.y, () => { setAct(c, 'wave', 2); say(c, from === 'Critterville' ? 'hello!' : `hello from ${from}!`, 2.6); });
  log(`${c.name} has come along with you${from === 'Critterville' ? '' : ` from ${from}`}.`);
}

const local = c => !c.guest && !c.hidden && !c.leaving;
// Somebody who can stop for a moment: standing about, or on their way somewhere (they'll set off again afterwards).
const stoppable = c => local(c) && !c.partner && !c.costume && !c.luggage && (c.act === 'idle' || c.act === 'walk');
/** What a guest does, mostly: finds somebody they haven't met yet and shakes their hand. */
export const greet = {
  id: 'greet',
  weight: c => c.guest && S.critters.some(o => stoppable(o) && !c.met.includes(o.seed)) ? 400 : 0,   // (it's what they came for)
  start(c) {
    const o = S.critters.filter(q => stoppable(q) && !c.met.includes(q.seed)).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (!o) return false;
    c.nextWalk = 'skip';
    release(o); o.dir = c.x > o.x ? 1 : -1; setAct(o, 'await', dist(o, c) / 20 + 4);   // they see a stranger coming over, and wait
    goTo(c, o.x + (c.x < o.x ? -48 : 48), o.y, () => {
      if (o.act !== 'await' || dist(o, c) > 90) return;   // they gave up waiting: try somebody else in a moment
      c.met.push(o.seed);
      c.dir = o.x > c.x ? 1 : -1; o.dir = -c.dir;
      setAct(c, 'shake', 2.4); setAct(o, 'shake', 2.4);
      say(c, pick(['hello!', 'pleased to meet you', `I'm ${c.name}`, 'lovely town']), 2);
      setTimeout(() => { if (o.act === 'shake') say(o, pick(['welcome!', 'hi!', `I'm ${o.name}`, 'stay for tea', 'nice to meet you']), 2); }, 700);
    });
  },
  states: {
    await: { mood: 'smile', pose(c, p) { p.hand(p.d, p.d * 24, -58 + Math.sin(p.now * 9) * 4); } },   // a wave, while they wait
    shake: {   // a proper handshake: up, down, up, down
      mood: 'smile',
      finish(c) { c.hopV = 60; },
      pose(c, p) { p.hand(p.d, p.d * 24, -30 + Math.sin(p.now * 11) * 4); p.bob = Math.sin(p.now * 11) * 0.8; },
    },
  },
};
/** Now and then one of the locals notices the guest and waves. */
export const hello = {
  id: 'hello',
  weight: c => !c.guest && S.visiting && S.critters.some(o => o.guest && dist(o, c) < 260) ? 0.9 : 0,
  start(c) { const g = S.critters.find(o => o.guest); if (!g) return false; c.dir = g.x > c.x ? 1 : -1; setAct(c, 'wave', 1.8); if (rand() < 0.5) say(c, pick(['hello!', 'a visitor!', `hi ${g.name}`]), 1.6); },
};
