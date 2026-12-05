// A misty morning: soft white drifts across the meadow for a while, then lifts.
import { S, phase } from '../state.js';
import { clamp, hs, rand, pick } from '../util.js';
import { say } from '../sim/core.js';
import { outdoors } from '../talk.js';
import { ctx } from '../draw/canvas.js';
import { note } from '../journal.js';

export default {
  id: 'mist',
  can: () => phase() < 0.2,
  start() { note('A mist came down over the meadow. Everybody is carrying a light.'); return { dur: 85, callT: 4 }; },
  update(e, dt) {
    if ((e.callT -= dt) > 0) return;
    e.callT = rand(5, 9);
    const c = pick(outdoors());
    if (c) say(c, pick(['hello?', 'over here!', 'is that you?', 'I can\'t see a thing']), 1.8);
  },
  end() { note('The mist lifted.'); },
  overlay(e) {
    const k = clamp(e.t / 8, 0, 1) * clamp((e.dur - e.t) / 10, 0, 1), { W, H } = S;
    ctx.fillStyle = `rgba(255,255,255,${0.22 * k})`; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) {   // banks of it, drifting
      const r = 150 + hs(41, i) * 170, x = ((hs(42, i) * (W + r * 2) + S.now * (5 + hs(43, i) * 9)) % (W + r * 2)) - r, y = 90 + hs(44, i) * (H - 120);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.5 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.4); ctx.translate(-x, -y); ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }
    for (const c of S.critters) if (!c.hidden) {   // everybody carries a light, and you can see them coming through it
      const x = c.x + c.dir * 16 * c.size, y = c.y - 30 * c.size, g = ctx.createRadialGradient(x, y, 0, x, y, 30);
      g.addColorStop(0, `rgba(255,214,120,${0.75 * k})`); g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 30, y - 30, 60, 60);
      ctx.fillStyle = `rgba(255,240,180,${k})`; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
    }
  },
};
