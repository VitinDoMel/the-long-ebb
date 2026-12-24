// What stops each lamp. Oil alone wakes none of them: every tower has a machine of its own, and each is worked by looking at it.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { air } from '../world/atmosphere.js';
import { groundHeight } from '../world/terrain.js';
import { addShape } from '../play/shapes.js';
import { clamp, ease, wrapAngle } from '../kit/random.js';

const TAU = Math.PI * 2,
  CREAM = '#f6ead2',
  RED = '#d8443a',
  IRON = '#2c3350',
  BRASS = '#d9a441',
  WOOD = '#9a6a48';
const level = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Places on the gallery are given as a turn from the side opposite the stair, and a distance from the middle. */
class Work {
  constructor(l) {
    this.l = l;
    this.back = l.open.middle + Math.PI;
    this.group = new THREE.Group();
    this.group.position.y = l.top - l.y;
    l.group.add(this.group);
    this.done = 0; // 0..1, how far along it is: when this stands still for long, Oona thinks aloud
  }
  local(turn, r, up = 0) {
    return [Math.cos(this.back + turn) * r, up, Math.sin(this.back + turn) * r];
  }
  spot(turn, r, up = 0) {
    const [x, y, z] = this.local(turn, r, up);
    return new THREE.Vector3(this.l.place.x + x, this.l.top + y, this.l.place.z + z);
  }
  /** A fixed part, solid as it is drawn. */
  build(seed, make) {
    const f = new Forge(seed);
    make(f);
    const g = f.group();
    this.group.add(g);
    addShape(g);
    return g;
  }
  /** A moving part, at a place of its own. */
  part(seed, at, make) {
    const f = new Forge(seed);
    make(f);
    const g = f.group();
    g.position.set(...at);
    this.group.add(g);
    return g;
  }
  deed() {
    return null;
  }
}

/** Penny Light: clockwork run down. Hold the wheel and the weight climbs. */
class Winding extends Work {
  constructor(l) {
    super(l);
    this.nudge = 'The weight has run down to the floor. The striped wheel by the rail must lift it: hold E.';
    const at = [-1.2, l.R + 2.5],
      [x, , z] = this.local(...at);
    this.at = this.spot(...at);
    this.build(501, (f) => {
      f.at(x, 0, z, 0, -(this.back + at[0]), 0, () => f.box(IRON, 0, 0.55, 0, 0.3, 1.1, 0.3).beam(BRASS, [0.05, 1.05, 0], [-0.4, 1.05, 0], 0.09));
      f.beam('#d8c398', [x, 1.05, z], this.local(at[0], 2.35, 5.4), 0.03, 0.03, 4);
    });
    this.wheel = this.part(502, [x, 1.05, z], (f) => {
      f.at(-0.42, 0, 0, 0, Math.PI / 2, 0, () => {
        f.ring(RED, 0, 0, 0, 0.72, 0.08);
        for (let k = 0; k < 6; k++)
          f.beam(k % 2 ? CREAM : RED, [0, 0, 0], [Math.cos((k / 6) * TAU) * 0.95, Math.sin((k / 6) * TAU) * 0.95, 0], 0.045);
      });
    });
    this.wheel.rotation.order = 'YXZ';
    this.wheel.rotation.y = -(this.back + at[0]);
    this.weight = this.part(503, this.local(at[0], 2.55, 0.5), (f) => f.box(BRASS, 0, 0, 0, 0.7, 0.9, 0.7).box(IRON, 0, 0.55, 0, 0.4, 0.2, 0.4));
  }
  deed(p) {
    return p.distanceTo(this.at) < 3.4 ? { text: this.done ? 'Keep winding' : 'Hold to wind the clockwork' } : null;
  }
  update(dt, { pos, held, sound }) {
    const winding = held && pos.distanceTo(this.at) < 3.4,
      was = this.done;
    this.done = clamp(was + (winding ? dt / 2.4 : -dt * 0.25), 0, 1);
    this.wheel.rotation.x += (this.done - was) * 16;
    this.weight.position.y = 0.5 + this.done * 4;
    if (Math.floor(was * 10) !== Math.floor(this.done * 10)) sound.knock(0.05);
    return this.done >= 1;
  }
}

