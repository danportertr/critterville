// Drawings for the things in activities/meadow.js: the well, the beehive,
// the vegetable patch, brambles, acorns, the bird's nest, chalk doodles,
// ferns and clover, and the lanterns by the doors.
import { ctx } from './canvas.js';
import { S, nightAmt } from '../state.js';
import { WOOD, STONE, HOUSE } from '../config.js';
import { clamp, TAU, hs } from '../util.js';
import { blob, blobPts, box, smooth, line, tube, dot } from './primitives.js';
import { inStream, inEllipse, bankSide } from '../world/geometry.js';

const SOIL = '#c9a27a', LEAF = '#8fd94a', DARK = '#5fae3a';
const shade = (rx, ry = 4) => { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.beginPath(); ctx.ellipse(0, 1, rx, ry, 0, 0, TAU); ctx.fill(); };

/** The well: a hole, then a ring of stones, then posts, a roof and a bucket. */
export function drawWell(w) {
  const g = w.progress, sd = w.seed;
  ctx.save(); ctx.translate(w.x, w.y);
  shade(22, 5);
  if (g < 0.3) { blob(0, -1, 13, 5, '#6b4a2a', sd, 9, 0.08, 0.3, 2.2); ctx.restore(); return; }
  box([[-15, -14], [15, -14], [14, 3], [-14, 3]], STONE, sd + 1, 0.6);
  blob(0, -14, 15, 5.5, '#2f4a66', sd + 2, 10, 0.05, 0.3);
  for (const [x, y] of [[-8, -6], [3, -8], [9, -2], [-3, -1]]) line([[x - 3, y], [x + 3, y]], sd + 3 + x, 1.6, '#b9bcc8', 0.3);   // mortar lines
  if (g > 0.55) { tube([[-14, -12], [-14, -44]], 4.5, WOOD, sd + 4); tube([[14, -12], [14, -44]], 4.5, WOOD, sd + 5); }
  if (g > 0.8) {
    box([[-22, -42], [0, -58], [22, -42]], '#ee9450', sd + 6, 0.6);
    line([[-14, -36], [14, -36]], sd + 7, 2.4);
    const drop = w.crank > 0 ? 6 + Math.sin(S.now * 5) * 5 : 0;   // the bucket goes down and up while somebody winds
    line([[0, -36], [0, -27 + drop]], sd + 8, 1.4, '#000', 0.1);
    box([[-4, -27 + drop], [4, -27 + drop], [3, -20 + drop], [-3, -20 + drop]], '#b9bcc8', sd + 9, 0.3, 2);
    line([[14, -36], [20, -36], [20, -31]], sd + 10, 2.2);       // the handle
  }
  ctx.restore();
}

/** The beehive: a straw skep on a little stand, with bees about in the daytime. */
export function drawHive(h) {
  const g = h.progress, sd = h.seed;
  ctx.save(); ctx.translate(h.x, h.y);
  shade(14, 4);
  tube([[-9, 0], [-9, -10]], 3.5, WOOD, sd); tube([[9, 0], [9, -10]], 3.5, WOOD, sd + 1);
  tube([[-13, -11], [13, -11]], 4, WOOD, sd + 2);
  if (g > 0.4) {
    const rings = g >= 1 ? 4 : g > 0.7 ? 3 : 2;
    for (let i = 0; i < rings; i++) blob(0, -16 - i * 6, 12 - i * 2.4, 4.6, '#ffd36b', sd + 3 + i, 9, 0.05, 0.3, 2.2);
    if (g >= 1) { dot(0, -15, 2.6); if (h.honey >= 1) blob(7, -13, 2, 3, '#ffab45', sd + 9, 6, 0.1, 0.2, 1.4); }   // the way in (and honey dripping, when there's plenty)
  }
  if (g >= 1 && nightAmt() < 0.3) for (let i = 0; i < 4; i++) {   // bees
    const a = S.now * (1.6 + hs(sd, 20 + i)) + i * 1.7, r = 14 + hs(sd, 30 + i) * 18;
    const x = Math.cos(a) * r, y = -22 + Math.sin(a * 1.7) * 9 - hs(sd, 40 + i) * 8;
    dot(x, y, 2); dot(x, y, 1.2, '#ffd23f');
  }
  ctx.restore();
}

