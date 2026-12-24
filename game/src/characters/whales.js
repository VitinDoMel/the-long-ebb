// Grandmother's family: three whales who come back with the last of the water, and stay. They swim with the skiff and leap.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { groundHeight } from '../world/terrain.js';
import { clamp, ease, lerp, smoothstep } from '../kit/random.js';

const SIDES = 14,
  EVERY = 15, // seconds between one whale's leaps
  PACE = 0.17, // of the circle each second, on the whole: the same for all, so none runs into another
  LEAP = 3.4; // seconds in the air and out again
/** Along the body, nose first: [z, half width, height of the back, depth of the belly]. */
const BODY = [
  [-13.4, 0.5, 0.2, 0.5],
  [-12, 1.8, 0.8, 1.5],
  [-9, 2.8, 1.6, 2.7],
  [-5, 3.4, 2.4, 3.2],
  [0, 3.3, 2.7, 2.9],
  [4, 2.5, 2.3, 1.9],
  [8, 1.4, 1.5, 0.9],
  [12, 0.5, 0.7, 0.3],
];

function body() {
  const f = new Forge(210);
  f.shade = 0.03;
  const rings = BODY.map(([z, wide, back, belly]) =>
    Array.from({ length: SIDES }, (_, i) => {
      const a = (i / SIDES) * Math.PI * 2;
      return [Math.cos(a) * wide, Math.sin(a) * (Math.sin(a) > 0 ? back : belly), z];
    }),
  );
  f.on('double', () => {
    f.loft(rings, (r, i) => (i >= SIDES / 2 ? (i % 2 ? '#fff4dc' : '#ecd9bd') : i === 0 || i === SIDES / 2 - 1 ? '#5a78bd' : '#35498c'), true);
    for (const s of [-1, 1]) {
      f.quad('#35498c', [s * 2.9, -1, -7], [s * 3, -1.3, -4], [s * 8.4, -3, -0.6], [s * 7.4, -2.6, -2.8]);
      f.quad('#fff4dc', [s * 2.9, -1.2, -7], [s * 3, -1.5, -4], [s * 8.4, -3.2, -0.6], [s * 7.4, -2.8, -2.8]);
    }
    f.quad('#35498c', [0, 2.2, 4], [0, 1.6, 7], [0, 3.4, 6.8], [0, 3.2, 6.2]);
  });
  for (const s of [-1, 1]) f.ball('#1d1830', s * 2.75, -0.15, -9.2, 0.2, 0.24, 0.24, 1);
  for (const [x, y, z] of [
    [0.9, 1.2, -11],
    [-0.7, 1.5, -10],
    [1.6, 1.6, -8.5],
    [-1.9, 1.2, -9],
  ])
    f.ball('#f6ead2', x, y, z, 0.22, 0.16, 0.22, 0);
  return f.group();
}
function flukes() {
  const f = new Forge(211);
  f.shade = 0.03;
  f.on('double', () => {
    for (const s of [-1, 1]) f.quad('#35498c', [0, 0, 0], [s * 4.8, 0.1, 3.2], [s * 4, 0, 4], [0, 0, 2.4]);
  });
  return f.group();
}

/** A mother, her sister and a calf. turn: where on the circle they start; first: seconds to their first leap; own: how fast each rolls and beats. */
const POD = [
  { size: 1.7, turn: -0.83, reach: 41, first: 1.4, own: 0.72 },
  { size: 1.3, turn: -1.64, reach: 51, first: 5, own: 0.9 },
  { size: 0.75, turn: -2.33, reach: 45, first: 8.2, own: 1.35 },
];

export class Whales {
  constructor(scene) {
    this.pod = POD.map((one) => {
      const root = new THREE.Group(),
        tail = flukes();
      tail.position.set(0, 0.2, 11.4);
      root.add(body(), tail);
      root.scale.setScalar(one.size);
      root.rotation.order = 'YXZ';
      root.visible = false;
      scene.add(root);
      return { ...one, root, tail, depth: 0 };
    });
    this.home = false; // true once the sea is back
    this.centre = { x: 0, z: 0 };
    this.clock = 0;
    this.splashes = [];
  }
  /** Bring them to circle a place. */
  gather(x, z) {
    this.home = true;
    this.centre = { x, z };
    this.clock = 0;
    for (const w of this.pod) w.depth = 0;
  }
  /** skiff: the one being sailed, or null. */
  update(dt, level, skiff) {
    if (!this.home) return;
    this.clock += dt;
    if (skiff) {
      const near = 1 - Math.exp(-0.5 * dt),
        c = Math.cos(skiff.heading),
        s = Math.sin(skiff.heading);
      this.centre.x += (skiff.pos.x + c * 50 - s * 78 - this.centre.x) * near;
      this.centre.z += (skiff.pos.z + s * 50 + c * 78 - this.centre.z) * near;
    }
    for (const w of this.pod) this.swim(w, dt, level);
  }
  swim(w, dt, level) {
    const at = w.root.position,
      t = this.clock,
      // each dawdles and catches up in its own time, and swims now nearer, now wider
      a = w.turn + t * PACE + Math.sin(t * w.own * 0.21) * 0.13,
      reach = w.reach + Math.sin(t * w.own * 0.16 + w.turn) * 4,
      x = this.centre.x + Math.cos(a) * reach,
      z = this.centre.z + Math.sin(a) * reach;
    // where the water is thin they stay down
    w.depth = ease(w.depth, level - groundHeight(x, z) > 5 + w.size * 7 ? 1 : 0, 1.4, dt);
    w.root.visible = w.depth > 0.02;
    const since = (((this.clock - w.first) % EVERY) + EVERY) % EVERY,
      u = since / LEAP,
      up = clamp(4 * u * (1 - u), 0, 1),
      leaping = u < 1 ? 1 : Math.max(1 - smoothstep(0, 1.6, since - LEAP), smoothstep(EVERY - 1.8, EVERY, since)),
      roll = Math.sin(t * w.own + w.turn);
    const y = lerp(-2.2 + roll * 1.5, -9 + up * 19, leaping) * w.size;
    at.set(x, level + y - (1 - w.depth) * 16, z);
    w.root.rotation.set(
      lerp(Math.cos(t * w.own + w.turn) * 0.1, u < 1 ? 1.05 - u * 2.1 : 0.9 * (since > LEAP + 1.6 ? 1 : -1), leaping * 0.95),
      -a - Math.PI,
      u < 1 ? up * 0.5 : 0,
    );
    w.tail.rotation.x = Math.sin(t * w.own * 2.4 + w.turn) * 0.35;
    const before = u - dt / LEAP;
    for (const edge of [0.2, 0.84]) if (before < edge && u >= edge && w.depth > 0.5) this.splashes.push({ x, y: level, z, size: w.size });
  }
}
