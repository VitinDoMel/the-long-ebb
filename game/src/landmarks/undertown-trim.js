// A hundred years under water, on every house in Undertown: tiles, timbers, frames, sills, barnacles, weed, signs and washing.
import { Forge } from '../kit/forge.js';

const TAU = Math.PI * 2,
  CREAM = '#f0e2c4',
  TIMBER = '#5a4056',
  STONE = '#8f8a94',
  SHELL = '#eadfcb',
  WEEDS = ['#5f8f6a', '#7fa860', '#3f7f74'],
  INKS = ['#d8443a', '#f0b23a', '#3f8f8a', '#f6ead2', '#c06ab0'];

/** A clump of barnacles on a wall: `out` is the way the wall faces along x. */
function barnacles(f, x, y, z, out, n) {
  for (let k = 0; k < n; k++) {
    const r = f.random;
    f.tube(
      k % 3 ? SHELL : '#cfa9a0',
      x,
      y + (r() - 0.5) * 1.1,
      z + (r() - 0.5) * 1.3,
      0.1 + r() * 0.13,
      0.05,
      0.14 + r() * 0.12,
      6,
      0,
      0,
      (-out * Math.PI) / 2,
    );
  }
}
/** A strand of weed hung from the eaves, in three bent lengths. */
function weed(f, x, y, z, out, length) {
  const ink = WEEDS[Math.floor(f.random() * 3)],
    sway = (f.random() - 0.5) * 0.5,
    at = (t) => [x + out * (0.12 + Math.sin(t * 3) * 0.16), y - t * length, z + Math.sin(t * 4 + sway * 9) * 0.16 + sway * t],
    w = 0.2;
  f.on('double', () => {
    for (let k = 0; k < 4; k++) {
      const a = at(k / 4),
        b = at((k + 1) / 4),
        p = w * (1 - k / 5),
        q = w * (1 - (k + 1) / 5);
      f.quad(ink, [a[0], a[1], a[2] - p], [a[0], a[1], a[2] + p], [b[0], b[1], b[2] + q], [b[0], b[1], b[2] - q]);
    }
  });
}

/** Frame, sill, bars, shutters and sometimes a box of anemones. */
function windowTrim(f, x, y, z, out, ink) {
  const r = f.random;
  f.box(CREAM, x + out * 0.14, y + 1.08, z, 0.42, 0.24, 1.95).box(CREAM, x + out * 0.26, y - 1.1, z, 0.66, 0.2, 2.1);
  for (const e of [-1, 1]) f.box(CREAM, x + out * 0.12, y, z + e * 0.86, 0.4, 2, 0.2);
  f.box(TIMBER, x + out * 0.19, y, z, 0.1, 1.9, 0.11).box(TIMBER, x + out * 0.19, y + 0.2, z, 0.1, 0.11, 1.5);
  for (const e of [-1, 1])
    if (r() < 0.8)
      f.at(x + out * 0.2, y, z + e * 1.42, r() < 0.25 ? 0.16 : 0, 0, 0, () => {
        f.box(ink, 0, 0, 0, 0.12, 1.95, 0.78);
        for (let k = -2; k < 3; k++) f.box(TIMBER, out * 0.07, k * 0.36, 0, 0.04, 0.06, 0.62);
      });
  if (r() < 0.5)
    for (let k = 0; k < 4; k++) f.ball(k % 2 ? '#ef6f7a' : '#f3a64f', x + out * 0.42, y - 0.82, z - 0.6 + k * 0.4, 0.17, 0.2 + r() * 0.18, 0.17, 0);
}
/** The end wall under the gable: braced timbers, a lit window or two, weed and shells. Worked facing +x. */
function gable(f, w, h, i, end) {
  const r = f.random;
  f.box(STONE, 0.1, 1.3, 0, 0.3, 1.5, w + 0.2)
    .box(TIMBER, 0.14, h, 0, 0.3, 0.4, w + 0.3)
    .box(TIMBER, 0.1, h * 0.52, 0, 0.24, 0.34, w)
    .box(TIMBER, 0.12, h + 2.2, 0, 0.24, 4.2, 0.32);
  for (const e of [-1, 1]) {
    f.box(TIMBER, 0.1, (h + 2) / 2, e * (w / 2 - 0.18), 0.24, h - 2, 0.36)
      .box(TIMBER, 0.1, h * 0.76, e * w * 0.25, 0.2, h * 0.52, 0.26, e * 0.55)
      .box(TIMBER, 0.16, h + 2.35, e * (w / 4 + 0.1), 0.3, Math.hypot(w / 2, 4.6) + 0.5, 0.36, -e * Math.atan2(w / 2, 4.6));
  }
  const y = h * 0.26 + 1.2,
    lit = (i + (end > 0 ? 1 : 0)) % 2;
  for (const e of [-1, 1]) {
    const on = e > 0 ? lit : !lit;
    f.on(on ? 'glow' : 'solid', () => f.box(on ? '#ffcf7a' : '#3b3f66', 0.06, y, e * w * 0.24, 0.2, 1.9, 1.5));
    windowTrim(f, 0, y, e * w * 0.24, 1, INKS[(i + e + 5) % 5]);
  }
  f.on('glow', () => f.ball('#ffd98a', 0.1, h + 1.5, 0.75, 0.12, 0.42, 0.42, 1));
  f.ring(CREAM, 0.16, h + 1.5, 0.75, 0.52, 0.12, 0, Math.PI / 2, 0, TAU, 12);
  for (let k = 0; k < 8; k++) weed(f, 0.25, h - 0.2, (r() - 0.5) * w * 0.94, 1, 0.8 + r() * 2.6);
  for (let k = 0; k < 4; k++) barnacles(f, 0.1, 1 + r() * r() * (h - 2), (r() - 0.5) * (w - 1), 1, 10);
}

