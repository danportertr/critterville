// A picnic. Somebody comes out with a basket and a rolled-up blanket, spreads
// it on the grass, and everyone who's free drifts over to sit around it and
// eat apples for a while. Afterwards the blanket gets rolled up again.
import { S, phase } from '../state.js';
import { irand, pick, dist, clamp } from '../util.js';
import { findSpot } from '../world/geometry.js';
import { note } from '../journal.js';
import { news } from '../talk.js';
import { isFree, goTo, setAct, say, release, tick } from '../sim/core.js';
import { joinPicnic } from '../activities/errands.js';
import { box, tube } from '../draw/primitives.js';

const SPREAD = 2.6, PACK = 2.5, EATING = 85;

/** The blanket is down: now it's a picnic. */
function open(p) {
  if (p.laid >= 1 && p.announced) return;
  p.laid = 1; p.announced = true; p.until = S.clock + EATING;
  if (S.event && S.event.def.id === 'picnic') S.event.dur = S.event.t + EATING + PACK;
  S.flowers = S.flowers.filter(f => Math.hypot((f.x - p.x) / 50, (f.y - p.y) / 20) > 1);
  const guests = S.critters.filter(isFree);
  guests.forEach(joinPicnic);
  note(`${p.host || 'Somebody'} has spread a blanket on the grass. A picnic!`);
  news('a picnic!', guests);
}
// What the host carries out: a basket in one hand, the blanket rolled under the other arm.
const basketAndRoll = (c, p) => {
  box([[p.HR[0] - 6, p.HR[1] + 2], [p.HR[0] + 6, p.HR[1] + 2], [p.HR[0] + 5, p.HR[1] + 11], [p.HR[0] - 5, p.HR[1] + 11]], '#d2a273', c.seed + 90, 0.3, 2);
  tube([[p.HL[0] - 7, p.HL[1] - 2], [p.HL[0] + 7, p.HL[1] - 4]], 6, '#ff9d9d', c.seed + 91, 0.3);
};

export default {
  id: 'picnic',
  can: () => !S.picnic && S.critters.length >= 4 && phase() > 0.15 && phase() < 0.5,
  start() {
    const p = findSpot(70, 40, 6), free = S.critters.filter(isFree);
    const host = free.sort((a, b) => dist(a, p) - dist(b, p))[0] || pick(S.critters.filter(c => !c.hidden));
    const picnic = S.picnic = { x: p.x, y: p.y, seed: irand(1e6), laid: 0, until: S.clock + 999, host: host ? host.name : null, deadline: S.clock + 45 };
    if (host) {
      release(host); host.carry = basketAndRoll; host.cleanup = () => { host.carry = null; };
      say(host, pick(['picnic!', "who's hungry?", 'lovely day for it']), 1.8);
      goTo(host, p.x + 50, p.y + 2, () => { host.carry = null; host.cleanup = null; host.dir = -1; host.spreading = picnic; setAct(host, 'spreading', SPREAD); });
    }
    return { dur: 45 + EATING + PACK };   // (shortened to fit once the blanket is actually down)
  },
  update(e) {
    const p = S.picnic;
    if (!p) return;
    if (!p.announced && S.clock > p.deadline) open(p);                       // the host got waylaid: it gets laid anyway
    if (p.announced && e.t > e.dur - PACK) p.laid = clamp((e.dur - e.t) / PACK, 0, 1);   // ...and rolled up again at the end
  },
  end() { S.picnic = null; },
};

/** The host's part: unrolling the blanket. (Registered with the other activities so its state exists; never chosen by weight.) */
export const spread = {
  id: 'spread', weight: () => 0, start() { return false; },
  states: {
    spreading: {
      mood: 'smile',
      update(c, dt) { const p = c.spreading; if (!p || S.picnic !== p) return setAct(c, 'idle', 0.5); if (!p.announced) p.laid = Math.min(1, p.laid + dt / SPREAD); tick(c, dt); },
      finish(c) { const p = c.spreading; c.spreading = null; if (p && S.picnic === p) { open(p); joinPicnic(c); return true; } },
      pose(c, p) { const k = Math.sin(p.now * 8); p.bob = -5; p.hand(-1, -20 + k * 4, -10); p.hand(1, -8 - k * 4, -12); },
    },
  },
};
