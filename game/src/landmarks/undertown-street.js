// What the people of Undertown left out in the street: the tram line, its cobbles, a handcart, a boat, crates and pots.
import { Forge } from '../kit/forge.js';

const TAU = Math.PI * 2,
  IRON = '#5b5670',
  RUST = '#a4583f',
  WOOD = '#9a6a48',
  DARK = '#6b4a3d',
  CREAM = '#f0e2c4',
  STONES = ['#8f8aa0', '#7a7590', '#a39aa8', '#6f6a88'];

/** What feet should stop at: x, z, radius, height. */
export const IN_THE_WAY = [
  [5.7, -10.4, 1.1, 1.1],
  [-5.6, -15.6, 1.3, 0.9],
  [-5.5, -9.4, 0.8, 1.2],
  [6.6, -19.6, 0.8, 0.6],
  [-6.2, 7, 1, 1.2],
];

const line = (z) => -1.5 + Math.sin(z * 0.045) * 1.1;
/** Two rails down the middle of the street, on cobbles the sand has half taken back. */
function tramway(f) {
  const r = f.random;
  for (let z = -44; z < 40; z += 2)
    for (const e of [-0.72, 0.72])
      f.beam(RUST, [line(z) + e, 0.05, z], [line(z + 2) + e, 0.05, z + 2.04], 0.075, 0.075, 4).beam(
        '#c9c2cf',
        [line(z) + e, 0.115, z],
        [line(z + 2) + e, 0.115, z + 2.04],
        0.03,
        0.03,
        4,
      );
  for (let z = -44; z < 40; z += 0.58)
    for (let k = -3; k <= 3; k++) {
      if (r() < 0.2 + Math.abs(k) * 0.13) continue;
      f.box(
        STONES[Math.floor(r() * 4)],
        line(z) + k * 0.46 + (Math.round(z / 0.58) % 2) * 0.2,
        0.0 + r() * 0.03,
        z,
        0.4,
        0.09,
        0.5,
        (r() - 0.5) * 0.08,
        (r() - 0.5) * 0.16,
        (r() - 0.5) * 0.08,
      );
    }
}
function handcart(f) {
  f.box(WOOD, 0, 0.78, 0, 1.3, 0.1, 2)
    .box(DARK, 0.62, 0.98, 0, 0.07, 0.32, 2)
    .box(DARK, -0.62, 0.98, 0, 0.07, 0.32, 2)
    .box(DARK, 0, 0.98, -0.98, 1.3, 0.32, 0.07);
  for (const e of [-1, 1]) {
    f.ring('#d8443a', e * 0.78, 0.55, -0.1, 0.5, 0.055, 0, Math.PI / 2, 0, TAU, 14);
    for (let k = 0; k < 4; k++) f.box(CREAM, e * 0.78, 0.55, -0.1, 0.05, 0.96, 0.06, (k * Math.PI) / 4);
    f.beam(WOOD, [e * 0.5, 0.78, 0.9], [e * 0.42, 0.42, 2.3], 0.045, 0.04, 5);
  }
  // the lamplighter's oil cans and his spare globe, still lit
  for (const [x, z, ink] of [
    [-0.3, -0.5, '#3f8f8a'],
    [0.25, -0.6, '#d9a441'],
    [0.3, 0.05, '#3f8f8a'],
  ])
    f.tube(ink, x, 0.83, z, 0.21, 0.19, 0.5, 8).tube(ink, x, 1.33, z, 0.19, 0.05, 0.16, 8).ring('#2c3350', x, 1.56, z, 0.09, 0.02, 0, 0, 0, TAU, 8);
  f.tube('#2c3350', -0.25, 0.83, 0.35, 0.22, 0.2, 0.12, 8).on('glow', () => f.ball('#3f9f96', -0.25, 1.12, 0.35, 0.18, 0.24, 0.18, 1));
}
/** A rowing boat hauled up and turned over, somebody's name still on it. */
function upturned(f) {
  const rib = (t) => {
    const w = Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.62) * 0.95 * (t > 0.8 ? 1.12 - (t - 0.8) * 1.2 : 1);
    return [-1, -0.72, 0, 0.72, 1].map((u) => [u * w, 0.12 + (1 - u * u) * 0.78, (t - 0.5) * 4.2]);
  };
  f.on('double', () => f.loft([0, 0.2, 0.4, 0.6, 0.8, 1].map(rib), (k, j) => (j === 0 || j === 3 ? CREAM : k % 2 ? '#3f8f8a' : '#378079')));
  f.beam('#d8443a', [0, 0.92, -2.1], [0, 0.94, 2.1], 0.06, 0.06, 4)
    .beam(WOOD, [1.35, 0.06, -1.4], [1.15, 0.1, 1.5], 0.05, 0.05, 5)
    .box(WOOD, 1.38, 0.07, -1.7, 0.24, 0.05, 0.7);
}
const crate = (f, x, y, z, s, turn) =>
  f.at(x, y, z, 0, turn, 0, () => {
    f.box(WOOD, 0, s / 2, 0, s, s, s);
    for (const e of [-1, 1])
      for (const v of [0.08, 0.92]) f.box(DARK, 0, s * v, (e * s) / 2, s * 1.04, 0.1, 0.05).box(DARK, (e * s) / 2, s * v, 0, 0.05, 0.1, s * 1.04);
  });
