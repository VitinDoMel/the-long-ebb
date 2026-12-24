// Loose things: crates, barrels, crab pots and big shells. A shoulder shoves them, a hull sends them rolling, water floats them.
// Each is a handful of corners with weight; whatever corner touches the ground pushes back, and toppling follows from that.
import * as THREE from 'three';
import { groundNormal } from '../world/terrain.js';
import { floorAt, pushOut } from './solids.js';
import { pushShapes } from './shapes.js';

const YARD = 8,
  GRAVITY = 19,
  GRIP = 0.55;
const n = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0),
  arm = new THREE.Vector3(),
  hit = new THREE.Vector3(),
  kick = new THREE.Vector3(),
  at = new THREE.Vector3(),
  spin = new THREE.Quaternion(),
  size = new THREE.Vector3(),
  place = new THREE.Matrix4(),
  nudge = { x: 0, z: 0 };
const yard = (x, z) => (Math.floor(x / YARD) + 2048) * 4096 + Math.floor(z / YARD) + 2048;

/** Corners of a body one metre across, for each way of being a thing. */
const box = [];
for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) box.push([x, y, z]);
const rim = (r, y, count = 10) => Array.from({ length: count }, (_, k) => [Math.cos((k / count) * 6.283) * r, y, Math.sin((k / count) * 6.283) * r]);
export const CORNERS = {
  crate: box,
  barrel: [...rim(0.36, -0.5), ...rim(0.44, 0), ...rim(0.36, 0.5)],
  shell: [...rim(0.5, 0, 6), [0, 0.42, 0], [0, -0.42, 0], ...rim(0.36, 0.28, 5), ...rim(0.36, -0.28, 5)],
  flat: [...rim(0.5, -0.1, 7), ...rim(0.38, 0.12, 5)],
};

