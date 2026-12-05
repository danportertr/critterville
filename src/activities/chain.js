// The things that join the other things up, so that what the critters make
// gets used:
//
//   flour       ground at the windmill; with it the toasting at the fire is
//               real crumpets and muffins (and honey, if the hive has been robbed)
//   soup        the vegetables that get pulled up go into a pot on the fire
//   the pumpkin an enormous one gets carved into a lantern
//   oaks        now and then a collected acorn is planted instead
//   the rabbit  raids the vegetable patch, gets shooed off, and can be won round with carrots
//   ice         on a frosty morning the pond freezes, and can be slid on
//   lamps       somebody goes round at dusk lighting the lanterns
import { S, dayNum, built, isNight, phase } from '../state.js';
import { GREENS } from '../config.js';
import { rand, irand, pick, dist, clamp } from '../util.js';
import { log } from '../ui.js';
import { note } from '../journal.js';
import { puff } from '../puffs.js';
import { news, nearby } from '../talk.js';
import { findSpot, rebuildObs } from '../world/geometry.js';
import { goTo, setAct, say, tick } from '../sim/core.js';
import { blob, line } from '../draw/primitives.js';
import { lanternAt, lanternLit } from '../draw/meadow.js';

const today = () => dayNum();
const frosty = () => S.event && S.event.def.id === 'frost' && S.event.t < S.event.dur - 12;
const sack = (c, p) => blob(p.HR[0], p.HR[1] + 5, 6, 7, '#e9dccb', c.seed + 80, 8, 0.06, 0.3, 2);

// ---- flour ----
export const grind = {
  id: 'grind',
  weight: () => built(S.mill) && (S.flour || 0) < 2 && !isNight() && !S.mill.busy ? 1.6 : 0,
  start(c) {
    const m = S.mill;
    c.carry = sack; c.cleanup = () => { c.carry = null; };
    goTo(c, m.x + 16, m.y + 5, () => { c.carry = null; c.cleanup = null; c.dir = -1; setAct(c, 'grinding', 4.5); });
  },
  states: {
    grinding: {
      mood: 'small',
      update(c, dt) { if (S.mill) S.mill.busy = 0.4; if (rand() < dt * 3) puff('dust', c.x - 16, c.y - 20, 0, '#fff3d6'); tick(c, dt); },
      finish(c) {
        S.flour = Math.min(3, (S.flour || 0) + 1); c.hopV = 60;
        say(c, pick(['flour!', 'all floury', 'achoo']), 1.5);
        if (S.flourDay !== today()) { S.flourDay = today(); note(`${c.name} ground a sack of flour at the windmill.`); }
      },
      pose(c, p) { const k = Math.sin(p.now * 6); p.hand(-1, -14, -26 + k * 4); p.hand(1, -4, -24 - k * 4); },
    },
  },
};
/** What goes on the toasting stick tonight (activities/more.js asks). Uses up flour and honey when there's a mill. */
export function tonightsTreat(c) {
  if (!built(S.mill)) return { what: pick(['a crumpet', 'a muffin', 'a biscuit', 'some toffee']) };   // before the mill: from the cart, presumably
  if (!((S.flour || 0) >= 0.5)) return null;
  S.flour -= 0.5;
  const honey = (S.honeyJar || 0) > 0;
  if (honey) S.honeyJar -= 1;
  return { what: pick(['crumpets', 'muffins']), honey, real: true };
}

