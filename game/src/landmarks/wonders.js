// The ten wonders of the sea floor, each modelled by its own function, with the places a traveller can stand on them.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { trimUndertown } from './undertown-trim.js';
import { furnishStreet, IN_THE_WAY } from './undertown-street.js';
import { WONDERS } from '../places.js';
import { addPost, addBlock } from '../play/solids.js';
import { groundHeight } from '../world/terrain.js';

const TAU = Math.PI * 2;
const BONE = '#f3e6cc',
  BONE2 = '#e2cfae',
  RUST = '#a8553a',
  RUST2 = '#7d3f3a',
  NAVY = '#2b3a63',
  CREAM = '#f6ead2',
  RED = '#d8443a',
  BRASS = '#d9a441',
  TEAL = '#3f8f8a',
  WOOD = '#9a6a48',
  WOOD2 = '#7d5340',
  IRON = '#39405c';

/** Turn a local point on a place into the world. */
const out = (p, turn, x, z) => [p.x + x * Math.cos(turn) + z * Math.sin(turn), p.z - x * Math.sin(turn) + z * Math.cos(turn)];

function marigoldFerry(f, p, y) {
  const turn = 0.62,
    heel = 0.09;
  f.at(0, -2.6, 0, 0, turn, heel, () => {
    f.hull(92, 21, 13, [RUST2, RUST, RUST, NAVY, NAVY, CREAM], 0.32, 0.8, 22);
    f.box('#c79d6e', 0, 12.4, 6, 17.5, 0.6, 70);
    f.box(CREAM, 0, 15.6, 6, 14, 6, 52)
      .box('#e8d6b6', 0, 20.6, 4, 12.5, 4.2, 42)
      .box(CREAM, 0, 24.2, -10, 11, 3.4, 12)
      .box(RED, 0, 26.2, -10, 12.4, 0.6, 13.4);
    f.box('#c79d6e', 0, 18.75, 6, 16, 0.4, 56).box('#c79d6e', 0, 22.85, 4, 14.6, 0.35, 45);
    for (const s of [-1, 1])
      for (let k = 0; k < 14; k++) {
        f.box(k % 5 === 2 ? '#ffd98a' : '#3b4a78', s * 7.02, 16, -17 + k * 3.5, 0.12, 1.9, 1.7);
        if (k < 11) f.box('#3b4a78', s * 6.27, 20.8, -13 + k * 3.4, 0.12, 1.7, 1.6);
        f.beam(CREAM, [s * 7.8, 18.9, -20 + k * 3.9], [s * 7.8, 22.8, -20 + k * 3.9], 0.12, 0.12, 4);
      }
    for (const z of [2, 17]) {
      f.tube(RED, 0, 22.8, z, 2.9, 2.6, 11, 12, -0.12).at(0, 22.8, z, -0.12, 0, 0, () =>
        f.tube(CREAM, 0, 6, 0, 2.82, 2.72, 2.4, 12).tube(IRON, 0, 10.6, 0, 2.75, 2.75, 1, 12),
      );
    }
    f.beam(WOOD, [0, 12, -36], [0, 34, -33], 0.35, 0.2).beam(WOOD, [0, 12, 40], [0, 30, 42], 0.35, 0.2);
    for (let k = 0; k < 16; k++) {
      const t = k / 15;
      f.at(0, 33.5 - Math.sin(t * Math.PI) * 4 - t * 4, -33 + t * 75, 0, 0, 0, () =>
        f.on('double', () => f.quad([RED, BRASS, TEAL, CREAM][k % 4], [0, 0, -1.6], [0, 0, 1.6], [0, -2.4, 0.1], [0, -2.4, -0.1])),
      );
    }
    for (const s of [-1, 1])
      for (const z of [-4, 10, 24]) f.at(s * 9.4, 19.6, z, 0, 0, s * 0.2, () => f.hull(6.4, 2.2, 1.4, [CREAM, CREAM, RED], 0.2, 0.7, 6));
    // paddle wheels, half buried
    for (const s of [-1, 1]) {
      f.ring(RED, s * 11.4, 6, 8, 7, 0.45, 0, Math.PI / 2, 0, TAU, 20);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * TAU;
        f.box(k % 2 ? CREAM : RED, s * 11.4, 6 + Math.sin(a) * 6, 8 + Math.cos(a) * 6, 2.8, 0.3, 2.2, -a, 0, 0);
      }
    }
  });
  // gangway up to the deck, then the deck itself
  const [gx, gz] = out(p, turn, 20.5, 20);
  f.at(20.5 * Math.cos(turn) + 20 * Math.sin(turn), 0, -20.5 * Math.sin(turn) + 20 * Math.cos(turn), 0, turn - Math.PI / 2, 0, () => {
    f.box('#c79d6e', 0, 5.1, 0, 3.6, 0.4, 27, -Math.atan2(10.6, 24), 0, 0);
  });
  addBlock(gx, gz, 3.6, 24.6, turn - Math.PI / 2, y - 1, y - 0.1, y + 10.4);
  const [dx, dz] = out(p, turn, 0, 6);
  addBlock(dx, dz, 17, 68, turn, y - 6, y + 10.3);
  addBlock(dx, dz, 14, 52, turn, y + 10, y + 16.4);
}