/** The bed of dug earth the vegetables grow in. */
export function drawPatch(p) {
  ctx.save(); ctx.translate(p.x, p.y);
  smooth(blobPts(0, 0, 48, 18, 12, p.seed, 0.06, 0.4), true); ctx.fillStyle = SOIL; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
  for (const y of [-8, 8]) line([[-36, y + 4], [36, y + 4]], p.seed + y, 1.4, '#a8825c', 0.5);
  ctx.restore();
}
/** A vegetable. `v.at` is where it stands; `g` is how grown it is, 0 to 1 (and a little over for the whoppers). */
export function drawVeg(v) {
  const g = clamp(v.age / v.ripe, 0.12, 1), sd = v.seed, big = v.giant ? 1.9 : 1;
  ctx.save(); ctx.translate(v.x, v.y);
  if (v.tug) ctx.rotate(Math.sin(S.now * 16) * 0.1);
  const leaves = n => { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.55; tube([[0, -1], [Math.cos(a) * 9 * g, Math.sin(a) * 11 * g - 1]], 3.4 * g + 0.6, LEAF, sd + i, 0.3); } };
  if (v.kind === 'pumpkin') {
    line([[0, 0], [-6 * g, -3], [-11 * g, -1]], sd, 2.2, DARK, 0.4);
    if (g > 0.35) { const r = 9 * (g - 0.3) / 0.7 * big; blob(5, -r * 0.75, r, r * 0.8, '#ff9a3c', sd + 5, 9, 0.05, 0.3, 2.2); line([[5, -r * 1.5], [6, -r * 1.5 - 3]], sd + 6, 2.4, DARK, 0.2); }
  } else {
    leaves(3);
    if (g > 0.55) blob(0, 0, 4.2 * g, 3 * g, v.kind === 'radish' ? '#ff6e8a' : v.kind === 'carrot' ? '#ff9a3c' : '#f3e6f7', sd + 5, 7, 0.05, 0.2, 2);   // the top of it, showing above the soil
  }
  ctx.restore();
}

/** A bramble bush, with however many berries it has just now. */
export function drawBramble(b) {
  const sd = b.seed;
  ctx.save(); ctx.translate(b.x, b.y);
  shade(22, 5);
  for (const [x, y, r] of [[-11, -9, 11], [10, -10, 12], [0, -17, 12], [-2, -6, 13]]) blob(x, y, r, r * 0.8, '#6cc04a', sd + x, 9, 0.12, 0.5, 2.4);
  for (const [x, y, r] of [[-11, -9, 9], [10, -10, 10], [0, -17, 10], [-2, -6, 11]]) { smooth(blobPts(x, y, r, r * 0.8, 9, sd + x, 0.12, 0.5), true); ctx.fillStyle = '#6cc04a'; ctx.fill(); }
  const n = Math.round(clamp(b.berries, 0, 1) * 7);
  for (let i = 0; i < n; i++) { const x = (hs(sd, 10 + i) - 0.5) * 34, y = -5 - hs(sd, 20 + i) * 18; dot(x, y, 3); dot(x, y, 2, '#9a5fc0'); }
  ctx.restore();
}

export function drawAcorn(a) {
  ctx.save(); ctx.translate(a.x, a.y); ctx.rotate((hs(a.seed, 1) - 0.5) * 1.6);
  ctx.globalAlpha = a.dying !== undefined ? clamp(a.dying, 0, 1) : 1;
  blob(0, -2.5, 3, 3.6, '#c9966b', a.seed, 7, 0.05, 0.2, 1.8);
  blob(0, -5.4, 3.4, 1.8, '#8a5a34', a.seed + 1, 7, 0.05, 0.2, 1.6);
  ctx.restore();
}

