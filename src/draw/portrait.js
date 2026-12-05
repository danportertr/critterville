// A little picture of one critter on its own canvas (the mayor on the towns
// page, the candidates when you choose one).
import { drawOn } from './canvas.js';
import { drawCritter } from './critter.js';
import { hydrate } from '../world/town.js';

/** `look` is { name, seed, head, body } (a critter will do). Returns a canvas `w` x `h` CSS pixels. */
export function portrait(look, w = 58, h = 62) {
  const cv = document.createElement('canvas'), dpr = Math.min(devicePixelRatio || 1, 2), far = -5000;   // (drawn far from the town, so it isn't "standing in the stream")
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = `${w}px`; cv.style.height = `${h}px`;
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `A drawing of ${look.name}`);
  const g = cv.getContext('2d'), k = h / 96;
  g.scale(dpr, dpr); g.lineCap = 'round'; g.lineJoin = 'round';
  g.translate(w / 2 - far * k, h - 5 - far * k); g.scale(k, k);
  const c = { ...hydrate({ name: look.name, seed: look.seed, size: 1, head: look.head, body: look.body, x: far, y: far, home: -1 }), act: 'portrait', look: 0.6, dir: 1 };
  try { drawOn(g, () => drawCritter(c)); } catch (e) { /* no picture: the name will do */ }
  return cv;
}
