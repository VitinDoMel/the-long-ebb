// The skiff: a wheeled sailboat. Rolls over the dry sea on the wind, leans, hops dunes, and floats once the water is back.
import * as THREE from 'three';
import { SAIL, SHEET } from '../config.js';
import { Forge } from '../kit/forge.js';
import { groundHeight, groundNormal } from '../world/terrain.js';
import { floorAt, pushOut } from './solids.js';
import { pushShapes } from './shapes.js';
import { ease, clamp, wrapAngle, lerp } from '../kit/random.js';
import { doubleMaterial, dress } from '../world/atmosphere.js';

const TAU = Math.PI * 2,
  RED = '#e0432f',
  CREAM = '#f6ead2',
  WOOD = '#a8744c',
  BRASS = '#d9a441',
  TEAL = '#1f7f86';
const HULL = [1.7], // the bow rides over whatever is lower than knee height
  nudge = { x: 0, z: 0 },
  normal = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0),
  q = new THREE.Quaternion(),
  q2 = new THREE.Quaternion();

/** The mainsail's paint: a red sun going down behind three waves, on patched cream canvas. */
function sailPaint() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 640 }),
    g = c.getContext('2d');
  g.fillStyle = CREAM;
  g.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#efdfbf' : '#f9f0dc';
    g.fillRect(0, i * 108, 512, 104);
    g.fillStyle = 'rgba(120,80,60,.28)';
    g.fillRect(0, i * 108 + 104, 512, 3);
  }
  g.fillStyle = '#e2c79a';
  g.fillRect(356, 96, 92, 74);
  g.fillRect(60, 372, 70, 88);
  g.translate(262, 292);
  g.fillStyle = RED;
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i / 16) * TAU);
    g.beginPath();
    g.moveTo(-13, -146);
    g.lineTo(13, -146);
    g.lineTo(0, -190);
    g.fill();
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, 126, 0, 7);
  g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const [y, ink] of [
    [452, '#4fb0a8'],
    [500, '#2a8f92'],
    [552, TEAL],
  ]) {
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(0, 640);
    for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x / 34 + y) * 17);
    g.lineTo(512, 640);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return dress(new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }), { key: 'sail' });
}

/** A belly of cloth: rows up the mast, columns along the boom; reshaped every frame by how hard the wind fills it. */
function sailCloth(rows, cols, at, paint, material = doubleMaterial) {
  const g = new THREE.BufferGeometry(),
    pos = [],
    col = [],
    c = new THREE.Color();
  const grid = [];
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      c.set(paint((r + 0.5) / rows, (k + 0.5) / cols));
      for (const [a, b] of [
        [0, 0],
        [0, 1],
        [1, 1],
        [0, 0],
        [1, 1],
        [1, 0],
      ]) {
        grid.push([(r + a) / rows, (k + b) / cols]);
        pos.push(0, 0, 0);
        col.push(c.r, c.g, c.b);
      }
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      grid.flatMap(([v, u]) => [u, v]),
      2,
    ),
  );
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.frustumCulled = false;
  m.userData.fill = (belly, flap) => {
    const p = g.attributes.position;
    grid.forEach(([v, u], i) => {
      const s = at(v, u);
      p.setXYZ(
        i,
        s[0] + belly * Math.sin(u * Math.PI * 0.86 + 0.2) * Math.sin((v * 0.82 + 0.12) * Math.PI) + flap * Math.sin(u * 9 + v * 5) * u,
        s[1],
        s[2],
      );
    });
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
  return m;
}