export class Loose {
  constructor() {
    this.yards = new Map();
    this.awake = new Set();
    this.knocks = []; // how hard things were hit since the last look
  }
  /** kind: a set of corners; pos: its middle; wide: metres across; draw(matrix) puts the picture where the body is. */
  add({ kind, pos, turn, wide, draw, light = 1, sink = null }) {
    const body = {
      corners: CORNERS[kind].map((c) => new THREE.Vector3(...c).multiplyScalar(wide)),
      pos: pos.clone(),
      turn: turn.clone(),
      vel: new THREE.Vector3(),
      whirl: new THREE.Vector3(),
      wide,
      r: wide * (kind === 'crate' ? 0.6 : kind === 'flat' ? 0.45 : 0.5),
      light, // how readily it moves: 1 for a crate, more for a shell
      draw,
      sink: sink ?? new THREE.Vector3(), // from the middle of the body to the origin of its picture
      still: 0,
    };
    this.measure(body);
    this.file(body);
    return body;
  }
  file(body) {
    const k = yard(body.pos.x, body.pos.z);
    if (body.yard === k) return;
    this.yards.get(body.yard)?.delete(body);
    body.yard = k;
    if (!this.yards.has(k)) this.yards.set(k, new Set());
    this.yards.get(k).add(body);
  }
  remove(body) {
    this.yards.get(body.yard)?.delete(body);
    this.awake.delete(body);
  }
  *near(x, z) {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const lot = this.yards.get(yard(x + i * YARD, z + j * YARD));
        if (lot) yield* lot;
      }
  }
  /** How far its lowest and highest corners are from its middle, the way it lies now. */
  measure(body) {
    body.low = 0;
    body.high = 0;
    for (const c of body.corners) {
      const y = arm.copy(c).applyQuaternion(body.turn).y;
      body.low = Math.min(body.low, y);
      body.high = Math.max(body.high, y);
    }
  }
  wake(body) {
    if (this.awake.has(body)) return;
    body.still = 0;
    this.awake.add(body);
    for (const other of this.near(body.pos.x, body.pos.z)) if (other.pos.distanceTo(body.pos) < (other.wide + body.wide) * 1.1) this.wake(other);
  }
  /** The top a foot can rest on at (x, z), no higher than `limit`. */
  topAt(x, z, limit) {
    let best = -1e9;
    for (const b of this.near(x, z)) {
      const top = b.pos.y + b.high;
      if (b.wide > 0.5 && top <= limit && Math.hypot(b.pos.x - x, b.pos.z - z) < b.r) best = Math.max(best, top);
    }
    return best;
  }
  /** Someone or something upright moves through: { pos, vel }, r wide, from foot to head, heavy. What will not budge pushes back in `out`. */
  shove({ pos, vel }, r, foot, head, heavy, out) {
    out.x = 0;
    out.z = 0;
    let pushed = false;
    for (const b of this.near(pos.x, pos.z)) {
      let dx = b.pos.x - pos.x - out.x,
        dz = b.pos.z - pos.z - out.z,
        d = Math.hypot(dx, dz);
      const need = r + b.r;
      if (d >= need || b.pos.y + b.high < foot + 0.12 || b.pos.y + b.low > head) continue;
      if (b.wide > 0.5 && b.pos.y + b.high < foot + 0.3 && heavy < 2) continue; // underfoot, not in the way
      if (d < 1e-3) {
        dx = 1;
        dz = 0;
        d = 1;
      }
      dx /= d;
      dz /= d;
      this.wake(b);
      b.still = 0;
      // a crate is a load to lean on; a shell skips away
      const stubborn = heavy < 2 && b.wide > 0.5 ? Math.min(0.85, (b.wide * 0.75) / b.light) : 0,
        deep = need - Math.min(d, need),
        into = Math.max(0, vel.x * dx + vel.z * dz),
        meet = Math.max(0, into - (b.vel.x * dx + b.vel.z * dz));
      if (meet > 0) {
        kick.set(dx, 0, dz).multiplyScalar(meet * (heavy > 2 ? 1.15 : 1 - stubborn * 0.5));
        kick.y = meet * (heavy > 2 ? 0.32 : 0.06) * Math.min(1.6, b.light);
        hit.set(-dx * b.r, Math.max(b.low, Math.min(b.high, foot + (heavy > 2 ? 0.7 : 1) - b.pos.y)) * 0.8, -dz * b.r);
        this.strike(b, hit, kick);
        if (meet > 2.5) this.knocks.push(Math.min(1, meet / 14) * Math.min(1, b.wide));
      }
      // it gives way as far as the walls behind it allow, and she takes the rest
      const x0 = b.pos.x,
        z0 = b.pos.z;
      b.pos.x += dx * deep;
      b.pos.z += dz * deep;
      this.against(b);
      const gave = (b.pos.x - x0) * dx + (b.pos.z - z0) * dz,
        left = b.wide > 0.5 ? Math.max(deep - gave, deep * stubborn) : 0;
      if (left > 1e-3) {
        out.x -= dx * left;
        out.z -= dz * left;
        pushed = true;
      }
    }
    return pushed;
  }
  /** A push of `kick` metres a second, as if its whole weight took it, felt at `where` from its middle. */
  strike(b, where, by) {
    b.vel.add(by);
    b.whirl.addScaledVector(arm.crossVectors(where, by), 0.55 / (b.wide * b.wide * 0.24 + 1e-4) / 2);
    b.whirl.clampLength(0, 16);
  }
  /** Keep a body out of walls. */
  against(b) {
    const y = b.pos.y;
    for (const wall of [
      () => pushOut(b.pos, b.r, y + b.low + 0.1, y + b.high, nudge),
      () => pushShapes(b.pos, b.r * 0.9, [Math.max(0, b.low + b.r)], nudge),
    ]) {
      if (!wall()) continue;
      b.pos.x += nudge.x;
      b.pos.z += nudge.z;
      const d = Math.hypot(nudge.x, nudge.z) || 1,
        into = (b.vel.x * nudge.x + b.vel.z * nudge.z) / d;
      if (into < 0) {
        b.vel.x -= (1.3 * into * nudge.x) / d;
        b.vel.z -= (1.3 * into * nudge.z) / d;
      }
    }
  }
  update(dt, sea) {
    const steps = Math.ceil(dt / 0.012);
    for (const b of this.awake) {
      for (let k = 0; k < steps; k++) this.step(b, dt / steps, sea);
      this.measure(b);
      this.file(b);
      b.still = b.vel.length() + b.whirl.length() * b.wide < 0.22 ? b.still + dt : 0;
      if (b.still > 0.6) {
        this.awake.delete(b);
        b.vel.setScalar(0);
        b.whirl.setScalar(0);
      }
      at.copy(b.sink).applyQuaternion(b.turn).add(b.pos);
      b.draw(b, place.compose(at, b.turn, size.setScalar(1)));
    }
  }
  step(b, dt, sea) {
    const { pos, vel, whirl } = b;
    vel.y -= GRAVITY * dt;
    pos.addScaledVector(vel, dt);
    const w = whirl.length();
    if (w > 1e-4) b.turn.premultiply(spin.setFromAxisAngle(arm.copy(whirl).divideScalar(w), w * dt)).normalize();
    if (Math.hypot(vel.x, vel.z) > 0.05) this.against(b);
    for (const o of this.near(pos.x, pos.z)) {
      if (o === b) continue;
      const need = (b.r + o.r) * 0.92,
        d = arm.subVectors(pos, o.pos).length();
      if (d >= need || d < 1e-4) continue;
      arm.divideScalar(d);
      pos.addScaledVector(arm, need - d);
      const into = arm.dot(vel) - arm.dot(o.vel);
      if (into >= 0) continue;
      vel.addScaledVector(arm, -into * 0.6);
      if (into < -0.6) {
        this.wake(o);
        o.vel.addScaledVector(arm, into * 0.6);
      }
    }
    const surface = sea.surface(pos.x, pos.z),
      floor = floorAt(pos.x, pos.z, pos.y, 0.35);
    if (surface > pos.y && surface - floor > b.wide * 0.4) {
      vel.y += (GRAVITY + Math.min(6, (surface - pos.y) * 14) - vel.y * 2.4) * dt;
      vel.multiplyScalar(1 - Math.min(1, dt * 0.7));
      whirl.multiplyScalar(1 - Math.min(1, dt * 1.6));
    }
    groundNormal(pos.x, pos.z, n);
    if (floor > floorAt(pos.x, pos.z, -1e4, 0) + 0.05) n.copy(up);
    let deep = 0,
      feet = 0;
    for (const c of b.corners) {
      arm.copy(c).applyQuaternion(b.turn);
      const under = floor - (arm.x * n.x + arm.z * n.z) / n.y - (pos.y + arm.y);
      if (under <= 0) continue;
      deep = Math.max(deep, under);
      feet++;
      hit.crossVectors(whirl, arm).add(vel); // how fast this corner is going
      const down = hit.dot(n);
      if (down >= 0) continue;
      const across = at.crossVectors(arm, n).lengthSq(),
        bulk = 0.24 * b.wide * b.wide,
        push = (-down * (down < -1.5 ? 1.25 : 1)) / (1 + across / bulk);
      hit.addScaledVector(n, -down);
      const slip = hit.length();
      kick.copy(n).multiplyScalar(push);
      if (slip > 1e-4) kick.addScaledVector(hit, -Math.min((GRIP * push) / slip, 0.4));
      vel.add(kick);
      whirl.addScaledVector(at.crossVectors(arm, kick), 1 / bulk);
    }
    if (!deep) return;
    pos.y += deep * 0.6;
    vel.x *= 1 - dt * 1.8;
    vel.z *= 1 - dt * 1.8;
    whirl.multiplyScalar(1 - dt * 5);
    // on three corners and hardly moving, it settles instead of trembling
    if (feet < 3 || vel.lengthSq() + whirl.lengthSq() * b.wide * b.wide > 0.5) return;
    vel.multiplyScalar(1 - dt * 9);
    whirl.multiplyScalar(1 - dt * 12);
  }
}
/** Which way is up for a thing lying as `turn` says. */
export const tiltOf = (turn) => arm.set(0, 1, 0).applyQuaternion(turn).y;
export const uprightAs = (yaw) => new THREE.Quaternion().setFromAxisAngle(up, yaw);
