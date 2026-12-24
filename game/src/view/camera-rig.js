// The eye: hangs behind Oona, swings wide at speed, drops low so the horizon and its landmarks fill the frame.
import * as THREE from 'three';
import { groundHeight } from '../world/terrain.js';
import { pushOut } from '../play/solids.js';
import { air } from '../world/atmosphere.js';
import { settings } from './settings.js';
import { ease, clamp, wrapAngle, lerp } from '../kit/random.js';

const off = { x: 0, z: 0 };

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
  }
  look(dx, dy, speed = 1) {
    if (dx || dy) this.idle = 0;
    speed *= settings.mouse;
    this.yaw = wrapAngle(this.yaw + dx * 0.0023 * speed);
    this.pitch = clamp(this.pitch + dy * 0.002 * speed * (settings.invert ? -1 : 1), -0.75, 1.15);
  }
  /** who: { pos, heading, speed, riding, carried, gliding, swimming, aiming } */
  update(dt, who, sea, time) {
    this.idle += dt;
    const c = this.camera;
    // boards, steps and railings that come between the eye and Oona open up round her
    air.uHer.value.set(who.pos.x, who.pos.y + 1, who.pos.z, this.scene || who.riding || who.aiming ? 0 : 1);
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
    if (this.focus.distanceTo(who.pos) > 25) this.focus.copy(who.pos);
    this.fov = ease(this.fov, who.aiming ? who.aiming : 60 + clamp(who.speed - 8, 0, 26) * 0.62, 6, dt);
    const cp = Math.cos(this.pitch),
      dir = [Math.cos(this.yaw) * cp, -Math.sin(this.pitch), Math.sin(this.yaw) * cp];
    let reach = this.dist;
    for (let k = 1; k <= 8; k++) {
      const d = (k / 8) * this.dist,
        x = this.focus.x - dir[0] * d,
        y = this.focus.y - dir[1] * d,
        z = this.focus.z - dir[2] * d;
      if (y < Math.max(groundHeight(x, z), sea.level) + 0.45 || (!who.aiming && pushOut({ x, z }, 0.3, y, y + 0.2, off, false))) {
        reach = Math.max(1.1, ((k - 1) / 8) * this.dist);
        break;
      }
    }
    this.reach = ease(this.reach ?? reach, reach, reach < (this.reach ?? reach) ? 18 : 3, dt);
    const side = who.riding || who.aiming ? 0 : 0.45;
    c.position.set(
      this.focus.x - dir[0] * this.reach - dir[2] * side,
      this.focus.y - dir[1] * this.reach,
      this.focus.z - dir[2] * this.reach + dir[0] * side,
    );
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