export class Skiff {
  constructor(scene) {
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.heading = -Math.PI / 2;
    this.spin = 0;
    this.company = () => []; // people in the way: { x, y, z, r, tall }
    this.skirt = { side: 0, left: 0 }; // which way it is going round a wall, and for how much longer
    this.lean = 0;
    this.boom = 0;
    this.byHand = true; // whoever sails her trims the sail; otherwise it trims itself
    this.trim = 0.75; // how far the sheet lets the boom out
    this.fit = 1; // 0 flogging or strained .. 1 drawing full
    this.lost = false; // it has been out of trim since it last drew full
    this.flog = 0;
    this.belly = 0.6;
    this.grounded = true;
    this.afloat = false;
    this.speed = 0;
    this.fill = 0;
    this.sailed = 0;
    this.crew = false;
    this.sailPower = 1;
    this.climb = 1;
    this.song = 0; // 0..1, how far the lights of the course are helping
    this.airTime = 0;
    this.events = [];
    this.adrift = false; // torn loose by a surge: deaf to the whistle until someone climbs aboard
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    scene.add(this.root);
    this.build();
  }
  build() {
    const f = new Forge(77);
    f.shade = 0.035;
    f.at(0, 0.6, 0, 0, 0, 0, () => {
      f.hull(5.4, 1.75, 0.82, [CREAM, CREAM, RED, TEAL], 0.45, 0.74, 14);
      f.box('#c9935f', 0, 0.5, 0.35, 1.36, 0.07, 3.3);
      for (let k = 0; k < 8; k++) f.box('#a8744c', 0, 0.54, -1.1 + k * 0.42, 1.34, 0.02, 0.04);
      f.box(WOOD, 0, 0.74, 1.35, 1.4, 0.09, 0.42).box(WOOD, 0, 0.74, -0.75, 1.3, 0.09, 0.34);
      f.beam(BRASS, [0, 0.98, -2.5], [0, 1.5, -3.6], 0.07, 0.045, 6).ball(BRASS, 0, 1.52, -3.62, 0.09);
      f.box(PACK(), -0.35, 0.78, 1.95, 0.55, 0.45, 0.5, 0, 0.2)
        .box('#8a5a34', 0.32, 0.72, 1.95, 0.5, 0.36, 0.42, 0, -0.1)
        .ring('#d8c398', 0.55, 0.85, 0.7, 0.2, 0.05, Math.PI / 2, 0, 0, TAU, 10);
      // stern lantern on a crook
      f.beam(BRASS, [0.6, 0.78, 2.2], [0.86, 1.35, 2.35], 0.045, 0.035, 5)
        .beam(BRASS, [0.86, 1.35, 2.35], [1.1, 1.38, 2.4], 0.035, 0.03, 5)
        .tube('#2c3350', 1.1, 1.22, 2.4, 0.12, 0.03, 0.1, 7);
      f.on('glow', () => f.ball('#ffcf7a', 1.1, 1.1, 2.4, 0.12, 0.16, 0.12, 1));
      f.beam(WOOD, [0, 0.2, -0.95], [0, 6.9, -0.75], 0.095, 0.05, 8).ball(BRASS, 0, 6.95, -0.75, 0.1);
      for (const s of [-1, 1]) f.beam('#e8d6b6', [s * 0.8, 0.85, -0.3], [0, 6.3, -0.76], 0.014, 0.014, 3);
      f.beam('#e8d6b6', [0, 1.5, -3.55], [0, 6.4, -0.77], 0.014, 0.014, 3);
      // axles
      f.beam('#39405c', [-1.5, -0.08, 0.95], [1.5, -0.08, 0.95], 0.07, 0.07, 6).beam('#39405c', [0, 0.2, -1.8], [0, -0.1, -2.1], 0.07, 0.07, 6);
      for (const s of [-1, 1]) f.beam('#39405c', [s * 0.6, 0.35, 0.95], [s * 1.35, -0.05, 0.95], 0.05, 0.05, 5);
    });
    this.body.add(f.group());
    const wheel = (r) => {
      const w = new Forge(78);
      w.shade = 0.04;
      w.ring('#4a3f5e', 0, 0, 0, r, 0.085, 0, Math.PI / 2, 0, TAU, 20)
        .ring(BRASS, 0, 0, 0, r * 0.86, 0.03, 0, Math.PI / 2, 0, TAU, 20)
        .at(-0.12, 0, 0, 0, 0, -Math.PI / 2, () => w.tube(RED, 0, 0, 0, 0.12, 0.12, 0.24, 8));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        w.beam(CREAM, [0, 0, 0], [0, Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9], 0.03, 0.03, 4);
      }
      return w.group();
    };
    this.wheels = [
      [-1.5, 0.52, 0.95, 0.62],
      [1.5, 0.52, 0.95, 0.62],
      [0, 0.44, -2.12, 0.44],
    ].map(([x, y, z, r]) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const w = wheel(r - 0.08);
      g.add(w);
      this.body.add(g);
      return { g, w, r };
    });
    // main sail: a cream lug with a painted red sun over waves; a small striped jib
    this.rig = new THREE.Group();
    this.rig.position.set(0, 0.6, -0.78);
    this.body.add(this.rig);
    const boom = new Forge(79);
    boom.beam(WOOD, [0, 1.62, 0], [0, 1.5, 3.7], 0.055, 0.04, 6).beam(WOOD, [0, 5.1, -0.5], [0, 7.5, 2.0], 0.05, 0.035, 6);
    this.rig.add(boom.group());
    this.main = sailCloth(
      14,
      14,
      (v, u) => [0, lerp(1.66, 1.55, u) + v * lerp(3.6, 5.75, u), lerp(0.08, lerp(3.62, 2.0, v), u) - v * 0.32 * (1 - u)],
      () => CREAM,
      sailPaint(),
    );
    this.rig.add(this.main);
    this.jib = sailCloth(
      8,
      6,
      (v, u) => {
        const a = [0, 1.7 + v * 4.5, -3.42 + v * 2.6],
          b = [0, 1.75 + v * 4.5, -0.92 + v * 0.1];
        return [0, lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
      },
      (v) => (((v * 8) | 0) % 2 ? RED : CREAM),
    );
    this.jib.position.set(0, 0.45, 0.1);
    this.body.add(this.jib);
    this.pennant = sailCloth(
      1,
      6,
      (v, u) => [0, 7.2 + (v - 0.5) * 0.36 * (1 - u), 0.05 + u * 1.5],
      () => RED,
    );
    this.pennant.position.set(0, 0.5, -0.76);
    this.body.add(this.pennant);
  }
  place(x, z, heading) {
    this.pos.set(x, groundHeight(x, z), z);
    this.vel.set(0, 0, 0);
    this.heading = heading;
    this.spin = 0;
    this.airTime = 0;
    this.skirt = { side: 0, left: 0 };
  }
  /** Where the boom should stand: hard in when beating, square out before the wind. */
  bestTrim(wind) {
    const off = Math.abs(wrapAngle(wind.angle - this.heading));
    return clamp(1.35 - off * 0.42, SHEET.in, SHEET.out);
  }
  /** Haul in (below 0) or let out by `turn` radians, and see how well the sail draws there. */
  sheetHome(dt, turn, wind, sailing) {
    const best = this.bestTrim(wind);
    if (!this.byHand) {
      this.trim = ease(this.trim, best, 3, dt);
      this.fit = 1;
      return 1;
    }
    this.trim = clamp(this.trim + turn, SHEET.in, SHEET.out);
    // close to right, and left alone, it settles: small turns of the helm need no hand on the sheet
    if (!turn && Math.abs(best - this.trim) < SHEET.snug * 1.6) this.trim = ease(this.trim, best, 1.6, dt);
    const miss = clamp((Math.abs(best - this.trim) - SHEET.snug) / (SHEET.lost - SHEET.snug), 0, 1);
    this.fit = 1 - miss * miss * (3 - 2 * miss);
    if (this.fit < 0.6) this.lost = true;
    else if (this.lost && this.fit > 0.93 && sailing) {
      this.lost = false;
      this.belly *= 1.5;
      this.events.push('full');
    }
    // let out too far it flogs, and is heard
    this.flog += sailing && this.trim > best ? dt * (1 - this.fit) * 9 : 0;
    if (this.flog > 1) {
      this.flog = 0;
      this.events.push('flog');
    }
    return SHEET.slack + (SHEET.best - SHEET.slack) * this.fit;
  }
  /** Helm: steer -1..1, sheet (sail out), trim (radians hauled in or let out), brake, hop. */
  update(dt, helm, wind, sea) {
    const p = this.pos,
      v = this.vel,
      fx = Math.cos(this.heading),
      fz = Math.sin(this.heading);
    const water = sea.surface(p.x, p.z),
      land = floorAt(p.x, p.z, p.y, 0.9);
    this.afloat = water - 0.42 > land;
    let along = v.x * fx + v.z * fz,
      side = -v.x * fz + v.z * fx;
    const gust = wind.gust(p.x, p.z) * wind.strength,
      drive = wind.drive(this.heading) * this.sheetHome(dt, helm.trim ?? 0, wind, helm.sheet);
    this.fill = ease(this.fill, helm.sheet ? drive * gust : 0, 2.6, dt);
    const top = Math.max(
      SAIL.push * (1 + this.song * 0.6),
      SAIL.top * this.fill * this.sailPower * (this.afloat ? 0.82 : 1) * (1 + this.song * 0.15),
    );
    if (this.grounded || this.afloat) {
      if (helm.sheet && along < top) along += SAIL.accel * (0.55 + this.fill * 0.75) * (1 - Math.max(0, along) / top) * dt * 1.5;
      if (helm.brake) along = along > 0.4 ? along - SAIL.brake * dt : Math.max(-4, along - 5 * dt);
      along -= along * (helm.sheet ? SAIL.drag * 0.35 : SAIL.drag * 2.2) * dt;
      if (along > top) along = ease(along, top, 0.5, dt);
      side = ease(side, 0, this.afloat ? 2.2 : SAIL.grip, dt);
      if (!this.afloat) {
        groundNormal(p.x, p.z, normal, 2.4);
        const s = SAIL.gravity * 0.62;
        along += ((normal.x * fx + normal.z * fz) * s * dt) / (normal.x * fx + normal.z * fz < 0 ? this.climb : 1);
        side += (-normal.x * fz + normal.z * fx) * s * 0.35 * dt;
      }
      if (helm.hop && this.airTime < 0.1) {
        v.y = SAIL.hop;
        this.grounded = false;
        this.events.push('hop');
      }
    }
    const bite = clamp(Math.abs(along) / 7, 0.28, 1) / (1 + Math.max(0, along - 14) * 0.028);
    // touching a wall, the hull goes round it by the side it took first, whatever the helm says, unless she brakes
    const k = this.skirt;
    if (k.left > 0) k.left = helm.brake ? 0 : k.left - dt;
    const steer = k.left > 0 && helm.steer * k.side < 0 ? 0 : helm.steer;
    this.spin = ease(this.spin, steer * SAIL.turn * bite * (along < -0.5 ? -1 : 1) * (this.grounded || this.afloat ? 1 : 0.5), 6, dt);
    this.heading = wrapAngle(this.heading + this.spin * dt);
    const gx = Math.cos(this.heading),
      gz = Math.sin(this.heading),
      keep = this.grounded || this.afloat ? 1 : 0;
    if (keep) {
      v.x = gx * along - gz * side;
      v.z = gz * along + gx * side;
    }
    const ox = p.x,
      oz = p.z;
    const strides = Math.ceil((Math.hypot(v.x, v.z) * dt) / 0.8) || 1;
    for (let k = 0; k < strides; k++) {
      p.x += (v.x * dt) / strides;
      p.z += (v.z * dt) / strides;
      this.loose?.shove(this, 1.5, p.y, p.y + 2, 4, nudge);
      for (const wall of [() => pushOut(p, 1.5, p.y, p.y + 2, nudge, true), () => pushShapes(p, 1.1, HULL, nudge), () => this.giveWay(nudge)]) {
        if (!wall()) continue;
        p.x += nudge.x;
        p.z += nudge.z;
        const n = Math.hypot(nudge.x, nudge.z) || 1,
          into = (v.x * nudge.x + v.z * nudge.z) / n;
        if (into < 0) {
          if (into < -2) this.events.push(into < -5 ? 'bump' : 'brush');
          v.x -= (1.25 * into * nudge.x) / n;
          v.z -= (1.25 * into * nudge.z) / n;
        }
        this.glance(gx, gz, nudge.x / n, nudge.z / n, dt);
      }
    }
    // a cliff face stops the bow
    const ahead = floorAt(p.x + gx * 2.2, p.z + gz * 2.2, p.y + 2.4, 1);
    if (!this.afloat && this.grounded && along > 0 && (ahead - p.y) / 2.2 > SAIL.maxSlope + 0.25) {
      p.x = ox;
      p.z = oz;
      v.x *= 0.55;
      v.z *= 0.55;
      groundNormal(p.x + gx * 2.2, p.z + gz * 2.2, normal, 2);
      this.glance(gx, gz, normal.x, normal.z, dt);
      if (along > 7) this.events.push('bump');
    }
    v.y -= SAIL.gravity * dt;
    p.y += v.y * dt;
    const floor = floorAt(p.x, p.z, p.y, 1.1),
      float = sea.surface(p.x, p.z) - 0.42;
    const rest = Math.max(floor, float);
    const wasUp = !this.grounded;
    if (float > floor && p.y < float + 0.3 && v.y < 4) {
      v.y = ease(v.y, (float - p.y) * 5, 9, dt);
      this.grounded = true;
      if (wasUp && this.airTime > 0.35) this.events.push('splash');
      this.airTime = 0;
    } else if (p.y <= rest) {
      const climb = (rest - (p.y - v.y * dt)) / Math.max(dt, 1e-3);
      if (wasUp && this.airTime > 0.3) this.events.push('land');
      p.y = rest;
      v.y = clamp(climb, -30, Math.min(13, Math.hypot(v.x, v.z) * 1.2)); // a slope throws it as hard as it was taken; a kerb under a parked keel does not
      this.grounded = true;
      this.airTime = 0;
    } else if (p.y - rest < 0.32 && v.y < 2.5 && this.airTime < 0.1) {
      p.y = rest;
      v.y = Math.min(0, v.y);
      this.grounded = true;
    } else {
      this.grounded = false;
      this.airTime += dt;
    }
    this.speed = Math.hypot(v.x, v.z);
    this.along = along;
    this.sailed += Math.hypot(p.x - ox, p.z - oz);
  }
  /** Nobody is run down: the hull goes round people. */
  giveWay(out) {
    const p = this.pos;
    for (const o of this.company()) {
      const dx = p.x - o.x,
        dz = p.z - o.z,
        d = Math.hypot(dx, dz) || 1e-3,
        deep = o.r + 1.2 - d;
      if (deep <= 0 || p.y > o.y + o.tall || p.y + 1.7 < o.y) continue;
      out.x = (dx / d) * deep;
      out.z = (dz / d) * deep;
      return true;
    }
    return false;
  }
  /** Nose along a wall instead of butting at it. */
  glance(gx, gz, nx, nz, dt) {
    if (gx * nx + gz * nz >= 0) return;
    const k = this.skirt;
    if (k.left <= 0) k.side = gx * nz - gz * nx >= 0 ? 1 : -1;
    k.left = 0.7;
    this.heading = wrapAngle(this.heading + k.side * 2.2 * dt);
  }
  /** Rest the parked skiff on whatever is under it. */
  idle(dt, wind, sea) {
    this.update(dt, { steer: 0, sheet: false, brake: !this.adrift, hop: false }, wind, sea);
    if (this.along < 0) {
      this.vel.x = 0;
      this.vel.z = 0;
    }
  }
  draw(dt, time, wind, sea) {
    const p = this.pos,
      r = this.root;
    if (this.afloat) {
      const e = 1.6;
      normal.set(sea.surface(p.x - e, p.z) - sea.surface(p.x + e, p.z), 2 * e, sea.surface(p.x, p.z - e) - sea.surface(p.x, p.z + e)).normalize();
    } else if (this.grounded) {
      groundNormal(p.x, p.z, normal, 1.7);
      const lean = Math.hypot(normal.x, normal.z);
      if (lean > 0.72) normal.set((normal.x / lean) * 0.72, 0.694, (normal.z / lean) * 0.72); // against a cliff she leans, but never lies down
    } else normal.lerp(up, Math.min(1, dt * 1.5)).normalize();
    q.setFromUnitVectors(up, normal);
    q2.setFromAxisAngle(up, -this.heading - Math.PI / 2);
    q.multiply(q2);
    r.quaternion.slerp(q, 1 - Math.exp(-10 * dt));
    r.position.copy(p);
    const off = wrapAngle(wind.angle - this.heading),
      side = Math.sin(off) >= 0 ? 1 : -1;
    this.lean = ease(this.lean, clamp(this.spin * this.speed * 0.012 + Math.sin(off) * this.fill * 0.13, -0.3, 0.3), 5, dt);
    this.body.rotation.z = -this.lean + Math.sin(time * 21) * 0.003 * Math.min(1, this.speed / 12);
    this.body.rotation.x = clamp(this.grounded ? 0 : this.vel.y * 0.012, -0.2, 0.2);
    // the boom swings to leeward, as far as the sheet lets it; the sail flogs when that is too far, and lies flat when it is not enough
    const slack = this.crew && this.trim > this.bestTrim(wind) ? 1 - this.fit : 0;
    this.boom = ease(this.boom, side * (this.crew ? this.trim : 0.18), 6, dt);
    this.rig.rotation.y = this.boom + Math.sin(time * 13) * slack * 0.07;
    const flap = Math.sin(time * 17) * (0.09 * (this.crew ? clamp(0.7 - this.fill, 0, 1) : 0.45) + slack * 0.26);
    this.belly = ease(this.belly, side * (0.18 + this.fill * 0.78) * (0.25 + this.fit * 0.75), 3, dt);
    this.main.userData.fill(this.belly, flap);
    this.jib.userData.fill(this.belly * 0.62, flap * 0.7);
    this.pennant.rotation.y = -wind.angle - Math.PI / 2 + Math.PI + this.heading + Math.PI / 2 + Math.sin(time * 8) * 0.14;
    this.pennant.userData.fill(0, 0.12 * Math.sin(time * 10));
    this.wheels.forEach((w, i) => {
      w.w.rotation.x -= ((this.along ?? 0) * dt) / w.r;
      if (i === 2) w.g.rotation.y = -this.spin * 0.45;
    });
  }
  /** Where the sailor's boots go, and which way they face. */
  seat(model) {
    this.root.updateMatrixWorld(true);
    model.root.position.copy(this.body.localToWorld(new THREE.Vector3(0.12, 1.13, 0.95)));
    this.body.getWorldQuaternion(model.root.quaternion);
  }
}
function PACK() {
  return '#f3e4c4';
}