const pot = (f, x, y, z, turn) =>
  f.at(x, y, z, 0, turn, 0, () => {
    for (let k = 0; k < 4; k++) f.ring(DARK, 0, 0.02, -0.45 + k * 0.3, 0.36, 0.035, 0, 0, 0, Math.PI, 8);
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * Math.PI;
      f.beam(
        '#d8c398',
        [Math.cos(a) * 0.36, 0.02 + Math.sin(a) * 0.36, -0.48],
        [Math.cos(a) * 0.36, 0.02 + Math.sin(a) * 0.36, 0.48],
        0.022,
        0.022,
        4,
      );
    }
  });
const barrel = (f, x, z) =>
  f
    .tube(WOOD, x, 0, z, 0.36, 0.44, 0.5, 10)
    .tube(WOOD, x, 0.5, z, 0.44, 0.36, 0.5, 10)
    .tube(IRON, x, 0.2, z, 0.42, 0.43, 0.09, 10)
    .tube(IRON, x, 0.72, z, 0.43, 0.41, 0.09, 10);

/** Returns a forge to pour into the town's own; its ground is y = 0. */
export function furnishStreet() {
  const f = new Forge(4242);
  f.shade = 0.06;
  tramway(f);
  f.at(5.7, 0, -10.4, 0, 0.5, 0, () => handcart(f));
  f.at(-5.6, 0, -15.6, 0, 0.35, 0, () => upturned(f));
  crate(f, -5.7, 0, -9.6, 0.9, 0.3);
  crate(f, -5.2, 0, -8.6, 0.62, -0.4);
  crate(f, -5.75, 0.9, -9.55, 0.55, 0.8);
  pot(f, -4.3, 0, -9.7, 0.7);
  pot(f, -4.2, 0, -11, -0.3);
  f.box(WOOD, 6.6, 0.48, -19.6, 0.55, 0.09, 2.1).box(WOOD, 6.86, 0.86, -19.6, 0.08, 0.4, 2.1);
  for (const e of [-1, 1]) f.box(IRON, 6.6, 0.24, -19.6 + e * 0.85, 0.5, 0.48, 0.09);
  barrel(f, -6.4, 6.6);
  barrel(f, -5.8, 7.6);
  crate(f, 6.4, 0, 4, 0.8, 0.5);
  pot(f, 5.4, 0, 3.4, 1);
  barrel(f, 6.5, -28.5);
  return f;
}