/** Where the nest sits in its tree. */
export const nestAt = n => { const t = S.trees[n.tree]; return t ? { x: t.x + 19 * t.size, y: t.y - 93 * t.size, t } : null; };   // in the fork near the top, clear of where the apples hang
/** The nest (drawn in front of its tree): twigs, then eggs, then hungry chicks, with a parent bird coming and going. */
export function drawNest(n) {
  const at = nestAt(n);
  if (!at) return;
  const sd = n.seed;
  ctx.save(); ctx.translate(at.x, at.y);
  if (n.stage !== 'building' || (S.clock - n.since) > 30) {
    if (n.stage === 'eggs') for (const x of [-4, 0, 4]) blob(x, -4, 2.6, 3.4, '#cfe8ff', sd + x, 7, 0.05, 0.15, 1.6);
    if (n.stage === 'chicks') for (const [i, x] of [-5, 0, 5].entries()) {
      const up = Math.max(0, Math.sin(S.now * 5 + i * 2)) * 2.5;
      blob(x, -5 - up, 3.2, 3.2, '#ffe66d', sd + i, 7, 0.05, 0.2, 1.6);
      line([[x - 1.6, -5 - up], [x, -7.5 - up], [x + 1.6, -5 - up]], sd + 5 + i, 1.4, '#ff8a3c', 0.1);   // an open beak
    }
    smooth(blobPts(0, 0, 10, 4.5, 9, sd + 9, 0.1, 0.4), true); ctx.fillStyle = '#a8794a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
    for (let i = 0; i < 4; i++) line([[-8 + i * 4, 1 - (i % 2) * 2], [-4 + i * 4, -1 + (i % 2) * 2]], sd + 12 + i, 1.2, '#6b4a2a', 0.3);
  }
  if (n.stage !== 'flown' && nightAmt() < 0.5) {   // the parent: away for a bit, then back to the nest
    const u = (S.now * 0.13 + hs(sd, 3)) % 1, out = Math.sin(clamp(u * 2, 0, 1) * Math.PI);
    const x = 12 + out * 70, y = -12 - out * 34 + Math.sin(S.now * 3) * 2, flap = out > 0.05 ? Math.sin(S.now * 22) * 5 : 0;
    blob(x, y, 5, 3.6, '#8fb8ff', sd + 20, 7, 0.05, 0.2, 1.8);
    line([[x - 2, y - 1], [x - 5, y - 4 - flap]], sd + 21, 2, '#000', 0.1); line([[x + 4, y], [x + 7.5, y + 0.6]], sd + 22, 1.6, '#ff8a3c', 0.1);
    dot(x + 2.4, y - 1, 0.8);
  }
  ctx.restore();
}

// Chalk drawings on the ground: flattened, the way things on the ground look from here.
const CHALK = ['#ff8fc7', '#8fb8ff', '#b7a6ff', '#ffab76', '#7fd6a0'];
const DOODLES = {
  sun: (c, sd) => { ring(0, 0, 9, c, sd); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; line([[Math.cos(a) * 13, Math.sin(a) * 13], [Math.cos(a) * 19, Math.sin(a) * 19]], sd + i, 2, c, 0.6); } },
  flower: (c, sd) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ring(Math.cos(a) * 9, Math.sin(a) * 9, 6, c, sd + i); } ring(0, 0, 4, '#ffab76', sd + 9); },
  face: (c, sd) => { ring(0, 0, 15, c, sd); line([[-6, -4], [-5.5, -4]], sd + 1, 3, c, 0.2); line([[5, -4], [5.5, -4]], sd + 2, 3, c, 0.2); line([[-7, 4], [0, 9], [7, 4]], sd + 3, 2, c, 0.5); },
  spiral: (c, sd) => { const pts = []; for (let i = 0; i < 26; i++) { const a = i * 0.55, r = 1.5 + i * 0.62; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } line(pts, sd, 2, c, 0.5); },
  hopscotch: (c, sd) => { for (let i = 0; i < 5; i++) { const x = -22 + i * 11; line([[x, -6], [x + 10, -6], [x + 10, 6], [x, 6], [x, -6]], sd + i, 1.8, c, 0.5); } },
  star: (c, sd) => { const pts = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, r = i % 2 ? 7 : 16; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } line(pts, sd, 2, c, 0.5); },
};
export const DOODLE_KINDS = Object.keys(DOODLES);
function ring(x, y, r, c, sd) { smooth(blobPts(x, y, r, r, 9, sd, 0.08, 0.5), true); ctx.lineWidth = 2; ctx.strokeStyle = c; ctx.stroke(); }
export function drawDoodle(d) {
  ctx.save(); ctx.translate(d.x, d.y); ctx.scale(1, 0.55);
  ctx.globalAlpha = 0.85 * clamp(d.done, 0, 1) * (d.dying !== undefined ? clamp(d.dying, 0, 1) : 1);
  (DOODLES[d.kind] || DOODLES.sun)(CHALK[Math.floor(hs(d.seed, 1) * CHALK.length)], d.seed);
  ctx.restore();
}

