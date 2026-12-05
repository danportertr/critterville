// A misty morning: soft white drifts across the meadow for a while, then lifts.
import { S, phase } from '../state.js';
import { clamp, hs } from '../util.js';
import { ctx } from '../draw/canvas.js';
import { note } from '../journal.js';

export default {
  id: 'mist',
  can: () => phase() < 0.2,
  start() { note('A mist came down over the meadow.'); return { dur: 85 }; },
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
  },
};
