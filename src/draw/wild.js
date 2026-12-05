// Small things that turn up in the meadow: mushrooms and toadstools after
// rain, the puddles the rain leaves, and the kettle by the fire.
import { ctx } from './canvas.js';
import { S } from '../state.js';
import { clamp, TAU, hs } from '../util.js';
import { blob, blobPts, smooth, line } from './primitives.js';

/** A mushroom (brown, good to pick) or a toadstool (red with white spots, best left alone). */
export function drawShroom(m) {
  const g = clamp(m.age / 10, 0.2, 1), sd = m.seed, tall = 5 + hs(sd, 1) * 3, wide = 6 + hs(sd, 2) * 2.5;
  ctx.save(); ctx.translate(m.x, m.y); ctx.scale(g * 1.15, g * 1.15);
  ctx.globalAlpha = m.dying !== undefined ? clamp(m.dying, 0, 1) : 1;
  blob(0, -tall / 2, 2.4, tall / 2 + 1, '#fff3d6', sd, 7, 0.08, 0.25, 2);
  const cap = [[-wide, -tall + 1], [-wide * 0.7, -tall - 4.5], [0, -tall - 6.5], [wide * 0.7, -tall - 4.5], [wide, -tall + 1], [0, -tall + 2.2]];
  smooth(cap.map(([x, y], i) => [x + (hs(sd, 10 + i) - 0.5) * 0.8, y + (hs(sd, 20 + i) - 0.5) * 0.8]), true);
  ctx.fillStyle = m.kind === 'toadstool' ? '#ff6e6e' : '#c9966b'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
  if (m.kind === 'toadstool') {
    ctx.fillStyle = '#fff';
    for (const [x, y, r] of [[-wide * 0.45, -tall - 2, 1.3], [wide * 0.1, -tall - 4.3, 1.5], [wide * 0.5, -tall - 1.6, 1.1]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

/** A puddle: flat on the ground, shrinking as it dries. */
export function drawPuddle(p) {
  const k = 1 - p.dry * 0.65;
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.globalAlpha = clamp((1 - p.dry) * 4, 0, 1) * clamp(p.age / 6, 0, 1);
  smooth(blobPts(0, 0, p.r * k, p.r * 0.42 * k, 10, p.seed, 0.16, 0.3), true);
  ctx.fillStyle = '#c4e6fb'; ctx.fill();
  ctx.lineWidth = 1.6; ctx.strokeStyle = '#7fb8e6'; ctx.stroke();
  line([[-p.r * 0.45 * k, -p.r * 0.1 * k], [-p.r * 0.15 * k, -p.r * 0.16 * k]], p.seed + 3, 1.6, '#fff', 0.2);
  ctx.restore();
}

/** The kettle, on its stone beside the fire. It steams when the fire is lit. */
export function drawKettle(lit) {
  const f = S.fire, x = 30, sd = f.seed + 40;
  ctx.save(); ctx.translate(f.x, f.y);
  blob(x, 1, 9, 3.5, '#ddd', sd, 7, 0.1, 0.3, 2);                                            // the stone it sits on
  line([[x - 5, -13], [x - 4, -19], [x + 4, -19], [x + 5, -13]], sd + 1, 2.2, '#000', 0.2);   // handle
  blob(x, -7, 7.5, 6.5, '#b9bcc8', sd + 2, 9, 0.06, 0.3, 2.2);
  line([[x + 6, -8], [x + 11, -10], [x + 13, -14]], sd + 3, 3, '#000', 0.2);                  // spout
  line([[x + 6, -8], [x + 11, -10], [x + 13, -14]], sd + 3, 1.4, '#b9bcc8', 0.2);
  blob(x, -13.5, 2, 1.4, '#000', sd + 4, 6, 0.05, 0.1, 1);                                    // lid knob
  if (lit > 0.05) for (let i = 0; i < 2; i++) {                                               // steam from the spout
    const t = (S.now * 0.5 + i * 0.5) % 1;
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.55 * lit;
    line([[x + 14, -16 - t * 16], [x + 16 + Math.sin(t * 6 + i) * 3, -21 - t * 16], [x + 14, -26 - t * 16]], sd + 5 + i, 2, '#9aa0ad', 0.3);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