/** A fern, or a patch of clover. Decoration (like the tufts of grass), though critters do go looking through the clover. */
export function drawSprig(s) {
  const sd = s.seed;
  ctx.save(); ctx.translate(s.x, s.y);
  if (s.kind === 'fern') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.42, len = 13 + hs(sd, i) * 6, ex = Math.cos(a) * len, ey = Math.sin(a) * len;
      line([[0, 0], [ex * 0.5 + (i - 2), ey * 0.6], [ex, ey + 3]], sd + i, 3, '#7ccf52', 0.3);
    }
  } else for (let i = 0; i < 7; i++) {
    const x = (hs(sd, i) - 0.5) * 26, y = (hs(sd, 10 + i) - 0.5) * 9;
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + hs(sd, 20 + i); dot(x + Math.cos(a) * 2.1, y + Math.sin(a) * 1.5, 1.9, '#8fd94a'); }
  }
  ctx.restore();
}

/** Where a house's lantern hangs: on a post by the front corner. */
export const lanternAt = h => ({ x: h.x + (HOUSE.w / 2 + 12) * HOUSE.scale, y: h.y + 3 });
export function drawLantern(h) {
  const p = lanternAt(h), sd = h.seed + 300, lit = lanternLit(h);
  ctx.save(); ctx.translate(p.x, p.y);
  shade(6, 2.5);
  tube([[0, 0], [0, -34]], 3.6, WOOD, sd); line([[0, -34], [-8, -34]], sd + 1, 2.6);
  line([[-8, -34], [-8, -30]], sd + 2, 1.4, '#000', 0.1);
  box([[-12, -30], [-4, -30], [-4.5, -20], [-11.5, -20]], lit ? '#ffe66d' : '#e8eef5', sd + 3, 0.3, 2);
  box([[-13, -31.5], [-3, -31.5], [-5, -34], [-11, -34]], '#555', sd + 4, 0.2, 1.4);
  ctx.restore();
}
/** Is this house's lantern alight? Somebody lights each one at dusk (activities/chain.js), and they burn till morning. */
export const lanternLit = h => { const day = Math.floor(S.clock / 300) + 1, p = (S.clock % 300) / 300; return h.litDay === day ? p > 0.55 : h.litDay === day - 1 && p < 0.04; };
/** The lanterns that are alight, for the glow at night. */
export const litLanterns = () => S.houses.filter(h => h.lantern && h.progress >= 1 && lanternLit(h)).map(h => { const p = lanternAt(h); return { x: p.x - 8, y: p.y - 25 }; });

// ---- the second lot: the windmill, a squirrel, a rabbit, herb pots, ribbons, paths and gates ----

