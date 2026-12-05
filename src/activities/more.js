// The rest of the things borrowed from the town names:
//
//   the windmill    a big build, late on; its sails turn faster in a wind
//   a squirrel      comes down a tree for the acorns
//   a burrow        with a rabbit in it, who looks out when it's quiet
//   toasting        crumpets, muffins and the like, on a stick over the fire
//   herbs           a pot by the door of each house, picked for the tea
//   ribbons         sewn by one critter for a friend, and worn from then on
//   gates           one at the end of each house's path
import { S, dayNum, built, isNight, isEvening } from '../state.js';
import { PETALS } from '../config.js';
import { rand, irand, pick, dist, clamp, TAU } from '../util.js';
import { log } from '../ui.js';
import { note } from '../journal.js';
import { puff } from '../puffs.js';
import { news, nearby, bestFriend } from '../talk.js';
import { findSpot, rebuildObs } from '../world/geometry.js';
import { goTo, setAct, say, tick, isFree } from '../sim/core.js';
import { line, blob } from '../draw/primitives.js';
import { herbsAt, gateAt } from '../draw/meadow.js';
import { herbPicked } from './tea.js';
import { tonightsTreat } from './chain.js';

const face = (c, o) => { c.dir = o.x > c.x ? 1 : -1; };
const onceADay = (key, yes, no) => { if (S[key] !== dayNum()) { S[key] = dayNum(); yes(); } else if (no) no(); };

export const mill = {
  id: 'mill',
  weight: () => S.mill ? (S.mill.progress < 1 ? 1.8 : 0) : (dayNum() >= 8 && built(S.well) && S.houses.filter(built).length >= 2 ? 0.4 : 0),
  start(c) {
    if (!S.mill) {
      const p = findSpot(40, 60, 46);
      S.mill = { kind: 'mill', x: p.x, y: p.y, seed: irand(1e6), progress: 0, spin: 0 };
      rebuildObs(); note('The critters have decided the town needs a windmill.');
    }
    const m = S.mill;
    goTo(c, m.x + (c.x < m.x ? -34 : 34), m.y + 5, () => { face(c, m); c.strikeT = 0.4; setAct(c, 'millwork', rand(5, 8)); });
  },
  states: {
    millwork: {
      mood: 'small',
      update(c, dt) {
        const m = S.mill;
        if (!m || m.progress >= 1) return setAct(c, 'idle', 0.5);
        m.progress = Math.min(1, m.progress + dt / 110);
        if ((c.strikeT -= dt) <= 0) { c.strikeT = rand(0.5, 0.9); puff(m.progress < 0.7 ? 'chips' : 'sawdust', m.x + rand(-14, 14), m.y - 20 - m.progress * 50); }
        if (m.progress >= 1) { note('The windmill is finished. Its sails are turning.'); news('the windmill is finished!', nearby(m, 500)); }
        tick(c, dt);
      },
      pose(c, p) { const k = Math.sin(p.now * 9); p.bob = -2 + k; p.hand(p.d, p.d * 20, -30 + k * 9); },
    },
  },
};

export const toast = {
  id: 'toast',
  weight: () => built(S.fire) && isEvening() && (!built(S.mill) || (S.flour || 0) >= 0.5) ? 1.6 : 0,   // (once there's a mill, no flour means nothing to toast)
  start(c) {
    const f = S.fire, side = c.x < f.x ? -1 : 1;
    goTo(c, f.x + side * 40, f.y + 12, () => { face(c, f); c.treat = tonightsTreat(c); if (!c.treat) return void say(c, 'no flour left', 1.6); setAct(c, 'toasting', rand(5, 7)); });
  },
  states: {
    toasting: {
      mood: 'smile',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        const t = c.treat || { what: 'a crumpet' };
        say(c, pick(['done!', 'golden', `${t.what}!`, 'who wants one?']), 1.6); c.hopV = 60;
        onceADay('toastDay', () => note(t.real ? `${c.name} toasted ${t.what} over the fire, made with flour from the windmill${t.honey ? ' and spread with honey from the hive' : ''}.` : `${c.name} toasted ${t.what} over the fire, and there was enough to go round.`));
      },
      pose(c, p) { p.hand(p.d, p.d * 22, -22 + Math.sin(p.now * 2)); },
      over(c, p) { const [x, y] = p.HD; line([[x, y], [x + p.d * 20, y - 2]], c.seed + 60, 2, '#8a5a34', 0.2); blob(x + p.d * 22, y - 2, 4.5, 3.2, '#e9c27a', c.seed + 61, 7, 0.05, 0.2, 2); },
    },
  },
};

