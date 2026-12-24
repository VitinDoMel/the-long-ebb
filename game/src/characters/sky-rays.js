// Sky-rays: mantas that learned to fly when the sea left. They keep about the wonders, so rays in the air mean something is below.
// Each flies for itself: it picks a spot, beats up to speed, glides, leans into its turns, and now and then dives, rides warm air up
// or wanders off alone. What holds a flock together is only that they like the same places, and one another's wake.
import * as THREE from 'three';
import { Forge } from '../kit/forge.js';
import { WONDERS } from '../places.js';
import { dress } from '../world/atmosphere.js';
import { pushShapes, topAt } from '../play/shapes.js';
import { groundHeight } from '../world/terrain.js';
import { clamp, ease, lerp, makeRandom, wrapAngle } from '../kit/random.js';

const PER = 7,
  CLEAR = 9, // metres kept over ground, water and rooftops
  LEVEL = [0],
  /** What a ray may take into its head next, and how often. */
  MOODS = [
    ['roam', 0.44],
    ['follow', 0.24],
    ['rise', 0.13],
    ['dive', 0.1],
    ['stray', 0.09],
  ];

export class SkyRays {
  constructor(scene) {
    const f = new Forge(120);
    f.shade = 0.03;
    const row = (z, w, y) => [
      [-w, y, z + w * 0.42],
      [-w * 0.5, 0.12, z + w * 0.1],
      [0, 0.42, z],
      [w * 0.5, 0.12, z + w * 0.1],
      [w, y, z + w * 0.42],
    ];
    f.on('double', () => {
      f.loft([row(-2.2, 0.9, 0.1), row(-1.2, 3.1, 0), row(-0.2, 5.4, 0), row(0.9, 4.1, 0), row(2.2, 1.4, 0), row(3, 0.3, 0.1)], (r, i) =>
        r === 1 && (i === 0 || i === 3) ? '#f6ead2' : i === 1 || i === 2 ? '#39407c' : '#4c5a9c',
      );
      // a pale belly hung just under the back, with a coral edge: from below they read as friends, not as shadows
      const belly = [row(-2.1, 0.8, 0), row(-1.2, 2.9, -0.1), row(-0.2, 5, -0.1), row(0.9, 3.8, -0.1), row(2.1, 1.2, -0.1)].map((r) =>
        r.map(([x, y, z]) => [x, y - 0.16, z]),
      );
      f.loft(belly, (r, i) => (i === 0 || i === 3 ? '#ffb08a' : '#fff4dc'));
      f.quad('#39407c', [-0.12, 0.2, 2.8], [0.12, 0.2, 2.8], [0.03, 0.1, 9], [-0.03, 0.1, 9]);
      for (const s of [-1, 1]) f.quad('#39407c', [s * 0.5, 0.1, -2.1], [s * 0.95, 0.1, -2], [s * 0.85, -0.1, -3.3], [s * 0.6, -0.1, -3.3]);
    });
    const material = dress(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), {
      key: 'ray',
      glow: 'outgoingLight += diffuseColor.rgb * uSunColor * (0.5 - uNight * 0.3);',
      // beat: how far through the stroke, how hard, and how sharply it is turning
      vertexHead: 'attribute vec3 beat;',
      vertex: `
float reachX = abs(position.x), behind = max(0.0, position.z - 2.2);
transformed.y += sin(beat.x - reachX * 0.38) * reachX * reachX * 0.062 * beat.y + (1.0 - beat.y) * reachX * reachX * 0.016 - sin(beat.x) * 0.3 * beat.y;
transformed.y += sin(beat.x * 0.5 - position.z * 0.5) * behind * 0.13 * (0.35 + beat.y * 0.65);
transformed.x += beat.z * behind * behind * 0.09;`,
    });
    const rnd = makeRandom(44),
      g = f.geometry('double');
    this.rnd = rnd;
    this.flocks = [...WONDERS.map((w) => ({ x: w.x, z: w.z, r: 46 + rnd() * 26, h: 34 + rnd() * 22 })), { x: 20, z: 760, r: 90, h: 44 }];
    // one flock with no wonder of its own: it races the skiff whenever she is really moving
    this.racers = { x: -190, z: 640, r: 40, h: 40, chase: 0 };
    this.flocks.push(this.racers);
    this.count = this.flocks.length * PER;
    this.beat = new THREE.InstancedBufferAttribute(new Float32Array(this.count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('beat', this.beat);
    this.each = [];
    for (const k of this.flocks) {
      k.y = Math.max(groundHeight(k.x, k.z), -8) + k.h;
      k.rays = Array.from({ length: PER }, () => this.hatch(k));
      this.each.push(...k.rays);
    }
    this.mesh = new THREE.InstancedMesh(g, material, this.count);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    scene.add(this.mesh);
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
  }
  /** One ray, somewhere about its flock's place. */
  hatch(flock) {
    const { rnd } = this,
      a = rnd() * 6.28,
      r = flock.r * (0.2 + rnd() * 0.9),
      size = 0.6 + rnd() * 0.7,
      ray = {
        flock,
        size,
        cruise: 7 + rnd() * 5, // metres a second when nothing presses
        agile: 0.4 + rnd() * 0.35, // the sharpest it turns
        rate: (1.7 + rnd() * 0.9) / Math.sqrt(size), // small ones beat faster
        nerve: 17 + rnd() * 15, // how near is too near
        x: flock.x + Math.cos(a) * r,
        y: flock.y + rnd() * 20 - 8,
        z: flock.z + Math.sin(a) * r,
        heading: rnd() * 6.28,
        turn: 0,
        climb: 0,
        stroke: rnd() * 6.28,
        power: rnd(),
        beating: rnd() < 0.5,
        rest: rnd() * 4, // seconds until it changes between beating and gliding
        fright: 0,
        floor: -1e9,
        dodge: { x: 0, z: 0 }, // which way is clear of the wall it is heading for
        look: rnd() * 0.5,
        goal: { x: 0, y: 0, z: 0 },
      };
    ray.speed = ray.cruise;
    this.choose(ray, 'roam');
    ray.left *= rnd();
    return ray;
  }
  /** What it will do next: a spot to make for, a mate to trail, warm air to ride, a stoop at the ground, or a turn alone. */
  choose(e, mood) {
    const { rnd } = this,
      k = e.flock;
    if (!mood) {
      let n = rnd();
      mood = MOODS.find(([, share]) => (n -= share) < 0)?.[0] ?? 'roam';
      if (e.mood === 'dive' || e.mood === 'stray') mood = 'roam'; // back to the others first
    }
    const a = rnd() * 6.28,
      r = k.r * (mood === 'stray' ? 2 + rnd() : 0.15 + rnd());
    e.mood = mood;
    e.side = rnd() < 0.5 ? -1 : 1;
    e.mate = k.rays?.[Math.floor(rnd() * PER)];
    if (mood === 'follow' && (!e.mate || e.mate === e || e.mate.mate === e)) e.mood = 'roam';
    e.goal.x = k.x + Math.cos(a) * r;
    e.goal.z = k.z + Math.sin(a) * r;
    e.goal.y = k.y + (mood === 'dive' ? -18 - rnd() * 12 : mood === 'stray' ? 4 + rnd() * 18 : rnd() * 26 - 11);
    e.off = { x: rnd() * 34 - 17, y: rnd() * 14 - 7, z: rnd() * 30 - 15 };
    e.left = { roam: 9, follow: 6, rise: 9, dive: 7, stray: 14 }[e.mood] * (0.7 + rnd() * 0.8);
  }
  /** Bring the racing flock towards its place off the skiff's starboard bow; `near` 1 puts it there at once. */
  escort({ pos, heading, speed }, near) {
    const k = this.racers,
      c = Math.cos(heading),
      s = Math.sin(heading),
      ahead = 18 + speed * 0.5,
      abeam = 34;
    k.x += (pos.x + c * ahead - s * abeam - k.x) * near;
    k.z += (pos.z + s * ahead + c * abeam - k.z) * near;
    k.y += (pos.y + 24 - k.y) * near;
    k.chase = speed;
    if (near < 1) return;
    for (const e of k.rays) Object.assign(e, { x: k.x + e.off.x, y: k.y + e.off.y, z: k.z + e.off.z, heading, speed, turn: 0, climb: 0 });
  }
  /** her: where Oona is. skiff: the one being sailed, or null. */
  update(dt, her, skiff, sea) {
    const k = this.racers;
    if (skiff && skiff.speed > 9) this.escort(skiff, 1 - Math.exp(-0.9 * dt));
    else {
      k.chase = 0;
      k.y += (Math.max(groundHeight(k.x, k.z), -8) + k.h - k.y) * (1 - Math.exp(-0.15 * dt));
    }
    const { o, beat } = this;
    this.each.forEach((e, i) => {
      this.fly(e, Math.min(dt, 0.1), her, sea);
      o.position.set(e.x, e.y, e.z);
      o.rotation.set(e.climb * 0.8, -e.heading - Math.PI / 2, clamp(-e.turn * 1.5, -1, 1));
      o.scale.setScalar(e.size);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      beat.setXYZ(i, e.stroke, e.power, e.turn);
    });
    this.mesh.instanceMatrix.needsUpdate = beat.needsUpdate = true;
  }
  fly(e, dt, her, sea) {
    const { rnd } = this,
      k = e.flock,
      chase = k.chase ?? 0;
    e.left -= dt;
    if (e.left < 0) this.choose(e, chase ? 'roam' : undefined);
    const to = chase ? k : e.mood === 'follow' ? e.mate : e.goal,
      loose = to !== e.goal;
    let dx = to.x + (loose ? e.off.x : 0) - e.x,
      dy = to.y + (loose ? e.off.y : 0) - e.y,
      dz = to.z + (loose ? e.off.z : 0) - e.z;
    const far = Math.hypot(dx, dz);
    if (!loose && far < 16 && e.mood !== 'rise') this.choose(e);

    // room for one another's wings
    for (const m of k.rays) {
      if (m === e) continue;
      const ax = e.x - m.x,
        ay = e.y - m.y,
        az = e.z - m.z,
        d = Math.hypot(ax, ay * 1.6, az) || 1,
        room = (e.size + m.size) * 5.5 + 3;
      if (d > room) continue;
      const push = (room - d) / room;
      dx += (ax / d) * push * (far + 30);
      dz += (az / d) * push * (far + 30);
      dy += (ay >= 0 ? 1 : -1) * push * 14;
      e.x += (ax / d) * push * 5 * dt;
      e.y += (ay / d) * push * 4 * dt;
      e.z += (az / d) * push * 5 * dt;
    }
    // too near her, or her boat: away and up, each in its own direction and its own time
    const hx = e.x - her.x,
      hz = e.z - her.z,
      close = Math.hypot(hx, e.y - her.y, hz);
    if (close < e.nerve * (chase ? 0.6 : 1)) e.fright = Math.min(1, e.fright + dt * 4);
    else e.fright = Math.max(0, e.fright - dt * 0.3);
    if (e.fright > 0.1 && close < 70) {
      const away = Math.atan2(hz, hx) + e.side * 0.5;
      dx = lerp(dx, Math.cos(away) * 60, e.fright);
      dz = lerp(dz, Math.sin(away) * 60, e.fright);
      dy = lerp(dy, 26, e.fright);
    }
    // whatever stands ahead is seen in time
    if ((e.look -= dt) < 0) {
      e.look = 0.35 + rnd() * 0.2;
      const x = e.x + Math.cos(e.heading) * 16,
        z = e.z + Math.sin(e.heading) * 16;
      e.floor = Math.max(groundHeight(x, z), groundHeight(e.x, e.z), sea.level, topAt(x, z, e.y + 24, e.y - 14) ?? -1e9) + CLEAR;
      for (const far of [8, 18])
        if (pushShapes({ x: e.x + Math.cos(e.heading) * far, y: e.y, z: e.z + Math.sin(e.heading) * far }, 7, LEVEL, e.dodge)) break;
    }
    const wide = Math.hypot(e.dodge.x, e.dodge.z);
    if (wide > 0.1) {
      dx = (e.dodge.x / wide) * 60 + Math.cos(e.heading) * 25;
      dz = (e.dodge.z / wide) * 60 + Math.sin(e.heading) * 25;
    }
    const low = e.floor - e.y;
    dy = Math.max(dy, low * 2);

    const rising = e.mood === 'rise' && !chase && !e.fright && wide < 0.1,
      sharp = e.agile * (1 + e.fright * 1.2 + (chase ? 0.8 : 0) + (wide > 0.1 ? 1 : 0)),
      want = rising ? e.side * e.agile * 0.75 : clamp(wrapAngle(Math.atan2(dz, dx) - e.heading) * 0.8, -sharp, sharp),
      steep = rising ? (e.y < k.y + 34 ? 0.2 : 0) : clamp(dy * 0.035, e.mood === 'dive' ? -0.8 : -0.32, 0.42 + e.fright * 0.3);
    e.turn = ease(e.turn, want, 1.7 + e.fright * 2, dt);
    e.heading = wrapAngle(e.heading + e.turn * dt);
    e.climb = ease(e.climb, low > 0 ? Math.max(steep, 0.3) : steep, 1.3, dt);
    const pace = chase ? clamp(chase + (dx * Math.cos(e.heading) + dz * Math.sin(e.heading)) * 0.35, 8, 42) : e.cruise - e.climb * 9 + e.fright * 9;
    e.speed = ease(e.speed, pace, chase ? 1.6 : 0.7, dt);

    // it beats when it climbs, hurries or has lost way, and between times takes turns at beating and gliding
    if ((e.rest -= dt) < 0) {
      e.beating = !e.beating;
      e.rest = e.beating ? 1.5 + rnd() * 3 : 2.5 + rnd() * 5;
    }
    const work = e.fright > 0.2 || (!rising && e.climb > 0.1) || e.speed < e.cruise * 0.8 || (chase && e.speed < pace - 1);
    e.power = ease(e.power, work ? 1 + e.fright * 0.15 : rising || e.climb < -0.2 ? 0.04 : e.beating ? 0.75 : 0.05, 2.2, dt);
    e.stroke += e.rate * (0.45 + e.power * 0.75 + e.fright * 0.9) * dt;

    const c = Math.cos(e.climb) * e.speed * dt;
    e.x += Math.cos(e.heading) * c;
    e.z += Math.sin(e.heading) * c;
    e.y += Math.sin(e.climb) * e.speed * dt;
  }
}