function grandmotherWhale(f, p, y) {
  const n = 19,
    spine = (t) => [Math.sin(t * 2.6) * 9, 13 + Math.sin(t * Math.PI) * 8 - t * 9, -38 + t * 96];
  const pts = [],
    r = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    pts.push(spine(t));
    r.push(1.7 * (1 - t * 0.72));
  }
  f.limb(BONE, pts, r, 8);
  for (let i = 0; i <= 26; i++) {
    const [x, h, z] = pts[i],
      k = 1 - (i / 26) * 0.7;
    f.box(BONE2, x, h + 1.6 * k, z, 0.7 * k, 3.4 * k, 1.3 * k).box(BONE2, x, h, z, 5.4 * k, 0.6 * k, 1.1 * k);
  }
  for (let i = 0; i < n; i++) {
    const t = 0.05 + (i / n) * 0.6,
      [x, h, z] = spine(t),
      w = 14.5 * Math.sin(0.55 + (i / n) * 2.3),
      thick = 0.95 - i * 0.022;
    for (const s of [-1, 1]) {
      if ((i === 7 && s > 0) || (i === 12 && s < 0)) {
        f.limb(
          BONE2,
          [
            [x + s * w, -0.4, z - 3],
            [x + s * (w + 5), 0.6, z + 4],
            [x + s * (w + 9), 0.2, z + 9],
          ],
          [0.8, 0.7, 0.3],
        );
        continue;
      }
      f.limb(
        i % 3 ? BONE : BONE2,
        [
          [x, h, z],
          [x + s * w * 0.72, h + 0.6, z + 0.6],
          [x + s * w, h * 0.62, z + 1.2],
          [x + s * w * 0.98, h * 0.28, z + 1.4],
          [x + s * w * 0.72, -1.4, z + 0.8],
        ],
        [thick, thick, thick * 0.92, thick * 0.8, thick * 0.4],
        7,
      );
    }
    for (const s of [-1, 1]) {
      const [ax, az] = [p.x + x + s * w * 0.86, p.z + z + 1.2];
      addPost(ax, az, 0.9, y - 2, y + 7);
    }
  }
  // the skull: long jaws, a brow, two dark eyes
  f.at(0, 7.4, -47, 0.1, 0.06, 0, () => {
    f.ball(BONE, 0, 4, 3, 9, 7.4, 10, 2);
    f.loft(
      [
        [-1, 8.2, 0, 6],
        [-0.55, 7.2, -14, 5],
        [0, 4.6, -28, 3.4],
        [0.4, 1.4, -39, 1.8],
      ].map(([, w, z, h]) => [
        [-w, 0, z],
        [-w * 0.75, h * 0.8, z],
        [0, h * 1.25, z],
        [w * 0.75, h * 0.8, z],
        [w, 0, z],
        [0, -0.8, z],
      ]),
      (a, i) => (i % 2 ? BONE : BONE2),
      true,
    );
    for (const s of [-1, 1]) {
      f.limb(
        BONE2,
        [
          [s * 8.6, -2, 4],
          [s * 10.6, -6.4, -12],
          [s * 7, -7, -27],
          [s * 1.2, -6.4, -37],
        ],
        [1.5, 1.4, 1.1, 0.6],
        7,
      );
      f.ball('#3b2f4d', s * 8.1, 4.6, -1, 1.5, 2, 2.4, 1);
    }
  });
  addPost(p.x, p.z - 45, 8.5, y - 2, y + 16);
  // a camp in the ribs: awning and lantern strings
  f.on('double', () => {
    for (let k = 0; k < 6; k++)
      f.quad(
        k % 2 ? RED : CREAM,
        [-9 + k * 3, 6.6 - Math.abs(k - 2.5) * 0.3, 4],
        [-6 + k * 3, 6.6 - Math.abs(k - 1.5) * 0.3, 4],
        [-6 + k * 3, 5.2 - Math.abs(k - 1.5) * 0.3, 13],
        [-9 + k * 3, 5.2 - Math.abs(k - 2.5) * 0.3, 13],
      );
  });
  for (let k = 0; k < 9; k++) {
    const t = k / 8;
    f.on('glow', () => f.ball(k % 2 ? '#ffcf7a' : '#ff9f6a', -10 + t * 20, 9.4 - Math.sin(t * Math.PI) * 2.6, 2, 0.36, 0.45, 0.36, 1));
  }
  f.box(WOOD, -4, 0.5, 8, 2.4, 1, 1.4, 0, 0.3).box(WOOD2, 4, 0.7, 9, 1.4, 1.4, 1.4, 0, 0.8).tube(TEAL, 6, 0, 6.4, 0.6, 0.6, 1.5, 8);
}