/** Old Marrow: four bells and a tune the tower still hums. Give it back in the same order. */
class Bells extends Work {
  constructor(l) {
    super(l);
    this.nudge = 'The bells sound by themselves, one after another, then wait. Perhaps they want an answer.';
    this.tune = [1, 3, 0, 2];
    this.heard = 0; // how much of the tune has been given back
    this.clock = 0;
    this.bells = [-1.2, -0.4, 0.4, 1.2].map((turn, i) => {
      const s = 1 - i * 0.16,
        r = l.R + 2.3,
        [x, , z] = this.local(turn, r);
      this.build(510 + i, (f) =>
        f.at(x, 0, z, 0, -(this.back + turn), 0, () =>
          f
            .beam(WOOD, [0, 0, -0.75], [0, 2.7, -0.6], 0.09)
            .beam(WOOD, [0, 0, 0.75], [0, 2.7, 0.6], 0.09)
            .beam(RED, [0, 2.7, -0.8], [0, 2.7, 0.8], 0.09),
        ),
      );
      const bell = this.part(515 + i, [x, 2.65, z], (f) =>
        f
          .tube(BRASS, 0, -1.15 * s, 0, 0.55 * s, 0.24 * s, 0.95 * s, 10)
          .tube(IRON, 0, -0.25 * s, 0, 0.07, 0.07, 0.25 * s, 6)
          .on('glow', () => f.ring('#ffe08a', 0, -1.15 * s, 0, 0.62 * s, 0.07, Math.PI / 2, 0, 0, TAU, 16)),
      );
      return { bell, glow: bell.children.at(-1), at: this.spot(turn, r), pitch: [196, 261.6, 329.6, 440][i], swing: 0 };
    });
  }
  near(p) {
    return this.bells.findIndex((b) => p.distanceTo(b.at) < 1.9);
  }
  deed(p) {
    const i = this.near(p);
    return i < 0 ? null : { text: 'Strike the bell', run: () => (this.struck = i) };
  }
  ring(i, sound) {
    this.bells[i].swing = 1;
    sound.bell(this.bells[i].pitch, 0.16);
  }
  update(dt, { pos, sound }) {
    const hers = this.near(pos);
    this.time = (this.time ?? 0) + dt;
    for (const [i, b] of this.bells.entries()) {
      b.swing = Math.max(0, b.swing - dt * 0.9);
      // the one within her reach stirs a little: that is the one she would strike
      b.bell.rotation.x = Math.sin(b.swing * 14) * b.swing * 0.5 + (i === hers ? Math.sin(this.time * 5) * 0.09 : 0);
      b.glow.visible = b.swing > 0.25;
    }
    // what has been given back rightly stays alight, till a wrong one puts it all out
    for (const i of this.tune.slice(0, this.heard)) this.bells[i].glow.visible = true;
    const near = pos.distanceTo(this.spot(0, 0)) < this.l.rim + 3;
    if (this.struck !== undefined) {
      const i = this.struck;
      this.struck = undefined;
      this.ring(i, sound);
      this.clock = -4;
      if (i === this.tune[this.heard]) this.heard++;
      else {
        sound.play('bump');
        this.heard = i === this.tune[0] ? 1 : 0;
        this.clock = -1.4;
      }
      this.done = this.heard / 4;
      return this.heard === 4;
    }
    if (!near) return false;
    // the tune, over and over, while nobody is answering it
    const was = this.clock;
    this.clock += dt;
    for (let k = 0; k < 4; k++) if (was < k * 0.75 && this.clock >= k * 0.75) this.ring(this.tune[k], sound);
    if (this.clock > 0 && was <= 0 && this.heard) this.heard = 0;
    if (this.clock > 7) this.clock = -0.01;
    return false;
  }
}

