// What you see is what stops you: the triangles that are drawn also turn feet, heads and hulls away. Railings, the undersides of
// stairs, handcarts, benches, boulders and coral all come from here; `solids.js` keeps only the smooth floors to walk on.
import * as THREE from 'three';

const CELL = 3,
  YARD = 14; // metres to a square: inside one shape, and between copies of small ones
const big = [],
  yards = new Map(),
  spots = new Map();
const a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  c = new THREE.Vector3(),
  hit = new THREE.Vector3(),
  from = new THREE.Vector3(),
  to = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  face = new THREE.Triangle(a, b, c),
  ray = new THREE.Ray();
const key = (u, v) => (u + 2048) * 4096 + v + 2048;

/** Triangles of one geometry, findable by where they stand on the ground. */
class Shape {
  constructor(geometry) {
    this.p = geometry.attributes.position.array;
    geometry.computeBoundingSphere();
    this.reach = geometry.boundingSphere.center.length() + geometry.boundingSphere.radius;
    const count = this.p.length / 9;
    this.all = Array.from({ length: count }, (_, i) => i);
    // the box round each triangle, so that the far ones cost next to nothing
    this.box = new Float32Array(count * 6);
    for (let i = 0; i < this.p.length; i++) {
      const at = Math.floor(i / 9) * 6 + (i % 3),
        v = this.p[i];
      this.box[at] = i % 9 < 3 ? v : Math.min(this.box[at], v);
      this.box[at + 3] = i % 9 < 3 ? v : Math.max(this.box[at + 3], v);
    }
    if (count < 150) return;
    this.cells = new Map();
    for (let i = 0; i < count; i++) {
      const [x0, x1, z0, z1] = this.span(i);
      for (let u = Math.floor(x0 / CELL); u <= Math.floor(x1 / CELL); u++)
        for (let v = Math.floor(z0 / CELL); v <= Math.floor(z1 / CELL); v++) {
          const k = key(u, v);
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k).push(i);
        }
    }
  }
  span(i) {
    const { p } = this,
      k = i * 9;
    return [
      Math.min(p[k], p[k + 3], p[k + 6]),
      Math.max(p[k], p[k + 3], p[k + 6]),
      Math.min(p[k + 2], p[k + 5], p[k + 8]),
      Math.max(p[k + 2], p[k + 5], p[k + 8]),
    ];
  }
  /** Every triangle that may lie within r of (x, z). */
  near(x, z, r) {
    if (!this.cells) return this.all;
    const u0 = Math.floor((x - r) / CELL),
      u1 = Math.floor((x + r) / CELL),
      v0 = Math.floor((z - r) / CELL),
      v1 = Math.floor((z + r) / CELL);
    if (u0 === u1 && v0 === v1) return this.cells.get(key(u0, v0)) ?? [];
    const found = []; // one that stands in two cells comes twice, and that does no harm
    for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) for (const i of this.cells.get(key(u, v)) ?? []) found.push(i);
    return found;
  }
  /** True if triangle i cannot be within r of point q. */
  far(i, q, r) {
    const { box } = this,
      k = i * 6;
    return q.x + r < box[k] || q.y + r < box[k + 1] || q.z + r < box[k + 2] || q.x - r > box[k + 3] || q.y - r > box[k + 4] || q.z - r > box[k + 5];
  }
  load(i) {
    a.fromArray(this.p, i * 9);
    b.fromArray(this.p, i * 9 + 3);
    c.fromArray(this.p, i * 9 + 6);
  }
}

/** Something large that never moves: its solid triangles and its planking stop bodies. */
export function addShape(group) {
  group.updateWorldMatrix(true, true);
  for (const mesh of group.children) {
    if (!mesh.userData.firm) continue;
    const shape = new Shape(mesh.geometry);
    big.push({
      shape,
      m: mesh.matrixWorld,
      inv: mesh.matrixWorld.clone().invert(),
      s: 1,
      x: mesh.matrixWorld.elements[12],
      z: mesh.matrixWorld.elements[14],
      r: shape.reach,
    });
  }
}
/** Many copies of something small. `stand` is false where the top is no place for a foot. */
export function addCopies(geometry, matrices, stand = true) {
  if (!spots.has(geometry)) spots.set(geometry, new Shape(geometry));
  const shape = spots.get(geometry);
  return matrices.map((m) => {
    const s = Math.hypot(m.elements[0], m.elements[1], m.elements[2]),
      one = { shape, m, inv: m.clone().invert(), s, x: m.elements[12], z: m.elements[14], r: shape.reach * s, stand };
    for (let u = Math.floor((one.x - one.r) / YARD); u <= Math.floor((one.x + one.r) / YARD); u++)
      for (let v = Math.floor((one.z - one.r) / YARD); v <= Math.floor((one.z + one.r) / YARD); v++) {
        const k = key(u, v);
        if (!yards.has(k)) yards.set(k, []);
        yards.get(k).push(one);
      }
    return one;
  });
}
function* around(x, z, r) {
  for (const one of big) if (Math.hypot(one.x - x, one.z - z) < one.r + r) yield one;
  for (const one of yards.get(key(Math.floor(x / YARD), Math.floor(z / YARD))) ?? []) if (Math.hypot(one.x - x, one.z - z) < one.r + r) yield one;
}