function tiles(f, w, h, d, ink, ink2) {
  const run = w / 2 + 0.6,
    slope = Math.atan2(5, run),
    rows = 7,
    long = Math.hypot(run, 5) / rows;
  for (const q of [-1, 1])
    for (let k = 0; k < rows; k++) {
      const t = (k + 0.5) / rows;
      for (let c = 0; c < 6; c++)
        f.box(
          (k + c) % 3 ? ink : ink2,
          q * run * (1 - t) + q * 0.08,
          h + 5 * t + 0.1,
          (c - 2.5) * ((d + 1.3) / 6) + (k % 2) * 0.16,
          long * 1.16,
          0.15,
          (d + 1.1) / 6 - 0.07,
          0,
          0,
          -q * (slope - 0.09),
        );
    }
  f.box(ink2, 0, h + 5.12, 0, 0.5, 0.3, d + 1.5);
}

/** house: { x, z, w, h, d, lean, s, i }, s being the side of the street it stands on. */
function house(f, { x, z, w, h, d, lean, s, i }) {
  const out = -s,
    X = (out * w) / 2,
    r = f.random;
  f.at(x, -1.2, z, lean, s * 0.06, lean, () => {
    tiles(f, w, h, d, i % 3 ? '#5b5186' : '#b25a5e', i % 3 ? '#463d6c' : '#8f454f');
    f.box(STONE, X + out * 0.1, 1.3, 0, 0.3, 1.5, d + 0.2);
    for (let k = 0; k < 7; k++) f.box(k % 2 ? '#a39aa2' : '#79758a', X + out * 0.2, 0.9 + (k % 2) * 0.62, ((k - 3) * d) / 7, 0.24, 0.5, d / 8);
    for (const e of [-1, 1])
      for (let y = 2.4; y < h - 0.4; y += 1.1)
        f.box(CREAM, X + out * 0.03, y, e * (d / 2 - 0.3 - (Math.round(y / 1.1) % 2) * 0.18), 0.24, 0.62, 0.7 + (Math.round(y / 1.1) % 2) * 0.36);
    if (i % 2 === 0 || h > 12) {
      for (let y = 6.3; y < h; y += 4) f.box(TIMBER, X + out * 0.12, y, 0, 0.26, 0.36, d);
      for (const e of [-1, 0, 1]) f.box(TIMBER, X + out * 0.1, (h + 6.3) / 2, e * d * 0.24, 0.22, h - 6.3, 0.3);
    }
    f.box(TIMBER, X + out * 0.24, h - 0.12, 0, 0.7, 0.3, d + 0.9);
    // frames, sills, bars and shutters round windows that stand where the walls put them
    for (const wz of [-3, 3])
      for (let wy = 4; wy < h; wy += 4) {
        windowTrim(f, X, wy + 0.6, wz, out, INKS[(i + wy) % 5]);
      }
    f.box(CREAM, X + out * 0.16, 4.62, 0, 0.5, 0.3, 2.7);
    for (const e of [-1, 1]) f.box(CREAM, X + out * 0.14, 2.6, e * 1.16, 0.4, 3.9, 0.26);
    f.ball('#f0b23a', X + out * 0.24, 2.6, 0.65, 0.12).box(STONE, X + out * 0.8, 0.95, 0, 1.4, 0.4, 2.6);
    // what each door says it was: a hanging board, or a striped awning
    if (i % 3 === 0)
      f.beam(TIMBER, [X, 5.7, 1.8], [X + out * 2, 5.7, 1.8], 0.07, 0.06, 5)
        .box(INKS[i % 5], X + out * 1.3, 4.95, 1.8, 1.2, 1, 0.12)
        .ball(CREAM, X + out * 1.3, 4.95, 1.8, 0.27, 0.27, 0.12, 1);
    else if (i % 3 === 1)
      f.on('double', () => {
        for (let k = 0; k < 6; k++)
          f.quad(
            k % 2 ? CREAM : INKS[i % 3],
            [X, 5.5, -1.8 + k * 0.6],
            [X, 5.5, -1.2 + k * 0.6],
            [X + out * 1.7, 4.7, -1.2 + k * 0.6],
            [X + out * 1.7, 4.7, -1.8 + k * 0.6],
          );
      });
    for (const e of [-1, 1]) f.at(0, 0, (e * d) / 2, 0, (-e * Math.PI) / 2, 0, () => gable(f, w, h, i, e));
    for (let k = 0; k < 4; k++) barnacles(f, X + out * 0.12, 1.2 + r() * r() * (h - 2), (r() - 0.5) * (d - 1), out, 9);
    for (let k = 0; k < 9; k++) weed(f, X + out * 0.3, h - 0.2, (r() - 0.5) * d, out, 0.8 + r() * 2.4);
    f.tube('#c9705a', w * 0.25 - 0.3, h + 6, -d * 0.2, 0.22, 0.28, 0.8, 7).tube('#c9705a', w * 0.25 + 0.3, h + 6, -d * 0.2, 0.22, 0.28, 0.6, 7);
  });
}

