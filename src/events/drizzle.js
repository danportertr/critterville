// Drizzle: finer and longer than a proper shower. No rainbow, but the flowers
// like it, a puddle or two gets left, and the chalk drawings don't survive.
import { S, phase } from '../state.js';
import { PETALS } from '../config.js';
import { clamp, hs, rand, irand, pick } from '../util.js';
import { ctx } from '../draw/canvas.js';
import { freePoint } from '../world/geometry.js';
import { note } from '../journal.js';
import { leavePuddle, sproutShroom } from '../activities/wild.js';
import { washDoodles } from '../activities/meadow.js';

export default {
  id: 'drizzle',
  can: () => phase() > 0.05 && phase() < 0.6,
  start() { note('It has come on to drizzle.'); washDoodles(); return { dur: 120, t2: 20 }; },
  update(e, dt) {
    if ((e.t2 -= dt) > 0) return;
    e.t2 = rand(22, 34);
    const p = freePoint(20);
    S.flowers.push({ x: p.x, y: p.y, seed: irand(1e6), color: pick(PETALS), age: 0 });
    if (rand() < 0.5) leavePuddle(); else sproutShroom();
  },
  end() { note('The drizzle stopped.'); },
  overlay(e) {
    const k = clamp(e.t / 6, 0, 1) * clamp((e.dur - e.t) / 8, 0, 1), { W, H } = S;
    ctx.fillStyle = `rgba(120,135,170,${0.1 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(95,150,220,${0.5 * k})`; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 140; i++) {
      const x = hs(61, i) * (W + 40), y = ((hs(62, i) * (H + 60) + S.now * (240 + hs(63, i) * 120)) % (H + 60)) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 2.5, y + 9);
    }
    ctx.stroke();
  },
};