/** The windmill. Its sails turn all the time, and faster in a wind (m.spin is kept turning by activities/more.js). */
export function drawMill(m) {
  const g = m.progress, sd = m.seed;
  ctx.save(); ctx.translate(m.x, m.y);
  shade(30, 6);
  const top = -20 - 70 * clamp(g / 0.7, 0, 1);
  box([[-22, 0], [22, 0], [14, top], [-14, top]], '#fff3d6', sd, 0.7);
  if (g > 0.3) { box([[-6, 0], [6, 0], [6, -18], [-6, -18]], WOOD, sd + 1, 0.4, 2.2); dot(3, -9, 1.3); }
  if (g > 0.5) blob(0, -46, 5, 6, '#8fd3ff', sd + 2, 8, 0.05, 0.2, 2.2);
  if (g > 0.7) box([[-17, top], [17, top], [0, top - 22]], '#ee9450', sd + 3, 0.6);
  if (g > 0.85) {
    ctx.translate(0, top - 4); ctx.rotate(m.spin || 0);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      line([[0, 0], [0, -46]], sd + 10 + i, 3);
      if (g >= 1) box([[2, -12], [14, -12], [14, -44], [2, -44]], '#fffdf8', sd + 20 + i, 0.4, 2);
    }
    dot(0, 0, 4);
  }
  ctx.restore();
}

/** The squirrel: small, brown, and usually leaving with an acorn. */
export function drawSquirrel(q) {
  const sd = 77, d = q.dir;
  ctx.save(); ctx.translate(q.x, q.y - (q.up || 0) - Math.abs(Math.sin(S.now * 14)) * (q.moving ? 3 : 0)); ctx.scale(d, 1);
  smooth(blobPts(-8, -9, 5, 8, 8, sd, 0.12, 0.4), true); ctx.fillStyle = '#c98a4a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();   // the tail
  blob(0, -4, 6, 4.5, '#b9773a', sd + 1, 8, 0.06, 0.3, 2);
  blob(6, -8, 3.6, 3.4, '#b9773a', sd + 2, 7, 0.06, 0.2, 2);
  dot(7.4, -8.6, 0.9);
  if (q.has) { dot(9.5, -5, 2.4); dot(9.5, -5, 1.6, '#c9966b'); }
  ctx.restore();
}

/** The burrow, and whoever lives in it having a look round. */
export function drawBurrow(b) {
  const sd = b.seed, up = clamp(b.up || 0, 0, 1);
  ctx.save(); ctx.translate(b.x, b.y);
  blob(0, -2, 13, 4, '#c9a27a', sd, 9, 0.1, 0.3, 2);
  if (up > 0.02) {
    ctx.save(); ctx.beginPath(); ctx.rect(-14, -40, 28, 39); ctx.clip(); ctx.translate(0, (1 - up) * 22);
    for (const x of [-3, 3]) blob(x, -24, 2.2, 7, '#e9dccb', sd + 2 + x, 7, 0.05, 0.2, 2);
    blob(0, -11, 7, 7.5, '#e9dccb', sd + 5, 9, 0.05, 0.3, 2);
    dot(-2.6, -12, 1); dot(2.6, -12, 1); dot(0, -9, 1.1, '#ff8fa8');
    ctx.restore();
  }
  blob(0, 0, 10, 3.2, '#3b2a1a', sd + 1, 9, 0.06, 0.2, 1.6);
  ctx.restore();
}