/** Is there any shape within r of here at all? */
export const anyNear = (x, z, r) => !around(x, z, r).next().done;
/** Push an upright body, felt at each of `heights` as a ball of radius r, sideways out of whatever it touches. */
export function pushShapes(p, r, heights, out, passes = 3) {
  out.x = 0;
  out.z = 0;
  let touched = false;
  for (let pass = 0; pass < passes; pass++) {
    let worst = 0,
      px = 0,
      pz = 0;
    for (const one of around(p.x, p.z, r + 1))
      for (const h of heights) {
        from.set(p.x + out.x, p.y + h, p.z + out.z).applyMatrix4(one.inv);
        const reach = r / one.s;
        for (const i of one.shape.near(from.x, from.z, reach)) {
          if (one.shape.far(i, from, reach)) continue;
          one.shape.load(i);
          face.closestPointToPoint(from, hit);
          const d = hit.distanceTo(from);
          if (!(d < reach) || d < 1e-5) continue; // a triangle without area answers NaN
          dir.subVectors(from, hit).divideScalar(d).transformDirection(one.m);
          const level = Math.hypot(dir.x, dir.z);
          if (level < 0.3) continue; // a floor or a ceiling, not a wall
          const deep = Math.min(r, ((reach - d) * one.s) / level);
          if (deep <= worst) continue;
          worst = deep;
          px = (dir.x / level) * deep;
          pz = (dir.z / level) * deep;
        }
      }
    if (!worst) break;
    touched = true;
    out.x += px;
    out.z += pz;
  }
  return touched;
}
/** Height of the first face met going from y0 to y1 at (x, z), or null. */
function meet(x, z, y0, y1, standing) {
  let best = 2;
  for (const one of around(x, z, 0.1)) {
    if (standing && one.stand === false) continue;
    from.set(x, y0, z).applyMatrix4(one.inv);
    to.set(x, y1, z).applyMatrix4(one.inv);
    dir.subVectors(to, from);
    const far = dir.length();
    ray.set(from, dir.divideScalar(far));
    for (const i of one.shape.near(from.x, from.z, 0.05)) {
      one.shape.load(i);
      if (Math.max(a.y, b.y, c.y) < Math.min(from.y, to.y) || Math.min(a.y, b.y, c.y) > Math.max(from.y, to.y)) continue;
      if (ray.intersectTriangle(a, b, c, false, hit)) best = Math.min(best, hit.distanceTo(from) / far);
    }
  }
  return best <= 1 ? y0 + (y1 - y0) * best : null;
}
/** The underside a head would knock on between two heights. */
export const ceilingAt = (x, z, low, high) => meet(x, z, low, high, false);
/** The top of whatever a foot would find between two heights. */
export const topAt = (x, z, high, low) => meet(x, z, high, low, true);

const THIN = 0.22, // railings, ropes and stalks: one sees past them
  SMALL = 1.6; // and past anything no bigger than this
/** What stands in the way of the eye: the faces drawn round a point, gathered once and kept while it stays about. */
export class Sight {
  constructor() {
    this.at = new THREE.Vector3(1e9, 0, 0);
    this.reach = 0;
    this.faces = [];
  }
  gather(p, reach) {
    if (reach <= this.reach && p.distanceTo(this.at) < 1.5) return;
    this.at.copy(p);
    this.reach = reach;
    const far = reach + 1.5,
      found = new Set(big);
    for (let u = Math.floor((p.x - far) / YARD); u <= Math.floor((p.x + far) / YARD); u++)
      for (let v = Math.floor((p.z - far) / YARD); v <= Math.floor((p.z + far) / YARD); v++)
        for (const one of yards.get(key(u, v)) ?? []) if (one.r > SMALL) found.add(one);
    this.faces = [];
    for (const one of found) {
      if (Math.hypot(one.x - p.x, one.z - p.z) > one.r + far) continue;
      from.copy(p).applyMatrix4(one.inv);
      const r = far / one.s;
      for (const i of one.shape.near(from.x, from.z, r)) {
        one.shape.load(i);
        if (Math.min(a.y, b.y, c.y) > from.y + r || Math.max(a.y, b.y, c.y) < from.y - r) continue;
        if (Math.min(a.x, b.x, c.x) > from.x + r || Math.max(a.x, b.x, c.x) < from.x - r) continue;
        if (Math.min(a.z, b.z, c.z) > from.z + r || Math.max(a.z, b.z, c.z) < from.z - r) continue;
        const wide = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
        if ((2 * face.getArea() * one.s) / wide < THIN) continue;
        for (const q of [a, b, c]) q.applyMatrix4(one.m);
        this.faces.push([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z]);
      }
    }
  }
  /** How much of the way from o along (x, y, z) is open, 0 to 1. */
  open(o, x, y, z) {
    let best = 1;
    for (const f of this.faces) {
      // Moeller and Trumbore, from either side
      const px = y * f[8] - z * f[7],
        py = z * f[6] - x * f[8],
        pz = x * f[7] - y * f[6],
        det = f[3] * px + f[4] * py + f[5] * pz;
      if (Math.abs(det) < 1e-7) continue;
      const tx = o.x - f[0],
        ty = o.y - f[1],
        tz = o.z - f[2],
        u = (tx * px + ty * py + tz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = ty * f[5] - tz * f[4],
        qy = tz * f[3] - tx * f[5],
        qz = tx * f[4] - ty * f[3],
        v = (x * qx + y * qy + z * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const t = (f[6] * qx + f[7] * qy + f[8] * qz) / det;
      if (t > 0 && t < best) best = t;
    }
    return best;
  }
}