// ---- soup ----
/** A vegetable has been pulled up (activities/meadow.js): it goes in the larder, unless it's the enormous pumpkin. */
export function harvested(c, v) {
  if (!v.giant) { S.larder = Math.min(6, (S.larder || 0) + 1); return false; }
  c.carving = { x: v.x, y: v.y + 4, seed: v.seed };
  setAct(c, 'carving', 5);
  return true;   // (still busy: there's carving to do)
}
export const soup = {
  id: 'soup',
  weight: () => built(S.fire) && (S.larder || 0) >= 2 && S.soupDay !== today() && phase() > 0.5 && phase() < 0.7 && !S.critters.some(c => c.cooking) ? 4 : 0,
  start(c) {
    const f = S.fire;
    c.cooking = true; c.cleanup = () => { c.cooking = false; c.carry = null; };
    c.carry = (o, p) => { blob(p.HR[0], p.HR[1] - 2, 4, 3.4, '#ff9a3c', o.seed + 81, 7, 0.05, 0.2, 2); blob(p.HL[0], p.HL[1] - 2, 3.6, 3, '#f3e6f7', o.seed + 82, 7, 0.05, 0.2, 2); };
    goTo(c, f.x - 54, f.y + 6, () => { c.carry = null; c.dir = 1; S.soupDay = today(); S.larder -= 2; setAct(c, 'stirring', rand(5, 7)); });
  },
  states: {
    stirring: {
      mood: 'smile',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        c.cooking = false; c.cleanup = null;
        say(c, pick(['soup\'s ready!', 'come and get it', 'needs salt']), 1.8);
        note(`${c.name} made vegetable soup, and everybody had a bowl.`); news('there is soup!', nearby(c, 420));
      },
      pose(c, p) { const a = p.now * 5; p.hand(1, 16 + Math.cos(a) * 4, -22 + Math.sin(a) * 2); },
      over(c, p) { line([p.HR, [p.HR[0] + 4, p.HR[1] + 10]], c.seed + 83, 2.2, '#8a5a34', 0.2); },
    },
    carving: {   // the enormous pumpkin, becoming a lantern
      mood: 'small',
      update(c, dt) { if (rand() < dt * 3) puff('paint', c.x - 14, c.y - 10, 0, '#ff9a3c'); tick(c, dt); },
      finish(c) {
        const j = c.carving; c.carving = null;
        if (!j) return;
        S.jack = { ...j, until: S.clock + 300 * 4 };
        note(`${c.name} carved the enormous pumpkin into a lantern.`); news('a pumpkin lantern!', nearby(c, 400));
      },
      pose(c, p) { p.bob = -5; p.hand(-1, -14 + Math.sin(p.now * 10) * 3, -12); },
    },
  },
};

// ---- oaks ----
/** A critter has picked up an acorn (activities/meadow.js). Sometimes it gets planted. Returns true if so. */
export function maybePlantAcorn(c) {
  if (S.trees.length >= 10 || rand() > 0.22) return false;
  const size = rand(1.05, 1.3), p = findSpot(44 * size * 0.6, 54 * size * 0.6, 52 * size * 0.6);
  c.nextWalk = 'stroll';
  goTo(c, p.x + 12, p.y + 2, () => { c.dir = -1; c.planting = { x: p.x, y: p.y, size }; setAct(c, 'plantAcorn', 3); });
  return true;
}
const plantAcorn = {
  mood: 'small',
  update(c, dt) { if (rand() < dt * 2) puff('dirt', c.x - 12, c.y - 4, -1); tick(c, dt); },
  finish(c) {
    const p = c.planting; c.planting = null;
    if (!p || S.trees.length >= 10) return;
    S.trees.push({ x: p.x, y: p.y, seed: irand(1e6), size: p.size, color: pick(GREENS), oak: true, apples: [], grow: 0.1 });
    rebuildObs(); note(`${c.name} planted an acorn. With luck it will be an oak one day.`);
  },
  pose(c, p) { p.bob = -7 - Math.sin(p.now * 7) * 1.2; p.hand(-1, -15, -9); },
};

// ---- the rabbit ----
export const shoo = {
  id: 'shoo',
  weight: () => S.rabbit && S.rabbit.phase === 'nibble' && !S.rabbit.chased ? 9 : 0,
  start(c) {
    const r = S.rabbit;
    r.chased = true; c.nextWalk = 'skip';
    say(c, pick(['oi!', 'shoo!', 'my carrots!']), 1.6);
    goTo(c, r.x + (c.x < r.x ? -30 : 30), r.y, () => { if (S.rabbit) { S.rabbit.phase = 'back'; S.rabbit.nibbling = false; } setAct(c, 'wave', 1.4); });
  },
};
export const carrot = {   // leave something by the burrow
  id: 'carrot',
  weight: () => S.burrow && (S.larder || 0) >= (S.soupDay === today() ? 1 : 3) && !isNight() && !S.rabbit ? 0.5 : 0,   // (the soup comes first: carrots are only spared when there are plenty)
  start(c) {
    const b = S.burrow;
    c.carry = (o, p) => line([[p.HR[0], p.HR[1]], [p.HR[0] + 2, p.HR[1] - 9]], o.seed + 84, 3.4, '#ff9a3c', 0.2);
    c.cleanup = () => { c.carry = null; };
    goTo(c, b.x + (c.x < b.x ? -22 : 22), b.y + 3, () => { c.carry = null; c.cleanup = null; c.dir = b.x > c.x ? 1 : -1; setAct(c, 'offering', 2.6); });
  },
  states: {
    offering: {
      mood: 'smile',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        const b = S.burrow;
        if (!b || !((S.larder || 0) >= 1)) return;
        S.larder -= 1; b.tame = (b.tame || 0) + 1; b.hide = 0;
        say(c, pick(['for you', 'a carrot', 'go on']), 1.5);
        if (b.tame === 3) { note('The rabbit has decided the critters are all right, and follows them about now.'); news('the rabbit is tame!', nearby(b, 500)); }
        else if (rand() < 0.4) log(`${c.name} left a carrot for the rabbit.`);
      },
      pose(c, p) { p.bob = -6; p.hand(p.d, p.d * 16, -8); },
    },
  },
};

