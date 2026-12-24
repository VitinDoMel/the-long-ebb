// Oona, the lamp apprentice: teal oilskin, mustard sou'wester, a long red scarf that shows the wind. Posed by hand each frame.
import * as THREE from 'three';
import { Forge } from './forge.js';
import { doubleMaterial, clothMaterial } from './atmosphere.js';
import { ease } from './random.js';

const COAT = '#1f7f86', COAT2 = '#176169', HAT = '#f0b23a', SKIN = '#c98a62', HAIR = '#5a2f2a', BOOT = '#6b3b33', PACK = '#f3e4c4', RED = '#e0432f';

const part = (seed, work) => { const f = new Forge(seed); f.shade = 0.035; work(f); return f.group(); };

export class TravellerModel {
  constructor(scene) {
    this.root = new THREE.Group();
    this.hips = new THREE.Group(); this.hips.position.y = 0.86; this.root.add(this.hips);
    this.torso = new THREE.Group(); this.hips.add(this.torso);
    this.torso.add(part(1, (f) => {
      f.tube(COAT, 0, -0.34, 0, 0.36, 0.235, 0.92, 9).tube(COAT2, 0, -0.36, 0, 0.375, 0.36, 0.08, 9).ball(COAT, 0, 0.56, 0, 0.245, 0.13, 0.2, 1);
      f.tube('#d9a441', 0, 0.06, 0, 0.31, 0.3, 0.07, 9).box('#d9a441', 0, 0.1, -0.3, 0.1, 0.1, 0.04);
      for (let k = 0; k < 3; k++) f.ball('#f3e4c4', 0.07, 0.42 - k * 0.12, -0.25 - k * 0.016, 0.022, 0.022, 0.015, 0);
      // the pack: rolled sail, brass kettle, coil of rope
      f.box(PACK, 0, 0.3, 0.33, 0.42, 0.5, 0.24).box('#d8c398', 0, 0.44, 0.33, 0.44, 0.1, 0.26).at(-0.32, 0.62, 0.33, 0, 0, -Math.PI / 2, () => f.tube(PACK, 0, 0, 0, 0.1, 0.1, 0.64, 8).tube(RED, 0, 0.1, 0, 0.106, 0.106, 0.07, 8).tube(RED, 0, 0.46, 0, 0.106, 0.106, 0.07, 8));
      f.ring('#b98f62', 0.24, 0.22, 0.34, 0.12, 0.035, 0, Math.PI / 2, 0, Math.PI * 2, 10).ball('#d9a441', -0.27, 0.16, 0.34, 0.1, 0.09, 0.1, 1);
    }));
    // the head is drawn large, so she reads from far off
    this.neck = new THREE.Group(); this.neck.position.y = 0.66; this.neck.scale.setScalar(1.22); this.torso.add(this.neck);
    this.neck.add(part(2, (f) => {
      f.ball(SKIN, 0, 0.15, -0.01, 0.17, 0.19, 0.175, 2).ball(HAIR, 0, 0.17, 0.05, 0.19, 0.19, 0.17, 1).limb(HAIR, [[0, 0.12, 0.18], [0.03, -0.04, 0.26], [0.02, -0.22, 0.27]], [0.08, 0.065, 0.02], 6);
      f.ball(SKIN, 0, 0.12, -0.185, 0.03, 0.03, 0.035, 0);
      for (const s of [-1, 1]) f.ball('#2a1d2e', s * 0.07, 0.165, -0.165, 0.022, 0.032, 0.015, 1);
      f.at(0, 0.27, 0.02, 0.1, 0, 0, () => f.tube(HAT, 0, -0.02, 0, 0.35, 0.3, 0.045, 12).tube(HAT, 0, 0.02, 0, 0.215, 0.13, 0.17, 10).ball(HAT, 0, 0.19, 0, 0.13, 0.05, 0.13, 1).tube('#c98a24', 0, 0.02, 0, 0.222, 0.21, 0.05, 10).box(HAT, 0, -0.05, 0.3, 0.34, 0.035, 0.22, -0.45));
      f.tube(RED, 0, -0.09, 0, 0.185, 0.16, 0.13, 9);
    }));
    const limb = (x, y, parent, ink, end, l0, l1, r) => {
      const a = new THREE.Group(), b = new THREE.Group();
      a.position.set(x, y, 0); b.position.y = -l0; a.add(b); parent.add(a);
      a.add(part(3, (f) => f.beam(ink, [0, 0.03, 0], [0, -l0, 0], r, r * 0.86, 7)));
      b.add(part(4, (f) => end(f, l1, r)));
      return { a, b };
    };
    const arm = (f, l, r) => f.beam(COAT, [0, 0.02, 0], [0, -l, 0], r * 0.9, r * 0.95, 7).ball(SKIN, 0, -l - 0.05, 0, 0.055, 0.07, 0.06, 1);
    const leg = (f, l, r) => f.beam(BOOT, [0, 0.04, 0], [0, -l + 0.06, 0], r * 0.95, r * 1.05, 7).box(BOOT, 0, -l + 0.045, -0.05, 0.15, 0.1, 0.3).tube('#8a5043', 0, -0.05, 0, r * 1.15, r * 1.15, 0.06, 7);
    this.armL = limb(-0.27, 0.53, this.torso, COAT, arm, 0.29, 0.25, 0.075);
    this.armR = limb(0.27, 0.53, this.torso, COAT, arm, 0.29, 0.25, 0.075);
    this.legL = limb(-0.12, -0.04, this.hips, '#4a3f5e', leg, 0.4, 0.43, 0.09);
    this.legR = limb(0.12, -0.04, this.hips, '#4a3f5e', leg, 0.4, 0.43, 0.09);
    this.lantern = part(5, (f) => { f.tube('#2c3350', 0, -0.32, 0, 0.075, 0.075, 0.03, 7).tube('#2c3350', 0, -0.13, 0, 0.085, 0.03, 0.06, 7).ring('#d9a441', 0, -0.04, 0, 0.05, 0.012, 0, 0, 0, Math.PI * 2, 8); f.on('glow', () => f.tube('#ffd27a', 0, -0.29, 0, 0.055, 0.055, 0.16, 7)); });
    this.lantern.position.set(0.33, -0.05, 0.02); this.torso.add(this.lantern);
    this.glass = part(6, (f) => f.at(0, 0, 0, -Math.PI / 2, 0, 0, () => f.tube('#d9a441', 0, 0, 0, 0.035, 0.04, 0.22, 8).tube('#8a5a34', 0, 0.2, 0, 0.048, 0.055, 0.24, 8)));
    this.glass.position.set(0.05, 0.17, -0.17); this.glass.visible = false; this.neck.add(this.glass);
    // the cloak-wing, only out while gliding
    this.wing = part(7, (f) => f.on('double', () => {
      const rib = (k, t) => { const a = k / 4, reach = 2.35 - t * 0.5 * Math.abs(a); return [a * reach, 0.62 - a * a * 0.62 - t * t * 0.3 + Math.cos(k * Math.PI) * 0.03, a * a * 0.45 - 0.2 + t * (1.5 - Math.abs(a) * 0.35) + (t === 1 && k % 2 ? 0.16 : 0)]; };
      for (let i = -4; i < 4; i++) for (const t of [0, 1 / 3, 2 / 3]) f.quad(t > 0.6 ? '#f0b23a' : i % 2 ? '#fff0d0' : RED, rib(i, t), rib(i + 1, t), rib(i + 1, t + 1 / 3), rib(i, t + 1 / 3));
    }));
    this.wing.children[0].material = clothMaterial;
    this.wing.position.set(0, 0.72, 0.1); this.torso.add(this.wing);
    scene.add(this.root);
    this.makeScarf(scene);
    this.phase = 0; this.stretch = 0;
  }
  makeScarf(scene) {
    this.knots = Array.from({ length: 12 }, () => ({ p: new THREE.Vector3(), q: new THREE.Vector3() }));
    const g = new THREE.BufferGeometry(), index = [];
    this.scarfPos = new Float32Array(12 * 2 * 3);
    const col = new Float32Array(12 * 2 * 3);
    for (let i = 0; i < 12; i++) { const c = new THREE.Color(i >= 10 ? '#f3e4c4' : RED); for (let k = 0; k < 2; k++) col.set([c.r, c.g, c.b], (i * 2 + k) * 3); if (i < 11) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.scarfPos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(index);
    this.scarf = new THREE.Mesh(g, doubleMaterial); this.scarf.frustumCulled = false; this.scarf.castShadow = true;
    scene.add(this.scarf);
  }
  /** state: { speed, grounded, gliding, swimming, riding, rise, lean, aiming, windX, windZ } */
  pose(dt, s) {
    this.phase += dt * (s.riding ? 0 : 2.6 + s.speed * 1.02);
    const t = this.phase, run = Math.min(1, s.speed / 9), move = s.grounded ? Math.min(1, s.speed / 2.5) : 0, e = (o, k, v, r = 14) => { o.rotation[k] = ease(o.rotation[k], v, r, dt); };
    const swing = Math.sin(t) * (0.45 + run * 0.6) * move, lift = (x) => Math.max(0, x);
    this.wing.visible = Boolean(s.gliding); this.glass.visible = Boolean(s.aiming);
    let bob = move * Math.abs(Math.cos(t)) * (0.03 + run * 0.05);
    if (s.riding) {
      e(this.legL.a, 'x', 0.5); e(this.legR.a, 'x', -0.35); e(this.legL.b, 'x', -0.35); e(this.legR.b, 'x', -0.5);
      e(this.armR.a, 'x', 0.75); e(this.armR.a, 'z', 0.3); e(this.armR.b, 'x', 0.35); e(this.armL.a, 'x', 1.9 + Math.sin(s.time * 2) * 0.05); e(this.armL.a, 'z', -0.35); e(this.armL.b, 'x', 0.3);
      e(this.torso, 'x', -0.12); e(this.torso, 'z', -(s.lean ?? 0) * 0.9); bob = -0.1;
    } else if (s.gliding) {
      e(this.legL.a, 'x', -0.5 + Math.sin(s.time * 3) * 0.1); e(this.legR.a, 'x', -0.7); e(this.legL.b, 'x', -0.4); e(this.legR.b, 'x', -0.3);
      for (const [a, k] of [[this.armL, -1], [this.armR, 1]]) { e(a.a, 'x', 0.3); e(a.a, 'z', k * 2.0); e(a.b, 'x', 0.1); }
      e(this.torso, 'x', -0.75); e(this.torso, 'z', -(s.lean ?? 0));
    } else if (s.swimming) {
      e(this.torso, 'x', -0.9); const k = Math.sin(s.time * 4);
      e(this.armL.a, 'x', 1.8 + k * 0.8); e(this.armR.a, 'x', 1.8 - k * 0.8); e(this.armL.a, 'z', -0.4); e(this.armR.a, 'z', 0.4); e(this.legL.a, 'x', -0.6 + k * 0.4); e(this.legR.a, 'x', -0.6 - k * 0.4); bob = -0.25;
    } else if (!s.grounded) {
      e(this.legL.a, 'x', s.rise > 0 ? 1.0 : 0.35); e(this.legR.a, 'x', s.rise > 0 ? -0.35 : -0.1); e(this.legL.b, 'x', -1.1); e(this.legR.b, 'x', -0.6);
      e(this.armL.a, 'x', -0.6); e(this.armR.a, 'x', 0.8); e(this.armL.a, 'z', -0.8); e(this.armR.a, 'z', 0.8); e(this.torso, 'x', -0.15);
    } else {
      e(this.legL.a, 'x', swing, 26); e(this.legR.a, 'x', -swing, 26);
      e(this.legL.b, 'x', -(0.12 + lift(-Math.cos(t)) * (0.5 + run * 0.9)) * move, 26); e(this.legR.b, 'x', -(0.12 + lift(Math.cos(t)) * (0.5 + run * 0.9)) * move, 26);
      if (s.aiming) { e(this.armR.a, 'x', 1.5); e(this.armR.b, 'x', 1.0); e(this.armL.a, 'x', 1.4); e(this.armL.b, 'x', 0.9); e(this.armR.a, 'z', -0.15); e(this.armL.a, 'z', 0.3); } else {
        e(this.armL.a, 'x', -swing * 0.9, 26); e(this.armR.a, 'x', swing * 0.9, 26); e(this.armL.a, 'z', -0.14 - run * 0.1); e(this.armR.a, 'z', 0.14 + run * 0.1); e(this.armL.b, 'x', 0.2 + run * 0.9); e(this.armR.b, 'x', 0.2 + run * 0.9);
      }
      e(this.torso, 'x', -0.04 - run * 0.24 * move); e(this.torso, 'z', -(s.lean ?? 0)); 
    }
    this.torso.rotation.y = Math.sin(t) * 0.12 * move;
    this.hips.position.y = ease(this.hips.position.y, 0.86 + bob - (s.landed ?? 0) * 0.25, 20, dt);
    this.neck.rotation.x = -this.torso.rotation.x * 0.7 + Math.sin(s.time * 0.9) * 0.02;
    this.lantern.rotation.x = Math.sin(t * 2) * 0.2 * move - this.torso.rotation.x;
    this.trailScarf(dt, s);
  }
  trailScarf(dt, s) {
    const head = this.neck.localToWorld(new THREE.Vector3(0.08, -0.02, 0.17)), k = this.knots, h = Math.min(dt, 0.033);
    if (k[0].p.distanceTo(head) > 5) k.forEach((n, i) => { n.p.copy(head).y -= i * 0.1; n.q.copy(n.p); });
    k[0].p.copy(head);
    for (let i = 1; i < k.length; i++) {
      const n = k[i], vx = (n.p.x - n.q.x) * 0.9, vy = (n.p.y - n.q.y) * 0.9, vz = (n.p.z - n.q.z) * 0.9;
      n.q.copy(n.p);
      const flap = Math.sin(s.time * 9 - i * 0.9) * (3 + i * 0.7);
      n.p.x += vx + (s.windX * 20 - s.windZ * flap) * h * h * 1.2; n.p.z += vz + (s.windZ * 20 + s.windX * flap) * h * h * 1.2; n.p.y += vy + (-7 + Math.sin(s.time * 7 - i) * 6) * h * h;
    }
    const d = new THREE.Vector3();
    for (let it = 0; it < 4; it++) for (let i = 1; i < k.length; i++) { d.copy(k[i].p).sub(k[i - 1].p); const l = d.length() || 1e-4; k[i].p.addScaledVector(d, (0.17 - l) / l); if (i === 1) k[0].p.copy(head); }
    k.forEach((n, i) => { const w = 0.085 + i * 0.004; this.scarfPos.set([n.p.x, n.p.y + w, n.p.z, n.p.x, n.p.y - w, n.p.z], i * 6); });
    this.scarf.geometry.attributes.position.needsUpdate = true;
    this.scarf.geometry.computeVertexNormals();
  }
}
