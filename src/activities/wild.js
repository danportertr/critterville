// What the rain leaves behind. Mushrooms and toadstools come up near the
// trees, and puddles lie about for most of a day. Critters go mushroom
// picking (they know to leave the red spotty ones alone) and jump in the
// puddles until they dry up.
import { S, dayNum } from '../state.js';
import { DAY_LEN } from '../config.js';
import { rand, irand, pick, dist } from '../util.js';
import { log } from '../ui.js';
import { note } from '../journal.js';
import { puff } from '../puffs.js';
import { freePoint, inStream, inEllipse } from '../world/geometry.js';
import { goTo, setAct, say, tick } from '../sim/core.js';

const SHROOM_DAYS = 2.5, PUDDLE_DAYS = 0.8;

/** Called by the rain: something comes up under a tree. */
export function sproutShroom() {
  const trees = S.trees.filter(t => t.grow === undefined);
  if (!trees.length || S.shrooms.length >= 14) return;
  const t = pick(trees), side = rand() < 0.5 ? -1 : 1;
  const m = { x: t.x + side * rand(20, 46) * t.size, y: t.y + rand(2, 16), seed: irand(1e6), kind: rand() < 0.3 ? 'toadstool' : 'mushroom', age: 0 };
  if (m.x < 16 || m.x > S.W - 16 || m.y > S.H - 8 || inStream(m.x, m.y, 6) || S.obs.some(o => inEllipse(m.x, m.y, o, 2))) return;
  S.shrooms.push(m);
}
/** ...and a puddle is left somewhere out in the open. */
export function leavePuddle() {
  if (S.puddles.length >= 5) return;
  const p = freePoint(34);
  if (S.puddles.some(o => dist(o, p) < 90)) return;
  S.puddles.push({ x: p.x, y: p.y, r: rand(24, 36), seed: irand(1e6), age: 0, dry: 0 });
}
/** Called every frame from sim/world.js. */
export function updateWild(dt) {
  for (let i = S.shrooms.length - 1; i >= 0; i--) {
    const m = S.shrooms[i];
    m.age += dt;
    if (m.dying === undefined && m.age > SHROOM_DAYS * DAY_LEN) m.dying = 1;
    if (m.dying !== undefined && (m.dying -= dt / 3) <= 0) S.shrooms.splice(i, 1);
  }
  for (let i = S.puddles.length - 1; i >= 0; i--) {
    const p = S.puddles[i];
    p.age += dt;
    if (!(S.event && S.event.def.id === 'rain' && S.event.t < 55)) p.dry += dt / (PUDDLE_DAYS * DAY_LEN);   // (they don't dry while it's still raining)
    if (p.dry >= 1) S.puddles.splice(i, 1);
  }
}

const ripe = m => m.age > 12 && m.dying === undefined && !m.claimed;
export const forage = {
  id: 'forage',
  weight: () => S.shrooms.some(ripe) ? 2.2 : 0,
  start(c) {
    const m = S.shrooms.filter(ripe).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (!m) return false;
    m.claimed = true; c.cleanup = () => { m.claimed = false; };
    goTo(c, m.x + (c.x < m.x ? -14 : 14), m.y + 2, () => { c.dir = m.x > c.x ? 1 : -1; c.shroom = m; setAct(c, m.kind === 'toadstool' ? 'peer' : 'pick', m.kind === 'toadstool' ? 2.6 : 1.8); });
  },
  states: {
    pick: {   // bent down, tugging it out of the ground
      mood: 'small',
      update(c, dt) { if (!S.shrooms.includes(c.shroom)) return setAct(c, 'idle', 0.5); tick(c, dt); },
      finish(c) {
        const i = S.shrooms.indexOf(c.shroom);
        if (i >= 0) S.shrooms.splice(i, 1);
        c.shroom = null; c.cleanup = null; c.hopV = 70;
        say(c, pick(['a mushroom!', 'got one', 'for supper', 'mmm']), 1.5);
        if (S.foraged !== dayNum()) { S.foraged = dayNum(); note(`${c.name} went mushroom picking.`); } else log(`${c.name} found another mushroom.`);
      },
      pose(c, p) { p.bob = -7 - Math.sin(p.now * 7) * 1.2; p.hand(p.d, p.d * 15, -9); },
    },
    peer: {   // a toadstool: look, don't touch
      mood: 'small',
      update(c, dt) { if (!S.shrooms.includes(c.shroom)) return setAct(c, 'idle', 0.5); tick(c, dt); },
      finish(c) { if (c.shroom) c.shroom.claimed = false; c.shroom = null; c.cleanup = null; say(c, pick(['not that one', 'spotty!', 'ooh', "don't eat it"]), 1.6); },
      pose(c, p) { p.bob = -3; p.rock = Math.sin(p.now * 2) * 0.05; p.mouth = 'oh'; },
    },
  },
};

const wet = p => p.dry < 0.7 && p.age > 5;
export const splash = {
  id: 'splash',
  weight: () => S.puddles.some(wet) ? 2.6 : 0,
  start(c) {
    const p = pick(S.puddles.filter(wet));
    if (!p) return false;
    c.nextWalk = 'skip';
    goTo(c, p.x + rand(-6, 6), p.y + rand(-2, 2), () => { c.puddle = p; c.jumpT = 0; setAct(c, 'splash', rand(3.2, 5.5)); say(c, pick(['splash!', 'wheee', 'puddle!']), 1.3); });
  },
  states: {
    splash: {
      mood: 'smile',
      update(c, dt) {
        if (!S.puddles.includes(c.puddle)) return setAct(c, 'idle', 0.5);
        if ((c.jumpT -= dt) <= 0) {   // down with a splash, and up again
          c.jumpT = 0.62; c.hopV = 150;
          puff('water', c.x, c.y - 2);
          c.puddle.dry = Math.min(0.98, c.puddle.dry + 0.012);   // (some of it ends up outside the puddle)
        }
        tick(c, dt);
      },
      finish(c) { c.puddle = null; if (rand() < 0.3) log(`${c.name} jumped in a puddle.`); },
      pose(c, p) { const up = Math.sin(p.now * 10); p.hl = [-26, -34 + up * 3]; p.hr = [26, -34 - up * 3]; },
    },
  },
};
