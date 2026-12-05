// Tea. The kettle by the fire has to be filled from the well (once there is
// a well: before that it's assumed somebody manages), and in the evening one
// critter takes it round the fire filling cups. If anybody picked mint, sage
// or thyme that day, that's the tea. If nobody fetched water, there isn't any,
// and it gets remarked on.
import { S, dayNum, built, isEvening, phase } from '../state.js';
import { rand, pick, dist } from '../util.js';
import { log } from '../ui.js';
import { note } from '../journal.js';
import { puff } from '../puffs.js';
import { goTo, setAct, say, tick } from '../sim/core.js';
import { blob, box, line } from '../draw/primitives.js';

const today = () => dayNum();
/** Is there water in the kettle? */
export const kettleFull = () => !built(S.well) || S.kettleDay === today();
/** What's in the pot tonight: 'mint', 'sage', 'thyme', or just tea. */
export const teaKind = () => S.teaHerb && S.teaHerb.day === today() ? S.teaHerb.kind : null;
/** Somebody picked herbs (activities/more.js): that's what tonight's tea will be. */
export function herbPicked() { const kind = pick(['mint', 'sage', 'thyme']); S.teaHerb = { kind, day: today() }; return kind; }
const kettleSpot = () => ({ x: S.fire.x + 44, y: S.fire.y + 3 });
const cupless = () => S.critters.filter(c => c.act === 'warm' && !c.tea && dist(c, S.fire) < 90);

/** Sitting down by the fire with no tea to be had: once an evening, somebody says so. */
export function noTea(c) {
  if (kettleFull() || !isEvening() || S.noTeaDay === today()) return;
  S.noTeaDay = today();
  say(c, pick(['no tea?', 'who forgot the kettle?', 'the kettle is empty!']), 2.2);
  note('Nobody filled the kettle, so there was no tea by the fire tonight.');
}

const bucket = (c, p) => box([[p.HR[0] - 5, p.HR[1] + 1], [p.HR[0] + 5, p.HR[1] + 1], [p.HR[0] + 4, p.HR[1] + 10], [p.HR[0] - 4, p.HR[1] + 10]], '#b9bcc8', c.seed + 50, 0.3, 2);
export const fillKettle = {
  id: 'fillKettle',
  weight: () => built(S.well) && built(S.fire) && !kettleFull() && phase() > 0.25 && phase() < 0.64 && !S.critters.some(c => c.fetching) ? (phase() > 0.5 ? 5 : 1.6) : 0,
  start(c) {
    const w = S.well;
    c.fetching = true; c.cleanup = () => { c.fetching = false; c.carry = null; };
    goTo(c, w.x + 24, w.y + 4, () => { c.dir = -1; setAct(c, 'drawing', 2.6); });
  },
  states: {
    drawing: {   // winding a bucket up out of the well
      mood: 'small',
      update(c, dt) { if (S.well) S.well.crank = 0.3; tick(c, dt); },
      finish(c) {
        if (!S.fire) return;
        const k = kettleSpot();
        c.carry = bucket;
        goTo(c, k.x, k.y, () => { c.carry = null; c.dir = -1; setAct(c, 'filling', 1.8); });
        return true;   // (still on the job: don't go idle)
      },
      pose(c, p) { const a = p.now * 7; p.hand(-1, -6 + Math.cos(a) * 5, -34 + Math.sin(a) * 5); },
    },
    filling: {
      mood: 'smile',
      update(c, dt) { if (rand() < dt * 5) puff('water', c.x - 14, c.y - 14); tick(c, dt); },
      finish(c) { c.fetching = false; c.cleanup = null; S.kettleDay = today(); if (rand() < 0.6) log(`${c.name} filled the kettle from the well.`); },
      pose(c, p) { p.hand(-1, -16, -18); p.hand(1, -6, -26); },
      props(c, p) { box([[p.HL[0] - 6, p.HL[1] - 2], [p.HL[0] + 3, p.HL[1] - 6], [p.HL[0] + 7, p.HL[1] + 2], [p.HL[0] - 2, p.HL[1] + 6]], '#b9bcc8', c.seed + 50, 0.3, 2); },
    },
  },
};

/** The kettle in somebody's hand, on its way round. */
function kettleInHand(c, p) {
  const [x, y] = p.HR;
  line([[x - 4, y + 2], [x, y - 3], [x + 4, y + 2]], c.seed + 70, 2, '#000', 0.2);
  blob(x, y + 7, 6.5, 5.5, '#b9bcc8', c.seed + 71, 9, 0.06, 0.3, 2.2);
  line([[x + 5, y + 6], [x + 10, y + 3]], c.seed + 72, 2.6, '#000', 0.2);
}
function nextCup(c) {
  const o = cupless().sort((a, b) => dist(a, c) - dist(b, c))[0];
  if (!o || !(isEvening() || (phase() >= 0.72 && phase() < 0.79))) {   // everybody has one (or it's got late): put it back
    const k = kettleSpot();
    return void goTo(c, k.x, k.y, () => { c.carry = null; S.pouring = null; c.cleanup = null; c.dir = -1; c.tea = true; setAct(c, 'warm', rand(10, 18)); });   // ...and sit down with one of their own
  }
  goTo(c, o.x + (c.x < o.x ? -26 : 26), o.y + 2, () => { c.dir = o.x > c.x ? 1 : -1; c.cupFor = o; setAct(c, 'pouringTea', 1.4); });
}
export const pourTea = {
  id: 'pourTea',
  // Whoever is close by when somebody is sat waiting. (Usually it's the next one to arrive at the fire: see wantsPouring.)
  weight: c => wantsPouring() && dist(c, S.fire) < 240 ? 30 : 0,
  start(c) { startPouring(c); },
  states: {
    pouringTea: {
      mood: 'smile',
      update(c, dt) { tick(c, dt); },
      finish(c) {
        const o = c.cupFor; c.cupFor = null;
        if (o && o.act === 'warm') { o.tea = true; if (rand() < 0.45) say(o, pick(['thank you', 'ooh, lovely', 'ta', '♥']), 1.4); }
        nextCup(c);
        return true;
      },
      pose(c, p) { p.hand(p.d, p.d * 18, -30); p.rock = p.d * 0.06; },
      over(c, p) { kettleInHand(c, { HR: [p.HD[0], p.HD[1] - 6] }); },
    },
  },
};
/** Is there tea to be had, somebody sat waiting for it, and nobody seeing to it? */
export const wantsPouring = () => built(S.fire) && isEvening() && kettleFull() && !S.pouring && cupless().length > 0;
/** Fetch the kettle and take it round. */
export function startPouring(c) {
  {
    const k = kettleSpot();
    S.pouring = c; c.cleanup = () => { if (S.pouring === c) S.pouring = null; c.carry = null; };
    goTo(c, k.x, k.y, () => {
      c.carry = kettleInHand;
      const kind = teaKind();
      if (S.teaDay !== today()) { S.teaDay = today(); if (kind) note(`${kind[0].toUpperCase()}${kind.slice(1)} tea by the fire tonight.`); }
      say(c, kind ? `${kind} tea!` : pick(['tea!', "who's for tea?", 'kettle\'s boiled']), 1.6);
      nextCup(c);
    });
  }
}