function threeAnchors(f, p, y) {
  for (const [x, z, h, lean, turn, ink] of [
    [0, -4, 36, 0.08, 0.3, IRON],
    [-23, 10, 27, -0.16, 1.2, RUST2],
    [22, 13, 30, 0.2, -0.7, '#4a5570'],
  ]) {
    f.at(x, -2, z, 0, turn, lean, h / 30, () => {
      f.tube(ink, 0, 3, 0, 1.35, 0.95, 25, 8)
        .ring(ink, 0, 30.6, 0, 2.9, 0.62, 0, 0, 0, TAU, 14)
        .box(ink, 0, 24.4, 0, 1.8, 1.8, 17)
        .ball(ink, 0, 24.4, 8.8, 1.3)
        .ball(ink, 0, 24.4, -8.8, 1.3);
      for (const s of [-1, 1])
        f.limb(
          ink,
          [
            [0, 2.4, 0],
            [s * 5.6, 3.6, 0],
            [s * 9.4, 7.8, 0],
            [s * 10.8, 13.2, 0],
          ],
          [1.5, 1.35, 1.1, 0.5],
          8,
        ).at(s * 9.6, 10.4, 0, 0, 0, s * -0.42, () => f.box(ink, 0, 0, 0, 1.1, 5.4, 5));
      for (let k = 0; k < 5; k++) f.tube(CREAM, 0, 9 + k * 3, 0, 1.36 - k * 0.05, 1.33 - k * 0.05, 0.4, 8);
    });
    addPost(p.x + x, p.z + z, h / 18, y - 2, y + h);
  }
  // the long chain, looping between them
  const chain = [];
  for (let k = 0; k < 44; k++) {
    const t = k / 43;
    chain.push([-23 + t * 45 + Math.sin(t * 9) * 3, Math.max(0.6, 26 * Math.pow(Math.abs(t - 0.5) * 2, 3)), 11 + Math.sin(t * 6) * 7]);
  }
  chain.forEach((c, k) => {
    const d = chain[Math.min(43, k + 1)];
    f.ring(k % 2 ? RUST : RUST2, c[0], c[1], c[2], 1.05, 0.26, 0, Math.atan2(d[0] - c[0], d[2] - c[2]) + Math.PI / 2, k % 2 ? 0 : 0.3, TAU, 8);
  });
}

