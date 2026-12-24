// A small workshop for cut-paper models: push primitives with a colour, get one flat-shaded geometry back.
import * as THREE from 'three';
import { makeRandom } from './random.js';
import { solidMaterial, doubleMaterial, glowMaterial } from '../world/atmosphere.js';

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3();
const cache = new Map();
const shape = (key, make) => {
  if (!cache.has(key)) {
    const g = make();
    cache.set(key, g.index ? g.toNonIndexed() : g);
  }
  return cache.get(key);
};

export class Forge {
  constructor(seed = 1) {
    this.random = makeRandom(seed);
    // double is cloth and leaves, seen from both sides; shell is planking, seen from both sides and as hard as anything solid
    this.layers = { solid: { p: [], c: [] }, double: { p: [], c: [] }, shell: { p: [], c: [] }, glow: { p: [], c: [] } };
    this.stack = [new THREE.Matrix4()];
    this.shade = 0.05;
    this.layer = 'solid';
  }
  /** Work inside a moved, turned, scaled frame. */
  at(x, y, z, rx = 0, ry = 0, rz = 0, s = 1, work) {
    if (typeof s === 'function') {
      work = s;
      s = 1;
    }
    const m = new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? S.set(...s) : S.set(s, s, s));
    this.stack.push(new THREE.Matrix4().multiplyMatrices(this.stack.at(-1), m));
    work(this);
    this.stack.pop();
    return this;
  }
  on(layer, work) {
    const was = this.layer;
    this.layer = layer;
    work(this);
    this.layer = was;
    return this;
  }

  push(geometry, color, x, y, z, sx, sy, sz, rx, ry, rz) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)).premultiply(this.stack.at(-1));
    this.triangles(geometry.attributes.position.array, color, M);
    return this;
  }
  triangles(src, color, matrix = this.stack.at(-1)) {
    const { p, c } = this.layers[this.layer],
      base = new THREE.Color(color),
      flip = matrix.determinant() < 0;
    for (let i = 0; i < src.length; i += 9) {
      const k = 1 + (this.random() - 0.5) * 2 * this.shade;
      for (let v = 0; v < 3; v++) {
        const w = flip ? 2 - v : v;
        P.set(src[i + w * 3], src[i + w * 3 + 1], src[i + w * 3 + 2]).applyMatrix4(matrix);
        p.push(P.x, P.y, P.z);
        c.push(base.r * k, base.g * k, base.b * k);
      }
    }
    return this;
  }
  box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    return this.push(
      shape('box', () => new THREE.BoxGeometry(1, 1, 1)),
      color,
      x,
      y,
      z,
      w,
      h,
      d,
      rx,
      ry,
      rz,
    );
  }
  /** Cylinder or cone standing on its base at y. */
  tube(color, x, y, z, r0, r1, h, sides = 10, rx = 0, ry = 0, rz = 0) {
    const t = Math.round((r1 / Math.max(r0, 1e-4)) * 100) / 100;
    return this.at(x, y, z, rx, ry, rz, () =>
      this.push(
        shape(`tube${t}:${sides}`, () => new THREE.CylinderGeometry(t, 1, 1, sides).translate(0, 0.5, 0)),
        color,
        0,
        0,
        0,
        r0,
        h,
        r0,
        0,
        0,
        0,
      ),
    );
  }
  ball(color, x, y, z, rx, ry = rx, rz = rx, detail = 1, turn = 0) {
    return this.push(
      shape(`ball${detail}`, () => new THREE.IcosahedronGeometry(1, detail)),
      color,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      0,
      turn,
      0,
    );
  }
  ring(color, x, y, z, r, thick, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, sides = 18) {
    const t = Math.round((thick / r) * 200) / 200;
    return this.push(
      shape(`ring${t}:${arc.toFixed(2)}:${sides}`, () => new THREE.TorusGeometry(1, t, 6, sides, arc)),
      color,
      x,
      y,
      z,
      r,
      r,
      r,
      rx,
      ry,
      rz,
    );
  }
  /** A round beam between two points, optionally tapering. */
  beam(color, a, b, r0, r1 = r0, sides = 6) {
    const A = new THREE.Vector3(...a),
      D = new THREE.Vector3(...b).sub(A),
      len = D.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize());
    const t = Math.round((r1 / Math.max(r0, 1e-4)) * 100) / 100;
    const m = new THREE.Matrix4().compose(A, q, new THREE.Vector3(r0, len, r0)).premultiply(this.stack.at(-1));
    return this.triangles(
      shape(`tube${t}:${sides}`, () => new THREE.CylinderGeometry(t, 1, 1, sides).translate(0, 0.5, 0)).attributes.position.array,
      color,
      m,
    );
  }
  /** A run of beams through points with a radius for each. */
  limb(color, points, radii, sides = 7) {
    for (let i = 0; i < points.length - 1; i++) this.beam(color, points[i], points[i + 1], radii[i], radii[i + 1], sides);
    return this;
  }
  quad(color, a, b, c, d) {
    return this.triangles([...a, ...b, ...c, ...a, ...c, ...d], color);
  }
  /** Skin a list of cross sections (arrays of [x, y, z] with equal counts). `paint(ring, side)` picks the colour, or null to leave a gap. */
  loft(sections, paint, close = false) {
    for (let r = 0; r < sections.length - 1; r++) {
      const A = sections[r],
        B = sections[r + 1],
        n = A.length;
      for (let i = 0; i < (close ? n : n - 1); i++) {
        const j = (i + 1) % n;
        const ink = paint(r, i);
        if (ink) this.quad(ink, A[i], A[j], B[j], B[i]);
      }
    }
    return this;
  }
  /** A pitched roof, ridge along z: both slopes face the sky, and the eaves are seen from below as well. */
  gable(paint, w, d, eaves, ridge) {
    const ends = [d / 2, -d / 2].map((z) => [
      [-w / 2, eaves, z],
      [0, ridge, z],
      [w / 2, eaves, z],
    ]);
    return this.on('double', () => this.loft(ends, () => paint));
  }
  /** A boat hull, bow toward -z: length, beam, depth, sheer. Painted in bands from keel to rail. */
  hull(l, w, h, paints, sheer = 0.25, stern = 0.72, n = 14, gate = null) {
    const sections = [],
      ribs = paints.length;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        z = (t - 0.5) * l;
      const fat = Math.pow(Math.sin(Math.min(1, t / 0.55) * Math.PI * 0.5), 0.75) * (t > 0.55 ? 1 - (1 - stern) * Math.pow((t - 0.55) / 0.45, 2) : 1);
      const rail = h * (1 + sheer * Math.pow(Math.abs(t - 0.6) / 0.6, 2) * 1.6),
        keel = h * 0.55 * Math.pow(Math.max(0, 1 - t / 0.3), 2);
      const row = [];
      for (let k = -ribs; k <= ribs; k++) {
        const u = Math.abs(k) / ribs;
        row.push([
          Math.sign(k) * w * 0.5 * fat * Math.pow(u, 0.55) + (k === 0 ? 0 : 0),
          keel + (rail - keel) * Math.pow(u, 1.7),
          z - (1 - t) * (u * l * 0.05),
        ]);
      }
      sections.push(row);
    }
    this.on(this.layer === 'solid' ? 'shell' : this.layer, () =>
      this.loft(sections, (r, i) => (gate?.(r, i) ? null : paints[Math.min(ribs - 1, Math.floor(Math.abs(i + 0.5 - ribs)))])),
    );
    const last = sections.at(-1);
    this.on('shell', () => {
      for (let i = 0; i < ribs; i++)
        this.quad(paints[Math.min(ribs - 1, ribs - 1 - i)], last[i], last[i + 1], last[2 * ribs - 1 - i], last[2 * ribs - i]);
    });
    return this;
  }
  /** Take in everything another forge has made. */
  pour(other) {
    for (const k of Object.keys(this.layers))
      for (const a of ['p', 'c']) {
        const to = this.layers[k][a];
        for (const v of other.layers[k][a]) to.push(v);
      }
    return this;
  }
  geometry(layer = this.layer) {
    const { p, c } = this.layers[layer];
    if (!p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  }
  /** Finish: one group holding a mesh for each layer that was used. */
  group(shadow = true) {
    const group = new THREE.Group();
    for (const [layer, material] of [
      ['solid', solidMaterial],
      ['double', doubleMaterial],
      ['shell', doubleMaterial],
      ['glow', glowMaterial],
    ]) {
      const g = this.geometry(layer);
      if (!g) continue;
      const m = new THREE.Mesh(g, material);
      m.castShadow = shadow && layer !== 'glow';
      m.receiveShadow = layer !== 'glow';
      m.userData.firm = layer === 'solid' || layer === 'shell';
      group.add(m);
    }
    return group;
  }
}