// ---- ice ----
export const slide = {
  id: 'slide',
  weight: () => S.pond && frosty() ? 5 : 0,
  start(c) {
    const p = S.pond, side = c.x < p.x ? -1 : 1;
    c.nextWalk = 'skip';
    goTo(c, p.x + side * (p.rx + 16), p.y + rand(-4, 4), () => {
      if (!frosty()) return;
      c.sliding = { x0: c.x, x1: p.x - side * (p.rx + 16), t: 0, dur: rand(1.6, 2.3), spin: rand() < 0.3 };
      c.dir = -side; setAct(c, 'sliding', c.sliding.dur + 0.3);
      say(c, pick(['wheee!', 'whoa', 'look at me!']), 1.4);
    });
  },
  states: {
    sliding: {
      mood: 'smile',
      update(c, dt) {
        const s = c.sliding;
        if (!s) return setAct(c, 'idle', 0.5);
        s.t = Math.min(1, s.t + dt / s.dur);
        c.x = s.x0 + (s.x1 - s.x0) * (1 - Math.pow(1 - s.t, 1.6));   // a push, then gliding to a stop
        tick(c, dt);
      },
      finish(c) { const fell = c.sliding && c.sliding.spin; c.sliding = null; if (fell) { c.hopV = 90; say(c, pick(['oof', 'again!']), 1.3); } if (rand() < 0.2) log(`${c.name} went sliding on the pond.`); },
      pose(c, p) { const s = c.sliding; p.hl = [-30, -30]; p.hr = [30, -30]; p.rock = s && s.spin ? Math.sin(s.t * 9) * 0.25 : -c.dir * 0.1; p.lx = -3; p.rx = 3; },
    },
  },
};

// ---- lamps ----
function nextLamp(c) {
  const h = S.houses.filter(o => o.lantern && built(o) && !lanternLit(o)).sort((a, b) => dist(lanternAt(a), c) - dist(lanternAt(b), c))[0];
  if (!h) { c.lighting = false; c.cleanup = null; c.carry = null; return void setAct(c, 'idle', 0.8); }
  const p = lanternAt(h);
  goTo(c, p.x + 14, p.y + 4, () => { c.dir = -1; c.lamp = h; setAct(c, 'lighting', 1.4); });
}
const taper = (c, p) => { line([p.HR, [p.HR[0] - 4, p.HR[1] - 16]], c.seed + 85, 2, '#8a5a34', 0.2); blob(p.HR[0] - 4, p.HR[1] - 18, 2, 2.8, '#ffab45', c.seed + 86, 6, 0.1, 0.3, 1.2); };
export const lamps = {
  id: 'lamps',
  weight: () => phase() > 0.57 && phase() < 0.74 && !S.critters.some(c => c.lighting) && S.houses.some(h => h.lantern && built(h) && !lanternLit(h)) ? 6 : 0,
  start(c) { c.lighting = true; c.carry = taper; c.cleanup = () => { c.lighting = false; c.carry = null; }; nextLamp(c); },
  states: {
    lighting: {
      mood: 'small',
      update(c, dt) { tick(c, dt); },
      finish(c) { const h = c.lamp; c.lamp = null; if (h) h.litDay = today(); if (S.lampDay !== today()) { S.lampDay = today(); log(`${c.name} is going round lighting the lanterns.`); } nextLamp(c); return true; },
      pose(c, p) { p.bob = 2; p.hand(-1, -10, -40); },
      over(c, p) { taper(c, { HR: p.HL }); },
    },
  },
};