function bellChoir(f, p, y) {
  const r = f.random;
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      d = 7 + Math.sqrt(i) * 8.4,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      s = 0.8 + r() * 0.9,
      ink = [RED, TEAL, BRASS, NAVY, RED][i % 5];
    f.at(x, -0.6, z, (r() - 0.5) * 0.8, r() * TAU, (r() - 0.5) * 0.7, s, () => {
      f.tube(ink, 0, 0, 0, 2.1, 2.5, 1.7, 10).tube(CREAM, 0, 1.7, 0, 2.5, 1.9, 0.6, 10);
      for (let k = 0; k < 4; k++) {
        const b = (k / 4) * TAU + 0.4;
        f.beam(ink, [Math.cos(b) * 1.8, 2.2, Math.sin(b) * 1.8], [Math.cos(b) * 0.5, 8, Math.sin(b) * 0.5], 0.14, 0.11, 4);
      }
      f.ring(ink, 0, 5, 0, 1.2, 0.1, Math.PI / 2, 0, 0, TAU, 10)
        .tube(BRASS, 0, 4.4, 0, 1, 0.45, 1.5, 9)
        .ball(BRASS, 0, 6.1, 0, 0.35);
      f.box(IRON, 0, 8.4, 0, 1.3, 1, 1.3);
      f.on('glow', () => f.ball(i % 3 ? '#ffb46a' : '#8ff0e0', 0, 9.3, 0, 0.45, 0.6, 0.45));
    });
    addPost(p.x + x, p.z + z, 1.9 * s, y - 2, y + 3.4 * s);
  }
  f.at(0, 0, 0, 0, 0.5, 0.04, () => {
    // the great one in the middle still stands
    f.tube(RED, 0, -1, 0, 4.6, 5.4, 4, 12).tube(CREAM, 0, 3, 0, 5.4, 4, 1.2, 12);
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * TAU;
      f.beam(RED, [Math.cos(b) * 4, 4, Math.sin(b) * 4], [Math.cos(b) * 1.2, 21, Math.sin(b) * 1.2], 0.3, 0.24, 5);
    }
    f.ring(RED, 0, 11, 0, 2.9, 0.2, Math.PI / 2, 0, 0, TAU, 14)
      .tube(BRASS, 0, 9, 0, 2.6, 1.1, 4, 12)
      .ball(BRASS, 0, 13.4, 0, 0.8)
      .box(IRON, 0, 22, 0, 3, 2.2, 3);
    f.on('glow', () => f.ball('#ffd98a', 0, 24.4, 0, 1.1, 1.4, 1.1));
  });
  addPost(p.x, p.z, 5, y - 2, y + 4);
}

function kelpwoodForest(f, p, y) {
  const r = f.random;
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996,
      d = 9 + Math.sqrt(i) * 11.2,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      h = 24 + r() * 26,
      bend = r() * TAU;
    const gy = groundHeight(p.x + x, p.z + z) - y,
      pts = [],
      rad = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      pts.push([x + Math.sin(t * 5 + bend) * 2.4 * t, gy - 1 + t * h, z + Math.cos(t * 4 + bend) * 2.4 * t]);
      rad.push(1.15 * (1 - t * 0.7));
    }
    const ink = ['#5f7f5a', '#7a8f55', '#4d7468'][i % 3];
    f.limb(ink, pts, rad, 7);
    for (let k = 2; k <= 8; k++)
      for (const s of [-1, 1]) {
        const [bx, by, bz] = pts[k],
          b = bend + k * 1.3 + (s > 0 ? 0 : Math.PI),
          l = 5.6 - k * 0.3,
          cx = Math.cos(b),
          cz = Math.sin(b);
        f.ball('#c9b25a', bx + cx * 1.1, by, bz + cz * 1.1, 0.55, 0.75, 0.55);
        f.on('double', () =>
          f.quad(
            k % 2 ? '#9aa84f' : '#7f9a52',
            [bx + cx * 1.3, by + 0.2, bz + cz * 1.3],
            [bx + cx * l - cz * 0.9, by - 0.6, bz + cz * l + cx * 0.9],
            [bx + cx * (l + 2.6), by - 3.8, bz + cz * (l + 2.6)],
            [bx + cx * l + cz * 0.9, by - 1, bz + cz * l - cx * 0.9],
          ),
        );
      }
    addPost(p.x + x, p.z + z, 1.1, y + gy - 2, y + gy + h);
  }
}