/** Where a house's pot of herbs sits (the other side from the lantern), and where its gate stands. */
export const herbsAt = h => ({ x: h.x - (HOUSE.w / 2 + 10) * HOUSE.scale, y: h.y + 4 });
export const gateAt = h => ({ x: h.x, y: Math.min(h.y + 34, S.H - 10) });
export function drawHerbs(h) {
  const p = herbsAt(h), sd = h.seed + 400;
  ctx.save(); ctx.translate(p.x, p.y);
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.4; tube([[0, -8], [Math.cos(a) * 9, -8 + Math.sin(a) * 11]], 2.6, i % 2 ? '#7ccf52' : '#a6e36a', sd + i, 0.3); }
  box([[-7, -9], [7, -9], [5, 0], [-5, 0]], '#e8935a', sd + 9, 0.3, 2.2);
  ctx.restore();
}
export function drawGate(h) {
  const p = gateAt(h), sd = h.seed + 500;
  ctx.save(); ctx.translate(p.x, p.y);
  for (const x of [-15, 15]) tube([[x, 0], [x, -17]], 3.6, WOOD, sd + x);
  for (const y of [-6, -12]) line([[-14, y], [-3, y - 3]], sd + y, 2.2, '#000', 0.2);   // the gate itself, standing open
  line([[-3, -1], [-3, -16]], sd + 3, 2.4, '#000', 0.2);
  ctx.restore();
}
/**
 * The trodden path from a house's gate to the fire: a line of worn patches.
 * If the stream is in between it goes round by the bridge (and if there's no
 * bridge yet, it simply stops at the water's edge and picks up on the far side).
 */
export function drawPath(h) {
  const f = S.fire;
  if (!f) return;
  const from = gateAt(h), to = { x: f.x, y: f.y + 14 }, b = S.bridge, pts = [from];
  if (S.stream && b && b.progress >= 1 && b.ends && bankSide(from.x, from.y) !== bankSide(to.x, to.y)) {
    const near = b.ends.find(e => bankSide(e.x, e.y) === bankSide(from.x, from.y)), far = b.ends.find(e => e !== near);
    if (near && far) pts.push(near, far);
  }
  pts.push(to);
  const wet = (x, y) => inStream(x, y, 7) || (S.pond && inEllipse(x, y, S.pond, 6)) || (S.pool && inEllipse(x, y, S.pool, 10));
  ctx.fillStyle = '#efe3cf';
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], z = pts[k + 1], dx = z.x - a.x, dy = z.y - a.y, len = Math.hypot(dx, dy) || 1, n = Math.floor(len / 17);
    const onDeck = k === 1 && pts.length === 4;   // the stretch over the bridge itself: boards, not earth
    // Each stretch curves a little; if that would take it through the pond or the pool, it swings wider until it doesn't.
    const at = (t, bow) => { const q = Math.sin(t * Math.PI) * bow; return [a.x + dx * t - dy / len * q, a.y + dy * t + dx / len * q]; };
    const own = (hs(h.seed, 61 + k) - 0.5) * 36, side = own < 0 ? -1 : 1;
    const bow = [own, side * 45, -side * 45, side * 80, -side * 80, side * 120, -side * 120].find(q => { for (let i = 0; i <= n; i++) if (wet(...at(i / Math.max(1, n), q))) return false; return true; });
    for (let i = 0; i <= n && !onDeck; i++) {
      const [x, y] = at(i / Math.max(1, n), bow === undefined ? own : bow);
      if (wet(x, y)) continue;   // (no way round: it stops at the water and carries on beyond)
      ctx.beginPath(); ctx.ellipse(x + (hs(h.seed, 70 + i + k * 40) - 0.5) * 5, y, 7 + hs(h.seed, 90 + i + k * 40) * 3, 2.6, 0, 0, TAU); ctx.fill();
    }
  }
}
/** A ribbon somebody sewed: a bow on the side of the head. Called from the critter's own drawing. */
export function drawRibbon(color, x, y, seed) {
  for (const s of [-1, 1]) box([[x, y], [x + s * 6, y - 3.5], [x + s * 6, y + 3.5]], color, seed + s, 0.3, 1.8);
  dot(x, y, 2.2); dot(x, y, 1.3, color);
}

// ---- the third lot: things that join the others up ----

