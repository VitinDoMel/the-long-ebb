// Old Tenement: a hermit crab the size of a church, walking its round of the middle ground with a crooked house on its back.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { CRAB_WALK } from '../places.js';
import { groundHeight } from '../world/terrain.js';
import { ease, wrapAngle, clamp } from '../kit/random.js';

const SHELL = '#d9705a',
  LEG = '#e58a5e',
  LEG2 = '#f0b07a',
  DARK = '#7d3a46',
  CREAM = '#f6ead2',
  SLATE = '#3f3f6b',
  TEAL = '#3f8f8a';
const HIP = 11.5,
  THIGH = 13,
  SHIN = 17;

export class OldTenement {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.body.add(this.carapace(), this.house());
    this.travel = 0;
    this.length = 0;
    this.legs = [];
    this.path = CRAB_WALK.map((p, i) => {
      const n = CRAB_WALK[(i + 1) % CRAB_WALK.length],
        l = Math.hypot(n[0] - p[0], n[1] - p[1]);
      this.length += l;
      return { x: p[0], z: p[1], l };
    });
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const thigh = new THREE.Group(),
          shin = new THREE.Group();
        const a = new Forge(90);
        a.limb(
          LEG,
          [
            [0, 0, 0],
            [0, 1.1, -THIGH * 0.5],
            [0, 0, -THIGH],
          ],
          [1.5, 1.7, 1.15],
          7,
        ).ball(DARK, 0, 0, -THIGH, 1.35);
        const b = new Forge(91);
        b.limb(
          LEG2,
          [
            [0, 0, 0],
            [0, 0.7, -SHIN * 0.45],
            [0, 0, -SHIN * 0.86],
          ],
          [1.15, 1.05, 0.62],
          7,
        ).beam(DARK, [0, 0, -SHIN * 0.84], [0, 0, -SHIN], 0.64, 0.16, 6);
        thigh.add(a.group());
        shin.add(b.group());
        this.root.add(thigh, shin);
        this.legs.push({
          side,
          thigh,
          shin,
          hip: new THREE.Vector3(side * 6.2, 0, -5.4 + i * 3.9),
          rest: new THREE.Vector3(side * (17.5 - Math.abs(i - 1.5) * 1.6), 0, -13.5 + i * 8.8),
          foot: new THREE.Vector3(),
          from: new THREE.Vector3(),
          to: new THREE.Vector3(),
          step: 1,
          phase: (i % 2) ^ (side > 0 ? 1 : 0),
        });
      }
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.stomps = [];
    this.move(0, true);
  }
  carapace() {
    const f = new Forge(92);
    f.ball(SHELL, 0, 0.5, -1, 8.4, 4.4, 9.4, 2).ball(LEG2, 0, -1.2, -1, 7.6, 3.2, 8.6, 1);
    for (let i = 0; i < 12; i++) {
      const a = f.random() * 6.28,
        r = 3 + f.random() * 4;
      f.tube('#f6d9b0', Math.cos(a) * r, 3.4 - r * 0.2, Math.sin(a) * r - 2, 0.7, 0.35, 0.8, 6);
    }
    for (const s of [-1, 1]) {
      f.limb(
        LEG,
        [
          [s * 1.8, 2, -9.2],
          [s * 2.3, 5.8, -11.2],
        ],
        [0.5, 0.42],
        6,
      )
        .ball(CREAM, s * 2.3, 6.5, -11.4, 1.15, 1.25, 1.15, 1)
        .ball('#2a1d2e', s * 2.4, 6.6, -12.2, 0.6, 0.75, 0.5, 1);
      f.limb(
        DARK,
        [
          [s * 0.8, 2.2, -9.6],
          [s * 4, 7.8, -15],
          [s * 7.5, 8.4, -22],
        ],
        [0.2, 0.13, 0.04],
        5,
      );
      // the great claw and the small one
      const k = s > 0 ? 1.35 : 0.9;
      f.limb(
        LEG,
        [
          [s * 6, -0.4, -7.2],
          [s * 9.6, -2, -12.4],
          [s * 6.4, -3.4, -17],
        ],
        [1.5, 1.6, 1.4],
        7,
      ).at(s * 6, -3.6, -17.4, -0.15, s * 0.35, 0, k, () =>
        f
          .ball(SHELL, 0, 0, -2, 2.5, 2.1, 3.4, 1)
          .limb(
            LEG2,
            [
              [1.3, 0.2, -3.6],
              [1.9, 0.4, -6.4],
              [0.5, 0.2, -8.8],
            ],
            [1.25, 0.95, 0.15],
            6,
          )
          .limb(
            LEG2,
            [
              [-1.4, 0, -3.4],
              [-1.8, 0.2, -5.8],
              [-0.3, 0.2, -8],
            ],
            [0.95, 0.7, 0.15],
            6,
          ),
      );
    }
    return f.group();
  }
  house() {
    const f = new Forge(93),
      win = (x, y, z, turn = 0) =>
        f.at(x, y, z, 0, turn, 0, () => {
          f.box(CREAM, 0, 0, 0, 1.7, 2.1, 0.24);
          f.on('glow', () => f.box('#ffcf7a', 0, 0, -0.1, 1.25, 1.65, 0.16));
          f.box(SLATE, 0, 0, -0.2, 0.12, 1.65, 0.06).box(SLATE, 0, 0, -0.2, 1.25, 0.12, 0.06);
        });
    f.box('#9a6a48', 0, 4.9, 0.6, 13.4, 0.9, 13.6);
    f.box('#e9c98f', 0, 8.6, 1, 10.4, 7, 9.8).box(TEAL, 0, 12.2, 1, 11, 0.5, 10.4);
    f.at(0.4, 12.4, 1.4, 0, 0, 0.05, () => {
      f.box('#d98f7c', 0, 3, 0, 9.6, 6, 8.8);
      f.at(-0.7, 6.2, 0, 0, 0, -0.1, () => {
        f.box(CREAM, 0, 2.4, 0, 7, 5, 7);
        f.loft(
          [
            [
              [-4.4, 4.7, -4.4],
              [0, 10.6, -4.4],
              [4.4, 4.7, -4.4],
            ],
            [
              [-4.4, 4.7, 4.4],
              [0, 10.6, 4.4],
              [4.4, 4.7, 4.4],
            ],
          ],
          () => SLATE,
        );
        f.on('double', () => f.triangles([-3.5, 4.9, -3.4, 0, 9.6, -3.4, 3.5, 4.9, -3.4, 3.5, 4.9, 3.4, 0, 9.6, 3.4, -3.5, 4.9, 3.4], CREAM));
        win(0, 2.6, -3.55);
        win(0, 6.4, -3.45);
        win(3.55, 2.6, 0, -Math.PI / 2);
        win(-3.55, 2.6, 0, Math.PI / 2);
        f.box('#9c4b45', 2.2, 8.6, 1.5, 1.3, 4.4, 1.3).box(DARK, 2.2, 10.9, 1.5, 1.6, 0.4, 1.6);
      });
      win(-2.4, 3, -4.45);
      win(2.3, 3, -4.45);
      win(4.85, 3, 0, -Math.PI / 2);
      win(-4.85, 3, 1, Math.PI / 2);
    });
    win(-3, 9, -3.95);
    win(3, 9, -3.95);
    win(5.25, 9, 2, -Math.PI / 2);
    win(-5.25, 9, 2, Math.PI / 2);
    f.box('#6b3b33', 0, 7.2, -3.95, 2, 4, 0.3);
    // balcony, washing line, a lamp on a crane, a round bay stuck on the side like a barnacle
    f.box('#9a6a48', 0, 12.4, -5.2, 9, 0.35, 2.6);
    for (let k = 0; k < 9; k++) f.box(CREAM, -4 + k, 13.1, -6.4, 0.14, 1.3, 0.14);
    f.box(CREAM, 0, 13.7, -6.4, 9, 0.16, 0.2);
    f.tube('#c9607a', 6, 8.2, 2, 2.4, 2.4, 3.4, 9).tube(SLATE, 6, 11.6, 2, 2.8, 0.2, 2.6, 9);
    f.beam('#6a4a4e', [-5, 12.8, -3], [-8.6, 17, -6.6], 0.2, 0.14, 5).beam('#6a4a4e', [-8.6, 17, -6.6], [-8.6, 14.8, -6.6], 0.05, 0.05, 4);
    f.on('glow', () => f.ball('#ffcf7a', -8.6, 14.2, -6.6, 0.75, 1, 0.75));
    f.on('double', () => {
      for (let k = 0; k < 6; k++)
        f.quad(
          ['#e0432f', CREAM, TEAL, '#f0b23a'][k % 4],
          [-5.6 - k * 0.1, 16.6 - k * 0.3, 5.6 - k * 1.5],
          [-5.6 - k * 0.1, 16.5 - k * 0.3, 4.7 - k * 1.5],
          [-6, 14.6 - k * 0.3, 4.8 - k * 1.5],
          [-6, 14.6 - k * 0.3, 5.6 - k * 1.5],
        );
    });
    f.beam('#d8c398', [3.6, 5, -5.6], [3.6, -7.5, -6.4], 0.08, 0.08, 4).tube('#d9a441', 3.6, -9, -6.4, 0.9, 0.35, 1.3, 9);
    return f.group();
  }
  along(d) {
    d = ((d % this.length) + this.length) % this.length;
    const n = this.path.length;
    for (let i = 0; i < n; i++) {
      const p = this.path[i];
      if (d <= p.l) {
        const t = d / p.l,
          a = this.path[(i + n - 1) % n],
          b = this.path[(i + 1) % n],
          c = this.path[(i + 2) % n],
          t2 = t * t,
          t3 = t2 * t;
        const k = (u, v, w, x) => 0.5 * (2 * v + (w - u) * t + (2 * u - 5 * v + 4 * w - x) * t2 + (3 * v - u - 3 * w + x) * t3);
        return { x: k(a.x, p.x, b.x, c.x), z: k(a.z, p.z, b.z, c.z) };
      }
      d -= p.l;
    }
    return this.path[0];
  }
  /** Set a foot down: on the ground where the leg can reach it, or drawn in toward the body until it can. */
  plant(foot) {
    for (let k = 0; k < 6; k++) {
      foot.y = groundHeight(foot.x, foot.z);
      if (Math.abs(foot.y - this.pos.y) < 9) return;
      foot.x += (this.pos.x - foot.x) * 0.16;
      foot.z += (this.pos.z - foot.z) * 0.16;
    }
    foot.y = clamp(foot.y, this.pos.y - 9, this.pos.y + 9);
  }
  move(dt, settle = false) {
    this.travel += dt * 3.4;
    const a = this.along(this.travel),
      b = this.along(this.travel + 6);
    const want = Math.atan2(b.z - a.z, b.x - a.x);
    this.heading = settle ? want : wrapAngle(this.heading + clamp(wrapAngle(want - this.heading), -0.25 * dt, 0.25 * dt));
    let y = 0;
    for (const [ox, oz] of [
      [0, 0],
      [12, 0],
      [-12, 0],
      [0, 12],
      [0, -12],
    ])
      y += groundHeight(a.x + ox, a.z + oz) / 5;
    this.pos.set(a.x, settle ? y : ease(this.pos.y, y, 1.2, dt), a.z);
    this.root.position.set(0, 0, 0);
    const turn = -this.heading - Math.PI / 2,
      c = Math.cos(turn),
      s = Math.sin(turn),
      sway = Math.sin(this.travel * 0.62);
    this.body.position.set(this.pos.x, this.pos.y + HIP + Math.abs(sway) * 0.5, this.pos.z);
    this.body.rotation.set(Math.sin(this.travel * 1.24) * 0.018, turn, sway * 0.035, 'YXZ');
    const world = (v, lead, out) => out.set(this.pos.x + v.x * c + (v.z - lead) * s, 0, this.pos.z - v.x * s + (v.z - lead) * c);
    const hip = new THREE.Vector3(),
      home = new THREE.Vector3(),
      knee = new THREE.Vector3(),
      d = new THREE.Vector3(),
      bend = new THREE.Vector3();
    const busy = [0, 1].map((p) => this.legs.some((l) => l.phase === p && l.step < 1));
    for (const leg of this.legs) {
      world(leg.rest, 0, home);
      if (settle) {
        this.plant(leg.foot.copy(home));
      }
      if (
        leg.step >= 1 &&
        (!busy[1 - leg.phase] || leg.foot.distanceTo(leg.thigh.position) > THIGH + SHIN - 1) &&
        Math.hypot(leg.foot.x - home.x, leg.foot.z - home.z) > 3.6
      ) {
        leg.step = 0;
        leg.from.copy(leg.foot);
        world(leg.rest, 5, leg.to);
        this.plant(leg.to);
      }
      if (leg.step < 1) {
        leg.step = Math.min(1, leg.step + dt * 1.15);
        const t = leg.step * leg.step * (3 - 2 * leg.step);
        leg.foot.lerpVectors(leg.from, leg.to, t);
        leg.foot.y += Math.sin(t * Math.PI) * 4.4;
        if (leg.step === 1) this.stomps.push({ x: leg.foot.x, y: leg.foot.y, z: leg.foot.z });
      }
      hip.set(leg.hip.x, -0.6, leg.hip.z).applyEuler(this.body.rotation).add(this.body.position);
      d.copy(leg.foot).sub(hip);
      const l = Math.min(d.length(), THIGH + SHIN - 0.2),
        angle = Math.acos(clamp((THIGH * THIGH + l * l - SHIN * SHIN) / (2 * THIGH * l), -1, 1));
      d.normalize();
      bend.set(0, 1, 0).addScaledVector(d, -d.y).normalize();
      knee
        .copy(hip)
        .addScaledVector(d, Math.cos(angle) * THIGH)
        .addScaledVector(bend, Math.sin(angle) * THIGH);
      leg.thigh.position.copy(hip);
      leg.thigh.lookAt(knee.clone().multiplyScalar(-1).addScaledVector(hip, 2));
      leg.shin.position.copy(knee);
      leg.shin.scale.z = Math.max(1, knee.distanceTo(leg.foot) / SHIN); // a touch of give, so the tip always meets the sand
      leg.shin.lookAt(leg.foot.clone().multiplyScalar(-1).addScaledVector(knee, 2));
    }
  }
}