function hourglassArch(f, p, y) {
  const inks = ['#e0637a', '#f08a78', '#c84f7a', '#f6b08a'];
  const lobe = (y0, y1, r0, r1, n) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = a + 0.9;
      f.limb(
        inks[i % 4],
        [
          [Math.cos(a) * r0, y0, Math.sin(a) * r0],
          [Math.cos((a + b) / 2) * (r0 + r1) * 0.42, (y0 + y1) / 2, Math.sin((a + b) / 2) * (r0 + r1) * 0.42],
          [Math.cos(b) * r1, y1, Math.sin(b) * r1],
        ],
        [2.6, 1.9, 1.4],
        7,
      );
    }
  };
  lobe(-2, 21, 20, 5.4, 11);
  lobe(21, 44, 5.4, 19, 11);
  f.ring('#f6b08a', 0, 21, 0, 5.6, 1.5, Math.PI / 2, 0, 0, TAU, 14).ring('#c84f7a', 0, 44, 0, 18.6, 1.9, Math.PI / 2, 0, 0, TAU, 22);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU,
      h = 3 + f.random() * 8;
    f.limb(
      inks[i % 4],
      [
        [Math.cos(a) * 18.6, 44, Math.sin(a) * 18.6],
        [Math.cos(a) * 20, 44 + h * 0.6, Math.sin(a) * 20],
        [Math.cos(a) * 19.4, 44 + h, Math.sin(a) * 19.4],
      ],
      [1, 0.8, 0.4],
      5,
    ).ball('#ffd9a8', Math.cos(a) * 19.4, 44 + h, Math.sin(a) * 19.4, 0.8);
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    addPost(p.x + Math.cos(a) * 19.4, p.z + Math.sin(a) * 19.4, 2.3, y - 2, y + 6);
  }
}

function ladderOfBoats(f, p, y) {
  const inks = [
    [RED, CREAM],
    [TEAL, CREAM],
    [NAVY, BRASS],
    ['#e08a4c', CREAM],
    ['#6d4c86', CREAM],
  ];
  let h = 0;
  for (let i = 0; i < 9; i++) {
    const s = 1.5 - i * 0.11,
      [a, b] = inks[i % 5];
    f.at(Math.sin(i * 1.7) * 1.6, h - 0.4, Math.cos(i * 2.1) * 1.6, 0.03 * Math.sin(i), i * 1.15 + 0.4, 0.05 * Math.cos(i * 3), s, () => {
      f.hull(19, 6.6, 3.6, [WOOD2, a, a, b], 0.3, 0.7, 10).box(WOOD, 0, 2.6, 1, 5.4, 0.3, 14);
      if (i % 2) f.box(CREAM, 0, 4, 3, 2.8, 2.6, 3.4).box(a, 0, 5.4, 3, 3.3, 0.3, 4);
    });
    addBlock(p.x + Math.sin(i * 1.7) * 1.6, p.z + Math.cos(i * 2.1) * 1.6, 6 * s, 15 * s, i * 1.15 + 0.4, y + h - 1, y + h + 2.75 * s);
    h += 3.9 * s;
  }
  f.beam(WOOD, [0, h, 0], [0, h + 13, 0], 0.3, 0.14);
  f.on('double', () => f.quad(RED, [0, h + 12.6, 0], [6.5, h + 11.4, 1], [6, h + 8.8, 0.6], [0, h + 9, 0]));
  for (const [x, z, t, k] of [
    [-24, 9, 0.7, 0],
    [22, 17, 2.4, 1],
    [25, -16, 4.2, 2],
    [-18, -22, 5.2, 3],
    [3, 31, 1.4, 4],
  ]) {
    f.at(x, -0.7, z, 0.06, t, 0.42, () => {
      f.hull(17, 6, 3.4, [WOOD2, inks[k][0], inks[k][0], inks[k][1]], 0.3, 0.7, 10).beam(WOOD, [0, 1, -2], [0, 13, -2], 0.22, 0.12);
    });
    addPost(p.x + x, p.z + z, 3, y - 2, y + 3);
  }
}

