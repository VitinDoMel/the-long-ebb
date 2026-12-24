// Moving on foot: running with weight, jumping, sliding off cliffs, swimming, and gliding under the sail from her pack.
import * as THREE from 'three';
import { WALK } from '../config.js';
import { floorAt, pushOut } from './solids.js';
import { ceilingAt, pushShapes, topAt } from './shapes.js';
import { groundNormal } from '../world/terrain.js';
import { ease, wrapAngle, clamp } from '../kit/random.js';

const probe = new THREE.Vector3(),
  nudge = { x: 0, z: 0 },
  normal = new THREE.Vector3(),
  CHEST = [WALK.stepUp + WALK.radius, WALK.height - WALK.radius]; // where walls are felt: whatever is lower gets stepped on

export class Traveller {
  /** model: the figure that acts out what happens here. */
  constructor(model) {
    this.model = model;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = -Math.PI / 2;
    this.grounded = true;
    this.gliding = false;
    this.swimming = false;
    this.riding = false;
    this.air = 0;
    this.landed = 0;
    this.lean = 0;
    this.walked = 0;
    this.cloak = 1;
    this.events = [];
    this.company = () => []; // people, boxes and the skiff: { x, y, z, r, tall }
    this.loose = null;
    this.raft = () => -1e9; // the height of anything moving she can stand on, at (x, z)
  }
  /** The highest thing she can stand on at (x, z) without a jump. */
  footing(x, z) {
    const y = this.pos.y,
      raft = this.raft(x, z);
    return Math.max(
      floorAt(x, z, y, WALK.stepUp),
      topAt(x, z, y + WALK.stepUp, y - 1) ?? -1e9,
      this.loose?.topAt(x, z, y + WALK.stepUp) ?? -1e9,
      raft <= y + WALK.stepUp ? raft : -1e9,
    );
  }
  /** Give way to a wall: out of it, and no longer going into it. */
  yieldTo({ x, z }) {
    const v = this.vel,
      n = Math.hypot(x, z) || 1,
      into = (v.x * x + v.z * z) / n;
    this.pos.x += x;
    this.pos.z += z;
    if (into >= 0) return;
    if (into < -3.5) this.events.push('brush');
    v.x -= (into * x) / n;
    v.z -= (into * z) / n;
  }
  place(x, z, heading = this.heading) {
    this.pos.set(x, floorAt(x, z, 1e4, 0), z);
    this.vel.set(0, 0, 0);
    this.heading = heading;
    this.grounded = true;
    this.gliding = false;
  }
  /** Could she walk `far` metres from `from` without meeting a wall? */
  clear(from, angle, far) {
    for (let d = 0.3; d <= far + 0.01; d += 0.3) {
      probe.set(from.x + Math.cos(angle) * d, from.y + 0.3, from.z + Math.sin(angle) * d);
      if (pushOut(probe, WALK.radius, probe.y, probe.y + WALK.height, nudge, false) || pushShapes(probe, WALK.radius, CHEST, nudge)) return false;
    }
    return true;
  }
  /** Thrown into the air by something underfoot; the cloak may open straight away. */
  toss(speed) {
    this.vel.y = speed;
    this.grounded = false;
    this.gliding = false;
    this.air = 1;
  }
  /** wish: { x, z } direction in the world (length 0..1), run, jump (pressed), hold (held) */
  update(dt, wish, wind, sea, lift) {
    const v = this.vel,
      p = this.pos,
      want = Math.hypot(wish.x, wish.z);
    const water = sea.surface(p.x, p.z);
    const depth = water - p.y;
    this.swimming = depth > 1.15;
    const top = this.swimming ? WALK.swim * (wish.run ? 1.6 : 1) : wish.run ? WALK.run : WALK.walk;
    this.lifted = this.gliding && lift ? lift.power : 0;
    if (this.gliding) {
      const g = wind.gust(p.x, p.z) * 5.5,
        s = WALK.glideSpeed,
        idle = lift ? 1 - want : 0; // hands off inside a vent, she hangs in the column; steer and she leaves it
      const go = s * (0.55 + want * 0.45) * (1 - idle * 0.8),
        tx = Math.cos(this.heading) * go + wind.dir.x * g * (1 - idle) + (lift?.x ?? 0) * idle * 1.6,
        tz = Math.sin(this.heading) * go + wind.dir.y * g * (1 - idle) + (lift?.z ?? 0) * idle * 1.6;
      v.x = ease(v.x, tx, 1.4, dt);
      v.z = ease(v.z, tz, 1.4, dt);
      v.y = ease(v.y, lift ? 11 * lift.power : -WALK.glideFall / this.cloak, lift ? 1.6 : 4, dt);
    } else {
      const rate = (this.grounded || this.swimming ? WALK.accel * (want > 0.05 ? 1 : 1.25) : WALK.airAccel) * dt;
      let dx = wish.x * top - v.x,
        dz = wish.z * top - v.z;
      const l = Math.hypot(dx, dz);
      if (l > rate && l > 0) {
        dx *= rate / l;
        dz *= rate / l;
      }
      v.x += dx;
      v.z += dz;
      if (this.swimming) {
        v.y = ease(v.y, (depth - 1.25) * 4, 5, dt);
        this.grounded = false;
      } else v.y -= WALK.gravity * dt;
    }
    if (want > 0.05) {
      const to = Math.atan2(wish.z, wish.x),
        turn = wrapAngle(to - this.heading);
      this.heading = wrapAngle(this.heading + turn * (1 - Math.exp(-(this.gliding ? 2.4 : WALK.turn) * dt)));
      this.lean = ease(this.lean, clamp(turn, -1, 1) * (this.gliding ? 0.6 : 0.24) * Math.min(1, Math.hypot(v.x, v.z) / 6), 7, dt);
    } else this.lean = ease(this.lean, 0, 7, dt);
    if (wish.jump) {
      if (this.grounded || this.air < 0.12) {
        v.y = WALK.jump;
        this.grounded = false;
        this.air = 1;
        this.events.push('jump');
      } else if (this.swimming) {
        v.y = 6;
      } else if (!this.gliding) {
        this.gliding = true;
        v.y = Math.max(v.y, -1);
        this.events.push('wing');
      }
    }
    // Space held through a real fall opens the wing too, once there is height enough to use it
    if (wish.hold && !this.gliding && !this.grounded && !this.swimming && v.y < -3 && p.y - this.footing(p.x, p.z) > 2.5) {
      this.gliding = true;
      this.events.push('wing');
    }
    if (this.gliding && !wish.hold) this.gliding = false;

    const ox = p.x,
      oz = p.z;
    // no stride longer than she is wide, or a railing could pass between two of them
    const strides = Math.ceil((Math.hypot(v.x, v.z) * dt) / 0.3) || 1;
    for (let k = 0; k < strides; k++) {
      p.x += (v.x * dt) / strides;
      p.z += (v.z * dt) / strides;
      if (this.loose?.shove(this, WALK.radius, p.y, p.y + WALK.height, 1, nudge)) this.yieldTo(nudge);
      if (pushShapes(p, WALK.radius, CHEST, nudge)) this.yieldTo(nudge);
      for (const o of this.company()) {
        const dx = p.x - o.x,
          dz = p.z - o.z,
          d = Math.hypot(dx, dz) || 1e-3,
          deep = o.r + WALK.radius - d;
        if (deep > 0 && p.y < o.y + o.tall && p.y + WALK.height > o.y) this.yieldTo({ x: (dx / d) * deep, z: (dz / d) * deep });
      }
    }
    let floor = this.footing(p.x, p.z);
    // too steep to walk: shed the climb and slide
    groundNormal(p.x, p.z, normal);
    const onGround = floor - p.y < WALK.stepUp + 0.4;
    if (
      this.grounded &&
      normal.y < 0.68 &&
      floorAt(p.x, p.z, p.y, WALK.stepUp) > floorAt(ox, oz, p.y, WALK.stepUp) + 0.01 &&
      onGround &&
      floor === floorAt(p.x, p.z, -1e4, 0)
    ) {
      const up = -(v.x * normal.x + v.z * normal.z) / (normal.x ** 2 + normal.z ** 2 || 1);
      if (up > 0) {
        v.x += normal.x * up;
        v.z += normal.z * up;
      }
      p.x = ox + v.x * dt;
      p.z = oz + v.z * dt;
      v.x += normal.x * 9 * dt;
      v.z += normal.z * 9 * dt;
      floor = floorAt(p.x, p.z, p.y, WALK.stepUp);
    }
    const under = v.y > 0 ? ceilingAt(p.x, p.z, p.y + 0.9, p.y + WALK.height + v.y * dt) : null;
    if (under !== null) {
      v.y = 0;
      p.y = Math.min(p.y, under - WALK.height);
      this.events.push('knock');
    }
    p.y += v.y * dt;
    if (p.y <= floor || (this.grounded && v.y <= 0 && p.y - floor < 0.45)) {
      if (!this.grounded && this.air > 0.25) {
        this.landed = clamp(-v.y / 14, 0.15, 1);
        this.events.push('land');
      }
      p.y = floor;
      v.y = 0;
      this.grounded = true;
      this.air = 0;
      this.gliding = false;
    } else {
      this.grounded = false;
      this.air += dt;
    }
    this.landed = ease(this.landed, 0, 7, dt);
    this.walked += Math.hypot(p.x - ox, p.z - oz);
  }
  draw(dt, time, wind, aiming) {
    const m = this.model;
    if (!this.riding) {
      m.root.position.copy(this.pos);
      m.root.rotation.set(0, -this.heading - Math.PI / 2, 0);
    }
    const g = wind.gust(this.pos.x, this.pos.z);
    m.root.updateMatrixWorld(true);
    m.pose(dt, {
      speed: Math.hypot(this.vel.x, this.vel.z),
      grounded: this.grounded,
      gliding: this.gliding,
      swimming: this.swimming,
      riding: this.riding,
      rise: this.vel.y,
      lean: this.lean,
      landed: this.landed,
      lift: this.lifted,
      low: this.gliding ? clamp(1 - (this.pos.y - this.footing(this.pos.x, this.pos.z)) / 3.5, 0, 1) : 0,
      aiming,
      time,
      windX: wind.dir.x * g - this.vel.x * 0.07,
      windZ: wind.dir.y * g - this.vel.z * 0.07,
    });
    if (m.wing.locked) this.events.push('snap');
  }
}