/** The rabbit out of its burrow, hopping about (activities/chain.js moves it). */
export function drawRabbit(r) {
  const sd = 88, hop = r.moving ? Math.abs(Math.sin(S.now * 11)) * 7 : 0;
  ctx.save(); ctx.translate(r.x, r.y - hop); ctx.scale(r.dir, 1);
  shade(9, 3);
  if (r.alert) ctx.rotate(-0.42);   // sat up on its haunches, having a look round
  blob(-6, -5, 3, 3, '#fff', sd, 6, 0.05, 0.2, 1.6);                       // tail
  blob(0, -6, 8.5, 6.5, '#e9dccb', sd + 1, 9, 0.05, 0.3, 2);
  for (const x of [4, 8]) blob(x, -19, 2, 6.5, '#e9dccb', sd + 2 + x, 7, 0.05, 0.2, 1.8);
  blob(7, -11, 5.2, 4.8, '#e9dccb', sd + 5, 8, 0.05, 0.2, 2);
  dot(8.6, -12, 0.9); dot(11.6, -10, 1, '#ff8fa8');
  if (r.nibbling) { const k = Math.sin(S.now * 18) * 0.8; line([[11, -8 + k], [15, -6 + k]], sd + 6, 2.4, '#ff9a3c', 0.1); }
  ctx.restore();
}
/** The soup pot, on the other side of the fire from the kettle, on the evenings there's soup. */
export function drawSoupPot(lit) {
  const f = S.fire, x = -34, sd = f.seed + 60;
  ctx.save(); ctx.translate(f.x, f.y);
  blob(x, 1, 10, 3.5, '#ddd', sd, 7, 0.1, 0.3, 2);
  blob(x, -8, 10, 7.5, '#555', sd + 1, 9, 0.05, 0.3, 2.2);
  blob(x, -14, 9, 2.8, '#ff9a3c', sd + 2, 8, 0.05, 0.2, 1.8);                  // the soup itself
  line([[x - 10, -12], [x - 14, -15]], sd + 3, 2.2); line([[x + 10, -12], [x + 14, -15]], sd + 4, 2.2);
  for (let i = 0; i < 2 && lit > 0.05; i++) { const t = (S.now * 0.45 + i * 0.5) % 1; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.5; line([[x - 3 + i * 6, -17 - t * 15], [x - 1 + i * 6 + Math.sin(t * 6) * 3, -23 - t * 15]], sd + 5 + i, 2, '#9aa0ad', 0.3); }
  ctx.globalAlpha = 1; ctx.restore();
}
/** The enormous pumpkin, carved: a face cut in it and a candle inside. */
export function drawJack(j) {
  const sd = j.seed, lit = nightAmt() > 0.15;
  ctx.save(); ctx.translate(j.x, j.y);
  shade(17, 4);
  blob(0, -12, 17, 13, '#ff9a3c', sd, 10, 0.05, 0.3);
  line([[0, -25], [2, -30]], sd + 1, 3, '#5fae3a', 0.2);
  const glow = lit ? '#ffe66d' : '#7a3c10';
  for (const x of [-6, 6]) box([[x - 3, -13], [x, -18], [x + 3, -13]], glow, sd + 2 + x, 0.2, 1.6);
  box([[-8, -8], [-4, -6], [0, -8], [4, -6], [8, -8], [5, -3], [-5, -3]], glow, sd + 9, 0.2, 1.6);
  ctx.restore();
}
/** Ice on the pond, on a frosty morning. `k` fades it in and out. */
export function drawIce(k) {
  const p = S.pond;
  if (!p || k <= 0) return;
  ctx.save(); ctx.globalAlpha = 0.85 * k;
  smooth(blobPts(p.x, p.y, p.rx - 2, p.ry - 2, 14, p.seed, 0.08, 0.3), true); ctx.fillStyle = '#eaf6ff'; ctx.fill();
  for (let i = 0; i < 5; i++) { const x = p.x + (hs(p.seed, 80 + i) - 0.5) * p.rx * 1.3, y = p.y + (hs(p.seed, 90 + i) - 0.5) * p.ry; line([[x - 9, y - 1], [x + 9, y + 1]], p.seed + 70 + i, 1.2, '#b9d9ef', 0.6); }   // the marks sliding leaves
  ctx.restore();
}