function brassMinnow(f, p, y) {
  f.at(0, 4.4, 0, 0.12, 0.8, 0.2, () => {
    f.ball(BRASS, 0, 0, 0, 5.2, 5.4, 14, 2)
      .ring('#8a5a34', 0, 0, -7, 4.7, 0.4, 0, 0, 0, TAU, 18)
      .ring('#8a5a34', 0, 0, 2, 5.4, 0.4, 0, 0, 0, TAU, 18)
      .ring('#8a5a34', 0, 0, 9, 4.1, 0.4, 0, 0, 0, TAU, 18);
    f.tube(BRASS, 0, 4.6, -1, 2.4, 2, 4, 10)
      .tube('#8a5a34', 0, 8.6, -1, 2.2, 1.6, 0.6, 10)
      .beam('#8a5a34', [0.8, 8, 0], [0.8, 14, 0], 0.22)
      .box('#8a5a34', 0.8, 14, -0.7, 0.6, 0.6, 1.8);
    f.on('glow', () => {
      f.ball('#ffdf9a', 0, 0.8, -12.4, 2.5, 2.5, 2, 1);
      for (const s of [-1, 1]) for (const z of [-5, 0, 5]) f.ball('#ffcf7a', s * 4.7, 1.2, z, 0.8, 1, 1, 1);
    });
    f.box('#b9793c', 0, 3, 14, 0.5, 7, 5, 0.3).box('#b9793c', 0, -3, 14, 0.5, 6, 5, -0.3).box('#b9793c', 0, 0, 14.5, 11, 0.5, 4);
    for (let k = 0; k < 4; k++) f.box('#e9c27a', 0, 0, 17.4, 0.9, 6.4, 0.3, 0, 0, (k * Math.PI) / 4);
  });
  addPost(p.x, p.z, 5.6, y - 2, y + 9);
}

function pearlBeds(f, p, y) {
  const r = f.random;
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      d = i ? 10 + Math.sqrt(i) * 7.6 : 0,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      s = i ? 0.7 + r() * 0.8 : 2.3,
      open = 0.5 + r() * 0.4;
    f.at(x, 0, z, 0, r() * TAU, 0, s, () => {
      for (const up of [0, 1]) {
        const n = 13,
          fan = [];
        for (let k = 0; k <= 5; k++) {
          const t = k / 5,
            row = [];
          for (let j = 0; j <= n; j++) {
            const b = (j / n - 0.5) * 2.7,
              q = t * (5.4 + (j % 2 ? 0.7 : 0));
            row.push([Math.sin(b) * q, Math.sin(t * 2.5) * 1.5 * (up ? 1 : -1) + (up ? 0.4 : 1), -Math.cos(b) * q]);
          }
          fan.push(row);
        }
        f.at(0, 0.4, 2.6, up ? open : 0, 0, 0, () =>
          f.on('double', () => f.loft(fan, (k, j) => (j % 2 ? ['#b99ad6', '#8a6cb8'][up] : ['#e8d4f0', '#a98ccc'][up]))),
        );
      }
      f.on('glow', () => f.ball(i ? '#e8f4ff' : '#c9b8ff', 0, 1.9, -0.6, 0.95, 0.95, 0.95, 2));
    });
    addPost(p.x + x, p.z + z, 3.2 * s, y - 2, y + 2 * s);
  }
}

