// Oona, the lamp apprentice: teal oilskin, mustard sou'wester, a long red scarf that shows the wind. Posed by hand each frame.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { Scarf } from './scarf.js';
import { Wing, HANG } from './wing.js';
import { clamp, ease } from '../kit/random.js';

const COAT = '#1f7f86',
  COAT2 = '#176169',
  HAT = '#f0b23a',
  SKIN = '#c98a62',
  HAIR = '#5a2f2a',
  BOOT = '#6b3b33',
  PACK = '#7d5a48',
  RED = '#e0432f';

const knot = new THREE.Vector3(),
  back = new THREE.Vector3(),
  hung = new THREE.Vector3(),
  reach = new THREE.Vector3(),
  elbow = new THREE.Vector3(),
  spare = new THREE.Quaternion(),
  DOWN = new THREE.Vector3(0, -1, 0);
const UPPER = 0.29, // shoulder to elbow, elbow to the middle of the fist
  FORE = 0.3;
/** Where the four straps are sewn on: the pack's shoulders, then the belt. */
const SEAMS = [
  [-0.17, 0.52, 0.36],
  [0.17, 0.52, 0.36],
  [-0.24, 0.02, 0.2],
  [0.24, 0.02, 0.2],
].map((v) => new THREE.Vector3(...v));
const part = (seed, work) => {
  const f = new Forge(seed);
  f.shade = 0.035;
  work(f);
  return f.group();
};

