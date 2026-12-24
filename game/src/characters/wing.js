// The sail she carries rolled on her pack: it slides out, the leading edges swing apart, the cloth snaps full. She hangs under it
// from four straps and flies it by the bar in her hands, so the body always follows the sail a little late.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { clothMaterial } from '../world/atmosphere.js';
import { clamp, ease } from '../kit/random.js';

const RED = '#e0432f',
  CREAM = '#fff0d0',
  GOLD = '#f0b23a',
  WOOD = '#8a5a34',
  BRASS = '#d9a441',
  STRAP = '#5f4238';
const SPREAD = 1.04, // how far each leading edge swings from the keel, radians
  EDGE = 2.6,
  KEEL = 2.05,
  NOSE = new THREE.Vector3(0, 0.06, -1.15);
const GORES = 5, // strips of cloth on each side
  ROWS = 5;
/** Where the straps meet, above the ground she would stand on, and what turns about it: the sail one way, her body the other. */
export const HANG = new THREE.Vector3(0, 2.12, -0.08);
export const GRIPS = [-1, 1].map((s) => new THREE.Vector3(s * 0.36, -1.06, -0.7));

const up = new THREE.Vector3(0, 1, 0),
  way = new THREE.Vector3(),
  p = new THREE.Vector3(),
  q = new THREE.Vector3();
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const piece = (seed, work) => {
  const f = new Forge(seed);
  f.shade = 0.03;
  work(f);
  return f.group();
};
/** A cord or spar one metre long, laid between two points each frame. */
const cord = (ink, r) => piece(9, (f) => f.beam(ink, [0, 0, 0], [0, 1, 0], r, r, 5));
function lay(mesh, a, b) {
  way.copy(b).sub(a);
  const long = way.length() || 1e-3;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(up, way.divideScalar(long));
  mesh.scale.set(1, long, 1);
}

