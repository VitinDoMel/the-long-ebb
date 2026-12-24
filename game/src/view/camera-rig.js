// The eye: hangs behind Oona, swings wide at speed, drops low so the horizon and its landmarks fill the frame.
import * as THREE from 'three';
import { groundHeight } from '../world/terrain.js';
import { Sight } from '../play/shapes.js';
import { pushOut } from '../play/solids.js';
import { settings } from './settings.js';
import { ease, clamp, wrapAngle, lerp } from '../kit/random.js';

const GAP = 0.28, // kept between the eye and whatever is behind it
  WAYS = [0, 0.3, -0.3, 0.6, -0.6].flatMap((swing) => [0, 0.3, -0.2].map((rise) => ({ swing, rise }))); // where else to look from
const over = new THREE.Vector3(),
  next = new THREE.Vector3(),
  off = { x: 0, z: 0 };

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = -Math.PI / 2;
    this.pitch = 0.16;
    this.dist = 6;
    this.idle = 0;
    this.focus = new THREE.Vector3();
    this.shake = 0;
    this.zoom = 1;
    this.scene = null;
    this.fov = 62;
    this.roll = 0;
    this.sight = new Sight();
    this.way = WAYS[0];
    this.swing = this.rise = 0; // how far the eye has gone round, and up, to keep Oona in view
    this.hand = 1; // which shoulder it looks over
    this.drift = new THREE.Vector3();
  }
  look(dx, dy, speed = 1) {
    if (dx || dy) this.idle = 0;
    speed *= settings.mouse;
    this.yaw = wrapAngle(this.yaw + dx * 0.0023 * speed);
    this.pitch = clamp(this.pitch + dy * 0.002 * speed * (settings.invert ? -1 : 1), -0.75, 1.15);
  }
  /** How far back the eye can go from `over` her shoulder, seen from a little round or above. */
  back(swing, rise, sea, over, land = true) {
    const yaw = this.yaw + swing,
      pitch = clamp(this.pitch + rise, -0.75, 1.2),
      far = this.dist + GAP,
      cp = Math.cos(pitch),
      x = -Math.cos(yaw) * cp,
      y = Math.sin(pitch),
      z = -Math.sin(yaw) * cp;
    let open = 1;
    // the corners of the picture, not just its middle
    for (const [s, u] of [
      [0, 0],
      [0.3, 0.15],
      [-0.3, 0.15],
      [0, -0.25],
    ])
      open = Math.min(open, this.sight.open(over, x * far - Math.sin(yaw) * s, y * far + u, z * far + Math.cos(yaw) * s));
    // nor into a lamp room or a house, even where one could look in between the bars
    for (let k = 1; k <= 12; k++) {
      const d = (k / 12) * far,
        px = over.x + x * d,
        py = over.y + y * d,
        pz = over.z + z * d;
      if (d > open * far) break;
      if (
        (land && py < Math.max(groundHeight(px, pz), sea.level) + 0.45) ||
        (this.outside && pushOut({ x: px, z: pz }, 0.25, py, py + 0.2, off, false))
      )
        open = (k - 1) / 12;
    }
    return clamp(open * far - GAP, 0.9, this.dist);
  }
  /** Find Oona's freer shoulder and a clear line to it: straight behind her if there is room, else from the open side or from above. */
  settle(dt, who, sea) {
    over.copy(this.focus);
    if (who.aiming) {
      this.swing = this.rise = 0;
      return this.dist;
    }
    this.sight.gather(this.focus, this.dist + 1);
    this.outside = !pushOut(this.focus, 0.1, this.focus.y, this.focus.y + 0.1, off, false);
    const tight = clamp((3.4 - (this.reach ?? 9)) / 2, 0, 1),
      yaw = this.yaw + this.swing;
    if (!who.riding) {
      const wide = 0.45 + tight * 0.15,
        room = (h) => this.sight.open(this.focus, -Math.sin(yaw) * h, 0, Math.cos(yaw) * h);
      if (room(Math.sign(this.hand) * 0.9) < 0.95 && room(Math.sign(this.hand) * -0.9) > 0.95) this.hand = -this.hand;
      this.shoulder = ease(this.shoulder ?? 0, Math.sign(this.hand) * wide * Math.min(1, room(Math.sign(this.hand) * 0.9) * 1.2), 5, dt);
      over.x -= Math.sin(yaw) * this.shoulder;
      over.z += Math.cos(yaw) * this.shoulder;
      over.y += 0.35 * tight * this.sight.open(over, 0, 0.7, 0);
    }
    // where she will be in a third of a second
    next.subVectors(this.focus, this.was ?? this.focus).divideScalar(Math.max(dt, 1e-3));
    if (next.length() > 60) next.set(0, 0, 0); // set down somewhere else, not gone there
    this.was = (this.was ?? new THREE.Vector3()).copy(this.focus);
    this.drift.lerp(next, 1 - Math.exp(-8 * dt));
    next.copy(over).addScaledVector(this.drift, 0.35);
    // rising ground only brings it nearer, low as it is: the horizon stays in the picture
    let way = WAYS[0];
    if (this.back(0, 0, sea, next, false) < this.dist - 0.3) {
      let best = -1e9;
      for (const w of WAYS) {
        const score =
          Math.min(this.back(w.swing, w.rise, sea, over), this.back(w.swing, w.rise, sea, next)) -
          1.6 * Math.abs(w.swing) -
          1.2 * Math.abs(w.rise) +
          (w === this.way ? 0.4 : 0);
        if (score > best) {
          best = score;
          way = w;
        }
      }
    }
    this.way = way;
    this.swing = ease(this.swing, way.swing, 3.5, dt);
    this.rise = ease(this.rise, way.rise, 3.5, dt);
    // and draw in for what is coming before it is there
    return Math.min(this.back(this.swing, this.rise, sea, over), this.back(this.swing, this.rise, sea, next));
  }
  /** who: { pos, heading, speed, riding, carried, gliding, swimming, aiming } */
  update(dt, who, sea, time) {
    this.idle += dt;
    const c = this.camera;
    if (this.scene) {
      this.scene(c, dt, time);
      c.updateProjectionMatrix();
      return;
    }
    if ((who.carried || (who.riding && who.speed > 3)) && this.idle > 1.3) {
      this.yaw = wrapAngle(this.yaw + wrapAngle(who.heading - this.yaw) * (1 - Math.exp(-2.1 * dt)));
      this.pitch = ease(this.pitch, 0.15, 0.8, dt);
    }
    const lift = who.riding ? 2.5 : 1.55,
      want = (who.riding ? 10.2 + who.speed * 0.11 : who.carried ? 13 : who.gliding ? 7.5 : 5.2) * this.zoom;
    this.dist = ease(this.dist, who.aiming ? 0.1 : want, who.aiming ? 14 : 4, dt);
    this.focus.x = ease(this.focus.x, who.pos.x, 16, dt);
    this.focus.z = ease(this.focus.z, who.pos.z, 16, dt);
    this.focus.y = ease(this.focus.y, Math.max(who.pos.y + lift, who.swimming ? sea.level + 2 : -1e9), who.riding ? 7 : 12, dt);
    if (this.focus.distanceTo(who.pos) > 25) this.focus.copy(who.pos).y += lift;
    this.fov = ease(this.fov, who.aiming ? who.aiming : 60 + clamp(who.speed - 8, 0, 26) * 0.62, 6, dt);
    const free = this.settle(dt, who, sea);
    if (who.aiming) this.reach = this.dist;
    else {
      // in quickly, but never in a single frame; out again at leisure
      const now = this.reach ?? free;
      this.reach = free < now ? Math.max(ease(now, free, 12, dt), now - 13 * dt) : ease(now, free, 2.6, dt);
    }
    const yaw = (this.facing = this.yaw + this.swing),
      pitch = clamp(this.pitch + this.rise, -0.75, 1.2),
      cp = Math.cos(pitch),
      dir = [Math.cos(yaw) * cp, -Math.sin(pitch), Math.sin(yaw) * cp];
    c.position.set(over.x - dir[0] * this.reach, over.y - dir[1] * this.reach, over.z - dir[2] * this.reach);
    c.position.y = Math.max(c.position.y, Math.max(groundHeight(c.position.x, c.position.z), sea.surface(c.position.x, c.position.z)) + 0.5);
    this.shake = ease(this.shake, 0, 4, dt);
    const s = this.shake * 0.25;
    c.position.x += Math.sin(time * 61) * s;
    c.position.y += Math.sin(time * 73) * s;
    c.lookAt(c.position.x + dir[0], c.position.y + dir[1], c.position.z + dir[2]);
    this.roll = ease(this.roll, who.riding ? -(who.lean ?? 0) * 0.16 : who.gliding ? -(who.lean ?? 0) * 0.25 : 0, 3, dt);
    c.rotateZ(this.roll);
    c.fov = this.fov;
    c.updateProjectionMatrix();
  }
}
export const orbitShot = (x, y, z, radius, height, turn, fov) => (c, dt, time) => {
  const a = turn + time * 0.05;
  c.position.set(x + Math.cos(a) * radius, y + height, z + Math.sin(a) * radius);
  c.position.y = Math.max(c.position.y, groundHeight(c.position.x, c.position.z) + 4);
  c.lookAt(x, y, z);
  c.fov = lerp(c.fov, fov, 0.1);
};