/** The Stilt: a wind wheel stuck side on. Lean on its long tiller until the wind takes it. */
class WindWheel extends Work {
  constructor(l) {
    super(l);
    this.nudge = 'The wheel stands side on to the wind. That long beam turns it, if I put my shoulder to it.';
    this.angle = null;
    this.head = this.part(520, [0, 0, 0], (f) => {
      f.beam(IRON, [0, 4.6, 0], [0, 7.2, 0], 0.2);
      f.beam(IRON, [-1.6, 7.2, 0], [2.6, 7.2, 0], 0.16);
      f.on('double', () => f.quad(RED, [-1.5, 6.6, 0], [-3.6, 6.1, 0], [-3.6, 8.3, 0], [-1.5, 7.8, 0]));
      // the tiller hangs over the boards, never over the stair
      f.beam(WOOD, [0, 5, 0], [3.1, 4.8, 0], 0.12)
        .beam(WOOD, [3.1, 4.8, 0], [3.6, 1.15, 0], 0.11)
        .beam(RED, [3.5, 1.15, 0], [l.rim - 0.5, 1.15, 0], 0.13)
        .ball(BRASS, l.rim - 0.5, 1.15, 0, 0.2);
    });
    this.wheel = new THREE.Group();
    const f = new Forge(521);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      f.beam(IRON, [0, 0, 0], [0, Math.cos(a) * 2.5, Math.sin(a) * 2.5], 0.06, 0.05, 4).on('double', () =>
        f.quad(
          k % 2 ? CREAM : RED,
          [0.05, Math.cos(a) * 0.7, Math.sin(a) * 0.7],
          [0.05, Math.cos(a) * 2.5, Math.sin(a) * 2.5],
          [0.4, Math.cos(a + 0.42) * 2.5, Math.sin(a + 0.42) * 2.5],
          [0.4, Math.cos(a + 0.42) * 0.7, Math.sin(a + 0.42) * 0.7],
        ),
      );
    }
    f.ball(BRASS, 0, 0, 0, 0.35);
    this.wheel.add(f.group());
    this.wheel.position.set(2.7, 7.2, 0);
    this.head.add(this.wheel);
    this.spin = 0;
  }
  update(dt, { pos, wind, sound }) {
    const { place, top, rim } = this.l;
    // it was left well off the wind, with the beam over the far boards and not across the head of the stair
    this.angle ??= [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9].map((d) => this.back + d).find((a) => Math.abs(Math.sin(a - wind.angle)) > 0.7);
    // a shoulder against the beam
    const dx = pos.x - place.x,
      dz = pos.z - place.z,
      r = Math.hypot(dx, dz);
    if (Math.abs(pos.y - top) < 0.8 && r > 2.6 && r < rim + 0.4) {
      const her = Math.atan2(dz, dx),
        off = wrapAngle(her - this.angle),
        need = 0.55 / r;
      if (Math.abs(off) < need) {
        const give = Math.sign(off || 1) * Math.min(need - Math.abs(off), dt * 1.1),
          edge = Math.PI - this.l.open.half - 0.12;
        this.angle = this.back + clamp(wrapAngle(this.angle - give - this.back), -edge, edge);
        if (Math.random() < dt * 5) sound.knock(0.08);
        // what the beam does not yield, she does
        const back = wrapAngle(her - this.angle),
          left = need - Math.abs(back);
        if (left > 0) {
          const a = her + Math.sign(back || 1) * left;
          pos.x = place.x + Math.cos(a) * r;
          pos.z = place.z + Math.sin(a) * r;
        }
      }
    }
    this.head.rotation.y = -this.angle;
    const off = Math.abs(Math.sin(this.angle - wind.angle)), // either face will do
      pull = Math.max(0, 1 - off / 0.55);
    this.spin = ease(this.spin, pull * pull * 11, 1.2, dt);
    this.wheel.rotation.x += this.spin * dt;
    this.done = clamp(this.done + (off < 0.3 ? dt / 2.5 : -dt / 2), 0, 1);
    this.l.lamp.ember = 0.2 + this.done * 0.7;
    return this.done >= 1;
  }
}