const set = (flag, at, verb, wait) => ({   // a critter adds something to a finished house that hasn't got one yet
  weight: () => S.houses.some(h => built(h) && !h[flag]) && dayNum() >= wait ? 0.5 : 0,
  start(c) {
    const h = S.houses.find(o => built(o) && !o[flag]), p = at(h);
    goTo(c, p.x + 14, p.y + 3, () => { c.dir = -1; c.house = h; setAct(c, `${flag}ing`, 3); });
  },
  finish(c) { const h = c.house; c.house = null; if (!h || h[flag]) return; h[flag] = true; c.hopV = 70; note(`${c.name} ${verb}`); },
});
const herbPot = set('herbs', herbsAt, 'planted a pot of herbs by the door of one of the houses.', 3), gatePost = set('gate', gateAt, 'put up a garden gate.', 5);
const kneel = (c, p) => { p.bob = -6 - Math.sin(p.now * 7); p.hand(-1, -15, -9); };
export const herbs = {
  id: 'herbs',
  weight: () => herbPot.weight() || (S.houses.some(h => h.herbs) && !isNight() ? 0.45 : 0),
  start(c) {
    if (herbPot.weight()) return herbPot.start(c);
    const h = pick(S.houses.filter(o => o.herbs)), p = herbsAt(h);
    goTo(c, p.x + 14, p.y + 3, () => { c.dir = -1; setAct(c, 'snipping', 2.2); });
  },
  states: {
    herbsing: { mood: 'small', update(c, dt) { tick(c, dt); }, finish: herbPot.finish, pose: kneel },
    snipping: { mood: 'small', update(c, dt) { tick(c, dt); }, finish(c) { say(c, `${herbPicked()} for the tea`, 1.6); }, pose: kneel },
  },
};
export const gate = {
  id: 'gate', weight: gatePost.weight, start: gatePost.start,
  states: { gateing: { mood: 'small', update(c, dt) { if (rand() < dt * 2) puff('sawdust', c.x - 14, c.y - 12); tick(c, dt); }, finish: gatePost.finish, pose(c, p) { const k = Math.sin(p.now * 9); p.hand(-1, -16, -20 + k * 7); } } },
};

export const sew = {
  id: 'sew',
  weight: c => !isNight() && dayNum() >= 3 && bestFriend(c) && !bestFriend(c).ribbon ? 0.35 : 0,
  start(c) { setAct(c, 'sewing', rand(5, 7)); },
  states: {
    sewing: {   // sat down, stitching away
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        const f = bestFriend(c);
        if (!f || f.ribbon || !S.critters.includes(f)) return;
        f.ribbon = pick(PETALS); say(c, `for ${f.name}`, 1.8);
        if (isFree(f)) { f.hopV = 120; say(f, pick(['for me?', 'a ribbon!', '♥']), 1.8); }
        note(`${c.name} sewed a ribbon for ${f.name}.`);
      },
      pose(c, p) { const k = Math.sin(p.now * 5); p.bob = -4; p.hand(-1, -6, -22); p.hand(1, 7 + k * 5, -24 - k * 4); },
      props(c, p) { line([p.HL, p.HR], c.seed + 62, 1.2, '#000', 0.2); blob(p.HL[0], p.HL[1] + 2, 5, 3.5, '#ff8fc7', c.seed + 63, 7, 0.05, 0.2, 1.8); },
    },
  },
};

export const peek = {   // go and see whether the rabbit is in
  id: 'peek',
  weight: () => S.burrow && !isNight() ? 0.5 : 0,
  start(c) {
    const b = S.burrow;
    goTo(c, b.x + (c.x < b.x ? -30 : 30), b.y + 3, () => { face(c, b); setAct(c, 'peeking', rand(3, 5)); b.hide = S.clock + 2; if (rand() < 0.5) say(c, pick(['anyone home?', 'hello rabbit', 'shh']), 1.5); });
  },
  states: { peeking: { mood: 'small', pose(c, p) { p.bob = -5; p.rock = c.dir * 0.08; } } },
};

export const MORE = [mill, toast, herbs, gate, sew, peek];

let slow = 0;
/** Called every frame from sim/world.js. */
export function updateMore(dt) {
  if (S.mill) S.mill.spin = (S.mill.spin + dt * (0.5 + Math.abs(S.wind || 0) * 5)) % TAU;
  const b = S.burrow;
  if (b) {   // the rabbit comes up when nobody is close, and goes down when somebody is
    const near = S.critters.some(c => !c.hidden && dist(c, b) < 44), want = !near && !isNight() && S.clock > (b.hide || 0) && Math.sin(S.clock * 0.06 + b.seed) > 0.82 ? 1 : 0;   // (a look round every couple of minutes, for twenty seconds or so)
    b.up = clamp((b.up || 0) + (want ? dt * 1.5 : -dt * 5), 0, 1);
  }
  const q = S.squirrel;
  if (q) {
    const to = q.phase === 'out' ? q.acorn : q.home, d = Math.hypot(to.x - q.x, to.y - q.y);
    q.moving = d > 3; q.dir = to.x > q.x ? 1 : -1;
    if (q.moving) { const sp = 95 * dt; q.x += (to.x - q.x) / d * Math.min(sp, d); q.y += (to.y - q.y) / d * Math.min(sp, d); }
    else if (q.phase === 'out') {
      const i = S.acorns.indexOf(q.acorn);
      if (i >= 0 && !q.acorn.claimed) { S.acorns.splice(i, 1); q.has = true; if (rand() < 0.3) log('A squirrel made off with an acorn.'); }
      q.phase = 'back';
    } else if ((q.up = (q.up || 0) + dt * 70) > 60) S.squirrel = null;   // up the trunk and away
  }
  if ((slow -= dt) > 0) return;
  slow = 15;
  if (!S.burrow && dayNum() >= 3 && rand() < 0.08) {
    const p = findSpot(20, 12, 0);
    S.burrow = { x: p.x, y: p.y, seed: irand(1e6), up: 0 };
    note('There is a rabbit hole in the meadow that was not there yesterday.');
  }
  const acorn = S.acorns.find(a => a.dying === undefined && !a.claimed && a.age > 20);
  if (!S.squirrel && acorn && !isNight() && rand() < 0.3) {
    const t = S.trees.filter(o => o.grow === undefined).sort((m, n) => dist(m, acorn) - dist(n, acorn))[0];
    if (t) S.squirrel = { x: t.x, y: t.y + 2, home: { x: t.x, y: t.y + 2 }, acorn, phase: 'out', dir: 1, has: false, up: 0 };
  }
}