export class TravellerModel {
  constructor(scene) {
    this.root = new THREE.Group();
    this.hips = new THREE.Group();
    this.hips.position.y = 0.86;
    this.root.add(this.hips);
    this.torso = new THREE.Group();
    this.hips.add(this.torso);
    this.torso.add(
      part(1, (f) => {
        f.tube(COAT, 0, -0.34, 0, 0.36, 0.235, 0.92, 9).tube(COAT2, 0, -0.36, 0, 0.375, 0.36, 0.08, 9).ball(COAT, 0, 0.56, 0, 0.245, 0.13, 0.2, 1);
        f.tube('#d9a441', 0, 0.06, 0, 0.31, 0.3, 0.07, 9).box('#d9a441', 0, 0.1, -0.3, 0.1, 0.1, 0.04);
        for (let k = 0; k < 3; k++) f.ball('#f3e4c4', 0.07, 0.42 - k * 0.12, -0.25 - k * 0.016, 0.022, 0.022, 0.015, 0);
        // the pack: rolled sail, brass kettle, coil of rope
        f.box(PACK, 0, 0.3, 0.33, 0.42, 0.5, 0.24).box('#5f4238', 0, 0.44, 0.33, 0.44, 0.1, 0.26);
        // its straps, over the shoulders and round the belt
        for (const s of [-1, 1])
          f.limb(
            '#5f4238',
            [
              [s * 0.17, 0.5, 0.24],
              [s * 0.17, 0.6, 0.02],
              [s * 0.17, 0.46, -0.21],
              [s * 0.2, 0.1, -0.26],
            ],
            [0.03, 0.032, 0.03, 0.026],
            5,
          );
        f.ring('#b98f62', 0.24, 0.22, 0.34, 0.12, 0.035, 0, Math.PI / 2, 0, Math.PI * 2, 10).ball('#d9a441', -0.27, 0.16, 0.34, 0.1, 0.09, 0.1, 1);
      }),
    );
    // the sail in its sleeve, on top of the pack
    this.roll = part(8, (f) =>
      f.at(-0.32, 0, 0, 0, 0, -Math.PI / 2, () =>
        f.tube('#33507a', 0, 0, 0, 0.1, 0.1, 0.64, 8).tube(HAT, 0, 0.1, 0, 0.106, 0.106, 0.05, 8).tube(HAT, 0, 0.48, 0, 0.106, 0.106, 0.05, 8),
      ),
    );
    this.roll.position.set(0, 0.62, 0.33);
    this.torso.add(this.roll);
    // the head is drawn large, so she reads from far off
    this.neck = new THREE.Group();
    this.neck.position.y = 0.66;
    this.neck.scale.setScalar(1.22);
    this.torso.add(this.neck);
    this.neck.add(
      part(2, (f) => {
        f.ball(SKIN, 0, 0.15, -0.01, 0.17, 0.19, 0.175, 2)
          .ball(HAIR, 0, 0.17, 0.05, 0.19, 0.19, 0.17, 1)
          .limb(
            HAIR,
            [
              [0, 0.12, 0.18],
              [0.03, -0.04, 0.26],
              [0.02, -0.22, 0.27],
            ],
            [0.08, 0.065, 0.02],
            6,
          );
        f.ball(SKIN, 0, 0.12, -0.185, 0.03, 0.03, 0.035, 0);
        for (const s of [-1, 1]) f.ball('#2a1d2e', s * 0.07, 0.165, -0.165, 0.022, 0.032, 0.015, 1);
        f.at(0, 0.27, 0.02, 0.1, 0, 0, () =>
          f
            .tube(HAT, 0, -0.02, 0, 0.35, 0.3, 0.045, 12)
            .tube(HAT, 0, 0.02, 0, 0.215, 0.13, 0.17, 10)
            .ball(HAT, 0, 0.19, 0, 0.13, 0.05, 0.13, 1)
            .tube('#c98a24', 0, 0.02, 0, 0.222, 0.21, 0.05, 10)
            .box(HAT, 0, -0.05, 0.3, 0.34, 0.035, 0.22, -0.45),
        );
        f.tube(RED, 0, -0.12, 0, 0.2, 0.215, 0.09, 12)
          .tube('#c93626', 0, -0.04, 0.01, 0.215, 0.17, 0.09, 12)
          .ball(RED, 0.07, -0.05, 0.18, 0.075, 0.07, 0.06, 1);
      }),
    );
    const limb = (x, y, parent, ink, end, l0, l1, r) => {
      const a = new THREE.Group(),
        b = new THREE.Group();
      a.position.set(x, y, 0);
      b.position.y = -l0;
      a.add(b);
      parent.add(a);
      a.add(part(3, (f) => f.beam(ink, [0, 0.03, 0], [0, -l0, 0], r, r * 0.86, 7)));
      b.add(part(4, (f) => end(f, l1, r)));
      return { a, b };
    };
    const arm = (f, l, r) => f.beam(COAT, [0, 0.02, 0], [0, -l, 0], r * 0.9, r * 0.95, 7).ball(SKIN, 0, -l - 0.05, 0, 0.055, 0.07, 0.06, 1);
    const leg = (f, l, r) =>
      f
        .beam(BOOT, [0, 0.04, 0], [0, -l + 0.06, 0], r * 0.95, r * 1.05, 7)
        .box(BOOT, 0, -l + 0.045, -0.05, 0.15, 0.1, 0.3)
        .tube('#8a5043', 0, -0.05, 0, r * 1.15, r * 1.15, 0.06, 7);
    this.armL = limb(-0.27, 0.53, this.torso, COAT, arm, 0.29, 0.25, 0.075);
    this.armR = limb(0.27, 0.53, this.torso, COAT, arm, 0.29, 0.25, 0.075);
    this.legL = limb(-0.12, -0.04, this.hips, '#4a3f5e', leg, 0.4, 0.43, 0.09);
    this.legR = limb(0.12, -0.04, this.hips, '#4a3f5e', leg, 0.4, 0.43, 0.09);
    this.lantern = part(5, (f) => {
      f.tube('#2c3350', 0, -0.32, 0, 0.075, 0.075, 0.03, 7)
        .tube('#2c3350', 0, -0.13, 0, 0.085, 0.03, 0.06, 7)
        .ring('#d9a441', 0, -0.04, 0, 0.05, 0.012, 0, 0, 0, Math.PI * 2, 8);
      f.on('glow', () => f.tube('#ffd27a', 0, -0.29, 0, 0.055, 0.055, 0.16, 7));
    });
    this.lantern.position.set(0.33, -0.05, 0.02);
    this.torso.add(this.lantern);
    this.glass = part(6, (f) =>
      f.at(0, 0, 0, -Math.PI / 2, 0, 0, () => f.tube('#d9a441', 0, 0, 0, 0.035, 0.04, 0.22, 8).tube('#8a5a34', 0, 0.2, 0, 0.048, 0.055, 0.24, 8)),
    );
    this.glass.position.set(0.05, 0.17, -0.17);
    this.glass.visible = false;
    this.neck.add(this.glass);
    this.wing = new Wing(this.root);
    // how she hangs: angles about the ring under the keel, their speeds, and the legs' own, later still
    this.sway = { roll: 0, pitch: 0, dRoll: 0, dPitch: 0, legs: 0, dLegs: 0, hold: 0, heading: 0 };
    scene.add(this.root);
    this.wool = new Scarf(scene);
    this.scarf = this.wool.mesh;
    this.root.scale.setScalar(1.08);
    this.phase = 0;
    this.stretch = 0;
  }
  /** state: { speed, grounded, gliding, swimming, riding, rise, lean, lift, low, aiming, windX, windZ } */
  pose(dt, s) {
    this.phase += dt * (s.riding ? 0 : 2.6 + s.speed * 1.02);
    const t = this.phase,
      run = Math.min(1, s.speed / 9),
      move = s.grounded ? Math.min(1, s.speed / 2.5) : 0,
      e = (o, k, v, r = 14) => {
        o.rotation[k] = ease(o.rotation[k], v, r, dt);
      };
    const swing = Math.sin(t) * (0.45 + run * 0.6) * move,
      lift = (x) => Math.max(0, x);
    this.glass.visible = Boolean(s.aiming);
    let bob = move * Math.abs(Math.cos(t)) * (0.03 + run * 0.05);
    if (s.riding) {
      e(this.legL.a, 'x', 0.5);
      e(this.legR.a, 'x', -0.35);
      e(this.legL.b, 'x', -0.35);
      e(this.legR.b, 'x', -0.5);
      e(this.armR.a, 'x', 0.75);
      e(this.armR.a, 'z', 0.3);
      e(this.armR.b, 'x', 0.35);
      e(this.armL.a, 'x', 1.9 + Math.sin(s.time * 2) * 0.05);
      e(this.armL.a, 'z', -0.35);
      e(this.armL.b, 'x', 0.3);
      e(this.torso, 'x', -0.12);
      e(this.torso, 'z', -(s.lean ?? 0) * 0.9);
      bob = -0.1;
    } else if (s.gliding) {
      // lying in the straps; close to the ground the legs come down to meet it
      const low = s.low ?? 0,
        paddle = Math.sin(s.time * 2.1) * 0.07;
      e(this.legL.a, 'x', -0.95 + low * 1.35 + paddle, 7);
      e(this.legR.a, 'x', -1.08 + low * 1.0 - paddle, 7);
      e(this.legL.b, 'x', -0.3 - low * 0.35, 7);
      e(this.legR.b, 'x', -0.18 - low * 0.25, 7);
      e(this.torso, 'x', -1.02 + low * 0.55, 6);
      e(this.torso, 'z', 0);
    } else if (s.swimming) {
      e(this.torso, 'x', -0.9);
      const k = Math.sin(s.time * 4);
      e(this.armL.a, 'x', 1.8 + k * 0.8);
      e(this.armR.a, 'x', 1.8 - k * 0.8);
      e(this.armL.a, 'z', -0.4);
      e(this.armR.a, 'z', 0.4);
      e(this.legL.a, 'x', -0.6 + k * 0.4);
      e(this.legR.a, 'x', -0.6 - k * 0.4);
      bob = -0.25;
    } else if (!s.grounded) {
      e(this.legL.a, 'x', s.rise > 0 ? 1.0 : 0.35);
      e(this.legR.a, 'x', s.rise > 0 ? -0.35 : -0.1);
      e(this.legL.b, 'x', -1.1);
      e(this.legR.b, 'x', -0.6);
      e(this.armL.a, 'x', -0.6);
      e(this.armR.a, 'x', 0.8);
      e(this.armL.a, 'z', -0.8);
      e(this.armR.a, 'z', 0.8);
      e(this.torso, 'x', -0.15);
    } else {
      e(this.legL.a, 'x', swing, 26);
      e(this.legR.a, 'x', -swing, 26);
      e(this.legL.b, 'x', -(0.12 + lift(-Math.cos(t)) * (0.5 + run * 0.9)) * move, 26);
      e(this.legR.b, 'x', -(0.12 + lift(Math.cos(t)) * (0.5 + run * 0.9)) * move, 26);
      if (s.aiming) {
        e(this.armR.a, 'x', 1.5);
        e(this.armR.b, 'x', 1.0);
        e(this.armL.a, 'x', 1.4);
        e(this.armL.b, 'x', 0.9);
        e(this.armR.a, 'z', -0.15);
        e(this.armL.a, 'z', 0.3);
      } else {
        e(this.armL.a, 'x', -swing * 0.9, 26);
        e(this.armR.a, 'x', swing * 0.9, 26);
        e(this.armL.a, 'z', -0.14 - run * 0.1);
        e(this.armR.a, 'z', 0.14 + run * 0.1);
        e(this.armL.b, 'x', 0.2 + run * 0.9);
        e(this.armR.b, 'x', 0.2 + run * 0.9);
      }
      e(this.torso, 'x', -0.04 - run * 0.24 * move);
      e(this.torso, 'z', -(s.lean ?? 0));
    }
    this.torso.rotation.y = Math.sin(t) * 0.12 * move;
    this.stand = ease(this.stand ?? 0.86, 0.86 + bob - (s.landed ?? 0) * 0.25, 20, dt);
    this.hang(dt, s);
    this.neck.rotation.x = -this.torso.rotation.x * 0.7 + Math.sin(s.time * 0.9) * 0.02;
    this.lantern.rotation.x = Math.sin(t * 2) * 0.2 * move - this.torso.rotation.x;
    this.root.updateMatrixWorld(true);
    this.wing.update(dt, s, (k, out) => this.root.worldToLocal(this.torso.localToWorld(out.copy(SEAMS[k]))));
    this.roll.scale.set(1, 1 - this.wing.open * 0.55, 1 - this.wing.open * 0.55);
    this.hold(dt, s);
    this.neck.localToWorld(knot.set(0.06, -0.05, 0.19));
    this.wool.update(dt, knot, back.set(0, 0, 1).transformDirection(this.root.matrixWorld), s.time, s.windX, s.windZ);
  }
  /** Her body on the straps: a pendulum under the sail, thrown outward in a turn and swinging on when it ends. */
  hang(dt, s) {
    const w = this.sway,
      on = Boolean(s.gliding);
    w.hold = ease(w.hold, on ? 1 : 0, on ? 9 : 16, dt);
    const roll = on ? -(s.lean ?? 0) * 0.8 : 0,
      pitch = on ? clamp((s.speed - 9) * 0.022, -0.2, 0.16) - clamp(s.rise * 0.02, -0.12, 0.2) : 0;
    // about one swing a second, dying away over three
    w.dRoll += ((roll - w.roll) * 34 - w.dRoll * 3) * dt;
    w.dPitch += ((pitch - w.pitch) * 34 - w.dPitch * 3) * dt;
    w.roll = clamp(w.roll + w.dRoll * dt, -0.75, 0.75);
    w.pitch = clamp(w.pitch + w.dPitch * dt, -0.4, 0.4);
    w.dLegs += ((w.roll - w.legs) * 22 - w.dLegs * 2.6) * dt;
    w.legs += w.dLegs * dt;
    const k = w.hold;
    this.hips.rotation.set(w.pitch * k, 0, w.roll * k);
    hung.set(0, this.stand, 0).sub(HANG).applyEuler(this.hips.rotation).add(HANG);
    this.hips.position.set(hung.x * k, this.stand + (hung.y - this.stand) * k, hung.z * k);
    const trail = clamp((w.legs - w.roll) * 1.3, -0.5, 0.5) * k;
    for (const leg of [this.legL, this.legR]) leg.a.rotation.z = trail;
  }
  /** Both fists on the bar, however she swings: shoulder and elbow are solved for it. */
  hold(dt, s) {
    const k = clamp((this.wing.open - 0.3) / 0.4, 0, 1) * (s.gliding ? 1 : 0);
    this.fists = k;
    if (!k) return;
    [this.armL, this.armR].forEach((arm, i) => {
      const side = i ? 1 : -1;
      this.torso.worldToLocal(this.root.localToWorld(this.wing.grip(i, reach))).sub(arm.a.position);
      const far = clamp(reach.length(), 0.12, UPPER + FORE - 0.004);
      reach.setLength(far);
      // the elbow points out and back
      const bend = Math.acos(clamp((UPPER * UPPER + far * far - FORE * FORE) / (2 * UPPER * far), -1, 1));
      elbow
        .set(side, 0.1, 0.35)
        .addScaledVector(reach, -elbow.dot(reach) / (far * far))
        .normalize();
      elbow.multiplyScalar(Math.sin(bend) * UPPER).addScaledVector(reach, (Math.cos(bend) * UPPER) / far);
      reach.sub(elbow).normalize();
      spare.setFromUnitVectors(DOWN, elbow.normalize());
      arm.a.quaternion.slerp(spare, k);
      reach.applyQuaternion(spare.invert());
      spare.setFromUnitVectors(DOWN, reach);
      arm.b.quaternion.slerp(spare, k);
    });
  }
}