export class Wing {
  constructor(root) {
    this.open = 0; // 0 rolled on the pack .. 1 flying
    this.fill = 0; // how full the cloth is; overshoots when it snaps
    this.speed = 0; // of the filling
    this.rush = 0; // how hard the air goes by
    this.bank = this.pitch = 0;
    this.frame = new THREE.Group();
    this.frame.rotation.order = 'YXZ';
    this.frame.visible = false;
    root.add(this.frame);
    this.keel = piece(71, (f) =>
      f
        .beam(WOOD, NOSE.toArray(), [0, 0.02, NOSE.z + KEEL + 0.12], 0.034, 0.026, 6)
        .ball(BRASS, ...NOSE.toArray(), 0.06, 0.05, 0.08, 1)
        .ring(BRASS, 0, -0.03, 0, 0.06, 0.014, 0, 0, 0, Math.PI * 2, 8),
    );
    this.edges = [-1, 1].map(() => {
      const spar = piece(72, (f) =>
        f.beam(WOOD, [0, 0, 0], [0, 0, EDGE + 0.06], 0.034, 0.02, 6).ball(BRASS, 0, 0, EDGE + 0.06, 0.035, 0.035, 0.035, 1),
      );
      spar.position.copy(NOSE);
      return spar;
    });
    this.cross = [-1, 1].map(() => cord(WOOD, 0.022));
    this.wires = Array.from({ length: 6 }, () => cord('#3a3342', 0.006));
    // the bar: two uprights and the piece her hands close on, bound in red where they go
    this.bar = piece(73, (f) => {
      const [l, r] = GRIPS,
        wide = 0.56;
      for (const s of [-1, 1])
        f.beam(WOOD, [s * 0.05, 0, -0.2], [s * wide, l.y, l.z], 0.022, 0.02, 6).ball(BRASS, s * wide, l.y, l.z, 0.034, 0.034, 0.034, 1);
      f.beam(WOOD, [-wide, l.y, l.z], [wide, r.y, r.z], 0.021, 0.021, 6);
      for (const s of [-1, 1]) f.beam(RED, [s * 0.27, l.y, l.z], [s * 0.45, l.y, l.z], 0.029, 0.029, 6);
    });
    this.cloth = this.weave();
    this.frame.add(this.keel, ...this.edges, ...this.cross, ...this.wires, this.bar, this.cloth);
    // straps from the pack and the belt to the ring under the keel; they live beside the frame because she swings
    this.straps = Array.from({ length: 4 }, () => cord(STRAP, 0.014));
    root.add(...this.straps);
  }
  weave() {
    this.grid = [];
    const color = [],
      c = new THREE.Color();
    for (const s of [-1, 1])
      for (let g = 0; g < GORES * 2; g++)
        for (let r = 0; r < ROWS; r++) {
          const gore = g >> 1;
          c.set(r === ROWS - 1 ? GOLD : gore % 2 ? CREAM : RED);
          for (const [a, b] of [
            [0, 0],
            [0, 1],
            [1, 1],
            [0, 0],
            [1, 1],
            [1, 0],
          ]) {
            this.grid.push([(s * (g + a)) / (GORES * 2), (r + b) / ROWS]);
            color.push(c.r, c.g, c.b);
          }
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(this.grid.length * 3), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(this.grid.length * 3).fill(0.577), 3));
    const m = new THREE.Mesh(g, clothMaterial);
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
  }
  /** A point of the cloth: across -1..1 from edge to edge, along 0 at the nose .. 1 at the trailing edge. */
  point(across, along, angle, time, out) {
    const a = Math.abs(across),
      s = Math.sign(across),
      // the trailing edge is cut in scallops, a point on every seam
      seam = Math.abs(Math.sin(a * GORES * Math.PI)),
      far = KEEL + (EDGE - KEEL) * a * a - seam * 0.16 - Math.sin(a * Math.PI) * 0.34,
      d = along * far,
      turn = s * a * angle,
      // each side bellies between keel and edge; the side she leans away from fills more
      belly = Math.sin(a * Math.PI) * (0.18 + 0.44 * this.fill * (1 - s * this.bank * 0.5)) * Math.sin(Math.min(1, along * 1.15) * Math.PI * 0.62),
      loose = 1 - clamp(this.fill, 0, 1),
      ripple =
        Math.sin(time * (9 + this.rush * 6) - along * 7 + a * 9 * s) *
        along *
        along *
        Math.sin(a * Math.PI) *
        (0.018 + this.rush * 0.03 + loose * 0.13);
    return out.set(NOSE.x + Math.sin(turn) * d, NOSE.y + 0.03 + belly * (1 - loose * 1.6) + ripple, NOSE.z + Math.cos(turn) * d);
  }
  /** s: the pose of the body. hook(k, out): where strap k is sewn on, in the root's space. */
  update(dt, s, hook) {
    const was = this.open;
    this.open = clamp(this.open + (s.gliding ? dt / 0.5 : -dt / 0.28), 0, 1);
    this.frame.visible = this.open > 0;
    for (const strap of this.straps) strap.visible = this.open > 0.12;
    if (!this.open) {
      this.fill = this.speed = 0;
      this.bank = this.pitch = 0;
      return;
    }
    const o = this.open,
      spread = smooth(0.25, 0.85, o);
    // full of wind: a stiff spring, struck when the edges lock
    const want = spread * (0.72 + clamp((s.lift ?? 0) * 0.4 + (s.rise + 3) * 0.02, -0.12, 0.4)) + Math.sin(s.time * 1.7) * 0.03 * o;
    this.locked = was < 0.85 && o >= 0.85; // the moment it cracks open
    if (this.locked) this.speed = 7;
    this.speed = this.speed + ((want - this.fill) * 210 - this.speed * 13) * dt;
    this.fill = clamp(this.fill + this.speed * dt, 0, 1.35);
    this.rush = ease(this.rush, clamp(s.speed / 16, 0, 1) + (s.lift ? 0.5 : 0), 3, dt);
    this.bank = ease(this.bank, -(s.lean ?? 0) * 0.95 + (s.lift ? Math.sin(s.time * 2.3) * 0.05 : 0), 6, dt);
    this.pitch = ease(this.pitch, clamp(0.1 + s.rise * 0.018, -0.06, 0.3) + (s.low ?? 0) * 0.3 + (s.lift ? Math.sin(s.time * 3.1) * 0.03 : 0), 4, dt);
    const f = this.frame,
      size = 0.3 + 0.7 * smooth(0, 0.5, o);
    // out of the pack, up, and over her head
    f.position.copy(HANG);
    f.position.y -= (1 - smooth(0, 0.55, o)) * 0.75;
    f.position.z += (1 - smooth(0, 0.55, o)) * 0.4;
    f.scale.setScalar(size);
    f.rotation.set(this.pitch - (1 - smooth(0, 0.6, o)) * 0.9, 0, this.bank);
    const angle = 0.05 + (SPREAD - 0.05) * spread;
    this.edges.forEach((e, i) => (e.rotation.y = (i ? 1 : -1) * angle));
    this.cross.forEach((c, i) => {
      const side = i ? 1 : -1;
      lay(c, q.set(0, 0.03, NOSE.z + Math.cos(angle) * 1.45 + 0.1), p.set(side * Math.sin(angle) * 1.45, 0.05, NOSE.z + Math.cos(angle) * 1.45));
    });
    this.bar.rotation.x = -(1 - smooth(0.3, 0.8, o)) * 1.2;
    this.bar.updateMatrix();
    this.wires.forEach((w, i) => {
      const side = i % 2 ? 1 : -1;
      q.set(side * 0.56, GRIPS[0].y, GRIPS[0].z).applyMatrix4(this.bar.matrix);
      if (i < 2) p.copy(NOSE);
      else if (i < 4) p.set(side * Math.sin(angle) * 1.5, 0.03, NOSE.z + Math.cos(angle) * 1.5);
      else p.set(0, 0, NOSE.z + KEEL);
      lay(w, q, p);
    });
    const at = this.cloth.geometry.attributes.position;
    this.grid.forEach(([a, b], i) => {
      this.point(a, b, angle, s.time, p);
      at.setXYZ(i, p.x, p.y, p.z);
    });
    at.needsUpdate = true;
    f.updateMatrix();
    q.set(0, -0.06, 0).applyMatrix4(f.matrix);
    this.straps.forEach((strap, k) => lay(strap, q, hook(k, p)));
  }
  /** Where a hand closes on the bar, in the root's space. */
  grip(k, out) {
    return out.copy(GRIPS[k]).applyMatrix4(this.bar.matrix).applyMatrix4(this.frame.matrix);
  }
}