/** Gannet's Tooth: a ray from the nearest lamp comes in at one mirror and has to be handed round to the eye in the lamp's side. */
class Mirrors extends Work {
  constructor(l) {
    super(l);
    this.nudge = 'A ray falls on the first mirror and goes to waste. There is a glass eye low on the side of the lamp.';
    const ring = l.R + 2.1,
      turns = [-TAU / 6, 0, TAU / 6];
    this.eye = this.spot(turns[2], 2.35, 1.35);
    this.mirrors = turns.map((turn, i) => {
      const [x, , z] = this.local(turn, ring),
        at = this.spot(turn, ring, 1.35);
      this.build(530 + i, (f) => f.tube(IRON, x, 0, z, 0.32, 0.14, 0.95, 8));
      const plate = this.part(533 + i, [x, 1.35, z], (f) =>
        f
          .box('#dff4f2', 0, 0, 0, 0.1, 0.8, 0.8)
          .ring(BRASS, 0, 0, 0, 0.5, 0.07, 0, Math.PI / 2, 0, TAU, 14)
          .beam(RED, [0.05, 0, 0], [0.75, 0, 0], 0.045)
          .on('glow', () => f.ring('#ffe9a8', 0, 0, 0, 0.52, 0.09, 0, Math.PI / 2, 0, TAU, 14)),
      );
      return { at, plate, rim: plate.children.at(-1), step: [2, 4, 3][i], turned: 0 };
    });
    this.mirrors.forEach((m, i) => {
      const to = this.mirrors[i + 1]?.at ?? this.eye;
      m.right = Math.atan2(to.z - m.at.z, to.x - m.at.x);
      m.turned = m.right + (m.step * TAU) / 6;
    });
    const [ex, ey, ez] = this.local(turns[2], 2.33, 1.35);
    this.part(537, [0, 0, 0], (f) =>
      f.at(ex, ey, ez, 0, -(this.back + turns[2]) + Math.PI / 2, 0, () =>
        f.ring(BRASS, 0, 0, 0, 0.45, 0.1, 0, 0, 0, TAU, 14).on('glow', () => f.ball('#8ff0e0', 0, 0, 0, 0.36, 0.36, 0.1, 1)),
      ),
    );
    const ray = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      shine = new THREE.MeshBasicMaterial({
        color: '#ffe9a8',
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    this.rays = Array.from({ length: 4 }, () => {
      const m = new THREE.Mesh(ray, shine);
      m.frustumCulled = false;
      m.visible = false;
      this.group.add(m);
      return m;
    });
  }
  deed(p) {
    const m = this.mirrors.find((q) => level(p, q.at) < 1.9 && Math.abs(p.y - this.l.top) < 1.5);
    return m ? { text: 'Turn the mirror', run: () => m.step++ } : null;
  }
  shine(k, from, to, wide) {
    const m = this.rays[k];
    m.visible = true;
    m.position.set(from.x - this.l.place.x, from.y - this.l.top, from.z - this.l.place.z);
    m.lookAt(to);
    m.scale.set(wide, wide, from.distanceTo(to));
  }
  update(dt, { lit, sound }) {
    for (const r of this.rays) r.visible = false;
    for (const m of this.mirrors) m.rim.visible = false;
    let done = 0,
      turning = false;
    for (const m of this.mirrors) {
      const to = m.right + (m.step * TAU) / 6;
      turning ||= Math.abs(to - m.turned) > 0.05;
      m.turned = ease(m.turned, to, 9, dt);
      m.plate.rotation.y = -m.turned;
    }
    let m = this.mirrors[0];
    const source = lit.length ? lit.reduce((a, b) => (level(a, m.at) < level(b, m.at) ? a : b)) : null,
      far = source ?? air.uSunDir.value.clone().multiplyScalar(600).add(m.at);
    this.shine(3, m.at, far, 0.07);
    for (let k = 0; m && k < 3; k++) {
      m.rim.visible = true; // the ray has found it
      const a = m.turned,
        from = m.at;
      let reach = 60,
        next = null;
      const along = (q) => (q.x - from.x) * Math.cos(a) + (q.z - from.z) * Math.sin(a),
        aside = (q) => Math.abs((q.z - from.z) * Math.cos(a) - (q.x - from.x) * Math.sin(a));
      const hits = (q, wide) => along(q) > 0.5 && aside(q) < wide && along(q) < reach;
      for (const q of this.mirrors)
        if (q !== m && hits(q.at, 0.5)) {
          reach = along(q.at);
          next = q;
        }
      const middle = this.spot(0, 0);
      if (hits(middle, 2.2)) {
        reach = along(middle) - 2.2;
        next = null;
      }
      this.shine(k, from, from.clone().add({ x: Math.cos(a) * reach, y: 0, z: Math.sin(a) * reach }), 0.06);
      if (hits(this.eye, 0.4) || (along(this.eye) > 0.5 && aside(this.eye) < 0.4 && reach > along(this.eye) - 1)) done = 1;
      m = next;
      if (next === this.mirrors[k + 1]) done = Math.max(done, (k + 1) / 3);
    }
    if (!turning) {
      if (done > this.done && done < 1) sound.play('sight');
      this.done = done;
    }
    return done >= 1 && !turning;
  }
}

/** Candlewick: its three wicks hang out in the air on a string. She has to fly the flame to them; one she misses is another climb. */
class Wicks extends Work {
  constructor(l) {
    super(l);
    this.nudge = 'Three paper lanterns on one string, going down and away. Nobody could reach them on foot.';
    this.caught = this.clock = 0;
    // it falls as a glide falls: a run off the gallery with nothing wasted passes through all three
    const path = [
      [0, 25, -2.8],
      [0.1, 43, -6.6],
      [0.22, 62, -11],
    ];
    this.lanterns = path.map(([turn, r, up], i) => {
      const at = this.local(turn, r, up),
        dull = this.part(540 + i, at, (f) => {
          for (const y of [-1.5, 1.4]) f.tube(IRON, 0, y, 0, 0.7, 0.7, 0.16, 8);
          for (let k = 0; k < 8; k++)
            f.beam(
              RED,
              [Math.cos((k / 8) * TAU) * 0.7, -1.4, Math.sin((k / 8) * TAU) * 0.7],
              [Math.cos((k / 8) * TAU) * 0.7, 1.4, Math.sin((k / 8) * TAU) * 0.7],
              0.05,
              0.05,
              4,
            );
          f.ball('#cfd8e6', 0, 0, 0, 1.15, 1.3, 1.15, 1).ring(BRASS, 0, 0, 0, 4.2, 0.12, 0, Math.PI / 2 - (this.back + turn), 0, TAU, 28);
        }),
        flame = this.part(543 + i, at, (f) =>
          f.on('glow', () =>
            f.ball('#ffb347', 0, 0, 0, 1.3, 1.5, 1.3, 1).ring('#ffd98a', 0, 0, 0, 4.22, 0.15, 0, Math.PI / 2 - (this.back + turn), 0, TAU, 28),
          ),
        );
      flame.visible = false;
      return { at: this.spot(turn, r, up), dull, flame, lit: false, far: 99, sway: 0 };
    });
    this.part(546, [0, 0, 0], (f) => {
      let last = this.local(0, l.rim - 0.2, 1.1);
      for (const [turn, r, up] of path) {
        const next = this.local(turn, r, up + 1.6);
        f.beam('#d8c398', last, next, 0.04, 0.04, 4);
        for (let k = 1; k < 8; k++) {
          const p = last.map((v, i) => v + ((next[i] - v) * k) / 8);
          f.on('double', () =>
            f.triangles(
              [p[0], p[1], p[2], p[0] + (next[0] - last[0]) * 0.04, p[1], p[2] + (next[2] - last[2]) * 0.04, p[0], p[1] - 0.9, p[2]],
              [RED, CREAM, BRASS][k % 3],
            ),
          );
        }
        last = next;
      }
    });
  }
  update(dt, { pos, traveller, sound, trails }) {
    this.clock += dt;
    for (const w of this.lanterns) {
      const far = Math.hypot(pos.x - w.at.x, (pos.y + 1 - w.at.y) * 0.65, pos.z - w.at.z);
      // it quivers and all but catches as she glides nearer, and is left swinging when she misses it
      const drawn = traveller.grounded || w.lit ? 0 : clamp((20 - far) / 13, 0, 1);
      if (drawn && far > w.far && w.far < 13 && w.sway === 0) {
        w.sway = 1;
        sound.play('cloak');
      }
      w.far = far;
      w.sway = Math.max(0, w.sway - dt * 0.35);
      w.dull.rotation.z = Math.sin(this.clock * 9) * drawn * 0.07 + Math.sin(w.sway * 22) * w.sway * 0.3;
      w.flame.rotation.z = w.dull.rotation.z;
      w.flame.visible = w.lit || Math.sin(this.clock * 13) > 1 - drawn * 1.2;
      if (!w.lit && far < 5.4 && !traveller.riding) {
        w.lit = w.flame.visible = true;
        this.caught++;
        sound.play('sight');
        trails.burst(w.at.x, w.at.y, w.at.z, 12, 4, 0.7, 1);
      }
    }
    this.done = this.caught / 3;
    return this.caught === 3;
  }
}

/** The Far Keeper: its weights fell off. Three heavy things on the pan at its foot lift the clock again. */
class Scale extends Work {
  constructor(l, loose) {
    super(l);
    this.nudge = 'A chain runs down from the lamp to a great pan on the ground, and the pan is empty.';
    this.loose = loose;
    const a = l.place.gate.angle + Math.PI,
      r = l.R + 10.5,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      y = groundHeight(l.place.x + x, l.place.z + z);
    this.pan = new THREE.Vector3(l.place.x + x, y, l.place.z + z);
    const down = y - l.top;
    this.part(550, [x, down, z], (f) => {
      f.tube(IRON, 0, -0.8, 0, 2.7, 2.7, 0.82, 20).tube(BRASS, 0, -0.04, 0, 2.3, 2.3, 0.09, 20);
      for (let k = 0; k < 3; k++) {
        const b = (k / 3) * TAU;
        f.beam(IRON, [Math.cos(b) * 2.6, 0, Math.sin(b) * 2.6], [0, 7, 0], 0.05, 0.05, 4);
      }
      // a cup for every weight it wants, high enough to be seen from afar
      for (let k = 0; k < 3; k++) f.tube(BRASS, ...this.cup(k), 0.18, 0.42, 0.36, 8);
    });
    // beam and chain, stirring in the wind: from the gallery one sees and hears that something hangs below
    this.yard = this.part(553, [0, 0, 0], (f) => {
      f.beam(IRON, [x, down + 7, z], [x, 1.6, z], 0.07, 0.07, 4);
      for (let k = 0; k < 9; k++) f.ball(BRASS, x, 1.2 - k * 1.5, z, 0.17);
      f.beam(RED, [x, 1.6, z], [Math.cos(a) * 2.2, 3.2, Math.sin(a) * 2.2], 0.16);
    });
    this.lights = [0, 1, 2].map((k) => {
      const [cx, cy, cz] = this.cup(k),
        g = this.part(551, [x + cx, down + cy + 0.55, z + cz], (f) => f.on('glow', () => f.ball('#ffcf7a', 0, 0, 0, 0.42)));
      g.visible = false;
      return g;
    });
    const c = Math.cos(a) * (l.R + 3.1),
      s = Math.sin(a) * (l.R + 3.1);
    this.cage = this.part(552, [c, down + 1, s], (f) => f.tube(BRASS, 0, -0.8, 0, 0.7, 0.7, 1.6, 8).tube(IRON, 0, 0.8, 0, 0.75, 0.1, 0.6, 8));
    this.low = down + 1;
    this.clock = this.stir = this.pawl = 0;
  }
  /** Where the k-th cup sits on its leg of the pan. */
  cup(k) {
    const b = (k / 3) * TAU;
    return [Math.cos(b) * 1.75, 2.3, Math.sin(b) * 1.75];
  }
  update(dt, { pos, sound }) {
    let on = 0;
    for (const b of this.loose.near(this.pan.x, this.pan.z)) if (b.wide > 0.8 && level(b.pos, this.pan) < 2.6) on++;
    on = Math.min(3, on);
    // her own weight tells: the cage lifts a little and the next cup flickers, but only as long as she stands there
    const her = on < 3 && level(pos, this.pan) < 2.4 && Math.abs(pos.y - this.pan.y) < 1.2;
    this.clock += dt;
    this.lights.forEach((g, k) => (g.visible = k < on || (her && k === on && Math.sin(this.clock * 9) > 0)));
    if (on !== this.on || her !== this.her) sound.knock(on !== this.on ? 0.6 : 0.4);
    this.on = on;
    this.her = her;
    const was = this.cage.position.y;
    this.cage.position.y = ease(was, this.low + (-this.low * on) / 3 + (her ? 2.2 : 0), 0.9, dt);
    // the chain clicks over its wheel as the cage climbs
    this.pawl += Math.abs(this.cage.position.y - was);
    if (this.pawl > 0.7) {
      this.pawl = 0;
      sound.knock(0.12);
    }
    this.stir = Math.max(0, this.stir - dt / 3);
    if (this.clock % 6 < dt) {
      this.stir = 1;
      if (Math.abs(pos.y - this.l.top) < 4 && level(pos, this.l.place) < this.l.rim + 3) sound.knock(0.3);
    }
    this.yard.rotation.y = Math.sin(this.clock * 3.1) * this.stir * 0.02;
    this.done = on / 3;
    return on === 3 && this.cage.position.y > -4;
  }
}

/** One machine to a lamp. The Mother Lamp has none: six lit lamps are what she waits for. */
export function buildWorks(lighthouses, loose) {
  const kinds = { penny: Winding, marrow: Bells, stilt: WindWheel, tooth: Mirrors, candle: Wicks, far: Scale };
  return new Map(lighthouses.list.filter((l) => kinds[l.place.id]).map((l) => [l.place.id, new kinds[l.place.id](l, loose)]));
}