/** Washing strung from house to house, high enough to walk under, low enough to frame the tower. */
function washing(f, z, y, n) {
  const at = (t) => [-8.6 + t * 17.2, y - Math.sin(t * Math.PI) * 1.1, z];
  for (let k = 0; k < 10; k++) f.beam('#d8c398', at(k / 10), at((k + 1) / 10), 0.035, 0.035, 3);
  for (let k = 0; k < n; k++) {
    const t = 0.07 + (k / n) * 0.88,
      a = at(t),
      b = at(t + 0.055),
      long = 1 + f.random() * 0.8,
      blow = 0.35 + f.random() * 0.3;
    f.on('double', () => f.quad(INKS[k % 5], a, b, [b[0], b[1] - long, z + blow], [a[0], a[1] - long * 0.92, z + blow * 0.7]));
  }
}

/** The chapel tower: courses of stone, hands and hours on the lit dial, a doorway, weed on the ledges. */
function chapel(f) {
  f.at(0, -1, -58, 0, 0, 0.05, () => {
    for (const y of [5, 10, 15.9, 24.6]) f.box(CREAM, 0, y, 8, 8.7, 0.5, 7.7);
    for (const e of [-1, 1]) {
      for (let y = 1; y < 25; y += 1.5) f.box(Math.round(y) % 2 ? '#aeb4ac' : '#dfe2d2', e * 3.86, y, 11.3, 0.7, 0.9, 0.7);
      f.box('#a9afa6', e * 5.4, 4, 9.6, 1.5, 8, 2.2).box(CREAM, e * 5.4, 8.1, 9.6, 1.9, 0.4, 2.6);
    }
    f.on('glow', () => f.box('#ffcf7a', 0, 15.05, 11.75, 0.16, 1.1, 0.1).box('#ffcf7a', 0.36, 14.75, 11.75, 0.8, 0.16, 0.1, 0, 0, 0.35));
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      f.box(CREAM, Math.cos(a) * 2.15, 14.6 + Math.sin(a) * 2.15, 11.7, 0.42, 0.14, 0.2, 0, 0, a);
    }
    f.ring(CREAM, 0, 6.8, 11.8, 2.1, 0.3, 0, 0, 0, Math.PI, 12);
    for (const e of [-1, 1]) f.box(CREAM, e * 2.1, 3.6, 11.8, 0.6, 6.6, 0.6);
    f.box(STONE, 0, 0.9, 13, 6, 0.5, 2.6).box(STONE, 0, 1.3, 12.4, 5, 0.5, 1.6);
    for (let k = 0; k < 14; k++) f.at(-3.9 + k * 0.6, 24.4, 11.9, 0, -Math.PI / 2, 0, () => weed(f, 0, 0, 0, 1, 1.4 + f.random() * 3.4));
    for (let k = 0; k < 12; k++) f.tube(SHELL, (f.random() - 0.5) * 7, 1.2 + f.random() * 4, 11.5, 0.2, 0.08, 0.24, 6, Math.PI / 2);
  });
}

/** Everything above, for the street `wonders.js` laid out. Returns a forge to pour into the town's own. */
export function trimUndertown(houses) {
  const f = new Forge(777);
  f.shade = 0.07;
  houses.forEach((one) => house(f, one));
  chapel(f);
  washing(f, -34, 9.4, 9);
  washing(f, -9, 8.6, 7);
  washing(f, 22, 9, 8);
  return f;
}
