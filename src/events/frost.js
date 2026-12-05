// A frosty morning: the meadow goes white and sparkles, everyone's breath
// shows, and it has all melted by the time the sun is properly up.
import { S, phase } from '../state.js';
import { clamp, hs, rand, pick, TAU } from '../util.js';
import { ctx } from '../draw/canvas.js';
import { note } from '../journal.js';
import { puff } from '../puffs.js';
import { say, isFree } from '../sim/core.js';
import { outdoors } from '../talk.js';

export default {
  id: 'frost',
  can: () => phase() < 0.1,
  start() {
    note('There was frost on the meadow this morning.');
    for (const c of outdoors()) if (isFree(c) && rand() < 0.5) say(c, pick(['brr!', 'frost!', 'chilly', 'my toes']), 1.8);
    return { dur: 75, breathT: 1 };
  },
  update(e, dt) {
    if ((e.breathT -= dt) > 0) return;
    e.breathT = 0.9;
    for (const c of outdoors()) if (rand() < 0.35) puff('dust', c.x + c.dir * 12 * c.size, c.y - 54 * c.size, c.dir, '#ffffff');   // breath
  },
  end() { note('The frost melted.'); },
  overlay(e) {
    const k = clamp(e.t / 4, 0, 1) * clamp((e.dur - e.t) / 14, 0, 1), { W, H } = S;
    ctx.fillStyle = `rgba(214,236,255,${0.42 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 110; i++) {   // sparkles
      const tw = Math.sin(S.now * (1.5 + hs(51, i) * 3) + i);
      if (tw < 0.2) continue;
      ctx.globalAlpha = tw * k;
      const x = hs(52, i) * W, y = 70 + hs(53, i) * (H - 76), r = 1 + hs(54, i) * 1.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillRect(x - r * 2.4, y - 0.4, r * 4.8, 0.8); ctx.fillRect(x - 0.4, y - r * 2.4, 0.8, r * 4.8);
    }
    ctx.globalAlpha = 1;
  },
};
