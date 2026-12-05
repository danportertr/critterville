// Gather round the fire in the evening. Night owls stay up by it for a while.
import { S, isEvening, built } from '../state.js';
import { TAU, rand } from '../util.js';
import { goTo, setAct } from '../sim/core.js';
import { noTea, kettleFull, wantsPouring, startPouring } from './tea.js';
import { blob } from '../draw/primitives.js';

function sit(c, lo, hi) {
  const f = S.fire, a = rand(TAU);
  goTo(c, f.x + Math.cos(a) * rand(44, 60), f.y + Math.sin(a) * rand(20, 30), () => {
    if (wantsPouring()) return startPouring(c);   // somebody's already sat there with no tea: see to that first
    c.dir = f.x > c.x ? 1 : -1; c.tea = false; setAct(c, 'warm', rand(lo, hi) + (kettleFull() ? 9 : 0)); noTea(c); });   // (cups come round with the kettle: see activities/tea.js)
}

export default {
  id: 'campfire',
  weight: () => built(S.fire) && isEvening() ? 5 : 0,
  start(c) { sit(c, 8, 20); },
  startOwl(c) { c.owl = false; sit(c, 18, 40); },
  states: {
    warm: { mood: 'smile',
      pose(c, p) { const q = Math.sin(p.now * 3 + c.seed); p.hl = [-27, -27 + q]; p.hr = [27, -27 - q]; if (c.tea) p.hr = [15, -33 + Math.max(0, Math.sin(p.now * 0.9 + c.seed)) * -9]; },
      over(c, p) { if (c.tea) blob(p.HR[0], p.HR[1] - 4, 4.2, 3.6, '#fff', c.seed + 31, 7, 0.05, 0.2, 2); },   // a cup of tea from the kettle
    },
  },
};
