// A picture of a town's mayor, for the preview when a town's link is sent in
// a message. The server draws it itself, from nothing but the mayor's two
// colours and seed (which it has already checked), so there's no way to get a
// picture of your own choosing onto a link. No image library: the shapes are
// worked out pixel by pixel, and the PNG file is put together by hand.
import { deflateSync } from 'node:zlib';

const W = 600, H = 315, LW = 2.6;
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hs = (seed, i) => { const x = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); };

// Shapes, as "how far is this point from the edge" functions (negative inside).
const capsule = (ax, ay, bx, by, r) => (x, y) => {
  const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - dx * t, py - dy * t) - r;
};
const ellipse = (cx, cy, rx, ry) => (x, y) => { const k = Math.hypot((x - cx) / rx, (y - cy) / ry); return (k - 1) * Math.min(rx, ry); };
const box = (x0, y0, x1, y1) => (x, y) => { const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1); return dx || dy ? Math.hypot(dx, dy) : -Math.min(x - x0, x1 - x, y - y0, y1 - y); };

/** The critter, in the same proportions the game draws it (feet at 0,0; about 80 tall), waving. */
function critter(look) {
  const body = hex(look.body), head = hex(look.head), ink = [0, 0, 0], gold = [255, 210, 63];
  const hw = 0.94 + hs(look.seed, 1) * 0.14, hh = 0.94 + hs(look.seed, 2) * 0.14, gap = hs(look.seed, 3) * 1.6 - 0.4;
  const outlined = [   // drawn fat in ink first, then filled: one continuous outline, as in the game
    [capsule(-11, -33, -30, -18, 3), body], [capsule(11, -33, 27, -52, 3), body],                 // arms (the right one up, waving)
    [ellipse(-30, -18, 4.6, 4.6), body], [ellipse(27, -52, 4.6, 4.6), body],                      // hands
    [capsule(-6.5, -13, -7, -3, 5), body], [capsule(6.5, -13, 7, -3, 5), body],                   // legs
    [capsule(-7, -3, -15, -2.5, 3.5), body], [capsule(7, -3, 15, -2.5, 3.5), body],               // feet
    [box(-12, -39, 12, -11), body],
    [capsule(-10, -37, 10, -15, 2.3), gold],                                                      // the mayor's sash
    [ellipse(0, -57, 21 * hw, 20 * hh), head],
  ];
  const marks = [   // drawn on top, no outline
    [ellipse(4.3, -64.6, 1.6, 1.6), ink], [ellipse(8.9 + gap, -63.3, 1.6, 1.6), ink],       // eyes
    ...[[2.5, -53.5, 4.5, -51.3], [4.5, -51.3, 7.5, -50.8], [7.5, -50.8, 10.3, -52], [10.3, -52, 11.8, -54.2]].map(s => [capsule(...s, 0.9), ink]),   // the smile
    [ellipse(3.5, -22, 3.4, 3.4), ink], [ellipse(3.5, -22, 2.2, 2.2), [255, 243, 176]],           // the medal
  ];
  return { outlined, marks };
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = crcTable[(c ^ out[i]) & 255] ^ (c >>> 8);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, 8 + data.length);
  return out;
}

/** A PNG (600 x 315, the shape previews like) of this critter standing in a meadow. `look` is { seed, head, body }. */
export function mayorPicture(look) {
  const { outlined, marks } = critter(look), k = 3.1, ox = W / 2, oy = H - 34;   // critter units -> pixels
  const sky = hex('#fffdf8'), raw = Buffer.alloc(H * (1 + W * 3));
  const flowers = Array.from({ length: 9 }, (_, i) => [hs(look.seed, 40 + i) * W, H - 18 - hs(look.seed, 60 + i) * 62, hex(['#ff8fc7', '#b7a6ff', '#ff6e45', '#8fd3ff', '#ffab76'][i % 5])]).filter(f => Math.abs(f[0] - ox) > 95);
  for (let py = 0; py < H; py++) {
    const row = py * (1 + W * 3);
    for (let px = 0; px < W; px++) {
      let [r, g, b] = sky;
      const mix = (c, a) => { if (a <= 0) return; if (a > 1) a = 1; r += (c[0] - r) * a; g += (c[1] - g) * a; b += (c[2] - b) * a; };
      mix([173, 235, 60], (py - (H - 96 + Math.sin(px / 70 + look.seed) * 5)) / 2 * 0.5 + 0.5 > 1 ? 0.28 : 0);   // a wash of meadow along the bottom
      for (const [fx, fy, fc] of flowers) { const d = Math.hypot(px - fx, py - fy); mix([119, 221, 26], 0.5 - (Math.hypot(px - fx, (py - fy - 9) / 2.2) - 2.2)); mix(fc, 0.5 - (d - 6)); mix([255, 232, 51], 0.5 - (d - 2.4)); }
      mix([0, 0, 0], (0.5 - (ellipse(ox, oy + 3, 66, 15)(px, py))) * 0.09);                                       // shadow
      const x = (px - ox) / k, y = (py - oy) / k;
      if (x > -40 && x < 40 && y > -84 && y < 6) {
        let near = 99;
        for (const [sdf] of outlined) { const d = sdf(x, y); if (d < near) near = d; }
        mix([0, 0, 0], 0.5 - (near - LW) * k);
        for (const [sdf, c] of outlined) mix(c, 0.5 - sdf(x, y) * k);
        for (const [sdf, c] of marks) mix(c, 0.5 - sdf(x, y) * k);
      }
      const o = row + 1 + px * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;   // 8 bits a channel, RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