export const CHAIN = [grind, soup, shoo, carrot, slide, lamps, { id: 'plantAcornState', weight: () => 0, start() { return false; }, states: { plantAcorn } }];

let slow = 0;
/** Called every frame from sim/world.js. */
export function updateChain(dt) {
  const m = S.mill;
  if (m && m.busy > 0) { m.busy -= dt; m.spin += dt * 2.2; }   // the sails fairly fly round while it's grinding
  if (S.jack && S.clock > S.jack.until) S.jack = null;
  const r = S.rabbit, b = S.burrow;
  if (r && !b) S.rabbit = null;
  else if (r) {
    const to = r.phase === 'out' ? r.veg : r.phase === 'follow' ? { x: r.who.x - r.who.dir * 26, y: r.who.y + 4 } : r.phase === 'back' ? b : null;
    if (to) {
      // Rabbits don't walk in straight lines. It goes a few hops at a time, never quite at what it's heading for,
      // and stops in between to sit up and look about. (Being chased, it just bolts, jinking from side to side.)
      const d = Math.hypot(to.x - r.x, to.y - r.y), fleeing = r.phase === 'back' && r.chased, arrived = d <= 5;
      r.alert = false;
      if (arrived) r.moving = false;
      else if ((r.pause || 0) > 0 && !fleeing) { r.pause -= dt; r.moving = false; r.alert = r.pause > 0.7; }
      else {
        if (!((r.burst || 0) > 0)) {   // pick where this little run of hops is going
          const off = fleeing ? rand(-0.5, 0.5) : rand(-0.95, 0.95) * clamp(d / 110, 0.15, 1);   // (it straightens up as it gets close)
          r.aim = Math.atan2(to.y - r.y, to.x - r.x) + off;
          r.burst = fleeing ? rand(0.2, 0.4) : rand(0.35, 0.9);
        }
        const sp = (fleeing ? 170 : 85) * dt, step = Math.min(sp, d);
        r.x = clamp(r.x + Math.cos(r.aim) * step, 8, S.W - 8); r.y = clamp(r.y + Math.sin(r.aim) * step, 60, S.H - 6);
        r.dir = Math.cos(r.aim) >= 0 ? 1 : -1; r.moving = true;
        if ((r.burst -= dt) <= 0 && !fleeing) r.pause = rand() < 0.3 ? rand(1, 2.2) : rand(0.15, 0.6);
      }
      if (arrived && r.phase === 'out') { r.phase = 'nibble'; r.nibbling = true; r.t = rand(5, 8); }
      else if (arrived && r.phase === 'back') S.rabbit = null;
      else if (r.phase === 'follow' && ((r.t -= dt) <= 0 || !S.critters.includes(r.who) || r.who.hidden)) r.phase = 'back';
    } else if (r.phase === 'nibble') {
      if (S.veg.includes(r.veg)) r.veg.age = Math.max(0, r.veg.age - dt * 18);   // it sets the vegetable back a bit
      if ((r.t -= dt) <= 0) { r.phase = 'back'; r.nibbling = false; if (rand() < 0.5) log('The rabbit has been at the vegetables.'); }
    }
  }
  if ((slow -= dt) > 0) return;
  slow = 12;
  if (b && !S.rabbit && !isNight() && !frosty() && S.clock > (b.nextOut || 0)) {   // (it has long quiet spells in between: see below)
    const start = { x: b.x, y: b.y - 2, dir: 1, moving: true, t: 0 };
    const veg = S.veg.find(v => v.age > v.ripe * 0.4 && !v.claimed && !S.critters.some(c => dist(c, v) < 110));
    const friend = (b.tame || 0) >= 3 && pick(S.critters.filter(c => !c.hidden && !c.leaving && dist(c, b) < 300));
    if (friend && rand() < 0.12) S.rabbit = { ...start, phase: 'follow', who: friend, t: rand(20, 32) };
    else if (veg && rand() < ((b.tame || 0) >= 3 ? 0.04 : 0.12)) S.rabbit = { ...start, phase: 'out', veg };
    if (S.rabbit) b.nextOut = S.clock + rand(0.5, 1.1) * 300;   // once it's been out, it stays in for half a day or more
  }
}
/** Is the pond frozen just now? (0..1, for drawing.) */
export const iceAmount = () => S.event && S.event.def.id === 'frost' ? clamp(S.event.t / 5, 0, 1) * clamp((S.event.dur - S.event.t) / 12, 0, 1) : 0;