function undertownStreet(f, p, y) {
  const r = f.random,
    walls = ['#7fa8a6', '#d98f7c', '#e8c98f', '#8c7fae', '#c9d0c0'],
    houses = [];
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1,
      z = -42 + Math.floor(i / 2) * 16 + r() * 3,
      x = s * (13 + r() * 3),
      w = 9 + r() * 3,
      h = 7 + r() * 8,
      d = 10 + r() * 3,
      lean = (r() - 0.5) * 0.12;
    f.at(x, -1.2, z, lean, s * 0.06, lean, () => {
      f.box(walls[i % 5], 0, h / 2, 0, w, h, d);
      f.loft(
        [
          [
            [-w / 2 - 0.6, h, -d / 2 - 0.6],
            [0, h + 5, -d / 2 - 0.6],
            [w / 2 + 0.6, h, -d / 2 - 0.6],
          ],
          [
            [-w / 2 - 0.6, h, d / 2 + 0.6],
            [0, h + 5, d / 2 + 0.6],
            [w / 2 + 0.6, h, d / 2 + 0.6],
          ],
        ],
        () => (i % 3 ? '#4d4470' : '#a2505a'),
      );
      f.on('double', () =>
        f.triangles([-w / 2, h, d / 2, w / 2, h, d / 2, 0, h + 4.6, d / 2, w / 2, h, -d / 2, -w / 2, h, -d / 2, 0, h + 4.6, -d / 2], walls[i % 5]),
      );
      f.box('#4a3550', (-s * w) / 2, 2.6, 0, 0.3, 3.8, 2);
      for (const wz of [-3, 3])
        for (let wy = 4; wy < h; wy += 4)
          f.on(r() < 0.45 ? 'glow' : 'solid', () =>
            f.box(r() < 2 && f.layer === 'glow' ? '#ffcf7a' : '#3b3f66', (-s * w) / 2, wy + 0.6, wz, 0.3, 1.9, 1.5),
          );
      f.box('#7d5340', w * 0.25, h + 4, -d * 0.2, 1.3, 4, 1.3);
    });
    houses.push({ x, z, w, h, d, lean, s, i });
    addBlock(p.x + x, p.z + z, w, d, s * 0.06, y - 3, y + h);
  }
  // the chapel at the end of the street, its bell still hung
  f.at(0, -1, -58, 0, 0, 0.05, () => {
    f.box('#c9d0c0', 0, 7, 0, 14, 14, 14)
      .box('#c9d0c0', 0, 13, 8, 8, 26, 7)
      .tube('#4d4470', 0, 26, 8, 6, 0.1, 16, 4, 0, Math.PI / 4)
      .ball(BRASS, 0, 42.6, 8, 0.7);
    for (const s of [-1, 1]) f.box('#3b2f4d', s * 0, 21.5, 11.6 * (s > 0 ? 1 : 0.4), 3.4, 5, 0.4);
    f.tube(BRASS, 0, 19.6, 11.7, 1.5, 0.7, 2.4, 9).box('#4a3550', 0, 3.4, 11.7, 3.6, 6.8, 0.4);
    f.on('glow', () => f.ring('#ffcf7a', 0, 14.6, 11.6, 1.6, 0.3, 0, 0, 0, TAU, 12));
  });
  addBlock(p.x, p.z - 55, 14, 21, 0, y - 3, y + 14);
  for (let k = 0; k < 6; k++) {
    const z = -40 + k * 16,
      s = k % 2 ? 1 : -1;
    f.beam(IRON, [s * 5.4, -1, z], [s * 5.4, 5, z + 0.2], 0.16, 0.12, 5).on('glow', () => f.ball('#8ff0e0', s * 5.4, 5.5, z + 0.2, 0.5, 0.7, 0.5));
  }
  f.pour(trimUndertown(houses)).pour(furnishStreet());
  for (const [x, z, r, top] of IN_THE_WAY) addPost(p.x + x, p.z + z, r, y - 1, y + top);
}

const BUILDERS = {
  marigold: marigoldFerry,
  grandmother: grandmotherWhale,
  anchors: threeAnchors,
  choir: bellChoir,
  kelpwood: kelpwoodForest,
  hourglass: hourglassArch,
  boats: ladderOfBoats,
  minnow: brassMinnow,
  pearls: pearlBeds,
  undertown: undertownStreet,
};

/** Build all ten. A generator, one wonder per step, for the loading screen. */
export function* raiseWonders(scene) {
  for (const [i, place] of WONDERS.entries()) {
    const y = groundHeight(place.x, place.z),
      f = new Forge(200 + i);
    BUILDERS[place.id](f, place, y);
    const g = f.group();
    g.position.set(place.x, y, place.z);
    g.traverse((m) => {
      if (m.isMesh) {
        m.geometry.computeBoundingSphere();
      }
    });
    scene.add(g);
    yield i / WONDERS.length;
  }
}
